// Readability, descriptively (plan §3.5).
//
// The shape of the writing first: how sentence lengths are spread,
// where the middle sits, how much of the piece is quoted speech.
// The two Flesch formulas ride last and small, with their inputs
// beside them, as surface counts a writer may watch move between
// drafts — nothing here says whether a passage is clear, good, or
// finished, and no length is presented as one to aim at. The only
// length mark is the writer's own ("longer than N words"), supplied
// by the caller and reported back as a plain share.
//
// Honesty rules:
// - Syllables come from the spelling estimate in prosody.ts unless
//   the caller supplies a counter (a dictionary count, say); either
//   way the source is named on the report and estimates are labeled.
// - Sentence splitting is punctuation-based. Abbreviations and
//   dotted acronyms can hide a boundary ("…in the U.S. It rained"
//   reads as one unit); a fragment with no closing punctuation still
//   counts as a unit and is tallied as unterminated.
// - Dialogue is quoted spans only (curly or straight double quotes).
//   Single quotes are not read as speech — they are too often
//   apostrophes — and an unclosed quote runs to its paragraph end.
// - Line mode (poem/lyric) measures lines, and the sentence
//   formulas are marked not applicable rather than forced onto
//   line breaks.
// - Deterministic and pure: identical text and options always give
//   identical numbers. No randomness, no clock, no I/O.

import { estimateSyllables } from "./prosody";

export type ReadabilityMode = "prose" | "lines";

export interface ReadabilityOptions {
  /** "prose" measures sentences; "lines" measures poem/lyric lines. */
  mode?: ReadabilityMode;
  /**
   * The writer's own length mark: units longer than this many words
   * are tallied as a share. Descriptive only; clamped to 1..500.
   */
  longUnitWords?: number;
  /**
   * Optional syllable counter (e.g. a dictionary lookup). When
   * absent, the spelling estimate from prosody.ts is used and the
   * report labels syllables estimated.
   */
  syllableCounter?: (word: string) => number;
}

export const DEFAULT_LONG_UNIT_WORDS = 25;

export const FORMULA_LIMIT_NOTE =
  "Surface counts only — sentence length and syllables. They say nothing about clarity, voice, or whether a passage works.";

export const LINE_MODE_FORMULA_NOTE =
  "Sentence formulas are not applied to lines; line breaks, not sentences, carry the shape here.";

/** Fixed length buckets (words per unit), shared by both modes. */
export const READABILITY_BUCKETS: readonly {
  label: string;
  minWords: number;
  maxWords: number | null;
}[] = [
  { label: "1–5", minWords: 1, maxWords: 5 },
  { label: "6–10", minWords: 6, maxWords: 10 },
  { label: "11–15", minWords: 11, maxWords: 15 },
  { label: "16–20", minWords: 16, maxWords: 20 },
  { label: "21–25", minWords: 21, maxWords: 25 },
  { label: "26–35", minWords: 26, maxWords: 35 },
  { label: "36–50", minWords: 36, maxWords: 50 },
  { label: "51+", minWords: 51, maxWords: null },
];

export interface LengthBucket {
  label: string;
  minWords: number;
  maxWords: number | null;
  count: number;
  /** 0..1 share of all units. */
  share: number;
}

export interface LengthDistribution {
  /** Number of units (sentences or lines). */
  count: number;
  /** Words per unit, in document order. */
  wordLengths: number[];
  buckets: LengthBucket[];
  median: number | null;
  mean: number | null;
  min: number | null;
  max: number | null;
  /** 25th / 75th percentile (linear interpolation); the middle half
   *  of units falls between them. */
  p25: number | null;
  p75: number | null;
  /** p75 − p25: the spread of the middle half. */
  interquartileRange: number | null;
}

export type SentenceKind = "dialogue" | "narration" | "mixed";

export interface SentenceReading {
  index: number;
  text: string;
  words: number;
  syllables: number;
  dialogueWords: number;
  narrationWords: number;
  kind: SentenceKind;
  /** False when the unit ended without closing punctuation. */
  terminated: boolean;
}

export interface LineReading {
  index: number;
  text: string;
  words: number;
  syllables: number;
}

