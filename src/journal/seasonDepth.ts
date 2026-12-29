/*
 * VersoPad season depth (wave 22, lane 4) — pure functions, no I/O.
 *
 * Descriptive patterns in journal writing across the seasons of the
 * year: which season instances (Winter 2025, Spring 2026, …) hold
 * entries, writing days, and words; how the four season kinds add up
 * across years; months of the year; the current season so far beside
 * the same elapsed stretch of the previous season and of the same
 * season last year; writing around season boundaries; anniversaries
 * (the same month and day in earlier years); and the season marks
 * the writer declared themselves, read beside the calendar season.
 *
 * This is the deep companion to the season counts in journalDepth /
 * habitDepth, not a second copy of them: those count days per
 * season; this module describes the shape of writing inside each
 * season instance and kind — words, moods, methods, weekdays, hours,
 * boundaries, gaps that cross a boundary, and writer-declared marks.
 *
 * Descriptive only, by design:
 * - A calendar season is arithmetic on the entry's local date, never
 *   a reading of the entry. Titles and body text are never scanned:
 *   an entry full of snow in July is a summer entry here, and it is
 *   a declared-season entry only when the writer marked it (a
 *   `season` / `declaredSeason` / `seasonKind` / `seasonName` /
 *   `seasonPhase` / `seasonMarker(s)` field, a bare `season` tag, or
 *   a namespaced `season:` / `season-name:` / `season-phase:` /
 *   `season-marker:` tag). An explicit `season: false` field turns
 *   declared marks off; the entry still counts in its calendar
 *   season, because the calendar is not a mark.
 * - Two season systems, both stated plainly: meteorological (whole
 *   months; the default, matching journalDepth's seasonOf) and
 *   astronomical (fixed approximate solstice/equinox dates — the
 *   real instants drift by a day or so year to year, and this module
 *   says "approximate" rather than pretending otherwise). Hemisphere
 *   is an option, never guessed from a time zone: southern flips the
 *   kinds, so December is summer there.
 * - Declared and calendar seasons are two facts reported beside
 *   each other. A declared season that differs from the calendar is
 *   counted as differing, plainly — neither is treated as the
 *   correct one, and a writer's own season word outside the four
 *   kinds ("the long dark") is kept as written, never folded away.
 * - Nothing here judges a season. There is no score, no ranking of
 *   seasons, no notion of a season written well or badly, and no
 *   claim about what any season does to the writer or their mood.
 *   Mood words counted inside a season are writer tags on those
 *   entries — co-occurrence counts with sample sizes, never a cause.
 * - No schedule and nothing to keep up: writing days in a season add
 *   up and stay counted, a quiet season subtracts nothing, and
 *   writing again after a long quiet stretch — boundary-crossing or
 *   not — is counted as a return. The current season's elapsed and
 *   remaining days are calendar facts, not a countdown to meet.
 * - Private means private, as in the other depth modules: a private
 *   or locked entry contributes an existence count only. It is not
 *   placed in any season, and its marks, tags, and text are never
 *   read; every exclusion is counted and stated in the returned
 *   label, never silent.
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

export const SEASON_DEPTH_DISCLAIMER =
  "These patterns only place readable entries in calendar seasons and " +
  "count the season marks you declared — entries, writing days, and " +
  "words per season, boundaries, anniversaries, and markers. They do " +
  "not judge a season or say what any season does.";

/** Default safety cap on shown per-entry profiles; most recent kept. */
export const SEASON_DEPTH_DEFAULT_MAX_PROFILES = 200;
/** Default safety cap on shown markers / names / labels. */
export const SEASON_DEPTH_DEFAULT_MAX_LABELS = 24;
/** Quiet days before writing again counts as a return. */
export const SEASON_DEPTH_DEFAULT_RETURN_QUIET_DAYS = 30;
/** Days either side of a season boundary counted as boundary writing. */
export const SEASON_DEPTH_DEFAULT_BOUNDARY_WINDOW_DAYS = 14;

/** Safety cap on shown season instances (~40 years). */
const MAX_SEASON_INSTANCES = 160;
/** Anniversary entries shown at most. */
const MAX_ANNIVERSARIES = 24;
/** Marks of one kind read from a single entry at most. */
const MAX_NAMES_PER_ENTRY = 8;
const MAX_MARKERS_PER_ENTRY = 12;
/** Longest writer label kept (markers can be short phrases). */
const MAX_SEASON_LABEL_LENGTH = 60;

// ---------------------------------------------------------------------------
// season kinds, systems, hemispheres, and calendar windows
// ---------------------------------------------------------------------------

export type SeasonKind = "winter" | "spring" | "summer" | "autumn";

/** Cycle order: each kind is followed by the next, autumn by winter. */
export const SEASON_KINDS: readonly SeasonKind[] = Object.freeze([
  "winter",
  "spring",
  "summer",
  "autumn",
]);

export const SEASON_KIND_LABELS: Readonly<Record<SeasonKind, string>> =
  Object.freeze({
    winter: "Winter",
    spring: "Spring",
    summer: "Summer",
    autumn: "Autumn",
  });

export type SeasonSystem = "meteorological" | "astronomical";
export type SeasonHemisphere = "northern" | "southern";

export interface SeasonCalendarOptions {
  hemisphere?: SeasonHemisphere;
  system?: SeasonSystem;
}

const SEASON_KIND_ALIASES: Readonly<Record<string, SeasonKind>> = Object.freeze({
  winter: "winter",
  spring: "spring",
  summer: "summer",
  autumn: "autumn",
  fall: "autumn",
});

/** Fold a writer season word to its canonical kind, or null. */
export function normalizeSeasonKind(raw: unknown): SeasonKind | null {
  const label = normalizeSeasonLabel(raw);
  return label ? (SEASON_KIND_ALIASES[label] ?? null) : null;
}

/**
 * Normalize a writer's season label (a name or marker): lowercase,
 * spaces and underscores become hyphens, other punctuation is
 * dropped. Returns null for empty, over-long, or punctuation-only
 * input. The words themselves are never judged, merged, or reworded.
 */
export function normalizeSeasonLabel(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const label = raw
    .trim()
    .replace(/^#+/, "")
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{N}-]/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (!label || label.length > MAX_SEASON_LABEL_LENGTH) return null;
  return label;
}

/**
 * Where a season is in its turn, as the writer declared it. Aliases
 * fold ("beginning" reads as early); a word outside the table is
 * kept as a custom phase, never guessed at and never dropped.
 */
export type SeasonPhase = "early" | "middle" | "late" | "turning";

export const SEASON_PHASES: readonly SeasonPhase[] = Object.freeze([
  "early",
  "middle",
  "late",
  "turning",
]);

export const SEASON_PHASE_LABELS: Readonly<Record<SeasonPhase, string>> =
  Object.freeze({
    early: "Early",
    middle: "Middle",
    late: "Late",
    turning: "Turning",
  });

const SEASON_PHASE_ALIASES: Readonly<Record<string, SeasonPhase>> =
  Object.freeze({
    early: "early",
    beginning: "early",
    start: "early",
    first: "early",
    middle: "middle",
    mid: "middle",
    heart: "middle",
    deep: "middle",
    late: "late",
    end: "late",
    last: "late",
    turning: "turning",
    turn: "turning",
    transition: "turning",
    change: "turning",
    changing: "turning",
  });

/** Fold a writer phase word to its canonical phase, or null. */
export function normalizeSeasonPhase(raw: unknown): SeasonPhase | null {
  const label = normalizeSeasonLabel(raw);
  return label ? (SEASON_PHASE_ALIASES[label] ?? null) : null;
}

/**
 * Start month-day of each kind, northern hemisphere. Meteorological
 * seasons are whole months. Astronomical starts are fixed
 * approximations of the solstices and equinoxes (Dec 21, Mar 20,
 * Jun 21, Sep 22); the real instants drift by about a day.
 */
const NORTHERN_STARTS: Readonly<
  Record<SeasonSystem, Readonly<Record<SeasonKind, string>>>
> = Object.freeze({
  meteorological: Object.freeze({
    winter: "12-01",
    spring: "03-01",
    summer: "06-01",
    autumn: "09-01",
  }),
  astronomical: Object.freeze({
    winter: "12-21",
    spring: "03-20",
    summer: "06-21",
    autumn: "09-22",
  }),
});

