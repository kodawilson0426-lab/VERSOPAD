// Voice depth analyzer (wave 17, lane 2; the speaking voice of a
// whole piece — descriptive readings in the engine's §4.0 spirit).
//
// Neighbouring modules already read nearby ground, and this one is
// careful not to re-read it:
//   - story/voiceFingerprint.ts profiles how one character talks in
//     attributed dialogue (line and sentence lengths, contractions,
//     signature words) against that character's own baseline.
//   - story/dialogueDepth.ts reads subtext surface markers and
//     beat/action balance across exchange units.
//   - story/sceneVoice.ts models scenes, blocks, turns, and speaking
//     share as document structure.
//   - wordlab/registerDepth.ts describes register/formality texture.
//   - engine/narrativeDepth.ts reads grammatical person and tense
//     as narration-versus-dialogue streams.
// This module asks the whole-piece questions those leave open, over
// lines that may carry a voice label, a section, and a stanza
// position, whatever the form — lyric, narration, monologue, letter,
// journal, or a mix:
//   - voice distribution: which labelled voices carry how much of
//     the piece, in what runs and turns, where each enters, leaves,
//     and returns after an absence, and how voices divide across
//     the beginning, middle, and end and across sections;
//   - diction signature: how much vocabulary the piece uses and
//     reuses (distinct words, single-use words, returning content
//     words), how long its words run, which content words are
//     concentrated in one labelled voice, and how much vocabulary
//     two labelled voices share;
//   - sentence shape: how the writing is segmented — segment
//     lengths, statement/question/exclamation/ellipsis/open
//     endings, segments per line, and which words open segments
//     again and again;
//   - stance markers: certainty, hedging, intensifying, downtoning,
//     negation, and modal words, counted openly per category, per
//     voice, and per third, including lines that carry certainty
//     and hedging at once;
//   - address and self-reference: first-person singular and plural,
//     second-person address, imperative candidates, questions,
//     vocative candidates ("oh river"), and words that name the
//     act of writing itself (song, page, reader), with quoted and
//     unquoted person words counted apart;
//   - voice rhythm: how line lengths vary and alternate, which
//     whole lines return (refrain candidates when the return is
//     not merely the next line), and which two-word openings and
//     closings recur.
//
// Descriptive, not a grade: there is deliberately no score, rank,
// severity, or error field anywhere in this module. One unlabelled
// voice throughout, five voices trading single lines, a diction of
// short returning words, a diction of long single-use words, a
// hedged meditation, and a certain declaration are each described
// as what they are; all of those shapes have long traditions behind
// them. Counts say how the voice is distributed and textured; they
// do not say how it should be, and no voice is ranked against
// another — tables follow first appearance, not size.
//
// Honesty rules, same as the rest of the engine: a voice label is
// the writer's own attribution, taken as given; unlabelled lines
// are reported as unlabelled, never assigned a guessed speaker.
// Stance, meta, and imperative readings come from original authored
// starting vocabularies and observable shape (a listed word, a
// sentence-opening verb, a quotation mark); a word the lists do
// not know stays invisible until the writer adds it through the
// input options, and the notes say so. "Signature" means a content
// word's occurrences are concentrated in one labelled voice at the
// stated thresholds — concentration in a short piece can be chance,
// and the counts beside it let the writer judge. Type–token ratio
// falls as any piece lengthens, so it describes this piece at this
// length and is not comparable across very different lengths.
// Varieties of English carry pronoun, negation, and stance systems
// of their own ("y'all" is read as second-person plural, "ain't"
// as negation); those systems are described as systems, never
// treated as departures.
//
// Pure functions only: no storage, no DOM, no clock, no randomness.

import { ORIGINAL_PROVENANCE, type Provenance } from "./types";

export const VOICE_DEPTH_VERSION = "voice-depth-1";

/** A written line with at most this many words is short. */
export const SHORT_LINE_MAX_WORDS = 4;
/** A written line with at least this many words is long. */
export const LONG_LINE_MIN_WORDS = 12;
/** A sentence segment with at most this many words is short. */
export const SHORT_SEGMENT_MAX_WORDS = 5;
/** A sentence segment with at least this many words is long. */
export const LONG_SEGMENT_MIN_WORDS = 16;
/** An absence of at least this many written lines makes a return. */
export const VOICE_RETURN_MIN_ABSENCE = 2;
/** Default minimum occurrences before a word can be a signature. */
export const DEFAULT_SIGNATURE_MIN_COUNT = 2;
/** Default share of a word's occurrences inside one voice. */
export const DEFAULT_SIGNATURE_MIN_CONCENTRATION = 0.75;
/** Words at least this many letters count as long words. */
export const LONG_WORD_MIN_LETTERS = 8;

/* ------------------------------------------------------------------ */
/* Feature catalog                                                     */
/* ------------------------------------------------------------------ */

export type VoiceDepthFeatureId =
  | "voice-distribution"
  | "diction-signature"
  | "sentence-shape"
  | "stance-markers"
  | "address-and-self-reference"
  | "voice-rhythm";

export interface VoiceDepthFeature {
  id: VoiceDepthFeatureId;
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
  version: VOICE_DEPTH_VERSION,
  note: "Original authored descriptions of standard voice shapes; no verse, examples, or wording copied from any poem or text.",
};

function feature(
  partial: Omit<VoiceDepthFeature, "provenance">,
): VoiceDepthFeature {
  return { ...partial, provenance: FEATURE_PROVENANCE };
}

export const VOICE_DEPTH_FEATURES: readonly VoiceDepthFeature[] = [
  feature({
    id: "voice-distribution",
    name: "Voice distribution",
    tradition: "Dramatic and lyric practice of attributed speakers, choruses, and refrains",
    definition:
      "How the labelled voices of a piece divide its lines and words, the runs in which each voice holds the floor, the turns between voices, and where a voice returns after an absence.",
    detection:
      "Voice labels are taken exactly as the writer assigned them; runs, turns, returns, thirds, and section tables are counted over written lines in order, with unlabelled lines kept in their own group.",
    limits:
      "An unlabelled line is reported as unlabelled, never assigned a guessed speaker, and a label says nothing by itself about whether two labels are one person in two moods or two people.",
    example: "A holds two lines, B answers for two, then A returns with the opening line.",
  }),
  feature({
    id: "diction-signature",
    name: "Diction signature",
    tradition: "Stylistic description of vocabulary choice and recurrence",
    definition:
      "How much vocabulary a piece uses and reuses — distinct words, single-use words, returning content words, word lengths — and which content words are concentrated in one labelled voice.",
    detection:
      "Words are counted by normalized spelling; content words are those outside the authored stopword list with at least three letters; a signature word meets the stated count and concentration thresholds inside one voice.",
    limits:
      "Spelling is not sense: one spelling in two meanings counts as one word, and type–token ratio falls as any piece lengthens, so it describes this piece at this length only.",
    example: "“River” returns in every voice, while “surely” and “know” sit only in A's lines.",
  }),
  feature({
    id: "sentence-shape",
    name: "Sentence shape",
    tradition: "Rhetorical description of period, fragment, and sentence rhythm",
    definition:
      "How the writing is segmented into sentence-like units: their lengths, how they end, how many share a line, and which words open them repeatedly.",
    detection:
      "Segments split on terminal punctuation clusters inside each line; a segment with no terminal mark is read as open-ended, which is the ordinary shape of a lyric line.",
    limits:
      "Punctuation is the only signal: an unpunctuated line is one open segment however many clauses a reader hears in it, and abbreviations can end a segment early.",
    example: "Five statements of eight or nine words, and one question held to the hook.",
  }),
  feature({
    id: "stance-markers",
    name: "Stance markers",
    tradition: "Rhetorical and linguistic description of certainty, hedging, and emphasis",
    definition:
      "The words that position a speaker toward what is said: certainty, hedging, intensifying, downtoning, negation, and modal words.",
    detection:
      "Original authored word lists per category, matched on normalized spelling with ordinary inflections folded back; a word on two lists is counted in both, openly.",
    limits:
      "A listed word can be quoted, ironic, or spoken by a character the piece disagrees with; the counts describe the words on the page, and the writer's reading settles whose stance each one is.",
    example: "“Surely I know” in the verse, “maybe” and “cannot” beside it, “never” in the hook.",
  }),
  feature({
    id: "address-and-self-reference",
    name: "Address and self-reference",
    tradition: "Lyric apostrophe, epistolary address, and direct audience address",
    definition:
      "Whom the voice speaks as and to: first-person singular and plural, second-person address, imperative candidates, questions, vocative candidates, and words naming the writing itself.",
    detection:
      "Pronoun lists read as written, quoted and unquoted person words counted apart; an imperative candidate is a sentence segment opening with a listed base verb; a vocative candidate is oh, o, hey, or dear with the word after it.",
    limits:
      "“You” may be a lover, the listener, the self, or people in general, and a sentence opening with a base verb may still be a statement; candidates are named as candidates.",
    example: "“Call me when the river rises” addresses a you the piece never names.",
  }),
  feature({
    id: "voice-rhythm",
    name: "Voice rhythm",
    tradition: "Prosodic description of line-length pattern, refrain, and parallelism",
    definition:
      "How line lengths vary and alternate, which whole lines return, and which two-word openings and closings recur across the piece.",
    detection:
      "Line length is counted in words; a repeated line is an exact match of normalized words, and a refrain candidate is a repeated line with at least one return that is not the immediately following line.",
    limits:
      "Word count is not duration: a short line of long words can take longer to say than a long line of short ones, and near-repeats with one word changed are not exact repeats here.",
    example: "Lines alternate nine and eight words, and the opening line returns as the fifth.",
  }),
];

export const VOICE_DEPTH_FEATURE_IDS: readonly VoiceDepthFeatureId[] =
  VOICE_DEPTH_FEATURES.map((f) => f.id);

