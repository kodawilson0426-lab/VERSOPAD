// VersoPad time-word depth (wave 30, lane 7) — descriptive
// time wording for the Word Lab. Original logic and authored
// tables; every gloss and note below is written for this module,
// and no dictionary text, dataset, calendar product, or external
// asset is copied.
//
// What this module reads, descriptively:
//
//   - an authored catalog of time wording in eight kinds —
//     units (second, fortnight, millennium), dayparts (dawn,
//     noon, twilight), calendar words (Monday, January,
//     weekend), seasons (spring, monsoon, solstice), relative
//     words anchored to the speaker's now (today, soon, ago),
//     frequency words (often, daily, never), span words that
//     size a stretch (brief, eternal, lifelong), and era words
//     (epoch, medieval, bygone) — each with a temporal
//     orientation, a scale neighborhood, a precision, an
//     anchor, a register note, and the senses the same
//     spelling can carry;
//   - the forms actually present in a passage: plain words,
//     plurals and possessives (Mondays, yesterday's), phrases
//     (last night, once upon a time, day after day), quantity
//     phrases (three days ago, about two hours, every three
//     weeks, twice a day), clock forms (9:30, 9 p.m., half
//     past nine, ten o'clock), date forms (January 5, 5
//     January, May 1st, 12/05), abbreviations (Jan, Mon, hr),
//     derived forms (seasonally, momentarily), hyphenated
//     spans (day-long, three-year-old, year-round), candidate
//     compounds (ember-night), and bare year and decade
//     candidates (2026, the 1990s);
//   - passage texture: past beside present beside future,
//     cyclical calendar wording beside one-way duration,
//     clock dress beside spelled quantity, abbreviations
//     beside full names, how much of the time wording arrives
//     with a quantity or a modifier attached;
//   - ambiguity: spring the season beside spring the coil and
//     the water source, fall the season beside fall the verb,
//     May the month beside may the modal, march and august in
//     their lower-case work, second and minute as units beside
//     their other rooms, date the calendar day beside date the
//     outing and the fruit, present, period, age, season,
//     while, since, still, biweekly with its two frequency
//     readings. Every candidate stays open; nearby cue words
//     and the shape of the construction are counted as a lean,
//     never a ruling, unless the caller supplies their own
//     knowledge.
//
// Descriptive, never prescriptive: a passage anchored in
// yesterday, a passage of nothing but clock times, autumn
// spelled fall, a slash date whose order a reader must infer,
// and a season named for a coil are all textures this module
// can name and count. It produces no quality verdict, no
// chronology advice, and no suggested replacements; the
// catalog listings name how time can be worded, not how a
// passage ought to word it. Scale and duration figures are
// neighborhoods: a month and a year vary with the calendar,
// so their second counts are labelled approximate, and a
// morning has no fixed length at all.
//
// Honesty rules, mirroring colorDepth.ts:
// - A spelling with a time reading is not proof the time
//   reading is the one at work ("spring water", "march to the
//   door", "a present for her"). Such occurrences are labelled
//   ambiguous candidates, counted apart from settled time
//   forms, and can be left out by the caller.
// - A capitalized time word mid-sentence may be a given name
//   (Dawn, Eve, Summer, April arrived). That possibility is
//   flagged as a candidate reading, never asserted. Lower-case
//   may, march, and august lean toward their non-calendar
//   readings by construction, and a preceding in, on, or at
//   leans the same spelling back toward the calendar.
// - A bare four-digit number may be a year or a quantity, and
//   a slash date may run month-first or day-first. Both are
//   flagged as candidates with the open reading named; no
//   date order is asserted for a slash form.
// - An unknown hyphenated compound ending in a known time
//   word (ember-night) is flagged as a candidate compound:
//   the shape suggests time work, the catalog cannot confirm
//   it.
// - Profiles state their shares and their small-sample
//   status, so three time words are never dressed up as a
//   chronology.
// - The caller's own time lexicon wins over the built-in
//   catalog form for form: a coined or fictional unit (a
//   tide-count, a moonspan) is the writer's to tag, exactly
//   as in colorDepth.ts.
//
// Scope: English time wording. Tense morphology on ordinary
// verbs (walked, will walk) is out of scope and is not
// counted; neither are light or weather words with no time
// reading attached (bright, cold standing alone). Pure
// functions only: no storage, no DOM, no clock, no randomness.
// PRIVACY: same limit as codex.ts — callers must not compute
// or store time profiles for locked private documents.

import { clampLimit } from "./modes";

// ---------------------------------------------------------------------------
// Vocabulary of the model
// ---------------------------------------------------------------------------

/** Built-in tables are hand-authored guidance; usage moves. */
export const TIME_TABLES_VERSION = "time-depth-1";
export const TIME_TABLES_REVIEW_DUE = "2027-12-29";

/** The eight kinds of time wording this module distinguishes. */
export type TimeKind =
  | "unit"
  | "daypart"
  | "calendar"
  | "season"
  | "relative"
  | "frequency"
  | "span"
  | "era";

export const TIME_KINDS: readonly TimeKind[] = [
  "unit", "daypart", "calendar", "season", "relative",
  "frequency", "span", "era",
];

export interface TimeKindInfo {
  kind: TimeKind;
  label: string;
  description: string;
}

export const TIME_KIND_INFO: readonly TimeKindInfo[] = [
  { kind: "unit", label: "Unit", description: "Measured stretches that stack inside one another: seconds inside minutes inside hours inside days, up through decades and millennia. A quantity in front of a unit sizes a duration or a distance from now." },
  { kind: "daypart", label: "Daypart", description: "Named stretches of the turning day: dawn, morning, noon, dusk, midnight. Dayparts are anchored to the sun or the clock face, and their edges are neighborhoods rather than instants." },
  { kind: "calendar", label: "Calendar", description: "Named slots in the repeating calendar: weekdays, months, weekends, birthdays, deadlines. Calendar words point at a position in a cycle, so the same word returns every week or every year." },
  { kind: "season", label: "Season", description: "The year's large weather chapters and their turning points: spring, monsoon, solstice, equinox. Season words carry climate and light beside their calendar position." },
  { kind: "relative", label: "Relative", description: "Wording anchored to the speaker's now or to a neighboring event: today, tomorrow, soon, ago, beforehand, meanwhile. Relative words move with the moment of speaking, which is their power and their slipperiness." },
  { kind: "frequency", label: "Frequency", description: "How often wording: always, often, sometimes, rarely, daily, annually. Frequency words spread events across time rather than placing one event at one point." },
  { kind: "span", label: "Span", description: "Wording that sizes or qualifies a stretch without measuring it: brief, fleeting, temporary, eternal, lifelong. Span words carry a felt length, and several double as pace or timing judgments." },
  { kind: "era", label: "Era", description: "Large historical stretches and their flavor: epoch, antiquity, medieval, bygone, the Stone Age. Era words place a scene in deep or remembered time, often with a whole material world attached." },
];

/** Which way a time word faces, when it faces a way at all. */
export type TimeOrientation =
  | "past"
  | "present"
  | "future"
  | "cyclical"
  | "duration"
  | "neutral";

export const TIME_ORIENTATIONS: readonly TimeOrientation[] = [
  "past", "present", "future", "cyclical", "duration", "neutral",
];

export interface TimeOrientationInfo {
  orientation: TimeOrientation;
  label: string;
  description: string;
}

export const TIME_ORIENTATION_INFO: readonly TimeOrientationInfo[] = [
  { orientation: "past", label: "Past-facing", description: "Points behind the speaker's now or behind a neighboring event: yesterday, ago, formerly, bygone. A passage dense with past-facing words is narrating from after the fact." },
  { orientation: "present", label: "Present-facing", description: "Points at the moment of speaking or the scene's current moment: now, today, currently, still. Present-facing words hold the reader inside the scene's immediate weather." },
  { orientation: "future", label: "Future-facing", description: "Points ahead of now: tomorrow, soon, eventually, henceforth. Future-facing words carry plans, promises, threats, and prophecy with them." },
  { orientation: "cyclical", label: "Cyclical", description: "Returns on a cycle rather than passing once: Monday, January, spring, dawn, daily. Cyclical words build routine and ritual texture because the slot comes round again." },
  { orientation: "duration", label: "Duration", description: "Sizes a stretch without placing it: three days, a fortnight, brief, eternal. Duration wording answers how long rather than when, and it can attach to any point on the line." },
  { orientation: "neutral", label: "Neutral", description: "Time wording with no built-in direction: time itself, interval, timely. The direction, if any, comes from the neighbors the word keeps in the sentence." },
];

/** The size neighborhood a time word sits in, smallest first. */
export type TimeScale =
  | "instant"
  | "sub-day"
  | "day"
  | "week"
  | "month"
  | "season"
  | "year"
  | "multi-year"
  | "lifetime"
  | "deep"
  | "unbounded"
  | "unspecified";

export const TIME_SCALES: readonly TimeScale[] = [
  "instant", "sub-day", "day", "week", "month", "season",
  "year", "multi-year", "lifetime", "deep", "unbounded",
  "unspecified",
];

export interface TimeScaleInfo {
  scale: TimeScale;
  label: string;
  description: string;
}

export const TIME_SCALE_INFO: readonly TimeScaleInfo[] = [
  { scale: "instant", label: "Instant", description: "A point or near-point: a moment, an instant, now, midnight as a clock point. Instant wording punctures a scene rather than stretching across it." },
  { scale: "sub-day", label: "Within a day", description: "Stretches smaller than a day: minutes, hours, morning, evening, a while. Most scene-level narration lives at this scale." },
  { scale: "day", label: "Day", description: "One turn of the daily cycle: today, tonight, a weekday, a birthday. The day is the smallest scale that carries a date." },
  { scale: "week", label: "Week", description: "The seven-day social cycle and its near neighbors: weekend, fortnight, weekly. Week-scale wording carries work, rest, and routine with it." },
  { scale: "month", label: "Month", description: "The calendar month and its chapters: January, monthly, a semester's halves. Month-scale wording suits letters, ledgers, and slow change." },
  { scale: "season", label: "Season", description: "A quarter of the year or a weather chapter: spring, monsoon, harvest time. Season-scale wording ties human plans to light and climate." },
  { scale: "year", label: "Year", description: "One full turn of the calendar: annually, leap year, New Year. Year-scale wording carries anniversaries, ages, and accounts." },
  { scale: "multi-year", label: "Multi-year", description: "Stretches of years counted together: decade, generation, century, era. Multi-year wording is where personal memory hands over to history." },
  { scale: "lifetime", label: "Lifetime", description: "The span of a life or a living thing: lifetime, lifelong, perennial. Lifetime wording measures time against a body rather than a calendar." },
  { scale: "deep", label: "Deep time", description: "Stretches past living memory: millennium, eon, antiquity, prehistory. Deep-time wording dwarfs the human figures inside the scene." },
  { scale: "unbounded", label: "Unbounded", description: "Stretches with no stated end: eternal, endless, forever, always. Unbounded wording is a claim about all of time, made from inside one moment of it." },
  { scale: "unspecified", label: "Unspecified", description: "No size neighborhood is built into the word: soon, often, timely, interval. The neighbors in the sentence supply whatever size is in view." },
];

/** Rank of a scale neighborhood, for ordering and comparison. */
export const TIME_SCALE_RANK: Readonly<Record<TimeScale, number>> = {
  instant: 0, "sub-day": 1, day: 2, week: 3, month: 4,
  season: 5, year: 6, "multi-year": 7, lifetime: 8, deep: 9,
  unbounded: 10, unspecified: -1,
};

/** How firmly a time word pins its stretch or point. */
export type TimePrecision =
  | "measured"
  | "calendrical"
  | "bounded"
  | "relative"
  | "vague"
  | "habitual";

export const TIME_PRECISIONS: readonly TimePrecision[] = [
  "measured", "calendrical", "bounded", "relative", "vague",
  "habitual",
];

export interface TimePrecisionInfo {
  precision: TimePrecision;
  label: string;
  description: string;
}

export const TIME_PRECISION_INFO: readonly TimePrecisionInfo[] = [
  { precision: "measured", label: "Measured", description: "A unit with a fixed size in a measurement system: second, minute, hour. Measured wording can be added, divided, and compared without remainder." },
  { precision: "calendrical", label: "Calendrical", description: "A named slot in a calendar system: Monday, January, a leap day. The slot is exact inside its system, even when the year it falls in is left open." },
  { precision: "bounded", label: "Bounded", description: "A stretch with recognizable edges and a soft middle: morning, spring, an era. Bounded wording places a scene inside a neighborhood of time rather than at a point." },
  { precision: "relative", label: "Relative", description: "Pinned only against a neighboring point: tomorrow against today, later against now, ago against the speaking moment. Relative wording is exact once its anchor is known." },
  { precision: "vague", label: "Vague", description: "No firm edge or anchor is in view: sometime, eventually, a while, ages. Vague wording keeps the size or the moment deliberately out of focus." },
  { precision: "habitual", label: "Habitual", description: "A pattern across occasions rather than one occasion: often, daily, regularly. Habitual wording describes the shape of repeated time." },
];

/** What a time word is pinned against. */
export type TimeAnchor =
  | "clock"
  | "calendar"
  | "sun"
  | "speaker-now"
  | "event"
  | "cycle"
  | "none";

export const TIME_ANCHORS: readonly TimeAnchor[] = [
  "clock", "calendar", "sun", "speaker-now", "event", "cycle",
  "none",
];

export interface TimeAnchorInfo {
  anchor: TimeAnchor;
  label: string;
  description: string;
}

export const TIME_ANCHOR_INFO: readonly TimeAnchorInfo[] = [
  { anchor: "clock", label: "Clock", description: "Pinned against the clock's divisions: noon, midnight, the hour, 9:30. Clock-anchored wording divides the day the same way in every season." },
  { anchor: "calendar", label: "Calendar", description: "Pinned against a calendar's named slots: Monday, January, a birthday. Calendar-anchored wording needs a shared calendar to land on a shared day." },
  { anchor: "sun", label: "Sun", description: "Pinned against the sun's position: dawn, dusk, solstice, the seasons. Sun-anchored wording moves with latitude and season, which is part of its texture." },
  { anchor: "speaker-now", label: "Speaker's now", description: "Pinned against the moment of speaking: today, soon, ago, nowadays. Speaker-anchored wording shifts its target every time the sentence is read aloud." },
  { anchor: "event", label: "Neighboring event", description: "Pinned against another event in the text: beforehand, afterward, meanwhile, a deadline. Event-anchored wording builds sequence without naming clock or calendar points." },
  { anchor: "cycle", label: "Cycle", description: "Pinned against a repeating round: daily, annually, every spring, a cycle. Cycle-anchored wording describes recurrence rather than a single arrival." },
  { anchor: "none", label: "No anchor", description: "No pinning point is built into the word: brief, eternal, interval. The sentence around it supplies whatever anchoring is in view." },
];

/**
 * The social weather a time word tends to travel in. A
 * register note describes where readers usually meet a form;
 * using it elsewhere is a choice with an effect.
 */
export type TimeRegister =
  | "neutral"
  | "everyday"
  | "literary"
  | "formal"
  | "technical"
  | "archaic";

export const TIME_REGISTERS: readonly TimeRegister[] = [
  "neutral", "everyday", "literary", "formal", "technical",
  "archaic",
];

export interface TimeRegisterInfo {
  register: TimeRegister;
  label: string;
  description: string;
}

export const TIME_REGISTER_INFO: readonly TimeRegisterInfo[] = [
  { register: "neutral", label: "Neutral", description: "At home in most written registers: day, week, Monday, tomorrow. The wording reads as plain placement rather than voice." },
  { register: "everyday", label: "Everyday", description: "Kitchen, workplace, and diary naming: tonight, weekend, a while, ages. The stretch named is one the reader has lived through on a schedule." },
  { register: "literary", label: "Literary", description: "Wording chosen for sound and atmosphere: twilight, bygone, yesteryear, once upon a time. The name does scene-setting work beside its placing work." },
  { register: "formal", label: "Formal", description: "Ceremony, law, and official sequence: henceforth, annum wording, a millennium observed. The stretch arrives with occasion or authority attached." },
  { register: "technical", label: "Technical", description: "Measurement and specification naming: millisecond, interval, equinox, periodically. These names pin a stretch for people who measure or schedule it." },
  { register: "archaic", label: "Archaic", description: "Older time dress: fortnight in some rooms, thrice, morn, whilst. The word marks a period voice or a deliberately old-fashioned narrator on sight." },
];

/** Finer surface dress of a time form in a passage. */
export type TimeFormStyle =
  | "plain-word"
  | "plural"
  | "possessive"
  | "spaced-phrase"
  | "hyphenated-compound"
  | "modifier-phrase"
  | "quantity-phrase"
  | "clock"
  | "date"
  | "abbreviation"
  | "derived"
  | "candidate-compound"
  | "year-candidate"
  | "decade-candidate";

export const TIME_FORM_STYLES: readonly TimeFormStyle[] = [
  "plain-word", "plural", "possessive", "spaced-phrase",
  "hyphenated-compound", "modifier-phrase", "quantity-phrase",
  "clock", "date", "abbreviation", "derived",
  "candidate-compound", "year-candidate", "decade-candidate",
];

/** How firmly a quantity or clock reading is pinned by markers. */
export type TimeExactness =
  | "exact-marked"
  | "approximate-marked"
  | "lower-bound"
  | "upper-bound"
  | "unmarked";

export const TIME_EXACTNESS_VALUES: readonly TimeExactness[] = [
  "exact-marked", "approximate-marked", "lower-bound",
  "upper-bound", "unmarked",
];

/** One reading a time spelling can carry. Several = ambiguous. */
export interface TimeSense {
  /** Stable id within the entry, e.g. "season", "coil", "modal". */
  id: string;
  label: string;
  /** What the reading points at, in this module's own words. */
  gloss: string;
  /**
   * Nearby words that tend to travel with this reading. Counted
   * as a lean in a passage, never as a ruling.
   */
  cues: readonly string[];
  /** True when this reading is itself a time reading. */
  temporal: boolean;
  /**
   * Surface spellings this reading belongs to, when it belongs
   * to one spelling only (the star reading of sun, the sitting
   * reading of sat). Absent means every spelling of the entry.
   */
  surfaces?: readonly string[];
  /**
   * Capitalization this reading travels in, when case carries
   * the distinction (lower-case august, capitalized May).
   * Sentence-initial capitals count as either case.
   */
  capitalization?: "capitalized" | "lowercase";
  /**
   * Context that activates this reading. A gated reading stays
   * out of the counts until its context appears, so the
   * deceased reading of late wakes only after the.
   */
  gate?: {
    preceding?: readonly string[];
    following?: readonly string[];
    cuesAny?: readonly string[];
  };
}

export interface TimeCatalogEntry {
  /** Stable id, e.g. "fortnight", "last-night", "biweekly". */
  id: string;
  /** Canonical display form, e.g. "last night", "off-season". */
  display: string;
  /** Other surface spellings seen ("aeon", "afterwards", "Mondays"). */
  variants: readonly string[];
  /** Abbreviated spellings ("Jan", "Mon", "hr"), when any exist. */
  abbreviations: readonly string[];
  kind: TimeKind;
  orientation: TimeOrientation;
  scale: TimeScale;
  precision: TimePrecision;
  anchor: TimeAnchor;
  register: TimeRegister;
  /** Pieces of a phrase ("last night" -> ["last", "night"]). */
  components: readonly string[];
  /** Head time word of a phrase ("last night" -> "night"), else null. */
  headForm: string | null;
  /**
   * Approximate length in seconds for measured units, else
   * null. Calendar units vary, so month and year figures are
   * neighborhoods and are labelled approximate wherever used.
   */
  approxSeconds: number | null;
  /** Human-readable length, e.g. "sixty seconds", else null. */
  durationLabel: string | null;
  /** Authored gloss of the time reading, in this module's words. */
  gloss: string;
  /** Every reading this spelling commonly carries, time first. */
  senses: readonly TimeSense[];
  /** Register / usage note, in plain terms. Descriptive only. */
  note: string;
  /** Ambiguity note, when one spelling carries several readings. */
  ambiguityNote?: string;
}

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// ---------------------------------------------------------------------------
// Authored senses: the other work a time spelling does
// ---------------------------------------------------------------------------

interface SenseExtra {
  temporal?: boolean;
  surfaces?: readonly string[];
  capitalization?: "capitalized" | "lowercase";
  gate?: TimeSense["gate"];
}

function sense(
  id: string, label: string, gloss: string,
  cues: readonly string[] = [], extra: SenseExtra = {},
): TimeSense {
  return { id, label, gloss, cues, temporal: extra.temporal ?? false,
    ...(extra.surfaces ? { surfaces: extra.surfaces } : {}),
    ...(extra.capitalization
      ? { capitalization: extra.capitalization } : {}),
    ...(extra.gate ? { gate: extra.gate } : {}) };
}

/** Words that tend to travel with a time reading of any spelling. */
const TIME_CUES: readonly string[] = [
  "ago", "later", "earlier", "before", "after", "until",
  "since", "during", "every", "each", "next", "last", "time",
  "calendar", "schedule", "deadline", "o'clock", "morning",
  "evening", "night", "day", "week", "month", "year",
  "tomorrow", "yesterday", "today", "tonight",
];

/**
 * Non-time (and second time) readings, by display form. The
 * primary time reading is built from the entry's gloss and
 * always listed first; these are the readings that pull a
 * spelling away from the clock, or toward a second clock.
 */
