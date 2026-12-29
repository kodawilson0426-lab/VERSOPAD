// VersoPad wave13 lane7 — backup freshness (foundation).
//
// Descriptive layer only. It answers, in writer-facing terms and with
// no UI, storage, timers, network, or bridge calls:
//
//   - "How fresh is my backup?" describeBackupFreshness /
//     describeBackupHealth: the age of the newest known backup copy
//     and a plain freshness band (fresh / recent / aging / stale),
//     with configurable thresholds.
//   - "Is my current work in it?" Coverage is the second axis and
//     matters more than age: a month-old backup of an unchanged
//     library covers everything, while yesterday's backup misses
//     today's edits. describeBackupHealth therefore reports both
//     axes separately (freshness band + coverage counts) and only
//     then combines them into one standing/headline, so the UI can
//     never imply an old-but-complete backup is a problem, or a
//     fresh-but-partial one is complete.
//   - "What does my backup history look like?"
//     summarizeBackupHistory: how many copies are known, where they
//     live (file / own server / provider), the newest copy in each
//     place, the span and typical gap between backups, and whether
//     a restore has ever been tested.
//
// Inputs are structural, matching shapes the app already has: a
// bundle header's ISO `createdAt` (sync/bundle.ts inspectBundle /
// DecryptedBundle), SyncState's epoch-ms `lastSyncAt` and a WebDAV
// Last-Modified string (sync/webdav.ts), and documents carrying
// epoch-ms createdAt/updatedAt (contract.ts VersoDocument /
// DocumentSummary). Nothing here reads a bundle, asks for a
// passphrase, or touches a secret: a backup record is only the
// metadata a coordinator already knows (when, where, how big, how
// many documents). Private documents count toward coverage — they
// ride inside the encrypted bundle as ciphertext — but their titles
// are never listed; only their count is reported.
//
// Descriptive means descriptive: no score, no streak, no
// "overdue/failed/at risk" framing. An old backup is stated as an
// age plus what changed since; the one suggestion line is factual
// ("a new backup would include the 4 documents changed since …")
// and is null when there is nothing useful to suggest.
//
// All normalization is defensive and total: corrupt records degrade
// field-by-field and never throw. The caller owns the clock — pass
// `now` in options for deterministic results; it only falls back to
// the real clock when omitted or invalid.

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

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** Clock-skew allowance: a backup stamped slightly ahead of `now`
 *  (another device's clock, a server's Last-Modified) still reads as
 *  "just now" rather than future-dated. Beyond this it is flagged. */
export const BACKUP_CLOCK_SKEW_TOLERANCE_MS = 5 * MINUTE_MS;

/* ------------------------------------------------------------------ */
/* Time parsing                                                        */
/* ------------------------------------------------------------------ */

/** A time as the app already stores it: epoch ms, an ISO 8601 string
 *  (bundle header), an HTTP date string (WebDAV Last-Modified), or a
 *  Date. Anything else is unknown, never guessed. */
export type BackupTimeInput = number | string | Date | null | undefined;

/**
 * Parse a backup/edit time to epoch ms, or null when it cannot be
 * read honestly. Epoch 0 and negative numbers are rejected (no real
 * backup predates 1970; 0 is the classic "unset" sentinel), as are
 * bare numeric strings ("123" is not a date). Strings must look like
 * a date — ISO-like, or containing a month name / GMT as HTTP dates
 * do — so a filename or label can never parse as a timestamp.
 */
export function parseBackupTime(value: BackupTimeInput): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) && value > 0 ? Math.round(value) : null;
  }
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isFinite(ms) && ms > 0 ? ms : null;
  }
  if (typeof value === "string") {
    const text = value.trim();
    if (text === "") return null;
    const looksLikeDate =
      /^\d{4}-\d{2}-\d{2}/.test(text) ||
      /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|gmt|utc)\b/i.test(text);
    if (!looksLikeDate) return null;
    const ms = Date.parse(text);
    return Number.isFinite(ms) && ms > 0 ? ms : null;
  }
  return null;
}

function resolveNow(now: BackupTimeInput): number {
  return parseBackupTime(now) ?? Date.now();
}

/* ------------------------------------------------------------------ */
/* Freshness bands + thresholds                                        */
/* ------------------------------------------------------------------ */

/**
 * How long ago the newest copy was made, in plain bands:
 * fresh (within a day), recent (within a week), aging (within a
 * month), stale (older), plus none (no known copy) and future
 * (stamped ahead of the clock beyond the skew tolerance).
 * A band describes age only — coverage is reported separately.
 */
export type BackupFreshnessBand =
  | "none"
  | "future"
  | "fresh"
  | "recent"
  | "aging"
  | "stale";

export const BACKUP_FRESHNESS_BANDS: readonly BackupFreshnessBand[] = [
  "none",
  "future",
  "fresh",
  "recent",
  "aging",
  "stale",
];

export const DEFAULT_BACKUP_FRESH_WITHIN_MS = DAY_MS;
export const DEFAULT_BACKUP_RECENT_WITHIN_MS = 7 * DAY_MS;
export const DEFAULT_BACKUP_AGING_WITHIN_MS = 30 * DAY_MS;

export interface BackupFreshnessThresholds {
  /** Age at or under this is "fresh". */
  freshWithinMs: number;
  /** Age at or under this (and over fresh) is "recent". */
  recentWithinMs: number;
  /** Age at or under this (and over recent) is "aging"; older is "stale". */
  agingWithinMs: number;
}

