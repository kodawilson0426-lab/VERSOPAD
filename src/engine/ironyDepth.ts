// Irony depth analyzer (wave 25, lane 2; the gap between what
// is said or expected and what is meant or happens, read only
// where the page leaves observable wording on both sides of
// the gap — descriptive readings in the engine's §4.0 spirit).
//
// Neighbouring modules already read nearby ground, and this
// one is careful not to re-read it:
//   - engine/toneDepth.ts reads attitude families, including a
//     wry candidate family (obviously, whatever, surely). It
//     counts those words as tone. This module asks the
//     question tone leaves open: what stands beside the wry
//     or praising word — a mishap, a reversal, an expectation
//     the next line undoes — and does the same praise return
//     later in changed company?
//   - engine/paradoxDepth.ts reads both poles of a contrary
//     asserted at once. Irony needs no contrary pair: "great,
//     the car is broken" asserts nothing contradictory; the
//     gap is between the appraisal and the circumstance, and
//     that pairing is read here.
//   - story/revealDepth.ts measures dramatic irony as
//     knowledge timing — the audience holding a fact sections
//     before a character does. This module reads only the
//     wording that often carries that gap on the page
//     ("little did he know", "unaware", "all the while") and
//     never claims to know who knows what.
//   - engine/rhetoric.ts reads figures of arrangement and
//     contradiction (antithesis, oxymoron, litotes). A set
//     ironic formula ("yeah right", "just what I needed")
//     is read here as a candidate moment in its own right,
//     with the circumstance wording around it named.
//   - engine/voiceDepth.ts reads who is speaking. Here voice
//     and section are carriers only: which voice holds the
//     praise, which holds the mishap, and whether the two
//     sides of one gap are ever given to the same voice.
// This module asks the irony questions those leave open, over
// lines that may carry a voice label, a section, and a stanza
// position:
//   - signal inventory: which catalogued irony signals the
//     page carries — praise, gratitude, certainty,
//     expectation, mishap, reversal, understatement,
//     dismissal, fate, knowledge-gap wording, and set
//     formulas — how each is worded, negated, quoted, or
//     emphasised, and where each first and last stands, with
//     the writer's own signals added and any signal removable;
//   - candidate moments: every place an anchor signal
//     (praise, gratitude, certainty, expectation,
//     understatement, dismissal, fate, knowledge-gap wording,
//     or a set formula) stands within a stated line window of
//     a complementary signal (usually mishap or reversal
//     wording), read for which side arrives first, the line
//     distance, punctuation cues, quotation, target wording
//     nearby, and whether the lines share a stanza, a voice,
//     and a section. A set formula with no complement in the
//     own line still stands as a candidate on its own wording;
//   - voice and target: which voices and sections carry which
//     signals and moments, whether anchor and complement
//     share a voice, and whom the wording near an anchor
//     points at — the self, an addressed you, a third person,
//     fate or the universe, or a named candidate — read from
//     pronoun and capitalisation shape within a stated word
//     window;
//   - echo and return: signals that come back, praise whose
//     company changes between standings (first with no mishap
//     near, later with one — or the reverse), exact lines
//     that repeat carrying a signal, and the order in which
//     signal kinds succeed each other across the piece;
//   - declared irony: gaps the writer declares — the wording
//     as said, the wording as meant where they state it, and
//     the target — read against the page: where the said
//     wording stands, what signals stand near it, whether
//     the meant wording or the target wording appears at
//     all, which declarations are absent at their stated
//     wording, and which candidate moments nobody declared;
//   - system and shapes: which signal kinds meet inside a
//     line, linked groups and isolated kinds, distribution
//     across thirds and stanzas, the most crowded line, and
//     exact operational matches for irony architectures — a
//     single dry aside, a turned echo, a frame of moments, a
//     late turn, crowded signals, an expectation arc, a
//     knowledge gap, a fate reversal, self-directed and
//     quoted moments, an understatement, a formula refrain,
//     a declared irony absent, a candidate nobody declared —
//     every match listed, none declared the piece's meaning.
//
// Descriptive, not a grade: there is deliberately no score,
// rank, severity, or error field anywhere in this module. A
// piece built on one dry aside, a piece whose praise keeps
// landing beside mishaps, a piece of straight sincere praise
// with mishaps reported plainly, and a piece with no signal
// the catalog knows are each described as what they are; all
// of those shapes have long traditions behind them, from
// Socratic questioning to the deadpan aside. Counts say where
// the wording stands and what stands near it; they say
// nothing about whether a gap is intended or lands, which is
// the writer's and the reader's knowledge.
//
// Honesty rules, same as the rest of the engine: irony lives
// in a reading, not in spelling, so every moment here is a
// candidate whose reasons name the observable shape behind
// it — the anchor wording, the complement wording, their
// distance, and the cues around them. "Great, the car is
// broken" may be dry complaint, cheerful resilience, or a
// character the piece disagrees with, and each signal kind
// carries that counter-reading beside its reading. Negated
// praise ("not great") and negated mishap wording ("not
// broken") are counted in the inventory but never anchor or
// complete a moment, because the gap shape needs the wording
// standing as written. The catalog is an authored starting
// vocabulary, not a census of ironic wording: a family's or
// a trade's own dry phrase stays invisible until the writer
// adds it. Form matching gathers inflections by shared
// candidate bases, so "stranded" reads with "strand" forms
// the catalog states; where two signals overlap, the longer
// wording stands ("just great" over "great", "thanks a lot"
// over "thanks") and the shorter is not counted twice.
// Unlabelled lines are never assigned a guessed voice or
// section, and tables follow occurrence count then first
// appearance, or first appearance alone, never worth.
//
// Pure functions only: no storage, no DOM, no clock, no
// randomness.

import {
  isMotifStopWord,
  motifWordBases,
  normalizeMotifWord,
  normalizeMotifWords,
} from "./motifDepth";
import { ORIGINAL_PROVENANCE, type Provenance } from "./types";

export const IRONY_DEPTH_VERSION = "irony-depth-1";

/** Written lines read in one piece; more are counted and named. */
export const MAX_IRONY_LINES = 20_000;
/** Word tokens read in one piece; more are counted and named. */
export const MAX_IRONY_WORDS = 200_000;
/** Present signals listed; the present count stays exact. */
export const MAX_IRONY_SIGNALS_LISTED = 24;
/** Moments listed per reading; the moment count stays exact. */
export const MAX_IRONY_MOMENTS_LISTED = 24;
/** Occurrences listed per signal; the count stays exact. */
export const MAX_IRONY_OCCURRENCES_LISTED = 24;
/** Exact forms listed per signal; the form count stays exact. */
export const MAX_IRONY_FORMS_LISTED = 12;
/** Co-occurring kind rows listed; the row count stays exact. */
export const MAX_IRONY_MEETINGS_LISTED = 24;
/** Voice/section rows listed; the row count stays exact. */
export const MAX_IRONY_GROUPS_LISTED = 128;
/** Writer-added signals read; more are counted and named. */
export const MAX_ADDITIONAL_IRONY_SIGNALS = 64;
/** Declared ironies read; more are counted and named. */
export const MAX_DECLARED_IRONIES = 64;
/** Forms read per declared or writer-added wording list. */
export const MAX_IRONY_FORMS_PER_LIST = 24;
/**
 * Default neighbouring written lines across which an anchor
 * and a complement still read as one candidate moment.
 */
export const DEFAULT_IRONY_LINE_WINDOW = 1;
/** Default word window for target proximity on a line. */
export const DEFAULT_IRONY_TARGET_WINDOW_WORDS = 6;

/* ------------------------------------------------------------------ */
/* Feature catalog                                                     */
/* ------------------------------------------------------------------ */

export type IronyDepthFeatureId =
  | "signal-inventory"
  | "candidate-moments"
  | "voice-and-target"
  | "echo-and-return"
  | "declared-irony"
  | "system-and-shapes";

export interface IronyDepthFeature {
  id: IronyDepthFeatureId;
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
  version: IRONY_DEPTH_VERSION,
  note: "Original authored descriptions of standard irony shapes; no verse, examples, or wording copied from any poem or text.",
};

function feature(
  partial: Omit<IronyDepthFeature, "provenance">,
): IronyDepthFeature {
  return { ...partial, provenance: FEATURE_PROVENANCE };
}

export const IRONY_DEPTH_FEATURES: readonly IronyDepthFeature[] = [
  feature({
    id: "signal-inventory",
    name: "Signal inventory",
    tradition:
      "verbal and situational irony in lyric, song, drama, and the dry aside: praise, certainty, and expectation set against circumstance",
    definition:
      "The catalogued signals a piece carries — praise, gratitude, certainty, expectation, mishap, reversal, understatement, dismissal, fate, knowledge-gap wording, and set formulas — how each is worded, how often it stands negated, quoted, or emphasised, and where it first and last stands.",
    detection:
      "Words and phrases are matched against an authored catalog, each signal carrying its own wordings, with ordinary English inflections folded back to the listed form. Where signals overlap, the longer wording stands and the shorter is not counted again. Negation is read from wording just before the signal; quotation and emphasis from the marks around it.",
    limits:
      "The catalog is a starting vocabulary, not a census of dry wording: a private family phrase or a trade's own aside stays invisible until the writer adds it. A listed word also stands in sincere uses (\"a lovely garden\"), so the inventory describes the signal vocabulary present, not a verdict on any single line.",
    example: "lovely, another late train",
  }),
  feature({
    id: "candidate-moments",
    name: "Candidate moments",
    tradition:
      "the ironic gap proper: what is said or expected standing beside what happens, in song, scene, sermon, and satire",
    definition:
      "The places where an anchor signal — praise, gratitude, certainty, expectation, understatement, dismissal, fate, knowledge-gap wording, or a set formula — stands within a stated line window of a complementary signal, usually mishap or reversal wording, read for which side arrives first and what cues stand around them. A set formula completes only against a complement in its own line, and stands as a candidate on its own wording without one.",
    detection:
      "Each anchor occurrence is paired with its nearest complementary occurrence inside the stated window, and each pairing is counted once. The moment names both wordings, their kinds, the line distance, punctuation cues in the moment lines (exclamation, question, ellipsis, dash break, capitalised words), quotation, and whether the lines share a stanza, voice, and section. Negated praise and negated mishap wording never anchor or complete a moment.",
    limits:
      "Standing near each other is observable; meaning the opposite is the writer's reading. The praise may be sincere resilience and the mishap plain report, and the counter-reading stands beside every moment. A gap carried by a whole scene with no catalogued wording on either side is not seen here.",
    example: "great, the car is broken again",
  }),
  feature({
    id: "voice-and-target",
    name: "Voice and target",
    tradition:
      "dramatic and satiric practice: irony belongs to a speaker and aims at someone — the self, an addressed you, a third person, or fate itself",
    definition:
      "Which voices and sections carry which signals and moments, whether the two sides of a moment share a voice, and whom the wording near an anchor points at, read as the self, an addressed you, a third person, fate or the universe, or a named candidate.",
    detection:
      "Voice and section follow the labels the writer supplied; unlabelled lines stay unlabelled. A target candidate is the nearest pronoun, fate wording, or capitalised mid-line word within the stated word window on the anchor's line. Quoted anchors are counted apart, since quoted praise may belong to a character rather than the speaking voice.",
    limits:
      "Proximity is not aim: the nearest pronoun may belong to another clause, and a capitalised word may be a place or a title rather than a person. The target names the wording present; whom a moment truly aims at is the writer's reading.",
    example: "thanks a lot, you locked us out",
  }),
  feature({
    id: "echo-and-return",
    name: "Echo and return",
    tradition:
      "refrain and callback practice: a phrase that returns in changed company carries its first standing with it",
    definition:
      "Signals that come back across a piece, praise whose company changes between standings — first with no mishap near, later with one, or the reverse — exact lines that repeat carrying a signal, and the order in which signal kinds succeed each other.",
    detection:
      "A signal returns when it stands at least twice. A turned echo needs a first standing with no mishap wording inside the stated window and a later standing with mishap wording inside it, or the reverse order, named as such. Repeated lines are read on normalized wording. Kind succession compresses consecutive standings of one kind and counts the turns between kinds.",
    limits:
      "A returning word may be plain habit rather than a callback, and company is read only from catalogued mishap wording near the standing. The echo names the standings and their company; whether a listener is meant to hear the first inside the second is the writer's design.",
    example: "a lovely garden in the morning; lovely, another late train",
  }),
  feature({
    id: "declared-irony",
    name: "Declared irony",
    tradition:
      "the writer's stated design read against the draft, as declared readings elsewhere in the engine keep intention and page visibly separate",
    definition:
      "Gaps the writer declares — the wording as said, the wording as meant where they state it, and the target — read against the page: where the said wording stands, what signals stand near it, whether the meant wording and the target wording appear, and which candidate moments nobody declared.",
    detection:
      "Declared wordings are matched by form family across the written lines. A declaration reads as said-present or absent at its stated wording; the meant wording reads as present, absent, or not stated. A candidate moment counts as undeclared when its anchor wording meets no declared said wording.",
    limits:
      "A declaration is read at the wording stated: a gap the writer carries in other words, or in scene and structure alone, reads as absent here, and that absence describes the wording, not the intention. The meant side of irony often never reaches the page at all, so an absent meant wording is an ordinary shape, named plainly.",
    example: "declared: said \"lovely\", meant \"miserable\", target the garden",
  }),
  feature({
    id: "system-and-shapes",
    name: "System and shapes",
    tradition:
      "structural reading of a piece as a field of gaps: which signal kinds meet, which stand alone, and the named architectures irony can take across a whole draft",
    definition:
      "How the signal kinds present relate to each other — meetings inside a line, linked groups, isolated kinds — how moments distribute across thirds, stanzas, voices, and sections, and exact matches for named irony shapes, from a single dry aside to a frame of moments opening and closing a piece.",
    detection:
      "Two kinds meet when their occurrences share a written line; groups are the connected sets of meeting kinds. Thirds follow written-line position. Each named shape states its operational rule in its definition, and every match lists the signals and lines that satisfy it.",
    limits:
      "Sharing a line is not the same as interacting: praise and mishap can stand in one line as plain sequence. Shape matches are exact readings of stated rules, offered as architectures to recognise or refuse; a piece can match several shapes, or none, without either saying how it should be built.",
    example: "a dry aside in the first line, the same aside closing the last",
  }),
];

export const IRONY_DEPTH_FEATURE_IDS: readonly IronyDepthFeatureId[] =
  IRONY_DEPTH_FEATURES.map((f) => f.id);

