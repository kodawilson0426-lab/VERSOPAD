// VersoPad wave14 lane8 — focus session stats (foundation).
//
// Descriptive layer only, for the two focus surfaces the app already
// has: stage-light Focus Mode (non-current sections dimmed) and Pure
// Focus (chrome-free, paragraph stage-light, typewriter scroll, HUD
// timer + session word delta in screens/canvasWiring.ts). Neither
// surface records history today; this module is the pure math a
// recorder/wiring layer can feed, answering:
//
//   - "What did that session look like?" describeFocusSession:
//     length, mode, net word movement, pace, pauses and longest
//     uninterrupted stretch, and how it sat against a length/word
//     target the writer set for the session, if they set one.
//   - "What do my focus sessions look like?" describeFocusDepth:
//     totals, length distribution and durational bands, Pure vs
//     stage-light split, pause shape, word pace overall and by
//     length band (with sample sizes, no causal claim), writer-set
//     targets reached as plain counts, per-document / per-type
//     totals, and a recent window restated next to the equal window
//     before it.
//
// This complements, and does not repeat, its neighbours:
// readingStats.describeSessionStats summarizes general writing
// sessions (WritingSessionRecord), goals.ts owns writer-chosen
// process goals and cumulative days, and canvasWiring.pureFocusHud
// renders the live in-session timer/delta. Focus sessions are their
// own record shape because they carry things writing sessions do
// not: a mode, active-vs-paused time, pause counts, longest
// uninterrupted stretch, and an optional per-session target.
//
// Descriptive means descriptive: no scores, no ranking, no streaks,
// no "behind/failed/missed" framing, and a short session or a
// trimming session is restated as plain counts, never as a verdict.
// A target not reached is reported as a share of what the writer
// set, with the reached count beside it — nothing is owed.
// Private-document sessions are excluded by default (matching
// goals.ts M12-06 handling) and only counted when the caller passes
// includePrivate; the excluded count is reported so the UI can say
// why totals differ, without revealing anything about those sessions.
//
// Unknown is not zero. A session with no word data has
// wordsDelta: null and stays out of every word figure (it is not a
// zero-word session); a session with no pause data has
// pauseCount: null and stays out of pause figures. Every derived
// figure names the sample it came from.
//
// Overlapping records are reported, not silently merged: totals
// count recorded session time, and `overlap` states how much of it
// was double-covered in wall-clock time, so the UI can be honest
// when a recorder double-writes. Exact duplicate ids are counted
// once (first record wins) and the duplicate count is reported.
//
// All normalization is defensive and total: corrupt records degrade
// field-by-field and never throw. The caller owns clocks — `now`
// and `todayKey` are options, and an in-progress session only
// accrues elapsed time when `now` is supplied, so results stay
// deterministic and testable. No UI, storage, timers, or bridge
// calls.

import type { DocumentType } from "../contract";
import {
  addDaysToGoalDateKey,
  diffGoalDateKeys,
  goalDateKey,
  isGoalDateKey,
} from "./goals";

export const FOCUS_DEPTH_DISCLAIMER =
  "This view describes focus sessions as recorded. Short sessions, " +
  "pauses, and trimming all count as part of the work; nothing here " +
  "is a score, and a target you set is a reference, not a debt.";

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

/* ------------------------------------------------------------------ */
/* Mode                                                                */
/* ------------------------------------------------------------------ */

/**
 * Which focus surface a session ran on. "stage-light" is the app's
 * Focus Mode (dimmed non-current sections, chrome present); "pure"
 * is Pure Focus (chrome-free). "unspecified" is honest absence: the
 * recorder did not say, so the session is never attributed to a mode
 * it may not have used.
 */
export type FocusMode = "pure" | "stage-light" | "unspecified";
export const FOCUS_MODES: readonly FocusMode[] = [
  "pure",
  "stage-light",
  "unspecified",
];

export const FOCUS_MODE_LABELS: Record<FocusMode, string> = {
  pure: "Pure Focus",
  "stage-light": "Focus mode",
  unspecified: "Focus (mode not recorded)",
};

/** Normalize recorder spellings ("pureFocus", "pure-focus", "focus",
 *  "stageLight", …) to a FocusMode. Anything unrecognized is
 *  "unspecified", never a guess. */
export function normalizeFocusMode(value: unknown): FocusMode {
  if (typeof value !== "string") return "unspecified";
  const key = value.trim().toLowerCase().replace(/[\s_]+/g, "-");
  if (key === "pure" || key === "pure-focus" || key === "purefocus") {
    return "pure";
  }
  if (
    key === "stage-light" ||
    key === "stagelight" ||
    key === "focus" ||
    key === "focus-mode" ||
    key === "dimmed"
  ) {
    return "stage-light";
  }
  return "unspecified";
}

/* ------------------------------------------------------------------ */
/* Length bands + duration formatting                                  */
/* ------------------------------------------------------------------ */

/**
 * Durational bands, named by length only. A band says how long a
 * session ran, nothing about how good it was; brief visits are a
 * normal way to check in on a piece.
 */
export type FocusLengthBandId =
  | "under-5"
  | "5-to-15"
  | "15-to-30"
  | "30-to-60"
  | "over-60";

export interface FocusLengthBand {
  id: FocusLengthBandId;
  label: string;
  /** Inclusive lower bound, active seconds. */
  minSeconds: number;
  /** Exclusive upper bound, active seconds; null = open-ended. */
  maxSeconds: number | null;
}

