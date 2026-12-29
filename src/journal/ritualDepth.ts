/*
 * VersoPad ritual depth (wave 21, lane 4) — pure functions, no I/O.
 *
 * Descriptive patterns in the writing rituals the writer marked in
 * their journal over time: which rituals they named, the phases and
 * ordered steps they recorded, the anchor (when in the day or week
 * the ritual belongs), place, and cue they attached to it, the
 * minutes they wrote down, and how those marks sit across days,
 * weekdays, hours, and months.
 *
 * This is the sequence-and-setting companion to habitDepth, not a
 * second copy of it: habitDepth counts cumulative writing days and
 * named practices; this module only describes entries the writer
 * marked as ritual entries, and within them the shape of the ritual
 * as the writer recorded it — its name, its phases in order, its
 * steps in order, where and when it is anchored. It creates no
 * ritual, prescribes no steps, and sets no schedule.
 *
 * Descriptive only, by design:
 * - An entry is a ritual entry here ONLY when the writer marked it:
 *   a `ritual` / `ritualName` / `ritualPhase` / `ritualAnchor` /
 *   `ritualPlace` / `ritualCue` / `ritualSteps` / `ritualMinutes`
 *   field, a bare `ritual` tag, or a namespaced `ritual:` /
 *   `ritual-phase:` / `ritual-anchor:` / `ritual-place:` /
 *   `ritual-cue:` / `ritual-step:` / `ritual-minutes:` tag. Titles
 *   and body text are never scanned to decide this — an entry full
 *   of ceremony but no mark reads as unmarked, and an explicit
 *   `ritual: false` field overrides every other mark. Names,
 *   places, cues, and steps are the writer's own words, normalized
 *   only for case and spacing; they are never inferred, merged, or
 *   reworded, so "tea" and "making tea" stay two steps until the
 *   writer says otherwise. Step order is kept exactly as recorded,
 *   including a step the writer recorded twice.
 * - Phase and anchor words are folded through small alias tables
 *   ("begin" reads as the opening phase, "dawn" as a morning
 *   anchor); a word outside the table is kept as the writer's own
 *   custom phase or anchor, never guessed at and never dropped.
 * - Nothing here judges a ritual. There is no score, no ranking of
 *   rituals, places, or cues, no notion of a ritual done well or
 *   badly, and no claim about what any ritual does for the writer.
 *   A recorded opening phase and a recorded closing phase are
 *   counted as marks the writer made; their absence is counted the
 *   same way, plainly. Minutes are read only as the writer recorded
 *   them — duration is never derived from timestamps, because an
 *   entry left open is not a long ritual.
 * - No schedule and nothing to keep up: ritual days add up and stay
 *   counted, quiet stretches subtract nothing, and a ritual named
 *   again after a long gap is counted as a return to it. The hour
 *   an entry was actually written is reported beside the anchor the
 *   writer declared, as two facts; neither is treated as the
 *   correct one.
 * - Private means private, as in the other depth modules: a private
 *   or locked entry contributes an existence count only. Its marks,
 *   tags, names, steps, and text are never read, so it cannot be
 *   counted as a ritual entry here; every exclusion is counted and
 *   stated in the returned label, never silent.
 * - Sample sizes are stated everywhere, and observations are gated
 *   so a handful of entries is described as a handful of entries,
 *   not dressed up as a pattern. Mood words counted alongside
 *   ritual entries are writer tags on the same entries —
 *   co-occurrence counts with sample sizes, never a cause or an
 *   effect.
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

export const RITUAL_DEPTH_DISCLAIMER =
  "These patterns only count entries you marked as ritual entries — which " +
  "rituals you named, the phases and steps you recorded and in what order, " +
  "the anchors, places, and cues you attached, and the minutes you wrote " +
  "down. They do not judge a ritual or say what any ritual does.";

/** Default safety cap on shown per-entry profiles; most recent kept. */
export const RITUAL_DEPTH_DEFAULT_MAX_PROFILES = 200;
/** Default safety cap on shown named rituals; most-named kept. */
export const RITUAL_DEPTH_DEFAULT_MAX_NAMES = 24;
/** Default safety cap on shown places / cues / steps / labels. */
export const RITUAL_DEPTH_DEFAULT_MAX_LABELS = 24;
/** Quiet days before a ritual's re-naming counts as a return. */
export const RITUAL_DEPTH_DEFAULT_RETURN_QUIET_DAYS = 30;

/** Safety cap on generated monthly periods (~30 years). */
const MAX_PERIODS = 366;
/** Name co-occurrence pairs shown at most. */
const MAX_NAME_PAIRS = 12;
/** Adjacent step pairs shown at most. */
const MAX_STEP_PAIRS = 24;
/** Repeated exact step sequences shown at most. */
const MAX_REPEATED_SEQUENCES = 12;
/** Marks of one kind read from a single entry at most. */
const MAX_NAMES_PER_ENTRY = 8;
const MAX_PLACES_PER_ENTRY = 8;
const MAX_CUES_PER_ENTRY = 8;
const MAX_PHASES_PER_ENTRY = 16;
const MAX_STEPS_PER_ENTRY = 50;
/** Longest writer label kept (steps can be short phrases). */
const MAX_RITUAL_LABEL_LENGTH = 60;

// ---------------------------------------------------------------------------
// writer-applied phase + anchor vocabularies (aliases folded, never inferred)
// ---------------------------------------------------------------------------

/**
 * Canonical ritual phases, in the order a ritual is usually recorded:
 * opening, settling, writing, pausing, reviewing, closing. The
 * writer's own word is folded through the alias table below ("begin"
 * and "arriving" both read as opening); a word outside the table is
 * kept as a custom phase rather than guessed at, so the vocabulary
 * stays the writer's. The order here is only a display order — a
 * ritual recorded in any other order is reported as recorded.
 */
export type RitualPhase =
  | "opening"
  | "settling"
  | "writing"
  | "pausing"
  | "reviewing"
  | "closing";

export const RITUAL_PHASES: readonly RitualPhase[] = Object.freeze([
  "opening",
  "settling",
  "writing",
  "pausing",
  "reviewing",
  "closing",
]);

export const RITUAL_PHASE_LABELS: Readonly<Record<RitualPhase, string>> =
  Object.freeze({
    opening: "Opening",
    settling: "Settling",
    writing: "Writing",
    pausing: "Pausing",
    reviewing: "Reviewing",
    closing: "Closing",
  });

const RITUAL_PHASE_ALIASES: Readonly<Record<string, RitualPhase>> =
  Object.freeze({
    opening: "opening",
    open: "opening",
    begin: "opening",
    beginning: "opening",
    start: "opening",
    starting: "opening",
    arriving: "opening",
    arrival: "opening",
    settling: "settling",
    settle: "settling",
    grounding: "settling",
    centering: "settling",
    centring: "settling",
    breathing: "settling",
    writing: "writing",
    write: "writing",
    drafting: "writing",
    journaling: "writing",
    journalling: "writing",
    pausing: "pausing",
    pause: "pausing",
    rest: "pausing",
    resting: "pausing",
    break: "pausing",
    reviewing: "reviewing",
    review: "reviewing",
    reflecting: "reviewing",
    reflection: "reviewing",
    rereading: "reviewing",
    "re-reading": "reviewing",
    closing: "closing",
    close: "closing",
    ending: "closing",
    end: "closing",
    finish: "closing",
    finishing: "closing",
    sealing: "closing",
    farewell: "closing",
  });

/** Fold a writer phase word to its canonical phase, or null. */
export function normalizeRitualPhase(raw: unknown): RitualPhase | null {
  const label = normalizeRitualLabel(raw);
  return label ? (RITUAL_PHASE_ALIASES[label] ?? null) : null;
}

/**
 * Canonical anchors: when in the day, week, or year the writer said
 * the ritual belongs. An anchor is a declaration, not a schedule —
 * it is reported beside the hour entries were actually written, and
 * the two are never reconciled into a verdict. A word outside the
 * alias table is kept as a custom anchor.
 */
export type RitualAnchor =
  | "waking"
  | "morning"
  | "midday"
  | "afternoon"
  | "evening"
  | "night"
  | "before-sleep"
  | "weekly"
  | "seasonal"
  | "occasional";

export const RITUAL_ANCHORS: readonly RitualAnchor[] = Object.freeze([
  "waking",
  "morning",
  "midday",
  "afternoon",
  "evening",
  "night",
  "before-sleep",
  "weekly",
  "seasonal",
  "occasional",
]);

export const RITUAL_ANCHOR_LABELS: Readonly<Record<RitualAnchor, string>> =
  Object.freeze({
    waking: "Waking",
    morning: "Morning",
    midday: "Midday",
    afternoon: "Afternoon",
    evening: "Evening",
    night: "Night",
    "before-sleep": "Before sleep",
    weekly: "Weekly",
    seasonal: "Seasonal",
    occasional: "Occasional",
  });

