/*
 * PocketBase adapter (phase 4, lane E1) — optional sync to a
 * PocketBase server the USER self-hosts (server/README.md +
 * server/schema.md + server/client-adapter.md are the contract).
 * There is no official VersoPad server and no endpoint, account, or
 * key embedded here: the base URL is injected config, the account is
 * created by the user on their own instance, and until both exist
 * this adapter is honestly UNCONFIGURED (status().setupNeeded carries
 * the exact self-host steps; every operation throws SETUP_NEEDED).
 *
 * ENCRYPTED BUNDLES ONLY, same as every provider: upload accepts
 * {library, passphrase} (encrypted via the S9 bundle module before
 * any request) or pre-encrypted bundle text that must parse as a S9
 * envelope. The one record this adapter writes holds the ciphertext
 * file plus the schema.md metadata (user, deviceId, formatVersion,
 * bundleCreatedAt, contentHash, version) — there is no field that
 * could hold plaintext, a title, or a passphrase. The account
 * password and the bundle passphrase are different secrets; the
 * passphrase never leaves the device.
 *
 * Transport is PocketBase REST over the injected FetchLike (native
 * HTTP bridge in production, mock in tests):
 *   POST /api/collections/users/auth-with-password  {identity,password}
 *   POST /api/collections/users/auth-refresh        (once, on 401)
 *   GET  /api/collections/<collection>/records?perPage=1   (probe)
 *   POST /api/collections/<collection>/records             (first upload)
 *   PATCH /api/collections/<collection>/records/:id        (update)
 *   GET  /api/files/<collection>/:id/:ciphertextFilename   (download)
 * Create/update are multipart/form-data; the body is assembled as
 * text (the bundle envelope is JSON text) so it fits the text-only
 * FetchLike/native transport. The auth token lives only in the
 * injected token store (Keystore-backed in production wiring).
 *
 * Conflict rule mirrors WebDAV/shared.ts keep-both: probe first; a
 * remote record whose version token ("<version>:<contentHash>") is
 * not exactly the token recorded at last sync — including "never
 * synced but a bundle already exists" — stops the upload, downloads
 * the remote bundle untouched, and returns a conflict with state
 * unchanged. Only overwriteRemote:true (user saw the conflict)
 * uploads anyway. Upload re-probes immediately before the write and
 * takes the conflict path if the version moved in between (the
 * probe-then-patch race client-adapter.md calls out; a server-side
 * version hook remains operator hardening, not assumed here).
 *
 * HTTPS is required (localhost excepted for dev), URLs with embedded
 * credentials/query/fragment are rejected, and transport errors are
 * generic so they cannot embed the server URL or token.
 *
 * COORDINATOR SEAM: CloudProviderId in ./types.ts does not yet
 * include "pocketbase" (that file is coordinator-owned this lane).
 * The runtime id is exactly "pocketbase" everywhere — errors, sync
 * state, status — via the single cast below; when the union gains
 * the member, delete the cast and type `id` as the literal.
 */

import {
  BUNDLE_MIME_TYPE,
  MAX_BUNDLE_TEXT_LENGTH,
  backupFilename,
  inspectBundle,
} from "../bundle";
import { resolveFetch } from "./oauth";
import {
  conflictResult,
  finishDownload,
  httpError,
  isConflict,
  notFoundError,
  parseJsonObject,
  prepareUploadText,
  throwSetupNeeded,
  uploadedState,
} from "./shared";
import {
  CloudSyncError,
  createProviderSyncState,
  parseProviderSyncState,
  type CloudProviderId,
  type CloudSyncProvider,
  type ConnectStart,
  type FetchLike,
  type ProviderDownloadResult,
  type ProviderRemoteInfo,
  type ProviderStatus,
  type ProviderSyncState,
  type ProviderUploadInput,
  type ProviderUploadResult,
} from "./types";

export const POCKETBASE_PROVIDER_ID = "pocketbase" as const;
export type PocketBaseProviderId = typeof POCKETBASE_PROVIDER_ID;

/** See the coordinator-seam note in the header. Runtime value is exact. */
const ID: CloudProviderId = POCKETBASE_PROVIDER_ID;