export const FOCUS_LENGTH_BANDS: readonly FocusLengthBand[] = [
  { id: "under-5", label: "Under 5 minutes", minSeconds: 0, maxSeconds: 5 * 60 },
  { id: "5-to-15", label: "5–15 minutes", minSeconds: 5 * 60, maxSeconds: 15 * 60 },
  { id: "15-to-30", label: "15–30 minutes", minSeconds: 15 * 60, maxSeconds: 30 * 60 },
  { id: "30-to-60", label: "30–60 minutes", minSeconds: 30 * 60, maxSeconds: 60 * 60 },
  { id: "over-60", label: "Over an hour", minSeconds: 60 * 60, maxSeconds: null },
];

/** Band for an active duration, or null when there is no timed
 *  duration to band (0/invalid is untimed, not "under 5"). */
export function focusLengthBand(
  activeSeconds: number,
): FocusLengthBandId | null {
  if (!Number.isFinite(activeSeconds) || activeSeconds <= 0) return null;
  for (const band of FOCUS_LENGTH_BANDS) {
    if (
      activeSeconds >= band.minSeconds &&
      (band.maxSeconds === null || activeSeconds < band.maxSeconds)
    ) {
      return band.id;
    }
  }
  return null;
}

/**
 * Writer-facing duration with second precision where it matters:
 * "45 seconds", "1 minute", "12 minutes", "1 hour 5 minutes".
 * At a minute or more the value rounds to the nearest minute
 * (90 seconds reads "2 minutes"); 0 or invalid input is
 * "0 minutes" so callers can distinguish empty from short.
 */
export function formatFocusDuration(totalSeconds: number): string {
  const seconds = Math.max(0, finiteOr(totalSeconds, 0));
  if (seconds === 0) return "0 minutes";
  if (seconds < 60) {
    const whole = Math.max(1, Math.round(seconds));
    return plural(whole, "second", "seconds");
  }
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return plural(minutes, "minute", "minutes");
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const hourPart = plural(hours, "hour", "hours");
  return rest === 0
    ? hourPart
    : `${hourPart} ${plural(rest, "minute", "minutes")}`;
}

/* ------------------------------------------------------------------ */
/* Session shape + normalization                                       */
/* ------------------------------------------------------------------ */

/**
 * Structural focus-session shape; a recorder may supply whichever
 * fields it actually measured. Durations accept ms/seconds/minutes
 * spellings (first finite one wins, in that order); word movement
 * accepts a delta or start/end counts; targets are the writer's own
 * per-session settings, never app defaults.
 */
export interface FocusSessionInput {
  id?: string;
  documentId?: string | null;
  docType?: string;
  /** "pure" / "pure-focus" / "stage-light" / "focus" / … */
  mode?: string;
  /** Local calendar day the session started (YYYY-MM-DD). */
  dateKey?: string;
  startedAt?: number;
  /** Null while the session is in progress. */
  endedAt?: number | null;
  completed?: boolean;
  durationMs?: number;
  durationSeconds?: number;
  durationMinutes?: number;
  /** WritingSessionRecord spelling of durationMinutes. */
  minutes?: number;
  /** Time actually in focus, excluding pauses, when measured. */
  activeMs?: number;
  activeSeconds?: number;
  activeMinutes?: number;
  /** Time paused inside the session, when measured. */
  pausedMs?: number;
  pausedSeconds?: number;
  pausedMinutes?: number;
  /** Pauses taken; omit when unmeasured (unknown is not zero). */
  pauseCount?: number;
  interruptions?: number;
  longestStretchMs?: number;
  longestStretchSeconds?: number;
  longestStretchMinutes?: number;
  /** Net words; negative after net deletions, kept honest. */
  wordsDelta?: number;
  /** WritingSessionRecord spelling of wordsDelta. */
  words?: number;
  wordsAtStart?: number;
  wordsAtEnd?: number;
  /** Pure Focus HUD spelling of the current/end word count. */
  wordCount?: number;
  /** Writer-set session length target, when they set one. */
  targetMs?: number;
  targetSeconds?: number;
  targetMinutes?: number;
  plannedMinutes?: number;
  /** Writer-set net-words target for the session. Deliberately not
   *  `goalWords`: that is the document-total goal in the HUD. */
  targetWords?: number;
  isPrivate?: boolean;
}

export interface FocusSession {
  id: string | null;
  documentId: string | null;
  docType: DocumentType | null;
  mode: FocusMode;
  dateKey: string | null;
  startedAt: number | null;
  endedAt: number | null;
  inProgress: boolean;
  /** Wall time in the session, pauses included. */
  durationSeconds: number;
  /** Time in focus, pauses excluded (equals duration when pauses
   *  were not measured). */
  activeSeconds: number;
  pausedSeconds: number;
  /** True when active/paused time was actually measured, so a
   *  pausedSeconds of 0 means "no pauses", not "not recorded". */
  pauseTimeKnown: boolean;
  pauseCount: number | null;
  longestStretchSeconds: number | null;
  /** Net words, or null when word movement was not recorded. */
  wordsDelta: number | null;
  targetSeconds: number | null;
  targetWords: number | null;
  isPrivate: boolean;
}

export interface FocusDepthOptions {
  /** Default false, matching goals.ts: private sessions count only
   *  when the writer opted in. */
  includePrivate?: boolean;
  /** Clock for in-progress elapsed time and the recent window.
   *  Without it, in-progress sessions contribute no invented time
   *  and the recent window anchors on the latest session day. */
  now?: number;
  todayKey?: string;
  timeZone?: string;
  /** Recent-window length in calendar days. Default 28. */
  recentDays?: number;
  /** Per-document rows kept. Default 10. */
  maxDocuments?: number;
}

const MAX_SESSION_SECONDS = 7 * 24 * 60 * 60; // matches goals.ts cap
const MAX_WORDS = 10_000_000;
const MAX_PAUSES = 100_000;
const MAX_SESSIONS = 10_000;
const DOCUMENT_TYPES: readonly DocumentType[] = [
  "song",
  "novel",
  "poem",
  "screenplay",
  "journal",
  "general",
];

