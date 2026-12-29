// VersoPad wave8 lane4 — dictation capture model (foundation).
//
// B15 dictation correction (docs/PLAN-M10-M15-DETAILED.md), model
// layer only: no UI, no microphone, and NO speech recognition.
// VersoPad does not transcribe audio in this module and nothing
// here pretends to: a transcript arrives from a source the caller
// names honestly — the platform speech service when the device
// offers one, an external transcript the writer brings, or manual
// entry (typed/pasted) — and this module keeps, flags, corrects,
// and commits it. Confidence and alternates exist only when the
// source supplied them; a missing confidence is "unknown", never
// estimated, and no copy here claims accuracy.
//
// Correction-first, by construction:
//   - The raw transcript of every segment is kept verbatim and is
//     never rewritten. Corrections (alternate chosen, manual edit,
//     cleanup accepted, re-dictation) change the working text and
//     are recorded with before/after; reverting to raw is always
//     one call.
//   - The review queue surfaces what needs the writer first:
//     unreviewed segments before reviewed ones, interim and
//     low/unknown-confidence before confident ones, in spoken
//     order within a tier. Document order is never disturbed —
//     the queue is a view, commit text stays in segment order.
//   - Cleanup is descriptive, not prescriptive. Analysis only
//     DESCRIBES possible tidy-ups (whitespace, a repeated word, a
//     filler, sentence capitalization, a terminal period, spoken
//     punctuation commands when the writer opted into those) as
//     span proposals with plain-language reasons. Nothing is
//     applied until the writer accepts specific proposals, and
//     punctuation is therefore never silently committed. Slang,
//     dialect, contractions, spelling, and grammar are never
//     "corrected" — they are the writer's voice, not errors.
//   - Commit never overwrites. Insert/append only add text;
//     replacing a selection requires an explicit accept flag AND
//     the exact selection text the writer saw, so a stale plan
//     cannot clobber newer writing. Interim segments and
//     unreviewed flagged segments block commit unless the writer
//     explicitly overrides — correction comes before commit.
//
// Errors are named (no speech, permission denied, offline service
// unavailable, interrupted, cancelled, service error) and every
// error preserves whatever segments were already captured.
//
// Privacy (same rule as resumption/goals): a transcript is the
// writer's own words. A private document's session refuses
// plaintext serialization; the caller routes it through the
// private envelope. All normalization is defensive and total:
// corrupt/future state degrades field-by-field, never throws on
// read, unknown top-level fields survive a re-save. Ids and clocks
// are caller-supplied so every function is deterministic.

import type { FoundationStore } from "./migrations";

export const DICTATION_STATE_VERSION = 1 as const;
export const DICTATION_STORE_PREFIX = "versopad.foundation.dictation.v1.";
export const MAX_DICTATION_SEGMENTS = 2_000;
export const MAX_SEGMENT_TEXT_LENGTH = 10_000;
export const MAX_SEGMENT_ALTERNATES = 8;
export const MAX_SEGMENT_CORRECTIONS = 100;
const MAX_ID_LENGTH = 256;

/** Below this, a service-reported confidence is flagged low. */
export const LOW_CONFIDENCE_THRESHOLD = 0.6;
/** At/above this, confidence is treated as settled (still shown). */
export const HIGH_CONFIDENCE_THRESHOLD = 0.85;

export const DICTATION_COPY = {
  title: "Dictate",
  body:
    "Dictation uses your device's speech service when one is available; " +
    "VersoPad itself does not transcribe audio. The raw transcript is kept " +
    "exactly as it arrived, unsure words are marked for your review, and " +
    "nothing reaches your document until you accept it.",
  manualEntryLabel: "Type or paste a transcript instead",
  confidenceNote:
    "Confidence figures come from the speech service, when it reports " +
    "them. They mark where to look first; they are not a measure of how " +
    "right the words are.",
} as const;

/* ------------------------------------------------------------------ */
/* Shapes                                                              */
/* ------------------------------------------------------------------ */

/** Where a transcript actually came from. Named, never implied. */
export type DictationSource =
  | "platform-speech"
  | "external-transcript"
  | "manual-entry";

export type DictationSessionStatus =
  | "idle"
  | "listening"
  | "processing"
  | "reviewing"
  | "error"
  | "committed"
  | "discarded";

/** Interim = the source is still revising this segment. Interim
 *  text is salvage, not writing: it cannot commit as-is. */
export type DictationSegmentStatus = "interim" | "final";

/** unreviewed until the writer acts: accepts the segment as-is,
 *  corrects it, or explicitly keeps the raw words. */
export type DictationReviewState =
  | "unreviewed"
  | "accepted"
  | "corrected"
  | "kept-raw";

export interface DictationAlternate {
  text: string;
  /** Service-reported, or null when the source gave none. */
  confidence: number | null;
}

export type DictationCorrectionKind =
  | "alternate"
  | "manual-edit"
  | "cleanup"
  | "re-dictation"
  | "revert-to-raw"
  | "accept-interim";

export interface DictationCorrection {
  kind: DictationCorrectionKind;
  before: string;
  after: string;
  at: number;
  /** Plain-language note (e.g. which cleanup kinds were accepted). */
  note: string | null;
}

export interface DictationSegment {
  id: string;
  /** Spoken order, 0-based, assigned on capture. Commit order. */
  sequence: number;
  /** Verbatim as supplied by the source. Never rewritten; a
   *  re-dictation replaces it only by recording the old raw in
   *  the correction history first. */
  rawText: string;
  /** Working text: starts equal to rawText, changes only through
   *  recorded writer corrections. */
  text: string;
  source: DictationSource;
  status: DictationSegmentStatus;
  review: DictationReviewState;
  /** 0..1 as reported by the source, or null = not reported.
   *  Null is "unknown", never treated as low or high. */
  confidence: number | null;
  alternates: DictationAlternate[];
  /** Capture timing when the source reported it, else null. */
  startMs: number | null;
  endMs: number | null;
  corrections: DictationCorrection[];
  createdAt: number;
  updatedAt: number;
}

export type DictationErrorKind =
  | "no-speech"
  | "permission-denied"
  | "service-unavailable-offline"
  | "service-error"
  | "interrupted"
  | "cancelled";

export interface DictationSession {
  version: typeof DICTATION_STATE_VERSION;
  id: string;
  documentId: string | null;
  /** Private document: plaintext storage is refused (see header). */
  isPrivate: boolean;
  status: DictationSessionStatus;
  /** Default source for new segments; a segment may differ (e.g.
   *  one line re-dictated, another typed). */
  source: DictationSource;
  segments: DictationSegment[];
  error: { kind: DictationErrorKind; at: number } | null;
  createdAt: number;
  updatedAt: number;
  committedAt: number | null;
}

export interface CreateDictationSessionInput {
  id: string;
  documentId?: string | null;
  isPrivate?: boolean;
  source: DictationSource;
}

export function createDictationSession(
  input: CreateDictationSessionInput,
  now: number = Date.now(),
): DictationSession {
  return {
    version: DICTATION_STATE_VERSION,
    id: cleanId(input.id) ?? `dictation-${now}`,
    documentId: cleanId(input.documentId),
    isPrivate: input.isPrivate === true,
    status: "idle",
    source: isSource(input.source) ? input.source : "manual-entry",
    segments: [],
    error: null,
    createdAt: now,
    updatedAt: now,
    committedAt: null,
  };
}

