// Motif depth analyzer (wave 21, lane 2; recurring elements found
// in the text itself, and how their company changes as they
// return — descriptive readings in the engine's §4.0 spirit).
//
// Neighbouring modules already read nearby ground, and this one
// is careful not to re-read it:
//   - story/tensionMotif.ts tracks motifs the writer has declared,
//     by name and form, across a document's sections. Here the
//     first question is discovery: which words and phrases return
//     often enough to read as motif candidates at all, whether or
//     not anyone declared them. Declared motifs can be supplied
//     too, and are then read beside the discovered ones — a
//     declared motif that never appears, and a returning element
//     nobody declared, are both named as exactly that.
//   - engine/imageryDepth.ts reads recurrence inside the authored
//     image lexicon: which pictured words return. A motif need not
//     be an image — a name, a trade word, a place, a verb, a
//     number word, a piece of slang — so this module reads every
//     content word the page carries, lexicon or no lexicon.
//   - engine/metaphorDepth.ts reads image fields (water, dwelling,
//     confinement) and the vehicles a tenor keeps returning to.
//     Fields gather many different words; a motif is one element
//     returning, and this module follows that one element.
//   - engine/refrainDepth.ts reads whole lines that return. A
//     motif returns inside lines that are otherwise different
//     every time; the line around it changing is the point.
// This module asks the motif questions those leave open, over
// lines that may carry a voice label, a section, and a stanza
// position:
//   - motif candidates: content words whose form family returns
//     at least the stated number of times — inflections gathered
//     ("ring", "rings", "ringing"), exact forms kept beside the
//     family, dispersion across lines, stanzas, and thirds, and
//     how much of the piece the candidates carry;
//   - motif phrases: multi-word sequences that return together
//     inside lines — "the brass key" — maximal sequences only,
//     with the content words each phrase holds;
//   - motif development: the company a motif keeps at each
//     return — neighbouring content words, which neighbours are
//     new, which stay through every return, and how the first
//     return's company compares with the last one's. A motif that
//     returns in wholly new company and a motif that returns
//     with the same companion every time are different shapes,
//     and both are described;
//   - placement and carriers: gaps and absences between returns,
//     returns after a long absence, clustering, frame positions
//     (first line and last), stanza coverage, and which voices
//     and sections carry each motif;
//   - motif constellation: which motifs meet inside one line or
//     one stanza, which never meet, which travel together, and
//     the linked groups (constellations) the meetings form;
//   - declared motifs and named shapes: writer-declared motifs
//     read against the page, and exact operational matches for
//     motif architectures — frame motif, late return, clustered
//     return, paired motifs, transforming context, and kin —
//     every match listed, none declared the piece's meaning.
//
// Descriptive, not a grade: there is deliberately no score, rank,
// severity, or error field anywhere in this module. A piece built
// on one returning element, a piece whose elements each appear
// once, a motif that returns in a tight cluster and never again,
// and a motif spread evenly from first line to last are each
// described as what they are; all of those shapes have long
// traditions behind them. Return counts say how often an element
// comes back; they say nothing about what it means, which is the
// writer's and the reader's work, not a count's.
//
// Honesty rules, same as the rest of the engine: a candidate is a
// textual return, not proof of motif intent — a word can return
// because it is a motif, because the subject requires it, or
// because a draft repeats itself, and the page alone does not say
// which. Form families chain by shared candidate bases, so the
// forms gathered and the bases every form shares are reported
// beside the family; where chaining gathered forms with no base
// in common, that is visible rather than smoothed over. Stop
// words are an authored starting list the writer can extend,
// override word by word, or exclude from — a word the list sets
// aside is named in the assumptions, never silently dropped from
// the word counts. Tables follow return count then first
// appearance, or first appearance alone, never worth; unlabelled
// lines are never assigned a guessed voice or section.
//
// Pure functions only: no storage, no DOM, no clock, no randomness.

import { metaphorWordBases } from "./metaphorDepth";
import { ORIGINAL_PROVENANCE, type Provenance } from "./types";

export const MOTIF_DEPTH_VERSION = "motif-depth-1";

/** Written lines read in one piece; more are counted and named. */
export const MAX_MOTIF_LINES = 20_000;
/** Word tokens read in one piece; more are counted and named. */
export const MAX_MOTIF_WORDS = 200_000;
/** Motif candidates listed; the candidate count stays exact. */
export const MAX_MOTIF_CANDIDATES_LISTED = 24;
/** Exact forms listed per candidate; the form count stays exact. */
export const MAX_MOTIF_FORMS_LISTED = 12;
/** Motif phrases listed; the phrase count stays exact. */
export const MAX_MOTIF_PHRASES_LISTED = 24;
/** Occurrences listed per motif in development; count stays exact. */
export const MAX_MOTIF_OCCURRENCES_LISTED = 24;
/** Collocates listed per motif; the collocate count stays exact. */
export const MAX_MOTIF_COLLOCATES_LISTED = 24;
/** Co-occurring pairs listed; the pair count stays exact. */
export const MAX_MOTIF_PAIRS_LISTED = 24;
/**
 * Candidates considered for the constellation reading, in listing
 * order. Past the cap, pairs and constellations describe the
 * candidates considered and the reading says so.
 */
export const MAX_MOTIF_NETWORK_CANDIDATES = 256;
/** Voice/section rows listed; the row count stays exact. */
export const MAX_MOTIF_GROUPS_LISTED = 128;
/** Declared motifs read; more are counted and named. */
export const MAX_DECLARED_MOTIFS = 64;
/** Forms read per declared motif; more are counted and named. */
export const MAX_DECLARED_MOTIF_FORMS = 24;
/** Default returns a word family or phrase needs to read as a motif. */
export const DEFAULT_MIN_MOTIF_OCCURRENCES = 3;
/** Default longest returning phrase read, in words. */
export const DEFAULT_MAX_MOTIF_PHRASE_WORDS = 4;
/** Default neighbouring words read as a return's company, each side. */
export const DEFAULT_MOTIF_CONTEXT_WINDOW = 4;
/**
 * Default absence, in written lines with no occurrence, after
 * which a return reads as a return after absence.
 */
export const DEFAULT_MOTIF_RETURN_ABSENCE_LINES = 3;

/* ------------------------------------------------------------------ */
/* Feature catalog                                                     */
/* ------------------------------------------------------------------ */

export type MotifDepthFeatureId =
  | "motif-candidates"
  | "motif-phrases"
  | "motif-development"
  | "placement-and-carriers"
  | "motif-constellation"
  | "declared-and-named-shapes";

export interface MotifDepthFeature {
  id: MotifDepthFeatureId;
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
  version: MOTIF_DEPTH_VERSION,
  note: "Original authored descriptions of standard motif shapes; no verse, song, examples, or wording copied from any text.",
};

function feature(
  partial: Omit<MotifDepthFeature, "provenance">,
): MotifDepthFeature {
  return { ...partial, provenance: FEATURE_PROVENANCE };
}

export const MOTIF_DEPTH_FEATURES: readonly MotifDepthFeature[] = [
  feature({
    id: "motif-candidates",
    name: "Motif candidates (the returning element)",
    tradition:
      "motif practice across narrative, lyric, and song: an element — object, name, place, phrase, gesture — that keeps coming back until it carries more than its first appearance did",
    definition:
      "Content words whose form family returns at least the stated number of times, each candidate gathered with its exact forms, its occurrences, its dispersion across lines, stanzas, and thirds, and the share of the piece's words and lines the candidates carry between them.",
    detection:
      "Words are normalized (case, punctuation, and possessives set aside) and gathered into form families by shared candidate bases, so \"ring\", \"rings\", and \"ringing\" read as one returning element with three forms. Function words on an authored stop list, words under three letters, and pure numbers are set aside as candidates — the writer can restore any word, add stop words, or exclude words outright. Every word still counts in the piece's word total.",
    limits:
      "A returning word is a candidate, not proof of a motif: a subject's necessary vocabulary returns the same way on the page, and a motif carried by synonyms, pronouns, or a picture never named returns invisibly here. Form families chain by shared bases, which can gather neighbours a dictionary would separate; the forms and their shared bases stand beside each family so the gathering can be re-read.",
    example: "the brass key at the lock, under the stair, by the door",
  }),
  feature({
    id: "motif-phrases",
    name: "Motif phrases (the returning wording)",
    tradition:
      "the repeated phrase as motif: a fixed wording — a name with its epithet, a place with its weather — that returns as a unit inside changing lines",
    definition:
      "Sequences of two or more consecutive words inside a line that return together at least the stated number of times and hold at least two content words, maximal sequences only, with each occurrence's line and the lines the phrases cover.",
    detection:
      "Every word sequence up to the stated maximum length is counted by its normalized words, without crossing a line break. A sequence whose returns are exactly the returns of a longer sequence containing it is set aside as part of that longer phrase, so the list holds the unit as written rather than every fragment inside it. Overlapping occurrences are counted as written.",
    limits:
      "Phrases read exact normalized wording: \"the brass key\" and \"the brass keys\" are two phrases here, where the word-family reading gathers them. A phrase split across a line break, or returning with a word inserted, reads as its separate returning words instead. Whether the wording is a motif or a habit of phrasing is the writer's knowledge.",
    example: "the brass key (four times, never the same line twice)",
  }),
  feature({
    id: "motif-development",
    name: "Motif development (the changing company)",
    tradition:
      "the developing motif in narrative and lyric practice: the element returns, and what stands around it has changed, so the return itself tells the story",
    definition:
      "For each candidate, the content words standing within the stated window of each occurrence: which neighbours each return introduces for the first time, which neighbours stay through every return, how the first occurrence's company compares with the last one's, and how the company of the first half of returns compares with the second half's.",
    detection:
      "Company is read inside the occurrence's own line, the stated number of words to either side, content words only, gathered by form family, with the motif's own family left out. Similarity between two companies is the shared neighbours over all neighbours in either (a Jaccard share), reported with the neighbours added and set aside, never as a bare figure.",
    limits:
      "Neighbouring words are the observable company, not the meaning: a motif can change utterly while keeping its neighbours, and gather new neighbours while meaning the same. The window is words, not syntax — a neighbour across a clause boundary counts the same as one beside the motif. Development here describes the page's company, not a verdict on growth.",
    example: "key with lock and cold, later key with door and river",
  }),
  feature({
    id: "placement-and-carriers",
    name: "Placement, absence, and carriers",
    tradition:
      "motif architecture across long and short forms: where returns fall, how long the element is gone, and whose lines carry it",
    definition:
      "The gaps and absences between a candidate's returns in written lines, returns after an absence of at least the stated length, clustering, spacing, frame positions in the first and last lines, stanza coverage, line-opening and line-closing occurrences, and the voices and sections that carry each motif.",
    detection:
      "Gaps are differences of written-line positions, so blank lines do not inflate them; an absence is the written lines standing between two occurrences. Even spacing needs at least three occurrences with every gap equal and above zero; gaps differing by at most one line read as near-even. Voice and section tables follow first appearance, with unlabelled lines counted as unlabelled.",
    limits:
      "Written lines are the ruler: in prose laid out in paragraphs, one line can hold a page, and gaps describe the layout as supplied. A motif present in a scene but never named — the key in a pocket, unmentioned — is absent here however present it is in the story.",
    example: "absent for six lines, then the key again in the last line",
  }),
  feature({
    id: "motif-constellation",
    name: "Motif constellation (elements that meet)",
    tradition:
      "the motif system: elements that return together, elements kept apart, and the web of meetings a piece builds between its recurring things",
    definition:
      "Pairs of candidates that meet inside one written line or one stanza, how often, what share of each one's lines the meetings cover, pairs that never meet, motifs that meet no other candidate, and the linked groups — constellations — that same-line meetings form.",
    detection:
      "Two candidates meet in a line when both have an occurrence in it, however far apart in the line; stanza meetings are counted the same way at stanza grain. A constellation is a connected group under same-line meetings. Pairs are listed by meetings, then first shared line; the pair and never-meeting counts stay exact over the candidates considered.",
    limits:
      "Meeting in a line is co-presence, not relationship: a catalogue line can gather motifs that never touch in the story, and two motifs in dialogue across lines never meet here. Long lines meet everything in them, so prose layout shapes this reading more than any other.",
    example: "key and door meet twice; key and river meet once; cold meets light",
  }),
  feature({
    id: "declared-and-named-shapes",
    name: "Declared motifs and named shapes",
    tradition:
      "the writer's own motif list, kept beside the page; and named motif architectures across frame tale, ballad, novel, and song",
    definition:
      "Motifs the writer declares by name and forms, read against the written lines — where each declared form actually appears, which declared motifs never appear, and which discovered candidates no declaration names — together with exact operational matches for motif architectures: frame motif, late return, clustered return, evenly returning motif, paired motifs, constellation, transforming or steady company, a single motif, or no recurring motif.",
    detection:
      "Declared forms match as normalized word sequences inside a line, longest form first where forms overlap, so a declaration is read at the wording the writer stated. Each named shape is a stated test over the candidates, phrases, placements, and constellations already read; every match is listed with its evidence.",
    limits:
      "A declared form matches its wording, not its referent: the key declared and a different key named the same way match alike, and the declared motif returning under another name is missed until that form is declared. A shape match describes return architecture, not meaning, genre, or quality, and matching no shape is an ordinary outcome.",
    example: "declared \"brass key\" found four times; \"silver bell\" declared, absent",
  }),
];

export const MOTIF_DEPTH_FEATURE_IDS: readonly MotifDepthFeatureId[] =
  MOTIF_DEPTH_FEATURES.map((f) => f.id);