const OTHER_SENSES: Record<string, readonly TimeSense[]> = {
  time: [
    sense("occasion", "occasion",
      "one happening among several, as in three times or the first time",
      ["times", "first", "last", "each", "every", "another"]),
    sense("clock-reading", "clock reading",
      "the hour as read from a clock, as in what time is it",
      ["what", "clock", "watch", "hour", "o'clock"]),
    sense("musical-meter", "musical meter",
      "the rhythmic pattern of a piece of music, kept or lost",
      ["music", "beat", "rhythm", "kept", "signature", "waltz"]),
  ],
  second: [
    sense("position", "position two",
      "the place numbered two in a sequence, as in the second door",
      ["door", "place", "chapter", "attempt", "chance", "floor",
       "prize", "finished", "came", "thought", "thoughts"]),
    sense("endorse", "endorse a motion",
      "to support a proposal formally, as in second the motion",
      ["motion", "proposal", "nomination"],
      { gate: { following: ["the", "that"] } }),
  ],
  minute: [
    sense("tiny", "tiny (adjective)",
      "extremely small, as in a minute detail; the stress moves to the second syllable",
      ["detail", "details", "difference", "amount", "quantity",
       "speck", "trace", "examination"]),
  ],
  hour: [
    sense("appointed-time", "appointed time",
      "the moment something is due or fated, as in the hour has come",
      ["come", "arrived", "struck", "darkest", "finest", "late"],
      { temporal: true }),
  ],
  day: [
    sense("daylight", "daylight",
      "the lit stretch between sunrise and sunset, set against night",
      ["light", "break", "dawn", "sun", "bright", "long"]),
    sense("era", "one's era",
      "the period of a life or a generation, as in in his day",
      ["his", "her", "their", "my", "old", "modern", "present"],
      { temporal: true }),
  ],
  night: [
    sense("darkness", "darkness",
      "the dark itself rather than the hours, as in night fell over the fields",
      ["fell", "dark", "stars", "moon", "black", "deep"]),
  ],
  while: [
    sense("conjunction", "conjunction",
      "during the same stretch, or in contrast, as in while she cooked, he waited",
      ["she", "he", "they", "we", "you", "it", "the"]),
    sense("verb-away", "pass pleasantly",
      "to pass time idly, as in while away the afternoon",
      ["away", "afternoon", "hours", "evening"],
      { gate: { following: ["away"] } }),
  ],
  spell: [
    sense("magic", "magic",
      "a spoken charm or enchantment, cast or broken",
      ["cast", "broke", "broken", "magic", "witch", "under", "bound"]),
    sense("letters", "spell out",
      "to name the letters of a word in order",
      ["word", "name", "letters", "aloud", "correctly"]),
  ],
  stretch: [
    sense("extend", "extend",
      "to pull longer or reach out, as in stretch a rope or stretch after sleep",
      ["rope", "arms", "legs", "muscle", "fabric", "yawned"]),
    sense("prison-term", "prison term",
      "a sentence served in prison, counted in years",
      ["prison", "served", "sentence", "jail", "inside"]),
  ],
  interval: [
    sense("intermission", "intermission",
      "the break between acts of a play or halves of a match",
      ["play", "act", "theatre", "theater", "match", "drinks"]),
    sense("musical-distance", "musical distance",
      "the distance between two notes in pitch",
      ["notes", "note", "pitch", "fifth", "octave", "chord"]),
  ],
  quarter: [
    sense("coin", "coin",
      "a twenty-five-cent coin in United States money",
      ["coin", "cents", "change", "pocket", "dollar", "meter"]),
    sense("district", "district",
      "a neighborhood or district of a town, as in the French Quarter",
      ["french", "district", "town", "city", "streets"]),
    sense("mercy", "mercy",
      "leniency shown to an opponent, as in no quarter given",
      ["no", "given", "asked", "mercy", "enemy"]),
    sense("fifteen-minutes", "fifteen minutes",
      "a quarter of an hour on the clock, as in quarter past nine",
      ["past", "to", "hour", "o'clock", "nine", "ten"],
      { temporal: true }),
  ],
  generation: [
    sense("cohort", "cohort",
      "the people born and living at roughly the same time",
      ["people", "young", "older", "younger", "gap", "parents"]),
    sense("production", "production",
      "the making of something, as in power generation",
      ["power", "electricity", "energy", "plant", "data"]),
  ],
  moment: [
    sense("occasion", "important occasion",
      "a happening that carries weight, as in a big moment for the team",
      ["big", "great", "proud", "defining", "historic"]),
    sense("physics", "physics quantity",
      "a turning effect of a force, measured in mechanics",
      ["force", "torque", "inertia", "angular", "physics"]),
  ],
  instant: [
    sense("immediate", "immediate",
      "happening at once, as in instant relief or an instant classic",
      ["relief", "classic", "success", "coffee", "noodles", "gratification"]),
  ],
  dawn: [
    sense("beginning", "beginning",
      "the first appearance of something large, as in the dawn of an era",
      ["era", "age", "civilization", "new", "of", "history"],
      { temporal: true }),
  ],
  eve: [
    sense("day-before", "day before an event",
      "the day or evening before a named occasion, as in Christmas Eve",
      ["christmas", "new", "battle", "election", "departure"],
      { temporal: true }),
  ],
  sunday: [
    sense("star", "the sun (abbreviation look-alike)",
      "the star the earth circles, when sun is the star and not the weekday shortened",
      ["rose", "set", "shine", "shone", "sky", "bright", "heat"],
      { surfaces: ["sun"] }),
  ],
  saturday: [
    sense("sat-down", "sat down (abbreviation look-alike)",
      "the past of sit, when sat is the verb and not the weekday shortened",
      ["down", "chair", "table", "beside", "quietly", "there"],
      { surfaces: ["sat"] }),
  ],
  wednesday: [
    sense("wed-verb", "marry (abbreviation look-alike)",
      "to marry, when wed is the verb and not the weekday shortened",
      ["married", "couple", "church", "ceremony", "bride", "groom"],
      { surfaces: ["wed"] }),
  ],
  march: [
    sense("walk", "walk in step",
      "to walk with regular steps, alone or in formation, as in march to the door",
      ["to", "toward", "towards", "door", "soldiers", "parade",
       "protest", "band", "orders", "away", "home"],
      { capitalization: "lowercase" }),
    sense("borderland", "borderland",
      "a border district in older geography, as in the Welsh Marches",
      ["welsh", "border", "marches", "lord", "kingdom"]),
  ],
  may: [
    sense("modal", "modal verb",
      "permission or possibility, as in may I go or it may rain",
      ["i", "we", "you", "he", "she", "they", "it", "go", "rain",
       "be", "have", "please"],
      { capitalization: "lowercase" }),
    sense("hawthorn", "hawthorn blossom",
      "the white spring blossom of the hawthorn, gathered in older custom",
      ["blossom", "hawthorn", "gathered", "flowers", "hedge"],
      { gate: { cuesAny: ["blossom", "hawthorn", "hedge"] } }),
  ],
  august: [
    sense("majestic", "majestic (adjective)",
      "dignified and imposing, as in an august assembly; lower-case in this work",
      ["assembly", "presence", "company", "personage", "dignity",
       "ceremony", "body"],
      { capitalization: "lowercase" }),
  ],
  date: [
    sense("outing", "romantic outing",
      "a planned meeting with a romantic partner, or the partner",
      ["dinner", "movie", "night", "first", "blind", "asked",
       "restaurant", "kiss"]),
    sense("fruit", "fruit",
      "the sweet brown fruit of the date palm, eaten dried",
      ["palm", "fruit", "dried", "ate", "sweet", "pudding"]),
    sense("verb", "verb uses",
      "to mark with a date, to go out with someone, or to belong to an era",
      ["back", "from", "to", "signed", "letter", "him", "her"]),
  ],
  spring: [
    sense("coil", "coil",
      "a coiled wire that stores and releases force, as in a mattress spring",
      ["coil", "mattress", "wire", "bounce", "bounced", "clock",
       "compressed", "suspension"]),
    sense("water-source", "water source",
      "water rising from the ground, as in a mountain spring",
      ["water", "mountain", "hot", "mineral", "drank", "bubbling",
       "source", "well"]),
    sense("verb-leap", "verb: leap or appear",
      "to jump suddenly or appear, as in spring from the chair or spring to mind",
      ["from", "up", "into", "chair", "mind", "action", "life",
       "surprise", "trap"]),
  ],
  fall: [
    sense("verb-drop", "verb: drop",
      "to drop or come down, as in fall from the ladder or fall asleep",
      ["from", "down", "asleep", "ladder", "ground", "off", "into",
       "silent", "apart", "behind"]),
    sense("decline", "decline",
      "a loss of standing or power, as in the fall of an empire",
      ["empire", "rome", "king", "government", "grace", "power"]),
  ],
  summer: [
    sense("verb", "verb: spend the summer",
      "to pass the summer somewhere, as in summer at the lake house",
      ["at", "lake", "house", "coast", "cabin", "there"]),
  ],
  winter: [
    sense("verb", "verb: spend the winter",
      "to pass the winter somewhere, or to keep animals through it",
      ["at", "cattle", "birds", "south", "there", "over"]),
  ],
  season: [
    sense("flavor", "flavor (verb)",
      "to add salt, herbs, or spice to food, as in season the soup",
      ["soup", "salt", "pepper", "taste", "pan", "chicken", "with"]),
    sense("sports-round", "sports round",
      "one full round of a sport's fixtures, as in a winning season",
      ["team", "won", "games", "league", "coach", "record"],
      { temporal: true }),
  ],
  present: [
    sense("gift", "gift",
      "something given, as in a birthday present wrapped in paper",
      ["birthday", "wrapped", "gift", "gave", "opened", "box",
       "christmas", "paper"]),
    sense("in-attendance", "in attendance",
      "physically there, as in everyone present at the meeting",
      ["at", "meeting", "everyone", "all", "absent", "room"],
      { temporal: true }),
    sense("verb-show", "verb: show or introduce",
      "to show, offer, or introduce, as in present the findings",
      ["findings", "award", "case", "evidence", "herself", "himself"]),
    sense("grammar", "grammar tense",
      "the verb form for current action, as in the present tense",
      ["tense", "verb", "grammar", "simple", "continuous"],
      { temporal: true }),
  ],
  presently: [
    sense("near-future", "soon (second time reading)",
      "in a short while from now, the older and still common reading beside the current-moment one",
      ["will", "arrive", "come", "return", "shortly"],
      { temporal: true }),
  ],
  next: [
    sense("following", "following in sequence",
      "the one after this in a sequence, whenever the sequence runs",
      ["chapter", "page", "verse", "line", "question", "step"],
      { temporal: true }),
    sense("next-of-kin", "next of kin",
      "the closest living relative, in legal and hospital wording",
      ["kin", "relative", "family", "notified"],
      { gate: { following: ["of"] } }),
  ],
  last: [
    sense("final", "final",
      "the one after which there are no more, as in the last train ever",
      ["ever", "final", "remaining", "words", "chance", "train"],
      { temporal: true }),
    sense("verb-endure", "verb: endure",
      "to continue for a stretch, as in the rain will last all week",
      ["will", "would", "long", "week", "hours", "forever"],
      { temporal: true }),
    sense("cobblers-form", "shoemaker's form",
      "the foot-shaped block a shoe is built on",
      ["shoe", "cobbler", "leather", "boot", "maker"]),
  ],
  early: [
    sense("premature", "before the expected point",
      "ahead of the usual or appointed point, as in an early frost",
      ["frost", "arrival", "retirement", "warning", "signs"],
      { temporal: true }),
  ],
  late: [
    sense("deceased", "deceased",
      "recently dead, as in the late mayor; the reading wakes after the",
      ["mayor", "king", "queen", "husband", "wife", "father",
       "mother", "president", "poet"],
      { gate: { preceding: ["the"] } }),
    sense("recent", "recent",
      "belonging to the recent past, as in of late or late news",
      ["news", "reports", "developments", "of"],
      { temporal: true }),
  ],
  before: [
    sense("spatial", "in front of",
      "in front of a place or person, as in stand before the door",
      ["door", "judge", "court", "audience", "altar", "throne",
       "stood", "stand", "kneel"]),
  ],
  after: [
    sense("in-pursuit", "in pursuit of",
      "chasing or seeking, as in run after the bus or ask after her health",
      ["bus", "him", "her", "them", "health", "money", "ran",
       "run", "chase"]),
    sense("named-for", "named for",
      "given a name in honor of someone, as in named after her grandmother",
      ["named", "grandmother", "grandfather", "father", "mother"]),
  ],
  since: [
    sense("reason", "reason",
      "because, as in since you asked, here is the story",
      ["you", "asked", "we", "it", "there", "no", "already"]),
  ],
  until: [
    sense("up-to-point", "up to a point",
      "as far as a place or limit, as in walk until the bridge",
      ["bridge", "river", "corner", "edge", "end"]),
  ],
  still: [
    sense("motionless", "motionless",
      "not moving, as in still water or hold still",
      ["water", "hold", "held", "air", "quiet", "stood", "lake"]),
    sense("distillery", "distillery",
      "the apparatus that distills spirits, or the building housing it",
      ["whiskey", "whisky", "copper", "distill", "moonshine"]),
    sense("nevertheless", "nevertheless",
      "even so, as in still, she went anyway",
      ["went", "anyway", "yet", "even", "so"]),
  ],
  yet: [
    sense("nevertheless", "nevertheless",
      "even so, as in tired yet happy or and yet he stayed",
      ["happy", "he", "she", "they", "stayed", "and", "but"]),
  ],
  once: [
    sense("formerly", "formerly",
      "at some earlier time, as in once there was a mill here",
      ["there", "was", "upon", "long", "ago", "stood"],
      { temporal: true }),
  ],
  ever: [
    sense("at-any-time", "at any time",
      "at any point in a life or a span, as in have you ever seen snow",
      ["have", "has", "seen", "been", "heard", "before"],
      { temporal: true }),
  ],
  again: [
    sense("discourse", "discourse marker",
      "returning to a point in talk, as in again, the price matters",
      ["price", "point", "matter", "said", "ask"]),
  ],
  current: [
    sense("flow", "flow",
      "moving water or air, or electric flow, as in a strong current",
      ["water", "river", "electric", "strong", "ocean", "air",
       "swam", "against"]),
  ],
  biweekly: [
    sense("twice-a-week", "twice a week (second frequency reading)",
      "two times in each week; the same spelling also carries the every-two-weeks reading",
      ["twice", "tuesdays", "fridays", "sessions", "classes"],
      { temporal: true }),
  ],
  bimonthly: [
    sense("twice-a-month", "twice a month (second frequency reading)",
      "two times in each month; the same spelling also carries the every-two-months reading",
      ["twice", "sessions", "meetings", "issues"],
      { temporal: true }),
  ],
  biennial: [
    sense("twice-a-year-confusion", "twice a year (confused reading)",
      "two times in each year, a reading the spelling attracts beside its every-two-years one",
      ["twice", "spring", "autumn", "shows"],
      { temporal: true }),
    sense("plant", "plant",
      "a plant that lives two years, flowering in the second",
      ["plant", "plants", "garden", "flowers", "seeds", "sow"]),
  ],
  daily: [
    sense("newspaper", "newspaper",
      "a newspaper published every day, as in the local daily",
      ["newspaper", "paper", "local", "editor", "printed"],
      { gate: { cuesAny: ["newspaper", "paper", "editor"] } }),
  ],
  weekly: [
    sense("publication", "publication",
      "a magazine or paper published every week",
      ["magazine", "paper", "editor", "issue", "published"],
      { gate: { cuesAny: ["magazine", "editor", "issue"] } }),
  ],
  monthly: [
    sense("publication", "publication",
      "a magazine published every month",
      ["magazine", "editor", "issue", "published"],
      { gate: { cuesAny: ["magazine", "editor", "issue"] } }),
  ],
  annual: [
    sense("plant", "plant",
      "a plant that completes its life in one year, as in bedding annuals",
      ["plant", "plants", "bedding", "garden", "sow", "seeds"],
      { gate: { cuesAny: ["plant", "plants", "bedding", "sow"] } }),
    sense("yearbook", "yearbook",
      "a book published once a year, as in a school annual",
      ["book", "school", "published", "edition"],
      { gate: { cuesAny: ["book", "edition"] } }),
  ],
  perennial: [
    sense("plant", "plant",
      "a plant that lives for several years, returning each spring",
      ["plant", "plants", "garden", "bed", "border", "flowers"],
      { gate: { cuesAny: ["plant", "plants", "garden", "border"] } }),
  ],
  everyday: [
    sense("ordinary", "ordinary",
      "ordinary and unremarkable, as in everyday clothes; one word, set against every day",
      ["clothes", "life", "objects", "ordinary", "shoes", "language"]),
  ],
  brief: [
    sense("legal-summary", "legal summary",
      "a written summary of a legal case, prepared for a court",
      ["court", "lawyer", "legal", "filed", "case", "judge"]),
    sense("underwear", "underwear",
      "short underpants, in the plural briefs",
      ["briefs", "wore", "drawer", "laundry", "pair"]),
  ],
  long: [
    sense("length", "length",
      "great in physical length, as in a long rope or long hair",
      ["rope", "hair", "road", "dress", "legs", "neck", "tail"]),
    sense("yearn", "yearn",
      "to wish for something absent, as in long for home",
      ["for", "home", "return", "days", "gone"],
      { gate: { following: ["for"] } }),
  ],
  short: [
    sense("height-length", "height or length",
      "small in height or length, as in a short ladder",
      ["ladder", "hair", "dress", "legs", "man", "woman", "sleeves"]),
    sense("lacking", "lacking",
      "not having enough, as in short of money or short-staffed",
      ["of", "money", "staffed", "supply", "cash"]),
  ],
  fast: [
    sense("abstain", "abstain from food",
      "to eat nothing for a stretch, for health or observance",
      ["food", "dawn", "sunset", "lent", "ramadan", "doctor",
       "blood", "test"]),
    sense("secure", "firmly fixed",
      "held firmly in place, as in hold fast or stuck fast",
      ["hold", "held", "stuck", "asleep", "firm"]),
  ],
  slow: [
    sense("pace-of-life", "unhurried",
      "unhurried in manner or trade, as in a slow town or slow business",
      ["town", "business", "trade", "day", "season"]),
  ],
  overdue: [
    sense("library-loan", "library loan",
      "a borrowed book kept past its return date, with a fine attached",
      ["book", "library", "fine", "returned", "borrowed"]),
  ],
  age: [
    sense("years-old", "years old",
      "how long a person or thing has lived, as in at the age of nine",
      ["of", "nine", "ten", "old", "years", "birthday", "died"],
      { temporal: true }),
    sense("verb", "verb: grow old",
      "to grow older or let something mature, as in wine ages in oak",
      ["wine", "oak", "gracefully", "cheese", "skin", "well"]),
  ],
  period: [
    sense("punctuation", "punctuation",
      "the dot that ends a sentence, called a full stop in some rooms",
      ["sentence", "end", "comma", "paragraph", "typed"]),
    sense("menstruation", "menstruation",
      "the monthly bleeding of the menstrual cycle",
      ["cramps", "tampon", "cycle", "late", "started"]),
    sense("hockey", "game segment",
      "one of the timed segments of a hockey game",
      ["hockey", "game", "goal", "second", "third", "ice"],
      { temporal: true }),
  ],
  term: [
    sense("word", "word or expression",
      "a word or phrase with a settled meaning in a field",
      ["word", "means", "technical", "legal", "defined", "phrase"]),
    sense("conditions", "conditions",
      "the conditions of an agreement, in the plural terms",
      ["terms", "agreement", "contract", "accept", "conditions"]),
    sense("school-stretch", "school stretch",
      "one of the stretches a school year is divided into",
      ["school", "autumn", "spring", "grades", "classes"],
      { temporal: true }),
  ],
  phase: [
    sense("moon-shape", "moon shape",
      "the lit shape of the moon at a point in its cycle",
      ["moon", "lunar", "crescent", "full", "waxing"],
      { temporal: true }),
    sense("passing-interest", "passing interest",
      "a temporary enthusiasm, as in going through a phase",
      ["through", "going", "teenage", "just", "grow"]),
  ],
  cycle: [
    sense("bicycle", "bicycle",
      "a bicycle or motorcycle, shortened in some rooms",
      ["ride", "rode", "wheel", "helmet", "path", "shop"]),
    sense("verb", "verb uses",
      "to ride a bicycle, or to pass through stages in order",
      ["through", "home", "work", "town", "stages"]),
  ],
  modern: [
    sense("style", "style",
      "a design or art style of clean lines, as in modern furniture",
      ["furniture", "art", "design", "dance", "architecture",
       "house"]),
  ],
  ancient: [
    sense("very-old", "very old",
      "extremely old in everyday exaggeration, as in an ancient car",
      ["car", "phone", "computer", "joke", "shoes"]),
  ],
  contemporary: [
    sense("same-age-person", "same-age person",
      "a person of the same age or time as another, as in a contemporary of the poet",
      ["poet", "composer", "artist", "of", "her", "his"]),
  ],
  renaissance: [
    sense("rebirth", "rebirth",
      "a revival of interest or activity, as in a renaissance of folk music",
      ["folk", "music", "interest", "revival", "craft", "of"]),
  ],
  clock: [
    sense("verb-notice", "verb: notice or record",
      "to notice something, or to record a speed or time, as in clock the runner",
      ["runner", "speed", "noticed", "him", "her", "miles"]),
  ],
  watch: [
    sense("verb-look", "verb: look at",
      "to look at something for a stretch, as in watch the film",
      ["film", "movie", "television", "tv", "game", "birds",
       "children", "carefully"]),
    sense("guard-duty", "guard duty",
      "a shift of guarding, especially at night, as in the night watch",
      ["night", "guard", "duty", "kept", "tower", "shift"],
      { temporal: true }),
  ],
  deadline: [
    sense("literal-line", "literal line (origin)",
      "the line in older prison yards that prisoners were told not to cross",
      ["prison", "yard", "cross", "guards", "line"]),
  ],
  holiday: [
    sense("vacation", "vacation",
      "time away from work for rest or travel, in British everyday use",
      ["beach", "abroad", "booked", "summer", "away", "photos"]),
  ],
  weekend: [
    sense("verb", "verb: spend the weekend",
      "to pass a weekend somewhere, as in weekend at the cabin",
      ["at", "cabin", "coast", "house", "there"]),
  ],
  overnight: [
    sense("sudden", "sudden",
      "happening very quickly, as in an overnight success",
      ["success", "sensation", "star", "fame", "became"],
      { temporal: true }),
  ],
  tomorrow: [
    sense("the-future", "the future",
      "the time to come in general, as in the world of tomorrow",
      ["world", "leaders", "technology", "promises", "of"],
      { temporal: true }),
  ],
  yesterday: [
    sense("the-past", "the past",
      "the time gone by in general, as in the heroes of yesterday",
      ["heroes", "world", "glory", "of", "songs"],
      { temporal: true }),
  ],
};

/** Spellings that also serve as given names when capitalized. */
const NAMEABLE: ReadonlySet<string> = new Set([
  "dawn", "eve", "april", "may", "june", "august", "summer",
  "autumn", "winter", "spring",
]);

const NAME_SENSE = sense(
  "given-name", "given name",
  "a person's name spelled like the time word, when the capital letter is doing name work",
  ["said", "arrived", "smiled", "laughed", "asked", "walked"],
);

// ---------------------------------------------------------------------------
// Authored catalog tables
// ---------------------------------------------------------------------------

interface EntrySpec {
  display: string;
  kind: TimeKind;
  gloss: string;
  orientation?: TimeOrientation;
  scale?: TimeScale;
  precision?: TimePrecision;
  anchor?: TimeAnchor;
  register?: TimeRegister;
  variants?: readonly string[];
  abbrev?: readonly string[];
  /** Plural form to add as a variant; true builds it regularly. */
  plural?: boolean | string;
  head?: string | null;
  approxSeconds?: number | null;
  durationLabel?: string | null;
  senseId?: string;
  senseLabel?: string;
  temporalCues?: readonly string[];
  note?: string;
}

const KIND_DEFAULTS: Record<TimeKind, {
  orientation: TimeOrientation; scale: TimeScale;
  precision: TimePrecision; anchor: TimeAnchor;
}> = {
  unit: { orientation: "duration", scale: "unspecified",
    precision: "measured", anchor: "clock" },
  daypart: { orientation: "cyclical", scale: "sub-day",
    precision: "bounded", anchor: "sun" },
  calendar: { orientation: "cyclical", scale: "day",
    precision: "calendrical", anchor: "calendar" },
  season: { orientation: "cyclical", scale: "season",
    precision: "bounded", anchor: "sun" },
  relative: { orientation: "present", scale: "unspecified",
    precision: "relative", anchor: "speaker-now" },
  frequency: { orientation: "cyclical", scale: "unspecified",
    precision: "habitual", anchor: "cycle" },
  span: { orientation: "duration", scale: "unspecified",
    precision: "vague", anchor: "none" },
  era: { orientation: "past", scale: "multi-year",
    precision: "bounded", anchor: "event" },
};

