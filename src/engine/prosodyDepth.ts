// Prosody depth analyzer (wave 12, lane 3; stress patterns, caesura,
// enjambment — descriptive readings in the engine's §4.0 spirit).
//
// What this module describes, over lines that may carry a voice,
// section, and stanza position:
//   - stress patterns: the 0/1/2 pattern of each line, where its
//     strong syllables gather (clashes), where unstressed syllables
//     stretch (lapses), how lines open and close, which complete
//     patterns recur, and — only when a pattern is fully known —
//     which named meters it resembles (via prosody.ts identifyMeter);
//   - caesura: punctuated pauses inside a line, their kind and
//     strength, and where they fall by words and syllables
//     (early / medial / late through the line);
//   - enjambment: how each line ending meets the next written line
//     (end-stopped, paused, enjambed, strongly enjambed, stanza
//     break, poem close), the observable signals behind each
//     reading, and runs of consecutive run-on endings.
//
// Descriptive, not a grade: there is deliberately no score, rank,
// severity, or error field anywhere in this module. A line of
// clashing stresses, a poem with no internal punctuation, and a
// stanza that never enjambs are each described as what they are;
// chant, sprung rhythm, rap flow, and plain end-stopped couplets
// are traditions built on exactly those shapes.
//
// Honesty rules, same as prosody.ts: stress is never invented from
// spelling. A syllable's stress is only ever what the caller
// supplied — a pronunciation (dictionary, slang seed, writer
// override), a per-word stress override, or a per-line stress
// pattern. Unknown words keep an estimated syllable count (labeled
// estimated) and a "?" in the pattern, and a line with any "?" gets
// no meter name, because naming one would invent the missing half.
// Caesura reading sees punctuated pauses only; a breath pause with
// no punctuation is real in performance and invisible here, and the
// notes say so. Enjambment reading sees punctuation and word shape,
// not a syntax parse, and its reasons name the signals it used.

import { parsePronunciation } from "../wordlab/phonetics";
import {
  estimateSyllables,
  identifyMeter,
  type MeterCandidate,
} from "./prosody";
import { ORIGINAL_PROVENANCE, type Provenance } from "./types";

export const PROSODY_DEPTH_VERSION = "prosody-depth-1";

/* ------------------------------------------------------------------ */
/* Feature catalog                                                     */
/* ------------------------------------------------------------------ */

export type ProsodyDepthFeatureId =
  | "stress-patterns"
  | "caesura"
  | "enjambment";

export interface ProsodyDepthFeature {
  id: ProsodyDepthFeatureId;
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
  version: PROSODY_DEPTH_VERSION,
  note: "Original authored descriptions of standard prosody shapes; no verse, examples, or wording copied from any poem or text.",
};

function feature(
  partial: Omit<ProsodyDepthFeature, "provenance">,
): ProsodyDepthFeature {
  return { ...partial, provenance: FEATURE_PROVENANCE };
}

export const PROSODY_DEPTH_FEATURES: readonly ProsodyDepthFeature[] = [
  feature({
    id: "stress-patterns",
    name: "Stress patterns",
    tradition: "English accentual and accentual-syllabic verse practice",
    definition:
      "The pattern of unstressed (0), primary-stressed (1), and secondary-stressed (2) syllables across a line: where strong syllables stand next to each other (a clash), where unstressed syllables stretch between beats (a lapse), how the line opens and closes, and which patterns return from line to line.",
    detection:
      "Each word's pattern comes from a caller-supplied pronunciation or stress override, or a whole-line pattern the writer supplied. Runs of two or more strong syllables are read as clashes and runs of three or more unstressed syllables as lapses. A meter name is offered only for a fully known pattern, as the closest named shapes with their descriptive fit.",
    limits:
      "Stress is never guessed from spelling: a word with no supplied pronunciation shows as unknown syllables, and its line gets no meter name. Dictionary stress is citation stress — in a spoken line, function words often reduce and a performer can lean on a syllable the dictionary leaves light, so the pattern describes the words as listed, not one performance of them.",
    example: "the NIGHT is DARK and the ROAD runs LONG (01010101)",
  }),
  feature({
    id: "caesura",
    name: "Caesura (internal pause)",
    tradition: "verse line practice across many eras, from classical caesura to the rap breath mark",
    definition:
      "A pause inside a line rather than at its end, dividing the line into phrases the breath can hold separately. Where the pause falls — early, near the middle, or late — shapes how the line balances.",
    detection:
      "Punctuation inside the line is read as a pause mark: commas and parentheses as light pauses; semicolons, colons, dashes, ellipses, internal sentence breaks, and a spaced slash as strong ones. Each pause is placed by the words and syllables before and after it. Punctuation at the very end of a line belongs to the line ending, not to a caesura.",
    limits:
      "Only punctuated pauses are visible. A pause carried by syntax or performance alone leaves no mark here, so finding none means none are punctuated, not that the line is read in one breath. Syllable placement is estimated wherever a word's pronunciation was not supplied.",
    example: "I came home — and nobody was there",
  }),
  feature({
    id: "enjambment",
    name: "Enjambment (run-on line endings)",
    tradition: "verse line practice across many eras; end-stopped and run-on lines as complementary shapes",
    definition:
      "Whether a line ends where its sentence rests (end-stopped), pauses while the sentence continues, or runs past the line break into the next line (enjambment), so the eye and the syntax pull in different directions for a moment.",
    detection:
      "Each ending is read from its trailing punctuation and word shape: a full stop closes the sentence; a comma, semicolon, colon, dash, or ellipsis pauses it; no closing punctuation runs on, and the run-on reads as strong when a word is split by a hyphen or the line ends on a word the sentence cannot rest on, such as \"the\" or \"of\". Blank lines and stanza changes are read as stanza breaks when the sentence has not closed.",
    limits:
      "This is punctuation and word shape, not a syntax parse: a line can end without punctuation exactly where a clause completes, and only reading the sentence settles that. The reasons on each ending name the signals used, so the writer can overrule the reading at a glance. Neither shape is a goal; couplets and chant traditions build on end-stopped lines, and much free verse builds on run-on ones.",
    example: "we packed the letters and the long\nwinter coat, and left before the snow",
  }),
];

export const PROSODY_DEPTH_FEATURE_IDS: readonly ProsodyDepthFeatureId[] =
  PROSODY_DEPTH_FEATURES.map((f) => f.id);

