/*
 * Google Drive adapter (stream S10) — Drive REST v3, original client
 * code, no Google SDK embedded.
 *
 * Least privilege: the ONLY scope requested is
 * https://www.googleapis.com/auth/drive.appdata, and the bundle lives
 * in the hidden appDataFolder space. VersoPad cannot see, list, or
 * touch any other file in the user's Drive, and the user cannot
 * accidentally edit the bundle in the Drive UI. The uploaded object
 * is always a S9 encrypted bundle (see ./types.ts) — Google stores
 * ciphertext plus size/timing metadata only.
 *
 * Conflict token: Drive `version` + `md5Checksum` combined
 * ("<version>:<md5>"); version increments on every content change,
 * md5 identifies the exact bytes. Upload probes first and applies
 * the shared keep-both rule. Honest limit: Drive REST v3 has no
 * If-Match-style conditional update for media uploads, so a change
 * landing between probe and upload cannot be detected atomically —
 * the probe window is small and the next sync's token check catches
 * divergence as a conflict rather than compounding it.
 *
 * Unconfigured (no clientId/redirectUri in injected config) is
 * first-class: status() returns the exact console steps and every
 * operation throws SETUP_NEEDED. No client id is embedded in source.
 */

import { BUNDLE_MIME_TYPE } from "../bundle";
import {
  InMemoryOAuthTokenStore,
  OAuthSession,
  resolveFetch,
  resolveOAuthConfig,
  type OAuthConfig,
  type OAuthTokenStore,
} from "./oauth";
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
  parseProviderSyncState,
  type CloudSyncProvider,
  type ConnectStart,
  type FetchLike,
  type ProviderDownloadResult,
  type ProviderRemoteInfo,
  type ProviderStatus,
  type ProviderUploadInput,
  type ProviderUploadResult,
} from "./types";

export const GOOGLE_DRIVE_SCOPE =
  "https://www.googleapis.com/auth/drive.appdata";
export const GOOGLE_DRIVE_BUNDLE_NAME = "versopad-library.versopad-backup";

const DRIVE_API = "https://www.googleapis.com/drive/v3";
const DRIVE_UPLOAD_API = "https://www.googleapis.com/upload/drive/v3";
const FILE_FIELDS = "id,name,md5Checksum,version,modifiedTime,size";
/** Drive multipart uploads cap at 5 MB; larger bundles use resumable. */
const MULTIPART_MAX_BYTES = 4_500_000;

export const GOOGLE_DRIVE_SETUP_NEEDED =
  "Google Drive sync is not set up yet. To enable it: " +
  "(1) In Google Cloud Console (console.cloud.google.com) create or pick a project and enable the Google Drive API. " +
  "(2) Configure the OAuth consent screen (External; add yourself as a test user while the app is in Testing). " +
  "(3) Create an OAuth client ID (Android, iOS, or Desktop app type) and register the exact redirect URI VersoPad will use. " +
  "(4) Put that client ID and redirect URI into VersoPad's sync config (never into source code). " +
  "The only scope VersoPad requests is drive.appdata (its own hidden app folder). " +
  "Until then your library stays on this device; encrypted bundle export and WebDAV sync still work.";

export interface GoogleDriveProviderOptions {
  /** Injected OAuth config; omit/blank fields = unconfigured. */
  config?: OAuthConfig;
  /** Token storage; defaults to in-memory (session only). */
  tokenStore?: OAuthTokenStore;
  /** Transport override (tests, future native HTTP bridge). */
  fetch?: FetchLike;
  /** Bundle file name inside appDataFolder. */
  fileName?: string;
}

interface DriveFileMeta {
  id: string;
  versionToken: string | null;
  modifiedAt: string | null;
  size: number | null;
}

function metaFromJson(value: Record<string, unknown> | null): DriveFileMeta | null {
  if (!value || typeof value.id !== "string") return null;
  const version =
    typeof value.version === "string" || typeof value.version === "number"
      ? String(value.version)
      : null;
  const md5 = typeof value.md5Checksum === "string" ? value.md5Checksum : null;
  const size =
    typeof value.size === "string" && /^\d+$/.test(value.size)
      ? Number(value.size)
      : typeof value.size === "number"
        ? value.size
        : null;
  return {
    id: value.id,
    versionToken:
      version !== null || md5 !== null ? `${version ?? "?"}:${md5 ?? "?"}` : null,
    modifiedAt: typeof value.modifiedTime === "string" ? value.modifiedTime : null,
    size,
  };
}

export class GoogleDriveProvider implements CloudSyncProvider {
  readonly id = "google-drive" as const;
  readonly displayName = "Google Drive";
  readonly #session: OAuthSession | null;
  readonly #fileName: string;

