/*
 * Firebase Storage adapter (stream S10) — Firebase Storage REST API
 * (firebasestorage.googleapis.com/v0), original client code, NO
 * Firebase SDK embedded and no google-services.json read.
 *
 * Why REST works without the SDK: uploading/downloading a Storage
 * object over REST needs only the bucket name and a Firebase Auth ID
 * token as a Bearer credential. Sign-in itself (email/password,
 * Google, anonymous) is NOT done here — the coordinator injects an
 * `idTokenProvider` that returns the current user's ID token from
 * whatever auth layer ships later, and can force-refresh it on a 401.
 * Registering the Firebase project, enabling Auth + Storage, writing
 * security rules, and (if the native SDK is ever adopted) adding
 * google-services.json are Jane's/coordinator's later steps; until
 * config is injected this adapter is honestly UNCONFIGURED:
 * status() returns the exact steps and every operation throws
 * SETUP_NEEDED. No apiKey, bucket, or project id is embedded; the
 * apiKey config field exists only because Jane's Firebase config
 * contains one — the Storage REST calls below do not need it, and it
 * is never sent unless a future Auth REST call requires it.
 *
 * The uploaded object is always a S9 encrypted bundle (see
 * ./types.ts) — Firebase stores ciphertext plus size/timing metadata.
 *
 * Conflict token: object `generation` (changes on every overwrite),
 * with `md5Hash` as fallback. Honest limit: the Firebase Storage
 * REST upload endpoint offers no documented generation precondition
 * (the GCS JSON API's ifGenerationMatch needs a Google OAuth token,
 * not a Firebase ID token), so conflict detection is probe-then-
 * upload like Drive; a change landing inside that small window is
 * caught as a token mismatch on the next sync, not atomically.
 *
 * SECURITY RULES ARE LOAD-BEARING. The default object path is shared
 * across every user of the Firebase project. The coordinator should
 * pass a per-user objectPath (e.g. "users/<uid>/versopad-library
 * .versopad-backup") and Jane's Storage rules must require auth and
 * restrict each user to their own prefix — exact rule shape is in
 * docs/lanes/S10-cloud-providers.md. The bundle is encrypted either
 * way, but rules decide who can overwrite/delete it.
 */

import { BUNDLE_MIME_TYPE } from "../bundle";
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

export const FIREBASE_DEFAULT_OBJECT_PATH =
  "versopad/versopad-library.versopad-backup";

const STORAGE_API = "https://firebasestorage.googleapis.com/v0";

export const FIREBASE_SETUP_NEEDED =
  "Firebase sync is not set up yet. Honest cost note first: Cloud Storage for Firebase is NOT available on the free Spark plan (Google ended Spark bucket access; Storage requires the pay-as-you-go Blaze plan with a billing account linked, though Blaze includes a no-cost quota in some regions — verify current terms in the console before relying on it, VersoPad cannot promise it stays free). If you do not want a billing account linked, use WebDAV, PocketBase, Drive, or Dropbox instead. To enable Firebase anyway: " +
  "(1) In the Firebase console (console.firebase.google.com) create a project on the Blaze plan and add an Android app with package name com.coldakoda.versopad. " +
  "(2) Enable Firebase Authentication (at least one sign-in provider) and Cloud Storage, and set Storage security rules so only a signed-in user can read/write their own versopad path. " +
  "(3) Copy the storage bucket name (like your-project.appspot.com) from Project settings. " +
  "(4) Put the bucket name into VersoPad's sync config and wire the signed-in user's ID token provider (coordinator step; google-services.json is only needed if the native Firebase SDK is adopted later — this REST adapter does not read it). " +
  "Until then your library stays on this device; encrypted bundle export and WebDAV sync still work.";

/**
 * Returns the current Firebase Auth ID token, or null when signed
 * out. Must be non-interactive (status() calls it) — never pop a
 * sign-in UI from here. `forceRefresh:true` is passed after a 401 so
 * the auth layer can mint a fresh token before one retry.
 */
export type FirebaseIdTokenProvider = (
  forceRefresh?: boolean,
) => Promise<string | null>;

export interface FirebaseConfig {
  /** Storage bucket, e.g. "your-project.appspot.com". Jane-supplied. */
  storageBucket?: string;
  /**
   * From Jane's Firebase project config, if supplied. Not embedded,
   * not sent by the Storage REST calls in this adapter; kept in the
   * config shape so coordinator wiring has one place for it.
   */
  apiKey?: string;
  /**
   * Object path in the bucket. Coordinator should pass a per-user
   * path ("users/<uid>/versopad-library.versopad-backup") matched by
   * security rules; default is a shared project path.
   */
  objectPath?: string;
}

