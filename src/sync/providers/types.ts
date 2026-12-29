/*
 * VersoPad cloud provider adapters — common contract (stream S10).
 *
 * Optional, local-first sync to a provider account the USER owns
 * (Google Drive / Dropbox / Firebase Storage), explicitly requested by
 * Jane on 2026-12-28. These adapters sit BESIDE the S9 encrypted
 * bundles + WebDAV path, never in front of it: no account is ever
 * required to use VersoPad, and nothing leaves the device unless the
 * user configured a provider, signed in with their own account, and
 * asked for an upload.
 *
 * ENCRYPTED BUNDLES ONLY. Every adapter's upload API accepts either
 * {library, passphrase} (encrypted here via the S9 bundle module
 * before any request is built) or {bundleText} that must already
 * parse as a S9 encrypted bundle envelope. There is no method, option,
 * or code path that uploads a raw document or plaintext library, and
 * a non-bundle bundleText is refused (INVALID_INPUT) before any
 * network call. Downloads return the decrypted library for the S9
 * planImport() merge; adapters never write local storage.
 *
 * UNCONFIGURED IS FIRST-CLASS. No OAuth client id, redirect URI, or
 * Firebase project is embedded in this code (and none may be added —
 * see docs/lanes/S10-cloud-providers.md). An adapter constructed
 * without its config reports status() {configured:false,
 * setupNeeded:"<exact steps>"} and every operation throws
 * CloudSyncError code SETUP_NEEDED. It never fake-connects and never
 * pretends an upload/download succeeded.
 *
 * Conflict rule mirrors WebDAV keep-both: upload first probes the
 * remote bundle. If it exists and its version token (Drive
 * version/md5Checksum, Dropbox rev, Firebase generation) differs from
 * the token recorded at last sync — or there is no recorded token,
 * i.e. someone else's bundle is already there — upload stops,
 * downloads the remote bundle untouched, and returns
 * {status:"conflict", remoteBundleText, ...} with state unchanged.
 * Only explicit overwriteRemote:true (after the user has seen the
 * conflict and chosen the local side) uploads anyway.
 *
 * Sync state is pure data (ProviderSyncState) the coordinator
 * persists wherever it likes; adapters store nothing themselves
 * except through the injected token store.
 */

import type { DecryptedBundle, LibraryBundle } from "../bundle";
import type { FetchLike } from "../webdav";

export type { FetchLike };

export type CloudProviderId = "google-drive" | "dropbox" | "firebase" | "pocketbase";

/**
 * Provider status for settings UI. `configured:false` always carries
 * the exact human setup steps in `setupNeeded`; `configured:true`
 * carries whether a usable sign-in is currently stored/available.
 */
export type ProviderStatus =
  | { configured: false; connected: false; setupNeeded: string }
  | { configured: true; connected: boolean; setupNeeded?: undefined };

export type CloudSyncErrorCode =
  | "SETUP_NEEDED"
  | "NOT_CONNECTED"
  | "AUTH_FAILED"
  | "NOT_FOUND"
  | "INVALID_INPUT"
  | "HTTP_ERROR"
  | "NETWORK_ERROR";

export class CloudSyncError extends Error {
  readonly code: CloudSyncErrorCode;
  readonly providerId: CloudProviderId;
  readonly status?: number;
  constructor(
    code: CloudSyncErrorCode,
    providerId: CloudProviderId,
    message: string,
    status?: number,
  ) {
    super(message);
    this.name = "CloudSyncError";
    this.code = code;
    this.providerId = providerId;
    if (status !== undefined) this.status = status;
  }
}

/** Pure sync bookkeeping per provider; coordinator persists this. */
export interface ProviderSyncState {
  version: 1;
  providerId: CloudProviderId;
  deviceId: string;
  /** Epoch ms of the last successful upload/download, or null. */
  lastSyncAt: number | null;
  /**
   * Opaque remote version token at last sync (Drive "version:md5",
   * Dropbox rev, Firebase generation), or null if none/unknown.
   */
  remoteVersionToken: string | null;
  /** Provider file/object id when the provider has one (Drive). */
  remoteFileId: string | null;
}

export function createProviderSyncState(
  providerId: CloudProviderId,
  deviceId: string,
): ProviderSyncState {
  if (
    typeof deviceId !== "string" || deviceId.length === 0 || deviceId.length > 128 ||
    /[\u0000-\u001f\u007f]/.test(deviceId)
  ) {
    throw new CloudSyncError(
      "INVALID_INPUT",
      providerId,
      "deviceId must be a short non-empty string.",
    );
  }
  return {
    version: 1,
    providerId,
    deviceId,
    lastSyncAt: null,
    remoteVersionToken: null,
    remoteFileId: null,
  };
}

