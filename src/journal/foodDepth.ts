/*
 * VersoPad food depth (wave 28, lane 4) — pure functions, no I/O.
 *
 * Descriptive patterns in the food and meals the writer declared on
 * journal entries: the food labels they marked, the meal labels and
 * meal occasions they named, foods declared together, the order of
 * primary food marks through entries, runs and quiet gaps between
 * days that carry a food or meal mark, breadth across months and
 * years, recent windows beside the windows before them, and returns
 * to declaring a food after a quiet stretch.
 *
 * Writer-declared only, by design:
 * - Food exists here only when the writer marked it: a `food` /
 *   `foods` / `declaredFood(s)` / `ate` / `meal` / `meals` /
 *   `declaredMeal(s)` / `mealKind` / `mealType` / `mealOccasion`
 *   field, or a `food:` / `meal:` / `ate:` tag (a bare `food`,
 *   `meal`, or `ate` tag is a mark with no detail). Titles and body
 *   text are NEVER scanned: an entry describing a feast, with no
 *   mark, is an unmarked entry here, whatever it describes. A bare
 *   tag like `pizza` or `breakfast` is an ordinary tag, not a food
 *   mark — only the namespaced spellings above count.
 * - The three namespaces keep their own meaning and none is derived
 *   from another. `food:` and `ate:` declare food labels, kept as
 *   the writer wrote them. `meal:` declares either a meal occasion
 *   (when the word is an occasion word: breakfast, lunch, …) or a
 *   meal label ("meal:tomato-soup" names the meal; it does not also
 *   declare tomato-soup as a food). A food label never implies an
 *   occasion, an occasion never implies a food, and the hour an
 *   entry was written never implies either: writing-hour bands
 *   describe when entries were written, not when anything was eaten.
 * - Nothing is inferred about the food itself. Labels are counted
 *   as written (light normalization only: case, spacing, hyphens);
 *   near-miss labels are never merged on suspicion, no ingredient,
 *   cuisine, portion, or category is derived from a label, and
 *   extra fields a caller passes (calories, weight, …) are ignored,
 *   not copied into any result.
 * - No nutrition or health claim, and no grading, anywhere. There
 *   is no score, no ranking of foods or meals by worth, no notion
 *   of a good or bad meal, and no claim about what any food does
 *   to the writer. Frequency describes marks only: a food declared
 *   often is declared often, and that is not read as a preference.
 *   The order of food marks describes the order of marks, not a
 *   record of everything eaten between entries.
 * - No schedule and nothing to keep up: declared days add up and
 *   stay counted, a quiet stretch with no food or meal mark
 *   subtracts nothing, and declaring again after a long gap is
 *   counted as a return. A run is consecutive calendar days each
 *   carrying a mark — a description of the marks, not a target.
 * - Private means private, as in the other depth modules: a private
 *   or locked entry contributes an existence count only. Its food
 *   marks, tags, and text are never read, and every exclusion is
 *   counted and stated in the returned label, never silent.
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

export const FOOD_DEPTH_DISCLAIMER =
  "These patterns only arrange the food and meal marks you declared " +
  "yourself. They do not read your entries for food, infer anything " +
  "about a dish from its name, or assess a meal in any way.";

/** Default safety cap on shown per-entry profiles; most recent kept. */
export const FOOD_DEPTH_DEFAULT_MAX_PROFILES = 200;
/** Default safety cap on shown food traces; most-declared kept. */
export const FOOD_DEPTH_DEFAULT_MAX_FOODS = 48;
/** Default safety cap on shown labels (meal labels, occasions, …). */
export const FOOD_DEPTH_DEFAULT_MAX_LABELS = 24;
/** Quiet days before declaring again counts as a return. */
export const FOOD_DEPTH_DEFAULT_RETURN_QUIET_DAYS = 30;
/** Length of the recent window compared with the window before it. */
export const FOOD_DEPTH_DEFAULT_WINDOW_DAYS = 30;
/** Marked entries a pattern needs before an observation describes it. */
export const FOOD_DEPTH_MIN_OBSERVATION_SAMPLE = 5;

/** Food labels declared on a single entry at most; extras counted. */
const MAX_FOODS_PER_ENTRY = 16;
const MAX_MEAL_LABELS_PER_ENTRY = 8;
const MAX_OCCASIONS_PER_ENTRY = 6;
/** Longest writer label kept (dish names can be short phrases). */
const MAX_FOOD_LABEL_LENGTH = 80;
/** Safety caps on shown month / route / return / pair rows. */
const MAX_MONTH_ROWS = 240;
const MAX_ROUTE_ROWS = 48;
const MAX_RETURN_ROWS = 24;
const MAX_PAIR_ROWS = 48;
const MAX_NEW_FOODS_PER_PERIOD = 24;

// ---------------------------------------------------------------------------
// writer labels
// ---------------------------------------------------------------------------

/**
 * Normalize a writer's food or meal label: lowercase, spaces and
 * underscores become hyphens, a leading `#` is dropped, other
 * punctuation is dropped. Returns null for empty, over-long, or
 * punctuation-only input. The words themselves are never judged,
 * merged, or reworded — "tomato-soup" and "soup" stay two labels
 * until the writer uses one spelling.
 */
export function normalizeFoodLabel(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const label = raw
    .trim()
    .replace(/^#+/, "")
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{N}-]/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (!label || label.length > MAX_FOOD_LABEL_LENGTH) return null;
  return label;
}

/**
 * A display form of a normalized label ("tomato-soup" reads as
 * "Tomato soup"). Display only: the normalized label is the
 * identity, and this form is never parsed back.
 */