/* ------------------------------------------------------------------ */
/* Defensive normalization                                             */
/* ------------------------------------------------------------------ */

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function cleanId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed === "" || trimmed.length > MAX_ID_LENGTH) return null;
  return trimmed;
}

function cleanTimestamp(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null;
  return value;
}

function isSource(value: unknown): value is DictationSource {
  return (
    value === "platform-speech" ||
    value === "external-transcript" ||
    value === "manual-entry"
  );
}

/** A confidence is kept only as reported: a finite 0..1 figure.
 *  Anything else (missing, a percentage, NaN) becomes null —
 *  unknown — rather than being reinterpreted into a claim. */
export function cleanConfidence(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  if (value < 0 || value > 1) return null;
  return value;
}

function cleanSegmentText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return value.slice(0, MAX_SEGMENT_TEXT_LENGTH);
}

export function normalizeDictationAlternates(
  input: unknown,
  excludeText?: string,
): DictationAlternate[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  if (excludeText !== undefined) seen.add(excludeText.trim());
  const alternates: DictationAlternate[] = [];
  for (const raw of input) {
    const text =
      typeof raw === "string"
        ? raw
        : isRecord(raw) && typeof raw.text === "string"
          ? raw.text
          : null;
    if (text === null) continue;
    const trimmed = text.trim().slice(0, MAX_SEGMENT_TEXT_LENGTH);
    if (trimmed === "" || seen.has(trimmed)) continue;
    seen.add(trimmed);
    alternates.push({
      text: trimmed,
      confidence: isRecord(raw) ? cleanConfidence(raw.confidence) : null,
    });
    if (alternates.length >= MAX_SEGMENT_ALTERNATES) break;
  }
  return alternates;
}

const CORRECTION_KINDS: ReadonlySet<string> = new Set([
  "alternate",
  "manual-edit",
  "cleanup",
  "re-dictation",
  "revert-to-raw",
  "accept-interim",
]);

function normalizeCorrections(input: unknown): DictationCorrection[] {
  if (!Array.isArray(input)) return [];
  const corrections: DictationCorrection[] = [];
  for (const raw of input) {
    if (!isRecord(raw) || !CORRECTION_KINDS.has(raw.kind as string)) continue;
    const before = cleanSegmentText(raw.before);
    const after = cleanSegmentText(raw.after);
    if (before === null || after === null) continue;
    corrections.push({
      kind: raw.kind as DictationCorrectionKind,
      before,
      after,
      at: cleanTimestamp(raw.at) ?? 0,
      note:
        typeof raw.note === "string" && raw.note.trim() !== ""
          ? raw.note.trim().slice(0, 280)
          : null,
    });
  }
  return corrections.slice(-MAX_SEGMENT_CORRECTIONS);
}

export function normalizeDictationSegment(
  input: unknown,
  fallbackSequence: number,
): DictationSegment | null {
  if (!isRecord(input)) return null;
  const id = cleanId(input.id);
  const rawText = cleanSegmentText(input.rawText);
  if (id === null || rawText === null) return null;
  const text = cleanSegmentText(input.text) ?? rawText;
  const startMs = cleanTimestamp(input.startMs);
  const endMsRaw = cleanTimestamp(input.endMs);
  // An end before its start is corrupt timing, not a negative
  // segment: keep the words, drop the impossible timing.
  const timingOk = startMs !== null && endMsRaw !== null && endMsRaw >= startMs;
  const createdAt = cleanTimestamp(input.createdAt) ?? 0;
  const review: DictationReviewState =
    input.review === "accepted" ||
    input.review === "corrected" ||
    input.review === "kept-raw"
      ? input.review
      : "unreviewed";
  return {
    id,
    sequence:
      typeof input.sequence === "number" &&
      Number.isFinite(input.sequence) &&
      input.sequence >= 0
        ? Math.trunc(input.sequence)
        : fallbackSequence,
    rawText,
    text,
    source: isSource(input.source) ? input.source : "manual-entry",
    status: input.status === "interim" ? "interim" : "final",
    review,
    confidence: cleanConfidence(input.confidence),
    alternates: normalizeDictationAlternates(input.alternates, text),
    startMs: timingOk ? startMs : null,
    endMs: timingOk ? endMsRaw : null,
    corrections: normalizeCorrections(input.corrections),
    createdAt,
    updatedAt: cleanTimestamp(input.updatedAt) ?? createdAt,
  };
}

const ERROR_KINDS: ReadonlySet<string> = new Set([
  "no-speech",
  "permission-denied",
  "service-unavailable-offline",
  "service-error",
  "interrupted",
  "cancelled",
]);

/**
 * Normalize unknown input into a valid session, or null when there
 * is no session to recover (no usable id). Segments dedupe by id
 * (first wins) and are re-sequenced into spoken order.
 */
export function normalizeDictationSession(input: unknown): DictationSession | null {
  if (!isRecord(input)) return null;
  const id = cleanId(input.id);
  if (id === null) return null;

  const segments: DictationSegment[] = [];
  const seen = new Set<string>();
  if (Array.isArray(input.segments)) {
    for (const raw of input.segments) {
      const segment = normalizeDictationSegment(raw, segments.length);
      if (segment === null || seen.has(segment.id)) continue;
      seen.add(segment.id);
      segments.push(segment);
      if (segments.length >= MAX_DICTATION_SEGMENTS) break;
    }
  }
  segments.sort((a, b) => a.sequence - b.sequence || a.createdAt - b.createdAt);
  segments.forEach((segment, index) => {
    segment.sequence = index;
  });

  const status: DictationSessionStatus =
    input.status === "listening" ||
    input.status === "processing" ||
    input.status === "reviewing" ||
    input.status === "error" ||
    input.status === "committed" ||
    input.status === "discarded"
      ? input.status
      : segments.length > 0
        ? "reviewing"
        : "idle";
  const error =
    isRecord(input.error) && ERROR_KINDS.has(input.error.kind as string)
      ? {
          kind: input.error.kind as DictationErrorKind,
          at: cleanTimestamp(input.error.at) ?? 0,
        }
      : null;
  const createdAt = cleanTimestamp(input.createdAt) ?? 0;
  return {
    version: DICTATION_STATE_VERSION,
    id,
    documentId: cleanId(input.documentId),
    isPrivate: input.isPrivate === true,
    status,
    source: isSource(input.source) ? input.source : "manual-entry",
    segments,
    error: status === "error" ? error : null,
    createdAt,
    updatedAt: cleanTimestamp(input.updatedAt) ?? createdAt,
    committedAt: cleanTimestamp(input.committedAt),
  };
}

/* ------------------------------------------------------------------ */
/* Capture lifecycle                                                   */
/* ------------------------------------------------------------------ */

function touch(session: DictationSession, now: number): DictationSession {
  return { ...session, updatedAt: Math.max(session.updatedAt, now) };
}

function replaceSegment(
  session: DictationSession,
  next: DictationSegment,
  now: number,
): DictationSession {
  return touch(
    {
      ...session,
      segments: session.segments.map((segment) =>
        segment.id === next.id ? next : segment,
      ),
    },
    now,
  );
}

