// VersoPad wave17 lane8 — search health (foundation).
//
// Descriptive layer only. It answers, in writer-facing terms and
// with no UI, storage, timers, network, or bridge calls:
//
//   - "Can search actually find my current writing?"
//     describeSearchHealth / describeDocumentSearchability compare
//     the search index (globalSearch.ts) against the current
//     library on two separate axes, because they fail differently:
//     presence/currency (is the document in the index, and does the
//     indexed copy hold the latest edit?) and depth (were the words
//     inside indexed, or only the title/tags?). A document edited
//     after the index was built is "stale" — old words may still
//     match, new words cannot — while a title-only document is
//     present and current yet its body words will never match.
//     Neither is presented as the other.
//   - "What is deliberately not searchable?" Locked private
//     documents are excluded from the index by design
//     (globalSearch.ts), so they are reported as excluded, never as
//     a gap to fix and never with a suggestion to unlock. The one
//     alarming case is the opposite: an index entry that exists for
//     a document that is private and locked right now — that means
//     the index predates the lock and must be rebuilt without it.
//   - "What has searching looked like?" summarizeSearchHistory:
//     searches on record, how many found nothing, how many of those
//     had filters on (a filtered zero may be the filter, not the
//     library), how many hit the result limit (so the count shown
//     was a floor, not a total), phrase/filter use, repeats, and
//     how long searches took.
//
// Inputs are structural metadata a coordinator already has: the
// index object buildGlobalSearchIndex returns (its entries/stats
// fit as-is; only body lengths are read, never body text), or a
// logged snapshot of it ({ builtAt, stats, documentIds }), library
// documents (VersoDocument / DocumentSummary shapes), and search
// attempts a panel could log when a search settles.
//
// Privacy rules, applied throughout:
//   - Private documents count, but their titles are never listed —
//     locked or unlocked. Only their count is reported.
//   - Query text is never stored in, or echoed by, any result.
//     A query is reduced to its shape (term count, phrase or not,
//     filters) and, in memory only, a folded key so repeats can be
//     counted. Nothing returned contains what was typed.
//   - Document body text, if handed in, is measured for length
//     only and never retained or returned.
//
// Honesty rules:
//   - No index, or an index with no inventory, proves nothing about
//     individual documents: presence/currency is "unknown", never
//     assumed current and never called missing. Index stats alone
//     can still imply a shortfall in aggregate, and that is
//     reported as aggregate-only.
//   - An empty or punctuation-only query matches nothing by design
//     (globalSearch.ts); it is not a zero-result search and stays
//     out of the zero-result rate.
//   - A result count at the recorded limit is "at least that many",
//     not a total. Without a recorded limit, no cap is assumed.
//   - Terms past globalSearch's cap are ignored by search itself;
//     a query that had some is flagged, since its extra words did
//     not narrow anything.
//   - Opened-result and success rates are computed only over
//     records that explicitly recorded the outcome, so an assumed
//     log never invents a rate.
//
// Descriptive means descriptive: no score, no streak, no
// "overdue/failed/at risk" framing of the writer. The one
// suggestion line is factual ("rebuilding the index would include
// the 3 documents edited since it was built") and is null when
// there is nothing useful to suggest.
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
  parseBackupTime,
  type BackupTimeInput,
} from "./backupHealth";
import {
  GLOBAL_SEARCH_BODY_CHAR_CAP,
  GLOBAL_SEARCH_KINDS,
  GLOBAL_SEARCH_MAX_LIMIT,
  foldGlobalSearchText,
  parseGlobalSearchQuery,
  type GlobalSearchKind,
} from "./globalSearch";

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

