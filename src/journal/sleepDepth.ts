/*
 * VersoPad sleep depth (wave 27, lane 4) — pure functions, no I/O.
 *
 * Descriptive patterns in the sleep the writer declared on journal
 * entries: a duration exactly as stated (a figure with its unit, a
 * stated range, an approximate figure, or the writer's own word),
 * bedtime and wake clock times exactly as stated, the writer's own
 * descriptor and marker words, whether the writer declared that
 * they dreamt, the order of stated duration bands through entries,
 * runs and quiet gaps between days that carry a sleep mark,
 * breadth across months and years, recent windows beside the
 * windows before them, and returns to a descriptor after a quiet
 * stretch.
 *
 * Writer-declared only, by design:
 * - Sleep exists here only when the writer marked it: a `sleep` /
 *   `declaredSleep` / `slept` / `sleepDuration` / `sleptFor` /
 *   `sleepHours` / `sleepMinutes` / `bedtime` / `declaredBedtime`
 *   / `wentToBed` / `sleepBedtime` / `wake` / `wakeTime` /
 *   `wokeAt` / `declaredWake` / `wakeUp` / `dreamt` /
 *   `sleepDescriptor(s)` / `sleepMarker(s)` field, or a `sleep:` /
 *   `slept:` / `bedtime:` / `wake:` / `dreamt:` / `sleep-marker:`
 *   tag (plus a bare `sleep` or `dreamt` tag). Titles and body
 *   text are NEVER scanned: an entry describing a sleepless night,
 *   with no mark, is an unmarked entry here, whatever it describes.
 *   A bare tag like `tired` or `nap` is an ordinary tag, not a
 *   sleep mark — only the namespaced spellings above count. The
 *   entry's own timestamp is when the entry was written; it is
 *   never read as a bedtime, a wake time, or a sleep duration.
 * - `dreamt:` is its own small declaration — the writer stating
 *   that they dreamt, did not, remember, do not remember, are
 *   unsure, or their own word for it — and is distinct from
 *   dreamDepth. This module never reads `dream:` motif tags, bare
 *   `dream` tags, dream kinds, or any other dream-log mark, and a
 *   `dreamt:` mark names no motif and interprets nothing. Sleep
 *   marks likewise imply nothing about dreaming, and a `dreamt:`
 *   mark implies no duration or timing.
 * - Duration, bedtime, and wake are separate declarations and none
 *   is derived from another. A stated bedtime beside a stated wake
 *   time is counted as two stated clock times in their clock
 *   windows; the elapsed time between them is never calculated,
 *   because the writer did not state a duration and the clock
 *   times carry no dates. A stated duration likewise sets no
 *   bedtime or wake time. Extra duration declarations on one entry
 *   are reported as extras, never summed together.
 * - A duration is kept exactly as stated. A figure with a stated
 *   unit ("7h30m", "450m") is expressed in minutes by plain unit
 *   arithmetic and grouped into the stated-duration bands in
 *   SLEEP_DURATION_BANDS; an approximate figure ("about 7h") keeps
 *   its approximate flag beside its band. A bare figure with no
 *   stated unit ("slept:7") keeps its figure and gets no minutes
 *   and no band — the unit is not guessed. (The `sleepHours` and
 *   `sleepMinutes` fields carry their unit in the field name.) A
 *   stated range keeps both ends, invents no midpoint, and is
 *   banded only when both ends fall in one band. The writer's own
 *   duration word ("short", "all-night") is kept as written with
 *   no minutes and no band invented for it.
 * - Clock times are kept exactly as stated. "11:30pm" and "23:30"
 *   state the same clock time and share a clock window; a bare
 *   hour with no meridiem and no minutes ("wake:7") is ambiguous
 *   and is counted as an unusable mark rather than guessed at,
 *   while "bedtime:23" states its hour plainly. A timing word
 *   ("bedtime:late", "wake:early") is kept as the writer's word
 *   with no clock time or window invented for it. Declared clock
 *   times carry no date and are never shifted to another day;
 *   patterns are grouped by the entry's own journal day.
 * - Nothing here grades sleep or the writer. There is no score, no
 *   ranking of bands, windows, or descriptors, no notion of enough
 *   or too little, no diagnosis, and no health claim in either
 *   direction. Bands and windows are plain arithmetic groupings of
 *   what was stated, with their thresholds written out; descriptor
 *   words are the writer's vocabulary, counted as written and
 *   never merged, reworded, or judged. The order of duration
 *   bands describes the order of marks, not how any night went.
 * - Cross-reads need both sides declared. Mood and energy beside
 *   sleep are writer marks on the same entry: co-occurrence counts
 *   with sample sizes, never a cause and never a health claim.
 * - No schedule and nothing to keep up: declared days add up and
 *   stay counted, a quiet stretch with no sleep mark subtracts
 *   nothing, and declaring again after a long gap is counted as a
 *   return. A run is consecutive calendar days each carrying a
 *   sleep mark — a description of the marks, not a target. An
 *   unmarked day says nothing about whether the writer slept.
 * - Private means private, as in the other depth modules: a
 *   private or locked entry contributes an existence count only.
 *   Its sleep marks, tags, and text are never read, and every
 *   exclusion is counted and stated in the returned label, never
 *   silent.
 * - Sample sizes are stated everywhere, and observations are gated
 *   so a handful of entries is described as a handful of entries,
 *   not dressed up as a pattern.
 */

import {
  addDays,
  dateKey,
  daysBetween,
  isDateKey,
  isPrivateForAnalytics,
  todayKey,
} from "./journal";
import {
  extractWriterMoodEnergy,
  normalizeMoodLabel,
  type JournalDepth2Entry,
} from "./journalDepth2";

export const SLEEP_DEPTH_DISCLAIMER =
  "These patterns only arrange the sleep marks you declared yourself — " +
  "durations, bedtimes, wake times, descriptors, and dreamt marks on your " +
  "entries, each as stated. They do not read your entries for sleep, " +
  "calculate a duration from clock times, grade your sleep, or make any " +
  "health claim.";

/** Default safety cap on shown per-entry profiles; most recent kept. */
export const SLEEP_DEPTH_DEFAULT_MAX_PROFILES = 200;
/** Default safety cap on shown labels (descriptors, markers, moods, …). */
export const SLEEP_DEPTH_DEFAULT_MAX_LABELS = 24;
/** Quiet days before declaring a descriptor again counts as a return. */
export const SLEEP_DEPTH_DEFAULT_RETURN_QUIET_DAYS = 30;
/** Length of the recent window compared with the window before it. */
export const SLEEP_DEPTH_DEFAULT_WINDOW_DAYS = 30;
/** Marked entries a pattern needs before an observation describes it. */
export const SLEEP_DEPTH_MIN_OBSERVATION_SAMPLE = 5;

/** Descriptors declared on a single entry at most; extras are counted. */
const MAX_DESCRIPTORS_PER_ENTRY = 8;
const MAX_MARKERS_PER_ENTRY = 12;
/** Longest writer label kept (markers can be short phrases). */
const MAX_SLEEP_LABEL_LENGTH = 60;
/** Safety caps on shown month / route / return / matrix rows. */
const MAX_MONTH_ROWS = 240;
const MAX_ROUTE_ROWS = 48;
const MAX_RETURN_ROWS = 24;
const MAX_MATRIX_ROWS = 96;

// ---------------------------------------------------------------------------
// writer labels
// ---------------------------------------------------------------------------

/**
 * Normalize a writer's sleep label: lowercase, spaces and
 * underscores become hyphens, a leading `#` is dropped, other
 * punctuation is dropped. Returns null for empty, over-long, or
 * punctuation-only input. The words themselves are never judged,
 * merged, or reworded — "woke-often" and "restless" stay two
 * labels until the writer uses one spelling.
 */
export function normalizeSleepLabel(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const label = raw
    .trim()
    .replace(/^#+/, "")
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{N}-]/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (!label || label.length > MAX_SLEEP_LABEL_LENGTH) return null;
  return label;
}

/**
 * A display form of a normalized label ("woke-often" reads as
 * "Woke often"). Display only: the normalized label is the
 * identity, and this form is never parsed back.
 */
