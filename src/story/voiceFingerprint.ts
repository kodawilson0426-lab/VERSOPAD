// VersoPad wave 9, lane 6 — character voice fingerprints.
//
// Pure model only: no storage, no DOM, no clock, no randomness. The
// coordinator supplies dialogue lines already attributed to a
// character (e.g. from sceneVoice blocks via dialogueLinesFromBlocks)
// and views render these derivations.
//
// Two descriptive tools, in the same spirit as sceneVoice.ts and
// tensionMotif.ts: the writer's own numbers are reported back, never
// graded.
//
// 1. Per-character dialogue stats ("fingerprint"): how long this
//    character's lines and sentences run, how often they ask
//    questions or trail off, contraction / pronoun / punctuation
//    rates, the words and phrases they repeat, how they open lines.
//    Characters are never ranked against each other and no stat is
//    presented as better than another — a terse character and a
//    rambling one are both legitimate voices.
//
// 2. Consistency vs the character's OWN baseline: later lines (or a
//    new scene) are compared with that same character's earlier
//    lines, metric by metric, as "higher / lower / similar to their
//    baseline". There is deliberately no overall consistency score:
//    a shift may be drift, or it may be the character breaking down,
//    performing, or growing — the numbers describe, the writer
//    decides. Small samples are labelled as such instead of being
//    dressed up as findings.
//
// Heuristics, stated plainly: words are Unicode letter/number runs
// (contractions count as one word); sentences split on terminal
// punctuation clusters with common titles/initials protected, so
// abbreviations beyond that list can still split a sentence.
// Contraction rate excludes possessive "'s" (ambiguous with "is").
//
// PRIVACY: same limit as codex.ts — callers must not compute or store
// fingerprints for locked private documents.

/* ------------------------------------------------------------------ */
/* Vocabulary / thresholds                                             */
/* ------------------------------------------------------------------ */

/** Sentence-length buckets: short <= 5 words, long >= 16 words. */
export const SHORT_SENTENCE_MAX_WORDS = 5;
export const LONG_SENTENCE_MIN_WORDS = 16;

/** Below this many lines a fingerprint is labelled a small sample. */
export const DEFAULT_SMALL_SAMPLE_LINES = 4;
/** Default minimum lines on each side of a baseline comparison. */
export const DEFAULT_MIN_BASELINE_LINES = 3;
export const DEFAULT_MIN_SAMPLE_LINES = 3;
/** A metric within this relative distance of baseline is "similar"
 *  (per-metric absolute floors also apply; see compareToBaseline). */
export const DEFAULT_RELATIVE_TOLERANCE = 0.25;

/** Surface discourse markers, counted descriptively. Presence is a
 *  voice trait, not a flaw; the list is closed and documented so the
 *  rate is reproducible. */
export const DISCOURSE_MARKERS: readonly string[] = [
  "well", "look", "listen", "actually", "basically", "literally",
  "honestly", "right", "okay", "ok", "hmm", "uh", "um", "er",
];

/** Informal spoken forms, counted descriptively like contractions. */
export const INFORMAL_FORMS: readonly string[] = [
  "gonna", "wanna", "gotta", "kinda", "sorta", "dunno", "yeah",
  "yep", "nope", "ain't",
];

const FIRST_PERSON = new Set([
  "i", "me", "my", "mine", "myself", "we", "us", "our", "ours",
  "ourselves",
]);
const SECOND_PERSON = new Set([
  "you", "your", "yours", "yourself", "yourselves",
]);
const THIRD_PERSON = new Set([
  "he", "she", "they", "him", "her", "them", "his", "hers", "their",
  "theirs", "himself", "herself", "themselves",
]);

/** Function words excluded from signature words (never from counts). */
export const SIGNATURE_STOPWORDS: readonly string[] = [
  "the", "a", "an", "and", "or", "but", "if", "then", "than", "so",
  "as", "at", "by", "for", "from", "in", "into", "of", "off", "on",
  "onto", "out", "over", "to", "up", "with", "without", "is", "am",
  "are", "was", "were", "be", "been", "being", "do", "does", "did",
  "done", "have", "has", "had", "having", "will", "would", "can",
  "could", "shall", "should", "may", "might", "must", "not", "no",
  "yes", "it", "its", "this", "that", "these", "those", "there",
  "here", "what", "when", "where", "which", "who", "whom", "why",
  "how", "all", "any", "some", "none", "one", "two", "just", "very",
  "too", "also", "only", "even", "still", "now", "i", "me", "my",
  "we", "us", "our", "you", "your", "he", "she", "they", "him",
  "her", "them", "his", "their",
];
const STOPWORD_SET = new Set(SIGNATURE_STOPWORDS);
const MARKER_SET = new Set(DISCOURSE_MARKERS);
const INFORMAL_SET = new Set(INFORMAL_FORMS);

/* ------------------------------------------------------------------ */
/* Input records                                                       */
/* ------------------------------------------------------------------ */

