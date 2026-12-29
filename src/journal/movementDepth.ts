/*
 * VersoPad movement depth (wave 29, lane 4) — pure functions, no I/O.
 *
 * Descriptive patterns in the movement, exercise, and walks the
 * writer declared on journal entries: the labels they marked in
 * each of those three namespaces, labels declared together, the
 * order of primary movement marks through entries, runs and quiet
 * gaps between days that carry a movement, exercise, or walk mark,
 * breadth across months and years, recent windows beside the
 * windows before them, and returns to declaring a movement after a
 * quiet stretch.
 *
 * Writer-declared only, by design:
 * - Movement exists here only when the writer marked it: a
 *   `movement` / `movements` / `declaredMovement(s)` / `exercise` /
 *   `exercises` / `declaredExercise(s)` / `walk` / `walks` /
 *   `declaredWalk(s)` field, or a `movement:` / `exercise:` /
 *   `walk:` tag (a bare `movement`, `exercise`, or `walk` tag is a
 *   mark with no detail). Titles and body text are NEVER scanned:
 *   an entry describing a long hike, with no mark, is an unmarked
 *   entry here, whatever it describes. A bare tag like `running`,
 *   `gym`, or `walked` is an ordinary tag, not a movement mark —
 *   only the namespaced spellings above count.
 * - The three namespaces keep their own meaning and none is derived
 *   from another. `movement:` declares movement labels as the
 *   writer wrote them, `exercise:` declares exercise labels, and
 *   `walk:` declares walk labels (a route, a place, a name for the
 *   walk — whatever the writer chose). A walk label never also
 *   declares a movement or an exercise, an exercise label never
 *   also declares a movement, and the hour an entry was written
 *   never implies any of them: writing-hour bands describe when
 *   entries were written, not when anything happened.
 * - Nothing is inferred about the movement itself. Labels are
 *   counted as written (light normalization only: case, spacing,
 *   hyphens); near-miss labels are never merged on suspicion, no
 *   kind, intensity, or category is derived from a label, and extra
 *   fields a caller passes (duration, distance, heart rate, …) are
 *   ignored, not copied into any result. There is no canonical
 *   vocabulary in this module at all: folding a writer's word into
 *   a category would be inference.
 * - No health claim, and no grading, anywhere. There is no score,
 *   no ranking of movements by worth, no notion of enough or not
 *   enough, and no claim about what any movement does to the
 *   writer. Frequency describes marks only: a movement declared
 *   often is declared often, and that is not read as a preference.
 *   The order of movement marks describes the order of marks, not
 *   a record of everything that happened between entries. A day
 *   with no mark says nothing about that day.
 * - No schedule and nothing to keep up: declared days add up and
 *   stay counted, a quiet stretch with no mark subtracts nothing,
 *   and declaring again after a long gap is counted as a return. A
 *   run is consecutive calendar days each carrying a mark — a
 *   description of the marks, not a target.
 * - Private means private, as in the other depth modules: a private
 *   or locked entry contributes an existence count only. Its marks,
 *   tags, and text are never read, and every exclusion is counted
 *   and stated in the returned label, never silent.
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
  type JournalEntry,
} from "./journal";

export const MOVEMENT_DEPTH_DISCLAIMER =
  "These patterns only arrange the movement, exercise, and walk marks " +
  "you declared yourself. They do not read your entries for movement, " +
  "infer anything about an activity from its name, or assess it in any way.";

/** Default safety cap on shown per-entry profiles; most recent kept. */
export const MOVEMENT_DEPTH_DEFAULT_MAX_PROFILES = 200;
/** Default safety cap on shown movement traces; most-declared kept. */
export const MOVEMENT_DEPTH_DEFAULT_MAX_MOVEMENTS = 48;
/** Default safety cap on shown labels (exercise labels, walk labels). */
export const MOVEMENT_DEPTH_DEFAULT_MAX_LABELS = 24;
/** Quiet days before declaring again counts as a return. */
export const MOVEMENT_DEPTH_DEFAULT_RETURN_QUIET_DAYS = 30;
/** Length of the recent window compared with the window before it. */
export const MOVEMENT_DEPTH_DEFAULT_WINDOW_DAYS = 30;
/** Marked entries a pattern needs before an observation describes it. */
export const MOVEMENT_DEPTH_MIN_OBSERVATION_SAMPLE = 5;

/** Movement labels declared on a single entry at most; extras counted. */
const MAX_MOVEMENTS_PER_ENTRY = 16;
const MAX_EXERCISES_PER_ENTRY = 12;
const MAX_WALKS_PER_ENTRY = 8;
/** Longest writer label kept (labels can be short phrases). */
const MAX_MOVEMENT_LABEL_LENGTH = 80;
/** Safety caps on shown month / route / return / pair rows. */
const MAX_MONTH_ROWS = 240;
const MAX_ROUTE_ROWS = 48;
const MAX_RETURN_ROWS = 24;
const MAX_PAIR_ROWS = 48;
const MAX_NEW_MOVEMENTS_PER_PERIOD = 24;

/** The three declaration namespaces, each kept as its own meaning. */
export type MovementKind = "movement" | "exercise" | "walk";

export const MOVEMENT_KINDS: readonly MovementKind[] = Object.freeze([
  "movement",
  "exercise",
  "walk",
]);

export const MOVEMENT_KIND_LABELS: Readonly<Record<MovementKind, string>> =
  Object.freeze({
    movement: "Movement",
    exercise: "Exercise",
    walk: "Walk",
  });

// ---------------------------------------------------------------------------
// writer labels
// ---------------------------------------------------------------------------

/**
 * Normalize a writer's movement, exercise, or walk label: lowercase,
 * spaces and underscores become hyphens, a leading `#` is dropped,
 * other punctuation is dropped. Returns null for empty, over-long,
 * or punctuation-only input. The words themselves are never judged,
 * merged, or reworded — "morning-stretch" and "stretch" stay two
 * labels until the writer uses one spelling.
 */
export function normalizeMovementLabel(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const label = raw
    .trim()
    .replace(/^#+/, "")
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{N}-]/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (!label || label.length > MAX_MOVEMENT_LABEL_LENGTH) return null;
  return label;
}

/**
 * A display form of a normalized label ("river-loop" reads as
 * "River loop"). Display only: the normalized label is the
 * identity, and this form is never parsed back.
 */
