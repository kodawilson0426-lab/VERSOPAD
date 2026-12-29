// Hyperbole depth analyzer (wave 26, lane 2; wording that
// stretches or shrinks the size of a thing — hyperbole,
// understatement, litotes, and meiosis — read only where the
// page leaves observable wording: scale words, stated numbers,
// absolute claims, negated opposites, and the framing that
// tells a reader how literally to take them. Descriptive
// readings in the engine's §4.0 spirit).
//
// Neighbouring modules already read nearby ground, and this
// one is careful not to re-read it:
//   - engine/ironyDepth.ts reads understatement wording as
//     one signal among praise, mishap, and set formulas, and
//     asks what stands beside it. This module asks the scale
//     question irony leaves open: which way does the wording
//     push the size of the thing, how far do the stated
//     numbers reach, and does the same line stretch and
//     shrink at once?
//   - engine/rhetoric.ts reads figures of arrangement and
//     contradiction, litotes among them, as named devices.
//     Here a negated opposite ("not unwelcome", "no small
//     feat") is read as a scale move in its own right, with
//     the negation, the word it negates, and the company
//     around it named.
//   - engine/toneDepth.ts reads attitude families, including
//     intensifying wording. It counts those words as tone.
//     This module asks what the intensifier is attached to —
//     a number, an absolute, a bodily extremity — and
//     whether framing wording ("literally", "so to speak")
//     stands near it, pulling the reading toward or away
//     from the literal.
//   - engine/metaphorDepth.ts and engine/imageryDepth.ts
//     read vehicle and image. A mountain or an ocean here is
//     read only as scale wording — size borrowed from a
//     large thing — never as a claim about what the image
//     means.
//   - engine/voiceDepth.ts reads who is speaking. Here voice
//     and section are carriers only: which voice stretches,
//     which shrinks, and whether the two directions are ever
//     given to the same voice.
// This module asks the scale questions those leave open, over
// lines that may carry a voice label, a section, and a stanza
// position:
//   - signal inventory: which catalogued scale signals the
//     page carries — amplification, superlatives, absolute
//     claims, numeric wording, bodily extremity,
//     understatement, litotes, meiosis, and framing — the
//     direction each pushes (up, down, or either), how each
//     is worded, negated, quoted, or emphasised, and where
//     each first and last stands, with the writer's own
//     signals added and any signal removable;
//   - candidate instances: every written line carrying at
//     least one signal, read for the directions present,
//     the kinds present, punctuation cues, quotation,
//     negation, emphasis, the stated numbers standing in the
//     line, and the plain reading that stands beside the
//     stretched or shrunken one;
//   - scale and number: every stated number, digit or
//     spelled, read for its value where the wording states
//     one, its magnitude band, whether its shape is round,
//     the unit wording beside it, and how the stated values
//     move from one standing to the next;
//   - understatement and litotes: the downward wording on
//     its own — shrinking qualifiers, belittling names, and
//     negated-opposite patterns the catalog phrases do not
//     already cover — and how it shares lines with upward
//     wording;
//   - framing and voice: framing wording that pulls toward
//     the literal ("literally", "no joke") or away from it
//     ("so to speak", "as it were"), what it stands near,
//     which voices and sections carry which directions, and
//     whom the wording near a signal points at;
//   - declared instances: stretches and shrinkings the
//     writer declares — the wording as written, the plainer
//     wording where they state it, the subject, and the
//     direction where they state one — read against the
//     page, with candidate instances nobody declared named;
//   - system and shapes: which signal kinds meet inside a
//     line, linked groups and isolated kinds, distribution
//     across thirds and stanzas, returning signals, kind
//     succession, the most crowded line, and exact
//     operational matches for scale architectures — a single
//     amplified line, an understated piece, both directions
//     in one line, an absolute frame, rising stated numbers,
//     a framed amplification, a returning litotes, a late
//     amplification, voices split by direction, a declared
//     instance absent, a candidate nobody declared, and a
//     piece with no catalogued signal at all — every match
//     listed, none declared the piece's meaning.
//
// Descriptive, not a grade: there is deliberately no score,
// rank, severity, or error field anywhere in this module. A
// piece built on one vast claim, a piece that shrinks every
// large thing to a trifle, a piece that stretches and
// shrinks in the same breath, and a piece with no signal the
// catalog knows are each described as what they are; all of
// those shapes have long traditions behind them, from the
// tall tale to the dry aside. Counts say where the wording
// stands and which way it pushes; they say nothing about
// whether a stretch is intended or lands, which is the
// writer's and the reader's knowledge.
//
// Honesty rules, same as the rest of the engine: a stretch
// lives in a reading, not in spelling, so every instance
// here is a candidate whose evidence names the observable
// shape behind it — the wording, its direction, the numbers
// stated, and the cues around them. "I waited forever" may
// be complaint, comedy, devotion, or a character the piece
// disagrees with, and each signal kind carries that
// counter-reading beside its reading. A stated number may be
// a census figure, an astronomer's distance, or a boast, and
// the numeric reading names the value and band without
// settling which. Negated wording ("not enormous") is
// counted in the inventory and named in its line, but a line
// whose signals all stand negated is never read as stretched
// or shrunken in the direction of the negated words. The
// catalog is an authored starting vocabulary, not a census
// of scale wording: a family's or a trade's own vast phrase
// stays invisible until the writer adds it. Form matching
// gathers inflections by shared candidate bases, with guards
// so a stem does not gather its derived kin ("end" does not
// gather "endless", "literal" does not gather "literally");
// where two signals overlap, the longer wording stands
// ("not half bad" over "not bad", "a thousand times" read
// once as a number) and the shorter is not counted twice.
// Unlabelled lines are never assigned a guessed voice or
// section, and tables follow occurrence count then first
// appearance, or first appearance alone, never worth.
//
// Pure functions only: no storage, no DOM, no clock, no
// randomness.

import {
  motifWordBases,
  normalizeMotifWord,
  normalizeMotifWords,
} from "./motifDepth";
import { ORIGINAL_PROVENANCE, type Provenance } from "./types";

export const HYPERBOLE_DEPTH_VERSION = "hyperbole-depth-1";

/** Written lines read in one piece; more are counted and named. */
export const MAX_HYPERBOLE_LINES = 20_000;
/** Word tokens read in one piece; more are counted and named. */
export const MAX_HYPERBOLE_WORDS = 200_000;
/** Present signals listed; the present count stays exact. */
export const MAX_HYPERBOLE_SIGNALS_LISTED = 24;
/** Instances listed per reading; the instance count stays exact. */
export const MAX_HYPERBOLE_INSTANCES_LISTED = 24;
/** Occurrences listed per signal; the count stays exact. */
export const MAX_HYPERBOLE_OCCURRENCES_LISTED = 24;
/** Exact forms listed per signal; the form count stays exact. */
export const MAX_HYPERBOLE_FORMS_LISTED = 12;
/** Stated numbers listed; the number count stays exact. */
export const MAX_HYPERBOLE_NUMBERS_LISTED = 24;
/** Co-occurring kind rows listed; the row count stays exact. */
export const MAX_HYPERBOLE_MEETINGS_LISTED = 24;
/** Voice/section rows listed; the row count stays exact. */
export const MAX_HYPERBOLE_GROUPS_LISTED = 128;
/** Writer-added signals read; more are counted and named. */
export const MAX_ADDITIONAL_HYPERBOLE_SIGNALS = 64;
/** Declared instances read; more are counted and named. */
export const MAX_DECLARED_HYPERBOLE_INSTANCES = 64;
/** Forms read per declared or writer-added wording list. */
export const MAX_HYPERBOLE_FORMS_PER_LIST = 24;
/**
 * Default neighbouring written lines across which framing
 * wording still reads as standing beside a signal.
 */
export const DEFAULT_HYPERBOLE_LINE_WINDOW = 1;
/** Default word window for subject proximity on a line. */
export const DEFAULT_HYPERBOLE_SUBJECT_WINDOW_WORDS = 6;

/* ------------------------------------------------------------------ */
/* Feature catalog                                                     */
/* ------------------------------------------------------------------ */

export type HyperboleDepthFeatureId =
  | "signal-inventory"
  | "candidate-instances"
  | "scale-and-number"
  | "understatement-and-litotes"
  | "framing-and-voice"
  | "declared-instances"
  | "system-and-shapes";

export interface HyperboleDepthFeature {
  id: HyperboleDepthFeatureId;
  name: string;
  /** The practice this reading comes from. Always present. */
  tradition: string;
  definition: string;
  /** How this module sees it, in plain language. */
  detection: string;
  /** Where that sight runs out. */
  limits: string;
  /** Original example written for VersoPad. */
  example: string;
  provenance: Provenance;
}

const FEATURE_PROVENANCE: Provenance = {
  ...ORIGINAL_PROVENANCE,
  version: HYPERBOLE_DEPTH_VERSION,
  note: "Original authored descriptions of standard scale shapes; no verse, examples, or wording copied from any poem or text.",
};

function feature(
  partial: Omit<HyperboleDepthFeature, "provenance">,
): HyperboleDepthFeature {
  return { ...partial, provenance: FEATURE_PROVENANCE };
}

export const HYPERBOLE_DEPTH_FEATURES: readonly HyperboleDepthFeature[] = [
  feature({
    id: "signal-inventory",
    name: "Signal inventory",
    tradition:
      "hyperbole and its downward kin in lyric, song, tall tale, sermon, and the dry aside: wording that stretches or shrinks the size of a thing",
    definition:
      "The catalogued signals a piece carries — amplification, superlatives, absolute claims, numeric wording, bodily extremity, understatement, litotes, meiosis, and framing — the direction each pushes, how each is worded, how often it stands negated, quoted, or emphasised, and where it first and last stands.",
    detection:
      "Words and phrases are matched against an authored catalog, each signal carrying its own wordings and direction, with ordinary English inflections folded back to the listed form and derived kin kept apart. Where signals overlap, the longer wording stands and the shorter is not counted again. Negation is read from wording just before the signal; quotation and emphasis from the marks around it.",
    limits:
      "The catalog is a starting vocabulary, not a census of scale wording: a private family phrase for vastness or smallness stays invisible until the writer adds it. A listed word also stands in plain uses (\"a mountain road\"), so the inventory describes the signal vocabulary present, not a verdict on any single line.",
    example: "a mountain of laundry, a mere trifle of a morning",
  }),
  feature({
    id: "candidate-instances",
    name: "Candidate instances",
    tradition:
      "the stretched or shrunken claim itself, in boast, complaint, devotion, comedy, and deadpan report",
    definition:
      "Every written line carrying at least one catalogued signal, read for the directions and kinds present, whether the line stretches, shrinks, does both, rests on an absolute, or is framed toward or away from the literal, with its punctuation cues and the stated numbers standing in it.",
    detection:
      "A line becomes a candidate instance when a signal stands in it. Its shape follows stated rules over the directions of its unnegated signals and the presence of framing or absolute wording. The evidence names the wordings found; the counter-reading names the plain account that stands beside them. A line whose signals all stand negated is named as negated wording, not read in the negated direction.",
    limits:
      "Standing in a line is observable; meaning more or less than the words say is the writer's reading. The vast claim may be a character's boast the piece disagrees with, and the shrunken one may be tact or precision. A stretch carried by scene and structure with no catalogued wording is not seen here.",
    example: "I have told you a thousand times, it was nothing",
  }),
  feature({
    id: "scale-and-number",
    name: "Scale and number",
    tradition:
      "numeric exaggeration and its plain counterpart: counts, measures, and magnitudes stated in digits or spelled out",
    definition:
      "Every stated number in the piece — digit or spelled — read for its value where the wording states one, its magnitude band from below-one to trillions and beyond, whether its shape is round, the unit wording beside it, and how consecutive stated values rise, fall, or hold.",
    detection:
      "Digit groups are read with their commas, decimals, and percent marks. Spelled numbers are read by the ordinary English number grammar, so \"two thousand five hundred\" states one value. A band names the size of the stated value only. Multiplier wording (twice, tenfold, a hundred percent) is read in the inventory and named beside the numbers.",
    limits:
      "A stated value is not a claim about the world: a million may be a census, a distance, a price, or a boast, and this reading does not settle which. Numbers carried by dates, addresses, and verse numbering stand in the count like any other, named by their band and unit wording where present.",
    example: "a hundred years of rain, 1,000 miles of road",
  }),
  feature({
    id: "understatement-and-litotes",
    name: "Understatement and litotes",
    tradition:
      "the downward figures: understatement that shrinks a thing, litotes that affirms by negating its opposite, and meiosis that belittles by naming a thing small",
    definition:
      "The downward wording read on its own — shrinking qualifiers, belittling names, and negated-opposite patterns — how it divides among understatement, litotes, and meiosis, and how often it shares a line or a neighbourhood with upward wording.",
    detection:
      "Catalogued downward signals are counted by kind. Beyond the catalog phrases, a pattern reading finds a negation standing just before a negatively-built word (\"not ungrateful\", \"not inconsiderable\") or a smallness word (\"no small feat\"), skipping ground a catalog phrase already covers so nothing is counted twice.",
    limits:
      "Shrinking wording is also the wording of tact, precision, and honest smallness; a speaker may genuinely rate the thing small. The pattern reading sees negation beside a negatively-built word, not the affirmation a reader may hear inside it.",
    example: "not a bad haul, no small thing, a mere speck of trouble",
  }),
  feature({
    id: "framing-and-voice",
    name: "Framing and voice",
    tradition:
      "the teller's hand on the scale: framing that swears to the literal or waves it away, and the voices a piece gives its stretches and shrinkings to",
    definition:
      "Framing wording that pulls toward the literal (\"literally\", \"no joke\", \"I swear\") or away from it (\"so to speak\", \"as it were\"), what it stands near inside the stated window, which voices and sections carry which directions, and whom the wording near a signal points at — the self, an addressed you, a third person, or a named candidate.",
    detection:
      "Framing signals carry their own direction: toward-literal framing pushes up, hedging framing pushes down, and either-direction framing is named as such. Voice and section follow the labels the writer supplied; unlabelled lines stay unlabelled. A subject candidate is the nearest pronoun or capitalised mid-line word within the stated word window on the signal's line.",
    limits:
      "Framing is a claim about how to take the wording, not a settlement of it: \"literally\" itself is often the stretch. Proximity is not aim: the nearest pronoun may belong to another clause, and a capitalised word may be a place or a title rather than a person.",
    example: "literally the whole town, so to speak, was asleep",
  }),
  feature({
    id: "declared-instances",
    name: "Declared instances",
    tradition:
      "the writer's stated design read against the draft, as declared readings elsewhere in the engine keep intention and page visibly separate",
    definition:
      "Stretches and shrinkings the writer declares — the wording as written, the plainer wording where they state it, the subject, and the direction where they state one — read against the page: where the declared wording stands, what signals stand near it, whether the plainer wording or the subject wording appears at all, which declarations are absent at their stated wording, and which candidate instances nobody declared.",
    detection:
      "Declared wordings are matched by form family across the written lines. A declaration reads as present or absent at its stated wording; the plainer wording reads as present, absent, or not stated. A candidate instance counts as undeclared when none of its signal wordings meets a declared wording.",
    limits:
      "A declaration is read at the wording stated: a stretch the writer carries in other words, or in scene and structure alone, reads as absent here, and that absence describes the wording, not the intention. The plainer side of a stretch often never reaches the page at all, so an absent plainer wording is an ordinary shape, named plainly.",
    example: "declared: \"a thousand years\" for a long wait, plainer \"all afternoon\"",
  }),
  feature({
    id: "system-and-shapes",
    name: "System and shapes",
    tradition:
      "structural reading of a piece as a field of scale moves: which kinds meet, which stand alone, and the named architectures stretching and shrinking can take across a whole draft",
    definition:
      "How the signal kinds present relate to each other — meetings inside a line, linked groups, isolated kinds — how instances distribute across thirds, stanzas, voices, and sections, which signals return, how kinds succeed each other, and exact matches for named scale shapes, from a single amplified line to a piece with no catalogued signal at all.",
    detection:
      "Two kinds meet when their occurrences share a written line; groups are the connected sets of meeting kinds. Thirds follow written-line position. Each named shape states its operational rule in its definition, and every match lists the signals and lines that satisfy it.",
    limits:
      "Sharing a line is not the same as interacting: a vast word and a small word can stand in one line as plain sequence. Shape matches are exact readings of stated rules, offered as architectures to recognise or refuse; a piece can match several shapes, or none, without either saying how it should be built.",
    example: "one vast claim opening, the same claim shrunk to a trifle closing",
  }),
];

export const HYPERBOLE_DEPTH_FEATURE_IDS: readonly HyperboleDepthFeatureId[] =
  HYPERBOLE_DEPTH_FEATURES.map((f) => f.id);