/** One attributed line of dialogue, in document order. `id` and
 *  `sectionId` are carried through for evidence links; ordering is
 *  the order lines are passed in (baseline = earlier in the list). */
export interface DialogueLine {
  id: string | null;
  characterId: string;
  characterName: string;
  text: string;
  sectionId: string | null;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

const cleanId = (v: unknown): string =>
  typeof v === "string" ? v.trim().slice(0, 200) : "";

const cleanName = (v: unknown): string =>
  typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, 120) : "";

/** Sanitize untrusted data. Null = unusable (no character, blank
 *  text). A punctuation-only line ("...") is kept: it is dialogue. */
export function sanitizeDialogueLine(raw: unknown): DialogueLine | null {
  if (!isRecord(raw)) return null;
  const characterId = cleanId(raw.characterId);
  const text = typeof raw.text === "string" ? raw.text.trim().slice(0, 20000) : "";
  if (!characterId || !text) return null;
  return {
    id: cleanId(raw.id) || null,
    characterId,
    characterName: cleanName(raw.characterName),
    text,
    sectionId: cleanId(raw.sectionId) || null,
  };
}

export function sanitizeDialogueLines(raw: unknown): DialogueLine[] {
  if (!Array.isArray(raw)) return [];
  const out: DialogueLine[] = [];
  for (const item of raw) {
    const line = sanitizeDialogueLine(item);
    if (line) out.push(line);
  }
  return out;
}

/** Group lines by character, first-appearance order, each group in
 *  document order. */
export function groupDialogueByCharacter(
  lines: readonly DialogueLine[],
): Array<{ characterId: string; characterName: string; lines: DialogueLine[] }> {
  const groups = new Map<string, { characterId: string; characterName: string; lines: DialogueLine[] }>();
  for (const line of lines) {
    let group = groups.get(line.characterId);
    if (!group) {
      group = { characterId: line.characterId, characterName: line.characterName, lines: [] };
      groups.set(line.characterId, group);
    }
    if (!group.characterName && line.characterName) {
      group.characterName = line.characterName;
    }
    group.lines.push(line);
  }
  return [...groups.values()];
}

/** Structural view of a sceneVoice block, so this module stays
 *  standalone (no import) while the coordinator can pass blocks
 *  straight in. */
export interface VoicedBlockRef {
  id: string;
  voiceId: string | null;
  kind?: string;
  rank?: number;
}

/** Block kinds treated as spoken dialogue by default. Narration and
 *  stage directions are a voice, but not dialogue; a kind-less voiced
 *  block is included. Override with options.kinds. */
export const DEFAULT_DIALOGUE_BLOCK_KINDS: readonly string[] = [
  "dialogue", "monologue", "aside", "chorus", "letter",
];

/** Build attributed dialogue lines from voiced blocks + body text.
 *  Blocks sort by (rank, id); unattributed blocks, non-dialogue
 *  kinds, and blocks with no supplied text are skipped, never
 *  guessed at. */