  constructor(options: GoogleDriveProviderOptions = {}) {
    this.#fileName = options.fileName ?? GOOGLE_DRIVE_BUNDLE_NAME;
    if (
      this.#fileName.length === 0 ||
      this.#fileName.includes("/") ||
      this.#fileName.includes("'")
    ) {
      throw new CloudSyncError(
        "INVALID_INPUT",
        this.id,
        "Google Drive bundle fileName must be a plain file name.",
      );
    }
    const config = resolveOAuthConfig(this.id, this.displayName, options.config);
    this.#session = config
      ? new OAuthSession({
          providerId: this.id,
          displayName: this.displayName,
          config,
          endpoints: {
            authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
            tokenEndpoint: "https://oauth2.googleapis.com/token",
            scope: GOOGLE_DRIVE_SCOPE,
            // Offline access + consent prompt so a refresh token is
            // issued on first connect (Google only returns one then).
            extraAuthorizationParams: {
              access_type: "offline",
              prompt: "consent",
            },
            revoke: async (fetch, tokens) => {
              await fetch("https://oauth2.googleapis.com/revoke", {
                method: "POST",
                headers: {
                  "Content-Type": "application/x-www-form-urlencoded",
                },
                body: new URLSearchParams({
                  token: tokens.refreshToken ?? tokens.accessToken,
                }).toString(),
              });
            },
          },
          tokenStore: options.tokenStore ?? new InMemoryOAuthTokenStore(),
          fetch: resolveFetch(this.id, this.displayName, options.fetch),
        })
      : null;
  }

  #requireSession(): OAuthSession {
    if (!this.#session) throwSetupNeeded(this.id, GOOGLE_DRIVE_SETUP_NEEDED);
    return this.#session;
  }

  async status(): Promise<ProviderStatus> {
    if (!this.#session) {
      return {
        configured: false,
        connected: false,
        setupNeeded: GOOGLE_DRIVE_SETUP_NEEDED,
      };
    }
    return { configured: true, connected: await this.#session.hasTokens() };
  }

  async connect(): Promise<ConnectStart> {
    return this.#requireSession().beginAuthorization();
  }

  async completeConnect(input: {
    code: string;
    codeVerifier: string;
    state?: string;
    expectedState?: string;
  }): Promise<void> {
    await this.#requireSession().completeAuthorization(input);
  }

  async disconnect(): Promise<void> {
    await this.#requireSession().disconnect();
  }

  /** Find the bundle file in appDataFolder, or null. */
  async #findFile(): Promise<DriveFileMeta | null> {
    const session = this.#requireSession();
    const query = `name = '${this.#fileName}' and trashed = false`;
    const params = new URLSearchParams({
      spaces: "appDataFolder",
      q: query,
      fields: `files(${FILE_FIELDS})`,
      pageSize: "10",
    });
    const response = await session.authorizedFetch(
      `${DRIVE_API}/files?${params.toString()}`,
      { method: "GET" },
    );
    const text = await response.text().catch(() => "");
    if (response.status !== 200) {
      throw httpError(this.id, this.displayName, "check the remote backup", response.status);
    }
    const parsed = parseJsonObject(text);
    const files = Array.isArray(parsed?.files) ? parsed.files : [];
    // If duplicates somehow exist (two devices created before either
    // probed), pick the first deterministically; the token check in
    // uploadBundle still protects against silent overwrite.
    for (const file of files) {
      const meta = metaFromJson(
        typeof file === "object" && file !== null
          ? (file as Record<string, unknown>)
          : null,
      );
      if (meta) return meta;
    }
    return null;
  }

  async probe(): Promise<ProviderRemoteInfo> {
    const meta = await this.#findFile();
    if (!meta) {
      return { exists: false, versionToken: null, fileId: null, modifiedAt: null, size: null };
    }
    return {
      exists: true,
      versionToken: meta.versionToken,
      fileId: meta.id,
      modifiedAt: meta.modifiedAt,
      size: meta.size,
    };
  }

  async downloadRawBundle(): Promise<{
    bundleText: string;
    versionToken: string | null;
    fileId: string | null;
  }> {
    const session = this.#requireSession();
    const meta = await this.#findFile();
    if (!meta) throw notFoundError(this.id, this.displayName);
    const response = await session.authorizedFetch(
      `${DRIVE_API}/files/${encodeURIComponent(meta.id)}?alt=media`,
      { method: "GET" },
    );
    const text = await response.text().catch(() => "");
    if (response.status === 404) throw notFoundError(this.id, this.displayName);
    if (response.status !== 200) {
      throw httpError(this.id, this.displayName, "download the remote backup", response.status);
    }
    return { bundleText: text, versionToken: meta.versionToken, fileId: meta.id };
  }

