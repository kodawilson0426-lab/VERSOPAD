// Sound depth analyzer (wave 14, lane 2; alliteration, assonance,
// consonance — descriptive readings in the engine's §4.0 spirit).
//
// What this module describes, over lines that may carry a voice,
// section, and stanza position:
//   - alliteration: repeated opening sounds — which initial sounds
//     gather inside a line, the chains they form across nearby
//     words, where a full onset cluster ("str-", "bl-") repeats as
//     a cluster, vowel-opening words that chime on their first
//     vowel, and how an opening sound runs or returns across lines;
//   - assonance: repeated vowel sounds — the primary vowel of each
//     word (the stressed vowel when a pronunciation is supplied,
//     the first vowel sound when spelling is read), its clusters
//     and chains inside lines, the wider vowel distribution over
//     every syllable, and how a vowel color runs or returns;
//   - consonance: repeated consonant sounds anywhere in the word,
//     not only at the opening — internal recurrence, shared final
//     consonants, and sibilance, the hiss-and-hush family (S, Z,
//     SH, ZH, CH, JH) counted line by line;
//   - sound texture: the consonant classes (plosive, fricative,
//     affricate, nasal, liquid, glide), voicing balance, and vowel
//     height/backness a passage is built from, per line and per
//     section or voice, so two sections can be heard side by side.
//
// Descriptive, not a grade: there is deliberately no score, rank,
// severity, or error field anywhere in this module. A line thick
// with one opening sound, a passage that never repeats a vowel on
// purpose, and plain speech-like writing with sound patterning
// left to chance are each described as what they are; alliterative
// verse, vowel-music lyric, consonant-dense rap delivery, and
// unadorned statement are all traditions with long histories.
// Counts say how the sound is distributed; they do not say how it
// should be.
//
// Honesty rules, same as the rest of the engine: sound lives in a
// performance, not in spelling. When the caller supplies ARPABET
// pronunciations (dictionary, slang seed, writer override) those
// are read as supplied and the primary vowel is the stressed one.
// When no pronunciation is supplied, sounds are estimated from
// spelling by the grapheme rules in this file and every such word
// is labeled estimated: "knight" reads with an N opening, "phone"
// with F, "cat" and "city" open on different sounds, but a name, a
// dialect form, or an irregular spelling can still be read in a
// way the writer would not say it, and the notes report how much
// of the reading rests on spelling. Varieties of English realize
// these sounds differently (rhotic and non-rhotic R, merged
// vowels, released or unreleased final stops); a supplied
// pronunciation is the writer's variety speaking for itself, and
// the spelling estimate is one authored approximation, never a
// prestige norm held over the text.

import {
  ARPABET_CONSONANTS,
  ARPABET_VOWELS,
  parsePronunciation,
  type Pronunciation,
} from "../wordlab/phonetics";
import { ORIGINAL_PROVENANCE, type Provenance } from "./types";

export const SOUND_DEPTH_VERSION = "sound-depth-1";

/* ------------------------------------------------------------------ */
/* Feature catalog                                                     */
/* ------------------------------------------------------------------ */

export type SoundDepthFeatureId =
  | "alliteration"
  | "assonance"
  | "consonance"
  | "sibilance"
  | "sound-texture";

export interface SoundDepthFeature {
  id: SoundDepthFeatureId;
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
  version: SOUND_DEPTH_VERSION,
  note: "Original authored descriptions of standard sound-patterning shapes; no verse, examples, or wording copied from any poem or text.",
};

function feature(
  partial: Omit<SoundDepthFeature, "provenance">,
): SoundDepthFeature {
  return { ...partial, provenance: FEATURE_PROVENANCE };
}

export const SOUND_DEPTH_FEATURES: readonly SoundDepthFeature[] = [
  feature({
    id: "alliteration",
    name: "Alliteration",
    tradition:
      "alliterative verse from Old English and Norse practice onward, carried through tongue-twisters, headlines, and rap delivery",
    definition:
      "Neighboring words opening on the same sound: \"silver streets\" chimes on S, \"bright bread\" repeats the whole BL/BR-style cluster shape, and vowel-opening words (\"amber avenues\") chime on their first vowel. The reading follows each opening sound's clusters and chains inside a line and its runs and returns across lines.",
    detection:
      "Each counted word contributes its opening sound — the first consonant of its onset, or its first vowel when the word opens on a vowel. A cluster is two or more counted words in one line sharing that opening; a chain is a run of such words with at most the configured number of other counted words between neighbors. Repeated full onset clusters are reported inside each cluster. Function words are set aside unless the caller includes them, because \"the, then, there\" would otherwise drown the content-word pattern.",
    limits:
      "Opening sounds read from spelling are estimates: silent letters and digraphs are handled (\"knight\" opens on N, \"phone\" on F), but names and irregular spellings can still be read in a way the writer would not say them. Alliteration on a stressed syllable inside a word (\"a-ROUND the ROUGH road\") is only seen when a pronunciation is supplied and even then the opening sound is what is grouped; the ear in performance settles the rest.",
    example: "silver streets under a slow sky",
  }),
  feature({
    id: "assonance",
    name: "Assonance",
    tradition:
      "vowel-music practice across lyric poetry, song, and rap, where a held vowel color binds words that do not fully rhyme",
    definition:
      "A repeated vowel sound across nearby words: \"the rain stays late\" holds one vowel color through three words. Assonance is the vowel half of rhyme's family — words can share the vowel while their consonants part ways, which is why it binds a line more loosely than end rhyme does.",
    detection:
      "Each counted word contributes a primary vowel: the primary-stressed vowel when a pronunciation is supplied, otherwise the first vowel sound the spelling rules read. Clusters and chains group counted words by that vowel inside a line, the same way alliteration groups openings; a second distribution counts every vowel in every syllable, so unstressed vowel color is visible too.",
    limits:
      "Without a pronunciation, the first vowel sound stands in for the stressed one, so a word like \"about\" contributes its opening schwa rather than its stressed vowel, and spelling cannot show vowel mergers or dialect realizations. Supplied pronunciations replace the estimate word by word; the notes say how much of the reading still rests on spelling.",
    example: "the rain stays late on the plain",
  }),
  feature({
    id: "consonance",
    name: "Consonance",
    tradition:
      "the rhetorical and poetic account of consonant recurrence, from classical figures through modern lyric and rap internal patterning",
    definition:
      "A consonant sound returning anywhere in neighboring words, not only at their openings: the T's inside \"late light, tight knot\", the shared final NG of \"long song\", the K frame of \"dark clock\". Where alliteration listens at the door of each word, consonance listens through the whole word.",
    detection:
      "Every consonant sound in each counted word is tallied; a word counts once toward a chain for a given consonant however many times the sound occurs inside it, while occurrence counts keep the full tally. Final consonants get their own clusters and chains, since a shared closing sound is the shape closest to slant rhyme. A consonant that is also a word's opening sound appears here as well as in the alliteration reading; the two readings listen at different places.",
    limits:
      "Spelling estimates decide which consonants a word carries, so silent letters, doubled letters read as one sound, and endings like -ed and final -s are read by rule and can differ from a given performance. Consonance also overlaps rhyme: two line endings sharing vowel and final consonant are described here as shared sounds, while the rhyme modules name the rhyme itself.",
    example: "late light on a tight knot",
  }),
  feature({
    id: "sibilance",
    name: "Sibilance",
    tradition:
      "poetic sound-painting practice, where hiss and hush consonants are heard as texture — surf, wind, whisper, static",
    definition:
      "The density of sibilant consonants — S, Z, SH, ZH, CH, JH — in a line or passage. A sibilant-thick line hisses or hushes against its neighbors; a sibilant-sparse one sounds comparatively bare, and either can be the texture a passage is built on.",
    detection:
      "Sibilant occurrences are counted over all counted words, per line and overall, as a count and as a share of the line's consonant sounds. Lines are listed from most to least sibilant by that share so the texture's peaks are easy to find; the ordering describes distribution, not quality.",
    limits:
      "Whether sibilance reads as surf, menace, softness, or mere frequency of common sounds is a hearing, not a count, and this module does not name an effect. Spelling estimates also decide borderline cases (\"sugar\" SH, \"sure\" SH) by rule unless a pronunciation is supplied.",
    example: "she sells shells by the shore",
  }),
  feature({
    id: "sound-texture",
    name: "Sound texture",
    tradition:
      "phonetic description of consonant classes and vowel space, used by poets, lyricists, and voice performers to hear a passage's grain",
    definition:
      "What a passage is made of, sound by sound: how much of it is plosive (P, B, T, D, K, G), fricative (F, V, TH, DH, S, Z, SH, ZH, HH), affricate (CH, JH), nasal (M, N, NG), liquid (L, R), or glide (W, Y); how its voiced and voiceless consonants balance; and where its vowels sit in height and backness. Two sections with the same words-count can have entirely different grain.",
    detection:
      "Every consonant occurrence in counted words is classed by the authored inventory in this file, and every vowel occurrence is placed by height and backness. Shares are of consonant or vowel occurrences respectively. Per-line profiles name each line's most frequent consonant class, and section and voice profiles do the same for labeled groups, so a hook and a verse can be compared as textures.",
    limits:
      "Classes describe articulation, not effect: a plosive-heavy line is not thereby harsh, nor a liquid-heavy one smooth, until a voice performs it. Vowel height and backness are broad authored placements for the ARPABET inventory, and spelling-estimated vowels inherit every limit of the spelling rules.",
    example: "cold drums, low room, long vowels",
  }),
];

export const SOUND_DEPTH_FEATURE_IDS: readonly SoundDepthFeatureId[] =
  SOUND_DEPTH_FEATURES.map((f) => f.id);