export interface FirebaseProviderOptions {
  /** Injected Firebase config; missing bucket = unconfigured. */
  config?: FirebaseConfig;
  /** Injected ID-token source; missing = unconfigured. */
  idTokenProvider?: FirebaseIdTokenProvider;
  /** Transport override (tests, future native HTTP bridge). */
  fetch?: FetchLike;
}

interface FirebaseMeta {
  versionToken: string | null;
  modifiedAt: string | null;
  size: number | null;
}

function metaFromJson(value: Record<string, unknown> | null): FirebaseMeta | null {
  if (!value || typeof value.name !== "string") return null;
  const generation =
    typeof value.generation === "string" || typeof value.generation === "number"
      ? String(value.generation)
      : null;
  const md5 = typeof value.md5Hash === "string" ? value.md5Hash : null;
  const size =
    typeof value.size === "string" && /^\d+$/.test(value.size)
      ? Number(value.size)
      : typeof value.size === "number"
        ? value.size
        : null;
  return {
    versionToken: generation ?? md5,
    modifiedAt: typeof value.updated === "string" ? value.updated : null,
    size,
  };
}

export class FirebaseProvider implements CloudSyncProvider {
  readonly id = "firebase" as const;
  readonly displayName = "Firebase";
  readonly #bucket: string | null;
  readonly #objectPath: string;
  readonly #idTokenProvider: FirebaseIdTokenProvider | null;
  readonly #fetch: FetchLike | null;

  constructor(options: FirebaseProviderOptions = {}) {
    const bucket = options.config?.storageBucket?.trim();
    if (bucket && !/^[a-z0-9][a-z0-9._-]*$/i.test(bucket)) {
      throw new CloudSyncError(
        "INVALID_INPUT",
        this.id,
        "Firebase storageBucket must be a plain bucket name like your-project.appspot.com (no scheme, no path).",
      );
    }
    const objectPath =
      options.config?.objectPath?.trim() || FIREBASE_DEFAULT_OBJECT_PATH;
    if (
      objectPath.startsWith("/") ||
      objectPath.split("/").some((s) => s.length === 0 || s === "." || s === "..") ||
      /[\u0000-\u001f\\]/.test(objectPath)
    ) {
      throw new CloudSyncError(
        "INVALID_INPUT",
        this.id,
        "Firebase objectPath must be a plain relative object path like users/<uid>/versopad-library.versopad-backup",
      );
    }
    this.#bucket = bucket || null;
    this.#objectPath = objectPath;
    this.#idTokenProvider = options.idTokenProvider ?? null;
    // Only resolve a transport when configured, so constructing an
    // unconfigured adapter never fails for unrelated reasons.
    this.#fetch =
      this.#bucket && this.#idTokenProvider
        ? resolveFetch(this.id, this.displayName, options.fetch)
        : null;
  }