export interface DialogueSplit {
  dialogueWords: number;
  narrationWords: number;
  totalWords: number;
  /** 0..1 shares of all words. */
  dialogueShare: number;
  narrationShare: number;
  quotedSpans: number;
  unclosedQuotes: number;
  dialogueSentences: number;
  narrationSentences: number;
  mixedSentences: number;
}

export interface FormulaReading {
  applicable: boolean;
  fleschReadingEase: number | null;
  fleschKincaid: number | null;
  inputs: {
    words: number;
    sentences: number;
    syllables: number;
    wordsPerSentence: number | null;
    syllablesPerWord: number | null;
  };
  syllableSource: "spelling-estimate" | "supplied-counter";
  note: string;
}

export interface ReadabilityReport {
  mode: ReadabilityMode;
  unit: "sentence" | "line";
  wordCount: number;
  unitCount: number;
  distribution: LengthDistribution;
  /** Prose mode only; empty in line mode. */
  sentences: SentenceReading[];
  /** Line mode only; empty in prose mode. */
  lines: LineReading[];
  syllableCount: number;
  syllablesPerWord: number | null;
  syllableSource: "spelling-estimate" | "supplied-counter";
  /** True when syllables rest on the spelling estimate. */
  estimatedSyllables: boolean;
  /** Share of units longer than the writer's own mark. */
  longUnits: {
    thresholdWords: number;
    count: number;
    /** 0..1 share of all units. */
    share: number;
    percent: number;
  };
  /** Prose mode only; null in line mode. */
  dialogue: DialogueSplit | null;
  formula: FormulaReading;
  /** Units with no closing punctuation (prose mode). */
  unterminatedUnits: number;
  /** Bracket/markdown/section header lines set aside (line mode). */
  excludedHeaderLines: number;
  notes: string[];
}

// ---------------------------------------------------------------- words

