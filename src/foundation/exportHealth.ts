// VersoPad wave16 lane8 — export health (foundation).
//
// Descriptive layer only. It answers, in writer-facing terms and
// with no UI, storage, timers, network, or bridge calls:
//
//   - "Has the current version of this document ever left the app?"
//     Currency is judged against the document's last edit, not the
//     calendar: an export made a year ago of an unchanged document
//     is current, while yesterday's PDF of a song edited this
//     morning is behind. describeDocumentExport reports that per
//     document; describeExportHealth rolls it up over a library.
//   - "In what form did it leave?" A current PDF is a reading copy,
//     not a recoverable one. Formats therefore carry a fidelity
//     class (exact / round-trip / document / print / plain), and
//     "current in some format" is never presented as "safely
//     backed up" — that is backupHealth.ts's question, answered
//     separately. The two layers share only time/age formatting.
//   - "What does my export history look like?"
//     summarizeExportHistory: attempts by format and destination,
//     successes vs failures/cancellations, sizes, cadence, and the
//     records that cannot be trusted at face value (undated,
//     zero-byte "successes", filename/format mismatches, exports
//     that name no document).
//
// Inputs are structural metadata a coordinator could already log
// when an export finishes: which document(s), which format, when,
// how big, and how it ended. Nothing here generates a file, reads
// document content, or touches a secret. Private documents count
// toward coverage but their titles (and filenames, which usually
// embed the title) are never listed; only their count is reported.
//
// Honesty rules, applied throughout:
//   - A failed or cancelled attempt never counts as an export.
//   - A "successful" zero-byte file is not a usable export and
//     does not count either; it is reported as an empty file.
//   - An undated success proves an export happened sometime, but
//     cannot prove it holds the current version: currency is
//     "unknown", never assumed current and never called "never".
//   - A record with no outcome field is read as a completed export
//     (a log entry's existence is the evidence); an explicit
//     unknown outcome is not counted, and the success rate is
//     computed only over records whose outcome was explicit.
//   - When a record carries the exported version's edit stamp
//     (sourceUpdatedAt), currency is judged on that stamp, so
//     exporting an old snapshot today does not read as current.
//
// Descriptive means descriptive: no score, no streak, no
// "overdue/failed/at risk" framing of the writer. The one
// suggestion line is factual ("re-exporting would bring the 2
// documents edited since their last export up to date") and is
// null when there is nothing useful to suggest.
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

/** Clock-skew allowance, shared with backupHealth: an export stamped
 *  slightly ahead of `now` still reads as "just now"; beyond this it
 *  is flagged as future-dated. */
export const EXPORT_CLOCK_SKEW_TOLERANCE_MS = BACKUP_CLOCK_SKEW_TOLERANCE_MS;

/* ------------------------------------------------------------------ */
/* Time / age / size formatting (shared with backupHealth)             */
/* ------------------------------------------------------------------ */

/** A time as the app already stores it: epoch ms, an ISO 8601 string
 *  (JSON backup header), an HTTP date string, or a Date. */
export type ExportTimeInput = BackupTimeInput;

/** Parse an export/edit time to epoch ms, or null when it cannot be
 *  read honestly (epoch 0, bare numeric strings, and non-dates are
 *  rejected rather than guessed). */
export function parseExportTime(value: ExportTimeInput): number | null {
  return parseBackupTime(value);
}

function resolveNow(now: ExportTimeInput): number {
  return parseExportTime(now) ?? Date.now();
}

/** Writer-facing age: "just now", "3 hours ago", "in 2 hours" for a
 *  future stamp, "never" when unknown. */
export function formatExportAge(ageMs: number | null | undefined): string {
  return formatBackupAge(ageMs);
}

/** Compact age for chips: "just now", "3h ago", "2d ago", "never". */
export function formatExportAgeShort(ageMs: number | null | undefined): string {
  return formatBackupAgeShort(ageMs);
}

/** Export file size: "812 B", "48 KB", "1.2 MB"; invalid is
 *  "unknown size". */
export function formatExportSize(sizeBytes: number | null | undefined): string {
  return formatBackupSize(sizeBytes);
}

/* ------------------------------------------------------------------ */
/* Formats and fidelity                                                */
/* ------------------------------------------------------------------ */

/**
 * Every format the app can export (screens/canvasWiring.ts
 * CanvasExportFormat), plus "unknown" for records whose format
 * cannot be read. Order matches the export menu: text formats,
 * document formats, screenplay formats, JSON last.
 */
export type KnownExportFormat =
  | "txt"
  | "markdown"
  | "docx"
  | "pdf"
  | "epub"
  | "fountain"
  | "fdx"
  | "json";

export type ExportHealthFormat = KnownExportFormat | "unknown";

export const EXPORT_HEALTH_FORMATS: readonly ExportHealthFormat[] = [
  "txt",
  "markdown",
  "docx",
  "pdf",
  "epub",
  "fountain",
  "fdx",
  "json",
  "unknown",
];

/**
 * What an exported file can give back:
 * - exact:      the document itself (JSON backup; Fountain for a
 *               screenplay, whose canonical form Fountain is).
 * - round-trip: re-importable with sections/marks intact, but not
 *               the stored document byte-for-byte (Markdown).
 * - document:   a finished document for other tools; VersoPad has
 *               no import path back (DOCX, EPUB, FDX).
 * - print:      a reading/printing copy (PDF).
 * - plain:      words only; marks and heading levels flatten,
 *               though section markers survive (TXT).
 * - unknown:    format could not be read.
 */
export type ExportFidelity =
  | "exact"
  | "round-trip"
  | "document"
  | "print"
  | "plain"
  | "unknown";

export interface ExportFormatInfo {
  format: ExportHealthFormat;
  label: string;
  /** File extension without the dot; null when unknown. */
  extension: string | null;
  /** Shared as a file rather than as text (canvasWiring's split). */
  binary: boolean;
  fidelity: ExportFidelity;
  /** VersoPad can import this format back (TXT/MD/JSON/Fountain). */
  roundTrips: boolean;
}

const FORMAT_INFO: Record<ExportHealthFormat, ExportFormatInfo> = {
  txt: { format: "txt", label: "Plain text", extension: "txt", binary: false, fidelity: "plain", roundTrips: true },
  markdown: { format: "markdown", label: "Markdown", extension: "md", binary: false, fidelity: "round-trip", roundTrips: true },
  docx: { format: "docx", label: "Word document", extension: "docx", binary: true, fidelity: "document", roundTrips: false },
  pdf: { format: "pdf", label: "PDF", extension: "pdf", binary: true, fidelity: "print", roundTrips: false },
  epub: { format: "epub", label: "EPUB ebook", extension: "epub", binary: true, fidelity: "document", roundTrips: false },
  fountain: { format: "fountain", label: "Fountain screenplay", extension: "fountain", binary: false, fidelity: "exact", roundTrips: true },
  fdx: { format: "fdx", label: "Final Draft", extension: "fdx", binary: true, fidelity: "document", roundTrips: false },
  json: { format: "json", label: "JSON backup", extension: "json", binary: false, fidelity: "exact", roundTrips: true },
  unknown: { format: "unknown", label: "Unknown format", extension: null, binary: false, fidelity: "unknown", roundTrips: false },
};

export function exportFormatInfo(format: ExportHealthFormat): ExportFormatInfo {
  return FORMAT_INFO[format] ?? FORMAT_INFO.unknown;
}

export function exportFormatLabel(format: ExportHealthFormat): string {
  return exportFormatInfo(format).label;
}