/** Southern kinds start where the opposite northern kind starts. */
const OPPOSITE_KIND: Readonly<Record<SeasonKind, SeasonKind>> = Object.freeze({
  winter: "summer",
  spring: "autumn",
  summer: "winter",
  autumn: "spring",
});

function startMonthDay(
  kind: SeasonKind,
  hemisphere: SeasonHemisphere,
  system: SeasonSystem,
): string {
  const northernKind = hemisphere === "southern" ? OPPOSITE_KIND[kind] : kind;
  return NORTHERN_STARTS[system][northernKind];
}

function nextKind(kind: SeasonKind): SeasonKind {
  return SEASON_KINDS[(SEASON_KINDS.indexOf(kind) + 1) % SEASON_KINDS.length];
}

function previousKind(kind: SeasonKind): SeasonKind {
  return SEASON_KINDS[
    (SEASON_KINDS.indexOf(kind) + SEASON_KINDS.length - 1) % SEASON_KINDS.length
  ];
}

/** One season instance: a kind in the year it starts. */
export interface SeasonWindow {
  /** e.g. "2026-winter" (the winter starting in 2026). */
  key: string;
  /** e.g. "Winter 2026". */
  label: string;
  kind: SeasonKind;
  /** Year the season starts; Jan/Feb belong to last year's winter. */
  seasonYear: number;
  /** First day, YYYY-MM-DD, inclusive. */
  startDay: string;
  /** Last day, YYYY-MM-DD, inclusive. */
  endDay: string;
  /** Calendar days in the season. */
  totalDays: number;
}

function windowFor(
  kind: SeasonKind,
  seasonYear: number,
  hemisphere: SeasonHemisphere,
  system: SeasonSystem,
): SeasonWindow {
  const startDay = `${String(seasonYear).padStart(4, "0")}-${startMonthDay(kind, hemisphere, system)}`;
  const following = nextKind(kind);
  const followingStart = startMonthDay(following, hemisphere, system);
  const followingYear =
    followingStart <= startMonthDay(kind, hemisphere, system)
      ? seasonYear + 1
      : seasonYear;
  const endDay = addDays(
    `${String(followingYear).padStart(4, "0")}-${followingStart}`,
    -1,
  );
  return {
    key: `${seasonYear}-${kind}`,
    label: `${SEASON_KIND_LABELS[kind]} ${seasonYear}`,
    kind,
    seasonYear,
    startDay,
    endDay,
    totalDays: daysBetween(startDay, endDay) + 1,
  };
}

/**
 * The window of one season instance, e.g. seasonWindowFor("winter",
 * 2026) is the winter starting Dec 2026 (northern, meteorological).
 */
export function seasonWindowFor(
  kind: SeasonKind,
  seasonYear: number,
  options: SeasonCalendarOptions = {},
): SeasonWindow {
  return windowFor(
    kind,
    Math.trunc(seasonYear),
    options.hemisphere ?? "northern",
    options.system ?? "meteorological",
  );
}

/**
 * The season instance containing a YYYY-MM-DD date key, or null for
 * an unusable key. Northern meteorological matches journalDepth's
 * seasonOf: Dec belongs to the winter starting that year, Jan/Feb
 * to the winter that started the year before.
 */
export function seasonForDateKey(
  key: string,
  options: SeasonCalendarOptions = {},
): SeasonWindow | null {
  if (!isDateKey(key)) return null;
  const hemisphere = options.hemisphere ?? "northern";
  const system = options.system ?? "meteorological";
  const year = Number(key.slice(0, 4));
  for (const kind of SEASON_KINDS) {
    for (const seasonYear of [year, year - 1]) {
      const window = windowFor(kind, seasonYear, hemisphere, system);
      if (key >= window.startDay && key <= window.endDay) return window;
    }
  }
  return null;
}

/** The instance after `window` in the cycle. */
export function nextSeasonWindow(
  window: SeasonWindow,
  options: SeasonCalendarOptions = {},
): SeasonWindow {
  const following = nextKind(window.kind);
  const candidate = seasonWindowFor(following, window.seasonYear, options);
  return candidate.startDay > window.startDay
    ? candidate
    : seasonWindowFor(following, window.seasonYear + 1, options);
}

/** The instance before `window` in the cycle. */
export function previousSeasonWindow(
  window: SeasonWindow,
  options: SeasonCalendarOptions = {},
): SeasonWindow {
  const before = previousKind(window.kind);
  const candidate = seasonWindowFor(before, window.seasonYear, options);
  return candidate.endDay < window.startDay
    ? candidate
    : seasonWindowFor(before, window.seasonYear - 1, options);
}

// ---------------------------------------------------------------------------
// local hour bands + weekdays (when entries were actually written)
// ---------------------------------------------------------------------------

export type SeasonHourBand =
  | "overnight"
  | "early-morning"
  | "morning"
  | "midday"
  | "afternoon"
  | "evening"
  | "late-evening";

export const SEASON_HOUR_BANDS: ReadonlyArray<{
  id: SeasonHourBand;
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
export function seasonHourBandForHour(hour: number): SeasonHourBand {
  const h = Number.isFinite(hour) ? ((Math.trunc(hour) % 24) + 24) % 24 : 0;
  for (const band of SEASON_HOUR_BANDS) {
    if (h >= band.fromHour && h <= band.toHour) return band.id;
  }
  return "overnight";
}

/** Local hour (0–23) of a timestamp in `timeZone`. */
export function seasonLocalHour(timestamp: number, timeZone?: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(timestamp));
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  return Number.isFinite(hour) ? hour % 24 : 0;
}

export type SeasonWeekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const SEASON_WEEKDAY_LABELS: readonly string[] = Object.freeze([
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
]);

/** Weekday (0=Sunday) of a YYYY-MM-DD date key. */
export function seasonWeekdayOf(key: string): SeasonWeekday {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() as SeasonWeekday;
}

export const SEASON_MONTH_LABELS: readonly string[] = Object.freeze([
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]);

// ---------------------------------------------------------------------------
// input contract: writer-declared season marks
// ---------------------------------------------------------------------------

/**
 * An entry as season depth reads it. Every season field is optional
 * and writer-applied; the same marks can arrive as namespaced tags
 * instead (see extractSeasonMarks). Titles and body text are never
 * scanned for marks, and the calendar season comes from the date.
 */
export interface SeasonEntry extends JournalDepth2Entry {
  /** True marks a declared-season entry; a string declares a kind or
   *  the writer's own season word; false turns declared marks off. */
  season?: boolean | string;
  /** Declared kind ("winter", "fall", …) or own word ("long dark"). */
  declaredSeason?: string;
  seasonKind?: string;
  /** The writer's name for this season ("the long dark"). */
  seasonName?: string;
  seasonNames?: readonly string[];
  /** Early / middle / late / turning, or the writer's own word. */
  seasonPhase?: string;
  /** A seasonal marker the writer noted ("first frost"). */
  seasonMarker?: string;
  seasonMarkers?: readonly string[];
}

export type SeasonMarkSource =
  | "field"
  | "tag"
  | "field-and-tag"
  | "explicit-off"
  | "private"
  | "none";

/** The writer-declared season marks read from one entry. */
export interface SeasonMarks {
  isMarked: boolean;
  source: SeasonMarkSource;
  /** Canonical declared kind, or null when none/custom. First wins. */
  declaredKind: SeasonKind | null;
  /** Declared word outside the four kinds, kept as written. */
  customDeclared: string | null;
  /** Extra declared marks beyond the first, stated rather than used. */
  extraDeclared: string[];
  /** Writer names for the season, deduplicated, in order marked. */
  names: string[];
  /** Canonical phase, or null when none/custom. First wins. */
  phase: SeasonPhase | null;
  customPhase: string | null;
  extraPhases: string[];
  /** Seasonal markers, deduplicated, in order marked. */
  markers: string[];
  /** Marks that could not be used (empty, over-long). */
  invalidMarks: string[];
  /** Marks past the per-entry safety caps, counted, never silent. */
  truncatedMarks: number;
  /** True when the entry is private/locked and nothing was read. */
  withheldPrivate: boolean;
}

const emptyMarks = (
  source: SeasonMarkSource,
  withheldPrivate: boolean,
): SeasonMarks => ({
  isMarked: false,
  source,
  declaredKind: null,
  customDeclared: null,
  extraDeclared: [],
  names: [],
  phase: null,
  customPhase: null,
  extraPhases: [],
  markers: [],
  invalidMarks: [],
  truncatedMarks: 0,
  withheldPrivate,
});

