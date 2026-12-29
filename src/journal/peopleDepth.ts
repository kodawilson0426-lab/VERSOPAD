/*
 * VersoPad people depth (wave 25, lane 4) — pure functions, no I/O.
 *
 * Descriptive patterns in the people journal entries say they are
 * about: the names the writer marked, how often each name comes
 * back, the relation / presence / contact / context the writer
 * declared beside it, groups and small markers noted on the same
 * entry, people named together, the primary name moving through
 * entry order, breadth across months and years, recent windows
 * beside the windows before them, and a name coming back after a
 * quiet stretch.
 *
 * Writer-declared only, by design:
 * - A person exists here only when the writer marked them: a
 *   `people` / `declaredPerson(s)` / `personName(s)` field, or a
 *   `person:` / `people:` / `person-name:` tag (plus the
 *   `person-relation:` / `person-presence:` / `person-contact:` /
 *   `person-context:` / `person-group:` / `person-marker:` tags
 *   and their fields). The `person:` spelling matches the one the
 *   memory, dream, and timeline depth modules already read, so a
 *   name the writer tagged for one of those counts here too — it
 *   is the same writer declaration, read from another side. Titles
 *   and body text are NEVER scanned for names: an entry telling a
 *   long story about someone, with no mark, is an unmarked entry
 *   here, whatever it describes. There is no name detection, no
 *   pronoun reading, and no guess about who an unnamed "she" or
 *   "my brother" in the text might be.
 * - No identity resolution, ever. A person is a writer's label
 *   ("sam", "aunt-r", "the-night-nurse"), kept in the writer's
 *   words after light normalization; two labels are the same
 *   person here only when they normalize to the same label. The
 *   module never merges labels it merely suspects match — "sam"
 *   and "sam-rivera" stay two labels until the writer uses one
 *   spelling — and it reads no contact details: extra fields a
 *   caller passes (email, phone, address, …) are ignored, not
 *   copied into any result. Nothing about a person is inferred
 *   from their label: no gender, no age, no relation, nothing.
 * - Relation, presence, contact, and context are the writer's
 *   declared words for the entry. A small alias table folds
 *   obvious spellings ("coworker" reads as the colleague
 *   relation, "texting" as the message contact); a word outside
 *   the table is kept as a custom value, counted as written,
 *   never guessed at and never dropped. A declared dimension
 *   describes the entry it sits on; when an entry names several
 *   people, the dimension counts beside each of them as an entry
 *   declaration, not as a fact the module assigns to a person.
 * - Nothing here judges a person or a relationship. There is no
 *   score, no ranking of people, no closeness measure, and no
 *   claim about what any person does to the writer or their mood.
 *   Mood words, energy marks, and methods counted beside a name
 *   are writer tags on those entries — co-occurrence counts with
 *   sample sizes, never a cause. The primary-name sequence
 *   describes the order of marks, not meetings: the module does
 *   not know, and does not claim, who the writer saw, called, or
 *   heard from between entries. A name absent from recent entries
 *   is absent from the marks, nothing more.
 * - No schedule and nothing to keep up: named days add up and stay
 *   counted, a quiet stretch subtracts nothing, and naming a
 *   person again after a long gap is counted as a return. "First
 *   named" means first named in these entries, never first met,
 *   and a return is a name coming back to the page, not a claim
 *   about contact in between.
 * - Private means private, as in the other depth modules: a
 *   private or locked entry contributes an existence count only.
 *   Its people marks, tags, and text are never read, and every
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

export const PEOPLE_DEPTH_DISCLAIMER =
  "These patterns only arrange the people marks you declared yourself — " +
  "names, relations, presence, contact, and markers on your entries. They " +
  "do not read your entries for names, identify anyone, or say what any " +
  "person or relationship is like.";

/** Default safety cap on shown per-entry profiles; most recent kept. */
export const PEOPLE_DEPTH_DEFAULT_MAX_PROFILES = 200;
/** Default safety cap on shown person traces; most-named kept. */
export const PEOPLE_DEPTH_DEFAULT_MAX_PEOPLE = 48;
/** Default safety cap on shown labels (groups, markers, …). */
export const PEOPLE_DEPTH_DEFAULT_MAX_LABELS = 24;
/** Quiet days before naming a person again counts as a return. */
export const PEOPLE_DEPTH_DEFAULT_RETURN_QUIET_DAYS = 30;
/** Length of the recent window compared with the window before it. */
export const PEOPLE_DEPTH_DEFAULT_WINDOW_DAYS = 30;
/** Named entries a pattern needs before an observation describes it. */
export const PEOPLE_DEPTH_MIN_OBSERVATION_SAMPLE = 5;

/** People named on a single entry at most; extras are counted. */
const MAX_PEOPLE_PER_ENTRY = 12;
const MAX_GROUPS_PER_ENTRY = 8;
const MAX_MARKERS_PER_ENTRY = 12;
/** Longest writer label kept (names can be short phrases). */
const MAX_PERSON_LABEL_LENGTH = 60;
/** Safety caps on shown month / step / return rows. */
const MAX_MONTH_ROWS = 240;
const MAX_STEP_ROWS = 48;
const MAX_RETURN_ROWS = 24;

// ---------------------------------------------------------------------------
// writer labels
// ---------------------------------------------------------------------------

/**
 * Normalize a writer's person label: lowercase, spaces and
 * underscores become hyphens, a leading `#` or `@` is dropped,
 * other punctuation is dropped. Returns null for empty, over-long,
 * or punctuation-only input. The words themselves are never
 * judged, merged, or reworded — "sam" and "sam-rivera" stay two
 * labels until the writer uses one spelling, and a label like
 * "aunt-r" stays exactly the writer's shorthand.
 */