function withCorrection(
  segment: DictationSegment,
  correction: DictationCorrection,
  patch: Partial<DictationSegment>,
  now: number,
): DictationSegment {
  return {
    ...segment,
    ...patch,
    corrections: [...segment.corrections, correction].slice(
      -MAX_SEGMENT_CORRECTIONS,
    ),
    updatedAt: now,
  };
}

const TERMINAL: ReadonlySet<DictationSessionStatus> = new Set([
  "committed",
  "discarded",
]);

/** Begin (or resume after an error / from review) listening.
 *  Committed and discarded sessions are history: unchanged. */
export function startDictationListening(
  session: DictationSession,
  now: number = Date.now(),
): DictationSession {
  if (TERMINAL.has(session.status) || session.status === "listening") return session;
  return touch({ ...session, status: "listening", error: null }, now);
}

export function beginDictationProcessing(
  session: DictationSession,
  now: number = Date.now(),
): DictationSession {
  if (session.status !== "listening") return session;
  return touch({ ...session, status: "processing" }, now);
}

/**
 * Capture ended. With segments captured the session moves to
 * review (interim salvage included, flagged as such); with
 * nothing captured it is the named no-speech error, not an empty
 * success. Already-reviewed/committed sessions are unchanged.
 */
export function finishDictationCapture(
  session: DictationSession,
  now: number = Date.now(),
): DictationSession {
  if (session.status !== "listening" && session.status !== "processing") {
    return session;
  }
  if (session.segments.length === 0) {
    return applyDictationError(session, "no-speech", now);
  }
  return touch({ ...session, status: "reviewing", error: null }, now);
}

export interface DictationSegmentInput {
  id: string;
  /** Transcript exactly as the source supplied it. */
  rawText: string;
  source?: DictationSource;
  status?: DictationSegmentStatus;
  confidence?: number | null;
  alternates?: readonly (string | DictationAlternate)[];
  startMs?: number | null;
  endMs?: number | null;
}

/**
 * Add a captured segment. Interim partials for an existing interim
 * segment update it in place (the source is still revising; the
 * raw is not settled yet), and a final segment with that id
 * settles it. A duplicate final id is refused (state unchanged)
 * so a replayed callback can never double-capture a line.
 */
export function appendDictationSegment(
  session: DictationSession,
  input: DictationSegmentInput,
  now: number = Date.now(),
): DictationSession {
  if (TERMINAL.has(session.status)) return session;
  const id = cleanId(input.id);
  const rawText = cleanSegmentText(input.rawText);
  if (id === null || rawText === null) return session;

  const existing = session.segments.find((segment) => segment.id === id);
  if (existing) {
    if (existing.status === "final") return session;
    const next: DictationSegment = {
      ...existing,
      rawText,
      // A writer correction already made on the interim words is
      // never overwritten by a later partial.
      text: existing.review === "unreviewed" ? rawText : existing.text,
      status: input.status === "interim" ? "interim" : "final",
      confidence:
        input.confidence !== undefined
          ? cleanConfidence(input.confidence)
          : existing.confidence,
      alternates:
        input.alternates !== undefined
          ? normalizeDictationAlternates([...input.alternates], rawText)
          : existing.alternates,
      updatedAt: now,
    };
    return replaceSegment(session, next, now);
  }

  if (session.segments.length >= MAX_DICTATION_SEGMENTS) return session;
  const segment = normalizeDictationSegment(
    {
      id,
      sequence: session.segments.length,
      rawText,
      text: rawText,
      source: input.source ?? session.source,
      status: input.status ?? "final",
      review: "unreviewed",
      confidence: input.confidence ?? null,
      alternates: input.alternates ? [...input.alternates] : [],
      startMs: input.startMs ?? null,
      endMs: input.endMs ?? null,
      corrections: [],
      createdAt: now,
      updatedAt: now,
    },
    session.segments.length,
  );
  if (segment === null) return session;
  return touch({ ...session, segments: [...session.segments, segment] }, now);
}

/** Remove a segment entirely (writer's call). Order re-sequences. */
export function removeDictationSegment(
  session: DictationSession,
  segmentId: string,
  now: number = Date.now(),
): DictationSession {
  if (TERMINAL.has(session.status)) return session;
  if (!session.segments.some((segment) => segment.id === segmentId)) return session;
  const segments = session.segments
    .filter((segment) => segment.id !== segmentId)
    .map((segment, index) => ({ ...segment, sequence: index }));
  return touch({ ...session, segments }, now);
}

/* ------------------------------------------------------------------ */
/* Confidence flags + correction-first queue                           */
/* ------------------------------------------------------------------ */

export type DictationConfidenceLevel = "high" | "medium" | "low" | "unknown";

export interface DictationConfidenceThresholds {
  lowBelow?: number;
  highAtOrAbove?: number;
}

function thresholds(options: DictationConfidenceThresholds = {}): {
  lowBelow: number;
  highAtOrAbove: number;
} {
  const lowBelow =
    options.lowBelow !== undefined &&
    Number.isFinite(options.lowBelow) &&
    options.lowBelow > 0 &&
    options.lowBelow < 1
      ? options.lowBelow
      : LOW_CONFIDENCE_THRESHOLD;
  const highAtOrAbove =
    options.highAtOrAbove !== undefined &&
    Number.isFinite(options.highAtOrAbove) &&
    options.highAtOrAbove > lowBelow &&
    options.highAtOrAbove <= 1
      ? options.highAtOrAbove
      : Math.max(HIGH_CONFIDENCE_THRESHOLD, lowBelow);
  return { lowBelow, highAtOrAbove };
}

export function dictationConfidenceLevel(
  confidence: number | null,
  options: DictationConfidenceThresholds = {},
): DictationConfidenceLevel {
  const clean = cleanConfidence(confidence);
  if (clean === null) return "unknown";
  const { lowBelow, highAtOrAbove } = thresholds(options);
  if (clean < lowBelow) return "low";
  if (clean < highAtOrAbove) return "medium";
  return "high";
}

export type DictationFlagKind =
  | "low-confidence"
  | "medium-confidence"
  | "unknown-confidence"
  | "has-alternates"
  | "interim"
  | "unreviewed"
  | "empty"
  | "edited";

export interface DictationFlag {
  kind: DictationFlagKind;
  /** Plain-language, descriptive: what to look at, not a verdict. */
  label: string;
}

export function dictationSegmentFlags(
  segment: DictationSegment,
  options: DictationConfidenceThresholds = {},
): DictationFlag[] {
  const flags: DictationFlag[] = [];
  const level = dictationConfidenceLevel(segment.confidence, options);
  if (level === "low") {
    flags.push({
      kind: "low-confidence",
      label: "The speech service was unsure about these words — worth a look first.",
    });
  } else if (level === "unknown") {
    flags.push({
      kind: "unknown-confidence",
      label: "No confidence was reported for these words, so they are unmarked rather than settled.",
    });
  } else if (level === "medium") {
    flags.push({
      kind: "medium-confidence",
      label: "The speech service reported middling confidence here.",
    });
  }
  if (segment.status === "interim") {
    flags.push({
      kind: "interim",
      label: "Still interim when capture stopped; accept, re-dictate, or remove it.",
    });
  }
  if (segment.alternates.length > 0) {
    flags.push({
      kind: "has-alternates",
      label:
        segment.alternates.length === 1
          ? "One alternate hearing is available."
          : `${segment.alternates.length} alternate hearings are available.`,
    });
  }
  if (segment.text.trim() === "") {
    flags.push({ kind: "empty", label: "This segment has no words." });
  }
  if (segment.text !== segment.rawText) {
    flags.push({
      kind: "edited",
      label: "Edited from the raw transcript, which is still kept.",
    });
  }
  if (segment.review === "unreviewed") {
    flags.push({ kind: "unreviewed", label: "Not reviewed yet." });
  }
  return flags;
}