const EXTENSION_FORMAT: Record<string, KnownExportFormat> = {
  txt: "txt",
  text: "txt",
  md: "markdown",
  markdown: "markdown",
  docx: "docx",
  pdf: "pdf",
  epub: "epub",
  fountain: "fountain",
  spmd: "fountain",
  fdx: "fdx",
  json: "json",
};

/**
 * Normalize a free-form format value: a format id ("markdown"), an
 * alias ("md", "word", "ebook", "final draft"), a MIME type
 * ("application/pdf", "text/markdown"), a dotted extension
 * (".docx"), or a filename ("my-song.PDF" — the extension wins over
 * words in the name). Anything unrecognized is honestly "unknown";
 * notably ".doc" is not DOCX and stays unknown.
 */
export function normalizeExportFormat(value: unknown): ExportHealthFormat {
  if (typeof value !== "string") return "unknown";
  const text = value.trim().toLowerCase();
  if (text === "") return "unknown";

  const extension = /\.([a-z0-9]+)$/.exec(text)?.[1];
  if (extension !== undefined && text.includes(".")) {
    const byExtension = EXTENSION_FORMAT[extension];
    if (byExtension !== undefined) return byExtension;
    // A dotted value that is not a known extension (a filename in a
    // format this app does not export, a version string) is unknown,
    // unless it is a MIME type, handled below.
    if (!text.includes("/")) return "unknown";
  }

  const bare = text.replace(/^\./, "");
  const exact = EXTENSION_FORMAT[bare];
  if (exact !== undefined) return exact;
  if (bare === "word" || bare === "word document") return "docx";
  if (bare === "ebook" || bare === "e-book") return "epub";
  if (bare === "plain text" || bare === "plaintext") return "txt";
  if (bare === "final draft" || bare === "finaldraft") return "fdx";

  // MIME types and descriptive strings. Order matters: Markdown's
  // MIME type contains "text", Fountain shares text/plain with TXT
  // (read as TXT — the format field alone cannot tell them apart).
  if (/(fdx|final[\s_-]?draft)/.test(text)) return "fdx";
  if (/(fountain|spmd)/.test(text)) return "fountain";
  if (/(epub|ebook|e-book)/.test(text)) return "epub";
  if (/pdf/.test(text)) return "pdf";
  if (/(docx|wordprocessingml|word document)/.test(text)) return "docx";
  if (/(markdown)/.test(text)) return "markdown";
  if (/json/.test(text)) return "json";
  if (/(plain[\s_-]?text|text\/plain|\btxt\b)/.test(text)) return "txt";
  return "unknown";
}

const DOCUMENT_TYPES: readonly string[] = [
  "song",
  "novel",
  "poem",
  "screenplay",
  "journal",
  "general",
];

/** A known contract DocumentType, or null for anything else. */
export function normalizeExportDocumentType(value: unknown): string | null {
  return typeof value === "string" && DOCUMENT_TYPES.includes(value)
    ? value
    : null;
}

/**
 * Formats offered for a document type, in export-menu order.
 * Fountain/FDX are screenplay-only; an unknown document type gets
 * the base set rather than a guessed one.
 */
export function exportFormatsForDocumentType(
  docType: unknown,
): readonly KnownExportFormat[] {
  const base: KnownExportFormat[] = ["txt", "markdown", "docx", "pdf", "epub"];
  return normalizeExportDocumentType(docType) === "screenplay"
    ? [...base, "fountain", "fdx", "json"]
    : [...base, "json"];
}

/**
 * Whether a format carries the document exactly for this document
 * type: JSON always; Fountain only for a screenplay (for anything
 * else it is not an offered format and proves nothing exact).
 */
export function isExactExportFormat(
  format: ExportHealthFormat,
  docType?: unknown,
): boolean {
  if (format === "json") return true;
  return (
    format === "fountain" &&
    normalizeExportDocumentType(docType) === "screenplay"
  );
}

/* ------------------------------------------------------------------ */
/* Outcomes and destinations                                           */
/* ------------------------------------------------------------------ */

/** How an export attempt ended, as reported by the caller. */
export type ExportOutcome = "succeeded" | "failed" | "cancelled" | "unknown";

/**
 * The outcome this layer acts on. A reported success with a
 * zero-byte file becomes "empty-file": the attempt finished, but
 * no usable copy exists, so it never counts as an export.
 */
export type EffectiveExportOutcome = ExportOutcome | "empty-file";

export const EXPORT_OUTCOMES: readonly ExportOutcome[] = [
  "succeeded",
  "failed",
  "cancelled",
  "unknown",
];

/** Normalize a free-form outcome/status string. */
export function normalizeExportOutcome(value: unknown): ExportOutcome {
  if (typeof value !== "string") return "unknown";
  const text = value.trim().toLowerCase();
  if (text === "") return "unknown";
  if (/(cancel|abort|dismiss|declin)/.test(text)) return "cancelled";
  if (/(fail|error|denied|reject|timeout|timed out)/.test(text)) return "failed";
  if (/(success|succeed|complete|done|shared|saved|exported|ok)/.test(text)) {
    return "succeeded";
  }
  return "unknown";
}

/** Where the exported copy went, when the caller recorded it. */
export type ExportDestination = "file" | "share" | "clipboard" | "print" | "unknown";

export const EXPORT_DESTINATIONS: readonly ExportDestination[] = [
  "file",
  "share",
  "clipboard",
  "print",
  "unknown",
];

const DESTINATION_LABEL: Record<ExportDestination, string> = {
  file: "saved file",
  share: "share sheet",
  clipboard: "clipboard",
  print: "print",
  unknown: "unknown destination",
};

export function exportDestinationLabel(destination: ExportDestination): string {
  return DESTINATION_LABEL[destination] ?? DESTINATION_LABEL.unknown;
}

/** Normalize a free-form destination string ("download", "email",
 *  "copy", …). Email/message sends fold onto "share": the copy left
 *  through another app either way. */
export function normalizeExportDestination(value: unknown): ExportDestination {
  if (typeof value !== "string") return "unknown";
  const text = value.trim().toLowerCase();
  if (text === "") return "unknown";
  if (/(clipboard|copy|paste)/.test(text)) return "clipboard";
  if (/(print|printer)/.test(text)) return "print";
  if (/(share|email|mail|message|send|airdrop|bluetooth)/.test(text)) return "share";
  if (/(file|download|save|disk|folder|device|local|drive|dropbox|cloud)/.test(text)) {
    return "file";
  }
  return "unknown";
}

/* ------------------------------------------------------------------ */
/* Export records                                                      */
/* ------------------------------------------------------------------ */

/**
 * One export attempt, as metadata only. Every field is optional and
 * structural: pass a coordinator's log entry, a share result
 * ({ shared }), or a JSON backup header ({ exportedAt }). A compile
 * or whole-library JSON export names several documents via
 * `documentIds`. Never put document content in here — this layer
 * neither needs nor reads it.
 */
export interface ExportRecordInput {
  documentId?: string;
  /** Alias for documentId. */
  docId?: string;
  /** Every document this export carries (compile / JSON backup). */
  documentIds?: readonly string[];
  format?: ExportHealthFormat | string;
  /** Alias for format (a MIME type is accepted). */
  mimeType?: string;
  filename?: string;
  /** When the export finished. Aliases accepted, first readable
   *  wins: exportedAt, completedAt, createdAt, at. */
  exportedAt?: ExportTimeInput;
  completedAt?: ExportTimeInput;
  createdAt?: ExportTimeInput;
  at?: ExportTimeInput;
  /**
   * The exported version's last-edit stamp, when the caller recorded
   * it. Currency is judged on this stamp rather than the export
   * time, so re-exporting an old snapshot does not read as current.
   */
  sourceUpdatedAt?: ExportTimeInput;
  outcome?: ExportOutcome | string;
  /** Alias for outcome. */
  status?: string;
  /** Explicit success flag; false is a failed attempt. */
  succeeded?: boolean;
  /** Share-sheet result; false means the share was cancelled. */
  shared?: boolean;
  destination?: ExportDestination | string;
  sizeBytes?: number;
  /** Alias for sizeBytes. */
  bytes?: number;
  wordCount?: number;
}