  get #configured(): boolean {
    return this.#bucket !== null && this.#idTokenProvider !== null;
  }

  #requireConfigured(): void {
    if (!this.#configured) throwSetupNeeded(this.id, FIREBASE_SETUP_NEEDED);
  }

  async status(): Promise<ProviderStatus> {
    if (!this.#configured || !this.#idTokenProvider) {
      return {
        configured: false,
        connected: false,
        setupNeeded: FIREBASE_SETUP_NEEDED,
      };
    }
    let connected = false;
    try {
      connected = (await this.#idTokenProvider(false)) !== null;
    } catch {
      connected = false;
    }
    return { configured: true, connected };
  }

  /**
   * No browser flow: sign-in belongs to the auth layer behind the
   * injected token provider. connect() only verifies a token is
   * obtainable; signed-out is NOT_CONNECTED, never fake-connected.
   */
  async connect(): Promise<ConnectStart> {
    this.#requireConfigured();
    await this.#token(false);
    return { kind: "external-token", authorizationUrl: null };
  }

  async completeConnect(): Promise<void> {
    this.#requireConfigured();
    throw new CloudSyncError(
      "INVALID_INPUT",
      this.id,
      "Firebase sign-in does not use an authorization code here; the ID token comes from the app's auth layer. Use connect() to check sign-in state.",
    );
  }

  /**
   * Local no-op by design: this adapter holds no tokens to clear.
   * Signing out of Firebase Auth is the auth layer's job (coordinator
   * wiring); after sign-out the token provider returns null and every
   * operation is NOT_CONNECTED.
   */
  async disconnect(): Promise<void> {
    this.#requireConfigured();
  }

  async #token(forceRefresh: boolean): Promise<string> {
    this.#requireConfigured();
    let token: string | null;
    try {
      token = await this.#idTokenProvider!(forceRefresh);
    } catch {
      token = null;
    }
    if (!token) {
      throw new CloudSyncError(
        "NOT_CONNECTED",
        this.id,
        "Sign in to Firebase first. Sync is optional and your library stays on this device until you do.",
      );
    }
    return token;
  }

  #objectUrl(): string {
    return `${STORAGE_API}/b/${encodeURIComponent(this.#bucket!)}/o/${encodeURIComponent(this.#objectPath)}`;
  }

  /**
   * Authenticated request; on 401, force-refresh the ID token once
   * and retry exactly once. Transport errors stay generic.
   */
  async #request(
    url: string,
    init: { method: string; headers?: Record<string, string>; body?: string },
  ): Promise<{ status: number; text: string }> {
    this.#requireConfigured();
    const attempt = async (token: string) => {
      try {
        return await this.#fetch!(url, {
          method: init.method,
          headers: {
            Authorization: `Bearer ${token}`,
            ...(init.headers ?? {}),
          },
          ...(init.body !== undefined ? { body: init.body } : {}),
        });
      } catch {
        throw new CloudSyncError(
          "NETWORK_ERROR",
          this.id,
          "Could not reach Firebase. Check your connection; nothing was synced.",
        );
      }
    };
    let response = await attempt(await this.#token(false));
    if (response.status === 401) {
      response = await attempt(await this.#token(true));
    }
    if (response.status === 401 || response.status === 403) {
      throw new CloudSyncError(
        "AUTH_FAILED",
        this.id,
        `Firebase rejected the sign-in or the Storage security rules denied access (HTTP ${response.status}). Check sign-in and rules; nothing was synced.`,
        response.status,
      );
    }
    return { status: response.status, text: await response.text().catch(() => "") };
  }

  async probe(): Promise<ProviderRemoteInfo> {
    this.#requireConfigured();
    const res = await this.#request(this.#objectUrl(), { method: "GET" });
    if (res.status === 404) {
      return { exists: false, versionToken: null, fileId: null, modifiedAt: null, size: null };
    }
    if (res.status !== 200) {
      throw httpError(this.id, this.displayName, "check the remote backup", res.status);
    }
    const meta = metaFromJson(parseJsonObject(res.text));
    return {
      exists: true,
      versionToken: meta?.versionToken ?? null,
      fileId: null,
      modifiedAt: meta?.modifiedAt ?? null,
      size: meta?.size ?? null,
    };
  }

  async downloadRawBundle(): Promise<{
    bundleText: string;
    versionToken: string | null;
    fileId: string | null;
  }> {
    this.#requireConfigured();
    const meta = await this.probe();
    if (!meta.exists) throw notFoundError(this.id, this.displayName);
    const res = await this.#request(`${this.#objectUrl()}?alt=media`, {
      method: "GET",
    });
    if (res.status === 404) throw notFoundError(this.id, this.displayName);
    if (res.status !== 200) {
      throw httpError(this.id, this.displayName, "download the remote backup", res.status);
    }
    return { bundleText: res.text, versionToken: meta.versionToken, fileId: null };
  }

  async uploadBundle(input: ProviderUploadInput): Promise<ProviderUploadResult> {
    this.#requireConfigured();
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
    const params = new URLSearchParams({
      uploadType: "media",
      name: this.#objectPath,
    });
    const res = await this.#request(
      `${STORAGE_API}/b/${encodeURIComponent(this.#bucket!)}/o?${params.toString()}`,
      {
        method: "POST",
        headers: { "Content-Type": BUNDLE_MIME_TYPE },
        body: bundleText,
      },
    );
    if (res.status !== 200) {
      throw httpError(this.id, this.displayName, "upload the encrypted backup", res.status);
    }
    let meta = metaFromJson(parseJsonObject(res.text));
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
    this.#requireConfigured();
    const downloaded = await this.downloadRawBundle();
    return finishDownload(this.id, input, downloaded);
  }
}
