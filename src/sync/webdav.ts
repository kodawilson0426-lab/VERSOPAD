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
 * by server; without ETags the adapter treats an existing remote file
 * with no recorded state as a conflict rather than overwriting it.
 *
 * Real-server hardening (lane G7, verified against WsgiDAV 4.4.1):
 * ETags are canonicalized before comparison (WsgiDAV returns the
 * PROPFIND getetag unquoted but the HTTP ETag header quoted — raw
 * string comparison made every same-device re-upload a false
 * conflict). Requests ask the transport not to follow redirects
 * (redirect:"manual"); a 3xx answer is a clean error, never a fake
 * success, because a followed 301/302 can rewrite PUT to GET. As a
 * second line of defence for transports that follow redirects
 * anyway (the native bridge does), every PUT is verified by reading
 * the bundle back and comparing bytes exactly; a mismatch takes the
 * keep-both conflict path. That costs one extra download per upload
 * — deliberate: manual sync of a text library, correctness first.
 * Requests time out (default 120s) with a clean NETWORK_ERROR; a
 * timed-out PUT may or may not have landed, which the next sync's
 * keep-both check settles without overwriting either side.
 */

import {
  BUNDLE_MIME_TYPE,
  MAX_BUNDLE_TEXT_LENGTH,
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
  if (
    typeof deviceId !== "string" || deviceId.length === 0 || deviceId.length > 128 ||
    /[\u0000-\u001f\u007f]/.test(deviceId)
  ) {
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
    typeof s.deviceId !== "string" || s.deviceId.length === 0 || s.deviceId.length > 128 ||
    /[\u0000-\u001f\u007f]/.test(s.deviceId) ||
    !(s.lastSyncAt === null || (typeof s.lastSyncAt === "number" && Number.isFinite(s.lastSyncAt))) ||
    !(s.remoteEtag === null || (typeof s.remoteEtag === "string" && s.remoteEtag.length <= 512)) ||
    !(s.remoteLastModified === null || (typeof s.remoteLastModified === "string" && s.remoteLastModified.length <= 128))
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

/**
 * Minimal fetch shape so tests/coordinator can inject a transport.
 * `redirect: "manual"` and `signal` are advisory: WebView fetch
 * honours both; the native bridge ignores them (it follows redirects
 * itself and has its own timeout), which is why callers that must
 * not be fooled by a redirect verify their writes (see uploadBundle).
 */
export type FetchLike = (
  url: string,
  init: {
    method: string;
    headers: Record<string, string>;
    body?: string;
    redirect?: "manual" | "follow";
    signal?: AbortSignal;
  },
) => Promise<{
  status: number;
  headers: { get(name: string): string | null };
  text(): Promise<string>;
}>;

/** Default per-request timeout; large bundles on slow links need room. */
export const DEFAULT_WEBDAV_TIMEOUT_MS = 120_000;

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
  const cdata = /^<!\[CDATA\[([\s\S]*)\]\]>$/.exec(value.trim());
  if (cdata) return cdata[1];
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    // Numeric entities: out-of-range code points in a malformed
    // PROPFIND must not throw out of the parser (String.fromCodePoint
    // raises RangeError above U+10FFFF); drop them instead.
    .replace(/&#(\d+);/g, (_, n: string) => {
      const code = Number(n);
      return code <= 0x10ffff ? String.fromCodePoint(code) : "";
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n: string) => {
      const code = parseInt(n, 16);
      return code <= 0x10ffff ? String.fromCodePoint(code) : "";
    })
    .replace(/&amp;/g, "&");
}

/**
 * Canonical ETag form: `"<opaque>"`, or `W/"<opaque>"` when weak.
 * Servers disagree on quoting (WsgiDAV: PROPFIND getetag unquoted,
 * HTTP ETag header quoted; Apache/Nextcloud: quoted in both), so
 * every ETag this module surfaces or stores is canonicalized and
 * comparisons use the opaque part only. Empty/unparseable → null.
 */
export function canonicalEtag(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const match = /^(W\/)?"?([^"\s][^"]*?)"?$/.exec(value.trim());
  if (!match) return null;
  return `${match[1] ?? ""}"${match[2]}"`;
}

