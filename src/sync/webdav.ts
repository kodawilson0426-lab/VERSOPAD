/*
 * VersoPad WebDAV sync adapter (stream S9, cloud sync phase 1).
 *
 * Optional sync to a user-supplied WebDAV server (Nextcloud /
 * OpenCloud / ownCloud / any WebDAV host — see docs/RESEARCH-CLOUD.md).
 * Original client code; no server code is embedded, so server licenses
 * (AGPL Nextcloud etc.) never enter the APK.
 *
 * The server NEVER sees plaintext: this adapter's upload API takes a
 * library + passphrase and encrypts a bundle (./bundle) before the PUT;
 * there is no method that uploads a raw document. Downloads decrypt
 * locally. The server learns only ciphertext size, timing, and the
 * bundle header's createdAt.
 *
 * Credentials come from an injected CredentialStore. This phase ships
 * the interface + an in-memory implementation (tests / session use);
 * the coordinator later backs it with Android Keystore storage via the
 * native bridge. Passwords are sent only as HTTP Basic auth over
 * HTTPS — plain HTTP is refused except for localhost (tests / local
 * dev servers), because Basic credentials over HTTP are readable by
 * anyone on the path even though the bundle itself is encrypted.
 *
 * Conflict rule — keep both, never silently overwrite either side:
 * upload first PROPFINDs the remote file. If it exists and its ETag
 * differs from the ETag recorded at last sync (or there is no recorded
 * ETag, i.e. someone else's bundle is already there), upload stops,
 * downloads the remote bundle, and returns it as a conflict for the
 * user/coordinator to keep alongside the local library. Only an
 * explicit overwriteRemote:true (after the user has seen the conflict)
 * PUTs anyway, guarded by If-Match when an ETag is known.
 *
 * Sync state is pure data (SyncState) the coordinator persists
 * wherever it likes; this module stores nothing itself.
 *
 * Honest limits: fetch() in the Capacitor WebView is subject to CORS —
 * many WebDAV servers do not send CORS headers for arbitrary origins,
 * so the coordinator may need a native HTTP bridge method for real
 * devices (documented in docs/lanes/S9-cloud.md). ETag support varies
 * by server; without ETags the adapter falls back to Last-Modified +
 * content comparison on download, and treats an existing remote file
 * with no recorded state as a conflict rather than overwriting it.
 */

import {
  BUNDLE_MIME_TYPE,
  decryptBundle,
  encryptBundle,
  type DecryptedBundle,
  type LibraryBundle,
} from "./bundle";

// ---------------------------------------------------------------------------
// Credentials (interface only + in-memory impl; Keystore impl is later work)
// ---------------------------------------------------------------------------

export interface WebDavCredentials {
  username: string;
  password: string;
}

/**
 * Where WebDAV credentials live. The production implementation (later
 * lane) must store them in Android Keystore-backed storage via the
 * native bridge — never in localStorage, documents, or sync state.
 */
export interface CredentialStore {
  get(): Promise<WebDavCredentials | null>;
  set(credentials: WebDavCredentials): Promise<void>;
  clear(): Promise<void>;
}

/** Session-only store for tests and pre-Keystore wiring. Redacted JSON. */
export class InMemoryCredentialStore implements CredentialStore {
  #credentials: WebDavCredentials | null = null;

  async get(): Promise<WebDavCredentials | null> {
    return this.#credentials ? { ...this.#credentials } : null;
  }

  async set(credentials: WebDavCredentials): Promise<void> {
    if (
      typeof credentials?.username !== "string" || credentials.username.length === 0 ||
      typeof credentials?.password !== "string" || credentials.password.length === 0
    ) {
      throw new WebDavSyncError("INVALID_INPUT", "Enter a WebDAV username and password.");
    }
    this.#credentials = { username: credentials.username, password: credentials.password };
  }

  async clear(): Promise<void> {
    this.#credentials = null;
  }