export interface NormalizedExportRecord {
  documentIds: readonly string[];
  format: ExportHealthFormat;
  filename: string | null;
  /** Epoch ms the export finished; null when no readable time. */
  at: number | null;
  /** Epoch ms of the exported version's last edit, when recorded. */
  sourceUpdatedAt: number | null;
  /** Outcome as reported (absent outcome reads as "succeeded"). */
  outcome: ExportOutcome;
  /** False when no outcome was recorded and success was assumed. */
  outcomeExplicit: boolean;
  /** Outcome after the zero-byte rule; only "succeeded" counts. */
  effectiveOutcome: EffectiveExportOutcome;
  destination: ExportDestination;
  sizeBytes: number | null;
  wordCount: number | null;
  /** Filename extension disagrees with the recorded format. */
  filenameFormatMismatch: boolean;
}

function cleanIds(values: readonly unknown[]): string[] {
  return [
    ...new Set(
      values.filter(
        (id): id is string => typeof id === "string" && id.trim() !== "",
      ).map((id) => id.trim()),
    ),
  ];
}

/** Defensive normalization of one record; never throws. A record
 *  with no readable time normalizes to `at: null` and is counted as
 *  undated by the summaries rather than silently dropped. */
export function normalizeExportRecord(
  input: ExportRecordInput | null | undefined,
): NormalizedExportRecord {
  const record = (input ?? {}) as ExportRecordInput;
  const format =
    record.format !== undefined
      ? normalizeExportFormat(record.format)
      : normalizeExportFormat(record.mimeType);
  const filename = cleanLabel(record.filename);

  let outcome: ExportOutcome;
  let outcomeExplicit: boolean;
  if (record.outcome !== undefined || record.status !== undefined) {
    outcome = normalizeExportOutcome(record.outcome ?? record.status);
    outcomeExplicit = true;
  } else if (typeof record.succeeded === "boolean") {
    outcome = record.succeeded ? "succeeded" : "failed";
    outcomeExplicit = true;
  } else if (typeof record.shared === "boolean") {
    outcome = record.shared ? "succeeded" : "cancelled";
    outcomeExplicit = true;
  } else {
    // A log entry with no outcome is read as a completed export.
    outcome = "succeeded";
    outcomeExplicit = false;
  }

  const sizeBytes =
    cleanCount(record.sizeBytes) ?? cleanCount(record.bytes);
  const effectiveOutcome: EffectiveExportOutcome =
    outcome === "succeeded" && sizeBytes === 0 ? "empty-file" : outcome;

  const filenameFormat =
    filename === null ? "unknown" : normalizeExportFormat(filename);

  return {
    documentIds: cleanIds([
      record.documentId,
      record.docId,
      ...(Array.isArray(record.documentIds) ? record.documentIds : []),
    ]),
    format,
    filename,
    at:
      parseExportTime(record.exportedAt) ??
      parseExportTime(record.completedAt) ??
      parseExportTime(record.createdAt) ??
      parseExportTime(record.at),
    sourceUpdatedAt: parseExportTime(record.sourceUpdatedAt),
    outcome,
    outcomeExplicit,
    effectiveOutcome,
    destination: normalizeExportDestination(record.destination),
    sizeBytes,
    wordCount: cleanCount(record.wordCount),
    filenameFormatMismatch:
      filename !== null &&
      filenameFormat !== "unknown" &&
      format !== "unknown" &&
      filenameFormat !== format,
  };
}

function normalizeRecords(
  exportsInput:
    | ExportRecordInput
    | readonly ExportRecordInput[]
    | null
    | undefined,
): NormalizedExportRecord[] {
  if (exportsInput === null || exportsInput === undefined) return [];
  const list = Array.isArray(exportsInput) ? exportsInput : [exportsInput];
  return list.map((record) => normalizeExportRecord(record));
}

/** Only an effective success is an export that exists. */
function countsAsExport(record: NormalizedExportRecord): boolean {
  return record.effectiveOutcome === "succeeded";
}

/* ------------------------------------------------------------------ */
/* Options                                                             */
/* ------------------------------------------------------------------ */

export interface ExportHealthOptions {
  /** Caller-owned clock (epoch ms / ISO / Date). Defaults to now. */
  now?: ExportTimeInput;
  /** Cap on individually listed documents (default 50, 0–500) and on
   *  the attention list (same cap). Counts are always complete. */
  maxListedDocuments?: number;
  /**
   * Judge currency only in these formats (e.g. ["pdf"] for "is the
   * reading copy current?"). History still covers every format.
   * Unreadable entries are dropped; if none are readable the filter
   * is ignored rather than judging against no formats at all.
   */
  formats?: readonly (ExportHealthFormat | string)[];
}

/** Resolve the format filter: null means "every format counts". */
export function resolveExportFormatFilter(
  options: ExportHealthOptions = {},
): readonly KnownExportFormat[] | null {
  if (!Array.isArray(options.formats)) return null;
  const formats = [
    ...new Set(
      options.formats
        .map((format) => normalizeExportFormat(format))
        .filter((format): format is KnownExportFormat => format !== "unknown"),
    ),
  ];
  return formats.length > 0 ? formats : null;
}

function resolveMaxListed(options: ExportHealthOptions): number {
  return Math.round(clamp(finiteOr(options.maxListedDocuments, 50), 0, 500));
}

/* ------------------------------------------------------------------ */
/* History summary                                                     */
/* ------------------------------------------------------------------ */

export interface ExportFormatHistory {
  format: ExportHealthFormat;
  label: string;
  fidelity: ExportFidelity;
  attemptCount: number;
  successfulCount: number;
  failedCount: number;
  cancelledCount: number;
  /** Distinct documents a successful export in this format names. */
  documentCount: number;
  latestSuccessfulAt: number | null;
  latestSuccessfulAgeMs: number | null;
  latestSuccessfulAgeLabel: string;
}

export interface ExportDestinationHistory {
  destination: ExportDestination;
  label: string;
  attemptCount: number;
  successfulCount: number;
  latestSuccessfulAt: number | null;
}

