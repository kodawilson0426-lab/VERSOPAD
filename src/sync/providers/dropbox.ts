/*
 * Dropbox adapter (stream S10) — Dropbox API v2, original client
 * code, no Dropbox SDK embedded.
 *
 * Least privilege: the Dropbox app must be registered as an
 * "App folder" app, so every path here is relative to
 * /Apps/<app name>/ in the user's Dropbox and VersoPad can see
 * nothing outside it. Requested scopes are only
 * files.metadata.read + files.content.read + files.content.write.
 * The uploaded object is always a S9 encrypted bundle (see
 * ./types.ts) — Dropbox stores ciphertext plus size/timing metadata.
 *
 * Conflict token: Dropbox `rev` (content_hash is recorded in the
 * token only as a fallback if rev is absent). Unlike Drive, Dropbox
 * upload supports a real optimistic-concurrency guard: write mode
 * {".tag":"update", update:<rev>} fails with 409 if the file changed
 * since the probe, and mode "add" fails if the file appeared. Either
 * 409 takes the keep-both conflict path. Explicit overwrite uses
 * mode "overwrite" and only after the user chose the local side.
 *
 * Unconfigured (no clientId/redirectUri in injected config — Dropbox
 * calls the client id the "app key") is first-class: status()
 * returns the exact console steps and every operation throws
 * SETUP_NEEDED. No app key is embedded in source.
 */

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

export const DROPBOX_SCOPES =
  "files.metadata.read files.content.read files.content.write";
export const DROPBOX_BUNDLE_PATH = "/versopad-library.versopad-backup";

const DROPBOX_API = "https://api.dropboxapi.com/2";
const DROPBOX_CONTENT_API = "https://content.dropboxapi.com/2";

export const DROPBOX_SETUP_NEEDED =
  "Dropbox sync is not set up yet. To enable it: " +
  "(1) In the Dropbox App Console (dropbox.com/developers/apps) create an app with API 'Scoped access' and access type 'App folder' (not Full Dropbox). " +
  "(2) On the Permissions tab enable only files.metadata.read, files.content.read, and files.content.write. " +
  "(3) On the Settings tab add the exact redirect URI VersoPad will use, and copy the app key. " +
  "(4) Put that app key (as the OAuth client ID) and redirect URI into VersoPad's sync config (never into source code). " +
  "VersoPad then sees only its own app folder. Until then your library stays on this device; encrypted bundle export and WebDAV sync still work.";

export interface DropboxProviderOptions {
  /** Injected OAuth config (clientId = Dropbox app key). */
  config?: OAuthConfig;
  /** Token storage; defaults to in-memory (session only). */
  tokenStore?: OAuthTokenStore;
  /** Transport override (tests, future native HTTP bridge). */
  fetch?: FetchLike;
  /** Path inside the app folder. Default /versopad-library.versopad-backup */
  remotePath?: string;
}

interface DropboxMeta {
  versionToken: string | null;
  modifiedAt: string | null;
  size: number | null;
}

function metaFromJson(value: Record<string, unknown> | null): DropboxMeta | null {
  if (!value || value[".tag"] === "folder") return null;
  const rev = typeof value.rev === "string" ? value.rev : null;
  const contentHash =
    typeof value.content_hash === "string" ? value.content_hash : null;
  if (rev === null && contentHash === null && typeof value.path_lower !== "string") {
    return null;
  }
  return {
    versionToken: rev ?? contentHash,
    modifiedAt:
      typeof value.server_modified === "string" ? value.server_modified : null,
    size: typeof value.size === "number" ? value.size : null,
  };
}

/** True for Dropbox 409 path/not_found style errors. */
function isNotFoundBody(text: string): boolean {
  const parsed = parseJsonObject(text);
  const summary =
    typeof parsed?.error_summary === "string" ? parsed.error_summary : "";
  return summary.includes("not_found");
}

export class DropboxProvider implements CloudSyncProvider {
  readonly id = "dropbox" as const;
  readonly displayName = "Dropbox";
  readonly #session: OAuthSession | null;
  readonly #remotePath: string;