export const POCKETBASE_DEFAULT_COLLECTION = "bundles";
const AUTH_COLLECTION = "users";

export const POCKETBASE_SETUP_NEEDED =
  "PocketBase sync is not set up yet — it syncs to a PocketBase server you host yourself; there is no VersoPad server. To enable it: " +
  "(1) Download PocketBase from pocketbase.io, verify the release checksum, and create the superuser: ./pocketbase superuser create <admin-email> <password>. " +
  "(2) Run it bound to localhost (./pocketbase serve --http=127.0.0.1:8090) and put an HTTPS reverse proxy in front (see server/README.md; plain HTTP is refused except localhost). " +
  "(3) In the admin UI, import server/pb_schema.json (Settings → Import collections) or create the bundles collection by hand from server/schema.md, then verify the API rules are owner-only on every operation and the unique index on user exists. " +
  "(4) Create your user account in the admin UI and lock public registration (users create rule admin-only) for a personal instance. " +
  "(5) Enter your server's HTTPS URL in VersoPad's sync config and sign in with that account's email and password. " +
  "Your account password and your backup passphrase are different secrets: the server only ever stores the encrypted bundle, and the passphrase never leaves this device. " +
  "Until then your library stays on this device; encrypted bundle export and WebDAV sync still work.";

/** PocketBase session as kept in the injected token store. */
export interface PocketBaseSession {
  /** PocketBase auth JWT. A credential: Keystore storage only. */
  token: string;
  userId: string;
  email?: string;
  /** Epoch ms from the JWT exp claim; null if unknown. */
  expiresAt: number | null;
}

/**
 * Where the PocketBase session lives. Production wiring backs this
 * with the Android Keystore secure store (SyncPanel, key
 * "pocketbase.session") — never localStorage, documents, or sync
 * state. The account password is never stored anywhere.
 */
export interface PocketBaseTokenStore {
  get(): Promise<PocketBaseSession | null>;
  set(session: PocketBaseSession): Promise<void>;
  clear(): Promise<void>;
}

/** Session-only store for tests. Redacted JSON. */
export class InMemoryPocketBaseTokenStore implements PocketBaseTokenStore {
  #session: PocketBaseSession | null = null;

  async get(): Promise<PocketBaseSession | null> {
    return this.#session ? { ...this.#session } : null;
  }

  async set(session: PocketBaseSession): Promise<void> {
    if (typeof session?.token !== "string" || session.token.length === 0) {
      throw new Error("PocketBaseSession.token must be a non-empty string.");
    }
    this.#session = { ...session };
  }

  async clear(): Promise<void> {
    this.#session = null;
  }

  toJSON(): { hasSession: boolean } {
    return { hasSession: this.#session !== null };
  }
}

/**
 * Validate a persisted session (secure-store JSON); null on any
 * damage, so a corrupted entry reads as signed-out, never throws
 * into status().
 */
export function parsePocketBaseSession(value: unknown): PocketBaseSession | null {
  let parsed: unknown = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value) as unknown;
    } catch {
      return null;
    }
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return null;
  }
  const s = parsed as Partial<PocketBaseSession>;
  if (
    typeof s.token !== "string" ||
    s.token.length === 0 ||
    s.token.length > 8192 ||
    typeof s.userId !== "string" ||
    s.userId.length === 0 ||
    s.userId.length > 256 ||
    !(s.email === undefined || (typeof s.email === "string" && s.email.length <= 320)) ||
    !(
      s.expiresAt === null ||
      s.expiresAt === undefined ||
      (typeof s.expiresAt === "number" && Number.isFinite(s.expiresAt))
    )
  ) {
    return null;
  }
  return {
    token: s.token,
    userId: s.userId,
    ...(s.email !== undefined ? { email: s.email } : {}),
    expiresAt: s.expiresAt ?? null,
  };
}

/** Fresh sync state for this provider (runtime providerId "pocketbase"). */
export function createPocketBaseSyncState(deviceId: string): ProviderSyncState {
  return createProviderSyncState(ID, deviceId);
}

/** Validate persisted sync state; throws INVALID_INPUT on bad shape. */
export function parsePocketBaseSyncState(value: unknown): ProviderSyncState {
  return parseProviderSyncState(ID, value);
}