export function getProsodyDepthFeature(
  id: string,
): ProsodyDepthFeature | null {
  return PROSODY_DEPTH_FEATURES.find((f) => f.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

export interface ProsodyDepthLineInput {
  text: string;
  /** Speaker/voice label as the writer assigned it. */
  voice?: string;
  /** Section label as written, e.g. "Verse 1", "Hook". */
  section?: string;
  /**
   * Stanza the line belongs to. When absent, stanza position is
   * inferred from blank lines; when present it is read as supplied.
   */
  stanzaIndex?: number;
}

/**
 * Returns ARPABET pronunciation(s) for a normalized word, or
 * undefined when unknown — the same shape the rhyme modules use, so
 * a dictionary provider can be passed straight through.
 */
export type ProsodyPronunciationLookup = (
  word: string,
) => string | readonly string[] | undefined;

export interface ProsodyDepthInput {
  lines: readonly (string | ProsodyDepthLineInput)[];
  /** Word -> ARPABET pronunciation(s), for callers holding a map. */
  pronunciations?: Readonly<Record<string, string | readonly string[]>>;
  /** Provider form; consulted before `pronunciations`. */
  pronunciationProvider?: ProsodyPronunciationLookup;
  /**
   * Word -> stress digits ("010"), one per syllable. A writer
   * override wins over any pronunciation for that word.
   */
  wordStressOverrides?: Readonly<Record<string, string>>;
  /**
   * Per-line stress digits aligned with `lines` ("01010101"), from
   * a dictionary pass or the writer's own scansion. A valid entry
   * defines that line's pattern outright; null/absent entries fall
   * back to word-by-word reading.
   */
  lineStressPatterns?: readonly (string | null | undefined)[];
}

/* ------------------------------------------------------------------ */
/* Parsing (shared by all three readings)                              */
/* ------------------------------------------------------------------ */

const TOKEN_PATTERN = /[A-Za-zÀ-ÖØ-öø-ÿ']+/g;
const STRESS_PATTERN = /^[012]{1,64}$/;

/**
 * Grammatical words that usually sit light in a spoken line. Used
 * only to mark tokens; their supplied stress is reported as listed,
 * never silently reduced.
 */
const FUNCTION_WORDS: ReadonlySet<string> = new Set([
  "a", "an", "the", "and", "or", "but", "nor", "so", "yet", "for",
  "of", "to", "in", "on", "at", "by", "with", "from", "as", "if",
  "than", "that", "it", "its", "is", "are", "was", "were", "be",
  "been", "am", "do", "does", "did", "have", "has", "had", "will",
  "would", "can", "could", "may", "might", "must", "i", "you",
  "he", "she", "we", "they", "me", "him", "her", "us", "them",
  "my", "your", "his", "our", "their", "not", "no", "there",
]);

/** Words a sentence rarely rests on; ending here pulls onward. */
const RUN_ON_ENDINGS: ReadonlySet<string> = new Set([
  "a", "an", "the", "of", "to", "in", "on", "at", "by", "with",
  "from", "and", "or", "but", "nor", "as", "if", "than", "that",
  "is", "are", "was", "were", "be", "been", "my", "your", "his",
  "her", "our", "their", "its", "into", "onto", "over", "under",
]);

const CONJUNCTION_OPENINGS: ReadonlySet<string> = new Set([
  "and", "but", "or", "nor", "yet", "so",
]);

const PREPOSITION_OPENINGS: ReadonlySet<string> = new Set([
  "of", "to", "in", "on", "at", "by", "with", "from", "into",
  "onto", "over", "under", "through", "against", "between",
]);

export type ProsodyWordStressSource =
  | "pronunciation"
  | "word-override"
  | "unknown";

interface ParsedToken {
  wordIndex: number;
  /** Normalized word (lowercase, edge apostrophes stripped). */
  word: string;
  /** Original text slice. */
  text: string;
  start: number;
  end: number;
  syllables: number;
  /** Stress digits, or "?" per estimated syllable when unknown. */
  pattern: string;
  source: ProsodyWordStressSource;
  /** Other supplied pronunciations' patterns, when they differ. */
  alternatePatterns: string[];
}

interface ParsedLine {
  lineIndex: number;
  text: string;
  blank: boolean;
  voice: string | null;
  section: string | null;
  stanzaIndex: number;
  tokens: ParsedToken[];
  /** Valid supplied whole-line pattern, else null. */
  linePattern: string | null;
}

interface ParsedInput {
  lines: ParsedLine[];
  unknownWords: string[];
  invalidPronunciationWords: string[];
  invalidWordOverrides: string[];
  invalidLinePatternIndexes: number[];
  /** True when any stress at all was supplied (pron/override/line). */
  anyStressSupplied: boolean;
}

function normalizeWord(raw: string): string {
  return raw.toLowerCase().replace(/^'+|'+$/g, "");
}

function parseInput(input: ProsodyDepthInput): ParsedInput {
  const overrides = new Map<string, string>();
  const invalidWordOverrides: string[] = [];
  for (const [rawWord, pattern] of Object.entries(
    input.wordStressOverrides ?? {},
  )) {
    const word = normalizeWord(rawWord);
    if (word === "") continue;
    if (typeof pattern === "string" && STRESS_PATTERN.test(pattern)) {
      overrides.set(word, pattern);
    } else {
      invalidWordOverrides.push(word);
    }
  }

  interface WordReading {
    syllables: number;
    pattern: string;
    source: ProsodyWordStressSource;
    alternatePatterns: string[];
  }
  const readingCache = new Map<string, WordReading>();
  const unknown = new Set<string>();
  const invalidPronunciations = new Set<string>();
  let anyStressSupplied = overrides.size > 0;

  const readingFor = (word: string): WordReading => {
    const cached = readingCache.get(word);
    if (cached !== undefined) return cached;
    let reading: WordReading;
    const override = overrides.get(word);
    if (override !== undefined) {
      reading = {
        syllables: override.length,
        pattern: override,
        source: "word-override",
        alternatePatterns: [],
      };
    } else {
      const raw =
        input.pronunciationProvider?.(word) ?? input.pronunciations?.[word];
      const raws =
        raw === undefined ? [] : typeof raw === "string" ? [raw] : raw;
      const patterns: string[] = [];
      for (const entry of raws) {
        const pron = parsePronunciation(entry);
        if (!pron) {
          invalidPronunciations.add(word);
          continue;
        }
        if (!patterns.includes(pron.stress)) patterns.push(pron.stress);
      }
      if (patterns.length > 0) {
        anyStressSupplied = true;
        reading = {
          syllables: patterns[0].length,
          pattern: patterns[0],
          source: "pronunciation",
          alternatePatterns: patterns.slice(1),
        };
      } else {
        unknown.add(word);
        const syllables = estimateSyllables(word);
        reading = {
          syllables,
          pattern: "?".repeat(syllables),
          source: "unknown",
          alternatePatterns: [],
        };
      }
    }
    readingCache.set(word, reading);
    return reading;
  };

  const invalidLinePatternIndexes: number[] = [];
  let inferredStanza = 0;
  let previousBlank = false;

  const lines: ParsedLine[] = input.lines.map((entry, lineIndex) => {
    const line: ProsodyDepthLineInput =
      typeof entry === "string" ? { text: entry } : entry;
    const tokens: ParsedToken[] = [];
    for (const match of line.text.matchAll(TOKEN_PATTERN)) {
      const word = normalizeWord(match[0]);
      if (!/[a-zà-öø-ÿ]/.test(word)) continue;
      const reading = readingFor(word);
      tokens.push({
        wordIndex: tokens.length,
        word,
        text: match[0],
        start: match.index,
        end: match.index + match[0].length,
        syllables: reading.syllables,
        pattern: reading.pattern,
        source: reading.source,
        alternatePatterns: reading.alternatePatterns,
      });
    }
    const blank = tokens.length === 0;
    if (blank && !previousBlank && lineIndex > 0) inferredStanza += 1;
    previousBlank = blank;

    let linePattern: string | null = null;
    const supplied = input.lineStressPatterns?.[lineIndex];
    if (supplied !== undefined && supplied !== null && supplied !== "") {
      if (typeof supplied === "string" && STRESS_PATTERN.test(supplied)) {
        linePattern = supplied;
        anyStressSupplied = true;
      } else {
        invalidLinePatternIndexes.push(lineIndex);
      }
    }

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
      tokens,
      linePattern,
    };
  });

  return {
    lines,
    unknownWords: [...unknown].sort(),
    invalidPronunciationWords: [...invalidPronunciations].sort(),
    invalidWordOverrides: invalidWordOverrides.sort(),
    invalidLinePatternIndexes,
    anyStressSupplied,
  };
}

function stressCoverageNotes(parsed: ParsedInput): string[] {
  const notes: string[] = [];
  if (!parsed.anyStressSupplied && parsed.unknownWords.length > 0) {
    notes.push(
      "No pronunciations or stress patterns were supplied, so every syllable's stress reads as unknown (\"?\"); syllable counts are spelling estimates and no meter is named.",
    );
  } else if (parsed.unknownWords.length > 0) {
    notes.push(
      `${parsed.unknownWords.length} distinct word${parsed.unknownWords.length === 1 ? "" : "s"} had no supplied pronunciation or override; those syllables read as unknown (\"?\") with estimated counts, and their lines get no meter name.`,
    );
  }
  if (parsed.invalidPronunciationWords.length > 0) {
    notes.push(
      `Pronunciations supplied for ${parsed.invalidPronunciationWords.join(", ")} did not parse as ARPABET and were set aside rather than guessed at.`,
    );
  }
  if (parsed.invalidWordOverrides.length > 0) {
    notes.push(
      `Stress overrides for ${parsed.invalidWordOverrides.join(", ")} were not plain 0/1/2 digit patterns and were set aside.`,
    );
  }
  if (parsed.invalidLinePatternIndexes.length > 0) {
    notes.push(
      `Supplied line stress patterns for line${parsed.invalidLinePatternIndexes.length === 1 ? "" : "s"} ${parsed.invalidLinePatternIndexes.map((i) => i + 1).join(", ")} were not plain 0/1/2 digit patterns and were set aside.`,
    );
  }
  return notes;
}

/* ------------------------------------------------------------------ */
/* 1. Stress patterns                                                  */
/* ------------------------------------------------------------------ */

export interface ProsodyWordStress {
  wordIndex: number;
  /** Normalized word. */
  word: string;
  /** Original text slice. */
  text: string;
  start: number;
  end: number;
  syllables: number;
  /** Stress digits, or "?" per estimated syllable when unknown. */
  pattern: string;
  source: ProsodyWordStressSource;
  /** True when the syllable count is a spelling estimate. */
  estimated: boolean;
  /** Other supplied pronunciations' patterns, when they differ. */
  alternatePatterns: readonly string[];
  /** Grammatical word that usually sits light in performance. */
  isFunctionWord: boolean;
}

export type ProsodySyllableWeight =
  | "strong"
  | "unstressed"
  | "unknown"
  | "none";

/** Traditional closing terms, used descriptively. */
export type ProsodyClosingKind =
  | "masculine-ending"
  | "feminine-ending"
  | "unknown"
  | "none";

export interface ProsodyStressRun {
  /** 0-based syllable index where the run starts. */
  startSyllable: number;
  length: number;
  pattern: string;
}

export interface ProsodyLineStress {
  lineIndex: number;
  text: string;
  blank: boolean;
  voice: string | null;
  section: string | null;
  stanzaIndex: number;
  words: readonly ProsodyWordStress[];
  /**
   * Line pattern: 0 unstressed, 1 primary, 2 secondary,
   * "?" unknown syllable. Empty for a blank line.
   */
  pattern: string;
  /** Pattern with secondary stress read as strong (2 -> 1). */
  binaryPattern: string;
  /** Scansion marks: ˘ unstressed, ´ primary, ` secondary, ? unknown. */
  marks: string;
  patternSource: "words" | "line-override" | "blank";
  syllableCount: number;
  knownSyllables: number;
  unknownSyllables: number;
  /** knownSyllables / syllableCount; 0 for a blank line. */
  coverage: number;
  /** True when every syllable's stress is known. */
  complete: boolean;
  /** True when any syllable count or stress rests on an estimate. */
  estimated: boolean;
  primaryCount: number;
  secondaryCount: number;
  unstressedCount: number;
  strongCount: number;
  /** Strong share of known syllables; null when none are known. */
  strongShareOfKnown: number | null;
  opening: ProsodySyllableWeight;
  closing: ProsodySyllableWeight;
  closingKind: ProsodyClosingKind;
  /** Runs of 2+ strong syllables standing next to each other. */
  clashes: readonly ProsodyStressRun[];
  /** Runs of 3+ unstressed syllables between beats. */
  lapses: readonly ProsodyStressRun[];
  longestStrongRun: number;
  longestUnstressedRun: number;
  /**
   * Closest named meters, only for a complete pattern of 4+
   * syllables; empty otherwise. Descriptive fit, not a grade.
   */
  meterCandidates: readonly MeterCandidate[];
  /** Descriptive reading; names the shape, never grades it. */
  label: string;
}

export interface ProsodyStressPatternGroup {
  pattern: string;
  binaryPattern: string;
  lineIndexes: readonly number[];
  count: number;
  /** Share of complete-pattern written lines carrying this pattern. */
  shareOfCompleteLines: number;
  label: string;
}

export interface ProsodyStressResult {
  lines: readonly ProsodyLineStress[];
  writtenLineCount: number;
  completeLineCount: number;
  incompleteLineCount: number;
  totalSyllables: number;
  knownSyllables: number;
  unknownSyllables: number;
  /** knownSyllables / totalSyllables; 0 when there are none. */
  coverage: number;
  unknownWords: readonly string[];
  primaryCount: number;
  secondaryCount: number;
  unstressedCount: number;
  strongCount: number;
  strongShareOfKnown: number | null;
  meanSyllablesPerWrittenLine: number | null;
  syllableCountRange: { min: number; max: number } | null;
  /** Distinct complete patterns observed, recurring or not. */
  distinctCompletePatternCount: number;
  /** Complete patterns carried by 2+ lines, first-appearance order. */
  recurringPatterns: readonly ProsodyStressPatternGroup[];
  clashCount: number;
  lapseCount: number;
  linesWithClash: number;
  linesWithLapse: number;
  estimated: boolean;
  notes: readonly string[];
}

function marksFor(pattern: string): string {
  return [...pattern]
    .map((d) => (d === "1" ? "´" : d === "2" ? "`" : d === "0" ? "˘" : "?"))
    .join(" ");
}

function weightOf(digit: string | undefined): ProsodySyllableWeight {
  if (digit === undefined) return "none";
  if (digit === "1" || digit === "2") return "strong";
  if (digit === "0") return "unstressed";
  return "unknown";
}

function runsOf(
  pattern: string,
  matches: (digit: string) => boolean,
  minLength: number,
): { runs: ProsodyStressRun[]; longest: number } {
  const runs: ProsodyStressRun[] = [];
  let longest = 0;
  let start = -1;
  for (let i = 0; i <= pattern.length; i++) {
    const inside = i < pattern.length && matches(pattern[i]);
    if (inside && start < 0) start = i;
    if (!inside && start >= 0) {
      const length = i - start;
      if (length > longest) longest = length;
      if (length >= minLength) {
        runs.push({
          startSyllable: start,
          length,
          pattern: pattern.slice(start, i),
        });
      }
      start = -1;
    }
  }
  return { runs, longest };
}

function stressPatterns(parsed: ParsedInput): ProsodyStressResult {
  const notes: string[] = [...stressCoverageNotes(parsed)];
  let overrideMismatchLines = 0;

  const lines: ProsodyLineStress[] = parsed.lines.map((line) => {
    const words: ProsodyWordStress[] = line.tokens.map((token) => ({
      wordIndex: token.wordIndex,
      word: token.word,
      text: token.text,
      start: token.start,
      end: token.end,
      syllables: token.syllables,
      pattern: token.pattern,
      source: token.source,
      estimated: token.source === "unknown",
      alternatePatterns: token.alternatePatterns,
      isFunctionWord: FUNCTION_WORDS.has(token.word),
    }));

    if (line.blank) {
      return {
        lineIndex: line.lineIndex,
        text: line.text,
        blank: true,
        voice: line.voice,
        section: line.section,
        stanzaIndex: line.stanzaIndex,
        words,
        pattern: "",
        binaryPattern: "",
        marks: "",
        patternSource: "blank" as const,
        syllableCount: 0,
        knownSyllables: 0,
        unknownSyllables: 0,
        coverage: 0,
        complete: false,
        estimated: false,
        primaryCount: 0,
        secondaryCount: 0,
        unstressedCount: 0,
        strongCount: 0,
        strongShareOfKnown: null,
        opening: "none" as const,
        closing: "none" as const,
        closingKind: "none" as const,
        clashes: [],
        lapses: [],
        longestStrongRun: 0,
        longestUnstressedRun: 0,
        meterCandidates: [],
        label: `Line ${line.lineIndex + 1} is blank (stanza space).`,
      };
    }

    const wordPattern = line.tokens.map((t) => t.pattern).join("");
    const pattern = line.linePattern ?? wordPattern;
    if (
      line.linePattern !== null &&
      line.linePattern.length !== wordPattern.length
    ) {
      overrideMismatchLines += 1;
    }
    const syllableCount = pattern.length;
    const unknownSyllables = [...pattern].filter((d) => d === "?").length;
    const knownSyllables = syllableCount - unknownSyllables;
    const primaryCount = [...pattern].filter((d) => d === "1").length;
    const secondaryCount = [...pattern].filter((d) => d === "2").length;
    const unstressedCount = [...pattern].filter((d) => d === "0").length;
    const strongCount = primaryCount + secondaryCount;
    const complete = unknownSyllables === 0 && syllableCount > 0;
    const clashReading = runsOf(pattern, (d) => d === "1" || d === "2", 2);
    const lapseReading = runsOf(pattern, (d) => d === "0", 3);
    const closing = weightOf(pattern[pattern.length - 1]);
    const meterCandidates =
      complete && syllableCount >= 4
        ? identifyMeter(pattern).slice(0, 3)
        : [];

    const labelParts = [
      `Line ${line.lineIndex + 1}: pattern ${pattern} (${marksFor(pattern)}), ${syllableCount} syllable${syllableCount === 1 ? "" : "s"}`,
      complete
        ? "stress known for every syllable"
        : `stress known for ${knownSyllables} of ${syllableCount} syllables, the rest unknown`,
    ];
    if (meterCandidates.length > 0) {
      labelParts.push(`closest named shape ${meterCandidates[0].label}`);
    }
    if (clashReading.runs.length > 0) {
      labelParts.push(
        `${clashReading.runs.length} stress clash${clashReading.runs.length === 1 ? "" : "es"}`,
      );
    }
    if (lapseReading.runs.length > 0) {
      labelParts.push(
        `${lapseReading.runs.length} unstressed stretch${lapseReading.runs.length === 1 ? "" : "es"} of 3+ syllables`,
      );
    }

    return {
      lineIndex: line.lineIndex,
      text: line.text,
      blank: false,
      voice: line.voice,
      section: line.section,
      stanzaIndex: line.stanzaIndex,
      words,
      pattern,
      binaryPattern: pattern.replace(/2/g, "1"),
      marks: marksFor(pattern),
      patternSource:
        line.linePattern !== null ? ("line-override" as const) : ("words" as const),
      syllableCount,
      knownSyllables,
      unknownSyllables,
      coverage: syllableCount === 0 ? 0 : knownSyllables / syllableCount,
      complete,
      estimated:
        line.linePattern === null &&
        line.tokens.some((t) => t.source === "unknown"),
      primaryCount,
      secondaryCount,
      unstressedCount,
      strongCount,
      strongShareOfKnown:
        knownSyllables === 0 ? null : strongCount / knownSyllables,
      opening: weightOf(pattern[0]),
      closing,
      closingKind:
        closing === "strong"
          ? ("masculine-ending" as const)
          : closing === "unstressed"
            ? ("feminine-ending" as const)
            : closing === "unknown"
              ? ("unknown" as const)
              : ("none" as const),
      clashes: clashReading.runs,
      lapses: lapseReading.runs,
      longestStrongRun: clashReading.longest,
      longestUnstressedRun: lapseReading.longest,
      meterCandidates,
      label: `${labelParts.join("; ")}.`,
    };
  });

  if (overrideMismatchLines > 0) {
    notes.push(
      `A supplied line pattern's syllable count differed from the word-by-word count on ${overrideMismatchLines} line${overrideMismatchLines === 1 ? "" : "s"}; the supplied pattern was read as given.`,
    );
  }

  const written = lines.filter((line) => !line.blank);
  const completeLines = written.filter((line) => line.complete);
  const totalSyllables = written.reduce((sum, l) => sum + l.syllableCount, 0);
  const knownSyllables = written.reduce((sum, l) => sum + l.knownSyllables, 0);
  const strongCount = written.reduce((sum, l) => sum + l.strongCount, 0);

  const patternGroups = new Map<string, number[]>();
  for (const line of completeLines) {
    const group = patternGroups.get(line.pattern);
    if (group) group.push(line.lineIndex);
    else patternGroups.set(line.pattern, [line.lineIndex]);
  }
  const recurringPatterns: ProsodyStressPatternGroup[] = [
    ...patternGroups.entries(),
  ]
    .filter(([, indexes]) => indexes.length >= 2)
    .map(([pattern, lineIndexes]) => ({
      pattern,
      binaryPattern: pattern.replace(/2/g, "1"),
      lineIndexes,
      count: lineIndexes.length,
      shareOfCompleteLines:
        completeLines.length === 0
          ? 0
          : lineIndexes.length / completeLines.length,
      label: `Pattern ${pattern} (${marksFor(pattern)}) returns on lines ${lineIndexes.map((i) => i + 1).join(", ")}.`,
    }));

  if (written.length > 0 && completeLines.length === 0) {
    notes.push(
      "No written line has a fully known stress pattern, so recurring-pattern and meter readings have nothing complete to compare.",
    );
  }
  if (written.length === 0) {
    notes.push("No written lines were supplied, so stress patterns have nothing to read.");
  }

  return {
    lines,
    writtenLineCount: written.length,
    completeLineCount: completeLines.length,
    incompleteLineCount: written.length - completeLines.length,
    totalSyllables,
    knownSyllables,
    unknownSyllables: totalSyllables - knownSyllables,
    coverage: totalSyllables === 0 ? 0 : knownSyllables / totalSyllables,
    unknownWords: parsed.unknownWords,
    primaryCount: written.reduce((sum, l) => sum + l.primaryCount, 0),
    secondaryCount: written.reduce((sum, l) => sum + l.secondaryCount, 0),
    unstressedCount: written.reduce((sum, l) => sum + l.unstressedCount, 0),
    strongCount,
    strongShareOfKnown:
      knownSyllables === 0 ? null : strongCount / knownSyllables,
    meanSyllablesPerWrittenLine:
      written.length === 0 ? null : totalSyllables / written.length,
    syllableCountRange:
      written.length === 0
        ? null
        : {
            min: Math.min(...written.map((l) => l.syllableCount)),
            max: Math.max(...written.map((l) => l.syllableCount)),
          },
    distinctCompletePatternCount: patternGroups.size,
    recurringPatterns,
    clashCount: written.reduce((sum, l) => sum + l.clashes.length, 0),
    lapseCount: written.reduce((sum, l) => sum + l.lapses.length, 0),
    linesWithClash: written.filter((l) => l.clashes.length > 0).length,
    linesWithLapse: written.filter((l) => l.lapses.length > 0).length,
    estimated: written.some((l) => l.estimated),
    notes,
  };
}

/** Stress pattern of every line, from supplied pronunciations/overrides. */
export function analyzeStressPatterns(
  input: ProsodyDepthInput,
): ProsodyStressResult {
  return stressPatterns(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* 2. Caesura                                                          */
/* ------------------------------------------------------------------ */

export type ProsodyCaesuraKind =
  | "comma"
  | "semicolon"
  | "colon"
  | "dash"
  | "ellipsis"
  | "sentence-break"
  | "parenthetical-open"
  | "parenthetical-close"
  | "slash";

export type ProsodyCaesuraStrength = "light" | "strong";
export type ProsodyCaesuraPlacement = "early" | "medial" | "late";

export interface ProsodyCaesura {
  lineIndex: number;
  /** Character offset of the punctuation within the line as supplied. */
  offset: number;
  punctuation: string;
  kind: ProsodyCaesuraKind;
  strength: ProsodyCaesuraStrength;
  wordsBefore: number;
  wordsAfter: number;
  syllablesBefore: number;
  syllablesAfter: number;
  totalSyllables: number;
  /** Position through the line by syllables, 0-1. */
  fraction: number;
  placement: ProsodyCaesuraPlacement;
  /** |fraction - 0.5|; 0 is dead center of the line. */
  distanceFromMidpoint: number;
  beforeText: string;
  afterText: string;
  /** True when syllable placement rests on estimated counts. */
  estimated: boolean;
  label: string;
}

export interface ProsodyCaesuraResult {
  caesurae: readonly ProsodyCaesura[];
  totalCount: number;
  linesWithCaesura: number;
  writtenLineCount: number;
  perWrittenLine: number;
  countsByKind: Readonly<Record<ProsodyCaesuraKind, number>>;
  countsByStrength: Readonly<Record<ProsodyCaesuraStrength, number>>;
  countsByPlacement: Readonly<Record<ProsodyCaesuraPlacement, number>>;
  meanFraction: number | null;
  estimated: boolean;
  notes: readonly string[];
}

const CAESURA_KINDS: readonly ProsodyCaesuraKind[] = [
  "comma",
  "semicolon",
  "colon",
  "dash",
  "ellipsis",
  "sentence-break",
  "parenthetical-open",
  "parenthetical-close",
  "slash",
];

/** Abbreviations whose period is not a sentence break. */
const ABBREVIATIONS: ReadonlySet<string> = new Set([
  "mr", "mrs", "ms", "dr", "st", "vs", "etc", "jr", "sr", "prof",
  "sgt", "capt", "lt", "gen", "fig", "no",
]);

interface CaesuraMark {
  offset: number;
  punctuation: string;
  kind: ProsodyCaesuraKind;
  strength: ProsodyCaesuraStrength;
}

function caesuraMarks(line: ParsedLine): CaesuraMark[] {
  const text = line.text;
  const marks: CaesuraMark[] = [];
  // One pass, longest spellings first: "..." and "--" are single
  // pauses; a spaced hyphen or slash is a written breath mark.
  const pattern = /\.\.\.|…|--|—|–|[,;:()!?]|\.(?=\s|["'”’)]|$)| - | \/ /gu;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    const raw = match[0];
    const offset = match.index + (raw.startsWith(" ") ? 1 : 0);
    const punctuation = raw.trim();
    const before = text[offset - 1] ?? "";
    const after = text[offset + punctuation.length] ?? "";

    let kind: ProsodyCaesuraKind;
    let strength: ProsodyCaesuraStrength;
    switch (punctuation) {
      case ",":
        if (/\d/.test(before) && /\d/.test(after)) continue; // 1,000
        kind = "comma";
        strength = "light";
        break;
      case ";":
        kind = "semicolon";
        strength = "strong";
        break;
      case ":":
        if (/\d/.test(before) && /\d/.test(after)) continue; // 3:30
        if (after === "/") continue; // a URL scheme, not a pause
        kind = "colon";
        strength = "strong";
        break;
      case "—":
      case "--":
        kind = "dash";
        strength = "strong";
        break;
      case "–":
      case "-":
        kind = "dash";
        strength = "light";
        break;
      case "...":
      case "…":
        kind = "ellipsis";
        strength = "strong";
        break;
      case "(":
        kind = "parenthetical-open";
        strength = "light";
        break;
      case ")":
        kind = "parenthetical-close";
        strength = "light";
        break;
      case "/":
        kind = "slash";
        strength = "strong";
        break;
      default: {
        // ".", "!", "?" inside the line: a sentence break, unless
        // the period closes an abbreviation or a single initial.
        if (punctuation === ".") {
          const wordBefore = /([A-Za-z]+)$/.exec(text.slice(0, offset));
          const stem = wordBefore ? wordBefore[1].toLowerCase() : "";
          if (stem.length === 1 || ABBREVIATIONS.has(stem)) continue;
        }
        kind = "sentence-break";
        strength = "strong";
      }
    }
    marks.push({ offset, punctuation, kind, strength });
  }
  return marks;
}

function caesurae(parsed: ParsedInput): ProsodyCaesuraResult {
  const found: ProsodyCaesura[] = [];
  const countsByKind = Object.fromEntries(
    CAESURA_KINDS.map((kind) => [kind, 0]),
  ) as Record<ProsodyCaesuraKind, number>;
  const countsByStrength: Record<ProsodyCaesuraStrength, number> = {
    light: 0,
    strong: 0,
  };
  const countsByPlacement: Record<ProsodyCaesuraPlacement, number> = {
    early: 0,
    medial: 0,
    late: 0,
  };
  let writtenLineCount = 0;

  for (const line of parsed.lines) {
    if (line.blank) continue;
    writtenLineCount += 1;
    const totalSyllables = line.tokens.reduce(
      (sum, t) => sum + t.syllables,
      0,
    );
    const estimated = line.tokens.some((t) => t.source === "unknown");
    // Marks arrive in offset order; walk the tokens once alongside.
    let tokenCursor = 0;
    let syllablesBeforeCursor = 0;
    for (const mark of caesuraMarks(line)) {
      while (
        tokenCursor < line.tokens.length &&
        line.tokens[tokenCursor].end <= mark.offset
      ) {
        syllablesBeforeCursor += line.tokens[tokenCursor].syllables;
        tokenCursor += 1;
      }
      const wordsBefore = tokenCursor;
      const wordsAfter = line.tokens.length - wordsBefore;
      // Line-final punctuation belongs to the ending; a mark before
      // the first word only pauses when it opens a parenthesis.
      if (wordsAfter === 0) continue;
      if (wordsBefore === 0 && mark.kind !== "parenthetical-open") continue;
      const syllablesBefore = syllablesBeforeCursor;
      const fraction =
        totalSyllables === 0 ? 0 : syllablesBefore / totalSyllables;
      const placement: ProsodyCaesuraPlacement =
        fraction < 1 / 3 ? "early" : fraction > 2 / 3 ? "late" : "medial";
      countsByKind[mark.kind] += 1;
      countsByStrength[mark.strength] += 1;
      countsByPlacement[placement] += 1;
      found.push({
        lineIndex: line.lineIndex,
        offset: mark.offset,
        punctuation: mark.punctuation,
        kind: mark.kind,
        strength: mark.strength,
        wordsBefore,
        wordsAfter,
        syllablesBefore,
        syllablesAfter: Math.max(0, totalSyllables - syllablesBefore),
        totalSyllables,
        fraction,
        placement,
        distanceFromMidpoint: Math.abs(fraction - 0.5),
        beforeText: line.text.slice(0, mark.offset).trim(),
        afterText: line.text
          .slice(mark.offset + mark.punctuation.length)
          .trim(),
        estimated,
        label:
          `Line ${line.lineIndex + 1}: ${mark.strength} pause ("${mark.punctuation}") ` +
          `${placement} in the line, after ${syllablesBefore} of ${totalSyllables} syllables` +
          (estimated ? " (syllable counts estimated)" : "") +
          ".",
      });
    }
  }

  const linesWithCaesura = new Set(found.map((c) => c.lineIndex)).size;
  const notes: string[] = [
    "Only punctuated pauses are read as caesurae; a breath pause carried by syntax or performance alone leaves no mark here.",
  ];
  if (writtenLineCount > 0 && found.length === 0) {
    notes.push(
      "No internal punctuation pauses were observed; line-final punctuation is described by the enjambment reading instead.",
    );
  }
  if (writtenLineCount === 0) {
    notes.push("No written lines were supplied, so caesurae have nothing to read.");
  }

  return {
    caesurae: found,
    totalCount: found.length,
    linesWithCaesura,
    writtenLineCount,
    perWrittenLine:
      writtenLineCount === 0 ? 0 : found.length / writtenLineCount,
    countsByKind,
    countsByStrength,
    countsByPlacement,
    meanFraction:
      found.length === 0
        ? null
        : found.reduce((sum, c) => sum + c.fraction, 0) / found.length,
    estimated: found.some((c) => c.estimated),
    notes,
  };
}

/** Punctuated internal pauses (caesurae) across the input lines. */
export function analyzeCaesurae(
  input: ProsodyDepthInput,
): ProsodyCaesuraResult {
  return caesurae(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* 3. Enjambment                                                       */
/* ------------------------------------------------------------------ */

export type ProsodyLineEndingKind =
  | "end-stopped"
  | "paused"
  | "enjambed"
  | "strongly-enjambed"
  | "stanza-break"
  | "poem-close"
  | "blank";

export type ProsodyEndingSignal =
  | "terminal-punctuation"
  | "pause-punctuation"
  | "no-terminal-punctuation"
  | "hyphen-split"
  | "run-on-end-word"
  | "lowercase-continuation"
  | "conjunction-opening"
  | "preposition-opening"
  | "slash-continuation"
  | "stanza-boundary"
  | "final-line";

export interface ProsodyLineEnding {
  lineIndex: number;
  /** Next written line, or null at the poem's close / on blank lines. */
  nextLineIndex: number | null;
  kind: ProsodyLineEndingKind;
  /** Trailing punctuation, after closing quotes/brackets; "" if none. */
  punctuation: string;
  endWord: string | null;
  nextStartWord: string | null;
  signals: readonly ProsodyEndingSignal[];
  /** Why it was read this way, in plain language. */
  reasons: readonly string[];
  crossesStanza: boolean;
  /** True when the sentence visibly continues past the break. */
  runsOn: boolean;
  label: string;
}

export interface ProsodyEnjambmentRun {
  startLineIndex: number;
  endLineIndex: number;
  /** Consecutive enjambed/strongly-enjambed endings in the run. */
  length: number;
  label: string;
}

export interface ProsodyEnjambmentResult {
  endings: readonly ProsodyLineEnding[];
  countsByKind: Readonly<Record<ProsodyLineEndingKind, number>>;
  writtenLineCount: number;
  /** Written lines that have a next written line (share denominator). */
  linesWithNextWrittenLine: number;
  enjambedCount: number;
  stronglyEnjambedCount: number;
  pausedCount: number;
  endStoppedCount: number;
  stanzaBreakCount: number;
  /** (enjambed + strongly enjambed) / linesWithNextWrittenLine. */
  enjambmentShare: number;
  /**
   * Endings where the sentence continues (enjambed, paused, or
   * stanza break) / linesWithNextWrittenLine.
   */
  continuationShare: number;
  /** Runs of 2+ consecutive run-on endings, in reading order. */
  runs: readonly ProsodyEnjambmentRun[];
  longestRun: number;
  notes: readonly string[];
}

const ENDING_KINDS: readonly ProsodyLineEndingKind[] = [
  "end-stopped",
  "paused",
  "enjambed",
  "strongly-enjambed",
  "stanza-break",
  "poem-close",
  "blank",
];

function trailingPunctuation(text: string): string {
  const stripped = text.trim().replace(/["'’”)\]]+$/u, "");
  const match = /(\.\.\.|…|--|—|–|[.!?;:,\-/])$/u.exec(stripped);
  return match ? match[1] : "";
}

function enjambment(parsed: ParsedInput): ProsodyEnjambmentResult {
  const written = parsed.lines.filter((line) => !line.blank);
  const nextWritten = new Map<number, ParsedLine>();
  const blankBetween = new Map<number, boolean>();
  written.forEach((line, i) => {
    const next = written[i + 1];
    if (!next) return;
    nextWritten.set(line.lineIndex, next);
    blankBetween.set(
      line.lineIndex,
      parsed.lines
        .slice(line.lineIndex + 1, next.lineIndex)
        .some((between) => between.blank),
    );
  });

  const endings: ProsodyLineEnding[] = parsed.lines.map((line) => {
    if (line.blank) {
      return {
        lineIndex: line.lineIndex,
        nextLineIndex: null,
        kind: "blank" as const,
        punctuation: "",
        endWord: null,
        nextStartWord: null,
        signals: [],
        reasons: ["blank line (stanza space)"],
        crossesStanza: false,
        runsOn: false,
        label: `Line ${line.lineIndex + 1} is blank (stanza space).`,
      };
    }

    const next = nextWritten.get(line.lineIndex) ?? null;
    const punctuation = trailingPunctuation(line.text);
    const endToken = line.tokens[line.tokens.length - 1];
    const endWord = endToken ? endToken.word : null;
    const nextToken = next?.tokens[0];
    const nextStartWord = nextToken ? nextToken.word : null;
    const crossesStanza =
      next !== null &&
      (blankBetween.get(line.lineIndex) === true ||
        next.stanzaIndex !== line.stanzaIndex);

    const signals: ProsodyEndingSignal[] = [];
    const reasons: string[] = [];
    let kind: ProsodyLineEndingKind;
    let runsOn = false;

    if (next === null) {
      kind = "poem-close";
      signals.push("final-line");
      reasons.push(
        punctuation
          ? `last written line, closing on "${punctuation}"`
          : "last written line, with no closing punctuation",
      );
    } else if (/^[.!?]$/.test(punctuation)) {
      kind = "end-stopped";
      signals.push("terminal-punctuation");
      reasons.push(`closes with "${punctuation}" before the next line`);
      if (crossesStanza) {
        signals.push("stanza-boundary");
        reasons.push("the sentence closes as the stanza turns");
      }
    } else if (crossesStanza) {
      kind = "stanza-break";
      runsOn = true;
      signals.push("stanza-boundary");
      reasons.push(
        punctuation
          ? `stanza ends on "${punctuation}" without closing the sentence`
          : "stanza ends with no closing punctuation, and the sentence carries into the next stanza",
      );
    } else if (
      punctuation === "," ||
      punctuation === ";" ||
      punctuation === ":" ||
      punctuation === "—" ||
      punctuation === "–" ||
      punctuation === "--" ||
      punctuation === "..." ||
      punctuation === "…" ||
      // A spaced trailing hyphen is a written dash pause; only a
      // hyphen attached to the end word splits that word.
      (punctuation === "-" && /\s-$/.test(line.text.trim()))
    ) {
      kind = "paused";
      runsOn = true;
      signals.push("pause-punctuation");
      reasons.push(
        `"${punctuation}" pauses the line while the sentence continues into line ${next.lineIndex + 1}`,
      );
    } else {
      // No pause punctuation: word shape decides how hard the line
      // pulls into the next one.
      signals.push("no-terminal-punctuation");
      let strong = false;
      if (punctuation === "/") {
        strong = true;
        signals.push("slash-continuation");
        reasons.push("a slash marks the sentence as running on");
      } else if (punctuation === "-") {
        strong = true;
        signals.push("hyphen-split");
        reasons.push("a word is split by a hyphen across the break");
      }
      if (endWord !== null && RUN_ON_ENDINGS.has(endWord)) {
        strong = true;
        signals.push("run-on-end-word");
        reasons.push(
          `ends on "${endWord}", a word the sentence cannot rest on`,
        );
      }
      if (nextToken && /^[\p{Ll}]/u.test(nextToken.text)) {
        signals.push("lowercase-continuation");
        reasons.push("the next line continues in lowercase");
      }
      if (nextStartWord !== null && CONJUNCTION_OPENINGS.has(nextStartWord)) {
        signals.push("conjunction-opening");
        reasons.push(`the next line opens on "${nextStartWord}"`);
      } else if (
        nextStartWord !== null &&
        PREPOSITION_OPENINGS.has(nextStartWord)
      ) {
        signals.push("preposition-opening");
        reasons.push(`the next line opens on "${nextStartWord}"`);
      }
      if (reasons.length === 0) {
        reasons.push(
          "no closing punctuation; the sentence carries over the break",
        );
      }
      kind = strong ? "strongly-enjambed" : "enjambed";
      runsOn = true;
    }

    const kindText: Record<ProsodyLineEndingKind, string> = {
      "end-stopped": "end-stopped",
      paused: "paused, sentence continuing",
      enjambed: "enjambed (run-on)",
      "strongly-enjambed": "strongly enjambed (run-on)",
      "stanza-break": "stanza break, sentence continuing",
      "poem-close": "poem close",
      blank: "blank",
    };
    return {
      lineIndex: line.lineIndex,
      nextLineIndex: next ? next.lineIndex : null,
      kind,
      punctuation,
      endWord,
      nextStartWord,
      signals,
      reasons,
      crossesStanza,
      runsOn,
      label: `Line ${line.lineIndex + 1} ends ${kindText[kind]}: ${reasons.join("; ")}.`,
    };
  });

  const countsByKind = Object.fromEntries(
    ENDING_KINDS.map((kind) => [kind, 0]),
  ) as Record<ProsodyLineEndingKind, number>;
  for (const ending of endings) countsByKind[ending.kind] += 1;

  const linesWithNextWrittenLine = Math.max(0, written.length - 1);
  const enjambedCount =
    countsByKind.enjambed + countsByKind["strongly-enjambed"];
  const continuationCount =
    enjambedCount + countsByKind.paused + countsByKind["stanza-break"];

  // Runs of consecutive run-on endings with no blank line or stanza
  // turn between them.
  const runs: ProsodyEnjambmentRun[] = [];
  let runStart: ProsodyLineEnding | null = null;
  let runEnd: ProsodyLineEnding | null = null;
  let runLength = 0;
  const flushRun = () => {
    if (runStart && runEnd && runLength >= 2) {
      runs.push({
        startLineIndex: runStart.lineIndex,
        endLineIndex: runEnd.lineIndex,
        length: runLength,
        label: `Lines ${runStart.lineIndex + 1}-${runEnd.lineIndex + 1} run on for ${runLength} consecutive endings.`,
      });
    }
    runStart = null;
    runEnd = null;
    runLength = 0;
  };
  for (const ending of endings) {
    const isRunOnEnding =
      ending.kind === "enjambed" || ending.kind === "strongly-enjambed";
    const continuesRun =
      isRunOnEnding &&
      runEnd !== null &&
      runEnd.nextLineIndex === ending.lineIndex &&
      !runEnd.crossesStanza;
    if (continuesRun) {
      runEnd = ending;
      runLength += 1;
    } else {
      flushRun();
      if (isRunOnEnding) {
        runStart = ending;
        runEnd = ending;
        runLength = 1;
      }
    }
  }
  flushRun();

  const notes: string[] = [
    "Endings are read from punctuation and word shape, not a syntax parse; each ending's reasons name the signals used.",
    "Shares are taken over written lines that have a next written line, so the poem's final line is in neither share.",
  ];
  if (written.length === 0) {
    notes.push("No written lines were supplied, so line endings have nothing to read.");
  }

  return {
    endings,
    countsByKind,
    writtenLineCount: written.length,
    linesWithNextWrittenLine,
    enjambedCount,
    stronglyEnjambedCount: countsByKind["strongly-enjambed"],
    pausedCount: countsByKind.paused,
    endStoppedCount: countsByKind["end-stopped"],
    stanzaBreakCount: countsByKind["stanza-break"],
    enjambmentShare:
      linesWithNextWrittenLine === 0
        ? 0
        : enjambedCount / linesWithNextWrittenLine,
    continuationShare:
      linesWithNextWrittenLine === 0
        ? 0
        : continuationCount / linesWithNextWrittenLine,
    runs,
    longestRun:
      runs.length === 0 ? (enjambedCount > 0 ? 1 : 0) : Math.max(...runs.map((r) => r.length)),
    notes,
  };
}

/** How each line ending meets the next written line. */
export function analyzeEnjambment(
  input: ProsodyDepthInput,
): ProsodyEnjambmentResult {
  return enjambment(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Combined analysis                                                   */
/* ------------------------------------------------------------------ */

export interface ProsodyDepthAnalysis {
  version: string;
  stress: ProsodyStressResult;
  caesura: ProsodyCaesuraResult;
  enjambment: ProsodyEnjambmentResult;
  /** True when any figure rests on estimated syllable counts. */
  estimated: boolean;
  /** Descriptive summary lines; contains no grade language. */
  summary: readonly string[];
  assumptions: readonly string[];
  notes: readonly string[];
}

const ASSUMPTIONS: readonly string[] = [
  "Stress is read only from supplied pronunciations, word overrides, or line patterns; it is never guessed from spelling, and unknown syllables stay marked unknown.",
  "Dictionary stress is citation stress: function words often reduce in a spoken line and a performer can lean elsewhere, so patterns describe the words as listed, not one performance.",
  "Caesurae are punctuated pauses only; a pause carried by syntax or breath alone is not visible to this reading.",
  "Line endings are read from punctuation and word shape, not a syntax parse; the reasons on each ending name the signals, and the writer's reading of the sentence overrules them.",
  "Varieties of English and performance traditions realize stress differently; a pattern is described against the pronunciations supplied, never against a single prestige norm.",
];

/** All three readings over one shared parse of the input. */
export function analyzeProsodyDepth(
  input: ProsodyDepthInput,
): ProsodyDepthAnalysis {
  const parsed = parseInput(input);
  const stress = stressPatterns(parsed);
  const caesuraResult = caesurae(parsed);
  const enjambmentResult = enjambment(parsed);

  const summary: string[] = [];
  if (stress.writtenLineCount === 0) {
    summary.push(
      "No written lines yet. Stress patterns, internal pauses, and line endings will appear as lines arrive.",
    );
  } else {
    summary.push(
      stress.completeLineCount === stress.writtenLineCount
        ? `${stress.writtenLineCount} written line${stress.writtenLineCount === 1 ? "" : "s"}, every syllable's stress known (${stress.totalSyllables} syllables).`
        : `${stress.writtenLineCount} written line${stress.writtenLineCount === 1 ? "" : "s"}; stress is known for ${stress.knownSyllables} of ${stress.totalSyllables} syllables, and ${stress.completeLineCount} line${stress.completeLineCount === 1 ? " has" : "s have"} a fully known pattern.`,
    );
    if (stress.recurringPatterns.length > 0) {
      const top = stress.recurringPatterns.reduce((a, b) =>
        b.count > a.count ? b : a,
      );
      summary.push(
        `The pattern ${top.pattern} returns on ${top.count} lines; ${stress.distinctCompletePatternCount} distinct complete pattern${stress.distinctCompletePatternCount === 1 ? "" : "s"} appear in all.`,
      );
    } else if (stress.completeLineCount > 0) {
      summary.push(
        `No complete stress pattern repeats; ${stress.distinctCompletePatternCount} distinct pattern${stress.distinctCompletePatternCount === 1 ? "" : "s"} across ${stress.completeLineCount} fully known line${stress.completeLineCount === 1 ? "" : "s"}.`,
      );
    }
    if (stress.clashCount > 0 || stress.lapseCount > 0) {
      summary.push(
        `${stress.clashCount} stress clash${stress.clashCount === 1 ? "" : "es"} (strong syllables side by side) and ${stress.lapseCount} unstressed stretch${stress.lapseCount === 1 ? "" : "es"} of 3+ syllables shape the cadence.`,
      );
    }
    summary.push(
      caesuraResult.totalCount > 0
        ? `${caesuraResult.totalCount} punctuated internal pause${caesuraResult.totalCount === 1 ? "" : "s"} (caesurae) across ${caesuraResult.linesWithCaesura} line${caesuraResult.linesWithCaesura === 1 ? "" : "s"}: ${caesuraResult.countsByPlacement.early} early, ${caesuraResult.countsByPlacement.medial} medial, ${caesuraResult.countsByPlacement.late} late.`
        : "No punctuated internal pauses; each line's breath marks, if any, sit at its ending.",
    );
    if (enjambmentResult.linesWithNextWrittenLine > 0) {
      summary.push(
        `Of ${enjambmentResult.linesWithNextWrittenLine} line endings with a next line, ${enjambmentResult.enjambedCount} run on (enjambed), ${enjambmentResult.pausedCount} pause while the sentence continues, ${enjambmentResult.stanzaBreakCount} carry across a stanza break, and ${enjambmentResult.endStoppedCount} come to a full stop.`,
      );
    }
  }

  return {
    version: PROSODY_DEPTH_VERSION,
    stress,
    caesura: caesuraResult,
    enjambment: enjambmentResult,
    estimated: stress.estimated || caesuraResult.estimated,
    summary,
    assumptions: ASSUMPTIONS,
    notes: [
      ...stress.notes,
      ...caesuraResult.notes,
      ...enjambmentResult.notes,
    ],
  };
}