export function getIronyDepthFeature(
  id: string,
): IronyDepthFeature | null {
  return IRONY_DEPTH_FEATURES.find((f) => f.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Signal catalog                                                      */
/* ------------------------------------------------------------------ */

export type IronySignalKind =
  | "praise"
  | "gratitude"
  | "certainty"
  | "expectation"
  | "adverse"
  | "reversal"
  | "understatement"
  | "dismissal"
  | "fate"
  | "knowledge-gap"
  | "formula";

export interface IronyKind {
  id: IronySignalKind;
  name: string;
  description: string;
  /** The plain reading that stands against an ironic reading here. */
  counterReading: string;
  /** Whether this kind can anchor a candidate moment. */
  anchor: boolean;
  provenance: Provenance;
}

export const IRONY_CATALOG_PROVENANCE: Provenance = {
  ...ORIGINAL_PROVENANCE,
  version: IRONY_DEPTH_VERSION,
  note: "Original authored starting vocabulary of irony signals and their wordings; a writer-extensible list, not a dictionary of ironic usage.",
};

function kind(
  id: IronySignalKind,
  name: string,
  description: string,
  counterReading: string,
  anchor: boolean,
): IronyKind {
  return {
    id,
    name,
    description,
    counterReading,
    anchor,
    provenance: IRONY_CATALOG_PROVENANCE,
  };
}

export const IRONY_KINDS: readonly IronyKind[] = [
  kind("praise", "Praise", "Positive appraisal wording: great, lovely, perfect, brilliant, and their kin.", "The praise may be sincere and the circumstance beside it plain report; appraisal and mishap can stand in one line without either cancelling.", true),
  kind("gratitude", "Gratitude", "Thanking wording, from a plain thanks to the fuller thanks a lot.", "The thanks may be meant exactly as written, owed to someone who helped inside a hard stretch.", true),
  kind("certainty", "Certainty", "Wording that presents a thing as settled: obviously, of course, surely, naturally.", "The certainty may be plain confidence, a teacher's emphasis, or a character who is simply right.", true),
  kind("expectation", "Expectation", "Wording that states how things were supposed to go: supposed to, promised, planned, guaranteed.", "The expectation may be background the piece then fulfils, or a plan reported without any gap intended.", true),
  kind("adverse", "Mishap", "Wording for things going badly: broken, late, stranded, ruined, a flat tire.", "The mishap may be reported plainly, with no appraisal anywhere near it meant to be read against it.", false),
  kind("reversal", "Reversal", "Wording that turns a course of events: instead, turned out, ended up, only to, of all things.", "The turn may be plain sequence — one thing, then another — with no expectation set up to be undone.", false),
  kind("understatement", "Understatement", "Wording that shrinks a thing: a bit, somewhat, not exactly, hardly ideal.", "The shrinking may be tact, precision, or a speaker who genuinely rates the thing small.", true),
  kind("dismissal", "Dismissal", "Wording that waves a thing away: whatever, big deal, who cares, poor you.", "The dismissal may be plain indifference or a boundary being set, with no second meaning underneath.", true),
  kind("fate", "Fate", "Wording that hands events to a larger hand: fate, destiny, the universe, luck, karma.", "The fate wording may be sincere belief, comfort, or plain idiom with no mockery of plans intended.", true),
  kind("knowledge-gap", "Knowledge gap", "Wording that marks someone not knowing: little did, unaware, unknown to, all the while.", "The gap may be plain narration of who knew what, with no second reading invited over the character's head.", true),
  kind("formula", "Set formula", "Set phrases whose conventional use is often dry: yeah right, just what I needed, what a surprise, lucky me.", "The formula may be used straight — real surprise, real relief — and only the surrounding scene settles which.", true),
];

export const IRONY_KIND_IDS: readonly IronySignalKind[] = IRONY_KINDS.map(
  (entry) => entry.id,
);

export function getIronyKind(id: string): IronyKind | null {
  return IRONY_KINDS.find((entry) => entry.id === id) ?? null;
}

/**
 * Which complementary kinds complete a moment for each anchor
 * kind. Mishap and reversal wording do most of the completing;
 * fate and knowledge-gap anchors also complete against stated
 * expectation, since their gap is with how things were
 * supposed to go or what was supposed to be known.
 */
export const IRONY_COMPLEMENTS: Readonly<
  Record<IronySignalKind, readonly IronySignalKind[]>
> = {
  praise: ["adverse", "reversal"],
  gratitude: ["adverse"],
  certainty: ["adverse", "reversal"],
  expectation: ["adverse", "reversal"],
  adverse: [],
  reversal: [],
  understatement: ["adverse"],
  dismissal: ["adverse"],
  fate: ["reversal", "adverse", "expectation"],
  "knowledge-gap": ["adverse", "expectation"],
  formula: ["adverse", "reversal", "expectation"],
};

export type IronySignalOrigin = "catalog" | "writer-added";

export interface IronySignal {
  id: string;
  /** Display name, usually the first wording. */
  name: string;
  kind: IronySignalKind;
  origin: IronySignalOrigin;
  /** Wordings that carry this signal; inflections gather. */
  forms: readonly string[];
  /** The gap this signal can carry, in plain language. */
  reading: string;
  /** The plain reading that stands against an ironic reading. */
  counterReading: string;
  provenance: Provenance;
}

type SignalRow = readonly [
  id: string,
  kind: IronySignalKind,
  forms: readonly string[],
  reading: string,
];

const SIGNAL_ROWS: readonly SignalRow[] = [
  // Praise: appraisal wording that can stand against circumstance.
  ["great", "praise", ["great"], "The broadest appraisal word; beside a mishap it is the classic dry aside."],
  ["wonderful", "praise", ["wonderful"], "Warm appraisal; its warmth is what a mishap beside it plays against."],
  ["perfect", "praise", ["perfect"], "Appraisal with no room left in it; a flaw beside it shows at once."],
  ["lovely", "praise", ["lovely"], "Gentle appraisal, often sincere; beside a mishap the gentleness itself can turn dry."],
  ["brilliant", "praise", ["brilliant"], "Appraisal of a plan or a person; beside a failure it can praise the opposite."],
  ["fantastic", "praise", ["fantastic"], "High appraisal; the height is the measure a mishap beside it falls from."],
  ["marvelous", "praise", ["marvelous", "marvellous"], "Formal warmth; beside trouble it can sound like a performance of delight."],
  ["splendid", "praise", ["splendid"], "Ceremonial appraisal; ceremony beside a mess is a long-standing dry shape."],
  ["delightful", "praise", ["delightful"], "Appraisal naming pleasure itself; beside pain the naming can turn."],
  ["charming", "praise", ["charming"], "Appraisal of manner; beside rudeness or ruin it can praise what is absent."],
  ["excellent", "praise", ["excellent"], "Appraisal with a report-card ring; beside a failure the ring can sound hollow."],
  ["superb", "praise", ["superb"], "Superlative appraisal; superlatives leave the most room for a gap."],
  ["glorious", "praise", ["glorious"], "Appraisal at hymn height; beside a small disaster the height can be the joke."],
  ["genius", "praise", ["genius"], "Appraisal of mind; beside a foolish outcome it can name the opposite quality."],
  ["fortunate", "praise", ["fortunate"], "Appraisal of luck; beside a mishap it can state the fortune that did not arrive."],
  ["beautiful", "praise", ["beautiful"], "Appraisal of appearance; beside ruin it can hold the before and after together."],
  // Gratitude: thanking wording.
  ["thanks-a-lot", "gratitude", ["thanks a lot"], "The fuller thanks; its extra weight is what lets it turn beside a harm."],
  ["thank-you-so-much", "gratitude", ["thank you so much"], "Emphatic thanks; emphasis beside a harm can read as its opposite."],
  ["much-appreciated", "gratitude", ["much appreciated"], "Formal thanks; formality beside a harm can keep a straight face."],
  ["thanks-for-nothing", "gratitude", ["thanks for nothing"], "Thanks that names the nothing it thanks for; the gap is stated outright."],
  ["thank-you", "gratitude", ["thank you"], "Plain thanks; beside a harm the plainness itself can turn dry."],
  ["thanks", "gratitude", ["thanks"], "The shortest thanks; a single word carrying the whole gap."],
  ["grateful", "gratitude", ["grateful", "gratitude"], "Named gratitude; beside a harm it can list what there is to be grateful for."],
  // Certainty: wording that presents a thing as settled.
  ["obviously", "certainty", ["obviously"], "Presents a thing as plain to see; beside a failure it can point at what nobody saw."],
  ["clearly", "certainty", ["clearly"], "Presents a thing as clear; beside confusion the clarity can be the gap."],
  ["surely", "certainty", ["surely"], "Appeals to what must be so; beside the opposite outcome the appeal can turn."],
  ["naturally", "certainty", ["naturally"], "Presents an outcome as nature's course; beside a mishap it can shrug at fate."],
  ["of-course", "certainty", ["of course"], "Presents a thing as expected; beside a surprise it can state the expectation undone."],
  ["certainly", "certainty", ["certainly"], "Settled wording; beside an unsettled outcome the settling can sound hollow."],
  ["definitely", "certainty", ["definitely"], "Firm wording; firmness beside a collapse is a dry measure of the collapse."],
  ["no-doubt", "certainty", ["no doubt", "undoubtedly"], "Doubt denied outright; beside a doubtful outcome the denial can turn."],
  ["as-everyone-knows", "certainty", ["as everyone knows"], "Appeals to common knowledge; beside a knowledge gap it can name who did not know."],
  // Expectation: how things were supposed to go.
  ["supposed-to", "expectation", ["supposed to"], "States the intended course; the gap opens where the course is not taken."],
  ["meant-to", "expectation", ["meant to"], "States an intention; beside the outcome it can measure intention against event."],
  ["expected", "expectation", ["expected", "expect"], "Names the expectation itself; beside a reversal the naming can be the setup."],
  ["promised", "expectation", ["promised", "promise"], "A commitment stated; beside a failure it can hold the promiser to the wording."],
  ["planned", "expectation", ["planned", "planning"], "A plan stated; beside a reversal the plan is the straight line the event bends from."],
  ["guaranteed", "expectation", ["guaranteed", "guarantee"], "Assurance at full strength; beside a failure the strength is the measure."],
  ["on-schedule", "expectation", ["on schedule", "as planned"], "The course kept; beside a delay it can state the schedule that slipped."],
  ["by-now", "expectation", ["by now"], "A deadline implied; beside lateness it can count the hours past it."],
  ["assured", "expectation", ["assured", "assurance"], "Reassurance stated; beside the feared outcome it can quote the reassurance back."],
  // Mishap: things going badly.
  ["broken", "adverse", ["broken", "broke"], "A thing that no longer works; the plainest circumstance for praise to stand against."],
  ["late", "adverse", ["late", "lateness"], "Time slipped; beside praise or a schedule it marks the slip."],
  ["lost", "adverse", ["lost"], "A thing or a person missing; beside certainty it can mark what was not kept."],
  ["ruined", "adverse", ["ruined", "ruin"], "Damage past repair; beside praise it sets the scale of the gap."],
  ["disaster", "adverse", ["disaster", "disastrous"], "The large word for things going badly; understatement beside it shrinks by contrast."],
  ["stuck", "adverse", ["stuck"], "Motion stopped; beside a plan it marks where the plan stopped."],
  ["stranded", "adverse", ["stranded", "strand"], "Left where help is not; beside a promise it can measure the distance."],
  ["cancelled", "adverse", ["cancelled", "canceled"], "A plan called off; beside expectation it is the course not taken."],
  ["delayed", "adverse", ["delayed", "delay"], "Time pushed back; beside a schedule it marks the pushing."],
  ["missed", "adverse", ["missed", "missing"], "A chance or a connection gone by; beside certainty it can mark the gap."],
  ["failed", "adverse", ["failed", "failure"], "An attempt that did not hold; beside praise of the plan it completes the shape."],
  ["mistake", "adverse", ["mistake"], "An error named; beside genius or certainty it can name the opposite."],
  ["mess", "adverse", ["mess", "messy"], "Order undone; beside ceremony or praise it sets the scene."],
  ["trouble", "adverse", ["trouble"], "Difficulty named broadly; beside dismissal it can weigh what is waved away."],
  ["soaked", "adverse", ["soaked", "soaking"], "Wet through; a bodily mishap praise can stand beside."],
  ["locked-out", "adverse", ["locked out", "locked us out", "locked me out", "locked him out", "locked her out", "locked them out"], "Shut out of a place; beside thanks it can name what the thanks are for."],
  ["flat-tire", "adverse", ["flat tire", "flat tyre"], "The roadside mishap; a small disaster praise often stands beside."],
  ["dead-battery", "adverse", ["dead battery"], "Power gone at the moment of need; beside a plan it stops the plan."],
  ["traffic-jam", "adverse", ["traffic jam", "traffic"], "Motion slowed to a stand; beside a schedule it eats the schedule."],
  ["fired", "adverse", ["fired"], "Work taken away; beside praise of the job it can turn the praise."],
  ["sick", "adverse", ["sick", "illness"], "The body failing; beside plans it marks what the body decided instead."],
  ["debt", "adverse", ["debt", "debts"], "Money owed; beside praise of fortune it can state the other ledger."],
  ["collapsed", "adverse", ["collapsed", "collapse"], "A structure or a plan down; beside certainty it marks the fall."],
  ["flood", "adverse", ["flood", "flooded"], "Water where it should not be; beside praise of the place it sets the scene."],
  // Reversal: wording that turns a course of events.
  ["instead", "reversal", ["instead"], "The plain turn: this, not that. It marks where a course changed."],
  ["turned-out", "reversal", ["turned out", "turns out"], "The outcome revealed against the expectation; a setup-and-turn in two words."],
  ["ended-up", "reversal", ["ended up", "ends up"], "The destination nobody aimed at; beside a plan it names where the plan landed."],
  ["only-to", "reversal", ["only to"], "Effort spent to reach the opposite; the turn is built into the phrase."],
  ["of-all", "reversal", ["of all"], "Singles out the unlikeliest candidate; beside fate it marks the choice."],
  ["in-the-end", "reversal", ["in the end"], "The final accounting; beside an early expectation it can settle the account."],
  ["after-all", "reversal", ["after all"], "A reconsidering turn; beside certainty it can reopen what was settled."],
  ["plot-twist", "reversal", ["plot twist"], "The turn named as a turn; a modern, self-aware reversal wording."],
  ["wouldnt-you-know", "reversal", ["wouldn't you know"], "The turn presented as predictable; predictability beside surprise is the gap."],
  // Understatement: wording that shrinks a thing.
  ["a-bit", "understatement", ["a bit"], "Shrinks what follows; beside a disaster the shrinking is the statement."],
  ["a-little", "understatement", ["a little"], "Shrinks gently; beside a large mishap the gentleness can turn dry."],
  ["somewhat", "understatement", ["somewhat"], "A measured shrink; measurement beside chaos can keep a straight face."],
  ["not-exactly", "understatement", ["not exactly"], "Denies by a margin; beside a failure it states the margin dryly."],
  ["hardly-ideal", "understatement", ["hardly ideal", "less than ideal", "not ideal"], "Rates a bad thing against the ideal; the distance is the understatement."],
  ["could-be-better", "understatement", ["could be better"], "Rates a bad thing as improvable; beside a disaster the rating shrinks it."],
  ["slightly", "understatement", ["slightly", "a slight"], "A small-degree word; beside a large mishap the degree is the gap."],
  ["mildly", "understatement", ["mildly", "a touch"], "Softens the word after it; beside strong trouble the softening can turn."],
  // Dismissal: wording that waves a thing away.
  ["whatever", "dismissal", ["whatever"], "Waves the subject away; beside a mishap it can refuse the mishap its weight."],
  ["big-deal", "dismissal", ["big deal"], "Names a thing large to shrink it; beside trouble it can weigh the trouble dryly."],
  ["who-cares", "dismissal", ["who cares"], "Asks after caring to dismiss it; beside a loss it can refuse the loss."],
  ["so-what", "dismissal", ["so what"], "Asks what follows to say nothing does; beside a consequence it can wave it off."],
  ["poor-you", "dismissal", ["poor you", "poor thing"], "Pity in miniature; beside a complaint it can mock the complaint's size."],
  ["boo-hoo", "dismissal", ["boo hoo"], "Crying imitated; beside real grief the imitation is the dismissal."],
  ["heart-bleeds", "dismissal", ["my heart bleeds"], "Sympathy stated at full size to withhold it; the size is the gap."],
  // Fate: events handed to a larger hand.
  ["fate", "fate", ["fate", "fated"], "The larger hand named; beside a reversal it can take the credit or the blame."],
  ["destiny", "fate", ["destiny", "destined"], "The course written ahead; beside a turn it can state what was written instead."],
  ["universe", "fate", ["universe"], "The whole addressed as an agent; beside a mishap it can be thanked or blamed."],
  ["luck", "fate", ["luck", "lucky", "unlucky"], "Chance named; beside a mishap it can state which way the chance fell."],
  ["coincidence", "fate", ["coincidence"], "Chance meeting named; beside a reversal it can deny or invite design."],
  ["karma", "fate", ["karma"], "Return named; beside a reversal it can settle an account."],
  ["fortune", "fate", ["fortune"], "Luck with a wheel in it; beside a fall it can mark the wheel turning."],
  // Knowledge gap: someone not knowing.
  ["little-did", "knowledge-gap", ["little did"], "The narrator steps ahead of the character; the gap is announced."],
  ["unaware", "knowledge-gap", ["unaware"], "Not knowing named; beside what approaches it holds two readings at once."],
  ["unknown-to", "knowledge-gap", ["unknown to"], "Knowledge withheld from a named party; the withholding is the shape."],
  ["did-not-know", "knowledge-gap", ["did not know", "didn't know", "does not know", "doesn't know"], "Not knowing stated plainly; beside a mishap it can mark who walked in blind."],
  ["all-the-while", "knowledge-gap", ["all the while"], "Two courses running at once; beside a plan it marks the unseen course."],
  ["meanwhile", "knowledge-gap", ["meanwhile"], "The scene cut to elsewhere; beside a plan it can show what the plan cannot see."],
  ["behind-their-back", "knowledge-gap", ["behind his back", "behind her back", "behind their back", "behind my back", "behind your back"], "Action hidden from its subject; the hiding is the gap."],
  ["secretly", "knowledge-gap", ["secretly", "in secret"], "Concealment named; beside certainty it can mark what the certain party missed."],
  // Set formulas: phrases whose conventional use is often dry.
  ["yeah-right", "formula", ["yeah right"], "Agreement stated to withhold it; the formula carries the gap alone."],
  ["just-what-i-needed", "formula", ["just what i needed", "just what we needed"], "Need stated beside its opposite; the formula names the mismatch."],
  ["what-a-surprise", "formula", ["what a surprise"], "Surprise stated where none is felt; beside a predictable mishap it turns."],
  ["who-would-have-guessed", "formula", ["who would have guessed"], "Guessing invited where the outcome was plain; the invitation is dry."],
  ["color-me-surprised", "formula", ["color me surprised", "colour me surprised"], "Surprise worn as a colour; a set phrase for its absence."],
  ["shocker", "formula", ["shocker"], "Shock named in one word; beside the expected it states the opposite."],
  ["big-surprise", "formula", ["big surprise"], "Surprise sized large; beside the predictable the size can turn."],
  ["lucky-me", "formula", ["lucky me"], "Luck claimed for the self; beside a mishap it states the luck that did not come."],
  ["just-great", "formula", ["just great"], "Praise with a shrug built in; the shrug is what the longer wording adds."],
  ["oh-joy", "formula", ["oh joy", "oh wonderful"], "Delight announced; beside a mishap the announcement can perform its opposite."],
  ["surprise-surprise", "formula", ["surprise surprise"], "Surprise doubled; the doubling states that none was felt."],
  ["how-nice", "formula", ["how nice"], "Niceness remarked on; beside unkindness the remark can name its absence."],
  ["nice-going", "formula", ["nice going"], "Praise for an action; beside a blunder it can praise the blunder."],
  ["way-to-go", "formula", ["way to go"], "Cheering wording; beside a failure the cheer can turn."],
  ["good-job", "formula", ["good job"], "Work praised; beside a mess the praise can measure the mess."],
];

export const IRONY_SIGNALS: readonly IronySignal[] = SIGNAL_ROWS.map(
  ([id, kindId, forms, reading]) => ({
    id,
    name: forms[0] ?? id,
    kind: kindId,
    origin: "catalog" as const,
    forms,
    reading,
    counterReading:
      getIronyKind(kindId)?.counterReading ??
      "The wording may stand exactly as written, with no second meaning intended.",
    provenance: IRONY_CATALOG_PROVENANCE,
  }),
);

export const IRONY_SIGNAL_IDS: readonly string[] = IRONY_SIGNALS.map(
  (signal) => signal.id,
);

export function getIronySignal(id: string): IronySignal | null {
  return IRONY_SIGNALS.find((signal) => signal.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Word helpers                                                        */
/* ------------------------------------------------------------------ */

/** Lowercase a word, straighten apostrophes, strip a possessive. */
export function normalizeIronyWord(word: string): string {
  return normalizeMotifWord(word);
}

/** Normalized words of a text: case and punctuation set aside. */
export function normalizeIronyWords(text: string): string[] {
  return normalizeMotifWords(text);
}

/**
 * Candidate base forms for a word, most literal first. Signal
 * forms match a token when their candidate bases meet, so
 * "stranded" gathers with "strand" and "thanks" with "thank"
 * family forms the catalog states.
 */
export function ironyWordBases(word: string): string[] {
  return motifWordBases(word);
}

/** A name as a signal id: normalized words joined with hyphens. */
export function ironyIdForName(name: string): string {
  return normalizeIronyWords(name).join("-");
}

/**
 * The catalog signal a single word belongs to by form family,
 * or null. Catalog order decides where a word could belong to
 * two signals; phrase forms are not read here.
 */
export function catalogIronyForWord(word: string): IronySignal | null {
  const bases = new Set(
    ironyWordBases(word).filter((base) => base.length >= 3),
  );
  if (bases.size === 0 && word.trim().length > 2) return null;
  if (bases.size === 0) bases.add(normalizeIronyWord(word));
  for (const signal of IRONY_SIGNALS) {
    for (const form of signal.forms) {
      const words = normalizeIronyWords(form);
      if (words.length !== 1) continue;
      if ([...formBaseSet(words[0])].some((base) => bases.has(base))) {
        return signal;
      }
    }
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

export interface IronyDepthLineInput {
  text: string;
  /** Speaker/voice label as the writer assigned it. */
  voice?: string;
  /** Section label as written, e.g. "Verse 1", "Chapter 3". */
  section?: string;
  /**
   * Stanza the line belongs to. When absent, stanza position is
   * inferred from blank lines; when present it is read as supplied.
   */
  stanzaIndex?: number;
}

export interface AdditionalIronySignalInput {
  /** The writer's name for the signal, e.g. "bless his heart". */
  name: string;
  /** Kind this signal stands under in the reading. */
  kind: IronySignalKind;
  /** Wordings that carry the signal. */
  forms: readonly string[];
  /** The gap, in the writer's words. */
  reading?: string;
  /** The plain reading, in the writer's words. */
  counterReading?: string;
}

export interface DeclaredIronyInput {
  /** The writer's name for the gap, as stated. */
  name: string;
  /** Wordings as said, as the writer states them. */
  saidForms: readonly string[];
  /**
   * Wordings as meant, where the writer states them. The meant
   * side often never reaches the page; absence is named plainly.
   */
  meantForms?: readonly string[];
  /**
   * Whom or what the gap aims at, in the writer's words, e.g.
   * "the garden". Read against the page: whether this wording
   * stands in or near the lines where the said wording stands.
   */
  target?: string;
}

export interface IronyDepthInput {
  lines: readonly (string | IronyDepthLineInput)[];
  /**
   * Neighbouring written lines across which an anchor and a
   * complement still read as one candidate moment. Default 1;
   * 0 reads same-line moments only. Set formulas complete
   * only against a complement in their own line at any window.
   */
  lineWindow?: number;
  /**
   * Word window on the anchor's line for target proximity.
   * Default 6.
   */
  targetWindowWords?: number;
  /** Writer-added signals joining the catalog. */
  additionalSignals?: readonly AdditionalIronySignalInput[];
  /**
   * Catalog or writer-added signals left out of this reading,
   * named by id, name, or wording — for a word the writer uses
   * in a sense the catalog does not mean.
   */
  excludedSignals?: readonly string[];
  /** Gaps the writer declares, read against the page. */
  declaredIronies?: readonly DeclaredIronyInput[];
}

/** Lines as an input object, a bare line list, or one text block. */
export type IronyDepthTextInput =
  | string
  | readonly string[]
  | IronyDepthInput;

/* ------------------------------------------------------------------ */
/* Occurrences and moments                                             */
/* ------------------------------------------------------------------ */

export type IronyTargetKind =
  | "self"
  | "addressed"
  | "third-person"
  | "fate-or-universe"
  | "named-candidate"
  | "none-nearby";

export const IRONY_TARGET_KINDS: readonly IronyTargetKind[] = [
  "self", "addressed", "third-person", "fate-or-universe",
  "named-candidate", "none-nearby",
];

export type IronyCueKind =
  | "exclamation"
  | "question"
  | "ellipsis"
  | "dash-break"
  | "capitalised-word"
  | "quoted"
  | "emphasised";

export const IRONY_CUE_KINDS: readonly IronyCueKind[] = [
  "exclamation", "question", "ellipsis", "dash-break",
  "capitalised-word", "quoted", "emphasised",
];

export interface IronyOccurrence {
  signalId: string;
  kind: IronySignalKind;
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
  cues: readonly IronyCueKind[];
  /** Nearest target wording on the line, by stated rules. */
  targetKind: IronyTargetKind;
  /** Target wording found, as written; null when none nearby. */
  targetWord: string | null;
}

export type IronyMomentShape =
  | "praise-beside-mishap"
  | "praise-and-reversal"
  | "gratitude-beside-harm"
  | "certainty-undercut"
  | "expectation-reversed"
  | "understatement-of-mishap"
  | "dismissal-beside-mishap"
  | "fate-reversal"
  | "fate-and-expectation"
  | "knowledge-gap"
  | "formula-with-complement"
  | "formula-alone";

export const IRONY_MOMENT_SHAPES: readonly IronyMomentShape[] = [
  "praise-beside-mishap", "praise-and-reversal",
  "gratitude-beside-harm", "certainty-undercut",
  "expectation-reversed", "understatement-of-mishap",
  "dismissal-beside-mishap", "fate-reversal",
  "fate-and-expectation", "knowledge-gap",
  "formula-with-complement", "formula-alone",
];

export type IronyMomentOrder = "anchor-first" | "complement-first" | "solo";

export interface IronyMoment {
  shape: IronyMomentShape;
  /** Anchor signal id and wording as written. */
  anchorSignalId: string;
  anchorKind: IronySignalKind;
  anchorForm: string;
  anchorDisplayForm: string;
  anchorOccurrenceIndex: number;
  /** Complement signal, or null for a solo formula. */
  complementSignalId: string | null;
  complementKind: IronySignalKind | null;
  complementForm: string | null;
  complementDisplayForm: string | null;
  complementOccurrenceIndex: number | null;
  order: IronyMomentOrder;
  /** Written lines between anchor and complement; 0 same line. */
  lineDistance: number;
  writtenIndices: readonly number[];
  lineIndices: readonly number[];
  lineTexts: readonly string[];
  /** Every signal kind standing in the moment lines. */
  contextKinds: readonly IronySignalKind[];
  /** Punctuation cues standing in the moment lines. */
  cues: readonly IronyCueKind[];
  anchorQuoted: boolean;
  anchorTargetKind: IronyTargetKind;
  anchorTargetWord: string | null;
  /** The observable shape behind the candidate, in words. */
  evidence: string;
  /** The plain reading that stands against an ironic reading. */
  counterReading: string;
  voices: readonly string[];
  sections: readonly string[];
  stanzaIndices: readonly number[];
  sameStanza: boolean;
  /** Null when any moment line carries no voice label. */
  sameVoice: boolean | null;
  /** Null when any moment line carries no section label. */
  sameSection: boolean | null;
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
  targetWindowWords: number;
}

interface IronyToken {
  text: string;
  normalized: string;
  bases: readonly string[];
  writtenIndex: number;
  tokenIndex: number;
  charStart: number;
  charEnd: number;
}

interface IronyWrittenLine {
  writtenIndex: number;
  lineIndex: number;
  text: string;
  stanzaIndex: number;
  positionInStanza: number;
  stanzaLineCount: number;
  voice: string | null;
  section: string | null;
  cues: readonly IronyCueKind[];
  tokens: readonly IronyToken[];
}

interface DeclaredIrony {
  name: string;
  saidForms: readonly (readonly string[])[];
  saidFormTexts: readonly string[];
  meantForms: readonly (readonly string[])[];
  meantFormTexts: readonly string[];
  meantStated: boolean;
  target: string | null;
  targetWords: readonly string[];
  omittedFormCount: number;
}

interface ParsedInput {
  lines: readonly IronyWrittenLine[];
  omittedWrittenLineCount: number;
  omittedWordCount: number;
  stanzaCount: number;
  wordCount: number;
  options: ResolvedOptions;
  signals: readonly IronySignal[];
  customSignalCount: number;
  excludedSignalCount: number;
  declared: readonly DeclaredIrony[];
  omittedDeclaredCount: number;
  occurrences: readonly IronyOccurrence[];
  occurrencesBySignal: ReadonlyMap<string, readonly IronyOccurrence[]>;
  moments: readonly IronyMoment[];
  notes: readonly string[];
}

function normalizeInput(input: IronyDepthTextInput): IronyDepthInput {
  if (typeof input === "string") return { lines: input.split(/\r?\n/) };
  if (Array.isArray(input)) return { lines: input as readonly string[] };
  return input as IronyDepthInput;
}

function resolveOptions(
  input: IronyDepthInput,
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
      DEFAULT_IRONY_LINE_WINDOW,
      0,
      10,
      "line window",
    ),
    targetWindowWords: whole(
      input.targetWindowWords,
      DEFAULT_IRONY_TARGET_WINDOW_WORDS,
      0,
      40,
      "target window",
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
    const words = normalizeIronyWords(form ?? "");
    if (words.length === 0) {
      notes.push(
        `A wording of ${ownerLabel} held no words and was left out.`,
      );
      continue;
    }
    const key = words.join(" ");
    if (seen.has(key)) continue;
    seen.add(key);
    if (forms.length >= MAX_IRONY_FORMS_PER_LIST) {
      omittedFormCount++;
      continue;
    }
    forms.push(words);
    formTexts.push(key);
  }
  if (omittedFormCount > 0) {
    notes.push(
      `${omittedFormCount} ${plural(omittedFormCount, "wording")} of ${ownerLabel} past the first ${MAX_IRONY_FORMS_PER_LIST} were counted here and left out of the reading.`,
    );
  }
  return { forms, formTexts, omittedFormCount };
}

function resolveCatalog(
  input: IronyDepthInput,
  notes: string[],
): {
  signals: IronySignal[];
  customSignalCount: number;
  excludedSignalCount: number;
} {
  const additional: IronySignal[] = [];
  const takenIds = new Set(IRONY_SIGNAL_IDS);
  const takenNames = new Set(
    IRONY_SIGNALS.map((signal) => normalizeIronyWords(signal.name).join(" ")),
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
    const id = ironyIdForName(name);
    const nameKey = normalizeIronyWords(name).join(" ");
    if (!id || takenIds.has(id) || takenNames.has(nameKey)) {
      notes.push(
        `The writer-added signal "${name}" names a signal already in the catalog and is read once, as the catalog entry. Exclude the catalog entry to read it at the writer's wording instead.`,
      );
      continue;
    }
    if (additional.length >= MAX_ADDITIONAL_IRONY_SIGNALS) {
      omittedAdditional++;
      continue;
    }
    if (!IRONY_KIND_IDS.includes(entry.kind)) {
      notes.push(
        `The kind stated for the writer-added signal "${name}" is not a kind this reading knows; the signal was left out.`,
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
      origin: "writer-added",
      forms: parsed.formTexts,
      reading:
        entry.reading?.trim() ||
        "A signal the writer states for this reading.",
      counterReading:
        entry.counterReading?.trim() ||
        (getIronyKind(entry.kind)?.counterReading ??
          "The wording may stand exactly as written."),
      provenance: {
        ...ORIGINAL_PROVENANCE,
        version: IRONY_DEPTH_VERSION,
        note: "Writer-added irony signal, read at the name and wordings the writer stated for this reading.",
      },
    });
  }
  if (omittedAdditional > 0) {
    notes.push(
      `${omittedAdditional} writer-added ${plural(omittedAdditional, "signal")} past the first ${MAX_ADDITIONAL_IRONY_SIGNALS} were counted here and left out of the reading.`,
    );
  }

  // Writer-added signals stand before catalog signals, so at
  // the same span and length the writer's own wording decides.
  let signals = [...additional, ...IRONY_SIGNALS];
  let excludedSignalCount = 0;
  const excludedKeys = new Set<string>();
  for (const excluded of input.excludedSignals ?? []) {
    const key = normalizeIronyWords(excluded ?? "").join(" ");
    if (key) excludedKeys.add(key);
    const idKey = ironyIdForName(excluded ?? "");
    if (idKey) excludedKeys.add(idKey);
  }
  if (excludedKeys.size > 0) {
    const kept: IronySignal[] = [];
    const excludedNames: string[] = [];
    for (const signal of signals) {
      const keys = [
        signal.id,
        normalizeIronyWords(signal.name).join(" "),
        ...signal.forms.map((form) => normalizeIronyWords(form).join(" ")),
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
  input: IronyDepthInput,
  notes: string[],
): { declared: DeclaredIrony[]; omittedDeclaredCount: number } {
  const declared: DeclaredIrony[] = [];
  const seenNames = new Set<string>();
  let omittedDeclaredCount = 0;
  for (const entry of input.declaredIronies ?? []) {
    const name = entry?.name?.trim() ?? "";
    if (!name) {
      notes.push(
        "A declared irony with no name was left out; a declaration is read at the name and wordings the writer states.",
      );
      continue;
    }
    const nameKey = normalizeIronyWords(name).join(" ");
    if (seenNames.has(nameKey)) {
      notes.push(
        `The declared irony "${name}" was stated more than once and is read once, at its first statement.`,
      );
      continue;
    }
    seenNames.add(nameKey);
    if (declared.length >= MAX_DECLARED_IRONIES) {
      omittedDeclaredCount++;
      continue;
    }
    const said = parseFormList(
      entry.saidForms,
      `the declared irony "${name}"`,
      notes,
    );
    const meant = parseFormList(
      entry.meantForms,
      `the declared irony "${name}"`,
      notes,
    );
    if (said.forms.length === 0) {
      notes.push(
        `The declared irony "${name}" stated no readable said wording and was left out of the declared reading.`,
      );
      continue;
    }
    const target = entry.target?.trim() || null;
    declared.push({
      name,
      saidForms: said.forms,
      saidFormTexts: said.formTexts,
      meantForms: meant.forms,
      meantFormTexts: meant.formTexts,
      meantStated: (entry.meantForms?.length ?? 0) > 0,
      target,
      targetWords: target ? normalizeIronyWords(target) : [],
      omittedFormCount: said.omittedFormCount + meant.omittedFormCount,
    });
  }
  if (omittedDeclaredCount > 0) {
    notes.push(
      `${omittedDeclaredCount} declared ${plural(omittedDeclaredCount, "irony")} past the first ${MAX_DECLARED_IRONIES} were counted here and left out of the declared reading.`,
    );
  }
  return { declared, omittedDeclaredCount };
}

const WORD_PATTERN = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;
const NEGATION_WORDS: ReadonlySet<string> = new Set([
  "not", "no", "never", "without", "nor", "neither", "none",
  "cannot", "can't", "couldn't", "don't", "doesn't", "didn't",
  "isn't", "aren't", "wasn't", "weren't", "won't", "wouldn't",
  "shouldn't", "haven't", "hasn't", "hadn't", "ain't",
]);

function isNegationToken(normalized: string): boolean {
  return NEGATION_WORDS.has(normalized) || normalized.endsWith("n't");
}

/**
 * Negation wording within two tokens before the signal. The
 * wording inside a signal ("not exactly", "did not know") is
 * part of the signal and never negates it.
 */
function negatedAt(line: IronyWrittenLine, start: number): boolean {
  for (let i = Math.max(0, start - 2); i < start; i++) {
    if (isNegationToken(line.tokens[i].normalized)) return true;
  }
  return false;
}

function basesMeet(
  tokenBases: readonly string[],
  formBases: ReadonlySet<string>,
): boolean {
  return tokenBases.some((base) => formBases.has(base));
}

/**
 * Candidate bases of a form word, with folded bases shorter
 * than three letters set aside unless the form word itself is
 * that short, so a short function word is never gathered into
 * a signal standing.
 */
function formBaseSet(word: string): Set<string> {
  return new Set(
    ironyWordBases(word).filter(
      (base) => base.length >= 3 || base === word,
    ),
  );
}

/** Punctuation cues standing in a written line. */
function cuesInLine(
  text: string,
  tokens: readonly { text: string }[],
): IronyCueKind[] {
  const cues: IronyCueKind[] = [];
  if (text.includes("!")) cues.push("exclamation");
  if (text.includes("?")) cues.push("question");
  if (text.includes("...") || text.includes("…")) cues.push("ellipsis");
  if (text.includes("—") || text.includes("–") || text.includes("--")) {
    cues.push("dash-break");
  }
  if (
    tokens.some(
      (token) =>
        token.text.length >= 2 &&
        token.text === token.text.toUpperCase() &&
        token.text !== token.text.toLowerCase(),
    )
  ) {
    cues.push("capitalised-word");
  }
  return cues;
}

const QUOTE_PAIRS: readonly (readonly [string, string])[] = [
  ['"', '"'],
  ["“", "”"],
  ["‘", "’"],
  ["'", "'"],
];

/**
 * Whether quotation marks stand around a character span: an
 * opening mark before it and its closing mark after it on the
 * same line. Single quotes count only when they hug the span,
 * so apostrophes inside words never read as quotation.
 */
function quotedAt(
  text: string,
  charStart: number,
  charEnd: number,
): boolean {
  for (const [open, close] of QUOTE_PAIRS) {
    const before = text.lastIndexOf(open, charStart - 1);
    if (before < 0) continue;
    const after = text.indexOf(close, charEnd);
    if (after < 0) continue;
    if (open === "'" && (before !== charStart - 1 || after !== charEnd)) {
      continue;
    }
    // A closing mark of the same pair between the opening mark
    // and the span means the span stands outside that quotation.
    if (open !== close) {
      const innerClose = text.indexOf(close, before + 1);
      if (innerClose >= 0 && innerClose < charStart) continue;
    } else if (open === '"') {
      const between = text.slice(before + 1, charStart);
      if (between.includes('"')) continue;
    }
    return true;
  }
  return false;
}

/** Whether *emphasis* or _emphasis_ marks hug a character span. */
function emphasisedAt(
  text: string,
  charStart: number,
  charEnd: number,
): boolean {
  for (const mark of ["*", "_"]) {
    if (text[charStart - 1] === mark && text[charEnd] === mark) {
      return true;
    }
  }
  return false;
}

const SELF_WORDS: ReadonlySet<string> = new Set([
  "i", "me", "my", "mine", "myself", "we", "us", "our", "ours",
]);
const ADDRESSED_WORDS: ReadonlySet<string> = new Set([
  "you", "your", "yours", "yourself", "yourselves",
]);
const THIRD_WORDS: ReadonlySet<string> = new Set([
  "he", "him", "his", "himself", "she", "her", "hers", "herself",
  "they", "them", "their", "theirs", "themselves",
]);
const FATE_TARGET_WORDS: ReadonlySet<string> = new Set([
  "fate", "destiny", "universe", "karma", "fortune", "god",
  "heaven", "stars",
]);

/**
 * Nearest target wording on the line within the stated word
 * window, outside the signal's own span. Distance decides;
 * ties follow the stated order self, addressed, third-person,
 * fate-or-universe, named candidate. A named candidate is a
 * capitalised word standing away from the line's first token.
 */
function targetAt(
  line: IronyWrittenLine,
  start: number,
  spanWords: number,
  windowWords: number,
): { targetKind: IronyTargetKind; targetWord: string | null } {
  const order: readonly IronyTargetKind[] = [
    "self", "addressed", "third-person", "fate-or-universe",
    "named-candidate",
  ];
  let best: {
    targetKind: IronyTargetKind;
    targetWord: string;
    distance: number;
    orderIndex: number;
  } | null = null;
  line.tokens.forEach((token, index) => {
    if (index >= start && index < start + spanWords) return;
    const distance =
      index < start ? start - index : index - (start + spanWords - 1);
    if (distance > windowWords) return;
    let targetKind: IronyTargetKind | null = null;
    if (SELF_WORDS.has(token.normalized)) targetKind = "self";
    else if (ADDRESSED_WORDS.has(token.normalized)) {
      targetKind = "addressed";
    } else if (THIRD_WORDS.has(token.normalized)) {
      targetKind = "third-person";
    } else if (FATE_TARGET_WORDS.has(token.normalized)) {
      targetKind = "fate-or-universe";
    } else if (
      index > 0 &&
      /^\p{Lu}/u.test(token.text) &&
      token.text.length >= 2 &&
      !isMotifStopWord(token.normalized)
    ) {
      targetKind = "named-candidate";
    }
    if (!targetKind) return;
    const orderIndex = order.indexOf(targetKind);
    if (
      !best ||
      distance < best.distance ||
      (distance === best.distance && orderIndex < best.orderIndex)
    ) {
      best = {
        targetKind,
        targetWord: token.text,
        distance,
        orderIndex,
      };
    }
  });
  if (!best) return { targetKind: "none-nearby", targetWord: null };
  const found: { targetKind: IronyTargetKind; targetWord: string } = best;
  return { targetKind: found.targetKind, targetWord: found.targetWord };
}

interface FormPosition {
  writtenIndex: number;
  lineIndex: number;
  tokenIndex: number;
  spanWords: number;
  formText: string;
  displayForm: string;
}

/**
 * Every standing of the stated forms across the lines. Single
 * words gather by form family; phrases match word by word on
 * the same gathering. Overlapping standings keep the longer
 * span, so one wording is never counted twice.
 */
function findFormPositions(
  lines: readonly IronyWrittenLine[],
  forms: readonly (readonly string[])[],
): FormPosition[] {
  interface Candidate extends FormPosition {
    formOrder: number;
  }
  const candidates: Candidate[] = [];
  forms.forEach((words, formOrder) => {
    if (words.length === 0) return;
    const wordBases = words.map((word) => formBaseSet(word));
    for (const line of lines) {
      for (let i = 0; i + words.length <= line.tokens.length; i++) {
        const matches = words.every((word, offset) => {
          const token = line.tokens[i + offset];
          return (
            token.normalized === word ||
            basesMeet(token.bases, wordBases[offset])
          );
        });
        if (!matches) continue;
        candidates.push({
          writtenIndex: line.writtenIndex,
          lineIndex: line.lineIndex,
          tokenIndex: i,
          spanWords: words.length,
          formText: words.join(" "),
          displayForm: line.tokens
            .slice(i, i + words.length)
            .map((token) => token.text)
            .join(" "),
          formOrder,
        });
      }
    }
  });
  candidates.sort(
    (x, y) =>
      x.writtenIndex - y.writtenIndex ||
      y.spanWords - x.spanWords ||
      x.tokenIndex - y.tokenIndex ||
      x.formOrder - y.formOrder,
  );
  const accepted: FormPosition[] = [];
  const taken = new Set<string>();
  for (const candidate of candidates) {
    let overlaps = false;
    for (let i = 0; i < candidate.spanWords; i++) {
      if (taken.has(`${candidate.writtenIndex}:${candidate.tokenIndex + i}`)) {
        overlaps = true;
        break;
      }
    }
    if (overlaps) continue;
    for (let i = 0; i < candidate.spanWords; i++) {
      taken.add(`${candidate.writtenIndex}:${candidate.tokenIndex + i}`);
    }
    const { formOrder: _formOrder, ...position } = candidate;
    accepted.push(position);
  }
  accepted.sort(
    (x, y) => x.writtenIndex - y.writtenIndex || x.tokenIndex - y.tokenIndex,
  );
  return accepted;
}

function momentShapeFor(
  anchorKind: IronySignalKind,
  complementKind: IronySignalKind | null,
): IronyMomentShape {
  if (complementKind === null) return "formula-alone";
  switch (anchorKind) {
    case "praise":
      return complementKind === "reversal"
        ? "praise-and-reversal"
        : "praise-beside-mishap";
    case "gratitude":
      return "gratitude-beside-harm";
    case "certainty":
      return "certainty-undercut";
    case "expectation":
      return "expectation-reversed";
    case "understatement":
      return "understatement-of-mishap";
    case "dismissal":
      return "dismissal-beside-mishap";
    case "fate":
      return complementKind === "expectation"
        ? "fate-and-expectation"
        : "fate-reversal";
    case "knowledge-gap":
      return "knowledge-gap";
    case "formula":
      return "formula-with-complement";
    default:
      return "formula-with-complement";
  }
}

function parseInput(rawInput: IronyDepthTextInput): ParsedInput {
  const input = normalizeInput(rawInput);
  const notes: string[] = [];
  const options = resolveOptions(input, notes);
  const { signals, customSignalCount, excludedSignalCount } =
    resolveCatalog(input, notes);
  const { declared, omittedDeclaredCount } = parseDeclared(input, notes);

  interface DraftLine {
    lineIndex: number;
    text: string;
    stanzaIndex: number;
    voice: string | null;
    section: string | null;
    rawTokens: {
      text: string;
      normalized: string;
      charStart: number;
      charEnd: number;
    }[];
  }
  const drafts: DraftLine[] = [];
  let omittedWrittenLineCount = 0;
  let omittedWordCount = 0;
  let wordsRead = 0;
  let inferredStanza = 0;
  let afterBlank = false;
  let sawWritten = false;

  const rawLines = (input.lines ?? []).map((line) =>
    typeof line === "string" ? { text: line } : line,
  );
  rawLines.forEach((raw, lineIndex) => {
    const text = raw?.text ?? "";
    const matches = [...text.matchAll(WORD_PATTERN)];
    if (matches.length === 0) {
      afterBlank = true;
      return;
    }
    if (afterBlank && sawWritten) inferredStanza++;
    afterBlank = false;
    sawWritten = true;
    if (drafts.length >= MAX_IRONY_LINES) {
      omittedWrittenLineCount++;
      omittedWordCount += matches.length;
      return;
    }
    const trimmed = text.trim();
    const trimOffset = text.indexOf(trimmed);
    const rawTokens: DraftLine["rawTokens"] = [];
    for (const match of matches) {
      if (wordsRead >= MAX_IRONY_WORDS) {
        omittedWordCount++;
        continue;
      }
      wordsRead++;
      rawTokens.push({
        text: match[0],
        normalized: normalizeIronyWord(match[0]),
        charStart: match.index - trimOffset,
        charEnd: match.index - trimOffset + match[0].length,
      });
    }
    const suppliedStanza =
      raw && "stanzaIndex" in raw ? raw.stanzaIndex : undefined;
    drafts.push({
      lineIndex,
      text: trimmed,
      stanzaIndex:
        typeof suppliedStanza === "number" &&
        Number.isInteger(suppliedStanza) &&
        suppliedStanza >= 0
          ? suppliedStanza
          : inferredStanza,
      voice:
        raw && "voice" in raw && raw.voice?.trim() ? raw.voice.trim() : null,
      section:
        raw && "section" in raw && raw.section?.trim()
          ? raw.section.trim()
          : null,
      rawTokens,
    });
  });
  if (omittedWrittenLineCount > 0) {
    notes.push(
      `${omittedWrittenLineCount} written ${plural(omittedWrittenLineCount, "line")} past the first ${MAX_IRONY_LINES} were counted here and left out of the reading.`,
    );
  }
  if (omittedWordCount > 0 && omittedWrittenLineCount === 0) {
    notes.push(
      `${omittedWordCount} ${plural(omittedWordCount, "word")} past the first ${MAX_IRONY_WORDS} were counted here and left out of the reading.`,
    );
  }

  const stanzaSizes = new Map<number, number>();
  for (const draft of drafts) {
    stanzaSizes.set(
      draft.stanzaIndex,
      (stanzaSizes.get(draft.stanzaIndex) ?? 0) + 1,
    );
  }
  const stanzaSeen = new Map<number, number>();
  const lines: IronyWrittenLine[] = drafts.map((draft, writtenIndex) => {
    const positionInStanza = stanzaSeen.get(draft.stanzaIndex) ?? 0;
    stanzaSeen.set(draft.stanzaIndex, positionInStanza + 1);
    return {
      writtenIndex,
      lineIndex: draft.lineIndex,
      text: draft.text,
      stanzaIndex: draft.stanzaIndex,
      positionInStanza,
      stanzaLineCount: stanzaSizes.get(draft.stanzaIndex) ?? 1,
      voice: draft.voice,
      section: draft.section,
      cues: cuesInLine(draft.text, draft.rawTokens),
      tokens: draft.rawTokens.map((token, tokenIndex) => ({
        text: token.text,
        normalized: token.normalized,
        bases: ironyWordBases(token.normalized),
        writtenIndex,
        tokenIndex,
        charStart: token.charStart,
        charEnd: token.charEnd,
      })),
    };
  });

  // Signal matchers: single words indexed by candidate base,
  // phrases scanned directly. Overlap is resolved across all
  // signals at once: the longer wording stands ("just great"
  // over "great"), then writer-added before catalog, then
  // catalog order, so one wording is never counted twice.
  interface SignalMatcher {
    signal: IronySignal;
    signalOrder: number;
    formText: string;
    words: readonly string[];
    wordBases: readonly ReadonlySet<string>[];
  }
  const singleMatchers = new Map<string, SignalMatcher[]>();
  const phraseMatchers: SignalMatcher[] = [];
  signals.forEach((signal, signalOrder) => {
    for (const form of signal.forms) {
      const words = normalizeIronyWords(form);
      if (words.length === 0) continue;
      const matcher: SignalMatcher = {
        signal,
        signalOrder,
        formText: words.join(" "),
        words,
        wordBases: words.map((word) => formBaseSet(word)),
      };
      if (words.length === 1) {
        for (const base of matcher.wordBases[0]) {
          const existing = singleMatchers.get(base) ?? [];
          existing.push(matcher);
          singleMatchers.set(base, existing);
        }
      } else {
        phraseMatchers.push(matcher);
      }
    }
  });

  interface OccurrenceCandidate {
    matcher: SignalMatcher;
    line: IronyWrittenLine;
    tokenIndex: number;
    spanWords: number;
  }
  const candidates: OccurrenceCandidate[] = [];
  for (const line of lines) {
    line.tokens.forEach((token, tokenIndex) => {
      const seenMatchers = new Set<SignalMatcher>();
      for (const base of token.bases) {
        for (const matcher of singleMatchers.get(base) ?? []) {
          if (seenMatchers.has(matcher)) continue;
          seenMatchers.add(matcher);
          if (basesMeet(token.bases, matcher.wordBases[0])) {
            candidates.push({ matcher, line, tokenIndex, spanWords: 1 });
          }
        }
      }
    });
    for (const matcher of phraseMatchers) {
      const span = matcher.words.length;
      for (let i = 0; i + span <= line.tokens.length; i++) {
        const matches = matcher.words.every((word, offset) => {
          const token = line.tokens[i + offset];
          return (
            token.normalized === word ||
            basesMeet(token.bases, matcher.wordBases[offset])
          );
        });
        if (matches) {
          candidates.push({ matcher, line, tokenIndex: i, spanWords: span });
        }
      }
    }
  }
  candidates.sort(
    (x, y) =>
      x.line.writtenIndex - y.line.writtenIndex ||
      y.spanWords - x.spanWords ||
      x.tokenIndex - y.tokenIndex ||
      x.matcher.signalOrder - y.matcher.signalOrder,
  );
  const takenTokens = new Set<string>();
  const accepted: OccurrenceCandidate[] = [];
  for (const candidate of candidates) {
    let overlaps = false;
    for (let i = 0; i < candidate.spanWords; i++) {
      if (
        takenTokens.has(
          `${candidate.line.writtenIndex}:${candidate.tokenIndex + i}`,
        )
      ) {
        overlaps = true;
        break;
      }
    }
    if (overlaps) continue;
    for (let i = 0; i < candidate.spanWords; i++) {
      takenTokens.add(
        `${candidate.line.writtenIndex}:${candidate.tokenIndex + i}`,
      );
    }
    accepted.push(candidate);
  }
  accepted.sort(
    (x, y) =>
      x.line.writtenIndex - y.line.writtenIndex ||
      x.tokenIndex - y.tokenIndex ||
      x.matcher.signalOrder - y.matcher.signalOrder,
  );

  const signalCounts = new Map<string, number>();
  const occurrences: IronyOccurrence[] = accepted.map(
    (candidate, occurrenceIndex) => {
      const { matcher, line, tokenIndex, spanWords } = candidate;
      const signalOccurrenceIndex =
        signalCounts.get(matcher.signal.id) ?? 0;
      signalCounts.set(matcher.signal.id, signalOccurrenceIndex + 1);
      const firstToken = line.tokens[tokenIndex];
      const lastToken = line.tokens[tokenIndex + spanWords - 1];
      const quoted = quotedAt(line.text, firstToken.charStart, lastToken.charEnd);
      const emphasised = emphasisedAt(
        line.text,
        firstToken.charStart,
        lastToken.charEnd,
      );
      const cues = [...line.cues];
      if (quoted) cues.push("quoted");
      if (emphasised) cues.push("emphasised");
      const target = targetAt(
        line,
        tokenIndex,
        spanWords,
        options.targetWindowWords,
      );
      return {
        signalId: matcher.signal.id,
        kind: matcher.signal.kind,
        occurrenceIndex,
        signalOccurrenceIndex,
        writtenIndex: line.writtenIndex,
        lineIndex: line.lineIndex,
        tokenIndex,
        spanWords,
        form: matcher.formText,
        displayForm: line.tokens
          .slice(tokenIndex, tokenIndex + spanWords)
          .map((token) => token.text)
          .join(" "),
        lineText: line.text,
        stanzaIndex: line.stanzaIndex,
        voice: line.voice,
        section: line.section,
        negated: negatedAt(line, tokenIndex),
        quoted,
        emphasised,
        cues,
        targetKind: target.targetKind,
        targetWord: target.targetWord,
      };
    },
  );
  const occurrencesBySignal = new Map<string, IronyOccurrence[]>();
  for (const occurrence of occurrences) {
    const existing = occurrencesBySignal.get(occurrence.signalId) ?? [];
    existing.push(occurrence);
    occurrencesBySignal.set(occurrence.signalId, existing);
  }

  const moments = buildMoments(lines, occurrences, signals, options);

  return {
    lines,
    omittedWrittenLineCount,
    omittedWordCount,
    stanzaCount: stanzaSizes.size,
    wordCount: wordsRead,
    options,
    signals,
    customSignalCount,
    excludedSignalCount,
    declared,
    omittedDeclaredCount,
    occurrences,
    occurrencesBySignal,
    moments,
    notes,
  };
}

function buildMoments(
  lines: readonly IronyWrittenLine[],
  occurrences: readonly IronyOccurrence[],
  signals: readonly IronySignal[],
  options: ResolvedOptions,
): IronyMoment[] {
  const signalById = new Map(signals.map((signal) => [signal.id, signal]));
  const byWritten = new Map<number, IronyOccurrence[]>();
  for (const occurrence of occurrences) {
    const existing = byWritten.get(occurrence.writtenIndex) ?? [];
    existing.push(occurrence);
    byWritten.set(occurrence.writtenIndex, existing);
  }
  const moments: IronyMoment[] = [];
  const paired = new Set<string>();

  for (const anchor of occurrences) {
    const complements = IRONY_COMPLEMENTS[anchor.kind];
    if (complements.length === 0) continue;
    if (anchor.negated) continue;
    let nearest: IronyOccurrence | null = null;
    let nearestKey: readonly [number, number, number] | null = null;
    // A set formula completes only against a complement in its
    // own line: a mishap in a neighbouring line is as likely
    // the next scene as the circumstance the formula answers,
    // and the formula stands as a candidate alone without one.
    const reach = anchor.kind === "formula" ? 0 : options.lineWindow;
    for (
      let written = Math.max(0, anchor.writtenIndex - reach);
      written <= Math.min(lines.length - 1, anchor.writtenIndex + reach);
      written++
    ) {
      for (const candidate of byWritten.get(written) ?? []) {
        if (candidate.occurrenceIndex === anchor.occurrenceIndex) continue;
        if (!complements.includes(candidate.kind)) continue;
        if (candidate.negated) continue;
        const lineDistance = Math.abs(
          candidate.writtenIndex - anchor.writtenIndex,
        );
        const tokenDistance =
          candidate.writtenIndex === anchor.writtenIndex
            ? Math.abs(candidate.tokenIndex - anchor.tokenIndex)
            : 0;
        const key = [lineDistance, tokenDistance, candidate.occurrenceIndex] as const;
        if (
          !nearestKey ||
          key[0] < nearestKey[0] ||
          (key[0] === nearestKey[0] && key[1] < nearestKey[1]) ||
          (key[0] === nearestKey[0] &&
            key[1] === nearestKey[1] &&
            key[2] < nearestKey[2])
        ) {
          nearest = candidate;
          nearestKey = key;
        }
      }
    }
    if (!nearest && anchor.kind !== "formula") continue;
    const pairKey = nearest
      ? [anchor.occurrenceIndex, nearest.occurrenceIndex]
          .sort((x, y) => x - y)
          .join(":")
      : `solo:${anchor.occurrenceIndex}`;
    if (paired.has(pairKey)) continue;
    paired.add(pairKey);
    moments.push(
      buildMoment(lines, byWritten, signalById, anchor, nearest),
    );
  }

  moments.sort(
    (x, y) =>
      x.writtenIndices[0] - y.writtenIndices[0] ||
      x.anchorOccurrenceIndex - y.anchorOccurrenceIndex,
  );
  return moments;
}

function buildMoment(
  lines: readonly IronyWrittenLine[],
  byWritten: ReadonlyMap<number, readonly IronyOccurrence[]>,
  signalById: ReadonlyMap<string, IronySignal>,
  anchor: IronyOccurrence,
  complement: IronyOccurrence | null,
): IronyMoment {
  const writtenIndices = distinctInOrder(
    complement
      ? [anchor.writtenIndex, complement.writtenIndex].sort((x, y) => x - y)
      : [anchor.writtenIndex],
  );
  const momentLines = writtenIndices.map((written) => lines[written]);
  const contextKinds = distinctInOrder(
    writtenIndices.flatMap((written) =>
      (byWritten.get(written) ?? []).map((occurrence) => occurrence.kind),
    ),
  );
  const cues = distinctInOrder([
    ...momentLines.flatMap((line) => line.cues),
    ...(anchor.quoted ? ["quoted" as const] : []),
    ...(anchor.emphasised ? ["emphasised" as const] : []),
    ...(complement?.quoted ? ["quoted" as const] : []),
    ...(complement?.emphasised ? ["emphasised" as const] : []),
  ]);
  const order: IronyMomentOrder = !complement
    ? "solo"
    : anchor.writtenIndex < complement.writtenIndex ||
        (anchor.writtenIndex === complement.writtenIndex &&
          anchor.tokenIndex < complement.tokenIndex)
      ? "anchor-first"
      : "complement-first";
  const lineDistance = complement
    ? Math.abs(complement.writtenIndex - anchor.writtenIndex)
    : 0;
  const shape = momentShapeFor(anchor.kind, complement?.kind ?? null);
  const anchorSignal = signalById.get(anchor.signalId);
  const evidence = complement
    ? `"${anchor.displayForm}" (${anchor.kind}) stands ${lineDistance === 0 ? "in the same line as" : `${lineDistance} ${plural(lineDistance, "line")} from`} "${complement.displayForm}" (${complement.kind}), ${order === "anchor-first" ? "anchor first" : "complement first"}.`
    : `"${anchor.displayForm}" (${anchor.kind}) stands with no complementary signal in its own line; the formula wording carries the candidate alone.`;
  const voices = distinctInOrder(
    momentLines
      .map((line) => line.voice)
      .filter((voice): voice is string => voice !== null),
  );
  const sections = distinctInOrder(
    momentLines
      .map((line) => line.section)
      .filter((section): section is string => section !== null),
  );
  return {
    shape,
    anchorSignalId: anchor.signalId,
    anchorKind: anchor.kind,
    anchorForm: anchor.form,
    anchorDisplayForm: anchor.displayForm,
    anchorOccurrenceIndex: anchor.occurrenceIndex,
    complementSignalId: complement?.signalId ?? null,
    complementKind: complement?.kind ?? null,
    complementForm: complement?.form ?? null,
    complementDisplayForm: complement?.displayForm ?? null,
    complementOccurrenceIndex: complement?.occurrenceIndex ?? null,
    order,
    lineDistance,
    writtenIndices,
    lineIndices: momentLines.map((line) => line.lineIndex),
    lineTexts: momentLines.map((line) => line.text),
    contextKinds,
    cues,
    anchorQuoted: anchor.quoted,
    anchorTargetKind: anchor.targetKind,
    anchorTargetWord: anchor.targetWord,
    evidence,
    counterReading:
      anchorSignal?.counterReading ??
      getIronyKind(anchor.kind)?.counterReading ??
      "The wording may stand exactly as written.",
    voices,
    sections,
    stanzaIndices: distinctInOrder(
      momentLines.map((line) => line.stanzaIndex),
    ),
    sameStanza:
      distinctInOrder(momentLines.map((line) => line.stanzaIndex))
        .length <= 1,
    sameVoice: momentLines.some((line) => line.voice === null)
      ? null
      : voices.length <= 1,
    sameSection: momentLines.some((line) => line.section === null)
      ? null
      : sections.length <= 1,
  };
}

/* ------------------------------------------------------------------ */
/* Shared summary shapes                                               */
/* ------------------------------------------------------------------ */

export interface IronyLabelCount {
  label: string;
  count: number;
}

export interface IronyFormCount {
  form: string;
  count: number;
}

export type IronyThirdId = "beginning" | "middle" | "end";

export const IRONY_THIRD_IDS: readonly IronyThirdId[] = [
  "beginning", "middle", "end",
];

export interface IronyThirdCount {
  third: IronyThirdId;
  momentCount: number;
  signalCount: number;
  occurrenceCount: number;
}

function labelCounts<T extends string>(
  values: readonly T[],
): IronyLabelCount[] {
  const counts = new Map<string, number>();
  const firstAt = new Map<string, number>();
  values.forEach((value, index) => {
    counts.set(value, (counts.get(value) ?? 0) + 1);
    if (!firstAt.has(value)) firstAt.set(value, index);
  });
  return [...counts.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort(
      (x, y) =>
        y.count - x.count ||
        (firstAt.get(x.label) ?? 0) - (firstAt.get(y.label) ?? 0),
    );
}

function formCounts(forms: readonly string[]): IronyFormCount[] {
  return labelCounts(forms).map(({ label, count }) => ({
    form: label,
    count,
  }));
}

function thirdOf(writtenIndex: number, writtenLineCount: number): IronyThirdId {
  if (writtenLineCount <= 0) return "beginning";
  const position = writtenIndex / writtenLineCount;
  if (position < 1 / 3) return "beginning";
  if (position < 2 / 3) return "middle";
  return "end";
}

function thirdsFrom(parsed: ParsedInput): IronyThirdCount[] {
  return IRONY_THIRD_IDS.map((third) => {
    const occurrences = parsed.occurrences.filter(
      (occurrence) =>
        thirdOf(occurrence.writtenIndex, parsed.lines.length) === third,
    );
    return {
      third,
      momentCount: parsed.moments.filter(
        (moment) =>
          thirdOf(moment.writtenIndices[0], parsed.lines.length) === third,
      ).length,
      signalCount: distinctInOrder(
        occurrences.map((occurrence) => occurrence.signalId),
      ).length,
      occurrenceCount: occurrences.length,
    };
  });
}

export interface IronyLabelProfile {
  label: string;
  writtenLineCount: number;
  occurrenceCount: number;
  momentCount: number;
  signalIds: readonly string[];
  kinds: readonly IronySignalKind[];
}

function labelProfiles(
  parsed: ParsedInput,
  pick: (line: IronyWrittenLine) => string | null,
): IronyLabelProfile[] {
  const labels = distinctInOrder(
    parsed.lines
      .map(pick)
      .filter((label): label is string => label !== null),
  );
  const profiles = labels.map((label) => {
    const labelLines = parsed.lines.filter((line) => pick(line) === label);
    const writtenSet = new Set(labelLines.map((line) => line.writtenIndex));
    const occurrences = parsed.occurrences.filter((occurrence) =>
      writtenSet.has(occurrence.writtenIndex),
    );
    return {
      label,
      writtenLineCount: labelLines.length,
      occurrenceCount: occurrences.length,
      momentCount: parsed.moments.filter((moment) =>
        moment.writtenIndices.some((written) => writtenSet.has(written)),
      ).length,
      signalIds: distinctInOrder(
        occurrences.map((occurrence) => occurrence.signalId),
      ),
      kinds: distinctInOrder(
        occurrences.map((occurrence) => occurrence.kind),
      ),
    };
  });
  return profiles.slice(0, MAX_IRONY_GROUPS_LISTED);
}

function baseNotes(parsed: ParsedInput): string[] {
  const notes = [...parsed.notes];
  if (parsed.lines.length === 0) {
    notes.push("No written lines were supplied; the reading is empty.");
  } else if (parsed.occurrences.length === 0) {
    notes.push(
      "No catalogued irony signal stands in the written lines. A gap carried by unlisted wording, scene, or structure alone stays invisible until the writer adds its signals.",
    );
  } else if (parsed.moments.length === 0) {
    notes.push(
      "Signals stand in the piece, but no anchor stands within the stated line window of a complementary signal, and no set formula stands alone.",
    );
  }
  return distinctInOrder(notes);
}

/* ------------------------------------------------------------------ */
/* Signal inventory                                                    */
/* ------------------------------------------------------------------ */

export interface IronySignalSummary {
  signalId: string;
  name: string;
  kind: IronySignalKind;
  origin: IronySignalOrigin;
  occurrenceCount: number;
  negatedCount: number;
  quotedCount: number;
  emphasisedCount: number;
  momentCount: number;
  anchorMomentCount: number;
  complementMomentCount: number;
  forms: readonly IronyFormCount[];
  omittedFormCount: number;
  firstWrittenIndex: number;
  lastWrittenIndex: number;
  lineIndices: readonly number[];
  voices: readonly string[];
  sections: readonly string[];
  targetKinds: readonly IronyTargetKind[];
  occurrences: readonly IronyOccurrence[];
  omittedOccurrenceCount: number;
  reading: string;
  counterReading: string;
}

export interface IronyKindCount {
  kind: IronySignalKind;
  signalCount: number;
  occurrenceCount: number;
  momentCount: number;
}

export interface IronyInventoryResult {
  writtenLineCount: number;
  omittedWrittenLineCount: number;
  wordCount: number;
  omittedWordCount: number;
  stanzaCount: number;
  signalCount: number;
  customSignalCount: number;
  excludedSignalCount: number;
  presentSignalCount: number;
  untouchedSignalCount: number;
  occurrenceCount: number;
  negatedOccurrenceCount: number;
  quotedOccurrenceCount: number;
  momentCount: number;
  kindCounts: readonly IronyKindCount[];
  signals: readonly IronySignalSummary[];
  listedSignalCount: number;
  omittedSignalCount: number;
  mostFrequentSignalIds: readonly string[];
  topSignalShare: number;
  notes: readonly string[];
}

function inventoryFrom(parsed: ParsedInput): IronyInventoryResult {
  const summaries: IronySignalSummary[] = [];
  for (const signal of parsed.signals) {
    const occurrences = parsed.occurrencesBySignal.get(signal.id) ?? [];
    if (occurrences.length === 0) continue;
    const forms = formCounts(
      occurrences.map((occurrence) => occurrence.form),
    );
    summaries.push({
      signalId: signal.id,
      name: signal.name,
      kind: signal.kind,
      origin: signal.origin,
      occurrenceCount: occurrences.length,
      negatedCount: occurrences.filter((o) => o.negated).length,
      quotedCount: occurrences.filter((o) => o.quoted).length,
      emphasisedCount: occurrences.filter((o) => o.emphasised).length,
      momentCount: parsed.moments.filter(
        (moment) =>
          moment.anchorSignalId === signal.id ||
          moment.complementSignalId === signal.id,
      ).length,
      anchorMomentCount: parsed.moments.filter(
        (moment) => moment.anchorSignalId === signal.id,
      ).length,
      complementMomentCount: parsed.moments.filter(
        (moment) => moment.complementSignalId === signal.id,
      ).length,
      forms: forms.slice(0, MAX_IRONY_FORMS_LISTED),
      omittedFormCount: Math.max(0, forms.length - MAX_IRONY_FORMS_LISTED),
      firstWrittenIndex: occurrences[0].writtenIndex,
      lastWrittenIndex: occurrences[occurrences.length - 1].writtenIndex,
      lineIndices: distinctInOrder(
        occurrences.map((occurrence) => occurrence.lineIndex),
      ),
      voices: distinctInOrder(
        occurrences
          .map((occurrence) => occurrence.voice)
          .filter((voice): voice is string => voice !== null),
      ),
      sections: distinctInOrder(
        occurrences
          .map((occurrence) => occurrence.section)
          .filter((section): section is string => section !== null),
      ),
      targetKinds: distinctInOrder(
        occurrences.map((occurrence) => occurrence.targetKind),
      ),
      occurrences: occurrences.slice(0, MAX_IRONY_OCCURRENCES_LISTED),
      omittedOccurrenceCount: Math.max(
        0,
        occurrences.length - MAX_IRONY_OCCURRENCES_LISTED,
      ),
      reading: signal.reading,
      counterReading: signal.counterReading,
    });
  }
  summaries.sort(
    (x, y) =>
      y.occurrenceCount - x.occurrenceCount ||
      x.firstWrittenIndex - y.firstWrittenIndex ||
      x.signalId.localeCompare(y.signalId),
  );
  const topCount = summaries[0]?.occurrenceCount ?? 0;
  const kindCounts: IronyKindCount[] = IRONY_KIND_IDS.map((kindId) => ({
    kind: kindId,
    signalCount: summaries.filter((summary) => summary.kind === kindId)
      .length,
    occurrenceCount: parsed.occurrences.filter(
      (occurrence) => occurrence.kind === kindId,
    ).length,
    momentCount: parsed.moments.filter(
      (moment) =>
        moment.anchorKind === kindId || moment.complementKind === kindId,
    ).length,
  })).filter((row) => row.occurrenceCount > 0);
  return {
    writtenLineCount: parsed.lines.length,
    omittedWrittenLineCount: parsed.omittedWrittenLineCount,
    wordCount: parsed.wordCount,
    omittedWordCount: parsed.omittedWordCount,
    stanzaCount: parsed.stanzaCount,
    signalCount: parsed.signals.length,
    customSignalCount: parsed.customSignalCount,
    excludedSignalCount: parsed.excludedSignalCount,
    presentSignalCount: summaries.length,
    untouchedSignalCount: parsed.signals.length - summaries.length,
    occurrenceCount: parsed.occurrences.length,
    negatedOccurrenceCount: parsed.occurrences.filter((o) => o.negated)
      .length,
    quotedOccurrenceCount: parsed.occurrences.filter((o) => o.quoted)
      .length,
    momentCount: parsed.moments.length,
    kindCounts,
    signals: summaries.slice(0, MAX_IRONY_SIGNALS_LISTED),
    listedSignalCount: Math.min(summaries.length, MAX_IRONY_SIGNALS_LISTED),
    omittedSignalCount: Math.max(
      0,
      summaries.length - MAX_IRONY_SIGNALS_LISTED,
    ),
    mostFrequentSignalIds: summaries
      .filter((summary) => summary.occurrenceCount === topCount && topCount > 0)
      .map((summary) => summary.signalId),
    topSignalShare: share(topCount, parsed.occurrences.length),
    notes: baseNotes(parsed),
  };
}

export function analyzeIronyInventory(
  input: IronyDepthTextInput,
): IronyInventoryResult {
  return inventoryFrom(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Candidate moments                                                   */
/* ------------------------------------------------------------------ */

export interface IronyMomentsResult {
  momentCount: number;
  soloFormulaCount: number;
  sameLineMomentCount: number;
  neighbouringMomentCount: number;
  anchorFirstCount: number;
  complementFirstCount: number;
  shapeCounts: readonly IronyLabelCount[];
  anchorKindCounts: readonly IronyLabelCount[];
  complementKindCounts: readonly IronyLabelCount[];
  cueCounts: readonly IronyLabelCount[];
  quotedAnchorCount: number;
  sameVoiceMomentCount: number;
  differentVoiceMomentCount: number;
  unlabelledVoiceMomentCount: number;
  sameStanzaMomentCount: number;
  moments: readonly IronyMoment[];
  listedMomentCount: number;
  omittedMomentCount: number;
  lineWindow: number;
  notes: readonly string[];
}

function momentsFrom(parsed: ParsedInput): IronyMomentsResult {
  const notes = baseNotes(parsed);
  const solo = parsed.moments.filter(
    (moment) => moment.shape === "formula-alone",
  ).length;
  if (solo > 0) {
    notes.push(
      `${solo} set ${plural(solo, "formula")} ${solo === 1 ? "stands" : "stand"} with no complementary signal in the same line and ${solo === 1 ? "is" : "are"} read as a candidate on the formula wording alone.`,
    );
  }
  const negatedAnchors = parsed.occurrences.filter(
    (occurrence) =>
      occurrence.negated &&
      IRONY_COMPLEMENTS[occurrence.kind].length > 0,
  ).length;
  if (negatedAnchors > 0) {
    notes.push(
      `${negatedAnchors} negated anchor ${plural(negatedAnchors, "standing")} ${negatedAnchors === 1 ? "is" : "are"} counted in the inventory but ${negatedAnchors === 1 ? "does" : "do"} not anchor a moment; negated praise states its appraisal plainly.`,
    );
  }
  return {
    momentCount: parsed.moments.length,
    soloFormulaCount: solo,
    sameLineMomentCount: parsed.moments.filter(
      (moment) => moment.lineDistance === 0,
    ).length,
    neighbouringMomentCount: parsed.moments.filter(
      (moment) => moment.lineDistance > 0,
    ).length,
    anchorFirstCount: parsed.moments.filter(
      (moment) => moment.order === "anchor-first",
    ).length,
    complementFirstCount: parsed.moments.filter(
      (moment) => moment.order === "complement-first",
    ).length,
    shapeCounts: labelCounts(parsed.moments.map((moment) => moment.shape)),
    anchorKindCounts: labelCounts(
      parsed.moments.map((moment) => moment.anchorKind),
    ),
    complementKindCounts: labelCounts(
      parsed.moments
        .map((moment) => moment.complementKind)
        .filter((kindId): kindId is IronySignalKind => kindId !== null),
    ),
    cueCounts: labelCounts(
      parsed.moments.flatMap((moment) => moment.cues),
    ),
    quotedAnchorCount: parsed.moments.filter(
      (moment) => moment.anchorQuoted,
    ).length,
    sameVoiceMomentCount: parsed.moments.filter(
      (moment) => moment.sameVoice === true,
    ).length,
    differentVoiceMomentCount: parsed.moments.filter(
      (moment) => moment.sameVoice === false,
    ).length,
    unlabelledVoiceMomentCount: parsed.moments.filter(
      (moment) => moment.sameVoice === null,
    ).length,
    sameStanzaMomentCount: parsed.moments.filter(
      (moment) => moment.sameStanza,
    ).length,
    moments: parsed.moments.slice(0, MAX_IRONY_MOMENTS_LISTED),
    listedMomentCount: Math.min(
      parsed.moments.length,
      MAX_IRONY_MOMENTS_LISTED,
    ),
    omittedMomentCount: Math.max(
      0,
      parsed.moments.length - MAX_IRONY_MOMENTS_LISTED,
    ),
    lineWindow: parsed.options.lineWindow,
    notes: distinctInOrder(notes),
  };
}

export function analyzeIronyMoments(
  input: IronyDepthTextInput,
): IronyMomentsResult {
  return momentsFrom(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Voice and target                                                    */
/* ------------------------------------------------------------------ */

export interface IronyVoiceTargetResult {
  voiceProfiles: readonly IronyLabelProfile[];
  sectionProfiles: readonly IronyLabelProfile[];
  unlabelledVoiceLineCount: number;
  unlabelledSectionLineCount: number;
  targetCounts: readonly IronyLabelCount[];
  momentTargetCounts: readonly IronyLabelCount[];
  selfDirectedMomentCount: number;
  addressedMomentCount: number;
  fateTargetMomentCount: number;
  namedTargetMomentCount: number;
  quotedOccurrenceCount: number;
  quotedAnchorMomentCount: number;
  sameVoiceMomentCount: number;
  differentVoiceMomentCount: number;
  targetWindowWords: number;
  notes: readonly string[];
}

function voiceTargetFrom(parsed: ParsedInput): IronyVoiceTargetResult {
  const notes = baseNotes(parsed);
  if (parsed.lines.some((line) => line.voice === null)) {
    notes.push(
      "Lines with no voice label are never assigned a guessed voice; moments touching them read as unlabelled for voice.",
    );
  }
  return {
    voiceProfiles: labelProfiles(parsed, (line) => line.voice),
    sectionProfiles: labelProfiles(parsed, (line) => line.section),
    unlabelledVoiceLineCount: parsed.lines.filter(
      (line) => line.voice === null,
    ).length,
    unlabelledSectionLineCount: parsed.lines.filter(
      (line) => line.section === null,
    ).length,
    targetCounts: labelCounts(
      parsed.occurrences.map((occurrence) => occurrence.targetKind),
    ),
    momentTargetCounts: labelCounts(
      parsed.moments.map((moment) => moment.anchorTargetKind),
    ),
    selfDirectedMomentCount: parsed.moments.filter(
      (moment) => moment.anchorTargetKind === "self",
    ).length,
    addressedMomentCount: parsed.moments.filter(
      (moment) => moment.anchorTargetKind === "addressed",
    ).length,
    fateTargetMomentCount: parsed.moments.filter(
      (moment) => moment.anchorTargetKind === "fate-or-universe",
    ).length,
    namedTargetMomentCount: parsed.moments.filter(
      (moment) => moment.anchorTargetKind === "named-candidate",
    ).length,
    quotedOccurrenceCount: parsed.occurrences.filter((o) => o.quoted)
      .length,
    quotedAnchorMomentCount: parsed.moments.filter(
      (moment) => moment.anchorQuoted,
    ).length,
    sameVoiceMomentCount: parsed.moments.filter(
      (moment) => moment.sameVoice === true,
    ).length,
    differentVoiceMomentCount: parsed.moments.filter(
      (moment) => moment.sameVoice === false,
    ).length,
    targetWindowWords: parsed.options.targetWindowWords,
    notes: distinctInOrder(notes),
  };
}

export function analyzeIronyVoiceTarget(
  input: IronyDepthTextInput,
): IronyVoiceTargetResult {
  return voiceTargetFrom(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Echo and return                                                     */
/* ------------------------------------------------------------------ */

export interface IronyReturningSignal {
  signalId: string;
  kind: IronySignalKind;
  occurrenceCount: number;
  firstWrittenIndex: number;
  lastWrittenIndex: number;
  /** Written lines between first and last standing. */
  spanLines: number;
  /** Standings with mishap wording inside the stated window. */
  withMishapNearCount: number;
  /** Standings with no mishap wording inside the window. */
  withoutMishapNearCount: number;
  firstWithMishapNear: boolean;
  lastWithMishapNear: boolean;
  /**
   * Company changed between first and last standing:
   * "gained-mishap", "lost-mishap", or null when it did not.
   */
  turnedEcho: "gained-mishap" | "lost-mishap" | null;
  lineIndices: readonly number[];
}

export interface IronyRepeatedLine {
  /** Normalized line wording. */
  text: string;
  count: number;
  lineIndices: readonly number[];
  signalIds: readonly string[];
}

export interface IronyKindTransition {
  from: IronySignalKind;
  to: IronySignalKind;
  count: number;
}

export interface IronyEchoResult {
  returningSignalCount: number;
  returningSignals: readonly IronyReturningSignal[];
  omittedReturningSignalCount: number;
  turnedEchoCount: number;
  turnedEchoSignalIds: readonly string[];
  repeatedLineCount: number;
  repeatedLines: readonly IronyRepeatedLine[];
  /** Compressed kind succession, capped in listing only. */
  kindSequence: readonly IronySignalKind[];
  kindSequenceLength: number;
  omittedKindSequenceCount: number;
  kindTransitions: readonly IronyKindTransition[];
  anchorFirstMomentCount: number;
  complementFirstMomentCount: number;
  notes: readonly string[];
}

function mishapNear(
  parsed: ParsedInput,
  occurrence: IronyOccurrence,
): boolean {
  return parsed.occurrences.some(
    (other) =>
      other.kind === "adverse" &&
      !other.negated &&
      other.occurrenceIndex !== occurrence.occurrenceIndex &&
      Math.abs(other.writtenIndex - occurrence.writtenIndex) <=
        parsed.options.lineWindow,
  );
}

function echoFrom(parsed: ParsedInput): IronyEchoResult {
  const returning: IronyReturningSignal[] = [];
  for (const signal of parsed.signals) {
    const occurrences = parsed.occurrencesBySignal.get(signal.id) ?? [];
    if (occurrences.length < 2) continue;
    const nearFlags = occurrences.map((occurrence) =>
      mishapNear(parsed, occurrence),
    );
    const first = nearFlags[0];
    const last = nearFlags[nearFlags.length - 1];
    returning.push({
      signalId: signal.id,
      kind: signal.kind,
      occurrenceCount: occurrences.length,
      firstWrittenIndex: occurrences[0].writtenIndex,
      lastWrittenIndex: occurrences[occurrences.length - 1].writtenIndex,
      spanLines:
        occurrences[occurrences.length - 1].writtenIndex -
        occurrences[0].writtenIndex,
      withMishapNearCount: nearFlags.filter(Boolean).length,
      withoutMishapNearCount: nearFlags.filter((flag) => !flag).length,
      firstWithMishapNear: first,
      lastWithMishapNear: last,
      turnedEcho:
        !first && last
          ? "gained-mishap"
          : first && !last
            ? "lost-mishap"
            : null,
      lineIndices: distinctInOrder(
        occurrences.map((occurrence) => occurrence.lineIndex),
      ),
    });
  }
  returning.sort(
    (x, y) =>
      y.occurrenceCount - x.occurrenceCount ||
      x.firstWrittenIndex - y.firstWrittenIndex ||
      x.signalId.localeCompare(y.signalId),
  );

  const lineGroups = new Map<
    string,
    { count: number; lineIndices: number[]; writtenIndices: number[] }
  >();
  for (const line of parsed.lines) {
    const key = normalizeIronyWords(line.text).join(" ");
    if (!key) continue;
    const group = lineGroups.get(key) ?? {
      count: 0,
      lineIndices: [],
      writtenIndices: [],
    };
    group.count++;
    group.lineIndices.push(line.lineIndex);
    group.writtenIndices.push(line.writtenIndex);
    lineGroups.set(key, group);
  }
  const repeatedLines: IronyRepeatedLine[] = [];
  for (const [text, group] of lineGroups) {
    if (group.count < 2) continue;
    const signalIds = distinctInOrder(
      parsed.occurrences
        .filter((occurrence) =>
          group.writtenIndices.includes(occurrence.writtenIndex),
        )
        .map((occurrence) => occurrence.signalId),
    );
    if (signalIds.length === 0) continue;
    repeatedLines.push({
      text,
      count: group.count,
      lineIndices: group.lineIndices,
      signalIds,
    });
  }
  repeatedLines.sort(
    (x, y) => y.count - x.count || x.lineIndices[0] - y.lineIndices[0],
  );

  const kindSequence: IronySignalKind[] = [];
  for (const occurrence of parsed.occurrences) {
    if (kindSequence[kindSequence.length - 1] !== occurrence.kind) {
      kindSequence.push(occurrence.kind);
    }
  }
  const transitionCounts = new Map<string, IronyKindTransition>();
  for (let i = 1; i < kindSequence.length; i++) {
    const from = kindSequence[i - 1];
    const to = kindSequence[i];
    const key = `${from}->${to}`;
    const existing = transitionCounts.get(key);
    if (existing) existing.count++;
    else transitionCounts.set(key, { from, to, count: 1 });
  }
  const kindTransitions = [...transitionCounts.values()].sort(
    (x, y) =>
      y.count - x.count ||
      x.from.localeCompare(y.from) ||
      x.to.localeCompare(y.to),
  );

  const turned = returning.filter((entry) => entry.turnedEcho !== null);
  const notes = baseNotes(parsed);
  if (turned.length > 0) {
    notes.push(
      `${turned.length} returning ${plural(turned.length, "signal")} ${turned.length === 1 ? "changes" : "change"} company between first and last standing, with mishap wording arriving or leaving inside the stated window.`,
    );
  }
  return {
    returningSignalCount: returning.length,
    returningSignals: returning.slice(0, MAX_IRONY_SIGNALS_LISTED),
    omittedReturningSignalCount: Math.max(
      0,
      returning.length - MAX_IRONY_SIGNALS_LISTED,
    ),
    turnedEchoCount: turned.length,
    turnedEchoSignalIds: turned.map((entry) => entry.signalId),
    repeatedLineCount: repeatedLines.length,
    repeatedLines: repeatedLines.slice(0, MAX_IRONY_SIGNALS_LISTED),
    kindSequence: kindSequence.slice(0, 64),
    kindSequenceLength: kindSequence.length,
    omittedKindSequenceCount: Math.max(0, kindSequence.length - 64),
    kindTransitions: kindTransitions.slice(0, MAX_IRONY_MEETINGS_LISTED),
    anchorFirstMomentCount: parsed.moments.filter(
      (moment) => moment.order === "anchor-first",
    ).length,
    complementFirstMomentCount: parsed.moments.filter(
      (moment) => moment.order === "complement-first",
    ).length,
    notes: distinctInOrder(notes),
  };
}

export function analyzeIronyEcho(
  input: IronyDepthTextInput,
): IronyEchoResult {
  return echoFrom(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Declared irony                                                      */
/* ------------------------------------------------------------------ */

export type DeclaredIronyStatus = "said-present" | "absent";
export type DeclaredMeantStatus = "present" | "absent" | "not-stated";

export interface DeclaredIronyReading {
  name: string;
  saidFormTexts: readonly string[];
  meantFormTexts: readonly string[];
  target: string | null;
  status: DeclaredIronyStatus;
  meantStatus: DeclaredMeantStatus;
  saidCount: number;
  saidLineIndices: readonly number[];
  meantCount: number;
  meantLineIndices: readonly number[];
  /** Said standings with a complementary signal in the window. */
  saidWithComplementCount: number;
  /** Signal kinds standing near a said standing, in order seen. */
  nearbyKinds: readonly IronySignalKind[];
  targetOccurrenceCount: number;
  /** Target standings in or beside a said line, in the window. */
  targetNearSaidCount: number;
  targetLineIndices: readonly number[];
  omittedFormCount: number;
}

export interface IronyDeclaredResult {
  declaredCount: number;
  omittedDeclaredCount: number;
  readings: readonly DeclaredIronyReading[];
  absentDeclaredNames: readonly string[];
  saidPresentDeclaredNames: readonly string[];
  meantAbsentDeclaredNames: readonly string[];
  /** Candidate moments whose anchor meets no declared said wording. */
  undeclaredCandidateCount: number;
  undeclaredCandidateShapes: readonly IronyLabelCount[];
  notes: readonly string[];
}

function declaredFrom(parsed: ParsedInput): IronyDeclaredResult {
  const readings: DeclaredIronyReading[] = parsed.declared.map(
    (declared) => {
      const said = findFormPositions(parsed.lines, declared.saidForms);
      const meant = findFormPositions(parsed.lines, declared.meantForms);
      const targetPositions =
        declared.targetWords.length > 0
          ? findFormPositions(parsed.lines, [declared.targetWords])
          : [];
      let saidWithComplementCount = 0;
      const nearbyKinds: IronySignalKind[] = [];
      for (const position of said) {
        const nearby = parsed.occurrences.filter(
          (occurrence) =>
            Math.abs(occurrence.writtenIndex - position.writtenIndex) <=
              parsed.options.lineWindow,
        );
        for (const occurrence of nearby) {
          if (!nearbyKinds.includes(occurrence.kind)) {
            nearbyKinds.push(occurrence.kind);
          }
        }
        if (
          nearby.some(
            (occurrence) =>
              (occurrence.kind === "adverse" ||
                occurrence.kind === "reversal") &&
              !occurrence.negated,
          )
        ) {
          saidWithComplementCount++;
        }
      }
      const targetNearSaidCount = targetPositions.filter((position) =>
        said.some(
          (saidPosition) =>
            Math.abs(position.writtenIndex - saidPosition.writtenIndex) <=
            parsed.options.lineWindow,
        ),
      ).length;
      return {
        name: declared.name,
        saidFormTexts: declared.saidFormTexts,
        meantFormTexts: declared.meantFormTexts,
        target: declared.target,
        status: said.length > 0 ? "said-present" : "absent",
        meantStatus: !declared.meantStated
          ? "not-stated"
          : meant.length > 0
            ? "present"
            : "absent",
        saidCount: said.length,
        saidLineIndices: distinctInOrder(
          said.map((position) => position.lineIndex),
        ),
        meantCount: meant.length,
        meantLineIndices: distinctInOrder(
          meant.map((position) => position.lineIndex),
        ),
        saidWithComplementCount,
        nearbyKinds,
        targetOccurrenceCount: targetPositions.length,
        targetNearSaidCount,
        targetLineIndices: distinctInOrder(
          targetPositions.map((position) => position.lineIndex),
        ),
        omittedFormCount: declared.omittedFormCount,
      };
    },
  );

  const declaredSaidKeys = new Set<string>();
  for (const declared of parsed.declared) {
    for (const text of declared.saidFormTexts) declaredSaidKeys.add(text);
  }
  const undeclared = parsed.moments.filter((moment) => {
    if (declaredSaidKeys.has(moment.anchorForm)) return false;
    const anchorWords = new Set(normalizeIronyWords(moment.anchorForm));
    for (const key of declaredSaidKeys) {
      const keyWords = normalizeIronyWords(key);
      if (
        keyWords.length === 1 &&
        [...anchorWords].some((word) =>
          [...formBaseSet(keyWords[0])].some((base) =>
            ironyWordBases(word).includes(base),
          ),
        )
      ) {
        return false;
      }
    }
    return true;
  });

  const notes = baseNotes(parsed);
  if (parsed.declared.length > 0 && undeclared.length > 0) {
    notes.push(
      `${undeclared.length} candidate ${plural(undeclared.length, "moment")} ${undeclared.length === 1 ? "meets" : "meet"} no declared said wording; declared and candidate readings are kept separate so neither overwrites the other.`,
    );
  }
  return {
    declaredCount: readings.length,
    omittedDeclaredCount: parsed.omittedDeclaredCount,
    readings,
    absentDeclaredNames: readings
      .filter((reading) => reading.status === "absent")
      .map((reading) => reading.name),
    saidPresentDeclaredNames: readings
      .filter((reading) => reading.status === "said-present")
      .map((reading) => reading.name),
    meantAbsentDeclaredNames: readings
      .filter((reading) => reading.meantStatus === "absent")
      .map((reading) => reading.name),
    undeclaredCandidateCount:
      parsed.declared.length > 0 ? undeclared.length : parsed.moments.length,
    undeclaredCandidateShapes: labelCounts(
      (parsed.declared.length > 0 ? undeclared : parsed.moments).map(
        (moment) => moment.shape,
      ),
    ),
    notes: distinctInOrder(notes),
  };
}

export function analyzeDeclaredIronies(
  input: IronyDepthTextInput,
): IronyDeclaredResult {
  return declaredFrom(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* System                                                              */
/* ------------------------------------------------------------------ */

export interface IronyKindMeeting {
  kinds: readonly [IronySignalKind, IronySignalKind];
  count: number;
  lineIndices: readonly number[];
}

export interface IronyKindGroup {
  kinds: readonly IronySignalKind[];
  size: number;
}

export interface IronyCrowdedLine {
  writtenIndex: number;
  lineIndex: number;
  lineText: string;
  occurrenceCount: number;
  kindCount: number;
  kinds: readonly IronySignalKind[];
  signalIds: readonly string[];
}

export interface IronySystemResult {
  presentKindCount: number;
  presentSignalCount: number;
  meetingCount: number;
  neverMeetingKindPairCount: number;
  meetings: readonly IronyKindMeeting[];
  omittedMeetingCount: number;
  isolatedKinds: readonly IronySignalKind[];
  groups: readonly IronyKindGroup[];
  crowdedLine: IronyCrowdedLine | null;
  thirds: readonly IronyThirdCount[];
  stanzaCount: number;
  stanzasWithMomentCount: number;
  stanzaMomentShare: number;
  voiceProfiles: readonly IronyLabelProfile[];
  sectionProfiles: readonly IronyLabelProfile[];
  unlabelledVoiceLineCount: number;
  unlabelledSectionLineCount: number;
  notes: readonly string[];
}

function systemFrom(parsed: ParsedInput): IronySystemResult {
  const presentKinds = IRONY_KIND_IDS.filter((kindId) =>
    parsed.occurrences.some((occurrence) => occurrence.kind === kindId),
  );
  const kindsByLine = new Map<number, Set<IronySignalKind>>();
  for (const occurrence of parsed.occurrences) {
    const existing = kindsByLine.get(occurrence.writtenIndex) ?? new Set();
    existing.add(occurrence.kind);
    kindsByLine.set(occurrence.writtenIndex, existing);
  }
  const meetingMap = new Map<
    string,
    { kinds: [IronySignalKind, IronySignalKind]; lineIndices: number[] }
  >();
  for (const line of parsed.lines) {
    const kinds = [...(kindsByLine.get(line.writtenIndex) ?? [])].sort(
      (x, y) => IRONY_KIND_IDS.indexOf(x) - IRONY_KIND_IDS.indexOf(y),
    );
    for (let i = 0; i < kinds.length; i++) {
      for (let j = i + 1; j < kinds.length; j++) {
        const key = `${kinds[i]}|${kinds[j]}`;
        const existing = meetingMap.get(key) ?? {
          kinds: [kinds[i], kinds[j]] as [IronySignalKind, IronySignalKind],
          lineIndices: [],
        };
        existing.lineIndices.push(line.lineIndex);
        meetingMap.set(key, existing);
      }
    }
  }
  const meetings: IronyKindMeeting[] = [...meetingMap.values()]
    .map((meeting) => ({
      kinds: meeting.kinds,
      count: meeting.lineIndices.length,
      lineIndices: meeting.lineIndices,
    }))
    .sort(
      (x, y) =>
        y.count - x.count ||
        x.lineIndices[0] - y.lineIndices[0] ||
        x.kinds.join("|").localeCompare(y.kinds.join("|")),
    );
  const totalPairs =
    (presentKinds.length * (presentKinds.length - 1)) / 2;

  const neighbours = new Map<IronySignalKind, Set<IronySignalKind>>();
  for (const kindId of presentKinds) neighbours.set(kindId, new Set());
  for (const meeting of meetings) {
    neighbours.get(meeting.kinds[0])?.add(meeting.kinds[1]);
    neighbours.get(meeting.kinds[1])?.add(meeting.kinds[0]);
  }
  const isolatedKinds = presentKinds.filter(
    (kindId) => (neighbours.get(kindId)?.size ?? 0) === 0,
  );
  const seen = new Set<IronySignalKind>();
  const groups: IronyKindGroup[] = [];
  for (const kindId of presentKinds) {
    if (seen.has(kindId)) continue;
    const group: IronySignalKind[] = [];
    const queue = [kindId];
    seen.add(kindId);
    while (queue.length > 0) {
      const current = queue.shift() as IronySignalKind;
      group.push(current);
      for (const neighbour of neighbours.get(current) ?? []) {
        if (!seen.has(neighbour)) {
          seen.add(neighbour);
          queue.push(neighbour);
        }
      }
    }
    if (group.length > 1) {
      group.sort(
        (x, y) => IRONY_KIND_IDS.indexOf(x) - IRONY_KIND_IDS.indexOf(y),
      );
      groups.push({ kinds: group, size: group.length });
    }
  }
  groups.sort(
    (x, y) =>
      y.size - x.size ||
      IRONY_KIND_IDS.indexOf(x.kinds[0]) - IRONY_KIND_IDS.indexOf(y.kinds[0]),
  );

  let crowdedLine: IronyCrowdedLine | null = null;
  for (const line of parsed.lines) {
    const occurrences = parsed.occurrences.filter(
      (occurrence) => occurrence.writtenIndex === line.writtenIndex,
    );
    if (occurrences.length === 0) continue;
    const kinds = distinctInOrder(
      occurrences.map((occurrence) => occurrence.kind),
    );
    if (
      !crowdedLine ||
      kinds.length > crowdedLine.kindCount ||
      (kinds.length === crowdedLine.kindCount &&
        occurrences.length > crowdedLine.occurrenceCount)
    ) {
      crowdedLine = {
        writtenIndex: line.writtenIndex,
        lineIndex: line.lineIndex,
        lineText: line.text,
        occurrenceCount: occurrences.length,
        kindCount: kinds.length,
        kinds,
        signalIds: distinctInOrder(
          occurrences.map((occurrence) => occurrence.signalId),
        ),
      };
    }
  }

  const stanzasWithMoment = distinctInOrder(
    parsed.moments.flatMap((moment) => moment.stanzaIndices),
  ).length;
  return {
    presentKindCount: presentKinds.length,
    presentSignalCount: distinctInOrder(
      parsed.occurrences.map((occurrence) => occurrence.signalId),
    ).length,
    meetingCount: meetings.length,
    neverMeetingKindPairCount: totalPairs - meetings.length,
    meetings: meetings.slice(0, MAX_IRONY_MEETINGS_LISTED),
    omittedMeetingCount: Math.max(
      0,
      meetings.length - MAX_IRONY_MEETINGS_LISTED,
    ),
    isolatedKinds,
    groups,
    crowdedLine,
    thirds: thirdsFrom(parsed),
    stanzaCount: parsed.stanzaCount,
    stanzasWithMomentCount: stanzasWithMoment,
    stanzaMomentShare: share(stanzasWithMoment, parsed.stanzaCount),
    voiceProfiles: labelProfiles(parsed, (line) => line.voice),
    sectionProfiles: labelProfiles(parsed, (line) => line.section),
    unlabelledVoiceLineCount: parsed.lines.filter(
      (line) => line.voice === null,
    ).length,
    unlabelledSectionLineCount: parsed.lines.filter(
      (line) => line.section === null,
    ).length,
    notes: baseNotes(parsed),
  };
}

export function analyzeIronySystem(
  input: IronyDepthTextInput,
): IronySystemResult {
  return systemFrom(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Named shapes                                                        */
/* ------------------------------------------------------------------ */

export type IronyShapeId =
  | "single-dry-aside"
  | "returning-signal"
  | "turned-echo"
  | "frame-of-moments"
  | "late-turn"
  | "crowded-signals"
  | "expectation-arc"
  | "knowledge-gap"
  | "fate-reversal"
  | "self-directed"
  | "quoted-moment"
  | "understatement"
  | "formula-refrain"
  | "declared-absent"
  | "undeclared-candidate";

export interface IronyShapeDefinition {
  id: IronyShapeId;
  name: string;
  tradition: string;
  /** The exact operational rule this shape matches. */
  definition: string;
  limits: string;
  provenance: Provenance;
}

const SHAPE_PROVENANCE: Provenance = {
  ...ORIGINAL_PROVENANCE,
  version: IRONY_DEPTH_VERSION,
  note: "Original authored descriptions of standard irony architectures, stated as exact operational rules; no text copied from any poem or song.",
};

function shape(
  partial: Omit<IronyShapeDefinition, "provenance">,
): IronyShapeDefinition {
  return { ...partial, provenance: SHAPE_PROVENANCE };
}

export const IRONY_SHAPES: readonly IronyShapeDefinition[] = [
  shape({ id: "single-dry-aside", name: "Single dry aside", tradition: "the one-line aside in lyric and scene: a whole stance carried by a single gap", definition: "Exactly one candidate moment stands in the piece.", limits: "One moment may be accident of catalog coverage rather than design; signals the catalog does not know are not counted." }),
  shape({ id: "returning-signal", name: "Returning signal", tradition: "refrain practice: the same dry wording coming back as a stance", definition: "A signal that anchors at least two candidate moments.", limits: "A common word can return by habit; the moments beside each standing are listed so the return can be re-read." }),
  shape({ id: "turned-echo", name: "Turned echo", tradition: "callback practice: a phrase first heard straight, later heard against a mishap, or the reverse", definition: "A returning signal whose first standing has no mishap wording inside the stated window and whose last standing does, or the reverse.", limits: "Company is read only from catalogued mishap wording near the standing; a scene change with no listed wording is not seen." }),
  shape({ id: "frame-of-moments", name: "Frame of moments", tradition: "frame structure: a gap opening a piece and a gap closing it, the middle read between them", definition: "A candidate moment touches the first written line and a candidate moment touches the last written line, in a piece of at least three written lines.", limits: "The two moments need not share wording or subject; the frame names placement, not correspondence." }),
  shape({ id: "late-turn", name: "Late turn", tradition: "the late reversal: a piece that plays straight until its final stretch turns", definition: "The first candidate moment stands in the final third of the written lines, in a piece of at least three written lines.", limits: "Thirds follow written-line position; a long final line can hold the turn earlier in reading time than position suggests." }),
  shape({ id: "crowded-signals", name: "Crowded signals", tradition: "the pile-up: praise, certainty, expectation, and mishap crowding one line until the gap is the line", definition: "A written line carrying at least three signal kinds.", limits: "Crowding names kinds present, not interaction; the kinds may belong to separate clauses." }),
  shape({ id: "expectation-arc", name: "Expectation arc", tradition: "setup and payoff: an expectation stated early, a reversal arriving later to answer it", definition: "An expectation occurrence stands before a reversal occurrence at least two written lines later.", limits: "The reversal may answer a different expectation than the one listed; the standings are named so the arc can be re-read." }),
  shape({ id: "knowledge-gap", name: "Knowledge gap", tradition: "dramatic irony carried in wording: the page marking who does not know", definition: "A candidate moment anchored by knowledge-gap wording.", limits: "Only the wording is read; who actually knows what in the story is the writer's knowledge, measured elsewhere as timing." }),
  shape({ id: "fate-reversal", name: "Fate reversal", tradition: "cosmic irony: plans answered by a larger hand, fate or the universe taking the credit", definition: "A candidate moment anchored by fate wording against reversal or mishap wording.", limits: "Fate wording may be sincere belief; the counter-reading stands beside the moment." }),
  shape({ id: "self-directed", name: "Self-directed moment", tradition: "self-deprecation: the gap aimed at the speaker, genius claimed over one's own blunder", definition: "A candidate moment whose anchor target wording is the self.", limits: "Target is proximity wording on the line; the self pronoun may belong to another clause." }),
  shape({ id: "quoted-moment", name: "Quoted moment", tradition: "character irony: praise in quotation marks, belonging to a speaker the piece may not endorse", definition: "A candidate moment whose anchor stands inside quotation marks.", limits: "Quotation can mark speech, titles, or emphasis as well as distance; the marks are recorded, not their purpose." }),
  shape({ id: "understatement", name: "Understatement", tradition: "litotes and the stiff upper lip: a disaster rated as a bit of a thing", definition: "A candidate moment anchored by understatement wording against mishap wording.", limits: "The shrinking may be tact or precision; the mishap wording beside it is the evidence offered." }),
  shape({ id: "formula-refrain", name: "Formula refrain", tradition: "the catchphrase aside: a set dry formula returning until it is a stance", definition: "A set-formula signal standing at least twice.", limits: "A formula can be used straight on one standing and dry on another; each standing's company is listed in the inventory." }),
  shape({ id: "declared-absent", name: "Declared irony absent", tradition: "intention read against the draft: a declared gap whose said wording never reaches the page", definition: "A declared irony with no standing of its said wording in the written lines.", limits: "Absence is at the stated wording; the gap may be carried in other words or in structure alone." }),
  shape({ id: "undeclared-candidate", name: "Candidate nobody declared", tradition: "the draft outrunning the plan: candidate gaps the writer has not named", definition: "With at least one declaration stated, a candidate moment whose anchor wording meets no declared said wording.", limits: "An undeclared candidate may be sincere wording the catalog happens to know; it is offered for recognition or refusal." }),
];

export const IRONY_SHAPE_IDS: readonly IronyShapeId[] = IRONY_SHAPES.map(
  (entry) => entry.id,
);

export function getIronyShape(id: string): IronyShapeDefinition | null {
  return IRONY_SHAPES.find((entry) => entry.id === id) ?? null;
}

export interface IronyShapeMatch {
  shapeId: IronyShapeId;
  signalIds: readonly string[];
  lineIndices: readonly number[];
  evidence: string;
}

export interface IronyShapesResult {
  matchedShapeIds: readonly IronyShapeId[];
  matchCount: number;
  matches: readonly IronyShapeMatch[];
  omittedMatchCount: number;
  notes: readonly string[];
}

function shapesFrom(
  parsed: ParsedInput,
  echo: IronyEchoResult,
  declared: IronyDeclaredResult,
  system: IronySystemResult,
): IronyShapesResult {
  const matches: IronyShapeMatch[] = [];
  const add = (
    shapeId: IronyShapeId,
    signalIds: readonly string[],
    lineIndices: readonly number[],
    evidence: string,
  ) => {
    matches.push({
      shapeId,
      signalIds: distinctInOrder(signalIds),
      lineIndices: distinctInOrder(lineIndices),
      evidence,
    });
  };
  const moments = parsed.moments;

  if (moments.length === 1) {
    add(
      "single-dry-aside",
      [moments[0].anchorSignalId],
      moments[0].lineIndices,
      `One candidate moment stands in the piece: ${moments[0].evidence}`,
    );
  }

  const anchorCounts = new Map<string, IronyMoment[]>();
  for (const moment of moments) {
    const existing = anchorCounts.get(moment.anchorSignalId) ?? [];
    existing.push(moment);
    anchorCounts.set(moment.anchorSignalId, existing);
  }
  for (const [signalId, signalMoments] of anchorCounts) {
    if (signalMoments.length < 2) continue;
    add(
      "returning-signal",
      [signalId],
      signalMoments.flatMap((moment) => moment.lineIndices),
      `"${signalMoments[0].anchorDisplayForm}" anchors ${signalMoments.length} candidate moments.`,
    );
  }

  for (const entry of echo.returningSignals) {
    if (!entry.turnedEcho) continue;
    add(
      "turned-echo",
      [entry.signalId],
      entry.lineIndices,
      entry.turnedEcho === "gained-mishap"
        ? `The signal first stands with no mishap wording inside the window and last stands with mishap wording inside it, across ${entry.spanLines} written lines.`
        : `The signal first stands with mishap wording inside the window and last stands with none inside it, across ${entry.spanLines} written lines.`,
    );
  }

  if (parsed.lines.length >= 3 && moments.length > 0) {
    const first = moments.filter((moment) =>
      moment.writtenIndices.includes(0),
    );
    const last = moments.filter((moment) =>
      moment.writtenIndices.includes(parsed.lines.length - 1),
    );
    if (first.length > 0 && last.length > 0) {
      add(
        "frame-of-moments",
        [
          ...first.map((moment) => moment.anchorSignalId),
          ...last.map((moment) => moment.anchorSignalId),
        ],
        [
          ...first.flatMap((moment) => moment.lineIndices),
          ...last.flatMap((moment) => moment.lineIndices),
        ],
        "A candidate moment touches the first written line and a candidate moment touches the last.",
      );
    }
    if (
      thirdOf(moments[0].writtenIndices[0], parsed.lines.length) === "end"
    ) {
      add(
        "late-turn",
        [moments[0].anchorSignalId],
        moments[0].lineIndices,
        "The first candidate moment stands in the final third of the written lines.",
      );
    }
  }

  if (system.crowdedLine && system.crowdedLine.kindCount >= 3) {
    add(
      "crowded-signals",
      system.crowdedLine.signalIds,
      [system.crowdedLine.lineIndex],
      `One written line carries ${system.crowdedLine.kindCount} signal kinds: ${system.crowdedLine.kinds.join(", ")}.`,
    );
  }

  const expectations = parsed.occurrences.filter(
    (occurrence) => occurrence.kind === "expectation" && !occurrence.negated,
  );
  const reversals = parsed.occurrences.filter(
    (occurrence) => occurrence.kind === "reversal" && !occurrence.negated,
  );
  for (const expectation of expectations) {
    const reversal = reversals.find(
      (candidate) =>
        candidate.writtenIndex >= expectation.writtenIndex + 2,
    );
    if (!reversal) continue;
    add(
      "expectation-arc",
      [expectation.signalId, reversal.signalId],
      [expectation.lineIndex, reversal.lineIndex],
      `"${expectation.displayForm}" states an expectation and "${reversal.displayForm}" turns the course ${reversal.writtenIndex - expectation.writtenIndex} written lines later.`,
    );
    break;
  }

  for (const moment of moments) {
    if (moment.shape === "knowledge-gap") {
      add("knowledge-gap", [moment.anchorSignalId], moment.lineIndices, moment.evidence);
    }
    if (moment.shape === "fate-reversal") {
      add("fate-reversal", [moment.anchorSignalId], moment.lineIndices, moment.evidence);
    }
    if (moment.anchorTargetKind === "self") {
      add(
        "self-directed",
        [moment.anchorSignalId],
        moment.lineIndices,
        `The anchor "${moment.anchorDisplayForm}" stands near self wording ("${moment.anchorTargetWord ?? ""}").`,
      );
    }
    if (moment.anchorQuoted) {
      add(
        "quoted-moment",
        [moment.anchorSignalId],
        moment.lineIndices,
        `The anchor "${moment.anchorDisplayForm}" stands inside quotation marks.`,
      );
    }
    if (moment.shape === "understatement-of-mishap") {
      add("understatement", [moment.anchorSignalId], moment.lineIndices, moment.evidence);
    }
  }

  for (const signal of parsed.signals) {
    if (signal.kind !== "formula") continue;
    const occurrences = parsed.occurrencesBySignal.get(signal.id) ?? [];
    if (occurrences.length < 2) continue;
    add(
      "formula-refrain",
      [signal.id],
      occurrences.map((occurrence) => occurrence.lineIndex),
      `The set formula "${occurrences[0].displayForm}" stands ${occurrences.length} times.`,
    );
  }

  for (const reading of declared.readings) {
    if (reading.status !== "absent") continue;
    add(
      "declared-absent",
      [],
      [],
      `The declared irony "${reading.name}" has no standing of its said wording (${reading.saidFormTexts.join(", ")}) in the written lines.`,
    );
  }
  if (declared.declaredCount > 0 && declared.undeclaredCandidateCount > 0) {
    add(
      "undeclared-candidate",
      [],
      [],
      `${declared.undeclaredCandidateCount} candidate ${plural(declared.undeclaredCandidateCount, "moment")} ${declared.undeclaredCandidateCount === 1 ? "meets" : "meet"} no declared said wording.`,
    );
  }

  const matchedShapeIds = IRONY_SHAPE_IDS.filter((shapeId) =>
    matches.some((match) => match.shapeId === shapeId),
  );
  const listed = matches.slice(0, 64);
  return {
    matchedShapeIds,
    matchCount: matches.length,
    matches: listed,
    omittedMatchCount: Math.max(0, matches.length - listed.length),
    notes: baseNotes(parsed),
  };
}

export function analyzeIronyShapes(
  input: IronyDepthTextInput,
): IronyShapesResult {
  const parsed = parseInput(input);
  return shapesFrom(
    parsed,
    echoFrom(parsed),
    declaredFrom(parsed),
    systemFrom(parsed),
  );
}

/* ------------------------------------------------------------------ */
/* Aggregate                                                           */
/* ------------------------------------------------------------------ */

export interface IronyDepthAnalysis {
  version: string;
  inventory: IronyInventoryResult;
  moments: IronyMomentsResult;
  voiceTarget: IronyVoiceTargetResult;
  echo: IronyEchoResult;
  declared: IronyDeclaredResult;
  system: IronySystemResult;
  shapes: IronyShapesResult;
  summary: readonly string[];
  notes: readonly string[];
  assumptions: readonly string[];
}

export const IRONY_DEPTH_ASSUMPTIONS: readonly string[] = [
  "A candidate moment is a candidate whose evidence is observable wording: an anchor signal standing within the stated window of a complementary signal, or a set formula standing alone. Whether the anchor means its opposite is the writer's reading, and the counter-reading stands beside every moment.",
  "Negated praise and negated mishap wording are counted in the inventory but never anchor or complete a moment.",
  "The catalog is an authored starting vocabulary. A gap carried by unlisted wording is invisible until the writer adds its signals, and a listed word carries its signal in sincere uses as well as dry ones. Where signals overlap, the longer wording stands and the shorter is not counted twice.",
  "Target is proximity wording on the anchor's line, and quotation marks are recorded without their purpose. Unlabelled lines are never assigned a guessed voice or section.",
  "Declared irony is read at the wording stated. The meant side often never reaches the page, so an absent meant wording is named plainly and never treated as a shortfall.",
  "Tables follow occurrence count then first appearance, or first appearance alone, never worth.",
];

export function analyzeIronyDepth(
  input: IronyDepthTextInput,
): IronyDepthAnalysis {
  const parsed = parseInput(input);
  const inventory = inventoryFrom(parsed);
  const moments = momentsFrom(parsed);
  const voiceTarget = voiceTargetFrom(parsed);
  const echo = echoFrom(parsed);
  const declared = declaredFrom(parsed);
  const system = systemFrom(parsed);
  const shapes = shapesFrom(parsed, echo, declared, system);

  const summary: string[] = [];
  if (parsed.lines.length === 0) {
    summary.push("No written lines were supplied; the irony reading is empty.");
  } else {
    summary.push(
      `${inventory.presentSignalCount} catalogued ${plural(inventory.presentSignalCount, "signal")} ${inventory.presentSignalCount === 1 ? "stands" : "stand"} in ${parsed.lines.length} written ${plural(parsed.lines.length, "line")} (${inventory.occurrenceCount} ${plural(inventory.occurrenceCount, "standing")}), across ${system.presentKindCount} signal ${plural(system.presentKindCount, "kind")}.`,
    );
    summary.push(
      `${moments.momentCount} candidate ${plural(moments.momentCount, "moment")} ${moments.momentCount === 1 ? "stands" : "stand"} where an anchor signal meets a complementary signal inside the stated window${moments.soloFormulaCount > 0 ? `, ${moments.soloFormulaCount} of them a set formula standing alone` : ""}. Each moment names both wordings and the plain reading beside it.`,
    );
    if (echo.turnedEchoCount > 0) {
      summary.push(
        `${echo.turnedEchoCount} returning ${plural(echo.turnedEchoCount, "signal")} ${echo.turnedEchoCount === 1 ? "changes" : "change"} company between first and last standing, mishap wording arriving or leaving inside the window.`,
      );
    }
    if (declared.declaredCount > 0) {
      summary.push(
        `${declared.declaredCount} declared ${plural(declared.declaredCount, "irony")} ${declared.declaredCount === 1 ? "was" : "were"} read against the page; ${declared.undeclaredCandidateCount} candidate ${plural(declared.undeclaredCandidateCount, "moment")} ${declared.undeclaredCandidateCount === 1 ? "meets" : "meet"} no declared said wording.`,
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
    ...moments.notes,
    ...voiceTarget.notes,
    ...echo.notes,
    ...declared.notes,
    ...system.notes,
    ...shapes.notes,
  ]);
  return {
    version: IRONY_DEPTH_VERSION,
    inventory,
    moments,
    voiceTarget,
    echo,
    declared,
    system,
    shapes,
    summary,
    notes,
    assumptions: IRONY_DEPTH_ASSUMPTIONS,
  };
}