export interface PocketBaseConfig {
  /**
   * The user's own PocketBase base URL, e.g.
   * "https://sync.example.com" (a path prefix is allowed for
   * reverse-proxy mounts). HTTPS required; http only for localhost.
   * Never hardcode a value in source.
   */
  baseUrl?: string;
  /** Bundles collection name; defaults to "bundles" (schema.md). */
  collection?: string;
}

export interface PocketBaseProviderOptions {
  /** Injected config; missing baseUrl = unconfigured. */
  config?: PocketBaseConfig;
  /** Injected session store; missing = unconfigured. */
  tokenStore?: PocketBaseTokenStore;
  /** Transport override (tests, native HTTP bridge). */
  fetch?: FetchLike;
}

function isLocalhost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  return host === "localhost" || host === "127.0.0.1" || host === "::1";
}

/**
 * Validate + normalize a PocketBase base URL (no trailing slash).
 * HTTPS required, http only for localhost; embedded credentials,
 * query, and fragment rejected so secrets can never ride in the URL.
 * Throws INVALID_INPUT with a plain-language reason.
 */
export function validatePocketBaseBaseUrl(baseUrl: string): string {
  let url: URL;
  try {
    url = new URL(baseUrl.trim());
  } catch {
    throw new CloudSyncError(
      "INVALID_INPUT",
      ID,
      "Enter a valid PocketBase server URL, like https://sync.example.com",
    );
  }
  if (url.username || url.password) {
    throw new CloudSyncError(
      "INVALID_INPUT",
      ID,
      "Put your email and password in the sign-in fields, not in the server URL.",
    );
  }
  if (url.search || url.hash) {
    throw new CloudSyncError(
      "INVALID_INPUT",
      ID,
      "The PocketBase server URL must not contain a query or fragment.",
    );
  }
  if (url.protocol === "http:") {
    if (!isLocalhost(url.hostname)) {
      throw new CloudSyncError(
        "INVALID_INPUT",
        ID,
        "PocketBase sync needs an HTTPS server URL. Plain HTTP would expose your account password and sign-in token on the network (the backup itself is encrypted, but they would not be). HTTP is allowed only for a localhost test server — put an HTTPS reverse proxy in front (server/README.md).",
      );
    }
  } else if (url.protocol !== "https:") {
    throw new CloudSyncError(
      "INVALID_INPUT",
      ID,
      "The PocketBase server URL must start with https://",
    );
  }
  return url.toString().replace(/\/+$/, "");
}

function validateCollectionName(collection: string): string {
  if (!/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(collection)) {
    throw new CloudSyncError(
      "INVALID_INPUT",
      ID,
      "The PocketBase collection name must be a plain collection name like bundles (letters, digits, underscores).",
    );
  }
  return collection;
}

/** Epoch ms from a JWT exp claim; null when absent/unparseable. */
function jwtExpiresAt(token: string): number | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = payload + "=".repeat((4 - (payload.length % 4)) % 4);
    const parsed = JSON.parse(atob(padded)) as { exp?: unknown };
    return typeof parsed.exp === "number" && Number.isFinite(parsed.exp)
      ? parsed.exp * 1000
      : null;
  } catch {
    return null;
  }
}

interface BundleRecord {
  id: string;
  version: number | null;
  contentHash: string | null;
  ciphertextFilename: string | null;
  updated: string | null;
}

function recordFromJson(value: Record<string, unknown> | null): BundleRecord | null {
  if (!value || typeof value.id !== "string" || value.id.length === 0) return null;
  const version =
    typeof value.version === "number" && Number.isFinite(value.version)
      ? value.version
      : typeof value.version === "string" && /^\d+$/.test(value.version)
        ? Number(value.version)
        : null;
  return {
    id: value.id,
    version,
    contentHash: typeof value.contentHash === "string" ? value.contentHash : null,
    ciphertextFilename:
      typeof value.ciphertext === "string" && value.ciphertext.length > 0
        ? value.ciphertext
        : null,
    updated: typeof value.updated === "string" ? value.updated : null,
  };
}