export function getMotifDepthFeature(id: string): MotifDepthFeature | null {
  return MOTIF_DEPTH_FEATURES.find((f) => f.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Stop words                                                          */
/* ------------------------------------------------------------------ */

export const MOTIF_LEXICON_PROVENANCE: Provenance = {
  ...ORIGINAL_PROVENANCE,
  version: MOTIF_DEPTH_VERSION,
  note: "Original authored starting list of English function words set aside as motif candidates; a writer-adjustable list, not a dictionary.",
};

/**
 * Function words set aside as motif candidates: articles,
 * pronouns, prepositions, auxiliaries, conjunctions, and the
 * commonest adverbs. A starting list in the engine's usual
 * spirit — the writer can add to it, restore a word from it, or
 * exclude other words entirely, per reading.
 */
export const MOTIF_STOP_WORDS: readonly string[] = [
  "the", "a", "an", "and", "or", "but", "if", "then", "than", "as",
  "at", "by", "for", "from", "in", "into", "of", "off", "on", "onto",
  "out", "over", "to", "up", "upon", "with", "within", "without",
  "about", "above", "across", "after", "against", "along", "among",
  "around", "before", "behind", "below", "beneath", "beside",
  "between", "beyond", "during", "inside", "like", "near", "outside",
  "past", "per", "through", "toward", "towards", "under", "until",
  "via", "i", "me", "my", "mine", "myself", "you", "your", "yours",
  "yourself", "yourselves", "he", "him", "his", "himself", "she",
  "her", "hers", "herself", "it", "its", "itself", "we", "us", "our",
  "ours", "ourselves", "they", "them", "their", "theirs",
  "themselves", "this", "that", "these", "those", "who", "whom",
  "whose", "which", "what", "whatever", "whoever", "whomever",
  "anyone", "anybody", "anything", "everyone", "everybody",
  "everything", "someone", "somebody", "something", "nobody",
  "nothing", "none", "one", "ones", "am", "is", "are", "was", "were",
  "be", "been", "being", "have", "has", "had", "having", "do",
  "does", "did", "doing", "done", "will", "would", "shall", "should",
  "can", "could", "may", "might", "must", "ought", "not", "no",
  "nor", "so", "too", "very", "just", "also", "only", "even",
  "still", "already", "yet", "again", "once", "twice", "here",
  "there", "where", "when", "why", "how", "all", "any", "both",
  "each", "few", "more", "most", "other", "some", "such", "own",
  "same", "s", "t", "don", "now", "ever", "never", "always",
  "often", "sometimes", "perhaps", "maybe", "really", "quite",
  "rather", "almost", "nearly", "much", "many", "well", "back",
  "away", "down", "forth", "however", "therefore", "thus",
  "hence", "meanwhile", "otherwise", "instead", "besides",
  "anyway", "anyhow", "although", "though", "because", "since",
  "unless", "whether", "while", "whilst", "whereas",
  "let", "get", "got", "getting", "go", "goes", "going", "gone",
  "come", "comes", "coming", "came", "say", "says", "said",
  "thing", "things", "way", "ways", "lot", "bit",
];

const STOP_WORD_SET: ReadonlySet<string> = new Set(MOTIF_STOP_WORDS);

/** Irregular form families the suffix rules cannot gather. */
const IRREGULAR_FAMILIES: Readonly<Record<string, string>> = {
  ran: "run", fell: "fall", sat: "sit", stood: "stand", lay: "lie",
  lain: "lie", hid: "hide", hidden: "hide", kept: "keep",
  held: "hold", slept: "sleep", dreamt: "dream", hung: "hang",
  spun: "spin", swung: "swing", crept: "creep", fled: "flee",
  drove: "drive", rose: "rise", sank: "sink", swam: "swim",
  flew: "fly", broke: "break", broken: "break", stole: "steal",
  ate: "eat", bit: "bite", sang: "sing", spoke: "speak",
  woke: "wake", wept: "weep", froze: "freeze", frozen: "freeze",
  burnt: "burn", lit: "light", dying: "die", lying: "lie",
  tying: "tie", fiery: "fire", ashes: "ash", leaves: "leaf",
  wolves: "wolf", knives: "knife", lives: "life", wives: "wife",
  thieves: "thief", crossroads: "crossroad", men: "man",
  women: "woman", children: "child", feet: "foot", teeth: "tooth",
  geese: "goose", mice: "mouse", went: "go", took: "take",
  gave: "give", saw: "see", knew: "know", thought: "thought",
  brought: "bring", caught: "catch", taught: "teach",
  bought: "buy", fought: "fight", sought: "seek", wore: "wear",
  torn: "tear", tore: "tear", shook: "shake", rode: "ride",
  wrote: "write", written: "write", chose: "choose",
  chosen: "choose", forgot: "forget", forgotten: "forget",
  began: "begin", begun: "begin", drank: "drink", rang: "ring",
  rung: "ring", grown: "grow", grew: "grow", thrown: "throw",
  threw: "throw", drawn: "draw", drew: "draw", born: "bear",
  borne: "bear", beaten: "beat",
};

/**
 * Candidate base forms for a word, most literal first: the word
 * itself, an irregular family base where one is listed, then the
 * ordinary English inflections folded back. Form families chain
 * words that share any candidate base.
 */
export function motifWordBases(word: string): string[] {
  const normalized = normalizeMotifWord(word);
  if (!normalized) return [];
  // A word carrying a digit ("marker3", "3am") is its own family:
  // suffix folding would strip the digit and merge distinct words.
  if (/\p{N}/u.test(normalized)) return [normalized];
  const bases: string[] = [];
  const add = (candidate: string | null | undefined) => {
    if (candidate && candidate.length >= 2 && !bases.includes(candidate)) {
      bases.push(candidate);
    }
  };
  add(normalized);
  add(IRREGULAR_FAMILIES[normalized]);
  for (const base of metaphorWordBases(normalized)) add(base);
  return bases;
}

/** Lowercase a word, straighten apostrophes, strip a possessive. */
export function normalizeMotifWord(word: string): string {
  return word
    .trim()
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/'s$/, "")
    .replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}']+$/gu, "");
}

const WORD_PATTERN = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;

/** Normalized words of a text: case and punctuation set aside. */
export function normalizeMotifWords(text: string): string[] {
  return [...text.matchAll(WORD_PATTERN)].map((match) =>
    normalizeMotifWord(match[0]),
  );
}

/**
 * Whether a word is set aside as a motif candidate by the
 * authored stop list, read at the word and at its candidate
 * bases (so "being" is set aside with "be").
 */
export function isMotifStopWord(word: string): boolean {
  const normalized = normalizeMotifWord(word);
  if (!normalized) return false;
  return motifWordBases(normalized).some((base) => STOP_WORD_SET.has(base));
}

/**
 * Similarity of two companies of neighbouring words: shared
 * neighbours over all neighbours in either company. Two empty
 * companies read as 1 — neither return kept company the other
 * lacked — and the counts beside the figure say so.
 */
export function motifContextSimilarity(
  first: readonly string[],
  second: readonly string[],
): number {
  const firstSet = new Set(first);
  const secondSet = new Set(second);
  if (firstSet.size === 0 && secondSet.size === 0) return 1;
  let shared = 0;
  for (const word of firstSet) if (secondSet.has(word)) shared++;
  const union = firstSet.size + secondSet.size - shared;
  return union === 0 ? 1 : round4(shared / union);
}

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

export interface MotifDepthLineInput {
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

export interface DeclaredMotifInput {
  /** The writer's name for the motif, as stated. */
  name: string;
  /**
   * Wordings the motif returns under, e.g. ["brass key", "the key"].
   * When absent, the name itself is the one form read.
   */
  forms?: readonly string[];
}

export interface MotifDepthInput {
  lines: readonly (string | MotifDepthLineInput)[];
  /**
   * Returns a word family or phrase needs to read as a motif
   * candidate. Default 3.
   */
  minOccurrences?: number;
  /** Longest returning phrase read, in words. Default 4. */
  maxPhraseWords?: number;
  /**
   * Neighbouring words read as an occurrence's company, each
   * side, inside its own line. Default 4.
   */
  contextWindowWords?: number;
  /**
   * Absence in written lines after which a return reads as a
   * return after absence. Default 3.
   */
  returnAbsenceLines?: number;
  /** Writer-added stop words for this reading only. */
  additionalStopWords?: readonly string[];
  /**
   * Words restored as content for this reading even where the
   * stop list or the three-letter floor would set them aside —
   * for a motif carried by a small word ("ash", "ox", "no").
   */
  includedWords?: readonly string[];
  /** Words left out of candidacy for this reading entirely. */
  excludedWords?: readonly string[];
  /** Motifs the writer declares, read beside the discovered ones. */
  declaredMotifs?: readonly DeclaredMotifInput[];
}

/** Lines as an input object, a bare line list, or one text block. */
export type MotifDepthTextInput =
  | string
  | readonly string[]
  | MotifDepthInput;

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

interface ResolvedOptions {
  minOccurrences: number;
  maxPhraseWords: number;
  contextWindowWords: number;
  returnAbsenceLines: number;
}

interface MotifToken {
  /** The token as written. */
  text: string;
  normalized: string;
  bases: readonly string[];
  writtenIndex: number;
  lineIndex: number;
  tokenIndex: number;
  stanzaIndex: number;
  voice: string | null;
  section: string | null;
  /** First letter capital, the rest not all capitals. */
  capitalized: boolean;
  /** Eligible to stand as (part of) a motif candidate. */
  content: boolean;
  /** Form-family key for content tokens; null otherwise. */
  familyKey: string | null;
}

interface MotifWrittenLine {
  writtenIndex: number;
  lineIndex: number;
  text: string;
  stanzaIndex: number;
  positionInStanza: number;
  stanzaLineCount: number;
  voice: string | null;
  section: string | null;
  tokens: readonly MotifToken[];
}

interface DeclaredMotif {
  name: string;
  /** Normalized form wordings, deduplicated, in stated order. */
  forms: readonly (readonly string[])[];
  formTexts: readonly string[];
  omittedFormCount: number;
}

interface ParsedInput {
  lines: readonly MotifWrittenLine[];
  tokens: readonly MotifToken[];
  omittedWrittenLineCount: number;
  omittedWordCount: number;
  stanzaCount: number;
  wordCount: number;
  contentWordCount: number;
  options: ResolvedOptions;
  declared: readonly DeclaredMotif[];
  omittedDeclaredCount: number;
  /** Family key by normalized content word. */
  familyKeyByWord: ReadonlyMap<string, string>;
  notes: readonly string[];
}

function normalizeInput(input: MotifDepthTextInput): MotifDepthInput {
  if (typeof input === "string") return { lines: input.split(/\r?\n/) };
  if (Array.isArray(input)) return { lines: input as readonly string[] };
  return input as MotifDepthInput;
}

function resolveOptions(
  input: MotifDepthInput,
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
    minOccurrences: whole(
      input.minOccurrences,
      DEFAULT_MIN_MOTIF_OCCURRENCES,
      2,
      100,
      "minimum motif occurrences",
    ),
    maxPhraseWords: whole(
      input.maxPhraseWords,
      DEFAULT_MAX_MOTIF_PHRASE_WORDS,
      2,
      8,
      "maximum phrase words",
    ),
    contextWindowWords: whole(
      input.contextWindowWords,
      DEFAULT_MOTIF_CONTEXT_WINDOW,
      1,
      12,
      "context window words",
    ),
    returnAbsenceLines: whole(
      input.returnAbsenceLines,
      DEFAULT_MOTIF_RETURN_ABSENCE_LINES,
      1,
      1_000,
      "return absence lines",
    ),
  };
}

function wordOptionSet(
  words: readonly string[] | undefined,
  notes: string[],
  label: string,
): Set<string> {
  const set = new Set<string>();
  for (const word of words ?? []) {
    const normalized = normalizeMotifWord(word);
    if (!normalized) continue;
    if (normalized.includes(" ")) {
      notes.push(
        `The ${label} word "${word}" contains a space and was left out; these options take single words.`,
      );
      continue;
    }
    set.add(normalized);
  }
  return set;
}

function parseDeclared(
  input: MotifDepthInput,
  notes: string[],
): { declared: DeclaredMotif[]; omittedDeclaredCount: number } {
  const declared: DeclaredMotif[] = [];
  const seenNames = new Set<string>();
  let omittedDeclaredCount = 0;
  for (const entry of input.declaredMotifs ?? []) {
    const name = entry?.name?.trim() ?? "";
    if (!name) {
      notes.push(
        "A declared motif with no name was left out; a declaration is read at the name and forms the writer states.",
      );
      continue;
    }
    const nameKey = normalizeMotifWords(name).join(" ");
    if (seenNames.has(nameKey)) {
      notes.push(
        `The declared motif "${name}" was stated more than once and is read once, at its first statement.`,
      );
      continue;
    }
    seenNames.add(nameKey);
    if (declared.length >= MAX_DECLARED_MOTIFS) {
      omittedDeclaredCount++;
      continue;
    }
    const statedForms =
      entry.forms && entry.forms.length > 0 ? entry.forms : [name];
    const forms: string[][] = [];
    const formTexts: string[] = [];
    const seenForms = new Set<string>();
    let omittedFormCount = 0;
    for (const form of statedForms) {
      const words = normalizeMotifWords(form ?? "");
      if (words.length === 0) {
        notes.push(
          `A form of the declared motif "${name}" held no words and was left out.`,
        );
        continue;
      }
      const key = words.join(" ");
      if (seenForms.has(key)) continue;
      seenForms.add(key);
      if (forms.length >= MAX_DECLARED_MOTIF_FORMS) {
        omittedFormCount++;
        continue;
      }
      forms.push(words);
      formTexts.push(key);
    }
    if (forms.length === 0) {
      notes.push(
        `The declared motif "${name}" stated no readable form and was left out of the declared reading.`,
      );
      continue;
    }
    declared.push({ name, forms, formTexts, omittedFormCount });
  }
  if (omittedDeclaredCount > 0) {
    notes.push(
      `${omittedDeclaredCount} declared ${plural(omittedDeclaredCount, "motif")} past the first ${MAX_DECLARED_MOTIFS} were counted here and left out of the declared reading.`,
    );
  }
  return { declared, omittedDeclaredCount };
}

function parseInput(rawInput: MotifDepthTextInput): ParsedInput {
  const input = normalizeInput(rawInput);
  const notes: string[] = [];
  const options = resolveOptions(input, notes);
  const additionalStop = wordOptionSet(
    input.additionalStopWords,
    notes,
    "additional stop",
  );
  const included = wordOptionSet(input.includedWords, notes, "included");
  const excluded = wordOptionSet(input.excludedWords, notes, "excluded");
  if (excluded.size > 0) {
    notes.push(
      `${excluded.size} excluded ${plural(excluded.size, "word")} ${excluded.size === 1 ? "was" : "were"} left out of motif candidacy for this reading: ${[...excluded].sort().join(", ")}. The words still count in the piece's word total.`,
    );
  }
  const { declared, omittedDeclaredCount } = parseDeclared(input, notes);

  const isContent = (normalized: string, bases: readonly string[]): boolean => {
    if (!/[\p{L}]/u.test(normalized)) return false;
    if (excluded.has(normalized) || bases.some((b) => excluded.has(b))) {
      return false;
    }
    if (included.has(normalized) || bases.some((b) => included.has(b))) {
      return true;
    }
    if (normalized.length < 3) return false;
    if (bases.some((b) => STOP_WORD_SET.has(b) || additionalStop.has(b))) {
      return false;
    }
    return true;
  };

  interface DraftLine {
    lineIndex: number;
    text: string;
    stanzaIndex: number;
    voice: string | null;
    section: string | null;
    rawTokens: { text: string; normalized: string }[];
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
    if (drafts.length >= MAX_MOTIF_LINES) {
      omittedWrittenLineCount++;
      omittedWordCount += matches.length;
      return;
    }
    const rawTokens: DraftLine["rawTokens"] = [];
    for (const match of matches) {
      if (wordsRead >= MAX_MOTIF_WORDS) {
        omittedWordCount++;
        continue;
      }
      wordsRead++;
      rawTokens.push({
        text: match[0],
        normalized: normalizeMotifWord(match[0]),
      });
    }
    drafts.push({
      lineIndex,
      text: text.trim(),
      stanzaIndex: raw.stanzaIndex ?? inferredStanza,
      voice: raw.voice?.trim() ? raw.voice.trim() : null,
      section: raw.section?.trim() ? raw.section.trim() : null,
      rawTokens,
    });
  });

  // Form families over distinct content words: words sharing any
  // candidate base chain into one family. The family key is its
  // most frequent form, ties by first appearance — a label for
  // reading, with every form kept beside it.
  const wordCounts = new Map<string, number>();
  const wordFirstSeen = new Map<string, number>();
  let tokenOrder = 0;
  for (const draft of drafts) {
    for (const rawToken of draft.rawTokens) {
      const bases = motifWordBases(rawToken.normalized);
      if (!isContent(rawToken.normalized, bases)) continue;
      wordCounts.set(
        rawToken.normalized,
        (wordCounts.get(rawToken.normalized) ?? 0) + 1,
      );
      if (!wordFirstSeen.has(rawToken.normalized)) {
        wordFirstSeen.set(rawToken.normalized, tokenOrder);
      }
      tokenOrder++;
    }
  }
  const distinctWords = [...wordCounts.keys()];
  const parent = distinctWords.map((_, i) => i);
  const find = (i: number): number => {
    let root = i;
    while (parent[root] !== root) root = parent[root];
    while (parent[i] !== root) {
      const next = parent[i];
      parent[i] = root;
      i = next;
    }
    return root;
  };
  const firstWordByBase = new Map<string, number>();
  distinctWords.forEach((word, index) => {
    for (const base of motifWordBases(word)) {
      const other = firstWordByBase.get(base);
      if (other === undefined) firstWordByBase.set(base, index);
      else {
        const rootA = find(index);
        const rootB = find(other);
        if (rootA !== rootB) parent[rootB] = rootA;
      }
    }
  });
  const familyMembers = new Map<number, string[]>();
  distinctWords.forEach((word, index) => {
    const root = find(index);
    const group = familyMembers.get(root);
    if (group) group.push(word);
    else familyMembers.set(root, [word]);
  });
  const familyKeyByWord = new Map<string, string>();
  for (const members of familyMembers.values()) {
    const key = [...members].sort(
      (a, b) =>
        (wordCounts.get(b) ?? 0) - (wordCounts.get(a) ?? 0) ||
        (wordFirstSeen.get(a) ?? 0) - (wordFirstSeen.get(b) ?? 0),
    )[0];
    for (const member of members) familyKeyByWord.set(member, key);
  }

  const stanzaTotals = new Map<number, number>();
  for (const draft of drafts) {
    stanzaTotals.set(
      draft.stanzaIndex,
      (stanzaTotals.get(draft.stanzaIndex) ?? 0) + 1,
    );
  }
  const stanzaSeen = new Map<number, number>();
  const lines: MotifWrittenLine[] = drafts.map((draft, writtenIndex) => {
    const positionInStanza = stanzaSeen.get(draft.stanzaIndex) ?? 0;
    stanzaSeen.set(draft.stanzaIndex, positionInStanza + 1);
    const voice = draft.voice;
    const section = draft.section;
    const tokens: MotifToken[] = draft.rawTokens.map((rawToken, tokenIndex) => {
      const bases = motifWordBases(rawToken.normalized);
      const content = isContent(rawToken.normalized, bases);
      return {
        text: rawToken.text,
        normalized: rawToken.normalized,
        bases,
        writtenIndex,
        lineIndex: draft.lineIndex,
        tokenIndex,
        stanzaIndex: draft.stanzaIndex,
        voice,
        section,
        capitalized:
          /^\p{Lu}/u.test(rawToken.text) &&
          rawToken.text !== rawToken.text.toUpperCase(),
        content,
        familyKey: content
          ? (familyKeyByWord.get(rawToken.normalized) ?? rawToken.normalized)
          : null,
      };
    });
    return {
      writtenIndex,
      lineIndex: draft.lineIndex,
      text: draft.text,
      stanzaIndex: draft.stanzaIndex,
      positionInStanza,
      stanzaLineCount: stanzaTotals.get(draft.stanzaIndex) ?? 1,
      voice,
      section,
      tokens,
    };
  });

  if (omittedWrittenLineCount > 0 || omittedWordCount > 0) {
    notes.push(
      `${omittedWrittenLineCount} written ${plural(omittedWrittenLineCount, "line")} and ${omittedWordCount} ${plural(omittedWordCount, "word")} past the reading caps (${MAX_MOTIF_LINES} lines, ${MAX_MOTIF_WORDS} words) were counted here and left out of the readings, so every figure describes the lines and words read.`,
    );
  }

  const tokens = lines.flatMap((line) => [...line.tokens]);
  return {
    lines,
    tokens,
    omittedWrittenLineCount,
    omittedWordCount,
    stanzaCount: stanzaTotals.size,
    wordCount: tokens.length,
    contentWordCount: tokens.filter((token) => token.content).length,
    options,
    declared,
    omittedDeclaredCount,
    familyKeyByWord,
    notes,
  };
}