export function normalizePersonLabel(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const label = raw
    .trim()
    .replace(/^[#@]+/, "")
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{N}-]/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (!label || label.length > MAX_PERSON_LABEL_LENGTH) return null;
  return label;
}

/**
 * A display form of a normalized label ("aunt-r" reads as
 * "Aunt r"). Display only: the normalized label is the identity,
 * and this form is never parsed back or treated as a fuller name
 * than the writer gave.
 */
export function displayPersonLabel(label: string): string {
  const normalized = normalizePersonLabel(label);
  if (!normalized) return "";
  const words = normalized.split("-").join(" ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// ---------------------------------------------------------------------------
// declared vocabularies: relation, presence, contact, context
// ---------------------------------------------------------------------------

/** How the writer declared the relation, in canonical words. */
export type PeopleRelation =
  | "family"
  | "friend"
  | "partner"
  | "colleague"
  | "neighbor"
  | "mentor"
  | "acquaintance"
  | "community";

export const PEOPLE_RELATIONS: readonly PeopleRelation[] = Object.freeze([
  "family",
  "friend",
  "partner",
  "colleague",
  "neighbor",
  "mentor",
  "acquaintance",
  "community",
]);

export const PEOPLE_RELATION_LABELS: Readonly<Record<PeopleRelation, string>> =
  Object.freeze({
    family: "Family",
    friend: "Friend",
    partner: "Partner",
    colleague: "Colleague",
    neighbor: "Neighbor",
    mentor: "Mentor",
    acquaintance: "Acquaintance",
    community: "Community",
  });

const PEOPLE_RELATION_ALIASES: Readonly<Record<string, PeopleRelation>> =
  Object.freeze({
    family: "family",
    relative: "family",
    kin: "family",
    friend: "friend",
    friendship: "friend",
    partner: "partner",
    spouse: "partner",
    husband: "partner",
    wife: "partner",
    colleague: "colleague",
    coworker: "colleague",
    "co-worker": "colleague",
    workmate: "colleague",
    neighbor: "neighbor",
    neighbour: "neighbor",
    mentor: "mentor",
    teacher: "mentor",
    coach: "mentor",
    acquaintance: "acquaintance",
    community: "community",
    group: "community",
    club: "community",
    team: "community",
  });

/** Fold a writer relation word to its canonical relation, or null. */
export function normalizePeopleRelation(raw: unknown): PeopleRelation | null {
  const label = normalizePersonLabel(raw);
  return label ? (PEOPLE_RELATION_ALIASES[label] ?? null) : null;
}

/**
 * How the writer declared the person figures in the entry: there
 * in the room, in touch from elsewhere, remembered, mentioned in
 * passing, or imagined. A declaration about the entry, never a
 * reading of the text.
 */
export type PeoplePresence =
  | "present"
  | "remote"
  | "remembered"
  | "mentioned"
  | "imagined";

export const PEOPLE_PRESENCES: readonly PeoplePresence[] = Object.freeze([
  "present",
  "remote",
  "remembered",
  "mentioned",
  "imagined",
]);

export const PEOPLE_PRESENCE_LABELS: Readonly<Record<PeoplePresence, string>> =
  Object.freeze({
    present: "Present",
    remote: "In touch from elsewhere",
    remembered: "Remembered",
    mentioned: "Mentioned",
    imagined: "Imagined",
  });

const PEOPLE_PRESENCE_ALIASES: Readonly<Record<string, PeoplePresence>> =
  Object.freeze({
    present: "present",
    "with-me": "present",
    here: "present",
    together: "present",
    remote: "remote",
    "from-elsewhere": "remote",
    "in-touch": "remote",
    distant: "remote",
    remembered: "remembered",
    memory: "remembered",
    "thinking-of": "remembered",
    mentioned: "mentioned",
    "in-passing": "mentioned",
    "came-up": "mentioned",
    imagined: "imagined",
    hypothetical: "imagined",
    "someday-person": "imagined",
  });

/** Fold a writer presence word to its canonical presence, or null. */
export function normalizePeoplePresence(raw: unknown): PeoplePresence | null {
  const label = normalizePersonLabel(raw);
  return label ? (PEOPLE_PRESENCE_ALIASES[label] ?? null) : null;
}

/** The contact the writer declared on the entry, if any. */
export type PeopleContact =
  | "in-person"
  | "call"
  | "message"
  | "letter"
  | "online";

export const PEOPLE_CONTACTS: readonly PeopleContact[] = Object.freeze([
  "in-person",
  "call",
  "message",
  "letter",
  "online",
]);

export const PEOPLE_CONTACT_LABELS: Readonly<Record<PeopleContact, string>> =
  Object.freeze({
    "in-person": "In person",
    call: "Call",
    message: "Message",
    letter: "Letter",
    online: "Online",
  });

const PEOPLE_CONTACT_ALIASES: Readonly<Record<string, PeopleContact>> =
  Object.freeze({
    "in-person": "in-person",
    "face-to-face": "in-person",
    visit: "in-person",
    visited: "in-person",
    call: "call",
    called: "call",
    phone: "call",
    "video-call": "call",
    message: "message",
    messaged: "message",
    text: "message",
    texted: "message",
    texting: "message",
    letter: "letter",
    wrote: "letter",
    card: "letter",
    online: "online",
    chat: "online",
    forum: "online",
  });

/** Fold a writer contact word to its canonical contact, or null. */
export function normalizePeopleContact(raw: unknown): PeopleContact | null {
  const label = normalizePersonLabel(raw);
  return label ? (PEOPLE_CONTACT_ALIASES[label] ?? null) : null;
}

/** The setting the writer declared around the entry's people. */
export type PeopleContext =
  | "home"
  | "work"
  | "school"
  | "neighborhood"
  | "gathering"
  | "online"
  | "travel";

export const PEOPLE_CONTEXTS: readonly PeopleContext[] = Object.freeze([
  "home",
  "work",
  "school",
  "neighborhood",
  "gathering",
  "online",
  "travel",
]);

export const PEOPLE_CONTEXT_LABELS: Readonly<Record<PeopleContext, string>> =
  Object.freeze({
    home: "Home",
    work: "Work",
    school: "School",
    neighborhood: "Neighborhood",
    gathering: "Gathering",
    online: "Online",
    travel: "Travel",
  });

const PEOPLE_CONTEXT_ALIASES: Readonly<Record<string, PeopleContext>> =
  Object.freeze({
    home: "home",
    house: "home",
    work: "work",
    office: "work",
    workplace: "work",
    school: "school",
    class: "school",
    campus: "school",
    neighborhood: "neighborhood",
    neighbourhood: "neighborhood",
    street: "neighborhood",
    gathering: "gathering",
    party: "gathering",
    event: "gathering",
    meetup: "gathering",
    online: "online",
    internet: "online",
    travel: "travel",
    trip: "travel",
    away: "travel",
    visiting: "travel",
  });

/** Fold a writer context word to its canonical context, or null. */
export function normalizePeopleContext(raw: unknown): PeopleContext | null {
  const label = normalizePersonLabel(raw);
  return label ? (PEOPLE_CONTEXT_ALIASES[label] ?? null) : null;
}

// ---------------------------------------------------------------------------
// local hour bands + weekdays (when entries were actually written)
// ---------------------------------------------------------------------------

export type PeopleHourBand =
  | "overnight"
  | "early-morning"
  | "morning"
  | "midday"
  | "afternoon"
  | "evening"
  | "late-evening";

export const PEOPLE_HOUR_BANDS: ReadonlyArray<{
  id: PeopleHourBand;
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
export function peopleHourBandForHour(hour: number): PeopleHourBand {
  const h = Number.isFinite(hour) ? ((Math.trunc(hour) % 24) + 24) % 24 : 0;
  for (const band of PEOPLE_HOUR_BANDS) {
    if (h >= band.fromHour && h <= band.toHour) return band.id;
  }
  return "overnight";
}

/** Local hour (0–23) of a timestamp in `timeZone`. */
export function peopleLocalHour(timestamp: number, timeZone?: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(timestamp));
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  return Number.isFinite(hour) ? hour % 24 : 0;
}

export type PeopleWeekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const PEOPLE_WEEKDAY_LABELS: readonly string[] = Object.freeze([
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
]);

/** Weekday (0=Sunday) of a YYYY-MM-DD date key. */
export function peopleWeekdayOf(key: string): PeopleWeekday {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() as PeopleWeekday;
}

// ---------------------------------------------------------------------------
// input contract: writer-declared people marks
// ---------------------------------------------------------------------------

/**
 * An entry as people depth reads it. Every people field is
 * optional and writer-applied; the same marks can arrive as
 * namespaced tags instead (see extractPeopleMarks). Titles and
 * body text are never scanned for names. There are deliberately
 * no contact-detail fields in this contract: a person is a label
 * the writer chose, and nothing here identifies anyone beyond it.
 */
export interface PeopleEntry extends JournalDepth2Entry {
  /** True marks a people entry with no name; a string (or list)
   *  names the person/people; false turns people marks off. */
  people?: boolean | string | readonly string[];
  /** The writer's name(s) for who this entry is about. */
  declaredPerson?: string | readonly string[];
  declaredPeople?: readonly string[];
  personName?: string;
  personNames?: readonly string[];
  /** Declared relation ("friend", "coworker", …) or own word. */
  peopleRelation?: string;
  /** Declared presence ("present", "remembered", …) or own word. */
  peoplePresence?: string;
  /** Declared contact ("call", "texting", …) or own word. */
  peopleContact?: string;
  /** Declared context ("home", "gathering", …) or own word. */
  peopleContext?: string;
  /** A circle the writer named ("book-club"). Enriches; names nobody. */
  peopleGroup?: string;
  peopleGroups?: readonly string[];
  /** A small detail the writer noted ("brought-soup", "birthday"). */
  peopleMarker?: string;
  peopleMarkers?: readonly string[];
}

export type PeopleMarkSource =
  | "field"
  | "tag"
  | "field-and-tag"
  | "explicit-off"
  | "private"
  | "none";

/** The writer-declared people marks read from one entry. */
export interface PeopleMarks {
  /** True when a usable mark (or a bare people mark) was declared. */
  isMarked: boolean;
  source: PeopleMarkSource;
  /** Named people, deduplicated, in the order marked. First is primary. */
  people: string[];
  /** The first named person, or null when none was named. */
  primaryPerson: string | null;
  /** Canonical declared relation, or null when none/custom. First wins. */
  relation: PeopleRelation | null;
  /** Declared relation word outside the table, kept as written. */
  customRelation: string | null;
  extraRelations: string[];
  presence: PeoplePresence | null;
  customPresence: string | null;
  extraPresences: string[];
  contact: PeopleContact | null;
  customContact: string | null;
  extraContacts: string[];
  context: PeopleContext | null;
  customContext: string | null;
  extraContexts: string[];
  /** Circles named on the entry, deduplicated, in order marked. */
  groups: string[];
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
  source: PeopleMarkSource,
  withheldPrivate: boolean,
): PeopleMarks => ({
  isMarked: false,
  source,
  people: [],
  primaryPerson: null,
  relation: null,
  customRelation: null,
  extraRelations: [],
  presence: null,
  customPresence: null,
  extraPresences: [],
  contact: null,
  customContact: null,
  extraContacts: [],
  context: null,
  customContext: null,
  extraContexts: [],
  groups: [],
  markers: [],
  invalidMarks: [],
  truncatedMarks: 0,
  withheldPrivate,
});

/**
 * A tag a UI can store for a named person (or a bare people mark).
 * The canonical namespace is `person:` — the spelling the memory,
 * dream, and timeline depth modules already read — while the
 * extractor also accepts the `people:` / `person-name:` spellings
 * writers may already use.
 */
export function personTagFor(name?: string): string | null {
  if (name === undefined) return "people";
  const label = normalizePersonLabel(name);
  return label ? `person:${label}` : null;
}

export function peopleRelationTagFor(relation: string): string | null {
  const canonical = normalizePeopleRelation(relation);
  if (canonical) return `person-relation:${canonical}`;
  const custom = normalizePersonLabel(relation);
  return custom ? `person-relation:${custom}` : null;
}

export function peoplePresenceTagFor(presence: string): string | null {
  const canonical = normalizePeoplePresence(presence);
  if (canonical) return `person-presence:${canonical}`;
  const custom = normalizePersonLabel(presence);
  return custom ? `person-presence:${custom}` : null;
}

export function peopleContactTagFor(contact: string): string | null {
  const canonical = normalizePeopleContact(contact);
  if (canonical) return `person-contact:${canonical}`;
  const custom = normalizePersonLabel(contact);
  return custom ? `person-contact:${custom}` : null;
}

export function peopleContextTagFor(context: string): string | null {
  const canonical = normalizePeopleContext(context);
  if (canonical) return `person-context:${canonical}`;
  const custom = normalizePersonLabel(context);
  return custom ? `person-context:${custom}` : null;
}

export function peopleGroupTagFor(group: string): string | null {
  const label = normalizePersonLabel(group);
  return label ? `person-group:${label}` : null;
}

export function peopleMarkerTagFor(marker: string): string | null {
  const label = normalizePersonLabel(marker);
  return label ? `person-marker:${label}` : null;
}

/**
 * Read the writer-declared people marks from one entry.
 *
 * Fields and tags are both honored and merged (names, groups, and
 * markers deduplicated in marked order). The first declared
 * relation / presence / contact / context wins; extras are
 * reported, not silently dropped. A private/locked entry returns
 * empty marks with `withheldPrivate` set — its fields and tags are
 * not read at all. An explicit `people: false` field turns people
 * marks off and overrides every other mark. Contact details and
 * any other extra fields are never consulted, and labels are
 * never merged on suspicion.
 */
export function extractPeopleMarks(entry: PeopleEntry): PeopleMarks {
  if (isPrivateForAnalytics(entry)) return emptyMarks("private", true);
  if (entry.people === false) return emptyMarks("explicit-off", false);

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
    const label = normalizePersonLabel(raw);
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

  const pushPeople = (raw: string | readonly string[]): void => {
    if (typeof raw === "string") {
      pushLabel(marks.people, raw, MAX_PEOPLE_PER_ENTRY, "person");
    } else {
      for (const name of raw) {
        pushLabel(marks.people, name, MAX_PEOPLE_PER_ENTRY, "person");
      }
    }
  };

  // One declared dimension (relation/presence/contact/context):
  // the first usable word wins, canonical or custom; later words
  // are reported as extras in the form the writer used.
  const pushDimension = <T extends string>(
    raw: unknown,
    normalize: (value: unknown) => T | null,
    get: () => { canonical: T | null; custom: string | null },
    set: (canonical: T | null, custom: string | null) => void,
    extras: string[],
    markName: string,
  ): void => {
    const canonical = normalize(raw);
    const custom = canonical ? null : normalizePersonLabel(raw);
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
      normalizePeopleRelation,
      () => ({ canonical: marks.relation, custom: marks.customRelation }),
      (canonical, custom) => {
        marks.relation = canonical;
        marks.customRelation = custom;
      },
      marks.extraRelations,
      "person-relation",
    );
  const pushPresence = (raw: unknown): void =>
    pushDimension(
      raw,
      normalizePeoplePresence,
      () => ({ canonical: marks.presence, custom: marks.customPresence }),
      (canonical, custom) => {
        marks.presence = canonical;
        marks.customPresence = custom;
      },
      marks.extraPresences,
      "person-presence",
    );
  const pushContact = (raw: unknown): void =>
    pushDimension(
      raw,
      normalizePeopleContact,
      () => ({ canonical: marks.contact, custom: marks.customContact }),
      (canonical, custom) => {
        marks.contact = canonical;
        marks.customContact = custom;
      },
      marks.extraContacts,
      "person-contact",
    );
  const pushContext = (raw: unknown): void =>
    pushDimension(
      raw,
      normalizePeopleContext,
      () => ({ canonical: marks.context, custom: marks.customContext }),
      (canonical, custom) => {
        marks.context = canonical;
        marks.customContext = custom;
      },
      marks.extraContexts,
      "person-context",
    );

  // Fields first, so a field declaration wins over a tag.
  if (entry.people === true) {
    sawField = true;
    bareMark = true;
  } else if (entry.people !== undefined) {
    sawField = true;
    pushPeople(entry.people);
  }
  if (entry.declaredPerson !== undefined) {
    sawField = true;
    pushPeople(entry.declaredPerson);
  }
  for (const name of entry.declaredPeople ?? []) {
    sawField = true;
    pushLabel(marks.people, name, MAX_PEOPLE_PER_ENTRY, "person");
  }
  if (entry.personName !== undefined) {
    sawField = true;
    pushLabel(marks.people, entry.personName, MAX_PEOPLE_PER_ENTRY, "person");
  }
  for (const name of entry.personNames ?? []) {
    sawField = true;
    pushLabel(marks.people, name, MAX_PEOPLE_PER_ENTRY, "person");
  }
  if (entry.peopleRelation !== undefined) {
    sawField = true;
    pushRelation(entry.peopleRelation);
  }
  if (entry.peoplePresence !== undefined) {
    sawField = true;
    pushPresence(entry.peoplePresence);
  }
  if (entry.peopleContact !== undefined) {
    sawField = true;
    pushContact(entry.peopleContact);
  }
  if (entry.peopleContext !== undefined) {
    sawField = true;
    pushContext(entry.peopleContext);
  }
  if (entry.peopleGroup !== undefined) {
    sawField = true;
    pushLabel(marks.groups, entry.peopleGroup, MAX_GROUPS_PER_ENTRY, "person-group");
  }
  for (const group of entry.peopleGroups ?? []) {
    sawField = true;
    pushLabel(marks.groups, group, MAX_GROUPS_PER_ENTRY, "person-group");
  }
  if (entry.peopleMarker !== undefined) {
    sawField = true;
    pushLabel(
      marks.markers,
      entry.peopleMarker,
      MAX_MARKERS_PER_ENTRY,
      "person-marker",
    );
  }
  for (const marker of entry.peopleMarkers ?? []) {
    sawField = true;
    pushLabel(marks.markers, marker, MAX_MARKERS_PER_ENTRY, "person-marker");
  }

  // Then tags, in the order the writer applied them. Both the
  // `person-` and `people-` prefixes are honored for dimensions,
  // groups, and markers; the name itself rides `person:` /
  // `people:` / `person-name:` / `people-name:`.
  for (const rawTag of entry.tags ?? []) {
    if (typeof rawTag !== "string") continue;
    const tag = rawTag.trim().replace(/^[#@]+/, "");
    const match =
      /^(?:person|people)(?:-(name|relation|presence|contact|context|group|marker))?\s*(?:[:=]\s*(.*))?$/i.exec(
        tag,
      );
    if (!match) continue;
    sawTag = true;
    const kind = match[1]?.toLowerCase();
    const value = match[2];
    if (kind === undefined) {
      // Bare `person` / `people`, or `person:<name>`.
      if (value !== undefined && value.trim() !== "") {
        pushLabel(marks.people, value, MAX_PEOPLE_PER_ENTRY, "person");
      } else {
        bareMark = true;
      }
    } else if (kind === "name") {
      pushLabel(marks.people, value ?? "", MAX_PEOPLE_PER_ENTRY, "person");
    } else if (kind === "relation") pushRelation(value ?? "");
    else if (kind === "presence") pushPresence(value ?? "");
    else if (kind === "contact") pushContact(value ?? "");
    else if (kind === "context") pushContext(value ?? "");
    else if (kind === "group") {
      pushLabel(marks.groups, value ?? "", MAX_GROUPS_PER_ENTRY, "person-group");
    } else {
      pushLabel(marks.markers, value ?? "", MAX_MARKERS_PER_ENTRY, "person-marker");
    }
  }

  marks.primaryPerson = marks.people[0] ?? null;
  marks.isMarked =
    bareMark ||
    marks.people.length > 0 ||
    marks.relation !== null ||
    marks.customRelation !== null ||
    marks.presence !== null ||
    marks.customPresence !== null ||
    marks.contact !== null ||
    marks.customContact !== null ||
    marks.context !== null ||
    marks.customContext !== null ||
    marks.groups.length > 0 ||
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

/** True when the writer declared a usable people mark on this entry. */
export function isPeopleMarkedEntry(entry: PeopleEntry): boolean {
  return extractPeopleMarks(entry).isMarked;
}

// ---------------------------------------------------------------------------
// per-entry text profile (structure only, readable entries only)
// ---------------------------------------------------------------------------

export type PeopleShape =
  | "empty"
  | "single-line"
  | "paragraphs"
  | "list"
  | "mixed";

export const PEOPLE_SHAPE_LABELS: Readonly<Record<PeopleShape, string>> =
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
export interface PeopleTextProfile {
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
  shape: PeopleShape;
  lengthBand: string;
}

export interface PeopleLengthBand {
  id: string;
  label: string;
  minWords: number;
  maxWords: number | null;
}

export const PEOPLE_LENGTH_BANDS: readonly PeopleLengthBand[] = Object.freeze([
  { id: "empty", label: "Empty", minWords: 0, maxWords: 0 },
  { id: "note", label: "Note (1–49 words)", minWords: 1, maxWords: 49 },
  { id: "short", label: "Short (50–199 words)", minWords: 50, maxWords: 199 },
  { id: "medium", label: "Medium (200–499 words)", minWords: 200, maxWords: 499 },
  { id: "long", label: "Long (500+ words)", minWords: 500, maxWords: null },
]);

function lengthBandFor(words: number): string {
  for (const band of PEOPLE_LENGTH_BANDS) {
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
export function profilePeopleText(
  bodyText: string | undefined,
): PeopleTextProfile {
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

  let shape: PeopleShape;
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

/** One readable entry, profiled: its people marks and clock facts. */
export interface PeopleEntryProfile {
  id: string;
  dateKey: string;
  /** YYYY-MM of the entry's local day. */
  monthKey: string;
  year: number;
  weekday: PeopleWeekday;
  /** Local hour the entry was written, 0–23. */
  hour: number;
  hourBand: PeopleHourBand;
  isMarked: boolean;
  source: PeopleMarkSource;
  people: string[];
  primaryPerson: string | null;
  relation: PeopleRelation | null;
  customRelation: string | null;
  presence: PeoplePresence | null;
  customPresence: string | null;
  contact: PeopleContact | null;
  customContact: string | null;
  context: PeopleContext | null;
  customContext: string | null;
  groups: string[];
  markers: string[];
  /** Writer mood words on the same entry (co-occurrence only). */
  moods: string[];
  energyLabel: string | null;
  energyRating: number | null;
  /** Writer-named method on the same entry, or null. */
  methodId: string | null;
  text: PeopleTextProfile;
}

export interface PeopleProfileOptions {
  timeZone?: string;
}

function methodIdOf(entry: PeopleEntry): string | null {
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
export function profilePeopleEntry(
  entry: PeopleEntry,
  options: PeopleProfileOptions = {},
): PeopleEntryProfile | null {
  if (!Number.isFinite(entry.createdAt)) return null;
  if (isPrivateForAnalytics(entry)) return null;
  let key: string;
  let hour: number;
  try {
    key = dateKey(entry.createdAt, options.timeZone);
    hour = peopleLocalHour(entry.createdAt, options.timeZone);
  } catch {
    return null;
  }
  const marks = extractPeopleMarks(entry);
  const moodEnergy = extractWriterMoodEnergy(entry);
  return {
    id: entry.id,
    dateKey: key,
    monthKey: key.slice(0, 7),
    year: Number(key.slice(0, 4)),
    weekday: peopleWeekdayOf(key),
    hour,
    hourBand: peopleHourBandForHour(hour),
    isMarked: marks.isMarked,
    source: marks.source,
    people: marks.people,
    primaryPerson: marks.primaryPerson,
    relation: marks.relation,
    customRelation: marks.customRelation,
    presence: marks.presence,
    customPresence: marks.customPresence,
    contact: marks.contact,
    customContact: marks.customContact,
    context: marks.context,
    customContext: marks.customContext,
    groups: marks.groups,
    markers: marks.markers,
    moods: moodEnergy.moods,
    energyLabel: moodEnergy.energyLabel,
    energyRating: moodEnergy.energyRating,
    methodId: methodIdOf(entry),
    text: profilePeopleText(entry.bodyText),
  };
}

/**
 * Readable entries naming one person (any position in their name
 * list), in timestamp order. The label is normalized the same way
 * marks are, so "Aunt R" finds "aunt-r". Private entries never
 * appear, even when they carry the mark.
 */
export function filterPeopleEntries(
  entries: readonly PeopleEntry[],
  person: string,
  options: PeopleProfileOptions = {},
): PeopleEntryProfile[] {
  const label = normalizePersonLabel(person);
  if (!label) return [];
  const profiles: PeopleEntryProfile[] = [];
  const sorted = [...entries].sort(
    (a, b) =>
      (Number.isFinite(a.createdAt) ? a.createdAt : 0) -
        (Number.isFinite(b.createdAt) ? b.createdAt : 0) ||
      String(a.id).localeCompare(String(b.id)),
  );
  for (const entry of sorted) {
    const profile = profilePeopleEntry(entry, options);
    if (profile && profile.people.includes(label)) profiles.push(profile);
  }
  return profiles;
}

// ---------------------------------------------------------------------------
// authored prompts (an invitation to mark a name, never a demand)
// ---------------------------------------------------------------------------

export interface PeoplePrompt {
  id: string;
  text: string;
}

export const PEOPLE_PROMPTS: readonly PeoplePrompt[] = Object.freeze([
  { id: "people-name-them", text: "Name who this entry is about, in your own word for them." },
  { id: "people-small-detail", text: "Note one small detail you noticed about them lately: a phrase, a habit, a kindness." },
  { id: "people-how-present", text: "Were they here, in touch from elsewhere, or on your mind? Mark which." },
  { id: "people-relation", text: "How would you name the relation today, in a word of your own?" },
  { id: "people-together", text: "Who else was there, or who else came up beside them? Name them too." },
  { id: "people-return", text: "If this name has been away from the page a while, what brings it back today?" },
  { id: "people-circle", text: "Which circle do they belong to in your week: a group, a place, a routine?" },
  { id: "people-ordinary", text: "An ordinary moment with them, told plainly, in a few lines." },
  { id: "people-said", text: "One thing they said that stayed with you, as close to their words as you can." },
  { id: "people-season", text: "What is this season like for them, as far as you can tell?" },
  { id: "people-thanks", text: "One thing about them you are glad of, named concretely." },
  { id: "people-elsewhere", text: "Who else has been on the page lately? Name them beside this person." },
]);

/**
 * The prompt for a calendar day, chosen deterministically from the
 * date key so every surface agrees. Null for a bad date key.
 */
export function peoplePromptForDate(key: string): PeoplePrompt | null {
  if (!isDateKey(key)) return null;
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return PEOPLE_PROMPTS[hash % PEOPLE_PROMPTS.length];
}

// ---------------------------------------------------------------------------
// descriptive aggregate over a range of entries
// ---------------------------------------------------------------------------

/** How often one writer label appears, and over what span. */
export interface PeopleLabelTrace {
  label: string;
  /** Readable entries carrying the label (an entry counts once). */
  entries: number;
  /** Distinct writing days carrying the label. */
  days: number;
  firstDay: string;
  lastDay: string;
  /** Share of people-marked entries, 0–1, rounded to 4 places. */
  share: number;
}

export interface PeopleCountRow {
  label: string;
  entries: number;
}

/** One named person, described across every entry naming them. */
export interface PeopleTrace {
  label: string;
  displayLabel: string;
  /** Readable entries naming this person in any position. */
  entries: number;
  /** Entries where this is the first (primary) named person. */
  primaryEntries: number;
  days: number;
  /** Words on entries naming this person. An entry naming two
   *  people contributes its words to both traces; the module-level
   *  totals count each entry once. */
  words: number;
  /** Words on entries where this person is primary (no double count). */
  primaryWords: number;
  medianWords: number | null;
  /** Entries as a share of people-marked entries, 0–1. */
  shareOfMarked: number;
  /** Entries as a share of entries naming anyone, 0–1. */
  shareOfNamed: number;
  firstDay: string;
  lastDay: string;
  /** Calendar days from first to last naming day. */
  spanDays: number;
  /** Days from the last naming day to today (negative if future). */
  daysSinceLast: number;
  /** Distinct YYYY-MM months naming this person. */
  activeMonths: number;
  years: number[];
  /** Entry counts by weekday, Sunday first. */
  weekdayCounts: number[];
  hourBands: Array<{ band: PeopleHourBand; label: string; entries: number }>;
  /** Entry-declared dimensions counted beside this name. */
  relations: PeopleCountRow[];
  presences: PeopleCountRow[];
  contacts: PeopleCountRow[];
  contexts: PeopleCountRow[];
  groups: PeopleCountRow[];
  markers: PeopleCountRow[];
  /** Other people named on the same entries, most-shared first. */
  coNamed: PeopleCountRow[];
  moods: PeopleCountRow[];
  methods: PeopleCountRow[];
  energyRatings: { entries: number; mean: number | null; median: number | null };
  /** Namings after a quiet stretch at/over the return threshold. */
  returns: number;
  /** Longest gap between naming days, or null with one naming day. */
  longestQuietDays: number | null;
}

export type PeopleDimension = "relation" | "presence" | "contact" | "context";

/** One declared dimension value (canonical or custom), described. */
export interface PeopleDimensionTrace {
  dimension: PeopleDimension;
  /** Canonical value, or the writer's custom word. */
  value: string;
  label: string;
  isCustom: boolean;
  entries: number;
  days: number;
  words: number;
  /** Distinct named people on entries declaring this value. */
  distinctPeople: number;
  /** Share of people-marked entries, 0–1. */
  share: number;
  firstDay: string | null;
  lastDay: string | null;
}

/** A step between primary names on consecutive named entries. */
export interface PeopleStep {
  from: string;
  to: string;
  /** Consecutive named-entry steps taking this turn. */
  steps: number;
  /** Of those steps, how many landed on the same calendar day. */
  sameDaySteps: number;
  firstDay: string;
  lastDay: string;
}

/** Two people named on the same entry. */
export interface PeoplePair {
  people: [string, string];
  entries: number;
  days: number;
  firstDay: string;
  lastDay: string;
}

export interface PeopleRun {
  person: string;
  /** Consecutive named entries with this primary person. */
  entries: number;
  firstDay: string;
  lastDay: string;
}

/**
 * Movement of the primary name through named entries in timestamp
 * order. This describes the order of marks only; it is not a
 * contact record and says nothing about who the writer saw or
 * heard from between entries.
 */
export interface PeopleFocus {
  /** Named entries in the sequence. */
  sequenceEntries: number;
  /** Steps between consecutive named entries. */
  steps: number;
  /** Steps where the primary name stayed the same. */
  stays: number;
  /** Steps where the primary name changed. */
  turns: number;
  /** Turns landing on the same calendar day as the step before. */
  sameDayTurns: number;
  /** Turns to a name named earlier in the sequence. */
  returnsAfterElsewhere: number;
  /** Distinct primary names in the sequence. */
  distinctPrimaryPeople: number;
  turnsTaken: PeopleStep[];
  turnsOmitted: number;
  /** Entries naming two or more people at once. */
  coNamedEntries: number;
  pairs: PeoplePair[];
  pairsOmitted: number;
  longestRun: PeopleRun | null;
  /** The run the sequence currently ends in. */
  currentRun: PeopleRun | null;
}

/** Breadth of naming: how spread the marks are across people. */
export interface PeopleBreadth {
  distinctPeople: number;
  /** Total namings (an entry can name several people). */
  mentions: number;
  mentionsPerNamedEntry: number | null;
  /** Most-named person and their share of mentions, or null. */
  topPerson: { label: string; entries: number; shareOfMentions: number } | null;
  /**
   * Breadth-equivalent number of people: 1 / sum(share^2) over
   * mention shares. Equals the distinct count when namings are
   * evenly spread, and sits near 1 when one name holds nearly all
   * namings. A description of spread, not a grade.
   */
  breadthEquivalentPeople: number | null;
  /** People named on exactly one entry. */
  singleEntryPeople: number;
  /** People named on two or more distinct days. */
  multiDayPeople: number;
}

export interface PeopleMonthUse {
  /** YYYY-MM. */
  monthKey: string;
  markedEntries: number;
  namedEntries: number;
  days: number;
  words: number;
  distinctPeople: number;
  /** People first named in this month (in these entries). */
  newPeople: string[];
}

export interface PeopleYearUse {
  year: number;
  markedEntries: number;
  namedEntries: number;
  days: number;
  words: number;
  distinctPeople: number;
  newPeople: string[];
}

/** One side of the recent-vs-prior window comparison. */
export interface PeopleWindow {
  startDay: string;
  endDay: string;
  markedEntries: number;
  namedEntries: number;
  days: number;
  words: number;
  distinctPeople: number;
  /** People first named inside this window. */
  newPeople: string[];
  /** Most-named people in the window, capped. */
  topPeople: PeopleCountRow[];
}

export interface PeopleReturn {
  person: string;
  /** Day the person was named again. */
  returnedOn: string;
  /** Day they were named before the quiet stretch. */
  previousDay: string;
  quietDays: number;
}

export interface PeopleDepth {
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
  /** Readable entries with a usable people mark. */
  markedEntries: number;
  /** Readable entries with no usable people mark. */
  unmarkedEntries: number;
  /** Marked entries naming at least one person. */
  namedEntries: number;
  /** Marked entries naming nobody (relation/presence/… only). */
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
  people: PeopleTrace[];
  peopleOmitted: number;
  distinctPeople: number;
  breadth: PeopleBreadth;
  relations: PeopleDimensionTrace[];
  presences: PeopleDimensionTrace[];
  contacts: PeopleDimensionTrace[];
  contexts: PeopleDimensionTrace[];
  groups: PeopleLabelTrace[];
  groupsOmitted: number;
  markers: PeopleLabelTrace[];
  markersOmitted: number;
  focus: PeopleFocus;
  months: PeopleMonthUse[];
  monthsOmitted: number;
  years: PeopleYearUse[];
  recentWindow: PeopleWindow;
  priorWindow: PeopleWindow;
  windowDays: number;
  /** Returns of a name after a quiet stretch, most recent first. */
  returns: PeopleReturn[];
  returnCount: number;
  returnAfterQuietDays: number;
  weekdays: Array<{
    weekday: PeopleWeekday;
    label: string;
    markedEntries: number;
    namedEntries: number;
    words: number;
    share: number;
  }>;
  hourBands: Array<{
    band: PeopleHourBand;
    label: string;
    markedEntries: number;
    namedEntries: number;
    words: number;
    share: number;
  }>;
  shapes: Array<{ shape: PeopleShape; label: string; entries: number; share: number }>;
  lengthBands: Array<{ id: string; label: string; entries: number; share: number }>;
  moodCoTags: PeopleLabelTrace[];
  energyLabels: PeopleLabelTrace[];
  energyRatings: { entries: number; mean: number | null; median: number | null };
  methods: PeopleLabelTrace[];
  /** Unusable marks across readable entries, by mark kind. */
  invalidMarks: Array<{ mark: string; count: number }>;
  truncatedMarks: number;
  extraMarks: number;
  profiles: PeopleEntryProfile[];
  profilesOmitted: number;
  /** Gated plain-language observations; empty when data is thin. */
  observations: string[];
}

export interface PeopleDepthOptions {
  today?: string;
  timeZone?: string;
  maxProfiles?: number;
  maxPeople?: number;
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

function topCounts(counts: Map<string, number>, cap: number): PeopleCountRow[] {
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
): PeopleLabelTrace[] {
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
  profile: PeopleEntryProfile,
  dimension: PeopleDimension,
): { value: string; isCustom: boolean } | null {
  switch (dimension) {
    case "relation":
      if (profile.relation) return { value: profile.relation, isCustom: false };
      if (profile.customRelation)
        return { value: profile.customRelation, isCustom: true };
      return null;
    case "presence":
      if (profile.presence) return { value: profile.presence, isCustom: false };
      if (profile.customPresence)
        return { value: profile.customPresence, isCustom: true };
      return null;
    case "contact":
      if (profile.contact) return { value: profile.contact, isCustom: false };
      if (profile.customContact)
        return { value: profile.customContact, isCustom: true };
      return null;
    case "context":
      if (profile.context) return { value: profile.context, isCustom: false };
      if (profile.customContext)
        return { value: profile.customContext, isCustom: true };
      return null;
  }
}

const DIMENSION_CANONICAL: Readonly<
  Record<
    PeopleDimension,
    { values: readonly string[]; labels: Readonly<Record<string, string>> }
  >
> = {
  relation: { values: PEOPLE_RELATIONS, labels: PEOPLE_RELATION_LABELS },
  presence: { values: PEOPLE_PRESENCES, labels: PEOPLE_PRESENCE_LABELS },
  contact: { values: PEOPLE_CONTACTS, labels: PEOPLE_CONTACT_LABELS },
  context: { values: PEOPLE_CONTEXTS, labels: PEOPLE_CONTEXT_LABELS },
};

/**
 * Describe readable journal writing by the people marks the writer
 * declared.
 *
 * Deterministic and order-independent: entries are read in
 * timestamp order (id breaks ties), so shuffling the input changes
 * nothing. Private/locked entries count by existence only and sit
 * in no trace; entries with an unusable timestamp are counted as
 * invalid and excluded. An unusable `today` falls back to the real
 * today in `timeZone`; an unknown `timeZone` falls back to UTC
 * rather than throwing. Future-dated readable entries are counted
 * in the totals and stated; the recent/prior windows end at today,
 * so future entries fall outside both.
 */
export function peopleDepth(
  entries: readonly PeopleEntry[],
  options: PeopleDepthOptions = {},
): PeopleDepth {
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
    PEOPLE_DEPTH_DEFAULT_MAX_PROFILES,
  );
  const maxPeople = clampCap(options.maxPeople, PEOPLE_DEPTH_DEFAULT_MAX_PEOPLE);
  const maxLabels = clampCap(options.maxLabels, PEOPLE_DEPTH_DEFAULT_MAX_LABELS);
  const returnAfterQuietDays = Math.max(
    0,
    Math.trunc(
      Number.isFinite(options.returnAfterQuietDays)
        ? (options.returnAfterQuietDays as number)
        : PEOPLE_DEPTH_DEFAULT_RETURN_QUIET_DAYS,
    ),
  );
  const windowDays = Math.min(
    366,
    Math.max(
      1,
      Math.trunc(
        Number.isFinite(options.windowDays)
          ? (options.windowDays as number)
          : PEOPLE_DEPTH_DEFAULT_WINDOW_DAYS,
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
  const profilesAll: PeopleEntryProfile[] = [];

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
    const marks = extractPeopleMarks(entry);
    truncatedMarks += marks.truncatedMarks;
    extraMarks +=
      marks.extraRelations.length +
      marks.extraPresences.length +
      marks.extraContacts.length +
      marks.extraContexts.length;
    for (const mark of marks.invalidMarks) {
      invalidMarkCounts.set(mark, (invalidMarkCounts.get(mark) ?? 0) + 1);
    }
    const profile = profilePeopleEntry(entry, { timeZone });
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
  const named = marked.filter((p) => p.people.length > 0);
  const markedEntries = marked.length;
  const namedEntries = named.length;

  const writingDayKeys = [...new Set(profilesAll.map((p) => p.dateKey))].sort();
  const markedDayKeys = [...new Set(marked.map((p) => p.dateKey))].sort();
  const firstDay = writingDayKeys[0] ?? null;
  const lastDay = writingDayKeys[writingDayKeys.length - 1] ?? null;
  const firstMarkedDay = markedDayKeys[0] ?? null;
  const lastMarkedDay = markedDayKeys[markedDayKeys.length - 1] ?? null;

  // First-named day per person, in sequence order (profilesAll is
  // already timestamp-ordered, so the first sighting is the first).
  const firstNamedDay = new Map<string, string>();
  for (const profile of named) {
    for (const person of profile.people) {
      if (!firstNamedDay.has(person)) firstNamedDay.set(person, profile.dateKey);
    }
  }
  const distinctPeople = firstNamedDay.size;

  // --- per-person traces -----------------------------------------------------
  const profilesByPerson = new Map<string, PeopleEntryProfile[]>();
  for (const profile of named) {
    for (const person of profile.people) {
      const list = profilesByPerson.get(person);
      if (list) list.push(profile);
      else profilesByPerson.set(person, [profile]);
    }
  }

  const allReturns: PeopleReturn[] = [];
  const tracePerson = (label: string, own: PeopleEntryProfile[]): PeopleTrace => {
    const ownDays = [...new Set(own.map((p) => p.dateKey))].sort();
    const primary = own.filter((p) => p.primaryPerson === label);
    const relationCounts = new Map<string, number>();
    const presenceCounts = new Map<string, number>();
    const contactCounts = new Map<string, number>();
    const contextCounts = new Map<string, number>();
    const groupCounts = new Map<string, number>();
    const markerCounts = new Map<string, number>();
    const coNamedCounts = new Map<string, number>();
    const moodCounts = new Map<string, number>();
    const methodCounts = new Map<string, number>();
    const weekdayCounts = [0, 0, 0, 0, 0, 0, 0];
    const bandCounts = new Map<PeopleHourBand, number>();
    const ratings: number[] = [];
    for (const profile of own) {
      const relation = dimensionValue(profile, "relation");
      if (relation) countInto(relationCounts, [relation.value]);
      const presence = dimensionValue(profile, "presence");
      if (presence) countInto(presenceCounts, [presence.value]);
      const contact = dimensionValue(profile, "contact");
      if (contact) countInto(contactCounts, [contact.value]);
      const context = dimensionValue(profile, "context");
      if (context) countInto(contextCounts, [context.value]);
      countInto(groupCounts, profile.groups);
      countInto(markerCounts, profile.markers);
      countInto(
        coNamedCounts,
        profile.people.filter((person) => person !== label),
      );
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
          person: label,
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
      displayLabel: displayPersonLabel(label),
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
      hourBands: PEOPLE_HOUR_BANDS.map((band) => ({
        band: band.id,
        label: band.label,
        entries: bandCounts.get(band.id) ?? 0,
      })),
      relations: topCounts(relationCounts, 5),
      presences: topCounts(presenceCounts, 5),
      contacts: topCounts(contactCounts, 5),
      contexts: topCounts(contextCounts, 5),
      groups: topCounts(groupCounts, 5),
      markers: topCounts(markerCounts, 5),
      coNamed: topCounts(coNamedCounts, 5),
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

  const allPeopleTraces = [...profilesByPerson.entries()]
    .map(([label, own]) => tracePerson(label, own))
    .sort(
      (a, b) =>
        b.entries - a.entries ||
        b.primaryEntries - a.primaryEntries ||
        a.firstDay.localeCompare(b.firstDay) ||
        a.label.localeCompare(b.label),
    );
  const people = allPeopleTraces.slice(0, maxPeople);
  const peopleOmitted = allPeopleTraces.length - people.length;

  allReturns.sort(
    (a, b) =>
      b.returnedOn.localeCompare(a.returnedOn) || a.person.localeCompare(b.person),
  );
  const returns = allReturns.slice(0, MAX_RETURN_ROWS);

  // --- breadth ---------------------------------------------------------------
  const mentions = allPeopleTraces.reduce((sum, t) => sum + t.entries, 0);
  const mentionShares =
    mentions > 0 ? allPeopleTraces.map((t) => t.entries / mentions) : [];
  const breadth: PeopleBreadth = {
    distinctPeople,
    mentions,
    mentionsPerNamedEntry:
      namedEntries > 0 ? round2(mentions / namedEntries) : null,
    topPerson:
      allPeopleTraces.length > 0
        ? {
            label: allPeopleTraces[0].label,
            entries: allPeopleTraces[0].entries,
            shareOfMentions: shareOf(allPeopleTraces[0].entries, mentions),
          }
        : null,
    breadthEquivalentPeople:
      mentions > 0
        ? round2(1 / mentionShares.reduce((sum, s) => sum + s * s, 0))
        : null,
    singleEntryPeople: allPeopleTraces.filter((t) => t.entries === 1).length,
    multiDayPeople: allPeopleTraces.filter((t) => t.days >= 2).length,
  };

  // --- declared dimensions ---------------------------------------------------
  const dimensionTraces = (dimension: PeopleDimension): PeopleDimensionTrace[] => {
    const canonical = DIMENSION_CANONICAL[dimension];
    interface Accum {
      entries: number;
      days: Set<string>;
      words: number;
      people: Set<string>;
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
          people: new Set(),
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
      for (const person of profile.people) acc.people.add(person);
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
        label: canonical.labels[value] ?? displayPersonLabel(value),
        isCustom: !canonicalSet.has(value),
        entries: acc.entries,
        days: acc.days.size,
        words: acc.words,
        distinctPeople: acc.people.size,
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

  // --- groups, markers, moods, methods ---------------------------------------
  const groupMap = new Map<string, LabelAccum>();
  const markerMap = new Map<string, LabelAccum>();
  const moodMap = new Map<string, LabelAccum>();
  const energyLabelMap = new Map<string, LabelAccum>();
  const methodMap = new Map<string, LabelAccum>();
  for (const profile of marked) {
    for (const label of new Set(profile.groups)) {
      accumulateLabel(groupMap, label, profile.dateKey);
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
  const allGroups = labelTraces(groupMap, markedEntries);
  const allMarkers = labelTraces(markerMap, markedEntries);
  const groups = allGroups.slice(0, maxLabels);
  const markers = allMarkers.slice(0, maxLabels);

  // --- focus: movement of the primary name -----------------------------------
  const sequence = named.filter(
    (p): p is PeopleEntryProfile & { primaryPerson: string } =>
      p.primaryPerson !== null,
  );
  let stays = 0;
  let turns = 0;
  let sameDayTurns = 0;
  let returnsAfterElsewhere = 0;
  const seenPrimary = new Set<string>();
  const stepMap = new Map<string, PeopleStep>();
  let longestRun: PeopleRun | null = null;
  let currentRun: PeopleRun | null = null;
  for (let i = 0; i < sequence.length; i++) {
    const profile = sequence[i];
    const person = profile.primaryPerson;
    if (currentRun && currentRun.person === person) {
      currentRun.entries++;
      currentRun.lastDay = profile.dateKey;
    } else {
      currentRun = {
        person,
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
      if (previous.primaryPerson === person) {
        stays++;
      } else {
        turns++;
        if (previous.dateKey === profile.dateKey) sameDayTurns++;
        if (seenPrimary.has(person)) returnsAfterElsewhere++;
        const stepKey = `${previous.primaryPerson}|${person}`;
        const step = stepMap.get(stepKey);
        if (step) {
          step.steps++;
          if (previous.dateKey === profile.dateKey) step.sameDaySteps++;
          step.lastDay = profile.dateKey;
        } else {
          stepMap.set(stepKey, {
            from: previous.primaryPerson,
            to: person,
            steps: 1,
            sameDaySteps: previous.dateKey === profile.dateKey ? 1 : 0,
            firstDay: profile.dateKey,
            lastDay: profile.dateKey,
          });
        }
      }
    }
    seenPrimary.add(person);
  }
  const allSteps = [...stepMap.values()].sort(
    (a, b) =>
      b.steps - a.steps || a.from.localeCompare(b.from) || a.to.localeCompare(b.to),
  );

  const pairMap = new Map<string, PeoplePair & { daySet: Set<string> }>();
  let coNamedEntries = 0;
  for (const profile of named) {
    if (profile.people.length < 2) continue;
    coNamedEntries++;
    const sortedPeople = [...profile.people].sort();
    for (let i = 0; i < sortedPeople.length; i++) {
      for (let j = i + 1; j < sortedPeople.length; j++) {
        const pairKey = `${sortedPeople[i]}|${sortedPeople[j]}`;
        const pair = pairMap.get(pairKey);
        if (pair) {
          pair.entries++;
          pair.daySet.add(profile.dateKey);
          if (profile.dateKey < pair.firstDay) pair.firstDay = profile.dateKey;
          if (profile.dateKey > pair.lastDay) pair.lastDay = profile.dateKey;
        } else {
          pairMap.set(pairKey, {
            people: [sortedPeople[i], sortedPeople[j]],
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
        a.people[0].localeCompare(b.people[0]) ||
        a.people[1].localeCompare(b.people[1]),
    );

  const focus: PeopleFocus = {
    sequenceEntries: sequence.length,
    steps: Math.max(0, sequence.length - 1),
    stays,
    turns,
    sameDayTurns,
    returnsAfterElsewhere,
    distinctPrimaryPeople: seenPrimary.size,
    turnsTaken: allSteps.slice(0, MAX_STEP_ROWS),
    turnsOmitted: Math.max(0, allSteps.length - MAX_STEP_ROWS),
    coNamedEntries,
    pairs: allPairs.slice(0, MAX_STEP_ROWS),
    pairsOmitted: Math.max(0, allPairs.length - MAX_STEP_ROWS),
    longestRun,
    currentRun: currentRun ? { ...currentRun } : null,
  };

  // --- months and years --------------------------------------------------------
  const newPeopleIn = (startDay: string, endDay: string): string[] =>
    [...firstNamedDay.entries()]
      .filter(([, day]) => day >= startDay && day <= endDay)
      .sort((a, b) => a[1].localeCompare(b[1]) || a[0].localeCompare(b[0]))
      .map(([person]) => person);

  const monthMap = new Map<string, PeopleEntryProfile[]>();
  for (const profile of marked) {
    const list = monthMap.get(profile.monthKey);
    if (list) list.push(profile);
    else monthMap.set(profile.monthKey, [profile]);
  }
  const allMonths: PeopleMonthUse[] = [...monthMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([monthKey, own]) => {
      const namedOwn = own.filter((p) => p.people.length > 0);
      return {
        monthKey,
        markedEntries: own.length,
        namedEntries: namedOwn.length,
        days: new Set(own.map((p) => p.dateKey)).size,
        words: own.reduce((sum, p) => sum + p.text.words, 0),
        distinctPeople: new Set(namedOwn.flatMap((p) => p.people)).size,
        newPeople: newPeopleIn(`${monthKey}-01`, `${monthKey}-31`),
      };
    });
  const months =
    allMonths.length > MAX_MONTH_ROWS
      ? allMonths.slice(allMonths.length - MAX_MONTH_ROWS)
      : allMonths;
  const monthsOmitted = allMonths.length - months.length;

  const yearMap = new Map<number, PeopleEntryProfile[]>();
  for (const profile of marked) {
    const list = yearMap.get(profile.year);
    if (list) list.push(profile);
    else yearMap.set(profile.year, [profile]);
  }
  const years: PeopleYearUse[] = [...yearMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([year, own]) => {
      const namedOwn = own.filter((p) => p.people.length > 0);
      return {
        year,
        markedEntries: own.length,
        namedEntries: namedOwn.length,
        days: new Set(own.map((p) => p.dateKey)).size,
        words: own.reduce((sum, p) => sum + p.text.words, 0),
        distinctPeople: new Set(namedOwn.flatMap((p) => p.people)).size,
        newPeople: newPeopleIn(`${year}-01-01`, `${year}-12-31`),
      };
    });

  // --- recent vs prior windows -------------------------------------------------
  const windowOf = (startDay: string, endDay: string): PeopleWindow => {
    const own = marked.filter(
      (p) => p.dateKey >= startDay && p.dateKey <= endDay,
    );
    const namedOwn = own.filter((p) => p.people.length > 0);
    const personCounts = new Map<string, number>();
    for (const profile of namedOwn) countInto(personCounts, profile.people);
    return {
      startDay,
      endDay,
      markedEntries: own.length,
      namedEntries: namedOwn.length,
      days: new Set(own.map((p) => p.dateKey)).size,
      words: own.reduce((sum, p) => sum + p.text.words, 0),
      distinctPeople: personCounts.size,
      newPeople: newPeopleIn(startDay, endDay),
      topPeople: topCounts(personCounts, 5),
    };
  };
  const recentStart = addDays(today, -(windowDays - 1));
  const priorEnd = addDays(recentStart, -1);
  const priorStart = addDays(priorEnd, -(windowDays - 1));
  const recentWindow = windowOf(recentStart, today);
  const priorWindow = windowOf(priorStart, priorEnd);

  // --- clock, shape, length (marked entries) -----------------------------------
  const weekdays = PEOPLE_WEEKDAY_LABELS.map((label, weekday) => {
    const own = marked.filter((p) => p.weekday === weekday);
    return {
      weekday: weekday as PeopleWeekday,
      label,
      markedEntries: own.length,
      namedEntries: own.filter((p) => p.people.length > 0).length,
      words: own.reduce((sum, p) => sum + p.text.words, 0),
      share: shareOf(own.length, markedEntries),
    };
  });
  const hourBands = PEOPLE_HOUR_BANDS.map((band) => {
    const own = marked.filter((p) => p.hourBand === band.id);
    return {
      band: band.id,
      label: band.label,
      markedEntries: own.length,
      namedEntries: own.filter((p) => p.people.length > 0).length,
      words: own.reduce((sum, p) => sum + p.text.words, 0),
      share: shareOf(own.length, markedEntries),
    };
  });
  const shapes = (Object.keys(PEOPLE_SHAPE_LABELS) as PeopleShape[]).map(
    (shape) => {
      const count = marked.filter((p) => p.text.shape === shape).length;
      return {
        shape,
        label: PEOPLE_SHAPE_LABELS[shape],
        entries: count,
        share: shareOf(count, markedEntries),
      };
    },
  );
  const lengthBands = PEOPLE_LENGTH_BANDS.map((band) => {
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
        ? `No readable entries here — ${privateExcluded} private ${plural(privateExcluded, "entry is", "entries are")} counted by existence only, and people marks are never read from private entries.`
        : "No readable entries here yet.";
  } else if (markedEntries === 0) {
    label = `${readableEntries} readable ${plural(readableEntries, "entry", "entries")}, none with a people mark yet. Unmarked entries say nothing about who they are about.`;
  } else {
    label =
      `${markedEntries} of ${readableEntries} readable ${plural(readableEntries, "entry carries", "entries carry")} a people mark` +
      (namedEntries > 0
        ? `, naming ${distinctPeople} ${plural(distinctPeople, "person", "people")} across ${namedEntries} ${plural(namedEntries, "entry", "entries")}`
        : ", naming nobody yet") +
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
  if (namedEntries >= PEOPLE_DEPTH_MIN_OBSERVATION_SAMPLE && breadth.topPerson) {
    if (distinctPeople === 1) {
      observations.push(
        `All ${namedEntries} named entries name one person, “${breadth.topPerson.label}”, across ${markedDayKeys.length} marked ${plural(markedDayKeys.length, "day", "days")}.`,
      );
    } else {
      observations.push(
        `“${breadth.topPerson.label}” is the most-named person: ${breadth.topPerson.entries} of ${mentions} namings across ${distinctPeople} named people.`,
      );
    }
  }
  if (focus.steps >= PEOPLE_DEPTH_MIN_OBSERVATION_SAMPLE) {
    observations.push(
      `In entry order, the primary name stayed the same on ${focus.stays} of ${focus.steps} steps and turned on ${focus.turns}.`,
    );
    if (focus.returnsAfterElsewhere > 0) {
      observations.push(
        `${focus.returnsAfterElsewhere} ${plural(focus.returnsAfterElsewhere, "step lands", "steps land")} back on a name named earlier in the sequence.`,
      );
    }
  }
  if (allReturns.length > 0 && namedEntries >= PEOPLE_DEPTH_MIN_OBSERVATION_SAMPLE) {
    const latest = allReturns[0];
    observations.push(
      `Coming back counts here: ${allReturns.length} ${plural(allReturns.length, "name was", "names were")} named again after at least ${returnAfterQuietDays} quiet ${plural(returnAfterQuietDays, "day", "days")}, most recently “${latest.person}” on ${latest.returnedOn}. The earlier namings stayed counted the whole time.`,
    );
  }
  if (
    recentWindow.namedEntries >= 3 &&
    priorWindow.namedEntries >= 3 &&
    namedEntries >= PEOPLE_DEPTH_MIN_OBSERVATION_SAMPLE
  ) {
    observations.push(
      `The last ${windowDays} days name ${recentWindow.distinctPeople} ${plural(recentWindow.distinctPeople, "person", "people")} across ${recentWindow.namedEntries} entries; the ${windowDays} days before name ${priorWindow.distinctPeople} across ${priorWindow.namedEntries}.`,
    );
  }
  if (coNamedEntries >= 3 && namedEntries >= PEOPLE_DEPTH_MIN_OBSERVATION_SAMPLE) {
    observations.push(
      `${coNamedEntries} entries name two or more people at once.`,
    );
  }

  const profiles =
    maxProfiles === 0
      ? []
      : profilesAll.slice(Math.max(0, profilesAll.length - maxProfiles));

  return {
    disclaimer: PEOPLE_DEPTH_DISCLAIMER,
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
    people,
    peopleOmitted,
    distinctPeople,
    breadth,
    relations: dimensionTraces("relation"),
    presences: dimensionTraces("presence"),
    contacts: dimensionTraces("contact"),
    contexts: dimensionTraces("context"),
    groups,
    groupsOmitted: allGroups.length - groups.length,
    markers,
    markersOmitted: allMarkers.length - markers.length,
    focus,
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

export interface PeopleChartBar {
  label: string;
  displayLabel: string;
  entries: number;
  days: number;
  /** Share of people-marked entries, 0–1. */
  share: number;
  /** Bar width relative to the most-named person, 0–1. */
  width: number;
}

export interface PeopleChart {
  bars: PeopleChartBar[];
  maxEntries: number;
  label: string;
}

/** Bar-chart data for the named people, most-named first. */
export function peopleDepthChart(depth: PeopleDepth): PeopleChart {
  const maxEntries = depth.people.reduce(
    (max, person) => Math.max(max, person.entries),
    0,
  );
  return {
    bars: depth.people.map((person) => ({
      label: person.label,
      displayLabel: person.displayLabel,
      entries: person.entries,
      days: person.days,
      share: person.shareOfMarked,
      width: maxEntries > 0 ? round4(person.entries / maxEntries) : 0,
    })),
    maxEntries,
    label:
      depth.people.length === 0
        ? "No named people yet."
        : `Entries naming each person, across ${depth.namedEntries} named ${depth.namedEntries === 1 ? "entry" : "entries"}.`,
  };
}

/** A plain-text rendering of the depth summary, disclaimer included. */
export function peopleDepthText(depth: PeopleDepth): string {
  const lines: string[] = [depth.label];
  if (depth.people.length > 0) {
    lines.push("");
    lines.push("Named people:");
    for (const person of depth.people) {
      lines.push(
        `- ${person.displayLabel} (${person.label}): ${person.entries} ${person.entries === 1 ? "entry" : "entries"} on ${person.days} ${person.days === 1 ? "day" : "days"}, first named ${person.firstDay}, last named ${person.lastDay}.`,
      );
    }
    if (depth.peopleOmitted > 0) {
      lines.push(
        `- …and ${depth.peopleOmitted} more named ${depth.peopleOmitted === 1 ? "person" : "people"} not shown here.`,
      );
    }
  }
  if (depth.focus.steps > 0) {
    lines.push("");
    lines.push(
      `Primary name in entry order: stayed on ${depth.focus.stays} of ${depth.focus.steps} steps, turned on ${depth.focus.turns}.`,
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
