// Tone depth analyzer (wave 18, lane 2; the attitude a piece takes
// toward its subject and its listener — descriptive readings in the
// engine's §4.0 spirit).
//
// Neighbouring modules already read nearby ground, and this one is
// careful not to re-read it:
//   - engine/voiceDepth.ts reads who is speaking, diction, sentence
//     shape, stance (certainty/hedging), address, and line rhythm.
//   - wordlab/registerDepth.ts describes formality texture — formal,
//     conversational, slang, literary, technical surface signals.
//   - journal/moodArc.ts arranges mood and energy marks the writer
//     tagged on journal entries; it never reads entry text, and this
//     module never reads journal tags. Tone here is a property of
//     the writing on the page, not a report of the writer's state.
//   - story/dialogueDepth.ts and story/voiceFingerprint.ts read
//     attributed dialogue and per-character speech habits.
// This module asks the whole-piece attitude questions those leave
// open, over lines that may carry a voice label, a section, a stanza
// position, and the writer's own intended-tone label, whatever the
// form — lyric, narration, monologue, letter, journal, or a mix:
//   - tone palette: which authored tone families the lexicon knows
//     in the piece (tender, joyful, playful, hopeful, mournful,
//     bitter, defiant, reverent, solemn, wry), how assignments are
//     spread across them, which tone words return and which appear
//     once, and how often one word carries two families at once;
//   - tone distribution: which lines carry a known tone word and
//     which carry none, where the unmarked stretches fall, and how
//     the beginning, middle, end, sections, and voices divide the
//     families between them;
//   - tone shifts and blends: how the family set changes from one
//     marked line to the next (kept, added, left behind), where a
//     family returns after an absence, which lines blend families,
//     and where traditionally contrasting families meet on one line
//     or across neighbouring marked lines;
//   - tone surface cues: the typographic and interjection signals
//     that often carry attitude before any word is read —
//     exclamation, question, ellipsis, dash breaks, capitalised
//     words, stretched spellings, adjacent repetition, laughter and
//     interjection forms, endearments, and quoted tone words;
//   - attitude targets: whom the tone words stand near — the self,
//     an addressed you, a third person, a named candidate — read
//     from pronoun and capitalisation shape within a stated word
//     window on the same line;
//   - declared tone: where the writer's own intended-tone labels
//     (per line, per section, or for the whole piece) sit beside
//     the families the lexicon knows, described side by side and
//     never as agreement or disagreement with the writer.
//
// Descriptive, not a grade: there is deliberately no score, rank,
// severity, or error field anywhere in this module. A piece in one
// family throughout, a piece that turns from tender to bitter at
// the hook, a dry wry aside inside a reverent hymn, and a piece
// whose tone lives in words this lexicon does not know are each
// described as what they are; all of those shapes have long
// traditions behind them. Counts say where the known tone words
// stand; they do not say how the piece should feel, and no family
// is ranked against another — family tables follow the catalog
// order, and word tables follow first appearance or spelling.
//
// Honesty rules, same as the rest of the engine: a tone word is a
// word the authored starting lexicon lists, nothing more. The same
// word can be sincere, quoted, ironic, or spoken by a character
// the piece disagrees with — "great, obviously" may be wry or may
// be plain delight, and the wry family is named a candidate family
// for exactly that reason. A field built from words the lexicon
// does not know — a trade, a neighbourhood, a family's private
// endearments — stays invisible until the writer adds its words
// through the input options, and the notes say so. Unmarked means
// no listed word on the line, never that the line has no tone.
// Targets are proximity readings: the nearest pronoun is a
// candidate for whom the attitude addresses, and syntax, quotation,
// and sense can point elsewhere. Declared labels are the writer's
// own attribution, taken as given; the lexicon reading beside them
// is a second description, not a check on the first.
//
// Pure functions only: no storage, no DOM, no clock, no randomness.

import { ORIGINAL_PROVENANCE, type Provenance } from "./types";
import { normalizeVoiceWord, voiceWordBases } from "./voiceDepth";

export const TONE_DEPTH_VERSION = "tone-depth-1";

/** An absence of at least this many written lines makes a return. */
export const TONE_RETURN_MIN_ABSENCE = 2;
/** Default word window for attitude-target proximity on a line. */
export const DEFAULT_TARGET_WINDOW_WORDS = 6;
/** A line with at least this many tone families is a blended line. */
export const BLENDED_LINE_MIN_FAMILIES = 2;

/* ------------------------------------------------------------------ */
/* Feature catalog                                                     */
/* ------------------------------------------------------------------ */

export type ToneDepthFeatureId =
  | "tone-palette"
  | "tone-distribution"
  | "tone-shifts-and-blends"
  | "tone-surface-cues"
  | "attitude-targets"
  | "declared-tone";

export interface ToneDepthFeature {
  id: ToneDepthFeatureId;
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
  version: TONE_DEPTH_VERSION,
  note: "Original authored descriptions of standard tone shapes; no verse, examples, or wording copied from any poem or text.",
};

function feature(
  partial: Omit<ToneDepthFeature, "provenance">,
): ToneDepthFeature {
  return { ...partial, provenance: FEATURE_PROVENANCE };
}

export const TONE_DEPTH_FEATURES: readonly ToneDepthFeature[] = [
  feature({
    id: "tone-palette",
    name: "Tone palette",
    tradition: "Rhetorical and lyric description of attitude toward subject and audience",
    definition:
      "Which tone families the authored lexicon knows in the piece, how tone-word assignments spread across those families, and which tone words return or appear once.",
    detection:
      "Original authored word lists per family, matched on normalized spelling with ordinary inflections folded back; a word on two lists is counted in both, openly, and the spread is also described as entropy over assignment shares.",
    limits:
      "A listed word can be quoted, ironic, or spoken by a character the piece disagrees with, and a tone carried by unlisted words stays invisible until the writer adds them; the palette describes known words, not the felt whole.",
    example: "Tender and hopeful words carry the verse; bitter words arrive only at the bridge.",
  }),
  feature({
    id: "tone-distribution",
    name: "Tone distribution",
    tradition: "Structural description of where a quality falls across a piece",
    definition:
      "Which written lines carry a known tone word, which carry none, where the unmarked stretches fall, and how thirds, sections, and labelled voices divide the families.",
    detection:
      "Lines are counted in written order with blank lines set aside; a line is marked when at least one listed tone word stands on it, and group tables follow first appearance.",
    limits:
      "Unmarked means no listed word on the line, never that the line has no tone; a quiet line between two marked ones may be doing the deepest tonal work in the piece.",
    example: "Every hook line is marked, while the second verse runs four unmarked lines before the turn.",
  }),
  feature({
    id: "tone-shifts-and-blends",
    name: "Tone shifts and blends",
    tradition: "Dramatic and lyric practice of tonal turn, contrast, and mixed feeling",
    definition:
      "How the set of tone families changes between neighbouring marked lines, where a family returns after an absence, which lines blend families, and where contrasting families meet.",
    detection:
      "Consecutive marked lines are compared as family sets — kept, added, and left-behind families are named — and contrast pairs come from an authored catalog of traditionally opposed families.",
    limits:
      "A set change is a change in known words, not proof of a felt turn, and a steady set can still turn underneath through image, harmony, or delivery that this reading does not see.",
    example: "Tender and hopeful give way to mournful and bitter, then hopeful returns beside defiant.",
  }),
  feature({
    id: "tone-surface-cues",
    name: "Tone surface cues",
    tradition: "Typographic and performance description of emphasis, pause, and interjection",
    definition:
      "The marks and small words that often carry attitude on the page: exclamation, question, ellipsis, dash breaks, capitals, stretched spellings, repetition, laughter, interjections, endearments, and quoted tone words.",
    detection:
      "Punctuation clusters, capitalised and stretched spellings, adjacent repeated words, and authored interjection, laughter, and endearment lists are counted with their evidence text.",
    limits:
      "A cue carries no family assignment here: an exclamation can be joy, rage, warning, or a joke about exclaiming, and the writer's reading settles which.",
    example: "Two exclamations and a stretched “sooo” in the hook, ellipses through the verse.",
  }),
  feature({
    id: "attitude-targets",
    name: "Attitude targets",
    tradition: "Lyric apostrophe and rhetorical description of address",
    definition:
      "Whom the tone words stand near on their line: the self, an addressed you, a third person, or a named candidate, within a stated word window.",
    detection:
      "Pronoun lists and mid-line capitalisation give target candidates; each tone word is paired with the nearest candidate kinds on its line, ties kept openly.",
    limits:
      "Proximity is not syntax: the nearest pronoun may belong to another clause, “you” may be the self or people in general, and a capitalised word may be a place rather than a person.",
    example: "Bitter words stand beside “you” in the hook and beside “I” in the verse.",
  }),
  feature({
    id: "declared-tone",
    name: "Declared tone",
    tradition: "Workshop practice of naming an intended tone before revising toward or against it",
    definition:
      "Where the writer's own intended-tone labels — per line, per section, or for the whole piece — sit beside the families the lexicon knows on those lines.",
    detection:
      "Labels are taken exactly as the writer assigned them and resolved line over section over piece; each declared line is described by the known families standing on it.",
    limits:
      "The lexicon beside a label is a second description, not a check on the first: a line declared tender with no listed tender word may be tender in image or delivery alone.",
    example: "The hook is declared defiant, and defiant words stand on three of its four lines beside hopeful ones.",
  }),
];

export const TONE_DEPTH_FEATURE_IDS: readonly ToneDepthFeatureId[] =
  TONE_DEPTH_FEATURES.map((f) => f.id);

