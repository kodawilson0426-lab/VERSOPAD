/*
 * Shared adapter mechanics (stream S10): encrypted-bundle-only upload
 * preparation, keep-both conflict decision, and download decryption.
 * Each provider adapter supplies only its REST calls; the safety
 * rules live here once so no adapter can accidentally grow a
 * plaintext path or a silent-overwrite path.
 */

import {
  decryptBundle,
  encryptBundle,
  isBundleText,
  MAX_BUNDLE_TEXT_LENGTH,
} from "../bundle";
import {
  CloudSyncError,
  parseProviderSyncState,
  type CloudProviderId,
  type ProviderDownloadResult,
  type ProviderRemoteInfo,
  type ProviderSyncState,
  type ProviderUploadInput,
  type ProviderUploadResult,
} from "./types";

/** Throw the clean SETUP_NEEDED error for an unconfigured adapter. */
export function throwSetupNeeded(
  providerId: CloudProviderId,
  setupNeeded: string,
): never {
  throw new CloudSyncError("SETUP_NEEDED", providerId, setupNeeded);
}

/**
 * Turn upload input into encrypted bundle text. {library, passphrase}
 * is encrypted via the S9 bundle module; {bundleText} must already
 * parse as a S9 encrypted envelope — anything else (including a raw
 * document or plaintext library JSON) is refused before any request.
 */
export async function prepareUploadText(
  providerId: CloudProviderId,
  displayName: string,
  input: ProviderUploadInput,
  state: ProviderSyncState,
): Promise<string> {
  if (input.bundleText !== undefined) {
    if (
      typeof input.bundleText !== "string" ||
      input.bundleText.length > MAX_BUNDLE_TEXT_LENGTH ||
      !isBundleText(input.bundleText)
    ) {
      throw new CloudSyncError(
        "INVALID_INPUT",
        providerId,
        `${displayName} sync only uploads encrypted VersoPad bundles. That input is not an encrypted bundle, so nothing was uploaded.`,
      );
    }
    return input.bundleText;
  }
  if (input.library !== undefined && typeof input.passphrase === "string") {
    return encryptBundle(input.library, input.passphrase, {
      deviceId: state.deviceId,
      ...(input.now ? { createdAt: input.now } : {}),
    });
  }
  throw new CloudSyncError(
    "INVALID_INPUT",
    providerId,
    `${displayName} upload needs either a library + passphrase or pre-encrypted bundle text.`,
  );
}

/**
 * Keep-both decision, mirroring WebDAV: a remote bundle whose version
 * token is not exactly the token recorded at last sync (including
 * "no token recorded" and "provider gave no token") is a conflict
 * unless the user explicitly chose overwrite after seeing it.
 */
export function isConflict(
  remote: ProviderRemoteInfo,
  state: ProviderSyncState,
  overwriteRemote: boolean | undefined,
): boolean {
  if (!remote.exists || overwriteRemote) return false;
  const unchangedSinceSync =
    state.remoteVersionToken !== null &&
    remote.versionToken !== null &&
    remote.versionToken === state.remoteVersionToken;
  return !unchangedSinceSync;
}

export function conflictResult(
  state: ProviderSyncState,
  remoteBundleText: string,
  remoteVersionToken: string | null,
  displayName: string,
  race = false,
): ProviderUploadResult {
  return {
    status: "conflict",
    state,
    remoteBundleText,
    remoteVersionToken,
    reason: race
      ? `The backup on ${displayName} changed while uploading, so both copies were kept.`
      : state.remoteVersionToken === null
        ? `A backup already exists on ${displayName} and this device has never synced with it, so it was kept instead of overwritten.`
        : `The backup on ${displayName} changed since this device last synced (another device may have uploaded), so both copies were kept.`,
  };
}

export function uploadedState(
  state: ProviderSyncState,
  versionToken: string | null,
  fileId: string | null,
  now: Date | undefined,
): ProviderSyncState {
  return {
    ...state,
    lastSyncAt: (now ?? new Date()).getTime(),
    remoteVersionToken: versionToken,
    remoteFileId: fileId,
  };
}

/** Decrypt a downloaded bundle into the common download result. */
export async function finishDownload(
  providerId: CloudProviderId,
  input: { passphrase: string; state: ProviderSyncState; now?: Date },
  downloaded: {
    bundleText: string;
    versionToken: string | null;
    fileId: string | null;
  },
): Promise<ProviderDownloadResult> {
  const state = parseProviderSyncState(providerId, input.state);
  const bundle = await decryptBundle(downloaded.bundleText, input.passphrase);
  return {
    bundle,
    bundleText: downloaded.bundleText,
    versionToken: downloaded.versionToken,
    state: uploadedState(state, downloaded.versionToken, downloaded.fileId, input.now),
  };
}

/** Parse a JSON response body; null instead of throwing. */
export function parseJsonObject(text: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === "object" && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export function httpError(
  providerId: CloudProviderId,
  displayName: string,
  action: string,
  status: number,
): CloudSyncError {
  return new CloudSyncError(
    "HTTP_ERROR",
    providerId,
    `${displayName} refused to ${action} (HTTP ${status}). Nothing was overwritten.`,
    status,
  );
}

export function notFoundError(
  providerId: CloudProviderId,
  displayName: string,
): CloudSyncError {
  return new CloudSyncError(
    "NOT_FOUND",
    providerId,
    `No VersoPad backup exists on ${displayName} yet. Upload one first.`,
    404,
  );
}
