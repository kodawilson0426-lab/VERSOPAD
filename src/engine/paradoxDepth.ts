// Paradox depth analyzer (wave 24, lane 2; both poles standing
// at once, and what the page does with the tension — descriptive
// readings in the engine's §4.0 spirit).
//
// Neighbouring modules already read nearby ground, and this one
// is careful not to re-read it:
//   - engine/rhetoric.ts reads antithesis (contrast pairs and
//     constructions set against each other) and oxymoron
//     (contradictory terms set adjacent). This module asks the
//     statement-level question those leave open: are both poles
//     actually asserted — of the same subject, in the same
//     breath, affirmed rather than denied — and does the piece
//     explain the tension, name it a mystery, concede it, or
//     leave it standing? A contrast pair spread over two
//     speakers and two seasons is antithesis material; "the
//     door is open and the door is closed" is the shape read
//     here.
//   - engine/metaphorDepth.ts reads one thing set in terms of
//     another. A paradox need not picture anything: "I stay
//     and I do not stay" carries no vehicle, only a statement
//     arguing with itself, and self-negation is read here as
//     a first-class shape beside the catalogued oppositions.
//   - engine/motifDepth.ts reads any element that returns.
//     Here the returning thing is a tension: which pole leads
//     first, whether the order flips, whether a pole returns
//     after its opposite has held the line, and whether the
//     framing around the same opposition changes across the
//     piece.
//   - engine/toneDepth.ts and engine/voiceDepth.ts read the
//     feeling and the speaker. Here voices and sections are
//     read only as carriers: which voice holds which pole,
//     and whether the two poles of one opposition are ever
//     given to the same voice at all.
// This module asks the paradox questions those leave open, over
// lines that may carry a voice label, a section, and a stanza
// position:
//   - opposition inventory: which catalogued contrary pairs
//     the page carries at all — existence, light and dark,
//     freedom, speech, time, motion, wholeness, truth,
//     feeling, fortune, body and spirit, place, measure,
//     making, knowing — which pairs stand with both poles
//     present, which with one pole only, how each pole is
//     worded, affirmed, or negated, and where each pair first
//     and last stands, with the writer's own pairs added and
//     any pair removable;
//   - both-poles assertion: every place both poles of a pair
//     stand in one line or in neighbouring lines, read for
//     polarity (both affirmed, one negated, both negated),
//     the connector that joins them (both … and, neither …
//     nor, not … but, either … or, a concession, a plain
//     and), a shared subject word, copular assertion ("is
//     open … is closed"), question framing, and whether the
//     lines share a stanza, a voice, and a section;
//   - self-negation and reversal: a content word affirmed
//     and negated within neighbouring lines, self-referring
//     lines that deny themselves, set paradox phrases ("less
//     is more", "silence speaks"), the pole order of each
//     pair across the piece and where it flips or returns,
//     transformation wording between poles ("the hunter
//     becomes the hunted"), and gain-through-loss wording
//     ("by losing, we find");
//   - framing and resolution: the wording around each
//     both-poles event — explanation standing in the event
//     lines or arriving within the following lines, held-both
//     wording ("both true", "at once"), mystery named
//     outright, concession, a question left open — gathered
//     as explained, held-both, mystery-named, conceded,
//     questioned, or plain, with events no explanation
//     reaches counted as left standing;
//   - declared paradoxes: oppositions the writer declares,
//     with the subject they belong to, read against the page
//     — where each pole actually stands, whether the poles
//     ever meet, whether the stated subject stands near the
//     meeting, which declared paradoxes are absent at their
//     stated wording, and which catalogued candidates nobody
//     declared;
//   - system, development, and named shapes: which pairs
//     meet inside a line and which never meet, linked groups
//     and isolated pairs, the domains that meet, thirds and
//     halves, stanza coverage, the most crowded line, and
//     exact operational matches for paradox architectures —
//     a single both-poles line, a returning paradox, a frame
//     paradox, a late-arriving paradox, crowded oppositions,
//     a reversal, a self-negating word, a neither-nor, a
//     both-and, an explained paradox, a paradox left
//     standing, a declared paradox absent, a candidate
//     nobody declared — every match listed, none declared
//     the piece's meaning.
//
// Descriptive, not a grade: there is deliberately no score,
// rank, severity, or error field anywhere in this module. A
// piece that states one paradox and explains it, a piece that
// holds both poles on every line and explains nothing, a
// piece built on neither-nor refusal, and a piece with no
// contrary pair the catalog knows are each described as what
// they are; all of those shapes have long traditions behind
// them, from riddle and koan to plain statement. Counts say
// where the poles stand and what stands near them; they say
// nothing about whether the tension is earned, which is the
// writer's and the reader's knowledge.
//
// Honesty rules, same as the rest of the engine: a paradox
// lives in a reading, not in spelling, so every event here is
// a candidate whose reasons name the observable shape behind
// it — both pole wordings present, their polarity, their
// connector, their shared subject word. Two poles can belong
// to different subjects, different times, or different
// speakers, and each catalog entry carries that counter-
// reading beside its tension. Negation is read from wording
// near the pole, not from a parse: "not dead" reads as the
// death pole negated, and a double negative the wording does
// not show is the writer's to settle. The catalog is an
// authored starting vocabulary of contrary pairs, not a
// census of oppositions: a family's or a trade's own contrary
// stays invisible until the writer adds it. Form matching
// gathers inflections by shared candidate bases, so "losing"
// reads with "lose"; the exact forms stand beside every pair
// so the gathering can be re-read. Unlabelled lines are never
// assigned a guessed voice or section, and tables follow
// occurrence count then first appearance, or first appearance
// alone, never worth.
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

export const PARADOX_DEPTH_VERSION = "paradox-depth-1";

/** Written lines read in one piece; more are counted and named. */
export const MAX_PARADOX_LINES = 20_000;
/** Word tokens read in one piece; more are counted and named. */
export const MAX_PARADOX_WORDS = 200_000;
/** Present pairs listed; the present count stays exact. */
export const MAX_PARADOX_PAIRS_LISTED = 24;
/** Events listed per reading; the event count stays exact. */
export const MAX_PARADOX_EVENTS_LISTED = 24;
/** Occurrences listed per pair; the occurrence count stays exact. */
export const MAX_PARADOX_OCCURRENCES_LISTED = 24;
/** Exact forms listed per pole; the form count stays exact. */
export const MAX_PARADOX_FORMS_LISTED = 12;
/** Co-occurring pair rows listed; the row count stays exact. */
export const MAX_PARADOX_MEETINGS_LISTED = 24;
/**
 * Present pairs considered for the system reading, in listing
 * order. Past the cap, meetings and groups describe the pairs
 * considered and the reading says so.
 */
export const MAX_PARADOX_NETWORK_PAIRS = 64;
/** Voice/section rows listed; the row count stays exact. */
export const MAX_PARADOX_GROUPS_LISTED = 128;
/** Writer-added pairs read; more are counted and named. */
export const MAX_ADDITIONAL_PARADOX_PAIRS = 64;
/** Declared paradoxes read; more are counted and named. */
export const MAX_DECLARED_PARADOXES = 64;
/** Forms read per pole of a declared or writer-added pair. */
export const MAX_PARADOX_FORMS_PER_POLE = 24;
/**
 * Default neighbouring written lines across which split poles
 * still read as one both-poles event.
 */
export const DEFAULT_PARADOX_LINE_WINDOW = 1;
/**
 * Default written lines after an event in which explanation
 * wording still reads as answering that event.
 */
export const DEFAULT_PARADOX_RESOLUTION_WINDOW = 2;

/* ------------------------------------------------------------------ */
/* Feature catalog                                                     */
/* ------------------------------------------------------------------ */

export type ParadoxDepthFeatureId =
  | "opposition-inventory"
  | "both-poles-assertion"
  | "self-negation-and-reversal"
  | "framing-and-resolution"
  | "declared-paradoxes"
  | "system-and-shapes";

export interface ParadoxDepthFeature {
  id: ParadoxDepthFeatureId;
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
  version: PARADOX_DEPTH_VERSION,
  note: "Original authored descriptions of standard paradox shapes; no verse, examples, or wording copied from any poem or text.",
};

function feature(
  partial: Omit<ParadoxDepthFeature, "provenance">,
): ParadoxDepthFeature {
  return { ...partial, provenance: FEATURE_PROVENANCE };
}

export const PARADOX_DEPTH_FEATURES: readonly ParadoxDepthFeature[] = [
  feature({
    id: "opposition-inventory",
    name: "Opposition inventory",
    tradition:
      "rhetorical and philosophical practice across many eras; contrary pairs as the raw material of paradox, riddle, and dialectic",
    definition:
      "The contrary pairs a piece carries — life and death, open and closed, silence and sound — and how each pair is distributed: both poles present or one pole only, the wordings each pole arrives in, how often a pole is affirmed or negated, and where the pair first and last stands.",
    detection:
      "Words are matched against an authored catalog of contrary pairs, each pole carrying its own wordings, with ordinary English inflections folded back to the listed form (\"losing\" to lose, \"chains\" to chain). A pole standing near negation wording (\"not dead\", \"neither free\") reads as negated; a pole standing near a copula (\"is open\") reads as copularly asserted. Every match counts, literal or figurative, because the tension is built from the words on the page either way.",
    limits:
      "The catalog is a starting vocabulary, not a census of oppositions: a contrary built from words it does not list — a trade's, a family's, a game's — stays invisible until the writer adds the pair. A listed word also carries its pole in a plain use (\"the shop is closed\"), so the inventory describes the contrary vocabulary present, not a verdict on any single line.",
    example: "the door is open and the door is closed",
  }),
  feature({
    id: "both-poles-assertion",
    name: "Both-poles assertion",
    tradition:
      "the paradox proper in lyric, song, sermon, and koan practice: both sides of a contrary asserted of one subject at one time",
    definition:
      "The places where both poles of one pair stand together — in a single line, or split across neighbouring lines — read for whether both are affirmed, one is negated, or both are refused, what connector joins them, and whether a shared subject word ties them to the same thing.",
    detection:
      "A same-line event needs both poles in one written line. A neighbouring-lines event needs the poles split across written lines within the stated window, with neither line carrying both poles alone, so one meeting is never counted twice. Polarity follows the negation wording near each pole; the connector is read from the event lines (both … and, neither … nor, not … but, either … or, concession wording, a plain and); a shared subject candidate is a content word repeated in the line, or standing in both neighbouring lines.",
    limits:
      "Standing together is observable; belonging to one subject at one time is the writer's reading. The poles may describe two doors, two years, or two speakers, and the shared-subject and voice readings are offered as evidence beside the event, not as a settlement. A paradox carried by a whole scene with no catalogued pole wordings is not seen here.",
    example: "neither free nor captive, I stay",
  }),
  feature({
    id: "self-negation-and-reversal",
    name: "Self-negation and reversal",
    tradition:
      "the liar-shape and the turning figure: statements that deny themselves, and oppositions whose order flips as a piece proceeds",
    definition:
      "A word affirmed and negated in neighbouring lines (\"I stay and I do not stay\"), a line that refers to itself only to deny itself, set phrases whose wording argues with itself (\"less is more\"), and the movement of each pair's poles across the piece — which pole leads, where the order flips, where a pole returns after its opposite, and where transformation or gain-through-loss wording carries one pole into the other.",
    detection:
      "Negated content words are gathered by form family and read against affirmed standings of the same word within the stated line window. Self-reference is read from stated phrases (\"this line\", \"these words\") standing in a line with negation or falsehood wording. Pole order is the compressed sequence of poles across a pair's occurrences; transformation and through wording (\"becomes\", \"by losing\") are read between the poles of an event.",
    limits:
      "A word affirmed in one line and negated in the next may mark a change of mind, a correction, or two speakers rather than a held contradiction; the lines and voices stand beside each reading. Form-family gathering can join words a writer keeps apart, and the exact forms are listed so the joining can be re-read.",
    example: "by losing the road, we find it",
  }),
  feature({
    id: "framing-and-resolution",
    name: "Framing and resolution",
    tradition:
      "riddle, sermon, and lyric practice: a paradox may be explained, named a mystery, conceded, questioned, or left standing without comment",
    definition:
      "The wording around each both-poles event, and what that wording does with the tension: explanation arriving in the event lines or just after, held-both wording that insists both sides stand, mystery named outright, a concession that grants the tension and moves on, or a question that leaves the poles facing each other.",
    detection:
      "Authored marker lists are read in the event lines, and explanation wording is also read in the stated number of written lines after the event. Each event gathers as explained, held-both, mystery-named, conceded, questioned, or plain, in that order of precedence, with every marker found named beside it. An event no explanation wording reaches, in its lines or the following window, counts as left standing.",
    limits:
      "Explanation wording near an event may explain something else entirely, and a paradox can be resolved by an image, a scene change, or a silence no marker list sees. The framing names the wording present; whether the tension is settled for a reader is not something wording counts can say.",
    example: "both light and dark at once, because the lamp remembers",
  }),
  feature({
    id: "declared-paradoxes",
    name: "Declared paradoxes",
    tradition:
      "the writer's stated design read against the draft, as declared readings elsewhere in the engine keep intention and page visibly separate",
    definition:
      "Oppositions the writer declares — the two poles as they word them, and the subject the tension belongs to — read against the page: where each pole stands, whether the poles ever meet, whether the subject stands near the meeting, and which catalogued candidates nobody declared.",
    detection:
      "Declared pole wordings are matched by form family across the written lines, and meetings follow the same same-line and neighbouring-lines rules as catalogued events. A declared paradox reads as both-poles-present, one-pole-only, or absent at its stated wording. A catalogued pair counts as undeclared when none of its pole wordings meet the declared wordings.",
    limits:
      "A declaration is read at the wording stated: a paradox the writer carries in other words, or in scene and structure alone, reads as absent here, and that absence describes the wording, not the intention. Declared and catalogued readings are kept separate so neither overwrites the other.",
    example: "declared: the house is shelter and the house is a cage",
  }),
  feature({
    id: "system-and-shapes",
    name: "System and shapes",
    tradition:
      "structural reading of a piece as a field of tensions: which oppositions meet, which stand alone, and the named architectures a paradox can take across a whole draft",
    definition:
      "How the pairs present relate to each other — meetings inside a line, linked groups, isolated pairs, domains meeting — how events distribute across thirds, halves, stanzas, voices, and sections, and exact matches for named paradox shapes, from a single both-poles line to a frame paradox that opens and closes a piece.",
    detection:
      "Two pairs meet when their occurrences share a written line; groups are the connected sets of meeting pairs. Thirds and halves follow written-line position. Each named shape states its operational rule in its definition, and every match lists the pairs and lines that satisfy it.",
    limits:
      "Sharing a line is not the same as interacting: two oppositions can stand in one line without touching. Shape matches are exact readings of stated rules, offered as architectures to recognise or refuse; a piece can match several shapes, or none, without either saying how it should be built.",
    example: "open and closed in the first line, closed and open in the last",
  }),
];

export const PARADOX_DEPTH_FEATURE_IDS: readonly ParadoxDepthFeatureId[] =
  PARADOX_DEPTH_FEATURES.map((f) => f.id);

