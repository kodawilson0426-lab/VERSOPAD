// Rap depth analyzer (wave 7, lane 7; rap-flow descriptive profiles,
// plan B6 / M-L8 lineage).
//
// What this module describes, over lines that may carry a voice and a
// section label:
//   - multisyllabic chains: word and short-phrase occurrences sharing
//     a rhyme tail that spans two or more syllables ("better days" /
//     "letter phrase", "gravity" / "cavity");
//   - internal-rhyme density per voice: how much of each voice's
//     writing rhymes inside the line, not only at line ends, counted
//     per line, per 100 words, and per 100 syllables;
//   - punchline setup/payoff markers: the observable shapes that
//     often carry a setup and a payoff (question then answer-shaped
//     line, colon reveal, simile frame, long build then short line).
//     The markers are described; whether a line lands as a punchline
//     is meaning and delivery, so pairs are candidates, never
//     verdicts, and nothing here calls a line funny or flat;
//   - hook repetition: where hook/chorus sections return, whether a
//     return repeats exactly or varies, which lines and phrases
//     repeat inside the hook, and how much of the piece the hook
//     occupies.
//
// Descriptive, not a grade (§4.0): there is deliberately no score,
// rank, severity, or error field anywhere in this module. A sparse
// internal-rhyme density, a hook that never returns, and a verse with
// no setup/payoff shape are each described as what they are; other
// traditions (chant, spoken word, free verse, plain storytelling)
// build on exactly those shapes.
//
// Honesty rules, same as the rest of the engine: pronunciations are
// only ever what the caller supplied (dictionary, slang seed, writer
// override). Words with no pronunciation fall back to a spelling
// rhyme key and every result they touch is labeled estimated; a
// known word and an unknown word never link, because comparing a
// pronunciation to a spelling would invent the missing half. Voice
// and section attribution are read as supplied — a line with no
// voice is counted under "unattributed" (or the caller's default),
// never assigned to a guessed speaker, and hook sections are only
// the sections the writer labeled hook/chorus/refrain.

import type { RhymeKind } from "../contract";
import {
  classifyRhymePair,
  parsePronunciation,
  rhymeKindAllowed,
  rhymeKindRank,
  type Pronunciation,
} from "../wordlab/phonetics";
import { estimateSyllables, spellingRhymeKey } from "./prosody";
import { ORIGINAL_PROVENANCE, type Provenance } from "./types";

export const RAP_DEPTH_VERSION = "rap-depth-1";

/* ------------------------------------------------------------------ */
/* Feature catalog                                                     */
/* ------------------------------------------------------------------ */

export type RapDepthFeatureId =
  | "multisyllabic-chains"
  | "internal-rhyme-density"
  | "punchline-markers"
  | "hook-repetition";

export interface RapDepthFeature {
  id: RapDepthFeatureId;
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
  version: RAP_DEPTH_VERSION,
  note: "Original authored descriptions of standard rap craft shapes; no lyrics, examples, or wording copied from any recording or text.",
};

function feature(
  partial: Omit<RapDepthFeature, "provenance">,
): RapDepthFeature {
  return { ...partial, provenance: FEATURE_PROVENANCE };
}

export const RAP_DEPTH_FEATURES: readonly RapDepthFeature[] = [
  feature({
    id: "multisyllabic-chains",
    name: "Multisyllabic rhyme chains",
    tradition: "rap rhyme craft, several eras",
    definition:
      "A rhyme carried across two or more syllables, in one word or across a short phrase, returning in later words or phrases so the ear hears a chain rather than a single pair.",
    detection:
      "Word and two-to-three-word phrase occurrences are grouped by rhyme-tail signature: the phoneme tail of each word (from its last primary-stressed vowel) joined across the phrase. A group needs at least two occurrences with different wording and a tail spanning at least two syllables; phrase occurrences also need at least three syllables in total, so an unstressed article plus a one-syllable rhyme is not read as a multi. Shorter chains wholly contained in a longer chain are folded into it.",
    limits:
      "Signatures need pronunciations. Without one, a spelling tail is used and the chain is labeled estimated; spelling tails miss sound-alikes spelled differently and can group look-alikes that sound apart. Identical repeated wording is repetition, not rhyme, so a chain needs at least two different wordings.",
    example: "Counting better days, writing a letter phrase",
  }),
  feature({
    id: "internal-rhyme-density",
    name: "Internal rhyme density, per voice",
    tradition: "rap rhyme craft, several eras",
    definition:
      "Rhyming words placed inside a line as well as at its end, counted separately for each voice so a trading-verses or character piece can see each speaker's own texture.",
    detection:
      "Within each line, eligible words are linked when their pronunciations rhyme at the caller's strictness (best alternate pairing), or, for words with no pronunciation, when their spelling rhyme keys match exactly. A linked word that is not the line's last word counts as internal. Density is reported per 100 words and per 100 syllables, with the share of lines carrying at least one internal rhyme. Voices are listed in first-appearance order, never ordered by density.",
    limits:
      "Function words (the, and, of …) are excluded by default; pronouns stay eligible because I/my/by chains are a real device. A known word never links to an unknown word. Density counts placement, not effect: a chant or plain-spoken voice may sit near zero on purpose.",
    example: "Back in the night, chasing the light, ready to fight",
  }),
  feature({
    id: "punchline-markers",
    name: "Punchline setup and payoff markers",
    tradition: "rap and stand-up setup/payoff craft",
    definition:
      "Observable shapes that often carry a setup and its payoff: a question answered by the next line, a conditional or reported claim, a pause, a list build, then a reveal clause, simile, naming line, or short closing line.",
    detection:
      "Markers are read from punctuation and set phrases on the page (question marks, colons, dashes, ellipses, \"like a …\", \"call that …\", a short line after a long one). A setup marker paired with a payoff marker on the same or the next written line is reported as a candidate pair with its shape named.",
    limits:
      "A punchline lives in meaning, timing, and delivery, none of which are in the text. These markers say the shape is present; only the writer and the room can say whether anything lands. A question can be a real question and a simile can be plain description.",
    example: "They said the winter took the light: we kept the fire",
  }),
  feature({
    id: "hook-repetition",
    name: "Hook repetition",
    tradition: "song hook/chorus practice across rap and popular song",
    definition:
      "How the hook returns and repeats: how many times the labeled hook section comes back, whether each return repeats the first exactly or varies it, and which lines and phrases repeat inside the hook itself.",
    detection:
      "Sections the writer labeled hook, chorus, or refrain are read as contiguous blocks. Later blocks are compared with the first by shared lines and shared vocabulary; repeated lines and repeated two-to-five-word phrases inside hook blocks are counted with their positions; a supplied title phrase is counted inside the hook and across the piece.",
    limits:
      "Only labeled sections count as hook — an unlabeled refrain is reported through the repeated-line reading, not promoted to a hook by guesswork. Repetition counts say how often words return; they say nothing about whether a hook is memorable, which is melody, delivery, and listening.",
    example: "We rise, we rise, through the smoke we rise",
  }),
];

export const RAP_DEPTH_FEATURE_IDS: readonly RapDepthFeatureId[] =
  RAP_DEPTH_FEATURES.map((f) => f.id);

