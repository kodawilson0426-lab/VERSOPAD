/*
 * VersoPad poem depth (wave 7, lane 5) — pure functions, no I/O.
 *
 * Three descriptive lenses over a poem draft, in the same spirit as
 * poemForms.ts: describe, never grade. Nothing here scores a poem,
 * auto-corrects it, or calls a choice a fault.
 *
 * 1. Meter scansion. Each line's syllables get an estimated stress
 *    pattern, the pattern is compared with the classic foot shapes,
 *    and the closest shape is named with its fit ("iambic
 *    pentameter, pattern matches 9 of 10 syllables") — or honestly
 *    reported as a mixed/accentual pattern when no shape fits well.
 *    Stress is injectable: a coordinator with a pronunciation
 *    dictionary can pass a lookup returning one digit per syllable
 *    ("0" unstressed, "1" primary, "2" secondary, the ARPABET
 *    convention used in src/wordlab/phonetics.ts). The built-in
 *    estimate combines a function-word list, monosyllable stress,
 *    a small table of common polysyllables, and suffix heuristics;
 *    every result says how much of it is estimated, because English
 *    stress also shifts with performance and dialect.
 *
 * 2. Enjambment and caesura markers. Line endings are classified by
 *    punctuation and by whether the syntax visibly runs on (ending
 *    on "the"/"of"/"and", a hyphenated split, a lowercase
 *    continuation). Internal pauses (comma, semicolon, colon, dash,
 *    ellipsis, parentheses) are marked with their position in the
 *    line. These are observations about where breath and syntax
 *    meet, not rules about where they should.
 *
 * 3. Imagery senses tagging. A small, original, hand-written
 *    lexicon tags words that appeal to sight, sound, smell, taste,
 *    touch, or movement. The lexicon is deliberately small and the
 *    summary says so: a sense with no tagged words means "none of
 *    this lexicon's words appear", never "the poem has no imagery
 *    of that kind". Callers may extend the lexicon.
 *
 * Line splitting reuses parsePoem from poemForms.ts, so stanza and
 * line numbering match the form guides. Offsets are within the
 * trimmed line text parsePoem returns.
 */

import {
  estimateWordSyllables,
  parsePoem,
  poemWords,
  type PoemLine,
} from "./poemForms";

// ---------------------------------------------------------------------------
// stress estimation (injectable)
// ---------------------------------------------------------------------------

/**
 * Caller-supplied stress lookup: return one digit per syllable
 * ("0" unstressed, "1" primary, "2" secondary) or null when the
 * word is unknown, in which case the built-in estimate is used.
 */
export type StressLookup = (word: string) => string | null;

export type StressSource =
  | "lookup"
  | "function-word"
  | "monosyllable"
  | "common-word"
  | "heuristic";

export interface WordStress {
  word: string;
  syllables: number;
  /** One digit per syllable: 0 unstressed, 1 primary, 2 secondary. */
  pattern: string;
  source: StressSource;
}

/**
 * Grammatical words that usually sit unstressed in a line. A poet
 * can lean on any of them ("AND if…"); this is the default reading,
 * labeled estimated, not a claim about a performance.
 */
const FUNCTION_WORDS: ReadonlySet<string> = new Set([
  "a", "an", "the", "and", "or", "but", "nor", "so", "yet", "for",
  "of", "to", "in", "on", "at", "by", "with", "from", "as", "if",
  "than", "that", "this", "these", "those", "it", "its", "is", "are",
  "was", "were", "be", "been", "am", "do", "does", "did", "have",
  "has", "had", "will", "would", "shall", "should", "can", "could",
  "may", "might", "must", "i", "you", "he", "she", "we", "they",
  "me", "him", "her", "us", "them", "my", "your", "his", "our",
  "their", "not", "no", "there", "here",
]);

/**
 * Common polysyllables whose stress a first-syllable default would
 * get wrong, written out by hand. Facts of ordinary English
 * pronunciation, kept small on purpose; a dictionary lookup passed
 * by the caller replaces all of this.
 */