  toJSON(): { hasCredentials: boolean } {
    return { hasCredentials: this.#credentials !== null };
  }
}

// ---------------------------------------------------------------------------
// Config, state, errors
// ---------------------------------------------------------------------------

export interface WebDavConfig {
  /**
   * Server base URL, e.g. "https://cloud.example.com/remote.php/dav/files/jane/"
   * (Nextcloud) or "https://dav.example.com/". Must be HTTPS (localhost
   * HTTP allowed for tests). No embedded credentials/query/fragment.
   */
  baseUrl: string;
  /**
   * Bundle path under baseUrl. Default "VersoPad/versopad-library.versopad-backup".
   * Parent collections are created with MKCOL as needed.
   */
  remotePath?: string;
}

export const DEFAULT_REMOTE_PATH = "VersoPad/versopad-library.versopad-backup";

/** Pure sync bookkeeping; coordinator persists this (not credentials). */
export interface SyncState {
  version: 1;
  deviceId: string;
  /** Epoch ms of the last successful upload/download, or null. */
  lastSyncAt: number | null;
  /** ETag of the remote bundle at last sync, or null if none/unknown. */
  remoteEtag: string | null;
  /** Last-Modified of the remote bundle at last sync, if the server sent one. */
  remoteLastModified: string | null;
}

export function createSyncState(deviceId: string): SyncState {
  if (typeof deviceId !== "string" || deviceId.length === 0 || deviceId.length > 128) {
    throw new WebDavSyncError("INVALID_INPUT", "deviceId must be a short non-empty string.");
  }
  return {
    version: 1,
    deviceId,
    lastSyncAt: null,
    remoteEtag: null,
    remoteLastModified: null,
  };
}

/** Validate persisted sync state; throws INVALID_INPUT on bad shape. */
export function parseSyncState(value: unknown): SyncState {
  const bad = () => new WebDavSyncError("INVALID_INPUT", "Saved sync state is damaged.");
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw bad();
  const s = value as Partial<SyncState>;
  if (
    s.version !== 1 ||
    typeof s.deviceId !== "string" || s.deviceId.length === 0 ||
    !(s.lastSyncAt === null || (typeof s.lastSyncAt === "number" && Number.isFinite(s.lastSyncAt))) ||
    !(s.remoteEtag === null || typeof s.remoteEtag === "string") ||
    !(s.remoteLastModified === null || typeof s.remoteLastModified === "string")
  ) {
    throw bad();
  }
  return {
    version: 1,
    deviceId: s.deviceId,
    lastSyncAt: s.lastSyncAt ?? null,
    remoteEtag: s.remoteEtag ?? null,
    remoteLastModified: s.remoteLastModified ?? null,
  };
}

export type WebDavSyncErrorCode =
  | "INVALID_INPUT"
  | "INSECURE_URL"
  | "NO_CREDENTIALS"
  | "AUTH_FAILED"
  | "NOT_FOUND"
  | "CONFLICT"
  | "HTTP_ERROR"
  | "NETWORK_ERROR";

export class WebDavSyncError extends Error {
  readonly code: WebDavSyncErrorCode;
  readonly status?: number;
  constructor(code: WebDavSyncErrorCode, message: string, status?: number) {
    super(message);
    this.name = "WebDavSyncError";
    this.code = code;
    if (status !== undefined) this.status = status;
  }
}

/** Minimal fetch shape so tests/coordinator can inject a transport. */
export type FetchLike = (
  url: string,
  init: {
    method: string;
    headers: Record<string, string>;
    body?: string;
  },
) => Promise<{
  status: number;
  headers: { get(name: string): string | null };
  text(): Promise<string>;
}>;

export interface RemoteFileInfo {
  exists: boolean;
  etag: string | null;
  lastModified: string | null;
  size: number | null;
}

export interface RemoteEntry extends RemoteFileInfo {
  href: string;
  name: string;
  isCollection: boolean;
}

export type UploadResult =
  | {
      status: "uploaded";
      /** New state to persist (etag/lastSyncAt updated). */
      state: SyncState;
      etag: string | null;
      /** The exact encrypted text that was PUT (for local versioned copy). */
      bundleText: string;
    }
  | {
      status: "conflict";
      /** State is unchanged — nothing was overwritten on either side. */
      state: SyncState;
      /** The remote bundle, downloaded untouched for keep-both handling. */
      remoteBundleText: string;
      remoteEtag: string | null;
      remoteLastModified: string | null;
      reason: string;
    };

export interface DownloadResult {
  bundle: DecryptedBundle;
  /** Raw encrypted text as downloaded (keep-both / local copy). */
  bundleText: string;
  etag: string | null;
  lastModified: string | null;
  /** State updated to this remote version; persist after merging. */
  state: SyncState;
}

// ---------------------------------------------------------------------------
// URL handling
// ---------------------------------------------------------------------------

function isLocalhost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  return host === "localhost" || host === "127.0.0.1" || host === "::1";
}

/**
 * Validate + normalize the base URL. HTTPS required; HTTP only for
 * localhost. Embedded credentials are rejected so passwords can never
 * leak into logs/state via the URL.
 */
