// Refrain depth analyzer (wave 20, lane 3; the returning line and
// what its returns build across a whole piece — descriptive readings
// in the engine's §4.0 spirit).
//
// Neighbouring modules already read nearby ground, and this one is
// careful not to re-read it:
//   - music/hookDepth.ts reads hook occurrences the writer has
//     stated, with their notes, onsets, and placement. Here nothing
//     is stated: returning lines are found in the text itself, in
//     any form — ballad, villanelle-shaped poem, chant, lyric,
//     monologue, letter, or prose laid out in lines.
//   - engine/rapDepth.ts reads blocks the writer labeled hook,
//     chorus, or refrain. A label alone promotes nothing here: a
//     labeled refrain written once is counted as labeled and left
//     there, while an unlabeled line that keeps returning is read
//     in full. The two readings answer different questions.
//   - engine/rhetoric.ts reads successive-clause schemes (anaphora,
//     epistrophe, symploce). A refrain returns after other lines
//     have intervened; that distance — the gap, the stanza it lands
//     in, the verse it answers — is this module's subject.
//   - engine/cadenceDepth.ts reads phrase lengths and pauses;
//     engine/prosody.ts reads line openings and endings. Neither
//     follows one line through all of its returns.
// This module asks the return-architecture questions those leave
// open, over lines that may carry a voice label, a section, and a
// stanza position:
//   - repeated lines: which normalized lines return, how often,
//     in which exact written variants, and what share of the
//     piece's lines and words the returns carry;
//   - refrain blocks: multi-line sequences that return together,
//     the burden or chorus unit as written, maximal sequences
//     only, with the lines they cover;
//   - incremental variation: wordings that return changed —
//     sharing an opening or closing anchor and most of their
//     words — the folk-ballad shape where the refrain itself
//     carries the story forward a word at a time;
//   - placement and periodicity: the gaps between returns in
//     written lines, even or varied spacing, where in each stanza
//     returns land, stanza coverage, thirds, and whether the
//     refrain/non-refrain pattern settles into an exact cycle;
//   - burden and frame: stanza-closing and stanza-opening
//     returns, a first line that is also the last, and which
//     voices and sections carry the returning lines;
//   - named shapes: exact operational matches (twin-refrain
//     alternation, burden after every stanza, frame refrain,
//     incremental refrain, and kin), every match listed, none
//     declared the piece's form or identity.
//
// Descriptive, not a grade: there is deliberately no score, rank,
// severity, or error field anywhere in this module. A piece with
// no returning line, a chant of one word returning forty times, a
// burden after every stanza, and a refrain that changes at every
// return are each described as what they are; all of those shapes
// have long traditions behind them. Return counts say how often
// words come back; they say nothing about whether a refrain is
// memorable, which is melody, delivery, and listening.
//
// Honesty rules, same as the rest of the engine: identity is read
// at two depths and both are reported — normalized words (case,
// punctuation, and spacing set aside) decide the family, and the
// exact written variants stand beside it, so a return that gains
// an exclamation mark is visible as exactly that. A repeated line
// is a textual return, not proof of intent: a line can return by
// refrain craft, by quotation, or by a writer pasting a draft
// twice, and the page alone does not say which. Variant families
// are chained by pairwise likeness, so the weakest link is
// reported beside the family it holds together. Tables follow
// first appearance or stated count order, never worth; unlabelled
// lines are never assigned a guessed voice or section.
//
// Pure functions only: no storage, no DOM, no clock, no randomness.

import { ORIGINAL_PROVENANCE, type Provenance } from "./types";

export const REFRAIN_DEPTH_VERSION = "refrain-depth-1";

/** Written lines read in one piece; more are counted and named. */
export const MAX_REFRAIN_LINES = 20_000;
/** Returning-line families listed; the family count stays exact. */
export const MAX_REFRAIN_FAMILIES_LISTED = 24;
/** Exact written variants listed per family; the count stays exact. */
export const MAX_REFRAIN_VARIANTS_LISTED = 12;
/** Returning blocks listed; the block count stays exact. */
export const MAX_REFRAIN_BLOCKS_LISTED = 24;
/** Variant families listed; the family count stays exact. */
export const MAX_VARIANT_FAMILIES_LISTED = 24;
/** Wordings listed per variant family; the count stays exact. */
export const MAX_VARIANT_WORDINGS_LISTED = 24;
/** Stanza rows listed in placement; the stanza count stays exact. */
export const MAX_REFRAIN_STANZAS_LISTED = 512;
/** Voice/section rows listed; the row count stays exact. */
export const MAX_REFRAIN_GROUPS_LISTED = 128;
/**
 * Pairwise likeness checks for variant families. Past the cap,
 * families are read from the pairs checked so far and the reading
 * says so; exact repeated lines are never capped this way.
 */
export const MAX_VARIANT_PAIR_CHECKS = 100_000;
/** Default returns a line needs before it reads as returning. */
export const DEFAULT_MIN_REPEAT_COUNT = 2;
/** Default shortest line, in words, read as a returning line. */
export const DEFAULT_MIN_REFRAIN_LINE_WORDS = 1;
/** Default shared opening/closing words anchoring a variant pair. */
export const DEFAULT_VARIANT_ANCHOR_WORDS = 2;
/** Default shared-word likeness (Dice) for a variant pair. */
export const DEFAULT_VARIANT_MIN_SIMILARITY = 0.5;
/** Default longest returning block read, in lines. */
export const DEFAULT_MAX_REFRAIN_BLOCK_LINES = 12;

/* ------------------------------------------------------------------ */
/* Feature catalog                                                     */
/* ------------------------------------------------------------------ */

export type RefrainDepthFeatureId =
  | "repeated-lines"
  | "refrain-blocks"
  | "incremental-variation"
  | "placement-periodicity"
  | "burden-and-frame"
  | "named-shapes";

export interface RefrainDepthFeature {
  id: RefrainDepthFeatureId;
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
  version: REFRAIN_DEPTH_VERSION,
  note: "Original authored descriptions of standard refrain shapes; no verse, song, examples, or wording copied from any text.",
};

function feature(
  partial: Omit<RefrainDepthFeature, "provenance">,
): RefrainDepthFeature {
  return { ...partial, provenance: FEATURE_PROVENANCE };
}

export const REFRAIN_DEPTH_FEATURES: readonly RefrainDepthFeature[] = [
  feature({
    id: "repeated-lines",
    name: "Repeated lines (the returning line)",
    tradition: "ballad, chant, hymn, and song practice: a line the piece keeps coming back to",
    definition:
      "Lines whose normalized words return at least as many times as the stated minimum, each family gathered with every occurrence's position, stanza, voice, and section, the exact written variants inside the family, and the share of the piece's lines and words the returns carry.",
    detection:
      "Each written line is normalized to its words — case, punctuation, and spacing set aside, apostrophes kept inside words — and identical normalized lines form one family. The exact text as written is kept beside the family, so a return that changes only its terminal mark reads as one family with two written variants.",
    limits:
      "A textual return is not proof of refrain intent: quotation, a repeated stage direction, or a pasted draft return the same way on the page. Normalization also sets aside real differences — a line returning in a different voice or with different emphasis is the same family here, with the voice table beside it to re-read.",
    example: "and the bell rings over the water (closing three stanzas)",
  }),
  feature({
    id: "refrain-blocks",
    name: "Refrain blocks (returning sequences)",
    tradition: "burden and chorus practice: a unit of lines that returns together",
    definition:
      "Sequences of two or more consecutive lines that return as a sequence — the multi-line unit a burden, chorus, or repeated stanza tail is built from — with each occurrence's starting position and the share of lines the blocks cover.",
    detection:
      "Every line sequence up to the stated maximum length is counted by its normalized lines. A sequence whose returns are exactly the returns of a longer sequence containing it is set aside as part of that longer block, so the list holds maximal blocks rather than every fragment inside them. Overlapping occurrences are counted as written.",
    limits:
      "Blocks read consecutive lines only: a refrain unit split by an intervening verse line, or returning with its lines reordered, reads as separate returning lines instead. In a chant of one repeated line, blocks of several lengths all return, and all are listed — the page does not say which length the performer hears as the unit.",
    example: "carry the light home / carry it through the winter (twice, together)",
  }),
  feature({
    id: "incremental-variation",
    name: "Incremental variation (the changing return)",
    tradition: "folk-ballad incremental repetition: the refrain that advances the story a word at a time",
    definition:
      "Families of distinct wordings that return changed — sharing an opening or closing anchor of stated length and at least the stated share of their words — with what each wording adds and sets aside against the first, and the words every wording holds in common at its opening and close.",
    detection:
      "Distinct eligible lines are paired when they share the anchor words at the opening or the close and their shared-word likeness (twice the shared words over both word counts) reaches the stated threshold. Pairs chain into families; the weakest link in each family is reported, since chaining can hold wordings that are less alike end to end.",
    limits:
      "Likeness is counted in shared words, not meaning: a return that keeps the anchor and reverses the sense still reads as a variant, and a return reworded past the threshold reads as a new line. Which wording came first is an ordering fact, not a claim about an original.",
    example: "carry the light through the winter / carry the light through the summer",
  }),
  feature({
    id: "placement-periodicity",
    name: "Placement and periodicity",
    tradition: "stanza and refrain architecture: where returns fall and how evenly they space",
    definition:
      "The gaps between a family's returns in written lines and whether they space evenly, near-evenly, or with varied spacing; where in each stanza returns land; which stanzas they cover; how returns distribute across the piece's thirds; and whether the refrain/non-refrain pattern repeats an exact cycle.",
    detection:
      "Gaps are differences of written-line positions, so blank lines and stanza breaks do not inflate them; stanza coverage is counted separately. Even spacing needs at least three returns with every gap equal; gaps differing by at most one line read as near-even. An exact cycle is the smallest pattern length whose refrain/non-refrain marks repeat for every later line, read only when at least two cycles run.",
    limits:
      "Written lines are the ruler: a return after a long verse and a return after a short one can share a gap while sitting very differently in time. Spacing describes the page, not the performance, and even spacing is a shape, not a requirement — varied spacing has its own long tradition.",
    example: "returns at lines 3, 6, and 9: gaps of 3 and 3, even spacing",
  }),
  feature({
    id: "burden-and-frame",
    name: "Burden, frame, and carriers",
    tradition: "burden after the stanza, frame lines, and call-and-response carrying",
    definition:
      "Whether returning lines close or open their stanzas, whether the piece's first line is also its last, and which voices and sections carry the returning lines — including how often a return follows a line in a different voice, the call-and-response shape on the page.",
    detection:
      "A burden family returns only as a stanza-closing line across at least two stanzas; covering every stanza is reported separately from closing the stanzas it reaches. Voice and section tables follow first appearance, with unlabelled lines counted as unlabelled. Section labels naming a refrain, chorus, hook, or burden are counted as labeled, never promoted into families by the label.",
    limits:
      "Stanza position reads the layout as written or as supplied; a burden sung after each verse but written once with a repeat mark is one written line here. Voice tables read labels the writer assigned — an unlabelled piece may still be call-and-response in performance.",
    example: "the same closing line after each stanza, carried by the group voice",
  }),
  feature({
    id: "named-shapes",
    name: "Named return shapes",
    tradition: "named refrain architectures across ballad, villanelle, chant, and song forms",
    definition:
      "Exact operational matches for return architectures — twin-refrain alternation, burden after every stanza, stanza-opening refrain, frame refrain, incremental refrain, returning block, even return spacing, adjacent repeat, refrain-and-verse alternation, a single returning line, or no returning line — every match listed with its evidence.",
    detection:
      "Each shape is a stated test over the families, blocks, variant families, and positions already read. Twin-refrain alternation, for instance, needs exactly two returning families whose merged occurrences strictly alternate; it names that alternation only, not the villanelle, whose rhyme and stanza rules are read elsewhere or not at all.",
    limits:
      "A shape match describes return architecture, not genre, form membership, or quality: a piece can match several shapes at once, and matching none is an ordinary shape with traditions of its own. Shapes are read from written lines, so repeat marks and performance repeats are invisible here.",
    example: "two returning lines alternating A B A B through the verses",
  }),
];