const CUSTOM_NOTES: Record<string, string> = {
  spring: "The season of lengthening light and new growth; the same spelling names a coil, a water source, and the verb for leaping, so the neighbors carry the reading.",
  fall: "The autumn season in North American everyday use, named for falling leaves; the same spelling is the verb for dropping, and the season reading usually keeps company with leaves, harvest, or a month.",
  may: "The fifth month, capitalized in calendar work; lower-case may is the modal of permission and possibility, one of the busiest small words in English.",
  march: "The third month, capitalized in calendar work; lower-case march is walking in step, and the capital letter is the whole border between the two rooms.",
  august: "The eighth month, capitalized in calendar work; lower-case august is the adjective for dignified and imposing, a distinction carried by case alone.",
  second: "A sixtieth of a minute in clock work; the same spelling holds position two in a sequence and formally backs a motion in a meeting.",
  minute: "A sixtieth of an hour in clock work; the same spelling, with the stress moved, is the adjective for extremely small.",
  date: "A calendar day named by month and number; the same spelling is a romantic outing and the sweet fruit of a palm, three rooms with no shared furniture.",
  present: "The current moment and the current era; the same spelling is a wrapped gift, the people in a room, and a grammar tense.",
  biweekly: "A frequency spelling with two living readings, every two weeks and twice a week; careful schedules name the days beside it, and this module keeps both readings open.",
  fortnight: "Fourteen nights counted as one stretch, everyday in British use and a period flavor in North American rooms; pay and rent cycles still run on it in places.",
  autumn: "The season of shortening light and falling leaves; fall names the same stretch in North American everyday use, and the pair is a dialect texture a passage can carry.",
  whilst: "The older dress of while, kept alive in British formal and literary rooms; its presence marks a voice reaching for an older register.",
  thrice: "Three times in one word, now a period flavor beside the plainer three times; its presence marks a voice reaching for older dress.",
  presently: "A relative word with two time readings, at this moment and in a short while; the neighbors, especially a future verb, lean the reading one way or the other.",
  deadline: "The point after which work counts as late; the name carries an older prison-yard line inside it, though the calendar reading is the living one.",
  generation: "A stretch of roughly twenty to thirty years, and the cohort of people who fill it; the word measures time against lives rather than calendars.",
  eon: "A stretch too large for calendars, borrowed from geology and ceremony; spelled aeon in British dress, it dwarfs the figures inside any scene.",
};

const unit = (
  display: string, scale: TimeScale, gloss: string,
  extra: Partial<EntrySpec> = {},
): EntrySpec => ({ display, kind: "unit", scale, gloss,
  plural: true, ...extra });

const daypart = (
  display: string, gloss: string, extra: Partial<EntrySpec> = {},
): EntrySpec => ({ display, kind: "daypart", gloss,
  plural: true, ...extra });

const calendar = (
  display: string, gloss: string, extra: Partial<EntrySpec> = {},
): EntrySpec => ({ display, kind: "calendar", gloss, ...extra });

const seasonWord = (
  display: string, gloss: string, extra: Partial<EntrySpec> = {},
): EntrySpec => ({ display, kind: "season", gloss,
  plural: true, ...extra });

const relative = (
  display: string, orientation: TimeOrientation, gloss: string,
  extra: Partial<EntrySpec> = {},
): EntrySpec => ({ display, kind: "relative", orientation, gloss,
  ...extra });

const frequency = (
  display: string, gloss: string, extra: Partial<EntrySpec> = {},
): EntrySpec => ({ display, kind: "frequency", gloss, ...extra });

const spanWord = (
  display: string, gloss: string, extra: Partial<EntrySpec> = {},
): EntrySpec => ({ display, kind: "span", gloss, ...extra });

const eraWord = (
  display: string, gloss: string, extra: Partial<EntrySpec> = {},
): EntrySpec => ({ display, kind: "era", gloss, plural: true,
  ...extra });

const phrase = (
  display: string, kind: TimeKind, gloss: string,
  extra: Partial<EntrySpec> = {},
): EntrySpec => ({ display, kind, gloss, ...extra });

const WEEKDAYS: readonly (readonly [string, string, readonly string[]])[] = [
  ["monday", "the first weekday in many work calendars, the day the working week opens", ["mon"]],
  ["tuesday", "the second weekday, named in old calendars for a war god", ["tue", "tues"]],
  ["wednesday", "the middle weekday, the week's hinge between its halves", ["wed"]],
  ["thursday", "the fourth weekday, named in old calendars for a thunder god", ["thu", "thur", "thurs"]],
  ["friday", "the last weekday in many work calendars, the week's closing gate", ["fri"]],
  ["saturday", "the first day of the common weekend, named for a harvest god", ["sat"]],
  ["sunday", "the second day of the common weekend, a rest day in many calendars", ["sun"]],
];

const MONTHS: readonly (readonly [string, string, readonly string[]])[] = [
  ["january", "the first month of the common calendar year, deep winter in the north", ["jan"]],
  ["february", "the shortest month of the common calendar, lengthened in leap years", ["feb"]],
  ["march", "the third month of the common calendar, when northern spring begins", ["mar"]],
  ["april", "the fourth month of the common calendar, of rain and first growth in the north", ["apr"]],
  ["may", "the fifth month of the common calendar, late spring in the north", []],
  ["june", "the sixth month of the common calendar, when northern summer begins", ["jun"]],
  ["july", "the seventh month of the common calendar, high summer in the north", ["jul"]],
  ["august", "the eighth month of the common calendar, late summer in the north", ["aug"]],
  ["september", "the ninth month of the common calendar, when northern autumn begins", ["sep", "sept"]],
  ["october", "the tenth month of the common calendar, of harvest and falling leaves", ["oct"]],
  ["november", "the eleventh month of the common calendar, late autumn in the north", ["nov"]],
  ["december", "the twelfth month of the common calendar, when northern winter begins", ["dec"]],
];