export function displayMovementLabel(label: string): string {
  const normalized = normalizeMovementLabel(label);
  if (!normalized) return "";
  const words = normalized.split("-").join(" ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// ---------------------------------------------------------------------------
// writing-hour bands + weekdays (when entries were written, not moved)
// ---------------------------------------------------------------------------

export type MovementWritingHourBand =
  | "overnight"
  | "early-morning"
  | "morning"
  | "midday"
  | "afternoon"
  | "evening"
  | "late-evening";

export const MOVEMENT_WRITING_HOUR_BANDS: ReadonlyArray<{
  id: MovementWritingHourBand;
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

/** Writing-hour band for a local hour 0–23 (out-of-range wraps). */
export function movementWritingHourBandForHour(
  hour: number,
): MovementWritingHourBand {
  const h = Number.isFinite(hour) ? ((Math.trunc(hour) % 24) + 24) % 24 : 0;
  for (const band of MOVEMENT_WRITING_HOUR_BANDS) {
    if (h >= band.fromHour && h <= band.toHour) return band.id;
  }
  return "overnight";
}

/** Local hour (0–23) of a timestamp in `timeZone`. */
export function movementLocalHour(timestamp: number, timeZone?: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(timestamp));
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  return Number.isFinite(hour) ? hour % 24 : 0;
}

export type MovementWeekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const MOVEMENT_WEEKDAY_LABELS: readonly string[] = Object.freeze([
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
]);

/** Weekday (0=Sunday) of a YYYY-MM-DD date key. */
export function movementWeekdayOf(key: string): MovementWeekday {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() as MovementWeekday;
}

// ---------------------------------------------------------------------------
// input contract: writer-declared movement, exercise, and walk marks
// ---------------------------------------------------------------------------

/**
 * An entry as movement depth reads it. Every movement field is
 * optional and writer-applied; the same marks can arrive as
 * namespaced tags instead (see extractMovementMarks). Titles and
 * body text are never scanned for marks. There are deliberately no
 * duration, distance, or body fields in this contract: the movement
 * here is what the writer declared, in the words they declared it,
 * and nothing here assesses it or them.
 */
export interface MovementEntry extends JournalEntry {
  /** True marks a movement entry with no detail; a string (or list)
   *  declares movement label(s); false turns movement marks off. */
  movement?: boolean | string | readonly string[];
  /** Declared movement labels ("morning stretch", "dancing", …). */
  movements?: readonly string[];
  declaredMovement?: string | readonly string[];
  declaredMovements?: readonly string[];
  /** True marks an exercise entry with no detail; a string (or list)
   *  declares exercise label(s); false turns movement marks off. */
  exercise?: boolean | string | readonly string[];
  exercises?: readonly string[];
  declaredExercise?: string | readonly string[];
  declaredExercises?: readonly string[];
  /** True marks a walk entry with no detail; a string (or list)
   *  declares walk label(s) — a route or name as the writer calls
   *  it; false turns movement marks off entirely. */
  walk?: boolean | string | readonly string[];
  walks?: readonly string[];
  declaredWalk?: string | readonly string[];
  declaredWalks?: readonly string[];
}

export type MovementMarkSource =
  | "field"
  | "tag"
  | "field-and-tag"
  | "explicit-off"
  | "private"
  | "none";

/** The writer-declared movement, exercise, and walk marks on one entry. */
export interface MovementMarks {
  /** True when a usable mark (or a bare mark) was declared. */
  isMarked: boolean;
  source: MovementMarkSource;
  /** Declared movement labels, deduplicated, in the order marked.
   *  First is primary. Kept as written; never categorized. */
  movements: string[];
  /** The first declared movement label, or null when none. */
  primaryMovement: string | null;
  /** Declared exercise labels, in order marked. An exercise label
   *  is not also a movement label. */
  exercises: string[];
  primaryExercise: string | null;
  /** Declared walk labels, in order marked. A walk label is not
   *  also a movement or exercise label. */
  walks: string[];
  primaryWalk: string | null;
  /** Namespaces the writer declared here, by label or bare mark,
   *  in movement / exercise / walk order. */
  declaredKinds: MovementKind[];
  /** True when a bare `movement` / `exercise` / `walk` mark was declared. */
  bareMark: boolean;
  /** Namespaces declared with a bare mark and no label in that
   *  namespace, in movement / exercise / walk order. */
  bareKinds: MovementKind[];
  /** Marks that could not be used (empty or over-long), by kind. */
  invalidMarks: string[];
  /** Marks past the per-entry safety caps, counted, never silent. */
  truncatedMarks: number;
  /** True when the entry is private/locked and nothing was read. */
  withheldPrivate: boolean;
}

const emptyMarks = (
  source: MovementMarkSource,
  withheldPrivate: boolean,
): MovementMarks => ({
  isMarked: false,
  source,
  movements: [],
  primaryMovement: null,
  exercises: [],
  primaryExercise: null,
  walks: [],
  primaryWalk: null,
  declaredKinds: [],
  bareMark: false,
  bareKinds: [],
  invalidMarks: [],
  truncatedMarks: 0,
  withheldPrivate,
});

/** A tag a UI can store for a declared movement label (or a bare mark). */
export function movementTagFor(movement?: string): string | null {
  if (movement === undefined) return "movement";
  const label = normalizeMovementLabel(movement);
  return label ? `movement:${label}` : null;
}

/** A tag a UI can store for a declared exercise label (or a bare mark). */
export function exerciseTagFor(exercise?: string): string | null {
  if (exercise === undefined) return "exercise";
  const label = normalizeMovementLabel(exercise);
  return label ? `exercise:${label}` : null;
}

/** A tag a UI can store for a declared walk label (or a bare mark). */
export function walkTagFor(walk?: string): string | null {
  if (walk === undefined) return "walk";
  const label = normalizeMovementLabel(walk);
  return label ? `walk:${label}` : null;
}

/**
 * Read the writer-declared movement, exercise, and walk marks from
 * one entry.
 *
 * Fields and tags are both honored and merged (labels deduplicated
 * in marked order, fields first). The three namespaces never imply
 * one another: `walk:river-loop` declares no movement and no
 * exercise, `exercise:wall-sit` declares no movement, and
 * `movement:walking` is a movement label because the writer put it
 * in that namespace. A private/locked entry returns empty marks
 * with `withheldPrivate` set — its fields and tags are not read at
 * all. An explicit `movement: false`, `exercise: false`, or
 * `walk: false` field turns movement marks off and overrides every
 * other mark. Titles, body text, and any extra fields are never
 * consulted.
 */
export function extractMovementMarks(entry: MovementEntry): MovementMarks {
  if (isPrivateForAnalytics(entry)) return emptyMarks("private", true);
  if (
    entry.movement === false ||
    entry.exercise === false ||
    entry.walk === false
  ) {
    return emptyMarks("explicit-off", false);
  }

  const marks = emptyMarks("none", false);
  const bareDeclared = new Set<MovementKind>();
  let sawField = false;
  let sawTag = false;

  const lists: Record<MovementKind, string[]> = {
    movement: marks.movements,
    exercise: marks.exercises,
    walk: marks.walks,
  };
  const caps: Record<MovementKind, number> = {
    movement: MAX_MOVEMENTS_PER_ENTRY,
    exercise: MAX_EXERCISES_PER_ENTRY,
    walk: MAX_WALKS_PER_ENTRY,
  };
  const pushLabel = (kind: MovementKind, raw: unknown): void => {
    const label = normalizeMovementLabel(raw);
    if (!label) {
      marks.invalidMarks.push(kind);
      return;
    }
    const list = lists[kind];
    if (list.includes(label)) return;
    if (list.length >= caps[kind]) {
      marks.truncatedMarks++;
      return;
    }
    list.push(label);
  };
  const pushMany = (
    kind: MovementKind,
    raw: string | readonly string[],
  ): void => {
    if (typeof raw === "string") pushLabel(kind, raw);
    else for (const value of raw) pushLabel(kind, value);
  };
  const pushField = (
    kind: MovementKind,
    raw: boolean | string | readonly string[] | undefined,
  ): void => {
    if (raw === undefined) return;
    sawField = true;
    if (raw === true) bareDeclared.add(kind);
    else if (raw !== false) pushMany(kind, raw);
  };
  const pushListField = (
    kind: MovementKind,
    raw: string | readonly string[] | undefined,
  ): void => {
    if (raw === undefined) return;
    sawField = true;
    pushMany(kind, raw);
  };

  // Fields first, so field declarations lead the marked order.
  pushField("movement", entry.movement);
  pushListField("movement", entry.movements);
  pushListField("movement", entry.declaredMovement);
  pushListField("movement", entry.declaredMovements);
  pushField("exercise", entry.exercise);
  pushListField("exercise", entry.exercises);
  pushListField("exercise", entry.declaredExercise);
  pushListField("exercise", entry.declaredExercises);
  pushField("walk", entry.walk);
  pushListField("walk", entry.walks);
  pushListField("walk", entry.declaredWalk);
  pushListField("walk", entry.declaredWalks);

  // Then tags, in the order the writer applied them. Only the
  // namespaced spellings count; a bare `running` tag is left alone.
  // A bare `movement` / `exercise` / `walk` tag is a mark with no
  // detail; `movement:` with an empty value is an unusable mark,
  // counted.
  for (const rawTag of entry.tags ?? []) {
    if (typeof rawTag !== "string") continue;
    const tag = rawTag.trim().replace(/^#+/, "");
    const match = /^(movement|exercise|walk)\s*(?:([:=])\s*(.*))?$/i.exec(tag);
    if (!match) continue;
    sawTag = true;
    const kind = match[1].toLowerCase() as MovementKind;
    const value = match[3];
    if (value === undefined) bareDeclared.add(kind);
    else pushLabel(kind, value);
  }

  marks.primaryMovement = marks.movements[0] ?? null;
  marks.primaryExercise = marks.exercises[0] ?? null;
  marks.primaryWalk = marks.walks[0] ?? null;
  marks.declaredKinds = MOVEMENT_KINDS.filter(
    (kind) => lists[kind].length > 0 || bareDeclared.has(kind),
  );
  marks.bareKinds = MOVEMENT_KINDS.filter(
    (kind) => bareDeclared.has(kind) && lists[kind].length === 0,
  );
  marks.bareMark = bareDeclared.size > 0;
  marks.isMarked = marks.declaredKinds.length > 0;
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

/** True when the writer declared a usable movement mark here. */
export function isMovementMarkedEntry(entry: MovementEntry): boolean {
  return extractMovementMarks(entry).isMarked;
}

// ---------------------------------------------------------------------------
// per-entry text profile (structure only, readable entries only)
// ---------------------------------------------------------------------------

export type MovementShape =
  | "empty"
  | "single-line"
  | "paragraphs"
  | "list"
  | "mixed";

export const MOVEMENT_SHAPE_LABELS: Readonly<Record<MovementShape, string>> =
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
 * for entries the writer did not make private. It describes the
 * writing beside a mark, never the movement.
 */
export interface MovementTextProfile {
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
  shape: MovementShape;
  lengthBand: string;
}

export interface MovementLengthBand {
  id: string;
  label: string;
  minWords: number;
  maxWords: number | null;
}

export const MOVEMENT_LENGTH_BANDS: readonly MovementLengthBand[] =
  Object.freeze([
    { id: "empty", label: "Empty", minWords: 0, maxWords: 0 },
    { id: "note", label: "Note (1–49 words)", minWords: 1, maxWords: 49 },
    { id: "short", label: "Short (50–199 words)", minWords: 50, maxWords: 199 },
    { id: "medium", label: "Medium (200–499 words)", minWords: 200, maxWords: 499 },
    { id: "long", label: "Long (500+ words)", minWords: 500, maxWords: null },
  ]);

function lengthBandFor(words: number): string {
  for (const band of MOVEMENT_LENGTH_BANDS) {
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
export function profileMovementText(
  bodyText: string | undefined,
): MovementTextProfile {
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

  let shape: MovementShape;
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

/** One readable entry, profiled: its movement marks and clock facts. */
export interface MovementEntryProfile {
  id: string;
  dateKey: string;
  /** YYYY-MM of the entry's local day. */
  monthKey: string;
  year: number;
  weekday: MovementWeekday;
  /** Local hour the entry was written, 0–23. Writing time only:
   *  it never stands in for when a movement happened. */
  writingHour: number;
  writingHourBand: MovementWritingHourBand;
  isMarked: boolean;
  source: MovementMarkSource;
  movements: string[];
  primaryMovement: string | null;
  exercises: string[];
  primaryExercise: string | null;
  walks: string[];
  primaryWalk: string | null;
  declaredKinds: MovementKind[];
  bareMark: boolean;
  bareKinds: MovementKind[];
  text: MovementTextProfile;
}

export interface MovementProfileOptions {
  timeZone?: string;
}

/**
 * Profile one entry, or null when it is not readable here (private/
 * locked, or a bad timestamp). Unmarked readable entries still
 * profile, with empty marks — the aggregate counts them plainly.
 */
export function profileMovementEntry(
  entry: MovementEntry,
  options: MovementProfileOptions = {},
): MovementEntryProfile | null {
  if (!Number.isFinite(entry.createdAt)) return null;
  if (isPrivateForAnalytics(entry)) return null;
  let key: string;
  let hour: number;
  try {
    key = dateKey(entry.createdAt, options.timeZone);
    hour = movementLocalHour(entry.createdAt, options.timeZone);
  } catch {
    return null;
  }
  const marks = extractMovementMarks(entry);
  return {
    id: entry.id,
    dateKey: key,
    monthKey: key.slice(0, 7),
    year: Number(key.slice(0, 4)),
    weekday: movementWeekdayOf(key),
    writingHour: hour,
    writingHourBand: movementWritingHourBandForHour(hour),
    isMarked: marks.isMarked,
    source: marks.source,
    movements: marks.movements,
    primaryMovement: marks.primaryMovement,
    exercises: marks.exercises,
    primaryExercise: marks.primaryExercise,
    walks: marks.walks,
    primaryWalk: marks.primaryWalk,
    declaredKinds: marks.declaredKinds,
    bareMark: marks.bareMark,
    bareKinds: marks.bareKinds,
    text: profileMovementText(entry.bodyText),
  };
}

function sortedEntries(entries: readonly MovementEntry[]): MovementEntry[] {
  return [...entries].sort(
    (a, b) =>
      (Number.isFinite(a.createdAt) ? a.createdAt : 0) -
        (Number.isFinite(b.createdAt) ? b.createdAt : 0) ||
      String(a.id).localeCompare(String(b.id)),
  );
}

function filterByLabel(
  entries: readonly MovementEntry[],
  kind: MovementKind,
  label: string,
  options: MovementProfileOptions,
): MovementEntryProfile[] {
  const normalized = normalizeMovementLabel(label);
  if (!normalized) return [];
  const listOf = (profile: MovementEntryProfile): string[] =>
    kind === "movement"
      ? profile.movements
      : kind === "exercise"
        ? profile.exercises
        : profile.walks;
  const profiles: MovementEntryProfile[] = [];
  for (const entry of sortedEntries(entries)) {
    const profile = profileMovementEntry(entry, options);
    if (profile && listOf(profile).includes(normalized)) {
      profiles.push(profile);
    }
  }
  return profiles;
}

/**
 * Readable entries declaring one movement label (any position in
 * their movement list), in timestamp order. The word is folded the
 * same way marks are, so "Morning Stretch" finds "morning-stretch".
 * Private entries never appear, even when they carry the mark. An
 * exercise or walk label with the same spelling does not match:
 * the namespace is part of the mark.
 */
export function filterMovementEntries(
  entries: readonly MovementEntry[],
  movement: string,
  options: MovementProfileOptions = {},
): MovementEntryProfile[] {
  return filterByLabel(entries, "movement", movement, options);
}

/** Readable entries declaring one exercise label, in timestamp order. */
export function filterExerciseEntries(
  entries: readonly MovementEntry[],
  exercise: string,
  options: MovementProfileOptions = {},
): MovementEntryProfile[] {
  return filterByLabel(entries, "exercise", exercise, options);
}

/** Readable entries declaring one walk label, in timestamp order. */
export function filterWalkEntries(
  entries: readonly MovementEntry[],
  walk: string,
  options: MovementProfileOptions = {},
): MovementEntryProfile[] {
  return filterByLabel(entries, "walk", walk, options);
}

// ---------------------------------------------------------------------------
// authored prompts (an invitation to mark movement, never a demand)
// ---------------------------------------------------------------------------

export interface MovementPrompt {
  id: string;
  text: string;
}

export const MOVEMENT_PROMPTS: readonly MovementPrompt[] = Object.freeze([
  { id: "movement-name-it", text: "Name a movement from today in the words you call it by." },
  { id: "movement-where", text: "Where were you? Note the place beside the mark." },
  { id: "movement-one-detail", text: "One detail you noticed: a sound, a surface, the light." },
  { id: "movement-company", text: "Who was there, if anyone? A name beside the mark is enough." },
  { id: "movement-route", text: "A walk with a route you know: name the route as you call it." },
  { id: "movement-landmark", text: "One landmark you passed, in a line beside the walk mark." },
  { id: "movement-weather-here", text: "What was the weather doing, where you were? Note it beside the mark." },
  { id: "movement-again", text: "If this movement has appeared before, what is the same? What is different?" },
  { id: "movement-first-time", text: "A first time trying something: mark it, and one line on the moment." },
  { id: "movement-music", text: "Was anything playing? Name the song or the quiet beside the mark." },
  { id: "movement-season-here", text: "What season does this belong to, where you are? Mark it beside that." },
  { id: "movement-memory", text: "A movement from another year that came to mind today: name it as you remember it." },
]);

/**
 * The prompt for a calendar day, chosen deterministically from the
 * date key so every surface agrees. Null for a bad date key.
 */
export function movementPromptForDate(key: string): MovementPrompt | null {
  if (!isDateKey(key)) return null;
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return MOVEMENT_PROMPTS[hash % MOVEMENT_PROMPTS.length];
}

// ---------------------------------------------------------------------------
// descriptive aggregate over a range of entries
// ---------------------------------------------------------------------------

export interface MovementCountRow {
  label: string;
  entries: number;
}

/** One declared movement label, described across its entries. */
export interface MovementTrace {
  /** The writer's movement label, as normalized. Never categorized. */
  movement: string;
  label: string;
  /** Readable entries declaring this movement in any position. */
  entries: number;
  /** Entries where this is the first (primary) declared movement. */
  primaryEntries: number;
  days: number;
  /** Words on entries declaring this movement. An entry declaring
   *  two movements contributes its words to both traces; the
   *  module-level totals count each entry once. Writing beside the
   *  mark only. */
  words: number;
  primaryWords: number;
  medianWords: number | null;
  /** Entries as a share of movement-marked entries, 0–1. */
  shareOfMarked: number;
  /** Entries as a share of entries declaring any movement, 0–1. */
  shareOfMovementEntries: number;
  firstDay: string | null;
  lastDay: string | null;
  /** Calendar days from first to last declaring day. */
  spanDays: number;
  /** Days from the last declaring day to today (negative if future). */
  daysSinceLast: number | null;
  /** Distinct YYYY-MM months declaring this movement. */
  activeMonths: number;
  years: number[];
  /** Entry counts by weekday, Sunday first. */
  weekdayCounts: number[];
  /** Writing-hour bands of declaring entries (writing time only). */
  writingHourBands: Array<{
    band: MovementWritingHourBand;
    label: string;
    entries: number;
  }>;
  /** Exercises declared on the same entries (both declared, or absent). */
  exercises: MovementCountRow[];
  /** Walks declared on the same entries. */
  walks: MovementCountRow[];
  /** Other movements declared on the same entries. */
  pairedMovements: MovementCountRow[];
  /** Declarations after a quiet stretch at/over the return threshold. */
  returns: number;
  /** Longest gap between declaring days, or null with one such day. */
  longestQuietDays: number | null;
}

/** One declared exercise label, described across its entries. */
export interface ExerciseTrace {
  exercise: string;
  label: string;
  entries: number;
  primaryEntries: number;
  days: number;
  words: number;
  shareOfMarked: number;
  shareOfExerciseEntries: number;
  firstDay: string | null;
  lastDay: string | null;
  spanDays: number;
  daysSinceLast: number | null;
  activeMonths: number;
  years: number[];
  weekdayCounts: number[];
  /** Movements declared on the same entries. */
  movements: MovementCountRow[];
  /** Walks declared on the same entries. */
  walks: MovementCountRow[];
  /** Other exercises declared on the same entries. */
  pairedExercises: MovementCountRow[];
  returns: number;
  longestQuietDays: number | null;
}

/** One declared walk label, described across its entries. */
export interface WalkTrace {
  walk: string;
  label: string;
  entries: number;
  primaryEntries: number;
  days: number;
  words: number;
  shareOfMarked: number;
  shareOfWalkEntries: number;
  firstDay: string | null;
  lastDay: string | null;
  spanDays: number;
  daysSinceLast: number | null;
  activeMonths: number;
  years: number[];
  weekdayCounts: number[];
  /** Movements declared on the same entries. */
  movements: MovementCountRow[];
  /** Exercises declared on the same entries. */
  exercises: MovementCountRow[];
  /** Other walks declared on the same entries. */
  pairedWalks: MovementCountRow[];
  returns: number;
  longestQuietDays: number | null;
}

/** A transition between primary movements on consecutive entries. */
export interface MovementRoute {
  from: string;
  to: string;
  /** Consecutive declaring-entry transitions taking this route. */
  transitions: number;
  /** Of those, how many landed on the same calendar day. */
  sameDayTransitions: number;
  firstDay: string;
  lastDay: string;
}

/** Two movements declared on the same entry. */
export interface MovementPair {
  movements: [string, string];
  entries: number;
  days: number;
  firstDay: string;
  lastDay: string;
}

export interface MovementRun {
  movement: string;
  /** Consecutive declaring entries with this primary movement. */
  entries: number;
  firstDay: string;
  lastDay: string;
}

/**
 * Order of the primary movement mark through declaring entries in
 * timestamp order. This describes the order of marks only; it is
 * not a record of everything that happened between entries.
 */
export interface MovementSequence {
  /** Entries declaring a movement, in the sequence. */
  sequenceEntries: number;
  /** Transitions between consecutive declaring entries. */
  transitions: number;
  /** Transitions where the primary movement stayed the same. */
  stays: number;
  /** Transitions where the primary movement changed. */
  changes: number;
  /** Changes landing on the same calendar day as the entry before. */
  sameDayChanges: number;
  /** Changes to a movement declared earlier in the sequence. */
  returnsAfterElsewhere: number;
  distinctPrimaryMovements: number;
  routes: MovementRoute[];
  routesOmitted: number;
  /** Entries declaring two or more movements at once. */
  coDeclaredEntries: number;
  pairs: MovementPair[];
  pairsOmitted: number;
  longestRun: MovementRun | null;
  /** The run the sequence currently ends in. */
  currentRun: MovementRun | null;
}

/** Breadth of declaring: how spread the marks are across movements. */
export interface MovementBreadth {
  distinctMovements: number;
  /** Total movement declarations (an entry can declare several). */
  mentions: number;
  mentionsPerMovementEntry: number | null;
  /** Most-declared movement and its share of mentions, or null.
   *  Frequency of marks only — not a preference, not a grade. */
  mostDeclaredMovement: {
    movement: string;
    entries: number;
    shareOfMentions: number;
  } | null;
  /**
   * Breadth-equivalent number of movements: 1 / sum(share^2) over
   * mention shares. Equals the distinct count when declarations
   * are evenly spread, and sits near 1 when one movement holds
   * nearly all declarations. A description of spread, not a grade.
   */
  breadthEquivalentMovements: number | null;
  /** Movements declared on exactly one entry. */
  singleEntryMovements: number;
  /** Movements declared on two or more distinct days. */
  multiDayMovements: number;
}

/** A run of consecutive calendar days each carrying a mark. */
export interface MovementDeclaredDayRun {
  firstDay: string;
  lastDay: string;
  /** Calendar days in the run. */
  days: number;
  /** Marked entries inside the run. */
  entries: number;
}

/**
 * Runs and quiet gaps between days that carry a movement, exercise,
 * or walk mark. A quiet day here means only that no readable entry
 * that day declared one — it says nothing about the day itself, and
 * nothing is subtracted for it.
 */
export interface MovementDeclaredDays {
  /** Distinct days with at least one marked entry. */
  days: number;
  /** Runs of consecutive declared days, in calendar order. */
  runs: MovementDeclaredDayRun[];
  runsOmitted: number;
  longestRun: MovementDeclaredDayRun | null;
  /** The run ending on the most recent declared day. */
  latestRun: MovementDeclaredDayRun | null;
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

export interface MovementMonthUse {
  /** YYYY-MM. */
  monthKey: string;
  markedEntries: number;
  movementEntries: number;
  exerciseEntries: number;
  walkEntries: number;
  days: number;
  words: number;
  distinctMovements: number;
  distinctExercises: number;
  distinctWalks: number;
  /** Movements first declared in this month (in these entries), capped. */
  newMovements: string[];
  newMovementsOmitted: number;
}

export interface MovementYearUse {
  year: number;
  markedEntries: number;
  movementEntries: number;
  exerciseEntries: number;
  walkEntries: number;
  days: number;
  words: number;
  distinctMovements: number;
  distinctExercises: number;
  distinctWalks: number;
  newMovements: string[];
  newMovementsOmitted: number;
}

/** One side of the recent-vs-prior window comparison. */
export interface MovementWindow {
  startDay: string;
  endDay: string;
  markedEntries: number;
  movementEntries: number;
  exerciseEntries: number;
  walkEntries: number;
  days: number;
  words: number;
  distinctMovements: number;
  distinctExercises: number;
  distinctWalks: number;
  /** Movements first declared inside this window, capped. */
  newMovements: string[];
  newMovementsOmitted: number;
  /** Most-declared movements in the window, capped. */
  mostDeclaredMovements: MovementCountRow[];
}

export interface MovementReturn {
  movement: string;
  /** Day the movement was declared again. */
  returnedOn: string;
  /** Day it was declared before the quiet stretch. */
  previousDay: string;
  quietDays: number;
}

/** Which namespaces were declared together on marked entries. */
export interface MovementKindCombination {
  kinds: MovementKind[];
  entries: number;
  /** Share of marked entries, 0–1, rounded to 4 places. */
  share: number;
}

export interface MovementDepth {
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
  /** Readable entries with a usable movement, exercise, or walk mark. */
  markedEntries: number;
  /** Readable entries with no usable mark. */
  unmarkedEntries: number;
  /** Entries the writer explicitly marked movement/exercise/walk: false. */
  explicitOffEntries: number;
  /** Marked entries declaring at least one movement label. */
  movementEntries: number;
  /** Marked entries declaring at least one exercise label. */
  exerciseEntries: number;
  /** Marked entries declaring at least one walk label. */
  walkEntries: number;
  /** Marked entries with a bare mark and no label in any namespace. */
  bareOnlyEntries: number;
  /** Marked entries declaring more than one namespace. */
  multiKindEntries: number;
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
  movements: MovementTrace[];
  movementsOmitted: number;
  distinctMovements: number;
  breadth: MovementBreadth;
  exercises: ExerciseTrace[];
  exercisesOmitted: number;
  distinctExercises: number;
  walks: WalkTrace[];
  walksOmitted: number;
  distinctWalks: number;
  kindCombinations: MovementKindCombination[];
  sequence: MovementSequence;
  declaredDays: MovementDeclaredDays;
  months: MovementMonthUse[];
  monthsOmitted: number;
  years: MovementYearUse[];
  recentWindow: MovementWindow;
  priorWindow: MovementWindow;
  windowDays: number;
  /** Returns to a movement after a quiet stretch, most recent first. */
  returns: MovementReturn[];
  returnCount: number;
  returnAfterQuietDays: number;
  weekdays: Array<{
    weekday: MovementWeekday;
    label: string;
    markedEntries: number;
    movementEntries: number;
    words: number;
    share: number;
  }>;
  writingHourBands: Array<{
    band: MovementWritingHourBand;
    label: string;
    markedEntries: number;
    movementEntries: number;
    words: number;
    share: number;
  }>;
  shapes: Array<{
    shape: MovementShape;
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
  /** Unusable marks across readable entries, by mark kind. */
  invalidMarks: Array<{ mark: string; count: number }>;
  truncatedMarks: number;
  profiles: MovementEntryProfile[];
  profilesOmitted: number;
  /** Gated plain-language observations; empty when data is thin. */
  observations: string[];
}

export interface MovementDepthOptions {
  today?: string;
  timeZone?: string;
  maxProfiles?: number;
  maxMovements?: number;
  maxLabels?: number;
  returnAfterQuietDays?: number;
  windowDays?: number;
}

const round4 = (value: number): number => Math.round(value * 10_000) / 10_000;
const round2 = (value: number): number => Math.round(value * 100) / 100;
const shareOf = (part: number, whole: number): number =>
  whole > 0 ? round4(part / whole) : 0;
const plural = (count: number, one: string, many: string): string =>
  count === 1 ? one : many;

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
): MovementCountRow[] {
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
  primaryEntries: number;
  days: Set<string>;
  words: number;
  primaryWords: number;
  wordCounts: number[];
  months: Set<string>;
  years: Set<number>;
  weekdayCounts: number[];
  hourBandCounts: Map<MovementWritingHourBand, number>;
  cross: Record<MovementKind, Map<string, number>>;
}

function newAccum(): LabelAccum {
  return {
    entries: 0,
    primaryEntries: 0,
    days: new Set(),
    words: 0,
    primaryWords: 0,
    wordCounts: [],
    months: new Set(),
    years: new Set(),
    weekdayCounts: [0, 0, 0, 0, 0, 0, 0],
    hourBandCounts: new Map(),
    cross: { movement: new Map(), exercise: new Map(), walk: new Map() },
  };
}

function labelsOf(
  profile: MovementEntryProfile,
  kind: MovementKind,
): string[] {
  return kind === "movement"
    ? profile.movements
    : kind === "exercise"
      ? profile.exercises
      : profile.walks;
}

function primaryOf(
  profile: MovementEntryProfile,
  kind: MovementKind,
): string | null {
  return kind === "movement"
    ? profile.primaryMovement
    : kind === "exercise"
      ? profile.primaryExercise
      : profile.primaryWalk;
}

function accumulate(
  acc: LabelAccum,
  profile: MovementEntryProfile,
  ownKind: MovementKind,
  ownLabel: string,
): void {
  acc.entries++;
  acc.days.add(profile.dateKey);
  acc.words += profile.text.words;
  acc.wordCounts.push(profile.text.words);
  acc.months.add(profile.monthKey);
  acc.years.add(profile.year);
  acc.weekdayCounts[profile.weekday]++;
  acc.hourBandCounts.set(
    profile.writingHourBand,
    (acc.hourBandCounts.get(profile.writingHourBand) ?? 0) + 1,
  );
  if (primaryOf(profile, ownKind) === ownLabel) {
    acc.primaryEntries++;
    acc.primaryWords += profile.text.words;
  }
  for (const kind of MOVEMENT_KINDS) {
    countInto(
      acc.cross[kind],
      labelsOf(profile, kind).filter(
        (other) => kind !== ownKind || other !== ownLabel,
      ),
    );
  }
}

/** Returns + longest quiet stretch for one label's declaring days. */
function quietStats(
  ownDaysSorted: readonly string[],
  returnAfterQuietDays: number,
): {
  returns: number;
  longestQuietDays: number | null;
  returnDays: Array<{ returnedOn: string; previousDay: string; quietDays: number }>;
} {
  let returns = 0;
  let longestQuietDays: number | null = null;
  const returnDays: Array<{
    returnedOn: string;
    previousDay: string;
    quietDays: number;
  }> = [];
  for (let i = 1; i < ownDaysSorted.length; i++) {
    const quietDays = daysBetween(ownDaysSorted[i - 1], ownDaysSorted[i]) - 1;
    if (longestQuietDays === null || quietDays > longestQuietDays) {
      longestQuietDays = quietDays;
    }
    if (returnAfterQuietDays > 0 && quietDays >= returnAfterQuietDays) {
      returns++;
      returnDays.push({
        returnedOn: ownDaysSorted[i],
        previousDay: ownDaysSorted[i - 1],
        quietDays,
      });
    }
  }
  return { returns, longestQuietDays, returnDays };
}

const byEntriesThenFirst = (
  a: { entries: number; firstDay: string | null },
  b: { entries: number; firstDay: string | null },
): number =>
  b.entries - a.entries ||
  (a.firstDay ?? "9999").localeCompare(b.firstDay ?? "9999");

interface TraceBase {
  entries: number;
  primaryEntries: number;
  days: number;
  words: number;
  shareOfMarked: number;
  firstDay: string | null;
  lastDay: string | null;
  spanDays: number;
  daysSinceLast: number | null;
  activeMonths: number;
  years: number[];
  weekdayCounts: number[];
  returns: number;
  longestQuietDays: number | null;
}

/**
 * Describe the movement, exercise, and walks the writer declared
 * across entries.
 *
 * Deterministic and order-independent: entries are read in
 * timestamp order (id breaks ties), so shuffling the input changes
 * nothing. Private/locked entries count by existence only and sit
 * in no trace; entries with an unusable timestamp are counted as
 * invalid and excluded. An unusable `today` falls back to the real
 * today in `timeZone`; an unknown `timeZone` falls back to UTC
 * rather than throwing.
 */
export function movementDepth(
  entries: readonly MovementEntry[],
  options: MovementDepthOptions = {},
): MovementDepth {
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
    MOVEMENT_DEPTH_DEFAULT_MAX_PROFILES,
  );
  const maxMovements = clampCap(
    options.maxMovements,
    MOVEMENT_DEPTH_DEFAULT_MAX_MOVEMENTS,
  );
  const maxLabels = clampCap(
    options.maxLabels,
    MOVEMENT_DEPTH_DEFAULT_MAX_LABELS,
  );
  const returnAfterQuietDays = Math.max(
    0,
    Math.trunc(
      Number.isFinite(options.returnAfterQuietDays)
        ? (options.returnAfterQuietDays as number)
        : MOVEMENT_DEPTH_DEFAULT_RETURN_QUIET_DAYS,
    ),
  );
  const windowDays = Math.min(
    366,
    Math.max(
      1,
      Math.trunc(
        Number.isFinite(options.windowDays)
          ? (options.windowDays as number)
          : MOVEMENT_DEPTH_DEFAULT_WINDOW_DAYS,
      ),
    ),
  );

  let invalidEntries = 0;
  let privateExcluded = 0;
  let futureEntries = 0;
  let explicitOffEntries = 0;
  let truncatedMarks = 0;
  const invalidMarkCounts = new Map<string, number>();
  const profilesAll: MovementEntryProfile[] = [];

  for (const entry of sortedEntries(entries)) {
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
    const marks = extractMovementMarks(entry);
    if (marks.source === "explicit-off") explicitOffEntries++;
    truncatedMarks += marks.truncatedMarks;
    for (const mark of marks.invalidMarks) {
      invalidMarkCounts.set(mark, (invalidMarkCounts.get(mark) ?? 0) + 1);
    }
    const profile = profileMovementEntry(entry, { timeZone });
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
  const movementProfiles = marked.filter((p) => p.movements.length > 0);
  const movementEntries = movementProfiles.length;
  const exerciseEntries = marked.filter((p) => p.exercises.length > 0).length;
  const walkEntries = marked.filter((p) => p.walks.length > 0).length;
  const bareOnlyEntries = marked.filter(
    (p) =>
      p.movements.length === 0 &&
      p.exercises.length === 0 &&
      p.walks.length === 0,
  ).length;
  const multiKindEntries = marked.filter(
    (p) => p.declaredKinds.length > 1,
  ).length;
  const writingDayKeys = [...new Set(profilesAll.map((p) => p.dateKey))].sort();
  const markedDayKeys = [...new Set(marked.map((p) => p.dateKey))].sort();
  const firstDay = writingDayKeys[0] ?? null;
  const lastDay = writingDayKeys[writingDayKeys.length - 1] ?? null;
  const firstMarkedDay = markedDayKeys[0] ?? null;
  const lastMarkedDay = markedDayKeys[markedDayKeys.length - 1] ?? null;

  // --- label traces, one builder for the three namespaces -------------------
  const buildAccums = (kind: MovementKind): Map<string, LabelAccum> => {
    const accums = new Map<string, LabelAccum>();
    for (const profile of marked) {
      for (const label of labelsOf(profile, kind)) {
        let acc = accums.get(label);
        if (!acc) {
          acc = newAccum();
          accums.set(label, acc);
        }
        accumulate(acc, profile, kind, label);
      }
    }
    return accums;
  };
  const traceBase = (acc: LabelAccum): TraceBase => {
    const ownDays = [...acc.days].sort();
    const quiet = quietStats(ownDays, returnAfterQuietDays);
    return {
      entries: acc.entries,
      primaryEntries: acc.primaryEntries,
      days: acc.days.size,
      words: acc.words,
      shareOfMarked: shareOf(acc.entries, markedEntries),
      firstDay: ownDays[0] ?? null,
      lastDay: ownDays[ownDays.length - 1] ?? null,
      spanDays:
        ownDays.length > 0
          ? daysBetween(ownDays[0], ownDays[ownDays.length - 1])
          : 0,
      daysSinceLast:
        ownDays.length > 0
          ? daysBetween(ownDays[ownDays.length - 1], today)
          : null,
      activeMonths: acc.months.size,
      years: [...acc.years].sort((a, b) => a - b),
      weekdayCounts: acc.weekdayCounts,
      returns: quiet.returns,
      longestQuietDays: quiet.longestQuietDays,
    };
  };

  const allReturns: MovementReturn[] = [];
  const movementAccums = buildAccums("movement");
  const allMovementTraces: MovementTrace[] = [...movementAccums.entries()]
    .map(([movement, acc]) => {
      const base = traceBase(acc);
      const ownDays = [...acc.days].sort();
      for (const ret of quietStats(ownDays, returnAfterQuietDays).returnDays) {
        allReturns.push({ movement, ...ret });
      }
      return {
        movement,
        label: displayMovementLabel(movement),
        ...base,
        primaryWords: acc.primaryWords,
        medianWords: median(acc.wordCounts),
        shareOfMovementEntries: shareOf(acc.entries, movementEntries),
        writingHourBands: MOVEMENT_WRITING_HOUR_BANDS.map((band) => ({
          band: band.id,
          label: band.label,
          entries: acc.hourBandCounts.get(band.id) ?? 0,
        })),
        exercises: topCounts(acc.cross.exercise, 5),
        walks: topCounts(acc.cross.walk, 5),
        pairedMovements: topCounts(acc.cross.movement, 5),
      };
    })
    .sort((a, b) => byEntriesThenFirst(a, b) || a.movement.localeCompare(b.movement));
  const movements = allMovementTraces.slice(0, maxMovements);
  const distinctMovements = allMovementTraces.length;

  const mentions = movementProfiles.reduce(
    (sum, p) => sum + p.movements.length,
    0,
  );
  const breadth: MovementBreadth = {
    distinctMovements,
    mentions,
    mentionsPerMovementEntry:
      movementEntries > 0 ? round2(mentions / movementEntries) : null,
    mostDeclaredMovement:
      allMovementTraces.length > 0
        ? {
            movement: allMovementTraces[0].movement,
            entries: allMovementTraces[0].entries,
            shareOfMentions: shareOf(allMovementTraces[0].entries, mentions),
          }
        : null,
    breadthEquivalentMovements:
      mentions > 0
        ? round2(
            1 /
              allMovementTraces.reduce(
                (sum, trace) => sum + (trace.entries / mentions) ** 2,
                0,
              ),
          )
        : null,
    singleEntryMovements: allMovementTraces.filter((t) => t.entries === 1)
      .length,
    multiDayMovements: allMovementTraces.filter((t) => t.days >= 2).length,
  };

  const allExerciseTraces: ExerciseTrace[] = [
    ...buildAccums("exercise").entries(),
  ]
    .map(([exercise, acc]) => {
      const base = traceBase(acc);
      return {
        exercise,
        label: displayMovementLabel(exercise),
        ...base,
        shareOfExerciseEntries: shareOf(acc.entries, exerciseEntries),
        movements: topCounts(acc.cross.movement, 5),
        walks: topCounts(acc.cross.walk, 5),
        pairedExercises: topCounts(acc.cross.exercise, 5),
      };
    })
    .sort((a, b) => byEntriesThenFirst(a, b) || a.exercise.localeCompare(b.exercise));
  const exercises = allExerciseTraces.slice(0, maxLabels);
  const distinctExercises = allExerciseTraces.length;

  const allWalkTraces: WalkTrace[] = [...buildAccums("walk").entries()]
    .map(([walk, acc]) => {
      const base = traceBase(acc);
      return {
        walk,
        label: displayMovementLabel(walk),
        ...base,
        shareOfWalkEntries: shareOf(acc.entries, walkEntries),
        movements: topCounts(acc.cross.movement, 5),
        exercises: topCounts(acc.cross.exercise, 5),
        pairedWalks: topCounts(acc.cross.walk, 5),
      };
    })
    .sort((a, b) => byEntriesThenFirst(a, b) || a.walk.localeCompare(b.walk));
  const walks = allWalkTraces.slice(0, maxLabels);
  const distinctWalks = allWalkTraces.length;

  // --- namespaces declared together -------------------------------------------
  const combinationCounts = new Map<string, MovementKindCombination>();
  for (const profile of marked) {
    const key = profile.declaredKinds.join("+");
    const existing = combinationCounts.get(key);
    if (existing) existing.entries++;
    else {
      combinationCounts.set(key, {
        kinds: [...profile.declaredKinds],
        entries: 1,
        share: 0,
      });
    }
  }
  const kindCombinations = [...combinationCounts.values()]
    .map((row) => ({ ...row, share: shareOf(row.entries, markedEntries) }))
    .sort(
      (a, b) =>
        b.entries - a.entries ||
        a.kinds.join("+").localeCompare(b.kinds.join("+")),
    );

  // --- sequence of primary movement marks + co-declared pairs -----------------
  const routeMap = new Map<string, MovementRoute>();
  let stays = 0;
  let changes = 0;
  let sameDayChanges = 0;
  let returnsAfterElsewhere = 0;
  const seenPrimary = new Set<string>();
  const runs: MovementRun[] = [];
  for (let i = 0; i < movementProfiles.length; i++) {
    const profile = movementProfiles[i];
    const primary = profile.primaryMovement as string;
    const lastRun = runs[runs.length - 1];
    if (lastRun && lastRun.movement === primary) {
      lastRun.entries++;
      lastRun.lastDay = profile.dateKey;
    } else {
      runs.push({
        movement: primary,
        entries: 1,
        firstDay: profile.dateKey,
        lastDay: profile.dateKey,
      });
    }
    if (i > 0) {
      const previous = movementProfiles[i - 1];
      const from = previous.primaryMovement as string;
      const key = `${from}\u0000${primary}`;
      const route = routeMap.get(key);
      if (route) {
        route.transitions++;
        if (previous.dateKey === profile.dateKey) route.sameDayTransitions++;
        route.lastDay = profile.dateKey;
      } else {
        routeMap.set(key, {
          from,
          to: primary,
          transitions: 1,
          sameDayTransitions: previous.dateKey === profile.dateKey ? 1 : 0,
          firstDay: profile.dateKey,
          lastDay: profile.dateKey,
        });
      }
      if (from === primary) stays++;
      else {
        changes++;
        if (previous.dateKey === profile.dateKey) sameDayChanges++;
        if (seenPrimary.has(primary)) returnsAfterElsewhere++;
      }
    }
    seenPrimary.add(primary);
  }
  const allRoutes = [...routeMap.values()].sort(
    (a, b) =>
      b.transitions - a.transitions ||
      a.from.localeCompare(b.from) ||
      a.to.localeCompare(b.to),
  );

  interface PairAccum {
    movements: [string, string];
    entries: number;
    days: Set<string>;
    firstDay: string;
    lastDay: string;
  }
  const pairMap = new Map<string, PairAccum>();
  let coDeclaredEntries = 0;
  for (const profile of movementProfiles) {
    if (profile.movements.length >= 2) coDeclaredEntries++;
    const sortedMovements = [...profile.movements].sort();
    for (let i = 0; i < sortedMovements.length; i++) {
      for (let j = i + 1; j < sortedMovements.length; j++) {
        const pair: [string, string] = [
          sortedMovements[i],
          sortedMovements[j],
        ];
        const key = pair.join("\u0000");
        const acc = pairMap.get(key);
        if (acc) {
          acc.entries++;
          acc.days.add(profile.dateKey);
          if (profile.dateKey < acc.firstDay) acc.firstDay = profile.dateKey;
          if (profile.dateKey > acc.lastDay) acc.lastDay = profile.dateKey;
        } else {
          pairMap.set(key, {
            movements: pair,
            entries: 1,
            days: new Set([profile.dateKey]),
            firstDay: profile.dateKey,
            lastDay: profile.dateKey,
          });
        }
      }
    }
  }
  const allPairs: MovementPair[] = [...pairMap.values()]
    .map((acc) => ({
      movements: acc.movements,
      entries: acc.entries,
      days: acc.days.size,
      firstDay: acc.firstDay,
      lastDay: acc.lastDay,
    }))
    .sort(
      (a, b) =>
        b.entries - a.entries ||
        a.movements[0].localeCompare(b.movements[0]) ||
        a.movements[1].localeCompare(b.movements[1]),
    );
  const longestRun =
    runs.length > 0
      ? [...runs].sort(
          (a, b) =>
            b.entries - a.entries || a.firstDay.localeCompare(b.firstDay),
        )[0]
      : null;
  const sequence: MovementSequence = {
    sequenceEntries: movementProfiles.length,
    transitions: Math.max(0, movementProfiles.length - 1),
    stays,
    changes,
    sameDayChanges,
    returnsAfterElsewhere,
    distinctPrimaryMovements: seenPrimary.size,
    routes: allRoutes.slice(0, MAX_ROUTE_ROWS),
    routesOmitted: Math.max(0, allRoutes.length - MAX_ROUTE_ROWS),
    coDeclaredEntries,
    pairs: allPairs.slice(0, MAX_PAIR_ROWS),
    pairsOmitted: Math.max(0, allPairs.length - MAX_PAIR_ROWS),
    longestRun,
    currentRun: runs[runs.length - 1] ?? null,
  };

  // --- declared days: runs and quiet gaps -------------------------------------
  const entriesByMarkedDay = new Map<string, number>();
  for (const profile of marked) {
    entriesByMarkedDay.set(
      profile.dateKey,
      (entriesByMarkedDay.get(profile.dateKey) ?? 0) + 1,
    );
  }
  const dayRuns: MovementDeclaredDayRun[] = [];
  for (const day of markedDayKeys) {
    const last = dayRuns[dayRuns.length - 1];
    if (last && daysBetween(last.lastDay, day) === 1) {
      last.lastDay = day;
      last.days++;
      last.entries += entriesByMarkedDay.get(day) ?? 0;
    } else {
      dayRuns.push({
        firstDay: day,
        lastDay: day,
        days: 1,
        entries: entriesByMarkedDay.get(day) ?? 0,
      });
    }
  }
  const gapDays: number[] = [];
  let nextDay = 0;
  let quiet1To6 = 0;
  let quiet7To29 = 0;
  let quiet30Plus = 0;
  let longestQuiet: MovementDeclaredDays["longestQuiet"] = null;
  for (let i = 1; i < markedDayKeys.length; i++) {
    const gap = daysBetween(markedDayKeys[i - 1], markedDayKeys[i]);
    gapDays.push(gap);
    const quietDays = gap - 1;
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
  const declaredDays: MovementDeclaredDays = {
    days: markedDayKeys.length,
    runs: dayRuns.slice(-MAX_MONTH_ROWS),
    runsOmitted: Math.max(0, dayRuns.length - MAX_MONTH_ROWS),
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
    daysSinceLastDeclared: lastMarkedDay
      ? daysBetween(lastMarkedDay, today)
      : null,
  };

  // --- months, years, windows ---------------------------------------------------
  const firstDeclaredByMovement = new Map<
    string,
    { day: string; order: number }
  >();
  let declarationOrder = 0;
  for (const profile of movementProfiles) {
    for (const movement of profile.movements) {
      if (!firstDeclaredByMovement.has(movement)) {
        firstDeclaredByMovement.set(movement, {
          day: profile.dateKey,
          order: declarationOrder++,
        });
      }
    }
  }
  const newMovementsIn = (
    startDay: string,
    endDay: string,
  ): { newMovements: string[]; newMovementsOmitted: number } => {
    const fresh = [...firstDeclaredByMovement.entries()]
      .filter(([, first]) => first.day >= startDay && first.day <= endDay)
      .sort(
        (a, b) =>
          a[1].day.localeCompare(b[1].day) || a[1].order - b[1].order,
      )
      .map(([movement]) => movement);
    return {
      newMovements: fresh.slice(0, MAX_NEW_MOVEMENTS_PER_PERIOD),
      newMovementsOmitted: Math.max(
        0,
        fresh.length - MAX_NEW_MOVEMENTS_PER_PERIOD,
      ),
    };
  };

  interface PeriodAccum {
    markedEntries: number;
    movementEntries: number;
    exerciseEntries: number;
    walkEntries: number;
    days: Set<string>;
    words: number;
    movements: Set<string>;
    exercises: Set<string>;
    walks: Set<string>;
  }
  const newPeriod = (): PeriodAccum => ({
    markedEntries: 0,
    movementEntries: 0,
    exerciseEntries: 0,
    walkEntries: 0,
    days: new Set(),
    words: 0,
    movements: new Set(),
    exercises: new Set(),
    walks: new Set(),
  });
  const addToPeriod = (acc: PeriodAccum, profile: MovementEntryProfile): void => {
    acc.markedEntries++;
    if (profile.movements.length > 0) acc.movementEntries++;
    if (profile.exercises.length > 0) acc.exerciseEntries++;
    if (profile.walks.length > 0) acc.walkEntries++;
    acc.days.add(profile.dateKey);
    acc.words += profile.text.words;
    for (const movement of profile.movements) acc.movements.add(movement);
    for (const exercise of profile.exercises) acc.exercises.add(exercise);
    for (const walk of profile.walks) acc.walks.add(walk);
  };
  const periodFields = (acc: PeriodAccum) => ({
    markedEntries: acc.markedEntries,
    movementEntries: acc.movementEntries,
    exerciseEntries: acc.exerciseEntries,
    walkEntries: acc.walkEntries,
    days: acc.days.size,
    words: acc.words,
    distinctMovements: acc.movements.size,
    distinctExercises: acc.exercises.size,
    distinctWalks: acc.walks.size,
  });

  const monthAccums = new Map<string, PeriodAccum>();
  const yearAccums = new Map<number, PeriodAccum>();
  for (const profile of marked) {
    let month = monthAccums.get(profile.monthKey);
    if (!month) {
      month = newPeriod();
      monthAccums.set(profile.monthKey, month);
    }
    addToPeriod(month, profile);
    let year = yearAccums.get(profile.year);
    if (!year) {
      year = newPeriod();
      yearAccums.set(profile.year, year);
    }
    addToPeriod(year, profile);
  }
  const allMonths: MovementMonthUse[] = [...monthAccums.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([monthKey, acc]) => {
      const [y, m] = monthKey.split("-").map(Number);
      const monthStart = `${monthKey}-01`;
      const monthEnd = addDays(
        m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`,
        -1,
      );
      return {
        monthKey,
        ...periodFields(acc),
        ...newMovementsIn(monthStart, monthEnd),
      };
    });
  const years: MovementYearUse[] = [...yearAccums.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([year, acc]) => ({
      year,
      ...periodFields(acc),
      ...newMovementsIn(`${year}-01-01`, `${year}-12-31`),
    }));

  const windowFor = (startDay: string, endDay: string): MovementWindow => {
    const acc = newPeriod();
    const movementCounts = new Map<string, number>();
    for (const profile of marked) {
      if (profile.dateKey < startDay || profile.dateKey > endDay) continue;
      addToPeriod(acc, profile);
      countInto(movementCounts, profile.movements);
    }
    return {
      startDay,
      endDay,
      ...periodFields(acc),
      ...newMovementsIn(startDay, endDay),
      mostDeclaredMovements: topCounts(movementCounts, 5),
    };
  };
  const recentStart = addDays(today, -(windowDays - 1));
  const recentWindow = windowFor(recentStart, today);
  const priorWindow = windowFor(
    addDays(recentStart, -windowDays),
    addDays(recentStart, -1),
  );

  // --- weekdays, writing hours, shapes, length bands (marked entries) ---------
  const weekdays = MOVEMENT_WEEKDAY_LABELS.map((label, weekday) => {
    const own = marked.filter((p) => p.weekday === weekday);
    return {
      weekday: weekday as MovementWeekday,
      label,
      markedEntries: own.length,
      movementEntries: own.filter((p) => p.movements.length > 0).length,
      words: own.reduce((sum, p) => sum + p.text.words, 0),
      share: shareOf(own.length, markedEntries),
    };
  });
  const writingHourBands = MOVEMENT_WRITING_HOUR_BANDS.map((band) => {
    const own = marked.filter((p) => p.writingHourBand === band.id);
    return {
      band: band.id,
      label: band.label,
      markedEntries: own.length,
      movementEntries: own.filter((p) => p.movements.length > 0).length,
      words: own.reduce((sum, p) => sum + p.text.words, 0),
      share: shareOf(own.length, markedEntries),
    };
  });
  const shapes = (Object.keys(MOVEMENT_SHAPE_LABELS) as MovementShape[]).map(
    (shape) => {
      const own = marked.filter((p) => p.text.shape === shape);
      return {
        shape,
        label: MOVEMENT_SHAPE_LABELS[shape],
        entries: own.length,
        share: shareOf(own.length, markedEntries),
      };
    },
  );
  const lengthBands = MOVEMENT_LENGTH_BANDS.map((band) => {
    const own = marked.filter((p) => p.text.lengthBand === band.id);
    return {
      id: band.id,
      label: band.label,
      entries: own.length,
      share: shareOf(own.length, markedEntries),
    };
  });

  // --- returns, observations, label ---------------------------------------------
  const returnsSorted = [...allReturns].sort(
    (a, b) =>
      b.returnedOn.localeCompare(a.returnedOn) ||
      a.movement.localeCompare(b.movement),
  );

  const observations: string[] = [];
  if (markedEntries >= MOVEMENT_DEPTH_MIN_OBSERVATION_SAMPLE) {
    const top = allMovementTraces[0];
    const tied =
      top !== undefined &&
      allMovementTraces.filter((trace) => trace.entries === top.entries)
        .length > 1;
    if (top && !tied && top.entries >= 2) {
      observations.push(
        `“${top.label}” is the most frequently declared movement label: ${top.entries} ${plural(top.entries, "entry", "entries")} on ${top.days} ${plural(top.days, "day", "days")}. That describes the marks, not a preference.`,
      );
    }
    if (
      movementEntries >= MOVEMENT_DEPTH_MIN_OBSERVATION_SAMPLE &&
      distinctMovements > 1
    ) {
      observations.push(
        `${distinctMovements} different movement labels appear across ${movementEntries} entries declaring a movement, ${breadth.singleEntryMovements} of them on a single entry.`,
      );
    }
    const topPair = allPairs[0];
    if (topPair && topPair.entries >= 2) {
      observations.push(
        `“${displayMovementLabel(topPair.movements[0])}” and “${displayMovementLabel(topPair.movements[1])}” are declared together on ${topPair.entries} entries.`,
      );
    }
    const topExercise = allExerciseTraces[0];
    if (
      topExercise &&
      topExercise.entries >= 2 &&
      exerciseEntries >= MOVEMENT_DEPTH_MIN_OBSERVATION_SAMPLE
    ) {
      observations.push(
        `“${topExercise.label}” is the most frequently declared exercise label: ${topExercise.entries} of ${exerciseEntries} entries declaring an exercise.`,
      );
    }
    const topWalk = allWalkTraces[0];
    if (
      topWalk &&
      topWalk.entries >= 2 &&
      walkEntries >= MOVEMENT_DEPTH_MIN_OBSERVATION_SAMPLE
    ) {
      observations.push(
        `“${topWalk.label}” is the most frequently declared walk label: ${topWalk.entries} of ${walkEntries} entries declaring a walk.`,
      );
    }
    if (returnsSorted.length > 0 && returnAfterQuietDays > 0) {
      const latest = returnsSorted[0];
      observations.push(
        `Coming back counts here: ${returnsSorted.length} ${plural(returnsSorted.length, "movement was", "movements were")} declared again after at least ${returnAfterQuietDays} quiet ${plural(returnAfterQuietDays, "day", "days")}, most recently “${displayMovementLabel(latest.movement)}” on ${latest.returnedOn}. The earlier declarations stayed counted the whole time.`,
      );
    }
    if (recentWindow.markedEntries > 0 || priorWindow.markedEntries > 0) {
      observations.push(
        `In the last ${windowDays} days, ${recentWindow.markedEntries} ${plural(recentWindow.markedEntries, "entry carries", "entries carry")} a movement, exercise, or walk mark on ${recentWindow.days} ${plural(recentWindow.days, "day", "days")}; in the ${windowDays} days before that, ${priorWindow.markedEntries} on ${priorWindow.days} ${plural(priorWindow.days, "day", "days")}.`,
      );
    }
  }

  const exclusionNote =
    privateExcluded > 0
      ? ` ${privateExcluded} private ${plural(privateExcluded, "entry is", "entries are")} counted by existence only; their marks and words are never read.`
      : "";
  const invalidNote =
    invalidEntries > 0
      ? ` ${invalidEntries} ${plural(invalidEntries, "entry", "entries")} with an unusable timestamp ${plural(invalidEntries, "is", "are")} excluded.`
      : "";
  const futureNote =
    futureEntries > 0
      ? ` ${futureEntries} readable ${plural(futureEntries, "entry is", "entries are")} dated after today and counted as declared.`
      : "";
  const label =
    markedEntries === 0
      ? `No movement, exercise, or walk marks declared on ${readableEntries} readable ${plural(readableEntries, "entry", "entries")}.${exclusionNote}${invalidNote}${futureNote}`
      : `Movement, exercise, or walk marks you declared appear on ${markedEntries} of ${readableEntries} readable ${plural(readableEntries, "entry", "entries")}, across ${markedDayKeys.length} ${plural(markedDayKeys.length, "day", "days")} and ${distinctMovements} movement ${plural(distinctMovements, "label", "labels")}.${exclusionNote}${invalidNote}${futureNote}`;

  const profiles =
    maxProfiles === 0 ? [] : profilesAll.slice(-maxProfiles);
  return {
    disclaimer: MOVEMENT_DEPTH_DISCLAIMER,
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
    movementEntries,
    exerciseEntries,
    walkEntries,
    bareOnlyEntries,
    multiKindEntries,
    markedShare: shareOf(markedEntries, readableEntries),
    writingDays: writingDayKeys.length,
    markedDays: markedDayKeys.length,
    firstDay,
    lastDay,
    firstMarkedDay,
    lastMarkedDay,
    markedSpanDays:
      firstMarkedDay && lastMarkedDay
        ? daysBetween(firstMarkedDay, lastMarkedDay)
        : 0,
    totalWords: profilesAll.reduce((sum, p) => sum + p.text.words, 0),
    markedWords: marked.reduce((sum, p) => sum + p.text.words, 0),
    medianMarkedWords: median(marked.map((p) => p.text.words)),
    movements,
    movementsOmitted: Math.max(0, allMovementTraces.length - movements.length),
    distinctMovements,
    breadth,
    exercises,
    exercisesOmitted: Math.max(0, allExerciseTraces.length - exercises.length),
    distinctExercises,
    walks,
    walksOmitted: Math.max(0, allWalkTraces.length - walks.length),
    distinctWalks,
    kindCombinations,
    sequence,
    declaredDays,
    months: allMonths.slice(-MAX_MONTH_ROWS),
    monthsOmitted: Math.max(0, allMonths.length - MAX_MONTH_ROWS),
    years,
    recentWindow,
    priorWindow,
    windowDays,
    returns: returnsSorted.slice(0, MAX_RETURN_ROWS),
    returnCount: returnsSorted.length,
    returnAfterQuietDays,
    weekdays,
    writingHourBands,
    shapes,
    lengthBands,
    invalidMarks: [...invalidMarkCounts.entries()]
      .map(([mark, count]) => ({ mark, count }))
      .sort((a, b) => b.count - a.count || a.mark.localeCompare(b.mark)),
    truncatedMarks,
    profiles,
    profilesOmitted: profilesAll.length - profiles.length,
    observations: observations.slice(0, 6),
  };
}

// ---------------------------------------------------------------------------
// chart + text renderings (descriptive copy only)
// ---------------------------------------------------------------------------

export interface MovementDepthChartBar {
  movement: string;
  label: string;
  entries: number;
  days: number;
  /** entries / maxEntries, 0–1, rounded to 4 places. */
  width: number;
}

export interface MovementDepthChart {
  label: string;
  maxEntries: number;
  bars: MovementDepthChartBar[];
}

/** Bars for the declared movements, most-declared first. */
export function movementDepthChart(depth: MovementDepth): MovementDepthChart {
  const declared = depth.movements.filter((trace) => trace.entries > 0);
  const maxEntries = declared.reduce(
    (max, trace) => Math.max(max, trace.entries),
    0,
  );
  return {
    label:
      depth.movementEntries === 0
        ? "No declared movement labels."
        : `Declared movement labels across ${depth.movementEntries} ${plural(depth.movementEntries, "entry", "entries")} declaring a movement.`,
    maxEntries,
    bars: declared.map((trace) => ({
      movement: trace.movement,
      label: trace.label,
      entries: trace.entries,
      days: trace.days,
      width: maxEntries > 0 ? round4(trace.entries / maxEntries) : 0,
    })),
  };
}

/** Plain-text rendering of the depth, disclaimer included. */
export function movementDepthText(depth: MovementDepth): string {
  const lines: string[] = [depth.label];
  for (const trace of depth.movements.filter((t) => t.entries > 0)) {
    lines.push(
      `${trace.label} (${trace.movement}): ${trace.entries} ${plural(trace.entries, "entry", "entries")} on ${trace.days} ${plural(trace.days, "day", "days")}`,
    );
  }
  const exerciseRows = depth.exercises.filter((row) => row.entries > 0);
  if (exerciseRows.length > 0) {
    lines.push(
      `Declared exercise labels: ${exerciseRows
        .map((row) => `${row.exercise} ${row.entries}`)
        .join(", ")} (of ${depth.exerciseEntries} entries declaring an exercise, each as stated).`,
    );
  }
  const walkRows = depth.walks.filter((row) => row.entries > 0);
  if (walkRows.length > 0) {
    lines.push(
      `Declared walk labels: ${walkRows
        .map((row) => `${row.walk} ${row.entries}`)
        .join(", ")} (of ${depth.walkEntries} entries declaring a walk, each as stated).`,
    );
  }
  if (depth.sequence.transitions > 0) {
    lines.push(
      `Primary movement label in entry order: stayed on ${depth.sequence.stays} of ${depth.sequence.transitions} transitions, changed on ${depth.sequence.changes}.`,
    );
  }
  if (depth.declaredDays.days > 0) {
    const longest = depth.declaredDays.longestRun;
    lines.push(
      `Movement, exercise, or walk marks sit on ${depth.declaredDays.days} ${plural(depth.declaredDays.days, "day", "days")}${
        longest && longest.days > 1
          ? `; the longest stretch of consecutive declared days is ${longest.days} days (${longest.firstDay} to ${longest.lastDay})`
          : ""
      }.`,
    );
  }
  for (const observation of depth.observations) lines.push(observation);
  lines.push(depth.disclaimer);
  return lines.join("\n");
}