  constructor(options: DropboxProviderOptions = {}) {
    const path = options.remotePath ?? DROPBOX_BUNDLE_PATH;
    if (
      !path.startsWith("/") ||
      path.length < 2 ||
      path.split("/").some((s) => s === "." || s === "..") ||
      /[\u0000-\u001f\\]/.test(path)
    ) {
      throw new CloudSyncError(
        "INVALID_INPUT",
        this.id,
        "Dropbox remotePath must be an absolute path inside the app folder, like /versopad-library.versopad-backup",
      );
    }
    this.#remotePath = path;
    const config = resolveOAuthConfig(this.id, this.displayName, options.config);
    this.#session = config
      ? new OAuthSession({
          providerId: this.id,
          displayName: this.displayName,
          config,
          endpoints: {
            authorizationEndpoint: "https://www.dropbox.com/oauth2/authorize",
            tokenEndpoint: "https://api.dropboxapi.com/oauth2/token",
            scope: DROPBOX_SCOPES,
            // Short-lived access tokens + refresh token (PKCE public
            // client; no app secret is used or embedded).
            extraAuthorizationParams: { token_access_type: "offline" },
            revoke: async (fetch, tokens) => {
              await fetch(`${DROPBOX_API}/auth/token/revoke`, {
                method: "POST",
                headers: { Authorization: `Bearer ${tokens.accessToken}` },
              });
            },
          },
          tokenStore: options.tokenStore ?? new InMemoryOAuthTokenStore(),
          fetch: resolveFetch(this.id, this.displayName, options.fetch),
        })
      : null;
  }

  #requireSession(): OAuthSession {
    if (!this.#session) throwSetupNeeded(this.id, DROPBOX_SETUP_NEEDED);
    return this.#session;
  }

  async status(): Promise<ProviderStatus> {
    if (!this.#session) {
      return {
        configured: false,
        connected: false,
        setupNeeded: DROPBOX_SETUP_NEEDED,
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

  async probe(): Promise<ProviderRemoteInfo> {
    const session = this.#requireSession();
    const response = await session.authorizedFetch(
      `${DROPBOX_API}/files/get_metadata`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: this.#remotePath, include_deleted: false }),
      },
    );
    const text = await response.text().catch(() => "");
    if (response.status === 409 && isNotFoundBody(text)) {
      return { exists: false, versionToken: null, fileId: null, modifiedAt: null, size: null };
    }
    if (response.status !== 200) {
      throw httpError(this.id, this.displayName, "check the remote backup", response.status);
    }
    const meta = metaFromJson(parseJsonObject(text));
    if (!meta) {
      return { exists: false, versionToken: null, fileId: null, modifiedAt: null, size: null };
    }
    return {
      exists: true,
      versionToken: meta.versionToken,
      fileId: null,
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
    const response = await session.authorizedFetch(
      `${DROPBOX_CONTENT_API}/files/download`,
      {
        method: "POST",
        headers: {
          "Dropbox-API-Arg": JSON.stringify({ path: this.#remotePath }),
        },
      },
    );
    const text = await response.text().catch(() => "");
    if (response.status === 409 && isNotFoundBody(text)) {
      throw notFoundError(this.id, this.displayName);
    }
    if (response.status !== 200) {
      throw httpError(this.id, this.displayName, "download the remote backup", response.status);
    }
    const resultHeader = response.headers.get("dropbox-api-result");
    const meta = resultHeader ? metaFromJson(parseJsonObject(resultHeader)) : null;
    return { bundleText: text, versionToken: meta?.versionToken ?? null, fileId: null };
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
    // Optimistic-concurrency write mode: "add" when absent, "update"
    // pinned to the probed rev when present and unchanged, plain
    // "overwrite" only for explicit user-chosen overwrite.
    const mode: unknown = input.overwriteRemote
      ? "overwrite"
      : !remote.exists
        ? "add"
        : remote.versionToken !== null
          ? { ".tag": "update", update: remote.versionToken }
          : "overwrite";
    const response = await session.authorizedFetch(
      `${DROPBOX_CONTENT_API}/files/upload`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/octet-stream",
          "Dropbox-API-Arg": JSON.stringify({
            path: this.#remotePath,
            mode,
            autorename: false,
            mute: true,
          }),
        },
        body: bundleText,
      },
    );
    const text = await response.text().catch(() => "");
    if (response.status === 409) {
      // Lost a race between probe and upload: keep both.
      const downloaded = await this.downloadRawBundle();
      return conflictResult(
        state,
        downloaded.bundleText,
        downloaded.versionToken,
        this.displayName,
        true,
      );
    }
    if (response.status !== 200) {
      throw httpError(this.id, this.displayName, "upload the encrypted backup", response.status);
    }
    let meta = metaFromJson(parseJsonObject(text));
    if (!meta?.versionToken) {
      const after = await this.probe().catch(() => null);
      meta = after
        ? { versionToken: after.versionToken, modifiedAt: after.modifiedAt, size: after.size }
        : meta;
    }
    return {
      status: "uploaded",
      bundleText,
      versionToken: meta?.versionToken ?? null,
      state: uploadedState(state, meta?.versionToken ?? null, null, input.now),
    };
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