/** Opaque conflict token: version counter + ciphertext hash. */
function versionTokenOf(record: BundleRecord): string | null {
  if (record.version !== null && record.contentHash) {
    return `${record.version}:${record.contentHash}`;
  }
  if (record.contentHash) return record.contentHash;
  if (record.version !== null) return `v${record.version}`;
  return null;
}

async function sha256Hex(text: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new CloudSyncError(
      "NETWORK_ERROR",
      ID,
      "WebCrypto is not available here, so the encrypted backup cannot be prepared for PocketBase sync.",
    );
  }
  const digest = await subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Assemble a multipart/form-data body as text. The ciphertext file
 * part carries the exact bundle envelope text; the boundary is
 * random and verified absent from the bundle text, so the payload
 * can never break out of its part.
 */
function multipartBody(
  fields: Record<string, string>,
  file: { field: string; filename: string; contentType: string; text: string },
): { contentType: string; body: string } {
  let boundary = "";
  do {
    const bytes = new Uint8Array(18);
    globalThis.crypto.getRandomValues(bytes);
    boundary =
      "----VersoPadPocketBase" +
      [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  } while (file.text.includes(boundary));
  const parts: string[] = [];
  for (const [name, value] of Object.entries(fields)) {
    parts.push(
      `--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`,
    );
  }
  parts.push(
    `--${boundary}\r\nContent-Disposition: form-data; name="${file.field}"; filename="${file.filename}"\r\nContent-Type: ${file.contentType}\r\n\r\n${file.text}\r\n`,
  );
  parts.push(`--${boundary}--\r\n`);
  return {
    contentType: `multipart/form-data; boundary=${boundary}`,
    body: parts.join(""),
  };
}

export class PocketBaseProvider implements CloudSyncProvider {
  readonly id = ID;
  readonly displayName = "PocketBase (self-hosted)";
  readonly #baseUrl: string | null;
  readonly #collection: string;
  readonly #tokenStore: PocketBaseTokenStore | null;
  readonly #fetch: FetchLike | null;

  constructor(options: PocketBaseProviderOptions = {}) {
    const baseUrl = options.config?.baseUrl?.trim();
    // A present-but-invalid URL is a hard INVALID_INPUT (clearer than
    // failing at the server); a missing one is the UNCONFIGURED state.
    this.#baseUrl = baseUrl ? validatePocketBaseBaseUrl(baseUrl) : null;
    const collection = options.config?.collection?.trim();
    this.#collection = collection
      ? validateCollectionName(collection)
      : POCKETBASE_DEFAULT_COLLECTION;
    this.#tokenStore = options.tokenStore ?? null;
    // Only resolve a transport when configured, so constructing an
    // unconfigured adapter never fails for unrelated reasons.
    this.#fetch =
      this.#baseUrl && this.#tokenStore
        ? resolveFetch(ID, this.displayName, options.fetch)
        : null;
  }

  get #configured(): boolean {
    return this.#baseUrl !== null && this.#tokenStore !== null;
  }

  #requireConfigured(): void {
    if (!this.#configured) throwSetupNeeded(ID, POCKETBASE_SETUP_NEEDED);
  }

  async status(): Promise<ProviderStatus> {
    if (!this.#configured || !this.#tokenStore) {
      return {
        configured: false,
        connected: false,
        setupNeeded: POCKETBASE_SETUP_NEEDED,
      };
    }
    let connected = false;
    try {
      connected = parsePocketBaseSession(await this.#tokenStore.get()) !== null;
    } catch {
      connected = false;
    }
    return { configured: true, connected };
  }

  /**
   * No browser flow: sign-in is email/password against the user's own
   * server (signIn). connect() only verifies a stored session exists;
   * signed-out is NOT_CONNECTED, never fake-connected.
   */
  async connect(): Promise<ConnectStart> {
    this.#requireConfigured();
    await this.#session();
    return { kind: "external-token", authorizationUrl: null };
  }

  async completeConnect(_input: {
    code: string;
    codeVerifier: string;
    state?: string;
    expectedState?: string;
  }): Promise<void> {
    this.#requireConfigured();
    throw new CloudSyncError(
      "INVALID_INPUT",
      ID,
      "PocketBase sign-in does not use an authorization code; sign in with your server account email and password.",
    );
  }

  /**
   * Email/password sign-in against the user's own PocketBase. The
   * password is sent once to that server and never stored; only the
   * returned session token is kept, in the injected token store.
   */
  async signIn(
    email: string,
    password: string,
  ): Promise<{ userId: string; email: string | null }> {
    this.#requireConfigured();
    const identity = typeof email === "string" ? email.trim() : "";
    if (!identity || typeof password !== "string" || password.length === 0) {
      throw new CloudSyncError(
        "INVALID_INPUT",
        ID,
        "Enter your PocketBase account email and password.",
      );
    }
    const res = await this.#rawRequest(
      `/api/collections/${AUTH_COLLECTION}/auth-with-password`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identity, password }),
      },
    );
    const session = res.status === 200 ? sessionFromAuthResponse(res.text) : null;
    if (!session) {
      if (res.status === 400 || res.status === 401 || res.status === 403) {
        throw new CloudSyncError(
          "AUTH_FAILED",
          ID,
          "PocketBase didn't accept that email/password. Check the account exists on your server (admin UI → users) and try again; nothing was synced.",
          res.status,
        );
      }
      throw httpError(ID, this.displayName, "sign in", res.status);
    }
    await this.#tokenStore!.set(session);
    return { userId: session.userId, email: session.email ?? null };
  }

  /**
   * Local sign-out: PocketBase auth tokens are stateless JWTs with no
   * revocation endpoint, so clearing the stored session is the whole
   * operation. Local library and the server bundle are untouched.
   */
  async disconnect(): Promise<void> {
    this.#requireConfigured();
    await this.#tokenStore!.clear();
  }

  async #session(): Promise<PocketBaseSession> {
    this.#requireConfigured();
    let session: PocketBaseSession | null = null;
    try {
      session = parsePocketBaseSession(await this.#tokenStore!.get());
    } catch {
      session = null;
    }
    if (!session) {
      throw new CloudSyncError(
        "NOT_CONNECTED",
        ID,
        "Sign in to your PocketBase server first. Sync is optional and your library stays on this device until you do.",
      );
    }
    return session;
  }

  /** Transport call with generic errors (never embeds URL/token). */
  async #rawRequest(
    path: string,
    init: { method: string; headers?: Record<string, string>; body?: string },
  ): Promise<{ status: number; text: string }> {
    this.#requireConfigured();
    let response;
    try {
      response = await this.#fetch!(`${this.#baseUrl}${path}`, {
        method: init.method,
        headers: init.headers ?? {},
        ...(init.body !== undefined ? { body: init.body } : {}),
      });
    } catch {
      throw new CloudSyncError(
        "NETWORK_ERROR",
        ID,
        "Could not reach your PocketBase server. Check the server URL and your connection; nothing was synced.",
      );
    }
    return { status: response.status, text: await response.text().catch(() => "") };
  }

  /**
   * Authenticated request. An expired/401 token gets exactly one
   * auth-refresh and one retry; a rejected refresh clears the stored
   * session and surfaces a clean AUTH_FAILED (sign in again) — never
   * a loop, never a fake success.
   */
  async #request(
    path: string,
    init: { method: string; headers?: Record<string, string>; body?: string },
  ): Promise<{ status: number; text: string }> {
    const attempt = (token: string) =>
      this.#rawRequest(path, {
        method: init.method,
        headers: { Authorization: token, ...(init.headers ?? {}) },
        ...(init.body !== undefined ? { body: init.body } : {}),
      });
    let session = await this.#session();
    if (session.expiresAt !== null && session.expiresAt - 60_000 <= Date.now()) {
      session = await this.#refresh(session);
    }
    let response = await attempt(session.token);
    if (response.status === 401) {
      session = await this.#refresh(session);
      response = await attempt(session.token);
    }
    if (response.status === 401 || response.status === 403) {
      await this.#tokenStore!.clear().catch(() => undefined);
      throw new CloudSyncError(
        "AUTH_FAILED",
        ID,
        `Your PocketBase server rejected the sign-in (HTTP ${response.status}). Sign in again; nothing was synced.`,
        response.status,
      );
    }
    return response;
  }

  async #refresh(session: PocketBaseSession): Promise<PocketBaseSession> {
    const res = await this.#rawRequest(
      `/api/collections/${AUTH_COLLECTION}/auth-refresh`,
      { method: "POST", headers: { Authorization: session.token } },
    );
    const refreshed = res.status === 200 ? sessionFromAuthResponse(res.text) : null;
    if (!refreshed) {
      await this.#tokenStore!.clear().catch(() => undefined);
      throw new CloudSyncError(
        "AUTH_FAILED",
        ID,
        "Your PocketBase sign-in has expired. Sign in again to sync; nothing was synced.",
        res.status,
      );
    }
    await this.#tokenStore!.set(refreshed);
    return refreshed;
  }

  /** The one bundle record for this account, or null. Owner-only list. */
  async #probeRecord(): Promise<BundleRecord | null> {
    const res = await this.#request(
      `/api/collections/${this.#collection}/records?perPage=1`,
      { method: "GET" },
    );
    if (res.status === 404) {
      throw new CloudSyncError(
        "HTTP_ERROR",
        ID,
        `Your PocketBase server has no "${this.#collection}" collection yet. Import server/pb_schema.json or create it from server/schema.md, then try again. Nothing was synced.`,
        404,
      );
    }
    if (res.status !== 200) {
      throw httpError(ID, this.displayName, "check the remote backup", res.status);
    }
    const parsed = parseJsonObject(res.text);
    const items = parsed && Array.isArray(parsed.items) ? parsed.items : [];
    const first =
      items.length > 0 && typeof items[0] === "object" && items[0] !== null
        ? (items[0] as Record<string, unknown>)
        : null;
    return recordFromJson(first);
  }

  async probe(): Promise<ProviderRemoteInfo> {
    this.#requireConfigured();
    const record = await this.#probeRecord();
    if (!record) {
      return { exists: false, versionToken: null, fileId: null, modifiedAt: null, size: null };
    }
    return {
      exists: true,
      versionToken: versionTokenOf(record),
      fileId: record.id,
      modifiedAt: record.updated,
      size: null,
    };
  }

  async downloadRawBundle(): Promise<{
    bundleText: string;
    versionToken: string | null;
    fileId: string | null;
  }> {
    this.#requireConfigured();
    const record = await this.#probeRecord();
    if (!record) throw notFoundError(ID, this.displayName);
    return this.#downloadRecord(record);
  }

  async #downloadRecord(record: BundleRecord): Promise<{
    bundleText: string;
    versionToken: string | null;
    fileId: string | null;
  }> {
    if (!record.ciphertextFilename) {
      throw httpError(ID, this.displayName, "download the remote backup", 200);
    }
    const res = await this.#request(
      `/api/files/${this.#collection}/${encodeURIComponent(record.id)}/${encodeURIComponent(record.ciphertextFilename)}`,
      { method: "GET" },
    );
    if (res.status === 404) throw notFoundError(ID, this.displayName);
    if (res.status !== 200) {
      throw httpError(ID, this.displayName, "download the remote backup", res.status);
    }
    if (res.text.length > MAX_BUNDLE_TEXT_LENGTH) {
      throw new CloudSyncError(
        "HTTP_ERROR",
        ID,
        "The backup on your PocketBase server is larger than VersoPad's bundle limit, so it was not downloaded.",
      );
    }
    return {
      bundleText: res.text,
      versionToken: versionTokenOf(record),
      fileId: record.id,
    };
  }

  async uploadBundle(input: ProviderUploadInput): Promise<ProviderUploadResult> {
    this.#requireConfigured();
    const state = parseProviderSyncState(ID, input.state);
    const session = await this.#session();
    const first = await this.#probeRecord();
    const remote: ProviderRemoteInfo = first
      ? {
          exists: true,
          versionToken: versionTokenOf(first),
          fileId: first.id,
          modifiedAt: first.updated,
          size: null,
        }
      : { exists: false, versionToken: null, fileId: null, modifiedAt: null, size: null };
    if (isConflict(remote, state, input.overwriteRemote)) {
      const downloaded = await this.#downloadRecord(first!);
      return conflictResult(
        state,
        downloaded.bundleText,
        downloaded.versionToken ?? remote.versionToken,
        this.displayName,
      );
    }
    // Encrypt (or validate pre-encrypted) BEFORE any write request.
    const bundleText = await prepareUploadText(ID, this.displayName, input, state);
    const header = inspectBundle(bundleText);
    const fields: Record<string, string> = {
      deviceId: state.deviceId,
      formatVersion: String(header.formatVersion),
      bundleCreatedAt: header.createdAt,
      contentHash: await sha256Hex(bundleText),
    };
    const file = {
      field: "ciphertext",
      filename: backupFilename(input.now ?? new Date()),
      contentType: BUNDLE_MIME_TYPE,
      text: bundleText,
    };

    // Re-probe immediately before the write: if the record appeared
    // or its version moved since the first probe, another device won
    // the race — keep both instead of overwriting (unless the user
    // already chose overwrite after seeing a conflict).
    const current = await this.#probeRecord();
    const moved =
      (first === null) !== (current === null) ||
      (first !== null &&
        current !== null &&
        versionTokenOf(first) !== versionTokenOf(current));
    if (moved && !input.overwriteRemote) {
      const downloaded = await this.#downloadRecord(current!);
      return conflictResult(
        state,
        downloaded.bundleText,
        downloaded.versionToken,
        this.displayName,
        true,
      );
    }

    const write = async (record: BundleRecord | null) => {
      const body = multipartBody(
        {
          ...(record ? {} : { user: session.userId }),
          ...fields,
          version: String((record?.version ?? 0) + 1),
        },
        file,
      );
      return this.#request(
        record
          ? `/api/collections/${this.#collection}/records/${encodeURIComponent(record.id)}`
          : `/api/collections/${this.#collection}/records`,
        {
          method: record ? "PATCH" : "POST",
          headers: { "Content-Type": body.contentType },
          body: body.body,
        },
      );
    };

    let res = await write(current);
    if ((res.status < 200 || res.status >= 300) && current === null) {
      // Unique-index race: another device created the record between
      // probe and create. Keep both, or patch it if overwrite was
      // already the user's explicit choice.
      const raced = await this.#probeRecord().catch(() => null);
      if (raced && !input.overwriteRemote) {
        const downloaded = await this.#downloadRecord(raced);
        return conflictResult(
          state,
          downloaded.bundleText,
          downloaded.versionToken,
          this.displayName,
          true,
        );
      }
      if (raced && input.overwriteRemote) {
        res = await write(raced);
      }
    }
    if (res.status < 200 || res.status >= 300) {
      throw httpError(ID, this.displayName, "upload the encrypted backup", res.status);
    }
    let written = recordFromJson(parseJsonObject(res.text));
    if (!written || versionTokenOf(written) === null) {
      written = (await this.#probeRecord().catch(() => null)) ?? written;
    }
    const versionToken = written ? versionTokenOf(written) : null;
    return {
      status: "uploaded",
      bundleText,
      versionToken,
      state: uploadedState(state, versionToken, written?.id ?? null, input.now),
    };
  }

  async downloadBundle(input: {
    passphrase: string;
    state: ProviderUploadInput["state"];
    now?: Date;
  }): Promise<ProviderDownloadResult> {
    this.#requireConfigured();
    const downloaded = await this.downloadRawBundle();
    return finishDownload(ID, input, downloaded);
  }
}

/** {token, record:{id,email}} auth response → stored session. */
function sessionFromAuthResponse(text: string): PocketBaseSession | null {
  const parsed = parseJsonObject(text);
  if (!parsed || typeof parsed.token !== "string" || parsed.token.length === 0) {
    return null;
  }
  const record =
    typeof parsed.record === "object" && parsed.record !== null
      ? (parsed.record as Record<string, unknown>)
      : null;
  if (!record || typeof record.id !== "string" || record.id.length === 0) {
    return null;
  }
  return {
    token: parsed.token,
    userId: record.id,
    ...(typeof record.email === "string" ? { email: record.email } : {}),
    expiresAt: jwtExpiresAt(parsed.token),
  };
}
