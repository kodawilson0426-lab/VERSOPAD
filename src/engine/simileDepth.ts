// Simile depth analyzer (wave 29, lane 2; comparison wording —
// similes and analogies read only where the page leaves
// observable wording: "like" and "as" constructions, analogy
// phrases, the tenor and vehicle wording standing either side
// of the marker, the ground the comparison names, and the
// framing that tells a reader how firmly to take the likeness.
// Descriptive readings in the engine's §4.0 spirit).
//
// Neighbouring modules already read nearby ground, and this
// one is careful not to re-read it:
//   - engine/metaphorDepth.ts reads image systems and the
//     tenor/vehicle pairing inside its wider figurative
//     frames, copular metaphor included. Here the comparison
//     marker itself is the subject: which "like" and "as"
//     wordings carry a comparison at all, which stand in
//     literal uses fenced off from the simile reading, and
//     what wording stands either side of the marker. A
//     copular "grief is a stone" with no comparison marker
//     is metaphorDepth's ground and is not read here.
//   - engine/personificationDepth.ts reads human traits lent
//     to nonhuman things, its "as if" hedge included. Here
//     "as if" is read as a hypothetical comparison shape —
//     a clause set beside the tenor as a likeness — never
//     as a trait lent to a thing.
//   - engine/imageryDepth.ts reads image fields. A stone, a
//     bell, or a river here is vehicle wording only: which
//     field the words after the marker draw on, and whether
//     the tenor wording draws on the same field or another.
//   - engine/hyperboleDepth.ts reads scale wording. A
//     comparative here ("braver than a lion") is read as
//     comparison wording with its vehicle named, never as
//     a measure of exaggeration.
//   - engine/voiceDepth.ts reads who is speaking. Here voice
//     and section are carriers only: which voice compares,
//     in which construction, and whether kinds are ever
//     given to the same voice.
// This module asks the comparison questions those leave open,
// over lines that may carry a voice label, a section, and a
// stanza position:
//   - signal inventory: which catalogued signals the page
//     carries — like-constructions, as-constructions,
//     analogy phrases, and framing — how each is worded,
//     negated, quoted, or emphasised, and where each first
//     and last stands, with the writer's own signals added
//     and any signal removable; beside it, the literal uses
//     of "like" and "as" fenced off from the comparison
//     reading, each named by its fence;
//   - candidate instances: every written line carrying a
//     comparison construction, read for the kinds present,
//     its shape, punctuation cues, quotation, negation,
//     emphasis, and the plain reading beside the likeness;
//   - tenor and vehicle as wording: the words standing
//     before the marker (the tenor side) and after it (the
//     vehicle side) inside a stated span window, their head
//     words and catalogued fields, the ground the wording
//     names where it names one, and how tenor–vehicle pairs
//     repeat, return, or change across the piece;
//   - framing and voice: framing wording that hedges the
//     likeness ("almost like", "sort of"), firms it
//     ("exactly like", "literally"), sets it as a scene to
//     picture ("imagine", "as if"), or negates it ("nothing
//     like"), what it stands near inside the stated window,
//     and which voices and sections carry which kinds;
//   - declared instances: comparisons the writer declares —
//     the wording as written, the plainer wording where
//     they state it, the tenor, the vehicle, and the kind
//     where they state one — read against the page, with
//     candidate instances nobody declared named;
//   - system and shapes: which signal kinds meet inside a
//     line, linked groups and isolated kinds, distribution
//     across thirds and stanzas, returning signals, tenors,
//     and vehicles, kind succession, the most crowded line,
//     and exact operational matches for comparison
//     architectures — a single simile, a like-led piece, an
//     as-led piece, a returning vehicle, a vehicle-field
//     system, mixed constructions, a hypothetical analogy,
//     a proportional analogy, a negative simile, a framed
//     comparison, a late simile, a refrain simile, voices
//     split by kind, literal fences only, a declared
//     instance absent, a candidate nobody declared, and a
//     piece with no catalogued signal at all — every match
//     listed, none declared the piece's meaning.
//
// Descriptive, not a grade: there is deliberately no score,
// rank, severity, or error field anywhere in this module. A
// piece that compares in every line, a piece with one late
// simile, a piece whose every "like" is the plain verb of
// preference, and a piece with no signal the catalog knows
// are each described as what they are; all of those shapes
// have long traditions behind them, from epic simile to the
// plain report. Counts say where the comparison wording
// stands and what it sets beside what; they say nothing
// about whether a likeness is intended or lands, which is
// the writer's and the reader's knowledge.
//
// Honesty rules, same as the rest of the engine: a likeness
// lives in a reading, not in spelling, so every instance
// here is a candidate whose evidence names the observable
// shape behind it — the marker wording, the tenor and
// vehicle wording either side of it, the ground where one
// is named, and the cues around them. "Cold as ice" may be
// fresh picture, settled idiom, a weather report's plain
// comparison, or a character's cliché the piece is quoting,
// and each signal kind carries that counter-reading beside
// its reading. The fences are stated rules, not settlements:
// "I like the rain" is read as the preference verb and
// "as I walked home" as a time clause, each named in the
// literal inventory so the writer can see what was set
// aside and why; a line that bends those wordings toward
// likeness anyway stands outside the fence's sight. Tenor
// and vehicle are wording spans read by a stated span rule,
// not parsed clauses: the span stops at clause punctuation
// and at the stated word window, so a long vehicle is named
// at its opening words and its head word is the last
// catalogued noun in that span, or the last content word
// where the catalog knows none. Conventional wording ("busy
// as a bee", "like a stone") is counted as the wording it
// is and named conventional in its counter-reading, never
// settled as fresh invention or dead idiom. Negated wording
// ("nothing like her mother") is counted and named, but a
// line whose comparisons all stand negated is never read as
// likening in the negated direction. The catalogs are
// authored starting vocabularies, not censuses of vehicles
// or grounds: a trade's own comparison stays invisible
// until the writer adds its signal. Form matching gathers
// inflections by shared candidate bases, with guards so a
// stem does not gather its derived kin ("like" does not
// gather "likely", "as" gathers nothing but itself); where
// signals overlap, the longer wording stands ("sort of
// like" over "like") and the shorter is not counted twice.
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

export const SIMILE_DEPTH_VERSION = "simile-depth-1";

/** Written lines read in one piece; more are counted and named. */
export const MAX_SIMILE_LINES = 20_000;
/** Word tokens read in one piece; more are counted and named. */
export const MAX_SIMILE_WORDS = 200_000;
/** Present signals listed; the present count stays exact. */
export const MAX_SIMILE_SIGNALS_LISTED = 24;
/** Instances listed per reading; the instance count stays exact. */
export const MAX_SIMILE_INSTANCES_LISTED = 24;
/** Occurrences listed per signal; the count stays exact. */
export const MAX_SIMILE_OCCURRENCES_LISTED = 24;
/** Constructions listed; the construction count stays exact. */
export const MAX_SIMILE_CONSTRUCTIONS_LISTED = 24;
/** Literal uses listed; the literal count stays exact. */
export const MAX_SIMILE_LITERAL_USES_LISTED = 24;
/** Co-occurring kind rows listed; the row count stays exact. */
export const MAX_SIMILE_MEETINGS_LISTED = 24;
/** Voice/section/head-word rows listed; counts stay exact. */
export const MAX_SIMILE_GROUPS_LISTED = 128;
/** Writer-added signals read; more are counted and named. */
export const MAX_ADDITIONAL_SIMILE_SIGNALS = 64;
/** Declared instances read; more are counted and named. */
export const MAX_DECLARED_SIMILE_INSTANCES = 64;
/** Forms read per declared or writer-added wording list. */
export const MAX_SIMILE_FORMS_PER_LIST = 24;
/**
 * Default neighbouring written lines across which framing
 * wording still reads as standing beside a comparison.
 */
export const DEFAULT_SIMILE_LINE_WINDOW = 1;
/**
 * Default word window read either side of a marker for the
 * tenor and vehicle wording spans.
 */
export const DEFAULT_SIMILE_SPAN_WINDOW_WORDS = 7;

/* ------------------------------------------------------------------ */
/* Feature catalog                                                     */
/* ------------------------------------------------------------------ */

export type SimileDepthFeatureId =
  | "signal-inventory"
  | "candidate-instances"
  | "tenor-and-vehicle"
  | "framing-and-voice"
  | "declared-instances"
  | "system-and-shapes";

export interface SimileDepthFeature {
  id: SimileDepthFeatureId;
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
  version: SIMILE_DEPTH_VERSION,
  note: "Original authored descriptions of standard comparison shapes; no verse, examples, or wording copied from any poem or text.",
};

function feature(
  partial: Omit<SimileDepthFeature, "provenance">,
): SimileDepthFeature {
  return { ...partial, provenance: FEATURE_PROVENANCE };
}

export const SIMILE_DEPTH_FEATURES: readonly SimileDepthFeature[] = [
  feature({
    id: "signal-inventory",
    name: "Signal inventory",
    tradition:
      "simile and analogy in lyric, epic, song, story, and plain speech: one thing set beside another with the likeness stated in the wording",
    definition:
      "The catalogued signals a piece carries — like-constructions, as-constructions, analogy phrases, and framing — how each is worded, how often it stands negated, quoted, or emphasised, and where it first and last stands; beside them, the literal uses of \"like\" and \"as\" fenced off from the comparison reading, each named by its fence.",
    detection:
      "Comparison constructions are read by stated shape rules over the marker wording: \"like\" after a sense verb or a thing named, \"as … as\" around a ground, \"as if\" opening a hypothetical clause, analogy phrases such as \"resembles\" and \"similar to\". Literal uses are fenced by stated rules first — the preference verb (\"I like tea\"), the time clause (\"as I walked\"), the role phrase (\"worked as a teacher\"), exemplification (\"such as\"), identity (\"the same as\"), quantity (\"as much as\") — and named in the literal inventory rather than counted as comparisons. Where signals overlap, the longer wording stands.",
    limits:
      "The fences are rules over wording, not settlements of meaning: a preference verb bent toward likeness, or a time clause carrying a picture, stands outside their sight, and the literal inventory names what was set aside so the writer can weigh it. The catalog is a starting vocabulary, not a census of comparison phrases: a private family wording for likeness stays invisible until the writer adds it.",
    example: "her voice like a bell, cold as river water, I like the rain",
  }),
  feature({
    id: "candidate-instances",
    name: "Candidate instances",
    tradition:
      "the stated likeness itself, in epic simile, song hook, proverb, and the plain comparison that happens to carry a picture",
    definition:
      "Every written line carrying at least one comparison construction, read for the kinds present, whether the line likens with \"like\", with \"as\", by analogy phrase, hypothetically, proportionally, comparatively, or negatively, with its punctuation cues and the tenor and vehicle wording standing in it.",
    detection:
      "A line becomes a candidate instance when a construction stands in it after the literal fences have had their say. Its shape follows stated rules over the kinds and stances of its unnegated constructions. The evidence names the marker wordings found; the counter-reading names the plain account that stands beside them. A line whose comparisons all stand negated is named as negated wording, not read as likening.",
    limits:
      "Standing in a line is observable; meaning the likeness, or only reaching for the nearest phrase, is the writer's reading. The quoted simile may be a character's habit the piece disagrees with, and the absent one may be tact or precision. A likeness carried by scene and structure with no marker wording is not seen here.",
    example: "grief like a stone in the pocket, nothing like the summer before",
  }),
  feature({
    id: "tenor-and-vehicle",
    name: "Tenor and vehicle as wording",
    tradition:
      "twentieth-century figurative theory's tenor/vehicle vocabulary, over the older rhetorical account of simile and analogy",
    definition:
      "The wording either side of the marker: the tenor side, the thing being talked about, and the vehicle side, the thing it is set beside — their head words, their catalogued fields, the ground the wording names where it names one, and how pairs repeat, return, or change across the piece.",
    detection:
      "Tenor wording is read backwards from the marker and vehicle wording forwards from it, each stopping at clause punctuation, at a conjunction, or at the stated span window. The head word is the last catalogued field noun in the tenor span and the first in the vehicle span, or the nearest content word where the catalog knows none; fields come from an authored vehicle vocabulary. The ground is the quality named between \"as … as\", before an adjective-\"as\", in a comparative, or in the sense verb before \"like\".",
    limits:
      "A span rule is not a clause parse: a long vehicle is named at its opening words, a tenor carried from an earlier line reads as the wording on this one, and a head word chosen by catalog may not be the word the writer would point to. The fields describe the vocabulary on the page, not a verdict on any single likeness.",
    example: "hope like a small flame; the road, as patient as stone",
  }),
  feature({
    id: "framing-and-voice",
    name: "Framing and voice",
    tradition:
      "the teller's hand on the likeness: framing that hedges it, firms it, sets it as a scene to picture, or negates it, and the voices a piece gives its comparisons to",
    definition:
      "Framing wording that hedges the likeness (\"almost like\", \"sort of\"), firms it (\"exactly like\", \"literally\"), sets it hypothetically (\"imagine\", \"as if\", \"think of … as\"), or negates it (\"nothing like\"), what it stands near inside the stated window, and which voices and sections carry which kinds.",
    detection:
      "Stance rides on the construction wording itself where the marker carries it (\"almost like\" hedges, \"exactly like\" firms) and on standalone framing signals matched by phrase. Voice and section follow the labels the writer supplied; unlabelled lines stay unlabelled. A framing occurrence reads as standing beside a comparison when a construction stands within the stated line window.",
    limits:
      "Framing is a claim about how to take the wording, not a settlement of it: \"almost like\" can carry the strongest likeness in a piece, and \"exactly like\" can be a character's overstatement the piece disagrees with. Proximity is not aim: the framing may belong to another clause entirely.",
    example: "almost like home, exactly like her mother, imagine a door",
  }),
  feature({
    id: "declared-instances",
    name: "Declared instances",
    tradition:
      "the writer's stated design read against the draft, as declared readings elsewhere in the engine keep intention and page visibly separate",
    definition:
      "Comparisons the writer declares — the wording as written, the plainer wording where they state it, the tenor, the vehicle, and the kind where they state one — read against the page: where the declared wording stands, what signals stand near it, whether the tenor and vehicle wording appear at all, which declarations are absent at their stated wording, and which candidate instances nobody declared.",
    detection:
      "Declared wordings are matched by form family across the written lines. A declaration reads as present or absent at its stated wording; the plainer wording reads as present, absent, or not stated; the tenor and vehicle read as nearby, elsewhere, absent, or not stated. A candidate instance counts as undeclared when none of its lines meets a declared wording and no construction in it carries both the declared tenor and vehicle wording.",
    limits:
      "A declaration is read at the wording stated: a likeness the writer carries in other words, or in scene and structure alone, reads as absent here, and that absence describes the wording, not the intention. The plainer side of a comparison often never reaches the page at all, so an absent plainer wording is an ordinary shape, named plainly.",
    example: "declared: \"grief like a stone\", plainer \"grief was heavy\"",
  }),
  feature({
    id: "system-and-shapes",
    name: "System and shapes",
    tradition:
      "structural reading of a piece as a field of comparisons: which kinds meet, which vehicles return, which fields the vehicles keep drawing on, and the named architectures comparison can take across a whole draft",
    definition:
      "How the signal kinds present relate to each other — meetings inside a line, linked groups, isolated kinds — how instances distribute across thirds, stanzas, voices, and sections, which signals, tenors, and vehicles return, how kinds succeed each other, and exact matches for named comparison shapes, from a single simile to a piece whose every \"like\" and \"as\" stands in a literal use.",
    detection:
      "Two kinds meet when their constructions share a written line; groups are the connected sets of meeting kinds. Thirds follow written-line position. Each named shape states its operational rule in its definition, and every match lists the signals, vehicles, and lines that satisfy it.",
    limits:
      "Sharing a line is not the same as interacting: a like-simile and an as-simile can stand in one line as plain sequence. Shape matches are exact readings of stated rules, offered as architectures to recognise or refuse; a piece can match several shapes, or none, without either saying how it should be built.",
    example: "one bell opening, the same bell silent closing",
  }),
];

export const SIMILE_DEPTH_FEATURE_IDS: readonly SimileDepthFeatureId[] =
  SIMILE_DEPTH_FEATURES.map((f) => f.id);

