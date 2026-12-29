// VersoPad screenplay format depth (wave 16 / lane 4) — a descriptive
// analysis of how the script is formatted, as distinct from what it
// contains. The depth module (./depth) reads headings, dialogue, acts,
// and page estimates; productionDepth reads locations and cast. This
// module reads the page itself:
//
//  1. Element inventory against the industry column geometry (indent,
//     width, wrap columns, alignment, rendered casing) that format.ts
//     and screenplay.css express as class names and percentages.
//  2. Sequence shape: adjacent element-type pairs, runs of one type,
//     and speech-block patterns (cue > parenthetical > dialogue ...),
//     including orphan spoken elements and dual-dialogue pairing.
//  3. Casing and consistency as written: character-name forms,
//     extension spellings ((V.O.) beside (VO)), scene-heading prefix
//     forms (INT. beside INT), transition punctuation, parenthetical
//     shapes, and the all-caps words action lines carry.
//  4. Markup inventory: inline [[notes]], Fountain emphasis spans,
//     standalone notes, boneyard, sections, synopses, page breaks.
//  5. Pagination shape: page fill, split elements, (MORE)/(CONT'D)
//     continuations, and where headings land — from the same estimate
//     model as ./fountain, labelled an estimate throughout.
//  6. Title-page shape, plus two source lenses: the raw Fountain text
//     when the caller supplies it (blank lines, tabs, trailing space,
//     forcing markers — all lost once parsed), and the canonical
//     Fountain generateFountain would emit for the script.
//
// Descriptive only: counts, groupings, and neutral observations. No
// score, grade, or advice is attached, and nothing here rewrites the
// script. Pure functions, no deps, no mutation of the input.

import {
  extractInlineNotes,
  formattedLineCount,
  generateFountain,
  paginateScript,
  parseFountain,
} from "./fountain";
import type {
  PaginationOptions,
  ScreenplayElement,
  ScreenplayElementType,
  ScreenplayScript,
} from "./fountain";
import { parseSceneHeadingDetailed } from "./depth";
import type { CountShare, LengthDistribution } from "./depth";
import { SCREENPLAY_ELEMENT_CLASS } from "./format";

export interface FormatDepthOptions extends PaginationOptions {
  /** Formatted-line count at/above which an action block is listed
   *  as a long action block (default 5, clamped 2..40). A listing
   *  threshold only; no judgement attaches to crossing it. */
  longActionFormattedLines?: number;
  /** Standalone formatted-line count (cue + members) at/above which
   *  a speech block is listed as a long speech (default 10,
   *  clamped 2..60). */
  longSpeechFormattedLines?: number;
  /** Raw Fountain source the script was parsed from, when available.
   *  Attaches the source lens (blank lines, tabs, forcing markers)
   *  that parsed elements no longer carry. */
  source?: string;
}

// ---------------------------------------------------------------------------
// Geometry
// ---------------------------------------------------------------------------

export interface ElementGeometry {
  type: ScreenplayElementType;
  /** Whether the element prints on the formatted page. Notes,
   *  boneyard, sections, synopses, and page breaks do not. */
  prints: boolean;
  /** Left indent inside the 6in text column, inches; null when the
   *  element does not print. */
  indentInches: number | null;
  /** Column width, inches; null when the element does not print. */
  widthInches: number | null;
  /** Wrap width in characters in the pagination model (Courier
   *  geometry abstracted, as in ./fountain); null when not printing. */
  wrapColumns: number | null;
  /** Wrap width when the element sits in a dual-dialogue column;
   *  null when dual dialogue does not narrow this type. */
  dualWrapColumns: number | null;
  alignment: "left" | "center" | "right" | "none";
  /** Rendered uppercase on the formatted page (screenplay.css
   *  text-transform), whatever casing the source used. */
  renderedUppercase: boolean;
  /** Stable class contract from ./format. */
  className: string;
}

function geometry(
  type: ScreenplayElementType,
  prints: boolean,
  indentInches: number | null,
  widthInches: number | null,
  wrapColumns: number | null,
  dualWrapColumns: number | null,
  alignment: ElementGeometry["alignment"],
  renderedUppercase: boolean,
): ElementGeometry {
  return {
    type,
    prints,
    indentInches,
    widthInches,
    wrapColumns,
    dualWrapColumns,
    alignment,
    renderedUppercase,
    className: SCREENPLAY_ELEMENT_CLASS[type],
  };
}

/** Industry column geometry inside the 6in text column, matching the
 *  percentages in screenplay.css (dialogue 16.7% in / 55% wide,
 *  character cue 36.7% in, parenthetical 26.7% in / 33% wide) and the
 *  wrap widths of the pagination model in ./fountain. */
export const SCREENPLAY_FORMAT_GEOMETRY: Record<
  ScreenplayElementType,
  ElementGeometry
> = {
  scene_heading: geometry("scene_heading", true, 0, 6, 60, null, "left", true),
  action: geometry("action", true, 0, 6, 60, null, "left", false),
  character: geometry("character", true, 2.2, 3.8, 40, 29, "left", true),
  dialogue: geometry("dialogue", true, 1, 3.3, 33, 29, "left", false),
  parenthetical: geometry("parenthetical", true, 1.6, 2, 25, 22, "left", false),
  transition: geometry("transition", true, 0, 6, 60, null, "right", true),
  centered: geometry("centered", true, 0, 6, 60, null, "center", false),
  lyrics: geometry("lyrics", true, 1, 3.3, 33, 29, "left", false),
  note: geometry("note", false, null, null, null, null, "none", false),
  section: geometry("section", false, null, null, null, null, "none", true),
  synopsis: geometry("synopsis", false, null, null, null, null, "none", false),
  page_break: geometry("page_break", false, null, null, null, null, "none", false),
  boneyard: geometry("boneyard", false, null, null, null, null, "none", false),
};

/** Canonical element order used for stable report rows. */
export const SCREENPLAY_ELEMENT_ORDER: readonly ScreenplayElementType[] = [
  "scene_heading", "action", "character", "dialogue", "parenthetical",
  "transition", "centered", "lyrics", "note", "section", "synopsis",
  "page_break", "boneyard",
];

const PRINTING_TYPES: ReadonlySet<ScreenplayElementType> = new Set([
  "scene_heading", "action", "character", "dialogue", "parenthetical",
  "transition", "centered", "lyrics",
]);

const SPEECH_MEMBER_TYPES: ReadonlySet<ScreenplayElementType> = new Set([
  "dialogue", "parenthetical", "lyrics", "note", "boneyard",
]);

// ---------------------------------------------------------------------------
// Small shared helpers
// ---------------------------------------------------------------------------

function round(value: number, places: number): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

/** Fraction 0..1 rounded to 4 places; 0 when the denominator is 0. */
function share(part: number, whole: number): number {
  return whole > 0 ? round(part / whole, 4) : 0;
}

