// VersoPad wave12 lane6 — reading time + session stats (foundation).
//
// Descriptive layer only. Two questions, answered in writer-facing
// terms with no UI, storage, timers, or bridge calls:
//
//   - "How long is this to read?" estimateReadingTime /
//     describeReadingTime / readingTimeForSections /
//     remainingReadingTime. The silent-reading defaults deliberately
//     match the Reader header (reader/model.ts estimateReadingMinutes:
//     prose ~200 wpm, song/poem ~130 wpm, whole minutes rounded the
//     same way) so this module can never contradict the number the
//     reader already shows; it adds seconds, an honest pace range,
//     aloud/performance modes, per-section cumulative timing, and
//     time-left math on top. Word counts from raw text reuse
//     creative/core.countWords (the snapshotDiff precedent), so text
//     counts agree with Snapshot.wordCount; pass a wordCount number
//     when the caller already has the count it displays.
//   - "What do my sessions look like?" describeSessionStats over
//     WritingSessionRecord-shaped input (foundation/goals.ts) or any
//     structural equivalent: totals, active days, duration
//     distribution (mean/median/typical range/longest), net writing
//     pace over timed sessions, weekday and time-of-day shapes,
//     per-document totals, and a recent window restated next to the
//     equal window before it. This complements goals.ts
//     (cumulativeDaysSummary / sessionSummaryLabel) rather than
//     repeating it: no goal progress, no milestones here.
//
// Descriptive means descriptive: no streaks, no scores, no ranking,
// no "behind/failed/missed" framing, and a quiet window is restated
// as plain counts, never as a verdict. Private-document sessions are
// excluded by default (matching goals.ts M12-06 handling) and only
// counted when the caller passes includePrivate; the excluded count
// is reported so the UI can say why totals differ, without revealing
// anything about those sessions.
//
// All normalization is defensive and total: corrupt records degrade
// field-by-field and never throw. The caller owns clocks — `now` and
// `todayKey` are options, and an in-progress session only accrues
// elapsed minutes when `now` is supplied, so results stay
// deterministic and testable.

import type { DocumentType } from "../contract";
import { countWords } from "../creative/core";
import {
  diffGoalDateKeys,
  goalDateKey,
  isGoalDateKey,
} from "./goals";

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

function finiteOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function formatCount(value: number): string {
  return Math.round(value).toLocaleString("en-US");
}

function plural(amount: number, one: string, many: string): string {
  return `${formatCount(amount)} ${amount === 1 ? one : many}`;
}

/* ------------------------------------------------------------------ */
/* Reading pace                                                        */
/* ------------------------------------------------------------------ */

export type ReadingMode = "silent" | "aloud" | "performance";
export const READING_MODES: readonly ReadingMode[] = [
  "silent",
  "aloud",
  "performance",
];

/** Override clamps: slower than 40 wpm is pausing, not reading;
 *  faster than 600 is skimming. Estimates stay inside both. */
export const MIN_READING_WPM = 40;
export const MAX_READING_WPM = 600;

/**
 * Default pace in words per minute.
 * - silent: matches reader/model.ts exactly (200 prose/screenplay/
 *   journal/general, 130 song/poem — verse is read slower).
 * - aloud: spoken delivery of prose runs slower than silent reading;
 *   verse slower still.
 * - performance: the app's existing performance pace
 *   (creative/presentation.ts and rehearsal.ts both default to 130),
 *   flat across document types because delivery, not layout, sets it.
 * An explicit override wins and is clamped; an invalid override
 * (non-finite, <= 0) falls back to the default rather than throwing.
 */
export function readingPaceWpm(
  docType: DocumentType = "general",
  mode: ReadingMode = "silent",
  overrideWpm?: number,
): number {
  if (
    typeof overrideWpm === "number" &&
    Number.isFinite(overrideWpm) &&
    overrideWpm > 0
  ) {
    return Math.round(clamp(overrideWpm, MIN_READING_WPM, MAX_READING_WPM));
  }
  const verse = docType === "song" || docType === "poem";
  switch (mode) {
    case "aloud":
      return verse ? 110 : 150;
    case "performance":
      return 130;
    case "silent":
    default:
      return verse ? 130 : 200;
  }
}

const MODE_PHRASE: Record<ReadingMode, string> = {
  silent: "a calm silent pace",
  aloud: "reading aloud",
  performance: "a performance pace",
};

/* ------------------------------------------------------------------ */
/* Duration formatting                                                 */
/* ------------------------------------------------------------------ */