/** Validate persisted sync state; throws INVALID_INPUT on bad shape. */
export function parseProviderSyncState(
  providerId: CloudProviderId,
  value: unknown,
): ProviderSyncState {
  const bad = () =>
    new CloudSyncError("INVALID_INPUT", providerId, "Saved sync state is damaged.");
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw bad();
  const s = value as Partial<ProviderSyncState>;
  if (
    s.version !== 1 ||
    s.providerId !== providerId ||
    typeof s.deviceId !== "string" ||
    s.deviceId.length === 0 ||
    s.deviceId.length > 128 ||
    /[\u0000-\u001f\u007f]/.test(s.deviceId) ||
    !(
      s.lastSyncAt === null ||
      (typeof s.lastSyncAt === "number" && Number.isFinite(s.lastSyncAt))
    ) ||
    !(s.remoteVersionToken === null || typeof s.remoteVersionToken === "string") ||
    !(s.remoteFileId === null || typeof s.remoteFileId === "string")
  ) {
    throw bad();
  }
  return {
    version: 1,
    providerId,
    deviceId: s.deviceId,
    lastSyncAt: s.lastSyncAt ?? null,
    remoteVersionToken: s.remoteVersionToken ?? null,
    remoteFileId: s.remoteFileId ?? null,
  };
}

export interface ProviderRemoteInfo {
  exists: boolean;
  /** Opaque version token for conflict detection; null if unknown. */
  versionToken: string | null;
  /** Provider file/object id when the provider has one (Drive). */
  fileId: string | null;
  modifiedAt: string | null;
  size: number | null;
}

/**
 * Upload input: EITHER a library + passphrase (encrypted here, before
 * any request) OR pre-encrypted S9 bundle text. No plaintext form
 * exists. `overwriteRemote:true` is only for after the user has seen
 * a conflict result and chosen the local side.
 */
export type ProviderUploadInput = {
  state: ProviderSyncState;
  overwriteRemote?: boolean;
  now?: Date;
} & (
  | { library: LibraryBundle; passphrase: string; bundleText?: undefined }
  | { bundleText: string; library?: undefined; passphrase?: undefined }
);

export type ProviderUploadResult =
  | {
      status: "uploaded";
      /** New state to persist (version token/lastSyncAt updated). */
      state: ProviderSyncState;
      versionToken: string | null;
      /** The exact encrypted text that was uploaded (local copy). */
      bundleText: string;
    }
  | {
      status: "conflict";
      /** State is unchanged — nothing was overwritten on either side. */
      state: ProviderSyncState;
      /** The remote bundle, downloaded untouched for keep-both. */
      remoteBundleText: string;
      remoteVersionToken: string | null;
      reason: string;
    };

export interface ProviderDownloadResult {
  bundle: DecryptedBundle;
  /** Raw encrypted text as downloaded (keep-both / local copy). */
  bundleText: string;
  versionToken: string | null;
  /** State updated to this remote version; persist after merging. */
  state: ProviderSyncState;
}

/**
 * What connect() hands back. OAuth providers: the coordinator opens
 * `authorizationUrl` (system browser / Custom Tab), captures the
 * redirect, verifies `state`, and calls completeConnect({code,
 * codeVerifier}). Firebase has no browser flow here — its ID token
 * comes from the injected token provider — so connect() only checks
 * that a token is obtainable and returns kind "external-token".
 */
export type ConnectStart =
  | {
      kind: "oauth";
      authorizationUrl: string;
      /** PKCE verifier; keep in memory only, pass to completeConnect. */
      codeVerifier: string;
      /** CSRF state; the redirect must echo this exact value. */
      state: string;
    }
  | { kind: "external-token"; authorizationUrl: null };

export interface CloudSyncProvider {
  readonly id: CloudProviderId;
  readonly displayName: string;
  /** Never throws for unconfigured; reports setupNeeded instead. */
  status(): Promise<ProviderStatus>;
  /** Begin sign-in (see ConnectStart). Throws SETUP_NEEDED if unconfigured. */
  connect(): Promise<ConnectStart>;
  /** Finish an OAuth sign-in with the redirect's code. */
  completeConnect(input: {
    code: string;
    codeVerifier: string;
    /** State echoed by the redirect, checked against expectedState. */
    state?: string;
    expectedState?: string;
  }): Promise<void>;
  /**
   * Sign out locally: best-effort token revocation (OAuth providers),
   * then stored tokens are always cleared. Throws SETUP_NEEDED if
   * unconfigured (there is nothing of this provider's to clear).
   */
  disconnect(): Promise<void>;
  /** Remote bundle existence + version token. 404 → exists:false. */
  probe(): Promise<ProviderRemoteInfo>;
  uploadBundle(input: ProviderUploadInput): Promise<ProviderUploadResult>;
  /**
   * Download + decrypt the remote bundle. Returns the library for
   * planImport() merging — never writes local storage. Persist the
   * returned state only after the merge actually happens.
   */
  downloadBundle(input: {
    passphrase: string;
    state: ProviderSyncState;
    now?: Date;
  }): Promise<ProviderDownloadResult>;
  /** Raw encrypted bundle text + version token (keep-both copies). */
  downloadRawBundle(): Promise<{
    bundleText: string;
    versionToken: string | null;
    fileId: string | null;
  }>;
}