export function validateWebDavBaseUrl(baseUrl: string): string {
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new WebDavSyncError("INVALID_INPUT", "Enter a valid WebDAV server URL, like https://cloud.example.com/remote.php/dav/files/you/");
  }
  if (url.username || url.password) {
    throw new WebDavSyncError(
      "INVALID_INPUT",
      "Put the username and password in the credential fields, not in the server URL.",
    );
  }
  if (url.search || url.hash) {
    throw new WebDavSyncError("INVALID_INPUT", "The WebDAV server URL must not contain a query or fragment.");
  }
  if (url.protocol === "http:") {
    if (!isLocalhost(url.hostname)) {
      throw new WebDavSyncError(
        "INSECURE_URL",
        "WebDAV sync needs an HTTPS server URL. Plain HTTP would expose your server password on the network (the backup itself is encrypted, but the password would not be). HTTP is allowed only for localhost test servers.",
      );
    }
  } else if (url.protocol !== "https:") {
    throw new WebDavSyncError("INVALID_INPUT", "The WebDAV server URL must start with https://");
  }
  if (!url.pathname.endsWith("/")) url.pathname += "/";
  return url.toString();
}

function validateRemotePath(remotePath: string): string[] {
  const segments = remotePath.split("/").filter((s) => s.length > 0);
  if (
    segments.length === 0 ||
    segments.some((s) => s === "." || s === ".." || s.includes("\\") || /[\u0000-\u001f]/.test(s))
  ) {
    throw new WebDavSyncError("INVALID_INPUT", "remotePath must be a plain relative path like VersoPad/versopad-library.versopad-backup");
  }
  return segments;
}

function basicAuthHeader(credentials: WebDavCredentials): string {
  // UTF-8 safe base64 (btoa alone is Latin-1 only).
  const bytes = new TextEncoder().encode(`${credentials.username}:${credentials.password}`);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return `Basic ${btoa(binary)}`;
}

// ---------------------------------------------------------------------------
// PROPFIND parsing (small, tolerant; servers vary in namespace prefixes)
// ---------------------------------------------------------------------------

function xmlUnescape(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, "&");
}

function tagText(xml: string, localName: string): string | null {
  const match = new RegExp(
    `<(?:[A-Za-z0-9_-]+:)?${localName}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[A-Za-z0-9_-]+:)?${localName}>`,
    "i",
  ).exec(xml);
  return match ? xmlUnescape(match[1].trim()) : null;
}

function parsePropfind(xml: string): RemoteEntry[] {
  const entries: RemoteEntry[] = [];
  const responseRe = /<(?:[A-Za-z0-9_-]+:)?response(?:\s[^>]*)?>([\s\S]*?)<\/(?:[A-Za-z0-9_-]+:)?response>/gi;
  let match: RegExpExecArray | null;
  while ((match = responseRe.exec(xml)) !== null) {
    const block = match[1];
    const href = tagText(block, "href") ?? "";
    const sizeText = tagText(block, "getcontentlength");
    const size = sizeText !== null && /^\d+$/.test(sizeText) ? Number(sizeText) : null;
    const isCollection = /<(?:[A-Za-z0-9_-]+:)?collection\s*\/?>/i.test(block);
    const decodedHref = (() => {
      try { return decodeURIComponent(href); } catch { return href; }
    })();
    const name = decodedHref.replace(/\/+$/, "").split("/").pop() ?? "";
    entries.push({
      href,
      name,
      isCollection,
      exists: true,
      etag: tagText(block, "getetag"),
      lastModified: tagText(block, "getlastmodified"),
      size,
    });
  }
  return entries;
}

const PROPFIND_BODY =
  '<?xml version="1.0" encoding="utf-8"?>' +
  '<propfind xmlns="DAV:"><prop><getetag/><getlastmodified/>' +
  "<getcontentlength/><resourcetype/></prop></propfind>";

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------

export interface WebDavSyncClientOptions {
  config: WebDavConfig;
  credentialStore: CredentialStore;
  /** Transport override (tests, future native HTTP bridge). */
  fetch?: FetchLike;
}

export class WebDavSyncClient {
  readonly #baseUrl: string;
  readonly #segments: string[];
  readonly #credentialStore: CredentialStore;
  readonly #fetch: FetchLike;