/**
 * Writer-facing duration: "under a minute", "1 minute",
 * "12 minutes", "1 hour", "1 hour 5 minutes", "2 hours".
 * At a minute or more the value rounds to the nearest minute
 * (90 seconds reads "2 minutes"); 0 or invalid input is
 * "0 minutes" so callers can distinguish empty from short.
 */
export function formatReadingDuration(totalSeconds: number): string {
  const seconds = Math.max(0, finiteOr(totalSeconds, 0));
  if (seconds === 0) return "0 minutes";
  if (seconds < 60) return "under a minute";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return plural(minutes, "minute", "minutes");
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const hourPart = plural(hours, "hour", "hours");
  return rest === 0 ? hourPart : `${hourPart} ${plural(rest, "minute", "minutes")}`;
}

/** Compact form for chips/headers: "<1 min", "12 min", "1 hr 5 min". */
export function formatReadingDurationShort(totalSeconds: number): string {
  const seconds = Math.max(0, finiteOr(totalSeconds, 0));
  if (seconds === 0) return "0 min";
  if (seconds < 60) return "<1 min";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} hr` : `${hours} hr ${rest} min`;
}

/* ------------------------------------------------------------------ */
/* Reading-time estimate                                               */
/* ------------------------------------------------------------------ */

export interface ReadingTimeOptions {
  docType?: DocumentType;
  mode?: ReadingMode;
  /** Writer-calibrated pace; clamped, invalid values ignored. */
  wordsPerMinute?: number;
}

/** A word count, raw text, or a document-shaped object. When both a
 *  wordCount and bodyText are present the explicit count wins: it is
 *  the number the caller already displays elsewhere. */
export type ReadingTimeInput =
  | number
  | string
  | { wordCount?: number; bodyText?: string; docType?: DocumentType };

export interface ReadingTimeEstimate {
  wordCount: number;
  docType: DocumentType;
  mode: ReadingMode;
  wordsPerMinute: number;
  /** Exact estimate at the stated pace, rounded to whole seconds. */
  totalSeconds: number;
  /** totalSeconds in minutes, one decimal (0.5 = half a minute). */
  minutes: number;
  /** Whole minutes the way the Reader header shows them:
   *  0 when empty, otherwise max(1, round(words / wpm)). */
  displayMinutes: number;
  /** Honest range: the stated pace is a calm pace, so the range runs
   *  from a brisker pace (1.25x) to the stated pace itself. */
  rangeSeconds: { low: number; high: number };
  rangeWordsPerMinute: { low: number; high: number };
  isEmpty: boolean;
  /** "About 12 minutes to read" / "Under a minute to read" /
   *  "Nothing to read yet". */
  label: string;
  /** "12 min read" / "<1 min read" / "0 min read". */
  shortLabel: string;
}

function resolveWordCount(input: ReadingTimeInput): number {
  if (typeof input === "number") {
    return Math.max(0, Math.floor(finiteOr(input, 0)));
  }
  if (typeof input === "string") return countWords(input);
  if (input && typeof input === "object") {
    if (typeof input.wordCount === "number" && Number.isFinite(input.wordCount)) {
      return Math.max(0, Math.floor(input.wordCount));
    }
    if (typeof input.bodyText === "string") return countWords(input.bodyText);
  }
  return 0;
}

function resolveDocType(
  input: ReadingTimeInput,
  options: ReadingTimeOptions,
): DocumentType {
  if (options.docType) return options.docType;
  if (input && typeof input === "object" && input.docType) return input.docType;
  return "general";
}

export function estimateReadingTime(
  input: ReadingTimeInput,
  options: ReadingTimeOptions = {},
): ReadingTimeEstimate {
  const docType = resolveDocType(input, options);
  const mode: ReadingMode = READING_MODES.includes(options.mode as ReadingMode)
    ? (options.mode as ReadingMode)
    : "silent";
  const wordCount = resolveWordCount(input);
  const wpm = readingPaceWpm(docType, mode, options.wordsPerMinute);
  const briskWpm = Math.round(wpm * 1.25);
  const totalSeconds = wordCount === 0 ? 0 : Math.round((wordCount / wpm) * 60);
  const lowSeconds = wordCount === 0 ? 0 : Math.round((wordCount / briskWpm) * 60);
  const isEmpty = wordCount === 0;
  return {
    wordCount,
    docType,
    mode,
    wordsPerMinute: wpm,
    totalSeconds,
    minutes: round1(totalSeconds / 60),
    displayMinutes: isEmpty ? 0 : Math.max(1, Math.round(wordCount / wpm)),
    rangeSeconds: { low: lowSeconds, high: totalSeconds },
    rangeWordsPerMinute: { low: wpm, high: briskWpm },
    isEmpty,
    label: isEmpty
      ? "Nothing to read yet"
      : totalSeconds < 60
        ? "Under a minute to read"
        : `About ${formatReadingDuration(totalSeconds)} to read`,
    shortLabel: `${formatReadingDurationShort(totalSeconds)} read`,
  };
}

export interface ReadingTimeDescription extends ReadingTimeEstimate {
  headline: string;
  detailLines: string[];
}

/** Estimate plus render-ready copy. The pace is always stated, so the
 *  number never pretends to be a measurement of the reader. */
export function describeReadingTime(
  input: ReadingTimeInput,
  options: ReadingTimeOptions = {},
): ReadingTimeDescription {
  const estimate = estimateReadingTime(input, options);
  if (estimate.isEmpty) {
    return {
      ...estimate,
      headline: estimate.label,
      detailLines: ["Add some words and a reading time will appear here."],
    };
  }
  const detailLines = [
    `${plural(estimate.wordCount, "word", "words")} at ${MODE_PHRASE[estimate.mode]} (${estimate.wordsPerMinute} words a minute).`,
  ];
  if (estimate.rangeSeconds.low !== estimate.rangeSeconds.high) {
    detailLines.push(
      `At a brisker pace (${estimate.rangeWordsPerMinute.high} words a minute) it is closer to ${formatReadingDuration(estimate.rangeSeconds.low)}.`,
    );
  }
  return { ...estimate, headline: estimate.label, detailLines };
}

/* ------------------------------------------------------------------ */
/* Per-section timing                                                  */
/* ------------------------------------------------------------------ */

export interface ReadingSectionInput {
  label?: string;
  wordCount?: number;
  bodyText?: string;
}

export interface ReadingSectionTime {
  index: number;
  label: string;
  wordCount: number;
  totalSeconds: number;
  displayMinutes: number;
  /** Share of the whole document's words, 0–100, one decimal. */
  sharePercent: number;
  /** Where this section begins/ends in a start-to-finish read. */
  startsAtSeconds: number;
  endsAtSeconds: number;
  /** Per-section reading label, e.g. "About 3 minutes to read". */
  readingLabel: string;
}

export interface ReadingSectionsTime {
  sections: ReadingSectionTime[];
  total: ReadingTimeEstimate;
  headline: string;
}

const MAX_SECTION_LABEL_LENGTH = 120;
const MAX_SECTIONS = 10_000;

/**
 * Timing per section plus the document total. The total is computed
 * from total words, not by summing rounded per-section minutes, so
 * it always agrees with estimateReadingTime on the whole document.
 * Empty sections are kept (a blank chapter is still a place in the
 * book) with zero time at their cumulative position.
 */
export function readingTimeForSections(
  sections: readonly ReadingSectionInput[],
  options: ReadingTimeOptions = {},
): ReadingSectionsTime {
  const list = (Array.isArray(sections) ? sections : []).slice(0, MAX_SECTIONS);
  const wordCounts = list.map((section) => resolveWordCount(section ?? {}));
  const totalWords = wordCounts.reduce((sum, n) => sum + n, 0);
  const total = estimateReadingTime(totalWords, options);

  let cursorSeconds = 0;
  const timed = list.map((section, index) => {
    const estimate = estimateReadingTime(wordCounts[index], options);
    const rawLabel =
      section && typeof section.label === "string" ? section.label.trim() : "";
    const label = (rawLabel || `Section ${index + 1}`).slice(
      0,
      MAX_SECTION_LABEL_LENGTH,
    );
    const entry: ReadingSectionTime = {
      index,
      label,
      wordCount: wordCounts[index],
      totalSeconds: estimate.totalSeconds,
      displayMinutes: estimate.displayMinutes,
      sharePercent:
        totalWords === 0 ? 0 : round1((wordCounts[index] / totalWords) * 100),
      startsAtSeconds: cursorSeconds,
      endsAtSeconds: cursorSeconds + estimate.totalSeconds,
      readingLabel: estimate.label,
    };
    cursorSeconds = entry.endsAtSeconds;
    return entry;
  });

  return {
    sections: timed,
    total,
    headline:
      timed.length === 0
        ? total.label
        : `${total.label} across ${plural(timed.length, "section", "sections")}`,
  };
}

/* ------------------------------------------------------------------ */
/* Remaining time                                                      */
/* ------------------------------------------------------------------ */

export interface RemainingReadingInput {
  /** Total words, or pass bodyText instead. */
  wordCount?: number;
  bodyText?: string;
  docType?: DocumentType;
  /** Words already read. Wins over fractionRead when both are given. */
  wordsRead?: number;
  /** 0–1 through the document (e.g. reader scroll fraction). */
  fractionRead?: number;
}

export interface RemainingReadingTime {
  totalWords: number;
  wordsRead: number;
  wordsRemaining: number;
  /** 0–100, one decimal. 100 for an empty document: nothing waits. */
  percentRead: number;
  isFinished: boolean;
  elapsed: ReadingTimeEstimate;
  remaining: ReadingTimeEstimate;
  /** "About 4 minutes left · 62% through" / "Finished" /
   *  "Nothing to read yet". */
  label: string;
}

export function remainingReadingTime(
  input: RemainingReadingInput,
  options: ReadingTimeOptions = {},
): RemainingReadingTime {
  const safe = (input ?? {}) as RemainingReadingInput;
  const totalWords = resolveWordCount(safe);
  let wordsRead: number;
  if (typeof safe.wordsRead === "number" && Number.isFinite(safe.wordsRead)) {
    wordsRead = clamp(Math.floor(safe.wordsRead), 0, totalWords);
  } else if (
    typeof safe.fractionRead === "number" &&
    Number.isFinite(safe.fractionRead)
  ) {
    wordsRead = Math.round(clamp(safe.fractionRead, 0, 1) * totalWords);
  } else {
    wordsRead = 0;
  }
  const wordsRemaining = totalWords - wordsRead;
  const percentRead =
    totalWords === 0 ? 100 : round1((wordsRead / totalWords) * 100);
  const mergedOptions: ReadingTimeOptions = {
    ...options,
    docType: options.docType ?? safe.docType,
  };
  const elapsed = estimateReadingTime(wordsRead, mergedOptions);
  const remaining = estimateReadingTime(wordsRemaining, mergedOptions);
  const isFinished = totalWords > 0 && wordsRemaining === 0;
  return {
    totalWords,
    wordsRead,
    wordsRemaining,
    percentRead,
    isFinished,
    elapsed,
    remaining,
    label:
      totalWords === 0
        ? "Nothing to read yet"
        : isFinished
          ? "Finished"
          : `${remaining.label.replace(/ to read$/, "")} left · ${formatCount(percentRead)}% through`,
  };
}

/* ------------------------------------------------------------------ */
/* Pace calibration from observed reading                              */
/* ------------------------------------------------------------------ */

export interface ReadingPaceSample {
  wordsRead: number;
  elapsedSeconds: number;
}

export interface ReadingPaceCalibration {
  /** Median observed pace, clamped to the estimate range; null when
   *  no sample is large enough to say anything. Feed back into
   *  ReadingTimeOptions.wordsPerMinute. */
  wordsPerMinute: number | null;
  sampleCount: number;
  /** Samples ignored as too small to measure (under 50 words or
   *  under 30 seconds — a glance, not a reading pace). */
  ignoredCount: number;
  totalWordsRead: number;
  /** True once the evidence is more than a single short sample:
   *  at least 3 usable samples or 500 words observed in total. */
  reliable: boolean;
  label: string;
}

const MIN_SAMPLE_WORDS = 50;
const MIN_SAMPLE_SECONDS = 30;

function median(sorted: readonly number[]): number {
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Linear-interpolation percentile (the common "type 7" method). */
function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 1) return sorted[0];
  const rank = (p / 100) * (sorted.length - 1);
  const low = Math.floor(rank);
  const high = Math.ceil(rank);
  if (low === high) return sorted[low];
  return sorted[low] + (sorted[high] - sorted[low]) * (rank - low);
}

export function calibrateReadingPace(
  samples: readonly ReadingPaceSample[],
): ReadingPaceCalibration {
  const list = Array.isArray(samples) ? samples : [];
  const paces: number[] = [];
  let ignoredCount = 0;
  let totalWordsRead = 0;
  for (const sample of list) {
    const words = finiteOr(sample?.wordsRead, 0);
    const seconds = finiteOr(sample?.elapsedSeconds, 0);
    if (words < MIN_SAMPLE_WORDS || seconds < MIN_SAMPLE_SECONDS) {
      ignoredCount++;
      continue;
    }
    paces.push((words / seconds) * 60);
    totalWordsRead += Math.floor(words);
  }
  if (paces.length === 0) {
    return {
      wordsPerMinute: null,
      sampleCount: 0,
      ignoredCount,
      totalWordsRead: 0,
      reliable: false,
      label: "Not enough reading observed yet to estimate a personal pace.",
    };
  }
  paces.sort((a, b) => a - b);
  const wpm = Math.round(
    clamp(median(paces), MIN_READING_WPM, MAX_READING_WPM),
  );
  const reliable = paces.length >= 3 || totalWordsRead >= 500;
  return {
    wordsPerMinute: wpm,
    sampleCount: paces.length,
    ignoredCount,
    totalWordsRead,
    reliable,
    label: reliable
      ? `Your observed pace is about ${wpm} words a minute.`
      : `Early estimate: about ${wpm} words a minute so far.`,
  };
}

/* ------------------------------------------------------------------ */
/* Session stats                                                       */
/* ------------------------------------------------------------------ */

/** Structural session shape; WritingSessionRecord satisfies it. */
export interface SessionStatInput {
  id?: string;
  documentId?: string | null;
  /** Local calendar day the session started (YYYY-MM-DD). */
  dateKey?: string;
  startedAt?: number;
  endedAt?: number | null;
  minutes?: number;
  /** Net words; negative after net deletions, kept honest. */
  words?: number;
  scenes?: number;
  bars?: number;
  isPrivate?: boolean;
}

export interface SessionStatsOptions {
  /** Default false, matching goals.ts: private sessions count only
   *  when the writer opted in. */
  includePrivate?: boolean;
  /** Clock for in-progress elapsed time and the recent window.
   *  Without it, in-progress sessions contribute no invented minutes
   *  and the recent window anchors on the latest session day. */
  now?: number;
  todayKey?: string;
  timeZone?: string;
  /** Recent-window length in calendar days. Default 28. */
  recentDays?: number;
  /** Per-document rows kept. Default 10. */
  maxDocuments?: number;
}

export interface SessionDurationStats {
  /** Sessions with recorded minutes above zero. */
  timedSessions: number;
  meanMinutes: number | null;
  medianMinutes: number | null;
  /** Interquartile range: where the middle half of sessions land. */
  typicalRangeMinutes: { low: number; high: number } | null;
  longestMinutes: number | null;
  shortestMinutes: number | null;
}

export interface SessionWeekdayStats {
  /** 0 = Monday … 6 = Sunday. */
  weekday: number;
  label: string;
  sessions: number;
  minutes: number;
  words: number;
}

export type SessionTimeBucket = "morning" | "afternoon" | "evening" | "night";

export interface SessionTimeOfDayStats {
  bucket: SessionTimeBucket;
  label: string;
  sessions: number;
  minutes: number;
}

export interface SessionDocumentStats {
  documentId: string | null;
  sessions: number;
  minutes: number;
  words: number;
  lastDateKey: string | null;
}

export interface SessionWindowStats {
  fromDateKey: string;
  toDateKey: string;
  days: number;
  sessions: number;
  minutes: number;
  words: number;
  activeDays: number;
}

export interface SessionStats {
  sessionCount: number;
  completedCount: number;
  inProgressCount: number;
  excludedPrivateCount: number;
  /** Entries that were not objects at all and could not be read. */
  unreadableCount: number;
  includesPrivate: boolean;
  totalMinutes: number;
  /** Net words across counted sessions (can be negative). */
  totalWords: number;
  totalScenes: number;
  totalBars: number;
  activeDays: number;
  firstDateKey: string | null;
  lastDateKey: string | null;
  /** Inclusive calendar days from first to last session day. */
  spanDays: number;
  sessionsPerActiveDay: number | null;
  minutesPerActiveDay: number | null;
  duration: SessionDurationStats;
  /** Net pace over timed sessions only, so untimed word counts
   *  cannot skew it. Null when no session has recorded minutes. */
  wordsPerMinute: number | null;
  wordsPerHour: number | null;
  byWeekday: SessionWeekdayStats[];
  byTimeOfDay: SessionTimeOfDayStats[];
  /** Sessions with no usable start time, held out of byTimeOfDay. */
  unknownTimeCount: number;
  byDocument: SessionDocumentStats[];
  omittedDocumentCount: number;
  recent: SessionWindowStats | null;
  previous: SessionWindowStats | null;
  headline: string;
  detailLines: string[];
}

interface NormalizedSession {
  documentId: string | null;
  dateKey: string | null;
  startedAt: number | null;
  inProgress: boolean;
  minutes: number;
  words: number;
  scenes: number;
  bars: number;
}

const MAX_SESSION_MINUTES = 7 * 24 * 60; // matches goals.ts cap
const WEEKDAY_LABELS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

/** Morning 05–12, afternoon 12–17, evening 17–22, night 22–05. */
const TIME_BUCKETS: ReadonlyArray<{
  bucket: SessionTimeBucket;
  label: string;
}> = [
  { bucket: "morning", label: "Mornings" },
  { bucket: "afternoon", label: "Afternoons" },
  { bucket: "evening", label: "Evenings" },
  { bucket: "night", label: "Nights" },
];

function bucketForHour(hour: number): SessionTimeBucket {
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 22) return "evening";
  return "night";
}

function hourInZone(timestampMs: number, timeZone?: string): number | null {
  const date = new Date(timestampMs);
  if (!Number.isFinite(date.getTime())) return null;
  if (timeZone) {
    try {
      const part = new Intl.DateTimeFormat("en-US", {
        timeZone,
        hour: "numeric",
        hourCycle: "h23",
      })
        .formatToParts(date)
        .find((p) => p.type === "hour")?.value;
      const hour = Number(part);
      if (Number.isInteger(hour) && hour >= 0 && hour <= 23) return hour;
    } catch {
      /* invalid zone: fall through to local */
    }
  }
  return date.getHours();
}

function normalizeSession(
  input: SessionStatInput,
  now: number | null,
  timeZone?: string,
): NormalizedSession {
  const startedAt =
    typeof input.startedAt === "number" && Number.isFinite(input.startedAt)
      ? input.startedAt
      : null;
  const endedAt =
    typeof input.endedAt === "number" && Number.isFinite(input.endedAt)
      ? input.endedAt
      : null;
  // In progress only when a start exists and no end was recorded;
  // a record with neither timestamp is a completed count-only entry.
  const inProgress = startedAt !== null && endedAt === null && input.endedAt === null;

  let minutes: number;
  if (typeof input.minutes === "number" && Number.isFinite(input.minutes)) {
    minutes = input.minutes;
  } else if (startedAt !== null && endedAt !== null) {
    minutes = (endedAt - startedAt) / 60_000;
  } else if (inProgress && startedAt !== null && now !== null) {
    minutes = (now - startedAt) / 60_000;
  } else {
    minutes = 0;
  }
  minutes = round1(clamp(minutes, 0, MAX_SESSION_MINUTES));

  const dateKey = isGoalDateKey(input.dateKey)
    ? input.dateKey
    : startedAt !== null
      ? goalDateKey(startedAt, timeZone) || null
      : null;

  const nonNegativeInt = (value: unknown) =>
    Math.max(0, Math.floor(finiteOr(value, 0)));
  return {
    documentId:
      typeof input.documentId === "string" && input.documentId !== ""
        ? input.documentId
        : null,
    dateKey,
    startedAt,
    inProgress,
    minutes,
    words: Math.trunc(finiteOr(input.words, 0)),
    scenes: nonNegativeInt(input.scenes),
    bars: nonNegativeInt(input.bars),
  };
}

function windowStats(
  sessions: readonly NormalizedSession[],
  fromDateKey: string,
  toDateKey: string,
  days: number,
): SessionWindowStats {
  const inWindow = sessions.filter(
    (s) => s.dateKey !== null && s.dateKey >= fromDateKey && s.dateKey <= toDateKey,
  );
  return {
    fromDateKey,
    toDateKey,
    days,
    sessions: inWindow.length,
    minutes: round1(inWindow.reduce((sum, s) => sum + s.minutes, 0)),
    words: inWindow.reduce((sum, s) => sum + s.words, 0),
    activeDays: new Set(inWindow.map((s) => s.dateKey)).size,
  };
}

function windowSentence(
  window: SessionWindowStats,
  days: number,
  when: string,
): string {
  if (window.sessions === 0) {
    return `No sessions in ${when} ${plural(days, "day", "days")}.`;
  }
  return `${formatReadingDuration(window.minutes * 60)} across ${plural(window.sessions, "session", "sessions")} in ${when} ${plural(days, "day", "days")}.`;
}

/**
 * Descriptive summary of a session list. Totals count every counted
 * session; duration and pace figures use timed sessions only and say
 * so. The recent window is the last `recentDays` calendar days
 * ending today (or the latest session day when no clock is given),
 * restated beside the equal window before it — counts only, no
 * verdict attached to either.
 */
export function describeSessionStats(
  sessions: readonly SessionStatInput[],
  options: SessionStatsOptions = {},
): SessionStats {
  const includePrivate = options.includePrivate === true;
  const now =
    typeof options.now === "number" && Number.isFinite(options.now)
      ? options.now
      : null;
  const list = Array.isArray(sessions) ? sessions : [];

  let excludedPrivateCount = 0;
  let unreadableCount = 0;
  const counted: NormalizedSession[] = [];
  for (const entry of list) {
    if (!entry || typeof entry !== "object") {
      unreadableCount++;
      continue;
    }
    if (entry.isPrivate === true && !includePrivate) {
      excludedPrivateCount++;
      continue;
    }
    counted.push(normalizeSession(entry, now, options.timeZone));
  }

  const totalMinutes = round1(counted.reduce((sum, s) => sum + s.minutes, 0));
  const totalWords = counted.reduce((sum, s) => sum + s.words, 0);
  const totalScenes = counted.reduce((sum, s) => sum + s.scenes, 0);
  const totalBars = counted.reduce((sum, s) => sum + s.bars, 0);
  const inProgressCount = counted.filter((s) => s.inProgress).length;

  const dayKeys = [
    ...new Set(
      counted.map((s) => s.dateKey).filter((k): k is string => k !== null),
    ),
  ].sort();
  const firstDateKey = dayKeys[0] ?? null;
  const lastDateKey = dayKeys[dayKeys.length - 1] ?? null;
  const activeDays = dayKeys.length;
  const spanDays =
    firstDateKey && lastDateKey
      ? diffGoalDateKeys(firstDateKey, lastDateKey) + 1
      : 0;

  const timed = counted.filter((s) => s.minutes > 0);
  const durations = timed.map((s) => s.minutes).sort((a, b) => a - b);
  const duration: SessionDurationStats =
    durations.length === 0
      ? {
          timedSessions: 0,
          meanMinutes: null,
          medianMinutes: null,
          typicalRangeMinutes: null,
          longestMinutes: null,
          shortestMinutes: null,
        }
      : {
          timedSessions: durations.length,
          meanMinutes: round1(
            durations.reduce((sum, n) => sum + n, 0) / durations.length,
          ),
          medianMinutes: round1(median(durations)),
          typicalRangeMinutes: {
            low: round1(percentile(durations, 25)),
            high: round1(percentile(durations, 75)),
          },
          longestMinutes: durations[durations.length - 1],
          shortestMinutes: durations[0],
        };

  const timedMinutes = timed.reduce((sum, s) => sum + s.minutes, 0);
  const timedWords = timed.reduce((sum, s) => sum + s.words, 0);
  const rawWordsPerMinute =
    timedMinutes > 0 ? timedWords / timedMinutes : null;
  const wordsPerMinute =
    rawWordsPerMinute !== null ? round1(rawWordsPerMinute) : null;
  const wordsPerHour =
    rawWordsPerMinute !== null ? Math.round(rawWordsPerMinute * 60) : null;

  const byWeekday: SessionWeekdayStats[] = WEEKDAY_LABELS.map((label, weekday) => ({
    weekday,
    label,
    sessions: 0,
    minutes: 0,
    words: 0,
  }));
  for (const session of counted) {
    if (!session.dateKey) continue;
    const [y, m, d] = session.dateKey.split("-").map(Number);
    const dow = new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay(); // 0=Sun
    const row = byWeekday[(dow + 6) % 7];
    row.sessions++;
    row.minutes = round1(row.minutes + session.minutes);
    row.words += session.words;
  }

  const byTimeOfDay: SessionTimeOfDayStats[] = TIME_BUCKETS.map((b) => ({
    ...b,
    sessions: 0,
    minutes: 0,
  }));
  let unknownTimeCount = 0;
  for (const session of counted) {
    const hour =
      session.startedAt !== null
        ? hourInZone(session.startedAt, options.timeZone)
        : null;
    if (hour === null) {
      unknownTimeCount++;
      continue;
    }
    const row = byTimeOfDay.find((b) => b.bucket === bucketForHour(hour))!;
    row.sessions++;
    row.minutes = round1(row.minutes + session.minutes);
  }

  const documentMap = new Map<string, SessionDocumentStats>();
  for (const session of counted) {
    const key = session.documentId ?? "";
    const row = documentMap.get(key) ?? {
      documentId: session.documentId,
      sessions: 0,
      minutes: 0,
      words: 0,
      lastDateKey: null,
    };
    row.sessions++;
    row.minutes = round1(row.minutes + session.minutes);
    row.words += session.words;
    if (session.dateKey && (row.lastDateKey === null || session.dateKey > row.lastDateKey)) {
      row.lastDateKey = session.dateKey;
    }
    documentMap.set(key, row);
  }
  const allDocuments = [...documentMap.values()].sort(
    (a, b) =>
      b.minutes - a.minutes ||
      b.sessions - a.sessions ||
      (a.documentId ?? "").localeCompare(b.documentId ?? ""),
  );
  const maxDocuments = clamp(
    Math.floor(finiteOr(options.maxDocuments, 10)),
    0,
    1000,
  );
  const byDocument = allDocuments.slice(0, maxDocuments);

  const recentDays = clamp(Math.floor(finiteOr(options.recentDays, 28)), 1, 366);
  const anchorKey = isGoalDateKey(options.todayKey)
    ? options.todayKey
    : now !== null
      ? goalDateKey(now, options.timeZone) || lastDateKey
      : lastDateKey;
  let recent: SessionWindowStats | null = null;
  let previous: SessionWindowStats | null = null;
  if (anchorKey) {
    const recentFrom = shiftDateKey(anchorKey, -(recentDays - 1));
    const previousTo = shiftDateKey(recentFrom, -1);
    const previousFrom = shiftDateKey(previousTo, -(recentDays - 1));
    recent = windowStats(counted, recentFrom, anchorKey, recentDays);
    previous = windowStats(counted, previousFrom, previousTo, recentDays);
  }

  const headline =
    counted.length === 0
      ? "No sessions recorded yet"
      : [
          plural(counted.length, "session", "sessions"),
          totalMinutes > 0 ? formatReadingDuration(totalMinutes * 60) : null,
          activeDays > 0 ? plural(activeDays, "active day", "active days") : null,
        ]
          .filter((part): part is string => part !== null)
          .join(" · ");

  const detailLines: string[] = [];
  if (counted.length === 0) {
    detailLines.push("The first session starts the record, whenever it comes.");
  } else {
    if (duration.medianMinutes !== null && duration.typicalRangeMinutes) {
      detailLines.push(
        `A typical session runs about ${formatReadingDuration(duration.medianMinutes * 60)}; the middle half land between ${formatCount(duration.typicalRangeMinutes.low)} and ${formatCount(duration.typicalRangeMinutes.high)} minutes.`,
      );
    }
    if (wordsPerMinute !== null) {
      detailLines.push(
        wordsPerMinute >= 0
          ? `Net pace across timed sessions: about ${formatCount(wordsPerHour ?? 0)} words an hour.`
          : `Timed sessions trimmed more than they added, net ${formatCount(Math.abs(wordsPerHour ?? 0))} words an hour.`,
      );
    }
    const busiestBucket = [...byTimeOfDay].sort(
      (a, b) => b.sessions - a.sessions,
    )[0];
    if (busiestBucket.sessions > 0 && unknownTimeCount < counted.length) {
      detailLines.push(
        `${busiestBucket.label} hold the most sessions (${formatCount(busiestBucket.sessions)} of ${formatCount(counted.length - unknownTimeCount)} with a recorded start time).`,
      );
    }
    if (recent && previous) {
      detailLines.push(windowSentence(recent, recentDays, "the last"));
      detailLines.push(
        windowSentence(previous, recentDays, "the").replace(
          /\.$/,
          " before that.",
        ),
      );
    }
    if (inProgressCount > 0) {
      detailLines.push(
        `${plural(inProgressCount, "session is", "sessions are")} still in progress.`,
      );
    }
  }
  if (excludedPrivateCount > 0) {
    detailLines.push(
      `${plural(excludedPrivateCount, "private session is", "private sessions are")} not counted here.`,
    );
  }

  return {
    sessionCount: counted.length,
    completedCount: counted.length - inProgressCount,
    inProgressCount,
    excludedPrivateCount,
    unreadableCount,
    includesPrivate: includePrivate,
    totalMinutes,
    totalWords,
    totalScenes,
    totalBars,
    activeDays,
    firstDateKey,
    lastDateKey,
    spanDays,
    sessionsPerActiveDay:
      activeDays > 0 ? round1(counted.length / activeDays) : null,
    minutesPerActiveDay:
      activeDays > 0 ? round1(totalMinutes / activeDays) : null,
    duration,
    wordsPerMinute,
    wordsPerHour,
    byWeekday,
    byTimeOfDay,
    unknownTimeCount,
    byDocument,
    omittedDocumentCount: allDocuments.length - byDocument.length,
    recent,
    previous,
    headline,
    detailLines,
  };
}

/** Calendar-day shift on a validated key (UTC-noon anchor, DST-immune;
 *  same math as goals.addDaysToGoalDateKey, kept local so the window
 *  code reads in one place). */
function shiftDateKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days, 12));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}