export function getParadoxDepthFeature(
  id: string,
): ParadoxDepthFeature | null {
  return PARADOX_DEPTH_FEATURES.find((f) => f.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Opposition catalog                                                  */
/* ------------------------------------------------------------------ */

export type ParadoxDomainId =
  | "existence"
  | "light-and-dark"
  | "presence"
  | "freedom"
  | "speech"
  | "time"
  | "motion"
  | "wholeness"
  | "truth"
  | "feeling"
  | "fortune"
  | "body-and-spirit"
  | "place"
  | "measure"
  | "making"
  | "knowing"
  | "writer-added";

export interface ParadoxDomain {
  id: ParadoxDomainId;
  name: string;
  description: string;
  /** The plain reading that stands against a paradox reading here. */
  counterReading: string;
  provenance: Provenance;
}

export const PARADOX_CATALOG_PROVENANCE: Provenance = {
  ...ORIGINAL_PROVENANCE,
  version: PARADOX_DEPTH_VERSION,
  note: "Original authored starting vocabulary of contrary pairs and their pole wordings; a writer-extensible list, not a dictionary of oppositions.",
};

function domain(
  id: ParadoxDomainId,
  name: string,
  description: string,
  counterReading: string,
): ParadoxDomain {
  return {
    id,
    name,
    description,
    counterReading,
    provenance: PARADOX_CATALOG_PROVENANCE,
  };
}

export const PARADOX_DOMAINS: readonly ParadoxDomain[] = [
  domain("existence", "Existence", "Life and death, beginnings and endings, all and nothing.", "The poles may mark a before and an after — a life remembered, a death reported — rather than one subject held in both states at once."),
  domain("light-and-dark", "Light and dark", "Light, dark, fire, ice, and the charged weather of the sky.", "The poles may belong to different hours, rooms, or seasons of the scene, each literal in its own place."),
  domain("presence", "Presence", "Here and gone, home and exile, the found and the lost.", "The poles may track a departure and a return across time, or two different people, one present and one absent."),
  domain("freedom", "Freedom", "Free and captive, master and servant, rich and poor, strong and weak.", "The poles may describe two different stations or people set side by side for contrast, not one figure in both conditions."),
  domain("speech", "Speech", "Silence and sound, the spoken and the unspoken, question and answer.", "The poles may alternate as ordinary turn-taking — a silence, then a sound — with no claim that both hold at once."),
  domain("time", "Time", "Past and future, yesterday and tomorrow, waking and dreaming.", "The poles may simply locate events at different points on a timeline the piece is walking."),
  domain("motion", "Motion", "Rising and falling, coming and going, staying and leaving.", "The poles may be two legs of one journey, sequential rather than simultaneous."),
  domain("wholeness", "Wholeness", "Whole and broken, open and closed, full and empty.", "The poles may belong to different objects in the scene, or to one object at different moments of repair or use."),
  domain("truth", "Truth", "Truth and lie, the known and the unknown, the seen and the unseen.", "The poles may separate what one speaker knows from what another believes, with the piece siding with one of them."),
  domain("feeling", "Feeling", "Love and hate, joy and sorrow, hope and despair, courage and fear.", "The poles may be successive weather in a heart, or feelings aimed at different objects, rather than one feeling arguing with itself."),
  domain("fortune", "Fortune", "Winning and losing, giving and taking, peace and war, friend and enemy.", "The poles may belong to opposing sides of a contest the piece reports, each pole owned by a different party."),
  domain("body-and-spirit", "Body and spirit", "Body and soul, mind and heart, the sacred and the cursed.", "The poles may name two parts of a person in ordinary cooperation, listed together without tension."),
  domain("place", "Place", "Inside and outside, above and below, the compass points.", "The poles may be plain geography — two ends of a road, two sides of a wall — with nothing claimed of one place twice."),
  domain("measure", "Measure", "More and less, many and few, high and low, deep and shallow.", "The poles may compare two different quantities, each measured on its own scale."),
  domain("making", "Making", "Building and destroying, healing and wounding, the hunter and the hunted.", "The poles may be two trades or two moments of work, one undoing what an earlier hour made."),
  domain("knowing", "Knowing", "Remembering and forgetting, order and chaos.", "The poles may divide knowledge between people, or between a younger and an older self."),
  domain("writer-added", "Writer-added", "Contrary pairs the writer states for this reading.", "The poles stand at the writer's stated wording; what plain reading stands against a paradox reading is the writer's to name."),
];

export const PARADOX_DOMAIN_IDS: readonly ParadoxDomainId[] =
  PARADOX_DOMAINS.map((d) => d.id);

export function getParadoxDomain(id: string): ParadoxDomain | null {
  return PARADOX_DOMAINS.find((d) => d.id === id) ?? null;
}

export type ParadoxPoleId = "a" | "b";

export const PARADOX_POLE_IDS: readonly ParadoxPoleId[] = ["a", "b"];

export type ParadoxPairOrigin = "catalog" | "writer-added";

export interface ParadoxPair {
  id: string;
  /** Display name, e.g. "life / death". */
  name: string;
  domain: ParadoxDomainId;
  origin: ParadoxPairOrigin;
  /** Wordings that carry pole A; inflections gather by form family. */
  poleAForms: readonly string[];
  /** Wordings that carry pole B; inflections gather by form family. */
  poleBForms: readonly string[];
  /** The tension this pair can carry, in plain language. */
  tension: string;
  /** The plain reading that stands against a paradox reading. */
  counterReading: string;
  provenance: Provenance;
}

type PairRow = readonly [
  id: string,
  domain: ParadoxDomainId,
  poleA: readonly string[],
  poleB: readonly string[],
  tension: string,
];

const PAIR_ROWS: readonly PairRow[] = [
  ["life-death", "existence", ["life", "alive", "living", "live"], ["death", "dead", "die"], "One subject claimed by both life and death — the oldest paradox shape there is."],
  ["beginning-end", "existence", ["beginning", "begin", "began", "start"], ["end", "ending", "finish", "finished"], "A start that is already an ending, or an ending that opens something."],
  ["first-last", "existence", ["first"], ["last", "final"], "Rank reversed: the first standing last, the last standing first."],
  ["always-never", "existence", ["always", "forever", "eternal"], ["never"], "Two absolutes of time asserted over the same act."],
  ["everything-nothing", "existence", ["everything", "all things"], ["nothing"], "Totality and void claimed of the same hands, room, or life."],
  ["everyone-no-one", "existence", ["everyone", "everybody"], ["no one", "nobody"], "A crowd that is also an absence; everyone present and no one there."],
  ["light-dark", "light-and-dark", ["light", "bright", "brightness"], ["dark", "darkness", "shadow"], "Illumination and obscurity in the same place or the same knowledge."],
  ["day-night", "light-and-dark", ["day", "daylight", "morning"], ["night", "midnight"], "Two hours held in one moment, or one hour wearing both names."],
  ["fire-water", "light-and-dark", ["fire", "flame", "burn"], ["water", "river", "sea"], "The element that consumes set against the element that quenches."],
  ["fire-ice", "light-and-dark", ["fire", "flame", "burn"], ["ice", "frozen", "freeze"], "Heat and cold as one condition of a heart or a room."],
  ["hot-cold", "light-and-dark", ["hot", "heat", "warm"], ["cold", "cool", "chill"], "One body or one welcome at both temperatures."],
  ["summer-winter", "light-and-dark", ["summer"], ["winter"], "Two seasons claimed of one stretch of a life."],
  ["black-white", "light-and-dark", ["black"], ["white"], "The starkest colour contrary, often carrying a moral one with it."],
  ["heaven-hell", "light-and-dark", ["heaven", "paradise"], ["hell"], "Bliss and torment assigned to the same place or the same love."],
  ["angel-demon", "light-and-dark", ["angel"], ["demon", "devil"], "One figure read as messenger and as tempter in the same breath."],
  ["saint-sinner", "light-and-dark", ["saint", "holy"], ["sinner", "sin"], "Purity and fault claimed of one person without resolving either."],
  ["here-gone", "presence", ["here", "present"], ["gone", "absent", "missing"], "Presence and absence of the same person in the same room."],
  ["home-exile", "presence", ["home", "homeland"], ["exile", "homeless", "banished"], "Belonging and banishment held by one address or one name."],
  ["lost-found", "presence", ["lost"], ["found", "find"], "The lost thing found, or found only by being lost."],
  ["free-captive", "freedom", ["free", "freedom", "liberty"], ["captive", "captivity", "prison", "chain", "cage"], "Liberty and bondage claimed of one life at one time."],
  ["master-servant", "freedom", ["master", "king", "queen"], ["servant", "slave"], "Command and obedience reversed or held by one figure."],
  ["rich-poor", "freedom", ["rich", "wealth", "gold"], ["poor", "poverty", "beggar"], "Wealth and want in the same hands."],
  ["strong-weak", "freedom", ["strong", "strength"], ["weak", "weakness", "frail"], "Power located in the frail place, or strength that cannot lift."],
  ["silence-sound", "speech", ["silence", "silent", "quiet"], ["sound", "noise", "shout", "song"], "A silence that speaks, or a sound that says nothing."],
  ["spoken-unspoken", "speech", ["spoken", "said"], ["unspoken", "unsaid"], "The said and the unsaid carrying the same message."],
  ["question-answer", "speech", ["question", "ask"], ["answer"], "An answer that is another question, or a question that answers itself."],
  ["past-future", "time", ["past", "yesterday"], ["future", "tomorrow"], "What was and what will be meeting in one present act."],
  ["awake-asleep", "time", ["awake", "wake", "waking"], ["asleep", "sleep", "sleeping"], "Waking inside sleep, or sleeping through the waking hours."],
  ["dream-reality", "time", ["dream"], ["reality", "real"], "The dreamed and the real exchanging places."],
  ["young-old", "time", ["young", "youth"], ["old", "elder"], "One face at both ends of a life."],
  ["new-old", "time", ["new"], ["old"], "The new thing already worn out, the old thing arriving fresh."],
  ["rise-fall", "motion", ["rise", "rising", "climb"], ["fall", "falling", "descend"], "Ascent and descent as one movement."],
  ["come-go", "motion", ["come", "coming", "arrive"], ["go", "going", "depart"], "Arrival and departure in the same step."],
  ["stay-leave", "motion", ["stay", "remain"], ["leave", "left"], "Staying by leaving, or leaving without moving."],
  ["near-far", "motion", ["near", "nearby"], ["far", "distant", "distance"], "Distance and closeness measured to the same person."],
  ["fast-slow", "motion", ["fast", "swift", "quick"], ["slow", "slowness"], "Speed and slowness claimed of one journey."],
  ["whole-broken", "wholeness", ["whole", "complete", "unbroken"], ["broken", "shattered", "cracked"], "Wholeness located in the break, or a whole thing that does not hold."],
  ["open-closed", "wholeness", ["open"], ["closed", "shut"], "One door, heart, or mouth both open and closed."],
  ["full-empty", "wholeness", ["full", "filled"], ["empty", "emptiness", "hollow"], "A fullness that is empty, an emptiness that feeds."],
  ["truth-lie", "truth", ["truth", "true"], ["lie", "false"], "A statement standing as both true and false."],
  ["known-unknown", "truth", ["known", "know"], ["unknown", "unknowable"], "Knowing that rests on not knowing."],
  ["seen-unseen", "truth", ["seen", "visible"], ["unseen", "invisible", "hidden"], "The unseen thing doing the seeing, or the seen thing hiding."],
  ["love-hate", "feeling", ["love"], ["hate", "hatred"], "One bond carrying both attachments at full strength."],
  ["joy-sorrow", "feeling", ["joy", "glad", "happy", "happiness"], ["sorrow", "grief", "sad", "sadness"], "Gladness and grief in the same hour, neither cancelling."],
  ["hope-despair", "feeling", ["hope"], ["despair", "hopeless"], "Hope practised inside despair, or despair wearing hope's clothes."],
  ["courage-fear", "feeling", ["courage", "brave", "bravery"], ["fear", "afraid", "terror"], "Bravery defined by the fear it stands inside."],
  ["laugh-cry", "feeling", ["laugh", "laughter"], ["cry", "tears", "weep"], "Laughter and tears arriving as one expression."],
  ["sweet-bitter", "feeling", ["sweet", "sweetness"], ["bitter", "bitterness"], "One taste, memory, or parting at both flavours."],
  ["calm-storm", "feeling", ["calm", "peaceful"], ["storm", "tempest"], "Stillness at the centre of weather, or weather inside stillness."],
  ["win-lose", "fortune", ["win", "won", "victory"], ["lose", "loss", "defeat"], "Winning by losing, or a victory that costs the prize."],
  ["give-take", "fortune", ["give", "given", "gift"], ["take", "taken", "steal"], "The gift that takes, the taking that gives."],
  ["peace-war", "fortune", ["peace"], ["war", "battle"], "Peace kept by war, or a war inside the peace."],
  ["friend-enemy", "fortune", ["friend", "friendship"], ["enemy"], "One person holding both places in a life."],
  ["body-soul", "body-and-spirit", ["body", "flesh"], ["soul", "spirit"], "The body's claim and the spirit's claim on the same act."],
  ["mind-heart", "body-and-spirit", ["mind", "reason"], ["heart", "feeling"], "Reason and feeling issuing opposite orders."],
  ["sacred-cursed", "body-and-spirit", ["sacred", "blessed", "blessing"], ["cursed", "curse", "profane"], "One place or gift read as blessing and as curse."],
  ["inside-outside", "place", ["inside", "within", "inner"], ["outside", "outer", "beyond"], "The inside turned out, or the outside already within."],
  ["above-below", "place", ["above", "overhead"], ["below", "beneath", "underneath"], "Height and depth claimed of one station."],
  ["north-south", "place", ["north", "northern"], ["south", "southern"], "Two directions held by one road or one allegiance."],
  ["east-west", "place", ["east", "eastern"], ["west", "western"], "The ends of the map meeting in one place."],
  ["more-less", "measure", ["more"], ["less"], "Increase by decrease — the less-is-more shape."],
  ["many-few", "measure", ["many", "multitude"], ["few"], "A multitude that is few, a few that outweigh the many."],
  ["high-low", "measure", ["high", "height"], ["low"], "Elevation and lowness in one rank or one voice."],
  ["deep-shallow", "measure", ["deep", "depth"], ["shallow"], "Depth found in the shallow place."],
  ["wide-narrow", "measure", ["wide", "broad"], ["narrow"], "Breadth and narrowness of one road, gate, or mind."],
  ["long-short", "measure", ["long"], ["short", "brief"], "One span of time at both lengths."],
  ["hard-soft", "measure", ["hard", "hardness"], ["soft", "softness", "gentle"], "One touch or one answer both hard and soft."],
  ["wet-dry", "measure", ["wet", "soaked"], ["dry", "thirst"], "Thirst beside water, wetness in the dry place."],
  ["build-destroy", "making", ["build", "built", "builder"], ["destroy", "destruction", "ruin"], "Making and unmaking as one act or one pair of hands."],
  ["heal-wound", "making", ["heal", "healing", "mend"], ["wound", "hurt", "scar"], "The wound that heals, the healing that wounds."],
  ["hunter-hunted", "making", ["hunter", "hunt"], ["hunted", "prey"], "The pursuer becoming the pursued."],
  ["remember-forget", "knowing", ["remember", "memory"], ["forget", "forgotten", "forgot"], "Remembering by forgetting, or a memory that erases."],
  ["order-chaos", "knowing", ["order", "ordered"], ["chaos", "disorder"], "Pattern found inside disorder, disorder inside the pattern."],
];

function pairName(poleA: readonly string[], poleB: readonly string[]): string {
  return `${poleA[0] ?? "pole a"} / ${poleB[0] ?? "pole b"}`;
}

export const PARADOX_PAIRS: readonly ParadoxPair[] = PAIR_ROWS.map(
  ([id, domainId, poleAForms, poleBForms, tension]) => ({
    id,
    name: pairName(poleAForms, poleBForms),
    domain: domainId,
    origin: "catalog" as const,
    poleAForms,
    poleBForms,
    tension,
    counterReading:
      getParadoxDomain(domainId)?.counterReading ??
      "The poles may belong to different subjects, times, or speakers.",
    provenance: PARADOX_CATALOG_PROVENANCE,
  }),
);

export const PARADOX_PAIR_IDS: readonly string[] = PARADOX_PAIRS.map(
  (pair) => pair.id,
);

export function getParadoxPair(id: string): ParadoxPair | null {
  return PARADOX_PAIRS.find((pair) => pair.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Marker lists                                                        */
/* ------------------------------------------------------------------ */

/** Wording that names the tension a mystery outright. */
export const PARADOX_MYSTERY_MARKERS: readonly string[] = [
  "somehow", "mystery", "riddle", "impossible", "paradox",
  "cannot explain", "can't explain", "no explaining",
  "beyond reason", "who can say", "unexplainable",
];

/** Wording that insists both poles stand together. */
export const PARADOX_HELD_BOTH_MARKERS: readonly string[] = [
  "both true", "at once", "at the same time", "all at once",
  "both at once", "in the same breath", "both stand",
  "together at once",
];

/** Wording that offers a reason or a restatement. */
export const PARADOX_EXPLANATION_MARKERS: readonly string[] = [
  "because", "therefore", "that is why", "that's why",
  "in other words", "which means", "it means", "so that",
  "for this reason", "the reason is", "that is to say",
];

/** Wording that grants the tension and moves on. */
export const PARADOX_CONCESSION_MARKERS: readonly string[] = [
  "yet", "still", "nevertheless", "nonetheless", "even so",
  "all the same", "however", "although", "though",
  "in spite of", "despite", "and yet",
];

/** Wording that carries one pole into the other. */
export const PARADOX_TRANSFORMATION_MARKERS: readonly string[] = [
  "becomes", "became", "become", "turns into", "turned into",
  "turn into", "grows into", "grew into", "made into",
  "changes into", "changed into",
];

/** Set phrases whose wording argues with itself. */
export const PARADOX_SET_PHRASES: readonly string[] = [
  "less is more", "more is less", "silence speaks",
  "the end is the beginning", "the beginning of the end",
  "the end of the beginning", "to lose is to win",
  "alone in the crowd", "empty fullness",
];

/** Phrases in which a line refers to itself. */
export const PARADOX_SELF_REFERENCE_PHRASES: readonly string[] = [
  "this sentence", "this line", "this song", "this poem",
  "this story", "these words", "this verse", "this page",
];

/** Falsehood wording read beside a self-reference. */
export const PARADOX_FALSEHOOD_MARKERS: readonly string[] = [
  "false", "untrue", "a lie", "lying", "not true", "never true",
];

export type ParadoxConnectorKind =
  | "both-and"
  | "neither-nor"
  | "not-but"
  | "either-or"
  | "concession"
  | "and"
  | "or"
  | "none";

export const PARADOX_CONNECTOR_KINDS: readonly ParadoxConnectorKind[] = [
  "both-and", "neither-nor", "not-but", "either-or",
  "concession", "and", "or", "none",
];

export type ParadoxPolarity =
  | "both-affirmed"
  | "one-negated"
  | "both-negated";

export const PARADOX_POLARITIES: readonly ParadoxPolarity[] = [
  "both-affirmed", "one-negated", "both-negated",
];

export type ParadoxFramingKind =
  | "explained"
  | "held-both"
  | "mystery-named"
  | "conceded"
  | "questioned"
  | "plain";

export const PARADOX_FRAMING_KINDS: readonly ParadoxFramingKind[] = [
  "explained", "held-both", "mystery-named", "conceded",
  "questioned", "plain",
];

/* ------------------------------------------------------------------ */
/* Word helpers                                                        */
/* ------------------------------------------------------------------ */

/** Lowercase a word, straighten apostrophes, strip a possessive. */
export function normalizeParadoxWord(word: string): string {
  return normalizeMotifWord(word);
}

/** Normalized words of a text: case and punctuation set aside. */
export function normalizeParadoxWords(text: string): string[] {
  return normalizeMotifWords(text);
}

/**
 * Candidate base forms for a word, most literal first. Pole
 * forms match a token when their candidate bases meet, so
 * "losing" gathers with "lose" and "chains" with "chain".
 */
export function paradoxWordBases(word: string): string[] {
  return motifWordBases(word);
}

/** A name as a pair id: normalized words joined with hyphens. */
export function paradoxIdForName(name: string): string {
  return normalizeParadoxWords(name).join("-");
}

/**
 * The catalog pair and pole a single word belongs to by form
 * family, or null. Catalog order decides where a word could
 * belong to two pairs; phrase forms are not read here.
 */
export function catalogParadoxForWord(
  word: string,
): { pair: ParadoxPair; pole: ParadoxPoleId } | null {
  const bases = new Set(
    paradoxWordBases(word).filter((base) => base.length >= 3),
  );
  if (bases.size === 0 && word.trim().length > 2) return null;
  if (bases.size === 0) bases.add(normalizeParadoxWord(word));
  for (const pair of PARADOX_PAIRS) {
    const poles: readonly (readonly [ParadoxPoleId, readonly string[]])[] = [
      ["a", pair.poleAForms],
      ["b", pair.poleBForms],
    ];
    for (const [pole, forms] of poles) {
      for (const form of forms) {
        const words = normalizeParadoxWords(form);
        if (words.length !== 1) continue;
        if ([...formBaseSet(words[0])].some((base) => bases.has(base))) {
          return { pair, pole };
        }
      }
    }
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

export interface ParadoxDepthLineInput {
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

export interface AdditionalParadoxPairInput {
  /** The writer's name for the pair, e.g. "shelter / cage". */
  name: string;
  /** Wordings that carry the first pole. */
  poleAForms: readonly string[];
  /** Wordings that carry the second pole. */
  poleBForms: readonly string[];
  /** Domain for the reading; defaults to writer-added. */
  domain?: ParadoxDomainId;
  /** The tension, in the writer's words. */
  tension?: string;
  /** The plain reading, in the writer's words. */
  counterReading?: string;
}

export interface DeclaredParadoxInput {
  /** The writer's name for the paradox, as stated. */
  name: string;
  /** Wordings of the first pole as the writer states them. */
  poleAForms: readonly string[];
  /** Wordings of the second pole as the writer states them. */
  poleBForms: readonly string[];
  /**
   * The subject the tension belongs to, in the writer's words,
   * e.g. "the house". Read against the page: whether this
   * wording stands in the lines where the poles meet.
   */
  subject?: string;
}

export interface ParadoxDepthInput {
  lines: readonly (string | ParadoxDepthLineInput)[];
  /**
   * Neighbouring written lines across which split poles still
   * read as one both-poles event. Default 1; 0 reads same-line
   * events only.
   */
  lineWindow?: number;
  /**
   * Written lines after an event in which explanation wording
   * still reads as answering that event. Default 2.
   */
  resolutionWindow?: number;
  /** Writer-added contrary pairs joining the catalog. */
  additionalPairs?: readonly AdditionalParadoxPairInput[];
  /**
   * Catalog or writer-added pairs left out of this reading,
   * named by id, name, or pole wording — for a word the writer
   * uses in a sense the catalog does not mean.
   */
  excludedPairs?: readonly string[];
  /** Paradoxes the writer declares, read against the page. */
  declaredParadoxes?: readonly DeclaredParadoxInput[];
}

/** Lines as an input object, a bare line list, or one text block. */
export type ParadoxDepthTextInput =
  | string
  | readonly string[]
  | ParadoxDepthInput;

/* ------------------------------------------------------------------ */
/* Occurrences and events                                              */
/* ------------------------------------------------------------------ */

export interface ParadoxOccurrence {
  pairId: string;
  pole: ParadoxPoleId;
  /** Position among this pair's occurrences, from 0. */
  occurrenceIndex: number;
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
  /** Negation wording stands near this pole. */
  negated: boolean;
  /** A copula or seeming verb stands just before this pole. */
  copular: boolean;
}

export type ParadoxEventKind = "same-line" | "neighbouring-lines";

export const PARADOX_EVENT_KINDS: readonly ParadoxEventKind[] = [
  "same-line", "neighbouring-lines",
];

export type ParadoxPoleOrder = "a-then-b" | "b-then-a" | "interleaved";

export interface ParadoxEvent {
  pairId: string;
  kind: ParadoxEventKind;
  writtenIndices: readonly number[];
  lineIndices: readonly number[];
  lineTexts: readonly string[];
  poleOrder: ParadoxPoleOrder;
  polarity: ParadoxPolarity;
  /** Poles every standing of which is negated in this event. */
  negatedPoles: readonly ParadoxPoleId[];
  connectorKind: ParadoxConnectorKind;
  /** Connector wording found in the event lines, in stated order. */
  connectors: readonly string[];
  /**
   * Content words repeated in the line, or standing in both
   * neighbouring lines: candidates for a shared subject.
   */
  sharedContentWords: readonly string[];
  sharedSubjectCandidate: boolean;
  /** Poles asserted with a copula or seeming verb in this event. */
  copularPoles: readonly ParadoxPoleId[];
  question: boolean;
  /** Transformation wording standing between the poles. */
  transformationMarkers: readonly string[];
  /** "by" / "through" standing between the poles. */
  throughMarkers: readonly string[];
  framingKind: ParadoxFramingKind;
  mysteryMarkers: readonly string[];
  heldBothMarkers: readonly string[];
  explanationMarkers: readonly string[];
  concessionMarkers: readonly string[];
  /** Explanation wording in the following window of lines. */
  explanationAfterMarkers: readonly string[];
  /** Explanation wording in the preceding window of lines. */
  explanationBeforeMarkers: readonly string[];
  /** No explanation wording in the event or the following window. */
  leftStanding: boolean;
  voices: readonly string[];
  sections: readonly string[];
  stanzaIndices: readonly number[];
  sameStanza: boolean;
  /** Null when any event line carries no voice label. */
  sameVoice: boolean | null;
  /** Null when any event line carries no section label. */
  sameSection: boolean | null;
}

/* ------------------------------------------------------------------ */
/* Parsing                                                             */
/* ------------------------------------------------------------------ */

function round4(n: number): number {
  return Math.round(n * 10_000) / 10_000;
}

function plural(n: number, word: string): string {
  return n === 1 ? word : `${word}s`;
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
  resolutionWindow: number;
}

interface ParadoxToken {
  text: string;
  normalized: string;
  bases: readonly string[];
  writtenIndex: number;
  tokenIndex: number;
  stanzaIndex: number;
  voice: string | null;
  section: string | null;
  charStart: number;
  charEnd: number;
}

interface ParadoxWrittenLine {
  writtenIndex: number;
  lineIndex: number;
  text: string;
  stanzaIndex: number;
  positionInStanza: number;
  stanzaLineCount: number;
  voice: string | null;
  section: string | null;
  question: boolean;
  tokens: readonly ParadoxToken[];
}

interface DeclaredParadox {
  name: string;
  poleAForms: readonly (readonly string[])[];
  poleAFormTexts: readonly string[];
  poleBForms: readonly (readonly string[])[];
  poleBFormTexts: readonly string[];
  subject: string | null;
  subjectWords: readonly string[];
  omittedFormCount: number;
}

interface ParsedInput {
  lines: readonly ParadoxWrittenLine[];
  omittedWrittenLineCount: number;
  omittedWordCount: number;
  stanzaCount: number;
  wordCount: number;
  options: ResolvedOptions;
  pairs: readonly ParadoxPair[];
  customPairCount: number;
  excludedPairCount: number;
  declared: readonly DeclaredParadox[];
  omittedDeclaredCount: number;
  occurrences: readonly ParadoxOccurrence[];
  occurrencesByPair: ReadonlyMap<string, readonly ParadoxOccurrence[]>;
  events: readonly ParadoxEvent[];
  notes: readonly string[];
}

function normalizeInput(input: ParadoxDepthTextInput): ParadoxDepthInput {
  if (typeof input === "string") return { lines: input.split(/\r?\n/) };
  if (Array.isArray(input)) return { lines: input as readonly string[] };
  return input as ParadoxDepthInput;
}

function resolveOptions(
  input: ParadoxDepthInput,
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
      DEFAULT_PARADOX_LINE_WINDOW,
      0,
      10,
      "line window",
    ),
    resolutionWindow: whole(
      input.resolutionWindow,
      DEFAULT_PARADOX_RESOLUTION_WINDOW,
      0,
      20,
      "resolution window",
    ),
  };
}

function parsePoleForms(
  stated: readonly string[] | undefined,
  ownerLabel: string,
  notes: string[],
): { forms: string[][]; formTexts: string[]; omittedFormCount: number } {
  const forms: string[][] = [];
  const formTexts: string[] = [];
  const seen = new Set<string>();
  let omittedFormCount = 0;
  for (const form of stated ?? []) {
    const words = normalizeParadoxWords(form ?? "");
    if (words.length === 0) {
      notes.push(
        `A pole wording of ${ownerLabel} held no words and was left out.`,
      );
      continue;
    }
    const key = words.join(" ");
    if (seen.has(key)) continue;
    seen.add(key);
    if (forms.length >= MAX_PARADOX_FORMS_PER_POLE) {
      omittedFormCount++;
      continue;
    }
    forms.push(words);
    formTexts.push(key);
  }
  if (omittedFormCount > 0) {
    notes.push(
      `${omittedFormCount} ${plural(omittedFormCount, "pole wording")} of ${ownerLabel} past the first ${MAX_PARADOX_FORMS_PER_POLE} were counted here and left out of the reading.`,
    );
  }
  return { forms, formTexts, omittedFormCount };
}

function resolveCatalog(
  input: ParadoxDepthInput,
  notes: string[],
): {
  pairs: ParadoxPair[];
  customPairCount: number;
  excludedPairCount: number;
} {
  const additional: ParadoxPair[] = [];
  const takenIds = new Set(PARADOX_PAIR_IDS);
  const takenNames = new Set(
    PARADOX_PAIRS.map((pair) => normalizeParadoxWords(pair.name).join(" ")),
  );
  let omittedAdditional = 0;
  for (const entry of input.additionalPairs ?? []) {
    const name = entry?.name?.trim() ?? "";
    if (!name) {
      notes.push(
        "A writer-added pair with no name was left out; a pair is read at the name and pole wordings the writer states.",
      );
      continue;
    }
    const id = paradoxIdForName(name);
    const nameKey = normalizeParadoxWords(name).join(" ");
    if (!id || takenIds.has(id) || takenNames.has(nameKey)) {
      notes.push(
        `The writer-added pair "${name}" names a pair already in the catalog and is read once, as the catalog entry. Exclude the catalog entry to read it at the writer's wording instead.`,
      );
      continue;
    }
    if (additional.length >= MAX_ADDITIONAL_PARADOX_PAIRS) {
      omittedAdditional++;
      continue;
    }
    const poleA = parsePoleForms(
      entry.poleAForms,
      `the writer-added pair "${name}"`,
      notes,
    );
    const poleB = parsePoleForms(
      entry.poleBForms,
      `the writer-added pair "${name}"`,
      notes,
    );
    if (poleA.formTexts.length === 0 || poleB.formTexts.length === 0) {
      notes.push(
        `The writer-added pair "${name}" stated no readable wording for one of its poles and was left out of the reading.`,
      );
      continue;
    }
    let domainId: ParadoxDomainId = "writer-added";
    if (entry.domain !== undefined) {
      if (PARADOX_DOMAIN_IDS.includes(entry.domain)) {
        domainId = entry.domain;
      } else {
        notes.push(
          `The domain stated for the writer-added pair "${name}" is not a domain this reading knows; it stands under writer-added instead.`,
        );
      }
    }
    takenIds.add(id);
    takenNames.add(nameKey);
    additional.push({
      id,
      name,
      domain: domainId,
      origin: "writer-added",
      poleAForms: poleA.formTexts,
      poleBForms: poleB.formTexts,
      tension:
        entry.tension?.trim() ||
        "A contrary the writer states for this reading.",
      counterReading:
        entry.counterReading?.trim() ||
        (getParadoxDomain(domainId)?.counterReading ??
          "The poles may belong to different subjects, times, or speakers."),
      provenance: {
        ...ORIGINAL_PROVENANCE,
        version: PARADOX_DEPTH_VERSION,
        note: "Writer-added contrary pair, read at the name and pole wordings the writer stated for this reading.",
      },
    });
  }
  if (omittedAdditional > 0) {
    notes.push(
      `${omittedAdditional} writer-added ${plural(omittedAdditional, "pair")} past the first ${MAX_ADDITIONAL_PARADOX_PAIRS} were counted here and left out of the reading.`,
    );
  }

  // Writer-added pairs stand before catalog pairs, so at the
  // same span the writer's own wording decides within a pair.
  let pairs = [...additional, ...PARADOX_PAIRS];
  let excludedPairCount = 0;
  const excludedKeys = new Set<string>();
  for (const excluded of input.excludedPairs ?? []) {
    const key = normalizeParadoxWords(excluded ?? "").join(" ");
    if (key) excludedKeys.add(key);
    const idKey = paradoxIdForName(excluded ?? "");
    if (idKey) excludedKeys.add(idKey);
  }
  if (excludedKeys.size > 0) {
    const kept: ParadoxPair[] = [];
    const excludedNames: string[] = [];
    for (const pair of pairs) {
      const keys = [
        pair.id,
        normalizeParadoxWords(pair.name).join(" "),
        ...pair.poleAForms.map((form) =>
          normalizeParadoxWords(form).join(" "),
        ),
        ...pair.poleBForms.map((form) =>
          normalizeParadoxWords(form).join(" "),
        ),
      ];
      if (keys.some((key) => excludedKeys.has(key))) {
        excludedPairCount++;
        excludedNames.push(pair.name);
      } else {
        kept.push(pair);
      }
    }
    pairs = kept;
    if (excludedPairCount > 0) {
      notes.push(
        `${excludedPairCount} ${plural(excludedPairCount, "pair")} (${excludedNames.join(", ")}) ${excludedPairCount === 1 ? "was" : "were"} left out of this reading at the writer's direction; the words still count in the piece's word total.`,
      );
    }
  }
  return { pairs, customPairCount: additional.length, excludedPairCount };
}

function parseDeclared(
  input: ParadoxDepthInput,
  notes: string[],
): { declared: DeclaredParadox[]; omittedDeclaredCount: number } {
  const declared: DeclaredParadox[] = [];
  const seenNames = new Set<string>();
  let omittedDeclaredCount = 0;
  for (const entry of input.declaredParadoxes ?? []) {
    const name = entry?.name?.trim() ?? "";
    if (!name) {
      notes.push(
        "A declared paradox with no name was left out; a declaration is read at the name and pole wordings the writer states.",
      );
      continue;
    }
    const nameKey = normalizeParadoxWords(name).join(" ");
    if (seenNames.has(nameKey)) {
      notes.push(
        `The declared paradox "${name}" was stated more than once and is read once, at its first statement.`,
      );
      continue;
    }
    seenNames.add(nameKey);
    if (declared.length >= MAX_DECLARED_PARADOXES) {
      omittedDeclaredCount++;
      continue;
    }
    const poleA = parsePoleForms(
      entry.poleAForms,
      `the declared paradox "${name}"`,
      notes,
    );
    const poleB = parsePoleForms(
      entry.poleBForms,
      `the declared paradox "${name}"`,
      notes,
    );
    if (poleA.forms.length === 0 || poleB.forms.length === 0) {
      notes.push(
        `The declared paradox "${name}" stated no readable wording for one of its poles and was left out of the declared reading.`,
      );
      continue;
    }
    const subject = entry.subject?.trim() || null;
    declared.push({
      name,
      poleAForms: poleA.forms,
      poleAFormTexts: poleA.formTexts,
      poleBForms: poleB.forms,
      poleBFormTexts: poleB.formTexts,
      subject,
      subjectWords: subject ? normalizeParadoxWords(subject) : [],
      omittedFormCount: poleA.omittedFormCount + poleB.omittedFormCount,
    });
  }
  if (omittedDeclaredCount > 0) {
    notes.push(
      `${omittedDeclaredCount} declared ${plural(omittedDeclaredCount, "paradox")} past the first ${MAX_DECLARED_PARADOXES} were counted here and left out of the declared reading.`,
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
const COPULA_WORDS: ReadonlySet<string> = new Set([
  "am", "is", "are", "was", "were", "be", "been", "being",
  "becomes", "became", "become", "seems", "seemed", "seem",
  "feels", "felt", "feel", "looks", "looked", "look",
  "remains", "remained", "remain", "stays", "stayed",
]);
const CONNECTOR_WORDS: ReadonlySet<string> = new Set([
  "and", "or", "but", "yet", "still", "however", "although",
  "though", "both", "neither", "nor", "either", "while",
  "whereas", "nevertheless", "nonetheless",
]);

function isNegationToken(normalized: string): boolean {
  return NEGATION_WORDS.has(normalized) || normalized.endsWith("n't");
}

/** Negation wording within two tokens before, or "no more" after. */
function negatedAt(line: ParadoxWrittenLine, start: number, end: number): boolean {
  for (let i = Math.max(0, start - 2); i < start; i++) {
    if (isNegationToken(line.tokens[i].normalized)) return true;
  }
  const after = line.tokens[end + 1]?.normalized;
  const afterNext = line.tokens[end + 2]?.normalized;
  return after === "no" && afterNext === "more";
}

function copularAt(line: ParadoxWrittenLine, start: number): boolean {
  for (let i = Math.max(0, start - 3); i < start; i++) {
    if (COPULA_WORDS.has(line.tokens[i].normalized)) return true;
  }
  return false;
}

interface MarkerForm {
  marker: string;
  words: readonly string[];
}

function markerForms(markers: readonly string[]): MarkerForm[] {
  return markers.map((marker) => ({
    marker,
    words: normalizeParadoxWords(marker),
  }));
}

const MYSTERY_FORMS = markerForms(PARADOX_MYSTERY_MARKERS);
const HELD_BOTH_FORMS = markerForms(PARADOX_HELD_BOTH_MARKERS);
const EXPLANATION_FORMS = markerForms(PARADOX_EXPLANATION_MARKERS);
const CONCESSION_FORMS = markerForms(PARADOX_CONCESSION_MARKERS);
const TRANSFORMATION_FORMS = markerForms(PARADOX_TRANSFORMATION_MARKERS);
const SET_PHRASE_FORMS = markerForms(PARADOX_SET_PHRASES);
const SELF_REFERENCE_FORMS = markerForms(PARADOX_SELF_REFERENCE_PHRASES);
const FALSEHOOD_FORMS = markerForms(PARADOX_FALSEHOOD_MARKERS);

/** Markers standing anywhere in a line, in marker-list order. */
function markersInLine(
  line: ParadoxWrittenLine,
  forms: readonly MarkerForm[],
): string[] {
  const found: string[] = [];
  for (const form of forms) {
    const span = form.words.length;
    if (span === 0) continue;
    for (let i = 0; i + span <= line.tokens.length; i++) {
      if (
        form.words.every(
          (word, offset) => line.tokens[i + offset].normalized === word,
        )
      ) {
        found.push(form.marker);
        break;
      }
    }
  }
  return found;
}

/** Markers standing strictly between two token positions in a line. */
function markersBetween(
  line: ParadoxWrittenLine,
  fromExclusive: number,
  toExclusive: number,
  forms: readonly MarkerForm[],
): string[] {
  const found: string[] = [];
  for (const form of forms) {
    const span = form.words.length;
    if (span === 0) continue;
    for (let i = fromExclusive + 1; i + span - 1 < toExclusive; i++) {
      if (
        form.words.every(
          (word, offset) => line.tokens[i + offset].normalized === word,
        )
      ) {
        found.push(form.marker);
        break;
      }
    }
  }
  return found;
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
 * that short: "inner" folds to "in", and the word "in" is not
 * a pole standing, while "going" gathering with "go" is.
 */
function formBaseSet(word: string): Set<string> {
  return new Set(
    paradoxWordBases(word).filter(
      (base) => base.length >= 3 || base === word,
    ),
  );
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
 * the same gathering. Overlapping standings of the same form
 * list keep the longer span.
 */
function findFormPositions(
  lines: readonly ParadoxWrittenLine[],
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

function contentKey(token: ParadoxToken): string | null {
  const normalized = token.normalized;
  if (normalized.length < 3) return null;
  if (isNegationToken(normalized) || COPULA_WORDS.has(normalized)) return null;
  if (CONNECTOR_WORDS.has(normalized)) return null;
  if (isMotifStopWord(normalized)) return null;
  const bases = token.bases.filter((base) => base.length >= 3);
  if (bases.length === 0) return normalized;
  return [...bases].sort(
    (x, y) => x.length - y.length || x.localeCompare(y),
  )[0];
}

function connectorsIn(
  eventLines: readonly ParadoxWrittenLine[],
): { kind: ParadoxConnectorKind; connectors: string[] } {
  const found: string[] = [];
  const hasWord = (word: string): boolean =>
    eventLines.some((line) =>
      line.tokens.some((token) => token.normalized === word),
    );
  const orderedPair = (first: string, second: string): boolean =>
    eventLines.some((line) => {
      const words = line.tokens.map((token) => token.normalized);
      const firstAt = words.indexOf(first);
      return firstAt >= 0 && words.indexOf(second, firstAt + 1) > firstAt;
    });
  const checks: readonly (readonly [ParadoxConnectorKind, string, boolean])[] = [
    ["both-and", "both … and", orderedPair("both", "and")],
    ["neither-nor", "neither … nor", orderedPair("neither", "nor")],
    ["not-but", "not … but", orderedPair("not", "but")],
    ["either-or", "either … or", orderedPair("either", "or")],
    [
      "concession",
      "concession wording",
      ["but", "yet", "still", "however", "although", "though", "while", "whereas", "nevertheless", "nonetheless"].some(hasWord),
    ],
    ["and", "and", hasWord("and")],
    ["or", "or", hasWord("or")],
  ];
  let kind: ParadoxConnectorKind = "none";
  for (const [checkKind, label, present] of checks) {
    if (!present) continue;
    found.push(label);
    if (kind === "none") kind = checkKind;
  }
  return { kind, connectors: found };
}

function buildEvent(
  pair: ParadoxPair,
  kind: ParadoxEventKind,
  eventLines: readonly ParadoxWrittenLine[],
  pairOccurrences: readonly ParadoxOccurrence[],
  allOccurrences: readonly ParadoxOccurrence[],
  lines: readonly ParadoxWrittenLine[],
  options: ResolvedOptions,
): ParadoxEvent {
  const writtenSet = new Set(eventLines.map((line) => line.writtenIndex));
  const inEvent = pairOccurrences.filter((occurrence) =>
    writtenSet.has(occurrence.writtenIndex),
  );
  const poleNegated = (pole: ParadoxPoleId): boolean => {
    const standings = inEvent.filter((o) => o.pole === pole);
    return standings.length > 0 && standings.every((o) => o.negated);
  };
  const negatedPoles = PARADOX_POLE_IDS.filter(poleNegated);
  const polarity: ParadoxPolarity =
    negatedPoles.length === 2
      ? "both-negated"
      : negatedPoles.length === 1
        ? "one-negated"
        : "both-affirmed";

  const compressed: ParadoxPoleId[] = [];
  for (const occurrence of inEvent) {
    if (compressed[compressed.length - 1] !== occurrence.pole) {
      compressed.push(occurrence.pole);
    }
  }
  const poleOrder: ParadoxPoleOrder =
    compressed.length > 2
      ? "interleaved"
      : compressed[0] === "a"
        ? "a-then-b"
        : "b-then-a";

  const { kind: connectorKind, connectors } = connectorsIn(eventLines);

  const poleTokenKeys = new Set<string>();
  for (const occurrence of allOccurrences) {
    if (!writtenSet.has(occurrence.writtenIndex)) continue;
    for (let i = 0; i < occurrence.spanWords; i++) {
      poleTokenKeys.add(
        `${occurrence.writtenIndex}:${occurrence.tokenIndex + i}`,
      );
    }
  }
  const contentKeysByLine = eventLines.map((line) => {
    const keys: string[] = [];
    for (const token of line.tokens) {
      if (poleTokenKeys.has(`${line.writtenIndex}:${token.tokenIndex}`)) {
        continue;
      }
      const key = contentKey(token);
      if (key) keys.push(key);
    }
    return keys;
  });
  let sharedContentWords: string[];
  if (eventLines.length === 1) {
    const counts = new Map<string, number>();
    for (const key of contentKeysByLine[0]) {
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    sharedContentWords = distinctInOrder(contentKeysByLine[0]).filter(
      (key) => (counts.get(key) ?? 0) >= 2,
    );
  } else {
    const later = new Set(contentKeysByLine.slice(1).flat());
    sharedContentWords = distinctInOrder(contentKeysByLine[0]).filter(
      (key) => later.has(key),
    );
  }

  const copularPoles = PARADOX_POLE_IDS.filter((pole) =>
    inEvent.some((o) => o.pole === pole && o.copular),
  );

  const transformationMarkers: string[] = [];
  const throughMarkers: string[] = [];
  for (const line of eventLines) {
    const standings = inEvent.filter(
      (o) => o.writtenIndex === line.writtenIndex,
    );
    if (standings.length < 2) continue;
    const first = standings[0];
    const last = standings[standings.length - 1];
    const from = first.tokenIndex + first.spanWords - 1;
    const to = last.tokenIndex;
    for (const marker of markersBetween(
      line,
      from,
      to,
      TRANSFORMATION_FORMS,
    )) {
      if (!transformationMarkers.includes(marker)) {
        transformationMarkers.push(marker);
      }
    }
    for (let i = from + 1; i < to; i++) {
      const word = line.tokens[i].normalized;
      if (
        (word === "by" || word === "through") &&
        !throughMarkers.includes(word)
      ) {
        throughMarkers.push(word);
      }
    }
  }

  const markersAcross = (forms: readonly MarkerForm[]): string[] =>
    distinctInOrder(
      eventLines.flatMap((line) => markersInLine(line, forms)),
    );
  const mysteryMarkers = markersAcross(MYSTERY_FORMS);
  const heldBothMarkers = markersAcross(HELD_BOTH_FORMS);
  const explanationMarkers = markersAcross(EXPLANATION_FORMS);
  const concessionMarkers = markersAcross(CONCESSION_FORMS);
  const firstWritten = eventLines[0].writtenIndex;
  const lastWritten = eventLines[eventLines.length - 1].writtenIndex;
  const explanationAfterMarkers = distinctInOrder(
    lines
      .filter(
        (line) =>
          line.writtenIndex > lastWritten &&
          line.writtenIndex <= lastWritten + options.resolutionWindow,
      )
      .flatMap((line) => markersInLine(line, EXPLANATION_FORMS)),
  );
  const explanationBeforeMarkers = distinctInOrder(
    lines
      .filter(
        (line) =>
          line.writtenIndex < firstWritten &&
          line.writtenIndex >= firstWritten - options.resolutionWindow,
      )
      .flatMap((line) => markersInLine(line, EXPLANATION_FORMS)),
  );
  const question = eventLines.some((line) => line.question);
  const framingKind: ParadoxFramingKind =
    explanationMarkers.length > 0
      ? "explained"
      : heldBothMarkers.length > 0
        ? "held-both"
        : mysteryMarkers.length > 0
          ? "mystery-named"
          : concessionMarkers.length > 0
            ? "conceded"
            : question
              ? "questioned"
              : "plain";

  const voices = distinctInOrder(
    eventLines
      .map((line) => line.voice)
      .filter((voice): voice is string => voice !== null),
  );
  const sections = distinctInOrder(
    eventLines
      .map((line) => line.section)
      .filter((section): section is string => section !== null),
  );
  const sameLabel = (
    labels: readonly (string | null)[],
  ): boolean | null =>
    labels.some((label) => label === null)
      ? null
      : distinctInOrder(labels).length <= 1;

  return {
    pairId: pair.id,
    kind,
    writtenIndices: eventLines.map((line) => line.writtenIndex),
    lineIndices: eventLines.map((line) => line.lineIndex),
    lineTexts: eventLines.map((line) => line.text),
    poleOrder,
    polarity,
    negatedPoles,
    connectorKind,
    connectors,
    sharedContentWords,
    sharedSubjectCandidate: sharedContentWords.length > 0,
    copularPoles,
    question,
    transformationMarkers,
    throughMarkers,
    framingKind,
    mysteryMarkers,
    heldBothMarkers,
    explanationMarkers,
    concessionMarkers,
    explanationAfterMarkers,
    explanationBeforeMarkers,
    leftStanding:
      explanationMarkers.length === 0 &&
      explanationAfterMarkers.length === 0,
    voices,
    sections,
    stanzaIndices: distinctInOrder(
      eventLines.map((line) => line.stanzaIndex),
    ),
    sameStanza:
      distinctInOrder(eventLines.map((line) => line.stanzaIndex)).length <= 1,
    sameVoice: sameLabel(eventLines.map((line) => line.voice)),
    sameSection: sameLabel(eventLines.map((line) => line.section)),
  };
}

function parseInput(rawInput: ParadoxDepthTextInput): ParsedInput {
  const input = normalizeInput(rawInput);
  const notes: string[] = [];
  const options = resolveOptions(input, notes);
  const { pairs, customPairCount, excludedPairCount } = resolveCatalog(
    input,
    notes,
  );
  const { declared, omittedDeclaredCount } = parseDeclared(input, notes);

  interface DraftLine {
    lineIndex: number;
    text: string;
    stanzaIndex: number;
    voice: string | null;
    section: string | null;
    question: boolean;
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
    if (drafts.length >= MAX_PARADOX_LINES) {
      omittedWrittenLineCount++;
      omittedWordCount += matches.length;
      return;
    }
    const rawTokens: DraftLine["rawTokens"] = [];
    for (const match of matches) {
      if (wordsRead >= MAX_PARADOX_WORDS) {
        omittedWordCount++;
        continue;
      }
      wordsRead++;
      rawTokens.push({
        text: match[0],
        normalized: normalizeParadoxWord(match[0]),
        charStart: match.index,
        charEnd: match.index + match[0].length,
      });
    }
    const suppliedStanza =
      raw && "stanzaIndex" in raw ? raw.stanzaIndex : undefined;
    drafts.push({
      lineIndex,
      text: text.trim(),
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
      question: text.includes("?"),
      rawTokens,
    });
  });
  if (omittedWrittenLineCount > 0) {
    notes.push(
      `${omittedWrittenLineCount} written ${plural(omittedWrittenLineCount, "line")} past the first ${MAX_PARADOX_LINES} were counted here and left out of the reading.`,
    );
  }
  if (omittedWordCount > 0 && omittedWrittenLineCount === 0) {
    notes.push(
      `${omittedWordCount} ${plural(omittedWordCount, "word")} past the first ${MAX_PARADOX_WORDS} were counted here and left out of the reading.`,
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
  const lines: ParadoxWrittenLine[] = drafts.map((draft, writtenIndex) => {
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
      question: draft.question,
      tokens: draft.rawTokens.map((token, tokenIndex) => ({
        text: token.text,
        normalized: token.normalized,
        bases: paradoxWordBases(token.normalized),
        writtenIndex,
        tokenIndex,
        stanzaIndex: draft.stanzaIndex,
        voice: draft.voice,
        section: draft.section,
        charStart: token.charStart,
        charEnd: token.charEnd,
      })),
    };
  });

  // Pole matchers: single words indexed by candidate base,
  // phrases scanned directly. A token may carry poles of
  // several pairs at once ("old" in young/old and new/old);
  // within one pair, overlapping standings keep the longer span.
  interface PoleMatcher {
    pair: ParadoxPair;
    pairOrder: number;
    pole: ParadoxPoleId;
    formText: string;
    words: readonly string[];
    wordBases: readonly ReadonlySet<string>[];
  }
  const singleMatchers = new Map<string, PoleMatcher[]>();
  const phraseMatchers: PoleMatcher[] = [];
  pairs.forEach((pair, pairOrder) => {
    const poles: readonly (readonly [ParadoxPoleId, readonly string[]])[] = [
      ["a", pair.poleAForms],
      ["b", pair.poleBForms],
    ];
    for (const [pole, forms] of poles) {
      for (const form of forms) {
        const words = normalizeParadoxWords(form);
        if (words.length === 0) continue;
        const matcher: PoleMatcher = {
          pair,
          pairOrder,
          pole,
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
    }
  });

  interface OccurrenceCandidate {
    matcher: PoleMatcher;
    line: ParadoxWrittenLine;
    tokenIndex: number;
    spanWords: number;
  }
  const candidates: OccurrenceCandidate[] = [];
  for (const line of lines) {
    line.tokens.forEach((token, tokenIndex) => {
      const seenMatchers = new Set<PoleMatcher>();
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
      x.matcher.pairOrder - y.matcher.pairOrder,
  );
  const takenByPair = new Set<string>();
  const accepted: OccurrenceCandidate[] = [];
  for (const candidate of candidates) {
    let overlaps = false;
    for (let i = 0; i < candidate.spanWords; i++) {
      if (
        takenByPair.has(
          `${candidate.matcher.pair.id}:${candidate.line.writtenIndex}:${candidate.tokenIndex + i}`,
        )
      ) {
        overlaps = true;
        break;
      }
    }
    if (overlaps) continue;
    for (let i = 0; i < candidate.spanWords; i++) {
      takenByPair.add(
        `${candidate.matcher.pair.id}:${candidate.line.writtenIndex}:${candidate.tokenIndex + i}`,
      );
    }
    accepted.push(candidate);
  }
  accepted.sort(
    (x, y) =>
      x.line.writtenIndex - y.line.writtenIndex ||
      x.tokenIndex - y.tokenIndex ||
      x.matcher.pairOrder - y.matcher.pairOrder,
  );

  const occurrenceCounts = new Map<string, number>();
  const occurrences: ParadoxOccurrence[] = accepted.map((candidate) => {
    const { matcher, line, tokenIndex, spanWords } = candidate;
    const occurrenceIndex = occurrenceCounts.get(matcher.pair.id) ?? 0;
    occurrenceCounts.set(matcher.pair.id, occurrenceIndex + 1);
    return {
      pairId: matcher.pair.id,
      pole: matcher.pole,
      occurrenceIndex,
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
      negated: negatedAt(line, tokenIndex, tokenIndex + spanWords - 1),
      copular: copularAt(line, tokenIndex),
    };
  });
  const occurrencesByPair = new Map<string, ParadoxOccurrence[]>();
  for (const occurrence of occurrences) {
    const existing = occurrencesByPair.get(occurrence.pairId) ?? [];
    existing.push(occurrence);
    occurrencesByPair.set(occurrence.pairId, existing);
  }

  const events: ParadoxEvent[] = [];
  for (const pair of pairs) {
    const pairOccurrences = occurrencesByPair.get(pair.id) ?? [];
    if (pairOccurrences.length === 0) continue;
    const polesByLine = new Map<number, Set<ParadoxPoleId>>();
    for (const occurrence of pairOccurrences) {
      const poles = polesByLine.get(occurrence.writtenIndex) ?? new Set();
      poles.add(occurrence.pole);
      polesByLine.set(occurrence.writtenIndex, poles);
    }
    for (const line of lines) {
      const poles = polesByLine.get(line.writtenIndex);
      if (poles && poles.size === 2) {
        events.push(
          buildEvent(
            pair,
            "same-line",
            [line],
            pairOccurrences,
            occurrences,
            lines,
            options,
          ),
        );
      }
    }
    if (options.lineWindow > 0) {
      for (let i = 0; i < lines.length; i++) {
        const polesI = polesByLine.get(i);
        if (!polesI || polesI.size === 2) continue;
        for (
          let j = i + 1;
          j <= Math.min(lines.length - 1, i + options.lineWindow);
          j++
        ) {
          const polesJ = polesByLine.get(j);
          if (!polesJ || polesJ.size === 2) continue;
          const split =
            (polesI.has("a") && polesJ.has("b")) ||
            (polesI.has("b") && polesJ.has("a"));
          if (split) {
            events.push(
              buildEvent(
                pair,
                "neighbouring-lines",
                [lines[i], lines[j]],
                pairOccurrences,
                occurrences,
                lines,
                options,
              ),
            );
          }
        }
      }
    }
  }
  const pairOrder = new Map(pairs.map((pair, index) => [pair.id, index]));
  events.sort(
    (x, y) =>
      x.writtenIndices[0] - y.writtenIndices[0] ||
      x.writtenIndices[x.writtenIndices.length - 1] -
        y.writtenIndices[y.writtenIndices.length - 1] ||
      (pairOrder.get(x.pairId) ?? 0) - (pairOrder.get(y.pairId) ?? 0),
  );

  return {
    lines,
    omittedWrittenLineCount,
    omittedWordCount,
    stanzaCount: stanzaSizes.size,
    wordCount: wordsRead,
    options,
    pairs,
    customPairCount,
    excludedPairCount,
    declared,
    omittedDeclaredCount,
    occurrences,
    occurrencesByPair,
    events,
    notes,
  };
}

/* ------------------------------------------------------------------ */
/* Shared summary shapes                                               */
/* ------------------------------------------------------------------ */

export interface ParadoxLabelCount {
  label: string;
  count: number;
}

export interface ParadoxFormCount {
  form: string;
  count: number;
}

export type ParadoxThirdId = "beginning" | "middle" | "end";

export const PARADOX_THIRD_IDS: readonly ParadoxThirdId[] = [
  "beginning", "middle", "end",
];

function thirdOf(writtenIndex: number, writtenLineCount: number): ParadoxThirdId {
  if (writtenLineCount <= 0) return "beginning";
  const third = Math.floor((writtenIndex * 3) / writtenLineCount);
  return PARADOX_THIRD_IDS[Math.min(2, Math.max(0, third))];
}

function labelCounts(labels: readonly string[]): ParadoxLabelCount[] {
  const counts = new Map<string, number>();
  for (const label of labels) counts.set(label, (counts.get(label) ?? 0) + 1);
  return [...counts.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((x, y) => y.count - x.count || x.label.localeCompare(y.label));
}

function formCounts(forms: readonly string[]): ParadoxFormCount[] {
  const counts = new Map<string, number>();
  for (const form of forms) counts.set(form, (counts.get(form) ?? 0) + 1);
  return [...counts.entries()]
    .map(([form, count]) => ({ form, count }))
    .sort((x, y) => y.count - x.count || x.form.localeCompare(y.form));
}

export interface ParadoxPoleSummary {
  pole: ParadoxPoleId;
  count: number;
  affirmedCount: number;
  negatedCount: number;
  copularCount: number;
  /** Exact forms as written, most frequent first, capped. */
  forms: readonly ParadoxFormCount[];
  formCount: number;
  lineIndices: readonly number[];
  firstWrittenIndex: number | null;
  lastWrittenIndex: number | null;
}

export interface ParadoxPairSummary {
  pairId: string;
  name: string;
  domain: ParadoxDomainId;
  origin: ParadoxPairOrigin;
  tension: string;
  counterReading: string;
  occurrenceCount: number;
  poleA: ParadoxPoleSummary;
  poleB: ParadoxPoleSummary;
  bothPolesPresent: boolean;
  eventCount: number;
  sameLineEventCount: number;
  neighbouringEventCount: number;
  bothAffirmedEventCount: number;
  lineIndices: readonly number[];
  firstWrittenIndex: number | null;
  lastWrittenIndex: number | null;
  sections: readonly string[];
  voices: readonly string[];
  stanzaCount: number;
  /** Compressed pole order across occurrences, e.g. ["a", "b", "a"]. */
  poleSequence: readonly ParadoxPoleId[];
  orderTransitionCount: number;
  /** Times the sequence returns to a pole it had left. */
  poleReturnCount: number;
  occurrences: readonly ParadoxOccurrence[];
  omittedOccurrenceCount: number;
}

function poleSummary(
  pole: ParadoxPoleId,
  occurrences: readonly ParadoxOccurrence[],
): ParadoxPoleSummary {
  const standings = occurrences.filter((o) => o.pole === pole);
  const forms = formCounts(standings.map((o) => o.displayForm.toLowerCase()));
  return {
    pole,
    count: standings.length,
    affirmedCount: standings.filter((o) => !o.negated).length,
    negatedCount: standings.filter((o) => o.negated).length,
    copularCount: standings.filter((o) => o.copular).length,
    forms: forms.slice(0, MAX_PARADOX_FORMS_LISTED),
    formCount: forms.length,
    lineIndices: distinctInOrder(standings.map((o) => o.lineIndex)),
    firstWrittenIndex: standings[0]?.writtenIndex ?? null,
    lastWrittenIndex: standings[standings.length - 1]?.writtenIndex ?? null,
  };
}

function pairSummary(
  parsed: ParsedInput,
  pair: ParadoxPair,
): ParadoxPairSummary {
  const occurrences = parsed.occurrencesByPair.get(pair.id) ?? [];
  const pairEvents = parsed.events.filter((event) => event.pairId === pair.id);
  const poleA = poleSummary("a", occurrences);
  const poleB = poleSummary("b", occurrences);
  const poleSequence: ParadoxPoleId[] = [];
  for (const occurrence of occurrences) {
    if (poleSequence[poleSequence.length - 1] !== occurrence.pole) {
      poleSequence.push(occurrence.pole);
    }
  }
  return {
    pairId: pair.id,
    name: pair.name,
    domain: pair.domain,
    origin: pair.origin,
    tension: pair.tension,
    counterReading: pair.counterReading,
    occurrenceCount: occurrences.length,
    poleA,
    poleB,
    bothPolesPresent: poleA.count > 0 && poleB.count > 0,
    eventCount: pairEvents.length,
    sameLineEventCount: pairEvents.filter((e) => e.kind === "same-line")
      .length,
    neighbouringEventCount: pairEvents.filter(
      (e) => e.kind === "neighbouring-lines",
    ).length,
    bothAffirmedEventCount: pairEvents.filter(
      (e) => e.polarity === "both-affirmed",
    ).length,
    lineIndices: distinctInOrder(occurrences.map((o) => o.lineIndex)),
    firstWrittenIndex: occurrences[0]?.writtenIndex ?? null,
    lastWrittenIndex:
      occurrences[occurrences.length - 1]?.writtenIndex ?? null,
    sections: distinctInOrder(
      occurrences
        .map((o) => o.section)
        .filter((section): section is string => section !== null),
    ),
    voices: distinctInOrder(
      occurrences
        .map((o) => o.voice)
        .filter((voice): voice is string => voice !== null),
    ),
    stanzaCount: distinctInOrder(occurrences.map((o) => o.stanzaIndex))
      .length,
    poleSequence,
    orderTransitionCount: Math.max(0, poleSequence.length - 1),
    poleReturnCount: Math.max(
      0,
      poleSequence.length - distinctInOrder(poleSequence).length,
    ),
    occurrences: occurrences.slice(0, MAX_PARADOX_OCCURRENCES_LISTED),
    omittedOccurrenceCount: Math.max(
      0,
      occurrences.length - MAX_PARADOX_OCCURRENCES_LISTED,
    ),
  };
}

function bothPolesSummaries(parsed: ParsedInput): ParadoxPairSummary[] {
  return parsed.pairs
    .map((pair) => pairSummary(parsed, pair))
    .filter((summary) => summary.bothPolesPresent)
    .sort(
      (x, y) =>
        y.occurrenceCount - x.occurrenceCount ||
        (x.firstWrittenIndex ?? 0) - (y.firstWrittenIndex ?? 0),
    );
}

function baseNotes(parsed: ParsedInput): string[] {
  const notes = [...parsed.notes];
  if (parsed.lines.length === 0) {
    notes.push(
      "No written lines were supplied, so every reading below is empty rather than guessed.",
    );
  }
  if (parsed.customPairCount > 0) {
    notes.push(
      `${parsed.customPairCount} writer-added ${plural(parsed.customPairCount, "pair")} ${parsed.customPairCount === 1 ? "was" : "were"} read beside the catalog pairs at the stated pole wordings.`,
    );
  }
  return notes;
}

/* ------------------------------------------------------------------ */
/* Opposition inventory                                                */
/* ------------------------------------------------------------------ */

export interface ParadoxSinglePolePair {
  pairId: string;
  name: string;
  domain: ParadoxDomainId;
  polePresent: ParadoxPoleId;
  count: number;
  lineIndices: readonly number[];
}

export interface ParadoxDomainCount {
  domain: ParadoxDomainId;
  bothPolesPairCount: number;
  occurrenceCount: number;
  eventCount: number;
}

export interface ParadoxInventoryResult {
  version: string;
  writtenLineCount: number;
  omittedWrittenLineCount: number;
  wordCount: number;
  omittedWordCount: number;
  stanzaCount: number;
  /** Pairs considered: catalog plus writer-added, minus excluded. */
  pairCount: number;
  bothPolesPairCount: number;
  singlePolePairCount: number;
  untouchedPairCount: number;
  occurrenceCount: number;
  eventCount: number;
  /** Both-poles pairs, most occurrences first, capped. */
  pairs: readonly ParadoxPairSummary[];
  listedPairCount: number;
  omittedPairCount: number;
  singlePolePairs: readonly ParadoxSinglePolePair[];
  omittedSinglePolePairCount: number;
  domainCounts: readonly ParadoxDomainCount[];
  mostFrequentPairIds: readonly string[];
  /** Share of all pole occurrences carried by the leading pair. */
  topPairShare: number;
  notes: readonly string[];
}

function inventoryFrom(parsed: ParsedInput): ParadoxInventoryResult {
  const summaries = parsed.pairs.map((pair) => pairSummary(parsed, pair));
  const bothPoles = summaries
    .filter((summary) => summary.bothPolesPresent)
    .sort(
      (x, y) =>
        y.occurrenceCount - x.occurrenceCount ||
        (x.firstWrittenIndex ?? 0) - (y.firstWrittenIndex ?? 0),
    );
  const singlePole = summaries
    .filter(
      (summary) => summary.occurrenceCount > 0 && !summary.bothPolesPresent,
    )
    .sort(
      (x, y) =>
        y.occurrenceCount - x.occurrenceCount ||
        (x.firstWrittenIndex ?? 0) - (y.firstWrittenIndex ?? 0),
    );
  const domainCounts: ParadoxDomainCount[] = PARADOX_DOMAIN_IDS.map(
    (domainId) => {
      const inDomain = summaries.filter((s) => s.domain === domainId);
      return {
        domain: domainId,
        bothPolesPairCount: inDomain.filter((s) => s.bothPolesPresent)
          .length,
        occurrenceCount: inDomain.reduce(
          (sum, s) => sum + s.occurrenceCount,
          0,
        ),
        eventCount: inDomain.reduce((sum, s) => sum + s.eventCount, 0),
      };
    },
  ).filter(
    (row) =>
      row.bothPolesPairCount > 0 ||
      row.occurrenceCount > 0 ||
      row.eventCount > 0,
  );
  const topCount = bothPoles[0]?.occurrenceCount ?? 0;
  const notes = baseNotes(parsed);
  if (parsed.lines.length > 0 && bothPoles.length === 0) {
    notes.push(
      "No catalogued pair stands with both poles present. A contrary built from wordings the catalog does not list stays invisible until the writer adds the pair.",
    );
  }
  if (singlePole.length > 0) {
    notes.push(
      `${singlePole.length} ${plural(singlePole.length, "pair")} ${singlePole.length === 1 ? "stands" : "stand"} with one pole only; a single pole is contrary vocabulary, not yet a both-poles event.`,
    );
  }
  return {
    version: PARADOX_DEPTH_VERSION,
    writtenLineCount: parsed.lines.length,
    omittedWrittenLineCount: parsed.omittedWrittenLineCount,
    wordCount: parsed.wordCount,
    omittedWordCount: parsed.omittedWordCount,
    stanzaCount: parsed.stanzaCount,
    pairCount: parsed.pairs.length,
    bothPolesPairCount: bothPoles.length,
    singlePolePairCount: singlePole.length,
    untouchedPairCount:
      summaries.length - bothPoles.length - singlePole.length,
    occurrenceCount: parsed.occurrences.length,
    eventCount: parsed.events.length,
    pairs: bothPoles.slice(0, MAX_PARADOX_PAIRS_LISTED),
    listedPairCount: Math.min(bothPoles.length, MAX_PARADOX_PAIRS_LISTED),
    omittedPairCount: Math.max(
      0,
      bothPoles.length - MAX_PARADOX_PAIRS_LISTED,
    ),
    singlePolePairs: singlePole
      .slice(0, MAX_PARADOX_PAIRS_LISTED)
      .map((summary) => ({
        pairId: summary.pairId,
        name: summary.name,
        domain: summary.domain,
        polePresent: summary.poleA.count > 0 ? ("a" as const) : ("b" as const),
        count: summary.occurrenceCount,
        lineIndices: summary.lineIndices,
      })),
    omittedSinglePolePairCount: Math.max(
      0,
      singlePole.length - MAX_PARADOX_PAIRS_LISTED,
    ),
    domainCounts,
    mostFrequentPairIds: bothPoles
      .filter((summary) => summary.occurrenceCount === topCount && topCount > 0)
      .map((summary) => summary.pairId),
    topPairShare: share(topCount, parsed.occurrences.length),
    notes,
  };
}

export function analyzeParadoxInventory(
  input: ParadoxDepthTextInput,
): ParadoxInventoryResult {
  return inventoryFrom(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Both-poles assertion                                                */
/* ------------------------------------------------------------------ */

export interface ParadoxAssertionsResult {
  version: string;
  writtenLineCount: number;
  eventCount: number;
  sameLineEventCount: number;
  neighbouringEventCount: number;
  polarityCounts: readonly ParadoxLabelCount[];
  connectorCounts: readonly ParadoxLabelCount[];
  sharedSubjectEventCount: number;
  /** Events where both poles carry a copula or seeming verb. */
  bothCopularEventCount: number;
  questionEventCount: number;
  sameVoiceEventCount: number;
  differentVoiceEventCount: number;
  unlabelledVoiceEventCount: number;
  sameStanzaEventCount: number;
  pairEventCounts: readonly ParadoxLabelCount[];
  events: readonly ParadoxEvent[];
  omittedEventCount: number;
  notes: readonly string[];
}

function assertionsFrom(parsed: ParsedInput): ParadoxAssertionsResult {
  const events = parsed.events;
  const notes = baseNotes(parsed);
  if (parsed.lines.length > 0 && events.length === 0) {
    notes.push(
      "No both-poles event stands in one line or across the stated neighbouring window. Poles further apart than the window are read in the inventory, not as one event.",
    );
  }
  const oneNegated = events.filter((e) => e.polarity === "one-negated").length;
  if (oneNegated > 0) {
    notes.push(
      `${oneNegated} ${plural(oneNegated, "event")} ${oneNegated === 1 ? "carries" : "carry"} one negated pole: the wording denies one side rather than asserting both, which is a different shape from a held paradox.`,
    );
  }
  return {
    version: PARADOX_DEPTH_VERSION,
    writtenLineCount: parsed.lines.length,
    eventCount: events.length,
    sameLineEventCount: events.filter((e) => e.kind === "same-line").length,
    neighbouringEventCount: events.filter(
      (e) => e.kind === "neighbouring-lines",
    ).length,
    polarityCounts: labelCounts(events.map((e) => e.polarity)),
    connectorCounts: labelCounts(events.map((e) => e.connectorKind)),
    sharedSubjectEventCount: events.filter((e) => e.sharedSubjectCandidate)
      .length,
    bothCopularEventCount: events.filter((e) => e.copularPoles.length === 2)
      .length,
    questionEventCount: events.filter((e) => e.question).length,
    sameVoiceEventCount: events.filter((e) => e.sameVoice === true).length,
    differentVoiceEventCount: events.filter((e) => e.sameVoice === false)
      .length,
    unlabelledVoiceEventCount: events.filter((e) => e.sameVoice === null)
      .length,
    sameStanzaEventCount: events.filter((e) => e.sameStanza).length,
    pairEventCounts: labelCounts(events.map((e) => e.pairId)),
    events: events.slice(0, MAX_PARADOX_EVENTS_LISTED),
    omittedEventCount: Math.max(0, events.length - MAX_PARADOX_EVENTS_LISTED),
    notes,
  };
}

export function analyzeParadoxAssertions(
  input: ParadoxDepthTextInput,
): ParadoxAssertionsResult {
  return assertionsFrom(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Self-negation and reversal                                          */
/* ------------------------------------------------------------------ */

export interface ParadoxWordContradiction {
  /** The content word, gathered by form family. */
  word: string;
  affirmedCount: number;
  negatedCount: number;
  affirmedLineIndices: readonly number[];
  negatedLineIndices: readonly number[];
  /** Closest affirmed and negated standings, in written lines. */
  closestLineDistance: number;
  sameLine: boolean;
  voices: readonly string[];
}

export interface ParadoxSelfReference {
  writtenIndex: number;
  lineIndex: number;
  lineText: string;
  phrases: readonly string[];
  falsehoodMarkers: readonly string[];
  negationWords: readonly string[];
  /** Falsehood or negation wording stands in the same line. */
  deniesItself: boolean;
}

export interface ParadoxSetPhraseOccurrence {
  phrase: string;
  writtenIndex: number;
  lineIndex: number;
  lineText: string;
}

export interface ParadoxPairReversal {
  pairId: string;
  poleSequence: readonly ParadoxPoleId[];
  orderTransitionCount: number;
  poleReturnCount: number;
  firstPole: ParadoxPoleId | null;
  lastPole: ParadoxPoleId | null;
  /** Pole order of each event of this pair, in event order. */
  eventPoleOrders: readonly ParadoxPoleOrder[];
  eventOrderTransitionCount: number;
  transformationEventCount: number;
  throughEventCount: number;
}

export interface ParadoxSelfNegationResult {
  version: string;
  writtenLineCount: number;
  wordContradictionCount: number;
  wordContradictions: readonly ParadoxWordContradiction[];
  omittedWordContradictionCount: number;
  selfReferenceCount: number;
  selfDenyingCount: number;
  selfReferences: readonly ParadoxSelfReference[];
  setPhraseOccurrenceCount: number;
  setPhrasesPresent: readonly string[];
  setPhraseOccurrences: readonly ParadoxSetPhraseOccurrence[];
  pairReversals: readonly ParadoxPairReversal[];
  pairsWithReturnCount: number;
  transformationEventCount: number;
  throughEventCount: number;
  notes: readonly string[];
}

function selfNegationFrom(parsed: ParsedInput): ParadoxSelfNegationResult {
  interface Standing {
    writtenIndex: number;
    lineIndex: number;
    negated: boolean;
    voice: string | null;
  }
  const standingsByWord = new Map<string, Standing[]>();
  for (const line of parsed.lines) {
    for (const token of line.tokens) {
      const key = contentKey(token);
      if (!key) continue;
      const standings = standingsByWord.get(key) ?? [];
      standings.push({
        writtenIndex: line.writtenIndex,
        lineIndex: line.lineIndex,
        negated: negatedAt(line, token.tokenIndex, token.tokenIndex),
        voice: line.voice,
      });
      standingsByWord.set(key, standings);
    }
  }
  const contradictions: ParadoxWordContradiction[] = [];
  for (const [word, standings] of standingsByWord) {
    const affirmed = standings.filter((s) => !s.negated);
    const negated = standings.filter((s) => s.negated);
    if (affirmed.length === 0 || negated.length === 0) continue;
    let closest = Number.POSITIVE_INFINITY;
    for (const a of affirmed) {
      for (const n of negated) {
        closest = Math.min(
          closest,
          Math.abs(a.writtenIndex - n.writtenIndex),
        );
      }
    }
    if (closest > parsed.options.lineWindow) continue;
    contradictions.push({
      word,
      affirmedCount: affirmed.length,
      negatedCount: negated.length,
      affirmedLineIndices: distinctInOrder(affirmed.map((s) => s.lineIndex)),
      negatedLineIndices: distinctInOrder(negated.map((s) => s.lineIndex)),
      closestLineDistance: closest,
      sameLine: closest === 0,
      voices: distinctInOrder(
        standings
          .map((s) => s.voice)
          .filter((voice): voice is string => voice !== null),
      ),
    });
  }
  contradictions.sort(
    (x, y) =>
      x.closestLineDistance - y.closestLineDistance ||
      y.affirmedCount + y.negatedCount - (x.affirmedCount + x.negatedCount) ||
      x.word.localeCompare(y.word),
  );

  const selfReferences: ParadoxSelfReference[] = [];
  const setPhraseOccurrences: ParadoxSetPhraseOccurrence[] = [];
  for (const line of parsed.lines) {
    const phrases = markersInLine(line, SELF_REFERENCE_FORMS);
    if (phrases.length > 0) {
      const falsehoodMarkers = markersInLine(line, FALSEHOOD_FORMS);
      const negationWords = distinctInOrder(
        line.tokens
          .map((token) => token.normalized)
          .filter((word) => isNegationToken(word)),
      );
      selfReferences.push({
        writtenIndex: line.writtenIndex,
        lineIndex: line.lineIndex,
        lineText: line.text,
        phrases,
        falsehoodMarkers,
        negationWords,
        deniesItself:
          falsehoodMarkers.length > 0 || negationWords.length > 0,
      });
    }
    for (const phrase of markersInLine(line, SET_PHRASE_FORMS)) {
      setPhraseOccurrences.push({
        phrase,
        writtenIndex: line.writtenIndex,
        lineIndex: line.lineIndex,
        lineText: line.text,
      });
    }
  }

  const pairReversals: ParadoxPairReversal[] = bothPolesSummaries(parsed).map(
    (summary) => {
      const pairEvents = parsed.events.filter(
        (event) => event.pairId === summary.pairId,
      );
      const eventPoleOrders = pairEvents.map((event) => event.poleOrder);
      let eventOrderTransitionCount = 0;
      for (let i = 1; i < eventPoleOrders.length; i++) {
        if (eventPoleOrders[i] !== eventPoleOrders[i - 1]) {
          eventOrderTransitionCount++;
        }
      }
      return {
        pairId: summary.pairId,
        poleSequence: summary.poleSequence,
        orderTransitionCount: summary.orderTransitionCount,
        poleReturnCount: summary.poleReturnCount,
        firstPole: summary.poleSequence[0] ?? null,
        lastPole:
          summary.poleSequence[summary.poleSequence.length - 1] ?? null,
        eventPoleOrders,
        eventOrderTransitionCount,
        transformationEventCount: pairEvents.filter(
          (event) => event.transformationMarkers.length > 0,
        ).length,
        throughEventCount: pairEvents.filter(
          (event) => event.throughMarkers.length > 0,
        ).length,
      };
    },
  );

  const notes = baseNotes(parsed);
  if (contradictions.length > 0) {
    notes.push(
      "A word affirmed and negated in neighbouring lines may mark a change of mind, a correction, or two speakers; the lines and voices beside each word are the evidence, not a settlement.",
    );
  }
  return {
    version: PARADOX_DEPTH_VERSION,
    writtenLineCount: parsed.lines.length,
    wordContradictionCount: contradictions.length,
    wordContradictions: contradictions.slice(0, MAX_PARADOX_EVENTS_LISTED),
    omittedWordContradictionCount: Math.max(
      0,
      contradictions.length - MAX_PARADOX_EVENTS_LISTED,
    ),
    selfReferenceCount: selfReferences.length,
    selfDenyingCount: selfReferences.filter((r) => r.deniesItself).length,
    selfReferences: selfReferences.slice(0, MAX_PARADOX_EVENTS_LISTED),
    setPhraseOccurrenceCount: setPhraseOccurrences.length,
    setPhrasesPresent: distinctInOrder(
      setPhraseOccurrences.map((o) => o.phrase),
    ),
    setPhraseOccurrences: setPhraseOccurrences.slice(
      0,
      MAX_PARADOX_EVENTS_LISTED,
    ),
    pairReversals: pairReversals.slice(0, MAX_PARADOX_PAIRS_LISTED),
    pairsWithReturnCount: pairReversals.filter((r) => r.poleReturnCount > 0)
      .length,
    transformationEventCount: parsed.events.filter(
      (event) => event.transformationMarkers.length > 0,
    ).length,
    throughEventCount: parsed.events.filter(
      (event) => event.throughMarkers.length > 0,
    ).length,
    notes,
  };
}

export function analyzeParadoxSelfNegation(
  input: ParadoxDepthTextInput,
): ParadoxSelfNegationResult {
  return selfNegationFrom(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Framing and resolution                                              */
/* ------------------------------------------------------------------ */

export interface ParadoxFramingResult {
  version: string;
  writtenLineCount: number;
  eventCount: number;
  framingCounts: readonly ParadoxLabelCount[];
  mysteryMarkerCounts: readonly ParadoxLabelCount[];
  heldBothMarkerCounts: readonly ParadoxLabelCount[];
  explanationMarkerCounts: readonly ParadoxLabelCount[];
  concessionMarkerCounts: readonly ParadoxLabelCount[];
  /** Events with explanation wording in the event lines. */
  explainedInEventCount: number;
  /** Events explanation wording reaches in the following window. */
  explanationAfterEventCount: number;
  /** Events explanation wording precedes within the window. */
  explanationBeforeEventCount: number;
  /** Events no explanation wording reaches. */
  leftStandingEventCount: number;
  leftStandingShare: number;
  questionedEventCount: number;
  events: readonly ParadoxEvent[];
  omittedEventCount: number;
  notes: readonly string[];
}

function framingFrom(parsed: ParsedInput): ParadoxFramingResult {
  const events = parsed.events;
  const notes = baseNotes(parsed);
  if (events.length > 0) {
    notes.push(
      "Explanation wording near an event may explain something else, and a tension can be settled by an image or a scene change no marker list sees; framing names the wording present.",
    );
  }
  const leftStanding = events.filter((e) => e.leftStanding).length;
  return {
    version: PARADOX_DEPTH_VERSION,
    writtenLineCount: parsed.lines.length,
    eventCount: events.length,
    framingCounts: labelCounts(events.map((e) => e.framingKind)),
    mysteryMarkerCounts: labelCounts(events.flatMap((e) => e.mysteryMarkers)),
    heldBothMarkerCounts: labelCounts(
      events.flatMap((e) => e.heldBothMarkers),
    ),
    explanationMarkerCounts: labelCounts(
      events.flatMap((e) => e.explanationMarkers),
    ),
    concessionMarkerCounts: labelCounts(
      events.flatMap((e) => e.concessionMarkers),
    ),
    explainedInEventCount: events.filter(
      (e) => e.explanationMarkers.length > 0,
    ).length,
    explanationAfterEventCount: events.filter(
      (e) => e.explanationAfterMarkers.length > 0,
    ).length,
    explanationBeforeEventCount: events.filter(
      (e) => e.explanationBeforeMarkers.length > 0,
    ).length,
    leftStandingEventCount: leftStanding,
    leftStandingShare: share(leftStanding, events.length),
    questionedEventCount: events.filter((e) => e.question).length,
    events: events.slice(0, MAX_PARADOX_EVENTS_LISTED),
    omittedEventCount: Math.max(0, events.length - MAX_PARADOX_EVENTS_LISTED),
    notes,
  };
}

export function analyzeParadoxFraming(
  input: ParadoxDepthTextInput,
): ParadoxFramingResult {
  return framingFrom(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Declared paradoxes                                                  */
/* ------------------------------------------------------------------ */

export type DeclaredParadoxStatus =
  | "both-poles-present"
  | "one-pole-only"
  | "absent";

export interface DeclaredParadoxReading {
  name: string;
  subject: string | null;
  poleAFormTexts: readonly string[];
  poleBFormTexts: readonly string[];
  status: DeclaredParadoxStatus;
  poleACount: number;
  poleBCount: number;
  poleALineIndices: readonly number[];
  poleBLineIndices: readonly number[];
  meetingCount: number;
  sameLineMeetingCount: number;
  neighbouringMeetingCount: number;
  meetingWrittenIndices: readonly number[];
  subjectOccurrenceCount: number;
  /** Subject standings inside the lines where the poles meet. */
  subjectNearMeetingCount: number;
  subjectLineIndices: readonly number[];
  omittedFormCount: number;
}

export interface ParadoxDeclaredResult {
  version: string;
  writtenLineCount: number;
  declaredCount: number;
  omittedDeclaredCount: number;
  readings: readonly DeclaredParadoxReading[];
  absentDeclaredNames: readonly string[];
  onePoleDeclaredNames: readonly string[];
  /** Both-poles pairs whose wordings meet no declared wording. */
  undeclaredCandidatePairIds: readonly string[];
  undeclaredCandidateCount: number;
  notes: readonly string[];
}

function declaredFrom(parsed: ParsedInput): ParadoxDeclaredResult {
  const readings: DeclaredParadoxReading[] = parsed.declared.map(
    (declared) => {
      const poleA = findFormPositions(parsed.lines, declared.poleAForms);
      const poleB = findFormPositions(parsed.lines, declared.poleBForms);
      const polesByLine = new Map<number, Set<ParadoxPoleId>>();
      for (const position of poleA) {
        const poles = polesByLine.get(position.writtenIndex) ?? new Set();
        poles.add("a");
        polesByLine.set(position.writtenIndex, poles);
      }
      for (const position of poleB) {
        const poles = polesByLine.get(position.writtenIndex) ?? new Set();
        poles.add("b");
        polesByLine.set(position.writtenIndex, poles);
      }
      const meetingWritten = new Set<number>();
      let sameLineMeetingCount = 0;
      let neighbouringMeetingCount = 0;
      for (const [writtenIndex, poles] of polesByLine) {
        if (poles.size === 2) {
          sameLineMeetingCount++;
          meetingWritten.add(writtenIndex);
        }
      }
      if (parsed.options.lineWindow > 0) {
        for (let i = 0; i < parsed.lines.length; i++) {
          const polesI = polesByLine.get(i);
          if (!polesI || polesI.size === 2) continue;
          for (
            let j = i + 1;
            j <= Math.min(
              parsed.lines.length - 1,
              i + parsed.options.lineWindow,
            );
            j++
          ) {
            const polesJ = polesByLine.get(j);
            if (!polesJ || polesJ.size === 2) continue;
            const split =
              (polesI.has("a") && polesJ.has("b")) ||
              (polesI.has("b") && polesJ.has("a"));
            if (split) {
              neighbouringMeetingCount++;
              meetingWritten.add(i);
              meetingWritten.add(j);
            }
          }
        }
      }
      const subjectPositions =
        declared.subjectWords.length > 0
          ? findFormPositions(parsed.lines, [declared.subjectWords])
          : [];
      const status: DeclaredParadoxStatus =
        poleA.length > 0 && poleB.length > 0
          ? "both-poles-present"
          : poleA.length + poleB.length > 0
            ? "one-pole-only"
            : "absent";
      return {
        name: declared.name,
        subject: declared.subject,
        poleAFormTexts: declared.poleAFormTexts,
        poleBFormTexts: declared.poleBFormTexts,
        status,
        poleACount: poleA.length,
        poleBCount: poleB.length,
        poleALineIndices: distinctInOrder(poleA.map((p) => p.lineIndex)),
        poleBLineIndices: distinctInOrder(poleB.map((p) => p.lineIndex)),
        meetingCount: sameLineMeetingCount + neighbouringMeetingCount,
        sameLineMeetingCount,
        neighbouringMeetingCount,
        meetingWrittenIndices: [...meetingWritten].sort((x, y) => x - y),
        subjectOccurrenceCount: subjectPositions.length,
        subjectNearMeetingCount: subjectPositions.filter((position) =>
          meetingWritten.has(position.writtenIndex),
        ).length,
        subjectLineIndices: distinctInOrder(
          subjectPositions.map((p) => p.lineIndex),
        ),
        omittedFormCount: declared.omittedFormCount,
      };
    },
  );

  const declaredFormTexts = new Set(
    parsed.declared.flatMap((declared) => [
      ...declared.poleAFormTexts,
      ...declared.poleBFormTexts,
    ]),
  );
  const undeclared = bothPolesSummaries(parsed).filter((summary) => {
    const pair = parsed.pairs.find((entry) => entry.id === summary.pairId);
    if (!pair) return false;
    const formTexts = [...pair.poleAForms, ...pair.poleBForms].map((form) =>
      normalizeParadoxWords(form).join(" "),
    );
    return !formTexts.some((formText) => declaredFormTexts.has(formText));
  });

  const notes = baseNotes(parsed);
  if (parsed.declared.length === 0) {
    notes.push(
      "No paradoxes were declared for this reading, so the declared reading is empty and every both-poles pair stands as a catalogued candidate.",
    );
  }
  const absent = readings.filter((r) => r.status === "absent");
  if (absent.length > 0) {
    notes.push(
      `${absent.length} declared ${plural(absent.length, "paradox")} ${absent.length === 1 ? "is" : "are"} absent at the stated wording. That absence describes the wording, not the intention: the tension may be carried in other words or in scene alone.`,
    );
  }
  return {
    version: PARADOX_DEPTH_VERSION,
    writtenLineCount: parsed.lines.length,
    declaredCount: readings.length,
    omittedDeclaredCount: parsed.omittedDeclaredCount,
    readings,
    absentDeclaredNames: absent.map((r) => r.name),
    onePoleDeclaredNames: readings
      .filter((r) => r.status === "one-pole-only")
      .map((r) => r.name),
    undeclaredCandidatePairIds: undeclared.map((s) => s.pairId),
    undeclaredCandidateCount: undeclared.length,
    notes,
  };
}

export function analyzeDeclaredParadoxes(
  input: ParadoxDepthTextInput,
): ParadoxDeclaredResult {
  return declaredFrom(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* System and development                                              */
/* ------------------------------------------------------------------ */

export interface ParadoxPairMeeting {
  pairIds: readonly [string, string];
  /** Written lines where both pairs stand. */
  count: number;
  lineIndices: readonly number[];
}

export interface ParadoxPairGroup {
  pairIds: readonly string[];
  size: number;
}

export interface ParadoxDomainMeeting {
  domains: readonly [ParadoxDomainId, ParadoxDomainId];
  count: number;
}

export interface ParadoxCrowdedLine {
  writtenIndex: number;
  lineIndex: number;
  lineText: string;
  pairCount: number;
  pairIds: readonly string[];
}

export interface ParadoxThirdCount {
  third: ParadoxThirdId;
  eventCount: number;
  pairCount: number;
  occurrenceCount: number;
}

export interface ParadoxLabelProfile {
  label: string;
  writtenLineCount: number;
  eventCount: number;
  pairIds: readonly string[];
}

export interface ParadoxSystemResult {
  version: string;
  writtenLineCount: number;
  bothPolesPairCount: number;
  consideredPairCount: number;
  omittedFromNetworkCount: number;
  meetings: readonly ParadoxPairMeeting[];
  meetingCount: number;
  neverMeetingPairCount: number;
  isolatedPairIds: readonly string[];
  groups: readonly ParadoxPairGroup[];
  domainMeetings: readonly ParadoxDomainMeeting[];
  crowdedLine: ParadoxCrowdedLine | null;
  thirds: readonly ParadoxThirdCount[];
  firstHalfDomainCounts: readonly ParadoxLabelCount[];
  secondHalfDomainCounts: readonly ParadoxLabelCount[];
  stanzaCount: number;
  stanzasWithEventCount: number;
  stanzaEventShare: number;
  voiceProfiles: readonly ParadoxLabelProfile[];
  sectionProfiles: readonly ParadoxLabelProfile[];
  unlabelledVoiceLineCount: number;
  unlabelledSectionLineCount: number;
  notes: readonly string[];
}

function labelProfiles(
  parsed: ParsedInput,
  labelOf: (line: ParadoxWrittenLine) => string | null,
  eventLabels: (event: ParadoxEvent) => readonly string[],
): ParadoxLabelProfile[] {
  const labels = distinctInOrder(
    parsed.lines
      .map(labelOf)
      .filter((label): label is string => label !== null),
  );
  return labels
    .map((label) => ({
      label,
      writtenLineCount: parsed.lines.filter(
        (line) => labelOf(line) === label,
      ).length,
      eventCount: parsed.events.filter((event) =>
        eventLabels(event).includes(label),
      ).length,
      pairIds: distinctInOrder(
        parsed.occurrences
          .filter((occurrence) => {
            const line = parsed.lines[occurrence.writtenIndex];
            return line !== undefined && labelOf(line) === label;
          })
          .map((occurrence) => occurrence.pairId),
      ),
    }))
    .slice(0, MAX_PARADOX_GROUPS_LISTED);
}

function systemFrom(parsed: ParsedInput): ParadoxSystemResult {
  const summaries = bothPolesSummaries(parsed);
  const considered = summaries.slice(0, MAX_PARADOX_NETWORK_PAIRS);
  const consideredIds = considered.map((s) => s.pairId);
  const linesByPair = new Map<string, Set<number>>();
  for (const summary of considered) {
    linesByPair.set(
      summary.pairId,
      new Set(
        (parsed.occurrencesByPair.get(summary.pairId) ?? []).map(
          (o) => o.writtenIndex,
        ),
      ),
    );
  }
  const meetings: ParadoxPairMeeting[] = [];
  const neighbours = new Map<string, Set<string>>(
    consideredIds.map((id) => [id, new Set<string>()]),
  );
  for (let i = 0; i < consideredIds.length; i++) {
    for (let j = i + 1; j < consideredIds.length; j++) {
      const first = linesByPair.get(consideredIds[i]) ?? new Set();
      const second = linesByPair.get(consideredIds[j]) ?? new Set();
      const shared = [...first].filter((written) => second.has(written));
      if (shared.length === 0) continue;
      meetings.push({
        pairIds: [consideredIds[i], consideredIds[j]],
        count: shared.length,
        lineIndices: shared
          .sort((x, y) => x - y)
          .map((written) => parsed.lines[written].lineIndex),
      });
      neighbours.get(consideredIds[i])?.add(consideredIds[j]);
      neighbours.get(consideredIds[j])?.add(consideredIds[i]);
    }
  }
  meetings.sort(
    (x, y) =>
      y.count - x.count ||
      x.pairIds[0].localeCompare(y.pairIds[0]) ||
      x.pairIds[1].localeCompare(y.pairIds[1]),
  );
  const isolatedPairIds = consideredIds.filter(
    (id) => (neighbours.get(id)?.size ?? 0) === 0,
  );
  const visited = new Set<string>();
  const groups: ParadoxPairGroup[] = [];
  for (const id of consideredIds) {
    if (visited.has(id)) continue;
    const component: string[] = [];
    const queue = [id];
    visited.add(id);
    while (queue.length > 0) {
      const current = queue.shift() as string;
      component.push(current);
      for (const next of neighbours.get(current) ?? []) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
    if (component.length >= 2) {
      const ordered = consideredIds.filter((entry) =>
        component.includes(entry),
      );
      groups.push({ pairIds: ordered, size: ordered.length });
    }
  }
  groups.sort((x, y) => y.size - x.size);

  const domainOf = new Map(
    parsed.pairs.map((pair) => [pair.id, pair.domain]),
  );
  const domainMeetingCounts = new Map<string, ParadoxDomainMeeting>();
  for (const meeting of meetings) {
    const first = domainOf.get(meeting.pairIds[0]);
    const second = domainOf.get(meeting.pairIds[1]);
    if (!first || !second) continue;
    const domains = [first, second].sort() as [
      ParadoxDomainId,
      ParadoxDomainId,
    ];
    const key = domains.join(":");
    const existing = domainMeetingCounts.get(key);
    if (existing) {
      domainMeetingCounts.set(key, {
        domains,
        count: existing.count + meeting.count,
      });
    } else {
      domainMeetingCounts.set(key, { domains, count: meeting.count });
    }
  }

  let crowdedLine: ParadoxCrowdedLine | null = null;
  for (const line of parsed.lines) {
    const pairIds = distinctInOrder(
      parsed.occurrences
        .filter(
          (o) =>
            o.writtenIndex === line.writtenIndex &&
            consideredIds.includes(o.pairId),
        )
        .map((o) => o.pairId),
    );
    if (pairIds.length === 0) continue;
    if (!crowdedLine || pairIds.length > crowdedLine.pairCount) {
      crowdedLine = {
        writtenIndex: line.writtenIndex,
        lineIndex: line.lineIndex,
        lineText: line.text,
        pairCount: pairIds.length,
        pairIds,
      };
    }
  }

  const thirds: ParadoxThirdCount[] = PARADOX_THIRD_IDS.map((third) => {
    const occurrencesInThird = parsed.occurrences.filter(
      (o) => thirdOf(o.writtenIndex, parsed.lines.length) === third,
    );
    return {
      third,
      eventCount: parsed.events.filter(
        (event) =>
          thirdOf(event.writtenIndices[0], parsed.lines.length) === third,
      ).length,
      pairCount: distinctInOrder(occurrencesInThird.map((o) => o.pairId))
        .length,
      occurrenceCount: occurrencesInThird.length,
    };
  });
  const halfDomainCounts = (second: boolean): ParadoxLabelCount[] => {
    const midpoint = Math.floor(parsed.lines.length / 2);
    return labelCounts(
      parsed.occurrences
        .filter((o) =>
          second ? o.writtenIndex >= midpoint : o.writtenIndex < midpoint,
        )
        .map((o) => domainOf.get(o.pairId) ?? "writer-added"),
    );
  };
  const stanzasWithEvents = distinctInOrder(
    parsed.events.flatMap((event) => event.stanzaIndices),
  ).length;

  const notes = baseNotes(parsed);
  if (summaries.length > MAX_PARADOX_NETWORK_PAIRS) {
    notes.push(
      `Meetings and groups describe the first ${MAX_PARADOX_NETWORK_PAIRS} both-poles pairs in listing order; ${summaries.length - MAX_PARADOX_NETWORK_PAIRS} further pairs are counted in the inventory and left out of the system reading.`,
    );
  }
  if (meetings.length > 0) {
    notes.push(
      "Two pairs sharing a line stand in the same place; whether their tensions touch each other is the writer's reading.",
    );
  }
  return {
    version: PARADOX_DEPTH_VERSION,
    writtenLineCount: parsed.lines.length,
    bothPolesPairCount: summaries.length,
    consideredPairCount: considered.length,
    omittedFromNetworkCount: Math.max(
      0,
      summaries.length - MAX_PARADOX_NETWORK_PAIRS,
    ),
    meetings: meetings.slice(0, MAX_PARADOX_MEETINGS_LISTED),
    meetingCount: meetings.length,
    neverMeetingPairCount:
      (considered.length * (considered.length - 1)) / 2 - meetings.length,
    isolatedPairIds,
    groups,
    domainMeetings: [...domainMeetingCounts.values()].sort(
      (x, y) => y.count - x.count,
    ),
    crowdedLine,
    thirds,
    firstHalfDomainCounts: halfDomainCounts(false),
    secondHalfDomainCounts: halfDomainCounts(true),
    stanzaCount: parsed.stanzaCount,
    stanzasWithEventCount: stanzasWithEvents,
    stanzaEventShare: share(stanzasWithEvents, parsed.stanzaCount),
    voiceProfiles: labelProfiles(
      parsed,
      (line) => line.voice,
      (event) => event.voices,
    ),
    sectionProfiles: labelProfiles(
      parsed,
      (line) => line.section,
      (event) => event.sections,
    ),
    unlabelledVoiceLineCount: parsed.lines.filter(
      (line) => line.voice === null,
    ).length,
    unlabelledSectionLineCount: parsed.lines.filter(
      (line) => line.section === null,
    ).length,
    notes,
  };
}

export function analyzeParadoxSystem(
  input: ParadoxDepthTextInput,
): ParadoxSystemResult {
  return systemFrom(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Named shapes                                                        */
/* ------------------------------------------------------------------ */

export type ParadoxShapeId =
  | "single-both-poles"
  | "returning-paradox"
  | "frame-paradox"
  | "late-arriving-paradox"
  | "crowded-oppositions"
  | "reversal"
  | "self-negating"
  | "neither-nor"
  | "both-and"
  | "explained-paradox"
  | "left-standing"
  | "declared-absent"
  | "undeclared-candidate";

export interface ParadoxShapeDefinition {
  id: ParadoxShapeId;
  name: string;
  tradition: string;
  definition: string;
  limits: string;
  provenance: Provenance;
}

const SHAPE_PROVENANCE: Provenance = {
  ...ORIGINAL_PROVENANCE,
  version: PARADOX_DEPTH_VERSION,
  note: "Original authored operational definitions of standard paradox architectures; no examples copied from any text.",
};

function shape(
  partial: Omit<ParadoxShapeDefinition, "provenance">,
): ParadoxShapeDefinition {
  return { ...partial, provenance: SHAPE_PROVENANCE };
}

export const PARADOX_SHAPES: readonly ParadoxShapeDefinition[] = [
  shape({
    id: "single-both-poles",
    name: "Single both-poles line",
    tradition: "the epigram and the riddle: one held contradiction carrying a whole piece",
    definition: "Exactly one both-poles event stands in the piece, and both of its poles are affirmed.",
    limits: "One event at the catalog's wording; a second paradox carried in other words would not be counted against the shape.",
  }),
  shape({
    id: "returning-paradox",
    name: "Returning paradox",
    tradition: "refrain and motif practice: a tension the piece keeps coming back to",
    definition: "One pair carries two or more both-poles events. One match per such pair.",
    limits: "Returns are counted at the stated line window; poles meeting further apart read as inventory, not as events.",
  }),
  shape({
    id: "frame-paradox",
    name: "Frame paradox",
    tradition: "ring composition: an opening tension answered, or reopened, at the close",
    definition: "One pair carries an event covering the first written line and a distinct event covering the last written line.",
    limits: "The frame is positional. Whether the closing event answers the opening one or merely repeats it is the writer's reading.",
  }),
  shape({
    id: "late-arriving-paradox",
    name: "Late-arriving paradox",
    tradition: "the turn and the volta: the contradiction withheld until the piece is nearly done",
    definition: "A pair's first occurrence and first event both stand in the final third of the written lines.",
    limits: "Thirds follow written-line position, so a long final section can make an early-feeling arrival read as late.",
  }),
  shape({
    id: "crowded-oppositions",
    name: "Crowded oppositions",
    tradition: "the catalogue of contraries: several tensions stacked in one breath",
    definition: "One written line carries occurrences of three or more both-poles pairs. One match per such line.",
    limits: "Standing in one line is not the same as interacting; the pairs may be a list rather than a knot.",
  }),
  shape({
    id: "reversal",
    name: "Reversal",
    tradition: "the turning figure: the pole that led gives way, then returns",
    definition: "A pair's compressed pole sequence returns to a pole it had left, as in a, b, a.",
    limits: "Order follows occurrence position. A return can mark two scenes rather than one subject turning.",
  }),
  shape({
    id: "self-negating",
    name: "Self-negating word",
    tradition: "the liar-shape at word scale: a statement arguing with itself",
    definition: "A content word stands affirmed and negated within the stated neighbouring window. One match per such word.",
    limits: "A correction, a change of mind, or two speakers wear the same wording; voices and lines stand beside the match.",
  }),
  shape({
    id: "neither-nor",
    name: "Neither-nor refusal",
    tradition: "apophatic and koan practice: both poles refused rather than held",
    definition: "A both-poles event joined by neither … nor wording.",
    limits: "The connector is observed; whether the refusal opens a third place or simply declines both is the reading.",
  }),
  shape({
    id: "both-and",
    name: "Both-and holding",
    tradition: "dialectical and devotional practice: both poles claimed together, explicitly",
    definition: "A both-poles event joined by both … and wording.",
    limits: "The wording claims togetherness; whether the poles belong to one subject remains the writer's knowledge.",
  }),
  shape({
    id: "explained-paradox",
    name: "Explained paradox",
    tradition: "sermon and essay practice: the tension stated, then reasoned through",
    definition: "A both-poles event with explanation wording in its own lines.",
    limits: "The explanation wording may reason about something else; the match names its presence, not its target.",
  }),
  shape({
    id: "left-standing",
    name: "Paradox left standing",
    tradition: "koan and lyric practice: the contradiction offered without comment",
    definition: "A both-affirmed event with no explanation wording in its lines or in the following resolution window.",
    limits: "An image, a scene change, or a silence can settle a tension without explanation wording; left standing describes the wording only.",
  }),
  shape({
    id: "declared-absent",
    name: "Declared paradox absent",
    tradition: "the stated design read against the draft",
    definition: "A declared paradox whose poles never meet in one line or across the neighbouring window at the stated wording.",
    limits: "Absence is at the stated wording. The tension may be present in other words, or in structure alone.",
  }),
  shape({
    id: "undeclared-candidate",
    name: "Candidate nobody declared",
    tradition: "the draft read back against the stated design",
    definition: "At least one paradox is declared, and at least one both-poles pair's wordings meet no declared wording. One match listing the pairs.",
    limits: "An undeclared candidate may be plain contrast, or a paradox the writer carries without naming; the match lists it for recognition, not correction.",
  }),
];

export const PARADOX_SHAPE_IDS: readonly ParadoxShapeId[] =
  PARADOX_SHAPES.map((entry) => entry.id);

export function getParadoxShape(id: string): ParadoxShapeDefinition | null {
  return PARADOX_SHAPES.find((entry) => entry.id === id) ?? null;
}

export interface ParadoxShapeMatch {
  shapeId: ParadoxShapeId;
  pairIds: readonly string[];
  writtenIndices: readonly number[];
  evidence: string;
}

export interface ParadoxShapesResult {
  version: string;
  writtenLineCount: number;
  matches: readonly ParadoxShapeMatch[];
  matchCount: number;
  omittedMatchCount: number;
  matchedShapeIds: readonly ParadoxShapeId[];
  notes: readonly string[];
}

const MAX_MATCHES_PER_SHAPE = 24;

function shapesFrom(
  parsed: ParsedInput,
  selfNegation: ParadoxSelfNegationResult,
  declared: ParadoxDeclaredResult,
  system: ParadoxSystemResult,
): ParadoxShapesResult {
  const matches: ParadoxShapeMatch[] = [];
  let omittedMatchCount = 0;
  const add = (match: ParadoxShapeMatch): void => {
    const sameShape = matches.filter((m) => m.shapeId === match.shapeId);
    if (sameShape.length >= MAX_MATCHES_PER_SHAPE) {
      omittedMatchCount++;
      return;
    }
    matches.push(match);
  };
  const summaries = bothPolesSummaries(parsed);
  const events = parsed.events;
  const lastWritten = parsed.lines.length - 1;

  if (events.length === 1 && events[0].polarity === "both-affirmed") {
    add({
      shapeId: "single-both-poles",
      pairIds: [events[0].pairId],
      writtenIndices: events[0].writtenIndices,
      evidence: `One both-poles event stands in the piece: ${events[0].pairId}, both poles affirmed.`,
    });
  }
  for (const summary of summaries) {
    const pairEvents = events.filter((e) => e.pairId === summary.pairId);
    if (pairEvents.length >= 2) {
      add({
        shapeId: "returning-paradox",
        pairIds: [summary.pairId],
        writtenIndices: distinctInOrder(
          pairEvents.flatMap((e) => e.writtenIndices),
        ),
        evidence: `${summary.name} carries ${pairEvents.length} both-poles events.`,
      });
    }
    const opening = pairEvents.filter((e) => e.writtenIndices.includes(0));
    const closing = pairEvents.filter((e) =>
      e.writtenIndices.includes(lastWritten),
    );
    if (
      parsed.lines.length > 1 &&
      opening.length > 0 &&
      closing.some((event) => !opening.includes(event))
    ) {
      add({
        shapeId: "frame-paradox",
        pairIds: [summary.pairId],
        writtenIndices: [0, lastWritten],
        evidence: `${summary.name} stands in an event on the first written line and again in a distinct event on the last.`,
      });
    }
    if (
      summary.firstWrittenIndex !== null &&
      thirdOf(summary.firstWrittenIndex, parsed.lines.length) === "end" &&
      pairEvents.length > 0 &&
      thirdOf(pairEvents[0].writtenIndices[0], parsed.lines.length) === "end"
    ) {
      add({
        shapeId: "late-arriving-paradox",
        pairIds: [summary.pairId],
        writtenIndices: pairEvents[0].writtenIndices,
        evidence: `${summary.name} first stands, and first meets, in the final third of the written lines.`,
      });
    }
    if (summary.poleReturnCount > 0) {
      add({
        shapeId: "reversal",
        pairIds: [summary.pairId],
        writtenIndices: distinctInOrder(
          (parsed.occurrencesByPair.get(summary.pairId) ?? []).map(
            (o) => o.writtenIndex,
          ),
        ),
        evidence: `${summary.name} runs ${summary.poleSequence.join(", ")} across its occurrences, returning to a pole it had left.`,
      });
    }
  }
  for (const line of parsed.lines) {
    const pairIds = distinctInOrder(
      parsed.occurrences
        .filter(
          (o) =>
            o.writtenIndex === line.writtenIndex &&
            summaries.some((s) => s.pairId === o.pairId),
        )
        .map((o) => o.pairId),
    );
    if (pairIds.length >= 3) {
      add({
        shapeId: "crowded-oppositions",
        pairIds,
        writtenIndices: [line.writtenIndex],
        evidence: `${pairIds.length} both-poles pairs stand in written line ${line.writtenIndex + 1}: ${pairIds.join(", ")}.`,
      });
    }
  }
  for (const contradiction of selfNegation.wordContradictions) {
    add({
      shapeId: "self-negating",
      pairIds: [],
      writtenIndices: distinctInOrder([
        ...contradiction.affirmedLineIndices,
        ...contradiction.negatedLineIndices,
      ]),
      evidence: `"${contradiction.word}" stands affirmed and negated ${contradiction.sameLine ? "in the same line" : `within ${contradiction.closestLineDistance} written ${plural(contradiction.closestLineDistance, "line")}`}.`,
    });
  }
  for (const event of events) {
    if (event.connectorKind === "neither-nor") {
      add({
        shapeId: "neither-nor",
        pairIds: [event.pairId],
        writtenIndices: event.writtenIndices,
        evidence: `${event.pairId} is joined by neither … nor wording, polarity ${event.polarity}.`,
      });
    }
    if (event.connectorKind === "both-and") {
      add({
        shapeId: "both-and",
        pairIds: [event.pairId],
        writtenIndices: event.writtenIndices,
        evidence: `${event.pairId} is joined by both … and wording, polarity ${event.polarity}.`,
      });
    }
    if (event.framingKind === "explained") {
      add({
        shapeId: "explained-paradox",
        pairIds: [event.pairId],
        writtenIndices: event.writtenIndices,
        evidence: `${event.pairId} carries explanation wording in its event lines (${event.explanationMarkers.join(", ")}).`,
      });
    }
    if (event.leftStanding && event.polarity === "both-affirmed") {
      add({
        shapeId: "left-standing",
        pairIds: [event.pairId],
        writtenIndices: event.writtenIndices,
        evidence: `${event.pairId} stands both-affirmed with no explanation wording in its lines or the following window.`,
      });
    }
  }
  for (const reading of declared.readings) {
    if (reading.meetingCount === 0) {
      add({
        shapeId: "declared-absent",
        pairIds: [],
        writtenIndices: [],
        evidence: `The declared paradox "${reading.name}" never meets at its stated wording; its status is ${reading.status}.`,
      });
    }
  }
  if (
    declared.declaredCount > 0 &&
    declared.undeclaredCandidateCount > 0 &&
    system.bothPolesPairCount > 0
  ) {
    add({
      shapeId: "undeclared-candidate",
      pairIds: declared.undeclaredCandidatePairIds,
      writtenIndices: [],
      evidence: `${declared.undeclaredCandidateCount} both-poles ${plural(declared.undeclaredCandidateCount, "pair")} (${declared.undeclaredCandidatePairIds.join(", ")}) ${declared.undeclaredCandidateCount === 1 ? "meets" : "meet"} no declared wording.`,
    });
  }

  const shapeOrder = new Map(
    PARADOX_SHAPE_IDS.map((id, index) => [id, index]),
  );
  matches.sort(
    (x, y) =>
      (shapeOrder.get(x.shapeId) ?? 0) - (shapeOrder.get(y.shapeId) ?? 0) ||
      (x.writtenIndices[0] ?? 0) - (y.writtenIndices[0] ?? 0),
  );
  return {
    version: PARADOX_DEPTH_VERSION,
    writtenLineCount: parsed.lines.length,
    matches,
    matchCount: matches.length + omittedMatchCount,
    omittedMatchCount,
    matchedShapeIds: distinctInOrder(matches.map((m) => m.shapeId)),
    notes: baseNotes(parsed),
  };
}

export function analyzeParadoxShapes(
  input: ParadoxDepthTextInput,
): ParadoxShapesResult {
  const parsed = parseInput(input);
  return shapesFrom(
    parsed,
    selfNegationFrom(parsed),
    declaredFrom(parsed),
    systemFrom(parsed),
  );
}

/* ------------------------------------------------------------------ */
/* Aggregate                                                           */
/* ------------------------------------------------------------------ */

export interface ParadoxDepthAnalysis {
  version: string;
  inventory: ParadoxInventoryResult;
  assertions: ParadoxAssertionsResult;
  selfNegation: ParadoxSelfNegationResult;
  framing: ParadoxFramingResult;
  declared: ParadoxDeclaredResult;
  system: ParadoxSystemResult;
  shapes: ParadoxShapesResult;
  summary: readonly string[];
  notes: readonly string[];
  assumptions: readonly string[];
}

export const PARADOX_DEPTH_ASSUMPTIONS: readonly string[] = [
  "A both-poles event is a candidate whose evidence is observable wording: both pole wordings present, their polarity, their connector, and any shared subject word. Whether the poles belong to one subject at one time is the writer's reading.",
  "Negation and copular assertion are read from wording near the pole, not from a grammatical parse.",
  "The catalog is an authored starting vocabulary of contrary pairs. A contrary built from unlisted wordings is invisible until the writer adds the pair, and a listed word carries its pole in plain uses as well as paradoxical ones.",
  "Framing names the wording around an event. Explanation wording nearby may explain something else, and a tension can be settled without explanation wording at all.",
  "Unlabelled lines are never assigned a guessed voice or section, and tables follow occurrence count then first appearance, or first appearance alone.",
];

export function analyzeParadoxDepth(
  input: ParadoxDepthTextInput,
): ParadoxDepthAnalysis {
  const parsed = parseInput(input);
  const inventory = inventoryFrom(parsed);
  const assertions = assertionsFrom(parsed);
  const selfNegation = selfNegationFrom(parsed);
  const framing = framingFrom(parsed);
  const declared = declaredFrom(parsed);
  const system = systemFrom(parsed);
  const shapes = shapesFrom(parsed, selfNegation, declared, system);

  const summary: string[] = [];
  if (parsed.lines.length === 0) {
    summary.push("No written lines were supplied; the paradox reading is empty.");
  } else {
    summary.push(
      `${inventory.bothPolesPairCount} contrary ${plural(inventory.bothPolesPairCount, "pair")} ${inventory.bothPolesPairCount === 1 ? "stands" : "stand"} with both poles present across ${parsed.lines.length} written ${plural(parsed.lines.length, "line")}, and ${inventory.singlePolePairCount} ${plural(inventory.singlePolePairCount, "pair")} ${inventory.singlePolePairCount === 1 ? "stands" : "stand"} with one pole only.`,
    );
    const bothAffirmed = parsed.events.filter(
      (event) => event.polarity === "both-affirmed",
    ).length;
    summary.push(
      `${parsed.events.length} both-poles ${plural(parsed.events.length, "event")} ${parsed.events.length === 1 ? "stands" : "stand"} in one line or across neighbouring lines; ${bothAffirmed} of them ${bothAffirmed === 1 ? "asserts" : "assert"} both poles without negation wording on either side.`,
    );
    if (parsed.events.length > 0) {
      summary.push(
        `${framing.leftStandingEventCount} of ${parsed.events.length} ${plural(parsed.events.length, "event")} ${framing.leftStandingEventCount === 1 ? "is" : "are"} left standing with no explanation wording in the event lines or the following window, and ${framing.explainedInEventCount} ${framing.explainedInEventCount === 1 ? "carries" : "carry"} explanation wording in the event itself.`,
      );
    }
    if (selfNegation.wordContradictionCount > 0) {
      summary.push(
        `${selfNegation.wordContradictionCount} content ${plural(selfNegation.wordContradictionCount, "word")} ${selfNegation.wordContradictionCount === 1 ? "stands" : "stand"} affirmed and negated within neighbouring lines.`,
      );
    }
    if (declared.declaredCount > 0) {
      summary.push(
        `${declared.declaredCount} declared ${plural(declared.declaredCount, "paradox")} ${declared.declaredCount === 1 ? "was" : "were"} read against the page; ${declared.undeclaredCandidateCount} both-poles ${plural(declared.undeclaredCandidateCount, "pair")} ${declared.undeclaredCandidateCount === 1 ? "meets" : "meet"} no declared wording.`,
      );
    }
    if (shapes.matchedShapeIds.length > 0) {
      summary.push(
        `Named shapes matched: ${shapes.matchedShapeIds.join(", ")}. Each match lists the pairs and lines that satisfy its stated rule.`,
      );
    }
  }

  const notes = distinctInOrder([
    ...inventory.notes,
    ...assertions.notes,
    ...selfNegation.notes,
    ...framing.notes,
    ...declared.notes,
    ...system.notes,
    ...shapes.notes,
  ]);
  return {
    version: PARADOX_DEPTH_VERSION,
    inventory,
    assertions,
    selfNegation,
    framing,
    declared,
    system,
    shapes,
    summary,
    notes,
    assumptions: PARADOX_DEPTH_ASSUMPTIONS,
  };
}