// A word is letters/digits with inner apostrophes or hyphens kept
// whole ("don't", "well-lit" each count once); a decimal or grouped
// number ("3.50", "1,000") counts once too.
const WORD_RE =
  /[\p{L}]+(?:['’\-][\p{L}]+)*|\p{N}+(?:[.,]\p{N}+)*/gu;

interface WordToken {
  word: string;
  start: number;
}

function tokenize(text: string, baseOffset = 0): WordToken[] {
  const tokens: WordToken[] = [];
  for (const match of text.matchAll(WORD_RE)) {
    tokens.push({ word: match[0], start: baseOffset + (match.index ?? 0) });
  }
  return tokens;
}

// ------------------------------------------------------- sentence splits

const ABBREVIATIONS: ReadonlySet<string> = new Set([
  "mr", "mrs", "ms", "dr", "prof", "sr", "jr", "st", "vs", "etc",
  "approx", "dept", "fig", "no", "vol", "pp", "ed", "al", "inc",
  "ltd", "co", "mt", "ft", "gen", "sen", "rep", "gov", "jan", "feb",
  "mar", "apr", "jun", "jul", "aug", "sep", "sept", "oct", "nov",
  "dec", "e.g", "i.e", "a.m", "p.m",
]);

interface RawSentence {
  text: string;
  start: number;
  end: number;
  terminated: boolean;
}

interface Paragraph {
  text: string;
  start: number;
}

function paragraphsOf(text: string): Paragraph[] {
  const paragraphs: Paragraph[] = [];
  const re = /[^\n]+(?:\n(?!\s*\n)[^\n]*)*/g;
  for (const match of text.matchAll(re)) {
    // Newlines become spaces in place, so offsets still line up
    // with the original text.
    const flat = match[0].replace(/[\r\n]/g, " ");
    if (flat.trim() !== "") {
      paragraphs.push({ text: flat, start: match.index ?? 0 });
    }
  }
  return paragraphs;
}

/** True when the '.' at i is part of an abbreviation, initial,
 *  dotted acronym, or decimal rather than a sentence close. */
function dotIsNotAClose(text: string, i: number): boolean {
  const before = text[i - 1] ?? "";
  const after = text[i + 1] ?? "";
  if (/\d/.test(before) && /\d/.test(after)) return true; // decimal
  const wordMatch = /([A-Za-z]+(?:\.[A-Za-z]+)*)$/.exec(text.slice(0, i));
  if (!wordMatch) return false;
  const word = wordMatch[1];
  if (ABBREVIATIONS.has(word.toLowerCase())) return true;
  if (/^[A-Z]$/.test(word)) return true; // initial: "J. R. smiled"
  if (/^([A-Za-z]\.)+[A-Za-z]$/.test(word)) return true; // "U.S"
  return false;
}

function segmentParagraph(paragraph: Paragraph): RawSentence[] {
  const { text, start: base } = paragraph;
  const sentences: RawSentence[] = [];
  let sentenceStart = 0;

  const push = (end: number, terminated: boolean) => {
    const raw = text.slice(sentenceStart, end);
    const trimmed = raw.trim();
    if (trimmed === "" || tokenize(trimmed).length === 0) return;
    const lead = raw.length - raw.trimStart().length;
    sentences.push({
      text: trimmed,
      start: base + sentenceStart + lead,
      end: base + sentenceStart + lead + trimmed.length,
      terminated,
    });
  };

  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch !== "." && ch !== "!" && ch !== "?" && ch !== "…") {
      i++;
      continue;
    }
    if (ch === "." && dotIsNotAClose(text, i)) {
      i++;
      continue;
    }
    // Cluster: run of terminators ("...", "?!", "…") plus any
    // closing quotes/brackets that belong to the sentence.
    let j = i;
    while (j < text.length && ".!?…".includes(text[j])) j++;
    const terminators = text.slice(i, j);
    let closingQuote = false;
    while (j < text.length && "\"”’')\\]}".includes(text[j])) {
      if (text[j] === '"' || text[j] === "”") closingQuote = true;
      j++;
    }
    // A boundary needs the next word to open a new sentence:
    // paragraph end, or a capital / digit / opening quote before a
    // capital. A lowercase next word still opens one after a plain
    // single stop ("word. word" — lowercase sentence starts are a
    // real style), but the sentence runs on after an ellipsis
    // (`smiled... then left`) or a closing quote (`"Stop!" she
    // cried.`), where lowercase is a tag or a trailing thought.
    let k = j;
    while (k < text.length && text[k] === " ") k++;
    const next = text[k] ?? "";
    const nextAfterQuote = text[k + 1] ?? "";
    const plainStop = terminators.length === 1 && terminators !== "…";
    const opensSentence =
      k >= text.length ||
      /[\p{Lu}\p{N}]/u.test(next) ||
      (/["“‘(]/.test(next) && /[\p{Lu}\p{N}]/u.test(nextAfterQuote)) ||
      (plainStop && !closingQuote && /\p{Ll}/u.test(next));
    if (opensSentence) {
      push(j, true);
      sentenceStart = j;
    }
    i = j;
  }
  push(text.length, false);
  return sentences;
}

/** Sentence texts in document order (punctuation-based split). */
export function segmentSentences(text: string): string[] {
  return paragraphsOf(text ?? "")
    .flatMap(segmentParagraph)
    .map((s) => s.text);
}

// ------------------------------------------------------------- dialogue

interface QuotedSpan {
  start: number;
  end: number;
}

/** Quoted spans (inner-content offsets) per paragraph. Curly quotes
 *  pair by shape; straight quotes toggle. An unclosed quote runs to
 *  its paragraph end and is counted. */
function quotedSpans(paragraphs: Paragraph[]): {
  spans: QuotedSpan[];
  unclosed: number;
} {
  const spans: QuotedSpan[] = [];
  let unclosed = 0;
  for (const paragraph of paragraphs) {
    const { text, start: base } = paragraph;
    let i = 0;
    while (i < text.length) {
      const ch = text[i];
      const close = ch === "“" ? "”" : ch === '"' ? '"' : null;
      if (close === null) {
        i++;
        continue;
      }
      const end = text.indexOf(close, i + 1);
      if (end === -1) {
        unclosed++;
        spans.push({ start: base + i + 1, end: base + text.length });
        i = text.length;
      } else {
        spans.push({ start: base + i + 1, end: base + end });
        i = end + 1;
      }
    }
  }
  return { spans, unclosed };
}

// ---------------------------------------------------------- distribution

function percentile(sorted: readonly number[], q: number): number {
  // Linear interpolation between closest ranks (the common
  // "type 7" definition); median is percentile 0.5 by the same rule.
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

function distributionOf(wordLengths: number[]): LengthDistribution {
  const count = wordLengths.length;
  const buckets = READABILITY_BUCKETS.map((bucket) => {
    const inBucket = wordLengths.filter(
      (n) =>
        n >= bucket.minWords &&
        (bucket.maxWords === null || n <= bucket.maxWords),
    ).length;
    return {
      ...bucket,
      count: inBucket,
      share: count === 0 ? 0 : inBucket / count,
    };
  });
  if (count === 0) {
    return {
      count: 0, wordLengths: [], buckets,
      median: null, mean: null, min: null, max: null,
      p25: null, p75: null, interquartileRange: null,
    };
  }
  const sorted = [...wordLengths].sort((a, b) => a - b);
  const p25 = percentile(sorted, 0.25);
  const p75 = percentile(sorted, 0.75);
  return {
    count,
    wordLengths: [...wordLengths],
    buckets,
    median: percentile(sorted, 0.5),
    mean: wordLengths.reduce((sum, n) => sum + n, 0) / count,
    min: sorted[0],
    max: sorted[sorted.length - 1],
    p25,
    p75,
    interquartileRange: p75 - p25,
  };
}

// ----------------------------------------------------------------- lines

const LINE_HEADER_RE =
  /^\s*(?:\[[^\]]{1,80}\]|#{1,6}\s+.+|(?:verse|chorus|hook|pre-chorus|post-chorus|bridge|intro|outro|refrain|stanza)(?:\s+\d+)?\s*:?)\s*$/i;

// ---------------------------------------------------------------- analyze

export function analyzeReadability(
  text: string,
  options: ReadabilityOptions = {},
): ReadabilityReport {
  const mode: ReadabilityMode = options.mode === "lines" ? "lines" : "prose";
  const thresholdWords = Math.min(
    500,
    Math.max(1, Math.round(options.longUnitWords ?? DEFAULT_LONG_UNIT_WORDS)),
  );
  const supplied = options.syllableCounter;
  const syllableSource = supplied ? "supplied-counter" : "spelling-estimate";
  const countSyllables = (word: string): number => {
    const raw = supplied ? supplied(word) : estimateSyllables(word);
    // Every counted word carries at least one syllable in the
    // tally; bare numbers rest on that same single count.
    return Number.isFinite(raw) ? Math.max(1, Math.round(raw)) : 1;
  };
  const source = text ?? "";
  const notes: string[] = [];

  let sentences: SentenceReading[] = [];
  let lines: LineReading[] = [];
  let dialogue: DialogueSplit | null = null;
  let unterminatedUnits = 0;
  let excludedHeaderLines = 0;
  let wordCount = 0;
  let syllableCount = 0;

  if (mode === "prose") {
    const paragraphs = paragraphsOf(source);
    const rawSentences = paragraphs.flatMap(segmentParagraph);
    const { spans, unclosed } = quotedSpans(paragraphs);
    const inDialogue = (offset: number) =>
      spans.some((span) => offset >= span.start && offset < span.end);

    let dialogueWords = 0;
    sentences = rawSentences.map((raw, index) => {
      const tokens = tokenize(raw.text, raw.start);
      const spoken = tokens.filter((t) => inDialogue(t.start)).length;
      const syllables = tokens.reduce(
        (sum, t) => sum + countSyllables(t.word), 0,
      );
      wordCount += tokens.length;
      syllableCount += syllables;
      dialogueWords += spoken;
      if (!raw.terminated) unterminatedUnits++;
      return {
        index,
        text: raw.text,
        words: tokens.length,
        syllables,
        dialogueWords: spoken,
        narrationWords: tokens.length - spoken,
        kind:
          spoken === 0
            ? "narration"
            : spoken === tokens.length
              ? "dialogue"
              : "mixed",
        terminated: raw.terminated,
      } satisfies SentenceReading;
    });

    dialogue = {
      dialogueWords,
      narrationWords: wordCount - dialogueWords,
      totalWords: wordCount,
      dialogueShare: wordCount === 0 ? 0 : dialogueWords / wordCount,
      narrationShare:
        wordCount === 0 ? 0 : (wordCount - dialogueWords) / wordCount,
      quotedSpans: spans.length,
      unclosedQuotes: unclosed,
      dialogueSentences: sentences.filter((s) => s.kind === "dialogue").length,
      narrationSentences: sentences.filter((s) => s.kind === "narration").length,
      mixedSentences: sentences.filter((s) => s.kind === "mixed").length,
    };
    if (unterminatedUnits > 0) {
      notes.push(
        `${unterminatedUnits} unit${unterminatedUnits === 1 ? "" : "s"} ended without closing punctuation and still counted.`,
      );
    }
    if (unclosed > 0) {
      notes.push(
        `${unclosed} quote${unclosed === 1 ? "" : "s"} never closed; speech was read to the paragraph end.`,
      );
    }
    notes.push(
      "Dialogue is quoted speech only; single quotes are read as apostrophes, not speech.",
    );
  } else {
    const kept: { text: string }[] = [];
    for (const rawLine of source.split(/\r\n|\r|\n/)) {
      const trimmed = rawLine.trim();
      if (trimmed === "") continue;
      if (LINE_HEADER_RE.test(trimmed)) {
        excludedHeaderLines++;
        continue;
      }
      if (tokenize(trimmed).length === 0) continue;
      kept.push({ text: trimmed });
    }
    lines = kept.map((line, index) => {
      const tokens = tokenize(line.text);
      const syllables = tokens.reduce(
        (sum, t) => sum + countSyllables(t.word), 0,
      );
      wordCount += tokens.length;
      syllableCount += syllables;
      return { index, text: line.text, words: tokens.length, syllables };
    });
    if (excludedHeaderLines > 0) {
      notes.push(
        `${excludedHeaderLines} section header line${excludedHeaderLines === 1 ? "" : "s"} set aside, not measured as lines.`,
      );
    }
  }

  const units = mode === "prose" ? sentences : lines;
  const distribution = distributionOf(units.map((u) => u.words));
  const longCount = units.filter((u) => u.words > thresholdWords).length;
  const syllablesPerWord =
    wordCount === 0 ? null : syllableCount / wordCount;

  if (!supplied && wordCount > 0) {
    notes.push(
      "Syllables are a spelling estimate; names and dialect forms can miss.",
    );
  }

  const sentenceCount = mode === "prose" ? sentences.length : 0;
  const wordsPerSentence =
    sentenceCount === 0 ? null : wordCount / sentenceCount;
  const formulaApplicable =
    mode === "prose" && sentenceCount > 0 && syllablesPerWord !== null;
  const formula: FormulaReading = {
    applicable: formulaApplicable,
    fleschReadingEase:
      formulaApplicable && wordsPerSentence !== null
        ? 206.835 - 1.015 * wordsPerSentence - 84.6 * syllablesPerWord
        : null,
    fleschKincaid:
      formulaApplicable && wordsPerSentence !== null
        ? 0.39 * wordsPerSentence + 11.8 * syllablesPerWord - 15.59
        : null,
    inputs: {
      words: wordCount,
      sentences: sentenceCount,
      syllables: syllableCount,
      wordsPerSentence,
      syllablesPerWord,
    },
    syllableSource,
    note: mode === "lines" ? LINE_MODE_FORMULA_NOTE : FORMULA_LIMIT_NOTE,
  };

  return {
    mode,
    unit: mode === "prose" ? "sentence" : "line",
    wordCount,
    unitCount: units.length,
    distribution,
    sentences,
    lines,
    syllableCount,
    syllablesPerWord,
    syllableSource,
    estimatedSyllables: !supplied,
    longUnits: {
      thresholdWords,
      count: longCount,
      share: units.length === 0 ? 0 : longCount / units.length,
      percent: units.length === 0 ? 0 : (longCount / units.length) * 100,
    },
    dialogue,
    formula,
    unterminatedUnits,
    excludedHeaderLines,
    notes,
  };
}
