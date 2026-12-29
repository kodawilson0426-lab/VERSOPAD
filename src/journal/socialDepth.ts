/*
 * VersoPad social depth — pure functions, no I/O.
 *
 * Descriptive patterns in the social shape of entries, as the
 * writer declared it: the form (solo, one-to-one, a small or large
 * group, a crowd, an audience), the writer's declared role, the
 * occasion, how it came about, a rough duration band, the circles
 * the writer named, and small markers noted on the same entry.
 *
 * Writer-declared only, by design:
 * - A social mark exists here only when the writer applied it: a
 *   `social` field or tag, or the `socialForm` / `socialRole` /
 *   `socialOccasion` / `socialInitiation` / `socialDuration` /
 *   `socialCircle(s)` / `socialMarker(s)` fields and their
 *   `social-…:` tags. Titles and body text are NEVER scanned: an
 *   entry describing a dinner party in detail, with no mark, is an
 *   unmarked entry here. There is no reading of pronouns, names, or
 *   scene-setting to guess who was there or how many.
 * - Solo is a declared form like any other, counted in the same
 *   tables with the same weight. Nothing here ranks forms, roles,
 *   or occasions against each other, and no count is a verdict:
 *   more group entries, fewer, longer, or shorter are descriptions
 *   of the marks, nothing more. There is no measure of how social
 *   the writer is, no inference about personality, and no claim
 *   about what any form does to the writer. Mood and energy words
 *   counted beside a form are writer tags sharing an entry —
 *   co-occurrence counts with sample sizes, never a cause.
 * - A small alias table folds obvious spellings ("duo" reads as
 *   the one-to-one form, "dinner" as the meal occasion); a word
 *   outside the table is kept as a custom value, counted as
 *   written, never guessed at and never dropped. Circles are the
 *   writer's labels ("book-club", "porch-crew"), kept in the
 *   writer's words after light normalization and never merged on
 *   suspicion: "book-club" and "book-group" stay two circles until
 *   the writer uses one spelling. Nothing about the people in a
 *   circle is read or inferred; naming who was there belongs to
 *   the people marks, not this module.
 * - No schedule and nothing to keep up: marked days add up and
 *   stay counted, a quiet stretch subtracts nothing, and a circle
 *   named again after a long gap is counted as a return. The form
 *   sequence describes the order of marks on the page, not a diary
 *   of everything the writer did between entries; an unmarked day
 *   says nothing about that day either way.
 * - Private means private, as in the other depth modules: a
 *   private or locked entry contributes an existence count only.
 *   Its social marks, tags, and text are never read, and every
 *   exclusion is counted and stated in the returned label, never
 *   silent.
 * - Sample sizes are stated everywhere, and observations are
 *   gated so a handful of entries is described as a handful of
 *   entries, not dressed up as a pattern.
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

export const SOCIAL_DEPTH_DISCLAIMER =
  "These patterns only arrange the social marks you declared yourself — " +
  "form, role, occasion, how it came about, duration band, circles, and " +
  "markers on your entries. They do not read your entries for company, " +
  "rank one form against another, or say what any of it means about you.";

/** Default safety cap on shown per-entry profiles; most recent kept. */
export const SOCIAL_DEPTH_DEFAULT_MAX_PROFILES = 200;
/** Default safety cap on shown labels (circles, markers, values). */
export const SOCIAL_DEPTH_DEFAULT_MAX_LABELS = 24;
/** Quiet days before naming a circle again counts as a return. */
export const SOCIAL_DEPTH_DEFAULT_RETURN_QUIET_DAYS = 30;
/** Length of the recent window compared with the window before it. */
export const SOCIAL_DEPTH_DEFAULT_WINDOW_DAYS = 30;
/** Marked entries a pattern needs before an observation describes it. */
export const SOCIAL_DEPTH_MIN_OBSERVATION_SAMPLE = 5;

const MAX_CIRCLES_PER_ENTRY = 8;
const MAX_MARKERS_PER_ENTRY = 12;
/** Longest writer label kept (circles can be short phrases). */
const MAX_SOCIAL_LABEL_LENGTH = 60;
const MAX_MONTH_ROWS = 240;
const MAX_STEP_ROWS = 48;
const MAX_RETURN_ROWS = 24;

// ---------------------------------------------------------------------------
// writer labels
// ---------------------------------------------------------------------------

/**
 * Normalize a writer's social label: lowercase, spaces and
 * underscores become hyphens, a leading `#` is dropped, other
 * punctuation is dropped. Returns null for empty, over-long, or
 * punctuation-only input. The words themselves are never judged,
 * merged, or reworded.
 */
export function normalizeSocialLabel(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const label = raw
    .trim()
    .replace(/^#+/, "")
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{N}-]/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (!label || label.length > MAX_SOCIAL_LABEL_LENGTH) return null;
  return label;
}