export function getRapDepthFeature(id: string): RapDepthFeature | null {
  return RAP_DEPTH_FEATURES.find((f) => f.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

export interface RapLineInput {
  text: string;
  /** Speaker/voice label as the writer assigned it, e.g. "narrator". */
  voice?: string;
  /** Section label as written, e.g. "Hook 2", "Verse 1". */
  section?: string;
  /** Section kind, e.g. "hook", "verse", "chorus", "bridge". */
  sectionKind?: string;
}

/**
 * Returns ARPABET pronunciation(s) for a normalized word, or
 * undefined when unknown — the same shape the internal-rhyme module
 * uses, so a dictionary provider can be passed straight through.
 */
export type RapPronunciationLookup = (
  word: string,
) => string | readonly string[] | undefined;

export interface RapDepthInput {
  lines: readonly (string | RapLineInput)[];
  /** Title phrase counted inside the hook and across the piece. */
  title?: string;
  /** Word -> ARPABET pronunciation(s), for callers holding a map. */
  pronunciations?: Readonly<Record<string, string | readonly string[]>>;
  /** Provider form; consulted before `pronunciations`. */
  pronunciationProvider?: RapPronunciationLookup;
  /**
   * Same dial as the rhyme engine: >= 0.85 perfect/multisyllabic
   * only, >= 0.5 adds slant, below 0.5 adds assonance. Default 0.7.
   * Governs internal-rhyme linking; chains always need an identical
   * tail by construction.
   */
  strictness?: number;
  /** Voice name for lines with none. Default "unattributed". */
  defaultVoice?: string;
  /** Minimum tail span for a chain, in syllables. Default 2. */
  minChainSpanSyllables?: number;
  /** Longest phrase window read as one occurrence. Default 3. */
  maxPhraseWords?: number;
  /** Occurrences a chain needs. Default 2. */
  minChainOccurrences?: number;
  /** Cap on chains returned, in first-occurrence order. Default 100. */
  maxChains?: number;
  /** Let function words (the/and/of …) join internal rhyme. Default false. */
  includeFunctionWords?: boolean;
}

/* ------------------------------------------------------------------ */
/* Parsing (shared by all four readings)                               */
/* ------------------------------------------------------------------ */

const FUNCTION_WORDS: ReadonlySet<string> = new Set([
  "the", "a", "an", "and", "or", "but", "of", "to", "in", "on", "at",
  "is", "it", "its", "this", "that", "with", "for", "as", "by", "be",
  "are", "was", "were", "am", "if", "so", "than", "then", "there",
]);

const TOKEN_PATTERN = /[A-Za-zÀ-ÖØ-öø-ÿ']+/g;

interface ParsedToken {
  lineIndex: number;
  wordIndex: number;
  /** Normalized word (lowercase, edge apostrophes stripped). */
  word: string;
  /** Original text slice. */
  text: string;
  start: number;
  end: number;
  isEndWord: boolean;
  /** Valid pronunciations (alternates); empty = unknown word. */
  prons: Pronunciation[];
  /** Primary-pronunciation syllables, else spelling estimate. */
  syllables: number;
  estimated: boolean;
}

interface ParsedLine {
  lineIndex: number;
  text: string;
  voice: string;
  section: string | null;
  sectionKind: string | null;
  tokens: ParsedToken[];
  syllables: number;
  /** Normalized whole line, for repetition readings. */
  normalizedText: string;
}

interface ParsedInput {
  lines: ParsedLine[];
  totalTokens: number;
  knownTokens: number;
  unknownWords: string[];
  estimated: boolean;
  strictness: number;
  includeFunctionWords: boolean;
}

function normalizeWord(raw: string): string {
  return raw.toLowerCase().replace(/^'+|'+$/g, "");
}

function parseInput(input: RapDepthInput): ParsedInput {
  const defaultVoice = input.defaultVoice?.trim() || "unattributed";
  const pronCache = new Map<string, Pronunciation[]>();
  const pronsFor = (word: string): Pronunciation[] => {
    const cached = pronCache.get(word);
    if (cached !== undefined) return cached;
    const raw =
      input.pronunciationProvider?.(word) ?? input.pronunciations?.[word];
    const raws =
      raw === undefined ? [] : typeof raw === "string" ? [raw] : raw;
    const prons: Pronunciation[] = [];
    for (const entry of raws) {
      const pron = parsePronunciation(entry);
      if (pron && !prons.some((p) => p.tail === pron.tail && p.stress === pron.stress)) {
        prons.push(pron);
      }
    }
    pronCache.set(word, prons);
    return prons;
  };

  const unknown = new Set<string>();
  let totalTokens = 0;
  let knownTokens = 0;

  const lines: ParsedLine[] = input.lines.map((entry, lineIndex) => {
    const line: RapLineInput =
      typeof entry === "string" ? { text: entry } : entry;
    const tokens: ParsedToken[] = [];
    for (const match of line.text.matchAll(TOKEN_PATTERN)) {
      const word = normalizeWord(match[0]);
      if (!/[a-zà-öø-ÿ]/.test(word)) continue;
      const prons = pronsFor(word);
      if (prons.length === 0) unknown.add(word);
      else knownTokens += 1;
      totalTokens += 1;
      tokens.push({
        lineIndex,
        wordIndex: tokens.length,
        word,
        text: match[0],
        start: match.index,
        end: match.index + match[0].length,
        isEndWord: false,
        prons,
        syllables:
          prons.length > 0 ? prons[0].syllables : estimateSyllables(word),
        estimated: prons.length === 0,
      });
    }
    if (tokens.length > 0) tokens[tokens.length - 1].isEndWord = true;
    return {
      lineIndex,
      text: line.text,
      voice: line.voice?.trim() || defaultVoice,
      section: line.section?.trim() || null,
      sectionKind: line.sectionKind?.trim().toLowerCase() || null,
      tokens,
      syllables: tokens.reduce((sum, t) => sum + t.syllables, 0),
      normalizedText: tokens.map((t) => t.word).join(" "),
    };
  });

  return {
    lines,
    totalTokens,
    knownTokens,
    unknownWords: [...unknown].sort(),
    estimated: knownTokens < totalTokens,
    strictness: input.strictness ?? 0.7,
    includeFunctionWords: input.includeFunctionWords === true,
  };
}

function coverageNotes(parsed: ParsedInput): string[] {
  const notes: string[] = [];
  if (parsed.totalTokens > 0 && parsed.knownTokens === 0) {
    notes.push(
      "No pronunciations were supplied for these words, so rhyme readings use spelling tails and are labeled estimated.",
    );
  } else if (parsed.unknownWords.length > 0) {
    notes.push(
      `${parsed.unknownWords.length} distinct word${parsed.unknownWords.length === 1 ? "" : "s"} had no pronunciation; those words use spelling tails (labeled estimated) and never link to words with a pronunciation.`,
    );
  }
  return notes;
}

function clampInt(value: number | undefined, fallback: number, min: number, max: number): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(value)));
}

/* ------------------------------------------------------------------ */
/* 1. Multisyllabic chains                                             */
/* ------------------------------------------------------------------ */

export interface ChainOccurrence {
  lineIndex: number;
  /** Word indexes within the line; wordEnd is exclusive. */
  wordStart: number;
  wordEnd: number;
  /** Original text of the occurrence. */
  text: string;
  normalizedText: string;
  voice: string;
  section: string | null;
  startsLine: boolean;
  endsLine: boolean;
  /** True when a spelling tail stood in for a pronunciation. */
  estimated: boolean;
}

export interface MultisyllabicChain {
  id: number;
  shape: "word" | "phrase";
  /** Rhyme-tail signature the occurrences share, tails joined by " | ". */
  signature: string;
  signatureBasis: "phonetic" | "spelling";
  /** Syllables the shared tail spans. */
  spanSyllables: number;
  /** Words per occurrence (1 for a word chain). */
  wordCount: number;
  occurrences: readonly ChainOccurrence[];
  occurrenceCount: number;
  /** Distinct wordings; repetition alone never makes a chain. */
  distinctTextCount: number;
  /** Voices carrying the chain, first-appearance order. */
  voices: readonly string[];
  firstLineIndex: number;
  lastLineIndex: number;
  /** Lines between first and last occurrence. */
  lineDistance: number;
  estimated: boolean;
  /** Descriptive reading; names the shape, never grades it. */
  label: string;
}

export interface MultisyllabicChainResult {
  chains: readonly MultisyllabicChain[];
  chainCount: number;
  /** Occurrences across all returned chains. */
  occurrenceCount: number;
  longestSpanSyllables: number | null;
  /** True when maxChains or the per-signature cap cut the reading. */
  truncated: boolean;
  notes: readonly string[];
}

/** Spelling tail spanning the last two vowel groups ("better" -> "etter"). */
function spellingMultiTail(word: string): string {
  const cleaned = word.replace(/[^a-z]/g, "");
  if (cleaned.length === 0) return "";
  const groups: number[] = [];
  let prevVowel = false;
  for (let i = 0; i < cleaned.length; i++) {
    const isVowel = "aeiouy".includes(cleaned[i]);
    if (isVowel && !prevVowel) groups.push(i);
    prevVowel = isVowel;
  }
  if (groups.length >= 2) return cleaned.slice(groups[groups.length - 2]);
  return spellingRhymeKey(cleaned);
}

interface SignatureVariant {
  key: string;
  display: string;
  basis: "phonetic" | "spelling";
  spanSyllables: number;
}

/**
 * Signature variants for one window of tokens. A window is read
 * phonetically only when every word has a pronunciation (alternate
 * pronunciations give alternate signatures, capped); otherwise the
 * whole window falls back to spelling tails, so a signature never
 * mixes the two bases.
 */
function windowSignatures(window: readonly ParsedToken[]): SignatureVariant[] {
  if (window.every((t) => t.prons.length > 0)) {
    let variants: { tails: string[]; span: number }[] = [
      { tails: [], span: 0 },
    ];
    for (const token of window) {
      const next: { tails: string[]; span: number }[] = [];
      for (const variant of variants) {
        for (const pron of token.prons) {
          next.push({
            tails: [...variant.tails, pron.tail],
            span: variant.span + pron.tailVowels,
          });
          if (next.length >= 8) break;
        }
        if (next.length >= 8) break;
      }
      variants = next;
    }
    const seen = new Set<string>();
    const out: SignatureVariant[] = [];
    for (const variant of variants) {
      const display = variant.tails.join(" | ");
      if (seen.has(display)) continue;
      seen.add(display);
      out.push({
        key: `phonetic:${display}`,
        display,
        basis: "phonetic",
        spanSyllables: variant.span,
      });
    }
    return out;
  }
  const tails = window.map((t) =>
    window.length === 1 ? spellingMultiTail(t.word) : spellingRhymeKey(t.word),
  );
  if (tails.some((tail) => tail === "")) return [];
  const display = tails.join(" | ");
  return [
    {
      key: `spelling:${display}`,
      display,
      basis: "spelling",
      spanSyllables: tails.reduce(
        (sum, tail) => sum + Math.max(1, estimateSyllables(tail)),
        0,
      ),
    },
  ];
}