export interface BackupHealthOptions {
  /** Caller-owned clock (epoch ms / ISO / Date). Defaults to now. */
  now?: BackupTimeInput;
  freshWithinMs?: number;
  recentWithinMs?: number;
  agingWithinMs?: number;
  /** Cap on individually listed changed documents (default 5, 0–50).
   *  Counts are always complete; only the list is capped. */
  maxListedDocuments?: number;
}

/**
 * Resolve thresholds defensively: an invalid value (non-finite,
 * <= 0) falls back to its default, and the bands are forced
 * monotonic — a later band never ends before an earlier one, so a
 * caller who only widens "fresh" cannot create an empty "recent".
 */
export function resolveBackupThresholds(
  options: BackupHealthOptions = {},
): BackupFreshnessThresholds {
  const pick = (value: number | undefined, fallback: number): number =>
    typeof value === "number" && Number.isFinite(value) && value > 0
      ? Math.round(value)
      : fallback;
  const freshWithinMs = pick(options.freshWithinMs, DEFAULT_BACKUP_FRESH_WITHIN_MS);
  const recentWithinMs = Math.max(
    freshWithinMs,
    pick(options.recentWithinMs, DEFAULT_BACKUP_RECENT_WITHIN_MS),
  );
  const agingWithinMs = Math.max(
    recentWithinMs,
    pick(options.agingWithinMs, DEFAULT_BACKUP_AGING_WITHIN_MS),
  );
  return { freshWithinMs, recentWithinMs, agingWithinMs };
}

/**
 * Band for an age in ms (now − backup time). Boundaries are
 * inclusive: exactly at a threshold is still that band. A small
 * negative age inside the skew tolerance reads "fresh"; further
 * ahead is "future". Null/invalid age (no known backup) is "none".
 */
export function backupFreshnessBand(
  ageMs: number | null | undefined,
  thresholds: BackupFreshnessThresholds = resolveBackupThresholds(),
): BackupFreshnessBand {
  if (typeof ageMs !== "number" || !Number.isFinite(ageMs)) return "none";
  if (ageMs < -BACKUP_CLOCK_SKEW_TOLERANCE_MS) return "future";
  const age = Math.max(0, ageMs);
  if (age <= thresholds.freshWithinMs) return "fresh";
  if (age <= thresholds.recentWithinMs) return "recent";
  if (age <= thresholds.agingWithinMs) return "aging";
  return "stale";
}

const BAND_LABEL: Record<BackupFreshnessBand, string> = {
  none: "No backup yet",
  future: "Dated in the future",
  fresh: "Backed up within the last day",
  recent: "Backed up within the last week",
  aging: "Backed up within the last month",
  stale: "Last backup over a month ago",
};

/** Plain band label. With custom thresholds the words still say
 *  day/week/month, so prefer ageLabel in copy when thresholds are
 *  overridden; this label is for the default bands. */
export function backupFreshnessBandLabel(band: BackupFreshnessBand): string {
  return BAND_LABEL[band] ?? BAND_LABEL.none;
}

/* ------------------------------------------------------------------ */
/* Age / size formatting                                               */
/* ------------------------------------------------------------------ */

function durationParts(absMs: number): { amount: number; unit: string } {
  const minutes = absMs / MINUTE_MS;
  if (minutes < 60) {
    const amount = Math.max(1, Math.round(minutes));
    return { amount, unit: amount === 1 ? "minute" : "minutes" };
  }
  const hours = absMs / HOUR_MS;
  if (hours < 24) {
    const amount = Math.round(hours);
    return { amount, unit: amount === 1 ? "hour" : "hours" };
  }
  const days = absMs / DAY_MS;
  if (days < 14) {
    const amount = Math.round(days);
    return { amount, unit: amount === 1 ? "day" : "days" };
  }
  if (days < 60) {
    const amount = Math.round(days / 7);
    return { amount, unit: amount === 1 ? "week" : "weeks" };
  }
  if (days < 365) {
    const amount = Math.round(days / 30);
    return { amount, unit: amount === 1 ? "month" : "months" };
  }
  const years = Math.round((days / 365) * 10) / 10;
  const amount = Number.isInteger(years) ? years : years;
  return { amount, unit: amount === 1 ? "year" : "years" };
}

/** Plain duration: "5 minutes", "3 hours", "2 weeks", "1.5 years".
 *  Under a minute (or invalid/negative) is "under a minute". */
export function formatBackupDuration(durationMs: number): string {
  const ms = Math.max(0, finiteOr(durationMs, 0));
  if (ms < MINUTE_MS) return "under a minute";
  const { amount, unit } = durationParts(ms);
  return `${amount} ${unit}`;
}

/**
 * Writer-facing age: "just now", "5 minutes ago", "3 days ago",
 * "2 months ago"; a future stamp reads "in 2 hours". Null/invalid
 * (no known backup) is "never".
 */
export function formatBackupAge(ageMs: number | null | undefined): string {
  if (typeof ageMs !== "number" || !Number.isFinite(ageMs)) return "never";
  if (ageMs < -BACKUP_CLOCK_SKEW_TOLERANCE_MS) {
    return `in ${formatBackupDuration(-ageMs)}`;
  }
  if (ageMs < MINUTE_MS) return "just now";
  return `${formatBackupDuration(ageMs)} ago`;
}

/** Compact age for chips: "just now", "5m ago", "3h ago", "2d ago",
 *  "3w ago", "2mo ago", "1y ago"; future "in 2h"; unknown "never". */