function distribution(values: readonly number[]): LengthDistribution {
  if (values.length === 0) {
    return { count: 0, mean: null, median: null, min: null, max: null };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return {
    count: values.length,
    mean: round(mean, 3),
    median: round(median, 3),
    min: sorted[0],
    max: sorted[sorted.length - 1],
  };
}

function countShares(values: readonly string[]): CountShare[] {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts.entries()]
    .map(([value, count]) => ({ value, count, share: share(count, values.length) }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

function clampedOption(
  value: number | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

/** Text as printed/spoken: inline notes and emphasis markers removed. */
function cleanText(text: string): string {
  return text
    .replace(/\[\[[\s\S]*?\]\]/g, " ")
    .replace(/\*\*\*|\*\*|\*|___|__|_/g, "")
    .replace(/[‘’]/g, "'");
}

function countWords(text: string): number {
  return cleanText(text).toLowerCase().match(/[a-z0-9]+(?:'[a-z]+)?/g)?.length ?? 0;
}

/** Element text with its printed attachments (cue extension, scene
 *  number), cleaned of notes/emphasis. Word and character counts in
 *  this module measure this form. */
function printableText(element: ScreenplayElement): string {
  let text = element.text;
  if (element.type === "character" && element.extension) {
    text = `${text} ${element.extension}`;
  }
  if (element.type === "scene_heading" && element.sceneNumber) {
    text = `${text} #${element.sceneNumber}#`;
  }
  return cleanText(text).trim();
}

function elementWords(element: ScreenplayElement): number {
  return countWords(printableText(element));
}

function elementCharacters(element: ScreenplayElement): number {
  return [...printableText(element)].length;
}

function isEmptyElement(element: ScreenplayElement): boolean {
  // A page break is a marker, not empty writing; every other element
  // with no cleaned text (or an empty "()" parenthetical) is empty.
  if (element.type === "page_break") return false;
  const cleaned = cleanText(element.text).trim();
  return cleaned === "" || cleaned === "()";
}

export type TextCasing = "uppercase" | "lowercase" | "mixed" | "no-letters";

/** Casing of the letters in a text, as written. */
export function textCasing(text: string): TextCasing {
  const letters = cleanText(text).match(/[A-Za-z]/g) ?? [];
  if (letters.length === 0) return "no-letters";
  const upper = letters.filter((letter) => letter === letter.toUpperCase()).length;
  if (upper === letters.length) return "uppercase";
  if (upper === 0) return "lowercase";
  return "mixed";
}

// ---------------------------------------------------------------------------
// Report shape
// ---------------------------------------------------------------------------

export interface FormatSummary {
  elements: number;
  printingElements: number;
  nonPrintingElements: number;
  /** Printing elements / all elements. */
  printingShare: number;
  titlePageEntries: number;
  hasTitlePage: boolean;
  sceneHeadings: number;
  cues: number;
  /** Cues followed by dialogue or lyrics before the block ends. */
  speeches: number;
  dualCues: number;
  dualPairs: number;
  /** Sum of standalone formatted lines (dual columns measured
   *  separately, so this can exceed the paginated total). */
  standaloneFormattedLines: number;
  /** Paginated printed lines incl. blank separators and
   *  (MORE)/(CONT'D) lines (estimate model). */
  paginatedFormattedLines: number;
  estimatedPages: number;
  pageCount: number;
  linesPerPage: number;
  printedWords: number;
  nonPrintingWords: number;
  totalWords: number;
  /** Elements carrying the parser's forced-marker flag (centered and
   *  lyrics always carry it: their markers are inherent). */
  forcedElements: number;
  emptyElements: number;
  multilineElements: number;
  inlineNotes: number;
  emphasisSpans: number;
  explicitPageBreaks: number;
  continuations: number;
  splitElements: number;
  longActionBlocks: number;
  longSpeeches: number;
  longActionThreshold: number;
  longSpeechThreshold: number;
}

export interface TitlePageEntryShape {
  key: string;
  /** Key lowercased with whitespace collapsed, for grouping. */
  normalizedKey: string;
  valueLines: number;
  /** Continuation lines beyond the first value line. */
  continuationLines: number;
  words: number;
  characters: number;
  empty: boolean;
}

export interface TitlePageShape {
  present: boolean;
  entries: TitlePageEntryShape[];
  /** Normalized keys by frequency. */
  keys: CountShare[];
  duplicateKeys: Array<{ key: string; count: number }>;
  emptyValueKeys: string[];
  continuationLines: number;
  longestValueLines: number;
  hasTitle: boolean;
  hasAuthor: boolean;
  hasContact: boolean;
  hasDraftDate: boolean;
  hasCopyright: boolean;
  hasSource: boolean;
}

export interface ElementFormatRow {
  type: ScreenplayElementType;
  prints: boolean;
  count: number;
  shareOfElements: number;
  forced: number;
  empty: number;
  multiline: number;
  /** Lines of element text as stored (multi-line elements join with
   *  "\n"); an empty element contributes 0, a page break 0. */
  textLines: number;
  words: number;
  characters: number;
  formattedLines: number;
  shareOfFormattedLines: number;
  averageWords: number | null;
  maxWords: number;
  averageFormattedLines: number | null;
  maxFormattedLines: number;
  uppercase: number;
  lowercase: number;
  mixedCase: number;
  noLetters: number;
  geometry: ElementGeometry;
}

export interface ElementPairCount {
  from: ScreenplayElementType;
  to: ScreenplayElementType;
  count: number;
  share: number;
}

export interface ElementRunSummary {
  type: ScreenplayElementType;
  /** Runs of this type (consecutive elements) in the script. */
  runs: number;
  longestRun: number;
  /** Element index where the longest run starts; null when absent. */
  longestRunStart: number | null;
}

export interface SpeechPatternCount {
  /** Printing members joined, e.g. "character>parenthetical>dialogue".
   *  Notes/boneyard inside a block are not part of the pattern. */
  pattern: string;
  count: number;
  share: number;
}

export interface SpeechBlockShape {
  cues: number;
  speeches: number;
  emptyCues: number;
  emptyCueIndexes: number[];
  /** Dialogue/lyrics/parenthetical elements outside any cue block. */
  orphanDialogue: number;
  orphanLyrics: number;
  orphanParentheticals: number;
  orphanIndexes: number[];
  blocksWithParenthetical: number;
  parentheticalsInBlocks: number;
  dialogueBlocksInSpeeches: number;
  lyricsBlocksInSpeeches: number;
  /** Dialogue+lyrics blocks per speech, distribution over speeches. */
  spokenBlocksPerSpeech: LengthDistribution;
  /** Standalone formatted lines per speech block (cue included). */
  speechFormattedLines: LengthDistribution;
  speechWords: LengthDistribution;
  longestSpeechElementIndex: number | null;
  longestSpeechFormattedLines: number;
  patterns: SpeechPatternCount[];
  dualCues: number;
  /** Dual cues immediately preceded by another speech block, the
   *  pairing Fountain's caret describes. */
  dualPairs: number;
  unpairedDualCueIndexes: number[];
}

export interface SequenceShape {
  /** Adjacent element-type pairs, most frequent first. */
  pairs: ElementPairCount[];
  totalPairs: number;
  runs: ElementRunSummary[];
  longestRun: {
    type: ScreenplayElementType;
    length: number;
    startIndex: number;
  } | null;
  speech: SpeechBlockShape;
  consecutiveTransitions: number[];
  consecutiveSceneHeadings: number[];
  /** Index of a scene heading that is the last printing element. */
  trailingSceneHeadingIndex: number | null;
  adjacentPageBreaks: number[];
}

export interface FormVariantGroup {
  /** Grouping key (normalized name, extension family, prefix family,
   *  or normalized transition). */
  group: string;
  /** Distinct written forms with counts, most frequent first. */
  forms: CountShare[];
  total: number;
}

export type ExtensionFamily =
  | "voice-over"
  | "off-screen"
  | "continued"
  | "pre-lap"
  | "other"
  | "none";

/** Family a character extension belongs to, spelling aside:
 *  (V.O.), (VO), and (v.o.) are all voice-over. */
export function extensionFamily(extension: string | undefined): ExtensionFamily {
  if (!extension) return "none";
  const inner = extension.replace(/[^A-Za-z]/g, "").toUpperCase();
  if (inner === "VO") return "voice-over";
  if (inner === "OS") return "off-screen";
  if (inner === "CONTD" || inner === "CONT") return "continued";
  if (inner === "PRELAP") return "pre-lap";
  return "other";
}

export interface CasingShape {
  /** Character names written in more than one form (case/spacing),
   *  grouped case-insensitively. */
  characterNameVariants: FormVariantGroup[];
  distinctCharacterNames: number;
  /** Raw extension spellings by frequency, e.g. "(V.O.)" x3. */
  extensions: CountShare[];
  extensionFamilies: Array<{ family: ExtensionFamily; count: number; share: number }>;
  /** Families spelled more than one way. */
  extensionVariants: FormVariantGroup[];
  cuesWithExtension: number;
  cuesWithoutExtension: number;
  /** Canonical heading prefixes ("INT.", "EXT.", ...) or "none". */
  scenePrefixes: CountShare[];
  /** Prefix families written in more than one form (INT. beside INT,
   *  or int. beside INT.). */
  scenePrefixVariants: FormVariantGroup[];
  /** Scene headings whose text is not uppercase as written (the page
   *  renders them uppercase regardless). */
  nonUppercaseSceneHeadings: number[];
  nonUppercaseCues: number[];
  nonUppercaseTransitions: number[];
  /** Transition texts as written, by frequency. */
  transitions: CountShare[];
  transitionPunctuation: {
    colon: number;
    period: number;
    none: number;
    other: number;
  };
  /** Same transition written with different terminal punctuation. */
  transitionVariants: FormVariantGroup[];
  parentheticals: {
    total: number;
    empty: number;
    oneWord: number;
    multiWord: number;
    lowercase: number;
    uppercase: number;
    mixedCase: number;
    withEllipsis: number;
    withDash: number;
    /** Most common parenthetical texts, lowercased. */
    common: CountShare[];
  };
}

export interface MarkupShape {
  inlineNotes: {
    count: number;
    elementsWithNotes: number;
    words: number;
    characters: number;
    longestCharacters: number;
    byElementType: Array<{ type: ScreenplayElementType; count: number }>;
  };
  emphasis: {
    bold: number;
    italic: number;
    boldItalic: number;
    underline: number;
    totalSpans: number;
    elementsWithEmphasis: number;
    byElementType: Array<{ type: ScreenplayElementType; count: number }>;
  };
  standaloneNotes: number;
  standaloneNoteWords: number;
  boneyardElements: number;
  boneyardWords: number;
  sections: number;
  /** Section depths as "#" / "##" / ... by frequency. */
  sectionDepths: CountShare[];
  maxSectionDepth: number;
  /** Sections whose depth jumps more than one level deeper than the
   *  previous section. */
  sectionDepthJumps: number[];
  synopses: number;
  synopsesAfterSection: number;
  synopsesElsewhere: number[];
  pageBreaks: number;
  /** All-caps words (2+ letters) inside action text — sounds,
   *  introductions, and emphasis as written. */
  actionAllCaps: {
    count: number;
    distinct: number;
    words: CountShare[];
  };
  /** Terminal punctuation of dialogue/action/parenthetical/centered/
   *  lyrics blocks, by element type. */
  terminalPunctuation: Array<{
    type: ScreenplayElementType;
    period: number;
    question: number;
    exclamation: number;
    ellipsis: number;
    dash: number;
    colon: number;
    other: number;
    empty: number;
  }>;
}

export interface FormatPageRow {
  pageNumber: number;
  formattedLines: number;
  remainingLines: number;
  /** formattedLines / linesPerPage. */
  fill: number;
  elementsStarting: number;
  firstElementType: ScreenplayElementType | null;
  lastElementType: ScreenplayElementType | null;
  sceneHeadingsStarting: number;
  continuationLines: number;
}

export interface PaginationShape {
  /** Always true: the pagination model is an estimate. */
  isEstimate: true;
  label: string;
  estimatedPages: number;
  pageCount: number;
  linesPerPage: number;
  totalFormattedLines: number;
  standaloneFormattedLines: number;
  /** Paginated total minus standalone sum: blank separators and
   *  continuation lines, less the dual-dialogue overlap. Can be
   *  negative when dual columns share page height. */
  residualLines: number;
  continuationCount: number;
  continuationLines: number;
  continuations: Array<{
    elementIndex: number;
    speaker: string;
    fromPage: number;
    toPage: number;
  }>;
  splitElements: Array<{
    elementIndex: number;
    type: ScreenplayElementType;
    page: number;
    formattedLines: number;
  }>;
  pages: FormatPageRow[];
  pageFill: LengthDistribution;
  fullPages: number;
  /** Pages at/above 90% fill. */
  nearFullPages: number;
  /** Pages under 50% fill, excluding the last page. */
  sparsePages: number[];
  blankPages: number[];
  lastPageFill: number;
  explicitPageBreakIndexes: number[];
  headingsStartingPage: number;
  headingsMidPage: number;
}

export interface FountainSourceFormat {
  characters: number;
  /** UTF-8 byte length. */
  bytes: number;
  lines: number;
  blankLines: number;
  blankShare: number;
  maxBlankRun: number;
  /** Runs of 2+ consecutive blank lines. */
  multipleBlankRuns: number;
  leadingBlankLines: number;
  trailingBlankLines: number;
  lineEndings: { lf: number; crlf: number; cr: number; mixed: boolean };
  endsWithNewline: boolean;
  tabCharacters: number;
  linesWithTabs: number;
  trailingWhitespaceLines: number;
  leadingWhitespaceLines: number;
  /** Lines indented 3+ spaces (title-page continuations, mostly). */
  indentedLines: number;
  linesWithDoubleSpace: number;
  maxLineLength: number;
  /** Non-blank lines longer than 60 characters (the action column). */
  linesOver60: number;
  linesOver80: number;
  averageNonBlankLineLength: number | null;
  /** Forcing-marker lines as written, by marker kind. A ">" line
   *  ending in "<" counts as centered, otherwise transition. */
  forcingMarkers: {
    sceneHeading: number;
    action: number;
    character: number;
    transition: number;
    centered: number;
    lyrics: number;
    total: number;
  };
  /** What the source parses to, for cross-checking the lens. */
  parsedElements: number;
  parsedTitlePageEntries: number;
}

export type FormatObservationCode =
  | "no-elements"
  | "no-printing-elements"
  | "no-title-page"
  | "duplicate-title-keys"
  | "empty-title-values"
  | "empty-elements"
  | "orphan-spoken-elements"
  | "empty-cues"
  | "unpaired-dual-cues"
  | "character-name-variants"
  | "extension-variants"
  | "scene-prefix-variants"
  | "transition-variants"
  | "non-uppercase-headings"
  | "non-uppercase-cues"
  | "non-uppercase-transitions"
  | "long-action-blocks"
  | "long-speeches"
  | "consecutive-transitions"
  | "consecutive-scene-headings"
  | "trailing-scene-heading"
  | "adjacent-page-breaks"
  | "section-depth-jumps"
  | "synopses-elsewhere"
  | "split-elements"
  | "continuations"
  | "explicit-page-breaks";

export interface FormatObservation {
  code: FormatObservationCode;
  /** Neutral statement of what was measured; no advice attached. */
  message: string;
  elementIndexes: number[];
  values: string[];
}

export interface ScreenplayFormatReport {
  /** Always true: this report describes; it does not score or judge. */
  descriptiveOnly: true;
  summary: FormatSummary;
  titlePage: TitlePageShape;
  /** One row per element type, canonical order, absent types included
   *  with zero counts so the shape is stable. */
  elements: ElementFormatRow[];
  sequence: SequenceShape;
  casing: CasingShape;
  markup: MarkupShape;
  pagination: PaginationShape;
  /** Source lens for generateFountain(script): the canonical text
   *  this script would be written back as. */
  canonical: FountainSourceFormat;
  /** Source lens for the caller's raw Fountain, when supplied. */
  source: FountainSourceFormat | null;
  observations: FormatObservation[];
  /** How the figures were derived, travelling with the report. */
  method: string[];
}

export interface RenderFormatReportOptions {
  /** Speech-pattern rows to print (default all); remainder counted. */
  maxPatterns?: number;
  /** Page rows to print (default all); remainder counted. */
  maxPages?: number;
  includeSource?: boolean;
  includeObservations?: boolean;
}

// ---------------------------------------------------------------------------
// Raw Fountain source lens
// ---------------------------------------------------------------------------

/**
 * Measure raw Fountain text as written: line endings, blank-line
 * runs, tabs, trailing/leading whitespace, line lengths, and
 * forcing-marker lines. Parsed elements lose all of this, so the
 * source lens is the only place it can be described. The parsed
 * element/title counts ride along so the two lenses can be compared.
 */
export function analyzeFountainSourceFormat(
  source: string,
): FountainSourceFormat {
  const crlf = source.match(/\r\n/g)?.length ?? 0;
  const withoutCrlf = source.replace(/\r\n/g, "");
  const cr = withoutCrlf.match(/\r/g)?.length ?? 0;
  const lf = withoutCrlf.match(/\n/g)?.length ?? 0;
  const kinds = [lf > 0, crlf > 0, cr > 0].filter(Boolean).length;

  const normalized = source.replace(/\r\n?/g, "\n");
  const endsWithNewline = normalized.endsWith("\n");
  const rawLines = normalized === "" ? [] : normalized.split("\n");
  if (endsWithNewline) rawLines.pop();

  let blankLines = 0;
  let maxBlankRun = 0;
  let multipleBlankRuns = 0;
  let currentBlankRun = 0;
  let tabCharacters = 0;
  let linesWithTabs = 0;
  let trailingWhitespaceLines = 0;
  let leadingWhitespaceLines = 0;
  let indentedLines = 0;
  let linesWithDoubleSpace = 0;
  let maxLineLength = 0;
  let linesOver60 = 0;
  let linesOver80 = 0;
  let nonBlankLengthTotal = 0;
  let nonBlankLines = 0;
  const forcingMarkers = {
    sceneHeading: 0, action: 0, character: 0,
    transition: 0, centered: 0, lyrics: 0, total: 0,
  };

  for (const line of rawLines) {
    const length = [...line].length;
    maxLineLength = Math.max(maxLineLength, length);
    if (line.trim() === "") {
      blankLines += 1;
      currentBlankRun += 1;
      maxBlankRun = Math.max(maxBlankRun, currentBlankRun);
    } else {
      if (currentBlankRun >= 2) multipleBlankRuns += 1;
      currentBlankRun = 0;
      nonBlankLines += 1;
      nonBlankLengthTotal += length;
      if (length > 60) linesOver60 += 1;
      if (length > 80) linesOver80 += 1;
    }
    const tabs = line.match(/\t/g)?.length ?? 0;
    tabCharacters += tabs;
    if (tabs > 0) linesWithTabs += 1;
    if (/[ \t]$/.test(line) && line.trim() !== "") trailingWhitespaceLines += 1;
    if (/^[ \t]/.test(line) && line.trim() !== "") leadingWhitespaceLines += 1;
    if (/^ {3,}\S/.test(line)) indentedLines += 1;
    if (/[^ ] {2,}[^ ]/.test(line)) linesWithDoubleSpace += 1;

    const trimmed = line.trim();
    if (/^\.(?!\.)\s*\S/.test(trimmed)) forcingMarkers.sceneHeading += 1;
    else if (trimmed.startsWith("!")) forcingMarkers.action += 1;
    else if (trimmed.startsWith("@")) forcingMarkers.character += 1;
    else if (trimmed.startsWith("~")) forcingMarkers.lyrics += 1;
    else if (trimmed.startsWith(">")) {
      if (/^>\s*.+<\s*$/.test(trimmed)) forcingMarkers.centered += 1;
      else forcingMarkers.transition += 1;
    }
  }
  if (currentBlankRun >= 2) multipleBlankRuns += 1;
  forcingMarkers.total =
    forcingMarkers.sceneHeading + forcingMarkers.action +
    forcingMarkers.character + forcingMarkers.transition +
    forcingMarkers.centered + forcingMarkers.lyrics;

  let leadingBlankLines = 0;
  while (
    leadingBlankLines < rawLines.length &&
    rawLines[leadingBlankLines].trim() === ""
  ) leadingBlankLines += 1;
  let trailingBlankLines = 0;
  while (
    trailingBlankLines < rawLines.length &&
    rawLines[rawLines.length - 1 - trailingBlankLines].trim() === ""
  ) trailingBlankLines += 1;

  const parsed = parseFountain(source);
  return {
    characters: [...source].length,
    bytes: new TextEncoder().encode(source).length,
    lines: rawLines.length,
    blankLines,
    blankShare: share(blankLines, rawLines.length),
    maxBlankRun,
    multipleBlankRuns,
    leadingBlankLines,
    trailingBlankLines,
    lineEndings: { lf, crlf, cr, mixed: kinds > 1 },
    endsWithNewline,
    tabCharacters,
    linesWithTabs,
    trailingWhitespaceLines,
    leadingWhitespaceLines,
    indentedLines,
    linesWithDoubleSpace,
    maxLineLength,
    linesOver60,
    linesOver80,
    averageNonBlankLineLength: nonBlankLines > 0
      ? round(nonBlankLengthTotal / nonBlankLines, 2)
      : null,
    forcingMarkers,
    parsedElements: parsed.elements.length,
    parsedTitlePageEntries: parsed.titlePage.length,
  };
}

// ---------------------------------------------------------------------------
// Speech-block scan
// ---------------------------------------------------------------------------

interface SpeechBlock {
  cueIndex: number;
  memberIndexes: number[];
  pattern: string;
  spokenBlocks: number;
  dialogueBlocks: number;
  lyricsBlocks: number;
  parentheticals: number;
  formattedLines: number;
  words: number;
  dual: boolean;
  pairedDual: boolean;
}

function scanSpeechBlocks(elements: readonly ScreenplayElement[]): {
  blocks: SpeechBlock[];
  orphanIndexes: number[];
  orphanDialogue: number;
  orphanLyrics: number;
  orphanParentheticals: number;
} {
  const blocks: SpeechBlock[] = [];
  const orphanIndexes: number[] = [];
  let orphanDialogue = 0;
  let orphanLyrics = 0;
  let orphanParentheticals = 0;
  let current: SpeechBlock | null = null;

  const close = () => {
    if (current) blocks.push(current);
    current = null;
  };

  elements.forEach((element, index) => {
    if (element.type === "character") {
      close();
      // Paired when the element right before this cue belongs to the
      // speech block that just closed (its cue or a member). A
      // standalone note/boneyard before the cue pairs with nothing.
      const previousBlock = blocks[blocks.length - 1];
      const pairedDual = !!element.dual && previousBlock !== undefined &&
        (previousBlock.cueIndex === index - 1 ||
          previousBlock.memberIndexes.includes(index - 1));
      current = {
        cueIndex: index,
        memberIndexes: [],
        pattern: "character",
        spokenBlocks: 0,
        dialogueBlocks: 0,
        lyricsBlocks: 0,
        parentheticals: 0,
        formattedLines: formattedLineCount(element),
        words: 0,
        dual: !!element.dual,
        pairedDual,
      };
      return;
    }
    if (SPEECH_MEMBER_TYPES.has(element.type)) {
      if (!current) {
        if (element.type === "dialogue") orphanDialogue += 1;
        else if (element.type === "lyrics") orphanLyrics += 1;
        else if (element.type === "parenthetical") orphanParentheticals += 1;
        else return; // standalone note/boneyard: not an orphan
        orphanIndexes.push(index);
        return;
      }
      current.memberIndexes.push(index);
      if (element.type !== "note" && element.type !== "boneyard") {
        current.pattern += `>${element.type}`;
        current.formattedLines += formattedLineCount(element);
      }
      if (element.type === "dialogue" || element.type === "lyrics") {
        current.spokenBlocks += 1;
        if (element.type === "dialogue") current.dialogueBlocks += 1;
        else current.lyricsBlocks += 1;
        current.words += elementWords(element);
      }
      if (element.type === "parenthetical") current.parentheticals += 1;
      return;
    }
    close();
  });
  close();
  return {
    blocks, orphanIndexes, orphanDialogue, orphanLyrics, orphanParentheticals,
  };
}

// ---------------------------------------------------------------------------
// Main report
// ---------------------------------------------------------------------------

function variantGroups(
  entries: ReadonlyArray<{ group: string; form: string }>,
): FormVariantGroup[] {
  const byGroup = new Map<string, string[]>();
  for (const entry of entries) {
    const forms = byGroup.get(entry.group) ?? [];
    forms.push(entry.form);
    byGroup.set(entry.group, forms);
  }
  return [...byGroup.entries()]
    .map(([group, forms]) => ({
      group,
      forms: countShares(forms),
      total: forms.length,
    }))
    .filter((entry) => entry.forms.length > 1)
    .sort((a, b) => b.total - a.total || a.group.localeCompare(b.group));
}

const SCENE_PREFIX_FORM =
  /^(INT\.?\/EXT\.?|EXT\.?\/INT\.?|I\/E\.?|INT\.?|EXT\.?|EST\.?)(?=[\s]|$)/i;

function terminalPunctuationKind(
  text: string,
): "period" | "question" | "exclamation" | "ellipsis" | "dash" | "colon" | "other" | "empty" {
  const cleaned = cleanText(text).trim();
  if (cleaned === "" || cleaned === "()") return "empty";
  if (/(?:\.\.\.|…)$/.test(cleaned)) return "ellipsis";
  if (/(?:--|—|–|-)$/.test(cleaned)) return "dash";
  const last = cleaned[cleaned.length - 1];
  if (last === ".") return "period";
  if (last === "?") return "question";
  if (last === "!") return "exclamation";
  if (last === ":") return "colon";
  return "other";
}

/**
 * Build the format-depth report for a parsed script. Pagination
 * options pass through to paginateScript; thresholds only decide
 * which blocks are listed as long. Supply options.source to attach
 * the raw-source lens.
 */
export function buildScreenplayFormatReport(
  script: ScreenplayScript,
  options: FormatDepthOptions = {},
): ScreenplayFormatReport {
  const elements = script.elements;
  const longActionThreshold = clampedOption(
    options.longActionFormattedLines, 5, 2, 40);
  const longSpeechThreshold = clampedOption(
    options.longSpeechFormattedLines, 10, 2, 60);
  const pagination = paginateScript(script, options);

  // --- Title page -----------------------------------------------------
  const titleEntries: TitlePageEntryShape[] = script.titlePage.map((entry) => {
    const valueLines = entry.value === "" ? 0 : entry.value.split("\n").length;
    return {
      key: entry.key,
      normalizedKey: entry.key.trim().toLowerCase().replace(/\s+/g, " "),
      valueLines,
      continuationLines: Math.max(0, valueLines - 1),
      words: countWords(entry.value),
      characters: [...entry.value].length,
      empty: entry.value.trim() === "",
    };
  });
  const titleKeys = countShares(titleEntries.map((entry) => entry.normalizedKey));
  const hasKey = (...keys: string[]) =>
    titleEntries.some((entry) => keys.includes(entry.normalizedKey));
  const titlePage: TitlePageShape = {
    present: titleEntries.length > 0,
    entries: titleEntries,
    keys: titleKeys,
    duplicateKeys: titleKeys
      .filter((entry) => entry.count > 1)
      .map((entry) => ({ key: entry.value, count: entry.count })),
    emptyValueKeys: titleEntries
      .filter((entry) => entry.empty)
      .map((entry) => entry.key),
    continuationLines: titleEntries.reduce(
      (sum, entry) => sum + entry.continuationLines, 0),
    longestValueLines: titleEntries.reduce(
      (max, entry) => Math.max(max, entry.valueLines), 0),
    hasTitle: hasKey("title"),
    hasAuthor: hasKey("author", "authors", "written by", "screenplay by"),
    hasContact: hasKey("contact"),
    hasDraftDate: hasKey("draft date", "date"),
    hasCopyright: hasKey("copyright"),
    hasSource: hasKey("source", "based on", "story by"),
  };

  // --- Element inventory ----------------------------------------------
  const standaloneFormattedLines = elements.reduce(
    (sum, element) => sum + formattedLineCount(element), 0);
  const elementRows: ElementFormatRow[] = SCREENPLAY_ELEMENT_ORDER.map((type) => {
    const ofType = elements.filter((element) => element.type === type);
    const words = ofType.reduce((sum, element) => sum + elementWords(element), 0);
    const formattedLines = ofType.reduce(
      (sum, element) => sum + formattedLineCount(element), 0);
    const casingCounts = { uppercase: 0, lowercase: 0, mixed: 0, "no-letters": 0 };
    for (const element of ofType) casingCounts[textCasing(element.text)] += 1;
    return {
      type,
      prints: PRINTING_TYPES.has(type),
      count: ofType.length,
      shareOfElements: share(ofType.length, elements.length),
      forced: ofType.filter((element) => element.forced).length,
      empty: ofType.filter(isEmptyElement).length,
      multiline: ofType.filter((element) => element.text.includes("\n")).length,
      textLines: ofType.reduce(
        (sum, element) =>
          sum + (element.text === "" ? 0 : element.text.split("\n").length),
        0),
      words,
      characters: ofType.reduce(
        (sum, element) => sum + elementCharacters(element), 0),
      formattedLines,
      shareOfFormattedLines: share(formattedLines, standaloneFormattedLines),
      averageWords: ofType.length > 0 ? round(words / ofType.length, 2) : null,
      maxWords: ofType.reduce(
        (max, element) => Math.max(max, elementWords(element)), 0),
      averageFormattedLines: ofType.length > 0
        ? round(formattedLines / ofType.length, 2)
        : null,
      maxFormattedLines: ofType.reduce(
        (max, element) => Math.max(max, formattedLineCount(element)), 0),
      uppercase: casingCounts.uppercase,
      lowercase: casingCounts.lowercase,
      mixedCase: casingCounts.mixed,
      noLetters: casingCounts["no-letters"],
      geometry: SCREENPLAY_FORMAT_GEOMETRY[type],
    };
  });
  const rowOf = (type: ScreenplayElementType) =>
    elementRows.find((row) => row.type === type)!;

  // --- Sequence ---------------------------------------------------------
  const pairCounts = new Map<string, ElementPairCount>();
  for (let i = 1; i < elements.length; i += 1) {
    const from = elements[i - 1].type;
    const to = elements[i].type;
    const key = `${from}>${to}`;
    const entry = pairCounts.get(key) ?? { from, to, count: 0, share: 0 };
    entry.count += 1;
    pairCounts.set(key, entry);
  }
  const totalPairs = Math.max(0, elements.length - 1);
  const pairs = [...pairCounts.values()]
    .map((entry) => ({ ...entry, share: share(entry.count, totalPairs) }))
    .sort((a, b) =>
      b.count - a.count ||
      a.from.localeCompare(b.from) ||
      a.to.localeCompare(b.to));

  const runs: ElementRunSummary[] = SCREENPLAY_ELEMENT_ORDER.map((type) => {
    let runCount = 0;
    let longestRun = 0;
    let longestRunStart: number | null = null;
    let current = 0;
    let currentStart = 0;
    elements.forEach((element, index) => {
      if (element.type === type) {
        if (current === 0) {
          runCount += 1;
          currentStart = index;
        }
        current += 1;
        if (current > longestRun) {
          longestRun = current;
          longestRunStart = currentStart;
        }
      } else {
        current = 0;
      }
    });
    return { type, runs: runCount, longestRun, longestRunStart };
  });
  const longestRunEntry = runs.reduce<ElementRunSummary | null>(
    (best, entry) =>
      entry.longestRun > 0 &&
      (best === null || entry.longestRun > best.longestRun)
        ? entry
        : best,
    null,
  );

  const scan = scanSpeechBlocks(elements);
  const speeches = scan.blocks.filter((block) => block.spokenBlocks > 0);
  const emptyBlocks = scan.blocks.filter((block) => block.spokenBlocks === 0);
  const patternCounts = countShares(scan.blocks.map((block) => block.pattern));
  const longestSpeech = speeches.reduce<SpeechBlock | null>(
    (best, block) =>
      best === null || block.formattedLines > best.formattedLines ? block : best,
    null,
  );
  const speech: SpeechBlockShape = {
    cues: scan.blocks.length,
    speeches: speeches.length,
    emptyCues: emptyBlocks.length,
    emptyCueIndexes: emptyBlocks.map((block) => block.cueIndex),
    orphanDialogue: scan.orphanDialogue,
    orphanLyrics: scan.orphanLyrics,
    orphanParentheticals: scan.orphanParentheticals,
    orphanIndexes: scan.orphanIndexes,
    blocksWithParenthetical: scan.blocks.filter(
      (block) => block.parentheticals > 0).length,
    parentheticalsInBlocks: scan.blocks.reduce(
      (sum, block) => sum + block.parentheticals, 0),
    dialogueBlocksInSpeeches: scan.blocks.reduce(
      (sum, block) => sum + block.dialogueBlocks, 0),
    lyricsBlocksInSpeeches: scan.blocks.reduce(
      (sum, block) => sum + block.lyricsBlocks, 0),
    spokenBlocksPerSpeech: distribution(
      speeches.map((block) => block.spokenBlocks)),
    speechFormattedLines: distribution(
      speeches.map((block) => block.formattedLines)),
    speechWords: distribution(speeches.map((block) => block.words)),
    longestSpeechElementIndex: longestSpeech?.cueIndex ?? null,
    longestSpeechFormattedLines: longestSpeech?.formattedLines ?? 0,
    patterns: patternCounts.map((entry) => ({
      pattern: entry.value, count: entry.count, share: entry.share,
    })),
    dualCues: scan.blocks.filter((block) => block.dual).length,
    dualPairs: scan.blocks.filter((block) => block.pairedDual).length,
    unpairedDualCueIndexes: scan.blocks
      .filter((block) => block.dual && !block.pairedDual)
      .map((block) => block.cueIndex),
  };

  const indexesWhere = (
    predicate: (element: ScreenplayElement, index: number) => boolean,
  ) => elements
    .map((element, index) => (predicate(element, index) ? index : -1))
    .filter((index) => index >= 0);
  const lastPrintingIndex = (() => {
    for (let i = elements.length - 1; i >= 0; i -= 1) {
      if (PRINTING_TYPES.has(elements[i].type)) return i;
    }
    return -1;
  })();

  const sequence: SequenceShape = {
    pairs,
    totalPairs,
    runs,
    longestRun: longestRunEntry && longestRunEntry.longestRunStart !== null
      ? {
          type: longestRunEntry.type,
          length: longestRunEntry.longestRun,
          startIndex: longestRunEntry.longestRunStart,
        }
      : null,
    speech,
    consecutiveTransitions: indexesWhere(
      (element, index) =>
        element.type === "transition" &&
        elements[index - 1]?.type === "transition"),
    consecutiveSceneHeadings: indexesWhere(
      (element, index) =>
        element.type === "scene_heading" &&
        elements[index - 1]?.type === "scene_heading"),
    trailingSceneHeadingIndex:
      lastPrintingIndex >= 0 &&
      elements[lastPrintingIndex].type === "scene_heading"
        ? lastPrintingIndex
        : null,
    adjacentPageBreaks: indexesWhere(
      (element, index) =>
        element.type === "page_break" &&
        elements[index - 1]?.type === "page_break"),
  };

  // --- Casing and consistency -------------------------------------------
  const cues = elements.filter((element) => element.type === "character");
  const headings = elements.filter(
    (element) => element.type === "scene_heading");
  const transitions = elements.filter(
    (element) => element.type === "transition");
  const parentheticals = elements.filter(
    (element) => element.type === "parenthetical");

  const extensionForms = cues
    .map((cue) => cue.extension?.trim())
    .filter((extension): extension is string => !!extension);
  const familyCounts = new Map<ExtensionFamily, number>();
  for (const cue of cues) {
    const family = extensionFamily(cue.extension);
    familyCounts.set(family, (familyCounts.get(family) ?? 0) + 1);
  }
  const transitionPunctuation = { colon: 0, period: 0, none: 0, other: 0 };
  for (const transition of transitions) {
    const text = transition.text.trim();
    if (text.endsWith(":")) transitionPunctuation.colon += 1;
    else if (text.endsWith(".")) transitionPunctuation.period += 1;
    else if (/[A-Za-z0-9]$/.test(text)) transitionPunctuation.none += 1;
    else transitionPunctuation.other += 1;
  }
  const parentheticalTexts = parentheticals.map((element) =>
    element.text.trim().toLowerCase().replace(/\s+/g, " "));
  const casing: CasingShape = {
    characterNameVariants: variantGroups(cues.map((cue) => ({
      group: cue.text.trim().replace(/\s+/g, " ").toUpperCase(),
      form: cue.text.trim().replace(/\s+/g, " "),
    }))),
    distinctCharacterNames: new Set(
      cues.map((cue) => cue.text.trim().replace(/\s+/g, " ").toUpperCase()),
    ).size,
    extensions: countShares(extensionForms),
    extensionFamilies: [...familyCounts.entries()]
      .map(([family, count]) => ({
        family, count, share: share(count, cues.length),
      }))
      .sort((a, b) => b.count - a.count || a.family.localeCompare(b.family)),
    extensionVariants: variantGroups(
      cues
        .filter((cue) => cue.extension)
        .map((cue) => ({
          // "other" extensions group by their normalized spelling so
          // (FILTERED) beside (filtered) still reads as one family.
          group: extensionFamily(cue.extension) === "other"
            ? `other:${cue.extension!.replace(/[^A-Za-z]/g, "").toUpperCase()}`
            : extensionFamily(cue.extension),
          form: cue.extension!.trim(),
        })),
    ),
    cuesWithExtension: extensionForms.length,
    cuesWithoutExtension: cues.length - extensionForms.length,
    scenePrefixes: countShares(headings.map((heading) =>
      parseSceneHeadingDetailed(heading.text, { sceneNumber: heading.sceneNumber }).prefix ??
      "none")),
    scenePrefixVariants: variantGroups(
      headings.flatMap((heading) => {
        const form = SCENE_PREFIX_FORM.exec(heading.text.trim())?.[1];
        const canonical = parseSceneHeadingDetailed(
          heading.text, { sceneNumber: heading.sceneNumber }).prefix;
        return form && canonical ? [{ group: canonical, form }] : [];
      }),
    ),
    nonUppercaseSceneHeadings: indexesWhere(
      (element) =>
        element.type === "scene_heading" &&
        textCasing(element.text) !== "uppercase" &&
        textCasing(element.text) !== "no-letters"),
    nonUppercaseCues: indexesWhere(
      (element) =>
        element.type === "character" &&
        textCasing(element.text) !== "uppercase" &&
        textCasing(element.text) !== "no-letters"),
    nonUppercaseTransitions: indexesWhere(
      (element) =>
        element.type === "transition" &&
        textCasing(element.text) !== "uppercase" &&
        textCasing(element.text) !== "no-letters"),
    transitions: countShares(
      transitions.map((element) => element.text.trim())),
    transitionPunctuation,
    transitionVariants: variantGroups(transitions.map((element) => ({
      group: element.text.trim().toUpperCase()
        .replace(/\s+/g, " ").replace(/[.:]+$/, ""),
      form: element.text.trim(),
    }))),
    parentheticals: {
      total: parentheticals.length,
      empty: parentheticals.filter(isEmptyElement).length,
      oneWord: parentheticals.filter(
        (element) => countWords(element.text) === 1).length,
      multiWord: parentheticals.filter(
        (element) => countWords(element.text) > 1).length,
      lowercase: parentheticals.filter(
        (element) => textCasing(element.text) === "lowercase").length,
      uppercase: parentheticals.filter(
        (element) => textCasing(element.text) === "uppercase").length,
      mixedCase: parentheticals.filter(
        (element) => textCasing(element.text) === "mixed").length,
      withEllipsis: parentheticals.filter(
        (element) => /\.\.\.|…/.test(element.text)).length,
      withDash: parentheticals.filter(
        (element) => /--|—/.test(element.text)).length,
      common: countShares(parentheticalTexts.filter((text) => text !== "")),
    },
  };

  // --- Markup -------------------------------------------------------------
  const inlineNoteTexts: string[] = [];
  const inlineNotesByType = new Map<ScreenplayElementType, number>();
  let elementsWithNotes = 0;
  for (const element of elements) {
    if (element.type === "note" || element.type === "boneyard") continue;
    const notes = extractInlineNotes(element.text);
    if (notes.length > 0) {
      elementsWithNotes += 1;
      inlineNoteTexts.push(...notes);
      inlineNotesByType.set(
        element.type, (inlineNotesByType.get(element.type) ?? 0) + notes.length);
    }
  }
  const emphasisCounts = { bold: 0, italic: 0, boldItalic: 0, underline: 0 };
  const emphasisByType = new Map<ScreenplayElementType, number>();
  let elementsWithEmphasis = 0;
  const EMPHASIS = /\*\*\*[^*\n]+\*\*\*|\*\*[^*\n]+\*\*|\*[^*\n]+\*|_[^_\n]+_/g;
  for (const element of elements) {
    if (element.type === "note" || element.type === "boneyard") continue;
    const spans = element.text.match(EMPHASIS) ?? [];
    if (spans.length === 0) continue;
    elementsWithEmphasis += 1;
    emphasisByType.set(
      element.type, (emphasisByType.get(element.type) ?? 0) + spans.length);
    for (const span of spans) {
      if (span.startsWith("***")) emphasisCounts.boldItalic += 1;
      else if (span.startsWith("**")) emphasisCounts.bold += 1;
      else if (span.startsWith("*")) emphasisCounts.italic += 1;
      else emphasisCounts.underline += 1;
    }
  }
  const byTypeList = (map: Map<ScreenplayElementType, number>) =>
    SCREENPLAY_ELEMENT_ORDER
      .filter((type) => (map.get(type) ?? 0) > 0)
      .map((type) => ({ type, count: map.get(type)! }));

  const sectionElements = elements
    .map((element, index) => ({ element, index }))
    .filter(({ element }) => element.type === "section");
  const sectionDepthJumps: number[] = [];
  for (let i = 1; i < sectionElements.length; i += 1) {
    const previousDepth = sectionElements[i - 1].element.depth ?? 1;
    const depth = sectionElements[i].element.depth ?? 1;
    if (depth > previousDepth + 1) {
      sectionDepthJumps.push(sectionElements[i].index);
    }
  }
  const synopsesAfterSection = indexesWhere(
    (element, index) =>
      element.type === "synopsis" &&
      elements[index - 1]?.type === "section");
  const synopsesElsewhere = indexesWhere(
    (element, index) =>
      element.type === "synopsis" &&
      elements[index - 1]?.type !== "section");

  const actionAllCapsWords: string[] = [];
  for (const element of elements) {
    if (element.type !== "action") continue;
    const tokens = cleanText(element.text).match(/[A-Za-z][A-Za-z'-]*/g) ?? [];
    for (const token of tokens) {
      const letters = token.replace(/[^A-Za-z]/g, "");
      if (letters.length >= 2 && letters === letters.toUpperCase()) {
        actionAllCapsWords.push(token.toUpperCase());
      }
    }
  }

  const terminalTypes: ScreenplayElementType[] = [
    "action", "dialogue", "parenthetical", "centered", "lyrics",
  ];
  const markup: MarkupShape = {
    inlineNotes: {
      count: inlineNoteTexts.length,
      elementsWithNotes,
      words: inlineNoteTexts.reduce((sum, note) => sum + countWords(note), 0),
      characters: inlineNoteTexts.reduce(
        (sum, note) => sum + [...note].length, 0),
      longestCharacters: inlineNoteTexts.reduce(
        (max, note) => Math.max(max, [...note].length), 0),
      byElementType: byTypeList(inlineNotesByType),
    },
    emphasis: {
      ...emphasisCounts,
      totalSpans: emphasisCounts.bold + emphasisCounts.italic +
        emphasisCounts.boldItalic + emphasisCounts.underline,
      elementsWithEmphasis,
      byElementType: byTypeList(emphasisByType),
    },
    standaloneNotes: rowOf("note").count,
    standaloneNoteWords: rowOf("note").words,
    boneyardElements: rowOf("boneyard").count,
    boneyardWords: rowOf("boneyard").words,
    sections: sectionElements.length,
    sectionDepths: countShares(sectionElements.map(
      ({ element }) => "#".repeat(Math.min(6, Math.max(1, element.depth ?? 1))))),
    maxSectionDepth: sectionElements.reduce(
      (max, { element }) => Math.max(max, element.depth ?? 1), 0),
    sectionDepthJumps,
    synopses: rowOf("synopsis").count,
    synopsesAfterSection: synopsesAfterSection.length,
    synopsesElsewhere,
    pageBreaks: rowOf("page_break").count,
    actionAllCaps: {
      count: actionAllCapsWords.length,
      distinct: new Set(actionAllCapsWords).size,
      words: countShares(actionAllCapsWords),
    },
    terminalPunctuation: terminalTypes.map((type) => {
      const row = {
        type, period: 0, question: 0, exclamation: 0, ellipsis: 0,
        dash: 0, colon: 0, other: 0, empty: 0,
      };
      for (const element of elements) {
        if (element.type === type) row[terminalPunctuationKind(element.text)] += 1;
      }
      return row;
    }),
  };

  // --- Pagination shape ---------------------------------------------------
  const pageRows: FormatPageRow[] = pagination.pages.map((page) => {
    const starting = pagination.placements.filter(
      (placement) =>
        placement.page === page.pageNumber && placement.formattedLines > 0);
    const typesOnPage = page.elementIndexes
      .map((index) => elements[index]?.type)
      .filter((type): type is ScreenplayElementType => type !== undefined);
    return {
      pageNumber: page.pageNumber,
      formattedLines: page.formattedLines,
      remainingLines: page.remainingLines,
      fill: share(page.formattedLines, pagination.linesPerPage),
      elementsStarting: starting.length,
      firstElementType: typesOnPage[0] ?? null,
      lastElementType: typesOnPage[typesOnPage.length - 1] ?? null,
      sceneHeadingsStarting: starting.filter(
        (placement) => placement.type === "scene_heading").length,
      continuationLines: page.continuationLines,
    };
  });
  const splitElements = pagination.placements
    .filter((placement) => placement.splitAcrossPages)
    .map((placement) => ({
      elementIndex: placement.elementIndex,
      type: placement.type,
      page: placement.page,
      formattedLines: placement.formattedLines,
    }));
  const headingPlacements = pagination.placements.filter(
    (placement) => placement.type === "scene_heading");
  const paginationShape: PaginationShape = {
    isEstimate: true,
    label: pagination.label,
    estimatedPages: pagination.estimatedPages,
    pageCount: pagination.pageCount,
    linesPerPage: pagination.linesPerPage,
    totalFormattedLines: pagination.totalFormattedLines,
    standaloneFormattedLines,
    residualLines: pagination.totalFormattedLines - standaloneFormattedLines,
    continuationCount: pagination.continuations.length,
    continuationLines: pagination.pages.reduce(
      (sum, page) => sum + page.continuationLines, 0),
    continuations: pagination.continuations.map((continuation) => ({
      elementIndex: continuation.elementIndex,
      speaker: continuation.speaker,
      fromPage: continuation.fromPage,
      toPage: continuation.toPage,
    })),
    splitElements,
    pages: pageRows,
    pageFill: distribution(pageRows.map((page) => page.fill)),
    fullPages: pageRows.filter((page) => page.remainingLines === 0).length,
    nearFullPages: pageRows.filter((page) => page.fill >= 0.9).length,
    sparsePages: pageRows
      .filter(
        (page) =>
          page.fill < 0.5 && page.pageNumber < pagination.pageCount)
      .map((page) => page.pageNumber),
    blankPages: pageRows
      .filter((page) => page.formattedLines === 0)
      .map((page) => page.pageNumber),
    lastPageFill: pageRows[pageRows.length - 1]?.fill ?? 0,
    explicitPageBreakIndexes: indexesWhere(
      (element) => element.type === "page_break"),
    headingsStartingPage: headingPlacements.filter(
      (placement) => placement.lineOffset === 0).length,
    headingsMidPage: headingPlacements.filter(
      (placement) => placement.lineOffset > 0).length,
  };

  // --- Summary --------------------------------------------------------------
  const longActionIndexes = indexesWhere(
    (element) =>
      element.type === "action" &&
      formattedLineCount(element) >= longActionThreshold);
  const longSpeechBlocks = speeches.filter(
    (block) => block.formattedLines >= longSpeechThreshold);
  const printingElements = elements.filter(
    (element) => PRINTING_TYPES.has(element.type)).length;
  const summary: FormatSummary = {
    elements: elements.length,
    printingElements,
    nonPrintingElements: elements.length - printingElements,
    printingShare: share(printingElements, elements.length),
    titlePageEntries: titleEntries.length,
    hasTitlePage: titlePage.present,
    sceneHeadings: headings.length,
    cues: cues.length,
    speeches: speeches.length,
    dualCues: speech.dualCues,
    dualPairs: speech.dualPairs,
    standaloneFormattedLines,
    paginatedFormattedLines: pagination.totalFormattedLines,
    estimatedPages: pagination.estimatedPages,
    pageCount: pagination.pageCount,
    linesPerPage: pagination.linesPerPage,
    printedWords: elementRows
      .filter((row) => row.prints)
      .reduce((sum, row) => sum + row.words, 0),
    nonPrintingWords: elementRows
      .filter((row) => !row.prints)
      .reduce((sum, row) => sum + row.words, 0),
    totalWords: elementRows.reduce((sum, row) => sum + row.words, 0),
    forcedElements: elements.filter((element) => element.forced).length,
    emptyElements: elements.filter(isEmptyElement).length,
    multilineElements: elements.filter(
      (element) => element.text.includes("\n")).length,
    inlineNotes: markup.inlineNotes.count,
    emphasisSpans: markup.emphasis.totalSpans,
    explicitPageBreaks: markup.pageBreaks,
    continuations: pagination.continuations.length,
    splitElements: splitElements.length,
    longActionBlocks: longActionIndexes.length,
    longSpeeches: longSpeechBlocks.length,
    longActionThreshold,
    longSpeechThreshold,
  };

  // --- Observations: measured facts, stated neutrally -----------------------
  const observations: FormatObservation[] = [];
  const observe = (
    code: FormatObservationCode,
    message: string,
    elementIndexes: number[] = [],
    values: string[] = [],
  ) => observations.push({ code, message, elementIndexes, values });

  if (elements.length === 0) {
    observe("no-elements", "The script contains no elements.");
  } else if (printingElements === 0) {
    observe(
      "no-printing-elements",
      "No element prints on the formatted page; the script is notes, sections, or other non-printing material.");
  }
  if (elements.length > 0 && !titlePage.present) {
    observe("no-title-page", "The script has no title page entries.");
  }
  if (titlePage.duplicateKeys.length > 0) {
    observe(
      "duplicate-title-keys",
      "These title page keys appear more than once.",
      [],
      titlePage.duplicateKeys.map(
        (entry) => `${entry.key} x${entry.count}`));
  }
  if (titlePage.emptyValueKeys.length > 0) {
    observe(
      "empty-title-values",
      "These title page entries carry no value.",
      [],
      titlePage.emptyValueKeys);
  }
  const emptyIndexes = indexesWhere((element) => isEmptyElement(element));
  if (emptyIndexes.length > 0) {
    observe(
      "empty-elements",
      `${emptyIndexes.length} element(s) carry no text (page breaks aside).`,
      emptyIndexes);
  }
  if (speech.orphanIndexes.length > 0) {
    observe(
      "orphan-spoken-elements",
      `${speech.orphanIndexes.length} dialogue/lyrics/parenthetical element(s) sit outside any character cue block.`,
      speech.orphanIndexes);
  }
  if (speech.emptyCues > 0) {
    observe(
      "empty-cues",
      `${speech.emptyCues} character cue(s) have no dialogue or lyrics in their block.`,
      speech.emptyCueIndexes,
      speech.emptyCueIndexes.map((index) => elements[index].text));
  }
  if (speech.unpairedDualCueIndexes.length > 0) {
    observe(
      "unpaired-dual-cues",
      `${speech.unpairedDualCueIndexes.length} dual-dialogue cue(s) are not immediately preceded by another speech block.`,
      speech.unpairedDualCueIndexes,
      speech.unpairedDualCueIndexes.map((index) => elements[index].text));
  }
  if (casing.characterNameVariants.length > 0) {
    observe(
      "character-name-variants",
      "These character names are written in more than one form.",
      [],
      casing.characterNameVariants.map((group) =>
        group.forms.map((form) => `${form.value} x${form.count}`).join(" / ")));
  }
  if (casing.extensionVariants.length > 0) {
    observe(
      "extension-variants",
      "These character extensions are spelled more than one way.",
      [],
      casing.extensionVariants.map((group) =>
        group.forms.map((form) => `${form.value} x${form.count}`).join(" / ")));
  }
  if (casing.scenePrefixVariants.length > 0) {
    observe(
      "scene-prefix-variants",
      "These scene-heading prefixes are written in more than one form.",
      [],
      casing.scenePrefixVariants.map((group) =>
        `${group.group}: ${group.forms
          .map((form) => `${form.value} x${form.count}`).join(" / ")}`));
  }
  if (casing.transitionVariants.length > 0) {
    observe(
      "transition-variants",
      "These transitions are written with more than one form or punctuation.",
      [],
      casing.transitionVariants.map((group) =>
        group.forms.map((form) => `${form.value} x${form.count}`).join(" / ")));
  }
  if (casing.nonUppercaseSceneHeadings.length > 0) {
    observe(
      "non-uppercase-headings",
      `${casing.nonUppercaseSceneHeadings.length} scene heading(s) are not uppercase as written; the page renders them uppercase.`,
      casing.nonUppercaseSceneHeadings);
  }
  if (casing.nonUppercaseCues.length > 0) {
    observe(
      "non-uppercase-cues",
      `${casing.nonUppercaseCues.length} character cue(s) are not uppercase as written; the page renders them uppercase.`,
      casing.nonUppercaseCues,
      casing.nonUppercaseCues.map((index) => elements[index].text));
  }
  if (casing.nonUppercaseTransitions.length > 0) {
    observe(
      "non-uppercase-transitions",
      `${casing.nonUppercaseTransitions.length} transition(s) are not uppercase as written; the page renders them uppercase.`,
      casing.nonUppercaseTransitions);
  }
  if (longActionIndexes.length > 0) {
    observe(
      "long-action-blocks",
      `${longActionIndexes.length} action block(s) run to at least ${longActionThreshold} formatted lines.`,
      longActionIndexes);
  }
  if (longSpeechBlocks.length > 0) {
    observe(
      "long-speeches",
      `${longSpeechBlocks.length} speech block(s) run to at least ${longSpeechThreshold} standalone formatted lines, cue included.`,
      longSpeechBlocks.map((block) => block.cueIndex),
      longSpeechBlocks.map((block) => elements[block.cueIndex].text));
  }
  if (sequence.consecutiveTransitions.length > 0) {
    observe(
      "consecutive-transitions",
      `${sequence.consecutiveTransitions.length} transition(s) directly follow another transition.`,
      sequence.consecutiveTransitions);
  }
  if (sequence.consecutiveSceneHeadings.length > 0) {
    observe(
      "consecutive-scene-headings",
      `${sequence.consecutiveSceneHeadings.length} scene heading(s) directly follow another scene heading, with no elements between.`,
      sequence.consecutiveSceneHeadings);
  }
  if (sequence.trailingSceneHeadingIndex !== null) {
    observe(
      "trailing-scene-heading",
      "The last printing element is a scene heading.",
      [sequence.trailingSceneHeadingIndex]);
  }
  if (sequence.adjacentPageBreaks.length > 0) {
    observe(
      "adjacent-page-breaks",
      `${sequence.adjacentPageBreaks.length} page break(s) directly follow another page break.`,
      sequence.adjacentPageBreaks);
  }
  if (markup.sectionDepthJumps.length > 0) {
    observe(
      "section-depth-jumps",
      `${markup.sectionDepthJumps.length} section(s) sit more than one depth level below the previous section.`,
      markup.sectionDepthJumps);
  }
  if (markup.synopsesElsewhere.length > 0) {
    observe(
      "synopses-elsewhere",
      `${markup.synopsesElsewhere.length} synopsis line(s) do not directly follow a section.`,
      markup.synopsesElsewhere);
  }
  if (splitElements.length > 0) {
    observe(
      "split-elements",
      `${splitElements.length} element(s) split across a page boundary in the pagination estimate.`,
      splitElements.map((entry) => entry.elementIndex));
  }
  if (pagination.continuations.length > 0) {
    observe(
      "continuations",
      `${pagination.continuations.length} speech split(s) charge (MORE)/(CONT'D) lines in the pagination estimate.`,
      pagination.continuations.map((entry) => entry.elementIndex),
      pagination.continuations.map((entry) => entry.speaker));
  }
  if (markup.pageBreaks > 0) {
    observe(
      "explicit-page-breaks",
      `${markup.pageBreaks} explicit page break(s) shape the page count.`,
      paginationShape.explicitPageBreakIndexes);
  }

  return {
    descriptiveOnly: true,
    summary,
    titlePage,
    elements: elementRows,
    sequence,
    casing,
    markup,
    pagination: paginationShape,
    canonical: analyzeFountainSourceFormat(generateFountain(script)),
    source: options.source !== undefined
      ? analyzeFountainSourceFormat(options.source)
      : null,
    observations,
    method: [
      "Descriptive format report: element inventory, sequence, casing, markup, and pagination shape counted from the script elements; no score or advice is attached.",
      "Geometry is the industry column model inside a 6in text column (dialogue 1in in / 3.3in wide, cue 2.2in in, parenthetical 1.6in in / 2in wide), matching screenplay.css percentages and the pagination wrap widths.",
      `Page figures are the pagination estimate (${pagination.linesPerPage} lines/page, (MORE)/(CONT'D) ${pagination.moreContd ? "charged" : "not charged"}); standalone formatted lines measure dual-dialogue columns separately, so they can exceed the paginated total.`,
      "Word and character counts measure printed text: inline [[notes]] and emphasis markers removed, cue extensions and scene numbers included. Notes, boneyard, sections, and synopses do not print.",
      `A long action block runs to at least ${longActionThreshold} formatted lines and a long speech to at least ${longSpeechThreshold} standalone formatted lines (the thresholds in force for this report).`,
      "The canonical lens measures generateFountain(script); the source lens, when supplied, measures the raw Fountain as written, including blank lines and forcing markers that parsing discards.",
    ],
  };
}

/** Build the report from raw Fountain source, attaching the source lens. */
export function buildScreenplayFormatReportFromSource(
  source: string,
  options: Omit<FormatDepthOptions, "source"> = {},
): ScreenplayFormatReport {
  return buildScreenplayFormatReport(parseFountain(source), {
    ...options,
    source,
  });
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

function cell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();
}

function percent(fraction: number): string {
  return `${Math.round(fraction * 100)}%`;
}

function capped<T>(items: readonly T[], max: number | undefined): T[] {
  if (max === undefined || !Number.isFinite(max)) return [...items];
  return items.slice(0, Math.max(0, Math.floor(max)));
}

function sourceLines(label: string, source: FountainSourceFormat): string[] {
  const markers = source.forcingMarkers;
  return [
    `- ${label}: ${source.lines} lines, ${source.blankLines} blank ` +
      `(${percent(source.blankShare)}), longest blank run ${source.maxBlankRun}, ` +
      `${source.multipleBlankRuns} run(s) of 2+ blanks`,
    `- ${label} whitespace: ${source.tabCharacters} tab(s) on ` +
      `${source.linesWithTabs} line(s), ${source.trailingWhitespaceLines} ` +
      `trailing-whitespace line(s), ${source.indentedLines} indented line(s), ` +
      `${source.linesWithDoubleSpace} double-space line(s)`,
    `- ${label} markers: ${markers.total} forcing-marker line(s) ` +
      `(scene ${markers.sceneHeading}, action ${markers.action}, ` +
      `character ${markers.character}, transition ${markers.transition}, ` +
      `centered ${markers.centered}, lyrics ${markers.lyrics}); ` +
      `longest line ${source.maxLineLength} characters, ` +
      `${source.linesOver60} line(s) over 60`,
  ];
}

/** Render the report as a plain Markdown sheet. */
export function renderScreenplayFormatReport(
  report: ScreenplayFormatReport,
  options: RenderFormatReportOptions = {},
): string {
  const lines: string[] = [];
  const summary = report.summary;
  lines.push("# Screenplay format — descriptive report");
  lines.push("");
  lines.push("## At a glance");
  lines.push(
    `- Elements: ${summary.elements} (${summary.printingElements} printing, ` +
      `${summary.nonPrintingElements} non-printing) · Scenes: ` +
      `${summary.sceneHeadings} · Cues: ${summary.cues} · Speeches: ` +
      `${summary.speeches}`,
  );
  lines.push(
    `- Estimated length: ${summary.estimatedPages} pages across ` +
      `${summary.pageCount} page(s) at ${summary.linesPerPage} lines/page ` +
      `(estimate) · ${summary.paginatedFormattedLines} paginated lines, ` +
      `${summary.standaloneFormattedLines} standalone`,
  );
  lines.push(
    `- Words: ${summary.printedWords} printed, ` +
      `${summary.nonPrintingWords} non-printing · Inline notes: ` +
      `${summary.inlineNotes} · Emphasis spans: ${summary.emphasisSpans}`,
  );
  lines.push(
    `- Forced-marker elements: ${summary.forcedElements} · Empty elements: ` +
      `${summary.emptyElements} · Multi-line elements: ` +
      `${summary.multilineElements} · Explicit page breaks: ` +
      `${summary.explicitPageBreaks}`,
  );
  if (report.titlePage.present) {
    const title = report.titlePage;
    const present = [
      title.hasTitle ? "title" : null,
      title.hasAuthor ? "author" : null,
      title.hasContact ? "contact" : null,
      title.hasDraftDate ? "draft date" : null,
      title.hasCopyright ? "copyright" : null,
      title.hasSource ? "source" : null,
    ].filter(Boolean).join(", ");
    lines.push(
      `- Title page: ${title.entries.length} entr${title.entries.length === 1 ? "y" : "ies"}` +
        (present ? ` (${present})` : "") +
        `, ${title.continuationLines} continuation line(s)`,
    );
  } else {
    lines.push("- Title page: none");
  }

  lines.push("");
  lines.push("## Elements");
  lines.push("| Element | Count | Share | Lines | Words | Forced | Empty | Column |");
  lines.push("| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |");
  for (const row of report.elements) {
    const column = row.geometry.prints
      ? `${row.geometry.indentInches}in in, ${row.geometry.widthInches}in wide, ` +
        `${row.geometry.wrapColumns} cols, ${row.geometry.alignment}`
      : "does not print";
    lines.push(
      `| ${row.type} | ${row.count} | ${percent(row.shareOfElements)} | ` +
        `${row.formattedLines} | ${row.words} | ${row.forced} | ${row.empty} | ` +
        `${column} |`,
    );
  }

  lines.push("");
  lines.push("## Speech shape");
  const speech = report.sequence.speech;
  lines.push(
    `- Speeches: ${speech.speeches} of ${speech.cues} cue(s); empty cues ` +
      `${speech.emptyCues}; orphan spoken elements ${speech.orphanIndexes.length}; ` +
      `dual cues ${speech.dualCues} (${speech.dualPairs} paired)`,
  );
  lines.push(
    `- Parentheticals in blocks: ${speech.parentheticalsInBlocks} across ` +
      `${speech.blocksWithParenthetical} block(s); longest speech ` +
      `${speech.longestSpeechFormattedLines} standalone formatted lines`,
  );
  const shownPatterns = capped(speech.patterns, options.maxPatterns);
  for (const pattern of shownPatterns) {
    lines.push(
      `- Pattern ${pattern.pattern}: x${pattern.count} (${percent(pattern.share)})`);
  }
  if (shownPatterns.length < speech.patterns.length) {
    lines.push(
      `…and ${speech.patterns.length - shownPatterns.length} more pattern(s).`);
  }
  const topPairs = report.sequence.pairs.slice(0, 5)
    .map((pair) => `${pair.from} > ${pair.to} x${pair.count}`)
    .join(", ");
  if (topPairs) lines.push(`- Most frequent element pairs: ${topPairs}`);
  if (report.sequence.longestRun) {
    lines.push(
      `- Longest run: ${report.sequence.longestRun.length} x ` +
        `${report.sequence.longestRun.type} from element ` +
        `${report.sequence.longestRun.startIndex}`);
  }

  lines.push("");
  lines.push("## Casing and consistency");
  const casing = report.casing;
  lines.push(
    `- Character names: ${casing.distinctCharacterNames} distinct, ` +
      `${casing.characterNameVariants.length} written in more than one form; ` +
      `cues with extension ${casing.cuesWithExtension}, without ` +
      `${casing.cuesWithoutExtension}`,
  );
  if (casing.extensions.length > 0) {
    lines.push(
      `- Extensions: ${casing.extensions
        .map((entry) => `${cell(entry.value)} x${entry.count}`).join(", ")}`);
  }
  if (casing.scenePrefixes.length > 0) {
    lines.push(
      `- Scene prefixes: ${casing.scenePrefixes
        .map((entry) => `${entry.value} x${entry.count}`).join(", ")}`);
  }
  if (casing.transitions.length > 0) {
    lines.push(
      `- Transitions: ${casing.transitions
        .map((entry) => `${cell(entry.value)} x${entry.count}`).join(", ")} ` +
        `(colon ${casing.transitionPunctuation.colon}, period ` +
        `${casing.transitionPunctuation.period}, none ` +
        `${casing.transitionPunctuation.none})`,
    );
  }
  lines.push(
    `- Parentheticals: ${casing.parentheticals.total} ` +
      `(${casing.parentheticals.oneWord} one-word, ` +
      `${casing.parentheticals.multiWord} multi-word, ` +
      `${casing.parentheticals.lowercase} lowercase)`,
  );
  if (report.markup.actionAllCaps.count > 0) {
    lines.push(
      `- All-caps words in action: ${report.markup.actionAllCaps.count} ` +
        `(${report.markup.actionAllCaps.distinct} distinct; ` +
        `${report.markup.actionAllCaps.words.slice(0, 8)
          .map((entry) => `${entry.value} x${entry.count}`).join(", ")})`,
    );
  }

  lines.push("");
  lines.push("## Markup");
  const markup = report.markup;
  lines.push(
    `- Inline notes: ${markup.inlineNotes.count} in ` +
      `${markup.inlineNotes.elementsWithNotes} element(s), ` +
      `${markup.inlineNotes.words} words · Standalone notes: ` +
      `${markup.standaloneNotes} · Boneyard: ${markup.boneyardElements}`,
  );
  lines.push(
    `- Emphasis: bold ${markup.emphasis.bold}, italic ` +
      `${markup.emphasis.italic}, bold-italic ${markup.emphasis.boldItalic}, ` +
      `underline ${markup.emphasis.underline} across ` +
      `${markup.emphasis.elementsWithEmphasis} element(s)`,
  );
  lines.push(
    `- Sections: ${markup.sections} (deepest ` +
      `${"#".repeat(Math.max(1, markup.maxSectionDepth))}) · Synopses: ` +
      `${markup.synopses} · Page breaks: ${markup.pageBreaks}`,
  );

  lines.push("");
  lines.push("## Pages (estimate)");
  const pagination = report.pagination;
  lines.push(
    `- ${pagination.label} · Fill: average ` +
      `${pagination.pageFill.mean === null ? "—" : percent(pagination.pageFill.mean)}, ` +
      `last page ${percent(pagination.lastPageFill)}, ` +
      `${pagination.nearFullPages} near-full, ${pagination.blankPages.length} blank`,
  );
  lines.push(
    `- Split elements: ${pagination.splitElements.length} · ` +
      `(MORE)/(CONT'D) continuations: ${pagination.continuationCount} · ` +
      `Headings starting a page: ${pagination.headingsStartingPage}, ` +
      `mid-page: ${pagination.headingsMidPage}`,
  );
  const shownPages = capped(pagination.pages, options.maxPages);
  if (shownPages.length > 0) {
    lines.push("| Page | Lines | Fill | Starts | Ends | Headings |");
    lines.push("| ---: | ---: | ---: | --- | --- | ---: |");
    for (const page of shownPages) {
      lines.push(
        `| ${page.pageNumber} | ${page.formattedLines} | ${percent(page.fill)} | ` +
          `${page.firstElementType ?? "—"} | ${page.lastElementType ?? "—"} | ` +
          `${page.sceneHeadingsStarting} |`,
      );
    }
    if (shownPages.length < pagination.pages.length) {
      lines.push(
        `…and ${pagination.pages.length - shownPages.length} more page(s).`);
    }
  }

  lines.push("");
  lines.push("## Source");
  lines.push(...sourceLines("Canonical Fountain", report.canonical));
  if (options.includeSource !== false && report.source) {
    lines.push(...sourceLines("Supplied source", report.source));
  }

  if (options.includeObservations !== false && report.observations.length > 0) {
    lines.push("");
    lines.push("## Observations");
    for (const observation of report.observations) {
      const where = observation.elementIndexes.length > 0
        ? ` (elements ${observation.elementIndexes.slice(0, 12).join(", ")}` +
          `${observation.elementIndexes.length > 12 ? ", …" : ""})`
        : "";
      const values = observation.values.length > 0
        ? ` (${observation.values.map(cell).join("; ")})`
        : "";
      lines.push(`- ${observation.message}${where}${values}`);
    }
  }

  lines.push("");
  lines.push("## Method");
  for (const note of report.method) lines.push(`- ${note}`);
  return `${lines.join("\n")}\n`;
}