export function getToneDepthFeature(id: string): ToneDepthFeature | null {
  return TONE_DEPTH_FEATURES.find((f) => f.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Tone family catalog                                                 */
/* ------------------------------------------------------------------ */

export type ToneFamilyId =
  | "tender"
  | "joyful"
  | "playful"
  | "hopeful"
  | "mournful"
  | "bitter"
  | "defiant"
  | "reverent"
  | "solemn"
  | "wry";

export interface ToneFamily {
  id: ToneFamilyId;
  name: string;
  description: string;
  /** Base forms; ordinary inflections are folded back to these. */
  words: readonly string[];
  provenance: Provenance;
}

export const TONE_LEXICON_PROVENANCE: Provenance = {
  ...ORIGINAL_PROVENANCE,
  version: TONE_DEPTH_VERSION,
  note: "Original authored starting vocabulary of tone, cue, and target words; a writer-extensible list, not a dictionary and not a sentiment table.",
};

function toneFamily(
  id: ToneFamilyId,
  name: string,
  description: string,
  words: readonly string[],
): ToneFamily {
  return { id, name, description, words, provenance: TONE_LEXICON_PROVENANCE };
}

export const TONE_FAMILIES: readonly ToneFamily[] = [
  toneFamily(
    "tender",
    "Tender",
    "Words of closeness and care: dear, gentle, whisper, forgive.",
    [
      "tender", "gentle", "soft", "dear", "darling", "sweetheart",
      "honey", "love", "beloved", "kiss", "hold", "embrace", "hug",
      "cradle", "whisper", "careful", "kind", "warm", "close", "near",
      "stay", "please", "forgive", "mercy", "grace", "little", "small",
      "quiet", "lullaby", "mother", "mama", "baby", "heart", "hand",
      "breathe", "safe", "shelter", "home", "sweet", "fond", "cherish",
      "adore", "devoted", "affection", "comfort", "soothe", "nurture",
    ],
  ),
  toneFamily(
    "joyful",
    "Joyful",
    "Words of delight and celebration: joy, laugh, dance, golden.",
    [
      "joy", "happy", "glad", "delight", "laugh", "laughter", "smile",
      "grin", "dance", "sing", "song", "sunshine", "bright", "golden",
      "celebrate", "celebration", "wonderful", "lovely", "sweet",
      "merry", "cheer", "elated", "bliss", "radiant", "sparkle",
      "shine", "warm", "summer", "festival", "party", "glee",
      "jubilant", "ecstatic", "thrilled", "grateful", "thankful",
      "blessed", "lucky", "glorious", "triumph", "victory",
    ],
  ),
  toneFamily(
    "playful",
    "Playful",
    "Words of teasing and game: silly, joke, wink, mischief.",
    [
      "play", "tease", "joke", "giggle", "laugh", "silly", "foolish",
      "mischief", "trick", "wink", "grin", "bounce", "skip", "hop",
      "twirl", "spin", "bubble", "candy", "sugar", "fun", "funny",
      "clown", "game", "chase", "tickle", "poke", "splash", "wiggle",
      "jolly", "merry", "prank", "riddle", "cartwheel", "somersault",
      "peekaboo", "dizzy", "goofy", "wacky", "zany",
      "whimsy", "frolic", "romp",
    ],
  ),
  toneFamily(
    "hopeful",
    "Hopeful",
    "Words of opening and repair: hope, dawn, heal, tomorrow.",
    [
      "hope", "dawn", "morning", "light", "bright", "tomorrow",
      "someday", "rise", "grow", "seed", "bloom", "spring", "new",
      "begin", "chance", "believe", "faith", "trust", "heal", "mend",
      "repair", "home", "return", "forward", "onward", "possible",
      "promise", "wish", "dream", "star", "sunrise", "open", "alive",
      "free", "freedom", "better", "future", "ahead",
      "wings", "soar", "climb", "reach", "become",
    ],
  ),
  toneFamily(
    "mournful",
    "Mournful",
    "Words of grief and loss: sorrow, weep, lonely, farewell.",
    [
      "grief", "sorrow", "tear", "weep", "cry", "mourn", "lost",
      "loss", "gone", "dead", "death", "lonely", "alone", "ache",
      "pain", "hurt", "broken", "farewell", "goodbye", "miss",
      "regret", "sorry", "empty", "hollow", "blue", "grave", "funeral",
      "widow", "orphan", "abandoned", "forsaken", "desolate", "bleak",
      "wail", "lament", "elegy", "dirge", "dust", "winter",
      "shadow", "dark",
    ],
  ),
  toneFamily(
    "bitter",
    "Bitter",
    "Words of resentment and accusation: bitter, betray, curse, scorn.",
    [
      "bitter", "hate", "anger", "angry", "rage", "curse", "damn",
      "blame", "betray", "lie", "liar", "cheat", "stolen", "rob",
      "cruel", "cold", "spite", "resent", "envy", "jealous", "poison",
      "venom", "thorn", "scar", "wound", "enemy", "revenge", "payback",
      "unfair", "wronged", "disgust", "contempt", "scorn", "mock",
      "sneer", "spit", "rot", "rotten", "filthy", "wretched", "vile",
      "heartless", "merciless",
    ],
  ),
  toneFamily(
    "defiant",
    "Defiant",
    "Words of refusal and standing ground: defy, refuse, unbroken, rise.",
    [
      "defy", "refuse", "stand", "rise", "fight", "rebel", "free",
      "freedom", "unbroken", "unafraid", "fearless", "bold", "brave",
      "dare", "challenge", "resist", "survive", "alive", "strong",
      "march", "shout", "roar", "fist", "chain", "break", "burn",
      "wild", "untamed", "claim", "victory", "win", "never", "won't",
      "against", "overcome", "conquer", "warrior", "battle", "armor",
      "shield", "sword", "storm",
    ],
  ),
  toneFamily(
    "reverent",
    "Reverent",
    "Words of awe and devotion: holy, sacred, prayer, amen.",
    [
      "holy", "sacred", "blessed", "prayer", "pray", "amen", "grace",
      "glory", "hallelujah", "worship", "altar", "psalm", "hymn",
      "divine", "saint", "angel", "heaven", "kneel", "bow", "praise",
      "mercy", "lord", "god", "spirit", "soul", "temple", "chapel",
      "cathedral", "pilgrim", "blessing", "anointed", "eternal",
      "almighty", "creator", "savior", "prophet", "scripture",
      "communion", "baptism", "resurrection",
    ],
  ),
  toneFamily(
    "solemn",
    "Solemn",
    "Words of gravity and stillness: grave, silence, hush, ancient.",
    [
      "grave", "solemn", "silence", "silent", "still", "hush",
      "funeral", "stone", "ash", "dust", "winter", "midnight",
      "shadow", "dark", "slow", "heavy", "quiet", "empty", "hollow",
      "final", "last", "eternal", "ancient", "bare", "cold",
      "dignity", "dignified", "ceremony", "ritual", "vigil", "watch",
      "bell", "toll", "procession", "monument", "tomb", "crypt",
      "cathedral", "hallowed",
    ],
  ),
  toneFamily(
    "wry",
    "Wry (candidate)",
    "Words that often carry dry understatement or irony: obviously, whatever, surely. A candidate family — context can make every one of these sincere.",
    [
      "wry", "dryly", "ironic", "irony", "sarcastic", "sarcasm",
      "deadpan", "smirk", "shrug", "whatever", "meh", "huh", "wow",
      "gee", "indeed", "surely", "obviously", "apparently", "naturally",
      "clearly", "fine", "great", "lovely", "perfect", "wonderful",
      "brilliant", "thanks", "sure", "right", "supposedly",
      "allegedly", "supposed", "fancy", "charming", "delightful",
      "marvelous", "splendid", "grand", "typical", "classic",
    ],
  ),
];

export const TONE_FAMILY_IDS: readonly ToneFamilyId[] = TONE_FAMILIES.map(
  (f) => f.id,
);

export function getToneFamily(id: string): ToneFamily | null {
  return TONE_FAMILIES.find((f) => f.id === id) ?? null;
}

export function isToneFamilyId(id: string): id is ToneFamilyId {
  return TONE_FAMILY_IDS.includes(id as ToneFamilyId);
}

/* ------------------------------------------------------------------ */
/* Contrast pair catalog                                               */
/* ------------------------------------------------------------------ */

export interface ToneContrastPair {
  /** The two families, in catalog order. */
  families: readonly [ToneFamilyId, ToneFamilyId];
  /** How the pairing is traditionally read, in plain language. */
  note: string;
  provenance: Provenance;
}

function contrastPair(
  a: ToneFamilyId,
  b: ToneFamilyId,
  note: string,
): ToneContrastPair {
  const ordered = TONE_FAMILY_IDS.filter((id) => id === a || id === b);
  return {
    families: [ordered[0], ordered[1]],
    note,
    provenance: TONE_LEXICON_PROVENANCE,
  };
}

export const TONE_CONTRAST_PAIRS: readonly ToneContrastPair[] = [
  contrastPair("tender", "bitter", "Closeness beside resentment — the love-song turn and the breakup blend."),
  contrastPair("tender", "defiant", "Care beside refusal — softness that will not yield."),
  contrastPair("joyful", "mournful", "Delight beside grief — celebration with loss inside it, or grief remembered gladly."),
  contrastPair("joyful", "bitter", "Delight beside accusation — the bright surface over a grievance."),
  contrastPair("playful", "solemn", "Game beside gravity — comic relief, or gravity refusing to lift."),
  contrastPair("hopeful", "mournful", "Opening beside loss — hope spoken from inside grief rather than after it."),
  contrastPair("hopeful", "bitter", "Repair beside resentment — a future imagined while the wound is named."),
  contrastPair("reverent", "wry", "Devotion beside dry understatement — awe with an eyebrow raised."),
  contrastPair("reverent", "bitter", "Devotion beside accusation — prayer as complaint."),
  contrastPair("solemn", "wry", "Gravity beside irony — the deadpan funeral joke and its long tradition."),
];

/* ------------------------------------------------------------------ */
/* Surface cue catalog                                                 */
/* ------------------------------------------------------------------ */

export type ToneCueId =
  | "exclamation"
  | "question"
  | "ellipsis"
  | "dash-break"
  | "capitalised-word"
  | "stretched-spelling"
  | "adjacent-repetition"
  | "laughter"
  | "interjection"
  | "endearment"
  | "quoted-tone-word";

export interface ToneCueCategory {
  id: ToneCueId;
  name: string;
  description: string;
  /** Listed word forms for word-based cues; empty for mark-based cues. */
  words: readonly string[];
  provenance: Provenance;
}

function cueCategory(
  id: ToneCueId,
  name: string,
  description: string,
  words: readonly string[] = [],
): ToneCueCategory {
  return { id, name, description, words, provenance: TONE_LEXICON_PROVENANCE };
}

export const TONE_CUE_CATEGORIES: readonly ToneCueCategory[] = [
  cueCategory("exclamation", "Exclamation", "An exclamation cluster (! or !!) as written."),
  cueCategory("question", "Question", "A question cluster (? or ??) as written."),
  cueCategory("ellipsis", "Ellipsis", "Three or more dots or a single ellipsis character, a trailing or held pause."),
  cueCategory("dash-break", "Dash break", "An em dash or double hyphen breaking the line mid-thought."),
  cueCategory("capitalised-word", "Capitalised word", "A word of at least two letters written in capitals throughout."),
  cueCategory("stretched-spelling", "Stretched spelling", "A word with one letter repeated at least three times in a row, as in “sooo”."),
  cueCategory("adjacent-repetition", "Adjacent repetition", "The same word written twice in a row, counted at the second writing."),
  cueCategory("laughter", "Laughter form", "Written laughter forms, counted as written.", [
    "ha", "haha", "hahaha", "heh", "hehe", "lol", "lmao", "rofl",
  ]),
  cueCategory("interjection", "Interjection", "Small exclamatory words that carry attitude before a clause arrives.", [
    "oh", "o", "ah", "wow", "hey", "whoa", "woo", "yay", "alas",
    "ouch", "sigh", "gasp", "hush", "shh", "mmm", "hmm", "huh",
    "meh", "ugh", "yikes", "bravo", "hallelujah", "amen", "ooh",
    "aah", "whoo", "yeah", "yep", "nope", "nah",
  ]),
  cueCategory("endearment", "Endearment", "Address words of affection, counted where they stand.", [
    "dear", "darling", "honey", "sweetheart", "beloved", "baby",
    "mama", "papa", "sweetie", "angel", "sunshine", "lovely",
  ]),
  cueCategory("quoted-tone-word", "Quoted tone word", "A listed tone word standing inside double quotation marks on its line — quoted, cited, or held at arm's length."),
];

export const TONE_CUE_IDS: readonly ToneCueId[] = TONE_CUE_CATEGORIES.map(
  (c) => c.id,
);

export function getToneCueCategory(id: string): ToneCueCategory | null {
  return TONE_CUE_CATEGORIES.find((c) => c.id === id) ?? null;
}

export function isToneCueId(id: string): id is ToneCueId {
  return TONE_CUE_IDS.includes(id as ToneCueId);
}

/* ------------------------------------------------------------------ */
/* Attitude target vocabularies                                        */
/* ------------------------------------------------------------------ */

export type ToneTargetKind =
  | "self"
  | "addressee"
  | "third-person"
  | "named-candidate";

export const TONE_TARGET_KINDS: readonly ToneTargetKind[] = [
  "self",
  "addressee",
  "third-person",
  "named-candidate",
];

export const SELF_TARGET_WORDS: readonly string[] = [
  "i", "me", "my", "mine", "myself", "i'm", "i've", "i'll", "i'd",
  "we", "us", "our", "ours", "ourselves", "we're", "we've", "we'll",
  "we'd", "let's",
];

export const ADDRESSEE_TARGET_WORDS: readonly string[] = [
  "you", "your", "yours", "yourself", "yourselves", "you're",
  "you've", "you'll", "you'd", "y'all", "ya", "thou", "thee", "thy",
  "thine", "ye",
];

export const THIRD_PERSON_TARGET_WORDS: readonly string[] = [
  "he", "she", "they", "him", "her", "them", "his", "hers", "their",
  "theirs", "himself", "herself", "themselves", "he's", "she's",
  "they're", "they've", "they'll", "they'd",
];

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

export interface ToneDepthLineInput {
  text: string;
  /** Speaker/voice label as the writer assigned it. */
  voice?: string;
  /** Section label as written, e.g. "Verse 1", "Hook". */
  section?: string;
  /** Stanza the line belongs to, when the caller tracks it. */
  stanzaIndex?: number;
  /**
   * The writer's intended-tone label for this line: a tone family
   * id such as "tender". Wins over the section and piece labels.
   */
  intendedTone?: string;
}

export interface ToneDepthInput {
  lines: readonly (string | ToneDepthLineInput)[];
  /** Writer-added tone words by family for this reading only. */
  additionalToneWords?: Partial<Record<ToneFamilyId, readonly string[]>>;
  /** Writer-added cue words by word-based cue category. */
  additionalCueWords?: Partial<Record<ToneCueId, readonly string[]>>;
  /**
   * Words to leave out of every word lexicon for this reading —
   * for a word the writer uses in a sense the lexicon does not
   * mean. Excluded words still count as written words, and
   * punctuation cues still count as written.
   */
  excludedWords?: readonly string[];
  /** The writer's intended-tone label for the whole piece. */
  declaredTone?: string;
  /** Intended-tone labels by section label, as written. */
  declaredTonesBySection?: Readonly<Record<string, string>>;
  /** Word window for target proximity. Default 6. */
  targetWindowWords?: number;
  /** Absence in written lines that makes a family return. Default 2. */
  returnMinAbsence?: number;
}

/** Lines as an input object, a bare line list, or one text block. */
export type ToneDepthTextInput =
  | string
  | readonly string[]
  | ToneDepthInput;

/** Lowercase a word, straighten its apostrophe, strip a possessive. */
export function normalizeToneWord(word: string): string {
  return normalizeVoiceWord(word);
}

const EXTRA_TONE_BASES: Readonly<Record<string, string>> = {
  wept: "weep",
  lied: "lie",
  died: "die",
  tied: "tie",
  tore: "tear",
  torn: "tear",
  stole: "steal",
  stolen: "steal",
  forgave: "forgive",
  forgiven: "forgive",
  sang: "sing",
  sung: "sing",
  broke: "break",
  broken: "break",
  rose: "rise",
  risen: "rise",
  fell: "fall",
  children: "child",
  men: "man",
  women: "woman",
};

/**
 * Candidate base forms for a word, most literal first: the word
 * itself, an irregular base where one is listed, the ordinary
 * English inflections folded back, and a -ful ending folded to its
 * stem (hopeful to hope, joyful to joy). Lexicon lookup tries each.
 */
export function toneWordBases(word: string): string[] {
  const bases = voiceWordBases(word);
  const normalized = normalizeToneWord(word);
  const add = (candidate: string | undefined) => {
    if (candidate && candidate.length >= 2 && !bases.includes(candidate)) {
      bases.push(candidate);
    }
  };
  add(EXTRA_TONE_BASES[normalized]);
  if (normalized.endsWith("ful") && normalized.length > 5) {
    add(normalized.slice(0, -3));
  }
  if (normalized.endsWith("fully") && normalized.length > 7) {
    add(normalized.slice(0, -5));
  }
  return bases;
}

/* ------------------------------------------------------------------ */
/* Parsing and classification                                          */
/* ------------------------------------------------------------------ */

interface Token {
  text: string;
  normalized: string;
  bases: readonly string[];
  lineIndex: number;
  tokenIndex: number;
  start: number;
  end: number;
  isNumber: boolean;
  inQuotes: boolean;
  families: readonly ToneFamilyId[];
  /** The listed form that matched, when any family matched. */
  toneBase: string | null;
  cueKinds: readonly ToneCueId[];
  targetKind: ToneTargetKind | null;
  capitalised: boolean;
  stretched: boolean;
}

interface CueMark {
  cue: ToneCueId;
  lineIndex: number;
  /** Evidence text as written. */
  text: string;
  start: number;
  end: number;
  /** Token the mark belongs to, for word-based cues. */
  tokenIndex: number | null;
}

interface ParsedLine {
  index: number;
  text: string;
  section: string | null;
  voice: string | null;
  stanzaIndex: number | null;
  /** Resolved declared family for this line, when labelled. */
  declaredTone: ToneFamilyId | null;
  /** Where the declared label came from. */
  declaredFrom: "line" | "section" | "piece" | null;
  tokens: readonly Token[];
  wordTokens: readonly Token[];
  toneTokens: readonly Token[];
  families: readonly ToneFamilyId[];
  cueMarks: readonly CueMark[];
  written: boolean;
  writtenOrdinal: number;
}

interface Lexicon {
  familiesByBase: ReadonlyMap<string, readonly ToneFamilyId[]>;
  cueWordsByBase: ReadonlyMap<string, readonly ToneCueId[]>;
  excluded: ReadonlySet<string>;
  targetWindowWords: number;
  returnMinAbsence: number;
  notes: readonly string[];
}

interface ParsedInput {
  lines: readonly ParsedLine[];
  writtenLines: readonly ParsedLine[];
  lexicon: Lexicon;
  declaredNotes: readonly string[];
}

function buildLexicon(input: ToneDepthInput): Lexicon {
  const notes: string[] = [];
  const excluded = new Set<string>();
  for (const word of input.excludedWords ?? []) {
    const normalized = normalizeToneWord(word);
    if (normalized) excluded.add(normalized);
  }
  if (excluded.size > 0) {
    notes.push(
      `${excluded.size} excluded ${excluded.size === 1 ? "word was" : "words were"} left out of every word lexicon for this reading: ${[...excluded].sort().join(", ")}.`,
    );
  }

  const familyMap = new Map<string, ToneFamilyId[]>();
  const addToneWord = (word: string, family: ToneFamilyId) => {
    const base = normalizeToneWord(word);
    if (!base || base.includes(" ") || excluded.has(base)) return;
    const existing = familyMap.get(base) ?? [];
    if (!existing.includes(family)) {
      existing.push(family);
      familyMap.set(base, existing);
    }
  };
  for (const family of TONE_FAMILIES) {
    for (const word of family.words) addToneWord(word, family.id);
  }
  for (const [familyId, words] of Object.entries(
    input.additionalToneWords ?? {},
  )) {
    if (!isToneFamilyId(familyId)) {
      notes.push(
        `Additional tone words for the unknown family "${familyId}" were left out; the families are: ${TONE_FAMILY_IDS.join(", ")}.`,
      );
      continue;
    }
    for (const word of words ?? []) {
      if (normalizeToneWord(word).includes(" ")) {
        notes.push(
          `The additional tone word "${word}" contains a space and was left out; lexicon entries are single words.`,
        );
        continue;
      }
      addToneWord(word, familyId);
    }
  }
  for (const [base, ids] of familyMap) {
    familyMap.set(base, TONE_FAMILY_IDS.filter((id) => ids.includes(id)));
  }

  const cueMap = new Map<string, ToneCueId[]>();
  const addCueWord = (word: string, cue: ToneCueId) => {
    const base = normalizeToneWord(word);
    if (!base || base.includes(" ") || excluded.has(base)) return;
    const existing = cueMap.get(base) ?? [];
    if (!existing.includes(cue)) {
      existing.push(cue);
      cueMap.set(base, existing);
    }
  };
  for (const category of TONE_CUE_CATEGORIES) {
    for (const word of category.words) addCueWord(word, category.id);
  }
  for (const [cueId, words] of Object.entries(input.additionalCueWords ?? {})) {
    if (!isToneCueId(cueId)) {
      notes.push(
        `Additional cue words for the unknown cue "${cueId}" were left out; the cues are: ${TONE_CUE_IDS.join(", ")}.`,
      );
      continue;
    }
    if (getToneCueCategory(cueId)?.words.length === 0) {
      notes.push(
        `The "${cueId}" cue is read from marks as written, so additional cue words for it were left out.`,
      );
      continue;
    }
    for (const word of words ?? []) {
      if (normalizeToneWord(word).includes(" ")) {
        notes.push(
          `The additional cue word "${word}" contains a space and was left out; lexicon entries are single words.`,
        );
        continue;
      }
      addCueWord(word, cueId);
    }
  }
  for (const [base, ids] of cueMap) {
    cueMap.set(base, TONE_CUE_IDS.filter((id) => ids.includes(id)));
  }

  let targetWindowWords = DEFAULT_TARGET_WINDOW_WORDS;
  if (input.targetWindowWords !== undefined) {
    if (
      Number.isFinite(input.targetWindowWords) &&
      input.targetWindowWords >= 1 &&
      input.targetWindowWords <= 50
    ) {
      targetWindowWords = Math.floor(input.targetWindowWords);
    } else {
      notes.push(
        `The target window ${input.targetWindowWords} is not a word count between 1 and 50, so the default of ${DEFAULT_TARGET_WINDOW_WORDS} was used.`,
      );
    }
  }
  let returnMinAbsence = TONE_RETURN_MIN_ABSENCE;
  if (input.returnMinAbsence !== undefined) {
    if (
      Number.isFinite(input.returnMinAbsence) &&
      input.returnMinAbsence >= 1 &&
      input.returnMinAbsence <= 100
    ) {
      returnMinAbsence = Math.floor(input.returnMinAbsence);
    } else {
      notes.push(
        `The return absence ${input.returnMinAbsence} is not a line count between 1 and 100, so the default of ${TONE_RETURN_MIN_ABSENCE} was used.`,
      );
    }
  }

  return {
    familiesByBase: familyMap,
    cueWordsByBase: cueMap,
    excluded,
    targetWindowWords,
    returnMinAbsence,
    notes,
  };
}

const TOKEN_PATTERN =
  /[A-Za-zÀ-ÖØ-öø-ÿ]+(?:['’][A-Za-zÀ-ÖØ-öø-ÿ]+)?|\d+(?:[.,]\d+)?/g;

const SELF_SET: ReadonlySet<string> = new Set(SELF_TARGET_WORDS);
const ADDRESSEE_SET: ReadonlySet<string> = new Set(ADDRESSEE_TARGET_WORDS);
const THIRD_PERSON_SET: ReadonlySet<string> = new Set(
  THIRD_PERSON_TARGET_WORDS,
);

function targetKindOf(
  normalized: string,
  raw: string,
  isFirstWord: boolean,
): ToneTargetKind | null {
  if (SELF_SET.has(normalized)) return "self";
  if (ADDRESSEE_SET.has(normalized)) return "addressee";
  if (THIRD_PERSON_SET.has(normalized)) return "third-person";
  // A capitalised word away from the line opening is a named
  // candidate: a person, a place, or a personified thing.
  if (
    !isFirstWord &&
    /^[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ]+$/.test(raw)
  ) {
    return "named-candidate";
  }
  return null;
}

/** Spans between paired double quotes (straight or curly) on a line. */
function quotedSpans(text: string): readonly (readonly [number, number])[] {
  const spans: [number, number][] = [];
  let openAt: number | null = null;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "“") {
      if (openAt === null) openAt = i;
    } else if (ch === "”") {
      if (openAt !== null) {
        spans.push([openAt, i]);
        openAt = null;
      }
    } else if (ch === '"') {
      if (openAt === null) openAt = i;
      else {
        spans.push([openAt, i]);
        openAt = null;
      }
    }
  }
  if (openAt !== null) spans.push([openAt, text.length]);
  return spans;
}

function isCapitalisedWord(raw: string): boolean {
  return /^[A-ZÀ-ÖØ-Þ]{2,}$/.test(raw);
}

function isStretchedWord(normalized: string): boolean {
  return /([a-zà-öø-ÿ])\1\1/.test(normalized);
}

function classifyToken(
  token: Omit<
    Token,
    "families" | "toneBase" | "cueKinds" | "targetKind" | "capitalised" | "stretched"
  >,
  lexicon: Lexicon,
  isFirstWord: boolean,
): Token {
  const capitalised = !token.isNumber && isCapitalisedWord(token.text);
  const stretched = !token.isNumber && isStretchedWord(token.normalized);
  if (token.isNumber) {
    return {
      ...token,
      families: [],
      toneBase: null,
      cueKinds: [],
      targetKind: null,
      capitalised: false,
      stretched: false,
    };
  }
  const excluded =
    lexicon.excluded.has(token.normalized) ||
    token.bases.some((base) => lexicon.excluded.has(base));
  const familySet = new Set<ToneFamilyId>();
  let toneBase: string | null = null;
  const cueSet = new Set<ToneCueId>();
  if (!excluded) {
    // One listed form is the evidence word: the exact written form
    // when listed, otherwise the longest folded base that matches
    // ("hopes" is hope, not hop). Families come from that form
    // alone, so an inflection never borrows a second word's tone.
    for (const base of token.bases) {
      const families = lexicon.familiesByBase.get(base);
      if (!families || families.length === 0) continue;
      if (
        toneBase === null ||
        base === token.normalized ||
        (toneBase !== token.normalized && base.length > toneBase.length)
      ) {
        toneBase = base;
      }
    }
    if (toneBase !== null) {
      for (const id of lexicon.familiesByBase.get(toneBase) ?? []) {
        familySet.add(id);
      }
    }
    for (const base of token.bases) {
      for (const cue of lexicon.cueWordsByBase.get(base) ?? []) {
        cueSet.add(cue);
      }
    }
  }
  return {
    ...token,
    families: TONE_FAMILY_IDS.filter((id) => familySet.has(id)),
    toneBase,
    cueKinds: TONE_CUE_IDS.filter((id) => cueSet.has(id)),
    targetKind: targetKindOf(token.normalized, token.text, isFirstWord),
    capitalised,
    stretched,
  };
}

const MARK_PATTERN = /!+|\?+|\.{3,}|…|—|--/g;

function cueMarksForLine(
  text: string,
  lineIndex: number,
  tokens: readonly Token[],
): CueMark[] {
  const marks: CueMark[] = [];
  for (const match of text.matchAll(MARK_PATTERN)) {
    const raw = match[0];
    const start = match.index ?? 0;
    const cue: ToneCueId = raw.startsWith("!")
      ? "exclamation"
      : raw.startsWith("?")
        ? "question"
        : raw.startsWith(".") || raw === "…"
          ? "ellipsis"
          : "dash-break";
    marks.push({
      cue,
      lineIndex,
      text: raw,
      start,
      end: start + raw.length,
      tokenIndex: null,
    });
  }
  let previousWord: Token | null = null;
  for (const token of tokens) {
    if (token.isNumber) continue;
    if (token.capitalised) {
      marks.push({
        cue: "capitalised-word",
        lineIndex,
        text: token.text,
        start: token.start,
        end: token.end,
        tokenIndex: token.tokenIndex,
      });
    }
    if (token.stretched) {
      marks.push({
        cue: "stretched-spelling",
        lineIndex,
        text: token.text,
        start: token.start,
        end: token.end,
        tokenIndex: token.tokenIndex,
      });
    }
    if (previousWord && previousWord.normalized === token.normalized) {
      marks.push({
        cue: "adjacent-repetition",
        lineIndex,
        text: token.text,
        start: token.start,
        end: token.end,
        tokenIndex: token.tokenIndex,
      });
    }
    for (const cue of token.cueKinds) {
      marks.push({
        cue,
        lineIndex,
        text: token.text,
        start: token.start,
        end: token.end,
        tokenIndex: token.tokenIndex,
      });
    }
    if (token.inQuotes && token.families.length > 0) {
      marks.push({
        cue: "quoted-tone-word",
        lineIndex,
        text: token.text,
        start: token.start,
        end: token.end,
        tokenIndex: token.tokenIndex,
      });
    }
    previousWord = token;
  }
  return marks.sort(
    (a, b) =>
      a.start - b.start ||
      TONE_CUE_IDS.indexOf(a.cue) - TONE_CUE_IDS.indexOf(b.cue),
  );
}

function normalizeInput(input: ToneDepthTextInput): ToneDepthInput {
  if (typeof input === "string") return { lines: input.split("\n") };
  if ("lines" in input) return input;
  return { lines: input };
}

function resolveDeclaredTone(
  label: string | undefined,
  source: string,
  notes: string[],
  seenUnknown: Set<string>,
): ToneFamilyId | null {
  if (label === undefined) return null;
  const trimmed = label.trim().toLowerCase();
  if (!trimmed) return null;
  if (isToneFamilyId(trimmed)) return trimmed;
  if (!seenUnknown.has(trimmed)) {
    seenUnknown.add(trimmed);
    notes.push(
      `The declared tone label "${label}" (${source}) is not one of the tone families (${TONE_FAMILY_IDS.join(", ")}), so those lines are read as undeclared.`,
    );
  }
  return null;
}

function parseInput(rawInput: ToneDepthTextInput): ParsedInput {
  const input = normalizeInput(rawInput);
  const lexicon = buildLexicon(input);
  const declaredNotes: string[] = [];
  const seenUnknown = new Set<string>();
  const pieceTone = resolveDeclaredTone(
    input.declaredTone,
    "whole piece",
    declaredNotes,
    seenUnknown,
  );
  const sectionTones = new Map<string, ToneFamilyId>();
  for (const [section, label] of Object.entries(
    input.declaredTonesBySection ?? {},
  )) {
    const resolved = resolveDeclaredTone(
      label,
      `section "${section}"`,
      declaredNotes,
      seenUnknown,
    );
    if (resolved) sectionTones.set(section.trim(), resolved);
  }

  let writtenOrdinal = 0;
  const lines: ParsedLine[] = (input.lines ?? []).map((line, index) => {
    const text = typeof line === "string" ? line : (line?.text ?? "");
    const section =
      typeof line === "string" ? null : (line?.section?.trim() || null);
    const spans = quotedSpans(text);
    const tokens: Token[] = [];
    let wordSeen = 0;
    for (const match of text.matchAll(TOKEN_PATTERN)) {
      const raw = match[0];
      const start = match.index ?? 0;
      const isNumber = /^\d/.test(raw);
      tokens.push(
        classifyToken(
          {
            text: raw,
            normalized: isNumber ? raw : normalizeToneWord(raw),
            bases: isNumber ? [raw] : toneWordBases(raw),
            lineIndex: index,
            tokenIndex: tokens.length,
            start,
            end: start + raw.length,
            isNumber,
            inQuotes: spans.some(([a, b]) => start > a && start < b),
          },
          lexicon,
          !isNumber && wordSeen === 0,
        ),
      );
      if (!isNumber) wordSeen++;
    }
    const wordTokens = tokens.filter((t) => !t.isNumber);
    const toneTokens = wordTokens.filter((t) => t.families.length > 0);
    const written = tokens.length > 0;

    let declaredTone: ToneFamilyId | null = null;
    let declaredFrom: ParsedLine["declaredFrom"] = null;
    if (typeof line !== "string" && line?.intendedTone !== undefined) {
      declaredTone = resolveDeclaredTone(
        line.intendedTone,
        `line ${index + 1}`,
        declaredNotes,
        seenUnknown,
      );
      if (declaredTone) declaredFrom = "line";
    }
    if (!declaredTone && section && sectionTones.has(section)) {
      declaredTone = sectionTones.get(section) ?? null;
      declaredFrom = "section";
    }
    if (!declaredTone && pieceTone) {
      declaredTone = pieceTone;
      declaredFrom = "piece";
    }

    return {
      index,
      text,
      section,
      voice: typeof line === "string" ? null : (line?.voice?.trim() || null),
      stanzaIndex:
        typeof line === "string" ? null : (line?.stanzaIndex ?? null),
      declaredTone,
      declaredFrom,
      tokens,
      wordTokens,
      toneTokens,
      families: TONE_FAMILY_IDS.filter((id) =>
        toneTokens.some((t) => t.families.includes(id)),
      ),
      cueMarks: cueMarksForLine(text, index, tokens),
      written,
      writtenOrdinal: written ? writtenOrdinal++ : -1,
    };
  });
  return {
    lines,
    writtenLines: lines.filter((line) => line.written),
    lexicon,
    declaredNotes,
  };
}

/* ------------------------------------------------------------------ */
/* Shared statistics                                                   */
/* ------------------------------------------------------------------ */

function share(part: number, whole: number): number {
  return whole === 0 ? 0 : part / whole;
}

function per100(part: number, whole: number): number {
  return whole === 0 ? 0 : (part / whole) * 100;
}

function plural(count: number, word: string): string {
  return count === 1 ? word : `${word}s`;
}

function emptyNotes(parsed: ParsedInput): string[] {
  if (parsed.writtenLines.length > 0) return [];
  return [
    "No written lines yet, so there are no tone words, cues, or targets to describe.",
  ];
}

function totalWords(parsed: ParsedInput): number {
  return parsed.writtenLines.reduce(
    (sum, line) => sum + line.wordTokens.length,
    0,
  );
}

function allToneTokens(parsed: ParsedInput): Token[] {
  return parsed.writtenLines.flatMap((line) => [...line.toneTokens]);
}

export type ToneThirdId = "beginning" | "middle" | "end";

export const TONE_THIRD_IDS: readonly ToneThirdId[] = [
  "beginning",
  "middle",
  "end",
];

function thirdOf(writtenOrdinal: number, writtenCount: number): ToneThirdId {
  if (writtenCount === 0) return "beginning";
  const bucket = Math.min(
    2,
    Math.floor((writtenOrdinal * 3) / writtenCount),
  );
  return TONE_THIRD_IDS[bucket];
}

export interface ToneFamilyCount {
  family: ToneFamilyId;
  /** Tone-word assignments to this family in the group. */
  count: number;
  /** Written lines in the group carrying this family. */
  lineCount: number;
}

function familyCounts(lines: readonly ParsedLine[]): ToneFamilyCount[] {
  return TONE_FAMILY_IDS.map((family) => ({
    family,
    count: lines.reduce(
      (sum, line) =>
        sum +
        line.toneTokens.filter((t) => t.families.includes(family)).length,
      0,
    ),
    lineCount: lines.filter((line) => line.families.includes(family))
      .length,
  })).filter((entry) => entry.count > 0);
}

export interface ToneWordClassification {
  word: string;
  normalized: string;
  bases: readonly string[];
  families: readonly ToneFamilyId[];
  /** The listed form that matched, when any family matched. */
  toneBase: string | null;
  cueKinds: readonly ToneCueId[];
  targetKind: ToneTargetKind | null;
}

/**
 * Classify one word against the built-in lexicons, without input
 * options. A word the lists do not know returns empty families.
 */
let builtInLexicon: Lexicon | null = null;

export function classifyToneWord(word: string): ToneWordClassification {
  builtInLexicon ??= buildLexicon({ lines: [] });
  const lexicon = builtInLexicon;
  const token = classifyToken(
    {
      text: word,
      normalized: normalizeToneWord(word),
      bases: toneWordBases(word),
      lineIndex: 0,
      tokenIndex: 0,
      start: 0,
      end: word.length,
      isNumber: false,
      inQuotes: false,
    },
    lexicon,
    true,
  );
  return {
    word,
    normalized: token.normalized,
    bases: token.bases,
    families: token.families,
    toneBase: token.toneBase,
    cueKinds: token.cueKinds,
    targetKind: token.targetKind,
  };
}

/* ------------------------------------------------------------------ */
/* Tone palette                                                        */
/* ------------------------------------------------------------------ */

export interface ToneOccurrence {
  /** Word as written. */
  text: string;
  /** Listed form that matched. */
  base: string;
  families: readonly ToneFamilyId[];
  lineIndex: number;
  tokenIndex: number;
  start: number;
  end: number;
  voice: string | null;
  section: string | null;
  inQuotes: boolean;
}

export interface ToneFamilySummary {
  family: ToneFamilyId;
  name: string;
  /** Tone-word assignments to this family; a two-family word counts in both. */
  assignmentCount: number;
  /** Share of all assignments, 0–1. */
  assignmentShare: number;
  /** Assignments per hundred written words. */
  per100Words: number;
  /** Distinct listed forms heard in this family. */
  distinctWordCount: number;
  /** Written lines carrying this family. */
  lineCount: number;
  lineShare: number;
  firstLineIndex: number | null;
  lastLineIndex: number | null;
  /** Distinct forms in this family, in first-appearance order. */
  words: readonly string[];
}

export interface ToneWordCount {
  /** Listed form, the identity recurrences are counted by. */
  base: string;
  families: readonly ToneFamilyId[];
  count: number;
  lineIndices: readonly number[];
  firstLineIndex: number;
  lastLineIndex: number;
  /** Written forms heard for this listed form, first appearance first. */
  forms: readonly string[];
}

export interface TonePaletteResult {
  writtenLineCount: number;
  wordCount: number;
  /** Written words carrying at least one known family. */
  toneWordCount: number;
  /** Family assignments; a two-family word contributes two. */
  assignmentCount: number;
  toneWordsPer100Words: number;
  /** Families with at least one assignment. */
  familyBreadth: number;
  /** Families present, in catalog order. */
  familiesPresent: readonly ToneFamilyId[];
  /** Every family in catalog order, present or not. */
  families: readonly ToneFamilySummary[];
  occurrences: readonly ToneOccurrence[];
  /** Words carrying two or more families at once. */
  multiFamilyWordCount: number;
  multiFamilyOccurrences: readonly ToneOccurrence[];
  distinctToneWordCount: number;
  singleUseWordCount: number;
  returningWordCount: number;
  /** Share of tone words carried by returning listed forms, 0–1. */
  returningWordShare: number;
  /** Returning listed forms, most frequent first, then first appearance. */
  returningWords: readonly ToneWordCount[];
  /** Every listed form heard, in first-appearance order. */
  words: readonly ToneWordCount[];
  /**
   * Shannon entropy of assignment shares, in bits. 0 when one
   * family (or none) carries every assignment; it describes how
   * spread the assignments are, never how spread they should be.
   */
  entropyBits: number;
  /** 2^entropy: the family count the spread behaves like. */
  effectiveFamilyCount: number;
  notes: readonly string[];
}

function occurrenceOf(parsed: ParsedInput, token: Token): ToneOccurrence {
  const line = parsed.lines[token.lineIndex];
  return {
    text: token.text,
    base: token.toneBase ?? token.normalized,
    families: token.families,
    lineIndex: token.lineIndex,
    tokenIndex: token.tokenIndex,
    start: token.start,
    end: token.end,
    voice: line?.voice ?? null,
    section: line?.section ?? null,
    inQuotes: token.inQuotes,
  };
}

function paletteResult(parsed: ParsedInput): TonePaletteResult {
  const written = parsed.writtenLines;
  const words = totalWords(parsed);
  const toneTokens = allToneTokens(parsed);
  const occurrences = toneTokens.map((t) => occurrenceOf(parsed, t));
  const assignmentCount = toneTokens.reduce(
    (sum, t) => sum + t.families.length,
    0,
  );

  const wordMap = new Map<string, ToneWordCount & { forms: string[]; lineIndices: number[] }>();
  for (const token of toneTokens) {
    const base = token.toneBase ?? token.normalized;
    const existing = wordMap.get(base);
    if (existing) {
      existing.count++;
      if (!existing.lineIndices.includes(token.lineIndex)) {
        existing.lineIndices.push(token.lineIndex);
      }
      existing.lastLineIndex = token.lineIndex;
      const form = token.normalized;
      if (!existing.forms.includes(form)) existing.forms.push(form);
    } else {
      wordMap.set(base, {
        base,
        families: token.families,
        count: 1,
        lineIndices: [token.lineIndex],
        firstLineIndex: token.lineIndex,
        lastLineIndex: token.lineIndex,
        forms: [token.normalized],
      });
    }
  }
  const wordCounts = [...wordMap.values()];
  const returningWords = wordCounts
    .filter((w) => w.count >= 2)
    // Stable sort: ties keep first-appearance order.
    .sort(
      (a, b) => b.count - a.count || a.firstLineIndex - b.firstLineIndex,
    );
  const returningOccurrences = returningWords.reduce(
    (sum, w) => sum + w.count,
    0,
  );

  const families: ToneFamilySummary[] = TONE_FAMILIES.map((family) => {
    const own = toneTokens.filter((t) => t.families.includes(family.id));
    const lines = written.filter((line) =>
      line.families.includes(family.id),
    );
    const distinctWords: string[] = [];
    for (const token of own) {
      const base = token.toneBase ?? token.normalized;
      if (!distinctWords.includes(base)) distinctWords.push(base);
    }
    return {
      family: family.id,
      name: family.name,
      assignmentCount: own.length,
      assignmentShare: share(own.length, assignmentCount),
      per100Words: per100(own.length, words),
      distinctWordCount: distinctWords.length,
      lineCount: lines.length,
      lineShare: share(lines.length, written.length),
      firstLineIndex: lines.length > 0 ? lines[0].index : null,
      lastLineIndex:
        lines.length > 0 ? lines[lines.length - 1].index : null,
      words: distinctWords,
    };
  });
  const familiesPresent = families
    .filter((f) => f.assignmentCount > 0)
    .map((f) => f.family);

  let entropyBits = 0;
  for (const family of families) {
    if (family.assignmentCount === 0 || assignmentCount === 0) continue;
    const p = family.assignmentCount / assignmentCount;
    entropyBits -= p * Math.log2(p);
  }

  const multiFamilyOccurrences = occurrences.filter(
    (o) => o.families.length >= 2,
  );

  const notes = [...emptyNotes(parsed), ...parsed.lexicon.notes];
  if (written.length > 0 && toneTokens.length === 0) {
    notes.push(
      "No word on any written line is in the tone lexicon. The piece may carry its tone in image, harmony, delivery, or words this starting list does not know; writer-added words can be supplied through the input options.",
    );
  }
  if (multiFamilyOccurrences.length > 0) {
    notes.push(
      `${multiFamilyOccurrences.length} tone ${plural(multiFamilyOccurrences.length, "word")} carr${multiFamilyOccurrences.length === 1 ? "ies" : "y"} two or more families at once and ${multiFamilyOccurrences.length === 1 ? "is" : "are"} counted in each, openly.`,
    );
  }
  if (familiesPresent.includes("wry")) {
    notes.push(
      "Wry is a candidate family: its words are often sincere, and only the surrounding writing settles whether an understatement is dry or plain.",
    );
  }
  notes.push(
    "Family tables follow the catalog order, never size; a family with no assignments is listed with its zeros rather than left out.",
  );

  return {
    writtenLineCount: written.length,
    wordCount: words,
    toneWordCount: toneTokens.length,
    assignmentCount,
    toneWordsPer100Words: per100(toneTokens.length, words),
    familyBreadth: familiesPresent.length,
    familiesPresent,
    families,
    occurrences,
    multiFamilyWordCount: multiFamilyOccurrences.length,
    multiFamilyOccurrences,
    distinctToneWordCount: wordCounts.length,
    singleUseWordCount: wordCounts.filter((w) => w.count === 1).length,
    returningWordCount: returningWords.length,
    returningWordShare: share(returningOccurrences, toneTokens.length),
    returningWords,
    words: wordCounts,
    entropyBits,
    effectiveFamilyCount: assignmentCount === 0 ? 0 : 2 ** entropyBits,
    notes,
  };
}

export function analyzeTonePalette(
  input: ToneDepthTextInput,
): TonePaletteResult {
  return paletteResult(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Tone distribution                                                   */
/* ------------------------------------------------------------------ */

export interface ToneLineProfile {
  lineIndex: number;
  voice: string | null;
  section: string | null;
  stanzaIndex: number | null;
  wordCount: number;
  toneWordCount: number;
  /** Families on the line, in catalog order. */
  families: readonly ToneFamilyId[];
  familyCounts: readonly ToneFamilyCount[];
  marked: boolean;
  /** At least two families on the line. */
  blended: boolean;
  /** The one family on the line, when exactly one is present. */
  soleFamily: ToneFamilyId | null;
  declaredTone: ToneFamilyId | null;
}

export interface ToneGroupProfile {
  /** Section or voice label; null for unlabelled lines. */
  label: string | null;
  lineCount: number;
  wordCount: number;
  markedLineCount: number;
  markedLineShare: number;
  toneWordCount: number;
  toneWordsPer100Words: number;
  families: readonly ToneFamilyCount[];
}

export interface ToneThirdProfile {
  third: ToneThirdId;
  lineCount: number;
  wordCount: number;
  markedLineCount: number;
  toneWordCount: number;
  toneWordsPer100Words: number;
  families: readonly ToneFamilyCount[];
}

export interface UnmarkedStretch {
  startLineIndex: number;
  endLineIndex: number;
  /** Length in written lines. */
  length: number;
  lineIndices: readonly number[];
}

export interface ToneDistributionResult {
  writtenLineCount: number;
  wordCount: number;
  markedLineCount: number;
  unmarkedLineCount: number;
  markedLineShare: number;
  blendedLineCount: number;
  blendedLineShare: number;
  soleFamilyLineCount: number;
  toneWordCount: number;
  toneWordsPer100Words: number;
  /** Mean known tone words on a marked line; 0 when none are marked. */
  meanToneWordsPerMarkedLine: number;
  lines: readonly ToneLineProfile[];
  thirds: readonly ToneThirdProfile[];
  sections: readonly ToneGroupProfile[];
  voices: readonly ToneGroupProfile[];
  unmarkedStretches: readonly UnmarkedStretch[];
  longestUnmarkedStretch: UnmarkedStretch | null;
  /** First marked line's families; empty when nothing is marked. */
  openingFamilies: readonly ToneFamilyId[];
  closingFamilies: readonly ToneFamilyId[];
  notes: readonly string[];
}

function groupProfiles(
  written: readonly ParsedLine[],
  labelOf: (line: ParsedLine) => string | null,
): ToneGroupProfile[] {
  const order: (string | null)[] = [];
  const groups = new Map<string | null, ParsedLine[]>();
  for (const line of written) {
    const label = labelOf(line);
    if (!groups.has(label)) {
      groups.set(label, []);
      order.push(label);
    }
    groups.get(label)?.push(line);
  }
  return order.map((label) => {
    const lines = groups.get(label) ?? [];
    const words = lines.reduce((sum, l) => sum + l.wordTokens.length, 0);
    const toneWords = lines.reduce((sum, l) => sum + l.toneTokens.length, 0);
    const marked = lines.filter((l) => l.families.length > 0).length;
    return {
      label,
      lineCount: lines.length,
      wordCount: words,
      markedLineCount: marked,
      markedLineShare: share(marked, lines.length),
      toneWordCount: toneWords,
      toneWordsPer100Words: per100(toneWords, words),
      families: familyCounts(lines),
    };
  });
}

function distributionResult(parsed: ParsedInput): ToneDistributionResult {
  const written = parsed.writtenLines;
  const words = totalWords(parsed);
  const marked = written.filter((line) => line.families.length > 0);
  const blended = written.filter(
    (line) => line.families.length >= BLENDED_LINE_MIN_FAMILIES,
  );
  const toneWordCount = marked.reduce(
    (sum, line) => sum + line.toneTokens.length,
    0,
  );

  const stretches: UnmarkedStretch[] = [];
  let current: ParsedLine[] = [];
  const flush = () => {
    if (current.length === 0) return;
    stretches.push({
      startLineIndex: current[0].index,
      endLineIndex: current[current.length - 1].index,
      length: current.length,
      lineIndices: current.map((l) => l.index),
    });
    current = [];
  };
  for (const line of written) {
    if (line.families.length === 0) current.push(line);
    else flush();
  }
  flush();
  const longestUnmarkedStretch =
    stretches.length === 0
      ? null
      : [...stretches].sort(
          (a, b) => b.length - a.length || a.startLineIndex - b.startLineIndex,
        )[0];

  const notes = [...emptyNotes(parsed), ...parsed.lexicon.notes];
  if (written.length > 0 && marked.length === 0) {
    notes.push(
      "Every written line is unmarked in this reading: no listed tone word stands on any of them. That describes the lexicon's reach, not the piece's tone.",
    );
  }
  if (written.length > 0 && marked.length === written.length) {
    notes.push(
      "Every written line carries at least one known tone word; there are no unmarked stretches.",
    );
  }
  if (longestUnmarkedStretch && longestUnmarkedStretch.length >= 3) {
    notes.push(
      `The longest unmarked stretch runs ${longestUnmarkedStretch.length} written lines, from line ${longestUnmarkedStretch.startLineIndex + 1} to line ${longestUnmarkedStretch.endLineIndex + 1}.`,
    );
  }
  notes.push(
    "Thirds divide written lines as evenly as whole lines allow; section and voice tables follow first appearance, with unlabelled lines kept in their own group.",
  );

  return {
    writtenLineCount: written.length,
    wordCount: words,
    markedLineCount: marked.length,
    unmarkedLineCount: written.length - marked.length,
    markedLineShare: share(marked.length, written.length),
    blendedLineCount: blended.length,
    blendedLineShare: share(blended.length, written.length),
    soleFamilyLineCount: written.filter((l) => l.families.length === 1)
      .length,
    toneWordCount,
    toneWordsPer100Words: per100(toneWordCount, words),
    meanToneWordsPerMarkedLine:
      marked.length === 0 ? 0 : toneWordCount / marked.length,
    lines: written.map((line) => ({
      lineIndex: line.index,
      voice: line.voice,
      section: line.section,
      stanzaIndex: line.stanzaIndex,
      wordCount: line.wordTokens.length,
      toneWordCount: line.toneTokens.length,
      families: line.families,
      familyCounts: familyCounts([line]),
      marked: line.families.length > 0,
      blended: line.families.length >= BLENDED_LINE_MIN_FAMILIES,
      soleFamily: line.families.length === 1 ? line.families[0] : null,
      declaredTone: line.declaredTone,
    })),
    thirds: TONE_THIRD_IDS.map((third) => {
      const lines = written.filter(
        (line) => thirdOf(line.writtenOrdinal, written.length) === third,
      );
      const thirdWords = lines.reduce(
        (sum, l) => sum + l.wordTokens.length,
        0,
      );
      const thirdTone = lines.reduce(
        (sum, l) => sum + l.toneTokens.length,
        0,
      );
      return {
        third,
        lineCount: lines.length,
        wordCount: thirdWords,
        markedLineCount: lines.filter((l) => l.families.length > 0).length,
        toneWordCount: thirdTone,
        toneWordsPer100Words: per100(thirdTone, thirdWords),
        families: familyCounts(lines),
      };
    }),
    sections: groupProfiles(written, (line) => line.section),
    voices: groupProfiles(written, (line) => line.voice),
    unmarkedStretches: stretches,
    longestUnmarkedStretch,
    openingFamilies: marked.length > 0 ? marked[0].families : [],
    closingFamilies:
      marked.length > 0 ? marked[marked.length - 1].families : [],
    notes,
  };
}

export function analyzeToneDistribution(
  input: ToneDepthTextInput,
): ToneDistributionResult {
  return distributionResult(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Tone shifts and blends                                              */
/* ------------------------------------------------------------------ */

export type ToneShiftKind =
  | "same"
  | "widening"
  | "narrowing"
  | "overlap-shift"
  | "replacement";

export const TONE_SHIFT_KINDS: readonly ToneShiftKind[] = [
  "same",
  "widening",
  "narrowing",
  "overlap-shift",
  "replacement",
];

export interface ToneShift {
  fromLineIndex: number;
  toLineIndex: number;
  fromFamilies: readonly ToneFamilyId[];
  toFamilies: readonly ToneFamilyId[];
  keptFamilies: readonly ToneFamilyId[];
  addedFamilies: readonly ToneFamilyId[];
  leftBehindFamilies: readonly ToneFamilyId[];
  kind: ToneShiftKind;
  /** Unmarked written lines standing between the two marked lines. */
  unmarkedBetween: number;
}

export interface ToneFamilyRun {
  families: readonly ToneFamilyId[];
  startLineIndex: number;
  endLineIndex: number;
  /** Length in written lines. */
  length: number;
  lineIndices: readonly number[];
}

export interface ToneFamilyReturn {
  family: ToneFamilyId;
  lineIndex: number;
  /** Written lines the family was absent before returning. */
  absenceLength: number;
}

export interface ToneContrastMeeting {
  families: readonly [ToneFamilyId, ToneFamilyId];
  note: string;
  /** Lines carrying both families at once. */
  sameLineCount: number;
  sameLineIndices: readonly number[];
  /** Neighbouring marked-line steps with one family on each side. */
  adjacentCount: number;
  adjacentSteps: readonly { fromLineIndex: number; toLineIndex: number }[];
}

export interface ToneShiftResult {
  writtenLineCount: number;
  markedLineCount: number;
  /** Marked lines in order, with their family sets. */
  sequence: readonly {
    lineIndex: number;
    families: readonly ToneFamilyId[];
    blended: boolean;
  }[];
  shifts: readonly ToneShift[];
  /** Shifts whose family set changed at all. */
  changedShiftCount: number;
  shiftKindCounts: readonly { kind: ToneShiftKind; count: number }[];
  /** Runs of consecutive written lines with one identical family set. */
  runs: readonly ToneFamilyRun[];
  longestRun: ToneFamilyRun | null;
  returns: readonly ToneFamilyReturn[];
  returnMinAbsence: number;
  blendedLineIndices: readonly number[];
  /** Contrast pairs that meet at least once, in catalog order. */
  contrastMeetings: readonly ToneContrastMeeting[];
  /** Families in the order they first appear on a marked line. */
  firstAppearanceOrder: readonly ToneFamilyId[];
  openingFamilies: readonly ToneFamilyId[];
  closingFamilies: readonly ToneFamilyId[];
  notes: readonly string[];
}

function shiftKind(
  kept: readonly ToneFamilyId[],
  added: readonly ToneFamilyId[],
  leftBehind: readonly ToneFamilyId[],
): ToneShiftKind {
  if (added.length === 0 && leftBehind.length === 0) return "same";
  if (kept.length === 0) return "replacement";
  if (leftBehind.length === 0) return "widening";
  if (added.length === 0) return "narrowing";
  return "overlap-shift";
}

function shiftResult(parsed: ParsedInput): ToneShiftResult {
  const written = parsed.writtenLines;
  const marked = written.filter((line) => line.families.length > 0);

  const shifts: ToneShift[] = [];
  for (let i = 1; i < marked.length; i++) {
    const from = marked[i - 1];
    const to = marked[i];
    const kept = TONE_FAMILY_IDS.filter(
      (id) => from.families.includes(id) && to.families.includes(id),
    );
    const added = TONE_FAMILY_IDS.filter(
      (id) => !from.families.includes(id) && to.families.includes(id),
    );
    const leftBehind = TONE_FAMILY_IDS.filter(
      (id) => from.families.includes(id) && !to.families.includes(id),
    );
    shifts.push({
      fromLineIndex: from.index,
      toLineIndex: to.index,
      fromFamilies: from.families,
      toFamilies: to.families,
      keptFamilies: kept,
      addedFamilies: added,
      leftBehindFamilies: leftBehind,
      kind: shiftKind(kept, added, leftBehind),
      unmarkedBetween: to.writtenOrdinal - from.writtenOrdinal - 1,
    });
  }

  const runs: ToneFamilyRun[] = [];
  for (const line of written) {
    if (line.families.length === 0) continue;
    const last = runs[runs.length - 1];
    const previousWritten = written[line.writtenOrdinal - 1];
    const continues =
      last !== undefined &&
      previousWritten !== undefined &&
      previousWritten.families.length > 0 &&
      last.endLineIndex === previousWritten.index &&
      last.families.length === line.families.length &&
      last.families.every((id) => line.families.includes(id));
    if (continues && last) {
      last.endLineIndex = line.index;
      last.length++;
      (last.lineIndices as number[]).push(line.index);
    } else {
      runs.push({
        families: line.families,
        startLineIndex: line.index,
        endLineIndex: line.index,
        length: 1,
        lineIndices: [line.index],
      });
    }
  }
  const longestRun =
    runs.length === 0
      ? null
      : [...runs].sort(
          (a, b) => b.length - a.length || a.startLineIndex - b.startLineIndex,
        )[0];

  const returns: ToneFamilyReturn[] = [];
  for (const family of TONE_FAMILY_IDS) {
    let lastSeenOrdinal: number | null = null;
    for (const line of written) {
      if (!line.families.includes(family)) continue;
      if (lastSeenOrdinal !== null) {
        const absence = line.writtenOrdinal - lastSeenOrdinal - 1;
        if (absence >= parsed.lexicon.returnMinAbsence) {
          returns.push({
            family,
            lineIndex: line.index,
            absenceLength: absence,
          });
        }
      }
      lastSeenOrdinal = line.writtenOrdinal;
    }
  }
  returns.sort(
    (a, b) =>
      a.lineIndex - b.lineIndex ||
      TONE_FAMILY_IDS.indexOf(a.family) - TONE_FAMILY_IDS.indexOf(b.family),
  );

  const contrastMeetings: ToneContrastMeeting[] = [];
  for (const pair of TONE_CONTRAST_PAIRS) {
    const [a, b] = pair.families;
    const sameLines = marked.filter(
      (line) => line.families.includes(a) && line.families.includes(b),
    );
    const adjacentSteps: { fromLineIndex: number; toLineIndex: number }[] =
      [];
    for (let i = 1; i < marked.length; i++) {
      const from = marked[i - 1];
      const to = marked[i];
      const meets =
        (from.families.includes(a) && to.families.includes(b)) ||
        (from.families.includes(b) && to.families.includes(a));
      const sameLineEither =
        (from.families.includes(a) && from.families.includes(b)) ||
        (to.families.includes(a) && to.families.includes(b));
      if (meets && !sameLineEither) {
        adjacentSteps.push({
          fromLineIndex: from.index,
          toLineIndex: to.index,
        });
      }
    }
    if (sameLines.length > 0 || adjacentSteps.length > 0) {
      contrastMeetings.push({
        families: pair.families,
        note: pair.note,
        sameLineCount: sameLines.length,
        sameLineIndices: sameLines.map((l) => l.index),
        adjacentCount: adjacentSteps.length,
        adjacentSteps,
      });
    }
  }

  const firstAppearanceOrder: ToneFamilyId[] = [];
  for (const line of marked) {
    for (const family of line.families) {
      if (!firstAppearanceOrder.includes(family)) {
        firstAppearanceOrder.push(family);
      }
    }
  }

  const changedShiftCount = shifts.filter((s) => s.kind !== "same").length;
  const notes = [...emptyNotes(parsed), ...parsed.lexicon.notes];
  if (marked.length === 1) {
    notes.push(
      "One marked line stands alone, so there are no shifts between marked lines to describe.",
    );
  }
  if (shifts.length > 0 && changedShiftCount === 0) {
    notes.push(
      "The family set is the same on every marked line; any turn in the piece is happening in words or marks this reading does not count.",
    );
  }
  if (contrastMeetings.length > 0) {
    notes.push(
      `${contrastMeetings.length} catalogued contrast ${plural(contrastMeetings.length, "pair")} meet${contrastMeetings.length === 1 ? "s" : ""} on a line or across neighbouring marked lines.`,
    );
  }
  notes.push(
    "Shifts compare neighbouring marked lines; unmarked lines between them are counted on the shift rather than treated as a family of their own.",
  );

  return {
    writtenLineCount: written.length,
    markedLineCount: marked.length,
    sequence: marked.map((line) => ({
      lineIndex: line.index,
      families: line.families,
      blended: line.families.length >= BLENDED_LINE_MIN_FAMILIES,
    })),
    shifts,
    changedShiftCount,
    shiftKindCounts: TONE_SHIFT_KINDS.map((kind) => ({
      kind,
      count: shifts.filter((s) => s.kind === kind).length,
    })),
    runs,
    longestRun,
    returns,
    returnMinAbsence: parsed.lexicon.returnMinAbsence,
    blendedLineIndices: marked
      .filter((l) => l.families.length >= BLENDED_LINE_MIN_FAMILIES)
      .map((l) => l.index),
    contrastMeetings,
    firstAppearanceOrder,
    openingFamilies: marked.length > 0 ? marked[0].families : [],
    closingFamilies:
      marked.length > 0 ? marked[marked.length - 1].families : [],
    notes,
  };
}

export function analyzeToneShifts(
  input: ToneDepthTextInput,
): ToneShiftResult {
  return shiftResult(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Tone surface cues                                                   */
/* ------------------------------------------------------------------ */

export interface ToneCueOccurrence {
  cue: ToneCueId;
  /** Evidence text as written. */
  text: string;
  lineIndex: number;
  start: number;
  end: number;
  tokenIndex: number | null;
  /** Families known on the cue's line, in catalog order. */
  lineFamilies: readonly ToneFamilyId[];
}

export interface ToneCueSummary {
  cue: ToneCueId;
  name: string;
  count: number;
  lineCount: number;
  lineIndices: readonly number[];
  /** Cue occurrences standing on tone-marked lines. */
  onMarkedLineCount: number;
  /** Families on the cue's lines, counted per occurrence line. */
  families: readonly ToneFamilyCount[];
}

export interface ToneCueResult {
  writtenLineCount: number;
  wordCount: number;
  totalCueCount: number;
  /** Written lines carrying at least one cue. */
  cueLineCount: number;
  cueLineShare: number;
  /** Every cue in catalog order, present or not. */
  cues: readonly ToneCueSummary[];
  occurrences: readonly ToneCueOccurrence[];
  /** Lines with cues but no known tone word. */
  cueOnlyLineIndices: readonly number[];
  /** Lines with known tone words but no cue. */
  toneOnlyLineIndices: readonly number[];
  notes: readonly string[];
}

function cueResult(parsed: ParsedInput): ToneCueResult {
  const written = parsed.writtenLines;
  const occurrences: ToneCueOccurrence[] = written.flatMap((line) =>
    line.cueMarks.map((mark) => ({
      cue: mark.cue,
      text: mark.text,
      lineIndex: mark.lineIndex,
      start: mark.start,
      end: mark.end,
      tokenIndex: mark.tokenIndex,
      lineFamilies: line.families,
    })),
  );

  const cues: ToneCueSummary[] = TONE_CUE_CATEGORIES.map((category) => {
    const own = occurrences.filter((o) => o.cue === category.id);
    const lineIndices = [...new Set(own.map((o) => o.lineIndex))].sort(
      (a, b) => a - b,
    );
    const cueLines = lineIndices
      .map((index) => parsed.lines[index])
      .filter((line): line is ParsedLine => line !== undefined);
    return {
      cue: category.id,
      name: category.name,
      count: own.length,
      lineCount: lineIndices.length,
      lineIndices,
      onMarkedLineCount: own.filter((o) => o.lineFamilies.length > 0)
        .length,
      families: familyCounts(cueLines),
    };
  });

  const cueLineIndices = new Set(occurrences.map((o) => o.lineIndex));
  const notes = [...emptyNotes(parsed), ...parsed.lexicon.notes];
  if (written.length > 0 && occurrences.length === 0) {
    notes.push(
      "No surface cue stands on any written line: no exclamation, question, ellipsis, dash break, capitals, stretched spelling, repetition, laughter, interjection, endearment, or quoted tone word as this reading counts them.",
    );
  }
  notes.push(
    "Cues carry no family assignment: an exclamation beside tender words and an exclamation beside bitter words are the same mark here, and the families listed beside a cue are the families known on its lines.",
  );

  return {
    writtenLineCount: written.length,
    wordCount: totalWords(parsed),
    totalCueCount: occurrences.length,
    cueLineCount: cueLineIndices.size,
    cueLineShare: share(cueLineIndices.size, written.length),
    cues,
    occurrences,
    cueOnlyLineIndices: written
      .filter(
        (line) =>
          cueLineIndices.has(line.index) && line.families.length === 0,
      )
      .map((line) => line.index),
    toneOnlyLineIndices: written
      .filter(
        (line) =>
          !cueLineIndices.has(line.index) && line.families.length > 0,
      )
      .map((line) => line.index),
    notes,
  };
}

export function analyzeToneCues(input: ToneDepthTextInput): ToneCueResult {
  return cueResult(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Attitude targets                                                    */
/* ------------------------------------------------------------------ */

export interface ToneTargetOccurrence {
  /** Tone word as written. */
  text: string;
  base: string;
  families: readonly ToneFamilyId[];
  lineIndex: number;
  tokenIndex: number;
  /**
   * Nearest target kinds on the line within the window, in catalog
   * order; empty when no candidate stands within the window.
   */
  nearestKinds: readonly ToneTargetKind[];
  /** Word distance to the nearest candidate; null when none is near. */
  nearestDistance: number | null;
  /** The nearest candidate words as written, in line order. */
  nearestWords: readonly string[];
}

export interface ToneTargetKindSummary {
  kind: ToneTargetKind;
  /** Candidate words of this kind on written lines. */
  candidateCount: number;
  candidateLineCount: number;
  /** Tone words whose nearest candidates include this kind. */
  toneWordCount: number;
  /** Family assignments among those tone words. */
  families: readonly { family: ToneFamilyId; count: number }[];
  lineIndices: readonly number[];
}

export interface ToneTargetResult {
  writtenLineCount: number;
  wordCount: number;
  toneWordCount: number;
  targetWindowWords: number;
  /** Tone words with at least one candidate inside the window. */
  targetedToneWordCount: number;
  untargetedToneWordCount: number;
  occurrences: readonly ToneTargetOccurrence[];
  /** Every target kind in catalog order, present or not. */
  kinds: readonly ToneTargetKindSummary[];
  /** Marked lines carrying an addressed you. */
  directAddressLineIndices: readonly number[];
  /** Marked lines carrying a self word. */
  selfReferenceLineIndices: readonly number[];
  /** Marked lines with no target candidate at all. */
  noCandidateLineIndices: readonly number[];
  notes: readonly string[];
}

function targetResult(parsed: ParsedInput): ToneTargetResult {
  const written = parsed.writtenLines;
  const window = parsed.lexicon.targetWindowWords;
  const occurrences: ToneTargetOccurrence[] = [];

  for (const line of written) {
    const candidates = line.wordTokens.filter(
      (t) => t.targetKind !== null,
    );
    for (const token of line.toneTokens) {
      let nearestDistance: number | null = null;
      for (const candidate of candidates) {
        if (candidate.tokenIndex === token.tokenIndex) continue;
        const distance = Math.abs(
          candidate.tokenIndex - token.tokenIndex,
        );
        if (distance > window) continue;
        if (nearestDistance === null || distance < nearestDistance) {
          nearestDistance = distance;
        }
      }
      const nearest =
        nearestDistance === null
          ? []
          : candidates.filter(
              (candidate) =>
                candidate.tokenIndex !== token.tokenIndex &&
                Math.abs(candidate.tokenIndex - token.tokenIndex) ===
                  nearestDistance,
            );
      occurrences.push({
        text: token.text,
        base: token.toneBase ?? token.normalized,
        families: token.families,
        lineIndex: token.lineIndex,
        tokenIndex: token.tokenIndex,
        nearestKinds: TONE_TARGET_KINDS.filter((kind) =>
          nearest.some((c) => c.targetKind === kind),
        ),
        nearestDistance,
        nearestWords: nearest.map((c) => c.text),
      });
    }
  }

  const kinds: ToneTargetKindSummary[] = TONE_TARGET_KINDS.map((kind) => {
    const candidateLines = written.filter((line) =>
      line.wordTokens.some((t) => t.targetKind === kind),
    );
    const own = occurrences.filter((o) => o.nearestKinds.includes(kind));
    return {
      kind,
      candidateCount: written.reduce(
        (sum, line) =>
          sum + line.wordTokens.filter((t) => t.targetKind === kind).length,
        0,
      ),
      candidateLineCount: candidateLines.length,
      toneWordCount: own.length,
      families: TONE_FAMILY_IDS.map((family) => ({
        family,
        count: own.filter((o) => o.families.includes(family)).length,
      })).filter((entry) => entry.count > 0),
      lineIndices: [...new Set(own.map((o) => o.lineIndex))].sort(
        (a, b) => a - b,
      ),
    };
  });

  const marked = written.filter((line) => line.families.length > 0);
  const targeted = occurrences.filter(
    (o) => o.nearestKinds.length > 0,
  ).length;

  const notes = [...emptyNotes(parsed), ...parsed.lexicon.notes];
  if (occurrences.length > 0 && targeted === 0) {
    notes.push(
      `No tone word stands within ${window} ${plural(window, "word")} of a self, addressee, third-person, or named candidate on its line.`,
    );
  }
  notes.push(
    "Targets are proximity candidates, not syntax: the nearest pronoun may belong to another clause, “you” may be the self or people in general, and a capitalised mid-line word may be a place. Ties keep every nearest kind, so kind counts can add to more than the tone-word count.",
  );

  return {
    writtenLineCount: written.length,
    wordCount: totalWords(parsed),
    toneWordCount: occurrences.length,
    targetWindowWords: window,
    targetedToneWordCount: targeted,
    untargetedToneWordCount: occurrences.length - targeted,
    occurrences,
    kinds,
    directAddressLineIndices: marked
      .filter((line) =>
        line.wordTokens.some((t) => t.targetKind === "addressee"),
      )
      .map((line) => line.index),
    selfReferenceLineIndices: marked
      .filter((line) => line.wordTokens.some((t) => t.targetKind === "self"))
      .map((line) => line.index),
    noCandidateLineIndices: marked
      .filter((line) => !line.wordTokens.some((t) => t.targetKind !== null))
      .map((line) => line.index),
    notes,
  };
}

export function analyzeToneTargets(
  input: ToneDepthTextInput,
): ToneTargetResult {
  return targetResult(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Declared tone                                                       */
/* ------------------------------------------------------------------ */

export interface DeclaredToneLine {
  lineIndex: number;
  declaredTone: ToneFamilyId;
  declaredFrom: "line" | "section" | "piece";
  section: string | null;
  voice: string | null;
  /** Families the lexicon knows on the line, in catalog order. */
  families: readonly ToneFamilyId[];
  /** The declared family stands among the known families. */
  declaredPresent: boolean;
  /** Only the declared family is known on the line. */
  declaredOnly: boolean;
  /** Other known families beside or instead of the declared one. */
  otherFamilies: readonly ToneFamilyId[];
  marked: boolean;
}

export interface DeclaredToneGroup {
  declaredTone: ToneFamilyId;
  lineCount: number;
  declaredPresentLineCount: number;
  declaredPresentShare: number;
  declaredOnlyLineCount: number;
  /** Declared lines with other known families beside the declared. */
  withOtherFamiliesLineCount: number;
  /** Declared lines with known families but not the declared one. */
  otherFamiliesOnlyLineCount: number;
  /** Declared lines with no known tone word at all. */
  unmarkedLineCount: number;
  /** Other families heard on these lines, counted per line. */
  otherFamilies: readonly ToneFamilyCount[];
  lineIndices: readonly number[];
}

export interface DeclaredToneResult {
  writtenLineCount: number;
  declaredLineCount: number;
  undeclaredLineCount: number;
  /** Declared families in first-appearance order. */
  groups: readonly DeclaredToneGroup[];
  lines: readonly DeclaredToneLine[];
  notes: readonly string[];
}

function declaredResult(parsed: ParsedInput): DeclaredToneResult {
  const written = parsed.writtenLines;
  const declaredLines = written.filter(
    (line): line is ParsedLine & { declaredTone: ToneFamilyId } =>
      line.declaredTone !== null,
  );

  const lines: DeclaredToneLine[] = declaredLines.map((line) => {
    const otherFamilies = line.families.filter(
      (id) => id !== line.declaredTone,
    );
    return {
      lineIndex: line.index,
      declaredTone: line.declaredTone,
      declaredFrom: line.declaredFrom ?? "piece",
      section: line.section,
      voice: line.voice,
      families: line.families,
      declaredPresent: line.families.includes(line.declaredTone),
      declaredOnly:
        line.families.length === 1 && line.families[0] === line.declaredTone,
      otherFamilies,
      marked: line.families.length > 0,
    };
  });

  const order: ToneFamilyId[] = [];
  for (const line of lines) {
    if (!order.includes(line.declaredTone)) order.push(line.declaredTone);
  }
  const groups: DeclaredToneGroup[] = order.map((declaredTone) => {
    const own = lines.filter((l) => l.declaredTone === declaredTone);
    const ownParsed = declaredLines.filter(
      (l) => l.declaredTone === declaredTone,
    );
    const present = own.filter((l) => l.declaredPresent).length;
    return {
      declaredTone,
      lineCount: own.length,
      declaredPresentLineCount: present,
      declaredPresentShare: share(present, own.length),
      declaredOnlyLineCount: own.filter((l) => l.declaredOnly).length,
      withOtherFamiliesLineCount: own.filter(
        (l) => l.declaredPresent && l.otherFamilies.length > 0,
      ).length,
      otherFamiliesOnlyLineCount: own.filter(
        (l) => !l.declaredPresent && l.marked,
      ).length,
      unmarkedLineCount: own.filter((l) => !l.marked).length,
      otherFamilies: TONE_FAMILY_IDS.filter(
        (id) => id !== declaredTone,
      )
        .map((family) => ({
          family,
          count: ownParsed.reduce(
            (sum, line) =>
              sum +
              line.toneTokens.filter((t) => t.families.includes(family))
                .length,
            0,
          ),
          lineCount: ownParsed.filter((line) =>
            line.families.includes(family),
          ).length,
        }))
        .filter((entry) => entry.count > 0),
      lineIndices: own.map((l) => l.lineIndex),
    };
  });

  const notes = [
    ...emptyNotes(parsed),
    ...parsed.lexicon.notes,
    ...parsed.declaredNotes,
  ];
  if (written.length > 0 && declaredLines.length === 0) {
    notes.push(
      "No intended-tone label stands on any written line. Labels can be declared per line, per section, or for the whole piece through the input options.",
    );
  }
  notes.push(
    "Declared labels are the writer's own attribution, taken as given, and resolve line over section over piece. The known families beside a label are a second description, never a check on the label: a declared line with no listed word of its family may carry that tone in image or delivery alone.",
  );

  return {
    writtenLineCount: written.length,
    declaredLineCount: declaredLines.length,
    undeclaredLineCount: written.length - declaredLines.length,
    groups,
    lines,
    notes,
  };
}

export function analyzeDeclaredTone(
  input: ToneDepthTextInput,
): DeclaredToneResult {
  return declaredResult(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Combined analysis                                                   */
/* ------------------------------------------------------------------ */

export interface ToneDepthAnalysis {
  version: string;
  palette: TonePaletteResult;
  distribution: ToneDistributionResult;
  shifts: ToneShiftResult;
  cues: ToneCueResult;
  targets: ToneTargetResult;
  declared: DeclaredToneResult;
  /** Descriptive summary lines; contains no grade language. */
  summary: readonly string[];
  assumptions: readonly string[];
  notes: readonly string[];
}

const ASSUMPTIONS: readonly string[] = [
  "Tone families come from an original authored starting lexicon, matched on normalized spelling with ordinary inflections folded back. A word the list does not know stays invisible until the writer adds it through the input options, and unmarked means no listed word, never no tone.",
  "A listed word can be sincere, quoted, ironic, or spoken by a character the piece disagrees with. The wry family is a candidate family for that reason, and the writer's reading settles every occurrence.",
  "Family tables follow the catalog order and word tables follow first appearance or spelling; no family is ranked against another, and entropy describes how spread assignments are, not how spread they should be.",
  "Shifts compare the family sets of neighbouring marked lines, cues carry no family assignment, and targets are nearest-candidate proximity readings within the stated window rather than syntax.",
  "Declared intended-tone labels are the writer's own attribution, taken as given and resolved line over section over piece; the lexicon reading beside them is a second description, not a check on the first.",
  "This reading describes the writing on the page. It does not read journal mood tags and says nothing about the writer's own state.",
];

/** All six readings over one shared parse of the input. */
export function analyzeToneDepth(
  input: ToneDepthTextInput,
): ToneDepthAnalysis {
  const parsed = parseInput(input);
  const palette = paletteResult(parsed);
  const distribution = distributionResult(parsed);
  const shifts = shiftResult(parsed);
  const cues = cueResult(parsed);
  const targets = targetResult(parsed);
  const declared = declaredResult(parsed);

  const summary: string[] = [];
  if (distribution.writtenLineCount === 0) {
    summary.push(
      "No written lines yet. Tone palette, distribution, shifts, surface cues, attitude targets, and declared tone will appear as lines arrive.",
    );
  } else {
    summary.push(
      `${distribution.writtenLineCount} written ${plural(distribution.writtenLineCount, "line")}, ${distribution.wordCount} ${plural(distribution.wordCount, "word")}; ${palette.toneWordCount} known tone ${plural(palette.toneWordCount, "word")} across ${palette.familyBreadth} ${palette.familyBreadth === 1 ? "family" : "families"} on ${distribution.markedLineCount} marked ${plural(distribution.markedLineCount, "line")}.`,
    );
    if (palette.familiesPresent.length > 0) {
      summary.push(
        `Families present, in catalog order: ${palette.familiesPresent.join(", ")}. Opening marked line: ${distribution.openingFamilies.join(", ") || "none"}; closing marked line: ${distribution.closingFamilies.join(", ") || "none"}.`,
      );
    }
    if (distribution.blendedLineCount > 0) {
      summary.push(
        `${distribution.blendedLineCount} blended ${plural(distribution.blendedLineCount, "line")} carr${distribution.blendedLineCount === 1 ? "ies" : "y"} two or more families at once.`,
      );
    }
    if (shifts.shifts.length > 0) {
      summary.push(
        `${shifts.changedShiftCount} of ${shifts.shifts.length} neighbouring marked-line ${plural(shifts.shifts.length, "step")} change the family set; ${shifts.returns.length} ${plural(shifts.returns.length, "return")} after an absence of at least ${shifts.returnMinAbsence} written ${plural(shifts.returnMinAbsence, "line")}.`,
      );
    }
    if (cues.totalCueCount > 0) {
      summary.push(
        `${cues.totalCueCount} surface ${plural(cues.totalCueCount, "cue")} on ${cues.cueLineCount} written ${plural(cues.cueLineCount, "line")}, counted without a family assignment.`,
      );
    }
    if (targets.toneWordCount > 0) {
      summary.push(
        `${targets.targetedToneWordCount} of ${targets.toneWordCount} tone ${plural(targets.toneWordCount, "word")} stand within ${targets.targetWindowWords} ${plural(targets.targetWindowWords, "word")} of a self, addressee, third-person, or named candidate.`,
      );
    }
    if (declared.declaredLineCount > 0) {
      summary.push(
        `${declared.declaredLineCount} written ${plural(declared.declaredLineCount, "line")} carr${declared.declaredLineCount === 1 ? "ies" : "y"} the writer's declared intended tone, described beside the known families on those lines.`,
      );
    }
  }

  const notes = [
    ...new Set([
      ...palette.notes,
      ...distribution.notes,
      ...shifts.notes,
      ...cues.notes,
      ...targets.notes,
      ...declared.notes,
    ]),
  ];

  return {
    version: TONE_DEPTH_VERSION,
    palette,
    distribution,
    shifts,
    cues,
    targets,
    declared,
    summary,
    assumptions: ASSUMPTIONS,
    notes,
  };
}