export function formatBackupAgeShort(ageMs: number | null | undefined): string {
  if (typeof ageMs !== "number" || !Number.isFinite(ageMs)) return "never";
  const abs = Math.abs(ageMs);
  let core: string;
  if (abs < MINUTE_MS) return "just now";
  else if (abs < HOUR_MS) core = `${Math.round(abs / MINUTE_MS)}m`;
  else if (abs < DAY_MS) core = `${Math.round(abs / HOUR_MS)}h`;
  else if (abs < 14 * DAY_MS) core = `${Math.round(abs / DAY_MS)}d`;
  else if (abs < 60 * DAY_MS) core = `${Math.round(abs / (7 * DAY_MS))}w`;
  else if (abs < 365 * DAY_MS) core = `${Math.round(abs / (30 * DAY_MS))}mo`;
  else core = `${Math.round(abs / (365 * DAY_MS))}y`;
  return ageMs < -BACKUP_CLOCK_SKEW_TOLERANCE_MS ? `in ${core}` : `${core} ago`;
}

/** Backup file size: "812 B", "48 KB", "1.2 MB". Invalid is "unknown size". */
export function formatBackupSize(sizeBytes: number | null | undefined): string {
  if (typeof sizeBytes !== "number" || !Number.isFinite(sizeBytes) || sizeBytes < 0) {
    return "unknown size";
  }
  const bytes = Math.round(sizeBytes);
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"] as const;
  let value = bytes / 1024;
  let unit: string = units[0];
  for (let i = 1; i < units.length && value >= 1024; i += 1) {
    value /= 1024;
    unit = units[i];
  }
  const rounded = value >= 100 ? Math.round(value) : Math.round(value * 10) / 10;
  return `${rounded} ${unit}`;
}

/* ------------------------------------------------------------------ */
/* Backup records                                                      */
/* ------------------------------------------------------------------ */

/** Where a copy lives. "server" is the writer's own WebDAV server;
 *  "provider" is a cloud provider copy (Drive/Dropbox/…). */
export type BackupSourceKind = "file" | "server" | "provider" | "unknown";

export const BACKUP_SOURCE_KINDS: readonly BackupSourceKind[] = [
  "file",
  "server",
  "provider",
  "unknown",
];

const SOURCE_LABEL: Record<BackupSourceKind, string> = {
  file: "backup file",
  server: "your server",
  provider: "cloud copy",
  unknown: "backup copy",
};

export function backupSourceLabel(source: BackupSourceKind): string {
  return SOURCE_LABEL[source] ?? SOURCE_LABEL.unknown;
}

/** Normalize a free-form source string; synonyms the app already
 *  uses (webdav, export/share, drive/dropbox/cloud) fold onto the
 *  four kinds, anything unrecognized is honestly "unknown". */
export function normalizeBackupSource(value: unknown): BackupSourceKind {
  if (typeof value !== "string") return "unknown";
  const text = value.trim().toLowerCase();
  if (text === "") return "unknown";
  if (/(webdav|server|self.?host)/.test(text)) return "server";
  if (/(drive|dropbox|firebase|pocketbase|cloud|provider|google)/.test(text)) {
    return "provider";
  }
  if (/(file|export|share|download|local|device)/.test(text)) return "file";
  return "unknown";
}

/**
 * One known backup copy, as metadata only. Every field is optional
 * and structural: pass a bundle header ({ createdAt }), a sync
 * record ({ lastSyncAt }), or a coordinator's own log entry.
 * `documentIds`, when the caller recorded them, makes coverage
 * exact instead of timestamp-inferred. Never put a passphrase or
 * document content in here — this layer neither needs nor reads it.
 */
export interface BackupRecordInput {
  /** When the copy was made (bundle header ISO, epoch ms, Date). */
  createdAt?: BackupTimeInput;
  /** Aliases accepted for the same moment, first readable wins:
   *  createdAt, exportedAt, backedUpAt, lastBackupAt, lastSyncAt,
   *  lastModified (WebDAV header string). */
  exportedAt?: BackupTimeInput;
  backedUpAt?: BackupTimeInput;
  lastBackupAt?: BackupTimeInput;
  lastSyncAt?: BackupTimeInput;
  lastModified?: BackupTimeInput;
  source?: BackupSourceKind | string;
  /** Writer-facing place name, e.g. a filename or provider name. */
  label?: string;
  deviceLabel?: string;
  documentCount?: number;
  documentIds?: readonly string[];
  sizeBytes?: number;
  /** When this copy was last opened in a restore test, if tracked.
   *  Absent = unknown; explicit null = known never tested. */
  verifiedAt?: BackupTimeInput;
  restoreTestedAt?: BackupTimeInput;
}

export interface NormalizedBackupRecord {
  /** Epoch ms the copy was made; null when no readable time. */
  at: number | null;
  source: BackupSourceKind;
  label: string | null;
  deviceLabel: string | null;
  documentCount: number | null;
  documentIds: readonly string[] | null;
  sizeBytes: number | null;
  /** Epoch ms of last restore test; null = known never; undefined = unknown. */
  verifiedAt: number | null | undefined;
}