/** Flagged = needs the writer's eyes before commit: low or
 *  unknown confidence, or interim. Medium is a heads-up only. */
export function isDictationSegmentFlagged(
  segment: DictationSegment,
  options: DictationConfidenceThresholds = {},
): boolean {
  const level = dictationConfidenceLevel(segment.confidence, options);
  return segment.status === "interim" || level === "low" || level === "unknown";
}

export interface DictationQueueEntry {
  segment: DictationSegment;
  level: DictationConfidenceLevel;
  flags: DictationFlag[];
  /** Lower = sooner. Unreviewed first; within that, interim,
   *  then low, unknown, medium, high confidence; alternates
   *  nudge a segment earlier within its tier. */
  priority: number;
}

function queuePriority(
  segment: DictationSegment,
  level: DictationConfidenceLevel,
): number {
  const tier =
    segment.status === "interim"
      ? 0
      : level === "low"
        ? 1
        : level === "unknown"
          ? 2
          : level === "medium"
            ? 3
            : 4;
  const reviewedOffset = segment.review === "unreviewed" ? 0 : 10;
  const alternateNudge = segment.alternates.length > 0 ? -0.5 : 0;
  return reviewedOffset + tier + alternateNudge;
}

/**
 * The correction-first review queue: what needs the writer,
 * first. Pure view — segment order (and therefore commit order)
 * is untouched; ties keep spoken order.
 */
export function dictationCorrectionQueue(
  session: DictationSession,
  options: DictationConfidenceThresholds = {},
): DictationQueueEntry[] {
  return session.segments
    .map((segment) => {
      const level = dictationConfidenceLevel(segment.confidence, options);
      return {
        segment,
        level,
        flags: dictationSegmentFlags(segment, options),
        priority: queuePriority(segment, level),
      };
    })
    .sort(
      (a, b) =>
        a.priority - b.priority || a.segment.sequence - b.segment.sequence,
    );
}

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed === "" ? 0 : trimmed.split(/\s+/).length;
}

export interface DictationSummary {
  segmentCount: number;
  finalCount: number;
  interimCount: number;
  unreviewedCount: number;
  /** Unreviewed segments that are flagged (block commit). */
  flaggedUnreviewedCount: number;
  lowConfidenceCount: number;
  unknownConfidenceCount: number;
  /** Segments whose source actually reported a confidence. */
  knownConfidenceCount: number;
  /** Mean of reported confidences only; null when none reported.
   *  A description of the reports, not an accuracy figure. */
  meanReportedConfidence: number | null;
  /** knownConfidenceCount / segmentCount; 0 when empty. */
  confidenceCoverage: number;
  editedCount: number;
  wordCount: number;
  rawWordCount: number;
  label: string;
}

export function dictationSummary(
  session: DictationSession,
  options: DictationConfidenceThresholds = {},
): DictationSummary {
  let finalCount = 0;
  let unreviewedCount = 0;
  let flaggedUnreviewedCount = 0;
  let lowConfidenceCount = 0;
  let unknownConfidenceCount = 0;
  let knownConfidenceCount = 0;
  let confidenceSum = 0;
  let editedCount = 0;
  let wordCount = 0;
  let rawWordCount = 0;
  for (const segment of session.segments) {
    if (segment.status === "final") finalCount++;
    const level = dictationConfidenceLevel(segment.confidence, options);
    if (level === "low") lowConfidenceCount++;
    if (level === "unknown") unknownConfidenceCount++;
    if (segment.confidence !== null) {
      knownConfidenceCount++;
      confidenceSum += segment.confidence;
    }
    if (segment.review === "unreviewed") {
      unreviewedCount++;
      if (isDictationSegmentFlagged(segment, options)) flaggedUnreviewedCount++;
    }
    if (segment.text !== segment.rawText) editedCount++;
    wordCount += countWords(segment.text);
    rawWordCount += countWords(segment.rawText);
  }
  const segmentCount = session.segments.length;
  const label =
    segmentCount === 0
      ? "Nothing captured yet."
      : flaggedUnreviewedCount > 0
        ? `${segmentCount} segment${segmentCount === 1 ? "" : "s"} captured; ${flaggedUnreviewedCount} flagged for your review first.`
        : `${segmentCount} segment${segmentCount === 1 ? "" : "s"} captured and ready to review.`;
  return {
    segmentCount,
    finalCount,
    interimCount: segmentCount - finalCount,
    unreviewedCount,
    flaggedUnreviewedCount,
    lowConfidenceCount,
    unknownConfidenceCount,
    knownConfidenceCount,
    meanReportedConfidence:
      knownConfidenceCount === 0
        ? null
        : Math.round((confidenceSum / knownConfidenceCount) * 1000) / 1000,
    confidenceCoverage:
      segmentCount === 0 ? 0 : knownConfidenceCount / segmentCount,
    editedCount,
    wordCount,
    rawWordCount,
    label,
  };
}

/* ------------------------------------------------------------------ */
/* Descriptive transcript cleanup (proposals, never silent edits)     */
/* ------------------------------------------------------------------ */

export type DictationCleanupKind =
  | "whitespace"
  | "space-before-punctuation"
  | "missing-space-after-punctuation"
  | "repeated-word"
  | "filler"
  | "capitalization"
  | "terminal-punctuation"
  | "spoken-punctuation-command";

export interface DictationCleanupProposal {
  /** Deterministic for a given text: kind + span. Re-analyzing
   *  the same text yields the same ids, so a UI can hold them. */
  id: string;
  kind: DictationCleanupKind;
  /** Span in the analyzed text; start === end for an insertion. */
  start: number;
  end: number;
  before: string;
  after: string;
  /** What this would change and why it might not be wanted. */
  description: string;
}

export interface DictationCleanupOptions {
  /** Propose turning "comma", "new line", … into punctuation.
   *  Off by default: those words may simply be words. */
  spokenPunctuationCommands?: boolean;
  /** Propose a closing period. On by default as a proposal only;
   *  a bar or fragment may want none. */
  terminalPunctuation?: boolean;
  fillers?: boolean;
  repeatedWords?: boolean;
  capitalization?: boolean;
}

/**
 * Describe possible tidy-ups in a transcript. This changes
 * nothing: it returns span proposals the writer may accept one
 * by one. Deliberately absent: spelling, grammar, dialect,
 * slang, and contraction "fixes" — cleanup here is about
 * transcript mechanics, never about the writer's voice.
 */