export interface ExportHistorySummary {
  /** Records supplied, readable or not. */
  recordCount: number;
  /** Effective successes — exports that exist. */
  successfulCount: number;
  failedCount: number;
  cancelledCount: number;
  /** Reported successes whose file was zero bytes. */
  emptyFileCount: number;
  /** Explicitly unknown outcomes (never counted as exports). */
  unknownOutcomeCount: number;
  /** Records whose outcome was recorded, not assumed. */
  explicitOutcomeCount: number;
  /** Successes among explicit outcomes, 0–1; null when none were
   *  explicit, so an assumed-success log never invents a rate. */
  explicitSuccessRate: number | null;
  /** Successful exports with no readable time. */
  undatedSuccessfulCount: number;
  /** Records with no readable time, any outcome. */
  unreadableCount: number;
  /** Dated records stamped ahead of the clock beyond tolerance. */
  futureDatedCount: number;
  /** Successful exports naming no document (history only; they
   *  cannot prove any document's currency). */
  unattributedSuccessfulCount: number;
  /** Successful exports carrying more than one document. */
  multiDocumentSuccessfulCount: number;
  /** Distinct documents named by a successful export. */
  distinctDocumentCount: number;
  /** Records identical in documents/format/time/outcome to an
   *  earlier record (a double-logged export, most likely). */
  duplicateCount: number;
  /** Records whose filename extension disagrees with the format. */
  filenameMismatchCount: number;
  latestSuccessfulAt: number | null;
  oldestSuccessfulAt: number | null;
  /** oldest → latest successful export, when at least two exist. */
  spanMs: number | null;
  /** Gaps between consecutive dated successes, oldest first. */
  gapsMs: readonly number[];
  medianGapMs: number | null;
  /** "about every 3 days" from the median gap; null under two. */
  cadenceLabel: string | null;
  /** Per-format history, most recent success first. */
  byFormat: readonly ExportFormatHistory[];
  /** Distinct known formats with a successful export. */
  successfulFormatCount: number;
  byDestination: readonly ExportDestinationHistory[];
  /** Bytes across sized successful exports; null when none sized. */
  totalSuccessfulBytes: number | null;
  sizedSuccessfulCount: number;
  /** True when some successful exports have no recorded size. */
  successfulBytesPartial: boolean;
  averageSuccessfulBytes: number | null;
  /** "12 exports in 4 formats; newest 3 hours ago" style line. */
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
  records: readonly NormalizedExportRecord[],
  now: number,
): ExportHistorySummary {
  const successful = records.filter(countsAsExport);
  const datedSuccessful = successful
    .filter(
      (record): record is NormalizedExportRecord & { at: number } =>
        record.at !== null,
    )
    .sort((a, b) => a.at - b.at);
  const times = datedSuccessful.map((record) => record.at);
  const gaps: number[] = [];
  for (let i = 1; i < times.length; i += 1) {
    gaps.push((times[i] as number) - (times[i - 1] as number));
  }
  const medianGapMs = median(gaps);

  const explicit = records.filter((record) => record.outcomeExplicit);
  const explicitSuccesses = explicit.filter(
    (record) => record.effectiveOutcome === "succeeded",
  ).length;

  const seen = new Set<string>();
  let duplicateCount = 0;
  for (const record of records) {
    const key = [
      [...record.documentIds].sort().join(","),
      record.format,
      record.at ?? "undated",
      record.effectiveOutcome,
    ].join("|");
    if (seen.has(key)) duplicateCount += 1;
    else seen.add(key);
  }

  const formatMap = new Map<ExportHealthFormat, ExportFormatHistory & { documents: Set<string> }>();
  for (const record of records) {
    let entry = formatMap.get(record.format);
    if (entry === undefined) {
      entry = {
        format: record.format,
        label: exportFormatLabel(record.format),
        fidelity: exportFormatInfo(record.format).fidelity,
        attemptCount: 0,
        successfulCount: 0,
        failedCount: 0,
        cancelledCount: 0,
        documentCount: 0,
        latestSuccessfulAt: null,
        latestSuccessfulAgeMs: null,
        latestSuccessfulAgeLabel: "never",
        documents: new Set<string>(),
      };
      formatMap.set(record.format, entry);
    }
    entry.attemptCount += 1;
    if (record.effectiveOutcome === "succeeded") {
      entry.successfulCount += 1;
      for (const id of record.documentIds) entry.documents.add(id);
      if (
        record.at !== null &&
        (entry.latestSuccessfulAt === null || record.at > entry.latestSuccessfulAt)
      ) {
        entry.latestSuccessfulAt = record.at;
      }
    } else if (record.effectiveOutcome === "failed") {
      entry.failedCount += 1;
    } else if (record.effectiveOutcome === "cancelled") {
      entry.cancelledCount += 1;
    }
  }
  const byFormat = [...formatMap.values()]
    .map(({ documents, ...entry }) => ({
      ...entry,
      documentCount: documents.size,
      latestSuccessfulAgeMs:
        entry.latestSuccessfulAt === null ? null : now - entry.latestSuccessfulAt,
      latestSuccessfulAgeLabel: formatExportAge(
        entry.latestSuccessfulAt === null ? null : now - entry.latestSuccessfulAt,
      ),
    }))
    .sort(
      (a, b) =>
        (b.latestSuccessfulAt ?? -1) - (a.latestSuccessfulAt ?? -1) ||
        b.successfulCount - a.successfulCount,
    );

  const destinationMap = new Map<ExportDestination, ExportDestinationHistory>();
  for (const record of records) {
    let entry = destinationMap.get(record.destination);
    if (entry === undefined) {
      entry = {
        destination: record.destination,
        label: exportDestinationLabel(record.destination),
        attemptCount: 0,
        successfulCount: 0,
        latestSuccessfulAt: null,
      };
      destinationMap.set(record.destination, entry);
    }
    entry.attemptCount += 1;
    if (countsAsExport(record)) {
      entry.successfulCount += 1;
      if (
        record.at !== null &&
        (entry.latestSuccessfulAt === null || record.at > entry.latestSuccessfulAt)
      ) {
        entry.latestSuccessfulAt = record.at;
      }
    }
  }
  const byDestination = [...destinationMap.values()].sort(
    (a, b) => b.successfulCount - a.successfulCount || b.attemptCount - a.attemptCount,
  );

  const sized = successful.filter((record) => record.sizeBytes !== null);
  const totalSuccessfulBytes =
    sized.length > 0
      ? sized.reduce((sum, record) => sum + (record.sizeBytes as number), 0)
      : null;
  const latestSuccessfulAt =
    times.length > 0 ? (times[times.length - 1] as number) : null;
  const oldestSuccessfulAt = times.length > 0 ? (times[0] as number) : null;
  const successfulFormatCount = byFormat.filter(
    (entry) => entry.format !== "unknown" && entry.successfulCount > 0,
  ).length;

  const label =
    successful.length === 0
      ? records.length === 0
        ? "No exports on record"
        : `${plural(records.length, "export attempt", "export attempts")} on record, none completed`
      : `${plural(successful.length, "export", "exports")} in ${successfulFormatCount === 0 ? "an unknown format" : plural(successfulFormatCount, "format", "formats")}${latestSuccessfulAt === null ? ", none dated" : `; newest ${formatExportAge(now - latestSuccessfulAt)}`}`;

  return {
    recordCount: records.length,
    successfulCount: successful.length,
    failedCount: records.filter((r) => r.effectiveOutcome === "failed").length,
    cancelledCount: records.filter((r) => r.effectiveOutcome === "cancelled").length,
    emptyFileCount: records.filter((r) => r.effectiveOutcome === "empty-file").length,
    unknownOutcomeCount: records.filter((r) => r.effectiveOutcome === "unknown").length,
    explicitOutcomeCount: explicit.length,
    explicitSuccessRate:
      explicit.length > 0 ? explicitSuccesses / explicit.length : null,
    undatedSuccessfulCount: successful.filter((r) => r.at === null).length,
    unreadableCount: records.filter((r) => r.at === null).length,
    futureDatedCount: records.filter(
      (r) => r.at !== null && r.at - now > EXPORT_CLOCK_SKEW_TOLERANCE_MS,
    ).length,
    unattributedSuccessfulCount: successful.filter(
      (r) => r.documentIds.length === 0,
    ).length,
    multiDocumentSuccessfulCount: successful.filter(
      (r) => r.documentIds.length > 1,
    ).length,
    distinctDocumentCount: new Set(successful.flatMap((r) => r.documentIds)).size,
    duplicateCount,
    filenameMismatchCount: records.filter((r) => r.filenameFormatMismatch).length,
    latestSuccessfulAt,
    oldestSuccessfulAt,
    spanMs:
      latestSuccessfulAt !== null &&
      oldestSuccessfulAt !== null &&
      datedSuccessful.length >= 2
        ? latestSuccessfulAt - oldestSuccessfulAt
        : null,
    gapsMs: gaps,
    medianGapMs,
    cadenceLabel:
      medianGapMs === null ? null : `about every ${formatBackupDuration(medianGapMs)}`,
    byFormat,
    successfulFormatCount,
    byDestination,
    totalSuccessfulBytes,
    sizedSuccessfulCount: sized.length,
    successfulBytesPartial: sized.length > 0 && sized.length < successful.length,
    averageSuccessfulBytes:
      totalSuccessfulBytes === null
        ? null
        : Math.round(totalSuccessfulBytes / sized.length),
    label,
  };
}