const MAX_OCCURRENCES_PER_SIGNATURE = 1000;

function findChains(
  parsed: ParsedInput,
  input: RapDepthInput,
): MultisyllabicChainResult {
  const minSpan = clampInt(input.minChainSpanSyllables, 2, 2, 12);
  const maxPhraseWords = clampInt(input.maxPhraseWords, 3, 1, 4);
  const minOccurrences = clampInt(input.minChainOccurrences, 2, 2, 100);
  const maxChains = clampInt(input.maxChains, 100, 0, 10000);
  const notes: string[] = [...coverageNotes(parsed)];
  let truncated = false;

  interface Candidate {
    variant: SignatureVariant;
    wordCount: number;
    occurrences: ChainOccurrence[];
  }
  const groups = new Map<string, Candidate>();

  for (const line of parsed.lines) {
    const tokens = line.tokens;
    for (let start = 0; start < tokens.length; start++) {
      for (
        let length = 1;
        length <= maxPhraseWords && start + length <= tokens.length;
        length++
      ) {
        const window = tokens.slice(start, start + length);
        // A phrase occurrence ends on a content word and carries at
        // least three syllables, so "the night" is not a multi.
        if (length > 1) {
          if (FUNCTION_WORDS.has(window[length - 1].word)) continue;
          if (window.every((t) => FUNCTION_WORDS.has(t.word))) continue;
          if (window.reduce((sum, t) => sum + t.syllables, 0) < 3) continue;
        }
        for (const variant of windowSignatures(window)) {
          if (variant.spanSyllables < minSpan) continue;
          const key = `${length}:${variant.key}`;
          let group = groups.get(key);
          if (!group) {
            group = { variant, wordCount: length, occurrences: [] };
            groups.set(key, group);
          }
          if (group.occurrences.length >= MAX_OCCURRENCES_PER_SIGNATURE) {
            truncated = true;
            continue;
          }
          group.occurrences.push({
            lineIndex: line.lineIndex,
            wordStart: start,
            wordEnd: start + length,
            text: line.text.slice(window[0].start, window[length - 1].end),
            normalizedText: window.map((t) => t.word).join(" "),
            voice: line.voice,
            section: line.section,
            startsLine: start === 0,
            endsLine: start + length === tokens.length,
            estimated: variant.basis === "spelling",
          });
        }
      }
    }
  }

  // Keep groups that rhyme rather than merely repeat, with
  // non-overlapping occurrences in reading order.
  const candidates: Candidate[] = [];
  for (const group of groups.values()) {
    const kept: ChainOccurrence[] = [];
    for (const occurrence of group.occurrences) {
      // Occurrences arrive in reading order, so only the last kept
      // occurrence on the same line can overlap this one.
      const last = kept[kept.length - 1];
      const overlaps =
        last !== undefined &&
        last.lineIndex === occurrence.lineIndex &&
        occurrence.wordStart < last.wordEnd;
      if (!overlaps) kept.push(occurrence);
    }
    const distinct = new Set(kept.map((o) => o.normalizedText));
    if (kept.length >= minOccurrences && distinct.size >= 2) {
      candidates.push({ ...group, occurrences: kept });
    }
  }

  // Longer chains first: a shorter chain whose every occurrence sits
  // inside a longer chain's occurrence is the same rhyme read
  // smaller, so it is folded away rather than listed twice.
  const bySize = [...candidates].sort(
    (a, b) =>
      b.wordCount - a.wordCount ||
      b.variant.spanSyllables - a.variant.spanSyllables ||
      b.occurrences.length - a.occurrences.length ||
      a.occurrences[0].lineIndex - b.occurrences[0].lineIndex ||
      a.occurrences[0].wordStart - b.occurrences[0].wordStart,
  );
  const accepted: Candidate[] = [];
  // Accepted occurrence intervals per line, for containment checks.
  const acceptedIntervals = new Map<number, { start: number; end: number }[]>();
  for (const candidate of bySize) {
    const subsumed = candidate.occurrences.every((occurrence) =>
      (acceptedIntervals.get(occurrence.lineIndex) ?? []).some(
        (interval) =>
          interval.start <= occurrence.wordStart &&
          occurrence.wordEnd <= interval.end,
      ),
    );
    if (subsumed) continue;
    accepted.push(candidate);
    for (const occurrence of candidate.occurrences) {
      const intervals = acceptedIntervals.get(occurrence.lineIndex) ?? [];
      intervals.push({ start: occurrence.wordStart, end: occurrence.wordEnd });
      acceptedIntervals.set(occurrence.lineIndex, intervals);
    }
  }

  accepted.sort(
    (a, b) =>
      a.occurrences[0].lineIndex - b.occurrences[0].lineIndex ||
      a.occurrences[0].wordStart - b.occurrences[0].wordStart ||
      b.wordCount - a.wordCount,
  );
  if (accepted.length > maxChains) {
    truncated = true;
    accepted.length = maxChains;
  }
  if (truncated) {
    notes.push(
      "The chain reading was capped (maxChains or a very frequent signature); later chains are not listed.",
    );
  }
  if (accepted.length === 0) {
    notes.push(
      `No multisyllabic chain of ${minSpan}+ tail syllables was observed; single-syllable rhyme and repetition are described by the other readings.`,
    );
  }

  const chains: MultisyllabicChain[] = accepted.map((candidate, id) => {
    const occurrences = candidate.occurrences;
    const voices: string[] = [];
    for (const occurrence of occurrences) {
      if (!voices.includes(occurrence.voice)) voices.push(occurrence.voice);
    }
    const firstLineIndex = occurrences[0].lineIndex;
    const lastLineIndex = occurrences[occurrences.length - 1].lineIndex;
    const estimated = candidate.variant.basis === "spelling";
    return {
      id,
      shape: candidate.wordCount === 1 ? "word" : "phrase",
      signature: candidate.variant.display,
      signatureBasis: candidate.variant.basis,
      spanSyllables: candidate.variant.spanSyllables,
      wordCount: candidate.wordCount,
      occurrences,
      occurrenceCount: occurrences.length,
      distinctTextCount: new Set(occurrences.map((o) => o.normalizedText)).size,
      voices,
      firstLineIndex,
      lastLineIndex,
      lineDistance: lastLineIndex - firstLineIndex,
      estimated,
      label:
        `${candidate.variant.spanSyllables}-syllable tail (${candidate.variant.display}) ` +
        `in ${occurrences.length} ${candidate.wordCount === 1 ? "words" : `${candidate.wordCount}-word phrases`}` +
        (estimated ? ", read from spelling" : "") +
        (voices.length > 1 ? `, across voices ${voices.join(" / ")}` : ""),
    };
  });

  return {
    chains,
    chainCount: chains.length,
    occurrenceCount: chains.reduce((sum, c) => sum + c.occurrenceCount, 0),
    longestSpanSyllables:
      chains.length > 0
        ? Math.max(...chains.map((c) => c.spanSyllables))
        : null,
    truncated,
    notes,
  };
}

/** Multisyllabic word/phrase rhyme chains across the input lines. */
export function findMultisyllabicChains(
  input: RapDepthInput,
): MultisyllabicChainResult {
  return findChains(parseInput(input), input);
}

/* ------------------------------------------------------------------ */
/* 2. Internal rhyme density per voice                                 */
/* ------------------------------------------------------------------ */

export type InternalFamilyKind =
  | Exclude<RhymeKind, "none">
  | "spelling-match";

export interface InternalRhymeLineDensity {
  lineIndex: number;
  voice: string;
  section: string | null;
  wordCount: number;
  syllableCount: number;
  /** Linked words that are not the line's last word. */
  internalTokenCount: number;
  internalWords: readonly string[];
  /** Internal families (at least one internal member) in this line. */
  familyCount: number;
  /** True when the line-final word rhymes with an earlier word. */
  endWordRhymesInternally: boolean;
  internalPer100Words: number;
  estimated: boolean;
}

export interface VoiceInternalDensity {
  voice: string;
  lineCount: number;
  wordCount: number;
  syllableCount: number;
  internalTokenCount: number;
  familyCount: number;
  linesWithInternalRhyme: number;
  shareOfLinesWithInternalRhyme: number;
  shareOfWordsInternal: number;
  internalPer100Words: number;
  internalPer100Syllables: number;
  meanInternalTokensPerLine: number;
  /** Internal families by their weakest link kind. */
  familyKinds: Readonly<Partial<Record<InternalFamilyKind, number>>>;
  label: string;
}

export interface InternalRhymeDensityResult {
  /** First-appearance order — never ordered by density. */
  byVoice: readonly VoiceInternalDensity[];
  overall: VoiceInternalDensity;
  lines: readonly InternalRhymeLineDensity[];
  estimated: boolean;
  notes: readonly string[];
}