export function dialogueLinesFromBlocks(
  blocks: readonly VoicedBlockRef[],
  textByBlockId: Readonly<Record<string, string>>,
  options: {
    kinds?: readonly string[];
    voiceNames?: Readonly<Record<string, string>>;
  } = {},
): DialogueLine[] {
  const kinds = options.kinds
    ? new Set(options.kinds.map((k) => k.toLowerCase()))
    : new Set(DEFAULT_DIALOGUE_BLOCK_KINDS);
  const sorted = [...blocks].sort(
    (a, b) => (a.rank ?? 0) - (b.rank ?? 0) ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
  const lines: DialogueLine[] = [];
  for (const block of sorted) {
    if (!block.voiceId) continue;
    if (block.kind !== undefined && !kinds.has(block.kind.toLowerCase())) {
      continue;
    }
    const text = (textByBlockId[block.id] ?? "").trim();
    if (!text) continue;
    lines.push({
      id: block.id,
      characterId: block.voiceId,
      characterName: cleanName(options.voiceNames?.[block.voiceId]),
      text: text.slice(0, 20000),
      sectionId: null,
    });
  }
  return lines;
}

/* ------------------------------------------------------------------ */
/* Tokenizing / sentence splitting                                     */
/* ------------------------------------------------------------------ */

const WORD_RE = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;

/** Lowercased word tokens; contractions stay one token, curly
 *  apostrophes normalize to straight ones. */
export function tokenizeDialogue(text: string): string[] {
  return (text.match(WORD_RE) ?? []).map((w) =>
    w.toLowerCase().replace(/’/g, "'"));
}

const TITLE_RE = /\b(mr|mrs|ms|dr|prof|st|sr|jr|sgt|capt|lt|gen|rev|hon)\./gi;
const INITIAL_RE = /\b(\p{Lu})\.(?=\s+\p{Lu})/gu;

/** Sentences with their terminal punctuation cluster ("" when the
 *  segment has none — a fragment or trailing-off line). Segments
 *  with no words are dropped. */
export function splitDialogueSentences(
  text: string,
): Array<{ text: string; words: string[]; terminal: string }> {
  const protectedText = text
    .replace(TITLE_RE, "$1")
    .replace(INITIAL_RE, "$1");
  const segments = protectedText.match(
    /[^.!?…]+(?:[.!?…]+["'”’)\]]*)?/g,
  ) ?? [];
  const out: Array<{ text: string; words: string[]; terminal: string }> = [];
  for (const segment of segments) {
    const words = tokenizeDialogue(segment);
    if (words.length === 0) continue;
    const terminal = segment.match(/[.!?…]+(?=["'”’)\]]*\s*$)/)?.[0] ?? "";
    out.push({ text: segment.trim(), words, terminal });
  }
  return out;
}

const CONTRACTION_SUFFIXES = new Set([
  "n't", "'re", "'ve", "'ll", "'d", "'m",
]);

const isContraction = (token: string): boolean => {
  const at = token.indexOf("'");
  if (at === -1) return false;
  return CONTRACTION_SUFFIXES.has(token.slice(at)) ||
    token.endsWith("n't");
};

const baseWord = (token: string): string => {
  const at = token.indexOf("'");
  return at === -1 ? token : token.slice(0, at);
};

/* ------------------------------------------------------------------ */
/* Raw stats (unrounded; rounding happens at the public surface)       */
/* ------------------------------------------------------------------ */

interface RawStats {
  lineCount: number;
  wordCount: number;
  sentenceCount: number;
  vocabulary: Map<string, number>;
  lineWordCounts: number[];
  sentenceWordCounts: number[];
  questionSentences: number;
  exclamationSentences: number;
  fragmentLines: number;
  totalWordLetters: number;
  longWords: number;
  contractions: number;
  informalForms: number;
  discourseMarkers: number;
  firstPerson: number;
  secondPerson: number;
  thirdPerson: number;
  commas: number;
  semicolons: number;
  colons: number;
  dashes: number;
  ellipses: number;
  capsWords: number;
  openingWords: Map<string, number>;
  phrases: Map<string, number>;
}

function computeStats(lines: readonly DialogueLine[]): RawStats {
  const stats: RawStats = {
    lineCount: lines.length,
    wordCount: 0,
    sentenceCount: 0,
    vocabulary: new Map(),
    lineWordCounts: [],
    sentenceWordCounts: [],
    questionSentences: 0,
    exclamationSentences: 0,
    fragmentLines: 0,
    totalWordLetters: 0,
    longWords: 0,
    contractions: 0,
    informalForms: 0,
    discourseMarkers: 0,
    firstPerson: 0,
    secondPerson: 0,
    thirdPerson: 0,
    commas: 0,
    semicolons: 0,
    colons: 0,
    dashes: 0,
    ellipses: 0,
    capsWords: 0,
    openingWords: new Map(),
    phrases: new Map(),
  };
  const bump = (map: Map<string, number>, key: string): void => {
    map.set(key, (map.get(key) ?? 0) + 1);
  };

  for (const line of lines) {
    const tokens = tokenizeDialogue(line.text);
    stats.lineWordCounts.push(tokens.length);
    stats.wordCount += tokens.length;
    if (tokens.length > 0) bump(stats.openingWords, tokens[0]);

    const sentences = splitDialogueSentences(line.text);
    stats.sentenceCount += sentences.length;
    for (const sentence of sentences) {
      stats.sentenceWordCounts.push(sentence.words.length);
      if (sentence.terminal.includes("?")) stats.questionSentences += 1;
      if (sentence.terminal.includes("!")) stats.exclamationSentences += 1;
    }
    const trimmed = line.text.replace(/["'”’)\]]+\s*$/, "");
    if (tokens.length > 0 && !/[.!?…]$/.test(trimmed)) {
      stats.fragmentLines += 1;
    }

    for (const token of tokens) {
      bump(stats.vocabulary, token);
      const letters = [...token].filter((c) => /\p{L}/u.test(c)).length;
      stats.totalWordLetters += letters;
      if (letters >= 7) stats.longWords += 1;
      if (isContraction(token)) stats.contractions += 1;
      if (INFORMAL_SET.has(token)) stats.informalForms += 1;
      if (MARKER_SET.has(token)) stats.discourseMarkers += 1;
      const base = baseWord(token);
      if (FIRST_PERSON.has(base)) stats.firstPerson += 1;
      else if (SECOND_PERSON.has(base)) stats.secondPerson += 1;
      else if (THIRD_PERSON.has(base)) stats.thirdPerson += 1;
    }

    // Repeated 2- and 3-word phrases within the line.
    for (const size of [2, 3]) {
      for (let i = 0; i + size <= tokens.length; i += 1) {
        const phrase = tokens.slice(i, i + size);
        if (phrase.every((w) => STOPWORD_SET.has(baseWord(w)))) continue;
        bump(stats.phrases, phrase.join(" "));
      }
    }

    stats.commas += (line.text.match(/,/g) ?? []).length;
    stats.semicolons += (line.text.match(/;/g) ?? []).length;
    stats.colons += (line.text.match(/:/g) ?? []).length;
    stats.dashes += (line.text.match(/—|–|--/g) ?? []).length;
    stats.ellipses += (line.text.match(/\.\.\.|…/g) ?? []).length;
    for (const raw of line.text.match(WORD_RE) ?? []) {
      const lettersOnly = raw.replace(/[^\p{L}]/gu, "");
      if (lettersOnly.length >= 2 &&
          lettersOnly === lettersOnly.toUpperCase() &&
          lettersOnly !== lettersOnly.toLowerCase()) {
        stats.capsWords += 1;
      }
    }
  }
  return stats;
}

const round2 = (n: number): number => Math.round(n * 100) / 100;
const round3 = (n: number): number => Math.round(n * 1000) / 1000;

const mean = (xs: readonly number[]): number | null =>
  xs.length === 0 ? null : xs.reduce((a, b) => a + b, 0) / xs.length;

const median = (xs: readonly number[]): number | null => {
  if (xs.length === 0) return null;
  const sorted = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
};

export interface DistributionStats {
  mean: number;
  median: number;
  min: number;
  max: number;
  /** Population standard deviation: spread of this sample itself. */
  stdDev: number;
}

const distribution = (xs: readonly number[]): DistributionStats | null => {
  const m = mean(xs);
  const med = median(xs);
  if (m === null || med === null) return null;
  const variance = xs.reduce((acc, x) => acc + (x - m) ** 2, 0) / xs.length;
  return {
    mean: round2(m),
    median: round2(med),
    min: Math.min(...xs),
    max: Math.max(...xs),
    stdDev: round2(Math.sqrt(variance)),
  };
};

const share = (part: number, whole: number): number | null =>
  whole > 0 ? round3(part / whole) : null;

const per100 = (count: number, words: number): number | null =>
  words > 0 ? round2((count / words) * 100) : null;

/* ------------------------------------------------------------------ */
/* Fingerprint                                                         */
/* ------------------------------------------------------------------ */

export interface VoiceFingerprintOptions {
  /** Identity to stamp on the fingerprint; defaults to the first
   *  line's character. Lines are assumed to be one character's —
   *  use fingerprintsByCharacter to group mixed input. */
  characterId?: string;
  characterName?: string;
  smallSampleLines?: number;
  maxSignatureWords?: number;
  minSignatureCount?: number;
  maxRepeatedPhrases?: number;
  minPhraseCount?: number;
  maxOpeningWords?: number;
}

export interface VoiceFingerprint {
  characterId: string | null;
  characterName: string;
  lineCount: number;
  wordCount: number;
  sentenceCount: number;
  vocabularySize: number;
  /** "empty" = no lines; "small-sample" = rates swing per line. */
  sampleStatus: "empty" | "small-sample" | "sample";
  caveats: string[];
  /** Words per line / per sentence. Null with no lines/sentences. */
  lineLengthWords: DistributionStats | null;
  sentenceLengthWords: DistributionStats | null;
  /** Shares of sentences in the short/medium/long buckets. */
  sentenceLengthShares: { short: number; medium: number; long: number } | null;
  questionSentenceShare: number | null;
  exclamationSentenceShare: number | null;
  /** Lines with no terminal punctuation (fragments, trailing off). */
  fragmentLineShare: number | null;
  averageWordLength: number | null;
  /** Share of words with 7+ letters. */
  longWordShare: number | null;
  /** Distinct words / total words. Falls as sample grows; compare
   *  only like-sized samples (see caveats). */
  typeTokenRatio: number | null;
  /** Share of the vocabulary used exactly once. */
  hapaxShare: number | null;
  contractionRatePer100Words: number | null;
  informalFormRatePer100Words: number | null;
  discourseMarkerRatePer100Words: number | null;
  pronounRatesPer100Words: {
    first: number | null;
    second: number | null;
    third: number | null;
  };
  punctuationPer100Words: {
    comma: number | null;
    semicolon: number | null;
    colon: number | null;
    dash: number | null;
    ellipsis: number | null;
  };
  /** Share of words written in all caps (2+ letters). */
  capsWordShare: number | null;
  /** How this character most often opens a line. */
  openingWords: Array<{ word: string; count: number; share: number }>;
  /** Content words this character repeats (own frequency only —
   *  never a claim about other characters). */
  signatureWords: Array<{ word: string; count: number; per100Words: number }>;
  /** 2–3 word phrases this character repeats, catchphrases included. */
  repeatedPhrases: Array<{ phrase: string; wordCount: number; count: number }>;
}

const clampCount = (v: number | undefined, fallback: number, max: number): number =>
  typeof v === "number" && Number.isFinite(v)
    ? Math.min(max, Math.max(0, Math.trunc(v)))
    : fallback;

function fingerprintFromStats(
  stats: RawStats,
  characterId: string | null,
  characterName: string,
  options: VoiceFingerprintOptions,
): VoiceFingerprint {
  const smallSampleLines = clampCount(
    options.smallSampleLines, DEFAULT_SMALL_SAMPLE_LINES, 1000);
  const sampleStatus = stats.lineCount === 0
    ? "empty"
    : stats.lineCount < smallSampleLines ? "small-sample" : "sample";
  const caveats: string[] = [];
  if (sampleStatus === "empty") {
    caveats.push("No dialogue lines for this character yet.");
  } else if (sampleStatus === "small-sample") {
    caveats.push(
      `Only ${stats.lineCount} line${stats.lineCount === 1 ? "" : "s"}: ` +
      "rates swing with each new line, so read them as a sketch, not a profile.");
  }
  if (stats.wordCount > 0 && stats.wordCount < 100) {
    caveats.push(
      "Under 100 words: vocabulary ratios (type-token, hapax) are not " +
      "comparable with larger samples.");
  }

  const buckets = { short: 0, medium: 0, long: 0 };
  for (const n of stats.sentenceWordCounts) {
    if (n <= SHORT_SENTENCE_MAX_WORDS) buckets.short += 1;
    else if (n >= LONG_SENTENCE_MIN_WORDS) buckets.long += 1;
    else buckets.medium += 1;
  }
  const hapax = [...stats.vocabulary.values()].filter((c) => c === 1).length;

  const byCountThenWord = (
    a: [string, number], b: [string, number],
  ): number => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);

  const minSignature = Math.max(1, clampCount(options.minSignatureCount, 2, 1000));
  const signatureWords = [...stats.vocabulary.entries()]
    .filter(([word, count]) =>
      count >= minSignature && word.length >= 3 &&
      !STOPWORD_SET.has(baseWord(word)))
    .sort(byCountThenWord)
    .slice(0, clampCount(options.maxSignatureWords, 12, 100))
    .map(([word, count]) => ({
      word,
      count,
      per100Words: per100(count, stats.wordCount) ?? 0,
    }));

  const minPhrase = Math.max(1, clampCount(options.minPhraseCount, 2, 1000));
  const repeatedPhrases = [...stats.phrases.entries()]
    .filter(([, count]) => count >= minPhrase)
    .sort((a, b) =>
      b[1] - a[1] ||
      b[0].split(" ").length - a[0].split(" ").length ||
      (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .slice(0, clampCount(options.maxRepeatedPhrases, 12, 100))
    .map(([phrase, count]) => ({
      phrase,
      wordCount: phrase.split(" ").length,
      count,
    }));

  const openingWords = [...stats.openingWords.entries()]
    .sort(byCountThenWord)
    .slice(0, clampCount(options.maxOpeningWords, 5, 50))
    .map(([word, count]) => ({
      word,
      count,
      share: share(count, stats.lineCount) ?? 0,
    }));

  return {
    characterId,
    characterName,
    lineCount: stats.lineCount,
    wordCount: stats.wordCount,
    sentenceCount: stats.sentenceCount,
    vocabularySize: stats.vocabulary.size,
    sampleStatus,
    caveats,
    lineLengthWords: distribution(stats.lineWordCounts),
    sentenceLengthWords: distribution(stats.sentenceWordCounts),
    sentenceLengthShares: stats.sentenceCount > 0
      ? {
          short: share(buckets.short, stats.sentenceCount) ?? 0,
          medium: share(buckets.medium, stats.sentenceCount) ?? 0,
          long: share(buckets.long, stats.sentenceCount) ?? 0,
        }
      : null,
    questionSentenceShare: share(stats.questionSentences, stats.sentenceCount),
    exclamationSentenceShare: share(
      stats.exclamationSentences, stats.sentenceCount),
    fragmentLineShare: share(stats.fragmentLines, stats.lineCount),
    averageWordLength: stats.wordCount > 0
      ? round2(stats.totalWordLetters / stats.wordCount) : null,
    longWordShare: share(stats.longWords, stats.wordCount),
    typeTokenRatio: share(stats.vocabulary.size, stats.wordCount),
    hapaxShare: share(hapax, stats.vocabulary.size),
    contractionRatePer100Words: per100(stats.contractions, stats.wordCount),
    informalFormRatePer100Words: per100(stats.informalForms, stats.wordCount),
    discourseMarkerRatePer100Words: per100(
      stats.discourseMarkers, stats.wordCount),
    pronounRatesPer100Words: {
      first: per100(stats.firstPerson, stats.wordCount),
      second: per100(stats.secondPerson, stats.wordCount),
      third: per100(stats.thirdPerson, stats.wordCount),
    },
    punctuationPer100Words: {
      comma: per100(stats.commas, stats.wordCount),
      semicolon: per100(stats.semicolons, stats.wordCount),
      colon: per100(stats.colons, stats.wordCount),
      dash: per100(stats.dashes, stats.wordCount),
      ellipsis: per100(stats.ellipses, stats.wordCount),
    },
    capsWordShare: share(stats.capsWords, stats.wordCount),
    openingWords,
    signatureWords,
    repeatedPhrases,
  };
}

/** Fingerprint one character's lines (assumed already theirs). */
export function voiceFingerprint(
  lines: readonly DialogueLine[],
  options: VoiceFingerprintOptions = {},
): VoiceFingerprint {
  const characterId = options.characterId ?? lines[0]?.characterId ?? null;
  const characterName = cleanName(options.characterName) ||
    lines.find((l) => l.characterName)?.characterName || "";
  return fingerprintFromStats(computeStats(lines), characterId, characterName, options);
}

/** Fingerprint only the given character's lines from mixed input. */
export function fingerprintForCharacter(
  lines: readonly DialogueLine[],
  characterId: string,
  options: VoiceFingerprintOptions = {},
): VoiceFingerprint {
  return voiceFingerprint(
    lines.filter((l) => l.characterId === characterId),
    { ...options, characterId },
  );
}

/** One fingerprint per character, first-appearance order. Presented
 *  side by side for description; order is appearance, never rank. */
export function fingerprintsByCharacter(
  lines: readonly DialogueLine[],
  options: VoiceFingerprintOptions = {},
): VoiceFingerprint[] {
  return groupDialogueByCharacter(lines).map((group) =>
    voiceFingerprint(group.lines, {
      ...options,
      characterId: group.characterId,
      characterName: group.characterName,
    }));
}

/** Fingerprints over consecutive windows of lines (one character),
 *  for seeing how the voice moves across a long work. The last
 *  window may be short; its caveats say so. */
export function fingerprintWindows(
  lines: readonly DialogueLine[],
  windowLines: number,
  options: VoiceFingerprintOptions = {},
): Array<{
  startIndex: number;
  endIndex: number;
  fingerprint: VoiceFingerprint;
}> {
  const size = clampCount(windowLines, 10, 100000);
  if (size === 0 || lines.length === 0) return [];
  const windows: Array<{
    startIndex: number;
    endIndex: number;
    fingerprint: VoiceFingerprint;
  }> = [];
  for (let start = 0; start < lines.length; start += size) {
    const slice = lines.slice(start, start + size);
    windows.push({
      startIndex: start,
      endIndex: start + slice.length,
      fingerprint: voiceFingerprint(slice, options),
    });
  }
  return windows;
}

/* ------------------------------------------------------------------ */
/* Consistency vs the character's own baseline                         */
/* ------------------------------------------------------------------ */

export type BaselineMetricKey =
  | "meanWordsPerLine" | "meanWordsPerSentence" | "questionSentenceShare"
  | "exclamationSentenceShare" | "fragmentLineShare" | "averageWordLength"
  | "contractionRatePer100Words" | "firstPersonRatePer100Words"
  | "discourseMarkerRatePer100Words" | "longWordShare";

interface MetricDef {
  key: BaselineMetricKey;
  label: string;
  unit: "words" | "share" | "letters" | "per-100-words";
  /** Absolute wobble that still counts as "similar" for this metric. */
  absoluteFloor: number;
  value: (stats: RawStats) => number | null;
}

const rate = (count: number, words: number): number | null =>
  words > 0 ? (count / words) * 100 : null;
const rawShare = (part: number, whole: number): number | null =>
  whole > 0 ? part / whole : null;

const BASELINE_METRICS: readonly MetricDef[] = [
  { key: "meanWordsPerLine", label: "Words per line", unit: "words",
    absoluteFloor: 1, value: (s) => mean(s.lineWordCounts) },
  { key: "meanWordsPerSentence", label: "Words per sentence", unit: "words",
    absoluteFloor: 1, value: (s) => mean(s.sentenceWordCounts) },
  { key: "questionSentenceShare", label: "Question sentences", unit: "share",
    absoluteFloor: 0.1,
    value: (s) => rawShare(s.questionSentences, s.sentenceCount) },
  { key: "exclamationSentenceShare", label: "Exclaimed sentences", unit: "share",
    absoluteFloor: 0.1,
    value: (s) => rawShare(s.exclamationSentences, s.sentenceCount) },
  { key: "fragmentLineShare", label: "Lines without terminal punctuation",
    unit: "share", absoluteFloor: 0.1,
    value: (s) => rawShare(s.fragmentLines, s.lineCount) },
  { key: "averageWordLength", label: "Average word length", unit: "letters",
    absoluteFloor: 0.3,
    value: (s) => (s.wordCount > 0 ? s.totalWordLetters / s.wordCount : null) },
  { key: "contractionRatePer100Words", label: "Contractions", unit: "per-100-words",
    absoluteFloor: 1, value: (s) => rate(s.contractions, s.wordCount) },
  { key: "firstPersonRatePer100Words", label: "First-person pronouns",
    unit: "per-100-words", absoluteFloor: 1,
    value: (s) => rate(s.firstPerson, s.wordCount) },
  { key: "discourseMarkerRatePer100Words", label: "Discourse markers",
    unit: "per-100-words", absoluteFloor: 1,
    value: (s) => rate(s.discourseMarkers, s.wordCount) },
  { key: "longWordShare", label: "Long words (7+ letters)", unit: "share",
    absoluteFloor: 0.05, value: (s) => rawShare(s.longWords, s.wordCount) },
];

export interface MetricComparison {
  metric: BaselineMetricKey;
  label: string;
  unit: MetricDef["unit"];
  baseline: number | null;
  sample: number | null;
  /** sample - baseline, in the metric's unit. */
  delta: number | null;
  /** delta / |baseline|; null when baseline is 0 or unavailable. */
  relativeDelta: number | null;
  /** Descriptive only: higher/lower than this character's own
   *  baseline, similar to it, or not comparable (missing data or
   *  too few lines on a side). Never a verdict on the writing. */
  direction: "higher" | "lower" | "similar" | "not-comparable";
}

export interface BaselineComparison {
  characterId: string | null;
  baselineLineCount: number;
  sampleLineCount: number;
  status: "compared" | "insufficient-baseline" | "insufficient-sample";
  caveats: string[];
  metrics: MetricComparison[];
  /** Metrics that moved beyond tolerance vs the own baseline. */
  shifts: MetricComparison[];
  /** Vocabulary in the sample the baseline never used. New words are
   *  expected as scenes/settings change; reported, not flagged. */
  newVocabulary: {
    newWordCount: number;
    sampleVocabularySize: number;
    newWordShare: number | null;
    /** Most frequent new words in the sample (content words first). */
    examples: string[];
  } | null;
  /** Baseline repeated phrases that also appear in the sample. */
  baselinePhrasesInSample: string[];
  /** Baseline repeated phrases absent from the sample. Absence in a
   *  short sample means little; see caveats. */
  baselinePhrasesAbsentFromSample: string[];
}

export interface CompareToBaselineOptions {
  characterId?: string;
  minBaselineLines?: number;
  minSampleLines?: number;
  /** Relative move beyond which a metric counts as shifted. */
  relativeTolerance?: number;
}

/** Compare a sample of a character's lines (a new scene, a later
 *  chapter) against that same character's baseline lines. Both sides
 *  are assumed to be the same character; nothing here compares one
 *  character with another. */
export function compareToBaseline(
  baselineLines: readonly DialogueLine[],
  sampleLines: readonly DialogueLine[],
  options: CompareToBaselineOptions = {},
): BaselineComparison {
  const minBaseline = clampCount(
    options.minBaselineLines, DEFAULT_MIN_BASELINE_LINES, 1000);
  const minSample = clampCount(
    options.minSampleLines, DEFAULT_MIN_SAMPLE_LINES, 1000);
  const tolerance = typeof options.relativeTolerance === "number" &&
      Number.isFinite(options.relativeTolerance) &&
      options.relativeTolerance >= 0
    ? options.relativeTolerance
    : DEFAULT_RELATIVE_TOLERANCE;

  const baseline = computeStats(baselineLines);
  const sample = computeStats(sampleLines);
  const status = baselineLines.length < minBaseline
    ? "insufficient-baseline"
    : sampleLines.length < minSample
      ? "insufficient-sample"
      : "compared";

  const caveats: string[] = [];
  if (status === "insufficient-baseline") {
    caveats.push(
      `Baseline has ${baselineLines.length} line(s); at least ${minBaseline} ` +
      "are needed before shifts mean anything. Values are shown for " +
      "reference, directions are not comparable.");
  }
  if (status === "insufficient-sample") {
    caveats.push(
      `Sample has ${sampleLines.length} line(s); at least ${minSample} ` +
      "are needed before shifts mean anything. Values are shown for " +
      "reference, directions are not comparable.");
  }
  if (status === "compared" &&
      (baselineLines.length < 10 || sampleLines.length < 10)) {
    caveats.push(
      "One side has under 10 lines: treat shifts as prompts to " +
      "re-read the lines, not as findings.");
  }

  const metrics: MetricComparison[] = BASELINE_METRICS.map((def) => {
    const baseValue = def.value(baseline);
    const sampleValue = def.value(sample);
    const delta = baseValue !== null && sampleValue !== null
      ? sampleValue - baseValue : null;
    let direction: MetricComparison["direction"] = "not-comparable";
    if (delta !== null && baseValue !== null && status === "compared") {
      const band = Math.max(def.absoluteFloor, tolerance * Math.abs(baseValue));
      direction = Math.abs(delta) <= band
        ? "similar"
        : delta > 0 ? "higher" : "lower";
    }
    return {
      metric: def.key,
      label: def.label,
      unit: def.unit,
      baseline: baseValue === null ? null : round3(baseValue),
      sample: sampleValue === null ? null : round3(sampleValue),
      delta: delta === null ? null : round3(delta),
      relativeDelta: delta !== null && baseValue !== null && baseValue !== 0
        ? round3(delta / Math.abs(baseValue)) : null,
      direction,
    };
  });

  const newWords = [...sample.vocabulary.entries()]
    .filter(([word]) => !baseline.vocabulary.has(word))
    .sort((a, b) =>
      Number(STOPWORD_SET.has(baseWord(a[0]))) -
        Number(STOPWORD_SET.has(baseWord(b[0]))) ||
      b[1] - a[1] ||
      (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const baselinePhrases = [...baseline.phrases.entries()]
    .filter(([, count]) => count >= 2)
    .map(([phrase]) => phrase)
    .sort();

  return {
    characterId: options.characterId ??
      baselineLines[0]?.characterId ?? sampleLines[0]?.characterId ?? null,
    baselineLineCount: baselineLines.length,
    sampleLineCount: sampleLines.length,
    status,
    caveats,
    metrics,
    shifts: metrics.filter(
      (m) => m.direction === "higher" || m.direction === "lower"),
    newVocabulary: sampleLines.length === 0 ? null : {
      newWordCount: newWords.length,
      sampleVocabularySize: sample.vocabulary.size,
      newWordShare: share(newWords.length, sample.vocabulary.size),
      examples: newWords.slice(0, 10).map(([word]) => word),
    },
    baselinePhrasesInSample: baselinePhrases.filter(
      (phrase) => sample.phrases.has(phrase)),
    baselinePhrasesAbsentFromSample: baselinePhrases.filter(
      (phrase) => !sample.phrases.has(phrase)),
  };
}

export interface SplitBaselineOptions extends CompareToBaselineOptions {
  /** Fraction of lines forming the baseline (earliest lines).
   *  Default 0.5. Ignored when baselineLineCount is given. */
  baselineFraction?: number;
  baselineLineCount?: number;
}

/** Split one character's lines in document order into an early
 *  baseline and a later sample, then compare the later lines with
 *  the character's own earlier voice. */
export function splitBaselineComparison(
  lines: readonly DialogueLine[],
  options: SplitBaselineOptions = {},
): BaselineComparison & { baselineEndIndex: number } {
  let baselineCount: number;
  if (typeof options.baselineLineCount === "number" &&
      Number.isFinite(options.baselineLineCount)) {
    baselineCount = Math.trunc(options.baselineLineCount);
  } else {
    const fraction = typeof options.baselineFraction === "number" &&
        Number.isFinite(options.baselineFraction)
      ? Math.min(0.95, Math.max(0.05, options.baselineFraction))
      : 0.5;
    baselineCount = Math.floor(lines.length * fraction);
  }
  baselineCount = Math.min(
    Math.max(0, lines.length - 1), Math.max(0, baselineCount));
  if (lines.length >= 2 && baselineCount === 0) baselineCount = 1;
  const comparison = compareToBaseline(
    lines.slice(0, baselineCount), lines.slice(baselineCount), options);
  return { ...comparison, baselineEndIndex: baselineCount };
}

/* ------------------------------------------------------------------ */
/* Lines that differ from the character's own typical length           */
/* ------------------------------------------------------------------ */

export interface AtypicalLengthLine {
  /** Line id when supplied, else null; index is always present. */
  id: string | null;
  index: number;
  wordCount: number;
  medianWordsPerLine: number;
  /** wordCount / median, 2 decimals. */
  ratio: number;
  kind: "much-longer" | "much-shorter";
}

/** Lines far from this character's own median line length. A long
 *  speech or a clipped reply may be exactly right for the moment;
 *  these are re-read prompts, not errors. Needs at least 5 lines. */
export function linesWithAtypicalLength(
  lines: readonly DialogueLine[],
  options: { factor?: number; minLines?: number } = {},
): AtypicalLengthLine[] {
  const minLines = clampCount(options.minLines, 5, 1000);
  if (lines.length < minLines) return [];
  const factor = typeof options.factor === "number" &&
      Number.isFinite(options.factor) && options.factor > 1
    ? options.factor : 2.5;
  const counts = lines.map((l) => tokenizeDialogue(l.text).length);
  const med = median(counts);
  if (med === null || med === 0) return [];
  const out: AtypicalLengthLine[] = [];
  counts.forEach((wordCount, index) => {
    if (wordCount > med * factor) {
      out.push({
        id: lines[index].id, index, wordCount,
        medianWordsPerLine: med, ratio: round2(wordCount / med),
        kind: "much-longer",
      });
    } else if (med >= 4 && wordCount < med / factor) {
      out.push({
        id: lines[index].id, index, wordCount,
        medianWordsPerLine: med, ratio: round2(wordCount / med),
        kind: "much-shorter",
      });
    }
  });
  return out;
}
