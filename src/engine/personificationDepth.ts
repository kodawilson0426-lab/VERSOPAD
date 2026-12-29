// Personification depth analyzer (wave 28, lane 2; wording that
// lends a nonhuman thing a human trait, voice, body, feeling,
// or intention — personification, anthropomorphism, and the
// pathetic fallacy — read only where the page leaves observable
// wording: catalogued trait and mood signals, inanimate-subject
// nouns standing near animacy verbs, address and pronoun
// wording, and the framing that tells a reader how literally
// to take the lending. Descriptive readings in the engine's
// §4.0 spirit).
//
// Neighbouring modules already read nearby ground, and this
// one is careful not to re-read it:
//   - engine/metaphorDepth.ts reads vehicle and tenor. Here a
//     wind that whispers is not read as a metaphor claim; the
//     observable shape is a weather noun standing beside a
//     speech verb, and the reading names that pairing and the
//     plain account beside it.
//   - engine/imageryDepth.ts reads image fields. A moon, a
//     road, or a clock here is a subject candidate only: which
//     inanimate nouns the wording places near human verbs,
//     feelings, body words, and address.
//   - engine/toneDepth.ts and engine/ironyDepth.ts read
//     attitude and its turns. A gloomy morning here is read
//     as mood wording attached to a weather subject — the
//     pathetic-fallacy shape — never as the piece's mood or
//     the writer's feeling.
//   - engine/voiceDepth.ts reads who is speaking. Here voice
//     and section are carriers only: which voice lends the
//     human trait, which addresses the thing, and whether
//     kinds are ever given to the same voice.
//   - engine/hyperboleDepth.ts reads scale wording, framing
//     included. Framing here answers a different question:
//     whether wording such as "as if" or "in human form"
//     hedges the lending as likeness or states it as fact.
// This module asks the animacy questions those leave open,
// over lines that may carry a voice label, a section, and a
// stanza position:
//   - signal inventory: which catalogued signals the page
//     carries — personification, anthropomorphism, pathetic
//     fallacy, and framing — how each is worded, negated,
//     quoted, or emphasised, which inanimate subject stands
//     near it, and where each first and last stands, with the
//     writer's own signals added and any signal removable;
//   - candidate instances: every written line carrying a
//     signal or an inanimate-subject/animacy-verb pairing,
//     read for the kinds present, the subjects and verbs
//     standing in it, punctuation cues, quotation, negation,
//     emphasis, and the plain reading beside the lent one;
//   - animacy verbs and subjects: every pairing of a
//     catalogued inanimate subject (weather, nature,
//     celestial, place, object, abstraction, time) with a
//     catalogued animacy verb (speech, feeling, volition,
//     perception, social, bodily) inside a stated word
//     window, read for order, distance, address wording, and
//     the pronouns standing near the subject — a wording
//     observation, never a claim that the thing is alive in
//     the piece's world;
//   - framing and voice: framing wording that hedges the
//     lending ("as if", "seemed to"), states it ("in human
//     form", "came alive"), or addresses the thing ("dear
//     moon"), what it stands near inside the stated window,
//     and which voices and sections carry which kinds;
//   - declared instances: lendings the writer declares — the
//     wording as written, the plainer wording where they
//     state it, the subject, and the kind where they state
//     one — read against the page, with candidate instances
//     nobody declared named;
//   - system and shapes: which signal kinds meet inside a
//     line, linked groups and isolated kinds, distribution
//     across thirds and stanzas, returning signals and
//     subjects, kind succession, the most crowded line, and
//     exact operational matches for animacy architectures —
//     a single personified line, speaking nature, pathetic
//     fallacy weather, an anthropomorphic figure, an
//     addressed nonhuman, a framed lending, a returning
//     subject, voices split by kind, a declared instance
//     absent, a candidate nobody declared, and a piece with
//     no catalogued signal at all — every match listed, none
//     declared the piece's meaning.
//
// Descriptive, not a grade: there is deliberately no score,
// rank, severity, or error field anywhere in this module. A
// piece where every object speaks, a piece with one addressed
// moon, a piece that hedges every lending with "as if", and a
// piece with no signal the catalog knows are each described
// as what they are; all of those shapes have long traditions
// behind them, from fable and hymn to the plain report.
// Counts say where the wording stands and what it lends; they
// say nothing about whether a lending is intended or lands,
// which is the writer's and the reader's knowledge.
//
// Honesty rules, same as the rest of the engine: a lending
// lives in a reading, not in spelling, so every instance
// here is a candidate whose evidence names the observable
// shape behind it — the signal wording, the subject noun,
// the animacy verb, their distance, and the cues around
// them. "The wind whispered" may be fable, weather report in
// a conventional idiom, a character's belief the piece
// disagrees with, or a world where the wind truly speaks,
// and each signal kind carries that counter-reading beside
// its reading. Conventional wording ("the hands of the
// clock", "the face of the mountain", "the river runs") is
// counted as the wording it is and named conventional in its
// counter-reading, never settled as fresh invention or dead
// idiom. Negated wording ("the stone did not answer") is
// counted in the inventory and named in its line, but a line
// whose lendings all stand negated is never read as lending
// in the negated direction. The catalogs are authored
// starting vocabularies, not censuses of subjects or verbs:
// a trade's own speaking machine stays invisible until the
// writer adds its signal. Form matching gathers inflections
// by shared candidate bases, with guards so a stem does not
// gather its derived kin ("live" does not gather "alive",
// "hand" does not gather "handsome"); where two signals
// overlap, the longer wording stands ("hands of" over
// "hands") and the shorter is not counted twice. Unlabelled
// lines are never assigned a guessed voice or section, and
// tables follow occurrence count then first appearance, or
// first appearance alone, never worth.
//
// Pure functions only: no storage, no DOM, no clock, no
// randomness.

import {
  motifWordBases,
  normalizeMotifWord,
  normalizeMotifWords,
} from "./motifDepth";
import { ORIGINAL_PROVENANCE, type Provenance } from "./types";

export const PERSONIFICATION_DEPTH_VERSION = "personification-depth-1";

/** Written lines read in one piece; more are counted and named. */
export const MAX_PERSONIFICATION_LINES = 20_000;
/** Word tokens read in one piece; more are counted and named. */
export const MAX_PERSONIFICATION_WORDS = 200_000;
/** Present signals listed; the present count stays exact. */
export const MAX_PERSONIFICATION_SIGNALS_LISTED = 24;
/** Instances listed per reading; the instance count stays exact. */
export const MAX_PERSONIFICATION_INSTANCES_LISTED = 24;
/** Occurrences listed per signal; the count stays exact. */
export const MAX_PERSONIFICATION_OCCURRENCES_LISTED = 24;
/** Pairings listed; the pairing count stays exact. */
export const MAX_PERSONIFICATION_PAIRINGS_LISTED = 24;
/** Co-occurring kind rows listed; the row count stays exact. */
export const MAX_PERSONIFICATION_MEETINGS_LISTED = 24;
/** Voice/section/subject rows listed; counts stay exact. */
export const MAX_PERSONIFICATION_GROUPS_LISTED = 128;
/** Writer-added signals read; more are counted and named. */
export const MAX_ADDITIONAL_PERSONIFICATION_SIGNALS = 64;
/** Declared instances read; more are counted and named. */
export const MAX_DECLARED_PERSONIFICATION_INSTANCES = 64;
/** Forms read per declared or writer-added wording list. */
export const MAX_PERSONIFICATION_FORMS_PER_LIST = 24;
/**
 * Default neighbouring written lines across which framing
 * wording still reads as standing beside a lending.
 */
export const DEFAULT_PERSONIFICATION_LINE_WINDOW = 1;
/**
 * Default word window inside which an inanimate subject and
 * an animacy verb read as standing together on a line.
 */
export const DEFAULT_PERSONIFICATION_SUBJECT_WINDOW_WORDS = 6;

/* ------------------------------------------------------------------ */
/* Feature catalog                                                     */
/* ------------------------------------------------------------------ */

export type PersonificationDepthFeatureId =
  | "signal-inventory"
  | "candidate-instances"
  | "animacy-verbs-and-subjects"
  | "framing-and-voice"
  | "declared-instances"
  | "system-and-shapes";

export interface PersonificationDepthFeature {
  id: PersonificationDepthFeatureId;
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
  version: PERSONIFICATION_DEPTH_VERSION,
  note: "Original authored descriptions of standard animacy-lending shapes; no verse, examples, or wording copied from any poem or text.",
};

function feature(
  partial: Omit<PersonificationDepthFeature, "provenance">,
): PersonificationDepthFeature {
  return { ...partial, provenance: FEATURE_PROVENANCE };
}

export const PERSONIFICATION_DEPTH_FEATURES: readonly PersonificationDepthFeature[] =
  [
    feature({
      id: "signal-inventory",
      name: "Signal inventory",
      tradition:
        "personification, anthropomorphism, and the pathetic fallacy in lyric, fable, hymn, song, and story: human traits, bodies, feelings, and intentions lent to nonhuman things",
      definition:
        "The catalogued signals a piece carries — personification, anthropomorphism, pathetic fallacy, and framing — how each is worded, how often it stands negated, quoted, or emphasised, which inanimate subject stands near it, and where it first and last stands.",
      detection:
        "Words and phrases are matched against an authored catalog, each signal carrying its own wordings and kind, with ordinary English inflections folded back to the listed form and derived kin kept apart. Where signals overlap, the longer wording stands and the shorter is not counted again. Negation is read from wording just before the signal; quotation and emphasis from the marks around it; the nearest catalogued inanimate subject inside the stated word window is named beside it.",
      limits:
        "The catalog is a starting vocabulary, not a census of lent traits: a private family phrase for a speaking kettle stays invisible until the writer adds it. A listed word also stands in plain uses (\"she whispered\"), so the inventory describes the signal vocabulary present, not a verdict on any single line; the subject standing near it is named so the reader can weigh the pairing.",
      example: "the wind whispered, the clock kept its hands folded",
    }),
    feature({
      id: "candidate-instances",
      name: "Candidate instances",
      tradition:
        "the lent trait itself, in fable, apostrophe, weather writing, and the plain report that borrows a human verb for a thing",
      definition:
        "Every written line carrying at least one catalogued signal or one inanimate-subject/animacy-verb pairing, read for the kinds present, whether the line personifies, gives a human figure, lends the weather a mood, addresses the thing, or is framed as likeness or as fact, with its punctuation cues and the subjects and verbs standing in it.",
      detection:
        "A line becomes a candidate instance when a signal stands in it or a catalogued inanimate subject stands within the stated word window of a catalogued animacy verb. Its shape follows stated rules over the kinds of its unnegated signals and pairings. The evidence names the wordings found; the counter-reading names the plain account that stands beside them. A line whose lendings all stand negated is named as negated wording, not read as lending.",
      limits:
        "Standing in a line is observable; meaning the thing alive, or only seeming so, is the writer's reading. The speaking river may be a character's belief the piece disagrees with, and the silent one may be tact or precision. A lending carried by scene and structure with no catalogued wording is not seen here.",
      example: "the river answered, and the gloomy morning said nothing",
    }),
    feature({
      id: "animacy-verbs-and-subjects",
      name: "Animacy verbs and subjects",
      tradition:
        "the grammar of agency: verbs of speech, feeling, wanting, perceiving, social dealing, and the body, and the nonhuman nouns a piece places in the subject's chair",
      definition:
        "Every pairing of a catalogued inanimate subject — weather, nature, celestial, place, object, abstraction, or time — with a catalogued animacy verb inside the stated word window, read for the verb family, the subject category, their order and distance, address wording near the subject, and the pronouns standing near it.",
      detection:
        "Subject nouns and animacy verbs are matched by form family against authored catalogs. Each subject occurrence pairs with its nearest animacy verb inside the window on the same written line; order records whether the subject stands before or after the verb. Address is read from vocative wording (\"o\", \"dear\") or second-person wording near the subject; pronouns near the subject are counted by kind.",
      limits:
        "Proximity is not grammar: the nearest verb may belong to another clause, and a subject noun may be a name, a title, or a person in disguise. The pairing is a wording observation — a nonhuman noun standing where a human verb can reach it — and says nothing about whether the piece's world holds the thing alive.",
      example: "the moon watched, watched the road, o road, you wait",
    }),
    feature({
      id: "framing-and-voice",
      name: "Framing and voice",
      tradition:
        "the teller's hand on the lending: framing that hedges it as likeness, states it as fact, or turns and addresses the thing, and the voices a piece gives its lendings to",
      definition:
        "Framing wording that hedges the lending (\"as if\", \"seemed to\"), literalizes it (\"in human form\", \"came alive\"), or addresses the thing (\"dear moon\"), what it stands near inside the stated window, and which voices and sections carry which kinds.",
      detection:
        "Framing signals carry their own stance: hedge, literalizing, or address. Voice and section follow the labels the writer supplied; unlabelled lines stay unlabelled. A framing occurrence reads as standing beside a lending when a non-framing signal or pairing stands within the stated line window.",
      limits:
        "Framing is a claim about how to take the wording, not a settlement of it: \"as if\" can be the strongest statement in the piece, and \"truly alive\" can be a character's error. Proximity is not aim: the framing may belong to another clause entirely.",
      example: "as if the house were listening, dear house, come alive",
    }),
    feature({
      id: "declared-instances",
      name: "Declared instances",
      tradition:
        "the writer's stated design read against the draft, as declared readings elsewhere in the engine keep intention and page visibly separate",
      definition:
        "Lendings the writer declares — the wording as written, the plainer wording where they state it, the subject, and the kind where they state one — read against the page: where the declared wording stands, what signals stand near it, whether the plainer wording or the subject wording appears at all, which declarations are absent at their stated wording, and which candidate instances nobody declared.",
      detection:
        "Declared wordings are matched by form family across the written lines. A declaration reads as present or absent at its stated wording; the plainer wording reads as present, absent, or not stated. A candidate instance counts as undeclared when none of its signal or pairing wordings meets a declared wording.",
      limits:
        "A declaration is read at the wording stated: a lending the writer carries in other words, or in scene and structure alone, reads as absent here, and that absence describes the wording, not the intention. The plainer side of a lending often never reaches the page at all, so an absent plainer wording is an ordinary shape, named plainly.",
      example: "declared: \"the wind whispered\" for the storm, plainer \"the wind blew\"",
    }),
    feature({
      id: "system-and-shapes",
      name: "System and shapes",
      tradition:
        "structural reading of a piece as a field of lendings: which kinds meet, which stand alone, which subjects return, and the named architectures animacy can take across a whole draft",
      definition:
        "How the signal kinds present relate to each other — meetings inside a line, linked groups, isolated kinds — how instances distribute across thirds, stanzas, voices, and sections, which signals and subjects return, how kinds succeed each other, and exact matches for named animacy shapes, from a single personified line to a piece with no catalogued signal at all.",
      detection:
        "Two kinds meet when their occurrences share a written line; groups are the connected sets of meeting kinds. Thirds follow written-line position. Each named shape states its operational rule in its definition, and every match lists the signals, subjects, and lines that satisfy it.",
      limits:
        "Sharing a line is not the same as interacting: a speaking wind and a gloomy sky can stand in one line as plain sequence. Shape matches are exact readings of stated rules, offered as architectures to recognise or refuse; a piece can match several shapes, or none, without either saying how it should be built.",
      example: "one addressed moon opening, the same moon silent closing",
    }),
  ];

export const PERSONIFICATION_DEPTH_FEATURE_IDS: readonly PersonificationDepthFeatureId[] =
  PERSONIFICATION_DEPTH_FEATURES.map((f) => f.id);