export function getSimileDepthFeature(
  id: string,
): SimileDepthFeature | null {
  return SIMILE_DEPTH_FEATURES.find((f) => f.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Signal catalog                                                      */
/* ------------------------------------------------------------------ */

/** How comparison wording asks a likeness to be taken. */
export type SimileStance =
  | "hedge"
  | "intensifying"
  | "hypothetical"
  | "negating"
  | "none";

export const SIMILE_STANCES: readonly SimileStance[] = [
  "hedge",
  "intensifying",
  "hypothetical",
  "negating",
  "none",
];

export type SimileSignalKind =
  | "like-construction"
  | "as-construction"
  | "analogy"
  | "framing";

export interface SimileKind {
  id: SimileSignalKind;
  name: string;
  description: string;
  /** The plain reading that stands against a likeness here. */
  counterReading: string;
  provenance: Provenance;
}

export const SIMILE_CATALOG_PROVENANCE: Provenance = {
  ...ORIGINAL_PROVENANCE,
  version: SIMILE_DEPTH_VERSION,
  note: "Original authored starting vocabularies of comparison signals, vehicle fields, and grounds; writer-extensible lists, not dictionaries of figurative usage.",
};

function kind(
  id: SimileSignalKind,
  name: string,
  description: string,
  counterReading: string,
): SimileKind {
  return {
    id,
    name,
    description,
    counterReading,
    provenance: SIMILE_CATALOG_PROVENANCE,
  };
}

export const SIMILE_KINDS: readonly SimileKind[] = [
  kind(
    "like-construction",
    "Like-construction",
    "A likeness stated with \"like\": her voice like a bell, it sounds like rain, nothing like the year before.",
    "The wording may be a settled idiom, a plain resemblance report, or a character's habitual phrase; the preference verb and other literal uses are fenced off and named separately, but a fenced shape bent toward likeness stands outside the fence's sight.",
  ),
  kind(
    "as-construction",
    "As-construction",
    "A likeness stated with \"as\": cold as river water, as patient as stone, as if the house were listening.",
    "The wording may be conventional (\"busy as a bee\"), a plain measurement against a known standard, or a clause of time or role that the fences read as literal and name separately.",
  ),
  kind(
    "analogy",
    "Analogy",
    "A likeness stated by an analogy phrase or a proportional frame: it resembles a bell, similar to winter, a key is to a lock as a word is to a silence.",
    "The phrase may do plain classificatory work — a report that two things resemble each other in a stated respect, with no picture carried across.",
  ),
  kind(
    "framing",
    "Framing",
    "Wording that tells a reader how firmly to take a likeness: almost, sort of, exactly, literally, imagine, so to speak.",
    "The framing may be plain emphasis, habit, or a discourse marker with no comparison attached to it at all.",
  ),
];

export const SIMILE_KIND_IDS: readonly SimileSignalKind[] = SIMILE_KINDS.map(
  (entry) => entry.id,
);

export function getSimileKind(id: string): SimileKind | null {
  return SIMILE_KINDS.find((entry) => entry.id === id) ?? null;
}

export type SimileSignalOrigin = "catalog" | "writer-added";

export interface SimileSignal {
  id: string;
  /** Display name, usually the first wording. */
  name: string;
  kind: SimileSignalKind;
  /** Stance the wording carries; "none" where it carries none. */
  stance: SimileStance;
  origin: SimileSignalOrigin;
  /** Wordings that carry this signal; inflections gather. */
  forms: readonly string[];
  /** The likeness this signal can carry, in plain language. */
  reading: string;
  /** The plain reading that stands against a likeness. */
  counterReading: string;
  provenance: Provenance;
}

type SignalRow = readonly [
  id: string,
  kind: SimileSignalKind,
  forms: readonly string[],
  reading: string,
  stance?: SimileStance,
];

const SIGNAL_ROWS: readonly SignalRow[] = [
  // Like-constructions: the likeness stated with "like".
  ["like", "like-construction", ["like"], "The plain stated likeness; one thing is set beside another and the resemblance is claimed in the open."],
  ["sense-verb-like", "like-construction", ["looks like", "look like", "sounds like", "sound like", "feels like", "feel like", "smells like", "smell like", "tastes like", "taste like", "seems like", "seem like"], "A likeness routed through a sense; the ground is the sense named, and the vehicle is what the thing looks, sounds, or feels beside."],
  ["just-like", "like-construction", ["just like"], "A likeness firmed by \"just\"; the resemblance is stated as close to exact.", "intensifying"],
  ["exactly-like", "like-construction", ["exactly like"], "A likeness firmed to exactness in the wording, whatever the reader makes of the claim.", "intensifying"],
  ["almost-like", "like-construction", ["almost like"], "A likeness hedged at the edge; the thing nearly stands beside the vehicle, and the nearly is part of the claim.", "hedge"],
  ["sort-of-like", "like-construction", ["sort of like", "kind of like"], "A likeness hedged in the vernacular; the comparison is offered and qualified in the same breath.", "hedge"],
  ["more-like", "like-construction", ["more like"], "A likeness weighed against another; the thing stands nearer this vehicle than the one before it.", "hedge"],
  ["less-like", "like-construction", ["less like"], "A likeness weighed and found lighter; the thing stands farther from this vehicle than from another.", "hedge"],
  ["nothing-like", "like-construction", ["nothing like"], "A likeness negated outright; the vehicle is named so the distance from it can be stated.", "negating"],
  ["not-like", "like-construction", ["not like", "never like"], "A likeness denied in the wording; the comparison is raised in order to be refused.", "negating"],
  ["unlike", "like-construction", ["unlike"], "A difference stated against a named vehicle; the unlike thing is measured by what it is not.", "negating"],
  // As-constructions: the likeness stated with "as".
  ["as-as", "as-construction", ["as"], "The framed likeness with its ground named between the two \"as\" words: as cold as river water, the quality stated before the vehicle arrives."],
  ["adjective-as", "as-construction", ["as"], "The elliptical likeness: a quality named, then \"as\" and the vehicle, the first \"as\" left to the reader — cold as ice."],
  ["as-if", "as-construction", ["as if"], "A hypothetical likeness; a whole clause is set beside the tenor as the scene it resembles.", "hypothetical"],
  ["as-though", "as-construction", ["as though"], "A hypothetical likeness in the formal register; the clause that follows is the scene the tenor is read against.", "hypothetical"],
  ["as-vehicle", "as-construction", ["as"], "A likeness stated by setting the vehicle after \"as\" with no ground named: grief as a stone in the pocket, the tenor held in the vehicle's shape."],
  ["just-as", "as-construction", ["just as"], "A likeness of manner or moment; the thing happens just as the vehicle clause happens, the two set in parallel.", "intensifying"],
  // Analogy: likeness by phrase, proportion, or comparison.
  ["resembles", "analogy", ["resembles", "resemble", "resembling", "resembled"], "Resemblance stated as a verb; the tenor does the resembling and the vehicle receives it."],
  ["similar-to", "analogy", ["similar to", "similarly"], "Similarity stated in the plain adjective; the likeness is claimed without a picture necessarily following."],
  ["akin-to", "analogy", ["akin to"], "Kinship of kind stated between tenor and vehicle; the two are placed in one family."],
  ["reminiscent-of", "analogy", ["reminiscent of"], "A likeness routed through memory; the vehicle is what the tenor calls back to mind."],
  ["compared-to", "analogy", ["compared to", "compared with", "in comparison to", "by comparison"], "The comparison named as an act; the wording announces the weighing before it performs it."],
  ["in-the-manner-of", "analogy", ["in the manner of", "in the fashion of"], "A likeness of manner; the tenor moves or is made in the vehicle's way of moving or being made."],
  ["the-way", "analogy", ["the way"], "A likeness of manner carried by a clause: the way you left, the way rain finds the roof."],
  ["proportional", "analogy", ["is to"], "The proportional analogy: one pair set beside another pair, key to lock as word to silence, the relation itself compared."],
  ["comparative-than", "analogy", ["than"], "A comparative likeness weighed against a vehicle: braver than a lion, the quality stated and the standard pictured."],
  ["think-of-as", "analogy", ["think of"], "A likeness proposed as a way of thinking; the reader is asked to hold the tenor as the vehicle for a while.", "hypothetical"],
  // Framing: how firmly to take a likeness.
  ["imagine", "framing", ["imagine", "picture", "envision"], "Sets a scene to picture before the likeness arrives; the comparison is staged as an act of mind.", "hypothetical"],
  ["so-to-speak", "framing", ["so to speak", "as it were", "if you will"], "Hedges the wording itself; the speaker marks the phrase as a manner of speaking, not a plain claim.", "hedge"],
  ["figuratively", "framing", ["figuratively", "metaphorically"], "Names the likeness as figurative in so many words; the frame is stated rather than left to the reader.", "hedge"],
  ["literally", "framing", ["literally"], "Firms the wording toward the literal; beside a comparison it insists the likeness be taken at full strength.", "intensifying"],
  ["almost", "framing", ["almost", "nearly"], "Hedges whatever stands beside it; near a comparison it keeps the likeness at one remove.", "hedge"],
  ["sort-of", "framing", ["sort of", "kind of"], "The vernacular hedge; near a comparison it qualifies the likeness as it offers it.", "hedge"],
];

export const SIMILE_SIGNALS: readonly SimileSignal[] = SIGNAL_ROWS.map(
  ([id, kindId, forms, reading, stance]) => ({
    id,
    name: forms[0] ?? id,
    kind: kindId,
    stance: stance ?? "none",
    origin: "catalog" as const,
    forms,
    reading,
    counterReading:
      getSimileKind(kindId)?.counterReading ??
      "The wording may stand exactly as written, with no likeness claimed.",
    provenance: SIMILE_CATALOG_PROVENANCE,
  }),
);

export const SIMILE_SIGNAL_IDS: readonly string[] = SIMILE_SIGNALS.map(
  (signal) => signal.id,
);

export function getSimileSignal(id: string): SimileSignal | null {
  return SIMILE_SIGNALS.find((signal) => signal.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Vehicle field catalog                                               */
/* ------------------------------------------------------------------ */

export type SimileVehicleField =
  | "animal"
  | "nature"
  | "weather"
  | "body"
  | "object"
  | "machine"
  | "dwelling"
  | "food"
  | "place"
  | "abstraction";

export interface SimileVehicleWord {
  id: string;
  field: SimileVehicleField;
  forms: readonly string[];
  /** The plain reading that stands against a likeness here. */
  counterReading: string;
  provenance: Provenance;
}

const FIELD_COUNTER: Record<SimileVehicleField, string> = {
  animal:
    "The animal word may stand in plain report, a name, or a settled idiom with no likeness carried across.",
  nature:
    "The nature word may stand in plain description or a place name with no likeness carried across.",
  weather:
    "The weather word may stand in plain report or forecast wording with no likeness carried across.",
  body:
    "The body word may stand in plain description of a person present, with no likeness carried across.",
  object:
    "The object word may stand in plain use, a brand or model name, with no likeness carried across.",
  machine:
    "The machine word may stand in plain description of the thing itself, with no likeness carried across.",
  dwelling:
    "The dwelling word may stand for its people by ordinary metonymy, with no likeness carried across.",
  food:
    "The food word may stand in plain description of a meal present, with no likeness carried across.",
  place:
    "The place word may stand in plain itinerary or address wording, with no likeness carried across.",
  abstraction:
    "The abstract word may stand in plain argument or settled idiom, with no likeness carried across.",
};

const VEHICLE_ROWS: readonly (readonly [
  SimileVehicleField,
  readonly string[],
])[] = [
  ["animal", ["lion", "wolf", "fox", "bear", "horse", "dog", "cat", "bird", "bee", "snake", "fish", "mouse", "lamb", "tiger", "deer", "owl", "crow", "butterfly", "spider", "ant", "whale", "shark", "eagle", "rabbit", "turtle", "frog", "monkey", "elephant"]],
  ["nature", ["stone", "rock", "river", "sea", "ocean", "lake", "mountain", "tree", "leaf", "flower", "root", "branch", "forest", "field", "garden", "seed", "wave", "tide", "shore", "island", "valley", "cliff", "cave", "stream", "pond", "ice", "flame", "fire", "smoke", "ash", "dust", "sand", "earth", "grass", "thorn", "vine", "water"]],
  ["weather", ["rain", "storm", "wind", "snow", "thunder", "lightning", "cloud", "fog", "mist", "frost", "hail", "breeze", "gale", "shower", "flood", "drought", "sky"]],
  ["body", ["heart", "hand", "eye", "face", "mouth", "bone", "blood", "skin", "hair", "voice", "breath", "shoulder", "arm", "finger", "foot", "head", "neck", "chest", "wound", "scar", "tear", "smile"]],
  ["object", ["bell", "key", "lock", "chain", "knife", "mirror", "candle", "lamp", "book", "letter", "cup", "bottle", "coat", "hat", "shoe", "bed", "cradle", "coffin", "anchor", "sail", "wheel", "rope", "thread", "needle", "glass", "iron", "steel", "gold", "silver", "paper"]],
  ["machine", ["train", "engine", "machine", "clock", "phone", "car", "ship", "boat", "gear", "motor", "wire", "circuit", "screen", "camera", "radio", "drum", "violin", "guitar", "piano"]],
  ["dwelling", ["house", "home", "room", "door", "window", "wall", "roof", "floor", "kitchen", "bedroom", "hallway", "staircase", "tower", "castle", "prison", "church", "school", "hospital", "bridge", "gate", "chimney", "porch", "attic", "cellar"]],
  ["food", ["bread", "honey", "milk", "wine", "salt", "sugar", "apple", "lemon", "butter", "cheese", "soup", "cake", "fruit", "wheat", "rice", "tea", "coffee"]],
  ["place", ["city", "town", "village", "road", "street", "harbour", "harbor", "station", "market", "desert", "border", "country", "world", "map"]],
  ["abstraction", ["grief", "hope", "love", "death", "memory", "silence", "darkness", "light", "shadow", "dream", "sleep", "hunger", "pain", "music", "song", "word", "name", "secret", "promise", "debt", "time", "fate", "fortune", "truth", "lie", "fear", "anger", "joy", "sorrow", "summer", "winter", "spring", "autumn", "morning", "evening", "night", "day", "season", "year"]],
];

export const SIMILE_VEHICLE_WORDS: readonly SimileVehicleWord[] =
  VEHICLE_ROWS.flatMap(([field, forms]) =>
    forms.map((form) => ({
      id: form,
      field,
      forms: [form],
      counterReading: FIELD_COUNTER[field],
      provenance: SIMILE_CATALOG_PROVENANCE,
    })),
  );

export const SIMILE_VEHICLE_FIELDS: readonly SimileVehicleField[] =
  VEHICLE_ROWS.map(([field]) => field);

export function getSimileVehicleWord(
  id: string,
): SimileVehicleWord | null {
  return SIMILE_VEHICLE_WORDS.find((word) => word.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Ground catalog                                                      */
/* ------------------------------------------------------------------ */

export type SimileGroundFamily =
  | "sensory"
  | "motion"
  | "temperament"
  | "size-and-shape"
  | "brightness";

export interface SimileGround {
  id: string;
  family: SimileGroundFamily;
  forms: readonly string[];
  reading: string;
  counterReading: string;
  provenance: Provenance;
}

const GROUND_FAMILY_READING: Record<
  SimileGroundFamily,
  { reading: string; counterReading: string }
> = {
  sensory: {
    reading: "A ground the senses can check: the likeness is claimed in temperature, taste, texture, or sound.",
    counterReading: "The quality word may be plain description of the tenor itself, with the vehicle only a standard of measure.",
  },
  motion: {
    reading: "A ground of motion or pace: the likeness is claimed in how the thing moves or holds still.",
    counterReading: "The quality word may be plain description of pace, with the vehicle only a familiar benchmark.",
  },
  temperament: {
    reading: "A ground of temperament: the likeness is claimed in bearing or disposition, lent to tenor and vehicle alike.",
    counterReading: "The quality word may be a settled term of character description, with no picture carried across.",
  },
  "size-and-shape": {
    reading: "A ground of size, weight, or shape: the likeness is claimed in measure and outline.",
    counterReading: "The quality word may be plain measurement against a known standard, with no picture carried across.",
  },
  brightness: {
    reading: "A ground of brightness or clarity: the likeness is claimed in light given off or seen through.",
    counterReading: "The quality word may be plain description of light or clarity, with the vehicle only a benchmark.",
  },
};

const GROUND_ROWS: readonly (readonly [
  SimileGroundFamily,
  readonly string[],
])[] = [
  ["sensory", ["cold", "hot", "warm", "cool", "sweet", "sour", "bitter", "salty", "soft", "hard", "rough", "smooth", "sharp", "loud", "quiet", "silent", "still", "dry", "wet", "heavy", "light", "deep", "shallow", "thick", "thin", "empty", "full", "sore", "tender"]],
  ["motion", ["swift", "slow", "quick", "steady", "restless", "patient", "busy", "free", "stuck", "loose", "tight", "straight", "crooked"]],
  ["temperament", ["brave", "gentle", "cruel", "kind", "proud", "humble", "stubborn", "lonely", "jealous", "angry", "calm", "wild", "tame", "fierce", "meek", "bold", "shy", "loyal", "false", "true", "honest", "good", "bad", "hungry", "tired", "awake", "asleep", "alive", "dead"]],
  ["size-and-shape", ["big", "small", "tall", "short", "long", "wide", "narrow", "round", "flat", "high", "low", "great", "little", "vast", "tiny", "huge"]],
  ["brightness", ["bright", "dark", "clear", "pale", "golden", "silver", "white", "black", "red", "blue", "green", "grey", "gray", "dim", "glad", "gloomy"]],
];

export const SIMILE_GROUNDS: readonly SimileGround[] = GROUND_ROWS.flatMap(
  ([family, forms]) =>
    forms.map((form) => ({
      id: form,
      family,
      forms: [form],
      reading: GROUND_FAMILY_READING[family].reading,
      counterReading: GROUND_FAMILY_READING[family].counterReading,
      provenance: SIMILE_CATALOG_PROVENANCE,
    })),
);

export const SIMILE_GROUND_FAMILIES: readonly SimileGroundFamily[] =
  GROUND_ROWS.map(([family]) => family);

export function getSimileGround(id: string): SimileGround | null {
  return SIMILE_GROUNDS.find((ground) => ground.id === id) ?? null;
}

/** Verbs that can stand as the ground before a "like" marker. */
export const SIMILE_GROUND_VERBS: readonly string[] = [
  "run", "fly", "fall", "rise", "sing", "cry", "laugh", "dance",
  "shine", "burn", "flow", "drift", "shake", "tremble", "wait",
  "watch", "sleep", "wake", "breathe", "bleed", "grow", "fade",
  "break", "open", "close", "move", "stand", "sit", "walk",
];

/* ------------------------------------------------------------------ */
/* Word helpers                                                        */
/* ------------------------------------------------------------------ */

/** Lowercase a word, straighten apostrophes, strip a possessive. */
export function normalizeSimileWord(word: string): string {
  return normalizeMotifWord(word);
}

/** Normalized words of a text: case and punctuation set aside. */
export function normalizeSimileWords(text: string): string[] {
  return normalizeMotifWords(text);
}

/**
 * Candidate base forms for a word, most literal first. Catalog
 * forms match a token when their candidate bases meet under
 * the guards in the matching code, so "resembled" gathers
 * with "resemble" while "likely" never gathers "like".
 */
const BASE_CACHE = new Map<string, string[]>();

export function simileWordBases(word: string): string[] {
  const normalized = normalizeSimileWord(word);
  const cached = BASE_CACHE.get(normalized);
  if (cached) return [...cached];
  const bases = motifWordBases(normalized);
  BASE_CACHE.set(normalized, bases);
  return [...bases];
}

/** A name as a signal id: normalized words joined with hyphens. */
export function simileIdForName(name: string): string {
  return normalizeSimileWords(name).join("-");
}

const DERIVED_SUFFIXES: readonly string[] = [
  "ly",
  "less",
  "ful",
  "ness",
  "ish",
  "est",
  "er",
  "some",
];

/**
 * Whether two normalized words belong to one form family.
 * Inflections gather by shared candidate bases; a derived
 * kin word built by suffix ("likely" from "like", "likeness"
 * beside it) does not gather with its stem, and the short
 * markers "as" and "like" gather only themselves and their
 * plain inflections.
 */
const MEET_CACHE = new Map<string, boolean>();

export function simileWordsMeet(a: string, b: string): boolean {
  const left = normalizeSimileWord(a);
  const right = normalizeSimileWord(b);
  if (!left || !right) return false;
  if (left === right) return true;
  const cacheKey = left < right ? `${left}|${right}` : `${right}|${left}`;
  const cached = MEET_CACHE.get(cacheKey);
  if (cached !== undefined) return cached;
  const result = simileWordsMeetUncached(left, right);
  MEET_CACHE.set(cacheKey, result);
  return result;
}

function simileWordsMeetUncached(left: string, right: string): boolean {
  for (const suffix of DERIVED_SUFFIXES) {
    if (left === `${right}${suffix}` || right === `${left}${suffix}`) {
      return false;
    }
  }
  if (left === `a${right}` || right === `a${left}`) return false;
  if (left === "as" || right === "as") return false;
  const rightBases = new Set(simileWordBases(right));
  return simileWordBases(left).some((base) => rightBases.has(base));
}

/** The catalog signal a single word carries, if any. */
export function catalogSimileForWord(word: string): SimileSignal | null {
  const normalized = normalizeSimileWord(word);
  if (!normalized) return null;
  for (const signal of SIMILE_SIGNALS) {
    for (const form of signal.forms) {
      const words = normalizeSimileWords(form);
      if (words.length === 1 && simileWordsMeet(normalized, words[0])) {
        return signal;
      }
    }
  }
  return null;
}

function lookupIn<T extends { forms: readonly string[] }>(
  catalog: readonly T[],
  word: string,
): T | null {
  const normalized = normalizeSimileWord(word);
  if (!normalized) return null;
  return (
    catalog.find((entry) =>
      entry.forms.some((form) => simileWordsMeet(normalized, form)),
    ) ?? null
  );
}

/** The catalog vehicle-field word a single word carries, if any. */
export function catalogSimileVehicleForWord(
  word: string,
): SimileVehicleWord | null {
  return lookupIn(SIMILE_VEHICLE_WORDS, word);
}

/** The catalog ground a single word carries, if any. */
export function catalogSimileGroundForWord(
  word: string,
): SimileGround | null {
  return lookupIn(SIMILE_GROUNDS, word);
}

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */

export interface SimileLineInput {
  text: string;
  section?: string;
  voice?: string;
  stanza?: number;
}

export interface AdditionalSimileSignal {
  name: string;
  kind: SimileSignalKind;
  forms: readonly string[];
  reading?: string;
  counterReading?: string;
  stance?: SimileStance;
}

export interface DeclaredSimileInstance {
  name: string;
  forms: readonly string[];
  plainForms?: readonly string[];
  tenor?: string;
  vehicle?: string;
  kind?: SimileSignalKind;
}

export interface SimileDepthObjectInput {
  lines: readonly (string | SimileLineInput)[];
  additionalSignals?: readonly AdditionalSimileSignal[];
  excludedSignals?: readonly string[];
  declaredInstances?: readonly DeclaredSimileInstance[];
  lineWindow?: number;
  spanWindowWords?: number;
}

export type SimileDepthInput =
  | string
  | readonly (string | SimileLineInput)[]
  | SimileDepthObjectInput;

interface ParsedLine {
  text: string;
  writtenIndex: number;
  stanzaIndex: number;
  section: string | null;
  voice: string | null;
  tokens: Token[];
}

interface Token {
  raw: string;
  normalized: string;
  index: number;
  start: number;
  end: number;
}

interface ParsedInput {
  lines: ParsedLine[];
  signals: SimileSignal[];
  customSignalCount: number;
  excludedSignalCount: number;
  declared: DeclaredSimileInstance[];
  lineWindow: number;
  spanWindowWords: number;
  notes: string[];
  omittedLineCount: number;
  omittedWordCount: number;
}

const TOKEN_PATTERN = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;

function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  for (const match of text.matchAll(TOKEN_PATTERN)) {
    const raw = match[0];
    const start = match.index ?? 0;
    tokens.push({
      raw,
      normalized: normalizeSimileWord(raw),
      index: tokens.length,
      start,
      end: start + raw.length,
    });
  }
  return tokens;
}

function cleanLabel(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function parseInput(input: SimileDepthInput): ParsedInput {
  const notes: string[] = [];
  let rawLines: (string | SimileLineInput)[] = [];
  let additional: readonly AdditionalSimileSignal[] = [];
  let excluded: readonly string[] = [];
  let declared: readonly DeclaredSimileInstance[] = [];
  let lineWindow = DEFAULT_SIMILE_LINE_WINDOW;
  let spanWindowWords = DEFAULT_SIMILE_SPAN_WINDOW_WORDS;

  if (typeof input === "string") {
    rawLines = input.split(/\r?\n/);
  } else if (Array.isArray(input)) {
    rawLines = [...input];
  } else if (input && typeof input === "object") {
    const objectInput = input as SimileDepthObjectInput;
    rawLines = Array.isArray(objectInput.lines) ? [...objectInput.lines] : [];
    additional = objectInput.additionalSignals ?? [];
    excluded = objectInput.excludedSignals ?? [];
    declared = objectInput.declaredInstances ?? [];
    if (objectInput.lineWindow !== undefined) {
      if (
        Number.isInteger(objectInput.lineWindow) &&
        objectInput.lineWindow >= 0 &&
        objectInput.lineWindow <= 5
      ) {
        lineWindow = objectInput.lineWindow;
      } else {
        notes.push(
          `The stated line window (${String(objectInput.lineWindow)}) stands outside 0–5 and was set aside; the default window of ${DEFAULT_SIMILE_LINE_WINDOW} neighbouring line(s) was read instead.`,
        );
      }
    }
    if (objectInput.spanWindowWords !== undefined) {
      if (
        Number.isInteger(objectInput.spanWindowWords) &&
        objectInput.spanWindowWords >= 1 &&
        objectInput.spanWindowWords <= 20
      ) {
        spanWindowWords = objectInput.spanWindowWords;
      } else {
        notes.push(
          `The stated span window (${String(objectInput.spanWindowWords)}) stands outside 1–20 words and was set aside; the default window of ${DEFAULT_SIMILE_SPAN_WINDOW_WORDS} words was read instead.`,
        );
      }
    }
  }

  const lines: ParsedLine[] = [];
  let stanzaIndex = 0;
  let wordCount = 0;
  let omittedLineCount = 0;
  let omittedWordCount = 0;
  for (const raw of rawLines) {
    const text = typeof raw === "string" ? raw : (raw?.text ?? "");
    if (!text.trim()) {
      if (lines.length > 0) stanzaIndex += 1;
      continue;
    }
    const tokens = tokenize(text);
    if (lines.length >= MAX_SIMILE_LINES) {
      omittedLineCount += 1;
      omittedWordCount += tokens.length;
      continue;
    }
    if (wordCount + tokens.length > MAX_SIMILE_WORDS) {
      omittedLineCount += 1;
      omittedWordCount += tokens.length;
      continue;
    }
    wordCount += tokens.length;
    const stanza =
      typeof raw === "object" && raw !== null && Number.isInteger(raw.stanza)
        ? Math.max(0, raw.stanza as number)
        : stanzaIndex;
    lines.push({
      text,
      writtenIndex: lines.length,
      stanzaIndex: stanza,
      section:
        typeof raw === "object" && raw !== null
          ? cleanLabel(raw.section)
          : null,
      voice:
        typeof raw === "object" && raw !== null ? cleanLabel(raw.voice) : null,
      tokens,
    });
  }
  if (omittedLineCount > 0) {
    notes.push(
      `${omittedLineCount} written line(s) (${omittedWordCount} word(s)) stand past the reading caps of ${MAX_SIMILE_LINES} lines and ${MAX_SIMILE_WORDS} words and were counted here but not read.`,
    );
  }

  // Writer-added signals, validated against the catalog.
  const signals: SimileSignal[] = [...SIMILE_SIGNALS];
  const knownIds = new Set(signals.map((s) => s.id));
  let customSignalCount = 0;
  const additionalList = Array.isArray(additional) ? additional : [];
  if (additionalList.length > MAX_ADDITIONAL_SIMILE_SIGNALS) {
    notes.push(
      `${additionalList.length - MAX_ADDITIONAL_SIMILE_SIGNALS} writer-added signal(s) stand past the cap of ${MAX_ADDITIONAL_SIMILE_SIGNALS} and were counted here but not read.`,
    );
  }
  for (const entry of additionalList.slice(0, MAX_ADDITIONAL_SIMILE_SIGNALS)) {
    const name = cleanLabel(entry?.name);
    if (!name) {
      notes.push("A writer-added signal with no name was set aside.");
      continue;
    }
    const id = simileIdForName(name);
    if (!id || knownIds.has(id)) {
      notes.push(
        `The writer-added signal "${name}" is already in the catalog at that name and was set aside; the catalog wording stands.`,
      );
      continue;
    }
    const kindEntry = getSimileKind(entry.kind);
    if (!kindEntry) {
      notes.push(
        `The writer-added signal "${name}" names a kind this reading does not know ("${String(entry.kind)}") and was set aside.`,
      );
      continue;
    }
    const forms: string[] = (Array.isArray(entry.forms) ? entry.forms : [])
      .map((form: string) => (typeof form === "string" ? form.trim() : ""))
      .filter((form: string) => normalizeSimileWords(form).length > 0)
      .slice(0, MAX_SIMILE_FORMS_PER_LIST);
    if (forms.length === 0) {
      notes.push(
        `The writer-added signal "${name}" carries no readable wording and was set aside.`,
      );
      continue;
    }
    const stance: SimileStance =
      entry.stance && SIMILE_STANCES.includes(entry.stance)
        ? entry.stance
        : "none";
    signals.push({
      id,
      name,
      kind: kindEntry.id,
      stance,
      origin: "writer-added",
      forms,
      reading:
        cleanLabel(entry.reading) ??
        `A writer-added ${kindEntry.name.toLowerCase()} signal, read at the wording stated.`,
      counterReading:
        cleanLabel(entry.counterReading) ?? kindEntry.counterReading,
      provenance: SIMILE_CATALOG_PROVENANCE,
    });
    knownIds.add(id);
    customSignalCount += 1;
  }

  const excludedIds = new Set(
    (Array.isArray(excluded) ? excluded : [])
      .map((entry) =>
        typeof entry === "string" ? simileIdForName(entry) : "",
      )
      .filter(Boolean),
  );
  const keptSignals = signals.filter((signal) => !excludedIds.has(signal.id));
  const excludedSignalCount = signals.length - keptSignals.length;
  if (excludedSignalCount > 0) {
    notes.push(
      `${excludedSignalCount} signal(s) were left out of this reading at the writer's stated exclusion; their wording stands on the page uncounted here.`,
    );
  }

  const declaredList = Array.isArray(declared) ? declared : [];
  if (declaredList.length > MAX_DECLARED_SIMILE_INSTANCES) {
    notes.push(
      `${declaredList.length - MAX_DECLARED_SIMILE_INSTANCES} declared instance(s) stand past the cap of ${MAX_DECLARED_SIMILE_INSTANCES} and were counted here but not read.`,
    );
  }

  return {
    lines,
    signals: keptSignals,
    customSignalCount,
    excludedSignalCount,
    declared: declaredList.slice(0, MAX_DECLARED_SIMILE_INSTANCES),
    lineWindow,
    spanWindowWords,
    notes,
    omittedLineCount,
    omittedWordCount,
  };
}

/* ------------------------------------------------------------------ */
/* Matching core                                                       */
/* ------------------------------------------------------------------ */

const NEGATION_WORDS: ReadonlySet<string> = new Set([
  "not", "no", "never", "nothing", "cannot", "can't", "couldn't",
  "didn't", "doesn't", "don't", "won't", "wouldn't", "isn't",
  "aren't", "wasn't", "weren't", "n't",
]);

function negatedBefore(line: ParsedLine, tokenIndex: number, span = 3): boolean {
  for (let i = Math.max(0, tokenIndex - span); i < tokenIndex; i += 1) {
    const word = line.tokens[i]?.normalized ?? "";
    if (NEGATION_WORDS.has(word) || word.endsWith("n't")) return true;
  }
  return false;
}

function quotedAt(line: ParsedLine, start: number, end: number): boolean {
  const before = line.text.slice(0, start);
  const after = line.text.slice(end);
  const openQuotes = (before.match(/["“]/g) ?? []).length;
  const closeQuotes = (before.match(/”/g) ?? []).length;
  if (openQuotes > closeQuotes && /["”]/.test(after)) return true;
  return openQuotes % 2 === 1 && before.includes('"') && after.includes('"');
}

function emphasisedAt(line: ParsedLine, start: number, end: number): boolean {
  const before = line.text.slice(Math.max(0, start - 2), start);
  const after = line.text.slice(end, end + 2);
  return (
    (before.endsWith("*") && after.startsWith("*")) ||
    (before.endsWith("_") && after.startsWith("_")) ||
    (before.endsWith("**") && after.startsWith("**"))
  );
}

interface PhraseMatch {
  form: string;
  displayForm: string;
  tokenIndex: number;
  tokenLength: number;
  start: number;
  end: number;
}

const FORM_WORDS_CACHE = new Map<string, string[]>();

function formWords(form: string): string[] {
  const cached = FORM_WORDS_CACHE.get(form);
  if (cached) return cached;
  const words = normalizeSimileWords(form);
  FORM_WORDS_CACHE.set(form, words);
  return words;
}

function phraseMatchesInLine(
  line: ParsedLine,
  forms: readonly string[],
): PhraseMatch[] {
  const matches: PhraseMatch[] = [];
  for (const form of forms) {
    const words = formWords(form);
    if (words.length === 0 || words.length > line.tokens.length) continue;
    for (let i = 0; i + words.length <= line.tokens.length; i += 1) {
      let meets = true;
      for (let j = 0; j < words.length; j += 1) {
        if (!simileWordsMeet(line.tokens[i + j].normalized, words[j])) {
          meets = false;
          break;
        }
      }
      if (meets) {
        const first = line.tokens[i];
        const last = line.tokens[i + words.length - 1];
        matches.push({
          form,
          displayForm: line.text.slice(first.start, last.end),
          tokenIndex: i,
          tokenLength: words.length,
          start: first.start,
          end: last.end,
        });
      }
    }
  }
  return matches;
}

export type SimileFieldRelation =
  | "same-field"
  | "different-fields"
  | "unknown-field";

export interface SimileConstruction {
  signalId: string;
  signalName: string;
  kind: SimileSignalKind;
  stance: SimileStance;
  origin: SimileSignalOrigin;
  /** Catalog wording matched, or the construction's stated form. */
  form: string;
  /** Marker wording as written on the page. */
  displayForm: string;
  writtenIndex: number;
  stanzaIndex: number;
  section: string | null;
  voice: string | null;
  lineText: string;
  tokenIndex: number;
  /** True for a comparison construction; false for framing alone. */
  isConstruction: boolean;
  negated: boolean;
  quoted: boolean;
  emphasised: boolean;
  /** Wording before the marker, by the stated span rule. */
  tenorWording: string | null;
  tenorHeadWord: string | null;
  tenorField: SimileVehicleField | null;
  /** Wording after the marker, by the stated span rule. */
  vehicleWording: string | null;
  vehicleHeadWord: string | null;
  vehicleField: SimileVehicleField | null;
  /** Quality the wording names, where it names one. */
  groundWording: string | null;
  groundId: string | null;
  groundFamily: SimileGroundFamily | null;
  fieldRelation: SimileFieldRelation;
  evidence: string;
  counterReading: string;
}

export type SimileLiteralFence =
  | "preference-verb"
  | "inclination"
  | "discourse-like"
  | "compound-like"
  | "temporal-as"
  | "causal-as"
  | "role-as"
  | "formulaic-as"
  | "exemplification"
  | "identity"
  | "quantity"
  | "addition"
  | "manner-noun"
  | "literal-comparative"
  | "other-as";

export const SIMILE_LITERAL_FENCES: readonly SimileLiteralFence[] = [
  "preference-verb", "inclination", "discourse-like", "compound-like",
  "temporal-as",
  "causal-as", "role-as", "formulaic-as", "exemplification",
  "identity", "quantity", "addition", "manner-noun",
  "literal-comparative", "other-as",
];

const FENCE_READING: Record<SimileLiteralFence, string> = {
  "preference-verb":
    "\"Like\" stands as the verb of preference (\"I like tea\", \"would like\"), fenced off from the comparison reading by the stated rule.",
  inclination:
    "\"Feel like\" before a verb of doing states an inclination (\"feel like running\"), fenced off from the comparison reading by the stated rule.",
  "discourse-like":
    "\"Like\" opens the line as a discourse marker (\"Like, we left\"), fenced off from the comparison reading by the stated rule.",
  "compound-like":
    "\"Like\" stands inside a compound word (\"like-minded\"), fenced off from the comparison reading by the stated rule.",
  "temporal-as":
    "\"As\" opens a clause of time (\"as I walked\", \"as soon as\"), fenced off from the comparison reading by the stated rule.",
  "causal-as":
    "\"As\" opens a clause of reason (\"as it was late\"), fenced off from the comparison reading by the stated rule.",
  "role-as":
    "\"As\" names a role or capacity (\"worked as a teacher\", \"known as\"), fenced off from the comparison reading by the stated rule.",
  "formulaic-as":
    "\"As\" stands in a formulaic phrase (\"as of\", \"as usual\", \"as a result\"), fenced off from the comparison reading by the stated rule.",
  exemplification:
    "\"Such as\" introduces examples, fenced off from the comparison reading by the stated rule; examples illustrate a kind rather than likening one thing to another.",
  identity:
    "\"The same as\" states identity or equality, fenced off from the comparison reading by the stated rule.",
  quantity:
    "The wording measures quantity (\"as much as\", \"more than\" a number), fenced off from the comparison reading by the stated rule.",
  addition:
    "\"As well as\" adds one thing to another, fenced off from the comparison reading by the stated rule.",
  "manner-noun":
    "\"The way\" stands as a plain noun of manner or route (\"the way home\"), fenced off from the comparison reading by the stated rule.",
  "literal-comparative":
    "The comparative weighs against a person or pronoun with no catalogued vehicle wording, fenced off from the comparison reading by the stated rule.",
  "other-as":
    "\"As\" stands in a clause shape the comparison rules do not claim, fenced off and named here rather than silently set aside.",
};

export interface SimileLiteralUse {
  fence: SimileLiteralFence;
  displayForm: string;
  writtenIndex: number;
  stanzaIndex: number;
  section: string | null;
  voice: string | null;
  lineText: string;
  tokenIndex: number;
  evidence: string;
  counterReading: string;
}

interface Core {
  parsed: ParsedInput;
  constructions: SimileConstruction[];
  framingOccurrences: SimileConstruction[];
  literalUses: SimileLiteralUse[];
}

const STOP_WORDS: ReadonlySet<string> = new Set([
  "the", "a", "an", "of", "to", "in", "on", "at", "for", "with",
  "and", "or", "but", "is", "are", "was", "were", "be", "been",
  "it", "its", "this", "that", "these", "those", "i", "you", "he",
  "she", "we", "they", "my", "your", "his", "her", "our", "their",
  "me", "him", "them", "us", "as", "like", "than", "so", "very",
  "just", "still", "then", "now", "there", "here",
]);

const SPAN_STOP_AFTER: ReadonlySet<string> = new Set([
  "and", "but", "or", "who", "which", "that", "when", "while",
  "because", "though", "although", "if", "until",
]);

function boundaryBetween(line: ParsedLine, leftIndex: number): boolean {
  const left = line.tokens[leftIndex];
  const right = line.tokens[leftIndex + 1];
  if (!left || !right) return true;
  return /[,;:—–()[\].!?]/.test(line.text.slice(left.end, right.start));
}

interface Span {
  wording: string;
  tokens: Token[];
}

function spanBefore(
  line: ParsedLine,
  endExclusive: number,
  maxWords: number,
): Span | null {
  const collected: Token[] = [];
  for (let i = endExclusive - 1; i >= 0 && collected.length < maxWords; i -= 1) {
    if (collected.length > 0 && boundaryBetween(line, i)) break;
    const word = line.tokens[i].normalized;
    if (
      collected.length > 0 &&
      (word === "and" || word === "but" || word === "or")
    ) {
      break;
    }
    collected.unshift(line.tokens[i]);
  }
  while (
    collected.length > 1 &&
    ["and", "but", "so", "then", "just", "still", "now"].includes(
      collected[0].normalized,
    )
  ) {
    collected.shift();
  }
  if (collected.length === 0) return null;
  return {
    wording: line.text.slice(
      collected[0].start,
      collected[collected.length - 1].end,
    ),
    tokens: collected,
  };
}

function spanAfter(
  line: ParsedLine,
  startIndex: number,
  maxWords: number,
): Span | null {
  const collected: Token[] = [];
  for (
    let i = startIndex;
    i < line.tokens.length && collected.length < maxWords;
    i += 1
  ) {
    if (collected.length > 0 && boundaryBetween(line, i - 1)) break;
    const word = line.tokens[i].normalized;
    if (collected.length >= 1 && SPAN_STOP_AFTER.has(word)) break;
    collected.push(line.tokens[i]);
  }
  while (
    collected.length > 1 &&
    STOP_WORDS.has(collected[collected.length - 1].normalized)
  ) {
    collected.pop();
  }
  if (collected.length === 0) return null;
  return {
    wording: line.text.slice(
      collected[0].start,
      collected[collected.length - 1].end,
    ),
    tokens: collected,
  };
}

const VEHICLE_LOOKUP = new Map<string, SimileVehicleWord>();
for (const entry of SIMILE_VEHICLE_WORDS) {
  if (!VEHICLE_LOOKUP.has(entry.id)) VEHICLE_LOOKUP.set(entry.id, entry);
  for (const base of simileWordBases(entry.id)) {
    if (!VEHICLE_LOOKUP.has(base)) VEHICLE_LOOKUP.set(base, entry);
  }
}

function lookupVehicle(word: string): SimileVehicleWord | null {
  const direct = VEHICLE_LOOKUP.get(word);
  if (direct && simileWordsMeet(word, direct.id)) return direct;
  for (const base of simileWordBases(word)) {
    const entry = VEHICLE_LOOKUP.get(base);
    if (entry && simileWordsMeet(word, entry.id)) return entry;
  }
  return null;
}

const GROUND_LOOKUP = new Map<string, SimileGround>();
for (const entry of SIMILE_GROUNDS) {
  if (!GROUND_LOOKUP.has(entry.id)) GROUND_LOOKUP.set(entry.id, entry);
}

function lookupGround(word: string): SimileGround | null {
  const direct = GROUND_LOOKUP.get(word);
  if (direct) return direct;
  if (word === "better" || word === "best") return GROUND_LOOKUP.get("good") ?? null;
  if (word === "worse" || word === "worst") return GROUND_LOOKUP.get("bad") ?? null;
  // Comparative and superlative shapes of a catalogued ground.
  for (const suffix of ["er", "est"]) {
    if (word.endsWith(suffix) && word.length > suffix.length + 2) {
      const stem = word.slice(0, -suffix.length);
      const entry =
        GROUND_LOOKUP.get(stem) ??
        GROUND_LOOKUP.get(`${stem}e`) ??
        (stem.endsWith(stem.slice(-1))
          ? GROUND_LOOKUP.get(stem.slice(0, -1))
          : undefined);
      if (entry) return entry;
    }
  }
  return null;
}

function headOfSpan(
  span: Span | null,
  side: "tenor" | "vehicle",
): {
  headWord: string | null;
  field: SimileVehicleField | null;
} {
  if (!span) return { headWord: null, field: null };
  // The tenor head stands nearest the marker; the vehicle head
  // opens its span, before any prepositional tail.
  const order =
    side === "tenor"
      ? span.tokens.map((_, i) => span.tokens.length - 1 - i)
      : span.tokens.map((_, i) => i);
  for (const i of order) {
    const entry = lookupVehicle(span.tokens[i].normalized);
    if (entry) return { headWord: entry.id, field: entry.field };
  }
  for (const i of order) {
    const word = span.tokens[i].normalized;
    if (!STOP_WORDS.has(word) && !lookupGround(word)) {
      return { headWord: word, field: null };
    }
  }
  const edge =
    side === "tenor" ? span.tokens[span.tokens.length - 1] : span.tokens[0];
  return { headWord: edge ? edge.normalized : null, field: null };
}

const SENSE_VERBS: ReadonlySet<string> = new Set([
  "look", "looks", "looked", "sound", "sounds", "sounded",
  "feel", "feels", "felt", "smell", "smells", "smelled",
  "taste", "tastes", "tasted", "seem", "seems", "seemed",
]);

const SUBJECT_PRONOUNS: ReadonlySet<string> = new Set([
  "i", "you", "he", "she", "we", "they",
]);

const ROLE_VERBS: ReadonlySet<string> = new Set([
  "worked", "work", "served", "serve", "known", "used", "use",
  "acting", "act", "called", "named", "chosen", "elected",
  "appointed", "hired", "dressed", "disguised",
]);

const AS_AS_FENCES: Record<string, SimileLiteralFence> = {
  soon: "temporal-as",
  long: "temporal-as",
  early: "temporal-as",
  late: "temporal-as",
  often: "temporal-as",
  much: "quantity",
  many: "quantity",
  far: "quantity",
  well: "addition",
};

const PERSON_WORDS: ReadonlySet<string> = new Set([
  "me", "you", "him", "her", "us", "them", "mother", "father",
  "man", "woman", "boy", "girl", "brother", "sister", "friend",
  "child", "baby", "king", "queen", "stranger", "neighbour",
  "neighbor", "teacher", "doctor",
]);

interface EmitOptions {
  signalId: string;
  form: string;
  markerStart: number;
  markerEndExclusive: number;
  tenorEnd: number;
  vehicleStart: number;
  groundWording?: string | null;
  groundWord?: string | null;
  stanceOverride?: SimileStance;
  negatedOverride?: boolean;
  tenorSpan?: Span | null;
  isConstruction?: boolean;
}

function buildCore(parsed: ParsedInput): Core {
  const constructions: SimileConstruction[] = [];
  const framingOccurrences: SimileConstruction[] = [];
  const literalUses: SimileLiteralUse[] = [];
  const signalById = new Map(parsed.signals.map((s) => [s.id, s]));

  for (const line of parsed.lines) {
    const consumed = new Set<number>();
    const markerRanges: { start: number; end: number }[] = [];
    const wordAt = (index: number): string =>
      line.tokens[index]?.normalized ?? "";
    const consume = (start: number, endExclusive: number) => {
      for (let i = start; i < endExclusive; i += 1) consumed.add(i);
      markerRanges.push({ start, end: endExclusive });
    };
    const overlapsMarker = (start: number, endExclusive: number) =>
      markerRanges.some((range) => start < range.end && endExclusive > range.start);

    const emitLiteral = (
      fence: SimileLiteralFence,
      markerStart: number,
      markerEndExclusive: number,
    ) => {
      consume(markerStart, markerEndExclusive);
      const first = line.tokens[markerStart];
      const last = line.tokens[markerEndExclusive - 1];
      if (!first || !last) return;
      const displayForm = line.text.slice(first.start, last.end);
      literalUses.push({
        fence,
        displayForm,
        writtenIndex: line.writtenIndex,
        stanzaIndex: line.stanzaIndex,
        section: line.section,
        voice: line.voice,
        lineText: line.text,
        tokenIndex: markerStart,
        evidence: `Literal wording "${displayForm}" stands on written line ${line.writtenIndex + 1} and is fenced as ${fence}.`,
        counterReading: FENCE_READING[fence],
      });
    };

    const emit = (options: EmitOptions) => {
      consume(options.markerStart, options.markerEndExclusive);
      const signal = signalById.get(options.signalId);
      if (!signal) return; // Excluded at the writer's stated exclusion.
      const first = line.tokens[options.markerStart];
      const last = line.tokens[options.markerEndExclusive - 1];
      if (!first || !last) return;
      const isConstruction = options.isConstruction ?? signal.kind !== "framing";
      const tenorSpan = isConstruction
        ? (options.tenorSpan ??
          spanBefore(line, options.tenorEnd, parsed.spanWindowWords))
        : null;
      const vehicleSpan = isConstruction
        ? spanAfter(line, options.vehicleStart, parsed.spanWindowWords)
        : null;
      const tenorHead = headOfSpan(tenorSpan, "tenor");
      const vehicleHead = headOfSpan(vehicleSpan, "vehicle");
      const ground = options.groundWord
        ? lookupGround(normalizeSimileWord(options.groundWord))
        : null;
      const stance = options.stanceOverride ?? signal.stance;
      const negated =
        options.negatedOverride ??
        (stance === "negating" || negatedBefore(line, options.markerStart));
      const displayForm = line.text.slice(first.start, last.end);
      const fieldRelation: SimileFieldRelation =
        tenorHead.field && vehicleHead.field
          ? tenorHead.field === vehicleHead.field
            ? "same-field"
            : "different-fields"
          : "unknown-field";
      const evidenceParts = [
        `marker "${displayForm}" stands on written line ${line.writtenIndex + 1}`,
      ];
      if (tenorSpan) evidenceParts.push(`tenor wording "${tenorSpan.wording}" before it`);
      if (vehicleSpan) {
        evidenceParts.push(`vehicle wording "${vehicleSpan.wording}" after it`);
      }
      if (options.groundWording) {
        evidenceParts.push(`ground "${options.groundWording}" named in the wording`);
      }
      const occurrence: SimileConstruction = {
        signalId: signal.id,
        signalName: signal.name,
        kind: signal.kind,
        stance,
        origin: signal.origin,
        form: options.form,
        displayForm,
        writtenIndex: line.writtenIndex,
        stanzaIndex: line.stanzaIndex,
        section: line.section,
        voice: line.voice,
        lineText: line.text,
        tokenIndex: options.markerStart,
        isConstruction,
        negated,
        quoted: quotedAt(line, first.start, last.end),
        emphasised: emphasisedAt(line, first.start, last.end),
        tenorWording: tenorSpan?.wording ?? null,
        tenorHeadWord: tenorHead.headWord,
        tenorField: tenorHead.field,
        vehicleWording: vehicleSpan?.wording ?? null,
        vehicleHeadWord: vehicleHead.headWord,
        vehicleField: vehicleHead.field,
        groundWording: options.groundWording ?? null,
        groundId: ground?.id ?? null,
        groundFamily: ground?.family ?? null,
        fieldRelation,
        evidence: `Comparison ${evidenceParts.join(", with ")}.`,
        counterReading: ground
          ? `${signal.counterReading} ${ground.counterReading}`
          : signal.counterReading,
      };
      if (isConstruction) constructions.push(occurrence);
      else framingOccurrences.push(occurrence);
    };

    const tokens = line.tokens;

    // Proportional analogy: X is to Y as A is to B.
    for (let i = 0; i + 1 < tokens.length; i += 1) {
      if (consumed.has(i) || wordAt(i) !== "is" || wordAt(i + 1) !== "to") {
        continue;
      }
      let asIndex = -1;
      for (let j = i + 2; j < Math.min(tokens.length, i + 10); j += 1) {
        if (wordAt(j) === "as") {
          asIndex = j;
          break;
        }
      }
      if (asIndex < 0) continue;
      emit({
        signalId: "proportional",
        form: "is to",
        markerStart: i,
        markerEndExclusive: asIndex + 1,
        tenorEnd: i,
        vehicleStart: asIndex + 1,
      });
      if (wordAt(asIndex + 2) === "is" && wordAt(asIndex + 3) === "to") {
        consume(asIndex + 2, asIndex + 4);
      }
    }

    // Think of X as Y.
    for (let i = 0; i + 1 < tokens.length; i += 1) {
      if (consumed.has(i) || wordAt(i) !== "think" || wordAt(i + 1) !== "of") {
        continue;
      }
      let asIndex = -1;
      for (let j = i + 2; j < Math.min(tokens.length, i + 10); j += 1) {
        if (wordAt(j) === "as" && !consumed.has(j)) {
          asIndex = j;
          break;
        }
        if (boundaryBetween(line, j - 1)) break;
      }
      if (asIndex < 0) continue;
      const tenorTokens = tokens.slice(i + 2, asIndex);
      emit({
        signalId: "think-of-as",
        form: "think of",
        markerStart: i,
        markerEndExclusive: asIndex + 1,
        tenorEnd: i,
        vehicleStart: asIndex + 1,
        tenorSpan:
          tenorTokens.length > 0
            ? {
                wording: line.text.slice(
                  tenorTokens[0].start,
                  tenorTokens[tenorTokens.length - 1].end,
                ),
                tokens: tenorTokens,
              }
            : null,
      });
    }

    // As if / as though: a hypothetical clause beside the tenor.
    for (let i = 0; i + 1 < tokens.length; i += 1) {
      if (consumed.has(i) || wordAt(i) !== "as") continue;
      const next = wordAt(i + 1);
      if (next !== "if" && next !== "though") continue;
      emit({
        signalId: next === "if" ? "as-if" : "as-though",
        form: `as ${next}`,
        markerStart: i,
        markerEndExclusive: i + 2,
        tenorEnd: i,
        vehicleStart: i + 2,
      });
    }

    // As … as, with its ground; literal grounds fenced.
    for (let i = 0; i < tokens.length; i += 1) {
      if (consumed.has(i) || wordAt(i) !== "as") continue;
      let closing = -1;
      for (let j = i + 2; j <= Math.min(tokens.length - 1, i + 4); j += 1) {
        if (wordAt(j) === "as" && !consumed.has(j)) {
          closing = j;
          break;
        }
        if (wordAt(j) === "like") break;
      }
      if (closing < 0) continue;
      const middle = tokens.slice(i + 1, closing);
      const fence =
        middle.length === 1 ? AS_AS_FENCES[middle[0].normalized] : undefined;
      if (fence) {
        emitLiteral(fence, i, closing + 1);
        continue;
      }
      const prefix = wordAt(i - 1);
      const stanceOverride: SimileStance | undefined =
        prefix === "just" || prefix === "exactly"
          ? "intensifying"
          : prefix === "almost" || prefix === "nearly"
            ? "hedge"
            : undefined;
      emit({
        signalId: "as-as",
        form: "as",
        markerStart: i,
        markerEndExclusive: closing + 1,
        tenorEnd: stanceOverride ? i - 1 : i,
        vehicleStart: closing + 1,
        groundWording: line.text.slice(
          middle[0].start,
          middle[middle.length - 1].end,
        ),
        groundWord: middle[0].normalized,
        stanceOverride,
      });
    }

    // Just as: a parallel clause, where no as … as frame claimed it.
    for (let i = 0; i + 1 < tokens.length; i += 1) {
      if (consumed.has(i) || wordAt(i) !== "just" || wordAt(i + 1) !== "as") {
        continue;
      }
      if (consumed.has(i + 1)) continue;
      emit({
        signalId: "just-as",
        form: "just as",
        markerStart: i,
        markerEndExclusive: i + 2,
        tenorEnd: i,
        vehicleStart: i + 2,
      });
    }

    // Like-constructions, with the literal fences first.
    for (let i = 0; i < tokens.length; i += 1) {
      const word = wordAt(i);
      if (consumed.has(i)) continue;
      if (word !== "like" && word !== "likes" && word !== "liked") continue;
      const prev = wordAt(i - 1);
      const prev2 = wordAt(i - 2);
      const next = wordAt(i + 1);

      if (word === "likes" || word === "liked") {
        emitLiteral("preference-verb", i, i + 1);
        continue;
      }
      if (next === "minded") {
        emitLiteral("compound-like", i, i + 1);
        continue;
      }
      if (
        i === 0 &&
        line.text.slice(tokens[i].end, tokens[i].end + 1) === ","
      ) {
        emitLiteral("discourse-like", i, i + 1);
        continue;
      }
      if (
        (prev === "feel" || prev === "feels" || prev === "felt") &&
        next.endsWith("ing") &&
        !lookupVehicle(next)
      ) {
        emitLiteral("inclination", i, i + 1);
        continue;
      }
      if (
        SUBJECT_PRONOUNS.has(prev) ||
        prev === "would" ||
        prev === "could" ||
        prev.endsWith("'d") ||
        next === "to"
      ) {
        emitLiteral("preference-verb", i, i + 1);
        continue;
      }

      let signalId = "like";
      let form = "like";
      let markerStart = i;
      let groundWording: string | null = null;
      let groundWord: string | null = null;
      let tenorEnd = i;
      if (SENSE_VERBS.has(prev)) {
        signalId = "sense-verb-like";
        form = `${prev} like`;
        markerStart = i - 1;
        groundWording = tokens[i - 1].raw;
        tenorEnd = i - 1;
      } else if (
        (prev === "of" && (prev2 === "sort" || prev2 === "kind"))
      ) {
        signalId = "sort-of-like";
        form = `${prev2} of like`;
        markerStart = i - 2;
        tenorEnd = i - 2;
      } else if (
        ["just", "exactly", "almost", "more", "less", "nothing", "not", "never"].includes(prev)
      ) {
        signalId =
          prev === "just"
            ? "just-like"
            : prev === "exactly"
              ? "exactly-like"
              : prev === "almost"
                ? "almost-like"
                : prev === "more"
                  ? "more-like"
                  : prev === "less"
                    ? "less-like"
                    : prev === "nothing"
                      ? "nothing-like"
                      : "not-like";
        form = `${prev} like`;
        markerStart = i - 1;
        tenorEnd = i - 1;
      } else if (
        prev &&
        SIMILE_GROUND_VERBS.some((verb) => simileWordsMeet(prev, verb)) &&
        i >= 2
      ) {
        groundWording = tokens[i - 1].raw;
        tenorEnd = i - 1;
      }
      if (markerStart < i && consumed.has(markerStart)) {
        markerStart = i;
        tenorEnd = i;
        signalId = "like";
        form = "like";
        groundWording = null;
      }
      emit({
        signalId,
        form,
        markerStart,
        markerEndExclusive: i + 1,
        tenorEnd,
        vehicleStart: i + 1,
        groundWording,
        groundWord,
      });
    }

    // Unlike: a difference stated against a named vehicle.
    for (let i = 0; i < tokens.length; i += 1) {
      if (consumed.has(i) || wordAt(i) !== "unlike") continue;
      emit({
        signalId: "unlike",
        form: "unlike",
        markerStart: i,
        markerEndExclusive: i + 1,
        tenorEnd: i,
        vehicleStart: i + 1,
      });
    }

    // Adjective-as and noun-as-vehicle, where no frame claimed the "as".
    for (let i = 1; i < tokens.length; i += 1) {
      if (consumed.has(i) || wordAt(i) !== "as") continue;
      const prev = wordAt(i - 1);
      const next = wordAt(i + 1);
      if (!next || SUBJECT_PRONOUNS.has(next) || next === "it") continue;
      const ground = lookupGround(prev);
      if (ground && !(prev in AS_AS_FENCES)) {
        emit({
          signalId: "adjective-as",
          form: "as",
          markerStart: i,
          markerEndExclusive: i + 1,
          tenorEnd: i - 1,
          vehicleStart: i + 1,
          groundWording: tokens[i - 1].raw,
          groundWord: prev,
        });
        continue;
      }
      if (
        (next === "a" || next === "an" || next === "the") &&
        !ROLE_VERBS.has(prev) &&
        prev !== "such" &&
        prev !== "same" &&
        !STOP_WORDS.has(prev)
      ) {
        const vehicleSpan = spanAfter(line, i + 1, parsed.spanWindowWords);
        const vehicleHead = headOfSpan(vehicleSpan, "vehicle");
        if (vehicleHead.field) {
          emit({
            signalId: "as-vehicle",
            form: "as",
            markerStart: i,
            markerEndExclusive: i + 1,
            tenorEnd: i,
            vehicleStart: i + 1,
          });
        }
      }
    }

    // Analogy phrases.
    const analogyPhrases: readonly (readonly [string, readonly string[]])[] = [
      ["resembles", ["resembles", "resemble", "resembling", "resembled"]],
      ["similar-to", ["similar to"]],
      ["akin-to", ["akin to"]],
      ["reminiscent-of", ["reminiscent of"]],
      ["compared-to", ["compared to", "compared with", "in comparison to", "by comparison"]],
      ["in-the-manner-of", ["in the manner of", "in the fashion of"]],
    ];
    for (const [signalId, forms] of analogyPhrases) {
      const matches = phraseMatchesInLine(line, forms)
        .filter((match) => !overlapsMarker(match.tokenIndex, match.tokenIndex + match.tokenLength))
        .sort((a, b) => b.tokenLength - a.tokenLength || a.tokenIndex - b.tokenIndex);
      for (const match of matches) {
        if (overlapsMarker(match.tokenIndex, match.tokenIndex + match.tokenLength)) {
          continue;
        }
        emit({
          signalId,
          form: match.form,
          markerStart: match.tokenIndex,
          markerEndExclusive: match.tokenIndex + match.tokenLength,
          tenorEnd: match.tokenIndex,
          vehicleStart: match.tokenIndex + match.tokenLength,
        });
      }
    }

    // The way + clause: a likeness of manner; the plain noun fenced.
    for (let i = 0; i + 1 < tokens.length; i += 1) {
      if (consumed.has(i) || wordAt(i) !== "the" || wordAt(i + 1) !== "way") {
        continue;
      }
      const after = wordAt(i + 2);
      if (
        !after ||
        ["home", "to", "back", "out", "in", "down", "up"].includes(after)
      ) {
        emitLiteral("manner-noun", i, i + 2);
        continue;
      }
      if (SUBJECT_PRONOUNS.has(after) || lookupVehicle(after)) {
        emit({
          signalId: "the-way",
          form: "the way",
          markerStart: i,
          markerEndExclusive: i + 2,
          tenorEnd: i,
          vehicleStart: i + 2,
        });
      }
    }

    // Comparative-than, weighed against a vehicle; literal fenced.
    for (let i = 1; i < tokens.length; i += 1) {
      if (consumed.has(i) || wordAt(i) !== "than") continue;
      const prev = wordAt(i - 1);
      const prev2 = wordAt(i - 2);
      const ground = lookupGround(prev);
      const isComparative =
        ground !== null &&
        (prev.endsWith("er") ||
          prev === "better" ||
          prev === "worse" ||
          prev2 === "more" ||
          prev2 === "less");
      if (!isComparative) {
        if (
          (prev === "more" || prev === "less") &&
          /^\p{N}/u.test(wordAt(i + 1))
        ) {
          emitLiteral("quantity", i - 1, i + 1);
        }
        continue;
      }
      const vehicleSpan = spanAfter(line, i + 1, parsed.spanWindowWords);
      const vehicleHead = headOfSpan(vehicleSpan, "vehicle");
      if (
        !vehicleHead.field &&
        vehicleHead.headWord &&
        PERSON_WORDS.has(vehicleHead.headWord)
      ) {
        emitLiteral("literal-comparative", i, i + 1);
        continue;
      }
      const groundStart = prev2 === "more" || prev2 === "less" ? i - 2 : i - 1;
      emit({
        signalId: "comparative-than",
        form: "than",
        markerStart: i,
        markerEndExclusive: i + 1,
        tenorEnd: groundStart,
        vehicleStart: i + 1,
        groundWording: line.text.slice(
          tokens[groundStart].start,
          tokens[i - 1].end,
        ),
        groundWord: prev,
      });
    }

    // Remaining "as" wording: literal uses, each named by its fence.
    for (let i = 0; i < tokens.length; i += 1) {
      if (consumed.has(i) || wordAt(i) !== "as") continue;
      const prev = wordAt(i - 1);
      const next = wordAt(i + 1);
      if (prev === "such") {
        emitLiteral("exemplification", i - 1, i + 1);
      } else if (prev === "same") {
        emitLiteral("identity", i - 1, i + 1);
      } else if (next in AS_AS_FENCES) {
        emitLiteral(AS_AS_FENCES[next], i, i + 2);
      } else if (
        ["of", "for", "to", "per", "regards", "result", "usual", "follows", "shown", "required", "expected", "needed"].includes(next)
      ) {
        emitLiteral("formulaic-as", i, i + 2);
      } else if (next === "a" || next === "an" || next === "the") {
        emitLiteral("role-as", i, i + 2);
      } else if (ROLE_VERBS.has(prev)) {
        emitLiteral("role-as", i, i + 1);
      } else if (next === "it" && ["was", "is", "seemed", "seems"].includes(wordAt(i + 2))) {
        emitLiteral("causal-as", i, i + 1);
      } else if (SUBJECT_PRONOUNS.has(next) || next === "it") {
        emitLiteral("temporal-as", i, i + 1);
      } else {
        emitLiteral("other-as", i, i + 1);
      }
    }

    // Framing signals and writer-added signals, by phrase.
    const phraseSignals = parsed.signals.filter(
      (signal) => signal.origin === "writer-added" || signal.kind === "framing",
    );
    const candidates: { signal: SimileSignal; match: PhraseMatch; order: number }[] = [];
    phraseSignals.forEach((signal, order) => {
      for (const match of phraseMatchesInLine(line, signal.forms)) {
        if (overlapsMarker(match.tokenIndex, match.tokenIndex + match.tokenLength)) {
          continue;
        }
        if (
          signal.id === "imagine" &&
          ["a", "the", "this", "that", "my", "your", "his", "her"].includes(
            wordAt(match.tokenIndex - 1),
          )
        ) {
          continue;
        }
        candidates.push({ signal, match, order });
      }
    });
    candidates.sort(
      (a, b) =>
        b.match.tokenLength - a.match.tokenLength ||
        a.match.tokenIndex - b.match.tokenIndex ||
        a.order - b.order,
    );
    for (const { signal, match } of candidates) {
      if (overlapsMarker(match.tokenIndex, match.tokenIndex + match.tokenLength)) {
        continue;
      }
      emit({
        signalId: signal.id,
        form: match.form,
        markerStart: match.tokenIndex,
        markerEndExclusive: match.tokenIndex + match.tokenLength,
        tenorEnd: match.tokenIndex,
        vehicleStart: match.tokenIndex + match.tokenLength,
        isConstruction: signal.kind !== "framing",
      });
    }
  }

  const byPosition = (a: SimileConstruction, b: SimileConstruction) =>
    a.writtenIndex - b.writtenIndex || a.tokenIndex - b.tokenIndex;
  constructions.sort(byPosition);
  framingOccurrences.sort(byPosition);
  literalUses.sort(
    (a, b) => a.writtenIndex - b.writtenIndex || a.tokenIndex - b.tokenIndex,
  );
  return { parsed, constructions, framingOccurrences, literalUses };
}

function coreFor(input: SimileDepthInput): Core {
  return buildCore(parseInput(input));
}

function stanzaCount(lines: readonly ParsedLine[]): number {
  if (lines.length === 0) return 0;
  return new Set(lines.map((line) => line.stanzaIndex)).size;
}

function uniqueInOrder(values: readonly (string | null)[]): string[] {
  const seen: string[] = [];
  for (const value of values) {
    if (value && !seen.includes(value)) seen.push(value);
  }
  return seen;
}

function share(part: number, whole: number): number {
  return whole === 0 ? 0 : part / whole;
}

function allOccurrences(core: Core): SimileConstruction[] {
  return [...core.constructions, ...core.framingOccurrences].sort(
    (a, b) => a.writtenIndex - b.writtenIndex || a.tokenIndex - b.tokenIndex,
  );
}

/* ------------------------------------------------------------------ */
/* Signal inventory                                                    */
/* ------------------------------------------------------------------ */

export interface SimileSignalSummary {
  signalId: string;
  name: string;
  kind: SimileSignalKind;
  stance: SimileStance;
  origin: SimileSignalOrigin;
  forms: readonly string[];
  exactForms: string[];
  exactFormCount: number;
  occurrenceCount: number;
  listedOccurrenceCount: number;
  omittedOccurrenceCount: number;
  negatedCount: number;
  quotedCount: number;
  emphasisedCount: number;
  firstWrittenIndex: number;
  lastWrittenIndex: number;
  voices: string[];
  sections: string[];
  vehicleHeadWords: string[];
  reading: string;
  counterReading: string;
  occurrences: SimileConstruction[];
}

export interface SimileKindCount {
  kind: SimileSignalKind;
  signalCount: number;
  occurrenceCount: number;
  instanceCount: number;
}

export interface SimileInventory {
  writtenLineCount: number;
  stanzaCount: number;
  wordCount: number;
  presentSignalCount: number;
  listedSignalCount: number;
  omittedSignalCount: number;
  occurrenceCount: number;
  constructionCount: number;
  framingOccurrenceCount: number;
  instanceCount: number;
  literalUseCount: number;
  listedLiteralUseCount: number;
  omittedLiteralUseCount: number;
  fenceCounts: { fence: SimileLiteralFence; count: number }[];
  literalUses: SimileLiteralUse[];
  customSignalCount: number;
  excludedSignalCount: number;
  negatedOccurrenceCount: number;
  quotedOccurrenceCount: number;
  emphasisedOccurrenceCount: number;
  topSignalShare: number;
  kindCounts: SimileKindCount[];
  stanceCounts: { stance: SimileStance; count: number }[];
  signals: SimileSignalSummary[];
  notes: string[];
}

function instanceLineIndices(core: Core): number[] {
  return uniqueInOrder(
    core.constructions.map((c) => String(c.writtenIndex)),
  )
    .map(Number)
    .sort((a, b) => a - b);
}

function inventoryFromCore(core: Core): SimileInventory {
  const { parsed } = core;
  const occurrences = allOccurrences(core);
  const bySignal = new Map<string, SimileConstruction[]>();
  for (const occurrence of occurrences) {
    const list = bySignal.get(occurrence.signalId) ?? [];
    list.push(occurrence);
    bySignal.set(occurrence.signalId, list);
  }
  const signalById = new Map(parsed.signals.map((s) => [s.id, s]));
  const summaries: SimileSignalSummary[] = [...bySignal.entries()]
    .map(([signalId, list]) => {
      const signal = signalById.get(signalId) as SimileSignal;
      const exactForms = uniqueInOrder(list.map((o) => o.displayForm));
      return {
        signalId,
        name: signal.name,
        kind: signal.kind,
        stance: signal.stance,
        origin: signal.origin,
        forms: signal.forms,
        exactForms: exactForms.slice(0, MAX_SIMILE_OCCURRENCES_LISTED),
        exactFormCount: exactForms.length,
        occurrenceCount: list.length,
        listedOccurrenceCount: Math.min(
          list.length,
          MAX_SIMILE_OCCURRENCES_LISTED,
        ),
        omittedOccurrenceCount: Math.max(
          0,
          list.length - MAX_SIMILE_OCCURRENCES_LISTED,
        ),
        negatedCount: list.filter((o) => o.negated).length,
        quotedCount: list.filter((o) => o.quoted).length,
        emphasisedCount: list.filter((o) => o.emphasised).length,
        firstWrittenIndex: Math.min(...list.map((o) => o.writtenIndex)),
        lastWrittenIndex: Math.max(...list.map((o) => o.writtenIndex)),
        voices: uniqueInOrder(list.map((o) => o.voice)),
        sections: uniqueInOrder(list.map((o) => o.section)),
        vehicleHeadWords: uniqueInOrder(list.map((o) => o.vehicleHeadWord)),
        reading: signal.reading,
        counterReading: signal.counterReading,
        occurrences: list.slice(0, MAX_SIMILE_OCCURRENCES_LISTED),
      };
    })
    .sort(
      (a, b) =>
        b.occurrenceCount - a.occurrenceCount ||
        a.firstWrittenIndex - b.firstWrittenIndex ||
        a.signalId.localeCompare(b.signalId),
    );

  const kindCounts = SIMILE_KIND_IDS.map((kindId) => {
    const kindOccurrences = occurrences.filter((o) => o.kind === kindId);
    return {
      kind: kindId,
      signalCount: new Set(kindOccurrences.map((o) => o.signalId)).size,
      occurrenceCount: kindOccurrences.length,
      instanceCount: new Set(kindOccurrences.map((o) => o.writtenIndex)).size,
    };
  });
  const stanceCounts = SIMILE_STANCES.filter((stance) => stance !== "none").map(
    (stance) => ({
      stance,
      count: occurrences.filter((o) => o.stance === stance).length,
    }),
  );
  const fenceCounts = SIMILE_LITERAL_FENCES.map((fence) => ({
    fence,
    count: core.literalUses.filter((use) => use.fence === fence).length,
  })).filter((row) => row.count > 0);

  const notes = [...parsed.notes];
  if (parsed.lines.length > 0 && occurrences.length === 0) {
    notes.push(
      "No catalogued comparison signal stands in the piece at the wordings this reading knows; a likeness carried in other words, or in scene and structure alone, stands outside this inventory.",
    );
  }
  if (core.literalUses.length > 0) {
    notes.push(
      `${core.literalUses.length} literal use(s) of "like" and "as" were fenced off from the comparison reading by the stated rules and are named in the literal inventory; the fences describe wording shapes, not settlements of meaning.`,
    );
  }
  if (summaries.length > MAX_SIMILE_SIGNALS_LISTED) {
    notes.push(
      `${summaries.length - MAX_SIMILE_SIGNALS_LISTED} further present signal(s) stand past the listing cap; the present count stays exact.`,
    );
  }

  return {
    writtenLineCount: parsed.lines.length,
    stanzaCount: stanzaCount(parsed.lines),
    wordCount: parsed.lines.reduce((sum, line) => sum + line.tokens.length, 0),
    presentSignalCount: summaries.length,
    listedSignalCount: Math.min(summaries.length, MAX_SIMILE_SIGNALS_LISTED),
    omittedSignalCount: Math.max(
      0,
      summaries.length - MAX_SIMILE_SIGNALS_LISTED,
    ),
    occurrenceCount: occurrences.length,
    constructionCount: core.constructions.length,
    framingOccurrenceCount: core.framingOccurrences.length,
    instanceCount: instanceLineIndices(core).length,
    literalUseCount: core.literalUses.length,
    listedLiteralUseCount: Math.min(
      core.literalUses.length,
      MAX_SIMILE_LITERAL_USES_LISTED,
    ),
    omittedLiteralUseCount: Math.max(
      0,
      core.literalUses.length - MAX_SIMILE_LITERAL_USES_LISTED,
    ),
    fenceCounts,
    literalUses: core.literalUses.slice(0, MAX_SIMILE_LITERAL_USES_LISTED),
    customSignalCount: parsed.customSignalCount,
    excludedSignalCount: parsed.excludedSignalCount,
    negatedOccurrenceCount: occurrences.filter((o) => o.negated).length,
    quotedOccurrenceCount: occurrences.filter((o) => o.quoted).length,
    emphasisedOccurrenceCount: occurrences.filter((o) => o.emphasised).length,
    topSignalShare: share(summaries[0]?.occurrenceCount ?? 0, occurrences.length),
    kindCounts,
    stanceCounts,
    signals: summaries.slice(0, MAX_SIMILE_SIGNALS_LISTED),
    notes,
  };
}

export function analyzeSimileInventory(
  input: SimileDepthInput,
): SimileInventory {
  return inventoryFromCore(coreFor(input));
}

/* ------------------------------------------------------------------ */
/* Candidate instances                                                 */
/* ------------------------------------------------------------------ */

export type SimileInstanceShape =
  | "like-simile"
  | "as-simile"
  | "hypothetical-analogy"
  | "proportional-analogy"
  | "comparative-analogy"
  | "analogy-phrase"
  | "negative-simile"
  | "framed-simile"
  | "mixed-constructions"
  | "negated-wording";

export interface SimileInstance {
  writtenIndex: number;
  stanzaIndex: number;
  section: string | null;
  voice: string | null;
  lineText: string;
  shape: SimileInstanceShape;
  kinds: SimileSignalKind[];
  signalIds: string[];
  displayForms: string[];
  tenorHeadWords: string[];
  vehicleHeadWords: string[];
  groundWordings: string[];
  constructionCount: number;
  negated: boolean;
  quoted: boolean;
  emphasised: boolean;
  framed: boolean;
  evidence: string;
  counterReadings: string[];
}

export interface SimileInstances {
  instanceCount: number;
  listedInstanceCount: number;
  omittedInstanceCount: number;
  plainLineCount: number;
  shapeCounts: { shape: SimileInstanceShape; count: number }[];
  mixedKindCount: number;
  framedCount: number;
  quotedInstanceCount: number;
  negatedOnlyCount: number;
  instances: SimileInstance[];
  notes: string[];
}

function instancesFromCore(core: Core): SimileInstances {
  const indices = instanceLineIndices(core);
  const instances: SimileInstance[] = indices.map((writtenIndex) => {
    const line = core.parsed.lines[writtenIndex];
    const constructions = core.constructions.filter(
      (c) => c.writtenIndex === writtenIndex,
    );
    const live = constructions.filter((c) => !c.negated);
    const kinds = SIMILE_KIND_IDS.filter((kindId) =>
      live.some((c) => c.kind === kindId),
    );
    const allNegated = constructions.length > 0 && live.length === 0;
    const framed =
      live.some((c) => c.stance === "hedge" || c.stance === "intensifying") ||
      core.framingOccurrences.some(
        (o) =>
          Math.abs(o.writtenIndex - writtenIndex) <= core.parsed.lineWindow,
      );
    const hypothetical = live.some((c) => c.stance === "hypothetical");
    const proportional = live.some((c) => c.signalId === "proportional");
    const comparative = live.some((c) => c.signalId === "comparative-than");
    const negative = constructions.some((c) => c.stance === "negating");

    let shape: SimileInstanceShape;
    if (allNegated) shape = "negated-wording";
    else if (kinds.length > 1) shape = "mixed-constructions";
    else if (proportional) shape = "proportional-analogy";
    else if (hypothetical) shape = "hypothetical-analogy";
    else if (comparative) shape = "comparative-analogy";
    else if (negative && live.length > 0) shape = "negative-simile";
    else if (kinds.includes("like-construction")) shape = "like-simile";
    else if (kinds.includes("as-construction")) shape = "as-simile";
    else if (kinds.includes("analogy")) shape = "analogy-phrase";
    else if (framed) shape = "framed-simile";
    else shape = "like-simile";

    return {
      writtenIndex,
      stanzaIndex: line.stanzaIndex,
      section: line.section,
      voice: line.voice,
      lineText: line.text,
      shape,
      kinds,
      signalIds: uniqueInOrder(constructions.map((c) => c.signalId)),
      displayForms: uniqueInOrder(constructions.map((c) => c.displayForm)),
      tenorHeadWords: uniqueInOrder(constructions.map((c) => c.tenorHeadWord)),
      vehicleHeadWords: uniqueInOrder(
        constructions.map((c) => c.vehicleHeadWord),
      ),
      groundWordings: uniqueInOrder(
        constructions.map((c) => c.groundWording),
      ),
      constructionCount: constructions.length,
      negated: allNegated,
      quoted: constructions.some((c) => c.quoted),
      emphasised: constructions.some((c) => c.emphasised),
      framed,
      evidence: `Written line ${writtenIndex + 1} carries comparison marker wording ${constructions.map((c) => `"${c.displayForm}"`).join(", ")}.`,
      counterReadings: uniqueInOrder(
        constructions.map((c) => getSimileKind(c.kind)?.counterReading ?? null),
      ),
    };
  });

  const shapeOrder: SimileInstanceShape[] = [
    "like-simile", "as-simile", "hypothetical-analogy",
    "proportional-analogy", "comparative-analogy", "analogy-phrase",
    "negative-simile", "framed-simile", "mixed-constructions",
    "negated-wording",
  ];
  const notes: string[] = [];
  if (instances.some((i) => i.shape === "mixed-constructions")) {
    notes.push(
      "At least one line states its likeness in more than one construction kind in the same breath; the kinds are named beside the line rather than settled into one.",
    );
  }
  if (instances.some((i) => i.shape === "negated-wording")) {
    notes.push(
      "Negated wording is named as negated: a thing stated to be nothing like its vehicle is counted as wording, not read as likening.",
    );
  }
  if (instances.length > MAX_SIMILE_INSTANCES_LISTED) {
    notes.push(
      `${instances.length - MAX_SIMILE_INSTANCES_LISTED} further candidate instance(s) stand past the listing cap; the instance count stays exact.`,
    );
  }
  return {
    instanceCount: instances.length,
    listedInstanceCount: Math.min(instances.length, MAX_SIMILE_INSTANCES_LISTED),
    omittedInstanceCount: Math.max(
      0,
      instances.length - MAX_SIMILE_INSTANCES_LISTED,
    ),
    plainLineCount: core.parsed.lines.length - instances.length,
    shapeCounts: shapeOrder
      .map((shape) => ({
        shape,
        count: instances.filter((i) => i.shape === shape).length,
      }))
      .filter((row) => row.count > 0),
    mixedKindCount: instances.filter((i) => i.shape === "mixed-constructions")
      .length,
    framedCount: instances.filter((i) => i.framed).length,
    quotedInstanceCount: instances.filter((i) => i.quoted).length,
    negatedOnlyCount: instances.filter((i) => i.shape === "negated-wording")
      .length,
    instances: instances.slice(0, MAX_SIMILE_INSTANCES_LISTED),
    notes,
  };
}

export function analyzeSimileInstances(
  input: SimileDepthInput,
): SimileInstances {
  return instancesFromCore(coreFor(input));
}

/* ------------------------------------------------------------------ */
/* Tenor and vehicle as wording                                        */
/* ------------------------------------------------------------------ */

export interface SimileHeadRow {
  headWord: string;
  field: SimileVehicleField | null;
  constructionCount: number;
  counterpartHeadWords: string[];
  firstWrittenIndex: number;
  lastWrittenIndex: number;
}

export interface SimilePairRow {
  tenorHeadWord: string;
  vehicleHeadWord: string;
  constructionCount: number;
  signalIds: string[];
  writtenIndices: number[];
}

export interface SimileGroundRow {
  groundId: string;
  family: SimileGroundFamily;
  constructionCount: number;
  vehicleHeadWords: string[];
}

export interface SimileTenorVehicle {
  spanWindowWords: number;
  constructionCount: number;
  listedConstructionCount: number;
  omittedConstructionCount: number;
  withTenorCount: number;
  withVehicleCount: number;
  withGroundCount: number;
  negatedConstructionCount: number;
  relationCounts: { relation: SimileFieldRelation; count: number }[];
  tenorFieldCounts: { field: SimileVehicleField; count: number }[];
  vehicleFieldCounts: { field: SimileVehicleField; count: number }[];
  groundFamilyCounts: { family: SimileGroundFamily; count: number }[];
  tenors: SimileHeadRow[];
  vehicles: SimileHeadRow[];
  pairs: SimilePairRow[];
  grounds: SimileGroundRow[];
  constructions: SimileConstruction[];
  notes: string[];
}

function headRows(
  constructions: readonly SimileConstruction[],
  pickHead: (c: SimileConstruction) => string | null,
  pickField: (c: SimileConstruction) => SimileVehicleField | null,
  pickCounterpart: (c: SimileConstruction) => string | null,
): SimileHeadRow[] {
  const rows = new Map<string, SimileHeadRow>();
  for (const construction of constructions) {
    const head = pickHead(construction);
    if (!head) continue;
    const row = rows.get(head) ?? {
      headWord: head,
      field: pickField(construction),
      constructionCount: 0,
      counterpartHeadWords: [],
      firstWrittenIndex: construction.writtenIndex,
      lastWrittenIndex: construction.writtenIndex,
    };
    row.constructionCount += 1;
    const counterpart = pickCounterpart(construction);
    if (counterpart && !row.counterpartHeadWords.includes(counterpart)) {
      row.counterpartHeadWords.push(counterpart);
    }
    row.firstWrittenIndex = Math.min(row.firstWrittenIndex, construction.writtenIndex);
    row.lastWrittenIndex = Math.max(row.lastWrittenIndex, construction.writtenIndex);
    rows.set(head, row);
  }
  return [...rows.values()]
    .sort(
      (a, b) =>
        b.constructionCount - a.constructionCount ||
        a.firstWrittenIndex - b.firstWrittenIndex ||
        a.headWord.localeCompare(b.headWord),
    )
    .slice(0, MAX_SIMILE_GROUPS_LISTED);
}

function tenorVehicleFromCore(core: Core): SimileTenorVehicle {
  const { constructions } = core;
  const pairMap = new Map<string, SimilePairRow>();
  for (const construction of constructions) {
    if (!construction.tenorHeadWord || !construction.vehicleHeadWord) continue;
    const key = `${construction.tenorHeadWord}\u0000${construction.vehicleHeadWord}`;
    const row = pairMap.get(key) ?? {
      tenorHeadWord: construction.tenorHeadWord,
      vehicleHeadWord: construction.vehicleHeadWord,
      constructionCount: 0,
      signalIds: [],
      writtenIndices: [],
    };
    row.constructionCount += 1;
    if (!row.signalIds.includes(construction.signalId)) {
      row.signalIds.push(construction.signalId);
    }
    if (!row.writtenIndices.includes(construction.writtenIndex)) {
      row.writtenIndices.push(construction.writtenIndex);
    }
    pairMap.set(key, row);
  }
  const groundMap = new Map<string, SimileGroundRow>();
  for (const construction of constructions) {
    if (!construction.groundId || !construction.groundFamily) continue;
    const row = groundMap.get(construction.groundId) ?? {
      groundId: construction.groundId,
      family: construction.groundFamily,
      constructionCount: 0,
      vehicleHeadWords: [],
    };
    row.constructionCount += 1;
    if (
      construction.vehicleHeadWord &&
      !row.vehicleHeadWords.includes(construction.vehicleHeadWord)
    ) {
      row.vehicleHeadWords.push(construction.vehicleHeadWord);
    }
    groundMap.set(construction.groundId, row);
  }
  const notes: string[] = [
    `Tenor and vehicle are wording spans read inside a ${core.parsed.spanWindowWords}-word window either side of the marker, stopping at clause punctuation; a head word is the last catalogued field noun in the tenor span and the first in the vehicle span, or the nearest content word where the catalog knows none.`,
  ];
  if (constructions.length > MAX_SIMILE_CONSTRUCTIONS_LISTED) {
    notes.push(
      `${constructions.length - MAX_SIMILE_CONSTRUCTIONS_LISTED} further construction(s) stand past the listing cap; the construction count stays exact.`,
    );
  }
  return {
    spanWindowWords: core.parsed.spanWindowWords,
    constructionCount: constructions.length,
    listedConstructionCount: Math.min(
      constructions.length,
      MAX_SIMILE_CONSTRUCTIONS_LISTED,
    ),
    omittedConstructionCount: Math.max(
      0,
      constructions.length - MAX_SIMILE_CONSTRUCTIONS_LISTED,
    ),
    withTenorCount: constructions.filter((c) => c.tenorWording !== null).length,
    withVehicleCount: constructions.filter((c) => c.vehicleWording !== null)
      .length,
    withGroundCount: constructions.filter((c) => c.groundWording !== null)
      .length,
    negatedConstructionCount: constructions.filter((c) => c.negated).length,
    relationCounts: (
      ["same-field", "different-fields", "unknown-field"] as SimileFieldRelation[]
    ).map((relation) => ({
      relation,
      count: constructions.filter((c) => c.fieldRelation === relation).length,
    })),
    tenorFieldCounts: SIMILE_VEHICLE_FIELDS.map((field) => ({
      field,
      count: constructions.filter((c) => c.tenorField === field).length,
    })),
    vehicleFieldCounts: SIMILE_VEHICLE_FIELDS.map((field) => ({
      field,
      count: constructions.filter((c) => c.vehicleField === field).length,
    })),
    groundFamilyCounts: SIMILE_GROUND_FAMILIES.map((family) => ({
      family,
      count: constructions.filter((c) => c.groundFamily === family).length,
    })),
    tenors: headRows(
      constructions,
      (c) => c.tenorHeadWord,
      (c) => c.tenorField,
      (c) => c.vehicleHeadWord,
    ),
    vehicles: headRows(
      constructions,
      (c) => c.vehicleHeadWord,
      (c) => c.vehicleField,
      (c) => c.tenorHeadWord,
    ),
    pairs: [...pairMap.values()]
      .sort(
        (a, b) =>
          b.constructionCount - a.constructionCount ||
          (a.writtenIndices[0] ?? 0) - (b.writtenIndices[0] ?? 0),
      )
      .slice(0, MAX_SIMILE_GROUPS_LISTED),
    grounds: [...groundMap.values()]
      .sort((a, b) => b.constructionCount - a.constructionCount)
      .slice(0, MAX_SIMILE_GROUPS_LISTED),
    constructions: constructions.slice(0, MAX_SIMILE_CONSTRUCTIONS_LISTED),
    notes,
  };
}

export function analyzeSimileTenorVehicle(
  input: SimileDepthInput,
): SimileTenorVehicle {
  return tenorVehicleFromCore(coreFor(input));
}

/* ------------------------------------------------------------------ */
/* Framing and voice                                                   */
/* ------------------------------------------------------------------ */

export interface SimileGroupRow {
  label: string;
  constructionCount: number;
  framingCount: number;
  kindCounts: { kind: SimileSignalKind; count: number }[];
  vehicleFields: SimileVehicleField[];
}

export interface SimileFraming {
  lineWindow: number;
  framingOccurrenceCount: number;
  hedgeCount: number;
  intensifyingCount: number;
  hypotheticalCount: number;
  negatingCount: number;
  framingNearConstructionCount: number;
  framingAloneCount: number;
  quotedConstructionCount: number;
  voices: SimileGroupRow[];
  sections: SimileGroupRow[];
  unlabelledOccurrenceCount: number;
  notes: string[];
}

function groupRows(
  core: Core,
  pick: (line: ParsedLine) => string | null,
): SimileGroupRow[] {
  const labels = uniqueInOrder(core.parsed.lines.map(pick));
  return labels
    .map((label) => {
      const lineIndices = new Set(
        core.parsed.lines
          .filter((line) => pick(line) === label)
          .map((line) => line.writtenIndex),
      );
      const constructions = core.constructions.filter((c) =>
        lineIndices.has(c.writtenIndex),
      );
      const framing = core.framingOccurrences.filter((o) =>
        lineIndices.has(o.writtenIndex),
      );
      return {
        label,
        constructionCount: constructions.length,
        framingCount: framing.length,
        kindCounts: SIMILE_KIND_IDS.map((kindId) => ({
          kind: kindId,
          count: constructions.filter((c) => c.kind === kindId && !c.negated)
            .length,
        })),
        vehicleFields: uniqueInOrder(
          constructions.map((c) => c.vehicleField),
        ) as SimileVehicleField[],
      };
    })
    .slice(0, MAX_SIMILE_GROUPS_LISTED);
}

function framingFromCore(core: Core): SimileFraming {
  const occurrences = allOccurrences(core);
  const constructionLines = new Set(
    core.constructions.filter((c) => !c.negated).map((c) => c.writtenIndex),
  );
  const nearConstruction = core.framingOccurrences.filter((occurrence) => {
    for (
      let index = occurrence.writtenIndex - core.parsed.lineWindow;
      index <= occurrence.writtenIndex + core.parsed.lineWindow;
      index += 1
    ) {
      if (constructionLines.has(index)) return true;
    }
    return false;
  });
  const stanceCount = (stance: SimileStance) =>
    occurrences.filter((o) => o.stance === stance).length;
  return {
    lineWindow: core.parsed.lineWindow,
    framingOccurrenceCount: core.framingOccurrences.length,
    hedgeCount: stanceCount("hedge"),
    intensifyingCount: stanceCount("intensifying"),
    hypotheticalCount: stanceCount("hypothetical"),
    negatingCount: stanceCount("negating"),
    framingNearConstructionCount: nearConstruction.length,
    framingAloneCount: core.framingOccurrences.length - nearConstruction.length,
    quotedConstructionCount: core.constructions.filter(
      (c) => c.quoted && !c.negated,
    ).length,
    voices: groupRows(core, (line) => line.voice),
    sections: groupRows(core, (line) => line.section),
    unlabelledOccurrenceCount: occurrences.filter(
      (o) => o.voice === null && o.section === null,
    ).length,
    notes: [
      "Framing is a claim about how to take the wording, not a settlement of it: an \"almost like\" can carry the strongest likeness in a piece, and an \"exactly like\" can be a character's overstatement the piece disagrees with.",
      "Unlabelled lines stay unlabelled; no voice or section is guessed for them.",
    ],
  };
}

export function analyzeSimileFraming(
  input: SimileDepthInput,
): SimileFraming {
  return framingFromCore(coreFor(input));
}

/* ------------------------------------------------------------------ */
/* Declared instances                                                  */
/* ------------------------------------------------------------------ */

export interface SimileDeclaredReading {
  name: string;
  forms: string[];
  status: "present" | "absent";
  writtenIndices: number[];
  displayForms: string[];
  nearbySignalIds: string[];
  nearbyVehicleHeadWords: string[];
  plainStatus: "present" | "absent" | "not-stated";
  plainWrittenIndices: number[];
  tenorStatus: "nearby" | "elsewhere" | "absent" | "not-stated";
  vehicleStatus: "nearby" | "elsewhere" | "absent" | "not-stated";
  statedKind: SimileSignalKind | null;
  statedKindPresent: boolean | null;
  evidence: string;
  counterReading: string;
}

export interface SimileDeclared {
  declaredCount: number;
  presentCount: number;
  absentCount: number;
  readings: SimileDeclaredReading[];
  undeclaredInstanceCount: number;
  undeclaredWrittenIndices: number[];
  notes: string[];
}

function formLineMatches(
  core: Core,
  forms: readonly string[],
): { writtenIndices: number[]; displayForms: string[] } {
  const writtenIndices: number[] = [];
  const displayForms: string[] = [];
  const cleanForms = forms
    .filter((form) => typeof form === "string")
    .slice(0, MAX_SIMILE_FORMS_PER_LIST);
  for (const line of core.parsed.lines) {
    const matches = phraseMatchesInLine(line, cleanForms);
    if (matches.length > 0) {
      writtenIndices.push(line.writtenIndex);
      for (const match of matches) {
        if (!displayForms.includes(match.displayForm)) {
          displayForms.push(match.displayForm);
        }
      }
    }
  }
  return { writtenIndices, displayForms };
}

function declaredFromCore(core: Core): SimileDeclared {
  const readings: SimileDeclaredReading[] = core.parsed.declared.map(
    (declared, index) => {
      const name = cleanLabel(declared?.name) ?? `declared ${index + 1}`;
      const forms = (Array.isArray(declared?.forms) ? declared.forms : [])
        .filter((form) => typeof form === "string" && form.trim())
        .slice(0, MAX_SIMILE_FORMS_PER_LIST);
      const found = formLineMatches(core, forms);
      const plainForms = Array.isArray(declared?.plainForms)
        ? declared.plainForms.filter(
            (form) => typeof form === "string" && form.trim(),
          )
        : [];
      const plainFound = formLineMatches(core, plainForms);
      const sideStatus = (
        stated: string | undefined,
      ): SimileDeclaredReading["tenorStatus"] => {
        const label = cleanLabel(stated);
        if (!label) return "not-stated";
        const sideFound = formLineMatches(core, [label]);
        if (
          sideFound.writtenIndices.some((i) =>
            found.writtenIndices.some(
              (j) => Math.abs(i - j) <= core.parsed.lineWindow,
            ),
          )
        ) {
          return "nearby";
        }
        return sideFound.writtenIndices.length > 0 ? "elsewhere" : "absent";
      };
      const nearbySignalIds = uniqueInOrder(
        allOccurrences(core)
          .filter((o) =>
            found.writtenIndices.some(
              (i) => Math.abs(o.writtenIndex - i) <= core.parsed.lineWindow,
            ),
          )
          .map((o) => o.signalId),
      );
      const nearbyVehicleHeadWords = uniqueInOrder(
        core.constructions
          .filter((c) =>
            found.writtenIndices.some(
              (i) => Math.abs(c.writtenIndex - i) <= core.parsed.lineWindow,
            ),
          )
          .map((c) => c.vehicleHeadWord),
      );
      const statedKind =
        declared?.kind && getSimileKind(declared.kind) ? declared.kind : null;
      const statedKindPresent =
        statedKind === null
          ? null
          : core.constructions.some(
              (c) =>
                c.kind === statedKind &&
                !c.negated &&
                found.writtenIndices.some(
                  (i) => Math.abs(c.writtenIndex - i) <= core.parsed.lineWindow,
                ),
            );
      return {
        name,
        forms,
        status: found.writtenIndices.length > 0 ? "present" : "absent",
        writtenIndices: found.writtenIndices,
        displayForms: found.displayForms,
        nearbySignalIds,
        nearbyVehicleHeadWords,
        plainStatus:
          plainForms.length === 0
            ? "not-stated"
            : plainFound.writtenIndices.length > 0
              ? "present"
              : "absent",
        plainWrittenIndices: plainFound.writtenIndices,
        tenorStatus: sideStatus(declared?.tenor),
        vehicleStatus: sideStatus(declared?.vehicle),
        statedKind,
        statedKindPresent,
        evidence:
          found.writtenIndices.length > 0
            ? `Declared wording ${found.displayForms.map((f) => `"${f}"`).join(", ")} stands on written line(s) ${found.writtenIndices.map((i) => i + 1).join(", ")}.`
            : `Declared wording ${forms.map((f) => `"${f}"`).join(", ") || "(none stated)"} does not stand on the page at that wording.`,
        counterReading:
          "A declaration is read at the wording stated: a likeness carried in other words, or in scene and structure alone, reads as absent here, and that absence describes the wording, not the intention.",
      };
    },
  );

  const declaredLineSet = new Set(readings.flatMap((r) => r.writtenIndices));
  const declaredPairs = core.parsed.declared
    .map((declared) => ({
      tenor: cleanLabel(declared?.tenor)?.toLowerCase() ?? null,
      vehicle: cleanLabel(declared?.vehicle)?.toLowerCase() ?? null,
    }))
    .filter((pair) => pair.tenor && pair.vehicle);
  const undeclaredWrittenIndices = instanceLineIndices(core).filter(
    (writtenIndex) => {
      if (declaredLineSet.has(writtenIndex)) return false;
      const constructions = core.constructions.filter(
        (c) => c.writtenIndex === writtenIndex,
      );
      return !constructions.some((construction) =>
        declaredPairs.some(
          (pair) =>
            construction.tenorWording?.toLowerCase().includes(pair.tenor as string) &&
            construction.vehicleWording
              ?.toLowerCase()
              .includes(pair.vehicle as string),
        ),
      );
    },
  );
  const notes: string[] = [];
  if (readings.length === 0) {
    notes.push(
      "No comparison was declared for this reading; candidate instances stand as the page words them, with no stated design beside them.",
    );
  }
  if (undeclaredWrittenIndices.length > 0 && readings.length > 0) {
    notes.push(
      `${undeclaredWrittenIndices.length} candidate instance(s) meet none of the declared wordings; they stand as comparisons the page carries beyond the stated design.`,
    );
  }
  return {
    declaredCount: readings.length,
    presentCount: readings.filter((r) => r.status === "present").length,
    absentCount: readings.filter((r) => r.status === "absent").length,
    readings,
    undeclaredInstanceCount: undeclaredWrittenIndices.length,
    undeclaredWrittenIndices,
    notes,
  };
}

export function analyzeDeclaredSimiles(
  input: SimileDepthInput,
): SimileDeclared {
  return declaredFromCore(coreFor(input));
}

/* ------------------------------------------------------------------ */
/* System and shapes                                                   */
/* ------------------------------------------------------------------ */

export interface SimileMeeting {
  kinds: [SimileSignalKind, SimileSignalKind];
  lineCount: number;
  writtenIndices: number[];
}

export interface SimileThird {
  third: 0 | 1 | 2;
  writtenLineCount: number;
  instanceCount: number;
  constructionCount: number;
}

export interface SimileReturn {
  id: string;
  occurrenceCount: number;
  firstWrittenIndex: number;
  lastWrittenIndex: number;
  longestAbsenceLines: number;
}

export interface SimileSystem {
  presentKinds: SimileSignalKind[];
  meetings: SimileMeeting[];
  meetingCount: number;
  groups: SimileSignalKind[][];
  isolatedKinds: SimileSignalKind[];
  thirds: SimileThird[];
  stanzaInstanceCounts: { stanzaIndex: number; instanceCount: number }[];
  returningSignals: SimileReturn[];
  returningVehicles: SimileReturn[];
  returningTenors: SimileReturn[];
  kindSuccession: {
    from: SimileSignalKind;
    to: SimileSignalKind;
    count: number;
  }[];
  crowdedLine: { writtenIndex: number; constructionCount: number } | null;
  notes: string[];
}

function returnsFor(
  entries: readonly { id: string | null; writtenIndex: number }[],
): SimileReturn[] {
  const byId = new Map<string, number[]>();
  for (const entry of entries) {
    if (!entry.id) continue;
    const list = byId.get(entry.id) ?? [];
    list.push(entry.writtenIndex);
    byId.set(entry.id, list);
  }
  return [...byId.entries()]
    .filter(([, indices]) => indices.length >= 2)
    .map(([id, indices]) => {
      const sorted = [...indices].sort((a, b) => a - b);
      let longestAbsence = 0;
      for (let i = 1; i < sorted.length; i += 1) {
        longestAbsence = Math.max(
          longestAbsence,
          sorted[i] - sorted[i - 1] - 1,
        );
      }
      return {
        id,
        occurrenceCount: sorted.length,
        firstWrittenIndex: sorted[0],
        lastWrittenIndex: sorted[sorted.length - 1],
        longestAbsenceLines: longestAbsence,
      };
    })
    .sort(
      (a, b) =>
        b.occurrenceCount - a.occurrenceCount ||
        a.firstWrittenIndex - b.firstWrittenIndex ||
        a.id.localeCompare(b.id),
    )
    .slice(0, MAX_SIMILE_GROUPS_LISTED);
}

function systemFromCore(core: Core): SimileSystem {
  const live = core.constructions.filter((c) => !c.negated);
  const presentKinds = SIMILE_KIND_IDS.filter((kindId) =>
    live.some((c) => c.kind === kindId),
  );
  const kindsByLine = new Map<number, Set<SimileSignalKind>>();
  for (const construction of live) {
    const set = kindsByLine.get(construction.writtenIndex) ?? new Set();
    set.add(construction.kind);
    kindsByLine.set(construction.writtenIndex, set);
  }
  const meetings: SimileMeeting[] = [];
  for (let a = 0; a < presentKinds.length; a += 1) {
    for (let b = a + 1; b < presentKinds.length; b += 1) {
      const writtenIndices = [...kindsByLine.entries()]
        .filter(
          ([, kinds]) => kinds.has(presentKinds[a]) && kinds.has(presentKinds[b]),
        )
        .map(([index]) => index)
        .sort((x, y) => x - y);
      if (writtenIndices.length > 0) {
        meetings.push({
          kinds: [presentKinds[a], presentKinds[b]],
          lineCount: writtenIndices.length,
          writtenIndices,
        });
      }
    }
  }
  meetings.sort(
    (a, b) =>
      b.lineCount - a.lineCount ||
      (a.writtenIndices[0] ?? 0) - (b.writtenIndices[0] ?? 0),
  );

  // Connected groups of meeting kinds; isolated kinds stand alone.
  const neighbours = new Map<SimileSignalKind, Set<SimileSignalKind>>();
  for (const kindId of presentKinds) neighbours.set(kindId, new Set());
  for (const meeting of meetings) {
    neighbours.get(meeting.kinds[0])?.add(meeting.kinds[1]);
    neighbours.get(meeting.kinds[1])?.add(meeting.kinds[0]);
  }
  const visited = new Set<SimileSignalKind>();
  const groups: SimileSignalKind[][] = [];
  const isolatedKinds: SimileSignalKind[] = [];
  for (const kindId of presentKinds) {
    if (visited.has(kindId)) continue;
    const group: SimileSignalKind[] = [];
    const queue = [kindId];
    while (queue.length > 0) {
      const current = queue.shift() as SimileSignalKind;
      if (visited.has(current)) continue;
      visited.add(current);
      group.push(current);
      for (const next of neighbours.get(current) ?? []) queue.push(next);
    }
    const ordered = SIMILE_KIND_IDS.filter((id) => group.includes(id));
    if (ordered.length === 1) isolatedKinds.push(ordered[0]);
    else groups.push(ordered);
  }

  const lineCount = core.parsed.lines.length;
  const thirds: SimileThird[] = ([0, 1, 2] as const).map((third) => {
    const inThird = (index: number) =>
      lineCount === 0
        ? false
        : Math.min(2, Math.floor((index * 3) / lineCount)) === third;
    return {
      third,
      writtenLineCount: core.parsed.lines.filter((line) =>
        inThird(line.writtenIndex),
      ).length,
      instanceCount: instanceLineIndices(core).filter(inThird).length,
      constructionCount: core.constructions.filter((c) =>
        inThird(c.writtenIndex),
      ).length,
    };
  });

  const stanzaIndices = uniqueInOrder(
    core.parsed.lines.map((line) => String(line.stanzaIndex)),
  ).map(Number);
  const stanzaInstanceCounts = stanzaIndices.map((stanzaIndex) => ({
    stanzaIndex,
    instanceCount: new Set(
      core.constructions
        .filter((c) => c.stanzaIndex === stanzaIndex)
        .map((c) => c.writtenIndex),
    ).size,
  }));

  const successionMap = new Map<string, number>();
  const orderedLive = [...live].sort(
    (a, b) => a.writtenIndex - b.writtenIndex || a.tokenIndex - b.tokenIndex,
  );
  for (let i = 1; i < orderedLive.length; i += 1) {
    const key = `${orderedLive[i - 1].kind}\u0000${orderedLive[i].kind}`;
    successionMap.set(key, (successionMap.get(key) ?? 0) + 1);
  }
  const kindSuccession = [...successionMap.entries()]
    .map(([key, count]) => {
      const [from, to] = key.split("\u0000") as [SimileSignalKind, SimileSignalKind];
      return { from, to, count };
    })
    .sort((a, b) => b.count - a.count || a.from.localeCompare(b.from));

  let crowdedLine: SimileSystem["crowdedLine"] = null;
  for (const writtenIndex of instanceLineIndices(core)) {
    const constructionCount = core.constructions.filter(
      (c) => c.writtenIndex === writtenIndex,
    ).length;
    if (!crowdedLine || constructionCount > crowdedLine.constructionCount) {
      crowdedLine = { writtenIndex, constructionCount };
    }
  }

  const notes: string[] = [];
  if (meetings.length > MAX_SIMILE_MEETINGS_LISTED) {
    notes.push(
      `${meetings.length - MAX_SIMILE_MEETINGS_LISTED} further kind meeting(s) stand past the listing cap; the meeting count stays exact.`,
    );
  }
  if (presentKinds.length > 0 && meetings.length === 0) {
    notes.push(
      "No two construction kinds share a written line; each kind stands in its own lines, which is a shape in itself.",
    );
  }
  return {
    presentKinds,
    meetings: meetings.slice(0, MAX_SIMILE_MEETINGS_LISTED),
    meetingCount: meetings.length,
    groups,
    isolatedKinds,
    thirds,
    stanzaInstanceCounts,
    returningSignals: returnsFor(
      core.constructions.map((c) => ({
        id: c.signalId,
        writtenIndex: c.writtenIndex,
      })),
    ),
    returningVehicles: returnsFor(
      core.constructions.map((c) => ({
        id: c.vehicleHeadWord,
        writtenIndex: c.writtenIndex,
      })),
    ),
    returningTenors: returnsFor(
      core.constructions.map((c) => ({
        id: c.tenorHeadWord,
        writtenIndex: c.writtenIndex,
      })),
    ),
    kindSuccession,
    crowdedLine,
    notes,
  };
}

export function analyzeSimileSystem(input: SimileDepthInput): SimileSystem {
  return systemFromCore(coreFor(input));
}

export type SimileShapeId =
  | "single-simile"
  | "like-led-piece"
  | "as-led-piece"
  | "returning-vehicle"
  | "vehicle-field-system"
  | "mixed-constructions"
  | "hypothetical-analogy"
  | "proportional-analogy"
  | "negative-simile"
  | "framed-comparison"
  | "late-simile"
  | "refrain-simile"
  | "voices-split-by-kind"
  | "literal-fences-only"
  | "declared-instance-absent"
  | "candidate-nobody-declared"
  | "no-catalogued-signal";

export interface SimileShape {
  id: SimileShapeId;
  name: string;
  /** The exact operational rule a match satisfies. */
  definition: string;
  provenance: Provenance;
}

const SHAPE_ROWS: readonly (readonly [SimileShapeId, string, string])[] = [
  ["single-simile", "Single simile", "Exactly one candidate instance stands in the piece."],
  ["like-led-piece", "Like-led piece", "At least two unnegated constructions stand, and every one is a like-construction."],
  ["as-led-piece", "As-led piece", "At least two unnegated constructions stand, and every one is an as-construction."],
  ["returning-vehicle", "Returning vehicle", "One vehicle head word stands in constructions on at least two written lines with at least one written line between its first and last standing."],
  ["vehicle-field-system", "Vehicle-field system", "At least three unnegated constructions draw their vehicle head word from one catalogued field."],
  ["mixed-constructions", "Mixed constructions", "At least one like-construction and at least one as-construction stand unnegated in the piece."],
  ["hypothetical-analogy", "Hypothetical analogy", "At least one unnegated construction carries the hypothetical stance (\"as if\", \"as though\", \"think of … as\")."],
  ["proportional-analogy", "Proportional analogy", "At least one unnegated proportional construction (\"is to … as\") stands in the piece."],
  ["negative-simile", "Negative simile", "At least one construction carries the negating stance (\"nothing like\", \"not like\", \"unlike\")."],
  ["framed-comparison", "Framed comparison", "At least one unnegated construction carries a hedge or intensifying stance, or a framing occurrence stands within the stated line window of a construction."],
  ["late-simile", "Late simile", "At least one candidate instance stands, and every candidate instance stands in the final third of the written lines."],
  ["refrain-simile", "Refrain simile", "One signal and vehicle head word pair stands in constructions on at least three written lines."],
  ["voices-split-by-kind", "Voices split by kind", "At least two labelled voices carry unnegated constructions, and no construction kind is carried by more than one of those voices."],
  ["literal-fences-only", "Literal fences only", "At least one literal use of \"like\" or \"as\" was fenced, and no comparison construction stands in the piece."],
  ["declared-instance-absent", "Declared instance absent", "At least one declared comparison does not stand on the page at its stated wording."],
  ["candidate-nobody-declared", "Candidate nobody declared", "At least one comparison was declared, and at least one candidate instance meets none of the declared wordings."],
  ["no-catalogued-signal", "No catalogued signal", "Written lines stand in the piece and no catalogued signal occurrence stands among them."],
];

export const SIMILE_SHAPES: readonly SimileShape[] = SHAPE_ROWS.map(
  ([id, name, definition]) => ({
    id,
    name,
    definition,
    provenance: SIMILE_CATALOG_PROVENANCE,
  }),
);

export const SIMILE_SHAPE_IDS: readonly SimileShapeId[] = SIMILE_SHAPES.map(
  (shape) => shape.id,
);

export function getSimileShape(id: string): SimileShape | null {
  return SIMILE_SHAPES.find((shape) => shape.id === id) ?? null;
}

export interface SimileShapeMatch {
  shapeId: SimileShapeId;
  name: string;
  definition: string;
  reasons: string[];
  writtenIndices: number[];
  signalIds: string[];
  vehicleHeadWords: string[];
}

export interface SimileShapes {
  matchCount: number;
  matches: SimileShapeMatch[];
  notes: string[];
}

function shapesFromCore(core: Core): SimileShapes {
  const matches: SimileShapeMatch[] = [];
  const live = core.constructions.filter((c) => !c.negated);
  const instanceIndices = instanceLineIndices(core);
  const lineCount = core.parsed.lines.length;
  const declared = declaredFromCore(core);
  const framing = framingFromCore(core);

  const add = (
    shapeId: SimileShapeId,
    reasons: string[],
    writtenIndices: number[],
    signalIds: string[] = [],
    vehicleHeadWords: string[] = [],
  ) => {
    const shape = getSimileShape(shapeId) as SimileShape;
    matches.push({
      shapeId,
      name: shape.name,
      definition: shape.definition,
      reasons,
      writtenIndices: [...new Set(writtenIndices)].sort((a, b) => a - b),
      signalIds: uniqueInOrder(signalIds),
      vehicleHeadWords: uniqueInOrder(vehicleHeadWords),
    });
  };

  if (instanceIndices.length === 1) {
    add(
      "single-simile",
      [`One candidate instance stands, on written line ${instanceIndices[0] + 1}.`],
      instanceIndices,
      core.constructions.map((c) => c.signalId),
      core.constructions.map((c) => c.vehicleHeadWord ?? ""),
    );
  }
  if (
    live.length >= 2 &&
    live.every((c) => c.kind === "like-construction")
  ) {
    add(
      "like-led-piece",
      [`${live.length} unnegated construction(s) stand, every one a like-construction.`],
      live.map((c) => c.writtenIndex),
      live.map((c) => c.signalId),
    );
  }
  if (live.length >= 2 && live.every((c) => c.kind === "as-construction")) {
    add(
      "as-led-piece",
      [`${live.length} unnegated construction(s) stand, every one an as-construction.`],
      live.map((c) => c.writtenIndex),
      live.map((c) => c.signalId),
    );
  }
  const returningVehicles = returnsFor(
    core.constructions.map((c) => ({
      id: c.vehicleHeadWord,
      writtenIndex: c.writtenIndex,
    })),
  ).filter((entry) => entry.lastWrittenIndex - entry.firstWrittenIndex >= 2);
  if (returningVehicles.length > 0) {
    add(
      "returning-vehicle",
      returningVehicles.map(
        (entry) =>
          `Vehicle "${entry.id}" stands ${entry.occurrenceCount} time(s), first on written line ${entry.firstWrittenIndex + 1} and last on written line ${entry.lastWrittenIndex + 1}.`,
      ),
      returningVehicles.flatMap((entry) => [
        entry.firstWrittenIndex,
        entry.lastWrittenIndex,
      ]),
      [],
      returningVehicles.map((entry) => entry.id),
    );
  }
  const fieldCounts = SIMILE_VEHICLE_FIELDS.map((field) => ({
    field,
    constructions: live.filter((c) => c.vehicleField === field),
  })).filter((row) => row.constructions.length >= 3);
  if (fieldCounts.length > 0) {
    add(
      "vehicle-field-system",
      fieldCounts.map(
        (row) =>
          `${row.constructions.length} unnegated construction(s) draw their vehicle from the ${row.field} field.`,
      ),
      fieldCounts.flatMap((row) =>
        row.constructions.map((c) => c.writtenIndex),
      ),
      fieldCounts.flatMap((row) =>
        row.constructions.map((c) => c.signalId),
      ),
      fieldCounts.flatMap((row) =>
        row.constructions.map((c) => c.vehicleHeadWord ?? ""),
      ),
    );
  }
  const hasLike = live.some((c) => c.kind === "like-construction");
  const hasAs = live.some((c) => c.kind === "as-construction");
  if (hasLike && hasAs) {
    add(
      "mixed-constructions",
      [
        `${live.filter((c) => c.kind === "like-construction").length} like-construction(s) and ${live.filter((c) => c.kind === "as-construction").length} as-construction(s) stand unnegated.`,
      ],
      live
        .filter(
          (c) => c.kind === "like-construction" || c.kind === "as-construction",
        )
        .map((c) => c.writtenIndex),
    );
  }
  const hypothetical = live.filter((c) => c.stance === "hypothetical");
  if (hypothetical.length > 0) {
    add(
      "hypothetical-analogy",
      hypothetical.map(
        (c) =>
          `"${c.displayForm}" stands on written line ${c.writtenIndex + 1} with vehicle wording "${c.vehicleWording ?? ""}".`,
      ),
      hypothetical.map((c) => c.writtenIndex),
      hypothetical.map((c) => c.signalId),
    );
  }
  const proportional = live.filter((c) => c.signalId === "proportional");
  if (proportional.length > 0) {
    add(
      "proportional-analogy",
      proportional.map(
        (c) =>
          `A proportional frame stands on written line ${c.writtenIndex + 1}: tenor wording "${c.tenorWording ?? ""}", vehicle wording "${c.vehicleWording ?? ""}".`,
      ),
      proportional.map((c) => c.writtenIndex),
      ["proportional"],
    );
  }
  const negating = core.constructions.filter((c) => c.stance === "negating");
  if (negating.length > 0) {
    add(
      "negative-simile",
      negating.map(
        (c) =>
          `"${c.displayForm}" stands on written line ${c.writtenIndex + 1} against vehicle wording "${c.vehicleWording ?? ""}".`,
      ),
      negating.map((c) => c.writtenIndex),
      negating.map((c) => c.signalId),
    );
  }
  const stanceFramed = live.filter(
    (c) => c.stance === "hedge" || c.stance === "intensifying",
  );
  if (stanceFramed.length > 0 || framing.framingNearConstructionCount > 0) {
    const reasons = stanceFramed.map(
      (c) =>
        `"${c.displayForm}" on written line ${c.writtenIndex + 1} carries the ${c.stance} stance.`,
    );
    if (framing.framingNearConstructionCount > 0) {
      reasons.push(
        `${framing.framingNearConstructionCount} framing occurrence(s) stand within ${framing.lineWindow} line(s) of a construction.`,
      );
    }
    add(
      "framed-comparison",
      reasons,
      stanceFramed.map((c) => c.writtenIndex),
      stanceFramed.map((c) => c.signalId),
    );
  }
  if (
    instanceIndices.length > 0 &&
    lineCount >= 3 &&
    instanceIndices.every(
      (index) => Math.min(2, Math.floor((index * 3) / lineCount)) === 2,
    )
  ) {
    add(
      "late-simile",
      [
        `Every candidate instance stands in the final third, on written line(s) ${instanceIndices.map((i) => i + 1).join(", ")}.`,
      ],
      instanceIndices,
    );
  }
  const refrainMap = new Map<string, SimileConstruction[]>();
  for (const construction of core.constructions) {
    if (!construction.vehicleHeadWord) continue;
    const key = `${construction.signalId}\u0000${construction.vehicleHeadWord}`;
    const list = refrainMap.get(key) ?? [];
    list.push(construction);
    refrainMap.set(key, list);
  }
  const refrains = [...refrainMap.values()].filter(
    (list) => new Set(list.map((c) => c.writtenIndex)).size >= 3,
  );
  if (refrains.length > 0) {
    add(
      "refrain-simile",
      refrains.map(
        (list) =>
          `Signal "${list[0].signalId}" with vehicle "${list[0].vehicleHeadWord}" stands on ${new Set(list.map((c) => c.writtenIndex)).size} written lines.`,
      ),
      refrains.flatMap((list) => list.map((c) => c.writtenIndex)),
      refrains.map((list) => list[0].signalId),
      refrains.map((list) => list[0].vehicleHeadWord ?? ""),
    );
  }
  const voiceKinds = new Map<string, Set<SimileSignalKind>>();
  for (const construction of live) {
    if (!construction.voice) continue;
    const set = voiceKinds.get(construction.voice) ?? new Set();
    set.add(construction.kind);
    voiceKinds.set(construction.voice, set);
  }
  if (voiceKinds.size >= 2) {
    const kindVoices = new Map<SimileSignalKind, string[]>();
    for (const [voice, kinds] of voiceKinds) {
      for (const kindId of kinds) {
        const list = kindVoices.get(kindId) ?? [];
        list.push(voice);
        kindVoices.set(kindId, list);
      }
    }
    if ([...kindVoices.values()].every((voices) => voices.length === 1)) {
      add(
        "voices-split-by-kind",
        [...voiceKinds.entries()].map(
          ([voice, kinds]) =>
            `Voice "${voice}" carries ${[...kinds].join(", ")} and no other labelled voice carries those kinds.`,
        ),
        live.filter((c) => c.voice).map((c) => c.writtenIndex),
      );
    }
  }
  if (core.literalUses.length > 0 && core.constructions.length === 0) {
    add(
      "literal-fences-only",
      [
        `${core.literalUses.length} literal use(s) were fenced (${uniqueInOrder(core.literalUses.map((use) => use.fence)).join(", ")}) and no comparison construction stands.`,
      ],
      core.literalUses.map((use) => use.writtenIndex),
    );
  }
  const absentDeclared = declared.readings.filter((r) => r.status === "absent");
  if (absentDeclared.length > 0) {
    add(
      "declared-instance-absent",
      absentDeclared.map(
        (r) =>
          `Declared "${r.name}" does not stand on the page at its stated wording.`,
      ),
      [],
    );
  }
  if (declared.declaredCount > 0 && declared.undeclaredInstanceCount > 0) {
    add(
      "candidate-nobody-declared",
      [
        `${declared.undeclaredInstanceCount} candidate instance(s) meet none of the declared wordings, on written line(s) ${declared.undeclaredWrittenIndices.map((i) => i + 1).join(", ")}.`,
      ],
      declared.undeclaredWrittenIndices,
    );
  }
  if (lineCount > 0 && allOccurrences(core).length === 0) {
    add(
      "no-catalogued-signal",
      [
        `${lineCount} written line(s) stand and no catalogued comparison signal stands among them at the wordings this reading knows.`,
      ],
      [],
    );
  }

  return {
    matchCount: matches.length,
    matches,
    notes: [
      "Shape matches are exact readings of the stated rules, offered as architectures to recognise or refuse; a piece can match several shapes, or none, without either saying how it should be built.",
    ],
  };
}

export function analyzeSimileShapes(input: SimileDepthInput): SimileShapes {
  return shapesFromCore(coreFor(input));
}

/* ------------------------------------------------------------------ */
/* Aggregate and Markdown                                              */
/* ------------------------------------------------------------------ */

export interface SimileDepthAnalysis {
  version: string;
  inventory: SimileInventory;
  instances: SimileInstances;
  tenorVehicle: SimileTenorVehicle;
  framing: SimileFraming;
  declared: SimileDeclared;
  system: SimileSystem;
  shapes: SimileShapes;
  assumptions: string[];
  notes: string[];
}

export function analyzeSimileDepth(
  input: SimileDepthInput,
): SimileDepthAnalysis {
  const core = coreFor(input);
  const inventory = inventoryFromCore(core);
  const instances = instancesFromCore(core);
  const tenorVehicle = tenorVehicleFromCore(core);
  const framing = framingFromCore(core);
  const declared = declaredFromCore(core);
  const system = systemFromCore(core);
  const shapes = shapesFromCore(core);
  const assumptions = [
    "Comparison constructions are candidates read from marker wording after the literal fences have had their say; the fences and shapes state their rules, and the writer's reading of any line stands over them.",
    `Tenor and vehicle wording spans are read inside a ${core.parsed.spanWindowWords}-word window either side of the marker, stopping at clause punctuation; head words and fields follow the authored vehicle catalog.`,
    `Framing reads as standing beside a comparison inside ${core.parsed.lineWindow} neighbouring written line(s).`,
    "Unlabelled lines are never assigned a guessed voice or section.",
    "Counts describe where comparison wording stands and what it sets beside what; no count here says whether a likeness is intended or lands.",
  ];
  const notes = uniqueInOrder([
    ...inventory.notes,
    ...instances.notes,
    ...tenorVehicle.notes,
    ...framing.notes,
    ...declared.notes,
    ...system.notes,
    ...shapes.notes,
  ]);
  return {
    version: SIMILE_DEPTH_VERSION,
    inventory,
    instances,
    tenorVehicle,
    framing,
    declared,
    system,
    shapes,
    assumptions,
    notes,
  };
}

export interface SimileMarkdownOptions {
  title?: string;
}

function escapeCell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

export function renderSimileDepthMarkdown(
  analysis: SimileDepthAnalysis,
  options: SimileMarkdownOptions = {},
): string {
  const title = cleanLabel(options.title) ?? "Simile depth";
  const lines: string[] = [
    `# ${escapeCell(title)}`,
    "",
    `${analysis.inventory.writtenLineCount} written line(s), ${analysis.inventory.stanzaCount} stanza(s), ${analysis.inventory.wordCount} word(s). ${analysis.inventory.constructionCount} comparison construction(s) on ${analysis.inventory.instanceCount} candidate instance line(s); ${analysis.inventory.framingOccurrenceCount} framing occurrence(s); ${analysis.inventory.literalUseCount} literal use(s) fenced off from the comparison reading.`,
    "",
    "## Signal inventory",
    "",
  ];
  if (analysis.inventory.signals.length === 0) {
    lines.push("No catalogued comparison signal stands in the piece.");
  } else {
    lines.push(
      "| Signal | Kind | Stance | Occurrences | First line | Last line | Vehicle head words |",
      "| --- | --- | --- | ---: | ---: | ---: | --- |",
    );
    for (const signal of analysis.inventory.signals) {
      lines.push(
        `| ${escapeCell(signal.name)} | ${signal.kind} | ${signal.stance} | ${signal.occurrenceCount} | ${signal.firstWrittenIndex + 1} | ${signal.lastWrittenIndex + 1} | ${escapeCell(signal.vehicleHeadWords.join(", ") || "—")} |`,
      );
    }
  }
  lines.push("", "## Literal uses fenced off", "");
  if (analysis.inventory.literalUses.length === 0) {
    lines.push("No literal use of \"like\" or \"as\" was fenced in this reading.");
  } else {
    lines.push(
      "| Wording | Fence | Line |",
      "| --- | --- | ---: |",
    );
    for (const use of analysis.inventory.literalUses) {
      lines.push(
        `| ${escapeCell(use.displayForm)} | ${use.fence} | ${use.writtenIndex + 1} |`,
      );
    }
    if (analysis.inventory.omittedLiteralUseCount > 0) {
      lines.push(
        "",
        `${analysis.inventory.omittedLiteralUseCount} further literal use(s) stand past the listing cap; the literal count stays exact.`,
      );
    }
  }
  lines.push("", "## Candidate instances", "");
  if (analysis.instances.instances.length === 0) {
    lines.push("No candidate instance stands in the piece.");
  } else {
    lines.push(
      "| Line | Shape | Markers | Tenor heads | Vehicle heads | Grounds |",
      "| ---: | --- | --- | --- | --- | --- |",
    );
    for (const instance of analysis.instances.instances) {
      lines.push(
        `| ${instance.writtenIndex + 1} | ${instance.shape} | ${escapeCell(instance.displayForms.join(", "))} | ${escapeCell(instance.tenorHeadWords.join(", ") || "—")} | ${escapeCell(instance.vehicleHeadWords.join(", ") || "—")} | ${escapeCell(instance.groundWordings.join(", ") || "—")} |`,
      );
    }
  }
  lines.push("", "## Tenor and vehicle as wording", "");
  if (analysis.tenorVehicle.constructions.length === 0) {
    lines.push("No comparison construction stands to read tenor and vehicle wording from.");
  } else {
    lines.push(
      "| Line | Marker | Tenor wording | Vehicle wording | Ground | Fields |",
      "| ---: | --- | --- | --- | --- | --- |",
    );
    for (const construction of analysis.tenorVehicle.constructions) {
      lines.push(
        `| ${construction.writtenIndex + 1} | ${escapeCell(construction.displayForm)} | ${escapeCell(construction.tenorWording ?? "—")} | ${escapeCell(construction.vehicleWording ?? "—")} | ${escapeCell(construction.groundWording ?? "—")} | ${construction.tenorField ?? "unknown"} / ${construction.vehicleField ?? "unknown"} (${construction.fieldRelation}) |`,
      );
    }
  }
  lines.push(
    "",
    "## Framing and voice",
    "",
    `${analysis.framing.framingOccurrenceCount} framing occurrence(s); stance counts across constructions and framing: hedge ${analysis.framing.hedgeCount}, intensifying ${analysis.framing.intensifyingCount}, hypothetical ${analysis.framing.hypotheticalCount}, negating ${analysis.framing.negatingCount}; ${analysis.framing.framingNearConstructionCount} framing occurrence(s) stand near a construction inside ${analysis.framing.lineWindow} line(s).`,
  );
  for (const voice of analysis.framing.voices) {
    lines.push(
      `- Voice "${escapeCell(voice.label)}": ${voice.constructionCount} construction(s), ${voice.framingCount} framing occurrence(s), vehicle fields ${voice.vehicleFields.join(", ") || "none"}.`,
    );
  }
  for (const section of analysis.framing.sections) {
    lines.push(
      `- Section "${escapeCell(section.label)}": ${section.constructionCount} construction(s), ${section.framingCount} framing occurrence(s).`,
    );
  }
  lines.push("", "## Declared instances", "");
  if (analysis.declared.readings.length === 0) {
    lines.push("No comparison was declared for this reading.");
  } else {
    lines.push(
      "| Declared | Status | Lines | Plainer wording | Tenor | Vehicle |",
      "| --- | --- | --- | --- | --- | --- |",
    );
    for (const reading of analysis.declared.readings) {
      lines.push(
        `| ${escapeCell(reading.name)} | ${reading.status} | ${reading.writtenIndices.map((i) => i + 1).join(", ") || "—"} | ${reading.plainStatus} | ${reading.tenorStatus} | ${reading.vehicleStatus} |`,
      );
    }
    lines.push(
      "",
      `${analysis.declared.undeclaredInstanceCount} candidate instance(s) meet none of the declared wordings.`,
    );
  }
  lines.push("", "## Named shapes", "");
  if (analysis.shapes.matches.length === 0) {
    lines.push("No named shape matches the piece at the stated rules.");
  } else {
    for (const match of analysis.shapes.matches) {
      lines.push(`- **${match.shapeId}** — ${match.definition}`);
      for (const reason of match.reasons) lines.push(`  - ${reason}`);
    }
  }
  lines.push("", "## Assumptions", "");
  for (const assumption of analysis.assumptions) lines.push(`- ${assumption}`);
  lines.push("", "## Notes", "");
  for (const note of analysis.notes) lines.push(`- ${note}`);
  lines.push("");
  return lines.join("\n");
}
