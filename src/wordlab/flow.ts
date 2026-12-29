// VersoPad flow analysis (stream S1, M2) — original pure functions that
// turn a contract TextAnalysis into visualization-ready data: per-line
// stress cells, rhyme-family colors + scheme letters, and bar
// boundaries. Universal across document types: songs/poems read it as
// bars, prose/screenplay/journal read the same model as rhythm/density.
//
// Honesty: stress digits come from the analysis contract ("0" unstressed
// or unknown, "1" primary, "2" secondary). Lines flagged `estimated`
// keep that flag through the model so the UI can label them; nothing
// here invents stress or rhyme data the engine did not report.

import type { LineAnalysis, RhymeKind, TextAnalysis } from "../contract";

export interface FlowOptions {
  /** Beats per bar (time signature numerator). Default 4. */
  beatsPerBar?: number;
  /**
   * Syllables that fill one beat. Default 2 (eighth-note feel, the
   * common rap/poetry grid: 4/4 bar = 8 syllable slots). Set 1 for a
   * quarter-note grid, 4 for sixteenths.
   */
  syllablesPerBeat?: number;
}

export type StressLevel = "primary" | "secondary" | "unstressed" | "unknown";

export interface StressCell {
  /** Index of the syllable within the line. */
  syllableIndex: number;
  level: StressLevel;
  /** Beat (0-based within the bar) this syllable lands on. */
  beatInBar: number;
  /** True when this syllable starts a beat. */
  onBeat: boolean;
}

export interface FlowLine {
  index: number;
  text: string;
  isBlank: boolean;
  wordCount: number;
  syllables: number;
  endWord: string;
  estimated: boolean;
  rhymeGroup: number; // -1 = none (contract passthrough)
  rhymeKind: RhymeKind;
  /** Palette slot 0..7 for rhyme color, -1 when ungrouped. */
  rhymeColorIndex: number;
  /** Scheme letter ("A", "B", ... "Z", "A1"...) or "" when ungrouped. */
  schemeLetter: string;
  stressCells: StressCell[];
  /**
   * Dominant foot label ("iambic"/"trochaic"/"even"/"mixed"), or
   * "estimated" when stress is not dictionary-backed, "" for blank.
   */
  stressPattern: string;
  /** Bar (0-based) the line starts in; -1 for blank lines. */
  startBar: number;
  /** Syllable offset within startBar where the line begins. */
  startOffsetInBar: number;
  /** Bars the line spans (0 for blank). */
  barsSpanned: number;
  /** True when the line ends exactly on a bar boundary. */
  endsOnBarline: boolean;
  /** Syllables beyond the final full bar the line touches (0 = fits). */
  overflowSyllables: number;
}

export interface FlowSummary {
  lineCount: number;
  nonBlankLines: number;
  totalSyllables: number;
  totalBars: number;
  /** Mean syllables per non-blank line, 1 decimal. */
  avgSyllablesPerLine: number;
  rhymeGroupCount: number;
  /** e.g. "ABAB" over non-blank lines; "-" = ungrouped line. */
  rhymeScheme: string;
  /** Share of non-blank lines in a rhyme group, 0..1. */
  rhymedLineRatio: number;
  estimatedLines: number;
  dictionaryLoaded: boolean;
}

export interface FlowModel {
  beatsPerBar: number;
  syllablesPerBeat: number;
  syllablesPerBar: number;
  lines: FlowLine[];
  summary: FlowSummary;
}

const RHYME_PALETTE_SIZE = 8; // matches --vp-rhyme-0..7 design tokens

export function rhymeColorIndex(rhymeGroup: number): number {
  if (rhymeGroup < 0) return -1;
  return rhymeGroup % RHYME_PALETTE_SIZE;
}

/** 0->A ... 25->Z, 26->A1, 27->B1 (deterministic, unbounded). */
export function schemeLetterFor(groupOrder: number): string {
  if (groupOrder < 0) return "";
  const letter = String.fromCharCode(65 + (groupOrder % 26));
  const cycle = Math.floor(groupOrder / 26);
  return cycle === 0 ? letter : `${letter}${cycle}`;
}

function stressLevel(digit: string, estimated: boolean): StressLevel {
  if (digit === "1") return "primary";
  if (digit === "2") return "secondary";
  // Contract: unknown words report 0s; on an estimated line a 0 may be
  // "unknown" rather than truly unstressed, so label it honestly.
  return estimated ? "unknown" : "unstressed";
}

function positiveInt(value: number | undefined, fallback: number): number {
  if (value === undefined || !Number.isFinite(value) || value < 1) {
    return fallback;
  }
  return Math.floor(value);
}

/**
 * Build the flow model. Bar position accumulates syllables across
 * non-blank lines in order (blank lines are rests/separators and do
 * not advance the bar counter — sections separated by a blank line in
 * bodyText therefore keep continuous bar numbering; callers wanting a
 * reset per section can build one model per section slice).
 */
