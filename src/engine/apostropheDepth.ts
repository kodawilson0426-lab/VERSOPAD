// Apostrophe depth analyzer (wave 30, lane 2; the turn toward
// someone or something that cannot answer in the ordinary way —
// an absent or dead person, an abstraction, a nonhuman thing, a
// deity or muse, the self, an imagined audience — together with
// the rhetorical questions that often carry that turn, read only
// where the page leaves observable wording: catalogued address
// signals, vocative and second-person wording standing near a
// catalogued addressee, question forms and what follows them,
// and the framing that tells a reader whether the absence is
// acknowledged, the presence imagined, the turn direct, the
// shape a letter, or the speech an invocation. Descriptive
// readings in the engine's §4.0 spirit).
//
// Neighbouring modules already read nearby ground, and this
// one is careful not to re-read it:
//   - engine/personificationDepth.ts reads traits lent to
//     nonhuman things. Here "o moon" is not read as a trait;
//     the observable shape is a turn of address toward an
//     addressee, and the reading names who is turned toward
//     and whether the wording expects an answer.
//   - engine/voiceDepth.ts reads who is speaking. Here voice
//     and section are carriers only: which voice turns toward
//     which kind of addressee, and whether kinds are ever
//     given to the same voice.
//   - engine/rhetoric.ts reads rhetorical figures in the
//     large. Here a question is read narrowly: its form
//     (wh-, yes-no, tag, negative, exclamatory), the address
//     wording standing in it, and whether a declarative line
//     follows it in the piece as supplied.
//   - engine/letterDepth-style readings elsewhere follow the
//     letter as a document. Here a salutation or sign-off is
//     framing only: wording that presents the turn as written
//     to someone, whether or not a letter exists in the piece.
// This module asks the address questions those leave open,
// over lines that may carry a voice label, a section, and a
// stanza position:
//   - signal inventory: which catalogued signals the page
//     carries — absent address, abstract address, nonhuman
//     address, rhetorical question, and framing — how each is
//     worded, negated, quoted, or emphasised, which addressee
//     stands near it, and where each first and last stands,
//     with the writer's own signals added and any signal
//     removable;
//   - candidate instances: every written line carrying a
//     signal, an addressee turn, or a question mark, read for
//     the kinds present, the addressees and markers standing
//     in it, punctuation cues, quotation, negation, emphasis,
//     and the plain reading beside the turned one;
//   - addressees and turns: every pairing of a catalogued
//     addressee (person, abstraction, nonhuman, invoked
//     figure, self, audience) with turn wording inside a
//     stated word window — vocative "o"/"oh"/"dear", second
//     person, an imperative, a vocative comma — read for
//     order, distance, and the pronouns standing near;
//   - rhetorical questions: every question line read for its
//     form, its address wording, whether it stands in a chain
//     of questions, and whether a declarative line follows it,
//     with the reasons it reads as a rhetorical candidate
//     named one by one;
//   - framing and voice: framing wording that acknowledges
//     the absence ("i know you can't hear me"), imagines the
//     presence ("as if you were here"), turns directly ("o",
//     "listen"), writes a letter ("dear reader", "yours
//     always"), or invokes ("hear my prayer"), what it stands
//     near inside the stated window, and which voices and
//     sections carry which kinds;
//   - declared instances: addresses the writer declares —
//     the wording as written, the addressee and kind where
//     they state them, and the imagined reply wording where
//     they state one — read against the page, with candidate
//     instances nobody declared named;
//   - system and shapes: which signal kinds meet inside a
//     line, linked groups and isolated kinds, distribution
//     across thirds and stanzas, returning signals and
//     addressees, kind succession, the most crowded line, and
//     exact operational matches for address architectures — a
//     single apostrophe, a sustained address, a returning
//     addressee, a question chain, a question left open, an
//     acknowledged absence, an imagined presence, a letter
//     frame, an invocation, voices split by kind, a declared
//     instance absent, a candidate nobody declared, and a
//     piece with no catalogued signal at all — every match
//     listed, none declared the piece's meaning.
//
// Descriptive, not a grade: there is deliberately no score,
// rank, severity, or error field anywhere in this module. A
// piece that speaks to the dead on every line, a piece with
// one "o moon", a piece of plain questions between people in
// a room, and a piece with no signal the catalog knows are
// each described as what they are; all of those shapes have
// long traditions behind them, from hymn and elegy to the
// interview and the plain report. Counts say where the
// wording stands and whom it turns toward; they say nothing
// about whether the addressee is truly absent, whether a
// question truly expects no answer, or whether the turn
// lands, which is the writer's and the reader's knowledge.
//
// Honesty rules, same as the rest of the engine: apostrophe
// lives in a reading, not in spelling, so every instance here
// is a candidate whose evidence names the observable shape
// behind it — the signal wording, the addressee noun, the
// turn marker, their distance, and the cues around them.
// "Mother, where are you" may be elegy, a child calling
// through a house, a character's belief the piece disagrees
// with, or a world where the dead answer, and each signal
// kind carries that counter-reading beside its reading. A
// question mark is observable; expecting no answer is not,
// so a rhetorical candidate always lists its reasons and
// keeps the genuine-question reading beside it. Conventional
// wording ("dear reader", "o my heart", "who knows") is
// counted as the wording it is and named conventional in its
// counter-reading, never settled as fresh invention or dead
// idiom. Negated wording ("do not answer me, moon") is
// counted in the inventory and named in its line, but a line
// whose addresses all stand negated is never read as turning
// in the negated direction; the negation inside a negative
// question ("isn't it") is part of the question form and is
// never read as negating the signal it belongs to. The
// catalogs are authored starting vocabularies, not censuses
// of addressees: a family's own name for its dead stays
// invisible until the writer adds its signal. Form matching
// gathers inflections by shared candidate bases, with guards
// so a stem does not gather its derived kin ("heart" does not
// gather "heartless", "dear" does not gather "dearest" by
// suffix alone — "dearest" is catalogued in its own right);
// where two signals overlap, the longer wording stands
// ("dear moon" over "dear") and the shorter is not counted
// twice. Unlabelled lines are never assigned a guessed voice
// or section, and tables follow occurrence count then first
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

export const APOSTROPHE_DEPTH_VERSION = "apostrophe-depth-1";

/** Written lines read in one piece; more are counted and named. */
export const MAX_APOSTROPHE_LINES = 20_000;
/** Word tokens read in one piece; more are counted and named. */
export const MAX_APOSTROPHE_WORDS = 200_000;
/** Present signals listed; the present count stays exact. */
export const MAX_APOSTROPHE_SIGNALS_LISTED = 24;
/** Instances listed per reading; the instance count stays exact. */
export const MAX_APOSTROPHE_INSTANCES_LISTED = 24;
/** Occurrences listed per signal; the count stays exact. */
export const MAX_APOSTROPHE_OCCURRENCES_LISTED = 24;
/** Addressee turns listed; the turn count stays exact. */
export const MAX_APOSTROPHE_TURNS_LISTED = 24;
/** Question lines listed; the question count stays exact. */
export const MAX_APOSTROPHE_QUESTIONS_LISTED = 24;
/** Co-occurring kind rows listed; the row count stays exact. */
export const MAX_APOSTROPHE_MEETINGS_LISTED = 24;
/** Voice/section/addressee rows listed; counts stay exact. */
export const MAX_APOSTROPHE_GROUPS_LISTED = 128;
/** Writer-added signals read; more are counted and named. */
export const MAX_ADDITIONAL_APOSTROPHE_SIGNALS = 64;
/** Declared instances read; more are counted and named. */
export const MAX_DECLARED_APOSTROPHE_INSTANCES = 64;
/** Forms read per declared or writer-added wording list. */
export const MAX_APOSTROPHE_FORMS_PER_LIST = 24;
/**
 * Default neighbouring written lines across which framing
 * wording still reads as standing beside an address.
 */
export const DEFAULT_APOSTROPHE_LINE_WINDOW = 1;
/**
 * Default word window inside which an addressee and turn
 * wording read as standing together on a line.
 */
export const DEFAULT_APOSTROPHE_ADDRESSEE_WINDOW_WORDS = 4;

/* ------------------------------------------------------------------ */
/* Feature catalog                                                     */
/* ------------------------------------------------------------------ */

export type ApostropheDepthFeatureId =
  | "signal-inventory"
  | "candidate-instances"
  | "addressees-and-turns"
  | "rhetorical-questions"
  | "framing-and-voice"
  | "declared-instances"
  | "system-and-shapes";

export interface ApostropheDepthFeature {
  id: ApostropheDepthFeatureId;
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
  version: APOSTROPHE_DEPTH_VERSION,
  note: "Original authored descriptions of standard apostrophe and rhetorical-question shapes; no verse, examples, or wording copied from any poem or text.",
};

function feature(
  partial: Omit<ApostropheDepthFeature, "provenance">,
): ApostropheDepthFeature {
  return { ...partial, provenance: FEATURE_PROVENANCE };
}

export const APOSTROPHE_DEPTH_FEATURES: readonly ApostropheDepthFeature[] = [
  feature({
    id: "signal-inventory",
    name: "Signal inventory",
    tradition:
      "apostrophe in lyric, elegy, hymn, song, and oratory: the turn toward an absent person, an abstraction, a nonhuman thing, or an invoked figure, and the rhetorical question that asks without expecting an answer",
    definition:
      "The catalogued signals a piece carries — absent address, abstract address, nonhuman address, rhetorical question, and framing — how each is worded, how often it stands negated, quoted, or emphasised, which addressee stands near it, and where it first and last stands.",
    detection:
      "Words and phrases are matched against an authored catalog, each signal carrying its own wordings and kind, with ordinary English inflections folded back to the listed form and derived kin kept apart. Where signals overlap, the longer wording stands and the shorter is not counted again. Negation is read from wording just before the signal; quotation and emphasis from the marks around it; the nearest catalogued addressee inside the stated word window is named beside it.",
    limits:
      "The catalog is a starting vocabulary, not a census of address: a private name for the dead stays invisible until the writer adds it. A listed phrase also stands in plain uses (\"come back\" called through a house), so the inventory describes the signal vocabulary present, not a verdict on any single line; the addressee standing near it is named so the reader can weigh the turn.",
    example: "mother, where are you, o moon, who knows",
  }),
  feature({
    id: "candidate-instances",
    name: "Candidate instances",
    tradition:
      "the turn itself, in elegy, invocation, the unsent letter, and the plain conversation that borrows the same wording",
    definition:
      "Every written line carrying at least one catalogued signal, one addressee turn, or one question mark, read for the kinds present, whether the line addresses an absent person, an abstraction, or a nonhuman thing, asks a rhetorical candidate question, or is framed as acknowledged absence, imagined presence, direct turn, letter, or invocation, with its punctuation cues and the addressees and markers standing in it.",
    detection:
      "A line becomes a candidate instance when a signal stands in it, a catalogued addressee stands within the stated word window of turn wording, or a question mark stands in it. Its shape follows stated rules over the kinds of its unnegated signals, its turns, and its questions. The evidence names the wordings found; the counter-reading names the plain account that stands beside them. A line whose addresses all stand negated is named as negated wording, not read as turning.",
    limits:
      "Standing in a line is observable; the addressee's true absence, and whether an answer is truly expected, are the writer's reading. The speaking-to-mother line may be a phone call the piece has not shown, and the silent one may be tact or precision. An address carried by scene and structure with no catalogued wording is not seen here.",
    example: "dear road, tell me, and the room said nothing back",
  }),
  feature({
    id: "addressees-and-turns",
    name: "Addressees and turns",
    tradition:
      "the vocative and the second person: the grammar by which a speaker turns from describing someone to speaking to them, present or not",
    definition:
      "Every pairing of a catalogued addressee — person, abstraction, nonhuman, invoked figure, self, or audience — with turn wording inside the stated word window, read for the addressee category, the marker kind, their order and distance, and the pronouns standing near the addressee.",
    detection:
      "Addressee nouns and turn markers are matched by form family against authored catalogs. Each addressee occurrence pairs with its nearest valid marker inside the window on the same written line: vocative \"o\", \"oh\", \"dear\", or \"hey\", second-person wording, an imperative verb, a possessive before a self or beloved addressee, or a vocative comma setting the addressee apart. Order records whether the addressee stands before or after the marker.",
    limits:
      "Proximity is not grammar: the nearest marker may belong to another clause, and an addressee noun may be a name, a title, or a person standing in the room. The pairing is a wording observation — an addressee noun standing where turn wording can reach it — and says nothing about whether the addressee can hear.",
    example: "moon, you keep the road, o road, listen",
  }),
  feature({
    id: "rhetorical-questions",
    name: "Rhetorical questions",
    tradition:
      "the rhetorical question (erotema) in oratory, lyric, song, and argument: a question whose wording does the work an answer would do, asked of an absent addressee, an audience, or no one",
    definition:
      "Every question line read for its form — wh-, yes-no, tag, negative, exclamatory — the address wording standing in it, whether it stands in a chain of consecutive questions, and whether a declarative line follows it, with each reason it reads as a rhetorical candidate named.",
    detection:
      "A question line carries a question mark. Its form follows stated rules over its opening and closing wording. It reads as a rhetorical candidate when a catalogued rhetorical signal stands in it, when address wording turns it toward a catalogued addressee, when its form is a tag or negative question, or when it stands in a chain of questions; each reason is listed. Whether a declarative line follows is read from the next written line as supplied.",
    limits:
      "A question mark is observable; expecting no answer is not. The same line may be a genuine question to a person present, an interviewer's prompt, or a quiz, and the genuine-question counter-reading stands beside every candidate. A rhetorical question carried by intonation with no question mark is seen only where a catalogued signal stands.",
    example: "who knows the way home, isn't it late, what is time?",
  }),
  feature({
    id: "framing-and-voice",
    name: "Framing and voice",
    tradition:
      "the teller's hand on the turn: framing that acknowledges the absence, imagines the presence, turns directly, writes a letter, or invokes, and the voices a piece gives its addresses to",
    definition:
      "Framing wording that acknowledges the absence (\"i know you can't hear me\"), imagines the presence (\"as if you were here\"), turns directly (\"o\", \"listen\"), writes a letter (\"dear reader\", \"yours always\"), or invokes (\"hear my prayer\"), what it stands near inside the stated window, and which voices and sections carry which kinds.",
    detection:
      "Framing signals carry their own stance: acknowledged-absence, imagined-presence, direct-turn, letter, or invocation. Voice and section follow the labels the writer supplied; unlabelled lines stay unlabelled. A framing occurrence reads as standing beside an address when a non-framing signal, an addressee turn, or a question stands within the stated line window.",
    limits:
      "Framing is a claim about how to take the turn, not a settlement of it: \"i know you can't hear me\" can be the moment the piece most hopes to be heard, and \"as if you were here\" can be plain stage direction. Proximity is not aim: the framing may belong to another clause entirely.",
    example: "i know you can't hear me, dear diary, hear my prayer",
  }),
  feature({
    id: "declared-instances",
    name: "Declared instances",
    tradition:
      "the writer's stated design read against the draft, as declared readings elsewhere in the engine keep intention and page visibly separate",
    definition:
      "Addresses the writer declares — the wording as written, the addressee and the kind where they state them, and the imagined reply wording where they state one — read against the page: where the declared wording stands, what signals stand near it, whether the reply wording or the addressee wording appears at all, which declarations are absent at their stated wording, and which candidate instances nobody declared.",
    detection:
      "Declared wordings are matched by form family across the written lines. A declaration reads as present or absent at its stated wording; the reply wording reads as present, absent, or not stated. A candidate instance counts as undeclared when none of its signal or turn wordings meets a declared wording and its line carries no declared wording.",
    limits:
      "A declaration is read at the wording stated: an address the writer carries in other words, or in scene and structure alone, reads as absent here, and that absence describes the wording, not the intention. The imagined reply often never reaches the page at all — that is the nature of the turn — so an absent reply wording is an ordinary shape, named plainly.",
    example: "declared: \"o moon\" to the moon, reply \"i keep the road\"",
  }),
  feature({
    id: "system-and-shapes",
    name: "System and shapes",
    tradition:
      "structural reading of a piece as a field of turns: which kinds meet, which stand alone, which addressees return, and the named architectures address can take across a whole draft",
    definition:
      "How the signal kinds present relate to each other — meetings inside a line, linked groups, isolated kinds — how instances distribute across thirds, stanzas, voices, and sections, which signals and addressees return, how kinds succeed each other, and exact matches for named address shapes, from a single apostrophe to a piece with no catalogued signal at all.",
    detection:
      "Two kinds meet when their occurrences share a written line; groups are the connected sets of meeting kinds. Thirds follow written-line position. Each named shape states its operational rule in its definition, and every match lists the signals, addressees, and lines that satisfy it.",
    limits:
      "Sharing a line is not the same as interacting: an addressed moon and a rhetorical question can stand in one line as plain sequence. Shape matches are exact readings of stated rules, offered as architectures to recognise or refuse; a piece can match several shapes, or none, without either saying how it should be built.",
    example: "one addressed moon opening, the same moon silent closing",
  }),
];

export const APOSTROPHE_DEPTH_FEATURE_IDS: readonly ApostropheDepthFeatureId[] =
  APOSTROPHE_DEPTH_FEATURES.map((f) => f.id);

