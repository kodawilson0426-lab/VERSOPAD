/*
 * VersoPad home depth — pure functions, no I/O.
 *
 * Descriptive patterns in the home marks a writer declared on
 * journal entries: the writer's own name(s) for a home, the spaces,
 * activities, descriptors, markers, companions, and changes they
 * noted beside it, the relation and company they declared, how
 * those marks recur across days, months, and years, the order of
 * primary home marks through entries, recent windows beside the
 * windows before them, and returns to a named home mark after a
 * quiet stretch.
 *
 * Writer-declared only, by design:
 * - A home exists here only when the writer marked it: a `home` /
 *   `declaredHome` / `homeName(s)` / `homes` field, or a `home:` /
 *   `home-name:` tag (plus the `home-relation:` / `home-company:` /
 *   `home-space:` / `home-room:` / `home-activity:` /
 *   `home-descriptor:` / `home-marker:` / `home-companion:` /
 *   `home-change:` tags and their fields). Titles and body text are
 *   NEVER scanned: an entry describing a kitchen, a move, or a
 *   childhood house, with no mark, is an unmarked entry here,
 *   whatever it describes. Bare ordinary tags such as `house`,
 *   `apartment`, `family`, `kitchen`, or `cozy` are ordinary tags,
 *   not home marks — only the namespaced spellings above count.
 * - No location and no household reading, ever. This module reads
 *   no address, coordinates, device location, or time-zone-derived
 *   place; a time zone only decides which local day and hour an
 *   entry falls on. Extra fields a caller passes (address,
 *   latitude, household size, tenure, …) are ignored, not copied
 *   into any result. A home is a writer's label ("north-house",
 *   "grandmas", "the-blue-door-place"), kept in the writer's words
 *   after light normalization; two labels are the same home here
 *   only when they normalize to the same label, and the module
 *   never merges labels it merely suspects match. Nothing is
 *   inferred from a label itself: "first-apartment" carries no
 *   relation, space, or company until the writer declares one, and
 *   a declared relation ("current", "remembered", …) is recorded
 *   as declared — this module does not verify where the writer
 *   lives, lived, or stays.
 * - Relation and company are the writer's declared words. A small
 *   alias table folds obvious spellings ("past" reads as the former
 *   relation, "solo" as alone); a word outside the table is kept
 *   as a custom value, counted as written, never guessed at and
 *   never dropped. Spaces, activities, descriptors, markers,
 *   companions, and changes are likewise the writer's vocabulary,
 *   counted as written and never merged, reworded, or sorted into
 *   kinds the writer did not name.
 * - Nothing here grades a home or a way of living. There is no
 *   score, no ranking of homes, spaces, or descriptors, and no
 *   notion of a home kept well or badly, lived in rightly or
 *   wrongly. Descriptor words are counted exactly as written,
 *   beside the entries that carry them; mood words, energy marks,
 *   and methods counted beside a home are writer tags on those
 *   entries — co-occurrence counts with sample sizes, never a
 *   cause and never a claim about what a home does to the writer.
 *   The order of primary home marks describes the order of marks,
 *   not moves: the module does not know, and does not claim, where
 *   the writer was between entries or whether anyone moved.
 * - No schedule and nothing to keep up: marked days add up and stay
 *   counted, a quiet stretch subtracts nothing, and naming a home
 *   again after a long gap is counted as a return. "First named"
 *   means first named in these entries, never first lived in.
 * - Private means private, as in the other depth modules: a
 *   private or locked entry contributes an existence count only.
 *   Its home marks, tags, and text are never read, and every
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

export const HOME_DEPTH_DISCLAIMER =
  "These patterns only arrange the home marks you declared yourself — " +
  "names, relations, company, spaces, activities, descriptors, markers, " +
  "companions, and changes on your entries. They do not read your entries " +
  "for a home, locate or identify a household, or judge a home or how " +
  "anyone lives.";

/** Default safety cap on shown per-entry profiles; most recent kept. */
export const HOME_DEPTH_DEFAULT_MAX_PROFILES = 200;
/** Default safety cap on shown home traces; most-named kept. */
export const HOME_DEPTH_DEFAULT_MAX_HOMES = 48;
/** Default safety cap on shown labels (spaces, markers, …). */
export const HOME_DEPTH_DEFAULT_MAX_LABELS = 24;
/** Quiet days before naming a home again counts as a return. */
export const HOME_DEPTH_DEFAULT_RETURN_QUIET_DAYS = 30;
/** Length of the recent window compared with the window before it. */
export const HOME_DEPTH_DEFAULT_WINDOW_DAYS = 30;
/** Marked entries a pattern needs before an observation describes it. */
export const HOME_DEPTH_MIN_OBSERVATION_SAMPLE = 5;

/** Homes named on a single entry at most; extras are counted. */
const MAX_HOMES_PER_ENTRY = 8;
const MAX_SPACES_PER_ENTRY = 8;
const MAX_ACTIVITIES_PER_ENTRY = 8;
const MAX_DESCRIPTORS_PER_ENTRY = 12;
const MAX_MARKERS_PER_ENTRY = 12;
const MAX_COMPANIONS_PER_ENTRY = 12;
const MAX_CHANGES_PER_ENTRY = 8;
/** Longest writer label kept (home names can be short phrases). */
const MAX_HOME_LABEL_LENGTH = 60;
/** Safety caps on shown month / transition / return / matrix rows. */
const MAX_MONTH_ROWS = 240;
const MAX_TRANSITION_ROWS = 48;
const MAX_RETURN_ROWS = 24;
const MAX_MATRIX_ROWS = 96;

// ---------------------------------------------------------------------------
// writer labels
// ---------------------------------------------------------------------------

/**
 * Normalize a writer's home label: lowercase, spaces and
 * underscores become hyphens, a leading `#` or `@` is dropped, other
 * punctuation is dropped. Returns null for empty, over-long, or
 * punctuation-only input. The words themselves are never judged,
 * merged, or reworded — "moms-house" and "mother-house" stay two
 * labels until the writer uses one spelling.
 */