export function displaySleepLabel(label: string): string {
  const normalized = normalizeSleepLabel(label);
  if (!normalized) return "";
  const words = normalized.split("-").join(" ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// ---------------------------------------------------------------------------
// declared duration: figure, range, approximate, or the writer's word
// ---------------------------------------------------------------------------

/**
 * Stated-duration bands. A band is a plain arithmetic grouping of a
 * duration the writer stated with a unit, by the thresholds below
 * and nothing else; the bands carry no notion of enough or too
 * little, and a duration with no stated unit or stated as a word
 * is not banded at all.
 */
export type SleepDurationBand =
  | "under-5h"
  | "5-to-under-6h"
  | "6-to-under-7h"
  | "7-to-under-8h"
  | "8-to-under-9h"
  | "9-to-under-10h"
  | "10h-or-more";

export const SLEEP_DURATION_BAND_ORDER: readonly SleepDurationBand[] =
  Object.freeze([
    "under-5h",
    "5-to-under-6h",
    "6-to-under-7h",
    "7-to-under-8h",
    "8-to-under-9h",
    "9-to-under-10h",
    "10h-or-more",
  ]);

export const SLEEP_DURATION_BAND_LABELS: Readonly<
  Record<SleepDurationBand, string>
> = Object.freeze({
  "under-5h": "Stated under 5h",
  "5-to-under-6h": "Stated 5h to under 6h",
  "6-to-under-7h": "Stated 6h to under 7h",
  "7-to-under-8h": "Stated 7h to under 8h",
  "8-to-under-9h": "Stated 8h to under 9h",
  "9-to-under-10h": "Stated 9h to under 10h",
  "10h-or-more": "Stated 10h or more",
});

export interface SleepDurationBandRange {
  band: SleepDurationBand;
  label: string;
  /** Inclusive lower bound, in stated minutes. */
  minMinutes: number;
  /** Exclusive upper bound in stated minutes; null = no upper bound. */
  maxMinutesExclusive: number | null;
}

/** Band thresholds, stated in minutes of stated duration. */
export const SLEEP_DURATION_BANDS: readonly SleepDurationBandRange[] =
  Object.freeze([
    { band: "under-5h", label: "Stated under 5h", minMinutes: 0, maxMinutesExclusive: 300 },
    { band: "5-to-under-6h", label: "Stated 5h to under 6h", minMinutes: 300, maxMinutesExclusive: 360 },
    { band: "6-to-under-7h", label: "Stated 6h to under 7h", minMinutes: 360, maxMinutesExclusive: 420 },
    { band: "7-to-under-8h", label: "Stated 7h to under 8h", minMinutes: 420, maxMinutesExclusive: 480 },
    { band: "8-to-under-9h", label: "Stated 8h to under 9h", minMinutes: 480, maxMinutesExclusive: 540 },
    { band: "9-to-under-10h", label: "Stated 9h to under 10h", minMinutes: 540, maxMinutesExclusive: 600 },
    { band: "10h-or-more", label: "Stated 10h or more", minMinutes: 600, maxMinutesExclusive: null },
  ]);

/**
 * The band of a stated duration in minutes, by the thresholds in
 * SLEEP_DURATION_BANDS. Null when the value is not a finite,
 * non-negative number — the band is arithmetic on what was
 * declared, never a reading of a night.
 */
export function sleepDurationBandForMinutes(
  minutes: number,
): SleepDurationBand | null {
  if (!Number.isFinite(minutes) || minutes < 0) return null;
  for (const range of SLEEP_DURATION_BANDS) {
    if (
      minutes >= range.minMinutes &&
      (range.maxMinutesExclusive === null ||
        minutes < range.maxMinutesExclusive)
    ) {
      return range.band;
    }
  }
  return "10h-or-more";
}

/**
 * A sleep duration exactly as the writer declared it. A single
 * figure with a stated unit sets `minutes` (and `lowMinutes` /
 * `highMinutes` to the same figure); a stated range sets
 * `lowMinutes` / `highMinutes` with `minutes` null — no midpoint
 * is invented — and is banded only when both ends share one band.
 * A bare figure with no stated unit keeps `figure` with
 * `unitDeclared: false` and no minutes or band. A word ("short")
 * sets `declaredWord`, with no figure invented for it. `stated`
 * keeps the writer's own spelling of the declaration.
 */
export interface DeclaredSleepDuration {
  stated: string;
  /** Single stated duration in minutes, or null (range/word/bare). */
  minutes: number | null;
  lowMinutes: number | null;
  highMinutes: number | null;
  /** The bare figure when no unit was stated, else null. */
  figure: number | null;
  unitDeclared: boolean;
  /** True when stated with "~" / "about" / "around" / "roughly". */
  approximate: boolean;
  band: SleepDurationBand | null;
  /** Bands a stated range spans, when it spans more than one. */
  spannedBands: SleepDurationBand[];
  /** The writer's duration word as normalized, when stated as a word. */
  declaredWord: string | null;
}

/** Longest stated duration kept as usable: 48 hours, as stated. */
const MAX_STATED_MINUTES = 48 * 60;

const round2 = (value: number): number => Math.round(value * 100) / 100;

function usableMinutes(minutes: number): boolean {
  return Number.isFinite(minutes) && minutes >= 0 && minutes <= MAX_STATED_MINUTES;
}

const HOUR_UNIT = "(?:h|hr|hrs|hour|hours)";
const MINUTE_UNIT = "(?:m|min|mins|minute|minutes)";
const ANY_UNIT = `(?:${HOUR_UNIT}|${MINUTE_UNIT})`;
const DURATION_RANGE_RE = new RegExp(
  `^(\\d+(?:\\.\\d+)?)\\s*(${ANY_UNIT})?\\s*(?:-|–|—|to)\\s*(\\d+(?:\\.\\d+)?)\\s*(${ANY_UNIT})?$`,
  "i",
);
const DURATION_COLON_RE = /^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/;
const DURATION_HOURS_RE = new RegExp(
  `^(\\d+(?:\\.\\d+)?)\\s*${HOUR_UNIT}(?:\\s*(?:and\\s*)?(\\d+(?:\\.\\d+)?)\\s*${MINUTE_UNIT})?$`,
  "i",
);
const DURATION_MINUTES_RE = new RegExp(
  `^(\\d+(?:\\.\\d+)?)\\s*${MINUTE_UNIT}$`,
  "i",
);
const DURATION_BARE_RE = /^\d+(?:\.\d+)?$/;
const APPROXIMATE_RE = /^(?:~|about|around|roughly|approx\.?)\s*/i;

function unitMinutes(value: number, unit: string): number {
  return /^h/i.test(unit) ? value * 60 : value;
}

function singleDuration(
  stated: string,
  minutes: number,
  approximate: boolean,
): DeclaredSleepDuration | null {
  if (!usableMinutes(minutes)) return null;
  const rounded = round2(minutes);
  return {
    stated,
    minutes: rounded,
    lowMinutes: rounded,
    highMinutes: rounded,
    figure: null,
    unitDeclared: true,
    approximate,
    band: sleepDurationBandForMinutes(rounded),
    spannedBands: [],
    declaredWord: null,
  };
}

/**
 * Parse a writer-declared sleep duration: a figure with a unit
 * ("7h", "7.5 hours", "450m", "7h30m", "7 hours 30 minutes",
 * "7:30" as hours:minutes), a stated range ("6-8h", "6h to 8h"),
 * an approximate figure ("about 7h", "~450m"), a bare figure with
 * no unit ("7" — kept, unbanded), or the writer's own word
 * ("short", "all-night" — kept, unbanded). `unitHint` ("h" / "m")
 * supplies the unit for a bare figure, as the `sleepHours` /
 * `sleepMinutes` field names do; a unit written with the figure
 * wins over the hint. Returns null for anything else — an unusable
 * mark is stated by the caller, never repaired by guessing.
 */
export function parseDeclaredSleepDuration(
  raw: unknown,
  unitHint?: "h" | "m",
): DeclaredSleepDuration | null {
  if (typeof raw === "number") {
    if (!Number.isFinite(raw) || raw < 0) return null;
    if (!unitHint) {
      return {
        stated: String(raw),
        minutes: null,
        lowMinutes: null,
        highMinutes: null,
        figure: raw,
        unitDeclared: false,
        approximate: false,
        band: null,
        spannedBands: [],
        declaredWord: null,
      };
    }
    return singleDuration(String(raw), unitHint === "h" ? raw * 60 : raw, false);
  }
  if (typeof raw !== "string") return null;
  const stated = raw.trim();
  if (!stated || stated.length > MAX_SLEEP_LABEL_LENGTH) return null;
  const approximate = APPROXIMATE_RE.test(stated);
  const text = stated.replace(APPROXIMATE_RE, "").trim();
  if (!text) return null;

  if (!/\d/.test(text)) {
    const word = normalizeSleepLabel(text);
    if (!word) return null;
    return {
      stated,
      minutes: null,
      lowMinutes: null,
      highMinutes: null,
      figure: null,
      unitDeclared: false,
      approximate,
      band: null,
      spannedBands: [],
      declaredWord: word,
    };
  }

  const range = DURATION_RANGE_RE.exec(text);
  if (range && (range[2] !== undefined || range[4] !== undefined)) {
    const firstUnit = range[2] ?? (range[4] as string);
    const secondUnit = range[4] ?? (range[2] as string);
    const first = unitMinutes(Number(range[1]), firstUnit);
    const second = unitMinutes(Number(range[3]), secondUnit);
    const low = round2(Math.min(first, second));
    const high = round2(Math.max(first, second));
    if (!usableMinutes(low) || !usableMinutes(high)) return null;
    const lowBand = sleepDurationBandForMinutes(low) as SleepDurationBand;
    const highBand = sleepDurationBandForMinutes(high) as SleepDurationBand;
    const band = lowBand === highBand ? lowBand : null;
    const spannedBands =
      band === null
        ? SLEEP_DURATION_BAND_ORDER.slice(
            SLEEP_DURATION_BAND_ORDER.indexOf(lowBand),
            SLEEP_DURATION_BAND_ORDER.indexOf(highBand) + 1,
          )
        : [];
    return {
      stated,
      minutes: null,
      lowMinutes: low,
      highMinutes: high,
      figure: null,
      unitDeclared: true,
      approximate,
      band,
      spannedBands,
      declaredWord: null,
    };
  }

  const colon = DURATION_COLON_RE.exec(text);
  if (colon) {
    const minutes =
      Number(colon[1]) * 60 +
      Number(colon[2]) +
      (colon[3] !== undefined ? Number(colon[3]) / 60 : 0);
    return singleDuration(stated, minutes, approximate);
  }

  const hours = DURATION_HOURS_RE.exec(text);
  if (hours) {
    const hourValue = Number(hours[1]);
    const minuteValue =
      hours[2] !== undefined ? Number(hours[2]) : null;
    // "7.5h30m" and "7h90m" do not state a plain duration.
    if (minuteValue !== null && (!Number.isInteger(hourValue) || minuteValue >= 60)) {
      return null;
    }
    return singleDuration(
      stated,
      hourValue * 60 + (minuteValue ?? 0),
      approximate,
    );
  }

  const minutesOnly = DURATION_MINUTES_RE.exec(text);
  if (minutesOnly) {
    return singleDuration(stated, Number(minutesOnly[1]), approximate);
  }

  if (DURATION_BARE_RE.test(text)) {
    const figure = Number(text);
    if (unitHint) {
      return singleDuration(
        stated,
        unitHint === "h" ? figure * 60 : figure,
        approximate,
      );
    }
    return {
      stated,
      minutes: null,
      lowMinutes: null,
      highMinutes: null,
      figure,
      unitDeclared: false,
      approximate,
      band: null,
      spannedBands: [],
      declaredWord: null,
    };
  }
  return null;
}

/**
 * Words that state a duration in the writer's own terms when they
 * arrive through `sleep:` / `slept:`; any other word there is a
 * descriptor. Kept as written, never banded.
 */
const DURATION_WORDS: ReadonlySet<string> = new Set([
  "short",
  "long",
  "brief",
  "lengthy",
  "all-night",
  "none",
  "no-sleep",
  "zero",
]);

// ---------------------------------------------------------------------------
// declared clock times: bedtime and wake windows
// ---------------------------------------------------------------------------

/**
 * Clock windows for a stated bedtime. Plain clock groupings of the
 * stated time, in evening-through-night order; a window says when
 * on the clock the stated time falls and nothing about the night.
 */
export type SleepBedtimeWindow =
  | "18-21"
  | "21-22"
  | "22-23"
  | "23-00"
  | "00-01"
  | "01-02"
  | "02-04"
  | "04-18";

export const SLEEP_BEDTIME_WINDOWS: ReadonlyArray<{
  id: SleepBedtimeWindow;
  label: string;
  fromMinute: number;
  toMinuteExclusive: number;
}> = Object.freeze([
  { id: "18-21", label: "Bedtime stated 6:00–8:59pm", fromMinute: 18 * 60, toMinuteExclusive: 21 * 60 },
  { id: "21-22", label: "Bedtime stated 9:00–9:59pm", fromMinute: 21 * 60, toMinuteExclusive: 22 * 60 },
  { id: "22-23", label: "Bedtime stated 10:00–10:59pm", fromMinute: 22 * 60, toMinuteExclusive: 23 * 60 },
  { id: "23-00", label: "Bedtime stated 11:00–11:59pm", fromMinute: 23 * 60, toMinuteExclusive: 24 * 60 },
  { id: "00-01", label: "Bedtime stated 12:00–12:59am", fromMinute: 0, toMinuteExclusive: 60 },
  { id: "01-02", label: "Bedtime stated 1:00–1:59am", fromMinute: 60, toMinuteExclusive: 120 },
  { id: "02-04", label: "Bedtime stated 2:00–3:59am", fromMinute: 120, toMinuteExclusive: 240 },
  { id: "04-18", label: "Bedtime stated 4:00am–5:59pm", fromMinute: 240, toMinuteExclusive: 18 * 60 },
]);

/** Clock windows for a stated wake time, in morning order. */
export type SleepWakeWindow =
  | "00-04"
  | "04-05"
  | "05-06"
  | "06-07"
  | "07-08"
  | "08-09"
  | "09-10"
  | "10-24";

export const SLEEP_WAKE_WINDOWS: ReadonlyArray<{
  id: SleepWakeWindow;
  label: string;
  fromMinute: number;
  toMinuteExclusive: number;
}> = Object.freeze([
  { id: "00-04", label: "Wake stated 12:00–3:59am", fromMinute: 0, toMinuteExclusive: 240 },
  { id: "04-05", label: "Wake stated 4:00–4:59am", fromMinute: 240, toMinuteExclusive: 300 },
  { id: "05-06", label: "Wake stated 5:00–5:59am", fromMinute: 300, toMinuteExclusive: 360 },
  { id: "06-07", label: "Wake stated 6:00–6:59am", fromMinute: 360, toMinuteExclusive: 420 },
  { id: "07-08", label: "Wake stated 7:00–7:59am", fromMinute: 420, toMinuteExclusive: 480 },
  { id: "08-09", label: "Wake stated 8:00–8:59am", fromMinute: 480, toMinuteExclusive: 540 },
  { id: "09-10", label: "Wake stated 9:00–9:59am", fromMinute: 540, toMinuteExclusive: 600 },
  { id: "10-24", label: "Wake stated 10:00am–11:59pm", fromMinute: 600, toMinuteExclusive: 24 * 60 },
]);

export type SleepClockKind = "bedtime" | "wake";
export type SleepClockWindow = SleepBedtimeWindow | SleepWakeWindow;

/** Bedtime window for a stated clock minute (0–1439, wraps). */
export function sleepBedtimeWindowForMinutes(
  minutes: number,
): SleepBedtimeWindow {
  const m = Number.isFinite(minutes)
    ? ((Math.trunc(minutes) % 1440) + 1440) % 1440
    : 0;
  for (const window of SLEEP_BEDTIME_WINDOWS) {
    if (m >= window.fromMinute && m < window.toMinuteExclusive) return window.id;
  }
  return "04-18";
}

/** Wake window for a stated clock minute (0–1439, wraps). */
export function sleepWakeWindowForMinutes(minutes: number): SleepWakeWindow {
  const m = Number.isFinite(minutes)
    ? ((Math.trunc(minutes) % 1440) + 1440) % 1440
    : 0;
  for (const window of SLEEP_WAKE_WINDOWS) {
    if (m >= window.fromMinute && m < window.toMinuteExclusive) return window.id;
  }
  return "10-24";
}

/** "23:30" for a clock minute (0–1439, wraps). */
export function formatSleepClock(minutes: number): string {
  const m = Number.isFinite(minutes)
    ? ((Math.trunc(minutes) % 1440) + 1440) % 1440
    : 0;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

/**
 * A bedtime or wake time exactly as the writer declared it. A
 * stated clock time sets `minutes` (since midnight), its canonical
 * `clock` spelling, and its clock `window`; a timing word
 * ("late", "early") sets `declaredWord` with no clock time or
 * window invented. `stated` keeps the writer's own spelling. No
 * date is attached and no duration is ever derived from a pair of
 * these.
 */
export interface DeclaredClockTime {
  kind: SleepClockKind;
  stated: string;
  minutes: number | null;
  clock: string | null;
  window: SleepClockWindow | null;
  declaredWord: string | null;
}

const CLOCK_RE =
  /^(\d{1,2})(?::([0-5]\d))?\s*(am|pm|a\.m\.|p\.m\.)?$/i;

/**
 * Parse a writer-declared bedtime or wake time: a 24-hour clock
 * time ("23:30", "07:05"), a 12-hour clock time ("11:30pm",
 * "7am"), a plainly stated hour ("bedtime:23", "wake:0"), the
 * words "midnight" / "noon", or the writer's own timing word
 * ("late", "early", "after-midnight" — kept as a word). A bare
 * hour from 1–12 with no meridiem and no minutes is ambiguous and
 * returns null rather than being guessed; so does anything else
 * unusable, and the caller states it as an unusable mark.
 */
export function parseDeclaredClockTime(
  raw: unknown,
  kind: SleepClockKind,
): DeclaredClockTime | null {
  if (typeof raw !== "string") return null;
  const stated = raw.trim();
  if (!stated || stated.length > MAX_SLEEP_LABEL_LENGTH) return null;
  const lower = stated.toLowerCase();

  const clockResult = (minutes: number): DeclaredClockTime => ({
    kind,
    stated,
    minutes,
    clock: formatSleepClock(minutes),
    window:
      kind === "bedtime"
        ? sleepBedtimeWindowForMinutes(minutes)
        : sleepWakeWindowForMinutes(minutes),
    declaredWord: null,
  });

  if (lower === "midnight") return clockResult(0);
  if (lower === "noon" || lower === "midday") return clockResult(12 * 60);

  if (!/\d/.test(stated)) {
    const word = normalizeSleepLabel(stated);
    if (!word) return null;
    return {
      kind,
      stated,
      minutes: null,
      clock: null,
      window: null,
      declaredWord: word,
    };
  }

  const match = CLOCK_RE.exec(stated);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = match[2] !== undefined ? Number(match[2]) : null;
  const meridiem = match[3]?.toLowerCase().replace(/\./g, "") ?? null;
  if (meridiem) {
    if (hour < 1 || hour > 12) return null;
    const hour24 = (hour % 12) + (meridiem === "pm" ? 12 : 0);
    return clockResult(hour24 * 60 + (minute ?? 0));
  }
  if (hour === 24 && minute === 0) return clockResult(0);
  if (hour > 23) return null;
  // A bare 1–12 with no meridiem and no minutes could be either
  // side of the clock; it is not guessed.
  if (minute === null && hour >= 1 && hour <= 12) return null;
  return clockResult(hour * 60 + (minute ?? 0));
}

// ---------------------------------------------------------------------------
// the dreamt declaration (distinct from dreamDepth)
// ---------------------------------------------------------------------------

/**
 * The writer's own statement about dreaming, in canonical words.
 * This is a declaration about the night as the writer stated it —
 * no motif, no meaning, and no dream-log mark is read here.
 */
export type SleepDreamtState =
  | "yes"
  | "no"
  | "remembered"
  | "not-remembered"
  | "unsure";

export const SLEEP_DREAMT_STATES: readonly SleepDreamtState[] = Object.freeze([
  "yes",
  "no",
  "remembered",
  "not-remembered",
  "unsure",
]);

export const SLEEP_DREAMT_STATE_LABELS: Readonly<
  Record<SleepDreamtState, string>
> = Object.freeze({
  yes: "Dreamt: yes, as declared",
  no: "Dreamt: no, as declared",
  remembered: "Dreamt: remembered, as declared",
  "not-remembered": "Dreamt: not remembered, as declared",
  unsure: "Dreamt: unsure, as declared",
});

const DREAMT_ALIASES: Readonly<Record<string, SleepDreamtState>> = Object.freeze({
  yes: "yes",
  y: "yes",
  true: "yes",
  dreamt: "yes",
  dreamed: "yes",
  no: "no",
  n: "no",
  false: "no",
  "did-not": "no",
  remembered: "remembered",
  remember: "remembered",
  recalled: "remembered",
  recall: "remembered",
  "not-remembered": "not-remembered",
  "dont-remember": "not-remembered",
  "do-not-remember": "not-remembered",
  "no-recall": "not-remembered",
  unsure: "unsure",
  unknown: "unsure",
  "not-sure": "unsure",
});

/** Fold a writer dreamt word to its canonical state, or null. */
export function normalizeSleepDreamtState(
  raw: unknown,
): SleepDreamtState | null {
  if (typeof raw === "boolean") return raw ? "yes" : "no";
  const label = normalizeSleepLabel(raw);
  return label ? (DREAMT_ALIASES[label] ?? null) : null;
}

// ---------------------------------------------------------------------------
// entry writing-time bands + weekdays (when entries were actually written)
// ---------------------------------------------------------------------------

export type SleepHourBand =
  | "overnight"
  | "early-morning"
  | "morning"
  | "midday"
  | "afternoon"
  | "evening"
  | "late-evening";

export const SLEEP_HOUR_BANDS: ReadonlyArray<{
  id: SleepHourBand;
  label: string;
  fromHour: number;
  toHour: number;
}> = Object.freeze([
  { id: "overnight", label: "Written overnight (12–4am)", fromHour: 0, toHour: 4 },
  { id: "early-morning", label: "Written early morning (5–7am)", fromHour: 5, toHour: 7 },
  { id: "morning", label: "Written morning (8–11am)", fromHour: 8, toHour: 11 },
  { id: "midday", label: "Written midday (12–1pm)", fromHour: 12, toHour: 13 },
  { id: "afternoon", label: "Written afternoon (2–5pm)", fromHour: 14, toHour: 17 },
  { id: "evening", label: "Written evening (6–9pm)", fromHour: 18, toHour: 21 },
  { id: "late-evening", label: "Written late evening (10–11pm)", fromHour: 22, toHour: 23 },
]);

/** Writing-time hour band for a local hour 0–23 (out-of-range wraps). */
export function sleepHourBandForHour(hour: number): SleepHourBand {
  const h = Number.isFinite(hour) ? ((Math.trunc(hour) % 24) + 24) % 24 : 0;
  for (const band of SLEEP_HOUR_BANDS) {
    if (h >= band.fromHour && h <= band.toHour) return band.id;
  }
  return "overnight";
}

/** Local hour (0–23) of a timestamp in `timeZone`. */
export function sleepLocalHour(timestamp: number, timeZone?: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(timestamp));
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  return Number.isFinite(hour) ? hour % 24 : 0;
}

export type SleepWeekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const SLEEP_WEEKDAY_LABELS: readonly string[] = Object.freeze([
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
]);

/** Weekday (0=Sunday) of a YYYY-MM-DD date key. */
export function sleepWeekdayOf(key: string): SleepWeekday {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() as SleepWeekday;
}

// ---------------------------------------------------------------------------
// input contract: writer-declared sleep marks
// ---------------------------------------------------------------------------

/**
 * An entry as sleep depth reads it. Every sleep field is optional
 * and writer-applied; the same marks can arrive as namespaced tags
 * instead (see extractSleepMarks). Titles and body text are never
 * scanned for marks, and dream-log fields/tags are never read —
 * `dreamt` here is the writer's own yes/no/remembered statement,
 * distinct from dreamDepth's motifs. `mood`, `energy`, and
 * `methodId` ride along from the depth-2 contract for the
 * declared-only co-occurrence cross-read.
 */
export interface SleepEntry extends JournalDepth2Entry {
  /**
   * True marks a sleep entry with no detail; a string (or list)
   * declares a duration ("7h30m") or descriptor ("restless"); a
   * number declares a bare duration figure with no stated unit;
   * false turns sleep marks off entirely.
   */
  sleep?: boolean | string | number | readonly string[];
  /** Declared duration(s) or descriptor(s), as `sleep`. */
  declaredSleep?: string | readonly string[];
  /** Declared duration as stated ("7h30m", "about 7h", 7, …). */
  slept?: string | number;
  /** Declared duration as stated; a word stays a duration word. */
  sleepDuration?: string | number;
  /** Alias for `sleepDuration`. */
  sleptFor?: string | number;
  /** Declared duration in hours; the unit is in the field name. */
  sleepHours?: number;
  /** Declared duration in minutes; the unit is in the field name. */
  sleepMinutes?: number;
  /** Declared bedtime clock time or timing word ("23:30", "late"). */
  bedtime?: string | boolean;
  declaredBedtime?: string;
  wentToBed?: string;
  sleepBedtime?: string;
  /** Declared wake clock time or timing word ("07:05", "early"). */
  wake?: string | boolean;
  wakeTime?: string;
  wokeAt?: string;
  declaredWake?: string;
  wakeUp?: string;
  /**
   * The writer's own statement about dreaming: true/false, a
   * canonical word ("remembered", "unsure", …), or their own word.
   * Distinct from dreamDepth; names no motif.
   */
  dreamt?: boolean | string;
  /** The writer's own descriptor word(s) ("restless", "settled"). */
  sleepDescriptor?: string;
  sleepDescriptors?: readonly string[];
  /** A small detail the writer noted ("nap", "alarm", "woke-once"). */
  sleepMarker?: string;
  sleepMarkers?: readonly string[];
}

export type SleepMarkSource =
  | "field"
  | "tag"
  | "field-and-tag"
  | "explicit-off"
  | "private"
  | "none";

/** The writer-declared sleep marks read from one entry. */
export interface SleepMarks {
  /** True when a usable mark (or a bare sleep mark) was declared. */
  isMarked: boolean;
  source: SleepMarkSource;
  /** Declared duration exactly as stated, or null. First wins. */
  duration: DeclaredSleepDuration | null;
  /** Extra duration declarations beyond the first, as stated.
   *  Reported, never summed with the first. */
  extraDurations: DeclaredSleepDuration[];
  /** Declared bedtime exactly as stated, or null. First wins. */
  bedtime: DeclaredClockTime | null;
  extraBedtimes: DeclaredClockTime[];
  /** Declared wake time exactly as stated, or null. First wins. */
  wake: DeclaredClockTime | null;
  extraWakes: DeclaredClockTime[];
  /** Canonical dreamt state, or null when none/custom. First wins. */
  dreamtState: SleepDreamtState | null;
  /** Dreamt declaration as a label: the canonical state, or the
   *  writer's own word when it sits outside the table. */
  dreamtLabel: string | null;
  /** Extra dreamt declarations beyond the first, as labels. */
  extraDreamt: string[];
  /** Writer descriptor words, deduplicated, in the order marked. */
  descriptors: string[];
  /** Small details noted beside the sleep mark, in order marked. */
  markers: string[];
  /** Marks that could not be used (empty, over-long, unparsable,
   *  ambiguous), by mark kind. */
  invalidMarks: string[];
  /** Marks past the per-entry safety caps, counted, never silent. */
  truncatedMarks: number;
  /** True when the entry is private/locked and nothing was read. */
  withheldPrivate: boolean;
}

const emptyMarks = (
  source: SleepMarkSource,
  withheldPrivate: boolean,
): SleepMarks => ({
  isMarked: false,
  source,
  duration: null,
  extraDurations: [],
  bedtime: null,
  extraBedtimes: [],
  wake: null,
  extraWakes: [],
  dreamtState: null,
  dreamtLabel: null,
  extraDreamt: [],
  descriptors: [],
  markers: [],
  invalidMarks: [],
  truncatedMarks: 0,
  withheldPrivate,
});

/**
 * A tag a UI can store for a declared duration or descriptor (or a
 * bare sleep mark). A duration keeps its stated spelling; a word
 * stores its normalized label.
 */
export function sleepTagFor(value?: string | number): string | null {
  if (value === undefined) return "sleep";
  if (typeof value === "number") {
    return Number.isFinite(value) && value >= 0 ? `sleep:${value}` : null;
  }
  const parsed = parseDeclaredSleepDuration(value);
  if (!parsed) return null;
  if (parsed.declaredWord !== null) return `sleep:${parsed.declaredWord}`;
  return `sleep:${parsed.stated.replace(/\s+/g, "")}`;
}

/** A tag a UI can store for a declared slept duration, as stated. */
export function sleptTagFor(value: string | number): string | null {
  const tag = sleepTagFor(value);
  return tag === null || tag === "sleep"
    ? null
    : `slept:${tag.slice("sleep:".length)}`;
}

/** A tag a UI can store for a declared bedtime, as stated. */
export function bedtimeTagFor(value: string): string | null {
  const parsed = parseDeclaredClockTime(value, "bedtime");
  if (!parsed) return null;
  return parsed.declaredWord !== null
    ? `bedtime:${parsed.declaredWord}`
    : `bedtime:${parsed.stated.replace(/\s+/g, "")}`;
}

/** A tag a UI can store for a declared wake time, as stated. */
export function wakeTagFor(value: string): string | null {
  const parsed = parseDeclaredClockTime(value, "wake");
  if (!parsed) return null;
  return parsed.declaredWord !== null
    ? `wake:${parsed.declaredWord}`
    : `wake:${parsed.stated.replace(/\s+/g, "")}`;
}

/** A tag a UI can store for a dreamt declaration. */
export function dreamtTagFor(value: boolean | string): string | null {
  const state = normalizeSleepDreamtState(value);
  if (state) return `dreamt:${state}`;
  const label = normalizeSleepLabel(value);
  return label ? `dreamt:${label}` : null;
}

export function sleepMarkerTagFor(marker: string): string | null {
  const label = normalizeSleepLabel(marker);
  return label ? `sleep-marker:${label}` : null;
}

/**
 * Read the writer-declared sleep marks from one entry.
 *
 * Fields and tags are both honored and merged (descriptors and
 * markers deduplicated in marked order). The first declared
 * duration, bedtime, wake time, and dreamt statement win; extras
 * are reported, not silently dropped and never summed or averaged
 * into the first. Duration, timing, and dreamt never imply one
 * another, and no duration is calculated from bedtime and wake. A
 * private/locked entry returns empty marks with `withheldPrivate`
 * set — its fields and tags are not read at all. An explicit
 * `sleep: false` field turns sleep marks off and overrides every
 * other mark (`dreamt: false` is different: it is the writer
 * declaring they did not dream, and it marks the entry).
 * Dream-log marks (`dream:` tags and friends) are never consulted.
 */
export function extractSleepMarks(entry: SleepEntry): SleepMarks {
  if (isPrivateForAnalytics(entry)) return emptyMarks("private", true);
  if (entry.sleep === false) return emptyMarks("explicit-off", false);

  const marks = emptyMarks("none", false);
  let sawField = false;
  let sawTag = false;
  let bareMark = false;

  const pushDescriptor = (raw: unknown): void => {
    const label = normalizeSleepLabel(raw);
    if (!label) {
      marks.invalidMarks.push("sleep-descriptor");
      return;
    }
    if (marks.descriptors.includes(label)) return;
    if (marks.descriptors.length >= MAX_DESCRIPTORS_PER_ENTRY) {
      marks.truncatedMarks++;
      return;
    }
    marks.descriptors.push(label);
  };

  const pushMarker = (raw: unknown): void => {
    const label = normalizeSleepLabel(raw);
    if (!label) {
      marks.invalidMarks.push("sleep-marker");
      return;
    }
    if (marks.markers.includes(label)) return;
    if (marks.markers.length >= MAX_MARKERS_PER_ENTRY) {
      marks.truncatedMarks++;
      return;
    }
    marks.markers.push(label);
  };

  const pushDuration = (
    raw: string | number,
    kind: "sleep" | "slept" | "sleep-duration",
    unitHint?: "h" | "m",
  ): void => {
    const parsed = parseDeclaredSleepDuration(raw, unitHint);
    if (!parsed) {
      marks.invalidMarks.push(kind);
      return;
    }
    // Through `sleep:` / `slept:`, a word outside the small
    // duration-word set is the writer's descriptor ("restless"),
    // not a duration word. Through an explicit duration field,
    // the word stays a duration word as declared.
    if (
      parsed.declaredWord !== null &&
      kind !== "sleep-duration" &&
      !DURATION_WORDS.has(parsed.declaredWord)
    ) {
      pushDescriptor(parsed.declaredWord);
      return;
    }
    if (marks.duration) marks.extraDurations.push(parsed);
    else marks.duration = parsed;
  };

  const pushClock = (raw: string, kind: SleepClockKind): void => {
    const parsed = parseDeclaredClockTime(raw, kind);
    if (!parsed) {
      marks.invalidMarks.push(kind);
      return;
    }
    if (kind === "bedtime") {
      if (marks.bedtime) marks.extraBedtimes.push(parsed);
      else marks.bedtime = parsed;
    } else if (marks.wake) marks.extraWakes.push(parsed);
    else marks.wake = parsed;
  };

  const pushDreamt = (raw: boolean | string): void => {
    const state = normalizeSleepDreamtState(raw);
    const label = state ?? normalizeSleepLabel(raw);
    if (!label) {
      marks.invalidMarks.push("dreamt");
      return;
    }
    if (marks.dreamtLabel !== null) {
      marks.extraDreamt.push(label);
      return;
    }
    marks.dreamtState = state;
    marks.dreamtLabel = label;
  };

  // Fields first, so a field declaration wins over a tag.
  if (entry.sleep === true) {
    sawField = true;
    bareMark = true;
  } else if (entry.sleep !== undefined) {
    sawField = true;
    if (typeof entry.sleep === "object") {
      for (const value of entry.sleep) pushDuration(value, "sleep");
    } else {
      pushDuration(entry.sleep, "sleep");
    }
  }
  if (entry.declaredSleep !== undefined) {
    sawField = true;
    if (typeof entry.declaredSleep === "object") {
      for (const value of entry.declaredSleep) pushDuration(value, "sleep");
    } else {
      pushDuration(entry.declaredSleep, "sleep");
    }
  }
  if (entry.slept !== undefined) {
    sawField = true;
    pushDuration(entry.slept, "slept");
  }
  if (entry.sleepDuration !== undefined) {
    sawField = true;
    pushDuration(entry.sleepDuration, "sleep-duration");
  }
  if (entry.sleptFor !== undefined) {
    sawField = true;
    pushDuration(entry.sleptFor, "sleep-duration");
  }
  if (entry.sleepHours !== undefined) {
    sawField = true;
    pushDuration(entry.sleepHours, "sleep-duration", "h");
  }
  if (entry.sleepMinutes !== undefined) {
    sawField = true;
    pushDuration(entry.sleepMinutes, "sleep-duration", "m");
  }
  if (entry.bedtime !== undefined) {
    sawField = true;
    if (entry.bedtime === true) bareMark = true;
    else if (entry.bedtime === false) marks.invalidMarks.push("bedtime");
    else pushClock(entry.bedtime, "bedtime");
  }
  if (entry.declaredBedtime !== undefined) {
    sawField = true;
    pushClock(entry.declaredBedtime, "bedtime");
  }
  if (entry.wentToBed !== undefined) {
    sawField = true;
    pushClock(entry.wentToBed, "bedtime");
  }
  if (entry.sleepBedtime !== undefined) {
    sawField = true;
    pushClock(entry.sleepBedtime, "bedtime");
  }
  if (entry.wake !== undefined) {
    sawField = true;
    if (entry.wake === true) bareMark = true;
    else if (entry.wake === false) marks.invalidMarks.push("wake");
    else pushClock(entry.wake, "wake");
  }
  if (entry.wakeTime !== undefined) {
    sawField = true;
    pushClock(entry.wakeTime, "wake");
  }
  if (entry.wokeAt !== undefined) {
    sawField = true;
    pushClock(entry.wokeAt, "wake");
  }
  if (entry.declaredWake !== undefined) {
    sawField = true;
    pushClock(entry.declaredWake, "wake");
  }
  if (entry.wakeUp !== undefined) {
    sawField = true;
    pushClock(entry.wakeUp, "wake");
  }
  if (entry.dreamt !== undefined) {
    sawField = true;
    pushDreamt(entry.dreamt);
  }
  if (entry.sleepDescriptor !== undefined) {
    sawField = true;
    pushDescriptor(entry.sleepDescriptor);
  }
  for (const descriptor of entry.sleepDescriptors ?? []) {
    sawField = true;
    pushDescriptor(descriptor);
  }
  if (entry.sleepMarker !== undefined) {
    sawField = true;
    pushMarker(entry.sleepMarker);
  }
  for (const marker of entry.sleepMarkers ?? []) {
    sawField = true;
    pushMarker(marker);
  }

  // Then tags, in the order the writer applied them. Only the
  // namespaced spellings count; a bare `tired` tag, and every
  // dream-log tag (`dream:…` and friends), are left alone.
  for (const rawTag of entry.tags ?? []) {
    if (typeof rawTag !== "string") continue;
    const tag = rawTag.trim().replace(/^#+/, "");
    const match =
      /^(sleep-marker|sleep|slept|bedtime|wake|dreamt)\s*(?:[:=]\s*(.*))?$/i.exec(
        tag,
      );
    if (!match) continue;
    sawTag = true;
    const head = match[1].toLowerCase();
    const value = match[2];
    const hasValue = value !== undefined && value.trim() !== "";
    if (value !== undefined && !hasValue) {
      // "slept:" with nothing after the colon states no mark; it is
      // counted as unusable, unlike a bare `sleep` / `dreamt` tag.
      marks.invalidMarks.push(head);
      continue;
    }
    if (head === "sleep") {
      if (hasValue) pushDuration(value, "sleep");
      else bareMark = true;
    } else if (head === "slept") {
      if (hasValue) pushDuration(value, "slept");
      else marks.invalidMarks.push("slept");
    } else if (head === "bedtime") {
      if (hasValue) pushClock(value, "bedtime");
      else marks.invalidMarks.push("bedtime");
    } else if (head === "wake") {
      if (hasValue) pushClock(value, "wake");
      else marks.invalidMarks.push("wake");
    } else if (head === "dreamt") {
      // A bare `dreamt` tag is the writer declaring they dreamt.
      pushDreamt(hasValue ? value : true);
    } else {
      pushMarker(value ?? "");
    }
  }

  marks.isMarked =
    bareMark ||
    marks.duration !== null ||
    marks.bedtime !== null ||
    marks.wake !== null ||
    marks.dreamtLabel !== null ||
    marks.descriptors.length > 0 ||
    marks.markers.length > 0;
  marks.source =
    sawField && sawTag
      ? "field-and-tag"
      : sawField
        ? "field"
        : sawTag
          ? "tag"
          : "none";
  return marks;
}

/** True when the writer declared a usable sleep mark on this entry. */
export function isSleepMarkedEntry(entry: SleepEntry): boolean {
  return extractSleepMarks(entry).isMarked;
}

// ---------------------------------------------------------------------------
// per-entry text profile (structure only, readable entries only)
// ---------------------------------------------------------------------------

export type SleepShape =
  | "empty"
  | "single-line"
  | "paragraphs"
  | "list"
  | "mixed";

export const SLEEP_SHAPE_LABELS: Readonly<Record<SleepShape, string>> =
  Object.freeze({
    empty: "Empty",
    "single-line": "Single line",
    paragraphs: "Paragraphs",
    list: "List",
    mixed: "Mixed",
  });

/**
 * Structural shape of an entry's text. Counts only — no words are
 * kept, quoted, or interpreted, the text never creates or alters a
 * sleep mark, and this profile is only ever built for entries the
 * writer did not make private.
 */
export interface SleepTextProfile {
  words: number;
  characters: number;
  lines: number;
  nonEmptyLines: number;
  paragraphs: number;
  listLines: number;
  checklistLines: number;
  checkedLines: number;
  headingLines: number;
  questionLines: number;
  shape: SleepShape;
  lengthBand: string;
}

export interface SleepLengthBand {
  id: string;
  label: string;
  minWords: number;
  maxWords: number | null;
}

export const SLEEP_LENGTH_BANDS: readonly SleepLengthBand[] = Object.freeze([
  { id: "empty", label: "Empty", minWords: 0, maxWords: 0 },
  { id: "note", label: "Note (1–49 words)", minWords: 1, maxWords: 49 },
  { id: "short", label: "Short (50–199 words)", minWords: 50, maxWords: 199 },
  { id: "medium", label: "Medium (200–499 words)", minWords: 200, maxWords: 499 },
  { id: "long", label: "Long (500+ words)", minWords: 500, maxWords: null },
]);

function lengthBandFor(words: number): string {
  for (const band of SLEEP_LENGTH_BANDS) {
    if (
      words >= band.minWords &&
      (band.maxWords === null || words <= band.maxWords)
    ) {
      return band.id;
    }
  }
  return "long";
}

const LIST_LINE_RE = /^\s*(?:[-*+•]|\d+[.)])\s+\S/;
const CHECKLIST_LINE_RE = /^\s*(?:[-*+•]\s*)?\[( |x|X)\]\s+\S/;
const CHECKED_LINE_RE = /^\s*(?:[-*+•]\s*)?\[(x|X)\]\s+\S/;
const HEADING_LINE_RE = /^\s*#{1,6}\s+\S/;

/** Structural profile of one entry's body text. Counts only. */
export function profileSleepText(
  bodyText: string | undefined,
): SleepTextProfile {
  const text = typeof bodyText === "string" ? bodyText : "";
  const lines = text === "" ? [] : text.split(/\r\n|\r|\n/);
  const nonEmpty = lines.filter((line) => line.trim() !== "");
  const words =
    text.trim() === "" ? 0 : text.trim().split(/\s+/).filter(Boolean).length;
  const paragraphs =
    text.trim() === ""
      ? 0
      : text.split(/\n\s*\n/).filter((p) => p.trim() !== "").length;
  const listLines = nonEmpty.filter((line) => LIST_LINE_RE.test(line)).length;
  const checklistLines = nonEmpty.filter((line) =>
    CHECKLIST_LINE_RE.test(line),
  ).length;
  const checkedLines = nonEmpty.filter((line) =>
    CHECKED_LINE_RE.test(line),
  ).length;
  const headingLines = nonEmpty.filter((line) =>
    HEADING_LINE_RE.test(line),
  ).length;
  const questionLines = nonEmpty.filter((line) =>
    line.trim().endsWith("?"),
  ).length;

  let shape: SleepShape;
  if (nonEmpty.length === 0) shape = "empty";
  else if (nonEmpty.length === 1) shape = "single-line";
  else if (listLines + checklistLines >= nonEmpty.length / 2 && paragraphs <= 1) {
    shape = "list";
  } else if (listLines + checklistLines > 0) shape = "mixed";
  else shape = "paragraphs";

  return {
    words,
    characters: text.length,
    lines: lines.length,
    nonEmptyLines: nonEmpty.length,
    paragraphs,
    listLines,
    checklistLines,
    checkedLines,
    headingLines,
    questionLines,
    shape,
    lengthBand: lengthBandFor(words),
  };
}

/** One readable entry, profiled: its sleep marks and clock facts. */
export interface SleepEntryProfile {
  id: string;
  /** The entry's own journal day; declared clock times carry no
   *  date and are never shifted onto another day. */
  dateKey: string;
  /** YYYY-MM of the entry's local day. */
  monthKey: string;
  year: number;
  weekday: SleepWeekday;
  /** Local hour the entry was written, 0–23. Writing time only;
   *  never a bedtime, wake time, or sleep duration. */
  hour: number;
  hourBand: SleepHourBand;
  isMarked: boolean;
  source: SleepMarkSource;
  duration: DeclaredSleepDuration | null;
  bedtime: DeclaredClockTime | null;
  wake: DeclaredClockTime | null;
  dreamtState: SleepDreamtState | null;
  dreamtLabel: string | null;
  descriptors: string[];
  markers: string[];
  /** Writer mood words on the same entry (co-occurrence only). */
  moods: string[];
  energyLabel: string | null;
  energyRating: number | null;
  /** Writer-named method on the same entry, or null. */
  methodId: string | null;
  text: SleepTextProfile;
}

export interface SleepProfileOptions {
  timeZone?: string;
}

function methodIdOf(entry: SleepEntry): string | null {
  if (typeof entry.methodId === "string") {
    const fromField = normalizeMoodLabel(entry.methodId);
    if (fromField) return fromField;
  }
  for (const rawTag of entry.tags ?? []) {
    if (typeof rawTag !== "string") continue;
    const match = /^method\s*[:=]\s*(.*)$/i.exec(
      rawTag.trim().replace(/^#+/, ""),
    );
    if (match) {
      const label = normalizeMoodLabel(match[1]);
      if (label) return label;
    }
  }
  return null;
}

/**
 * Profile one entry, or null when it is not readable here (private/
 * locked, or a bad timestamp). Unmarked readable entries still
 * profile, with empty marks — the aggregate counts them plainly.
 */
export function profileSleepEntry(
  entry: SleepEntry,
  options: SleepProfileOptions = {},
): SleepEntryProfile | null {
  if (!Number.isFinite(entry.createdAt)) return null;
  if (isPrivateForAnalytics(entry)) return null;
  let key: string;
  let hour: number;
  try {
    key = dateKey(entry.createdAt, options.timeZone);
    hour = sleepLocalHour(entry.createdAt, options.timeZone);
  } catch {
    return null;
  }
  const marks = extractSleepMarks(entry);
  const moodEnergy = extractWriterMoodEnergy(entry);
  return {
    id: entry.id,
    dateKey: key,
    monthKey: key.slice(0, 7),
    year: Number(key.slice(0, 4)),
    weekday: sleepWeekdayOf(key),
    hour,
    hourBand: sleepHourBandForHour(hour),
    isMarked: marks.isMarked,
    source: marks.source,
    duration: marks.duration,
    bedtime: marks.bedtime,
    wake: marks.wake,
    dreamtState: marks.dreamtState,
    dreamtLabel: marks.dreamtLabel,
    descriptors: marks.descriptors,
    markers: marks.markers,
    moods: moodEnergy.moods,
    energyLabel: moodEnergy.energyLabel,
    energyRating: moodEnergy.energyRating,
    methodId: methodIdOf(entry),
    text: profileSleepText(entry.bodyText),
  };
}

/**
 * Readable entries declaring one sleep value, in timestamp order.
 * The query is folded the same way marks are and matches a
 * descriptor, a marker, a dreamt label, a stated-duration band, a
 * bedtime window, or a wake window ("restless", "remembered",
 * "7-to-under-8h", "23-00"). Private entries never appear, even
 * when they carry the mark.
 */
export function filterSleepEntries(
  entries: readonly SleepEntry[],
  query: string,
  options: SleepProfileOptions = {},
): SleepEntryProfile[] {
  const label = normalizeSleepLabel(query);
  if (!label) return [];
  const profiles: SleepEntryProfile[] = [];
  const sorted = [...entries].sort(
    (a, b) =>
      (Number.isFinite(a.createdAt) ? a.createdAt : 0) -
        (Number.isFinite(b.createdAt) ? b.createdAt : 0) ||
      String(a.id).localeCompare(String(b.id)),
  );
  for (const entry of sorted) {
    const profile = profileSleepEntry(entry, options);
    if (!profile) continue;
    if (
      profile.descriptors.includes(label) ||
      profile.markers.includes(label) ||
      profile.dreamtLabel === label ||
      profile.duration?.band === label ||
      profile.bedtime?.window === label ||
      profile.wake?.window === label
    ) {
      profiles.push(profile);
    }
  }
  return profiles;
}

// ---------------------------------------------------------------------------
// authored prompts (an invitation to mark sleep, never a demand)
// ---------------------------------------------------------------------------

export interface SleepPrompt {
  id: string;
  text: string;
}

export const SLEEP_PROMPTS: readonly SleepPrompt[] = Object.freeze([
  { id: "sleep-duration", text: "How long did you sleep, in your own figure or word for it?" },
  { id: "sleep-bedtime", text: "What time did you go to bed? Mark it as you remember it." },
  { id: "sleep-wake", text: "What time did you wake? Mark the clock time beside the entry." },
  { id: "sleep-descriptor", text: "One word of your own for last night's sleep: restless, settled, or yours." },
  { id: "sleep-dreamt", text: "Did you dream? Mark yes, no, remembered, or unsure — your call." },
  { id: "sleep-marker", text: "Note one small sleep detail: a nap, an alarm, waking once, quiet." },
  { id: "sleep-range", text: "Unsure of the exact figure? Mark a range, or an approximate one." },
  { id: "sleep-room", text: "What was the room like while you slept — dark, cool, sounds nearby?" },
  { id: "sleep-before", text: "What were you doing in the hour before bed? Write it down." },
  { id: "sleep-first-thing", text: "What was the first thing you noticed on waking today?" },
  { id: "sleep-same-again", text: "If this kind of night has come before, what is the same? What differs?" },
  { id: "sleep-tonight", text: "What would you like tonight to feel like? Write toward it." },
]);

/**
 * The prompt for a calendar day, chosen deterministically from the
 * date key so every surface agrees. Null for a bad date key.
 */
export function sleepPromptForDate(key: string): SleepPrompt | null {
  if (!isDateKey(key)) return null;
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return SLEEP_PROMPTS[hash % SLEEP_PROMPTS.length];
}

// ---------------------------------------------------------------------------
// descriptive aggregate over a range of entries
// ---------------------------------------------------------------------------

/** How often one writer label appears, and over what span. */
export interface SleepLabelTrace {
  label: string;
  /** Readable entries carrying the label (an entry counts once). */
  entries: number;
  /** Distinct writing days carrying the label. */
  days: number;
  firstDay: string;
  lastDay: string;
  /** Share of the stated denominator, 0–1, rounded to 4 places. */
  share: number;
}

export interface SleepCountRow {
  label: string;
  entries: number;
}

/**
 * One stated-duration band row. Alongside the seven bands, three
 * plain categories keep every declaration accounted for: stated
 * ranges spanning more than one band (`spanning-bands`), the
 * writer's own duration word (`stated-word`), and a bare figure
 * with no stated unit (`unit-undeclared`, never banded by
 * guessing).
 */
export type SleepDurationBandRowId =
  | SleepDurationBand
  | "spanning-bands"
  | "stated-word"
  | "unit-undeclared";

export interface SleepDurationBandTrace {
  band: SleepDurationBandRowId;
  label: string;
  entries: number;
  days: number;
  /** Of these entries, how many stated the duration approximately. */
  approximateEntries: number;
  /** Share of entries declaring a duration, 0–1. */
  share: number;
  firstDay: string | null;
  lastDay: string | null;
}

/**
 * Declared durations, as stated. Single figures with a stated unit
 * are summarized in minutes; ranges, words, and bare figures
 * contribute no figure to that summary and are counted beside it.
 * No midpoint is invented and no duration is calculated from
 * bedtime and wake times.
 */
export interface SleepDurationSummary {
  /** Entries declaring a duration of any spelling. */
  entries: number;
  /** Entries declaring a single figure with a stated unit. */
  figureEntries: number;
  /** Entries declaring a stated range. */
  rangeEntries: number;
  /** Entries declaring it as the writer's own word. */
  wordEntries: number;
  /** Entries declaring a bare figure with no stated unit. */
  unitUndeclaredEntries: number;
  /** Entries stating the duration approximately. */
  approximateEntries: number;
  bands: SleepDurationBandTrace[];
  /** Single stated figures only, in minutes, exactly as stated. */
  minutes: {
    entries: number;
    min: number | null;
    max: number | null;
    mean: number | null;
    median: number | null;
  };
}

/** One clock window row for a stated bedtime or wake time. */
export interface SleepTimingWindowTrace {
  window: SleepClockWindow;
  label: string;
  entries: number;
  days: number;
  /** Share of entries declaring this clock time as a time, 0–1. */
  share: number;
  firstDay: string | null;
  lastDay: string | null;
}

/**
 * One declared timing (bedtime or wake), as stated. Clock times
 * are grouped into clock windows and exact stated times are
 * counted; timing words are traced as the writer's words. No mean
 * clock time is computed and no date is attached.
 */
export interface SleepTimingSummary {
  kind: SleepClockKind;
  /** Entries declaring this timing in any spelling. */
  entries: number;
  /** Entries declaring it as a clock time. */
  clockEntries: number;
  /** Entries declaring it as the writer's own word. */
  wordEntries: number;
  distinctClockTimes: number;
  windows: SleepTimingWindowTrace[];
  /** Most-declared exact clock times ("23:30"), capped. */
  topClockTimes: SleepCountRow[];
  /** Timing words as declared, capped; share is of word entries. */
  words: SleepLabelTrace[];
  wordsOmitted: number;
}

/** One bedtime-window × wake-window cell, both stated on the entry. */
export interface SleepTimingCell {
  bedtimeWindow: SleepBedtimeWindow;
  wakeWindow: SleepWakeWindow;
  entries: number;
  days: number;
}

/**
 * Bedtime beside wake, both stated: an entry joins the matrix only
 * when the writer stated both as clock times on the same entry.
 * The matrix counts window pairings only — the elapsed time
 * between the two stated times is never calculated.
 */
export interface SleepTimingCrossRead {
  /** Marked entries stating both a bedtime and a wake time. */
  bothDeclaredEntries: number;
  /** Of those, entries stating both as clock times (matrix entries). */
  bothClockEntries: number;
  bedtimeOnlyEntries: number;
  wakeOnlyEntries: number;
  /** Marked entries stating neither timing. */
  neitherEntries: number;
  matrix: SleepTimingCell[];
  matrixOmitted: number;
}

/** One dreamt declaration value (canonical or the writer's word). */
export interface SleepDreamtTrace {
  /** Canonical state, or the writer's custom word. */
  value: string;
  label: string;
  isCustom: boolean;
  entries: number;
  days: number;
  /** Share of entries declaring dreamt, 0–1. */
  share: number;
  firstDay: string | null;
  lastDay: string | null;
}

/** A step between stated duration bands on consecutive banded entries. */
export interface SleepRoute {
  from: SleepDurationBand;
  to: SleepDurationBand;
  /** Consecutive banded-entry steps taking this route. */
  steps: number;
  /** Of those steps, how many landed on the same calendar day. */
  sameDaySteps: number;
  firstDay: string;
  lastDay: string;
}

export interface SleepBandRun {
  band: SleepDurationBand;
  /** Consecutive banded entries stating this band. */
  entries: number;
  firstDay: string;
  lastDay: string;
}

/**
 * Order of the stated duration band through banded entries in
 * timestamp order. This describes the order of marks only; bands
 * are groupings of stated figures and carry no grade.
 */
export interface SleepSequence {
  /** Entries with a banded stated duration, in the sequence. */
  sequenceEntries: number;
  /** Steps between consecutive banded entries. */
  steps: number;
  /** Steps where the stated band stayed the same. */
  stays: number;
  /** Steps where the stated band changed. */
  changes: number;
  /** Changes landing on the same calendar day as the step before. */
  sameDayChanges: number;
  /** Changes to a band stated earlier in the sequence. */
  returnsAfterElsewhere: number;
  distinctBands: number;
  routes: SleepRoute[];
  routesOmitted: number;
  longestRun: SleepBandRun | null;
  /** The run the sequence currently ends in. */
  currentRun: SleepBandRun | null;
}

/** Breadth of declaring: how spread the marks are across descriptors. */
export interface SleepBreadth {
  distinctDescriptors: number;
  /** Total descriptor declarations (an entry can declare several). */
  mentions: number;
  mentionsPerDescriptorEntry: number | null;
  /** Most-declared descriptor and its share of mentions, or null. */
  topDescriptor: {
    descriptor: string;
    entries: number;
    shareOfMentions: number;
  } | null;
  /**
   * Breadth-equivalent number of descriptors: 1 / sum(share^2)
   * over mention shares. Equals the distinct count when
   * declarations are evenly spread, and sits near 1 when one
   * descriptor holds nearly all declarations. A description of
   * spread, not a grade.
   */
  breadthEquivalentDescriptors: number | null;
  /** Descriptors declared on exactly one entry. */
  singleEntryDescriptors: number;
  /** Descriptors declared on two or more distinct days. */
  multiDayDescriptors: number;
}

/** A run of consecutive calendar days each carrying a sleep mark. */
export interface SleepDeclaredDayRun {
  firstDay: string;
  lastDay: string;
  /** Calendar days in the run. */
  days: number;
  /** Sleep-marked entries inside the run. */
  entries: number;
}

/**
 * Runs and quiet gaps between days that carry a sleep mark. A
 * quiet day here means only that no readable entry that day
 * declared sleep — it says nothing about the day or the night,
 * and nothing is subtracted for it.
 */
export interface SleepDeclaredDays {
  /** Distinct days with at least one sleep-marked entry. */
  days: number;
  /** Runs of consecutive declared days, in calendar order. */
  runs: SleepDeclaredDayRun[];
  runsOmitted: number;
  longestRun: SleepDeclaredDayRun | null;
  /** The run ending on the most recent declared day. */
  latestRun: SleepDeclaredDayRun | null;
  /** Gaps between consecutive declared days. */
  gaps: number;
  /** Gaps of one day (declared again the next day). */
  nextDay: number;
  /** Gaps leaving 1–6 quiet days between declared days. */
  quiet1To6: number;
  /** Gaps leaving 7–29 quiet days. */
  quiet7To29: number;
  /** Gaps leaving 30 or more quiet days. */
  quiet30Plus: number;
  medianGapDays: number | null;
  meanGapDays: number | null;
  /** Longest quiet stretch between declared days, or null. */
  longestQuiet: { afterDay: string; beforeDay: string; quietDays: number } | null;
  /** Days from the most recent declared day to today, or null. */
  daysSinceLastDeclared: number | null;
}

export interface SleepMonthUse {
  /** YYYY-MM. */
  monthKey: string;
  markedEntries: number;
  durationEntries: number;
  bedtimeEntries: number;
  wakeEntries: number;
  dreamtEntries: number;
  days: number;
  words: number;
  distinctDescriptors: number;
  /** Descriptors first declared in this month (in these entries). */
  newDescriptors: string[];
}

export interface SleepYearUse {
  year: number;
  markedEntries: number;
  durationEntries: number;
  bedtimeEntries: number;
  wakeEntries: number;
  dreamtEntries: number;
  days: number;
  words: number;
  distinctDescriptors: number;
  newDescriptors: string[];
}

/** One side of the recent-vs-prior window comparison. */
export interface SleepWindow {
  startDay: string;
  endDay: string;
  markedEntries: number;
  durationEntries: number;
  bedtimeEntries: number;
  wakeEntries: number;
  dreamtEntries: number;
  days: number;
  words: number;
  distinctDescriptors: number;
  /** Descriptors first declared inside this window. */
  newDescriptors: string[];
  /** Most-declared duration bands in the window, capped. */
  topDurationBands: SleepCountRow[];
  /** Most-declared descriptors in the window, capped. */
  topDescriptors: SleepCountRow[];
}

export interface SleepReturn {
  descriptor: string;
  /** Day the descriptor was declared again. */
  returnedOn: string;
  /** Day it was declared before the quiet stretch. */
  previousDay: string;
  quietDays: number;
}

/** One stated-duration-band × mood cell, both declared on the entry. */
export interface SleepBandMoodCell {
  band: SleepDurationBand;
  mood: string;
  entries: number;
  days: number;
}

/**
 * Sleep beside mood/energy, both declared: an entry joins only
 * when it carries a sleep mark AND a writer mood or energy mark.
 * Co-occurrence counts with sample sizes — never a cause, and no
 * health claim in either direction.
 */
export interface SleepMoodEnergyCrossRead {
  /** Sleep-marked entries also carrying a mood word. */
  sleepAndMoodEntries: number;
  /** Sleep-marked entries with no mood word. */
  sleepWithoutMoodEntries: number;
  /** Entries with a mood word and no sleep mark. */
  moodWithoutSleepEntries: number;
  /** Mood words among sleep-and-mood entries; share is of those. */
  moods: SleepLabelTrace[];
  moodsOmitted: number;
  /** Entries declaring both a banded duration and a mood word. */
  bandAndMoodEntries: number;
  /** Band × mood co-occurrence cells, capped. */
  bandMoodMatrix: SleepBandMoodCell[];
  bandMoodMatrixOmitted: number;
  /** Sleep-marked entries also carrying an energy mark. */
  sleepAndEnergyEntries: number;
  sleepWithoutEnergyEntries: number;
  energyWithoutSleepEntries: number;
  /** Energy words among sleep-and-energy entries. */
  energyLabels: SleepLabelTrace[];
  energyLabelsOmitted: number;
  /** Energy ratings among sleep-and-energy entries. */
  energyRatings: { entries: number; mean: number | null; median: number | null };
}

export interface SleepDepth {
  disclaimer: string;
  /** One-line summary, exclusions stated. */
  label: string;
  today: string;
  totalEntries: number;
  /** Entries with a usable timestamp. */
  validEntries: number;
  invalidEntries: number;
  /** Private/locked entries counted by existence only. */
  privateExcluded: number;
  /** Readable entries (non-private, usable timestamp). */
  readableEntries: number;
  /** Readable entries dated after today (counted, and stated). */
  futureEntries: number;
  /** Readable entries with a usable sleep mark. */
  markedEntries: number;
  /** Readable entries with no usable sleep mark. */
  unmarkedEntries: number;
  /** Entries the writer explicitly marked sleep: false. */
  explicitOffEntries: number;
  durationEntries: number;
  bedtimeEntries: number;
  wakeEntries: number;
  /** Marked entries declaring both a bedtime and a wake time. */
  bothTimingEntries: number;
  dreamtEntries: number;
  descriptorEntries: number;
  markerEntries: number;
  /** Marked entries as a share of readable entries, 0–1. */
  markedShare: number;
  writingDays: number;
  markedDays: number;
  firstDay: string | null;
  lastDay: string | null;
  firstMarkedDay: string | null;
  lastMarkedDay: string | null;
  /** Calendar days from first to last marked day. */
  markedSpanDays: number;
  totalWords: number;
  markedWords: number;
  medianMarkedWords: number | null;
  duration: SleepDurationSummary;
  bedtime: SleepTimingSummary;
  wake: SleepTimingSummary;
  timingCrossRead: SleepTimingCrossRead;
  dreamt: SleepDreamtTrace[];
  descriptors: SleepLabelTrace[];
  descriptorsOmitted: number;
  distinctDescriptors: number;
  breadth: SleepBreadth;
  markers: SleepLabelTrace[];
  markersOmitted: number;
  sequence: SleepSequence;
  declaredDays: SleepDeclaredDays;
  months: SleepMonthUse[];
  monthsOmitted: number;
  years: SleepYearUse[];
  recentWindow: SleepWindow;
  priorWindow: SleepWindow;
  windowDays: number;
  /** Returns to a descriptor after a quiet stretch, most recent. */
  returns: SleepReturn[];
  returnCount: number;
  returnAfterQuietDays: number;
  moodEnergyCrossRead: SleepMoodEnergyCrossRead;
  weekdays: Array<{
    weekday: SleepWeekday;
    label: string;
    markedEntries: number;
    durationEntries: number;
    words: number;
    share: number;
  }>;
  /** Writing-time bands of marked entries; never sleep timing. */
  hourBands: Array<{
    band: SleepHourBand;
    label: string;
    markedEntries: number;
    durationEntries: number;
    words: number;
    share: number;
  }>;
  shapes: Array<{
    shape: SleepShape;
    label: string;
    entries: number;
    share: number;
  }>;
  lengthBands: Array<{
    id: string;
    label: string;
    entries: number;
    share: number;
  }>;
  methods: SleepLabelTrace[];
  /** Unusable marks across readable entries, by mark kind. */
  invalidMarks: Array<{ mark: string; count: number }>;
  truncatedMarks: number;
  /** Extra single-value declarations beyond the first, counted. */
  extraMarks: number;
  profiles: SleepEntryProfile[];
  profilesOmitted: number;
  /** Gated plain-language observations; empty when data is thin. */
  observations: string[];
}

export interface SleepDepthOptions {
  today?: string;
  timeZone?: string;
  maxProfiles?: number;
  maxLabels?: number;
  returnAfterQuietDays?: number;
  windowDays?: number;
}

const round4 = (value: number): number => Math.round(value * 10_000) / 10_000;
const shareOf = (part: number, whole: number): number =>
  whole > 0 ? round4(part / whole) : 0;

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : round2((sorted[mid - 1] + sorted[mid]) / 2);
}

function mean(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  return round2(values.reduce((sum, v) => sum + v, 0) / values.length);
}

function clampCap(raw: number | undefined, fallback: number): number {
  if (raw === undefined || !Number.isFinite(raw)) return fallback;
  return Math.max(0, Math.trunc(raw));
}

function topCounts(
  counts: Map<string, number>,
  cap: number,
): SleepCountRow[] {
  return [...counts.entries()]
    .map(([label, entries]) => ({ label, entries }))
    .sort((a, b) => b.entries - a.entries || a.label.localeCompare(b.label))
    .slice(0, cap);
}

function countInto(counts: Map<string, number>, labels: Iterable<string>): void {
  for (const label of new Set(labels)) {
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
}

interface LabelAccum {
  entries: number;
  days: Set<string>;
  firstDay: string;
  lastDay: string;
}

function accumulateLabel(
  map: Map<string, LabelAccum>,
  label: string,
  day: string,
): void {
  const existing = map.get(label);
  if (existing) {
    existing.entries++;
    existing.days.add(day);
    if (day < existing.firstDay) existing.firstDay = day;
    if (day > existing.lastDay) existing.lastDay = day;
  } else {
    map.set(label, {
      entries: 1,
      days: new Set([day]),
      firstDay: day,
      lastDay: day,
    });
  }
}

function labelTraces(
  map: Map<string, LabelAccum>,
  shareDenominator: number,
): SleepLabelTrace[] {
  return [...map.entries()]
    .map(([label, acc]) => ({
      label,
      entries: acc.entries,
      days: acc.days.size,
      firstDay: acc.firstDay,
      lastDay: acc.lastDay,
      share: shareOf(acc.entries, shareDenominator),
    }))
    .sort(
      (a, b) =>
        b.entries - a.entries ||
        a.firstDay.localeCompare(b.firstDay) ||
        a.label.localeCompare(b.label),
    );
}

/** Band row a declared duration falls in, for accounting. */
function durationBandRowOf(
  duration: DeclaredSleepDuration,
): SleepDurationBandRowId {
  if (duration.band) return duration.band;
  if (duration.spannedBands.length > 0) return "spanning-bands";
  if (duration.declaredWord !== null) return "stated-word";
  return "unit-undeclared";
}

const DURATION_BAND_ROW_LABELS: Readonly<
  Record<SleepDurationBandRowId, string>
> = Object.freeze({
  ...SLEEP_DURATION_BAND_LABELS,
  "spanning-bands": "Stated range spanning bands",
  "stated-word": "Stated as the writer's word",
  "unit-undeclared": "Figure with no stated unit",
});

function summarizeDurations(
  profiles: readonly SleepEntryProfile[],
): SleepDurationSummary {
  const declared = profiles.filter((p) => p.duration !== null);
  const rowIds: SleepDurationBandRowId[] = [
    ...SLEEP_DURATION_BAND_ORDER,
    "spanning-bands",
    "stated-word",
    "unit-undeclared",
  ];
  const bands: SleepDurationBandTrace[] = rowIds.map((band) => {
    const own = declared.filter(
      (p) => durationBandRowOf(p.duration as DeclaredSleepDuration) === band,
    );
    const ownDays = [...new Set(own.map((p) => p.dateKey))].sort();
    return {
      band,
      label: DURATION_BAND_ROW_LABELS[band],
      entries: own.length,
      days: ownDays.length,
      approximateEntries: own.filter(
        (p) => (p.duration as DeclaredSleepDuration).approximate,
      ).length,
      share: shareOf(own.length, declared.length),
      firstDay: ownDays[0] ?? null,
      lastDay: ownDays[ownDays.length - 1] ?? null,
    };
  });
  const figures = declared
    .map((p) => (p.duration as DeclaredSleepDuration).minutes)
    .filter((minutes): minutes is number => minutes !== null);
  return {
    entries: declared.length,
    figureEntries: figures.length,
    rangeEntries: declared.filter(
      (p) =>
        (p.duration as DeclaredSleepDuration).minutes === null &&
        (p.duration as DeclaredSleepDuration).lowMinutes !== null,
    ).length,
    wordEntries: declared.filter(
      (p) => (p.duration as DeclaredSleepDuration).declaredWord !== null,
    ).length,
    unitUndeclaredEntries: declared.filter(
      (p) => (p.duration as DeclaredSleepDuration).figure !== null,
    ).length,
    approximateEntries: declared.filter(
      (p) => (p.duration as DeclaredSleepDuration).approximate,
    ).length,
    bands,
    minutes: {
      entries: figures.length,
      min: figures.length ? Math.min(...figures) : null,
      max: figures.length ? Math.max(...figures) : null,
      mean: mean(figures),
      median: median(figures),
    },
  };
}

function summarizeTiming(
  profiles: readonly SleepEntryProfile[],
  kind: SleepClockKind,
  maxLabels: number,
): SleepTimingSummary {
  const pick = (p: SleepEntryProfile): DeclaredClockTime | null =>
    kind === "bedtime" ? p.bedtime : p.wake;
  const declared = profiles.filter((p) => pick(p) !== null);
  const clockDeclared = declared.filter(
    (p) => (pick(p) as DeclaredClockTime).minutes !== null,
  );
  const wordDeclared = declared.filter(
    (p) => (pick(p) as DeclaredClockTime).declaredWord !== null,
  );
  const windowDefs =
    kind === "bedtime" ? SLEEP_BEDTIME_WINDOWS : SLEEP_WAKE_WINDOWS;
  const windows: SleepTimingWindowTrace[] = windowDefs.map((def) => {
    const own = clockDeclared.filter(
      (p) => (pick(p) as DeclaredClockTime).window === def.id,
    );
    const ownDays = [...new Set(own.map((p) => p.dateKey))].sort();
    return {
      window: def.id,
      label: def.label,
      entries: own.length,
      days: ownDays.length,
      share: shareOf(own.length, clockDeclared.length),
      firstDay: ownDays[0] ?? null,
      lastDay: ownDays[ownDays.length - 1] ?? null,
    };
  });
  const clockCounts = new Map<string, number>();
  for (const profile of clockDeclared) {
    countInto(clockCounts, [(pick(profile) as DeclaredClockTime).clock as string]);
  }
  const wordMap = new Map<string, LabelAccum>();
  for (const profile of wordDeclared) {
    accumulateLabel(
      wordMap,
      (pick(profile) as DeclaredClockTime).declaredWord as string,
      profile.dateKey,
    );
  }
  const allWords = labelTraces(wordMap, wordDeclared.length);
  return {
    kind,
    entries: declared.length,
    clockEntries: clockDeclared.length,
    wordEntries: wordDeclared.length,
    distinctClockTimes: clockCounts.size,
    windows,
    topClockTimes: topCounts(clockCounts, 5),
    words: allWords.slice(0, maxLabels),
    wordsOmitted: Math.max(0, allWords.length - maxLabels),
  };
}

/**
 * Describe the sleep the writer declared across a range of entries.
 *
 * Deterministic and order-independent: entries are read in
 * timestamp order (id breaks ties), so shuffling the input changes
 * nothing. Private/locked entries count by existence only and sit
 * in no band or window; entries with an unusable timestamp are
 * counted as invalid and excluded. An unusable `today` falls back
 * to the real today in `timeZone`; an unknown `timeZone` falls
 * back to UTC rather than throwing.
 */
export function sleepDepth(
  entries: readonly SleepEntry[],
  options: SleepDepthOptions = {},
): SleepDepth {
  let timeZone = options.timeZone;
  let today: string;
  try {
    today =
      options.today !== undefined && isDateKey(options.today)
        ? options.today
        : todayKey(timeZone);
    // Probe the zone once so a bad zone fails here, not mid-loop.
    dateKey(0, timeZone);
  } catch {
    timeZone = "UTC";
    today =
      options.today !== undefined && isDateKey(options.today)
        ? options.today
        : todayKey(timeZone);
  }
  const maxProfiles = clampCap(
    options.maxProfiles,
    SLEEP_DEPTH_DEFAULT_MAX_PROFILES,
  );
  const maxLabels = clampCap(options.maxLabels, SLEEP_DEPTH_DEFAULT_MAX_LABELS);
  const returnAfterQuietDays = Math.max(
    0,
    Math.trunc(
      Number.isFinite(options.returnAfterQuietDays)
        ? (options.returnAfterQuietDays as number)
        : SLEEP_DEPTH_DEFAULT_RETURN_QUIET_DAYS,
    ),
  );
  const windowDays = Math.min(
    366,
    Math.max(
      1,
      Math.trunc(
        Number.isFinite(options.windowDays)
          ? (options.windowDays as number)
          : SLEEP_DEPTH_DEFAULT_WINDOW_DAYS,
      ),
    ),
  );

  const sorted = [...entries].sort(
    (a, b) =>
      (Number.isFinite(a.createdAt) ? a.createdAt : 0) -
        (Number.isFinite(b.createdAt) ? b.createdAt : 0) ||
      String(a.id).localeCompare(String(b.id)),
  );

  let invalidEntries = 0;
  let privateExcluded = 0;
  let futureEntries = 0;
  let explicitOffEntries = 0;
  let truncatedMarks = 0;
  let extraMarks = 0;
  const invalidMarkCounts = new Map<string, number>();
  const profilesAll: SleepEntryProfile[] = [];

  for (const entry of sorted) {
    if (!Number.isFinite(entry.createdAt)) {
      invalidEntries++;
      continue;
    }
    try {
      dateKey(entry.createdAt, timeZone);
    } catch {
      invalidEntries++;
      continue;
    }
    if (isPrivateForAnalytics(entry)) {
      privateExcluded++;
      continue;
    }
    const marks = extractSleepMarks(entry);
    if (marks.source === "explicit-off") explicitOffEntries++;
    truncatedMarks += marks.truncatedMarks;
    extraMarks +=
      marks.extraDurations.length +
      marks.extraBedtimes.length +
      marks.extraWakes.length +
      marks.extraDreamt.length;
    for (const mark of marks.invalidMarks) {
      invalidMarkCounts.set(mark, (invalidMarkCounts.get(mark) ?? 0) + 1);
    }
    const profile = profileSleepEntry(entry, { timeZone });
    if (!profile) {
      invalidEntries++;
      continue;
    }
    if (profile.dateKey > today) futureEntries++;
    profilesAll.push(profile);
  }

  const readableEntries = profilesAll.length;
  const validEntries = readableEntries + privateExcluded;
  const marked = profilesAll.filter((p) => p.isMarked);
  const markedEntries = marked.length;
  const writingDayKeys = [...new Set(profilesAll.map((p) => p.dateKey))].sort();
  const markedDayKeys = [...new Set(marked.map((p) => p.dateKey))].sort();
  const firstDay = writingDayKeys[0] ?? null;
  const lastDay = writingDayKeys[writingDayKeys.length - 1] ?? null;
  const firstMarkedDay = markedDayKeys[0] ?? null;
  const lastMarkedDay = markedDayKeys[markedDayKeys.length - 1] ?? null;

  const duration = summarizeDurations(marked);
  const bedtime = summarizeTiming(marked, "bedtime", maxLabels);
  const wake = summarizeTiming(marked, "wake", maxLabels);

  // --- timing cross-read: window pairings only, no elapsed time --------------
  const bothTiming = marked.filter((p) => p.bedtime !== null && p.wake !== null);
  const bothClock = bothTiming.filter(
    (p) => p.bedtime?.minutes !== null && p.wake?.minutes !== null,
  );
  const timingCellMap = new Map<
    string,
    { cell: SleepTimingCell; daySet: Set<string> }
  >();
  for (const profile of bothClock) {
    const bedtimeWindow = profile.bedtime?.window as SleepBedtimeWindow;
    const wakeWindow = profile.wake?.window as SleepWakeWindow;
    const key = `${bedtimeWindow}\n${wakeWindow}`;
    const existing = timingCellMap.get(key);
    if (existing) {
      existing.cell.entries++;
      existing.daySet.add(profile.dateKey);
      existing.cell.days = existing.daySet.size;
    } else {
      timingCellMap.set(key, {
        cell: { bedtimeWindow, wakeWindow, entries: 1, days: 1 },
        daySet: new Set([profile.dateKey]),
      });
    }
  }
  const allTimingCells = [...timingCellMap.values()]
    .map(({ cell }) => cell)
    .sort(
      (a, b) =>
        b.entries - a.entries ||
        a.bedtimeWindow.localeCompare(b.bedtimeWindow) ||
        a.wakeWindow.localeCompare(b.wakeWindow),
    );
  const timingCrossRead: SleepTimingCrossRead = {
    bothDeclaredEntries: bothTiming.length,
    bothClockEntries: bothClock.length,
    bedtimeOnlyEntries: marked.filter(
      (p) => p.bedtime !== null && p.wake === null,
    ).length,
    wakeOnlyEntries: marked.filter(
      (p) => p.wake !== null && p.bedtime === null,
    ).length,
    neitherEntries: marked.filter(
      (p) => p.bedtime === null && p.wake === null,
    ).length,
    matrix: allTimingCells.slice(0, MAX_MATRIX_ROWS),
    matrixOmitted: Math.max(0, allTimingCells.length - MAX_MATRIX_ROWS),
  };

  // --- dreamt traces (canonical zero rows kept visible) ------------------------
  const dreamtDeclared = marked.filter((p) => p.dreamtLabel !== null);
  const customDreamtLabels = [
    ...new Set(
      dreamtDeclared
        .filter((p) => p.dreamtState === null)
        .map((p) => p.dreamtLabel as string),
    ),
  ].sort();
  const dreamt: SleepDreamtTrace[] = [
    ...SLEEP_DREAMT_STATES.map((value) => ({
      value: value as string,
      isCustom: false,
    })),
    ...customDreamtLabels.map((value) => ({ value, isCustom: true })),
  ].map(({ value, isCustom }) => {
    const own = dreamtDeclared.filter((p) => p.dreamtLabel === value);
    const ownDays = [...new Set(own.map((p) => p.dateKey))].sort();
    return {
      value,
      label: isCustom
        ? displaySleepLabel(value)
        : SLEEP_DREAMT_STATE_LABELS[value as SleepDreamtState],
      isCustom,
      entries: own.length,
      days: ownDays.length,
      share: shareOf(own.length, dreamtDeclared.length),
      firstDay: ownDays[0] ?? null,
      lastDay: ownDays[ownDays.length - 1] ?? null,
    };
  });

  // --- descriptors, markers, methods, breadth, returns -------------------------
  const descriptorMap = new Map<string, LabelAccum>();
  const markerMap = new Map<string, LabelAccum>();
  const methodMap = new Map<string, LabelAccum>();
  const descriptorDays = new Map<string, Set<string>>();
  for (const profile of marked) {
    for (const descriptor of new Set(profile.descriptors)) {
      accumulateLabel(descriptorMap, descriptor, profile.dateKey);
      const days = descriptorDays.get(descriptor) ?? new Set<string>();
      days.add(profile.dateKey);
      descriptorDays.set(descriptor, days);
    }
    for (const marker of new Set(profile.markers)) {
      accumulateLabel(markerMap, marker, profile.dateKey);
    }
    if (profile.methodId) {
      accumulateLabel(methodMap, profile.methodId, profile.dateKey);
    }
  }
  const allDescriptors = labelTraces(descriptorMap, markedEntries);
  const descriptors = allDescriptors.slice(0, maxLabels);
  const allMarkers = labelTraces(markerMap, markedEntries);
  const markers = allMarkers.slice(0, maxLabels);
  const methods = labelTraces(methodMap, markedEntries).slice(0, maxLabels);
  const descriptorEntries = marked.filter(
    (p) => p.descriptors.length > 0,
  ).length;
  const mentions = marked.reduce((sum, p) => sum + p.descriptors.length, 0);
  const topDescriptorTrace = allDescriptors[0] ?? null;
  const breadth: SleepBreadth = {
    distinctDescriptors: allDescriptors.length,
    mentions,
    mentionsPerDescriptorEntry:
      descriptorEntries > 0 ? round2(mentions / descriptorEntries) : null,
    topDescriptor: topDescriptorTrace
      ? {
          descriptor: topDescriptorTrace.label,
          entries: topDescriptorTrace.entries,
          shareOfMentions: shareOf(topDescriptorTrace.entries, mentions),
        }
      : null,
    breadthEquivalentDescriptors:
      mentions > 0
        ? round2(
            1 /
              allDescriptors.reduce(
                (sum, trace) => sum + (trace.entries / mentions) ** 2,
                0,
              ),
          )
        : null,
    singleEntryDescriptors: allDescriptors.filter(
      (trace) => trace.entries === 1,
    ).length,
    multiDayDescriptors: allDescriptors.filter(
      (trace) => trace.days >= 2,
    ).length,
  };

  const allReturns: SleepReturn[] = [];
  for (const [descriptor, days] of descriptorDays) {
    const ownDays = [...days].sort();
    for (let i = 1; i < ownDays.length; i++) {
      const quietDays = daysBetween(ownDays[i - 1], ownDays[i]) - 1;
      if (returnAfterQuietDays > 0 && quietDays >= returnAfterQuietDays) {
        allReturns.push({
          descriptor,
          returnedOn: ownDays[i],
          previousDay: ownDays[i - 1],
          quietDays,
        });
      }
    }
  }
  allReturns.sort(
    (a, b) =>
      b.returnedOn.localeCompare(a.returnedOn) ||
      a.descriptor.localeCompare(b.descriptor),
  );
  const returns = allReturns.slice(0, MAX_RETURN_ROWS);

  // --- sequence of stated duration bands ---------------------------------------
  const bandedProfiles = marked.filter((p) => p.duration?.band != null);
  const routeMap = new Map<string, SleepRoute>();
  const seenBands = new Set<SleepDurationBand>();
  let stays = 0;
  let changes = 0;
  let sameDayChanges = 0;
  let returnsAfterElsewhere = 0;
  const bandRuns: SleepBandRun[] = [];
  for (let i = 0; i < bandedProfiles.length; i++) {
    const profile = bandedProfiles[i];
    const band = profile.duration?.band as SleepDurationBand;
    const currentRun = bandRuns[bandRuns.length - 1];
    if (currentRun && currentRun.band === band) {
      currentRun.entries++;
      currentRun.lastDay = profile.dateKey;
    } else {
      bandRuns.push({
        band,
        entries: 1,
        firstDay: profile.dateKey,
        lastDay: profile.dateKey,
      });
    }
    if (i > 0) {
      const previous = bandedProfiles[i - 1];
      const from = previous.duration?.band as SleepDurationBand;
      if (from === band) {
        stays++;
      } else {
        changes++;
        if (previous.dateKey === profile.dateKey) sameDayChanges++;
        if (seenBands.has(band)) returnsAfterElsewhere++;
        const key = `${from}\n${band}`;
        const route = routeMap.get(key);
        if (route) {
          route.steps++;
          if (previous.dateKey === profile.dateKey) route.sameDaySteps++;
          route.lastDay = profile.dateKey;
        } else {
          routeMap.set(key, {
            from,
            to: band,
            steps: 1,
            sameDaySteps: previous.dateKey === profile.dateKey ? 1 : 0,
            firstDay: profile.dateKey,
            lastDay: profile.dateKey,
          });
        }
      }
    }
    seenBands.add(band);
  }
  const allRoutes = [...routeMap.values()].sort(
    (a, b) =>
      b.steps - a.steps ||
      a.firstDay.localeCompare(b.firstDay) ||
      a.from.localeCompare(b.from) ||
      a.to.localeCompare(b.to),
  );
  const sequence: SleepSequence = {
    sequenceEntries: bandedProfiles.length,
    steps: Math.max(0, bandedProfiles.length - 1),
    stays,
    changes,
    sameDayChanges,
    returnsAfterElsewhere,
    distinctBands: seenBands.size,
    routes: allRoutes.slice(0, MAX_ROUTE_ROWS),
    routesOmitted: Math.max(0, allRoutes.length - MAX_ROUTE_ROWS),
    longestRun:
      bandRuns.length > 0
        ? [...bandRuns].sort(
            (a, b) => b.entries - a.entries || a.firstDay.localeCompare(b.firstDay),
          )[0]
        : null,
    currentRun: bandRuns[bandRuns.length - 1] ?? null,
  };

  // --- declared days: runs and quiet gaps ---------------------------------------
  const markedEntriesByDay = new Map<string, number>();
  for (const profile of marked) {
    markedEntriesByDay.set(
      profile.dateKey,
      (markedEntriesByDay.get(profile.dateKey) ?? 0) + 1,
    );
  }
  const dayRuns: SleepDeclaredDayRun[] = [];
  for (const day of markedDayKeys) {
    const current = dayRuns[dayRuns.length - 1];
    if (current && addDays(current.lastDay, 1) === day) {
      current.lastDay = day;
      current.days++;
      current.entries += markedEntriesByDay.get(day) ?? 0;
    } else {
      dayRuns.push({
        firstDay: day,
        lastDay: day,
        days: 1,
        entries: markedEntriesByDay.get(day) ?? 0,
      });
    }
  }
  const gapDays: number[] = [];
  let nextDay = 0;
  let quiet1To6 = 0;
  let quiet7To29 = 0;
  let quiet30Plus = 0;
  let longestQuiet: SleepDeclaredDays["longestQuiet"] = null;
  for (let i = 1; i < markedDayKeys.length; i++) {
    const gap = daysBetween(markedDayKeys[i - 1], markedDayKeys[i]);
    const quietDays = gap - 1;
    gapDays.push(gap);
    if (gap === 1) nextDay++;
    else if (quietDays <= 6) quiet1To6++;
    else if (quietDays <= 29) quiet7To29++;
    else quiet30Plus++;
    if (!longestQuiet || quietDays > longestQuiet.quietDays) {
      longestQuiet = {
        afterDay: markedDayKeys[i - 1],
        beforeDay: markedDayKeys[i],
        quietDays,
      };
    }
  }
  const MAX_DAY_RUNS = 48;
  const declaredDays: SleepDeclaredDays = {
    days: markedDayKeys.length,
    runs:
      dayRuns.length > MAX_DAY_RUNS
        ? dayRuns.slice(dayRuns.length - MAX_DAY_RUNS)
        : dayRuns,
    runsOmitted: Math.max(0, dayRuns.length - MAX_DAY_RUNS),
    longestRun:
      dayRuns.length > 0
        ? [...dayRuns].sort(
            (a, b) => b.days - a.days || a.firstDay.localeCompare(b.firstDay),
          )[0]
        : null,
    latestRun: dayRuns[dayRuns.length - 1] ?? null,
    gaps: gapDays.length,
    nextDay,
    quiet1To6,
    quiet7To29,
    quiet30Plus,
    medianGapDays: median(gapDays),
    meanGapDays: mean(gapDays),
    longestQuiet,
    daysSinceLastDeclared:
      lastMarkedDay !== null ? daysBetween(lastMarkedDay, today) : null,
  };

  // --- months, years, windows -----------------------------------------------------
  const firstDeclaredMonth = new Map<string, string>();
  const firstDeclaredYear = new Map<string, number>();
  for (const profile of marked) {
    for (const descriptor of profile.descriptors) {
      if (!firstDeclaredMonth.has(descriptor)) {
        firstDeclaredMonth.set(descriptor, profile.monthKey);
        firstDeclaredYear.set(descriptor, profile.year);
      }
    }
  }
  const periodCounts = (own: SleepEntryProfile[]) => ({
    markedEntries: own.length,
    durationEntries: own.filter((p) => p.duration !== null).length,
    bedtimeEntries: own.filter((p) => p.bedtime !== null).length,
    wakeEntries: own.filter((p) => p.wake !== null).length,
    dreamtEntries: own.filter((p) => p.dreamtLabel !== null).length,
    days: new Set(own.map((p) => p.dateKey)).size,
    words: own.reduce((sum, p) => sum + p.text.words, 0),
    distinctDescriptors: new Set(own.flatMap((p) => p.descriptors)).size,
  });
  const monthKeys = [...new Set(marked.map((p) => p.monthKey))].sort();
  const allMonths: SleepMonthUse[] = monthKeys.map((monthKey) => {
    const own = marked.filter((p) => p.monthKey === monthKey);
    return {
      monthKey,
      ...periodCounts(own),
      newDescriptors: [...firstDeclaredMonth.entries()]
        .filter(([, month]) => month === monthKey)
        .map(([descriptor]) => descriptor)
        .sort(),
    };
  });
  const months =
    allMonths.length > MAX_MONTH_ROWS
      ? allMonths.slice(allMonths.length - MAX_MONTH_ROWS)
      : allMonths;
  const yearValues = [...new Set(marked.map((p) => p.year))].sort(
    (a, b) => a - b,
  );
  const years: SleepYearUse[] = yearValues.map((year) => {
    const own = marked.filter((p) => p.year === year);
    return {
      year,
      ...periodCounts(own),
      newDescriptors: [...firstDeclaredYear.entries()]
        .filter(([, declaredYear]) => declaredYear === year)
        .map(([descriptor]) => descriptor)
        .sort(),
    };
  });

  const windowFor = (endDay: string): SleepWindow => {
    const startDay = addDays(endDay, -(windowDays - 1));
    const own = marked.filter(
      (p) => p.dateKey >= startDay && p.dateKey <= endDay,
    );
    const bandCounts = new Map<string, number>();
    const descriptorCounts = new Map<string, number>();
    for (const profile of own) {
      if (profile.duration?.band) countInto(bandCounts, [profile.duration.band]);
      countInto(descriptorCounts, profile.descriptors);
    }
    const seenBefore = new Set<string>();
    for (const profile of marked) {
      if (profile.dateKey < startDay) {
        for (const descriptor of profile.descriptors) seenBefore.add(descriptor);
      }
    }
    return {
      startDay,
      endDay,
      ...periodCounts(own),
      newDescriptors: [
        ...new Set(
          own
            .flatMap((p) => p.descriptors)
            .filter((descriptor) => !seenBefore.has(descriptor)),
        ),
      ].sort(),
      topDurationBands: topCounts(bandCounts, 5),
      topDescriptors: topCounts(descriptorCounts, 5),
    };
  };
  const recentWindow = windowFor(today);
  const priorWindow = windowFor(addDays(today, -windowDays));

  // --- mood / energy cross-read, both declared --------------------------------------
  const sleepAndMood = marked.filter((p) => p.moods.length > 0);
  const moodMap = new Map<string, LabelAccum>();
  for (const profile of sleepAndMood) {
    for (const mood of new Set(profile.moods)) {
      accumulateLabel(moodMap, mood, profile.dateKey);
    }
  }
  const allMoods = labelTraces(moodMap, sleepAndMood.length);
  const bandAndMood = sleepAndMood.filter((p) => p.duration?.band != null);
  const bandMoodMap = new Map<
    string,
    { cell: SleepBandMoodCell; daySet: Set<string> }
  >();
  for (const profile of bandAndMood) {
    const band = profile.duration?.band as SleepDurationBand;
    for (const mood of new Set(profile.moods)) {
      const key = `${band}\n${mood}`;
      const existing = bandMoodMap.get(key);
      if (existing) {
        existing.cell.entries++;
        existing.daySet.add(profile.dateKey);
        existing.cell.days = existing.daySet.size;
      } else {
        bandMoodMap.set(key, {
          cell: { band, mood, entries: 1, days: 1 },
          daySet: new Set([profile.dateKey]),
        });
      }
    }
  }
  const allBandMoodCells = [...bandMoodMap.values()]
    .map(({ cell }) => cell)
    .sort(
      (a, b) =>
        b.entries - a.entries ||
        a.band.localeCompare(b.band) ||
        a.mood.localeCompare(b.mood),
    );
  const sleepAndEnergy = marked.filter(
    (p) => p.energyLabel !== null || p.energyRating !== null,
  );
  const energyLabelMap = new Map<string, LabelAccum>();
  const energyValues: number[] = [];
  for (const profile of sleepAndEnergy) {
    if (profile.energyLabel) {
      accumulateLabel(energyLabelMap, profile.energyLabel, profile.dateKey);
    }
    if (profile.energyRating !== null) energyValues.push(profile.energyRating);
  }
  const allEnergyLabels = labelTraces(
    energyLabelMap,
    sleepAndEnergy.length,
  );
  const moodEnergyCrossRead: SleepMoodEnergyCrossRead = {
    sleepAndMoodEntries: sleepAndMood.length,
    sleepWithoutMoodEntries: markedEntries - sleepAndMood.length,
    moodWithoutSleepEntries: profilesAll.filter(
      (p) => !p.isMarked && p.moods.length > 0,
    ).length,
    moods: allMoods.slice(0, maxLabels),
    moodsOmitted: Math.max(0, allMoods.length - maxLabels),
    bandAndMoodEntries: bandAndMood.length,
    bandMoodMatrix: allBandMoodCells.slice(0, MAX_MATRIX_ROWS),
    bandMoodMatrixOmitted: Math.max(
      0,
      allBandMoodCells.length - MAX_MATRIX_ROWS,
    ),
    sleepAndEnergyEntries: sleepAndEnergy.length,
    sleepWithoutEnergyEntries: markedEntries - sleepAndEnergy.length,
    energyWithoutSleepEntries: profilesAll.filter(
      (p) =>
        !p.isMarked && (p.energyLabel !== null || p.energyRating !== null),
    ).length,
    energyLabels: allEnergyLabels.slice(0, maxLabels),
    energyLabelsOmitted: Math.max(0, allEnergyLabels.length - maxLabels),
    energyRatings: {
      entries: energyValues.length,
      mean: mean(energyValues),
      median: median(energyValues),
    },
  };

  // --- writing clock, shape, length ---------------------------------------------------
  const weekdays = SLEEP_WEEKDAY_LABELS.map((label, weekday) => {
    const own = marked.filter((p) => p.weekday === weekday);
    return {
      weekday: weekday as SleepWeekday,
      label,
      markedEntries: own.length,
      durationEntries: own.filter((p) => p.duration !== null).length,
      words: own.reduce((sum, p) => sum + p.text.words, 0),
      share: shareOf(own.length, markedEntries),
    };
  });
  const hourBands = SLEEP_HOUR_BANDS.map((band) => {
    const own = marked.filter((p) => p.hourBand === band.id);
    return {
      band: band.id,
      label: band.label,
      markedEntries: own.length,
      durationEntries: own.filter((p) => p.duration !== null).length,
      words: own.reduce((sum, p) => sum + p.text.words, 0),
      share: shareOf(own.length, markedEntries),
    };
  });
  const shapeIds: SleepShape[] = [
    "empty",
    "single-line",
    "paragraphs",
    "list",
    "mixed",
  ];
  const shapes = shapeIds.map((shape) => {
    const own = marked.filter((p) => p.text.shape === shape);
    return {
      shape,
      label: SLEEP_SHAPE_LABELS[shape],
      entries: own.length,
      share: shareOf(own.length, markedEntries),
    };
  });
  const lengthBands = SLEEP_LENGTH_BANDS.map((band) => {
    const own = marked.filter((p) => p.text.lengthBand === band.id);
    return {
      id: band.id,
      label: band.label,
      entries: own.length,
      share: shareOf(own.length, markedEntries),
    };
  });

  // --- label + observations ---------------------------------------------------------------
  const plural = (count: number, one: string, many: string): string =>
    count === 1 ? one : many;
  const labelParts: string[] = [];
  if (readableEntries === 0) {
    labelParts.push("No readable entries yet");
  } else if (markedEntries === 0) {
    labelParts.push(
      `${readableEntries} readable ${plural(readableEntries, "entry", "entries")}, none with a sleep mark yet`,
    );
  } else {
    labelParts.push(
      `${markedEntries} of ${readableEntries} readable ${plural(readableEntries, "entry carries", "entries carry")} a sleep mark`,
    );
    if (duration.entries > 0) {
      labelParts.push(
        `declaring a duration on ${duration.entries} ${plural(duration.entries, "entry", "entries")}`,
      );
    }
    labelParts.push(
      `on ${markedDayKeys.length} ${plural(markedDayKeys.length, "day", "days")}`,
    );
  }
  if (privateExcluded > 0) {
    labelParts.push(
      `${privateExcluded} private ${plural(privateExcluded, "entry is", "entries are")} counted by existence only`,
    );
  }
  if (invalidEntries > 0) {
    labelParts.push(
      `${invalidEntries} ${plural(invalidEntries, "entry has", "entries have")} an unusable date`,
    );
  }
  if (futureEntries > 0) {
    labelParts.push(
      `${futureEntries} ${plural(futureEntries, "entry is", "entries are")} dated after today`,
    );
  }
  const label = `${labelParts.join("; ")}.`;

  const observations: string[] = [];
  if (markedEntries >= SLEEP_DEPTH_MIN_OBSERVATION_SAMPLE) {
    const topBand = [...duration.bands]
      .filter(
        (row) =>
          row.entries > 0 &&
          SLEEP_DURATION_BAND_ORDER.includes(row.band as SleepDurationBand),
      )
      .sort((a, b) => b.entries - a.entries)[0];
    if (topBand && duration.entries >= SLEEP_DEPTH_MIN_OBSERVATION_SAMPLE) {
      observations.push(
        `The ${topBand.band} band holds ${topBand.entries} of ${duration.entries} declared durations, each as stated in its own figure, range, or word.`,
      );
    }
    if (topDescriptorTrace && descriptorEntries >= SLEEP_DEPTH_MIN_OBSERVATION_SAMPLE) {
      observations.push(
        `“${topDescriptorTrace.label}” is the most-declared descriptor: ${topDescriptorTrace.entries} of ${descriptorEntries} entries declaring a descriptor, on ${topDescriptorTrace.days} ${plural(topDescriptorTrace.days, "day", "days")}, in your own words for it.`,
      );
    }
    const topBedtimeWindow = [...bedtime.windows]
      .filter((row) => row.entries > 0)
      .sort((a, b) => b.entries - a.entries)[0];
    if (topBedtimeWindow && bedtime.clockEntries >= SLEEP_DEPTH_MIN_OBSERVATION_SAMPLE) {
      observations.push(
        `${topBedtimeWindow.entries} of ${bedtime.clockEntries} stated bedtimes fall in the ${topBedtimeWindow.window} clock window, as stated.`,
      );
    }
    const topWakeWindow = [...wake.windows]
      .filter((row) => row.entries > 0)
      .sort((a, b) => b.entries - a.entries)[0];
    if (topWakeWindow && wake.clockEntries >= SLEEP_DEPTH_MIN_OBSERVATION_SAMPLE) {
      observations.push(
        `${topWakeWindow.entries} of ${wake.clockEntries} stated wake times fall in the ${topWakeWindow.window} clock window, as stated.`,
      );
    }
    if (declaredDays.longestRun && declaredDays.longestRun.days >= 3) {
      const run = declaredDays.longestRun;
      observations.push(
        `The longest run of days carrying a sleep mark is ${run.days} days (${run.firstDay} to ${run.lastDay}). Quiet days between marks subtract nothing.`,
      );
    }
    if (allReturns.length > 0) {
      const latest = allReturns[0];
      observations.push(
        `Coming back counts here: ${allReturns.length} ${plural(allReturns.length, "descriptor was", "descriptors were")} declared again after at least ${returnAfterQuietDays} quiet ${plural(returnAfterQuietDays, "day", "days")}, most recently “${latest.descriptor}” on ${latest.returnedOn}. The earlier declarations stayed counted the whole time.`,
      );
    }
    if (
      sleepAndMood.length >= SLEEP_DEPTH_MIN_OBSERVATION_SAMPLE &&
      allMoods.length > 0
    ) {
      const topMood = allMoods[0];
      observations.push(
        `On entries declaring both sleep and a mood word, “${topMood.label}” is the most-tagged mood: ${topMood.entries} of ${sleepAndMood.length} such entries. That is co-occurrence of your marks, stated with its sample size.`,
      );
    }
  }

  const profiles =
    maxProfiles === 0
      ? []
      : profilesAll.slice(Math.max(0, profilesAll.length - maxProfiles));

  return {
    disclaimer: SLEEP_DEPTH_DISCLAIMER,
    label,
    today,
    totalEntries: entries.length,
    validEntries,
    invalidEntries,
    privateExcluded,
    readableEntries,
    futureEntries,
    markedEntries,
    unmarkedEntries: readableEntries - markedEntries,
    explicitOffEntries,
    durationEntries: duration.entries,
    bedtimeEntries: bedtime.entries,
    wakeEntries: wake.entries,
    bothTimingEntries: bothTiming.length,
    dreamtEntries: dreamtDeclared.length,
    descriptorEntries,
    markerEntries: marked.filter((p) => p.markers.length > 0).length,
    markedShare: shareOf(markedEntries, readableEntries),
    writingDays: writingDayKeys.length,
    markedDays: markedDayKeys.length,
    firstDay,
    lastDay,
    firstMarkedDay,
    lastMarkedDay,
    markedSpanDays:
      firstMarkedDay !== null && lastMarkedDay !== null
        ? daysBetween(firstMarkedDay, lastMarkedDay)
        : 0,
    totalWords: profilesAll.reduce((sum, p) => sum + p.text.words, 0),
    markedWords: marked.reduce((sum, p) => sum + p.text.words, 0),
    medianMarkedWords: median(marked.map((p) => p.text.words)),
    duration,
    bedtime,
    wake,
    timingCrossRead,
    dreamt,
    descriptors,
    descriptorsOmitted: Math.max(0, allDescriptors.length - maxLabels),
    distinctDescriptors: allDescriptors.length,
    breadth,
    markers,
    markersOmitted: Math.max(0, allMarkers.length - maxLabels),
    sequence,
    declaredDays,
    months,
    monthsOmitted: Math.max(0, allMonths.length - MAX_MONTH_ROWS),
    years,
    recentWindow,
    priorWindow,
    windowDays,
    returns,
    returnCount: allReturns.length,
    returnAfterQuietDays,
    moodEnergyCrossRead,
    weekdays,
    hourBands,
    shapes,
    lengthBands,
    methods,
    invalidMarks: [...invalidMarkCounts.entries()]
      .map(([mark, count]) => ({ mark, count }))
      .sort((a, b) => b.count - a.count || a.mark.localeCompare(b.mark)),
    truncatedMarks,
    extraMarks,
    profiles,
    profilesOmitted: profilesAll.length - profiles.length,
    observations: observations.slice(0, 7),
  };
}

// ---------------------------------------------------------------------------
// chart + text renderings (descriptive copy only)
// ---------------------------------------------------------------------------

export interface SleepDepthChartBar {
  band: SleepDurationBand;
  label: string;
  entries: number;
  days: number;
  /** entries / maxEntries, 0–1, rounded to 4 places. */
  width: number;
}

export interface SleepDepthChart {
  label: string;
  maxEntries: number;
  bars: SleepDepthChartBar[];
}

/** Bars for the stated duration bands, in band order. */
export function sleepDepthChart(depth: SleepDepth): SleepDepthChart {
  const bandRows = depth.duration.bands.filter((row) =>
    SLEEP_DURATION_BAND_ORDER.includes(row.band as SleepDurationBand),
  );
  const declared = bandRows.filter((row) => row.entries > 0);
  const maxEntries = declared.reduce(
    (max, row) => Math.max(max, row.entries),
    0,
  );
  return {
    label:
      depth.duration.entries === 0
        ? "No declared durations yet."
        : `Stated duration bands across ${depth.duration.entries} ${depth.duration.entries === 1 ? "entry" : "entries"} declaring a duration, each as stated.`,
    maxEntries,
    bars: declared.map((row) => ({
      band: row.band as SleepDurationBand,
      label: row.label,
      entries: row.entries,
      days: row.days,
      width: maxEntries > 0 ? round4(row.entries / maxEntries) : 0,
    })),
  };
}

/** Plain-text rendering of the depth, disclaimer included. */
export function sleepDepthText(depth: SleepDepth): string {
  const lines: string[] = [depth.label];
  const bandRows = depth.duration.bands.filter((row) => row.entries > 0);
  if (bandRows.length > 0) {
    lines.push(
      `Declared duration bands: ${bandRows
        .map((row) => `${row.band} ${row.entries}`)
        .join(", ")} (of ${depth.duration.entries} declared durations, each as stated).`,
    );
  }
  const bedtimeWindows = depth.bedtime.windows.filter(
    (row) => row.entries > 0,
  );
  if (bedtimeWindows.length > 0) {
    lines.push(
      `Stated bedtime windows: ${bedtimeWindows
        .map((row) => `${row.window} ${row.entries}`)
        .join(", ")} (of ${depth.bedtime.clockEntries} stated bedtime clock times).`,
    );
  }
  const wakeWindows = depth.wake.windows.filter((row) => row.entries > 0);
  if (wakeWindows.length > 0) {
    lines.push(
      `Stated wake windows: ${wakeWindows
        .map((row) => `${row.window} ${row.entries}`)
        .join(", ")} (of ${depth.wake.clockEntries} stated wake clock times).`,
    );
  }
  if (depth.timingCrossRead.bothClockEntries > 0) {
    lines.push(
      `${depth.timingCrossRead.bothClockEntries} entries state both a bedtime and a wake clock time; their window pairings are counted, and no duration is calculated from them.`,
    );
  }
  const dreamtRows = depth.dreamt.filter((row) => row.entries > 0);
  if (dreamtRows.length > 0) {
    lines.push(
      `Dreamt declarations: ${dreamtRows
        .map((row) => `${row.value} ${row.entries}`)
        .join(", ")} (of ${depth.dreamtEntries} entries declaring dreamt).`,
    );
  }
  if (depth.sequence.steps > 0) {
    lines.push(
      `Stated duration band in entry order: stayed on ${depth.sequence.stays} of ${depth.sequence.steps} steps, changed on ${depth.sequence.changes}.`,
    );
  }
  if (depth.declaredDays.days > 0) {
    const longest = depth.declaredDays.longestRun;
    lines.push(
      `Sleep marks sit on ${depth.declaredDays.days} ${depth.declaredDays.days === 1 ? "day" : "days"}${
        longest && longest.days > 1
          ? `; the longest run of declared days is ${longest.days} days (${longest.firstDay} to ${longest.lastDay})`
          : ""
      }.`,
    );
  }
  for (const observation of depth.observations) lines.push(observation);
  lines.push(depth.disclaimer);
  return lines.join("\n");
}