/** History of every known export attempt: outcomes, formats,
 *  destinations, sizes, cadence. */
export function summarizeExportHistory(
  exportsInput:
    | ExportRecordInput
    | readonly ExportRecordInput[]
    | null
    | undefined,
  options: ExportHealthOptions = {},
): ExportHistorySummary {
  return summarizeHistory(normalizeRecords(exportsInput), resolveNow(options.now));
}

/* ------------------------------------------------------------------ */
/* Per-document currency                                               */
/* ------------------------------------------------------------------ */

/** A current-library document, structurally: VersoDocument and
 *  DocumentSummary both fit. Private is read from metadata.private
 *  (contract.ts) or an explicit flag; either marks the title as
 *  never-to-list. */
export interface ExportLibraryDocumentInput {
  id?: string;
  title?: string;
  docType?: string;
  createdAt?: ExportTimeInput;
  updatedAt?: ExportTimeInput;
  wordCount?: number;
  isPrivate?: boolean;
  metadata?: { private?: boolean } | null;
}

/**
 * Currency of one document's exported copies:
 * - current:        a successful export holds the latest edit.
 * - behind-edits:   exported, then edited since.
 * - never-exported: no successful export names this document
 *                   (failed/cancelled attempts do not change this).
 * - unknown:        an export exists but currency cannot be judged
 *                   (undated export, or no readable edit time).
 * - empty:          no words and never exported — nothing to export
 *                   yet, not a gap. (An emptied document edited
 *                   after an export is "behind-edits", not empty:
 *                   the export still holds the old words.)
 */
export type DocumentExportState =
  | "current"
  | "behind-edits"
  | "never-exported"
  | "unknown"
  | "empty";

export interface DocumentExportAssessment {
  id: string | null;
  /** Null for private documents (never listed) and untitled ones. */
  title: string | null;
  isPrivate: boolean;
  docType: string | null;
  /** True only when a word count of 0 was supplied. */
  isEmpty: boolean;
  wordCount: number | null;
  updatedAt: number | null;
  state: DocumentExportState;
  /** Successful exports naming this document (dated and undated). */
  exportCount: number;
  attemptCount: number;
  failedAttemptCount: number;
  cancelledAttemptCount: number;
  /** Newest dated successful export, any counted format. */
  latestExportAt: number | null;
  latestExportAgeMs: number | null;
  latestExportAgeLabel: string;
  latestExportFormat: ExportHealthFormat | null;
  /** Edit stamp of the newest exported version (sourceUpdatedAt
   *  when recorded, else the export time). */
  exportedVersionAt: number | null;
  /** How far the document has moved past its newest exported
   *  version (updatedAt − exportedVersionAt); null unless behind. */
  editLagMs: number | null;
  /** Formats with a successful export, export-menu order. */
  exportedFormats: readonly ExportHealthFormat[];
  /** Formats whose newest version is exported. */
  currentFormats: readonly KnownExportFormat[];
  /** Formats exported, but edited since. */
  behindFormats: readonly KnownExportFormat[];
  /** Formats exported only in undated records. */
  undatedFormats: readonly KnownExportFormat[];
  /** Applicable formats never successfully exported. */
  neverFormats: readonly KnownExportFormat[];
  hasCurrentExactExport: boolean;
  hasCurrentRoundTripExport: boolean;
  /** Newest attempt of any outcome, when dated. */
  lastAttemptAt: number | null;
  lastAttemptOutcome: EffectiveExportOutcome | null;
  /** Chip form: "Exported · current", "Export behind edits", … */
  shortLabel: string;
  /** "Current as PDF, exported 3 hours ago" style line. */
  label: string;
}

interface NormalizedDocument {
  id: string | null;
  title: string | null;
  isPrivate: boolean;
  docType: string | null;
  updatedAt: number | null;
  wordCount: number | null;
}

function normalizeDocument(input: ExportLibraryDocumentInput): NormalizedDocument {
  const doc = (input ?? {}) as ExportLibraryDocumentInput;
  const isPrivate = doc.isPrivate === true || doc.metadata?.private === true;
  return {
    id: typeof doc.id === "string" && doc.id.trim() !== "" ? doc.id.trim() : null,
    title: isPrivate ? null : cleanLabel(doc.title),
    isPrivate,
    docType: normalizeExportDocumentType(doc.docType),
    updatedAt: parseExportTime(doc.updatedAt),
    wordCount: cleanCount(doc.wordCount),
  };
}

function inMenuOrder(
  formats: Iterable<ExportHealthFormat>,
): ExportHealthFormat[] {
  const present = new Set(formats);
  return EXPORT_HEALTH_FORMATS.filter((format) => present.has(format));
}

