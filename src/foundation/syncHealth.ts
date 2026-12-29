// VersoPad wave24 lane8 — sync health (foundation).
//
// Descriptive layer only. It answers, in writer-facing terms and
// with no UI, storage, timers, network, or bridge calls:
//
//   - "Where does my library sync, and is each place set up?"
//     describeSyncTarget / describeSyncHealth normalize every sync
//     target the app already has — the writer's own WebDAV server
//     (sync/webdav.ts SyncState) and the cloud providers
//     (sync/providers/types.ts ProviderSyncState: google-drive,
//     dropbox, firebase, pocketbase) — into one shape: configured /
//     connected, when it last synced, and a plain freshness band.
//   - "Are this device and that place in step?" Two separate axes,
//     reported separately before they are combined: the remote axis
//     compares the version token recorded at last sync (WebDAV
//     ETag / provider version token) with a fresh probe of the
//     remote copy, and the local axis counts documents created or
//     edited since that target last synced. A target can be
//     locally current while the remote moved (another device
//     synced), or the remote can be untouched while local edits
//     wait; collapsing those into one "out of sync" would hide
//     which direction the next sync has to go.
//   - "What happened on recent attempts, and what kind of problem
//     was the last one?" summarizeSyncAttempts counts outcomes,
//     error kinds, and cadence from an attempt log, and
//     classifySyncError folds the three error vocabularies the app
//     already throws (WebDavSyncErrorCode, CloudSyncErrorCode,
//     SyncBundleErrorCode) into writer-facing kinds with a factual
//     next step each — sign-in problems are never described like
//     network problems.
//
// This complements, and does not repeat, its neighbours:
// backupHealth.ts describes backup copies (age, coverage of the
// library, restore tests) wherever they live; this module
// describes the live sync relationship per target — setup state,
// token agreement with the remote, pending direction, conflicts
// waiting on a choice, and attempt history. A sync is also a
// backup copy, but "the copy is fresh" and "the remote has not
// moved since we last agreed" are different facts.
//
// Privacy rules, applied throughout:
//   - Version tokens / ETags are compared, never returned; only
//     whether one is recorded and whether it still matches.
//   - Device ids, server URLs, credentials, and raw error messages
//     are never retained or returned (a message can embed a URL);
//     only error code / HTTP status / classified kind survive.
//   - Setup-step text is not echoed; only that setup is still
//     needed. The provider status already carries the exact steps.
//   - Private documents count toward pending changes, but their
//     titles are never listed; only their count is reported.
//
// Honesty rules:
//   - Unknown is not in-step. No probe means the remote axis is
//     unknown, however recent the last sync; a missing token on
//     either side cannot prove agreement or disagreement.
//   - A remote copy that no longer exists is stated as missing,
//     not as "deleted by someone" — this layer cannot know why.
//   - A target with no recorded last sync has never synced *as far
//     as this device's records show*; copy says exactly that.
//
// Descriptive means descriptive: no score, no streak framing of
// the writer, no "overdue/failed/at risk" language. The one
// suggestion line is factual ("downloading before uploading would
// bring in the newer remote copy first") and is null when there
// is nothing useful to suggest.
//
// All normalization is defensive and total: corrupt records degrade
// field-by-field and never throw. The caller owns the clock — pass
// `now` in options for deterministic results; it only falls back to
// the real clock when omitted or invalid.

import {
  BACKUP_CLOCK_SKEW_TOLERANCE_MS,
  formatBackupAge,
  formatBackupAgeShort,
  formatBackupDuration,
  formatBackupSize,
  parseBackupTime,
  type BackupTimeInput,
} from "./backupHealth";

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

function finiteOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function formatCount(value: number): string {
  return Math.round(value).toLocaleString("en-US");
}

function plural(amount: number, one: string, many: string): string {
  return `${formatCount(amount)} ${amount === 1 ? one : many}`;
}