export function getPersonificationDepthFeature(
  id: string,
): PersonificationDepthFeature | null {
  return PERSONIFICATION_DEPTH_FEATURES.find((f) => f.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Signal catalog                                                      */
/* ------------------------------------------------------------------ */

/** How framing wording asks a lending to be taken. */
export type PersonificationFramingStance =
  | "hedge"
  | "literalizing"
  | "address"
  | "none";

export const PERSONIFICATION_FRAMING_STANCES: readonly PersonificationFramingStance[] =
  ["hedge", "literalizing", "address", "none"];

export type PersonificationSignalKind =
  | "personification"
  | "anthropomorphism"
  | "pathetic-fallacy"
  | "framing";

export interface PersonificationKind {
  id: PersonificationSignalKind;
  name: string;
  description: string;
  /** The plain reading that stands against a lending here. */
  counterReading: string;
  provenance: Provenance;
}

export const PERSONIFICATION_CATALOG_PROVENANCE: Provenance = {
  ...ORIGINAL_PROVENANCE,
  version: PERSONIFICATION_DEPTH_VERSION,
  note: "Original authored starting vocabularies of animacy signals, inanimate subjects, and animacy verbs; writer-extensible lists, not dictionaries of figurative usage.",
};

function kind(
  id: PersonificationSignalKind,
  name: string,
  description: string,
  counterReading: string,
): PersonificationKind {
  return {
    id,
    name,
    description,
    counterReading,
    provenance: PERSONIFICATION_CATALOG_PROVENANCE,
  };
}

export const PERSONIFICATION_KINDS: readonly PersonificationKind[] = [
  kind(
    "personification",
    "Personification",
    "A human trait, action, feeling, or intention lent to a nonhuman thing: the wind whispered, the city slept, time refused.",
    "The trait word may belong to a person in the line, stand in a conventional idiom, or describe the thing's plain behaviour in the only verb English keeps for it.",
  ),
  kind(
    "anthropomorphism",
    "Anthropomorphism",
    "A fuller human figure lent to a nonhuman thing: a body, a face, hands, kinship, rank, dress, or social dealing — the hands of the clock, mother river, Death knocked.",
    "The body or kinship word may be conventional naming (the face of the mountain, the mouth of the river), a title, a statue, a costume, or a person actually present.",
  ),
  kind(
    "pathetic-fallacy",
    "Pathetic fallacy",
    "A mood lent to weather, season, or landscape so the outer world seems to feel with the inner one: a gloomy morning, an angry sky, a weeping rain.",
    "The mood word may be plain weather description, the narrator's own feeling stated beside the scene, or a settled term of the forecast rather than a feeling lent to the sky.",
  ),
  kind(
    "framing",
    "Framing",
    "Wording that tells a reader how literally to take a lending: as if, seemed to, in human form, came alive, dear moon.",
    "The framing may be plain emphasis, habit, or a discourse marker with no lending attached to it at all.",
  ),
];

export const PERSONIFICATION_KIND_IDS: readonly PersonificationSignalKind[] =
  PERSONIFICATION_KINDS.map((entry) => entry.id);

export function getPersonificationKind(
  id: string,
): PersonificationKind | null {
  return PERSONIFICATION_KINDS.find((entry) => entry.id === id) ?? null;
}

export type PersonificationSignalOrigin = "catalog" | "writer-added";

export interface PersonificationSignal {
  id: string;
  /** Display name, usually the first wording. */
  name: string;
  kind: PersonificationSignalKind;
  /** Framing stance; "none" outside the framing kind. */
  stance: PersonificationFramingStance;
  origin: PersonificationSignalOrigin;
  /** Wordings that carry this signal; inflections gather. */
  forms: readonly string[];
  /** The lending this signal can carry, in plain language. */
  reading: string;
  /** The plain reading that stands against a lending. */
  counterReading: string;
  provenance: Provenance;
}

type SignalRow = readonly [
  id: string,
  kind: PersonificationSignalKind,
  forms: readonly string[],
  reading: string,
  stance?: PersonificationFramingStance,
];

const SIGNAL_ROWS: readonly SignalRow[] = [
  // Personification: a human trait or action lent to a thing.
  ["whispered", "personification", ["whispered", "whispering", "whisper"], "Speech at low volume lent to a thing; the wind, the leaves, or the house is given a voice kept down."],
  ["sang", "personification", ["sang", "singing", "sings", "sing"], "Song lent to a thing; a kettle, a river, or a wire is given music with intention in it."],
  ["danced", "personification", ["danced", "dancing", "dance"], "Dance lent to a thing; light, dust, or flames move as a body moves to music."],
  ["slept", "personification", ["slept", "sleeping", "asleep", "sleep"], "Sleep lent to a thing; a city, a house, or a field is given rest and the waking that follows it."],
  ["woke", "personification", ["woke", "waking", "awoke", "wake"], "Waking lent to a thing; the town, the garden, or the machine comes back to awareness."],
  ["dreamed", "personification", ["dreamed", "dreamt", "dreaming", "dream"], "Dreaming lent to a thing; an inner life is claimed for what has no sleeper."],
  ["laughed", "personification", ["laughed", "laughing", "laughter", "laugh"], "Laughter lent to a thing; the stream, the bells, or the morning is given amusement."],
  ["cried", "personification", ["cried", "crying", "wept", "weeping", "cry"], "Weeping lent to a thing; rain, a roof, or a violin is given grief with tears in it."],
  ["sighed", "personification", ["sighed", "sighing", "sigh"], "A sigh lent to a thing; the house, the wind, or the old chair breathes out a feeling."],
  ["groaned", "personification", ["groaned", "groaning", "groan"], "A groan lent to a thing; timber, ice, or a bridge complains under its load."],
  ["smiled", "personification", ["smiled", "smiling", "smile"], "A smile lent to a thing; the morning, the moon, or fortune shows a pleased face."],
  ["frowned", "personification", ["frowned", "frowning", "frown"], "A frown lent to a thing; the sky, the cliff, or the house shows displeasure."],
  ["waited", "personification", ["waited", "waiting", "wait"], "Waiting lent to a thing; the road, the letter, or the empty room holds an expectation."],
  ["watched", "personification", ["watched", "watching", "watch"], "Watching lent to a thing; the moon, the windows, or the portrait is given eyes and attention."],
  ["listened", "personification", ["listened", "listening", "listen"], "Listening lent to a thing; the walls, the forest, or the silence attends to what is said."],
  ["called", "personification", ["called", "calling", "call"], "Calling lent to a thing; the sea, the road, or home summons someone by name or by pull."],
  ["answered", "personification", ["answered", "answering", "answer"], "Answering lent to a thing; the echo, the stone, or the door replies, or refuses to."],
  ["spoke", "personification", ["spoke", "speaking", "speaks", "speak"], "Speech lent to a thing outright; the river, the ruins, or the photograph is given words."],
  ["told", "personification", ["told", "telling", "tell"], "Telling lent to a thing; the scar, the map, or the old house carries a story it recounts."],
  ["warned", "personification", ["warned", "warning", "warn"], "Warning lent to a thing; the bell, the sky, or the pain speaks ahead of danger."],
  ["promised", "personification", ["promised", "promising", "promise"], "A promise lent to a thing; the dawn, the road, or spring pledges what comes next."],
  ["remembered", "personification", ["remembered", "remembering", "remember"], "Memory lent to a thing; the house, the river, or the body keeps what people forget."],
  ["forgot", "personification", ["forgot", "forgotten", "forgetting", "forget"], "Forgetting lent to a thing; the town, the garden, or time lets a name go."],
  ["knew", "personification", ["knew", "knowing", "knows", "know"], "Knowledge lent to a thing; the walls, the road, or the heart is credited with knowing."],
  ["wanted", "personification", ["wanted", "wanting", "wants", "want"], "Wanting lent to a thing; the fire, the sea, or the machine is given appetite."],
  ["refused", "personification", ["refused", "refusing", "refuse"], "Refusal lent to a thing; the lock, the engine, or the words decline to cooperate."],
  ["welcomed", "personification", ["welcomed", "welcoming", "welcome"], "Welcome lent to a thing; the house, the harbour, or the morning receives a guest."],
  ["embraced", "personification", ["embraced", "embracing", "embrace"], "An embrace lent to a thing; fog, darkness, or the valley holds what stands in it."],
  ["kissed", "personification", ["kissed", "kissing", "kiss"], "A kiss lent to a thing; sunlight, rain, or the shore touches with affection in it."],
  ["chased", "personification", ["chased", "chasing", "chase"], "Pursuit lent to a thing; the storm, the shadow, or the debt comes after someone."],
  ["hid", "personification", ["hid", "hiding", "hidden", "hide"], "Hiding lent to a thing; the moon, the key, or the truth keeps itself from sight on purpose."],
  ["fled", "personification", ["fled", "fleeing", "flee"], "Flight lent to a thing; sleep, courage, or the light runs from what approaches."],
  ["reached", "personification", ["reached", "reaching", "reach"], "Reaching lent to a thing; branches, shadows, or the road stretch out a hand's intention."],
  ["held", "personification", ["held", "holding", "hold"], "Holding lent to a thing; the night, the ice, or the silence keeps its grip deliberately."],
  ["breathed", "personification", ["breathed", "breathing", "breath", "breathe"], "Breath lent to a thing; the house, the earth, or the city is given lungs and a rhythm."],
  ["bled", "personification", ["bled", "bleeding", "bleed"], "Bleeding lent to a thing; the sky at sunset, the tree, or the city is given a wound."],
  ["shivered", "personification", ["shivered", "shivering", "trembled", "trembling", "shiver"], "Shivering lent to a thing; leaves, glass, or the house register cold or fear in a body."],
  ["loved", "personification", ["loved", "loving", "loves", "love"], "Love lent to a thing; the sea, the road, or fortune is given affection and preference."],
  ["hated", "personification", ["hated", "hating", "hates", "hate"], "Hatred lent to a thing; the winter, the city, or the machine is given enmity."],
  ["feared", "personification", ["feared", "fearing", "fears", "fear"], "Fear lent to a thing; the house, the animal-quiet room, or the flame shrinks from something."],
  ["forgave", "personification", ["forgave", "forgiving", "forgive"], "Forgiveness lent to a thing; the sea, the land, or time lets an offence go."],
  ["betrayed", "personification", ["betrayed", "betraying", "betray"], "Betrayal lent to a thing; the ice, the body, or the trusted road breaks faith."],
  ["comforted", "personification", ["comforted", "comforting", "comfort"], "Comfort lent to a thing; the rain, the dark, or the old song consoles deliberately."],
  ["punished", "personification", ["punished", "punishing", "punish"], "Punishment lent to a thing; the sea, the winter, or the body exacts a penalty."],
  ["guarded", "personification", ["guarded", "guarding", "guard"], "Guarding lent to a thing; the gate, the mountain, or the dog-less house keeps watch."],
  ["knocked", "personification", ["knocked", "knocking", "knock"], "Knocking lent to a thing; death, the wind, or opportunity asks at the door."],
  ["lonely", "personification", ["lonely", "lonesome"], "Loneliness lent to a thing; the road, the house, or the star is given a social ache."],
  ["jealous", "personification", ["jealous", "envious"], "Jealousy lent to a thing; the moon, the sea, or the city resents a rival."],
  ["proud", "personification", ["proud", "proudly"], "Pride lent to a thing; the tower, the ship, or the mountain stands with self-regard."],
  ["humble", "personification", ["humble", "humbly"], "Humility lent to a thing; the cottage, the river, or the road keeps a low bearing."],
  ["stubborn", "personification", ["stubborn", "stubbornly"], "Stubbornness lent to a thing; the lock, the stain, or the engine will not be persuaded."],
  ["gentle", "personification", ["gentle", "gently"], "Gentleness lent to a thing; the rain, the hand of the wind, or the morning handles things softly."],
  ["cruel", "personification", ["cruel", "cruelly"], "Cruelty lent to a thing; the winter, the sea, or time inflicts with intent in it."],
  ["kind", "personification", ["kindly", "kind"], "Kindness lent to a thing; the spring, the road, or the light treats travellers well."],
  // Anthropomorphism: a fuller human figure lent to a thing.
  ["hands-of", "anthropomorphism", ["hands of", "hand of", "hands"], "Hands lent to a thing; the clock, the wind, or fate is given fingers and a grip."],
  ["face-of", "anthropomorphism", ["face of", "face"], "A face lent to a thing; the mountain, the moon, or the house shows an expression to the world."],
  ["eyes-of", "anthropomorphism", ["eyes of", "eye of", "eyes"], "Eyes lent to a thing; the storm, the house, or the needle is given sight and a gaze."],
  ["heart-of", "anthropomorphism", ["heart of", "heart"], "A heart lent to a thing; the city, the forest, or the machine is given a centre that feels."],
  ["mouth-of", "anthropomorphism", ["mouth of", "mouth"], "A mouth lent to a thing; the river, the cave, or the bottle opens as a body opens."],
  ["arms-of", "anthropomorphism", ["arms of", "open arms", "arms"], "Arms lent to a thing; the harbour, the chair, or the night receives and holds."],
  ["shoulders-of", "anthropomorphism", ["shoulders of", "shoulders"], "Shoulders lent to a thing; the mountain, the road, or the house carries weight as a body carries it."],
  ["feet-of", "anthropomorphism", ["feet of", "foot of", "feet"], "Feet lent to a thing; the mountain, the bed, or the page is given a body's lower end."],
  ["wore", "anthropomorphism", ["wore", "wearing", "dressed in", "wear"], "Dress lent to a thing; the hills wear snow, the city wears lights, as a person dresses."],
  ["mother", "anthropomorphism", ["mother"], "Motherhood lent to a thing; the earth, the river, or the sea is given kinship and care."],
  ["father", "anthropomorphism", ["father"], "Fatherhood lent to a thing; time, the river, or the mountain is given kinship and authority."],
  ["sister", "anthropomorphism", ["sister"], "Sisterhood lent to a thing; the moon, the road, or the smaller river stands as kin."],
  ["brother", "anthropomorphism", ["brother"], "Brotherhood lent to a thing; the wind, the wolf-quiet hill, or the sea stands as kin."],
  ["king", "anthropomorphism", ["king"], "Kingship lent to a thing; the sun, the lion-quiet mountain, or winter rules a realm."],
  ["queen", "anthropomorphism", ["queen"], "Queenship lent to a thing; the moon, the night, or the river reigns over a court."],
  ["bride", "anthropomorphism", ["bride"], "A bride's figure lent to a thing; the spring, the ship, or the city is dressed for a wedding."],
  ["widow", "anthropomorphism", ["widow"], "A widow's figure lent to a thing; the house, the harbour, or the year is left in mourning dress."],
  ["old-man", "anthropomorphism", ["old man"], "An old man's figure lent to a thing; the river, the winter, or time walks in with age on him."],
  ["old-woman", "anthropomorphism", ["old woman"], "An old woman's figure lent to a thing; the sea, the house, or the moon keeps her counsel."],
  ["sat-down", "anthropomorphism", ["sat down", "sitting down"], "Sitting lent to a thing; the fog, the house, or the evening settles into a chair's posture."],
  ["stood-guard", "anthropomorphism", ["stood guard", "standing guard", "kept watch"], "A sentry's post lent to a thing; the lighthouse, the gate, or the mountain holds a duty."],
  ["walked-in", "anthropomorphism", ["walked in", "walking in", "came in"], "Entering lent to a thing; the cold, the dark, or the news arrives as a visitor arrives."],
  ["left-the-room", "anthropomorphism", ["left the room", "left the house"], "Leaving lent to a thing; the warmth, the music, or the light departs as a guest departs."],
  ["married", "anthropomorphism", ["married", "marrying", "wedded"], "Marriage lent to things; the river weds the sea, the road weds the town, in social form."],
  ["courted", "anthropomorphism", ["courted", "courting", "wooed"], "Courtship lent to a thing; the wind, the spring, or the suitor-quiet sea pays addresses."],
  ["greeted", "anthropomorphism", ["greeted", "greeting", "greet"], "A greeting lent to a thing; the morning, the harbour, or the house meets arrivals socially."],
  ["visited", "anthropomorphism", ["visited", "visiting", "visit"], "Visiting lent to a thing; the rain, the dream, or the fever calls and stays a while."],
  // Pathetic fallacy: a mood lent to weather, season, or landscape.
  ["gloomy", "pathetic-fallacy", ["gloomy", "gloom"], "Gloom lent to the scene; the morning, the sky, or the room feels as the watcher feels."],
  ["sullen", "pathetic-fallacy", ["sullen", "sullenly"], "Sullenness lent to the scene; the sky, the sea, or the afternoon withholds itself."],
  ["angry", "pathetic-fallacy", ["angry", "angrily", "furious"], "Anger lent to the scene; the sky, the sea, or the storm rages with the watcher's temper."],
  ["cheerful", "pathetic-fallacy", ["cheerful", "cheerfully", "joyful"], "Cheer lent to the scene; the morning, the light, or the street brightens with the watcher."],
  ["mournful", "pathetic-fallacy", ["mournful", "mournfully", "sorrowful"], "Mourning lent to the scene; the rain, the bell, or the dusk grieves alongside."],
  ["weeping-weather", "pathetic-fallacy", ["weeping rain", "weeping sky", "weeping willow"], "Weeping lent to weather or tree; the scene sheds the tears the watcher holds."],
  ["smiling-sun", "pathetic-fallacy", ["smiling sun", "smiling morning", "smiling sky"], "A smile lent to the sky; the day approves of what happens under it."],
  ["angry-sky", "pathetic-fallacy", ["angry sky", "angry sea", "angry clouds"], "Anger named on the sky itself; the weather carries the temper of the scene."],
  ["gloomy-morning", "pathetic-fallacy", ["gloomy morning", "gloomy day", "gloomy evening"], "Gloom named on the hour itself; the time of day carries the mood."],
  ["cruel-winter", "pathetic-fallacy", ["cruel winter", "cruel sea", "cruel wind"], "Cruelty named on the season or sea; the weather inflicts as an enemy inflicts."],
  ["kind-spring", "pathetic-fallacy", ["kind spring", "gentle spring", "kind morning"], "Kindness named on the season or hour; the weather treats the watcher gently."],
  ["jealous-moon", "pathetic-fallacy", ["jealous moon", "jealous sun", "jealous stars"], "Jealousy named on a heavenly body; the sky resents the lovers under it."],
  ["lonely-road", "pathetic-fallacy", ["lonely road", "lonely house", "lonely hill"], "Loneliness named on the place; the landscape aches with the traveller's ache."],
  ["restless-sea", "pathetic-fallacy", ["restless sea", "restless wind", "restless night"], "Restlessness named on sea, wind, or night; the scene cannot settle, as the watcher cannot."],
  ["sleepy-town", "pathetic-fallacy", ["sleepy town", "sleepy village", "sleepy street"], "Sleepiness named on the place; the town's quiet is given a body's drowsiness."],
  ["brooding", "pathetic-fallacy", ["brooding", "brooded"], "Brooding lent to the scene; the sky, the house, or the hills nurse a dark thought."],
  ["threatening-sky", "pathetic-fallacy", ["threatening sky", "threatening clouds", "threatening storm"], "A threat named on the sky; the weather warns with intention in it."],
  ["welcoming-light", "pathetic-fallacy", ["welcoming light", "welcoming morning", "welcoming harbour"], "Welcome named on light or harbour; the scene receives the watcher warmly."],
  // Framing: how literally to take a lending.
  ["as-if", "framing", ["as if"], "Hedges the lending as likeness; the thing behaves as if alive, and the frame says so.", "hedge"],
  ["as-though", "framing", ["as though"], "Hedges the lending as likeness in the formal register.", "hedge"],
  ["seemed-to", "framing", ["seemed to", "seems to", "seem to"], "Hedges the lending as appearance; the thing seemed to listen, and seeming is the claim.", "hedge"],
  ["appeared-to", "framing", ["appeared to", "appears to"], "Hedges the lending as appearance, stated at one remove.", "hedge"],
  ["like-a-person", "framing", ["like a person", "like a human", "like someone"], "Names the likeness outright; the thing moves like a person, and the comparison is stated.", "hedge"],
  ["as-if-alive", "framing", ["as if alive", "as though alive"], "Hedges life itself as likeness; the thing stirs as if alive.", "hedge"],
  ["in-human-form", "framing", ["in human form", "human form"], "States the lending as fact; the thing stands in human form, not as likeness.", "literalizing"],
  ["came-alive", "framing", ["came alive", "come alive", "comes alive"], "States the lending as an event; the thing crosses into life on the page.", "literalizing"],
  ["truly-alive", "framing", ["truly alive", "really alive", "alive"], "Certifies the lending; the thing is alive, and the wording insists on it.", "literalizing"],
  ["with-a-voice", "framing", ["with a voice", "in a voice"], "Gives the thing a voice by name; speech is claimed, not merely implied.", "literalizing"],
  ["dear-address", "framing", ["dear moon", "dear wind", "dear river", "dear house", "dear road", "dear sea"], "Addresses the thing as a correspondent; the lending is in the salutation.", "address"],
  ["o-address", "framing", ["o moon", "o wind", "o river", "o sea", "o night", "o death"], "Addresses the thing in the apostrophe form; the speaker turns and speaks to it.", "address"],
  ["oh-address", "framing", ["oh moon", "oh wind", "oh river", "oh sea", "oh night"], "Addresses the thing in the vernacular apostrophe; the turn toward it is the lending.", "address"],
  ["listen-address", "framing", ["listen", "hear me"], "Commands the thing to attend; an imperative addressed to what cannot ordinarily obey.", "address"],
];

export const PERSONIFICATION_SIGNALS: readonly PersonificationSignal[] =
  SIGNAL_ROWS.map(([id, kindId, forms, reading, stance]) => ({
    id,
    name: forms[0] ?? id,
    kind: kindId,
    stance: stance ?? "none",
    origin: "catalog" as const,
    forms,
    reading,
    counterReading:
      getPersonificationKind(kindId)?.counterReading ??
      "The wording may stand exactly as written, with no trait lent.",
    provenance: PERSONIFICATION_CATALOG_PROVENANCE,
  }));

export const PERSONIFICATION_SIGNAL_IDS: readonly string[] =
  PERSONIFICATION_SIGNALS.map((signal) => signal.id);

export function getPersonificationSignal(
  id: string,
): PersonificationSignal | null {
  return PERSONIFICATION_SIGNALS.find((signal) => signal.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Inanimate subject catalog                                           */
/* ------------------------------------------------------------------ */

export type PersonificationSubjectCategory =
  | "weather"
  | "nature"
  | "celestial"
  | "place"
  | "object"
  | "abstraction"
  | "time";

export interface PersonificationSubject {
  id: string;
  category: PersonificationSubjectCategory;
  forms: readonly string[];
  /** The plain reading that stands against a lending here. */
  counterReading: string;
  provenance: Provenance;
}

const SUBJECT_COUNTER: Record<PersonificationSubjectCategory, string> = {
  weather:
    "The weather noun may stand in plain report, forecast wording, or a settled idiom with no feeling lent to it.",
  nature:
    "The nature noun may stand in plain description, a place name, or a settled idiom with no trait lent to it.",
  celestial:
    "The heavenly noun may stand in plain description, a calendar term, or a name with no gaze lent to it.",
  place:
    "The place noun may stand for its people by ordinary metonymy — the town decided, the house woke — with no figure lent to the place itself.",
  object:
    "The object noun may stand in plain use, a brand or model name, or a conventional part-name with no life lent to it.",
  abstraction:
    "The abstract noun may stand in plain argument or settled idiom — time flies, love hurts — with no figure built on it.",
  time:
    "The time noun may stand in plain schedule or calendar wording with no intention lent to it.",
};

const SUBJECT_ROWS: readonly (readonly [
  PersonificationSubjectCategory,
  readonly string[],
])[] = [
  ["weather", ["wind", "rain", "storm", "snow", "thunder", "lightning", "cloud", "fog", "mist", "frost", "hail", "breeze", "sky", "weather", "gale", "shower", "drought", "flood"]],
  ["nature", ["river", "sea", "ocean", "lake", "mountain", "hill", "valley", "forest", "tree", "flower", "grass", "leaf", "earth", "stone", "rock", "island", "shore", "wave", "tide", "garden", "field", "desert", "cliff", "cave", "stream", "pond", "branch", "root", "seed", "fire", "flame", "smoke", "ash", "dust"]],
  ["celestial", ["moon", "sun", "star", "comet", "planet", "eclipse", "dawn", "dusk", "sunrise", "sunset", "twilight"]],
  ["place", ["city", "town", "village", "road", "street", "house", "home", "room", "door", "window", "wall", "bridge", "harbour", "harbor", "station", "market", "church", "school", "hospital", "prison", "castle", "tower", "lighthouse", "kitchen", "bedroom", "hallway", "staircase", "roof", "floor"]],
  ["object", ["clock", "mirror", "key", "bell", "candle", "lamp", "train", "ship", "boat", "car", "machine", "engine", "phone", "book", "letter", "photograph", "chair", "table", "kettle", "violin", "guitar", "piano", "drum", "wheel", "lock", "chain", "knife", "cup", "bottle", "coat", "hat", "shoe", "bed", "cradle", "coffin", "statue", "portrait", "map", "compass", "anchor", "sail"]],
  ["abstraction", ["death", "love", "grief", "joy", "sorrow", "memory", "silence", "darkness", "light", "shadow", "hope", "fear", "anger", "fate", "fortune", "truth", "lie", "dream", "sleep", "hunger", "thirst", "pain", "music", "song", "word", "name", "secret", "promise", "debt", "history", "future", "past"]],
  ["time", ["time", "morning", "evening", "night", "day", "winter", "summer", "spring", "autumn", "season", "year", "hour", "minute", "moment", "age", "century"]],
];

export const PERSONIFICATION_SUBJECTS: readonly PersonificationSubject[] =
  SUBJECT_ROWS.flatMap(([category, forms]) =>
    forms.map((form) => ({
      id: form,
      category,
      forms: [form],
      counterReading: SUBJECT_COUNTER[category],
      provenance: PERSONIFICATION_CATALOG_PROVENANCE,
    })),
  );

export const PERSONIFICATION_SUBJECT_CATEGORIES: readonly PersonificationSubjectCategory[] =
  SUBJECT_ROWS.map(([category]) => category);

export function getPersonificationSubject(
  id: string,
): PersonificationSubject | null {
  return PERSONIFICATION_SUBJECTS.find((s) => s.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Animacy verb catalog                                                */
/* ------------------------------------------------------------------ */

export type PersonificationVerbFamily =
  | "speech"
  | "feeling"
  | "volition"
  | "perception"
  | "social"
  | "bodily";

export interface PersonificationVerb {
  id: string;
  family: PersonificationVerbFamily;
  forms: readonly string[];
  /** What the verb lends when a nonhuman subject carries it. */
  reading: string;
  counterReading: string;
  provenance: Provenance;
}

const VERB_FAMILY_READING: Record<
  PersonificationVerbFamily,
  { reading: string; counterReading: string }
> = {
  speech: {
    reading: "A verb of speech: standing beside a nonhuman subject, it lends the thing a voice.",
    counterReading: "The verb may belong to a person in the line, or stand in a conventional idiom for a sound the thing plainly makes.",
  },
  feeling: {
    reading: "A verb of feeling: standing beside a nonhuman subject, it lends the thing an inner life.",
    counterReading: "The verb may state the watcher's feeling beside the scene, or stand in a settled idiom with no feeling lent.",
  },
  volition: {
    reading: "A verb of wanting or choosing: standing beside a nonhuman subject, it lends the thing intention.",
    counterReading: "The verb may describe plain resistance or motion — the lock refused, the road hid — in the only wording English keeps for it.",
  },
  perception: {
    reading: "A verb of perceiving or knowing: standing beside a nonhuman subject, it lends the thing awareness.",
    counterReading: "The verb may belong to a person in the line, or name a plain state — the town slept — by convention.",
  },
  social: {
    reading: "A verb of social dealing: standing beside a nonhuman subject, it lends the thing a place among people.",
    counterReading: "The verb may stand for the people of a place by metonymy, or in a conventional phrase for arrival and departure.",
  },
  bodily: {
    reading: "A verb of the body: standing beside a nonhuman subject, it lends the thing flesh and its motions.",
    counterReading: "The verb may name plain motion or change of state — the light danced, the ice trembled — by settled convention.",
  },
};

const VERB_ROWS: readonly (readonly [
  PersonificationVerbFamily,
  readonly string[],
])[] = [
  ["speech", ["whisper", "sing", "speak", "say", "tell", "call", "answer", "ask", "warn", "promise", "murmur", "shout", "laugh", "cry", "sigh", "groan", "hum", "chant", "pray", "curse", "bless", "scream", "moan", "roar", "hiss"]],
  ["feeling", ["love", "hate", "fear", "grieve", "mourn", "rejoice", "ache", "long", "yearn", "envy", "forgive", "enjoy", "suffer", "hope", "despair", "rage"]],
  ["volition", ["want", "wish", "refuse", "choose", "decide", "wait", "hide", "flee", "chase", "hunt", "seek", "try", "plan", "intend", "demand", "beg", "steal", "keep", "give", "take", "hold", "reach", "knock", "guard"]],
  ["perception", ["watch", "listen", "see", "hear", "know", "remember", "forget", "dream", "sleep", "wake", "notice", "stare", "glance"]],
  ["social", ["marry", "court", "betray", "comfort", "punish", "reward", "greet", "visit", "welcome", "embrace", "kiss", "thank", "blame", "praise", "serve", "rule", "obey", "follow", "lead", "meet", "leave"]],
  ["bodily", ["breathe", "bleed", "sweat", "shiver", "tremble", "smile", "frown", "dance", "walk", "run", "sit", "stand", "rise", "bow", "nod", "wave", "point", "climb", "crawl", "stretch", "yawn", "blink"]],
];

export const PERSONIFICATION_VERBS: readonly PersonificationVerb[] =
  VERB_ROWS.flatMap(([family, forms]) =>
    forms.map((form) => ({
      id: form,
      family,
      forms: [form],
      reading: VERB_FAMILY_READING[family].reading,
      counterReading: VERB_FAMILY_READING[family].counterReading,
      provenance: PERSONIFICATION_CATALOG_PROVENANCE,
    })),
  );

export const PERSONIFICATION_VERB_FAMILIES: readonly PersonificationVerbFamily[] =
  VERB_ROWS.map(([family]) => family);

export function getPersonificationVerb(
  id: string,
): PersonificationVerb | null {
  return PERSONIFICATION_VERBS.find((v) => v.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Word helpers                                                        */
/* ------------------------------------------------------------------ */

/** Lowercase a word, straighten apostrophes, strip a possessive. */
export function normalizePersonificationWord(word: string): string {
  return normalizeMotifWord(word);
}

/** Normalized words of a text: case and punctuation set aside. */
export function normalizePersonificationWords(text: string): string[] {
  return normalizeMotifWords(text);
}

/**
 * Candidate base forms for a word, most literal first. Catalog
 * forms match a token when their candidate bases meet under
 * the guards in the matching code, so "whispered" gathers
 * with "whisper" while "alive" never gathers "live".
 */
const BASE_CACHE = new Map<string, string[]>();

export function personificationWordBases(word: string): string[] {
  const normalized = normalizePersonificationWord(word);
  const cached = BASE_CACHE.get(normalized);
  if (cached) return [...cached];
  const bases = motifWordBases(normalized);
  BASE_CACHE.set(normalized, bases);
  return [...bases];
}

/** A name as a signal id: normalized words joined with hyphens. */
export function personificationIdForName(name: string): string {
  return normalizePersonificationWords(name).join("-");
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
 * kin word built by suffix ("handsome" from "hand", "alive"
 * beside "live") does not gather with its stem.
 */
const MEET_CACHE = new Map<string, boolean>();

export function personificationWordsMeet(a: string, b: string): boolean {
  const left = normalizePersonificationWord(a);
  const right = normalizePersonificationWord(b);
  if (!left || !right) return false;
  if (left === right) return true;
  const cacheKey = left < right ? `${left}|${right}` : `${right}|${left}`;
  const cached = MEET_CACHE.get(cacheKey);
  if (cached !== undefined) return cached;
  const result = personificationWordsMeetUncached(left, right);
  MEET_CACHE.set(cacheKey, result);
  return result;
}

function personificationWordsMeetUncached(
  left: string,
  right: string,
): boolean {
  for (const suffix of DERIVED_SUFFIXES) {
    if (left === `${right}${suffix}` || right === `${left}${suffix}`) {
      return false;
    }
  }
  if (left === `a${right}` || right === `a${left}`) return false;
  const rightBases = new Set(personificationWordBases(right));
  return personificationWordBases(left).some((base) => rightBases.has(base));
}

/** The catalog signal a single word carries, if any. */
export function catalogPersonificationForWord(
  word: string,
): PersonificationSignal | null {
  const normalized = normalizePersonificationWord(word);
  if (!normalized) return null;
  for (const signal of PERSONIFICATION_SIGNALS) {
    for (const form of signal.forms) {
      const words = normalizePersonificationWords(form);
      if (words.length === 1 && personificationWordsMeet(normalized, words[0])) {
        return signal;
      }
    }
  }
  return null;
}

/** The catalog inanimate subject a single word carries, if any. */
export function catalogPersonificationSubjectForWord(
  word: string,
): PersonificationSubject | null {
  const normalized = normalizePersonificationWord(word);
  if (!normalized) return null;
  return (
    PERSONIFICATION_SUBJECTS.find((subject) =>
      subject.forms.some((form) => personificationWordsMeet(normalized, form)),
    ) ?? null
  );
}

/** The catalog animacy verb a single word carries, if any. */
export function catalogPersonificationVerbForWord(
  word: string,
): PersonificationVerb | null {
  const normalized = normalizePersonificationWord(word);
  if (!normalized) return null;
  return (
    PERSONIFICATION_VERBS.find((verb) =>
      verb.forms.some((form) => personificationWordsMeet(normalized, form)),
    ) ?? null
  );
}

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */

export interface PersonificationLineInput {
  text: string;
  section?: string;
  voice?: string;
  stanza?: number;
}

export interface AdditionalPersonificationSignal {
  name: string;
  kind: PersonificationSignalKind;
  forms: readonly string[];
  reading?: string;
  counterReading?: string;
  stance?: PersonificationFramingStance;
}

export interface DeclaredPersonificationInstance {
  name: string;
  forms: readonly string[];
  plainForms?: readonly string[];
  subject?: string;
  kind?: PersonificationSignalKind;
}

export interface PersonificationDepthObjectInput {
  lines: readonly (string | PersonificationLineInput)[];
  additionalSignals?: readonly AdditionalPersonificationSignal[];
  excludedSignals?: readonly string[];
  declaredInstances?: readonly DeclaredPersonificationInstance[];
  lineWindow?: number;
  subjectWindowWords?: number;
}

export type PersonificationDepthInput =
  | string
  | readonly (string | PersonificationLineInput)[]
  | PersonificationDepthObjectInput;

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
  signals: PersonificationSignal[];
  customSignalCount: number;
  excludedSignalCount: number;
  declared: DeclaredPersonificationInstance[];
  lineWindow: number;
  subjectWindowWords: number;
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
      normalized: normalizePersonificationWord(raw),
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

function parseInput(input: PersonificationDepthInput): ParsedInput {
  const notes: string[] = [];
  let rawLines: (string | PersonificationLineInput)[] = [];
  let additional: readonly AdditionalPersonificationSignal[] = [];
  let excluded: readonly string[] = [];
  let declared: readonly DeclaredPersonificationInstance[] = [];
  let lineWindow = DEFAULT_PERSONIFICATION_LINE_WINDOW;
  let subjectWindowWords = DEFAULT_PERSONIFICATION_SUBJECT_WINDOW_WORDS;

  if (typeof input === "string") {
    rawLines = input.split(/\r?\n/);
  } else if (Array.isArray(input)) {
    rawLines = [...input];
  } else if (input && typeof input === "object") {
    const objectInput = input as PersonificationDepthObjectInput;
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
          `The stated line window (${String(objectInput.lineWindow)}) stands outside 0–5 and was set aside; the default window of ${DEFAULT_PERSONIFICATION_LINE_WINDOW} neighbouring line(s) was read instead.`,
        );
      }
    }
    if (objectInput.subjectWindowWords !== undefined) {
      if (
        Number.isInteger(objectInput.subjectWindowWords) &&
        objectInput.subjectWindowWords >= 1 &&
        objectInput.subjectWindowWords <= 20
      ) {
        subjectWindowWords = objectInput.subjectWindowWords;
      } else {
        notes.push(
          `The stated subject window (${String(objectInput.subjectWindowWords)}) stands outside 1–20 words and was set aside; the default window of ${DEFAULT_PERSONIFICATION_SUBJECT_WINDOW_WORDS} words was read instead.`,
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
    if (lines.length >= MAX_PERSONIFICATION_LINES) {
      omittedLineCount += 1;
      omittedWordCount += tokens.length;
      continue;
    }
    if (wordCount + tokens.length > MAX_PERSONIFICATION_WORDS) {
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
      `${omittedLineCount} written line(s) (${omittedWordCount} word(s)) stand past the reading caps of ${MAX_PERSONIFICATION_LINES} lines and ${MAX_PERSONIFICATION_WORDS} words and were counted here but not read.`,
    );
  }

  // Writer-added signals, validated against the catalog.
  const signals: PersonificationSignal[] = [...PERSONIFICATION_SIGNALS];
  const knownIds = new Set(signals.map((s) => s.id));
  let customSignalCount = 0;
  const additionalList = Array.isArray(additional) ? additional : [];
  if (additionalList.length > MAX_ADDITIONAL_PERSONIFICATION_SIGNALS) {
    notes.push(
      `${additionalList.length - MAX_ADDITIONAL_PERSONIFICATION_SIGNALS} writer-added signal(s) stand past the cap of ${MAX_ADDITIONAL_PERSONIFICATION_SIGNALS} and were counted here but not read.`,
    );
  }
  for (const entry of additionalList.slice(
    0,
    MAX_ADDITIONAL_PERSONIFICATION_SIGNALS,
  )) {
    const name = cleanLabel(entry?.name);
    if (!name) {
      notes.push("A writer-added signal with no name was set aside.");
      continue;
    }
    const id = personificationIdForName(name);
    if (!id || knownIds.has(id)) {
      notes.push(
        `The writer-added signal "${name}" is already in the catalog at that name and was set aside; the catalog wording stands.`,
      );
      continue;
    }
    const kindEntry = getPersonificationKind(entry.kind);
    if (!kindEntry) {
      notes.push(
        `The writer-added signal "${name}" names a kind this reading does not know ("${String(entry.kind)}") and was set aside.`,
      );
      continue;
    }
    const forms: string[] = (Array.isArray(entry.forms) ? entry.forms : [])
      .map((form: string) => (typeof form === "string" ? form.trim() : ""))
      .filter((form: string) => normalizePersonificationWords(form).length > 0)
      .slice(0, MAX_PERSONIFICATION_FORMS_PER_LIST);
    if (forms.length === 0) {
      notes.push(
        `The writer-added signal "${name}" carries no readable wording and was set aside.`,
      );
      continue;
    }
    const stance: PersonificationFramingStance =
      entry.stance && PERSONIFICATION_FRAMING_STANCES.includes(entry.stance)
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
      provenance: PERSONIFICATION_CATALOG_PROVENANCE,
    });
    knownIds.add(id);
    customSignalCount += 1;
  }

  const excludedIds = new Set(
    (Array.isArray(excluded) ? excluded : [])
      .map((entry) =>
        typeof entry === "string" ? personificationIdForName(entry) : "",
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
  if (declaredList.length > MAX_DECLARED_PERSONIFICATION_INSTANCES) {
    notes.push(
      `${declaredList.length - MAX_DECLARED_PERSONIFICATION_INSTANCES} declared instance(s) stand past the cap of ${MAX_DECLARED_PERSONIFICATION_INSTANCES} and were counted here but not read.`,
    );
  }

  return {
    lines,
    signals: keptSignals,
    customSignalCount,
    excludedSignalCount,
    declared: declaredList.slice(0, MAX_DECLARED_PERSONIFICATION_INSTANCES),
    lineWindow,
    subjectWindowWords,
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

function negatedBefore(line: ParsedLine, tokenIndex: number, span = 3): boolean {
  for (
    let i = Math.max(0, tokenIndex - span);
    i < tokenIndex;
    i += 1
  ) {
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
  const words = normalizePersonificationWords(form);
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
        if (
          !personificationWordsMeet(line.tokens[i + j].normalized, words[j])
        ) {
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

export interface PersonificationOccurrence {
  signalId: string;
  signalName: string;
  kind: PersonificationSignalKind;
  stance: PersonificationFramingStance;
  origin: PersonificationSignalOrigin;
  form: string;
  displayForm: string;
  writtenIndex: number;
  stanzaIndex: number;
  section: string | null;
  voice: string | null;
  lineText: string;
  tokenIndex: number;
  negated: boolean;
  quoted: boolean;
  emphasised: boolean;
  /** Nearest catalogued inanimate subject inside the window. */
  subjectId: string | null;
  subjectWord: string | null;
  subjectCategory: PersonificationSubjectCategory | null;
  subjectDistanceWords: number | null;
}

interface SubjectOccurrence {
  subject: PersonificationSubject;
  displayForm: string;
  writtenIndex: number;
  tokenIndex: number;
  addressed: boolean;
  pronounsNear: string[];
}

interface VerbOccurrence {
  verb: PersonificationVerb;
  displayForm: string;
  writtenIndex: number;
  tokenIndex: number;
}

export interface PersonificationPairing {
  subjectId: string;
  subjectWord: string;
  subjectCategory: PersonificationSubjectCategory;
  verbId: string;
  verbWord: string;
  verbFamily: PersonificationVerbFamily;
  writtenIndex: number;
  stanzaIndex: number;
  section: string | null;
  voice: string | null;
  lineText: string;
  /** Words between subject and verb; 1 when they stand adjacent. */
  distanceWords: number;
  order: "subject-before-verb" | "verb-before-subject";
  negated: boolean;
  quoted: boolean;
  addressed: boolean;
  pronounsNear: string[];
  evidence: string;
  counterReading: string;
}

interface Core {
  parsed: ParsedInput;
  occurrences: PersonificationOccurrence[];
  subjectOccurrences: SubjectOccurrence[];
  verbOccurrences: VerbOccurrence[];
  pairings: PersonificationPairing[];
}

const ADDRESS_WORDS: ReadonlySet<string> = new Set(["o", "oh", "dear"]);
const PRONOUN_KINDS: Record<string, string> = {
  he: "he",
  him: "he",
  his: "he",
  she: "she",
  her: "she",
  hers: "she",
  they: "they",
  them: "they",
  their: "they",
  it: "it",
  its: "it",
  you: "you",
  your: "you",
  yours: "you",
};

const SUBJECT_LOOKUP = new Map<string, PersonificationSubject>();
for (const subject of PERSONIFICATION_SUBJECTS) {
  for (const form of subject.forms) {
    if (!SUBJECT_LOOKUP.has(form)) SUBJECT_LOOKUP.set(form, subject);
    for (const base of personificationWordBases(form)) {
      if (!SUBJECT_LOOKUP.has(base)) SUBJECT_LOOKUP.set(base, subject);
    }
  }
}

const VERB_LOOKUP = new Map<string, PersonificationVerb>();
for (const verb of PERSONIFICATION_VERBS) {
  for (const form of verb.forms) {
    if (!VERB_LOOKUP.has(form)) VERB_LOOKUP.set(form, verb);
    for (const base of personificationWordBases(form)) {
      if (!VERB_LOOKUP.has(base)) VERB_LOOKUP.set(base, verb);
    }
  }
}

function lookupSubject(word: string): PersonificationSubject | null {
  const direct = SUBJECT_LOOKUP.get(word);
  if (direct && personificationWordsMeet(word, direct.forms[0])) return direct;
  for (const base of personificationWordBases(word)) {
    const entry = SUBJECT_LOOKUP.get(base);
    if (entry && personificationWordsMeet(word, entry.forms[0])) return entry;
  }
  return null;
}

function lookupVerb(word: string): PersonificationVerb | null {
  const direct = VERB_LOOKUP.get(word);
  if (direct && personificationWordsMeet(word, direct.forms[0])) return direct;
  for (const base of personificationWordBases(word)) {
    const entry = VERB_LOOKUP.get(base);
    if (entry && personificationWordsMeet(word, entry.forms[0])) return entry;
  }
  return null;
}

function buildCore(parsed: ParsedInput): Core {
  const subjectOccurrences: SubjectOccurrence[] = [];
  const verbOccurrences: VerbOccurrence[] = [];
  const subjectsByLine = new Map<number, SubjectOccurrence[]>();
  const verbsByLine = new Map<number, VerbOccurrence[]>();

  for (const line of parsed.lines) {
    const lineSubjects: SubjectOccurrence[] = [];
    const lineVerbs: VerbOccurrence[] = [];
    for (const token of line.tokens) {
      const subject = lookupSubject(token.normalized);
      if (subject) {
        const windowStart = Math.max(
          0,
          token.index - parsed.subjectWindowWords,
        );
        const windowEnd = Math.min(
          line.tokens.length - 1,
          token.index + parsed.subjectWindowWords,
        );
        const pronounsNear: string[] = [];
        let addressed = false;
        for (let i = windowStart; i <= windowEnd; i += 1) {
          if (i === token.index) continue;
          const word = line.tokens[i].normalized;
          const pronoun = PRONOUN_KINDS[word];
          if (pronoun && !pronounsNear.includes(pronoun)) {
            pronounsNear.push(pronoun);
          }
          if (
            (ADDRESS_WORDS.has(word) && i < token.index && token.index - i <= 2) ||
            ((word === "you" || word === "your") &&
              Math.abs(i - token.index) <= parsed.subjectWindowWords)
          ) {
            addressed = true;
          }
        }
        const occurrence: SubjectOccurrence = {
          subject,
          displayForm: token.raw,
          writtenIndex: line.writtenIndex,
          tokenIndex: token.index,
          addressed,
          pronounsNear,
        };
        lineSubjects.push(occurrence);
        subjectOccurrences.push(occurrence);
      }
      const verb = lookupVerb(token.normalized);
      if (verb) {
        const occurrence: VerbOccurrence = {
          verb,
          displayForm: token.raw,
          writtenIndex: line.writtenIndex,
          tokenIndex: token.index,
        };
        lineVerbs.push(occurrence);
        verbOccurrences.push(occurrence);
      }
    }
    subjectsByLine.set(line.writtenIndex, lineSubjects);
    verbsByLine.set(line.writtenIndex, lineVerbs);
  }

  // Signal occurrences: longest wording stands where signals overlap.
  const occurrences: PersonificationOccurrence[] = [];
  for (const line of parsed.lines) {
    const candidates: {
      signal: PersonificationSignal;
      match: PhraseMatch;
      order: number;
    }[] = [];
    parsed.signals.forEach((signal, order) => {
      for (const match of phraseMatchesInLine(line, signal.forms)) {
        candidates.push({ signal, match, order });
      }
    });
    candidates.sort(
      (a, b) =>
        b.match.tokenLength - a.match.tokenLength ||
        a.match.tokenIndex - b.match.tokenIndex ||
        a.order - b.order,
    );
    const taken = new Set<number>();
    const accepted: typeof candidates = [];
    for (const candidate of candidates) {
      const span = Array.from(
        { length: candidate.match.tokenLength },
        (_, i) => candidate.match.tokenIndex + i,
      );
      if (span.some((index) => taken.has(index))) continue;
      span.forEach((index) => taken.add(index));
      accepted.push(candidate);
    }
    accepted.sort((a, b) => a.match.tokenIndex - b.match.tokenIndex);
    const lineSubjects = subjectsByLine.get(line.writtenIndex) ?? [];
    for (const { signal, match } of accepted) {
      let nearest: SubjectOccurrence | null = null;
      let nearestDistance: number | null = null;
      for (const subjectOccurrence of lineSubjects) {
        const distance = Math.abs(
          subjectOccurrence.tokenIndex - match.tokenIndex,
        );
        if (
          distance <= parsed.subjectWindowWords &&
          (nearestDistance === null || distance < nearestDistance)
        ) {
          nearest = subjectOccurrence;
          nearestDistance = distance;
        }
      }
      occurrences.push({
        signalId: signal.id,
        signalName: signal.name,
        kind: signal.kind,
        stance: signal.stance,
        origin: signal.origin,
        form: match.form,
        displayForm: match.displayForm,
        writtenIndex: line.writtenIndex,
        stanzaIndex: line.stanzaIndex,
        section: line.section,
        voice: line.voice,
        lineText: line.text,
        tokenIndex: match.tokenIndex,
        negated: negatedBefore(line, match.tokenIndex),
        quoted: quotedAt(line, match.start, match.end),
        emphasised: emphasisedAt(line, match.start, match.end),
        subjectId: nearest?.subject.id ?? null,
        subjectWord: nearest?.displayForm ?? null,
        subjectCategory: nearest?.subject.category ?? null,
        subjectDistanceWords: nearestDistance,
      });
    }
  }

  // Animacy pairings: each subject with its nearest verb in window.
  const pairings: PersonificationPairing[] = [];
  for (const line of parsed.lines) {
    const lineSubjects = subjectsByLine.get(line.writtenIndex) ?? [];
    const lineVerbs = verbsByLine.get(line.writtenIndex) ?? [];
    for (const subjectOccurrence of lineSubjects) {
      let nearest: VerbOccurrence | null = null;
      let nearestDistance: number | null = null;
      for (const verbOccurrence of lineVerbs) {
        if (verbOccurrence.tokenIndex === subjectOccurrence.tokenIndex) {
          continue;
        }
        const distance = Math.abs(
          verbOccurrence.tokenIndex - subjectOccurrence.tokenIndex,
        );
        if (
          distance <= parsed.subjectWindowWords &&
          (nearestDistance === null || distance < nearestDistance)
        ) {
          nearest = verbOccurrence;
          nearestDistance = distance;
        }
      }
      if (!nearest || nearestDistance === null) continue;
      const verbToken = line.tokens[nearest.tokenIndex];
      const negated =
        negatedBefore(line, nearest.tokenIndex) ||
        negatedBefore(line, subjectOccurrence.tokenIndex, 2);
      pairings.push({
        subjectId: subjectOccurrence.subject.id,
        subjectWord: subjectOccurrence.displayForm,
        subjectCategory: subjectOccurrence.subject.category,
        verbId: nearest.verb.id,
        verbWord: nearest.displayForm,
        verbFamily: nearest.verb.family,
        writtenIndex: line.writtenIndex,
        stanzaIndex: line.stanzaIndex,
        section: line.section,
        voice: line.voice,
        lineText: line.text,
        distanceWords: nearestDistance,
        order:
          subjectOccurrence.tokenIndex < nearest.tokenIndex
            ? "subject-before-verb"
            : "verb-before-subject",
        negated,
        quoted: quotedAt(line, verbToken.start, verbToken.end),
        addressed: subjectOccurrence.addressed,
        pronounsNear: subjectOccurrence.pronounsNear,
        evidence: `"${subjectOccurrence.displayForm}" (${subjectOccurrence.subject.category}) stands ${nearestDistance} word(s) from "${nearest.displayForm}" (${nearest.verb.family} verb) on written line ${line.writtenIndex + 1}.`,
        counterReading: `${nearest.verb.counterReading} ${subjectOccurrence.subject.counterReading}`,
      });
    }
  }

  return { parsed, occurrences, subjectOccurrences, verbOccurrences, pairings };
}

function coreFor(input: PersonificationDepthInput): Core {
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

/* ------------------------------------------------------------------ */
/* Signal inventory                                                    */
/* ------------------------------------------------------------------ */

export interface PersonificationSignalSummary {
  signalId: string;
  name: string;
  kind: PersonificationSignalKind;
  stance: PersonificationFramingStance;
  origin: PersonificationSignalOrigin;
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
  subjectIds: string[];
  reading: string;
  counterReading: string;
  occurrences: PersonificationOccurrence[];
}

export interface PersonificationKindCount {
  kind: PersonificationSignalKind;
  signalCount: number;
  occurrenceCount: number;
  instanceCount: number;
}

export interface PersonificationInventory {
  writtenLineCount: number;
  stanzaCount: number;
  wordCount: number;
  presentSignalCount: number;
  listedSignalCount: number;
  omittedSignalCount: number;
  occurrenceCount: number;
  instanceCount: number;
  pairingCount: number;
  customSignalCount: number;
  excludedSignalCount: number;
  negatedOccurrenceCount: number;
  quotedOccurrenceCount: number;
  emphasisedOccurrenceCount: number;
  withSubjectCount: number;
  topSignalShare: number;
  kindCounts: PersonificationKindCount[];
  stanceCounts: { stance: PersonificationFramingStance; count: number }[];
  signals: PersonificationSignalSummary[];
  notes: string[];
}

function instanceLineIndices(core: Core): number[] {
  const indices = new Set<number>();
  for (const occurrence of core.occurrences) indices.add(occurrence.writtenIndex);
  for (const pairing of core.pairings) indices.add(pairing.writtenIndex);
  return [...indices].sort((a, b) => a - b);
}

function inventoryFromCore(core: Core): PersonificationInventory {
  const { parsed, occurrences } = core;
  const bySignal = new Map<string, PersonificationOccurrence[]>();
  for (const occurrence of occurrences) {
    const list = bySignal.get(occurrence.signalId) ?? [];
    list.push(occurrence);
    bySignal.set(occurrence.signalId, list);
  }
  const signalById = new Map(parsed.signals.map((s) => [s.id, s]));
  const summaries: PersonificationSignalSummary[] = [...bySignal.entries()]
    .map(([signalId, list]) => {
      const signal = signalById.get(signalId) as PersonificationSignal;
      const exactForms = uniqueInOrder(list.map((o) => o.displayForm));
      return {
        signalId,
        name: signal.name,
        kind: signal.kind,
        stance: signal.stance,
        origin: signal.origin,
        forms: signal.forms,
        exactForms: exactForms.slice(0, MAX_PERSONIFICATION_OCCURRENCES_LISTED),
        exactFormCount: exactForms.length,
        occurrenceCount: list.length,
        listedOccurrenceCount: Math.min(
          list.length,
          MAX_PERSONIFICATION_OCCURRENCES_LISTED,
        ),
        omittedOccurrenceCount: Math.max(
          0,
          list.length - MAX_PERSONIFICATION_OCCURRENCES_LISTED,
        ),
        negatedCount: list.filter((o) => o.negated).length,
        quotedCount: list.filter((o) => o.quoted).length,
        emphasisedCount: list.filter((o) => o.emphasised).length,
        firstWrittenIndex: Math.min(...list.map((o) => o.writtenIndex)),
        lastWrittenIndex: Math.max(...list.map((o) => o.writtenIndex)),
        voices: uniqueInOrder(list.map((o) => o.voice)),
        sections: uniqueInOrder(list.map((o) => o.section)),
        subjectIds: uniqueInOrder(list.map((o) => o.subjectId)),
        reading: signal.reading,
        counterReading: signal.counterReading,
        occurrences: list.slice(0, MAX_PERSONIFICATION_OCCURRENCES_LISTED),
      };
    })
    .sort(
      (a, b) =>
        b.occurrenceCount - a.occurrenceCount ||
        a.firstWrittenIndex - b.firstWrittenIndex ||
        a.signalId.localeCompare(b.signalId),
    );

  const kindCounts = PERSONIFICATION_KIND_IDS.map((kindId) => {
    const kindOccurrences = occurrences.filter((o) => o.kind === kindId);
    return {
      kind: kindId,
      signalCount: new Set(kindOccurrences.map((o) => o.signalId)).size,
      occurrenceCount: kindOccurrences.length,
      instanceCount: new Set(kindOccurrences.map((o) => o.writtenIndex)).size,
    };
  });
  const stanceCounts = PERSONIFICATION_FRAMING_STANCES.filter(
    (stance) => stance !== "none",
  ).map((stance) => ({
    stance,
    count: occurrences.filter((o) => o.stance === stance).length,
  }));

  const notes = [...parsed.notes];
  if (parsed.lines.length > 0 && occurrences.length === 0) {
    notes.push(
      "No catalogued animacy signal stands in the piece at the wordings this reading knows; a lending carried in other words, or in scene and structure alone, stands outside this inventory.",
    );
  }
  if (summaries.length > MAX_PERSONIFICATION_SIGNALS_LISTED) {
    notes.push(
      `${summaries.length - MAX_PERSONIFICATION_SIGNALS_LISTED} further present signal(s) stand past the listing cap; the present count stays exact.`,
    );
  }

  return {
    writtenLineCount: parsed.lines.length,
    stanzaCount: stanzaCount(parsed.lines),
    wordCount: parsed.lines.reduce((sum, line) => sum + line.tokens.length, 0),
    presentSignalCount: summaries.length,
    listedSignalCount: Math.min(
      summaries.length,
      MAX_PERSONIFICATION_SIGNALS_LISTED,
    ),
    omittedSignalCount: Math.max(
      0,
      summaries.length - MAX_PERSONIFICATION_SIGNALS_LISTED,
    ),
    occurrenceCount: occurrences.length,
    instanceCount: instanceLineIndices(core).length,
    pairingCount: core.pairings.length,
    customSignalCount: parsed.customSignalCount,
    excludedSignalCount: parsed.excludedSignalCount,
    negatedOccurrenceCount: occurrences.filter((o) => o.negated).length,
    quotedOccurrenceCount: occurrences.filter((o) => o.quoted).length,
    emphasisedOccurrenceCount: occurrences.filter((o) => o.emphasised).length,
    withSubjectCount: occurrences.filter((o) => o.subjectId !== null).length,
    topSignalShare: share(summaries[0]?.occurrenceCount ?? 0, occurrences.length),
    kindCounts,
    stanceCounts,
    signals: summaries.slice(0, MAX_PERSONIFICATION_SIGNALS_LISTED),
    notes,
  };
}

export function analyzePersonificationInventory(
  input: PersonificationDepthInput,
): PersonificationInventory {
  return inventoryFromCore(coreFor(input));
}

/* ------------------------------------------------------------------ */
/* Candidate instances                                                 */
/* ------------------------------------------------------------------ */

export type PersonificationInstanceShape =
  | "personified"
  | "anthropomorphic-figure"
  | "pathetic-fallacy"
  | "speaking-nonhuman"
  | "addressed-nonhuman"
  | "framed-lending"
  | "mixed-kinds"
  | "animacy-pairing"
  | "negated-wording";

export interface PersonificationInstance {
  writtenIndex: number;
  stanzaIndex: number;
  section: string | null;
  voice: string | null;
  lineText: string;
  shape: PersonificationInstanceShape;
  kinds: PersonificationSignalKind[];
  signalIds: string[];
  displayForms: string[];
  subjectIds: string[];
  verbIds: string[];
  pairingCount: number;
  negated: boolean;
  quoted: boolean;
  emphasised: boolean;
  addressed: boolean;
  evidence: string;
  counterReadings: string[];
}

export interface PersonificationInstances {
  instanceCount: number;
  listedInstanceCount: number;
  omittedInstanceCount: number;
  plainLineCount: number;
  shapeCounts: { shape: PersonificationInstanceShape; count: number }[];
  mixedKindCount: number;
  framedCount: number;
  addressedCount: number;
  quotedInstanceCount: number;
  negatedOnlyCount: number;
  instances: PersonificationInstance[];
  notes: string[];
}

function instancesFromCore(core: Core): PersonificationInstances {
  const indices = instanceLineIndices(core);
  const instances: PersonificationInstance[] = indices.map((writtenIndex) => {
    const line = core.parsed.lines[writtenIndex];
    const occurrences = core.occurrences.filter(
      (o) => o.writtenIndex === writtenIndex,
    );
    const pairings = core.pairings.filter(
      (p) => p.writtenIndex === writtenIndex,
    );
    const liveOccurrences = occurrences.filter((o) => !o.negated);
    const livePairings = pairings.filter((p) => !p.negated);
    const kinds = PERSONIFICATION_KIND_IDS.filter((kindId) =>
      liveOccurrences.some((o) => o.kind === kindId),
    );
    const nonFramingKinds = kinds.filter((k) => k !== "framing");
    const addressed =
      pairings.some((p) => p.addressed) ||
      liveOccurrences.some((o) => o.stance === "address");
    const framed = liveOccurrences.some((o) => o.kind === "framing");
    const speaking = livePairings.some((p) => p.verbFamily === "speech");
    const allNegated =
      occurrences.length + pairings.length > 0 &&
      liveOccurrences.length === 0 &&
      livePairings.length === 0;

    let shape: PersonificationInstanceShape;
    if (allNegated) shape = "negated-wording";
    else if (nonFramingKinds.length > 1) shape = "mixed-kinds";
    else if (nonFramingKinds.includes("pathetic-fallacy"))
      shape = "pathetic-fallacy";
    else if (nonFramingKinds.includes("anthropomorphism"))
      shape = "anthropomorphic-figure";
    else if (speaking) shape = "speaking-nonhuman";
    else if (addressed) shape = "addressed-nonhuman";
    else if (framed && (nonFramingKinds.length > 0 || livePairings.length > 0))
      shape = "framed-lending";
    else if (nonFramingKinds.includes("personification"))
      shape = "personified";
    else if (livePairings.length > 0) shape = "animacy-pairing";
    else if (framed) shape = "framed-lending";
    else shape = "personified";

    const displayForms = uniqueInOrder([
      ...occurrences.map((o) => o.displayForm),
      ...pairings.flatMap((p) => [p.subjectWord, p.verbWord]),
    ]);
    const counterReadings = uniqueInOrder([
      ...occurrences.map(
        (o) =>
          getPersonificationKind(o.kind)?.counterReading ?? null,
      ),
      ...pairings.map((p) => p.counterReading),
    ]);
    const evidenceParts: string[] = [];
    if (occurrences.length > 0) {
      evidenceParts.push(
        `signal wording ${occurrences.map((o) => `"${o.displayForm}"`).join(", ")}`,
      );
    }
    if (pairings.length > 0) {
      evidenceParts.push(
        `pairing ${pairings
          .map((p) => `"${p.subjectWord}" near "${p.verbWord}"`)
          .join(", ")}`,
      );
    }
    return {
      writtenIndex,
      stanzaIndex: line.stanzaIndex,
      section: line.section,
      voice: line.voice,
      lineText: line.text,
      shape,
      kinds,
      signalIds: uniqueInOrder(occurrences.map((o) => o.signalId)),
      displayForms,
      subjectIds: uniqueInOrder([
        ...occurrences.map((o) => o.subjectId),
        ...pairings.map((p) => p.subjectId),
      ]),
      verbIds: uniqueInOrder(pairings.map((p) => p.verbId)),
      pairingCount: pairings.length,
      negated: allNegated,
      quoted:
        occurrences.some((o) => o.quoted) || pairings.some((p) => p.quoted),
      emphasised: occurrences.some((o) => o.emphasised),
      addressed,
      evidence: `Written line ${writtenIndex + 1} carries ${evidenceParts.join(" and ")}.`,
      counterReadings,
    };
  });

  const shapeOrder: PersonificationInstanceShape[] = [
    "personified",
    "anthropomorphic-figure",
    "pathetic-fallacy",
    "speaking-nonhuman",
    "addressed-nonhuman",
    "framed-lending",
    "mixed-kinds",
    "animacy-pairing",
    "negated-wording",
  ];
  const notes: string[] = [];
  if (instances.some((i) => i.shape === "mixed-kinds")) {
    notes.push(
      "At least one line lends more than one kind of human trait in the same breath; the kinds are named beside the line rather than settled into one.",
    );
  }
  if (instances.some((i) => i.shape === "negated-wording")) {
    notes.push(
      "Negated wording is named as negated: a thing stated not to answer, speak, or live is counted as wording, not read as lending.",
    );
  }
  if (instances.length > MAX_PERSONIFICATION_INSTANCES_LISTED) {
    notes.push(
      `${instances.length - MAX_PERSONIFICATION_INSTANCES_LISTED} further candidate instance(s) stand past the listing cap; the instance count stays exact.`,
    );
  }
  return {
    instanceCount: instances.length,
    listedInstanceCount: Math.min(
      instances.length,
      MAX_PERSONIFICATION_INSTANCES_LISTED,
    ),
    omittedInstanceCount: Math.max(
      0,
      instances.length - MAX_PERSONIFICATION_INSTANCES_LISTED,
    ),
    plainLineCount: core.parsed.lines.length - instances.length,
    shapeCounts: shapeOrder
      .map((shape) => ({
        shape,
        count: instances.filter((i) => i.shape === shape).length,
      }))
      .filter((row) => row.count > 0),
    mixedKindCount: instances.filter((i) => i.shape === "mixed-kinds").length,
    framedCount: instances.filter((i) =>
      core.occurrences.some(
        (o) => o.writtenIndex === i.writtenIndex && o.kind === "framing" && !o.negated,
      ),
    ).length,
    addressedCount: instances.filter((i) => i.addressed).length,
    quotedInstanceCount: instances.filter((i) => i.quoted).length,
    negatedOnlyCount: instances.filter((i) => i.shape === "negated-wording")
      .length,
    instances: instances.slice(0, MAX_PERSONIFICATION_INSTANCES_LISTED),
    notes,
  };
}

export function analyzePersonificationInstances(
  input: PersonificationDepthInput,
): PersonificationInstances {
  return instancesFromCore(coreFor(input));
}

/* ------------------------------------------------------------------ */
/* Animacy verbs and subjects                                          */
/* ------------------------------------------------------------------ */

export interface PersonificationSubjectRow {
  subjectId: string;
  category: PersonificationSubjectCategory;
  occurrenceCount: number;
  pairingCount: number;
  addressedCount: number;
  verbIds: string[];
  firstWrittenIndex: number;
  lastWrittenIndex: number;
}

export interface PersonificationVerbRow {
  verbId: string;
  family: PersonificationVerbFamily;
  occurrenceCount: number;
  pairingCount: number;
  subjectIds: string[];
}

export interface PersonificationAnimacy {
  subjectWindowWords: number;
  subjectOccurrenceCount: number;
  verbOccurrenceCount: number;
  pairingCount: number;
  listedPairingCount: number;
  omittedPairingCount: number;
  unpairedSubjectCount: number;
  subjectBeforeVerbCount: number;
  verbBeforeSubjectCount: number;
  negatedPairingCount: number;
  addressedSubjectCount: number;
  categoryCounts: {
    category: PersonificationSubjectCategory;
    subjectCount: number;
    pairingCount: number;
  }[];
  familyCounts: {
    family: PersonificationVerbFamily;
    verbCount: number;
    pairingCount: number;
  }[];
  pronounCounts: { pronoun: string; count: number }[];
  subjects: PersonificationSubjectRow[];
  verbs: PersonificationVerbRow[];
  pairings: PersonificationPairing[];
  notes: string[];
}

function animacyFromCore(core: Core): PersonificationAnimacy {
  const { pairings, subjectOccurrences, verbOccurrences } = core;
  const pairedSubjectKeys = new Set(
    pairings.map((p) => `${p.writtenIndex}:${p.subjectId}:${p.subjectWord}`),
  );
  const subjectRows = new Map<string, PersonificationSubjectRow>();
  for (const occurrence of subjectOccurrences) {
    const row = subjectRows.get(occurrence.subject.id) ?? {
      subjectId: occurrence.subject.id,
      category: occurrence.subject.category,
      occurrenceCount: 0,
      pairingCount: 0,
      addressedCount: 0,
      verbIds: [],
      firstWrittenIndex: occurrence.writtenIndex,
      lastWrittenIndex: occurrence.writtenIndex,
    };
    row.occurrenceCount += 1;
    if (occurrence.addressed) row.addressedCount += 1;
    row.firstWrittenIndex = Math.min(row.firstWrittenIndex, occurrence.writtenIndex);
    row.lastWrittenIndex = Math.max(row.lastWrittenIndex, occurrence.writtenIndex);
    subjectRows.set(occurrence.subject.id, row);
  }
  for (const pairing of pairings) {
    const row = subjectRows.get(pairing.subjectId);
    if (row) {
      row.pairingCount += 1;
      if (!row.verbIds.includes(pairing.verbId)) row.verbIds.push(pairing.verbId);
    }
  }
  const verbRows = new Map<string, PersonificationVerbRow>();
  for (const occurrence of verbOccurrences) {
    const row = verbRows.get(occurrence.verb.id) ?? {
      verbId: occurrence.verb.id,
      family: occurrence.verb.family,
      occurrenceCount: 0,
      pairingCount: 0,
      subjectIds: [],
    };
    row.occurrenceCount += 1;
    verbRows.set(occurrence.verb.id, row);
  }
  for (const pairing of pairings) {
    const row = verbRows.get(pairing.verbId);
    if (row) {
      row.pairingCount += 1;
      if (!row.subjectIds.includes(pairing.subjectId)) {
        row.subjectIds.push(pairing.subjectId);
      }
    }
  }
  const pronounCounts = ["he", "she", "they", "it", "you"].map((pronoun) => ({
    pronoun,
    count: subjectOccurrences.filter((o) => o.pronounsNear.includes(pronoun))
      .length,
  }));
  const notes: string[] = [
    `A pairing is a wording observation inside a ${core.parsed.subjectWindowWords}-word window: a catalogued inanimate subject standing near a catalogued animacy verb. It names where the words stand, not whether the thing lives in the piece's world.`,
  ];
  if (pairings.length > MAX_PERSONIFICATION_PAIRINGS_LISTED) {
    notes.push(
      `${pairings.length - MAX_PERSONIFICATION_PAIRINGS_LISTED} further pairing(s) stand past the listing cap; the pairing count stays exact.`,
    );
  }
  return {
    subjectWindowWords: core.parsed.subjectWindowWords,
    subjectOccurrenceCount: subjectOccurrences.length,
    verbOccurrenceCount: verbOccurrences.length,
    pairingCount: pairings.length,
    listedPairingCount: Math.min(
      pairings.length,
      MAX_PERSONIFICATION_PAIRINGS_LISTED,
    ),
    omittedPairingCount: Math.max(
      0,
      pairings.length - MAX_PERSONIFICATION_PAIRINGS_LISTED,
    ),
    unpairedSubjectCount: subjectOccurrences.filter(
      (o) =>
        !pairedSubjectKeys.has(
          `${o.writtenIndex}:${o.subject.id}:${o.displayForm}`,
        ),
    ).length,
    subjectBeforeVerbCount: pairings.filter(
      (p) => p.order === "subject-before-verb",
    ).length,
    verbBeforeSubjectCount: pairings.filter(
      (p) => p.order === "verb-before-subject",
    ).length,
    negatedPairingCount: pairings.filter((p) => p.negated).length,
    addressedSubjectCount: subjectOccurrences.filter((o) => o.addressed)
      .length,
    categoryCounts: PERSONIFICATION_SUBJECT_CATEGORIES.map((category) => ({
      category,
      subjectCount: subjectOccurrences.filter(
        (o) => o.subject.category === category,
      ).length,
      pairingCount: pairings.filter((p) => p.subjectCategory === category)
        .length,
    })),
    familyCounts: PERSONIFICATION_VERB_FAMILIES.map((family) => ({
      family,
      verbCount: verbOccurrences.filter((o) => o.verb.family === family)
        .length,
      pairingCount: pairings.filter((p) => p.verbFamily === family).length,
    })),
    pronounCounts,
    subjects: [...subjectRows.values()]
      .sort(
        (a, b) =>
          b.pairingCount - a.pairingCount ||
          b.occurrenceCount - a.occurrenceCount ||
          a.firstWrittenIndex - b.firstWrittenIndex,
      )
      .slice(0, MAX_PERSONIFICATION_GROUPS_LISTED),
    verbs: [...verbRows.values()]
      .sort(
        (a, b) =>
          b.pairingCount - a.pairingCount ||
          b.occurrenceCount - a.occurrenceCount ||
          a.verbId.localeCompare(b.verbId),
      )
      .slice(0, MAX_PERSONIFICATION_GROUPS_LISTED),
    pairings: pairings.slice(0, MAX_PERSONIFICATION_PAIRINGS_LISTED),
    notes,
  };
}

export function analyzePersonificationAnimacy(
  input: PersonificationDepthInput,
): PersonificationAnimacy {
  return animacyFromCore(coreFor(input));
}

/* ------------------------------------------------------------------ */
/* Framing and voice                                                   */
/* ------------------------------------------------------------------ */

export interface PersonificationGroupRow {
  label: string;
  occurrenceCount: number;
  pairingCount: number;
  kindCounts: { kind: PersonificationSignalKind; count: number }[];
  subjectIds: string[];
}

export interface PersonificationFraming {
  lineWindow: number;
  framingOccurrenceCount: number;
  hedgeCount: number;
  literalizingCount: number;
  addressCount: number;
  framingNearLendingCount: number;
  framingAloneCount: number;
  quotedLendingCount: number;
  voices: PersonificationGroupRow[];
  sections: PersonificationGroupRow[];
  unlabelledOccurrenceCount: number;
  notes: string[];
}

function groupRows(
  core: Core,
  pick: (line: ParsedLine) => string | null,
): PersonificationGroupRow[] {
  const labels = uniqueInOrder(core.parsed.lines.map(pick));
  return labels
    .map((label) => {
      const lineIndices = new Set(
        core.parsed.lines
          .filter((line) => pick(line) === label)
          .map((line) => line.writtenIndex),
      );
      const occurrences = core.occurrences.filter((o) =>
        lineIndices.has(o.writtenIndex),
      );
      const pairings = core.pairings.filter((p) =>
        lineIndices.has(p.writtenIndex),
      );
      return {
        label,
        occurrenceCount: occurrences.length,
        pairingCount: pairings.length,
        kindCounts: PERSONIFICATION_KIND_IDS.map((kindId) => ({
          kind: kindId,
          count: occurrences.filter((o) => o.kind === kindId && !o.negated)
            .length,
        })),
        subjectIds: uniqueInOrder(pairings.map((p) => p.subjectId)),
      };
    })
    .slice(0, MAX_PERSONIFICATION_GROUPS_LISTED);
}

function framingFromCore(core: Core): PersonificationFraming {
  const framing = core.occurrences.filter((o) => o.kind === "framing");
  const lendingLines = new Set<number>([
    ...core.occurrences
      .filter((o) => o.kind !== "framing" && !o.negated)
      .map((o) => o.writtenIndex),
    ...core.pairings.filter((p) => !p.negated).map((p) => p.writtenIndex),
  ]);
  const nearLending = framing.filter((occurrence) => {
    for (
      let index = occurrence.writtenIndex - core.parsed.lineWindow;
      index <= occurrence.writtenIndex + core.parsed.lineWindow;
      index += 1
    ) {
      if (lendingLines.has(index)) return true;
    }
    return false;
  });
  return {
    lineWindow: core.parsed.lineWindow,
    framingOccurrenceCount: framing.length,
    hedgeCount: framing.filter((o) => o.stance === "hedge").length,
    literalizingCount: framing.filter((o) => o.stance === "literalizing")
      .length,
    addressCount: framing.filter((o) => o.stance === "address").length,
    framingNearLendingCount: nearLending.length,
    framingAloneCount: framing.length - nearLending.length,
    quotedLendingCount: core.occurrences.filter(
      (o) => o.kind !== "framing" && o.quoted && !o.negated,
    ).length,
    voices: groupRows(core, (line) => line.voice),
    sections: groupRows(core, (line) => line.section),
    unlabelledOccurrenceCount: core.occurrences.filter(
      (o) => o.voice === null && o.section === null,
    ).length,
    notes: [
      "Framing is a claim about how to take the wording, not a settlement of it: an \"as if\" can carry the strongest lending in a piece, and a stated \"alive\" can be a character's error the piece disagrees with.",
      "Unlabelled lines stay unlabelled; no voice or section is guessed for them.",
    ],
  };
}

export function analyzePersonificationFraming(
  input: PersonificationDepthInput,
): PersonificationFraming {
  return framingFromCore(coreFor(input));
}

/* ------------------------------------------------------------------ */
/* Declared instances                                                  */
/* ------------------------------------------------------------------ */

export interface PersonificationDeclaredReading {
  name: string;
  forms: string[];
  status: "present" | "absent";
  writtenIndices: number[];
  displayForms: string[];
  nearbySignalIds: string[];
  nearbySubjectIds: string[];
  plainStatus: "present" | "absent" | "not-stated";
  plainWrittenIndices: number[];
  subjectStatus: "nearby" | "elsewhere" | "absent" | "not-stated";
  statedKind: PersonificationSignalKind | null;
  statedKindPresent: boolean | null;
  evidence: string;
  counterReading: string;
}

export interface PersonificationDeclared {
  declaredCount: number;
  presentCount: number;
  absentCount: number;
  readings: PersonificationDeclaredReading[];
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
    .slice(0, MAX_PERSONIFICATION_FORMS_PER_LIST);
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

function declaredFromCore(core: Core): PersonificationDeclared {
  const readings: PersonificationDeclaredReading[] = core.parsed.declared.map(
    (declared, index) => {
      const name = cleanLabel(declared?.name) ?? `declared ${index + 1}`;
      const forms = (Array.isArray(declared?.forms) ? declared.forms : [])
        .filter((form) => typeof form === "string" && form.trim())
        .slice(0, MAX_PERSONIFICATION_FORMS_PER_LIST);
      const found = formLineMatches(core, forms);
      const plainForms = Array.isArray(declared?.plainForms)
        ? declared.plainForms.filter(
            (form) => typeof form === "string" && form.trim(),
          )
        : [];
      const plainFound = formLineMatches(core, plainForms);
      const subject = cleanLabel(declared?.subject);
      let subjectStatus: PersonificationDeclaredReading["subjectStatus"] =
        "not-stated";
      if (subject) {
        const subjectFound = formLineMatches(core, [subject]);
        if (
          subjectFound.writtenIndices.some((i) =>
            found.writtenIndices.some(
              (j) => Math.abs(i - j) <= core.parsed.lineWindow,
            ),
          )
        ) {
          subjectStatus = "nearby";
        } else if (subjectFound.writtenIndices.length > 0) {
          subjectStatus = "elsewhere";
        } else {
          subjectStatus = "absent";
        }
      }
      const nearbySignalIds = uniqueInOrder(
        core.occurrences
          .filter((o) =>
            found.writtenIndices.some(
              (i) => Math.abs(o.writtenIndex - i) <= core.parsed.lineWindow,
            ),
          )
          .map((o) => o.signalId),
      );
      const nearbySubjectIds = uniqueInOrder(
        core.pairings
          .filter((p) =>
            found.writtenIndices.some(
              (i) => Math.abs(p.writtenIndex - i) <= core.parsed.lineWindow,
            ),
          )
          .map((p) => p.subjectId),
      );
      const statedKind =
        declared?.kind && getPersonificationKind(declared.kind)
          ? declared.kind
          : null;
      const statedKindPresent =
        statedKind === null
          ? null
          : core.occurrences.some(
              (o) =>
                o.kind === statedKind &&
                !o.negated &&
                found.writtenIndices.some(
                  (i) =>
                    Math.abs(o.writtenIndex - i) <= core.parsed.lineWindow,
                ),
            );
      return {
        name,
        forms,
        status: found.writtenIndices.length > 0 ? "present" : "absent",
        writtenIndices: found.writtenIndices,
        displayForms: found.displayForms,
        nearbySignalIds,
        nearbySubjectIds,
        plainStatus:
          plainForms.length === 0
            ? "not-stated"
            : plainFound.writtenIndices.length > 0
              ? "present"
              : "absent",
        plainWrittenIndices: plainFound.writtenIndices,
        subjectStatus,
        statedKind,
        statedKindPresent,
        evidence:
          found.writtenIndices.length > 0
            ? `Declared wording ${found.displayForms.map((f) => `"${f}"`).join(", ")} stands on written line(s) ${found.writtenIndices.map((i) => i + 1).join(", ")}.`
            : `Declared wording ${forms.map((f) => `"${f}"`).join(", ") || "(none stated)"} does not stand on the page at that wording.`,
        counterReading:
          "A declaration is read at the wording stated: a lending carried in other words, or in scene and structure alone, reads as absent here, and that absence describes the wording, not the intention.",
      };
    },
  );

  const declaredWordings = core.parsed.declared.flatMap((declared) =>
    Array.isArray(declared?.forms) ? declared.forms : [],
  );
  const declaredLines = new Set(
    formLineMatches(core, declaredWordings).writtenIndices,
  );
  const instanceIndices = instanceLineIndices(core);
  const undeclaredWrittenIndices =
    core.parsed.declared.length === 0
      ? []
      : instanceIndices.filter((index) => {
          if (declaredLines.has(index)) return false;
          // A pairing or signal wording meeting a declared wording
          // on the same line also counts as declared company.
          const lineForms = [
            ...core.occurrences
              .filter((o) => o.writtenIndex === index)
              .map((o) => o.displayForm),
            ...core.pairings
              .filter((p) => p.writtenIndex === index)
              .flatMap((p) => [p.subjectWord, p.verbWord]),
          ];
          return !declaredWordings.some((declaredForm) =>
            lineForms.some((lineForm) =>
              normalizePersonificationWords(declaredForm).some((word) =>
                personificationWordsMeet(word, lineForm),
              ),
            ),
          );
        });

  return {
    declaredCount: readings.length,
    presentCount: readings.filter((r) => r.status === "present").length,
    absentCount: readings.filter((r) => r.status === "absent").length,
    readings,
    undeclaredInstanceCount: undeclaredWrittenIndices.length,
    undeclaredWrittenIndices,
    notes:
      readings.length === 0
        ? [
            "No lending was declared for this reading; candidate instances stand as the catalog and pairings find them, with intention neither claimed nor denied.",
          ]
        : [
            "Declared and undeclared are wording facts: an undeclared candidate may be the writer's design in other words, and a declared absence may be a lending carried by scene alone.",
          ],
  };
}

export function analyzeDeclaredPersonifications(
  input: PersonificationDepthInput,
): PersonificationDeclared {
  return declaredFromCore(coreFor(input));
}

/* ------------------------------------------------------------------ */
/* System and shapes                                                   */
/* ------------------------------------------------------------------ */

export interface PersonificationMeeting {
  kinds: [PersonificationSignalKind, PersonificationSignalKind];
  lineCount: number;
  writtenIndices: number[];
}

export interface PersonificationThird {
  third: "opening" | "middle" | "closing";
  writtenLineCount: number;
  occurrenceCount: number;
  pairingCount: number;
  instanceCount: number;
}

export interface PersonificationSystem {
  presentKindCount: number;
  meetings: PersonificationMeeting[];
  meetingCount: number;
  groups: PersonificationSignalKind[][];
  isolatedKinds: PersonificationSignalKind[];
  thirds: PersonificationThird[];
  stanzaCounts: { stanzaIndex: number; occurrenceCount: number; pairingCount: number }[];
  returningSignals: { signalId: string; occurrenceCount: number; writtenIndices: number[] }[];
  returningSubjects: { subjectId: string; pairingCount: number; writtenIndices: number[] }[];
  transitions: {
    from: PersonificationSignalKind;
    to: PersonificationSignalKind;
    count: number;
  }[];
  crowdedLine: {
    writtenIndex: number;
    lineText: string;
    occurrenceCount: number;
    pairingCount: number;
  } | null;
  repeatedLines: { lineText: string; count: number; writtenIndices: number[] }[];
  notes: string[];
}

function systemFromCore(core: Core): PersonificationSystem {
  const live = core.occurrences.filter((o) => !o.negated);
  const presentKinds = PERSONIFICATION_KIND_IDS.filter((kindId) =>
    live.some((o) => o.kind === kindId),
  );
  const kindsByLine = new Map<number, PersonificationSignalKind[]>();
  for (const occurrence of live) {
    const list = kindsByLine.get(occurrence.writtenIndex) ?? [];
    if (!list.includes(occurrence.kind)) list.push(occurrence.kind);
    kindsByLine.set(occurrence.writtenIndex, list);
  }
  const meetingMap = new Map<string, PersonificationMeeting>();
  for (const [writtenIndex, kinds] of kindsByLine) {
    for (let i = 0; i < kinds.length; i += 1) {
      for (let j = i + 1; j < kinds.length; j += 1) {
        const pair = [kinds[i], kinds[j]].sort(
          (a, b) =>
            PERSONIFICATION_KIND_IDS.indexOf(a) -
            PERSONIFICATION_KIND_IDS.indexOf(b),
        ) as [PersonificationSignalKind, PersonificationSignalKind];
        const key = pair.join("|");
        const meeting = meetingMap.get(key) ?? {
          kinds: pair,
          lineCount: 0,
          writtenIndices: [],
        };
        meeting.lineCount += 1;
        meeting.writtenIndices.push(writtenIndex);
        meetingMap.set(key, meeting);
      }
    }
  }
  const meetings = [...meetingMap.values()].sort(
    (a, b) =>
      b.lineCount - a.lineCount ||
      a.kinds.join("|").localeCompare(b.kinds.join("|")),
  );
  // Connected groups of meeting kinds; isolated kinds stand alone.
  const adjacency = new Map<PersonificationSignalKind, Set<PersonificationSignalKind>>();
  for (const kindId of presentKinds) adjacency.set(kindId, new Set());
  for (const meeting of meetings) {
    adjacency.get(meeting.kinds[0])?.add(meeting.kinds[1]);
    adjacency.get(meeting.kinds[1])?.add(meeting.kinds[0]);
  }
  const visited = new Set<PersonificationSignalKind>();
  const groups: PersonificationSignalKind[][] = [];
  for (const kindId of presentKinds) {
    if (visited.has(kindId)) continue;
    const group: PersonificationSignalKind[] = [];
    const stack = [kindId];
    while (stack.length > 0) {
      const current = stack.pop() as PersonificationSignalKind;
      if (visited.has(current)) continue;
      visited.add(current);
      group.push(current);
      for (const next of adjacency.get(current) ?? []) stack.push(next);
    }
    groups.push(
      group.sort(
        (a, b) =>
          PERSONIFICATION_KIND_IDS.indexOf(a) -
          PERSONIFICATION_KIND_IDS.indexOf(b),
      ),
    );
  }
  const isolatedKinds = presentKinds.filter(
    (kindId) => (adjacency.get(kindId)?.size ?? 0) === 0,
  );

  const lineCount = core.parsed.lines.length;
  const thirdNames: PersonificationThird["third"][] = [
    "opening",
    "middle",
    "closing",
  ];
  const thirds = thirdNames.map((third, index) => {
    const inThird = (writtenIndex: number) =>
      lineCount === 0
        ? false
        : Math.min(2, Math.floor((writtenIndex * 3) / lineCount)) === index;
    return {
      third,
      writtenLineCount: core.parsed.lines.filter((line) =>
        inThird(line.writtenIndex),
      ).length,
      occurrenceCount: live.filter((o) => inThird(o.writtenIndex)).length,
      pairingCount: core.pairings.filter(
        (p) => !p.negated && inThird(p.writtenIndex),
      ).length,
      instanceCount: instanceLineIndices(core).filter(inThird).length,
    };
  });

  const stanzaIndices = uniqueInOrder(
    core.parsed.lines.map((line) => String(line.stanzaIndex)),
  ).map(Number);
  const stanzaCounts = stanzaIndices.map((stanzaIndex) => ({
    stanzaIndex,
    occurrenceCount: live.filter((o) => o.stanzaIndex === stanzaIndex).length,
    pairingCount: core.pairings.filter(
      (p) => !p.negated && p.stanzaIndex === stanzaIndex,
    ).length,
  }));

  const signalLines = new Map<string, number[]>();
  for (const occurrence of live) {
    const list = signalLines.get(occurrence.signalId) ?? [];
    list.push(occurrence.writtenIndex);
    signalLines.set(occurrence.signalId, list);
  }
  const returningSignals = [...signalLines.entries()]
    .filter(([, indices]) => new Set(indices).size > 1)
    .map(([signalId, indices]) => ({
      signalId,
      occurrenceCount: indices.length,
      writtenIndices: [...new Set(indices)].sort((a, b) => a - b),
    }))
    .sort((a, b) => b.occurrenceCount - a.occurrenceCount);
  const subjectLines = new Map<string, number[]>();
  for (const pairing of core.pairings.filter((p) => !p.negated)) {
    const list = subjectLines.get(pairing.subjectId) ?? [];
    list.push(pairing.writtenIndex);
    subjectLines.set(pairing.subjectId, list);
  }
  const returningSubjects = [...subjectLines.entries()]
    .filter(([, indices]) => new Set(indices).size > 1)
    .map(([subjectId, indices]) => ({
      subjectId,
      pairingCount: indices.length,
      writtenIndices: [...new Set(indices)].sort((a, b) => a - b),
    }))
    .sort((a, b) => b.pairingCount - a.pairingCount);

  const transitionMap = new Map<string, number>();
  const orderedLive = [...live].sort(
    (a, b) => a.writtenIndex - b.writtenIndex || a.tokenIndex - b.tokenIndex,
  );
  for (let i = 1; i < orderedLive.length; i += 1) {
    const from = orderedLive[i - 1].kind;
    const to = orderedLive[i].kind;
    if (from === to) continue;
    const key = `${from}|${to}`;
    transitionMap.set(key, (transitionMap.get(key) ?? 0) + 1);
  }
  const transitions = [...transitionMap.entries()]
    .map(([key, count]) => {
      const [from, to] = key.split("|") as [
        PersonificationSignalKind,
        PersonificationSignalKind,
      ];
      return { from, to, count };
    })
    .sort((a, b) => b.count - a.count || a.from.localeCompare(b.from));

  let crowdedLine: PersonificationSystem["crowdedLine"] = null;
  for (const line of core.parsed.lines) {
    const occurrenceCount = live.filter(
      (o) => o.writtenIndex === line.writtenIndex,
    ).length;
    const pairingCount = core.pairings.filter(
      (p) => !p.negated && p.writtenIndex === line.writtenIndex,
    ).length;
    if (
      occurrenceCount + pairingCount > 0 &&
      (crowdedLine === null ||
        occurrenceCount + pairingCount >
          crowdedLine.occurrenceCount + crowdedLine.pairingCount)
    ) {
      crowdedLine = {
        writtenIndex: line.writtenIndex,
        lineText: line.text,
        occurrenceCount,
        pairingCount,
      };
    }
  }

  const repeatedMap = new Map<string, number[]>();
  for (const line of core.parsed.lines) {
    const key = normalizePersonificationWords(line.text).join(" ");
    if (!key) continue;
    const list = repeatedMap.get(key) ?? [];
    list.push(line.writtenIndex);
    repeatedMap.set(key, list);
  }
  const repeatedLines = [...repeatedMap.entries()]
    .filter(([, indices]) => indices.length > 1)
    .map(([, indices]) => ({
      lineText: core.parsed.lines[indices[0]].text,
      count: indices.length,
      writtenIndices: indices,
    }))
    .sort((a, b) => b.count - a.count);

  return {
    presentKindCount: presentKinds.length,
    meetings: meetings.slice(0, MAX_PERSONIFICATION_MEETINGS_LISTED),
    meetingCount: meetings.length,
    groups,
    isolatedKinds,
    thirds,
    stanzaCounts,
    returningSignals,
    returningSubjects,
    transitions,
    crowdedLine,
    repeatedLines,
    notes: [
      "Sharing a line is not the same as interacting: a speaking wind and a gloomy sky can stand in one line as plain sequence, and the meeting is named as company, not as meaning.",
    ],
  };
}

export function analyzePersonificationSystem(
  input: PersonificationDepthInput,
): PersonificationSystem {
  return systemFromCore(coreFor(input));
}

export type PersonificationShapeId =
  | "single-personified-line"
  | "speaking-nature"
  | "pathetic-fallacy-weather"
  | "anthropomorphic-figure"
  | "addressed-nonhuman"
  | "framed-lending"
  | "mixed-kinds-one-line"
  | "returning-subject"
  | "subject-refrain"
  | "opening-personification"
  | "closing-personification"
  | "late-personification"
  | "crowded-line"
  | "quoted-personification"
  | "negated-lending"
  | "voices-split-by-kind"
  | "declared-instance-absent"
  | "candidate-nobody-declared"
  | "no-catalogued-signal";

export interface PersonificationShape {
  id: PersonificationShapeId;
  name: string;
  tradition: string;
  /** The exact operational rule a match satisfies. */
  definition: string;
  provenance: Provenance;
}

function shape(
  id: PersonificationShapeId,
  name: string,
  tradition: string,
  definition: string,
): PersonificationShape {
  return { id, name, tradition, definition, provenance: FEATURE_PROVENANCE };
}

export const PERSONIFICATION_SHAPES: readonly PersonificationShape[] = [
  shape("single-personified-line", "Single personified line", "the one lent trait in an otherwise plain piece, from the aside to the single apostrophe", "Exactly one candidate instance stands in the piece."),
  shape("speaking-nature", "Speaking nature", "fable, hymn, and weather writing where the nonhuman world is given a voice", "At least one unnegated pairing joins a weather, nature, or celestial subject to a speech verb."),
  shape("pathetic-fallacy-weather", "Pathetic fallacy weather", "the mood lent to sky and season so the outer world feels with the inner one", "An unnegated pathetic-fallacy signal stands near a weather or celestial subject, or a weather subject pairs with a feeling verb."),
  shape("anthropomorphic-figure", "Anthropomorphic figure", "the fuller human figure — body, kinship, rank, dress — lent to a nonhuman thing", "An unnegated anthropomorphism signal stands with a catalogued inanimate subject inside the stated word window."),
  shape("addressed-nonhuman", "Addressed nonhuman", "apostrophe: the speaker turns and speaks to the thing as to a person", "A catalogued inanimate subject stands addressed, by vocative or second-person wording, or an address-stance framing signal stands unnegated."),
  shape("framed-lending", "Framed lending", "the teller's hand on the lending: likeness hedged or life stated beside the trait", "A framing signal stands within the stated line window of a non-framing signal or an unnegated pairing."),
  shape("mixed-kinds-one-line", "Mixed kinds in one line", "the crowded breath: trait, figure, and mood lent together", "One written line carries unnegated signals of at least two non-framing kinds."),
  shape("returning-subject", "Returning subject", "the same nonhuman subject lent traits across a piece, gathering a character", "One catalogued subject pairs with an animacy verb on at least two written lines."),
  shape("subject-refrain", "Subject refrain", "the returning addressed or speaking thing as a refrain figure", "One catalogued subject pairs with an animacy verb on at least three written lines."),
  shape("opening-personification", "Opening personification", "the piece that opens by lending the world a trait", "The first written line is a candidate instance."),
  shape("closing-personification", "Closing personification", "the piece that closes on the lent trait, leaving the thing speaking or addressed", "The last written line is a candidate instance and the piece holds at least two written lines."),
  shape("late-personification", "Late personification", "the plain piece whose world wakes only at the end", "The piece holds at least six written lines and its first candidate instance stands in the closing third."),
  shape("crowded-line", "Crowded line", "the line where lendings gather thickest", "One written line carries at least four unnegated signal occurrences and pairings together."),
  shape("quoted-personification", "Quoted personification", "the lending placed in a quoted voice, owned or disowned by the speaker", "An unnegated non-framing signal stands inside quotation marks."),
  shape("negated-lending", "Negated lending", "the thing stated not to answer, speak, or live: refusal as a shape", "At least one candidate instance rests only on negated wording."),
  shape("voices-split-by-kind", "Voices split by kind", "the piece that gives each voice its own way of lending", "At least two labelled voices each carry unnegated non-framing signals, and no non-framing kind is shared between any two of them."),
  shape("declared-instance-absent", "Declared instance absent", "the stated design read against the page", "At least one declared instance is absent at its stated wording."),
  shape("candidate-nobody-declared", "Candidate nobody declared", "the lending on the page that the stated design does not name", "Declarations were stated and at least one candidate instance meets none of their wordings."),
  shape("no-catalogued-signal", "No catalogued signal", "the plain piece, described as it stands", "No catalogued signal occurrence and no animacy pairing stands in the piece."),
];

export const PERSONIFICATION_SHAPE_IDS: readonly PersonificationShapeId[] =
  PERSONIFICATION_SHAPES.map((s) => s.id);

export function getPersonificationShape(
  id: string,
): PersonificationShape | null {
  return PERSONIFICATION_SHAPES.find((s) => s.id === id) ?? null;
}

export interface PersonificationShapeMatch {
  shapeId: PersonificationShapeId;
  name: string;
  definition: string;
  reasons: string[];
  writtenIndices: number[];
  signalIds: string[];
  subjectIds: string[];
}

export interface PersonificationShapes {
  matchedShapeIds: PersonificationShapeId[];
  matches: PersonificationShapeMatch[];
  notes: string[];
}

function shapesFromCore(core: Core): PersonificationShapes {
  const instances = instancesFromCore(core);
  const declared = declaredFromCore(core);
  const system = systemFromCore(core);
  const live = core.occurrences.filter((o) => !o.negated);
  const livePairings = core.pairings.filter((p) => !p.negated);
  const instanceIndices = instanceLineIndices(core);
  const lineCount = core.parsed.lines.length;
  const matches: PersonificationShapeMatch[] = [];
  const add = (
    shapeId: PersonificationShapeId,
    reasons: string[],
    writtenIndices: number[],
    signalIds: string[] = [],
    subjectIds: string[] = [],
  ) => {
    const entry = getPersonificationShape(shapeId) as PersonificationShape;
    matches.push({
      shapeId,
      name: entry.name,
      definition: entry.definition,
      reasons,
      writtenIndices: [...new Set(writtenIndices)].sort((a, b) => a - b),
      signalIds: uniqueInOrder(signalIds),
      subjectIds: uniqueInOrder(subjectIds),
    });
  };

  if (instances.instanceCount === 1) {
    add(
      "single-personified-line",
      [`One candidate instance stands, on written line ${instanceIndices[0] + 1}.`],
      instanceIndices,
    );
  }
  const speaking = livePairings.filter(
    (p) =>
      p.verbFamily === "speech" &&
      ["weather", "nature", "celestial"].includes(p.subjectCategory),
  );
  if (speaking.length > 0) {
    add(
      "speaking-nature",
      speaking.map((p) => p.evidence),
      speaking.map((p) => p.writtenIndex),
      [],
      speaking.map((p) => p.subjectId),
    );
  }
  const patheticSignals = live.filter(
    (o) =>
      o.kind === "pathetic-fallacy" &&
      (o.subjectCategory === "weather" || o.subjectCategory === "celestial"),
  );
  const patheticPairings = livePairings.filter(
    (p) => p.subjectCategory === "weather" && p.verbFamily === "feeling",
  );
  if (patheticSignals.length > 0 || patheticPairings.length > 0) {
    add(
      "pathetic-fallacy-weather",
      [
        ...patheticSignals.map(
          (o) =>
            `"${o.displayForm}" stands near "${o.subjectWord}" on written line ${o.writtenIndex + 1}.`,
        ),
        ...patheticPairings.map((p) => p.evidence),
      ],
      [
        ...patheticSignals.map((o) => o.writtenIndex),
        ...patheticPairings.map((p) => p.writtenIndex),
      ],
      patheticSignals.map((o) => o.signalId),
      [
        ...patheticSignals.map((o) => o.subjectId ?? ""),
        ...patheticPairings.map((p) => p.subjectId),
      ],
    );
  }
  const figures = live.filter(
    (o) => o.kind === "anthropomorphism" && o.subjectId !== null,
  );
  if (figures.length > 0) {
    add(
      "anthropomorphic-figure",
      figures.map(
        (o) =>
          `"${o.displayForm}" stands near "${o.subjectWord}" on written line ${o.writtenIndex + 1}.`,
      ),
      figures.map((o) => o.writtenIndex),
      figures.map((o) => o.signalId),
      figures.map((o) => o.subjectId ?? ""),
    );
  }
  const addressedSubjects = core.subjectOccurrences.filter((o) => o.addressed);
  const addressSignals = live.filter((o) => o.stance === "address");
  if (addressedSubjects.length > 0 || addressSignals.length > 0) {
    add(
      "addressed-nonhuman",
      [
        ...addressedSubjects.map(
          (o) =>
            `"${o.displayForm}" stands addressed on written line ${o.writtenIndex + 1}.`,
        ),
        ...addressSignals.map(
          (o) =>
            `Address wording "${o.displayForm}" stands on written line ${o.writtenIndex + 1}.`,
        ),
      ],
      [
        ...addressedSubjects.map((o) => o.writtenIndex),
        ...addressSignals.map((o) => o.writtenIndex),
      ],
      addressSignals.map((o) => o.signalId),
      addressedSubjects.map((o) => o.subject.id),
    );
  }
  const framing = framingFromCore(core);
  if (framing.framingNearLendingCount > 0) {
    const framingOccurrences = live.filter((o) => o.kind === "framing");
    add(
      "framed-lending",
      [
        `${framing.framingNearLendingCount} framing occurrence(s) stand within ${core.parsed.lineWindow} line(s) of a lending.`,
      ],
      framingOccurrences.map((o) => o.writtenIndex),
      framingOccurrences.map((o) => o.signalId),
    );
  }
  const mixed = instances.instances.filter((i) => i.shape === "mixed-kinds");
  // Instances list is capped; recompute mixed lines from occurrences.
  const kindsByLine = new Map<number, Set<PersonificationSignalKind>>();
  for (const occurrence of live) {
    if (occurrence.kind === "framing") continue;
    const set = kindsByLine.get(occurrence.writtenIndex) ?? new Set();
    set.add(occurrence.kind);
    kindsByLine.set(occurrence.writtenIndex, set);
  }
  const mixedIndices = [...kindsByLine.entries()]
    .filter(([, kinds]) => kinds.size > 1)
    .map(([index]) => index);
  if (mixedIndices.length > 0) {
    add(
      "mixed-kinds-one-line",
      mixedIndices.map(
        (index) =>
          `Written line ${index + 1} carries ${[...(kindsByLine.get(index) ?? [])].join(" and ")} wording.`,
      ),
      mixedIndices,
    );
  }
  void mixed;
  if (system.returningSubjects.length > 0) {
    add(
      "returning-subject",
      system.returningSubjects.map(
        (s) =>
          `"${s.subjectId}" pairs with an animacy verb on written line(s) ${s.writtenIndices.map((i) => i + 1).join(", ")}.`,
      ),
      system.returningSubjects.flatMap((s) => s.writtenIndices),
      [],
      system.returningSubjects.map((s) => s.subjectId),
    );
  }
  const refrainSubjects = system.returningSubjects.filter(
    (s) => s.writtenIndices.length >= 3,
  );
  if (refrainSubjects.length > 0) {
    add(
      "subject-refrain",
      refrainSubjects.map(
        (s) =>
          `"${s.subjectId}" returns as a paired subject on ${s.writtenIndices.length} written lines.`,
      ),
      refrainSubjects.flatMap((s) => s.writtenIndices),
      [],
      refrainSubjects.map((s) => s.subjectId),
    );
  }
  if (instanceIndices.includes(0)) {
    add(
      "opening-personification",
      ["The first written line is a candidate instance."],
      [0],
    );
  }
  if (lineCount >= 2 && instanceIndices.includes(lineCount - 1)) {
    add(
      "closing-personification",
      ["The last written line is a candidate instance."],
      [lineCount - 1],
    );
  }
  if (
    lineCount >= 6 &&
    instanceIndices.length > 0 &&
    instanceIndices[0] >= Math.floor((lineCount * 2) / 3)
  ) {
    add(
      "late-personification",
      [
        `The first candidate instance stands on written line ${instanceIndices[0] + 1} of ${lineCount}, in the closing third.`,
      ],
      [instanceIndices[0]],
    );
  }
  if (
    system.crowdedLine &&
    system.crowdedLine.occurrenceCount + system.crowdedLine.pairingCount >= 4
  ) {
    add(
      "crowded-line",
      [
        `Written line ${system.crowdedLine.writtenIndex + 1} carries ${system.crowdedLine.occurrenceCount} signal occurrence(s) and ${system.crowdedLine.pairingCount} pairing(s).`,
      ],
      [system.crowdedLine.writtenIndex],
    );
  }
  const quoted = live.filter((o) => o.kind !== "framing" && o.quoted);
  if (quoted.length > 0) {
    add(
      "quoted-personification",
      quoted.map(
        (o) =>
          `"${o.displayForm}" stands quoted on written line ${o.writtenIndex + 1}.`,
      ),
      quoted.map((o) => o.writtenIndex),
      quoted.map((o) => o.signalId),
    );
  }
  if (instances.negatedOnlyCount > 0) {
    const negatedIndices = instanceIndices.filter((index) => {
      const lineOccurrences = core.occurrences.filter(
        (o) => o.writtenIndex === index,
      );
      const linePairings = core.pairings.filter(
        (p) => p.writtenIndex === index,
      );
      return (
        lineOccurrences.every((o) => o.negated) &&
        linePairings.every((p) => p.negated)
      );
    });
    add(
      "negated-lending",
      negatedIndices.map(
        (index) =>
          `Written line ${index + 1} rests only on negated lending wording.`,
      ),
      negatedIndices,
    );
  }
  const voiceKinds = new Map<string, Set<PersonificationSignalKind>>();
  for (const occurrence of live) {
    if (!occurrence.voice || occurrence.kind === "framing") continue;
    const set = voiceKinds.get(occurrence.voice) ?? new Set();
    set.add(occurrence.kind);
    voiceKinds.set(occurrence.voice, set);
  }
  const voiceEntries = [...voiceKinds.entries()].filter(
    ([, kinds]) => kinds.size > 0,
  );
  if (voiceEntries.length >= 2) {
    let split = true;
    for (let i = 0; i < voiceEntries.length; i += 1) {
      for (let j = i + 1; j < voiceEntries.length; j += 1) {
        for (const kindId of voiceEntries[i][1]) {
          if (voiceEntries[j][1].has(kindId)) split = false;
        }
      }
    }
    if (split) {
      add(
        "voices-split-by-kind",
        voiceEntries.map(
          ([voice, kinds]) =>
            `Voice "${voice}" carries ${[...kinds].join(", ")} wording and no kind another voice carries.`,
        ),
        live
          .filter((o) => o.voice && o.kind !== "framing")
          .map((o) => o.writtenIndex),
      );
    }
  }
  if (declared.absentCount > 0) {
    add(
      "declared-instance-absent",
      declared.readings
        .filter((r) => r.status === "absent")
        .map((r) => r.evidence),
      [],
    );
  }
  if (declared.undeclaredInstanceCount > 0) {
    add(
      "candidate-nobody-declared",
      [
        `${declared.undeclaredInstanceCount} candidate instance(s) meet none of the declared wordings.`,
      ],
      declared.undeclaredWrittenIndices,
    );
  }
  if (core.occurrences.length === 0 && core.pairings.length === 0) {
    add(
      "no-catalogued-signal",
      [
        lineCount === 0
          ? "No written lines stand in the piece."
          : "No catalogued signal occurrence and no animacy pairing stands in the piece.",
      ],
      [],
    );
  }

  const order = new Map(PERSONIFICATION_SHAPE_IDS.map((id, i) => [id, i]));
  matches.sort(
    (a, b) => (order.get(a.shapeId) ?? 0) - (order.get(b.shapeId) ?? 0),
  );
  return {
    matchedShapeIds: matches.map((m) => m.shapeId),
    matches,
    notes: [
      "Shape matches are exact readings of the stated rules, offered as architectures to recognise or refuse; a piece can match several shapes, or none, without either saying how it should be built.",
    ],
  };
}

export function analyzePersonificationShapes(
  input: PersonificationDepthInput,
): PersonificationShapes {
  return shapesFromCore(coreFor(input));
}

/* ------------------------------------------------------------------ */
/* Aggregate                                                           */
/* ------------------------------------------------------------------ */

export interface PersonificationDepthAnalysis {
  version: string;
  inventory: PersonificationInventory;
  instances: PersonificationInstances;
  animacy: PersonificationAnimacy;
  framing: PersonificationFraming;
  declared: PersonificationDeclared;
  system: PersonificationSystem;
  shapes: PersonificationShapes;
  summary: string[];
  assumptions: string[];
  notes: string[];
}

export function analyzePersonificationDepth(
  input: PersonificationDepthInput,
): PersonificationDepthAnalysis {
  const core = coreFor(input);
  const inventory = inventoryFromCore(core);
  const instances = instancesFromCore(core);
  const animacy = animacyFromCore(core);
  const framing = framingFromCore(core);
  const declared = declaredFromCore(core);
  const system = systemFromCore(core);
  const shapes = shapesFromCore(core);

  const summary: string[] = [];
  if (inventory.writtenLineCount === 0) {
    summary.push(
      "No written lines stand in the piece, so no lending wording stands to be read.",
    );
  } else {
    summary.push(
      `${inventory.occurrenceCount} catalogued signal occurrence(s) across ${inventory.presentSignalCount} present signal(s) stand in ${inventory.writtenLineCount} written line(s), with ${animacy.pairingCount} inanimate-subject/animacy-verb pairing(s) inside a ${animacy.subjectWindowWords}-word window.`,
    );
    summary.push(
      `${instances.instanceCount} candidate instance(s) stand against ${instances.plainLineCount} plain line(s); kinds present: ${
        inventory.kindCounts
          .filter((row) => row.occurrenceCount > 0)
          .map((row) => `${row.kind} ${row.occurrenceCount}`)
          .join(", ") || "none"
      }.`,
    );
    if (animacy.subjects.length > 0 && animacy.pairingCount > 0) {
      const top = animacy.subjects[0];
      summary.push(
        `The most-paired subject is "${top.subjectId}" (${top.category}), paired on ${top.pairingCount} occasion(s) with ${top.verbIds.join(", ") || "no verb"}.`,
      );
    }
    if (shapes.matchedShapeIds.length > 0) {
      summary.push(
        `Named shapes matched: ${shapes.matchedShapeIds.join(", ")}.`,
      );
    }
  }

  const assumptions: string[] = [
    "Every instance is a candidate whose evidence names the observable wording — signal, subject noun, animacy verb, distance, and cues — because a lending lives in a reading, not in spelling.",
    "The signal, subject, and verb catalogs are authored starting vocabularies, not censuses; wording outside them stays invisible until the writer adds a signal.",
    `An inanimate subject and an animacy verb read as standing together inside ${core.parsed.subjectWindowWords} word(s) on one written line; framing reads as standing beside a lending inside ${core.parsed.lineWindow} neighbouring line(s).`,
    "Negated wording is counted and named, but a line whose lendings all stand negated is never read as lending in the negated direction.",
    "Voice and section follow the labels supplied; unlabelled lines are never assigned a guessed voice or section.",
    "Counts describe where the wording stands and what it lends; they say nothing about whether a lending is intended or lands.",
  ];

  const notes = uniqueInOrder([
    ...inventory.notes,
    ...instances.notes,
    ...animacy.notes,
    ...framing.notes,
    ...declared.notes,
    ...system.notes,
    ...shapes.notes,
  ]);

  return {
    version: PERSONIFICATION_DEPTH_VERSION,
    inventory,
    instances,
    animacy,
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

function escapeCell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

export interface PersonificationMarkdownOptions {
  title?: string;
}

export function renderPersonificationDepthMarkdown(
  analysis: PersonificationDepthAnalysis,
  options: PersonificationMarkdownOptions = {},
): string {
  const title = cleanLabel(options.title) ?? "Personification depth reading";
  const lines: string[] = [`# ${title}`, "", "## Summary", ""];
  for (const entry of analysis.summary) lines.push(`- ${entry}`);
  lines.push("", "## Signal inventory", "");
  if (analysis.inventory.signals.length === 0) {
    lines.push("No catalogued signal stands in the piece at the wordings this reading knows.");
  } else {
    lines.push(
      "| Signal | Kind | Stance | Occurrences | First line | Last line | Subjects near |",
      "| --- | --- | --- | ---: | ---: | ---: | --- |",
    );
    for (const signal of analysis.inventory.signals) {
      lines.push(
        `| ${escapeCell(signal.name)} | ${signal.kind} | ${signal.stance} | ${signal.occurrenceCount} | ${signal.firstWrittenIndex + 1} | ${signal.lastWrittenIndex + 1} | ${escapeCell(signal.subjectIds.join(", ") || "—")} |`,
      );
    }
    if (analysis.inventory.omittedSignalCount > 0) {
      lines.push(
        "",
        `${analysis.inventory.omittedSignalCount} further present signal(s) stand past the listing cap; the present count stays exact.`,
      );
    }
  }
  lines.push("", "## Candidate instances", "");
  if (analysis.instances.instances.length === 0) {
    lines.push("No candidate instance stands in the piece.");
  } else {
    lines.push(
      "| Line | Shape | Wording | Subjects | Verbs | Text |",
      "| ---: | --- | --- | --- | --- | --- |",
    );
    for (const instance of analysis.instances.instances) {
      lines.push(
        `| ${instance.writtenIndex + 1} | ${instance.shape} | ${escapeCell(instance.displayForms.join(", "))} | ${escapeCell(instance.subjectIds.join(", ") || "—")} | ${escapeCell(instance.verbIds.join(", ") || "—")} | ${escapeCell(instance.lineText)} |`,
      );
    }
    if (analysis.instances.omittedInstanceCount > 0) {
      lines.push(
        "",
        `${analysis.instances.omittedInstanceCount} further candidate instance(s) stand past the listing cap; the instance count stays exact.`,
      );
    }
  }
  lines.push("", "## Animacy pairings", "");
  if (analysis.animacy.pairings.length === 0) {
    lines.push(
      `No catalogued inanimate subject stands within ${analysis.animacy.subjectWindowWords} word(s) of a catalogued animacy verb.`,
    );
  } else {
    lines.push(
      "| Line | Subject | Category | Verb | Family | Distance | Order |",
      "| ---: | --- | --- | --- | --- | ---: | --- |",
    );
    for (const pairing of analysis.animacy.pairings) {
      lines.push(
        `| ${pairing.writtenIndex + 1} | ${escapeCell(pairing.subjectWord)} | ${pairing.subjectCategory} | ${escapeCell(pairing.verbWord)} | ${pairing.verbFamily} | ${pairing.distanceWords} | ${pairing.order} |`,
      );
    }
    if (analysis.animacy.omittedPairingCount > 0) {
      lines.push(
        "",
        `${analysis.animacy.omittedPairingCount} further pairing(s) stand past the listing cap; the pairing count stays exact.`,
      );
    }
  }
  lines.push("", "## Framing and voice", "");
  lines.push(
    `- Framing occurrences: ${analysis.framing.framingOccurrenceCount} (hedge ${analysis.framing.hedgeCount}, literalizing ${analysis.framing.literalizingCount}, address ${analysis.framing.addressCount}); ${analysis.framing.framingNearLendingCount} stand near a lending inside ${analysis.framing.lineWindow} line(s).`,
  );
  for (const voice of analysis.framing.voices) {
    lines.push(
      `- Voice "${escapeCell(voice.label)}": ${voice.occurrenceCount} signal occurrence(s), ${voice.pairingCount} pairing(s), subjects ${voice.subjectIds.join(", ") || "none"}.`,
    );
  }
  for (const section of analysis.framing.sections) {
    lines.push(
      `- Section "${escapeCell(section.label)}": ${section.occurrenceCount} signal occurrence(s), ${section.pairingCount} pairing(s).`,
    );
  }
  lines.push("", "## Declared instances", "");
  if (analysis.declared.readings.length === 0) {
    lines.push("No lending was declared for this reading.");
  } else {
    lines.push(
      "| Declared | Status | Lines | Plainer wording | Subject |",
      "| --- | --- | --- | --- | --- |",
    );
    for (const reading of analysis.declared.readings) {
      lines.push(
        `| ${escapeCell(reading.name)} | ${reading.status} | ${reading.writtenIndices.map((i) => i + 1).join(", ") || "—"} | ${reading.plainStatus} | ${reading.subjectStatus} |`,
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