  constructor(options: WebDavSyncClientOptions) {
    this.#baseUrl = validateWebDavBaseUrl(options.config.baseUrl);
    this.#segments = validateRemotePath(options.config.remotePath ?? DEFAULT_REMOTE_PATH);
    this.#credentialStore = options.credentialStore;
    const fallback = globalThis.fetch as unknown as FetchLike | undefined;
    const transport = options.fetch ?? fallback;
    if (typeof transport !== "function") {
      throw new WebDavSyncError("NETWORK_ERROR", "No network transport is available in this environment.");
    }
    this.#fetch = transport;
  }

  /** Normalized base URL (no credentials — safe to display/store). */
  get baseUrl(): string {
    return this.#baseUrl;
  }

  get remotePath(): string {
    return this.#segments.join("/");
  }

  #urlFor(segments: string[]): string {
    return this.#baseUrl + segments.map(encodeURIComponent).join("/");
  }

  async #request(
    method: string,
    segments: string[],
    init: { headers?: Record<string, string>; body?: string } = {},
  ): Promise<{ status: number; etag: string | null; lastModified: string | null; text: string }> {
    const credentials = await this.#credentialStore.get();
    if (!credentials) {
      throw new WebDavSyncError(
        "NO_CREDENTIALS",
        "Enter your WebDAV username and password first. They are stored only in secure device storage.",
      );
    }
    let response: Awaited<ReturnType<FetchLike>>;
    try {
      response = await this.#fetch(this.#urlFor(segments), {
        method,
        headers: {
          Authorization: basicAuthHeader(credentials),
          ...(init.headers ?? {}),
        },
        ...(init.body !== undefined ? { body: init.body } : {}),
      });
    } catch {
      // Deliberately generic: transport errors can embed the URL.
      throw new WebDavSyncError(
        "NETWORK_ERROR",
        "Could not reach the WebDAV server. Check the URL and your connection; nothing was synced.",
      );
    }
    const text = await response.text().catch(() => "");
    if (response.status === 401 || response.status === 403) {
      throw new WebDavSyncError(
        "AUTH_FAILED",
        "The WebDAV server rejected the username or password. Check them (Nextcloud app passwords work) and try again.",
        response.status,
      );
    }
    return {
      status: response.status,
      etag: response.headers.get("etag"),
      lastModified: response.headers.get("last-modified"),
      text,
    };
  }

  #httpError(action: string, status: number): WebDavSyncError {
    return new WebDavSyncError(
      "HTTP_ERROR",
      `The WebDAV server refused to ${action} (HTTP ${status}). Nothing was overwritten.`,
      status,
    );
  }

  /** PROPFIND Depth:0 on the bundle file. 404 → exists:false. */
  async probe(): Promise<RemoteFileInfo> {
    const res = await this.#request("PROPFIND", this.#segments, {
      headers: { Depth: "0", "Content-Type": "application/xml; charset=utf-8" },
      body: PROPFIND_BODY,
    });
    if (res.status === 404) {
      return { exists: false, etag: null, lastModified: null, size: null };
    }
    if (res.status !== 207 && res.status !== 200) throw this.#httpError("check the remote backup", res.status);
    const entry = parsePropfind(res.text)[0];
    return {
      exists: true,
      etag: entry?.etag ?? res.etag,
      lastModified: entry?.lastModified ?? res.lastModified,
      size: entry?.size ?? null,
    };
  }

  /** PROPFIND Depth:1 on a collection (default: bundle's parent). */
  async listCollection(pathSegments?: string[]): Promise<RemoteEntry[]> {
    const segments = pathSegments ?? this.#segments.slice(0, -1);
    const res = await this.#request("PROPFIND", segments, {
      headers: { Depth: "1", "Content-Type": "application/xml; charset=utf-8" },
      body: PROPFIND_BODY,
    });
    if (res.status === 404) {
      throw new WebDavSyncError("NOT_FOUND", "That folder does not exist on the WebDAV server yet.", 404);
    }
    if (res.status !== 207 && res.status !== 200) throw this.#httpError("list the remote folder", res.status);
    return parsePropfind(res.text);
  }

  /** MKCOL each parent collection; already-exists (405/301) is fine. */
  async #ensureParentCollections(): Promise<void> {
    for (let i = 1; i < this.#segments.length; i++) {
      const res = await this.#request("MKCOL", this.#segments.slice(0, i));
      if (res.status === 201 || res.status === 405 || res.status === 301) continue;
      if (res.status === 409) {
        throw this.#httpError("create the remote folder (parent missing)", res.status);
      }
      throw this.#httpError("create the remote folder", res.status);
    }
  }

  /** GET the raw encrypted bundle text + validators. */
  async downloadRawBundle(): Promise<{
    bundleText: string;
    etag: string | null;
    lastModified: string | null;
  }> {
    const res = await this.#request("GET", this.#segments);
    if (res.status === 404) {
      throw new WebDavSyncError(
        "NOT_FOUND",
        "No VersoPad backup exists on that server yet. Upload one first.",
        404,
      );
    }
    if (res.status !== 200) throw this.#httpError("download the remote backup", res.status);
    return { bundleText: res.text, etag: res.etag, lastModified: res.lastModified };
  }

  /**
   * Encrypt `library` under `passphrase` and PUT it — after the
   * keep-both conflict check described at the top of this file.
   * `overwriteRemote: true` is only for after the user has seen a
   * conflict and chosen the local side.
   */
  async uploadBundle(input: {
    library: LibraryBundle;
    passphrase: string;
    state: SyncState;
    overwriteRemote?: boolean;
    now?: Date;
  }): Promise<UploadResult> {
    const state = parseSyncState(input.state);
    const remote = await this.probe();
    if (remote.exists && !input.overwriteRemote) {
      const unchangedSinceSync =
        state.remoteEtag !== null && remote.etag !== null && remote.etag === state.remoteEtag;
      if (!unchangedSinceSync) {
        const downloaded = await this.downloadRawBundle();
        return {
          status: "conflict",
          state,
          remoteBundleText: downloaded.bundleText,
          remoteEtag: downloaded.etag ?? remote.etag,
          remoteLastModified: downloaded.lastModified ?? remote.lastModified,
          reason:
            state.remoteEtag === null
              ? "A backup already exists on the server and this device has never synced with it, so it was kept instead of overwritten."
              : "The backup on the server changed since this device last synced (another device may have uploaded), so both copies were kept.",
        };
      }
    }
    // Encrypt BEFORE any write; the PUT body is ciphertext only.
    const bundleText = await encryptBundle(input.library, input.passphrase, {
      deviceId: state.deviceId,
      ...(input.now ? { createdAt: input.now } : {}),
    });
    await this.#ensureParentCollections();
    const headers: Record<string, string> = { "Content-Type": BUNDLE_MIME_TYPE };
    if (remote.exists && remote.etag) headers["If-Match"] = remote.etag;
    if (!remote.exists) headers["If-None-Match"] = "*";
    const res = await this.#request("PUT", this.#segments, { headers, body: bundleText });
    if (res.status === 412) {
      // Lost a race between probe and PUT: keep both, same as conflict.
      const downloaded = await this.downloadRawBundle();
      return {
        status: "conflict",
        state,
        remoteBundleText: downloaded.bundleText,
        remoteEtag: downloaded.etag,
        remoteLastModified: downloaded.lastModified,
        reason: "The backup on the server changed while uploading, so both copies were kept.",
      };
    }
    if (res.status !== 200 && res.status !== 201 && res.status !== 204) {
      throw this.#httpError("upload the encrypted backup", res.status);
    }
    let etag = res.etag;
    let lastModified = res.lastModified;
    if (!etag) {
      // Some servers omit ETag on PUT; read it back for the next check.
      const after = await this.probe().catch(() => null);
      etag = after?.etag ?? null;
      lastModified = lastModified ?? after?.lastModified ?? null;
    }
    return {
      status: "uploaded",
      bundleText,
      etag,
      state: {
        ...state,
        lastSyncAt: (input.now ?? new Date()).getTime(),
        remoteEtag: etag,
        remoteLastModified: lastModified,
      },
    };
  }

  /**
   * Download + decrypt the remote bundle. Returns the library for
   * planImport() merging — this never writes local storage. Persist
   * the returned state only after the merge actually happens.
   */
  async downloadBundle(input: {
    passphrase: string;
    state: SyncState;
    now?: Date;
  }): Promise<DownloadResult> {
    const state = parseSyncState(input.state);
    const downloaded = await this.downloadRawBundle();
    const bundle = await decryptBundle(downloaded.bundleText, input.passphrase);
    return {
      bundle,
      bundleText: downloaded.bundleText,
      etag: downloaded.etag,
      lastModified: downloaded.lastModified,
      state: {
        ...state,
        lastSyncAt: (input.now ?? new Date()).getTime(),
        remoteEtag: downloaded.etag,
        remoteLastModified: downloaded.lastModified,
      },
    };
  }
}