/** Above this many eligible words in one line, linking is exact-tail only. */
const MAX_PAIRWISE_LINE_TOKENS = 160;

interface LineFamily {
  kind: InternalFamilyKind;
  members: ParsedToken[];
}

function lineFamilies(
  line: ParsedLine,
  parsed: ParsedInput,
): { families: LineFamily[]; exactOnly: boolean } {
  const eligible = line.tokens.filter(
    (t) => parsed.includeFunctionWords || !FUNCTION_WORDS.has(t.word),
  );
  const parent = eligible.map((_, i) => i);
  const find = (x: number): number => {
    let root = x;
    while (parent[root] !== root) root = parent[root];
    while (parent[x] !== root) {
      const next = parent[x];
      parent[x] = root;
      x = next;
    }
    return root;
  };
  interface Link {
    a: number;
    b: number;
    kind: InternalFamilyKind;
  }
  const links: Link[] = [];
  const exactOnly = eligible.length > MAX_PAIRWISE_LINE_TOKENS;

  const linkKind = (a: ParsedToken, b: ParsedToken): InternalFamilyKind | null => {
    if (a.word === b.word) return null; // repetition, not rhyme
    if (a.prons.length > 0 && b.prons.length > 0) {
      let best: Exclude<RhymeKind, "none"> | null = null;
      for (const pronA of a.prons) {
        for (const pronB of b.prons) {
          const kind = classifyRhymePair(pronA, pronB);
          if (kind === "none" || !rhymeKindAllowed(kind, parsed.strictness)) {
            continue;
          }
          if (exactOnly && kind !== "perfect" && kind !== "multisyllabic") {
            continue;
          }
          if (!best || rhymeKindRank(kind) > rhymeKindRank(best)) best = kind;
        }
      }
      return best;
    }
    if (a.prons.length === 0 && b.prons.length === 0) {
      const keyA = spellingRhymeKey(a.word);
      return keyA !== "" && keyA === spellingRhymeKey(b.word)
        ? "spelling-match"
        : null;
    }
    return null; // known vs unknown: never invent the missing half
  };

  // Bucket by tail-start vowel (phonetic) or spelling key: pairs
  // across buckets cannot link under any admitted kind.
  const buckets = new Map<string, number[]>();
  eligible.forEach((token, i) => {
    const keys =
      token.prons.length > 0
        ? [...new Set(token.prons.map((p) => `v:${p.phonemes[p.tailStart].base}`))]
        : [`s:${spellingRhymeKey(token.word)}`];
    for (const key of keys) {
      const bucket = buckets.get(key);
      if (bucket) bucket.push(i);
      else buckets.set(key, [i]);
    }
  });
  const seenPairs = new Set<string>();
  for (const bucket of buckets.values()) {
    for (let x = 0; x < bucket.length; x++) {
      for (let y = x + 1; y < bucket.length; y++) {
        const pairKey = `${bucket[x]}:${bucket[y]}`;
        if (seenPairs.has(pairKey)) continue;
        seenPairs.add(pairKey);
        const kind = linkKind(eligible[bucket[x]], eligible[bucket[y]]);
        if (!kind) continue;
        links.push({ a: bucket[x], b: bucket[y], kind });
        const ra = find(bucket[x]);
        const rb = find(bucket[y]);
        if (ra !== rb) parent[rb] = ra;
      }
    }
  }

  const groups = new Map<number, number[]>();
  eligible.forEach((_, i) => {
    const root = find(i);
    const group = groups.get(root);
    if (group) group.push(i);
    else groups.set(root, [i]);
  });
  const families: LineFamily[] = [];
  for (const group of [...groups.values()]
    .filter((g) => g.length >= 2)
    .sort((a, b) => a[0] - b[0])) {
    const memberSet = new Set(group);
    const familyLinks = links.filter(
      (link) => memberSet.has(link.a) && memberSet.has(link.b),
    );
    const kind = familyLinks.reduce<InternalFamilyKind>((worst, link) => {
      if (worst === "spelling-match" || link.kind === "spelling-match") {
        return "spelling-match";
      }
      return rhymeKindRank(link.kind) < rhymeKindRank(worst) ? link.kind : worst;
    }, familyLinks[0].kind);
    families.push({ kind, members: group.map((i) => eligible[i]) });
  }
  return { families, exactOnly };
}

function densityLabel(
  voice: string,
  internalTokenCount: number,
  per100Words: number,
  linesWith: number,
  lineCount: number,
): string {
  if (lineCount === 0) return `${voice}: no lines in the input.`;
  if (internalTokenCount === 0) {
    return `${voice}: no internal rhyme observed across ${lineCount} line${lineCount === 1 ? "" : "s"}; rhyme, where present, sits at line ends.`;
  }
  return (
    `${voice}: ${internalTokenCount} internal rhyme word${internalTokenCount === 1 ? "" : "s"} ` +
    `(${per100Words.toFixed(1)} per 100 words), in ${linesWith} of ${lineCount} lines.`
  );
}

function internalDensity(parsed: ParsedInput): InternalRhymeDensityResult {
  const notes: string[] = [...coverageNotes(parsed)];
  let exactOnlySeen = false;

  interface VoiceAccum {
    voice: string;
    lineCount: number;
    wordCount: number;
    syllableCount: number;
    internalTokenCount: number;
    familyCount: number;
    linesWithInternalRhyme: number;
    familyKinds: Partial<Record<InternalFamilyKind, number>>;
  }
  const newAccum = (voice: string): VoiceAccum => ({
    voice,
    lineCount: 0,
    wordCount: 0,
    syllableCount: 0,
    internalTokenCount: 0,
    familyCount: 0,
    linesWithInternalRhyme: 0,
    familyKinds: {},
  });
  const byVoiceMap = new Map<string, VoiceAccum>();
  const overallAccum = newAccum("all voices");
  const lineDensities: InternalRhymeLineDensity[] = [];

  for (const line of parsed.lines) {
    const { families, exactOnly } = lineFamilies(line, parsed);
    if (exactOnly) exactOnlySeen = true;
    const internalFamilies = families.filter((family) =>
      family.members.some((member) => !member.isEndWord),
    );
    const internalMembers = internalFamilies.flatMap((family) =>
      family.members.filter((member) => !member.isEndWord),
    );
    const endWordRhymesInternally = families.some(
      (family) =>
        family.members.some((member) => member.isEndWord) &&
        family.members.some((member) => !member.isEndWord),
    );
    const wordCount = line.tokens.length;
    lineDensities.push({
      lineIndex: line.lineIndex,
      voice: line.voice,
      section: line.section,
      wordCount,
      syllableCount: line.syllables,
      internalTokenCount: internalMembers.length,
      internalWords: internalMembers.map((member) => member.word),
      familyCount: internalFamilies.length,
      endWordRhymesInternally,
      internalPer100Words:
        wordCount > 0 ? (internalMembers.length / wordCount) * 100 : 0,
      estimated: line.tokens.some((t) => t.estimated),
    });

    // Blank lines keep their per-line row but belong to no voice:
    // they must not invent an "unattributed" speaker or dilute a
    // voice's line shares.
    if (wordCount === 0) continue;
    let accum = byVoiceMap.get(line.voice);
    if (!accum) {
      accum = newAccum(line.voice);
      byVoiceMap.set(line.voice, accum);
    }
    for (const target of [accum, overallAccum]) {
      target.lineCount += 1;
      target.wordCount += wordCount;
      target.syllableCount += line.syllables;
      target.internalTokenCount += internalMembers.length;
      target.familyCount += internalFamilies.length;
      if (internalMembers.length > 0) target.linesWithInternalRhyme += 1;
      for (const family of internalFamilies) {
        target.familyKinds[family.kind] =
          (target.familyKinds[family.kind] ?? 0) + 1;
      }
    }
  }

  if (exactOnlySeen) {
    notes.push(
      `A line carried more than ${MAX_PAIRWISE_LINE_TOKENS} eligible words, so its internal linking was read on exact rhyme tails only.`,
    );
  }
  if (overallAccum.lineCount === 0) {
    notes.push("No written lines were supplied, so internal density has nothing to count.");
  }

  const finish = (accum: VoiceAccum): VoiceInternalDensity => {
    const per100Words =
      accum.wordCount > 0
        ? (accum.internalTokenCount / accum.wordCount) * 100
        : 0;
    return {
      voice: accum.voice,
      lineCount: accum.lineCount,
      wordCount: accum.wordCount,
      syllableCount: accum.syllableCount,
      internalTokenCount: accum.internalTokenCount,
      familyCount: accum.familyCount,
      linesWithInternalRhyme: accum.linesWithInternalRhyme,
      shareOfLinesWithInternalRhyme:
        accum.lineCount > 0
          ? accum.linesWithInternalRhyme / accum.lineCount
          : 0,
      shareOfWordsInternal:
        accum.wordCount > 0 ? accum.internalTokenCount / accum.wordCount : 0,
      internalPer100Words: per100Words,
      internalPer100Syllables:
        accum.syllableCount > 0
          ? (accum.internalTokenCount / accum.syllableCount) * 100
          : 0,
      meanInternalTokensPerLine:
        accum.lineCount > 0 ? accum.internalTokenCount / accum.lineCount : 0,
      familyKinds: accum.familyKinds,
      label: densityLabel(
        accum.voice,
        accum.internalTokenCount,
        per100Words,
        accum.linesWithInternalRhyme,
        accum.lineCount,
      ),
    };
  };

  return {
    byVoice: [...byVoiceMap.values()].map(finish),
    overall: finish(overallAccum),
    lines: lineDensities,
    estimated: parsed.estimated,
    notes,
  };
}