export function getHyperboleDepthFeature(
  id: string,
): HyperboleDepthFeature | null {
  return HYPERBOLE_DEPTH_FEATURES.find((f) => f.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Signal catalog                                                      */
/* ------------------------------------------------------------------ */

/** Which way a signal pushes the size of its subject. */
export type HyperboleDirection = "up" | "down" | "either";

export const HYPERBOLE_DIRECTIONS: readonly HyperboleDirection[] = [
  "up",
  "down",
  "either",
];

export type HyperboleSignalKind =
  | "amplification"
  | "superlative"
  | "absolute"
  | "numeric"
  | "extremity"
  | "understatement"
  | "litotes"
  | "meiosis"
  | "framing";

export interface HyperboleKind {
  id: HyperboleSignalKind;
  name: string;
  /** Direction this kind pushes unless a signal states its own. */
  direction: HyperboleDirection;
  description: string;
  /** The plain reading that stands against a scale reading here. */
  counterReading: string;
  provenance: Provenance;
}

export const HYPERBOLE_CATALOG_PROVENANCE: Provenance = {
  ...ORIGINAL_PROVENANCE,
  version: HYPERBOLE_DEPTH_VERSION,
  note: "Original authored starting vocabulary of scale signals and their wordings; a writer-extensible list, not a dictionary of exaggerated or understated usage.",
};

function kind(
  id: HyperboleSignalKind,
  name: string,
  direction: HyperboleDirection,
  description: string,
  counterReading: string,
): HyperboleKind {
  return {
    id,
    name,
    direction,
    description,
    counterReading,
    provenance: HYPERBOLE_CATALOG_PROVENANCE,
  };
}

export const HYPERBOLE_KINDS: readonly HyperboleKind[] = [
  kind("amplification", "Amplification", "up", "Scale and magnitude wording that enlarges: enormous, endless, forever, a mountain of, oceans of.", "The large word may be plain description of a large thing — a mountain road, an endless plain on a map — with no stretch intended."),
  kind("superlative", "Superlative", "up", "Wording that places a thing at the end of its scale: the best, the worst, the biggest, second to none, of all time.", "The superlative may be a settled ranking the piece stands behind, a title, or a name, stated at face value."),
  kind("absolute", "Absolute claim", "either", "Wording that leaves no exception standing: always, never, everyone, nobody, everything, nothing, without exception.", "The absolute may be a rule, a vow, or a plain universal the piece means exactly, and some absolutes shrink by emptying rather than enlarge by filling."),
  kind("numeric", "Numeric wording", "up", "Number wording at large or multiplying size: hundreds, thousands, millions, countless, tenfold, a hundred percent.", "The number may be a count, a price, a distance, or a date, stated because it is the figure and not to stretch anything."),
  kind("extremity", "Bodily extremity", "up", "Wording that pushes a body or a limit to its end: starving, freezing, dying of, killing me, impossible, unbearable.", "The extremity may be report — real hunger, real cold, a real limit reached — and the body may be exactly as described."),
  kind("understatement", "Understatement", "down", "Wording that shrinks a thing by qualifying it: a bit, somewhat, slightly, rather, kind of, could be better.", "The shrinking may be tact, precision, or a speaker who genuinely rates the thing small."),
  kind("litotes", "Litotes", "down", "Affirmation by negating the opposite: not bad, no small feat, not uncommon, not without reason. The wording shrinks; the affirmation inside it may not.", "The negation may be plain denial with no affirmation inside it, or a careful hedge between two plain statements."),
  kind("meiosis", "Meiosis", "down", "Belittling by naming a thing small: a mere trifle, just a speck, a drop in the ocean, a shred of, at most.", "The small name may fit the thing exactly — a speck is a speck — or be a term of affection rather than a shrinking."),
  kind("framing", "Framing", "either", "Wording that tells a reader how literally to take what stands near it: literally, no joke, I swear, so to speak, as it were, to say the least.", "The framing may be plain emphasis, habit, or a discourse marker with no scale claim attached to it at all."),
];

export const HYPERBOLE_KIND_IDS: readonly HyperboleSignalKind[] =
  HYPERBOLE_KINDS.map((entry) => entry.id);

export function getHyperboleKind(id: string): HyperboleKind | null {
  return HYPERBOLE_KINDS.find((entry) => entry.id === id) ?? null;
}

export type HyperboleSignalOrigin = "catalog" | "writer-added";

export interface HyperboleSignal {
  id: string;
  /** Display name, usually the first wording. */
  name: string;
  kind: HyperboleSignalKind;
  /** Direction this signal pushes; may differ from its kind. */
  direction: HyperboleDirection;
  origin: HyperboleSignalOrigin;
  /** Wordings that carry this signal; inflections gather. */
  forms: readonly string[];
  /** The scale move this signal can carry, in plain language. */
  reading: string;
  /** The plain reading that stands against a scale reading. */
  counterReading: string;
  provenance: Provenance;
}

type SignalRow = readonly [
  id: string,
  kind: HyperboleSignalKind,
  forms: readonly string[],
  reading: string,
  direction?: HyperboleDirection,
];

const SIGNAL_ROWS: readonly SignalRow[] = [
  // Amplification: scale and magnitude wording.
  ["enormous", "amplification", ["enormous"], "Size stated past the ordinary large; the word itself does the stretching."],
  ["gigantic", "amplification", ["gigantic"], "Size borrowed from giants; a thing measured against a mythic body."],
  ["colossal", "amplification", ["colossal"], "Size borrowed from statues; the subject stands at monument scale."],
  ["mammoth", "amplification", ["mammoth"], "Size borrowed from an extinct animal; bulk with deep time in it."],
  ["monumental", "amplification", ["monumental"], "Size or weight at monument scale, whether of a task or a feeling."],
  ["astronomical", "amplification", ["astronomical"], "Size borrowed from the distances between stars, often for a price or a count."],
  ["staggering", "amplification", ["staggering"], "Size stated by its effect on the body that meets it: it makes the bearer stagger."],
  ["overwhelming", "amplification", ["overwhelming", "overwhelmed"], "Size stated as a flood over the head; the subject covers whoever stands in it."],
  ["endless", "amplification", ["endless", "endlessly"], "Duration or extent with the end removed; the line runs past where an ending would stand."],
  ["infinite", "amplification", ["infinite", "infinitely", "infinity"], "Extent with no bound stated at all; the largest scale word the catalog carries."],
  ["boundless", "amplification", ["boundless"], "Extent with its boundary denied; the fence is named to be removed."],
  ["limitless", "amplification", ["limitless"], "Extent with its limit denied; the ceiling is named to be lifted."],
  ["immeasurable", "amplification", ["immeasurable", "immeasurably"], "Size placed past measuring; the ruler is set down as too short."],
  ["forever", "amplification", ["forever"], "Duration stretched to the end of time; a wait, a love, or a grudge at full length."],
  ["eternity", "amplification", ["eternity", "eternal", "eternally"], "Duration at the scale of eternity; the longest clock a line can borrow."],
  ["for-ages", "amplification", ["for ages", "ages and ages"], "Duration in ages; a stretch of time counted in eras rather than hours."],
  ["mountain-of", "amplification", ["mountain of", "mountains of", "mountain"], "Bulk borrowed from a mountain; a pile measured against geology."],
  ["ocean-of", "amplification", ["ocean of", "oceans of", "ocean"], "Extent borrowed from an ocean; a feeling or a supply at sea scale."],
  ["sea-of", "amplification", ["sea of", "seas of"], "Extent borrowed from a sea; faces, troubles, or lights spread to the horizon."],
  ["flood-of", "amplification", ["flood of", "floods of", "flooded with"], "Quantity arriving as water arrives: all at once and past the banks."],
  ["avalanche", "amplification", ["avalanche of", "avalanche"], "Quantity arriving as a mountainside arrives: sudden, total, and burying."],
  ["tons-of", "amplification", ["tons of", "ton of"], "Weight borrowed for quantity; a supply weighed rather than counted."],
  ["loads-of", "amplification", ["loads of", "load of"], "Quantity in cartloads; the pile is the measure."],
  ["heaps-of", "amplification", ["heaps of", "heap of"], "Quantity in heaps; the mound is the measure."],
  ["piles-of", "amplification", ["piles of", "pile of"], "Quantity in piles; the stack is the measure."],
  ["whole-world", "amplification", ["whole world", "entire world", "all the world"], "Extent at world scale; the subject covers the map entire."],
  ["whole-universe", "amplification", ["whole universe", "entire universe", "universe"], "Extent at universe scale; the widest container a line can name."],
  ["sky-high", "amplification", ["sky high", "to the sky", "touch the sky"], "Height measured against the sky; the subject reaches the ceiling of the visible."],
  ["earth-shattering", "amplification", ["earth shattering", "earthshaking", "earth shaking"], "Force measured against the planet; a news or a noise that moves the ground."],
  ["deafening", "amplification", ["deafening"], "Sound stated past hearing; the ear is the limit the noise crosses."],
  ["blinding", "amplification", ["blinding"], "Light stated past seeing; the eye is the limit the brightness crosses."],
  ["all-day-long", "amplification", ["all day long", "all night long"], "Duration filling the whole day or night, with the filling stated outright."],
  // Superlatives: the end of a scale.
  ["best", "superlative", ["best", "best ever"], "The top of the scale claimed in one word; everything else stands below it."],
  ["worst", "superlative", ["worst", "worst ever"], "The bottom of the scale claimed in one word; everything else stands above it."],
  ["biggest", "superlative", ["biggest", "biggest ever"], "Size at the end of its scale; no larger candidate is left standing."],
  ["smallest", "superlative", ["smallest", "smallest ever"], "Size at the small end of its scale; the superlative form shrinks here.", "down"],
  ["greatest", "superlative", ["greatest", "greatest ever"], "Greatness at the end of its scale, claimed over every rival."],
  ["finest", "superlative", ["finest"], "Quality at the fine end of its scale; the best of its kind, stated plainly."],
  ["strongest", "superlative", ["strongest"], "Strength at the end of its scale; no stronger candidate stands."],
  ["weakest", "superlative", ["weakest"], "Strength at its low end; the superlative form shrinks here.", "down"],
  ["fastest", "superlative", ["fastest"], "Speed at the end of its scale; the race is settled in one word."],
  ["slowest", "superlative", ["slowest"], "Speed at its low end; the slowest candidate, named at full stretch.", "down"],
  ["loudest", "superlative", ["loudest"], "Sound at the end of its scale; every other noise stands under it."],
  ["quietest", "superlative", ["quietest"], "Sound at its low end; quiet claimed past every rival quiet.", "down"],
  ["brightest", "superlative", ["brightest"], "Light at the end of its scale; the brightest candidate, named."],
  ["darkest", "superlative", ["darkest"], "Dark at the end of its scale; a night or a mood at full depth."],
  ["happiest", "superlative", ["happiest"], "Joy at the end of its scale; no happier standing is left above it."],
  ["saddest", "superlative", ["saddest"], "Sorrow at the end of its scale; the low end claimed outright."],
  ["longest", "superlative", ["longest"], "Length or duration at the end of its scale; the longest wait, road, or night."],
  ["shortest", "superlative", ["shortest"], "Length at its low end; the shortest candidate, named at full shrink.", "down"],
  ["highest", "superlative", ["highest"], "Height at the end of its scale; the topmost standing claimed."],
  ["lowest", "superlative", ["lowest"], "Height at its low end; the bottommost standing claimed.", "down"],
  ["of-all-time", "superlative", ["of all time"], "The scale widened to all of time; every era's candidates stand in the comparison."],
  ["second-to-none", "superlative", ["second to none"], "Rank at the top stated by denying the runner-up a place above."],
  ["number-one", "superlative", ["number one"], "The top place claimed by its number; the list is settled at its head."],
  ["one-and-only", "superlative", ["one and only"], "Singularity claimed outright; the class is shrunk to one member."],
  // Absolute claims: no exception left standing.
  ["always", "absolute", ["always"], "Time with no exception; every occasion is gathered into the claim."],
  ["never", "absolute", ["never", "never ever"], "Time emptied of the event; no occasion is left where it happens."],
  ["everyone", "absolute", ["everyone", "everybody"], "People with no exception; the whole company is gathered in."],
  ["everything", "absolute", ["everything"], "Things with no exception; the whole inventory is gathered in."],
  ["everywhere", "absolute", ["everywhere"], "Place with no exception; every location is gathered in."],
  ["nobody", "absolute", ["nobody", "no one", "not a soul"], "People emptied out; no candidate is left standing in the claim."],
  ["nothing", "absolute", ["nothing"], "Things emptied out; the inventory is stated at zero."],
  ["nowhere", "absolute", ["nowhere"], "Place emptied out; no location is left where the thing stands."],
  ["none", "absolute", ["none"], "Count stated at zero with the whole class in view."],
  ["every-single", "absolute", ["every single", "each and every"], "The universal doubled; each member is named to close the last gap."],
  ["all-the-time", "absolute", ["all the time"], "Time filled entire; the event stands at every hour the claim covers."],
  ["every-time", "absolute", ["every time"], "Occasions with no exception; each trial is gathered into the claim."],
  ["without-exception", "absolute", ["without exception", "no exception", "no exceptions"], "The exception denied by name; the rule is stated with its loophole closed."],
  ["completely", "absolute", ["completely", "complete"], "Degree filled entire; no remainder is left outside the claim."],
  ["totally", "absolute", ["totally"], "Degree filled entire in the vernacular; the whole of the thing, claimed."],
  ["entirely", "absolute", ["entirely"], "Degree filled entire; the claim covers the subject edge to edge."],
  ["utterly", "absolute", ["utterly"], "Degree filled entire with ceremony; nothing of the subject stands outside."],
  ["wholly", "absolute", ["wholly"], "Degree filled entire in the formal register; the whole, without remainder."],
  ["not-ever", "absolute", ["not ever", "not once"], "The event denied across all its occasions; the zero is stated with emphasis."],
  // Numeric wording: large counts and multipliers.
  ["hundreds", "numeric", ["hundreds of", "hundreds", "hundred"], "Count at the hundreds; the first band where counting by hand gives up."],
  ["thousands", "numeric", ["thousands of", "thousands", "thousand"], "Count at the thousands; a crowd, a debt, or a wait at four figures."],
  ["millions", "numeric", ["millions of", "millions", "million"], "Count at the millions; the band where a number becomes a landscape."],
  ["billions", "numeric", ["billions of", "billions", "billion"], "Count at the billions; population and fortune scale."],
  ["trillions", "numeric", ["trillions of", "trillions", "trillion"], "Count at the trillions; the band of national debts and star counts."],
  ["zillion", "numeric", ["zillion", "zillions", "gazillion", "bazillion"], "A coined number past counting; the joke is that no figure is even pretended."],
  ["countless", "numeric", ["countless"], "Count placed past counting; the tally is abandoned as too long."],
  ["innumerable", "numeric", ["innumerable"], "Count placed past numbering, in the formal register."],
  ["myriad", "numeric", ["myriad"], "Count at ten thousand by its old meaning, now a word for a multitude."],
  ["dozens", "numeric", ["dozens of", "dozens", "dozen"], "Count in dozens; the market measure, stretched past the stall."],
  ["twice", "numeric", ["twice", "thrice"], "The count doubled or trebled in one word; the multiplier is the claim."],
  ["double", "numeric", ["doubled", "double"], "The measure doubled; twice the size, stated as a single move."],
  ["triple", "numeric", ["tripled", "triple"], "The measure trebled; threefold size in one word."],
  ["quadruple", "numeric", ["quadrupled", "quadruple"], "The measure quadrupled; fourfold size in one word."],
  ["tenfold", "numeric", ["tenfold"], "The measure multiplied by ten; an order of magnitude in one word."],
  ["hundredfold", "numeric", ["hundredfold"], "The measure multiplied by a hundred; two orders of magnitude in one word."],
  ["thousandfold", "numeric", ["thousandfold"], "The measure multiplied by a thousand; three orders of magnitude in one word."],
  ["hundred-percent", "numeric", ["hundred percent", "thousand percent"], "Effort or certainty stated past the whole; the percent scale is overfilled."],
  ["a-thousand-times", "numeric", ["thousand times", "million times"], "Repetition counted in thousands; the telling, the trying, or the loving, tallied vast."],
  // Bodily extremity: a body or a limit at its end.
  ["starving", "extremity", ["starving", "starved"], "Hunger stated at famine pitch; the body is the measure of the wait for food."],
  ["dying-of", "extremity", ["dying of", "die of", "could die", "dying"], "A feeling stated at the edge of death; boredom, thirst, or love at final pitch."],
  ["freezing", "extremity", ["freezing", "froze", "frozen solid"], "Cold stated at the freezing point of the body itself."],
  ["boiling", "extremity", ["boiling"], "Heat stated at the boiling point; the body as a kettle."],
  ["melting", "extremity", ["melting"], "Heat stated as a change of state; the body losing its shape."],
  ["drowning", "extremity", ["drowning", "drowned in"], "Quantity or feeling stated as water over the head."],
  ["suffocating", "extremity", ["suffocating"], "Air stated as running out; a room, a love, or a duty at choking pitch."],
  ["exploding", "extremity", ["exploding", "explode", "bursting", "about to burst"], "Pressure stated at the bursting point; a head, a heart, or a secret at its limit."],
  ["killing-me", "extremity", ["killing me", "kill me", "killing us"], "A nuisance or a joy stated as lethal; the speaker at the end of endurance."],
  ["to-death", "extremity", ["bored to death", "scared to death", "worried to death", "to death"], "A feeling carried to death; the endpoint is the measure."],
  ["dead-tired", "extremity", ["dead tired", "drop dead"], "Tiredness stated with death in it; rest as the only remedy left."],
  ["impossible", "extremity", ["impossible"], "A limit stated as absolute; the task stands past what can be done."],
  ["unbearable", "extremity", ["unbearable", "unbearably"], "Weight stated past bearing; the bearer is the limit the thing crosses."],
  ["intolerable", "extremity", ["intolerable"], "A condition stated past tolerating, in the formal register."],
  ["excruciating", "extremity", ["excruciating"], "Pain at the top of its scale, named with a word built for it."],
  ["agonizing", "extremity", ["agonizing", "agonising"], "Pain or waiting at agony pitch; the duration is the wound."],
  ["cannot-breathe", "extremity", ["cannot breathe", "can't breathe", "could not breathe"], "Breath stated as gone; laughter, grief, or love taking the air."],
  ["heart-stopped", "extremity", ["heart stopped", "heart stopping", "heart-stopping"], "A moment stated at the stopping of the heart; the pulse is the measure."],
  ["mind-blowing", "extremity", ["mind blowing", "mind blown", "mind-blowing"], "A thought stated as an explosion in the head; the mind is the limit crossed."],
  ["end-of-the-world", "extremity", ["end of the world"], "A trouble stated at world-ending scale; the largest stake a line can name."],
  // Understatement: shrinking by qualifying.
  ["a-bit", "understatement", ["a bit"], "Shrinks what follows; beside a large thing the shrinking is the statement."],
  ["a-little", "understatement", ["a little"], "Shrinks gently; beside a large trouble the gentleness can turn dry."],
  ["somewhat", "understatement", ["somewhat"], "A measured shrink; measurement beside chaos can keep a straight face."],
  ["slightly", "understatement", ["slightly", "a slight"], "A small-degree word; beside a large mishap the degree is the gap."],
  ["rather", "understatement", ["rather"], "A qualifier that shrinks in one dialect and intensifies in another; the company decides."],
  ["fairly", "understatement", ["fairly"], "A middling qualifier; the thing is placed halfway and left there."],
  ["quite", "understatement", ["quite"], "A qualifier that shrinks in one dialect (quite good) and completes in another (quite finished)."],
  ["kind-of", "understatement", ["kind of", "sort of"], "A hedge that loosens the claim; the thing is nearly, not quite, what was named."],
  ["a-touch", "understatement", ["a touch", "a shade"], "A small measure borrowed from touch or colour; the degree is a fingertip's worth."],
  ["not-exactly", "understatement", ["not exactly"], "Denies by a margin; beside a failure it states the margin dryly."],
  ["hardly-ideal", "understatement", ["hardly ideal", "less than ideal", "not ideal"], "Rates a bad thing against the ideal; the distance is the understatement."],
  ["could-be-better", "understatement", ["could be better"], "Rates a bad thing as improvable; beside a disaster the rating shrinks it."],
  ["mildly", "understatement", ["mildly", "mild"], "Softens the word after it; beside strong trouble the softening can turn."],
  ["moderately", "understatement", ["moderately", "moderate"], "Places the thing in the middle band; extremes are declined by name."],
  ["relatively", "understatement", ["relatively", "comparatively"], "Shrinks by comparison; the thing is small only beside something larger."],
  ["to-some-extent", "understatement", ["to some extent", "in part", "more or less"], "A claim stated for a portion of itself; the remainder is left unclaimed."],
  ["pretty-much", "understatement", ["pretty much"], "Nearness stated in the vernacular; close to the whole, not the whole."],
  // Litotes: affirmation by negating the opposite.
  ["not-bad", "litotes", ["not half bad", "not bad"], "Praise by denying the opposite; the compliment arrives wearing a negation."],
  ["no-small", "litotes", ["no small", "no little"], "Size affirmed by denying smallness; the feat is large because small is refused."],
  ["not-uncommon", "litotes", ["not uncommon"], "Frequency affirmed by denying rarity; the common thing, stated sideways."],
  ["not-unkind", "litotes", ["not unkind"], "Kindness affirmed by denying its opposite; warmth at one remove."],
  ["no-mean", "litotes", ["no mean"], "Skill affirmed by denying mediocrity; the cook or the hand is praised by refusal."],
  ["not-sorry", "litotes", ["not sorry"], "Regret denied; the denial may carry satisfaction inside it."],
  ["not-unwelcome", "litotes", ["not unwelcome"], "Welcome affirmed by denying its opposite; the guest is wanted, stated sideways."],
  ["not-insignificant", "litotes", ["not insignificant"], "Weight affirmed by denying insignificance; the amount matters, stated by refusal."],
  ["not-impossible", "litotes", ["not impossible"], "Possibility affirmed by denying its opposite; the door is open a crack, stated sideways."],
  ["not-without", "litotes", ["not without"], "Presence affirmed by double negation; the reason, the risk, or the charm is there."],
  ["not-the-worst", "litotes", ["not the worst"], "Praise at the bottom of the scale; the thing is lifted one rung by denial."],
  ["could-be-worse", "litotes", ["could be worse"], "A bad thing rated against worse; the rating affirms by comparison."],
  ["no-stranger-to", "litotes", ["no stranger to"], "Familiarity affirmed by denying strangeness; experience, stated sideways."],
  ["not-unknown", "litotes", ["not unknown"], "Fame affirmed by denying obscurity; the name is known, stated by refusal."],
  ["no-ordinary", "litotes", ["no ordinary"], "Distinction affirmed by denying ordinariness; the day or the person stands out sideways.", "up"],
  // Meiosis: belittling by naming small.
  ["mere", "meiosis", ["merely", "mere"], "Belittles by naming small; the thing is only what it is, and no more."],
  ["just-a", "meiosis", ["just a", "just an"], "Shrinks by the article; a whole career or a whole storm, filed as one small item."],
  ["only-a", "meiosis", ["only a", "only an"], "Shrinks by exclusion; everything the thing might also be is waved off."],
  ["trifle", "meiosis", ["trifle", "trifling"], "Names the thing a trifle; weight denied by the name itself."],
  ["speck", "meiosis", ["speck"], "Names the thing a speck; size denied down to a point."],
  ["a-drop", "meiosis", ["drop in the ocean", "drop in the bucket", "a drop", "one drop"], "Names the thing a drop, alone or against an ocean; the container does the shrinking."],
  ["handful", "meiosis", ["handful"], "Count shrunk to what a hand holds; a crowd or a fortune in one grip."],
  ["a-pinch", "meiosis", ["a pinch", "pinch of"], "Measure shrunk to a pinch; the recipe measure borrowed for a trouble or a hope."],
  ["scrap", "meiosis", ["scrap of", "scrap"], "Names the thing a scrap; the remainder after the real thing is gone."],
  ["shred-of", "meiosis", ["shred of", "a shred"], "Names the thing a shred; evidence, hope, or dignity at thread size."],
  ["hint-of", "meiosis", ["hint of", "a hint"], "Names the thing a hint; presence stated at the edge of detection."],
  ["small-matter", "meiosis", ["small matter", "little thing", "minor detail"], "Files the thing under small matters; the filing is the shrinking."],
  ["footnote", "meiosis", ["footnote"], "Files the thing at the foot of the page; importance shrunk by placement."],
  ["barely", "meiosis", ["barely", "scarcely", "hardly"], "Stands at the edge of not at all; the thing nearly failed to be."],
  ["at-most", "meiosis", ["at most", "no more than"], "Caps the count from above; the ceiling is stated to shrink the claim."],
  ["nothing-but", "meiosis", ["nothing but"], "Shrinks by exclusion; the thing is this and nothing besides."],
  ["simply", "meiosis", ["simply"], "Shrinks by plainness; the complicated thing, stated as a simple one."],
  // Framing: how literally to take what stands near.
  ["literally", "framing", ["literally"], "Swears to the literal reading; the frame itself often carries the stretch.", "up"],
  ["no-joke", "framing", ["no joke", "not joking"], "Denies the joke to certify the claim; the denial is the emphasis.", "up"],
  ["for-real", "framing", ["for real"], "Certifies the claim in the vernacular; reality is invoked as a witness.", "up"],
  ["i-swear", "framing", ["i swear", "swear to god"], "An oath laid beside the claim; the swearing measures the size of what follows.", "up"],
  ["believe-me", "framing", ["believe me", "trust me"], "Asks for belief outright; the asking signals a claim past the ordinary.", "up"],
  ["i-tell-you", "framing", ["i tell you", "mark my words"], "The teller steps forward to certify the telling; emphasis by presence.", "up"],
  ["to-say-the-least", "framing", ["to say the least"], "States that the wording falls short of the thing; the shortfall is the stretch.", "up"],
  ["needless-to-say", "framing", ["needless to say"], "States the claim as beyond needing statement; certainty by dismissal.", "up"],
  ["honestly", "framing", ["honestly"], "Certifies the telling as honest; the certificate stands beside the claim.", "up"],
  ["seriously", "framing", ["seriously"], "Asks for a serious reading; the asking measures the claim's size.", "up"],
  ["frankly", "framing", ["frankly"], "Certifies plain speaking; the plainness frames what follows."],
  ["truly", "framing", ["truly", "really truly"], "Certifies truth in one word; the certificate is the emphasis.", "up"],
  ["really", "framing", ["really"], "The everyday intensifier; reality invoked to enlarge what follows.", "up"],
  ["actually", "framing", ["actually"], "Corrects an expectation; the correction frames the claim that follows."],
  ["in-fact", "framing", ["in fact", "as a matter of fact"], "Appeals to fact beside the claim; the appeal is the emphasis.", "up"],
  ["so-to-speak", "framing", ["so to speak"], "Waves the literal reading away; the wording is offered as a manner of speaking.", "down"],
  ["as-it-were", "framing", ["as it were"], "Hedges the claim into likeness; the thing is as if, not as stated.", "down"],
  ["manner-of-speaking", "framing", ["in a manner of speaking"], "Files the claim under manners of speaking; the literal reading is set aside.", "down"],
  ["if-you-will", "framing", ["if you will"], "Offers the wording for the reader's allowance; the claim arrives hedged.", "down"],
  ["cross-my-heart", "framing", ["cross my heart", "on my life"], "A childhood oath beside the claim; the stake named is the speaker's own heart.", "up"],
];

export const HYPERBOLE_SIGNALS: readonly HyperboleSignal[] = SIGNAL_ROWS.map(
  ([id, kindId, forms, reading, direction]) => ({
    id,
    name: forms[0] ?? id,
    kind: kindId,
    direction: direction ?? getHyperboleKind(kindId)?.direction ?? "either",
    origin: "catalog" as const,
    forms,
    reading,
    counterReading:
      getHyperboleKind(kindId)?.counterReading ??
      "The wording may stand exactly as written, at its plain size.",
    provenance: HYPERBOLE_CATALOG_PROVENANCE,
  }),
);

export const HYPERBOLE_SIGNAL_IDS: readonly string[] = HYPERBOLE_SIGNALS.map(
  (signal) => signal.id,
);

export function getHyperboleSignal(id: string): HyperboleSignal | null {
  return HYPERBOLE_SIGNALS.find((signal) => signal.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Word helpers                                                        */
/* ------------------------------------------------------------------ */

/** Lowercase a word, straighten apostrophes, strip a possessive. */
export function normalizeHyperboleWord(word: string): string {
  return normalizeMotifWord(word);
}

/** Normalized words of a text: case and punctuation set aside. */
export function normalizeHyperboleWords(text: string): string[] {
  return normalizeMotifWords(text);
}

/**
 * Candidate base forms for a word, most literal first. Signal
 * forms match a token when their candidate bases meet under
 * the guards in the matching code, so "mountains" gathers
 * with "mountain" while "end" never gathers "endless".
 */
export function hyperboleWordBases(word: string): string[] {
  return motifWordBases(word);
}

/** A name as a signal id: normalized words joined with hyphens. */
export function hyperboleIdForName(name: string): string {
  return normalizeHyperboleWords(name).join("-");
}

const DERIVED_SUFFIXES: readonly string[] = [
  "ly",
  "less",
  "ful",
  "ness",
  "ish",
  "est",
  "er",
];

/**
 * Whether two normalized words belong to one form family.
 * Bases must meet, and a stem never gathers its derived kin:
 * "end" does not meet "endless", "literal" does not meet
 * "literally", "honest" does not meet "honestly", and a bare
 * stem does not meet its superlative. Inflections meet:
 * "mountains" with "mountain", "starved" with "starving".
 */
export function hyperboleWordsMeet(a: string, b: string): boolean {
  const left = normalizeHyperboleWord(a);
  const right = normalizeHyperboleWord(b);
  if (!left || !right) return false;
  if (left === right) return true;
  const leftBases = new Set(hyperboleWordBases(left));
  const shared = hyperboleWordBases(right).filter((base) =>
    leftBases.has(base),
  );
  for (const base of shared) {
    if (base.length < 3) continue;
    const shorter = left.length <= right.length ? left : right;
    const longer = left.length <= right.length ? right : left;
    if (shorter === base) {
      // A stem gathering its derived kin is set aside, except
      // the adverb of a -less word ("endlessly" with "endless").
      const derived = DERIVED_SUFFIXES.some((suffix) => {
        if (suffix === "ly" && shorter.endsWith("less")) return false;
        return (
          longer === `${shorter}${suffix}` ||
          (shorter.endsWith("e") &&
            longer === `${shorter.slice(0, -1)}${suffix}`) ||
          longer === `${shorter}${shorter.slice(-1)}${suffix}`
        );
      });
      if (derived) continue;
      // A bare stem does not gather a much longer word that
      // merely folds back to it ("big" with "biggest").
      if (longer.length - shorter.length > 2) continue;
    }
    return true;
  }
  return false;
}

/**
 * The catalog signal a single word belongs to by form family,
 * or null. Catalog order decides where a word could belong
 * to two signals; phrase forms are not read here.
 */
export function catalogHyperboleForWord(
  word: string,
): HyperboleSignal | null {
  const normalized = normalizeHyperboleWord(word);
  if (!normalized) return null;
  for (const signal of HYPERBOLE_SIGNALS) {
    for (const form of signal.forms) {
      const words = normalizeHyperboleWords(form);
      if (words.length !== 1) continue;
      if (hyperboleWordsMeet(normalized, words[0])) return signal;
    }
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

export interface HyperboleDepthLineInput {
  text: string;
  /** Speaker/voice label as the writer assigned it. */
  voice?: string;
  /** Section label as written, e.g. "Verse 1", "Chapter 3". */
  section?: string;
  /**
   * Stanza the line belongs to. When absent, stanza position
   * is inferred from blank lines; when present it is read as
   * supplied.
   */
  stanzaIndex?: number;
}

export interface AdditionalHyperboleSignalInput {
  /** The writer's name for the signal, e.g. "a country mile". */
  name: string;
  /** Kind this signal stands under in the reading. */
  kind: HyperboleSignalKind;
  /** Wordings that carry the signal. */
  forms: readonly string[];
  /** Direction this signal pushes; defaults to its kind. */
  direction?: HyperboleDirection;
  /** The scale move, in the writer's words. */
  reading?: string;
  /** The plain reading, in the writer's words. */
  counterReading?: string;
}

export interface DeclaredHyperboleInput {
  /** The writer's name for the instance, as stated. */
  name: string;
  /** Wordings as written, as the writer states them. */
  forms: readonly string[];
  /**
   * Plainer wordings for the same thing, where the writer
   * states them. The plainer side often never reaches the
   * page; absence is named plainly.
   */
  plainForms?: readonly string[];
  /**
   * Whom or what the instance is about, in the writer's
   * words, e.g. "the wait". Read against the page: whether
   * this wording stands in or near the lines where the
   * declared wording stands.
   */
  subject?: string;
  /** Direction the writer states for this instance. */
  direction?: HyperboleDirection;
}

export interface HyperboleDepthInput {
  lines: readonly (string | HyperboleDepthLineInput)[];
  /**
   * Neighbouring written lines across which framing wording
   * still reads as standing beside a signal, and declared
   * subject wording beside a declared instance. Default 1;
   * 0 reads same-line company only.
   */
  lineWindow?: number;
  /**
   * Word window on a signal's line for subject proximity.
   * Default 6.
   */
  subjectWindowWords?: number;
  /** Writer-added signals joining the catalog. */
  additionalSignals?: readonly AdditionalHyperboleSignalInput[];
  /**
   * Catalog or writer-added signals left out of this reading,
   * named by id, name, or wording — for a word the writer
   * uses in a sense the catalog does not mean.
   */
  excludedSignals?: readonly string[];
  /** Instances the writer declares, read against the page. */
  declaredInstances?: readonly DeclaredHyperboleInput[];
}

/** Lines as an input object, a bare line list, or one text block. */
export type HyperboleDepthTextInput =
  | string
  | readonly string[]
  | HyperboleDepthInput;

/* ------------------------------------------------------------------ */
/* Occurrences and instances                                           */
/* ------------------------------------------------------------------ */

export type HyperboleSubjectKind =
  | "self"
  | "addressed"
  | "third-person"
  | "named-candidate"
  | "none-nearby";

export const HYPERBOLE_SUBJECT_KINDS: readonly HyperboleSubjectKind[] = [
  "self",
  "addressed",
  "third-person",
  "named-candidate",
  "none-nearby",
];

export type HyperboleCueKind =
  | "exclamation"
  | "question"
  | "ellipsis"
  | "dash-break"
  | "capitalised-word"
  | "quoted"
  | "emphasised";

export const HYPERBOLE_CUE_KINDS: readonly HyperboleCueKind[] = [
  "exclamation",
  "question",
  "ellipsis",
  "dash-break",
  "capitalised-word",
  "quoted",
  "emphasised",
];

export interface HyperboleOccurrence {
  signalId: string;
  kind: HyperboleSignalKind;
  direction: HyperboleDirection;
  origin: HyperboleSignalOrigin;
  /** Position among all occurrences, from 0. */
  occurrenceIndex: number;
  /** Position among this signal's occurrences, from 0. */
  signalOccurrenceIndex: number;
  writtenIndex: number;
  lineIndex: number;
  tokenIndex: number;
  spanWords: number;
  /** Catalog wording matched, normalized. */
  form: string;
  /** Exact wording as written, case kept. */
  displayForm: string;
  lineText: string;
  stanzaIndex: number;
  voice: string | null;
  section: string | null;
  /** Negation wording stands just before this signal. */
  negated: boolean;
  /** Quotation marks stand around this signal. */
  quoted: boolean;
  /** Emphasis marks (*word* or _word_) stand around it. */
  emphasised: boolean;
  /** Punctuation cues standing in this signal's line. */
  cues: readonly HyperboleCueKind[];
  /** Nearest subject wording on the line, by stated rules. */
  subjectKind: HyperboleSubjectKind;
  /** Subject wording found, as written; null when none nearby. */
  subjectWord: string | null;
}

export type HyperboleInstanceShape =
  | "amplified"
  | "understated"
  | "mixed-direction"
  | "absolute-claim"
  | "framed-amplification"
  | "framed-understatement"
  | "framing-only"
  | "negated-wording";

export const HYPERBOLE_INSTANCE_SHAPES: readonly HyperboleInstanceShape[] = [
  "amplified",
  "understated",
  "mixed-direction",
  "absolute-claim",
  "framed-amplification",
  "framed-understatement",
  "framing-only",
  "negated-wording",
];

export interface HyperboleInstance {
  shape: HyperboleInstanceShape;
  writtenIndex: number;
  lineIndex: number;
  lineText: string;
  stanzaIndex: number;
  voice: string | null;
  section: string | null;
  occurrenceIndices: readonly number[];
  signalIds: readonly string[];
  kinds: readonly HyperboleSignalKind[];
  /** Directions of the line's unnegated signals, in order met. */
  directions: readonly HyperboleDirection[];
  /** Wordings as written, in order met. */
  displayForms: readonly string[];
  cues: readonly HyperboleCueKind[];
  quotedCount: number;
  negatedCount: number;
  emphasisedCount: number;
  /** Stated numbers standing in this line, by reading index. */
  numericReadingIndices: readonly number[];
  /** The observable shape behind the candidate, in words. */
  evidence: string;
  /** The plain readings that stand beside this line's wording. */
  counterReadings: readonly string[];
}

/* ------------------------------------------------------------------ */
/* Stated numbers                                                      */
/* ------------------------------------------------------------------ */

export type HyperboleMagnitudeBand =
  | "below-one"
  | "ones"
  | "tens"
  | "hundreds"
  | "thousands"
  | "millions"
  | "billions"
  | "trillions-and-beyond";

export const HYPERBOLE_MAGNITUDE_BANDS: readonly HyperboleMagnitudeBand[] = [
  "below-one",
  "ones",
  "tens",
  "hundreds",
  "thousands",
  "millions",
  "billions",
  "trillions-and-beyond",
];

/** The magnitude band a stated value falls in, by size alone. */
export function hyperboleMagnitudeBand(
  value: number,
): HyperboleMagnitudeBand {
  const size = Math.abs(value);
  if (size < 1) return "below-one";
  if (size < 10) return "ones";
  if (size < 100) return "tens";
  if (size < 1_000) return "hundreds";
  if (size < 1_000_000) return "thousands";
  if (size < 1_000_000_000) return "millions";
  if (size < 1_000_000_000_000) return "billions";
  return "trillions-and-beyond";
}

export interface HyperboleNumericReading {
  /** Position among all stated numbers, from 0. */
  readingIndex: number;
  writtenIndex: number;
  lineIndex: number;
  tokenIndex: number;
  spanWords: number;
  /** The number wording as written, case kept. */
  displayForm: string;
  /** The value the wording states. */
  value: number;
  band: HyperboleMagnitudeBand;
  source: "digits" | "spelled";
  /** A percent mark or the word percent stands with it. */
  percent: boolean;
  /**
   * Round shape by stated rule: a whole value of ten or
   * more ending in zero.
   */
  roundShape: boolean;
  /** Unit wording standing just after the number, if any. */
  unit: string | null;
  lineText: string;
  voice: string | null;
  section: string | null;
}

/* ------------------------------------------------------------------ */
/* Parsing                                                             */
/* ------------------------------------------------------------------ */

function round4(n: number): number {
  return Math.round(n * 10_000) / 10_000;
}

function plural(n: number, word: string): string {
  if (n === 1) return word;
  return /[^aeiou]y$/.test(word) ? `${word.slice(0, -1)}ies` : `${word}s`;
}

function share(part: number, whole: number): number {
  return whole === 0 ? 0 : round4(part / whole);
}

function distinctInOrder<T>(values: readonly T[]): T[] {
  const seen = new Set<T>();
  const out: T[] = [];
  for (const value of values) {
    if (!seen.has(value)) {
      seen.add(value);
      out.push(value);
    }
  }
  return out;
}

interface ResolvedOptions {
  lineWindow: number;
  subjectWindowWords: number;
}

interface HyperboleToken {
  text: string;
  normalized: string;
  writtenIndex: number;
  tokenIndex: number;
  charStart: number;
  charEnd: number;
}

interface HyperboleWrittenLine {
  writtenIndex: number;
  lineIndex: number;
  text: string;
  stanzaIndex: number;
  positionInStanza: number;
  voice: string | null;
  section: string | null;
  cues: readonly HyperboleCueKind[];
  tokens: readonly HyperboleToken[];
}

interface DeclaredInstance {
  name: string;
  forms: readonly (readonly string[])[];
  formTexts: readonly string[];
  plainForms: readonly (readonly string[])[];
  plainFormTexts: readonly string[];
  plainStated: boolean;
  subject: string | null;
  subjectWords: readonly string[];
  direction: HyperboleDirection | null;
  omittedFormCount: number;
}

interface ParsedInput {
  lines: readonly HyperboleWrittenLine[];
  omittedWrittenLineCount: number;
  omittedWordCount: number;
  stanzaCount: number;
  wordCount: number;
  options: ResolvedOptions;
  signals: readonly HyperboleSignal[];
  customSignalCount: number;
  excludedSignalCount: number;
  declared: readonly DeclaredInstance[];
  omittedDeclaredCount: number;
  occurrences: readonly HyperboleOccurrence[];
  occurrencesBySignal: ReadonlyMap<string, readonly HyperboleOccurrence[]>;
  numericReadings: readonly HyperboleNumericReading[];
  instances: readonly HyperboleInstance[];
  notes: readonly string[];
}

function normalizeInput(
  input: HyperboleDepthTextInput,
): HyperboleDepthInput {
  if (typeof input === "string") return { lines: input.split(/\r?\n/) };
  if (Array.isArray(input)) return { lines: input as readonly string[] };
  return input as HyperboleDepthInput;
}

function resolveOptions(
  input: HyperboleDepthInput,
  notes: string[],
): ResolvedOptions {
  const whole = (
    supplied: number | undefined,
    fallback: number,
    min: number,
    max: number,
    name: string,
  ): number => {
    if (supplied === undefined) return fallback;
    if (Number.isInteger(supplied) && supplied >= min && supplied <= max) {
      return supplied;
    }
    notes.push(
      `The supplied ${name} (${supplied}) was set aside: it must be a whole number from ${min} to ${max}. The stated default (${fallback}) was read instead.`,
    );
    return fallback;
  };
  return {
    lineWindow: whole(
      input.lineWindow,
      DEFAULT_HYPERBOLE_LINE_WINDOW,
      0,
      10,
      "line window",
    ),
    subjectWindowWords: whole(
      input.subjectWindowWords,
      DEFAULT_HYPERBOLE_SUBJECT_WINDOW_WORDS,
      0,
      40,
      "subject window",
    ),
  };
}

function parseFormList(
  stated: readonly string[] | undefined,
  ownerLabel: string,
  notes: string[],
): { forms: string[][]; formTexts: string[]; omittedFormCount: number } {
  const forms: string[][] = [];
  const formTexts: string[] = [];
  const seen = new Set<string>();
  let omittedFormCount = 0;
  for (const form of stated ?? []) {
    const words = normalizeHyperboleWords(form ?? "");
    if (words.length === 0) {
      notes.push(
        `A wording of ${ownerLabel} held no words and was left out.`,
      );
      continue;
    }
    const key = words.join(" ");
    if (seen.has(key)) continue;
    seen.add(key);
    if (forms.length >= MAX_HYPERBOLE_FORMS_PER_LIST) {
      omittedFormCount++;
      continue;
    }
    forms.push(words);
    formTexts.push(key);
  }
  if (omittedFormCount > 0) {
    notes.push(
      `${omittedFormCount} ${plural(omittedFormCount, "wording")} of ${ownerLabel} past the first ${MAX_HYPERBOLE_FORMS_PER_LIST} were counted here and left out of the reading.`,
    );
  }
  return { forms, formTexts, omittedFormCount };
}

function resolveCatalog(
  input: HyperboleDepthInput,
  notes: string[],
): {
  signals: HyperboleSignal[];
  customSignalCount: number;
  excludedSignalCount: number;
} {
  const additional: HyperboleSignal[] = [];
  const takenIds = new Set(HYPERBOLE_SIGNAL_IDS);
  const takenNames = new Set(
    HYPERBOLE_SIGNALS.map((signal) =>
      normalizeHyperboleWords(signal.name).join(" "),
    ),
  );
  let omittedAdditional = 0;
  for (const entry of input.additionalSignals ?? []) {
    const name = entry?.name?.trim() ?? "";
    if (!name) {
      notes.push(
        "A writer-added signal with no name was left out; a signal is read at the name and wordings the writer states.",
      );
      continue;
    }
    const id = hyperboleIdForName(name);
    const nameKey = normalizeHyperboleWords(name).join(" ");
    if (!id || takenIds.has(id) || takenNames.has(nameKey)) {
      notes.push(
        `The writer-added signal "${name}" names a signal already in the catalog and is read once, as the catalog entry. Exclude the catalog entry to read it at the writer's wording instead.`,
      );
      continue;
    }
    if (additional.length >= MAX_ADDITIONAL_HYPERBOLE_SIGNALS) {
      omittedAdditional++;
      continue;
    }
    if (!HYPERBOLE_KIND_IDS.includes(entry.kind)) {
      notes.push(
        `The kind stated for the writer-added signal "${name}" is not a kind this reading knows; the signal was left out.`,
      );
      continue;
    }
    if (
      entry.direction !== undefined &&
      !HYPERBOLE_DIRECTIONS.includes(entry.direction)
    ) {
      notes.push(
        `The direction stated for the writer-added signal "${name}" is not a direction this reading knows; the signal was left out.`,
      );
      continue;
    }
    const parsed = parseFormList(
      entry.forms,
      `the writer-added signal "${name}"`,
      notes,
    );
    if (parsed.formTexts.length === 0) {
      notes.push(
        `The writer-added signal "${name}" stated no readable wording and was left out of the reading.`,
      );
      continue;
    }
    takenIds.add(id);
    takenNames.add(nameKey);
    additional.push({
      id,
      name,
      kind: entry.kind,
      direction:
        entry.direction ??
        getHyperboleKind(entry.kind)?.direction ??
        "either",
      origin: "writer-added",
      forms: parsed.formTexts,
      reading:
        entry.reading?.trim() ||
        "A signal the writer states for this reading.",
      counterReading:
        entry.counterReading?.trim() ||
        (getHyperboleKind(entry.kind)?.counterReading ??
          "The wording may stand exactly as written, at its plain size."),
      provenance: {
        ...ORIGINAL_PROVENANCE,
        version: HYPERBOLE_DEPTH_VERSION,
        note: "Writer-added scale signal, read at the name and wordings the writer stated for this reading.",
      },
    });
  }
  if (omittedAdditional > 0) {
    notes.push(
      `${omittedAdditional} writer-added ${plural(omittedAdditional, "signal")} past the first ${MAX_ADDITIONAL_HYPERBOLE_SIGNALS} were counted here and left out of the reading.`,
    );
  }

  // Writer-added signals stand before catalog signals, so at
  // the same span and length the writer's own wording decides.
  let signals = [...additional, ...HYPERBOLE_SIGNALS];
  let excludedSignalCount = 0;
  const excludedKeys = new Set<string>();
  for (const excluded of input.excludedSignals ?? []) {
    const key = normalizeHyperboleWords(excluded ?? "").join(" ");
    if (key) excludedKeys.add(key);
    const idKey = hyperboleIdForName(excluded ?? "");
    if (idKey) excludedKeys.add(idKey);
  }
  if (excludedKeys.size > 0) {
    const kept: HyperboleSignal[] = [];
    const excludedNames: string[] = [];
    for (const signal of signals) {
      const keys = [
        signal.id,
        normalizeHyperboleWords(signal.name).join(" "),
        ...signal.forms.map((form) =>
          normalizeHyperboleWords(form).join(" "),
        ),
      ];
      if (keys.some((key) => excludedKeys.has(key))) {
        excludedSignalCount++;
        excludedNames.push(signal.name);
      } else {
        kept.push(signal);
      }
    }
    signals = kept;
    if (excludedSignalCount > 0) {
      notes.push(
        `${excludedSignalCount} ${plural(excludedSignalCount, "signal")} (${excludedNames.join(", ")}) ${excludedSignalCount === 1 ? "was" : "were"} left out of this reading at the writer's direction; the words still count in the piece's word total.`,
      );
    }
  }
  return { signals, customSignalCount: additional.length, excludedSignalCount };
}

function parseDeclared(
  input: HyperboleDepthInput,
  notes: string[],
): { declared: DeclaredInstance[]; omittedDeclaredCount: number } {
  const declared: DeclaredInstance[] = [];
  const seenNames = new Set<string>();
  let omittedDeclaredCount = 0;
  for (const entry of input.declaredInstances ?? []) {
    const name = entry?.name?.trim() ?? "";
    if (!name) {
      notes.push(
        "A declared instance with no name was left out; a declaration is read at the name and wordings the writer states.",
      );
      continue;
    }
    const nameKey = normalizeHyperboleWords(name).join(" ");
    if (seenNames.has(nameKey)) {
      notes.push(
        `The declared instance "${name}" was stated more than once and is read once, at its first statement.`,
      );
      continue;
    }
    seenNames.add(nameKey);
    if (declared.length >= MAX_DECLARED_HYPERBOLE_INSTANCES) {
      omittedDeclaredCount++;
      continue;
    }
    if (
      entry.direction !== undefined &&
      !HYPERBOLE_DIRECTIONS.includes(entry.direction)
    ) {
      notes.push(
        `The direction stated for the declared instance "${name}" is not a direction this reading knows; the declaration is read without it.`,
      );
    }
    const forms = parseFormList(
      entry.forms,
      `the declared instance "${name}"`,
      notes,
    );
    const plain = parseFormList(
      entry.plainForms,
      `the declared instance "${name}"`,
      notes,
    );
    if (forms.forms.length === 0) {
      notes.push(
        `The declared instance "${name}" stated no readable wording and was left out of the declared reading.`,
      );
      continue;
    }
    const subject = entry.subject?.trim() || null;
    declared.push({
      name,
      forms: forms.forms,
      formTexts: forms.formTexts,
      plainForms: plain.forms,
      plainFormTexts: plain.formTexts,
      plainStated: (entry.plainForms?.length ?? 0) > 0,
      subject,
      subjectWords: subject ? normalizeHyperboleWords(subject) : [],
      direction:
        entry.direction !== undefined &&
        HYPERBOLE_DIRECTIONS.includes(entry.direction)
          ? entry.direction
          : null,
      omittedFormCount: forms.omittedFormCount + plain.omittedFormCount,
    });
  }
  if (omittedDeclaredCount > 0) {
    notes.push(
      `${omittedDeclaredCount} declared ${plural(omittedDeclaredCount, "instance")} past the first ${MAX_DECLARED_HYPERBOLE_INSTANCES} were counted here and left out of the declared reading.`,
    );
  }
  return { declared, omittedDeclaredCount };
}

const WORD_PATTERN =
  /[\p{L}]+(?:['’][\p{L}]+)*|\p{N}+(?:[.,]\p{N}+)*/gu;

const NEGATION_WORDS: ReadonlySet<string> = new Set([
  "not",
  "no",
  "never",
  "hardly",
  "scarcely",
  "barely",
  "isn't",
  "wasn't",
  "aren't",
  "weren't",
  "don't",
  "doesn't",
  "didn't",
  "can't",
  "cannot",
  "couldn't",
  "won't",
  "wouldn't",
  "ain't",
]);

function isNegationToken(normalized: string): boolean {
  return NEGATION_WORDS.has(normalized) || normalized.endsWith("n't");
}

/**
 * Negation stands just before a signal when a negation word
 * is the token before it, or two tokens before it with only
 * a small qualifier between ("not so enormous"). A signal
 * whose own wording opens with a negation ("not bad",
 * "no small") is never read as negated by that wording.
 */
function negatedAt(
  line: HyperboleWrittenLine,
  start: number,
  formWords: readonly string[],
): boolean {
  if (formWords.length > 0 && isNegationToken(formWords[0])) return false;
  const before = line.tokens[start - 1];
  if (before && isNegationToken(before.normalized)) return true;
  const twoBefore = line.tokens[start - 2];
  if (
    before &&
    twoBefore &&
    isNegationToken(twoBefore.normalized) &&
    ["so", "very", "that", "too", "quite", "all"].includes(before.normalized)
  ) {
    return true;
  }
  return false;
}

function cuesInLine(text: string): HyperboleCueKind[] {
  const cues: HyperboleCueKind[] = [];
  if (text.includes("!")) cues.push("exclamation");
  if (text.includes("?")) cues.push("question");
  if (text.includes("...") || text.includes("…")) cues.push("ellipsis");
  if (/[—–]|\s-\s/.test(text)) cues.push("dash-break");
  const words = text.split(/\s+/).filter(Boolean);
  if (
    words.some(
      (word, index) =>
        index > 0 &&
        /^[^A-Za-z]*[A-Z][a-z]/.test(word) &&
        !/^[A-Z]+$/.test(word.replace(/[^A-Za-z]/g, "")),
    ) ||
    words.some((word) => /^[A-Z]{3,}[^A-Za-z]*$/.test(word))
  ) {
    cues.push("capitalised-word");
  }
  return cues;
}

const QUOTE_PAIRS: readonly (readonly [string, string])[] = [
  ['"', '"'],
  ["“", "”"],
  ["‘", "’"],
  ["«", "»"],
];

function quotedAt(
  text: string,
  charStart: number,
  charEnd: number,
): boolean {
  for (const [open, close] of QUOTE_PAIRS) {
    const openAt = text.lastIndexOf(open, charStart - 1);
    if (openAt < 0) continue;
    // For straight quotes the opening mark must not be the
    // closing mark of an earlier pair: an even count of
    // marks before the span reads as outside quotation.
    if (open === close) {
      const before = text.slice(0, charStart).split(open).length - 1;
      if (before % 2 === 0) continue;
    }
    const closeAt = text.indexOf(close, charEnd);
    if (closeAt >= 0) return true;
  }
  return false;
}

function emphasisedAt(
  text: string,
  charStart: number,
  charEnd: number,
): boolean {
  const before = text.slice(Math.max(0, charStart - 2), charStart);
  const after = text.slice(charEnd, charEnd + 2);
  return (
    (before.endsWith("*") && after.startsWith("*")) ||
    (before.endsWith("_") && after.startsWith("_")) ||
    (before.endsWith("**") && after.startsWith("**"))
  );
}

const SELF_WORDS: ReadonlySet<string> = new Set([
  "i",
  "me",
  "my",
  "mine",
  "myself",
  "we",
  "us",
  "our",
  "ours",
]);
const ADDRESSED_WORDS: ReadonlySet<string> = new Set([
  "you",
  "your",
  "yours",
  "yourself",
  "yourselves",
]);
const THIRD_WORDS: ReadonlySet<string> = new Set([
  "he",
  "him",
  "his",
  "she",
  "her",
  "hers",
  "they",
  "them",
  "their",
  "theirs",
  "it",
  "its",
]);

function subjectAt(
  line: HyperboleWrittenLine,
  start: number,
  span: number,
  windowWords: number,
): { subjectKind: HyperboleSubjectKind; subjectWord: string | null } {
  let best: {
    distance: number;
    kind: HyperboleSubjectKind;
    word: string;
  } | null = null;
  for (const token of line.tokens) {
    if (token.tokenIndex >= start && token.tokenIndex < start + span) {
      continue;
    }
    const distance =
      token.tokenIndex < start
        ? start - token.tokenIndex
        : token.tokenIndex - (start + span - 1);
    if (distance > windowWords) continue;
    let kind: HyperboleSubjectKind | null = null;
    if (SELF_WORDS.has(token.normalized)) kind = "self";
    else if (ADDRESSED_WORDS.has(token.normalized)) kind = "addressed";
    else if (THIRD_WORDS.has(token.normalized)) kind = "third-person";
    else if (
      token.tokenIndex > 0 &&
      /^\p{Lu}/u.test(token.text) &&
      token.text.length > 1
    ) {
      kind = "named-candidate";
    }
    if (!kind) continue;
    if (!best || distance < best.distance) {
      best = { distance, kind, word: token.text };
    }
  }
  return best
    ? { subjectKind: best.kind, subjectWord: best.word }
    : { subjectKind: "none-nearby", subjectWord: null };
}

interface FormEntry {
  signal: HyperboleSignal;
  signalOrder: number;
  form: string;
  words: readonly string[];
}

function formEntries(signals: readonly HyperboleSignal[]): FormEntry[] {
  const entries: FormEntry[] = [];
  signals.forEach((signal, signalOrder) => {
    for (const form of signal.forms) {
      const words = normalizeHyperboleWords(form);
      if (words.length === 0) continue;
      entries.push({ signal, signalOrder, form: words.join(" "), words });
    }
  });
  return entries;
}

function formMatchesAt(
  line: HyperboleWrittenLine,
  start: number,
  words: readonly string[],
): boolean {
  if (start + words.length > line.tokens.length) return false;
  for (let offset = 0; offset < words.length; offset++) {
    const token = line.tokens[start + offset];
    if (!hyperboleWordsMeet(token.normalized, words[offset])) return false;
  }
  return true;
}

/** Every position a wording stands in a line, by form family. */
function findFormPositions(
  line: HyperboleWrittenLine,
  words: readonly string[],
): number[] {
  const positions: number[] = [];
  for (let start = 0; start < line.tokens.length; start++) {
    if (formMatchesAt(line, start, words)) positions.push(start);
  }
  return positions;
}

/* ------------------------------------------------------------------ */
/* Stated-number reading                                               */
/* ------------------------------------------------------------------ */

const ONES: Readonly<Record<string, number>> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
};
const TENS: Readonly<Record<string, number>> = {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};
const SCALES: Readonly<Record<string, number>> = {
  hundred: 100,
  thousand: 1_000,
  million: 1_000_000,
  billion: 1_000_000_000,
  trillion: 1_000_000_000_000,
};
const FRACTIONS: Readonly<Record<string, number>> = {
  half: 0.5,
  quarter: 0.25,
};

const UNIT_WORDS: ReadonlySet<string> = new Set([
  "year",
  "years",
  "month",
  "months",
  "week",
  "weeks",
  "day",
  "days",
  "night",
  "nights",
  "hour",
  "hours",
  "minute",
  "minutes",
  "second",
  "seconds",
  "mile",
  "miles",
  "kilometer",
  "kilometers",
  "kilometre",
  "kilometres",
  "meter",
  "meters",
  "metre",
  "metres",
  "foot",
  "feet",
  "inch",
  "inches",
  "pound",
  "pounds",
  "ton",
  "tons",
  "kilogram",
  "kilograms",
  "dollar",
  "dollars",
  "cent",
  "cents",
  "percent",
  "times",
  "people",
  "person",
  "worlds",
  "stars",
  "seas",
  "oceans",
  "mountains",
  "lives",
  "deaths",
  "songs",
  "words",
  "pages",
  "steps",
  "heartbeats",
  "breaths",
]);

function isNumberWord(normalized: string): boolean {
  return (
    normalized in ONES ||
    normalized in TENS ||
    normalized in SCALES ||
    normalized in FRACTIONS ||
    normalized === "dozen"
  );
}

/**
 * Read a spelled number starting at a token by the ordinary
 * English number grammar. Returns the value and the span in
 * tokens, or null when no number starts there. "A" or "an"
 * opens a number only before a scale or dozen word, so the
 * article alone never states a value.
 */
function spelledNumberAt(
  line: HyperboleWrittenLine,
  start: number,
): { value: number; span: number } | null {
  const first = line.tokens[start];
  if (!first) return null;
  let index = start;
  let current = 0;
  let total = 0;
  let sawValue = false;
  let lastScale = Number.POSITIVE_INFINITY;

  if (first.normalized === "a" || first.normalized === "an") {
    const next = line.tokens[start + 1];
    if (
      !next ||
      !(next.normalized in SCALES || next.normalized === "dozen")
    ) {
      return null;
    }
    current = 1;
    sawValue = true;
    index = start + 1;
  } else if (first.normalized in FRACTIONS) {
    return { value: FRACTIONS[first.normalized], span: 1 };
  } else if (!isNumberWord(first.normalized)) {
    return null;
  }

  while (index < line.tokens.length) {
    const word = line.tokens[index].normalized;
    if (word in ONES) {
      current += ONES[word];
      sawValue = true;
      index++;
    } else if (word in TENS) {
      current += TENS[word];
      sawValue = true;
      index++;
    } else if (word === "dozen") {
      current = (current === 0 ? 1 : current) * 12;
      sawValue = true;
      index++;
      break;
    } else if (word === "hundred") {
      current = (current === 0 ? 1 : current) * 100;
      sawValue = true;
      index++;
    } else if (word in SCALES) {
      const scale = SCALES[word];
      if (scale >= lastScale) break;
      total += (current === 0 ? 1 : current) * scale;
      current = 0;
      lastScale = scale;
      sawValue = true;
      index++;
    } else if (
      word === "and" &&
      sawValue &&
      index + 1 < line.tokens.length &&
      isNumberWord(line.tokens[index + 1].normalized) &&
      !(line.tokens[index + 1].normalized in FRACTIONS)
    ) {
      index++;
    } else {
      break;
    }
  }
  if (!sawValue || index === start) return null;
  return { value: total + current, span: index - start };
}

function digitValue(normalized: string): number | null {
  if (!/^\p{N}/u.test(normalized)) return null;
  const cleaned = normalized.replace(/,/g, "");
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

function numericReadingsInLine(
  line: HyperboleWrittenLine,
  firstIndex: number,
): HyperboleNumericReading[] {
  const readings: HyperboleNumericReading[] = [];
  let index = 0;
  while (index < line.tokens.length) {
    const token = line.tokens[index];
    const digits = digitValue(token.normalized);
    const spelled = digits === null ? spelledNumberAt(line, index) : null;
    if (digits === null && spelled === null) {
      index++;
      continue;
    }
    const value = digits ?? spelled?.value ?? 0;
    const span = digits !== null ? 1 : (spelled?.span ?? 1);
    const endToken = line.tokens[index + span - 1];
    const after = line.tokens[index + span];
    const percentMark =
      line.text[endToken.charEnd] === "%" ||
      after?.normalized === "percent";
    const unit =
      after && UNIT_WORDS.has(after.normalized) ? after.text : null;
    readings.push({
      readingIndex: firstIndex + readings.length,
      writtenIndex: line.writtenIndex,
      lineIndex: line.lineIndex,
      tokenIndex: index,
      spanWords: span,
      displayForm: line.text.slice(token.charStart, endToken.charEnd),
      value,
      band: hyperboleMagnitudeBand(value),
      source: digits !== null ? "digits" : "spelled",
      percent: percentMark,
      roundShape:
        Number.isInteger(value) && value >= 10 && value % 10 === 0,
      unit,
      lineText: line.text,
      voice: line.voice,
      section: line.section,
    });
    index += span;
  }
  return readings;
}

/* ------------------------------------------------------------------ */
/* Whole-piece parsing                                                 */
/* ------------------------------------------------------------------ */

function parseInput(rawInput: HyperboleDepthTextInput): ParsedInput {
  const input = normalizeInput(rawInput);
  const notes: string[] = [];
  const options = resolveOptions(input, notes);
  const catalog = resolveCatalog(input, notes);
  const declaredParsed = parseDeclared(input, notes);

  const lines: HyperboleWrittenLine[] = [];
  let omittedWrittenLineCount = 0;
  let omittedWordCount = 0;
  let wordCount = 0;
  let stanzaCursor = 0;
  let positionInStanza = 0;
  let pendingStanzaBreak = false;
  const suppliedStanzas = new Set<number>();

  const rawLines = input.lines ?? [];
  for (let lineIndex = 0; lineIndex < rawLines.length; lineIndex++) {
    const raw = rawLines[lineIndex];
    const entry: HyperboleDepthLineInput =
      typeof raw === "string" ? { text: raw } : (raw ?? { text: "" });
    const text = typeof entry.text === "string" ? entry.text : "";
    if (text.trim() === "") {
      pendingStanzaBreak = true;
      continue;
    }
    if (lines.length >= MAX_HYPERBOLE_LINES) {
      omittedWrittenLineCount++;
      continue;
    }
    if (pendingStanzaBreak && lines.length > 0) {
      stanzaCursor++;
      positionInStanza = 0;
    }
    pendingStanzaBreak = false;
    const suppliedStanza =
      typeof entry.stanzaIndex === "number" &&
      Number.isInteger(entry.stanzaIndex) &&
      entry.stanzaIndex >= 0
        ? entry.stanzaIndex
        : null;
    const stanzaIndex = suppliedStanza ?? stanzaCursor;
    if (suppliedStanza !== null) suppliedStanzas.add(suppliedStanza);

    const writtenIndex = lines.length;
    const tokens: HyperboleToken[] = [];
    for (const match of text.matchAll(WORD_PATTERN)) {
      const tokenText = match[0];
      const charStart = match.index ?? 0;
      tokens.push({
        text: tokenText,
        normalized: normalizeHyperboleWord(tokenText),
        writtenIndex,
        tokenIndex: tokens.length,
        charStart,
        charEnd: charStart + tokenText.length,
      });
    }
    let keptTokens = tokens;
    if (wordCount + tokens.length > MAX_HYPERBOLE_WORDS) {
      const room = Math.max(0, MAX_HYPERBOLE_WORDS - wordCount);
      omittedWordCount += tokens.length - room;
      keptTokens = tokens.slice(0, room);
    }
    wordCount += keptTokens.length;

    lines.push({
      writtenIndex,
      lineIndex,
      text,
      stanzaIndex,
      positionInStanza: positionInStanza++,
      voice: entry.voice?.trim() || null,
      section: entry.section?.trim() || null,
      cues: cuesInLine(text),
      tokens: keptTokens,
    });
  }
  if (omittedWrittenLineCount > 0) {
    notes.push(
      `${omittedWrittenLineCount} written ${plural(omittedWrittenLineCount, "line")} past the first ${MAX_HYPERBOLE_LINES} were counted here and left out of the reading.`,
    );
  }
  if (omittedWordCount > 0) {
    notes.push(
      `${omittedWordCount} ${plural(omittedWordCount, "word")} past the first ${MAX_HYPERBOLE_WORDS} were counted here and left out of the reading.`,
    );
  }
  const stanzaCount =
    lines.length === 0
      ? 0
      : new Set(lines.map((line) => line.stanzaIndex)).size;

  // Occurrence matching: longest wording stands at each
  // position; writer-added signals stand before catalog
  // signals in the entry order, so they decide ties.
  const entries = formEntries(catalog.signals);
  const entriesByFirstBase = new Map<string, FormEntry[]>();
  for (const entry of entries) {
    for (const base of hyperboleWordBases(entry.words[0])) {
      const list = entriesByFirstBase.get(base) ?? [];
      list.push(entry);
      entriesByFirstBase.set(base, list);
    }
    const exact = entriesByFirstBase.get(entry.words[0]) ?? [];
    if (!exact.includes(entry)) {
      exact.push(entry);
      entriesByFirstBase.set(entry.words[0], exact);
    }
  }

  const occurrences: HyperboleOccurrence[] = [];
  const perSignalCount = new Map<string, number>();
  for (const line of lines) {
    let index = 0;
    while (index < line.tokens.length) {
      const token = line.tokens[index];
      const candidates = new Map<FormEntry, true>();
      for (const base of hyperboleWordBases(token.normalized)) {
        for (const entry of entriesByFirstBase.get(base) ?? []) {
          candidates.set(entry, true);
        }
      }
      for (const entry of entriesByFirstBase.get(token.normalized) ?? []) {
        candidates.set(entry, true);
      }
      let best: FormEntry | null = null;
      for (const entry of candidates.keys()) {
        if (!formMatchesAt(line, index, entry.words)) continue;
        if (
          best === null ||
          entry.words.length > best.words.length ||
          (entry.words.length === best.words.length &&
            entry.signalOrder < best.signalOrder)
        ) {
          best = entry;
        }
      }
      if (best === null) {
        index++;
        continue;
      }
      const span = best.words.length;
      const endToken = line.tokens[index + span - 1];
      const quoted = quotedAt(line.text, token.charStart, endToken.charEnd);
      const emphasised = emphasisedAt(
        line.text,
        token.charStart,
        endToken.charEnd,
      );
      const cues = distinctInOrder<HyperboleCueKind>([
        ...line.cues,
        ...(quoted ? ["quoted" as const] : []),
        ...(emphasised ? ["emphasised" as const] : []),
      ]);
      const subject = subjectAt(line, index, span, options.subjectWindowWords);
      const signalOccurrenceIndex =
        perSignalCount.get(best.signal.id) ?? 0;
      perSignalCount.set(best.signal.id, signalOccurrenceIndex + 1);
      occurrences.push({
        signalId: best.signal.id,
        kind: best.signal.kind,
        direction: best.signal.direction,
        origin: best.signal.origin,
        occurrenceIndex: occurrences.length,
        signalOccurrenceIndex,
        writtenIndex: line.writtenIndex,
        lineIndex: line.lineIndex,
        tokenIndex: index,
        spanWords: span,
        form: best.form,
        displayForm: line.text.slice(token.charStart, endToken.charEnd),
        lineText: line.text,
        stanzaIndex: line.stanzaIndex,
        voice: line.voice,
        section: line.section,
        negated: negatedAt(line, index, best.words),
        quoted,
        emphasised,
        cues,
        subjectKind: subject.subjectKind,
        subjectWord: subject.subjectWord,
      });
      index += span;
    }
  }

  const occurrencesBySignal = new Map<string, HyperboleOccurrence[]>();
  for (const occurrence of occurrences) {
    const list = occurrencesBySignal.get(occurrence.signalId) ?? [];
    list.push(occurrence);
    occurrencesBySignal.set(occurrence.signalId, list);
  }

  const numericReadings: HyperboleNumericReading[] = [];
  for (const line of lines) {
    numericReadings.push(
      ...numericReadingsInLine(line, numericReadings.length),
    );
  }

  const instances = buildInstances(lines, occurrences, numericReadings);

  return {
    lines,
    omittedWrittenLineCount,
    omittedWordCount,
    stanzaCount,
    wordCount,
    options,
    signals: catalog.signals,
    customSignalCount: catalog.customSignalCount,
    excludedSignalCount: catalog.excludedSignalCount,
    declared: declaredParsed.declared,
    omittedDeclaredCount: declaredParsed.omittedDeclaredCount,
    occurrences,
    occurrencesBySignal,
    numericReadings,
    instances,
    notes,
  };
}

function instanceShapeFor(
  lineOccurrences: readonly HyperboleOccurrence[],
): HyperboleInstanceShape {
  const standing = lineOccurrences.filter((o) => !o.negated);
  if (standing.length === 0) return "negated-wording";
  const hasUp = standing.some((o) => o.direction === "up");
  const hasDown = standing.some((o) => o.direction === "down");
  const hasFraming = standing.some((o) => o.kind === "framing");
  const hasAbsolute = standing.some((o) => o.kind === "absolute");
  if (hasUp && hasDown) return "mixed-direction";
  if (hasFraming && hasUp) return "framed-amplification";
  if (hasFraming && hasDown) return "framed-understatement";
  if (hasUp) return "amplified";
  if (hasDown) return "understated";
  if (hasAbsolute) return "absolute-claim";
  return "framing-only";
}

function buildInstances(
  lines: readonly HyperboleWrittenLine[],
  occurrences: readonly HyperboleOccurrence[],
  numericReadings: readonly HyperboleNumericReading[],
): HyperboleInstance[] {
  const byLine = new Map<number, HyperboleOccurrence[]>();
  for (const occurrence of occurrences) {
    const list = byLine.get(occurrence.writtenIndex) ?? [];
    list.push(occurrence);
    byLine.set(occurrence.writtenIndex, list);
  }
  const numbersByLine = new Map<number, number[]>();
  for (const reading of numericReadings) {
    const list = numbersByLine.get(reading.writtenIndex) ?? [];
    list.push(reading.readingIndex);
    numbersByLine.set(reading.writtenIndex, list);
  }
  const instances: HyperboleInstance[] = [];
  for (const line of lines) {
    const lineOccurrences = byLine.get(line.writtenIndex);
    if (!lineOccurrences || lineOccurrences.length === 0) continue;
    const shape = instanceShapeFor(lineOccurrences);
    const standing = lineOccurrences.filter((o) => !o.negated);
    const wordings = lineOccurrences
      .map((o) => `"${o.displayForm}" (${o.kind}, ${o.direction}${o.negated ? ", negated" : ""})`)
      .join(", ");
    const evidence =
      shape === "negated-wording"
        ? `Scale wording stands negated in this line: ${wordings}. The line is named for the negated wording, not read in its direction.`
        : `Scale wording stands in this line: ${wordings}. The shape follows the directions and kinds present.`;
    instances.push({
      shape,
      writtenIndex: line.writtenIndex,
      lineIndex: line.lineIndex,
      lineText: line.text,
      stanzaIndex: line.stanzaIndex,
      voice: line.voice,
      section: line.section,
      occurrenceIndices: lineOccurrences.map((o) => o.occurrenceIndex),
      signalIds: distinctInOrder(lineOccurrences.map((o) => o.signalId)),
      kinds: distinctInOrder(lineOccurrences.map((o) => o.kind)),
      directions: distinctInOrder(standing.map((o) => o.direction)),
      displayForms: lineOccurrences.map((o) => o.displayForm),
      cues: distinctInOrder(lineOccurrences.flatMap((o) => [...o.cues])),
      quotedCount: lineOccurrences.filter((o) => o.quoted).length,
      negatedCount: lineOccurrences.filter((o) => o.negated).length,
      emphasisedCount: lineOccurrences.filter((o) => o.emphasised).length,
      numericReadingIndices: numbersByLine.get(line.writtenIndex) ?? [],
      evidence,
      counterReadings: distinctInOrder(
        lineOccurrences.map(
          (o) =>
            getHyperboleKind(o.kind)?.counterReading ??
            "The wording may stand exactly as written, at its plain size.",
        ),
      ),
    });
  }
  return instances;
}

/* ------------------------------------------------------------------ */
/* Shared result pieces                                                */
/* ------------------------------------------------------------------ */

export interface HyperboleLabelCount {
  label: string;
  occurrenceCount: number;
  instanceCount: number;
}

export interface HyperboleFormCount {
  form: string;
  count: number;
}

export type HyperboleThirdId = "beginning" | "middle" | "end";

export const HYPERBOLE_THIRD_IDS: readonly HyperboleThirdId[] = [
  "beginning",
  "middle",
  "end",
];

export interface HyperboleThirdCount {
  third: HyperboleThirdId;
  writtenLineCount: number;
  occurrenceCount: number;
  instanceCount: number;
  upCount: number;
  downCount: number;
}

function labelCounts(
  occurrences: readonly HyperboleOccurrence[],
  instances: readonly HyperboleInstance[],
  pickOccurrence: (o: HyperboleOccurrence) => string | null,
  pickInstance: (i: HyperboleInstance) => string | null,
): HyperboleLabelCount[] {
  const order: string[] = [];
  const byLabel = new Map<string, HyperboleLabelCount>();
  const ensure = (label: string): HyperboleLabelCount => {
    let row = byLabel.get(label);
    if (!row) {
      row = { label, occurrenceCount: 0, instanceCount: 0 };
      byLabel.set(label, row);
      order.push(label);
    }
    return row;
  };
  for (const occurrence of occurrences) {
    const label = pickOccurrence(occurrence);
    if (label !== null) ensure(label).occurrenceCount++;
  }
  for (const instance of instances) {
    const label = pickInstance(instance);
    if (label !== null) ensure(label).instanceCount++;
  }
  return order
    .map((label) => byLabel.get(label) as HyperboleLabelCount)
    .sort(
      (a, b) =>
        b.occurrenceCount - a.occurrenceCount ||
        order.indexOf(a.label) - order.indexOf(b.label),
    );
}

function formCounts(forms: readonly string[]): HyperboleFormCount[] {
  const order: string[] = [];
  const counts = new Map<string, number>();
  for (const form of forms) {
    if (!counts.has(form)) order.push(form);
    counts.set(form, (counts.get(form) ?? 0) + 1);
  }
  return order
    .map((form) => ({ form, count: counts.get(form) ?? 0 }))
    .sort(
      (a, b) => b.count - a.count || order.indexOf(a.form) - order.indexOf(b.form),
    );
}

function thirdOf(
  writtenIndex: number,
  writtenLineCount: number,
): HyperboleThirdId {
  if (writtenLineCount <= 0) return "beginning";
  const position = writtenIndex / writtenLineCount;
  if (position < 1 / 3) return "beginning";
  if (position < 2 / 3) return "middle";
  return "end";
}

function thirdsFrom(parsed: ParsedInput): HyperboleThirdCount[] {
  return HYPERBOLE_THIRD_IDS.map((third) => {
    const linesIn = parsed.lines.filter(
      (line) => thirdOf(line.writtenIndex, parsed.lines.length) === third,
    );
    const occurrencesIn = parsed.occurrences.filter(
      (o) => thirdOf(o.writtenIndex, parsed.lines.length) === third,
    );
    return {
      third,
      writtenLineCount: linesIn.length,
      occurrenceCount: occurrencesIn.length,
      instanceCount: parsed.instances.filter(
        (i) => thirdOf(i.writtenIndex, parsed.lines.length) === third,
      ).length,
      upCount: occurrencesIn.filter((o) => !o.negated && o.direction === "up")
        .length,
      downCount: occurrencesIn.filter(
        (o) => !o.negated && o.direction === "down",
      ).length,
    };
  });
}

function baseNotes(parsed: ParsedInput): string[] {
  return [...parsed.notes];
}

function directionCounts(
  occurrences: readonly HyperboleOccurrence[],
): Record<HyperboleDirection, number> {
  const counts: Record<HyperboleDirection, number> = {
    up: 0,
    down: 0,
    either: 0,
  };
  for (const occurrence of occurrences) {
    if (!occurrence.negated) counts[occurrence.direction]++;
  }
  return counts;
}

/* ------------------------------------------------------------------ */
/* Inventory                                                           */
/* ------------------------------------------------------------------ */

export interface HyperboleSignalSummary {
  signalId: string;
  name: string;
  kind: HyperboleSignalKind;
  direction: HyperboleDirection;
  origin: HyperboleSignalOrigin;
  occurrenceCount: number;
  instanceCount: number;
  negatedCount: number;
  quotedCount: number;
  emphasisedCount: number;
  forms: readonly HyperboleFormCount[];
  listedFormCount: number;
  omittedFormCount: number;
  firstWrittenIndex: number;
  lastWrittenIndex: number;
  lineIndices: readonly number[];
  voices: readonly string[];
  sections: readonly string[];
  occurrences: readonly HyperboleOccurrence[];
  listedOccurrenceCount: number;
  omittedOccurrenceCount: number;
  reading: string;
  counterReading: string;
}

export interface HyperboleKindCount {
  kind: HyperboleSignalKind;
  direction: HyperboleDirection;
  signalCount: number;
  occurrenceCount: number;
  instanceCount: number;
}

export interface HyperboleInventoryResult {
  writtenLineCount: number;
  omittedWrittenLineCount: number;
  wordCount: number;
  omittedWordCount: number;
  stanzaCount: number;
  signalCount: number;
  catalogSignalCount: number;
  customSignalCount: number;
  excludedSignalCount: number;
  presentSignalCount: number;
  untouchedSignalCount: number;
  occurrenceCount: number;
  instanceCount: number;
  numericReadingCount: number;
  quotedOccurrenceCount: number;
  negatedOccurrenceCount: number;
  emphasisedOccurrenceCount: number;
  directionCounts: Record<HyperboleDirection, number>;
  mostFrequentSignalIds: readonly string[];
  topSignalShare: number;
  kindCounts: readonly HyperboleKindCount[];
  signals: readonly HyperboleSignalSummary[];
  listedSignalCount: number;
  omittedSignalCount: number;
  notes: readonly string[];
}

function inventoryFrom(parsed: ParsedInput): HyperboleInventoryResult {
  const present = parsed.signals.filter(
    (signal) => (parsed.occurrencesBySignal.get(signal.id)?.length ?? 0) > 0,
  );
  const summaries: HyperboleSignalSummary[] = present.map((signal) => {
    const occurrences = parsed.occurrencesBySignal.get(signal.id) ?? [];
    const forms = formCounts(occurrences.map((o) => o.form));
    const listedOccurrences = occurrences.slice(
      0,
      MAX_HYPERBOLE_OCCURRENCES_LISTED,
    );
    return {
      signalId: signal.id,
      name: signal.name,
      kind: signal.kind,
      direction: signal.direction,
      origin: signal.origin,
      occurrenceCount: occurrences.length,
      instanceCount: new Set(occurrences.map((o) => o.writtenIndex)).size,
      negatedCount: occurrences.filter((o) => o.negated).length,
      quotedCount: occurrences.filter((o) => o.quoted).length,
      emphasisedCount: occurrences.filter((o) => o.emphasised).length,
      forms: forms.slice(0, MAX_HYPERBOLE_FORMS_LISTED),
      listedFormCount: Math.min(forms.length, MAX_HYPERBOLE_FORMS_LISTED),
      omittedFormCount: Math.max(
        0,
        forms.length - MAX_HYPERBOLE_FORMS_LISTED,
      ),
      firstWrittenIndex: occurrences[0]?.writtenIndex ?? -1,
      lastWrittenIndex:
        occurrences[occurrences.length - 1]?.writtenIndex ?? -1,
      lineIndices: distinctInOrder(occurrences.map((o) => o.lineIndex)),
      voices: distinctInOrder(
        occurrences
          .map((o) => o.voice)
          .filter((voice): voice is string => voice !== null),
      ),
      sections: distinctInOrder(
        occurrences
          .map((o) => o.section)
          .filter((section): section is string => section !== null),
      ),
      occurrences: listedOccurrences,
      listedOccurrenceCount: listedOccurrences.length,
      omittedOccurrenceCount: occurrences.length - listedOccurrences.length,
      reading: signal.reading,
      counterReading: signal.counterReading,
    };
  });
  summaries.sort(
    (a, b) =>
      b.occurrenceCount - a.occurrenceCount ||
      a.firstWrittenIndex - b.firstWrittenIndex,
  );
  const topCount = summaries[0]?.occurrenceCount ?? 0;
  const kindCounts: HyperboleKindCount[] = HYPERBOLE_KINDS.map((entry) => {
    const kindOccurrences = parsed.occurrences.filter(
      (o) => o.kind === entry.id,
    );
    return {
      kind: entry.id,
      direction: entry.direction,
      signalCount: new Set(kindOccurrences.map((o) => o.signalId)).size,
      occurrenceCount: kindOccurrences.length,
      instanceCount: parsed.instances.filter((i) =>
        i.kinds.includes(entry.id),
      ).length,
    };
  }).filter((row) => row.occurrenceCount > 0);

  const notes = baseNotes(parsed);
  if (parsed.lines.length > 0 && parsed.occurrences.length === 0) {
    notes.push(
      "No catalogued scale signal stands in the written lines. The piece is described as it stands; a stretch or shrinking carried by unlisted wording stays invisible until the writer adds its signals.",
    );
  }
  return {
    writtenLineCount: parsed.lines.length,
    omittedWrittenLineCount: parsed.omittedWrittenLineCount,
    wordCount: parsed.wordCount,
    omittedWordCount: parsed.omittedWordCount,
    stanzaCount: parsed.stanzaCount,
    signalCount: parsed.signals.length,
    catalogSignalCount: HYPERBOLE_SIGNALS.length,
    customSignalCount: parsed.customSignalCount,
    excludedSignalCount: parsed.excludedSignalCount,
    presentSignalCount: present.length,
    untouchedSignalCount: parsed.signals.length - present.length,
    occurrenceCount: parsed.occurrences.length,
    instanceCount: parsed.instances.length,
    numericReadingCount: parsed.numericReadings.length,
    quotedOccurrenceCount: parsed.occurrences.filter((o) => o.quoted)
      .length,
    negatedOccurrenceCount: parsed.occurrences.filter((o) => o.negated)
      .length,
    emphasisedOccurrenceCount: parsed.occurrences.filter(
      (o) => o.emphasised,
    ).length,
    directionCounts: directionCounts(parsed.occurrences),
    mostFrequentSignalIds:
      topCount === 0
        ? []
        : summaries
            .filter((s) => s.occurrenceCount === topCount)
            .map((s) => s.signalId),
    topSignalShare: share(topCount, parsed.occurrences.length),
    kindCounts,
    signals: summaries.slice(0, MAX_HYPERBOLE_SIGNALS_LISTED),
    listedSignalCount: Math.min(
      summaries.length,
      MAX_HYPERBOLE_SIGNALS_LISTED,
    ),
    omittedSignalCount: Math.max(
      0,
      summaries.length - MAX_HYPERBOLE_SIGNALS_LISTED,
    ),
    notes,
  };
}

export function analyzeHyperboleInventory(
  input: HyperboleDepthTextInput,
): HyperboleInventoryResult {
  return inventoryFrom(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Candidate instances                                                 */
/* ------------------------------------------------------------------ */

export interface HyperboleInstancesResult {
  writtenLineCount: number;
  instanceCount: number;
  plainLineCount: number;
  shapeCounts: readonly { shape: HyperboleInstanceShape; count: number }[];
  mixedDirectionCount: number;
  framedCount: number;
  absoluteCount: number;
  negatedOnlyCount: number;
  quotedInstanceCount: number;
  instances: readonly HyperboleInstance[];
  listedInstanceCount: number;
  omittedInstanceCount: number;
  notes: readonly string[];
}

function instancesFrom(parsed: ParsedInput): HyperboleInstancesResult {
  const shapeCounts = HYPERBOLE_INSTANCE_SHAPES.map((shape) => ({
    shape,
    count: parsed.instances.filter((i) => i.shape === shape).length,
  })).filter((row) => row.count > 0);
  const notes = baseNotes(parsed);
  if (parsed.instances.some((i) => i.shape === "mixed-direction")) {
    notes.push(
      "At least one line stretches and shrinks in the same breath. Both directions are named in that line's evidence; the plain reading beside it stands as well.",
    );
  }
  return {
    writtenLineCount: parsed.lines.length,
    instanceCount: parsed.instances.length,
    plainLineCount: parsed.lines.length - parsed.instances.length,
    shapeCounts,
    mixedDirectionCount: parsed.instances.filter(
      (i) => i.shape === "mixed-direction",
    ).length,
    framedCount: parsed.instances.filter(
      (i) =>
        i.shape === "framed-amplification" ||
        i.shape === "framed-understatement" ||
        i.shape === "framing-only",
    ).length,
    absoluteCount: parsed.instances.filter(
      (i) => i.shape === "absolute-claim",
    ).length,
    negatedOnlyCount: parsed.instances.filter(
      (i) => i.shape === "negated-wording",
    ).length,
    quotedInstanceCount: parsed.instances.filter((i) => i.quotedCount > 0)
      .length,
    instances: parsed.instances.slice(0, MAX_HYPERBOLE_INSTANCES_LISTED),
    listedInstanceCount: Math.min(
      parsed.instances.length,
      MAX_HYPERBOLE_INSTANCES_LISTED,
    ),
    omittedInstanceCount: Math.max(
      0,
      parsed.instances.length - MAX_HYPERBOLE_INSTANCES_LISTED,
    ),
    notes,
  };
}

export function analyzeHyperboleInstances(
  input: HyperboleDepthTextInput,
): HyperboleInstancesResult {
  return instancesFrom(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Scale and number                                                    */
/* ------------------------------------------------------------------ */

export interface HyperboleBandCount {
  band: HyperboleMagnitudeBand;
  count: number;
}

export interface HyperboleScaleResult {
  numericReadingCount: number;
  digitCount: number;
  spelledCount: number;
  percentCount: number;
  roundShapeCount: number;
  bandCounts: readonly HyperboleBandCount[];
  /** Largest stated value, or null when no number stands. */
  largestStatedValue: number | null;
  largestDisplayForms: readonly string[];
  smallestStatedValue: number | null;
  /** Consecutive stated values rising, falling, or holding. */
  riseCount: number;
  fallCount: number;
  holdCount: number;
  unitCounts: readonly HyperboleFormCount[];
  multiplierSignalIds: readonly string[];
  multiplierOccurrenceCount: number;
  amplificationOccurrenceCount: number;
  superlativeOccurrenceCount: number;
  readings: readonly HyperboleNumericReading[];
  listedReadingCount: number;
  omittedReadingCount: number;
  notes: readonly string[];
}

const MULTIPLIER_SIGNAL_IDS: ReadonlySet<string> = new Set([
  "twice",
  "double",
  "triple",
  "quadruple",
  "tenfold",
  "hundredfold",
  "thousandfold",
  "hundred-percent",
  "a-thousand-times",
]);

function scaleFrom(parsed: ParsedInput): HyperboleScaleResult {
  const readings = parsed.numericReadings;
  const values = readings.map((r) => r.value);
  const largest = values.length ? Math.max(...values) : null;
  const smallest = values.length ? Math.min(...values) : null;
  let riseCount = 0;
  let fallCount = 0;
  let holdCount = 0;
  for (let index = 1; index < values.length; index++) {
    if (values[index] > values[index - 1]) riseCount++;
    else if (values[index] < values[index - 1]) fallCount++;
    else holdCount++;
  }
  const multiplierOccurrences = parsed.occurrences.filter((o) =>
    MULTIPLIER_SIGNAL_IDS.has(o.signalId),
  );
  const notes = baseNotes(parsed);
  if (readings.length > 0) {
    notes.push(
      "Stated values are named by size and band only. A large figure may be a count, a price, a distance, or a boast; this reading does not settle which.",
    );
  }
  return {
    numericReadingCount: readings.length,
    digitCount: readings.filter((r) => r.source === "digits").length,
    spelledCount: readings.filter((r) => r.source === "spelled").length,
    percentCount: readings.filter((r) => r.percent).length,
    roundShapeCount: readings.filter((r) => r.roundShape).length,
    bandCounts: HYPERBOLE_MAGNITUDE_BANDS.map((band) => ({
      band,
      count: readings.filter((r) => r.band === band).length,
    })).filter((row) => row.count > 0),
    largestStatedValue: largest,
    largestDisplayForms:
      largest === null
        ? []
        : distinctInOrder(
            readings.filter((r) => r.value === largest).map((r) => r.displayForm),
          ),
    smallestStatedValue: smallest,
    riseCount,
    fallCount,
    holdCount,
    unitCounts: formCounts(
      readings
        .map((r) => r.unit?.toLowerCase() ?? null)
        .filter((unit): unit is string => unit !== null),
    ),
    multiplierSignalIds: distinctInOrder(
      multiplierOccurrences.map((o) => o.signalId),
    ),
    multiplierOccurrenceCount: multiplierOccurrences.length,
    amplificationOccurrenceCount: parsed.occurrences.filter(
      (o) => o.kind === "amplification",
    ).length,
    superlativeOccurrenceCount: parsed.occurrences.filter(
      (o) => o.kind === "superlative",
    ).length,
    readings: readings.slice(0, MAX_HYPERBOLE_NUMBERS_LISTED),
    listedReadingCount: Math.min(
      readings.length,
      MAX_HYPERBOLE_NUMBERS_LISTED,
    ),
    omittedReadingCount: Math.max(
      0,
      readings.length - MAX_HYPERBOLE_NUMBERS_LISTED,
    ),
    notes,
  };
}

export function analyzeHyperboleScale(
  input: HyperboleDepthTextInput,
): HyperboleScaleResult {
  return scaleFrom(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Understatement, litotes, meiosis                                    */
/* ------------------------------------------------------------------ */

export interface HyperboleLitotesPattern {
  writtenIndex: number;
  lineIndex: number;
  tokenIndex: number;
  spanWords: number;
  /** The negation and the word it negates, as written. */
  displayForm: string;
  negationWord: string;
  negatedWord: string;
  lineText: string;
  voice: string | null;
  section: string | null;
  evidence: string;
  counterReading: string;
}

export interface HyperboleUnderstatementResult {
  downwardOccurrenceCount: number;
  upwardOccurrenceCount: number;
  downwardShare: number;
  understatementCount: number;
  litotesCount: number;
  meiosisCount: number;
  downwardSignalIds: readonly string[];
  downwardInstanceCount: number;
  mixedLineCount: number;
  /** Lines where downward wording stands within the window of upward. */
  downwardNearUpwardCount: number;
  lineWindow: number;
  litotesPatterns: readonly HyperboleLitotesPattern[];
  litotesPatternCount: number;
  listedPatternCount: number;
  omittedPatternCount: number;
  notes: readonly string[];
}

const NEGATIVE_PREFIXES: readonly string[] = [
  "un",
  "in",
  "im",
  "ir",
  "dis",
  "non",
];
const SMALLNESS_WORDS: ReadonlySet<string> = new Set([
  "small",
  "little",
  "bad",
  "sorry",
  "mean",
  "ordinary",
  "common",
  "trifle",
  "speck",
]);
const NEGATIVE_WORD_EXCEPTIONS: ReadonlySet<string> = new Set([
  "under",
  "until",
  "inside",
  "into",
  "indeed",
  "instead",
  "interest",
  "important",
  "imagine",
  "image",
  "inner",
  "input",
  "invite",
  "discover",
  "discuss",
  "distance",
  "dinner",
  "disease",
  "universe",
  "unit",
  "union",
  "unique",
  "unless",
]);

function isNegativelyBuilt(normalized: string): boolean {
  if (SMALLNESS_WORDS.has(normalized)) return true;
  if (NEGATIVE_WORD_EXCEPTIONS.has(normalized)) return false;
  return NEGATIVE_PREFIXES.some(
    (prefix) =>
      normalized.startsWith(prefix) &&
      normalized.length >= prefix.length + 3,
  );
}

/**
 * Negated-opposite patterns beyond the catalog phrases: a
 * negation standing just before a negatively-built or
 * smallness word, with at most one small qualifier between.
 * Ground a catalog litotes occurrence already covers is
 * skipped, so nothing is counted twice.
 */
function litotesPatternsFrom(
  parsed: ParsedInput,
): HyperboleLitotesPattern[] {
  const covered = new Set<string>();
  for (const occurrence of parsed.occurrences) {
    if (occurrence.kind !== "litotes") continue;
    for (
      let token = occurrence.tokenIndex;
      token < occurrence.tokenIndex + occurrence.spanWords;
      token++
    ) {
      covered.add(`${occurrence.writtenIndex}:${token}`);
    }
  }
  const patterns: HyperboleLitotesPattern[] = [];
  for (const line of parsed.lines) {
    for (let index = 0; index < line.tokens.length; index++) {
      const token = line.tokens[index];
      if (!isNegationToken(token.normalized)) continue;
      if (covered.has(`${line.writtenIndex}:${index}`)) continue;
      let targetIndex = index + 1;
      const between = line.tokens[targetIndex];
      if (
        between &&
        ["so", "very", "quite", "too", "a", "an", "the"].includes(
          between.normalized,
        ) &&
        line.tokens[targetIndex + 1] &&
        isNegativelyBuilt(line.tokens[targetIndex + 1].normalized)
      ) {
        targetIndex++;
      }
      const target = line.tokens[targetIndex];
      if (!target || !isNegativelyBuilt(target.normalized)) continue;
      if (covered.has(`${line.writtenIndex}:${targetIndex}`)) continue;
      patterns.push({
        writtenIndex: line.writtenIndex,
        lineIndex: line.lineIndex,
        tokenIndex: index,
        spanWords: targetIndex - index + 1,
        displayForm: line.text.slice(token.charStart, target.charEnd),
        negationWord: token.text,
        negatedWord: target.text,
        lineText: line.text,
        voice: line.voice,
        section: line.section,
        evidence: `Negation "${token.text}" stands just before "${target.text}", a negatively-built or smallness word, in this line.`,
        counterReading:
          getHyperboleKind("litotes")?.counterReading ??
          "The negation may be plain denial with no affirmation inside it.",
      });
      index = targetIndex;
    }
  }
  return patterns;
}

function understatementFrom(
  parsed: ParsedInput,
): HyperboleUnderstatementResult {
  const standing = parsed.occurrences.filter((o) => !o.negated);
  const downward = standing.filter((o) => o.direction === "down");
  const upward = standing.filter((o) => o.direction === "up");
  const patterns = litotesPatternsFrom(parsed);
  const upwardLines = new Set(upward.map((o) => o.writtenIndex));
  const downwardNearUpward = downward.filter((o) => {
    for (
      let line = o.writtenIndex - parsed.options.lineWindow;
      line <= o.writtenIndex + parsed.options.lineWindow;
      line++
    ) {
      if (upwardLines.has(line)) return true;
    }
    return false;
  });
  const notes = baseNotes(parsed);
  if (patterns.length > 0) {
    notes.push(
      `${patterns.length} negated-opposite ${plural(patterns.length, "pattern")} ${patterns.length === 1 ? "stands" : "stand"} beyond the catalog litotes phrases. The pattern names the negation and the word it negates; the affirmation a reader may hear inside it is the reader's reading.`,
    );
  }
  return {
    downwardOccurrenceCount: downward.length,
    upwardOccurrenceCount: upward.length,
    downwardShare: share(downward.length, downward.length + upward.length),
    understatementCount: standing.filter((o) => o.kind === "understatement")
      .length,
    litotesCount: standing.filter((o) => o.kind === "litotes").length,
    meiosisCount: standing.filter((o) => o.kind === "meiosis").length,
    downwardSignalIds: distinctInOrder(downward.map((o) => o.signalId)),
    downwardInstanceCount: parsed.instances.filter(
      (i) =>
        i.shape === "understated" || i.shape === "framed-understatement",
    ).length,
    mixedLineCount: parsed.instances.filter(
      (i) => i.shape === "mixed-direction",
    ).length,
    downwardNearUpwardCount: downwardNearUpward.length,
    lineWindow: parsed.options.lineWindow,
    litotesPatterns: patterns.slice(0, MAX_HYPERBOLE_INSTANCES_LISTED),
    litotesPatternCount: patterns.length,
    listedPatternCount: Math.min(
      patterns.length,
      MAX_HYPERBOLE_INSTANCES_LISTED,
    ),
    omittedPatternCount: Math.max(
      0,
      patterns.length - MAX_HYPERBOLE_INSTANCES_LISTED,
    ),
    notes,
  };
}

export function analyzeHyperboleUnderstatement(
  input: HyperboleDepthTextInput,
): HyperboleUnderstatementResult {
  return understatementFrom(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Framing and voice                                                   */
/* ------------------------------------------------------------------ */

export interface HyperboleVoiceProfile {
  label: string;
  occurrenceCount: number;
  instanceCount: number;
  upCount: number;
  downCount: number;
  eitherCount: number;
  framingCount: number;
  kinds: readonly HyperboleSignalKind[];
}

export interface HyperboleFramingResult {
  framingOccurrenceCount: number;
  towardLiteralCount: number;
  hedgingCount: number;
  eitherDirectionFramingCount: number;
  framingSignalIds: readonly string[];
  /** Framing standings with upward wording inside the window. */
  framingNearUpwardCount: number;
  framingNearDownwardCount: number;
  framingAloneCount: number;
  lineWindow: number;
  voices: readonly HyperboleVoiceProfile[];
  sections: readonly HyperboleVoiceProfile[];
  unlabelledOccurrenceCount: number;
  subjectCounts: readonly {
    subjectKind: HyperboleSubjectKind;
    count: number;
  }[];
  quotedUpwardCount: number;
  quotedDownwardCount: number;
  emphasisedCount: number;
  notes: readonly string[];
}

function voiceProfiles(
  parsed: ParsedInput,
  pickOccurrence: (o: HyperboleOccurrence) => string | null,
  pickInstance: (i: HyperboleInstance) => string | null,
): HyperboleVoiceProfile[] {
  const rows = labelCounts(
    parsed.occurrences,
    parsed.instances,
    pickOccurrence,
    pickInstance,
  );
  return rows.slice(0, MAX_HYPERBOLE_GROUPS_LISTED).map((row) => {
    const own = parsed.occurrences.filter(
      (o) => pickOccurrence(o) === row.label,
    );
    const standing = own.filter((o) => !o.negated);
    return {
      label: row.label,
      occurrenceCount: row.occurrenceCount,
      instanceCount: row.instanceCount,
      upCount: standing.filter((o) => o.direction === "up").length,
      downCount: standing.filter((o) => o.direction === "down").length,
      eitherCount: standing.filter((o) => o.direction === "either").length,
      framingCount: standing.filter((o) => o.kind === "framing").length,
      kinds: distinctInOrder(own.map((o) => o.kind)),
    };
  });
}

function framingFrom(parsed: ParsedInput): HyperboleFramingResult {
  const standing = parsed.occurrences.filter((o) => !o.negated);
  const framing = standing.filter((o) => o.kind === "framing");
  const upwardLines = new Set(
    standing.filter((o) => o.direction === "up" && o.kind !== "framing").map((o) => o.writtenIndex),
  );
  const downwardLines = new Set(
    standing.filter((o) => o.direction === "down" && o.kind !== "framing").map((o) => o.writtenIndex),
  );
  const near = (occurrence: HyperboleOccurrence, lines: Set<number>) => {
    for (
      let line = occurrence.writtenIndex - parsed.options.lineWindow;
      line <= occurrence.writtenIndex + parsed.options.lineWindow;
      line++
    ) {
      if (lines.has(line)) return true;
    }
    return false;
  };
  const notes = baseNotes(parsed);
  if (framing.length > 0) {
    notes.push(
      "Framing wording is a claim about how to take what stands near it, not a settlement of it: toward-literal framing may itself carry the stretch, and hedging framing may be plain care.",
    );
  }
  return {
    framingOccurrenceCount: framing.length,
    towardLiteralCount: framing.filter((o) => o.direction === "up").length,
    hedgingCount: framing.filter((o) => o.direction === "down").length,
    eitherDirectionFramingCount: framing.filter(
      (o) => o.direction === "either",
    ).length,
    framingSignalIds: distinctInOrder(framing.map((o) => o.signalId)),
    framingNearUpwardCount: framing.filter((o) => near(o, upwardLines))
      .length,
    framingNearDownwardCount: framing.filter((o) => near(o, downwardLines))
      .length,
    framingAloneCount: framing.filter(
      (o) => !near(o, upwardLines) && !near(o, downwardLines),
    ).length,
    lineWindow: parsed.options.lineWindow,
    voices: voiceProfiles(
      parsed,
      (o) => o.voice,
      (i) => i.voice,
    ),
    sections: voiceProfiles(
      parsed,
      (o) => o.section,
      (i) => i.section,
    ),
    unlabelledOccurrenceCount: parsed.occurrences.filter(
      (o) => o.voice === null && o.section === null,
    ).length,
    subjectCounts: HYPERBOLE_SUBJECT_KINDS.map((subjectKind) => ({
      subjectKind,
      count: parsed.occurrences.filter((o) => o.subjectKind === subjectKind)
        .length,
    })).filter((row) => row.count > 0),
    quotedUpwardCount: standing.filter(
      (o) => o.quoted && o.direction === "up",
    ).length,
    quotedDownwardCount: standing.filter(
      (o) => o.quoted && o.direction === "down",
    ).length,
    emphasisedCount: parsed.occurrences.filter((o) => o.emphasised).length,
    notes,
  };
}

export function analyzeHyperboleFraming(
  input: HyperboleDepthTextInput,
): HyperboleFramingResult {
  return framingFrom(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Declared instances                                                  */
/* ------------------------------------------------------------------ */

export type DeclaredHyperboleStatus = "present" | "absent";
export type DeclaredPlainStatus = "present" | "absent" | "not-stated";
export type DeclaredSubjectStatus = "nearby" | "elsewhere" | "absent" | "not-stated";

export interface DeclaredHyperboleReading {
  name: string;
  status: DeclaredHyperboleStatus;
  formTexts: readonly string[];
  /** Written lines where a declared wording stands. */
  writtenIndices: readonly number[];
  lineIndices: readonly number[];
  occurrenceCount: number;
  /** Signal ids standing in or near the declared lines. */
  nearbySignalIds: readonly string[];
  nearbyKinds: readonly HyperboleSignalKind[];
  /** Directions of signals standing in the declared lines. */
  directionsPresent: readonly HyperboleDirection[];
  statedDirection: HyperboleDirection | null;
  /**
   * Whether the stated direction stands among the directions
   * present; null when no direction was stated or the
   * declared wording is absent.
   */
  statedDirectionPresent: boolean | null;
  plainStatus: DeclaredPlainStatus;
  plainFormTexts: readonly string[];
  plainWrittenIndices: readonly number[];
  subject: string | null;
  subjectStatus: DeclaredSubjectStatus;
  omittedFormCount: number;
  evidence: string;
}

export interface HyperboleDeclaredResult {
  declaredCount: number;
  omittedDeclaredCount: number;
  presentCount: number;
  absentCount: number;
  readings: readonly DeclaredHyperboleReading[];
  undeclaredInstanceCount: number;
  undeclaredWrittenIndices: readonly number[];
  notes: readonly string[];
}

function formStandings(
  parsed: ParsedInput,
  forms: readonly (readonly string[])[],
): { writtenIndices: number[]; occurrenceCount: number } {
  const written = new Set<number>();
  let occurrenceCount = 0;
  for (const line of parsed.lines) {
    for (const form of forms) {
      const positions = findFormPositions(line, form);
      if (positions.length > 0) {
        written.add(line.writtenIndex);
        occurrenceCount += positions.length;
      }
    }
  }
  return {
    writtenIndices: [...written].sort((a, b) => a - b),
    occurrenceCount,
  };
}

function declaredFrom(parsed: ParsedInput): HyperboleDeclaredResult {
  const readings: DeclaredHyperboleReading[] = parsed.declared.map(
    (declared) => {
      const standings = formStandings(parsed, declared.forms);
      const plainStandings = formStandings(parsed, declared.plainForms);
      const present = standings.writtenIndices.length > 0;
      const nearby = parsed.occurrences.filter((o) =>
        standings.writtenIndices.some(
          (written) =>
            Math.abs(o.writtenIndex - written) <= parsed.options.lineWindow,
        ),
      );
      const inLines = parsed.occurrences.filter((o) =>
        standings.writtenIndices.includes(o.writtenIndex),
      );
      const directionsPresent = distinctInOrder(
        inLines.filter((o) => !o.negated).map((o) => o.direction),
      );
      let subjectStatus: DeclaredSubjectStatus = "not-stated";
      if (declared.subject !== null) {
        if (declared.subjectWords.length === 0) {
          subjectStatus = "absent";
        } else {
          const subjectStandings = formStandings(parsed, [
            declared.subjectWords,
          ]);
          if (subjectStandings.writtenIndices.length === 0) {
            subjectStatus = "absent";
          } else if (
            subjectStandings.writtenIndices.some((written) =>
              standings.writtenIndices.some(
                (declaredLine) =>
                  Math.abs(written - declaredLine) <=
                  parsed.options.lineWindow,
              ),
            )
          ) {
            subjectStatus = "nearby";
          } else {
            subjectStatus = "elsewhere";
          }
        }
      }
      const evidence = present
        ? `Declared wording ${declared.formTexts.map((f) => `"${f}"`).join(", ")} stands in written ${plural(standings.writtenIndices.length, "line")} ${standings.writtenIndices.join(", ")}.`
        : `Declared wording ${declared.formTexts.map((f) => `"${f}"`).join(", ")} does not stand in the written lines at the wording stated. A stretch carried in other words, or in scene alone, reads this way here.`;
      return {
        name: declared.name,
        status: present ? "present" : "absent",
        formTexts: declared.formTexts,
        writtenIndices: standings.writtenIndices,
        lineIndices: standings.writtenIndices.map(
          (written) => parsed.lines[written]?.lineIndex ?? written,
        ),
        occurrenceCount: standings.occurrenceCount,
        nearbySignalIds: distinctInOrder(nearby.map((o) => o.signalId)),
        nearbyKinds: distinctInOrder(nearby.map((o) => o.kind)),
        directionsPresent,
        statedDirection: declared.direction,
        statedDirectionPresent:
          declared.direction === null || !present
            ? null
            : directionsPresent.includes(declared.direction),
        plainStatus: !declared.plainStated
          ? "not-stated"
          : plainStandings.writtenIndices.length > 0
            ? "present"
            : "absent",
        plainFormTexts: declared.plainFormTexts,
        plainWrittenIndices: plainStandings.writtenIndices,
        subject: declared.subject,
        subjectStatus,
        omittedFormCount: declared.omittedFormCount,
        evidence,
      };
    },
  );

  const declaredWritten = new Set(
    readings.flatMap((reading) => [...reading.writtenIndices]),
  );
  const undeclared = parsed.instances.filter(
    (instance) => !declaredWritten.has(instance.writtenIndex),
  );
  const notes = baseNotes(parsed);
  if (readings.some((reading) => reading.status === "absent")) {
    notes.push(
      "At least one declared instance is absent at its stated wording. That absence describes the wording, not the intention behind it.",
    );
  }
  return {
    declaredCount: readings.length,
    omittedDeclaredCount: parsed.omittedDeclaredCount,
    presentCount: readings.filter((r) => r.status === "present").length,
    absentCount: readings.filter((r) => r.status === "absent").length,
    readings,
    undeclaredInstanceCount:
      readings.length === 0 ? parsed.instances.length : undeclared.length,
    undeclaredWrittenIndices:
      readings.length === 0
        ? parsed.instances.map((i) => i.writtenIndex)
        : undeclared.map((i) => i.writtenIndex),
    notes,
  };
}

export function analyzeDeclaredHyperboles(
  input: HyperboleDepthTextInput,
): HyperboleDeclaredResult {
  return declaredFrom(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* System                                                              */
/* ------------------------------------------------------------------ */

export interface HyperboleKindMeeting {
  kinds: readonly [HyperboleSignalKind, HyperboleSignalKind];
  lineCount: number;
  writtenIndices: readonly number[];
}

export interface HyperboleKindGroup {
  kinds: readonly HyperboleSignalKind[];
  occurrenceCount: number;
}

export interface HyperboleCrowdedLine {
  writtenIndex: number;
  lineIndex: number;
  lineText: string;
  occurrenceCount: number;
  signalIds: readonly string[];
  kinds: readonly HyperboleSignalKind[];
}

export interface HyperboleReturningSignal {
  signalId: string;
  kind: HyperboleSignalKind;
  direction: HyperboleDirection;
  occurrenceCount: number;
  firstWrittenIndex: number;
  lastWrittenIndex: number;
  /** Written lines between first and last standing. */
  spanLines: number;
  directionsAround: readonly HyperboleDirection[];
}

export interface HyperboleKindTransition {
  from: HyperboleSignalKind;
  to: HyperboleSignalKind;
  count: number;
}

export interface HyperboleRepeatedLine {
  normalizedText: string;
  count: number;
  writtenIndices: readonly number[];
  signalIds: readonly string[];
}

export interface HyperboleSystemResult {
  presentKindCount: number;
  presentKinds: readonly HyperboleSignalKind[];
  meetings: readonly HyperboleKindMeeting[];
  listedMeetingCount: number;
  omittedMeetingCount: number;
  groups: readonly HyperboleKindGroup[];
  isolatedKinds: readonly HyperboleSignalKind[];
  thirds: readonly HyperboleThirdCount[];
  stanzaInstanceCounts: readonly {
    stanzaIndex: number;
    instanceCount: number;
    occurrenceCount: number;
  }[];
  crowdedLine: HyperboleCrowdedLine | null;
  returningSignals: readonly HyperboleReturningSignal[];
  transitions: readonly HyperboleKindTransition[];
  repeatedLines: readonly HyperboleRepeatedLine[];
  directionCounts: Record<HyperboleDirection, number>;
  notes: readonly string[];
}

function systemFrom(parsed: ParsedInput): HyperboleSystemResult {
  const presentKinds = distinctInOrder(parsed.occurrences.map((o) => o.kind));
  const kindsByLine = new Map<number, HyperboleSignalKind[]>();
  for (const instance of parsed.instances) {
    kindsByLine.set(instance.writtenIndex, [...instance.kinds]);
  }
  const meetingMap = new Map<string, HyperboleKindMeeting>();
  for (const [writtenIndex, kinds] of kindsByLine) {
    for (let a = 0; a < kinds.length; a++) {
      for (let b = a + 1; b < kinds.length; b++) {
        const pair = [kinds[a], kinds[b]].sort(
          (x, y) => HYPERBOLE_KIND_IDS.indexOf(x) - HYPERBOLE_KIND_IDS.indexOf(y),
        ) as [HyperboleSignalKind, HyperboleSignalKind];
        const key = pair.join("|");
        const existing = meetingMap.get(key);
        if (existing) {
          meetingMap.set(key, {
            kinds: pair,
            lineCount: existing.lineCount + 1,
            writtenIndices: [...existing.writtenIndices, writtenIndex],
          });
        } else {
          meetingMap.set(key, {
            kinds: pair,
            lineCount: 1,
            writtenIndices: [writtenIndex],
          });
        }
      }
    }
  }
  const meetings = [...meetingMap.values()].sort(
    (a, b) =>
      b.lineCount - a.lineCount ||
      (a.writtenIndices[0] ?? 0) - (b.writtenIndices[0] ?? 0),
  );

  // Linked groups: connected sets of meeting kinds.
  const neighbours = new Map<HyperboleSignalKind, Set<HyperboleSignalKind>>();
  for (const kindId of presentKinds) neighbours.set(kindId, new Set());
  for (const meeting of meetings) {
    neighbours.get(meeting.kinds[0])?.add(meeting.kinds[1]);
    neighbours.get(meeting.kinds[1])?.add(meeting.kinds[0]);
  }
  const visited = new Set<HyperboleSignalKind>();
  const groups: HyperboleKindGroup[] = [];
  const isolatedKinds: HyperboleSignalKind[] = [];
  for (const kindId of presentKinds) {
    if (visited.has(kindId)) continue;
    const group: HyperboleSignalKind[] = [];
    const queue = [kindId];
    visited.add(kindId);
    while (queue.length > 0) {
      const current = queue.shift() as HyperboleSignalKind;
      group.push(current);
      for (const next of neighbours.get(current) ?? []) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
    if (group.length === 1) isolatedKinds.push(group[0]);
    groups.push({
      kinds: group,
      occurrenceCount: parsed.occurrences.filter((o) =>
        group.includes(o.kind),
      ).length,
    });
  }
  groups.sort((a, b) => b.occurrenceCount - a.occurrenceCount);

  const stanzaMap = new Map<
    number,
    { stanzaIndex: number; instanceCount: number; occurrenceCount: number }
  >();
  for (const instance of parsed.instances) {
    const row = stanzaMap.get(instance.stanzaIndex) ?? {
      stanzaIndex: instance.stanzaIndex,
      instanceCount: 0,
      occurrenceCount: 0,
    };
    row.instanceCount++;
    stanzaMap.set(instance.stanzaIndex, row);
  }
  for (const occurrence of parsed.occurrences) {
    const row = stanzaMap.get(occurrence.stanzaIndex) ?? {
      stanzaIndex: occurrence.stanzaIndex,
      instanceCount: 0,
      occurrenceCount: 0,
    };
    row.occurrenceCount++;
    stanzaMap.set(occurrence.stanzaIndex, row);
  }

  let crowdedLine: HyperboleCrowdedLine | null = null;
  for (const instance of parsed.instances) {
    const count = instance.occurrenceIndices.length;
    if (!crowdedLine || count > crowdedLine.occurrenceCount) {
      crowdedLine = {
        writtenIndex: instance.writtenIndex,
        lineIndex: instance.lineIndex,
        lineText: instance.lineText,
        occurrenceCount: count,
        signalIds: instance.signalIds,
        kinds: instance.kinds,
      };
    }
  }

  const returningSignals: HyperboleReturningSignal[] = [];
  for (const signal of parsed.signals) {
    const occurrences = parsed.occurrencesBySignal.get(signal.id) ?? [];
    if (occurrences.length < 2) continue;
    returningSignals.push({
      signalId: signal.id,
      kind: signal.kind,
      direction: signal.direction,
      occurrenceCount: occurrences.length,
      firstWrittenIndex: occurrences[0].writtenIndex,
      lastWrittenIndex: occurrences[occurrences.length - 1].writtenIndex,
      spanLines:
        occurrences[occurrences.length - 1].writtenIndex -
        occurrences[0].writtenIndex,
      directionsAround: distinctInOrder(
        parsed.instances
          .filter((i) =>
            occurrences.some((o) => o.writtenIndex === i.writtenIndex),
          )
          .flatMap((i) => [...i.directions]),
      ),
    });
  }
  returningSignals.sort(
    (a, b) =>
      b.occurrenceCount - a.occurrenceCount ||
      a.firstWrittenIndex - b.firstWrittenIndex,
  );

  const compressedKinds: HyperboleSignalKind[] = [];
  for (const occurrence of parsed.occurrences) {
    if (compressedKinds[compressedKinds.length - 1] !== occurrence.kind) {
      compressedKinds.push(occurrence.kind);
    }
  }
  const transitionMap = new Map<string, HyperboleKindTransition>();
  for (let index = 1; index < compressedKinds.length; index++) {
    const from = compressedKinds[index - 1];
    const to = compressedKinds[index];
    const key = `${from}|${to}`;
    const existing = transitionMap.get(key);
    if (existing) existing.count++;
    else transitionMap.set(key, { from, to, count: 1 });
  }
  const transitions = [...transitionMap.values()].sort(
    (a, b) => b.count - a.count,
  );

  const lineGroups = new Map<
    string,
    { count: number; writtenIndices: number[]; signalIds: string[] }
  >();
  for (const instance of parsed.instances) {
    const key = normalizeHyperboleWords(instance.lineText).join(" ");
    if (!key) continue;
    const row = lineGroups.get(key) ?? {
      count: 0,
      writtenIndices: [],
      signalIds: [],
    };
    row.count++;
    row.writtenIndices.push(instance.writtenIndex);
    row.signalIds = distinctInOrder([...row.signalIds, ...instance.signalIds]);
    lineGroups.set(key, row);
  }
  const repeatedLines: HyperboleRepeatedLine[] = [...lineGroups.entries()]
    .filter(([, row]) => row.count >= 2)
    .map(([normalizedText, row]) => ({
      normalizedText,
      count: row.count,
      writtenIndices: row.writtenIndices,
      signalIds: row.signalIds,
    }))
    .sort((a, b) => b.count - a.count);

  const notes = baseNotes(parsed);
  if (isolatedKinds.length > 0 && presentKinds.length > 1) {
    notes.push(
      `${isolatedKinds.join(", ")} ${plural(isolatedKinds.length, "kind")} ${isolatedKinds.length === 1 ? "stands" : "stand"} without meeting another kind inside a line. Standing apart is named as a shape, not a shortfall.`,
    );
  }
  return {
    presentKindCount: presentKinds.length,
    presentKinds,
    meetings: meetings.slice(0, MAX_HYPERBOLE_MEETINGS_LISTED),
    listedMeetingCount: Math.min(
      meetings.length,
      MAX_HYPERBOLE_MEETINGS_LISTED,
    ),
    omittedMeetingCount: Math.max(
      0,
      meetings.length - MAX_HYPERBOLE_MEETINGS_LISTED,
    ),
    groups,
    isolatedKinds,
    thirds: thirdsFrom(parsed),
    stanzaInstanceCounts: [...stanzaMap.values()].sort(
      (a, b) => a.stanzaIndex - b.stanzaIndex,
    ),
    crowdedLine,
    returningSignals,
    transitions,
    repeatedLines,
    directionCounts: directionCounts(parsed.occurrences),
    notes,
  };
}

export function analyzeHyperboleSystem(
  input: HyperboleDepthTextInput,
): HyperboleSystemResult {
  return systemFrom(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Shapes                                                              */
/* ------------------------------------------------------------------ */

export type HyperboleShapeId =
  | "single-amplified-line"
  | "understated-piece"
  | "both-directions-one-line"
  | "absolute-frame"
  | "rising-stated-numbers"
  | "falling-stated-numbers"
  | "framed-amplification"
  | "returning-litotes"
  | "amplification-refrain"
  | "shrinking-refrain"
  | "late-amplification"
  | "opening-amplification"
  | "voices-split-by-direction"
  | "quoted-amplification"
  | "crowded-line"
  | "declared-instance-absent"
  | "candidate-nobody-declared"
  | "no-catalogued-signal";

export interface HyperboleShapeDefinition {
  id: HyperboleShapeId;
  name: string;
  /** The exact operational rule a match satisfies. */
  definition: string;
  tradition: string;
  provenance: Provenance;
}

const SHAPE_PROVENANCE: Provenance = {
  ...ORIGINAL_PROVENANCE,
  version: HYPERBOLE_DEPTH_VERSION,
  note: "Original authored scale architectures with stated operational rules; no wording copied from any text.",
};

function shape(
  id: HyperboleShapeId,
  name: string,
  definition: string,
  tradition: string,
): HyperboleShapeDefinition {
  return { id, name, definition, tradition, provenance: SHAPE_PROVENANCE };
}

export const HYPERBOLE_SHAPES: readonly HyperboleShapeDefinition[] = [
  shape("single-amplified-line", "Single amplified line", "Exactly one candidate instance stands in the piece, and its shape is amplified or framed-amplification.", "the single vast claim a plain piece turns on"),
  shape("understated-piece", "Understated piece", "At least one candidate instance stands, and every instance is understated, framed-understatement, or negated wording, with no upward direction present.", "deadpan report and the dry aside, sustained"),
  shape("both-directions-one-line", "Both directions in one line", "At least one line carries unnegated upward and downward wording together.", "the boast and the shrug in one breath"),
  shape("absolute-frame", "Absolute frame", "Absolute wording stands in both the first and the last written line of the piece.", "the vow or rule that opens and closes a piece"),
  shape("rising-stated-numbers", "Rising stated numbers", "At least three stated numbers stand in the piece and each value is larger than the one before it.", "the tally that climbs: bids, boasts, and counts gathering size"),
  shape("falling-stated-numbers", "Falling stated numbers", "At least three stated numbers stand in the piece and each value is smaller than the one before it.", "the tally that settles: a vast claim counted back down"),
  shape("framed-amplification", "Framed amplification", "At least one line carries framing wording beside upward wording.", "the sworn boast: literally, no joke, I swear"),
  shape("returning-litotes", "Returning litotes", "Litotes wording stands at least twice in the piece.", "affirmation by denial as a habit of voice"),
  shape("amplification-refrain", "Amplification refrain", "One upward signal stands at least three times in the piece.", "the vast word as refrain, returning at full size"),
  shape("shrinking-refrain", "Shrinking refrain", "One downward signal stands at least three times in the piece.", "the small word as refrain, returning at small size"),
  shape("late-amplification", "Late amplification", "Upward wording stands in the final third of the written lines and in no earlier line.", "the plain piece that opens its scale at the end"),
  shape("opening-amplification", "Opening amplification", "Upward wording stands in the first written line.", "the vast claim as an opening bid"),
  shape("voices-split-by-direction", "Voices split by direction", "At least two labelled voices carry instances, one voice's standings push only up and another's push only down.", "the boaster and the deadpan answer, given separate voices"),
  shape("quoted-amplification", "Quoted amplification", "At least one upward signal stands inside quotation marks.", "the vast claim handed to a character to say"),
  shape("crowded-line", "Crowded line", "At least one line carries four or more signal standings.", "the piled claim: scale words stacked in a single breath"),
  shape("declared-instance-absent", "Declared instance absent", "At least one declared instance is absent at its stated wording.", "the stated design read against the draft"),
  shape("candidate-nobody-declared", "Candidate nobody declared", "Declarations were stated and at least one candidate instance meets no declared wording.", "the page carrying scale moves the design did not name"),
  shape("no-catalogued-signal", "No catalogued signal", "Written lines stand and no catalogued scale signal stands in them.", "the plain piece, described as it stands"),
];

export const HYPERBOLE_SHAPE_IDS: readonly HyperboleShapeId[] =
  HYPERBOLE_SHAPES.map((entry) => entry.id);

export function getHyperboleShape(id: string): HyperboleShapeDefinition | null {
  return HYPERBOLE_SHAPES.find((entry) => entry.id === id) ?? null;
}

export interface HyperboleShapeMatch {
  shapeId: HyperboleShapeId;
  signalIds: readonly string[];
  writtenIndices: readonly number[];
  reasons: readonly string[];
}

export interface HyperboleShapesResult {
  matchedShapeIds: readonly HyperboleShapeId[];
  matches: readonly HyperboleShapeMatch[];
  notes: readonly string[];
}

function shapesFrom(
  parsed: ParsedInput,
  declared: HyperboleDeclaredResult,
  system: HyperboleSystemResult,
): HyperboleShapesResult {
  const matches: HyperboleShapeMatch[] = [];
  const standing = parsed.occurrences.filter((o) => !o.negated);
  const upward = standing.filter((o) => o.direction === "up");
  const downward = standing.filter((o) => o.direction === "down");
  const add = (
    shapeId: HyperboleShapeId,
    occurrences: readonly HyperboleOccurrence[],
    reasons: readonly string[],
    writtenIndices?: readonly number[],
  ) => {
    matches.push({
      shapeId,
      signalIds: distinctInOrder(occurrences.map((o) => o.signalId)),
      writtenIndices:
        writtenIndices ??
        distinctInOrder(occurrences.map((o) => o.writtenIndex)),
      reasons,
    });
  };

  if (
    parsed.instances.length === 1 &&
    (parsed.instances[0].shape === "amplified" ||
      parsed.instances[0].shape === "framed-amplification")
  ) {
    add(
      "single-amplified-line",
      standing,
      ["One candidate instance stands, and it pushes up."],
    );
  }
  if (
    parsed.instances.length > 0 &&
    upward.length === 0 &&
    downward.length > 0
  ) {
    add(
      "understated-piece",
      downward,
      ["Downward wording stands and no upward wording stands beside it."],
    );
  }
  const mixed = parsed.instances.filter(
    (i) => i.shape === "mixed-direction",
  );
  if (mixed.length > 0) {
    add(
      "both-directions-one-line",
      standing.filter((o) =>
        mixed.some((i) => i.writtenIndex === o.writtenIndex),
      ),
      mixed.map(
        (i) => `Written line ${i.writtenIndex} carries both directions.`,
      ),
      mixed.map((i) => i.writtenIndex),
    );
  }
  if (parsed.lines.length >= 2) {
    const firstAbsolute = standing.filter(
      (o) => o.kind === "absolute" && o.writtenIndex === 0,
    );
    const lastAbsolute = standing.filter(
      (o) =>
        o.kind === "absolute" &&
        o.writtenIndex === parsed.lines.length - 1,
    );
    if (firstAbsolute.length > 0 && lastAbsolute.length > 0) {
      add(
        "absolute-frame",
        [...firstAbsolute, ...lastAbsolute],
        ["Absolute wording stands in the first and the last written line."],
      );
    }
  }
  const values = parsed.numericReadings.map((r) => r.value);
  if (
    values.length >= 3 &&
    values.every((value, index) => index === 0 || value > values[index - 1])
  ) {
    add(
      "rising-stated-numbers",
      [],
      [`Stated values rise in order: ${values.join(", ")}.`],
      distinctInOrder(parsed.numericReadings.map((r) => r.writtenIndex)),
    );
  }
  if (
    values.length >= 3 &&
    values.every((value, index) => index === 0 || value < values[index - 1])
  ) {
    add(
      "falling-stated-numbers",
      [],
      [`Stated values fall in order: ${values.join(", ")}.`],
      distinctInOrder(parsed.numericReadings.map((r) => r.writtenIndex)),
    );
  }
  const framed = parsed.instances.filter(
    (i) => i.shape === "framed-amplification",
  );
  if (framed.length > 0) {
    add(
      "framed-amplification",
      standing.filter((o) =>
        framed.some((i) => i.writtenIndex === o.writtenIndex),
      ),
      framed.map(
        (i) => `Written line ${i.writtenIndex} frames its upward wording.`,
      ),
      framed.map((i) => i.writtenIndex),
    );
  }
  const litotes = standing.filter((o) => o.kind === "litotes");
  if (litotes.length >= 2) {
    add(
      "returning-litotes",
      litotes,
      [`Litotes wording stands ${litotes.length} times.`],
    );
  }
  for (const returning of system.returningSignals) {
    if (returning.occurrenceCount < 3) continue;
    if (returning.direction === "up") {
      add(
        "amplification-refrain",
        standing.filter((o) => o.signalId === returning.signalId),
        [
          `"${returning.signalId}" stands ${returning.occurrenceCount} times.`,
        ],
      );
    }
    if (returning.direction === "down") {
      add(
        "shrinking-refrain",
        standing.filter((o) => o.signalId === returning.signalId),
        [
          `"${returning.signalId}" stands ${returning.occurrenceCount} times.`,
        ],
      );
    }
  }
  if (upward.length > 0 && parsed.lines.length > 0) {
    const thirds = system.thirds;
    const earlierUp =
      (thirds[0]?.upCount ?? 0) + (thirds[1]?.upCount ?? 0);
    if (earlierUp === 0 && (thirds[2]?.upCount ?? 0) > 0) {
      add(
        "late-amplification",
        upward,
        ["Upward wording stands only in the final third of the lines."],
      );
    }
    const opening = upward.filter((o) => o.writtenIndex === 0);
    if (opening.length > 0) {
      add(
        "opening-amplification",
        opening,
        ["Upward wording stands in the first written line."],
      );
    }
  }
  const voiceDirections = new Map<string, Set<HyperboleDirection>>();
  for (const occurrence of standing) {
    if (occurrence.voice === null) continue;
    const set = voiceDirections.get(occurrence.voice) ?? new Set();
    set.add(occurrence.direction);
    voiceDirections.set(occurrence.voice, set);
  }
  const upOnlyVoices = [...voiceDirections.entries()].filter(
    ([, set]) => set.has("up") && !set.has("down"),
  );
  const downOnlyVoices = [...voiceDirections.entries()].filter(
    ([, set]) => set.has("down") && !set.has("up"),
  );
  if (upOnlyVoices.length > 0 && downOnlyVoices.length > 0) {
    add(
      "voices-split-by-direction",
      standing.filter((o) => o.voice !== null),
      [
        `Voice ${upOnlyVoices.map(([v]) => `"${v}"`).join(", ")} pushes only up; voice ${downOnlyVoices.map(([v]) => `"${v}"`).join(", ")} pushes only down.`,
      ],
    );
  }
  const quotedUpward = upward.filter((o) => o.quoted);
  if (quotedUpward.length > 0) {
    add(
      "quoted-amplification",
      quotedUpward,
      ["Upward wording stands inside quotation marks."],
    );
  }
  if (system.crowdedLine && system.crowdedLine.occurrenceCount >= 4) {
    add(
      "crowded-line",
      standing.filter(
        (o) => o.writtenIndex === system.crowdedLine?.writtenIndex,
      ),
      [
        `Written line ${system.crowdedLine.writtenIndex} carries ${system.crowdedLine.occurrenceCount} signal standings.`,
      ],
      [system.crowdedLine.writtenIndex],
    );
  }
  if (declared.absentCount > 0) {
    add(
      "declared-instance-absent",
      [],
      declared.readings
        .filter((r) => r.status === "absent")
        .map((r) => `"${r.name}" is absent at its stated wording.`),
      [],
    );
  }
  if (declared.declaredCount > 0 && declared.undeclaredInstanceCount > 0) {
    add(
      "candidate-nobody-declared",
      standing.filter((o) =>
        declared.undeclaredWrittenIndices.includes(o.writtenIndex),
      ),
      [
        `${declared.undeclaredInstanceCount} candidate ${plural(declared.undeclaredInstanceCount, "instance")} ${declared.undeclaredInstanceCount === 1 ? "meets" : "meet"} no declared wording.`,
      ],
      declared.undeclaredWrittenIndices,
    );
  }
  if (parsed.lines.length > 0 && parsed.occurrences.length === 0) {
    add(
      "no-catalogued-signal",
      [],
      ["Written lines stand and no catalogued scale signal stands in them."],
      [],
    );
  }

  return {
    matchedShapeIds: distinctInOrder(matches.map((m) => m.shapeId)),
    matches,
    notes: baseNotes(parsed),
  };
}

export function analyzeHyperboleShapes(
  input: HyperboleDepthTextInput,
): HyperboleShapesResult {
  const parsed = parseInput(input);
  return shapesFrom(parsed, declaredFrom(parsed), systemFrom(parsed));
}

/* ------------------------------------------------------------------ */
/* Aggregate                                                           */
/* ------------------------------------------------------------------ */

export interface HyperboleDepthAnalysis {
  version: string;
  inventory: HyperboleInventoryResult;
  instances: HyperboleInstancesResult;
  scale: HyperboleScaleResult;
  understatement: HyperboleUnderstatementResult;
  framing: HyperboleFramingResult;
  declared: HyperboleDeclaredResult;
  system: HyperboleSystemResult;
  shapes: HyperboleShapesResult;
  summary: readonly string[];
  notes: readonly string[];
  assumptions: readonly string[];
}

export const HYPERBOLE_DEPTH_ASSUMPTIONS: readonly string[] = [
  "A candidate instance is a candidate whose evidence is observable wording: catalogued scale signals standing in a written line, read for the directions and kinds present. Whether the wording means more or less than it says is the writer's reading, and the plain reading stands beside every instance.",
  "Negated scale wording is counted in the inventory and named in its line, but a line whose signals all stand negated is never read in the direction of the negated words. A signal whose own wording opens with a negation, as litotes does, is not negated by that wording.",
  "Stated numbers are named by value and magnitude band only. A large figure may be a count, a price, a distance, or a boast, and a small one may be exact; this reading does not settle which.",
  "The catalog is an authored starting vocabulary. A stretch or shrinking carried by unlisted wording is invisible until the writer adds its signals, and a listed word carries its signal in plain uses as well as stretched ones. Where signals overlap, the longer wording stands and the shorter is not counted twice; a stem never gathers its derived kin.",
  "Framing wording is a claim about how to take what stands near it, not a settlement of it. Subject is proximity wording on a signal's line, and quotation marks are recorded without their purpose. Unlabelled lines are never assigned a guessed voice or section.",
  "Declared instances are read at the wording stated. The plainer side of a stretch often never reaches the page, so an absent plainer wording is named plainly and never treated as a shortfall.",
  "Tables follow occurrence count then first appearance, or first appearance alone, never worth.",
];

export function analyzeHyperboleDepth(
  input: HyperboleDepthTextInput,
): HyperboleDepthAnalysis {
  const parsed = parseInput(input);
  const inventory = inventoryFrom(parsed);
  const instances = instancesFrom(parsed);
  const scale = scaleFrom(parsed);
  const understatement = understatementFrom(parsed);
  const framing = framingFrom(parsed);
  const declared = declaredFrom(parsed);
  const system = systemFrom(parsed);
  const shapes = shapesFrom(parsed, declared, system);

  const summary: string[] = [];
  if (parsed.lines.length === 0) {
    summary.push("No written lines were supplied; the scale reading is empty.");
  } else {
    summary.push(
      `${inventory.presentSignalCount} catalogued ${plural(inventory.presentSignalCount, "signal")} ${inventory.presentSignalCount === 1 ? "stands" : "stand"} in ${parsed.lines.length} written ${plural(parsed.lines.length, "line")} (${inventory.occurrenceCount} ${plural(inventory.occurrenceCount, "standing")}), across ${system.presentKindCount} signal ${plural(system.presentKindCount, "kind")}.`,
    );
    summary.push(
      `${instances.instanceCount} candidate ${plural(instances.instanceCount, "instance")} ${instances.instanceCount === 1 ? "stands" : "stand"} where scale wording carries a line${instances.mixedDirectionCount > 0 ? `, ${instances.mixedDirectionCount} of them stretching and shrinking in the same line` : ""}. Each instance names its wordings and the plain reading beside them.`,
    );
    const directions = inventory.directionCounts;
    if (directions.up + directions.down > 0) {
      summary.push(
        `Unnegated standings push up ${directions.up} ${plural(directions.up, "time")} and down ${directions.down} ${plural(directions.down, "time")}${directions.either > 0 ? `, with ${directions.either} standing in either direction` : ""}.`,
      );
    }
    if (scale.numericReadingCount > 0) {
      summary.push(
        `${scale.numericReadingCount} stated ${plural(scale.numericReadingCount, "number")} ${scale.numericReadingCount === 1 ? "stands" : "stand"} in the piece, the largest stated value ${scale.largestStatedValue}. Values are named by size and band only.`,
      );
    }
    if (understatement.litotesPatternCount > 0) {
      summary.push(
        `${understatement.litotesPatternCount} negated-opposite ${plural(understatement.litotesPatternCount, "pattern")} ${understatement.litotesPatternCount === 1 ? "stands" : "stand"} beyond the catalog litotes phrases.`,
      );
    }
    if (declared.declaredCount > 0) {
      summary.push(
        `${declared.declaredCount} declared ${plural(declared.declaredCount, "instance")} ${declared.declaredCount === 1 ? "was" : "were"} read against the page; ${declared.undeclaredInstanceCount} candidate ${plural(declared.undeclaredInstanceCount, "instance")} ${declared.undeclaredInstanceCount === 1 ? "meets" : "meet"} no declared wording.`,
      );
    }
    if (shapes.matchedShapeIds.length > 0) {
      summary.push(
        `Named shapes matched: ${shapes.matchedShapeIds.join(", ")}. Each match lists the signals and lines that satisfy its stated rule.`,
      );
    }
  }

  const notes = distinctInOrder([
    ...inventory.notes,
    ...instances.notes,
    ...scale.notes,
    ...understatement.notes,
    ...framing.notes,
    ...declared.notes,
    ...system.notes,
    ...shapes.notes,
  ]);
  return {
    version: HYPERBOLE_DEPTH_VERSION,
    inventory,
    instances,
    scale,
    understatement,
    framing,
    declared,
    system,
    shapes,
    summary,
    notes,
    assumptions: HYPERBOLE_DEPTH_ASSUMPTIONS,
  };
}

/* ------------------------------------------------------------------ */
/* Markdown rendering                                                  */
/* ------------------------------------------------------------------ */

export interface HyperboleMarkdownOptions {
  /** Heading for the rendered reading. */
  title?: string;
}

function escapeMarkdownCell(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\|/g, "\\|")
    .replace(/\r?\n/g, " ")
    .trim();
}

function markdownTable(
  headers: readonly string[],
  rows: readonly (readonly string[])[],
): string[] {
  if (rows.length === 0) return [];
  const lines = [
    `| ${headers.map(escapeMarkdownCell).join(" | ")} |`,
    `| ${headers.map(() => "---").join(" | ")} |`,
  ];
  for (const row of rows) {
    lines.push(`| ${row.map(escapeMarkdownCell).join(" | ")} |`);
  }
  return lines;
}

/**
 * Render a scale reading as Markdown: summary, signal
 * inventory, candidate instances, stated numbers, declared
 * instances, named shapes, notes, and assumptions. The
 * rendering carries the same descriptive wording as the
 * analysis and adds nothing of its own.
 */
export function renderHyperboleDepthMarkdown(
  analysis: HyperboleDepthAnalysis,
  options?: HyperboleMarkdownOptions,
): string {
  const title = options?.title?.trim() || "Hyperbole depth reading";
  const out: string[] = [`# ${escapeMarkdownCell(title)}`, ""];

  out.push("## Summary", "");
  if (analysis.summary.length === 0) {
    out.push("No summary stands for this reading.", "");
  } else {
    for (const line of analysis.summary) out.push(`- ${line}`);
    out.push("");
  }

  out.push("## Signal inventory", "");
  const inventoryRows = analysis.inventory.signals.map((signal) => [
    signal.name,
    signal.kind,
    signal.direction,
    String(signal.occurrenceCount),
    signal.forms.map((form) => `${form.form} (${form.count})`).join(", "),
    `${signal.firstWrittenIndex}–${signal.lastWrittenIndex}`,
  ]);
  if (inventoryRows.length === 0) {
    out.push("No catalogued scale signal stands in the written lines.", "");
  } else {
    out.push(
      ...markdownTable(
        ["Signal", "Kind", "Direction", "Standings", "Forms", "Written lines"],
        inventoryRows,
      ),
      "",
    );
    if (analysis.inventory.omittedSignalCount > 0) {
      out.push(
        `${analysis.inventory.omittedSignalCount} further present ${plural(analysis.inventory.omittedSignalCount, "signal")} ${analysis.inventory.omittedSignalCount === 1 ? "is" : "are"} counted in the inventory and not listed here.`,
        "",
      );
    }
  }

  out.push("## Candidate instances", "");
  const instanceRows = analysis.instances.instances.map((instance) => [
    String(instance.writtenIndex),
    instance.shape,
    instance.displayForms.join(", "),
    instance.lineText,
  ]);
  if (instanceRows.length === 0) {
    out.push("No candidate instance stands in the written lines.", "");
  } else {
    out.push(
      ...markdownTable(
        ["Written line", "Shape", "Wording", "Line"],
        instanceRows,
      ),
      "",
    );
    if (analysis.instances.omittedInstanceCount > 0) {
      out.push(
        `${analysis.instances.omittedInstanceCount} further candidate ${plural(analysis.instances.omittedInstanceCount, "instance")} ${analysis.instances.omittedInstanceCount === 1 ? "is" : "are"} counted and not listed here.`,
        "",
      );
    }
  }

  out.push("## Stated numbers", "");
  const numberRows = analysis.scale.readings.map((reading) => [
    reading.displayForm,
    String(reading.value),
    reading.band,
    reading.source,
    reading.unit ?? "",
    String(reading.writtenIndex),
  ]);
  if (numberRows.length === 0) {
    out.push("No stated number stands in the written lines.", "");
  } else {
    out.push(
      ...markdownTable(
        ["Wording", "Value", "Band", "Source", "Unit beside it", "Written line"],
        numberRows,
      ),
      "",
    );
    if (analysis.scale.omittedReadingCount > 0) {
      out.push(
        `${analysis.scale.omittedReadingCount} further stated ${plural(analysis.scale.omittedReadingCount, "number")} ${analysis.scale.omittedReadingCount === 1 ? "is" : "are"} counted and not listed here.`,
        "",
      );
    }
  }

  if (analysis.declared.declaredCount > 0) {
    out.push("## Declared instances", "");
    out.push(
      ...markdownTable(
        ["Name", "Standing", "Wording", "Written lines", "Plainer wording"],
        analysis.declared.readings.map((reading) => [
          reading.name,
          reading.status,
          reading.formTexts.join(", "),
          reading.writtenIndices.join(", "),
          reading.plainStatus,
        ]),
      ),
      "",
    );
  }

  out.push("## Named shapes", "");
  if (analysis.shapes.matches.length === 0) {
    out.push("No named shape matches its stated rule in this piece.", "");
  } else {
    out.push(
      ...markdownTable(
        ["Shape", "Signals", "Written lines", "Reasons"],
        analysis.shapes.matches.map((match) => [
          match.shapeId,
          match.signalIds.join(", "),
          match.writtenIndices.join(", "),
          match.reasons.join(" "),
        ]),
      ),
      "",
    );
  }

  if (analysis.notes.length > 0) {
    out.push("## Notes", "");
    for (const note of analysis.notes) out.push(`- ${note}`);
    out.push("");
  }

  out.push("## Assumptions", "");
  for (const assumption of analysis.assumptions) {
    out.push(`- ${assumption}`);
  }
  out.push("");
  return out.join("\n");
}