export function displayFoodLabel(label: string): string {
  const normalized = normalizeFoodLabel(label);
  if (!normalized) return "";
  const words = normalized.split("-").join(" ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// ---------------------------------------------------------------------------
// declared vocabulary: meal occasions
// ---------------------------------------------------------------------------

/**
 * A meal occasion the writer declared, in canonical words. This is
 * the only vocabulary in the module: food and meal labels have no
 * canonical forms, because folding a dish name into a category
 * would be inference. An occasion word outside this table, declared
 * through an occasion field, is kept as a custom occasion.
 */
export type MealOccasion =
  | "breakfast"
  | "brunch"
  | "lunch"
  | "afternoon-tea"
  | "dinner"
  | "supper"
  | "dessert"
  | "snack"
  | "elevenses"
  | "iftar"
  | "suhoor";

export const MEAL_OCCASIONS: readonly MealOccasion[] = Object.freeze([
  "breakfast",
  "brunch",
  "lunch",
  "afternoon-tea",
  "dinner",
  "supper",
  "dessert",
  "snack",
  "elevenses",
  "iftar",
  "suhoor",
]);

export const MEAL_OCCASION_LABELS: Readonly<Record<MealOccasion, string>> =
  Object.freeze({
    breakfast: "Breakfast",
    brunch: "Brunch",
    lunch: "Lunch",
    "afternoon-tea": "Afternoon tea",
    dinner: "Dinner",
    supper: "Supper",
    dessert: "Dessert",
    snack: "Snack",
    elevenses: "Elevenses",
    iftar: "Iftar",
    suhoor: "Suhoor",
  });

const MEAL_OCCASION_ALIASES: Readonly<Record<string, MealOccasion>> =
  Object.freeze({
    breakfast: "breakfast",
    brekkie: "breakfast",
    brunch: "brunch",
    lunch: "lunch",
    luncheon: "lunch",
    "afternoon-tea": "afternoon-tea",
    dinner: "dinner",
    supper: "supper",
    dessert: "dessert",
    desserts: "dessert",
    snack: "snack",
    snacks: "snack",
    elevenses: "elevenses",
    iftar: "iftar",
    suhoor: "suhoor",
    sahur: "suhoor",
  });

/** Fold a writer occasion word to its canonical occasion, or null. */
export function normalizeMealOccasion(raw: unknown): MealOccasion | null {
  const label = normalizeFoodLabel(raw);
  return label ? (MEAL_OCCASION_ALIASES[label] ?? null) : null;
}

// ---------------------------------------------------------------------------
// writing-hour bands + weekdays (when entries were written, not eaten)
// ---------------------------------------------------------------------------

export type FoodWritingHourBand =
  | "overnight"
  | "early-morning"
  | "morning"
  | "midday"
  | "afternoon"
  | "evening"
  | "late-evening";

export const FOOD_WRITING_HOUR_BANDS: ReadonlyArray<{
  id: FoodWritingHourBand;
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
export function foodWritingHourBandForHour(
  hour: number,
): FoodWritingHourBand {
  const h = Number.isFinite(hour) ? ((Math.trunc(hour) % 24) + 24) % 24 : 0;
  for (const band of FOOD_WRITING_HOUR_BANDS) {
    if (h >= band.fromHour && h <= band.toHour) return band.id;
  }
  return "overnight";
}

/** Local hour (0–23) of a timestamp in `timeZone`. */
export function foodLocalHour(timestamp: number, timeZone?: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(timestamp));
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  return Number.isFinite(hour) ? hour % 24 : 0;
}

export type FoodWeekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const FOOD_WEEKDAY_LABELS: readonly string[] = Object.freeze([
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
]);

/** Weekday (0=Sunday) of a YYYY-MM-DD date key. */
export function foodWeekdayOf(key: string): FoodWeekday {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() as FoodWeekday;
}

// ---------------------------------------------------------------------------
// input contract: writer-declared food and meal marks
// ---------------------------------------------------------------------------

/**
 * An entry as food depth reads it. Every food field is optional and
 * writer-applied; the same marks can arrive as namespaced tags
 * instead (see extractFoodMarks). Titles and body text are never
 * scanned for marks. There are deliberately no nutrition, portion,
 * or body fields in this contract: the food here is what the writer
 * declared, in the words they declared it, and nothing here assesses
 * it or them.
 */
export interface FoodEntry extends JournalEntry {
  /** True marks a food entry with no detail; a string (or list)
   *  declares food label(s); false turns food marks off entirely. */
  food?: boolean | string | readonly string[];
  /** Declared food labels ("tomato soup", "grandmas pie", …). */
  foods?: readonly string[];
  declaredFood?: string | readonly string[];
  declaredFoods?: readonly string[];
  /** Food label(s) the writer marked as eaten; same labels as `food`. */
  ate?: boolean | string | readonly string[];
  /** True marks a meal entry with no detail; a string (or list)
   *  declares occasion(s) and/or meal label(s); false turns food
   *  marks off entirely. */
  meal?: boolean | string | readonly string[];
  meals?: readonly string[];
  declaredMeal?: string | readonly string[];
  declaredMeals?: readonly string[];
  /** The meal occasion as declared ("breakfast", or an own word,
   *  kept as a custom occasion). */
  mealKind?: string;
  mealType?: string;
  mealOccasion?: string;
}

export type FoodMarkSource =
  | "field"
  | "tag"
  | "field-and-tag"
  | "explicit-off"
  | "private"
  | "none";

/** The writer-declared food and meal marks read from one entry. */
export interface FoodMarks {
  /** True when a usable mark (or a bare mark) was declared. */
  isMarked: boolean;
  source: FoodMarkSource;
  /** Declared food labels, deduplicated, in the order marked.
   *  First is primary. Kept as written; never categorized. */
  foods: string[];
  /** The first declared food label, or null when none was declared. */
  primaryFood: string | null;
  /** Declared meal labels ("meal:tomato-soup"), in order marked.
   *  A meal label is not also a food label. */
  mealLabels: string[];
  primaryMealLabel: string | null;
  /** Declared occasions, canonical or custom, in order marked. */
  occasions: string[];
  canonicalOccasions: MealOccasion[];
  customOccasions: string[];
  primaryOccasion: string | null;
  /** True when a bare `food` / `meal` / `ate` mark was declared. */
  bareMark: boolean;
  /** Marks that could not be used (empty or over-long), by kind. */
  invalidMarks: string[];
  /** Marks past the per-entry safety caps, counted, never silent. */
  truncatedMarks: number;
  /** True when the entry is private/locked and nothing was read. */
  withheldPrivate: boolean;
}

const emptyMarks = (
  source: FoodMarkSource,
  withheldPrivate: boolean,
): FoodMarks => ({
  isMarked: false,
  source,
  foods: [],
  primaryFood: null,
  mealLabels: [],
  primaryMealLabel: null,
  occasions: [],
  canonicalOccasions: [],
  customOccasions: [],
  primaryOccasion: null,
  bareMark: false,
  invalidMarks: [],
  truncatedMarks: 0,
  withheldPrivate,
});

/** A tag a UI can store for a declared food label (or a bare mark). */
export function foodTagFor(food?: string): string | null {
  if (food === undefined) return "food";
  const label = normalizeFoodLabel(food);
  return label ? `food:${label}` : null;
}

/** A tag a UI can store for a food label marked as eaten. */
export function ateTagFor(food?: string): string | null {
  if (food === undefined) return "ate";
  const label = normalizeFoodLabel(food);
  return label ? `ate:${label}` : null;
}

/**
 * A tag a UI can store for a meal declaration: an occasion word
 * stores its canonical occasion, any other label stores as the
 * meal label it is. A bare call stores the bare meal mark.
 */
export function mealTagFor(meal?: string): string | null {
  if (meal === undefined) return "meal";
  const occasion = normalizeMealOccasion(meal);
  if (occasion) return `meal:${occasion}`;
  const label = normalizeFoodLabel(meal);
  return label ? `meal:${label}` : null;
}

/** A tag a UI can store for a declared meal occasion. */
export function mealOccasionTagFor(occasion: string): string | null {
  return mealTagFor(occasion);
}

/**
 * Read the writer-declared food and meal marks from one entry.
 *
 * Fields and tags are both honored and merged (labels deduplicated
 * in marked order, fields first). Food, meal-label, and occasion
 * declarations never imply one another: `meal:breakfast` declares
 * no food, `food:toast` declares no occasion, and
 * `meal:tomato-soup` names a meal without declaring a food. A
 * private/locked entry returns empty marks with `withheldPrivate`
 * set — its fields and tags are not read at all. An explicit
 * `food: false`, `meal: false`, or `ate: false` field turns food
 * marks off and overrides every other mark. Titles, body text, and
 * any extra fields are never consulted.
 */
export function extractFoodMarks(entry: FoodEntry): FoodMarks {
  if (isPrivateForAnalytics(entry)) return emptyMarks("private", true);
  if (entry.food === false || entry.meal === false || entry.ate === false) {
    return emptyMarks("explicit-off", false);
  }

  const marks = emptyMarks("none", false);
  let sawField = false;
  let sawTag = false;

  const pushFood = (raw: unknown, kind: "food" | "ate"): void => {
    const label = normalizeFoodLabel(raw);
    if (!label) {
      marks.invalidMarks.push(kind);
      return;
    }
    if (marks.foods.includes(label)) return;
    if (marks.foods.length >= MAX_FOODS_PER_ENTRY) {
      marks.truncatedMarks++;
      return;
    }
    marks.foods.push(label);
  };

  const pushOccasion = (canonical: MealOccasion | null, custom: string | null): void => {
    const occasion = canonical ?? custom;
    if (!occasion) return;
    if (marks.occasions.includes(occasion)) return;
    if (marks.occasions.length >= MAX_OCCASIONS_PER_ENTRY) {
      marks.truncatedMarks++;
      return;
    }
    marks.occasions.push(occasion);
    if (canonical) marks.canonicalOccasions.push(canonical);
    else marks.customOccasions.push(occasion);
  };

  /** A `meal:` value: an occasion word, else a meal label. */
  const pushMealValue = (raw: unknown): void => {
    const occasion = normalizeMealOccasion(raw);
    if (occasion) {
      pushOccasion(occasion, null);
      return;
    }
    const label = normalizeFoodLabel(raw);
    if (!label) {
      marks.invalidMarks.push("meal");
      return;
    }
    if (marks.mealLabels.includes(label)) return;
    if (marks.mealLabels.length >= MAX_MEAL_LABELS_PER_ENTRY) {
      marks.truncatedMarks++;
      return;
    }
    marks.mealLabels.push(label);
  };

  /** An occasion field: canonical occasion, else a custom occasion. */
  const pushOccasionField = (raw: unknown): void => {
    const occasion = normalizeMealOccasion(raw);
    if (occasion) {
      pushOccasion(occasion, null);
      return;
    }
    const label = normalizeFoodLabel(raw);
    if (!label) {
      marks.invalidMarks.push("meal-occasion");
      return;
    }
    pushOccasion(null, label);
  };

  const pushMany = (
    raw: string | readonly string[],
    push: (value: unknown) => void,
  ): void => {
    if (typeof raw === "string") push(raw);
    else for (const value of raw) push(value);
  };

  // Fields first, so field declarations lead the marked order.
  if (entry.food === true) {
    sawField = true;
    marks.bareMark = true;
  } else if (entry.food !== undefined) {
    sawField = true;
    pushMany(entry.food, (value) => pushFood(value, "food"));
  }
  if (entry.foods !== undefined) {
    sawField = true;
    pushMany(entry.foods, (value) => pushFood(value, "food"));
  }
  if (entry.declaredFood !== undefined) {
    sawField = true;
    pushMany(entry.declaredFood, (value) => pushFood(value, "food"));
  }
  if (entry.declaredFoods !== undefined) {
    sawField = true;
    pushMany(entry.declaredFoods, (value) => pushFood(value, "food"));
  }
  if (entry.ate === true) {
    sawField = true;
    marks.bareMark = true;
  } else if (entry.ate !== undefined) {
    sawField = true;
    pushMany(entry.ate, (value) => pushFood(value, "ate"));
  }
  if (entry.meal === true) {
    sawField = true;
    marks.bareMark = true;
  } else if (entry.meal !== undefined) {
    sawField = true;
    pushMany(entry.meal, pushMealValue);
  }
  if (entry.meals !== undefined) {
    sawField = true;
    pushMany(entry.meals, pushMealValue);
  }
  if (entry.declaredMeal !== undefined) {
    sawField = true;
    pushMany(entry.declaredMeal, pushMealValue);
  }
  if (entry.declaredMeals !== undefined) {
    sawField = true;
    pushMany(entry.declaredMeals, pushMealValue);
  }
  if (entry.mealKind !== undefined) {
    sawField = true;
    pushOccasionField(entry.mealKind);
  }
  if (entry.mealType !== undefined) {
    sawField = true;
    pushOccasionField(entry.mealType);
  }
  if (entry.mealOccasion !== undefined) {
    sawField = true;
    pushOccasionField(entry.mealOccasion);
  }

  // Then tags, in the order the writer applied them. Only the
  // namespaced spellings count; a bare `pizza` tag is left alone.
  // A bare `food` / `meal` / `ate` tag is a mark with no detail;
  // `food:` with an empty value is an unusable mark, counted.
  for (const rawTag of entry.tags ?? []) {
    if (typeof rawTag !== "string") continue;
    const tag = rawTag.trim().replace(/^#+/, "");
    const match = /^(food|meal|ate)\s*(?:([:=])\s*(.*))?$/i.exec(tag);
    if (!match) continue;
    sawTag = true;
    const head = match[1].toLowerCase() as "food" | "meal" | "ate";
    const value = match[3];
    if (value === undefined) {
      marks.bareMark = true;
    } else if (head === "meal") {
      pushMealValue(value);
    } else {
      pushFood(value, head);
    }
  }

  marks.primaryFood = marks.foods[0] ?? null;
  marks.primaryMealLabel = marks.mealLabels[0] ?? null;
  marks.primaryOccasion = marks.occasions[0] ?? null;
  marks.isMarked =
    marks.bareMark ||
    marks.foods.length > 0 ||
    marks.mealLabels.length > 0 ||
    marks.occasions.length > 0;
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

/** True when the writer declared a usable food or meal mark here. */
export function isFoodMarkedEntry(entry: FoodEntry): boolean {
  return extractFoodMarks(entry).isMarked;
}

// ---------------------------------------------------------------------------
// per-entry text profile (structure only, readable entries only)
// ---------------------------------------------------------------------------

export type FoodShape =
  | "empty"
  | "single-line"
  | "paragraphs"
  | "list"
  | "mixed";

export const FOOD_SHAPE_LABELS: Readonly<Record<FoodShape, string>> =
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
 * writing beside a mark, never the food.
 */
export interface FoodTextProfile {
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
  shape: FoodShape;
  lengthBand: string;
}

export interface FoodLengthBand {
  id: string;
  label: string;
  minWords: number;
  maxWords: number | null;
}

export const FOOD_LENGTH_BANDS: readonly FoodLengthBand[] = Object.freeze([
  { id: "empty", label: "Empty", minWords: 0, maxWords: 0 },
  { id: "note", label: "Note (1–49 words)", minWords: 1, maxWords: 49 },
  { id: "short", label: "Short (50–199 words)", minWords: 50, maxWords: 199 },
  { id: "medium", label: "Medium (200–499 words)", minWords: 200, maxWords: 499 },
  { id: "long", label: "Long (500+ words)", minWords: 500, maxWords: null },
]);

function lengthBandFor(words: number): string {
  for (const band of FOOD_LENGTH_BANDS) {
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
export function profileFoodText(
  bodyText: string | undefined,
): FoodTextProfile {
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

  let shape: FoodShape;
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

/** One readable entry, profiled: its food marks and clock facts. */
export interface FoodEntryProfile {
  id: string;
  dateKey: string;
  /** YYYY-MM of the entry's local day. */
  monthKey: string;
  year: number;
  weekday: FoodWeekday;
  /** Local hour the entry was written, 0–23. Writing time only:
   *  it never stands in for when a meal happened. */
  writingHour: number;
  writingHourBand: FoodWritingHourBand;
  isMarked: boolean;
  source: FoodMarkSource;
  foods: string[];
  primaryFood: string | null;
  mealLabels: string[];
  primaryMealLabel: string | null;
  occasions: string[];
  canonicalOccasions: MealOccasion[];
  customOccasions: string[];
  primaryOccasion: string | null;
  bareMark: boolean;
  text: FoodTextProfile;
}

export interface FoodProfileOptions {
  timeZone?: string;
}

/**
 * Profile one entry, or null when it is not readable here (private/
 * locked, or a bad timestamp). Unmarked readable entries still
 * profile, with empty marks — the aggregate counts them plainly.
 */
export function profileFoodEntry(
  entry: FoodEntry,
  options: FoodProfileOptions = {},
): FoodEntryProfile | null {
  if (!Number.isFinite(entry.createdAt)) return null;
  if (isPrivateForAnalytics(entry)) return null;
  let key: string;
  let hour: number;
  try {
    key = dateKey(entry.createdAt, options.timeZone);
    hour = foodLocalHour(entry.createdAt, options.timeZone);
  } catch {
    return null;
  }
  const marks = extractFoodMarks(entry);
  return {
    id: entry.id,
    dateKey: key,
    monthKey: key.slice(0, 7),
    year: Number(key.slice(0, 4)),
    weekday: foodWeekdayOf(key),
    writingHour: hour,
    writingHourBand: foodWritingHourBandForHour(hour),
    isMarked: marks.isMarked,
    source: marks.source,
    foods: marks.foods,
    primaryFood: marks.primaryFood,
    mealLabels: marks.mealLabels,
    primaryMealLabel: marks.primaryMealLabel,
    occasions: marks.occasions,
    canonicalOccasions: marks.canonicalOccasions,
    customOccasions: marks.customOccasions,
    primaryOccasion: marks.primaryOccasion,
    bareMark: marks.bareMark,
    text: profileFoodText(entry.bodyText),
  };
}

function sortedEntries(entries: readonly FoodEntry[]): FoodEntry[] {
  return [...entries].sort(
    (a, b) =>
      (Number.isFinite(a.createdAt) ? a.createdAt : 0) -
        (Number.isFinite(b.createdAt) ? b.createdAt : 0) ||
      String(a.id).localeCompare(String(b.id)),
  );
}

/**
 * Readable entries declaring one food label (any position in their
 * food list), in timestamp order. The word is folded the same way
 * marks are, so "Tomato Soup" finds "tomato-soup". Private entries
 * never appear, even when they carry the mark.
 */
export function filterFoodEntries(
  entries: readonly FoodEntry[],
  food: string,
  options: FoodProfileOptions = {},
): FoodEntryProfile[] {
  const label = normalizeFoodLabel(food);
  if (!label) return [];
  const profiles: FoodEntryProfile[] = [];
  for (const entry of sortedEntries(entries)) {
    const profile = profileFoodEntry(entry, options);
    if (profile && profile.foods.includes(label)) profiles.push(profile);
  }
  return profiles;
}

/**
 * Readable entries declaring one meal occasion (canonical or the
 * writer's custom occasion word), in timestamp order. A meal label
 * with the same spelling does not match: the declaration kind is
 * part of the mark.
 */
export function filterMealOccasionEntries(
  entries: readonly FoodEntry[],
  occasion: string,
  options: FoodProfileOptions = {},
): FoodEntryProfile[] {
  const label = normalizeMealOccasion(occasion) ?? normalizeFoodLabel(occasion);
  if (!label) return [];
  const profiles: FoodEntryProfile[] = [];
  for (const entry of sortedEntries(entries)) {
    const profile = profileFoodEntry(entry, options);
    if (profile && profile.occasions.includes(label)) profiles.push(profile);
  }
  return profiles;
}

// ---------------------------------------------------------------------------
// authored prompts (an invitation to mark a meal, never a demand)
// ---------------------------------------------------------------------------

export interface FoodPrompt {
  id: string;
  text: string;
}

export const FOOD_PROMPTS: readonly FoodPrompt[] = Object.freeze([
  { id: "food-name-it", text: "Name a dish from today in the words you call it by." },
  { id: "food-occasion", text: "Breakfast, lunch, supper, a snack — mark the occasion in your own word for it." },
  { id: "food-one-detail", text: "One detail you noticed while eating: a taste, a texture, a sound." },
  { id: "food-where", text: "Where were you sitting for that meal? Note the place beside the mark." },
  { id: "food-company", text: "Who was at the table, if anyone? A name beside the meal is enough." },
  { id: "food-made-by", text: "Who made it — you, someone else, a shop counter? Note it as it was." },
  { id: "food-again", text: "If this dish has appeared before, what is the same? What is different?" },
  { id: "food-first-time", text: "A first taste of something: mark it, and one line on the moment." },
  { id: "food-season-here", text: "What season does this meal belong to, where you are? Mark the meal beside it." },
  { id: "food-table", text: "Describe the table itself: plates, light, what else was on it." },
  { id: "food-memory", text: "A meal from another year that came to mind today: name it as you remember it." },
  { id: "food-next", text: "A dish you are looking forward to: mark it now, write toward it later." },
]);

/**
 * The prompt for a calendar day, chosen deterministically from the
 * date key so every surface agrees. Null for a bad date key.
 */
export function foodPromptForDate(key: string): FoodPrompt | null {
  if (!isDateKey(key)) return null;
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return FOOD_PROMPTS[hash % FOOD_PROMPTS.length];
}

// ---------------------------------------------------------------------------
// descriptive aggregate over a range of entries
// ---------------------------------------------------------------------------

/** How often one writer label appears, and over what span. */
export interface FoodLabelTrace {
  label: string;
  /** Readable entries carrying the label (an entry counts once). */
  entries: number;
  /** Distinct writing days carrying the label. */
  days: number;
  firstDay: string;
  lastDay: string;
  /** Share of food-or-meal-marked entries, 0–1, rounded to 4 places. */
  share: number;
}

export interface FoodCountRow {
  label: string;
  entries: number;
}

/** One declared food label, described across every entry declaring it. */
export interface FoodTrace {
  /** The writer's food label, as normalized. Never categorized. */
  food: string;
  label: string;
  /** Readable entries declaring this food in any position. */
  entries: number;
  /** Entries where this is the first (primary) declared food. */
  primaryEntries: number;
  days: number;
  /** Words on entries declaring this food. An entry declaring two
   *  foods contributes its words to both traces; the module-level
   *  totals count each entry once. Writing beside the mark only. */
  words: number;
  primaryWords: number;
  medianWords: number | null;
  /** Entries as a share of food-or-meal-marked entries, 0–1. */
  shareOfMarked: number;
  /** Entries as a share of entries declaring any food, 0–1. */
  shareOfFoodEntries: number;
  firstDay: string | null;
  lastDay: string | null;
  /** Calendar days from first to last declaring day. */
  spanDays: number;
  /** Days from the last declaring day to today (negative if future). */
  daysSinceLast: number | null;
  /** Distinct YYYY-MM months declaring this food. */
  activeMonths: number;
  years: number[];
  /** Entry counts by weekday, Sunday first. */
  weekdayCounts: number[];
  /** Writing-hour bands of declaring entries (writing time only). */
  writingHourBands: Array<{
    band: FoodWritingHourBand;
    label: string;
    entries: number;
  }>;
  /** Occasions declared on the same entries (both declared, or absent). */
  occasions: FoodCountRow[];
  /** Meal labels declared on the same entries. */
  mealLabels: FoodCountRow[];
  /** Other foods declared on the same entries. */
  pairedFoods: FoodCountRow[];
  /** Declarations after a quiet stretch at/over the return threshold. */
  returns: number;
  /** Longest gap between declaring days, or null with one such day. */
  longestQuietDays: number | null;
}

/** One declared meal label, described across its entries. */
export interface MealLabelTrace {
  mealLabel: string;
  label: string;
  entries: number;
  primaryEntries: number;
  days: number;
  words: number;
  shareOfMarked: number;
  shareOfMealLabelEntries: number;
  firstDay: string | null;
  lastDay: string | null;
  spanDays: number;
  daysSinceLast: number | null;
  activeMonths: number;
  years: number[];
  weekdayCounts: number[];
  /** Foods declared on the same entries. */
  foods: FoodCountRow[];
  /** Occasions declared on the same entries. */
  occasions: FoodCountRow[];
  returns: number;
  longestQuietDays: number | null;
}

/** One declared meal occasion (canonical or custom), described. */
export interface MealOccasionTrace {
  occasion: string;
  label: string;
  isCustom: boolean;
  entries: number;
  primaryEntries: number;
  days: number;
  words: number;
  /** Distinct foods declared on entries declaring this occasion. */
  distinctFoods: number;
  distinctMealLabels: number;
  shareOfMarked: number;
  shareOfOccasionEntries: number;
  firstDay: string | null;
  lastDay: string | null;
  spanDays: number;
  daysSinceLast: number | null;
  activeMonths: number;
  years: number[];
  weekdayCounts: number[];
  /** Foods declared on the same entries, most-declared first. */
  foods: FoodCountRow[];
  mealLabels: FoodCountRow[];
  returns: number;
  longestQuietDays: number | null;
}

/** A step between primary foods on consecutive declaring entries. */
export interface FoodRoute {
  from: string;
  to: string;
  /** Consecutive declaring-entry steps taking this route. */
  steps: number;
  /** Of those steps, how many landed on the same calendar day. */
  sameDaySteps: number;
  firstDay: string;
  lastDay: string;
}

/** Two foods declared on the same entry. */
export interface FoodPair {
  foods: [string, string];
  entries: number;
  days: number;
  firstDay: string;
  lastDay: string;
}

export interface FoodRun {
  food: string;
  /** Consecutive declaring entries with this primary food. */
  entries: number;
  firstDay: string;
  lastDay: string;
}

/**
 * Order of the primary food mark through declaring entries in
 * timestamp order. This describes the order of marks only; it is
 * not a meal record and says nothing about eating between entries.
 */
export interface FoodSequence {
  /** Entries declaring a food, in the sequence. */
  sequenceEntries: number;
  /** Steps between consecutive declaring entries. */
  steps: number;
  /** Steps where the primary food stayed the same. */
  stays: number;
  /** Steps where the primary food changed. */
  changes: number;
  /** Changes landing on the same calendar day as the step before. */
  sameDayChanges: number;
  /** Changes to a food declared earlier in the sequence. */
  returnsAfterElsewhere: number;
  distinctPrimaryFoods: number;
  routes: FoodRoute[];
  routesOmitted: number;
  /** Entries declaring two or more foods at once. */
  coDeclaredEntries: number;
  pairs: FoodPair[];
  pairsOmitted: number;
  longestRun: FoodRun | null;
  /** The run the sequence currently ends in. */
  currentRun: FoodRun | null;
}

/** Breadth of declaring: how spread the marks are across foods. */
export interface FoodBreadth {
  distinctFoods: number;
  /** Total food declarations (an entry can declare several). */
  mentions: number;
  mentionsPerFoodEntry: number | null;
  /** Most-declared food and its share of mentions, or null.
   *  Frequency of marks only — not a preference, not a grade. */
  mostDeclaredFood: {
    food: string;
    entries: number;
    shareOfMentions: number;
  } | null;
  /**
   * Breadth-equivalent number of foods: 1 / sum(share^2) over
   * mention shares. Equals the distinct count when declarations
   * are evenly spread, and sits near 1 when one food holds nearly
   * all declarations. A description of spread, not a grade.
   */
  breadthEquivalentFoods: number | null;
  /** Foods declared on exactly one entry. */
  singleEntryFoods: number;
  /** Foods declared on two or more distinct days. */
  multiDayFoods: number;
}

/** A run of consecutive calendar days each carrying a mark. */
export interface FoodDeclaredDayRun {
  firstDay: string;
  lastDay: string;
  /** Calendar days in the run. */
  days: number;
  /** Food-or-meal-marked entries inside the run. */
  entries: number;
}

/**
 * Runs and quiet gaps between days that carry a food or meal mark.
 * A quiet day here means only that no readable entry that day
 * declared food or a meal — it says nothing about the day itself,
 * and nothing is subtracted for it.
 */
export interface FoodDeclaredDays {
  /** Distinct days with at least one marked entry. */
  days: number;
  /** Runs of consecutive declared days, in calendar order. */
  runs: FoodDeclaredDayRun[];
  runsOmitted: number;
  longestRun: FoodDeclaredDayRun | null;
  /** The run ending on the most recent declared day. */
  latestRun: FoodDeclaredDayRun | null;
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

export interface FoodMonthUse {
  /** YYYY-MM. */
  monthKey: string;
  markedEntries: number;
  foodEntries: number;
  days: number;
  words: number;
  distinctFoods: number;
  distinctOccasions: number;
  /** Foods first declared in this month (in these entries), capped. */
  newFoods: string[];
  newFoodsOmitted: number;
}

export interface FoodYearUse {
  year: number;
  markedEntries: number;
  foodEntries: number;
  days: number;
  words: number;
  distinctFoods: number;
  distinctOccasions: number;
  newFoods: string[];
  newFoodsOmitted: number;
}

/** One side of the recent-vs-prior window comparison. */
export interface FoodWindow {
  startDay: string;
  endDay: string;
  markedEntries: number;
  foodEntries: number;
  days: number;
  words: number;
  distinctFoods: number;
  distinctOccasions: number;
  /** Foods first declared inside this window, capped. */
  newFoods: string[];
  newFoodsOmitted: number;
  /** Most-declared foods in the window, capped. */
  mostDeclaredFoods: FoodCountRow[];
}

export interface FoodReturn {
  food: string;
  /** Day the food was declared again. */
  returnedOn: string;
  /** Day it was declared before the quiet stretch. */
  previousDay: string;
  quietDays: number;
}

export interface FoodDepth {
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
  /** Readable entries with a usable food or meal mark. */
  markedEntries: number;
  /** Readable entries with no usable food or meal mark. */
  unmarkedEntries: number;
  /** Entries the writer explicitly marked food/meal/ate: false. */
  explicitOffEntries: number;
  /** Marked entries declaring at least one food label. */
  foodEntries: number;
  /** Marked entries declaring at least one meal label. */
  mealLabelEntries: number;
  /** Marked entries declaring at least one meal occasion. */
  occasionEntries: number;
  /** Marked entries with a bare mark and no detail. */
  bareOnlyEntries: number;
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
  foods: FoodTrace[];
  foodsOmitted: number;
  distinctFoods: number;
  breadth: FoodBreadth;
  mealLabels: MealLabelTrace[];
  mealLabelsOmitted: number;
  distinctMealLabels: number;
  /** Declared occasions plus canonical zero rows, declared first. */
  occasions: MealOccasionTrace[];
  occasionsOmitted: number;
  distinctOccasions: number;
  sequence: FoodSequence;
  declaredDays: FoodDeclaredDays;
  months: FoodMonthUse[];
  monthsOmitted: number;
  years: FoodYearUse[];
  recentWindow: FoodWindow;
  priorWindow: FoodWindow;
  windowDays: number;
  /** Returns to a food after a quiet stretch, most recent first. */
  returns: FoodReturn[];
  returnCount: number;
  returnAfterQuietDays: number;
  weekdays: Array<{
    weekday: FoodWeekday;
    label: string;
    markedEntries: number;
    foodEntries: number;
    words: number;
    share: number;
  }>;
  writingHourBands: Array<{
    band: FoodWritingHourBand;
    label: string;
    markedEntries: number;
    foodEntries: number;
    words: number;
    share: number;
  }>;
  shapes: Array<{
    shape: FoodShape;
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
  profiles: FoodEntryProfile[];
  profilesOmitted: number;
  /** Gated plain-language observations; empty when data is thin. */
  observations: string[];
}

export interface FoodDepthOptions {
  today?: string;
  timeZone?: string;
  maxProfiles?: number;
  maxFoods?: number;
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
): FoodCountRow[] {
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
  hourBandCounts: Map<FoodWritingHourBand, number>;
  firstDay: string;
  lastDay: string;
}

function newAccum(profile: FoodEntryProfile): LabelAccum {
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
    firstDay: profile.dateKey,
    lastDay: profile.dateKey,
  };
}

function accumulate(
  acc: LabelAccum,
  profile: FoodEntryProfile,
  isPrimary: boolean,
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
  if (profile.dateKey < acc.firstDay) acc.firstDay = profile.dateKey;
  if (profile.dateKey > acc.lastDay) acc.lastDay = profile.dateKey;
  if (isPrimary) {
    acc.primaryEntries++;
    acc.primaryWords += profile.text.words;
  }
}

/** Returns + longest quiet stretch for one label's declaring days. */
function quietStats(
  ownDaysSorted: readonly string[],
  returnAfterQuietDays: number,
): { returns: number; longestQuietDays: number | null; returnDays: Array<{ returnedOn: string; previousDay: string; quietDays: number }> } {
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

/**
 * Describe the food and meals the writer declared across entries.
 *
 * Deterministic and order-independent: entries are read in
 * timestamp order (id breaks ties), so shuffling the input changes
 * nothing. Private/locked entries count by existence only and sit
 * in no trace; entries with an unusable timestamp are counted as
 * invalid and excluded. An unusable `today` falls back to the real
 * today in `timeZone`; an unknown `timeZone` falls back to UTC
 * rather than throwing.
 */
export function foodDepth(
  entries: readonly FoodEntry[],
  options: FoodDepthOptions = {},
): FoodDepth {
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
    FOOD_DEPTH_DEFAULT_MAX_PROFILES,
  );
  const maxFoods = clampCap(options.maxFoods, FOOD_DEPTH_DEFAULT_MAX_FOODS);
  const maxLabels = clampCap(options.maxLabels, FOOD_DEPTH_DEFAULT_MAX_LABELS);
  const returnAfterQuietDays = Math.max(
    0,
    Math.trunc(
      Number.isFinite(options.returnAfterQuietDays)
        ? (options.returnAfterQuietDays as number)
        : FOOD_DEPTH_DEFAULT_RETURN_QUIET_DAYS,
    ),
  );
  const windowDays = Math.min(
    366,
    Math.max(
      1,
      Math.trunc(
        Number.isFinite(options.windowDays)
          ? (options.windowDays as number)
          : FOOD_DEPTH_DEFAULT_WINDOW_DAYS,
      ),
    ),
  );

  let invalidEntries = 0;
  let privateExcluded = 0;
  let futureEntries = 0;
  let explicitOffEntries = 0;
  let truncatedMarks = 0;
  const invalidMarkCounts = new Map<string, number>();
  const profilesAll: FoodEntryProfile[] = [];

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
    const marks = extractFoodMarks(entry);
    if (marks.source === "explicit-off") explicitOffEntries++;
    truncatedMarks += marks.truncatedMarks;
    for (const mark of marks.invalidMarks) {
      invalidMarkCounts.set(mark, (invalidMarkCounts.get(mark) ?? 0) + 1);
    }
    const profile = profileFoodEntry(entry, { timeZone });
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
  const foodProfiles = marked.filter((p) => p.foods.length > 0);
  const foodEntries = foodProfiles.length;
  const mealLabelEntries = marked.filter((p) => p.mealLabels.length > 0).length;
  const occasionEntries = marked.filter((p) => p.occasions.length > 0).length;
  const bareOnlyEntries = marked.filter(
    (p) =>
      p.foods.length === 0 && p.mealLabels.length === 0 && p.occasions.length === 0,
  ).length;
  const writingDayKeys = [...new Set(profilesAll.map((p) => p.dateKey))].sort();
  const markedDayKeys = [...new Set(marked.map((p) => p.dateKey))].sort();
  const firstDay = writingDayKeys[0] ?? null;
  const lastDay = writingDayKeys[writingDayKeys.length - 1] ?? null;
  const firstMarkedDay = markedDayKeys[0] ?? null;
  const lastMarkedDay = markedDayKeys[markedDayKeys.length - 1] ?? null;

  // --- food traces ----------------------------------------------------------
  interface FoodAccum extends LabelAccum {
    occasions: Map<string, number>;
    mealLabels: Map<string, number>;
    pairedFoods: Map<string, number>;
  }
  const foodAccums = new Map<string, FoodAccum>();
  for (const profile of foodProfiles) {
    for (const food of profile.foods) {
      let acc = foodAccums.get(food);
      if (!acc) {
        acc = {
          ...newAccum(profile),
          occasions: new Map(),
          mealLabels: new Map(),
          pairedFoods: new Map(),
        };
        foodAccums.set(food, acc);
      }
      accumulate(acc, profile, profile.primaryFood === food);
      countInto(acc.occasions, profile.occasions);
      countInto(acc.mealLabels, profile.mealLabels);
      countInto(
        acc.pairedFoods,
        profile.foods.filter((other) => other !== food),
      );
    }
  }

  const allReturns: FoodReturn[] = [];
  const allFoodTraces: FoodTrace[] = [...foodAccums.entries()]
    .map(([food, acc]) => {
      const ownDays = [...acc.days].sort();
      const quiet = quietStats(ownDays, returnAfterQuietDays);
      for (const ret of quiet.returnDays) {
        allReturns.push({ food, ...ret });
      }
      return {
        food,
        label: displayFoodLabel(food),
        entries: acc.entries,
        primaryEntries: acc.primaryEntries,
        days: acc.days.size,
        words: acc.words,
        primaryWords: acc.primaryWords,
        medianWords: median(acc.wordCounts),
        shareOfMarked: shareOf(acc.entries, markedEntries),
        shareOfFoodEntries: shareOf(acc.entries, foodEntries),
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
        writingHourBands: FOOD_WRITING_HOUR_BANDS.map((band) => ({
          band: band.id,
          label: band.label,
          entries: acc.hourBandCounts.get(band.id) ?? 0,
        })),
        occasions: topCounts(acc.occasions, 5),
        mealLabels: topCounts(acc.mealLabels, 5),
        pairedFoods: topCounts(acc.pairedFoods, 5),
        returns: quiet.returns,
        longestQuietDays: quiet.longestQuietDays,
      };
    })
    .sort((a, b) => byEntriesThenFirst(a, b) || a.food.localeCompare(b.food));
  const foods = allFoodTraces.slice(0, maxFoods);
  const distinctFoods = allFoodTraces.length;

  const mentions = foodProfiles.reduce((sum, p) => sum + p.foods.length, 0);
  const breadth: FoodBreadth = {
    distinctFoods,
    mentions,
    mentionsPerFoodEntry:
      foodEntries > 0 ? round2(mentions / foodEntries) : null,
    mostDeclaredFood:
      allFoodTraces.length > 0
        ? {
            food: allFoodTraces[0].food,
            entries: allFoodTraces[0].entries,
            shareOfMentions: shareOf(allFoodTraces[0].entries, mentions),
          }
        : null,
    breadthEquivalentFoods:
      mentions > 0
        ? round2(
            1 /
              allFoodTraces.reduce(
                (sum, trace) => sum + (trace.entries / mentions) ** 2,
                0,
              ),
          )
        : null,
    singleEntryFoods: allFoodTraces.filter((t) => t.entries === 1).length,
    multiDayFoods: allFoodTraces.filter((t) => t.days >= 2).length,
  };

  // --- meal label traces ------------------------------------------------------
  interface MealLabelAccum extends LabelAccum {
    foods: Map<string, number>;
    occasions: Map<string, number>;
  }
  const mealLabelAccums = new Map<string, MealLabelAccum>();
  for (const profile of marked) {
    for (const mealLabel of profile.mealLabels) {
      let acc = mealLabelAccums.get(mealLabel);
      if (!acc) {
        acc = { ...newAccum(profile), foods: new Map(), occasions: new Map() };
        mealLabelAccums.set(mealLabel, acc);
      }
      accumulate(acc, profile, profile.primaryMealLabel === mealLabel);
      countInto(acc.foods, profile.foods);
      countInto(acc.occasions, profile.occasions);
    }
  }
  const allMealLabelTraces: MealLabelTrace[] = [...mealLabelAccums.entries()]
    .map(([mealLabel, acc]) => {
      const ownDays = [...acc.days].sort();
      const quiet = quietStats(ownDays, returnAfterQuietDays);
      return {
        mealLabel,
        label: displayFoodLabel(mealLabel),
        entries: acc.entries,
        primaryEntries: acc.primaryEntries,
        days: acc.days.size,
        words: acc.words,
        shareOfMarked: shareOf(acc.entries, markedEntries),
        shareOfMealLabelEntries: shareOf(acc.entries, mealLabelEntries),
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
        foods: topCounts(acc.foods, 5),
        occasions: topCounts(acc.occasions, 5),
        returns: quiet.returns,
        longestQuietDays: quiet.longestQuietDays,
      };
    })
    .sort(
      (a, b) => byEntriesThenFirst(a, b) || a.mealLabel.localeCompare(b.mealLabel),
    );
  const mealLabels = allMealLabelTraces.slice(0, maxLabels);
  const distinctMealLabels = allMealLabelTraces.length;

  // --- occasion traces (canonical zero rows kept visible) ---------------------
  interface OccasionAccum extends LabelAccum {
    foods: Map<string, number>;
    mealLabels: Map<string, number>;
    distinctFoods: Set<string>;
    distinctMealLabels: Set<string>;
  }
  const occasionAccums = new Map<string, OccasionAccum>();
  for (const profile of marked) {
    for (const occasion of profile.occasions) {
      let acc = occasionAccums.get(occasion);
      if (!acc) {
        acc = {
          ...newAccum(profile),
          foods: new Map(),
          mealLabels: new Map(),
          distinctFoods: new Set(),
          distinctMealLabels: new Set(),
        };
        occasionAccums.set(occasion, acc);
      }
      accumulate(acc, profile, profile.primaryOccasion === occasion);
      countInto(acc.foods, profile.foods);
      countInto(acc.mealLabels, profile.mealLabels);
      for (const food of profile.foods) acc.distinctFoods.add(food);
      for (const mealLabel of profile.mealLabels) {
        acc.distinctMealLabels.add(mealLabel);
      }
    }
  }
  const customOccasionLabels = [
    ...new Set(marked.flatMap((p) => p.customOccasions)),
  ].sort();
  const occasionIds: Array<{ occasion: string; isCustom: boolean }> = [
    ...MEAL_OCCASIONS.map((occasion) => ({
      occasion: occasion as string,
      isCustom: false,
    })),
    ...customOccasionLabels.map((occasion) => ({ occasion, isCustom: true })),
  ];
  const allOccasionTraces: MealOccasionTrace[] = occasionIds
    .map(({ occasion, isCustom }) => {
      const acc = occasionAccums.get(occasion);
      const ownDays = acc ? [...acc.days].sort() : [];
      const quiet = quietStats(ownDays, returnAfterQuietDays);
      return {
        occasion,
        label: isCustom
          ? displayFoodLabel(occasion)
          : MEAL_OCCASION_LABELS[occasion as MealOccasion],
        isCustom,
        entries: acc?.entries ?? 0,
        primaryEntries: acc?.primaryEntries ?? 0,
        days: acc?.days.size ?? 0,
        words: acc?.words ?? 0,
        distinctFoods: acc?.distinctFoods.size ?? 0,
        distinctMealLabels: acc?.distinctMealLabels.size ?? 0,
        shareOfMarked: shareOf(acc?.entries ?? 0, markedEntries),
        shareOfOccasionEntries: shareOf(acc?.entries ?? 0, occasionEntries),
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
        activeMonths: acc?.months.size ?? 0,
        years: acc ? [...acc.years].sort((a, b) => a - b) : [],
        weekdayCounts: acc?.weekdayCounts ?? [0, 0, 0, 0, 0, 0, 0],
        foods: acc ? topCounts(acc.foods, 5) : [],
        mealLabels: acc ? topCounts(acc.mealLabels, 5) : [],
        returns: quiet.returns,
        longestQuietDays: quiet.longestQuietDays,
      };
    })
    .sort((a, b) => {
      const declaredOrder =
        Number(b.entries > 0) - Number(a.entries > 0) ||
        byEntriesThenFirst(a, b);
      if (declaredOrder !== 0) return declaredOrder;
      const orderOf = (trace: MealOccasionTrace): number =>
        trace.isCustom
          ? MEAL_OCCASIONS.length
          : MEAL_OCCASIONS.indexOf(trace.occasion as MealOccasion);
      return orderOf(a) - orderOf(b) || a.occasion.localeCompare(b.occasion);
    });
  const occasions = allOccasionTraces.slice(0, maxLabels);
  const distinctOccasions = allOccasionTraces.filter(
    (trace) => trace.entries > 0,
  ).length;

  // --- sequence of primary food marks + co-declared pairs ----------------------
  const routeMap = new Map<string, FoodRoute>();
  let stays = 0;
  let changes = 0;
  let sameDayChanges = 0;
  let returnsAfterElsewhere = 0;
  const seenPrimary = new Set<string>();
  const runs: FoodRun[] = [];
  for (let i = 0; i < foodProfiles.length; i++) {
    const profile = foodProfiles[i];
    const primary = profile.primaryFood as string;
    const lastRun = runs[runs.length - 1];
    if (lastRun && lastRun.food === primary) {
      lastRun.entries++;
      lastRun.lastDay = profile.dateKey;
    } else {
      runs.push({
        food: primary,
        entries: 1,
        firstDay: profile.dateKey,
        lastDay: profile.dateKey,
      });
    }
    if (i > 0) {
      const previous = foodProfiles[i - 1];
      const from = previous.primaryFood as string;
      const key = `${from}\u0000${primary}`;
      const route = routeMap.get(key);
      if (route) {
        route.steps++;
        if (previous.dateKey === profile.dateKey) route.sameDaySteps++;
        route.lastDay = profile.dateKey;
      } else {
        routeMap.set(key, {
          from,
          to: primary,
          steps: 1,
          sameDaySteps: previous.dateKey === profile.dateKey ? 1 : 0,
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
      b.steps - a.steps ||
      a.from.localeCompare(b.from) ||
      a.to.localeCompare(b.to),
  );

  interface PairAccum {
    foods: [string, string];
    entries: number;
    days: Set<string>;
    firstDay: string;
    lastDay: string;
  }
  const pairMap = new Map<string, PairAccum>();
  let coDeclaredEntries = 0;
  for (const profile of foodProfiles) {
    if (profile.foods.length >= 2) coDeclaredEntries++;
    const sortedFoods = [...profile.foods].sort();
    for (let i = 0; i < sortedFoods.length; i++) {
      for (let j = i + 1; j < sortedFoods.length; j++) {
        const pair: [string, string] = [sortedFoods[i], sortedFoods[j]];
        const key = pair.join("\u0000");
        const acc = pairMap.get(key);
        if (acc) {
          acc.entries++;
          acc.days.add(profile.dateKey);
          if (profile.dateKey < acc.firstDay) acc.firstDay = profile.dateKey;
          if (profile.dateKey > acc.lastDay) acc.lastDay = profile.dateKey;
        } else {
          pairMap.set(key, {
            foods: pair,
            entries: 1,
            days: new Set([profile.dateKey]),
            firstDay: profile.dateKey,
            lastDay: profile.dateKey,
          });
        }
      }
    }
  }
  const allPairs: FoodPair[] = [...pairMap.values()]
    .map((acc) => ({
      foods: acc.foods,
      entries: acc.entries,
      days: acc.days.size,
      firstDay: acc.firstDay,
      lastDay: acc.lastDay,
    }))
    .sort(
      (a, b) =>
        b.entries - a.entries ||
        a.foods[0].localeCompare(b.foods[0]) ||
        a.foods[1].localeCompare(b.foods[1]),
    );
  const longestRun =
    runs.length > 0
      ? [...runs].sort(
          (a, b) =>
            b.entries - a.entries || a.firstDay.localeCompare(b.firstDay),
        )[0]
      : null;
  const sequence: FoodSequence = {
    sequenceEntries: foodProfiles.length,
    steps: Math.max(0, foodProfiles.length - 1),
    stays,
    changes,
    sameDayChanges,
    returnsAfterElsewhere,
    distinctPrimaryFoods: seenPrimary.size,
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
  const dayRuns: FoodDeclaredDayRun[] = [];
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
  let longestQuiet: FoodDeclaredDays["longestQuiet"] = null;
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
  const declaredDays: FoodDeclaredDays = {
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
  const firstDeclaredByFood = new Map<
    string,
    { day: string; order: number }
  >();
  let declarationOrder = 0;
  for (const profile of foodProfiles) {
    for (const food of profile.foods) {
      if (!firstDeclaredByFood.has(food)) {
        firstDeclaredByFood.set(food, {
          day: profile.dateKey,
          order: declarationOrder++,
        });
      }
    }
  }
  const newFoodsIn = (
    startDay: string,
    endDay: string,
  ): { newFoods: string[]; newFoodsOmitted: number } => {
    const fresh = [...firstDeclaredByFood.entries()]
      .filter(([, first]) => first.day >= startDay && first.day <= endDay)
      .sort(
        (a, b) =>
          a[1].day.localeCompare(b[1].day) || a[1].order - b[1].order,
      )
      .map(([food]) => food);
    return {
      newFoods: fresh.slice(0, MAX_NEW_FOODS_PER_PERIOD),
      newFoodsOmitted: Math.max(0, fresh.length - MAX_NEW_FOODS_PER_PERIOD),
    };
  };

  interface PeriodAccum {
    markedEntries: number;
    foodEntries: number;
    days: Set<string>;
    words: number;
    foods: Set<string>;
    occasions: Set<string>;
  }
  const newPeriod = (): PeriodAccum => ({
    markedEntries: 0,
    foodEntries: 0,
    days: new Set(),
    words: 0,
    foods: new Set(),
    occasions: new Set(),
  });
  const addToPeriod = (acc: PeriodAccum, profile: FoodEntryProfile): void => {
    acc.markedEntries++;
    if (profile.foods.length > 0) acc.foodEntries++;
    acc.days.add(profile.dateKey);
    acc.words += profile.text.words;
    for (const food of profile.foods) acc.foods.add(food);
    for (const occasion of profile.occasions) acc.occasions.add(occasion);
  };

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
  const allMonths: FoodMonthUse[] = [...monthAccums.entries()]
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
        markedEntries: acc.markedEntries,
        foodEntries: acc.foodEntries,
        days: acc.days.size,
        words: acc.words,
        distinctFoods: acc.foods.size,
        distinctOccasions: acc.occasions.size,
        ...newFoodsIn(monthStart, monthEnd),
      };
    });
  const years: FoodYearUse[] = [...yearAccums.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([year, acc]) => ({
      year,
      markedEntries: acc.markedEntries,
      foodEntries: acc.foodEntries,
      days: acc.days.size,
      words: acc.words,
      distinctFoods: acc.foods.size,
      distinctOccasions: acc.occasions.size,
      ...newFoodsIn(`${year}-01-01`, `${year}-12-31`),
    }));

  const windowFor = (startDay: string, endDay: string): FoodWindow => {
    const acc = newPeriod();
    const foodCounts = new Map<string, number>();
    for (const profile of marked) {
      if (profile.dateKey < startDay || profile.dateKey > endDay) continue;
      addToPeriod(acc, profile);
      countInto(foodCounts, profile.foods);
    }
    return {
      startDay,
      endDay,
      markedEntries: acc.markedEntries,
      foodEntries: acc.foodEntries,
      days: acc.days.size,
      words: acc.words,
      distinctFoods: acc.foods.size,
      distinctOccasions: acc.occasions.size,
      ...newFoodsIn(startDay, endDay),
      mostDeclaredFoods: topCounts(foodCounts, 5),
    };
  };
  const recentStart = addDays(today, -(windowDays - 1));
  const recentWindow = windowFor(recentStart, today);
  const priorWindow = windowFor(
    addDays(recentStart, -windowDays),
    addDays(recentStart, -1),
  );

  // --- weekdays, writing hours, shapes, length bands (marked entries) ---------
  const weekdays = FOOD_WEEKDAY_LABELS.map((label, weekday) => {
    const own = marked.filter((p) => p.weekday === weekday);
    return {
      weekday: weekday as FoodWeekday,
      label,
      markedEntries: own.length,
      foodEntries: own.filter((p) => p.foods.length > 0).length,
      words: own.reduce((sum, p) => sum + p.text.words, 0),
      share: shareOf(own.length, markedEntries),
    };
  });
  const writingHourBands = FOOD_WRITING_HOUR_BANDS.map((band) => {
    const own = marked.filter((p) => p.writingHourBand === band.id);
    return {
      band: band.id,
      label: band.label,
      markedEntries: own.length,
      foodEntries: own.filter((p) => p.foods.length > 0).length,
      words: own.reduce((sum, p) => sum + p.text.words, 0),
      share: shareOf(own.length, markedEntries),
    };
  });
  const shapes = (Object.keys(FOOD_SHAPE_LABELS) as FoodShape[]).map(
    (shape) => {
      const own = marked.filter((p) => p.text.shape === shape);
      return {
        shape,
        label: FOOD_SHAPE_LABELS[shape],
        entries: own.length,
        share: shareOf(own.length, markedEntries),
      };
    },
  );
  const lengthBands = FOOD_LENGTH_BANDS.map((band) => {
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
      b.returnedOn.localeCompare(a.returnedOn) || a.food.localeCompare(b.food),
  );

  const observations: string[] = [];
  if (markedEntries >= FOOD_DEPTH_MIN_OBSERVATION_SAMPLE) {
    const top = allFoodTraces[0];
    const tied =
      top !== undefined &&
      allFoodTraces.filter((trace) => trace.entries === top.entries).length > 1;
    if (top && !tied && top.entries >= 2) {
      observations.push(
        `“${top.label}” is the most frequently declared food label: ${top.entries} ${plural(top.entries, "entry", "entries")} on ${top.days} ${plural(top.days, "day", "days")}. That describes the marks, not a preference.`,
      );
    }
    if (foodEntries >= FOOD_DEPTH_MIN_OBSERVATION_SAMPLE && distinctFoods > 1) {
      observations.push(
        `${distinctFoods} different food labels appear across ${foodEntries} entries declaring a food, ${breadth.singleEntryFoods} of them on a single entry.`,
      );
    }
    const topPair = allPairs[0];
    if (topPair && topPair.entries >= 2) {
      observations.push(
        `“${displayFoodLabel(topPair.foods[0])}” and “${displayFoodLabel(topPair.foods[1])}” are declared together on ${topPair.entries} entries.`,
      );
    }
    const topOccasion = allOccasionTraces.find((trace) => trace.entries > 0);
    if (topOccasion && occasionEntries >= FOOD_DEPTH_MIN_OBSERVATION_SAMPLE) {
      observations.push(
        `${topOccasion.label} is the most frequently declared meal occasion: ${topOccasion.entries} of ${occasionEntries} entries declaring an occasion.`,
      );
    }
    if (returnsSorted.length > 0 && returnAfterQuietDays > 0) {
      const latest = returnsSorted[0];
      observations.push(
        `Coming back counts here: ${returnsSorted.length} ${plural(returnsSorted.length, "food was", "foods were")} declared again after at least ${returnAfterQuietDays} quiet ${plural(returnAfterQuietDays, "day", "days")}, most recently “${displayFoodLabel(latest.food)}” on ${latest.returnedOn}. The earlier declarations stayed counted the whole time.`,
      );
    }
    if (recentWindow.markedEntries > 0 || priorWindow.markedEntries > 0) {
      observations.push(
        `In the last ${windowDays} days, ${recentWindow.markedEntries} ${plural(recentWindow.markedEntries, "entry carries", "entries carry")} a food or meal mark on ${recentWindow.days} ${plural(recentWindow.days, "day", "days")}; in the ${windowDays} days before that, ${priorWindow.markedEntries} on ${priorWindow.days} ${plural(priorWindow.days, "day", "days")}.`,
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
      ? `No food or meal marks declared on ${readableEntries} readable ${plural(readableEntries, "entry", "entries")}.${exclusionNote}${invalidNote}${futureNote}`
      : `Food or meal marks you declared appear on ${markedEntries} of ${readableEntries} readable ${plural(readableEntries, "entry", "entries")}, across ${markedDayKeys.length} ${plural(markedDayKeys.length, "day", "days")} and ${distinctFoods} food ${plural(distinctFoods, "label", "labels")}.${exclusionNote}${invalidNote}${futureNote}`;

  const profiles =
    maxProfiles === 0 ? [] : profilesAll.slice(-maxProfiles);
  return {
    disclaimer: FOOD_DEPTH_DISCLAIMER,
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
    foodEntries,
    mealLabelEntries,
    occasionEntries,
    bareOnlyEntries,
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
    foods,
    foodsOmitted: Math.max(0, allFoodTraces.length - foods.length),
    distinctFoods,
    breadth,
    mealLabels,
    mealLabelsOmitted: Math.max(
      0,
      allMealLabelTraces.length - mealLabels.length,
    ),
    distinctMealLabels,
    occasions,
    occasionsOmitted: Math.max(0, allOccasionTraces.length - occasions.length),
    distinctOccasions,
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

export interface FoodDepthChartBar {
  food: string;
  label: string;
  entries: number;
  days: number;
  /** entries / maxEntries, 0–1, rounded to 4 places. */
  width: number;
}

export interface FoodDepthChart {
  label: string;
  maxEntries: number;
  bars: FoodDepthChartBar[];
}

/** Bars for the declared foods, most-declared first. */
export function foodDepthChart(depth: FoodDepth): FoodDepthChart {
  const declared = depth.foods.filter((trace) => trace.entries > 0);
  const maxEntries = declared.reduce(
    (max, trace) => Math.max(max, trace.entries),
    0,
  );
  return {
    label:
      depth.foodEntries === 0
        ? "No declared food labels."
        : `Declared food labels across ${depth.foodEntries} ${plural(depth.foodEntries, "entry", "entries")} declaring a food.`,
    maxEntries,
    bars: declared.map((trace) => ({
      food: trace.food,
      label: trace.label,
      entries: trace.entries,
      days: trace.days,
      width: maxEntries > 0 ? round4(trace.entries / maxEntries) : 0,
    })),
  };
}

/** Plain-text rendering of the depth, disclaimer included. */
export function foodDepthText(depth: FoodDepth): string {
  const lines: string[] = [depth.label];
  for (const trace of depth.foods.filter((t) => t.entries > 0)) {
    lines.push(
      `${trace.label} (${trace.food}): ${trace.entries} ${plural(trace.entries, "entry", "entries")} on ${trace.days} ${plural(trace.days, "day", "days")}`,
    );
  }
  const occasionRows = depth.occasions.filter((row) => row.entries > 0);
  if (occasionRows.length > 0) {
    lines.push(
      `Declared meal occasions: ${occasionRows
        .map((row) => `${row.occasion} ${row.entries}`)
        .join(", ")} (of ${depth.occasionEntries} entries declaring an occasion, each as stated).`,
    );
  }
  if (depth.sequence.steps > 0) {
    lines.push(
      `Primary food label in entry order: stayed on ${depth.sequence.stays} of ${depth.sequence.steps} steps, changed on ${depth.sequence.changes}.`,
    );
  }
  if (depth.declaredDays.days > 0) {
    const longest = depth.declaredDays.longestRun;
    lines.push(
      `Food or meal marks sit on ${depth.declaredDays.days} ${plural(depth.declaredDays.days, "day", "days")}${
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