const CATALOG_SPECS: readonly EntrySpec[] = [
  // Units: measured stretches that stack
  unit("nanosecond", "instant",
    "a billionth of a second, a unit of computing and physics rather than daily life",
    { approxSeconds: 1e-9, durationLabel: "a billionth of a second",
      register: "technical" }),
  unit("microsecond", "instant",
    "a millionth of a second, the grain of high-speed measurement",
    { approxSeconds: 1e-6, durationLabel: "a millionth of a second",
      register: "technical" }),
  unit("millisecond", "instant",
    "a thousandth of a second, the unit of response times and reaction tests",
    { approxSeconds: 0.001, durationLabel: "a thousandth of a second",
      register: "technical" }),
  unit("second", "sub-day",
    "a sixtieth of a minute, the smallest unit on an ordinary clock face",
    { approxSeconds: 1, durationLabel: "one second",
      senseId: "unit", senseLabel: "unit of time",
      abbrev: ["sec", "secs"],
      temporalCues: ["wait", "per", "every", "few", "moment"] }),
  unit("minute", "sub-day",
    "a sixtieth of an hour, the unit appointments and cooking timers run on",
    { approxSeconds: 60, durationLabel: "sixty seconds",
      senseId: "unit", senseLabel: "unit of time",
      abbrev: ["min", "mins"],
      temporalCues: ["wait", "per", "every", "few", "moment"] }),
  unit("hour", "sub-day",
    "a twenty-fourth of a day, the unit shifts, journeys, and lessons are counted in",
    { approxSeconds: 3600, durationLabel: "sixty minutes",
      abbrev: ["hr", "hrs"] }),
  unit("day", "day",
    "one full turn of light and dark, or the calendar date that turn carries",
    { approxSeconds: 86400, durationLabel: "twenty-four hours",
      anchor: "calendar" }),
  unit("week", "week",
    "seven days counted together, the social cycle of work and rest",
    { approxSeconds: 604800, durationLabel: "seven days",
      anchor: "calendar", abbrev: ["wk", "wks"] }),
  unit("fortnight", "week",
    "fourteen nights counted as one stretch, two weeks in a single word",
    { approxSeconds: 1209600, durationLabel: "fourteen days",
      anchor: "calendar", register: "everyday" }),
  unit("month", "month",
    "one of the twelve named chapters of the calendar year, twenty-eight to thirty-one days long",
    { approxSeconds: 2592000,
      durationLabel: "a calendar month, 28 to 31 days",
      anchor: "calendar" }),
  unit("quarter", "month",
    "a fourth of a year in business and school calendars, three months counted together",
    { approxSeconds: 7776000, durationLabel: "three calendar months",
      anchor: "calendar", register: "formal",
      senseId: "three-months", senseLabel: "three months" }),
  unit("semester", "month",
    "half of an academic year, the stretch a course of study runs in",
    { approxSeconds: 15552000, durationLabel: "about six months",
      anchor: "calendar", register: "formal" }),
  unit("trimester", "month",
    "a third of a year, three months counted together in school and pregnancy calendars",
    { approxSeconds: 7776000, durationLabel: "three calendar months",
      anchor: "calendar", register: "technical" }),
  unit("year", "year",
    "one full turn of the calendar, three hundred sixty-five days or one more in a leap year",
    { approxSeconds: 31536000,
      durationLabel: "a calendar year, 365 or 366 days",
      anchor: "calendar", abbrev: ["yr", "yrs"] }),
  unit("decade", "multi-year",
    "ten years counted together, the bundle cultural eras are argued about in",
    { approxSeconds: 315360000, durationLabel: "ten years",
      anchor: "calendar" }),
  unit("generation", "lifetime",
    "roughly twenty to thirty years, the stretch between parents and their grown children",
    { approxSeconds: null,
      durationLabel: "roughly twenty to thirty years",
      precision: "bounded", anchor: "event" }),
  unit("century", "multi-year",
    "a hundred years counted together, the historian's largest ordinary bundle",
    { approxSeconds: 3153600000, durationLabel: "a hundred years",
      anchor: "calendar" }),
  unit("millennium", "deep",
    "a thousand years counted together, a span that carries ceremony and calendar talk",
    { approxSeconds: 31536000000, durationLabel: "a thousand years",
      anchor: "calendar", register: "formal", plural: "millennia",
      variants: ["millenniums"] }),
  unit("eon", "deep",
    "a stretch too large for calendars, borrowed from geology for the deepest time",
    { approxSeconds: null, durationLabel: "an immense stretch of years",
      precision: "vague", anchor: "none", register: "literary",
      variants: ["aeon", "aeons"] }),
  unit("moment", "instant",
    "a very short stretch, shorter than a minute in feeling and unmeasured on any clock",
    { approxSeconds: null, durationLabel: "a very short stretch",
      precision: "vague", anchor: "none", register: "everyday" }),
  unit("instant", "instant",
    "a point of time with no length in view, the moment something happens",
    { approxSeconds: null, durationLabel: "a point of time",
      precision: "vague", anchor: "none" }),
  unit("while", "sub-day",
    "an unmeasured stretch, as in wait a while; its length lives in the speaker's patience",
    { approxSeconds: null, durationLabel: "an unmeasured stretch",
      precision: "vague", anchor: "none", plural: false,
      senseId: "duration", senseLabel: "unmeasured stretch" }),
  unit("spell", "sub-day",
    "a stretch of weather or work, as in a dry spell or a spell at the oars",
    { approxSeconds: null, durationLabel: "a stretch of weather or work",
      precision: "vague", anchor: "none", register: "everyday",
      senseId: "stretch", senseLabel: "stretch" }),
  unit("stretch", "unspecified",
    "a continuous length of time, as in a long stretch without rain",
    { approxSeconds: null, durationLabel: "a continuous length of time",
      precision: "vague", anchor: "none", plural: "stretches",
      senseId: "duration", senseLabel: "continuous stretch" }),
  unit("interval", "unspecified",
    "the gap between two points or events, measured or merely felt",
    { approxSeconds: null, durationLabel: "the gap between two points",
      precision: "bounded", anchor: "event", register: "technical" }),
  unit("lifetime", "lifetime",
    "the whole length of a life, used as a measure for other stretches",
    { approxSeconds: null, durationLabel: "the length of a life",
      precision: "bounded", anchor: "event" }),
  unit("lifespan", "lifetime",
    "the expected length of a life or a thing's working life",
    { approxSeconds: null, durationLabel: "an expected length of life",
      precision: "bounded", anchor: "event", register: "technical" }),
  unit("time", "unspecified",
    "the general stuff clocks and calendars divide, named without any size attached",
    { approxSeconds: null, durationLabel: null,
      precision: "vague", anchor: "none", orientation: "neutral",
      senseId: "general", senseLabel: "time in general" }),
  unit("clock", "sub-day",
    "the instrument that shows the hour, named for the divisions it keeps",
    { approxSeconds: null, durationLabel: null,
      precision: "bounded", anchor: "clock", register: "everyday",
      senseId: "instrument", senseLabel: "time instrument" }),
  unit("watch", "sub-day",
    "the small clock worn on a wrist or carried in a pocket",
    { approxSeconds: null, durationLabel: null,
      precision: "bounded", anchor: "clock", register: "everyday",
      plural: "watches",
      senseId: "instrument", senseLabel: "time instrument" }),

  // Dayparts: named stretches of the turning day
  daypart("dawn", "the first light of the day, before the sun itself appears",
    { temporalCues: ["light", "broke", "breaking", "birds", "sky"] }),
  daypart("daybreak", "the moment daylight begins, the day's opening edge",
    { register: "literary" }),
  daypart("sunrise", "the moment the sun's edge clears the horizon, and the light around it",
    { temporalCues: ["sun", "horizon", "sky", "watched"] }),
  daypart("morning", "the stretch from waking or sunrise until noon, the day's first half",
    { temporalCues: ["breakfast", "coffee", "woke", "sun", "early"] }),
  daypart("morn", "the morning in older dress, kept in poetry and song",
    { register: "archaic", plural: false }),
  daypart("midmorning", "the middle of the morning, between breakfast and noon",
    { variants: ["mid-morning"] }),
  daypart("noon", "the middle of the day, twelve on the clock and the sun at its height",
    { scale: "instant", anchor: "clock", plural: false,
      temporalCues: ["twelve", "sun", "lunch", "high"] }),
  daypart("midday", "the middle stretch of the day, around noon and the strongest light",
    { temporalCues: ["sun", "heat", "lunch", "light"] }),
  daypart("afternoon", "the stretch from noon until evening, the day's second half",
    { temporalCues: ["tea", "sun", "late", "school"] }),
  daypart("evening", "the stretch around sunset and after, before full night",
    { temporalCues: ["dinner", "dusk", "lamps", "home"] }),
  daypart("dusk", "the fading light after sunset, before darkness settles",
    { temporalCues: ["light", "fading", "sky", "lamps"] }),
  daypart("twilight", "the soft half-light at either edge of the day, dawn or dusk",
    { register: "literary",
      temporalCues: ["light", "sky", "soft", "gray", "grey"] }),
  daypart("sunset", "the moment the sun's edge leaves the horizon, and the light around it",
    { temporalCues: ["sun", "horizon", "sky", "watched"] }),
  daypart("nightfall", "the arrival of darkness, the day's closing edge",
    { register: "literary" }),
  daypart("night", "the dark stretch between sunset and sunrise, the day's other half",
    { scale: "day", temporalCues: ["stars", "moon", "sleep", "dark"] }),
  daypart("midnight", "the middle of the night, twelve on the clock and the date's turning point",
    { scale: "instant", anchor: "clock", plural: false,
      temporalCues: ["twelve", "clock", "struck", "dark"] }),
  daypart("eve", "the evening, or the day before a named occasion",
    { register: "literary", senseId: "evening",
      senseLabel: "evening" }),
  daypart("daytime", "the lit stretch of the day, set against the night",
    { scale: "day", plural: false }),
  daypart("nighttime", "the dark stretch of the day, set against the daytime",
    { scale: "day", plural: false, variants: ["night-time"] }),
  daypart("bedtime", "the hour a household goes to bed, a domestic clock point",
    { scale: "instant", anchor: "event", register: "everyday",
      plural: false }),
  daypart("lunchtime", "the middle-of-the-day meal hour, a workplace clock point",
    { scale: "instant", anchor: "event", register: "everyday",
      plural: false }),
  daypart("overnight", "through the night, from evening until morning",
    { scale: "day", orientation: "duration", precision: "bounded",
      plural: false }),

  // Calendar: named slots in the repeating calendar
  ...WEEKDAYS.map(([display, gloss, abbrev]) => calendar(display, gloss, {
    plural: true, abbrev,
    temporalCues: ["morning", "afternoon", "evening", "night", "next", "last"],
  })),
  ...MONTHS.map(([display, gloss, abbrev]) => calendar(display, gloss, {
    scale: "month", plural: true, abbrev,
    senseId: "month", senseLabel: "month",
    temporalCues: ["early", "late", "mid", "first", "last"],
  })),
  calendar("weekday", "one of the working days of the week, Monday through Friday in many calendars",
    { plural: true }),
  calendar("weekend", "the rest days at the week's end, Saturday and Sunday in many calendars",
    { scale: "week", plural: true, register: "everyday",
      temporalCues: ["away", "plans", "long", "home"] }),
  calendar("workday", "a day given to work, set against rest days and holidays",
    { plural: true, register: "everyday" }),
  calendar("holiday", "a named day of rest or celebration in a calendar, or time away from work",
    { plural: true, senseId: "named-day", senseLabel: "named day",
      temporalCues: ["public", "bank", "national", "school"] }),
  calendar("birthday", "the yearly return of the date a person was born, kept with cake and cards",
    { scale: "year", plural: true, anchor: "event",
      register: "everyday",
      temporalCues: ["cake", "party", "cards", "happy", "turned"] }),
  calendar("anniversary", "the yearly return of a named date, a wedding or a founding kept in memory",
    { scale: "year", plural: true, anchor: "event",
      temporalCues: ["wedding", "years", "celebrated", "tenth"] }),
  calendar("deadline", "the point after which work counts as late, a calendar point with consequences",
    { scale: "instant", plural: true, anchor: "event",
      register: "everyday",
      temporalCues: ["met", "missed", "approaching", "friday", "midnight"] }),
  calendar("date", "a calendar day named by its month and number, a point that can be circled",
    { plural: true, senseId: "calendar-day",
      senseLabel: "calendar day",
      temporalCues: ["calendar", "circled", "due", "birth", "expiry"] }),
  calendar("payday", "the day wages arrive, a household calendar point",
    { scale: "week", plural: true, anchor: "event",
      register: "everyday" }),
  calendar("schoolday", "a day school is in session, set against weekends and breaks",
    { plural: true, register: "everyday",
      variants: ["school-day"] }),

  // Seasons: the year's large weather chapters
  seasonWord("spring", "the season of lengthening light and new growth, between winter and summer",
    { senseId: "season", senseLabel: "season",
      temporalCues: ["flowers", "bloom", "blossom", "rain", "lambs", "green"] }),
  seasonWord("summer", "the warmest season, of long light and high sun, between spring and autumn",
    { senseId: "season", senseLabel: "season",
      temporalCues: ["heat", "sun", "holidays", "beach", "long", "days"] }),
  seasonWord("autumn", "the season of shortening light and falling leaves, between summer and winter",
    { senseId: "season", senseLabel: "season", register: "literary",
      temporalCues: ["leaves", "harvest", "cool", "gold", "falling"] }),
  seasonWord("fall", "the autumn season in North American everyday use, named for falling leaves",
    { senseId: "season", senseLabel: "season", register: "everyday",
      temporalCues: ["leaves", "harvest", "semester", "colors", "colours"] }),
  seasonWord("winter", "the coldest season, of short light and long nights, between autumn and spring",
    { senseId: "season", senseLabel: "season",
      temporalCues: ["snow", "cold", "ice", "dark", "frost"] }),
  seasonWord("springtime", "the spring season named as a stretch, with its weather attached",
    { plural: false, register: "literary" }),
  seasonWord("summertime", "the summer season named as a stretch, with its weather attached",
    { plural: false, register: "literary" }),
  seasonWord("monsoon", "the season of heavy seasonal rains in South and Southeast Asia, and its winds",
    { temporalCues: ["rains", "rain", "winds", "season", "floods"] }),
  seasonWord("solstice", "the turning point of the year when the sun stands highest or lowest at noon",
    { scale: "day", precision: "calendrical", anchor: "sun",
      register: "technical",
      temporalCues: ["summer", "winter", "longest", "shortest", "sun"] }),
  seasonWord("equinox", "the turning point of the year when day and night stand equal in length",
    { scale: "day", precision: "calendrical", anchor: "sun",
      register: "technical",
      temporalCues: ["spring", "autumn", "day", "night", "equal"] }),
  seasonWord("season", "one of the year's named weather chapters, or a round of activity tied to them",
    { senseId: "weather-chapter", senseLabel: "weather chapter",
      temporalCues: ["rainy", "dry", "harvest", "hunting", "fishing", "growing"] }),
  seasonWord("harvest", "the season and work of gathering ripe crops, late summer into autumn",
    { anchor: "event", register: "everyday",
      temporalCues: ["crops", "grain", "fields", "gathered", "wheat"] }),
  seasonWord("off-season", "the stretch when a place or trade is quiet, set against its busy season",
    { plural: true, register: "everyday", head: "season" }),
  seasonWord("seasonal", "tied to a season or returning with one, as in seasonal work",
    { plural: false, precision: "habitual", anchor: "cycle" }),
  seasonWord("autumnal", "carrying the flavor of autumn, its light, colors, and cooling air",
    { plural: false, register: "literary" }),
  seasonWord("wintry", "carrying the flavor of winter, its cold, light, and bare branches",
    { plural: false, register: "literary", variants: ["wintery"] }),

  // Relative: anchored to the speaker's now or a neighbor event
  relative("now", "present",
    "the moment of speaking itself, the point every relative word measures from",
    { scale: "instant", precision: "relative" }),
  relative("today", "present",
    "the calendar day that contains the moment of speaking",
    { scale: "day", precision: "calendrical", plural: "todays" }),
  relative("tonight", "present",
    "the night that contains or follows the moment of speaking",
    { scale: "day", precision: "bounded", plural: false }),
  relative("tomorrow", "future",
    "the calendar day after today, the nearest named future",
    { scale: "day", precision: "calendrical", plural: "tomorrows",
      senseId: "next-day", senseLabel: "next day" }),
  relative("yesterday", "past",
    "the calendar day before today, the nearest named past",
    { scale: "day", precision: "calendrical", plural: "yesterdays",
      senseId: "previous-day", senseLabel: "previous day" }),
  relative("soon", "future",
    "in a short while from now, near without a named distance",
    { precision: "vague" }),
  relative("shortly", "future",
    "in a short while from now, the formal dress of soon",
    { precision: "vague", register: "formal" }),
  relative("later", "future",
    "at a point after the one in view, distance left open",
    { anchor: "event" }),
  relative("earlier", "past",
    "at a point before the one in view, distance left open",
    { anchor: "event" }),
  relative("beforehand", "past",
    "before the event in view, in preparation or in warning",
    { anchor: "event" }),
  relative("afterward", "future",
    "after the event in view, in its wake or its consequences",
    { anchor: "event", variants: ["afterwards"] }),
  relative("then", "neutral",
    "at the time in view, past or future, or next in sequence",
    { anchor: "event" }),
  relative("next", "future",
    "the nearest one ahead in time or sequence, as in next week or next in line",
    { anchor: "event", senseId: "upcoming", senseLabel: "upcoming" }),
  relative("last", "past",
    "the most recent one behind in time, as in last week or last night",
    { anchor: "event", senseId: "most-recent",
      senseLabel: "most recent" }),
  relative("recent", "past",
    "belonging to the near past, close enough to still matter",
    { precision: "vague" }),
  relative("recently", "past",
    "in the near past, at a distance the sentence leaves open",
    { precision: "vague" }),
  relative("currently", "present",
    "at the present stretch, as things stand while speaking",
    { register: "formal" }),
  relative("present", "present",
    "the current moment or era, set against past and future",
    { senseId: "present-time", senseLabel: "present time",
      temporalCues: ["past", "future", "day", "moment", "era", "time"] }),
  relative("presently", "present",
    "at this moment in one living reading, in a short while in another",
    { senseId: "present-now", senseLabel: "at this moment" }),
  relative("formerly", "past",
    "in an earlier stretch, when things stood otherwise",
    { register: "formal" }),
  relative("eventually", "future",
    "at some later point after a stretch of waiting or working",
    { precision: "vague" }),
  relative("someday", "future",
    "at an unnamed future point, held open by hope or vagueness",
    { precision: "vague", register: "everyday" }),
  relative("sometime", "neutral",
    "at an unnamed point, past or future, the moment left open",
    { precision: "vague", register: "everyday" }),
  relative("whenever", "neutral",
    "at whatever point suits or happens, the moment left to chance",
    { precision: "vague" }),
  relative("meanwhile", "present",
    "during the same stretch as the event in view, in parallel",
    { anchor: "event" }),
  relative("meantime", "present",
    "the stretch between now and a named point, as in in the meantime",
    { anchor: "event", precision: "bounded" }),
  relative("already", "past",
    "before now or before the expected point, sooner than the listener may think",
    {}),
  relative("yet", "future",
    "up to now in questions and negatives, as in not yet or has she left yet",
    { senseId: "up-to-now", senseLabel: "up to now",
      temporalCues: ["not", "has", "have", "left", "arrived", "ready"] }),
  relative("still", "present",
    "continuing up to now, as in still waiting or still raining",
    { senseId: "continuing", senseLabel: "continuing",
      temporalCues: ["waiting", "raining", "here", "alive", "working"] }),
  relative("ago", "past",
    "before now by the stretch named in front of it, as in three days ago",
    { anchor: "speaker-now" }),
  relative("henceforth", "future",
    "from this point forward, in formal and legal dress",
    { register: "formal" }),
  relative("hereafter", "future",
    "after this point, or in the life after death in older dress",
    { register: "formal" }),
  relative("nowadays", "present",
    "in the present era generally, set against how things used to stand",
    { scale: "multi-year", precision: "bounded",
      register: "everyday" }),
  relative("before", "past",
    "earlier than the point or event in view, as in before dinner",
    { anchor: "event", senseId: "earlier-than",
      senseLabel: "earlier than",
      temporalCues: ["dinner", "noon", "dark", "dawn", "then", "now"] }),
  relative("after", "future",
    "later than the point or event in view, as in after dinner",
    { anchor: "event", senseId: "later-than",
      senseLabel: "later than",
      temporalCues: ["dinner", "noon", "dark", "dawn", "then", "now"] }),
  relative("since", "past",
    "from a past point up to now, as in since morning or since the war",
    { anchor: "event", senseId: "from-point",
      senseLabel: "from a past point",
      temporalCues: ["morning", "then", "war", "childhood", "monday"] }),
  relative("until", "future",
    "up to the point or event in view, as in wait until dark",
    { anchor: "event", senseId: "up-to-point",
      senseLabel: "up to a point",
      temporalCues: ["dark", "dawn", "noon", "then", "now", "morning"] }),
  relative("during", "neutral",
    "throughout the stretch in view, as in during the night",
    { anchor: "event", precision: "bounded" }),
  relative("whilst", "neutral",
    "during the same stretch, the older dress of while",
    { anchor: "event", register: "archaic" }),
  relative("early", "neutral",
    "ahead of the usual or appointed point, as in early morning or early spring",
    { anchor: "event", senseId: "ahead-of-point",
      senseLabel: "ahead of the point",
      temporalCues: ["morning", "spring", "days", "hours", "riser"] }),
  relative("late", "neutral",
    "behind the usual or appointed point, as in late evening or running late",
    { anchor: "event", senseId: "behind-point",
      senseLabel: "behind the point",
      temporalCues: ["evening", "night", "running", "arrived", "hour"] }),
  relative("immediately", "present",
    "at once, with no stretch between the cue and the act",
    { scale: "instant" }),
  relative("instantly", "present",
    "at once, in the same instant as the cue",
    { scale: "instant" }),
  relative("current", "present",
    "belonging to the present stretch, as in the current year",
    { senseId: "present", senseLabel: "present",
      temporalCues: ["year", "month", "issue", "state", "situation"] }),
  relative("forthcoming", "future",
    "about to arrive or appear, as in a forthcoming book or wedding",
    { register: "formal" }),
  relative("upcoming", "future",
    "about to arrive, as in the upcoming weekend or election",
    { register: "everyday" }),
  relative("overdue", "past",
    "past the point when something was due, as in an overdue bill",
    { anchor: "event", senseId: "past-due", senseLabel: "past due",
      temporalCues: ["bill", "payment", "rent", "baby", "train"] }),

  // Frequency: how often wording
  frequency("always", "on every occasion, with no exceptions in view",
    { scale: "unbounded" }),
  frequency("usually", "on most occasions, the ordinary run of things", {}),
  frequency("often", "on many occasions, more than sometimes and less than usually",
    { variants: ["oft"] }),
  frequency("frequently", "on many occasions, the formal dress of often",
    { register: "formal" }),
  frequency("sometimes", "on some occasions and not others, the middle of the scale", {}),
  frequency("occasionally", "on scattered occasions, now and then rather than regularly", {}),
  frequency("rarely", "on few occasions, seldom enough to be remarked on", {}),
  frequency("seldom", "on few occasions, the older dress of rarely",
    { register: "literary" }),
  frequency("never", "on no occasion, with the whole stretch closed to the event",
    { scale: "unbounded" }),
  frequency("ever", "at any point in a stretch, mostly in questions and negatives",
    { senseId: "at-any-point", senseLabel: "at any point" }),
  frequency("again", "one more time, returning to an occasion already had",
    { senseId: "one-more-time", senseLabel: "one more time",
      temporalCues: ["once", "never", "tried", "said", "went"] }),
  frequency("once", "on one occasion, a single happening counted",
    { senseId: "one-occasion", senseLabel: "one occasion",
      temporalCues: ["only", "just", "twice", "again", "more", "day"] }),
  frequency("twice", "on two occasions, or two times the amount",
    { register: "everyday" }),
  frequency("thrice", "on three occasions, the older dress of three times",
    { register: "archaic" }),
  frequency("daily", "every day, or once in each day, as in a daily walk",
    { scale: "day", senseId: "every-day", senseLabel: "every day",
      temporalCues: ["walk", "routine", "dose", "life", "bread"] }),
  frequency("nightly", "every night, or once in each night, as in nightly prayers",
    { scale: "day" }),
  frequency("weekly", "every week, or once in each week, as in a weekly meeting",
    { scale: "week", senseId: "every-week", senseLabel: "every week",
      temporalCues: ["meeting", "shop", "visit", "report", "class"] }),
  frequency("monthly", "every month, or once in each month, as in a monthly bill",
    { scale: "month", senseId: "every-month",
      senseLabel: "every month",
      temporalCues: ["bill", "payment", "meeting", "rent", "report"] }),
  frequency("yearly", "every year, or once in each year, as in a yearly check",
    { scale: "year" }),
  frequency("annually", "every year in formal dress, as in interest paid annually",
    { scale: "year", register: "formal" }),
  frequency("annual", "returning every year, as in an annual festival or report",
    { scale: "year", senseId: "every-year", senseLabel: "every year",
      temporalCues: ["festival", "report", "meeting", "event", "salary"] }),
  frequency("hourly", "every hour, or once in each hour, as in hourly buses",
    { scale: "sub-day" }),
  frequency("biweekly", "every two weeks in one living reading, twice a week in another",
    { scale: "week", senseId: "every-two-weeks",
      senseLabel: "every two weeks" }),
  frequency("bimonthly", "every two months in one living reading, twice a month in another",
    { scale: "month", senseId: "every-two-months",
      senseLabel: "every two months" }),
  frequency("biennial", "every two years, as in a biennial festival or report",
    { scale: "multi-year", register: "formal",
      senseId: "every-two-years", senseLabel: "every two years",
      temporalCues: ["festival", "report", "election", "event"] }),
  frequency("semiannual", "twice in each year, as in semiannual payments",
    { scale: "year", register: "formal",
      variants: ["semi-annual"] }),
  frequency("regularly", "at even intervals, on a settled pattern of occasions", {}),
  frequency("repeatedly", "again and again, occasion after occasion", {}),
  frequency("constantly", "without pause or on nearly every occasion, the two readings close together",
    { scale: "unbounded" }),
  frequency("continually", "again and again with breaks between, as in continually interrupted", {}),
  frequency("continuously", "without any break at all, as in a river flowing continuously",
    { scale: "unbounded" }),
  frequency("periodically", "at intervals that return, as in periodically reviewed",
    { register: "technical" }),
  frequency("intermittently", "stopping and starting, on scattered stretches",
    { register: "technical" }),
  frequency("everyday", "belonging to ordinary days, as in everyday clothes; one word against every day",
    { scale: "day", register: "everyday",
      senseId: "ordinary-days", senseLabel: "ordinary days",
      temporalCues: ["routine", "morning", "walk", "bread"] }),

  // Span: sizing a stretch without measuring it
  spanWord("brief", "short in length of time, as in a brief visit or a brief silence",
    { scale: "sub-day", senseId: "short", senseLabel: "short in time",
      temporalCues: ["visit", "silence", "pause", "meeting", "moment"] }),
  spanWord("fleeting", "passing quickly and hard to hold, as in a fleeting glimpse",
    { scale: "instant", register: "literary" }),
  spanWord("momentary", "lasting a moment, as in a momentary pause or lapse",
    { scale: "instant" }),
  spanWord("temporary", "lasting a limited stretch, set against permanent",
    { precision: "bounded" }),
  spanWord("permanent", "lasting without a stated end, set against temporary",
    { scale: "unbounded" }),
  spanWord("eternal", "lasting forever, outside the reach of endings",
    { scale: "unbounded", register: "literary" }),
  spanWord("endless", "without an end in view, as in an endless afternoon",
    { scale: "unbounded" }),
  spanWord("timeless", "outside time or untouched by it, as in a timeless story",
    { scale: "unbounded", register: "literary" }),
  spanWord("perpetual", "continuing without pause or end, as in perpetual motion",
    { scale: "unbounded", register: "formal" }),
  spanWord("lasting", "continuing for a long stretch, as in a lasting peace",
    { scale: "multi-year" }),
  spanWord("lifelong", "lasting the whole of a life, as in a lifelong friendship",
    { scale: "lifetime" }),
  spanWord("short-lived", "lasting only a short stretch, as in a short-lived trend",
    { scale: "unspecified", head: null }),
  spanWord("long-lived", "lasting a long stretch, as in a long-lived species",
    { scale: "lifetime", head: null }),
  spanWord("long", "great in length of time, as in a long wait or a long winter",
    { senseId: "long-in-time", senseLabel: "long in time",
      temporalCues: ["wait", "winter", "day", "night", "time", "ago"] }),
  spanWord("short", "small in length of time, as in a short break or a short while",
    { senseId: "short-in-time", senseLabel: "short in time",
      temporalCues: ["break", "while", "time", "visit", "pause", "notice"] }),
  spanWord("fast", "moving or happening at high speed, as in a fast train or fast work",
    { senseId: "quick", senseLabel: "quick",
      temporalCues: ["train", "car", "work", "runner", "pace", "food"] }),
  spanWord("slow", "moving or happening at low speed, as in a slow train or a slow morning",
    { senseId: "unhurried-pace", senseLabel: "unhurried pace",
      temporalCues: ["train", "morning", "pace", "walk", "river"] }),
  spanWord("timely", "arriving at a fitting point, neither early nor late for its purpose",
    { orientation: "neutral", anchor: "event", register: "formal" }),
  spanWord("untimely", "arriving at an unfitting point, too early or too late for its purpose",
    { orientation: "neutral", anchor: "event", register: "literary" }),
  spanWord("punctual", "arriving at the appointed point, on the clock's terms",
    { orientation: "neutral", anchor: "clock", register: "formal" }),
  spanWord("perennial", "returning year after year, as in a perennial problem or favorite",
    { scale: "multi-year", orientation: "cyclical",
      precision: "habitual", anchor: "cycle",
      senseId: "returning-yearly", senseLabel: "returning yearly",
      temporalCues: ["problem", "favorite", "favourite", "question", "debate"] }),
  spanWord("year-round", "through the whole year without a seasonal break",
    { scale: "year", orientation: "cyclical", precision: "bounded",
      anchor: "cycle", head: "year" }),
  spanWord("part-time", "covering part of the ordinary working stretch, as in part-time work",
    { scale: "week", precision: "bounded", anchor: "cycle",
      register: "everyday" }),
  spanWord("full-time", "covering the whole ordinary working stretch, as in full-time work",
    { scale: "week", precision: "bounded", anchor: "cycle",
      register: "everyday" }),
  spanWord("real-time", "happening with no delay between event and report, as in real-time data",
    { scale: "instant", precision: "measured", anchor: "clock",
      register: "technical" }),
  spanWord("age-old", "existing for a very long stretch, as in an age-old custom",
    { scale: "multi-year", register: "literary", head: null }),
  spanWord("term", "a stretch with settled edges, as in a term of office or a prison term",
    { scale: "multi-year", precision: "bounded", anchor: "event",
      plural: true, senseId: "settled-stretch",
      senseLabel: "settled stretch",
      temporalCues: ["office", "prison", "years", "second", "first"] }),
  spanWord("phase", "one stage in a sequence of stretches, as in a phase of the project",
    { precision: "bounded", anchor: "event", plural: true,
      senseId: "stage", senseLabel: "stage",
      temporalCues: ["project", "first", "next", "building", "testing"] }),
  spanWord("cycle", "a round of events that returns to its start, as in a cycle of seasons",
    { orientation: "cyclical", precision: "bounded", anchor: "cycle",
      plural: true, senseId: "recurring-round",
      senseLabel: "recurring round",
      temporalCues: ["seasons", "life", "water", "sleep", "repeats"] }),

  // Era: large historical stretches and their flavor
  eraWord("era", "a large stretch marked by a ruler, a style, or a way of life",
    { temporalCues: ["new", "modern", "victorian", "jazz", "ended"] }),
  eraWord("age", "a large stretch named for its material or character, as in the Stone Age",
    { senseId: "historical-stretch", senseLabel: "historical stretch",
      temporalCues: ["stone", "iron", "bronze", "golden", "modern"] }),
  eraWord("epoch", "a stretch marked by a turning point, or the point itself in older use",
    { register: "formal" }),
  eraWord("period", "a stretch with edges, in history, art, or a life, as in a period of drought",
    { scale: "unspecified", senseId: "stretch",
      senseLabel: "stretch with edges",
      temporalCues: ["drought", "history", "art", "roman", "grace"] }),
  eraWord("antiquity", "the ancient past as a whole, especially the Greek and Roman worlds",
    { scale: "deep", plural: false, register: "literary" }),
  eraWord("prehistory", "the stretch before written records, known through remains",
    { scale: "deep", plural: false, register: "technical" }),
  eraWord("medieval", "belonging to the middle stretch of European history, roughly a thousand years",
    { plural: false, register: "formal" }),
  eraWord("ancient", "belonging to the distant past, or extremely old in everyday exaggeration",
    { scale: "deep", plural: false, senseId: "distant-past",
      senseLabel: "distant past",
      temporalCues: ["rome", "greece", "egypt", "history", "ruins", "world"] }),
  eraWord("modern", "belonging to the present or recent stretch, set against earlier ones",
    { orientation: "present", plural: false,
      senseId: "present-era", senseLabel: "present era",
      temporalCues: ["world", "life", "history", "times", "era", "day"] }),
  eraWord("contemporary", "belonging to the same stretch as the speaker or the subject",
    { orientation: "present", plural: "contemporaries",
      senseId: "same-time", senseLabel: "same time",
      temporalCues: ["art", "music", "writer", "accounts", "reports"] }),
  eraWord("bygone", "belonging to a past stretch now gone, as in bygone days",
    { plural: false, register: "literary" }),
  eraWord("yesteryear", "the past years gathered into one word, with nostalgia attached",
    { scale: "multi-year", plural: false, register: "literary" }),
  eraWord("primeval", "belonging to the earliest stretch of the world or a landscape",
    { scale: "deep", plural: false, register: "literary",
      variants: ["primaeval"] }),
  eraWord("primordial", "existing from the very beginning, before forms settled",
    { scale: "deep", plural: false, register: "technical" }),
  eraWord("renaissance", "the European revival of art and learning in the centuries after the medieval stretch",
    { plural: false, register: "formal", senseId: "historical-era",
      senseLabel: "historical era",
      temporalCues: ["art", "italy", "painting", "century", "europe"] }),
  eraWord("futuristic", "belonging to an imagined future stretch, in style or design",
    { orientation: "future", plural: false, register: "everyday" }),

  // Phrases: multiword time wording with settled shapes
  phrase("last night", "relative",
    "the night just past, the nearest named stretch behind now",
    { orientation: "past", scale: "day", precision: "bounded",
      register: "everyday" }),
  phrase("tomorrow morning", "relative",
    "the morning of the day after today, a near future stretch",
    { orientation: "future", scale: "sub-day", precision: "bounded",
      register: "everyday" }),
  phrase("tomorrow night", "relative",
    "the night of the day after today, a near future stretch",
    { orientation: "future", scale: "day", precision: "bounded",
      register: "everyday" }),
  phrase("yesterday morning", "relative",
    "the morning of the day before today, a near past stretch",
    { orientation: "past", scale: "sub-day", precision: "bounded",
      register: "everyday" }),
  phrase("this morning", "relative",
    "the morning of today, present or just past as the hour stands",
    { orientation: "present", scale: "sub-day", precision: "bounded",
      register: "everyday" }),
  phrase("this afternoon", "relative",
    "the afternoon of today, present or still ahead as the hour stands",
    { orientation: "present", scale: "sub-day", precision: "bounded",
      register: "everyday" }),
  phrase("this evening", "relative",
    "the evening of today, present or still ahead as the hour stands",
    { orientation: "present", scale: "sub-day", precision: "bounded",
      register: "everyday" }),
  phrase("every day", "frequency",
    "on each day without exception, two words set against the adjective everyday",
    { scale: "day", register: "everyday" }),
  phrase("all day", "span",
    "through the whole day from morning to evening",
    { scale: "day", precision: "bounded", anchor: "cycle",
      register: "everyday", approxSeconds: 86400,
      durationLabel: "the whole day" }),
  phrase("all night", "span",
    "through the whole night from evening to morning",
    { scale: "day", precision: "bounded", anchor: "cycle",
      register: "everyday", approxSeconds: 43200,
      durationLabel: "the whole night" }),
  phrase("long ago", "relative",
    "far behind now, at a distance the phrase leaves grand and open",
    { orientation: "past", scale: "multi-year", precision: "vague",
      register: "literary", head: "ago" }),
  phrase("from now on", "relative",
    "starting at now and continuing forward without a stated end",
    { orientation: "future", scale: "unbounded", precision: "vague",
      head: null }),
  phrase("sooner or later", "relative",
    "at some future point, certain in the speaker's telling, open in its distance",
    { orientation: "future", precision: "vague", head: null }),
  phrase("once upon a time", "relative",
    "the storyteller's opening, placing events in an unnamed past",
    { orientation: "past", scale: "multi-year", precision: "vague",
      register: "literary", head: "time" }),
  phrase("in the meantime", "relative",
    "during the stretch between now and the point in view",
    { orientation: "present", anchor: "event", precision: "bounded",
      head: "meantime" }),
  phrase("at the same time", "relative",
    "during the same stretch as the event in view, in parallel",
    { orientation: "present", anchor: "event", precision: "bounded",
      head: "time" }),
  phrase("for now", "relative",
    "for the present stretch, with change left open ahead",
    { orientation: "present", precision: "vague", head: null }),
  phrase("by now", "relative",
    "at or before the present moment, as an expectation measures it",
    { orientation: "present", head: null }),
  phrase("just now", "relative",
    "a moment ago, or at this very moment in some rooms",
    { orientation: "past", scale: "instant", precision: "vague",
      register: "everyday", head: "now" }),
  phrase("right now", "relative",
    "at this very moment, with emphasis on the present point",
    { orientation: "present", scale: "instant",
      register: "everyday", head: "now" }),
  phrase("right away", "relative",
    "at once, with no stretch between the cue and the act",
    { orientation: "present", scale: "instant",
      register: "everyday", head: null }),
  phrase("at once", "relative",
    "at the same moment, or immediately, as the neighbors decide",
    { orientation: "present", scale: "instant", head: null }),
  phrase("in advance", "relative",
    "before the point in view, ahead of a deadline or an arrival",
    { orientation: "past", anchor: "event", head: null }),
  phrase("ever since", "relative",
    "from a past point continuously up to now",
    { orientation: "past", anchor: "event", head: null }),
  phrase("day after day", "frequency",
    "on each following day without a break, routine or burden as told",
    { scale: "day", register: "literary" }),
  phrase("night after night", "frequency",
    "on each following night without a break, routine or burden as told",
    { scale: "day", register: "literary" }),
  phrase("time after time", "frequency",
    "on occasion after occasion, repeatedly and often wearily",
    { register: "literary", head: "time" }),
  phrase("again and again", "frequency",
    "repeatedly, occasion after occasion without settling",
    { register: "everyday", head: null }),
  phrase("now and then", "frequency",
    "occasionally, on scattered occasions rather than regularly",
    { register: "everyday", head: null }),
  phrase("once in a while", "frequency",
    "occasionally, on scattered occasions rather than regularly",
    { register: "everyday", head: "while" }),
  phrase("hardly ever", "frequency",
    "on almost no occasion, a step above never",
    { register: "everyday", head: "ever" }),
  phrase("new year", "calendar",
    "the turning of the calendar year, and the celebration around it",
    { scale: "year", precision: "calendrical", anchor: "calendar",
      register: "everyday", head: "year" }),
  phrase("leap year", "calendar",
    "a year of three hundred sixty-six days, with an extra day in February",
    { scale: "year", precision: "calendrical", anchor: "calendar",
      head: "year" }),
  phrase("leap day", "calendar",
    "the extra February day that a leap year carries",
    { scale: "day", precision: "calendrical", anchor: "calendar",
      head: "day" }),
  phrase("golden hour", "daypart",
    "the warm-lit stretch after sunrise or before sunset, prized by photographers",
    { register: "everyday", head: "hour" }),
  phrase("blue hour", "daypart",
    "the deep-blue half-light just before sunrise or after sunset",
    { register: "literary", head: "hour" }),
  phrase("small hours", "daypart",
    "the hours after midnight before dawn, when most of a town sleeps",
    { register: "literary", head: "hour" }),
  phrase("witching hour", "daypart",
    "the midnight stretch of folklore, when uncanny things are said to stir",
    { scale: "instant", register: "literary", head: "hour" }),
  phrase("high noon", "daypart",
    "the middle of the day at its fullest light, with a showdown flavor in stories",
    { scale: "instant", anchor: "clock", head: "noon" }),
  phrase("dead of night", "daypart",
    "the deepest, quietest stretch of the night",
    { register: "literary", head: "night" }),
  phrase("rainy season", "season",
    "the stretch of the year when heavy rains return in tropical calendars",
    { head: "season" }),
  phrase("dry season", "season",
    "the stretch of the year when rains hold off in tropical calendars",
    { head: "season" }),
  phrase("peak season", "season",
    "the busiest stretch of a trade or a place's year",
    { register: "everyday", head: "season" }),
  phrase("growing season", "season",
    "the stretch of the year when crops and gardens grow",
    { head: "season" }),
  phrase("olden days", "era",
    "the past gathered into a warm, vague stretch, as stories tell it",
    { scale: "multi-year", precision: "vague", register: "literary",
      head: "day" }),
  phrase("middle ages", "era",
    "the medieval stretch of European history, roughly a thousand years",
    { scale: "multi-year", precision: "bounded", register: "formal",
      head: "age" }),
  phrase("stone age", "era",
    "the deep stretch when tools were made of stone, before metal working",
    { scale: "deep", precision: "bounded", register: "technical",
      head: "age" }),
  phrase("bronze age", "era",
    "the stretch when bronze was the leading material for tools and weapons",
    { scale: "deep", precision: "bounded", register: "technical",
      head: "age" }),
  phrase("iron age", "era",
    "the stretch when iron working spread, after the Bronze Age in many regions",
    { scale: "deep", precision: "bounded", register: "technical",
      head: "age" }),
  phrase("dark ages", "era",
    "an older label for the early medieval stretch, carrying a judgment modern historians qualify",
    { scale: "multi-year", precision: "bounded", head: "age" }),
  phrase("around the clock", "span",
    "through day and night without a break, as in care around the clock",
    { scale: "day", orientation: "duration", precision: "bounded",
      anchor: "clock", register: "everyday", head: "clock",
      variants: ["round the clock"] }),
  phrase("behind schedule", "relative",
    "later than the planned point, as a journey or a project runs",
    { orientation: "past", anchor: "event", register: "everyday",
      head: null }),
  phrase("ahead of schedule", "relative",
    "earlier than the planned point, as a journey or a project runs",
    { orientation: "future", anchor: "event", register: "everyday",
      head: null }),
];