export function buildFlowModel(
  analysis: TextAnalysis,
  options: FlowOptions = {},
): FlowModel {
  const beatsPerBar = positiveInt(options.beatsPerBar, 4);
  const syllablesPerBeat = positiveInt(options.syllablesPerBeat, 2);
  const syllablesPerBar = beatsPerBar * syllablesPerBeat;

  // Scheme letters follow first-occurrence order of rhyme groups.
  const groupOrder = new Map<number, number>();
  for (const line of analysis.lines) {
    if (line.rhymeGroup >= 0 && !groupOrder.has(line.rhymeGroup)) {
      groupOrder.set(line.rhymeGroup, groupOrder.size);
    }
  }

  let cursor = 0; // cumulative syllables before current line
  const lines: FlowLine[] = [];
  for (const line of analysis.lines) {
    lines.push(
      toFlowLine(line, cursor, { syllablesPerBar, syllablesPerBeat, groupOrder }),
    );
    if (line.text.trim() !== "") cursor += line.syllables;
  }

  const nonBlank = lines.filter((l) => !l.isBlank);
  const rhymed = nonBlank.filter((l) => l.rhymeGroup >= 0).length;
  const summary: FlowSummary = {
    lineCount: lines.length,
    nonBlankLines: nonBlank.length,
    totalSyllables: analysis.totalSyllables,
    totalBars: cursor === 0 ? 0 : Math.ceil(cursor / syllablesPerBar),
    avgSyllablesPerLine:
      nonBlank.length === 0
        ? 0
        : Math.round((analysis.totalSyllables / nonBlank.length) * 10) / 10,
    rhymeGroupCount: analysis.rhymeGroupCount,
    rhymeScheme: nonBlank
      .map((l) => l.schemeLetter || "-")
      .join(""),
    rhymedLineRatio:
      nonBlank.length === 0 ? 0 : rhymed / nonBlank.length,
    estimatedLines: lines.filter((l) => l.estimated && !l.isBlank).length,
    dictionaryLoaded: analysis.dictionaryLoaded,
  };

  return { beatsPerBar, syllablesPerBeat, syllablesPerBar, lines, summary };
}

function toFlowLine(
  line: LineAnalysis,
  startCursor: number,
  grid: {
    syllablesPerBar: number;
    syllablesPerBeat: number;
    groupOrder: Map<number, number>;
  },
): FlowLine {
  const isBlank = line.text.trim() === "";
  const { syllablesPerBar, syllablesPerBeat, groupOrder } = grid;
  const startBar = isBlank ? -1 : Math.floor(startCursor / syllablesPerBar);
  const startOffsetInBar = isBlank ? 0 : startCursor % syllablesPerBar;
  const endCursor = startCursor + (isBlank ? 0 : line.syllables);
  const barsSpanned = isBlank
    ? 0
    : Math.max(
        1,
        Math.ceil(endCursor / syllablesPerBar) -
          Math.floor(startCursor / syllablesPerBar),
      );
  const endsOnBarline =
    !isBlank && line.syllables > 0 && endCursor % syllablesPerBar === 0;
  const overflowSyllables = isBlank
    ? 0
    : Math.max(0, startOffsetInBar + line.syllables - syllablesPerBar) %
      syllablesPerBar;

  // One cell per syllable. The contract's stress string normally
  // has one digit per syllable; if a producer ever reports fewer
  // digits than syllables, pad with honest "unknown" cells rather
  // than silently dropping syllables from the strip (and if it
  // reports more, the extra digits are real data and stay).
  const cellCount = Math.max(line.stress.length, isBlank ? 0 : line.syllables);
  const stressCells: StressCell[] = Array.from({ length: cellCount }, (_, i) => {
    const positionInBar = (startOffsetInBar + i) % syllablesPerBar;
    const digit = line.stress[i];
    return {
      syllableIndex: i,
      level: digit === undefined ? "unknown" : stressLevel(digit, line.estimated),
      beatInBar: Math.floor(positionInBar / syllablesPerBeat),
      onBeat: positionInBar % syllablesPerBeat === 0,
    };
  });

  return {
    index: line.index,
    text: line.text,
    isBlank,
    wordCount: line.wordCount,
    syllables: line.syllables,
    endWord: line.endWord,
    estimated: line.estimated,
    rhymeGroup: line.rhymeGroup,
    rhymeKind: line.rhymeKind,
    rhymeColorIndex: rhymeColorIndex(line.rhymeGroup),
    schemeLetter:
      line.rhymeGroup >= 0
        ? schemeLetterFor(groupOrder.get(line.rhymeGroup) ?? -1)
        : "",
    stressCells,
    stressPattern: patternFromCells(stressCells, isBlank, line.estimated),
    startBar,
    startOffsetInBar,
    barsSpanned,
    endsOnBarline,
    overflowSyllables,
  };
}

/**
 * Dominant stress pattern label for a line, from its stress digits:
 * compares the repeating 2-syllable foot. Returns "iambic" (01),
 * "trochaic" (10), "even" (all primary / all flat), or "mixed".
 * Estimated lines return "estimated" — pattern would be a guess.
 */
export function stressPatternLabel(line: FlowLine): string {
  return patternFromCells(line.stressCells, line.isBlank, line.estimated);
}

function patternFromCells(
  cells: readonly StressCell[],
  isBlank: boolean,
  estimated: boolean,
): string {
  if (isBlank || cells.length === 0) return "";
  if (estimated) return "estimated";
  // Unknown cells (padded or unreported stress) make any foot label
  // a guess; say so instead of classifying around the gap.
  if (cells.some((c) => c.level === "unknown")) return "estimated";
  const digits = cells.map((c) =>
    c.level === "primary" ? 1 : c.level === "secondary" ? 0.5 : 0,
  );
  if (digits.every((d) => d === digits[0])) return "even";
  let iambic = 0;
  let trochaic = 0;
  for (let i = 0; i + 1 < digits.length; i += 2) {
    if (digits[i] < digits[i + 1]) iambic++;
    else if (digits[i] > digits[i + 1]) trochaic++;
  }
  if (iambic > 0 && trochaic === 0) return "iambic";
  if (trochaic > 0 && iambic === 0) return "trochaic";
  return "mixed";
}