/** First finite spelling wins; returns seconds, or null. */
function pickSeconds(
  ms: unknown,
  seconds: unknown,
  minutes: unknown,
): number | null {
  if (typeof ms === "number" && Number.isFinite(ms)) return ms / 1000;
  if (typeof seconds === "number" && Number.isFinite(seconds)) return seconds;
  if (typeof minutes === "number" && Number.isFinite(minutes)) {
    return minutes * 60;
  }
  return null;
}

function cleanSeconds(value: number | null): number {
  return value === null ? 0 : round1(clamp(value, 0, MAX_SESSION_SECONDS));
}

function cleanTargetSeconds(value: number | null): number | null {
  if (value === null || value <= 0) return null;
  return round1(clamp(value, 0, MAX_SESSION_SECONDS));
}

function cleanWordsDelta(input: FocusSessionInput): number | null {
  const direct =
    typeof input.wordsDelta === "number" && Number.isFinite(input.wordsDelta)
      ? input.wordsDelta
      : typeof input.words === "number" && Number.isFinite(input.words)
        ? input.words
        : null;
  if (direct !== null) {
    return clamp(Math.trunc(direct), -MAX_WORDS, MAX_WORDS);
  }
  const start = input.wordsAtStart;
  const end =
    typeof input.wordsAtEnd === "number" && Number.isFinite(input.wordsAtEnd)
      ? input.wordsAtEnd
      : typeof input.wordCount === "number" && Number.isFinite(input.wordCount)
        ? input.wordCount
        : null;
  if (
    typeof start === "number" &&
    Number.isFinite(start) &&
    end !== null
  ) {
    return clamp(Math.trunc(end) - Math.trunc(start), -MAX_WORDS, MAX_WORDS);
  }
  return null;
}

/**
 * Normalize one record, field by field. Returns null only when the
 * entry is not an object at all; a corrupt field degrades to its
 * unknown/zero form and never takes the session down with it.
 * Private sessions normalize like any other — exclusion is the
 * aggregate's job, and a caller describing a session it already
 * holds under the document's privacy may do so.
 */
export function normalizeFocusSession(
  input: unknown,
  options: FocusDepthOptions = {},
): FocusSession | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return null;
  }
  const raw = input as FocusSessionInput;
  const now =
    typeof options.now === "number" && Number.isFinite(options.now)
      ? options.now
      : null;

  const startedAt =
    typeof raw.startedAt === "number" && Number.isFinite(raw.startedAt)
      ? raw.startedAt
      : null;
  const endedAtRaw =
    typeof raw.endedAt === "number" && Number.isFinite(raw.endedAt)
      ? raw.endedAt
      : null;
  // An end before the start is corrupt, not a negative session:
  // keep the record, drop the impossible end (goals.ts precedent).
  const endedAt =
    endedAtRaw !== null && (startedAt === null || endedAtRaw >= startedAt)
      ? endedAtRaw
      : null;
  const inProgress =
    raw.completed === false ||
    (raw.completed !== true &&
      startedAt !== null &&
      endedAt === null &&
      raw.endedAt === null);

  const statedDuration = pickSeconds(
    raw.durationMs,
    raw.durationSeconds,
    typeof raw.durationMinutes === "number" && Number.isFinite(raw.durationMinutes)
      ? raw.durationMinutes
      : raw.minutes,
  );
  let durationSeconds: number;
  if (statedDuration !== null) {
    durationSeconds = cleanSeconds(statedDuration);
  } else if (startedAt !== null && endedAt !== null) {
    durationSeconds = cleanSeconds((endedAt - startedAt) / 1000);
  } else if (inProgress && startedAt !== null && now !== null) {
    durationSeconds = cleanSeconds((now - startedAt) / 1000);
  } else {
    durationSeconds = 0;
  }

  const statedActive = pickSeconds(
    raw.activeMs,
    raw.activeSeconds,
    raw.activeMinutes,
  );
  const statedPaused = pickSeconds(
    raw.pausedMs,
    raw.pausedSeconds,
    raw.pausedMinutes,
  );
  let activeSeconds: number;
  let pausedSeconds: number;
  let pauseTimeKnown = false;
  if (statedActive !== null) {
    activeSeconds = Math.min(cleanSeconds(statedActive), durationSeconds);
    pausedSeconds = round1(durationSeconds - activeSeconds);
    pauseTimeKnown = true;
  } else if (statedPaused !== null) {
    pausedSeconds = Math.min(cleanSeconds(statedPaused), durationSeconds);
    activeSeconds = round1(durationSeconds - pausedSeconds);
    pauseTimeKnown = true;
  } else {
    activeSeconds = durationSeconds;
    pausedSeconds = 0;
  }

  const pauseCountRaw =
    typeof raw.pauseCount === "number" && Number.isFinite(raw.pauseCount)
      ? raw.pauseCount
      : typeof raw.interruptions === "number" &&
          Number.isFinite(raw.interruptions)
        ? raw.interruptions
        : null;
  const pauseCount =
    pauseCountRaw === null
      ? null
      : clamp(Math.trunc(pauseCountRaw), 0, MAX_PAUSES);

  const statedStretch = pickSeconds(
    raw.longestStretchMs,
    raw.longestStretchSeconds,
    raw.longestStretchMinutes,
  );
  const longestStretchSeconds =
    statedStretch === null
      ? null
      : Math.min(cleanSeconds(statedStretch), activeSeconds);

  const targetWords =
    typeof raw.targetWords === "number" &&
    Number.isFinite(raw.targetWords) &&
    raw.targetWords > 0
      ? clamp(Math.trunc(raw.targetWords), 1, MAX_WORDS)
      : null;

  return {
    id:
      typeof raw.id === "string" && raw.id.trim() !== ""
        ? raw.id.trim().slice(0, 256)
        : null,
    documentId:
      typeof raw.documentId === "string" && raw.documentId.trim() !== ""
        ? raw.documentId.trim().slice(0, 256)
        : null,
    docType: DOCUMENT_TYPES.includes(raw.docType as DocumentType)
      ? (raw.docType as DocumentType)
      : null,
    mode: normalizeFocusMode(raw.mode),
    dateKey: isGoalDateKey(raw.dateKey)
      ? raw.dateKey
      : startedAt !== null
        ? goalDateKey(startedAt, options.timeZone) || null
        : null,
    startedAt,
    endedAt,
    inProgress,
    durationSeconds,
    activeSeconds,
    pausedSeconds,
    pauseTimeKnown,
    pauseCount,
    longestStretchSeconds,
    wordsDelta: cleanWordsDelta(raw),
    targetSeconds: cleanTargetSeconds(
      pickSeconds(
        raw.targetMs,
        raw.targetSeconds,
        typeof raw.targetMinutes === "number" &&
          Number.isFinite(raw.targetMinutes)
          ? raw.targetMinutes
          : raw.plannedMinutes,
      ),
    ),
    targetWords,
    isPrivate: raw.isPrivate === true,
  };
}