export const REFRAIN_DEPTH_FEATURE_IDS: readonly RefrainDepthFeatureId[] =
  REFRAIN_DEPTH_FEATURES.map((f) => f.id);

export function getRefrainDepthFeature(
  id: string,
): RefrainDepthFeature | null {
  return REFRAIN_DEPTH_FEATURES.find((f) => f.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

export interface RefrainDepthLineInput {
  text: string;
  /** Speaker/voice label as the writer assigned it. */
  voice?: string;
  /** Section label as written, e.g. "Verse 1", "Refrain". */
  section?: string;
  /**
   * Stanza the line belongs to. When absent, stanza position is
   * inferred from blank lines; when present it is read as supplied.
   */
  stanzaIndex?: number;
}

export interface RefrainDepthInput {
  lines: readonly (string | RefrainDepthLineInput)[];
  /**
   * Returns a normalized line needs to read as a returning line.
   * Default 2. Also the total occurrences a variant family needs.
   */
  minRepeatCount?: number;
  /**
   * Shortest line, in words, eligible as a returning line or a
   * variant wording. Default 1, so a one-word chant line counts.
   * Returning blocks read sequences as written regardless.
   */
  minLineWords?: number;
  /**
   * Shared opening or closing words anchoring a variant pair.
   * Default 2; a shorter line anchors on its whole length.
   */
  variantAnchorWords?: number;
  /**
   * Shared-word likeness (Dice, above 0 and at most 1) a variant
   * pair needs. Default 0.5.
   */
  variantMinSimilarity?: number;
  /** Longest returning block read, in lines. Default 12. */
  maxBlockLines?: number;
}

/** Lines as an input object, a bare line list, or one text block. */
export type RefrainDepthTextInput =
  | string
  | readonly string[]
  | RefrainDepthInput;

/* ------------------------------------------------------------------ */
/* Normalization and parsing                                           */
/* ------------------------------------------------------------------ */

const WORD_PATTERN = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;

/**
 * Normalized words of a line: letter/number runs with internal
 * apostrophes kept, lowercased, curly apostrophes straightened.
 * Punctuation, case, and spacing are set aside; the line as
 * written is kept verbatim elsewhere, so nothing is lost.
 */
export function normalizeRefrainWords(text: string): string[] {
  return [...text.matchAll(WORD_PATTERN)].map((m) =>
    m[0].toLowerCase().replace(/’/g, "'"),
  );
}

export type RefrainStanzaPosition =
  | "stanza-opening"
  | "stanza-middle"
  | "stanza-closing"
  | "single-line-stanza";

export const REFRAIN_STANZA_POSITIONS: readonly RefrainStanzaPosition[] = [
  "stanza-opening",
  "stanza-middle",
  "stanza-closing",
  "single-line-stanza",
];

export interface RefrainWrittenLine {
  /** Position among written (non-blank) lines, from 0. */
  writtenIndex: number;
  /** Position among all input lines, blank lines included. */
  lineIndex: number;
  /** The line as written, trimmed. */
  text: string;
  /** Normalized words joined by single spaces. */
  normalizedText: string;
  words: readonly string[];
  wordCount: number;
  stanzaIndex: number;
  /** Position inside its stanza, from 0, in written order. */
  positionInStanza: number;
  stanzaLineCount: number;
  stanzaPosition: RefrainStanzaPosition;
  voice: string | null;
  section: string | null;
  /** Long enough to read as a returning line at the stated minimum. */
  eligible: boolean;
}

interface ResolvedOptions {
  minRepeatCount: number;
  minLineWords: number;
  variantAnchorWords: number;
  variantMinSimilarity: number;
  maxBlockLines: number;
}

interface ParsedInput {
  lines: readonly RefrainWrittenLine[];
  omittedWrittenLineCount: number;
  stanzaCount: number;
  wordCount: number;
  options: ResolvedOptions;
  notes: readonly string[];
}

function round4(n: number): number {
  return Math.round(n * 10_000) / 10_000;
}

function minOf(values: readonly number[]): number {
  return values.reduce((best, value) => Math.min(best, value), Infinity);
}

function maxOf(values: readonly number[]): number {
  return values.reduce((best, value) => Math.max(best, value), -Infinity);
}

function plural(n: number, word: string): string {
  return n === 1 ? word : `${word}s`;
}

function normalizeInput(input: RefrainDepthTextInput): RefrainDepthInput {
  if (typeof input === "string") return { lines: input.split(/\r?\n/) };
  if (Array.isArray(input)) return { lines: input as readonly string[] };
  return input as RefrainDepthInput;
}

function resolveOptions(
  input: RefrainDepthInput,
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
  let variantMinSimilarity = DEFAULT_VARIANT_MIN_SIMILARITY;
  if (input.variantMinSimilarity !== undefined) {
    const supplied = input.variantMinSimilarity;
    if (Number.isFinite(supplied) && supplied > 0 && supplied <= 1) {
      variantMinSimilarity = supplied;
    } else {
      notes.push(
        `The supplied variant likeness threshold (${supplied}) was set aside: it must be above 0 and at most 1. The stated default (${DEFAULT_VARIANT_MIN_SIMILARITY}) was read instead.`,
      );
    }
  }
  return {
    minRepeatCount: whole(
      input.minRepeatCount,
      DEFAULT_MIN_REPEAT_COUNT,
      2,
      100,
      "minimum repeat count",
    ),
    minLineWords: whole(
      input.minLineWords,
      DEFAULT_MIN_REFRAIN_LINE_WORDS,
      1,
      50,
      "minimum refrain line words",
    ),
    variantAnchorWords: whole(
      input.variantAnchorWords,
      DEFAULT_VARIANT_ANCHOR_WORDS,
      1,
      6,
      "variant anchor words",
    ),
    variantMinSimilarity,
    maxBlockLines: whole(
      input.maxBlockLines,
      DEFAULT_MAX_REFRAIN_BLOCK_LINES,
      2,
      32,
      "maximum block lines",
    ),
  };
}

function parseInput(input: RefrainDepthTextInput): ParsedInput {
  const optionsInput = normalizeInput(input);
  const notes: string[] = [];
  const options = resolveOptions(optionsInput, notes);
  const rawLines = optionsInput.lines.map((line) =>
    typeof line === "string" ? { text: line } : line,
  );

  interface Draft {
    writtenIndex: number;
    lineIndex: number;
    text: string;
    words: string[];
    stanzaIndex: number;
    voice: string | null;
    section: string | null;
  }
  const drafts: Draft[] = [];
  let omittedWrittenLineCount = 0;
  let inferredStanza = 0;
  let afterBlank = false;
  let sawWritten = false;

  rawLines.forEach((raw, lineIndex) => {
    const words = normalizeRefrainWords(raw.text);
    if (words.length === 0) {
      afterBlank = true;
      return;
    }
    if (afterBlank && sawWritten) inferredStanza++;
    afterBlank = false;
    sawWritten = true;
    if (drafts.length >= MAX_REFRAIN_LINES) {
      omittedWrittenLineCount++;
      return;
    }
    drafts.push({
      writtenIndex: drafts.length,
      lineIndex,
      text: raw.text.trim(),
      words,
      stanzaIndex: raw.stanzaIndex ?? inferredStanza,
      voice: raw.voice?.trim() ? raw.voice.trim() : null,
      section: raw.section?.trim() ? raw.section.trim() : null,
    });
  });

  // Stanza position reads written order within each stanza value,
  // whether the value was supplied or inferred from blank lines.
  const stanzaTotals = new Map<number, number>();
  for (const draft of drafts) {
    stanzaTotals.set(
      draft.stanzaIndex,
      (stanzaTotals.get(draft.stanzaIndex) ?? 0) + 1,
    );
  }
  const stanzaSeen = new Map<number, number>();
  const lines: RefrainWrittenLine[] = drafts.map((draft) => {
    const positionInStanza = stanzaSeen.get(draft.stanzaIndex) ?? 0;
    stanzaSeen.set(draft.stanzaIndex, positionInStanza + 1);
    const stanzaLineCount = stanzaTotals.get(draft.stanzaIndex) ?? 1;
    const stanzaPosition: RefrainStanzaPosition =
      stanzaLineCount === 1
        ? "single-line-stanza"
        : positionInStanza === 0
          ? "stanza-opening"
          : positionInStanza === stanzaLineCount - 1
            ? "stanza-closing"
            : "stanza-middle";
    return {
      writtenIndex: draft.writtenIndex,
      lineIndex: draft.lineIndex,
      text: draft.text,
      normalizedText: draft.words.join(" "),
      words: draft.words,
      wordCount: draft.words.length,
      stanzaIndex: draft.stanzaIndex,
      positionInStanza,
      stanzaLineCount,
      stanzaPosition,
      voice: draft.voice,
      section: draft.section,
      eligible: draft.words.length >= options.minLineWords,
    };
  });

  if (omittedWrittenLineCount > 0) {
    notes.push(
      `${omittedWrittenLineCount} written ${plural(omittedWrittenLineCount, "line")} past the first ${MAX_REFRAIN_LINES} were counted here and left out of the readings, so every figure describes the lines read.`,
    );
  }
  return {
    lines,
    omittedWrittenLineCount,
    stanzaCount: stanzaTotals.size,
    wordCount: lines.reduce((sum, line) => sum + line.wordCount, 0),
    options,
    notes,
  };
}

/* ------------------------------------------------------------------ */
/* Shared statistics                                                   */
/* ------------------------------------------------------------------ */

export interface RefrainGapStats {
  count: number;
  mean: number | null;
  median: number | null;
  min: number | null;
  max: number | null;
}

function gapStats(values: readonly number[]): RefrainGapStats {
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

export interface RefrainLabelCount {
  /** Label as written; null gathers the unlabelled lines. */
  label: string | null;
  count: number;
}

/** Label counts in first-appearance order, unlabelled last. */
function labelCounts(
  labels: readonly (string | null)[],
): RefrainLabelCount[] {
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

/* ------------------------------------------------------------------ */
/* 1. Repeated lines                                                   */
/* ------------------------------------------------------------------ */

export interface RefrainExactVariant {
  /** The line exactly as written (trimmed), case and marks kept. */
  text: string;
  count: number;
  writtenIndexes: readonly number[];
}

export interface RefrainLineFamily {
  normalizedText: string;
  /** First occurrence as written. */
  displayText: string;
  words: readonly string[];
  wordCount: number;
  /** Occurrences of the normalized line. */
  count: number;
  /** Returns after the first occurrence: count − 1. */
  returnCount: number;
  writtenIndexes: readonly number[];
  lineIndexes: readonly number[];
  stanzaIndexes: readonly number[];
  /** Distinct stanzas the family reaches. */
  stanzaCount: number;
  /** Written-line gaps between successive occurrences. */
  gaps: readonly number[];
  gapStats: RefrainGapStats;
  /** Occurrences immediately following the previous occurrence. */
  adjacentRepeatCount: number;
  firstWrittenIndex: number;
  lastWrittenIndex: number;
  /**
   * Position shares across the written lines: 0 at the first line,
   * 1 at the last. A one-line piece reads 0.
   */
  firstPositionShare: number;
  lastPositionShare: number;
  totalWords: number;
  /** Exact written variants, most frequent then first appearance. */
  exactVariants: readonly RefrainExactVariant[];
  exactVariantCount: number;
  omittedExactVariantCount: number;
  /** True when every occurrence is written identically. */
  exactTextUniform: boolean;
  stanzaPositions: readonly RefrainLabelCount[];
  voices: readonly RefrainLabelCount[];
  sections: readonly RefrainLabelCount[];
}

interface FamilyInternal {
  family: RefrainLineFamily;
  occurrences: readonly RefrainWrittenLine[];
}

function positionShare(writtenIndex: number, lineCount: number): number {
  return lineCount <= 1 ? 0 : round4(writtenIndex / (lineCount - 1));
}

function buildFamilies(parsed: ParsedInput): FamilyInternal[] {
  const byNormalized = new Map<string, RefrainWrittenLine[]>();
  for (const line of parsed.lines) {
    if (!line.eligible) continue;
    const group = byNormalized.get(line.normalizedText);
    if (group) group.push(line);
    else byNormalized.set(line.normalizedText, [line]);
  }
  const families: FamilyInternal[] = [];
  for (const occurrences of byNormalized.values()) {
    if (occurrences.length < parsed.options.minRepeatCount) continue;
    const first = occurrences[0];
    const writtenIndexes = occurrences.map((line) => line.writtenIndex);
    const gaps = gapsOf(writtenIndexes);

    const variantMap = new Map<string, number[]>();
    for (const line of occurrences) {
      const indexes = variantMap.get(line.text);
      if (indexes) indexes.push(line.writtenIndex);
      else variantMap.set(line.text, [line.writtenIndex]);
    }
    const allVariants: RefrainExactVariant[] = [...variantMap.entries()]
      .map(([text, indexes]) => ({
        text,
        count: indexes.length,
        writtenIndexes: indexes,
      }))
      .sort(
        (a, b) =>
          b.count - a.count || a.writtenIndexes[0] - b.writtenIndexes[0],
      );

    families.push({
      occurrences,
      family: {
        normalizedText: first.normalizedText,
        displayText: first.text,
        words: first.words,
        wordCount: first.wordCount,
        count: occurrences.length,
        returnCount: occurrences.length - 1,
        writtenIndexes,
        lineIndexes: occurrences.map((line) => line.lineIndex),
        stanzaIndexes: occurrences.map((line) => line.stanzaIndex),
        stanzaCount: new Set(occurrences.map((line) => line.stanzaIndex))
          .size,
        gaps,
        gapStats: gapStats(gaps),
        adjacentRepeatCount: gaps.filter((gap) => gap === 1).length,
        firstWrittenIndex: writtenIndexes[0],
        lastWrittenIndex: writtenIndexes[writtenIndexes.length - 1],
        firstPositionShare: positionShare(
          writtenIndexes[0],
          parsed.lines.length,
        ),
        lastPositionShare: positionShare(
          writtenIndexes[writtenIndexes.length - 1],
          parsed.lines.length,
        ),
        totalWords: first.wordCount * occurrences.length,
        exactVariants: allVariants.slice(0, MAX_REFRAIN_VARIANTS_LISTED),
        exactVariantCount: allVariants.length,
        omittedExactVariantCount: Math.max(
          0,
          allVariants.length - MAX_REFRAIN_VARIANTS_LISTED,
        ),
        exactTextUniform: allVariants.length === 1,
        stanzaPositions: labelCounts(
          occurrences.map((line) => line.stanzaPosition),
        ),
        voices: labelCounts(occurrences.map((line) => line.voice)),
        sections: labelCounts(occurrences.map((line) => line.section)),
      },
    });
  }
  // Listing order: most returns first, then first appearance. An
  // ordering for reading, not a ranking of worth.
  return families.sort(
    (a, b) =>
      b.family.count - a.family.count ||
      a.family.firstWrittenIndex - b.family.firstWrittenIndex,
  );
}

export interface RepeatedRefrainLinesResult {
  writtenLineCount: number;
  omittedWrittenLineCount: number;
  stanzaCount: number;
  wordCount: number;
  /** Distinct normalized lines among all written lines. */
  distinctNormalizedLineCount: number;
  /** Distinct normalized lines eligible at the stated minimum. */
  eligibleDistinctLineCount: number;
  /** Eligible distinct lines written once. */
  singleUseLineCount: number;
  /** Returning families, most returns then first appearance. */
  families: readonly RefrainLineFamily[];
  familyCount: number;
  omittedFamilyCount: number;
  /** Written lines that belong to a returning family. */
  refrainLineCount: number;
  /** Share of written lines in a returning family, 0–1. */
  refrainLineShare: number;
  refrainWordCount: number;
  /** Share of all words carried by returning lines, 0–1. */
  refrainWordShare: number;
  /** Largest return count of any family; 0 when none return. */
  mostReturns: number;
  /** Normalized texts at that count, in listing order. */
  mostReturnedTexts: readonly string[];
  minRepeatCount: number;
  minLineWords: number;
  notes: readonly string[];
}

function repeatedLinesResult(
  parsed: ParsedInput,
  families: readonly FamilyInternal[],
): RepeatedRefrainLinesResult {
  const distinct = new Set(parsed.lines.map((line) => line.normalizedText));
  const eligibleCounts = new Map<string, number>();
  for (const line of parsed.lines) {
    if (line.eligible) {
      eligibleCounts.set(
        line.normalizedText,
        (eligibleCounts.get(line.normalizedText) ?? 0) + 1,
      );
    }
  }
  const refrainLineCount = families.reduce(
    (sum, entry) => sum + entry.family.count,
    0,
  );
  const refrainWordCount = families.reduce(
    (sum, entry) => sum + entry.family.totalWords,
    0,
  );
  const mostReturns =
    families.length > 0
      ? maxOf(families.map((entry) => entry.family.count))
      : 0;
  const notes: string[] = [...parsed.notes];
  if (parsed.lines.length === 0) {
    notes.push(
      "No written lines yet, so there are no returning lines to read. Returns appear as soon as a line comes back.",
    );
  } else if (families.length === 0) {
    notes.push(
      `No eligible line returns ${parsed.options.minRepeatCount} or more times at the stated minimums. A piece without a returning line is an ordinary shape; a refrain written once with a repeat mark, or returning reworded past recognition, would not show here.`,
    );
  } else {
    notes.push(
      "Families gather normalized words — case, punctuation, and spacing set aside — with the exact written variants beside each family. A textual return is not proof of refrain intent, and return counts say nothing about memorability.",
    );
  }
  return {
    writtenLineCount: parsed.lines.length,
    omittedWrittenLineCount: parsed.omittedWrittenLineCount,
    stanzaCount: parsed.stanzaCount,
    wordCount: parsed.wordCount,
    distinctNormalizedLineCount: distinct.size,
    eligibleDistinctLineCount: eligibleCounts.size,
    singleUseLineCount: [...eligibleCounts.values()].filter(
      (count) => count === 1,
    ).length,
    families: families
      .slice(0, MAX_REFRAIN_FAMILIES_LISTED)
      .map((entry) => entry.family),
    familyCount: families.length,
    omittedFamilyCount: Math.max(
      0,
      families.length - MAX_REFRAIN_FAMILIES_LISTED,
    ),
    refrainLineCount,
    refrainLineShare:
      parsed.lines.length > 0
        ? round4(refrainLineCount / parsed.lines.length)
        : 0,
    refrainWordCount,
    refrainWordShare:
      parsed.wordCount > 0 ? round4(refrainWordCount / parsed.wordCount) : 0,
    mostReturns,
    mostReturnedTexts: families
      .filter((entry) => entry.family.count === mostReturns)
      .map((entry) => entry.family.normalizedText),
    minRepeatCount: parsed.options.minRepeatCount,
    minLineWords: parsed.options.minLineWords,
    notes,
  };
}

export function analyzeRepeatedRefrainLines(
  input: RefrainDepthTextInput,
): RepeatedRefrainLinesResult {
  const parsed = parseInput(input);
  return repeatedLinesResult(parsed, buildFamilies(parsed));
}

/* ------------------------------------------------------------------ */
/* 2. Refrain blocks                                                   */
/* ------------------------------------------------------------------ */

export interface RefrainBlock {
  /** Normalized lines of the block, in order. */
  normalizedLines: readonly string[];
  /** Lines of the first occurrence as written. */
  displayLines: readonly string[];
  lineLength: number;
  /** Occurrences, overlapping occurrences counted as written. */
  count: number;
  startWrittenIndexes: readonly number[];
  /** Stanza of each occurrence's first line. */
  startStanzaIndexes: readonly number[];
  gaps: readonly number[];
  gapStats: RefrainGapStats;
  wordsPerOccurrence: number;
  /** Distinct written lines this block's occurrences cover. */
  coveredLineCount: number;
}

export interface RefrainBlocksResult {
  writtenLineCount: number;
  /** Maximal returning blocks, longest then most returns then first. */
  blocks: readonly RefrainBlock[];
  blockCount: number;
  omittedBlockCount: number;
  /** Distinct written lines covered by any maximal block. */
  coveredLineCount: number;
  /** Share of written lines covered by a returning block, 0–1. */
  coveredLineShare: number;
  longestBlockLines: number;
  maxBlockLines: number;
  minRepeatCount: number;
  notes: readonly string[];
}

interface BlockEntry {
  key: string;
  normalizedLines: string[];
  starts: number[];
}

function buildBlocks(parsed: ParsedInput): RefrainBlock[] {
  const { lines, options } = parsed;
  const sequence = lines.map((line) => line.normalizedText);
  const entries = new Map<string, BlockEntry>();
  const maxLength = Math.min(options.maxBlockLines, sequence.length);
  for (let length = 2; length <= maxLength; length++) {
    for (let start = 0; start + length <= sequence.length; start++) {
      const slice = sequence.slice(start, start + length);
      const key = slice.join("\u0001");
      const entry = entries.get(key);
      if (entry) entry.starts.push(start);
      else entries.set(key, { key, normalizedLines: slice, starts: [start] });
    }
  }
  const returning = [...entries.values()].filter(
    (entry) => entry.starts.length >= options.minRepeatCount,
  );
  // A sequence is part of a longer block when a longer returning
  // sequence contains it and returns exactly as often: its returns
  // are then exactly the longer block's returns, and listing both
  // would list the burden and its fragments as separate units.
  const subsumed = new Set<string>();
  for (const entry of returning) {
    const length = entry.normalizedLines.length;
    for (let subLength = 2; subLength < length; subLength++) {
      for (let offset = 0; offset + subLength <= length; offset++) {
        const subKey = entry.normalizedLines
          .slice(offset, offset + subLength)
          .join("\u0001");
        const sub = entries.get(subKey);
        if (sub && sub.starts.length === entry.starts.length) {
          subsumed.add(subKey);
        }
      }
    }
  }
  const blocks: RefrainBlock[] = returning
    .filter((entry) => !subsumed.has(entry.key))
    .map((entry) => {
      const firstStart = entry.starts[0];
      const covered = new Set<number>();
      for (const start of entry.starts) {
        for (let i = 0; i < entry.normalizedLines.length; i++) {
          covered.add(start + i);
        }
      }
      return {
        normalizedLines: entry.normalizedLines,
        displayLines: lines
          .slice(firstStart, firstStart + entry.normalizedLines.length)
          .map((line) => line.text),
        lineLength: entry.normalizedLines.length,
        count: entry.starts.length,
        startWrittenIndexes: entry.starts,
        startStanzaIndexes: entry.starts.map(
          (start) => lines[start].stanzaIndex,
        ),
        gaps: gapsOf(entry.starts),
        gapStats: gapStats(gapsOf(entry.starts)),
        wordsPerOccurrence: lines
          .slice(firstStart, firstStart + entry.normalizedLines.length)
          .reduce((sum, line) => sum + line.wordCount, 0),
        coveredLineCount: covered.size,
      };
    });
  return blocks.sort(
    (a, b) =>
      b.lineLength - a.lineLength ||
      b.count - a.count ||
      a.startWrittenIndexes[0] - b.startWrittenIndexes[0],
  );
}

function refrainBlocksResult(
  parsed: ParsedInput,
  blocks: readonly RefrainBlock[],
): RefrainBlocksResult {
  const covered = new Set<number>();
  for (const block of blocks) {
    for (const start of block.startWrittenIndexes) {
      for (let i = 0; i < block.lineLength; i++) covered.add(start + i);
    }
  }
  const notes: string[] = [...parsed.notes];
  if (blocks.length === 0) {
    notes.push(
      "No sequence of two or more consecutive lines returns together at the stated minimums. Single returning lines, where they exist, are read in the repeated-lines reading.",
    );
  } else {
    notes.push(
      "Blocks are maximal: a sequence returning exactly when a longer sequence containing it returns is listed as part of that longer block, not beside it. Overlapping occurrences are counted as written, and block lines are read regardless of the minimum line words, since the unit is the sequence.",
    );
  }
  return {
    writtenLineCount: parsed.lines.length,
    blocks: blocks.slice(0, MAX_REFRAIN_BLOCKS_LISTED),
    blockCount: blocks.length,
    omittedBlockCount: Math.max(0, blocks.length - MAX_REFRAIN_BLOCKS_LISTED),
    coveredLineCount: covered.size,
    coveredLineShare:
      parsed.lines.length > 0
        ? round4(covered.size / parsed.lines.length)
        : 0,
    longestBlockLines:
      blocks.length > 0 ? maxOf(blocks.map((b) => b.lineLength)) : 0,
    maxBlockLines: parsed.options.maxBlockLines,
    minRepeatCount: parsed.options.minRepeatCount,
    notes,
  };
}

export function analyzeRefrainBlocks(
  input: RefrainDepthTextInput,
): RefrainBlocksResult {
  const parsed = parseInput(input);
  return refrainBlocksResult(parsed, buildBlocks(parsed));
}

/* ------------------------------------------------------------------ */
/* 3. Incremental variation                                            */
/* ------------------------------------------------------------------ */

/** Words two wordings share from the opening, in order. */
export function refrainCommonOpeningWords(
  first: readonly string[],
  second: readonly string[],
): number {
  let count = 0;
  while (
    count < first.length &&
    count < second.length &&
    first[count] === second[count]
  ) {
    count++;
  }
  return count;
}

/** Words two wordings share from the closing, in order. */
export function refrainCommonClosingWords(
  first: readonly string[],
  second: readonly string[],
): number {
  let count = 0;
  while (
    count < first.length &&
    count < second.length &&
    first[first.length - 1 - count] === second[second.length - 1 - count]
  ) {
    count++;
  }
  return count;
}

/**
 * Shared-word likeness of two wordings: twice the words they share
 * (counted with multiplicity) over both word counts. 1 when the
 * wordings hold the same words, 0 when they share none. Word order
 * is read by the opening/closing anchors, not by this figure.
 */
export function refrainWordSimilarity(
  first: readonly string[],
  second: readonly string[],
): number {
  if (first.length === 0 || second.length === 0) return 0;
  const counts = new Map<string, number>();
  for (const word of first) counts.set(word, (counts.get(word) ?? 0) + 1);
  let shared = 0;
  for (const word of second) {
    const available = counts.get(word) ?? 0;
    if (available > 0) {
      shared++;
      counts.set(word, available - 1);
    }
  }
  return round4((2 * shared) / (first.length + second.length));
}

/** Words in `later` past the multiset of `first`, in written order. */
function addedWords(
  first: readonly string[],
  later: readonly string[],
): string[] {
  const counts = new Map<string, number>();
  for (const word of first) counts.set(word, (counts.get(word) ?? 0) + 1);
  const added: string[] = [];
  for (const word of later) {
    const available = counts.get(word) ?? 0;
    if (available > 0) counts.set(word, available - 1);
    else added.push(word);
  }
  return added;
}

export type RefrainVariantAnchor = "opening" | "closing" | "both";

export interface RefrainVariantWording {
  normalizedText: string;
  displayText: string;
  words: readonly string[];
  wordCount: number;
  count: number;
  writtenIndexes: readonly number[];
  /** Likeness to the family's first wording; 1 for that wording. */
  similarityToFirst: number;
  /** Words this wording holds past the first wording's words. */
  addedWords: readonly string[];
  /** Words of the first wording this wording sets aside. */
  setAsideWords: readonly string[];
  commonOpeningWithFirst: number;
  commonClosingWithFirst: number;
}

export interface RefrainVariantFamily {
  /** Wordings in first-appearance order. */
  wordings: readonly RefrainVariantWording[];
  distinctWordingCount: number;
  omittedWordingCount: number;
  /** Occurrences across every wording. */
  totalOccurrences: number;
  writtenIndexes: readonly number[];
  gaps: readonly number[];
  gapStats: RefrainGapStats;
  firstWrittenIndex: number;
  lastWrittenIndex: number;
  /** Anchor kinds the family's links use, in catalog order. */
  anchors: readonly RefrainVariantAnchor[];
  /** Pairwise links holding the family together. */
  linkCount: number;
  /**
   * Likeness of the weakest link. Chaining can hold wordings that
   * are less alike end to end; this is the figure to re-read.
   */
  weakestLinkSimilarity: number;
  /** Words every wording shares at its opening, in order. */
  sharedOpeningWords: readonly string[];
  /**
   * Words every wording shares at its close, in order, capped so
   * opening and closing never claim the same word twice.
   */
  sharedClosingWords: readonly string[];
  minWordCount: number;
  maxWordCount: number;
}

export interface RefrainVariationResult {
  writtenLineCount: number;
  families: readonly RefrainVariantFamily[];
  familyCount: number;
  omittedFamilyCount: number;
  /** Distinct eligible wordings considered for pairing. */
  distinctWordingCount: number;
  pairChecks: number;
  pairCheckLimitReached: boolean;
  anchorWords: number;
  minSimilarity: number;
  minRepeatCount: number;
  notes: readonly string[];
}

interface DistinctWording {
  normalizedText: string;
  displayText: string;
  words: readonly string[];
  writtenIndexes: number[];
}

function buildVariantFamilies(parsed: ParsedInput): {
  families: RefrainVariantFamily[];
  distinctWordingCount: number;
  pairChecks: number;
  pairCheckLimitReached: boolean;
} {
  const { options } = parsed;
  const distinctMap = new Map<string, DistinctWording>();
  for (const line of parsed.lines) {
    if (!line.eligible) continue;
    const entry = distinctMap.get(line.normalizedText);
    if (entry) entry.writtenIndexes.push(line.writtenIndex);
    else {
      distinctMap.set(line.normalizedText, {
        normalizedText: line.normalizedText,
        displayText: line.text,
        words: line.words,
        writtenIndexes: [line.writtenIndex],
      });
    }
  }
  const distinct = [...distinctMap.values()];

  // Union-find over distinct wordings, linked by anchored likeness.
  const parent = distinct.map((_, i) => i);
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
  interface Link {
    a: number;
    b: number;
    similarity: number;
    anchor: RefrainVariantAnchor;
  }
  const links: Link[] = [];

  // Candidate pairs share an opening or closing anchor bucket, so
  // pairing never compares every wording with every other.
  const anchorKey = (words: readonly string[], fromEnd: boolean): string => {
    const take = Math.min(options.variantAnchorWords, words.length);
    return (fromEnd ? words.slice(words.length - take) : words.slice(0, take))
      .join(" ");
  };
  const buckets: number[][] = [];
  for (const fromEnd of [false, true]) {
    const byAnchor = new Map<string, number[]>();
    distinct.forEach((wording, index) => {
      const key = anchorKey(wording.words, fromEnd);
      const bucket = byAnchor.get(key);
      if (bucket) bucket.push(index);
      else byAnchor.set(key, [index]);
    });
    for (const bucket of byAnchor.values()) {
      if (bucket.length > 1) buckets.push(bucket);
    }
  }

  const seenPairs = new Set<string>();
  let pairChecks = 0;
  let pairCheckLimitReached = false;
  outer: for (const bucket of buckets) {
    for (let i = 0; i < bucket.length; i++) {
      for (let j = i + 1; j < bucket.length; j++) {
        const a = Math.min(bucket[i], bucket[j]);
        const b = Math.max(bucket[i], bucket[j]);
        const pairKey = `${a}|${b}`;
        if (seenPairs.has(pairKey)) continue;
        seenPairs.add(pairKey);
        if (pairChecks >= MAX_VARIANT_PAIR_CHECKS) {
          pairCheckLimitReached = true;
          break outer;
        }
        pairChecks++;
        const first = distinct[a];
        const second = distinct[b];
        const anchorLength = Math.min(
          options.variantAnchorWords,
          first.words.length,
          second.words.length,
        );
        const opening = refrainCommonOpeningWords(first.words, second.words);
        const closing = refrainCommonClosingWords(first.words, second.words);
        const openingAnchored = opening >= anchorLength;
        const closingAnchored = closing >= anchorLength;
        if (!openingAnchored && !closingAnchored) continue;
        const similarity = refrainWordSimilarity(first.words, second.words);
        if (similarity < options.variantMinSimilarity) continue;
        links.push({
          a,
          b,
          similarity,
          anchor:
            openingAnchored && closingAnchored
              ? "both"
              : openingAnchored
                ? "opening"
                : "closing",
        });
        const rootA = find(a);
        const rootB = find(b);
        if (rootA !== rootB) parent[rootB] = rootA;
      }
    }
  }

  const components = new Map<number, number[]>();
  distinct.forEach((_, index) => {
    const root = find(index);
    const group = components.get(root);
    if (group) group.push(index);
    else components.set(root, [index]);
  });

  const families: RefrainVariantFamily[] = [];
  for (const memberIndexes of components.values()) {
    if (memberIndexes.length < 2) continue;
    const members = memberIndexes
      .map((index) => distinct[index])
      .sort((a, b) => a.writtenIndexes[0] - b.writtenIndexes[0]);
    const totalOccurrences = members.reduce(
      (sum, member) => sum + member.writtenIndexes.length,
      0,
    );
    if (totalOccurrences < options.minRepeatCount) continue;
    const memberSet = new Set(memberIndexes);
    const familyLinks = links.filter(
      (link) => memberSet.has(link.a) && memberSet.has(link.b),
    );
    const first = members[0];
    const wordings: RefrainVariantWording[] = members.map((member) => ({
      normalizedText: member.normalizedText,
      displayText: member.displayText,
      words: member.words,
      wordCount: member.words.length,
      count: member.writtenIndexes.length,
      writtenIndexes: member.writtenIndexes,
      similarityToFirst: refrainWordSimilarity(first.words, member.words),
      addedWords: addedWords(first.words, member.words),
      setAsideWords: addedWords(member.words, first.words),
      commonOpeningWithFirst: refrainCommonOpeningWords(
        first.words,
        member.words,
      ),
      commonClosingWithFirst: refrainCommonClosingWords(
        first.words,
        member.words,
      ),
    }));
    const writtenIndexes = members
      .flatMap((member) => member.writtenIndexes)
      .sort((a, b) => a - b);
    const minWordCount = minOf(members.map((m) => m.words.length));
    let sharedOpening = minWordCount;
    let sharedClosing = minWordCount;
    for (const member of members.slice(1)) {
      sharedOpening = Math.min(
        sharedOpening,
        refrainCommonOpeningWords(first.words, member.words),
      );
      sharedClosing = Math.min(
        sharedClosing,
        refrainCommonClosingWords(first.words, member.words),
      );
    }
    sharedClosing = Math.min(sharedClosing, minWordCount - sharedOpening);
    const anchorOrder: RefrainVariantAnchor[] = ["opening", "closing", "both"];
    families.push({
      wordings: wordings.slice(0, MAX_VARIANT_WORDINGS_LISTED),
      distinctWordingCount: members.length,
      omittedWordingCount: Math.max(
        0,
        members.length - MAX_VARIANT_WORDINGS_LISTED,
      ),
      totalOccurrences,
      writtenIndexes,
      gaps: gapsOf(writtenIndexes),
      gapStats: gapStats(gapsOf(writtenIndexes)),
      firstWrittenIndex: writtenIndexes[0],
      lastWrittenIndex: writtenIndexes[writtenIndexes.length - 1],
      anchors: anchorOrder.filter((anchor) =>
        familyLinks.some((link) => link.anchor === anchor),
      ),
      linkCount: familyLinks.length,
      weakestLinkSimilarity:
        familyLinks.length > 0
          ? minOf(familyLinks.map((link) => link.similarity))
          : 0,
      sharedOpeningWords: first.words.slice(0, sharedOpening),
      sharedClosingWords:
        sharedClosing > 0
          ? first.words.slice(first.words.length - sharedClosing)
          : [],
      minWordCount,
      maxWordCount: maxOf(members.map((m) => m.words.length)),
    });
  }
  families.sort(
    (a, b) =>
      b.totalOccurrences - a.totalOccurrences ||
      a.firstWrittenIndex - b.firstWrittenIndex,
  );
  return {
    families,
    distinctWordingCount: distinct.length,
    pairChecks,
    pairCheckLimitReached,
  };
}

function variationResult(
  parsed: ParsedInput,
  built: ReturnType<typeof buildVariantFamilies>,
): RefrainVariationResult {
  const notes: string[] = [...parsed.notes];
  if (built.families.length === 0) {
    notes.push(
      `No distinct wordings share a ${parsed.options.variantAnchorWords}-word opening or closing anchor at likeness ${parsed.options.variantMinSimilarity} or above. Returns written identically are read in the repeated-lines reading; returns reworded past the stated threshold read as new lines.`,
    );
  } else {
    notes.push(
      "Variant families chain by pairwise likeness, so wordings at the ends of a family can be less alike than neighbours; the weakest link beside each family is the figure to re-read. Likeness counts shared words, not shared meaning.",
    );
  }
  if (built.pairCheckLimitReached) {
    notes.push(
      `Variant pairing stopped at ${MAX_VARIANT_PAIR_CHECKS} pair checks, so families are read from the pairs checked so far and later wordings may hold links that were not read. Exact repeated lines are unaffected.`,
    );
  }
  return {
    writtenLineCount: parsed.lines.length,
    families: built.families.slice(0, MAX_VARIANT_FAMILIES_LISTED),
    familyCount: built.families.length,
    omittedFamilyCount: Math.max(
      0,
      built.families.length - MAX_VARIANT_FAMILIES_LISTED,
    ),
    distinctWordingCount: built.distinctWordingCount,
    pairChecks: built.pairChecks,
    pairCheckLimitReached: built.pairCheckLimitReached,
    anchorWords: parsed.options.variantAnchorWords,
    minSimilarity: parsed.options.variantMinSimilarity,
    minRepeatCount: parsed.options.minRepeatCount,
    notes,
  };
}

export function analyzeRefrainVariation(
  input: RefrainDepthTextInput,
): RefrainVariationResult {
  const parsed = parseInput(input);
  return variationResult(parsed, buildVariantFamilies(parsed));
}

/* ------------------------------------------------------------------ */
/* 4. Placement and periodicity                                        */
/* ------------------------------------------------------------------ */

export type RefrainSpacing =
  | "even"
  | "near-even"
  | "varied"
  | "single-return";

export const REFRAIN_SPACINGS: readonly RefrainSpacing[] = [
  "even",
  "near-even",
  "varied",
  "single-return",
];

function spacingOf(gaps: readonly number[]): RefrainSpacing {
  if (gaps.length <= 1) return "single-return";
  const min = minOf(gaps);
  const max = maxOf(gaps);
  if (min === max) return "even";
  if (max - min <= 1) return "near-even";
  return "varied";
}

export interface RefrainFamilyPlacement {
  normalizedText: string;
  count: number;
  writtenIndexes: readonly number[];
  gaps: readonly number[];
  gapStats: RefrainGapStats;
  spacing: RefrainSpacing;
  /** Distinct stanzas reached, over all stanzas in the piece. */
  stanzaCoverage: number;
  stanzasReached: number;
  stanzaCount: number;
  coversEveryStanza: boolean;
  stanzaOpeningCount: number;
  stanzaMiddleCount: number;
  stanzaClosingCount: number;
  singleLineStanzaCount: number;
  firstPositionShare: number;
  lastPositionShare: number;
}

export interface RefrainThirdReading {
  /** "beginning", "middle", or "end" third of the written lines. */
  third: "beginning" | "middle" | "end";
  lineCount: number;
  refrainLineCount: number;
  /** Share of this third's lines that are returning lines, 0–1. */
  shareOfThird: number;
  /** Share of all returning lines falling in this third, 0–1. */
  shareOfRefrainLines: number;
}

export interface RefrainStanzaRow {
  stanzaIndex: number;
  lineCount: number;
  refrainLineCount: number;
  /** Share of the stanza's lines that are returning lines, 0–1. */
  share: number;
  /** Returning families present, in family listing order. */
  familyTexts: readonly string[];
  familyCount: number;
}

export interface RefrainStretch {
  lineCount: number;
  /** Null when the stretch is empty (every line returns). */
  startWrittenIndex: number | null;
  endWrittenIndex: number | null;
}

export interface RefrainPlacementResult {
  writtenLineCount: number;
  stanzaCount: number;
  refrainLineCount: number;
  /** Written indexes of every returning line, in order. */
  refrainWrittenIndexes: readonly number[];
  /** Per-family placement, in family listing order. */
  families: readonly RefrainFamilyPlacement[];
  familyCount: number;
  omittedFamilyCount: number;
  thirds: readonly RefrainThirdReading[];
  stanzas: readonly RefrainStanzaRow[];
  omittedStanzaCount: number;
  /** Stanzas holding at least one returning line. */
  stanzasWithRefrain: number;
  /** Written lines before the first returning line. */
  linesBeforeFirstRefrain: number;
  /** Written lines after the last returning line. */
  linesAfterLastRefrain: number;
  longestStretchWithoutRefrain: RefrainStretch;
  /**
   * Smallest exact cycle of the refrain/non-refrain pattern, read
   * only when at least two cycles run and a returning line exists.
   * Null when the pattern does not settle into such a cycle.
   */
  exactCycleLines: number | null;
  /** The cycle as marks: R returning line, · other line. */
  exactCyclePattern: string | null;
  notes: readonly string[];
}

function exactCycle(pattern: readonly boolean[]): number | null {
  const n = pattern.length;
  if (n < 2 || !pattern.some(Boolean)) return null;
  // Prefix function: the smallest period of a finite sequence is
  // n minus its longest proper border, partial final cycle allowed.
  const pi = new Array<number>(n).fill(0);
  for (let i = 1; i < n; i++) {
    let j = pi[i - 1];
    while (j > 0 && pattern[i] !== pattern[j]) j = pi[j - 1];
    if (pattern[i] === pattern[j]) j++;
    pi[i] = j;
  }
  const period = n - pi[n - 1];
  return n >= 2 * period ? period : null;
}

function buildFamilyPlacements(
  parsed: ParsedInput,
  families: readonly FamilyInternal[],
): RefrainFamilyPlacement[] {
  return families.map(({ family, occurrences }) => {
    const positionCount = (position: RefrainStanzaPosition) =>
      occurrences.filter((line) => line.stanzaPosition === position).length;
    return {
      normalizedText: family.normalizedText,
      count: family.count,
      writtenIndexes: family.writtenIndexes,
      gaps: family.gaps,
      gapStats: family.gapStats,
      spacing: spacingOf(family.gaps),
      stanzaCoverage:
        parsed.stanzaCount > 0
          ? round4(family.stanzaCount / parsed.stanzaCount)
          : 0,
      stanzasReached: family.stanzaCount,
      stanzaCount: parsed.stanzaCount,
      coversEveryStanza:
        parsed.stanzaCount > 0 && family.stanzaCount === parsed.stanzaCount,
      stanzaOpeningCount: positionCount("stanza-opening"),
      stanzaMiddleCount: positionCount("stanza-middle"),
      stanzaClosingCount: positionCount("stanza-closing"),
      singleLineStanzaCount: positionCount("single-line-stanza"),
      firstPositionShare: family.firstPositionShare,
      lastPositionShare: family.lastPositionShare,
    };
  });
}

function placementResult(
  parsed: ParsedInput,
  families: readonly FamilyInternal[],
): RefrainPlacementResult {
  const refrainIndexes = new Set<number>();
  for (const entry of families) {
    for (const line of entry.occurrences) {
      refrainIndexes.add(line.writtenIndex);
    }
  }
  const refrainWrittenIndexes = [...refrainIndexes].sort((a, b) => a - b);
  const pattern = parsed.lines.map((line) =>
    refrainIndexes.has(line.writtenIndex),
  );

  const familyPlacements = buildFamilyPlacements(parsed, families);

  const thirdNames = ["beginning", "middle", "end"] as const;
  const bounds = [
    Math.floor(parsed.lines.length / 3),
    Math.floor((2 * parsed.lines.length) / 3),
  ];
  const thirds: RefrainThirdReading[] = thirdNames.map((third, i) => {
    const start = i === 0 ? 0 : bounds[i - 1];
    const end = i === 2 ? parsed.lines.length : bounds[i];
    const slice = pattern.slice(start, end);
    const refrainInThird = slice.filter(Boolean).length;
    return {
      third,
      lineCount: slice.length,
      refrainLineCount: refrainInThird,
      shareOfThird:
        slice.length > 0 ? round4(refrainInThird / slice.length) : 0,
      shareOfRefrainLines:
        refrainWrittenIndexes.length > 0
          ? round4(refrainInThird / refrainWrittenIndexes.length)
          : 0,
    };
  });

  const stanzaOrder: number[] = [];
  const stanzaLines = new Map<number, RefrainWrittenLine[]>();
  for (const line of parsed.lines) {
    const group = stanzaLines.get(line.stanzaIndex);
    if (group) group.push(line);
    else {
      stanzaLines.set(line.stanzaIndex, [line]);
      stanzaOrder.push(line.stanzaIndex);
    }
  }
  const familyTextsByStanza = new Map<number, string[]>();
  for (const entry of families) {
    const reached = new Set(entry.occurrences.map((line) => line.stanzaIndex));
    for (const stanzaIndex of reached) {
      const texts = familyTextsByStanza.get(stanzaIndex);
      if (texts) texts.push(entry.family.normalizedText);
      else familyTextsByStanza.set(stanzaIndex, [entry.family.normalizedText]);
    }
  }
  const stanzaRows: RefrainStanzaRow[] = stanzaOrder.map((stanzaIndex) => {
    const group = stanzaLines.get(stanzaIndex) ?? [];
    const refrainInStanza = group.filter((line) =>
      refrainIndexes.has(line.writtenIndex),
    ).length;
    const familyTexts = familyTextsByStanza.get(stanzaIndex) ?? [];
    return {
      stanzaIndex,
      lineCount: group.length,
      refrainLineCount: refrainInStanza,
      share: group.length > 0 ? round4(refrainInStanza / group.length) : 0,
      familyTexts: familyTexts.slice(0, MAX_REFRAIN_VARIANTS_LISTED),
      familyCount: familyTexts.length,
    };
  });

  let longestStretch: RefrainStretch = {
    lineCount: 0,
    startWrittenIndex: null,
    endWrittenIndex: null,
  };
  let stretchStart = 0;
  const closeStretch = (endExclusive: number) => {
    const length = endExclusive - stretchStart;
    if (length > longestStretch.lineCount) {
      longestStretch = {
        lineCount: length,
        startWrittenIndex: stretchStart,
        endWrittenIndex: endExclusive - 1,
      };
    }
  };
  pattern.forEach((isRefrain, index) => {
    if (isRefrain) {
      closeStretch(index);
      stretchStart = index + 1;
    }
  });
  closeStretch(pattern.length);

  const cycle = exactCycle(pattern);
  const notes: string[] = [...parsed.notes];
  if (refrainWrittenIndexes.length === 0) {
    notes.push(
      "No returning lines at the stated minimums, so placement reads as one stretch without a return. Variant wordings, where they exist, are placed in the variation reading.",
    );
  } else {
    notes.push(
      "Gaps count written lines, so blank lines do not inflate them, and a gap says nothing about time in performance. Even, near-even, and varied spacing are shapes, each with its own tradition.",
    );
  }
  if (cycle !== null) {
    notes.push(
      `The refrain/non-refrain pattern repeats an exact ${cycle}-line cycle across the written lines; the cycle describes line positions only, not which family returns at each mark.`,
    );
  }
  return {
    writtenLineCount: parsed.lines.length,
    stanzaCount: parsed.stanzaCount,
    refrainLineCount: refrainWrittenIndexes.length,
    refrainWrittenIndexes,
    families: familyPlacements.slice(0, MAX_REFRAIN_FAMILIES_LISTED),
    familyCount: families.length,
    omittedFamilyCount: Math.max(
      0,
      families.length - MAX_REFRAIN_FAMILIES_LISTED,
    ),
    thirds,
    stanzas: stanzaRows.slice(0, MAX_REFRAIN_STANZAS_LISTED),
    omittedStanzaCount: Math.max(
      0,
      stanzaRows.length - MAX_REFRAIN_STANZAS_LISTED,
    ),
    stanzasWithRefrain: stanzaRows.filter(
      (row) => row.refrainLineCount > 0,
    ).length,
    linesBeforeFirstRefrain:
      refrainWrittenIndexes.length > 0
        ? refrainWrittenIndexes[0]
        : parsed.lines.length,
    linesAfterLastRefrain:
      refrainWrittenIndexes.length > 0
        ? parsed.lines.length -
          1 -
          refrainWrittenIndexes[refrainWrittenIndexes.length - 1]
        : parsed.lines.length,
    longestStretchWithoutRefrain: longestStretch,
    exactCycleLines: cycle,
    exactCyclePattern:
      cycle === null
        ? null
        : pattern
            .slice(0, cycle)
            .map((isRefrain) => (isRefrain ? "R" : "·"))
            .join(""),
    notes,
  };
}

export function analyzeRefrainPlacement(
  input: RefrainDepthTextInput,
): RefrainPlacementResult {
  const parsed = parseInput(input);
  return placementResult(parsed, buildFamilies(parsed));
}

/* ------------------------------------------------------------------ */
/* 5. Burden, frame, and carriers                                      */
/* ------------------------------------------------------------------ */

export interface RefrainCarrierRow {
  /** Voice or section label as written; null is unlabelled. */
  label: string | null;
  lineCount: number;
  refrainLineCount: number;
  /** Share of the row's lines that are returning lines, 0–1. */
  refrainShare: number;
  wordCount: number;
  refrainWordCount: number;
  /** Returning families carried, in family listing order. */
  familyTexts: readonly string[];
  familyCount: number;
}

export interface RefrainFrameReading {
  /** First and last written lines share normalized words. */
  isFrame: boolean;
  firstText: string | null;
  lastText: string | null;
  firstNormalizedText: string | null;
  lastNormalizedText: string | null;
  /** Occurrences of the frame line; null when there is no frame. */
  frameLineCount: number | null;
  writtenLineCount: number;
}

export interface RefrainBurdenFrameResult {
  writtenLineCount: number;
  stanzaCount: number;
  /**
   * Families returning only as stanza-closing lines across at
   * least two stanzas, in family listing order.
   */
  burdenFamilies: readonly RefrainFamilyPlacement[];
  /** Burden families reaching every stanza of the piece. */
  everyStanzaBurdenTexts: readonly string[];
  /** Families returning only as stanza-opening lines, two+ stanzas. */
  openingFamilies: readonly RefrainFamilyPlacement[];
  everyStanzaOpeningTexts: readonly string[];
  frame: RefrainFrameReading;
  voices: readonly RefrainCarrierRow[];
  omittedVoiceCount: number;
  sections: readonly RefrainCarrierRow[];
  omittedSectionCount: number;
  /**
   * Lines whose section label names a refrain, chorus, hook, or
   * burden. Counted as labeled only; the label alone never makes
   * a family here.
   */
  labeledRefrainLineCount: number;
  labeledRefrainLabels: readonly RefrainLabelCount[];
  /** Of those, lines that also belong to a returning family. */
  labeledAndReturningLineCount: number;
  /**
   * Returning lines whose preceding written line carries a
   * different stated voice: the call-and-response shape on the page.
   */
  answeredByDifferentVoiceCount: number;
  sameVoiceAsPreviousCount: number;
  /** Returning lines where either voice is unlabelled, or first. */
  voiceUnlabelledCount: number;
  notes: readonly string[];
}

const REFRAIN_LABEL_PATTERN = /^(refrain|chorus|hook|burden)\b/i;

function carrierRows(
  parsed: ParsedInput,
  families: readonly FamilyInternal[],
  pick: (line: RefrainWrittenLine) => string | null,
): RefrainCarrierRow[] {
  const refrainIndexes = new Set<number>();
  for (const entry of families) {
    for (const line of entry.occurrences) {
      refrainIndexes.add(line.writtenIndex);
    }
  }
  const order: (string | null)[] = [];
  const groups = new Map<string | null, RefrainWrittenLine[]>();
  for (const line of parsed.lines) {
    const label = pick(line);
    const group = groups.get(label);
    if (group) group.push(line);
    else {
      groups.set(label, [line]);
      order.push(label);
    }
  }
  // Labelled rows in first-appearance order, unlabelled last.
  const ordered = [
    ...order.filter((label) => label !== null),
    ...order.filter((label) => label === null),
  ];
  const familyTextsByLabel = new Map<string | null, string[]>();
  for (const entry of families) {
    const carriedBy = new Set(entry.occurrences.map((line) => pick(line)));
    for (const label of carriedBy) {
      const texts = familyTextsByLabel.get(label);
      if (texts) texts.push(entry.family.normalizedText);
      else familyTextsByLabel.set(label, [entry.family.normalizedText]);
    }
  }
  return ordered.map((label) => {
    const group = groups.get(label) ?? [];
    const refrainLines = group.filter((line) =>
      refrainIndexes.has(line.writtenIndex),
    );
    const familyTexts = familyTextsByLabel.get(label) ?? [];
    return {
      label,
      lineCount: group.length,
      refrainLineCount: refrainLines.length,
      refrainShare:
        group.length > 0 ? round4(refrainLines.length / group.length) : 0,
      wordCount: group.reduce((sum, line) => sum + line.wordCount, 0),
      refrainWordCount: refrainLines.reduce(
        (sum, line) => sum + line.wordCount,
        0,
      ),
      familyTexts: familyTexts.slice(0, MAX_REFRAIN_VARIANTS_LISTED),
      familyCount: familyTexts.length,
    };
  });
}

function burdenFrameResult(
  parsed: ParsedInput,
  families: readonly FamilyInternal[],
  placement: RefrainPlacementResult,
): RefrainBurdenFrameResult {
  const rows = buildFamilyPlacements(parsed, families);

  const burdenFamilies = rows.filter(
    (row) => row.stanzaClosingCount === row.count && row.stanzasReached >= 2,
  );
  const openingFamilies = rows.filter(
    (row) => row.stanzaOpeningCount === row.count && row.stanzasReached >= 2,
  );

  const first = parsed.lines[0];
  const last = parsed.lines[parsed.lines.length - 1];
  const isFrame =
    parsed.lines.length >= 2 &&
    first !== undefined &&
    last !== undefined &&
    first.normalizedText === last.normalizedText;
  const frameFamily = isFrame
    ? families.find(
        (entry) => entry.family.normalizedText === first.normalizedText,
      )
    : undefined;

  const refrainIndexes = new Set(placement.refrainWrittenIndexes);
  const labeledLines = parsed.lines.filter(
    (line) => line.section !== null && REFRAIN_LABEL_PATTERN.test(line.section),
  );

  let answeredByDifferentVoiceCount = 0;
  let sameVoiceAsPreviousCount = 0;
  let voiceUnlabelledCount = 0;
  for (const index of placement.refrainWrittenIndexes) {
    const line = parsed.lines[index];
    const previous = index > 0 ? parsed.lines[index - 1] : undefined;
    if (!line || !previous || line.voice === null || previous.voice === null) {
      voiceUnlabelledCount++;
    } else if (line.voice === previous.voice) {
      sameVoiceAsPreviousCount++;
    } else {
      answeredByDifferentVoiceCount++;
    }
  }

  const voices = carrierRows(parsed, families, (line) => line.voice);
  const sections = carrierRows(parsed, families, (line) => line.section);
  const notes: string[] = [...parsed.notes];
  notes.push(
    "Stanza position reads the layout as written or as supplied; a burden written once with a repeat mark is one written line here. Section labels naming a refrain, chorus, hook, or burden are counted as labeled and never promoted into a family by the label alone.",
  );
  if (parsed.lines.length > 0 && voices.every((row) => row.label === null)) {
    notes.push(
      "No voice labels were supplied, so the carrier table gathers every line as unlabelled rather than guessing who carries the return.",
    );
  }
  return {
    writtenLineCount: parsed.lines.length,
    stanzaCount: parsed.stanzaCount,
    burdenFamilies,
    everyStanzaBurdenTexts: burdenFamilies
      .filter((row) => row.coversEveryStanza)
      .map((row) => row.normalizedText),
    openingFamilies,
    everyStanzaOpeningTexts: openingFamilies
      .filter((row) => row.coversEveryStanza)
      .map((row) => row.normalizedText),
    frame: {
      isFrame,
      firstText: first?.text ?? null,
      lastText: last?.text ?? null,
      firstNormalizedText: first?.normalizedText ?? null,
      lastNormalizedText: last?.normalizedText ?? null,
      frameLineCount: isFrame
        ? (frameFamily?.family.count ??
          parsed.lines.filter(
            (line) => line.normalizedText === first.normalizedText,
          ).length)
        : null,
      writtenLineCount: parsed.lines.length,
    },
    voices: voices.slice(0, MAX_REFRAIN_GROUPS_LISTED),
    omittedVoiceCount: Math.max(0, voices.length - MAX_REFRAIN_GROUPS_LISTED),
    sections: sections.slice(0, MAX_REFRAIN_GROUPS_LISTED),
    omittedSectionCount: Math.max(
      0,
      sections.length - MAX_REFRAIN_GROUPS_LISTED,
    ),
    labeledRefrainLineCount: labeledLines.length,
    labeledRefrainLabels: labelCounts(labeledLines.map((line) => line.section)),
    labeledAndReturningLineCount: labeledLines.filter((line) =>
      refrainIndexes.has(line.writtenIndex),
    ).length,
    answeredByDifferentVoiceCount,
    sameVoiceAsPreviousCount,
    voiceUnlabelledCount,
    notes,
  };
}

export function analyzeRefrainBurdenFrame(
  input: RefrainDepthTextInput,
): RefrainBurdenFrameResult {
  const parsed = parseInput(input);
  const families = buildFamilies(parsed);
  return burdenFrameResult(parsed, families, placementResult(parsed, families));
}

/* ------------------------------------------------------------------ */
/* 6. Named return shapes                                              */
/* ------------------------------------------------------------------ */

export type RefrainShapeId =
  | "no-returning-line"
  | "single-returning-line"
  | "twin-refrain-alternation"
  | "burden-after-every-stanza"
  | "stanza-opening-refrain"
  | "frame-refrain"
  | "incremental-refrain"
  | "returning-block"
  | "even-return-spacing"
  | "adjacent-repeat"
  | "refrain-and-verse-alternation";

export interface RefrainShapeDefinition {
  id: RefrainShapeId;
  name: string;
  tradition: string;
  /** The exact operational test, in plain language. */
  definition: string;
  limits: string;
  provenance: Provenance;
}

function shapeDefinition(
  partial: Omit<RefrainShapeDefinition, "provenance">,
): RefrainShapeDefinition {
  return { ...partial, provenance: FEATURE_PROVENANCE };
}

export const REFRAIN_SHAPES: readonly RefrainShapeDefinition[] = [
  shapeDefinition({
    id: "no-returning-line",
    name: "No returning line",
    tradition: "through-composed and non-repeating forms across verse and prose",
    definition:
      "No eligible line returns at the stated minimums, no variant family forms, and no block of lines returns together: every written line is written once, or returns only reworded past the stated likeness threshold.",
    limits:
      "A refrain written once with a repeat mark, or carried by melody alone, leaves no returning line on the page. Absence here describes the written lines, not the performance or the form.",
  }),
  shapeDefinition({
    id: "single-returning-line",
    name: "Single returning line",
    tradition: "the one-line refrain of ballad, hymn, and song",
    definition:
      "Exactly one normalized line returns at the stated minimums, however many times it returns and wherever it lands.",
    limits:
      "Variant wordings may still gather around the line or elsewhere; the variation reading stands beside this shape. One returning line is an architecture, not a measure of how much refrain a piece carries — its share of lines and words is read separately.",
  }),
  shapeDefinition({
    id: "twin-refrain-alternation",
    name: "Twin-refrain alternation",
    tradition: "two-refrain forms, of which the villanelle is the best-known stanza example",
    definition:
      "Exactly two lines return, and their merged occurrences strictly alternate — A B A B or B A B A — with no two returns of the same line in a row among refrain occurrences.",
    limits:
      "This names the alternation only. The villanelle also binds its refrains to two rhymes and a stanza pattern, which this test does not read, so a match does not make a piece a villanelle and a villanelle with a varied refrain may not match.",
  }),
  shapeDefinition({
    id: "burden-after-every-stanza",
    name: "Burden after every stanza",
    tradition: "ballad and carol burden practice: the closing line every stanza lands on",
    definition:
      "A returning line closes every stanza of the piece — each occurrence is a stanza-closing line, it reaches every stanza, and the piece holds at least two stanzas.",
    limits:
      "Stanza layout is read as written or supplied. A burden that also opens a stanza, or a final stanza that varies the burden past normalization, breaks the exact test while remaining a burden shape in the placement reading.",
  }),
  shapeDefinition({
    id: "stanza-opening-refrain",
    name: "Stanza-opening refrain",
    tradition: "opening-refrain stanza practice: each stanza entered through the same line",
    definition:
      "A returning line opens every stanza of the piece — each occurrence is a stanza-opening line, it reaches every stanza, and the piece holds at least two stanzas.",
    limits:
      "The mirror of the burden test, with the same layout limits. An opening line that returns at most stanza openings reads in placement without matching this exact shape.",
  }),
  shapeDefinition({
    id: "frame-refrain",
    name: "Frame refrain",
    tradition: "frame and ring composition: the opening line returning as the close",
    definition:
      "The first and last written lines share normalized words, in a piece of at least three written lines, so the return closes a frame around what stands between.",
    limits:
      "The frame line may also return inside the piece; the count beside the match says how often. Case and terminal marks may differ between the two ends — the exact variants show how each end is written.",
  }),
  shapeDefinition({
    id: "incremental-refrain",
    name: "Incremental refrain",
    tradition: "folk-ballad incremental repetition",
    definition:
      "At least one variant family forms: distinct wordings sharing an opening or closing anchor at the stated likeness, returning changed across at least the stated minimum of occurrences.",
    limits:
      "The test reads shared words, not shared meaning, and chaining can join wordings less alike end to end. The weakest link and each wording's added and set-aside words stand beside the match.",
  }),
  shapeDefinition({
    id: "returning-block",
    name: "Returning block",
    tradition: "chorus and burden units of two or more lines",
    definition:
      "At least one maximal sequence of two or more consecutive lines returns together at the stated minimums.",
    limits:
      "In a chant of one repeated line, blocks of several lengths return together and match this shape; the block list shows which lengths the page supports. A unit returning with lines reordered or split does not match.",
  }),
  shapeDefinition({
    id: "even-return-spacing",
    name: "Even return spacing",
    tradition: "periodic refrain architecture in stanza and song forms",
    definition:
      "A returning line comes back at least three times with every written-line gap between successive occurrences equal.",
    limits:
      "Gaps count written lines, not time, bars, or words. Even spacing on the page can still land unevenly in performance when verse lines run long or short.",
  }),
  shapeDefinition({
    id: "adjacent-repeat",
    name: "Adjacent repeat",
    tradition: "chant, doubling, and emphatic repetition",
    definition:
      "A returning line occurs immediately after itself at least once, with no other written line between the two occurrences.",
    limits:
      "Whether a double is emphasis, chant, or a pasted line twice is the writer's knowledge; the shape is described without a verdict either way.",
  }),
  shapeDefinition({
    id: "refrain-and-verse-alternation",
    name: "Refrain-and-verse alternation",
    tradition: "alternating verse and refrain lines in song and chant forms",
    definition:
      "Across at least six written lines, returning and non-returning lines strictly alternate, so every refrain line stands between verse lines or at an end the alternation reaches.",
    limits:
      "The alternation reads returning status, not which family returns: two different refrains can sustain it, and the twin-refrain test reads that case separately. One doubled or missing line breaks the exact pattern.",
  }),
];

export const REFRAIN_SHAPE_IDS: readonly RefrainShapeId[] =
  REFRAIN_SHAPES.map((shape) => shape.id);

export function getRefrainShape(id: string): RefrainShapeDefinition | null {
  return REFRAIN_SHAPES.find((shape) => shape.id === id) ?? null;
}

export interface RefrainShapeMatch {
  id: RefrainShapeId;
  name: string;
  /** The counts and positions that meet the stated test. */
  evidence: string;
  /** Normalized refrain lines involved, where the shape names them. */
  familyTexts: readonly string[];
  /** Written indexes involved, where the shape names them. */
  writtenIndexes: readonly number[];
}

export interface RefrainShapesResult {
  writtenLineCount: number;
  /** Every shape whose exact test is met, in catalog order. */
  matches: readonly RefrainShapeMatch[];
  matchedShapeIds: readonly RefrainShapeId[];
  notes: readonly string[];
}

function shapesResult(
  parsed: ParsedInput,
  families: readonly FamilyInternal[],
  blocks: readonly RefrainBlock[],
  variation: ReturnType<typeof buildVariantFamilies>,
  burdenFrame: RefrainBurdenFrameResult,
  placement: RefrainPlacementResult,
): RefrainShapesResult {
  const matches: RefrainShapeMatch[] = [];
  const add = (
    id: RefrainShapeId,
    evidence: string,
    familyTexts: readonly string[] = [],
    writtenIndexes: readonly number[] = [],
  ) => {
    const definition = getRefrainShape(id);
    matches.push({
      id,
      name: definition?.name ?? id,
      evidence,
      familyTexts,
      writtenIndexes,
    });
  };
  const familyTexts = families.map((entry) => entry.family.normalizedText);

  if (
    parsed.lines.length > 0 &&
    families.length === 0 &&
    variation.families.length === 0 &&
    blocks.length === 0
  ) {
    add(
      "no-returning-line",
      `${parsed.lines.length} written ${plural(parsed.lines.length, "line")} with no line returning ${parsed.options.minRepeatCount} or more times and no variant family at the stated thresholds.`,
    );
  }
  if (families.length === 1) {
    const family = families[0].family;
    add(
      "single-returning-line",
      `One line returns ${family.count} times: "${family.displayText}" at written lines ${family.writtenIndexes.map((i) => i + 1).join(", ")}.`,
      familyTexts,
      family.writtenIndexes,
    );
  }
  if (families.length === 2) {
    const merged = families
      .flatMap((entry, familyIndex) =>
        entry.family.writtenIndexes.map((writtenIndex) => ({
          writtenIndex,
          familyIndex,
        })),
      )
      .sort((a, b) => a.writtenIndex - b.writtenIndex);
    const alternates = merged.every(
      (occurrence, i) =>
        i === 0 || occurrence.familyIndex !== merged[i - 1].familyIndex,
    );
    if (alternates) {
      const letters = merged
        .map((occurrence) => (occurrence.familyIndex === 0 ? "A" : "B"))
        .join(" ");
      add(
        "twin-refrain-alternation",
        `Two returning lines alternate ${letters} across ${merged.length} refrain occurrences. The alternation is named; rhyme and stanza form are not read by this test.`,
        familyTexts,
        merged.map((occurrence) => occurrence.writtenIndex),
      );
    }
  }
  if (burdenFrame.everyStanzaBurdenTexts.length > 0) {
    add(
      "burden-after-every-stanza",
      `${burdenFrame.everyStanzaBurdenTexts.length} returning ${plural(burdenFrame.everyStanzaBurdenTexts.length, "line")} close${burdenFrame.everyStanzaBurdenTexts.length === 1 ? "s" : ""} every one of the ${parsed.stanzaCount} stanzas.`,
      burdenFrame.everyStanzaBurdenTexts,
    );
  }
  if (burdenFrame.everyStanzaOpeningTexts.length > 0) {
    add(
      "stanza-opening-refrain",
      `${burdenFrame.everyStanzaOpeningTexts.length} returning ${plural(burdenFrame.everyStanzaOpeningTexts.length, "line")} open${burdenFrame.everyStanzaOpeningTexts.length === 1 ? "s" : ""} every one of the ${parsed.stanzaCount} stanzas.`,
      burdenFrame.everyStanzaOpeningTexts,
    );
  }
  if (burdenFrame.frame.isFrame && parsed.lines.length >= 3) {
    add(
      "frame-refrain",
      `The first and last written lines share their words ("${burdenFrame.frame.firstText}"), written ${burdenFrame.frame.frameLineCount} times across ${parsed.lines.length} lines.`,
      burdenFrame.frame.firstNormalizedText
        ? [burdenFrame.frame.firstNormalizedText]
        : [],
      [0, parsed.lines.length - 1],
    );
  }
  if (variation.families.length > 0) {
    const first = variation.families[0];
    add(
      "incremental-refrain",
      `${variation.families.length} variant ${plural(variation.families.length, "family")} return changed; the first holds ${first.distinctWordingCount} wordings across ${first.totalOccurrences} occurrences, weakest link likeness ${first.weakestLinkSimilarity}.`,
      first.wordings.map((wording) => wording.normalizedText),
      first.writtenIndexes,
    );
  }
  if (blocks.length > 0) {
    const longest = blocks[0];
    add(
      "returning-block",
      `${blocks.length} maximal returning ${plural(blocks.length, "block")}; the longest runs ${longest.lineLength} lines and returns ${longest.count} times from written lines ${longest.startWrittenIndexes.map((i) => i + 1).join(", ")}.`,
      longest.normalizedLines,
      longest.startWrittenIndexes,
    );
  }
  const evenFamilies = buildFamilyPlacements(parsed, families).filter(
    (row) => row.spacing === "even",
  );
  if (evenFamilies.length > 0) {
    add(
      "even-return-spacing",
      evenFamilies
        .map(
          (row) =>
            `"${row.normalizedText}" returns ${row.count} times with every gap ${row.gaps[0]} written lines`,
        )
        .join("; ") + ".",
      evenFamilies.map((row) => row.normalizedText),
      evenFamilies.flatMap((row) => row.writtenIndexes),
    );
  }
  const adjacentFamilies = families.filter(
    (entry) => entry.family.adjacentRepeatCount > 0,
  );
  if (adjacentFamilies.length > 0) {
    add(
      "adjacent-repeat",
      adjacentFamilies
        .map(
          (entry) =>
            `"${entry.family.normalizedText}" follows itself ${entry.family.adjacentRepeatCount} ${plural(entry.family.adjacentRepeatCount, "time")}`,
        )
        .join("; ") + ".",
      adjacentFamilies.map((entry) => entry.family.normalizedText),
      adjacentFamilies.flatMap((entry) => entry.family.writtenIndexes),
    );
  }
  if (parsed.lines.length >= 6 && placement.refrainLineCount > 0) {
    const refrainSet = new Set(placement.refrainWrittenIndexes);
    const pattern = parsed.lines.map((line) =>
      refrainSet.has(line.writtenIndex),
    );
    const alternates = pattern.every(
      (isRefrain, i) => i === 0 || isRefrain !== pattern[i - 1],
    );
    if (alternates) {
      add(
        "refrain-and-verse-alternation",
        `Returning and non-returning lines strictly alternate across all ${parsed.lines.length} written lines (${placement.refrainLineCount} returning).`,
        familyTexts,
        placement.refrainWrittenIndexes,
      );
    }
  }

  const ordered = REFRAIN_SHAPES.flatMap((shape) =>
    matches.filter((match) => match.id === shape.id),
  );
  const notes: string[] = [...parsed.notes];
  notes.push(
    "Shapes are exact operational matches over the written lines, every match listed in catalog order. A match describes return architecture, not genre, form membership, or quality, and matching no shape is an ordinary outcome.",
  );
  return {
    writtenLineCount: parsed.lines.length,
    matches: ordered,
    matchedShapeIds: ordered.map((match) => match.id),
    notes,
  };
}

export function analyzeRefrainShapes(
  input: RefrainDepthTextInput,
): RefrainShapesResult {
  const parsed = parseInput(input);
  const families = buildFamilies(parsed);
  const placement = placementResult(parsed, families);
  return shapesResult(
    parsed,
    families,
    buildBlocks(parsed),
    buildVariantFamilies(parsed),
    burdenFrameResult(parsed, families, placement),
    placement,
  );
}

/* ------------------------------------------------------------------ */
/* Aggregate                                                           */
/* ------------------------------------------------------------------ */

export interface RefrainDepthAnalysis {
  version: string;
  repeatedLines: RepeatedRefrainLinesResult;
  blocks: RefrainBlocksResult;
  variation: RefrainVariationResult;
  placement: RefrainPlacementResult;
  burdenFrame: RefrainBurdenFrameResult;
  shapes: RefrainShapesResult;
  /** Descriptive summary lines; contains no grade language. */
  summary: readonly string[];
  assumptions: readonly string[];
  notes: readonly string[];
}

const ASSUMPTIONS: readonly string[] = [
  "A returning line is a normalized textual return — case, punctuation, and spacing set aside, exact written variants kept beside each family. It is not proof of refrain intent, and a section label alone never makes a family: a labeled refrain written once is counted as labeled, an unlabeled line that keeps returning is read in full.",
  "Gaps, spacing, thirds, and cycles count written lines, so blank lines do not inflate them; stanza position reads the layout as written or as supplied. None of these figures measures time, bars, melody, or memorability.",
  "Variant families chain by pairwise shared-word likeness at a stated anchor and threshold, with the weakest link reported; likeness counts shared words, not shared meaning, and the first wording is an ordering fact, not an original.",
  "Returning blocks are maximal consecutive sequences, overlapping occurrences counted as written, read regardless of the minimum line words. Named shapes are exact operational matches describing return architecture, not genre or form membership.",
  "Voice and section tables follow first appearance, unlabelled lines are never assigned a guessed label, and listing order by return count is an ordering for reading, not a ranking of worth.",
];

/** All six readings over one shared parse of the input. */
export function analyzeRefrainDepth(
  input: RefrainDepthTextInput,
): RefrainDepthAnalysis {
  const parsed = parseInput(input);
  const families = buildFamilies(parsed);
  const blocks = buildBlocks(parsed);
  const variationBuilt = buildVariantFamilies(parsed);
  const placement = placementResult(parsed, families);
  const burdenFrame = burdenFrameResult(parsed, families, placement);

  const repeatedLines = repeatedLinesResult(parsed, families);
  const blocksResult = refrainBlocksResult(parsed, blocks);
  const variation = variationResult(parsed, variationBuilt);
  const shapes = shapesResult(
    parsed,
    families,
    blocks,
    variationBuilt,
    burdenFrame,
    placement,
  );

  const summary: string[] = [];
  if (parsed.lines.length === 0) {
    summary.push(
      "No written lines yet. Repeated lines, refrain blocks, incremental variation, placement, burden and frame, and named shapes will appear as lines arrive.",
    );
  } else {
    summary.push(
      `${parsed.lines.length} written ${plural(parsed.lines.length, "line")} in ${parsed.stanzaCount} ${plural(parsed.stanzaCount, "stanza")}, ${parsed.wordCount} ${plural(parsed.wordCount, "word")}; ${repeatedLines.familyCount} returning ${plural(repeatedLines.familyCount, "line")} across ${repeatedLines.refrainLineCount} occurrences (${repeatedLines.refrainLineShare} of lines, ${repeatedLines.refrainWordShare} of words).`,
    );
    if (repeatedLines.families.length > 0) {
      const first = repeatedLines.families[0];
      summary.push(
        `The most-returned line, "${first.displayText}", is written ${first.count} times at written lines ${first.writtenIndexes.map((i) => i + 1).join(", ")}${first.exactTextUniform ? ", identically each time" : `, in ${first.exactVariantCount} exact written variants`}.`,
      );
    }
    if (blocks.length > 0) {
      summary.push(
        `${blocks.length} maximal returning ${plural(blocks.length, "block")} cover ${blocksResult.coveredLineCount} of ${parsed.lines.length} written lines; the longest runs ${blocksResult.longestBlockLines} lines.`,
      );
    }
    if (variationBuilt.families.length > 0) {
      const first = variationBuilt.families[0];
      summary.push(
        `${variationBuilt.families.length} variant ${plural(variationBuilt.families.length, "family")} return changed; the first holds ${first.distinctWordingCount} wordings across ${first.totalOccurrences} occurrences sharing the opening "${first.sharedOpeningWords.join(" ")}".`,
      );
    }
    if (placement.exactCycleLines !== null) {
      summary.push(
        `Returns settle into an exact ${placement.exactCycleLines}-line cycle (${placement.exactCyclePattern}) across the written lines.`,
      );
    }
    if (shapes.matches.length > 0) {
      summary.push(
        `Named return shapes matched: ${shapes.matches.map((match) => match.name.toLowerCase()).join(", ")}. Each match describes architecture, not form membership.`,
      );
    }
    summary.push(
      "Return counts say how often words come back; memorability is melody, delivery, and listening, and is not measured here.",
    );
  }

  const notes = [
    ...new Set([
      ...repeatedLines.notes,
      ...blocksResult.notes,
      ...variation.notes,
      ...placement.notes,
      ...burdenFrame.notes,
      ...shapes.notes,
    ]),
  ];

  return {
    version: REFRAIN_DEPTH_VERSION,
    repeatedLines,
    blocks: blocksResult,
    variation,
    placement,
    burdenFrame,
    shapes,
    summary,
    assumptions: ASSUMPTIONS,
    notes,
  };
}