/** Display form of a normalized label. Display only, never parsed back. */
export function displaySocialLabel(label: string): string {
  const normalized = normalizeSocialLabel(label);
  if (!normalized) return "";
  const words = normalized.split("-").join(" ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// ---------------------------------------------------------------------------
// declared vocabularies: form, role, occasion, initiation, duration
// ---------------------------------------------------------------------------

/**
 * The shape of company the writer declared. Solo sits in the same
 * list as every other form and is counted the same way.
 */
export type SocialForm =
  | "solo"
  | "one-to-one"
  | "small-group"
  | "large-group"
  | "crowd"
  | "audience";

export const SOCIAL_FORMS: readonly SocialForm[] = Object.freeze([
  "solo",
  "one-to-one",
  "small-group",
  "large-group",
  "crowd",
  "audience",
]);

export const SOCIAL_FORM_LABELS: Readonly<Record<SocialForm, string>> =
  Object.freeze({
    solo: "Solo",
    "one-to-one": "One to one",
    "small-group": "Small group",
    "large-group": "Large group",
    crowd: "Crowd",
    audience: "Audience",
  });

const SOCIAL_FORM_ALIASES: Readonly<Record<string, SocialForm>> = Object.freeze({
  solo: "solo",
  alone: "solo",
  "by-myself": "solo",
  "on-my-own": "solo",
  "one-to-one": "one-to-one",
  "one-on-one": "one-to-one",
  pair: "one-to-one",
  duo: "one-to-one",
  "two-of-us": "one-to-one",
  "small-group": "small-group",
  "few-of-us": "small-group",
  "large-group": "large-group",
  "many-of-us": "large-group",
  crowd: "crowd",
  crowded: "crowd",
  audience: "audience",
  spectators: "audience",
  listeners: "audience",
});

/** Fold a writer form word to its canonical form, or null. */
export function normalizeSocialForm(raw: unknown): SocialForm | null {
  const label = normalizeSocialLabel(raw);
  return label ? (SOCIAL_FORM_ALIASES[label] ?? null) : null;
}

/** The part the writer declared they played, in their own reading. */
export type SocialRole =
  | "participant"
  | "host"
  | "guest"
  | "observer"
  | "helper"
  | "organizer"
  | "newcomer";

export const SOCIAL_ROLES: readonly SocialRole[] = Object.freeze([
  "participant",
  "host",
  "guest",
  "observer",
  "helper",
  "organizer",
  "newcomer",
]);

export const SOCIAL_ROLE_LABELS: Readonly<Record<SocialRole, string>> =
  Object.freeze({
    participant: "Participant",
    host: "Host",
    guest: "Guest",
    observer: "Observer",
    helper: "Helper",
    organizer: "Organizer",
    newcomer: "Newcomer",
  });

const SOCIAL_ROLE_ALIASES: Readonly<Record<string, SocialRole>> = Object.freeze({
  participant: "participant",
  "joined-in": "participant",
  "took-part": "participant",
  host: "host",
  hosting: "host",
  hosted: "host",
  guest: "guest",
  visiting: "guest",
  observer: "observer",
  watching: "observer",
  "on-the-edge": "observer",
  helper: "helper",
  helping: "helper",
  volunteer: "helper",
  organizer: "organizer",
  organiser: "organizer",
  organized: "organizer",
  organised: "organizer",
  newcomer: "newcomer",
  "first-time": "newcomer",
  new: "newcomer",
});

/** Fold a writer role word to its canonical role, or null. */
export function normalizeSocialRole(raw: unknown): SocialRole | null {
  const label = normalizeSocialLabel(raw);
  return label ? (SOCIAL_ROLE_ALIASES[label] ?? null) : null;
}

/** What kind of occasion the writer declared it was. */
export type SocialOccasion =
  | "everyday"
  | "meal"
  | "celebration"
  | "meeting"
  | "class"
  | "game"
  | "performance"
  | "errand"
  | "visit"
  | "work";

export const SOCIAL_OCCASIONS: readonly SocialOccasion[] = Object.freeze([
  "everyday",
  "meal",
  "celebration",
  "meeting",
  "class",
  "game",
  "performance",
  "errand",
  "visit",
  "work",
]);

export const SOCIAL_OCCASION_LABELS: Readonly<Record<SocialOccasion, string>> =
  Object.freeze({
    everyday: "Everyday",
    meal: "Meal",
    celebration: "Celebration",
    meeting: "Meeting",
    class: "Class",
    game: "Game",
    performance: "Performance",
    errand: "Errand",
    visit: "Visit",
    work: "Work",
  });

const SOCIAL_OCCASION_ALIASES: Readonly<Record<string, SocialOccasion>> =
  Object.freeze({
    everyday: "everyday",
    ordinary: "everyday",
    routine: "everyday",
    meal: "meal",
    dinner: "meal",
    lunch: "meal",
    breakfast: "meal",
    coffee: "meal",
    celebration: "celebration",
    birthday: "celebration",
    party: "celebration",
    holiday: "celebration",
    meeting: "meeting",
    appointment: "meeting",
    class: "class",
    lesson: "class",
    course: "class",
    game: "game",
    "board-game": "game",
    match: "game",
    performance: "performance",
    concert: "performance",
    show: "performance",
    errand: "errand",
    shopping: "errand",
    visit: "visit",
    hangout: "visit",
    "get-together": "visit",
    work: "work",
    shift: "work",
  });

/** Fold a writer occasion word to its canonical occasion, or null. */
export function normalizeSocialOccasion(raw: unknown): SocialOccasion | null {
  const label = normalizeSocialLabel(raw);
  return label ? (SOCIAL_OCCASION_ALIASES[label] ?? null) : null;
}

/** How the writer declared it came about. A description, not a tally
 *  anyone is expected to balance. */
export type SocialInitiation =
  | "i-reached-out"
  | "they-reached-out"
  | "planned-together"
  | "bumped-into"
  | "routine";

export const SOCIAL_INITIATIONS: readonly SocialInitiation[] = Object.freeze([
  "i-reached-out",
  "they-reached-out",
  "planned-together",
  "bumped-into",
  "routine",
]);

export const SOCIAL_INITIATION_LABELS: Readonly<
  Record<SocialInitiation, string>
> = Object.freeze({
  "i-reached-out": "I reached out",
  "they-reached-out": "They reached out",
  "planned-together": "Planned together",
  "bumped-into": "Bumped into each other",
  routine: "Part of a routine",
});

const SOCIAL_INITIATION_ALIASES: Readonly<Record<string, SocialInitiation>> =
  Object.freeze({
    "i-reached-out": "i-reached-out",
    "i-invited": "i-reached-out",
    "i-started": "i-reached-out",
    "they-reached-out": "they-reached-out",
    "they-invited": "they-reached-out",
    invited: "they-reached-out",
    "planned-together": "planned-together",
    planned: "planned-together",
    "bumped-into": "bumped-into",
    "ran-into": "bumped-into",
    chance: "bumped-into",
    routine: "routine",
    standing: "routine",
    regular: "routine",
  });

/** Fold a writer initiation word to its canonical value, or null. */
export function normalizeSocialInitiation(
  raw: unknown,
): SocialInitiation | null {
  const label = normalizeSocialLabel(raw);
  return label ? (SOCIAL_INITIATION_ALIASES[label] ?? null) : null;
}

/** A rough length the writer declared, in bands rather than minutes. */
export type SocialDuration =
  | "brief"
  | "under-an-hour"
  | "an-hour-or-so"
  | "a-few-hours"
  | "most-of-the-day";

export const SOCIAL_DURATIONS: readonly SocialDuration[] = Object.freeze([
  "brief",
  "under-an-hour",
  "an-hour-or-so",
  "a-few-hours",
  "most-of-the-day",
]);

export const SOCIAL_DURATION_LABELS: Readonly<Record<SocialDuration, string>> =
  Object.freeze({
    brief: "Brief",
    "under-an-hour": "Under an hour",
    "an-hour-or-so": "An hour or so",
    "a-few-hours": "A few hours",
    "most-of-the-day": "Most of the day",
  });

const SOCIAL_DURATION_ALIASES: Readonly<Record<string, SocialDuration>> =
  Object.freeze({
    brief: "brief",
    short: "brief",
    quick: "brief",
    "under-an-hour": "under-an-hour",
    "half-hour": "under-an-hour",
    "an-hour-or-so": "an-hour-or-so",
    hour: "an-hour-or-so",
    "a-few-hours": "a-few-hours",
    "few-hours": "a-few-hours",
    "most-of-the-day": "most-of-the-day",
    "all-day": "most-of-the-day",
  });

/** Fold a writer duration word to its canonical band, or null. */
export function normalizeSocialDuration(raw: unknown): SocialDuration | null {
  const label = normalizeSocialLabel(raw);
  return label ? (SOCIAL_DURATION_ALIASES[label] ?? null) : null;
}

// ---------------------------------------------------------------------------
// local hour bands + weekdays (when entries were actually written)
// ---------------------------------------------------------------------------

export type SocialHourBand =
  | "overnight"
  | "early-morning"
  | "morning"
  | "midday"
  | "afternoon"
  | "evening"
  | "late-evening";

export const SOCIAL_HOUR_BANDS: ReadonlyArray<{
  id: SocialHourBand;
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
export function socialHourBandForHour(hour: number): SocialHourBand {
  const h = Number.isFinite(hour) ? ((Math.trunc(hour) % 24) + 24) % 24 : 0;
  for (const band of SOCIAL_HOUR_BANDS) {
    if (h >= band.fromHour && h <= band.toHour) return band.id;
  }
  return "overnight";
}

/** Local hour (0–23) of a timestamp in `timeZone`. */
export function socialLocalHour(timestamp: number, timeZone?: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(timestamp));
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  return Number.isFinite(hour) ? hour % 24 : 0;
}

export type SocialWeekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const SOCIAL_WEEKDAY_LABELS: readonly string[] = Object.freeze([
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
]);

/** Weekday (0=Sunday) of a YYYY-MM-DD date key. */
export function socialWeekdayOf(key: string): SocialWeekday {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() as SocialWeekday;
}

// ---------------------------------------------------------------------------
// input contract: writer-declared social marks
// ---------------------------------------------------------------------------

/**
 * An entry as social depth reads it. Every social field is optional
 * and writer-applied; the same marks can arrive as namespaced tags
 * instead (see extractSocialMarks). Titles and body text are never
 * scanned for company. There are deliberately no fields for who
 * was there or how the writer felt about it — those are other
 * marks, or no mark at all.
 */
export interface SocialEntry extends JournalDepth2Entry {
  /** Explicit writer mark. `false` turns social marks off entirely. */
  social?: boolean;
  /** Declared form ("solo", "duo", "small group", …) or own word. */
  socialForm?: string;
  /** Declared role ("host", "guest", "watching", …) or own word. */
  socialRole?: string;
  /** Declared occasion ("meal", "dinner", "class", …) or own word. */
  socialOccasion?: string;
  /** How it came about ("i-reached-out", "ran into", …) or own word. */
  socialInitiation?: string;
  /** Declared duration band ("brief", "a few hours", …) or own word. */
  socialDuration?: string;
  /** A circle the writer named ("book-club"). Names nobody. */
  socialCircle?: string;
  socialCircles?: readonly string[];
  /** A small detail the writer noted ("quiet-table", "laughed"). */
  socialMarker?: string;
  socialMarkers?: readonly string[];
}

export type SocialMarkSource =
  | "field"
  | "tag"
  | "field-and-tag"
  | "explicit-off"
  | "private"
  | "none";

/** The writer-declared social marks read from one entry. */
export interface SocialMarks {
  /** True when a usable mark (or a bare social mark) was declared. */
  isMarked: boolean;
  source: SocialMarkSource;
  /** Canonical declared form, or null when none/custom. First wins. */
  form: SocialForm | null;
  /** Declared form word outside the table, kept as written. */
  customForm: string | null;
  extraForms: string[];
  role: SocialRole | null;
  customRole: string | null;
  extraRoles: string[];
  occasion: SocialOccasion | null;
  customOccasion: string | null;
  extraOccasions: string[];
  initiation: SocialInitiation | null;
  customInitiation: string | null;
  extraInitiations: string[];
  duration: SocialDuration | null;
  customDuration: string | null;
  extraDurations: string[];
  /** Circles named on the entry, deduplicated, in order marked. */
  circles: string[];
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
  source: SocialMarkSource,
  withheldPrivate: boolean,
): SocialMarks => ({
  isMarked: false,
  source,
  form: null,
  customForm: null,
  extraForms: [],
  role: null,
  customRole: null,
  extraRoles: [],
  occasion: null,
  customOccasion: null,
  extraOccasions: [],
  initiation: null,
  customInitiation: null,
  extraInitiations: [],
  duration: null,
  customDuration: null,
  extraDurations: [],
  circles: [],
  markers: [],
  invalidMarks: [],
  truncatedMarks: 0,
  withheldPrivate,
});

/** The declared value of one dimension: canonical word or custom word. */
export function socialDimensionValue(
  canonical: string | null,
  custom: string | null,
): string | null {
  return canonical ?? custom;
}

/**
 * A tag a UI can store for a social mark: bare `social`, or
 * `social:<circle>` when a usable circle is given. Null when a
 * circle was given but cannot be normalized into a tag word.
 */
export function socialTagFor(circle?: string): string | null {
  if (circle === undefined) return "social";
  const label = normalizeSocialLabel(circle);
  return label ? `social:${label}` : null;
}

function dimensionTagFor<T extends string>(
  prefix: string,
  raw: string,
  normalize: (value: unknown) => T | null,
): string | null {
  const canonical = normalize(raw);
  if (canonical) return `${prefix}:${canonical}`;
  const custom = normalizeSocialLabel(raw);
  return custom ? `${prefix}:${custom}` : null;
}

export function socialFormTagFor(form: string): string | null {
  return dimensionTagFor("social-form", form, normalizeSocialForm);
}
export function socialRoleTagFor(role: string): string | null {
  return dimensionTagFor("social-role", role, normalizeSocialRole);
}
export function socialOccasionTagFor(occasion: string): string | null {
  return dimensionTagFor("social-occasion", occasion, normalizeSocialOccasion);
}
export function socialInitiationTagFor(initiation: string): string | null {
  return dimensionTagFor(
    "social-initiation",
    initiation,
    normalizeSocialInitiation,
  );
}
export function socialDurationTagFor(duration: string): string | null {
  return dimensionTagFor("social-duration", duration, normalizeSocialDuration);
}
export function socialCircleTagFor(circle: string): string | null {
  const label = normalizeSocialLabel(circle);
  return label ? `social-circle:${label}` : null;
}
export function socialMarkerTagFor(marker: string): string | null {
  const label = normalizeSocialLabel(marker);
  return label ? `social-marker:${label}` : null;
}

/**
 * Read the writer-declared social marks from one entry.
 *
 * Fields and tags are both honored and merged (circles and markers
 * deduplicated in marked order). The first declared form / role /
 * occasion / initiation / duration wins; extras are reported, not
 * silently dropped. A private/locked entry returns empty marks
 * with `withheldPrivate` set — its fields and tags are not read at
 * all. An explicit `social: false` field turns social marks off
 * and overrides every other mark.
 */
export function extractSocialMarks(entry: SocialEntry): SocialMarks {
  if (isPrivateForAnalytics(entry)) return emptyMarks("private", true);
  if (entry.social === false) return emptyMarks("explicit-off", false);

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
    const label = normalizeSocialLabel(raw);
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

  const pushDimension = <T extends string>(
    raw: unknown,
    normalize: (value: unknown) => T | null,
    get: () => { canonical: T | null; custom: string | null },
    set: (canonical: T | null, custom: string | null) => void,
    extras: string[],
    markName: string,
  ): void => {
    const canonical = normalize(raw);
    const custom = canonical ? null : normalizeSocialLabel(raw);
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

  const pushForm = (raw: unknown): void =>
    pushDimension(
      raw,
      normalizeSocialForm,
      () => ({ canonical: marks.form, custom: marks.customForm }),
      (canonical, custom) => {
        marks.form = canonical;
        marks.customForm = custom;
      },
      marks.extraForms,
      "social-form",
    );
  const pushRole = (raw: unknown): void =>
    pushDimension(
      raw,
      normalizeSocialRole,
      () => ({ canonical: marks.role, custom: marks.customRole }),
      (canonical, custom) => {
        marks.role = canonical;
        marks.customRole = custom;
      },
      marks.extraRoles,
      "social-role",
    );
  const pushOccasion = (raw: unknown): void =>
    pushDimension(
      raw,
      normalizeSocialOccasion,
      () => ({ canonical: marks.occasion, custom: marks.customOccasion }),
      (canonical, custom) => {
        marks.occasion = canonical;
        marks.customOccasion = custom;
      },
      marks.extraOccasions,
      "social-occasion",
    );
  const pushInitiation = (raw: unknown): void =>
    pushDimension(
      raw,
      normalizeSocialInitiation,
      () => ({
        canonical: marks.initiation,
        custom: marks.customInitiation,
      }),
      (canonical, custom) => {
        marks.initiation = canonical;
        marks.customInitiation = custom;
      },
      marks.extraInitiations,
      "social-initiation",
    );
  const pushDuration = (raw: unknown): void =>
    pushDimension(
      raw,
      normalizeSocialDuration,
      () => ({ canonical: marks.duration, custom: marks.customDuration }),
      (canonical, custom) => {
        marks.duration = canonical;
        marks.customDuration = custom;
      },
      marks.extraDurations,
      "social-duration",
    );

  // Fields first, so a field declaration wins over a tag.
  if (entry.social === true) {
    sawField = true;
    bareMark = true;
  }
  if (entry.socialForm !== undefined) {
    sawField = true;
    pushForm(entry.socialForm);
  }
  if (entry.socialRole !== undefined) {
    sawField = true;
    pushRole(entry.socialRole);
  }
  if (entry.socialOccasion !== undefined) {
    sawField = true;
    pushOccasion(entry.socialOccasion);
  }
  if (entry.socialInitiation !== undefined) {
    sawField = true;
    pushInitiation(entry.socialInitiation);
  }
  if (entry.socialDuration !== undefined) {
    sawField = true;
    pushDuration(entry.socialDuration);
  }
  if (entry.socialCircle !== undefined) {
    sawField = true;
    pushLabel(marks.circles, entry.socialCircle, MAX_CIRCLES_PER_ENTRY, "social-circle");
  }
  for (const circle of entry.socialCircles ?? []) {
    sawField = true;
    pushLabel(marks.circles, circle, MAX_CIRCLES_PER_ENTRY, "social-circle");
  }
  if (entry.socialMarker !== undefined) {
    sawField = true;
    pushLabel(marks.markers, entry.socialMarker, MAX_MARKERS_PER_ENTRY, "social-marker");
  }
  for (const marker of entry.socialMarkers ?? []) {
    sawField = true;
    pushLabel(marks.markers, marker, MAX_MARKERS_PER_ENTRY, "social-marker");
  }

  // Then tags, in the order the writer applied them. `social:<word>`
  // names a circle; the dimension, circle, and marker spellings ride
  // their own `social-…:` prefixes.
  for (const rawTag of entry.tags ?? []) {
    if (typeof rawTag !== "string") continue;
    const tag = rawTag.trim().replace(/^#+/, "");
    const match =
      /^social(?:-(form|role|occasion|initiation|duration|circle|marker))?\s*(?:[:=]\s*(.*))?$/i.exec(
        tag,
      );
    if (!match) continue;
    sawTag = true;
    const kind = match[1]?.toLowerCase();
    const value = match[2];
    if (kind === undefined) {
      if (value !== undefined && value.trim() !== "") {
        pushLabel(marks.circles, value, MAX_CIRCLES_PER_ENTRY, "social-circle");
      } else {
        bareMark = true;
      }
    } else if (kind === "form") pushForm(value ?? "");
    else if (kind === "role") pushRole(value ?? "");
    else if (kind === "occasion") pushOccasion(value ?? "");
    else if (kind === "initiation") pushInitiation(value ?? "");
    else if (kind === "duration") pushDuration(value ?? "");
    else if (kind === "circle") {
      pushLabel(marks.circles, value ?? "", MAX_CIRCLES_PER_ENTRY, "social-circle");
    } else {
      pushLabel(marks.markers, value ?? "", MAX_MARKERS_PER_ENTRY, "social-marker");
    }
  }

  marks.isMarked =
    bareMark ||
    marks.form !== null ||
    marks.customForm !== null ||
    marks.role !== null ||
    marks.customRole !== null ||
    marks.occasion !== null ||
    marks.customOccasion !== null ||
    marks.initiation !== null ||
    marks.customInitiation !== null ||
    marks.duration !== null ||
    marks.customDuration !== null ||
    marks.circles.length > 0 ||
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

/** True when the writer declared a usable social mark on this entry. */
export function isSocialMarkedEntry(entry: SocialEntry): boolean {
  return extractSocialMarks(entry).isMarked;
}

// ---------------------------------------------------------------------------
// per-entry text profile (structure only, readable entries only)
// ---------------------------------------------------------------------------

export type SocialShape =
  | "empty"
  | "single-line"
  | "paragraphs"
  | "list"
  | "mixed";

export const SOCIAL_SHAPE_LABELS: Readonly<Record<SocialShape, string>> =
  Object.freeze({
    empty: "Empty",
    "single-line": "Single line",
    paragraphs: "Paragraphs",
    list: "List",
    mixed: "Mixed",
  });

/**
 * Structural shape of an entry's text. Counts only — no words are
 * kept, quoted, or interpreted, and this profile is only ever
 * built for entries the writer did not make private.
 */
export interface SocialTextProfile {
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
  shape: SocialShape;
  lengthBand: string;
}

export interface SocialLengthBand {
  id: string;
  label: string;
  minWords: number;
  maxWords: number | null;
}

export const SOCIAL_LENGTH_BANDS: readonly SocialLengthBand[] = Object.freeze([
  { id: "empty", label: "Empty", minWords: 0, maxWords: 0 },
  { id: "note", label: "Note (1–49 words)", minWords: 1, maxWords: 49 },
  { id: "short", label: "Short (50–199 words)", minWords: 50, maxWords: 199 },
  { id: "medium", label: "Medium (200–499 words)", minWords: 200, maxWords: 499 },
  { id: "long", label: "Long (500+ words)", minWords: 500, maxWords: null },
]);

function lengthBandFor(words: number): string {
  for (const band of SOCIAL_LENGTH_BANDS) {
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
export function profileSocialText(
  bodyText: string | undefined,
): SocialTextProfile {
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

  let shape: SocialShape;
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

/** One readable entry, profiled: its social marks and clock facts. */
export interface SocialEntryProfile {
  id: string;
  dateKey: string;
  monthKey: string;
  year: number;
  weekday: SocialWeekday;
  hour: number;
  hourBand: SocialHourBand;
  isMarked: boolean;
  source: SocialMarkSource;
  form: SocialForm | null;
  customForm: string | null;
  /** Declared form value (canonical or custom), or null. */
  formValue: string | null;
  role: SocialRole | null;
  customRole: string | null;
  roleValue: string | null;
  occasion: SocialOccasion | null;
  customOccasion: string | null;
  occasionValue: string | null;
  initiation: SocialInitiation | null;
  customInitiation: string | null;
  initiationValue: string | null;
  duration: SocialDuration | null;
  customDuration: string | null;
  durationValue: string | null;
  circles: string[];
  markers: string[];
  /** Writer mood words on the same entry (co-occurrence only). */
  moods: string[];
  energyLabel: string | null;
  energyRating: number | null;
  methodId: string | null;
  text: SocialTextProfile;
}

export interface SocialProfileOptions {
  timeZone?: string;
}

function methodIdOf(entry: SocialEntry): string | null {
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
 * still profile, with empty marks — the aggregate counts them
 * plainly.
 */
export function profileSocialEntry(
  entry: SocialEntry,
  options: SocialProfileOptions = {},
): SocialEntryProfile | null {
  if (!Number.isFinite(entry.createdAt) || Math.abs(entry.createdAt) > 8.64e15) {
    return null;
  }
  if (isPrivateForAnalytics(entry)) return null;
  let key: string;
  let hour: number;
  try {
    key = dateKey(entry.createdAt, options.timeZone);
    hour = socialLocalHour(entry.createdAt, options.timeZone);
  } catch {
    return null;
  }
  const marks = extractSocialMarks(entry);
  const moodEnergy = extractWriterMoodEnergy(entry);
  return {
    id: entry.id,
    dateKey: key,
    monthKey: key.slice(0, 7),
    year: Number(key.slice(0, 4)),
    weekday: socialWeekdayOf(key),
    hour,
    hourBand: socialHourBandForHour(hour),
    isMarked: marks.isMarked,
    source: marks.source,
    form: marks.form,
    customForm: marks.customForm,
    formValue: socialDimensionValue(marks.form, marks.customForm),
    role: marks.role,
    customRole: marks.customRole,
    roleValue: socialDimensionValue(marks.role, marks.customRole),
    occasion: marks.occasion,
    customOccasion: marks.customOccasion,
    occasionValue: socialDimensionValue(marks.occasion, marks.customOccasion),
    initiation: marks.initiation,
    customInitiation: marks.customInitiation,
    initiationValue: socialDimensionValue(
      marks.initiation,
      marks.customInitiation,
    ),
    duration: marks.duration,
    customDuration: marks.customDuration,
    durationValue: socialDimensionValue(marks.duration, marks.customDuration),
    circles: marks.circles,
    markers: marks.markers,
    moods: moodEnergy.moods,
    energyLabel: moodEnergy.energyLabel,
    energyRating: moodEnergy.energyRating,
    methodId: methodIdOf(entry),
    text: profileSocialText(entry.bodyText),
  };
}

/**
 * Readable entries naming one circle, in timestamp order. The label
 * is normalized the same way marks are, so "Book Club" finds
 * "book-club". Private entries never appear, even when they carry
 * the mark.
 */
export function filterSocialEntries(
  entries: readonly SocialEntry[],
  circle: string,
  options: SocialProfileOptions = {},
): SocialEntryProfile[] {
  const label = normalizeSocialLabel(circle);
  if (!label) return [];
  const profiles: SocialEntryProfile[] = [];
  const sorted = [...entries].sort(
    (a, b) =>
      (Number.isFinite(a.createdAt) ? a.createdAt : 0) -
        (Number.isFinite(b.createdAt) ? b.createdAt : 0) ||
      String(a.id).localeCompare(String(b.id)),
  );
  for (const entry of sorted) {
    const profile = profileSocialEntry(entry, options);
    if (profile && profile.circles.includes(label)) profiles.push(profile);
  }
  return profiles;
}

// ---------------------------------------------------------------------------
// authored prompts (an invitation to mark the shape, never a demand)
// ---------------------------------------------------------------------------

export interface SocialPrompt {
  id: string;
  text: string;
}

export const SOCIAL_PROMPTS: readonly SocialPrompt[] = Object.freeze([
  { id: "social-form", text: "Mark the shape of it: solo, one to one, a group, a crowd — in your own word if none fits." },
  { id: "social-role", text: "What part did you play today: host, guest, helper, watching from the edge?" },
  { id: "social-occasion", text: "Name the occasion plainly: a meal, an errand, a class, an ordinary hour." },
  { id: "social-how", text: "How did it come about: planned, a routine, bumping into someone, reaching out?" },
  { id: "social-circle", text: "Which circle does this belong to in your week? Name it in your own words." },
  { id: "social-small-detail", text: "Note one small detail of the company: a phrase, a seat, a sound in the room." },
  { id: "social-solo", text: "A solo stretch, told plainly: where, how long, what filled it." },
  { id: "social-duration", text: "Roughly how long did it last, in a band rather than minutes?" },
  { id: "social-return", text: "If this circle has been away from the page a while, what brings it back today?" },
  { id: "social-ordinary", text: "An ordinary stretch of company, in a few lines, just as it was." },
  { id: "social-edge", text: "Were you in the middle of it or at the edge? Mark which, without apology either way." },
  { id: "social-next-time", text: "One thing about the shape of today you would happily repeat, named concretely." },
]);

/**
 * The prompt for a calendar day, chosen deterministically from the
 * date key so every surface agrees. Null for a bad date key.
 */
export function socialPromptForDate(key: string): SocialPrompt | null {
  if (!isDateKey(key)) return null;
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return SOCIAL_PROMPTS[hash % SOCIAL_PROMPTS.length];
}

// ---------------------------------------------------------------------------
// descriptive aggregate over a range of entries
// ---------------------------------------------------------------------------

export interface SocialCountRow {
  label: string;
  entries: number;
}

/** How often one writer label appears, and over what span. */
export interface SocialLabelTrace {
  label: string;
  entries: number;
  days: number;
  firstDay: string;
  lastDay: string;
  /** Share of social-marked entries, 0–1, rounded to 4 places. */
  share: number;
}

/** One named circle, described across every entry naming it. */
export interface SocialCircleTrace extends SocialLabelTrace {
  displayLabel: string;
  words: number;
  medianWords: number | null;
  activeMonths: number;
  years: number[];
  weekdayCounts: number[];
  forms: SocialCountRow[];
  roles: SocialCountRow[];
  occasions: SocialCountRow[];
  initiations: SocialCountRow[];
  durations: SocialCountRow[];
  markers: SocialCountRow[];
  /** Other circles named on the same entries, most-shared first. */
  coCircles: SocialCountRow[];
  moods: SocialCountRow[];
  methods: SocialCountRow[];
  /** Namings after a quiet stretch at/over the return threshold. */
  returns: number;
  longestQuietDays: number | null;
}

export type SocialDimension =
  | "form"
  | "role"
  | "occasion"
  | "initiation"
  | "duration";

/** One declared dimension value (canonical or custom), described. */
export interface SocialDimensionTrace {
  dimension: SocialDimension;
  value: string;
  label: string;
  isCustom: boolean;
  entries: number;
  days: number;
  words: number;
  distinctCircles: number;
  /** Share of social-marked entries, 0–1. */
  share: number;
  firstDay: string | null;
  lastDay: string | null;
}

/** Two declared values sharing an entry (e.g. a form and an occasion). */
export interface SocialPair {
  first: string;
  second: string;
  entries: number;
}

/** A step between declared forms on consecutive form-marked entries. */
export interface SocialStep {
  from: string;
  to: string;
  steps: number;
  sameDaySteps: number;
  firstDay: string;
  lastDay: string;
}

export interface SocialRun {
  form: string;
  entries: number;
  firstDay: string;
  lastDay: string;
}

/**
 * Movement of the declared form through form-marked entries in
 * timestamp order. This describes the order of marks only; it is
 * not a diary of the writer's days and says nothing about the
 * stretches between entries.
 */
export interface SocialFormSequence {
  sequenceEntries: number;
  steps: number;
  stays: number;
  turns: number;
  sameDayTurns: number;
  distinctForms: number;
  turnsTaken: SocialStep[];
  turnsOmitted: number;
  longestRun: SocialRun | null;
  currentRun: SocialRun | null;
}

export interface SocialMonthUse {
  monthKey: string;
  markedEntries: number;
  days: number;
  words: number;
  distinctCircles: number;
  distinctForms: number;
  /** Circles first named in this month (in these entries). */
  newCircles: string[];
}

export interface SocialYearUse {
  year: number;
  markedEntries: number;
  days: number;
  words: number;
  distinctCircles: number;
  distinctForms: number;
  newCircles: string[];
}

/** One side of the recent-vs-prior window comparison. */
export interface SocialWindow {
  startDay: string;
  endDay: string;
  markedEntries: number;
  days: number;
  words: number;
  distinctCircles: number;
  distinctForms: number;
  newCircles: string[];
  topCircles: SocialCountRow[];
  topForms: SocialCountRow[];
}

export interface SocialReturn {
  circle: string;
  returnedOn: string;
  previousDay: string;
  quietDays: number;
}

export interface SocialDepth {
  disclaimer: string;
  label: string;
  today: string;
  totalEntries: number;
  validEntries: number;
  invalidEntries: number;
  /** Private/locked entries counted by existence only. */
  privateExcluded: number;
  readableEntries: number;
  /** Readable entries dated after today (excluded, and stated). */
  futureEntries: number;
  /** Readable, not future-dated entries the counts below cover. */
  analyzedEntries: number;
  markedEntries: number;
  unmarkedEntries: number;
  markedShare: number;
  writingDays: number;
  markedDays: number;
  firstDay: string | null;
  lastDay: string | null;
  firstMarkedDay: string | null;
  lastMarkedDay: string | null;
  markedSpanDays: number;
  totalWords: number;
  markedWords: number;
  medianMarkedWords: number | null;
  forms: SocialDimensionTrace[];
  roles: SocialDimensionTrace[];
  occasions: SocialDimensionTrace[];
  initiations: SocialDimensionTrace[];
  durations: SocialDimensionTrace[];
  /** Marked entries declaring each dimension, by dimension name. */
  dimensionCoverage: Array<{
    dimension: SocialDimension;
    entries: number;
    share: number;
  }>;
  circles: SocialCircleTrace[];
  circlesOmitted: number;
  distinctCircles: number;
  markers: SocialLabelTrace[];
  markersOmitted: number;
  /** Form × occasion pairings the writer declared together. */
  formOccasionPairs: SocialPair[];
  formOccasionPairsOmitted: number;
  formSequence: SocialFormSequence;
  months: SocialMonthUse[];
  monthsOmitted: number;
  years: SocialYearUse[];
  recentWindow: SocialWindow;
  priorWindow: SocialWindow;
  windowDays: number;
  returns: SocialReturn[];
  returnCount: number;
  returnAfterQuietDays: number;
  weekdays: Array<{
    weekday: SocialWeekday;
    label: string;
    markedEntries: number;
    words: number;
    share: number;
  }>;
  hourBands: Array<{
    band: SocialHourBand;
    label: string;
    markedEntries: number;
    words: number;
    share: number;
  }>;
  shapes: Array<{ shape: SocialShape; label: string; entries: number; share: number }>;
  lengthBands: Array<{ id: string; label: string; entries: number; share: number }>;
  moodCoTags: SocialLabelTrace[];
  energyLabels: SocialLabelTrace[];
  energyRatings: { entries: number; mean: number | null; median: number | null };
  methods: SocialLabelTrace[];
  invalidMarks: Array<{ mark: string; count: number }>;
  truncatedMarks: number;
  extraMarks: number;
  profiles: SocialEntryProfile[];
  profilesOmitted: number;
  observations: string[];
}

export interface SocialDepthOptions {
  today?: string;
  timeZone?: string;
  maxProfiles?: number;
  maxLabels?: number;
  returnAfterQuietDays?: number;
  windowDays?: number;
}

const round4 = (value: number): number => Math.round(value * 10_000) / 10_000;
const round2 = (value: number): number => Math.round(value * 100) / 100;
const shareOf = (part: number, whole: number): number =>
  whole > 0 ? round4(part / whole) : 0;
const plural = (n: number, one: string, many: string): string =>
  n === 1 ? one : many;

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

function topCounts(counts: Map<string, number>, cap: number): SocialCountRow[] {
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
  markedEntries: number,
): SocialLabelTrace[] {
  return [...map.entries()]
    .map(([label, accum]) => ({
      label,
      entries: accum.entries,
      days: accum.days.size,
      firstDay: accum.firstDay,
      lastDay: accum.lastDay,
      share: shareOf(accum.entries, markedEntries),
    }))
    .sort((a, b) => b.entries - a.entries || a.label.localeCompare(b.label));
}

const DIMENSION_LABELS: Record<SocialDimension, Record<string, string>> = {
  form: SOCIAL_FORM_LABELS,
  role: SOCIAL_ROLE_LABELS,
  occasion: SOCIAL_OCCASION_LABELS,
  initiation: SOCIAL_INITIATION_LABELS,
  duration: SOCIAL_DURATION_LABELS,
};

function dimensionValueOf(
  profile: SocialEntryProfile,
  dimension: SocialDimension,
): string | null {
  switch (dimension) {
    case "form":
      return profile.formValue;
    case "role":
      return profile.roleValue;
    case "occasion":
      return profile.occasionValue;
    case "initiation":
      return profile.initiationValue;
    case "duration":
      return profile.durationValue;
  }
}

function dimensionIsCustom(
  profile: SocialEntryProfile,
  dimension: SocialDimension,
): boolean {
  switch (dimension) {
    case "form":
      return profile.customForm !== null;
    case "role":
      return profile.customRole !== null;
    case "occasion":
      return profile.customOccasion !== null;
    case "initiation":
      return profile.customInitiation !== null;
    case "duration":
      return profile.customDuration !== null;
  }
}

function dimensionTraces(
  dimension: SocialDimension,
  marked: readonly SocialEntryProfile[],
  maxLabels: number,
): SocialDimensionTrace[] {
  interface Accum {
    entries: number;
    days: Set<string>;
    words: number;
    circles: Set<string>;
    isCustom: boolean;
    firstDay: string;
    lastDay: string;
  }
  const map = new Map<string, Accum>();
  for (const profile of marked) {
    const value = dimensionValueOf(profile, dimension);
    if (!value) continue;
    const existing = map.get(value);
    if (existing) {
      existing.entries++;
      existing.days.add(profile.dateKey);
      existing.words += profile.text.words;
      for (const circle of profile.circles) existing.circles.add(circle);
      if (profile.dateKey < existing.firstDay) existing.firstDay = profile.dateKey;
      if (profile.dateKey > existing.lastDay) existing.lastDay = profile.dateKey;
    } else {
      map.set(value, {
        entries: 1,
        days: new Set([profile.dateKey]),
        words: profile.text.words,
        circles: new Set(profile.circles),
        isCustom: dimensionIsCustom(profile, dimension),
        firstDay: profile.dateKey,
        lastDay: profile.dateKey,
      });
    }
  }
  return [...map.entries()]
    .map(([value, accum]) => ({
      dimension,
      value,
      label: accum.isCustom
        ? displaySocialLabel(value)
        : (DIMENSION_LABELS[dimension][value] ?? displaySocialLabel(value)),
      isCustom: accum.isCustom,
      entries: accum.entries,
      days: accum.days.size,
      words: accum.words,
      distinctCircles: accum.circles.size,
      share: shareOf(accum.entries, marked.length),
      firstDay: accum.firstDay,
      lastDay: accum.lastDay,
    }))
    .sort((a, b) => b.entries - a.entries || a.value.localeCompare(b.value))
    .slice(0, maxLabels);
}

/**
 * Descriptive social patterns over the writer's entries. Private
 * entries are counted by existence only — their marks and text are
 * unread, so they add nothing to the marked counts. Future-dated
 * and dateless entries are excluded and counted. Aggregates always
 * cover every marked entry, even when shown profiles, circles, or
 * months are truncated by their caps.
 */
export function socialDepth(
  entries: readonly SocialEntry[],
  options: SocialDepthOptions = {},
): SocialDepth {
  const today =
    options.today && isDateKey(options.today)
      ? options.today
      : todayKey(options.timeZone);
  const maxProfiles = clampCap(
    options.maxProfiles,
    SOCIAL_DEPTH_DEFAULT_MAX_PROFILES,
  );
  const maxLabels = clampCap(options.maxLabels, SOCIAL_DEPTH_DEFAULT_MAX_LABELS);
  const returnAfterQuietDays = Math.max(
    1,
    clampCap(
      options.returnAfterQuietDays,
      SOCIAL_DEPTH_DEFAULT_RETURN_QUIET_DAYS,
    ),
  );
  const windowDays = Math.max(
    1,
    clampCap(options.windowDays, SOCIAL_DEPTH_DEFAULT_WINDOW_DAYS),
  );

  let invalidEntries = 0;
  let privateExcluded = 0;
  let futureEntries = 0;
  const invalidMarkTotal = new Map<string, number>();
  let truncatedMarks = 0;
  let extraMarks = 0;
  const analyzed: SocialEntryProfile[] = [];

  for (const entry of entries) {
    if (!Number.isFinite(entry.createdAt) || Math.abs(entry.createdAt) > 8.64e15) {
      invalidEntries++;
      continue;
    }
    if (isPrivateForAnalytics(entry)) {
      privateExcluded++;
      continue;
    }
    const profile = profileSocialEntry(entry, { timeZone: options.timeZone });
    if (!profile) {
      invalidEntries++;
      continue;
    }
    if (profile.dateKey > today) {
      futureEntries++;
      continue;
    }
    const marks = extractSocialMarks(entry);
    for (const mark of marks.invalidMarks) {
      invalidMarkTotal.set(mark, (invalidMarkTotal.get(mark) ?? 0) + 1);
    }
    truncatedMarks += marks.truncatedMarks;
    extraMarks +=
      marks.extraForms.length +
      marks.extraRoles.length +
      marks.extraOccasions.length +
      marks.extraInitiations.length +
      marks.extraDurations.length;
    analyzed.push(profile);
  }
  analyzed.sort(
    (a, b) =>
      a.dateKey.localeCompare(b.dateKey) || a.id.localeCompare(b.id),
  );

  const marked = analyzed.filter((profile) => profile.isMarked);
  const markedEntries = marked.length;
  const firstDay = analyzed[0]?.dateKey ?? null;
  const lastDay = analyzed[analyzed.length - 1]?.dateKey ?? null;
  const firstMarkedDay = marked[0]?.dateKey ?? null;
  const lastMarkedDay = marked[marked.length - 1]?.dateKey ?? null;

  const dimensions: SocialDimension[] = [
    "form",
    "role",
    "occasion",
    "initiation",
    "duration",
  ];
  const tracesByDimension = new Map<SocialDimension, SocialDimensionTrace[]>(
    dimensions.map((dimension) => [
      dimension,
      dimensionTraces(dimension, marked, maxLabels),
    ]),
  );
  const dimensionCoverage = dimensions.map((dimension) => {
    const count = marked.filter(
      (profile) => dimensionValueOf(profile, dimension) !== null,
    ).length;
    return { dimension, entries: count, share: shareOf(count, markedEntries) };
  });

  // Circles: traces, returns, co-naming.
  const circleProfiles = new Map<string, SocialEntryProfile[]>();
  for (const profile of marked) {
    for (const circle of profile.circles) {
      const list = circleProfiles.get(circle);
      if (list) list.push(profile);
      else circleProfiles.set(circle, [profile]);
    }
  }
  const allReturns: SocialReturn[] = [];
  const allCircles: SocialCircleTrace[] = [...circleProfiles.entries()]
    .map(([label, profiles]) => {
      const days = [...new Set(profiles.map((p) => p.dateKey))].sort();
      let returns = 0;
      let longestQuietDays: number | null = null;
      for (let i = 1; i < days.length; i++) {
        const gap = daysBetween(days[i - 1], days[i]);
        longestQuietDays =
          longestQuietDays === null ? gap : Math.max(longestQuietDays, gap);
        if (gap >= returnAfterQuietDays) {
          returns++;
          allReturns.push({
            circle: label,
            returnedOn: days[i],
            previousDay: days[i - 1],
            quietDays: gap,
          });
        }
      }
      const countDimension = (dimension: SocialDimension): SocialCountRow[] => {
        const counts = new Map<string, number>();
        for (const profile of profiles) {
          const value = dimensionValueOf(profile, dimension);
          if (value) countInto(counts, [value]);
        }
        return topCounts(counts, maxLabels);
      };
      const markerCounts = new Map<string, number>();
      const coCounts = new Map<string, number>();
      const moodCounts = new Map<string, number>();
      const methodCounts = new Map<string, number>();
      for (const profile of profiles) {
        countInto(markerCounts, profile.markers);
        countInto(
          coCounts,
          profile.circles.filter((circle) => circle !== label),
        );
        countInto(moodCounts, profile.moods);
        if (profile.methodId) countInto(methodCounts, [profile.methodId]);
      }
      const weekdayCounts = [0, 0, 0, 0, 0, 0, 0];
      for (const profile of profiles) weekdayCounts[profile.weekday]++;
      return {
        label,
        displayLabel: displaySocialLabel(label),
        entries: profiles.length,
        days: days.length,
        firstDay: days[0],
        lastDay: days[days.length - 1],
        share: shareOf(profiles.length, markedEntries),
        words: profiles.reduce((sum, p) => sum + p.text.words, 0),
        medianWords: median(profiles.map((p) => p.text.words)),
        activeMonths: new Set(profiles.map((p) => p.monthKey)).size,
        years: [...new Set(profiles.map((p) => p.year))].sort((a, b) => a - b),
        weekdayCounts,
        forms: countDimension("form"),
        roles: countDimension("role"),
        occasions: countDimension("occasion"),
        initiations: countDimension("initiation"),
        durations: countDimension("duration"),
        markers: topCounts(markerCounts, maxLabels),
        coCircles: topCounts(coCounts, maxLabels),
        moods: topCounts(moodCounts, maxLabels),
        methods: topCounts(methodCounts, maxLabels),
        returns,
        longestQuietDays,
      };
    })
    .sort((a, b) => b.entries - a.entries || a.label.localeCompare(b.label));
  const circles = allCircles.slice(0, maxLabels);
  allReturns.sort(
    (a, b) =>
      b.returnedOn.localeCompare(a.returnedOn) ||
      a.circle.localeCompare(b.circle),
  );

  const markerMap = new Map<string, LabelAccum>();
  const moodMap = new Map<string, LabelAccum>();
  const energyMap = new Map<string, LabelAccum>();
  const methodMap = new Map<string, LabelAccum>();
  const energyRatings: number[] = [];
  for (const profile of marked) {
    for (const marker of profile.markers) {
      accumulateLabel(markerMap, marker, profile.dateKey);
    }
    for (const mood of profile.moods) {
      accumulateLabel(moodMap, mood, profile.dateKey);
    }
    if (profile.energyLabel) {
      accumulateLabel(energyMap, profile.energyLabel, profile.dateKey);
    }
    if (profile.energyRating !== null) energyRatings.push(profile.energyRating);
    if (profile.methodId) {
      accumulateLabel(methodMap, profile.methodId, profile.dateKey);
    }
  }
  const allMarkers = labelTraces(markerMap, markedEntries);

  // Form × occasion pairings declared together.
  const pairCounts = new Map<string, SocialPair>();
  for (const profile of marked) {
    if (!profile.formValue || !profile.occasionValue) continue;
    const key = `${profile.formValue}\u0000${profile.occasionValue}`;
    const existing = pairCounts.get(key);
    if (existing) existing.entries++;
    else {
      pairCounts.set(key, {
        first: profile.formValue,
        second: profile.occasionValue,
        entries: 1,
      });
    }
  }
  const allPairs = [...pairCounts.values()].sort(
    (a, b) =>
      b.entries - a.entries ||
      a.first.localeCompare(b.first) ||
      a.second.localeCompare(b.second),
  );

  // Declared-form sequence through form-marked entries.
  const formMarked = marked.filter((profile) => profile.formValue !== null);
  const stepMap = new Map<string, SocialStep>();
  let stays = 0;
  let turns = 0;
  let sameDayTurns = 0;
  for (let i = 1; i < formMarked.length; i++) {
    const from = formMarked[i - 1];
    const to = formMarked[i];
    if (from.formValue === to.formValue) {
      stays++;
      continue;
    }
    turns++;
    const sameDay = from.dateKey === to.dateKey;
    if (sameDay) sameDayTurns++;
    const key = `${from.formValue}\u0000${to.formValue}`;
    const existing = stepMap.get(key);
    if (existing) {
      existing.steps++;
      if (sameDay) existing.sameDaySteps++;
      existing.lastDay = to.dateKey;
    } else {
      stepMap.set(key, {
        from: from.formValue as string,
        to: to.formValue as string,
        steps: 1,
        sameDaySteps: sameDay ? 1 : 0,
        firstDay: to.dateKey,
        lastDay: to.dateKey,
      });
    }
  }
  const allSteps = [...stepMap.values()].sort(
    (a, b) =>
      b.steps - a.steps || a.from.localeCompare(b.from) || a.to.localeCompare(b.to),
  );
  let longestRun: SocialRun | null = null;
  let currentRun: SocialRun | null = null;
  for (const profile of formMarked) {
    if (currentRun && currentRun.form === profile.formValue) {
      currentRun.entries++;
      currentRun.lastDay = profile.dateKey;
    } else {
      currentRun = {
        form: profile.formValue as string,
        entries: 1,
        firstDay: profile.dateKey,
        lastDay: profile.dateKey,
      };
    }
    if (!longestRun || currentRun.entries > longestRun.entries) {
      longestRun = { ...currentRun };
    }
  }

  // Months and years, with circles first named there.
  const firstCircleDay = new Map<string, string>();
  for (const [label, profiles] of circleProfiles) {
    firstCircleDay.set(
      label,
      profiles.map((p) => p.dateKey).sort()[0],
    );
  }
  const monthMap = new Map<string, SocialEntryProfile[]>();
  const yearMap = new Map<number, SocialEntryProfile[]>();
  for (const profile of marked) {
    const monthList = monthMap.get(profile.monthKey);
    if (monthList) monthList.push(profile);
    else monthMap.set(profile.monthKey, [profile]);
    const yearList = yearMap.get(profile.year);
    if (yearList) yearList.push(profile);
    else yearMap.set(profile.year, [profile]);
  }
  const allMonths: SocialMonthUse[] = [...monthMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, profiles]) => ({
      monthKey,
      markedEntries: profiles.length,
      days: new Set(profiles.map((p) => p.dateKey)).size,
      words: profiles.reduce((sum, p) => sum + p.text.words, 0),
      distinctCircles: new Set(profiles.flatMap((p) => p.circles)).size,
      distinctForms: new Set(
        profiles.map((p) => p.formValue).filter(Boolean),
      ).size,
      newCircles: [...firstCircleDay.entries()]
        .filter(([, day]) => day.slice(0, 7) === monthKey)
        .map(([label]) => label)
        .sort(),
    }));
  const monthsOmitted = Math.max(0, allMonths.length - MAX_MONTH_ROWS);
  const months = monthsOmitted > 0 ? allMonths.slice(monthsOmitted) : allMonths;
  const years: SocialYearUse[] = [...yearMap.entries()]
    .sort(([a], [b]) => a - b)
    .map(([year, profiles]) => ({
      year,
      markedEntries: profiles.length,
      days: new Set(profiles.map((p) => p.dateKey)).size,
      words: profiles.reduce((sum, p) => sum + p.text.words, 0),
      distinctCircles: new Set(profiles.flatMap((p) => p.circles)).size,
      distinctForms: new Set(
        profiles.map((p) => p.formValue).filter(Boolean),
      ).size,
      newCircles: [...firstCircleDay.entries()]
        .filter(([, day]) => Number(day.slice(0, 4)) === year)
        .map(([label]) => label)
        .sort(),
    }));

  const windowOf = (startDay: string, endDay: string): SocialWindow => {
    const profiles = marked.filter(
      (p) => p.dateKey >= startDay && p.dateKey <= endDay,
    );
    const circleCounts = new Map<string, number>();
    const formCounts = new Map<string, number>();
    for (const profile of profiles) {
      countInto(circleCounts, profile.circles);
      if (profile.formValue) countInto(formCounts, [profile.formValue]);
    }
    return {
      startDay,
      endDay,
      markedEntries: profiles.length,
      days: new Set(profiles.map((p) => p.dateKey)).size,
      words: profiles.reduce((sum, p) => sum + p.text.words, 0),
      distinctCircles: circleCounts.size,
      distinctForms: formCounts.size,
      newCircles: [...firstCircleDay.entries()]
        .filter(([, day]) => day >= startDay && day <= endDay)
        .map(([label]) => label)
        .sort(),
      topCircles: topCounts(circleCounts, maxLabels),
      topForms: topCounts(formCounts, maxLabels),
    };
  };
  const recentWindow = windowOf(addDays(today, -(windowDays - 1)), today);
  const priorWindow = windowOf(
    addDays(today, -(2 * windowDays - 1)),
    addDays(today, -windowDays),
  );

  const weekdays = SOCIAL_WEEKDAY_LABELS.map((label, weekday) => {
    const profiles = marked.filter((p) => p.weekday === weekday);
    return {
      weekday: weekday as SocialWeekday,
      label,
      markedEntries: profiles.length,
      words: profiles.reduce((sum, p) => sum + p.text.words, 0),
      share: shareOf(profiles.length, markedEntries),
    };
  });
  const hourBands = SOCIAL_HOUR_BANDS.map((band) => {
    const profiles = marked.filter((p) => p.hourBand === band.id);
    return {
      band: band.id,
      label: band.label,
      markedEntries: profiles.length,
      words: profiles.reduce((sum, p) => sum + p.text.words, 0),
      share: shareOf(profiles.length, markedEntries),
    };
  });
  const shapeMap = new Map<SocialShape, number>();
  for (const profile of marked) {
    shapeMap.set(profile.text.shape, (shapeMap.get(profile.text.shape) ?? 0) + 1);
  }
  const shapes = [...shapeMap.entries()]
    .map(([shape, count]) => ({
      shape,
      label: SOCIAL_SHAPE_LABELS[shape],
      entries: count,
      share: shareOf(count, markedEntries),
    }))
    .sort((a, b) => b.entries - a.entries || a.shape.localeCompare(b.shape));
  const lengthBands = SOCIAL_LENGTH_BANDS.map((band) => {
    const count = marked.filter((p) => p.text.lengthBand === band.id).length;
    return {
      id: band.id,
      label: band.label,
      entries: count,
      share: shareOf(count, markedEntries),
    };
  });

  const profilesOmitted = Math.max(0, markedEntries - maxProfiles);
  const profiles =
    profilesOmitted > 0 ? marked.slice(profilesOmitted) : marked;

  const observations: string[] = [];
  if (markedEntries === 0) {
    observations.push(
      analyzed.length === 0
        ? "No readable entries in this range yet, so there are no social marks to count."
        : `None of the ${analyzed.length} readable ${plural(analyzed.length, "entry", "entries")} carries a social mark. Unmarked entries say nothing either way — marking is the writer's call.`,
    );
  } else {
    observations.push(
      `${markedEntries} of ${analyzed.length} readable ${plural(analyzed.length, "entry", "entries")} ` +
        `carry a social mark, across ${new Set(marked.map((p) => p.dateKey)).size} ` +
        `${plural(new Set(marked.map((p) => p.dateKey)).size, "day", "days")} ` +
        `from ${firstMarkedDay} to ${lastMarkedDay}. Days already written stay counted, whatever the quiet stretches between them.`,
    );
    const forms = tracesByDimension.get("form") ?? [];
    if (markedEntries >= SOCIAL_DEPTH_MIN_OBSERVATION_SAMPLE && forms.length > 0) {
      const listed = forms
        .slice(0, 3)
        .map((trace) => `${trace.label.toLowerCase()} on ${trace.entries}`)
        .join(", ");
      observations.push(
        `Declared forms, as marked: ${listed} of ${markedEntries} marked entries. ` +
          `Each form counts the same way here, solo included.`,
      );
    }
    if (allCircles.length > 0 && markedEntries >= 3) {
      const top = allCircles[0];
      observations.push(
        `${allCircles.length} distinct ${plural(allCircles.length, "circle is", "circles are")} named in your own words; ` +
          `the most-named is "${top.label}" on ${top.entries} ${plural(top.entries, "entry", "entries")} ` +
          `(${top.firstDay} to ${top.lastDay}).`,
      );
      if (allReturns.length > 0) {
        const example = allReturns[0];
        observations.push(
          `"${example.circle}" was named again on ${example.returnedOn} after ${example.quietDays} quiet days on the page. ` +
            `A return is just a name coming back.`,
        );
      }
    }
    const moodTraces = labelTraces(moodMap, markedEntries);
    const moodTagged = marked.filter((p) => p.moods.length > 0).length;
    if (moodTagged >= SOCIAL_DEPTH_MIN_OBSERVATION_SAMPLE && moodTraces.length > 0) {
      observations.push(
        `A mood word is tagged on ${moodTagged} of ${markedEntries} marked entries; ` +
          `"${moodTraces[0].label}" sits on ${moodTraces[0].entries} of those. ` +
          `That is tags sharing an entry, counted plainly — no link is claimed.`,
      );
    }
    if (
      recentWindow.markedEntries + priorWindow.markedEntries >=
      SOCIAL_DEPTH_MIN_OBSERVATION_SAMPLE
    ) {
      observations.push(
        `In the last ${windowDays} days, ${recentWindow.markedEntries} marked ${plural(recentWindow.markedEntries, "entry", "entries")} ` +
          `name ${recentWindow.distinctCircles} ${plural(recentWindow.distinctCircles, "circle", "circles")} and ` +
          `${recentWindow.distinctForms} ${plural(recentWindow.distinctForms, "form", "forms")}; ` +
          `in the ${windowDays} days before that, ${priorWindow.markedEntries} marked ` +
          `${plural(priorWindow.markedEntries, "entry", "entries")} named ${priorWindow.distinctCircles} ` +
          `${plural(priorWindow.distinctCircles, "circle", "circles")} and ${priorWindow.distinctForms} ` +
          `${plural(priorWindow.distinctForms, "form", "forms")}. Two windows set side by side, nothing more.`,
      );
    }
  }
  if (privateExcluded > 0) {
    observations.push(
      `${privateExcluded} private ${plural(privateExcluded, "entry was", "entries were")} counted by existence only; ` +
        `their marks and text were not read, so they add nothing to the counts above.`,
    );
  }
  if (profilesOmitted > 0) {
    observations.push(
      `Showing the most recent ${profiles.length} entry profiles; totals cover all ${markedEntries} marked entries.`,
    );
  }

  const labelParts: string[] = [
    markedEntries === 0
      ? "No writer-marked social entries in range."
      : `${markedEntries} writer-marked social ${plural(markedEntries, "entry", "entries")} ` +
        `on ${new Set(marked.map((p) => p.dateKey)).size} ${plural(new Set(marked.map((p) => p.dateKey)).size, "day", "days")}, ` +
        `${allCircles.length} named ${plural(allCircles.length, "circle", "circles")}.`,
  ];
  if (privateExcluded > 0) {
    labelParts.push(
      `${privateExcluded} private ${plural(privateExcluded, "entry", "entries")} excluded unread.`,
    );
  }
  if (futureEntries > 0) {
    labelParts.push(
      `${futureEntries} future-dated ${plural(futureEntries, "entry", "entries")} excluded.`,
    );
  }
  if (invalidEntries > 0) {
    labelParts.push(
      `${invalidEntries} ${plural(invalidEntries, "entry", "entries")} with an unusable date excluded.`,
    );
  }

  return {
    disclaimer: SOCIAL_DEPTH_DISCLAIMER,
    label: labelParts.join(" "),
    today,
    totalEntries: entries.length,
    validEntries: entries.length - invalidEntries,
    invalidEntries,
    privateExcluded,
    readableEntries: analyzed.length + futureEntries,
    futureEntries,
    analyzedEntries: analyzed.length,
    markedEntries,
    unmarkedEntries: analyzed.length - markedEntries,
    markedShare: shareOf(markedEntries, analyzed.length),
    writingDays: new Set(analyzed.map((p) => p.dateKey)).size,
    markedDays: new Set(marked.map((p) => p.dateKey)).size,
    firstDay,
    lastDay,
    firstMarkedDay,
    lastMarkedDay,
    markedSpanDays:
      firstMarkedDay && lastMarkedDay
        ? daysBetween(firstMarkedDay, lastMarkedDay) + 1
        : 0,
    totalWords: analyzed.reduce((sum, p) => sum + p.text.words, 0),
    markedWords: marked.reduce((sum, p) => sum + p.text.words, 0),
    medianMarkedWords: median(marked.map((p) => p.text.words)),
    forms: tracesByDimension.get("form") ?? [],
    roles: tracesByDimension.get("role") ?? [],
    occasions: tracesByDimension.get("occasion") ?? [],
    initiations: tracesByDimension.get("initiation") ?? [],
    durations: tracesByDimension.get("duration") ?? [],
    dimensionCoverage,
    circles,
    circlesOmitted: Math.max(0, allCircles.length - circles.length),
    distinctCircles: allCircles.length,
    markers: allMarkers.slice(0, maxLabels),
    markersOmitted: Math.max(0, allMarkers.length - maxLabels),
    formOccasionPairs: allPairs.slice(0, MAX_STEP_ROWS),
    formOccasionPairsOmitted: Math.max(0, allPairs.length - MAX_STEP_ROWS),
    formSequence: {
      sequenceEntries: formMarked.length,
      steps: Math.max(0, formMarked.length - 1),
      stays,
      turns,
      sameDayTurns,
      distinctForms: new Set(formMarked.map((p) => p.formValue)).size,
      turnsTaken: allSteps.slice(0, MAX_STEP_ROWS),
      turnsOmitted: Math.max(0, allSteps.length - MAX_STEP_ROWS),
      longestRun,
      currentRun,
    },
    months,
    monthsOmitted,
    years,
    recentWindow,
    priorWindow,
    windowDays,
    returns: allReturns.slice(0, MAX_RETURN_ROWS),
    returnCount: allReturns.length,
    returnAfterQuietDays,
    weekdays,
    hourBands,
    shapes,
    lengthBands,
    moodCoTags: labelTraces(moodMap, markedEntries).slice(0, maxLabels),
    energyLabels: labelTraces(energyMap, markedEntries).slice(0, maxLabels),
    energyRatings: {
      entries: energyRatings.length,
      mean: mean(energyRatings),
      median: median(energyRatings),
    },
    methods: labelTraces(methodMap, markedEntries).slice(0, maxLabels),
    invalidMarks: [...invalidMarkTotal.entries()]
      .map(([mark, count]) => ({ mark, count }))
      .sort((a, b) => b.count - a.count || a.mark.localeCompare(b.mark)),
    truncatedMarks,
    extraMarks,
    profiles,
    profilesOmitted,
    observations,
  };
}

// ---------------------------------------------------------------------------
// chart data + plain text
// ---------------------------------------------------------------------------

export interface SocialChart {
  points: Array<{
    month: string;
    x: number;
    markedEntries: number;
    days: number;
    distinctCircles: number;
    distinctForms: number;
  }>;
  forms: Array<{ label: string; entries: number }>;
  circles: Array<{ label: string; entries: number }>;
}

export function socialDepthChart(depth: SocialDepth): SocialChart {
  const { months } = depth;
  return {
    points: months.map((month, index) => ({
      month: month.monthKey,
      x: months.length <= 1 ? 0.5 : round4(index / (months.length - 1)),
      markedEntries: month.markedEntries,
      days: month.days,
      distinctCircles: month.distinctCircles,
      distinctForms: month.distinctForms,
    })),
    forms: depth.forms.map((trace) => ({
      label: trace.label,
      entries: trace.entries,
    })),
    circles: depth.circles.map((circle) => ({
      label: circle.label,
      entries: circle.entries,
    })),
  };
}

/**
 * Plain-text scaffold of the patterns for export or pasting into an
 * entry: disclaimer first, then the label, declared forms and
 * occasions, named circles, monthly counts, and observations. No
 * entry body text is included; the only writer words quoted back
 * are their own circle, marker, and mood tag labels.
 */
export function socialDepthText(depth: SocialDepth): string {
  const lines: string[] = [
    "Social entries — what you marked, counted plainly",
    "",
    depth.disclaimer,
    "",
    depth.label,
    "",
  ];
  if (depth.markedEntries === 0) {
    lines.push("No writer-marked social entries in this range yet.");
  } else {
    lines.push(
      `${depth.markedEntries} marked ${plural(depth.markedEntries, "entry", "entries")} ` +
        `on ${depth.markedDays} ${plural(depth.markedDays, "day", "days")}, ` +
        `${depth.markedWords} words.`,
    );
    const section = (
      title: string,
      traces: readonly SocialDimensionTrace[],
    ): void => {
      if (traces.length === 0) return;
      lines.push("", title);
      for (const trace of traces) {
        lines.push(
          `- ${trace.label}: ${trace.entries} ${plural(trace.entries, "entry", "entries")} ` +
            `on ${trace.days} ${plural(trace.days, "day", "days")}`,
        );
      }
    };
    section("Declared forms", depth.forms);
    section("Declared roles", depth.roles);
    section("Declared occasions", depth.occasions);
    section("How it came about", depth.initiations);
    section("Declared duration bands", depth.durations);
    if (depth.circles.length > 0) {
      lines.push("", "Named circles");
      for (const circle of depth.circles) {
        lines.push(
          `- ${circle.label}: ${circle.entries} ${plural(circle.entries, "entry", "entries")} ` +
            `(${circle.firstDay} to ${circle.lastDay})`,
        );
      }
    }
    if (depth.months.length > 0) {
      lines.push("", "By month");
      for (const month of depth.months) {
        lines.push(
          `- ${month.monthKey}: ${month.markedEntries} marked ` +
            `${plural(month.markedEntries, "entry", "entries")}, ` +
            `${month.distinctCircles} ${plural(month.distinctCircles, "circle", "circles")}, ` +
            `${month.distinctForms} ${plural(month.distinctForms, "form", "forms")}`,
        );
      }
    }
  }
  if (depth.observations.length > 0) {
    lines.push("", "Observations");
    for (const observation of depth.observations) {
      lines.push(`- ${observation}`);
    }
  }
  return lines.join("\n");
}