/* ------------------------------------------------------------------ */
/* One session                                                         */
/* ------------------------------------------------------------------ */

/** Pace needs a minute of active time before it says anything;
 *  below that a handful of words becomes a fiction per hour. */
export const MIN_PACE_ACTIVE_SECONDS = 60;

function paceWordsPerHour(session: FocusSession): number | null {
  if (
    session.wordsDelta === null ||
    session.activeSeconds < MIN_PACE_ACTIVE_SECONDS
  ) {
    return null;
  }
  return Math.round(session.wordsDelta / (session.activeSeconds / 3600));
}

export interface FocusSessionDescription extends FocusSession {
  band: FocusLengthBandId | null;
  bandLabel: string | null;
  /** Net pace over active time; null without word data or under a
   *  minute of active time. */
  wordsPerHour: number | null;
  /** Active time as a percent of the writer-set length target,
   *  uncapped (over 100 means the session ran past it). */
  targetSharePercent: number | null;
  reachedTimeTarget: boolean | null;
  reachedWordTarget: boolean | null;
  headline: string;
  detailLines: string[];
}

function wordsSentence(wordsDelta: number): string {
  if (wordsDelta === 0) return "The word count ended where it started.";
  if (wordsDelta > 0) {
    return `${plural(wordsDelta, "word", "words")} added, net.`;
  }
  return `${plural(Math.abs(wordsDelta), "word", "words")} trimmed, net.`;
}

/**
 * Describe a single session (e.g. the quiet summary on leaving Pure
 * Focus). Returns null only for a non-object entry. Targets are
 * restated as shares of what the writer set; running shorter is a
 * share, never a shortfall.
 */
export function describeFocusSession(
  input: unknown,
  options: FocusDepthOptions = {},
): FocusSessionDescription | null {
  const session = normalizeFocusSession(input, options);
  if (session === null) return null;

  const band = focusLengthBand(session.activeSeconds);
  const bandLabel =
    FOCUS_LENGTH_BANDS.find((b) => b.id === band)?.label ?? null;
  const wordsPerHour = paceWordsPerHour(session);
  const targetSharePercent =
    session.targetSeconds !== null
      ? round1((session.activeSeconds / session.targetSeconds) * 100)
      : null;
  const reachedTimeTarget =
    session.targetSeconds !== null
      ? session.activeSeconds >= session.targetSeconds
      : null;
  const reachedWordTarget =
    session.targetWords !== null && session.wordsDelta !== null
      ? session.wordsDelta >= session.targetWords
      : null;

  const modePhrase =
    session.mode === "pure"
      ? "in Pure Focus"
      : session.mode === "stage-light"
        ? "in focus mode"
        : "in focus";
  const headline =
    session.activeSeconds > 0
      ? `${formatFocusDuration(session.activeSeconds)} ${modePhrase}`
      : `A focus session${session.inProgress ? " in progress" : ""}`;

  const detailLines: string[] = [];
  if (session.inProgress) {
    detailLines.push("Still in progress; figures so far.");
  }
  if (session.wordsDelta !== null) {
    detailLines.push(wordsSentence(session.wordsDelta));
  }
  if (wordsPerHour !== null && wordsPerHour !== 0) {
    detailLines.push(
      wordsPerHour > 0
        ? `Net pace: about ${formatCount(wordsPerHour)} words an hour of focus time.`
        : `Net pace: about ${formatCount(Math.abs(wordsPerHour))} words an hour trimmed.`,
    );
  }
  if (session.pauseCount !== null && session.pauseCount > 0) {
    const pausedPart =
      session.pauseTimeKnown && session.pausedSeconds > 0
        ? ` (${formatFocusDuration(session.pausedSeconds)} paused)`
        : "";
    detailLines.push(
      `${plural(session.pauseCount, "pause", "pauses")} along the way${pausedPart}.`,
    );
  }
  if (
    session.longestStretchSeconds !== null &&
    session.longestStretchSeconds > 0 &&
    (session.pauseCount === null || session.pauseCount > 0)
  ) {
    detailLines.push(
      `Longest uninterrupted stretch: ${formatFocusDuration(session.longestStretchSeconds)}.`,
    );
  }
  if (session.targetSeconds !== null && targetSharePercent !== null) {
    detailLines.push(
      reachedTimeTarget
        ? `That reached the ${formatFocusDuration(session.targetSeconds)} you set.`
        : `That was ${formatCount(targetSharePercent)}% of the ${formatFocusDuration(session.targetSeconds)} you set.`,
    );
  }
  if (session.targetWords !== null && session.wordsDelta !== null) {
    detailLines.push(
      reachedWordTarget
        ? `That reached the ${plural(session.targetWords, "word", "words")} you set for the session.`
        : `The session target you set was ${plural(session.targetWords, "word", "words")}.`,
    );
  }

  return {
    ...session,
    band,
    bandLabel,
    wordsPerHour,
    targetSharePercent,
    reachedTimeTarget,
    reachedWordTarget,
    headline,
    detailLines,
  };
}