export function getSoundDepthFeature(
  id: string,
): SoundDepthFeature | null {
  return SOUND_DEPTH_FEATURES.find((f) => f.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Sound inventories (authored tables of standard phonetic facts)      */
/* ------------------------------------------------------------------ */

export type ConsonantClassId =
  | "plosive"
  | "fricative"
  | "affricate"
  | "nasal"
  | "liquid"
  | "glide";

export interface ConsonantClass {
  id: ConsonantClassId;
  name: string;
  /** ARPABET consonants in this class. */
  sounds: readonly string[];
  /** Members produced with vocal-fold vibration. */
  voicedSounds: readonly string[];
  /** Members produced without vocal-fold vibration. */
  voicelessSounds: readonly string[];
  description: string;
  provenance: Provenance;
}

const INVENTORY_PROVENANCE: Provenance = {
  ...ORIGINAL_PROVENANCE,
  version: SOUND_DEPTH_VERSION,
  note: "Original authored table of standard phonetic facts (ARPABET symbols, articulation classes, vowel placements); no text or arrangement copied.",
};

function consonantClass(
  partial: Omit<ConsonantClass, "provenance">,
): ConsonantClass {
  return { ...partial, provenance: INVENTORY_PROVENANCE };
}

export const CONSONANT_CLASSES: readonly ConsonantClass[] = [
  consonantClass({
    id: "plosive",
    name: "Plosive",
    sounds: ["P", "B", "T", "D", "K", "G"],
    voicedSounds: ["B", "D", "G"],
    voicelessSounds: ["P", "T", "K"],
    description:
      "Stops: the airflow is closed off and released — lips (P, B), tongue tip (T, D), tongue back (K, G).",
  }),
  consonantClass({
    id: "fricative",
    name: "Fricative",
    sounds: ["F", "V", "TH", "DH", "S", "Z", "SH", "ZH", "HH"],
    voicedSounds: ["V", "DH", "Z", "ZH"],
    voicelessSounds: ["F", "TH", "S", "SH", "HH"],
    description:
      "Air forced through a narrow gap, making friction: F/V, TH/DH, S/Z, SH/ZH, and breathy HH.",
  }),
  consonantClass({
    id: "affricate",
    name: "Affricate",
    sounds: ["CH", "JH"],
    voicedSounds: ["JH"],
    voicelessSounds: ["CH"],
    description:
      "A stop released into friction as one sound: CH as in \"church\", JH as in \"judge\".",
  }),
  consonantClass({
    id: "nasal",
    name: "Nasal",
    sounds: ["M", "N", "NG"],
    voicedSounds: ["M", "N", "NG"],
    voicelessSounds: [],
    description:
      "Air resonating through the nose while the mouth is closed: M, N, and NG as in \"song\".",
  }),
  consonantClass({
    id: "liquid",
    name: "Liquid",
    sounds: ["L", "R"],
    voicedSounds: ["L", "R"],
    voicelessSounds: [],
    description:
      "Smooth, vowel-adjacent consonants L and R; R's realization varies widely by variety and performance.",
  }),
  consonantClass({
    id: "glide",
    name: "Glide",
    sounds: ["W", "Y"],
    voicedSounds: ["W", "Y"],
    voicelessSounds: [],
    description:
      "Semivowels W and Y, gliding into the vowel that follows them.",
  }),
];

export const CONSONANT_CLASS_IDS: readonly ConsonantClassId[] =
  CONSONANT_CLASSES.map((c) => c.id);

export function getConsonantClass(id: string): ConsonantClass | null {
  return CONSONANT_CLASSES.find((c) => c.id === id) ?? null;
}

const CLASS_OF_SOUND: ReadonlyMap<string, ConsonantClassId> = new Map(
  CONSONANT_CLASSES.flatMap((c) =>
    c.sounds.map((sound) => [sound, c.id] as const),
  ),
);

/** The consonant class of an ARPABET sound, or null for vowels/unknowns. */
export function consonantClassOfSound(
  sound: string,
): ConsonantClassId | null {
  return CLASS_OF_SOUND.get(sound.toUpperCase()) ?? null;
}

const VOICED_SOUNDS: ReadonlySet<string> = new Set(
  CONSONANT_CLASSES.flatMap((c) => c.voicedSounds),
);
const VOICELESS_SOUNDS: ReadonlySet<string> = new Set(
  CONSONANT_CLASSES.flatMap((c) => c.voicelessSounds),
);

/** True when the ARPABET consonant is voiced; false otherwise. */
export function isVoicedConsonant(sound: string): boolean {
  return VOICED_SOUNDS.has(sound.toUpperCase());
}

/** True when the ARPABET consonant is voiceless; false otherwise. */
export function isVoicelessConsonant(sound: string): boolean {
  return VOICELESS_SOUNDS.has(sound.toUpperCase());
}

/** The hiss-and-hush family counted by the sibilance reading. */
export const SIBILANT_SOUNDS: readonly string[] = [
  "S",
  "Z",
  "SH",
  "ZH",
  "CH",
  "JH",
];

const SIBILANT_SET: ReadonlySet<string> = new Set(SIBILANT_SOUNDS);

export function isSibilantSound(sound: string): boolean {
  return SIBILANT_SET.has(sound.toUpperCase());
}

export type VowelHeight = "high" | "mid" | "low";
export type VowelBackness = "front" | "central" | "back";

export interface SoundVowel {
  /** ARPABET vowel symbol. */
  sound: string;
  /** A plain example word carrying the vowel, authored for this table. */
  exampleWord: string;
  height: VowelHeight;
  backness: VowelBackness;
  /** True for the gliding vowels AW, AY, EY, OW, OY. */
  diphthong: boolean;
  provenance: Provenance;
}

function soundVowel(
  sound: string,
  exampleWord: string,
  height: VowelHeight,
  backness: VowelBackness,
  diphthong = false,
): SoundVowel {
  return {
    sound,
    exampleWord,
    height,
    backness,
    diphthong,
    provenance: INVENTORY_PROVENANCE,
  };
}

/**
 * The ARPABET vowel inventory with broad height/backness placements.
 * Placements are descriptive approximations for texture reading;
 * varieties of English realize several of these vowels differently
 * and some merge them, which a supplied pronunciation reflects.
 */
export const SOUND_VOWELS: readonly SoundVowel[] = [
  soundVowel("IY", "see", "high", "front"),
  soundVowel("IH", "sit", "high", "front"),
  soundVowel("EH", "set", "mid", "front"),
  soundVowel("AE", "sat", "low", "front"),
  soundVowel("AH", "sun", "mid", "central"),
  soundVowel("ER", "bird", "mid", "central"),
  soundVowel("AA", "father", "low", "back"),
  soundVowel("AO", "law", "mid", "back"),
  soundVowel("UH", "book", "high", "back"),
  soundVowel("UW", "moon", "high", "back"),
  soundVowel("EY", "day", "mid", "front", true),
  soundVowel("AY", "my", "low", "central", true),
  soundVowel("AW", "now", "low", "central", true),
  soundVowel("OW", "go", "mid", "back", true),
  soundVowel("OY", "boy", "mid", "back", true),
];

const VOWEL_BY_SOUND: ReadonlyMap<string, SoundVowel> = new Map(
  SOUND_VOWELS.map((v) => [v.sound, v]),
);

export function getSoundVowel(sound: string): SoundVowel | null {
  return VOWEL_BY_SOUND.get(sound.toUpperCase()) ?? null;
}

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

export interface SoundDepthLineInput {
  text: string;
  /** Speaker/voice label as the writer assigned it. */
  voice?: string;
  /** Section label as written, e.g. "Verse 1", "Hook". */
  section?: string;
  /** Stanza the line belongs to, when the caller tracks it. */
  stanzaIndex?: number;
}

/**
 * Returns ARPABET pronunciation(s) for a normalized word, or
 * undefined when unknown — the same shape the rhyme and prosody
 * modules use, so a dictionary provider can be passed straight
 * through.
 */
export type SoundDepthPronunciationLookup = (
  word: string,
) => string | readonly string[] | undefined;

export interface SoundDepthInput {
  lines: readonly (string | SoundDepthLineInput)[];
  /** Word -> ARPABET pronunciation(s), for callers holding a map. */
  pronunciations?: Readonly<Record<string, string | readonly string[]>>;
  /** Provider form; consulted before `pronunciations`. */
  pronunciationProvider?: SoundDepthPronunciationLookup;
  /**
   * Count grammatical words (the, and, of, pronouns, auxiliaries)
   * in every reading. Default false: sound patterning in verse and
   * rap is usually heard on content words, and function words
   * would otherwise dominate openings and vowels. Either way the
   * choice is reported in the notes.
   */
  includeFunctionWords?: boolean;
  /**
   * Words to leave out of every reading — for a name or coinage
   * whose sound the writer does not want counted.
   */
  excludedWords?: readonly string[];
  /**
   * Shortest run of words sharing a sound that counts as a chain.
   * Default 2; values below 2 are read as 2, since a single word
   * cannot repeat a sound with itself.
   */
  minChainLength?: number;
  /**
   * How many other counted words may sit between two words sharing
   * a sound before the chain breaks. Default 1 ("silver streets"
   * and "silver city streets" both chain; a longer gap does not).
   */
  maxChainGapWords?: number;
}

/** Lines as an input object, a bare line list, or one text block. */
export type SoundDepthTextInput =
  | string
  | readonly string[]
  | SoundDepthInput;

/**
 * Grammatical words set aside by default (see includeFunctionWords).
 * An authored starting list, not a claim about where stress or
 * sound patterning can fall in performance.
 */
export const SOUND_DEPTH_FUNCTION_WORDS: readonly string[] = [
  "a", "an", "the", "and", "or", "but", "nor", "so", "yet", "for",
  "of", "to", "in", "on", "at", "by", "with", "from", "as", "if",
  "than", "that", "it", "its", "is", "are", "was", "were", "be",
  "been", "am", "do", "does", "did", "have", "has", "had", "will",
  "would", "can", "could", "may", "might", "must", "shall", "should",
  "i", "you", "he", "she", "we", "they", "me", "him", "her", "us",
  "them", "my", "your", "his", "our", "their", "not", "no", "there",
  "this", "these", "those", "then", "when", "where", "who", "what",
];

const FUNCTION_WORD_SET: ReadonlySet<string> = new Set(
  SOUND_DEPTH_FUNCTION_WORDS,
);

/* ------------------------------------------------------------------ */
/* Word normalization and spelling-to-sound estimation                 */
/* ------------------------------------------------------------------ */

/**
 * Lowercase a word, fold accents to plain letters, and strip a
 * trailing possessive and edge apostrophes: "Knight's" -> "knight",
 * "café" -> "cafe". Internal apostrophes are removed ("don't" ->
 * "dont") so the spelling rules see one letter run.
 */
export function normalizeSoundWord(word: string): string {
  return word
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/’/g, "'")
    .replace(/'s$/, "")
    .replace(/'/g, "")
    .replace(/^[^a-z]+|[^a-z]+$/g, "");
}

/**
 * Whole-word spelling readings for common irregulars the grapheme
 * rules would otherwise misread. Authored starting stock: a word
 * not listed here is read by rule, and a supplied pronunciation
 * always supersedes both.
 */
const SPELLING_EXCEPTIONS: Readonly<Record<string, readonly string[]>> = {
  the: ["DH", "AH"],
  a: ["AH"],
  an: ["AE", "N"],
  of: ["AH", "V"],
  to: ["T", "UW"],
  do: ["D", "UW"],
  who: ["HH", "UW"],
  whom: ["HH", "UW", "M"],
  whose: ["HH", "UW", "Z"],
  whole: ["HH", "OW", "L"],
  one: ["W", "AH", "N"],
  once: ["W", "AH", "N", "S"],
  eye: ["AY"],
  are: ["AA", "R"],
  were: ["W", "ER"],
  there: ["DH", "EH", "R"],
  where: ["W", "EH", "R"],
  their: ["DH", "EH", "R"],
  they: ["DH", "EY"],
  them: ["DH", "EH", "M"],
  then: ["DH", "EH", "N"],
  than: ["DH", "AE", "N"],
  this: ["DH", "IH", "S"],
  that: ["DH", "AE", "T"],
  with: ["W", "IH", "DH"],
  both: ["B", "OW", "TH"],
  only: ["OW", "N", "L", "IY"],
  over: ["OW", "V", "ER"],
  open: ["OW", "P", "AH", "N"],
  ocean: ["OW", "SH", "AH", "N"],
  sugar: ["SH", "UH", "G", "ER"],
  sure: ["SH", "UH", "R"],
  island: ["AY", "L", "AH", "N", "D"],
  aisle: ["AY", "L"],
  hour: ["AW", "ER"],
  honest: ["AA", "N", "AH", "S", "T"],
  heir: ["EH", "R"],
  honor: ["AA", "N", "ER"],
  could: ["K", "UH", "D"],
  should: ["SH", "UH", "D"],
  would: ["W", "UH", "D"],
  two: ["T", "UW"],
  sword: ["S", "AO", "R", "D"],
  answer: ["AE", "N", "S", "ER"],
  busy: ["B", "IH", "Z", "IY"],
  bury: ["B", "EH", "R", "IY"],
  woman: ["W", "UH", "M", "AH", "N"],
  women: ["W", "IH", "M", "AH", "N"],
  said: ["S", "EH", "D"],
  says: ["S", "EH", "Z"],
  again: ["AH", "G", "EH", "N"],
  against: ["AH", "G", "EH", "N", "S", "T"],
  heart: ["HH", "AA", "R", "T"],
  heard: ["HH", "ER", "D"],
  earth: ["ER", "TH"],
  learn: ["L", "ER", "N"],
  early: ["ER", "L", "IY"],
  great: ["G", "R", "EY", "T"],
  break: ["B", "R", "EY", "K"],
  steak: ["S", "T", "EY", "K"],
  though: ["DH", "OW"],
  through: ["TH", "R", "UW"],
  dough: ["D", "OW"],
  enough: ["IH", "N", "AH", "F"],
  laugh: ["L", "AE", "F"],
  tough: ["T", "AH", "F"],
  rough: ["R", "AH", "F"],
  cough: ["K", "AO", "F"],
  build: ["B", "IH", "L", "D"],
  choir: ["K", "W", "AY", "R"],
  quay: ["K", "IY"],
  queue: ["K", "Y", "UW"],
  rhythm: ["R", "IH", "DH", "AH", "M"],
  colonel: ["K", "ER", "N", "AH", "L"],
  gauge: ["G", "EY", "JH"],
  debris: ["D", "AH", "B", "R", "IY"],
  genre: ["ZH", "AA", "N", "R", "AH"],
  machine: ["M", "AH", "SH", "IY", "N"],
  chic: ["SH", "IY", "K"],
  chef: ["SH", "EH", "F"],
  champagne: ["SH", "AE", "M", "P", "EY", "N"],
  brochure: ["B", "R", "OW", "SH", "UH", "R"],
  ache: ["EY", "K"],
  echo: ["EH", "K", "OW"],
  scheme: ["S", "K", "IY", "M"],
  chorus: ["K", "AO", "R", "AH", "S"],
  character: ["K", "EH", "R", "AH", "K", "T", "ER"],
  chaos: ["K", "EY", "AA", "S"],
  stomach: ["S", "T", "AH", "M", "AH", "K"],
  technique: ["T", "EH", "K", "N", "IY", "K"],
  shoe: ["SH", "UW"],
  key: ["K", "IY"],
  obey: ["OW", "B", "EY"],
  his: ["HH", "IH", "Z"],
  has: ["HH", "AE", "Z"],
  is: ["IH", "Z"],
  as: ["AE", "Z"],
  was: ["W", "AH", "Z"],
  love: ["L", "AH", "V"],
  come: ["K", "AH", "M"],
  some: ["S", "AH", "M"],
  none: ["N", "AH", "N"],
  done: ["D", "AH", "N"],
  move: ["M", "UW", "V"],
  prove: ["P", "R", "UW", "V"],
  soul: ["S", "OW", "L"],
  soup: ["S", "UW", "P"],
  group: ["G", "R", "UW", "P"],
  you: ["Y", "UW"],
  young: ["Y", "AH", "NG"],
  country: ["K", "AH", "N", "T", "R", "IY"],
  double: ["D", "AH", "B", "AH", "L"],
  touch: ["T", "AH", "CH"],
  cow: ["K", "AW"],
  how: ["HH", "AW"],
  now: ["N", "AW"],
  vow: ["V", "AW"],
  plow: ["P", "L", "AW"],
  own: ["OW", "N"],
  known: ["N", "OW", "N"],
  grown: ["G", "R", "OW", "N"],
  shown: ["SH", "OW", "N"],
  blown: ["B", "L", "OW", "N"],
  thrown: ["TH", "R", "OW", "N"],
  flown: ["F", "L", "OW", "N"],
  father: ["F", "AA", "DH", "ER"],
  mother: ["M", "AH", "DH", "ER"],
  brother: ["B", "R", "AH", "DH", "ER"],
  other: ["AH", "DH", "ER"],
  another: ["AH", "N", "AH", "DH", "ER"],
  month: ["M", "AH", "N", "TH"],
  above: ["AH", "B", "AH", "V"],
  dove: ["D", "AH", "V"],
  glove: ["G", "L", "AH", "V"],
  gloves: ["G", "L", "AH", "V", "Z"],
  loves: ["L", "AH", "V", "Z"],
  loved: ["L", "AH", "V", "D"],
  shove: ["SH", "AH", "V"],
  height: ["HH", "AY", "T"],
  lion: ["L", "AY", "AH", "N"],
  nothing: ["N", "AH", "TH", "IH", "NG"],
};

/** Words where "ea" reads EH rather than IY. */
const EA_SHORT_WORDS: ReadonlySet<string> = new Set([
  "head", "bread", "dead", "dread", "breath", "death", "health",
  "wealth", "ready", "heavy", "heaven", "leather", "weather",
  "feather", "meadow", "sweat", "threat", "instead", "spread",
  "thread", "tread", "weapon", "jealous", "pleasure", "measure",
  "treasure", "leisure",
]);

/** Words where "oo" reads UH rather than UW. */
const OO_SHORT_WORDS: ReadonlySet<string> = new Set([
  "book", "look", "took", "cook", "good", "wood", "foot", "stood",
  "wool", "hood", "brook", "crook", "shook", "understood",
]);

/** Words where g before e/i/y stays G. */
const HARD_G_WORDS: ReadonlySet<string> = new Set([
  "get", "give", "gift", "girl", "gig", "gear", "gill", "gird",
  "gild", "begin", "begins", "together", "forget", "target",
  "finger", "anger", "hunger", "longer", "stronger", "younger",
]);

/** Words where medial "th" between vowels stays TH. */
const MEDIAL_TH_WORDS: ReadonlySet<string> = new Set([
  "author", "method", "ether", "cathedral", "ethics", "anthem",
]);

/** Words where "ng" carries a following G sound. */
const NG_G_WORDS: ReadonlySet<string> = new Set([
  "finger", "anger", "hunger", "longer", "stronger", "younger",
  "english", "single", "angle", "jungle", "tangle", "mingle",
]);

const VOWEL_LETTERS = "aeiou";

function isVowelLetter(ch: string | undefined): boolean {
  return ch !== undefined && VOWEL_LETTERS.includes(ch);
}

/** Letters before which c and g soften (city, gentle). */
function isSoftContext(ch: string | undefined): boolean {
  return ch === "e" || ch === "i" || ch === "y";
}

const LONG_VOWEL_OF: Readonly<Record<string, string>> = {
  a: "EY",
  e: "IY",
  i: "AY",
  o: "OW",
  u: "UW",
  y: "AY",
};

const SHORT_VOWEL_OF: Readonly<Record<string, string>> = {
  a: "AE",
  e: "EH",
  i: "IH",
  o: "AA",
  u: "AH",
};

/**
 * Estimate a normalized word's sounds from its spelling, as ARPABET
 * symbols. Longest-match grapheme rules: silent initial letters
 * (knight, write), digraphs (sh, ch, th, ph, wh, ck, ng, qu),
 * vowel teams (ee, ai, oa, ou, oi, au and kin), r-colored vowels
 * (ar, er, ir, ur, or), magic-e lengthening (late, hoping, hoped),
 * syllabic -le (table), and -ed/-es/final-s voicing. This is an
 * authored approximation of one common reading; dialect forms,
 * names, and irregular spellings can differ from any given
 * performance, which is why every spelling-read word is labeled
 * estimated wherever it surfaces.
 */
export function estimateSpellingSounds(word: string): string[] {
  const w = normalizeSoundWord(word);
  if (w === "") return [];
  const exception = SPELLING_EXCEPTIONS[w];
  if (exception) return [...exception];

  const sounds: string[] = [];
  const hasVowel = () => sounds.some((s) => ARPABET_VOWELS.has(s));
  const prevSound = () => sounds[sounds.length - 1];
  let i = 0;

  while (i < w.length) {
    const rest = w.slice(i);
    const ch = w[i];
    const next = w[i + 1];

    // Silent initial letters.
    if (i === 0) {
      if (rest.startsWith("kn") || rest.startsWith("gn")) {
        sounds.push("N");
        i += 2;
        continue;
      }
      if (rest.startsWith("wr")) {
        sounds.push("R");
        i += 2;
        continue;
      }
      if (rest.startsWith("ps")) {
        sounds.push("S");
        i += 2;
        continue;
      }
      if (rest.startsWith("pn") || rest.startsWith("mn")) {
        sounds.push("N");
        i += 2;
        continue;
      }
    }

    // Consonant digraphs and trigraphs.
    if (rest.startsWith("tch")) {
      sounds.push("CH");
      i += 3;
      continue;
    }
    if (rest.startsWith("dge")) {
      sounds.push("JH");
      i += 3;
      continue;
    }
    if (rest.startsWith("sch")) {
      sounds.push("S", "K");
      i += 3;
      continue;
    }
    if (rest.startsWith("chr")) {
      sounds.push("K");
      i += 2;
      continue;
    }
    if (rest.startsWith("ch")) {
      sounds.push("CH");
      i += 2;
      continue;
    }
    if (rest.startsWith("sh")) {
      sounds.push("SH");
      i += 2;
      continue;
    }
    if (rest.startsWith("th")) {
      const medialVoiced =
        i > 0 &&
        isVowelLetter(w[i - 1]) &&
        isVowelLetter(w[i + 2]) &&
        !MEDIAL_TH_WORDS.has(w);
      sounds.push(medialVoiced ? "DH" : "TH");
      i += 2;
      continue;
    }
    if (rest.startsWith("ph")) {
      sounds.push("F");
      i += 2;
      continue;
    }
    if (rest.startsWith("wh")) {
      sounds.push("W");
      i += 2;
      continue;
    }
    if (rest.startsWith("gh")) {
      if (i === 0) sounds.push("G");
      // Elsewhere gh is silent in the common reading (night,
      // though, weight); the F-reading words are whole-word
      // exceptions above.
      i += 2;
      continue;
    }
    if (rest.startsWith("ck")) {
      sounds.push("K");
      i += 2;
      continue;
    }
    if (rest === "que") {
      sounds.push("K");
      i += 3;
      continue;
    }
    if (rest.startsWith("qu")) {
      sounds.push("K", "W");
      i += 2;
      continue;
    }
    if (rest === "gue") {
      sounds.push("G");
      i += 3;
      continue;
    }
    if (ch === "g" && next === "u" && isVowelLetter(w[i + 2])) {
      // guard, guess, guide: the u is silent after g.
      sounds.push("G");
      i += 2;
      continue;
    }
    if (rest.startsWith("ng")) {
      sounds.push("NG");
      if (NG_G_WORDS.has(w) || w[i + 2] === "l") sounds.push("G");
      i += 2;
      continue;
    }
    if (ch === "s" && next === "c" && isSoftContext(w[i + 2])) {
      sounds.push("S");
      i += 2;
      continue;
    }
    if (rest.startsWith("cc")) {
      if (isSoftContext(w[i + 2])) sounds.push("K", "S");
      else sounds.push("K");
      i += 2;
      continue;
    }
    if (rest === "mb") {
      // Final -mb: lamb, climb, thumb.
      sounds.push("M");
      i += 2;
      continue;
    }
    if (rest === "mn") {
      // Final -mn: hymn, autumn, damn.
      sounds.push("M");
      i += 2;
      continue;
    }
    if (rest === "le" && i > 0 && !isVowelLetter(w[i - 1])) {
      // Syllabic -le: table, little, apple.
      sounds.push("AH", "L");
      i += 2;
      continue;
    }

    // -ed and -es endings, once a vowel has been read.
    if (rest === "ed" && hasVowel()) {
      const prev = prevSound();
      if (prev === "T" || prev === "D") sounds.push("IH", "D");
      else if (prev !== undefined && VOICELESS_SOUNDS.has(prev)) {
        sounds.push("T");
      } else sounds.push("D");
      i += 2;
      continue;
    }
    if (rest === "es" && hasVowel()) {
      const prev = prevSound();
      if (prev !== undefined && SIBILANT_SET.has(prev)) {
        sounds.push("IH", "Z");
      } else if (prev !== undefined && VOICELESS_SOUNDS.has(prev)) {
        sounds.push("S");
      } else sounds.push("Z");
      i += 2;
      continue;
    }

    // Vowel teams and r-colored vowels.
    if (isVowelLetter(ch) || ch === "y") {
      const team = readVowelTeam(w, i, sounds);
      if (team) {
        sounds.push(...team.sounds);
        i += team.length;
        continue;
      }
    }

    // Single vowel letters (and vocalic y).
    if (isVowelLetter(ch)) {
      if (ch === "e" && i === w.length - 1 && hasVowel()) {
        // Silent final e (late, hope); the lengthening was read
        // at the vowel before the consonant.
        i += 1;
        continue;
      }
      if (ch === "e" && i === w.length - 1) {
        // be, he, we, she: the e is the vowel.
        sounds.push("IY");
        i += 1;
        continue;
      }
      if (ch === "a" && i === w.length - 1) {
        sounds.push("AH");
        i += 1;
        continue;
      }
      if (ch === "o" && i === w.length - 1) {
        sounds.push("OW");
        i += 1;
        continue;
      }
      if (ch === "i" && i === w.length - 1) {
        sounds.push(w.length <= 2 ? "AY" : "IY");
        i += 1;
        continue;
      }
      if (
        ch === "a" &&
        w.slice(i + 1, i + 3) === "ti" &&
        isVowelLetter(w[i + 3])
      ) {
        // nation, station, patient.
        sounds.push("EY");
        i += 1;
        continue;
      }
      // Magic-e lengthening: vowel + one consonant + final e,
      // -es, -ed, or -ing (late, makes, hoped, hoping). A doubled
      // consonant blocks it (hopped, hopping stay short).
      const after = w[i + 2];
      const magicTail =
        after === "e" &&
        (i + 3 === w.length ||
          w.slice(i + 2) === "es" ||
          w.slice(i + 2) === "ed");
      const ingTail = w.slice(i + 2) === "ing";
      const leTail = w.slice(i + 2) === "le";
      if (
        next !== undefined &&
        !isVowelLetter(next) &&
        next !== "y" &&
        w[i + 2] !== next &&
        (magicTail || ingTail || leTail)
      ) {
        if (ch === "u") {
          const prev = prevSound();
          if (
            prev !== undefined &&
            !["R", "L", "CH", "JH", "SH"].includes(prev)
          ) {
            sounds.push("Y");
          }
          sounds.push("UW");
        } else {
          sounds.push(LONG_VOWEL_OF[ch]);
        }
        i += 1;
        continue;
      }
      if (ch === "a" && prevSound() === "W") {
        sounds.push("AO");
      } else if (
        ch === "o" &&
        (next === "f" ||
          w.slice(i + 1, i + 3) === "ng" ||
          w.slice(i + 1, i + 3) === "th" ||
          w.slice(i + 1, i + 3) === "ss")
      ) {
        // soft, long, song, cloth, loss: o reads AO here.
        sounds.push("AO");
      } else {
        sounds.push(SHORT_VOWEL_OF[ch]);
      }
      i += 1;
      continue;
    }
    if (ch === "y") {
      if (i === 0 || isVowelLetter(next)) {
        sounds.push("Y");
      } else if (i === w.length - 1) {
        // sky, my, fly carry AY; happy, valley carry IY after an
        // earlier vowel.
        sounds.push(hasVowel() ? "IY" : "AY");
      } else {
        sounds.push("IH");
      }
      i += 1;
      continue;
    }

    // Single consonant letters.
    let sound: string | null = null;
    switch (ch) {
      case "b": sound = "B"; break;
      case "d": sound = "D"; break;
      case "f": sound = "F"; break;
      case "h": sound = "HH"; break;
      case "j": sound = "JH"; break;
      case "k": sound = "K"; break;
      case "l": sound = "L"; break;
      case "m": sound = "M"; break;
      case "p": sound = "P"; break;
      case "r": sound = "R"; break;
      case "t":
        if (rest.startsWith("tion")) {
          // nation, station read SH AH N; question, after S, CH AH N.
          sounds.push(prevSound() === "S" ? "CH" : "SH", "AH", "N");
          i += 4;
          continue;
        }
        if (next === "i" && isVowelLetter(w[i + 2])) {
          // nation, patient, initial: ti before a vowel reads SH.
          sounds.push("SH");
          i += 2;
          continue;
        }
        sound = "T";
        break;
      case "v": sound = "V"; break;
      case "w": sound = "W"; break;
      case "z": sound = "Z"; break;
      case "x":
        if (i === 0) sounds.push("Z");
        else sounds.push("K", "S");
        i += 1;
        continue;
      case "c":
        sound = isSoftContext(next) ? "S" : "K";
        break;
      case "g":
        sound =
          isSoftContext(next) && !HARD_G_WORDS.has(w)
            ? "JH"
            : "G";
        break;
      case "n":
        sound = next === "k" || next === "g" ? "NG" : "N";
        break;
      case "s": {
        if (i === w.length - 1 && hasVowel()) {
          const prev = prevSound();
          if (prev !== undefined && VOICELESS_SOUNDS.has(prev)) {
            sound = "S";
          } else if (
            prev !== undefined &&
            ARPABET_VOWELS.has(prev) &&
            isVowelLetter(w[i - 1]) &&
            !(w[i - 1] === "e" && isVowelLetter(w[i - 2]))
          ) {
            // bus, gas, this, yes: final s after a vowel letter.
            sound = "S";
          } else {
            sound = "Z";
          }
        } else if (
          i > 0 &&
          isVowelLetter(w[i - 1]) &&
          isVowelLetter(next)
        ) {
          // music, rose, easy: s between vowel letters reads Z.
          sound = "Z";
        } else {
          sound = "S";
        }
        break;
      }
      default:
        sound = null;
    }
    if (sound !== null) sounds.push(sound);
    i += 1;
    // A doubled consonant letter reads as one sound (little,
    // glass, summer); cc and the digraphs were handled above.
    if (next === ch && !"aeiouy".includes(ch)) i += 1;
  }
  return sounds;
}

/**
 * Vowel-team reading at position i, or null when the letters there
 * are a single vowel. `sounds` holds what has been read so far
 * (the final-ey rule needs to know whether a vowel came before).
 */
function readVowelTeam(
  w: string,
  i: number,
  sounds: readonly string[],
): { sounds: string[]; length: number } | null {
  const rest = w.slice(i);
  const after = (n: number) => w[i + n];

  if (rest.startsWith("eigh")) return { sounds: ["EY"], length: 4 };
  if (rest.startsWith("augh")) return { sounds: ["AO"], length: 4 };
  if (rest.startsWith("ough")) return { sounds: ["AO"], length: 4 };
  if (rest.startsWith("igh")) return { sounds: ["AY"], length: 3 };
  if (rest.startsWith("air")) return { sounds: ["EH", "R"], length: 3 };
  if (rest.startsWith("eer")) return { sounds: ["IY", "R"], length: 3 };
  if (rest.startsWith("ear")) {
    // near, dearly read IY R; heard, earth, learn are whole-word
    // exceptions, and ear before another consonant leans ER.
    const tail = after(3);
    if (
      tail === undefined ||
      isVowelLetter(tail) ||
      tail === "y" ||
      (tail === "l" &&
        (isVowelLetter(after(4)) || after(4) === "y"))
    ) {
      return { sounds: ["IY", "R"], length: 3 };
    }
    return { sounds: ["ER"], length: 3 };
  }
  if (rest === "ere") return { sounds: ["IY", "R"], length: 3 };
  if (rest === "ire") return { sounds: ["AY", "R"], length: 3 };
  if (rest === "ore") return { sounds: ["AO", "R"], length: 3 };
  if (rest === "ure") return { sounds: ["UH", "R"], length: 3 };
  if (rest === "are") return { sounds: ["EH", "R"], length: 3 };

  const two = rest.slice(0, 2);
  switch (two) {
    case "ee":
      return { sounds: ["IY"], length: 2 };
    case "ea":
      return {
        sounds: [EA_SHORT_WORDS.has(w) ? "EH" : "IY"],
        length: 2,
      };
    case "ai":
    case "ay":
      return { sounds: ["EY"], length: 2 };
    case "ei":
      // receive, ceiling: ei after c reads IY.
      return {
        sounds: [w[i - 1] === "c" ? "IY" : "EY"],
        length: 2,
      };
    case "ey": {
      if (i + 2 === w.length && sounds.some((s) => ARPABET_VOWELS.has(s))) {
        // valley, honey, journey: final -ey after an earlier vowel.
        return { sounds: ["IY"], length: 2 };
      }
      return { sounds: ["EY"], length: 2 };
    }
    case "ie":
      return {
        sounds: [i + 2 === w.length ? "AY" : "IY"],
        length: 2,
      };
    case "oa":
    case "oe":
      return { sounds: ["OW"], length: 2 };
    case "oo":
      return {
        sounds: [OO_SHORT_WORDS.has(w) ? "UH" : "UW"],
        length: 2,
      };
    case "ou":
      return { sounds: ["AW"], length: 2 };
    case "ow": {
      if (i + 2 === w.length) return { sounds: ["OW"], length: 2 };
      if (after(2) === "n" && i + 3 === w.length) {
        // down, town, brown; own/known/grown are exceptions.
        return { sounds: ["AW"], length: 2 };
      }
      return { sounds: ["AW"], length: 2 };
    }
    case "oi":
    case "oy":
      return { sounds: ["OY"], length: 2 };
    case "au":
    case "aw":
      return { sounds: ["AO"], length: 2 };
    case "eu":
    case "ew":
    case "ue":
    case "ui":
      return { sounds: ["UW"], length: 2 };
    case "uy":
      return { sounds: ["AY"], length: 2 };
    case "io": {
      const prev = sounds[sounds.length - 1];
      if (
        after(2) === "n" &&
        i + 3 === w.length &&
        (prev === "SH" ||
          prev === "ZH" ||
          prev === "CH" ||
          prev === "JH" ||
          prev === "Z")
      ) {
        // nation, vision, question: -ion reads AH N.
        return { sounds: ["AH"], length: 2 };
      }
      return null;
    }
    case "ar": {
      if (isVowelLetter(after(2)) || after(2) === "y") {
        // carry, parent: the a is read, r follows by rule.
        return { sounds: ["AE"], length: 1 };
      }
      const prev = sounds[sounds.length - 1];
      return {
        sounds: [prev === "W" ? "AO" : "AA", "R"],
        length: 2,
      };
    }
    case "er": {
      if (isVowelLetter(after(2))) {
        return { sounds: ["EH"], length: 1 };
      }
      return { sounds: ["ER"], length: 2 };
    }
    case "ir": {
      if (isVowelLetter(after(2))) {
        return { sounds: ["IH"], length: 1 };
      }
      return { sounds: ["ER"], length: 2 };
    }
    case "ur": {
      if (isVowelLetter(after(2))) {
        return { sounds: ["UH"], length: 1 };
      }
      return { sounds: ["ER"], length: 2 };
    }
    case "or": {
      if (isVowelLetter(after(2))) {
        return { sounds: ["AO"], length: 1 };
      }
      const prev = sounds[sounds.length - 1];
      if (prev === "W") return { sounds: ["ER"], length: 2 };
      if (
        i + 2 === w.length &&
        sounds.some((s) => ARPABET_VOWELS.has(s))
      ) {
        // author, doctor, color: unstressed final -or.
        return { sounds: ["ER"], length: 2 };
      }
      return { sounds: ["AO", "R"], length: 2 };
    }
    case "al": {
      const tail = after(2);
      if (tail === "k") {
        // walk, talk, chalk: the l is silent.
        return { sounds: ["AO"], length: 2 };
      }
      if (tail === "m") {
        // calm, palm: the l is silent.
        return { sounds: ["AO"], length: 2 };
      }
      if (tail === "f") {
        // half, calf.
        return { sounds: ["AE"], length: 2 };
      }
      if (tail === "l") {
        // valley, alley: doubled l keeps the a short.
        return null;
      }
      if (tail === undefined || !isVowelLetter(tail)) {
        // all, call, also: a reads AO, l follows by rule.
        return { sounds: ["AO"], length: 1 };
      }
      return null;
    }
    case "ol": {
      if (after(2) === "d") {
        // old, cold, hold: the o reads OW, l follows by rule.
        return { sounds: ["OW"], length: 1 };
      }
      return null;
    }
    case "in": {
      if (after(2) === "d" && !isVowelLetter(after(3))) {
        // kind, mind, find: the i reads AY, nd follows by rule.
        return { sounds: ["AY"], length: 1 };
      }
      return null;
    }
    case "il": {
      if (after(2) === "d" && i + 3 === w.length) {
        // wild, mild, child.
        return { sounds: ["AY"], length: 1 };
      }
      return null;
    }
    default:
      return null;
  }
}

/* ------------------------------------------------------------------ */
/* Word readings                                                       */
/* ------------------------------------------------------------------ */

export type SoundWordSource = "pronunciation" | "spelling";

export interface SoundWordReading {
  /** Normalized word the reading is for. */
  word: string;
  /** ARPABET sounds in order. */
  sounds: readonly string[];
  /**
   * Opening sound cluster, space-joined ("S T R"), the first vowel
   * for vowel-opening words ("AE"), or "" when no sound was read.
   */
  onset: string;
  onsetKind: "consonant" | "vowel" | "none";
  /**
   * The sound alliteration groups by: the first onset consonant, or
   * the opening vowel. Null when no sound was read.
   */
  initialSound: string | null;
  /**
   * The vowel assonance groups by: the primary-stressed vowel of a
   * supplied pronunciation, else the first vowel sound read.
   */
  primaryVowel: string | null;
  /** Every vowel sound in order, one per syllable nucleus. */
  vowels: readonly string[];
  /** Every consonant sound in order. */
  consonants: readonly string[];
  /** Closing consonant, or null when the word ends on a vowel. */
  finalConsonant: string | null;
  /** Last sound of the word, or null when none was read. */
  finalSound: string | null;
  /** Vowel count; a syllable estimate when spelling was read. */
  syllables: number;
  source: SoundWordSource;
  /** True when sounds were estimated from spelling. */
  estimated: boolean;
}

function readingFromSounds(
  word: string,
  sounds: readonly string[],
  source: SoundWordSource,
  primaryVowel: string | null,
): SoundWordReading {
  const vowels = sounds.filter((s) => ARPABET_VOWELS.has(s));
  const consonants = sounds.filter((s) => ARPABET_CONSONANTS.has(s));
  const onsetSounds: string[] = [];
  for (const sound of sounds) {
    if (ARPABET_VOWELS.has(sound)) break;
    onsetSounds.push(sound);
  }
  const onsetKind: SoundWordReading["onsetKind"] =
    sounds.length === 0
      ? "none"
      : onsetSounds.length > 0
        ? "consonant"
        : "vowel";
  const initialSound =
    sounds.length === 0
      ? null
      : onsetSounds.length > 0
        ? onsetSounds[0]
        : sounds[0];
  const finalSound =
    sounds.length > 0 ? sounds[sounds.length - 1] : null;
  return {
    word,
    sounds: [...sounds],
    onset:
      onsetKind === "consonant"
        ? onsetSounds.join(" ")
        : onsetKind === "vowel"
          ? sounds[0]
          : "",
    onsetKind,
    initialSound,
    primaryVowel: primaryVowel ?? (vowels.length > 0 ? vowels[0] : null),
    vowels,
    consonants,
    finalConsonant:
      finalSound !== null && ARPABET_CONSONANTS.has(finalSound)
        ? finalSound
        : null,
    finalSound,
    syllables: vowels.length,
    source,
    estimated: source === "spelling",
  };
}

function readingFromPronunciation(
  word: string,
  pron: Pronunciation,
): SoundWordReading {
  const sounds = pron.phonemes.map((p) => p.base);
  let primaryVowel: string | null = null;
  let firstVowel: string | null = null;
  for (const phoneme of pron.phonemes) {
    if (!phoneme.isVowel) continue;
    if (firstVowel === null) firstVowel = phoneme.base;
    if (phoneme.stress === 1) {
      primaryVowel = phoneme.base;
      break;
    }
  }
  return readingFromSounds(
    word,
    sounds,
    "pronunciation",
    primaryVowel ?? firstVowel,
  );
}

/**
 * Read one word's sounds. A supplied ARPABET pronunciation that
 * parses is read as supplied (primary vowel = stressed vowel);
 * anything else falls back to the spelling estimate, labeled
 * estimated. Nothing is guessed silently: the source field says
 * which reading this is.
 */
export function readWordSounds(
  word: string,
  pronunciation?: string,
): SoundWordReading {
  const normalized = normalizeSoundWord(word);
  if (pronunciation !== undefined) {
    const pron = parsePronunciation(pronunciation);
    if (pron) return readingFromPronunciation(normalized, pron);
  }
  return readingFromSounds(
    normalized,
    estimateSpellingSounds(normalized),
    "spelling",
    null,
  );
}

/** The spelling-estimated reading of one word, ignoring pronunciations. */
export function estimateWordSounds(word: string): SoundWordReading {
  return readWordSounds(word);
}

/* ------------------------------------------------------------------ */
/* Parsing (shared by every reading)                                   */
/* ------------------------------------------------------------------ */

const TOKEN_PATTERN = /[A-Za-zÀ-ÖØ-öø-ÿ']+/g;

interface CountedWord {
  word: string;
  text: string;
  lineIndex: number;
  /** Position among all words in the line. */
  wordIndex: number;
  /** Position among counted words in the line; -1 when not counted. */
  countedIndex: number;
  voice: string | null;
  section: string | null;
  stanzaIndex: number;
  isFunctionWord: boolean;
  reading: SoundWordReading;
}

interface ParsedLine {
  lineIndex: number;
  text: string;
  blank: boolean;
  voice: string | null;
  section: string | null;
  stanzaIndex: number;
  words: CountedWord[];
  counted: CountedWord[];
}

interface ResolvedOptions {
  includeFunctionWords: boolean;
  minChainLength: number;
  maxChainGapWords: number;
}

interface ParsedInput {
  lines: ParsedLine[];
  writtenLines: ParsedLine[];
  countedWords: CountedWord[];
  wordCount: number;
  functionWordCount: number;
  excludedWordCount: number;
  estimatedCountedWordCount: number;
  pronunciationCountedWordCount: number;
  alternatePronunciationWordCount: number;
  invalidPronunciationWords: string[];
  options: ResolvedOptions;
  notes: string[];
}

function resolveInput(
  input: SoundDepthTextInput,
): SoundDepthInput {
  if (typeof input === "string") return { lines: input.split("\n") };
  if (Array.isArray(input)) return { lines: input as readonly string[] };
  return input as SoundDepthInput;
}

function parseInput(rawInput: SoundDepthTextInput): ParsedInput {
  const input = resolveInput(rawInput);
  const options: ResolvedOptions = {
    includeFunctionWords: input.includeFunctionWords === true,
    minChainLength:
      typeof input.minChainLength === "number" &&
      Number.isFinite(input.minChainLength)
        ? Math.max(2, Math.floor(input.minChainLength))
        : 2,
    maxChainGapWords:
      typeof input.maxChainGapWords === "number" &&
      Number.isFinite(input.maxChainGapWords)
        ? Math.max(0, Math.floor(input.maxChainGapWords))
        : 1,
  };
  const excluded = new Set(
    (input.excludedWords ?? [])
      .map((word) => normalizeSoundWord(word))
      .filter((word) => word !== ""),
  );

  const readingCache = new Map<string, SoundWordReading>();
  const invalidPronunciations = new Set<string>();
  let alternatePronunciationWordCount = 0;

  const readingFor = (word: string): SoundWordReading => {
    const cached = readingCache.get(word);
    if (cached !== undefined) return cached;
    const raw =
      input.pronunciationProvider?.(word) ?? input.pronunciations?.[word];
    const raws =
      raw === undefined ? [] : typeof raw === "string" ? [raw] : raw;
    const readings: SoundWordReading[] = [];
    for (const entry of raws) {
      const pron = parsePronunciation(entry);
      if (!pron) {
        invalidPronunciations.add(word);
        continue;
      }
      readings.push(readingFromPronunciation(word, pron));
    }
    let reading: SoundWordReading;
    if (readings.length > 0) {
      reading = readings[0];
      const differs = readings
        .slice(1)
        .some(
          (other) =>
            other.initialSound !== reading.initialSound ||
            other.primaryVowel !== reading.primaryVowel ||
            other.sounds.join(" ") !== reading.sounds.join(" "),
        );
      if (differs) alternatePronunciationWordCount += 1;
    } else {
      reading = readingFromSounds(
        word,
        estimateSpellingSounds(word),
        "spelling",
        null,
      );
    }
    readingCache.set(word, reading);
    return reading;
  };

  let inferredStanza = 0;
  let previousBlank = false;
  let wordCount = 0;
  let functionWordCount = 0;
  let excludedWordCount = 0;

  const lines: ParsedLine[] = input.lines.map((entry, lineIndex) => {
    const line: SoundDepthLineInput =
      typeof entry === "string" ? { text: entry } : entry;
    const words: CountedWord[] = [];
    const counted: CountedWord[] = [];
    for (const match of line.text.matchAll(TOKEN_PATTERN)) {
      const word = normalizeSoundWord(match[0]);
      if (word === "") continue;
      const isFunctionWord = FUNCTION_WORD_SET.has(word);
      const isExcluded = excluded.has(word);
      const isCounted =
        !isExcluded &&
        (options.includeFunctionWords || !isFunctionWord);
      const token: CountedWord = {
        word,
        text: match[0],
        lineIndex,
        wordIndex: words.length,
        countedIndex: isCounted ? counted.length : -1,
        voice: line.voice?.trim() || null,
        section: line.section?.trim() || null,
        stanzaIndex:
          typeof line.stanzaIndex === "number" &&
          Number.isFinite(line.stanzaIndex)
            ? Math.max(0, Math.floor(line.stanzaIndex))
            : inferredStanza,
        isFunctionWord,
        reading: readingFor(word),
      };
      words.push(token);
      if (isCounted) counted.push(token);
      wordCount += 1;
      if (isFunctionWord) functionWordCount += 1;
      if (isExcluded) excludedWordCount += 1;
    }
    const blank = words.length === 0;
    if (blank && !previousBlank && lineIndex > 0) inferredStanza += 1;
    previousBlank = blank;
    // Lines after a blank belong to the next inferred stanza; the
    // tokens above were stamped before this line's blankness was
    // known, which only matters for blank lines (no tokens).
    return {
      lineIndex,
      text: line.text,
      blank,
      voice: line.voice?.trim() || null,
      section: line.section?.trim() || null,
      stanzaIndex:
        typeof line.stanzaIndex === "number" &&
        Number.isFinite(line.stanzaIndex)
          ? Math.max(0, Math.floor(line.stanzaIndex))
          : inferredStanza,
      words,
      counted,
    };
  });

  const writtenLines = lines.filter((line) => !line.blank);
  const countedWords = writtenLines.flatMap((line) => line.counted);
  const estimatedCountedWordCount = countedWords.filter(
    (word) => word.reading.estimated,
  ).length;
  const pronunciationCountedWordCount =
    countedWords.length - estimatedCountedWordCount;

  const notes: string[] = [];
  if (writtenLines.length === 0) {
    notes.push(
      "No written lines yet; sound patterning will appear as lines arrive.",
    );
  } else if (countedWords.length === 0) {
    notes.push(
      options.includeFunctionWords
        ? "Every word was excluded by the caller's excluded-words list, so no sounds were counted."
        : "The written lines hold only function words, which are set aside by default; includeFunctionWords counts them.",
    );
  }
  if (countedWords.length > 0 && pronunciationCountedWordCount === 0) {
    notes.push(
      "No pronunciations were supplied, so every counted word's sounds are spelling estimates, labeled estimated; names, dialect forms, and irregular spellings may be read in a way the writer would not say them.",
    );
  } else if (estimatedCountedWordCount > 0) {
    notes.push(
      `${estimatedCountedWordCount} of ${countedWords.length} counted words had no supplied pronunciation and were read from spelling (estimated); the rest were read as supplied.`,
    );
  }
  if (invalidPronunciations.size > 0) {
    notes.push(
      `Pronunciations supplied for ${[...invalidPronunciations].sort().join(", ")} did not parse as ARPABET and were set aside; those words were read from spelling instead.`,
    );
  }
  if (alternatePronunciationWordCount > 0) {
    notes.push(
      `${alternatePronunciationWordCount} distinct word${alternatePronunciationWordCount === 1 ? " has" : "s have"} more than one supplied pronunciation with different sounds; the first supplied reading is the one counted.`,
    );
  }
  if (!options.includeFunctionWords && functionWordCount > 0) {
    notes.push(
      `${functionWordCount} function word${functionWordCount === 1 ? " was" : "s were"} set aside (the, and, of, pronouns, auxiliaries and kin); includeFunctionWords counts them.`,
    );
  }
  if (excludedWordCount > 0) {
    notes.push(
      `${excludedWordCount} word${excludedWordCount === 1 ? " was" : "s were"} left out by the caller's excluded-words list.`,
    );
  }
  if (options.minChainLength !== 2 || options.maxChainGapWords !== 1) {
    notes.push(
      `Chains here need at least ${options.minChainLength} words sharing a sound, with at most ${options.maxChainGapWords} other counted word${options.maxChainGapWords === 1 ? "" : "s"} between neighbors, as configured by the caller.`,
    );
  }

  return {
    lines,
    writtenLines,
    countedWords,
    wordCount,
    functionWordCount,
    excludedWordCount,
    estimatedCountedWordCount,
    pronunciationCountedWordCount,
    alternatePronunciationWordCount,
    invalidPronunciationWords: [...invalidPronunciations].sort(),
    options,
    notes,
  };
}

function shareOf(part: number, whole: number): number {
  return whole > 0 ? part / whole : 0;
}

function plural(count: number, singular: string, pluralForm?: string): string {
  return count === 1 ? singular : (pluralForm ?? `${singular}s`);
}

/* ------------------------------------------------------------------ */
/* Shared sound-pattern machinery                                      */
/* ------------------------------------------------------------------ */

export interface SoundCount {
  sound: string;
  /** Total occurrences (a word can carry a consonant more than once). */
  occurrences: number;
  /** Counted words carrying the sound at least once. */
  wordCount: number;
  /** wordCount as a share of counted words in scope. */
  wordShare: number;
  distinctWordCount: number;
  /** Written lines in scope carrying the sound. */
  lineCount: number;
  firstLineIndex: number | null;
  lastLineIndex: number | null;
  /**
   * Times the sound reappears after at least one written line
   * without it — returns, as distinct from first arrival.
   */
  returnCount: number;
}

export interface SoundCluster {
  lineIndex: number;
  sound: string;
  /** Counted words in the line carrying the sound. */
  count: number;
  words: readonly string[];
  /** count as a share of the line's counted words. */
  shareOfLine: number;
}

export interface SoundChain {
  lineIndex: number;
  sound: string;
  words: readonly string[];
  length: number;
  /** Counted-word positions of the first and last chain words. */
  startCountedIndex: number;
  endCountedIndex: number;
  /** Counted words from first to last chain word, inclusive. */
  spanWords: number;
  /** length / spanWords: how tightly the chain is packed. */
  density: number;
}

export interface SoundRun {
  sound: string;
  startLineIndex: number;
  endLineIndex: number;
  /** Consecutive written lines carrying the sound. */
  length: number;
}

export interface SoundLineProfile {
  lineIndex: number;
  countedWordCount: number;
  /** Sounds carried by the most counted words in the line (ties kept). */
  dominantSounds: readonly string[];
  /** Sounds forming a cluster in the line, most frequent first. */
  clusterSounds: readonly string[];
  chainCount: number;
}

export interface SoundGroupProfile {
  label: string;
  countedWordCount: number;
  lineCount: number;
  /** Sounds carried by the most counted words in the group (ties kept). */
  leadingSounds: readonly string[];
  distribution: readonly SoundCount[];
}

export interface SoundPatternResult {
  countedWordCount: number;
  writtenLineCount: number;
  distinctSoundCount: number;
  distribution: readonly SoundCount[];
  /** Sounds carried by the most counted words (ties kept). */
  mostFrequentSounds: readonly string[];
  clusters: readonly SoundCluster[];
  clusterCount: number;
  linesWithClusterCount: number;
  linesWithClusterShare: number;
  chains: readonly SoundChain[];
  chainCount: number;
  longestChains: readonly SoundChain[];
  /**
   * Neighboring counted-word pairs sharing the sound, summed over
   * sounds: a pair sharing two consonants counts twice in the
   * consonance reading.
   */
  adjacentPairCount: number;
  runs: readonly SoundRun[];
  lineProfiles: readonly SoundLineProfile[];
  sectionProfiles: readonly SoundGroupProfile[];
  voiceProfiles: readonly SoundGroupProfile[];
  notes: readonly string[];
}

type KeysOf = (word: CountedWord) => readonly string[];
type OccurrencesOf = (word: CountedWord, sound: string) => number;

function buildDistribution(
  words: readonly CountedWord[],
  lineOrder: readonly number[],
  keysOf: KeysOf,
  occurrencesOf: OccurrencesOf,
): SoundCount[] {
  interface Acc {
    occurrences: number;
    wordCount: number;
    distinct: Set<string>;
    lines: Set<number>;
  }
  const bySound = new Map<string, Acc>();
  for (const word of words) {
    for (const sound of keysOf(word)) {
      let acc = bySound.get(sound);
      if (!acc) {
        acc = {
          occurrences: 0,
          wordCount: 0,
          distinct: new Set(),
          lines: new Set(),
        };
        bySound.set(sound, acc);
      }
      acc.occurrences += occurrencesOf(word, sound);
      acc.wordCount += 1;
      acc.distinct.add(word.word);
      acc.lines.add(word.lineIndex);
    }
  }
  const distribution: SoundCount[] = [...bySound.entries()].map(
    ([sound, acc]) => {
      const present = lineOrder.filter((line) => acc.lines.has(line));
      let returnCount = 0;
      let seenBefore = false;
      let absentSinceSeen = false;
      for (const line of lineOrder) {
        if (acc.lines.has(line)) {
          if (seenBefore && absentSinceSeen) returnCount += 1;
          seenBefore = true;
          absentSinceSeen = false;
        } else if (seenBefore) {
          absentSinceSeen = true;
        }
      }
      return {
        sound,
        occurrences: acc.occurrences,
        wordCount: acc.wordCount,
        wordShare: shareOf(acc.wordCount, words.length),
        distinctWordCount: acc.distinct.size,
        lineCount: present.length,
        firstLineIndex: present.length > 0 ? present[0] : null,
        lastLineIndex:
          present.length > 0 ? present[present.length - 1] : null,
        returnCount,
      };
    },
  );
  distribution.sort(
    (a, b) =>
      b.wordCount - a.wordCount ||
      b.occurrences - a.occurrences ||
      a.sound.localeCompare(b.sound),
  );
  return distribution;
}

function leadingSounds(distribution: readonly SoundCount[]): string[] {
  if (distribution.length === 0) return [];
  const top = distribution[0].wordCount;
  return distribution
    .filter((entry) => entry.wordCount === top)
    .map((entry) => entry.sound);
}

function groupProfiles(
  parsed: ParsedInput,
  labelOf: (word: CountedWord) => string | null,
  keysOf: KeysOf,
  occurrencesOf: OccurrencesOf,
): SoundGroupProfile[] {
  const groups = new Map<string, CountedWord[]>();
  for (const word of parsed.countedWords) {
    const label = labelOf(word);
    if (label === null) continue;
    const group = groups.get(label) ?? [];
    group.push(word);
    groups.set(label, group);
  }
  return [...groups.entries()]
    .map(([label, words]) => {
      const lineOrder = [...new Set(words.map((w) => w.lineIndex))].sort(
        (a, b) => a - b,
      );
      const distribution = buildDistribution(
        words,
        lineOrder,
        keysOf,
        occurrencesOf,
      );
      return {
        label,
        countedWordCount: words.length,
        lineCount: lineOrder.length,
        leadingSounds: leadingSounds(distribution),
        distribution,
      };
    })
    .sort(
      (a, b) =>
        b.countedWordCount - a.countedWordCount ||
        a.label.localeCompare(b.label),
    );
}

function analyzePattern(
  parsed: ParsedInput,
  keysOf: KeysOf,
  occurrencesOf: OccurrencesOf,
): SoundPatternResult {
  const { minChainLength, maxChainGapWords } = parsed.options;
  const lineOrder = parsed.writtenLines.map((line) => line.lineIndex);
  const distribution = buildDistribution(
    parsed.countedWords,
    lineOrder,
    keysOf,
    occurrencesOf,
  );

  const clusters: SoundCluster[] = [];
  const chains: SoundChain[] = [];
  const lineProfiles: SoundLineProfile[] = [];
  let adjacentPairCount = 0;

  for (const line of parsed.writtenLines) {
    const positionsBySound = new Map<string, CountedWord[]>();
    for (const word of line.counted) {
      for (const sound of keysOf(word)) {
        const group = positionsBySound.get(sound) ?? [];
        group.push(word);
        positionsBySound.set(sound, group);
      }
    }
    const lineClusters: SoundCluster[] = [];
    let lineChainCount = 0;
    for (const [sound, carriers] of positionsBySound) {
      if (carriers.length >= 2) {
        lineClusters.push({
          lineIndex: line.lineIndex,
          sound,
          count: carriers.length,
          words: carriers.map((w) => w.word),
          shareOfLine: shareOf(carriers.length, line.counted.length),
        });
      }
      // Chains: maximal runs whose neighboring carriers sit at most
      // maxChainGapWords other counted words apart.
      let runStart = 0;
      const flush = (endExclusive: number) => {
        const length = endExclusive - runStart;
        if (length >= minChainLength) {
          const first = carriers[runStart];
          const last = carriers[endExclusive - 1];
          const spanWords =
            last.countedIndex - first.countedIndex + 1;
          chains.push({
            lineIndex: line.lineIndex,
            sound,
            words: carriers
              .slice(runStart, endExclusive)
              .map((w) => w.word),
            length,
            startCountedIndex: first.countedIndex,
            endCountedIndex: last.countedIndex,
            spanWords,
            density: shareOf(length, spanWords),
          });
          lineChainCount += 1;
        }
      };
      for (let k = 1; k < carriers.length; k++) {
        const gap =
          carriers[k].countedIndex - carriers[k - 1].countedIndex - 1;
        if (gap > maxChainGapWords) {
          flush(k);
          runStart = k;
        }
      }
      flush(carriers.length);
    }
    lineClusters.sort(
      (a, b) => b.count - a.count || a.sound.localeCompare(b.sound),
    );
    clusters.push(...lineClusters);

    for (let k = 1; k < line.counted.length; k++) {
      const prevKeys = new Set(keysOf(line.counted[k - 1]));
      for (const sound of keysOf(line.counted[k])) {
        if (prevKeys.has(sound)) adjacentPairCount += 1;
      }
    }

    const lineDistribution = buildDistribution(
      line.counted,
      [line.lineIndex],
      keysOf,
      occurrencesOf,
    );
    lineProfiles.push({
      lineIndex: line.lineIndex,
      countedWordCount: line.counted.length,
      dominantSounds:
        line.counted.length > 0 ? leadingSounds(lineDistribution) : [],
      clusterSounds: lineClusters.map((cluster) => cluster.sound),
      chainCount: lineChainCount,
    });
  }

  clusters.sort(
    (a, b) =>
      a.lineIndex - b.lineIndex ||
      b.count - a.count ||
      a.sound.localeCompare(b.sound),
  );
  chains.sort(
    (a, b) =>
      b.length - a.length ||
      a.lineIndex - b.lineIndex ||
      a.sound.localeCompare(b.sound) ||
      a.startCountedIndex - b.startCountedIndex,
  );
  const longestLength = chains.length > 0 ? chains[0].length : 0;

  // Runs of consecutive written lines carrying each sound; blank
  // lines neither extend nor break a run.
  const runs: SoundRun[] = [];
  const linesBySound = new Map<string, Set<number>>();
  for (const word of parsed.countedWords) {
    for (const sound of keysOf(word)) {
      const set = linesBySound.get(sound) ?? new Set();
      set.add(word.lineIndex);
      linesBySound.set(sound, set);
    }
  }
  const linePosition = new Map(lineOrder.map((line, i) => [line, i]));
  for (const [sound, present] of linesBySound) {
    let runStart: number | null = null;
    let previous: number | null = null;
    const flushRun = () => {
      if (runStart !== null && previous !== null) {
        const startPos = linePosition.get(runStart) ?? 0;
        const endPos = linePosition.get(previous) ?? 0;
        const length = endPos - startPos + 1;
        if (length >= 2) {
          runs.push({
            sound,
            startLineIndex: runStart,
            endLineIndex: previous,
            length,
          });
        }
      }
    };
    for (const lineIndex of lineOrder) {
      if (present.has(lineIndex)) {
        if (runStart === null) runStart = lineIndex;
        previous = lineIndex;
      } else {
        flushRun();
        runStart = null;
        previous = null;
      }
    }
    flushRun();
  }
  runs.sort(
    (a, b) =>
      b.length - a.length ||
      a.startLineIndex - b.startLineIndex ||
      a.sound.localeCompare(b.sound),
  );

  const linesWithCluster = new Set(clusters.map((c) => c.lineIndex));

  return {
    countedWordCount: parsed.countedWords.length,
    writtenLineCount: parsed.writtenLines.length,
    distinctSoundCount: distribution.length,
    distribution,
    mostFrequentSounds: leadingSounds(distribution),
    clusters,
    clusterCount: clusters.length,
    linesWithClusterCount: linesWithCluster.size,
    linesWithClusterShare: shareOf(
      linesWithCluster.size,
      parsed.writtenLines.length,
    ),
    chains,
    chainCount: chains.length,
    longestChains: chains.filter((chain) => chain.length === longestLength),
    adjacentPairCount,
    runs,
    lineProfiles,
    sectionProfiles: groupProfiles(
      parsed,
      (word) => word.section,
      keysOf,
      occurrencesOf,
    ),
    voiceProfiles: groupProfiles(
      parsed,
      (word) => word.voice,
      keysOf,
      occurrencesOf,
    ),
    notes: parsed.notes,
  };
}

/* ------------------------------------------------------------------ */
/* Alliteration                                                        */
/* ------------------------------------------------------------------ */

export interface OnsetCount {
  /** Full opening cluster ("S T R") or opening vowel ("AE"). */
  onset: string;
  onsetKind: "consonant" | "vowel";
  count: number;
  share: number;
  distinctWordCount: number;
  lineCount: number;
}

export interface RepeatedOnset {
  lineIndex: number;
  onset: string;
  onsetKind: "consonant" | "vowel";
  count: number;
  words: readonly string[];
}

export interface AlliterationResult extends SoundPatternResult {
  /** Counted words opening on a vowel, grouped by that vowel. */
  vowelOpeningWordCount: number;
  vowelOpeningShare: number;
  /** Full onset clusters, most frequent first. */
  onsetDistribution: readonly OnsetCount[];
  /** Onset clusters repeated inside one line (cluster alliteration). */
  repeatedOnsets: readonly RepeatedOnset[];
}

const initialKeys: KeysOf = (word) =>
  word.reading.initialSound !== null ? [word.reading.initialSound] : [];
const singleOccurrence: OccurrencesOf = () => 1;

function alliterationFrom(parsed: ParsedInput): AlliterationResult {
  const base = analyzePattern(parsed, initialKeys, singleOccurrence);
  const vowelOpeningWordCount = parsed.countedWords.filter(
    (word) => word.reading.onsetKind === "vowel",
  ).length;

  interface OnsetAcc {
    onsetKind: "consonant" | "vowel";
    count: number;
    distinct: Set<string>;
    lines: Set<number>;
  }
  const onsetAcc = new Map<string, OnsetAcc>();
  for (const word of parsed.countedWords) {
    const { onset, onsetKind } = word.reading;
    if (onsetKind === "none") continue;
    let acc = onsetAcc.get(onset);
    if (!acc) {
      acc = {
        onsetKind,
        count: 0,
        distinct: new Set(),
        lines: new Set(),
      };
      onsetAcc.set(onset, acc);
    }
    acc.count += 1;
    acc.distinct.add(word.word);
    acc.lines.add(word.lineIndex);
  }
  const onsetDistribution: OnsetCount[] = [...onsetAcc.entries()]
    .map(([onset, acc]) => ({
      onset,
      onsetKind: acc.onsetKind,
      count: acc.count,
      share: shareOf(acc.count, parsed.countedWords.length),
      distinctWordCount: acc.distinct.size,
      lineCount: acc.lines.size,
    }))
    .sort(
      (a, b) => b.count - a.count || a.onset.localeCompare(b.onset),
    );

  const repeatedOnsets: RepeatedOnset[] = [];
  for (const line of parsed.writtenLines) {
    const byOnset = new Map<string, CountedWord[]>();
    for (const word of line.counted) {
      if (word.reading.onsetKind === "none") continue;
      const group = byOnset.get(word.reading.onset) ?? [];
      group.push(word);
      byOnset.set(word.reading.onset, group);
    }
    for (const [onset, carriers] of byOnset) {
      if (carriers.length >= 2) {
        repeatedOnsets.push({
          lineIndex: line.lineIndex,
          onset,
          onsetKind:
            carriers[0].reading.onsetKind === "vowel"
              ? "vowel"
              : "consonant",
          count: carriers.length,
          words: carriers.map((w) => w.word),
        });
      }
    }
  }
  repeatedOnsets.sort(
    (a, b) =>
      a.lineIndex - b.lineIndex ||
      b.count - a.count ||
      a.onset.localeCompare(b.onset),
  );

  return {
    ...base,
    vowelOpeningWordCount,
    vowelOpeningShare: shareOf(
      vowelOpeningWordCount,
      parsed.countedWords.length,
    ),
    onsetDistribution,
    repeatedOnsets,
  };
}

/** Alliteration reading: opening sounds, clusters, chains, runs. */
export function analyzeAlliteration(
  input: SoundDepthTextInput,
): AlliterationResult {
  return alliterationFrom(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Assonance                                                           */
/* ------------------------------------------------------------------ */

export interface AssonanceResult extends SoundPatternResult {
  /**
   * Every vowel in every syllable of counted words. occurrences
   * counts syllable nuclei; wordCount counts words carrying the
   * vowel somewhere.
   */
  allVowelDistribution: readonly SoundCount[];
  vowelOccurrenceCount: number;
  /** Counted words whose primary vowel glides (AW, AY, EY, OW, OY). */
  diphthongPrimaryCount: number;
  diphthongPrimaryShare: number;
  /** Shares of primary vowels by authored height placement. */
  primaryHeightShares: Readonly<Record<VowelHeight, number>>;
  /** Shares of primary vowels by authored backness placement. */
  primaryBacknessShares: Readonly<Record<VowelBackness, number>>;
}

const primaryVowelKeys: KeysOf = (word) =>
  word.reading.primaryVowel !== null ? [word.reading.primaryVowel] : [];

function assonanceFrom(parsed: ParsedInput): AssonanceResult {
  const base = analyzePattern(parsed, primaryVowelKeys, singleOccurrence);
  const lineOrder = parsed.writtenLines.map((line) => line.lineIndex);
  const allVowelKeys: KeysOf = (word) => [...new Set(word.reading.vowels)];
  const allVowelOccurrences: OccurrencesOf = (word, sound) =>
    word.reading.vowels.filter((vowel) => vowel === sound).length;
  const allVowelDistribution = buildDistribution(
    parsed.countedWords,
    lineOrder,
    allVowelKeys,
    allVowelOccurrences,
  );
  const vowelOccurrenceCount = parsed.countedWords.reduce(
    (sum, word) => sum + word.reading.vowels.length,
    0,
  );

  const primaryVowels = parsed.countedWords
    .map((word) => word.reading.primaryVowel)
    .filter((vowel): vowel is string => vowel !== null);
  const diphthongPrimaryCount = primaryVowels.filter(
    (vowel) => getSoundVowel(vowel)?.diphthong === true,
  ).length;
  const heightCounts: Record<VowelHeight, number> = {
    high: 0,
    mid: 0,
    low: 0,
  };
  const backnessCounts: Record<VowelBackness, number> = {
    front: 0,
    central: 0,
    back: 0,
  };
  for (const vowel of primaryVowels) {
    const info = getSoundVowel(vowel);
    if (!info) continue;
    heightCounts[info.height] += 1;
    backnessCounts[info.backness] += 1;
  }
  const placed = primaryVowels.filter(
    (vowel) => getSoundVowel(vowel) !== null,
  ).length;

  return {
    ...base,
    allVowelDistribution,
    vowelOccurrenceCount,
    diphthongPrimaryCount,
    diphthongPrimaryShare: shareOf(
      diphthongPrimaryCount,
      primaryVowels.length,
    ),
    primaryHeightShares: {
      high: shareOf(heightCounts.high, placed),
      mid: shareOf(heightCounts.mid, placed),
      low: shareOf(heightCounts.low, placed),
    },
    primaryBacknessShares: {
      front: shareOf(backnessCounts.front, placed),
      central: shareOf(backnessCounts.central, placed),
      back: shareOf(backnessCounts.back, placed),
    },
  };
}

/** Assonance reading: primary vowels, clusters, chains, runs. */
export function analyzeAssonance(
  input: SoundDepthTextInput,
): AssonanceResult {
  return assonanceFrom(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Consonance and sibilance                                            */
/* ------------------------------------------------------------------ */

export interface SibilantLine {
  lineIndex: number;
  sibilantCount: number;
  consonantCount: number;
  /** Sibilants as a share of the line's consonant sounds. */
  share: number;
  /** Counted words in the line carrying a sibilant. */
  words: readonly string[];
}

export interface SibilanceResult {
  sibilantCount: number;
  consonantCount: number;
  /** Sibilants as a share of all consonant sounds in counted words. */
  share: number;
  /** Per written line, in line order. */
  lines: readonly SibilantLine[];
  /** Lines with consonants, most sibilant share first. */
  linesByShare: readonly SibilantLine[];
  /** Lines tied at the highest sibilant share (empty when none). */
  mostSibilantLineIndexes: readonly number[];
}

export interface ConsonanceResult extends SoundPatternResult {
  consonantOccurrenceCount: number;
  /** The same pattern reading over closing consonants only. */
  finalConsonant: SoundPatternResult;
  sibilance: SibilanceResult;
}

const consonantKeys: KeysOf = (word) => [
  ...new Set(word.reading.consonants),
];
const consonantOccurrences: OccurrencesOf = (word, sound) =>
  word.reading.consonants.filter((consonant) => consonant === sound)
    .length;
const finalConsonantKeys: KeysOf = (word) =>
  word.reading.finalConsonant !== null
    ? [word.reading.finalConsonant]
    : [];

function sibilanceFrom(parsed: ParsedInput): SibilanceResult {
  const lines: SibilantLine[] = parsed.writtenLines.map((line) => {
    let sibilantCount = 0;
    let consonantCount = 0;
    const words: string[] = [];
    for (const word of line.counted) {
      consonantCount += word.reading.consonants.length;
      const inWord = word.reading.consonants.filter((consonant) =>
        SIBILANT_SET.has(consonant),
      ).length;
      sibilantCount += inWord;
      if (inWord > 0) words.push(word.word);
    }
    return {
      lineIndex: line.lineIndex,
      sibilantCount,
      consonantCount,
      share: shareOf(sibilantCount, consonantCount),
      words,
    };
  });
  const sibilantCount = lines.reduce(
    (sum, line) => sum + line.sibilantCount,
    0,
  );
  const consonantCount = lines.reduce(
    (sum, line) => sum + line.consonantCount,
    0,
  );
  const linesByShare = lines
    .filter((line) => line.consonantCount > 0)
    .sort(
      (a, b) =>
        b.share - a.share ||
        b.sibilantCount - a.sibilantCount ||
        a.lineIndex - b.lineIndex,
    );
  const topShare = linesByShare.length > 0 ? linesByShare[0].share : 0;
  return {
    sibilantCount,
    consonantCount,
    share: shareOf(sibilantCount, consonantCount),
    lines,
    linesByShare,
    mostSibilantLineIndexes:
      topShare > 0
        ? linesByShare
            .filter((line) => line.share === topShare)
            .map((line) => line.lineIndex)
            .sort((a, b) => a - b)
        : [],
  };
}

function consonanceFrom(parsed: ParsedInput): ConsonanceResult {
  const base = analyzePattern(
    parsed,
    consonantKeys,
    consonantOccurrences,
  );
  return {
    ...base,
    consonantOccurrenceCount: parsed.countedWords.reduce(
      (sum, word) => sum + word.reading.consonants.length,
      0,
    ),
    finalConsonant: analyzePattern(
      parsed,
      finalConsonantKeys,
      singleOccurrence,
    ),
    sibilance: sibilanceFrom(parsed),
  };
}

/**
 * Consonance reading: consonants anywhere in the word, closing
 * consonants on their own, and sibilance line by line.
 */
export function analyzeConsonance(
  input: SoundDepthTextInput,
): ConsonanceResult {
  return consonanceFrom(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Sound texture                                                       */
/* ------------------------------------------------------------------ */

export interface ConsonantClassCount {
  classId: ConsonantClassId;
  name: string;
  count: number;
  /** Share of all consonant occurrences in counted words. */
  share: number;
}

export interface VowelPlacementCount {
  placement: string;
  count: number;
  /** Share of all vowel occurrences in counted words. */
  share: number;
}

export interface TextureLineProfile {
  lineIndex: number;
  countedWordCount: number;
  consonantCount: number;
  vowelCount: number;
  /** Consonant classes tied for most frequent in the line. */
  dominantClasses: readonly ConsonantClassId[];
  classShares: Readonly<Record<ConsonantClassId, number>>;
  sibilantShare: number;
}

export interface TextureGroupProfile {
  label: string;
  countedWordCount: number;
  lineCount: number;
  consonantCount: number;
  vowelCount: number;
  dominantClasses: readonly ConsonantClassId[];
  classShares: Readonly<Record<ConsonantClassId, number>>;
  voicedShare: number;
  sibilantShare: number;
}

export interface SoundTextureResult {
  countedWordCount: number;
  writtenLineCount: number;
  consonantCount: number;
  vowelCount: number;
  classes: readonly ConsonantClassCount[];
  mostFrequentClasses: readonly ConsonantClassId[];
  voicedCount: number;
  voicelessCount: number;
  /** Voiced share of consonant occurrences. */
  voicedShare: number;
  vowelHeights: readonly VowelPlacementCount[];
  vowelBackness: readonly VowelPlacementCount[];
  diphthongCount: number;
  /** Diphthong share of vowel occurrences. */
  diphthongShare: number;
  lineProfiles: readonly TextureLineProfile[];
  sectionProfiles: readonly TextureGroupProfile[];
  voiceProfiles: readonly TextureGroupProfile[];
  notes: readonly string[];
}

function emptyClassCounts(): Record<ConsonantClassId, number> {
  return {
    plosive: 0,
    fricative: 0,
    affricate: 0,
    nasal: 0,
    liquid: 0,
    glide: 0,
  };
}

function classSharesOf(
  counts: Record<ConsonantClassId, number>,
  total: number,
): Record<ConsonantClassId, number> {
  return {
    plosive: shareOf(counts.plosive, total),
    fricative: shareOf(counts.fricative, total),
    affricate: shareOf(counts.affricate, total),
    nasal: shareOf(counts.nasal, total),
    liquid: shareOf(counts.liquid, total),
    glide: shareOf(counts.glide, total),
  };
}

function dominantClassesOf(
  counts: Record<ConsonantClassId, number>,
): ConsonantClassId[] {
  const top = Math.max(...CONSONANT_CLASS_IDS.map((id) => counts[id]));
  if (top === 0) return [];
  return CONSONANT_CLASS_IDS.filter((id) => counts[id] === top);
}

interface TextureTallies {
  classCounts: Record<ConsonantClassId, number>;
  consonantCount: number;
  vowelCount: number;
  voicedCount: number;
  voicelessCount: number;
  sibilantCount: number;
  heightCounts: Record<VowelHeight, number>;
  backnessCounts: Record<VowelBackness, number>;
  diphthongCount: number;
}

function tallyTexture(words: readonly CountedWord[]): TextureTallies {
  const tallies: TextureTallies = {
    classCounts: emptyClassCounts(),
    consonantCount: 0,
    vowelCount: 0,
    voicedCount: 0,
    voicelessCount: 0,
    sibilantCount: 0,
    heightCounts: { high: 0, mid: 0, low: 0 },
    backnessCounts: { front: 0, central: 0, back: 0 },
    diphthongCount: 0,
  };
  for (const word of words) {
    for (const consonant of word.reading.consonants) {
      tallies.consonantCount += 1;
      const classId = consonantClassOfSound(consonant);
      if (classId !== null) tallies.classCounts[classId] += 1;
      if (VOICED_SOUNDS.has(consonant)) tallies.voicedCount += 1;
      if (VOICELESS_SOUNDS.has(consonant)) tallies.voicelessCount += 1;
      if (SIBILANT_SET.has(consonant)) tallies.sibilantCount += 1;
    }
    for (const vowel of word.reading.vowels) {
      tallies.vowelCount += 1;
      const info = getSoundVowel(vowel);
      if (info) {
        tallies.heightCounts[info.height] += 1;
        tallies.backnessCounts[info.backness] += 1;
        if (info.diphthong) tallies.diphthongCount += 1;
      }
    }
  }
  return tallies;
}

function textureGroupProfiles(
  parsed: ParsedInput,
  labelOf: (word: CountedWord) => string | null,
): TextureGroupProfile[] {
  const groups = new Map<string, CountedWord[]>();
  for (const word of parsed.countedWords) {
    const label = labelOf(word);
    if (label === null) continue;
    const group = groups.get(label) ?? [];
    group.push(word);
    groups.set(label, group);
  }
  return [...groups.entries()]
    .map(([label, words]) => {
      const tallies = tallyTexture(words);
      return {
        label,
        countedWordCount: words.length,
        lineCount: new Set(words.map((w) => w.lineIndex)).size,
        consonantCount: tallies.consonantCount,
        vowelCount: tallies.vowelCount,
        dominantClasses: dominantClassesOf(tallies.classCounts),
        classShares: classSharesOf(
          tallies.classCounts,
          tallies.consonantCount,
        ),
        voicedShare: shareOf(
          tallies.voicedCount,
          tallies.consonantCount,
        ),
        sibilantShare: shareOf(
          tallies.sibilantCount,
          tallies.consonantCount,
        ),
      };
    })
    .sort(
      (a, b) =>
        b.countedWordCount - a.countedWordCount ||
        a.label.localeCompare(b.label),
    );
}

function textureFrom(parsed: ParsedInput): SoundTextureResult {
  const tallies = tallyTexture(parsed.countedWords);
  const classes: ConsonantClassCount[] = CONSONANT_CLASSES.map(
    (info) => ({
      classId: info.id,
      name: info.name,
      count: tallies.classCounts[info.id],
      share: shareOf(
        tallies.classCounts[info.id],
        tallies.consonantCount,
      ),
    }),
  ).sort(
    (a, b) =>
      b.count - a.count || a.classId.localeCompare(b.classId),
  );

  const lineProfiles: TextureLineProfile[] = parsed.writtenLines.map(
    (line) => {
      const lineTallies = tallyTexture(line.counted);
      return {
        lineIndex: line.lineIndex,
        countedWordCount: line.counted.length,
        consonantCount: lineTallies.consonantCount,
        vowelCount: lineTallies.vowelCount,
        dominantClasses: dominantClassesOf(lineTallies.classCounts),
        classShares: classSharesOf(
          lineTallies.classCounts,
          lineTallies.consonantCount,
        ),
        sibilantShare: shareOf(
          lineTallies.sibilantCount,
          lineTallies.consonantCount,
        ),
      };
    },
  );

  return {
    countedWordCount: parsed.countedWords.length,
    writtenLineCount: parsed.writtenLines.length,
    consonantCount: tallies.consonantCount,
    vowelCount: tallies.vowelCount,
    classes,
    mostFrequentClasses: dominantClassesOf(tallies.classCounts),
    voicedCount: tallies.voicedCount,
    voicelessCount: tallies.voicelessCount,
    voicedShare: shareOf(tallies.voicedCount, tallies.consonantCount),
    vowelHeights: (["high", "mid", "low"] as const).map((height) => ({
      placement: height,
      count: tallies.heightCounts[height],
      share: shareOf(tallies.heightCounts[height], tallies.vowelCount),
    })),
    vowelBackness: (["front", "central", "back"] as const).map(
      (backness) => ({
        placement: backness,
        count: tallies.backnessCounts[backness],
        share: shareOf(
          tallies.backnessCounts[backness],
          tallies.vowelCount,
        ),
      }),
    ),
    diphthongCount: tallies.diphthongCount,
    diphthongShare: shareOf(
      tallies.diphthongCount,
      tallies.vowelCount,
    ),
    lineProfiles,
    sectionProfiles: textureGroupProfiles(
      parsed,
      (word) => word.section,
    ),
    voiceProfiles: textureGroupProfiles(parsed, (word) => word.voice),
    notes: parsed.notes,
  };
}

/** Sound-texture reading: consonant classes, voicing, vowel space. */
export function analyzeSoundTexture(
  input: SoundDepthTextInput,
): SoundTextureResult {
  return textureFrom(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Combined analysis                                                   */
/* ------------------------------------------------------------------ */

export interface SoundDepthAnalysis {
  version: string;
  alliteration: AlliterationResult;
  assonance: AssonanceResult;
  consonance: ConsonanceResult;
  texture: SoundTextureResult;
  /** Descriptive summary lines; contains no grade language. */
  summary: readonly string[];
  assumptions: readonly string[];
  notes: readonly string[];
}

const ASSUMPTIONS: readonly string[] = [
  "Sound lives in a performance, not in spelling: supplied ARPABET pronunciations are read as supplied, and every word read from spelling instead is labeled estimated, with the notes reporting how much of the reading rests on spelling.",
  "The primary vowel of a supplied pronunciation is its primary-stressed vowel; from spelling it is the first vowel sound read, which can be an unstressed opening (\"about\") rather than the vowel a voice would lean on.",
  "Function words are set aside by default so content-word patterning is what is described; including them is a caller choice and is reported either way.",
  "Chains follow counted words inside one written line, with the configured gap; runs follow written lines in order and blank lines neither extend nor break them.",
  "Varieties of English realize these sounds differently — rhotic and non-rhotic R, merged vowels, released or unreleased final stops. A supplied pronunciation speaks for the writer's variety; the spelling estimate is one authored approximation, never a norm held over the text.",
  "Counts describe distribution only: a passage thick with one sound and a passage that avoids repetition are both described as what they are, in traditions that have long histories on both sides.",
];

function percent(share: number): string {
  return `${Math.round(share * 100)}%`;
}

/** All four readings over one shared parse of the input. */
export function analyzeSoundDepth(
  input: SoundDepthTextInput,
): SoundDepthAnalysis {
  const parsed = parseInput(input);
  const alliteration = alliterationFrom(parsed);
  const assonance = assonanceFrom(parsed);
  const consonance = consonanceFrom(parsed);
  const texture = textureFrom(parsed);

  const summary: string[] = [];
  if (parsed.writtenLines.length === 0) {
    summary.push(
      "No written lines yet. Alliteration, assonance, consonance, and sound texture will appear as lines arrive.",
    );
  } else if (parsed.countedWords.length === 0) {
    summary.push(
      `${parsed.writtenLines.length} written ${plural(parsed.writtenLines.length, "line")}, with no counted words under the current options, so no sounds are described.`,
    );
  } else {
    summary.push(
      `${parsed.writtenLines.length} written ${plural(parsed.writtenLines.length, "line")}, ${parsed.countedWords.length} counted ${plural(parsed.countedWords.length, "word")}; ${parsed.estimatedCountedWordCount} read from spelling (estimated) and ${parsed.pronunciationCountedWordCount} from supplied pronunciations.`,
    );
    if (alliteration.distribution.length > 0) {
      const leading = alliteration.distribution[0];
      summary.push(
        `The most frequent opening sound is ${leading.sound} (${leading.wordCount} ${plural(leading.wordCount, "word")}, ${percent(leading.wordShare)} of counted words); opening-sound clusters appear in ${alliteration.linesWithClusterCount} of ${alliteration.writtenLineCount} ${plural(alliteration.writtenLineCount, "line")}.`,
      );
    }
    if (alliteration.longestChains.length > 0) {
      const chain = alliteration.longestChains[0];
      summary.push(
        `The longest alliteration chain runs ${chain.length} words on ${chain.sound} in line ${chain.lineIndex + 1}: ${chain.words.join(", ")}.`,
      );
    }
    if (assonance.distribution.length > 0) {
      const leading = assonance.distribution[0];
      const example = getSoundVowel(leading.sound)?.exampleWord;
      summary.push(
        `The most frequent primary vowel is ${leading.sound}${example ? ` (as in "${example}")` : ""} in ${leading.wordCount} ${plural(leading.wordCount, "word")}; vowel clusters appear in ${assonance.linesWithClusterCount} of ${assonance.writtenLineCount} ${plural(assonance.writtenLineCount, "line")}.`,
      );
    }
    if (consonance.distribution.length > 0) {
      const leading = consonance.distribution[0];
      summary.push(
        `The most widely carried consonant is ${leading.sound}, in ${leading.wordCount} counted ${plural(leading.wordCount, "word")} (${leading.occurrences} ${plural(leading.occurrences, "occurrence")}); shared final consonants cluster in ${consonance.finalConsonant.linesWithClusterCount} ${plural(consonance.finalConsonant.linesWithClusterCount, "line")}.`,
      );
    }
    if (consonance.sibilance.consonantCount > 0) {
      const most = consonance.sibilance.mostSibilantLineIndexes;
      summary.push(
        `Sibilants (S, Z, SH, ZH, CH, JH) make up ${percent(consonance.sibilance.share)} of consonant sounds${most.length > 0 ? `, densest in line${most.length === 1 ? "" : "s"} ${most.map((index) => index + 1).join(", ")}` : ""}.`,
      );
    }
    if (texture.consonantCount > 0) {
      const leadingClass = texture.classes[0];
      summary.push(
        `Consonant texture leans ${leadingClass.name.toLowerCase()} (${percent(leadingClass.share)} of ${texture.consonantCount} consonant sounds), with voiced consonants at ${percent(texture.voicedShare)}.`,
      );
    }
  }

  const notes = [
    ...new Set([
      ...alliteration.notes,
      ...assonance.notes,
      ...consonance.notes,
      ...texture.notes,
    ]),
  ];

  return {
    version: SOUND_DEPTH_VERSION,
    alliteration,
    assonance,
    consonance,
    texture,
    summary,
    assumptions: ASSUMPTIONS,
    notes,
  };
}