function cleanId(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

function cleanCount(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : null;
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? (sorted[mid] as number)
    : Math.round(((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2);
}

/** Clock-skew allowance, shared with backupHealth: an index or
 *  search stamped slightly ahead of `now` still reads as "just
 *  now"; beyond this it is flagged as future-dated. */
export const SEARCH_CLOCK_SKEW_TOLERANCE_MS = BACKUP_CLOCK_SKEW_TOLERANCE_MS;

/* ------------------------------------------------------------------ */
/* Time / age formatting (shared with backupHealth)                    */
/* ------------------------------------------------------------------ */

/** A time as the app already stores it: epoch ms, an ISO 8601
 *  string, an HTTP date string, or a Date. */
export type SearchTimeInput = BackupTimeInput;

/** Parse an index/search/edit time to epoch ms, or null when it
 *  cannot be read honestly (epoch 0, bare numeric strings, and
 *  non-dates are rejected rather than guessed). */
export function parseSearchTime(value: SearchTimeInput): number | null {
  return parseBackupTime(value);
}

function resolveNow(now: SearchTimeInput): number {
  return parseSearchTime(now) ?? Date.now();
}

/** Writer-facing age: "just now", "3 hours ago", "in 2 hours" for a
 *  future stamp, "never" when unknown. */
export function formatSearchAge(ageMs: number | null | undefined): string {
  return formatBackupAge(ageMs);
}

/** Compact age for chips: "just now", "3h ago", "2d ago", "never". */
export function formatSearchAgeShort(ageMs: number | null | undefined): string {
  return formatBackupAgeShort(ageMs);
}

/** How long a search took: "under 1 ms", "42 ms", "1.2 seconds".
 *  Invalid is "unknown duration". */
export function formatSearchDuration(durationMs: number | null | undefined): string {
  if (
    typeof durationMs !== "number" ||
    !Number.isFinite(durationMs) ||
    durationMs < 0
  ) {
    return "unknown duration";
  }
  if (durationMs < 1) return "under 1 ms";
  if (durationMs < 1000) return `${Math.round(durationMs)} ms`;
  const seconds = Math.round((durationMs / 1000) * 10) / 10;
  return `${seconds} ${seconds === 1 ? "second" : "seconds"}`;
}

/* ------------------------------------------------------------------ */
/* Kinds                                                               */
/* ------------------------------------------------------------------ */

/** The kinds globalSearch indexes, plus "unknown" for records whose
 *  kind cannot be read. */
export type SearchHealthKind = GlobalSearchKind | "unknown";

export const SEARCH_HEALTH_KINDS: readonly SearchHealthKind[] = [
  ...GLOBAL_SEARCH_KINDS,
  "unknown",
];

const KIND_LABEL: Record<SearchHealthKind, string> = {
  document: "pieces",
  section: "sections",
  entity: "board entries",
  clip: "clips",
  inbox: "inbox ideas",
  unknown: "other entries",
};

export function searchKindLabel(kind: SearchHealthKind): string {
  return KIND_LABEL[kind] ?? KIND_LABEL.unknown;
}

/** Normalize a free-form kind string; the panel's own words
 *  ("pieces", "board entries", "ideas") fold onto the index kinds,
 *  anything unrecognized is honestly "unknown". */
export function normalizeSearchKind(value: unknown): SearchHealthKind {
  if (typeof value !== "string") return "unknown";
  const text = value.trim().toLowerCase();
  if (text === "") return "unknown";
  if ((GLOBAL_SEARCH_KINDS as readonly string[]).includes(text)) {
    return text as GlobalSearchKind;
  }
  if (/^(piece|pieces|doc|docs|document|documents)$/.test(text)) return "document";
  if (/^sections?$/.test(text)) return "section";
  if (/^(entity|entities|board( entries?)?|characters?|places?)$/.test(text)) {
    return "entity";
  }
  if (/^clips?$/.test(text)) return "clip";
  if (/^(inbox|ideas?|inbox ideas?)$/.test(text)) return "inbox";
  return "unknown";
}

function normalizeKindList(value: unknown): SearchHealthKind[] {
  if (!Array.isArray(value)) return [];
  const kinds = value.map((kind) => normalizeSearchKind(kind));
  // "unknown" entries in a filter list carry no information; a list
  // that was supplied but unreadable still counts as a filter the
  // caller meant to apply, so keep one unknown marker for that.
  const known = [...new Set(kinds.filter((kind) => kind !== "unknown"))];
  if (known.length > 0) return known;
  return kinds.length > 0 ? ["unknown"] : [];
}

function cleanStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [
    ...new Set(
      value
        .filter((item): item is string => typeof item === "string" && item.trim() !== "")
        .map((item) => item.trim()),
    ),
  ];
}

/* ------------------------------------------------------------------ */
/* Options                                                             */
/* ------------------------------------------------------------------ */

export interface SearchHealthOptions {
  /** Caller-owned clock (epoch ms / ISO / Date). Defaults to now. */
  now?: SearchTimeInput;
  /** Cap on individually listed documents (default 50, 0–500).
   *  Counts are always complete; only the lists are capped. */
  maxListedDocuments?: number;
  /** A search at or over this many ms counts as slow in the
   *  history (default 100 — noticeable while typing). */
  slowSearchMs?: number;
  /** Body characters indexed per item before truncation; defaults
   *  to globalSearch's cap. Override only if the index was built
   *  with a different cap. */
  bodyCharCap?: number;
}

export const DEFAULT_SLOW_SEARCH_MS = 100;

/** Resolve the slow-search threshold defensively. */
export function resolveSlowSearchMs(options: SearchHealthOptions = {}): number {
  const value = options.slowSearchMs;
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? Math.round(value)
    : DEFAULT_SLOW_SEARCH_MS;
}

/** Resolve the body cap defensively. */
export function resolveSearchBodyCharCap(
  options: SearchHealthOptions = {},
): number {
  const value = options.bodyCharCap;
  return typeof value === "number" && Number.isFinite(value) && value >= 1
    ? Math.floor(value)
    : GLOBAL_SEARCH_BODY_CHAR_CAP;
}

function resolveMaxListed(options: SearchHealthOptions): number {
  return Math.round(clamp(finiteOr(options.maxListedDocuments, 50), 0, 500));
}

/* ------------------------------------------------------------------ */
/* Index snapshot                                                      */
/* ------------------------------------------------------------------ */

/** Index stats, structurally GlobalSearchIndexStats. */
export interface SearchIndexStatsInput {
  documents?: number;
  sections?: number;
  entities?: number;
  clips?: number;
  inbox?: number;
  /** Private items kept out of the index (locked). Count only. */
  excludedPrivate?: number;
  /** Malformed/duplicate items skipped at build time. */
  skipped?: number;
}

/**
 * One indexed entry, as metadata only. A GlobalSearchIndex entry
 * fits as-is (its bodyText is measured, never read or retained);
 * a coordinator's logged snapshot can carry just the fields here.
 * `updatedAt` is the indexed version's edit stamp — the moment
 * currency is judged against, when recorded.
 */
export interface SearchIndexEntryInput {
  kind?: SearchHealthKind | string;
  id?: string;
  documentId?: string | null;
  /** Alias for documentId. */
  docId?: string | null;
  updatedAt?: SearchTimeInput;
  /** Aliases for the indexed version's edit stamp. */
  indexedUpdatedAt?: SearchTimeInput;
  versionUpdatedAt?: SearchTimeInput;
  isPrivate?: boolean;
  /** Body characters actually indexed for this entry. */
  bodyCharCount?: number;
  /** Alias for bodyCharCount. */
  bodyChars?: number;
  /** Whether any body text was indexed (false = title/tags only). */
  hasBody?: boolean;
  /** Alias for hasBody. */
  bodyLoaded?: boolean;
  /** Measured for length only; never retained or returned. */
  bodyText?: string | null;
}

/**
 * A search index, or a snapshot of one. Pass the object
 * buildGlobalSearchIndex returns (entries + stats fit as-is) plus
 * `builtAt` when known, or a logged summary: stats alone support
 * aggregate statements, `documentIds` or `entries` support
 * per-document ones.
 */
export interface SearchIndexSnapshotInput {
  /** When the index was built. Aliases: builtAt, indexedAt, createdAt. */
  builtAt?: SearchTimeInput;
  indexedAt?: SearchTimeInput;
  createdAt?: SearchTimeInput;
  stats?: SearchIndexStatsInput | null;
  entries?: readonly SearchIndexEntryInput[] | null;
  /** Ids of indexed documents, when entries were not kept. */
  documentIds?: readonly string[] | null;
}

export interface NormalizedSearchIndexEntry {
  kind: SearchHealthKind;
  id: string | null;
  documentId: string | null;
  /** Indexed version's edit stamp; null when not recorded. */
  versionUpdatedAt: number | null;
  isPrivate: boolean;
  /** Body characters indexed; null when not recorded. */
  bodyCharCount: number | null;
  /** Whether body text was indexed; null when not recorded. */
  hasBody: boolean | null;
}

export interface NormalizedSearchIndexStats {
  documents: number | null;
  sections: number | null;
  entities: number | null;
  clips: number | null;
  inbox: number | null;
  excludedPrivate: number | null;
  skipped: number | null;
}

/** How much the snapshot lets this layer claim:
 *  entries = per-entry inventory, ids = indexed document ids,
 *  stats = aggregate counts only, none = no usable index. */
export type SearchIndexBasis = "entries" | "ids" | "stats" | "none";

export interface NormalizedSearchIndex {
  basis: SearchIndexBasis;
  builtAt: number | null;
  stats: NormalizedSearchIndexStats | null;
  entries: readonly NormalizedSearchIndexEntry[];
  /** Indexed document ids (from entries or documentIds); null when
   *  the snapshot carries no inventory. */
  indexedDocumentIds: readonly string[] | null;
  /** Entries dropped as exact duplicates (same kind + id). */
  duplicateEntryCount: number;
  /** Entries with no usable id. */
  malformedEntryCount: number;
}

function normalizeIndexEntry(
  input: SearchIndexEntryInput | null | undefined,
): NormalizedSearchIndexEntry {
  const entry = (input ?? {}) as SearchIndexEntryInput;
  const bodyCharCount =
    cleanCount(entry.bodyCharCount) ??
    cleanCount(entry.bodyChars) ??
    (typeof entry.bodyText === "string" ? entry.bodyText.length : null);
  const hasBody =
    typeof entry.hasBody === "boolean"
      ? entry.hasBody
      : typeof entry.bodyLoaded === "boolean"
        ? entry.bodyLoaded
        : bodyCharCount !== null
          ? bodyCharCount > 0
          : null;
  const kind = normalizeSearchKind(entry.kind);
  const id = cleanId(entry.id);
  return {
    kind,
    id,
    // A document entry is its own owning document.
    documentId: cleanId(entry.documentId) ?? cleanId(entry.docId) ?? (kind === "document" ? id : null),
    versionUpdatedAt:
      parseSearchTime(entry.indexedUpdatedAt) ??
      parseSearchTime(entry.versionUpdatedAt) ??
      parseSearchTime(entry.updatedAt),
    isPrivate: entry.isPrivate === true,
    bodyCharCount,
    hasBody,
  };
}

function normalizeIndexStats(
  input: SearchIndexStatsInput | null | undefined,
): NormalizedSearchIndexStats | null {
  if (input === null || input === undefined || typeof input !== "object") {
    return null;
  }
  const stats: NormalizedSearchIndexStats = {
    documents: cleanCount(input.documents),
    sections: cleanCount(input.sections),
    entities: cleanCount(input.entities),
    clips: cleanCount(input.clips),
    inbox: cleanCount(input.inbox),
    excludedPrivate: cleanCount(input.excludedPrivate),
    skipped: cleanCount(input.skipped),
  };
  return Object.values(stats).some((value) => value !== null) ? stats : null;
}

/** Defensive normalization of an index snapshot; never throws. */
export function normalizeSearchIndex(
  input: SearchIndexSnapshotInput | null | undefined,
): NormalizedSearchIndex {
  const snapshot = (input ?? {}) as SearchIndexSnapshotInput;
  const builtAt =
    parseSearchTime(snapshot.builtAt) ??
    parseSearchTime(snapshot.indexedAt) ??
    parseSearchTime(snapshot.createdAt);
  const stats = normalizeIndexStats(snapshot.stats);

  const rawEntries = Array.isArray(snapshot.entries) ? snapshot.entries : null;
  const entries: NormalizedSearchIndexEntry[] = [];
  let duplicateEntryCount = 0;
  let malformedEntryCount = 0;
  if (rawEntries !== null) {
    const seen = new Set<string>();
    for (const raw of rawEntries) {
      const entry = normalizeIndexEntry(raw);
      if (entry.id === null) {
        malformedEntryCount += 1;
        continue;
      }
      // Section ids are only unique within their document
      // (globalSearch keys them the same way).
      const key =
        entry.kind === "section"
          ? `section:${entry.documentId ?? ""}:${entry.id}`
          : `${entry.kind}:${entry.id}`;
      if (seen.has(key)) {
        duplicateEntryCount += 1;
        continue;
      }
      seen.add(key);
      entries.push(entry);
    }
  }

  let indexedDocumentIds: string[] | null = null;
  if (rawEntries !== null) {
    indexedDocumentIds = [
      ...new Set(
        entries
          .filter((entry) => entry.kind === "document" && entry.id !== null)
          .map((entry) => entry.id as string),
      ),
    ];
  } else if (Array.isArray(snapshot.documentIds)) {
    indexedDocumentIds = [
      ...new Set(
        snapshot.documentIds
          .map((id) => cleanId(id))
          .filter((id): id is string => id !== null),
      ),
    ];
  }

  const basis: SearchIndexBasis =
    rawEntries !== null
      ? "entries"
      : indexedDocumentIds !== null
        ? "ids"
        : stats !== null || builtAt !== null
          ? "stats"
          : "none";

  return {
    basis,
    builtAt,
    stats,
    entries,
    indexedDocumentIds,
    duplicateEntryCount,
    malformedEntryCount,
  };
}

/* ------------------------------------------------------------------ */
/* Library documents                                                   */
/* ------------------------------------------------------------------ */

/**
 * A current-library document, structurally: VersoDocument,
 * DocumentSummary, and GlobalSearchDocumentInput all fit. Private
 * is read from metadata.private (contract.ts) or an explicit flag;
 * either marks the title as never-to-list. `unlocked` means the
 * writer has this private document open right now, so an index
 * built in that moment may legitimately hold it.
 */
export interface SearchLibraryDocumentInput {
  id?: string;
  title?: string;
  docType?: string;
  createdAt?: SearchTimeInput;
  updatedAt?: SearchTimeInput;
  wordCount?: number;
  /** Body characters the document currently holds, when known. */
  bodyCharCount?: number;
  /** Alias for bodyCharCount. */
  bodyChars?: number;
  /** Whether the body was loaded for indexing (false = a summary:
   *  title/tags/details only). */
  bodyLoaded?: boolean;
  /** Alias for bodyLoaded. */
  hasBody?: boolean;
  /** Measured for length only; never retained or returned. */
  bodyText?: string | null;
  /** Sections the document has; or pass `sections` and only its
   *  length is read. */
  sectionCount?: number;
  sections?: readonly unknown[] | null;
  isPrivate?: boolean;
  unlocked?: boolean;
  metadata?: { private?: boolean } | null;
}

interface NormalizedDocument {
  id: string | null;
  title: string | null;
  isPrivate: boolean;
  unlocked: boolean;
  docType: string | null;
  updatedAt: number | null;
  wordCount: number | null;
  bodyCharCount: number | null;
  bodyLoaded: boolean | null;
  sectionCount: number | null;
}

function normalizeDocument(input: SearchLibraryDocumentInput): NormalizedDocument {
  const doc = (input ?? {}) as SearchLibraryDocumentInput;
  const isPrivate = doc.isPrivate === true || doc.metadata?.private === true;
  const bodyCharCount =
    cleanCount(doc.bodyCharCount) ??
    cleanCount(doc.bodyChars) ??
    (typeof doc.bodyText === "string" ? doc.bodyText.length : null);
  return {
    id: cleanId(doc.id),
    title: isPrivate ? null : cleanLabel(doc.title),
    isPrivate,
    unlocked: doc.unlocked === true,
    docType: cleanLabel(doc.docType)?.toLowerCase() ?? null,
    updatedAt: parseSearchTime(doc.updatedAt),
    wordCount: cleanCount(doc.wordCount),
    bodyCharCount,
    bodyLoaded:
      typeof doc.bodyLoaded === "boolean"
        ? doc.bodyLoaded
        : typeof doc.hasBody === "boolean"
          ? doc.hasBody
          : typeof doc.bodyText === "string"
            ? true
            : doc.bodyText === null
              ? false
              : null,
    sectionCount:
      cleanCount(doc.sectionCount) ??
      (Array.isArray(doc.sections) ? doc.sections.length : null),
  };
}

/* ------------------------------------------------------------------ */
/* Per-document searchability                                          */
/* ------------------------------------------------------------------ */

/**
 * Presence/currency of one document in the index:
 * - current:             indexed, and the indexed copy holds the
 *                        latest edit.
 * - stale:               indexed, but edited since — new words
 *                        cannot match, removed words still may.
 * - not-indexed:         the index inventory is known and this
 *                        document is not in it.
 * - locked-private:      private and locked; excluded by design.
 * - locked-but-indexed:  private and locked, yet an entry exists —
 *                        the index predates the lock.
 * - unknown:             no inventory, or no timestamps to judge
 *                        currency from. Never assumed either way.
 */
export type DocumentSearchState =
  | "current"
  | "stale"
  | "not-indexed"
  | "locked-private"
  | "locked-but-indexed"
  | "unknown";

/**
 * How much of the document search can see:
 * - full-body:    body indexed and known to fit under the cap.
 * - body-indexed: body indexed; whether it was truncated is not
 *                 recorded.
 * - title-only:   title/tags/details only; body words cannot match.
 * - truncated:    body indexed up to the cap; the rest cannot match.
 * - at-cap:       indexed body sits exactly at the cap, so it may
 *                 have been truncated — not recorded either way.
 * - unknown:      depth was not recorded.
 * - none:         not in the index at all.
 */
export type DocumentSearchDepth =
  | "full-body"
  | "body-indexed"
  | "title-only"
  | "truncated"
  | "at-cap"
  | "unknown"
  | "none";

export interface DocumentSearchAssessment {
  id: string | null;
  /** Null for private documents (never listed) and untitled ones. */
  title: string | null;
  isPrivate: boolean;
  isUnlockedPrivate: boolean;
  docType: string | null;
  /** True only when a word count of 0 was supplied. */
  isEmpty: boolean;
  wordCount: number | null;
  updatedAt: number | null;
  state: DocumentSearchState;
  depth: DocumentSearchDepth;
  /** True/false when the inventory is known; null when it is not. */
  isIndexed: boolean | null;
  /** How currency was judged: the entry's version stamp, the index
   *  build moment, or not at all. */
  currencyBasis: "version-stamp" | "index-built" | "none";
  /** Edit stamp of the indexed copy, when known. */
  indexedVersionAt: number | null;
  /** How far the document has moved past its indexed copy
   *  (updatedAt − indexedVersionAt); null unless stale. */
  editLagMs: number | null;
  /** Body characters in the index for this document, when recorded. */
  indexedBodyCharCount: number | null;
  /** Sections in the index for this document; null when the
   *  inventory does not say. */
  indexedSectionCount: number | null;
  sectionCount: number | null;
  /** Sections the document has that the index does not, when both
   *  counts are known. */
  missingSectionCount: number | null;
  /** Chip form: "Searchable · current", "Search index behind", … */
  shortLabel: string;
  /** "Indexed and current, words inside included" style line. */
  label: string;
}

interface IndexContext {
  index: NormalizedSearchIndex;
  documentEntryById: Map<string, NormalizedSearchIndexEntry>;
  sectionCountByDocumentId: Map<string, number>;
  bodyCharCap: number;
  now: number;
}

function buildIndexContext(
  index: NormalizedSearchIndex,
  bodyCharCap: number,
  now: number,
): IndexContext {
  const documentEntryById = new Map<string, NormalizedSearchIndexEntry>();
  const sectionCountByDocumentId = new Map<string, number>();
  for (const entry of index.entries) {
    if (entry.kind === "document" && entry.id !== null) {
      documentEntryById.set(entry.id, entry);
    }
    if (entry.kind === "section" && entry.documentId !== null) {
      sectionCountByDocumentId.set(
        entry.documentId,
        (sectionCountByDocumentId.get(entry.documentId) ?? 0) + 1,
      );
    }
  }
  return { index, documentEntryById, sectionCountByDocumentId, bodyCharCap, now };
}

function assessDepth(
  doc: NormalizedDocument,
  entry: NormalizedSearchIndexEntry | null,
  isIndexed: boolean | null,
  bodyCharCap: number,
): DocumentSearchDepth {
  if (isIndexed === false) return "none";
  const hasWords = doc.wordCount === null ? null : doc.wordCount > 0;

  // Entry-level evidence first: it describes what search holds.
  if (entry !== null) {
    if (entry.bodyCharCount !== null) {
      if (entry.bodyCharCount === 0) {
        return hasWords === false ? "full-body" : hasWords ? "title-only" : "unknown";
      }
      if (entry.bodyCharCount >= bodyCharCap) {
        return doc.bodyCharCount !== null && doc.bodyCharCount > bodyCharCap
          ? "truncated"
          : "at-cap";
      }
      return "full-body";
    }
    if (entry.hasBody === false) return hasWords === false ? "full-body" : "title-only";
    if (entry.hasBody === true) {
      return doc.bodyCharCount !== null && doc.bodyCharCount > bodyCharCap
        ? "truncated"
        : "body-indexed";
    }
  }

  // Document-level evidence: what the caller handed the indexer.
  // A summary (body not loaded) can only ever index title/tags; a
  // loaded body over the cap truncates at build time by design.
  if (doc.bodyLoaded === false) return hasWords === false ? "full-body" : "title-only";
  if (doc.bodyCharCount !== null && doc.bodyCharCount > bodyCharCap) {
    return doc.bodyLoaded === true ? "truncated" : "unknown";
  }
  if (doc.bodyLoaded === true) {
    return doc.bodyCharCount !== null ? "full-body" : "body-indexed";
  }
  return "unknown";
}

const DEPTH_LABEL: Record<DocumentSearchDepth, string> = {
  "full-body": "words inside included",
  "body-indexed": "words inside included",
  "title-only": "title and details only — words inside are not searched",
  truncated: "words inside included up to the indexing limit; the rest is not searched",
  "at-cap": "words inside included up to the indexing limit, possibly cut off there",
  unknown: "how much of it is searched is not recorded",
  none: "not in the search index",
};

function assessDocument(
  doc: NormalizedDocument,
  context: IndexContext,
): DocumentSearchAssessment {
  const { index, bodyCharCap } = context;
  const entry = doc.id === null ? null : (context.documentEntryById.get(doc.id) ?? null);
  const inventoryKnown = index.indexedDocumentIds !== null;
  const isIndexed =
    doc.id === null || !inventoryKnown
      ? null
      : (index.indexedDocumentIds as readonly string[]).includes(doc.id);
  const lockedPrivate = doc.isPrivate && !doc.unlocked;

  const indexedVersionAt =
    entry?.versionUpdatedAt ?? (isIndexed === true ? index.builtAt : null);
  const currencyBasis: DocumentSearchAssessment["currencyBasis"] =
    entry?.versionUpdatedAt !== null && entry?.versionUpdatedAt !== undefined
      ? "version-stamp"
      : isIndexed === true && index.builtAt !== null
        ? "index-built"
        : "none";

  let state: DocumentSearchState;
  if (lockedPrivate) {
    state = isIndexed === true ? "locked-but-indexed" : "locked-private";
  } else if (isIndexed === false) {
    state = "not-indexed";
  } else if (isIndexed === null) {
    state = "unknown";
  } else if (doc.updatedAt === null || indexedVersionAt === null) {
    state = "unknown";
  } else {
    state = doc.updatedAt > indexedVersionAt ? "stale" : "current";
  }

  const depth = lockedPrivate && isIndexed !== true
    ? "none"
    : assessDepth(doc, entry, isIndexed, bodyCharCap);
  const indexedSectionCount =
    index.basis === "entries" && doc.id !== null
      ? (context.sectionCountByDocumentId.get(doc.id) ?? 0)
      : null;

  let shortLabel: string;
  let label: string;
  switch (state) {
    case "current":
      shortLabel =
        depth === "title-only" ? "Searchable · title only" : "Searchable · current";
      label = `Indexed and current, ${DEPTH_LABEL[depth]}`;
      break;
    case "stale":
      shortLabel = "Search index behind";
      label = `Indexed, but edited since — new words cannot be found yet (${DEPTH_LABEL[depth]})`;
      break;
    case "not-indexed":
      shortLabel = "Not searchable";
      label = "Not in the search index";
      break;
    case "locked-private":
      shortLabel = "Private · not searched";
      label = "Private and locked, so search leaves it out on purpose";
      break;
    case "locked-but-indexed":
      shortLabel = "Private · still indexed";
      label =
        "Private and locked, but the index still holds an entry from before the lock";
      break;
    case "unknown":
    default:
      shortLabel = "Searchability unknown";
      label =
        isIndexed === true
          ? "Indexed, but whether it holds the latest edit is not recorded"
          : "Whether search holds this document is not recorded";
      break;
  }

  return {
    id: doc.id,
    title: doc.title,
    isPrivate: doc.isPrivate,
    isUnlockedPrivate: doc.isPrivate && doc.unlocked,
    docType: doc.docType,
    isEmpty: doc.wordCount === 0,
    wordCount: doc.wordCount,
    updatedAt: doc.updatedAt,
    state,
    depth,
    isIndexed,
    currencyBasis,
    indexedVersionAt,
    editLagMs:
      state === "stale" && doc.updatedAt !== null && indexedVersionAt !== null
        ? doc.updatedAt - indexedVersionAt
        : null,
    indexedBodyCharCount: entry?.bodyCharCount ?? null,
    indexedSectionCount,
    sectionCount: doc.sectionCount,
    missingSectionCount:
      indexedSectionCount !== null && doc.sectionCount !== null
        ? Math.max(0, doc.sectionCount - indexedSectionCount)
        : null,
    shortLabel,
    label,
  };
}

export interface DocumentSearchDescription extends DocumentSearchAssessment {
  headline: string;
  detail: string;
  /** One factual next step, or null. Never a nag, and never a
   *  suggestion to unlock a private document. */
  suggestion: string | null;
  indexBasis: SearchIndexBasis;
  indexBuiltAt: number | null;
  indexAgeLabel: string;
  now: number;
}

/** Searchability of one document against an index snapshot, with
 *  copy a panel can render verbatim. */
export function describeDocumentSearchability(
  document: SearchLibraryDocumentInput,
  indexInput?: SearchIndexSnapshotInput | null,
  options: SearchHealthOptions = {},
): DocumentSearchDescription {
  const now = resolveNow(options.now);
  const index = normalizeSearchIndex(indexInput);
  const context = buildIndexContext(index, resolveSearchBodyCharCap(options), now);
  const assessment = assessDocument(normalizeDocument(document ?? {}), context);
  const name = assessment.title ?? "This document";

  let headline: string;
  let detail: string;
  let suggestion: string | null = null;
  switch (assessment.state) {
    case "current":
      headline = `${name} is searchable and current`;
      detail =
        assessment.depth === "title-only"
          ? "Search holds its title and details, but the words inside were not loaded for indexing, so they cannot match."
          : assessment.depth === "truncated" || assessment.depth === "at-cap"
            ? `The indexed copy holds the latest edit, ${DEPTH_LABEL[assessment.depth]}.`
            : "The indexed copy holds the latest edit, words inside included.";
      if (assessment.depth === "title-only") {
        suggestion =
          "Indexing with the document body loaded would make the words inside searchable, not just the title.";
      }
      break;
    case "stale":
      headline = `${name} has edits search cannot find yet`;
      detail = `It was edited ${assessment.editLagMs === null ? "after" : `${formatBackupDuration(assessment.editLagMs)} after`} the indexed copy, so new words will not match and removed words still may.`;
      suggestion = "Rebuilding the search index would bring its indexed copy up to date.";
      break;
    case "not-indexed":
      headline = `${name} is not in the search index`;
      detail = "Searching will not find it until the index is rebuilt with it included.";
      suggestion = "Rebuilding the search index would include it.";
      break;
    case "locked-private":
      headline = `${name} is private and locked`;
      detail =
        "Search leaves locked private documents out entirely — title, words, and tags — until the writer unlocks them.";
      break;
    case "locked-but-indexed":
      headline = `${name} is locked, but search still holds it`;
      detail =
        "The index was built before the lock, so its entry can still match and show snippets. Rebuilding the index now would leave it out.";
      suggestion =
        "Rebuilding the search index would remove this locked document from search.";
      break;
    case "unknown":
    default:
      headline = `${name}: searchability is unknown`;
      detail =
        index.basis === "none"
          ? "No search index snapshot was supplied, so nothing can be claimed about what search holds."
          : "The index snapshot does not record enough to judge this document either way.";
      break;
  }

  return {
    ...assessment,
    headline,
    detail,
    suggestion,
    indexBasis: index.basis,
    indexBuiltAt: index.builtAt,
    indexAgeLabel: formatSearchAge(index.builtAt === null ? null : now - index.builtAt),
    now,
  };
}

/* ------------------------------------------------------------------ */
/* Index summary + library coverage                                    */
/* ------------------------------------------------------------------ */

export interface SearchIndexKindCount {
  kind: SearchHealthKind;
  label: string;
  /** Entries of this kind, from the inventory when known, else
   *  from the build stats. */
  count: number;
  /** Where the count came from. */
  basis: "entries" | "stats";
}

export interface SearchIndexSummary {
  basis: SearchIndexBasis;
  builtAt: number | null;
  ageMs: number | null;
  ageLabel: string;
  ageShortLabel: string;
  isFutureDated: boolean;
  /** Entries in the inventory; null when no inventory was supplied. */
  entryCount: number | null;
  /** Indexed documents: inventory count, else the stats count. */
  indexedDocumentCount: number | null;
  byKind: readonly SearchIndexKindCount[];
  /** Locked private items kept out at build time (stats), when
   *  recorded. Excluded on purpose — not a gap. */
  excludedPrivateCount: number | null;
  /** Malformed/duplicate items skipped at build time (stats). */
  skippedCount: number | null;
  duplicateEntryCount: number;
  malformedEntryCount: number;
  /** Stats that disagree with the entry inventory, by kind. A
   *  snapshot whose stats and entries disagree was not taken from
   *  one build, so neither side is trusted over the other. */
  statsMismatchKinds: readonly SearchHealthKind[];
  /** "Index built 3 hours ago · 42 pieces, 118 sections" style line. */
  label: string;
}

function summarizeIndex(
  index: NormalizedSearchIndex,
  now: number,
): SearchIndexSummary {
  const entryCounts = new Map<SearchHealthKind, number>();
  for (const entry of index.entries) {
    entryCounts.set(entry.kind, (entryCounts.get(entry.kind) ?? 0) + 1);
  }
  const statsCount = (kind: GlobalSearchKind): number | null =>
    index.stats === null ? null : index.stats[kind === "document" ? "documents" : kind === "section" ? "sections" : kind === "entity" ? "entities" : kind === "clip" ? "clips" : "inbox"];

  const byKind: SearchIndexKindCount[] = [];
  const statsMismatchKinds: SearchHealthKind[] = [];
  for (const kind of GLOBAL_SEARCH_KINDS) {
    const fromEntries = index.basis === "entries" ? (entryCounts.get(kind) ?? 0) : null;
    const fromStats = statsCount(kind);
    if (fromEntries !== null && fromStats !== null && fromEntries !== fromStats) {
      statsMismatchKinds.push(kind);
    }
    const count = fromEntries ?? fromStats;
    if (count !== null && count > 0) {
      byKind.push({
        kind,
        label: searchKindLabel(kind),
        count,
        basis: fromEntries !== null ? "entries" : "stats",
      });
    }
  }
  if (index.basis === "entries" && (entryCounts.get("unknown") ?? 0) > 0) {
    byKind.push({
      kind: "unknown",
      label: searchKindLabel("unknown"),
      count: entryCounts.get("unknown") as number,
      basis: "entries",
    });
  }

  const ageMs = index.builtAt === null ? null : now - index.builtAt;
  const indexedDocumentCount =
    index.indexedDocumentIds !== null
      ? index.indexedDocumentIds.length
      : (index.stats?.documents ?? null);
  const singularLabel: Record<SearchHealthKind, string> = {
    document: "piece",
    section: "section",
    entity: "board entry",
    clip: "clip",
    inbox: "inbox idea",
    unknown: "other entry",
  };
  const kindPhrase = byKind
    .map(
      (entry) =>
        `${formatCount(entry.count)} ${entry.count === 1 ? singularLabel[entry.kind] : entry.label}`,
    )
    .join(", ");
  const label =
    index.basis === "none"
      ? "No search index on record"
      : `${index.builtAt === null ? "Search index, build time not recorded" : `Index built ${formatSearchAge(ageMs)}`}${kindPhrase ? ` · ${kindPhrase}` : ""}`;

  return {
    basis: index.basis,
    builtAt: index.builtAt,
    ageMs,
    ageLabel: formatSearchAge(ageMs),
    ageShortLabel: formatSearchAgeShort(ageMs),
    isFutureDated: ageMs !== null && ageMs < -SEARCH_CLOCK_SKEW_TOLERANCE_MS,
    entryCount: index.basis === "entries" ? index.entries.length : null,
    indexedDocumentCount,
    byKind,
    excludedPrivateCount: index.stats?.excludedPrivate ?? null,
    skippedCount: index.stats?.skipped ?? null,
    duplicateEntryCount: index.duplicateEntryCount,
    malformedEntryCount: index.malformedEntryCount,
    statsMismatchKinds,
    label,
  };
}

/** Summary of an index snapshot on its own: age, size, kinds, and
 *  what was kept out or skipped when it was built. */
export function summarizeSearchIndex(
  indexInput: SearchIndexSnapshotInput | null | undefined,
  options: SearchHealthOptions = {},
): SearchIndexSummary {
  return summarizeIndex(normalizeSearchIndex(indexInput), resolveNow(options.now));
}

export interface SearchCoverage {
  /** Documents in the current library; null when none was supplied. */
  libraryDocumentCount: number | null;
  /** Library entries dropped as duplicate ids (latest edit kept). */
  duplicateDocumentCount: number;
  /** Documents search is expected to hold: everything except
   *  locked private documents. */
  expectedCount: number;
  currentCount: number;
  staleCount: number;
  notIndexedCount: number;
  unknownCount: number;
  /** Private and locked, excluded by design — not a gap. */
  lockedPrivateCount: number;
  /** Private and locked, yet still in the index. */
  lockedButIndexedCount: number;
  /** Private documents the writer has unlocked right now. */
  unlockedPrivateCount: number;
  privateCount: number;
  /** Depth among indexed documents. */
  fullBodyCount: number;
  bodyIndexedCount: number;
  titleOnlyCount: number;
  truncatedCount: number;
  atCapCount: number;
  depthUnknownCount: number;
  /** Sections documents have that the index does not, when both
   *  sides are recorded. */
  missingSectionCount: number;
  /** Words in stale/not-indexed documents, when counts were
   *  supplied; null when none were. Partial when some are missing. */
  gapWordCount: number | null;
  gapWordCountPartial: boolean;
  /** Newest edit among stale/not-indexed documents. */
  newestGapEditAt: number | null;
  /** Oldest edit search cannot find yet (stale/not-indexed). */
  oldestGapEditAt: number | null;
  /** Index entries naming documents outside the library (deleted
   *  since, or from another device); null without an inventory. */
  orphanEntryCount: number | null;
  /** Aggregate shortfall implied by build stats alone (expected
   *  documents minus stats.documents), when no inventory was
   *  supplied. Zero when an inventory settles it per document. */
  statsImpliedMissingCount: number;
  /** Assessments in library order, capped by maxListedDocuments. */
  documents: readonly DocumentSearchAssessment[];
  omittedDocumentCount: number;
  /** Documents needing attention — locked-but-indexed first, then
   *  stale/not-indexed, then depth-limited — capped the same way.
   *  Private titles are null. */
  attentionDocuments: readonly DocumentSearchAssessment[];
  omittedAttentionCount: number;
  /** True only when every expected document is known current. */
  fullyCurrent: boolean;
}

function describeCoverage(
  documents: readonly NormalizedDocument[] | null,
  duplicateDocumentCount: number,
  context: IndexContext,
  maxListed: number,
): SearchCoverage {
  const empty: SearchCoverage = {
    libraryDocumentCount: documents === null ? null : documents.length,
    duplicateDocumentCount,
    expectedCount: 0,
    currentCount: 0,
    staleCount: 0,
    notIndexedCount: 0,
    unknownCount: 0,
    lockedPrivateCount: 0,
    lockedButIndexedCount: 0,
    unlockedPrivateCount: 0,
    privateCount: 0,
    fullBodyCount: 0,
    bodyIndexedCount: 0,
    titleOnlyCount: 0,
    truncatedCount: 0,
    atCapCount: 0,
    depthUnknownCount: 0,
    missingSectionCount: 0,
    gapWordCount: null,
    gapWordCountPartial: false,
    newestGapEditAt: null,
    oldestGapEditAt: null,
    orphanEntryCount: null,
    statsImpliedMissingCount: 0,
    documents: [],
    omittedDocumentCount: 0,
    attentionDocuments: [],
    omittedAttentionCount: 0,
    fullyCurrent: false,
  };
  if (documents === null) return empty;

  const assessments = documents.map((doc) => assessDocument(doc, context));
  const byState = (state: DocumentSearchState): DocumentSearchAssessment[] =>
    assessments.filter((assessment) => assessment.state === state);
  const gaps = assessments.filter(
    (assessment) =>
      assessment.state === "stale" || assessment.state === "not-indexed",
  );
  const gapWordsKnown = gaps.filter((assessment) => assessment.wordCount !== null);
  const gapEditTimes = gaps
    .map((assessment) => assessment.updatedAt)
    .filter((at): at is number => at !== null);
  const indexed = assessments.filter((assessment) => assessment.isIndexed === true);
  const byDepth = (depth: DocumentSearchDepth): number =>
    indexed.filter((assessment) => assessment.depth === depth).length;

  const libraryIds = new Set(
    documents.map((doc) => doc.id).filter((id): id is string => id !== null),
  );
  const orphanEntryCount =
    context.index.basis === "entries"
      ? context.index.entries.filter(
          (entry) =>
            entry.documentId !== null && !libraryIds.has(entry.documentId),
        ).length
      : context.index.indexedDocumentIds !== null
        ? context.index.indexedDocumentIds.filter((id) => !libraryIds.has(id)).length
        : null;

  const lockedPrivateCount = byState("locked-private").length;
  const lockedButIndexedCount = byState("locked-but-indexed").length;
  const expectedCount =
    documents.length - lockedPrivateCount - lockedButIndexedCount;
  const statsDocuments = context.index.stats?.documents ?? null;
  const statsImpliedMissingCount =
    context.index.indexedDocumentIds === null && statsDocuments !== null
      ? Math.max(0, expectedCount - statsDocuments)
      : 0;

  const attentionRank = (assessment: DocumentSearchAssessment): number => {
    if (assessment.state === "locked-but-indexed") return 0;
    if (assessment.state === "stale" || assessment.state === "not-indexed") return 1;
    if (
      assessment.state === "current" &&
      (assessment.depth === "title-only" || assessment.depth === "truncated")
    ) {
      return 2;
    }
    return 3;
  };
  const attention = assessments
    .filter((assessment) => attentionRank(assessment) < 3)
    .sort(
      (a, b) =>
        attentionRank(a) - attentionRank(b) ||
        (b.updatedAt ?? 0) - (a.updatedAt ?? 0),
    );

  return {
    libraryDocumentCount: documents.length,
    duplicateDocumentCount,
    expectedCount,
    currentCount: byState("current").length,
    staleCount: byState("stale").length,
    notIndexedCount: byState("not-indexed").length,
    unknownCount: byState("unknown").length,
    lockedPrivateCount,
    lockedButIndexedCount,
    unlockedPrivateCount: assessments.filter((a) => a.isUnlockedPrivate).length,
    privateCount: assessments.filter((a) => a.isPrivate).length,
    fullBodyCount: byDepth("full-body"),
    bodyIndexedCount: byDepth("body-indexed"),
    titleOnlyCount: byDepth("title-only"),
    truncatedCount: byDepth("truncated"),
    atCapCount: byDepth("at-cap"),
    depthUnknownCount: byDepth("unknown"),
    missingSectionCount: assessments.reduce(
      (sum, assessment) => sum + (assessment.missingSectionCount ?? 0),
      0,
    ),
    gapWordCount:
      gapWordsKnown.length > 0
        ? gapWordsKnown.reduce((sum, a) => sum + (a.wordCount as number), 0)
        : null,
    gapWordCountPartial:
      gapWordsKnown.length > 0 && gapWordsKnown.length < gaps.length,
    newestGapEditAt: gapEditTimes.length > 0 ? Math.max(...gapEditTimes) : null,
    oldestGapEditAt: gapEditTimes.length > 0 ? Math.min(...gapEditTimes) : null,
    orphanEntryCount,
    statsImpliedMissingCount,
    documents: assessments.slice(0, maxListed),
    omittedDocumentCount: Math.max(0, assessments.length - maxListed),
    attentionDocuments: attention.slice(0, maxListed),
    omittedAttentionCount: Math.max(0, attention.length - maxListed),
    fullyCurrent:
      expectedCount > 0 &&
      gaps.length === 0 &&
      byState("unknown").length === 0 &&
      statsImpliedMissingCount === 0,
  };
}

/* ------------------------------------------------------------------ */
/* Search attempts                                                     */
/* ------------------------------------------------------------------ */

/** How a search attempt ended, as reported by the caller. Local
 *  search rarely fails; "failed" covers an index that was not
 *  ready or a search that was abandoned mid-flight. */
export type SearchOutcome = "succeeded" | "failed" | "unknown";

export const SEARCH_OUTCOMES: readonly SearchOutcome[] = [
  "succeeded",
  "failed",
  "unknown",
];

/** Normalize a free-form outcome/status string. */
export function normalizeSearchOutcome(value: unknown): SearchOutcome {
  if (typeof value !== "string") return "unknown";
  const text = value.trim().toLowerCase();
  if (text === "") return "unknown";
  if (/(fail|error|denied|reject|timeout|timed out|abort|cancel)/.test(text)) {
    return "failed";
  }
  if (/(success|succeed|complete|done|ok|searched)/.test(text)) {
    return "succeeded";
  }
  return "unknown";
}

/**
 * One search attempt, as metadata only. `query` is read for its
 * shape (terms, phrase) and to count repeats, then discarded —
 * it is never stored in or echoed by any result. Callers who do
 * not want to hand over query text at all can pass `termCount` /
 * `hasPhrase` / `queryKey` (any stable caller-side key) instead.
 */
export interface SearchRecordInput {
  query?: string;
  /** Caller-side stable key for repeat counting, when query text
   *  is not handed over. Never echoed either. */
  queryKey?: string;
  /** When the search ran. Aliases: searchedAt, at, createdAt. */
  searchedAt?: SearchTimeInput;
  at?: SearchTimeInput;
  createdAt?: SearchTimeInput;
  /** Results shown. At the recorded limit this is a floor. */
  resultCount?: number;
  /** The limit the search ran with, when recorded. */
  limit?: number;
  outcome?: SearchOutcome | string;
  /** Alias for outcome. */
  status?: string;
  /** Explicit success flag; false is a failed attempt. */
  succeeded?: boolean;
  /** Whether the writer opened a result; or the kind opened. */
  opened?: boolean;
  openedKind?: SearchHealthKind | string;
  /** Filters that were on: result kinds, document types, genres. */
  kinds?: readonly (SearchHealthKind | string)[];
  docTypes?: readonly string[];
  genres?: readonly string[];
  /** How long the search took. Aliases: durationMs, latencyMs. */
  durationMs?: number;
  latencyMs?: number;
  /** Shape overrides when query text is not handed over. */
  termCount?: number;
  hasPhrase?: boolean;
}

export interface NormalizedSearchRecord {
  /** Epoch ms the search ran; null when no readable time. */
  at: number | null;
  /** AND terms search actually used (capped, as globalSearch caps). */
  termCount: number | null;
  /** Distinct query terms past the cap, which search ignored. */
  ignoredTermCount: number;
  hasPhrase: boolean | null;
  /** Empty/punctuation-only: matches nothing by design. Null when
   *  the query shape was not recorded at all. */
  isEmptyQuery: boolean | null;
  resultCount: number | null;
  /** Recorded limit, clamped to globalSearch's maximum. */
  limit: number | null;
  /** Result count sits at the recorded limit: at least that many
   *  matched, possibly more. */
  atLimit: boolean;
  outcome: SearchOutcome;
  /** False when no outcome was recorded and success was assumed. */
  outcomeExplicit: boolean;
  /** Whether a result was opened; null when not recorded. */
  opened: boolean | null;
  openedKind: SearchHealthKind | null;
  filterKinds: readonly SearchHealthKind[];
  filterDocTypes: readonly string[];
  filterGenres: readonly string[];
  filtersActive: boolean;
  durationMs: number | null;
}

/** Internal grouping key for repeats. Deliberately not part of the
 *  normalized record, so query text cannot leak through a result. */
function searchRepeatKey(record: SearchRecordInput): string | null {
  if (typeof record.queryKey === "string" && record.queryKey.trim() !== "") {
    return `key:${record.queryKey.trim()}`;
  }
  if (typeof record.query === "string" && record.query.trim() !== "") {
    return `query:${foldGlobalSearchText(record.query).replace(/\s+/g, " ").trim()}`;
  }
  return null;
}

function normalizeSearchRecordInternal(
  input: SearchRecordInput | null | undefined,
): { record: NormalizedSearchRecord; repeatKey: string | null } {
  const raw = (input ?? {}) as SearchRecordInput;

  let termCount: number | null = cleanCount(raw.termCount);
  let ignoredTermCount = 0;
  let hasPhrase: boolean | null =
    typeof raw.hasPhrase === "boolean" ? raw.hasPhrase : null;
  let isEmptyQuery: boolean | null = null;
  if (typeof raw.query === "string") {
    const parsed = parseGlobalSearchQuery(raw.query);
    termCount = parsed.terms.length;
    hasPhrase = parsed.phrase !== null;
    isEmptyQuery = parsed.terms.length === 0;
    // Distinct terms the writer typed vs terms search used: the
    // difference past the cap was ignored, not searched.
    const typedTerms = new Set(
      foldGlobalSearchText(raw.query)
        .replace(/"/g, " ")
        .split(/[^\p{L}\p{N}'-]+/u)
        .filter((term) => /[\p{L}\p{N}]/u.test(term)),
    );
    ignoredTermCount = Math.max(0, typedTerms.size - parsed.terms.length);
  } else if (termCount !== null) {
    isEmptyQuery = termCount === 0;
  }

  let outcome: SearchOutcome;
  let outcomeExplicit: boolean;
  if (raw.outcome !== undefined || raw.status !== undefined) {
    outcome = normalizeSearchOutcome(raw.outcome ?? raw.status);
    outcomeExplicit = true;
  } else if (typeof raw.succeeded === "boolean") {
    outcome = raw.succeeded ? "succeeded" : "failed";
    outcomeExplicit = true;
  } else {
    // A log entry with no outcome is read as a completed search.
    outcome = "succeeded";
    outcomeExplicit = false;
  }

  const resultCount = cleanCount(raw.resultCount);
  const rawLimit = cleanCount(raw.limit);
  const limit =
    rawLimit === null ? null : Math.min(rawLimit, GLOBAL_SEARCH_MAX_LIMIT);
  const openedKind =
    raw.openedKind !== undefined ? normalizeSearchKind(raw.openedKind) : null;
  const filterKinds = normalizeKindList(raw.kinds);
  const filterDocTypes = cleanStringList(raw.docTypes);
  const filterGenres = cleanStringList(raw.genres);
  const duration = raw.durationMs ?? raw.latencyMs;

  return {
    repeatKey: searchRepeatKey(raw),
    record: {
      at:
        parseSearchTime(raw.searchedAt) ??
        parseSearchTime(raw.at) ??
        parseSearchTime(raw.createdAt),
      termCount,
      ignoredTermCount,
      hasPhrase,
      isEmptyQuery,
      resultCount,
      limit,
      atLimit:
        resultCount !== null && limit !== null && limit > 0 && resultCount >= limit,
      outcome,
      outcomeExplicit,
      opened:
        typeof raw.opened === "boolean"
          ? raw.opened
          : openedKind !== null
            ? true
            : null,
      openedKind,
      filterKinds,
      filterDocTypes,
      filterGenres,
      filtersActive:
        filterKinds.length > 0 || filterDocTypes.length > 0 || filterGenres.length > 0,
      durationMs:
        typeof duration === "number" && Number.isFinite(duration) && duration >= 0
          ? duration
          : null,
    },
  };
}

/** Defensive normalization of one search attempt; never throws and
 *  never retains query text. */
export function normalizeSearchRecord(
  input: SearchRecordInput | null | undefined,
): NormalizedSearchRecord {
  return normalizeSearchRecordInternal(input).record;
}

function normalizeSearchRecords(
  searches: SearchRecordInput | readonly SearchRecordInput[] | null | undefined,
): Array<{ record: NormalizedSearchRecord; repeatKey: string | null }> {
  if (searches === null || searches === undefined) return [];
  const list = Array.isArray(searches) ? searches : [searches];
  return list.map((record) => normalizeSearchRecordInternal(record));
}

/* ------------------------------------------------------------------ */
/* Search history summary                                              */
/* ------------------------------------------------------------------ */

export interface SearchOpenedKindCount {
  kind: SearchHealthKind;
  label: string;
  count: number;
}

export interface SearchHistorySummary {
  /** Records supplied, readable or not. */
  recordCount: number;
  /** Completed searches (assumed successes included). */
  completedCount: number;
  failedCount: number;
  /** Explicitly unknown outcomes (never counted as completed). */
  unknownOutcomeCount: number;
  /** Records whose outcome was recorded, not assumed. */
  explicitOutcomeCount: number;
  /** Successes among explicit outcomes, 0–1; null when none were
   *  explicit, so an assumed-success log never invents a rate. */
  explicitSuccessRate: number | null;
  /** Completed searches with a real query and a recorded result
   *  count — the denominator every result rate uses. */
  judgedCount: number;
  /** Judged searches that found nothing. */
  zeroResultCount: number;
  /** Zero-result share of judged searches, 0–1; null when none judged. */
  zeroResultRate: number | null;
  /** Zero-result searches that had filters on — the filter, not
   *  the library, may be why nothing matched. */
  filteredZeroResultCount: number;
  /** Completed empty/punctuation-only queries, excluded from the
   *  zero-result rate: they match nothing by design. */
  emptyQueryCount: number;
  /** Completed searches whose result count was not recorded. */
  unknownResultCount: number;
  /** Judged searches whose count sat at the recorded limit: at
   *  least that many matched, possibly more. */
  atLimitCount: number;
  medianResultCount: number | null;
  maxResultCount: number | null;
  /** Completed searches that used a "quoted phrase". */
  phraseCount: number;
  /** Completed searches with any filter on. */
  filteredCount: number;
  /** Completed searches whose extra terms past the cap were ignored. */
  ignoredTermsSearchCount: number;
  /** Distinct queries among records that carried one (text or key).
   *  Count only — query text is never reported. */
  distinctQueryCount: number;
  /** Searches repeating an earlier query. */
  repeatedSearchCount: number;
  /** Most times any one query was searched. */
  mostRepeatedQueryCount: number;
  /** Searches where opening was recorded and results existed. */
  openedJudgedCount: number;
  openedCount: number;
  /** Opened share of opened-judged searches, 0–1; null when none. */
  openedRate: number | null;
  openedByKind: readonly SearchOpenedKindCount[];
  /** Records with no readable time, any outcome. */
  unreadableCount: number;
  /** Dated records stamped ahead of the clock beyond tolerance. */
  futureDatedCount: number;
  latestSearchAt: number | null;
  oldestSearchAt: number | null;
  /** oldest → latest completed search, when at least two exist. */
  spanMs: number | null;
  /** Gaps between consecutive dated completed searches. */
  gapsMs: readonly number[];
  medianGapMs: number | null;
  /** "about every 3 days" from the median gap; null under two. */
  cadenceLabel: string | null;
  /** Searches with a recorded duration. */
  timedCount: number;
  medianDurationMs: number | null;
  /** 95th percentile duration (nearest rank); null when untimed. */
  p95DurationMs: number | null;
  maxDurationMs: number | null;
  /** Timed searches at or over the slow threshold. */
  slowCount: number;
  slowSearchMs: number;
  /** "24 searches, 3 with no results; newest 2 hours ago" line. */
  label: string;
}

function summarizeHistory(
  entries: ReadonlyArray<{
    record: NormalizedSearchRecord;
    repeatKey: string | null;
  }>,
  now: number,
  slowSearchMs: number,
): SearchHistorySummary {
  const records = entries.map((entry) => entry.record);
  const completed = records.filter((record) => record.outcome === "succeeded");
  const judged = completed.filter(
    (record) => record.isEmptyQuery !== true && record.resultCount !== null,
  );
  const zeroResult = judged.filter((record) => record.resultCount === 0);
  const explicit = records.filter((record) => record.outcomeExplicit);
  const explicitSuccesses = explicit.filter(
    (record) => record.outcome === "succeeded",
  ).length;

  const datedCompleted = completed
    .filter(
      (record): record is NormalizedSearchRecord & { at: number } =>
        record.at !== null,
    )
    .sort((a, b) => a.at - b.at);
  const times = datedCompleted.map((record) => record.at);
  const gaps: number[] = [];
  for (let i = 1; i < times.length; i += 1) {
    gaps.push((times[i] as number) - (times[i - 1] as number));
  }
  const medianGapMs = median(gaps);

  const repeatCounts = new Map<string, number>();
  for (const entry of entries) {
    if (entry.repeatKey !== null) {
      repeatCounts.set(entry.repeatKey, (repeatCounts.get(entry.repeatKey) ?? 0) + 1);
    }
  }
  const keyedCount = [...repeatCounts.values()].reduce((sum, n) => sum + n, 0);

  const openedJudged = completed.filter(
    (record) =>
      record.opened !== null &&
      record.resultCount !== null &&
      record.resultCount > 0,
  );
  const openedByKindMap = new Map<SearchHealthKind, number>();
  for (const record of completed) {
    if (record.opened === true && record.openedKind !== null) {
      openedByKindMap.set(
        record.openedKind,
        (openedByKindMap.get(record.openedKind) ?? 0) + 1,
      );
    }
  }
  const openedByKind = SEARCH_HEALTH_KINDS.filter((kind) =>
    openedByKindMap.has(kind),
  ).map((kind) => ({
    kind,
    label: searchKindLabel(kind),
    count: openedByKindMap.get(kind) as number,
  }));

  const durations = completed
    .map((record) => record.durationMs)
    .filter((duration): duration is number => duration !== null)
    .sort((a, b) => a - b);
  const p95DurationMs =
    durations.length === 0
      ? null
      : (durations[Math.max(0, Math.ceil(0.95 * durations.length) - 1)] as number);

  const resultCounts = judged.map((record) => record.resultCount as number);
  const latestSearchAt = times.length > 0 ? (times[times.length - 1] as number) : null;
  const oldestSearchAt = times.length > 0 ? (times[0] as number) : null;

  const label =
    records.length === 0
      ? "No searches on record"
      : completed.length === 0
        ? `${plural(records.length, "search attempt", "search attempts")} on record, none completed`
        : `${plural(completed.length, "search", "searches")}${zeroResult.length > 0 ? `, ${formatCount(zeroResult.length)} with no results` : ""}${latestSearchAt === null ? ", none dated" : `; newest ${formatSearchAge(now - latestSearchAt)}`}`;

  return {
    recordCount: records.length,
    completedCount: completed.length,
    failedCount: records.filter((record) => record.outcome === "failed").length,
    unknownOutcomeCount: records.filter((record) => record.outcome === "unknown").length,
    explicitOutcomeCount: explicit.length,
    explicitSuccessRate:
      explicit.length > 0 ? explicitSuccesses / explicit.length : null,
    judgedCount: judged.length,
    zeroResultCount: zeroResult.length,
    zeroResultRate: judged.length > 0 ? zeroResult.length / judged.length : null,
    filteredZeroResultCount: zeroResult.filter((record) => record.filtersActive).length,
    emptyQueryCount: completed.filter((record) => record.isEmptyQuery === true).length,
    unknownResultCount: completed.filter(
      (record) => record.isEmptyQuery !== true && record.resultCount === null,
    ).length,
    atLimitCount: judged.filter((record) => record.atLimit).length,
    medianResultCount: median(resultCounts),
    maxResultCount: resultCounts.length > 0 ? Math.max(...resultCounts) : null,
    phraseCount: completed.filter((record) => record.hasPhrase === true).length,
    filteredCount: completed.filter((record) => record.filtersActive).length,
    ignoredTermsSearchCount: completed.filter(
      (record) => record.ignoredTermCount > 0,
    ).length,
    distinctQueryCount: repeatCounts.size,
    repeatedSearchCount: keyedCount - repeatCounts.size,
    mostRepeatedQueryCount:
      repeatCounts.size > 0 ? Math.max(...repeatCounts.values()) : 0,
    openedJudgedCount: openedJudged.length,
    openedCount: openedJudged.filter((record) => record.opened === true).length,
    openedRate:
      openedJudged.length > 0
        ? openedJudged.filter((record) => record.opened === true).length /
          openedJudged.length
        : null,
    openedByKind,
    unreadableCount: records.filter((record) => record.at === null).length,
    futureDatedCount: records.filter(
      (record) => record.at !== null && record.at - now > SEARCH_CLOCK_SKEW_TOLERANCE_MS,
    ).length,
    latestSearchAt,
    oldestSearchAt,
    spanMs:
      latestSearchAt !== null && oldestSearchAt !== null && datedCompleted.length >= 2
        ? latestSearchAt - oldestSearchAt
        : null,
    gapsMs: gaps,
    medianGapMs,
    cadenceLabel:
      medianGapMs === null ? null : `about every ${formatBackupDuration(medianGapMs)}`,
    timedCount: durations.length,
    medianDurationMs: median(durations),
    p95DurationMs,
    maxDurationMs: durations.length > 0 ? (durations[durations.length - 1] as number) : null,
    slowCount: durations.filter((duration) => duration >= slowSearchMs).length,
    slowSearchMs,
    label,
  };
}

/** History of every known search attempt: zero results, filters,
 *  limits, repeats, openings, and timing. Query text is counted
 *  for repeats in memory only and never appears in the result. */
export function summarizeSearchHistory(
  searches: SearchRecordInput | readonly SearchRecordInput[] | null | undefined,
  options: SearchHealthOptions = {},
): SearchHistorySummary {
  return summarizeHistory(
    normalizeSearchRecords(searches),
    resolveNow(options.now),
    resolveSlowSearchMs(options),
  );
}

/* ------------------------------------------------------------------ */
/* Whole-picture description                                           */
/* ------------------------------------------------------------------ */

/**
 * The combined standing. Note locked private documents never make
 * a standing worse — exclusion is the design — except
 * "locked-private-indexed", where the index itself is the problem.
 * "searchable-with-limits" means presence/currency are fine but
 * depth is not (title-only or truncated bodies).
 */
export type SearchStanding =
  | "nothing-to-search"
  | "all-locked-private"
  | "locked-private-indexed"
  | "no-index-yet"
  | "all-searchable"
  | "searchable-with-limits"
  | "index-behind-edits"
  | "some-not-indexed"
  | "stale-and-missing"
  | "coverage-partly-unknown"
  | "history-only";

export interface SearchHealthInput {
  /** Current library documents, when coverage should be judged.
   *  Omit for an index/history-only description. */
  documents?: readonly SearchLibraryDocumentInput[] | null;
  /** The index (or a snapshot of it) coverage is judged against. */
  index?: SearchIndexSnapshotInput | null;
  /** Convenience when no snapshot is kept: when the index was
   *  built and/or its build stats. Used only when `index` is absent. */
  indexBuiltAt?: SearchTimeInput;
  indexStats?: SearchIndexStatsInput | null;
  /** Every known search attempt, one attempt, or none. */
  searches?: SearchRecordInput | readonly SearchRecordInput[] | null;
  /** Convenience when no log is kept: the most recent search.
   *  Used only when `searches` holds no records at all. */
  lastSearch?: SearchRecordInput | null;
}

export interface SearchHealthDescription {
  standing: SearchStanding;
  /** One line a panel can render verbatim. */
  headline: string;
  /** Supporting sentences: coverage, depth, history, caveats. */
  detail: string;
  /** One factual next step, or null when none is useful. Never a
   *  nag, and never a suggestion to unlock a private document. */
  suggestion: string | null;
  /** Chip form: "Search · current", "Search index behind", … */
  shortLabel: string;
  index: SearchIndexSummary;
  coverage: SearchCoverage;
  history: SearchHistorySummary;
  /** Caveats worth surfacing: locked private exclusion, unlocked
   *  private in the index, orphans, skipped/malformed entries,
   *  stats that disagree with the inventory, filtered zero
   *  results, counts at the limit, ignored query terms. */
  notes: readonly string[];
  bodyCharCap: number;
  /** The clock this description was computed against. */
  now: number;
}

/**
 * The whole picture: index age/size, per-document presence,
 * currency and depth over the library, and search history,
 * combined into a standing + headline/detail/suggestion a panel
 * can render verbatim. Pure and total — corrupt input degrades,
 * never throws, and never echoes a private title or query text.
 */
export function describeSearchHealth(
  input: SearchHealthInput = {},
  options: SearchHealthOptions = {},
): SearchHealthDescription {
  const now = resolveNow(options.now);
  const maxListed = resolveMaxListed(options);
  const bodyCharCap = resolveSearchBodyCharCap(options);
  const safeInput = (input ?? {}) as SearchHealthInput;

  const index = normalizeSearchIndex(
    safeInput.index ??
      (safeInput.indexBuiltAt !== undefined || safeInput.indexStats
        ? { builtAt: safeInput.indexBuiltAt, stats: safeInput.indexStats }
        : null),
  );
  const context = buildIndexContext(index, bodyCharCap, now);
  const indexSummary = summarizeIndex(index, now);

  let documents: NormalizedDocument[] | null = null;
  let duplicateDocumentCount = 0;
  if (Array.isArray(safeInput.documents)) {
    const byId = new Map<string, NormalizedDocument>();
    const anonymous: NormalizedDocument[] = [];
    for (const raw of safeInput.documents) {
      const doc = normalizeDocument(raw);
      if (doc.id === null) {
        anonymous.push(doc);
        continue;
      }
      const existing = byId.get(doc.id);
      if (existing === undefined) {
        byId.set(doc.id, doc);
      } else {
        duplicateDocumentCount += 1;
        // Keep the entry with the newer edit stamp; it is the one
        // currency must be judged against.
        if ((doc.updatedAt ?? 0) > (existing.updatedAt ?? 0)) {
          byId.set(doc.id, doc);
        }
      }
    }
    documents = [...byId.values(), ...anonymous];
  }
  const coverage = describeCoverage(documents, duplicateDocumentCount, context, maxListed);

  let searchEntries = normalizeSearchRecords(safeInput.searches);
  if (searchEntries.length === 0 && safeInput.lastSearch) {
    searchEntries = normalizeSearchRecords(safeInput.lastSearch);
  }
  const history = summarizeHistory(searchEntries, now, resolveSlowSearchMs(options));

  const notes: string[] = [];
  if (indexSummary.isFutureDated) {
    notes.push(
      "The search index is dated in the future, which usually means a device clock is off.",
    );
  }
  if (coverage.lockedButIndexedCount > 0) {
    notes.push(
      `${plural(coverage.lockedButIndexedCount, "locked private document is", "locked private documents are")} still in the index from before the lock; rebuilding the index would leave ${coverage.lockedButIndexedCount === 1 ? "it" : "them"} out.`,
    );
  } else if (coverage.lockedPrivateCount > 0) {
    notes.push(
      `${plural(coverage.lockedPrivateCount, "locked private document is", "locked private documents are")} left out of search on purpose; ${coverage.lockedPrivateCount === 1 ? "its" : "their"} title and words cannot match while locked.`,
    );
  }
  if (coverage.unlockedPrivateCount > 0 && index.basis !== "none") {
    notes.push(
      `${plural(coverage.unlockedPrivateCount, "unlocked private document", "unlocked private documents")} may be in the index right now; the index should be rebuilt when ${coverage.unlockedPrivateCount === 1 ? "it locks" : "they lock"} again.`,
    );
  }
  if (indexSummary.statsMismatchKinds.length > 0) {
    notes.push(
      `The index stats disagree with its entry list for ${indexSummary.statsMismatchKinds.map((kind) => searchKindLabel(kind)).join(", ")}, so the snapshot may not come from one build.`,
    );
  }
  if ((indexSummary.skippedCount ?? 0) > 0) {
    notes.push(
      `${plural(indexSummary.skippedCount as number, "item was", "items were")} skipped when the index was built (malformed or duplicate).`,
    );
  }
  if (index.duplicateEntryCount > 0 || index.malformedEntryCount > 0) {
    notes.push(
      `${plural(index.duplicateEntryCount + index.malformedEntryCount, "index entry was", "index entries were")} duplicate or unreadable and not counted above.`,
    );
  }
  if (coverage.orphanEntryCount !== null && coverage.orphanEntryCount > 0) {
    notes.push(
      `${plural(coverage.orphanEntryCount, "index entry names", "index entries name")} documents no longer in the library; searching may still surface ${coverage.orphanEntryCount === 1 ? "it" : "them"} until the index is rebuilt.`,
    );
  }
  if (coverage.missingSectionCount > 0) {
    notes.push(
      `${plural(coverage.missingSectionCount, "section is", "sections are")} in the library but not in the index, so section-level results cannot land there.`,
    );
  }
  if (duplicateDocumentCount > 0) {
    notes.push(
      `${plural(duplicateDocumentCount, "duplicate library entry was", "duplicate library entries were")} folded into the newest copy.`,
    );
  }
  if (coverage.privateCount > 0 && coverage.attentionDocuments.length > 0) {
    notes.push("Private documents are counted above; their titles are not listed.");
  }
  if (history.filteredZeroResultCount > 0) {
    notes.push(
      `${plural(history.filteredZeroResultCount, "search found", "searches found")} nothing with filters on, so the filter may be why nothing matched.`,
    );
  }
  if (history.atLimitCount > 0) {
    notes.push(
      `${plural(history.atLimitCount, "search hit", "searches hit")} the result limit, so the count shown was a floor, not a total.`,
    );
  }
  if (history.ignoredTermsSearchCount > 0) {
    notes.push(
      `${plural(history.ignoredTermsSearchCount, "search had", "searches had")} more terms than search uses; the extra words did not narrow anything.`,
    );
  }
  if (history.futureDatedCount > 0) {
    notes.push(
      `${plural(history.futureDatedCount, "search is", "searches are")} dated in the future, which usually means a device clock is off.`,
    );
  }

  const hasLibrary = documents !== null;
  const libraryCount = coverage.libraryDocumentCount ?? 0;
  const { currentCount, staleCount, notIndexedCount, unknownCount } = coverage;
  const missingCount = notIndexedCount + coverage.statsImpliedMissingCount;
  const depthLimitedCount = coverage.titleOnlyCount + coverage.truncatedCount;

  let standing: SearchStanding;
  if (!hasLibrary) standing = "history-only";
  else if (libraryCount === 0) standing = "nothing-to-search";
  else if (coverage.lockedButIndexedCount > 0) standing = "locked-private-indexed";
  else if (coverage.expectedCount === 0) standing = "all-locked-private";
  else if (index.basis === "none") standing = "no-index-yet";
  else if (staleCount > 0 && missingCount > 0) standing = "stale-and-missing";
  else if (staleCount > 0) standing = "index-behind-edits";
  else if (missingCount > 0) standing = "some-not-indexed";
  else if (unknownCount > 0) standing = "coverage-partly-unknown";
  else if (depthLimitedCount > 0) standing = "searchable-with-limits";
  else standing = "all-searchable";

  let headline: string;
  switch (standing) {
    case "nothing-to-search":
      headline = "Nothing to search yet";
      break;
    case "all-locked-private":
      headline = "Everything here is private and locked";
      break;
    case "locked-private-indexed":
      headline = `${plural(coverage.lockedButIndexedCount, "locked private document is", "locked private documents are")} still in the search index`;
      break;
    case "no-index-yet":
      headline = "No search index yet";
      break;
    case "all-searchable":
      headline = "Everything search should hold is indexed and current";
      break;
    case "searchable-with-limits":
      headline = "Everything is indexed and current, with depth limits";
      break;
    case "index-behind-edits":
      headline = `${plural(staleCount, "document has", "documents have")} edits search cannot find yet`;
      break;
    case "some-not-indexed":
      headline = `${plural(missingCount, "document is", "documents are")} not in the search index`;
      break;
    case "stale-and-missing":
      headline = `${plural(missingCount, "document", "documents")} not indexed, ${plural(staleCount, "document", "documents")} edited since indexing`;
      break;
    case "coverage-partly-unknown":
      headline = "Search coverage is partly unknown";
      break;
    case "history-only":
    default:
      headline =
        index.basis !== "none"
          ? indexSummary.label
          : history.completedCount === 0
            ? "No searches on record"
            : `Last search ${formatSearchAge(history.latestSearchAt === null ? null : now - history.latestSearchAt)}`;
      break;
  }

  const detailParts: string[] = [];
  if (standing === "nothing-to-search") {
    detailParts.push("The library is empty, so there is nothing an index would hold yet.");
  } else if (standing === "all-locked-private") {
    detailParts.push(
      "Search leaves locked private documents out entirely, so it holds none of this library while they stay locked.",
    );
  } else if (hasLibrary) {
    if (coverage.expectedCount > 0 && index.basis !== "none") {
      detailParts.push(
        `${formatCount(currentCount)} of ${plural(coverage.expectedCount, "document", "documents")} search should hold ${coverage.expectedCount === 1 ? "is" : "are"} indexed and current${coverage.lockedPrivateCount > 0 ? ` (${plural(coverage.lockedPrivateCount, "locked private document", "locked private documents")} excluded on purpose)` : ""}.`,
      );
    } else if (standing === "no-index-yet") {
      detailParts.push(
        `The library holds ${plural(libraryCount, "document", "documents")} and no search index is on record.`,
      );
    }
    if (coverage.titleOnlyCount > 0) {
      detailParts.push(
        `${plural(coverage.titleOnlyCount, "indexed document is", "indexed documents are")} searchable by title and details only; the words inside cannot match.`,
      );
    }
    if (coverage.truncatedCount > 0) {
      detailParts.push(
        `${plural(coverage.truncatedCount, "document is", "documents are")} indexed up to the ${formatCount(bodyCharCap)}-character limit; words past it cannot match.`,
      );
    }
    const gapCount = staleCount + notIndexedCount;
    if (gapCount > 0 && coverage.gapWordCount !== null && coverage.gapWordCount > 0) {
      detailParts.push(
        `The ${plural(gapCount, "document", "documents")} not current in search ${gapCount === 1 ? "holds" : "hold"} ${coverage.gapWordCountPartial ? "at least " : ""}${plural(coverage.gapWordCount, "word", "words")}.`,
      );
    }
    if (unknownCount > 0 && standing !== "coverage-partly-unknown") {
      detailParts.push(
        `Coverage is unknown for ${plural(unknownCount, "document", "documents")} without enough index detail to judge.`,
      );
    }
    if (index.basis !== "none") detailParts.push(`${indexSummary.label}.`);
    if (history.completedCount > 0) detailParts.push(`${history.label}.`);
  } else {
    if (index.basis !== "none") detailParts.push(`${indexSummary.label}.`);
    detailParts.push(`${history.label}.`);
    if (history.cadenceLabel !== null) {
      detailParts.push(`Searches have been made ${history.cadenceLabel}.`);
    }
    if (history.medianDurationMs !== null) {
      detailParts.push(
        `A typical search took ${formatSearchDuration(history.medianDurationMs)}${history.slowCount > 0 ? `; ${plural(history.slowCount, "search", "searches")} took at least ${formatSearchDuration(history.slowSearchMs)}` : ""}.`,
      );
    }
  }

  let suggestion: string | null = null;
  if (standing === "locked-private-indexed") {
    suggestion =
      "Rebuilding the search index would remove the locked documents from search.";
  } else if (standing === "no-index-yet") {
    suggestion = `Building a search index would make ${plural(coverage.expectedCount, "document", "documents")} findable by title and by the words inside.`;
  } else if (staleCount > 0 || missingCount > 0) {
    suggestion =
      staleCount > 0 && missingCount > 0
        ? `Rebuilding the search index would include the ${plural(missingCount, "document", "documents")} not indexed and refresh the ${plural(staleCount, "document", "documents")} edited since.`
        : staleCount > 0
          ? `Rebuilding the search index would refresh the ${plural(staleCount, "document", "documents")} edited since it was built.`
          : `Rebuilding the search index would include the ${plural(missingCount, "document", "documents")} not in it.`;
  } else if (coverage.titleOnlyCount > 0) {
    suggestion = `Indexing with document bodies loaded would make the words inside ${plural(coverage.titleOnlyCount, "document", "documents")} searchable, not just ${coverage.titleOnlyCount === 1 ? "its" : "their"} titles.`;
  } else if (history.filteredZeroResultCount > 0 && history.zeroResultCount > 0) {
    suggestion =
      "A search that found nothing with filters on may match with the filters cleared.";
  }

  const shortLabel =
    standing === "all-searchable"
      ? "Search · current"
      : standing === "searchable-with-limits"
        ? "Search · title only in places"
        : standing === "nothing-to-search"
          ? "Nothing to search"
          : standing === "all-locked-private"
            ? "Search · all locked"
            : standing === "locked-private-indexed"
              ? "Search · locked still indexed"
              : standing === "no-index-yet"
                ? "No search index"
                : standing === "history-only"
                  ? history.completedCount === 0 && index.basis === "none"
                    ? "No searches"
                    : `Search · ${indexSummary.ageShortLabel}`
                  : `Search · ${formatCount(staleCount + missingCount + unknownCount)} not current`;

  return {
    standing,
    headline,
    detail: detailParts.join(" "),
    suggestion,
    shortLabel,
    index: indexSummary,
    coverage,
    history,
    notes,
    bodyCharCap,
    now,
  };
}