const COMMON_STRESS: Readonly<Record<string, string>> = {
  about: "01", above: "01", across: "01", again: "01", against: "01",
  alone: "01", along: "01", among: "01", around: "01", away: "01",
  because: "01", become: "01", before: "01", begin: "01", behind: "01",
  below: "01", beside: "01", between: "01", beyond: "01", forget: "01",
  forgive: "01", into: "10", onto: "10", over: "10", today: "01",
  tonight: "01", toward: "01", towards: "01", under: "10",
  until: "01", upon: "01", within: "01", without: "01",
  forever: "010", remember: "010", surrender: "010", together: "010",
  tomorrow: "010", whatever: "010", whenever: "010", wherever: "010",
  yesterday: "100", beautiful: "100", silence: "10", quiet: "10",
  rhythm: "10", poem: "10", poet: "10", poetry: "100",
};

function normalizeWord(word: string): string {
  return word.toLowerCase().replace(/['’]/g, "");
}

/**
 * Suffix heuristics for polysyllables outside the tables. Returns
 * the index of the primary-stressed syllable. English noun stress
 * most often lands early, so the default is the first syllable;
 * the suffix rules below cover the common late-stress families.
 */
function heuristicStressIndex(letters: string, syllables: number): number {
  const last = syllables - 1;
  if (/(tion|sion|cian)$/.test(letters)) return Math.max(0, syllables - 2);
  if (/ic(al)?$/.test(letters)) return Math.max(0, syllables - 2);
  if (/(ity|ety|ify)$/.test(letters)) return Math.max(0, syllables - 3);
  if (/(ee|eer|ette|oon|ade|ese)$/.test(letters)) return last;
  if (/(graphy|logy|nomy)$/.test(letters)) return Math.max(0, syllables - 3);
  return 0;
}

/**
 * Estimated stress pattern for one word. A caller lookup wins when
 * it returns a well-formed digit string; its syllable count then
 * defines the word's syllables. Otherwise the built-in estimate
 * uses estimateWordSyllables from poemForms.ts so counts agree
 * with the form guides.
 */
export function estimateWordStress(
  word: string,
  lookup?: StressLookup,
): WordStress {
  const normalized = normalizeWord(word);
  if (lookup) {
    const fromLookup = lookup(normalized);
    if (fromLookup !== null && /^[012]+$/.test(fromLookup)) {
      return {
        word: normalized,
        syllables: fromLookup.length,
        pattern: fromLookup,
        source: "lookup",
      };
    }
  }
  const syllables = estimateWordSyllables(normalized);
  if (syllables === 0) {
    return { word: normalized, syllables: 0, pattern: "", source: "heuristic" };
  }
  if (FUNCTION_WORDS.has(normalized)) {
    return {
      word: normalized,
      syllables,
      pattern: "0".repeat(syllables),
      source: "function-word",
    };
  }
  if (syllables === 1) {
    return { word: normalized, syllables, pattern: "1", source: "monosyllable" };
  }
  const common = COMMON_STRESS[normalized];
  if (common && common.length === syllables) {
    return { word: normalized, syllables, pattern: common, source: "common-word" };
  }
  const letters = normalized.replace(/[^a-z]/g, "");
  const stressed = heuristicStressIndex(letters, syllables);
  const pattern = Array.from({ length: syllables }, (_, i) =>
    i === stressed ? "1" : "0",
  ).join("");
  return { word: normalized, syllables, pattern, source: "heuristic" };
}

// ---------------------------------------------------------------------------
// scansion: feet, meter naming, fit
// ---------------------------------------------------------------------------

export type FootKind = "iamb" | "trochee" | "anapest" | "dactyl" | "amphibrach";

export interface FootShape {
  kind: FootKind;
  /** Stress template, 1 = stressed syllable. */
  template: string;
  /** Adjective used in meter names ("iambic pentameter"). */
  adjective: string;
  /** Plain-language shape, original wording. */
  description: string;
}

export const FOOT_SHAPES: readonly FootShape[] = [
  { kind: "iamb", template: "01", adjective: "iambic", description: "unstressed–stressed, a rising pair" },
  { kind: "trochee", template: "10", adjective: "trochaic", description: "stressed–unstressed, a falling pair" },
  { kind: "anapest", template: "001", adjective: "anapestic", description: "two unstressed syllables rising to a stress" },
  { kind: "dactyl", template: "100", adjective: "dactylic", description: "a stress falling away over two unstressed syllables" },
  { kind: "amphibrach", template: "010", adjective: "amphibrachic", description: "a stress held between two unstressed syllables" },
];

const FEET_NAMES: readonly string[] = [
  "monometer", "dimeter", "trimeter", "tetrameter",
  "pentameter", "hexameter", "heptameter", "octameter",
];

export interface MeterReading {
  /** Closest foot shape, or null when the line is too short to read. */
  foot: FootKind | null;
  /** e.g. "iambic pentameter", "loosely trochaic tetrameter", "mixed stress pattern". */
  name: string;
  /** Syllables matching the closest template / total syllables (0–1). */
  fit: number;
  matchedSyllables: number;
  /** Whole feet the line spans under the closest shape (rounded). */
  feet: number;
  /** Primary stresses in the line — the beats a reader feels. */
  beats: number;
  syllables: number;
  /** Descriptive notes (feminine ending, opening inversion, …). */
  notes: string[];
}

function templateFit(pattern: string, template: string): number {
  let matched = 0;
  for (let i = 0; i < pattern.length; i++) {
    const stressed = pattern[i] === "1" || pattern[i] === "2";
    const wantsStress = template[i % template.length] === "1";
    if (stressed === wantsStress) matched++;
  }
  return matched;
}

/**
 * Name the meter a stress pattern most resembles. Fit thresholds
 * are descriptive, not pass/fail: at 80% or better the shape is
 * named plainly, 65–80% it is "loosely" that shape, below that the
 * line is described by its beats instead of forced into a name.
 */
export function readMeter(pattern: string): MeterReading {
  const syllables = pattern.length;
  const beats = [...pattern].filter((d) => d === "1").length;
  if (syllables < 2) {
    return {
      foot: null,
      name: syllables === 0 ? "no syllables to scan" : "single syllable",
      fit: 0,
      matchedSyllables: 0,
      feet: 0,
      beats,
      syllables,
      notes: [],
    };
  }
  let best: FootShape = FOOT_SHAPES[0];
  let bestMatched = -1;
  for (const shape of FOOT_SHAPES) {
    const matched = templateFit(pattern, shape.template);
    if (matched > bestMatched) {
      best = shape;
      bestMatched = matched;
    }
  }
  const fit = bestMatched / syllables;
  // A trailing extra unstressed syllable (feminine ending) does not
  // add a foot: 11 syllables of iambs is pentameter, not hexameter.
  const feminineExtra =
    syllables % best.template.length === 1 &&
    pattern.endsWith("0") &&
    best.template.endsWith("1");
  const feet = Math.max(
    1,
    feminineExtra
      ? Math.floor(syllables / best.template.length)
      : Math.round(syllables / best.template.length),
  );
  const feetName = feet <= FEET_NAMES.length ? FEET_NAMES[feet - 1] : `${feet}-foot line`;

  const notes: string[] = [];
  const remainder = syllables % best.template.length;
  if (fit >= 0.65 && remainder === 1 && pattern.endsWith("0") && best.template.endsWith("1")) {
    notes.push("ends on an extra unstressed syllable (a feminine ending)");
  }
  if (fit >= 0.65 && best.kind === "iamb" && pattern.startsWith("10")) {
    notes.push("opens stressed–unstressed against the rising pattern (an opening inversion)");
  }
  if (fit >= 0.65 && best.kind === "trochee" && pattern.startsWith("01")) {
    notes.push("opens unstressed–stressed against the falling pattern (an opening inversion)");
  }
  if (beats === 0) {
    notes.push("no primary stress estimated; the line reads as all lift, no landing");
  }

  const name =
    fit >= 0.8
      ? `${best.adjective} ${feetName}`
      : fit >= 0.65
        ? `loosely ${best.adjective} ${feetName}`
        : `mixed stress pattern, ${beats} beat${beats === 1 ? "" : "s"} across ${syllables} syllables`;

  return {
    foot: fit >= 0.65 ? best.kind : null,
    name,
    fit,
    matchedSyllables: bestMatched,
    feet,
    beats,
    syllables,
    notes,
  };
}

/** Scansion marks for a pattern: ˘ unstressed, ´ stressed, ` secondary. */
export function scansionMarks(pattern: string): string {
  return [...pattern]
    .map((d) => (d === "1" ? "´" : d === "2" ? "`" : "˘"))
    .join(" ");
}

export interface LineScansion {
  words: WordStress[];
  /** Concatenated stress digits for the whole line. */
  pattern: string;
  marks: string;
  meter: MeterReading;
  /**
   * Share of syllables whose stress came from a lookup, the
   * function-word list, monosyllable stress, or the common-word
   * table — as opposed to the suffix heuristic (0–1).
   */
  groundedShare: number;
  /** True when any syllable's stress is a built-in estimate. */
  estimated: boolean;
}

export function scanLine(text: string, lookup?: StressLookup): LineScansion {
  const words = poemWords(text).map((w) => estimateWordStress(w, lookup));
  const pattern = words.map((w) => w.pattern).join("");
  const grounded = words
    .filter((w) => w.source !== "heuristic")
    .reduce((sum, w) => sum + w.syllables, 0);
  return {
    words,
    pattern,
    marks: scansionMarks(pattern),
    meter: readMeter(pattern),
    groundedShare: pattern.length === 0 ? 1 : grounded / pattern.length,
    estimated: words.some((w) => w.source !== "lookup"),
  };
}

// ---------------------------------------------------------------------------
// enjambment + caesura
// ---------------------------------------------------------------------------

export type LineEndingKind =
  | "end-stopped"
  | "paused"
  | "enjambed"
  | "strongly-enjambed"
  | "stanza-break"
  | "poem-close";

export interface LineEnding {
  kind: LineEndingKind;
  /** Trailing punctuation found, after closing quotes/brackets. */
  punctuation: string;
  /** Why it was classified this way, in plain language. */
  reasons: string[];
}

/** Words a line rarely rests on; ending here pulls the eye onward. */
const RUN_ON_ENDINGS: ReadonlySet<string> = new Set([
  "a", "an", "the", "of", "to", "in", "on", "at", "by", "with",
  "from", "and", "or", "but", "nor", "as", "if", "than", "that",
  "is", "are", "was", "were", "be", "been", "my", "your", "his",
  "her", "our", "their", "its", "into", "onto", "over", "under",
]);

function trailingPunctuation(text: string): string {
  const stripped = text.replace(/["'’”)\]]+$/u, "");
  const match = /(\.\.\.|…|[.!?;:,\-—–])$/u.exec(stripped);
  return match ? match[1] : "";
}

/**
 * Classify how a line ends relative to what follows. `next` is the
 * following line, or null at the poem's end; `sameStanza` says
 * whether it continues the same stanza.
 */
export function classifyLineEnding(
  line: string,
  next: string | null,
  sameStanza: boolean,
): LineEnding {
  const punctuation = trailingPunctuation(line.trim());
  const reasons: string[] = [];
  if (next === null) {
    reasons.push("last line of the draft");
    return { kind: "poem-close", punctuation, reasons };
  }
  if (/^[.!?…]$/.test(punctuation) || punctuation === "...") {
    reasons.push(`closes with “${punctuation}”`);
    return { kind: "end-stopped", punctuation, reasons };
  }
  if (!sameStanza) {
    reasons.push(
      punctuation
        ? `stanza ends on “${punctuation}” without closing the sentence`
        : "stanza ends with no closing punctuation",
    );
    return { kind: "stanza-break", punctuation, reasons };
  }
  if (punctuation === ";" || punctuation === ":") {
    reasons.push(`“${punctuation}” pauses the line while the sentence continues`);
    return { kind: "paused", punctuation, reasons };
  }
  if (punctuation === "," || punctuation === "—" || punctuation === "–") {
    reasons.push(`“${punctuation}” marks a pause, and the sentence runs on`);
    return { kind: "paused", punctuation, reasons };
  }
  // No pause punctuation: the syntax itself decides how hard the
  // line pulls into the next one.
  const words = poemWords(line);
  const endWord = words.length > 0 ? normalizeWord(words[words.length - 1]) : "";
  const nextWords = poemWords(next);
  const nextStartsLower =
    nextWords.length > 0 && /^[\p{Ll}]/u.test(nextWords[0]);
  let strong = false;
  if (punctuation === "-") {
    strong = true;
    reasons.push("a word is split by a hyphen across the break");
  }
  if (RUN_ON_ENDINGS.has(endWord)) {
    strong = true;
    reasons.push(`ends on “${endWord}”, a word the sentence cannot rest on`);
  }
  if (nextStartsLower) {
    reasons.push("the next line continues in lowercase");
  }
  if (reasons.length === 0) {
    reasons.push("no closing punctuation; the sentence carries over the break");
  }
  return {
    kind: strong ? "strongly-enjambed" : "enjambed",
    punctuation,
    reasons,
  };
}

export type CaesuraStrength = "light" | "strong";

export interface Caesura {
  /** Character offset of the punctuation within the trimmed line. */
  offset: number;
  punctuation: string;
  strength: CaesuraStrength;
  /** Estimated syllables before the pause. */
  syllablesBefore: number;
  /** Estimated syllables after the pause. */
  syllablesAfter: number;
  /** Position through the line by syllables, 0–1 (0 when unknown). */
  fraction: number;
}

const CAESURA_STRENGTH: Readonly<Record<string, CaesuraStrength>> = {
  ",": "light",
  "–": "light",
  "(": "light",
  ")": "light",
  ";": "strong",
  ":": "strong",
  "—": "strong",
  "…": "strong",
  "...": "strong",
};

/**
 * Internal pauses in a line. Punctuation at the very end of the
 * line belongs to the line ending, not a caesura, and is skipped;
 * commas inside numbers ("1,000") are not pauses either.
 */
export function findCaesurae(line: string, lookup?: StressLookup): Caesura[] {
  const text = line.trim();
  const found: Caesura[] = [];
  const totalSyllables = scanLine(text, lookup).pattern.length;
  const pattern = /\.\.\.|…|[,;:—–()]/gu;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    const punctuation = match[0];
    const offset = match.index;
    const after = text.slice(offset + punctuation.length);
    if (after.replace(/["'’”)\]]/gu, "").trim() === "") continue; // line-final
    if (punctuation === ",") {
      const before = text[offset - 1] ?? "";
      const next = text[offset + 1] ?? "";
      if (/\d/.test(before) && /\d/.test(next)) continue;
    }
    const syllablesBefore = scanLine(text.slice(0, offset), lookup).pattern.length;
    found.push({
      offset,
      punctuation,
      strength: CAESURA_STRENGTH[punctuation] ?? "light",
      syllablesBefore,
      syllablesAfter: Math.max(0, totalSyllables - syllablesBefore),
      fraction: totalSyllables === 0 ? 0 : syllablesBefore / totalSyllables,
    });
  }
  return found;
}

// ---------------------------------------------------------------------------
// imagery senses (small original lexicon)
// ---------------------------------------------------------------------------

export type Sense = "sight" | "sound" | "smell" | "taste" | "touch" | "movement";

export const SENSES: readonly Sense[] = [
  "sight", "sound", "smell", "taste", "touch", "movement",
];

export const SENSE_DESCRIPTIONS: Readonly<Record<Sense, string>> = {
  sight: "what the eye takes in — light, color, shape",
  sound: "what the ear takes in — voice, noise, quiet",
  smell: "scent, fragrance, and reek",
  taste: "flavor on the tongue",
  touch: "texture, temperature, and pressure on skin",
  movement: "motion, gesture, and the body's travel through space",
};

/**
 * Hand-written starter lexicon, original to VersoPad and kept
 * small. Base forms only; simple inflections (glows, glowing,
 * glowed) are matched back to the base. A word may sit under more
 * than one sense when it genuinely works both ways ("sharp").
 */
export const IMAGERY_LEXICON: Readonly<Record<Sense, readonly string[]>> = {
  sight: [
    "bright", "dark", "glow", "shadow", "light", "color", "red",
    "blue", "green", "gold", "silver", "white", "black", "pale",
    "shine", "glitter", "sparkle", "dim", "vivid", "blur", "mirror",
    "window", "moon", "star", "sun", "flame", "smoke", "mist",
    "glance", "stare", "watch", "see", "look",
  ],
  sound: [
    "whisper", "shout", "scream", "sing", "song", "music", "bell",
    "echo", "silence", "quiet", "loud", "hum", "buzz", "roar",
    "thunder", "rain", "wind", "voice", "laugh", "cry", "sigh",
    "drum", "string", "chime", "hiss", "murmur", "rattle", "sharp",
  ],
  smell: [
    "scent", "smell", "fragrance", "perfume", "smoke", "ash",
    "coffee", "bread", "rain", "earth", "pine", "rose", "salt",
    "sweet", "sour", "stink", "odor", "aroma", "musk", "incense",
  ],
  taste: [
    "sweet", "sour", "bitter", "salt", "honey", "sugar", "lemon",
    "wine", "coffee", "bread", "apple", "sharp", "spice", "pepper",
    "taste", "tongue", "mouth", "thirst", "hunger", "feast",
  ],
  touch: [
    "soft", "rough", "smooth", "sharp", "cold", "warm", "hot",
    "freeze", "burn", "skin", "hand", "finger", "stone", "silk",
    "velvet", "sand", "water", "ice", "feather", "thorn", "ache",
    "tremble", "shiver", "grip", "press",
  ],
  movement: [
    "run", "walk", "dance", "fall", "rise", "climb", "fly",
    "swim", "drift", "spin", "leap", "crawl", "wander", "chase",
    "flee", "turn", "reach", "bend", "sway", "rush", "slow",
    "still", "journey", "road", "river", "wave",
  ],
};

export interface ImageryTag {
  /** The word as it appears in the line. */
  word: string;
  /** Lexicon base form it matched. */
  base: string;
  sense: Sense;
  /** Character offset within the trimmed line. */
  offset: number;
}

/** Candidate base forms for a word under simple English inflection. */
function baseCandidates(word: string): string[] {
  const w = normalizeWord(word);
  const candidates = [w];
  const push = (c: string) => {
    if (c.length >= 2 && !candidates.includes(c)) candidates.push(c);
  };
  if (w.endsWith("ies")) push(`${w.slice(0, -3)}y`);
  if (w.endsWith("es")) push(w.slice(0, -2));
  if (w.endsWith("s")) push(w.slice(0, -1));
  if (w.endsWith("ing")) {
    const stem = w.slice(0, -3);
    push(stem);
    push(`${stem}e`);
    if (stem.length >= 2 && stem[stem.length - 1] === stem[stem.length - 2]) {
      push(stem.slice(0, -1));
    }
  }
  if (w.endsWith("ed")) {
    const stem = w.slice(0, -2);
    push(stem);
    push(`${stem}e`);
    push(w.slice(0, -1));
    if (stem.length >= 2 && stem[stem.length - 1] === stem[stem.length - 2]) {
      push(stem.slice(0, -1));
    }
  }
  if (w.endsWith("ly")) push(w.slice(0, -2));
  if (w.endsWith("er")) push(w.slice(0, -2));
  if (w.endsWith("est")) push(w.slice(0, -3));
  return candidates;
}

export type ImageryLexicon = Partial<Record<Sense, readonly string[]>>;

function mergedLexicon(extra?: ImageryLexicon): Record<Sense, Set<string>> {
  const merged = {} as Record<Sense, Set<string>>;
  for (const sense of SENSES) {
    merged[sense] = new Set([
      ...IMAGERY_LEXICON[sense],
      ...(extra?.[sense] ?? []).map((w) => normalizeWord(w)),
    ]);
  }
  return merged;
}

/** Tag imagery words in one line. A word can earn several senses. */
export function tagImagery(line: string, extraLexicon?: ImageryLexicon): ImageryTag[] {
  const lexicon = mergedLexicon(extraLexicon);
  const tags: ImageryTag[] = [];
  const wordPattern = /[\p{L}][\p{L}'’-]*/gu;
  let match: RegExpExecArray | null;
  const text = line.trim();
  while ((match = wordPattern.exec(text)) !== null) {
    const word = match[0];
    const candidates = baseCandidates(word);
    for (const sense of SENSES) {
      const base = candidates.find((c) => lexicon[sense].has(c));
      if (base) tags.push({ word, base, sense, offset: match.index });
    }
  }
  return tags;
}

// ---------------------------------------------------------------------------
// whole-poem depth analysis
// ---------------------------------------------------------------------------

export interface DepthLine extends PoemLine {
  scansion: LineScansion;
  ending: LineEnding;
  caesurae: Caesura[];
  imagery: ImageryTag[];
}

export interface PoemDepthSummary {
  lineCount: number;
  stanzaCount: number;
  /** Meter name shared by the most lines, when a majority agrees. */
  dominantMeter: string | null;
  /** Lines whose reading matches the dominant meter name. */
  dominantMeterLines: number;
  averageSyllables: number;
  averageBeats: number;
  endingCounts: Record<LineEndingKind, number>;
  /** Enjambed + strongly enjambed lines / lines that have a next line. */
  enjambmentShare: number;
  caesuraCount: number;
  linesWithCaesura: number;
  senseCounts: Record<Sense, number>;
  /** Senses with at least one tagged word, most frequent first. */
  sensesPresent: Sense[];
  /** Senses with no lexicon words found — a lexicon limit, stated as such. */
  sensesAbsent: Sense[];
  /** True when any stress figure rests on the built-in estimate. */
  estimated: boolean;
  /** One honest paragraph for the UI. Contains no grade language. */
  description: string;
}

export interface PoemDepthAnalysis {
  lines: DepthLine[];
  stanzaSizes: number[];
  summary: PoemDepthSummary;
}

export interface PoemDepthOptions {
  stressLookup?: StressLookup;
  extraLexicon?: ImageryLexicon;
}

const ENDING_KINDS: readonly LineEndingKind[] = [
  "end-stopped", "paused", "enjambed", "strongly-enjambed",
  "stanza-break", "poem-close",
];

export function analyzePoemDepth(
  text: string,
  options: PoemDepthOptions = {},
): PoemDepthAnalysis {
  const parsed = parsePoem(text);
  const lines: DepthLine[] = parsed.lines.map((line, i) => {
    const next = parsed.lines[i + 1] ?? null;
    return {
      ...line,
      scansion: scanLine(line.text, options.stressLookup),
      ending: classifyLineEnding(
        line.text,
        next ? next.text : null,
        next !== null && next.stanzaIndex === line.stanzaIndex,
      ),
      caesurae: findCaesurae(line.text, options.stressLookup),
      imagery: tagImagery(line.text, options.extraLexicon),
    };
  });

  const endingCounts = Object.fromEntries(
    ENDING_KINDS.map((k) => [k, 0]),
  ) as Record<LineEndingKind, number>;
  const senseCounts = Object.fromEntries(
    SENSES.map((s) => [s, 0]),
  ) as Record<Sense, number>;
  const meterCounts = new Map<string, number>();
  let syllableTotal = 0;
  let beatTotal = 0;
  let caesuraCount = 0;
  let linesWithCaesura = 0;
  for (const line of lines) {
    endingCounts[line.ending.kind]++;
    for (const tag of line.imagery) senseCounts[tag.sense]++;
    if (line.scansion.meter.foot !== null) {
      meterCounts.set(
        line.scansion.meter.name,
        (meterCounts.get(line.scansion.meter.name) ?? 0) + 1,
      );
    }
    syllableTotal += line.scansion.meter.syllables;
    beatTotal += line.scansion.meter.beats;
    caesuraCount += line.caesurae.length;
    if (line.caesurae.length > 0) linesWithCaesura++;
  }

  const n = lines.length;
  let dominantMeter: string | null = null;
  let dominantMeterLines = 0;
  for (const [name, count] of meterCounts) {
    if (count > dominantMeterLines) {
      dominantMeter = name;
      dominantMeterLines = count;
    }
  }
  if (n === 0 || dominantMeterLines * 2 <= n) {
    // No majority: naming one meter would misdescribe the draft.
    dominantMeter = null;
    dominantMeterLines = 0;
  }

  const linesWithNext = Math.max(0, n - 1);
  const enjambed = endingCounts.enjambed + endingCounts["strongly-enjambed"];
  const sensesPresent = SENSES.filter((s) => senseCounts[s] > 0).sort(
    (a, b) => senseCounts[b] - senseCounts[a],
  );
  const sensesAbsent = SENSES.filter((s) => senseCounts[s] === 0);
  const estimated = lines.some((l) => l.scansion.estimated);

  const description =
    n === 0
      ? "Empty draft. Scansion, line endings, and imagery tags will appear as lines arrive."
      : [
          `${n} line${n === 1 ? "" : "s"} in ${parsed.stanzaSizes.length} stanza${parsed.stanzaSizes.length === 1 ? "" : "s"}.`,
          dominantMeter
            ? `Most lines read as ${dominantMeter} (${dominantMeterLines} of ${n}), by estimated stress.`
            : "No single meter carries most lines; the stress pattern varies line to line, which is itself a shape.",
          linesWithNext > 0
            ? `${enjambed} of ${linesWithNext} line endings run on into the next line; ${endingCounts["end-stopped"]} come to a full stop.`
            : "",
          caesuraCount > 0
            ? `${caesuraCount} internal pause${caesuraCount === 1 ? "" : "s"} (caesurae) across ${linesWithCaesura} line${linesWithCaesura === 1 ? "" : "s"}.`
            : "No internal punctuation pauses found.",
          sensesPresent.length > 0
            ? `Imagery words from the starter lexicon lean toward ${sensesPresent.slice(0, 2).join(" and ")}${sensesAbsent.length > 0 ? `; none of its ${sensesAbsent.join(", ")} words appear, which says more about the small lexicon than the poem` : ""}.`
            : "None of the starter lexicon's imagery words appear; the lexicon is small, so that is a limit of the lens, not of the poem.",
        ]
          .filter(Boolean)
          .join(" ");

  return {
    lines,
    stanzaSizes: parsed.stanzaSizes,
    summary: {
      lineCount: n,
      stanzaCount: parsed.stanzaSizes.length,
      dominantMeter,
      dominantMeterLines,
      averageSyllables: n === 0 ? 0 : syllableTotal / n,
      averageBeats: n === 0 ? 0 : beatTotal / n,
      endingCounts,
      enjambmentShare: linesWithNext === 0 ? 0 : enjambed / linesWithNext,
      caesuraCount,
      linesWithCaesura,
      senseCounts,
      sensesPresent,
      sensesAbsent,
      estimated,
      description,
    },
  };
}