const RITUAL_ANCHOR_ALIASES: Readonly<Record<string, RitualAnchor>> =
  Object.freeze({
    waking: "waking",
    wake: "waking",
    "on-waking": "waking",
    "first-thing": "waking",
    morning: "morning",
    dawn: "morning",
    sunrise: "morning",
    breakfast: "morning",
    midday: "midday",
    noon: "midday",
    lunch: "midday",
    afternoon: "afternoon",
    evening: "evening",
    dusk: "evening",
    sunset: "evening",
    dinner: "evening",
    supper: "evening",
    night: "night",
    nighttime: "night",
    "before-sleep": "before-sleep",
    bedtime: "before-sleep",
    "before-bed": "before-sleep",
    "lights-out": "before-sleep",
    weekly: "weekly",
    "once-a-week": "weekly",
    seasonal: "seasonal",
    "once-a-season": "seasonal",
    occasional: "occasional",
    sometimes: "occasional",
    "now-and-then": "occasional",
  });

/** Fold a writer anchor word to its canonical anchor, or null. */
export function normalizeRitualAnchor(raw: unknown): RitualAnchor | null {
  const label = normalizeRitualLabel(raw);
  return label ? (RITUAL_ANCHOR_ALIASES[label] ?? null) : null;
}

/**
 * Normalize a writer's ritual label (a name, place, cue, or step):
 * lowercase, spaces and underscores become hyphens, other punctuation
 * is dropped. Returns null for empty, over-long, or punctuation-only
 * input. The words themselves are never judged, merged, or reworded.
 */
export function normalizeRitualLabel(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const label = raw
    .trim()
    .replace(/^#+/, "")
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{N}-]/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (!label || label.length > MAX_RITUAL_LABEL_LENGTH) return null;
  return label;
}

/**
 * Parse writer-recorded ritual minutes: a number, or a numeric string
 * with an optional "m" / "min" / "mins" / "minute(s)" suffix, above 0
 * and at most a day (1440), rounded to a whole minute. Anything else
 * is null — minutes are never derived from timestamps here.
 */
export function normalizeRitualMinutes(raw: unknown): number | null {
  let value: number;
  if (typeof raw === "number") {
    value = raw;
  } else if (
    typeof raw === "string" &&
    /^\d+(?:\.\d+)?\s*(?:m|min|mins|minute|minutes)?$/i.test(raw.trim())
  ) {
    value = Number(raw.trim().replace(/\s*(?:m|min|mins|minute|minutes)$/i, ""));
  } else {
    return null;
  }
  if (!Number.isFinite(value) || value <= 0 || value > 1440) return null;
  return Math.max(1, Math.round(value));
}

// ---------------------------------------------------------------------------
// local hour bands + weekdays (when entries were actually written)
// ---------------------------------------------------------------------------

export type RitualHourBand =
  | "overnight"
  | "early-morning"
  | "morning"
  | "midday"
  | "afternoon"
  | "evening"
  | "late-evening";

export const RITUAL_HOUR_BANDS: ReadonlyArray<{
  id: RitualHourBand;
  label: string;
  fromHour: number;
  toHour: number;
}> = Object.freeze([
  { id: "overnight", label: "Overnight (12–4am)", fromHour: 0, toHour: 4 },
  { id: "early-morning", label: "Early morning (5–7am)", fromHour: 5, toHour: 7 },
  { id: "morning", label: "Morning (8–11am)", fromHour: 8, toHour: 11 },
  { id: "midday", label: "Midday (12–1pm)", fromHour: 12, toHour: 13 },
  { id: "afternoon", label: "Afternoon (2–5pm)", fromHour: 14, toHour: 17 },
  { id: "evening", label: "Evening (6–9pm)", fromHour: 18, toHour: 21 },
  { id: "late-evening", label: "Late evening (10–11pm)", fromHour: 22, toHour: 23 },
]);

/** Hour band for a local hour 0–23 (out-of-range hours wrap). */
export function ritualHourBandForHour(hour: number): RitualHourBand {
  const h = Number.isFinite(hour) ? ((Math.trunc(hour) % 24) + 24) % 24 : 0;
  for (const band of RITUAL_HOUR_BANDS) {
    if (h >= band.fromHour && h <= band.toHour) return band.id;
  }
  return "overnight";
}

/** Local hour (0–23) of a timestamp in `timeZone`. */
export function ritualLocalHour(timestamp: number, timeZone?: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(timestamp));
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  return Number.isFinite(hour) ? hour % 24 : 0;
}

export type RitualWeekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const RITUAL_WEEKDAY_LABELS: readonly string[] = Object.freeze([
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
]);

/** Weekday (0=Sunday) of a YYYY-MM-DD date key. */
export function ritualWeekdayOf(key: string): RitualWeekday {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() as RitualWeekday;
}

// ---------------------------------------------------------------------------
// input contract: writer-applied ritual marks
// ---------------------------------------------------------------------------

/**
 * An entry as ritual depth reads it. Every ritual field is optional
 * and writer-applied; the same marks can arrive as namespaced tags
 * instead (see extractRitualMarks). Titles and body text are never
 * scanned for marks.
 */
export interface RitualEntry extends JournalDepth2Entry {
  /** True marks a ritual entry; a string names the ritual; false opts out. */
  ritual?: boolean | string;
  ritualName?: string;
  ritualNames?: readonly string[];
  /** One phase word, or several in recorded order. */
  ritualPhase?: string | readonly string[];
  ritualPhases?: readonly string[];
  ritualAnchor?: string;
  ritualPlace?: string;
  ritualPlaces?: readonly string[];
  ritualCue?: string;
  ritualCues?: readonly string[];
  /** Steps in recorded order; a repeated step stays repeated. */
  ritualSteps?: readonly string[];
  /** Minutes as the writer recorded them; never derived. */
  ritualMinutes?: number | string;
}

export type RitualMarkSource =
  | "field"
  | "tag"
  | "field-and-tag"
  | "explicit-off"
  | "private"
  | "none";

/** The writer-applied ritual marks read from one entry. */
export interface RitualMarks {
  isRitual: boolean;
  source: RitualMarkSource;
  /** Normalized ritual names, deduplicated, in the order marked. */
  names: string[];
  /** Canonical phases in recorded order; repeats kept. */
  phases: RitualPhase[];
  /** Phase words outside the alias table, kept as written. */
  customPhases: string[];
  /** Canonical anchor, or null when none/custom. First anchor wins. */
  anchor: RitualAnchor | null;
  /** Anchor word outside the alias table, kept as written. */
  customAnchor: string | null;
  /** Extra anchor marks beyond the first, stated rather than used. */
  extraAnchors: string[];
  places: string[];
  cues: string[];
  /** Steps in recorded order; repeats kept. */
  steps: string[];
  /** Writer-recorded minutes, or null. First valid mark wins. */
  minutes: number | null;
  /** Extra valid minutes marks beyond the first. */
  extraMinutes: number[];
  /** Marks that could not be used (empty, over-long, bad minutes). */
  invalidMarks: string[];
  /** Marks past the per-entry safety caps, counted, never silent. */
  truncatedMarks: number;
  /** True when the entry is private/locked and nothing was read. */
  withheldPrivate: boolean;
}

const emptyMarks = (
  source: RitualMarkSource,
  withheldPrivate: boolean,
): RitualMarks => ({
  isRitual: false,
  source,
  names: [],
  phases: [],
  customPhases: [],
  anchor: null,
  customAnchor: null,
  extraAnchors: [],
  places: [],
  cues: [],
  steps: [],
  minutes: null,
  extraMinutes: [],
  invalidMarks: [],
  truncatedMarks: 0,
  withheldPrivate,
});

/** A tag a UI can store for a ritual name (or a bare ritual mark). */
export function ritualTagFor(name?: string): string | null {
  if (name === undefined) return "ritual";
  const normalized = normalizeRitualLabel(name);
  return normalized ? `ritual:${normalized}` : null;
}

export function ritualPhaseTagFor(phase: string): string | null {
  const canonical = normalizeRitualPhase(phase);
  if (canonical) return `ritual-phase:${canonical}`;
  const custom = normalizeRitualLabel(phase);
  return custom ? `ritual-phase:${custom}` : null;
}

export function ritualAnchorTagFor(anchor: string): string | null {
  const canonical = normalizeRitualAnchor(anchor);
  if (canonical) return `ritual-anchor:${canonical}`;
  const custom = normalizeRitualLabel(anchor);
  return custom ? `ritual-anchor:${custom}` : null;
}

export function ritualPlaceTagFor(place: string): string | null {
  const normalized = normalizeRitualLabel(place);
  return normalized ? `ritual-place:${normalized}` : null;
}

export function ritualCueTagFor(cue: string): string | null {
  const normalized = normalizeRitualLabel(cue);
  return normalized ? `ritual-cue:${normalized}` : null;
}

export function ritualStepTagFor(step: string): string | null {
  const normalized = normalizeRitualLabel(step);
  return normalized ? `ritual-step:${normalized}` : null;
}

export function ritualMinutesTagFor(minutes: number | string): string | null {
  const normalized = normalizeRitualMinutes(minutes);
  return normalized === null ? null : `ritual-minutes:${normalized}`;
}

/**
 * Read the writer-applied ritual marks from one entry.
 *
 * Fields and tags are both honored and merged (names, places, and
 * cues deduplicated; phases and steps kept in recorded order, fields
 * before tags). The first anchor and the first valid minutes mark
 * win; extras are reported, not silently dropped. A private/locked
 * entry returns empty marks with `withheldPrivate` set — its fields
 * and tags are not read at all. An explicit `ritual: false` field
 * overrides every other mark.
 */
