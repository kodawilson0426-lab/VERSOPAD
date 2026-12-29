/*
 * VersoPad work depth (wave 30, lane 4) — pure functions, no I/O.
 *
 * Descriptive patterns in the work the writer declared on journal
 * entries: the writer's own kind, descriptor, marker, and project
 * words, a duration exactly as stated (a figure with its unit, a
 * stated range, an approximate figure, or the writer's own word),
 * start and end clock times exactly as stated, the order of kind
 * marks through entries, runs and quiet gaps between days that
 * carry a work mark, breadth across months and years, recent
 * windows beside the windows before them, and returns to a kind
 * after a quiet stretch.
 *
 * Writer-declared only, by design:
 * - Work exists here only when the writer marked it: a `work` /
 *   `declaredWork` / `workKind(s)` / `workDescriptor(s)` /
 *   `workMarker(s)` / `workProject(s)` / `workDuration` /
 *   `workedFor` / `workHours` / `workMinutes` / `workStart` /
 *   `workEnd` (and their aliases) field, or a `work:` / `worked:`
 *   / `work-kind:` / `work-descriptor:` / `work-marker:` /
 *   `work-project:` / `work-duration:` / `work-start:` /
 *   `work-end:` tag (plus a bare `work` tag). Titles and body text
 *   are NEVER scanned: an entry describing a shift, a deadline, or
 *   a meeting, with no mark, is an unmarked entry here, whatever it
 *   describes. Bare ordinary tags like `job`, `shift`, `office`,
 *   `meeting`, or `busy` are ordinary tags, not work marks — only
 *   the namespaced spellings above count. The entry's own
 *   timestamp is when the entry was written; it is never read as a
 *   work start, a work end, or a work duration, and entry length
 *   is never read as output.
 * - Duration, start, and end are separate declarations and none is
 *   derived from another. A stated start beside a stated end is
 *   counted as two stated clock times in their clock windows; the
 *   elapsed time between them is never calculated, because the
 *   writer did not state a duration and the clock times carry no
 *   dates. A stated duration likewise sets no start or end time.
 *   Extra duration declarations on one entry are reported as
 *   extras, never summed together.
 * - A duration is kept exactly as stated. A figure with a stated
 *   unit ("2h30m", "150m") is expressed in minutes by plain unit
 *   arithmetic and grouped into the stated-duration bands in
 *   WORK_DURATION_BANDS; an approximate figure ("about 2h") keeps
 *   its approximate flag beside its band. A bare figure with no
 *   stated unit ("worked:2") keeps its figure and gets no minutes
 *   and no band — the unit is not guessed. (The `workHours` and
 *   `workMinutes` fields carry their unit in the field name.) A
 *   stated range keeps both ends, invents no midpoint, and is
 *   banded only when both ends fall in one band. The writer's own
 *   duration word ("brief", "all-day") is kept as written with no
 *   minutes and no band invented for it.
 * - Clock times are kept exactly as stated. "9:30pm" and "21:30"
 *   state the same clock time and share a clock window; a bare
 *   hour with no meridiem and no minutes ("work-start:9") is
 *   ambiguous and is counted as an unusable mark rather than
 *   guessed at, while "work-end:17" states its hour plainly. A
 *   timing word ("work-start:early", "work-end:late") is kept as
 *   the writer's word with no clock time or window invented for
 *   it. Declared clock times carry no date and are never shifted
 *   to another day; patterns are grouped by the entry's own
 *   journal day.
 * - Nothing here grades work or the writer. There is no score, no
 *   ranking of kinds, bands, windows, descriptors, or projects, no
 *   notion of enough or too little, no output or pace measure, and
 *   no health claim in either direction. Bands and windows are
 *   plain arithmetic groupings of what was stated, with their
 *   thresholds written out; kind, descriptor, marker, and project
 *   words are the writer's vocabulary, counted as written and
 *   never merged, reworded, or judged. The order of kind marks
 *   describes the order of marks, not how any day went.
 * - Cross-reads need both sides declared. Mood and energy beside
 *   work are writer marks on the same entry: co-occurrence counts
 *   with sample sizes, never a cause and never a health claim.
 * - No schedule and nothing to keep up: declared days add up and
 *   stay counted, a quiet stretch with no work mark subtracts
 *   nothing, and declaring again after a long gap is counted as a
 *   return. A run is consecutive calendar days each carrying a
 *   work mark — a description of the marks, not a target. An
 *   unmarked day says nothing about whether the writer worked.
 * - Private means private, as in the other depth modules: a
 *   private or locked entry contributes an existence count only.
 *   Its work marks, tags, and text are never read, and every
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

export const WORK_DEPTH_DISCLAIMER =
  "These patterns only arrange the work marks you declared yourself — " +
  "kinds, descriptors, markers, projects, durations, and start and end " +
  "times on your entries, each as stated. They do not read your entries " +
  "for work, calculate a duration from clock times, grade your work or " +
  "productivity, or make any health claim.";

/** Default safety cap on shown per-entry profiles; most recent kept. */
export const WORK_DEPTH_DEFAULT_MAX_PROFILES = 200;
/** Default safety cap on shown labels (kinds, descriptors, …). */
export const WORK_DEPTH_DEFAULT_MAX_LABELS = 24;
/** Quiet days before declaring a kind again counts as a return. */
export const WORK_DEPTH_DEFAULT_RETURN_QUIET_DAYS = 30;
/** Length of the recent window compared with the window before it. */
export const WORK_DEPTH_DEFAULT_WINDOW_DAYS = 30;
/** Marked entries a pattern needs before an observation describes it. */
export const WORK_DEPTH_MIN_OBSERVATION_SAMPLE = 5;

const MAX_KINDS_PER_ENTRY = 8;
const MAX_DESCRIPTORS_PER_ENTRY = 8;
const MAX_MARKERS_PER_ENTRY = 12;
const MAX_PROJECTS_PER_ENTRY = 8;
/** Longest writer label kept (markers can be short phrases). */
const MAX_WORK_LABEL_LENGTH = 60;
const MAX_MONTH_ROWS = 240;
const MAX_ROUTE_ROWS = 48;
const MAX_RETURN_ROWS = 24;
const MAX_MATRIX_ROWS = 96;

// ---------------------------------------------------------------------------
// writer labels
// ---------------------------------------------------------------------------

/**
 * Normalize a writer's work label: lowercase, spaces and
 * underscores become hyphens, a leading `#` is dropped, other
 * punctuation is dropped. Returns null for empty, over-long, or
 * punctuation-only input. The words themselves are never judged,
 * merged, or reworded — "deep-focus" and "focused" stay two labels
 * until the writer uses one spelling.
 */
export function normalizeWorkLabel(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const label = raw
    .trim()
    .replace(/^#+/, "")
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{N}-]/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (!label || label.length > MAX_WORK_LABEL_LENGTH) return null;
  return label;
}

/**
 * A display form of a normalized label ("deep-focus" reads as
 * "Deep focus"). Display only: the normalized label is the
 * identity, and this form is never parsed back.
 */