/* ------------------------------------------------------------------ */
/* Aggregate                                                           */
/* ------------------------------------------------------------------ */

export interface FocusDurationStats {
  /** Sessions with active time above zero. */
  timedSessions: number;
  meanMinutes: number | null;
  medianMinutes: number | null;
  /** Interquartile range: where the middle half of sessions land. */
  typicalRangeMinutes: { low: number; high: number } | null;
  longestMinutes: number | null;
  shortestMinutes: number | null;
}

export interface FocusBandStats {
  band: FocusLengthBandId;
  label: string;
  sessions: number;
  /** Share of timed sessions, 0–100, one decimal. */
  sharePercent: number;
  activeMinutes: number;
  /** Sessions in the band with word data and enough active time
   *  for a pace figure; the sample behind medianWordsPerHour. */
  paceSampleSessions: number;
  medianWordsPerHour: number | null;
}

export interface FocusModeStats {
  mode: FocusMode;
  label: string;
  sessions: number;
  sharePercent: number;
  activeMinutes: number;
  medianMinutes: number | null;
}

export interface FocusPauseStats {
  /** Sessions that recorded a pause count. */
  sessionsWithPauseData: number;
  sessionsWithPauses: number;
  sessionsWithoutPauses: number;
  totalPauses: number;
  /** Pauses per active hour across sessions with pause data. */
  pausesPerActiveHour: number | null;
  /** Sessions that measured active-vs-paused time. */
  sessionsWithPauseTime: number;
  totalPausedMinutes: number;
  /** Paused share of session wall time, measured sessions only. */
  pausedSharePercent: number | null;
  sessionsWithStretchData: number;
  medianLongestStretchMinutes: number | null;
  longestStretchMinutes: number | null;
}

export interface FocusWordStats {
  sessionsWithWordData: number;
  /** Net words across sessions with word data (can be negative). */
  netWords: number;
  sessionsNetGain: number;
  sessionsNetTrim: number;
  sessionsUnchanged: number;
  /** Sessions with word data and at least a minute of active time. */
  paceSampleSessions: number;
  /** Aggregate net pace over pace-sample sessions. */
  wordsPerActiveHour: number | null;
  /** Median of per-session paces, so one long session cannot
   *  speak for all of them. */
  medianWordsPerHour: number | null;
}

export interface FocusTargetStats {
  sessionsWithTimeTarget: number;
  reachedTimeTarget: number;
  /** Median active time as a percent of the set length. */
  medianTimeTargetSharePercent: number | null;
  sessionsWithWordTarget: number;
  reachedWordTarget: number;
}

export interface FocusDocumentStats {
  documentId: string | null;
  sessions: number;
  activeMinutes: number;
  /** Net words over sessions with word data. */
  netWords: number;
  sessionsWithWordData: number;
  lastDateKey: string | null;
}

export interface FocusDocTypeStats {
  docType: DocumentType | null;
  sessions: number;
  activeMinutes: number;
}

export interface FocusWindowStats {
  fromDateKey: string;
  toDateKey: string;
  days: number;
  sessions: number;
  activeMinutes: number;
  netWords: number;
  activeDays: number;
}

export interface FocusOverlapStats {
  /** Sessions whose recorded interval overlaps another's. */
  overlappingSessions: number;
  /** Wall-clock seconds covered by two or more sessions at once. */
  overlappedSeconds: number;
}

export interface FocusDepthStats {
  sessionCount: number;
  completedCount: number;
  inProgressCount: number;
  excludedPrivateCount: number;
  /** Entries that were not objects at all and could not be read. */
  unreadableCount: number;
  /** Records dropped because their id was already counted. */
  duplicateCount: number;
  includesPrivate: boolean;
  totalDurationMinutes: number;
  totalActiveMinutes: number;
  totalPausedMinutes: number;
  activeDays: number;
  firstDateKey: string | null;
  lastDateKey: string | null;
  /** Inclusive calendar days from first to last session day. */
  spanDays: number;
  sessionsPerActiveDay: number | null;
  activeMinutesPerActiveDay: number | null;
  duration: FocusDurationStats;
  bands: FocusBandStats[];
  byMode: FocusModeStats[];
  pauses: FocusPauseStats;
  words: FocusWordStats;
  targets: FocusTargetStats;
  byDocument: FocusDocumentStats[];
  omittedDocumentCount: number;
  byDocType: FocusDocTypeStats[];
  overlap: FocusOverlapStats;
  recent: FocusWindowStats | null;
  previous: FocusWindowStats | null;
  headline: string;
  detailLines: string[];
  disclaimer: string;
}