export function normalizeHomeLabel(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const label = raw
    .trim()
    .replace(/^[#@]+/, "")
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{N}-]/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (!label || label.length > MAX_HOME_LABEL_LENGTH) return null;
  return label;
}

/**
 * A display form of a normalized label ("north-house" reads as
 * "North house"). Display only: the normalized label is the
 * identity, and this form is never parsed back.
 */
export function displayHomeLabel(label: string): string {
  const normalized = normalizeHomeLabel(label);
  if (!normalized) return "";
  const words = normalized.split("-").join(" ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// ---------------------------------------------------------------------------
// declared vocabularies: relation and company
// ---------------------------------------------------------------------------

/**
 * How the writer declared this home sits with them, in canonical
 * words. Recorded as declared: a "current" mark says the writer
 * marked it current, and this module verifies nothing beyond that.
 */
export type HomeRelation =
  | "current"
  | "former"
  | "visiting"
  | "remembered"
  | "imagined"
  | "hoped-for";

export const HOME_RELATIONS: readonly HomeRelation[] = Object.freeze([
  "current",
  "former",
  "visiting",
  "remembered",
  "imagined",
  "hoped-for",
]);

export const HOME_RELATION_LABELS: Readonly<Record<HomeRelation, string>> =
  Object.freeze({
    current: "Current (as declared)",
    former: "Former (as declared)",
    visiting: "Visiting (as declared)",
    remembered: "Remembered (as declared)",
    imagined: "Imagined (as declared)",
    "hoped-for": "Hoped for (as declared)",
  });

const HOME_RELATION_ALIASES: Readonly<Record<string, HomeRelation>> =
  Object.freeze({
    current: "current",
    now: "current",
    present: "current",
    "current-home": "current",
    former: "former",
    past: "former",
    previous: "former",
    "former-home": "former",
    "previous-home": "former",
    visiting: "visiting",
    visit: "visiting",
    guest: "visiting",
    remembered: "remembered",
    memory: "remembered",
    "in-memory": "remembered",
    imagined: "imagined",
    imaginary: "imagined",
    dream: "imagined",
    dreamed: "imagined",
    "hoped-for": "hoped-for",
    hoped: "hoped-for",
    future: "hoped-for",
    someday: "hoped-for",
    "one-day": "hoped-for",
  });

/** Fold a writer relation word to its canonical relation, or null. */
export function normalizeHomeRelation(raw: unknown): HomeRelation | null {
  const label = normalizeHomeLabel(raw);
  return label ? (HOME_RELATION_ALIASES[label] ?? null) : null;
}

/**
 * Who the writer declared around them on this entry, in canonical
 * words. Declared company on an entry says nothing about who
 * lives anywhere; it is counted only as marked.
 */
export type HomeCompany = "alone" | "with-others" | "among-people";

export const HOME_COMPANIES: readonly HomeCompany[] = Object.freeze([
  "alone",
  "with-others",
  "among-people",
]);

export const HOME_COMPANY_LABELS: Readonly<Record<HomeCompany, string>> =
  Object.freeze({
    alone: "Alone (as declared)",
    "with-others": "With others (as declared)",
    "among-people": "Among people (as declared)",
  });

const HOME_COMPANY_ALIASES: Readonly<Record<string, HomeCompany>> =
  Object.freeze({
    alone: "alone",
    solo: "alone",
    solitary: "alone",
    "with-others": "with-others",
    together: "with-others",
    company: "with-others",
    "among-people": "among-people",
    crowd: "among-people",
    crowded: "among-people",
    public: "among-people",
  });

/** Fold a writer company word to its canonical company, or null. */
export function normalizeHomeCompany(raw: unknown): HomeCompany | null {
  const label = normalizeHomeLabel(raw);
  return label ? (HOME_COMPANY_ALIASES[label] ?? null) : null;
}

// ---------------------------------------------------------------------------
// local hour bands + weekdays (when entries were actually written)
// ---------------------------------------------------------------------------

export type HomeHourBand =
  | "overnight"
  | "early-morning"
  | "morning"
  | "midday"
  | "afternoon"
  | "evening"
  | "late-evening";

export const HOME_HOUR_BANDS: ReadonlyArray<{
  id: HomeHourBand;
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
export function homeHourBandForHour(hour: number): HomeHourBand {
  const h = Number.isFinite(hour) ? ((Math.trunc(hour) % 24) + 24) % 24 : 0;
  for (const band of HOME_HOUR_BANDS) {
    if (h >= band.fromHour && h <= band.toHour) return band.id;
  }
  return "overnight";
}

/** Local hour (0–23) of a timestamp in `timeZone`. */
export function homeLocalHour(timestamp: number, timeZone?: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(timestamp));
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  return Number.isFinite(hour) ? hour % 24 : 0;
}

export type HomeWeekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const HOME_WEEKDAY_LABELS: readonly string[] = Object.freeze([
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
]);

/** Weekday (0=Sunday) of a YYYY-MM-DD date key. */
export function homeWeekdayOf(key: string): HomeWeekday {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() as HomeWeekday;
}

// ---------------------------------------------------------------------------
// input contract: writer-declared home marks
// ---------------------------------------------------------------------------

/**
 * An entry as home depth reads it. Every home field is optional
 * and writer-applied; the same marks can arrive as namespaced tags
 * instead (see extractHomeMarks). Titles and body text are never
 * scanned for marks. There are deliberately no address, coordinate,
 * household, or tenure fields in this contract: a home is a label
 * the writer chose, and nothing here locates or identifies anyone.
 */
export interface HomeEntry extends JournalDepth2Entry {
  /** True marks a home entry with no name; a string (or list)
   *  names the home(s); false turns home marks off entirely. */
  home?: boolean | string | readonly string[];
  /** The writer's name(s) for the home this entry marks. */
  declaredHome?: string | readonly string[];
  homeName?: string;
  homeNames?: readonly string[];
  homes?: readonly string[];
  /** Declared relation ("current", "past", …) or the writer's own word. */
  homeRelation?: string;
  /** Declared company ("alone", "solo", …) or own word. */
  homeCompany?: string;
  /** A space the writer named ("kitchen", "window-seat", …). */
  homeSpace?: string;
  homeSpaces?: readonly string[];
  /** Alias spelling for a named space. */
  homeRoom?: string;
  homeRooms?: readonly string[];
  /** What the writer declared doing ("cooking", "resting", …). */
  homeActivity?: string;
  homeActivities?: readonly string[];
  /** The writer's own descriptor word(s), counted as written. */
  homeDescriptor?: string;
  homeDescriptors?: readonly string[];
  /** A small detail the writer noted ("kettle", "blue-door"). */
  homeMarker?: string;
  homeMarkers?: readonly string[];
  /** Who was there, in the writer's words. Enriches; names no home. */
  homeCompanion?: string;
  homeCompanions?: readonly string[];
  /** A change the writer declared ("painted", "rearranged", …),
   *  counted as a declared word and nothing more. */
  homeChange?: string;
  homeChanges?: readonly string[];
}

export type HomeMarkSource =
  | "field"
  | "tag"
  | "field-and-tag"
  | "explicit-off"
  | "private"
  | "none";

/** The writer-declared home marks read from one entry. */
export interface HomeMarks {
  /** True when a usable mark (or a bare home mark) was declared. */
  isMarked: boolean;
  source: HomeMarkSource;
  /** Named homes, deduplicated, in the order marked. First is primary. */
  homes: string[];
  /** The first named home, or null when none was named. */
  primaryHome: string | null;
  /** Canonical declared relation, or null when none/custom. First wins. */
  relation: HomeRelation | null;
  /** Declared relation word outside the table, kept as written. */
  customRelation: string | null;
  extraRelations: string[];
  /** Canonical declared company, or null when none/custom. First wins. */
  company: HomeCompany | null;
  /** Declared company word outside the table, kept as written. */
  customCompany: string | null;
  extraCompanies: string[];
  /** Spaces named, deduplicated, in order marked. */
  spaces: string[];
  /** Activities declared, deduplicated, in order marked. */
  activities: string[];
  /** Descriptor words as written, deduplicated, in order marked. */
  descriptors: string[];
  /** Small details noted, deduplicated, in order marked. */
  markers: string[];
  /** Who was there, deduplicated, in order marked. */
  companions: string[];
  /** Changes declared, deduplicated, in order marked. */
  changes: string[];
  /** Marks that could not be used (empty, over-long), by mark kind. */
  invalidMarks: string[];
  /** Marks past the per-entry safety caps, counted, never silent. */
  truncatedMarks: number;
  /** True when the entry is private/locked and nothing was read. */
  withheldPrivate: boolean;
}

const emptyMarks = (
  source: HomeMarkSource,
  withheldPrivate: boolean,
): HomeMarks => ({
  isMarked: false,
  source,
  homes: [],
  primaryHome: null,
  relation: null,
  customRelation: null,
  extraRelations: [],
  company: null,
  customCompany: null,
  extraCompanies: [],
  spaces: [],
  activities: [],
  descriptors: [],
  markers: [],
  companions: [],
  changes: [],
  invalidMarks: [],
  truncatedMarks: 0,
  withheldPrivate,
});

/**
 * A tag a UI can store for a named home (or a bare home mark).
 * The canonical namespace is `home:` — the writer's own label for
 * the home — while the extractor also accepts the `home-name:`
 * spelling writers may already use.
 */
export function homeTagFor(name?: string): string | null {
  if (name === undefined) return "home";
  const label = normalizeHomeLabel(name);
  return label ? `home:${label}` : null;
}

export function homeRelationTagFor(relation: string): string | null {
  const canonical = normalizeHomeRelation(relation);
  if (canonical) return `home-relation:${canonical}`;
  const custom = normalizeHomeLabel(relation);
  return custom ? `home-relation:${custom}` : null;
}

export function homeCompanyTagFor(company: string): string | null {
  const canonical = normalizeHomeCompany(company);
  if (canonical) return `home-company:${canonical}`;
  const custom = normalizeHomeLabel(company);
  return custom ? `home-company:${custom}` : null;
}

export function homeSpaceTagFor(space: string): string | null {
  const label = normalizeHomeLabel(space);
  return label ? `home-space:${label}` : null;
}

export function homeActivityTagFor(activity: string): string | null {
  const label = normalizeHomeLabel(activity);
  return label ? `home-activity:${label}` : null;
}

export function homeDescriptorTagFor(descriptor: string): string | null {
  const label = normalizeHomeLabel(descriptor);
  return label ? `home-descriptor:${label}` : null;
}

export function homeMarkerTagFor(marker: string): string | null {
  const label = normalizeHomeLabel(marker);
  return label ? `home-marker:${label}` : null;
}

export function homeCompanionTagFor(companion: string): string | null {
  const label = normalizeHomeLabel(companion);
  return label ? `home-companion:${label}` : null;
}

export function homeChangeTagFor(change: string): string | null {
  const label = normalizeHomeLabel(change);
  return label ? `home-change:${label}` : null;
}

/**
 * Read the writer-declared home marks from one entry.
 *
 * Fields and tags are both honored and merged (home names, spaces,
 * activities, descriptors, markers, companions, and changes
 * deduplicated in marked order). The first declared relation and
 * company win; extras are reported, not silently dropped. A
 * private/locked entry returns empty marks with `withheldPrivate`
 * set — its fields and tags are not read at all. An explicit
 * `home: false` field turns home marks off and overrides every
 * other mark. Addresses, coordinates, and any other extra fields
 * are never consulted.
 */
export function extractHomeMarks(entry: HomeEntry): HomeMarks {
  if (isPrivateForAnalytics(entry)) return emptyMarks("private", true);
  if (entry.home === false) return emptyMarks("explicit-off", false);

  const marks = emptyMarks("none", false);
  let sawField = false;
  let sawTag = false;
  let bareMark = false;

  const pushLabel = (
    list: string[],
    raw: unknown,
    cap: number,
    markName: string,
  ): void => {
    const label = normalizeHomeLabel(raw);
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

  const pushHomes = (raw: string | readonly string[]): void => {
    if (typeof raw === "string") {
      pushLabel(marks.homes, raw, MAX_HOMES_PER_ENTRY, "home");
    } else {
      for (const name of raw) {
        pushLabel(marks.homes, name, MAX_HOMES_PER_ENTRY, "home");
      }
    }
  };

  // One declared dimension (relation/company): the first usable
  // word wins, canonical or custom; later words are reported as
  // extras in the form the writer used.
  const pushDimension = <T extends string>(
    raw: unknown,
    normalize: (value: unknown) => T | null,
    get: () => { canonical: T | null; custom: string | null },
    set: (canonical: T | null, custom: string | null) => void,
    extras: string[],
    markName: string,
  ): void => {
    const canonical = normalize(raw);
    const custom = canonical ? null : normalizeHomeLabel(raw);
    if (!canonical && !custom) {
      marks.invalidMarks.push(markName);
      return;
    }
    const current = get();
    if (current.canonical !== null || current.custom !== null) {
      extras.push(canonical ?? (custom as string));
      return;
    }
    set(canonical, custom);
  };

  const pushRelation = (raw: unknown): void =>
    pushDimension(
      raw,
      normalizeHomeRelation,
      () => ({ canonical: marks.relation, custom: marks.customRelation }),
      (canonical, custom) => {
        marks.relation = canonical;
        marks.customRelation = custom;
      },
      marks.extraRelations,
      "home-relation",
    );
  const pushCompany = (raw: unknown): void =>
    pushDimension(
      raw,
      normalizeHomeCompany,
      () => ({ canonical: marks.company, custom: marks.customCompany }),
      (canonical, custom) => {
        marks.company = canonical;
        marks.customCompany = custom;
      },
      marks.extraCompanies,
      "home-company",
    );

  // Fields first, so a field declaration wins over a tag.
  if (entry.home === true) {
    sawField = true;
    bareMark = true;
  } else if (entry.home !== undefined) {
    sawField = true;
    pushHomes(entry.home);
  }
  if (entry.declaredHome !== undefined) {
    sawField = true;
    pushHomes(entry.declaredHome);
  }
  if (entry.homeName !== undefined) {
    sawField = true;
    pushLabel(marks.homes, entry.homeName, MAX_HOMES_PER_ENTRY, "home");
  }
  for (const name of entry.homeNames ?? []) {
    sawField = true;
    pushLabel(marks.homes, name, MAX_HOMES_PER_ENTRY, "home");
  }
  for (const name of entry.homes ?? []) {
    sawField = true;
    pushLabel(marks.homes, name, MAX_HOMES_PER_ENTRY, "home");
  }
  if (entry.homeRelation !== undefined) {
    sawField = true;
    pushRelation(entry.homeRelation);
  }
  if (entry.homeCompany !== undefined) {
    sawField = true;
    pushCompany(entry.homeCompany);
  }
  const listFields: Array<{
    single: string | undefined;
    many: readonly string[] | undefined;
    list: string[];
    cap: number;
    markName: string;
  }> = [
    {
      single: entry.homeSpace,
      many: entry.homeSpaces,
      list: marks.spaces,
      cap: MAX_SPACES_PER_ENTRY,
      markName: "home-space",
    },
    {
      single: entry.homeRoom,
      many: entry.homeRooms,
      list: marks.spaces,
      cap: MAX_SPACES_PER_ENTRY,
      markName: "home-space",
    },
    {
      single: entry.homeActivity,
      many: entry.homeActivities,
      list: marks.activities,
      cap: MAX_ACTIVITIES_PER_ENTRY,
      markName: "home-activity",
    },
    {
      single: entry.homeDescriptor,
      many: entry.homeDescriptors,
      list: marks.descriptors,
      cap: MAX_DESCRIPTORS_PER_ENTRY,
      markName: "home-descriptor",
    },
    {
      single: entry.homeMarker,
      many: entry.homeMarkers,
      list: marks.markers,
      cap: MAX_MARKERS_PER_ENTRY,
      markName: "home-marker",
    },
    {
      single: entry.homeCompanion,
      many: entry.homeCompanions,
      list: marks.companions,
      cap: MAX_COMPANIONS_PER_ENTRY,
      markName: "home-companion",
    },
    {
      single: entry.homeChange,
      many: entry.homeChanges,
      list: marks.changes,
      cap: MAX_CHANGES_PER_ENTRY,
      markName: "home-change",
    },
  ];
  for (const field of listFields) {
    if (field.single !== undefined) {
      sawField = true;
      pushLabel(field.list, field.single, field.cap, field.markName);
    }
    for (const value of field.many ?? []) {
      sawField = true;
      pushLabel(field.list, value, field.cap, field.markName);
    }
  }

  // Then tags, in the order the writer applied them. Only the
  // namespaced spellings count; a bare `house` or `kitchen` tag is
  // left alone.
  for (const rawTag of entry.tags ?? []) {
    if (typeof rawTag !== "string") continue;
    const tag = rawTag.trim().replace(/^[#@]+/, "");
    const match =
      /^home(?:-(name|relation|company|space|room|activity|descriptor|marker|companion|change))?\s*(?:[:=]\s*(.*))?$/i.exec(
        tag,
      );
    if (!match) continue;
    sawTag = true;
    const kind = match[1]?.toLowerCase();
    const value = match[2];
    if (kind === undefined) {
      // Bare `home`, or `home:<name>`.
      if (value !== undefined && value.trim() !== "") {
        pushLabel(marks.homes, value, MAX_HOMES_PER_ENTRY, "home");
      } else if (value !== undefined) {
        // `home:` with nothing after the colon states no name; it
        // is counted as unusable, unlike a bare `home` tag.
        marks.invalidMarks.push("home");
      } else {
        bareMark = true;
      }
    } else if (kind === "name") {
      pushLabel(marks.homes, value ?? "", MAX_HOMES_PER_ENTRY, "home");
    } else if (kind === "relation") pushRelation(value ?? "");
    else if (kind === "company") pushCompany(value ?? "");
    else if (kind === "space" || kind === "room") {
      pushLabel(marks.spaces, value ?? "", MAX_SPACES_PER_ENTRY, "home-space");
    } else if (kind === "activity") {
      pushLabel(
        marks.activities,
        value ?? "",
        MAX_ACTIVITIES_PER_ENTRY,
        "home-activity",
      );
    } else if (kind === "descriptor") {
      pushLabel(
        marks.descriptors,
        value ?? "",
        MAX_DESCRIPTORS_PER_ENTRY,
        "home-descriptor",
      );
    } else if (kind === "marker") {
      pushLabel(marks.markers, value ?? "", MAX_MARKERS_PER_ENTRY, "home-marker");
    } else if (kind === "companion") {
      pushLabel(
        marks.companions,
        value ?? "",
        MAX_COMPANIONS_PER_ENTRY,
        "home-companion",
      );
    } else {
      pushLabel(marks.changes, value ?? "", MAX_CHANGES_PER_ENTRY, "home-change");
    }
  }

  marks.primaryHome = marks.homes[0] ?? null;
  marks.isMarked =
    bareMark ||
    marks.homes.length > 0 ||
    marks.relation !== null ||
    marks.customRelation !== null ||
    marks.company !== null ||
    marks.customCompany !== null ||
    marks.spaces.length > 0 ||
    marks.activities.length > 0 ||
    marks.descriptors.length > 0 ||
    marks.markers.length > 0 ||
    marks.companions.length > 0 ||
    marks.changes.length > 0;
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

/** True when the writer declared a usable home mark on this entry. */
export function isHomeMarkedEntry(entry: HomeEntry): boolean {
  return extractHomeMarks(entry).isMarked;
}

// ---------------------------------------------------------------------------
// per-entry text profile (structure only, readable entries only)
// ---------------------------------------------------------------------------

export type HomeShape =
  | "empty"
  | "single-line"
  | "paragraphs"
  | "list"
  | "mixed";

export const HOME_SHAPE_LABELS: Readonly<Record<HomeShape, string>> =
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
export interface HomeTextProfile {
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
  shape: HomeShape;
  lengthBand: string;
}

export interface HomeLengthBand {
  id: string;
  label: string;
  minWords: number;
  maxWords: number | null;
}

export const HOME_LENGTH_BANDS: readonly HomeLengthBand[] = Object.freeze([
  { id: "empty", label: "Empty", minWords: 0, maxWords: 0 },
  { id: "note", label: "Note (1–49 words)", minWords: 1, maxWords: 49 },
  { id: "short", label: "Short (50–199 words)", minWords: 50, maxWords: 199 },
  { id: "medium", label: "Medium (200–499 words)", minWords: 200, maxWords: 499 },
  { id: "long", label: "Long (500+ words)", minWords: 500, maxWords: null },
]);

function lengthBandFor(words: number): string {
  for (const band of HOME_LENGTH_BANDS) {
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
export function profileHomeText(bodyText: string | undefined): HomeTextProfile {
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

  let shape: HomeShape;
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

/** One readable entry, profiled: its home marks and clock facts. */
export interface HomeEntryProfile {
  id: string;
  dateKey: string;
  /** YYYY-MM of the entry's local day. */
  monthKey: string;
  year: number;
  weekday: HomeWeekday;
  /** Local hour the entry was written, 0–23. Writing time only;
   *  it says nothing about where the writer was. */
  hour: number;
  hourBand: HomeHourBand;
  isMarked: boolean;
  source: HomeMarkSource;
  homes: string[];
  primaryHome: string | null;
  relation: HomeRelation | null;
  customRelation: string | null;
  company: HomeCompany | null;
  customCompany: string | null;
  spaces: string[];
  activities: string[];
  descriptors: string[];
  markers: string[];
  companions: string[];
  changes: string[];
  /** Writer mood words on the same entry (co-occurrence only). */
  moods: string[];
  energyLabel: string | null;
  energyRating: number | null;
  /** Writer-named method on the same entry, or null. */
  methodId: string | null;
  text: HomeTextProfile;
}

export interface HomeProfileOptions {
  timeZone?: string;
}

function methodIdOf(entry: HomeEntry): string | null {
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
export function profileHomeEntry(
  entry: HomeEntry,
  options: HomeProfileOptions = {},
): HomeEntryProfile | null {
  if (!Number.isFinite(entry.createdAt)) return null;
  if (isPrivateForAnalytics(entry)) return null;
  let key: string;
  let hour: number;
  try {
    key = dateKey(entry.createdAt, options.timeZone);
    hour = homeLocalHour(entry.createdAt, options.timeZone);
  } catch {
    return null;
  }
  if (!isDateKey(key)) return null;
  const marks = extractHomeMarks(entry);
  const moodEnergy = extractWriterMoodEnergy(entry);
  return {
    id: entry.id,
    dateKey: key,
    monthKey: key.slice(0, 7),
    year: Number(key.slice(0, 4)),
    weekday: homeWeekdayOf(key),
    hour,
    hourBand: homeHourBandForHour(hour),
    isMarked: marks.isMarked,
    source: marks.source,
    homes: marks.homes,
    primaryHome: marks.primaryHome,
    relation: marks.relation,
    customRelation: marks.customRelation,
    company: marks.company,
    customCompany: marks.customCompany,
    spaces: marks.spaces,
    activities: marks.activities,
    descriptors: marks.descriptors,
    markers: marks.markers,
    companions: marks.companions,
    changes: marks.changes,
    moods: moodEnergy.moods,
    energyLabel: moodEnergy.energyLabel,
    energyRating: moodEnergy.energyRating,
    methodId: methodIdOf(entry),
    text: profileHomeText(entry.bodyText),
  };
}

/**
 * Readable entries naming one home (any position in their home
 * list), in timestamp order. The label is normalized the same way
 * marks are, so "North House" finds "north-house". Private
 * entries never appear, even when they carry the mark.
 */
export function filterHomeEntries(
  entries: readonly HomeEntry[],
  home: string,
  options: HomeProfileOptions = {},
): HomeEntryProfile[] {
  const label = normalizeHomeLabel(home);
  if (!label) return [];
  const profiles: HomeEntryProfile[] = [];
  const sorted = [...entries].sort(
    (a, b) =>
      (Number.isFinite(a.createdAt) ? a.createdAt : 0) -
        (Number.isFinite(b.createdAt) ? b.createdAt : 0) ||
      String(a.id).localeCompare(String(b.id)),
  );
  for (const entry of sorted) {
    const profile = profileHomeEntry(entry, options);
    if (profile && profile.homes.includes(label)) profiles.push(profile);
  }
  return profiles;
}

// ---------------------------------------------------------------------------
// authored prompts (an invitation to mark a home, never a demand)
// ---------------------------------------------------------------------------

export interface HomePrompt {
  id: string;
  text: string;
}

export const HOME_PROMPTS: readonly HomePrompt[] = Object.freeze([
  { id: "home-name-it", text: "Name the home in this entry, in your own words for it." },
  { id: "home-space", text: "Which space in it are you picturing or sitting in?" },
  { id: "home-small-detail", text: "Note one small detail: a sound, a light, a surface, a smell." },
  { id: "home-activity", text: "What is happening there in this entry, in a word or two?" },
  { id: "home-company", text: "Who is around in this entry, or is it just you?" },
  { id: "home-relation", text: "Current, former, visiting, remembered, imagined — which word fits, if any?" },
  { id: "home-return", text: "If you have marked this home before, what is the same? What is different?" },
  { id: "home-corner", text: "Describe one corner of it: the seat, the view, the reach of things." },
  { id: "home-season-here", text: "What does this home look like in this season?" },
  { id: "home-change", text: "Has anything there changed lately, in your own word for the change?" },
  { id: "home-other-hour", text: "What is this home like at a different hour than now?" },
  { id: "home-elsewhere", text: "Another home you have marked lately — name it beside this one." },
]);

/**
 * The prompt for a calendar day, chosen deterministically from the
 * date key so every surface agrees. Null for a bad date key.
 */
export function homePromptForDate(key: string): HomePrompt | null {
  if (!isDateKey(key)) return null;
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return HOME_PROMPTS[hash % HOME_PROMPTS.length];
}

// ---------------------------------------------------------------------------
// descriptive aggregate over a range of entries
// ---------------------------------------------------------------------------

/** How often one writer label appears, and over what span. */
export interface HomeLabelTrace {
  label: string;
  /** Readable entries carrying the label (an entry counts once). */
  entries: number;
  /** Distinct writing days carrying the label. */
  days: number;
  firstDay: string;
  lastDay: string;
  /** Share of home-marked entries, 0–1, rounded to 4 places. */
  share: number;
}

export interface HomeCountRow {
  label: string;
  entries: number;
}

/** One named home, described across every entry naming it. */
export interface HomeTrace {
  label: string;
  displayLabel: string;
  /** Readable entries naming this home in any position. */
  entries: number;
  /** Entries where this is the first (primary) named home. */
  primaryEntries: number;
  days: number;
  /** Words on entries naming this home. An entry naming two
   *  homes contributes its words to both traces; the module-level
   *  totals count each entry once. */
  words: number;
  /** Words on entries where this home is primary (no double count). */
  primaryWords: number;
  medianWords: number | null;
  /** Entries as a share of home-marked entries, 0–1. */
  shareOfMarked: number;
  /** Entries as a share of entries naming any home, 0–1. */
  shareOfNamed: number;
  firstDay: string;
  lastDay: string;
  /** Calendar days from first to last naming day. */
  spanDays: number;
  /** Days from the last naming day to today (negative if future). */
  daysSinceLast: number;
  /** Distinct YYYY-MM months naming this home. */
  activeMonths: number;
  years: number[];
  /** Entry counts by weekday, Sunday first. */
  weekdayCounts: number[];
  hourBands: Array<{ band: HomeHourBand; label: string; entries: number }>;
  relations: HomeCountRow[];
  companies: HomeCountRow[];
  spaces: HomeCountRow[];
  activities: HomeCountRow[];
  descriptors: HomeCountRow[];
  markers: HomeCountRow[];
  companions: HomeCountRow[];
  changes: HomeCountRow[];
  moods: HomeCountRow[];
  methods: HomeCountRow[];
  energyRatings: { entries: number; mean: number | null; median: number | null };
  /** Namings after a quiet stretch at/over the return threshold. */
  returns: number;
  /** Longest gap between naming days, or null with one naming day. */
  longestQuietDays: number | null;
}

export type HomeDimension = "relation" | "company";

/** One declared dimension value (canonical or custom), described. */
export interface HomeDimensionTrace {
  dimension: HomeDimension;
  /** Canonical value, or the writer's custom word. */
  value: string;
  label: string;
  isCustom: boolean;
  entries: number;
  days: number;
  words: number;
  /** Distinct named homes on entries declaring this value. */
  distinctHomes: number;
  /** Share of home-marked entries, 0–1. */
  share: number;
  firstDay: string | null;
  lastDay: string | null;
}

/**
 * Declared relation beside declared company, where both were
 * marked on the same entry. Co-occurrence of two declarations;
 * neither side says anything about a household.
 */
export interface HomeRelationCompany {
  bothDeclaredEntries: number;
  relationOnlyEntries: number;
  companyOnlyEntries: number;
  neitherDeclaredEntries: number;
  matrix: Array<{
    relation: string;
    company: string;
    entries: number;
    days: number;
  }>;
  matrixOmitted: number;
}

/** A step between primary home marks on consecutive named entries. */
export interface HomeTransition {
  from: string;
  to: string;
  /** Consecutive named-entry steps taking this transition. */
  steps: number;
  /** Of those steps, how many landed on the same calendar day. */
  sameDaySteps: number;
  firstDay: string;
  lastDay: string;
}

/** Two homes named on the same entry. */
export interface HomePair {
  homes: [string, string];
  entries: number;
  days: number;
  firstDay: string;
  lastDay: string;
}

export interface HomeRun {
  home: string;
  /** Consecutive named entries with this primary home. */
  entries: number;
  firstDay: string;
  lastDay: string;
}

/**
 * Order of the primary home mark through named entries in
 * timestamp order. This describes the order of marks only; it is
 * not a record of moves and says nothing about where the writer
 * was between entries.
 */
export interface HomeSequence {
  /** Named entries in the sequence. */
  sequenceEntries: number;
  /** Steps between consecutive named entries. */
  steps: number;
  /** Steps where the primary home mark stayed the same. */
  stays: number;
  /** Steps where the primary home mark changed. */
  changes: number;
  /** Changes landing on the same calendar day as the step before. */
  sameDayChanges: number;
  /** Changes to a home named earlier in the sequence. */
  returnsAfterElsewhere: number;
  /** Distinct primary homes in the sequence. */
  distinctPrimaryHomes: number;
  transitions: HomeTransition[];
  transitionsOmitted: number;
  /** Entries naming two or more homes at once. */
  coNamedEntries: number;
  pairs: HomePair[];
  pairsOmitted: number;
  longestRun: HomeRun | null;
  /** The run the sequence currently ends in. */
  currentRun: HomeRun | null;
}

/** Breadth of naming: how spread the marks are across homes. */
export interface HomeBreadth {
  distinctHomes: number;
  /** Total home namings (an entry can name several). */
  mentions: number;
  mentionsPerNamedEntry: number | null;
  /** Most-named home and its share of mentions, or null. */
  topHome: { label: string; entries: number; shareOfMentions: number } | null;
  /**
   * Breadth-equivalent number of homes: 1 / sum(share^2) over mention
   * shares. Equals the distinct count when namings are evenly
   * spread, and sits near 1 when one home holds nearly all
   * namings. A description of spread, not a grade.
   */
  breadthEquivalentHomes: number | null;
  /** Homes named on exactly one entry. */
  singleEntryHomes: number;
  /** Homes named on two or more distinct days. */
  multiDayHomes: number;
}

export interface HomeMonthUse {
  /** YYYY-MM. */
  monthKey: string;
  markedEntries: number;
  namedEntries: number;
  days: number;
  words: number;
  distinctHomes: number;
  /** Homes first named in this month (in these entries). */
  newHomes: string[];
}

export interface HomeYearUse {
  year: number;
  markedEntries: number;
  namedEntries: number;
  days: number;
  words: number;
  distinctHomes: number;
  newHomes: string[];
}

/** One side of the recent-vs-prior window comparison. */
export interface HomeWindow {
  startDay: string;
  endDay: string;
  markedEntries: number;
  namedEntries: number;
  days: number;
  words: number;
  distinctHomes: number;
  /** Homes first named inside this window. */
  newHomes: string[];
  /** Most-named homes in the window, capped. */
  topHomes: HomeCountRow[];
}

export interface HomeReturn {
  home: string;
  /** Day the home was named again. */
  returnedOn: string;
  /** Day it was named before the quiet stretch. */
  previousDay: string;
  quietDays: number;
}

export interface HomeDepth {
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
  /** Readable entries with a usable home mark. */
  markedEntries: number;
  /** Readable entries with no usable home mark. */
  unmarkedEntries: number;
  /** Marked entries naming at least one home. */
  namedEntries: number;
  /** Marked entries naming no home (relation/space/activity/… only). */
  unnamedMarkedEntries: number;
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
  homes: HomeTrace[];
  homesOmitted: number;
  distinctHomes: number;
  breadth: HomeBreadth;
  relations: HomeDimensionTrace[];
  companies: HomeDimensionTrace[];
  relationCompany: HomeRelationCompany;
  spaces: HomeLabelTrace[];
  spacesOmitted: number;
  activities: HomeLabelTrace[];
  activitiesOmitted: number;
  descriptors: HomeLabelTrace[];
  descriptorsOmitted: number;
  markers: HomeLabelTrace[];
  markersOmitted: number;
  companions: HomeLabelTrace[];
  companionsOmitted: number;
  changes: HomeLabelTrace[];
  changesOmitted: number;
  sequence: HomeSequence;
  months: HomeMonthUse[];
  monthsOmitted: number;
  years: HomeYearUse[];
  recentWindow: HomeWindow;
  priorWindow: HomeWindow;
  windowDays: number;
  /** Returns to a named home after a quiet stretch, most recent. */
  returns: HomeReturn[];
  returnCount: number;
  returnAfterQuietDays: number;
  weekdays: Array<{
    weekday: HomeWeekday;
    label: string;
    markedEntries: number;
    namedEntries: number;
    words: number;
    share: number;
  }>;
  hourBands: Array<{
    band: HomeHourBand;
    label: string;
    markedEntries: number;
    namedEntries: number;
    words: number;
    share: number;
  }>;
  shapes: Array<{ shape: HomeShape; label: string; entries: number; share: number }>;
  lengthBands: Array<{ id: string; label: string; entries: number; share: number }>;
  moodCoTags: HomeLabelTrace[];
  energyLabels: HomeLabelTrace[];
  energyRatings: { entries: number; mean: number | null; median: number | null };
  methods: HomeLabelTrace[];
  /** Unusable marks across readable entries, by mark kind. */
  invalidMarks: Array<{ mark: string; count: number }>;
  truncatedMarks: number;
  extraMarks: number;
  profiles: HomeEntryProfile[];
  profilesOmitted: number;
  /** Gated plain-language observations; empty when data is thin. */
  observations: string[];
}

export interface HomeDepthOptions {
  today?: string;
  timeZone?: string;
  maxProfiles?: number;
  maxHomes?: number;
  maxLabels?: number;
  returnAfterQuietDays?: number;
  windowDays?: number;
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

function topCounts(counts: Map<string, number>, cap: number): HomeCountRow[] {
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
    map.set(label, { entries: 1, days: new Set([day]), firstDay: day, lastDay: day });
  }
}

function labelTraces(
  map: Map<string, LabelAccum>,
  markedEntries: number,
): HomeLabelTrace[] {
  return [...map.entries()]
    .map(([label, acc]) => ({
      label,
      entries: acc.entries,
      days: acc.days.size,
      firstDay: acc.firstDay,
      lastDay: acc.lastDay,
      share: shareOf(acc.entries, markedEntries),
    }))
    .sort(
      (a, b) =>
        b.entries - a.entries ||
        a.firstDay.localeCompare(b.firstDay) ||
        a.label.localeCompare(b.label),
    );
}

/** The declared value of one dimension on a profile, or null. */
function dimensionValue(
  profile: HomeEntryProfile,
  dimension: HomeDimension,
): { value: string; isCustom: boolean } | null {
  if (dimension === "relation") {
    if (profile.relation) return { value: profile.relation, isCustom: false };
    if (profile.customRelation)
      return { value: profile.customRelation, isCustom: true };
    return null;
  }
  if (profile.company) return { value: profile.company, isCustom: false };
  if (profile.customCompany)
    return { value: profile.customCompany, isCustom: true };
  return null;
}

const DIMENSION_CANONICAL: Readonly<
  Record<
    HomeDimension,
    { values: readonly string[]; labels: Readonly<Record<string, string>> }
  >
> = {
  relation: { values: HOME_RELATIONS, labels: HOME_RELATION_LABELS },
  company: { values: HOME_COMPANIES, labels: HOME_COMPANY_LABELS },
};

/**
 * Describe readable journal writing by the home marks the writer
 * declared.
 *
 * Deterministic and order-independent: entries are read in
 * timestamp order (id breaks ties), so shuffling the input changes
 * nothing. Private/locked entries count by existence only and sit
 * in no home; entries with an unusable timestamp are counted as
 * invalid and excluded. An unusable `today` falls back to the real
 * today in `timeZone`; an unknown `timeZone` falls back to UTC
 * rather than throwing. Future-dated readable entries are counted
 * in the totals and stated; the recent/prior windows end at today,
 * so future entries fall outside both.
 */
export function homeDepth(
  entries: readonly HomeEntry[],
  options: HomeDepthOptions = {},
): HomeDepth {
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
  const maxProfiles = clampCap(options.maxProfiles, HOME_DEPTH_DEFAULT_MAX_PROFILES);
  const maxHomes = clampCap(options.maxHomes, HOME_DEPTH_DEFAULT_MAX_HOMES);
  const maxLabels = clampCap(options.maxLabels, HOME_DEPTH_DEFAULT_MAX_LABELS);
  const returnAfterQuietDays = Math.max(
    0,
    Math.trunc(
      Number.isFinite(options.returnAfterQuietDays)
        ? (options.returnAfterQuietDays as number)
        : HOME_DEPTH_DEFAULT_RETURN_QUIET_DAYS,
    ),
  );
  const windowDays = Math.min(
    366,
    Math.max(
      1,
      Math.trunc(
        Number.isFinite(options.windowDays)
          ? (options.windowDays as number)
          : HOME_DEPTH_DEFAULT_WINDOW_DAYS,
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
  let extraMarks = 0;
  const invalidMarkCounts = new Map<string, number>();
  const profilesAll: HomeEntryProfile[] = [];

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
    const marks = extractHomeMarks(entry);
    truncatedMarks += marks.truncatedMarks;
    extraMarks += marks.extraRelations.length + marks.extraCompanies.length;
    for (const mark of marks.invalidMarks) {
      invalidMarkCounts.set(mark, (invalidMarkCounts.get(mark) ?? 0) + 1);
    }
    const profile = profileHomeEntry(entry, { timeZone });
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
  const named = marked.filter((p) => p.homes.length > 0);
  const markedEntries = marked.length;
  const namedEntries = named.length;

  const writingDayKeys = [...new Set(profilesAll.map((p) => p.dateKey))].sort();
  const markedDayKeys = [...new Set(marked.map((p) => p.dateKey))].sort();
  const firstDay = writingDayKeys[0] ?? null;
  const lastDay = writingDayKeys[writingDayKeys.length - 1] ?? null;
  const firstMarkedDay = markedDayKeys[0] ?? null;
  const lastMarkedDay = markedDayKeys[markedDayKeys.length - 1] ?? null;

  // First-named day per home, in sequence order (profilesAll is
  // already timestamp-ordered, so the first sighting is the first).
  const firstNamedDay = new Map<string, string>();
  for (const profile of named) {
    for (const home of profile.homes) {
      if (!firstNamedDay.has(home)) firstNamedDay.set(home, profile.dateKey);
    }
  }
  const distinctHomes = firstNamedDay.size;

  // --- per-home traces -------------------------------------------------------
  const profilesByHome = new Map<string, HomeEntryProfile[]>();
  for (const profile of named) {
    for (const home of profile.homes) {
      const list = profilesByHome.get(home);
      if (list) list.push(profile);
      else profilesByHome.set(home, [profile]);
    }
  }

  const allReturns: HomeReturn[] = [];
  const traceHome = (label: string, own: HomeEntryProfile[]): HomeTrace => {
    const ownDays = [...new Set(own.map((p) => p.dateKey))].sort();
    const primary = own.filter((p) => p.primaryHome === label);
    const relationCounts = new Map<string, number>();
    const companyCounts = new Map<string, number>();
    const spaceCounts = new Map<string, number>();
    const activityCounts = new Map<string, number>();
    const descriptorCounts = new Map<string, number>();
    const markerCounts = new Map<string, number>();
    const companionCounts = new Map<string, number>();
    const changeCounts = new Map<string, number>();
    const moodCounts = new Map<string, number>();
    const methodCounts = new Map<string, number>();
    const weekdayCounts = [0, 0, 0, 0, 0, 0, 0];
    const bandCounts = new Map<HomeHourBand, number>();
    const ratings: number[] = [];
    for (const profile of own) {
      const relation = dimensionValue(profile, "relation");
      if (relation) countInto(relationCounts, [relation.value]);
      const company = dimensionValue(profile, "company");
      if (company) countInto(companyCounts, [company.value]);
      countInto(spaceCounts, profile.spaces);
      countInto(activityCounts, profile.activities);
      countInto(descriptorCounts, profile.descriptors);
      countInto(markerCounts, profile.markers);
      countInto(companionCounts, profile.companions);
      countInto(changeCounts, profile.changes);
      countInto(moodCounts, profile.moods);
      if (profile.methodId) countInto(methodCounts, [profile.methodId]);
      weekdayCounts[profile.weekday]++;
      bandCounts.set(profile.hourBand, (bandCounts.get(profile.hourBand) ?? 0) + 1);
      if (profile.energyRating !== null) ratings.push(profile.energyRating);
    }
    let returns = 0;
    let longestQuietDays: number | null = null;
    for (let i = 1; i < ownDays.length; i++) {
      const gap = daysBetween(ownDays[i - 1], ownDays[i]);
      if (longestQuietDays === null || gap > longestQuietDays) {
        longestQuietDays = gap;
      }
      if (gap >= returnAfterQuietDays && returnAfterQuietDays > 0) {
        returns++;
        allReturns.push({
          home: label,
          returnedOn: ownDays[i],
          previousDay: ownDays[i - 1],
          quietDays: gap,
        });
      }
    }
    const first = ownDays[0];
    const last = ownDays[ownDays.length - 1];
    return {
      label,
      displayLabel: displayHomeLabel(label),
      entries: own.length,
      primaryEntries: primary.length,
      days: ownDays.length,
      words: own.reduce((sum, p) => sum + p.text.words, 0),
      primaryWords: primary.reduce((sum, p) => sum + p.text.words, 0),
      medianWords: median(own.map((p) => p.text.words)),
      shareOfMarked: shareOf(own.length, markedEntries),
      shareOfNamed: shareOf(own.length, namedEntries),
      firstDay: first,
      lastDay: last,
      spanDays: daysBetween(first, last),
      daysSinceLast: daysBetween(last, today),
      activeMonths: new Set(own.map((p) => p.monthKey)).size,
      years: [...new Set(own.map((p) => p.year))].sort((a, b) => a - b),
      weekdayCounts,
      hourBands: HOME_HOUR_BANDS.map((band) => ({
        band: band.id,
        label: band.label,
        entries: bandCounts.get(band.id) ?? 0,
      })),
      relations: topCounts(relationCounts, 5),
      companies: topCounts(companyCounts, 5),
      spaces: topCounts(spaceCounts, 5),
      activities: topCounts(activityCounts, 5),
      descriptors: topCounts(descriptorCounts, 5),
      markers: topCounts(markerCounts, 5),
      companions: topCounts(companionCounts, 5),
      changes: topCounts(changeCounts, 5),
      moods: topCounts(moodCounts, 5),
      methods: topCounts(methodCounts, 5),
      energyRatings: {
        entries: ratings.length,
        mean: mean(ratings),
        median: median(ratings),
      },
      returns,
      longestQuietDays,
    };
  };

  const allHomeTraces = [...profilesByHome.entries()]
    .map(([label, own]) => traceHome(label, own))
    .sort(
      (a, b) =>
        b.entries - a.entries ||
        b.primaryEntries - a.primaryEntries ||
        a.firstDay.localeCompare(b.firstDay) ||
        a.label.localeCompare(b.label),
    );
  const homes = allHomeTraces.slice(0, maxHomes);
  const homesOmitted = allHomeTraces.length - homes.length;

  allReturns.sort(
    (a, b) =>
      b.returnedOn.localeCompare(a.returnedOn) || a.home.localeCompare(b.home),
  );
  const returns = allReturns.slice(0, MAX_RETURN_ROWS);

  // --- breadth ---------------------------------------------------------------
  const mentions = allHomeTraces.reduce((sum, t) => sum + t.entries, 0);
  const mentionShares =
    mentions > 0 ? allHomeTraces.map((t) => t.entries / mentions) : [];
  const breadth: HomeBreadth = {
    distinctHomes,
    mentions,
    mentionsPerNamedEntry:
      namedEntries > 0 ? round2(mentions / namedEntries) : null,
    topHome:
      allHomeTraces.length > 0
        ? {
            label: allHomeTraces[0].label,
            entries: allHomeTraces[0].entries,
            shareOfMentions: shareOf(allHomeTraces[0].entries, mentions),
          }
        : null,
    breadthEquivalentHomes:
      mentions > 0
        ? round2(1 / mentionShares.reduce((sum, s) => sum + s * s, 0))
        : null,
    singleEntryHomes: allHomeTraces.filter((t) => t.entries === 1).length,
    multiDayHomes: allHomeTraces.filter((t) => t.days >= 2).length,
  };

  // --- declared dimensions ---------------------------------------------------
  const dimensionTraces = (dimension: HomeDimension): HomeDimensionTrace[] => {
    const canonical = DIMENSION_CANONICAL[dimension];
    interface Accum {
      entries: number;
      days: Set<string>;
      words: number;
      homes: Set<string>;
      firstDay: string | null;
      lastDay: string | null;
    }
    const byValue = new Map<string, Accum>();
    const ensure = (value: string): Accum => {
      let acc = byValue.get(value);
      if (!acc) {
        acc = {
          entries: 0,
          days: new Set(),
          words: 0,
          homes: new Set(),
          firstDay: null,
          lastDay: null,
        };
        byValue.set(value, acc);
      }
      return acc;
    };
    for (const value of canonical.values) ensure(value);
    for (const profile of marked) {
      const declared = dimensionValue(profile, dimension);
      if (!declared) continue;
      const acc = ensure(declared.value);
      acc.entries++;
      acc.days.add(profile.dateKey);
      acc.words += profile.text.words;
      for (const home of profile.homes) acc.homes.add(home);
      if (acc.firstDay === null || profile.dateKey < acc.firstDay) {
        acc.firstDay = profile.dateKey;
      }
      if (acc.lastDay === null || profile.dateKey > acc.lastDay) {
        acc.lastDay = profile.dateKey;
      }
    }
    const canonicalSet = new Set(canonical.values);
    return [...byValue.entries()]
      .map(([value, acc]) => ({
        dimension,
        value,
        label: canonical.labels[value] ?? displayHomeLabel(value),
        isCustom: !canonicalSet.has(value),
        entries: acc.entries,
        days: acc.days.size,
        words: acc.words,
        distinctHomes: acc.homes.size,
        share: shareOf(acc.entries, markedEntries),
        firstDay: acc.firstDay,
        lastDay: acc.lastDay,
      }))
      .sort((a, b) => {
        // Canonical values keep vocabulary order (zero rows visible);
        // custom values follow, most-declared first.
        const aIndex = canonical.values.indexOf(a.value);
        const bIndex = canonical.values.indexOf(b.value);
        if (aIndex !== -1 && bIndex !== -1) return aIndex - bIndex;
        if (aIndex !== -1) return -1;
        if (bIndex !== -1) return 1;
        return b.entries - a.entries || a.value.localeCompare(b.value);
      });
  };

  // --- relation beside company (both declared, same entry) -------------------
  const matrixMap = new Map<
    string,
    { relation: string; company: string; entries: number; daySet: Set<string> }
  >();
  let bothDeclaredEntries = 0;
  let relationOnlyEntries = 0;
  let companyOnlyEntries = 0;
  let neitherDeclaredEntries = 0;
  for (const profile of marked) {
    const relation = dimensionValue(profile, "relation");
    const company = dimensionValue(profile, "company");
    if (relation && company) {
      bothDeclaredEntries++;
      const key = `${relation.value}\u0000${company.value}`;
      const cell = matrixMap.get(key);
      if (cell) {
        cell.entries++;
        cell.daySet.add(profile.dateKey);
      } else {
        matrixMap.set(key, {
          relation: relation.value,
          company: company.value,
          entries: 1,
          daySet: new Set([profile.dateKey]),
        });
      }
    } else if (relation) relationOnlyEntries++;
    else if (company) companyOnlyEntries++;
    else neitherDeclaredEntries++;
  }
  const allMatrix = [...matrixMap.values()]
    .map(({ daySet, ...cell }) => ({ ...cell, days: daySet.size }))
    .sort(
      (a, b) =>
        b.entries - a.entries ||
        a.relation.localeCompare(b.relation) ||
        a.company.localeCompare(b.company),
    );
  const relationCompany: HomeRelationCompany = {
    bothDeclaredEntries,
    relationOnlyEntries,
    companyOnlyEntries,
    neitherDeclaredEntries,
    matrix: allMatrix.slice(0, MAX_MATRIX_ROWS),
    matrixOmitted: Math.max(0, allMatrix.length - MAX_MATRIX_ROWS),
  };

  // --- writer label traces (spaces, activities, …) ---------------------------
  const labelMapOf = (
    pick: (profile: HomeEntryProfile) => readonly string[],
  ): Map<string, LabelAccum> => {
    const map = new Map<string, LabelAccum>();
    for (const profile of marked) {
      for (const label of new Set(pick(profile))) {
        accumulateLabel(map, label, profile.dateKey);
      }
    }
    return map;
  };
  const allSpaces = labelTraces(labelMapOf((p) => p.spaces), markedEntries);
  const allActivities = labelTraces(
    labelMapOf((p) => p.activities),
    markedEntries,
  );
  const allDescriptors = labelTraces(
    labelMapOf((p) => p.descriptors),
    markedEntries,
  );
  const allMarkers = labelTraces(labelMapOf((p) => p.markers), markedEntries);
  const allCompanions = labelTraces(
    labelMapOf((p) => p.companions),
    markedEntries,
  );
  const allChanges = labelTraces(labelMapOf((p) => p.changes), markedEntries);
  const moodMap = labelMapOf((p) => p.moods);
  const energyLabelMap = new Map<string, LabelAccum>();
  const methodMap = new Map<string, LabelAccum>();
  for (const profile of marked) {
    if (profile.energyLabel) {
      accumulateLabel(energyLabelMap, profile.energyLabel, profile.dateKey);
    }
    if (profile.methodId) {
      accumulateLabel(methodMap, profile.methodId, profile.dateKey);
    }
  }

  // --- sequence of primary home marks ----------------------------------------
  const sequenceProfiles = named.filter((p) => p.primaryHome !== null);
  let stays = 0;
  let changes = 0;
  let sameDayChanges = 0;
  let returnsAfterElsewhere = 0;
  const seenPrimary = new Set<string>();
  const transitionMap = new Map<string, HomeTransition>();
  let longestRun: HomeRun | null = null;
  let currentRun: HomeRun | null = null;
  for (let i = 0; i < sequenceProfiles.length; i++) {
    const profile = sequenceProfiles[i];
    const primary = profile.primaryHome as string;
    if (currentRun && currentRun.home === primary) {
      currentRun.entries++;
      currentRun.lastDay = profile.dateKey;
    } else {
      currentRun = {
        home: primary,
        entries: 1,
        firstDay: profile.dateKey,
        lastDay: profile.dateKey,
      };
    }
    if (!longestRun || currentRun.entries > longestRun.entries) {
      longestRun = { ...currentRun };
    }
    if (i > 0) {
      const previous = sequenceProfiles[i - 1];
      const from = previous.primaryHome as string;
      if (from === primary) {
        stays++;
      } else {
        changes++;
        if (previous.dateKey === profile.dateKey) sameDayChanges++;
        if (seenPrimary.has(primary)) returnsAfterElsewhere++;
        const key = `${from}\u0000${primary}`;
        const existing = transitionMap.get(key);
        if (existing) {
          existing.steps++;
          if (previous.dateKey === profile.dateKey) existing.sameDaySteps++;
          existing.lastDay = profile.dateKey;
        } else {
          transitionMap.set(key, {
            from,
            to: primary,
            steps: 1,
            sameDaySteps: previous.dateKey === profile.dateKey ? 1 : 0,
            firstDay: profile.dateKey,
            lastDay: profile.dateKey,
          });
        }
      }
    }
    seenPrimary.add(primary);
  }
  const allTransitions = [...transitionMap.values()].sort(
    (a, b) =>
      b.steps - a.steps ||
      a.from.localeCompare(b.from) ||
      a.to.localeCompare(b.to),
  );

  const coNamedEntries = named.filter((p) => p.homes.length >= 2).length;
  const pairMap = new Map<
    string,
    HomePair & { daySet: Set<string> }
  >();
  for (const profile of named) {
    const homesSorted = [...profile.homes].sort();
    for (let i = 0; i < homesSorted.length; i++) {
      for (let j = i + 1; j < homesSorted.length; j++) {
        const key = `${homesSorted[i]}\u0000${homesSorted[j]}`;
        const pair = pairMap.get(key);
        if (pair) {
          pair.entries++;
          pair.daySet.add(profile.dateKey);
          if (profile.dateKey < pair.firstDay) pair.firstDay = profile.dateKey;
          if (profile.dateKey > pair.lastDay) pair.lastDay = profile.dateKey;
        } else {
          pairMap.set(key, {
            homes: [homesSorted[i], homesSorted[j]],
            entries: 1,
            days: 1,
            daySet: new Set([profile.dateKey]),
            firstDay: profile.dateKey,
            lastDay: profile.dateKey,
          });
        }
      }
    }
  }
  const allPairs = [...pairMap.values()]
    .map(({ daySet, ...pair }) => ({ ...pair, days: daySet.size }))
    .sort(
      (a, b) =>
        b.entries - a.entries ||
        a.homes[0].localeCompare(b.homes[0]) ||
        a.homes[1].localeCompare(b.homes[1]),
    );

  const sequence: HomeSequence = {
    sequenceEntries: sequenceProfiles.length,
    steps: Math.max(0, sequenceProfiles.length - 1),
    stays,
    changes,
    sameDayChanges,
    returnsAfterElsewhere,
    distinctPrimaryHomes: seenPrimary.size,
    transitions: allTransitions.slice(0, MAX_TRANSITION_ROWS),
    transitionsOmitted: Math.max(
      0,
      allTransitions.length - MAX_TRANSITION_ROWS,
    ),
    coNamedEntries,
    pairs: allPairs.slice(0, MAX_TRANSITION_ROWS),
    pairsOmitted: Math.max(0, allPairs.length - MAX_TRANSITION_ROWS),
    longestRun,
    currentRun: currentRun ? { ...currentRun } : null,
  };

  // --- months and years --------------------------------------------------------
  const newHomesIn = (startDay: string, endDay: string): string[] =>
    [...firstNamedDay.entries()]
      .filter(([, day]) => day >= startDay && day <= endDay)
      .sort((a, b) => a[1].localeCompare(b[1]) || a[0].localeCompare(b[0]))
      .map(([home]) => home);

  const monthMap = new Map<string, HomeEntryProfile[]>();
  for (const profile of marked) {
    const list = monthMap.get(profile.monthKey);
    if (list) list.push(profile);
    else monthMap.set(profile.monthKey, [profile]);
  }
  const allMonths: HomeMonthUse[] = [...monthMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([monthKey, own]) => {
      const namedOwn = own.filter((p) => p.homes.length > 0);
      return {
        monthKey,
        markedEntries: own.length,
        namedEntries: namedOwn.length,
        days: new Set(own.map((p) => p.dateKey)).size,
        words: own.reduce((sum, p) => sum + p.text.words, 0),
        distinctHomes: new Set(namedOwn.flatMap((p) => p.homes)).size,
        newHomes: newHomesIn(`${monthKey}-01`, `${monthKey}-31`),
      };
    });
  const months =
    allMonths.length > MAX_MONTH_ROWS
      ? allMonths.slice(allMonths.length - MAX_MONTH_ROWS)
      : allMonths;
  const monthsOmitted = allMonths.length - months.length;

  const yearMap = new Map<number, HomeEntryProfile[]>();
  for (const profile of marked) {
    const list = yearMap.get(profile.year);
    if (list) list.push(profile);
    else yearMap.set(profile.year, [profile]);
  }
  const years: HomeYearUse[] = [...yearMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([year, own]) => {
      const namedOwn = own.filter((p) => p.homes.length > 0);
      return {
        year,
        markedEntries: own.length,
        namedEntries: namedOwn.length,
        days: new Set(own.map((p) => p.dateKey)).size,
        words: own.reduce((sum, p) => sum + p.text.words, 0),
        distinctHomes: new Set(namedOwn.flatMap((p) => p.homes)).size,
        newHomes: newHomesIn(`${year}-01-01`, `${year}-12-31`),
      };
    });

  // --- recent vs prior windows -------------------------------------------------
  const windowOf = (startDay: string, endDay: string): HomeWindow => {
    const own = marked.filter(
      (p) => p.dateKey >= startDay && p.dateKey <= endDay,
    );
    const namedOwn = own.filter((p) => p.homes.length > 0);
    const homeCounts = new Map<string, number>();
    for (const profile of namedOwn) countInto(homeCounts, profile.homes);
    return {
      startDay,
      endDay,
      markedEntries: own.length,
      namedEntries: namedOwn.length,
      days: new Set(own.map((p) => p.dateKey)).size,
      words: own.reduce((sum, p) => sum + p.text.words, 0),
      distinctHomes: homeCounts.size,
      newHomes: newHomesIn(startDay, endDay),
      topHomes: topCounts(homeCounts, 5),
    };
  };
  const recentStart = addDays(today, -(windowDays - 1));
  const priorEnd = addDays(recentStart, -1);
  const priorStart = addDays(priorEnd, -(windowDays - 1));
  const recentWindow = windowOf(recentStart, today);
  const priorWindow = windowOf(priorStart, priorEnd);

  // --- clock, shape, length (marked entries) -----------------------------------
  const weekdays = HOME_WEEKDAY_LABELS.map((label, weekday) => {
    const own = marked.filter((p) => p.weekday === weekday);
    return {
      weekday: weekday as HomeWeekday,
      label,
      markedEntries: own.length,
      namedEntries: own.filter((p) => p.homes.length > 0).length,
      words: own.reduce((sum, p) => sum + p.text.words, 0),
      share: shareOf(own.length, markedEntries),
    };
  });
  const hourBands = HOME_HOUR_BANDS.map((band) => {
    const own = marked.filter((p) => p.hourBand === band.id);
    return {
      band: band.id,
      label: band.label,
      markedEntries: own.length,
      namedEntries: own.filter((p) => p.homes.length > 0).length,
      words: own.reduce((sum, p) => sum + p.text.words, 0),
      share: shareOf(own.length, markedEntries),
    };
  });
  const shapes = (Object.keys(HOME_SHAPE_LABELS) as HomeShape[]).map(
    (shape) => {
      const count = marked.filter((p) => p.text.shape === shape).length;
      return {
        shape,
        label: HOME_SHAPE_LABELS[shape],
        entries: count,
        share: shareOf(count, markedEntries),
      };
    },
  );
  const lengthBands = HOME_LENGTH_BANDS.map((band) => {
    const count = marked.filter((p) => p.text.lengthBand === band.id).length;
    return {
      id: band.id,
      label: band.label,
      entries: count,
      share: shareOf(count, markedEntries),
    };
  });

  const markedRatings = marked
    .map((p) => p.energyRating)
    .filter((r): r is number => r !== null);

  // --- label + observations ------------------------------------------------------
  const plural = (count: number, one: string, many: string): string =>
    count === 1 ? one : many;
  let label: string;
  if (readableEntries === 0) {
    label =
      privateExcluded > 0
        ? `No readable entries here — ${privateExcluded} private ${plural(privateExcluded, "entry is", "entries are")} counted by existence only, and home marks are never read from private entries.`
        : "No readable entries here yet.";
  } else if (markedEntries === 0) {
    label = `${readableEntries} readable ${plural(readableEntries, "entry", "entries")}, none with a home mark yet. Unmarked entries say nothing about any home.`;
  } else {
    label =
      `${markedEntries} of ${readableEntries} readable ${plural(readableEntries, "entry carries", "entries carry")} a home mark` +
      (namedEntries > 0
        ? `, naming ${distinctHomes} ${plural(distinctHomes, "home", "homes")} across ${namedEntries} ${plural(namedEntries, "entry", "entries")}`
        : ", naming no home yet") +
      ".";
    if (privateExcluded > 0) {
      label += ` ${privateExcluded} private ${plural(privateExcluded, "entry is", "entries are")} counted by existence only; their marks are never read.`;
    }
    if (futureEntries > 0) {
      label += ` ${futureEntries} readable ${plural(futureEntries, "entry is", "entries are")} dated after today and counted in the totals.`;
    }
    if (invalidEntries > 0) {
      label += ` ${invalidEntries} ${plural(invalidEntries, "entry has", "entries have")} an unusable date and ${plural(invalidEntries, "sits", "sit")} outside these patterns.`;
    }
  }

  const relations = dimensionTraces("relation");
  const companies = dimensionTraces("company");

  const observations: string[] = [];
  if (namedEntries >= HOME_DEPTH_MIN_OBSERVATION_SAMPLE && breadth.topHome) {
    if (distinctHomes === 1) {
      observations.push(
        `All ${namedEntries} named entries name one home, “${breadth.topHome.label}”, across ${markedDayKeys.length} marked ${plural(markedDayKeys.length, "day", "days")}.`,
      );
    } else {
      observations.push(
        `“${breadth.topHome.label}” is the most-named home: ${breadth.topHome.entries} of ${mentions} namings across ${distinctHomes} named homes.`,
      );
    }
  }
  if (sequence.steps >= HOME_DEPTH_MIN_OBSERVATION_SAMPLE) {
    observations.push(
      `In entry order, the primary home mark stayed the same on ${sequence.stays} of ${sequence.steps} steps and changed on ${sequence.changes}.`,
    );
    if (sequence.returnsAfterElsewhere > 0) {
      observations.push(
        `${sequence.returnsAfterElsewhere} ${plural(sequence.returnsAfterElsewhere, "step lands", "steps land")} back on a home named earlier in the sequence.`,
      );
    }
  }
  const declaredRelations = relations.reduce((sum, r) => sum + r.entries, 0);
  if (declaredRelations >= HOME_DEPTH_MIN_OBSERVATION_SAMPLE) {
    const parts = relations
      .filter((r) => r.entries > 0)
      .map((r) => `${r.value} on ${r.entries}`);
    observations.push(
      `Relation marks as declared: ${parts.join(", ")} of ${declaredRelations} entries carrying one.`,
    );
  }
  if (allReturns.length > 0 && namedEntries >= HOME_DEPTH_MIN_OBSERVATION_SAMPLE) {
    const latest = allReturns[0];
    observations.push(
      `Coming back counts here: ${allReturns.length} ${plural(allReturns.length, "home was", "homes were")} named again after at least ${returnAfterQuietDays} quiet ${plural(returnAfterQuietDays, "day", "days")}, most recently “${latest.home}” on ${latest.returnedOn}. The earlier namings stayed counted the whole time.`,
    );
  }
  if (
    recentWindow.namedEntries >= 3 &&
    priorWindow.namedEntries >= 3 &&
    namedEntries >= HOME_DEPTH_MIN_OBSERVATION_SAMPLE
  ) {
    observations.push(
      `The last ${windowDays} days name ${recentWindow.distinctHomes} ${plural(recentWindow.distinctHomes, "home", "homes")} across ${recentWindow.namedEntries} entries; the ${windowDays} days before name ${priorWindow.distinctHomes} across ${priorWindow.namedEntries}.`,
    );
  }
  if (coNamedEntries >= 3 && namedEntries >= HOME_DEPTH_MIN_OBSERVATION_SAMPLE) {
    observations.push(
      `${coNamedEntries} entries name two or more homes at once.`,
    );
  }

  const profiles =
    maxProfiles === 0
      ? []
      : profilesAll.slice(Math.max(0, profilesAll.length - maxProfiles));

  return {
    disclaimer: HOME_DEPTH_DISCLAIMER,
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
    namedEntries,
    unnamedMarkedEntries: markedEntries - namedEntries,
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
    homes,
    homesOmitted,
    distinctHomes,
    breadth,
    relations,
    companies,
    relationCompany,
    spaces: allSpaces.slice(0, maxLabels),
    spacesOmitted: allSpaces.length - Math.min(allSpaces.length, maxLabels),
    activities: allActivities.slice(0, maxLabels),
    activitiesOmitted:
      allActivities.length - Math.min(allActivities.length, maxLabels),
    descriptors: allDescriptors.slice(0, maxLabels),
    descriptorsOmitted:
      allDescriptors.length - Math.min(allDescriptors.length, maxLabels),
    markers: allMarkers.slice(0, maxLabels),
    markersOmitted: allMarkers.length - Math.min(allMarkers.length, maxLabels),
    companions: allCompanions.slice(0, maxLabels),
    companionsOmitted:
      allCompanions.length - Math.min(allCompanions.length, maxLabels),
    changes: allChanges.slice(0, maxLabels),
    changesOmitted: allChanges.length - Math.min(allChanges.length, maxLabels),
    sequence,
    months,
    monthsOmitted,
    years,
    recentWindow,
    priorWindow,
    windowDays,
    returns,
    returnCount: allReturns.length,
    returnAfterQuietDays,
    weekdays,
    hourBands,
    shapes,
    lengthBands,
    moodCoTags: labelTraces(moodMap, markedEntries).slice(0, maxLabels),
    energyLabels: labelTraces(energyLabelMap, markedEntries).slice(0, maxLabels),
    energyRatings: {
      entries: markedRatings.length,
      mean: mean(markedRatings),
      median: median(markedRatings),
    },
    methods: labelTraces(methodMap, markedEntries).slice(0, maxLabels),
    invalidMarks: [...invalidMarkCounts.entries()]
      .map(([mark, count]) => ({ mark, count }))
      .sort((a, b) => b.count - a.count || a.mark.localeCompare(b.mark)),
    truncatedMarks,
    extraMarks,
    profiles,
    profilesOmitted: profilesAll.length - profiles.length,
    observations,
  };
}

// ---------------------------------------------------------------------------
// chart + plain-text renderings
// ---------------------------------------------------------------------------

export interface HomeChartBar {
  label: string;
  displayLabel: string;
  entries: number;
  days: number;
  /** Share of home-marked entries, 0–1. */
  share: number;
  /** Bar width relative to the most-named home, 0–1. */
  width: number;
}

export interface HomeChart {
  bars: HomeChartBar[];
  maxEntries: number;
  label: string;
}

/** Bar-chart data for the named homes, most-named first. */
export function homeDepthChart(depth: HomeDepth): HomeChart {
  const maxEntries = depth.homes.reduce(
    (max, home) => Math.max(max, home.entries),
    0,
  );
  return {
    bars: depth.homes.map((home) => ({
      label: home.label,
      displayLabel: home.displayLabel,
      entries: home.entries,
      days: home.days,
      share: home.shareOfMarked,
      width: maxEntries > 0 ? round4(home.entries / maxEntries) : 0,
    })),
    maxEntries,
    label:
      depth.homes.length === 0
        ? "No named homes yet."
        : `Entries naming each home, across ${depth.namedEntries} named ${depth.namedEntries === 1 ? "entry" : "entries"}.`,
  };
}

/** A plain-text rendering of the depth summary, disclaimer included. */
export function homeDepthText(depth: HomeDepth): string {
  const lines: string[] = [depth.label];
  if (depth.homes.length > 0) {
    lines.push("");
    lines.push("Named homes:");
    for (const home of depth.homes) {
      lines.push(
        `- ${home.displayLabel} (${home.label}): ${home.entries} ${home.entries === 1 ? "entry" : "entries"} on ${home.days} ${home.days === 1 ? "day" : "days"}, first named ${home.firstDay}, last named ${home.lastDay}.`,
      );
    }
    if (depth.homesOmitted > 0) {
      lines.push(
        `- …and ${depth.homesOmitted} more named ${depth.homesOmitted === 1 ? "home" : "homes"} not shown here.`,
      );
    }
  }
  if (depth.sequence.steps > 0) {
    lines.push("");
    lines.push(
      `Primary home mark in entry order: stayed on ${depth.sequence.stays} of ${depth.sequence.steps} steps, changed on ${depth.sequence.changes}.`,
    );
  }
  for (const observation of depth.observations) {
    lines.push("");
    lines.push(observation);
  }
  lines.push("");
  lines.push(depth.disclaimer);
  return lines.join("\n");
}