/** Internal-rhyme density for each voice, plus the whole piece. */
export function internalRhymeDensityByVoice(
  input: RapDepthInput,
): InternalRhymeDensityResult {
  return internalDensity(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* 3. Punchline setup / payoff markers                                 */
/* ------------------------------------------------------------------ */

export type PunchlineRole = "setup" | "payoff";

export type PunchlineMarkerId =
  | "question-setup"
  | "conditional-setup"
  | "reported-setup"
  | "pause-setup"
  | "list-build"
  | "colon-reveal"
  | "dash-reveal"
  | "simile-payoff"
  | "naming-payoff"
  | "short-payoff"
  | "exclamation-payoff"
  | "parenthetical-tag";

export interface PunchlineMarkerInfo {
  id: PunchlineMarkerId;
  role: PunchlineRole;
  name: string;
  definition: string;
  detection: string;
  limits: string;
  example: string;
  provenance: Provenance;
}

function marker(
  partial: Omit<PunchlineMarkerInfo, "provenance">,
): PunchlineMarkerInfo {
  return { ...partial, provenance: FEATURE_PROVENANCE };
}

export const PUNCHLINE_MARKERS: readonly PunchlineMarkerInfo[] = [
  marker({ id: "question-setup", role: "setup", name: "Question setup", definition: "A question line that the next line can answer, turn, or refuse.", detection: "A line ending in a question mark.", limits: "Questions also ask for real answers and carry hooks; the pair reading is a candidate.", example: "Who kept the fire through the longest night?" }),
  marker({ id: "conditional-setup", role: "setup", name: "Conditional setup", definition: "An if/when clause that sets a condition the payoff can cash in.", detection: "A clause opening with if, when, once, or whenever.", limits: "Conditionals are ordinary grammar too; only the pairing suggests a setup shape.", example: "If the river takes the bridge by morning" }),
  marker({ id: "reported-setup", role: "setup", name: "Reported setup", definition: "A claim attributed to other voices, set up to be answered.", detection: "Set phrases such as \"they say\", \"they told me\", \"I heard\", \"word is\".", limits: "Reported speech can be plain narration; the answer shape is the writer's to confirm.", example: "They say the winter took the whole town" }),
  marker({ id: "pause-setup", role: "setup", name: "Pause setup", definition: "A line ending on a held pause — colon, dash, or ellipsis — before the next line lands.", detection: "A line ending in :, —, --, …, or ...", limits: "Pauses also mark trailing thought and section turns.", example: "And the last thing the old house said was:" }),
  marker({ id: "list-build", role: "setup", name: "List build", definition: "A comma list that piles up items before a shorter line closes the pile.", detection: "A line with at least two commas and six words, followed by a written line at most three-fifths its word count (or five words).", limits: "Lists also catalog and chant; the closing shape is a candidate reading.", example: "We packed the letters, the lantern, the winter coat" }),
  marker({ id: "colon-reveal", role: "payoff", name: "Colon reveal", definition: "A colon splitting a line into a lead clause and a reveal clause.", detection: "A colon with words on both sides inside one line.", limits: "Colons also introduce lists and quotations.", example: "One rule for the road: never trust the quiet" }),
  marker({ id: "dash-reveal", role: "payoff", name: "Dash reveal", definition: "A dash splitting a line into a lead clause and a turn clause.", detection: "An em dash or double hyphen with words on both sides inside one line.", limits: "Dashes also mark interruption and aside.", example: "I counted every window — then the lights went out" }),
  marker({ id: "simile-payoff", role: "payoff", name: "Simile payoff", definition: "A like/as comparison clause, a classic landing shape for a setup.", detection: "\"like a/an/the …\" or \"as … as\" in the line.", limits: "Similes describe as often as they land a point.", example: "Moving like a rumor through a sleeping town" }),
  marker({ id: "naming-payoff", role: "payoff", name: "Naming payoff", definition: "A clause that names the thing the setup circled: call that …, that's why …", detection: "Set phrases such as \"call me\", \"call it\", \"call that\", \"that's why\", \"that's how\".", limits: "Naming can be plain introduction; the payoff reading is a candidate.", example: "Call that a promise kept in the dark" }),
  marker({ id: "short-payoff", role: "payoff", name: "Short payoff line", definition: "A short line after a long one, where the length drop itself makes room for the landing.", detection: "A line of at most five words following a written line of at least eight words, with different wording.", limits: "Short lines also carry hooks, chants, and breath; length alone is a shape, not a landing.", example: "We stayed." }),
  marker({ id: "exclamation-payoff", role: "payoff", name: "Exclamation payoff", definition: "A line closing on an exclamation mark after a setup shape.", detection: "A line ending in an exclamation mark.", limits: "Exclamations mark volume and joy as readily as a payoff.", example: "And the whole street heard the bell!" }),
  marker({ id: "parenthetical-tag", role: "payoff", name: "Parenthetical tag", definition: "A trailing parenthetical — ad-lib, aside, or echo — tagging the line it follows.", detection: "A parenthesized phrase at the end of a line.", limits: "Parentheses also carry stage directions and backing vocals.", example: "We kept the fire burning (all night)" }),
];

export const PUNCHLINE_MARKER_IDS: readonly PunchlineMarkerId[] =
  PUNCHLINE_MARKERS.map((m) => m.id);

export function getPunchlineMarker(id: string): PunchlineMarkerInfo | null {
  return PUNCHLINE_MARKERS.find((m) => m.id === id) ?? null;
}

export interface PunchlineHit {
  markerId: PunchlineMarkerId;
  role: PunchlineRole;
  /**
   * "observed" = the punctuation/phrase shape is on the page;
   * "candidate" = the shape is present but its setup/payoff role
   * turns on meaning. Pairs are always candidates.
   */
  certainty: "observed" | "candidate";
  lineIndex: number;
  voice: string;
  section: string | null;
  /** The matched text, trimmed. */
  text: string;
  description: string;
}

export interface SetupPayoffPair {
  setupLineIndex: number;
  payoffLineIndex: number;
  setupMarkerIds: readonly PunchlineMarkerId[];
  payoffMarkerIds: readonly PunchlineMarkerId[];
  /** Lines from setup to payoff (0 = same line). */
  distanceLines: number;
  /** Named shape, e.g. "question setup → short payoff line". */
  shape: string;
  certainty: "candidate";
  description: string;
}

export interface PunchlineResult {
  hits: readonly PunchlineHit[];
  pairs: readonly SetupPayoffPair[];
  countsByMarker: Readonly<Record<PunchlineMarkerId, number>>;
  countsByRole: Readonly<Record<PunchlineRole, number>>;
  notes: readonly string[];
}

const REPORTED_PATTERN =
  /\b(they|people|folks|everybody|nobody)\s+(say|said|told me|told us)\b|\bi heard\b|\bword is\b|\bmama said\b/i;
const NAMING_PATTERN =
  /\bcall (me|it|that|this)\b|\bthat'?s (why|how)\b/i;
const SIMILE_PATTERN = /\blike (a|an|the)\b|\bas [a-z']+ as\b/i;
const CONDITIONAL_PATTERN = /(^|[;:,]\s*)(if|when|once|whenever)\b/i;

function punchline(parsed: ParsedInput): PunchlineResult {
  const hits: PunchlineHit[] = [];
  const written = parsed.lines.filter((line) => line.tokens.length > 0);
  const nextWritten = new Map<number, ParsedLine>();
  const prevWritten = new Map<number, ParsedLine>();
  written.forEach((line, i) => {
    if (i + 1 < written.length) nextWritten.set(line.lineIndex, written[i + 1]);
    if (i > 0) prevWritten.set(line.lineIndex, written[i - 1]);
  });

  const add = (
    line: ParsedLine,
    markerId: PunchlineMarkerId,
    certainty: PunchlineHit["certainty"],
    text: string,
    description: string,
  ) => {
    const info = getPunchlineMarker(markerId);
    hits.push({
      markerId,
      role: info ? info.role : "setup",
      certainty,
      lineIndex: line.lineIndex,
      voice: line.voice,
      section: line.section,
      text: text.trim(),
      description,
    });
  };

  for (const line of written) {
    const trimmed = line.text.trim();
    const wordCount = line.tokens.length;
    const next = nextWritten.get(line.lineIndex);
    const prev = prevWritten.get(line.lineIndex);

    if (/\?["'”’)]?\s*$/.test(trimmed)) {
      add(line, "question-setup", "candidate", trimmed,
        next
          ? `Line ${line.lineIndex + 1} asks a question and line ${next.lineIndex + 1} follows it; read together they carry a question-and-answer shape.`
          : `Line ${line.lineIndex + 1} asks a question with no written line after it in the input.`);
    }
    const conditional = CONDITIONAL_PATTERN.exec(trimmed);
    if (conditional) {
      add(line, "conditional-setup", "candidate", conditional[0].trim(),
        `Line ${line.lineIndex + 1} opens a condition ("${conditional[2].toLowerCase()} …"), a common setup frame.`);
    }
    const reported = REPORTED_PATTERN.exec(trimmed);
    if (reported) {
      add(line, "reported-setup", "candidate", reported[0],
        `Line ${line.lineIndex + 1} attributes a claim ("${reported[0]}"), setting up an answer shape.`);
    }
    if (/(:|—|--|\.\.\.|…)\s*$/.test(trimmed)) {
      add(line, "pause-setup", "observed", trimmed,
        `Line ${line.lineIndex + 1} ends on a held pause before the next line.`);
    }
    const commas = (trimmed.match(/,/g) ?? []).length;
    if (
      commas >= 2 &&
      wordCount >= 6 &&
      next &&
      next.tokens.length <= Math.max(5, Math.floor(wordCount * 0.6))
    ) {
      add(line, "list-build", "candidate", trimmed,
        `Line ${line.lineIndex + 1} builds a list (${commas + 1} comma-separated parts) before the shorter line ${next.lineIndex + 1}.`);
    }

    // A colon followed by space: "3:30" and URLs are not reveals.
    const colonMatch = /:\s/.exec(trimmed);
    const colon = colonMatch ? colonMatch.index : -1;
    if (colon > 0 && colon < trimmed.length - 1) {
      const before = trimmed.slice(0, colon).trim();
      const after = trimmed.slice(colon + 1).trim();
      if (before.split(/\s+/).length >= 2 && after.length > 0) {
        add(line, "colon-reveal", "observed", after,
          `Line ${line.lineIndex + 1} splits at a colon; the clause after it ("${after}") carries a reveal shape.`);
      }
    }
    const dash = /—|--/.exec(trimmed.slice(1, -1));
    if (dash) {
      const at = dash.index + 1;
      const before = trimmed.slice(0, at).trim();
      const after = trimmed.slice(at + dash[0].length).trim();
      if (before.length > 0 && after.length > 0) {
        add(line, "dash-reveal", "observed", after,
          `Line ${line.lineIndex + 1} turns at a dash; the clause after it ("${after}") carries a turn shape.`);
      }
    }
    const simile = SIMILE_PATTERN.exec(trimmed);
    if (simile) {
      add(line, "simile-payoff", "candidate", simile[0],
        `Line ${line.lineIndex + 1} carries a simile frame ("${simile[0]}"), a common landing shape.`);
    }
    const naming = NAMING_PATTERN.exec(trimmed);
    if (naming) {
      add(line, "naming-payoff", "candidate", naming[0],
        `Line ${line.lineIndex + 1} names the point ("${naming[0]}"), a common payoff frame.`);
    }
    if (
      wordCount <= 5 &&
      prev &&
      prev.tokens.length >= 8 &&
      line.normalizedText !== prev.normalizedText
    ) {
      add(line, "short-payoff", "candidate", trimmed,
        `Line ${line.lineIndex + 1} is ${wordCount} word${wordCount === 1 ? "" : "s"} after the ${prev.tokens.length}-word line ${prev.lineIndex + 1}; the length drop makes room for a landing.`);
    }
    if (/!["'”’)]?\s*$/.test(trimmed)) {
      add(line, "exclamation-payoff", "candidate", trimmed,
        `Line ${line.lineIndex + 1} closes on an exclamation mark.`);
    }
    const tag = /\(([^()]*)\)\s*$/.exec(trimmed);
    if (tag && tag[1].trim().length > 0) {
      add(line, "parenthetical-tag", "observed", tag[0],
        `Line ${line.lineIndex + 1} ends with a parenthetical tag ("${tag[0]}").`);
    }
  }

  // Candidate pairs: a setup shape with a payoff shape on the same
  // line (reveal/simile/naming) or on the next written line.
  const pairs: SetupPayoffPair[] = [];
  const pairKeys = new Set<string>();
  const setupsByLine = new Map<number, PunchlineHit[]>();
  const payoffsByLine = new Map<number, PunchlineHit[]>();
  for (const hit of hits) {
    const map = hit.role === "setup" ? setupsByLine : payoffsByLine;
    const list = map.get(hit.lineIndex) ?? [];
    list.push(hit);
    map.set(hit.lineIndex, list);
  }
  const markerName = (id: PunchlineMarkerId) =>
    getPunchlineMarker(id)?.name.toLowerCase() ?? id;
  const addPair = (
    setupLineIndex: number,
    payoffLineIndex: number,
    setupHits: readonly PunchlineHit[],
    payoffHits: readonly PunchlineHit[],
  ) => {
    const setupMarkerIds = [...new Set(setupHits.map((h) => h.markerId))];
    const payoffMarkerIds = [...new Set(payoffHits.map((h) => h.markerId))];
    const key = `${setupLineIndex}>${payoffLineIndex}:${setupMarkerIds.join(",")}>${payoffMarkerIds.join(",")}`;
    if (pairKeys.has(key)) return;
    pairKeys.add(key);
    const shape =
      `${setupMarkerIds.length > 0 ? setupMarkerIds.map(markerName).join(" + ") : "lead clause"}` +
      ` → ${payoffMarkerIds.map(markerName).join(" + ")}`;
    pairs.push({
      setupLineIndex,
      payoffLineIndex,
      setupMarkerIds,
      payoffMarkerIds,
      distanceLines: payoffLineIndex - setupLineIndex,
      shape,
      certainty: "candidate",
      description:
        setupLineIndex === payoffLineIndex
          ? `Line ${setupLineIndex + 1} carries a ${shape} shape within the line; whether it lands as a punchline is meaning and delivery.`
          : `Lines ${setupLineIndex + 1}–${payoffLineIndex + 1} carry a ${shape} shape; whether it lands as a punchline is meaning and delivery.`,
    });
  };

  for (const line of written) {
    const setups = setupsByLine.get(line.lineIndex) ?? [];
    const payoffs = payoffsByLine.get(line.lineIndex) ?? [];
    // Colon/dash reveals carry their lead clause in the same line.
    // Simile/naming frames pair within the line only when a setup
    // marker shares it; otherwise they pair with the previous
    // line's setup below, not with themselves.
    const sameLinePayoffs = payoffs.filter(
      (hit) =>
        hit.markerId === "colon-reveal" ||
        hit.markerId === "dash-reveal" ||
        (setups.length > 0 &&
          (hit.markerId === "simile-payoff" ||
            hit.markerId === "naming-payoff")),
    );
    if (sameLinePayoffs.length > 0) {
      addPair(line.lineIndex, line.lineIndex, setups, sameLinePayoffs);
    }
    const next = nextWritten.get(line.lineIndex);
    if (setups.length > 0 && next) {
      const nextPayoffs = payoffsByLine.get(next.lineIndex) ?? [];
      if (nextPayoffs.length > 0) {
        addPair(line.lineIndex, next.lineIndex, setups, nextPayoffs);
      }
    }
  }
  pairs.sort(
    (a, b) =>
      a.setupLineIndex - b.setupLineIndex ||
      a.payoffLineIndex - b.payoffLineIndex,
  );

  const countsByMarker = Object.fromEntries(
    PUNCHLINE_MARKER_IDS.map((id) => [id, 0]),
  ) as Record<PunchlineMarkerId, number>;
  const countsByRole: Record<PunchlineRole, number> = { setup: 0, payoff: 0 };
  for (const hit of hits) {
    countsByMarker[hit.markerId] += 1;
    countsByRole[hit.role] += 1;
  }

  const notes: string[] = [];
  if (written.length === 0) {
    notes.push("No written lines were supplied, so no setup/payoff markers were read.");
  } else if (pairs.length === 0) {
    notes.push(
      "No setup/payoff shape was observed; narrative, chant, and plain-statement traditions carry lines without one.",
    );
  }
  notes.push(
    "Markers describe shapes on the page. Whether a pair lands as a punchline turns on meaning, timing, and delivery, which this reading does not judge.",
  );

  return { hits, pairs, countsByMarker, countsByRole, notes };
}

/** Punchline setup/payoff markers and candidate pairs, described. */
export function detectPunchlineMarkers(
  input: RapDepthInput,
): PunchlineResult {
  return punchline(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* 4. Hook repetition                                                  */
/* ------------------------------------------------------------------ */

export interface HookBlock {
  index: number;
  /** Section label as supplied, or the kind when no label was given. */
  label: string;
  kind: string;
  startLineIndex: number;
  endLineIndex: number;
  lineCount: number;
  wordCount: number;
  lines: readonly string[];
  /** Line-identity pattern inside the block, e.g. "ABAB". */
  pattern: string;
  uniqueLineCount: number;
  /** Lines whose wording appears more than once in this block. */
  repeatedLineCount: number;
}

export interface HookReturnComparison {
  blockIndex: number;
  comparedToBlockIndex: 0;
  exactRepeat: boolean;
  /** Multiset-shared lines over the longer block's line count. */
  sharedLineShare: number;
  /** Shared vocabulary over combined vocabulary (word sets). */
  tokenJaccard: number;
  /** Lines in this return that the first hook does not carry. */
  addedLines: readonly string[];
  /** Lines the first hook carries that this return drops. */
  droppedLines: readonly string[];
  label: string;
}

export interface RepeatedHookLine {
  /** First original wording. */
  text: string;
  normalizedText: string;
  count: number;
  positions: readonly { blockIndex: number; lineIndex: number }[];
  shareOfHookLines: number;
}

export interface RepeatedHookPhrase {
  phrase: string;
  wordCount: number;
  count: number;
  blockIndexes: readonly number[];
  /** Occurrence words over total hook words (can exceed a share when
   * phrases overlap, so it is reported as coverage, not a share). */
  wordCoverage: number;
}

export interface TitlePhraseReading {
  title: string;
  occurrencesInHook: number;
  occurrencesOverall: number;
  hookLineIndexes: readonly number[];
}

export interface HookRepetitionResult {
  hookBlocks: readonly HookBlock[];
  /** Each later block compared with the first. */
  returns: readonly HookReturnComparison[];
  repeatedLines: readonly RepeatedHookLine[];
  repeatedPhrases: readonly RepeatedHookPhrase[];
  titlePhrase: TitlePhraseReading | null;
  hookLineCount: number;
  totalLineCount: number;
  hookShareOfLines: number;
  hookWordCount: number;
  totalWordCount: number;
  hookShareOfWords: number;
  firstHookLineIndex: number | null;
  /** Written lines between one hook block's end and the next start. */
  gapsBetweenReturns: readonly number[];
  meanGapBetweenReturns: number | null;
  uniqueHookLineShare: number;
  repeatedHookLineShare: number;
  label: string;
  notes: readonly string[];
}

const HOOK_KINDS: ReadonlySet<string> = new Set(["hook", "chorus", "refrain"]);
const HOOK_LABEL_PATTERN = /^(hook|chorus|refrain)\b/i;

function isHookLine(line: ParsedLine): boolean {
  if (line.sectionKind && HOOK_KINDS.has(line.sectionKind)) return true;
  return line.section !== null && HOOK_LABEL_PATTERN.test(line.section);
}

function patternFor(normalizedLines: readonly string[]): string {
  const assigned = new Map<string, string>();
  return normalizedLines
    .map((text) => {
      let letter = assigned.get(text);
      if (!letter) {
        const n = assigned.size;
        letter =
          n < 26
            ? String.fromCharCode(65 + n)
            : `${String.fromCharCode(65 + (n % 26))}${Math.floor(n / 26)}`;
        assigned.set(text, letter);
      }
      return letter;
    })
    .join("");
}

function multisetDiff(
  from: readonly ParsedLine[],
  against: readonly ParsedLine[],
): string[] {
  const remaining = new Map<string, number>();
  for (const line of against) {
    remaining.set(line.normalizedText, (remaining.get(line.normalizedText) ?? 0) + 1);
  }
  const out: string[] = [];
  for (const line of from) {
    const count = remaining.get(line.normalizedText) ?? 0;
    if (count > 0) remaining.set(line.normalizedText, count - 1);
    else out.push(line.text.trim());
  }
  return out;
}

function hookRepetition(
  parsed: ParsedInput,
  input: RapDepthInput,
): HookRepetitionResult {
  const notes: string[] = [];
  const written = parsed.lines.filter((line) => line.tokens.length > 0);

  // Contiguous hook runs; a label/kind change starts a new block.
  interface RawBlock {
    label: string;
    kind: string;
    lines: ParsedLine[];
  }
  const rawBlocks: RawBlock[] = [];
  for (const line of parsed.lines) {
    if (!isHookLine(line) || line.tokens.length === 0) continue;
    const label = line.section ?? line.sectionKind ?? "hook";
    const kind = line.sectionKind ?? label.toLowerCase().split(/\s+/)[0];
    const last = rawBlocks[rawBlocks.length - 1];
    const previous = last?.lines[last.lines.length - 1];
    if (
      last &&
      previous &&
      previous.lineIndex === line.lineIndex - 1 &&
      last.label === label &&
      last.kind === kind
    ) {
      last.lines.push(line);
    } else {
      rawBlocks.push({ label, kind, lines: [line] });
    }
  }

  const hookBlocks: HookBlock[] = rawBlocks.map((block, index) => {
    const counts = new Map<string, number>();
    for (const line of block.lines) {
      counts.set(line.normalizedText, (counts.get(line.normalizedText) ?? 0) + 1);
    }
    return {
      index,
      label: block.label,
      kind: block.kind,
      startLineIndex: block.lines[0].lineIndex,
      endLineIndex: block.lines[block.lines.length - 1].lineIndex,
      lineCount: block.lines.length,
      wordCount: block.lines.reduce((sum, l) => sum + l.tokens.length, 0),
      lines: block.lines.map((l) => l.text),
      pattern: patternFor(block.lines.map((l) => l.normalizedText)),
      uniqueLineCount: counts.size,
      repeatedLineCount: block.lines.filter(
        (l) => (counts.get(l.normalizedText) ?? 0) > 1,
      ).length,
    };
  });

  const hookLines = rawBlocks.flatMap((block) => block.lines);
  const hookLineCount = hookLines.length;
  const hookWordCount = hookBlocks.reduce((sum, b) => sum + b.wordCount, 0);
  const totalWordCount = written.reduce((sum, l) => sum + l.tokens.length, 0);

  const returns: HookReturnComparison[] = rawBlocks.slice(1).map((block, i) => {
    const first = rawBlocks[0];
    const addedLines = multisetDiff(block.lines, first.lines);
    const droppedLines = multisetDiff(first.lines, block.lines);
    // Multiset intersection size, computed directly:
    const firstCounts = new Map<string, number>();
    for (const line of first.lines) {
      firstCounts.set(line.normalizedText, (firstCounts.get(line.normalizedText) ?? 0) + 1);
    }
    let intersection = 0;
    for (const line of block.lines) {
      const count = firstCounts.get(line.normalizedText) ?? 0;
      if (count > 0) {
        intersection += 1;
        firstCounts.set(line.normalizedText, count - 1);
      }
    }
    const vocab = (lines: readonly ParsedLine[]) =>
      new Set(lines.flatMap((l) => l.tokens.map((t) => t.word)));
    const firstVocab = vocab(first.lines);
    const blockVocab = vocab(block.lines);
    const union = new Set([...firstVocab, ...blockVocab]);
    const sharedVocab = [...blockVocab].filter((w) => firstVocab.has(w)).length;
    const exactRepeat = addedLines.length === 0 && droppedLines.length === 0;
    return {
      blockIndex: i + 1,
      comparedToBlockIndex: 0 as const,
      exactRepeat,
      sharedLineShare:
        Math.max(block.lines.length, first.lines.length) > 0
          ? intersection / Math.max(block.lines.length, first.lines.length)
          : 0,
      tokenJaccard: union.size > 0 ? sharedVocab / union.size : 0,
      addedLines,
      droppedLines,
      label: exactRepeat
        ? `Hook return ${i + 2} repeats the first hook line for line.`
        : `Hook return ${i + 2} varies the first hook: ${addedLines.length} added line${addedLines.length === 1 ? "" : "s"}, ${droppedLines.length} dropped.`,
    };
  });

  // Repeated lines across all hook blocks.
  const lineGroups = new Map<
    string,
    { text: string; positions: { blockIndex: number; lineIndex: number }[] }
  >();
  rawBlocks.forEach((block, blockIndex) => {
    for (const line of block.lines) {
      const group = lineGroups.get(line.normalizedText) ?? {
        text: line.text.trim(),
        positions: [],
      };
      group.positions.push({ blockIndex, lineIndex: line.lineIndex });
      lineGroups.set(line.normalizedText, group);
    }
  });
  const repeatedLines: RepeatedHookLine[] = [...lineGroups.entries()]
    .filter(([, group]) => group.positions.length >= 2)
    .map(([normalizedText, group]) => ({
      text: group.text,
      normalizedText,
      count: group.positions.length,
      positions: group.positions,
      shareOfHookLines:
        hookLineCount > 0 ? group.positions.length / hookLineCount : 0,
    }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        a.positions[0].lineIndex - b.positions[0].lineIndex,
    );
  const repeatedHookLineTotal = repeatedLines.reduce(
    (sum, line) => sum + line.count,
    0,
  );

  // Repeated phrases (2–5 words) inside hook lines, maximal first:
  // a phrase wholly contained in a longer repeated phrase is folded.
  interface PhraseCandidate {
    phrase: string;
    wordCount: number;
    positions: { blockIndex: number; lineIndex: number; wordStart: number }[];
  }
  const phraseGroups = new Map<string, PhraseCandidate>();
  rawBlocks.forEach((block, blockIndex) => {
    for (const line of block.lines) {
      const words = line.tokens.map((t) => t.word);
      for (let length = 2; length <= 5; length++) {
        for (let start = 0; start + length <= words.length; start++) {
          const slice = words.slice(start, start + length);
          if (slice.every((w) => FUNCTION_WORDS.has(w))) continue;
          const phrase = slice.join(" ");
          const group = phraseGroups.get(phrase) ?? {
            phrase,
            wordCount: length,
            positions: [],
          };
          group.positions.push({
            blockIndex,
            lineIndex: line.lineIndex,
            wordStart: start,
          });
          phraseGroups.set(phrase, group);
        }
      }
    }
  });
  const phraseCandidates = [...phraseGroups.values()]
    .filter((group) => group.positions.length >= 2)
    .sort(
      (a, b) =>
        b.wordCount - a.wordCount ||
        b.positions.length - a.positions.length ||
        a.positions[0].lineIndex - b.positions[0].lineIndex,
    );
  const acceptedPhrases: PhraseCandidate[] = [];
  for (const candidate of phraseCandidates) {
    const contained = candidate.positions.every((position) =>
      acceptedPhrases.some((other) =>
        other.positions.some(
          (o) =>
            o.lineIndex === position.lineIndex &&
            o.wordStart <= position.wordStart &&
            position.wordStart + candidate.wordCount <=
              o.wordStart + other.wordCount,
        ),
      ),
    );
    if (!contained) acceptedPhrases.push(candidate);
    if (acceptedPhrases.length >= 50) break;
  }
  const repeatedPhrases: RepeatedHookPhrase[] = acceptedPhrases
    .map((candidate) => ({
      phrase: candidate.phrase,
      wordCount: candidate.wordCount,
      count: candidate.positions.length,
      blockIndexes: [
        ...new Set(candidate.positions.map((p) => p.blockIndex)),
      ].sort((a, b) => a - b),
      wordCoverage:
        hookWordCount > 0
          ? (candidate.positions.length * candidate.wordCount) / hookWordCount
          : 0,
    }))
    .sort(
      (a, b) => b.count - a.count || b.wordCount - a.wordCount,
    );

  // Title phrase occurrences.
  let titlePhrase: TitlePhraseReading | null = null;
  const titleWords = (input.title ?? "")
    .toLowerCase()
    .match(/[a-z0-9à-öø-ÿ']+/g)
    ?.map(normalizeWord)
    .filter(Boolean);
  if (titleWords && titleWords.length > 0) {
    const countIn = (lines: readonly ParsedLine[]) => {
      let occurrences = 0;
      const lineIndexes: number[] = [];
      for (const line of lines) {
        const words = line.tokens.map((t) => t.word);
        for (let start = 0; start + titleWords.length <= words.length; start++) {
          if (titleWords.every((word, i) => words[start + i] === word)) {
            occurrences += 1;
            if (!lineIndexes.includes(line.lineIndex)) {
              lineIndexes.push(line.lineIndex);
            }
            start += titleWords.length - 1;
          }
        }
      }
      return { occurrences, lineIndexes };
    };
    const inHook = countIn(hookLines);
    titlePhrase = {
      title: input.title?.trim() ?? "",
      occurrencesInHook: inHook.occurrences,
      occurrencesOverall: countIn(written).occurrences,
      hookLineIndexes: inHook.lineIndexes,
    };
  }

  const gapsBetweenReturns: number[] = [];
  for (let i = 1; i < hookBlocks.length; i++) {
    gapsBetweenReturns.push(
      hookBlocks[i].startLineIndex - hookBlocks[i - 1].endLineIndex - 1,
    );
  }

  if (hookBlocks.length === 0) {
    notes.push(
      written.length === 0
        ? "No written lines were supplied, so hook repetition has nothing to count."
        : "No section was labeled hook, chorus, or refrain, so no hook block is read; repeated lines elsewhere are described by the other readings, not promoted to a hook by guesswork.",
    );
  } else if (hookBlocks.length === 1) {
    notes.push(
      "The hook appears once in the input; return and variation readings need a second labeled hook block.",
    );
  }
  notes.push(
    "Repetition counts describe how often words return. Whether a hook stays with a listener is melody, delivery, and listening, which this reading does not judge.",
  );

  const label =
    hookBlocks.length === 0
      ? "No labeled hook section in the input."
      : `Hook appears in ${hookBlocks.length} block${hookBlocks.length === 1 ? "" : "s"} ` +
        `(${hookLineCount} of ${written.length} written lines); ` +
        (returns.length === 0
          ? "no return to compare."
          : `${returns.filter((r) => r.exactRepeat).length} of ${returns.length} return${returns.length === 1 ? "" : "s"} repeat${returns.length === 1 ? "s" : ""} the first hook exactly.`);

  return {
    hookBlocks,
    returns,
    repeatedLines,
    repeatedPhrases,
    titlePhrase,
    hookLineCount,
    totalLineCount: written.length,
    hookShareOfLines: written.length > 0 ? hookLineCount / written.length : 0,
    hookWordCount,
    totalWordCount,
    hookShareOfWords: totalWordCount > 0 ? hookWordCount / totalWordCount : 0,
    firstHookLineIndex: hookBlocks.length > 0 ? hookBlocks[0].startLineIndex : null,
    gapsBetweenReturns,
    meanGapBetweenReturns:
      gapsBetweenReturns.length > 0
        ? gapsBetweenReturns.reduce((sum, gap) => sum + gap, 0) /
          gapsBetweenReturns.length
        : null,
    uniqueHookLineShare:
      hookLineCount > 0 ? lineGroups.size / hookLineCount : 0,
    repeatedHookLineShare:
      hookLineCount > 0 ? repeatedHookLineTotal / hookLineCount : 0,
    label,
    notes,
  };
}

/** Hook return, variation, and internal repetition, described. */
export function analyzeHookRepetition(
  input: RapDepthInput,
): HookRepetitionResult {
  return hookRepetition(parseInput(input), input);
}

/* ------------------------------------------------------------------ */
/* Aggregator                                                          */
/* ------------------------------------------------------------------ */

export interface RapDepthAnalysis {
  version: typeof RAP_DEPTH_VERSION;
  chains: MultisyllabicChainResult;
  internal: InternalRhymeDensityResult;
  punchline: PunchlineResult;
  hook: HookRepetitionResult;
  coverage: {
    totalTokens: number;
    knownPronunciationTokens: number;
    unknownWordCount: number;
    /** Distinct unknown words, alphabetical, capped at 100. */
    unknownWords: readonly string[];
  };
  /** True when any rhyme reading leaned on spelling tails. */
  estimated: boolean;
  assumptions: readonly string[];
  notes: readonly string[];
  /** One descriptive line per reading, in feature order. */
  summary: readonly string[];
}

/** All four rap-depth readings over one parse of the input. */
export function analyzeRapDepth(input: RapDepthInput): RapDepthAnalysis {
  const parsed = parseInput(input);
  const chains = findChains(parsed, input);
  const internal = internalDensity(parsed);
  const punchlineResult = punchline(parsed);
  const hook = hookRepetition(parsed, input);

  const assumptions: string[] = [
    "Voice and section attribution are read as supplied; lines with no voice are counted under the default voice name, never assigned to a guessed speaker.",
    "Hook blocks are only the sections labeled hook, chorus, or refrain.",
    "Identical repeated wording is repetition, not rhyme, in every reading.",
  ];
  if (parsed.estimated) {
    assumptions.push(
      "Words without a supplied pronunciation are read from spelling tails and labeled estimated.",
    );
  }

  const notes = [
    ...new Set([
      ...chains.notes,
      ...internal.notes,
      ...punchlineResult.notes,
      ...hook.notes,
    ]),
  ];

  const summary: string[] = [
    chains.chainCount === 0
      ? "Multisyllabic chains: none observed."
      : `Multisyllabic chains: ${chains.chainCount} chain${chains.chainCount === 1 ? "" : "s"}, longest tail ${chains.longestSpanSyllables} syllables.`,
    `Internal rhyme: ${internal.overall.label}`,
    punchlineResult.pairs.length === 0
      ? "Punchline shapes: no setup/payoff candidate pair observed."
      : `Punchline shapes: ${punchlineResult.pairs.length} candidate setup/payoff pair${punchlineResult.pairs.length === 1 ? "" : "s"} (${punchlineResult.countsByRole.setup} setup markers, ${punchlineResult.countsByRole.payoff} payoff markers).`,
    `Hook repetition: ${hook.label}`,
  ];

  return {
    version: RAP_DEPTH_VERSION,
    chains,
    internal,
    punchline: punchlineResult,
    hook,
    coverage: {
      totalTokens: parsed.totalTokens,
      knownPronunciationTokens: parsed.knownTokens,
      unknownWordCount: parsed.unknownWords.length,
      unknownWords: parsed.unknownWords.slice(0, 100),
    },
    estimated: parsed.estimated,
    assumptions,
    notes,
    summary,
  };
}
