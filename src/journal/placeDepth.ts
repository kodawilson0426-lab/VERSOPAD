/*
 * VersoPad place depth (wave 24, lane 4) — pure functions, no I/O.
 *
 * Descriptive patterns in where journal entries say they were
 * written: the places the writer named, how often each name comes
 * back, the kind / setting / company / relation the writer declared
 * beside it, companions and small markers noted on the same entry,
 * movement from one named place to the next in entry order, places
 * named together, breadth across months and years, recent windows
 * beside the windows before them, and returns to a named place
 * after a quiet stretch.
 *
 * Writer-declared only, by design:
 * - A place exists here only when the writer marked it: a `place` /
 *   `declaredPlace` / `placeName(s)` / `places` field, or a
 *   `written-at:` / `place:` / `place-name:` tag (plus the
 *   `place-kind:` / `place-setting:` / `place-company:` /
 *   `place-relation:` / `place-companion:` / `place-marker:` tags
 *   and their fields). Titles and body text are NEVER scanned for
 *   place names: an entry describing a beach, with no mark, is an
 *   unmarked entry here, whatever it describes.
 * - No geolocation, ever. This module reads no coordinates, no
 *   addresses, no device location, and no time-zone-derived place;
 *   a time zone only decides which local day and hour an entry
 *   falls on. Extra fields a caller passes (latitude, address, …)
 *   are ignored, not copied into any result. A place is a writer's
 *   label ("kitchen-table", "the-long-platform"), kept in the
 *   writer's words after light normalization; two labels are the
 *   same place here only when they normalize to the same label,
 *   and the module never merges labels it merely suspects match.
 * - Kind, setting, company, and relation are the writer's declared
 *   words. A small alias table folds obvious spellings ("office"
 *   reads as the work kind, "solo" as alone); a word outside the
 *   table is kept as a custom value, counted as written, never
 *   guessed at and never dropped. Nothing is inferred from the
 *   place name itself: "kitchen-table" carries no kind or setting
 *   until the writer declares one.
 * - Nothing here judges a place. There is no score, no ranking of
 *   places, no notion of a place written in well or badly, and no
 *   claim about what any place does to the writer or their mood.
 *   Mood words, energy marks, and methods counted beside a place
 *   are writer tags on those entries — co-occurrence counts with
 *   sample sizes, never a cause. Movement counts describe the
 *   order of marks, not travel: the module does not know, and does
 *   not claim, where the writer physically went between entries.
 * - No schedule and nothing to keep up: named days add up and stay
 *   counted, a quiet stretch subtracts nothing, and naming a place
 *   again after a long gap is counted as a return. "First named"
 *   means first named in these entries, never first visited.
 * - Private means private, as in the other depth modules: a private
 *   or locked entry contributes an existence count only. Its place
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
} from "./journal";
import {
  extractWriterMoodEnergy,
  normalizeMoodLabel,
  type JournalDepth2Entry,
} from "./journalDepth2";

export const PLACE_DEPTH_DISCLAIMER =
  "These patterns only arrange the place marks you declared yourself — " +
  "names, kinds, settings, company, and markers on your entries. They do " +
  "not read your entries for places, use your location, or say what any " +
  "place does.";

/** Default safety cap on shown per-entry profiles; most recent kept. */
export const PLACE_DEPTH_DEFAULT_MAX_PROFILES = 200;
/** Default safety cap on shown place traces; most-named kept. */
export const PLACE_DEPTH_DEFAULT_MAX_PLACES = 48;
/** Default safety cap on shown labels (companions, markers, …). */
export const PLACE_DEPTH_DEFAULT_MAX_LABELS = 24;
/** Quiet days before naming a place again counts as a return. */
export const PLACE_DEPTH_DEFAULT_RETURN_QUIET_DAYS = 30;
/** Length of the recent window compared with the window before it. */
export const PLACE_DEPTH_DEFAULT_WINDOW_DAYS = 30;
/** Named entries a pattern needs before an observation describes it. */
export const PLACE_DEPTH_MIN_OBSERVATION_SAMPLE = 5;

/** Places named on a single entry at most; extras are counted. */
const MAX_PLACES_PER_ENTRY = 8;
const MAX_COMPANIONS_PER_ENTRY = 12;
const MAX_MARKERS_PER_ENTRY = 12;
/** Longest writer label kept (place names can be short phrases). */
const MAX_PLACE_LABEL_LENGTH = 60;
/** Safety caps on shown month / route / return rows. */
const MAX_MONTH_ROWS = 240;
const MAX_ROUTE_ROWS = 48;
const MAX_RETURN_ROWS = 24;

// ---------------------------------------------------------------------------
// writer labels
// ---------------------------------------------------------------------------

/**
 * Normalize a writer's place label: lowercase, spaces and
 * underscores become hyphens, a leading `#` or `@` is dropped, other
 * punctuation is dropped. Returns null for empty, over-long, or
 * punctuation-only input. The words themselves are never judged,
 * merged, or reworded — "moms-house" and "mother-house" stay two
 * labels until the writer uses one spelling.
 */