function cleanLabel(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

function cleanCount(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : null;
}

/** A boolean that may honestly be unknown: only true/false survive. */
function cleanBoolean(value: unknown): boolean | null {
  return value === true ? true : value === false ? false : null;
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? (sorted[mid] as number)
    : Math.round(((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2);
}

function share(part: number, whole: number): number | null {
  if (whole <= 0) return null;
  return Math.round((part / whole) * 1000) / 1000;
}

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** Clock-skew allowance, shared with backupHealth: a sync stamped
 *  slightly ahead of `now` (another device's clock, a server's
 *  Last-Modified) still reads as current; beyond this it is
 *  flagged as future-dated. */
export const SYNC_CLOCK_SKEW_TOLERANCE_MS = BACKUP_CLOCK_SKEW_TOLERANCE_MS;

export const SYNC_HEALTH_DISCLAIMER =
  "This view describes sync as recorded on this device. " +
  "Writing offline and syncing later is a normal way to work; " +
  "nothing here grades the writing or the writer.";

/* ------------------------------------------------------------------ */
/* Time / age / duration / size formatting                             */
/* ------------------------------------------------------------------ */

/** A time as the app already stores it: epoch ms (lastSyncAt), an
 *  ISO 8601 string (bundle header, provider modifiedAt), an HTTP
 *  date string (WebDAV Last-Modified), or a Date. */
export type SyncTimeInput = BackupTimeInput;

/** Parse a sync time to epoch ms, or null when it cannot be read
 *  honestly (epoch 0, bare numeric strings, and non-dates are
 *  rejected rather than guessed). */
export function parseSyncTime(value: SyncTimeInput): number | null {
  return parseBackupTime(value);
}

function resolveNow(now: SyncTimeInput): number {
  return parseSyncTime(now) ?? Date.now();
}

/** Writer-facing age: "just now", "5 minutes ago", "3 days ago";
 *  a future stamp reads "in 2 hours"; unknown is "never". */
export function formatSyncAge(ageMs: number | null | undefined): string {
  return formatBackupAge(ageMs);
}

/** Compact age for chips: "just now", "5m ago", "3h ago", "2d ago";
 *  future "in 2h"; unknown "never". */
export function formatSyncAgeShort(ageMs: number | null | undefined): string {
  return formatBackupAgeShort(ageMs);
}

/** Plain duration: "5 minutes", "3 hours", "2 weeks". Under a
 *  minute (or invalid/negative) is "under a minute". */
export function formatSyncDuration(durationMs: number): string {
  return formatBackupDuration(durationMs);
}

/** Bundle size: "812 B", "48 KB", "1.2 MB". Invalid is "unknown size". */
export function formatSyncSize(sizeBytes: number | null | undefined): string {
  return formatBackupSize(sizeBytes);
}

/* ------------------------------------------------------------------ */
/* Sync targets                                                        */
/* ------------------------------------------------------------------ */

/**
 * Every place the library can sync to. "webdav" is the writer's
 * own server; the rest are the cloud provider ids from
 * sync/providers/types.ts. "unknown" is honest, not a guess.
 */
export type SyncTargetId =
  | "webdav"
  | "google-drive"
  | "dropbox"
  | "firebase"
  | "pocketbase"
  | "unknown";

export const SYNC_TARGET_IDS: readonly SyncTargetId[] = [
  "webdav",
  "google-drive",
  "dropbox",
  "firebase",
  "pocketbase",
  "unknown",
];

const TARGET_LABEL: Record<SyncTargetId, string> = {
  webdav: "your server",
  "google-drive": "Google Drive",
  dropbox: "Dropbox",
  firebase: "Firebase",
  pocketbase: "PocketBase",
  unknown: "sync place",
};

export function syncTargetLabel(target: SyncTargetId): string {
  return TARGET_LABEL[target] ?? TARGET_LABEL.unknown;
}

/** Normalize a free-form target/provider string; the ids and names
 *  the app already uses fold onto the six kinds, anything
 *  unrecognized is honestly "unknown". */
export function normalizeSyncTargetId(value: unknown): SyncTargetId {
  if (typeof value !== "string") return "unknown";
  const text = value.trim().toLowerCase();
  if (text === "") return "unknown";
  if (/(webdav|nextcloud|owncloud|self.?host|your server|^server$)/.test(text)) {
    return "webdav";
  }
  if (/(google|gdrive|drive)/.test(text)) return "google-drive";
  if (/dropbox/.test(text)) return "dropbox";
  if (/(firebase|firestore|google cloud storage|^gcs$)/.test(text)) return "firebase";
  if (/pocketbase/.test(text)) return "pocketbase";
  return "unknown";
}

/* ------------------------------------------------------------------ */
/* Last-sync freshness bands + thresholds                              */
/* ------------------------------------------------------------------ */

/**
 * How long ago a target last synced, in plain bands: current
 * (within a day), recent (within a week), aging (within a month),
 * stale (older), plus never (no recorded sync) and future
 * (stamped ahead of the clock beyond the skew tolerance).
 * A band describes age only — agreement with the remote and
 * pending local changes are reported separately.
 */
export type SyncFreshnessBand =
  | "never"
  | "future"
  | "current"
  | "recent"
  | "aging"
  | "stale";

export const SYNC_FRESHNESS_BANDS: readonly SyncFreshnessBand[] = [
  "never",
  "future",
  "current",
  "recent",
  "aging",
  "stale",
];

export const DEFAULT_SYNC_CURRENT_WITHIN_MS = DAY_MS;
export const DEFAULT_SYNC_RECENT_WITHIN_MS = 7 * DAY_MS;
export const DEFAULT_SYNC_AGING_WITHIN_MS = 30 * DAY_MS;

export interface SyncFreshnessThresholds {
  /** Age at or under this is "current". */
  currentWithinMs: number;
  /** Age at or under this (and over current) is "recent". */
  recentWithinMs: number;
  /** Age at or under this (and over recent) is "aging"; older is "stale". */
  agingWithinMs: number;
}

export interface SyncHealthOptions {
  /** Caller-owned clock (epoch ms / ISO / Date). Defaults to now. */
  now?: SyncTimeInput;
  currentWithinMs?: number;
  recentWithinMs?: number;
  agingWithinMs?: number;
  /** Cap on individually listed pending documents (default 5,
   *  0–50). Counts are always complete; only the list is capped. */
  maxListedDocuments?: number;
}

/**
 * Resolve thresholds defensively: an invalid value (non-finite,
 * <= 0) falls back to its default, and the bands are forced
 * monotonic — a later band never ends before an earlier one, so a
 * caller who only widens "current" cannot create an empty "recent".
 */
export function resolveSyncThresholds(
  options: SyncHealthOptions = {},
): SyncFreshnessThresholds {
  const pick = (value: number | undefined, fallback: number): number =>
    typeof value === "number" && Number.isFinite(value) && value > 0
      ? Math.round(value)
      : fallback;
  const currentWithinMs = pick(options.currentWithinMs, DEFAULT_SYNC_CURRENT_WITHIN_MS);
  const recentWithinMs = Math.max(
    currentWithinMs,
    pick(options.recentWithinMs, DEFAULT_SYNC_RECENT_WITHIN_MS),
  );
  const agingWithinMs = Math.max(
    recentWithinMs,
    pick(options.agingWithinMs, DEFAULT_SYNC_AGING_WITHIN_MS),
  );
  return { currentWithinMs, recentWithinMs, agingWithinMs };
}

/**
 * Band for an age in ms (now − last sync). Boundaries are
 * inclusive: exactly at a threshold is still that band. A small
 * negative age inside the skew tolerance reads "current"; further
 * ahead is "future". Null/invalid age (never synced) is "never".
 */
export function syncFreshnessBand(
  ageMs: number | null | undefined,
  thresholds: SyncFreshnessThresholds = resolveSyncThresholds(),
): SyncFreshnessBand {
  if (typeof ageMs !== "number" || !Number.isFinite(ageMs)) return "never";
  if (ageMs < -SYNC_CLOCK_SKEW_TOLERANCE_MS) return "future";
  const age = Math.max(0, ageMs);
  if (age <= thresholds.currentWithinMs) return "current";
  if (age <= thresholds.recentWithinMs) return "recent";
  if (age <= thresholds.agingWithinMs) return "aging";
  return "stale";
}

const BAND_LABEL: Record<SyncFreshnessBand, string> = {
  never: "Never synced",
  future: "Dated in the future",
  current: "Synced within the last day",
  recent: "Synced within the last week",
  aging: "Synced within the last month",
  stale: "Last sync over a month ago",
};

/** Plain band label. With custom thresholds the words still say
 *  day/week/month, so prefer ageLabel in copy when thresholds are
 *  overridden; this label is for the default bands. */
export function syncFreshnessBandLabel(band: SyncFreshnessBand): string {
  return BAND_LABEL[band] ?? BAND_LABEL.never;
}

/* ------------------------------------------------------------------ */
/* Error classification                                                */
/* ------------------------------------------------------------------ */

/**
 * Writer-facing kind of a sync problem, folded from the app's
 * three error vocabularies. The kind decides the next step:
 * sign-in kinds need the writer, network/http kinds usually clear
 * on their own, conflict needs a choice, and setup kinds need
 * configuration before any sync can run.
 */
export type SyncErrorKind =
  | "setup-needed"
  | "not-connected"
  | "auth"
  | "insecure-url"
  | "not-found"
  | "conflict"
  | "passphrase"
  | "unsupported-version"
  | "invalid-input"
  | "network"
  | "http"
  | "unavailable"
  | "unknown";

export const SYNC_ERROR_KINDS: readonly SyncErrorKind[] = [
  "setup-needed",
  "not-connected",
  "auth",
  "insecure-url",
  "not-found",
  "conflict",
  "passphrase",
  "unsupported-version",
  "invalid-input",
  "network",
  "http",
  "unavailable",
  "unknown",
];

const ERROR_KIND_LABEL: Record<SyncErrorKind, string> = {
  "setup-needed": "Setup still needed",
  "not-connected": "Not signed in",
  auth: "Sign-in was not accepted",
  "insecure-url": "Server address is not secure",
  "not-found": "No copy found there",
  conflict: "Both sides changed",
  passphrase: "Passphrase did not open the copy",
  "unsupported-version": "Copy is from a newer version",
  "invalid-input": "Sync details need a look",
  network: "Could not reach the sync place",
  http: "The sync place answered with an error",
  unavailable: "Sync is not available here",
  unknown: "Sync did not finish",
};

export function syncErrorKindLabel(kind: SyncErrorKind): string {
  return ERROR_KIND_LABEL[kind] ?? ERROR_KIND_LABEL.unknown;
}

const ERROR_KIND_GUIDANCE: Record<SyncErrorKind, string> = {
  "setup-needed":
    "Finishing the setup steps for this sync place comes before it can sync.",
  "not-connected": "Signing in to this sync place comes before it can sync.",
  auth: "Signing in again usually clears this; the stored sign-in was not accepted.",
  "insecure-url":
    "The server address needs to be an https address before syncing to it.",
  "not-found":
    "There is no synced copy there yet, so the next sync would create the first one.",
  conflict:
    "Choosing which side to keep, or keeping both, settles this; nothing was overwritten.",
  passphrase:
    "The passphrase that made that copy is the one that opens it; nothing was imported.",
  "unsupported-version":
    "Updating VersoPad would let it read a copy made by a newer version.",
  "invalid-input": "Checking the sync details for this place would show what to fix.",
  network: "Trying again when the connection is back usually clears this.",
  http: "Trying again later usually clears this; the sync place answered with an error.",
  unavailable: "Sync cannot run in this environment as things stand.",
  unknown: "Trying the sync again would show whether this was a one-off.",
};

export function syncErrorKindGuidance(kind: SyncErrorKind): string {
  return ERROR_KIND_GUIDANCE[kind] ?? ERROR_KIND_GUIDANCE.unknown;
}

/** Kinds where simply trying again later is a reasonable next step,
 *  with no writer decision or configuration change in between. */
const RETRYABLE_KINDS: ReadonlySet<SyncErrorKind> = new Set([
  "network",
  "http",
  "unknown",
]);

/** Kinds only the writer can settle (sign in, choose, configure). */
const WRITER_ACTION_KINDS: ReadonlySet<SyncErrorKind> = new Set([
  "setup-needed",
  "not-connected",
  "auth",
  "insecure-url",
  "conflict",
  "passphrase",
  "unsupported-version",
  "invalid-input",
]);

export interface SyncErrorInput {
  /** WebDavSyncErrorCode / CloudSyncErrorCode / SyncBundleErrorCode,
   *  or a free-form string. The raw message is never read. */
  code?: string | null;
  /** HTTP status when the sync place answered with one. */
  status?: number | null;
  /** When the error happened. */
  at?: SyncTimeInput;
  occurredAt?: SyncTimeInput;
}

export interface SyncErrorDescription {
  kind: SyncErrorKind;
  label: string;
  guidance: string;
  /** The code as recorded (upper-cased), or null. Codes are app
   *  vocabulary, never writer data, so they are safe to show. */
  code: string | null;
  status: number | null;
  at: number | null;
  ageMs: number | null;
  ageLabel: string;
  /** Trying again later is a reasonable next step on its own. */
  retryable: boolean;
  /** Only the writer can settle this (sign in, choose, configure). */
  needsWriterAction: boolean;
}

function kindFromCode(code: string): SyncErrorKind | null {
  switch (code) {
    case "SETUP_NEEDED":
      return "setup-needed";
    case "NOT_CONNECTED":
    case "NO_CREDENTIALS":
      return "not-connected";
    case "AUTH_FAILED":
      return "auth";
    case "INSECURE_URL":
      return "insecure-url";
    case "NOT_FOUND":
      return "not-found";
    case "CONFLICT":
      return "conflict";
    case "DECRYPT_FAILED":
      return "passphrase";
    case "UNSUPPORTED_VERSION":
      return "unsupported-version";
    case "INVALID_INPUT":
    case "INVALID_BUNDLE":
      return "invalid-input";
    case "NETWORK_ERROR":
      return "network";
    case "HTTP_ERROR":
      return "http";
    case "CRYPTO_UNAVAILABLE":
      return "unavailable";
    default:
      return null;
  }
}

function kindFromStatus(status: number): SyncErrorKind | null {
  if (status === 401 || status === 403) return "auth";
  if (status === 404 || status === 410) return "not-found";
  if (status === 409 || status === 412) return "conflict";
  if (status >= 400 && status < 600) return "http";
  return null;
}

/**
 * Classify one recorded sync error. A known code wins over the
 * HTTP status (the code is what the sync layer concluded); the
 * status only fills in when the code is absent or unrecognized.
 * A bare string is read as a code. Never throws, never reads a
 * message field.
 */
export function classifySyncError(
  input: SyncErrorInput | string | null | undefined,
  options: SyncHealthOptions = {},
): SyncErrorDescription | null {
  if (input === null || input === undefined) return null;
  const record: SyncErrorInput =
    typeof input === "string" ? { code: input } : input;
  const rawCode = cleanLabel(record.code);
  const code = rawCode === null ? null : rawCode.toUpperCase().replace(/[\s-]+/g, "_");
  const status =
    typeof record.status === "number" &&
    Number.isFinite(record.status) &&
    record.status >= 100 &&
    record.status < 600
      ? Math.round(record.status)
      : null;
  if (code === null && status === null) return null;
  const kind =
    (code === null ? null : kindFromCode(code)) ??
    (status === null ? null : kindFromStatus(status)) ??
    "unknown";
  const now = resolveNow(options.now);
  const at = parseSyncTime(record.at) ?? parseSyncTime(record.occurredAt);
  const ageMs = at === null ? null : now - at;
  return {
    kind,
    label: syncErrorKindLabel(kind),
    guidance: syncErrorKindGuidance(kind),
    code,
    status,
    at,
    ageMs,
    ageLabel: formatSyncAge(ageMs),
    retryable: RETRYABLE_KINDS.has(kind),
    needsWriterAction: WRITER_ACTION_KINDS.has(kind),
  };
}

/* ------------------------------------------------------------------ */
/* Target inputs + normalization                                       */
/* ------------------------------------------------------------------ */

/** Direction of a sync movement. */
export type SyncDirection = "upload" | "download" | "both" | "unknown";

export function normalizeSyncDirection(value: unknown): SyncDirection {
  if (typeof value !== "string") return "unknown";
  const text = value.trim().toLowerCase();
  if (/(upload|push|sent|put)/.test(text)) return "upload";
  if (/(download|pull|fetch|get|import)/.test(text)) return "download";
  if (/(both|two.?way|bidirectional)/.test(text)) return "both";
  return "unknown";
}

/**
 * Persisted sync bookkeeping, structurally: webdav.ts SyncState
 * ({ lastSyncAt, remoteEtag, remoteLastModified }) and
 * providers/types.ts ProviderSyncState ({ providerId, lastSyncAt,
 * remoteVersionToken, remoteFileId }) both fit. Tokens and ids are
 * compared for agreement, never returned.
 */
export interface SyncStateInput {
  providerId?: string;
  lastSyncAt?: SyncTimeInput;
  remoteEtag?: string | null;
  remoteVersionToken?: string | null;
  versionToken?: string | null;
  remoteLastModified?: SyncTimeInput;
  remoteModifiedAt?: SyncTimeInput;
  modifiedAt?: SyncTimeInput;
  remoteFileId?: string | null;
  deviceId?: string;
}

/**
 * A fresh look at the remote copy, structurally: webdav.ts
 * RemoteFileInfo ({ exists, etag, lastModified, size }) and
 * providers/types.ts ProviderRemoteInfo ({ exists, versionToken,
 * fileId, modifiedAt, size }) both fit.
 */
export interface SyncRemoteProbeInput {
  exists?: boolean | null;
  etag?: string | null;
  versionToken?: string | null;
  remoteEtag?: string | null;
  remoteVersionToken?: string | null;
  lastModified?: SyncTimeInput;
  modifiedAt?: SyncTimeInput;
  size?: number | null;
  sizeBytes?: number | null;
  /** Provider file/object id when the provider has one. Accepted
   *  so ProviderRemoteInfo fits as-is; never retained or returned. */
  fileId?: string | null;
  /** When the probe ran; a stale probe proves less. */
  probedAt?: SyncTimeInput;
  checkedAt?: SyncTimeInput;
}

/**
 * One sync place as a coordinator already knows it. Every field is
 * optional and structural: pass ProviderStatus + ProviderSyncState
 * + a probe, the WebDAV equivalents, or a coordinator's own log
 * entry. Never put credentials, tokens for sign-in, or a server
 * URL with embedded credentials in here — this layer neither
 * needs nor returns them.
 */
export interface SyncTargetInput {
  /** "webdav" | CloudProviderId, or a free-form name. */
  target?: string;
  providerId?: string;
  id?: string;
  /** Writer-facing place name; defaults to the target label. */
  label?: string;
  displayName?: string;
  /** ProviderStatus.configured; absent = unknown. */
  configured?: boolean | null;
  /** ProviderStatus.connected; absent = unknown. */
  connected?: boolean | null;
  /** ProviderStatus.setupNeeded text, or a plain flag. Only its
   *  presence is read; the text itself is never echoed. */
  setupNeeded?: string | boolean | null;
  state?: SyncStateInput | null;
  /** Flat aliases for state fields, used when `state` is absent
   *  or a field is missing there. */
  lastSyncAt?: SyncTimeInput;
  remoteEtag?: string | null;
  remoteVersionToken?: string | null;
  remoteLastModified?: SyncTimeInput;
  /** Fresh probe of the remote copy, when one was run. */
  remote?: SyncRemoteProbeInput | null;
  probe?: SyncRemoteProbeInput | null;
  lastAttemptAt?: SyncTimeInput;
  lastDirection?: SyncDirection | string;
  direction?: SyncDirection | string;
  /** Conflicts waiting on the writer's choice, when tracked. */
  pendingConflictCount?: number;
  conflictCount?: number;
  hasPendingConflict?: boolean;
  /** The last error this target hit, when tracked. */
  lastError?: SyncErrorInput | string | null;
  lastErrorCode?: string | null;
  lastErrorStatus?: number | null;
  lastErrorAt?: SyncTimeInput;
}

export interface NormalizedSyncTarget {
  target: SyncTargetId;
  label: string;
  configured: boolean | null;
  connected: boolean | null;
  /** Setup steps are still outstanding (text never echoed). */
  setupNeeded: boolean;
  lastSyncAt: number | null;
  /** A version token/ETag is recorded from the last sync. The
   *  token itself is compared internally, never returned. */
  hasRecordedToken: boolean;
  recordedRemoteModifiedAt: number | null;
  probe: {
    exists: boolean | null;
    hasToken: boolean;
    modifiedAt: number | null;
    sizeBytes: number | null;
    probedAt: number | null;
  } | null;
  lastAttemptAt: number | null;
  lastDirection: SyncDirection;
  pendingConflictCount: number | null;
  lastError: SyncErrorDescription | null;
}

/** Internal form that still carries the tokens for comparison.
 *  Never exported in a description. */
interface InternalSyncTarget extends NormalizedSyncTarget {
  recordedToken: string | null;
  probeToken: string | null;
}

function cleanToken(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

function normalizeTargetInternal(
  input: SyncTargetInput | null | undefined,
  now: number,
): InternalSyncTarget {
  const record = (input ?? {}) as SyncTargetInput;
  const state = (record.state ?? {}) as SyncStateInput;
  const target = normalizeSyncTargetId(
    record.target ?? record.providerId ?? state.providerId ?? record.id,
  );
  const label =
    cleanLabel(record.label) ?? cleanLabel(record.displayName) ?? syncTargetLabel(target);
  const setupNeeded =
    record.setupNeeded === true ||
    (typeof record.setupNeeded === "string" && record.setupNeeded.trim() !== "");
  const configured = cleanBoolean(record.configured) ?? (setupNeeded ? false : null);
  const recordedToken =
    cleanToken(state.remoteEtag) ??
    cleanToken(state.remoteVersionToken) ??
    cleanToken(state.versionToken) ??
    cleanToken(record.remoteEtag) ??
    cleanToken(record.remoteVersionToken);
  const probeInput = record.remote ?? record.probe ?? null;
  const probeToken =
    probeInput === null
      ? null
      : (cleanToken(probeInput.etag) ??
        cleanToken(probeInput.versionToken) ??
        cleanToken(probeInput.remoteEtag) ??
        cleanToken(probeInput.remoteVersionToken));
  const conflictCount =
    cleanCount(record.pendingConflictCount) ?? cleanCount(record.conflictCount);
  const lastError =
    classifySyncError(record.lastError, { now }) ??
    classifySyncError(
      record.lastErrorCode != null || record.lastErrorStatus != null
        ? {
            code: record.lastErrorCode ?? null,
            status: record.lastErrorStatus ?? null,
            at: record.lastErrorAt,
          }
        : null,
      { now },
    );
  return {
    target,
    label,
    configured,
    connected: cleanBoolean(record.connected),
    setupNeeded,
    lastSyncAt: parseSyncTime(state.lastSyncAt) ?? parseSyncTime(record.lastSyncAt),
    hasRecordedToken: recordedToken !== null,
    recordedRemoteModifiedAt:
      parseSyncTime(state.remoteLastModified) ??
      parseSyncTime(state.remoteModifiedAt) ??
      parseSyncTime(state.modifiedAt) ??
      parseSyncTime(record.remoteLastModified),
    probe:
      probeInput === null
        ? null
        : {
            exists: cleanBoolean(probeInput.exists),
            hasToken: probeToken !== null,
            modifiedAt:
              parseSyncTime(probeInput.lastModified) ??
              parseSyncTime(probeInput.modifiedAt),
            sizeBytes: cleanCount(probeInput.sizeBytes) ?? cleanCount(probeInput.size),
            probedAt:
              parseSyncTime(probeInput.probedAt) ?? parseSyncTime(probeInput.checkedAt),
          },
    lastAttemptAt: parseSyncTime(record.lastAttemptAt),
    lastDirection: normalizeSyncDirection(record.lastDirection ?? record.direction),
    pendingConflictCount:
      conflictCount ?? (record.hasPendingConflict === true ? 1 : null),
    lastError,
    recordedToken,
    probeToken,
  };
}

/** Defensive normalization of one target; never throws, and never
 *  carries a token, device id, URL, or error message out. */
export function normalizeSyncTarget(
  input: SyncTargetInput | null | undefined,
  options: SyncHealthOptions = {},
): NormalizedSyncTarget {
  const { recordedToken: _recorded, probeToken: _probe, ...rest } =
    normalizeTargetInternal(input, resolveNow(options.now));
  return rest;
}

/* ------------------------------------------------------------------ */
/* Remote agreement (the remote axis)                                  */
/* ------------------------------------------------------------------ */

/**
 * Whether the remote copy still matches what this device last
 * agreed with it:
 * - "in-step": probe token equals the recorded token.
 * - "remote-changed": both tokens known and different — another
 *   device (or a manual edit there) moved the remote copy.
 * - "remote-missing": probed, and no copy is there now.
 * - "remote-present-untracked": a copy is there but this device
 *   has no recorded agreement with it (never synced here, or the
 *   token was not kept).
 * - "unknown": no probe, or a token missing on one side — absence
 *   of evidence is never reported as agreement.
 */
export type SyncRemoteAgreement =
  | "in-step"
  | "remote-changed"
  | "remote-missing"
  | "remote-present-untracked"
  | "unknown";

export const SYNC_REMOTE_AGREEMENTS: readonly SyncRemoteAgreement[] = [
  "in-step",
  "remote-changed",
  "remote-missing",
  "remote-present-untracked",
  "unknown",
];

const AGREEMENT_LABEL: Record<SyncRemoteAgreement, string> = {
  "in-step": "Remote copy matches the last sync",
  "remote-changed": "Remote copy changed since the last sync",
  "remote-missing": "No copy is there now",
  "remote-present-untracked": "A copy is there that this device has not synced with",
  unknown: "Remote copy not checked",
};

export function syncRemoteAgreementLabel(agreement: SyncRemoteAgreement): string {
  return AGREEMENT_LABEL[agreement] ?? AGREEMENT_LABEL.unknown;
}

export interface SyncRemoteDescription {
  agreement: SyncRemoteAgreement;
  label: string;
  /** Probe result; null when no probe was supplied. */
  exists: boolean | null;
  modifiedAt: number | null;
  modifiedAgeMs: number | null;
  modifiedAgeLabel: string;
  sizeBytes: number | null;
  sizeLabel: string;
  probedAt: number | null;
  /** The probe is older than the last sync, so it cannot speak
   *  for the remote as it stands after that sync. */
  probePredatesLastSync: boolean;
  /** Remote modified time vs last sync, when both are known:
   *  positive means the remote stamp is newer. Clock differences
   *  between devices make this supporting evidence only; the
   *  token comparison above is the deciding one. */
  modifiedMinusLastSyncMs: number | null;
}

function describeRemote(
  target: InternalSyncTarget,
  now: number,
): SyncRemoteDescription {
  const probe = target.probe;
  let agreement: SyncRemoteAgreement;
  if (probe === null || probe.exists === null) {
    agreement = "unknown";
  } else if (probe.exists === false) {
    agreement = "remote-missing";
  } else if (target.recordedToken !== null && target.probeToken !== null) {
    agreement =
      target.recordedToken === target.probeToken ? "in-step" : "remote-changed";
  } else if (target.lastSyncAt === null && target.recordedToken === null) {
    agreement = "remote-present-untracked";
  } else {
    agreement = "unknown";
  }
  const modifiedAt = probe?.modifiedAt ?? null;
  const modifiedAgeMs = modifiedAt === null ? null : now - modifiedAt;
  return {
    agreement,
    label: syncRemoteAgreementLabel(agreement),
    exists: probe?.exists ?? null,
    modifiedAt,
    modifiedAgeMs,
    modifiedAgeLabel: formatSyncAge(modifiedAgeMs),
    sizeBytes: probe?.sizeBytes ?? null,
    sizeLabel: formatSyncSize(probe?.sizeBytes),
    probedAt: probe?.probedAt ?? null,
    probePredatesLastSync:
      probe?.probedAt != null &&
      target.lastSyncAt !== null &&
      probe.probedAt < target.lastSyncAt,
    modifiedMinusLastSyncMs:
      modifiedAt !== null && target.lastSyncAt !== null
        ? modifiedAt - target.lastSyncAt
        : null,
  };
}

/* ------------------------------------------------------------------ */
/* Pending local changes (the local axis)                              */
/* ------------------------------------------------------------------ */

/** A current-library document, structurally: VersoDocument and
 *  DocumentSummary both fit. Private is read from metadata.private
 *  (contract.ts) or an explicit flag; either marks the title as
 *  never-to-list. */
export interface SyncLibraryDocumentInput {
  id?: string;
  title?: string;
  createdAt?: SyncTimeInput;
  updatedAt?: SyncTimeInput;
  wordCount?: number;
  isPrivate?: boolean;
  metadata?: { private?: boolean } | null;
}

export interface PendingSyncDocument {
  id: string | null;
  /** Null for private documents (never listed) and untitled ones. */
  title: string | null;
  isPrivate: boolean;
  /** "new" = created after the last sync; "edited" = existed,
   *  changed since. With no recorded sync everything is "new"
   *  to that target. */
  change: "new" | "edited";
  updatedAt: number;
}

export interface SyncPendingChanges {
  /** How pending was judged: edit timestamps against the last
   *  sync, or not at all (no library supplied). */
  basis: "timestamps" | "none";
  libraryDocumentCount: number | null;
  /** Documents created or edited after the last sync (or every
   *  document, when the target has no recorded sync). */
  pendingCount: number;
  newCount: number;
  editedCount: number;
  /** Pending documents that are private (count only, never titles). */
  pendingPrivateCount: number;
  /** Documents whose edit time could not be read, so whether they
   *  are pending is honestly unknown rather than assumed. */
  unknownCount: number;
  /** Words in pending documents, when word counts were supplied;
   *  null when none were. Partial when some counts are missing. */
  pendingWordCount: number | null;
  pendingWordCountPartial: boolean;
  newestChangeAt: number | null;
  oldestChangeAt: number | null;
  /** Pending documents, newest first, capped by maxListedDocuments. */
  pendingDocuments: readonly PendingSyncDocument[];
  omittedPendingCount: number;
  /** True only when a sync is on record and nothing is known
   *  pending or unknown. */
  nothingPending: boolean;
}

interface NormalizedDocument {
  id: string | null;
  title: string | null;
  isPrivate: boolean;
  createdAt: number | null;
  updatedAt: number | null;
  wordCount: number | null;
}

function normalizeDocument(input: SyncLibraryDocumentInput): NormalizedDocument {
  const doc = (input ?? {}) as SyncLibraryDocumentInput;
  const isPrivate = doc.isPrivate === true || doc.metadata?.private === true;
  return {
    id: typeof doc.id === "string" && doc.id !== "" ? doc.id : null,
    title: isPrivate ? null : cleanLabel(doc.title),
    isPrivate,
    createdAt: parseSyncTime(doc.createdAt),
    updatedAt: parseSyncTime(doc.updatedAt),
    wordCount: cleanCount(doc.wordCount),
  };
}

function describePending(
  documents: readonly NormalizedDocument[] | null,
  lastSyncAt: number | null,
  maxListed: number,
): SyncPendingChanges {
  if (documents === null) {
    return {
      basis: "none",
      libraryDocumentCount: null,
      pendingCount: 0,
      newCount: 0,
      editedCount: 0,
      pendingPrivateCount: 0,
      unknownCount: 0,
      pendingWordCount: null,
      pendingWordCountPartial: false,
      newestChangeAt: null,
      oldestChangeAt: null,
      pendingDocuments: [],
      omittedPendingCount: 0,
      nothingPending: false,
    };
  }
  const pending: PendingSyncDocument[] = [];
  let unknownCount = 0;
  let pendingWords = 0;
  let pendingWordsKnown = 0;
  for (const doc of documents) {
    if (lastSyncAt !== null && doc.updatedAt === null) {
      unknownCount += 1;
      continue;
    }
    if (lastSyncAt !== null && doc.updatedAt !== null && doc.updatedAt <= lastSyncAt) {
      continue;
    }
    const isNew =
      lastSyncAt === null || (doc.createdAt !== null && doc.createdAt > lastSyncAt);
    pending.push({
      id: doc.id,
      title: doc.title,
      isPrivate: doc.isPrivate,
      change: isNew ? "new" : "edited",
      updatedAt: doc.updatedAt ?? doc.createdAt ?? 0,
    });
    if (doc.wordCount !== null) {
      pendingWords += doc.wordCount;
      pendingWordsKnown += 1;
    }
  }
  pending.sort((a, b) => b.updatedAt - a.updatedAt);
  const dated = pending.filter((doc) => doc.updatedAt > 0);
  return {
    basis: "timestamps",
    libraryDocumentCount: documents.length,
    pendingCount: pending.length,
    newCount: pending.filter((doc) => doc.change === "new").length,
    editedCount: pending.filter((doc) => doc.change === "edited").length,
    pendingPrivateCount: pending.filter((doc) => doc.isPrivate).length,
    unknownCount,
    pendingWordCount: pendingWordsKnown > 0 ? pendingWords : null,
    pendingWordCountPartial: pendingWordsKnown > 0 && pendingWordsKnown < pending.length,
    newestChangeAt: dated.length > 0 ? Math.max(...dated.map((d) => d.updatedAt)) : null,
    oldestChangeAt: dated.length > 0 ? Math.min(...dated.map((d) => d.updatedAt)) : null,
    pendingDocuments: pending.slice(0, maxListed),
    omittedPendingCount: Math.max(0, pending.length - maxListed),
    nothingPending: lastSyncAt !== null && pending.length === 0 && unknownCount === 0,
  };
}

/* ------------------------------------------------------------------ */
/* One target, whole picture                                           */
/* ------------------------------------------------------------------ */

/**
 * The combined standing of one target. Priority is deliberate:
 * setup and sign-in gate everything; a waiting conflict outranks
 * direction questions because a choice is already owed; a moved
 * remote outranks local pending because downloading first is the
 * safe order; only then do local pending, freshness, and the
 * fully-quiet "in-step" apply. "synced" without a probe is
 * "synced-unchecked", never "in-step" — agreement was not verified.
 */
export type SyncTargetStanding =
  | "setup-needed"
  | "not-connected"
  | "conflict-waiting"
  | "remote-changed"
  | "remote-missing"
  | "remote-untracked"
  | "changes-waiting"
  | "never-synced"
  | "in-step"
  | "synced-unchecked"
  | "partly-unknown";

export const SYNC_TARGET_STANDINGS: readonly SyncTargetStanding[] = [
  "setup-needed",
  "not-connected",
  "conflict-waiting",
  "remote-changed",
  "remote-missing",
  "remote-untracked",
  "changes-waiting",
  "never-synced",
  "in-step",
  "synced-unchecked",
  "partly-unknown",
];

export interface SyncTargetDescription extends NormalizedSyncTarget {
  standing: SyncTargetStanding;
  band: SyncFreshnessBand;
  bandLabel: string;
  /** now − lastSyncAt; negative when future-dated; null when never. */
  ageMs: number | null;
  ageLabel: string;
  ageShortLabel: string;
  remote: SyncRemoteDescription;
  pending: SyncPendingChanges;
  /** The last error is newer than the last successful sync, so it
   *  describes the target's present, not its past. Null when
   *  either time is unknown. */
  lastErrorSinceLastSync: boolean | null;
  /** One line a panel can render verbatim. */
  headline: string;
  /** Chip form: "Google Drive · 3h ago" / "Dropbox · changes waiting". */
  shortLabel: string;
}

function targetStanding(
  target: InternalSyncTarget,
  remote: SyncRemoteDescription,
  pending: SyncPendingChanges,
): SyncTargetStanding {
  if (target.setupNeeded || target.configured === false) return "setup-needed";
  if (target.connected === false) return "not-connected";
  if ((target.pendingConflictCount ?? 0) > 0) return "conflict-waiting";
  if (remote.agreement === "remote-changed") return "remote-changed";
  if (remote.agreement === "remote-missing" && target.lastSyncAt !== null) {
    return "remote-missing";
  }
  if (remote.agreement === "remote-present-untracked") return "remote-untracked";
  if (pending.pendingCount > 0 && target.lastSyncAt !== null) return "changes-waiting";
  if (target.lastSyncAt === null) return "never-synced";
  if (pending.unknownCount > 0) return "partly-unknown";
  if (remote.agreement === "in-step") return "in-step";
  return "synced-unchecked";
}

function describeTargetInternal(
  target: InternalSyncTarget,
  documents: readonly NormalizedDocument[] | null,
  now: number,
  thresholds: SyncFreshnessThresholds,
  maxListed: number,
): SyncTargetDescription {
  const ageMs = target.lastSyncAt === null ? null : now - target.lastSyncAt;
  const band = syncFreshnessBand(ageMs, thresholds);
  const ageLabel = formatSyncAge(ageMs);
  const remote = describeRemote(target, now);
  const pending = describePending(documents, target.lastSyncAt, maxListed);
  const standing = targetStanding(target, remote, pending);
  const name = target.label;

  let headline: string;
  switch (standing) {
    case "setup-needed":
      headline = `${name}: setup still needed`;
      break;
    case "not-connected":
      headline = `${name}: not signed in`;
      break;
    case "conflict-waiting":
      headline = `${name}: ${plural(target.pendingConflictCount ?? 1, "conflict", "conflicts")} waiting on a choice`;
      break;
    case "remote-changed":
      headline =
        pending.pendingCount > 0
          ? `${name}: the remote copy changed, and ${plural(pending.pendingCount, "local document has", "local documents have")} changes waiting`
          : `${name}: the remote copy changed since the last sync ${ageLabel}`;
      break;
    case "remote-missing":
      headline = `${name}: no copy is there now (last synced ${ageLabel})`;
      break;
    case "remote-untracked":
      headline = `${name}: a copy is there that this device has not synced with`;
      break;
    case "changes-waiting":
      headline = `${name}: synced ${ageLabel} — ${plural(pending.pendingCount, "document", "documents")} changed since`;
      break;
    case "never-synced":
      headline =
        pending.basis === "timestamps" && pending.pendingCount > 0
          ? `${name}: never synced from this device — ${plural(pending.pendingCount, "document", "documents")} would go up on the first sync`
          : `${name}: never synced from this device`;
      break;
    case "in-step":
      headline = `${name}: in step — synced ${ageLabel}, remote copy matches`;
      break;
    case "partly-unknown":
      headline = `${name}: synced ${ageLabel} — some documents could not be checked`;
      break;
    case "synced-unchecked":
    default:
      headline = `${name}: synced ${ageLabel}`;
      break;
  }

  const shortSuffix =
    standing === "setup-needed"
      ? "setup needed"
      : standing === "not-connected"
        ? "not signed in"
        : standing === "conflict-waiting"
          ? "conflict waiting"
          : standing === "remote-changed"
            ? "remote changed"
            : standing === "remote-missing"
              ? "copy missing"
              : standing === "remote-untracked"
                ? "copy untracked"
                : standing === "changes-waiting"
                  ? `${formatCount(pending.pendingCount)} waiting`
                  : standing === "never-synced"
                    ? "never synced"
                    : standing === "in-step"
                      ? "in step"
                      : formatSyncAgeShort(ageMs);

  const { recordedToken: _recorded, probeToken: _probe, ...normalized } = target;
  return {
    ...normalized,
    standing,
    band,
    bandLabel: syncFreshnessBandLabel(band),
    ageMs,
    ageLabel,
    ageShortLabel: formatSyncAgeShort(ageMs),
    remote,
    pending,
    lastErrorSinceLastSync:
      target.lastError?.at != null && target.lastSyncAt !== null
        ? target.lastError.at > target.lastSyncAt
        : target.lastError !== null && target.lastSyncAt === null
          ? true
          : null,
    headline,
    shortLabel: `${name} · ${shortSuffix}`,
  };
}

/**
 * One sync place, whole picture: setup/sign-in state, last-sync
 * freshness, remote agreement, and pending local changes, combined
 * into a standing + headline a panel can render verbatim.
 * `documents` is optional; without it the local axis is honestly
 * unjudged rather than assumed empty.
 */
export function describeSyncTarget(
  input: SyncTargetInput | null | undefined,
  documents?: readonly SyncLibraryDocumentInput[] | null,
  options: SyncHealthOptions = {},
): SyncTargetDescription {
  const now = resolveNow(options.now);
  const maxListed = Math.round(clamp(finiteOr(options.maxListedDocuments, 5), 0, 50));
  return describeTargetInternal(
    normalizeTargetInternal(input, now),
    Array.isArray(documents) ? documents.map((doc) => normalizeDocument(doc)) : null,
    now,
    resolveSyncThresholds(options),
    maxListed,
  );
}

/* ------------------------------------------------------------------ */
/* Attempt history                                                     */
/* ------------------------------------------------------------------ */

/** Outcome of one sync attempt, as a coordinator would log it:
 *  the upload/download result statuses ("uploaded", "conflict"),
 *  a plain success/failure, or an error code. */
export type SyncAttemptOutcome =
  | "uploaded"
  | "downloaded"
  | "synced"
  | "conflict"
  | "error"
  | "unknown";

export const SYNC_ATTEMPT_OUTCOMES: readonly SyncAttemptOutcome[] = [
  "uploaded",
  "downloaded",
  "synced",
  "conflict",
  "error",
  "unknown",
];

export function normalizeSyncAttemptOutcome(value: unknown): SyncAttemptOutcome {
  if (typeof value !== "string") return "unknown";
  const text = value.trim().toLowerCase();
  if (/(upload|push|sent)/.test(text)) return "uploaded";
  if (/(download|pull|fetch|import)/.test(text)) return "downloaded";
  if (/(conflict)/.test(text)) return "conflict";
  if (/(error|fail|denied|rejected)/.test(text)) return "error";
  if (/(success|synced|complete|done|ok)/.test(text)) return "synced";
  return "unknown";
}

const SUCCESS_OUTCOMES: ReadonlySet<SyncAttemptOutcome> = new Set([
  "uploaded",
  "downloaded",
  "synced",
]);

/**
 * One logged sync attempt, metadata only. An entry carrying an
 * error code is an error attempt whatever its outcome field says;
 * a conflict outcome is neither success nor error — nothing was
 * overwritten and a choice is owed.
 */
export interface SyncAttemptInput {
  at?: SyncTimeInput;
  attemptedAt?: SyncTimeInput;
  target?: string;
  providerId?: string;
  outcome?: SyncAttemptOutcome | string;
  status?: SyncAttemptOutcome | string;
  direction?: SyncDirection | string;
  errorCode?: string | null;
  errorStatus?: number | null;
  error?: SyncErrorInput | string | null;
  documentCount?: number;
  sizeBytes?: number;
  durationMs?: number;
}

export interface SyncAttemptKindCount {
  kind: SyncErrorKind;
  label: string;
  count: number;
}

export interface SyncAttemptTargetSummary {
  target: SyncTargetId;
  label: string;
  attemptCount: number;
  successCount: number;
  conflictCount: number;
  errorCount: number;
  lastAttemptAt: number | null;
  lastSuccessAt: number | null;
}

export interface SyncAttemptSummary {
  /** Entries supplied, readable or not. */
  recordCount: number;
  /** Entries with a readable time. */
  datedCount: number;
  unreadableCount: number;
  futureDatedCount: number;
  successCount: number;
  conflictCount: number;
  errorCount: number;
  unknownOutcomeCount: number;
  /** Successes over judged attempts (success + conflict + error);
   *  null when nothing was judged. A share, not a grade. */
  successShare: number | null;
  uploadCount: number;
  downloadCount: number;
  lastAttemptAt: number | null;
  lastSuccessAt: number | null;
  lastSuccessAgeMs: number | null;
  lastSuccessAgeLabel: string;
  lastErrorAt: number | null;
  lastError: SyncErrorDescription | null;
  /** Error attempts in a row ending at the newest dated attempt;
   *  0 when the newest attempt was not an error. A count of
   *  recent attempts, stated plainly. */
  consecutiveErrors: number;
  /** Gaps between successful syncs, oldest first. */
  successGapsMs: readonly number[];
  medianSuccessGapMs: number | null;
  /** "about every 3 days" from the median success gap. */
  cadenceLabel: string | null;
  medianDurationMs: number | null;
  medianDurationLabel: string | null;
  /** Error kinds seen, most frequent first. */
  errorKinds: readonly SyncAttemptKindCount[];
  /** Per-target tallies, most attempts first. */
  byTarget: readonly SyncAttemptTargetSummary[];
  /** Documents moved across successful attempts, when recorded. */
  documentsMoved: number | null;
  label: string;
}

interface NormalizedAttempt {
  at: number | null;
  target: SyncTargetId;
  outcome: SyncAttemptOutcome;
  direction: SyncDirection;
  error: SyncErrorDescription | null;
  documentCount: number | null;
  durationMs: number | null;
}

function normalizeAttempt(input: SyncAttemptInput, now: number): NormalizedAttempt {
  const record = (input ?? {}) as SyncAttemptInput;
  const error =
    classifySyncError(record.error, { now }) ??
    classifySyncError(
      record.errorCode != null || record.errorStatus != null
        ? { code: record.errorCode ?? null, status: record.errorStatus ?? null }
        : null,
      { now },
    );
  let outcome = normalizeSyncAttemptOutcome(record.outcome ?? record.status);
  if (error !== null && outcome !== "conflict") outcome = "error";
  const direction =
    normalizeSyncDirection(record.direction) !== "unknown"
      ? normalizeSyncDirection(record.direction)
      : outcome === "uploaded"
        ? "upload"
        : outcome === "downloaded"
          ? "download"
          : "unknown";
  return {
    at: parseSyncTime(record.at) ?? parseSyncTime(record.attemptedAt),
    target: normalizeSyncTargetId(record.target ?? record.providerId),
    outcome,
    direction,
    error,
    documentCount: cleanCount(record.documentCount),
    durationMs:
      typeof record.durationMs === "number" &&
      Number.isFinite(record.durationMs) &&
      record.durationMs >= 0
        ? Math.round(record.durationMs)
        : null,
  };
}

function summarizeAttempts(
  attempts: readonly NormalizedAttempt[],
  now: number,
): SyncAttemptSummary {
  const dated = attempts
    .filter((attempt): attempt is NormalizedAttempt & { at: number } => attempt.at !== null)
    .sort((a, b) => a.at - b.at);
  const successes = dated.filter((attempt) => SUCCESS_OUTCOMES.has(attempt.outcome));
  const errors = dated.filter((attempt) => attempt.outcome === "error");
  const judged = dated.filter((attempt) => attempt.outcome !== "unknown");
  const successTimes = successes.map((attempt) => attempt.at);
  const gaps: number[] = [];
  for (let i = 1; i < successTimes.length; i += 1) {
    gaps.push((successTimes[i] as number) - (successTimes[i - 1] as number));
  }
  const medianGap = median(gaps);
  const medianDuration = median(
    dated
      .map((attempt) => attempt.durationMs)
      .filter((value): value is number => value !== null),
  );

  let consecutiveErrors = 0;
  for (let i = dated.length - 1; i >= 0; i -= 1) {
    if ((dated[i] as NormalizedAttempt).outcome === "error") consecutiveErrors += 1;
    else break;
  }

  const kindCounts = new Map<SyncErrorKind, number>();
  for (const attempt of errors) {
    const kind = attempt.error?.kind ?? "unknown";
    kindCounts.set(kind, (kindCounts.get(kind) ?? 0) + 1);
  }
  const errorKinds = [...kindCounts.entries()]
    .map(([kind, count]) => ({ kind, label: syncErrorKindLabel(kind), count }))
    .sort((a, b) => b.count - a.count || a.kind.localeCompare(b.kind));

  const byTargetMap = new Map<SyncTargetId, SyncAttemptTargetSummary>();
  for (const attempt of dated) {
    let entry = byTargetMap.get(attempt.target);
    if (!entry) {
      entry = {
        target: attempt.target,
        label: syncTargetLabel(attempt.target),
        attemptCount: 0,
        successCount: 0,
        conflictCount: 0,
        errorCount: 0,
        lastAttemptAt: null,
        lastSuccessAt: null,
      };
      byTargetMap.set(attempt.target, entry);
    }
    entry.attemptCount += 1;
    if (SUCCESS_OUTCOMES.has(attempt.outcome)) {
      entry.successCount += 1;
      entry.lastSuccessAt = attempt.at;
    } else if (attempt.outcome === "conflict") entry.conflictCount += 1;
    else if (attempt.outcome === "error") entry.errorCount += 1;
    entry.lastAttemptAt = attempt.at;
  }

  const lastSuccessAt =
    successTimes.length > 0 ? (successTimes[successTimes.length - 1] as number) : null;
  const lastErrorAttempt = errors.length > 0 ? errors[errors.length - 1] : undefined;
  const documentsMovedValues = successes
    .map((attempt) => attempt.documentCount)
    .filter((value): value is number => value !== null);

  const label =
    dated.length === 0
      ? attempts.length === 0
        ? "No sync attempts on record"
        : `${plural(attempts.length, "attempt record", "attempt records")}, none with a readable date`
      : `${plural(dated.length, "sync attempt", "sync attempts")} on record; ${plural(successes.length, "succeeded", "succeeded")}${lastSuccessAt !== null ? `, most recently ${formatSyncAge(now - lastSuccessAt)}` : ""}`;

  return {
    recordCount: attempts.length,
    datedCount: dated.length,
    unreadableCount: attempts.length - dated.length,
    futureDatedCount: dated.filter(
      (attempt) => attempt.at - now > SYNC_CLOCK_SKEW_TOLERANCE_MS,
    ).length,
    successCount: successes.length,
    conflictCount: dated.filter((attempt) => attempt.outcome === "conflict").length,
    errorCount: errors.length,
    unknownOutcomeCount: dated.filter((attempt) => attempt.outcome === "unknown").length,
    successShare: share(successes.length, judged.length),
    uploadCount: dated.filter((attempt) => attempt.direction === "upload").length,
    downloadCount: dated.filter((attempt) => attempt.direction === "download").length,
    lastAttemptAt: dated.length > 0 ? (dated[dated.length - 1] as typeof dated[number]).at : null,
    lastSuccessAt,
    lastSuccessAgeMs: lastSuccessAt === null ? null : now - lastSuccessAt,
    lastSuccessAgeLabel: formatSyncAge(lastSuccessAt === null ? null : now - lastSuccessAt),
    lastErrorAt: lastErrorAttempt?.at ?? null,
    lastError: lastErrorAttempt
      ? (lastErrorAttempt.error ??
        classifySyncError({ code: "UNKNOWN" }, { now }))
      : null,
    consecutiveErrors,
    successGapsMs: gaps,
    medianSuccessGapMs: medianGap,
    cadenceLabel:
      medianGap === null ? null : `about every ${formatSyncDuration(medianGap)}`,
    medianDurationMs: medianDuration,
    medianDurationLabel:
      medianDuration === null
        ? null
        : medianDuration < MINUTE_MS
          ? `${Math.max(1, Math.round(medianDuration / 1000))} seconds`
          : formatSyncDuration(medianDuration),
    errorKinds,
    byTarget: [...byTargetMap.values()].sort(
      (a, b) => b.attemptCount - a.attemptCount || a.label.localeCompare(b.label),
    ),
    documentsMoved:
      documentsMovedValues.length > 0
        ? documentsMovedValues.reduce((sum, value) => sum + value, 0)
        : null,
    label,
  };
}

/** History of logged sync attempts: outcomes, error kinds,
 *  cadence between successes, per-target tallies. */
export function summarizeSyncAttempts(
  attempts: readonly SyncAttemptInput[] | null | undefined,
  options: SyncHealthOptions = {},
): SyncAttemptSummary {
  const now = resolveNow(options.now);
  const list = Array.isArray(attempts) ? attempts : [];
  return summarizeAttempts(list.map((attempt) => normalizeAttempt(attempt, now)), now);
}

/* ------------------------------------------------------------------ */
/* Whole-picture description                                           */
/* ------------------------------------------------------------------ */

/**
 * The combined standing across every target. One healthy target
 * does not hide a conflict waiting on another, and a target that
 * was never set up does not drag down one that is in step — the
 * standing names the most decision-worthy fact, and the per-target
 * descriptions carry the rest.
 */
export type SyncStanding =
  | "no-sync-places"
  | "setup-needed"
  | "not-connected"
  | "conflict-waiting"
  | "remote-changed"
  | "changes-waiting"
  | "never-synced"
  | "in-step"
  | "synced-unchecked"
  | "partly-unknown";

export const SYNC_STANDINGS: readonly SyncStanding[] = [
  "no-sync-places",
  "setup-needed",
  "not-connected",
  "conflict-waiting",
  "remote-changed",
  "changes-waiting",
  "never-synced",
  "in-step",
  "synced-unchecked",
  "partly-unknown",
];

export interface SyncHealthInput {
  /** Every sync place, one place, or none. Duplicate entries for
   *  one known target fold to the record with the latest sync;
   *  unknown-target entries are kept separate. */
  targets?: SyncTargetInput | readonly SyncTargetInput[] | null;
  /** Current library documents, for the pending-changes axis.
   *  Omit to leave that axis unjudged. */
  documents?: readonly SyncLibraryDocumentInput[] | null;
  /** Logged sync attempts, when the coordinator keeps them. */
  attempts?: readonly SyncAttemptInput[] | null;
}

export interface SyncHealthDescription {
  standing: SyncStanding;
  /** One line a panel can render verbatim. */
  headline: string;
  /** Supporting sentences: per-axis facts, cadence, caveats. */
  detail: string;
  /** One factual next step, or null when none is useful. Never a nag. */
  suggestion: string | null;
  /** Chip form: "Sync · in step" / "Sync · changes waiting". */
  shortLabel: string;
  /** Per-target descriptions, most decision-worthy first. */
  targets: readonly SyncTargetDescription[];
  targetCount: number;
  /** Targets not blocked by setup or sign-in. */
  readyTargetCount: number;
  /** Duplicate entries folded away (counted, not hidden). */
  duplicateTargetCount: number;
  /** Newest last-sync across targets, and which place it was. */
  latestSyncAt: number | null;
  latestSyncAgeMs: number | null;
  latestSyncAgeLabel: string;
  latestSyncTargetLabel: string | null;
  /** Pending against the newest sync anywhere: documents changed
   *  since the most recent successful sync to any target. Per-
   *  target pending (in each description) can be larger. */
  pendingSinceLatestSync: SyncPendingChanges;
  totalPendingConflicts: number;
  attempts: SyncAttemptSummary;
  /** Caveats worth surfacing: future stamps, unreadable records,
   *  stale probes, unknown edit times, duplicates. */
  notes: readonly string[];
  disclaimer: string;
  thresholds: SyncFreshnessThresholds;
  /** The clock this description was computed against. */
  now: number;
}

const STANDING_RANK: Record<SyncTargetStanding, number> = {
  "conflict-waiting": 0,
  "remote-changed": 1,
  "remote-missing": 2,
  "remote-untracked": 3,
  "changes-waiting": 4,
  "not-connected": 5,
  "setup-needed": 6,
  "never-synced": 7,
  "partly-unknown": 8,
  "synced-unchecked": 9,
  "in-step": 10,
};

/**
 * The whole picture: every target's setup, freshness, remote
 * agreement, and pending changes, plus attempt history, combined
 * into a standing + headline/detail/suggestion a panel can render
 * verbatim. Pure and total — corrupt input degrades, never throws.
 */
export function describeSyncHealth(
  input: SyncHealthInput = {},
  options: SyncHealthOptions = {},
): SyncHealthDescription {
  const now = resolveNow(options.now);
  const thresholds = resolveSyncThresholds(options);
  const maxListed = Math.round(clamp(finiteOr(options.maxListedDocuments, 5), 0, 50));
  const safeInput = (input ?? {}) as SyncHealthInput;

  const rawTargets =
    safeInput.targets === null || safeInput.targets === undefined
      ? []
      : Array.isArray(safeInput.targets)
        ? safeInput.targets
        : [safeInput.targets];
  const internal = rawTargets.map((target) => normalizeTargetInternal(target, now));

  // Fold duplicates of one known target to the record with the
  // latest sync (first wins ties); unknown targets cannot be
  // proven to be the same place, so each is kept.
  const deduped: InternalSyncTarget[] = [];
  let duplicateTargetCount = 0;
  for (const target of internal) {
    if (target.target === "unknown") {
      deduped.push(target);
      continue;
    }
    const existingIndex = deduped.findIndex((entry) => entry.target === target.target);
    if (existingIndex === -1) {
      deduped.push(target);
      continue;
    }
    duplicateTargetCount += 1;
    const existing = deduped[existingIndex] as InternalSyncTarget;
    if ((target.lastSyncAt ?? -1) > (existing.lastSyncAt ?? -1)) {
      deduped[existingIndex] = target;
    }
  }

  const documents = Array.isArray(safeInput.documents)
    ? safeInput.documents.map((doc) => normalizeDocument(doc))
    : null;
  const targets = deduped
    .map((target) => describeTargetInternal(target, documents, now, thresholds, maxListed))
    .sort(
      (a, b) =>
        STANDING_RANK[a.standing] - STANDING_RANK[b.standing] ||
        (b.lastSyncAt ?? -1) - (a.lastSyncAt ?? -1) ||
        a.label.localeCompare(b.label),
    );

  const attempts = summarizeAttempts(
    (Array.isArray(safeInput.attempts) ? safeInput.attempts : []).map((attempt) =>
      normalizeAttempt(attempt, now),
    ),
    now,
  );

  const synced = targets.filter((target) => target.lastSyncAt !== null);
  const latest = synced.reduce<SyncTargetDescription | null>(
    (best, target) =>
      best === null || (target.lastSyncAt as number) > (best.lastSyncAt as number)
        ? target
        : best,
    null,
  );
  const latestSyncAt = latest?.lastSyncAt ?? null;
  const pendingSinceLatestSync = describePending(documents, latestSyncAt, maxListed);
  const ready = targets.filter(
    (target) => target.standing !== "setup-needed" && target.standing !== "not-connected",
  );
  const totalPendingConflicts = targets.reduce(
    (sum, target) => sum + (target.pendingConflictCount ?? 0),
    0,
  );

  const notes: string[] = [];
  if (duplicateTargetCount > 0) {
    notes.push(
      `${plural(duplicateTargetCount, "duplicate sync-place record was", "duplicate sync-place records were")} folded into the newest record for that place.`,
    );
  }
  const futureDated = targets.filter((target) => target.band === "future").length;
  if (futureDated > 0) {
    notes.push(
      `${plural(futureDated, "sync place is", "sync places are")} dated in the future, which usually means a device clock is off.`,
    );
  }
  const staleProbes = targets.filter((target) => target.remote.probePredatesLastSync).length;
  if (staleProbes > 0) {
    notes.push(
      `The remote check for ${plural(staleProbes, "sync place", "sync places")} ran before the last sync, so it does not describe the remote copy as it stands now.`,
    );
  }
  if (pendingSinceLatestSync.unknownCount > 0) {
    const count = pendingSinceLatestSync.unknownCount;
    notes.push(
      `${plural(count, "document has", "documents have")} no readable edit time, so whether ${count === 1 ? "it has" : "they have"} synced is unknown.`,
    );
  }
  if (attempts.unreadableCount > 0) {
    notes.push(
      `${plural(attempts.unreadableCount, "attempt record has", "attempt records have")} no readable date and ${attempts.unreadableCount === 1 ? "is" : "are"} not counted above.`,
    );
  }
  if (attempts.futureDatedCount > 0) {
    notes.push(
      `${plural(attempts.futureDatedCount, "attempt is", "attempts are")} dated in the future, which usually means a device clock is off.`,
    );
  }

  const has = (standing: SyncTargetStanding): boolean =>
    targets.some((target) => target.standing === standing);
  const readyHas = (standing: SyncTargetStanding): boolean =>
    ready.some((target) => target.standing === standing);

  let standing: SyncStanding;
  if (targets.length === 0) standing = "no-sync-places";
  else if (has("conflict-waiting")) standing = "conflict-waiting";
  else if (readyHas("remote-changed") || readyHas("remote-untracked")) {
    standing = "remote-changed";
  } else if (readyHas("changes-waiting") || readyHas("remote-missing")) {
    standing = "changes-waiting";
  } else if (ready.length === 0) {
    standing = has("not-connected") ? "not-connected" : "setup-needed";
  } else if (ready.every((target) => target.standing === "never-synced")) {
    standing = "never-synced";
  } else if (readyHas("partly-unknown")) standing = "partly-unknown";
  else if (ready.every((target) => target.standing === "in-step" || target.standing === "never-synced")) {
    standing = "in-step";
  } else standing = "synced-unchecked";

  const firstOf = (targetStanding: SyncTargetStanding): SyncTargetDescription | undefined =>
    targets.find((target) => target.standing === targetStanding);
  const latestAgeLabel = formatSyncAge(latestSyncAt === null ? null : now - latestSyncAt);

  let headline: string;
  switch (standing) {
    case "no-sync-places":
      headline = "No sync places set up";
      break;
    case "setup-needed":
      headline = "Sync setup still needed";
      break;
    case "not-connected":
      headline = "Not signed in to sync";
      break;
    case "conflict-waiting":
      headline = `${plural(totalPendingConflicts, "sync conflict", "sync conflicts")} waiting on a choice`;
      break;
    case "remote-changed": {
      const changed = firstOf("remote-changed") ?? firstOf("remote-untracked");
      headline = `${changed?.label ?? "A sync place"}: the remote copy changed since the last sync`;
      break;
    }
    case "changes-waiting": {
      const waiting = firstOf("changes-waiting") ?? firstOf("remote-missing");
      headline =
        waiting?.standing === "remote-missing"
          ? `${waiting.label}: no copy is there now`
          : `Synced ${latestAgeLabel} — changes waiting to go up`;
      break;
    }
    case "never-synced":
      headline = "Never synced from this device";
      break;
    case "in-step":
      headline = `In step — last synced ${latestAgeLabel}`;
      break;
    case "partly-unknown":
      headline = `Synced ${latestAgeLabel} — some documents could not be checked`;
      break;
    case "synced-unchecked":
    default:
      headline = `Synced ${latestAgeLabel}`;
      break;
  }

  const detailParts: string[] = [];
  if (standing === "no-sync-places") {
    detailParts.push(
      "The library lives on this device; adding a sync place would copy it, encrypted, to your server or a cloud provider.",
    );
  } else {
    detailParts.push(
      `${plural(targets.length, "sync place", "sync places")} on record${ready.length !== targets.length ? `, ${formatCount(ready.length)} ready` : ""}.`,
    );
    if (latest !== null) {
      detailParts.push(`Most recent sync: ${latest.label}, ${latestAgeLabel}.`);
    }
    if (pendingSinceLatestSync.basis === "timestamps" && latestSyncAt !== null) {
      if (pendingSinceLatestSync.pendingCount > 0) {
        detailParts.push(
          `${plural(pendingSinceLatestSync.pendingCount, "document", "documents")} changed since that sync${pendingSinceLatestSync.oldestChangeAt !== null ? `, the earliest ${formatSyncAge(now - pendingSinceLatestSync.oldestChangeAt)}` : ""}.`,
        );
      } else if (pendingSinceLatestSync.unknownCount === 0) {
        detailParts.push("Nothing has changed since that sync.");
      }
    }
    if (attempts.cadenceLabel !== null) {
      detailParts.push(`Successful syncs have happened ${attempts.cadenceLabel}.`);
    }
    if (attempts.consecutiveErrors >= 2 && attempts.lastError !== null) {
      detailParts.push(
        `The last ${formatCount(attempts.consecutiveErrors)} attempts did not finish (${attempts.lastError.label.toLowerCase()}).`,
      );
    }
  }

  let suggestion: string | null = null;
  const conflictTarget = firstOf("conflict-waiting");
  const remoteChangedTarget = firstOf("remote-changed") ?? firstOf("remote-untracked");
  const missingTarget = firstOf("remote-missing");
  const waitingTarget = firstOf("changes-waiting");
  const blockedTarget = firstOf("not-connected") ?? firstOf("setup-needed");
  if (conflictTarget) {
    suggestion = `Choosing which side to keep on ${conflictTarget.label}, or keeping both, settles the waiting ${totalPendingConflicts === 1 ? "conflict" : "conflicts"}; nothing was overwritten.`;
  } else if (remoteChangedTarget?.standing === "remote-changed") {
    suggestion =
      remoteChangedTarget.pending.pendingCount > 0
        ? `Downloading from ${remoteChangedTarget.label} before uploading would bring in the newer remote copy first, so both sides' changes can be kept.`
        : `Downloading from ${remoteChangedTarget.label} would bring in the newer remote copy.`;
  } else if (remoteChangedTarget) {
    suggestion = `Downloading from ${remoteChangedTarget.label} first would show what that copy holds before this device syncs with it.`;
  } else if (missingTarget) {
    suggestion = `Syncing to ${missingTarget.label} again would put a fresh copy there.`;
  } else if (waitingTarget) {
    suggestion = `Syncing to ${waitingTarget.label} would send up the ${plural(waitingTarget.pending.pendingCount, "document", "documents")} changed since ${waitingTarget.ageLabel}.`;
  } else if (standing === "never-synced" && ready.length > 0) {
    const first = ready[0] as SyncTargetDescription;
    suggestion =
      pendingSinceLatestSync.basis === "timestamps" && pendingSinceLatestSync.pendingCount > 0
        ? `A first sync to ${first.label} would copy ${plural(pendingSinceLatestSync.pendingCount, "document", "documents")}, encrypted, off this device.`
        : `A first sync to ${first.label} would copy the library, encrypted, off this device.`;
  } else if (ready.length === 0 && blockedTarget) {
    suggestion =
      blockedTarget.standing === "not-connected"
        ? `Signing in to ${blockedTarget.label} comes before it can sync.`
        : `Finishing the setup steps for ${blockedTarget.label} comes before it can sync.`;
  } else if (
    attempts.lastError !== null &&
    attempts.consecutiveErrors >= 1 &&
    latestSyncAt !== null &&
    (attempts.lastErrorAt ?? 0) > latestSyncAt
  ) {
    suggestion = attempts.lastError.guidance;
  }

  const shortSuffix =
    standing === "no-sync-places"
      ? "none set up"
      : standing === "setup-needed"
        ? "setup needed"
        : standing === "not-connected"
          ? "not signed in"
          : standing === "conflict-waiting"
            ? "conflict waiting"
            : standing === "remote-changed"
              ? "remote changed"
              : standing === "changes-waiting"
                ? "changes waiting"
                : standing === "never-synced"
                  ? "never synced"
                  : standing === "in-step"
                    ? "in step"
                    : formatSyncAgeShort(latestSyncAt === null ? null : now - latestSyncAt);

  return {
    standing,
    headline,
    detail: detailParts.join(" "),
    suggestion,
    shortLabel: `Sync · ${shortSuffix}`,
    targets,
    targetCount: targets.length,
    readyTargetCount: ready.length,
    duplicateTargetCount,
    latestSyncAt,
    latestSyncAgeMs: latestSyncAt === null ? null : now - latestSyncAt,
    latestSyncAgeLabel: latestAgeLabel,
    latestSyncTargetLabel: latest?.label ?? null,
    pendingSinceLatestSync,
    totalPendingConflicts,
    attempts,
    notes,
    disclaimer: SYNC_HEALTH_DISCLAIMER,
    thresholds,
    now,
  };
}