export function analyzeDictationCleanup(
  text: string,
  options: DictationCleanupOptions = {},
): DictationCleanupProposal[] {
  const proposals: DictationCleanupProposal[] = [];
  const push = (
    kind: DictationCleanupKind,
    start: number,
    end: number,
    after: string,
    description: string,
  ) => {
    proposals.push({
      id: `${kind}:${start}:${end}`,
      kind,
      start,
      end,
      before: text.slice(start, end),
      after,
      description,
    });
  };
  if (text === "") return proposals;

  // Edge whitespace (only when there are words to keep).
  const trimmed = text.trim();
  if (trimmed !== "") {
    const leading = text.length - text.trimStart().length;
    const trailing = text.length - text.trimEnd().length;
    if (leading > 0) {
      push("whitespace", 0, leading, "", "Remove the space before the first word.");
    }
    if (trailing > 0) {
      push(
        "whitespace",
        text.length - trailing,
        text.length,
        "",
        "Remove the space after the last word.",
      );
    }
  }

  // Runs of spaces/tabs collapse to one space.
  for (const match of text.matchAll(/[ \t]{2,}/g)) {
    const start = match.index;
    // Edge runs already have their own proposal.
    if (start === 0 || start + match[0].length === text.length) continue;
    push(
      "whitespace",
      start,
      start + match[0].length,
      " ",
      "Collapse repeated spaces to one.",
    );
  }

  // "hello ." -> "hello."
  for (const match of text.matchAll(/[ ]+([,.!?;:])/g)) {
    push(
      "space-before-punctuation",
      match.index,
      match.index + match[0].length,
      match[1],
      `Remove the space before "${match[1]}".`,
    );
  }

  // "done.Next" -> "done. Next" (capital only: "e.g. this" and
  // decimals are left alone).
  for (const match of text.matchAll(/([.!?])([A-Z])/g)) {
    push(
      "missing-space-after-punctuation",
      match.index,
      match.index + match[0].length,
      `${match[1]} ${match[2]}`,
      `Add a space after "${match[1]}".`,
    );
  }

  if (options.repeatedWords !== false) {
    for (const match of text.matchAll(/\b([\w'’]+)(\s+)\1\b/gi)) {
      push(
        "repeated-word",
        match.index,
        match.index + match[0].length,
        match[1],
        `"${match[1]}" appears twice in a row; keep one — unless the repeat is the rhythm you want.`,
      );
    }
  }

  if (options.fillers !== false) {
    // Unambiguous fillers only. "like" and "you know" carry
    // meaning and voice; they are never proposed for removal.
    for (const match of text.matchAll(/\b(um+|uh+|erm|hmm+)\b[,.]?/gi)) {
      let start = match.index;
      let end = match.index + match[0].length;
      // Swallow one adjoining space so removal leaves clean text.
      if (text[end] === " ") end++;
      else if (start > 0 && text[start - 1] === " ") start--;
      push(
        "filler",
        start,
        end,
        "",
        `Remove the filler "${match[1]}" — or keep it if it is part of the delivery.`,
      );
    }
  }

  if (options.capitalization !== false) {
    // Start of text, after sentence punctuation, or a new line.
    for (const match of text.matchAll(/(^\s*|[.!?]\s+|\n\s*)([a-z])/g)) {
      const start = match.index + match[1].length;
      push(
        "capitalization",
        start,
        start + 1,
        match[2].toUpperCase(),
        `Capitalize "${match[2]}" at the start of a sentence or line.`,
      );
    }
    for (const match of text.matchAll(/\bi\b/g)) {
      push(
        "capitalization",
        match.index,
        match.index + 1,
        "I",
        'Capitalize the standalone "i".',
      );
    }
  }

  if (options.spokenPunctuationCommands === true) {
    const commands: readonly (readonly [RegExp, string, string])[] = [
      [/\s*\bnew paragraph\b\s*/gi, "\n\n", "a paragraph break"],
      [/\s*\bnew line\b\s*/gi, "\n", "a line break"],
      [/\s*\bquestion mark\b/gi, "?", '"?"'],
      [/\s*\bexclamation (?:point|mark)\b/gi, "!", '"!"'],
      [/\s*\bfull stop\b/gi, ".", '"."'],
      [/\s*\bperiod\b/gi, ".", '"."'],
      [/\s*\bcomma\b/gi, ",", '","'],
      [/\s*\bsemicolon\b/gi, ";", '";"'],
      [/\s*\bcolon\b/gi, ":", '":"'],
    ];
    for (const [pattern, after, label] of commands) {
      for (const match of text.matchAll(pattern)) {
        push(
          "spoken-punctuation-command",
          match.index,
          match.index + match[0].length,
          after,
          `Turn "${match[0].trim()}" into ${label} — only if you said it as a command, not as a word.`,
        );
      }
    }
  }

  if (options.terminalPunctuation !== false && trimmed !== "") {
    const end = text.trimEnd().length;
    const last = text[end - 1];
    if (/[A-Za-z0-9"')\]]/.test(last)) {
      push(
        "terminal-punctuation",
        end,
        end,
        ".",
        "Add a closing period — or leave the line open, as bars and fragments often are.",
      );
    }
  }

  // Dedupe identical spans of one kind; sort into reading order.
  const seen = new Set<string>();
  return proposals
    .filter((proposal) => {
      const key = `${proposal.id}:${proposal.after}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => a.start - b.start || a.end - b.end || a.kind.localeCompare(b.kind));
}

export function analyzeSegmentCleanup(
  segment: DictationSegment,
  options: DictationCleanupOptions = {},
): DictationCleanupProposal[] {
  return analyzeDictationCleanup(segment.text, options);
}

export interface ApplyCleanupResult {
  session: DictationSession;
  applied: DictationCleanupProposal[];
  /** Selected ids that no longer matched or overlapped an
   *  accepted proposal. Reported, never silently dropped. */
  skippedIds: string[];
}

/**
 * Apply only the proposals the writer accepted, by id, against a
 * fresh analysis of the segment's current text (stale ids skip).
 * Overlapping acceptances: the first in reading order wins, the
 * rest are reported skipped so the writer can re-analyze. The
 * change is recorded as one cleanup correction; raw is untouched.
 */
export function applyDictationCleanup(
  session: DictationSession,
  segmentId: string,
  proposalIds: readonly string[],
  options: DictationCleanupOptions = {},
  now: number = Date.now(),
): ApplyCleanupResult {
  const segment = session.segments.find((entry) => entry.id === segmentId);
  if (!segment || TERMINAL.has(session.status) || proposalIds.length === 0) {
    return { session, applied: [], skippedIds: [...proposalIds] };
  }
  const byId = new Map(
    analyzeDictationCleanup(segment.text, options).map((proposal) => [
      proposal.id,
      proposal,
    ]),
  );
  const wanted = [...new Set(proposalIds)];
  const selected: DictationCleanupProposal[] = [];
  const skippedIds: string[] = [];
  for (const id of wanted) {
    const proposal = byId.get(id);
    if (proposal) selected.push(proposal);
    else skippedIds.push(id);
  }
  // Reading order; on a shared start the longer span wins (e.g.
  // removing a filler over capitalizing it).
  selected.sort((a, b) => a.start - b.start || b.end - a.end);

  const applied: DictationCleanupProposal[] = [];
  let coveredUntil = -1;
  for (const proposal of selected) {
    if (proposal.start < coveredUntil) {
      skippedIds.push(proposal.id);
      continue;
    }
    applied.push(proposal);
    coveredUntil = Math.max(coveredUntil, proposal.end);
  }
  if (applied.length === 0) return { session, applied, skippedIds };

  let text = segment.text;
  for (const proposal of [...applied].reverse()) {
    text =
      text.slice(0, proposal.start) + proposal.after + text.slice(proposal.end);
  }
  const kinds = [...new Set(applied.map((proposal) => proposal.kind))].join(", ");
  const next = withCorrection(
    segment,
    {
      kind: "cleanup",
      before: segment.text,
      after: text,
      at: now,
      note: `Accepted cleanup: ${kinds}.`,
    },
    { text, review: "corrected" },
    now,
  );
  return { session: replaceSegment(session, next, now), applied, skippedIds };
}

/* ------------------------------------------------------------------ */
/* Writer corrections (the only way working text changes)             */
/* ------------------------------------------------------------------ */

function findSegment(
  session: DictationSession,
  segmentId: string,
): DictationSegment | null {
  if (TERMINAL.has(session.status)) return null;
  return session.segments.find((segment) => segment.id === segmentId) ?? null;
}

/** Accept a segment as it stands. Accepting an interim segment is
 *  the writer settling salvage words themselves: it becomes final
 *  and the acceptance is recorded. */
export function acceptDictationSegment(
  session: DictationSession,
  segmentId: string,
  now: number = Date.now(),
): DictationSession {
  const segment = findSegment(session, segmentId);
  if (!segment) return session;
  if (segment.status === "interim") {
    const next = withCorrection(
      segment,
      {
        kind: "accept-interim",
        before: segment.text,
        after: segment.text,
        at: now,
        note: "Interim words accepted as final by the writer.",
      },
      { status: "final", review: "accepted" },
      now,
    );
    return replaceSegment(session, next, now);
  }
  if (segment.review === "accepted") return session;
  return replaceSegment(
    session,
    { ...segment, review: "accepted", updatedAt: now },
    now,
  );
}

/** One-tap alternate: swap in a hearing the source supplied. The
 *  displaced hearing joins the alternates so the choice reverses. */
export function chooseDictationAlternate(
  session: DictationSession,
  segmentId: string,
  alternateIndex: number,
  now: number = Date.now(),
): DictationSession {
  const segment = findSegment(session, segmentId);
  if (!segment) return session;
  const alternate = segment.alternates[alternateIndex];
  if (!alternate) return session;
  const alternates = normalizeDictationAlternates(
    [
      { text: segment.text, confidence: segment.confidence },
      ...segment.alternates.filter((_, index) => index !== alternateIndex),
    ],
    alternate.text,
  );
  const next = withCorrection(
    segment,
    {
      kind: "alternate",
      before: segment.text,
      after: alternate.text,
      at: now,
      note: null,
    },
    {
      text: alternate.text,
      confidence: alternate.confidence,
      alternates,
      review: "corrected",
    },
    now,
  );
  return replaceSegment(session, next, now);
}

/** Manual edit of the working text. Raw stays verbatim. */
export function editDictationSegment(
  session: DictationSession,
  segmentId: string,
  text: string,
  now: number = Date.now(),
): DictationSession {
  const segment = findSegment(session, segmentId);
  if (!segment) return session;
  const nextText = cleanSegmentText(text);
  if (nextText === null || nextText === segment.text) return session;
  const next = withCorrection(
    segment,
    { kind: "manual-edit", before: segment.text, after: nextText, at: now, note: null },
    { text: nextText, review: "corrected" },
    now,
  );
  return replaceSegment(session, next, now);
}

/** Keep the raw words exactly: working text reverts, review is
 *  settled as kept-raw, and the revert itself is recorded. */
export function keepRawDictationSegment(
  session: DictationSession,
  segmentId: string,
  now: number = Date.now(),
): DictationSession {
  const segment = findSegment(session, segmentId);
  if (!segment) return session;
  if (segment.text === segment.rawText && segment.review === "kept-raw") {
    return session;
  }
  const next =
    segment.text === segment.rawText
      ? { ...segment, review: "kept-raw" as const, updatedAt: now }
      : withCorrection(
          segment,
          {
            kind: "revert-to-raw",
            before: segment.text,
            after: segment.rawText,
            at: now,
            note: null,
          },
          { text: segment.rawText, review: "kept-raw" },
          now,
        );
  return replaceSegment(session, next, now);
}

/**
 * Re-dictate one line: a fresh supplied transcript replaces the
 * segment's raw and working text, review resets to unreviewed
 * (correction-first again), and the previous raw survives in the
 * correction history. Nothing is recognized here — the caller
 * supplies the new transcript from its named source.
 */
export function redictateDictationSegment(
  session: DictationSession,
  segmentId: string,
  input: Omit<DictationSegmentInput, "id">,
  now: number = Date.now(),
): DictationSession {
  const segment = findSegment(session, segmentId);
  if (!segment) return session;
  const rawText = cleanSegmentText(input.rawText);
  if (rawText === null) return session;
  const next = withCorrection(
    segment,
    {
      kind: "re-dictation",
      before: segment.rawText,
      after: rawText,
      at: now,
      note: `Previous raw transcript kept here; new source: ${input.source ?? segment.source}.`,
    },
    {
      rawText,
      text: rawText,
      source: input.source ?? segment.source,
      status: input.status ?? "final",
      review: "unreviewed",
      confidence: cleanConfidence(input.confidence ?? null),
      alternates: normalizeDictationAlternates(
        input.alternates ? [...input.alternates] : [],
        rawText,
      ),
      startMs: input.startMs ?? null,
      endMs:
        input.startMs != null &&
        input.endMs != null &&
        input.endMs >= input.startMs
          ? input.endMs
          : null,
    },
    now,
  );
  return replaceSegment(session, next, now);
}

/* ------------------------------------------------------------------ */
/* Commit: correction first, overwrite never                          */
/* ------------------------------------------------------------------ */

export type DictationCommitMode = "insert" | "append" | "replace-selection";

export interface DictationCommitOptions {
  mode: DictationCommitMode;
  /** Current document text, when the caller wants a resulting
   *  text computed and stale-checked. */
  documentText?: string;
  /** Insert mode: caret offset into documentText. */
  cursorOffset?: number;
  /** Replace-selection mode: selection bounds into documentText. */
  selectionStart?: number;
  selectionEnd?: number;
  /** Replace-selection mode: the exact selected text the writer
   *  saw when they chose to replace it. Required, and checked. */
  expectedSelectionText?: string;
  /** Replace-selection mode: the writer's explicit accept. Without
   *  it, replacement is refused outright. */
  acceptReplace?: boolean;
  /** Explicit writer override: commit even though flagged
   *  segments are still unreviewed. */
  acceptFlaggedUnreviewed?: boolean;
  /** Explicit writer choice: leave interim segments out instead
   *  of blocking. They stay in the session, uncommitted. */
  excludeInterim?: boolean;
  /** Between segments: " " for prose, "\n" for bars/lines. */
  separator?: string;
  thresholds?: DictationConfidenceThresholds;
}

export type DictationCommitResult =
  | {
      ok: true;
      mode: DictationCommitMode;
      /** Text to place, in spoken (segment) order. Cleanup
       *  proposals are never folded in here: this is the working
       *  text exactly as the writer left it. */
      insertText: string;
      /** Full document text after the commit, when documentText
       *  was supplied; null when the caller applies insertText. */
      resultingText: string | null;
      segmentIds: string[];
      excludedInterimIds: string[];
      warnings: string[];
    }
  | { ok: false; errors: string[]; warnings: string[] };

/**
 * Build a commit plan. Pure: it changes neither session nor
 * document. Refusals are plain and specific; warnings name what
 * the writer is accepting (unreviewed medium-confidence segments,
 * pending cleanup proposals left unapplied, empty segments left
 * out). Insert/append cannot remove a character; replace needs
 * the explicit accept plus a matching expected selection.
 */
export function buildDictationCommit(
  session: DictationSession,
  options: DictationCommitOptions,
): DictationCommitResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (session.status === "committed") errors.push("This dictation was already committed.");
  if (session.status === "discarded") errors.push("This dictation was discarded.");

  const interim = session.segments.filter((segment) => segment.status === "interim");
  const excludedInterimIds: string[] = [];
  if (interim.length > 0) {
    if (options.excludeInterim === true) {
      excludedInterimIds.push(...interim.map((segment) => segment.id));
      warnings.push(
        `${interim.length} interim segment${interim.length === 1 ? "" : "s"} left out of this commit.`,
      );
    } else {
      errors.push(
        "Interim segments are still unsettled. Accept, re-dictate, remove, or explicitly exclude them before committing.",
      );
    }
  }

  const committable = session.segments.filter(
    (segment) => segment.status === "final" && segment.text.trim() !== "",
  );
  const emptyCount = session.segments.filter(
    (segment) => segment.status === "final" && segment.text.trim() === "",
  ).length;
  if (emptyCount > 0) {
    warnings.push(
      `${emptyCount} empty segment${emptyCount === 1 ? "" : "s"} left out.`,
    );
  }
  if (committable.length === 0) {
    errors.push("There are no finished segments to commit yet.");
  }

  const flaggedUnreviewed = committable.filter(
    (segment) =>
      segment.review === "unreviewed" &&
      isDictationSegmentFlagged(segment, options.thresholds),
  );
  if (flaggedUnreviewed.length > 0) {
    if (options.acceptFlaggedUnreviewed === true) {
      warnings.push(
        `Committing with ${flaggedUnreviewed.length} flagged segment${flaggedUnreviewed.length === 1 ? "" : "s"} still unreviewed, at your direction.`,
      );
    } else {
      errors.push(
        `${flaggedUnreviewed.length} flagged segment${flaggedUnreviewed.length === 1 ? " is" : "s are"} still unreviewed. Review them first, or explicitly accept them as they stand.`,
      );
    }
  }
  const mediumUnreviewed = committable.filter(
    (segment) =>
      segment.review === "unreviewed" &&
      dictationConfidenceLevel(segment.confidence, options.thresholds) === "medium",
  );
  if (mediumUnreviewed.length > 0) {
    warnings.push(
      `${mediumUnreviewed.length} segment${mediumUnreviewed.length === 1 ? "" : "s"} with middling reported confidence ${mediumUnreviewed.length === 1 ? "is" : "are"} unreviewed.`,
    );
  }

  // Pending cleanup is described, never folded in silently.
  let pendingCleanup = 0;
  for (const segment of committable) {
    pendingCleanup += analyzeDictationCleanup(segment.text).length;
  }
  if (pendingCleanup > 0) {
    warnings.push(
      `${pendingCleanup} cleanup suggestion${pendingCleanup === 1 ? "" : "s"} not applied; the words commit exactly as reviewed.`,
    );
  }

  const separator = options.separator ?? " ";
  const insertText = committable
    .map((segment) => segment.text.trim())
    .join(separator);

  let resultingText: string | null = null;
  const documentText = options.documentText;
  if (options.mode === "replace-selection") {
    if (options.acceptReplace !== true) {
      errors.push(
        "Replacing existing text needs your explicit accept; dictation never overwrites on its own.",
      );
    }
    if (documentText === undefined) {
      errors.push("Replacing a selection needs the current document text to check against.");
    } else {
      const start = options.selectionStart;
      const end = options.selectionEnd;
      if (
        start === undefined ||
        end === undefined ||
        !Number.isInteger(start) ||
        !Number.isInteger(end) ||
        start < 0 ||
        end < start ||
        end > documentText.length
      ) {
        errors.push("The selection to replace is not inside the document.");
      } else if (options.expectedSelectionText === undefined) {
        errors.push("Replacing a selection needs the exact text you saw selected.");
      } else if (documentText.slice(start, end) !== options.expectedSelectionText) {
        errors.push(
          "The selected text changed since you reviewed it, so nothing was replaced. Look again before accepting.",
        );
      } else {
        resultingText =
          documentText.slice(0, start) + insertText + documentText.slice(end);
      }
    }
  } else if (documentText !== undefined) {
    if (options.mode === "append") {
      resultingText =
        documentText === ""
          ? insertText
          : documentText + separator + insertText;
    } else {
      const offset = options.cursorOffset;
      if (
        offset === undefined ||
        !Number.isInteger(offset) ||
        offset < 0 ||
        offset > documentText.length
      ) {
        errors.push("Inserting needs a caret position inside the document.");
      } else {
        resultingText =
          documentText.slice(0, offset) + insertText + documentText.slice(offset);
      }
    }
  }

  if (errors.length > 0) return { ok: false, errors, warnings };
  return {
    ok: true,
    mode: options.mode,
    insertText,
    resultingText,
    segmentIds: committable.map((segment) => segment.id),
    excludedInterimIds,
    warnings,
  };
}

/** Mark a reviewed session committed (after the caller applied a
 *  successful commit plan). Terminal; segments stay as the record. */
export function markDictationCommitted(
  session: DictationSession,
  now: number = Date.now(),
): DictationSession {
  if (session.status !== "reviewing" && session.status !== "error") return session;
  return touch(
    { ...session, status: "committed", error: null, committedAt: now },
    now,
  );
}

export function discardDictationSession(
  session: DictationSession,
  now: number = Date.now(),
): DictationSession {
  if (TERMINAL.has(session.status)) return session;
  return touch({ ...session, status: "discarded", error: null }, now);
}

/* ------------------------------------------------------------------ */
/* Named errors + honest availability (no fake ASR)                   */
/* ------------------------------------------------------------------ */

export interface DictationErrorCopy {
  title: string;
  body: string;
  /** Whether trying dictation again could plausibly work. */
  retryable: boolean;
  /** Captured segments survive every error. Always true. */
  preservesCapturedText: true;
}

export function dictationErrorCopy(kind: DictationErrorKind): DictationErrorCopy {
  switch (kind) {
    case "no-speech":
      return {
        title: "No speech heard",
        body: "Nothing was captured that time. Anything already captured is kept; try again closer to the microphone, or type the line instead.",
        retryable: true,
        preservesCapturedText: true,
      };
    case "permission-denied":
      return {
        title: "Microphone permission is off",
        body: "Dictation needs microphone permission, which is currently denied. Captured text is kept, and typing or pasting a transcript works without it.",
        retryable: false,
        preservesCapturedText: true,
      };
    case "service-unavailable-offline":
      return {
        title: "Speech service unavailable offline",
        body: "This device's speech service needs a connection that is not available right now. Captured text is kept; dictation can resume when the service is reachable, and typed transcripts work meanwhile.",
        retryable: true,
        preservesCapturedText: true,
      };
    case "service-error":
      return {
        title: "The speech service reported an error",
        body: "The device's speech service stopped with an error. Captured text is kept exactly as it arrived.",
        retryable: true,
        preservesCapturedText: true,
      };
    case "interrupted":
      return {
        title: "Dictation was interrupted",
        body: "Capture stopped early — a call, a switch away, or the app being backgrounded. Everything captured so far is kept for review.",
        retryable: true,
        preservesCapturedText: true,
      };
    case "cancelled":
      return {
        title: "Dictation cancelled",
        body: "Capture was cancelled. Anything captured before that is kept until you discard it.",
        retryable: true,
        preservesCapturedText: true,
      };
  }
}

/** Record a named error. Segments are preserved untouched. */
export function applyDictationError(
  session: DictationSession,
  kind: DictationErrorKind,
  now: number = Date.now(),
): DictationSession {
  if (TERMINAL.has(session.status)) return session;
  return touch({ ...session, status: "error", error: { kind, at: now } }, now);
}

export interface DictationAvailabilityInput {
  /** What the platform actually offers, as the caller probed it.
   *  "unknown" is a real answer and is reported as one. */
  platformSpeech: "available" | "unavailable" | "unknown";
  permission: "granted" | "denied" | "not-requested" | "unknown";
  /** Whether the platform service needs a network, when known. */
  requiresNetwork?: boolean | null;
  online?: boolean | null;
}

export interface DictationAvailability {
  status:
    | "ready"
    | "needs-permission"
    | "permission-denied"
    | "unavailable"
    | "offline"
    | "unknown";
  /** True only when dictation can honestly be offered. */
  canDictate: boolean;
  /** Typed/pasted transcripts always work; no service required. */
  canEnterTranscriptManually: true;
  label: string;
  detail: string;
}

/**
 * Describe dictation availability from what the caller probed.
 * Unknown stays unknown — this never upgrades a guess into a
 * promise, and manual transcript entry is always the fallback.
 */
export function describeDictationAvailability(
  input: DictationAvailabilityInput,
): DictationAvailability {
  const base = { canEnterTranscriptManually: true as const };
  if (input.platformSpeech === "unavailable") {
    return {
      ...base,
      status: "unavailable",
      canDictate: false,
      label: "No speech service on this device",
      detail:
        "This device does not offer a speech service VersoPad can use, so dictation is unavailable here. Typing or pasting a transcript still works, with the same review tools.",
    };
  }
  if (input.permission === "denied") {
    return {
      ...base,
      status: "permission-denied",
      canDictate: false,
      label: "Microphone permission is off",
      detail:
        "Dictation needs microphone permission. You can allow it in system settings, or type or paste a transcript instead.",
    };
  }
  if (input.requiresNetwork === true && input.online === false) {
    return {
      ...base,
      status: "offline",
      canDictate: false,
      label: "Speech service needs a connection",
      detail:
        "This device's speech service works through a network connection, and the device is offline. Typed or pasted transcripts work now; dictation can resume when the connection returns.",
    };
  }
  if (input.platformSpeech === "unknown") {
    return {
      ...base,
      status: "unknown",
      canDictate: false,
      label: "Dictation availability unknown",
      detail:
        "VersoPad could not confirm a speech service on this device, so it will not promise one. Typing or pasting a transcript works regardless.",
    };
  }
  if (input.permission !== "granted") {
    return {
      ...base,
      status: "needs-permission",
      canDictate: false,
      label: "Microphone permission needed",
      detail:
        "A speech service is available; dictation will ask for microphone permission when you start. Nothing is recorded before that.",
    };
  }
  return {
    ...base,
    status: "ready",
    canDictate: true,
    label: "Dictation ready",
    detail:
      "Dictation uses this device's speech service, under that service's own terms. The raw transcript is kept for your review before anything is committed.",
  };
}

/* ------------------------------------------------------------------ */
/* Serialization + store, with the private-plaintext guard            */
/* ------------------------------------------------------------------ */

export type DictationStorageKind = "plaintext" | "private-envelope";

export class DictationPrivacyError extends Error {
  constructor() {
    super(
      "Refusing to store a dictation session in plaintext: it belongs " +
        "to a private document and its segments are the writer's own " +
        "words. Route it through the private envelope instead.",
    );
    this.name = "DictationPrivacyError";
  }
}

export function serializeDictationSession(
  session: DictationSession,
  storage: DictationStorageKind,
  preservedUnknown: Record<string, unknown> = {},
): string {
  if (storage === "plaintext" && session.isPrivate) {
    throw new DictationPrivacyError();
  }
  return JSON.stringify({ ...preservedUnknown, ...session });
}

export interface ParsedDictationSession {
  session: DictationSession | null;
  preservedUnknown: Record<string, unknown>;
}

const KNOWN_KEYS: ReadonlySet<string> = new Set([
  "version",
  "id",
  "documentId",
  "isPrivate",
  "status",
  "source",
  "segments",
  "error",
  "createdAt",
  "updatedAt",
  "committedAt",
]);

export function parseDictationSession(raw: string | null): ParsedDictationSession {
  if (raw === null || raw === "") return { session: null, preservedUnknown: {} };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    return { session: null, preservedUnknown: {} };
  }
  if (!isRecord(parsed)) return { session: null, preservedUnknown: {} };
  const preservedUnknown: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (!KNOWN_KEYS.has(key)) preservedUnknown[key] = value;
  }
  return { session: normalizeDictationSession(parsed), preservedUnknown };
}

export function dictationStoreKey(sessionId: string): string {
  return `${DICTATION_STORE_PREFIX}${sessionId}`;
}

/**
 * Session store over the foundation KV seam, for interruption
 * salvage: a capture in progress can be reloaded and reviewed
 * rather than lost. `storage` declares what the backing store
 * is; the default plaintext store refuses private sessions on
 * save and will not hand one back on load.
 */
export class DictationSessionStore {
  readonly #store: FoundationStore;
  readonly #storage: DictationStorageKind;

  constructor(store: FoundationStore, storage: DictationStorageKind = "plaintext") {
    this.#store = store;
    this.#storage = storage;
  }

  load(sessionId: string): DictationSession | null {
    const { session } = parseDictationSession(
      this.#store.getItem(dictationStoreKey(sessionId)),
    );
    if (session === null) return null;
    if (this.#storage === "plaintext" && session.isPrivate) return null;
    return session;
  }

  save(session: DictationSession): void {
    const { preservedUnknown } = parseDictationSession(
      this.#store.getItem(dictationStoreKey(session.id)),
    );
    this.#store.setItem(
      dictationStoreKey(session.id),
      serializeDictationSession(session, this.#storage, preservedUnknown),
    );
  }

  clear(sessionId: string): void {
    this.#store.removeItem(dictationStoreKey(sessionId));
  }
}