function assessDocument(
  doc: NormalizedDocument,
  records: readonly NormalizedExportRecord[],
  now: number,
  formatFilter: readonly KnownExportFormat[] | null,
): DocumentExportAssessment {
  const mine =
    doc.id === null
      ? []
      : records.filter((record) => record.documentIds.includes(doc.id as string));
  const counted = (record: NormalizedExportRecord): boolean =>
    formatFilter === null ||
    (record.format !== "unknown" && formatFilter.includes(record.format));
  const successful = mine.filter((record) => countsAsExport(record) && counted(record));
  const datedSuccessful = successful
    .filter(
      (record): record is NormalizedExportRecord & { at: number } =>
        record.at !== null,
    )
    .sort((a, b) => a.at - b.at);
  const latest =
    datedSuccessful.length > 0
      ? (datedSuccessful[datedSuccessful.length - 1] as typeof datedSuccessful[number])
      : null;

  const versionAt = (record: NormalizedExportRecord & { at: number }): number =>
    record.sourceUpdatedAt ?? record.at;
  const exportedVersionAt =
    datedSuccessful.length > 0
      ? Math.max(...datedSuccessful.map(versionAt))
      : null;

  const applicable = exportFormatsForDocumentType(doc.docType).filter(
    (format) => formatFilter === null || formatFilter.includes(format),
  );
  const exportedFormats = inMenuOrder(successful.map((r) => r.format));
  const currentFormats: KnownExportFormat[] = [];
  const behindFormats: KnownExportFormat[] = [];
  const undatedFormats: KnownExportFormat[] = [];
  for (const format of applicable) {
    const inFormat = successful.filter((record) => record.format === format);
    if (inFormat.length === 0) continue;
    const dated = inFormat.filter(
      (record): record is NormalizedExportRecord & { at: number } =>
        record.at !== null,
    );
    if (dated.length === 0) {
      undatedFormats.push(format);
    } else if (
      doc.updatedAt !== null &&
      dated.some((record) => versionAt(record) >= (doc.updatedAt as number))
    ) {
      currentFormats.push(format);
    } else if (doc.updatedAt !== null) {
      behindFormats.push(format);
    }
    // No readable edit time: the format is exported, but neither
    // current nor behind can be claimed for it.
  }
  const neverFormats = applicable.filter(
    (format) => !exportedFormats.includes(format),
  );

  const isEmpty = doc.wordCount === 0;
  let state: DocumentExportState;
  if (successful.length === 0) {
    state = isEmpty ? "empty" : "never-exported";
  } else if (doc.updatedAt === null || datedSuccessful.length === 0) {
    state = "unknown";
  } else if (
    exportedVersionAt !== null &&
    exportedVersionAt >= doc.updatedAt
  ) {
    state = "current";
  } else {
    state = "behind-edits";
  }

  const datedAttempts = mine
    .filter(
      (record): record is NormalizedExportRecord & { at: number } =>
        record.at !== null,
    )
    .sort((a, b) => a.at - b.at);
  const lastAttempt =
    datedAttempts.length > 0
      ? (datedAttempts[datedAttempts.length - 1] as typeof datedAttempts[number])
      : null;

  const latestExportAgeMs = latest === null ? null : now - latest.at;
  const latestFormatLabel =
    latest === null ? null : exportFormatLabel(latest.format);
  let shortLabel: string;
  let label: string;
  switch (state) {
    case "current":
      shortLabel = "Exported · current";
      label = `Current as ${latestFormatLabel}, exported ${formatExportAge(latestExportAgeMs)}`;
      break;
    case "behind-edits":
      shortLabel = "Export behind edits";
      label = `Exported as ${latestFormatLabel} ${formatExportAge(latestExportAgeMs)}, edited since`;
      break;
    case "never-exported":
      shortLabel = "No export";
      label =
        mine.length > 0
          ? "No completed export yet (attempts on record did not finish)"
          : "Never exported";
      break;
    case "unknown":
      shortLabel = "Export currency unknown";
      label =
        datedSuccessful.length === 0
          ? "Exported, but the export has no readable date"
          : "Exported, but the document has no readable edit time";
      break;
    case "empty":
    default:
      shortLabel = "Nothing to export";
      label = "Empty document, never exported";
      break;
  }

  return {
    id: doc.id,
    title: doc.title,
    isPrivate: doc.isPrivate,
    docType: doc.docType,
    isEmpty,
    wordCount: doc.wordCount,
    updatedAt: doc.updatedAt,
    state,
    exportCount: successful.length,
    attemptCount: mine.length,
    failedAttemptCount: mine.filter(
      (r) => r.effectiveOutcome === "failed" || r.effectiveOutcome === "empty-file",
    ).length,
    cancelledAttemptCount: mine.filter((r) => r.effectiveOutcome === "cancelled").length,
    latestExportAt: latest?.at ?? null,
    latestExportAgeMs,
    latestExportAgeLabel: formatExportAge(latestExportAgeMs),
    latestExportFormat: latest?.format ?? null,
    exportedVersionAt,
    editLagMs:
      state === "behind-edits" &&
      doc.updatedAt !== null &&
      exportedVersionAt !== null
        ? doc.updatedAt - exportedVersionAt
        : null,
    exportedFormats,
    currentFormats,
    behindFormats,
    undatedFormats,
    neverFormats,
    hasCurrentExactExport: currentFormats.some((format) =>
      isExactExportFormat(format, doc.docType),
    ),
    hasCurrentRoundTripExport: currentFormats.some(
      (format) => exportFormatInfo(format).roundTrips,
    ),
    lastAttemptAt: lastAttempt?.at ?? null,
    lastAttemptOutcome: lastAttempt?.effectiveOutcome ?? null,
    shortLabel,
    label,
  };
}

export interface DocumentExportDescription extends DocumentExportAssessment {
  headline: string;
  detail: string;
  /** One factual next step, or null. Never a nag. */
  suggestion: string | null;
  applicableFormats: readonly KnownExportFormat[];
  formatFilter: readonly KnownExportFormat[] | null;
  now: number;
}

/** Currency of one document's exported copies, with copy a panel
 *  can render verbatim. */
export function describeDocumentExport(
  document: ExportLibraryDocumentInput,
  exportsInput?:
    | ExportRecordInput
    | readonly ExportRecordInput[]
    | null,
  options: ExportHealthOptions = {},
): DocumentExportDescription {
  const now = resolveNow(options.now);
  const formatFilter = resolveExportFormatFilter(options);
  const doc = normalizeDocument(document ?? {});
  const assessment = assessDocument(
    doc,
    normalizeRecords(exportsInput),
    now,
    formatFilter,
  );
  const name = assessment.title ?? "This document";

  let headline: string;
  let detail: string;
  let suggestion: string | null = null;
  switch (assessment.state) {
    case "current": {
      headline = `${name} is exported and current`;
      // currentFormats is empty when the only current export is in
      // a format this layer cannot name; say so instead of leaving
      // a blank where the format belongs.
      const formats =
        assessment.currentFormats.length > 0
          ? assessment.currentFormats
              .map((format) => exportFormatLabel(format))
              .join(", ")
          : "unknown-format";
      detail = `The latest edit is in a ${formats} export from ${assessment.latestExportAgeLabel}.${assessment.hasCurrentExactExport ? "" : " No current export carries the document exactly; a JSON backup export would."}`;
      if (!assessment.hasCurrentExactExport) {
        suggestion =
          "A JSON backup export would also carry the exact document, not just a reading copy.";
      }
      break;
    }
    case "behind-edits":
      headline = `${name} has edits since its last export`;
      detail = `Last exported as ${exportFormatLabel(assessment.latestExportFormat ?? "unknown")} ${assessment.latestExportAgeLabel}; the document was edited ${assessment.editLagMs === null ? "since" : `${formatBackupDuration(assessment.editLagMs)} after that version`}.`;
      suggestion = "Re-exporting would bring the exported copy up to date.";
      break;
    case "never-exported":
      headline = `${name} has never been exported`;
      detail =
        assessment.attemptCount > 0
          ? `${plural(assessment.attemptCount, "export attempt is", "export attempts are")} on record, none completed.`
          : "No export of this document is on record.";
      suggestion = "Exporting would put a copy of this document outside the app.";
      break;
    case "unknown":
      headline = `${name} was exported; currency is unknown`;
      detail = `${assessment.label}.`;
      break;
    case "empty":
    default:
      headline = `${name} is empty`;
      detail = "There is nothing to export yet.";
      break;
  }

  return {
    ...assessment,
    headline,
    detail,
    suggestion,
    applicableFormats: exportFormatsForDocumentType(doc.docType).filter(
      (format) => formatFilter === null || formatFilter.includes(format),
    ),
    formatFilter,
    now,
  };
}

/* ------------------------------------------------------------------ */
/* Library coverage                                                    */
/* ------------------------------------------------------------------ */

export interface ExportCoverage {
  /** Documents in the current library; null when none was supplied. */
  libraryDocumentCount: number | null;
  /** Library entries dropped as duplicate ids (latest edit kept). */
  duplicateDocumentCount: number;
  currentCount: number;
  behindCount: number;
  neverCount: number;
  unknownCount: number;
  /** Empty and never exported — not a gap. */
  emptyCount: number;
  privateCount: number;
  /** Current documents with an exact-format current export. */
  currentExactCount: number;
  /** Current documents with no exact current export (reading or
   *  document copies only). */
  currentWithoutExactCount: number;
  /** Current documents with a re-importable current export. */
  currentRoundTripCount: number;
  /** Words in behind/never documents, when counts were supplied;
   *  null when none were. Partial when some counts are missing. */
  gapWordCount: number | null;
  gapWordCountPartial: boolean;
  /** Newest edit among behind/never documents. */
  newestGapEditAt: number | null;
  /** Oldest edit not yet in an export (behind/never). */
  oldestGapEditAt: number | null;
  /** Successful exports naming documents outside the library
   *  (deleted since, or from another device). */
  orphanSuccessfulCount: number;
  /** Assessments in library order, capped by maxListedDocuments. */
  documents: readonly DocumentExportAssessment[];
  omittedDocumentCount: number;
  /** Behind/never/unknown documents, gaps first then newest edit,
   *  capped by maxListedDocuments. Private titles are null. */
  attentionDocuments: readonly DocumentExportAssessment[];
  omittedAttentionCount: number;
  /** True only when every non-empty document is known current. */
  fullyCurrent: boolean;
}