export function displayWorkLabel(label: string): string {
  const normalized = normalizeWorkLabel(label);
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
export type WorkDurationBand =
  | "under-1h"
  | "1-to-under-2h"
  | "2-to-under-4h"
  | "4-to-under-6h"
  | "6-to-under-8h"
  | "8-to-under-10h"
  | "10h-or-more";

export const WORK_DURATION_BAND_ORDER: readonly WorkDurationBand[] =
  Object.freeze([
    "under-1h",
    "1-to-under-2h",
    "2-to-under-4h",
    "4-to-under-6h",
    "6-to-under-8h",
    "8-to-under-10h",
    "10h-or-more",
  ]);

export const WORK_DURATION_BAND_LABELS: Readonly<
  Record<WorkDurationBand, string>
> = Object.freeze({
  "under-1h": "Stated under 1h",
  "1-to-under-2h": "Stated 1h to under 2h",
  "2-to-under-4h": "Stated 2h to under 4h",
  "4-to-under-6h": "Stated 4h to under 6h",
  "6-to-under-8h": "Stated 6h to under 8h",
  "8-to-under-10h": "Stated 8h to under 10h",
  "10h-or-more": "Stated 10h or more",
});

export interface WorkDurationBandRange {
  band: WorkDurationBand;
  label: string;
  /** Inclusive lower bound, in stated minutes. */
  minMinutes: number;
  /** Exclusive upper bound in stated minutes; null = no upper bound. */
  maxMinutesExclusive: number | null;
}

/** Band thresholds, stated in minutes of stated duration. */
export const WORK_DURATION_BANDS: readonly WorkDurationBandRange[] =
  Object.freeze([
    { band: "under-1h", label: "Stated under 1h", minMinutes: 0, maxMinutesExclusive: 60 },
    { band: "1-to-under-2h", label: "Stated 1h to under 2h", minMinutes: 60, maxMinutesExclusive: 120 },
    { band: "2-to-under-4h", label: "Stated 2h to under 4h", minMinutes: 120, maxMinutesExclusive: 240 },
    { band: "4-to-under-6h", label: "Stated 4h to under 6h", minMinutes: 240, maxMinutesExclusive: 360 },
    { band: "6-to-under-8h", label: "Stated 6h to under 8h", minMinutes: 360, maxMinutesExclusive: 480 },
    { band: "8-to-under-10h", label: "Stated 8h to under 10h", minMinutes: 480, maxMinutesExclusive: 600 },
    { band: "10h-or-more", label: "Stated 10h or more", minMinutes: 600, maxMinutesExclusive: null },
  ]);

/**
 * The band of a stated duration in minutes, by the thresholds in
 * WORK_DURATION_BANDS. Null when the value is not a finite,
 * non-negative number — the band is arithmetic on what was
 * declared, never a reading of a day.
 */
export function workDurationBandForMinutes(
  minutes: number,
): WorkDurationBand | null {
  if (!Number.isFinite(minutes) || minutes < 0) return null;
  for (const range of WORK_DURATION_BANDS) {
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
 * A work duration exactly as the writer declared it. A single
 * figure with a stated unit sets `minutes` (and `lowMinutes` /
 * `highMinutes` to the same figure); a stated range sets
 * `lowMinutes` / `highMinutes` with `minutes` null — no midpoint
 * is invented — and is banded only when both ends share one band.
 * A bare figure with no stated unit keeps `figure` with
 * `unitDeclared: false` and no minutes or band. A word ("brief")
 * sets `declaredWord`, with no figure invented for it. `stated`
 * keeps the writer's own spelling of the declaration.
 */
export interface DeclaredWorkDuration {
  stated: string;
  minutes: number | null;
  lowMinutes: number | null;
  highMinutes: number | null;
  /** The bare figure when no unit was stated, else null. */
  figure: number | null;
  unitDeclared: boolean;
  /** True when stated with "~" / "about" / "around" / "roughly". */
  approximate: boolean;
  band: WorkDurationBand | null;
  /** Bands a stated range spans, when it spans more than one. */
  spannedBands: WorkDurationBand[];
  /** The writer's duration word as normalized, when stated as a word. */
  declaredWord: string | null;
}

/** Longest stated duration kept as usable: 48 hours, as stated. */
const MAX_STATED_MINUTES = 48 * 60;

const round2 = (value: number): number => Math.round(value * 100) / 100;
const round4 = (value: number): number => Math.round(value * 10000) / 10000;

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
): DeclaredWorkDuration | null {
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
    band: workDurationBandForMinutes(rounded),
    spannedBands: [],
    declaredWord: null,
  };
}

/**
 * Parse a writer-declared work duration: a figure with a unit
 * ("2h", "2.5 hours", "150m", "2h30m", "2 hours 30 minutes",
 * "2:30" as hours:minutes), a stated range ("2-4h", "2h to 4h"),
 * an approximate figure ("about 2h", "~150m"), a bare figure with
 * no unit ("2" — kept, unbanded), or the writer's own word
 * ("brief", "all-day" — kept, unbanded). `unitHint` ("h" / "m")
 * supplies the unit for a bare figure, as the `workHours` /
 * `workMinutes` field names do; a unit written with the figure
 * wins over the hint. Returns null for anything else — an unusable
 * mark is stated by the caller, never repaired by guessing.
 */
export function parseDeclaredWorkDuration(
  raw: unknown,
  unitHint?: "h" | "m",
): DeclaredWorkDuration | null {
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
  if (!stated || stated.length > MAX_WORK_LABEL_LENGTH) return null;
  const approximate = APPROXIMATE_RE.test(stated);
  const text = stated.replace(APPROXIMATE_RE, "").trim();
  if (!text) return null;

  if (!/\d/.test(text)) {
    const word = normalizeWorkLabel(text);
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
    const lowBand = workDurationBandForMinutes(low) as WorkDurationBand;
    const highBand = workDurationBandForMinutes(high) as WorkDurationBand;
    const band = lowBand === highBand ? lowBand : null;
    const spannedBands =
      band === null
        ? WORK_DURATION_BAND_ORDER.slice(
            WORK_DURATION_BAND_ORDER.indexOf(lowBand),
            WORK_DURATION_BAND_ORDER.indexOf(highBand) + 1,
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
    const minuteValue = hours[2] !== undefined ? Number(hours[2]) : null;
    // "2.5h30m" and "2h90m" do not state a plain duration.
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
 * arrive through `work:`; any other word there is a kind. Kept as
 * written, never banded.
 */
const DURATION_WORDS: ReadonlySet<string> = new Set([
  "short",
  "long",
  "brief",
  "lengthy",
  "all-day",
  "half-day",
  "full-day",
  "none",
  "zero",
]);

// ---------------------------------------------------------------------------
// declared clock times: start and end windows
// ---------------------------------------------------------------------------

/**
 * Clock windows for a stated start or end time: plain three-hour
 * clock groupings of the stated time, in clock order. A window
 * says where on the clock the stated time falls and nothing about
 * the day around it.
 */
export type WorkClockWindow =
  | "00-03"
  | "03-06"
  | "06-09"
  | "09-12"
  | "12-15"
  | "15-18"
  | "18-21"
  | "21-24";

export const WORK_CLOCK_WINDOWS: ReadonlyArray<{
  id: WorkClockWindow;
  fromMinute: number;
  toMinuteExclusive: number;
}> = Object.freeze([
  { id: "00-03", fromMinute: 0, toMinuteExclusive: 180 },
  { id: "03-06", fromMinute: 180, toMinuteExclusive: 360 },
  { id: "06-09", fromMinute: 360, toMinuteExclusive: 540 },
  { id: "09-12", fromMinute: 540, toMinuteExclusive: 720 },
  { id: "12-15", fromMinute: 720, toMinuteExclusive: 900 },
  { id: "15-18", fromMinute: 900, toMinuteExclusive: 1080 },
  { id: "18-21", fromMinute: 1080, toMinuteExclusive: 1260 },
  { id: "21-24", fromMinute: 1260, toMinuteExclusive: 1440 },
]);

export type WorkClockKind = "start" | "end";

/** Clock window for a stated clock minute (0–1439, wraps). */
export function workClockWindowForMinutes(minutes: number): WorkClockWindow {
  const m = Number.isFinite(minutes)
    ? ((Math.trunc(minutes) % 1440) + 1440) % 1440
    : 0;
  for (const window of WORK_CLOCK_WINDOWS) {
    if (m >= window.fromMinute && m < window.toMinuteExclusive) return window.id;
  }
  return "21-24";
}

/** "21:30" for a clock minute (0–1439, wraps). */
export function formatWorkClock(minutes: number): string {
  const m = Number.isFinite(minutes)
    ? ((Math.trunc(minutes) % 1440) + 1440) % 1440
    : 0;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

/**
 * A start or end time exactly as the writer declared it. A stated
 * clock time sets `minutes` (since midnight), its canonical
 * `clock` spelling, and its clock `window`; a timing word
 * ("early", "late") sets `declaredWord` with no clock time or
 * window invented. `stated` keeps the writer's own spelling. No
 * date is attached and no duration is ever derived from a pair of
 * these.
 */
export interface DeclaredWorkClockTime {
  kind: WorkClockKind;
  stated: string;
  minutes: number | null;
  clock: string | null;
  window: WorkClockWindow | null;
  declaredWord: string | null;
}

const CLOCK_RE = /^(\d{1,2})(?::([0-5]\d))?\s*(am|pm|a\.m\.|p\.m\.)?$/i;

/**
 * Parse a writer-declared start or end time: a 24-hour clock time
 * ("09:30", "17:05"), a 12-hour clock time ("9:30am", "5pm"), a
 * plainly stated hour ("work-start:0", "work-end:17"), the words
 * "midnight" / "noon", or the writer's own timing word ("early",
 * "late", "after-lunch" — kept as a word). A bare hour from 1–12
 * with no meridiem and no minutes is ambiguous and returns null
 * rather than being guessed; so does anything else unusable, and
 * the caller states it as an unusable mark.
 */
export function parseDeclaredWorkClockTime(
  raw: unknown,
  kind: WorkClockKind,
): DeclaredWorkClockTime | null {
  if (typeof raw !== "string") return null;
  const stated = raw.trim();
  if (!stated || stated.length > MAX_WORK_LABEL_LENGTH) return null;
  const lower = stated.toLowerCase();

  const clockResult = (minutes: number): DeclaredWorkClockTime => ({
    kind,
    stated,
    minutes,
    clock: formatWorkClock(minutes),
    window: workClockWindowForMinutes(minutes),
    declaredWord: null,
  });

  if (lower === "midnight") return clockResult(0);
  if (lower === "noon" || lower === "midday") return clockResult(12 * 60);

  if (!/\d/.test(stated)) {
    const word = normalizeWorkLabel(stated);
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
// entry writing-time bands + weekdays (when entries were actually written)
// ---------------------------------------------------------------------------

export type WorkHourBand =
  | "overnight"
  | "early-morning"
  | "morning"
  | "midday"
  | "afternoon"
  | "evening"
  | "late-evening";

export const WORK_HOUR_BANDS: ReadonlyArray<{
  id: WorkHourBand;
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
export function workHourBandForHour(hour: number): WorkHourBand {
  const h = Number.isFinite(hour) ? ((Math.trunc(hour) % 24) + 24) % 24 : 0;
  for (const band of WORK_HOUR_BANDS) {
    if (h >= band.fromHour && h <= band.toHour) return band.id;
  }
  return "overnight";
}

/** Local hour (0–23) of a timestamp in `timeZone`. */
export function workLocalHour(timestamp: number, timeZone?: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(timestamp));
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  return Number.isFinite(hour) ? hour % 24 : 0;
}

export type WorkWeekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const WORK_WEEKDAY_LABELS: readonly string[] = Object.freeze([
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
]);

/** Weekday (0=Sunday) of a YYYY-MM-DD date key. */
export function workWeekdayOf(key: string): WorkWeekday {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() as WorkWeekday;
}

// ---------------------------------------------------------------------------
// input contract: writer-declared work marks
// ---------------------------------------------------------------------------

/**
 * An entry as work depth reads it. Every work field is optional
 * and writer-applied; the same marks can arrive as namespaced tags
 * instead (see extractWorkMarks). Titles and body text are never
 * scanned for marks. `mood`, `energy`, and `methodId` ride along
 * from the depth-2 contract for the declared-only co-occurrence
 * cross-read.
 */
export interface WorkEntry extends JournalDepth2Entry {
  /**
   * True marks a work entry with no detail; a string (or list)
   * declares a kind ("drafting"), a duration ("2h30m"), or a
   * duration word ("all-day"); a number declares a bare duration
   * figure with no stated unit; false turns work marks off
   * entirely.
   */
  work?: boolean | string | number | readonly string[];
  /** Declared kind(s) or duration(s), as `work`. */
  declaredWork?: string | readonly string[];
  /** The writer's own kind word(s) ("drafting", "admin", "shift"). */
  workKind?: string;
  workKinds?: readonly string[];
  /** Declared duration as stated ("2h30m", "about 2h", 2, …). */
  worked?: string | number;
  /** Declared duration as stated; a word stays a duration word. */
  workDuration?: string | number;
  /** Alias for `workDuration`. */
  workedFor?: string | number;
  /** Declared duration in hours; the unit is in the field name. */
  workHours?: number;
  /** Declared duration in minutes; the unit is in the field name. */
  workMinutes?: number;
  /** Declared start clock time or timing word ("09:30", "early"). */
  workStart?: string | boolean;
  declaredWorkStart?: string;
  startedWork?: string;
  workStartTime?: string;
  /** Declared end clock time or timing word ("17:05", "late"). */
  workEnd?: string | boolean;
  declaredWorkEnd?: string;
  endedWork?: string;
  workEndTime?: string;
  /** The writer's own descriptor word(s) ("steady", "scattered"). */
  workDescriptor?: string;
  workDescriptors?: readonly string[];
  /** A small detail the writer noted ("call", "desk", "paired"). */
  workMarker?: string;
  workMarkers?: readonly string[];
  /** A project the writer named beside the mark, as written. */
  workProject?: string;
  workProjects?: readonly string[];
}

export type WorkMarkSource =
  | "field"
  | "tag"
  | "field-and-tag"
  | "explicit-off"
  | "private"
  | "none";

/** The writer-declared work marks read from one entry. */
export interface WorkMarks {
  /** True when a usable mark (or a bare work mark) was declared. */
  isMarked: boolean;
  source: WorkMarkSource;
  /** Writer kind words, deduplicated, in the order marked. */
  kinds: string[];
  /** Declared duration exactly as stated, or null. First wins. */
  duration: DeclaredWorkDuration | null;
  /** Extra duration declarations beyond the first, as stated.
   *  Reported, never summed with the first. */
  extraDurations: DeclaredWorkDuration[];
  /** Declared start time exactly as stated, or null. First wins. */
  start: DeclaredWorkClockTime | null;
  extraStarts: DeclaredWorkClockTime[];
  /** Declared end time exactly as stated, or null. First wins. */
  end: DeclaredWorkClockTime | null;
  extraEnds: DeclaredWorkClockTime[];
  /** Writer descriptor words, deduplicated, in the order marked. */
  descriptors: string[];
  /** Small details noted beside the work mark, in order marked. */
  markers: string[];
  /** Projects named beside the mark, deduplicated, in order. */
  projects: string[];
  /** Marks that could not be used (empty, over-long, unparsable,
   *  ambiguous), by mark kind. */
  invalidMarks: string[];
  /** Marks past the per-entry safety caps, counted, never silent. */
  truncatedMarks: number;
  /** True when the entry is private/locked and nothing was read. */
  withheldPrivate: boolean;
}

const emptyMarks = (
  source: WorkMarkSource,
  withheldPrivate: boolean,
): WorkMarks => ({
  isMarked: false,
  source,
  kinds: [],
  duration: null,
  extraDurations: [],
  start: null,
  extraStarts: [],
  end: null,
  extraEnds: [],
  descriptors: [],
  markers: [],
  projects: [],
  invalidMarks: [],
  truncatedMarks: 0,
  withheldPrivate,
});

/**
 * A tag a UI can store for a declared kind or duration (or a bare
 * work mark). A duration keeps its stated spelling; a kind stores
 * its normalized label.
 */
export function workTagFor(value?: string | number): string | null {
  if (value === undefined) return "work";
  if (typeof value === "number") {
    return Number.isFinite(value) && value >= 0 ? `work:${value}` : null;
  }
  const parsed = parseDeclaredWorkDuration(value);
  if (!parsed) return null;
  if (parsed.declaredWord !== null) return `work:${parsed.declaredWord}`;
  return `work:${parsed.stated.replace(/\s+/g, "")}`;
}

/** A tag a UI can store for a declared worked duration, as stated. */
export function workedTagFor(value: string | number): string | null {
  const tag = workTagFor(value);
  return tag === null || tag === "work"
    ? null
    : `worked:${tag.slice("work:".length)}`;
}

export function workKindTagFor(kind: string): string | null {
  const label = normalizeWorkLabel(kind);
  return label ? `work-kind:${label}` : null;
}

export function workDescriptorTagFor(descriptor: string): string | null {
  const label = normalizeWorkLabel(descriptor);
  return label ? `work-descriptor:${label}` : null;
}

export function workMarkerTagFor(marker: string): string | null {
  const label = normalizeWorkLabel(marker);
  return label ? `work-marker:${label}` : null;
}

export function workProjectTagFor(project: string): string | null {
  const label = normalizeWorkLabel(project);
  return label ? `work-project:${label}` : null;
}

/** A tag a UI can store for a declared start time, as stated. */
export function workStartTagFor(value: string): string | null {
  const parsed = parseDeclaredWorkClockTime(value, "start");
  if (!parsed) return null;
  return parsed.declaredWord !== null
    ? `work-start:${parsed.declaredWord}`
    : `work-start:${parsed.stated.replace(/\s+/g, "")}`;
}

/** A tag a UI can store for a declared end time, as stated. */
export function workEndTagFor(value: string): string | null {
  const parsed = parseDeclaredWorkClockTime(value, "end");
  if (!parsed) return null;
  return parsed.declaredWord !== null
    ? `work-end:${parsed.declaredWord}`
    : `work-end:${parsed.stated.replace(/\s+/g, "")}`;
}

/**
 * Read the writer-declared work marks from one entry.
 *
 * Fields and tags are both honored and merged (kinds, descriptors,
 * markers, and projects deduplicated in marked order). The first
 * declared duration, start, and end win; extras are reported, not
 * silently dropped and never summed or averaged into the first.
 * Duration, start, and end never imply one another, and no
 * duration is calculated from start and end. A private/locked
 * entry returns empty marks with `withheldPrivate` set — its
 * fields and tags are not read at all. An explicit `work: false`
 * field turns work marks off and overrides every other mark.
 */
export function extractWorkMarks(entry: WorkEntry): WorkMarks {
  if (isPrivateForAnalytics(entry)) return emptyMarks("private", true);
  if (entry.work === false) return emptyMarks("explicit-off", false);

  const marks = emptyMarks("none", false);
  let sawField = false;
  let sawTag = false;
  let bareMark = false;

  const pushLabel = (
    list: string[],
    cap: number,
    raw: unknown,
    invalidKind: string,
  ): void => {
    const label = normalizeWorkLabel(raw);
    if (!label) {
      marks.invalidMarks.push(invalidKind);
      return;
    }
    if (list.includes(label)) return;
    if (list.length >= cap) {
      marks.truncatedMarks++;
      return;
    }
    list.push(label);
  };
  const pushKind = (raw: unknown): void =>
    pushLabel(marks.kinds, MAX_KINDS_PER_ENTRY, raw, "work-kind");
  const pushDescriptor = (raw: unknown): void =>
    pushLabel(
      marks.descriptors,
      MAX_DESCRIPTORS_PER_ENTRY,
      raw,
      "work-descriptor",
    );
  const pushMarker = (raw: unknown): void =>
    pushLabel(marks.markers, MAX_MARKERS_PER_ENTRY, raw, "work-marker");
  const pushProject = (raw: unknown): void =>
    pushLabel(marks.projects, MAX_PROJECTS_PER_ENTRY, raw, "work-project");

  const pushDuration = (
    raw: string | number,
    kind: "work" | "worked" | "work-duration",
    unitHint?: "h" | "m",
  ): void => {
    const parsed = parseDeclaredWorkDuration(raw, unitHint);
    if (!parsed) {
      marks.invalidMarks.push(kind);
      return;
    }
    // Through `work:`, a word outside the small duration-word set
    // is the writer's kind ("drafting"), not a duration word.
    // Through `worked:` or an explicit duration field, the word
    // stays a duration word as declared.
    if (
      parsed.declaredWord !== null &&
      kind === "work" &&
      !DURATION_WORDS.has(parsed.declaredWord)
    ) {
      pushKind(parsed.declaredWord);
      return;
    }
    if (marks.duration) marks.extraDurations.push(parsed);
    else marks.duration = parsed;
  };

  const pushClock = (raw: string, kind: WorkClockKind): void => {
    const parsed = parseDeclaredWorkClockTime(raw, kind);
    if (!parsed) {
      marks.invalidMarks.push(kind === "start" ? "work-start" : "work-end");
      return;
    }
    if (kind === "start") {
      if (marks.start) marks.extraStarts.push(parsed);
      else marks.start = parsed;
    } else if (marks.end) marks.extraEnds.push(parsed);
    else marks.end = parsed;
  };

  // Fields first, so a field declaration wins over a tag.
  if (entry.work === true) {
    sawField = true;
    bareMark = true;
  } else if (entry.work !== undefined) {
    sawField = true;
    if (typeof entry.work === "object") {
      for (const value of entry.work) pushDuration(value, "work");
    } else {
      pushDuration(entry.work, "work");
    }
  }
  if (entry.declaredWork !== undefined) {
    sawField = true;
    if (typeof entry.declaredWork === "object") {
      for (const value of entry.declaredWork) pushDuration(value, "work");
    } else {
      pushDuration(entry.declaredWork, "work");
    }
  }
  if (entry.workKind !== undefined) {
    sawField = true;
    pushKind(entry.workKind);
  }
  for (const kind of entry.workKinds ?? []) {
    sawField = true;
    pushKind(kind);
  }
  if (entry.worked !== undefined) {
    sawField = true;
    pushDuration(entry.worked, "worked");
  }
  if (entry.workDuration !== undefined) {
    sawField = true;
    pushDuration(entry.workDuration, "work-duration");
  }
  if (entry.workedFor !== undefined) {
    sawField = true;
    pushDuration(entry.workedFor, "work-duration");
  }
  if (entry.workHours !== undefined) {
    sawField = true;
    pushDuration(entry.workHours, "work-duration", "h");
  }
  if (entry.workMinutes !== undefined) {
    sawField = true;
    pushDuration(entry.workMinutes, "work-duration", "m");
  }
  if (entry.workStart !== undefined) {
    sawField = true;
    if (entry.workStart === true) bareMark = true;
    else if (entry.workStart === false) marks.invalidMarks.push("work-start");
    else pushClock(entry.workStart, "start");
  }
  if (entry.declaredWorkStart !== undefined) {
    sawField = true;
    pushClock(entry.declaredWorkStart, "start");
  }
  if (entry.startedWork !== undefined) {
    sawField = true;
    pushClock(entry.startedWork, "start");
  }
  if (entry.workStartTime !== undefined) {
    sawField = true;
    pushClock(entry.workStartTime, "start");
  }
  if (entry.workEnd !== undefined) {
    sawField = true;
    if (entry.workEnd === true) bareMark = true;
    else if (entry.workEnd === false) marks.invalidMarks.push("work-end");
    else pushClock(entry.workEnd, "end");
  }
  if (entry.declaredWorkEnd !== undefined) {
    sawField = true;
    pushClock(entry.declaredWorkEnd, "end");
  }
  if (entry.endedWork !== undefined) {
    sawField = true;
    pushClock(entry.endedWork, "end");
  }
  if (entry.workEndTime !== undefined) {
    sawField = true;
    pushClock(entry.workEndTime, "end");
  }
  if (entry.workDescriptor !== undefined) {
    sawField = true;
    pushDescriptor(entry.workDescriptor);
  }
  for (const descriptor of entry.workDescriptors ?? []) {
    sawField = true;
    pushDescriptor(descriptor);
  }
  if (entry.workMarker !== undefined) {
    sawField = true;
    pushMarker(entry.workMarker);
  }
  for (const marker of entry.workMarkers ?? []) {
    sawField = true;
    pushMarker(marker);
  }
  if (entry.workProject !== undefined) {
    sawField = true;
    pushProject(entry.workProject);
  }
  for (const project of entry.workProjects ?? []) {
    sawField = true;
    pushProject(project);
  }

  // Then tags, in the order the writer applied them. Only the
  // namespaced spellings count; a bare `shift` or `busy` tag is
  // left alone.
  for (const rawTag of entry.tags ?? []) {
    if (typeof rawTag !== "string") continue;
    const tag = rawTag.trim().replace(/^#+/, "");
    const match =
      /^(work-marker|work-descriptor|work-duration|work-project|work-start|work-end|work-kind|worked|work)\s*(?:[:=]\s*(.*))?$/i.exec(
        tag,
      );
    if (!match) continue;
    sawTag = true;
    const head = match[1].toLowerCase();
    const value = match[2];
    const hasValue = value !== undefined && value.trim() !== "";
    if (value !== undefined && !hasValue) {
      // "worked:" with nothing after the colon states no mark; it
      // is counted as unusable, unlike a bare `work` tag.
      marks.invalidMarks.push(head);
      continue;
    }
    if (head === "work") {
      if (hasValue) pushDuration(value, "work");
      else bareMark = true;
    } else if (head === "worked") {
      if (hasValue) pushDuration(value, "worked");
      else marks.invalidMarks.push("worked");
    } else if (head === "work-kind") {
      if (hasValue) pushKind(value);
      else marks.invalidMarks.push("work-kind");
    } else if (head === "work-duration") {
      if (hasValue) pushDuration(value, "work-duration");
      else marks.invalidMarks.push("work-duration");
    } else if (head === "work-start") {
      if (hasValue) pushClock(value, "start");
      else marks.invalidMarks.push("work-start");
    } else if (head === "work-end") {
      if (hasValue) pushClock(value, "end");
      else marks.invalidMarks.push("work-end");
    } else if (head === "work-descriptor") {
      pushDescriptor(value ?? "");
    } else if (head === "work-project") {
      pushProject(value ?? "");
    } else {
      pushMarker(value ?? "");
    }
  }

  marks.isMarked =
    bareMark ||
    marks.kinds.length > 0 ||
    marks.duration !== null ||
    marks.start !== null ||
    marks.end !== null ||
    marks.descriptors.length > 0 ||
    marks.markers.length > 0 ||
    marks.projects.length > 0;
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

/** True when the writer declared a usable work mark on this entry. */
export function isWorkMarkedEntry(entry: WorkEntry): boolean {
  return extractWorkMarks(entry).isMarked;
}

// ---------------------------------------------------------------------------
// per-entry profile (readable entries only; body text is never read)
// ---------------------------------------------------------------------------

/** One readable entry, profiled: its work marks and clock facts. */
export interface WorkEntryProfile {
  id: string;
  /** The entry's own journal day; declared clock times carry no
   *  date and are never shifted onto another day. */
  dateKey: string;
  monthKey: string;
  year: number;
  weekday: WorkWeekday;
  /** Local hour the entry was written, 0–23. Writing time only;
   *  never a work start, end, or duration. */
  hour: number;
  hourBand: WorkHourBand;
  isMarked: boolean;
  source: WorkMarkSource;
  kinds: string[];
  duration: DeclaredWorkDuration | null;
  start: DeclaredWorkClockTime | null;
  end: DeclaredWorkClockTime | null;
  descriptors: string[];
  markers: string[];
  projects: string[];
  /** Writer mood words on the same entry (co-occurrence only). */
  moods: string[];
  energyLabel: string | null;
  energyRating: number | null;
  /** Writer-named method on the same entry, or null. */
  methodId: string | null;
}

export interface WorkProfileOptions {
  timeZone?: string;
}

function methodIdOf(entry: WorkEntry): string | null {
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
 * Profile one entry, or null when it is not readable here
 * (private/locked, or a bad timestamp). Unmarked readable entries
 * still profile, with empty marks. Body text is never read.
 */
export function profileWorkEntry(
  entry: WorkEntry,
  options: WorkProfileOptions = {},
): WorkEntryProfile | null {
  if (isPrivateForAnalytics(entry)) return null;
  if (!Number.isFinite(entry.createdAt)) return null;
  let key: string;
  let hour: number;
  try {
    key = dateKey(entry.createdAt, options.timeZone);
    hour = workLocalHour(entry.createdAt, options.timeZone);
  } catch {
    return null;
  }
  if (!isDateKey(key)) return null;
  const marks = extractWorkMarks(entry);
  const moodEnergy = extractWriterMoodEnergy(entry);
  return {
    id: entry.id,
    dateKey: key,
    monthKey: key.slice(0, 7),
    year: Number(key.slice(0, 4)),
    weekday: workWeekdayOf(key),
    hour,
    hourBand: workHourBandForHour(hour),
    isMarked: marks.isMarked,
    source: marks.source,
    kinds: marks.kinds,
    duration: marks.duration,
    start: marks.start,
    end: marks.end,
    descriptors: marks.descriptors,
    markers: marks.markers,
    projects: marks.projects,
    moods: moodEnergy.moods,
    energyLabel: moodEnergy.energyLabel,
    energyRating: moodEnergy.energyRating,
    methodId: methodIdOf(entry),
  };
}

/**
 * Entries whose declared work marks match a query: a kind,
 * descriptor, marker, or project word, a duration band id, a
 * clock window id, a date or month key, or "work" for any marked
 * entry. Private entries never match; title and body are never
 * searched.
 */
export function filterWorkEntries(
  entries: readonly WorkEntry[],
  query: string,
  options: WorkProfileOptions = {},
): WorkEntry[] {
  const wanted = query.trim().toLowerCase();
  if (!wanted) return [];
  const label = normalizeWorkLabel(wanted);
  return entries.filter((entry) => {
    const profile = profileWorkEntry(entry, options);
    if (!profile || !profile.isMarked) return false;
    if (wanted === "work") return true;
    if (profile.dateKey === wanted || profile.monthKey === wanted) return true;
    if (profile.duration?.band === wanted) return true;
    if (profile.start?.window === wanted || profile.end?.window === wanted) {
      return true;
    }
    if (label === null) return false;
    return (
      profile.kinds.includes(label) ||
      profile.descriptors.includes(label) ||
      profile.markers.includes(label) ||
      profile.projects.includes(label) ||
      profile.duration?.declaredWord === label ||
      profile.start?.declaredWord === label ||
      profile.end?.declaredWord === label
    );
  });
}

// ---------------------------------------------------------------------------
// prompts (original, invitational; nothing here asks for a mark)
// ---------------------------------------------------------------------------

export interface WorkPrompt {
  id: string;
  text: string;
}

export const WORK_PROMPTS: readonly WorkPrompt[] = Object.freeze([
  { id: "work-prompt-1", text: "What kind of work filled today, in your own word for it?" },
  { id: "work-prompt-2", text: "If you marked a start or an end time, what sat beside it?" },
  { id: "work-prompt-3", text: "Which project name would you give the work you declared?" },
  { id: "work-prompt-4", text: "Was there a small detail beside the work worth noting as a marker?" },
  { id: "work-prompt-5", text: "What word fits how the work felt while you were in it?" },
  { id: "work-prompt-6", text: "If a duration comes to mind as stated, how would you write it?" },
  { id: "work-prompt-7", text: "What kind of work have you not marked in a while, if any?" },
  { id: "work-prompt-8", text: "Where did the work happen, if a place word belongs in the entry?" },
  { id: "work-prompt-9", text: "What part of the work would you name first?" },
  { id: "work-prompt-10", text: "If today had a work kind, what would you call it?" },
  { id: "work-prompt-11", text: "What sat on either side of the work you declared?" },
  { id: "work-prompt-12", text: "Which of your own work words feels closest today?" },
]);

/** The prompt for a YYYY-MM-DD day, deterministic; null if invalid. */
export function workPromptForDate(key: string): WorkPrompt | null {
  if (!isDateKey(key)) return null;
  const [y, m, d] = key.split("-").map(Number);
  const ordinal = Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
  const index =
    ((ordinal % WORK_PROMPTS.length) + WORK_PROMPTS.length) %
    WORK_PROMPTS.length;
  return WORK_PROMPTS[index];
}

// ---------------------------------------------------------------------------
// aggregate
// ---------------------------------------------------------------------------

export interface WorkLabelTrace {
  label: string;
  entries: number;
  days: number;
  months: number;
  years: number;
  /** Share of marked entries carrying this label, 0–1. */
  share: number;
  firstDay: string | null;
  lastDay: string | null;
}

export interface WorkDurationBandRow {
  band: WorkDurationBand | "spanning-bands" | "unit-undeclared" | "stated-word";
  label: string;
  entries: number;
  days: number;
  approximateEntries: number;
  share: number;
}

export interface WorkMinutesSummary {
  entries: number;
  min: number | null;
  max: number | null;
  mean: number | null;
  median: number | null;
}

export interface WorkDurationSummary {
  /** Entries with a declared duration (first declaration). */
  entries: number;
  figureEntries: number;
  rangeEntries: number;
  wordEntries: number;
  unitUndeclaredEntries: number;
  approximateEntries: number;
  /** Extra duration declarations beyond the first, counted. */
  extraDeclarations: number;
  minutes: WorkMinutesSummary;
  bands: WorkDurationBandRow[];
}

export interface WorkClockWindowRow {
  window: WorkClockWindow;
  label: string;
  entries: number;
  days: number;
  share: number;
}

export interface WorkClockSummary {
  entries: number;
  clockEntries: number;
  wordEntries: number;
  extraDeclarations: number;
  windows: WorkClockWindowRow[];
  words: Array<{ label: string; entries: number }>;
  topClockTimes: Array<{ label: string; entries: number }>;
}

export interface WorkTimingCrossRead {
  bothClockEntries: number;
  startOnlyClockEntries: number;
  endOnlyClockEntries: number;
  neitherClockEntries: number;
  matrix: Array<{
    startWindow: WorkClockWindow;
    endWindow: WorkClockWindow;
    entries: number;
    days: number;
  }>;
}

export interface WorkKindSequence {
  /** Marked entries with at least one kind, in entry order. */
  sequenceEntries: number;
  steps: number;
  stays: number;
  changes: number;
  returnsAfterElsewhere: number;
  distinctKinds: number;
  currentRun: { kind: string; entries: number } | null;
  routes: Array<{ from: string; to: string; entries: number }>;
}

export interface WorkDeclaredDays {
  days: number;
  firstDay: string | null;
  lastDay: string | null;
  longestRun: { firstDay: string; lastDay: string; days: number } | null;
  gaps: number;
  nextDay: number;
  quiet1To6: number;
  quiet7To29: number;
  quiet30Plus: number;
  medianGapDays: number | null;
  meanGapDays: number | null;
  longestQuiet: {
    afterDay: string;
    beforeDay: string;
    quietDays: number;
  } | null;
}

export interface WorkKindReturn {
  kind: string;
  previousDay: string;
  returnedOn: string;
  quietDays: number;
}

export interface WorkMonthRow {
  monthKey: string;
  markedEntries: number;
  markedDays: number;
  kindEntries: number;
  durationEntries: number;
  startEntries: number;
  endEntries: number;
  newKinds: string[];
}

export interface WorkYearRow {
  year: number;
  markedEntries: number;
  markedDays: number;
  kindEntries: number;
  durationEntries: number;
}

export interface WorkWindowRow {
  startDay: string;
  endDay: string;
  markedEntries: number;
  markedDays: number;
  kindEntries: number;
  durationEntries: number;
}

export interface WorkMoodEnergyCrossRead {
  workAndMoodEntries: number;
  workWithoutMoodEntries: number;
  moodWithoutWorkEntries: number;
  moods: Array<{ label: string; entries: number; days: number }>;
  workAndEnergyEntries: number;
  energyWithoutWorkEntries: number;
  energyLabels: Array<{ label: string; entries: number }>;
  energyRatings: WorkMinutesSummary;
  kindAndMoodEntries: number;
  kindMoodMatrix: Array<{
    kind: string;
    mood: string;
    entries: number;
    days: number;
  }>;
}

export interface WorkBreadth {
  /** Kind mentions across marked entries. */
  mentions: number;
  distinctKinds: number;
  /** 1 / sum of squared mention shares; descriptive only. */
  breadthEquivalentKinds: number;
  multiDayKinds: number;
  topKind: { kind: string; shareOfMentions: number } | null;
}

export interface WorkDepth {
  totalEntries: number;
  privateExcluded: number;
  invalidEntries: number;
  readableEntries: number;
  markedEntries: number;
  unmarkedEntries: number;
  explicitOffEntries: number;
  futureEntries: number;
  markedShare: number;
  markedDays: number;
  invalidMarks: number;
  truncatedMarks: number;
  label: string;
  disclaimer: string;
  kindEntries: number;
  descriptorEntries: number;
  markerEntries: number;
  projectEntries: number;
  durationEntries: number;
  startEntries: number;
  endEntries: number;
  bothTimingEntries: number;
  distinctKinds: number;
  distinctDescriptors: number;
  distinctMarkers: number;
  distinctProjects: number;
  kinds: WorkLabelTrace[];
  kindsOmitted: number;
  descriptors: WorkLabelTrace[];
  descriptorsOmitted: number;
  markers: WorkLabelTrace[];
  markersOmitted: number;
  projects: WorkLabelTrace[];
  projectsOmitted: number;
  breadth: WorkBreadth;
  duration: WorkDurationSummary;
  start: WorkClockSummary;
  end: WorkClockSummary;
  timingCrossRead: WorkTimingCrossRead;
  sequence: WorkKindSequence;
  declaredDays: WorkDeclaredDays;
  returnAfterQuietDays: number;
  returnCount: number;
  returns: WorkKindReturn[];
  months: WorkMonthRow[];
  monthsOmitted: number;
  years: WorkYearRow[];
  windowDays: number;
  recentWindow: WorkWindowRow;
  priorWindow: WorkWindowRow;
  moodEnergyCrossRead: WorkMoodEnergyCrossRead;
  observations: string[];
  profiles: WorkEntryProfile[];
  profilesOmitted: number;
}

export interface WorkDepthOptions {
  today?: string;
  timeZone?: string;
  maxProfiles?: number;
  maxLabels?: number;
  windowDays?: number;
  returnAfterQuietDays?: number;
}

function clampInt(
  value: number | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

function medianOf(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : round2((sorted[mid - 1] + sorted[mid]) / 2);
}

function summarizeValues(values: readonly number[]): WorkMinutesSummary {
  if (values.length === 0) {
    return { entries: 0, min: null, max: null, mean: null, median: null };
  }
  const sum = values.reduce((total, value) => total + value, 0);
  return {
    entries: values.length,
    min: Math.min(...values),
    max: Math.max(...values),
    mean: round2(sum / values.length),
    median: medianOf(values),
  };
}

interface TraceAccumulator {
  entries: number;
  days: Set<string>;
  months: Set<string>;
  years: Set<number>;
  firstDay: string;
  lastDay: string;
}

function traceLabels(
  profiles: readonly WorkEntryProfile[],
  pick: (profile: WorkEntryProfile) => readonly string[],
  markedEntries: number,
  maxLabels: number,
): { rows: WorkLabelTrace[]; omitted: number; distinct: number } {
  const byLabel = new Map<string, TraceAccumulator>();
  for (const profile of profiles) {
    for (const label of pick(profile)) {
      let acc = byLabel.get(label);
      if (!acc) {
        acc = {
          entries: 0,
          days: new Set(),
          months: new Set(),
          years: new Set(),
          firstDay: profile.dateKey,
          lastDay: profile.dateKey,
        };
        byLabel.set(label, acc);
      }
      acc.entries++;
      acc.days.add(profile.dateKey);
      acc.months.add(profile.monthKey);
      acc.years.add(profile.year);
      if (profile.dateKey < acc.firstDay) acc.firstDay = profile.dateKey;
      if (profile.dateKey > acc.lastDay) acc.lastDay = profile.dateKey;
    }
  }
  const rows: WorkLabelTrace[] = [...byLabel.entries()]
    .map(([label, acc]) => ({
      label,
      entries: acc.entries,
      days: acc.days.size,
      months: acc.months.size,
      years: acc.years.size,
      share: markedEntries > 0 ? round4(acc.entries / markedEntries) : 0,
      firstDay: acc.firstDay,
      lastDay: acc.lastDay,
    }))
    .sort(
      (a, b) =>
        b.entries - a.entries ||
        b.days - a.days ||
        a.label.localeCompare(b.label),
    );
  return {
    rows: rows.slice(0, maxLabels),
    omitted: Math.max(0, rows.length - maxLabels),
    distinct: rows.length,
  };
}

function clockSummary(
  profiles: readonly WorkEntryProfile[],
  kind: WorkClockKind,
  extraDeclarations: number,
  maxLabels: number,
): WorkClockSummary {
  const pick = (profile: WorkEntryProfile) =>
    kind === "start" ? profile.start : profile.end;
  const withClock = profiles.filter((profile) => pick(profile) !== null);
  const clockEntries = withClock.filter(
    (profile) => pick(profile)?.minutes !== null,
  );
  const wordCounts = new Map<string, number>();
  const timeCounts = new Map<string, number>();
  for (const profile of withClock) {
    const declared = pick(profile) as DeclaredWorkClockTime;
    if (declared.declaredWord !== null) {
      wordCounts.set(
        declared.declaredWord,
        (wordCounts.get(declared.declaredWord) ?? 0) + 1,
      );
    }
    if (declared.clock !== null) {
      timeCounts.set(declared.clock, (timeCounts.get(declared.clock) ?? 0) + 1);
    }
  }
  const byCount = (a: [string, number], b: [string, number]) =>
    b[1] - a[1] || a[0].localeCompare(b[0]);
  const noun = kind === "start" ? "Start" : "End";
  return {
    entries: withClock.length,
    clockEntries: clockEntries.length,
    wordEntries: withClock.length - clockEntries.length,
    extraDeclarations,
    windows: WORK_CLOCK_WINDOWS.map((window) => {
      const rows = clockEntries.filter(
        (profile) => pick(profile)?.window === window.id,
      );
      return {
        window: window.id,
        label: `${noun} stated ${formatWorkClock(window.fromMinute)}–${formatWorkClock(window.toMinuteExclusive - 1)}`,
        entries: rows.length,
        days: new Set(rows.map((profile) => profile.dateKey)).size,
        share:
          clockEntries.length > 0
            ? round4(rows.length / clockEntries.length)
            : 0,
      };
    }),
    words: [...wordCounts.entries()]
      .sort(byCount)
      .slice(0, maxLabels)
      .map(([label, entries]) => ({ label, entries })),
    topClockTimes: [...timeCounts.entries()]
      .sort(byCount)
      .slice(0, maxLabels)
      .map(([label, entries]) => ({ label, entries })),
  };
}

/**
 * Arrange the writer-declared work marks across entries.
 * Descriptive counting only: sample sizes stated, private entries
 * by existence, exclusions stated in the label, and no duration
 * derived from clock times anywhere in the result.
 */
export function workDepth(
  entries: readonly WorkEntry[],
  options: WorkDepthOptions = {},
): WorkDepth {
  const today =
    options.today && isDateKey(options.today)
      ? options.today
      : todayKey(options.timeZone);
  const maxProfiles = clampInt(
    options.maxProfiles,
    WORK_DEPTH_DEFAULT_MAX_PROFILES,
    0,
    5000,
  );
  const maxLabels = clampInt(
    options.maxLabels,
    WORK_DEPTH_DEFAULT_MAX_LABELS,
    1,
    200,
  );
  const windowDays = clampInt(
    options.windowDays,
    WORK_DEPTH_DEFAULT_WINDOW_DAYS,
    1,
    366,
  );
  const returnAfterQuietDays = clampInt(
    options.returnAfterQuietDays,
    WORK_DEPTH_DEFAULT_RETURN_QUIET_DAYS,
    1,
    3650,
  );

  let privateExcluded = 0;
  let invalidEntries = 0;
  let explicitOffEntries = 0;
  let invalidMarks = 0;
  let truncatedMarks = 0;
  let extraDurations = 0;
  let extraStarts = 0;
  let extraEnds = 0;
  const readable: Array<{
    entry: WorkEntry;
    profile: WorkEntryProfile;
    marks: WorkMarks;
  }> = [];

  for (const entry of entries) {
    if (isPrivateForAnalytics(entry)) {
      privateExcluded++;
      continue;
    }
    const profile = profileWorkEntry(entry, { timeZone: options.timeZone });
    if (!profile) {
      invalidEntries++;
      continue;
    }
    const marks = extractWorkMarks(entry);
    if (marks.source === "explicit-off") explicitOffEntries++;
    invalidMarks += marks.invalidMarks.length;
    truncatedMarks += marks.truncatedMarks;
    extraDurations += marks.extraDurations.length;
    extraStarts += marks.extraStarts.length;
    extraEnds += marks.extraEnds.length;
    readable.push({ entry, profile, marks });
  }
  readable.sort(
    (a, b) =>
      a.profile.dateKey.localeCompare(b.profile.dateKey) ||
      a.entry.createdAt - b.entry.createdAt ||
      a.entry.id.localeCompare(b.entry.id),
  );
  const profiles = readable.map((row) => row.profile);
  const marked = profiles.filter((profile) => profile.isMarked);
  const markedEntries = marked.length;
  const futureEntries = profiles.filter(
    (profile) => profile.dateKey > today,
  ).length;
  const markedDayKeys = [...new Set(marked.map((p) => p.dateKey))].sort();

  const kinds = traceLabels(marked, (p) => p.kinds, markedEntries, maxLabels);
  const descriptors = traceLabels(
    marked,
    (p) => p.descriptors,
    markedEntries,
    maxLabels,
  );
  const markers = traceLabels(
    marked,
    (p) => p.markers,
    markedEntries,
    maxLabels,
  );
  const projects = traceLabels(
    marked,
    (p) => p.projects,
    markedEntries,
    maxLabels,
  );

  // Breadth across kind mentions (all kinds, before label caps).
  const allKinds = traceLabels(
    marked,
    (p) => p.kinds,
    markedEntries,
    Number.MAX_SAFE_INTEGER,
  );
  const mentions = allKinds.rows.reduce((sum, row) => sum + row.entries, 0);
  const breadth: WorkBreadth = {
    mentions,
    distinctKinds: allKinds.distinct,
    breadthEquivalentKinds:
      mentions > 0
        ? round2(
            1 /
              allKinds.rows.reduce(
                (sum, row) => sum + (row.entries / mentions) ** 2,
                0,
              ),
          )
        : 0,
    multiDayKinds: allKinds.rows.filter((row) => row.days > 1).length,
    topKind:
      mentions > 0 && allKinds.rows.length > 0
        ? {
            kind: allKinds.rows[0].label,
            shareOfMentions: round4(allKinds.rows[0].entries / mentions),
          }
        : null,
  };

  // Stated durations, as stated.
  const withDuration = marked.filter((p) => p.duration !== null);
  const bandRows: WorkDurationBandRow[] = WORK_DURATION_BAND_ORDER.map(
    (band) => {
      const rows = withDuration.filter((p) => p.duration?.band === band);
      return {
        band,
        label: WORK_DURATION_BAND_LABELS[band],
        entries: rows.length,
        days: new Set(rows.map((p) => p.dateKey)).size,
        approximateEntries: rows.filter((p) => p.duration?.approximate)
          .length,
        share:
          withDuration.length > 0
            ? round4(rows.length / withDuration.length)
            : 0,
      };
    },
  );
  const specialBand = (
    band: WorkDurationBandRow["band"],
    label: string,
    rows: WorkEntryProfile[],
  ): WorkDurationBandRow => ({
    band,
    label,
    entries: rows.length,
    days: new Set(rows.map((p) => p.dateKey)).size,
    approximateEntries: rows.filter((p) => p.duration?.approximate).length,
    share:
      withDuration.length > 0 ? round4(rows.length / withDuration.length) : 0,
  });
  bandRows.push(
    specialBand(
      "spanning-bands",
      "Stated range spanning bands",
      withDuration.filter(
        (p) =>
          p.duration?.band === null &&
          (p.duration?.spannedBands.length ?? 0) > 0,
      ),
    ),
    specialBand(
      "unit-undeclared",
      "Stated figure, no unit stated",
      withDuration.filter(
        (p) =>
          p.duration?.figure !== null && p.duration?.figure !== undefined,
      ),
    ),
    specialBand(
      "stated-word",
      "Stated as the writer's word",
      withDuration.filter((p) => p.duration?.declaredWord !== null),
    ),
  );
  const duration: WorkDurationSummary = {
    entries: withDuration.length,
    figureEntries: withDuration.filter((p) => p.duration?.minutes !== null)
      .length,
    rangeEntries: withDuration.filter(
      (p) =>
        p.duration?.minutes === null && p.duration?.lowMinutes !== null,
    ).length,
    wordEntries: withDuration.filter(
      (p) => p.duration?.declaredWord !== null,
    ).length,
    unitUndeclaredEntries: withDuration.filter(
      (p) => p.duration?.figure !== null && p.duration?.figure !== undefined,
    ).length,
    approximateEntries: withDuration.filter((p) => p.duration?.approximate)
      .length,
    extraDeclarations: extraDurations,
    minutes: summarizeValues(
      withDuration
        .map((p) => p.duration?.minutes)
        .filter((value): value is number => value !== null && value !== undefined),
    ),
    bands: bandRows,
  };

  const start = clockSummary(marked, "start", extraStarts, maxLabels);
  const end = clockSummary(marked, "end", extraEnds, maxLabels);
  const bothClock = marked.filter(
    (p) => p.start?.window != null && p.end?.window != null,
  );
  const matrixAcc = new Map<
    string,
    { startWindow: WorkClockWindow; endWindow: WorkClockWindow; entries: number; days: Set<string> }
  >();
  for (const profile of bothClock) {
    const startWindow = profile.start?.window as WorkClockWindow;
    const endWindow = profile.end?.window as WorkClockWindow;
    const key = `${startWindow}|${endWindow}`;
    let acc = matrixAcc.get(key);
    if (!acc) {
      acc = { startWindow, endWindow, entries: 0, days: new Set() };
      matrixAcc.set(key, acc);
    }
    acc.entries++;
    acc.days.add(profile.dateKey);
  }
  const timingCrossRead: WorkTimingCrossRead = {
    bothClockEntries: bothClock.length,
    startOnlyClockEntries: marked.filter(
      (p) => p.start?.window != null && p.end?.window == null,
    ).length,
    endOnlyClockEntries: marked.filter(
      (p) => p.start?.window == null && p.end?.window != null,
    ).length,
    neitherClockEntries: marked.filter(
      (p) => p.start?.window == null && p.end?.window == null,
    ).length,
    matrix: [...matrixAcc.values()]
      .map((acc) => ({
        startWindow: acc.startWindow,
        endWindow: acc.endWindow,
        entries: acc.entries,
        days: acc.days.size,
      }))
      .sort(
        (a, b) =>
          b.entries - a.entries ||
          a.startWindow.localeCompare(b.startWindow) ||
          a.endWindow.localeCompare(b.endWindow),
      )
      .slice(0, MAX_MATRIX_ROWS),
  };

  // Order of primary kind marks.
  const kindSequence = marked
    .filter((p) => p.kinds.length > 0)
    .map((p) => p.kinds[0]);
  let stays = 0;
  let changes = 0;
  let returnsAfterElsewhere = 0;
  const seenKinds = new Set<string>();
  const routeAcc = new Map<string, { from: string; to: string; entries: number }>();
  for (let i = 0; i < kindSequence.length; i++) {
    const kind = kindSequence[i];
    if (i > 0) {
      const previous = kindSequence[i - 1];
      if (kind === previous) stays++;
      else {
        changes++;
        if (seenKinds.has(kind)) returnsAfterElsewhere++;
        const key = `${previous}|${kind}`;
        let acc = routeAcc.get(key);
        if (!acc) {
          acc = { from: previous, to: kind, entries: 0 };
          routeAcc.set(key, acc);
        }
        acc.entries++;
      }
    }
    seenKinds.add(kind);
  }
  let currentRun: WorkKindSequence["currentRun"] = null;
  if (kindSequence.length > 0) {
    const last = kindSequence[kindSequence.length - 1];
    let count = 0;
    for (let i = kindSequence.length - 1; i >= 0; i--) {
      if (kindSequence[i] !== last) break;
      count++;
    }
    currentRun = { kind: last, entries: count };
  }
  const sequence: WorkKindSequence = {
    sequenceEntries: kindSequence.length,
    steps: Math.max(0, kindSequence.length - 1),
    stays,
    changes,
    returnsAfterElsewhere,
    distinctKinds: new Set(kindSequence).size,
    currentRun,
    routes: [...routeAcc.values()]
      .sort(
        (a, b) =>
          b.entries - a.entries ||
          a.from.localeCompare(b.from) ||
          a.to.localeCompare(b.to),
      )
      .slice(0, MAX_ROUTE_ROWS),
  };

  // Declared days: runs and quiet gaps between marked days.
  const gapDays: number[] = [];
  let longestRun: WorkDeclaredDays["longestRun"] = null;
  let longestQuiet: WorkDeclaredDays["longestQuiet"] = null;
  if (markedDayKeys.length > 0) {
    let runStart = markedDayKeys[0];
    let runLength = 1;
    longestRun = {
      firstDay: runStart,
      lastDay: runStart,
      days: 1,
    };
    for (let i = 1; i < markedDayKeys.length; i++) {
      const gap = daysBetween(markedDayKeys[i - 1], markedDayKeys[i]);
      gapDays.push(gap);
      const quietDays = gap - 1;
      if (
        quietDays > 0 &&
        (longestQuiet === null || quietDays > longestQuiet.quietDays)
      ) {
        longestQuiet = {
          afterDay: markedDayKeys[i - 1],
          beforeDay: markedDayKeys[i],
          quietDays,
        };
      }
      if (gap === 1) {
        runLength++;
      } else {
        runStart = markedDayKeys[i];
        runLength = 1;
      }
      if (runLength > longestRun.days) {
        longestRun = {
          firstDay: runStart,
          lastDay: markedDayKeys[i],
          days: runLength,
        };
      }
    }
  }
  const declaredDays: WorkDeclaredDays = {
    days: markedDayKeys.length,
    firstDay: markedDayKeys[0] ?? null,
    lastDay: markedDayKeys[markedDayKeys.length - 1] ?? null,
    longestRun,
    gaps: gapDays.length,
    nextDay: gapDays.filter((gap) => gap === 1).length,
    quiet1To6: gapDays.filter((gap) => gap >= 2 && gap <= 7).length,
    quiet7To29: gapDays.filter((gap) => gap >= 8 && gap <= 30).length,
    quiet30Plus: gapDays.filter((gap) => gap >= 31).length,
    medianGapDays: medianOf(gapDays),
    meanGapDays:
      gapDays.length > 0
        ? round2(gapDays.reduce((sum, gap) => sum + gap, 0) / gapDays.length)
        : null,
    longestQuiet,
  };

  // Returns to a kind after a quiet stretch.
  const kindDays = new Map<string, string[]>();
  for (const profile of marked) {
    for (const kind of profile.kinds) {
      const days = kindDays.get(kind) ?? [];
      if (!days.includes(profile.dateKey)) days.push(profile.dateKey);
      kindDays.set(kind, days);
    }
  }
  const allReturns: WorkKindReturn[] = [];
  for (const [kind, days] of kindDays) {
    const sorted = [...days].sort();
    for (let i = 1; i < sorted.length; i++) {
      const quietDays = daysBetween(sorted[i - 1], sorted[i]) - 1;
      if (quietDays >= returnAfterQuietDays) {
        allReturns.push({
          kind,
          previousDay: sorted[i - 1],
          returnedOn: sorted[i],
          quietDays,
        });
      }
    }
  }
  allReturns.sort(
    (a, b) =>
      a.returnedOn.localeCompare(b.returnedOn) ||
      a.kind.localeCompare(b.kind),
  );

  // Months and years.
  const monthAcc = new Map<string, WorkEntryProfile[]>();
  for (const profile of marked) {
    const rows = monthAcc.get(profile.monthKey) ?? [];
    rows.push(profile);
    monthAcc.set(profile.monthKey, rows);
  }
  const seenKindsByMonth = new Set<string>();
  const allMonths: WorkMonthRow[] = [...monthAcc.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, rows]) => {
      const newKinds: string[] = [];
      for (const profile of rows) {
        for (const kind of profile.kinds) {
          if (!seenKindsByMonth.has(kind)) {
            seenKindsByMonth.add(kind);
            newKinds.push(kind);
          }
        }
      }
      return {
        monthKey,
        markedEntries: rows.length,
        markedDays: new Set(rows.map((p) => p.dateKey)).size,
        kindEntries: rows.filter((p) => p.kinds.length > 0).length,
        durationEntries: rows.filter((p) => p.duration !== null).length,
        startEntries: rows.filter((p) => p.start !== null).length,
        endEntries: rows.filter((p) => p.end !== null).length,
        newKinds,
      };
    });
  const yearAcc = new Map<number, WorkEntryProfile[]>();
  for (const profile of marked) {
    const rows = yearAcc.get(profile.year) ?? [];
    rows.push(profile);
    yearAcc.set(profile.year, rows);
  }
  const years: WorkYearRow[] = [...yearAcc.entries()]
    .sort(([a], [b]) => a - b)
    .map(([year, rows]) => ({
      year,
      markedEntries: rows.length,
      markedDays: new Set(rows.map((p) => p.dateKey)).size,
      kindEntries: rows.filter((p) => p.kinds.length > 0).length,
      durationEntries: rows.filter((p) => p.duration !== null).length,
    }));

  const windowRow = (startDay: string, endDay: string): WorkWindowRow => {
    const rows = marked.filter(
      (p) => p.dateKey >= startDay && p.dateKey <= endDay,
    );
    return {
      startDay,
      endDay,
      markedEntries: rows.length,
      markedDays: new Set(rows.map((p) => p.dateKey)).size,
      kindEntries: rows.filter((p) => p.kinds.length > 0).length,
      durationEntries: rows.filter((p) => p.duration !== null).length,
    };
  };
  const recentStart = addDays(today, -(windowDays - 1));
  const priorEnd = addDays(recentStart, -1);
  const priorStart = addDays(priorEnd, -(windowDays - 1));

  // Mood / energy co-occurrence: both sides declared, counts only.
  const moodTraces = traceLabels(
    marked,
    (p) => p.moods,
    markedEntries,
    maxLabels,
  );
  const energyLabelCounts = new Map<string, number>();
  for (const profile of marked) {
    if (profile.energyLabel !== null) {
      energyLabelCounts.set(
        profile.energyLabel,
        (energyLabelCounts.get(profile.energyLabel) ?? 0) + 1,
      );
    }
  }
  const kindMoodAcc = new Map<
    string,
    { kind: string; mood: string; entries: number; days: Set<string> }
  >();
  for (const profile of marked) {
    for (const kind of profile.kinds) {
      for (const mood of profile.moods) {
        const key = `${kind}|${mood}`;
        let acc = kindMoodAcc.get(key);
        if (!acc) {
          acc = { kind, mood, entries: 0, days: new Set() };
          kindMoodAcc.set(key, acc);
        }
        acc.entries++;
        acc.days.add(profile.dateKey);
      }
    }
  }
  const moodEnergyCrossRead: WorkMoodEnergyCrossRead = {
    workAndMoodEntries: marked.filter((p) => p.moods.length > 0).length,
    workWithoutMoodEntries: marked.filter((p) => p.moods.length === 0).length,
    moodWithoutWorkEntries: profiles.filter(
      (p) => !p.isMarked && p.moods.length > 0,
    ).length,
    moods: moodTraces.rows.map((row) => ({
      label: row.label,
      entries: row.entries,
      days: row.days,
    })),
    workAndEnergyEntries: marked.filter(
      (p) => p.energyLabel !== null || p.energyRating !== null,
    ).length,
    energyWithoutWorkEntries: profiles.filter(
      (p) =>
        !p.isMarked && (p.energyLabel !== null || p.energyRating !== null),
    ).length,
    energyLabels: [...energyLabelCounts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, maxLabels)
      .map(([label, entries]) => ({ label, entries })),
    energyRatings: summarizeValues(
      marked
        .map((p) => p.energyRating)
        .filter((value): value is number => value !== null),
    ),
    kindAndMoodEntries: marked.filter(
      (p) => p.kinds.length > 0 && p.moods.length > 0,
    ).length,
    kindMoodMatrix: [...kindMoodAcc.values()]
      .map((acc) => ({
        kind: acc.kind,
        mood: acc.mood,
        entries: acc.entries,
        days: acc.days.size,
      }))
      .sort(
        (a, b) =>
          b.entries - a.entries ||
          a.kind.localeCompare(b.kind) ||
          a.mood.localeCompare(b.mood),
      )
      .slice(0, MAX_MATRIX_ROWS),
  };

  const observations: string[] = [];
  if (markedEntries >= WORK_DEPTH_MIN_OBSERVATION_SAMPLE) {
    if (duration.entries >= WORK_DEPTH_MIN_OBSERVATION_SAMPLE) {
      const topBand = [...bandRows]
        .filter((row) =>
          (WORK_DURATION_BAND_ORDER as readonly string[]).includes(row.band),
        )
        .sort((a, b) => b.entries - a.entries)[0];
      if (topBand && topBand.entries > 0) {
        observations.push(
          `${topBand.entries} of ${duration.entries} declared durations ` +
            `were stated in the band "${topBand.label.toLowerCase()}".`,
        );
      }
    }
    if (breadth.topKind && mentions >= WORK_DEPTH_MIN_OBSERVATION_SAMPLE) {
      observations.push(
        `The kind word "${breadth.topKind.kind}" appears on ` +
          `${allKinds.rows[0].entries} of ${markedEntries} marked entries.`,
      );
    }
    if (declaredDays.days >= WORK_DEPTH_MIN_OBSERVATION_SAMPLE) {
      observations.push(
        `Work marks appear on ${declaredDays.days} declared days, from ` +
          `${declaredDays.firstDay} to ${declaredDays.lastDay}; quiet ` +
          `stretches between marked days are counted, not subtracted.`,
      );
    }
    if (
      moodEnergyCrossRead.workAndMoodEntries >=
      WORK_DEPTH_MIN_OBSERVATION_SAMPLE
    ) {
      observations.push(
        `${moodEnergyCrossRead.workAndMoodEntries} of ${markedEntries} ` +
          `marked entries also carry a declared mood word; that is ` +
          `co-occurrence of two writer marks, stated with its sample size.`,
      );
    }
    if (allReturns.length > 0) {
      observations.push(
        `${allReturns.length} return${allReturns.length === 1 ? "" : "s"} ` +
          `to a kind after ${returnAfterQuietDays} or more quiet days ` +
          `${allReturns.length === 1 ? "is" : "are"} counted as ` +
          `${allReturns.length === 1 ? "a return" : "returns"}.`,
      );
    }
    if (timingCrossRead.bothClockEntries >= WORK_DEPTH_MIN_OBSERVATION_SAMPLE) {
      observations.push(
        `${timingCrossRead.bothClockEntries} of ${markedEntries} marked ` +
          `entries state both a start and an end clock time; the two ` +
          `stated times are counted in their windows, with no duration ` +
          `calculated from them.`,
      );
    }
  }

  const shownProfiles =
    maxProfiles === 0 ? [] : profiles.slice(-maxProfiles);
  const labelParts: string[] = [];
  if (profiles.length === 0) {
    labelParts.push("No readable entries yet.");
  } else if (markedEntries === 0) {
    labelParts.push(
      `${profiles.length} readable entr${profiles.length === 1 ? "y" : "ies"}, ` +
        `none with a work mark yet.`,
    );
  } else {
    labelParts.push(
      `${markedEntries} of ${profiles.length} readable entries carry a ` +
        `work mark, across ${markedDayKeys.length} declared day` +
        `${markedDayKeys.length === 1 ? "" : "s"}.`,
    );
  }
  if (privateExcluded > 0) {
    labelParts.push(
      `${privateExcluded} private entr${privateExcluded === 1 ? "y is" : "ies are"} ` +
        `counted by existence only; their marks are not read.`,
    );
  }
  if (invalidEntries > 0) {
    labelParts.push(
      `${invalidEntries} entr${invalidEntries === 1 ? "y" : "ies"} with an ` +
        `unusable date ${invalidEntries === 1 ? "is" : "are"} not counted ` +
        `in the patterns.`,
    );
  }
  if (futureEntries > 0) {
    labelParts.push(
      `${futureEntries} readable entr${futureEntries === 1 ? "y is" : "ies are"} ` +
        `dated after today (${today}) and counted as declared.`,
    );
  }
  if (explicitOffEntries > 0) {
    labelParts.push(
      `${explicitOffEntries} entr${explicitOffEntries === 1 ? "y has" : "ies have"} ` +
        `work marks turned off by the writer.`,
    );
  }

  return {
    totalEntries: entries.length,
    privateExcluded,
    invalidEntries,
    readableEntries: profiles.length,
    markedEntries,
    unmarkedEntries: profiles.length - markedEntries,
    explicitOffEntries,
    futureEntries,
    markedShare:
      profiles.length > 0 ? round4(markedEntries / profiles.length) : 0,
    markedDays: markedDayKeys.length,
    invalidMarks,
    truncatedMarks,
    label: labelParts.join(" "),
    disclaimer: WORK_DEPTH_DISCLAIMER,
    kindEntries: marked.filter((p) => p.kinds.length > 0).length,
    descriptorEntries: marked.filter((p) => p.descriptors.length > 0).length,
    markerEntries: marked.filter((p) => p.markers.length > 0).length,
    projectEntries: marked.filter((p) => p.projects.length > 0).length,
    durationEntries: duration.entries,
    startEntries: start.entries,
    endEntries: end.entries,
    bothTimingEntries: marked.filter((p) => p.start !== null && p.end !== null)
      .length,
    distinctKinds: kinds.distinct,
    distinctDescriptors: descriptors.distinct,
    distinctMarkers: markers.distinct,
    distinctProjects: projects.distinct,
    kinds: kinds.rows,
    kindsOmitted: kinds.omitted,
    descriptors: descriptors.rows,
    descriptorsOmitted: descriptors.omitted,
    markers: markers.rows,
    markersOmitted: markers.omitted,
    projects: projects.rows,
    projectsOmitted: projects.omitted,
    breadth,
    duration,
    start,
    end,
    timingCrossRead,
    sequence,
    declaredDays,
    returnAfterQuietDays,
    returnCount: allReturns.length,
    returns: allReturns.slice(0, MAX_RETURN_ROWS),
    months: allMonths.slice(-MAX_MONTH_ROWS),
    monthsOmitted: Math.max(0, allMonths.length - MAX_MONTH_ROWS),
    years,
    windowDays,
    recentWindow: windowRow(recentStart, today),
    priorWindow: windowRow(priorStart, priorEnd),
    moodEnergyCrossRead,
    observations: observations.slice(0, 6),
    profiles: shownProfiles,
    profilesOmitted: profiles.length - shownProfiles.length,
  };
}

// ---------------------------------------------------------------------------
// chart + text rendering of the stated-duration bands
// ---------------------------------------------------------------------------

export interface WorkDepthChartBar {
  band: WorkDurationBand;
  label: string;
  entries: number;
  /** Bar width as a share of the widest bar, 0–1. */
  width: number;
}

export interface WorkDepthChart {
  bars: WorkDepthChartBar[];
  maxEntries: number;
  durationEntries: number;
}

/** Stated-duration band bars, nonzero bands only, in band order. */
export function workDepthChart(depth: WorkDepth): WorkDepthChart {
  const rows = depth.duration.bands.filter(
    (row): row is WorkDurationBandRow & { band: WorkDurationBand } =>
      (WORK_DURATION_BAND_ORDER as readonly string[]).includes(row.band) &&
      row.entries > 0,
  );
  const maxEntries = rows.reduce((max, row) => Math.max(max, row.entries), 0);
  return {
    bars: rows.map((row) => ({
      band: row.band,
      label: row.label,
      entries: row.entries,
      width: maxEntries > 0 ? round4(row.entries / maxEntries) : 0,
    })),
    maxEntries,
    durationEntries: depth.duration.entries,
  };
}

/** Plain-text rendering: label, stated bands, kinds, disclaimer. */
export function workDepthText(depth: WorkDepth): string {
  const lines: string[] = [depth.label];
  const chart = workDepthChart(depth);
  if (chart.bars.length > 0) {
    lines.push(
      `Declared durations by stated band (${depth.duration.entries} ` +
        `declared duration${depth.duration.entries === 1 ? "" : "s"}):`,
    );
    for (const bar of chart.bars) {
      lines.push(`- ${bar.band} ${bar.entries}`);
    }
  }
  if (depth.kinds.length > 0) {
    lines.push("Kind words as declared:");
    for (const row of depth.kinds) {
      lines.push(`- ${row.label} ${row.entries}`);
    }
  }
  if (depth.bothTimingEntries > 0) {
    lines.push(
      `${depth.bothTimingEntries} marked entr` +
        `${depth.bothTimingEntries === 1 ? "y states" : "ies state"} both ` +
        `a start and an end time; no duration is calculated from them.`,
    );
  }
  lines.push(depth.disclaimer);
  return lines.join("\n");
}