function etagOpaque(value: string | null | undefined): string | null {
  const canonical = canonicalEtag(value);
  return canonical ? canonical.replace(/^W\//, "") : null;
}

/** True when two ETags name the same version (quoting/weakness aside). */
function etagsMatch(a: string | null, b: string | null): boolean {
  const left = etagOpaque(a);
  return left !== null && left === etagOpaque(b);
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
      etag: canonicalEtag(tagText(block, "getetag")),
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
  /**
   * Per-request timeout in ms (default DEFAULT_WEBDAV_TIMEOUT_MS).
   * Bounds how long the adapter waits even when the transport itself
   * never answers; the underlying request may still complete later.
   */
  requestTimeoutMs?: number;
}

export class WebDavSyncClient {
  readonly #baseUrl: string;
  readonly #segments: string[];
  readonly #credentialStore: CredentialStore;
  readonly #fetch: FetchLike;
  readonly #timeoutMs: number;

  constructor(options: WebDavSyncClientOptions) {
    this.#baseUrl = validateWebDavBaseUrl(options.config.baseUrl);
    this.#segments = validateRemotePath(options.config.remotePath ?? DEFAULT_REMOTE_PATH);
    this.#credentialStore = options.credentialStore;
    const timeoutMs = options.requestTimeoutMs ?? DEFAULT_WEBDAV_TIMEOUT_MS;
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
      throw new WebDavSyncError("INVALID_INPUT", "requestTimeoutMs must be a positive number of milliseconds.");
    }
    this.#timeoutMs = timeoutMs;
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

  #urlFor(segments: string[], trailingSlash = false): string {
    const path = segments.map(encodeURIComponent).join("/");
    // Collections are addressed with a trailing slash: several real
    // servers (Apache mod_dav) 301-redirect the slash-less form.
    return this.#baseUrl + path + (trailingSlash && path ? "/" : "");
  }

  async #request(
    method: string,
    segments: string[],
    init: { headers?: Record<string, string>; body?: string; trailingSlash?: boolean } = {},
  ): Promise<{ status: number; etag: string | null; lastModified: string | null; text: string }> {
    const credentials = await this.#credentialStore.get();
    if (!credentials) {
      throw new WebDavSyncError(
        "NO_CREDENTIALS",
        "Enter your WebDAV username and password first. They are stored only in secure device storage.",
      );
    }
    if (
      typeof credentials.username !== "string" || credentials.username.length === 0 ||
      credentials.username.includes(":") || /[\u0000-\u001f\u007f]/.test(credentials.username) ||
      typeof credentials.password !== "string" || credentials.password.length === 0
    ) {
      // A colon in the username cannot be represented in HTTP Basic
      // auth; sending it would silently authenticate as someone else.
      throw new WebDavSyncError(
        "INVALID_INPUT",
        "Check the WebDAV username and password: the username must not contain a colon.",
      );
    }
    const controller =
      typeof AbortController !== "undefined" ? new AbortController() : null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        controller?.abort();
        reject(new WebDavSyncError(
          "NETWORK_ERROR",
          method === "PUT"
            ? "The upload timed out. It may or may not have reached the server; nothing on this device was changed, and the next sync will keep both copies if the server copy moved. Check your connection and try again."
            : "The WebDAV server did not answer in time. Check the URL and your connection; nothing was synced.",
        ));
      }, this.#timeoutMs);
    });
    let response: Awaited<ReturnType<FetchLike>>;
    let text: string;
    try {
      response = await Promise.race([
        this.#fetch(this.#urlFor(segments, init.trailingSlash), {
          method,
          headers: {
            Authorization: basicAuthHeader(credentials),
            ...(init.headers ?? {}),
          },
          ...(init.body !== undefined ? { body: init.body } : {}),
          // Never let a redirect turn a PUT into a GET behind our
          // back; transports that ignore this are caught by the
          // verify-after-PUT read-back in uploadBundle.
          redirect: "manual",
          ...(controller ? { signal: controller.signal } : {}),
        }),
        timeout,
      ]);
      text = await Promise.race([response.text(), timeout]);
    } catch (error) {
      if (error instanceof WebDavSyncError) throw error;
      // Deliberately generic: transport errors can embed the URL.
      throw new WebDavSyncError(
        "NETWORK_ERROR",
        "Could not reach the WebDAV server. Check the URL and your connection; nothing was synced.",
      );
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
    if (response.status === 401) {
      throw new WebDavSyncError(
        "AUTH_FAILED",
        "The WebDAV server rejected the username or password. Check them (Nextcloud app passwords work) and try again.",
        401,
      );
    }
    if (response.status === 403) {
      throw new WebDavSyncError(
        "AUTH_FAILED",
        "The WebDAV server forbade that request (HTTP 403). The sign-in may be valid but lack permission for this folder, or the server may require an app password. Nothing was overwritten.",
        403,
      );
    }
    return {
      status: response.status,
      etag: canonicalEtag(response.headers.get("etag")),
      lastModified: response.headers.get("last-modified"),
      text,
    };
  }

  #httpError(action: string, status: number): WebDavSyncError {
    const detail =
      status === 301 || status === 302 || status === 303 || status === 307 || status === 308
        ? `The WebDAV server redirected the request (HTTP ${status}) instead of answering it. Check the server URL is the exact HTTPS WebDAV address (no http://, no login page). Nothing was overwritten.`
        : status === 404
          ? `The WebDAV server could not find what was needed to ${action} (HTTP 404). Check the server URL path. Nothing was overwritten.`
          : status === 409
            ? `The WebDAV server reported a folder conflict while trying to ${action} (HTTP 409) — a parent folder may be missing, or a file may be sitting where a folder should be. Nothing was overwritten.`
            : status === 413
              ? `The WebDAV server refused the backup as too large (HTTP 413). Nothing was overwritten.`
              : status === 423
                ? `The backup on the WebDAV server is locked by another client (HTTP 423). Wait and try again; nothing was overwritten.`
                : status === 429
                  ? `The WebDAV server is rate-limiting requests (HTTP 429). Wait a bit and try again; nothing was overwritten.`
                  : status === 507
                    ? `The WebDAV server is out of storage or over quota (HTTP 507), so it could not ${action}. Free space on the server and try again; nothing was overwritten.`
                    : status >= 500
                      ? `The WebDAV server hit an internal error (HTTP ${status}) while trying to ${action}. Try again later; nothing was overwritten.`
                      : `The WebDAV server refused to ${action} (HTTP ${status}). Nothing was overwritten.`;
    return new WebDavSyncError("HTTP_ERROR", detail, status);
  }

  #malformedError(what: string): WebDavSyncError {
    return new WebDavSyncError(
      "HTTP_ERROR",
      `The server answered, but its ${what} response was not valid WebDAV, so VersoPad stopped rather than guess. Check the server URL points at a WebDAV endpoint. Nothing was overwritten.`,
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
    const entries = parsePropfind(res.text);
    const entry = entries[0];
    if (!entry || !/<(?:[A-Za-z0-9_-]+:)?multistatus[\s>]/i.test(res.text)) {
      // A 207/200 that is not a multistatus (login page, proxy error
      // page, truncated XML) must not read as "a backup exists with
      // no ETag" — that guesswork is how overwrites happen.
      throw this.#malformedError("PROPFIND");
    }
    if (entry.isCollection) {
      throw new WebDavSyncError(
        "HTTP_ERROR",
        "A folder exists on the server where the VersoPad backup file should be. Move or rename that folder on the server, then try again. Nothing was overwritten.",
      );
    }
    if (entry.name !== this.#segments[this.#segments.length - 1]) {
      throw this.#malformedError("PROPFIND");
    }
    return {
      exists: true,
      etag: entry.etag ?? res.etag,
      lastModified: entry.lastModified ?? res.lastModified,
      size: entry.size,
    };
  }

  /** PROPFIND Depth:1 on a collection (default: bundle's parent). */
  async listCollection(pathSegments?: string[]): Promise<RemoteEntry[]> {
    const segments =
      pathSegments === undefined
        ? this.#segments.slice(0, -1)
        : pathSegments.length === 0
          ? []
          : validateRemotePath(pathSegments.join("/"));
    const res = await this.#request("PROPFIND", segments, {
      headers: { Depth: "1", "Content-Type": "application/xml; charset=utf-8" },
      body: PROPFIND_BODY,
      trailingSlash: true,
    });
    if (res.status === 404) {
      throw new WebDavSyncError("NOT_FOUND", "That folder does not exist on the WebDAV server yet.", 404);
    }
    if (res.status !== 207 && res.status !== 200) throw this.#httpError("list the remote folder", res.status);
    const entries = parsePropfind(res.text);
    if (entries.length === 0 || !/<(?:[A-Za-z0-9_-]+:)?multistatus[\s>]/i.test(res.text)) {
      throw this.#malformedError("PROPFIND");
    }
    return entries;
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
    if (res.text.length === 0) {
      throw new WebDavSyncError(
        "HTTP_ERROR",
        "The server returned an empty file instead of the encrypted backup, so nothing was imported. The server copy may be damaged; your local library is untouched.",
      );
    }
    if (res.text.length > MAX_BUNDLE_TEXT_LENGTH) {
      throw new WebDavSyncError(
        "HTTP_ERROR",
        "The file on the server is larger than VersoPad's backup limit, so it was not imported. Your local library is untouched.",
      );
    }
    return { bundleText: res.text, etag: res.etag, lastModified: res.lastModified };
  }

  /**
   * Download the remote bundle for a keep-both conflict. If it
   * vanished between probe and download (another client deleted or
   * replaced it mid-sync), that is still a conflict to surface
   * cleanly — not a misleading "no backup exists".
   */
  async #downloadForConflict(): Promise<{
    bundleText: string;
    etag: string | null;
    lastModified: string | null;
  }> {
    try {
      return await this.downloadRawBundle();
    } catch (error) {
      if (error instanceof WebDavSyncError && error.code === "NOT_FOUND") {
        throw new WebDavSyncError(
          "CONFLICT",
          "The backup on the server changed or was removed while syncing, so VersoPad stopped. Nothing was overwritten on either side; try syncing again.",
          404,
        );
      }
      throw error;
    }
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
      const unchangedSinceSync = etagsMatch(state.remoteEtag, remote.etag);
      if (!unchangedSinceSync) {
        const downloaded = await this.#downloadForConflict();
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
    // If-Match needs a strong, quoted ETag. A weak validator can
    // never satisfy If-Match (RFC 9110 strong comparison), so sending
    // one would 412 forever — even after the user chose overwrite.
    // With only a weak ETag we rely on the probe + verify read-back.
    if (remote.exists && remote.etag && !remote.etag.startsWith("W/")) {
      headers["If-Match"] = remote.etag;
    }
    if (!remote.exists) headers["If-None-Match"] = "*";
    const res = await this.#request("PUT", this.#segments, { headers, body: bundleText });
    if (res.status === 412) {
      // Lost a race between probe and PUT: keep both, same as conflict.
      const downloaded = await this.#downloadForConflict();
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
    // Verify-after-PUT: read the bundle back and compare bytes. A
    // transport that followed a 301/302 redirect rewrote the PUT to
    // a GET and returned the OLD file with HTTP 200; a proxy may
    // also truncate or cache. Only an exact read-back is success.
    let verified: Awaited<ReturnType<WebDavSyncClient["downloadRawBundle"]>>;
    try {
      verified = await this.downloadRawBundle();
    } catch (error) {
      if (error instanceof WebDavSyncError && error.code === "NOT_FOUND") {
        throw new WebDavSyncError(
          "HTTP_ERROR",
          "The server said the upload succeeded, but no backup was there when VersoPad checked. Nothing on this device was changed; check the server URL and try again.",
          404,
        );
      }
      const detail = error instanceof Error ? error.message : "verification failed";
      throw new WebDavSyncError(
        error instanceof WebDavSyncError ? error.code : "NETWORK_ERROR",
        `The upload was sent but could not be verified (${detail}) It may have reached the server; the next sync will keep both copies if the server copy moved.`,
        error instanceof WebDavSyncError ? error.status : undefined,
      );
    }
    if (verified.bundleText !== bundleText) {
      // Someone else's bundle is there now (redirect-rewrite, or a
      // race another device won): keep both, state unchanged.
      return {
        status: "conflict",
        state,
        remoteBundleText: verified.bundleText,
        remoteEtag: verified.etag,
        remoteLastModified: verified.lastModified,
        reason:
          "The backup on the server was not the one just uploaded (another device may have uploaded, or the server redirected the upload), so both copies were kept.",
      };
    }
    const etag = verified.etag ?? res.etag;
    const lastModified = verified.lastModified ?? res.lastModified;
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