function cleanLabel(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

function cleanCount(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : null;
}

/** Defensive normalization of one record; never throws. A record
 *  with no readable time normalizes to `at: null` and is counted as
 *  unreadable by the summaries rather than silently dropped. */
export function normalizeBackupRecord(
  input: BackupRecordInput | null | undefined,
): NormalizedBackupRecord {
  const record = (input ?? {}) as BackupRecordInput;
  const at =
    parseBackupTime(record.createdAt) ??
    parseBackupTime(record.exportedAt) ??
    parseBackupTime(record.backedUpAt) ??
    parseBackupTime(record.lastBackupAt) ??
    parseBackupTime(record.lastSyncAt) ??
    parseBackupTime(record.lastModified);
  const ids = Array.isArray(record.documentIds)
    ? [...new Set(record.documentIds.filter((id) => typeof id === "string" && id !== ""))]
    : null;
  let verifiedAt: number | null | undefined;
  if (record.verifiedAt !== undefined || record.restoreTestedAt !== undefined) {
    verifiedAt =
      parseBackupTime(record.verifiedAt) ?? parseBackupTime(record.restoreTestedAt);
  }
  return {
    at,
    source: normalizeBackupSource(record.source),
    label: cleanLabel(record.label),
    deviceLabel: cleanLabel(record.deviceLabel),
    documentCount: cleanCount(record.documentCount) ?? (ids ? ids.length : null),
    documentIds: ids,
    sizeBytes:
      typeof record.sizeBytes === "number" &&
      Number.isFinite(record.sizeBytes) &&
      record.sizeBytes >= 0
        ? Math.round(record.sizeBytes)
        : null,
    verifiedAt,
  };
}

function normalizeRecords(
  backups: BackupRecordInput | readonly BackupRecordInput[] | null | undefined,
): NormalizedBackupRecord[] {
  if (backups === null || backups === undefined) return [];
  const list = Array.isArray(backups) ? backups : [backups];
  return list.map((record) => normalizeBackupRecord(record));
}

/* ------------------------------------------------------------------ */
/* Single-copy freshness                                               */
/* ------------------------------------------------------------------ */

export interface BackupFreshnessDescription {
  band: BackupFreshnessBand;
  bandLabel: string;
  /** Epoch ms the copy was made, or null when none/unreadable. */
  backupAt: number | null;
  /** now − backupAt; negative when future-dated; null when none. */
  ageMs: number | null;
  ageLabel: string;
  ageShortLabel: string;
  source: BackupSourceKind;
  sourceLabel: string;
  /** "Backed up 3 hours ago" / "No backup yet" / "Backup dated in the future". */
  headline: string;
  /** Chip form: "Backup · 3h ago" / "No backup". */
  shortLabel: string;
  /** When this copy stops counting as "fresh" (backupAt + threshold). */
  freshUntil: number | null;
  isFutureDated: boolean;
}

/** Freshness of one copy (or of nothing). For a whole library —
 *  coverage, history, places — use describeBackupHealth. */
export function describeBackupFreshness(
  backup: BackupRecordInput | null | undefined,
  options: BackupHealthOptions = {},
): BackupFreshnessDescription {
  const now = resolveNow(options.now);
  const thresholds = resolveBackupThresholds(options);
  const record = backup ? normalizeBackupRecord(backup) : null;
  const backupAt = record?.at ?? null;
  const ageMs = backupAt === null ? null : now - backupAt;
  const band = backupFreshnessBand(ageMs, thresholds);
  const ageLabel = formatBackupAge(ageMs);
  const headline =
    band === "none"
      ? "No backup yet"
      : band === "future"
        ? `Backup dated in the future (${ageLabel})`
        : `Backed up ${ageLabel}`;
  return {
    band,
    bandLabel: backupFreshnessBandLabel(band),
    backupAt,
    ageMs,
    ageLabel,
    ageShortLabel: formatBackupAgeShort(ageMs),
    source: record?.source ?? "unknown",
    sourceLabel: backupSourceLabel(record?.source ?? "unknown"),
    headline,
    shortLabel: band === "none" ? "No backup" : `Backup · ${formatBackupAgeShort(ageMs)}`,
    freshUntil: backupAt === null ? null : backupAt + thresholds.freshWithinMs,
    isFutureDated: band === "future",
  };
}

/* ------------------------------------------------------------------ */
/* History summary                                                     */
/* ------------------------------------------------------------------ */

export interface BackupCopyBySource {
  source: BackupSourceKind;
  sourceLabel: string;
  /** Known copies in this place. */
  count: number;
  latestAt: number;
  ageMs: number;
  ageLabel: string;
  band: BackupFreshnessBand;
}

export interface BackupHistorySummary {
  /** Records supplied, readable or not. */
  recordCount: number;
  /** Records with a readable time. */
  datedCount: number;
  /** Records whose time could not be read (counted, not hidden). */
  unreadableCount: number;
  /** Dated records stamped ahead of the clock beyond tolerance. */
  futureDatedCount: number;
  latestAt: number | null;
  oldestAt: number | null;
  /** oldest → latest, when at least two dated copies exist. */
  spanMs: number | null;
  /** Gaps between consecutive dated copies, oldest first. */
  gapsMs: readonly number[];
  medianGapMs: number | null;
  longestGapMs: number | null;
  shortestGapMs: number | null;
  /** "about every 3 days" from the median gap; null under two copies. */
  cadenceLabel: string | null;
  /** Newest copy per place, freshest place first. */
  copiesBySource: readonly BackupCopyBySource[];
  /** Distinct places holding a copy (unknown counts as one place). */
  placeCount: number;
  /** Places whose newest copy is still within the fresh threshold. */
  placesWithFreshCopy: number;
  /** "3 known backups in 2 places; newest 3 hours ago" style line. */
  label: string;
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? (sorted[mid] as number)
    : Math.round(((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2);
}

function summarizeHistory(
  records: readonly NormalizedBackupRecord[],
  now: number,
  thresholds: BackupFreshnessThresholds,
): BackupHistorySummary {
  const dated = records
    .filter((record): record is NormalizedBackupRecord & { at: number } => record.at !== null)
    .sort((a, b) => a.at - b.at);
  const times = dated.map((record) => record.at);
  const gaps: number[] = [];
  for (let i = 1; i < times.length; i += 1) {
    gaps.push((times[i] as number) - (times[i - 1] as number));
  }
  const medianGapMs = median(gaps);

  const bySource = new Map<BackupSourceKind, BackupCopyBySource>();
  for (const record of dated) {
    const existing = bySource.get(record.source);
    if (existing) {
      existing.count += 1;
      if (record.at > existing.latestAt) existing.latestAt = record.at;
    } else {
      bySource.set(record.source, {
        source: record.source,
        sourceLabel: backupSourceLabel(record.source),
        count: 1,
        latestAt: record.at,
        ageMs: 0,
        ageLabel: "",
        band: "none",
      });
    }
  }
  const copiesBySource = [...bySource.values()]
    .map((copy) => {
      const ageMs = now - copy.latestAt;
      return {
        ...copy,
        ageMs,
        ageLabel: formatBackupAge(ageMs),
        band: backupFreshnessBand(ageMs, thresholds),
      };
    })
    .sort((a, b) => b.latestAt - a.latestAt);

  const latestAt = times.length > 0 ? (times[times.length - 1] as number) : null;
  const oldestAt = times.length > 0 ? (times[0] as number) : null;
  const placeCount = copiesBySource.length;
  const label =
    dated.length === 0
      ? records.length === 0
        ? "No known backups"
        : `${plural(records.length, "backup record", "backup records")}, none with a readable date`
      : `${plural(dated.length, "known backup", "known backups")} in ${plural(placeCount, "place", "places")}; newest ${formatBackupAge(now - (latestAt as number))}`;

  return {
    recordCount: records.length,
    datedCount: dated.length,
    unreadableCount: records.length - dated.length,
    futureDatedCount: dated.filter(
      (record) => record.at - now > BACKUP_CLOCK_SKEW_TOLERANCE_MS,
    ).length,
    latestAt,
    oldestAt,
    spanMs:
      latestAt !== null && oldestAt !== null && dated.length >= 2
        ? latestAt - oldestAt
        : null,
    gapsMs: gaps,
    medianGapMs,
    longestGapMs: gaps.length > 0 ? Math.max(...gaps) : null,
    shortestGapMs: gaps.length > 0 ? Math.min(...gaps) : null,
    cadenceLabel:
      medianGapMs === null ? null : `about every ${formatBackupDuration(medianGapMs)}`,
    copiesBySource,
    placeCount,
    placesWithFreshCopy: copiesBySource.filter((copy) => copy.band === "fresh").length,
    label,
  };
}

/** History of every known copy: count, places, span, cadence. */
export function summarizeBackupHistory(
  backups: BackupRecordInput | readonly BackupRecordInput[] | null | undefined,
  options: BackupHealthOptions = {},
): BackupHistorySummary {
  return summarizeHistory(
    normalizeRecords(backups),
    resolveNow(options.now),
    resolveBackupThresholds(options),
  );
}

/* ------------------------------------------------------------------ */
/* Coverage against the current library                                */
/* ------------------------------------------------------------------ */

/** A current-library document, structurally: VersoDocument and
 *  DocumentSummary both fit. Private is read from metadata.private
 *  (contract.ts) or an explicit flag; either marks the title as
 *  never-to-list. */
export interface BackupLibraryDocumentInput {
  id?: string;
  title?: string;
  createdAt?: BackupTimeInput;
  updatedAt?: BackupTimeInput;
  wordCount?: number;
  isPrivate?: boolean;
  metadata?: { private?: boolean } | null;
}

export interface UnbackedDocument {
  id: string | null;
  /** Null for private documents (never listed) and untitled ones. */
  title: string | null;
  isPrivate: boolean;
  /** "new" = created after the backup; "edited" = existed, changed since. */
  change: "new" | "edited";
  updatedAt: number;
}

export interface BackupCoverage {
  /** How coverage was judged: recorded ids, edit timestamps, or
   *  not at all (no backup / no library supplied). */
  basis: "ids" | "timestamps" | "none";
  /** Documents in the current library; null when none was supplied. */
  libraryDocumentCount: number | null;
  /** Documents the newest backup is known to hold, when recorded. */
  backupDocumentCount: number | null;
  /** Current documents with no change since the newest backup. */
  coveredCount: number;
  /** Current documents created or edited after the newest backup
   *  (or every document, when there is no backup). */
  changedSinceCount: number;
  newSinceCount: number;
  editedSinceCount: number;
  /** Changed documents that are private (count only, never titles). */
  changedPrivateCount: number;
  /** Documents whose edit time could not be read, so coverage for
   *  them is honestly unknown rather than assumed either way. */
  unknownCount: number;
  /** Ids the backup holds that are no longer in the library
   *  (deleted since, or from another device); null without ids. */
  inBackupNotInLibraryCount: number | null;
  /** Words in changed documents, when word counts were supplied;
   *  null when none were. Partial when some counts are missing. */
  changedWordCount: number | null;
  changedWordCountPartial: boolean;
  /** Newest edit among changed documents; null when none changed. */
  newestChangeAt: number | null;
  /** Oldest edit not yet in a backup; null when none changed. */
  oldestChangeAt: number | null;
  /** Changed documents, newest first, capped by maxListedDocuments. */
  changedDocuments: readonly UnbackedDocument[];
  /** Changed documents beyond the cap ("…and 3 more"). */
  omittedChangedCount: number;
  /** True only when a backup exists and nothing is known changed
   *  or unknown: the current library is fully in that copy. */
  fullyCovered: boolean;
}

interface NormalizedDocument {
  id: string | null;
  title: string | null;
  isPrivate: boolean;
  createdAt: number | null;
  updatedAt: number | null;
  wordCount: number | null;
}

function normalizeDocument(input: BackupLibraryDocumentInput): NormalizedDocument {
  const doc = (input ?? {}) as BackupLibraryDocumentInput;
  const isPrivate = doc.isPrivate === true || doc.metadata?.private === true;
  return {
    id: typeof doc.id === "string" && doc.id !== "" ? doc.id : null,
    title: isPrivate ? null : cleanLabel(doc.title),
    isPrivate,
    createdAt: parseBackupTime(doc.createdAt),
    updatedAt: parseBackupTime(doc.updatedAt),
    wordCount: cleanCount(doc.wordCount),
  };
}

function describeCoverage(
  documents: readonly NormalizedDocument[] | null,
  latest: (NormalizedBackupRecord & { at: number }) | null,
  maxListed: number,
): BackupCoverage {
  const empty: BackupCoverage = {
    basis: "none",
    libraryDocumentCount: documents === null ? null : documents.length,
    backupDocumentCount: latest?.documentCount ?? null,
    coveredCount: 0,
    changedSinceCount: 0,
    newSinceCount: 0,
    editedSinceCount: 0,
    changedPrivateCount: 0,
    unknownCount: 0,
    inBackupNotInLibraryCount: null,
    changedWordCount: null,
    changedWordCountPartial: false,
    newestChangeAt: null,
    oldestChangeAt: null,
    changedDocuments: [],
    omittedChangedCount: 0,
    fullyCovered: false,
  };
  if (documents === null) return empty;

  const backupIds =
    latest?.documentIds && latest.documentIds.length > 0
      ? new Set(latest.documentIds)
      : null;
  const changed: UnbackedDocument[] = [];
  let coveredCount = 0;
  let unknownCount = 0;
  let changedWords = 0;
  let changedWordsKnown = 0;

  for (const doc of documents) {
    // With recorded ids, a document absent from the backup is new
    // since it regardless of timestamps; a present one is covered
    // unless edited after the copy was made. Without ids, time is
    // the only evidence. No backup at all: everything is unbacked.
    const absentFromBackup =
      latest !== null && backupIds !== null && (doc.id === null || !backupIds.has(doc.id));
    if (latest !== null && !absentFromBackup && doc.updatedAt === null) {
      unknownCount += 1;
      continue;
    }
    const editedAfterBackup =
      latest !== null && doc.updatedAt !== null && doc.updatedAt > latest.at;
    if (latest !== null && !absentFromBackup && !editedAfterBackup) {
      coveredCount += 1;
      continue;
    }
    const isNew =
      latest === null ||
      absentFromBackup ||
      (doc.createdAt !== null && doc.createdAt > latest.at);
    changed.push({
      id: doc.id,
      title: doc.title,
      isPrivate: doc.isPrivate,
      change: isNew ? "new" : "edited",
      // A changed document with no readable edit time (absent from
      // the backup by id) sorts by its creation time, else last.
      updatedAt: doc.updatedAt ?? doc.createdAt ?? 0,
    });
    if (doc.wordCount !== null) {
      changedWords += doc.wordCount;
      changedWordsKnown += 1;
    }
  }

  changed.sort((a, b) => b.updatedAt - a.updatedAt);
  const datedChanges = changed.filter((doc) => doc.updatedAt > 0);
  const libraryIds = new Set(
    documents.map((doc) => doc.id).filter((id): id is string => id !== null),
  );

  return {
    basis: latest === null ? "none" : backupIds !== null ? "ids" : "timestamps",
    libraryDocumentCount: documents.length,
    backupDocumentCount: latest?.documentCount ?? null,
    coveredCount,
    changedSinceCount: changed.length,
    newSinceCount: changed.filter((doc) => doc.change === "new").length,
    editedSinceCount: changed.filter((doc) => doc.change === "edited").length,
    changedPrivateCount: changed.filter((doc) => doc.isPrivate).length,
    unknownCount,
    inBackupNotInLibraryCount:
      backupIds === null
        ? null
        : [...backupIds].filter((id) => !libraryIds.has(id)).length,
    changedWordCount: changedWordsKnown > 0 ? changedWords : null,
    changedWordCountPartial:
      changedWordsKnown > 0 && changedWordsKnown < changed.length,
    newestChangeAt:
      datedChanges.length > 0 ? Math.max(...datedChanges.map((d) => d.updatedAt)) : null,
    oldestChangeAt:
      datedChanges.length > 0 ? Math.min(...datedChanges.map((d) => d.updatedAt)) : null,
    changedDocuments: changed.slice(0, maxListed),
    omittedChangedCount: Math.max(0, changed.length - maxListed),
    fullyCovered: latest !== null && changed.length === 0 && unknownCount === 0,
  };
}

/* ------------------------------------------------------------------ */
/* Restore-test verification                                           */
/* ------------------------------------------------------------------ */

export interface BackupVerification {
  /** unknown = caller does not track it; never = tracked, not done;
   *  tested = a restore test is on record. */
  state: "unknown" | "never" | "tested";
  lastTestedAt: number | null;
  ageMs: number | null;
  ageLabel: string;
  /** The recorded test predates the newest copy, so it says nothing
   *  about that copy opening. */
  predatesLatestBackup: boolean;
  label: string;
}

function describeVerification(
  records: readonly NormalizedBackupRecord[],
  latestAt: number | null,
  override: BackupTimeInput,
  now: number,
): BackupVerification {
  const testedTimes = records
    .map((record) => record.verifiedAt)
    .filter((at): at is number => typeof at === "number");
  const overrideAt = parseBackupTime(override);
  if (overrideAt !== null) testedTimes.push(overrideAt);
  const tracked =
    override !== undefined || records.some((record) => record.verifiedAt !== undefined);

  if (testedTimes.length === 0) {
    return {
      state: tracked ? "never" : "unknown",
      lastTestedAt: null,
      ageMs: null,
      ageLabel: "never",
      predatesLatestBackup: false,
      label: tracked
        ? "No restore test on record"
        : "Restore testing is not tracked here",
    };
  }
  const lastTestedAt = Math.max(...testedTimes);
  const ageMs = now - lastTestedAt;
  const predatesLatestBackup = latestAt !== null && lastTestedAt < latestAt;
  return {
    state: "tested",
    lastTestedAt,
    ageMs,
    ageLabel: formatBackupAge(ageMs),
    predatesLatestBackup,
    label: predatesLatestBackup
      ? `Restore last tested ${formatBackupAge(ageMs)}, before the newest backup`
      : `Restore last tested ${formatBackupAge(ageMs)}`,
  };
}

/* ------------------------------------------------------------------ */
/* Whole-picture description                                           */
/* ------------------------------------------------------------------ */

/**
 * The combined standing, freshness × coverage. Note "all-covered"
 * holds however old the copy is when nothing changed since — age
 * alone is never presented as a problem.
 */
export type BackupStanding =
  | "nothing-to-back-up"
  | "no-backup-yet"
  | "all-covered"
  | "recent-backup-with-changes"
  | "older-backup-with-changes"
  | "coverage-partly-unknown"
  | "freshness-only";

export interface BackupHealthInput {
  /** Every known copy, one copy, or none. */
  backups?: BackupRecordInput | readonly BackupRecordInput[] | null;
  /** Current library documents, when coverage should be judged.
   *  Omit for a freshness-only description. */
  documents?: readonly BackupLibraryDocumentInput[] | null;
  /** Convenience when no records are kept: the last backup moment.
   *  Used only when `backups` holds no dated record. */
  lastBackupAt?: BackupTimeInput;
  /** SyncState.lastSyncAt convenience, same rule; the synthesized
   *  copy is labelled as living on your server. */
  lastSyncAt?: BackupTimeInput;
  /** Last restore test across copies; null = known never tested,
   *  omitted = not tracked. Per-record verifiedAt also counts. */
  lastRestoreTestAt?: BackupTimeInput;
}

export interface BackupHealthDescription {
  standing: BackupStanding;
  /** One line a panel can render verbatim. */
  headline: string;
  /** Supporting sentences: coverage, places, verification, caveats. */
  detail: string;
  /** One factual next step, or null when none is useful. Never a nag. */
  suggestion: string | null;
  /** Chip form: "Backup · 3h ago" / "No backup" / "Backed up · covered". */
  shortLabel: string;
  /** Freshness of the newest dated copy (band "none" when none). */
  freshness: BackupFreshnessDescription;
  coverage: BackupCoverage;
  history: BackupHistorySummary;
  verification: BackupVerification;
  /** Caveats worth surfacing: future stamps, unreadable records,
   *  unknown edit times, a test that predates the newest copy. */
  notes: readonly string[];
  thresholds: BackupFreshnessThresholds;
  /** The clock this description was computed against. */
  now: number;
}

function changedPhrase(coverage: BackupCoverage): string {
  const total = coverage.changedSinceCount;
  const parts: string[] = [];
  if (coverage.newSinceCount > 0 && coverage.editedSinceCount > 0) {
    parts.push(
      `${plural(coverage.newSinceCount, "new document", "new documents")} and ${plural(coverage.editedSinceCount, "edited document", "edited documents")}`,
    );
  } else {
    parts.push(plural(total, "document", "documents"));
  }
  if (coverage.changedWordCount !== null && coverage.changedWordCount > 0) {
    parts.push(
      `${coverage.changedWordCountPartial ? "at least " : ""}${plural(coverage.changedWordCount, "word", "words")}`,
    );
  }
  return parts.join(", ");
}

/**
 * The whole picture: newest-copy freshness, coverage of the current
 * library, history across places, and restore-test state, combined
 * into a standing + headline/detail/suggestion a panel can render
 * verbatim. Pure and total — corrupt input degrades, never throws.
 */
export function describeBackupHealth(
  input: BackupHealthInput = {},
  options: BackupHealthOptions = {},
): BackupHealthDescription {
  const now = resolveNow(options.now);
  const thresholds = resolveBackupThresholds(options);
  const maxListed = Math.round(clamp(finiteOr(options.maxListedDocuments, 5), 0, 50));
  const safeInput = (input ?? {}) as BackupHealthInput;

  let records = normalizeRecords(safeInput.backups);
  if (!records.some((record) => record.at !== null)) {
    const lastBackupAt = parseBackupTime(safeInput.lastBackupAt);
    const lastSyncAt = parseBackupTime(safeInput.lastSyncAt);
    if (lastBackupAt !== null) {
      records = [...records, normalizeBackupRecord({ createdAt: lastBackupAt })];
    } else if (lastSyncAt !== null) {
      records = [
        ...records,
        normalizeBackupRecord({ lastSyncAt, source: "server" }),
      ];
    }
  }

  const dated = records
    .filter((record): record is NormalizedBackupRecord & { at: number } => record.at !== null)
    .sort((a, b) => a.at - b.at);
  const latest = dated.length > 0 ? (dated[dated.length - 1] as typeof dated[number]) : null;

  const freshness = describeBackupFreshness(
    latest
      ? { createdAt: latest.at, source: latest.source }
      : null,
    { now, ...thresholds },
  );
  const documents = Array.isArray(safeInput.documents)
    ? safeInput.documents.map((doc) => normalizeDocument(doc))
    : null;
  const coverage = describeCoverage(documents, latest, maxListed);
  const history = summarizeHistory(records, now, thresholds);
  const verification = describeVerification(
    records,
    latest?.at ?? null,
    safeInput.lastRestoreTestAt,
    now,
  );

  const notes: string[] = [];
  if (history.futureDatedCount > 0) {
    notes.push(
      `${plural(history.futureDatedCount, "backup is", "backups are")} dated in the future, which usually means a device clock is off.`,
    );
  }
  if (history.unreadableCount > 0) {
    notes.push(
      `${plural(history.unreadableCount, "backup record has", "backup records have")} no readable date and ${history.unreadableCount === 1 ? "is" : "are"} not counted above.`,
    );
  }
  if (coverage.unknownCount > 0) {
    notes.push(
      `${plural(coverage.unknownCount, "document has", "documents have")} no readable edit time, so whether ${coverage.unknownCount === 1 ? "it is" : "they are"} in the backup is unknown.`,
    );
  }
  if (verification.predatesLatestBackup) {
    notes.push("The last restore test was before the newest backup was made.");
  }
  if (
    coverage.inBackupNotInLibraryCount !== null &&
    coverage.inBackupNotInLibraryCount > 0
  ) {
    notes.push(
      `The newest backup also holds ${plural(coverage.inBackupNotInLibraryCount, "document", "documents")} not in the current library.`,
    );
  }

  const libraryCount = coverage.libraryDocumentCount;
  const hasLibrary = documents !== null;
  const emptyLibrary = hasLibrary && libraryCount === 0;
  const changed = coverage.changedSinceCount;

  let standing: BackupStanding;
  if (!hasLibrary) standing = "freshness-only";
  else if (emptyLibrary && latest === null) standing = "nothing-to-back-up";
  else if (latest === null) standing = "no-backup-yet";
  else if (changed > 0) {
    standing =
      freshness.band === "fresh" || freshness.band === "recent" || freshness.band === "future"
        ? "recent-backup-with-changes"
        : "older-backup-with-changes";
  } else if (coverage.unknownCount > 0) standing = "coverage-partly-unknown";
  else standing = "all-covered";

  let headline: string;
  switch (standing) {
    case "nothing-to-back-up":
      headline = "Nothing to back up yet";
      break;
    case "no-backup-yet":
      headline = "No backup yet";
      break;
    case "all-covered":
      headline = emptyLibrary
        ? `Backed up ${freshness.ageLabel} — the library is empty now`
        : `Backed up ${freshness.ageLabel} — everything current is covered`;
      break;
    case "recent-backup-with-changes":
    case "older-backup-with-changes":
      headline = `Backed up ${freshness.ageLabel} — ${plural(changed, "document", "documents")} changed since`;
      break;
    case "coverage-partly-unknown":
      headline = `Backed up ${freshness.ageLabel} — coverage partly unknown`;
      break;
    case "freshness-only":
    default:
      headline = freshness.headline;
      break;
  }

  const detailParts: string[] = [];
  if (standing === "nothing-to-back-up") {
    detailParts.push("The library is empty, so there is nothing a backup would hold yet.");
  } else if (standing === "no-backup-yet") {
    detailParts.push(
      `The library holds ${plural(libraryCount ?? 0, "document", "documents")} and no backup copy is known.`,
    );
  } else if (latest !== null) {
    const place =
      latest.label !== null
        ? ` (${latest.label})`
        : history.placeCount > 1
          ? `, the newest of ${plural(history.datedCount, "known backup", "known backups")} in ${plural(history.placeCount, "place", "places")}`
          : "";
    detailParts.push(`Newest copy: ${backupSourceLabel(latest.source)} made ${freshness.ageLabel}${place}.`);
    if (hasLibrary && !emptyLibrary) {
      if (changed > 0) {
        detailParts.push(
          `${changedPhrase(coverage)} changed since that copy${coverage.oldestChangeAt !== null ? `, the earliest ${formatBackupAge(now - coverage.oldestChangeAt)}` : ""}.`,
        );
      } else if (coverage.unknownCount === 0) {
        detailParts.push(
          freshness.band === "stale" || freshness.band === "aging"
            ? "Nothing has changed since, so the copy still holds the whole current library."
            : "Nothing has changed since that copy.",
        );
      }
    }
    if (history.cadenceLabel !== null) {
      detailParts.push(`Backups have been made ${history.cadenceLabel}.`);
    }
  }
  if (verification.state === "tested") {
    detailParts.push(`${verification.label}.`);
  } else if (verification.state === "never" && latest !== null) {
    detailParts.push("No restore test is on record for these copies.");
  }

  let suggestion: string | null = null;
  if (standing === "no-backup-yet") {
    suggestion = `Making a first encrypted backup would copy ${plural(libraryCount ?? 0, "document", "documents")} out of this device.`;
  } else if (changed > 0 && latest !== null) {
    suggestion = `A new backup would include the ${plural(changed, "document", "documents")} changed since ${freshness.ageLabel === "just now" ? "the last copy" : `the copy from ${freshness.ageLabel}`}.`;
  } else if (
    latest !== null &&
    history.placeCount === 1 &&
    (freshness.band === "aging" || freshness.band === "stale")
  ) {
    suggestion =
      "The library is covered; a second copy in another place would guard against losing the one file.";
  } else if (verification.state === "never" && latest !== null && !emptyLibrary) {
    suggestion =
      "Opening a backup once, as a restore test, confirms the passphrase and file work together.";
  }

  return {
    standing,
    headline,
    detail: detailParts.join(" "),
    suggestion,
    shortLabel:
      standing === "all-covered"
        ? "Backed up · covered"
        : standing === "nothing-to-back-up"
          ? "Nothing to back up"
          : freshness.shortLabel,
    freshness,
    coverage,
    history,
    verification,
    notes,
    thresholds,
    now,
  };
}