export function getApostropheDepthFeature(
  id: string,
): ApostropheDepthFeature | null {
  return APOSTROPHE_DEPTH_FEATURES.find((f) => f.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Signal catalog                                                      */
/* ------------------------------------------------------------------ */

/** How framing wording asks a turn of address to be taken. */
export type ApostropheFramingStance =
  | "acknowledged-absence"
  | "imagined-presence"
  | "direct-turn"
  | "letter"
  | "invocation"
  | "none";

export const APOSTROPHE_FRAMING_STANCES: readonly ApostropheFramingStance[] = [
  "acknowledged-absence",
  "imagined-presence",
  "direct-turn",
  "letter",
  "invocation",
  "none",
];

export type ApostropheSignalKind =
  | "absent-address"
  | "abstract-address"
  | "nonhuman-address"
  | "rhetorical-question"
  | "framing";

export interface ApostropheKind {
  id: ApostropheSignalKind;
  name: string;
  description: string;
  /** The plain reading that stands against an address here. */
  counterReading: string;
  provenance: Provenance;
}

export const APOSTROPHE_CATALOG_PROVENANCE: Provenance = {
  ...ORIGINAL_PROVENANCE,
  version: APOSTROPHE_DEPTH_VERSION,
  note: "Original authored starting vocabularies of address signals, addressees, and turn markers; writer-extensible lists, not dictionaries of figurative usage.",
};

function kind(
  id: ApostropheSignalKind,
  name: string,
  description: string,
  counterReading: string,
): ApostropheKind {
  return {
    id,
    name,
    description,
    counterReading,
    provenance: APOSTROPHE_CATALOG_PROVENANCE,
  };
}

export const APOSTROPHE_KINDS: readonly ApostropheKind[] = [
  kind(
    "absent-address",
    "Absent address",
    "Speech turned toward a person who is not there to answer in the ordinary way — the dead, the departed, the remembered, the long-unseen: mother, where are you, come back, if you can hear me.",
    "The person may be present, on the phone, in the next room, or expected through the door; the wording of calling and missing is also the wording of ordinary reunion.",
  ),
  kind(
    "abstract-address",
    "Abstract address",
    "Speech turned toward an abstraction given a listener's chair: o death, o time, dear silence, cruel fate.",
    "The abstract noun may stand in plain argument, a title, a settled idiom, or a name, with no listener built on it.",
  ),
  kind(
    "nonhuman-address",
    "Nonhuman address",
    "Speech turned toward a nonhuman thing — moon, wind, river, road, city — as if it could hear and answer: o moon, dear road, tell me.",
    "The thing may be addressed in play, in instruction to a device or animal-quiet machine, in a conventional salutation, or as a name for a person actually present.",
  ),
  kind(
    "rhetorical-question",
    "Rhetorical question",
    "A question whose wording carries its own answer's weight, asked of an absent addressee, an audience, or no one: who knows, what does it matter, isn't it late.",
    "The question may be genuine — asked of a person present who is expected to answer, an interview prompt, or a quiz — and the question mark alone never settles which.",
  ),
  kind(
    "framing",
    "Framing",
    "Wording that tells a reader how to take a turn of address: i know you can't hear me, as if you were here, dear reader, hear my prayer.",
    "The framing may be plain emphasis, habit, a salutation convention, or a discourse marker with no address attached to it at all.",
  ),
];

export const APOSTROPHE_KIND_IDS: readonly ApostropheSignalKind[] =
  APOSTROPHE_KINDS.map((entry) => entry.id);

export function getApostropheKind(id: string): ApostropheKind | null {
  return APOSTROPHE_KINDS.find((entry) => entry.id === id) ?? null;
}

export type ApostropheSignalOrigin = "catalog" | "writer-added";

export interface ApostropheSignal {
  id: string;
  /** Display name, usually the first wording. */
  name: string;
  kind: ApostropheSignalKind;
  /** Framing stance; "none" outside the framing kind. */
  stance: ApostropheFramingStance;
  origin: ApostropheSignalOrigin;
  /** Wordings that carry this signal; inflections gather. */
  forms: readonly string[];
  /** The turn this signal can carry, in plain language. */
  reading: string;
  /** The plain reading that stands against an address. */
  counterReading: string;
  provenance: Provenance;
}

type SignalRow = readonly [
  id: string,
  kind: ApostropheSignalKind,
  forms: readonly string[],
  reading: string,
  stance?: ApostropheFramingStance,
];

const SIGNAL_ROWS: readonly SignalRow[] = [
  // Absent address: speech toward a person not there to answer.
  ["where-are-you", "absent-address", ["where are you", "where have you gone", "where did you go"], "The absent person asked after directly; the question is turned toward someone whose whereabouts are the wound."],
  ["come-back", "absent-address", ["come back to me", "come back", "come home"], "A summons to the departed; return is asked of someone whose return is in doubt."],
  ["can-you-hear-me", "absent-address", ["can you hear me", "if you can hear me", "do you hear me"], "Hearing itself questioned; the speaker checks a channel that may not exist."],
  ["talk-to-me", "absent-address", ["talk to me", "speak to me", "answer me", "say something"], "Speech begged from the absent; any reply at all is the request."],
  ["miss-you", "absent-address", ["i miss you", "miss you", "missing you"], "Missing stated to the missed; the feeling is addressed to its cause."],
  ["without-you", "absent-address", ["without you", "since you left", "since you've been gone", "since you have been gone"], "The present measured against the absence; the departed is the ruler."],
  ["you-are-gone", "absent-address", ["you are gone", "you're gone", "you were gone"], "Goneness stated to the gone; the fact is told to the one it concerns."],
  ["empty-chair", "absent-address", ["your empty chair", "empty chair", "your chair"], "The absent person's place kept and addressed by furniture; the chair stands where the listener sat."],
  ["at-your-grave", "absent-address", ["at your grave", "by your grave", "your grave", "your stone"], "Speech at the grave; the place of the dead is treated as within earshot."],
  ["watch-over-me", "absent-address", ["watch over me", "watch over us", "are you watching", "looking down on me"], "The dead asked to keep watch; care is requested across the absence."],
  ["do-you-remember", "absent-address", ["do you remember", "remember me", "don't forget me", "do not forget me"], "Memory begged from the absent; to be remembered by them is the plea."],
  ["wait-for-me", "absent-address", ["wait for me", "see you again", "until we meet again", "meet again"], "A future meeting arranged with the absent; parting is framed as temporary."],
  ["farewell", "absent-address", ["farewell", "goodbye", "rest in peace", "sleep well"], "Leave-taking addressed to the leaving or the left; the goodbye is spoken to its subject."],
  ["dear-mother", "absent-address", ["dear mother", "dear mama", "dear mom"], "A mother saluted as correspondent; the salutation turns toward her whether she can read it or not."],
  ["dear-father", "absent-address", ["dear father", "dear papa", "dear dad"], "A father saluted as correspondent; the turn is in the salutation."],
  ["dear-friend", "absent-address", ["dear friend", "old friend", "my friend"], "A friend saluted across distance or time; friendship is addressed, not merely mentioned."],
  ["dear-sister", "absent-address", ["dear sister", "dear brother"], "A sibling saluted as correspondent; kinship is given a listener's chair."],
  ["dear-lover", "absent-address", ["dear lover", "my beloved", "beloved", "dearest"], "The beloved saluted directly; love's addressee is named in the vocative."],
  ["dear-stranger", "absent-address", ["dear stranger", "stranger"], "A stranger addressed as if known; the turn creates the relation it speaks into."],
  ["dear-child", "absent-address", ["dear child", "my child", "little one"], "A child addressed across absence or years; the speaker speaks to who the child was or will be."],
  ["dear-grandmother", "absent-address", ["dear grandmother", "dear grandfather", "dear grandma", "dear grandpa"], "A grandparent saluted as correspondent; the generation before is given a listener's chair."],
  ["mother-where", "absent-address", ["mother where", "father where", "mama where"], "A parent named and asked after in one breath; the vocative and the question meet."],
  ["i-wish-you", "absent-address", ["i wish you were here", "wish you were here", "wish you could see"], "The absent wished present; the wish is addressed to the one it would restore."],
  ["tell-me-you", "absent-address", ["tell me you", "say you remember", "say you'll"], "Words put in the absent mouth and asked for; the reply is scripted by the asker."],
  // Abstract address: an abstraction given a listener's chair.
  ["o-death", "abstract-address", ["o death", "oh death", "dear death", "come death", "death come"], "Death addressed as a visitor who can be summoned, begged, or refused."],
  ["o-time", "abstract-address", ["o time", "oh time", "dear time", "time tell me", "time wait"], "Time addressed as an agent who can be asked to pause, tell, or relent."],
  ["o-love", "abstract-address", ["o love", "oh love", "dear love", "love where", "love tell me"], "Love addressed as a person who arrives, leaves, and might answer for itself."],
  ["o-fate", "abstract-address", ["o fate", "oh fate", "cruel fate", "dear fate"], "Fate addressed as the author of events, answerable for the plot."],
  ["o-fortune", "abstract-address", ["o fortune", "oh fortune", "lady fortune", "fortune smile"], "Fortune addressed as a patron whose favour can be courted."],
  ["o-silence", "abstract-address", ["o silence", "oh silence", "dear silence", "silence speak"], "Silence addressed and asked to speak; the absence of sound is given a voice to withhold."],
  ["o-darkness", "abstract-address", ["o darkness", "oh darkness", "dear darkness", "hello darkness"], "Darkness greeted as company; the dark is treated as someone who has arrived."],
  ["o-memory", "abstract-address", ["o memory", "oh memory", "dear memory", "memory tell me"], "Memory addressed as a keeper who can be asked to return or release what it holds."],
  ["o-grief", "abstract-address", ["o grief", "oh grief", "dear grief", "grief come"], "Grief addressed as a houseguest; sorrow is spoken to, not only felt."],
  ["o-hope", "abstract-address", ["o hope", "oh hope", "dear hope", "hope stay"], "Hope addressed and asked to stay; expectation is given a listener's chair."],
  ["o-fear", "abstract-address", ["o fear", "oh fear", "dear fear"], "Fear addressed directly; the feeling is faced as an interlocutor."],
  ["o-truth", "abstract-address", ["o truth", "oh truth", "dear truth", "truth tell me"], "Truth addressed as a witness who can be called to testify."],
  ["o-history", "abstract-address", ["o history", "oh history", "dear history"], "History addressed as a judge or a correspondent across the years."],
  ["o-future", "abstract-address", ["o future", "oh future", "dear future", "future self"], "The future, or the future self, addressed as someone who will read this."],
  ["o-past", "abstract-address", ["o past", "oh past", "dear past"], "The past addressed as a place that might still answer its mail."],
  ["o-heaven", "abstract-address", ["o heaven", "oh heaven", "dear heaven", "heaven help"], "Heaven addressed as a court of appeal above the scene."],
  ["o-hell", "abstract-address", ["o hell", "oh hell"], "Hell addressed in curse or dread; the place below is spoken to."],
  ["o-anger", "abstract-address", ["o anger", "oh anger", "dear anger"], "Anger addressed as company kept; the temper is given a chair."],
  ["o-joy", "abstract-address", ["o joy", "oh joy", "dear joy"], "Joy greeted as a visitor whose arrival is announced to itself."],
  ["o-sorrow", "abstract-address", ["o sorrow", "oh sorrow", "dear sorrow"], "Sorrow addressed as a companion on the road."],
  // Nonhuman address: a thing turned toward as if it could hear.
  ["o-moon", "nonhuman-address", ["o moon", "oh moon", "dear moon", "moon tell me"], "The moon addressed as witness and confidant of the night."],
  ["o-wind", "nonhuman-address", ["o wind", "oh wind", "dear wind", "wind carry"], "The wind addressed as a messenger who can carry words away."],
  ["o-river", "nonhuman-address", ["o river", "oh river", "dear river", "river tell me"], "The river addressed as an old keeper of crossings."],
  ["o-sea", "nonhuman-address", ["o sea", "oh sea", "dear sea", "o ocean", "dear ocean"], "The sea addressed as a power that takes and returns."],
  ["o-stars", "nonhuman-address", ["o stars", "oh stars", "dear stars", "o star"], "The stars addressed as distant witnesses who might look down."],
  ["o-earth", "nonhuman-address", ["o earth", "oh earth", "dear earth", "mother earth"], "The earth addressed as mother, keeper, or grave."],
  ["o-sky", "nonhuman-address", ["o sky", "oh sky", "dear sky"], "The sky addressed as the ceiling that hears everything under it."],
  ["o-night", "nonhuman-address", ["o night", "oh night", "dear night", "night tell me"], "The night addressed as the hour's person, asked to keep or reveal."],
  ["o-morning", "nonhuman-address", ["o morning", "oh morning", "dear morning", "good morning"], "The morning greeted as an arrival; the day is saluted at its door."],
  ["o-winter", "nonhuman-address", ["o winter", "oh winter", "dear winter"], "Winter addressed as a long guest who can be begged to leave."],
  ["o-spring", "nonhuman-address", ["o spring", "oh spring", "dear spring", "come spring"], "Spring summoned as a returning visitor."],
  ["o-road", "nonhuman-address", ["o road", "oh road", "dear road", "road tell me"], "The road addressed as the one who knows where everyone went."],
  ["o-city", "nonhuman-address", ["o city", "oh city", "dear city", "o town", "dear town"], "The city addressed as a person with moods, doors, and a memory."],
  ["o-house", "nonhuman-address", ["o house", "oh house", "dear house", "dear home"], "The house addressed as the keeper of who lived in it."],
  ["o-sun", "nonhuman-address", ["o sun", "oh sun", "dear sun"], "The sun addressed as the day's witness, asked to rise or stay."],
  ["o-rain", "nonhuman-address", ["o rain", "oh rain", "dear rain", "rain come"], "Rain summoned or thanked as a visitor at the roof."],
  ["o-tree", "nonhuman-address", ["o tree", "oh tree", "dear tree"], "A tree addressed as an elder who stood through the years in question."],
  ["o-bird", "nonhuman-address", ["o bird", "oh bird", "dear bird", "little bird"], "A bird addressed as a messenger small enough to carry the message."],
  // Rhetorical question: wording that carries its own answer.
  ["who-knows", "rhetorical-question", ["who knows", "who can say", "who can tell"], "Knowledge itself questioned; the answer expected is that no one knows."],
  ["what-does-it-matter", "rhetorical-question", ["what does it matter", "what's the point", "what is the point", "why bother"], "Mattering questioned; the wording answers that it does not, or dares the listener to say it does."],
  ["how-many-times", "rhetorical-question", ["how many times", "how long must", "how long will"], "Counting asked past counting; the number is the complaint, not the request."],
  ["isnt-it", "rhetorical-question", ["isn't it", "aren't we", "don't you see", "can't you see"], "Agreement solicited in negative form; the answer is built into the asking."],
  ["what-have-i-done", "rhetorical-question", ["what have i done", "what have we done", "what have we become"], "Deeds questioned before no court; self-accusation in question form."],
  ["who-am-i", "rhetorical-question", ["who am i", "where do we go", "where do i go", "why do we"], "Identity and direction questioned at the largest scale the line allows."],
  ["how-can-i", "rhetorical-question", ["how can i", "how could you", "how could i"], "Possibility questioned; the wording leans toward impossibility or reproach."],
  ["is-this-all", "rhetorical-question", ["is this all", "is that all", "is this it"], "Sufficiency questioned; the whole of a life or a love weighed in three words."],
  ["will-i-ever", "rhetorical-question", ["will i ever", "will we ever", "am i ever"], "The future questioned with \"ever\" doing the doubting."],
  ["does-anybody", "rhetorical-question", ["does anybody", "does anyone", "is anybody there", "is anyone there", "anybody there"], "A listener's existence questioned; the question tests whether anyone is there at all."],
  ["what-is-love", "rhetorical-question", ["what is love", "what is time", "what is a man", "what is life"], "A definition asked of the largest nouns; no dictionary answer is expected."],
  ["where-have-all", "rhetorical-question", ["where have all", "where are the", "what became of"], "The vanished asked after in a body; the list is the elegy."],
  ["can-you-hear", "rhetorical-question", ["can you hear", "do you hear", "hear that"], "Hearing questioned as a test of presence, the channel, or the world."],
  ["what-if", "rhetorical-question", ["what if"], "A counterfactual opened in two words; the question builds the world it asks about."],
  ["am-i", "rhetorical-question", ["am i", "are we"], "The self or the pair questioned outright, with no predicate yet to hide behind."],
  // Framing: how to take the turn.
  ["cant-hear-me", "framing", ["i know you can't hear me", "you can't hear me", "you cannot hear me", "you can't hear"], "The absence acknowledged inside the address; the speaker names the silence and speaks anyway.", "acknowledged-absence"],
  ["no-one-answers", "framing", ["no one answers", "nobody answers", "no answer comes", "no one is listening", "nobody is listening"], "The missing reply stated; the address is framed by its unansweredness.", "acknowledged-absence"],
  ["empty-room", "framing", ["to an empty room", "empty room", "talking to the walls", "speaking to the dark", "words for no one"], "The audience named as empty; speech is framed as spoken into vacancy.", "acknowledged-absence"],
  ["talk-to-myself", "framing", ["i talk to myself", "talking to myself", "i tell myself"], "The addressee confessed as the self; the turn folds back on the speaker.", "acknowledged-absence"],
  ["as-if-you-were-here", "framing", ["as if you were here", "as though you were here", "if you were here", "as if you could hear"], "Presence imagined under a hedge; the absent is seated by supposition.", "imagined-presence"],
  ["i-imagine-you", "framing", ["i imagine you", "i picture you", "in my dreams you", "you visit my dreams"], "The absent pictured or dreamed into the scene; imagination is named as the door.", "imagined-presence"],
  ["hear-your-voice", "framing", ["i hear your voice", "your voice still", "still hear you", "i still hear"], "The absent voice reported as still audible; memory is framed as hearing.", "imagined-presence"],
  ["vocative-o", "framing", ["o"], "The bare vocative particle; the oldest written mark of the turn toward an addressee.", "direct-turn"],
  ["vocative-oh", "framing", ["oh"], "The vernacular vocative; a cry that turns toward whoever or whatever it names next.", "direct-turn"],
  ["dear", "framing", ["dear"], "The salutation word alone; whoever follows it is seated as correspondent.", "direct-turn"],
  ["listen", "framing", ["listen", "hear me", "look at me"], "Attention commanded of the addressee; the imperative presumes a hearer.", "direct-turn"],
  ["my-soul", "framing", ["o my soul", "my soul", "o my heart", "my heart"], "The self addressed by its inner names; soul and heart are seated as listeners.", "direct-turn"],
  ["dear-reader", "framing", ["dear reader", "dear diary", "dear listener"], "The audience or the page saluted as correspondent; the letter frame is named.", "letter"],
  ["i-write-to-you", "framing", ["i write to you", "i am writing to you", "this letter"], "The writing itself announced to its addressee; the page is framed as mail.", "letter"],
  ["yours-always", "framing", ["yours always", "yours truly", "with love", "all my love"], "The sign-off of a letter; the turn is closed as correspondence.", "letter"],
  ["hear-my-prayer", "framing", ["hear my prayer", "hear our prayer", "i pray", "pray for me"], "Prayer named as the speech act; the addressee is invoked as one who hears petitions.", "invocation"],
  ["grant-me", "framing", ["grant me", "bless me", "have mercy", "forgive me"], "A petition in imperative form; favour, blessing, mercy, or pardon is asked of a higher hearer.", "invocation"],
  ["sing-muse", "framing", ["sing muse", "sing to me muse", "o muse", "dear muse"], "The muse invoked to sing through the speaker; the oldest framing of the turn.", "invocation"],
  ["amen", "framing", ["amen"], "The prayer's seal; the address is closed as invocation whatever it asked.", "invocation"],
];

export const APOSTROPHE_SIGNALS: readonly ApostropheSignal[] =
  SIGNAL_ROWS.map(([id, kindId, forms, reading, stance]) => ({
    id,
    name: forms[0] ?? id,
    kind: kindId,
    stance: stance ?? "none",
    origin: "catalog" as const,
    forms,
    reading,
    counterReading:
      getApostropheKind(kindId)?.counterReading ??
      "The wording may stand exactly as written, with no turn of address.",
    provenance: APOSTROPHE_CATALOG_PROVENANCE,
  }));

export const APOSTROPHE_SIGNAL_IDS: readonly string[] =
  APOSTROPHE_SIGNALS.map((signal) => signal.id);

export function getApostropheSignal(id: string): ApostropheSignal | null {
  return APOSTROPHE_SIGNALS.find((signal) => signal.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Addressee catalog                                                   */
/* ------------------------------------------------------------------ */

export type ApostropheAddresseeCategory =
  | "person"
  | "abstract"
  | "nonhuman"
  | "invoked-figure"
  | "self"
  | "audience";

export interface ApostropheAddressee {
  id: string;
  category: ApostropheAddresseeCategory;
  forms: readonly string[];
  /** The plain reading that stands against an address here. */
  counterReading: string;
  provenance: Provenance;
}

const ADDRESSEE_COUNTER: Record<ApostropheAddresseeCategory, string> = {
  person:
    "The person noun may name someone present, on the phone, or expected shortly; kinship and friendship words are also the ordinary wording of reunion.",
  abstract:
    "The abstract noun may stand in plain argument, a title, or a settled idiom with no listener built on it.",
  nonhuman:
    "The nonhuman noun may stand in plain description, a place name, play, or instruction to a device, with no hearing lent to it.",
  "invoked-figure":
    "The invoked name may stand in plain doctrine, quotation, exclamation, or a settled idiom with no petition built on it.",
  self: "The inner noun may stand in plain anatomy or psychology — my heart raced — with no self addressed.",
  audience:
    "The audience noun may stand in plain address to people actually present and listening, which is address without absence.",
};

const ADDRESSEE_ROWS: readonly (readonly [
  ApostropheAddresseeCategory,
  readonly string[],
])[] = [
  ["person", ["mother", "mama", "mom", "father", "papa", "dad", "sister", "brother", "friend", "lover", "beloved", "stranger", "child", "grandmother", "grandfather", "grandma", "grandpa", "daughter", "son", "wife", "husband", "teacher", "captain", "soldier", "traveller", "traveler", "wanderer", "neighbour", "neighbor", "enemy", "darling", "dearest"]],
  ["abstract", ["death", "time", "love", "fate", "fortune", "silence", "darkness", "light", "memory", "grief", "hope", "fear", "truth", "history", "future", "past", "heaven", "hell", "anger", "joy", "sorrow", "mercy", "justice", "freedom", "beauty", "youth", "age", "sleep", "dream", "hunger", "pain", "music", "song"]],
  ["nonhuman", ["moon", "sun", "star", "wind", "river", "sea", "ocean", "earth", "sky", "night", "morning", "evening", "winter", "summer", "spring", "autumn", "road", "city", "town", "house", "home", "rain", "snow", "storm", "tree", "bird", "mountain", "hill", "valley", "forest", "garden", "field", "shore", "wave", "tide", "fire", "flame", "stone", "door", "window", "room", "wall", "bell", "train", "ship", "letter", "photograph"]],
  ["invoked-figure", ["god", "lord", "angel", "spirit", "creator", "muse", "saint", "prophet", "king", "queen"]],
  ["self", ["soul", "heart", "mind", "body", "conscience", "shadow"]],
  ["audience", ["reader", "listener", "world", "everybody", "everyone", "nobody", "somebody", "someone", "anybody", "anyone", "diary", "audience", "people"]],
];

export const APOSTROPHE_ADDRESSEES: readonly ApostropheAddressee[] =
  ADDRESSEE_ROWS.flatMap(([category, forms]) =>
    forms.map((form) => ({
      id: form,
      category,
      forms: [form],
      counterReading: ADDRESSEE_COUNTER[category],
      provenance: APOSTROPHE_CATALOG_PROVENANCE,
    })),
  );

export const APOSTROPHE_ADDRESSEE_CATEGORIES: readonly ApostropheAddresseeCategory[] =
  ADDRESSEE_ROWS.map(([category]) => category);

export function getApostropheAddressee(
  id: string,
): ApostropheAddressee | null {
  return APOSTROPHE_ADDRESSEES.find((a) => a.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Turn marker catalog                                                 */
/* ------------------------------------------------------------------ */

export type ApostropheMarkerKind =
  | "vocative"
  | "second-person"
  | "imperative"
  | "possessive"
  | "vocative-comma";

export interface ApostropheMarker {
  id: string;
  kind: ApostropheMarkerKind;
  forms: readonly string[];
  reading: string;
  counterReading: string;
  provenance: Provenance;
}

const MARKER_ROWS: readonly (readonly [
  ApostropheMarkerKind,
  readonly string[],
  string,
  string,
])[] = [
  ["vocative", ["o", "oh", "dear", "hey"], "A vocative word: standing beside an addressee, it marks the turn from describing to speaking to.", "The word may be a cry of surprise, a salutation convention, or a name's first letter read aloud."],
  ["second-person", ["you", "your", "yours", "yourself", "yourselves", "thou", "thee", "thy", "thine", "ye"], "Second-person wording: the addressee is spoken to in the grammar itself.", "The second person may address a person present, the reader in instruction, or anyone in a generic \"you\"."],
  ["imperative", ["listen", "hear", "come", "tell", "speak", "answer", "wait", "stay", "look", "forgive", "remember", "take", "give", "sing", "wake", "rise", "go", "bring", "carry", "watch", "keep", "let", "grant", "bless", "help", "save"], "An imperative verb: a command or plea presumes a hearer who could obey.", "The imperative may instruct a person present, quote a recipe or a sign, or stand in a settled idiom."],
  ["possessive", ["my"], "A possessive before a self or beloved addressee: \"my heart\", \"my love\" seats the noun as the speaker's own listener.", "The possessive may be plain ownership or anatomy — my heart raced — with no turn built on it."],
];

export const APOSTROPHE_MARKERS: readonly ApostropheMarker[] =
  MARKER_ROWS.flatMap(([markerKind, forms, reading, counterReading]) =>
    forms.map((form) => ({
      id: form,
      kind: markerKind,
      forms: [form],
      reading,
      counterReading,
      provenance: APOSTROPHE_CATALOG_PROVENANCE,
    })),
  );

export const APOSTROPHE_MARKER_KINDS: readonly ApostropheMarkerKind[] = [
  "vocative",
  "second-person",
  "imperative",
  "possessive",
  "vocative-comma",
];

export function getApostropheMarker(id: string): ApostropheMarker | null {
  return APOSTROPHE_MARKERS.find((m) => m.id === id) ?? null;
}

/** Second-person pronouns counted near an addressee. */
export const APOSTROPHE_SECOND_PERSON: readonly string[] = [
  "you",
  "your",
  "yours",
  "yourself",
  "yourselves",
  "thou",
  "thee",
  "thy",
  "thine",
  "ye",
];

/* ------------------------------------------------------------------ */
/* Word helpers                                                        */
/* ------------------------------------------------------------------ */

/** Lowercase a word, straighten apostrophes, strip a possessive. */
export function normalizeApostropheWord(word: string): string {
  return normalizeMotifWord(word);
}

/** Normalized words of a text: case and punctuation set aside. */
export function normalizeApostropheWords(text: string): string[] {
  return normalizeMotifWords(text);
}

const BASE_CACHE = new Map<string, string[]>();

/**
 * Candidate base forms for a word, most literal first. Catalog
 * forms match a token when their candidate bases meet under
 * the guards in the matching code, so "answers" gathers with
 * "answer" while "heartless" never gathers "heart".
 */
export function apostropheWordBases(word: string): string[] {
  const normalized = normalizeApostropheWord(word);
  const cached = BASE_CACHE.get(normalized);
  if (cached) return [...cached];
  const bases = motifWordBases(normalized);
  BASE_CACHE.set(normalized, bases);
  return [...bases];
}

/** A name as a signal id: normalized words joined with hyphens. */
export function apostropheIdForName(name: string): string {
  return normalizeApostropheWords(name).join("-");
}

const DERIVED_SUFFIXES: readonly string[] = [
  "ly",
  "less",
  "ful",
  "ness",
  "ish",
  "est",
  "some",
];

/**
 * Whether two normalized words belong to one form family.
 * Inflections gather by shared candidate bases; a derived
 * kin word built by suffix ("heartless" from "heart",
 * "dearest" beside "dear" by suffix alone) does not gather
 * with its stem. Note "dearest" is catalogued in its own
 * right, so it still matches where it is listed.
 */
const MEET_CACHE = new Map<string, boolean>();

export function apostropheWordsMeet(a: string, b: string): boolean {
  const left = normalizeApostropheWord(a);
  const right = normalizeApostropheWord(b);
  if (!left || !right) return false;
  if (left === right) return true;
  const cacheKey = left < right ? `${left}|${right}` : `${right}|${left}`;
  const cached = MEET_CACHE.get(cacheKey);
  if (cached !== undefined) return cached;
  let result = true;
  for (const suffix of DERIVED_SUFFIXES) {
    if (left === `${right}${suffix}` || right === `${left}${suffix}`) {
      result = false;
      break;
    }
  }
  if (result && (left === `a${right}` || right === `a${left}`)) {
    result = false;
  }
  if (result) {
    const rightBases = new Set(apostropheWordBases(right));
    result = apostropheWordBases(left).some((base) => rightBases.has(base));
  }
  MEET_CACHE.set(cacheKey, result);
  return result;
}

/** The catalog signal a single word carries, if any. */
export function catalogApostropheForWord(
  word: string,
): ApostropheSignal | null {
  const normalized = normalizeApostropheWord(word);
  if (!normalized) return null;
  for (const signal of APOSTROPHE_SIGNALS) {
    for (const form of signal.forms) {
      const words = normalizeApostropheWords(form);
      if (words.length === 1 && apostropheWordsMeet(normalized, words[0])) {
        return signal;
      }
    }
  }
  return null;
}

/** The catalog addressee a single word carries, if any. */
export function catalogApostropheAddresseeForWord(
  word: string,
): ApostropheAddressee | null {
  const normalized = normalizeApostropheWord(word);
  if (!normalized) return null;
  return (
    APOSTROPHE_ADDRESSEES.find((addressee) =>
      addressee.forms.some((form) => apostropheWordsMeet(normalized, form)),
    ) ?? null
  );
}

/** The catalog turn marker a single word carries, if any. */
export function catalogApostropheMarkerForWord(
  word: string,
): ApostropheMarker | null {
  const normalized = normalizeApostropheWord(word);
  if (!normalized) return null;
  return (
    APOSTROPHE_MARKERS.find((marker) =>
      marker.forms.some((form) => apostropheWordsMeet(normalized, form)),
    ) ?? null
  );
}

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */

export interface ApostropheLineInput {
  text: string;
  section?: string;
  voice?: string;
  stanza?: number;
}

export interface AdditionalApostropheSignal {
  name: string;
  kind: ApostropheSignalKind;
  forms: readonly string[];
  reading?: string;
  counterReading?: string;
  stance?: ApostropheFramingStance;
}

export interface DeclaredApostropheInstance {
  name: string;
  forms: readonly string[];
  /** Imagined reply wording, where the writer states one. */
  replyForms?: readonly string[];
  addressee?: string;
  kind?: ApostropheSignalKind;
}

export interface ApostropheDepthObjectInput {
  lines: readonly (string | ApostropheLineInput)[];
  additionalSignals?: readonly AdditionalApostropheSignal[];
  excludedSignals?: readonly string[];
  declaredInstances?: readonly DeclaredApostropheInstance[];
  lineWindow?: number;
  addresseeWindowWords?: number;
}

export type ApostropheDepthInput =
  | string
  | readonly (string | ApostropheLineInput)[]
  | ApostropheDepthObjectInput;

interface Token {
  raw: string;
  normalized: string;
  index: number;
  start: number;
  end: number;
}

interface ParsedLine {
  text: string;
  writtenIndex: number;
  stanzaIndex: number;
  section: string | null;
  voice: string | null;
  tokens: Token[];
  questionMarkCount: number;
}

interface ParsedInput {
  lines: ParsedLine[];
  signals: ApostropheSignal[];
  customSignalCount: number;
  excludedSignalCount: number;
  declared: DeclaredApostropheInstance[];
  lineWindow: number;
  addresseeWindowWords: number;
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
      normalized: normalizeApostropheWord(raw),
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

function parseInput(input: ApostropheDepthInput): ParsedInput {
  const notes: string[] = [];
  let rawLines: (string | ApostropheLineInput)[] = [];
  let additional: readonly AdditionalApostropheSignal[] = [];
  let excluded: readonly string[] = [];
  let declared: readonly DeclaredApostropheInstance[] = [];
  let lineWindow = DEFAULT_APOSTROPHE_LINE_WINDOW;
  let addresseeWindowWords = DEFAULT_APOSTROPHE_ADDRESSEE_WINDOW_WORDS;

  if (typeof input === "string") {
    rawLines = input.split(/\r?\n/);
  } else if (Array.isArray(input)) {
    rawLines = [...input];
  } else if (input && typeof input === "object") {
    const objectInput = input as ApostropheDepthObjectInput;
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
          `The stated line window (${String(objectInput.lineWindow)}) stands outside 0–5 and was set aside; the default window of ${DEFAULT_APOSTROPHE_LINE_WINDOW} neighbouring line(s) was read instead.`,
        );
      }
    }
    if (objectInput.addresseeWindowWords !== undefined) {
      if (
        Number.isInteger(objectInput.addresseeWindowWords) &&
        objectInput.addresseeWindowWords >= 1 &&
        objectInput.addresseeWindowWords <= 20
      ) {
        addresseeWindowWords = objectInput.addresseeWindowWords;
      } else {
        notes.push(
          `The stated addressee window (${String(objectInput.addresseeWindowWords)}) stands outside 1–20 words and was set aside; the default window of ${DEFAULT_APOSTROPHE_ADDRESSEE_WINDOW_WORDS} words was read instead.`,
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
    if (
      lines.length >= MAX_APOSTROPHE_LINES ||
      wordCount + tokens.length > MAX_APOSTROPHE_WORDS
    ) {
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
      questionMarkCount: (text.match(/[?？]/g) ?? []).length,
    });
  }
  if (omittedLineCount > 0) {
    notes.push(
      `${omittedLineCount} written line(s) (${omittedWordCount} word(s)) stand past the reading caps of ${MAX_APOSTROPHE_LINES} lines and ${MAX_APOSTROPHE_WORDS} words and were counted here but not read.`,
    );
  }

  const signals: ApostropheSignal[] = [...APOSTROPHE_SIGNALS];
  const knownIds = new Set(signals.map((s) => s.id));
  let customSignalCount = 0;
  const additionalList = Array.isArray(additional) ? additional : [];
  if (additionalList.length > MAX_ADDITIONAL_APOSTROPHE_SIGNALS) {
    notes.push(
      `${additionalList.length - MAX_ADDITIONAL_APOSTROPHE_SIGNALS} writer-added signal(s) stand past the cap of ${MAX_ADDITIONAL_APOSTROPHE_SIGNALS} and were counted here but not read.`,
    );
  }
  for (const entry of additionalList.slice(
    0,
    MAX_ADDITIONAL_APOSTROPHE_SIGNALS,
  )) {
    const name = cleanLabel(entry?.name);
    if (!name) {
      notes.push("A writer-added signal with no name was set aside.");
      continue;
    }
    const id = apostropheIdForName(name);
    if (!id || knownIds.has(id)) {
      notes.push(
        `The writer-added signal "${name}" is already in the catalog at that name and was set aside; the catalog wording stands.`,
      );
      continue;
    }
    const kindEntry = getApostropheKind(entry.kind);
    if (!kindEntry) {
      notes.push(
        `The writer-added signal "${name}" names a kind this reading does not know ("${String(entry.kind)}") and was set aside.`,
      );
      continue;
    }
    const forms: string[] = (Array.isArray(entry.forms) ? entry.forms : [])
      .map((form: string) => (typeof form === "string" ? form.trim() : ""))
      .filter((form: string) => normalizeApostropheWords(form).length > 0)
      .slice(0, MAX_APOSTROPHE_FORMS_PER_LIST);
    if (forms.length === 0) {
      notes.push(
        `The writer-added signal "${name}" carries no readable wording and was set aside.`,
      );
      continue;
    }
    const stance: ApostropheFramingStance =
      entry.stance && APOSTROPHE_FRAMING_STANCES.includes(entry.stance)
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
      provenance: APOSTROPHE_CATALOG_PROVENANCE,
    });
    knownIds.add(id);
    customSignalCount += 1;
  }

  const excludedIds = new Set(
    (Array.isArray(excluded) ? excluded : [])
      .map((entry) =>
        typeof entry === "string" ? apostropheIdForName(entry) : "",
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
  if (declaredList.length > MAX_DECLARED_APOSTROPHE_INSTANCES) {
    notes.push(
      `${declaredList.length - MAX_DECLARED_APOSTROPHE_INSTANCES} declared instance(s) stand past the cap of ${MAX_DECLARED_APOSTROPHE_INSTANCES} and were counted here but not read.`,
    );
  }

  return {
    lines,
    signals: keptSignals,
    customSignalCount,
    excludedSignalCount,
    declared: declaredList.slice(0, MAX_DECLARED_APOSTROPHE_INSTANCES),
    lineWindow,
    addresseeWindowWords,
    notes,
    omittedLineCount,
    omittedWordCount,
  };
}

/* ------------------------------------------------------------------ */
/* Matching core                                                       */
/* ------------------------------------------------------------------ */

const NEGATION_WORDS: ReadonlySet<string> = new Set([
  "not",
  "no",
  "never",
  "cannot",
  "can't",
  "couldn't",
  "didn't",
  "doesn't",
  "don't",
  "won't",
  "wouldn't",
  "isn't",
  "aren't",
  "wasn't",
  "weren't",
  "n't",
]);

const NEGATION_BRIDGES: ReadonlySet<string> = new Set([
  "ever",
  "again",
  "just",
  "please",
  "now",
]);

/**
 * Negation stands immediately before the wording, or before
 * one bridging adverb ("not ever answer"). A wider window
 * would let the negation inside "i know you can't hear me,
 * dear silence" or "isn't it late, o night" poison the
 * address that follows it, which is the opposite reading.
 */
function negatedBefore(line: ParsedLine, tokenIndex: number): boolean {
  const before = line.tokens[tokenIndex - 1];
  if (before && NEGATION_WORDS.has(before.normalized)) return true;
  const bridge = line.tokens[tokenIndex - 1];
  const beforeBridge = line.tokens[tokenIndex - 2];
  return Boolean(
    bridge &&
      NEGATION_BRIDGES.has(bridge.normalized) &&
      beforeBridge &&
      NEGATION_WORDS.has(beforeBridge.normalized),
  );
}

function quotedAround(line: ParsedLine, start: number, end: number): boolean {
  const before = line.text.slice(0, start);
  const after = line.text.slice(end);
  const openQuotes = (before.match(/["“]/g) ?? []).length;
  const closeQuotes = (before.match(/”/g) ?? []).length;
  if (openQuotes > closeQuotes && /["”]/.test(after)) return true;
  return /["“]\s*$/.test(before) && /^\s*["”]/.test(after);
}

function emphasisedAround(
  line: ParsedLine,
  start: number,
  end: number,
): boolean {
  const before = line.text.slice(0, start);
  const after = line.text.slice(end);
  return /[*_]\s*$/.test(before) && /^\s*[*_]/.test(after);
}

interface Occurrence {
  signal: ApostropheSignal;
  form: string;
  displayForm: string;
  writtenIndex: number;
  stanzaIndex: number;
  section: string | null;
  voice: string | null;
  tokenStart: number;
  tokenEnd: number;
  negated: boolean;
  quoted: boolean;
  emphasised: boolean;
  addresseeId: string | null;
  addresseeCategory: ApostropheAddresseeCategory | null;
  addresseeDistanceWords: number | null;
}

interface AddresseeHit {
  addressee: ApostropheAddressee;
  writtenIndex: number;
  tokenIndex: number;
  displayForm: string;
}

interface Turn {
  addressee: ApostropheAddressee;
  displayForm: string;
  writtenIndex: number;
  stanzaIndex: number;
  section: string | null;
  voice: string | null;
  tokenIndex: number;
  markerId: string;
  markerKind: ApostropheMarkerKind;
  markerDisplayForm: string;
  distanceWords: number;
  order: "marker-before-addressee" | "addressee-before-marker" | "vocative-comma";
  negated: boolean;
  quoted: boolean;
  secondPersonNear: string[];
  questionInLine: boolean;
}

interface Core {
  parsed: ParsedInput;
  occurrences: Occurrence[];
  addresseeHits: AddresseeHit[];
  turns: Turn[];
  /** Written indices carrying a question mark. */
  questionLines: number[];
}

function formMatchesAt(
  line: ParsedLine,
  tokenIndex: number,
  formWords: readonly string[],
): boolean {
  if (tokenIndex + formWords.length > line.tokens.length) return false;
  for (let i = 0; i < formWords.length; i++) {
    const token = line.tokens[tokenIndex + i];
    const word = formWords[i];
    if (!token || !word || !apostropheWordsMeet(token.normalized, word)) {
      return false;
    }
  }
  return true;
}

function findFormStandings(
  lines: readonly ParsedLine[],
  forms: readonly string[],
): { writtenIndex: number; tokenStart: number; tokenEnd: number; form: string }[] {
  const standings: {
    writtenIndex: number;
    tokenStart: number;
    tokenEnd: number;
    form: string;
  }[] = [];
  const formWordsList = forms
    .map((form) => ({ form, words: normalizeApostropheWords(form) }))
    .filter((entry) => entry.words.length > 0);
  for (const line of lines) {
    for (let i = 0; i < line.tokens.length; i++) {
      for (const { form, words } of formWordsList) {
        if (formMatchesAt(line, i, words)) {
          standings.push({
            writtenIndex: line.writtenIndex,
            tokenStart: i,
            tokenEnd: i + words.length - 1,
            form,
          });
        }
      }
    }
  }
  return standings;
}

const POSSESSIVE_ADDRESSEE_IDS: ReadonlySet<string> = new Set([
  "soul",
  "heart",
  "mind",
  "body",
  "conscience",
  "shadow",
  "love",
  "beloved",
  "darling",
  "dearest",
  "child",
  "friend",
]);

function buildCore(parsed: ParsedInput): Core {
  // Addressee hits first: occurrences name the nearest one.
  const addresseeHits: AddresseeHit[] = [];
  for (const line of parsed.lines) {
    for (const token of line.tokens) {
      const addressee = catalogApostropheAddresseeForWord(token.normalized);
      if (addressee) {
        addresseeHits.push({
          addressee,
          writtenIndex: line.writtenIndex,
          tokenIndex: token.index,
          displayForm: token.raw.toLowerCase(),
        });
      }
    }
  }
  const hitsByLine = new Map<number, AddresseeHit[]>();
  for (const hit of addresseeHits) {
    const list = hitsByLine.get(hit.writtenIndex) ?? [];
    list.push(hit);
    hitsByLine.set(hit.writtenIndex, list);
  }

  // Signal occurrences, longest wording standing where overlaps meet.
  interface Candidate {
    signal: ApostropheSignal;
    form: string;
    line: ParsedLine;
    tokenStart: number;
    tokenEnd: number;
    catalogOrder: number;
  }
  const candidates: Candidate[] = [];
  parsed.signals.forEach((signal, catalogOrder) => {
    for (const form of signal.forms) {
      const words = normalizeApostropheWords(form);
      if (words.length === 0) continue;
      for (const line of parsed.lines) {
        for (let i = 0; i < line.tokens.length; i++) {
          if (formMatchesAt(line, i, words)) {
            candidates.push({
              signal,
              form,
              line,
              tokenStart: i,
              tokenEnd: i + words.length - 1,
              catalogOrder,
            });
          }
        }
      }
    }
  });
  candidates.sort(
    (a, b) =>
      a.line.writtenIndex - b.line.writtenIndex ||
      a.tokenStart - b.tokenStart ||
      b.tokenEnd - b.tokenStart - (a.tokenEnd - a.tokenStart) ||
      a.catalogOrder - b.catalogOrder,
  );
  const occurrences: Occurrence[] = [];
  const claimed = new Map<number, { start: number; end: number }[]>();
  for (const candidate of candidates) {
    const spans = claimed.get(candidate.line.writtenIndex) ?? [];
    const overlaps = spans.some(
      (span) =>
        candidate.tokenStart <= span.end && candidate.tokenEnd >= span.start,
    );
    if (overlaps) continue;
    spans.push({ start: candidate.tokenStart, end: candidate.tokenEnd });
    claimed.set(candidate.line.writtenIndex, spans);
    const line = candidate.line;
    const firstToken = line.tokens[candidate.tokenStart];
    const lastToken = line.tokens[candidate.tokenEnd];
    if (!firstToken || !lastToken) continue;
    let nearest: AddresseeHit | null = null;
    let nearestDistance: number | null = null;
    for (const hit of hitsByLine.get(line.writtenIndex) ?? []) {
      const distance =
        hit.tokenIndex < candidate.tokenStart
          ? candidate.tokenStart - hit.tokenIndex
          : hit.tokenIndex > candidate.tokenEnd
            ? hit.tokenIndex - candidate.tokenEnd
            : 0;
      if (distance > parsed.addresseeWindowWords) continue;
      if (nearestDistance === null || distance < nearestDistance) {
        nearest = hit;
        nearestDistance = distance;
      }
    }
    occurrences.push({
      signal: candidate.signal,
      form: candidate.form,
      displayForm: line.text
        .slice(firstToken.start, lastToken.end)
        .toLowerCase(),
      writtenIndex: line.writtenIndex,
      stanzaIndex: line.stanzaIndex,
      section: line.section,
      voice: line.voice,
      tokenStart: candidate.tokenStart,
      tokenEnd: candidate.tokenEnd,
      negated: negatedBefore(line, candidate.tokenStart),
      quoted: quotedAround(line, firstToken.start, lastToken.end),
      emphasised: emphasisedAround(line, firstToken.start, lastToken.end),
      addresseeId: nearest?.addressee.id ?? null,
      addresseeCategory: nearest?.addressee.category ?? null,
      addresseeDistanceWords: nearestDistance,
    });
  }
  occurrences.sort(
    (a, b) => a.writtenIndex - b.writtenIndex || a.tokenStart - b.tokenStart,
  );

  // Addressee turns: nearest valid turn marker inside the window.
  const turns: Turn[] = [];
  for (const line of parsed.lines) {
    for (const hit of hitsByLine.get(line.writtenIndex) ?? []) {
      const token = line.tokens[hit.tokenIndex];
      if (!token) continue;
      const charAfter = line.text[token.end] ?? "";
      const beforeTrimmed = line.text.slice(0, token.start).trimEnd();
      const vocativeComma =
        charAfter === "," &&
        (hit.tokenIndex === 0 || beforeTrimmed.endsWith(","));
      let best: {
        markerId: string;
        markerKind: ApostropheMarkerKind;
        markerDisplayForm: string;
        distance: number;
        tokenIndex: number;
      } | null = null;
      for (const other of line.tokens) {
        if (other.index === hit.tokenIndex) continue;
        const distance = Math.abs(other.index - hit.tokenIndex);
        if (distance > parsed.addresseeWindowWords) continue;
        const marker = catalogApostropheMarkerForWord(other.normalized);
        if (!marker) continue;
        if (
          marker.kind === "possessive" &&
          !(other.index === hit.tokenIndex - 1 &&
            POSSESSIVE_ADDRESSEE_IDS.has(hit.addressee.id))
        ) {
          continue;
        }
        if (!best || distance < best.distance) {
          best = {
            markerId: marker.id,
            markerKind: marker.kind,
            markerDisplayForm: other.raw.toLowerCase(),
            distance,
            tokenIndex: other.index,
          };
        }
      }
      if (!best && !vocativeComma) continue;
      const secondPersonNear: string[] = [];
      for (const other of line.tokens) {
        if (Math.abs(other.index - hit.tokenIndex) > parsed.addresseeWindowWords) {
          continue;
        }
        if (
          APOSTROPHE_SECOND_PERSON.includes(other.normalized) &&
          !secondPersonNear.includes(other.normalized)
        ) {
          secondPersonNear.push(other.normalized);
        }
      }
      turns.push({
        addressee: hit.addressee,
        displayForm: hit.displayForm,
        writtenIndex: line.writtenIndex,
        stanzaIndex: line.stanzaIndex,
        section: line.section,
        voice: line.voice,
        tokenIndex: hit.tokenIndex,
        markerId: best?.markerId ?? "vocative-comma",
        markerKind: best?.markerKind ?? "vocative-comma",
        markerDisplayForm: best?.markerDisplayForm ?? ",",
        distanceWords: best?.distance ?? 0,
        order: !best
          ? "vocative-comma"
          : best.tokenIndex < hit.tokenIndex
            ? "marker-before-addressee"
            : "addressee-before-marker",
        negated:
          negatedBefore(line, hit.tokenIndex) ||
          (best !== null && negatedBefore(line, best.tokenIndex)),
        quoted: quotedAround(line, token.start, token.end),
        secondPersonNear,
        questionInLine: line.questionMarkCount > 0,
      });
    }
  }

  return {
    parsed,
    occurrences,
    addresseeHits,
    turns,
    questionLines: parsed.lines
      .filter((line) => line.questionMarkCount > 0)
      .map((line) => line.writtenIndex),
  };
}

function plural(count: number, word: string): string {
  return count === 1 ? word : `${word}s`;
}

function uniqueInOrder<T>(values: readonly T[]): T[] {
  const seen = new Set<T>();
  const result: T[] = [];
  for (const value of values) {
    if (!seen.has(value)) {
      seen.add(value);
      result.push(value);
    }
  }
  return result;
}

/** Counts ordered by count descending, then first appearance. */
function orderedCounts<T extends string>(
  values: readonly T[],
): { value: T; count: number }[] {
  const counts = new Map<T, { count: number; first: number }>();
  values.forEach((value, index) => {
    const entry = counts.get(value);
    if (entry) entry.count += 1;
    else counts.set(value, { count: 1, first: index });
  });
  return [...counts.entries()]
    .map(([value, entry]) => ({ value, count: entry.count, first: entry.first }))
    .sort((a, b) => b.count - a.count || a.first - b.first)
    .map(({ value, count }) => ({ value, count }));
}

function instanceLineIndices(core: Core): number[] {
  const indices = new Set<number>();
  for (const occurrence of core.occurrences) indices.add(occurrence.writtenIndex);
  for (const turn of core.turns) indices.add(turn.writtenIndex);
  for (const index of core.questionLines) indices.add(index);
  return [...indices].sort((a, b) => a - b);
}

function stanzaCountOf(lines: readonly ParsedLine[]): number {
  if (lines.length === 0) return 0;
  return new Set(lines.map((line) => line.stanzaIndex)).size;
}

/* ------------------------------------------------------------------ */
/* Signal inventory                                                    */
/* ------------------------------------------------------------------ */

export interface ApostropheOccurrenceReading {
  form: string;
  displayForm: string;
  writtenIndex: number;
  stanzaIndex: number;
  section: string | null;
  voice: string | null;
  negated: boolean;
  quoted: boolean;
  emphasised: boolean;
  addresseeId: string | null;
  addresseeCategory: ApostropheAddresseeCategory | null;
  addresseeDistanceWords: number | null;
}

export interface ApostropheSignalReading {
  signalId: string;
  name: string;
  kind: ApostropheSignalKind;
  stance: ApostropheFramingStance;
  origin: ApostropheSignalOrigin;
  forms: readonly string[];
  reading: string;
  counterReading: string;
  occurrenceCount: number;
  negatedCount: number;
  quotedCount: number;
  emphasisedCount: number;
  firstWrittenIndex: number;
  lastWrittenIndex: number;
  voices: readonly string[];
  sections: readonly string[];
  addresseeIds: readonly string[];
  occurrences: readonly ApostropheOccurrenceReading[];
  omittedOccurrenceCount: number;
}

export interface ApostropheKindCount {
  kind: ApostropheSignalKind;
  signalCount: number;
  occurrenceCount: number;
  instanceCount: number;
}

export interface ApostropheStanceCount {
  stance: ApostropheFramingStance;
  count: number;
}

export interface ApostropheInventoryResult {
  writtenLineCount: number;
  stanzaCount: number;
  presentSignalCount: number;
  occurrenceCount: number;
  instanceCount: number;
  turnCount: number;
  questionLineCount: number;
  negatedOccurrenceCount: number;
  quotedOccurrenceCount: number;
  emphasisedOccurrenceCount: number;
  customSignalCount: number;
  excludedSignalCount: number;
  omittedLineCount: number;
  omittedWordCount: number;
  kindCounts: readonly ApostropheKindCount[];
  stanceCounts: readonly ApostropheStanceCount[];
  signals: readonly ApostropheSignalReading[];
  listedSignalCount: number;
  omittedSignalCount: number;
  notes: readonly string[];
}

function inventoryFromCore(core: Core): ApostropheInventoryResult {
  const { parsed, occurrences } = core;
  const bySignal = new Map<string, Occurrence[]>();
  for (const occurrence of occurrences) {
    const list = bySignal.get(occurrence.signal.id) ?? [];
    list.push(occurrence);
    bySignal.set(occurrence.signal.id, list);
  }
  const readings: ApostropheSignalReading[] = [...bySignal.entries()]
    .map(([signalId, list]) => {
      const signal = list[0]?.signal as ApostropheSignal;
      return {
        signalId,
        name: signal.name,
        kind: signal.kind,
        stance: signal.stance,
        origin: signal.origin,
        forms: signal.forms,
        reading: signal.reading,
        counterReading: signal.counterReading,
        occurrenceCount: list.length,
        negatedCount: list.filter((o) => o.negated).length,
        quotedCount: list.filter((o) => o.quoted).length,
        emphasisedCount: list.filter((o) => o.emphasised).length,
        firstWrittenIndex: Math.min(...list.map((o) => o.writtenIndex)),
        lastWrittenIndex: Math.max(...list.map((o) => o.writtenIndex)),
        voices: uniqueInOrder(
          list.map((o) => o.voice).filter((v): v is string => v !== null),
        ),
        sections: uniqueInOrder(
          list.map((o) => o.section).filter((v): v is string => v !== null),
        ),
        addresseeIds: uniqueInOrder(
          list
            .map((o) => o.addresseeId)
            .filter((v): v is string => v !== null),
        ),
        occurrences: list
          .slice(0, MAX_APOSTROPHE_OCCURRENCES_LISTED)
          .map((o) => ({
            form: o.form,
            displayForm: o.displayForm,
            writtenIndex: o.writtenIndex,
            stanzaIndex: o.stanzaIndex,
            section: o.section,
            voice: o.voice,
            negated: o.negated,
            quoted: o.quoted,
            emphasised: o.emphasised,
            addresseeId: o.addresseeId,
            addresseeCategory: o.addresseeCategory,
            addresseeDistanceWords: o.addresseeDistanceWords,
          })),
        omittedOccurrenceCount: Math.max(
          0,
          list.length - MAX_APOSTROPHE_OCCURRENCES_LISTED,
        ),
      };
    })
    .sort(
      (a, b) =>
        b.occurrenceCount - a.occurrenceCount ||
        a.firstWrittenIndex - b.firstWrittenIndex,
    );

  const kindCounts: ApostropheKindCount[] = APOSTROPHE_KIND_IDS.map(
    (kindId) => {
      const list = occurrences.filter((o) => o.signal.kind === kindId);
      return {
        kind: kindId,
        signalCount: new Set(list.map((o) => o.signal.id)).size,
        occurrenceCount: list.length,
        instanceCount: new Set(list.map((o) => o.writtenIndex)).size,
      };
    },
  ).filter((row) => row.occurrenceCount > 0);

  const stanceCounts: ApostropheStanceCount[] = APOSTROPHE_FRAMING_STANCES
    .filter((stance) => stance !== "none")
    .map((stance) => ({
      stance,
      count: occurrences.filter((o) => o.signal.stance === stance).length,
    }))
    .filter((row) => row.count > 0);

  const notes = [...parsed.notes];
  if (parsed.lines.length > 0 && occurrences.length === 0) {
    notes.push(
      "No catalogued address signal stands in the written lines; address carried in other words, or in scene and structure alone, is not seen here, and a plain piece is described as it stands.",
    );
  }

  return {
    writtenLineCount: parsed.lines.length,
    stanzaCount: stanzaCountOf(parsed.lines),
    presentSignalCount: readings.length,
    occurrenceCount: occurrences.length,
    instanceCount: instanceLineIndices(core).length,
    turnCount: core.turns.length,
    questionLineCount: core.questionLines.length,
    negatedOccurrenceCount: occurrences.filter((o) => o.negated).length,
    quotedOccurrenceCount: occurrences.filter((o) => o.quoted).length,
    emphasisedOccurrenceCount: occurrences.filter((o) => o.emphasised)
      .length,
    customSignalCount: parsed.customSignalCount,
    excludedSignalCount: parsed.excludedSignalCount,
    omittedLineCount: parsed.omittedLineCount,
    omittedWordCount: parsed.omittedWordCount,
    kindCounts,
    stanceCounts,
    signals: readings.slice(0, MAX_APOSTROPHE_SIGNALS_LISTED),
    listedSignalCount: Math.min(readings.length, MAX_APOSTROPHE_SIGNALS_LISTED),
    omittedSignalCount: Math.max(
      0,
      readings.length - MAX_APOSTROPHE_SIGNALS_LISTED,
    ),
    notes,
  };
}

export function analyzeApostropheInventory(
  input: ApostropheDepthInput,
): ApostropheInventoryResult {
  return inventoryFromCore(buildCore(parseInput(input)));
}

/* ------------------------------------------------------------------ */
/* Candidate instances                                                 */
/* ------------------------------------------------------------------ */

export type ApostropheInstanceShape =
  | "absent-address"
  | "abstract-address"
  | "nonhuman-address"
  | "rhetorical-question"
  | "question-to-addressee"
  | "framed-address"
  | "addressee-turn"
  | "mixed-kinds"
  | "negated-wording";

export interface ApostropheInstance {
  writtenIndex: number;
  stanzaIndex: number;
  section: string | null;
  voice: string | null;
  text: string;
  shape: ApostropheInstanceShape;
  kinds: readonly ApostropheSignalKind[];
  stances: readonly ApostropheFramingStance[];
  signalIds: readonly string[];
  addresseeIds: readonly string[];
  markerIds: readonly string[];
  occurrenceCount: number;
  turnCount: number;
  questionMarkCount: number;
  framed: boolean;
  quoted: boolean;
  negatedOnly: boolean;
  evidence: string;
  counterReadings: readonly string[];
}

export interface ApostropheInstancesResult {
  instanceCount: number;
  plainLineCount: number;
  mixedKindCount: number;
  framedCount: number;
  quotedInstanceCount: number;
  negatedOnlyCount: number;
  questionInstanceCount: number;
  shapeCounts: readonly { shape: ApostropheInstanceShape; count: number }[];
  instances: readonly ApostropheInstance[];
  listedInstanceCount: number;
  omittedInstanceCount: number;
  notes: readonly string[];
}

function instancesFromCore(core: Core): ApostropheInstancesResult {
  const indices = instanceLineIndices(core);
  const instances: ApostropheInstance[] = indices.map((writtenIndex) => {
    const line = core.parsed.lines[writtenIndex] as ParsedLine;
    const lineOccurrences = core.occurrences.filter(
      (o) => o.writtenIndex === writtenIndex,
    );
    const lineTurns = core.turns.filter((t) => t.writtenIndex === writtenIndex);
    const liveOccurrences = lineOccurrences.filter((o) => !o.negated);
    const liveTurns = lineTurns.filter((t) => !t.negated);
    const kinds = uniqueInOrder(liveOccurrences.map((o) => o.signal.kind));
    const nonFramingKinds = kinds.filter((k) => k !== "framing");
    const addressKinds = nonFramingKinds.filter(
      (k) => k !== "rhetorical-question",
    );
    const hasQuestion = line.questionMarkCount > 0;
    const negatedOnly =
      lineOccurrences.length + lineTurns.length > 0 &&
      liveOccurrences.length === 0 &&
      liveTurns.length === 0 &&
      !hasQuestion;
    let shape: ApostropheInstanceShape;
    if (negatedOnly) shape = "negated-wording";
    else if (nonFramingKinds.length >= 2) shape = "mixed-kinds";
    else if (
      hasQuestion &&
      (addressKinds.length > 0 || liveTurns.length > 0)
    ) {
      shape = "question-to-addressee";
    } else if (addressKinds.length === 1) {
      shape = addressKinds[0] as ApostropheInstanceShape;
    } else if (kinds.includes("rhetorical-question") || hasQuestion) {
      shape = "rhetorical-question";
    } else if (kinds.includes("framing")) shape = "framed-address";
    else shape = "addressee-turn";

    const evidenceParts: string[] = [];
    for (const occurrence of lineOccurrences) {
      evidenceParts.push(
        `"${occurrence.displayForm}" (${occurrence.signal.kind}${occurrence.negated ? ", negated" : ""})`,
      );
    }
    for (const turn of lineTurns) {
      evidenceParts.push(
        `"${turn.displayForm}" beside "${turn.markerDisplayForm}" (${turn.markerKind} turn${turn.negated ? ", negated" : ""})`,
      );
    }
    if (hasQuestion) {
      evidenceParts.push(
        `${line.questionMarkCount} question ${plural(line.questionMarkCount, "mark")}`,
      );
    }
    const counterReadings = uniqueInOrder([
      ...lineOccurrences.map((o) => o.signal.counterReading),
      ...lineTurns.map((t) => t.addressee.counterReading),
      ...(hasQuestion
        ? [
            "The question may be genuine, asked of a person present who is expected to answer.",
          ]
        : []),
    ]);
    return {
      writtenIndex,
      stanzaIndex: line.stanzaIndex,
      section: line.section,
      voice: line.voice,
      text: line.text,
      shape,
      kinds,
      stances: uniqueInOrder(
        liveOccurrences
          .map((o) => o.signal.stance)
          .filter((stance) => stance !== "none"),
      ),
      signalIds: uniqueInOrder(lineOccurrences.map((o) => o.signal.id)),
      addresseeIds: uniqueInOrder([
        ...lineOccurrences
          .map((o) => o.addresseeId)
          .filter((v): v is string => v !== null),
        ...lineTurns.map((t) => t.addressee.id),
      ]),
      markerIds: uniqueInOrder(lineTurns.map((t) => t.markerId)),
      occurrenceCount: lineOccurrences.length,
      turnCount: lineTurns.length,
      questionMarkCount: line.questionMarkCount,
      framed: kinds.includes("framing"),
      quoted:
        lineOccurrences.some((o) => o.quoted) ||
        lineTurns.some((t) => t.quoted),
      negatedOnly,
      evidence: evidenceParts.join("; "),
      counterReadings,
    };
  });

  return {
    instanceCount: instances.length,
    plainLineCount: core.parsed.lines.length - instances.length,
    mixedKindCount: instances.filter((i) => i.shape === "mixed-kinds").length,
    framedCount: instances.filter((i) => i.framed).length,
    quotedInstanceCount: instances.filter((i) => i.quoted).length,
    negatedOnlyCount: instances.filter((i) => i.negatedOnly).length,
    questionInstanceCount: instances.filter((i) => i.questionMarkCount > 0)
      .length,
    shapeCounts: orderedCounts(instances.map((i) => i.shape)).map((row) => ({
      shape: row.value,
      count: row.count,
    })),
    instances: instances.slice(0, MAX_APOSTROPHE_INSTANCES_LISTED),
    listedInstanceCount: Math.min(
      instances.length,
      MAX_APOSTROPHE_INSTANCES_LISTED,
    ),
    omittedInstanceCount: Math.max(
      0,
      instances.length - MAX_APOSTROPHE_INSTANCES_LISTED,
    ),
    notes: [
      "A candidate instance names observable wording — a signal, an addressee beside turn wording, or a question mark. Whether the addressee is absent, and whether an answer is expected, are readings the evidence invites and the counter-reading keeps open.",
    ],
  };
}

export function analyzeApostropheInstances(
  input: ApostropheDepthInput,
): ApostropheInstancesResult {
  return instancesFromCore(buildCore(parseInput(input)));
}

/* ------------------------------------------------------------------ */
/* Addressees and turns                                                */
/* ------------------------------------------------------------------ */

export interface ApostropheTurnReading {
  addresseeId: string;
  addresseeCategory: ApostropheAddresseeCategory;
  displayForm: string;
  writtenIndex: number;
  stanzaIndex: number;
  section: string | null;
  voice: string | null;
  markerId: string;
  markerKind: ApostropheMarkerKind;
  markerDisplayForm: string;
  distanceWords: number;
  order: Turn["order"];
  negated: boolean;
  quoted: boolean;
  secondPersonNear: readonly string[];
  questionInLine: boolean;
  evidence: string;
  counterReading: string;
}

export interface ApostropheAddresseeReading {
  addresseeId: string;
  category: ApostropheAddresseeCategory;
  occurrenceCount: number;
  turnCount: number;
  addressedLineCount: number;
  firstWrittenIndex: number;
  lastWrittenIndex: number;
  markerKinds: readonly ApostropheMarkerKind[];
  counterReading: string;
}

export interface ApostropheTurnsResult {
  addresseeWindowWords: number;
  addresseeOccurrenceCount: number;
  turnCount: number;
  negatedTurnCount: number;
  markerBeforeCount: number;
  addresseeBeforeCount: number;
  vocativeCommaCount: number;
  questionTurnCount: number;
  categoryCounts: readonly {
    category: ApostropheAddresseeCategory;
    turnCount: number;
    addresseeCount: number;
  }[];
  markerKindCounts: readonly { markerKind: ApostropheMarkerKind; count: number }[];
  pronounCounts: readonly { pronoun: string; count: number }[];
  addressees: readonly ApostropheAddresseeReading[];
  turns: readonly ApostropheTurnReading[];
  listedTurnCount: number;
  omittedTurnCount: number;
  notes: readonly string[];
}

function turnsFromCore(core: Core): ApostropheTurnsResult {
  const turns = core.turns;
  const addresseeReadings: ApostropheAddresseeReading[] = orderedCounts(
    core.addresseeHits.map((hit) => hit.addressee.id),
  )
    .slice(0, MAX_APOSTROPHE_GROUPS_LISTED)
    .map(({ value: addresseeId, count }) => {
      const hits = core.addresseeHits.filter(
        (hit) => hit.addressee.id === addresseeId,
      );
      const ownTurns = turns.filter((t) => t.addressee.id === addresseeId);
      const addressee = hits[0]?.addressee as ApostropheAddressee;
      return {
        addresseeId,
        category: addressee.category,
        occurrenceCount: count,
        turnCount: ownTurns.length,
        addressedLineCount: new Set(ownTurns.map((t) => t.writtenIndex)).size,
        firstWrittenIndex: Math.min(...hits.map((h) => h.writtenIndex)),
        lastWrittenIndex: Math.max(...hits.map((h) => h.writtenIndex)),
        markerKinds: uniqueInOrder(ownTurns.map((t) => t.markerKind)),
        counterReading: addressee.counterReading,
      };
    });

  return {
    addresseeWindowWords: core.parsed.addresseeWindowWords,
    addresseeOccurrenceCount: core.addresseeHits.length,
    turnCount: turns.length,
    negatedTurnCount: turns.filter((t) => t.negated).length,
    markerBeforeCount: turns.filter((t) => t.order === "marker-before-addressee")
      .length,
    addresseeBeforeCount: turns.filter(
      (t) => t.order === "addressee-before-marker",
    ).length,
    vocativeCommaCount: turns.filter((t) => t.order === "vocative-comma")
      .length,
    questionTurnCount: turns.filter((t) => t.questionInLine).length,
    categoryCounts: APOSTROPHE_ADDRESSEE_CATEGORIES.map((category) => ({
      category,
      turnCount: turns.filter((t) => t.addressee.category === category).length,
      addresseeCount: new Set(
        turns
          .filter((t) => t.addressee.category === category)
          .map((t) => t.addressee.id),
      ).size,
    })).filter((row) => row.turnCount > 0),
    markerKindCounts: orderedCounts(turns.map((t) => t.markerKind)).map(
      (row) => ({ markerKind: row.value, count: row.count }),
    ),
    pronounCounts: orderedCounts(
      turns.flatMap((t) => t.secondPersonNear),
    ).map((row) => ({ pronoun: row.value, count: row.count })),
    addressees: addresseeReadings,
    turns: turns.slice(0, MAX_APOSTROPHE_TURNS_LISTED).map((turn) => ({
      addresseeId: turn.addressee.id,
      addresseeCategory: turn.addressee.category,
      displayForm: turn.displayForm,
      writtenIndex: turn.writtenIndex,
      stanzaIndex: turn.stanzaIndex,
      section: turn.section,
      voice: turn.voice,
      markerId: turn.markerId,
      markerKind: turn.markerKind,
      markerDisplayForm: turn.markerDisplayForm,
      distanceWords: turn.distanceWords,
      order: turn.order,
      negated: turn.negated,
      quoted: turn.quoted,
      secondPersonNear: turn.secondPersonNear,
      questionInLine: turn.questionInLine,
      evidence:
        turn.markerKind === "vocative-comma"
          ? `"${turn.displayForm}" set apart by a vocative comma on line ${turn.writtenIndex + 1}`
          : `"${turn.displayForm}" stands ${turn.distanceWords} ${plural(turn.distanceWords, "word")} from "${turn.markerDisplayForm}" (${turn.markerKind}) on line ${turn.writtenIndex + 1}`,
      counterReading: turn.addressee.counterReading,
    })),
    listedTurnCount: Math.min(turns.length, MAX_APOSTROPHE_TURNS_LISTED),
    omittedTurnCount: Math.max(0, turns.length - MAX_APOSTROPHE_TURNS_LISTED),
    notes: [
      "A turn is a wording observation — a catalogued addressee standing within the stated window of vocative, second-person, imperative, possessive, or vocative-comma wording. It says nothing about whether the addressee is present or can hear.",
    ],
  };
}

export function analyzeApostropheTurns(
  input: ApostropheDepthInput,
): ApostropheTurnsResult {
  return turnsFromCore(buildCore(parseInput(input)));
}

/* ------------------------------------------------------------------ */
/* Rhetorical questions                                                */
/* ------------------------------------------------------------------ */

export type ApostropheQuestionForm =
  | "wh-question"
  | "yes-no"
  | "tag"
  | "negative"
  | "exclamatory"
  | "other";

export type ApostropheRhetoricalReason =
  | "catalogued-signal"
  | "addressed-question"
  | "tag-or-negative-form"
  | "question-chain";

export interface ApostropheQuestionReading {
  writtenIndex: number;
  stanzaIndex: number;
  section: string | null;
  voice: string | null;
  text: string;
  questionMarkCount: number;
  forms: readonly ApostropheQuestionForm[];
  signalIds: readonly string[];
  addresseeIds: readonly string[];
  secondPerson: boolean;
  chainLength: number;
  followedByDeclarative: boolean;
  rhetoricalCandidate: boolean;
  reasons: readonly ApostropheRhetoricalReason[];
  evidence: string;
  counterReading: string;
}

export interface ApostropheQuestionsResult {
  questionLineCount: number;
  questionMarkCount: number;
  rhetoricalCandidateCount: number;
  chainCount: number;
  longestChain: number;
  followedByDeclarativeCount: number;
  leftOpenCount: number;
  formCounts: readonly { form: ApostropheQuestionForm; count: number }[];
  reasonCounts: readonly { reason: ApostropheRhetoricalReason; count: number }[];
  questions: readonly ApostropheQuestionReading[];
  listedQuestionCount: number;
  omittedQuestionCount: number;
  notes: readonly string[];
}

const WH_WORDS: ReadonlySet<string> = new Set([
  "who",
  "what",
  "where",
  "when",
  "why",
  "how",
  "which",
  "whose",
  "whom",
]);
const AUX_WORDS: ReadonlySet<string> = new Set([
  "is",
  "are",
  "am",
  "was",
  "were",
  "do",
  "does",
  "did",
  "can",
  "could",
  "will",
  "would",
  "shall",
  "should",
  "have",
  "has",
  "had",
  "may",
  "might",
  "isn't",
  "aren't",
  "don't",
  "doesn't",
  "didn't",
  "can't",
  "couldn't",
  "won't",
  "wouldn't",
]);
const TAG_ENDINGS: readonly (readonly string[])[] = [
  ["isn't", "it"],
  ["aren't", "we"],
  ["don't", "you"],
  ["can't", "you"],
  ["won't", "you"],
  ["right"],
  ["eh"],
];

function questionFormsOf(line: ParsedLine): ApostropheQuestionForm[] {
  const forms: ApostropheQuestionForm[] = [];
  const words = line.tokens.map((token) => token.normalized);
  if (words.some((word) => WH_WORDS.has(word))) forms.push("wh-question");
  const first = words[0];
  if (first && AUX_WORDS.has(first)) forms.push("yes-no");
  const isTag = TAG_ENDINGS.some((ending) => {
    if (ending.length > words.length) return false;
    return ending.every(
      (word, i) => words[words.length - ending.length + i] === word,
    );
  });
  if (isTag) forms.push("tag");
  if (
    words.some(
      (word) =>
        word.endsWith("n't") || word === "never" || word === "cannot",
    )
  ) {
    forms.push("negative");
  }
  if (/\?!|!\?/.test(line.text)) forms.push("exclamatory");
  if (forms.length === 0) forms.push("other");
  return forms;
}

function questionsFromCore(core: Core): ApostropheQuestionsResult {
  const questionSet = new Set(core.questionLines);
  const chainLengthAt = (writtenIndex: number): number => {
    let length = 1;
    for (let i = writtenIndex - 1; questionSet.has(i); i--) length += 1;
    for (let i = writtenIndex + 1; questionSet.has(i); i++) length += 1;
    return length;
  };
  const questions: ApostropheQuestionReading[] = core.questionLines.map(
    (writtenIndex) => {
      const line = core.parsed.lines[writtenIndex] as ParsedLine;
      const forms = questionFormsOf(line);
      const lineOccurrences = core.occurrences.filter(
        (o) => o.writtenIndex === writtenIndex,
      );
      const lineTurns = core.turns.filter(
        (t) => t.writtenIndex === writtenIndex,
      );
      const rhetoricalSignals = lineOccurrences.filter(
        (o) => o.signal.kind === "rhetorical-question" && !o.negated,
      );
      const addressed =
        lineTurns.some((t) => !t.negated) ||
        lineOccurrences.some(
          (o) =>
            !o.negated &&
            (o.signal.kind === "absent-address" ||
              o.signal.kind === "abstract-address" ||
              o.signal.kind === "nonhuman-address"),
        );
      const chainLength = chainLengthAt(writtenIndex);
      const reasons: ApostropheRhetoricalReason[] = [];
      if (rhetoricalSignals.length > 0) reasons.push("catalogued-signal");
      if (addressed) reasons.push("addressed-question");
      if (forms.includes("tag") || forms.includes("negative")) {
        reasons.push("tag-or-negative-form");
      }
      if (chainLength >= 2) reasons.push("question-chain");
      const next = core.parsed.lines[writtenIndex + 1];
      const followedByDeclarative =
        next !== undefined && next.questionMarkCount === 0;
      const evidenceParts = [
        `${forms.join(", ")} form`,
        ...rhetoricalSignals.map((o) => `"${o.displayForm}"`),
        ...(addressed ? ["address wording in the line"] : []),
        ...(chainLength >= 2
          ? [`stands in a chain of ${chainLength} question lines`]
          : []),
        followedByDeclarative
          ? "a declarative line follows"
          : "no declarative line follows in the piece as supplied",
      ];
      return {
        writtenIndex,
        stanzaIndex: line.stanzaIndex,
        section: line.section,
        voice: line.voice,
        text: line.text,
        questionMarkCount: line.questionMarkCount,
        forms,
        signalIds: uniqueInOrder(lineOccurrences.map((o) => o.signal.id)),
        addresseeIds: uniqueInOrder([
          ...lineOccurrences
            .map((o) => o.addresseeId)
            .filter((v): v is string => v !== null),
          ...lineTurns.map((t) => t.addressee.id),
        ]),
        secondPerson: line.tokens.some((token) =>
          APOSTROPHE_SECOND_PERSON.includes(token.normalized),
        ),
        chainLength,
        followedByDeclarative,
        rhetoricalCandidate: reasons.length > 0,
        reasons,
        evidence: evidenceParts.join("; "),
        counterReading:
          "The question may be genuine — asked of a person present who is expected to answer, an interview prompt, or a quiz — and a following declarative line may be that answer.",
      };
    },
  );

  let chainCount = 0;
  let longestChain = 0;
  for (const question of questions) {
    if (!questionSet.has(question.writtenIndex - 1)) {
      if (question.chainLength >= 2) chainCount += 1;
      longestChain = Math.max(longestChain, question.chainLength);
    }
  }

  return {
    questionLineCount: questions.length,
    questionMarkCount: questions.reduce(
      (sum, q) => sum + q.questionMarkCount,
      0,
    ),
    rhetoricalCandidateCount: questions.filter((q) => q.rhetoricalCandidate)
      .length,
    chainCount,
    longestChain,
    followedByDeclarativeCount: questions.filter(
      (q) => q.followedByDeclarative,
    ).length,
    leftOpenCount: questions.filter((q) => !q.followedByDeclarative).length,
    formCounts: orderedCounts(questions.flatMap((q) => q.forms)).map(
      (row) => ({ form: row.value, count: row.count }),
    ),
    reasonCounts: orderedCounts(questions.flatMap((q) => q.reasons)).map(
      (row) => ({ reason: row.value, count: row.count }),
    ),
    questions: questions.slice(0, MAX_APOSTROPHE_QUESTIONS_LISTED),
    listedQuestionCount: Math.min(
      questions.length,
      MAX_APOSTROPHE_QUESTIONS_LISTED,
    ),
    omittedQuestionCount: Math.max(
      0,
      questions.length - MAX_APOSTROPHE_QUESTIONS_LISTED,
    ),
    notes: [
      "A rhetorical candidate lists its reasons — a catalogued signal, address wording, a tag or negative form, or a question chain. The question mark is observable; expecting no answer is a reading, and the genuine-question counter-reading stands beside every candidate.",
    ],
  };
}

export function analyzeApostropheQuestions(
  input: ApostropheDepthInput,
): ApostropheQuestionsResult {
  return questionsFromCore(buildCore(parseInput(input)));
}

/* ------------------------------------------------------------------ */
/* Framing and voice                                                   */
/* ------------------------------------------------------------------ */

export interface ApostropheLabelProfile {
  label: string;
  occurrenceCount: number;
  instanceCount: number;
  kindCounts: readonly { kind: ApostropheSignalKind; count: number }[];
  stanceCounts: readonly { stance: ApostropheFramingStance; count: number }[];
}

export interface ApostropheFramingResult {
  lineWindow: number;
  framingOccurrenceCount: number;
  acknowledgedAbsenceCount: number;
  imaginedPresenceCount: number;
  directTurnCount: number;
  letterCount: number;
  invocationCount: number;
  framingNearAddressCount: number;
  framingAloneCount: number;
  quotedAddressCount: number;
  unlabelledOccurrenceCount: number;
  voices: readonly ApostropheLabelProfile[];
  sections: readonly ApostropheLabelProfile[];
  notes: readonly string[];
}

function labelProfiles(
  core: Core,
  pick: (line: ParsedLine) => string | null,
): ApostropheLabelProfile[] {
  const labels = uniqueInOrder(
    core.parsed.lines
      .map(pick)
      .filter((label): label is string => label !== null),
  );
  return labels.slice(0, MAX_APOSTROPHE_GROUPS_LISTED).map((label) => {
    const ownLines = core.parsed.lines.filter((line) => pick(line) === label);
    const ownIndices = new Set(ownLines.map((line) => line.writtenIndex));
    const ownOccurrences = core.occurrences.filter((o) =>
      ownIndices.has(o.writtenIndex),
    );
    return {
      label,
      occurrenceCount: ownOccurrences.length,
      instanceCount: instanceLineIndices(core).filter((index) =>
        ownIndices.has(index),
      ).length,
      kindCounts: orderedCounts(
        ownOccurrences.map((o) => o.signal.kind),
      ).map((row) => ({ kind: row.value, count: row.count })),
      stanceCounts: orderedCounts(
        ownOccurrences
          .map((o) => o.signal.stance)
          .filter((stance) => stance !== "none"),
      ).map((row) => ({ stance: row.value, count: row.count })),
    };
  });
}

function framingFromCore(core: Core): ApostropheFramingResult {
  const framing = core.occurrences.filter((o) => o.signal.kind === "framing");
  const addressIndices = new Set<number>([
    ...core.occurrences
      .filter((o) => o.signal.kind !== "framing")
      .map((o) => o.writtenIndex),
    ...core.turns.map((t) => t.writtenIndex),
    ...core.questionLines,
  ]);
  const nearAddress = framing.filter((occurrence) => {
    for (
      let index = occurrence.writtenIndex - core.parsed.lineWindow;
      index <= occurrence.writtenIndex + core.parsed.lineWindow;
      index++
    ) {
      if (addressIndices.has(index)) return true;
    }
    return false;
  });
  const byStance = (stance: ApostropheFramingStance): number =>
    framing.filter((o) => o.signal.stance === stance).length;
  return {
    lineWindow: core.parsed.lineWindow,
    framingOccurrenceCount: framing.length,
    acknowledgedAbsenceCount: byStance("acknowledged-absence"),
    imaginedPresenceCount: byStance("imagined-presence"),
    directTurnCount: byStance("direct-turn"),
    letterCount: byStance("letter"),
    invocationCount: byStance("invocation"),
    framingNearAddressCount: nearAddress.length,
    framingAloneCount: framing.length - nearAddress.length,
    quotedAddressCount: core.occurrences.filter((o) => o.quoted).length,
    unlabelledOccurrenceCount: core.occurrences.filter(
      (o) => o.voice === null && o.section === null,
    ).length,
    voices: labelProfiles(core, (line) => line.voice),
    sections: labelProfiles(core, (line) => line.section),
    notes: [
      "Framing names how the wording asks a turn to be taken — absence acknowledged, presence imagined, the turn direct, the shape a letter, the speech an invocation. It is a claim about the taking, not a settlement of whether the addressee hears.",
      "Voice and section follow the labels supplied; unlabelled lines stay unlabelled and are never assigned a guessed voice or section.",
    ],
  };
}

export function analyzeApostropheFraming(
  input: ApostropheDepthInput,
): ApostropheFramingResult {
  return framingFromCore(buildCore(parseInput(input)));
}

/* ------------------------------------------------------------------ */
/* Declared instances                                                  */
/* ------------------------------------------------------------------ */

export type DeclaredApostropheStatus = "present" | "absent";
export type DeclaredReplyStatus = "present" | "absent" | "not-stated";
export type DeclaredAddresseeStatus =
  | "nearby"
  | "elsewhere"
  | "absent"
  | "not-stated";

export interface DeclaredApostropheReading {
  name: string;
  forms: readonly string[];
  status: DeclaredApostropheStatus;
  writtenIndices: readonly number[];
  replyForms: readonly string[];
  replyStatus: DeclaredReplyStatus;
  replyWrittenIndices: readonly number[];
  addressee: string | null;
  addresseeStatus: DeclaredAddresseeStatus;
  statedKind: ApostropheSignalKind | null;
  statedKindPresent: boolean | null;
  nearbySignalIds: readonly string[];
  nearbyAddresseeIds: readonly string[];
  evidence: string;
  counterReading: string;
}

export interface DeclaredApostrophesResult {
  declaredCount: number;
  presentCount: number;
  absentCount: number;
  replyPresentCount: number;
  readings: readonly DeclaredApostropheReading[];
  undeclaredWrittenIndices: readonly number[];
  undeclaredInstanceCount: number;
  notes: readonly string[];
}

function declaredFromCore(core: Core): DeclaredApostrophesResult {
  const { parsed } = core;
  const readings: DeclaredApostropheReading[] = parsed.declared.map(
    (declared) => {
      const name = cleanLabel(declared?.name) ?? "declared address";
      const forms = (Array.isArray(declared?.forms) ? declared.forms : [])
        .map((form) => (typeof form === "string" ? form.trim() : ""))
        .filter((form) => normalizeApostropheWords(form).length > 0)
        .slice(0, MAX_APOSTROPHE_FORMS_PER_LIST);
      const effectiveForms = forms.length > 0 ? forms : [name];
      const standings = findFormStandings(parsed.lines, effectiveForms);
      const writtenIndices = uniqueInOrder(
        standings.map((standing) => standing.writtenIndex),
      ).sort((a, b) => a - b);
      const replyForms = (
        Array.isArray(declared?.replyForms) ? declared.replyForms : []
      )
        .map((form) => (typeof form === "string" ? form.trim() : ""))
        .filter((form) => normalizeApostropheWords(form).length > 0)
        .slice(0, MAX_APOSTROPHE_FORMS_PER_LIST);
      const replyStandings =
        replyForms.length > 0
          ? findFormStandings(parsed.lines, replyForms)
          : [];
      const replyWrittenIndices = uniqueInOrder(
        replyStandings.map((standing) => standing.writtenIndex),
      ).sort((a, b) => a - b);
      const addressee = cleanLabel(declared?.addressee);
      let addresseeStatus: DeclaredAddresseeStatus = "not-stated";
      if (addressee) {
        const addresseeStandings = findFormStandings(parsed.lines, [
          addressee,
        ]);
        if (addresseeStandings.length === 0) addresseeStatus = "absent";
        else if (
          addresseeStandings.some((standing) =>
            writtenIndices.includes(standing.writtenIndex),
          )
        ) {
          addresseeStatus = "nearby";
        } else addresseeStatus = "elsewhere";
      }
      const statedKind =
        declared?.kind && getApostropheKind(declared.kind)
          ? declared.kind
          : null;
      const nearbyOccurrences = core.occurrences.filter((o) =>
        writtenIndices.includes(o.writtenIndex),
      );
      const statedKindPresent =
        statedKind === null || writtenIndices.length === 0
          ? null
          : nearbyOccurrences.some((o) => o.signal.kind === statedKind);
      return {
        name,
        forms: effectiveForms,
        status: writtenIndices.length > 0 ? "present" : "absent",
        writtenIndices,
        replyForms,
        replyStatus:
          replyForms.length === 0
            ? "not-stated"
            : replyWrittenIndices.length > 0
              ? "present"
              : "absent",
        replyWrittenIndices,
        addressee,
        addresseeStatus,
        statedKind,
        statedKindPresent,
        nearbySignalIds: uniqueInOrder(
          nearbyOccurrences.map((o) => o.signal.id),
        ),
        nearbyAddresseeIds: uniqueInOrder([
          ...nearbyOccurrences
            .map((o) => o.addresseeId)
            .filter((v): v is string => v !== null),
          ...core.turns
            .filter((t) => writtenIndices.includes(t.writtenIndex))
            .map((t) => t.addressee.id),
        ]),
        evidence:
          writtenIndices.length > 0
            ? `"${effectiveForms.join('", "')}" stands on line(s) ${writtenIndices.map((i) => i + 1).join(", ")}`
            : `"${effectiveForms.join('", "')}" does not stand in the written lines at the stated wording`,
        counterReading:
          "A declaration is read at the wording stated: an address carried in other words, or in scene and structure alone, reads as absent here, and that absence describes the wording, not the intention. The imagined reply often never reaches the page, which is the nature of the turn.",
      };
    },
  );

  const declaredLineIndices = new Set(
    readings.flatMap((reading) => reading.writtenIndices),
  );
  const declaredFormWords = readings.flatMap((reading) =>
    reading.forms.map((form) => normalizeApostropheWords(form)),
  );
  const wordingMeetsDeclared = (words: readonly string[]): boolean =>
    declaredFormWords.some(
      (declaredWords) =>
        declaredWords.length === words.length &&
        declaredWords.every((word, i) =>
          apostropheWordsMeet(word, words[i] as string),
        ),
    );
  const undeclaredWrittenIndices =
    readings.length === 0
      ? []
      : instanceLineIndices(core).filter((writtenIndex) => {
          if (declaredLineIndices.has(writtenIndex)) return false;
          const lineWordings = [
            ...core.occurrences
              .filter((o) => o.writtenIndex === writtenIndex)
              .map((o) => normalizeApostropheWords(o.form)),
            ...core.turns
              .filter((t) => t.writtenIndex === writtenIndex)
              .map((t) => [t.addressee.id]),
          ];
          return !lineWordings.some(wordingMeetsDeclared);
        });

  const notes: string[] = [];
  if (readings.length === 0) {
    notes.push(
      "No address was declared, so no candidate instance is named undeclared; the page is described without a stated design beside it.",
    );
  } else {
    if (readings.some((reading) => reading.status === "absent")) {
      notes.push(
        "At least one declared address is absent at its stated wording. That absence describes the wording, not the intention behind it.",
      );
    }
    if (readings.some((reading) => reading.replyStatus === "absent")) {
      notes.push(
        "At least one imagined reply wording does not stand on the page. An unanswered address is an ordinary shape, named plainly and never treated as a shortfall.",
      );
    }
  }

  return {
    declaredCount: readings.length,
    presentCount: readings.filter((r) => r.status === "present").length,
    absentCount: readings.filter((r) => r.status === "absent").length,
    replyPresentCount: readings.filter((r) => r.replyStatus === "present")
      .length,
    readings,
    undeclaredWrittenIndices,
    undeclaredInstanceCount: undeclaredWrittenIndices.length,
    notes,
  };
}

export function analyzeDeclaredApostrophes(
  input: ApostropheDepthInput,
): DeclaredApostrophesResult {
  return declaredFromCore(buildCore(parseInput(input)));
}

/* ------------------------------------------------------------------ */
/* System                                                              */
/* ------------------------------------------------------------------ */

export type ApostropheThirdId = "beginning" | "middle" | "end";

export interface ApostropheSystemResult {
  presentKindCount: number;
  meetings: readonly {
    kinds: readonly [ApostropheSignalKind, ApostropheSignalKind];
    lineCount: number;
    writtenIndices: readonly number[];
  }[];
  meetingCount: number;
  groups: readonly (readonly ApostropheSignalKind[])[];
  isolatedKinds: readonly ApostropheSignalKind[];
  thirds: readonly {
    third: ApostropheThirdId;
    occurrenceCount: number;
    instanceCount: number;
    questionCount: number;
  }[];
  stanzas: readonly {
    stanzaIndex: number;
    lineCount: number;
    occurrenceCount: number;
    instanceCount: number;
  }[];
  returningSignals: readonly {
    signalId: string;
    occurrenceCount: number;
    lineCount: number;
  }[];
  returningAddressees: readonly {
    addresseeId: string;
    turnCount: number;
    lineCount: number;
  }[];
  repeatedLines: readonly {
    text: string;
    count: number;
    writtenIndices: readonly number[];
  }[];
  transitions: readonly {
    from: ApostropheSignalKind;
    to: ApostropheSignalKind;
    count: number;
  }[];
  crowdedLine: {
    writtenIndex: number;
    text: string;
    occurrenceCount: number;
    turnCount: number;
    questionMarkCount: number;
  } | null;
  notes: readonly string[];
}

function systemFromCore(core: Core): ApostropheSystemResult {
  const presentKinds = APOSTROPHE_KIND_IDS.filter((kindId) =>
    core.occurrences.some((o) => o.signal.kind === kindId),
  );
  const meetings: ApostropheSystemResult["meetings"][number][] = [];
  for (let i = 0; i < presentKinds.length; i++) {
    for (let j = i + 1; j < presentKinds.length; j++) {
      const first = presentKinds[i] as ApostropheSignalKind;
      const second = presentKinds[j] as ApostropheSignalKind;
      const firstLines = new Set(
        core.occurrences
          .filter((o) => o.signal.kind === first)
          .map((o) => o.writtenIndex),
      );
      const shared = uniqueInOrder(
        core.occurrences
          .filter(
            (o) => o.signal.kind === second && firstLines.has(o.writtenIndex),
          )
          .map((o) => o.writtenIndex),
      ).sort((a, b) => a - b);
      if (shared.length > 0) {
        meetings.push({
          kinds: [first, second],
          lineCount: shared.length,
          writtenIndices: shared,
        });
      }
    }
  }
  meetings.sort(
    (a, b) => b.lineCount - a.lineCount || a.writtenIndices[0]! - b.writtenIndices[0]!,
  );

  // Connected groups of meeting kinds; isolated kinds stand alone.
  const neighbours = new Map<ApostropheSignalKind, Set<ApostropheSignalKind>>();
  for (const kindId of presentKinds) neighbours.set(kindId, new Set());
  for (const meeting of meetings) {
    neighbours.get(meeting.kinds[0])?.add(meeting.kinds[1]);
    neighbours.get(meeting.kinds[1])?.add(meeting.kinds[0]);
  }
  const visited = new Set<ApostropheSignalKind>();
  const groups: ApostropheSignalKind[][] = [];
  for (const kindId of presentKinds) {
    if (visited.has(kindId)) continue;
    const group: ApostropheSignalKind[] = [];
    const queue = [kindId];
    while (queue.length > 0) {
      const current = queue.shift() as ApostropheSignalKind;
      if (visited.has(current)) continue;
      visited.add(current);
      group.push(current);
      for (const next of neighbours.get(current) ?? []) queue.push(next);
    }
    groups.push(
      APOSTROPHE_KIND_IDS.filter((candidate) => group.includes(candidate)),
    );
  }
  const isolatedKinds = presentKinds.filter(
    (kindId) => (neighbours.get(kindId)?.size ?? 0) === 0,
  );

  const lineCount = core.parsed.lines.length;
  const thirdOf = (writtenIndex: number): ApostropheThirdId => {
    if (lineCount === 0) return "beginning";
    const position = writtenIndex / lineCount;
    return position < 1 / 3 ? "beginning" : position < 2 / 3 ? "middle" : "end";
  };
  const thirds = (["beginning", "middle", "end"] as const).map((third) => ({
    third,
    occurrenceCount: core.occurrences.filter(
      (o) => thirdOf(o.writtenIndex) === third,
    ).length,
    instanceCount: instanceLineIndices(core).filter(
      (index) => thirdOf(index) === third,
    ).length,
    questionCount: core.questionLines.filter(
      (index) => thirdOf(index) === third,
    ).length,
  }));

  const stanzaIndices = uniqueInOrder(
    core.parsed.lines.map((line) => line.stanzaIndex),
  ).sort((a, b) => a - b);
  const stanzas = stanzaIndices
    .slice(0, MAX_APOSTROPHE_GROUPS_LISTED)
    .map((stanzaIndex) => ({
      stanzaIndex,
      lineCount: core.parsed.lines.filter(
        (line) => line.stanzaIndex === stanzaIndex,
      ).length,
      occurrenceCount: core.occurrences.filter(
        (o) => o.stanzaIndex === stanzaIndex,
      ).length,
      instanceCount: instanceLineIndices(core).filter(
        (index) => core.parsed.lines[index]?.stanzaIndex === stanzaIndex,
      ).length,
    }));

  const returningSignals = orderedCounts(
    core.occurrences.map((o) => o.signal.id),
  )
    .map(({ value: signalId, count }) => ({
      signalId,
      occurrenceCount: count,
      lineCount: new Set(
        core.occurrences
          .filter((o) => o.signal.id === signalId)
          .map((o) => o.writtenIndex),
      ).size,
    }))
    .filter((row) => row.lineCount >= 2)
    .slice(0, MAX_APOSTROPHE_GROUPS_LISTED);

  const returningAddressees = orderedCounts(
    core.turns.map((t) => t.addressee.id),
  )
    .map(({ value: addresseeId, count }) => ({
      addresseeId,
      turnCount: count,
      lineCount: new Set(
        core.turns
          .filter((t) => t.addressee.id === addresseeId)
          .map((t) => t.writtenIndex),
      ).size,
    }))
    .filter((row) => row.lineCount >= 2)
    .slice(0, MAX_APOSTROPHE_GROUPS_LISTED);

  const lineTexts = new Map<string, number[]>();
  for (const line of core.parsed.lines) {
    const key = normalizeApostropheWords(line.text).join(" ");
    const list = lineTexts.get(key) ?? [];
    list.push(line.writtenIndex);
    lineTexts.set(key, list);
  }
  const repeatedLines = [...lineTexts.entries()]
    .filter(([, indices]) => indices.length >= 2)
    .map(([key, indices]) => ({
      text: core.parsed.lines[indices[0] as number]?.text ?? key,
      count: indices.length,
      writtenIndices: indices,
    }))
    .sort((a, b) => b.count - a.count || a.writtenIndices[0]! - b.writtenIndices[0]!)
    .slice(0, MAX_APOSTROPHE_GROUPS_LISTED);

  const kindSequence = core.occurrences.map((o) => o.signal.kind);
  const transitionCounts = new Map<string, number>();
  for (let i = 1; i < kindSequence.length; i++) {
    const from = kindSequence[i - 1] as ApostropheSignalKind;
    const to = kindSequence[i] as ApostropheSignalKind;
    if (from === to) continue;
    const key = `${from}->${to}`;
    transitionCounts.set(key, (transitionCounts.get(key) ?? 0) + 1);
  }
  const transitions = [...transitionCounts.entries()]
    .map(([key, count]) => {
      const [from, to] = key.split("->") as [
        ApostropheSignalKind,
        ApostropheSignalKind,
      ];
      return { from, to, count };
    })
    .sort((a, b) => b.count - a.count);

  let crowdedLine: ApostropheSystemResult["crowdedLine"] = null;
  for (const writtenIndex of instanceLineIndices(core)) {
    const line = core.parsed.lines[writtenIndex] as ParsedLine;
    const occurrenceCount = core.occurrences.filter(
      (o) => o.writtenIndex === writtenIndex,
    ).length;
    const turnCount = core.turns.filter(
      (t) => t.writtenIndex === writtenIndex,
    ).length;
    const total = occurrenceCount + turnCount + line.questionMarkCount;
    const crowdedTotal = crowdedLine
      ? crowdedLine.occurrenceCount +
        crowdedLine.turnCount +
        crowdedLine.questionMarkCount
      : -1;
    if (total > crowdedTotal) {
      crowdedLine = {
        writtenIndex,
        text: line.text,
        occurrenceCount,
        turnCount,
        questionMarkCount: line.questionMarkCount,
      };
    }
  }

  return {
    presentKindCount: presentKinds.length,
    meetings: meetings.slice(0, MAX_APOSTROPHE_MEETINGS_LISTED),
    meetingCount: meetings.length,
    groups,
    isolatedKinds,
    thirds,
    stanzas,
    returningSignals,
    returningAddressees,
    repeatedLines,
    transitions,
    crowdedLine,
    notes: [
      "Two kinds meet when their occurrences share a written line; sharing a line is not the same as interacting, and a meeting is named as the wording observation it is.",
    ],
  };
}

export function analyzeApostropheSystem(
  input: ApostropheDepthInput,
): ApostropheSystemResult {
  return systemFromCore(buildCore(parseInput(input)));
}

/* ------------------------------------------------------------------ */
/* Shapes                                                              */
/* ------------------------------------------------------------------ */

export type ApostropheShapeId =
  | "single-apostrophe"
  | "sustained-address"
  | "opening-address"
  | "closing-address"
  | "late-address"
  | "returning-addressee"
  | "addressee-refrain"
  | "question-chain"
  | "question-left-open"
  | "question-followed-by-declarative"
  | "mixed-kinds-one-line"
  | "acknowledged-absence"
  | "imagined-presence"
  | "letter-frame"
  | "invocation"
  | "self-address"
  | "voices-split-by-kind"
  | "crowded-line"
  | "quoted-address"
  | "negated-address"
  | "declared-instance-absent"
  | "candidate-nobody-declared"
  | "no-catalogued-signal";

export interface ApostropheShapeDefinition {
  id: ApostropheShapeId;
  name: string;
  tradition: string;
  definition: string;
  limits: string;
  provenance: Provenance;
}

function shape(
  id: ApostropheShapeId,
  name: string,
  tradition: string,
  definition: string,
  limits: string,
): ApostropheShapeDefinition {
  return {
    id,
    name,
    tradition,
    definition,
    limits,
    provenance: APOSTROPHE_CATALOG_PROVENANCE,
  };
}

export const APOSTROPHE_SHAPES: readonly ApostropheShapeDefinition[] = [
  shape("single-apostrophe", "Single apostrophe", "the lone turn in an otherwise plain piece", "Exactly one candidate instance stands in the written lines.", "One instance at catalogued wording; address in other words is not counted."),
  shape("sustained-address", "Sustained address", "the elegy or hymn that never stops speaking to its absent hearer", "Candidate instances stand on at least three written lines and on at least half of all written lines.", "Half is a stated rule, not a measure of devotion; a shorter piece reaches it sooner."),
  shape("opening-address", "Opening address", "the invocation that opens the piece by turning", "A candidate instance stands on the first written line.", "The first line as supplied; a title or epigraph not supplied is not read."),
  shape("closing-address", "Closing address", "the farewell or final invocation that closes the piece", "A candidate instance stands on the last written line.", "The last line as supplied; a sign-off not supplied is not read."),
  shape("late-address", "Late address", "the turn withheld until the piece has nearly finished describing", "The first candidate instance stands in the final third of the written lines, and at least three written lines precede it.", "Thirds follow written-line position, not felt duration."),
  shape("returning-addressee", "Returning addressee", "the same hearer turned toward again after other matter", "One catalogued addressee is turned toward on at least two written lines.", "Turns are wording pairings; the same name may name different hearers."),
  shape("addressee-refrain", "Addressee refrain", "the vocative that returns like a chorus", "One catalogued addressee is turned toward on at least three written lines.", "Three is a stated rule; a refrain carried by a name outside the catalog is not seen."),
  shape("question-chain", "Question chain", "the volley of questions in oratory and song, each asking past the last", "At least two consecutive written lines carry question marks.", "Consecutive as supplied; a chain broken by a stage direction reads as two chains."),
  shape("question-left-open", "Question left open", "the unanswered question the piece ends or turns away on", "At least one question line is followed by no declarative line in the piece as supplied.", "No declarative following is observable; whether an answer is expected is not."),
  shape("question-followed-by-declarative", "Question followed by declarative", "the question answered, or talked past, by the next line", "At least one question line is followed by a declarative written line.", "The following line may answer, evade, or change the subject; only its declarative shape is read."),
  shape("mixed-kinds-one-line", "Mixed kinds in one line", "the line that turns two ways at once — to the dead and to the moon", "At least one written line carries occurrences of at least two non-framing kinds.", "Sharing a line is not interacting; the kinds may stand as plain sequence."),
  shape("acknowledged-absence", "Acknowledged absence", "speaking to the empty room and saying so", "At least one framing occurrence carries the acknowledged-absence stance.", "The acknowledgment is wording; the speaker may still hope to be heard."),
  shape("imagined-presence", "Imagined presence", "the absent seated by supposition, dream, or remembered voice", "At least one framing occurrence carries the imagined-presence stance.", "The imagining is named in wording; presence carried by scene alone is not seen."),
  shape("letter-frame", "Letter frame", "the unsent letter, the diary entry, the address to the reader", "At least one framing occurrence carries the letter stance.", "A salutation convention may frame speech that was never a letter."),
  shape("invocation", "Invocation", "the prayer, petition, or muse-call that asks a higher hearer to act", "At least one framing occurrence carries the invocation stance.", "Petition wording may stand in quotation, habit, or exclamation."),
  shape("self-address", "Self-address", "the speaker turning on soul, heart, or mind as listener", "At least one turn pairs a self-category addressee with turn wording, or a my-soul/my-heart framing signal stands.", "Inner nouns also stand in plain anatomy; the turn wording is the observable shape."),
  shape("voices-split-by-kind", "Voices split by kind", "each voice given its own kind of hearer", "At least two labelled voices carry occurrences, and no signal kind is carried by more than one of them.", "Labels are read as supplied; unlabelled lines take no part."),
  shape("crowded-line", "Crowded line", "the line where every turn arrives at once", "One written line carries at least three counted items across signal occurrences, addressee turns, and question marks.", "Three is a stated rule; crowding is a wording count, not a measure of intensity."),
  shape("quoted-address", "Quoted address", "another speaker's turn reported inside the piece", "At least one signal occurrence stands inside quotation marks.", "Quotation marks are read as supplied; reported speech without marks is not seen."),
  shape("negated-address", "Negated address", "the turn refused in the wording itself — do not answer me, moon", "At least one signal occurrence or addressee turn stands negated.", "Negation is read from wording just before the signal; the negation inside a negative question belongs to its form."),
  shape("declared-instance-absent", "Declared instance absent", "the stated design not found at its stated wording", "At least one declared instance reads absent at its stated wording.", "Absence is at the stated wording; the address may be carried in other words."),
  shape("candidate-nobody-declared", "Candidate nobody declared", "the turn on the page that no stated design names", "Declarations stand, and at least one candidate instance meets no declared wording.", "Undeclared is a wording relation, not a judgement on the design."),
  shape("no-catalogued-signal", "No catalogued signal", "the plain piece, described as it stands", "Written lines stand, and no catalogued signal occurrence, addressee turn, or question mark stands in them.", "Address in other words, or in scene and structure alone, is not seen here."),
];

export const APOSTROPHE_SHAPE_IDS: readonly ApostropheShapeId[] =
  APOSTROPHE_SHAPES.map((entry) => entry.id);

export function getApostropheShape(
  id: string,
): ApostropheShapeDefinition | null {
  return APOSTROPHE_SHAPES.find((entry) => entry.id === id) ?? null;
}

export interface ApostropheShapeMatch {
  shapeId: ApostropheShapeId;
  name: string;
  definition: string;
  reasons: readonly string[];
  writtenIndices: readonly number[];
}

export interface ApostropheShapesResult {
  matchedShapeIds: readonly ApostropheShapeId[];
  matches: readonly ApostropheShapeMatch[];
  notes: readonly string[];
}

function shapesFromCore(core: Core): ApostropheShapesResult {
  const instances = instancesFromCore(core);
  const questions = questionsFromCore(core);
  const declared = declaredFromCore(core);
  const system = systemFromCore(core);
  const indices = instanceLineIndices(core);
  const lineCount = core.parsed.lines.length;
  const matches: ApostropheShapeMatch[] = [];
  const add = (
    shapeId: ApostropheShapeId,
    reasons: string[],
    writtenIndices: number[],
  ): void => {
    const definition = getApostropheShape(shapeId) as ApostropheShapeDefinition;
    matches.push({
      shapeId,
      name: definition.name,
      definition: definition.definition,
      reasons,
      writtenIndices: uniqueInOrder(writtenIndices).sort((a, b) => a - b),
    });
  };

  if (instances.instanceCount === 1) {
    add(
      "single-apostrophe",
      [`One candidate instance stands, on line ${(indices[0] as number) + 1}.`],
      indices,
    );
  }
  if (
    instances.instanceCount >= 3 &&
    lineCount > 0 &&
    instances.instanceCount * 2 >= lineCount
  ) {
    add(
      "sustained-address",
      [
        `${instances.instanceCount} candidate ${plural(instances.instanceCount, "instance")} stand on ${lineCount} written ${plural(lineCount, "line")}.`,
      ],
      indices,
    );
  }
  if (indices.includes(0)) {
    add("opening-address", ["A candidate instance stands on the first written line."], [0]);
  }
  if (lineCount > 0 && indices.includes(lineCount - 1)) {
    add(
      "closing-address",
      ["A candidate instance stands on the last written line."],
      [lineCount - 1],
    );
  }
  const firstIndex = indices[0];
  if (
    firstIndex !== undefined &&
    firstIndex >= 3 &&
    lineCount > 0 &&
    firstIndex / lineCount >= 2 / 3
  ) {
    add(
      "late-address",
      [`The first candidate instance stands on line ${firstIndex + 1} of ${lineCount}.`],
      [firstIndex],
    );
  }
  const returning = system.returningAddressees;
  if (returning.length > 0) {
    add(
      "returning-addressee",
      returning.map(
        (row) =>
          `"${row.addresseeId}" is turned toward on ${row.lineCount} written lines.`,
      ),
      core.turns
        .filter((t) => returning.some((row) => row.addresseeId === t.addressee.id))
        .map((t) => t.writtenIndex),
    );
  }
  const refrain = returning.filter((row) => row.lineCount >= 3);
  if (refrain.length > 0) {
    add(
      "addressee-refrain",
      refrain.map(
        (row) =>
          `"${row.addresseeId}" is turned toward on ${row.lineCount} written lines.`,
      ),
      core.turns
        .filter((t) => refrain.some((row) => row.addresseeId === t.addressee.id))
        .map((t) => t.writtenIndex),
    );
  }
  if (questions.chainCount > 0) {
    add(
      "question-chain",
      [
        `${questions.chainCount} ${plural(questions.chainCount, "chain")} of consecutive question lines stand; the longest runs ${questions.longestChain} lines.`,
      ],
      questions.questions
        .filter((q) => q.chainLength >= 2)
        .map((q) => q.writtenIndex),
    );
  }
  const leftOpen = questions.questions.filter((q) => !q.followedByDeclarative);
  if (leftOpen.length > 0) {
    add(
      "question-left-open",
      leftOpen.map(
        (q) => `The question on line ${q.writtenIndex + 1} is followed by no declarative line.`,
      ),
      leftOpen.map((q) => q.writtenIndex),
    );
  }
  const followed = questions.questions.filter((q) => q.followedByDeclarative);
  if (followed.length > 0) {
    add(
      "question-followed-by-declarative",
      followed.map(
        (q) => `The question on line ${q.writtenIndex + 1} is followed by a declarative line.`,
      ),
      followed.map((q) => q.writtenIndex),
    );
  }
  const mixedCount = instances.mixedKindCount;
  if (mixedCount > 0) {
    const mixedIndices = indices.filter((writtenIndex) => {
      const kinds = new Set(
        core.occurrences
          .filter((o) => o.writtenIndex === writtenIndex && !o.negated)
          .map((o) => o.signal.kind)
          .filter((kindId) => kindId !== "framing"),
      );
      return kinds.size >= 2;
    });
    add(
      "mixed-kinds-one-line",
      [`${mixedCount} written ${plural(mixedCount, "line")} carry at least two non-framing kinds.`],
      mixedIndices,
    );
  }
  const stanceShape = (
    stance: ApostropheFramingStance,
    shapeId: ApostropheShapeId,
    label: string,
  ): void => {
    const own = core.occurrences.filter((o) => o.signal.stance === stance);
    if (own.length > 0) {
      add(
        shapeId,
        own.map(
          (o) => `"${o.displayForm}" (${label}) stands on line ${o.writtenIndex + 1}.`,
        ),
        own.map((o) => o.writtenIndex),
      );
    }
  };
  stanceShape("acknowledged-absence", "acknowledged-absence", "acknowledged absence");
  stanceShape("imagined-presence", "imagined-presence", "imagined presence");
  stanceShape("letter", "letter-frame", "letter framing");
  stanceShape("invocation", "invocation", "invocation");

  const selfTurns = core.turns.filter(
    (t) => t.addressee.category === "self",
  );
  const selfSignals = core.occurrences.filter((o) => o.signal.id === "my-soul");
  if (selfTurns.length > 0 || selfSignals.length > 0) {
    add(
      "self-address",
      [
        ...selfTurns.map(
          (t) => `"${t.displayForm}" is turned toward on line ${t.writtenIndex + 1}.`,
        ),
        ...selfSignals.map(
          (o) => `"${o.displayForm}" stands on line ${o.writtenIndex + 1}.`,
        ),
      ],
      [
        ...selfTurns.map((t) => t.writtenIndex),
        ...selfSignals.map((o) => o.writtenIndex),
      ],
    );
  }

  const voiceKinds = new Map<string, Set<ApostropheSignalKind>>();
  for (const occurrence of core.occurrences) {
    if (occurrence.voice === null) continue;
    const set = voiceKinds.get(occurrence.voice) ?? new Set();
    set.add(occurrence.signal.kind);
    voiceKinds.set(occurrence.voice, set);
  }
  if (voiceKinds.size >= 2) {
    const kindOwners = new Map<ApostropheSignalKind, number>();
    for (const kinds of voiceKinds.values()) {
      for (const kindId of kinds) {
        kindOwners.set(kindId, (kindOwners.get(kindId) ?? 0) + 1);
      }
    }
    if ([...kindOwners.values()].every((count) => count === 1)) {
      add(
        "voices-split-by-kind",
        [...voiceKinds.entries()].map(
          ([voice, kinds]) => `Voice "${voice}" carries ${[...kinds].join(", ")}.`,
        ),
        core.occurrences
          .filter((o) => o.voice !== null)
          .map((o) => o.writtenIndex),
      );
    }
  }

  const crowded = system.crowdedLine;
  if (
    crowded &&
    crowded.occurrenceCount + crowded.turnCount + crowded.questionMarkCount >= 3
  ) {
    add(
      "crowded-line",
      [
        `Line ${crowded.writtenIndex + 1} carries ${crowded.occurrenceCount} signal ${plural(crowded.occurrenceCount, "occurrence")}, ${crowded.turnCount} addressee ${plural(crowded.turnCount, "turn")}, and ${crowded.questionMarkCount} question ${plural(crowded.questionMarkCount, "mark")}.`,
      ],
      [crowded.writtenIndex],
    );
  }
  const quoted = core.occurrences.filter((o) => o.quoted);
  if (quoted.length > 0) {
    add(
      "quoted-address",
      quoted.map(
        (o) => `"${o.displayForm}" stands quoted on line ${o.writtenIndex + 1}.`,
      ),
      quoted.map((o) => o.writtenIndex),
    );
  }
  const negatedOccurrences = core.occurrences.filter((o) => o.negated);
  const negatedTurns = core.turns.filter((t) => t.negated);
  if (negatedOccurrences.length > 0 || negatedTurns.length > 0) {
    add(
      "negated-address",
      [
        ...negatedOccurrences.map(
          (o) => `"${o.displayForm}" stands negated on line ${o.writtenIndex + 1}.`,
        ),
        ...negatedTurns.map(
          (t) => `The turn toward "${t.displayForm}" stands negated on line ${t.writtenIndex + 1}.`,
        ),
      ],
      [
        ...negatedOccurrences.map((o) => o.writtenIndex),
        ...negatedTurns.map((t) => t.writtenIndex),
      ],
    );
  }
  const absentDeclared = declared.readings.filter((r) => r.status === "absent");
  if (absentDeclared.length > 0) {
    add(
      "declared-instance-absent",
      absentDeclared.map(
        (r) => `"${r.name}" is absent at its stated wording.`,
      ),
      [],
    );
  }
  if (declared.undeclaredInstanceCount > 0) {
    add(
      "candidate-nobody-declared",
      [
        `${declared.undeclaredInstanceCount} candidate ${plural(declared.undeclaredInstanceCount, "instance")} meet no declared wording.`,
      ],
      [...declared.undeclaredWrittenIndices],
    );
  }
  if (lineCount > 0 && instances.instanceCount === 0) {
    add(
      "no-catalogued-signal",
      ["No catalogued signal, addressee turn, or question mark stands in the written lines."],
      [],
    );
  }

  const order = new Map(APOSTROPHE_SHAPE_IDS.map((id, index) => [id, index]));
  matches.sort(
    (a, b) => (order.get(a.shapeId) ?? 0) - (order.get(b.shapeId) ?? 0),
  );
  return {
    matchedShapeIds: matches.map((match) => match.shapeId),
    matches,
    notes: [
      "Shape matches are exact readings of the stated rules, offered as architectures to recognise or refuse; a piece can match several shapes, or none, without either saying how it should be built.",
    ],
  };
}

export function analyzeApostropheShapes(
  input: ApostropheDepthInput,
): ApostropheShapesResult {
  return shapesFromCore(buildCore(parseInput(input)));
}

/* ------------------------------------------------------------------ */
/* Aggregate                                                           */
/* ------------------------------------------------------------------ */

export interface ApostropheDepthAnalysis {
  version: string;
  inventory: ApostropheInventoryResult;
  instances: ApostropheInstancesResult;
  turns: ApostropheTurnsResult;
  questions: ApostropheQuestionsResult;
  framing: ApostropheFramingResult;
  declared: DeclaredApostrophesResult;
  system: ApostropheSystemResult;
  shapes: ApostropheShapesResult;
  summary: readonly string[];
  assumptions: readonly string[];
  notes: readonly string[];
}

export function analyzeApostropheDepth(
  input: ApostropheDepthInput,
): ApostropheDepthAnalysis {
  const core = buildCore(parseInput(input));
  const inventory = inventoryFromCore(core);
  const instances = instancesFromCore(core);
  const turns = turnsFromCore(core);
  const questions = questionsFromCore(core);
  const framing = framingFromCore(core);
  const declared = declaredFromCore(core);
  const system = systemFromCore(core);
  const shapes = shapesFromCore(core);

  const summary: string[] = [];
  if (inventory.writtenLineCount === 0) {
    summary.push(
      "No written lines were supplied, so no address is read; an empty piece is described as it stands.",
    );
  } else {
    summary.push(
      `${inventory.occurrenceCount} catalogued signal ${plural(inventory.occurrenceCount, "occurrence")} of ${inventory.presentSignalCount} ${plural(inventory.presentSignalCount, "signal")} stand across ${inventory.writtenLineCount} written ${plural(inventory.writtenLineCount, "line")}, with ${inventory.turnCount} addressee ${plural(inventory.turnCount, "turn")} and ${inventory.questionLineCount} question ${plural(inventory.questionLineCount, "line")}.`,
    );
    summary.push(
      `${instances.instanceCount} candidate ${plural(instances.instanceCount, "instance")} stand beside ${instances.plainLineCount} plain ${plural(instances.plainLineCount, "line")}; ${questions.rhetoricalCandidateCount} of ${questions.questionLineCount} question ${plural(questions.questionLineCount, "line")} read as rhetorical candidates at the stated reasons.`,
    );
    if (inventory.kindCounts.length > 0) {
      summary.push(
        `Kinds present: ${inventory.kindCounts.map((row) => `${row.kind} (${row.occurrenceCount})`).join(", ")}.`,
      );
    }
    if (framing.framingOccurrenceCount > 0) {
      summary.push(
        `Framing stands ${framing.framingOccurrenceCount} ${plural(framing.framingOccurrenceCount, "time")}: ${framing.acknowledgedAbsenceCount} acknowledged-absence, ${framing.imaginedPresenceCount} imagined-presence, ${framing.directTurnCount} direct-turn, ${framing.letterCount} letter, ${framing.invocationCount} invocation.`,
      );
    }
    if (declared.declaredCount > 0) {
      summary.push(
        `${declared.declaredCount} declared ${plural(declared.declaredCount, "instance")} read against the page: ${declared.presentCount} present at the stated wording, ${declared.absentCount} absent; ${declared.undeclaredInstanceCount} candidate ${plural(declared.undeclaredInstanceCount, "instance")} are named by no declaration.`,
      );
    }
    if (shapes.matchedShapeIds.length > 0) {
      summary.push(
        `Named shapes matched at their stated rules: ${shapes.matchedShapeIds.join(", ")}.`,
      );
    }
  }

  const assumptions: string[] = [
    `Addressee turns are read inside a window of ${core.parsed.addresseeWindowWords} ${plural(core.parsed.addresseeWindowWords, "word")}; framing reads as standing beside an address inside ${core.parsed.lineWindow} neighbouring ${plural(core.parsed.lineWindow, "line")}.`,
    "Written lines are the ruler: in prose laid out in paragraphs, one line can hold a page, and distribution across thirds and stanzas describes the layout as supplied.",
    "The catalogs are authored starting vocabularies, not censuses of addressees or address wording; a name or phrase they do not know is missed, never treated as absent from the language, and the writer can add signals at their own wording.",
    "Form matching gathers inflections by shared candidate bases and keeps derived kin apart; where signals overlap, the longer wording stands and the shorter is not counted twice.",
    "Voice and section follow the labels supplied; unlabelled lines stay unlabelled.",
  ];

  const notes = uniqueInOrder([
    ...inventory.notes,
    ...instances.notes,
    ...turns.notes,
    ...questions.notes,
    ...framing.notes,
    ...declared.notes,
    ...system.notes,
    ...shapes.notes,
  ]);

  return {
    version: APOSTROPHE_DEPTH_VERSION,
    inventory,
    instances,
    turns,
    questions,
    framing,
    declared,
    system,
    shapes,
    summary,
    assumptions,
    notes,
  };
}

/* ------------------------------------------------------------------ */
/* Markdown                                                            */
/* ------------------------------------------------------------------ */

export interface ApostropheMarkdownOptions {
  title?: string;
}

function escapeCell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

export function renderApostropheDepthMarkdown(
  analysis: ApostropheDepthAnalysis,
  options: ApostropheMarkdownOptions = {},
): string {
  const title = cleanLabel(options.title) ?? "Apostrophe depth reading";
  const lines: string[] = [`# ${title}`, "", "## Summary", ""];
  for (const entry of analysis.summary) lines.push(`- ${entry}`);
  lines.push("", "## Signal inventory", "");
  if (analysis.inventory.signals.length === 0) {
    lines.push("No catalogued signal stands in the written lines.", "");
  } else {
    lines.push(
      "| Signal | Kind | Stance | Occurrences | First line | Last line | Addressees near |",
      "| --- | --- | --- | ---: | ---: | ---: | --- |",
    );
    for (const signal of analysis.inventory.signals) {
      lines.push(
        `| ${escapeCell(signal.name)} | ${signal.kind} | ${signal.stance} | ${signal.occurrenceCount} | ${signal.firstWrittenIndex + 1} | ${signal.lastWrittenIndex + 1} | ${escapeCell(signal.addresseeIds.join(", ") || "—")} |`,
      );
    }
    lines.push("");
    for (const signal of analysis.inventory.signals) {
      lines.push(
        `- **${escapeCell(signal.name)}** (${signal.kind}): ${signal.reading} Counter-reading: ${signal.counterReading}`,
      );
    }
    lines.push("");
  }

  lines.push("## Candidate instances", "");
  if (analysis.instances.instances.length === 0) {
    lines.push("No candidate instance stands in the written lines.", "");
  } else {
    lines.push(
      "| Line | Shape | Text | Evidence |",
      "| ---: | --- | --- | --- |",
    );
    for (const instance of analysis.instances.instances) {
      lines.push(
        `| ${instance.writtenIndex + 1} | ${instance.shape} | ${escapeCell(instance.text)} | ${escapeCell(instance.evidence)} |`,
      );
    }
    lines.push("");
  }

  lines.push("## Addressee turns", "");
  if (analysis.turns.turns.length === 0) {
    lines.push("No addressee turn stands inside the stated window.", "");
  } else {
    lines.push(
      "| Addressee | Category | Marker | Marker kind | Line | Distance |",
      "| --- | --- | --- | --- | ---: | ---: |",
    );
    for (const turn of analysis.turns.turns) {
      lines.push(
        `| ${escapeCell(turn.displayForm)} | ${turn.addresseeCategory} | ${escapeCell(turn.markerDisplayForm)} | ${turn.markerKind} | ${turn.writtenIndex + 1} | ${turn.distanceWords} |`,
      );
    }
    lines.push("");
  }

  lines.push("## Rhetorical questions", "");
  if (analysis.questions.questions.length === 0) {
    lines.push("No question line stands in the written lines.", "");
  } else {
    lines.push(
      "| Line | Forms | Rhetorical candidate | Reasons | Followed by declarative | Text |",
      "| ---: | --- | --- | --- | --- | --- |",
    );
    for (const question of analysis.questions.questions) {
      lines.push(
        `| ${question.writtenIndex + 1} | ${question.forms.join(", ")} | ${question.rhetoricalCandidate ? "yes" : "no"} | ${question.reasons.join(", ") || "—"} | ${question.followedByDeclarative ? "yes" : "no"} | ${escapeCell(question.text)} |`,
      );
    }
    lines.push("");
    lines.push(
      "Every candidate keeps the genuine-question counter-reading: the question may be asked of a person present who is expected to answer.",
      "",
    );
  }

  lines.push("## Framing and voice", "");
  lines.push(
    `- Framing occurrences: ${analysis.framing.framingOccurrenceCount} (${analysis.framing.acknowledgedAbsenceCount} acknowledged-absence, ${analysis.framing.imaginedPresenceCount} imagined-presence, ${analysis.framing.directTurnCount} direct-turn, ${analysis.framing.letterCount} letter, ${analysis.framing.invocationCount} invocation).`,
    `- Framing beside an address inside the stated window: ${analysis.framing.framingNearAddressCount}; framing alone: ${analysis.framing.framingAloneCount}.`,
  );
  for (const voice of analysis.framing.voices) {
    lines.push(
      `- Voice "${escapeCell(voice.label)}": ${voice.occurrenceCount} signal ${plural(voice.occurrenceCount, "occurrence")} across ${voice.instanceCount} candidate ${plural(voice.instanceCount, "instance")} (${voice.kindCounts.map((row) => `${row.kind} ${row.count}`).join(", ") || "no kinds"}).`,
    );
  }
  for (const section of analysis.framing.sections) {
    lines.push(
      `- Section "${escapeCell(section.label)}": ${section.occurrenceCount} signal ${plural(section.occurrenceCount, "occurrence")} across ${section.instanceCount} candidate ${plural(section.instanceCount, "instance")} (${section.kindCounts.map((row) => `${row.kind} ${row.count}`).join(", ") || "no kinds"}).`,
    );
  }
  lines.push("");

  lines.push("## Declared instances", "");
  if (analysis.declared.readings.length === 0) {
    lines.push("No address was declared.", "");
  } else {
    lines.push(
      "| Declared | Status | Lines | Addressee | Addressee standing | Reply |",
      "| --- | --- | --- | --- | --- | --- |",
    );
    for (const reading of analysis.declared.readings) {
      lines.push(
        `| ${escapeCell(reading.name)} | ${reading.status} | ${reading.writtenIndices.map((i) => i + 1).join(", ") || "—"} | ${escapeCell(reading.addressee ?? "—")} | ${reading.addresseeStatus} | ${reading.replyStatus} |`,
      );
    }
    lines.push("");
  }

  lines.push("## System", "");
  lines.push(
    `- Kinds present: ${analysis.system.presentKindCount}; meetings inside a line: ${analysis.system.meetingCount}; isolated kinds: ${analysis.system.isolatedKinds.join(", ") || "none"}.`,
    `- Thirds (occurrences / instances / questions): ${analysis.system.thirds.map((third) => `${third.third} ${third.occurrenceCount}/${third.instanceCount}/${third.questionCount}`).join(", ")}.`,
  );
  if (analysis.system.crowdedLine) {
    lines.push(
      `- Most crowded line: ${analysis.system.crowdedLine.writtenIndex + 1} — "${escapeCell(analysis.system.crowdedLine.text)}" (${analysis.system.crowdedLine.occurrenceCount} signal occurrences, ${analysis.system.crowdedLine.turnCount} turns, ${analysis.system.crowdedLine.questionMarkCount} question marks).`,
    );
  }
  lines.push("");

  lines.push("## Named shapes", "");
  if (analysis.shapes.matches.length === 0) {
    lines.push("No named shape matches at its stated rule.", "");
  } else {
    for (const match of analysis.shapes.matches) {
      lines.push(
        `- **${match.name}** (${match.shapeId}): ${match.definition} ${match.reasons.join(" ")}`,
      );
    }
    lines.push("");
  }

  lines.push("## Assumptions", "");
  for (const assumption of analysis.assumptions) {
    lines.push(`- ${assumption}`);
  }
  lines.push("", "## Notes", "");
  for (const note of analysis.notes) lines.push(`- ${note}`);
  lines.push("");
  return lines.join("\n");
}