function overlapStats(
  sessions: readonly FocusSession[],
  now: number | null,
): FocusOverlapStats {
  const intervals = sessions
    .map((s) => {
      const start = s.startedAt;
      const end = s.endedAt ?? (s.inProgress ? now : null);
      return start !== null && end !== null && end > start
        ? { start, end }
        : null;
    })
    .filter((i): i is { start: number; end: number } => i !== null)
    .sort((a, b) => a.start - b.start || a.end - b.end);
  if (intervals.length < 2) {
    return { overlappingSessions: 0, overlappedSeconds: 0 };
  }

  // A session overlaps another iff it starts before some earlier
  // session ends, or the next session starts before it ends.
  let overlappingSessions = 0;
  let maxEndBefore = -Infinity;
  for (let i = 0; i < intervals.length; i++) {
    const next = intervals[i + 1];
    if (
      intervals[i].start < maxEndBefore ||
      (next !== undefined && next.start < intervals[i].end)
    ) {
      overlappingSessions++;
    }
    maxEndBefore = Math.max(maxEndBefore, intervals[i].end);
  }

  // Sweep events for wall time covered by two or more sessions.
  const events: Array<{ at: number; delta: number }> = [];
  for (const interval of intervals) {
    events.push({ at: interval.start, delta: 1 });
    events.push({ at: interval.end, delta: -1 });
  }
  events.sort((a, b) => a.at - b.at || a.delta - b.delta);
  let coverage = 0;
  let overlappedMs = 0;
  let previousAt = events[0].at;
  for (const event of events) {
    if (coverage >= 2) overlappedMs += event.at - previousAt;
    coverage += event.delta;
    previousAt = event.at;
  }
  return {
    overlappingSessions,
    overlappedSeconds: round1(overlappedMs / 1000),
  };
}

function windowStats(
  sessions: readonly FocusSession[],
  fromDateKey: string,
  toDateKey: string,
  days: number,
): FocusWindowStats {
  const inWindow = sessions.filter(
    (s) =>
      s.dateKey !== null && s.dateKey >= fromDateKey && s.dateKey <= toDateKey,
  );
  return {
    fromDateKey,
    toDateKey,
    days,
    sessions: inWindow.length,
    activeMinutes: round1(
      inWindow.reduce((sum, s) => sum + s.activeSeconds, 0) / 60,
    ),
    netWords: inWindow.reduce((sum, s) => sum + (s.wordsDelta ?? 0), 0),
    activeDays: new Set(inWindow.map((s) => s.dateKey)).size,
  };
}

function windowSentence(
  window: FocusWindowStats,
  days: number,
  when: string,
): string {
  if (window.sessions === 0) {
    return `No focus sessions in ${when} ${plural(days, "day", "days")}.`;
  }
  return `${formatFocusDuration(window.activeMinutes * 60)} of focus across ${plural(window.sessions, "session", "sessions")} in ${when} ${plural(days, "day", "days")}.`;
}

/**
 * Descriptive summary of a focus-session list. Totals count every
 * counted session; duration, pace, pause, and target figures each
 * use only the sessions that recorded the relevant data and say
 * so. The recent window is the last `recentDays` calendar days
 * ending today (or the latest session day when no clock is given),
 * restated beside the equal window before it — counts only, no
 * verdict attached to either.
 */