export function extractRitualMarks(entry: RitualEntry): RitualMarks {
  if (isPrivateForAnalytics(entry)) return emptyMarks("private", true);
  if (entry.ritual === false) return emptyMarks("explicit-off", false);

  const marks = emptyMarks("none", false);
  let sawField = false;
  let sawTag = false;

  const pushLabel = (
    list: string[],
    raw: unknown,
    cap: number,
    markName: string,
  ): void => {
    const label = normalizeRitualLabel(raw);
    if (!label) {
      marks.invalidMarks.push(markName);
      return;
    }
    if (list.includes(label)) return;
    if (list.length >= cap) {
      marks.truncatedMarks++;
      return;
    }
    list.push(label);
  };

  const pushPhase = (raw: unknown): void => {
    const canonical = normalizeRitualPhase(raw);
    const custom = canonical ? null : normalizeRitualLabel(raw);
    if (!canonical && !custom) {
      marks.invalidMarks.push("ritual-phase");
      return;
    }
    if (marks.phases.length + marks.customPhases.length >= MAX_PHASES_PER_ENTRY) {
      marks.truncatedMarks++;
      return;
    }
    if (canonical) marks.phases.push(canonical);
    else if (custom) marks.customPhases.push(custom);
  };

  const pushStep = (raw: unknown): void => {
    const label = normalizeRitualLabel(raw);
    if (!label) {
      marks.invalidMarks.push("ritual-step");
      return;
    }
    if (marks.steps.length >= MAX_STEPS_PER_ENTRY) {
      marks.truncatedMarks++;
      return;
    }
    marks.steps.push(label);
  };

  const pushAnchor = (raw: unknown): void => {
    const canonical = normalizeRitualAnchor(raw);
    const custom = canonical ? null : normalizeRitualLabel(raw);
    if (!canonical && !custom) {
      marks.invalidMarks.push("ritual-anchor");
      return;
    }
    if (marks.anchor !== null || marks.customAnchor !== null) {
      marks.extraAnchors.push(canonical ?? (custom as string));
      return;
    }
    marks.anchor = canonical;
    marks.customAnchor = custom;
  };

  const pushMinutes = (raw: unknown): void => {
    const minutes = normalizeRitualMinutes(raw);
    if (minutes === null) {
      marks.invalidMarks.push("ritual-minutes");
      return;
    }
    if (marks.minutes !== null) marks.extraMinutes.push(minutes);
    else marks.minutes = minutes;
  };

  // Fields first, so field order leads phases and steps.
  if (entry.ritual === true) sawField = true;
  else if (typeof entry.ritual === "string") {
    sawField = true;
    pushLabel(marks.names, entry.ritual, MAX_NAMES_PER_ENTRY, "ritual");
  }
  if (entry.ritualName !== undefined) {
    sawField = true;
    pushLabel(marks.names, entry.ritualName, MAX_NAMES_PER_ENTRY, "ritual-name");
  }
  for (const name of entry.ritualNames ?? []) {
    sawField = true;
    pushLabel(marks.names, name, MAX_NAMES_PER_ENTRY, "ritual-name");
  }
  const phaseField: readonly string[] =
    entry.ritualPhases ??
    (typeof entry.ritualPhase === "string"
      ? [entry.ritualPhase]
      : (entry.ritualPhase ?? []));
  for (const phase of phaseField) {
    sawField = true;
    pushPhase(phase);
  }
  if (entry.ritualAnchor !== undefined) {
    sawField = true;
    pushAnchor(entry.ritualAnchor);
  }
  if (entry.ritualPlace !== undefined) {
    sawField = true;
    pushLabel(marks.places, entry.ritualPlace, MAX_PLACES_PER_ENTRY, "ritual-place");
  }
  for (const place of entry.ritualPlaces ?? []) {
    sawField = true;
    pushLabel(marks.places, place, MAX_PLACES_PER_ENTRY, "ritual-place");
  }
  if (entry.ritualCue !== undefined) {
    sawField = true;
    pushLabel(marks.cues, entry.ritualCue, MAX_CUES_PER_ENTRY, "ritual-cue");
  }
  for (const cue of entry.ritualCues ?? []) {
    sawField = true;
    pushLabel(marks.cues, cue, MAX_CUES_PER_ENTRY, "ritual-cue");
  }
  for (const step of entry.ritualSteps ?? []) {
    sawField = true;
    pushStep(step);
  }
  if (entry.ritualMinutes !== undefined) {
    sawField = true;
    pushMinutes(entry.ritualMinutes);
  }

  // Then tags, in the order the writer applied them.
  for (const rawTag of entry.tags ?? []) {
    if (typeof rawTag !== "string") continue;
    const tag = rawTag.trim().replace(/^#+/, "");
    const match =
      /^ritual(?:-(phase|anchor|place|cue|step|minutes))?\s*(?:[:=]\s*(.*))?$/i.exec(
        tag,
      );
    if (!match) continue;
    sawTag = true;
    const kind = match[1]?.toLowerCase();
    const value = match[2];
    if (kind === undefined) {
      // Bare `ritual`, or `ritual:<name>`.
      if (value !== undefined && value.trim() !== "") {
        pushLabel(marks.names, value, MAX_NAMES_PER_ENTRY, "ritual");
      }
    } else if (kind === "phase") pushPhase(value ?? "");
    else if (kind === "anchor") pushAnchor(value ?? "");
    else if (kind === "place") {
      pushLabel(marks.places, value ?? "", MAX_PLACES_PER_ENTRY, "ritual-place");
    } else if (kind === "cue") {
      pushLabel(marks.cues, value ?? "", MAX_CUES_PER_ENTRY, "ritual-cue");
    } else if (kind === "step") pushStep(value ?? "");
    else if (kind === "minutes") pushMinutes(value ?? "");
  }

  marks.isRitual = sawField || sawTag;
  marks.source =
    sawField && sawTag ? "field-and-tag" : sawField ? "field" : sawTag ? "tag" : "none";
  return marks;
}

/** True when the writer marked this entry as a ritual entry. */
export function isRitualEntry(entry: RitualEntry): boolean {
  return extractRitualMarks(entry).isRitual;
}

// ---------------------------------------------------------------------------
// per-entry text profile (structure only, marked entries only)
// ---------------------------------------------------------------------------

export type RitualShape =
  | "empty"
  | "single-line"
  | "paragraphs"
  | "list"
  | "mixed";

export const RITUAL_SHAPE_LABELS: Readonly<Record<RitualShape, string>> =
  Object.freeze({
    empty: "Empty",
    "single-line": "Single line",
    paragraphs: "Paragraphs",
    list: "List",
    mixed: "Mixed",
  });

/**
 * Structural shape of a ritual entry's text. Counts only — no words
 * are kept, quoted, or interpreted, and this profile is only ever
 * built for entries the writer marked and did not make private.
 */
export interface RitualTextProfile {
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
  shape: RitualShape;
  lengthBand: string;
}

export interface RitualLengthBand {
  id: string;
  label: string;
  minWords: number;
  maxWords: number | null;
}

export const RITUAL_LENGTH_BANDS: readonly RitualLengthBand[] = Object.freeze([
  { id: "empty", label: "Empty", minWords: 0, maxWords: 0 },
  { id: "note", label: "Note (1–49 words)", minWords: 1, maxWords: 49 },
  { id: "short", label: "Short (50–199 words)", minWords: 50, maxWords: 199 },
  { id: "medium", label: "Medium (200–499 words)", minWords: 200, maxWords: 499 },
  { id: "long", label: "Long (500+ words)", minWords: 500, maxWords: null },
]);

function lengthBandFor(words: number): string {
  for (const band of RITUAL_LENGTH_BANDS) {
    if (words >= band.minWords && (band.maxWords === null || words <= band.maxWords)) {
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
export function profileRitualText(bodyText: string | undefined): RitualTextProfile {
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
  const checkedLines = nonEmpty.filter((line) => CHECKED_LINE_RE.test(line)).length;
  const headingLines = nonEmpty.filter((line) => HEADING_LINE_RE.test(line)).length;
  const questionLines = nonEmpty.filter((line) => line.trim().endsWith("?")).length;

  let shape: RitualShape;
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

/** One ritual entry, profiled: its marks, its day, its text shape. */
export interface RitualEntryProfile {
  id: string;
  dateKey: string;
  weekday: RitualWeekday;
  /** Local hour the entry was written, 0–23. */
  hour: number;
  hourBand: RitualHourBand;
  source: RitualMarkSource;
  names: string[];
  phases: RitualPhase[];
  customPhases: string[];
  anchor: RitualAnchor | null;
  customAnchor: string | null;
  places: string[];
  cues: string[];
  steps: string[];
  minutes: number | null;
  /** Writer mood words on the same entry (co-occurrence only). */
  moods: string[];
  energyRating: number | null;
  /** Writer-named method on the same entry, or null. */
  methodId: string | null;
  text: RitualTextProfile;
}

/**
 * Profile one entry, or null when it is not a readable ritual entry
 * (unmarked, explicitly off, private/locked, or a bad timestamp).
 */
export function profileRitualEntry(
  entry: RitualEntry,
  timeZone?: string,
): RitualEntryProfile | null {
  if (!Number.isFinite(entry.createdAt)) return null;
  const marks = extractRitualMarks(entry);
  if (!marks.isRitual) return null;
  let key: string;
  let hour: number;
  try {
    key = dateKey(entry.createdAt, timeZone);
    hour = ritualLocalHour(entry.createdAt, timeZone);
  } catch {
    return null;
  }
  const moodEnergy = extractWriterMoodEnergy(entry);
  return {
    id: entry.id,
    dateKey: key,
    weekday: ritualWeekdayOf(key),
    hour,
    hourBand: ritualHourBandForHour(hour),
    source: marks.source,
    names: marks.names,
    phases: marks.phases,
    customPhases: marks.customPhases,
    anchor: marks.anchor,
    customAnchor: marks.customAnchor,
    places: marks.places,
    cues: marks.cues,
    steps: marks.steps,
    minutes: marks.minutes,
    moods: moodEnergy.moods,
    energyRating: moodEnergy.energyRating,
    methodId:
      typeof entry.methodId === "string"
        ? normalizeMoodLabel(entry.methodId)
        : null,
    text: profileRitualText(entry.bodyText),
  };
}

// ---------------------------------------------------------------------------
// descriptive aggregate over a range of entries
// ---------------------------------------------------------------------------

/** How often one writer label appears, and over what span. */
export interface RitualLabelTrace {
  label: string;
  /** Ritual entries carrying the label (an entry counts once). */
  entries: number;
  /** Distinct ritual days carrying the label. */
  days: number;
  firstDay: string;
  lastDay: string;
  /** Share of ritual entries, 0–1, rounded to 4 places. */
  share: number;
}

export interface RitualNamePair {
  names: [string, string];
  entries: number;
  share: number;
}

export interface RitualPhaseUse {
  phase: RitualPhase;
  label: string;
  /** Ritual entries recording this phase at least once. */
  entries: number;
  /** Total recordings, counting a phase recorded twice twice. */
  recordings: number;
  days: number;
  share: number;
}

export interface RitualAnchorUse {
  anchor: RitualAnchor;
  label: string;
  entries: number;
  days: number;
  share: number;
}

/** Declared anchor beside the hour band entries were written in. */
export interface RitualAnchorHourBands {
  anchor: RitualAnchor;
  label: string;
  entries: number;
  /** Counts per hour band, in RITUAL_HOUR_BANDS order. */
  bands: Array<{ band: RitualHourBand; label: string; entries: number }>;
}

export interface RitualWeekdayUse {
  weekday: RitualWeekday;
  label: string;
  entries: number;
  days: number;
  share: number;
}

export interface RitualHourBandUse {
  band: RitualHourBand;
  label: string;
  entries: number;
  days: number;
  share: number;
}

export interface RitualStepPair {
  from: string;
  to: string;
  /** Adjacent occurrences across all recorded sequences. */
  occurrences: number;
  /** Ritual entries whose sequence contains the pair. */
  entries: number;
  /** Share of all adjacent step pairs, 0–1. */
  share: number;
}

export interface RitualRepeatedSequence {
  steps: string[];
  entries: number;
  firstDay: string;
  lastDay: string;
}

export interface RitualStepSequenceStats {
  entriesWithSteps: number;
  /** Entries recording at least two steps (an order to read). */
  entriesWithSequence: number;
  totalSteps: number;
  distinctSteps: number;
  meanStepsPerEntryWithSteps: number | null;
  medianStepsPerEntryWithSteps: number | null;
  maxStepsInOneEntry: number;
  /** Entries where one step was recorded more than once. */
  repeatedStepEntries: number;
  lengthBands: Array<{ id: string; label: string; entries: number }>;
  firstSteps: RitualLabelTrace[];
  lastSteps: RitualLabelTrace[];
  adjacentPairs: RitualStepPair[];
  totalAdjacentPairs: number;
  /** Exact step sequences recorded on more than one entry. */
  repeatedSequences: RitualRepeatedSequence[];
}

export interface RitualPhaseSequenceStats {
  entriesWithPhases: number;
  entriesWithPhaseSequence: number;
  totalPhaseRecordings: number;
  /** Entries whose first recorded phase is the opening phase. */
  startsWithOpening: number;
  /** Entries whose last recorded phase is the closing phase. */
  endsWithClosing: number;
  /** Adjacent phase transitions, most recorded first. */
  transitions: Array<{
    from: RitualPhase;
    to: RitualPhase;
    occurrences: number;
    entries: number;
  }>;
}

export interface RitualMinutesBand {
  id: string;
  label: string;
  minMinutes: number;
  maxMinutes: number | null;
  entries: number;
  share: number;
}

export interface RitualMinutesStats {
  /** Entries with writer-recorded minutes. */
  entries: number;
  totalMinutes: number;
  meanMinutes: number | null;
  medianMinutes: number | null;
  minMinutes: number | null;
  maxMinutes: number | null;
  bands: RitualMinutesBand[];
}

export interface RitualReturn {
  /** First ritual day after the quiet stretch. */
  returnedOn: string;
  /** Ritual day before the quiet stretch. */
  after: string;
  /** Calendar days with no ritual entry between the two. */
  quietDays: number;
}

export interface RitualGaps {
  betweenRitualDays: number;
  nextDay: number;
  quiet1To6: number;
  quiet7To29: number;
  quiet30Plus: number;
  medianGapDays: number | null;
  meanGapDays: number | null;
  longestQuiet: RitualReturn | null;
  returnAfterQuietDays: number;
  returns: RitualReturn[];
  /** Days from the last ritual day to today, or null if none/future. */
  daysSinceLastRitual: number | null;
}

export interface RitualPeriod {
  /** YYYY-MM. */
  month: string;
  entries: number;
  days: number;
  distinctNames: number;
  /** Sum of writer-recorded minutes that month. */
  minutes: number;
  share: number;
}

export interface RitualWindow {
  fromDay: string;
  toDay: string;
  ritualEntries: number;
  ritualDays: number;
  /** All valid entries in the window, private existence included. */
  entriesInWindow: number;
  /** Ritual entries as a share of entriesInWindow, 0–1. */
  share: number;
}

export interface RitualComparison {
  recent: RitualWindow;
  prior: RitualWindow;
  /** recent.ritualEntries − prior.ritualEntries. Plain arithmetic. */
  entryDelta: number;
  dayDelta: number;
}

/** One named ritual, traced over time. */
export interface RitualNameTrace extends RitualLabelTrace {
  /** Returns to this name after a long quiet stretch. */
  returnsAfterQuiet: number;
  topPhases: Array<{ label: string; entries: number }>;
  topAnchors: Array<{ label: string; entries: number }>;
  topPlaces: Array<{ label: string; entries: number }>;
  topCues: Array<{ label: string; entries: number }>;
  topSteps: Array<{ label: string; entries: number }>;
  minutes: {
    entries: number;
    totalMinutes: number;
    medianMinutes: number | null;
  };
}

export interface RitualMoodCoTag {
  mood: string;
  entries: number;
  share: number;
}

export interface RitualDepth {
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
  /** Entries the writer explicitly marked ritual: false. */
  explicitOff: number;
  unmarkedEntries: number;
  ritualEntries: number;
  /** Ritual entries as a share of valid entries, 0–1. */
  shareOfEntries: number;
  /** Ritual entries dated after today (counted, and stated). */
  futureEntries: number;
  ritualDays: number;
  firstDay: string | null;
  lastDay: string | null;
  /** Calendar days from first to last ritual day, inclusive count − 1. */
  spanDays: number;
  entriesPerRitualDay: number | null;
  /** Entries carrying at least one ritual name. */
  namedEntries: number;
  unnamedEntries: number;
  distinctNames: number;
  names: RitualNameTrace[];
  namesOmitted: number;
  namePairs: RitualNamePair[];
  phases: RitualPhaseUse[];
  customPhases: RitualLabelTrace[];
  phaseSequence: RitualPhaseSequenceStats;
  anchors: RitualAnchorUse[];
  customAnchors: RitualLabelTrace[];
  anchorHourBands: RitualAnchorHourBands[];
  places: RitualLabelTrace[];
  placesOmitted: number;
  cues: RitualLabelTrace[];
  cuesOmitted: number;
  steps: RitualLabelTrace[];
  stepsOmitted: number;
  stepSequence: RitualStepSequenceStats;
  minutes: RitualMinutesStats;
  weekdays: RitualWeekdayUse[];
  hourBands: RitualHourBandUse[];
  gaps: RitualGaps;
  periods: RitualPeriod[];
  periodsTruncated: boolean;
  comparison: RitualComparison;
  shapes: Array<{ shape: RitualShape; label: string; entries: number; share: number }>;
  lengthBands: Array<{ id: string; label: string; entries: number; share: number }>;
  totalWords: number;
  medianWords: number | null;
  moodCoTags: RitualMoodCoTag[];
  energyRatings: { entries: number; mean: number | null; median: number | null };
  methods: RitualLabelTrace[];
  /** Unusable marks across ritual entries, by mark kind. */
  invalidMarks: Array<{ mark: string; count: number }>;
  truncatedMarks: number;
  extraAnchors: number;
  extraMinutes: number;
  profiles: RitualEntryProfile[];
  profilesOmitted: number;
  /** Gated plain-language observations; empty when data is thin. */
  observations: string[];
}

export interface RitualDepthOptions {
  today?: string;
  timeZone?: string;
  maxProfiles?: number;
  maxNames?: number;
  maxLabels?: number;
  returnAfterQuietDays?: number;
}

const round4 = (value: number): number => Math.round(value * 10_000) / 10_000;
const round2 = (value: number): number => Math.round(value * 100) / 100;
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
    map.set(label, { entries: 1, days: new Set([day]), firstDay: day, lastDay: day });
  }
}

function labelTraces(
  map: Map<string, LabelAccum>,
  ritualEntries: number,
): RitualLabelTrace[] {
  return [...map.entries()]
    .map(([label, acc]) => ({
      label,
      entries: acc.entries,
      days: acc.days.size,
      firstDay: acc.firstDay,
      lastDay: acc.lastDay,
      share: shareOf(acc.entries, ritualEntries),
    }))
    .sort(
      (a, b) =>
        b.entries - a.entries ||
        a.firstDay.localeCompare(b.firstDay) ||
        a.label.localeCompare(b.label),
    );
}

function topCounts(
  counts: Map<string, number>,
  cap: number,
): Array<{ label: string; entries: number }> {
  return [...counts.entries()]
    .map(([label, entries]) => ({ label, entries }))
    .sort((a, b) => b.entries - a.entries || a.label.localeCompare(b.label))
    .slice(0, cap);
}

const MINUTES_BAND_DEFS: ReadonlyArray<{
  id: string;
  label: string;
  minMinutes: number;
  maxMinutes: number | null;
}> = Object.freeze([
  { id: "under-5", label: "Under 5 minutes", minMinutes: 1, maxMinutes: 4 },
  { id: "5-14", label: "5–14 minutes", minMinutes: 5, maxMinutes: 14 },
  { id: "15-29", label: "15–29 minutes", minMinutes: 15, maxMinutes: 29 },
  { id: "30-59", label: "30–59 minutes", minMinutes: 30, maxMinutes: 59 },
  { id: "60-plus", label: "60+ minutes", minMinutes: 60, maxMinutes: null },
]);

const STEP_LENGTH_BAND_DEFS: ReadonlyArray<{
  id: string;
  label: string;
  min: number;
  max: number | null;
}> = Object.freeze([
  { id: "1", label: "1 step", min: 1, max: 1 },
  { id: "2-3", label: "2–3 steps", min: 2, max: 3 },
  { id: "4-6", label: "4–6 steps", min: 4, max: 6 },
  { id: "7-plus", label: "7+ steps", min: 7, max: null },
]);

/**
 * Describe the writer-marked ritual entries in `entries`.
 *
 * Deterministic and order-independent: entries are read in
 * timestamp order (id breaks ties), so shuffling the input changes
 * nothing. Private/locked entries count by existence only; entries
 * with an unusable timestamp are counted as invalid and excluded.
 * An unusable `today` falls back to the real today in `timeZone`;
 * an unknown `timeZone` falls back to UTC rather than throwing.
 */
export function ritualDepth(
  entries: readonly RitualEntry[],
  options: RitualDepthOptions = {},
): RitualDepth {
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
  const maxProfiles = clampCap(options.maxProfiles, RITUAL_DEPTH_DEFAULT_MAX_PROFILES);
  const maxNames = clampCap(options.maxNames, RITUAL_DEPTH_DEFAULT_MAX_NAMES);
  const maxLabels = clampCap(options.maxLabels, RITUAL_DEPTH_DEFAULT_MAX_LABELS);
  const returnAfterQuietDays = Math.max(
    0,
    Math.trunc(
      Number.isFinite(options.returnAfterQuietDays)
        ? (options.returnAfterQuietDays as number)
        : RITUAL_DEPTH_DEFAULT_RETURN_QUIET_DAYS,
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
  let explicitOff = 0;
  let unmarkedEntries = 0;
  let futureEntries = 0;
  let truncatedMarks = 0;
  let extraAnchors = 0;
  let extraMinutes = 0;
  const invalidMarkCounts = new Map<string, number>();
  const profilesAll: RitualEntryProfile[] = [];
  /** Valid entry days (private existence included) for window shares. */
  const validDays: string[] = [];

  for (const entry of sorted) {
    if (!Number.isFinite(entry.createdAt)) {
      invalidEntries++;
      continue;
    }
    let day: string;
    try {
      day = dateKey(entry.createdAt, timeZone);
    } catch {
      invalidEntries++;
      continue;
    }
    validDays.push(day);
    if (isPrivateForAnalytics(entry)) {
      privateExcluded++;
      continue;
    }
    if (entry.ritual === false) {
      explicitOff++;
      continue;
    }
    const marks = extractRitualMarks(entry);
    if (!marks.isRitual) {
      unmarkedEntries++;
      continue;
    }
    truncatedMarks += marks.truncatedMarks;
    extraAnchors += marks.extraAnchors.length;
    extraMinutes += marks.extraMinutes.length;
    for (const mark of marks.invalidMarks) {
      invalidMarkCounts.set(mark, (invalidMarkCounts.get(mark) ?? 0) + 1);
    }
    const profile = profileRitualEntry(entry, timeZone);
    if (!profile) {
      invalidEntries++;
      continue;
    }
    if (profile.dateKey > today) futureEntries++;
    profilesAll.push(profile);
  }

  const ritualEntries = profilesAll.length;
  const validEntries = validDays.length;
  const ritualDayKeys = [...new Set(profilesAll.map((p) => p.dateKey))].sort();
  const ritualDays = ritualDayKeys.length;
  const firstDay = ritualDayKeys[0] ?? null;
  const lastDay = ritualDayKeys[ritualDayKeys.length - 1] ?? null;
  const spanDays =
    firstDay !== null && lastDay !== null ? daysBetween(firstDay, lastDay) : 0;

  // --- names -------------------------------------------------------------
  const nameAccum = new Map<string, LabelAccum>();
  const nameProfiles = new Map<string, RitualEntryProfile[]>();
  let namedEntries = 0;
  for (const profile of profilesAll) {
    if (profile.names.length > 0) namedEntries++;
    for (const name of profile.names) {
      accumulateLabel(nameAccum, name, profile.dateKey);
      const list = nameProfiles.get(name);
      if (list) list.push(profile);
      else nameProfiles.set(name, [profile]);
    }
  }
  const nameTracesAll: RitualNameTrace[] = labelTraces(nameAccum, ritualEntries).map(
    (trace) => {
      const own = nameProfiles.get(trace.label) ?? [];
      const ownDays = [...new Set(own.map((p) => p.dateKey))].sort();
      let returnsAfterQuiet = 0;
      for (let i = 1; i < ownDays.length; i++) {
        if (daysBetween(ownDays[i - 1], ownDays[i]) - 1 >= returnAfterQuietDays) {
          returnsAfterQuiet++;
        }
      }
      const phaseCounts = new Map<string, number>();
      const anchorCounts = new Map<string, number>();
      const placeCounts = new Map<string, number>();
      const cueCounts = new Map<string, number>();
      const stepCounts = new Map<string, number>();
      const ownMinutes: number[] = [];
      for (const profile of own) {
        for (const phase of new Set(profile.phases)) {
          phaseCounts.set(phase, (phaseCounts.get(phase) ?? 0) + 1);
        }
        const anchorLabel = profile.anchor ?? profile.customAnchor;
        if (anchorLabel) {
          anchorCounts.set(anchorLabel, (anchorCounts.get(anchorLabel) ?? 0) + 1);
        }
        for (const place of profile.places) {
          placeCounts.set(place, (placeCounts.get(place) ?? 0) + 1);
        }
        for (const cue of profile.cues) {
          cueCounts.set(cue, (cueCounts.get(cue) ?? 0) + 1);
        }
        for (const step of new Set(profile.steps)) {
          stepCounts.set(step, (stepCounts.get(step) ?? 0) + 1);
        }
        if (profile.minutes !== null) ownMinutes.push(profile.minutes);
      }
      return {
        ...trace,
        returnsAfterQuiet,
        topPhases: topCounts(phaseCounts, 5),
        topAnchors: topCounts(anchorCounts, 5),
        topPlaces: topCounts(placeCounts, 5),
        topCues: topCounts(cueCounts, 5),
        topSteps: topCounts(stepCounts, 5),
        minutes: {
          entries: ownMinutes.length,
          totalMinutes: ownMinutes.reduce((sum, v) => sum + v, 0),
          medianMinutes: median(ownMinutes),
        },
      };
    },
  );
  const names = nameTracesAll.slice(0, maxNames);

  const pairCounts = new Map<string, { names: [string, string]; entries: number }>();
  for (const profile of profilesAll) {
    const own = [...profile.names].sort();
    for (let i = 0; i < own.length; i++) {
      for (let j = i + 1; j < own.length; j++) {
        const key = `${own[i]}\u0001${own[j]}`;
        const existing = pairCounts.get(key);
        if (existing) existing.entries++;
        else pairCounts.set(key, { names: [own[i], own[j]], entries: 1 });
      }
    }
  }
  const namePairs: RitualNamePair[] = [...pairCounts.values()]
    .map((pair) => ({ ...pair, share: shareOf(pair.entries, ritualEntries) }))
    .sort(
      (a, b) =>
        b.entries - a.entries ||
        a.names[0].localeCompare(b.names[0]) ||
        a.names[1].localeCompare(b.names[1]),
    )
    .slice(0, MAX_NAME_PAIRS);

  // --- phases + anchors ----------------------------------------------------
  const phases: RitualPhaseUse[] = RITUAL_PHASES.map((phase) => {
    let phaseEntries = 0;
    let recordings = 0;
    const days = new Set<string>();
    for (const profile of profilesAll) {
      const count = profile.phases.filter((p) => p === phase).length;
      if (count > 0) {
        phaseEntries++;
        recordings += count;
        days.add(profile.dateKey);
      }
    }
    return {
      phase,
      label: RITUAL_PHASE_LABELS[phase],
      entries: phaseEntries,
      recordings,
      days: days.size,
      share: shareOf(phaseEntries, ritualEntries),
    };
  });

  const customPhaseAccum = new Map<string, LabelAccum>();
  for (const profile of profilesAll) {
    for (const phase of new Set(profile.customPhases)) {
      accumulateLabel(customPhaseAccum, phase, profile.dateKey);
    }
  }
  const customPhases = labelTraces(customPhaseAccum, ritualEntries).slice(0, maxLabels);

  let entriesWithPhases = 0;
  let entriesWithPhaseSequence = 0;
  let totalPhaseRecordings = 0;
  let startsWithOpening = 0;
  let endsWithClosing = 0;
  const transitionCounts = new Map<
    string,
    { from: RitualPhase; to: RitualPhase; occurrences: number; entryIds: Set<string> }
  >();
  for (const profile of profilesAll) {
    if (profile.phases.length === 0) continue;
    entriesWithPhases++;
    totalPhaseRecordings += profile.phases.length;
    if (profile.phases.length >= 2) entriesWithPhaseSequence++;
    if (profile.phases[0] === "opening") startsWithOpening++;
    if (profile.phases[profile.phases.length - 1] === "closing") endsWithClosing++;
    for (let i = 1; i < profile.phases.length; i++) {
      const from = profile.phases[i - 1];
      const to = profile.phases[i];
      const key = `${from}\u0001${to}`;
      const existing = transitionCounts.get(key);
      if (existing) {
        existing.occurrences++;
        existing.entryIds.add(profile.id);
      } else {
        transitionCounts.set(key, {
          from,
          to,
          occurrences: 1,
          entryIds: new Set([profile.id]),
        });
      }
    }
  }
  const phaseSequence: RitualPhaseSequenceStats = {
    entriesWithPhases,
    entriesWithPhaseSequence,
    totalPhaseRecordings,
    startsWithOpening,
    endsWithClosing,
    transitions: [...transitionCounts.values()]
      .map((t) => ({
        from: t.from,
        to: t.to,
        occurrences: t.occurrences,
        entries: t.entryIds.size,
      }))
      .sort(
        (a, b) =>
          b.occurrences - a.occurrences ||
          a.from.localeCompare(b.from) ||
          a.to.localeCompare(b.to),
      ),
  };

  const anchors: RitualAnchorUse[] = RITUAL_ANCHORS.map((anchor) => {
    let anchorEntries = 0;
    const days = new Set<string>();
    for (const profile of profilesAll) {
      if (profile.anchor === anchor) {
        anchorEntries++;
        days.add(profile.dateKey);
      }
    }
    return {
      anchor,
      label: RITUAL_ANCHOR_LABELS[anchor],
      entries: anchorEntries,
      days: days.size,
      share: shareOf(anchorEntries, ritualEntries),
    };
  });

  const customAnchorAccum = new Map<string, LabelAccum>();
  for (const profile of profilesAll) {
    if (profile.customAnchor) {
      accumulateLabel(customAnchorAccum, profile.customAnchor, profile.dateKey);
    }
  }
  const customAnchors = labelTraces(customAnchorAccum, ritualEntries).slice(0, maxLabels);

  const anchorHourBands: RitualAnchorHourBands[] = RITUAL_ANCHORS.flatMap((anchor) => {
    const own = profilesAll.filter((p) => p.anchor === anchor);
    if (own.length === 0) return [];
    return [
      {
        anchor,
        label: RITUAL_ANCHOR_LABELS[anchor],
        entries: own.length,
        bands: RITUAL_HOUR_BANDS.map((band) => ({
          band: band.id,
          label: band.label,
          entries: own.filter((p) => p.hourBand === band.id).length,
        })),
      },
    ];
  });

  // --- places, cues, steps -------------------------------------------------
  const placeAccum = new Map<string, LabelAccum>();
  const cueAccum = new Map<string, LabelAccum>();
  const stepAccum = new Map<string, LabelAccum>();
  const firstStepAccum = new Map<string, LabelAccum>();
  const lastStepAccum = new Map<string, LabelAccum>();
  for (const profile of profilesAll) {
    for (const place of profile.places) accumulateLabel(placeAccum, place, profile.dateKey);
    for (const cue of profile.cues) accumulateLabel(cueAccum, cue, profile.dateKey);
    for (const step of new Set(profile.steps)) {
      accumulateLabel(stepAccum, step, profile.dateKey);
    }
    if (profile.steps.length > 0) {
      accumulateLabel(firstStepAccum, profile.steps[0], profile.dateKey);
      accumulateLabel(
        lastStepAccum,
        profile.steps[profile.steps.length - 1],
        profile.dateKey,
      );
    }
  }
  const placesAll = labelTraces(placeAccum, ritualEntries);
  const cuesAll = labelTraces(cueAccum, ritualEntries);
  const stepsAll = labelTraces(stepAccum, ritualEntries);

  const stepLengths: number[] = [];
  let totalSteps = 0;
  let repeatedStepEntries = 0;
  let totalAdjacentPairs = 0;
  const stepPairCounts = new Map<
    string,
    { from: string; to: string; occurrences: number; entryIds: Set<string> }
  >();
  const sequenceCounts = new Map<
    string,
    { steps: string[]; entries: number; firstDay: string; lastDay: string }
  >();
  for (const profile of profilesAll) {
    if (profile.steps.length === 0) continue;
    stepLengths.push(profile.steps.length);
    totalSteps += profile.steps.length;
    if (new Set(profile.steps).size < profile.steps.length) repeatedStepEntries++;
    for (let i = 1; i < profile.steps.length; i++) {
      totalAdjacentPairs++;
      const from = profile.steps[i - 1];
      const to = profile.steps[i];
      const key = `${from}\u0001${to}`;
      const existing = stepPairCounts.get(key);
      if (existing) {
        existing.occurrences++;
        existing.entryIds.add(profile.id);
      } else {
        stepPairCounts.set(key, {
          from,
          to,
          occurrences: 1,
          entryIds: new Set([profile.id]),
        });
      }
    }
    if (profile.steps.length >= 2) {
      const key = profile.steps.join("\u0001");
      const existing = sequenceCounts.get(key);
      if (existing) {
        existing.entries++;
        if (profile.dateKey < existing.firstDay) existing.firstDay = profile.dateKey;
        if (profile.dateKey > existing.lastDay) existing.lastDay = profile.dateKey;
      } else {
        sequenceCounts.set(key, {
          steps: [...profile.steps],
          entries: 1,
          firstDay: profile.dateKey,
          lastDay: profile.dateKey,
        });
      }
    }
  }
  const stepSequence: RitualStepSequenceStats = {
    entriesWithSteps: stepLengths.length,
    entriesWithSequence: stepLengths.filter((n) => n >= 2).length,
    totalSteps,
    distinctSteps: stepAccum.size,
    meanStepsPerEntryWithSteps: mean(stepLengths),
    medianStepsPerEntryWithSteps: median(stepLengths),
    maxStepsInOneEntry: stepLengths.length > 0 ? Math.max(...stepLengths) : 0,
    repeatedStepEntries,
    lengthBands: STEP_LENGTH_BAND_DEFS.map((band) => ({
      id: band.id,
      label: band.label,
      entries: stepLengths.filter(
        (n) => n >= band.min && (band.max === null || n <= band.max),
      ).length,
    })),
    firstSteps: labelTraces(firstStepAccum, ritualEntries).slice(0, maxLabels),
    lastSteps: labelTraces(lastStepAccum, ritualEntries).slice(0, maxLabels),
    adjacentPairs: [...stepPairCounts.values()]
      .map((pair) => ({
        from: pair.from,
        to: pair.to,
        occurrences: pair.occurrences,
        entries: pair.entryIds.size,
        share: shareOf(pair.occurrences, totalAdjacentPairs),
      }))
      .sort(
        (a, b) =>
          b.occurrences - a.occurrences ||
          a.from.localeCompare(b.from) ||
          a.to.localeCompare(b.to),
      )
      .slice(0, MAX_STEP_PAIRS),
    totalAdjacentPairs,
    repeatedSequences: [...sequenceCounts.values()]
      .filter((seq) => seq.entries >= 2)
      .sort(
        (a, b) =>
          b.entries - a.entries ||
          a.firstDay.localeCompare(b.firstDay) ||
          a.steps.join("\u0001").localeCompare(b.steps.join("\u0001")),
      )
      .slice(0, MAX_REPEATED_SEQUENCES),
  };

  // --- writer-recorded minutes ---------------------------------------------
  const minuteValues = profilesAll
    .map((p) => p.minutes)
    .filter((v): v is number => v !== null);
  const minutes: RitualMinutesStats = {
    entries: minuteValues.length,
    totalMinutes: minuteValues.reduce((sum, v) => sum + v, 0),
    meanMinutes: mean(minuteValues),
    medianMinutes: median(minuteValues),
    minMinutes: minuteValues.length > 0 ? Math.min(...minuteValues) : null,
    maxMinutes: minuteValues.length > 0 ? Math.max(...minuteValues) : null,
    bands: MINUTES_BAND_DEFS.map((band) => {
      const count = minuteValues.filter(
        (v) => v >= band.minMinutes && (band.maxMinutes === null || v <= band.maxMinutes),
      ).length;
      return { ...band, entries: count, share: shareOf(count, minuteValues.length) };
    }),
  };

  // --- weekdays + hour bands -------------------------------------------------
  const weekdays: RitualWeekdayUse[] = RITUAL_WEEKDAY_LABELS.map((label, weekday) => {
    const own = profilesAll.filter((p) => p.weekday === weekday);
    return {
      weekday: weekday as RitualWeekday,
      label,
      entries: own.length,
      days: new Set(own.map((p) => p.dateKey)).size,
      share: shareOf(own.length, ritualEntries),
    };
  });
  const hourBands: RitualHourBandUse[] = RITUAL_HOUR_BANDS.map((band) => {
    const own = profilesAll.filter((p) => p.hourBand === band.id);
    return {
      band: band.id,
      label: band.label,
      entries: own.length,
      days: new Set(own.map((p) => p.dateKey)).size,
      share: shareOf(own.length, ritualEntries),
    };
  });

  // --- gaps + returns ---------------------------------------------------------
  const gapDays: number[] = [];
  const returns: RitualReturn[] = [];
  let longestQuiet: RitualReturn | null = null;
  let nextDay = 0;
  let quiet1To6 = 0;
  let quiet7To29 = 0;
  let quiet30Plus = 0;
  for (let i = 1; i < ritualDayKeys.length; i++) {
    const gap = daysBetween(ritualDayKeys[i - 1], ritualDayKeys[i]);
    const quietDays = gap - 1;
    gapDays.push(gap);
    if (quietDays === 0) nextDay++;
    else if (quietDays <= 6) quiet1To6++;
    else if (quietDays <= 29) quiet7To29++;
    else quiet30Plus++;
    const stretch: RitualReturn = {
      returnedOn: ritualDayKeys[i],
      after: ritualDayKeys[i - 1],
      quietDays,
    };
    if (longestQuiet === null || quietDays > longestQuiet.quietDays) {
      longestQuiet = stretch;
    }
    if (quietDays >= returnAfterQuietDays && quietDays > 0) returns.push(stretch);
  }
  const gaps: RitualGaps = {
    betweenRitualDays: gapDays.length,
    nextDay,
    quiet1To6,
    quiet7To29,
    quiet30Plus,
    medianGapDays: median(gapDays),
    meanGapDays: mean(gapDays),
    longestQuiet: longestQuiet !== null && longestQuiet.quietDays > 0 ? longestQuiet : null,
    returnAfterQuietDays,
    returns,
    daysSinceLastRitual:
      lastDay !== null && lastDay <= today ? daysBetween(lastDay, today) : null,
  };

  // --- monthly periods ---------------------------------------------------------
  const periodsAll: RitualPeriod[] = [];
  if (firstDay !== null && lastDay !== null) {
    const byMonth = new Map<string, RitualEntryProfile[]>();
    for (const profile of profilesAll) {
      const month = profile.dateKey.slice(0, 7);
      const list = byMonth.get(month);
      if (list) list.push(profile);
      else byMonth.set(month, [profile]);
    }
    let cursor = `${firstDay.slice(0, 7)}-01`;
    const lastMonthStart = `${lastDay.slice(0, 7)}-01`;
    let guard = 0;
    while (cursor <= lastMonthStart && guard <= MAX_PERIODS + 12) {
      const month = cursor.slice(0, 7);
      const own = byMonth.get(month) ?? [];
      periodsAll.push({
        month,
        entries: own.length,
        days: new Set(own.map((p) => p.dateKey)).size,
        distinctNames: new Set(own.flatMap((p) => p.names)).size,
        minutes: own.reduce((sum, p) => sum + (p.minutes ?? 0), 0),
        share: shareOf(own.length, ritualEntries),
      });
      const [y, m] = cursor.split("-").map(Number);
      cursor =
        m === 12
          ? `${String(y + 1).padStart(4, "0")}-01-01`
          : `${String(y).padStart(4, "0")}-${String(m + 1).padStart(2, "0")}-01`;
      guard++;
    }
  }
  const periodsTruncated = periodsAll.length > MAX_PERIODS;
  const periods = periodsTruncated
    ? periodsAll.slice(periodsAll.length - MAX_PERIODS)
    : periodsAll;

  // --- recent vs prior 30 days --------------------------------------------------
  const windowFor = (fromDay: string, toDay: string): RitualWindow => {
    const own = profilesAll.filter((p) => p.dateKey >= fromDay && p.dateKey <= toDay);
    const entriesInWindow = validDays.filter(
      (day) => day >= fromDay && day <= toDay,
    ).length;
    return {
      fromDay,
      toDay,
      ritualEntries: own.length,
      ritualDays: new Set(own.map((p) => p.dateKey)).size,
      entriesInWindow,
      share: shareOf(own.length, entriesInWindow),
    };
  };
  const recent = windowFor(addDays(today, -29), today);
  const prior = windowFor(addDays(today, -59), addDays(today, -30));
  const comparison: RitualComparison = {
    recent,
    prior,
    entryDelta: recent.ritualEntries - prior.ritualEntries,
    dayDelta: recent.ritualDays - prior.ritualDays,
  };

  // --- text shape, moods, methods ------------------------------------------------
  const shapes = (Object.keys(RITUAL_SHAPE_LABELS) as RitualShape[]).map((shape) => {
    const count = profilesAll.filter((p) => p.text.shape === shape).length;
    return {
      shape,
      label: RITUAL_SHAPE_LABELS[shape],
      entries: count,
      share: shareOf(count, ritualEntries),
    };
  });
  const lengthBands = RITUAL_LENGTH_BANDS.map((band) => {
    const count = profilesAll.filter((p) => p.text.lengthBand === band.id).length;
    return {
      id: band.id,
      label: band.label,
      entries: count,
      share: shareOf(count, ritualEntries),
    };
  });
  const wordCounts = profilesAll.map((p) => p.text.words);

  const moodCounts = new Map<string, number>();
  const energyValues: number[] = [];
  const methodAccum = new Map<string, LabelAccum>();
  for (const profile of profilesAll) {
    for (const mood of new Set(profile.moods)) {
      moodCounts.set(mood, (moodCounts.get(mood) ?? 0) + 1);
    }
    if (profile.energyRating !== null) energyValues.push(profile.energyRating);
    if (profile.methodId) accumulateLabel(methodAccum, profile.methodId, profile.dateKey);
  }
  const moodCoTags: RitualMoodCoTag[] = [...moodCounts.entries()]
    .map(([mood, count]) => ({
      mood,
      entries: count,
      share: shareOf(count, ritualEntries),
    }))
    .sort((a, b) => b.entries - a.entries || a.mood.localeCompare(b.mood))
    .slice(0, maxLabels);

  // --- profiles (most recent kept) ------------------------------------------------
  const profilesByRecency = [...profilesAll].sort(
    (a, b) =>
      b.dateKey.localeCompare(a.dateKey) ||
      b.hour - a.hour ||
      a.id.localeCompare(b.id),
  );
  const profiles = profilesByRecency.slice(0, maxProfiles);

  // --- gated observations ------------------------------------------------------------
  const observations: string[] = [];
  if (ritualEntries >= 5 && names.length > 0 && names[0].entries >= 3) {
    observations.push(
      `“${names[0].label}” is the most-named ritual: ${names[0].entries} of ` +
        `${ritualEntries} ritual entries, across ${names[0].days} days ` +
        `(${names[0].firstDay} to ${names[0].lastDay}).`,
    );
  }
  if (stepSequence.entriesWithSequence >= 5 && stepSequence.adjacentPairs.length > 0) {
    const top = stepSequence.adjacentPairs[0];
    if (top.occurrences >= 3) {
      observations.push(
        `The step pair recorded most often is “${top.from}” then “${top.to}”: ` +
          `${top.occurrences} of ${stepSequence.totalAdjacentPairs} adjacent ` +
          `step pairs across ${stepSequence.entriesWithSequence} entries with ` +
          `at least two steps.`,
      );
    }
  }
  if (phaseSequence.entriesWithPhases >= 5) {
    observations.push(
      `Of ${phaseSequence.entriesWithPhases} entries recording phases, ` +
        `${phaseSequence.startsWithOpening} begin with the opening phase and ` +
        `${phaseSequence.endsWithClosing} end with the closing phase, as recorded.`,
    );
  }
  const topAnchor = [...anchors].sort((a, b) => b.entries - a.entries)[0];
  if (ritualEntries >= 5 && topAnchor && topAnchor.entries >= 3) {
    observations.push(
      `The anchor recorded most often is ${topAnchor.label.toLowerCase()}: ` +
        `${topAnchor.entries} of ${ritualEntries} ritual entries.`,
    );
  }
  if (minutes.entries >= 5 && minutes.medianMinutes !== null) {
    observations.push(
      `Across ${minutes.entries} entries with recorded minutes, the median ` +
        `is ${minutes.medianMinutes} minutes (range ${minutes.minMinutes}–` +
        `${minutes.maxMinutes}).`,
    );
  }
  if (gaps.returns.length > 0 && ritualDays >= 5) {
    observations.push(
      `${gaps.returns.length} return${gaps.returns.length === 1 ? "" : "s"} ` +
        `to ritual entries followed a quiet stretch of at least ` +
        `${returnAfterQuietDays} days; those days added to the total the ` +
        `same as any others.`,
    );
  }

  const labelParts: string[] = [
    ritualEntries === 0
      ? "No entries are marked as ritual entries yet."
      : `${ritualEntries} ritual ${ritualEntries === 1 ? "entry" : "entries"} ` +
        `across ${ritualDays} ${ritualDays === 1 ? "day" : "days"}` +
        (nameTracesAll.length > 0
          ? `, naming ${nameTracesAll.length} ` +
            `${nameTracesAll.length === 1 ? "ritual" : "rituals"}.`
          : "."),
  ];
  if (privateExcluded > 0) {
    labelParts.push(
      `${privateExcluded} private ${privateExcluded === 1 ? "entry was" : "entries were"} ` +
        `counted by existence only; their marks were not read.`,
    );
  }
  if (invalidEntries > 0) {
    labelParts.push(
      `${invalidEntries} ${invalidEntries === 1 ? "entry" : "entries"} with an ` +
        `unusable timestamp ${invalidEntries === 1 ? "was" : "were"} excluded.`,
    );
  }
  if (futureEntries > 0) {
    labelParts.push(
      `${futureEntries} ritual ${futureEntries === 1 ? "entry is" : "entries are"} ` +
        `dated after today and counted as written.`,
    );
  }

  return {
    disclaimer: RITUAL_DEPTH_DISCLAIMER,
    label: labelParts.join(" "),
    today,
    totalEntries: entries.length,
    validEntries,
    invalidEntries,
    privateExcluded,
    explicitOff,
    unmarkedEntries,
    ritualEntries,
    shareOfEntries: shareOf(ritualEntries, validEntries),
    futureEntries,
    ritualDays,
    firstDay,
    lastDay,
    spanDays,
    entriesPerRitualDay: ritualDays > 0 ? round2(ritualEntries / ritualDays) : null,
    namedEntries,
    unnamedEntries: ritualEntries - namedEntries,
    distinctNames: nameTracesAll.length,
    names,
    namesOmitted: nameTracesAll.length - names.length,
    namePairs,
    phases,
    customPhases,
    phaseSequence,
    anchors,
    customAnchors,
    anchorHourBands,
    places: placesAll.slice(0, maxLabels),
    placesOmitted: placesAll.length - Math.min(placesAll.length, maxLabels),
    cues: cuesAll.slice(0, maxLabels),
    cuesOmitted: cuesAll.length - Math.min(cuesAll.length, maxLabels),
    steps: stepsAll.slice(0, maxLabels),
    stepsOmitted: stepsAll.length - Math.min(stepsAll.length, maxLabels),
    stepSequence,
    minutes,
    weekdays,
    hourBands,
    gaps,
    periods,
    periodsTruncated,
    comparison,
    shapes,
    lengthBands,
    totalWords: wordCounts.reduce((sum, v) => sum + v, 0),
    medianWords: median(wordCounts),
    moodCoTags,
    energyRatings: {
      entries: energyValues.length,
      mean: mean(energyValues),
      median: median(energyValues),
    },
    methods: labelTraces(methodAccum, ritualEntries).slice(0, maxLabels),
    invalidMarks: [...invalidMarkCounts.entries()]
      .map(([mark, count]) => ({ mark, count }))
      .sort((a, b) => b.count - a.count || a.mark.localeCompare(b.mark)),
    truncatedMarks,
    extraAnchors,
    extraMinutes,
    profiles,
    profilesOmitted: profilesAll.length - profiles.length,
    observations,
  };
}

// ---------------------------------------------------------------------------
// chart data + plain text
// ---------------------------------------------------------------------------

export interface RitualChartBar {
  label: string;
  value: number;
  /** Value as a share of the largest bar in its series, 0–1. */
  fraction: number;
}

export interface RitualChart {
  names: RitualChartBar[];
  phases: RitualChartBar[];
  anchors: RitualChartBar[];
  weekdays: RitualChartBar[];
  hourBands: RitualChartBar[];
  periods: RitualChartBar[];
  stepPairs: RitualChartBar[];
}

function bars(items: Array<{ label: string; value: number }>): RitualChartBar[] {
  const max = items.reduce((m, item) => Math.max(m, item.value), 0);
  return items.map((item) => ({
    label: item.label,
    value: item.value,
    fraction: max > 0 ? round4(item.value / max) : 0,
  }));
}

/** Bar-chart-ready series derived from a RitualDepth. Pure. */
export function ritualDepthChart(depth: RitualDepth): RitualChart {
  return {
    names: bars(depth.names.map((n) => ({ label: n.label, value: n.entries }))),
    phases: bars(depth.phases.map((p) => ({ label: p.label, value: p.entries }))),
    anchors: bars(
      depth.anchors
        .filter((a) => a.entries > 0)
        .map((a) => ({ label: a.label, value: a.entries })),
    ),
    // Monday-first for display; weekday numbers stay 0=Sunday.
    weekdays: bars(
      [1, 2, 3, 4, 5, 6, 0].map((weekday) => {
        const use = depth.weekdays[weekday];
        return { label: use.label, value: use.entries };
      }),
    ),
    hourBands: bars(depth.hourBands.map((b) => ({ label: b.label, value: b.entries }))),
    periods: bars(depth.periods.map((p) => ({ label: p.month, value: p.entries }))),
    stepPairs: bars(
      depth.stepSequence.adjacentPairs.map((pair) => ({
        label: `${pair.from} → ${pair.to}`,
        value: pair.occurrences,
      })),
    ),
  };
}

/** Plain-text summary of a RitualDepth, sample sizes stated. */
export function ritualDepthText(depth: RitualDepth): string {
  const lines: string[] = [depth.label, depth.disclaimer];
  if (depth.ritualEntries === 0) return lines.join("\n");

  lines.push(
    `Ritual entries: ${depth.ritualEntries} of ${depth.validEntries} entries ` +
      `(${Math.round(depth.shareOfEntries * 100)}%), across ${depth.ritualDays} ` +
      `days from ${depth.firstDay} to ${depth.lastDay}.`,
  );
  if (depth.names.length > 0) {
    lines.push(
      "Named rituals: " +
        depth.names
          .map((n) => `${n.label} (${n.entries} entries, ${n.days} days)`)
          .join("; ") +
        (depth.namesOmitted > 0 ? `; and ${depth.namesOmitted} more` : "") +
        ".",
    );
  }
  const recordedPhases = depth.phases.filter((p) => p.entries > 0);
  if (recordedPhases.length > 0) {
    lines.push(
      "Phases recorded: " +
        recordedPhases.map((p) => `${p.label.toLowerCase()} (${p.entries})`).join(", ") +
        ".",
    );
  }
  if (depth.stepSequence.entriesWithSteps > 0) {
    lines.push(
      `Steps: ${depth.stepSequence.totalSteps} recorded across ` +
        `${depth.stepSequence.entriesWithSteps} entries ` +
        `(${depth.stepSequence.distinctSteps} distinct), median ` +
        `${depth.stepSequence.medianStepsPerEntryWithSteps} per entry with steps.`,
    );
    if (depth.stepSequence.adjacentPairs.length > 0) {
      const top = depth.stepSequence.adjacentPairs[0];
      lines.push(
        `Most-recorded step pair: ${top.from} then ${top.to} ` +
          `(${top.occurrences} of ${depth.stepSequence.totalAdjacentPairs} pairs).`,
      );
    }
  }
  if (depth.minutes.entries > 0) {
    lines.push(
      `Recorded minutes: ${depth.minutes.totalMinutes} total across ` +
        `${depth.minutes.entries} entries, median ${depth.minutes.medianMinutes}.`,
    );
  }
  if (depth.gaps.returns.length > 0) {
    lines.push(
      `Returns after quiet stretches of at least ` +
        `${depth.gaps.returnAfterQuietDays} days: ${depth.gaps.returns.length}.`,
    );
  }
  for (const observation of depth.observations) lines.push(observation);
  return lines.join("\n");
}