function describeCoverage(
  documents: readonly NormalizedDocument[] | null,
  duplicateDocumentCount: number,
  records: readonly NormalizedExportRecord[],
  now: number,
  formatFilter: readonly KnownExportFormat[] | null,
  maxListed: number,
): ExportCoverage {
  const empty: ExportCoverage = {
    libraryDocumentCount: documents === null ? null : documents.length,
    duplicateDocumentCount,
    currentCount: 0,
    behindCount: 0,
    neverCount: 0,
    unknownCount: 0,
    emptyCount: 0,
    privateCount: 0,
    currentExactCount: 0,
    currentWithoutExactCount: 0,
    currentRoundTripCount: 0,
    gapWordCount: null,
    gapWordCountPartial: false,
    newestGapEditAt: null,
    oldestGapEditAt: null,
    orphanSuccessfulCount: 0,
    documents: [],
    omittedDocumentCount: 0,
    attentionDocuments: [],
    omittedAttentionCount: 0,
    fullyCurrent: false,
  };
  if (documents === null) return empty;

  const assessments = documents.map((doc) =>
    assessDocument(doc, records, now, formatFilter),
  );
  const byState = (state: DocumentExportState): DocumentExportAssessment[] =>
    assessments.filter((assessment) => assessment.state === state);
  const gaps = assessments.filter(
    (assessment) =>
      assessment.state === "behind-edits" ||
      assessment.state === "never-exported",
  );
  const gapWordsKnown = gaps.filter((assessment) => assessment.wordCount !== null);
  const gapEditTimes = gaps
    .map((assessment) => assessment.updatedAt)
    .filter((at): at is number => at !== null);
  const libraryIds = new Set(
    documents.map((doc) => doc.id).filter((id): id is string => id !== null),
  );
  const stateRank: Record<DocumentExportState, number> = {
    "behind-edits": 0,
    "never-exported": 0,
    unknown: 1,
    current: 2,
    empty: 2,
  };
  const attention = assessments
    .filter(
      (assessment) =>
        assessment.state === "behind-edits" ||
        assessment.state === "never-exported" ||
        assessment.state === "unknown",
    )
    .sort(
      (a, b) =>
        stateRank[a.state] - stateRank[b.state] ||
        (b.updatedAt ?? 0) - (a.updatedAt ?? 0),
    );
  const current = byState("current");

  return {
    libraryDocumentCount: documents.length,
    duplicateDocumentCount,
    currentCount: current.length,
    behindCount: byState("behind-edits").length,
    neverCount: byState("never-exported").length,
    unknownCount: byState("unknown").length,
    emptyCount: byState("empty").length,
    privateCount: assessments.filter((assessment) => assessment.isPrivate).length,
    currentExactCount: current.filter((a) => a.hasCurrentExactExport).length,
    currentWithoutExactCount: current.filter((a) => !a.hasCurrentExactExport).length,
    currentRoundTripCount: current.filter((a) => a.hasCurrentRoundTripExport).length,
    gapWordCount:
      gapWordsKnown.length > 0
        ? gapWordsKnown.reduce((sum, a) => sum + (a.wordCount as number), 0)
        : null,
    gapWordCountPartial:
      gapWordsKnown.length > 0 && gapWordsKnown.length < gaps.length,
    newestGapEditAt: gapEditTimes.length > 0 ? Math.max(...gapEditTimes) : null,
    oldestGapEditAt: gapEditTimes.length > 0 ? Math.min(...gapEditTimes) : null,
    orphanSuccessfulCount: records.filter(
      (record) =>
        countsAsExport(record) &&
        record.documentIds.length > 0 &&
        record.documentIds.every((id) => !libraryIds.has(id)),
    ).length,
    documents: assessments.slice(0, maxListed),
    omittedDocumentCount: Math.max(0, assessments.length - maxListed),
    attentionDocuments: attention.slice(0, maxListed),
    omittedAttentionCount: Math.max(0, attention.length - maxListed),
    fullyCurrent:
      documents.length > 0 &&
      gaps.length === 0 &&
      byState("unknown").length === 0 &&
      current.length > 0,
  };
}

/* ------------------------------------------------------------------ */
/* Whole-picture description                                           */
/* ------------------------------------------------------------------ */

/**
 * The combined standing. Note "all-current" says the latest edits
 * have left the app in some format — it does not claim an exact or
 * recoverable copy exists; that split is in the coverage counts
 * and, when it matters, the suggestion.
 */
export type ExportStanding =
  | "nothing-to-export"
  | "no-exports-yet"
  | "all-current"
  | "exports-behind-edits"
  | "some-never-exported"
  | "never-and-behind"
  | "currency-partly-unknown"
  | "history-only";

export interface ExportHealthInput {
  /** Every known export attempt, one attempt, or none. */
  exports?: ExportRecordInput | readonly ExportRecordInput[] | null;
  /** Current library documents, when coverage should be judged.
   *  Omit for a history-only description. */
  documents?: readonly ExportLibraryDocumentInput[] | null;
  /** Convenience when no log is kept: the most recent export.
   *  Used only when `exports` holds no records at all. */
  lastExport?: ExportRecordInput | null;
}

export interface ExportHealthDescription {
  standing: ExportStanding;
  /** One line a panel can render verbatim. */
  headline: string;
  /** Supporting sentences: coverage, formats, caveats. */
  detail: string;
  /** One factual next step, or null when none is useful. Never a nag. */
  suggestion: string | null;
  /** Chip form: "Exports · current" / "No exports" / … */
  shortLabel: string;
  coverage: ExportCoverage;
  history: ExportHistorySummary;
  /** Caveats worth surfacing: future stamps, undated or zero-byte
   *  records, unattributed/orphan exports, unknown edit times. */
  notes: readonly string[];
  formatFilter: readonly KnownExportFormat[] | null;
  /** The clock this description was computed against. */
  now: number;
}

/**
 * The whole picture: per-document currency over the library,
 * format fidelity of what is current, and export history,
 * combined into a standing + headline/detail/suggestion a panel
 * can render verbatim. Pure and total — corrupt input degrades,
 * never throws.
 */