export function describeFocusDepth(
  sessions: readonly FocusSessionInput[],
  options: FocusDepthOptions = {},
): FocusDepthStats {
  const includePrivate = options.includePrivate === true;
  const now =
    typeof options.now === "number" && Number.isFinite(options.now)
      ? options.now
      : null;
  const list = (Array.isArray(sessions) ? sessions : []).slice(0, MAX_SESSIONS);

  let excludedPrivateCount = 0;
  let unreadableCount = 0;
  let duplicateCount = 0;
  const seenIds = new Set<string>();
  const counted: FocusSession[] = [];
  for (const entry of list) {
    const session = normalizeFocusSession(entry, options);
    if (session === null) {
      unreadableCount++;
      continue;
    }
    if (session.isPrivate && !includePrivate) {
      excludedPrivateCount++;
      continue;
    }
    if (session.id !== null) {
      if (seenIds.has(session.id)) {
        duplicateCount++;
        continue;
      }
      seenIds.add(session.id);
    }
    counted.push(session);
  }

  const totalDurationMinutes = round1(
    counted.reduce((sum, s) => sum + s.durationSeconds, 0) / 60,
  );
  const totalActiveMinutes = round1(
    counted.reduce((sum, s) => sum + s.activeSeconds, 0) / 60,
  );
  const totalPausedMinutes = round1(
    counted.reduce((sum, s) => sum + s.pausedSeconds, 0) / 60,
  );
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

  const timed = counted.filter((s) => s.activeSeconds > 0);
  const durations = timed
    .map((s) => s.activeSeconds / 60)
    .sort((a, b) => a - b);
  const duration: FocusDurationStats =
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
          longestMinutes: round1(durations[durations.length - 1]),
          shortestMinutes: round1(durations[0]),
        };

  const bands: FocusBandStats[] = FOCUS_LENGTH_BANDS.map((band) => {
    const inBand = timed.filter(
      (s) => focusLengthBand(s.activeSeconds) === band.id,
    );
    const paces = inBand
      .map(paceWordsPerHour)
      .filter((p): p is number => p !== null)
      .sort((a, b) => a - b);
    return {
      band: band.id,
      label: band.label,
      sessions: inBand.length,
      sharePercent:
        timed.length === 0 ? 0 : round1((inBand.length / timed.length) * 100),
      activeMinutes: round1(
        inBand.reduce((sum, s) => sum + s.activeSeconds, 0) / 60,
      ),
      paceSampleSessions: paces.length,
      medianWordsPerHour: paces.length === 0 ? null : Math.round(median(paces)),
    };
  });

  const byMode: FocusModeStats[] = FOCUS_MODES.map((mode) => {
    const inMode = counted.filter((s) => s.mode === mode);
    const modeDurations = inMode
      .filter((s) => s.activeSeconds > 0)
      .map((s) => s.activeSeconds / 60)
      .sort((a, b) => a - b);
    return {
      mode,
      label: FOCUS_MODE_LABELS[mode],
      sessions: inMode.length,
      sharePercent:
        counted.length === 0
          ? 0
          : round1((inMode.length / counted.length) * 100),
      activeMinutes: round1(
        inMode.reduce((sum, s) => sum + s.activeSeconds, 0) / 60,
      ),
      medianMinutes:
        modeDurations.length === 0 ? null : round1(median(modeDurations)),
    };
  });

  const withPauseData = counted.filter((s) => s.pauseCount !== null);
  const withPauseTime = counted.filter((s) => s.pauseTimeKnown);
  const withStretchData = counted.filter(
    (s) => s.longestStretchSeconds !== null && s.longestStretchSeconds > 0,
  );
  const pauseDataActiveSeconds = withPauseData.reduce(
    (sum, s) => sum + s.activeSeconds,
    0,
  );
  const pauseTimeWallSeconds = withPauseTime.reduce(
    (sum, s) => sum + s.durationSeconds,
    0,
  );
  const stretchMinutes = withStretchData
    .map((s) => (s.longestStretchSeconds as number) / 60)
    .sort((a, b) => a - b);
  const pauses: FocusPauseStats = {
    sessionsWithPauseData: withPauseData.length,
    sessionsWithPauses: withPauseData.filter((s) => (s.pauseCount as number) > 0)
      .length,
    sessionsWithoutPauses: withPauseData.filter((s) => s.pauseCount === 0)
      .length,
    totalPauses: withPauseData.reduce(
      (sum, s) => sum + (s.pauseCount as number),
      0,
    ),
    pausesPerActiveHour:
      pauseDataActiveSeconds > 0
        ? round1(
            withPauseData.reduce((sum, s) => sum + (s.pauseCount as number), 0) /
              (pauseDataActiveSeconds / 3600),
          )
        : null,
    sessionsWithPauseTime: withPauseTime.length,
    totalPausedMinutes: round1(
      withPauseTime.reduce((sum, s) => sum + s.pausedSeconds, 0) / 60,
    ),
    pausedSharePercent:
      pauseTimeWallSeconds > 0
        ? round1(
            (withPauseTime.reduce((sum, s) => sum + s.pausedSeconds, 0) /
              pauseTimeWallSeconds) *
              100,
          )
        : null,
    sessionsWithStretchData: withStretchData.length,
    medianLongestStretchMinutes:
      stretchMinutes.length === 0 ? null : round1(median(stretchMinutes)),
    longestStretchMinutes:
      stretchMinutes.length === 0
        ? null
        : round1(stretchMinutes[stretchMinutes.length - 1]),
  };

  const withWordData = counted.filter((s) => s.wordsDelta !== null);
  const paceSample = counted.filter((s) => paceWordsPerHour(s) !== null);
  const paceSampleSeconds = paceSample.reduce(
    (sum, s) => sum + s.activeSeconds,
    0,
  );
  const paceSampleWords = paceSample.reduce(
    (sum, s) => sum + (s.wordsDelta as number),
    0,
  );
  const sessionPaces = paceSample
    .map((s) => paceWordsPerHour(s) as number)
    .sort((a, b) => a - b);
  const words: FocusWordStats = {
    sessionsWithWordData: withWordData.length,
    netWords: withWordData.reduce((sum, s) => sum + (s.wordsDelta as number), 0),
    sessionsNetGain: withWordData.filter((s) => (s.wordsDelta as number) > 0)
      .length,
    sessionsNetTrim: withWordData.filter((s) => (s.wordsDelta as number) < 0)
      .length,
    sessionsUnchanged: withWordData.filter((s) => s.wordsDelta === 0).length,
    paceSampleSessions: paceSample.length,
    wordsPerActiveHour:
      paceSampleSeconds > 0
        ? Math.round(paceSampleWords / (paceSampleSeconds / 3600))
        : null,
    medianWordsPerHour:
      sessionPaces.length === 0 ? null : Math.round(median(sessionPaces)),
  };

  const withTimeTarget = counted.filter((s) => s.targetSeconds !== null);
  const targetShares = withTimeTarget
    .map((s) => (s.activeSeconds / (s.targetSeconds as number)) * 100)
    .sort((a, b) => a - b);
  const withWordTarget = counted.filter(
    (s) => s.targetWords !== null && s.wordsDelta !== null,
  );
  const targets: FocusTargetStats = {
    sessionsWithTimeTarget: withTimeTarget.length,
    reachedTimeTarget: withTimeTarget.filter(
      (s) => s.activeSeconds >= (s.targetSeconds as number),
    ).length,
    medianTimeTargetSharePercent:
      targetShares.length === 0 ? null : round1(median(targetShares)),
    sessionsWithWordTarget: withWordTarget.length,
    reachedWordTarget: withWordTarget.filter(
      (s) => (s.wordsDelta as number) >= (s.targetWords as number),
    ).length,
  };

  const documentMap = new Map<string, FocusDocumentStats>();
  for (const session of counted) {
    const key = session.documentId ?? "";
    const row = documentMap.get(key) ?? {
      documentId: session.documentId,
      sessions: 0,
      activeMinutes: 0,
      netWords: 0,
      sessionsWithWordData: 0,
      lastDateKey: null,
    };
    row.sessions++;
    row.activeMinutes = round1(row.activeMinutes + session.activeSeconds / 60);
    if (session.wordsDelta !== null) {
      row.netWords += session.wordsDelta;
      row.sessionsWithWordData++;
    }
    if (
      session.dateKey &&
      (row.lastDateKey === null || session.dateKey > row.lastDateKey)
    ) {
      row.lastDateKey = session.dateKey;
    }
    documentMap.set(key, row);
  }
  const allDocuments = [...documentMap.values()].sort(
    (a, b) =>
      b.activeMinutes - a.activeMinutes ||
      b.sessions - a.sessions ||
      (a.documentId ?? "").localeCompare(b.documentId ?? ""),
  );
  const maxDocuments = clamp(
    Math.floor(finiteOr(options.maxDocuments, 10)),
    0,
    1000,
  );
  const byDocument = allDocuments.slice(0, maxDocuments);

  const docTypeMap = new Map<string, FocusDocTypeStats>();
  for (const session of counted) {
    const key = session.docType ?? "";
    const row = docTypeMap.get(key) ?? {
      docType: session.docType,
      sessions: 0,
      activeMinutes: 0,
    };
    row.sessions++;
    row.activeMinutes = round1(row.activeMinutes + session.activeSeconds / 60);
    docTypeMap.set(key, row);
  }
  const byDocType = [...docTypeMap.values()].sort(
    (a, b) =>
      b.activeMinutes - a.activeMinutes ||
      b.sessions - a.sessions ||
      (a.docType ?? "").localeCompare(b.docType ?? ""),
  );

  const overlap = overlapStats(counted, now);

  const recentDays = clamp(Math.floor(finiteOr(options.recentDays, 28)), 1, 366);
  const anchorKey = isGoalDateKey(options.todayKey)
    ? options.todayKey
    : now !== null
      ? goalDateKey(now, options.timeZone) || lastDateKey
      : lastDateKey;
  let recent: FocusWindowStats | null = null;
  let previous: FocusWindowStats | null = null;
  if (anchorKey) {
    const recentFrom = addDaysToGoalDateKey(anchorKey, -(recentDays - 1));
    const previousTo = addDaysToGoalDateKey(recentFrom, -1);
    const previousFrom = addDaysToGoalDateKey(previousTo, -(recentDays - 1));
    recent = windowStats(counted, recentFrom, anchorKey, recentDays);
    previous = windowStats(counted, previousFrom, previousTo, recentDays);
  }

  const headline =
    counted.length === 0
      ? "No focus sessions recorded yet"
      : [
          plural(counted.length, "focus session", "focus sessions"),
          totalActiveMinutes > 0
            ? `${formatFocusDuration(totalActiveMinutes * 60)} of focus`
            : null,
          activeDays > 0 ? plural(activeDays, "active day", "active days") : null,
        ]
          .filter((part): part is string => part !== null)
          .join(" · ");

  const detailLines: string[] = [];
  if (counted.length === 0) {
    detailLines.push(
      "The first focus session starts the record, whenever it comes.",
    );
  } else {
    if (duration.medianMinutes !== null && duration.typicalRangeMinutes) {
      detailLines.push(
        `A typical session runs about ${formatFocusDuration(duration.medianMinutes * 60)}; the middle half land between ${formatCount(duration.typicalRangeMinutes.low)} and ${formatCount(duration.typicalRangeMinutes.high)} minutes.`,
      );
    }
    const pure = byMode.find((m) => m.mode === "pure");
    const stageLight = byMode.find((m) => m.mode === "stage-light");
    if (pure && stageLight && pure.sessions > 0 && stageLight.sessions > 0) {
      detailLines.push(
        `${plural(pure.sessions, "session", "sessions")} in Pure Focus, ${plural(stageLight.sessions, "session", "sessions")} in focus mode.`,
      );
    }
    if (pauses.sessionsWithPauseData > 0) {
      detailLines.push(
        pauses.sessionsWithPauses === 0
          ? `No pauses recorded across ${plural(pauses.sessionsWithPauseData, "session", "sessions")} that tracked them.`
          : `${plural(pauses.totalPauses, "pause", "pauses")} across ${plural(pauses.sessionsWithPauseData, "session", "sessions")} that tracked them; ${plural(pauses.sessionsWithoutPauses, "session", "sessions")} ran without a pause.`,
      );
    }
    if (words.medianWordsPerHour !== null) {
      detailLines.push(
        words.medianWordsPerHour >= 0
          ? `Typical net pace: about ${formatCount(words.medianWordsPerHour)} words an hour of focus time.`
          : `Typical sessions trimmed more than they added, net ${formatCount(Math.abs(words.medianWordsPerHour))} words an hour.`,
      );
    }
    if (targets.sessionsWithTimeTarget > 0) {
      detailLines.push(
        `Sessions reached the length you set in ${formatCount(targets.reachedTimeTarget)} of ${plural(targets.sessionsWithTimeTarget, "session", "sessions")} that had one.`,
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
    if (overlap.overlappingSessions > 0) {
      detailLines.push(
        `Some recorded sessions overlap in time (${formatFocusDuration(overlap.overlappedSeconds)} double-covered), so totals count recorded session time rather than wall-clock time.`,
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
    duplicateCount,
    includesPrivate: includePrivate,
    totalDurationMinutes,
    totalActiveMinutes,
    totalPausedMinutes,
    activeDays,
    firstDateKey,
    lastDateKey,
    spanDays,
    sessionsPerActiveDay:
      activeDays > 0 ? round1(counted.length / activeDays) : null,
    activeMinutesPerActiveDay:
      activeDays > 0 ? round1(totalActiveMinutes / activeDays) : null,
    duration,
    bands,
    byMode,
    pauses,
    words,
    targets,
    byDocument,
    omittedDocumentCount: allDocuments.length - byDocument.length,
    byDocType,
    overlap,
    recent,
    previous,
    headline,
    detailLines,
    disclaimer: FOCUS_DEPTH_DISCLAIMER,
  };
}