export function normalizePlaceLabel(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const label = raw
    .trim()
    .replace(/^[#@]+/, "")
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{N}-]/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (!label || label.length > MAX_PLACE_LABEL_LENGTH) return null;
  return label;
}

/**
 * A display form of a normalized label ("kitchen-table" reads as
 * "Kitchen table"). Display only: the normalized label is the
 * identity, and this form is never parsed back.
 */
export function displayPlaceLabel(label: string): string {
  const normalized = normalizePlaceLabel(label);
  if (!normalized) return "";
  const words = normalized.split("-").join(" ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// ---------------------------------------------------------------------------
// declared vocabularies: kind, setting, company, relation
// ---------------------------------------------------------------------------

/** What sort of place the writer declared, in canonical words. */
export type PlaceKind =
  | "home"
  | "work"
  | "school"
  | "nature"
  | "water"
  | "street"
  | "cafe"
  | "library"
  | "gathering"
  | "transit"
  | "lodging"
  | "care";

export const PLACE_KINDS: readonly PlaceKind[] = Object.freeze([
  "home",
  "work",
  "school",
  "nature",
  "water",
  "street",
  "cafe",
  "library",
  "gathering",
  "transit",
  "lodging",
  "care",
]);

export const PLACE_KIND_LABELS: Readonly<Record<PlaceKind, string>> =
  Object.freeze({
    home: "Home",
    work: "Work",
    school: "School",
    nature: "Nature",
    water: "Water",
    street: "Street",
    cafe: "Cafe",
    library: "Library",
    gathering: "Gathering place",
    transit: "Transit",
    lodging: "Lodging",
    care: "Care place",
  });

const PLACE_KIND_ALIASES: Readonly<Record<string, PlaceKind>> = Object.freeze({
  home: "home",
  house: "home",
  apartment: "home",
  flat: "home",
  room: "home",
  work: "work",
  office: "work",
  workplace: "work",
  studio: "work",
  school: "school",
  classroom: "school",
  campus: "school",
  nature: "nature",
  park: "nature",
  woods: "nature",
  forest: "nature",
  garden: "nature",
  trail: "nature",
  water: "water",
  river: "water",
  lake: "water",
  beach: "water",
  shore: "water",
  street: "street",
  road: "street",
  sidewalk: "street",
  corner: "street",
  cafe: "cafe",
  café: "cafe",
  coffee: "cafe",
  "coffee-shop": "cafe",
  library: "library",
  gathering: "gathering",
  hall: "gathering",
  venue: "gathering",
  transit: "transit",
  bus: "transit",
  train: "transit",
  car: "transit",
  plane: "transit",
  vehicle: "transit",
  lodging: "lodging",
  hotel: "lodging",
  motel: "lodging",
  hostel: "lodging",
  care: "care",
  clinic: "care",
  hospital: "care",
});

/** Fold a writer kind word to its canonical kind, or null. */
export function normalizePlaceKind(raw: unknown): PlaceKind | null {
  const label = normalizePlaceLabel(raw);
  return label ? (PLACE_KIND_ALIASES[label] ?? null) : null;
}

/** Indoor / outdoor / on the move, as the writer declared it. */
export type PlaceSetting = "indoor" | "outdoor" | "transit" | "mixed";

export const PLACE_SETTINGS: readonly PlaceSetting[] = Object.freeze([
  "indoor",
  "outdoor",
  "transit",
  "mixed",
]);

export const PLACE_SETTING_LABELS: Readonly<Record<PlaceSetting, string>> =
  Object.freeze({
    indoor: "Indoor",
    outdoor: "Outdoor",
    transit: "In transit",
    mixed: "Mixed",
  });

const PLACE_SETTING_ALIASES: Readonly<Record<string, PlaceSetting>> =
  Object.freeze({
    indoor: "indoor",
    indoors: "indoor",
    inside: "indoor",
    outdoor: "outdoor",
    outdoors: "outdoor",
    outside: "outdoor",
    transit: "transit",
    "in-transit": "transit",
    "on-the-move": "transit",
    moving: "transit",
    mixed: "mixed",
    both: "mixed",
  });

/** Fold a writer setting word to its canonical setting, or null. */
export function normalizePlaceSetting(raw: unknown): PlaceSetting | null {
  const label = normalizePlaceLabel(raw);
  return label ? (PLACE_SETTING_ALIASES[label] ?? null) : null;
}

/** Who the writer declared around them, in canonical words. */
export type PlaceCompany = "alone" | "with-others" | "among-people";

export const PLACE_COMPANIES: readonly PlaceCompany[] = Object.freeze([
  "alone",
  "with-others",
  "among-people",
]);

export const PLACE_COMPANY_LABELS: Readonly<Record<PlaceCompany, string>> =
  Object.freeze({
    alone: "Alone",
    "with-others": "With others",
    "among-people": "Among people",
  });

const PLACE_COMPANY_ALIASES: Readonly<Record<string, PlaceCompany>> =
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
export function normalizePlaceCompany(raw: unknown): PlaceCompany | null {
  const label = normalizePlaceLabel(raw);
  return label ? (PLACE_COMPANY_ALIASES[label] ?? null) : null;
}

/** How the writer declared the place sits with them. */
export type PlaceRelation =
  | "home"
  | "familiar"
  | "new"
  | "away"
  | "returning";

export const PLACE_RELATIONS: readonly PlaceRelation[] = Object.freeze([
  "home",
  "familiar",
  "new",
  "away",
  "returning",
]);

export const PLACE_RELATION_LABELS: Readonly<Record<PlaceRelation, string>> =
  Object.freeze({
    home: "Home ground",
    familiar: "Familiar",
    new: "New to me",
    away: "Away",
    returning: "Returning",
  });

const PLACE_RELATION_ALIASES: Readonly<Record<string, PlaceRelation>> =
  Object.freeze({
    home: "home",
    "home-ground": "home",
    familiar: "familiar",
    known: "familiar",
    regular: "familiar",
    new: "new",
    "first-time": "new",
    unfamiliar: "new",
    away: "away",
    visiting: "away",
    "out-of-town": "away",
    returning: "returning",
    back: "returning",
    revisit: "returning",
    revisiting: "returning",
  });

/** Fold a writer relation word to its canonical relation, or null. */
export function normalizePlaceRelation(raw: unknown): PlaceRelation | null {
  const label = normalizePlaceLabel(raw);
  return label ? (PLACE_RELATION_ALIASES[label] ?? null) : null;
}

// ---------------------------------------------------------------------------
// local hour bands + weekdays (when entries were actually written)
// ---------------------------------------------------------------------------

export type PlaceHourBand =
  | "overnight"
  | "early-morning"
  | "morning"
  | "midday"
  | "afternoon"
  | "evening"
  | "late-evening";

export const PLACE_HOUR_BANDS: ReadonlyArray<{
  id: PlaceHourBand;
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
export function placeHourBandForHour(hour: number): PlaceHourBand {
  const h = Number.isFinite(hour) ? ((Math.trunc(hour) % 24) + 24) % 24 : 0;
  for (const band of PLACE_HOUR_BANDS) {
    if (h >= band.fromHour && h <= band.toHour) return band.id;
  }
  return "overnight";
}

/** Local hour (0–23) of a timestamp in `timeZone`. */
export function placeLocalHour(timestamp: number, timeZone?: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(timestamp));
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  return Number.isFinite(hour) ? hour % 24 : 0;
}

export type PlaceWeekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const PLACE_WEEKDAY_LABELS: readonly string[] = Object.freeze([
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
]);

/** Weekday (0=Sunday) of a YYYY-MM-DD date key. */
export function placeWeekdayOf(key: string): PlaceWeekday {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() as PlaceWeekday;
}

// ---------------------------------------------------------------------------
// input contract: writer-declared place marks
// ---------------------------------------------------------------------------

/**
 * An entry as place depth reads it. Every place field is optional
 * and writer-applied; the same marks can arrive as namespaced tags
 * instead (see extractPlaceMarks). Titles and body text are never
 * scanned for marks. There are deliberately no coordinate or
 * address fields in this contract: a place is a label the writer
 * chose, and nothing here locates the writer.
 */
export interface PlaceEntry extends JournalDepth2Entry {
  /** True marks a place entry with no name; a string (or list)
   *  names the place(s); false turns place marks off entirely. */
  place?: boolean | string | readonly string[];
  /** The writer's name(s) for where this was written. */
  declaredPlace?: string | readonly string[];
  placeName?: string;
  placeNames?: readonly string[];
  places?: readonly string[];
  /** Declared kind ("home", "office", …) or the writer's own word. */
  placeKind?: string;
  /** Declared setting ("indoor", "outside", …) or own word. */
  placeSetting?: string;
  /** Declared company ("alone", "solo", …) or own word. */
  placeCompany?: string;
  /** Declared relation ("familiar", "first-time", …) or own word. */
  placeRelation?: string;
  /** Who was there, in the writer's words. Enriches; names no place. */
  placeCompanion?: string;
  placeCompanions?: readonly string[];
  /** A small detail the writer noted there ("rain-on-roof"). */
  placeMarker?: string;
  placeMarkers?: readonly string[];
}

export type PlaceMarkSource =
  | "field"
  | "tag"
  | "field-and-tag"
  | "explicit-off"
  | "private"
  | "none";

/** The writer-declared place marks read from one entry. */
export interface PlaceMarks {
  /** True when a usable mark (or a bare place mark) was declared. */
  isMarked: boolean;
  source: PlaceMarkSource;
  /** Named places, deduplicated, in the order marked. First is primary. */
  places: string[];
  /** The first named place, or null when none was named. */
  primaryPlace: string | null;
  /** Canonical declared kind, or null when none/custom. First wins. */
  kind: PlaceKind | null;
  /** Declared kind word outside the table, kept as written. */
  customKind: string | null;
  extraKinds: string[];
  setting: PlaceSetting | null;
  customSetting: string | null;
  extraSettings: string[];
  company: PlaceCompany | null;
  customCompany: string | null;
  extraCompanies: string[];
  relation: PlaceRelation | null;
  customRelation: string | null;
  extraRelations: string[];
  /** Who was there, deduplicated, in order marked. */
  companions: string[];
  /** Small details noted there, deduplicated, in order marked. */
  markers: string[];
  /** Marks that could not be used (empty, over-long), by mark kind. */
  invalidMarks: string[];
  /** Marks past the per-entry safety caps, counted, never silent. */
  truncatedMarks: number;
  /** True when the entry is private/locked and nothing was read. */
  withheldPrivate: boolean;
}

const emptyMarks = (
  source: PlaceMarkSource,
  withheldPrivate: boolean,
): PlaceMarks => ({
  isMarked: false,
  source,
  places: [],
  primaryPlace: null,
  kind: null,
  customKind: null,
  extraKinds: [],
  setting: null,
  customSetting: null,
  extraSettings: [],
  company: null,
  customCompany: null,
  extraCompanies: [],
  relation: null,
  customRelation: null,
  extraRelations: [],
  companions: [],
  markers: [],
  invalidMarks: [],
  truncatedMarks: 0,
  withheldPrivate,
});

/**
 * A tag a UI can store for a named place (or a bare place mark).
 * The canonical namespace is `written-at:` — precise about what the
 * mark claims — while the extractor also accepts the generic
 * `place:` / `place-name:` spellings writers may already use.
 */
export function placeTagFor(name?: string): string | null {
  if (name === undefined) return "place";
  const label = normalizePlaceLabel(name);
  return label ? `written-at:${label}` : null;
}

export function placeKindTagFor(kind: string): string | null {
  const canonical = normalizePlaceKind(kind);
  if (canonical) return `place-kind:${canonical}`;
  const custom = normalizePlaceLabel(kind);
  return custom ? `place-kind:${custom}` : null;
}

export function placeSettingTagFor(setting: string): string | null {
  const canonical = normalizePlaceSetting(setting);
  if (canonical) return `place-setting:${canonical}`;
  const custom = normalizePlaceLabel(setting);
  return custom ? `place-setting:${custom}` : null;
}

export function placeCompanyTagFor(company: string): string | null {
  const canonical = normalizePlaceCompany(company);
  if (canonical) return `place-company:${canonical}`;
  const custom = normalizePlaceLabel(company);
  return custom ? `place-company:${custom}` : null;
}

export function placeRelationTagFor(relation: string): string | null {
  const canonical = normalizePlaceRelation(relation);
  if (canonical) return `place-relation:${canonical}`;
  const custom = normalizePlaceLabel(relation);
  return custom ? `place-relation:${custom}` : null;
}

export function placeCompanionTagFor(companion: string): string | null {
  const label = normalizePlaceLabel(companion);
  return label ? `place-companion:${label}` : null;
}

export function placeMarkerTagFor(marker: string): string | null {
  const label = normalizePlaceLabel(marker);
  return label ? `place-marker:${label}` : null;
}

/**
 * Read the writer-declared place marks from one entry.
 *
 * Fields and tags are both honored and merged (place names,
 * companions, and markers deduplicated in marked order). The first
 * declared kind / setting / company / relation wins; extras are
 * reported, not silently dropped. A private/locked entry returns
 * empty marks with `withheldPrivate` set — its fields and tags are
 * not read at all. An explicit `place: false` field turns place
 * marks off and overrides every other mark. Coordinates, addresses,
 * and any other extra fields are never consulted.
 */
export function extractPlaceMarks(entry: PlaceEntry): PlaceMarks {
  if (isPrivateForAnalytics(entry)) return emptyMarks("private", true);
  if (entry.place === false) return emptyMarks("explicit-off", false);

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
    const label = normalizePlaceLabel(raw);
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

  const pushPlaces = (raw: string | readonly string[]): void => {
    if (typeof raw === "string") {
      pushLabel(marks.places, raw, MAX_PLACES_PER_ENTRY, "place");
    } else {
      for (const name of raw) {
        pushLabel(marks.places, name, MAX_PLACES_PER_ENTRY, "place");
      }
    }
  };

  // One declared dimension (kind/setting/company/relation): the
  // first usable word wins, canonical or custom; later words are
  // reported as extras in the form the writer used.
  const pushDimension = <T extends string>(
    raw: unknown,
    normalize: (value: unknown) => T | null,
    get: () => { canonical: T | null; custom: string | null },
    set: (canonical: T | null, custom: string | null) => void,
    extras: string[],
    markName: string,
  ): void => {
    const canonical = normalize(raw);
    const custom = canonical ? null : normalizePlaceLabel(raw);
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

  const pushKind = (raw: unknown): void =>
    pushDimension(
      raw,
      normalizePlaceKind,
      () => ({ canonical: marks.kind, custom: marks.customKind }),
      (canonical, custom) => {
        marks.kind = canonical;
        marks.customKind = custom;
      },
      marks.extraKinds,
      "place-kind",
    );
  const pushSetting = (raw: unknown): void =>
    pushDimension(
      raw,
      normalizePlaceSetting,
      () => ({ canonical: marks.setting, custom: marks.customSetting }),
      (canonical, custom) => {
        marks.setting = canonical;
        marks.customSetting = custom;
      },
      marks.extraSettings,
      "place-setting",
    );
  const pushCompany = (raw: unknown): void =>
    pushDimension(
      raw,
      normalizePlaceCompany,
      () => ({ canonical: marks.company, custom: marks.customCompany }),
      (canonical, custom) => {
        marks.company = canonical;
        marks.customCompany = custom;
      },
      marks.extraCompanies,
      "place-company",
    );
  const pushRelation = (raw: unknown): void =>
    pushDimension(
      raw,
      normalizePlaceRelation,
      () => ({ canonical: marks.relation, custom: marks.customRelation }),
      (canonical, custom) => {
        marks.relation = canonical;
        marks.customRelation = custom;
      },
      marks.extraRelations,
      "place-relation",
    );

  // Fields first, so a field declaration wins over a tag.
  if (entry.place === true) {
    sawField = true;
    bareMark = true;
  } else if (entry.place !== undefined) {
    sawField = true;
    pushPlaces(entry.place);
  }
  if (entry.declaredPlace !== undefined) {
    sawField = true;
    pushPlaces(entry.declaredPlace);
  }
  if (entry.placeName !== undefined) {
    sawField = true;
    pushLabel(marks.places, entry.placeName, MAX_PLACES_PER_ENTRY, "place");
  }
  for (const name of entry.placeNames ?? []) {
    sawField = true;
    pushLabel(marks.places, name, MAX_PLACES_PER_ENTRY, "place");
  }
  for (const name of entry.places ?? []) {
    sawField = true;
    pushLabel(marks.places, name, MAX_PLACES_PER_ENTRY, "place");
  }
  if (entry.placeKind !== undefined) {
    sawField = true;
    pushKind(entry.placeKind);
  }
  if (entry.placeSetting !== undefined) {
    sawField = true;
    pushSetting(entry.placeSetting);
  }
  if (entry.placeCompany !== undefined) {
    sawField = true;
    pushCompany(entry.placeCompany);
  }
  if (entry.placeRelation !== undefined) {
    sawField = true;
    pushRelation(entry.placeRelation);
  }
  if (entry.placeCompanion !== undefined) {
    sawField = true;
    pushLabel(
      marks.companions,
      entry.placeCompanion,
      MAX_COMPANIONS_PER_ENTRY,
      "place-companion",
    );
  }
  for (const companion of entry.placeCompanions ?? []) {
    sawField = true;
    pushLabel(
      marks.companions,
      companion,
      MAX_COMPANIONS_PER_ENTRY,
      "place-companion",
    );
  }
  if (entry.placeMarker !== undefined) {
    sawField = true;
    pushLabel(marks.markers, entry.placeMarker, MAX_MARKERS_PER_ENTRY, "place-marker");
  }
  for (const marker of entry.placeMarkers ?? []) {
    sawField = true;
    pushLabel(marks.markers, marker, MAX_MARKERS_PER_ENTRY, "place-marker");
  }

  // Then tags, in the order the writer applied them.
  for (const rawTag of entry.tags ?? []) {
    if (typeof rawTag !== "string") continue;
    const tag = rawTag.trim().replace(/^[#@]+/, "");
    const match =
      /^(?:written-at|place(?:-(name|kind|setting|company|relation|companion|marker))?)\s*(?:[:=]\s*(.*))?$/i.exec(
        tag,
      );
    if (!match) continue;
    sawTag = true;
    const kind = match[1]?.toLowerCase();
    const value = match[2];
    if (kind === undefined) {
      // Bare `place`, or `written-at:<name>` / `place:<name>`.
      if (value !== undefined && value.trim() !== "") {
        pushLabel(marks.places, value, MAX_PLACES_PER_ENTRY, "place");
      } else {
        bareMark = true;
      }
    } else if (kind === "name") {
      pushLabel(marks.places, value ?? "", MAX_PLACES_PER_ENTRY, "place");
    } else if (kind === "kind") pushKind(value ?? "");
    else if (kind === "setting") pushSetting(value ?? "");
    else if (kind === "company") pushCompany(value ?? "");
    else if (kind === "relation") pushRelation(value ?? "");
    else if (kind === "companion") {
      pushLabel(
        marks.companions,
        value ?? "",
        MAX_COMPANIONS_PER_ENTRY,
        "place-companion",
      );
    } else {
      pushLabel(marks.markers, value ?? "", MAX_MARKERS_PER_ENTRY, "place-marker");
    }
  }

  marks.primaryPlace = marks.places[0] ?? null;
  marks.isMarked =
    bareMark ||
    marks.places.length > 0 ||
    marks.kind !== null ||
    marks.customKind !== null ||
    marks.setting !== null ||
    marks.customSetting !== null ||
    marks.company !== null ||
    marks.customCompany !== null ||
    marks.relation !== null ||
    marks.customRelation !== null ||
    marks.companions.length > 0 ||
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

/** True when the writer declared a usable place mark on this entry. */
export function isPlaceMarkedEntry(entry: PlaceEntry): boolean {
  return extractPlaceMarks(entry).isMarked;
}

// ---------------------------------------------------------------------------
// per-entry text profile (structure only, readable entries only)
// ---------------------------------------------------------------------------

export type PlaceShape =
  | "empty"
  | "single-line"
  | "paragraphs"
  | "list"
  | "mixed";

export const PLACE_SHAPE_LABELS: Readonly<Record<PlaceShape, string>> =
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
export interface PlaceTextProfile {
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
  shape: PlaceShape;
  lengthBand: string;
}

export interface PlaceLengthBand {
  id: string;
  label: string;
  minWords: number;
  maxWords: number | null;
}

export const PLACE_LENGTH_BANDS: readonly PlaceLengthBand[] = Object.freeze([
  { id: "empty", label: "Empty", minWords: 0, maxWords: 0 },
  { id: "note", label: "Note (1–49 words)", minWords: 1, maxWords: 49 },
  { id: "short", label: "Short (50–199 words)", minWords: 50, maxWords: 199 },
  { id: "medium", label: "Medium (200–499 words)", minWords: 200, maxWords: 499 },
  { id: "long", label: "Long (500+ words)", minWords: 500, maxWords: null },
]);

function lengthBandFor(words: number): string {
  for (const band of PLACE_LENGTH_BANDS) {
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
export function profilePlaceText(bodyText: string | undefined): PlaceTextProfile {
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

  let shape: PlaceShape;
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

/** One readable entry, profiled: its place marks and clock facts. */
export interface PlaceEntryProfile {
  id: string;
  dateKey: string;
  /** YYYY-MM of the entry's local day. */
  monthKey: string;
  year: number;
  weekday: PlaceWeekday;
  /** Local hour the entry was written, 0–23. */
  hour: number;
  hourBand: PlaceHourBand;
  isMarked: boolean;
  source: PlaceMarkSource;
  places: string[];
  primaryPlace: string | null;
  kind: PlaceKind | null;
  customKind: string | null;
  setting: PlaceSetting | null;
  customSetting: string | null;
  company: PlaceCompany | null;
  customCompany: string | null;
  relation: PlaceRelation | null;
  customRelation: string | null;
  companions: string[];
  markers: string[];
  /** Writer mood words on the same entry (co-occurrence only). */
  moods: string[];
  energyLabel: string | null;
  energyRating: number | null;
  /** Writer-named method on the same entry, or null. */
  methodId: string | null;
  text: PlaceTextProfile;
}

export interface PlaceProfileOptions {
  timeZone?: string;
}

function methodIdOf(entry: PlaceEntry): string | null {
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
export function profilePlaceEntry(
  entry: PlaceEntry,
  options: PlaceProfileOptions = {},
): PlaceEntryProfile | null {
  if (!Number.isFinite(entry.createdAt)) return null;
  if (isPrivateForAnalytics(entry)) return null;
  let key: string;
  let hour: number;
  try {
    key = dateKey(entry.createdAt, options.timeZone);
    hour = placeLocalHour(entry.createdAt, options.timeZone);
  } catch {
    return null;
  }
  const marks = extractPlaceMarks(entry);
  const moodEnergy = extractWriterMoodEnergy(entry);
  return {
    id: entry.id,
    dateKey: key,
    monthKey: key.slice(0, 7),
    year: Number(key.slice(0, 4)),
    weekday: placeWeekdayOf(key),
    hour,
    hourBand: placeHourBandForHour(hour),
    isMarked: marks.isMarked,
    source: marks.source,
    places: marks.places,
    primaryPlace: marks.primaryPlace,
    kind: marks.kind,
    customKind: marks.customKind,
    setting: marks.setting,
    customSetting: marks.customSetting,
    company: marks.company,
    customCompany: marks.customCompany,
    relation: marks.relation,
    customRelation: marks.customRelation,
    companions: marks.companions,
    markers: marks.markers,
    moods: moodEnergy.moods,
    energyLabel: moodEnergy.energyLabel,
    energyRating: moodEnergy.energyRating,
    methodId: methodIdOf(entry),
    text: profilePlaceText(entry.bodyText),
  };
}

/**
 * Readable entries naming one place (any position in their place
 * list), in timestamp order. The label is normalized the same way
 * marks are, so "Kitchen Table" finds "kitchen-table". Private
 * entries never appear, even when they carry the mark.
 */
export function filterPlaceEntries(
  entries: readonly PlaceEntry[],
  place: string,
  options: PlaceProfileOptions = {},
): PlaceEntryProfile[] {
  const label = normalizePlaceLabel(place);
  if (!label) return [];
  const profiles: PlaceEntryProfile[] = [];
  const sorted = [...entries].sort(
    (a, b) =>
      (Number.isFinite(a.createdAt) ? a.createdAt : 0) -
        (Number.isFinite(b.createdAt) ? b.createdAt : 0) ||
      String(a.id).localeCompare(String(b.id)),
  );
  for (const entry of sorted) {
    const profile = profilePlaceEntry(entry, options);
    if (profile && profile.places.includes(label)) profiles.push(profile);
  }
  return profiles;
}

// ---------------------------------------------------------------------------
// authored prompts (an invitation to mark a place, never a demand)
// ---------------------------------------------------------------------------

export interface PlacePrompt {
  id: string;
  text: string;
}

export const PLACE_PROMPTS: readonly PlacePrompt[] = Object.freeze([
  { id: "place-name-it", text: "Name the place you are writing in, in your own words for it." },
  { id: "place-small-detail", text: "Note one small detail of this place: a sound, a light, a surface." },
  { id: "place-company", text: "Who is around while you write this, or is it just you?" },
  { id: "place-familiar", text: "Is this a familiar place to write, or a new one? Say which." },
  { id: "place-inside-outside", text: "Indoors, outdoors, or on the move — mark where this entry sits." },
  { id: "place-return", text: "If you have written here before, what is the same? What is different?" },
  { id: "place-corner", text: "Describe your corner of this place: the seat, the view, the reach of things." },
  { id: "place-season-here", text: "What does this place look like in this season?" },
  { id: "place-route", text: "How did you get here today, in a line or two?" },
  { id: "place-other-hour", text: "What is this place like at a different hour than now?" },
  { id: "place-keep", text: "One thing about this place you would keep exactly as it is." },
  { id: "place-elsewhere", text: "Where else have you written lately? Name it beside this place." },
]);

/**
 * The prompt for a calendar day, chosen deterministically from the
 * date key so every surface agrees. Null for a bad date key.
 */
export function placePromptForDate(key: string): PlacePrompt | null {
  if (!isDateKey(key)) return null;
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return PLACE_PROMPTS[hash % PLACE_PROMPTS.length];
}

// ---------------------------------------------------------------------------
// descriptive aggregate over a range of entries
// ---------------------------------------------------------------------------

/** How often one writer label appears, and over what span. */
export interface PlaceLabelTrace {
  label: string;
  /** Readable entries carrying the label (an entry counts once). */
  entries: number;
  /** Distinct writing days carrying the label. */
  days: number;
  firstDay: string;
  lastDay: string;
  /** Share of place-marked entries, 0–1, rounded to 4 places. */
  share: number;
}

export interface PlaceCountRow {
  label: string;
  entries: number;
}

/** One named place, described across every entry naming it. */
export interface PlaceTrace {
  label: string;
  displayLabel: string;
  /** Readable entries naming this place in any position. */
  entries: number;
  /** Entries where this is the first (primary) named place. */
  primaryEntries: number;
  days: number;
  /** Words on entries naming this place. An entry naming two
   *  places contributes its words to both traces; the module-level
   *  totals count each entry once. */
  words: number;
  /** Words on entries where this place is primary (no double count). */
  primaryWords: number;
  medianWords: number | null;
  /** Entries as a share of place-marked entries, 0–1. */
  shareOfMarked: number;
  /** Entries as a share of entries naming any place, 0–1. */
  shareOfNamed: number;
  firstDay: string;
  lastDay: string;
  /** Calendar days from first to last naming day. */
  spanDays: number;
  /** Days from the last naming day to today (negative if future). */
  daysSinceLast: number;
  /** Distinct YYYY-MM months naming this place. */
  activeMonths: number;
  years: number[];
  /** Entry counts by weekday, Sunday first. */
  weekdayCounts: number[];
  hourBands: Array<{ band: PlaceHourBand; label: string; entries: number }>;
  kinds: PlaceCountRow[];
  settings: PlaceCountRow[];
  companies: PlaceCountRow[];
  relations: PlaceCountRow[];
  companions: PlaceCountRow[];
  markers: PlaceCountRow[];
  moods: PlaceCountRow[];
  methods: PlaceCountRow[];
  energyRatings: { entries: number; mean: number | null; median: number | null };
  /** Namings after a quiet stretch at/over the return threshold. */
  returns: number;
  /** Longest gap between naming days, or null with one naming day. */
  longestQuietDays: number | null;
}

export type PlaceDimension = "kind" | "setting" | "company" | "relation";

/** One declared dimension value (canonical or custom), described. */
export interface PlaceDimensionTrace {
  dimension: PlaceDimension;
  /** Canonical value, or the writer's custom word. */
  value: string;
  label: string;
  isCustom: boolean;
  entries: number;
  days: number;
  words: number;
  /** Distinct named places on entries declaring this value. */
  distinctPlaces: number;
  /** Share of place-marked entries, 0–1. */
  share: number;
  firstDay: string | null;
  lastDay: string | null;
}

/** A move between primary places on consecutive named entries. */
export interface PlaceRoute {
  from: string;
  to: string;
  /** Consecutive named-entry steps taking this route. */
  steps: number;
  /** Of those steps, how many landed on the same calendar day. */
  sameDaySteps: number;
  firstDay: string;
  lastDay: string;
}

/** Two places named on the same entry. */
export interface PlacePair {
  places: [string, string];
  entries: number;
  days: number;
  firstDay: string;
  lastDay: string;
}

export interface PlaceRun {
  place: string;
  /** Consecutive named entries with this primary place. */
  entries: number;
  firstDay: string;
  lastDay: string;
}

/**
 * Movement of the primary place mark through named entries in
 * timestamp order. This describes the order of marks only; it is
 * not a travel record and says nothing about where the writer was
 * between entries.
 */
export interface PlaceMovement {
  /** Named entries in the sequence. */
  sequenceEntries: number;
  /** Steps between consecutive named entries. */
  steps: number;
  /** Steps where the primary place stayed the same. */
  stays: number;
  /** Steps where the primary place changed. */
  moves: number;
  /** Moves landing on the same calendar day as the step before. */
  sameDayMoves: number;
  /** Moves to a place named earlier in the sequence. */
  returnsAfterElsewhere: number;
  /** Distinct primary places in the sequence. */
  distinctPrimaryPlaces: number;
  routes: PlaceRoute[];
  routesOmitted: number;
  /** Entries naming two or more places at once. */
  coNamedEntries: number;
  pairs: PlacePair[];
  pairsOmitted: number;
  longestRun: PlaceRun | null;
  /** The run the sequence currently ends in. */
  currentRun: PlaceRun | null;
}

/** Breadth of naming: how spread the marks are across places. */
export interface PlaceBreadth {
  distinctPlaces: number;
  /** Total place namings (an entry can name several). */
  mentions: number;
  mentionsPerNamedEntry: number | null;
  /** Most-named place and its share of mentions, or null. */
  topPlace: { label: string; entries: number; shareOfMentions: number } | null;
  /**
   * Breadth-equivalent number of places: 1 / sum(share^2) over mention
   * shares. Equals the distinct count when namings are evenly
   * spread, and sits near 1 when one place holds nearly all
   * namings. A description of spread, not a grade.
   */
  breadthEquivalentPlaces: number | null;
  /** Places named on exactly one entry. */
  singleEntryPlaces: number;
  /** Places named on two or more distinct days. */
  multiDayPlaces: number;
}

export interface PlaceMonthUse {
  /** YYYY-MM. */
  monthKey: string;
  markedEntries: number;
  namedEntries: number;
  days: number;
  words: number;
  distinctPlaces: number;
  /** Places first named in this month (in these entries). */
  newPlaces: string[];
}

export interface PlaceYearUse {
  year: number;
  markedEntries: number;
  namedEntries: number;
  days: number;
  words: number;
  distinctPlaces: number;
  newPlaces: string[];
}

/** One side of the recent-vs-prior window comparison. */
export interface PlaceWindow {
  startDay: string;
  endDay: string;
  markedEntries: number;
  namedEntries: number;
  days: number;
  words: number;
  distinctPlaces: number;
  /** Places first named inside this window. */
  newPlaces: string[];
  /** Most-named places in the window, capped. */
  topPlaces: PlaceCountRow[];
}

export interface PlaceReturn {
  place: string;
  /** Day the place was named again. */
  returnedOn: string;
  /** Day it was named before the quiet stretch. */
  previousDay: string;
  quietDays: number;
}

export interface PlaceDepth {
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
  /** Readable entries with a usable place mark. */
  markedEntries: number;
  /** Readable entries with no usable place mark. */
  unmarkedEntries: number;
  /** Marked entries naming at least one place. */
  namedEntries: number;
  /** Marked entries naming no place (kind/setting/company/… only). */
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
  places: PlaceTrace[];
  placesOmitted: number;
  distinctPlaces: number;
  breadth: PlaceBreadth;
  kinds: PlaceDimensionTrace[];
  settings: PlaceDimensionTrace[];
  companies: PlaceDimensionTrace[];
  relations: PlaceDimensionTrace[];
  companions: PlaceLabelTrace[];
  companionsOmitted: number;
  markers: PlaceLabelTrace[];
  markersOmitted: number;
  movement: PlaceMovement;
  months: PlaceMonthUse[];
  monthsOmitted: number;
  years: PlaceYearUse[];
  recentWindow: PlaceWindow;
  priorWindow: PlaceWindow;
  windowDays: number;
  /** Returns to a named place after a quiet stretch, most recent. */
  returns: PlaceReturn[];
  returnCount: number;
  returnAfterQuietDays: number;
  weekdays: Array<{
    weekday: PlaceWeekday;
    label: string;
    markedEntries: number;
    namedEntries: number;
    words: number;
    share: number;
  }>;
  hourBands: Array<{
    band: PlaceHourBand;
    label: string;
    markedEntries: number;
    namedEntries: number;
    words: number;
    share: number;
  }>;
  shapes: Array<{ shape: PlaceShape; label: string; entries: number; share: number }>;
  lengthBands: Array<{ id: string; label: string; entries: number; share: number }>;
  moodCoTags: PlaceLabelTrace[];
  energyLabels: PlaceLabelTrace[];
  energyRatings: { entries: number; mean: number | null; median: number | null };
  methods: PlaceLabelTrace[];
  /** Unusable marks across readable entries, by mark kind. */
  invalidMarks: Array<{ mark: string; count: number }>;
  truncatedMarks: number;
  extraMarks: number;
  profiles: PlaceEntryProfile[];
  profilesOmitted: number;
  /** Gated plain-language observations; empty when data is thin. */
  observations: string[];
}

export interface PlaceDepthOptions {
  today?: string;
  timeZone?: string;
  maxProfiles?: number;
  maxPlaces?: number;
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

function topCounts(counts: Map<string, number>, cap: number): PlaceCountRow[] {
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
): PlaceLabelTrace[] {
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
  profile: PlaceEntryProfile,
  dimension: PlaceDimension,
): { value: string; isCustom: boolean } | null {
  switch (dimension) {
    case "kind":
      if (profile.kind) return { value: profile.kind, isCustom: false };
      if (profile.customKind) return { value: profile.customKind, isCustom: true };
      return null;
    case "setting":
      if (profile.setting) return { value: profile.setting, isCustom: false };
      if (profile.customSetting)
        return { value: profile.customSetting, isCustom: true };
      return null;
    case "company":
      if (profile.company) return { value: profile.company, isCustom: false };
      if (profile.customCompany)
        return { value: profile.customCompany, isCustom: true };
      return null;
    case "relation":
      if (profile.relation) return { value: profile.relation, isCustom: false };
      if (profile.customRelation)
        return { value: profile.customRelation, isCustom: true };
      return null;
  }
}

const DIMENSION_CANONICAL: Readonly<
  Record<
    PlaceDimension,
    { values: readonly string[]; labels: Readonly<Record<string, string>> }
  >
> = {
  kind: { values: PLACE_KINDS, labels: PLACE_KIND_LABELS },
  setting: { values: PLACE_SETTINGS, labels: PLACE_SETTING_LABELS },
  company: { values: PLACE_COMPANIES, labels: PLACE_COMPANY_LABELS },
  relation: { values: PLACE_RELATIONS, labels: PLACE_RELATION_LABELS },
};

/**
 * Describe readable journal writing by the place marks the writer
 * declared.
 *
 * Deterministic and order-independent: entries are read in
 * timestamp order (id breaks ties), so shuffling the input changes
 * nothing. Private/locked entries count by existence only and sit
 * in no place; entries with an unusable timestamp are counted as
 * invalid and excluded. An unusable `today` falls back to the real
 * today in `timeZone`; an unknown `timeZone` falls back to UTC
 * rather than throwing. Future-dated readable entries are counted
 * in the totals and stated; the recent/prior windows end at today,
 * so future entries fall outside both.
 */
export function placeDepth(
  entries: readonly PlaceEntry[],
  options: PlaceDepthOptions = {},
): PlaceDepth {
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
  const maxProfiles = clampCap(options.maxProfiles, PLACE_DEPTH_DEFAULT_MAX_PROFILES);
  const maxPlaces = clampCap(options.maxPlaces, PLACE_DEPTH_DEFAULT_MAX_PLACES);
  const maxLabels = clampCap(options.maxLabels, PLACE_DEPTH_DEFAULT_MAX_LABELS);
  const returnAfterQuietDays = Math.max(
    0,
    Math.trunc(
      Number.isFinite(options.returnAfterQuietDays)
        ? (options.returnAfterQuietDays as number)
        : PLACE_DEPTH_DEFAULT_RETURN_QUIET_DAYS,
    ),
  );
  const windowDays = Math.min(
    366,
    Math.max(
      1,
      Math.trunc(
        Number.isFinite(options.windowDays)
          ? (options.windowDays as number)
          : PLACE_DEPTH_DEFAULT_WINDOW_DAYS,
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
  const profilesAll: PlaceEntryProfile[] = [];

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
    const marks = extractPlaceMarks(entry);
    truncatedMarks += marks.truncatedMarks;
    extraMarks +=
      marks.extraKinds.length +
      marks.extraSettings.length +
      marks.extraCompanies.length +
      marks.extraRelations.length;
    for (const mark of marks.invalidMarks) {
      invalidMarkCounts.set(mark, (invalidMarkCounts.get(mark) ?? 0) + 1);
    }
    const profile = profilePlaceEntry(entry, { timeZone });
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
  const named = marked.filter((p) => p.places.length > 0);
  const markedEntries = marked.length;
  const namedEntries = named.length;

  const writingDayKeys = [...new Set(profilesAll.map((p) => p.dateKey))].sort();
  const markedDayKeys = [...new Set(marked.map((p) => p.dateKey))].sort();
  const firstDay = writingDayKeys[0] ?? null;
  const lastDay = writingDayKeys[writingDayKeys.length - 1] ?? null;
  const firstMarkedDay = markedDayKeys[0] ?? null;
  const lastMarkedDay = markedDayKeys[markedDayKeys.length - 1] ?? null;

  // First-named day per place, in sequence order (profilesAll is
  // already timestamp-ordered, so the first sighting is the first).
  const firstNamedDay = new Map<string, string>();
  for (const profile of named) {
    for (const place of profile.places) {
      if (!firstNamedDay.has(place)) firstNamedDay.set(place, profile.dateKey);
    }
  }
  const distinctPlaces = firstNamedDay.size;

  // --- per-place traces ----------------------------------------------------
  const profilesByPlace = new Map<string, PlaceEntryProfile[]>();
  for (const profile of named) {
    for (const place of profile.places) {
      const list = profilesByPlace.get(place);
      if (list) list.push(profile);
      else profilesByPlace.set(place, [profile]);
    }
  }

  const allReturns: PlaceReturn[] = [];
  const tracePlace = (label: string, own: PlaceEntryProfile[]): PlaceTrace => {
    const ownDays = [...new Set(own.map((p) => p.dateKey))].sort();
    const primary = own.filter((p) => p.primaryPlace === label);
    const kindCounts = new Map<string, number>();
    const settingCounts = new Map<string, number>();
    const companyCounts = new Map<string, number>();
    const relationCounts = new Map<string, number>();
    const companionCounts = new Map<string, number>();
    const markerCounts = new Map<string, number>();
    const moodCounts = new Map<string, number>();
    const methodCounts = new Map<string, number>();
    const weekdayCounts = [0, 0, 0, 0, 0, 0, 0];
    const bandCounts = new Map<PlaceHourBand, number>();
    const ratings: number[] = [];
    for (const profile of own) {
      const kind = dimensionValue(profile, "kind");
      if (kind) countInto(kindCounts, [kind.value]);
      const setting = dimensionValue(profile, "setting");
      if (setting) countInto(settingCounts, [setting.value]);
      const company = dimensionValue(profile, "company");
      if (company) countInto(companyCounts, [company.value]);
      const relation = dimensionValue(profile, "relation");
      if (relation) countInto(relationCounts, [relation.value]);
      countInto(companionCounts, profile.companions);
      countInto(markerCounts, profile.markers);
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
          place: label,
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
      displayLabel: displayPlaceLabel(label),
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
      hourBands: PLACE_HOUR_BANDS.map((band) => ({
        band: band.id,
        label: band.label,
        entries: bandCounts.get(band.id) ?? 0,
      })),
      kinds: topCounts(kindCounts, 5),
      settings: topCounts(settingCounts, 5),
      companies: topCounts(companyCounts, 5),
      relations: topCounts(relationCounts, 5),
      companions: topCounts(companionCounts, 5),
      markers: topCounts(markerCounts, 5),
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

  const allPlaceTraces = [...profilesByPlace.entries()]
    .map(([label, own]) => tracePlace(label, own))
    .sort(
      (a, b) =>
        b.entries - a.entries ||
        b.primaryEntries - a.primaryEntries ||
        a.firstDay.localeCompare(b.firstDay) ||
        a.label.localeCompare(b.label),
    );
  const places = allPlaceTraces.slice(0, maxPlaces);
  const placesOmitted = allPlaceTraces.length - places.length;

  allReturns.sort(
    (a, b) =>
      b.returnedOn.localeCompare(a.returnedOn) || a.place.localeCompare(b.place),
  );
  const returns = allReturns.slice(0, MAX_RETURN_ROWS);

  // --- breadth -------------------------------------------------------------
  const mentions = allPlaceTraces.reduce((sum, t) => sum + t.entries, 0);
  const mentionShares =
    mentions > 0 ? allPlaceTraces.map((t) => t.entries / mentions) : [];
  const breadth: PlaceBreadth = {
    distinctPlaces,
    mentions,
    mentionsPerNamedEntry:
      namedEntries > 0 ? round2(mentions / namedEntries) : null,
    topPlace:
      allPlaceTraces.length > 0
        ? {
            label: allPlaceTraces[0].label,
            entries: allPlaceTraces[0].entries,
            shareOfMentions: shareOf(allPlaceTraces[0].entries, mentions),
          }
        : null,
    breadthEquivalentPlaces:
      mentions > 0
        ? round2(1 / mentionShares.reduce((sum, s) => sum + s * s, 0))
        : null,
    singleEntryPlaces: allPlaceTraces.filter((t) => t.entries === 1).length,
    multiDayPlaces: allPlaceTraces.filter((t) => t.days >= 2).length,
  };

  // --- declared dimensions ---------------------------------------------------
  const dimensionTraces = (dimension: PlaceDimension): PlaceDimensionTrace[] => {
    const canonical = DIMENSION_CANONICAL[dimension];
    interface Accum {
      entries: number;
      days: Set<string>;
      words: number;
      places: Set<string>;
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
          places: new Set(),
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
      for (const place of profile.places) acc.places.add(place);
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
        label: canonical.labels[value] ?? displayPlaceLabel(value),
        isCustom: !canonicalSet.has(value),
        entries: acc.entries,
        days: acc.days.size,
        words: acc.words,
        distinctPlaces: acc.places.size,
        share: shareOf(acc.entries, markedEntries),
        firstDay: acc.firstDay,
        lastDay: acc.lastDay,
      }))
      .sort((a, b) => {
        // Canonical values keep vocabulary order; customs follow,
        // most-declared first. Zero rows stay visible, plainly.
        const aIndex = canonical.values.indexOf(a.value);
        const bIndex = canonical.values.indexOf(b.value);
        if (aIndex !== -1 && bIndex !== -1) return aIndex - bIndex;
        if (aIndex !== -1) return -1;
        if (bIndex !== -1) return 1;
        return b.entries - a.entries || a.value.localeCompare(b.value);
      });
  };

  // --- companions, markers, moods, methods -----------------------------------
  const companionMap = new Map<string, LabelAccum>();
  const markerMap = new Map<string, LabelAccum>();
  const moodMap = new Map<string, LabelAccum>();
  const energyLabelMap = new Map<string, LabelAccum>();
  const methodMap = new Map<string, LabelAccum>();
  for (const profile of marked) {
    for (const label of new Set(profile.companions)) {
      accumulateLabel(companionMap, label, profile.dateKey);
    }
    for (const label of new Set(profile.markers)) {
      accumulateLabel(markerMap, label, profile.dateKey);
    }
    for (const label of new Set(profile.moods)) {
      accumulateLabel(moodMap, label, profile.dateKey);
    }
    if (profile.energyLabel) {
      accumulateLabel(energyLabelMap, profile.energyLabel, profile.dateKey);
    }
    if (profile.methodId) {
      accumulateLabel(methodMap, profile.methodId, profile.dateKey);
    }
  }
  const allCompanions = labelTraces(companionMap, markedEntries);
  const allMarkers = labelTraces(markerMap, markedEntries);
  const companions = allCompanions.slice(0, maxLabels);
  const markers = allMarkers.slice(0, maxLabels);

  // --- movement of the primary mark ------------------------------------------
  const sequence = named.filter(
    (p): p is PlaceEntryProfile & { primaryPlace: string } =>
      p.primaryPlace !== null,
  );
  let stays = 0;
  let moves = 0;
  let sameDayMoves = 0;
  let returnsAfterElsewhere = 0;
  const seenPrimary = new Set<string>();
  const routeMap = new Map<string, PlaceRoute>();
  let longestRun: PlaceRun | null = null;
  let currentRun: PlaceRun | null = null;
  for (let i = 0; i < sequence.length; i++) {
    const profile = sequence[i];
    const place = profile.primaryPlace;
    if (currentRun && currentRun.place === place) {
      currentRun.entries++;
      currentRun.lastDay = profile.dateKey;
    } else {
      currentRun = {
        place,
        entries: 1,
        firstDay: profile.dateKey,
        lastDay: profile.dateKey,
      };
    }
    if (
      longestRun === null ||
      currentRun.entries > longestRun.entries ||
      (currentRun.entries === longestRun.entries &&
        currentRun.firstDay < longestRun.firstDay)
    ) {
      longestRun = { ...currentRun };
    }
    if (i > 0) {
      const previous = sequence[i - 1];
      if (previous.primaryPlace === place) {
        stays++;
      } else {
        moves++;
        if (previous.dateKey === profile.dateKey) sameDayMoves++;
        if (seenPrimary.has(place)) returnsAfterElsewhere++;
        const routeKey = `${previous.primaryPlace}|${place}`;
        const route = routeMap.get(routeKey);
        if (route) {
          route.steps++;
          if (previous.dateKey === profile.dateKey) route.sameDaySteps++;
          route.lastDay = profile.dateKey;
        } else {
          routeMap.set(routeKey, {
            from: previous.primaryPlace,
            to: place,
            steps: 1,
            sameDaySteps: previous.dateKey === profile.dateKey ? 1 : 0,
            firstDay: profile.dateKey,
            lastDay: profile.dateKey,
          });
        }
      }
    }
    seenPrimary.add(place);
  }
  const allRoutes = [...routeMap.values()].sort(
    (a, b) =>
      b.steps - a.steps ||
      a.from.localeCompare(b.from) ||
      a.to.localeCompare(b.to),
  );

  const pairMap = new Map<string, PlacePair & { daySet: Set<string> }>();
  let coNamedEntries = 0;
  for (const profile of named) {
    if (profile.places.length < 2) continue;
    coNamedEntries++;
    const sortedPlaces = [...profile.places].sort();
    for (let i = 0; i < sortedPlaces.length; i++) {
      for (let j = i + 1; j < sortedPlaces.length; j++) {
        const pairKey = `${sortedPlaces[i]}|${sortedPlaces[j]}`;
        const pair = pairMap.get(pairKey);
        if (pair) {
          pair.entries++;
          pair.daySet.add(profile.dateKey);
          if (profile.dateKey < pair.firstDay) pair.firstDay = profile.dateKey;
          if (profile.dateKey > pair.lastDay) pair.lastDay = profile.dateKey;
        } else {
          pairMap.set(pairKey, {
            places: [sortedPlaces[i], sortedPlaces[j]],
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
        a.places[0].localeCompare(b.places[0]) ||
        a.places[1].localeCompare(b.places[1]),
    );

  const movement: PlaceMovement = {
    sequenceEntries: sequence.length,
    steps: Math.max(0, sequence.length - 1),
    stays,
    moves,
    sameDayMoves,
    returnsAfterElsewhere,
    distinctPrimaryPlaces: seenPrimary.size,
    routes: allRoutes.slice(0, MAX_ROUTE_ROWS),
    routesOmitted: Math.max(0, allRoutes.length - MAX_ROUTE_ROWS),
    coNamedEntries,
    pairs: allPairs.slice(0, MAX_ROUTE_ROWS),
    pairsOmitted: Math.max(0, allPairs.length - MAX_ROUTE_ROWS),
    longestRun,
    currentRun: currentRun ? { ...currentRun } : null,
  };

  // --- months and years --------------------------------------------------------
  const newPlacesIn = (
    startDay: string,
    endDay: string,
  ): string[] =>
    [...firstNamedDay.entries()]
      .filter(([, day]) => day >= startDay && day <= endDay)
      .sort((a, b) => a[1].localeCompare(b[1]) || a[0].localeCompare(b[0]))
      .map(([place]) => place);

  const monthMap = new Map<string, PlaceEntryProfile[]>();
  for (const profile of marked) {
    const list = monthMap.get(profile.monthKey);
    if (list) list.push(profile);
    else monthMap.set(profile.monthKey, [profile]);
  }
  const allMonths: PlaceMonthUse[] = [...monthMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([monthKey, own]) => {
      const namedOwn = own.filter((p) => p.places.length > 0);
      return {
        monthKey,
        markedEntries: own.length,
        namedEntries: namedOwn.length,
        days: new Set(own.map((p) => p.dateKey)).size,
        words: own.reduce((sum, p) => sum + p.text.words, 0),
        distinctPlaces: new Set(namedOwn.flatMap((p) => p.places)).size,
        newPlaces: newPlacesIn(`${monthKey}-01`, `${monthKey}-31`),
      };
    });
  const months =
    allMonths.length > MAX_MONTH_ROWS
      ? allMonths.slice(allMonths.length - MAX_MONTH_ROWS)
      : allMonths;
  const monthsOmitted = allMonths.length - months.length;

  const yearMap = new Map<number, PlaceEntryProfile[]>();
  for (const profile of marked) {
    const list = yearMap.get(profile.year);
    if (list) list.push(profile);
    else yearMap.set(profile.year, [profile]);
  }
  const years: PlaceYearUse[] = [...yearMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([year, own]) => {
      const namedOwn = own.filter((p) => p.places.length > 0);
      return {
        year,
        markedEntries: own.length,
        namedEntries: namedOwn.length,
        days: new Set(own.map((p) => p.dateKey)).size,
        words: own.reduce((sum, p) => sum + p.text.words, 0),
        distinctPlaces: new Set(namedOwn.flatMap((p) => p.places)).size,
        newPlaces: newPlacesIn(`${year}-01-01`, `${year}-12-31`),
      };
    });

  // --- recent vs prior windows -------------------------------------------------
  const windowOf = (startDay: string, endDay: string): PlaceWindow => {
    const own = marked.filter(
      (p) => p.dateKey >= startDay && p.dateKey <= endDay,
    );
    const namedOwn = own.filter((p) => p.places.length > 0);
    const placeCounts = new Map<string, number>();
    for (const profile of namedOwn) countInto(placeCounts, profile.places);
    return {
      startDay,
      endDay,
      markedEntries: own.length,
      namedEntries: namedOwn.length,
      days: new Set(own.map((p) => p.dateKey)).size,
      words: own.reduce((sum, p) => sum + p.text.words, 0),
      distinctPlaces: placeCounts.size,
      newPlaces: newPlacesIn(startDay, endDay),
      topPlaces: topCounts(placeCounts, 5),
    };
  };
  const recentStart = addDays(today, -(windowDays - 1));
  const priorEnd = addDays(recentStart, -1);
  const priorStart = addDays(priorEnd, -(windowDays - 1));
  const recentWindow = windowOf(recentStart, today);
  const priorWindow = windowOf(priorStart, priorEnd);

  // --- clock, shape, length (marked entries) -----------------------------------
  const weekdays = PLACE_WEEKDAY_LABELS.map((label, weekday) => {
    const own = marked.filter((p) => p.weekday === weekday);
    return {
      weekday: weekday as PlaceWeekday,
      label,
      markedEntries: own.length,
      namedEntries: own.filter((p) => p.places.length > 0).length,
      words: own.reduce((sum, p) => sum + p.text.words, 0),
      share: shareOf(own.length, markedEntries),
    };
  });
  const hourBands = PLACE_HOUR_BANDS.map((band) => {
    const own = marked.filter((p) => p.hourBand === band.id);
    return {
      band: band.id,
      label: band.label,
      markedEntries: own.length,
      namedEntries: own.filter((p) => p.places.length > 0).length,
      words: own.reduce((sum, p) => sum + p.text.words, 0),
      share: shareOf(own.length, markedEntries),
    };
  });
  const shapes = (Object.keys(PLACE_SHAPE_LABELS) as PlaceShape[]).map(
    (shape) => {
      const count = marked.filter((p) => p.text.shape === shape).length;
      return {
        shape,
        label: PLACE_SHAPE_LABELS[shape],
        entries: count,
        share: shareOf(count, markedEntries),
      };
    },
  );
  const lengthBands = PLACE_LENGTH_BANDS.map((band) => {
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
        ? `No readable entries here — ${privateExcluded} private ${plural(privateExcluded, "entry is", "entries are")} counted by existence only, and place marks are never read from private entries.`
        : "No readable entries here yet.";
  } else if (markedEntries === 0) {
    label = `${readableEntries} readable ${plural(readableEntries, "entry", "entries")}, none with a place mark yet. Unmarked entries say nothing about where they were written.`;
  } else {
    label =
      `${markedEntries} of ${readableEntries} readable ${plural(readableEntries, "entry carries", "entries carry")} a place mark` +
      (namedEntries > 0
        ? `, naming ${distinctPlaces} ${plural(distinctPlaces, "place", "places")} across ${namedEntries} ${plural(namedEntries, "entry", "entries")}`
        : ", naming no place yet") +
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

  const observations: string[] = [];
  if (namedEntries >= PLACE_DEPTH_MIN_OBSERVATION_SAMPLE && breadth.topPlace) {
    if (distinctPlaces === 1) {
      observations.push(
        `All ${namedEntries} named entries name one place, “${breadth.topPlace.label}”, across ${markedDayKeys.length} marked ${plural(markedDayKeys.length, "day", "days")}.`,
      );
    } else {
      observations.push(
        `“${breadth.topPlace.label}” is the most-named place: ${breadth.topPlace.entries} of ${mentions} namings across ${distinctPlaces} named places.`,
      );
    }
  }
  if (movement.steps >= PLACE_DEPTH_MIN_OBSERVATION_SAMPLE) {
    observations.push(
      `In entry order, the primary place stayed the same on ${movement.stays} of ${movement.steps} steps and changed on ${movement.moves}.`,
    );
    if (movement.returnsAfterElsewhere > 0) {
      observations.push(
        `${movement.returnsAfterElsewhere} ${plural(movement.returnsAfterElsewhere, "step lands", "steps land")} back on a place named earlier in the sequence.`,
      );
    }
  }
  if (allReturns.length > 0 && namedEntries >= PLACE_DEPTH_MIN_OBSERVATION_SAMPLE) {
    const latest = allReturns[0];
    observations.push(
      `Coming back counts here: ${allReturns.length} ${plural(allReturns.length, "place was", "places were")} named again after at least ${returnAfterQuietDays} quiet ${plural(returnAfterQuietDays, "day", "days")}, most recently “${latest.place}” on ${latest.returnedOn}. The earlier namings stayed counted the whole time.`,
    );
  }
  if (
    recentWindow.namedEntries >= 3 &&
    priorWindow.namedEntries >= 3 &&
    namedEntries >= PLACE_DEPTH_MIN_OBSERVATION_SAMPLE
  ) {
    observations.push(
      `The last ${windowDays} days name ${recentWindow.distinctPlaces} ${plural(recentWindow.distinctPlaces, "place", "places")} across ${recentWindow.namedEntries} entries; the ${windowDays} days before name ${priorWindow.distinctPlaces} across ${priorWindow.namedEntries}.`,
    );
  }
  if (coNamedEntries >= 3 && namedEntries >= PLACE_DEPTH_MIN_OBSERVATION_SAMPLE) {
    observations.push(
      `${coNamedEntries} entries name two or more places at once.`,
    );
  }

  const profiles =
    maxProfiles === 0
      ? []
      : profilesAll.slice(Math.max(0, profilesAll.length - maxProfiles));

  return {
    disclaimer: PLACE_DEPTH_DISCLAIMER,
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
    places,
    placesOmitted,
    distinctPlaces,
    breadth,
    kinds: dimensionTraces("kind"),
    settings: dimensionTraces("setting"),
    companies: dimensionTraces("company"),
    relations: dimensionTraces("relation"),
    companions,
    companionsOmitted: allCompanions.length - companions.length,
    markers,
    markersOmitted: allMarkers.length - markers.length,
    movement,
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

export interface PlaceChartBar {
  label: string;
  displayLabel: string;
  entries: number;
  days: number;
  /** Share of place-marked entries, 0–1. */
  share: number;
  /** Bar width relative to the most-named place, 0–1. */
  width: number;
}

export interface PlaceChart {
  bars: PlaceChartBar[];
  maxEntries: number;
  label: string;
}

/** Bar-chart data for the named places, most-named first. */
export function placeDepthChart(depth: PlaceDepth): PlaceChart {
  const maxEntries = depth.places.reduce(
    (max, place) => Math.max(max, place.entries),
    0,
  );
  return {
    bars: depth.places.map((place) => ({
      label: place.label,
      displayLabel: place.displayLabel,
      entries: place.entries,
      days: place.days,
      share: place.shareOfMarked,
      width: maxEntries > 0 ? round4(place.entries / maxEntries) : 0,
    })),
    maxEntries,
    label:
      depth.places.length === 0
        ? "No named places yet."
        : `Entries naming each place, across ${depth.namedEntries} named ${depth.namedEntries === 1 ? "entry" : "entries"}.`,
  };
}

/** A plain-text rendering of the depth summary, disclaimer included. */
export function placeDepthText(depth: PlaceDepth): string {
  const lines: string[] = [depth.label];
  if (depth.places.length > 0) {
    lines.push("");
    lines.push("Named places:");
    for (const place of depth.places) {
      lines.push(
        `- ${place.displayLabel} (${place.label}): ${place.entries} ${place.entries === 1 ? "entry" : "entries"} on ${place.days} ${place.days === 1 ? "day" : "days"}, first named ${place.firstDay}, last named ${place.lastDay}.`,
      );
    }
    if (depth.placesOmitted > 0) {
      lines.push(
        `- …and ${depth.placesOmitted} more named ${depth.placesOmitted === 1 ? "place" : "places"} not shown here.`,
      );
    }
  }
  if (depth.movement.steps > 0) {
    lines.push("");
    lines.push(
      `Primary place in entry order: stayed on ${depth.movement.stays} of ${depth.movement.steps} steps, changed on ${depth.movement.moves}.`,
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