/** A tag a UI can store for a declared season (or a bare mark). */
export function seasonTagFor(declared?: string): string | null {
  if (declared === undefined) return "season";
  const canonical = normalizeSeasonKind(declared);
  if (canonical) return `season:${canonical}`;
  const custom = normalizeSeasonLabel(declared);
  return custom ? `season:${custom}` : null;
}

export function seasonNameTagFor(name: string): string | null {
  const normalized = normalizeSeasonLabel(name);
  return normalized ? `season-name:${normalized}` : null;
}

export function seasonPhaseTagFor(phase: string): string | null {
  const canonical = normalizeSeasonPhase(phase);
  if (canonical) return `season-phase:${canonical}`;
  const custom = normalizeSeasonLabel(phase);
  return custom ? `season-phase:${custom}` : null;
}

export function seasonMarkerTagFor(marker: string): string | null {
  const normalized = normalizeSeasonLabel(marker);
  return normalized ? `season-marker:${normalized}` : null;
}

/**
 * Read the writer-declared season marks from one entry.
 *
 * Fields and tags are both honored and merged (names and markers
 * deduplicated). The first declared season and the first phase win;
 * extras are reported, not silently dropped. A private/locked entry
 * returns empty marks with `withheldPrivate` set — its fields and
 * tags are not read at all. An explicit `season: false` field turns
 * declared marks off and overrides every other mark.
 */