export function describeExportHealth(
  input: ExportHealthInput = {},
  options: ExportHealthOptions = {},
): ExportHealthDescription {
  const now = resolveNow(options.now);
  const formatFilter = resolveExportFormatFilter(options);
  const maxListed = resolveMaxListed(options);
  const safeInput = (input ?? {}) as ExportHealthInput;

  let records = normalizeRecords(safeInput.exports);
  if (records.length === 0 && safeInput.lastExport) {
    records = [normalizeExportRecord(safeInput.lastExport)];
  }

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

  const coverage = describeCoverage(
    documents,
    duplicateDocumentCount,
    records,
    now,
    formatFilter,
    maxListed,
  );
  const history = summarizeHistory(records, now);

  const notes: string[] = [];
  if (formatFilter !== null) {
    notes.push(
      `Currency is judged only in ${formatFilter.map((f) => exportFormatLabel(f)).join(", ")}; other formats still appear in the history.`,
    );
  }
  if (history.futureDatedCount > 0) {
    notes.push(
      `${plural(history.futureDatedCount, "export is", "exports are")} dated in the future, which usually means a device clock is off.`,
    );
  }
  if (history.undatedSuccessfulCount > 0) {
    notes.push(
      `${plural(history.undatedSuccessfulCount, "completed export has", "completed exports have")} no readable date, so currency cannot be judged from ${history.undatedSuccessfulCount === 1 ? "it" : "them"}.`,
    );
  }
  if (history.emptyFileCount > 0) {
    notes.push(
      `${plural(history.emptyFileCount, "export produced", "exports produced")} a zero-byte file and ${history.emptyFileCount === 1 ? "does" : "do"} not count as a copy.`,
    );
  }
  if (history.unknownOutcomeCount > 0) {
    notes.push(
      `${plural(history.unknownOutcomeCount, "export attempt has", "export attempts have")} an unknown outcome and ${history.unknownOutcomeCount === 1 ? "is" : "are"} not counted as completed.`,
    );
  }
  if (history.filenameMismatchCount > 0) {
    notes.push(
      `${plural(history.filenameMismatchCount, "export filename disagrees", "export filenames disagree")} with the recorded format.`,
    );
  }
  if (history.unattributedSuccessfulCount > 0 && documents !== null) {
    notes.push(
      `${plural(history.unattributedSuccessfulCount, "completed export names", "completed exports name")} no document, so ${history.unattributedSuccessfulCount === 1 ? "it" : "they"} cannot prove any document's currency.`,
    );
  }
  if (coverage.orphanSuccessfulCount > 0) {
    notes.push(
      `${plural(coverage.orphanSuccessfulCount, "completed export names", "completed exports name")} documents no longer in the library.`,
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

  const hasLibrary = documents !== null;
  const { currentCount, behindCount, neverCount, unknownCount, emptyCount } =
    coverage;
  const gapCount = behindCount + neverCount;

  let standing: ExportStanding;
  if (!hasLibrary) standing = "history-only";
  else if (currentCount === 0 && gapCount === 0 && unknownCount === 0) {
    standing = "nothing-to-export";
  } else if (currentCount === 0 && behindCount === 0 && unknownCount === 0) {
    standing = "no-exports-yet";
  } else if (behindCount > 0 && neverCount > 0) standing = "never-and-behind";
  else if (behindCount > 0) standing = "exports-behind-edits";
  else if (neverCount > 0) standing = "some-never-exported";
  else if (unknownCount > 0) standing = "currency-partly-unknown";
  else standing = "all-current";

  let headline: string;
  switch (standing) {
    case "nothing-to-export":
      headline =
        (coverage.libraryDocumentCount ?? 0) === 0
          ? "Nothing to export yet"
          : "Nothing to export yet — every document is empty";
      break;
    case "no-exports-yet":
      headline = "No document has been exported yet";
      break;
    case "all-current":
      headline =
        coverage.currentWithoutExactCount === 0
          ? "Every document is exported and current"
          : "Every document is exported and current in some format";
      break;
    case "exports-behind-edits":
      headline = `${plural(behindCount, "document has", "documents have")} edits since ${behindCount === 1 ? "its" : "their"} last export`;
      break;
    case "some-never-exported":
      headline = `${plural(neverCount, "document has", "documents have")} never been exported`;
      break;
    case "never-and-behind":
      headline = `${plural(neverCount, "document", "documents")} never exported, ${plural(behindCount, "document", "documents")} edited since exporting`;
      break;
    case "currency-partly-unknown":
      headline = "Export currency is partly unknown";
      break;
    case "history-only":
    default:
      headline =
        history.successfulCount === 0
          ? "No exports on record"
          : `Last export ${formatExportAge(history.latestSuccessfulAt === null ? null : now - history.latestSuccessfulAt)}`;
      break;
  }

  const detailParts: string[] = [];
  if (standing === "nothing-to-export") {
    detailParts.push(
      (coverage.libraryDocumentCount ?? 0) === 0
        ? "The library is empty, so there is nothing an export would carry yet."
        : "Every document is empty, so there is nothing an export would carry yet.",
    );
  } else if (hasLibrary) {
    const judged = currentCount + gapCount + unknownCount;
    if (judged > 0) {
      detailParts.push(
        `${formatCount(currentCount)} of ${plural(judged, "document", "documents")} ${judged === 1 ? "is" : "are"} current in an exported copy${emptyCount > 0 ? ` (${plural(emptyCount, "empty document", "empty documents")} not counted)` : ""}.`,
      );
    }
    if (coverage.currentWithoutExactCount > 0) {
      detailParts.push(
        `${plural(coverage.currentWithoutExactCount, "current document has", "current documents have")} no exact-format copy — the exported file is a reading or document copy, not the document itself.`,
      );
    }
    if (gapCount > 0 && coverage.gapWordCount !== null && coverage.gapWordCount > 0) {
      detailParts.push(
        `The ${plural(gapCount, "document", "documents")} not current ${gapCount === 1 ? "holds" : "hold"} ${coverage.gapWordCountPartial ? "at least " : ""}${plural(coverage.gapWordCount, "word", "words")}.`,
      );
    }
    if (unknownCount > 0 && standing !== "currency-partly-unknown") {
      detailParts.push(
        `Currency is unknown for ${plural(unknownCount, "document", "documents")} with undated exports or unreadable edit times.`,
      );
    }
    if (history.successfulCount > 0) {
      detailParts.push(`${history.label}.`);
    }
  } else {
    detailParts.push(`${history.label}.`);
    if (history.cadenceLabel !== null) {
      detailParts.push(`Exports have been made ${history.cadenceLabel}.`);
    }
    if (history.failedCount + history.cancelledCount > 0) {
      detailParts.push(
        `${plural(history.failedCount + history.cancelledCount, "attempt", "attempts")} did not finish and ${history.failedCount + history.cancelledCount === 1 ? "is" : "are"} not counted as exports.`,
      );
    }
  }

  let suggestion: string | null = null;
  if (standing === "no-exports-yet") {
    suggestion = `Exporting would put ${plural(neverCount, "document", "documents")} into files outside the app.`;
  } else if (standing === "exports-behind-edits") {
    suggestion = `Re-exporting would bring the ${plural(behindCount, "document", "documents")} edited since exporting up to date.`;
  } else if (standing === "some-never-exported" || standing === "never-and-behind") {
    suggestion = `Exporting the ${plural(gapCount, "document", "documents")} not current would bring every document's latest edit outside the app.`;
  } else if (
    standing === "all-current" &&
    coverage.currentWithoutExactCount > 0
  ) {
    suggestion =
      "A JSON backup export would also carry the exact documents, not just reading copies.";
  }

  const shortLabel =
    standing === "all-current"
      ? "Exports · current"
      : standing === "nothing-to-export"
        ? "Nothing to export"
        : standing === "no-exports-yet"
          ? "No exports"
          : standing === "history-only"
            ? history.successfulCount === 0
              ? "No exports"
              : `Export · ${formatExportAgeShort(history.latestSuccessfulAt === null ? null : now - history.latestSuccessfulAt)}`
            : `Exports · ${formatCount(gapCount + unknownCount)} not current`;

  return {
    standing,
    headline,
    detail: detailParts.join(" "),
    suggestion,
    shortLabel,
    coverage,
    history,
    notes,
    formatFilter,
    now,
  };
}