export function getVoiceDepthFeature(
  id: string,
): VoiceDepthFeature | null {
  return VOICE_DEPTH_FEATURES.find((f) => f.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Stance catalog                                                      */
/* ------------------------------------------------------------------ */

export type StanceCategoryId =
  | "certainty"
  | "hedging"
  | "intensifier"
  | "downtoner"
  | "negation"
  | "modal";

export interface StanceCategory {
  id: StanceCategoryId;
  name: string;
  description: string;
  /** Base forms; ordinary inflections are folded back to these. */
  words: readonly string[];
  provenance: Provenance;
}

export const VOICE_LEXICON_PROVENANCE: Provenance = {
  ...ORIGINAL_PROVENANCE,
  version: VOICE_DEPTH_VERSION,
  note: "Original authored starting vocabulary of stance, person, meta, and imperative-opening words; a writer-extensible list, not a dictionary.",
};

function stanceCategory(
  id: StanceCategoryId,
  name: string,
  description: string,
  words: readonly string[],
): StanceCategory {
  return { id, name, description, words, provenance: VOICE_LEXICON_PROVENANCE };
}

export const STANCE_CATEGORIES: readonly StanceCategory[] = [
  stanceCategory(
    "certainty",
    "Certainty",
    "Words that present what is said as settled: surely, clearly, always.",
    [
      "surely", "certainly", "clearly", "definitely", "indeed", "obviously",
      "truly", "absolutely", "undoubtedly", "plainly", "always",
      "known", "certain", "sure", "plain", "evident",
      "undeniably", "assuredly", "confidently", "exactly", "precisely",
      "forever", "eternally", "wholly", "completely", "entirely", "totally",
      "utterly", "inevitably", "necessarily", "unquestionably", "incontrovertibly",
      "verily", "amen", "fact", "truth",
    ],
  ),
  stanceCategory(
    "hedging",
    "Hedging",
    "Words that leave room around what is said: maybe, perhaps, seems.",
    [
      "maybe", "perhaps", "possibly", "probably", "seem", "seems", "seemed",
      "appear", "appears", "appeared", "likely", "unlikely", "guess",
      "suppose", "supposedly", "apparently", "seemingly", "presumably",
      "roughly", "nearly", "almost", "sometimes", "somewhat", "somehow",
      "somewhere", "someone", "something", "sometime", "often", "usually",
      "generally", "mostly", "mainly", "largely", "partly", "partially",
      "tends", "tend", "inclined", "wonder", "wondering", "hopefully",
      "arguably", "conceivably", "plausibly", "ostensibly",
    ],
  ),
  stanceCategory(
    "intensifier",
    "Intensifier",
    "Words that turn the volume up: very, really, utterly.",
    [
      "very", "really", "so", "too", "extremely", "utterly", "completely",
      "totally", "entirely", "absolutely", "deeply", "truly", "highly",
      "greatly", "strongly", "fiercely", "wildly", "madly", "desperately",
      "terribly", "awfully", "dreadfully", "incredibly", "amazingly",
      "remarkably", "especially", "particularly", "exceptionally",
      "immensely", "vastly", "hugely", "enormously", "tremendously",
      "overwhelmingly", "intensely", "profoundly", "thoroughly", "fully",
      "wholly", "perfectly", "purely", "sheer",
    ],
  ),
  stanceCategory(
    "downtoner",
    "Downtoner",
    "Words that turn the volume down: slightly, barely, merely.",
    [
      "slightly", "somewhat", "rather", "fairly", "barely", "hardly",
      "scarcely", "merely", "simply", "just", "only", "mildly", "partly",
      "partially", "nearly", "almost", "little", "bit", "touch", "trace",
      "hint", "kind", "sort", "quietly", "softly", "gently", "lightly",
      "faintly", "dimly", "vaguely", "loosely", "roughly", "approximately",
      "about", "around", "near", "close",
    ],
  ),
  stanceCategory(
    "negation",
    "Negation",
    "Words that say no: not, never, nobody, cannot.",
    [
      "no", "not", "never", "none", "nobody", "nothing", "nowhere",
      "neither", "nor", "cannot", "can't", "won't", "don't", "doesn't",
      "didn't", "isn't", "aren't", "wasn't", "weren't", "haven't", "hasn't",
      "hadn't", "wouldn't", "couldn't", "shouldn't", "ain't", "nope",
      "nah", "nowise", "nary", "without", "lack", "lacks", "lacking",
      "refuse", "refuses", "refused", "deny", "denies", "denied",
    ],
  ),
  stanceCategory(
    "modal",
    "Modal",
    "Auxiliary words of possibility, obligation, and futurity: can, must, will.",
    [
      "can", "could", "may", "might", "must", "shall", "should", "will",
      "would", "ought", "need", "needs", "needed", "dare", "dares",
      "gonna", "wanna", "gotta", "finna",
    ],
  ),
];

export const STANCE_CATEGORY_IDS: readonly StanceCategoryId[] =
  STANCE_CATEGORIES.map((c) => c.id);

export function getStanceCategory(id: string): StanceCategory | null {
  return STANCE_CATEGORIES.find((c) => c.id === id) ?? null;
}

export function isStanceCategoryId(id: string): id is StanceCategoryId {
  return STANCE_CATEGORY_IDS.includes(id as StanceCategoryId);
}

/* ------------------------------------------------------------------ */
/* Person, meta, imperative, and stopword vocabularies                 */
/* ------------------------------------------------------------------ */

export type PersonKind = "first-singular" | "first-plural" | "second";

export const FIRST_SINGULAR_WORDS: readonly string[] = [
  "i", "me", "my", "mine", "myself", "i'm", "i've", "i'll", "i'd",
];

export const FIRST_PLURAL_WORDS: readonly string[] = [
  "we", "us", "our", "ours", "ourselves", "we're", "we've", "we'll", "we'd",
  "let's",
];

export const SECOND_PERSON_WORDS: readonly string[] = [
  "you", "your", "yours", "yourself", "yourselves", "you're", "you've",
  "you'll", "you'd", "y'all", "ya", "thou", "thee", "thy", "thine",
  "ye",
];

/** Words that name the act or artifact of writing itself. */
export const META_WORDS: readonly string[] = [
  "song", "songs", "story", "stories", "page", "pages", "reader",
  "readers", "listener", "listeners", "verse", "chorus", "hook",
  "chapter", "letter", "letters", "poem", "poems", "rhyme", "rhymes",
  "line", "lines", "word", "words", "voice", "voices", "sing", "sings",
  "singing", "sang", "write", "writes", "writing", "wrote", "written",
  "tell", "tells", "telling", "told", "dear", "diary", "journal",
  "book", "books", "tale", "tales", "ballad", "anthem", "refrain",
];

/** Vocative openers: the word after one is the addressed candidate. */
export const VOCATIVE_WORDS: readonly string[] = ["oh", "o", "hey", "dear"];

/**
 * Base verbs that, opening a sentence segment, make an imperative
 * candidate. A statement can open the same way ("Call me home is
 * what she said"), so these stay candidates.
 */
export const IMPERATIVE_STARTERS: readonly string[] = [
  "call", "come", "go", "stay", "leave", "take", "give", "tell", "say",
  "sing", "listen", "look", "watch", "wait", "hold", "keep", "let",
  "bring", "send", "write", "read", "remember", "forget", "believe",
  "trust", "follow", "run", "walk", "stand", "sit", "rise", "wake",
  "sleep", "dream", "pray", "beg", "ask", "answer", "speak", "shout",
  "whisper", "cry", "laugh", "dance", "play", "stop", "start", "begin",
  "end", "open", "close", "shut", "break", "build", "carry", "drop",
  "lift", "push", "pull", "turn", "face", "meet", "find", "lose",
  "win", "fight", "love", "hate", "kiss", "touch", "breathe", "live",
  "die", "save", "help", "show", "hide", "seek", "choose", "pick",
  "pour", "drink", "eat", "burn", "light", "darken", "forgive",
  "promise", "swear", "hush", "fall", "kneel", "bow",
];

/**
 * Function words excluded from content-word counts. Authored and
 * closed, so content counts are reproducible; a word here can still
 * carry stance, person, or meta readings.
 */
export const VOICE_STOPWORDS: readonly string[] = [
  "the", "a", "an", "and", "or", "but", "if", "then", "than", "so",
  "as", "at", "by", "for", "from", "in", "into", "of", "off", "on",
  "onto", "out", "over", "to", "under", "up", "upon", "with", "within",
  "without", "about", "above", "after", "again", "against", "all",
  "am", "any", "are", "be", "been", "before", "being", "below",
  "between", "both", "did", "do", "does", "doing", "down", "during",
  "each", "few", "further", "had", "has", "have", "having", "he",
  "her", "here", "hers", "herself", "him", "himself", "his", "how",
  "i", "is", "it", "its", "itself", "me", "more", "most", "my",
  "myself", "now", "once", "only", "other", "our", "ours", "ourselves",
  "own", "same", "she", "should", "some", "such", "that", "their",
  "theirs", "them", "themselves", "there", "these", "they", "this",
  "those", "through", "too", "until", "us", "very", "was", "we",
  "were", "what", "when", "where", "which", "while", "who", "whom",
  "why", "will", "you", "your", "yours", "yourself", "yourselves",
  "oh", "o", "hey", "dear", "just", "like", "get", "got", "one",
  "two", "also", "back", "even", "still", "way", "well", "much",
  "many", "per", "via", "among", "along", "across", "behind",
  "beside", "beyond", "plus", "except", "whether", "either", "neither",
  "nor", "not", "no", "yes", "yeah", "okay", "ok",
];

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

export interface VoiceDepthLineInput {
  text: string;
  /** Speaker/voice label as the writer assigned it. */
  voice?: string;
  /** Section label as written, e.g. "Verse 1", "Hook". */
  section?: string;
  /** Stanza the line belongs to, when the caller tracks it. */
  stanzaIndex?: number;
}

export interface VoiceDepthInput {
  lines: readonly (string | VoiceDepthLineInput)[];
  /** Writer-added stance words by category for this reading only. */
  additionalStanceWords?: Partial<Record<StanceCategoryId, readonly string[]>>;
  /** Writer-added meta words (naming the writing) for this reading. */
  additionalMetaWords?: readonly string[];
  /** Writer-added imperative-opening verbs for this reading only. */
  additionalImperativeStarters?: readonly string[];
  /**
   * Words to leave out of every lexicon for this reading — for a
   * word the writer uses in a sense the lexicon does not mean.
   * Excluded words still count as written words and in diction.
   */
  excludedWords?: readonly string[];
  /** Minimum occurrences for a signature word. Default 2. */
  signatureMinCount?: number;
  /** Minimum in-voice share for a signature word. Default 0.75. */
  signatureMinConcentration?: number;
}

/** Lines as an input object, a bare line list, or one text block. */
export type VoiceDepthTextInput =
  | string
  | readonly string[]
  | VoiceDepthInput;

/** Lowercase a word, straighten its apostrophe, strip a possessive. */
export function normalizeVoiceWord(word: string): string {
  const lowered = word.toLowerCase().replace(/’/g, "'");
  return lowered.replace(/'s$/, "").replace(/'$/, "");
}

const EXTRA_BASES: Readonly<Record<string, string>> = {
  knew: "know", known: "know", sang: "sing", sung: "sing",
  wrote: "write", written: "write", told: "tell", said: "say",
  spoke: "speak", spoken: "speak", took: "take", taken: "take",
  gave: "give", given: "give", came: "come", went: "go", gone: "go",
  left: "leave", kept: "keep", held: "hold", brought: "bring",
  sent: "send", thought: "think", felt: "feel", heard: "hear",
  saw: "see", seen: "see", stood: "stand", sat: "sit", ran: "run",
  fell: "fall", rose: "rise", woke: "wake", slept: "sleep",
  dreamt: "dream", broke: "break", broken: "break", chose: "choose",
  chosen: "choose", forgot: "forget", forgotten: "forget",
  forgave: "forgive", swore: "swear", children: "child", men: "man",
  women: "woman", feet: "foot", teeth: "tooth", lives: "life",
  wives: "wife", leaves: "leaf", wolves: "wolf", stories: "story",
  dying: "die", lying: "lie", tying: "tie",
};

/**
 * Candidate base forms for a word, most literal first: the word
 * itself, an irregular base where one is listed, then the ordinary
 * English inflections folded back. Lexicon lookup tries each.
 */
export function voiceWordBases(word: string): string[] {
  const normalized = normalizeVoiceWord(word);
  if (!normalized) return [];
  const bases: string[] = [];
  const add = (candidate: string | null | undefined) => {
    if (candidate && candidate.length >= 2 && !bases.includes(candidate)) {
      bases.push(candidate);
    }
  };
  add(normalized);
  add(EXTRA_BASES[normalized]);
  if (normalized.endsWith("ies") && normalized.length > 4) {
    add(`${normalized.slice(0, -3)}y`);
  }
  if (normalized.endsWith("ing") && normalized.length > 5) {
    const stem = normalized.slice(0, -3);
    add(stem);
    add(`${stem}e`);
    if (stem.length >= 2 && stem[stem.length - 1] === stem[stem.length - 2]) {
      add(stem.slice(0, -1));
    }
  }
  if (normalized.endsWith("ed") && normalized.length > 4) {
    const stem = normalized.slice(0, -2);
    add(stem);
    add(`${stem}e`);
    add(normalized.slice(0, -1));
    if (stem.length >= 2 && stem[stem.length - 1] === stem[stem.length - 2]) {
      add(stem.slice(0, -1));
    }
  }
  if (normalized.endsWith("es") && normalized.length > 3) {
    add(normalized.slice(0, -2));
    add(normalized.slice(0, -1));
  }
  if (
    normalized.endsWith("s") &&
    !normalized.endsWith("ss") &&
    normalized.length > 3
  ) {
    add(normalized.slice(0, -1));
  }
  if (normalized.endsWith("ly") && normalized.length > 4) {
    add(normalized.slice(0, -2));
  }
  if (normalized.endsWith("est") && normalized.length > 5) {
    add(normalized.slice(0, -3));
  }
  if (normalized.endsWith("er") && normalized.length > 4) {
    add(normalized.slice(0, -2));
  }
  return bases;
}

/** True for n't / 're / 've / 'll / 'd / 'm forms; possessive 's is not. */
export function isVoiceContraction(word: string): boolean {
  const lowered = word.toLowerCase().replace(/’/g, "'");
  return /(?:n't|'(?:re|ve|ll|d|m))$/.test(lowered);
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
  isContraction: boolean;
  /** Inside a double-quoted span on the same line. */
  inQuotes: boolean;
  stanceCategories: readonly StanceCategoryId[];
  stanceBase: string | null;
  person: PersonKind | null;
  meta: boolean;
  metaBase: string | null;
  imperativeStarter: boolean;
  stopword: boolean;
  content: boolean;
}

interface ParsedLine {
  index: number;
  text: string;
  section: string | null;
  voice: string | null;
  stanzaIndex: number | null;
  tokens: readonly Token[];
  wordTokens: readonly Token[];
  written: boolean;
  writtenOrdinal: number;
}

interface Lexicon {
  stanceByBase: ReadonlyMap<string, readonly StanceCategoryId[]>;
  metaWords: ReadonlySet<string>;
  imperativeStarters: ReadonlySet<string>;
  excluded: ReadonlySet<string>;
  signatureMinCount: number;
  signatureMinConcentration: number;
  notes: readonly string[];
}

interface ParsedInput {
  lines: readonly ParsedLine[];
  writtenLines: readonly ParsedLine[];
  lexicon: Lexicon;
}

function wordSet(
  words: readonly string[],
  excluded: ReadonlySet<string>,
  notes: string[],
  label: string,
): Set<string> {
  const set = new Set<string>();
  for (const word of words) {
    const base = normalizeVoiceWord(word);
    if (!base) continue;
    if (base.includes(" ")) {
      notes.push(
        `The additional ${label} word "${word}" contains a space and was left out; lexicon entries are single words.`,
      );
      continue;
    }
    if (!excluded.has(base)) set.add(base);
  }
  return set;
}

function buildLexicon(input: VoiceDepthInput): Lexicon {
  const notes: string[] = [];
  const excluded = new Set<string>();
  for (const word of input.excludedWords ?? []) {
    const normalized = normalizeVoiceWord(word);
    if (normalized) excluded.add(normalized);
  }
  if (excluded.size > 0) {
    notes.push(
      `${excluded.size} excluded ${excluded.size === 1 ? "word was" : "words were"} left out of every lexicon for this reading: ${[...excluded].sort().join(", ")}.`,
    );
  }

  const stanceMap = new Map<string, StanceCategoryId[]>();
  const addStance = (word: string, category: StanceCategoryId) => {
    const base = normalizeVoiceWord(word);
    if (!base || base.includes(" ") || excluded.has(base)) return;
    const existing = stanceMap.get(base) ?? [];
    if (!existing.includes(category)) {
      existing.push(category);
      stanceMap.set(base, existing);
    }
  };
  for (const category of STANCE_CATEGORIES) {
    for (const word of category.words) addStance(word, category.id);
  }
  for (const [categoryId, words] of Object.entries(
    input.additionalStanceWords ?? {},
  )) {
    if (!isStanceCategoryId(categoryId)) {
      notes.push(
        `Additional stance words for the unknown category "${categoryId}" were left out; the categories are: ${STANCE_CATEGORY_IDS.join(", ")}.`,
      );
      continue;
    }
    for (const word of words ?? []) {
      if (normalizeVoiceWord(word).includes(" ")) {
        notes.push(
          `The additional stance word "${word}" contains a space and was left out; lexicon entries are single words.`,
        );
        continue;
      }
      addStance(word, categoryId);
    }
  }
  for (const [base, ids] of stanceMap) {
    stanceMap.set(base, STANCE_CATEGORY_IDS.filter((id) => ids.includes(id)));
  }

  const metaWords = wordSet(META_WORDS, excluded, notes, "meta");
  for (const word of wordSet(input.additionalMetaWords ?? [], excluded, notes, "meta")) {
    metaWords.add(word);
  }
  const imperativeStarters = wordSet(
    IMPERATIVE_STARTERS,
    excluded,
    notes,
    "imperative-starter",
  );
  for (const word of wordSet(
    input.additionalImperativeStarters ?? [],
    excluded,
    notes,
    "imperative-starter",
  )) {
    imperativeStarters.add(word);
  }

  let signatureMinCount = DEFAULT_SIGNATURE_MIN_COUNT;
  if (input.signatureMinCount !== undefined) {
    if (
      Number.isFinite(input.signatureMinCount) &&
      input.signatureMinCount >= 1
    ) {
      signatureMinCount = Math.floor(input.signatureMinCount);
    } else {
      notes.push(
        `The signature minimum count ${input.signatureMinCount} is not a count of one or more, so the default of ${DEFAULT_SIGNATURE_MIN_COUNT} was used.`,
      );
    }
  }
  let signatureMinConcentration = DEFAULT_SIGNATURE_MIN_CONCENTRATION;
  if (input.signatureMinConcentration !== undefined) {
    if (
      Number.isFinite(input.signatureMinConcentration) &&
      input.signatureMinConcentration > 0 &&
      input.signatureMinConcentration <= 1
    ) {
      signatureMinConcentration = input.signatureMinConcentration;
    } else {
      notes.push(
        `The signature minimum concentration ${input.signatureMinConcentration} is not a share between zero and one, so the default of ${DEFAULT_SIGNATURE_MIN_CONCENTRATION} was used.`,
      );
    }
  }

  return {
    stanceByBase: stanceMap,
    metaWords,
    imperativeStarters,
    excluded,
    signatureMinCount,
    signatureMinConcentration,
    notes,
  };
}

const TOKEN_PATTERN =
  /[A-Za-zÀ-ÖØ-öø-ÿ]+(?:['’][A-Za-zÀ-ÖØ-öø-ÿ]+)?|\d+(?:[.,]\d+)?/g;

const STOPWORD_SET: ReadonlySet<string> = new Set(VOICE_STOPWORDS);
const FIRST_SINGULAR_SET: ReadonlySet<string> = new Set(FIRST_SINGULAR_WORDS);
const FIRST_PLURAL_SET: ReadonlySet<string> = new Set(FIRST_PLURAL_WORDS);
const SECOND_PERSON_SET: ReadonlySet<string> = new Set(SECOND_PERSON_WORDS);

function personOf(normalized: string): PersonKind | null {
  if (FIRST_SINGULAR_SET.has(normalized)) return "first-singular";
  if (FIRST_PLURAL_SET.has(normalized)) return "first-plural";
  if (SECOND_PERSON_SET.has(normalized)) return "second";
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
  // An unclosed quote runs to the end of the line, as written.
  if (openAt !== null) spans.push([openAt, text.length]);
  return spans;
}

function classifyToken(
  token: Omit<
    Token,
    | "stanceCategories"
    | "stanceBase"
    | "person"
    | "meta"
    | "metaBase"
    | "imperativeStarter"
    | "stopword"
    | "content"
  >,
  lexicon: Lexicon,
): Token {
  const stopword = STOPWORD_SET.has(token.normalized);
  const content = !token.isNumber && !stopword && token.normalized.length >= 3;
  if (token.isNumber) {
    return {
      ...token,
      stanceCategories: [],
      stanceBase: null,
      person: null,
      meta: false,
      metaBase: null,
      imperativeStarter: false,
      stopword: false,
      content: false,
    };
  }
  const excluded =
    lexicon.excluded.has(token.normalized) ||
    token.bases.some((base) => lexicon.excluded.has(base));
  if (excluded) {
    return {
      ...token,
      stanceCategories: [],
      stanceBase: null,
      person: null,
      meta: false,
      metaBase: null,
      imperativeStarter: false,
      stopword,
      content,
    };
  }
  const stanceSet = new Set<StanceCategoryId>();
  let stanceBase: string | null = null;
  for (const base of token.bases) {
    const categories = lexicon.stanceByBase.get(base);
    if (categories && categories.length > 0) {
      // The exact listed form is the evidence word ("surely", not
      // its folded base "sure"); folding only names a match when
      // the written form itself is not listed.
      if (
        base === token.normalized ||
        stanceBase === null ||
        (stanceBase !== token.normalized && base.length < stanceBase.length)
      ) {
        stanceBase = base;
      }
      for (const id of categories) stanceSet.add(id);
    }
  }
  let metaBase: string | null = null;
  for (const base of token.bases) {
    if (lexicon.metaWords.has(base)) {
      if (
        base === token.normalized ||
        metaBase === null ||
        (metaBase !== token.normalized && base.length < metaBase.length)
      ) {
        metaBase = base;
      }
    }
  }
  return {
    ...token,
    stanceCategories: STANCE_CATEGORY_IDS.filter((id) => stanceSet.has(id)),
    stanceBase,
    person: personOf(token.normalized),
    meta: metaBase !== null,
    metaBase,
    imperativeStarter: token.bases.some((base) =>
      lexicon.imperativeStarters.has(base),
    ),
    stopword,
    content,
  };
}

function tokenizeLine(
  text: string,
  lineIndex: number,
  lexicon: Lexicon,
): Token[] {
  const spans = quotedSpans(text);
  const tokens: Token[] = [];
  for (const match of text.matchAll(TOKEN_PATTERN)) {
    const raw = match[0];
    const start = match.index ?? 0;
    const isNumber = /^\d/.test(raw);
    tokens.push(
      classifyToken(
        {
          text: raw,
          normalized: isNumber ? raw : normalizeVoiceWord(raw),
          bases: isNumber ? [raw] : voiceWordBases(raw),
          lineIndex,
          tokenIndex: tokens.length,
          start,
          end: start + raw.length,
          isNumber,
          isContraction: !isNumber && isVoiceContraction(raw),
          inQuotes: spans.some(([a, b]) => start > a && start < b),
        },
        lexicon,
      ),
    );
  }
  return tokens;
}

function normalizeInput(input: VoiceDepthTextInput): VoiceDepthInput {
  if (typeof input === "string") return { lines: input.split("\n") };
  if ("lines" in input) return input;
  return { lines: input };
}

function parseInput(rawInput: VoiceDepthTextInput): ParsedInput {
  const input = normalizeInput(rawInput);
  const lexicon = buildLexicon(input);
  let writtenOrdinal = 0;
  const lines: ParsedLine[] = (input.lines ?? []).map((line, index) => {
    const text = typeof line === "string" ? line : (line?.text ?? "");
    const tokens = tokenizeLine(text, index, lexicon);
    const written = tokens.length > 0;
    return {
      index,
      text,
      section:
        typeof line === "string" ? null : (line?.section?.trim() || null),
      voice: typeof line === "string" ? null : (line?.voice?.trim() || null),
      stanzaIndex:
        typeof line === "string" ? null : (line?.stanzaIndex ?? null),
      tokens,
      wordTokens: tokens.filter((t) => !t.isNumber),
      written,
      writtenOrdinal: written ? writtenOrdinal++ : -1,
    };
  });
  return {
    lines,
    writtenLines: lines.filter((line) => line.written),
    lexicon,
  };
}

/* ------------------------------------------------------------------ */
/* Shared statistics                                                   */
/* ------------------------------------------------------------------ */

export interface LengthStats {
  count: number;
  total: number;
  mean: number;
  median: number;
  min: number;
  max: number;
  /** Population standard deviation; 0 when there is nothing to vary. */
  standardDeviation: number;
}

function lengthStats(values: readonly number[]): LengthStats {
  if (values.length === 0) {
    return {
      count: 0,
      total: 0,
      mean: 0,
      median: 0,
      min: 0,
      max: 0,
      standardDeviation: 0,
    };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const total = values.reduce((sum, v) => sum + v, 0);
  const mean = total / values.length;
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 1
      ? sorted[mid]
      : (sorted[mid - 1] + sorted[mid]) / 2;
  const variance =
    values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length;
  return {
    count: values.length,
    total,
    mean,
    median,
    min: sorted[0],
    max: sorted[sorted.length - 1],
    standardDeviation: Math.sqrt(variance),
  };
}

function share(part: number, whole: number): number {
  return whole === 0 ? 0 : part / whole;
}

function per100(part: number, whole: number): number {
  return whole === 0 ? 0 : (part / whole) * 100;
}

function plural(count: number, word: string): string {
  return count === 1 ? word : `${word}s`;
}

export type VoiceThirdId = "beginning" | "middle" | "end";

export const VOICE_THIRD_IDS: readonly VoiceThirdId[] = [
  "beginning",
  "middle",
  "end",
];

/** Third of the piece a written-line ordinal falls in. */
function thirdOf(writtenOrdinal: number, writtenCount: number): VoiceThirdId {
  if (writtenCount === 0) return "beginning";
  const position = Math.floor((writtenOrdinal * 3) / writtenCount);
  return VOICE_THIRD_IDS[Math.min(2, position)];
}

function emptyNotes(parsed: ParsedInput): string[] {
  return parsed.writtenLines.length === 0
    ? ["No written lines yet, so every count in this reading is zero."]
    : [];
}

/** Voice labels in first-appearance order, unlabelled (null) included. */
function voiceOrder(parsed: ParsedInput): readonly (string | null)[] {
  const order: (string | null)[] = [];
  for (const line of parsed.writtenLines) {
    if (!order.includes(line.voice)) order.push(line.voice);
  }
  return order;
}

function wordCountOf(lines: readonly ParsedLine[]): number {
  return lines.reduce((sum, line) => sum + line.wordTokens.length, 0);
}

/* ------------------------------------------------------------------ */
/* Single-word classification                                          */
/* ------------------------------------------------------------------ */

export interface VoiceWordClassification {
  word: string;
  normalized: string;
  /** First base any lexicon matched; the normalized word when none did. */
  baseWord: string;
  stanceCategories: readonly StanceCategoryId[];
  person: PersonKind | null;
  meta: boolean;
  imperativeStarter: boolean;
  vocative: boolean;
  stopword: boolean;
  contentWord: boolean;
  contraction: boolean;
}

export function classifyVoiceWord(word: string): VoiceWordClassification {
  const lexicon = buildLexicon({ lines: [] });
  const tokens = tokenizeLine(word, 0, lexicon);
  const token = tokens.find((t) => !t.isNumber);
  const normalized = normalizeVoiceWord(word);
  if (!token) {
    return {
      word,
      normalized,
      baseWord: normalized,
      stanceCategories: [],
      person: null,
      meta: false,
      imperativeStarter: false,
      vocative: false,
      stopword: false,
      contentWord: false,
      contraction: isVoiceContraction(word),
    };
  }
  return {
    word,
    normalized: token.normalized,
    baseWord: token.stanceBase ?? token.metaBase ?? token.normalized,
    stanceCategories: token.stanceCategories,
    person: token.person,
    meta: token.meta,
    imperativeStarter: token.imperativeStarter,
    vocative: VOCATIVE_WORDS.includes(token.normalized),
    stopword: token.stopword,
    contentWord: token.content,
    contraction: token.isContraction,
  };
}

/* ------------------------------------------------------------------ */
/* 1. Voice distribution                                               */
/* ------------------------------------------------------------------ */

export interface VoiceRun {
  voice: string | null;
  startLineIndex: number;
  endLineIndex: number;
  /** Written lines in the run; blank lines neither extend nor break it. */
  length: number;
  lineIndices: readonly number[];
  wordCount: number;
}

export interface VoiceTransition {
  from: string | null;
  to: string | null;
  count: number;
  /** Line index where the incoming voice starts, per transition. */
  lineIndices: readonly number[];
}

export interface VoiceReturn {
  voice: string | null;
  lineIndex: number;
  /** Written lines by other voices since this voice last appeared. */
  absenceLength: number;
}

export interface VoiceThirdCount {
  third: VoiceThirdId;
  lineCount: number;
  wordCount: number;
}

export interface VoiceProfile {
  /** The writer's label; null for unlabelled lines. */
  voice: string | null;
  lineCount: number;
  wordCount: number;
  lineShare: number;
  wordShare: number;
  firstLineIndex: number;
  lastLineIndex: number;
  runCount: number;
  longestRunLength: number;
  returnCount: number;
  sections: readonly string[];
  thirds: readonly VoiceThirdCount[];
}

export interface VoiceSectionProfile {
  section: string | null;
  lineCount: number;
  wordCount: number;
  voices: readonly { voice: string | null; lineCount: number; wordCount: number }[];
}

export interface VoiceDistributionResult {
  writtenLineCount: number;
  wordCount: number;
  tokenCount: number;
  /** Distinct labelled voices; unlabelled lines are not a voice. */
  labelledVoiceCount: number;
  unlabelledLineCount: number;
  unlabelledWordCount: number;
  unlabelledLineShare: number;
  /** In first-appearance order, unlabelled group included where it falls. */
  voices: readonly VoiceProfile[];
  runs: readonly VoiceRun[];
  /** Runs in total; each run after the first begins with a turn. */
  runCount: number;
  turnCount: number;
  transitions: readonly VoiceTransition[];
  longestRun: VoiceRun | null;
  returns: readonly VoiceReturn[];
  openingVoice: string | null;
  closingVoice: string | null;
  sections: readonly VoiceSectionProfile[];
  thirds: readonly {
    third: VoiceThirdId;
    lineCount: number;
    wordCount: number;
    voices: readonly { voice: string | null; lineCount: number }[];
  }[];
  notes: readonly string[];
}

function distributionResult(parsed: ParsedInput): VoiceDistributionResult {
  const written = parsed.writtenLines;
  const totalWords = wordCountOf(written);
  const order = voiceOrder(parsed);

  const runs: VoiceRun[] = [];
  for (const line of written) {
    const last = runs[runs.length - 1];
    if (last && last.voice === line.voice) {
      runs[runs.length - 1] = {
        ...last,
        endLineIndex: line.index,
        length: last.length + 1,
        lineIndices: [...last.lineIndices, line.index],
        wordCount: last.wordCount + line.wordTokens.length,
      };
    } else {
      runs.push({
        voice: line.voice,
        startLineIndex: line.index,
        endLineIndex: line.index,
        length: 1,
        lineIndices: [line.index],
        wordCount: line.wordTokens.length,
      });
    }
  }

  const transitionMap = new Map<string, VoiceTransition>();
  for (let i = 1; i < runs.length; i++) {
    const from = runs[i - 1].voice;
    const to = runs[i].voice;
    const key = `${from ?? "\u0000"}\u0001${to ?? "\u0000"}`;
    const existing = transitionMap.get(key);
    if (existing) {
      transitionMap.set(key, {
        ...existing,
        count: existing.count + 1,
        lineIndices: [...existing.lineIndices, runs[i].startLineIndex],
      });
    } else {
      transitionMap.set(key, {
        from,
        to,
        count: 1,
        lineIndices: [runs[i].startLineIndex],
      });
    }
  }
  const transitions = [...transitionMap.values()].sort(
    (a, b) =>
      b.count - a.count ||
      String(a.from).localeCompare(String(b.from)) ||
      String(a.to).localeCompare(String(b.to)),
  );

  const returns: VoiceReturn[] = [];
  const lastOrdinalByVoice = new Map<string | null, number>();
  for (const line of written) {
    const previous = lastOrdinalByVoice.get(line.voice);
    if (previous !== undefined) {
      const absence = line.writtenOrdinal - previous - 1;
      if (absence >= VOICE_RETURN_MIN_ABSENCE) {
        returns.push({
          voice: line.voice,
          lineIndex: line.index,
          absenceLength: absence,
        });
      }
    }
    lastOrdinalByVoice.set(line.voice, line.writtenOrdinal);
  }

  const voices: VoiceProfile[] = order.map((voice) => {
    const lines = written.filter((line) => line.voice === voice);
    const voiceRuns = runs.filter((run) => run.voice === voice);
    const sections: string[] = [];
    for (const line of lines) {
      if (line.section !== null && !sections.includes(line.section)) {
        sections.push(line.section);
      }
    }
    return {
      voice,
      lineCount: lines.length,
      wordCount: wordCountOf(lines),
      lineShare: share(lines.length, written.length),
      wordShare: share(wordCountOf(lines), totalWords),
      firstLineIndex: lines[0]?.index ?? -1,
      lastLineIndex: lines[lines.length - 1]?.index ?? -1,
      runCount: voiceRuns.length,
      longestRunLength: Math.max(0, ...voiceRuns.map((r) => r.length)),
      returnCount: returns.filter((r) => r.voice === voice).length,
      sections,
      thirds: VOICE_THIRD_IDS.map((third) => {
        const inThird = lines.filter(
          (line) => thirdOf(line.writtenOrdinal, written.length) === third,
        );
        return {
          third,
          lineCount: inThird.length,
          wordCount: wordCountOf(inThird),
        };
      }),
    };
  });

  const sectionOrder: (string | null)[] = [];
  for (const line of written) {
    if (!sectionOrder.includes(line.section)) sectionOrder.push(line.section);
  }
  const sections: VoiceSectionProfile[] = sectionOrder.map((section) => {
    const lines = written.filter((line) => line.section === section);
    return {
      section,
      lineCount: lines.length,
      wordCount: wordCountOf(lines),
      voices: order
        .map((voice) => {
          const voiceLines = lines.filter((line) => line.voice === voice);
          return {
            voice,
            lineCount: voiceLines.length,
            wordCount: wordCountOf(voiceLines),
          };
        })
        .filter((entry) => entry.lineCount > 0),
    };
  });

  const thirds = VOICE_THIRD_IDS.map((third) => {
    const lines = written.filter(
      (line) => thirdOf(line.writtenOrdinal, written.length) === third,
    );
    return {
      third,
      lineCount: lines.length,
      wordCount: wordCountOf(lines),
      voices: order
        .map((voice) => ({
          voice,
          lineCount: lines.filter((line) => line.voice === voice).length,
        }))
        .filter((entry) => entry.lineCount > 0),
    };
  });

  const unlabelled = written.filter((line) => line.voice === null);
  const labelledVoiceCount = order.filter((voice) => voice !== null).length;

  const notes = [...emptyNotes(parsed), ...parsed.lexicon.notes];
  if (written.length > 0 && labelledVoiceCount === 0) {
    notes.push(
      "No line carries a voice label, so the whole piece reads as one unlabelled voice; labelling lines is what lets voices be told apart here.",
    );
  }
  if (written.length > 0 && unlabelled.length > 0 && labelledVoiceCount > 0) {
    notes.push(
      `${unlabelled.length} written ${plural(unlabelled.length, "line")} carry no voice label and are reported as unlabelled, never assigned a guessed speaker.`,
    );
  }
  if (labelledVoiceCount === 1 && unlabelled.length === 0 && written.length > 0) {
    notes.push(
      "One labelled voice carries the whole piece; distribution, turns, and returns describe that single-voice shape.",
    );
  }

  return {
    writtenLineCount: written.length,
    wordCount: totalWords,
    tokenCount: written.reduce((sum, line) => sum + line.tokens.length, 0),
    labelledVoiceCount,
    unlabelledLineCount: unlabelled.length,
    unlabelledWordCount: wordCountOf(unlabelled),
    unlabelledLineShare: share(unlabelled.length, written.length),
    voices,
    runs,
    runCount: runs.length,
    turnCount: Math.max(0, runs.length - 1),
    transitions,
    longestRun:
      runs.length === 0
        ? null
        : [...runs].sort(
            (a, b) => b.length - a.length || a.startLineIndex - b.startLineIndex,
          )[0],
    returns,
    openingVoice: written[0]?.voice ?? null,
    closingVoice: written[written.length - 1]?.voice ?? null,
    sections,
    thirds,
    notes,
  };
}

export function analyzeVoiceDistribution(
  input: VoiceDepthTextInput,
): VoiceDistributionResult {
  return distributionResult(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* 2. Diction signature                                                */
/* ------------------------------------------------------------------ */

export interface VoiceWordCount {
  word: string;
  count: number;
  lineIndices: readonly number[];
  voices: readonly (string | null)[];
}

export interface SignatureWord {
  word: string;
  /** Occurrences inside this voice. */
  count: number;
  /** Occurrences in the whole piece. */
  totalCount: number;
  /** Share of the word's occurrences inside this voice. */
  concentration: number;
  lineIndices: readonly number[];
}

export interface VoiceDictionProfile {
  voice: string | null;
  wordCount: number;
  distinctWordCount: number;
  typeTokenRatio: number;
  contentWordCount: number;
  distinctContentWordCount: number;
  meanWordLength: number;
  signatureWords: readonly SignatureWord[];
}

export interface VoiceVocabularyOverlap {
  voiceA: string;
  voiceB: string;
  sharedDistinctWordCount: number;
  unionDistinctWordCount: number;
  /** Shared distinct words over the union; 0 when both are empty. */
  jaccard: number;
  sharedWords: readonly string[];
}

export interface DictionSignatureResult {
  writtenLineCount: number;
  wordCount: number;
  distinctWordCount: number;
  typeTokenRatio: number;
  /** Distinct words used exactly once. */
  singleUseWordCount: number;
  singleUseShareOfDistinct: number;
  /** Distinct words used more than once. */
  returningWordCount: number;
  contentWordCount: number;
  distinctContentWordCount: number;
  contentShareOfWords: number;
  /** Most frequent content words, count then spelling. */
  topContentWords: readonly VoiceWordCount[];
  meanWordLength: number;
  wordLengthBuckets: readonly {
    bucket: "1-3" | "4-6" | "7-9" | "10+";
    count: number;
    share: number;
  }[];
  longWordCount: number;
  longWordShare: number;
  contractionCount: number;
  contractionShare: number;
  signatureMinCount: number;
  signatureMinConcentration: number;
  voices: readonly VoiceDictionProfile[];
  overlaps: readonly VoiceVocabularyOverlap[];
  notes: readonly string[];
}

function wordCounts(
  lines: readonly ParsedLine[],
  contentOnly: boolean,
): Map<string, { count: number; lineIndices: number[]; voices: (string | null)[] }> {
  const map = new Map<
    string,
    { count: number; lineIndices: number[]; voices: (string | null)[] }
  >();
  for (const line of lines) {
    for (const token of line.wordTokens) {
      if (contentOnly && !token.content) continue;
      const entry = map.get(token.normalized) ?? {
        count: 0,
        lineIndices: [],
        voices: [],
      };
      entry.count++;
      if (!entry.lineIndices.includes(line.index)) {
        entry.lineIndices.push(line.index);
      }
      if (!entry.voices.includes(line.voice)) entry.voices.push(line.voice);
      map.set(token.normalized, entry);
    }
  }
  return map;
}

function dictionResult(parsed: ParsedInput): DictionSignatureResult {
  const written = parsed.writtenLines;
  const totalWords = wordCountOf(written);
  const allCounts = wordCounts(written, false);
  const contentCounts = wordCounts(written, true);
  const contentTotal = [...contentCounts.values()].reduce(
    (sum, entry) => sum + entry.count,
    0,
  );
  const singleUse = [...allCounts.values()].filter((e) => e.count === 1).length;

  const lengths: number[] = [];
  let contractionCount = 0;
  for (const line of written) {
    for (const token of line.wordTokens) {
      lengths.push(token.normalized.replace(/'/g, "").length);
      if (token.isContraction) contractionCount++;
    }
  }
  const bucketOf = (length: number): "1-3" | "4-6" | "7-9" | "10+" =>
    length <= 3 ? "1-3" : length <= 6 ? "4-6" : length <= 9 ? "7-9" : "10+";
  const bucketIds = ["1-3", "4-6", "7-9", "10+"] as const;
  const wordLengthBuckets = bucketIds.map((bucket) => {
    const count = lengths.filter((length) => bucketOf(length) === bucket).length;
    return { bucket, count, share: share(count, lengths.length) };
  });
  const longWordCount = lengths.filter(
    (length) => length >= LONG_WORD_MIN_LETTERS,
  ).length;

  const topContentWords: VoiceWordCount[] = [...contentCounts.entries()]
    .map(([word, entry]) => ({
      word,
      count: entry.count,
      lineIndices: entry.lineIndices,
      voices: entry.voices,
    }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
    .slice(0, 20);

  const order = voiceOrder(parsed);
  const voices: VoiceDictionProfile[] = order.map((voice) => {
    const lines = written.filter((line) => line.voice === voice);
    const voiceAll = wordCounts(lines, false);
    const voiceContent = wordCounts(lines, true);
    const voiceWords = wordCountOf(lines);
    const voiceLengths = lines.flatMap((line) =>
      line.wordTokens.map((t) => t.normalized.replace(/'/g, "").length),
    );
    const signatureWords: SignatureWord[] =
      voice === null
        ? []
        : [...voiceContent.entries()]
            .filter(([, entry]) => entry.count >= parsed.lexicon.signatureMinCount)
            .map(([word, entry]) => {
              const totalCount = contentCounts.get(word)?.count ?? entry.count;
              return {
                word,
                count: entry.count,
                totalCount,
                concentration: share(entry.count, totalCount),
                lineIndices: entry.lineIndices,
              };
            })
            .filter(
              (entry) =>
                entry.concentration >= parsed.lexicon.signatureMinConcentration,
            )
            .sort(
              (a, b) =>
                b.count - a.count ||
                b.concentration - a.concentration ||
                a.word.localeCompare(b.word),
            );
    return {
      voice,
      wordCount: voiceWords,
      distinctWordCount: voiceAll.size,
      typeTokenRatio: share(voiceAll.size, voiceWords),
      contentWordCount: [...voiceContent.values()].reduce(
        (sum, entry) => sum + entry.count,
        0,
      ),
      distinctContentWordCount: voiceContent.size,
      meanWordLength:
        voiceLengths.length === 0
          ? 0
          : voiceLengths.reduce((sum, v) => sum + v, 0) / voiceLengths.length,
      signatureWords,
    };
  });

  const labelled = order.filter(
    (voice): voice is string => voice !== null,
  );
  const vocabularyByVoice = new Map<string, Set<string>>();
  for (const voice of labelled) {
    vocabularyByVoice.set(
      voice,
      new Set(
        wordCounts(
          written.filter((line) => line.voice === voice),
          false,
        ).keys(),
      ),
    );
  }
  const overlaps: VoiceVocabularyOverlap[] = [];
  for (let i = 0; i < labelled.length; i++) {
    for (let j = i + 1; j < labelled.length; j++) {
      const a = vocabularyByVoice.get(labelled[i]) ?? new Set<string>();
      const b = vocabularyByVoice.get(labelled[j]) ?? new Set<string>();
      const sharedWords = [...a].filter((word) => b.has(word)).sort();
      const union = new Set([...a, ...b]).size;
      overlaps.push({
        voiceA: labelled[i],
        voiceB: labelled[j],
        sharedDistinctWordCount: sharedWords.length,
        unionDistinctWordCount: union,
        jaccard: share(sharedWords.length, union),
        sharedWords,
      });
    }
  }

  const notes = [...emptyNotes(parsed), ...parsed.lexicon.notes];
  if (written.length > 0 && totalWords < 50) {
    notes.push(
      `At ${totalWords} written ${plural(totalWords, "word")} this is a small sample for diction: distinct-word and signature counts describe these lines and can shift quickly as more lines arrive.`,
    );
  }
  if (written.length > 0 && labelled.length < 2) {
    notes.push(
      "Vocabulary overlap and signature concentration need at least two labelled voices; with fewer, diction is described for the piece as a whole.",
    );
  }
  notes.push(
    "Type–token ratio falls as any piece lengthens, so it describes this piece at this length and is not a comparison across very different lengths.",
  );

  return {
    writtenLineCount: written.length,
    wordCount: totalWords,
    distinctWordCount: allCounts.size,
    typeTokenRatio: share(allCounts.size, totalWords),
    singleUseWordCount: singleUse,
    singleUseShareOfDistinct: share(singleUse, allCounts.size),
    returningWordCount: allCounts.size - singleUse,
    contentWordCount: contentTotal,
    distinctContentWordCount: contentCounts.size,
    contentShareOfWords: share(contentTotal, totalWords),
    topContentWords,
    meanWordLength:
      lengths.length === 0
        ? 0
        : lengths.reduce((sum, v) => sum + v, 0) / lengths.length,
    wordLengthBuckets,
    longWordCount,
    longWordShare: share(longWordCount, lengths.length),
    contractionCount,
    contractionShare: share(contractionCount, totalWords),
    signatureMinCount: parsed.lexicon.signatureMinCount,
    signatureMinConcentration: parsed.lexicon.signatureMinConcentration,
    voices,
    overlaps,
    notes,
  };
}

export function analyzeDictionSignature(
  input: VoiceDepthTextInput,
): DictionSignatureResult {
  return dictionResult(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Sentence segments (shared by shape and address)                     */
/* ------------------------------------------------------------------ */

export type SegmentKind =
  | "statement"
  | "question"
  | "exclamation"
  | "ellipsis"
  | "open";

export const SEGMENT_KINDS: readonly SegmentKind[] = [
  "statement",
  "question",
  "exclamation",
  "ellipsis",
  "open",
];

interface Segment {
  lineIndex: number;
  segmentIndex: number;
  text: string;
  kind: SegmentKind;
  tokens: readonly Token[];
  wordCount: number;
  openingWord: string | null;
  closingWord: string | null;
}

function segmentsOf(line: ParsedLine): Segment[] {
  const segments: Segment[] = [];
  const text = line.text;
  let start = 0;
  const push = (end: number, terminal: string) => {
    const raw = text.slice(start, end);
    const tokens = line.wordTokens.filter(
      (token) => token.start >= start && token.start < end,
    );
    if (tokens.length === 0) return;
    const kind: SegmentKind = terminal.includes("?")
      ? "question"
      : terminal.includes("!")
        ? "exclamation"
        : terminal.includes("…") || terminal.includes("...")
          ? "ellipsis"
          : terminal.includes(".")
            ? "statement"
            : "open";
    segments.push({
      lineIndex: line.index,
      segmentIndex: segments.length,
      text: raw.trim(),
      kind,
      tokens,
      wordCount: tokens.length,
      openingWord: tokens[0]?.normalized ?? null,
      closingWord: tokens[tokens.length - 1]?.normalized ?? null,
    });
  };
  let i = 0;
  while (i < text.length) {
    if (".!?…".includes(text[i])) {
      let j = i;
      while (j < text.length && ".!?…".includes(text[j])) j++;
      // Closing quotes and brackets belong to the segment they close.
      let k = j;
      while (k < text.length && "\"'”’)".includes(text[k])) k++;
      push(k, text.slice(i, j));
      start = k;
      i = k;
    } else {
      i++;
    }
  }
  if (start < text.length) push(text.length, "");
  return segments;
}

function allSegments(parsed: ParsedInput): Segment[] {
  return parsed.writtenLines.flatMap((line) => segmentsOf(line));
}

/* ------------------------------------------------------------------ */
/* 3. Sentence shape                                                   */
/* ------------------------------------------------------------------ */

export interface SegmentProfile {
  lineIndex: number;
  segmentIndex: number;
  voice: string | null;
  section: string | null;
  text: string;
  kind: SegmentKind;
  wordCount: number;
  openingWord: string | null;
  closingWord: string | null;
}

export interface OpeningWordCount {
  word: string;
  count: number;
  lineIndices: readonly number[];
}

export interface VoiceSentenceProfile {
  voice: string | null;
  segmentCount: number;
  meanSegmentWords: number;
  medianSegmentWords: number;
  questionCount: number;
  exclamationCount: number;
  openCount: number;
}

export interface SentenceShapeResult {
  writtenLineCount: number;
  wordCount: number;
  segmentCount: number;
  segmentsPerLine: number;
  multiSegmentLineCount: number;
  multiSegmentLineIndices: readonly number[];
  segmentWordStats: LengthStats;
  shortSegmentCount: number;
  mediumSegmentCount: number;
  longSegmentCount: number;
  kindCounts: readonly { kind: SegmentKind; count: number; share: number }[];
  segments: readonly SegmentProfile[];
  /** Words opening at least two segments, count then spelling. */
  recurringOpeningWords: readonly OpeningWordCount[];
  recurringClosingWords: readonly OpeningWordCount[];
  voices: readonly VoiceSentenceProfile[];
  notes: readonly string[];
}

function recurringWords(
  segments: readonly Segment[],
  pick: (segment: Segment) => string | null,
): OpeningWordCount[] {
  const map = new Map<string, { count: number; lineIndices: number[] }>();
  for (const segment of segments) {
    const word = pick(segment);
    if (!word) continue;
    const entry = map.get(word) ?? { count: 0, lineIndices: [] };
    entry.count++;
    if (!entry.lineIndices.includes(segment.lineIndex)) {
      entry.lineIndices.push(segment.lineIndex);
    }
    map.set(word, entry);
  }
  return [...map.entries()]
    .filter(([, entry]) => entry.count >= 2)
    .map(([word, entry]) => ({
      word,
      count: entry.count,
      lineIndices: entry.lineIndices,
    }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
}

function sentenceShapeResult(parsed: ParsedInput): SentenceShapeResult {
  const written = parsed.writtenLines;
  const segments = allSegments(parsed);
  const lineByIndex = new Map(written.map((line) => [line.index, line]));
  const segmentsByLine = new Map<number, number>();
  for (const segment of segments) {
    segmentsByLine.set(
      segment.lineIndex,
      (segmentsByLine.get(segment.lineIndex) ?? 0) + 1,
    );
  }
  const multiSegmentLineIndices = written
    .filter((line) => (segmentsByLine.get(line.index) ?? 0) >= 2)
    .map((line) => line.index);
  const stats = lengthStats(segments.map((s) => s.wordCount));

  const voices: VoiceSentenceProfile[] = voiceOrder(parsed).map((voice) => {
    const own = segments.filter(
      (segment) => lineByIndex.get(segment.lineIndex)?.voice === voice,
    );
    const ownStats = lengthStats(own.map((s) => s.wordCount));
    return {
      voice,
      segmentCount: own.length,
      meanSegmentWords: ownStats.mean,
      medianSegmentWords: ownStats.median,
      questionCount: own.filter((s) => s.kind === "question").length,
      exclamationCount: own.filter((s) => s.kind === "exclamation").length,
      openCount: own.filter((s) => s.kind === "open").length,
    };
  });

  const notes = [...emptyNotes(parsed), ...parsed.lexicon.notes];
  if (segments.length > 0 && segments.every((s) => s.kind === "open")) {
    notes.push(
      "No segment carries terminal punctuation, so each written line reads as one open segment; that is the ordinary shape of an unpunctuated lyric.",
    );
  }
  notes.push(
    "Segments split on punctuation alone: abbreviations can end a segment early, and clauses inside an unpunctuated line stay one segment.",
  );

  return {
    writtenLineCount: written.length,
    wordCount: wordCountOf(written),
    segmentCount: segments.length,
    segmentsPerLine: share(segments.length, written.length),
    multiSegmentLineCount: multiSegmentLineIndices.length,
    multiSegmentLineIndices,
    segmentWordStats: stats,
    shortSegmentCount: segments.filter(
      (s) => s.wordCount <= SHORT_SEGMENT_MAX_WORDS,
    ).length,
    mediumSegmentCount: segments.filter(
      (s) =>
        s.wordCount > SHORT_SEGMENT_MAX_WORDS &&
        s.wordCount < LONG_SEGMENT_MIN_WORDS,
    ).length,
    longSegmentCount: segments.filter(
      (s) => s.wordCount >= LONG_SEGMENT_MIN_WORDS,
    ).length,
    kindCounts: SEGMENT_KINDS.map((kind) => {
      const count = segments.filter((s) => s.kind === kind).length;
      return { kind, count, share: share(count, segments.length) };
    }),
    segments: segments.map((segment) => ({
      lineIndex: segment.lineIndex,
      segmentIndex: segment.segmentIndex,
      voice: lineByIndex.get(segment.lineIndex)?.voice ?? null,
      section: lineByIndex.get(segment.lineIndex)?.section ?? null,
      text: segment.text,
      kind: segment.kind,
      wordCount: segment.wordCount,
      openingWord: segment.openingWord,
      closingWord: segment.closingWord,
    })),
    recurringOpeningWords: recurringWords(segments, (s) => s.openingWord),
    recurringClosingWords: recurringWords(segments, (s) => s.closingWord),
    voices,
    notes,
  };
}

export function analyzeSentenceShape(
  input: VoiceDepthTextInput,
): SentenceShapeResult {
  return sentenceShapeResult(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* 4. Stance markers                                                   */
/* ------------------------------------------------------------------ */

export interface StanceOccurrence {
  word: string;
  category: StanceCategoryId;
  lineIndex: number;
  tokenIndex: number;
  voice: string | null;
  inQuotes: boolean;
}

export interface StanceCategorySummary {
  category: StanceCategoryId;
  name: string;
  count: number;
  per100Words: number;
  distinctWordCount: number;
  lineCount: number;
  words: readonly { word: string; count: number; lineIndices: readonly number[] }[];
}

export interface StanceResult {
  writtenLineCount: number;
  wordCount: number;
  /** Category counts summed; a word on two lists counts in both. */
  totalMarkerCount: number;
  markerBearingLineCount: number;
  markerBearingLineShare: number;
  categories: readonly StanceCategorySummary[];
  occurrences: readonly StanceOccurrence[];
  /** Lines carrying certainty and hedging at once. */
  certaintyAndHedgingLineIndices: readonly number[];
  /** Certainty count over hedging count; null with no hedging word. */
  certaintyToHedgingRatio: number | null;
  voices: readonly {
    voice: string | null;
    wordCount: number;
    categories: readonly { category: StanceCategoryId; count: number; per100Words: number }[];
  }[];
  thirds: readonly {
    third: VoiceThirdId;
    wordCount: number;
    categories: readonly { category: StanceCategoryId; count: number }[];
  }[];
  notes: readonly string[];
}

function stanceResult(parsed: ParsedInput): StanceResult {
  const written = parsed.writtenLines;
  const totalWords = wordCountOf(written);
  const occurrences: StanceOccurrence[] = [];
  for (const line of written) {
    for (const token of line.wordTokens) {
      for (const category of token.stanceCategories) {
        occurrences.push({
          word: token.stanceBase ?? token.normalized,
          category,
          lineIndex: line.index,
          tokenIndex: token.tokenIndex,
          voice: line.voice,
          inQuotes: token.inQuotes,
        });
      }
    }
  }

  const categories: StanceCategorySummary[] = STANCE_CATEGORIES.map(
    (category) => {
      const own = occurrences.filter((o) => o.category === category.id);
      const byWord = new Map<string, { count: number; lineIndices: number[] }>();
      for (const occurrence of own) {
        const entry = byWord.get(occurrence.word) ?? {
          count: 0,
          lineIndices: [],
        };
        entry.count++;
        if (!entry.lineIndices.includes(occurrence.lineIndex)) {
          entry.lineIndices.push(occurrence.lineIndex);
        }
        byWord.set(occurrence.word, entry);
      }
      return {
        category: category.id,
        name: category.name,
        count: own.length,
        per100Words: per100(own.length, totalWords),
        distinctWordCount: byWord.size,
        lineCount: new Set(own.map((o) => o.lineIndex)).size,
        words: [...byWord.entries()]
          .map(([word, entry]) => ({
            word,
            count: entry.count,
            lineIndices: entry.lineIndices,
          }))
          .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word)),
      };
    },
  );

  const certaintyLines = new Set(
    occurrences.filter((o) => o.category === "certainty").map((o) => o.lineIndex),
  );
  const hedgingLines = new Set(
    occurrences.filter((o) => o.category === "hedging").map((o) => o.lineIndex),
  );
  const certaintyCount =
    categories.find((c) => c.category === "certainty")?.count ?? 0;
  const hedgingCount =
    categories.find((c) => c.category === "hedging")?.count ?? 0;
  const markerLines = new Set(occurrences.map((o) => o.lineIndex));

  const voices = voiceOrder(parsed).map((voice) => {
    const lines = written.filter((line) => line.voice === voice);
    const voiceWords = wordCountOf(lines);
    return {
      voice,
      wordCount: voiceWords,
      categories: STANCE_CATEGORY_IDS.map((category) => {
        const count = occurrences.filter(
          (o) => o.voice === voice && o.category === category,
        ).length;
        return { category, count, per100Words: per100(count, voiceWords) };
      }),
    };
  });

  const thirds = VOICE_THIRD_IDS.map((third) => {
    const lines = written.filter(
      (line) => thirdOf(line.writtenOrdinal, written.length) === third,
    );
    const lineIndices = new Set(lines.map((line) => line.index));
    return {
      third,
      wordCount: wordCountOf(lines),
      categories: STANCE_CATEGORY_IDS.map((category) => ({
        category,
        count: occurrences.filter(
          (o) => o.category === category && lineIndices.has(o.lineIndex),
        ).length,
      })),
    };
  });

  const notes = [...emptyNotes(parsed), ...parsed.lexicon.notes];
  if (written.length > 0 && occurrences.length === 0) {
    notes.push(
      "No stance word the lexicon knows appears in these lines; that is a limit of the lexicon, and writer-added stance words can extend it for a reading.",
    );
  }
  notes.push(
    "A word on two stance lists is counted in both categories, openly; quoted and ironic uses are counted as written, and whose stance each word carries is the writer's reading.",
  );

  return {
    writtenLineCount: written.length,
    wordCount: totalWords,
    totalMarkerCount: occurrences.length,
    markerBearingLineCount: markerLines.size,
    markerBearingLineShare: share(markerLines.size, written.length),
    categories,
    occurrences,
    certaintyAndHedgingLineIndices: [...certaintyLines]
      .filter((index) => hedgingLines.has(index))
      .sort((a, b) => a - b),
    certaintyToHedgingRatio:
      hedgingCount === 0 ? null : certaintyCount / hedgingCount,
    voices,
    thirds,
    notes,
  };
}

export function analyzeStanceMarkers(
  input: VoiceDepthTextInput,
): StanceResult {
  return stanceResult(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* 5. Address and self-reference                                       */
/* ------------------------------------------------------------------ */

export interface PersonSummary {
  person: PersonKind;
  count: number;
  per100Words: number;
  lineCount: number;
  inQuotesCount: number;
  outsideQuotesCount: number;
  words: readonly { word: string; count: number }[];
}

export interface ImperativeCandidate {
  lineIndex: number;
  segmentIndex: number;
  voice: string | null;
  word: string;
  segmentText: string;
}

export interface VocativeCandidate {
  lineIndex: number;
  voice: string | null;
  marker: string;
  /** The word after the marker, when there is one on the line. */
  addressedWord: string | null;
}

export interface MetaOccurrence {
  word: string;
  lineIndex: number;
  voice: string | null;
}

export interface AddressResult {
  writtenLineCount: number;
  wordCount: number;
  persons: readonly PersonSummary[];
  questionCount: number;
  questionLineIndices: readonly number[];
  imperativeCandidates: readonly ImperativeCandidate[];
  vocativeCandidates: readonly VocativeCandidate[];
  metaOccurrences: readonly MetaOccurrence[];
  metaCount: number;
  /** Lines with second person, an imperative candidate, or a vocative. */
  directAddressLineIndices: readonly number[];
  directAddressLineShare: number;
  /** Lines with first person or a meta word. */
  selfReferenceLineIndices: readonly number[];
  selfReferenceLineShare: number;
  voices: readonly {
    voice: string | null;
    wordCount: number;
    firstSingularCount: number;
    firstPluralCount: number;
    secondPersonCount: number;
    imperativeCandidateCount: number;
    vocativeCandidateCount: number;
    metaCount: number;
  }[];
  notes: readonly string[];
}

const PERSON_KINDS: readonly PersonKind[] = [
  "first-singular",
  "first-plural",
  "second",
];

function addressResult(parsed: ParsedInput): AddressResult {
  const written = parsed.writtenLines;
  const totalWords = wordCountOf(written);
  const segments = allSegments(parsed);
  const lineByIndex = new Map(written.map((line) => [line.index, line]));

  const persons: PersonSummary[] = PERSON_KINDS.map((person) => {
    const tokens: { token: Token; line: ParsedLine }[] = [];
    for (const line of written) {
      for (const token of line.wordTokens) {
        if (token.person === person) tokens.push({ token, line });
      }
    }
    const byWord = new Map<string, number>();
    for (const { token } of tokens) {
      byWord.set(token.normalized, (byWord.get(token.normalized) ?? 0) + 1);
    }
    return {
      person,
      count: tokens.length,
      per100Words: per100(tokens.length, totalWords),
      lineCount: new Set(tokens.map(({ line }) => line.index)).size,
      inQuotesCount: tokens.filter(({ token }) => token.inQuotes).length,
      outsideQuotesCount: tokens.filter(({ token }) => !token.inQuotes).length,
      words: [...byWord.entries()]
        .map(([word, count]) => ({ word, count }))
        .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word)),
    };
  });

  const questionSegments = segments.filter((s) => s.kind === "question");
  const imperativeCandidates: ImperativeCandidate[] = segments
    .filter((segment) => segment.tokens[0]?.imperativeStarter)
    .map((segment) => ({
      lineIndex: segment.lineIndex,
      segmentIndex: segment.segmentIndex,
      voice: lineByIndex.get(segment.lineIndex)?.voice ?? null,
      word: segment.tokens[0].normalized,
      segmentText: segment.text,
    }));

  const vocativeCandidates: VocativeCandidate[] = [];
  for (const line of written) {
    line.wordTokens.forEach((token, position) => {
      if (!VOCATIVE_WORDS.includes(token.normalized)) return;
      // "Dear" mid-line is usually the adjective; only line-opening
      // dear reads as address. Oh, o, and hey read anywhere.
      if (token.normalized === "dear" && position !== 0) return;
      vocativeCandidates.push({
        lineIndex: line.index,
        voice: line.voice,
        marker: token.normalized,
        addressedWord: line.wordTokens[position + 1]?.normalized ?? null,
      });
    });
  }

  const metaOccurrences: MetaOccurrence[] = [];
  for (const line of written) {
    for (const token of line.wordTokens) {
      if (token.meta) {
        metaOccurrences.push({
          word: token.metaBase ?? token.normalized,
          lineIndex: line.index,
          voice: line.voice,
        });
      }
    }
  }

  const secondPersonLines = new Set(
    written
      .filter((line) => line.wordTokens.some((t) => t.person === "second"))
      .map((line) => line.index),
  );
  const directAddressLineIndices = [
    ...new Set([
      ...secondPersonLines,
      ...imperativeCandidates.map((c) => c.lineIndex),
      ...vocativeCandidates.map((c) => c.lineIndex),
    ]),
  ].sort((a, b) => a - b);
  const selfReferenceLineIndices = written
    .filter((line) =>
      line.wordTokens.some(
        (t) =>
          t.person === "first-singular" || t.person === "first-plural" || t.meta,
      ),
    )
    .map((line) => line.index);

  const voices = voiceOrder(parsed).map((voice) => {
    const lines = written.filter((line) => line.voice === voice);
    const countPerson = (person: PersonKind) =>
      lines.reduce(
        (sum, line) =>
          sum + line.wordTokens.filter((t) => t.person === person).length,
        0,
      );
    return {
      voice,
      wordCount: wordCountOf(lines),
      firstSingularCount: countPerson("first-singular"),
      firstPluralCount: countPerson("first-plural"),
      secondPersonCount: countPerson("second"),
      imperativeCandidateCount: imperativeCandidates.filter(
        (c) => c.voice === voice,
      ).length,
      vocativeCandidateCount: vocativeCandidates.filter(
        (c) => c.voice === voice,
      ).length,
      metaCount: metaOccurrences.filter((o) => o.voice === voice).length,
    };
  });

  const notes = [...emptyNotes(parsed), ...parsed.lexicon.notes];
  if (
    written.length > 0 &&
    persons.every((person) => person.count === 0) &&
    metaOccurrences.length === 0
  ) {
    notes.push(
      "No first- or second-person word and no meta word the lexicon knows appears in these lines; the voice speaks without naming itself or an addressee in words the lists carry.",
    );
  }
  notes.push(
    "Imperative and vocative readings are candidates from observable shape — a segment opening with a listed base verb, oh or o or hey or line-opening dear with the word after it — and a statement can wear the same shape.",
  );

  return {
    writtenLineCount: written.length,
    wordCount: totalWords,
    persons,
    questionCount: questionSegments.length,
    questionLineIndices: [
      ...new Set(questionSegments.map((s) => s.lineIndex)),
    ].sort((a, b) => a - b),
    imperativeCandidates,
    vocativeCandidates,
    metaOccurrences,
    metaCount: metaOccurrences.length,
    directAddressLineIndices,
    directAddressLineShare: share(directAddressLineIndices.length, written.length),
    selfReferenceLineIndices,
    selfReferenceLineShare: share(selfReferenceLineIndices.length, written.length),
    voices,
    notes,
  };
}

export function analyzeAddress(input: VoiceDepthTextInput): AddressResult {
  return addressResult(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* 6. Voice rhythm                                                     */
/* ------------------------------------------------------------------ */

export type LineLengthKind = "short" | "medium" | "long";

export const LINE_LENGTH_KINDS: readonly LineLengthKind[] = [
  "short",
  "medium",
  "long",
];

export function lineLengthKind(wordCount: number): LineLengthKind {
  if (wordCount <= SHORT_LINE_MAX_WORDS) return "short";
  if (wordCount >= LONG_LINE_MIN_WORDS) return "long";
  return "medium";
}

export interface RepeatedLine {
  /** Normalized words of the line, joined with single spaces. */
  text: string;
  count: number;
  lineIndices: readonly number[];
  voices: readonly (string | null)[];
  /** Returns that land on the immediately following written line. */
  adjacentReturnCount: number;
  /** A return after at least one other written line: refrain shape. */
  refrainCandidate: boolean;
}

export interface RepeatedPhrase {
  phrase: string;
  count: number;
  lineIndices: readonly number[];
}

export interface VoiceRhythmResult {
  writtenLineCount: number;
  wordCount: number;
  lineWordStats: LengthStats;
  /** Standard deviation over mean line length; null with no words. */
  coefficientOfVariation: number | null;
  lineLengths: readonly {
    lineIndex: number;
    voice: string | null;
    wordCount: number;
    kind: LineLengthKind;
  }[];
  kindCounts: readonly { kind: LineLengthKind; count: number; share: number }[];
  /** Adjacent written-line length-kind transitions, in kind order. */
  transitions: readonly {
    from: LineLengthKind;
    to: LineLengthKind;
    count: number;
  }[];
  longestSameKindRun: {
    kind: LineLengthKind;
    length: number;
    startLineIndex: number;
    endLineIndex: number;
  } | null;
  repeatedLines: readonly RepeatedLine[];
  refrainCandidates: readonly RepeatedLine[];
  repeatedLineShare: number;
  repeatedOpenings: readonly RepeatedPhrase[];
  repeatedClosings: readonly RepeatedPhrase[];
  voices: readonly {
    voice: string | null;
    lineCount: number;
    meanLineWords: number;
    medianLineWords: number;
    standardDeviation: number;
  }[];
  notes: readonly string[];
}

function repeatedPhrases(
  written: readonly ParsedLine[],
  pick: (words: readonly string[]) => string | null,
): RepeatedPhrase[] {
  const map = new Map<string, { count: number; lineIndices: number[] }>();
  for (const line of written) {
    const words = line.wordTokens.map((t) => t.normalized);
    const phrase = pick(words);
    if (!phrase) continue;
    const entry = map.get(phrase) ?? { count: 0, lineIndices: [] };
    entry.count++;
    entry.lineIndices.push(line.index);
    map.set(phrase, entry);
  }
  return [...map.entries()]
    .filter(([, entry]) => entry.count >= 2)
    .map(([phrase, entry]) => ({
      phrase,
      count: entry.count,
      lineIndices: entry.lineIndices,
    }))
    .sort((a, b) => b.count - a.count || a.phrase.localeCompare(b.phrase));
}

function rhythmResult(parsed: ParsedInput): VoiceRhythmResult {
  const written = parsed.writtenLines;
  const totalWords = wordCountOf(written);
  const lengths = written.map((line) => line.wordTokens.length);
  const stats = lengthStats(lengths);
  const kinds = lengths.map(lineLengthKind);

  const transitions: { from: LineLengthKind; to: LineLengthKind; count: number }[] =
    [];
  for (const from of LINE_LENGTH_KINDS) {
    for (const to of LINE_LENGTH_KINDS) {
      let count = 0;
      for (let i = 1; i < kinds.length; i++) {
        if (kinds[i - 1] === from && kinds[i] === to) count++;
      }
      if (count > 0) transitions.push({ from, to, count });
    }
  }

  let longestSameKindRun: VoiceRhythmResult["longestSameKindRun"] = null;
  for (let i = 0; i < written.length; ) {
    let j = i;
    while (j + 1 < written.length && kinds[j + 1] === kinds[i]) j++;
    const length = j - i + 1;
    if (!longestSameKindRun || length > longestSameKindRun.length) {
      longestSameKindRun = {
        kind: kinds[i],
        length,
        startLineIndex: written[i].index,
        endLineIndex: written[j].index,
      };
    }
    i = j + 1;
  }

  const byText = new Map<
    string,
    { lineIndices: number[]; ordinals: number[]; voices: (string | null)[] }
  >();
  for (const line of written) {
    const text = line.wordTokens.map((t) => t.normalized).join(" ");
    if (!text) continue;
    const entry = byText.get(text) ?? { lineIndices: [], ordinals: [], voices: [] };
    entry.lineIndices.push(line.index);
    entry.ordinals.push(line.writtenOrdinal);
    if (!entry.voices.includes(line.voice)) entry.voices.push(line.voice);
    byText.set(text, entry);
  }
  const repeatedLines: RepeatedLine[] = [...byText.entries()]
    .filter(([, entry]) => entry.lineIndices.length >= 2)
    .map(([text, entry]) => {
      let adjacentReturnCount = 0;
      let refrainCandidate = false;
      for (let i = 1; i < entry.ordinals.length; i++) {
        if (entry.ordinals[i] - entry.ordinals[i - 1] === 1) {
          adjacentReturnCount++;
        } else {
          refrainCandidate = true;
        }
      }
      return {
        text,
        count: entry.lineIndices.length,
        lineIndices: entry.lineIndices,
        voices: entry.voices,
        adjacentReturnCount,
        refrainCandidate,
      };
    })
    .sort(
      (a, b) =>
        b.count - a.count ||
        a.lineIndices[0] - b.lineIndices[0] ||
        a.text.localeCompare(b.text),
    );
  const repeatedLineCount = repeatedLines.reduce(
    (sum, entry) => sum + entry.count,
    0,
  );

  const voices = voiceOrder(parsed).map((voice) => {
    const own = written.filter((line) => line.voice === voice);
    const ownStats = lengthStats(own.map((line) => line.wordTokens.length));
    return {
      voice,
      lineCount: own.length,
      meanLineWords: ownStats.mean,
      medianLineWords: ownStats.median,
      standardDeviation: ownStats.standardDeviation,
    };
  });

  const notes = [...emptyNotes(parsed), ...parsed.lexicon.notes];
  if (written.length > 0 && repeatedLines.length === 0) {
    notes.push(
      "No written line returns word for word; near-returns with a word changed are not exact repeats in this reading.",
    );
  }
  notes.push(
    "Line length is counted in words, not in time: a short line of long words can take longer to say than a long line of short ones.",
  );

  return {
    writtenLineCount: written.length,
    wordCount: totalWords,
    lineWordStats: stats,
    coefficientOfVariation: stats.mean === 0 ? null : stats.standardDeviation / stats.mean,
    lineLengths: written.map((line, i) => ({
      lineIndex: line.index,
      voice: line.voice,
      wordCount: lengths[i],
      kind: kinds[i],
    })),
    kindCounts: LINE_LENGTH_KINDS.map((kind) => {
      const count = kinds.filter((k) => k === kind).length;
      return { kind, count, share: share(count, written.length) };
    }),
    transitions,
    longestSameKindRun,
    repeatedLines,
    refrainCandidates: repeatedLines.filter((entry) => entry.refrainCandidate),
    repeatedLineShare: share(repeatedLineCount, written.length),
    repeatedOpenings: repeatedPhrases(written, (words) =>
      words.length >= 2 ? `${words[0]} ${words[1]}` : null,
    ),
    repeatedClosings: repeatedPhrases(written, (words) =>
      words.length >= 2
        ? `${words[words.length - 2]} ${words[words.length - 1]}`
        : null,
    ),
    voices,
    notes,
  };
}

export function analyzeVoiceRhythm(
  input: VoiceDepthTextInput,
): VoiceRhythmResult {
  return rhythmResult(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Combined analysis                                                   */
/* ------------------------------------------------------------------ */

export interface VoiceDepthAnalysis {
  version: string;
  distribution: VoiceDistributionResult;
  diction: DictionSignatureResult;
  sentenceShape: SentenceShapeResult;
  stance: StanceResult;
  address: AddressResult;
  rhythm: VoiceRhythmResult;
  /** Descriptive summary lines; contains no grade language. */
  summary: readonly string[];
  assumptions: readonly string[];
  notes: readonly string[];
}

const ASSUMPTIONS: readonly string[] = [
  "Voice labels are the writer's own attribution, taken as given; unlabelled lines are reported as unlabelled and never assigned a guessed speaker, and tables follow first appearance rather than size.",
  "Stance, meta, person, and imperative readings come from original authored starting vocabularies and observable shape — a listed word, a segment opening with a base verb, a quotation mark. Words the lists do not know stay invisible until the writer adds them through the input options.",
  "A signature word is a content word whose occurrences are concentrated in one labelled voice at the stated count and concentration thresholds; in a short piece that concentration can be chance, and the counts beside it let the writer judge.",
  "Diction counts spelling, not sense, and type–token ratio falls as any piece lengthens; both describe this piece at this length.",
  "Segments split on punctuation alone, line length is counted in words rather than time, and a repeated line is an exact match of normalized words; near-returns with a word changed read as different lines.",
  "Varieties of English carry pronoun, negation, and stance systems of their own; a form these lists do not know is missed, never treated as absent from the language.",
];

/** All six readings over one shared parse of the input. */
export function analyzeVoiceDepth(
  input: VoiceDepthTextInput,
): VoiceDepthAnalysis {
  const parsed = parseInput(input);
  const distribution = distributionResult(parsed);
  const diction = dictionResult(parsed);
  const sentenceShape = sentenceShapeResult(parsed);
  const stance = stanceResult(parsed);
  const address = addressResult(parsed);
  const rhythm = rhythmResult(parsed);

  const summary: string[] = [];
  if (distribution.writtenLineCount === 0) {
    summary.push(
      "No written lines yet. Voice distribution, diction signature, sentence shape, stance markers, address, and voice rhythm will appear as lines arrive.",
    );
  } else {
    const voicePhrase =
      distribution.labelledVoiceCount === 0
        ? "one unlabelled voice"
        : `${distribution.labelledVoiceCount} labelled ${plural(distribution.labelledVoiceCount, "voice")}${distribution.unlabelledLineCount > 0 ? " and unlabelled lines" : ""}`;
    summary.push(
      `${distribution.writtenLineCount} written ${plural(distribution.writtenLineCount, "line")}, ${distribution.wordCount} ${plural(distribution.wordCount, "word")}, carried by ${voicePhrase} across ${distribution.runCount} ${plural(distribution.runCount, "run")}.`,
    );
    if (distribution.returns.length > 0) {
      const first = distribution.returns[0];
      summary.push(
        `${distribution.returns.length} ${plural(distribution.returns.length, "return")} after an absence of at least ${VOICE_RETURN_MIN_ABSENCE} written lines; the first lands on line ${first.lineIndex + 1} after ${first.absenceLength} ${plural(first.absenceLength, "line")} away.`,
      );
    }
    summary.push(
      `${diction.distinctWordCount} distinct ${plural(diction.distinctWordCount, "word")} across ${diction.wordCount} written ${plural(diction.wordCount, "word")}; ${diction.singleUseWordCount} ${plural(diction.singleUseWordCount, "word")} appear${diction.singleUseWordCount === 1 ? "s" : ""} once.`,
    );
    const signatureCount = diction.voices.reduce(
      (sum, voice) => sum + voice.signatureWords.length,
      0,
    );
    if (signatureCount > 0) {
      summary.push(
        `${signatureCount} signature ${plural(signatureCount, "word")} sit${signatureCount === 1 ? "s" : ""} concentrated in one labelled voice at the stated thresholds.`,
      );
    }
    summary.push(
      `${sentenceShape.segmentCount} sentence ${plural(sentenceShape.segmentCount, "segment")} averaging ${sentenceShape.segmentWordStats.mean.toFixed(1)} words; ${address.questionCount} ${plural(address.questionCount, "question")} among them.`,
    );
    if (stance.totalMarkerCount > 0) {
      const leading = [...stance.categories].sort(
        (a, b) => b.count - a.count || a.category.localeCompare(b.category),
      )[0];
      summary.push(
        `${stance.totalMarkerCount} stance ${plural(stance.totalMarkerCount, "marker")} the lexicon knows; ${leading.name.toLowerCase()} is the most frequent category (${leading.count}).`,
      );
    }
    if (address.directAddressLineIndices.length > 0) {
      summary.push(
        `Direct address reaches ${address.directAddressLineIndices.length} of ${distribution.writtenLineCount} written ${plural(distribution.writtenLineCount, "line")}; self-reference reaches ${address.selfReferenceLineIndices.length}.`,
      );
    }
    if (rhythm.refrainCandidates.length > 0) {
      const leading = rhythm.refrainCandidates[0];
      summary.push(
        `${rhythm.refrainCandidates.length} refrain ${plural(rhythm.refrainCandidates.length, "candidate")}; “${leading.text}” returns ${leading.count} ${plural(leading.count, "time")}.`,
      );
    }
  }

  const notes = [
    ...new Set([
      ...distribution.notes,
      ...diction.notes,
      ...sentenceShape.notes,
      ...stance.notes,
      ...address.notes,
      ...rhythm.notes,
    ]),
  ];

  return {
    version: VOICE_DEPTH_VERSION,
    distribution,
    diction,
    sentenceShape,
    stance,
    address,
    rhythm,
    summary,
    assumptions: ASSUMPTIONS,
    notes,
  };
}