  async uploadBundle(input: ProviderUploadInput): Promise<ProviderUploadResult> {
    const session = this.#requireSession();
    const state = parseProviderSyncState(this.id, input.state);
    const remote = await this.probe();
    if (isConflict(remote, state, input.overwriteRemote)) {
      const downloaded = await this.downloadRawBundle();
      return conflictResult(
        state,
        downloaded.bundleText,
        downloaded.versionToken ?? remote.versionToken,
        this.displayName,
      );
    }
    // Encrypt (or validate pre-encrypted) BEFORE any write request.
    const bundleText = await prepareUploadText(this.id, this.displayName, input, state);
    const metadata: Record<string, unknown> = {
      name: this.#fileName,
      mimeType: BUNDLE_MIME_TYPE,
      // parents only on create; appDataFolder is the hidden app space.
      ...(remote.fileId ? {} : { parents: ["appDataFolder"] }),
    };
    const byteLength = new TextEncoder().encode(bundleText).length;
    const response =
      byteLength <= MULTIPART_MAX_BYTES
        ? await this.#multipartUpload(session, remote.fileId, metadata, bundleText)
        : await this.#resumableUpload(session, remote.fileId, metadata, bundleText, byteLength);
    const text = await response.text().catch(() => "");
    if (response.status !== 200 && response.status !== 201) {
      throw httpError(this.id, this.displayName, "upload the encrypted backup", response.status);
    }
    let meta = metaFromJson(parseJsonObject(text));
    if (!meta?.versionToken) {
      // Read the token back so the next conflict check is exact.
      const after = await this.probe().catch(() => null);
      meta = after?.fileId
        ? {
            id: after.fileId,
            versionToken: after.versionToken,
            modifiedAt: after.modifiedAt,
            size: after.size,
          }
        : meta;
    }
    return {
      status: "uploaded",
      bundleText,
      versionToken: meta?.versionToken ?? null,
      state: uploadedState(state, meta?.versionToken ?? null, meta?.id ?? remote.fileId, input.now),
    };
  }

  async #multipartUpload(
    session: OAuthSession,
    fileId: string | null,
    metadata: Record<string, unknown>,
    bundleText: string,
  ) {
    const boundary = `versopad-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2)}`;
    const body =
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${JSON.stringify(metadata)}\r\n` +
      `--${boundary}\r\nContent-Type: ${BUNDLE_MIME_TYPE}\r\n\r\n` +
      `${bundleText}\r\n--${boundary}--\r\n`;
    const url = fileId
      ? `${DRIVE_UPLOAD_API}/files/${encodeURIComponent(fileId)}?uploadType=multipart&fields=${FILE_FIELDS}`
      : `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=${FILE_FIELDS}`;
    return session.authorizedFetch(url, {
      method: fileId ? "PATCH" : "POST",
      headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
      body,
    });
  }

  /**
   * Resumable upload for bundles over the multipart cap: initiate a
   * session (metadata only), then PUT the ciphertext to the session
   * URI in one request. Chunked resume after a dropped connection is
   * future work; a failed PUT simply retries the whole upload next
   * sync, and the conflict token check still guards correctness.
   */
  async #resumableUpload(
    session: OAuthSession,
    fileId: string | null,
    metadata: Record<string, unknown>,
    bundleText: string,
    byteLength: number,
  ) {
    const url = fileId
      ? `${DRIVE_UPLOAD_API}/files/${encodeURIComponent(fileId)}?uploadType=resumable&fields=${FILE_FIELDS}`
      : `${DRIVE_UPLOAD_API}/files?uploadType=resumable&fields=${FILE_FIELDS}`;
    const initiated = await session.authorizedFetch(url, {
      method: fileId ? "PATCH" : "POST",
      headers: {
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Type": BUNDLE_MIME_TYPE,
        "X-Upload-Content-Length": String(byteLength),
      },
      body: JSON.stringify(metadata),
    });
    const sessionUri = initiated.headers.get("location");
    if ((initiated.status !== 200 && initiated.status !== 201) || !sessionUri) {
      throw httpError(
        this.id,
        this.displayName,
        "start the encrypted backup upload",
        initiated.status,
      );
    }
    return session.authorizedFetch(sessionUri, {
      method: "PUT",
      headers: { "Content-Type": BUNDLE_MIME_TYPE },
      body: bundleText,
    });
  }

  async downloadBundle(input: {
    passphrase: string;
    state: ProviderUploadInput["state"];
    now?: Date;
  }): Promise<ProviderDownloadResult> {
    this.#requireSession();
    const downloaded = await this.downloadRawBundle();
    return finishDownload(this.id, input, downloaded);
  }
}