/* ------------------------------------------------------------------ */
/* Shared statistics                                                   */
/* ------------------------------------------------------------------ */

export interface MotifGapStats {
  count: number;
  mean: number | null;
  median: number | null;
  min: number | null;
  max: number | null;
}

function gapStats(values: readonly number[]): MotifGapStats {
  if (values.length === 0) {
    return { count: 0, mean: null, median: null, min: null, max: null };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return {
    count: values.length,
    mean: round4(values.reduce((sum, v) => sum + v, 0) / values.length),
    median: round4(
      sorted.length % 2 === 1
        ? sorted[middle]
        : (sorted[middle - 1] + sorted[middle]) / 2,
    ),
    min: sorted[0],
    max: sorted[sorted.length - 1],
  };
}

function gapsOf(positions: readonly number[]): number[] {
  const gaps: number[] = [];
  for (let i = 1; i < positions.length; i++) {
    gaps.push(positions[i] - positions[i - 1]);
  }
  return gaps;
}

export interface MotifLabelCount {
  /** Label as written; null gathers the unlabelled lines. */
  label: string | null;
  count: number;
}

/** Label counts in first-appearance order, unlabelled last. */
function labelCounts(
  labels: readonly (string | null)[],
): MotifLabelCount[] {
  const counts = new Map<string, number>();
  let unlabelled = 0;
  for (const label of labels) {
    if (label === null) unlabelled++;
    else counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  const rows = [...counts.entries()].map(([label, count]) => ({
    label: label as string | null,
    count,
  }));
  if (unlabelled > 0) rows.push({ label: null, count: unlabelled });
  return rows;
}

export type MotifThirdId = "beginning" | "middle" | "end";

export const MOTIF_THIRD_IDS: readonly MotifThirdId[] = [
  "beginning",
  "middle",
  "end",
];

/** Which third of the written lines a position falls in. */
function thirdOf(writtenIndex: number, lineCount: number): MotifThirdId {
  if (lineCount <= 0) return "beginning";
  const position = Math.floor((writtenIndex * 3) / lineCount);
  return MOTIF_THIRD_IDS[Math.min(2, Math.max(0, position))];
}

export interface MotifThirdCount {
  third: MotifThirdId;
  count: number;
  /** Share of this motif's occurrences, 0–1. */
  shareOfOccurrences: number;
}

function thirdCounts(
  writtenIndexes: readonly number[],
  lineCount: number,
): MotifThirdCount[] {
  return MOTIF_THIRD_IDS.map((third) => {
    const count = writtenIndexes.filter(
      (index) => thirdOf(index, lineCount) === third,
    ).length;
    return {
      third,
      count,
      shareOfOccurrences: share(count, writtenIndexes.length),
    };
  });
}

function positionShare(writtenIndex: number, lineCount: number): number {
  return lineCount <= 1 ? 0 : round4(writtenIndex / (lineCount - 1));
}

/* ------------------------------------------------------------------ */
/* 1. Motif candidates                                                 */
/* ------------------------------------------------------------------ */

export interface MotifFormCount {
  /** Normalized form as written, case set aside. */
  form: string;
  count: number;
  writtenIndexes: readonly number[];
}

export interface MotifCandidate {
  /**
   * Family label: the most frequent form, ties by first
   * appearance. A label for reading; every form stands beside it.
   */
  key: string;
  /** First occurrence as written. */
  displayForm: string;
  /** Exact normalized forms, most frequent then first appearance. */
  forms: readonly MotifFormCount[];
  formCount: number;
  omittedFormCount: number;
  /**
   * Candidate bases every form shares. Empty where chaining
   * gathered forms with no base in common — visible, not hidden.
   */
  sharedBaseForms: readonly string[];
  /** Occurrences across every form. */
  count: number;
  /** Returns after the first occurrence: count − 1. */
  returnCount: number;
  /** Occurrences per hundred written words. */
  perHundredWords: number;
  writtenIndexes: readonly number[];
  /** Distinct written lines carrying the motif. */
  lineCount: number;
  /** Share of written lines carrying the motif, 0–1. */
  lineShare: number;
  stanzaIndexes: readonly number[];
  stanzaCount: number;
  /** Share of stanzas carrying the motif, 0–1. */
  stanzaShare: number;
  /** Written-line gaps between successive occurrences. */
  gaps: readonly number[];
  gapStats: MotifGapStats;
  /** Longest absence between occurrences, in written lines. */
  longestAbsenceLines: number;
  /** Returns after an absence of at least the stated length. */
  returnsAfterAbsence: number;
  /** Occurrences in the same or the next written line as the last. */
  clusteredOccurrenceCount: number;
  firstWrittenIndex: number;
  lastWrittenIndex: number;
  /** Position shares across written lines: 0 first, 1 last. */
  firstPositionShare: number;
  lastPositionShare: number;
  /** Written lines from first to last occurrence, inclusive. */
  spanLines: number;
  thirds: readonly MotifThirdCount[];
  /** Occurrences written capitalized (not all capitals). */
  capitalizedCount: number;
  /** Occurrences opening their written line. */
  lineOpeningCount: number;
  /** Occurrences closing their written line. */
  lineClosingCount: number;
  voices: readonly MotifLabelCount[];
  sections: readonly MotifLabelCount[];
}

interface CandidateInternal {
  candidate: MotifCandidate;
  occurrences: readonly MotifToken[];
  lineSet: ReadonlySet<number>;
  stanzaSet: ReadonlySet<number>;
}

function buildCandidates(parsed: ParsedInput): CandidateInternal[] {
  const byFamily = new Map<string, MotifToken[]>();
  for (const token of parsed.tokens) {
    if (!token.content || token.familyKey === null) continue;
    const group = byFamily.get(token.familyKey);
    if (group) group.push(token);
    else byFamily.set(token.familyKey, [token]);
  }
  const candidates: CandidateInternal[] = [];
  for (const [key, occurrences] of byFamily) {
    if (occurrences.length < parsed.options.minOccurrences) continue;
    const writtenIndexes = occurrences.map((token) => token.writtenIndex);
    const gaps = gapsOf(writtenIndexes);
    const lineSet = new Set(writtenIndexes);
    const stanzaSet = new Set(occurrences.map((token) => token.stanzaIndex));

    const formMap = new Map<string, number[]>();
    for (const token of occurrences) {
      const indexes = formMap.get(token.normalized);
      if (indexes) indexes.push(token.writtenIndex);
      else formMap.set(token.normalized, [token.writtenIndex]);
    }
    const allForms: MotifFormCount[] = [...formMap.entries()]
      .map(([form, indexes]) => ({
        form,
        count: indexes.length,
        writtenIndexes: indexes,
      }))
      .sort(
        (a, b) =>
          b.count - a.count || a.writtenIndexes[0] - b.writtenIndexes[0],
      );
    const sharedBaseForms = allForms
      .map((entry) => motifWordBases(entry.form))
      .reduce<string[]>(
        (shared, bases, index) =>
          index === 0 ? [...bases] : shared.filter((b) => bases.includes(b)),
        [],
      );

    const first = occurrences[0];
    const last = occurrences[occurrences.length - 1];
    candidates.push({
      occurrences,
      lineSet,
      stanzaSet,
      candidate: {
        key,
        displayForm: first.text,
        forms: allForms.slice(0, MAX_MOTIF_FORMS_LISTED),
        formCount: allForms.length,
        omittedFormCount: Math.max(
          0,
          allForms.length - MAX_MOTIF_FORMS_LISTED,
        ),
        sharedBaseForms,
        count: occurrences.length,
        returnCount: occurrences.length - 1,
        perHundredWords:
          parsed.wordCount === 0
            ? 0
            : round4((occurrences.length / parsed.wordCount) * 100),
        writtenIndexes,
        lineCount: lineSet.size,
        lineShare: share(lineSet.size, parsed.lines.length),
        stanzaIndexes: occurrences.map((token) => token.stanzaIndex),
        stanzaCount: stanzaSet.size,
        stanzaShare: share(stanzaSet.size, parsed.stanzaCount),
        gaps,
        gapStats: gapStats(gaps),
        longestAbsenceLines:
          gaps.length === 0 ? 0 : Math.max(...gaps.map((gap) => gap - 1)),
        returnsAfterAbsence: gaps.filter(
          (gap) => gap - 1 >= parsed.options.returnAbsenceLines,
        ).length,
        clusteredOccurrenceCount: gaps.filter((gap) => gap <= 1).length,
        firstWrittenIndex: first.writtenIndex,
        lastWrittenIndex: last.writtenIndex,
        firstPositionShare: positionShare(
          first.writtenIndex,
          parsed.lines.length,
        ),
        lastPositionShare: positionShare(
          last.writtenIndex,
          parsed.lines.length,
        ),
        spanLines: last.writtenIndex - first.writtenIndex + 1,
        thirds: thirdCounts(writtenIndexes, parsed.lines.length),
        capitalizedCount: occurrences.filter((token) => token.capitalized)
          .length,
        lineOpeningCount: occurrences.filter(
          (token) => token.tokenIndex === 0,
        ).length,
        lineClosingCount: occurrences.filter(
          (token) =>
            token.tokenIndex ===
            parsed.lines[token.writtenIndex].tokens.length - 1,
        ).length,
        voices: labelCounts(occurrences.map((token) => token.voice)),
        sections: labelCounts(occurrences.map((token) => token.section)),
      },
    });
  }
  // Listing order: most returns first, then first appearance. An
  // ordering for reading, not a ranking of worth.
  return candidates.sort(
    (a, b) =>
      b.candidate.count - a.candidate.count ||
      a.candidate.firstWrittenIndex - b.candidate.firstWrittenIndex ||
      a.candidate.key.localeCompare(b.candidate.key),
  );
}

export interface MotifCandidatesResult {
  writtenLineCount: number;
  omittedWrittenLineCount: number;
  omittedWordCount: number;
  stanzaCount: number;
  wordCount: number;
  /** Words eligible as motif material at the stated options. */
  contentWordCount: number;
  /** Share of words that are content words, 0–1. */
  contentWordShare: number;
  /** Distinct content form families in the piece. */
  distinctFamilyCount: number;
  /** Form families appearing once. */
  singleUseFamilyCount: number;
  /** Candidates, most returns then first appearance. */
  candidates: readonly MotifCandidate[];
  candidateCount: number;
  omittedCandidateCount: number;
  /** Occurrences across every candidate. */
  candidateOccurrenceCount: number;
  /** Share of content words carried by candidates, 0–1. */
  candidateContentShare: number;
  /** Written lines carrying at least one candidate. */
  linesWithCandidate: number;
  linesWithCandidateShare: number;
  /** Largest return count of any candidate; 0 when none return. */
  mostReturns: number;
  /** Candidate keys at that count, in listing order. */
  mostReturnedKeys: readonly string[];
  minOccurrences: number;
  returnAbsenceLines: number;
  notes: readonly string[];
}

function candidatesResult(
  parsed: ParsedInput,
  candidates: readonly CandidateInternal[],
): MotifCandidatesResult {
  const familyCounts = new Map<string, number>();
  for (const token of parsed.tokens) {
    if (token.content && token.familyKey !== null) {
      familyCounts.set(
        token.familyKey,
        (familyCounts.get(token.familyKey) ?? 0) + 1,
      );
    }
  }
  const candidateOccurrenceCount = candidates.reduce(
    (sum, entry) => sum + entry.candidate.count,
    0,
  );
  const linesWithCandidate = new Set(
    candidates.flatMap((entry) => [...entry.lineSet]),
  ).size;
  const mostReturns =
    candidates.length > 0
      ? Math.max(...candidates.map((entry) => entry.candidate.count))
      : 0;
  const notes: string[] = [...parsed.notes];
  if (parsed.lines.length === 0) {
    notes.push(
      "No written lines yet, so there are no returning elements to read. Candidates appear as soon as a content word family returns the stated number of times.",
    );
  } else if (candidates.length === 0) {
    notes.push(
      `No content word family returns ${parsed.options.minOccurrences} or more times at the stated minimum. A piece whose elements each appear once is an ordinary shape; a motif carried by synonyms, pronouns, stop-listed words, or a picture never named would not show here.`,
    );
  } else {
    notes.push(
      "Candidates gather form families — inflections chained by shared candidate bases — with the exact forms and shared bases beside each family. A returning word is a candidate, not proof of a motif, and return counts say nothing about what an element means.",
    );
  }
  return {
    writtenLineCount: parsed.lines.length,
    omittedWrittenLineCount: parsed.omittedWrittenLineCount,
    omittedWordCount: parsed.omittedWordCount,
    stanzaCount: parsed.stanzaCount,
    wordCount: parsed.wordCount,
    contentWordCount: parsed.contentWordCount,
    contentWordShare: share(parsed.contentWordCount, parsed.wordCount),
    distinctFamilyCount: familyCounts.size,
    singleUseFamilyCount: [...familyCounts.values()].filter(
      (count) => count === 1,
    ).length,
    candidates: candidates
      .slice(0, MAX_MOTIF_CANDIDATES_LISTED)
      .map((entry) => entry.candidate),
    candidateCount: candidates.length,
    omittedCandidateCount: Math.max(
      0,
      candidates.length - MAX_MOTIF_CANDIDATES_LISTED,
    ),
    candidateOccurrenceCount,
    candidateContentShare: share(
      candidateOccurrenceCount,
      parsed.contentWordCount,
    ),
    linesWithCandidate,
    linesWithCandidateShare: share(linesWithCandidate, parsed.lines.length),
    mostReturns,
    mostReturnedKeys: candidates
      .filter((entry) => entry.candidate.count === mostReturns)
      .map((entry) => entry.candidate.key),
    minOccurrences: parsed.options.minOccurrences,
    returnAbsenceLines: parsed.options.returnAbsenceLines,
    notes,
  };
}

export function analyzeMotifCandidates(
  input: MotifDepthTextInput,
): MotifCandidatesResult {
  const parsed = parseInput(input);
  return candidatesResult(parsed, buildCandidates(parsed));
}

/* ------------------------------------------------------------------ */
/* 2. Motif phrases                                                    */
/* ------------------------------------------------------------------ */

export interface MotifPhrase {
  /** Normalized words of the phrase, in order. */
  words: readonly string[];
  normalizedText: string;
  /** The phrase at its first occurrence, as written. */
  displayText: string;
  wordLength: number;
  /** Content words the phrase holds. */
  contentWordCount: number;
  /** Candidate keys of the phrase's content words, in order. */
  contentFamilyKeys: readonly string[];
  /** Occurrences, overlapping occurrences counted as written. */
  count: number;
  writtenIndexes: readonly number[];
  lineCount: number;
  lineShare: number;
  gaps: readonly number[];
  gapStats: MotifGapStats;
  firstWrittenIndex: number;
  lastWrittenIndex: number;
  thirds: readonly MotifThirdCount[];
}

export interface MotifPhrasesResult {
  writtenLineCount: number;
  /** Maximal returning phrases, longest then most returns then first. */
  phrases: readonly MotifPhrase[];
  phraseCount: number;
  omittedPhraseCount: number;
  /** Distinct written lines covered by any maximal phrase. */
  coveredLineCount: number;
  coveredLineShare: number;
  longestPhraseWords: number;
  maxPhraseWords: number;
  minOccurrences: number;
  notes: readonly string[];
}

interface PhraseEntry {
  key: string;
  words: string[];
  contentWordCount: number;
  starts: { writtenIndex: number; tokenIndex: number }[];
}

function buildPhrases(parsed: ParsedInput): MotifPhrase[] {
  const { options } = parsed;
  const entries = new Map<string, PhraseEntry>();
  for (const line of parsed.lines) {
    const tokens = line.tokens;
    const maxLength = Math.min(options.maxPhraseWords, tokens.length);
    for (let length = 2; length <= maxLength; length++) {
      for (let start = 0; start + length <= tokens.length; start++) {
        const slice = tokens.slice(start, start + length);
        const contentWordCount = slice.filter((t) => t.content).length;
        if (contentWordCount < 2) continue;
        const words = slice.map((t) => t.normalized);
        const key = words.join(" ");
        const entry = entries.get(key);
        if (entry) {
          entry.starts.push({
            writtenIndex: line.writtenIndex,
            tokenIndex: start,
          });
        } else {
          entries.set(key, {
            key,
            words,
            contentWordCount,
            starts: [{ writtenIndex: line.writtenIndex, tokenIndex: start }],
          });
        }
      }
    }
  }
  const returning = [...entries.values()].filter(
    (entry) => entry.starts.length >= options.minOccurrences,
  );
  // A phrase is part of a longer phrase when a longer returning
  // phrase contains it and returns exactly as often: its returns
  // are then exactly the longer phrase's returns, and listing
  // both would list the unit and its fragments side by side.
  const subsumed = new Set<string>();
  for (const entry of returning) {
    const length = entry.words.length;
    for (let subLength = 2; subLength < length; subLength++) {
      for (let offset = 0; offset + subLength <= length; offset++) {
        const subKey = entry.words.slice(offset, offset + subLength).join(" ");
        const sub = entries.get(subKey);
        if (sub && sub.starts.length === entry.starts.length) {
          subsumed.add(subKey);
        }
      }
    }
  }
  const phrases: MotifPhrase[] = returning
    .filter((entry) => !subsumed.has(entry.key))
    .map((entry) => {
      const first = entry.starts[0];
      const firstLine = parsed.lines[first.writtenIndex];
      const firstTokens = firstLine.tokens.slice(
        first.tokenIndex,
        first.tokenIndex + entry.words.length,
      );
      const writtenIndexes = entry.starts.map((start) => start.writtenIndex);
      const lineSet = new Set(writtenIndexes);
      return {
        words: entry.words,
        normalizedText: entry.key,
        displayText: firstTokens.map((t) => t.text).join(" "),
        wordLength: entry.words.length,
        contentWordCount: entry.contentWordCount,
        contentFamilyKeys: firstTokens
          .filter((t) => t.content && t.familyKey !== null)
          .map((t) => t.familyKey as string),
        count: entry.starts.length,
        writtenIndexes,
        lineCount: lineSet.size,
        lineShare: share(lineSet.size, parsed.lines.length),
        gaps: gapsOf(writtenIndexes),
        gapStats: gapStats(gapsOf(writtenIndexes)),
        firstWrittenIndex: writtenIndexes[0],
        lastWrittenIndex: writtenIndexes[writtenIndexes.length - 1],
        thirds: thirdCounts(writtenIndexes, parsed.lines.length),
      };
    });
  return phrases.sort(
    (a, b) =>
      b.wordLength - a.wordLength ||
      b.count - a.count ||
      a.firstWrittenIndex - b.firstWrittenIndex ||
      a.normalizedText.localeCompare(b.normalizedText),
  );
}

function phrasesResult(
  parsed: ParsedInput,
  phrases: readonly MotifPhrase[],
): MotifPhrasesResult {
  const covered = new Set(phrases.flatMap((phrase) => phrase.writtenIndexes));
  const notes: string[] = [...parsed.notes];
  if (phrases.length === 0) {
    notes.push(
      "No sequence of two or more words holding at least two content words returns together inside lines at the stated minimum. Single returning words, where they exist, are read in the candidates reading.",
    );
  } else {
    notes.push(
      "Phrases are maximal: a sequence returning exactly when a longer sequence containing it returns is listed as part of that longer phrase, not beside it. Phrases read exact normalized wording and never cross a line break, so a wording returning with an inflection changed reads as a neighbouring phrase, gathered at word level in the candidates reading.",
    );
  }
  return {
    writtenLineCount: parsed.lines.length,
    phrases: phrases.slice(0, MAX_MOTIF_PHRASES_LISTED),
    phraseCount: phrases.length,
    omittedPhraseCount: Math.max(0, phrases.length - MAX_MOTIF_PHRASES_LISTED),
    coveredLineCount: covered.size,
    coveredLineShare: share(covered.size, parsed.lines.length),
    longestPhraseWords:
      phrases.length > 0
        ? Math.max(...phrases.map((phrase) => phrase.wordLength))
        : 0,
    maxPhraseWords: parsed.options.maxPhraseWords,
    minOccurrences: parsed.options.minOccurrences,
    notes,
  };
}

export function analyzeMotifPhrases(
  input: MotifDepthTextInput,
): MotifPhrasesResult {
  const parsed = parseInput(input);
  return phrasesResult(parsed, buildPhrases(parsed));
}

/* ------------------------------------------------------------------ */
/* 3. Motif development                                                */
/* ------------------------------------------------------------------ */

export interface MotifOccurrenceContext {
  /** Occurrence number in written order, from 0. */
  occurrenceIndex: number;
  writtenIndex: number;
  lineIndex: number;
  tokenIndex: number;
  /** Normalized form at this occurrence. */
  form: string;
  /** The occurrence as written. */
  displayForm: string;
  stanzaIndex: number;
  voice: string | null;
  section: string | null;
  /**
   * Neighbouring content families within the stated window, in
   * written order, each once. The motif's own family is left out.
   */
  contextKeys: readonly string[];
  /** Neighbours appearing with this motif for the first time here. */
  newContextKeys: readonly string[];
  /** Distinct neighbours seen with the motif up to and including here. */
  cumulativeContextCount: number;
  /** Content family immediately before, where one stands there. */
  leftNeighborKey: string | null;
  /** Content family immediately after, where one stands there. */
  rightNeighborKey: string | null;
}

export interface MotifCollocate {
  key: string;
  /** Occurrences of the motif whose company held this neighbour. */
  occurrenceCount: number;
  /** Share of the motif's occurrences, 0–1. */
  occurrenceShare: number;
  /** Neighbour tokens in windows, counting repeats in one window. */
  tokenCount: number;
  firstWrittenIndex: number;
  lastWrittenIndex: number;
}

export interface MotifContextComparison {
  firstContextKeys: readonly string[];
  secondContextKeys: readonly string[];
  sharedContextKeys: readonly string[];
  /** Neighbours in the second company the first did not hold. */
  addedContextKeys: readonly string[];
  /** Neighbours in the first company the second set aside. */
  setAsideContextKeys: readonly string[];
  /** Shared over all neighbours in either company, 0–1. */
  similarity: number;
}

export interface MotifDevelopment {
  key: string;
  count: number;
  /** Occurrence contexts in written order, capped in listing. */
  occurrences: readonly MotifOccurrenceContext[];
  omittedOccurrenceCount: number;
  /** Neighbours by occurrence count, then first appearance. */
  collocates: readonly MotifCollocate[];
  collocateCount: number;
  omittedCollocateCount: number;
  /** Neighbours present in every occurrence's company. */
  steadyContextKeys: readonly string[];
  /** Mean distinct neighbours per occurrence. */
  meanContextSize: number;
  /** Occurrences whose company held no content neighbour. */
  solitaryOccurrenceCount: number;
  /** First occurrence's company against the last one's. */
  firstToLast: MotifContextComparison;
  /**
   * Company of the first half of occurrences against the second
   * half's (the first half holds floor(count/2) occurrences).
   */
  firstHalfToSecondHalf: MotifContextComparison;
  /** Forms in occurrence order. */
  formSequence: readonly string[];
  /** Adjacent occurrences whose form differs from the one before. */
  formChangeCount: number;
  leftNeighbors: readonly MotifLabelCount[];
  rightNeighbors: readonly MotifLabelCount[];
}

export interface MotifDevelopmentResult {
  writtenLineCount: number;
  /** Development per candidate, in candidate listing order. */
  motifs: readonly MotifDevelopment[];
  motifCount: number;
  omittedMotifCount: number;
  contextWindowWords: number;
  minOccurrences: number;
  notes: readonly string[];
}

function contextComparison(
  first: readonly string[],
  second: readonly string[],
): MotifContextComparison {
  const firstSet = new Set(first);
  const secondSet = new Set(second);
  return {
    firstContextKeys: [...firstSet],
    secondContextKeys: [...secondSet],
    sharedContextKeys: [...firstSet].filter((key) => secondSet.has(key)),
    addedContextKeys: [...secondSet].filter((key) => !firstSet.has(key)),
    setAsideContextKeys: [...firstSet].filter((key) => !secondSet.has(key)),
    similarity: motifContextSimilarity([...firstSet], [...secondSet]),
  };
}

function buildDevelopment(
  parsed: ParsedInput,
  entry: CandidateInternal,
): MotifDevelopment {
  const window = parsed.options.contextWindowWords;
  const contexts: MotifOccurrenceContext[] = [];
  const collocateMap = new Map<
    string,
    { occurrenceCount: number; tokenCount: number; first: number; last: number }
  >();
  const seenContext = new Set<string>();

  entry.occurrences.forEach((token, occurrenceIndex) => {
    const line = parsed.lines[token.writtenIndex];
    const neighbours: MotifToken[] = [];
    for (
      let i = Math.max(0, token.tokenIndex - window);
      i <= Math.min(line.tokens.length - 1, token.tokenIndex + window);
      i++
    ) {
      if (i === token.tokenIndex) continue;
      const neighbour = line.tokens[i];
      if (
        neighbour.content &&
        neighbour.familyKey !== null &&
        neighbour.familyKey !== entry.candidate.key
      ) {
        neighbours.push(neighbour);
      }
    }
    const contextKeys: string[] = [];
    for (const neighbour of neighbours) {
      const key = neighbour.familyKey as string;
      if (!contextKeys.includes(key)) contextKeys.push(key);
      const record = collocateMap.get(key);
      if (record) {
        record.tokenCount++;
        record.last = token.writtenIndex;
      } else {
        collocateMap.set(key, {
          occurrenceCount: 0,
          tokenCount: 1,
          first: token.writtenIndex,
          last: token.writtenIndex,
        });
      }
    }
    for (const key of contextKeys) {
      const record = collocateMap.get(key);
      if (record) record.occurrenceCount++;
    }
    const newContextKeys = contextKeys.filter((key) => !seenContext.has(key));
    for (const key of contextKeys) seenContext.add(key);
    const left = line.tokens[token.tokenIndex - 1];
    const right = line.tokens[token.tokenIndex + 1];
    contexts.push({
      occurrenceIndex,
      writtenIndex: token.writtenIndex,
      lineIndex: token.lineIndex,
      tokenIndex: token.tokenIndex,
      form: token.normalized,
      displayForm: token.text,
      stanzaIndex: token.stanzaIndex,
      voice: token.voice,
      section: token.section,
      contextKeys,
      newContextKeys,
      cumulativeContextCount: seenContext.size,
      leftNeighborKey:
        left?.content && left.familyKey !== entry.candidate.key
          ? left.familyKey
          : null,
      rightNeighborKey:
        right?.content && right.familyKey !== entry.candidate.key
          ? right.familyKey
          : null,
    });
  });

  const collocates: MotifCollocate[] = [...collocateMap.entries()]
    .map(([key, record]) => ({
      key,
      occurrenceCount: record.occurrenceCount,
      occurrenceShare: share(record.occurrenceCount, contexts.length),
      tokenCount: record.tokenCount,
      firstWrittenIndex: record.first,
      lastWrittenIndex: record.last,
    }))
    .sort(
      (a, b) =>
        b.occurrenceCount - a.occurrenceCount ||
        a.firstWrittenIndex - b.firstWrittenIndex ||
        a.key.localeCompare(b.key),
    );

  const half = Math.floor(contexts.length / 2);
  const unionKeys = (rows: readonly MotifOccurrenceContext[]): string[] => {
    const keys: string[] = [];
    for (const row of rows) {
      for (const key of row.contextKeys) {
        if (!keys.includes(key)) keys.push(key);
      }
    }
    return keys;
  };
  const formSequence = contexts.map((row) => row.form);

  return {
    key: entry.candidate.key,
    count: contexts.length,
    occurrences: contexts.slice(0, MAX_MOTIF_OCCURRENCES_LISTED),
    omittedOccurrenceCount: Math.max(
      0,
      contexts.length - MAX_MOTIF_OCCURRENCES_LISTED,
    ),
    collocates: collocates.slice(0, MAX_MOTIF_COLLOCATES_LISTED),
    collocateCount: collocates.length,
    omittedCollocateCount: Math.max(
      0,
      collocates.length - MAX_MOTIF_COLLOCATES_LISTED,
    ),
    steadyContextKeys: collocates
      .filter((collocate) => collocate.occurrenceCount === contexts.length)
      .map((collocate) => collocate.key),
    meanContextSize:
      contexts.length === 0
        ? 0
        : round4(
            contexts.reduce((sum, row) => sum + row.contextKeys.length, 0) /
              contexts.length,
          ),
    solitaryOccurrenceCount: contexts.filter(
      (row) => row.contextKeys.length === 0,
    ).length,
    firstToLast: contextComparison(
      contexts[0]?.contextKeys ?? [],
      contexts[contexts.length - 1]?.contextKeys ?? [],
    ),
    firstHalfToSecondHalf: contextComparison(
      unionKeys(contexts.slice(0, half)),
      unionKeys(contexts.slice(half)),
    ),
    formSequence,
    formChangeCount: formSequence.filter(
      (form, i) => i > 0 && form !== formSequence[i - 1],
    ).length,
    leftNeighbors: labelCounts(contexts.map((row) => row.leftNeighborKey)),
    rightNeighbors: labelCounts(contexts.map((row) => row.rightNeighborKey)),
  };
}

function developmentResult(
  parsed: ParsedInput,
  candidates: readonly CandidateInternal[],
  developments: readonly MotifDevelopment[],
): MotifDevelopmentResult {
  const notes: string[] = [...parsed.notes];
  if (developments.length === 0) {
    notes.push(
      "No candidate returns often enough for a development reading. Company is read once an element comes back; a single appearance has neighbours, but no return to compare them across.",
    );
  } else {
    notes.push(
      `Company is the content words within ${parsed.options.contextWindowWords} ${plural(parsed.options.contextWindowWords, "word")} of an occurrence inside its own line, the motif's own family left out. Neighbouring words are the observable company, not the meaning: a motif can change while keeping its neighbours, and gather new neighbours while meaning the same.`,
    );
  }
  return {
    writtenLineCount: parsed.lines.length,
    motifs: developments.slice(0, MAX_MOTIF_CANDIDATES_LISTED),
    motifCount: candidates.length,
    omittedMotifCount: Math.max(
      0,
      candidates.length - MAX_MOTIF_CANDIDATES_LISTED,
    ),
    contextWindowWords: parsed.options.contextWindowWords,
    minOccurrences: parsed.options.minOccurrences,
    notes,
  };
}

export function analyzeMotifDevelopment(
  input: MotifDepthTextInput,
): MotifDevelopmentResult {
  const parsed = parseInput(input);
  const candidates = buildCandidates(parsed);
  return developmentResult(
    parsed,
    candidates,
    candidates.map((entry) => buildDevelopment(parsed, entry)),
  );
}

/* ------------------------------------------------------------------ */
/* 4. Placement and carriers                                           */
/* ------------------------------------------------------------------ */

export type MotifSpacing =
  | "two-occurrences"
  | "even"
  | "near-even"
  | "varied";

export const MOTIF_SPACINGS: readonly MotifSpacing[] = [
  "two-occurrences",
  "even",
  "near-even",
  "varied",
];

export interface MotifPlacement {
  key: string;
  count: number;
  writtenIndexes: readonly number[];
  gaps: readonly number[];
  spacing: MotifSpacing;
  longestAbsenceLines: number;
  returnsAfterAbsence: number;
  /** Written indexes where a return after absence lands. */
  returnAfterAbsenceIndexes: readonly number[];
  clusteredOccurrenceCount: number;
  /** Occurrences stand in every stanza of the piece. */
  coversEveryStanza: boolean;
  stanzaCount: number;
  stanzaShare: number;
  /** In the first written line and the last, across at least 3 lines. */
  isFrameMotif: boolean;
  inFirstLine: boolean;
  inLastLine: boolean;
  thirds: readonly MotifThirdCount[];
  voices: readonly MotifLabelCount[];
  sections: readonly MotifLabelCount[];
}

export interface MotifCarrierRow {
  /** Label as written; null gathers the unlabelled lines. */
  label: string | null;
  lineCount: number;
  wordCount: number;
  /** Candidate occurrences on lines carrying this label. */
  candidateOccurrenceCount: number;
  /** Candidate keys carried, in candidate listing order. */
  candidateKeys: readonly string[];
  candidateCount: number;
}

export interface MotifStretch {
  lineCount: number;
  startWrittenIndex: number | null;
  endWrittenIndex: number | null;
}

export interface MotifPlacementResult {
  writtenLineCount: number;
  stanzaCount: number;
  /** Placement per candidate, in candidate listing order. */
  motifs: readonly MotifPlacement[];
  motifCount: number;
  omittedMotifCount: number;
  linesWithCandidate: number;
  linesWithCandidateShare: number;
  /** Occurrences by third of the written lines, all candidates. */
  thirds: readonly MotifThirdCount[];
  longestStretchWithoutCandidate: MotifStretch;
  voices: readonly MotifCarrierRow[];
  voiceRowCount: number;
  omittedVoiceRowCount: number;
  sections: readonly MotifCarrierRow[];
  sectionRowCount: number;
  omittedSectionRowCount: number;
  returnAbsenceLines: number;
  notes: readonly string[];
}

function spacingOf(gaps: readonly number[]): MotifSpacing {
  if (gaps.length <= 1) return "two-occurrences";
  const min = Math.min(...gaps);
  const max = Math.max(...gaps);
  if (min === max && min > 0) return "even";
  if (max - min <= 1) return "near-even";
  return "varied";
}

function buildPlacements(
  parsed: ParsedInput,
  candidates: readonly CandidateInternal[],
): MotifPlacement[] {
  const lastIndex = parsed.lines.length - 1;
  return candidates.map((entry) => {
    const { candidate } = entry;
    const returnAfterAbsenceIndexes = candidate.writtenIndexes.filter(
      (writtenIndex, i) =>
        i > 0 &&
        writtenIndex - candidate.writtenIndexes[i - 1] - 1 >=
          parsed.options.returnAbsenceLines,
    );
    return {
      key: candidate.key,
      count: candidate.count,
      writtenIndexes: candidate.writtenIndexes,
      gaps: candidate.gaps,
      spacing: spacingOf(candidate.gaps),
      longestAbsenceLines: candidate.longestAbsenceLines,
      returnsAfterAbsence: candidate.returnsAfterAbsence,
      returnAfterAbsenceIndexes,
      clusteredOccurrenceCount: candidate.clusteredOccurrenceCount,
      coversEveryStanza:
        parsed.stanzaCount > 0 && candidate.stanzaCount === parsed.stanzaCount,
      stanzaCount: candidate.stanzaCount,
      stanzaShare: candidate.stanzaShare,
      isFrameMotif:
        parsed.lines.length >= 3 &&
        entry.lineSet.has(0) &&
        entry.lineSet.has(lastIndex),
      inFirstLine: entry.lineSet.has(0),
      inLastLine: parsed.lines.length > 0 && entry.lineSet.has(lastIndex),
      thirds: candidate.thirds,
      voices: candidate.voices,
      sections: candidate.sections,
    };
  });
}

function carrierRows(
  parsed: ParsedInput,
  candidates: readonly CandidateInternal[],
  labelOf: (line: MotifWrittenLine) => string | null,
): MotifCarrierRow[] {
  const order: (string | null)[] = [];
  const rows = new Map<
    string | null,
    { lineCount: number; wordCount: number; occurrenceCount: number; keys: Set<string> }
  >();
  for (const line of parsed.lines) {
    const label = labelOf(line);
    let row = rows.get(label);
    if (!row) {
      row = { lineCount: 0, wordCount: 0, occurrenceCount: 0, keys: new Set() };
      rows.set(label, row);
      order.push(label);
    }
    row.lineCount++;
    row.wordCount += line.tokens.length;
  }
  for (const entry of candidates) {
    for (const token of entry.occurrences) {
      const label = labelOf(parsed.lines[token.writtenIndex]);
      const row = rows.get(label);
      if (row) {
        row.occurrenceCount++;
        row.keys.add(entry.candidate.key);
      }
    }
  }
  const candidateOrder = candidates.map((entry) => entry.candidate.key);
  return order
    .map((label) => {
      const row = rows.get(label) as {
        lineCount: number;
        wordCount: number;
        occurrenceCount: number;
        keys: Set<string>;
      };
      const candidateKeys = candidateOrder.filter((key) => row.keys.has(key));
      return {
        label,
        lineCount: row.lineCount,
        wordCount: row.wordCount,
        candidateOccurrenceCount: row.occurrenceCount,
        candidateKeys,
        candidateCount: candidateKeys.length,
      };
    })
    .sort((a, b) =>
      a.label === null ? 1 : b.label === null ? -1 : 0,
    );
}

function placementResult(
  parsed: ParsedInput,
  candidates: readonly CandidateInternal[],
  placements: readonly MotifPlacement[],
): MotifPlacementResult {
  const linesWithCandidateSet = new Set(
    candidates.flatMap((entry) => [...entry.lineSet]),
  );
  let longestStretch: MotifStretch = {
    lineCount: 0,
    startWrittenIndex: null,
    endWrittenIndex: null,
  };
  let runStart: number | null = null;
  for (let i = 0; i <= parsed.lines.length; i++) {
    const bare = i < parsed.lines.length && !linesWithCandidateSet.has(i);
    if (bare && runStart === null) runStart = i;
    if (!bare && runStart !== null) {
      const length = i - runStart;
      if (length > longestStretch.lineCount) {
        longestStretch = {
          lineCount: length,
          startWrittenIndex: runStart,
          endWrittenIndex: i - 1,
        };
      }
      runStart = null;
    }
  }
  const allOccurrenceIndexes = candidates.flatMap((entry) => [
    ...entry.candidate.writtenIndexes,
  ]);
  const voices = carrierRows(parsed, candidates, (line) => line.voice);
  const sections = carrierRows(parsed, candidates, (line) => line.section);
  const notes: string[] = [...parsed.notes];
  if (candidates.length === 0) {
    notes.push(
      "No candidate returns often enough for a placement reading; gaps, absences, and carriers are read once an element comes back.",
    );
  } else {
    notes.push(
      `Gaps and absences count written lines, so blank lines do not inflate them; a return after absence follows at least ${parsed.options.returnAbsenceLines} written ${plural(parsed.options.returnAbsenceLines, "line")} with no occurrence. Voice and section tables follow first appearance, unlabelled lines counted as unlabelled.`,
    );
  }
  return {
    writtenLineCount: parsed.lines.length,
    stanzaCount: parsed.stanzaCount,
    motifs: placements.slice(0, MAX_MOTIF_CANDIDATES_LISTED),
    motifCount: candidates.length,
    omittedMotifCount: Math.max(
      0,
      candidates.length - MAX_MOTIF_CANDIDATES_LISTED,
    ),
    linesWithCandidate: linesWithCandidateSet.size,
    linesWithCandidateShare: share(
      linesWithCandidateSet.size,
      parsed.lines.length,
    ),
    thirds: thirdCounts(allOccurrenceIndexes, parsed.lines.length),
    longestStretchWithoutCandidate: longestStretch,
    voices: voices.slice(0, MAX_MOTIF_GROUPS_LISTED),
    voiceRowCount: voices.length,
    omittedVoiceRowCount: Math.max(0, voices.length - MAX_MOTIF_GROUPS_LISTED),
    sections: sections.slice(0, MAX_MOTIF_GROUPS_LISTED),
    sectionRowCount: sections.length,
    omittedSectionRowCount: Math.max(
      0,
      sections.length - MAX_MOTIF_GROUPS_LISTED,
    ),
    returnAbsenceLines: parsed.options.returnAbsenceLines,
    notes,
  };
}

export function analyzeMotifPlacement(
  input: MotifDepthTextInput,
): MotifPlacementResult {
  const parsed = parseInput(input);
  const candidates = buildCandidates(parsed);
  return placementResult(
    parsed,
    candidates,
    buildPlacements(parsed, candidates),
  );
}

/* ------------------------------------------------------------------ */
/* 5. Motif constellation                                              */
/* ------------------------------------------------------------------ */

export interface MotifPair {
  firstKey: string;
  secondKey: string;
  /** Written lines carrying both motifs. */
  sharedLineCount: number;
  sharedWrittenIndexes: readonly number[];
  /** Stanzas carrying both motifs. */
  sharedStanzaCount: number;
  /** Shared lines over lines carrying either, 0–1. */
  lineJaccard: number;
  /** Share of the first motif's lines that also carry the second. */
  shareOfFirstLines: number;
  /** Share of the second motif's lines that also carry the first. */
  shareOfSecondLines: number;
  firstSharedWrittenIndex: number | null;
  lastSharedWrittenIndex: number | null;
  /** Both motifs stand in exactly the same written lines. */
  sameLineSet: boolean;
}

export interface MotifConstellationGroup {
  /** Candidate keys in candidate listing order. */
  keys: readonly string[];
  size: number;
  /** Same-line meetings inside the group. */
  meetingPairCount: number;
  writtenIndexes: readonly number[];
  lineCount: number;
}

export interface MotifConstellationResult {
  writtenLineCount: number;
  /** Candidates considered, in listing order. */
  consideredKeys: readonly string[];
  consideredCount: number;
  /** Candidates past the constellation cap, counted and named. */
  omittedCandidateCount: number;
  /** Meeting pairs, most shared lines then first shared line. */
  pairs: readonly MotifPair[];
  /** Pairs meeting in at least one written line. */
  meetingPairCount: number;
  omittedPairCount: number;
  /** Pairs of considered candidates that never share a line. */
  neverMeetingPairCount: number;
  /** Linked groups of two or more, largest then first appearance. */
  constellations: readonly MotifConstellationGroup[];
  constellationCount: number;
  /** Candidates meeting no other considered candidate in a line. */
  isolatedKeys: readonly string[];
  notes: readonly string[];
}

interface ConstellationInternal {
  result: MotifConstellationResult;
  pairs: readonly MotifPair[];
}

function buildConstellation(
  parsed: ParsedInput,
  candidates: readonly CandidateInternal[],
): ConstellationInternal {
  const considered = candidates.slice(0, MAX_MOTIF_NETWORK_CANDIDATES);
  const pairs: MotifPair[] = [];
  let neverMeetingPairCount = 0;

  for (let i = 0; i < considered.length; i++) {
    for (let j = i + 1; j < considered.length; j++) {
      const first = considered[i];
      const second = considered[j];
      const sharedWrittenIndexes = [...first.lineSet]
        .filter((index) => second.lineSet.has(index))
        .sort((a, b) => a - b);
      if (sharedWrittenIndexes.length === 0) {
        neverMeetingPairCount++;
        continue;
      }
      const sharedStanzaCount = [...first.stanzaSet].filter((index) =>
        second.stanzaSet.has(index),
      ).length;
      const unionSize =
        first.lineSet.size + second.lineSet.size - sharedWrittenIndexes.length;
      pairs.push({
        firstKey: first.candidate.key,
        secondKey: second.candidate.key,
        sharedLineCount: sharedWrittenIndexes.length,
        sharedWrittenIndexes,
        sharedStanzaCount,
        lineJaccard: share(sharedWrittenIndexes.length, unionSize),
        shareOfFirstLines: share(
          sharedWrittenIndexes.length,
          first.lineSet.size,
        ),
        shareOfSecondLines: share(
          sharedWrittenIndexes.length,
          second.lineSet.size,
        ),
        firstSharedWrittenIndex: sharedWrittenIndexes[0],
        lastSharedWrittenIndex:
          sharedWrittenIndexes[sharedWrittenIndexes.length - 1],
        sameLineSet:
          first.lineSet.size === second.lineSet.size &&
          sharedWrittenIndexes.length === first.lineSet.size,
      });
    }
  }
  pairs.sort(
    (a, b) =>
      b.sharedLineCount - a.sharedLineCount ||
      (a.firstSharedWrittenIndex ?? 0) - (b.firstSharedWrittenIndex ?? 0) ||
      a.firstKey.localeCompare(b.firstKey) ||
      a.secondKey.localeCompare(b.secondKey),
  );

  // Constellations: connected groups under same-line meetings.
  const indexByKey = new Map(
    considered.map((entry, index) => [entry.candidate.key, index]),
  );
  const parent = considered.map((_, i) => i);
  const find = (i: number): number => {
    let root = i;
    while (parent[root] !== root) root = parent[root];
    while (parent[i] !== root) {
      const next = parent[i];
      parent[i] = root;
      i = next;
    }
    return root;
  };
  for (const pair of pairs) {
    const a = indexByKey.get(pair.firstKey) as number;
    const b = indexByKey.get(pair.secondKey) as number;
    const rootA = find(a);
    const rootB = find(b);
    if (rootA !== rootB) parent[rootB] = rootA;
  }
  const groups = new Map<number, number[]>();
  considered.forEach((_, index) => {
    const root = find(index);
    const group = groups.get(root);
    if (group) group.push(index);
    else groups.set(root, [index]);
  });
  const constellations: MotifConstellationGroup[] = [];
  const isolatedKeys: string[] = [];
  for (const memberIndexes of groups.values()) {
    if (memberIndexes.length === 1) {
      isolatedKeys.push(considered[memberIndexes[0]].candidate.key);
      continue;
    }
    const keys = memberIndexes.map(
      (index) => considered[index].candidate.key,
    );
    const keySet = new Set(keys);
    const writtenIndexes = [
      ...new Set(
        memberIndexes.flatMap((index) => [...considered[index].lineSet]),
      ),
    ].sort((a, b) => a - b);
    constellations.push({
      keys,
      size: keys.length,
      meetingPairCount: pairs.filter(
        (pair) => keySet.has(pair.firstKey) && keySet.has(pair.secondKey),
      ).length,
      writtenIndexes,
      lineCount: writtenIndexes.length,
    });
  }
  constellations.sort(
    (a, b) =>
      b.size - a.size ||
      (a.writtenIndexes[0] ?? 0) - (b.writtenIndexes[0] ?? 0),
  );

  const omittedCandidateCount = Math.max(
    0,
    candidates.length - MAX_MOTIF_NETWORK_CANDIDATES,
  );
  const notes: string[] = [...parsed.notes];
  if (considered.length < 2) {
    notes.push(
      "Fewer than two candidates return often enough to meet or miss each other; the constellation reading opens once two elements come back.",
    );
  } else {
    notes.push(
      "Meeting in a line is co-presence, not relationship: a catalogue line can gather motifs that never touch in the story, and motifs in dialogue across lines never meet here. Long lines meet everything in them.",
    );
  }
  if (omittedCandidateCount > 0) {
    notes.push(
      `${omittedCandidateCount} ${plural(omittedCandidateCount, "candidate")} past the first ${MAX_MOTIF_NETWORK_CANDIDATES} in listing order were counted here and left out of the constellation reading, so pairs, never-meeting counts, and groups describe the candidates considered.`,
    );
  }
  return {
    pairs,
    result: {
      writtenLineCount: parsed.lines.length,
      consideredKeys: considered.map((entry) => entry.candidate.key),
      consideredCount: considered.length,
      omittedCandidateCount,
      pairs: pairs.slice(0, MAX_MOTIF_PAIRS_LISTED),
      meetingPairCount: pairs.length,
      omittedPairCount: Math.max(0, pairs.length - MAX_MOTIF_PAIRS_LISTED),
      neverMeetingPairCount,
      constellations,
      constellationCount: constellations.length,
      isolatedKeys,
      notes,
    },
  };
}

export function analyzeMotifConstellation(
  input: MotifDepthTextInput,
): MotifConstellationResult {
  const parsed = parseInput(input);
  return buildConstellation(parsed, buildCandidates(parsed)).result;
}

/* ------------------------------------------------------------------ */
/* 6. Declared motifs                                                  */
/* ------------------------------------------------------------------ */

export interface DeclaredMotifOccurrence {
  writtenIndex: number;
  lineIndex: number;
  tokenIndex: number;
  /** The declared form that matched, normalized. */
  formText: string;
  /** The match as written. */
  displayText: string;
  stanzaIndex: number;
  voice: string | null;
  section: string | null;
}

export interface DeclaredMotifReading {
  name: string;
  formTexts: readonly string[];
  omittedFormCount: number;
  /** Occurrences across every stated form, overlaps read once. */
  count: number;
  occurrences: readonly DeclaredMotifOccurrence[];
  omittedOccurrenceCount: number;
  /** Occurrences by stated form, in stated order. */
  formCounts: readonly MotifLabelCount[];
  writtenIndexes: readonly number[];
  lineCount: number;
  stanzaCount: number;
  firstWrittenIndex: number | null;
  lastWrittenIndex: number | null;
  thirds: readonly MotifThirdCount[];
  /** The declared wording never appears in the written lines. */
  absent: boolean;
  /**
   * Discovered candidates the declaration names: a candidate
   * whose forms meet a form's content words, or a returning
   * phrase stated word for word as a form.
   */
  matchedCandidateKeys: readonly string[];
  matchedPhraseTexts: readonly string[];
}

export interface DeclaredMotifsResult {
  writtenLineCount: number;
  declared: readonly DeclaredMotifReading[];
  declaredCount: number;
  omittedDeclaredCount: number;
  /** Declared names whose wording never appears. */
  absentNames: readonly string[];
  /** Discovered candidates no declaration names, listing order. */
  undeclaredCandidateKeys: readonly string[];
  undeclaredCandidateCount: number;
  notes: readonly string[];
}

function declaredResult(
  parsed: ParsedInput,
  candidates: readonly CandidateInternal[],
  phrases: readonly MotifPhrase[],
): DeclaredMotifsResult {
  const matchedCandidateKeysAll = new Set<string>();
  const readings: DeclaredMotifReading[] = parsed.declared.map((declared) => {
    interface Match {
      writtenIndex: number;
      tokenIndex: number;
      length: number;
      formText: string;
    }
    const matches: Match[] = [];
    for (const line of parsed.lines) {
      const normalized = line.tokens.map((token) => token.normalized);
      for (const form of declared.forms) {
        for (let start = 0; start + form.length <= normalized.length; start++) {
          if (form.every((word, offset) => normalized[start + offset] === word)) {
            matches.push({
              writtenIndex: line.writtenIndex,
              tokenIndex: start,
              length: form.length,
              formText: form.join(" "),
            });
          }
        }
      }
    }
    // Longest form first where forms overlap, so "the brass key"
    // is read once, not again as "the key" inside it.
    matches.sort(
      (a, b) =>
        a.writtenIndex - b.writtenIndex ||
        a.tokenIndex - b.tokenIndex ||
        b.length - a.length,
    );
    const accepted: Match[] = [];
    const occupied = new Set<string>();
    for (const match of matches) {
      const cells = Array.from(
        { length: match.length },
        (_, offset) => `${match.writtenIndex}:${match.tokenIndex + offset}`,
      );
      if (cells.some((cell) => occupied.has(cell))) continue;
      for (const cell of cells) occupied.add(cell);
      accepted.push(match);
    }
    const occurrences: DeclaredMotifOccurrence[] = accepted.map((match) => {
      const line = parsed.lines[match.writtenIndex];
      return {
        writtenIndex: match.writtenIndex,
        lineIndex: line.lineIndex,
        tokenIndex: match.tokenIndex,
        formText: match.formText,
        displayText: line.tokens
          .slice(match.tokenIndex, match.tokenIndex + match.length)
          .map((token) => token.text)
          .join(" "),
        stanzaIndex: line.stanzaIndex,
        voice: line.voice,
        section: line.section,
      };
    });
    const writtenIndexes = occurrences.map((row) => row.writtenIndex);

    const formContentWords = new Set<string>();
    for (const form of declared.forms) {
      for (const word of form) {
        const familyKey = parsed.familyKeyByWord.get(word);
        if (familyKey) formContentWords.add(familyKey);
      }
    }
    const matchedCandidateKeys = candidates
      .filter((entry) => formContentWords.has(entry.candidate.key))
      .map((entry) => entry.candidate.key);
    for (const key of matchedCandidateKeys) matchedCandidateKeysAll.add(key);
    const formTextSet = new Set(declared.formTexts);
    const matchedPhraseTexts = phrases
      .filter((phrase) => formTextSet.has(phrase.normalizedText))
      .map((phrase) => phrase.normalizedText);

    return {
      name: declared.name,
      formTexts: declared.formTexts,
      omittedFormCount: declared.omittedFormCount,
      count: occurrences.length,
      occurrences: occurrences.slice(0, MAX_MOTIF_OCCURRENCES_LISTED),
      omittedOccurrenceCount: Math.max(
        0,
        occurrences.length - MAX_MOTIF_OCCURRENCES_LISTED,
      ),
      formCounts: declared.formTexts.map((formText) => ({
        label: formText,
        count: occurrences.filter((row) => row.formText === formText).length,
      })),
      writtenIndexes,
      lineCount: new Set(writtenIndexes).size,
      stanzaCount: new Set(occurrences.map((row) => row.stanzaIndex)).size,
      firstWrittenIndex: writtenIndexes[0] ?? null,
      lastWrittenIndex: writtenIndexes[writtenIndexes.length - 1] ?? null,
      thirds: thirdCounts(writtenIndexes, parsed.lines.length),
      absent: occurrences.length === 0,
      matchedCandidateKeys,
      matchedPhraseTexts,
    };
  });

  const undeclaredCandidateKeys = candidates
    .map((entry) => entry.candidate.key)
    .filter((key) => !matchedCandidateKeysAll.has(key));
  const notes: string[] = [...parsed.notes];
  if (readings.length === 0) {
    notes.push(
      "No motifs were declared for this reading, so the candidates stand as discovered from the page alone. Declaring a motif by name and forms reads that wording against the lines and names what returns undeclared.",
    );
  } else {
    notes.push(
      "Declared forms match as normalized word sequences inside a line, longest form first where forms overlap. A declared form matches its wording, not its referent: a different key named the same way matches alike, and the declared motif returning under another name is missed until that form is declared.",
    );
  }
  return {
    writtenLineCount: parsed.lines.length,
    declared: readings,
    declaredCount: readings.length,
    omittedDeclaredCount: parsed.omittedDeclaredCount,
    absentNames: readings.filter((row) => row.absent).map((row) => row.name),
    undeclaredCandidateKeys: undeclaredCandidateKeys.slice(
      0,
      MAX_MOTIF_CANDIDATES_LISTED,
    ),
    undeclaredCandidateCount: undeclaredCandidateKeys.length,
    notes,
  };
}

export function analyzeDeclaredMotifs(
  input: MotifDepthTextInput,
): DeclaredMotifsResult {
  const parsed = parseInput(input);
  return declaredResult(
    parsed,
    buildCandidates(parsed),
    buildPhrases(parsed),
  );
}

/* ------------------------------------------------------------------ */
/* Named shapes                                                        */
/* ------------------------------------------------------------------ */

export type MotifShapeId =
  | "no-recurring-motif"
  | "single-motif"
  | "frame-motif"
  | "every-stanza-motif"
  | "late-return"
  | "clustered-return"
  | "evenly-returning-motif"
  | "paired-motifs"
  | "motif-constellation"
  | "transforming-context"
  | "steady-company"
  | "declared-motif-absent";

export interface MotifShapeDefinition {
  id: MotifShapeId;
  name: string;
  /** The practice this shape comes from. Always present. */
  tradition: string;
  /** The exact operational test, in plain language. */
  definition: string;
  /** Where that sight runs out. */
  limits: string;
  provenance: Provenance;
}

function shapeDefinition(
  partial: Omit<MotifShapeDefinition, "provenance">,
): MotifShapeDefinition {
  return { ...partial, provenance: FEATURE_PROVENANCE };
}

export const MOTIF_SHAPES: readonly MotifShapeDefinition[] = [
  shapeDefinition({
    id: "no-recurring-motif",
    name: "No recurring motif",
    tradition: "the single-appearance piece: every element named once",
    definition:
      "Written lines are present and no content word family and no phrase returns the stated number of times.",
    limits:
      "A motif carried by synonyms, pronouns, stop-listed words, or an unnamed picture is invisible to this test. The shape describes the page's returns, not the piece's coherence.",
  }),
  shapeDefinition({
    id: "single-motif",
    name: "Single motif",
    tradition: "the one-element piece: a single thing the writing keeps returning to",
    definition: "Exactly one motif candidate returns at the stated minimum.",
    limits:
      "Other elements may return just under the stated minimum, or as phrases; the test counts candidates at the minimum as stated, and the candidates reading shows the near returns beside it.",
  }),
  shapeDefinition({
    id: "frame-motif",
    name: "Frame motif",
    tradition: "frame tale and ring composition: the element that opens the piece is there to close it",
    definition:
      "Across at least three written lines, a candidate stands in both the first written line and the last.",
    limits:
      "Standing in the first and last lines is a position, not a promise that the ending answers the opening; what the return does there is the writer's and reader's reading.",
  }),
  shapeDefinition({
    id: "every-stanza-motif",
    name: "Every-stanza motif",
    tradition: "the stanza burden at word level: the element no stanza is without",
    definition:
      "Across at least two stanzas, a candidate stands in every stanza of the piece.",
    limits:
      "Stanzas read the layout as written or as supplied; a motif in every stanza can still be background vocabulary the subject requires.",
  }),
  shapeDefinition({
    id: "late-return",
    name: "Late return",
    tradition: "the long-absent element brought back near the end: recognition after forgetting",
    definition:
      "A candidate returns after an absence of at least the stated number of written lines, and that return lands in the final third of the written lines.",
    limits:
      "Absence counts written lines with no occurrence; a motif present but unnamed through the middle is absent here however present it is in the story.",
  }),
  shapeDefinition({
    id: "clustered-return",
    name: "Clustered return",
    tradition: "the concentrated motif: the element gathers in one passage and is gone",
    definition:
      "A candidate occurs at least three times with its first and last occurrences no more than two written lines apart.",
    limits:
      "A cluster can be a scene's necessary vocabulary — the harbour passage names the harbour things — as readily as a concentrated motif.",
  }),
  shapeDefinition({
    id: "evenly-returning-motif",
    name: "Evenly returning motif",
    tradition: "the measured return: the element comes back at regular intervals through the piece",
    definition:
      "A candidate occurs at least three times with every written-line gap between successive occurrences equal and above zero.",
    limits:
      "Gaps count written lines, not time, scenes, or words. Even spacing on the page can still land unevenly in reading when lines run long or short.",
  }),
  shapeDefinition({
    id: "paired-motifs",
    name: "Paired motifs",
    tradition: "the inseparable pair: two elements that only ever appear together",
    definition:
      "Two candidates stand in exactly the same written lines, at least two lines, so neither appears without the other.",
    limits:
      "Same lines is co-presence, not relationship; a fixed phrase holding both words produces this shape mechanically, and the phrases reading shows whether that is the case.",
  }),
  shapeDefinition({
    id: "motif-constellation",
    name: "Motif constellation",
    tradition: "the motif system: a web of recurring elements meeting one another through the piece",
    definition:
      "At least three candidates are linked into one group by same-line meetings.",
    limits:
      "Meetings are co-presence in lines; long lines and catalogue passages link elements that never touch in the story.",
  }),
  shapeDefinition({
    id: "transforming-context",
    name: "Transforming context",
    tradition: "the developing motif: the element returns in wholly new company",
    definition:
      "A candidate occurring at least three times whose first and last occurrences both keep company, and share no neighbouring content family between those two companies.",
    limits:
      "Company is neighbouring words inside the stated window, not meaning; a motif can transform while keeping its neighbours, and this test would not see it.",
  }),
  shapeDefinition({
    id: "steady-company",
    name: "Steady company",
    tradition: "the accompanied motif: the element never returns alone, and its companion never changes",
    definition:
      "A candidate occurring at least three times with at least one neighbouring content family present in every occurrence's company.",
    limits:
      "A steady neighbour can be a fixed phrase or a setting the subject requires; whether the companionship means anything is the writer's knowledge.",
  }),
  shapeDefinition({
    id: "declared-motif-absent",
    name: "Declared motif absent",
    tradition: "the motif on the writer's list that the draft has not yet taken up — or has let go",
    definition:
      "At least one declared motif's stated forms never appear in the written lines.",
    limits:
      "The declaration is read at its stated wording; the motif may be present under another name, which declaring that form would show.",
  }),
];

export const MOTIF_SHAPE_IDS: readonly MotifShapeId[] = MOTIF_SHAPES.map(
  (shape) => shape.id,
);

export function getMotifShape(id: string): MotifShapeDefinition | null {
  return MOTIF_SHAPES.find((shape) => shape.id === id) ?? null;
}

export interface MotifShapeMatch {
  id: MotifShapeId;
  name: string;
  /** The counts and positions that meet the stated test. */
  evidence: string;
  /** Candidate keys involved, where the shape names them. */
  motifKeys: readonly string[];
  /** Written indexes involved, where the shape names them. */
  writtenIndexes: readonly number[];
}

export interface MotifShapesResult {
  writtenLineCount: number;
  /** Every shape whose exact test is met, in catalog order. */
  matches: readonly MotifShapeMatch[];
  matchedShapeIds: readonly MotifShapeId[];
  notes: readonly string[];
}

function shapesResult(
  parsed: ParsedInput,
  candidates: readonly CandidateInternal[],
  phrases: readonly MotifPhrase[],
  placements: readonly MotifPlacement[],
  developments: readonly MotifDevelopment[],
  constellation: ConstellationInternal,
  declared: DeclaredMotifsResult,
): MotifShapesResult {
  const matches: MotifShapeMatch[] = [];
  const add = (
    id: MotifShapeId,
    evidence: string,
    motifKeys: readonly string[] = [],
    writtenIndexes: readonly number[] = [],
  ) => {
    const definition = getMotifShape(id);
    matches.push({
      id,
      name: definition?.name ?? id,
      evidence,
      motifKeys,
      writtenIndexes,
    });
  };
  const candidateKeys = candidates.map((entry) => entry.candidate.key);

  if (
    parsed.lines.length > 0 &&
    candidates.length === 0 &&
    phrases.length === 0
  ) {
    add(
      "no-recurring-motif",
      `${parsed.lines.length} written ${plural(parsed.lines.length, "line")} with no content word family or phrase returning ${parsed.options.minOccurrences} or more times.`,
    );
  }
  if (candidates.length === 1) {
    const candidate = candidates[0].candidate;
    add(
      "single-motif",
      `One candidate returns: "${candidate.key}" ${candidate.count} times at written lines ${candidate.writtenIndexes.map((i) => i + 1).join(", ")}.`,
      candidateKeys,
      candidate.writtenIndexes,
    );
  }
  const frameMotifs = placements.filter((row) => row.isFrameMotif);
  if (frameMotifs.length > 0) {
    add(
      "frame-motif",
      frameMotifs
        .map(
          (row) =>
            `"${row.key}" stands in the first and last of ${parsed.lines.length} written lines, ${row.count} occurrences in all`,
        )
        .join("; ") + ".",
      frameMotifs.map((row) => row.key),
      frameMotifs.flatMap((row) => row.writtenIndexes),
    );
  }
  const everyStanza = placements.filter(
    (row) => row.coversEveryStanza && parsed.stanzaCount >= 2,
  );
  if (everyStanza.length > 0) {
    add(
      "every-stanza-motif",
      everyStanza
        .map(
          (row) =>
            `"${row.key}" stands in every one of the ${parsed.stanzaCount} stanzas`,
        )
        .join("; ") + ".",
      everyStanza.map((row) => row.key),
      everyStanza.flatMap((row) => row.writtenIndexes),
    );
  }
  const lateReturns = placements.flatMap((row) =>
    row.returnAfterAbsenceIndexes
      .filter(
        (index) => thirdOf(index, parsed.lines.length) === "end",
      )
      .map((index) => ({ key: row.key, index })),
  );
  if (lateReturns.length > 0) {
    add(
      "late-return",
      lateReturns
        .map(
          (row) =>
            `"${row.key}" returns at written line ${row.index + 1}, in the final third, after an absence of at least ${parsed.options.returnAbsenceLines} written lines`,
        )
        .join("; ") + ".",
      [...new Set(lateReturns.map((row) => row.key))],
      lateReturns.map((row) => row.index),
    );
  }
  const clustered = candidates.filter(
    (entry) =>
      entry.candidate.count >= 3 && entry.candidate.spanLines <= 3,
  );
  if (clustered.length > 0) {
    add(
      "clustered-return",
      clustered
        .map(
          (entry) =>
            `"${entry.candidate.key}" occurs ${entry.candidate.count} times within written lines ${entry.candidate.firstWrittenIndex + 1} to ${entry.candidate.lastWrittenIndex + 1}`,
        )
        .join("; ") + ".",
      clustered.map((entry) => entry.candidate.key),
      clustered.flatMap((entry) => entry.candidate.writtenIndexes),
    );
  }
  const even = placements.filter((row) => row.spacing === "even");
  if (even.length > 0) {
    add(
      "evenly-returning-motif",
      even
        .map(
          (row) =>
            `"${row.key}" returns ${row.count} times with every gap ${row.gaps[0]} written lines`,
        )
        .join("; ") + ".",
      even.map((row) => row.key),
      even.flatMap((row) => row.writtenIndexes),
    );
  }
  const paired = constellation.pairs.filter(
    (pair) => pair.sameLineSet && pair.sharedLineCount >= 2,
  );
  if (paired.length > 0) {
    add(
      "paired-motifs",
      paired
        .map(
          (pair) =>
            `"${pair.firstKey}" and "${pair.secondKey}" stand in exactly the same ${pair.sharedLineCount} written lines`,
        )
        .join("; ") + ".",
      [...new Set(paired.flatMap((pair) => [pair.firstKey, pair.secondKey]))],
      paired.flatMap((pair) => pair.sharedWrittenIndexes),
    );
  }
  const bigConstellations = constellation.result.constellations.filter(
    (group) => group.size >= 3,
  );
  if (bigConstellations.length > 0) {
    const largest = bigConstellations[0];
    add(
      "motif-constellation",
      `${bigConstellations.length} ${plural(bigConstellations.length, "constellation")} of three or more candidates linked by same-line meetings; the largest holds ${largest.size}: ${largest.keys.map((key) => `"${key}"`).join(", ")}.`,
      largest.keys,
      largest.writtenIndexes,
    );
  }
  const transforming = developments.filter(
    (row) =>
      row.count >= 3 &&
      row.firstToLast.firstContextKeys.length > 0 &&
      row.firstToLast.secondContextKeys.length > 0 &&
      row.firstToLast.sharedContextKeys.length === 0,
  );
  if (transforming.length > 0) {
    add(
      "transforming-context",
      transforming
        .map(
          (row) =>
            `"${row.key}" first keeps company with ${row.firstToLast.firstContextKeys.join(", ")} and last with ${row.firstToLast.secondContextKeys.join(", ")}, no neighbour shared`,
        )
        .join("; ") + ".",
      transforming.map((row) => row.key),
    );
  }
  const steady = developments.filter(
    (row) => row.count >= 3 && row.steadyContextKeys.length > 0,
  );
  if (steady.length > 0) {
    add(
      "steady-company",
      steady
        .map(
          (row) =>
            `"${row.key}" keeps ${row.steadyContextKeys.map((key) => `"${key}"`).join(", ")} in its company at every one of its ${row.count} occurrences`,
        )
        .join("; ") + ".",
      steady.map((row) => row.key),
    );
  }
  if (declared.absentNames.length > 0) {
    add(
      "declared-motif-absent",
      `Declared and absent from the written lines: ${declared.absentNames.map((name) => `"${name}"`).join(", ")}. The declaration is read at its stated wording.`,
    );
  }

  const ordered = MOTIF_SHAPES.flatMap((shape) =>
    matches.filter((match) => match.id === shape.id),
  );
  const notes: string[] = [...parsed.notes];
  notes.push(
    "Shapes are exact operational matches over the written lines, every match listed in catalog order. A match describes return architecture, not meaning, genre, or quality, and matching no shape is an ordinary outcome.",
  );
  return {
    writtenLineCount: parsed.lines.length,
    matches: ordered,
    matchedShapeIds: ordered.map((match) => match.id),
    notes,
  };
}

export function analyzeMotifShapes(
  input: MotifDepthTextInput,
): MotifShapesResult {
  const parsed = parseInput(input);
  const candidates = buildCandidates(parsed);
  const phrases = buildPhrases(parsed);
  return shapesResult(
    parsed,
    candidates,
    phrases,
    buildPlacements(parsed, candidates),
    candidates.map((entry) => buildDevelopment(parsed, entry)),
    buildConstellation(parsed, candidates),
    declaredResult(parsed, candidates, phrases),
  );
}

/* ------------------------------------------------------------------ */
/* Aggregate                                                           */
/* ------------------------------------------------------------------ */

export interface MotifDepthAnalysis {
  version: string;
  candidates: MotifCandidatesResult;
  phrases: MotifPhrasesResult;
  development: MotifDevelopmentResult;
  placement: MotifPlacementResult;
  constellation: MotifConstellationResult;
  declared: DeclaredMotifsResult;
  shapes: MotifShapesResult;
  /** Descriptive summary lines; contains no grade language. */
  summary: readonly string[];
  assumptions: readonly string[];
  notes: readonly string[];
}

const ASSUMPTIONS: readonly string[] = [
  "A motif candidate is a textual return — a content word family coming back the stated number of times — not proof of motif intent. A subject's necessary vocabulary returns the same way on the page, and a motif carried by synonyms, pronouns, or an unnamed picture returns invisibly here.",
  "Form families gather inflections chained by shared candidate bases, with exact forms and shared bases kept beside each family; where chaining gathered forms with no base in common, that stands visible. Function words on the authored stop list, words under three letters, and pure numbers are set aside as candidates unless the writer restores them, and every word still counts in the word total.",
  "Phrases read exact normalized wording inside lines and never cross a line break; maximal phrases only, overlapping occurrences counted as written. Company in the development reading is neighbouring content words inside the stated window in the occurrence's own line — the observable company, not the meaning.",
  "Gaps, absences, thirds, and meetings count written lines and stanzas as laid out or as supplied. None of these figures measures time, scenes, importance, or what an element means.",
  "Declared motifs match at their stated wording, longest form first where forms overlap; a declaration never promotes a word into a candidate, and a discovered candidate needs no declaration to be read. Tables follow return count then first appearance, or first appearance alone, and listing order is an ordering for reading, not a ranking of worth.",
];

/** All seven readings over one shared parse of the input. */
export function analyzeMotifDepth(
  input: MotifDepthTextInput,
): MotifDepthAnalysis {
  const parsed = parseInput(input);
  const candidateInternals = buildCandidates(parsed);
  const phraseList = buildPhrases(parsed);
  const developments = candidateInternals.map((entry) =>
    buildDevelopment(parsed, entry),
  );
  const placements = buildPlacements(parsed, candidateInternals);
  const constellation = buildConstellation(parsed, candidateInternals);
  const declared = declaredResult(parsed, candidateInternals, phraseList);

  const candidates = candidatesResult(parsed, candidateInternals);
  const phrases = phrasesResult(parsed, phraseList);
  const development = developmentResult(parsed, candidateInternals, developments);
  const placement = placementResult(parsed, candidateInternals, placements);
  const shapes = shapesResult(
    parsed,
    candidateInternals,
    phraseList,
    placements,
    developments,
    constellation,
    declared,
  );

  const summary: string[] = [];
  if (parsed.lines.length === 0) {
    summary.push(
      "No written lines yet. Motif candidates, phrases, development, placement, constellation, declared motifs, and named shapes will appear as lines arrive.",
    );
  } else {
    summary.push(
      `${parsed.lines.length} written ${plural(parsed.lines.length, "line")} in ${parsed.stanzaCount} ${plural(parsed.stanzaCount, "stanza")}, ${parsed.wordCount} ${plural(parsed.wordCount, "word")}; ${candidates.candidateCount} motif ${plural(candidates.candidateCount, "candidate")} returning ${candidates.minOccurrences} or more times across ${candidates.candidateOccurrenceCount} occurrences, standing in ${candidates.linesWithCandidate} of ${parsed.lines.length} written lines.`,
    );
    if (candidates.candidates.length > 0) {
      const first = candidates.candidates[0];
      summary.push(
        `The most-returned element, "${first.key}", is written ${first.count} times at written lines ${first.writtenIndexes.map((i) => i + 1).join(", ")}${first.formCount > 1 ? `, in ${first.formCount} forms (${first.forms.map((form) => form.form).join(", ")})` : ""}.`,
      );
    }
    if (phraseList.length > 0) {
      const first = phraseList[0];
      summary.push(
        `${phraseList.length} maximal returning ${plural(phraseList.length, "phrase")}; the longest, "${first.displayText}", returns ${first.count} times.`,
      );
    }
    const transforming = developments.find(
      (row) =>
        row.count >= 3 &&
        row.firstToLast.firstContextKeys.length > 0 &&
        row.firstToLast.secondContextKeys.length > 0 &&
        row.firstToLast.sharedContextKeys.length === 0,
    );
    if (transforming) {
      summary.push(
        `"${transforming.key}" returns in wholly new company: first with ${transforming.firstToLast.firstContextKeys.join(", ")}, last with ${transforming.firstToLast.secondContextKeys.join(", ")}.`,
      );
    }
    if (constellation.result.constellations.length > 0) {
      const largest = constellation.result.constellations[0];
      summary.push(
        `The largest constellation links ${largest.size} candidates (${largest.keys.join(", ")}) across ${largest.lineCount} written lines.`,
      );
    }
    if (declared.declaredCount > 0) {
      summary.push(
        `${declared.declaredCount} declared ${plural(declared.declaredCount, "motif")} read against the page${declared.absentNames.length > 0 ? `; absent at their stated wording: ${declared.absentNames.join(", ")}` : ""}; ${declared.undeclaredCandidateCount} discovered ${plural(declared.undeclaredCandidateCount, "candidate")} ${declared.undeclaredCandidateCount === 1 ? "is" : "are"} named by no declaration.`,
      );
    }
    if (shapes.matches.length > 0) {
      summary.push(
        `Named motif shapes matched: ${shapes.matches.map((match) => match.name.toLowerCase()).join(", ")}. Each match describes architecture, not meaning.`,
      );
    }
    summary.push(
      "Return counts say how often an element comes back; what it means is the writer's and the reader's work, and is not measured here.",
    );
  }

  const notes = [
    ...new Set([
      ...candidates.notes,
      ...phrases.notes,
      ...development.notes,
      ...placement.notes,
      ...constellation.result.notes,
      ...declared.notes,
      ...shapes.notes,
    ]),
  ];

  return {
    version: MOTIF_DEPTH_VERSION,
    candidates,
    phrases,
    development,
    placement,
    constellation: constellation.result,
    declared,
    shapes,
    summary,
    assumptions: ASSUMPTIONS,
    notes,
  };
}