// ---------------------------------------------------------------------------
// Catalog building
// ---------------------------------------------------------------------------

function pluralOf(display: string): string {
  if (/(?:s|x|z|ch|sh)$/.test(display)) return `${display}es`;
  if (/[^aeiou]y$/.test(display)) return `${display.slice(0, -1)}ies`;
  return `${display}s`;
}

const KNOWN_DISPLAYS = new Set(CATALOG_SPECS.map((s) => s.display));

function buildEntry(spec: EntrySpec): TimeCatalogEntry {
  const defaults = KIND_DEFAULTS[spec.kind];
  const orientation = spec.orientation ?? defaults.orientation;
  const scale = spec.scale ?? defaults.scale;
  const precision = spec.precision ?? defaults.precision;
  const anchor = spec.anchor ?? defaults.anchor;
  const register = spec.register ?? "neutral";
  const components = spec.display.split(/[\s-]+/).filter(Boolean);
  const lastPiece = components[components.length - 1] ?? spec.display;
  const headForm = spec.head !== undefined
    ? spec.head
    : components.length > 1 && KNOWN_DISPLAYS.has(lastPiece)
      ? lastPiece
      : components.length > 1 && KNOWN_DISPLAYS.has(pluralOf(lastPiece).replace(/s$/, ""))
        ? lastPiece.replace(/s$/, "")
        : null;
  const variants = new Set<string>(spec.variants ?? []);
  if (spec.plural === true && components.length === 1) {
    variants.add(pluralOf(spec.display));
  } else if (typeof spec.plural === "string") {
    variants.add(spec.plural);
  }
  for (const abbr of spec.abbrev ?? []) variants.add(abbr);
  const temporalSense: TimeSense = {
    id: spec.senseId ?? "temporal",
    label: spec.senseLabel ?? "time reading",
    gloss: spec.gloss,
    cues: spec.display === "everyday"
      ? [...(spec.temporalCues ?? [])]
      : [...TIME_CUES, ...(spec.temporalCues ?? [])],
    temporal: true,
  };
  const senses = [temporalSense, ...(OTHER_SENSES[spec.display] ?? [])];
  const note = spec.note ?? CUSTOM_NOTES[spec.display] ??
    `A ${spec.kind} word facing ${orientation}, at ${scale} scale ` +
    `with ${precision} precision, met most often in ${register} ` +
    `rooms; its neighbors in a sentence settle how firmly it ` +
    `places or sizes the stretch in view.`;
  return {
    id: slug(spec.display),
    display: spec.display,
    variants: [...variants],
    abbreviations: spec.abbrev ?? [],
    kind: spec.kind,
    orientation,
    scale,
    precision,
    anchor,
    register,
    components,
    headForm,
    approxSeconds: spec.approxSeconds ?? null,
    durationLabel: spec.durationLabel ?? null,
    gloss: spec.gloss,
    senses,
    note,
    ...(senses.length > 1
      ? {
          ambiguityNote:
            `One spelling, ${senses.length} readings: ` +
            `${senses.map((s) => s.label).join(", ")}. ` +
            "Nearby words lean the reading; the candidates stay open in the counts.",
        }
      : {}),
  };
}

/** The authored catalog of time wording. */
export const TIME_CATALOG: readonly TimeCatalogEntry[] =
  CATALOG_SPECS.map(buildEntry);

// ---------------------------------------------------------------------------
// Catalog access
// ---------------------------------------------------------------------------

/** Lowercase, unify apostrophes and hyphens: "Last-Night" -> "last night". */
export function normalizeTimeForm(raw: string): string {
  return raw.trim().toLowerCase().replace(/[’]/g, "'")
    .replace(/[-_]+/g, " ").replace(/\s+/g, " ");
}

const CATALOG_BY_KEY = new Map<string, TimeCatalogEntry>();
for (const item of TIME_CATALOG) {
  for (const form of [item.display, ...item.variants]) {
    const key = normalizeTimeForm(form);
    if (!CATALOG_BY_KEY.has(key)) CATALOG_BY_KEY.set(key, item);
  }
}

/**
 * Catalog entry for a single catalogued spelling, or null.
 * Quantity phrases ("three days ago"), clock forms, and
 * candidate compounds ("ember-night") are read by
 * findTimeForms / parseTimeSurface, not by this lookup.
 * A trailing possessive is set aside: "yesterday's" finds
 * yesterday.
 */