export function extractSeasonMarks(entry: SeasonEntry): SeasonMarks {
  if (isPrivateForAnalytics(entry)) return emptyMarks("private", true);
  if (entry.season === false) return emptyMarks("explicit-off", false);

  const marks = emptyMarks("none", false);
  let sawField = false;
  let sawTag = false;

  const pushLabel = (
    list: string[],
    raw: unknown,
    cap: number,
    markName: string,
  ): void => {
    const label = normalizeSeasonLabel(raw);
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

  const pushDeclared = (raw: unknown): void => {
    const canonical = normalizeSeasonKind(raw);
    const custom = canonical ? null : normalizeSeasonLabel(raw);
    if (!canonical && !custom) {
      marks.invalidMarks.push("season");
      return;
    }
    if (marks.declaredKind !== null || marks.customDeclared !== null) {
      marks.extraDeclared.push(canonical ?? (custom as string));
      return;
    }
    marks.declaredKind = canonical;
    marks.customDeclared = custom;
  };

  const pushPhase = (raw: unknown): void => {
    const canonical = normalizeSeasonPhase(raw);
    const custom = canonical ? null : normalizeSeasonLabel(raw);
    if (!canonical && !custom) {
      marks.invalidMarks.push("season-phase");
      return;
    }
    if (marks.phase !== null || marks.customPhase !== null) {
      marks.extraPhases.push(canonical ?? (custom as string));
      return;
    }
    marks.phase = canonical;
    marks.customPhase = custom;
  };

  // Fields first, so a field declaration wins over a tag.
  if (entry.season === true) sawField = true;
  else if (typeof entry.season === "string") {
    sawField = true;
    pushDeclared(entry.season);
  }
  if (entry.declaredSeason !== undefined) {
    sawField = true;
    pushDeclared(entry.declaredSeason);
  }
  if (entry.seasonKind !== undefined) {
    sawField = true;
    pushDeclared(entry.seasonKind);
  }
  if (entry.seasonName !== undefined) {
    sawField = true;
    pushLabel(marks.names, entry.seasonName, MAX_NAMES_PER_ENTRY, "season-name");
  }
  for (const name of entry.seasonNames ?? []) {
    sawField = true;
    pushLabel(marks.names, name, MAX_NAMES_PER_ENTRY, "season-name");
  }
  if (entry.seasonPhase !== undefined) {
    sawField = true;
    pushPhase(entry.seasonPhase);
  }
  if (entry.seasonMarker !== undefined) {
    sawField = true;
    pushLabel(marks.markers, entry.seasonMarker, MAX_MARKERS_PER_ENTRY, "season-marker");
  }
  for (const marker of entry.seasonMarkers ?? []) {
    sawField = true;
    pushLabel(marks.markers, marker, MAX_MARKERS_PER_ENTRY, "season-marker");
  }

  // Then tags, in the order the writer applied them.
  for (const rawTag of entry.tags ?? []) {
    if (typeof rawTag !== "string") continue;
    const tag = rawTag.trim().replace(/^#+/, "");
    const match =
      /^season(?:-(name|phase|marker))?\s*(?:[:=]\s*(.*))?$/i.exec(tag);
    if (!match) continue;
    sawTag = true;
    const kind = match[1]?.toLowerCase();
    const value = match[2];
    if (kind === undefined) {
      // Bare `season`, or `season:<declared>`.
      if (value !== undefined && value.trim() !== "") pushDeclared(value);
    } else if (kind === "name") {
      pushLabel(marks.names, value ?? "", MAX_NAMES_PER_ENTRY, "season-name");
    } else if (kind === "phase") pushPhase(value ?? "");
    else {
      pushLabel(marks.markers, value ?? "", MAX_MARKERS_PER_ENTRY, "season-marker");
    }
  }

  marks.isMarked = sawField || sawTag;
  marks.source =
    sawField && sawTag ? "field-and-tag" : sawField ? "field" : sawTag ? "tag" : "none";
  return marks;
}

/** True when the writer declared a season mark on this entry. */
export function isSeasonMarkedEntry(entry: SeasonEntry): boolean {
  return extractSeasonMarks(entry).isMarked;
}

// ---------------------------------------------------------------------------
// per-entry text profile (structure only, readable entries only)
// ---------------------------------------------------------------------------

export type SeasonShape =
  | "empty"
  | "single-line"
  | "paragraphs"
  | "list"
  | "mixed";

export const SEASON_SHAPE_LABELS: Readonly<Record<SeasonShape, string>> =
  Object.freeze({
    empty: "Empty",
    "single-line": "Single line",
    paragraphs: "Paragraphs",
    list: "List",
    mixed: "Mixed",
  });

/**
 * Structural shape of an entry's text. Counts only — no words are
 * kept, quoted, or interpreted, and this profile is only ever built
 * for entries the writer did not make private.
 */
export interface SeasonTextProfile {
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
  shape: SeasonShape;
  lengthBand: string;
}

export interface SeasonLengthBand {
  id: string;
  label: string;
  minWords: number;
  maxWords: number | null;
}

export const SEASON_LENGTH_BANDS: readonly SeasonLengthBand[] = Object.freeze([
  { id: "empty", label: "Empty", minWords: 0, maxWords: 0 },
  { id: "note", label: "Note (1–49 words)", minWords: 1, maxWords: 49 },
  { id: "short", label: "Short (50–199 words)", minWords: 50, maxWords: 199 },
  { id: "medium", label: "Medium (200–499 words)", minWords: 200, maxWords: 499 },
  { id: "long", label: "Long (500+ words)", minWords: 500, maxWords: null },
]);

function lengthBandFor(words: number): string {
  for (const band of SEASON_LENGTH_BANDS) {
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
export function profileSeasonText(bodyText: string | undefined): SeasonTextProfile {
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

  let shape: SeasonShape;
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

/** How a declared season sits beside the calendar season. */
export type SeasonDeclarationFit =
  | "undeclared"
  | "matches-calendar"
  | "differs-from-calendar"
  | "custom-word";

/** One readable entry, profiled: its calendar season and its marks. */
export interface SeasonEntryProfile {
  id: string;
  dateKey: string;
  weekday: SeasonWeekday;
  /** Local hour the entry was written, 0–23. */
  hour: number;
  hourBand: SeasonHourBand;
  /** Calendar season instance containing the entry's day. */
  season: SeasonWindow;
  /** 1-based day of the season the entry falls on. */
  dayOfSeason: number;
  /** Days from the entry's day to the season's last day. */
  daysLeftInSeason: number;
  source: SeasonMarkSource;
  declaredKind: SeasonKind | null;
  customDeclared: string | null;
  declarationFit: SeasonDeclarationFit;
  names: string[];
  phase: SeasonPhase | null;
  customPhase: string | null;
  markers: string[];
  /** Writer mood words on the same entry (co-occurrence only). */
  moods: string[];
  energyRating: number | null;
  /** Writer-named method on the same entry, or null. */
  methodId: string | null;
  text: SeasonTextProfile;
}

export interface SeasonProfileOptions extends SeasonCalendarOptions {
  timeZone?: string;
}

/**
 * Profile one entry, or null when it is not readable here (private/
 * locked, or a bad timestamp). Every readable entry has a calendar
 * season, marked or not.
 */
export function profileSeasonEntry(
  entry: SeasonEntry,
  options: SeasonProfileOptions = {},
): SeasonEntryProfile | null {
  if (!Number.isFinite(entry.createdAt)) return null;
  if (isPrivateForAnalytics(entry)) return null;
  let key: string;
  let hour: number;
  try {
    key = dateKey(entry.createdAt, options.timeZone);
    hour = seasonLocalHour(entry.createdAt, options.timeZone);
  } catch {
    return null;
  }
  const season = seasonForDateKey(key, options);
  if (!season) return null;
  const marks = extractSeasonMarks(entry);
  const moodEnergy = extractWriterMoodEnergy(entry);
  return {
    id: entry.id,
    dateKey: key,
    weekday: seasonWeekdayOf(key),
    hour,
    hourBand: seasonHourBandForHour(hour),
    season,
    dayOfSeason: daysBetween(season.startDay, key) + 1,
    daysLeftInSeason: daysBetween(key, season.endDay),
    source: marks.source,
    declaredKind: marks.declaredKind,
    customDeclared: marks.customDeclared,
    declarationFit:
      marks.declaredKind !== null
        ? marks.declaredKind === season.kind
          ? "matches-calendar"
          : "differs-from-calendar"
        : marks.customDeclared !== null
          ? "custom-word"
          : "undeclared",
    names: marks.names,
    phase: marks.phase,
    customPhase: marks.customPhase,
    markers: marks.markers,
    moods: moodEnergy.moods,
    energyRating: moodEnergy.energyRating,
    methodId:
      typeof entry.methodId === "string"
        ? normalizeMoodLabel(entry.methodId)
        : null,
    text: profileSeasonText(entry.bodyText),
  };
}

// ---------------------------------------------------------------------------
// descriptive aggregate over a range of entries
// ---------------------------------------------------------------------------

/** How often one writer label appears, and over what span. */
export interface SeasonLabelTrace {
  label: string;
  /** Readable entries carrying the label (an entry counts once). */
  entries: number;
  /** Distinct writing days carrying the label. */
  days: number;
  firstDay: string;
  lastDay: string;
  /** Share of readable entries, 0–1, rounded to 4 places. */
  share: number;
}

export interface SeasonMoodCoTag {
  mood: string;
  entries: number;
  share: number;
}

/** One season instance, described. Zero-entry instances are included
 *  between the first and last writing seasons, plainly. */
export interface SeasonInstanceTrace extends SeasonWindow {
  entries: number;
  days: number;
  words: number;
  medianWords: number | null;
  /** Entries as a share of all readable entries, 0–1. */
  share: number;
  /** Writing days as a share of the season's calendar days, 0–1. */
  dayShare: number;
  firstWritingDay: string | null;
  lastWritingDay: string | null;
  declaredMatches: number;
  declaredDiffers: number;
  topMoods: Array<{ label: string; entries: number }>;
  topMarkers: Array<{ label: string; entries: number }>;
}

/** One season kind added up across every year in range. */
export interface SeasonKindTrace {
  kind: SeasonKind;
  label: string;
  entries: number;
  days: number;
  words: number;
  medianWords: number | null;
  share: number;
  /** Instances of this kind holding at least one entry. */
  instancesWithWriting: number;
  /** Distinct season years with writing in this kind. */
  years: number[];
  topMoods: Array<{ label: string; entries: number }>;
  topMethods: Array<{ label: string; entries: number }>;
  energyRatings: { entries: number; mean: number | null; median: number | null };
}

export interface SeasonMonthUse {
  /** 1–12. */
  month: number;
  label: string;
  entries: number;
  days: number;
  words: number;
  share: number;
  /** Calendar kind this month mostly sits in is system-dependent;
   *  the kinds actually seen on its entries are counted instead. */
  kinds: Array<{ kind: SeasonKind; entries: number }>;
}

export interface SeasonYearUse {
  year: number;
  entries: number;
  days: number;
  words: number;
  share: number;
  /** Season instances (by start year) holding writing that year. */
  seasonsWithWriting: number;
}

export interface SeasonWeekdayUse {
  weekday: SeasonWeekday;
  label: string;
  entries: number;
  days: number;
  share: number;
}

export interface SeasonHourBandUse {
  band: SeasonHourBand;
  label: string;
  entries: number;
  days: number;
  share: number;
}

/** Writing in the window either side of one season boundary. */
export interface SeasonBoundary {
  /** First day of the incoming season. */
  boundaryDay: string;
  fromLabel: string;
  toLabel: string;
  /** Entries in the window days before the boundary. */
  entriesBefore: number;
  daysBefore: number;
  /** Entries on the boundary day through window−1 days after. */
  entriesAfter: number;
  daysAfter: number;
}

export interface SeasonBoundaryStats {
  windowDays: number;
  boundaries: SeasonBoundary[];
  totalEntriesBefore: number;
  totalEntriesAfter: number;
  /** Boundaries with writing on both sides of the window. */
  boundariesWithWritingBothSides: number;
}

export interface SeasonReturn {
  /** First writing day after the quiet stretch. */
  returnedOn: string;
  /** Writing day before the quiet stretch. */
  after: string;
  /** Calendar days with no readable entry between the two. */
  quietDays: number;
  /** True when a season boundary falls inside the quiet stretch. */
  crossedBoundary: boolean;
}

export interface SeasonGaps {
  betweenWritingDays: number;
  nextDay: number;
  quiet1To6: number;
  quiet7To29: number;
  quiet30Plus: number;
  medianGapDays: number | null;
  meanGapDays: number | null;
  longestQuiet: SeasonReturn | null;
  returnAfterQuietDays: number;
  returns: SeasonReturn[];
  /** Gaps whose quiet stretch contains a season boundary. */
  boundaryCrossingGaps: number;
  /** Days from the last writing day to today, or null if none/future. */
  daysSinceLastWriting: number | null;
}

/** The current season so far, as calendar facts plus counts. */
export interface SeasonCurrent {
  window: SeasonWindow;
  /** Days from the season's first day through today, inclusive. */
  elapsedDays: number;
  /** Days after today through the season's last day. */
  remainingDays: number;
  /** elapsedDays as a share of the season's calendar days, 0–1. */
  elapsedShare: number;
  entries: number;
  days: number;
  words: number;
}

/** Elapsed stretch of the current season beside the same number of
 *  opening days of another instance. Plain arithmetic. */
export interface SeasonElapsedComparison {
  otherLabel: string;
  otherKey: string;
  /** Opening days compared (the current season's elapsed days). */
  comparedDays: number;
  currentEntries: number;
  currentDays: number;
  otherEntries: number;
  otherDays: number;
  /** currentEntries − otherEntries. */
  entryDelta: number;
  dayDelta: number;
}

/** Latest instance of a kind beside the previous one with writing. */
export interface SeasonKindComparison {
  kind: SeasonKind;
  label: string;
  latestLabel: string;
  previousLabel: string;
  latestEntries: number;
  latestDays: number;
  previousEntries: number;
  previousDays: number;
  entryDelta: number;
  dayDelta: number;
}

export interface SeasonAnniversary {
  id: string;
  dateKey: string;
  seasonLabel: string;
  /** Whole years before today's year. */
  yearsAgo: number;
  words: number;
}

export interface SeasonDeclaredStats {
  /** Entries carrying any declared season mark. */
  markedEntries: number;
  unmarkedEntries: number;
  /** Entries the writer explicitly marked season: false. */
  explicitOff: number;
  matchesCalendar: number;
  differsFromCalendar: number;
  customWord: number;
  /** Declared kinds counted, in cycle order. */
  declaredKinds: Array<{ kind: SeasonKind; label: string; entries: number }>;
  customDeclared: SeasonLabelTrace[];
  phases: Array<{ phase: SeasonPhase; label: string; entries: number }>;
  customPhases: SeasonLabelTrace[];
  names: SeasonLabelTrace[];
  namesOmitted: number;
  markers: SeasonLabelTrace[];
  markersOmitted: number;
  distinctMarkers: number;
}

export interface SeasonDepth {
  disclaimer: string;
  /** One-line summary, exclusions stated. */
  label: string;
  today: string;
  hemisphere: SeasonHemisphere;
  system: SeasonSystem;
  totalEntries: number;
  /** Entries with a usable timestamp. */
  validEntries: number;
  invalidEntries: number;
  /** Private/locked entries counted by existence only. */
  privateExcluded: number;
  /** Readable entries placed in a calendar season. */
  readableEntries: number;
  /** Readable entries dated after today (counted, and stated). */
  futureEntries: number;
  writingDays: number;
  firstDay: string | null;
  lastDay: string | null;
  /** Calendar days from first to last writing day, inclusive count − 1. */
  spanDays: number;
  entriesPerWritingDay: number | null;
  totalWords: number;
  medianWords: number | null;
  current: SeasonCurrent;
  /** Current elapsed stretch vs previous season's opening stretch. */
  vsPreviousSeason: SeasonElapsedComparison;
  /** Current elapsed stretch vs same season last year's opening. */
  vsSameSeasonLastYear: SeasonElapsedComparison;
  /** Season instances first-to-last writing season, zeros included. */
  seasons: SeasonInstanceTrace[];
  seasonsOmitted: number;
  seasonsTruncated: boolean;
  kinds: SeasonKindTrace[];
  months: SeasonMonthUse[];
  years: SeasonYearUse[];
  kindComparisons: SeasonKindComparison[];
  boundaries: SeasonBoundaryStats;
  gaps: SeasonGaps;
  /** Entries on today's month-day in earlier years. */
  anniversaries: SeasonAnniversary[];
  anniversaryEntries: number;
  declared: SeasonDeclaredStats;
  weekdays: SeasonWeekdayUse[];
  hourBands: SeasonHourBandUse[];
  shapes: Array<{ shape: SeasonShape; label: string; entries: number; share: number }>;
  lengthBands: Array<{ id: string; label: string; entries: number; share: number }>;
  moodCoTags: SeasonMoodCoTag[];
  energyRatings: { entries: number; mean: number | null; median: number | null };
  methods: SeasonLabelTrace[];
  /** Unusable marks across readable entries, by mark kind. */
  invalidMarks: Array<{ mark: string; count: number }>;
  truncatedMarks: number;
  extraDeclared: number;
  extraPhases: number;
  profiles: SeasonEntryProfile[];
  profilesOmitted: number;
  /** Gated plain-language observations; empty when data is thin. */
  observations: string[];
}

export interface SeasonDepthOptions extends SeasonCalendarOptions {
  today?: string;
  timeZone?: string;
  maxProfiles?: number;
  maxLabels?: number;
  returnAfterQuietDays?: number;
  boundaryWindowDays?: number;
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
  readableEntries: number,
): SeasonLabelTrace[] {
  return [...map.entries()]
    .map(([label, acc]) => ({
      label,
      entries: acc.entries,
      days: acc.days.size,
      firstDay: acc.firstDay,
      lastDay: acc.lastDay,
      share: shareOf(acc.entries, readableEntries),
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

function countInto(counts: Map<string, number>, labels: Iterable<string>): void {
  for (const label of new Set(labels)) {
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
}

/**
 * Describe readable journal writing across the seasons of the year.
 *
 * Deterministic and order-independent: entries are read in
 * timestamp order (id breaks ties), so shuffling the input changes
 * nothing. Private/locked entries count by existence only and are
 * placed in no season; entries with an unusable timestamp are
 * counted as invalid and excluded. An unusable `today` falls back
 * to the real today in `timeZone`; an unknown `timeZone` falls back
 * to UTC rather than throwing.
 */
export function seasonDepth(
  entries: readonly SeasonEntry[],
  options: SeasonDepthOptions = {},
): SeasonDepth {
  const hemisphere: SeasonHemisphere =
    options.hemisphere === "southern" ? "southern" : "northern";
  const system: SeasonSystem =
    options.system === "astronomical" ? "astronomical" : "meteorological";
  const calendar: SeasonCalendarOptions = { hemisphere, system };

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
  const maxProfiles = clampCap(options.maxProfiles, SEASON_DEPTH_DEFAULT_MAX_PROFILES);
  const maxLabels = clampCap(options.maxLabels, SEASON_DEPTH_DEFAULT_MAX_LABELS);
  const returnAfterQuietDays = Math.max(
    0,
    Math.trunc(
      Number.isFinite(options.returnAfterQuietDays)
        ? (options.returnAfterQuietDays as number)
        : SEASON_DEPTH_DEFAULT_RETURN_QUIET_DAYS,
    ),
  );
  const boundaryWindowDays = Math.min(
    45,
    Math.max(
      1,
      Math.trunc(
        Number.isFinite(options.boundaryWindowDays)
          ? (options.boundaryWindowDays as number)
          : SEASON_DEPTH_DEFAULT_BOUNDARY_WINDOW_DAYS,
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
  let truncatedMarks = 0;
  let extraDeclared = 0;
  let extraPhases = 0;
  const invalidMarkCounts = new Map<string, number>();
  const profilesAll: SeasonEntryProfile[] = [];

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
    const marks = extractSeasonMarks(entry);
    truncatedMarks += marks.truncatedMarks;
    extraDeclared += marks.extraDeclared.length;
    extraPhases += marks.extraPhases.length;
    for (const mark of marks.invalidMarks) {
      invalidMarkCounts.set(mark, (invalidMarkCounts.get(mark) ?? 0) + 1);
    }
    const profile = profileSeasonEntry(entry, { ...calendar, timeZone });
    if (!profile) {
      invalidEntries++;
      continue;
    }
    if (profile.dateKey > today) futureEntries++;
    profilesAll.push(profile);
  }

  const readableEntries = profilesAll.length;
  const validEntries = readableEntries + privateExcluded;
  const writingDayKeys = [...new Set(profilesAll.map((p) => p.dateKey))].sort();
  const writingDays = writingDayKeys.length;
  const firstDay = writingDayKeys[0] ?? null;
  const lastDay = writingDayKeys[writingDayKeys.length - 1] ?? null;
  const spanDays =
    firstDay !== null && lastDay !== null ? daysBetween(firstDay, lastDay) : 0;
  const wordCounts = profilesAll.map((p) => p.text.words);

  // --- season instances, zeros included between first and last ------------
  const profilesBySeason = new Map<string, SeasonEntryProfile[]>();
  for (const profile of profilesAll) {
    const list = profilesBySeason.get(profile.season.key);
    if (list) list.push(profile);
    else profilesBySeason.set(profile.season.key, [profile]);
  }

  const instanceWindows: SeasonWindow[] = [];
  if (firstDay !== null && lastDay !== null) {
    let cursor = seasonForDateKey(firstDay, calendar) as SeasonWindow;
    const lastWindow = seasonForDateKey(lastDay, calendar) as SeasonWindow;
    // Guard is generous; truncation below keeps the most recent.
    let guard = 0;
    while (guard <= MAX_SEASON_INSTANCES + 400) {
      instanceWindows.push(cursor);
      if (cursor.key === lastWindow.key) break;
      cursor = nextSeasonWindow(cursor, calendar);
      guard++;
    }
  }
  const seasonsTruncated = instanceWindows.length > MAX_SEASON_INSTANCES;
  const shownWindows = seasonsTruncated
    ? instanceWindows.slice(instanceWindows.length - MAX_SEASON_INSTANCES)
    : instanceWindows;

  const traceInstance = (window: SeasonWindow): SeasonInstanceTrace => {
    const own = profilesBySeason.get(window.key) ?? [];
    const ownDays = [...new Set(own.map((p) => p.dateKey))].sort();
    const moodCounts = new Map<string, number>();
    const markerCounts = new Map<string, number>();
    for (const profile of own) {
      countInto(moodCounts, profile.moods);
      countInto(markerCounts, profile.markers);
    }
    return {
      ...window,
      entries: own.length,
      days: ownDays.length,
      words: own.reduce((sum, p) => sum + p.text.words, 0),
      medianWords: median(own.map((p) => p.text.words)),
      share: shareOf(own.length, readableEntries),
      dayShare: shareOf(ownDays.length, window.totalDays),
      firstWritingDay: ownDays[0] ?? null,
      lastWritingDay: ownDays[ownDays.length - 1] ?? null,
      declaredMatches: own.filter((p) => p.declarationFit === "matches-calendar").length,
      declaredDiffers: own.filter(
        (p) => p.declarationFit === "differs-from-calendar",
      ).length,
      topMoods: topCounts(moodCounts, 5),
      topMarkers: topCounts(markerCounts, 5),
    };
  };
  const seasons = shownWindows.map(traceInstance);
  const allInstances = instanceWindows.map(traceInstance);

  // --- kinds across years ---------------------------------------------------
  const kinds: SeasonKindTrace[] = SEASON_KINDS.map((kind) => {
    const own = profilesAll.filter((p) => p.season.kind === kind);
    const moodCounts = new Map<string, number>();
    const methodCounts = new Map<string, number>();
    const energyValues: number[] = [];
    for (const profile of own) {
      countInto(moodCounts, profile.moods);
      if (profile.methodId) countInto(methodCounts, [profile.methodId]);
      if (profile.energyRating !== null) energyValues.push(profile.energyRating);
    }
    const ownInstances = allInstances.filter(
      (s) => s.kind === kind && s.entries > 0,
    );
    return {
      kind,
      label: SEASON_KIND_LABELS[kind],
      entries: own.length,
      days: new Set(own.map((p) => p.dateKey)).size,
      words: own.reduce((sum, p) => sum + p.text.words, 0),
      medianWords: median(own.map((p) => p.text.words)),
      share: shareOf(own.length, readableEntries),
      instancesWithWriting: ownInstances.length,
      years: ownInstances.map((s) => s.seasonYear),
      topMoods: topCounts(moodCounts, 5),
      topMethods: topCounts(methodCounts, 5),
      energyRatings: {
        entries: energyValues.length,
        mean: mean(energyValues),
        median: median(energyValues),
      },
    };
  });

  // --- months + years ---------------------------------------------------------
  const months: SeasonMonthUse[] = SEASON_MONTH_LABELS.map((label, index) => {
    const month = index + 1;
    const own = profilesAll.filter(
      (p) => Number(p.dateKey.slice(5, 7)) === month,
    );
    return {
      month,
      label,
      entries: own.length,
      days: new Set(own.map((p) => p.dateKey)).size,
      words: own.reduce((sum, p) => sum + p.text.words, 0),
      share: shareOf(own.length, readableEntries),
      kinds: SEASON_KINDS.map((kind) => ({
        kind,
        entries: own.filter((p) => p.season.kind === kind).length,
      })).filter((k) => k.entries > 0),
    };
  });

  const yearMap = new Map<number, SeasonEntryProfile[]>();
  for (const profile of profilesAll) {
    const year = Number(profile.dateKey.slice(0, 4));
    const list = yearMap.get(year);
    if (list) list.push(profile);
    else yearMap.set(year, [profile]);
  }
  const years: SeasonYearUse[] = [...yearMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([year, own]) => ({
      year,
      entries: own.length,
      days: new Set(own.map((p) => p.dateKey)).size,
      words: own.reduce((sum, p) => sum + p.text.words, 0),
      share: shareOf(own.length, readableEntries),
      seasonsWithWriting: new Set(own.map((p) => p.season.key)).size,
    }));

  // --- current season + elapsed comparisons ----------------------------------
  const currentWindow = seasonForDateKey(today, calendar) as SeasonWindow;
  const elapsedDays = Math.min(
    currentWindow.totalDays,
    Math.max(1, daysBetween(currentWindow.startDay, today) + 1),
  );
  const currentOwn = profilesAll.filter(
    (p) => p.season.key === currentWindow.key && p.dateKey <= today,
  );
  const current: SeasonCurrent = {
    window: currentWindow,
    elapsedDays,
    remainingDays: currentWindow.totalDays - elapsedDays,
    elapsedShare: shareOf(elapsedDays, currentWindow.totalDays),
    entries: currentOwn.length,
    days: new Set(currentOwn.map((p) => p.dateKey)).size,
    words: currentOwn.reduce((sum, p) => sum + p.text.words, 0),
  };

  const elapsedComparison = (other: SeasonWindow): SeasonElapsedComparison => {
    const otherEnd = addDays(other.startDay, elapsedDays - 1);
    const otherOwn = profilesAll.filter(
      (p) => p.dateKey >= other.startDay && p.dateKey <= otherEnd,
    );
    const otherDays = new Set(otherOwn.map((p) => p.dateKey)).size;
    return {
      otherLabel: other.label,
      otherKey: other.key,
      comparedDays: elapsedDays,
      currentEntries: current.entries,
      currentDays: current.days,
      otherEntries: otherOwn.length,
      otherDays,
      entryDelta: current.entries - otherOwn.length,
      dayDelta: current.days - otherDays,
    };
  };
  const vsPreviousSeason = elapsedComparison(
    previousSeasonWindow(currentWindow, calendar),
  );
  const vsSameSeasonLastYear = elapsedComparison(
    seasonWindowFor(currentWindow.kind, currentWindow.seasonYear - 1, calendar),
  );

  // --- latest vs previous instance per kind -----------------------------------
  const kindComparisons: SeasonKindComparison[] = SEASON_KINDS.flatMap((kind) => {
    const own = allInstances.filter((s) => s.kind === kind && s.entries > 0);
    if (own.length < 2) return [];
    const latest = own[own.length - 1];
    const previous = own[own.length - 2];
    return [
      {
        kind,
        label: SEASON_KIND_LABELS[kind],
        latestLabel: latest.label,
        previousLabel: previous.label,
        latestEntries: latest.entries,
        latestDays: latest.days,
        previousEntries: previous.entries,
        previousDays: previous.days,
        entryDelta: latest.entries - previous.entries,
        dayDelta: latest.days - previous.days,
      },
    ];
  });

  // --- boundaries ---------------------------------------------------------------
  const boundaryList: SeasonBoundary[] = [];
  for (let i = 1; i < instanceWindows.length; i++) {
    const incoming = instanceWindows[i];
    const outgoing = instanceWindows[i - 1];
    const beforeFrom = addDays(incoming.startDay, -boundaryWindowDays);
    const afterTo = addDays(incoming.startDay, boundaryWindowDays - 1);
    const before = profilesAll.filter(
      (p) => p.dateKey >= beforeFrom && p.dateKey < incoming.startDay,
    );
    const after = profilesAll.filter(
      (p) => p.dateKey >= incoming.startDay && p.dateKey <= afterTo,
    );
    boundaryList.push({
      boundaryDay: incoming.startDay,
      fromLabel: outgoing.label,
      toLabel: incoming.label,
      entriesBefore: before.length,
      daysBefore: new Set(before.map((p) => p.dateKey)).size,
      entriesAfter: after.length,
      daysAfter: new Set(after.map((p) => p.dateKey)).size,
    });
  }
  const boundaries: SeasonBoundaryStats = {
    windowDays: boundaryWindowDays,
    boundaries: boundaryList,
    totalEntriesBefore: boundaryList.reduce((sum, b) => sum + b.entriesBefore, 0),
    totalEntriesAfter: boundaryList.reduce((sum, b) => sum + b.entriesAfter, 0),
    boundariesWithWritingBothSides: boundaryList.filter(
      (b) => b.entriesBefore > 0 && b.entriesAfter > 0,
    ).length,
  };

  // --- gaps + returns -------------------------------------------------------------
  const boundaryDays = new Set(instanceWindows.slice(1).map((w) => w.startDay));
  const gapDays: number[] = [];
  const returns: SeasonReturn[] = [];
  let longestQuiet: SeasonReturn | null = null;
  let nextDay = 0;
  let quiet1To6 = 0;
  let quiet7To29 = 0;
  let quiet30Plus = 0;
  let boundaryCrossingGaps = 0;
  for (let i = 1; i < writingDayKeys.length; i++) {
    const gap = daysBetween(writingDayKeys[i - 1], writingDayKeys[i]);
    const quietDays = gap - 1;
    gapDays.push(gap);
    if (quietDays === 0) nextDay++;
    else if (quietDays <= 6) quiet1To6++;
    else if (quietDays <= 29) quiet7To29++;
    else quiet30Plus++;
    // A boundary strictly inside (after, returnedOn] was crossed
    // during the quiet stretch or on the return day itself.
    let crossedBoundary = false;
    for (const boundaryDay of boundaryDays) {
      if (boundaryDay > writingDayKeys[i - 1] && boundaryDay <= writingDayKeys[i]) {
        crossedBoundary = true;
        break;
      }
    }
    if (crossedBoundary) boundaryCrossingGaps++;
    const stretch: SeasonReturn = {
      returnedOn: writingDayKeys[i],
      after: writingDayKeys[i - 1],
      quietDays,
      crossedBoundary,
    };
    if (longestQuiet === null || quietDays > longestQuiet.quietDays) {
      longestQuiet = stretch;
    }
    if (quietDays >= returnAfterQuietDays && quietDays > 0) returns.push(stretch);
  }
  const gaps: SeasonGaps = {
    betweenWritingDays: gapDays.length,
    nextDay,
    quiet1To6,
    quiet7To29,
    quiet30Plus,
    medianGapDays: median(gapDays),
    meanGapDays: mean(gapDays),
    longestQuiet: longestQuiet !== null && longestQuiet.quietDays > 0 ? longestQuiet : null,
    returnAfterQuietDays,
    returns,
    boundaryCrossingGaps,
    daysSinceLastWriting:
      lastDay !== null && lastDay <= today ? daysBetween(lastDay, today) : null,
  };

  // --- anniversaries ----------------------------------------------------------------
  const todayMonthDay = today.slice(5);
  const todayYear = Number(today.slice(0, 4));
  const anniversaryProfiles = profilesAll
    .filter(
      (p) =>
        p.dateKey.slice(5) === todayMonthDay &&
        Number(p.dateKey.slice(0, 4)) < todayYear,
    )
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey) || a.id.localeCompare(b.id));
  const anniversaries: SeasonAnniversary[] = anniversaryProfiles
    .slice(0, MAX_ANNIVERSARIES)
    .map((p) => ({
      id: p.id,
      dateKey: p.dateKey,
      seasonLabel: p.season.label,
      yearsAgo: todayYear - Number(p.dateKey.slice(0, 4)),
      words: p.text.words,
    }));

  // --- declared marks -----------------------------------------------------------------
  const customDeclaredAccum = new Map<string, LabelAccum>();
  const customPhaseAccum = new Map<string, LabelAccum>();
  const nameAccum = new Map<string, LabelAccum>();
  const markerAccum = new Map<string, LabelAccum>();
  let markedEntries = 0;
  let explicitOff = 0;
  for (const profile of profilesAll) {
    if (profile.source === "explicit-off") explicitOff++;
    else if (profile.source !== "none") markedEntries++;
    if (profile.customDeclared) {
      accumulateLabel(customDeclaredAccum, profile.customDeclared, profile.dateKey);
    }
    if (profile.customPhase) {
      accumulateLabel(customPhaseAccum, profile.customPhase, profile.dateKey);
    }
    for (const name of profile.names) accumulateLabel(nameAccum, name, profile.dateKey);
    for (const marker of profile.markers) {
      accumulateLabel(markerAccum, marker, profile.dateKey);
    }
  }
  const namesAll = labelTraces(nameAccum, readableEntries);
  const markersAll = labelTraces(markerAccum, readableEntries);
  const declared: SeasonDeclaredStats = {
    markedEntries,
    unmarkedEntries: readableEntries - markedEntries - explicitOff,
    explicitOff,
    matchesCalendar: profilesAll.filter(
      (p) => p.declarationFit === "matches-calendar",
    ).length,
    differsFromCalendar: profilesAll.filter(
      (p) => p.declarationFit === "differs-from-calendar",
    ).length,
    customWord: profilesAll.filter((p) => p.declarationFit === "custom-word").length,
    declaredKinds: SEASON_KINDS.map((kind) => ({
      kind,
      label: SEASON_KIND_LABELS[kind],
      entries: profilesAll.filter((p) => p.declaredKind === kind).length,
    })),
    customDeclared: labelTraces(customDeclaredAccum, readableEntries).slice(0, maxLabels),
    phases: SEASON_PHASES.map((phase) => ({
      phase,
      label: SEASON_PHASE_LABELS[phase],
      entries: profilesAll.filter((p) => p.phase === phase).length,
    })),
    customPhases: labelTraces(customPhaseAccum, readableEntries).slice(0, maxLabels),
    names: namesAll.slice(0, maxLabels),
    namesOmitted: namesAll.length - Math.min(namesAll.length, maxLabels),
    markers: markersAll.slice(0, maxLabels),
    markersOmitted: markersAll.length - Math.min(markersAll.length, maxLabels),
    distinctMarkers: markersAll.length,
  };

  // --- weekdays, hour bands, text shape, moods, methods --------------------------------
  const weekdays: SeasonWeekdayUse[] = SEASON_WEEKDAY_LABELS.map((label, weekday) => {
    const own = profilesAll.filter((p) => p.weekday === weekday);
    return {
      weekday: weekday as SeasonWeekday,
      label,
      entries: own.length,
      days: new Set(own.map((p) => p.dateKey)).size,
      share: shareOf(own.length, readableEntries),
    };
  });
  const hourBands: SeasonHourBandUse[] = SEASON_HOUR_BANDS.map((band) => {
    const own = profilesAll.filter((p) => p.hourBand === band.id);
    return {
      band: band.id,
      label: band.label,
      entries: own.length,
      days: new Set(own.map((p) => p.dateKey)).size,
      share: shareOf(own.length, readableEntries),
    };
  });
  const shapes = (Object.keys(SEASON_SHAPE_LABELS) as SeasonShape[]).map((shape) => {
    const count = profilesAll.filter((p) => p.text.shape === shape).length;
    return {
      shape,
      label: SEASON_SHAPE_LABELS[shape],
      entries: count,
      share: shareOf(count, readableEntries),
    };
  });
  const lengthBands = SEASON_LENGTH_BANDS.map((band) => {
    const count = profilesAll.filter((p) => p.text.lengthBand === band.id).length;
    return {
      id: band.id,
      label: band.label,
      entries: count,
      share: shareOf(count, readableEntries),
    };
  });

  const moodCounts = new Map<string, number>();
  const energyValues: number[] = [];
  const methodAccum = new Map<string, LabelAccum>();
  for (const profile of profilesAll) {
    countInto(moodCounts, profile.moods);
    if (profile.energyRating !== null) energyValues.push(profile.energyRating);
    if (profile.methodId) accumulateLabel(methodAccum, profile.methodId, profile.dateKey);
  }
  const moodCoTags: SeasonMoodCoTag[] = [...moodCounts.entries()]
    .map(([mood, count]) => ({
      mood,
      entries: count,
      share: shareOf(count, readableEntries),
    }))
    .sort((a, b) => b.entries - a.entries || a.mood.localeCompare(b.mood))
    .slice(0, maxLabels);

  // --- profiles (most recent kept) -------------------------------------------------------
  const profilesByRecency = [...profilesAll].sort(
    (a, b) =>
      b.dateKey.localeCompare(a.dateKey) ||
      b.hour - a.hour ||
      a.id.localeCompare(b.id),
  );
  const profiles = profilesByRecency.slice(0, maxProfiles);

  // --- gated observations ------------------------------------------------------------------
  const observations: string[] = [];
  const topKind = [...kinds].sort((a, b) => b.entries - a.entries)[0];
  if (readableEntries >= 8 && topKind && topKind.entries >= 4) {
    observations.push(
      `${topKind.label} holds the most entries so far: ${topKind.entries} of ` +
        `${readableEntries} readable entries, across ${topKind.days} writing ` +
        `days and ${topKind.instancesWithWriting} ` +
        `${topKind.label.toLowerCase()} season` +
        `${topKind.instancesWithWriting === 1 ? "" : "s"}.`,
    );
  }
  const canonicalDeclared = declared.matchesCalendar + declared.differsFromCalendar;
  if (canonicalDeclared >= 5) {
    observations.push(
      `Of ${canonicalDeclared} entries declaring one of the four season ` +
        `kinds, ${declared.matchesCalendar} name the calendar season they ` +
        `were written in and ${declared.differsFromCalendar} name a ` +
        `different one, as declared.`,
    );
  }
  if (declared.markers.length > 0 && declared.markers[0].entries >= 2 && markedEntries >= 5) {
    observations.push(
      `The seasonal marker noted most often is “${declared.markers[0].label}”: ` +
        `${declared.markers[0].entries} entries across ` +
        `${declared.markers[0].days} days (${declared.markers[0].firstDay} ` +
        `to ${declared.markers[0].lastDay}).`,
    );
  }
  if (boundaryList.length >= 3) {
    observations.push(
      `Across ${boundaryList.length} season boundaries in range, ` +
        `${boundaries.totalEntriesBefore} entries fall in the ` +
        `${boundaryWindowDays} days before a boundary and ` +
        `${boundaries.totalEntriesAfter} in the ${boundaryWindowDays} days ` +
        `from a boundary onward.`,
    );
  }
  if (gaps.returns.length > 0 && writingDays >= 5) {
    observations.push(
      `${gaps.returns.length} return${gaps.returns.length === 1 ? "" : "s"} ` +
        `to writing followed a quiet stretch of at least ` +
        `${returnAfterQuietDays} days; those days added to the total the ` +
        `same as any others.`,
    );
  }
  if (anniversaryProfiles.length > 0 && readableEntries >= 5) {
    observations.push(
      `${anniversaryProfiles.length} ` +
        `${anniversaryProfiles.length === 1 ? "entry was" : "entries were"} ` +
        `written on this month and day in earlier years, most recently ` +
        `${anniversaryProfiles[0].dateKey}.`,
    );
  }

  const seasonsWithWriting = allInstances.filter((s) => s.entries > 0).length;
  const labelParts: string[] = [
    readableEntries === 0
      ? "No readable entries to place in a season yet."
      : `${readableEntries} readable ${readableEntries === 1 ? "entry" : "entries"} ` +
        `across ${writingDays} writing ${writingDays === 1 ? "day" : "days"} ` +
        `and ${seasonsWithWriting} ${seasonsWithWriting === 1 ? "season" : "seasons"}` +
        (declared.distinctMarkers > 0
          ? `, noting ${declared.distinctMarkers} seasonal ` +
            `${declared.distinctMarkers === 1 ? "marker" : "markers"}.`
          : "."),
  ];
  if (privateExcluded > 0) {
    labelParts.push(
      `${privateExcluded} private ${privateExcluded === 1 ? "entry was" : "entries were"} ` +
        `counted by existence only and placed in no season.`,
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
      `${futureEntries} readable ${futureEntries === 1 ? "entry is" : "entries are"} ` +
        `dated after today and counted as written.`,
    );
  }

  return {
    disclaimer: SEASON_DEPTH_DISCLAIMER,
    label: labelParts.join(" "),
    today,
    hemisphere,
    system,
    totalEntries: entries.length,
    validEntries,
    invalidEntries,
    privateExcluded,
    readableEntries,
    futureEntries,
    writingDays,
    firstDay,
    lastDay,
    spanDays,
    entriesPerWritingDay:
      writingDays > 0 ? round2(readableEntries / writingDays) : null,
    totalWords: wordCounts.reduce((sum, v) => sum + v, 0),
    medianWords: median(wordCounts),
    current,
    vsPreviousSeason,
    vsSameSeasonLastYear,
    seasons,
    seasonsOmitted: instanceWindows.length - seasons.length,
    seasonsTruncated,
    kinds,
    months,
    years,
    kindComparisons,
    boundaries,
    gaps,
    anniversaries,
    anniversaryEntries: anniversaryProfiles.length,
    declared,
    weekdays,
    hourBands,
    shapes,
    lengthBands,
    moodCoTags,
    energyRatings: {
      entries: energyValues.length,
      mean: mean(energyValues),
      median: median(energyValues),
    },
    methods: labelTraces(methodAccum, readableEntries).slice(0, maxLabels),
    invalidMarks: [...invalidMarkCounts.entries()]
      .map(([mark, count]) => ({ mark, count }))
      .sort((a, b) => b.count - a.count || a.mark.localeCompare(b.mark)),
    truncatedMarks,
    extraDeclared,
    extraPhases,
    profiles,
    profilesOmitted: profilesAll.length - profiles.length,
    observations,
  };
}

// ---------------------------------------------------------------------------
// chart data + plain text
// ---------------------------------------------------------------------------

export interface SeasonChartBar {
  label: string;
  value: number;
  /** Value as a share of the largest bar in its series, 0–1. */
  fraction: number;
}

export interface SeasonChart {
  kinds: SeasonChartBar[];
  seasons: SeasonChartBar[];
  months: SeasonChartBar[];
  weekdays: SeasonChartBar[];
  markers: SeasonChartBar[];
  declaredPhases: SeasonChartBar[];
}

function bars(items: Array<{ label: string; value: number }>): SeasonChartBar[] {
  const max = items.reduce((m, item) => Math.max(m, item.value), 0);
  return items.map((item) => ({
    label: item.label,
    value: item.value,
    fraction: max > 0 ? round4(item.value / max) : 0,
  }));
}

/** Bar-chart-ready series derived from a SeasonDepth. Pure. */
export function seasonDepthChart(depth: SeasonDepth): SeasonChart {
  return {
    kinds: bars(depth.kinds.map((k) => ({ label: k.label, value: k.entries }))),
    seasons: bars(depth.seasons.map((s) => ({ label: s.label, value: s.entries }))),
    months: bars(
      depth.months.map((m) => ({ label: m.label.slice(0, 3), value: m.entries })),
    ),
    // Monday-first for display; weekday numbers stay 0=Sunday.
    weekdays: bars(
      [1, 2, 3, 4, 5, 6, 0].map((weekday) => {
        const use = depth.weekdays[weekday];
        return { label: use.label, value: use.entries };
      }),
    ),
    markers: bars(
      depth.declared.markers.map((m) => ({ label: m.label, value: m.entries })),
    ),
    declaredPhases: bars(
      depth.declared.phases.map((p) => ({ label: p.label, value: p.entries })),
    ),
  };
}

/** Plain-text summary of a SeasonDepth, sample sizes stated. */
export function seasonDepthText(depth: SeasonDepth): string {
  const lines: string[] = [depth.label, depth.disclaimer];
  lines.push(
    `Current season: ${depth.current.window.label} ` +
      `(${depth.current.window.startDay} to ${depth.current.window.endDay}), ` +
      `day ${depth.current.elapsedDays} of ${depth.current.window.totalDays}, ` +
      `with ${depth.current.entries} entries across ${depth.current.days} ` +
      `writing days so far.`,
  );
  if (depth.readableEntries === 0) return lines.join("\n");

  lines.push(
    `Readable entries: ${depth.readableEntries} across ${depth.writingDays} ` +
      `writing days from ${depth.firstDay} to ${depth.lastDay}.`,
  );
  lines.push(
    "By season kind: " +
      depth.kinds
        .map((k) => `${k.label.toLowerCase()} (${k.entries} entries, ${k.days} days)`)
        .join("; ") +
      ".",
  );
  const writtenSeasons = depth.seasons.filter((s) => s.entries > 0);
  if (writtenSeasons.length > 0) {
    lines.push(
      "Seasons with writing: " +
        writtenSeasons
          .map((s) => `${s.label} (${s.entries} entries, ${s.days} days)`)
          .join("; ") +
        (depth.seasonsOmitted > 0
          ? `; and ${depth.seasonsOmitted} earlier seasons`
          : "") +
        ".",
    );
  }
  if (depth.declared.markedEntries > 0) {
    lines.push(
      `Declared season marks: ${depth.declared.markedEntries} entries, of ` +
        `which ${depth.declared.matchesCalendar} name the calendar season, ` +
        `${depth.declared.differsFromCalendar} name a different one, and ` +
        `${depth.declared.customWord} use your own season word.`,
    );
  }
  if (depth.declared.markers.length > 0) {
    lines.push(
      "Seasonal markers: " +
        depth.declared.markers
          .map((m) => `${m.label} (${m.entries} entries, ${m.days} days)`)
          .join("; ") +
        (depth.declared.markersOmitted > 0
          ? `; and ${depth.declared.markersOmitted} more`
          : "") +
        ".",
    );
  }
  lines.push(
    `Same elapsed stretch, previous season (${depth.vsPreviousSeason.otherLabel}): ` +
      `${depth.vsPreviousSeason.otherEntries} entries in its first ` +
      `${depth.vsPreviousSeason.comparedDays} days, beside ` +
      `${depth.vsPreviousSeason.currentEntries} so far this season.`,
  );
  if (depth.anniversaryEntries > 0) {
    lines.push(
      `Written on this month and day in earlier years: ` +
        `${depth.anniversaryEntries} ` +
        `${depth.anniversaryEntries === 1 ? "entry" : "entries"}.`,
    );
  }
  for (const observation of depth.observations) lines.push(observation);
  return lines.join("\n");
}