export function timeCatalogEntry(form: string): TimeCatalogEntry | null {
  const key = normalizeTimeForm(form).replace(/'s$/, "");
  if (!key) return null;
  return CATALOG_BY_KEY.get(key) ?? null;
}

export function timesByKind(kind: TimeKind): TimeCatalogEntry[] {
  return TIME_CATALOG.filter((item) => item.kind === kind);
}

export function timesByOrientation(
  orientation: TimeOrientation,
): TimeCatalogEntry[] {
  return TIME_CATALOG.filter((item) => item.orientation === orientation);
}

export function timesByScale(scale: TimeScale): TimeCatalogEntry[] {
  return TIME_CATALOG.filter((item) => item.scale === scale);
}

export function timesByRegister(
  register: TimeRegister,
): TimeCatalogEntry[] {
  return TIME_CATALOG.filter((item) => item.register === register);
}

export function timesByPrecision(
  precision: TimePrecision,
): TimeCatalogEntry[] {
  return TIME_CATALOG.filter((item) => item.precision === precision);
}

export function timesByAnchor(anchor: TimeAnchor): TimeCatalogEntry[] {
  return TIME_CATALOG.filter((item) => item.anchor === anchor);
}

/** Entries carrying more than one reading candidate. */
export function ambiguousTimes(): TimeCatalogEntry[] {
  return TIME_CATALOG.filter((item) => item.senses.length > 1);
}

/** Phrases built on one head time word ("night", "season", "age"). */
export function phrasesWith(headForm: string): TimeCatalogEntry[] {
  const head = normalizeTimeForm(headForm);
  return TIME_CATALOG.filter(
    (item) => item.components.length > 1 && item.headForm === head,
  );
}

/** Entries at or above one scale neighborhood, smallest first. */
export function timesAtLeastScale(scale: TimeScale): TimeCatalogEntry[] {
  const rank = TIME_SCALE_RANK[scale];
  return TIME_CATALOG
    .filter((item) => TIME_SCALE_RANK[item.scale] >= rank &&
      item.scale !== "unspecified")
    .sort((a, b) => TIME_SCALE_RANK[a.scale] - TIME_SCALE_RANK[b.scale]);
}

// ---------------------------------------------------------------------------
// Surface classification
// ---------------------------------------------------------------------------

export interface TimeSurface {
  surface: string;
  normalized: string;
  formStyle: TimeFormStyle;
  /** Letter or digit pieces in the surface ("last night" -> 2). */
  pieceCount: number;
  isHyphenated: boolean;
  isPlural: boolean;
  isPossessive: boolean;
  /** Abbreviation in use ("Jan", "hr"), else null. */
  abbreviation: string | null;
}

const CLOCK_SURFACE = /^\d{1,2}:\d{2}(?::\d{2})?$/;
const SLASH_DATE_SURFACE = /^\d{1,2}\/\d{1,2}(?:\/\d{2,4})?$/;
const MERIDIEM_SURFACE = /^(?:a\.m\.|p\.m\.|am|pm)$/i;
const QUANTITY_WORDS: ReadonlySet<string> = new Set([
  "a", "an", "one", "two", "three", "four", "five", "six",
  "seven", "eight", "nine", "ten", "eleven", "twelve",
  "thirteen", "fourteen", "fifteen", "sixteen", "seventeen",
  "eighteen", "nineteen", "twenty", "thirty", "forty",
  "fifty", "sixty", "seventy", "eighty", "ninety", "hundred",
  "thousand", "half", "quarter", "every", "each", "per",
  "about", "around", "nearly", "almost", "exactly",
]);

const DERIVED_FORMS: Readonly<Record<string, string>> = {
  seasonally: "seasonal", momentarily: "momentary",
  temporarily: "temporary", permanently: "permanent",
  eternally: "eternal", contemporaneously: "contemporary",
  annually: "annual", nightly: "night", daily: "day",
  weekly: "week", monthly: "month", yearly: "year",
  hourly: "hour",
};

/** Classify how a time surface is dressed, without valuing it. */
export function classifyTimeSurface(surface: string): TimeSurface {
  const trimmed = surface.trim();
  const pieces = trimmed.toLowerCase().split(/[\s-]+/).filter(Boolean);
  const first = pieces[0] ?? "";
  const last = pieces[pieces.length - 1] ?? "";
  const entry = timeCatalogEntry(trimmed);
  const isPossessive = /'s$/i.test(trimmed) ||
    /’s$/i.test(trimmed);
  const baseEntry = entry ?? timeCatalogEntry(last.replace(/'s$/, ""));
  const isPlural = baseEntry !== null && pieces.length >= 1 &&
    normalizeTimeForm(last.replace(/'s$/, "")) !==
      normalizeTimeForm(baseEntry.display.split(/[\s-]+/).pop() ?? "") &&
    baseEntry.variants.some(
      (v) => normalizeTimeForm(v) === normalizeTimeForm(last));
  const abbreviation = baseEntry !== null &&
      baseEntry.abbreviations.some(
        (a) => a.toLowerCase() === last.replace(/\.$/, ""))
    ? trimmed.replace(/\.$/, "")
    : null;
  const formStyle: TimeFormStyle =
    CLOCK_SURFACE.test(trimmed) ||
      ((first === "half" || first === "quarter") &&
        (pieces[1] === "past" || pieces[1] === "to")) ||
      (pieces.length === 2 && /^\d{1,2}$/.test(first) &&
        MERIDIEM_SURFACE.test(last)) ||
      last === "o'clock"
      ? "clock"
      : SLASH_DATE_SURFACE.test(trimmed) ||
          (pieces.length >= 2 && entry === null &&
            ((timeCatalogEntry(first)?.kind === "calendar" &&
              /^\d/.test(last)) ||
             (/^\d/.test(first) &&
              timeCatalogEntry(last)?.kind === "calendar")))
        ? "date"
        : /^\d{4}$/.test(trimmed)
          ? "year-candidate"
          : /^\d{4}s$/.test(trimmed) || /^'\d{2}s$/.test(trimmed)
            ? "decade-candidate"
            : pieces.length > 1 &&
                (QUANTITY_WORDS.has(first) || /^\d/.test(first))
              ? "quantity-phrase"
              : isPossessive && pieces.length === 1
                ? "possessive"
                : abbreviation !== null && pieces.length === 1
                  ? "abbreviation"
                  : pieces.length === 1 && first in DERIVED_FORMS &&
                      entry === null
                    ? "derived"
                    : isPlural && pieces.length === 1
                      ? "plural"
                      : pieces.length <= 1
                        ? "plain-word"
                        : /-/.test(trimmed) && !/\s/.test(trimmed)
                          ? "hyphenated-compound"
                          : "spaced-phrase";
  return {
    surface: trimmed,
    normalized: normalizeTimeForm(trimmed),
    formStyle,
    pieceCount: pieces.length,
    isHyphenated: /[a-z0-9]-[a-z0-9]/i.test(trimmed),
    isPlural,
    isPossessive,
    abbreviation,
  };
}

// ---------------------------------------------------------------------------
// Caller lexicon: the writer's own time words win
// ---------------------------------------------------------------------------

export interface TimeLexiconEntry {
  /** Surface form as the writer writes it, e.g. "moonspan". */
  form: string;
  kind: TimeKind;
  orientation: TimeOrientation;
  scale: TimeScale;
  register: TimeRegister;
  precision?: TimePrecision;
  anchor?: TimeAnchor;
  /** The writer's own note about the form. */
  note?: string;
}

const LEXICON_KINDS = new Set<string>(TIME_KINDS);
const LEXICON_ORIENTATIONS = new Set<string>(TIME_ORIENTATIONS);
const LEXICON_SCALES = new Set<string>(TIME_SCALES);
const LEXICON_REGISTERS = new Set<string>(TIME_REGISTERS);
const LEXICON_PRECISIONS = new Set<string>(TIME_PRECISIONS);
const LEXICON_ANCHORS = new Set<string>(TIME_ANCHORS);

/**
 * Validate untrusted caller-lexicon data (saved JSON, imports).
 * Malformed rows are dropped, never repaired into guesses;
 * duplicate forms keep the first row, as the writer listed them.
 */
export function sanitizeTimeLexicon(raw: unknown): TimeLexiconEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: TimeLexiconEntry[] = [];
  for (const row of raw) {
    if (typeof row !== "object" || row === null) continue;
    const r = row as Record<string, unknown>;
    const form = typeof r.form === "string" ? r.form.trim() : "";
    if (!form || form.length > 40) continue;
    const key = normalizeTimeForm(form);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push({
      form,
      kind: LEXICON_KINDS.has(r.kind as string)
        ? (r.kind as TimeKind)
        : "relative",
      orientation: LEXICON_ORIENTATIONS.has(r.orientation as string)
        ? (r.orientation as TimeOrientation)
        : "neutral",
      scale: LEXICON_SCALES.has(r.scale as string)
        ? (r.scale as TimeScale)
        : "unspecified",
      register: LEXICON_REGISTERS.has(r.register as string)
        ? (r.register as TimeRegister)
        : "neutral",
      ...(LEXICON_PRECISIONS.has(r.precision as string)
        ? { precision: r.precision as TimePrecision } : {}),
      ...(LEXICON_ANCHORS.has(r.anchor as string)
        ? { anchor: r.anchor as TimeAnchor } : {}),
      ...(typeof r.note === "string" && r.note.trim()
        ? { note: r.note.trim().slice(0, 240) } : {}),
    });
    if (out.length >= 500) break;
  }
  return out;
}

export interface TimeOptions {
  /** The writer's own time words; they win over the catalog. */
  lexicon?: readonly TimeLexiconEntry[];
  /**
   * Caller knowledge resolving an ambiguous spelling in this
   * text: normalized form -> sense id or sense label. A lean
   * the caller asserts, recorded as theirs.
   */
  knownSenses?: Readonly<Record<string, string>>;
  /** Include candidate forms (ember-night, bare years). Default true. */
  includeCandidates?: boolean;
  /**
   * Include ambiguous candidates whose time reading is one of
   * several ("spring water", "march to the door"). Default
   * true, counted apart; false leaves only settled forms and
   * ambiguous forms whose construction settles the reading
   * ("in spring", "three days").
   */
  includeAmbiguousCandidates?: boolean;
}

// ---------------------------------------------------------------------------
// Tokenizing a passage
// ---------------------------------------------------------------------------

export interface TimeToken {
  text: string;
  normalized: string;
  start: number;
  end: number;
  lineIndex: number;
  sentenceIndex: number;
  sentenceInitial: boolean;
  capitalized: boolean;
  isAllCaps: boolean;
  isDigitForm: boolean;
  /** Lowercase hyphen pieces ("day-long" -> ["day", "long"]). */
  pieces: string[];
}

/**
 * Word and digit tokens with offsets. Clock dress stays whole
 * (9:30), slash dates stay whole (12/05), meridiems stay whole
 * (a.m.), and hyphenated words stay whole (day-long,
 * three-year-old), because the punctuation is the evidence.
 * Sentence indexes are a reading aid read off terminal
 * punctuation in the gaps; a meridiem's periods do not end a
 * sentence here because the token carries them inside itself.
 */
export function tokenizeTimeText(text: string): TimeToken[] {
  const tokens: TimeToken[] = [];
  const lineStarts = [0];
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === "\n") lineStarts.push(i + 1);
  }
  const lineOf = (offset: number): number => {
    let lo = 0;
    let hi = lineStarts.length - 1;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (lineStarts[mid] <= offset) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  };
  const pattern =
    /[aApP]\.[mM]\.|\d{1,2}:\d{2}(?::\d{2})?|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|['’]\d{2}s|\d+(?:[.,]\d+)?(?:st|nd|rd|th|s)?|[A-Za-z]+(?:[-'’][A-Za-z]+)*/g;
  let match: RegExpExecArray | null;
  let sentenceIndex = 0;
  let previousEnd = 0;
  while ((match = pattern.exec(text)) !== null) {
    const gap = text.slice(previousEnd, match.index);
    const sentenceInitial = tokens.length === 0 ||
      /[.!?]["'’”)\]]*\s/.test(gap) || /\n\s*\n/.test(gap);
    if (tokens.length > 0 && sentenceInitial) sentenceIndex += 1;
    const isDigitForm = /^['’]?\d/.test(match[0]);
    tokens.push({
      text: match[0],
      normalized: match[0].toLowerCase().replace(/[’]/g, "'"),
      start: match.index,
      end: match.index + match[0].length,
      lineIndex: lineOf(match.index),
      sentenceIndex,
      sentenceInitial,
      capitalized: /^[A-Z]/.test(match[0]),
      isAllCaps: /^[A-Z]{2,}$/.test(match[0].replace(/-/g, "")),
      isDigitForm,
      pieces: isDigitForm
        ? [match[0].toLowerCase()]
        : match[0].toLowerCase().replace(/[’]/g, "'").split("-"),
    });
    previousEnd = match.index + match[0].length;
  }
  return tokens;
}

// ---------------------------------------------------------------------------
// Occurrences in a passage
// ---------------------------------------------------------------------------

export interface TimeLean {
  /** Sense id the evidence leans toward, or null when open. */
  leaningSenseId: string | null;
  source: "caller-knowledge" | "construction" | "cue-words" | "open";
  /** Cue words counted near the form, per sense id. */
  cueCounts: Readonly<Record<string, number>>;
}

/** Where the time form sits in its clause, as a candidate reading. */
export type TimeRole =
  | "prepositional-phrase"
  | "attributive-candidate"
  | "adverbial-candidate"
  | "standalone";

export const TIME_ROLES: readonly TimeRole[] = [
  "prepositional-phrase", "attributive-candidate",
  "adverbial-candidate", "standalone",
];

export interface TimeOccurrence {
  surface: string;
  normalized: string;
  display: string;
  start: number;
  end: number;
  lineIndex: number;
  sentenceIndex: number;
  sentenceInitial: boolean;
  tokenIndexStart: number;
  /** Exclusive token index after the occurrence. */
  tokenIndexEnd: number;
  kind: TimeKind;
  orientation: TimeOrientation;
  scale: TimeScale;
  precision: TimePrecision;
  anchor: TimeAnchor;
  register: TimeRegister | null;
  components: readonly string[];
  headForm: string | null;
  /** Modifier pieces attached ("early", "late"), in order. */
  modifiers: readonly string[];
  formStyle: TimeFormStyle;
  /** True when the catalog or the caller's lexicon knows the form. */
  known: boolean;
  /** Why an unknown form was flagged; null for known forms. */
  candidateReason: string | null;
  entryId: string | null;
  gloss: string;
  senses: readonly TimeSense[];
  ambiguous: boolean;
  capitalized: boolean;
  /** Capitalized mid-sentence spelling that also serves as a name. */
  properNameCandidate: boolean;
  isHyphenated: boolean;
  /** Abbreviation in use ("Jan", "hr"), else null. */
  abbreviation: string | null;
  /** Quantity in a quantity phrase ("three days" -> 3), else null. */
  quantityValue: number | null;
  /** Head unit of a quantity phrase ("three days" -> "day"), else null. */
  quantityUnit: string | null;
  /**
   * Approximate length in seconds where a quantity and a unit
   * settle one; calendar units make this a neighborhood.
   */
  approxDurationSeconds: number | null;
  durationCertainty: "settled" | "approximate" | "none";
  exactness: TimeExactness;
  /** Marker wording that pinned the exactness, when present. */
  exactnessMarker: string | null;
  clockHour: number | null;
  clockMinute: number | null;
  meridiem: "am" | "pm" | null;
  /** Minutes since midnight, when the meridiem or 24-hour dress settles it. */
  minutesSinceMidnight: number | null;
  dateMonth: number | null;
  dateDay: number | null;
  dateYear: number | null;
  /** True for slash dates, whose month/day order stays open. */
  dateOrderAmbiguous: boolean;
  /** Year value for year and decade candidates, else null. */
  yearValue: number | null;
  /** True when the construction itself leans the time reading. */
  temporalConstruction: boolean;
  role: TimeRole;
  precedingWord: string | null;
  followingWord: string | null;
  /** Ambiguity reading; null when the form has one active sense. */
  lean: TimeLean | null;
}

// ---------------------------------------------------------------------------
// Finding forms in a passage
// ---------------------------------------------------------------------------

interface PieceRef {
  word: string;
  tokenIndex: number;
  start: number;
  end: number;
}

function pieceRefs(text: string, tokens: TimeToken[]): PieceRef[] {
  const pieces: PieceRef[] = [];
  tokens.forEach((token, tokenIndex) => {
    if (token.isDigitForm || token.pieces.length <= 1) {
      pieces.push({ word: token.normalized.replace(/\.$/, ""),
        tokenIndex, start: token.start, end: token.end });
      return;
    }
    let cursor = 0;
    for (const part of token.pieces) {
      const at = token.normalized.indexOf(part, cursor);
      pieces.push({ word: part, tokenIndex,
        start: token.start + at, end: token.start + at + part.length });
      cursor = at + part.length + 1;
    }
    void text;
  });
  return pieces;
}

const MONTH_NUMBER: Readonly<Record<string, number>> = {
  january: 1, february: 2, march: 3, april: 4, may: 5,
  june: 6, july: 7, august: 8, september: 9, october: 10,
  november: 11, december: 12,
};

const NUMBER_WORD_VALUE: Readonly<Record<string, number>> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11,
  twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
  sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60,
  seventy: 70, eighty: 80, ninety: 90,
};

const ORDINAL_WORD_VALUE: Readonly<Record<string, number>> = {
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5,
  sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10,
  eleventh: 11, twelfth: 12, thirteenth: 13, fourteenth: 14,
  fifteenth: 15, sixteenth: 16, seventeenth: 17,
  eighteenth: 18, nineteenth: 19, twentieth: 20,
  thirtieth: 30,
};

/** Heads an article alone can size ("a week", "a while"). */
const ARTICLE_HEADS: ReadonlySet<string> = new Set([
  "second", "minute", "hour", "day", "week", "fortnight",
  "month", "year", "decade", "century", "millennium", "eon",
  "moment", "while", "lifetime", "morning", "afternoon",
  "evening", "night", "dawn", "dusk", "weekend", "holiday",
  "birthday", "anniversary", "deadline", "summer", "winter",
  "autumn", "solstice", "equinox", "era", "epoch",
]);

/**
 * Heads whose other readings a quantity or determiner does
 * not settle ("three dates", "next period"). The form is
 * still counted; the candidates stay open.
 */
const WEAK_HEADS: ReadonlySet<string> = new Set([
  "date", "period", "spring", "fall", "season", "age",
  "term", "phase", "cycle", "quarter", "generation",
  "moment", "instant", "spell", "watch", "clock", "second",
  "minute",
]);

const DETERMINER_WEAK_HEADS: ReadonlySet<string> = new Set([
  "date", "period", "age", "term", "phase", "cycle",
  "quarter", "generation", "moment", "instant", "spell",
  "watch", "clock", "second", "minute",
]);

const HEAD_KINDS: ReadonlySet<TimeKind> = new Set([
  "unit", "daypart", "calendar", "season", "era",
]);

const PREPOSITIONS: ReadonlySet<string> = new Set([
  "in", "on", "at", "by", "until", "since", "during", "for",
  "from", "before", "after", "through", "throughout", "over",
]);

const MODIFIERS: ReadonlySet<string> = new Set([
  "early", "late", "long", "brief", "short", "deep",
]);

interface FinderContext {
  text: string;
  tokens: TimeToken[];
  pieces: PieceRef[];
  pieceIndexByToken: ReadonlyMap<number, number>;
  options: TimeOptions;
  lexicon: readonly TimeLexiconEntry[];
  lexiconPhrases: readonly {
    words: readonly string[];
    entry: TimeLexiconEntry;
  }[];
}

function wordOf(token: TimeToken | undefined): string | null {
  if (!token) return null;
  return token.pieces[token.pieces.length - 1] ?? token.normalized;
}

function firstWordOf(token: TimeToken | undefined): string | null {
  if (!token) return null;
  return token.pieces[0] ?? token.normalized;
}

function cueWords(
  ctx: FinderContext, tokenStart: number, tokenEnd: number,
): string[] {
  const words: string[] = [];
  const from = Math.max(0, tokenStart - 6);
  const to = Math.min(ctx.tokens.length, tokenEnd + 6);
  for (let i = from; i < to; i += 1) {
    if (i >= tokenStart && i < tokenEnd) continue;
    for (const piece of ctx.tokens[i].pieces) {
      words.push(piece.replace(/'s$/, ""));
    }
  }
  return words;
}

function activeSenses(
  rawSenses: readonly TimeSense[],
  surfaceWord: string,
  capitalized: boolean,
  sentenceInitial: boolean,
  preceding: string | null,
  following: string | null,
  cues: readonly string[],
): TimeSense[] {
  return rawSenses.filter((item) => {
    if (item.surfaces && !item.surfaces.includes(surfaceWord)) {
      return false;
    }
    if (item.capitalization === "lowercase" &&
        capitalized && !sentenceInitial) {
      return false;
    }
    if (item.capitalization === "capitalized" &&
        !capitalized && !sentenceInitial) {
      return false;
    }
    if (item.gate) {
      const gate = item.gate;
      if (gate.preceding &&
          !(preceding !== null && gate.preceding.includes(preceding))) {
        return false;
      }
      if (gate.following &&
          !(following !== null && gate.following.includes(following))) {
        return false;
      }
      if (gate.cuesAny &&
          !gate.cuesAny.some((cue) => cues.includes(cue))) {
        return false;
      }
    }
    return true;
  });
}

interface OccurrenceSpec {
  tokenStart: number;
  tokenEnd: number;
  display: string;
  kind: TimeKind;
  orientation: TimeOrientation;
  scale: TimeScale;
  precision: TimePrecision;
  anchor: TimeAnchor;
  register: TimeRegister | null;
  components: readonly string[];
  headForm: string | null;
  modifiers?: readonly string[];
  formStyle: TimeFormStyle;
  known: boolean;
  candidateReason?: string | null;
  entryId: string | null;
  gloss: string;
  rawSenses: readonly TimeSense[];
  /** Single word the senses belong to, for surface-gated readings. */
  senseWord: string;
  abbreviation?: string | null;
  quantityValue?: number | null;
  quantityUnit?: string | null;
  approxDurationSeconds?: number | null;
  durationCertainty?: "settled" | "approximate" | "none";
  exactness?: TimeExactness;
  exactnessMarker?: string | null;
  clockHour?: number | null;
  clockMinute?: number | null;
  meridiem?: "am" | "pm" | null;
  minutesSinceMidnight?: number | null;
  dateMonth?: number | null;
  dateDay?: number | null;
  dateYear?: number | null;
  dateOrderAmbiguous?: boolean;
  yearValue?: number | null;
  temporalConstruction?: boolean;
  surfaceOverride?: { surface: string; start: number; end: number };
}

function makeOccurrence(
  ctx: FinderContext, spec: OccurrenceSpec,
): TimeOccurrence {
  const firstToken = ctx.tokens[spec.tokenStart];
  const lastToken = ctx.tokens[spec.tokenEnd - 1];
  const surface = spec.surfaceOverride?.surface ??
    ctx.text.slice(firstToken.start, lastToken.end);
  const preceding = wordOf(ctx.tokens[spec.tokenStart - 1]);
  const following = firstWordOf(ctx.tokens[spec.tokenEnd]);
  const cues = cueWords(ctx, spec.tokenStart, spec.tokenEnd);
  const capitalized = /^[A-Z]/.test(surface);
  const properNameCandidate =
    spec.tokenEnd - spec.tokenStart === 1 &&
    capitalized && !firstToken.sentenceInitial &&
    NAMEABLE.has(spec.senseWord);
  let senses = activeSenses(
    spec.rawSenses, spec.senseWord, capitalized,
    firstToken.sentenceInitial, preceding, following, cues,
  );
  if (properNameCandidate &&
      !senses.some((item) => item.id === "given-name")) {
    senses = [...senses, NAME_SENSE];
  }
  if (senses.length === 0) senses = [spec.rawSenses[0]];
  const ambiguous = senses.length > 1;
  let lean: TimeLean | null = null;
  if (ambiguous) {
    const cueCounts: Record<string, number> = {};
    for (const item of senses) {
      cueCounts[item.id] = item.cues.reduce(
        (count, cue) =>
          count + cues.filter((word) => word === cue).length,
        0,
      );
    }
    const known = ctx.options.knownSenses ?? {};
    const callerValue =
      known[normalizeTimeForm(surface)] ??
      known[normalizeTimeForm(spec.display)] ??
      known[spec.senseWord];
    const callerSense = callerValue === undefined
      ? undefined
      : senses.find((item) =>
          item.id === callerValue || item.label === callerValue);
    const temporalSense = senses.find((item) => item.temporal);
    const lowercaseSense = senses.find(
      (item) => item.capitalization === "lowercase" && !item.temporal,
    );
    if (callerSense) {
      lean = { leaningSenseId: callerSense.id,
        source: "caller-knowledge", cueCounts };
    } else if (spec.temporalConstruction && temporalSense) {
      lean = { leaningSenseId: temporalSense.id,
        source: "construction", cueCounts };
    } else if (lowercaseSense && !capitalized) {
      lean = { leaningSenseId: lowercaseSense.id,
        source: "construction", cueCounts };
    } else {
      const ranked = [...senses].sort(
        (a, b) => (cueCounts[b.id] ?? 0) - (cueCounts[a.id] ?? 0),
      );
      const top = ranked[0];
      const second = ranked[1];
      if (top && (cueCounts[top.id] ?? 0) > 0 &&
          (cueCounts[top.id] ?? 0) > (cueCounts[second?.id ?? ""] ?? 0)) {
        lean = { leaningSenseId: top.id, source: "cue-words", cueCounts };
      } else {
        lean = { leaningSenseId: null, source: "open", cueCounts };
      }
    }
  }
  const beforePreceding = wordOf(ctx.tokens[spec.tokenStart - 2]);
  const role: TimeRole =
    (preceding !== null && PREPOSITIONS.has(preceding)) ||
    (preceding === "the" && beforePreceding !== null &&
      PREPOSITIONS.has(beforePreceding))
      ? "prepositional-phrase"
      : spec.kind === "relative" || spec.kind === "frequency" ||
          firstToken.sentenceInitial
        ? "adverbial-candidate"
        : following !== null &&
            (spec.kind === "daypart" || spec.kind === "calendar" ||
             spec.kind === "season" || spec.kind === "span" ||
             spec.kind === "era")
          ? "attributive-candidate"
          : "standalone";
  return {
    surface,
    normalized: normalizeTimeForm(surface),
    display: spec.display,
    start: spec.surfaceOverride?.start ?? firstToken.start,
    end: spec.surfaceOverride?.end ?? lastToken.end,
    lineIndex: firstToken.lineIndex,
    sentenceIndex: firstToken.sentenceIndex,
    sentenceInitial: firstToken.sentenceInitial,
    tokenIndexStart: spec.tokenStart,
    tokenIndexEnd: spec.tokenEnd,
    kind: spec.kind,
    orientation: spec.orientation,
    scale: spec.scale,
    precision: spec.precision,
    anchor: spec.anchor,
    register: spec.register,
    components: spec.components,
    headForm: spec.headForm,
    modifiers: spec.modifiers ?? [],
    formStyle: spec.formStyle,
    known: spec.known,
    candidateReason: spec.candidateReason ?? null,
    entryId: spec.entryId,
    gloss: spec.gloss,
    senses,
    ambiguous,
    capitalized,
    properNameCandidate,
    isHyphenated: /[a-z0-9]-[a-z0-9]/i.test(surface),
    abbreviation: spec.abbreviation ?? null,
    quantityValue: spec.quantityValue ?? null,
    quantityUnit: spec.quantityUnit ?? null,
    approxDurationSeconds: spec.approxDurationSeconds ?? null,
    durationCertainty: spec.durationCertainty ?? "none",
    exactness: spec.exactness ?? "unmarked",
    exactnessMarker: spec.exactnessMarker ?? null,
    clockHour: spec.clockHour ?? null,
    clockMinute: spec.clockMinute ?? null,
    meridiem: spec.meridiem ?? null,
    minutesSinceMidnight: spec.minutesSinceMidnight ?? null,
    dateMonth: spec.dateMonth ?? null,
    dateDay: spec.dateDay ?? null,
    dateYear: spec.dateYear ?? null,
    dateOrderAmbiguous: spec.dateOrderAmbiguous ?? false,
    yearValue: spec.yearValue ?? null,
    temporalConstruction: spec.temporalConstruction ?? false,
    role,
    precedingWord: preceding,
    followingWord: following,
    lean,
  };
}

function entryOccurrence(
  ctx: FinderContext,
  entry: TimeCatalogEntry,
  tokenStart: number,
  tokenEnd: number,
  formStyle: TimeFormStyle,
  overrides: Partial<OccurrenceSpec> = {},
): TimeOccurrence {
  const preceding = wordOf(ctx.tokens[tokenStart - 1]);
  const beforePreceding = wordOf(ctx.tokens[tokenStart - 2]);
  const prepConstruction =
    (preceding !== null && PREPOSITIONS.has(preceding)) ||
    (preceding === "the" && beforePreceding !== null &&
      PREPOSITIONS.has(beforePreceding));
  const following = firstWordOf(ctx.tokens[tokenEnd]);
  const connectiveConstruction =
    ["before", "after", "since", "until", "during", "whilst"]
      .includes(entry.display) &&
    following !== null &&
    (timeCatalogEntry(following) !== null ||
      /^\d/.test(ctx.tokens[tokenEnd]?.text ?? ""));
  return makeOccurrence(ctx, {
    tokenStart, tokenEnd,
    display: entry.display,
    kind: entry.kind,
    orientation: entry.orientation,
    scale: entry.scale,
    precision: entry.precision,
    anchor: entry.anchor,
    register: entry.register,
    components: entry.components,
    headForm: entry.headForm,
    formStyle,
    known: true,
    entryId: entry.id,
    gloss: entry.gloss,
    rawSenses: entry.senses,
    senseWord: entry.display,
    temporalConstruction:
      (prepConstruction && entry.kind !== "frequency") ||
      connectiveConstruction,
    ...overrides,
  });
}

/** Head entry at one token, when the token names a countable time noun. */
function headAt(
  ctx: FinderContext, index: number,
): { entry: TimeCatalogEntry; tokenEnd: number } | null {
  const token = ctx.tokens[index];
  if (!token || token.isDigitForm || token.pieces.length !== 1) {
    return null;
  }
  const entry = timeCatalogEntry(token.normalized);
  if (!entry || !HEAD_KINDS.has(entry.kind) ||
      entry.components.length !== 1) {
    return null;
  }
  return { entry, tokenEnd: index + 1 };
}

function approxDuration(
  entry: TimeCatalogEntry, quantity: number | null,
): { seconds: number | null;
     certainty: "settled" | "approximate" | "none" } {
  if (quantity === null || entry.approxSeconds === null) {
    return { seconds: null, certainty: "none" };
  }
  const calendarUnit = ["month", "quarter", "semester",
    "trimester", "year", "decade", "century", "millennium",
    "day", "week", "fortnight"].includes(entry.display);
  return {
    seconds: quantity * entry.approxSeconds,
    certainty: calendarUnit ? "approximate" : "settled",
  };
}

interface NumberParse {
  value: number;
  tokenEnd: number;
}

/** Spelled cardinal at a token: three, twenty-one, one hundred and five. */
function parseSpelledNumber(
  ctx: FinderContext, index: number,
): NumberParse | null {
  let total = 0;
  let current = 0;
  let consumed = false;
  let tokenEnd = index;
  let piecesSeen = 0;
  for (let i = index; i < Math.min(ctx.tokens.length, index + 6); i += 1) {
    const token = ctx.tokens[i];
    if (token.isDigitForm) break;
    let tokenConsumed = false;
    for (const piece of token.pieces) {
      if (piece in NUMBER_WORD_VALUE) {
        current += NUMBER_WORD_VALUE[piece];
        consumed = true;
        tokenConsumed = true;
        piecesSeen += 1;
      } else if (piece === "hundred" && consumed) {
        current = (current || 1) * 100;
        tokenConsumed = true;
        piecesSeen += 1;
      } else if ((piece === "thousand" || piece === "million") &&
          consumed) {
        total += (current || 1) *
          (piece === "thousand" ? 1000 : 1000000);
        current = 0;
        tokenConsumed = true;
        piecesSeen += 1;
      } else if (piece === "and" && consumed && piecesSeen > 0) {
        tokenConsumed = true;
      } else {
        break;
      }
    }
    if (!tokenConsumed) break;
    tokenEnd = i + 1;
    // Stop when the next token cannot continue the number.
    const next = ctx.tokens[tokenEnd];
    if (!next || next.isDigitForm ||
        !next.pieces.every((piece) =>
          piece in NUMBER_WORD_VALUE || piece === "hundred" ||
          piece === "thousand" || piece === "million" ||
          piece === "and")) {
      break;
    }
  }
  if (!consumed) return null;
  return { value: total + current, tokenEnd };
}

function parseDigitNumber(
  ctx: FinderContext, index: number,
): NumberParse | null {
  const token = ctx.tokens[index];
  if (!token || !/^\d+(?:[.,]\d+)?$/.test(token.text)) return null;
  const value = Number(token.text.replace(",", "."));
  if (!Number.isFinite(value)) return null;
  return { value, tokenEnd: index + 1 };
}

function parseAnyNumber(
  ctx: FinderContext, index: number,
): NumberParse | null {
  return parseDigitNumber(ctx, index) ??
    parseSpelledNumber(ctx, index);
}

function meridiemAt(
  ctx: FinderContext, index: number,
): "am" | "pm" | null {
  const token = ctx.tokens[index];
  if (!token) return null;
  if (/^a\.m\.$/i.test(token.text) || /^am$/i.test(token.text)) {
    return "am";
  }
  if (/^p\.m\.$/i.test(token.text) || /^pm$/i.test(token.text)) {
    return "pm";
  }
  return null;
}

function clockOccurrence(
  ctx: FinderContext,
  tokenStart: number,
  tokenEnd: number,
  hour: number,
  minute: number,
  meridiem: "am" | "pm" | null,
): TimeOccurrence {
  const settled = meridiem !== null || hour > 12 || hour === 0;
  const minutesSinceMidnight = meridiem !== null
    ? ((hour % 12) + (meridiem === "pm" ? 12 : 0)) * 60 + minute
    : settled
      ? hour * 60 + minute
      : null;
  const rawSenses: TimeSense[] = [
    sense("clock-time", "clock time",
      "a point on the clock face, named by hour and minute",
      ["at", "by", "until", "o'clock"], { temporal: true }),
    ...(settled
      ? []
      : [sense("meridiem-open", "morning or evening open",
          "the same clock reading in the morning or the evening; no a.m. or p.m. is in view",
          ["morning", "evening", "night", "afternoon"],
          { temporal: true })]),
  ];
  return makeOccurrence(ctx, {
    tokenStart, tokenEnd,
    display: ctx.text.slice(
      ctx.tokens[tokenStart].start, ctx.tokens[tokenEnd - 1].end,
    ).toLowerCase(),
    kind: "daypart",
    orientation: "cyclical",
    scale: "instant",
    precision: "measured",
    anchor: "clock",
    register: "neutral",
    components: ["clock"],
    headForm: null,
    formStyle: "clock",
    known: true,
    entryId: null,
    gloss: "a point on the clock face, named by hour and minute",
    rawSenses,
    senseWord: "clock",
    clockHour: hour,
    clockMinute: minute,
    meridiem,
    minutesSinceMidnight,
    temporalConstruction: true,
  });
}

function tryClock(ctx: FinderContext, index: number): TimeOccurrence | null {
  const token = ctx.tokens[index];
  if (!token) return null;
  const clockMatch = token.text.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (clockMatch) {
    const hour = Number(clockMatch[1]);
    const minute = Number(clockMatch[2]);
    if (hour > 23 || minute > 59) return null;
    const meridiem = meridiemAt(ctx, index + 1);
    return clockOccurrence(ctx, index,
      index + (meridiem ? 2 : 1), hour, minute, meridiem);
  }
  // Digit or spelled hour with a meridiem: 9 pm, nine p.m.
  const hourNumber = parseAnyNumber(ctx, index);
  if (hourNumber && Number.isInteger(hourNumber.value) &&
      hourNumber.value >= 1 && hourNumber.value <= 12) {
    const meridiem = meridiemAt(ctx, hourNumber.tokenEnd);
    if (meridiem) {
      return clockOccurrence(ctx, index, hourNumber.tokenEnd + 1,
        hourNumber.value, 0, meridiem);
    }
    const next = ctx.tokens[hourNumber.tokenEnd];
    if (next && next.normalized === "o'clock") {
      return clockOccurrence(ctx, index, hourNumber.tokenEnd + 1,
        hourNumber.value, 0, null);
    }
  }
  // Half past nine, quarter to five.
  const first = token.normalized;
  const second = ctx.tokens[index + 1]?.normalized;
  if ((first === "half" || first === "quarter") &&
      (second === "past" || second === "to")) {
    const hourParse = parseAnyNumber(ctx, index + 2);
    if (hourParse && Number.isInteger(hourParse.value) &&
        hourParse.value >= 1 && hourParse.value <= 12) {
      const minute = first === "half" ? 30 : second === "past" ? 15 : 45;
      const hour = second === "to"
        ? (hourParse.value + 11) % 12 || 12
        : hourParse.value;
      return clockOccurrence(ctx, index, hourParse.tokenEnd,
        hour, minute, null);
    }
  }
  return null;
}

function monthAt(
  ctx: FinderContext, index: number,
): { entry: TimeCatalogEntry; month: number } | null {
  const token = ctx.tokens[index];
  if (!token || token.isDigitForm || token.pieces.length !== 1) {
    return null;
  }
  const entry = timeCatalogEntry(token.normalized);
  if (!entry || !(entry.display in MONTH_NUMBER)) return null;
  return { entry, month: MONTH_NUMBER[entry.display] };
}

function dayNumberAt(
  ctx: FinderContext, index: number,
): { day: number; tokenEnd: number } | null {
  const token = ctx.tokens[index];
  if (!token) return null;
  const digit = token.text.match(/^(\d{1,2})(?:st|nd|rd|th)?$/i);
  if (digit) {
    const day = Number(digit[1]);
    return day >= 1 && day <= 31 ? { day, tokenEnd: index + 1 } : null;
  }
  const ordinal = ORDINAL_WORD_VALUE[token.normalized];
  if (ordinal !== undefined && ordinal <= 31) {
    return { day: ordinal, tokenEnd: index + 1 };
  }
  return null;
}

function yearAt(
  ctx: FinderContext, index: number,
): { year: number; tokenEnd: number } | null {
  const token = ctx.tokens[index];
  if (!token || !/^\d{4}$/.test(token.text)) return null;
  const year = Number(token.text);
  return year >= 1000 && year <= 2999
    ? { year, tokenEnd: index + 1 }
    : null;
}

function dateOccurrence(
  ctx: FinderContext,
  tokenStart: number,
  tokenEnd: number,
  month: number | null,
  day: number | null,
  year: number | null,
  orderAmbiguous: boolean,
  candidateReason: string | null,
): TimeOccurrence {
  const rawSenses: TimeSense[] = [
    sense("calendar-date", "calendar date",
      "a named day in the calendar, by month and number",
      ["calendar", "due", "born", "signed"], { temporal: true }),
    ...(orderAmbiguous
      ? [sense("order-open", "month/day order open",
          "the same figures read month-first or day-first; the passage alone does not settle the order",
          ["format", "american", "european", "written"],
          { temporal: true })]
      : []),
  ];
  return makeOccurrence(ctx, {
    tokenStart, tokenEnd,
    display: ctx.text.slice(
      ctx.tokens[tokenStart].start, ctx.tokens[tokenEnd - 1].end,
    ).toLowerCase(),
    kind: "calendar",
    orientation: "cyclical",
    scale: day === null ? "month" : "day",
    precision: "calendrical",
    anchor: "calendar",
    register: "neutral",
    components: ["date"],
    headForm: "date",
    formStyle: "date",
    known: candidateReason === null,
    candidateReason,
    entryId: null,
    gloss: "a named day in the calendar, by month and number",
    rawSenses,
    senseWord: "date",
    dateMonth: month,
    dateDay: day,
    dateYear: year,
    dateOrderAmbiguous: orderAmbiguous,
    temporalConstruction: true,
  });
}

function tryDate(ctx: FinderContext, index: number): TimeOccurrence | null {
  const token = ctx.tokens[index];
  if (!token) return null;
  const slash = token.text.match(
    /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/,
  );
  if (slash) {
    const a = Number(slash[1]);
    const b = Number(slash[2]);
    const yearText = slash[3];
    const year = yearText && yearText.length === 4
      ? Number(yearText)
      : null;
    let month: number | null = null;
    let day: number | null = null;
    let orderAmbiguous = true;
    if (a > 12 && b >= 1 && b <= 12) {
      day = a; month = b; orderAmbiguous = false;
    } else if (b > 12 && a >= 1 && a <= 12) {
      month = a; day = b; orderAmbiguous = false;
    }
    const reason = orderAmbiguous
      ? "candidate date: the slash figures read month-first or day-first, and the order stays open"
      : yearText && yearText.length === 2
        ? "candidate date: the two-figure year leaves its century open"
        : null;
    return dateOccurrence(ctx, index, index + 1, month, day,
      year, orderAmbiguous, reason);
  }
  const monthFirst = monthAt(ctx, index);
  if (monthFirst) {
    const day = dayNumberAt(ctx, index + 1);
    if (day) {
      const year = yearAt(ctx, day.tokenEnd);
      return dateOccurrence(ctx, index,
        year ? year.tokenEnd : day.tokenEnd,
        monthFirst.month, day.day, year?.year ?? null, false, null);
    }
    const year = yearAt(ctx, index + 1);
    if (year) {
      return dateOccurrence(ctx, index, year.tokenEnd,
        monthFirst.month, null, year.year, false, null);
    }
    return null;
  }
  const dayFirst = dayNumberAt(ctx, index);
  if (dayFirst) {
    let cursor = dayFirst.tokenEnd;
    if (ctx.tokens[cursor]?.normalized === "of") cursor += 1;
    const month = monthAt(ctx, cursor);
    if (month) {
      const year = yearAt(ctx, cursor + 1);
      return dateOccurrence(ctx, index,
        year ? year.tokenEnd : cursor + 1,
        month.month, dayFirst.day, year?.year ?? null, false, null);
    }
  }
  return null;
}

/** Longest catalog or lexicon phrase starting at a token, by pieces. */
function phraseMatch(
  ctx: FinderContext,
  index: number,
  phrases: readonly { words: readonly string[] }[],
): { phraseIndex: number; tokenEnd: number } | null {
  const startPiece = ctx.pieceIndexByToken.get(index);
  if (startPiece === undefined) return null;
  let best: { phraseIndex: number; tokenEnd: number } | null = null;
  phrases.forEach((candidate, phraseIndex) => {
    const words = candidate.words;
    if (words.length < 2) return;
    if (best && words.length <=
        phrases[best.phraseIndex].words.length) return;
    for (let k = 0; k < words.length; k += 1) {
      const piece = ctx.pieces[startPiece + k];
      if (!piece || piece.word !== words[k]) return;
      if (k > 0) {
        const previous = ctx.pieces[startPiece + k - 1];
        if (piece.tokenIndex !== previous.tokenIndex) {
          const gap = ctx.text.slice(
            ctx.tokens[previous.tokenIndex].end,
            ctx.tokens[piece.tokenIndex].start,
          );
          if (!/^\s+$/.test(gap)) return;
          if (ctx.tokens[piece.tokenIndex].sentenceIndex !==
              ctx.tokens[previous.tokenIndex].sentenceIndex) return;
        }
      }
    }
    const lastPiece = ctx.pieces[startPiece + words.length - 1];
    best = { phraseIndex, tokenEnd: lastPiece.tokenIndex + 1 };
  });
  return best;
}

const CATALOG_PHRASES = TIME_CATALOG
  .filter((item) => item.components.length > 1)
  .map((item) => ({ words: item.components, entry: item }));

function tryCatalogPhrase(
  ctx: FinderContext, index: number,
): TimeOccurrence | null {
  const match = phraseMatch(ctx, index, CATALOG_PHRASES);
  if (!match) return null;
  const entry = CATALOG_PHRASES[match.phraseIndex].entry;
  const singleToken = match.tokenEnd - index === 1;
  return entryOccurrence(ctx, entry, index, match.tokenEnd,
    singleToken ? "hyphenated-compound" : "spaced-phrase",
    { temporalConstruction: true });
}

function tryLexicon(
  ctx: FinderContext, index: number,
): TimeOccurrence | null {
  if (ctx.lexicon.length === 0) return null;
  const phrases = ctx.lexiconPhrases;
  const match = phraseMatch(ctx, index, phrases);
  const single = phrases.findIndex(
    (candidate) => candidate.words.length === 1 &&
      candidate.words[0] === ctx.tokens[index]?.normalized
        .replace(/'s$/, ""),
  );
  const chosen = match
    ? { entry: phrases[match.phraseIndex].entry,
        tokenEnd: match.tokenEnd }
    : single >= 0
      ? { entry: phrases[single].entry, tokenEnd: index + 1 }
      : null;
  if (!chosen) return null;
  const item = chosen.entry;
  const gloss = item.note ??
    `the writer's own time wording: ${item.form}`;
  return makeOccurrence(ctx, {
    tokenStart: index,
    tokenEnd: chosen.tokenEnd,
    display: normalizeTimeForm(item.form),
    kind: item.kind,
    orientation: item.orientation,
    scale: item.scale,
    precision: item.precision ?? "vague",
    anchor: item.anchor ?? "none",
    register: item.register,
    components: normalizeTimeForm(item.form).split(" "),
    headForm: null,
    formStyle: chosen.tokenEnd - index > 1
      ? "spaced-phrase"
      : /-/.test(ctx.tokens[index].text)
        ? "hyphenated-compound"
        : "plain-word",
    known: true,
    entryId: null,
    gloss,
    rawSenses: [sense("temporal", "time reading", gloss, [],
      { temporal: true })],
    senseWord: normalizeTimeForm(item.form),
    temporalConstruction: true,
  });
}

function quantityOccurrence(
  ctx: FinderContext,
  tokenStart: number,
  tokenEnd: number,
  head: TimeCatalogEntry,
  quantity: number,
  orientation: TimeOrientation,
  formStyle: TimeFormStyle,
  extra: Partial<OccurrenceSpec> = {},
): TimeOccurrence {
  const duration = approxDuration(head, quantity);
  return entryOccurrence(ctx, head, tokenStart, tokenEnd, formStyle, {
    display: normalizeTimeForm(ctx.text.slice(
      ctx.tokens[tokenStart].start, ctx.tokens[tokenEnd - 1].end,
    )),
    orientation,
    headForm: head.display,
    quantityValue: quantity,
    quantityUnit: head.display,
    approxDurationSeconds: duration.seconds,
    durationCertainty: duration.certainty,
    temporalConstruction: !WEAK_HEADS.has(head.display) ||
      ((head.display === "second" || head.display === "minute") &&
        quantity !== 1),
    ...extra,
  });
}

function tryQuantity(
  ctx: FinderContext, index: number,
): TimeOccurrence | null {
  const token = ctx.tokens[index];
  if (!token) return null;
  const word = token.normalized;
  // Half an hour, quarter of an hour, a half hour.
  if (word === "half" || word === "quarter") {
    const directHead = headAt(ctx, index + 1);
    if (directHead && directHead.entry.kind === "unit") {
      return quantityOccurrence(ctx, index, directHead.tokenEnd,
        directHead.entry, word === "half" ? 0.5 : 0.25,
        "duration", "quantity-phrase");
    }
    let cursor = index + 1;
    if (ctx.tokens[cursor]?.normalized === "of") cursor += 1;
    if (["a", "an"].includes(ctx.tokens[cursor]?.normalized ?? "")) {
      cursor += 1;
      const head = headAt(ctx, cursor);
      if (head && head.entry.kind === "unit") {
        return quantityOccurrence(ctx, index, head.tokenEnd,
          head.entry, word === "half" ? 0.5 : 0.25, "duration",
          "quantity-phrase");
      }
    }
  }
  if ((word === "a" || word === "an")) {
    const next = ctx.tokens[index + 1]?.normalized;
    if (next === "half" || next === "quarter") {
      const head = headAt(ctx, index + 2);
      if (head && head.entry.kind === "unit") {
        return quantityOccurrence(ctx, index, head.tokenEnd,
          head.entry, next === "half" ? 0.5 : 0.25, "duration",
          "quantity-phrase");
      }
    }
    // A hundred years, a thousand nights.
    if (next === "hundred" || next === "thousand" ||
        next === "million") {
      const head = headAt(ctx, index + 2);
      if (head) {
        const quantity = next === "hundred" ? 100
          : next === "thousand" ? 1000 : 1000000;
        return quantityOccurrence(ctx, index, head.tokenEnd,
          head.entry, quantity, "duration", "quantity-phrase");
      }
    }
    const head = headAt(ctx, index + 1);
    if (head && ARTICLE_HEADS.has(head.entry.display) &&
        !/s$/.test(ctx.tokens[index + 1].normalized.replace(/'s$/, "")) ||
        (head && ARTICLE_HEADS.has(head.entry.display) &&
          ctx.tokens[index + 1].normalized ===
            head.entry.display)) {
      if (head) {
        return quantityOccurrence(ctx, index, head.tokenEnd,
          head.entry, 1, "duration", "quantity-phrase",
          { temporalConstruction:
              !WEAK_HEADS.has(head.entry.display) });
      }
    }
    return null;
  }
  const number = parseAnyNumber(ctx, index);
  if (!number) return null;
  const head = headAt(ctx, number.tokenEnd);
  if (!head) return null;
  let tokenEnd = head.tokenEnd;
  let orientation: TimeOrientation = "duration";
  let exactness: TimeExactness = "unmarked";
  let exactnessMarker: string | null = null;
  const suffix = ctx.tokens[tokenEnd]?.normalized;
  const suffix2 = ctx.tokens[tokenEnd + 1]?.normalized;
  if (suffix === "ago" || suffix === "earlier") {
    orientation = "past";
    tokenEnd += 1;
  } else if (suffix === "later") {
    orientation = "future";
    tokenEnd += 1;
  } else if (suffix === "from" && suffix2 === "now") {
    orientation = "future";
    tokenEnd += 2;
  } else if (suffix === "old" &&
      ["year", "month", "week", "day"].includes(head.entry.display)) {
    tokenEnd += 1;
  } else if (suffix === "or" && suffix2 === "so") {
    exactness = "approximate-marked";
    exactnessMarker = "or so";
    tokenEnd += 2;
  }
  return quantityOccurrence(ctx, index, tokenEnd, head.entry,
    number.value, orientation, "quantity-phrase",
    { exactness, exactnessMarker,
      anchor: orientation === "duration"
        ? head.entry.anchor
        : "speaker-now" });
}

function tryDeterminerPhrase(
  ctx: FinderContext, index: number,
): TimeOccurrence | null {
  const token = ctx.tokens[index];
  if (!token) return null;
  const word = token.normalized;
  if (word === "every" || word === "each" || word === "per") {
    const number = parseAnyNumber(ctx, index + 1);
    const headIndex = number ? number.tokenEnd : index + 1;
    const head = headAt(ctx, headIndex);
    if (!head) return null;
    const quantity = number?.value ?? null;
    const duration = approxDuration(head.entry, quantity);
    return entryOccurrence(ctx, head.entry, index, head.tokenEnd,
      number ? "quantity-phrase" : "spaced-phrase", {
        display: normalizeTimeForm(ctx.text.slice(
          token.start, ctx.tokens[head.tokenEnd - 1].end)),
        kind: "frequency",
        orientation: "cyclical",
        precision: "habitual",
        anchor: "cycle",
        headForm: head.entry.display,
        quantityValue: quantity,
        quantityUnit: quantity === null ? null : head.entry.display,
        approxDurationSeconds: duration.seconds,
        durationCertainty: duration.certainty,
        temporalConstruction:
          !DETERMINER_WEAK_HEADS.has(head.entry.display),
      });
  }
  if (word === "next" || word === "last" || word === "this") {
    const head = headAt(ctx, index + 1);
    if (!head) return null;
    const orientation: TimeOrientation = word === "next"
      ? "future"
      : word === "last" ? "past" : "present";
    return entryOccurrence(ctx, head.entry, index, head.tokenEnd,
      "spaced-phrase", {
        display: normalizeTimeForm(ctx.text.slice(
          token.start, ctx.tokens[head.tokenEnd - 1].end)),
        orientation,
        precision: "relative",
        anchor: "speaker-now",
        headForm: head.entry.display,
        temporalConstruction:
          !DETERMINER_WEAK_HEADS.has(head.entry.display),
      });
  }
  if (word === "once" || word === "twice" || word === "thrice") {
    const joiner = ctx.tokens[index + 1]?.normalized;
    if (joiner === "a" || joiner === "an" || joiner === "per") {
      const head = headAt(ctx, index + 2);
      if (head) {
        const quantity = word === "once" ? 1 : word === "twice" ? 2 : 3;
        return entryOccurrence(ctx, head.entry, index, head.tokenEnd,
          "quantity-phrase", {
            display: normalizeTimeForm(ctx.text.slice(
              token.start, ctx.tokens[head.tokenEnd - 1].end)),
            kind: "frequency",
            orientation: "cyclical",
            precision: "habitual",
            anchor: "cycle",
            headForm: head.entry.display,
            quantityValue: quantity,
            quantityUnit: head.entry.display,
            temporalConstruction: true,
          });
      }
    }
  }
  if (MODIFIERS.has(word)) {
    const head = headAt(ctx, index + 1);
    if (head) {
      return entryOccurrence(ctx, head.entry, index, head.tokenEnd,
        "modifier-phrase", {
          display: normalizeTimeForm(ctx.text.slice(
            token.start, ctx.tokens[head.tokenEnd - 1].end)),
          headForm: head.entry.display,
          modifiers: [word],
          temporalConstruction: true,
        });
    }
  }
  return null;
}

function tryHyphenToken(
  ctx: FinderContext, index: number,
): TimeOccurrence | null {
  const token = ctx.tokens[index];
  if (!token || token.isDigitForm || token.pieces.length < 2) {
    return null;
  }
  const pieces = token.pieces;
  // Quantity-unit-old and quantity-head: three-year-old, three-day.
  const firstValue = NUMBER_WORD_VALUE[pieces[0]];
  if (firstValue !== undefined) {
    const headEntry = timeCatalogEntry(pieces[1]);
    if (headEntry && HEAD_KINDS.has(headEntry.kind)) {
      if (pieces.length === 3 && pieces[2] === "old") {
        return quantityOccurrence(ctx, index, index + 1, headEntry,
          firstValue, "duration", "quantity-phrase",
          { display: token.normalized });
      }
      if (pieces.length === 2) {
        return quantityOccurrence(ctx, index, index + 1, headEntry,
          firstValue, "duration", "quantity-phrase",
          { display: token.normalized });
      }
    }
  }
  // Modifier-head: early-morning, late-night.
  if (pieces.length === 2 && MODIFIERS.has(pieces[0])) {
    const headEntry = timeCatalogEntry(pieces[1]);
    if (headEntry && HEAD_KINDS.has(headEntry.kind)) {
      return entryOccurrence(ctx, headEntry, index, index + 1,
        "modifier-phrase", {
          display: token.normalized,
          headForm: headEntry.display,
          modifiers: [pieces[0]],
          temporalConstruction: true,
        });
    }
  }
  // Head-long, head-round, all-head: day-long, season-round, all-week.
  if (pieces.length === 2 &&
      (pieces[1] === "long" || pieces[1] === "round")) {
    const headEntry = timeCatalogEntry(pieces[0]);
    if (headEntry && HEAD_KINDS.has(headEntry.kind)) {
      return entryOccurrence(ctx, headEntry, index, index + 1,
        "hyphenated-compound", {
          display: token.normalized,
          kind: "span",
          orientation: pieces[1] === "round" ? "cyclical" : "duration",
          precision: "bounded",
          anchor: pieces[1] === "round" ? "cycle" : headEntry.anchor,
          headForm: headEntry.display,
          temporalConstruction: true,
        });
    }
    return makeOccurrence(ctx, {
      tokenStart: index, tokenEnd: index + 1,
      display: token.normalized,
      kind: "span",
      orientation: pieces[1] === "round" ? "cyclical" : "duration",
      scale: "unspecified",
      precision: "vague",
      anchor: "none",
      register: null,
      components: pieces,
      headForm: null,
      formStyle: "candidate-compound",
      known: false,
      candidateReason:
        `candidate compound: the -${pieces[1]} shape suggests ` +
        "a span, and the catalog cannot confirm the first piece",
      entryId: null,
      gloss: "a candidate span compound whose first piece is not catalogued",
      rawSenses: [sense("candidate-span", "candidate span",
        "a stretch sized by the compound shape, first piece unconfirmed",
        [], { temporal: true })],
      senseWord: token.normalized,
      temporalConstruction: true,
    });
  }
  if (pieces.length === 2 && pieces[0] === "all") {
    const headEntry = timeCatalogEntry(pieces[1]);
    if (headEntry && HEAD_KINDS.has(headEntry.kind)) {
      return entryOccurrence(ctx, headEntry, index, index + 1,
        "hyphenated-compound", {
          display: token.normalized,
          kind: "span",
          orientation: "duration",
          precision: "bounded",
          headForm: headEntry.display,
          temporalConstruction: true,
        });
    }
  }
  if (pieces.length === 2 && pieces[1] === "old") {
    const headEntry = timeCatalogEntry(pieces[0]);
    if (headEntry && HEAD_KINDS.has(headEntry.kind)) {
      return entryOccurrence(ctx, headEntry, index, index + 1,
        "hyphenated-compound", {
          display: token.normalized,
          kind: "span",
          orientation: "duration",
          precision: "bounded",
          headForm: headEntry.display,
          temporalConstruction: true,
        });
    }
  }
  // Candidate compound ending in a known time word: ember-night.
  const lastEntry = timeCatalogEntry(pieces[pieces.length - 1]);
  if (lastEntry && lastEntry.components.length === 1 &&
      HEAD_KINDS.has(lastEntry.kind)) {
    return entryOccurrence(ctx, lastEntry, index, index + 1,
      "candidate-compound", {
        display: token.normalized,
        components: pieces,
        headForm: lastEntry.display,
        known: false,
        candidateReason:
          "candidate compound: the shape suggests time work " +
          `ending in ${lastEntry.display}, and the catalog ` +
          "cannot confirm the first piece",
        temporalConstruction: false,
      });
  }
  return null;
}

function trySingleToken(
  ctx: FinderContext, index: number,
): TimeOccurrence | null {
  const token = ctx.tokens[index];
  if (!token) return null;
  if (token.isDigitForm) {
    const decade = token.text.match(/^(\d{4})s$/);
    const shortDecade = token.text.match(/^['’](\d{2})s$/);
    if (decade || shortDecade) {
      const yearValue = decade ? Number(decade[1]) : null;
      const preceding = wordOf(ctx.tokens[index - 1]);
      return makeOccurrence(ctx, {
        tokenStart: index, tokenEnd: index + 1,
        display: token.normalized,
        kind: "era",
        orientation: "past",
        scale: "multi-year",
        precision: "bounded",
        anchor: "calendar",
        register: "everyday",
        components: [token.normalized],
        headForm: null,
        formStyle: "decade-candidate",
        known: false,
        candidateReason:
          "candidate decade: the figures name a ten-year stretch, " +
          "and a quantity reading stays open beside it",
        entryId: null,
        gloss: "a ten-year stretch named by its opening year",
        rawSenses: [
          sense("decade", "decade",
            "the ten-year stretch the figures open",
            ["the", "in", "during", "music", "fashion"],
            { temporal: true }),
          sense("quantity", "quantity",
            "a count of things, with no calendar reading in view",
            ["people", "dollars", "copies", "sold"]),
        ],
        senseWord: token.normalized,
        yearValue,
        temporalConstruction:
          preceding === "the" || preceding === "in" ||
          preceding === "during",
      });
    }
    const year = yearAt(ctx, index);
    if (year) {
      const preceding = wordOf(ctx.tokens[index - 1]);
      return makeOccurrence(ctx, {
        tokenStart: index, tokenEnd: index + 1,
        display: token.normalized,
        kind: "calendar",
        orientation: "neutral",
        scale: "year",
        precision: "calendrical",
        anchor: "calendar",
        register: "neutral",
        components: [token.normalized],
        headForm: "year",
        formStyle: "year-candidate",
        known: false,
        candidateReason:
          "candidate year: a bare four-figure number may name " +
          "a calendar year or count a quantity",
        entryId: null,
        gloss: "a calendar year named by its figures",
        rawSenses: [
          sense("year", "calendar year",
            "the calendar year the figures name",
            ["in", "during", "since", "until", "year",
             "calendar", "ad", "bc"], { temporal: true }),
          sense("quantity", "quantity",
            "a count of things, with no calendar reading in view",
            ["people", "dollars", "copies", "sold", "seats"]),
        ],
        senseWord: token.normalized,
        yearValue: year.year,
        temporalConstruction:
          preceding !== null && PREPOSITIONS.has(preceding),
      });
    }
    return null;
  }
  if (token.pieces.length !== 1) return null;
  const word = token.normalized.replace(/'s$/, "");
  const entry = timeCatalogEntry(token.normalized);
  if (entry) {
    const isPossessive = /'s$/.test(token.normalized);
    const abbreviation = entry.abbreviations.some(
      (abbr) => abbr.toLowerCase() === word,
    ) ? token.text : null;
    const isPlural = !isPossessive && abbreviation === null &&
      word !== entry.display &&
      entry.variants.some(
        (variant) => normalizeTimeForm(variant) === word) &&
      /s$/.test(word);
    return entryOccurrence(ctx, entry, index, index + 1,
      isPossessive
        ? "possessive"
        : abbreviation !== null
          ? "abbreviation"
          : isPlural
            ? "plural"
            : "plain-word",
      { abbreviation });
  }
  const derivedBase = DERIVED_FORMS[word];
  if (derivedBase) {
    const baseEntry = timeCatalogEntry(derivedBase);
    if (baseEntry) {
      return entryOccurrence(ctx, baseEntry, index, index + 1,
        "derived", { temporalConstruction: true });
    }
  }
  return null;
}

const EXACTNESS_MARKERS: readonly {
  words: readonly string[];
  exactness: TimeExactness;
}[] = [
  { words: ["about"], exactness: "approximate-marked" },
  { words: ["around"], exactness: "approximate-marked" },
  { words: ["roughly"], exactness: "approximate-marked" },
  { words: ["nearly"], exactness: "approximate-marked" },
  { words: ["almost"], exactness: "approximate-marked" },
  { words: ["exactly"], exactness: "exact-marked" },
  { words: ["precisely"], exactness: "exact-marked" },
  { words: ["at", "least"], exactness: "lower-bound" },
  { words: ["more", "than"], exactness: "lower-bound" },
  { words: ["over"], exactness: "lower-bound" },
  { words: ["at", "most"], exactness: "upper-bound" },
  { words: ["under"], exactness: "upper-bound" },
  { words: ["fewer", "than"], exactness: "upper-bound" },
];

function tryConstruction(
  ctx: FinderContext, index: number,
): TimeOccurrence | null {
  return tryLexicon(ctx, index) ??
    tryClock(ctx, index) ??
    tryDate(ctx, index) ??
    tryCatalogPhrase(ctx, index) ??
    tryDeterminerPhrase(ctx, index) ??
    tryQuantity(ctx, index) ??
    tryHyphenToken(ctx, index) ??
    trySingleToken(ctx, index);
}

function tryWithExactnessMarker(
  ctx: FinderContext, index: number,
): TimeOccurrence | null {
  for (const marker of EXACTNESS_MARKERS) {
    const matches = marker.words.every(
      (word, k) => ctx.tokens[index + k]?.normalized === word,
    );
    if (!matches) continue;
    const inner = tryClock(ctx, index + marker.words.length) ??
      tryQuantity(ctx, index + marker.words.length);
    if (!inner) continue;
    const firstToken = ctx.tokens[index];
    const surface = ctx.text.slice(firstToken.start, inner.end);
    return {
      ...inner,
      surface,
      normalized: normalizeTimeForm(surface),
      display: normalizeTimeForm(surface),
      start: firstToken.start,
      lineIndex: firstToken.lineIndex,
      sentenceIndex: firstToken.sentenceIndex,
      sentenceInitial: firstToken.sentenceInitial,
      tokenIndexStart: index,
      exactness: marker.exactness,
      exactnessMarker: marker.words.join(" "),
      precedingWord: wordOf(ctx.tokens[index - 1]),
    };
  }
  return null;
}

/**
 * Every time form in a passage, in order. Ambiguous
 * candidates and candidate compounds are included by
 * default, labelled and counted apart in profiles; the
 * options leave either group out.
 */
export function findTimeForms(
  text: string,
  options: TimeOptions = {},
): TimeOccurrence[] {
  const tokens = tokenizeTimeText(text);
  const pieces = pieceRefs(text, tokens);
  const pieceIndexByToken = new Map<number, number>();
  pieces.forEach((piece, pieceIndex) => {
    if (!pieceIndexByToken.has(piece.tokenIndex)) {
      pieceIndexByToken.set(piece.tokenIndex, pieceIndex);
    }
  });
  const lexicon = sanitizeTimeLexicon(options.lexicon ?? []);
  const ctx: FinderContext = {
    text,
    tokens,
    pieces,
    pieceIndexByToken,
    options,
    lexicon,
    lexiconPhrases: lexicon.map((item) => ({
      words: normalizeTimeForm(item.form).split(" ").filter(Boolean),
      entry: item,
    })),
  };
  const includeCandidates = options.includeCandidates !== false;
  const includeAmbiguous =
    options.includeAmbiguousCandidates !== false;
  const out: TimeOccurrence[] = [];
  let index = 0;
  while (index < tokens.length) {
    const occurrence = tryWithExactnessMarker(ctx, index) ??
      tryConstruction(ctx, index);
    if (!occurrence) {
      index += 1;
      continue;
    }
    index = Math.max(index + 1, occurrence.tokenIndexEnd);
    if (!includeCandidates && !occurrence.known) {
      // A candidate compound leaves its known head behind,
      // as colorDepth leaves blue inside harbor-blue.
      if (occurrence.formStyle === "candidate-compound" &&
          occurrence.headForm !== null) {
        const headEntry = timeCatalogEntry(occurrence.headForm);
        const token = tokens[occurrence.tokenIndexStart];
        if (headEntry && token) {
          const at = token.normalized.lastIndexOf(
            occurrence.headForm,
          );
          if (at >= 0) {
            out.push(entryOccurrence(
              ctx, headEntry,
              occurrence.tokenIndexStart,
              occurrence.tokenIndexEnd,
              "plain-word",
              {
                surfaceOverride: {
                  surface: text.slice(
                    token.start + at,
                    token.start + at + occurrence.headForm.length,
                  ),
                  start: token.start + at,
                  end: token.start + at + occurrence.headForm.length,
                },
              },
            ));
          }
        }
      }
      continue;
    }
    if (!includeAmbiguous && occurrence.ambiguous) {
      const settledByConstruction =
        occurrence.lean !== null &&
        (occurrence.lean.source === "construction" ||
          occurrence.lean.source === "caller-knowledge") &&
        occurrence.senses.some(
          (item) => item.id === occurrence.lean?.leaningSenseId &&
            item.temporal,
        );
      if (!settledByConstruction) continue;
    }
    out.push(occurrence);
  }
  return out;
}

/**
 * Read one surface as a time form, or null when the whole
 * surface is not one form ("morning coffee", "banana").
 */
export function parseTimeSurface(
  surface: string,
  options: TimeOptions = {},
): TimeOccurrence | null {
  const trimmed = surface.trim();
  if (!trimmed) return null;
  const forms = findTimeForms(trimmed, options);
  if (forms.length !== 1) return null;
  const form = forms[0];
  return normalizeTimeForm(form.surface) ===
      normalizeTimeForm(trimmed)
    ? form
    : null;
}

export interface TimeAmbiguity {
  /** Normalized form the readings belong to. */
  key: string;
  surface: string;
  display: string;
  start: number;
  end: number;
  senses: readonly TimeSense[];
  leaningSenseId: string | null;
  source: TimeLean["source"];
  cueCounts: Readonly<Record<string, number>>;
  properNameCandidate: boolean;
}

/** Ambiguous time spellings in a passage, with their leans. */
export function timeAmbiguities(
  text: string,
  options: TimeOptions = {},
): TimeAmbiguity[] {
  return findTimeForms(text, options)
    .filter((occurrence) => occurrence.ambiguous)
    .map((occurrence) => ({
      key: normalizeTimeForm(occurrence.display),
      surface: occurrence.surface,
      display: occurrence.display,
      start: occurrence.start,
      end: occurrence.end,
      senses: occurrence.senses,
      leaningSenseId: occurrence.lean?.leaningSenseId ?? null,
      source: occurrence.lean?.source ?? "open",
      cueCounts: occurrence.lean?.cueCounts ?? {},
      properNameCandidate: occurrence.properNameCandidate,
    }));
}

// ---------------------------------------------------------------------------
// Passage profile
// ---------------------------------------------------------------------------

export const DEFAULT_TIME_SMALL_SAMPLE_WORDS = 50;
export const DEFAULT_TIME_MAX_EVIDENCE = 200;
export const DEFAULT_TIME_MAX_WORDS = 60000;

export interface TimeProfileOptions extends TimeOptions {
  maxEvidence?: number;
  maxWords?: number;
  smallSampleWords?: number;
}

export interface TimeCount {
  value: string;
  count: number;
  share: number | null;
}

export interface TimeFormCount {
  form: string;
  count: number;
}

export interface TimeProfile {
  totalWords: number;
  totalOccurrences: number;
  settledOccurrences: number;
  ambiguousOccurrences: number;
  candidateOccurrences: number;
  properNameCandidates: number;
  densityPer100Words: number | null;
  byKind: TimeCount[];
  byOrientation: TimeCount[];
  byScale: TimeCount[];
  byRegister: TimeCount[];
  byFormStyle: TimeCount[];
  byPrecision: TimeCount[];
  kindsPresent: TimeKind[];
  kindBreadth: number;
  orientationsPresent: TimeOrientation[];
  dominantKind: TimeKind | null;
  pastShare: number | null;
  presentShare: number | null;
  futureShare: number | null;
  cyclicalShare: number | null;
  durationShare: number | null;
  clockOccurrences: number;
  dateOccurrences: number;
  quantityOccurrences: number;
  phraseOccurrences: number;
  hyphenatedOccurrences: number;
  abbreviationOccurrences: number;
  yearCandidates: number;
  ambiguousForms: string[];
  formCounts: TimeFormCount[];
  evidence: TimeOccurrence[];
  smallSample: boolean;
  truncated: boolean;
  notes: string[];
}

function countRows<T extends string>(
  occurrences: readonly TimeOccurrence[],
  values: readonly T[],
  pick: (occurrence: TimeOccurrence) => T | null,
): TimeCount[] {
  const total = occurrences.length;
  return values.map((value) => {
    const count = occurrences.filter(
      (occurrence) => pick(occurrence) === value,
    ).length;
    return {
      value,
      count,
      share: total === 0 ? null : count / total,
    };
  }).filter((row) => row.count > 0);
}

function shareOf(
  occurrences: readonly TimeOccurrence[],
  predicate: (occurrence: TimeOccurrence) => boolean,
): number | null {
  if (occurrences.length === 0) return null;
  return occurrences.filter(predicate).length / occurrences.length;
}

export function analyzeTimeProfile(
  text: string,
  options: TimeProfileOptions = {},
): TimeProfile {
  const maxWords = clampLimit(
    options.maxWords, DEFAULT_TIME_MAX_WORDS,
  );
  const allTokens = tokenizeTimeText(text);
  const truncated = allTokens.length > maxWords;
  const readText = truncated && maxWords > 0
    ? text.slice(0, allTokens[maxWords - 1].end)
    : truncated
      ? ""
      : text;
  const totalWords = Math.min(allTokens.length, maxWords);
  const occurrences = findTimeForms(readText, options);
  const total = occurrences.length;
  const byKind = countRows(occurrences, TIME_KINDS, (o) => o.kind);
  const kindsPresent = TIME_KINDS.filter(
    (kind) => occurrences.some((o) => o.kind === kind),
  );
  const orientationsPresent = TIME_ORIENTATIONS.filter(
    (orientation) =>
      occurrences.some((o) => o.orientation === orientation),
  );
  const dominantKind = byKind.length === 0
    ? null
    : [...byKind].sort((a, b) => b.count - a.count)[0].value as TimeKind;
  const formCountMap = new Map<string, number>();
  for (const occurrence of occurrences) {
    const key = normalizeTimeForm(occurrence.display);
    formCountMap.set(key, (formCountMap.get(key) ?? 0) + 1);
  }
  const formCounts = [...formCountMap.entries()]
    .map(([form, count]) => ({ form, count }))
    .sort((a, b) => b.count - a.count || a.form.localeCompare(b.form));
  const ambiguousForms = [...new Set(
    occurrences.filter((o) => o.ambiguous)
      .map((o) => normalizeTimeForm(o.display)),
  )].sort();
  const smallSampleWords = clampLimit(
    options.smallSampleWords, DEFAULT_TIME_SMALL_SAMPLE_WORDS,
  );
  const smallSample = totalWords < smallSampleWords || total < 8;
  const candidateOccurrences =
    occurrences.filter((o) => !o.known).length;
  const ambiguousOccurrences =
    occurrences.filter((o) => o.ambiguous).length;
  const properNameCandidates =
    occurrences.filter((o) => o.properNameCandidate).length;
  const clockOccurrences =
    occurrences.filter((o) => o.formStyle === "clock").length;
  const dateOccurrences =
    occurrences.filter((o) => o.formStyle === "date").length;
  const quantityOccurrences =
    occurrences.filter((o) => o.quantityValue !== null).length;
  const phraseOccurrences = occurrences.filter(
    (o) => o.tokenIndexEnd - o.tokenIndexStart > 1,
  ).length;
  const notes: string[] = [];
  if (total === 0) {
    notes.push(
      "No time forms were counted in this passage; the " +
      "chronology, if any, is carried by tense and scene " +
      "order rather than by time wording.",
    );
  }
  if (smallSample && total > 0) {
    notes.push(
      `Small sample: ${total} time form${total === 1 ? "" : "s"} ` +
      `in ${totalWords} words; shares describe this passage ` +
      "only and sit lightly as texture.",
    );
  }
  if (ambiguousOccurrences > 0) {
    notes.push(
      `${ambiguousOccurrences} ambiguous candidate` +
      `${ambiguousOccurrences === 1 ? "" : "s"} ` +
      `(${ambiguousForms.join(", ")}) counted with readings ` +
      "open; cue words and constructions lean some of them, " +
      "and the lean is recorded beside each form.",
    );
  }
  if (candidateOccurrences > 0) {
    notes.push(
      `${candidateOccurrences} candidate form` +
      `${candidateOccurrences === 1 ? "" : "s"} flagged from ` +
      "shape alone, such as a bare year, a slash date, or an " +
      "unknown compound ending in a time word.",
    );
  }
  if (properNameCandidates > 0) {
    notes.push(
      `${properNameCandidates} capitalized spelling` +
      `${properNameCandidates === 1 ? "" : "s"} may be doing ` +
      "given-name work beside the time reading; the name " +
      "reading stays a candidate in the counts.",
    );
  }
  if (clockOccurrences > 0 && dateOccurrences > 0) {
    notes.push(
      "Clock dress and calendar dress share the passage: " +
      `${clockOccurrences} clock form` +
      `${clockOccurrences === 1 ? "" : "s"} beside ` +
      `${dateOccurrences} date form` +
      `${dateOccurrences === 1 ? "" : "s"}.`,
    );
  }
  const pastShare = shareOf(
    occurrences, (o) => o.orientation === "past");
  const futureShare = shareOf(
    occurrences, (o) => o.orientation === "future");
  if (pastShare !== null && futureShare !== null &&
      pastShare > 0 && futureShare > 0) {
    notes.push(
      "Past-facing and future-facing wording share the " +
      "passage; the narration looks both ways from its now.",
    );
  }
  if (truncated) {
    notes.push(
      `Reading capped at ${maxWords} words; later time forms ` +
      "in the passage sit outside these counts.",
    );
  }
  return {
    totalWords,
    totalOccurrences: total,
    settledOccurrences: total - ambiguousOccurrences,
    ambiguousOccurrences,
    candidateOccurrences,
    properNameCandidates,
    densityPer100Words: totalWords === 0
      ? null
      : (total / totalWords) * 100,
    byKind,
    byOrientation: countRows(
      occurrences, TIME_ORIENTATIONS, (o) => o.orientation),
    byScale: countRows(occurrences, TIME_SCALES, (o) => o.scale),
    byRegister: countRows(
      occurrences, TIME_REGISTERS, (o) => o.register),
    byFormStyle: countRows(
      occurrences, TIME_FORM_STYLES, (o) => o.formStyle),
    byPrecision: countRows(
      occurrences, TIME_PRECISIONS, (o) => o.precision),
    kindsPresent,
    kindBreadth: kindsPresent.length,
    orientationsPresent,
    dominantKind,
    pastShare,
    presentShare: shareOf(
      occurrences, (o) => o.orientation === "present"),
    futureShare,
    cyclicalShare: shareOf(
      occurrences, (o) => o.orientation === "cyclical"),
    durationShare: shareOf(
      occurrences, (o) => o.orientation === "duration"),
    clockOccurrences,
    dateOccurrences,
    quantityOccurrences,
    phraseOccurrences,
    hyphenatedOccurrences:
      occurrences.filter((o) => o.isHyphenated).length,
    abbreviationOccurrences:
      occurrences.filter((o) => o.abbreviation !== null).length,
    yearCandidates: occurrences.filter(
      (o) => o.formStyle === "year-candidate" ||
        o.formStyle === "decade-candidate",
    ).length,
    ambiguousForms,
    formCounts,
    evidence: occurrences.slice(
      0, clampLimit(options.maxEvidence, DEFAULT_TIME_MAX_EVIDENCE),
    ),
    smallSample,
    truncated,
    notes,
  };
}

// ---------------------------------------------------------------------------
// Comparison and segments
// ---------------------------------------------------------------------------

export interface TimeProfileDelta {
  value: string;
  shareA: number | null;
  shareB: number | null;
  delta: number | null;
}

export interface TimeProfileComparison {
  profileA: TimeProfile;
  profileB: TimeProfile;
  formsInBoth: string[];
  formsOnlyInA: string[];
  formsOnlyInB: string[];
  kindDeltas: TimeProfileDelta[];
  orientationDeltas: TimeProfileDelta[];
  scaleDeltas: TimeProfileDelta[];
  pastShareDelta: number | null;
  futureShareDelta: number | null;
  cyclicalShareDelta: number | null;
  densityDelta: number | null;
}

function deltas(
  rowsA: readonly TimeCount[],
  rowsB: readonly TimeCount[],
): TimeProfileDelta[] {
  const values = [...new Set([
    ...rowsA.map((row) => row.value),
    ...rowsB.map((row) => row.value),
  ])];
  return values.map((value) => {
    const shareA = rowsA.find((row) => row.value === value)?.share ?? 0;
    const shareB = rowsB.find((row) => row.value === value)?.share ?? 0;
    return { value, shareA, shareB, delta: shareB - shareA };
  }).sort((a, b) => a.value.localeCompare(b.value));
}

function shareDelta(
  a: number | null, b: number | null,
): number | null {
  return a === null || b === null ? null : b - a;
}

export function compareTimeProfiles(
  profileA: TimeProfile,
  profileB: TimeProfile,
): TimeProfileComparison {
  const formsA = new Set(profileA.formCounts.map((row) => row.form));
  const formsB = new Set(profileB.formCounts.map((row) => row.form));
  return {
    profileA,
    profileB,
    formsInBoth: [...formsA].filter((form) => formsB.has(form)).sort(),
    formsOnlyInA: [...formsA].filter((form) => !formsB.has(form)).sort(),
    formsOnlyInB: [...formsB].filter((form) => !formsA.has(form)).sort(),
    kindDeltas: deltas(profileA.byKind, profileB.byKind),
    orientationDeltas: deltas(
      profileA.byOrientation, profileB.byOrientation),
    scaleDeltas: deltas(profileA.byScale, profileB.byScale),
    pastShareDelta: shareDelta(profileA.pastShare, profileB.pastShare),
    futureShareDelta: shareDelta(
      profileA.futureShare, profileB.futureShare),
    cyclicalShareDelta: shareDelta(
      profileA.cyclicalShare, profileB.cyclicalShare),
    densityDelta: shareDelta(
      profileA.densityPer100Words, profileB.densityPer100Words),
  };
}

export function compareTimeTexts(
  textA: string,
  textB: string,
  options: TimeProfileOptions = {},
): TimeProfileComparison {
  return compareTimeProfiles(
    analyzeTimeProfile(textA, options),
    analyzeTimeProfile(textB, options),
  );
}

export interface TimeSegmentInput {
  label: string;
  text: string;
}

export interface TimeSegmentProfile {
  label: string;
  profile: TimeProfile;
}

export interface TimeSegmentShift {
  fromLabel: string;
  toLabel: string;
  newForms: string[];
  droppedForms: string[];
  pastShareDelta: number | null;
  futureShareDelta: number | null;
  densityDelta: number | null;
}

export interface TimeSegmentsResult {
  segments: TimeSegmentProfile[];
  shifts: TimeSegmentShift[];
}

/** Validate untrusted segment input; malformed rows are dropped. */
export function sanitizeTimeSegments(raw: unknown): TimeSegmentInput[] {
  if (!Array.isArray(raw)) return [];
  const out: TimeSegmentInput[] = [];
  for (const row of raw) {
    if (typeof row !== "object" || row === null) continue;
    const r = row as Record<string, unknown>;
    const label = typeof r.label === "string" ? r.label.trim() : "";
    const text = typeof r.text === "string" ? r.text : null;
    if (!label || text === null) continue;
    out.push({ label: label.slice(0, 120), text });
    if (out.length >= 200) break;
  }
  return out;
}

export function analyzeTimeSegments(
  segments: readonly TimeSegmentInput[],
  options: TimeProfileOptions = {},
): TimeSegmentsResult {
  const clean = sanitizeTimeSegments(segments);
  const profiles = clean.map((segment) => ({
    label: segment.label,
    profile: analyzeTimeProfile(segment.text, options),
  }));
  const shifts: TimeSegmentShift[] = [];
  for (let i = 1; i < profiles.length; i += 1) {
    const previous = profiles[i - 1];
    const current = profiles[i];
    const comparison = compareTimeProfiles(
      previous.profile, current.profile,
    );
    shifts.push({
      fromLabel: previous.label,
      toLabel: current.label,
      newForms: comparison.formsOnlyInB,
      droppedForms: comparison.formsOnlyInA,
      pastShareDelta: comparison.pastShareDelta,
      futureShareDelta: comparison.futureShareDelta,
      densityDelta: comparison.densityDelta,
    });
  }
  return { segments: profiles, shifts };
}

// ---------------------------------------------------------------------------
// Descriptions, staying descriptive
// ---------------------------------------------------------------------------

export function describeTimeEntry(item: TimeCatalogEntry): string {
  const readings = item.senses
    .map((itemSense) => `${itemSense.label}: ${itemSense.gloss}`)
    .join("; ");
  const length = item.durationLabel
    ? ` Length: ${item.durationLabel}.`
    : "";
  return `${item.display} — ${item.kind}, ${item.orientation}-facing, ` +
    `${item.scale} scale, ${item.precision} precision, ` +
    `${item.register} register. ${item.gloss}.${length} ` +
    `Readings: ${readings}. ${item.note}`;
}

export function describeTimeOccurrence(
  occurrence: TimeOccurrence,
): string {
  const parts: string[] = [
    `"${occurrence.surface}" — ${occurrence.kind}, ` +
    `${occurrence.orientation}-facing, ${occurrence.scale} scale, ` +
    `${occurrence.formStyle} dress`,
  ];
  if (occurrence.quantityValue !== null &&
      occurrence.quantityUnit !== null) {
    parts.push(
      `quantity ${occurrence.quantityValue} ${occurrence.quantityUnit}` +
      (occurrence.approxDurationSeconds !== null
        ? `, about ${occurrence.approxDurationSeconds} seconds ` +
          `(${occurrence.durationCertainty})`
        : ""),
    );
  }
  if (occurrence.clockHour !== null) {
    parts.push(
      `clock ${occurrence.clockHour}:` +
      `${String(occurrence.clockMinute ?? 0).padStart(2, "0")}` +
      (occurrence.meridiem ? ` ${occurrence.meridiem}` : "") +
      (occurrence.minutesSinceMidnight !== null
        ? `, ${occurrence.minutesSinceMidnight} minutes since midnight`
        : ", morning or evening open"),
    );
  }
  if (occurrence.dateMonth !== null || occurrence.dateOrderAmbiguous) {
    parts.push(occurrence.dateOrderAmbiguous
      ? "slash date with month/day order open"
      : `date month ${occurrence.dateMonth}` +
        (occurrence.dateDay !== null
          ? ` day ${occurrence.dateDay}` : "") +
        (occurrence.dateYear !== null
          ? ` year ${occurrence.dateYear}` : ""));
  }
  if (occurrence.exactness !== "unmarked") {
    parts.push(
      `${occurrence.exactness} by "${occurrence.exactnessMarker}"`,
    );
  }
  if (!occurrence.known && occurrence.candidateReason) {
    parts.push(occurrence.candidateReason);
  }
  if (occurrence.ambiguous && occurrence.lean) {
    const labels = occurrence.senses
      .map((item) => item.label).join(", ");
    parts.push(occurrence.lean.leaningSenseId === null
      ? `readings open (${labels}); candidates stay open`
      : `readings (${labels}) lean toward ` +
        `${occurrence.lean.leaningSenseId} by ` +
        `${occurrence.lean.source}; candidates stay open`);
  }
  if (occurrence.properNameCandidate) {
    parts.push("capitalized spelling may be doing given-name work");
  }
  return `${parts.join("; ")}.`;
}
