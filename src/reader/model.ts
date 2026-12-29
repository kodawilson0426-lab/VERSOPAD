/*
 * VersoPad Reader Mode — pure model (lane G9).
 *
 * Everything here is deterministic and DOM-free: document extraction for
 * all six docTypes, typography clamps, viewport classification,
 * progress / current-section math, teleprompter (auto-scroll) math, and
 * chrome visibility rules. The React surface in
 * src/components/ReaderMode.tsx is a thin shell over these functions, so
 * the behavior that matters is unit-tested in tests/reader.test.ts.
 *
 * Privacy contract (non-negotiable): the reader NEVER unlocks anything.
 * It renders only content the coordinator hands it as already-unlocked.
 * For a document whose metadata.private is true, the top-level
 * bodyJson/bodyText are ciphertext/empty by construction (see
 * src/journal/crypto.ts) and are ignored outright; only an explicit
 * `unlockedContent` object counts as readable. Without it the model
 * reports `locked: true`, no sections, and a generic title — the stored
 * title is not echoed either.
 *
 * Original code. Screenplay formatting reuses the app's own Fountain
 * parser (src/screenplay/fountain.ts); section extraction reuses the
 * editor's defensive normalizer (src/editor/sections.ts), so reader
 * sections agree with editor sections for the same stored document.
 */

import type {
  DocumentMetadata,
  DocumentType,
  SectionKind,
} from "../contract";
import { normalizeDocObject, SECTION_KIND_LABELS } from "../editor/sections";
import type { BlockJson, InlineJson } from "../editor/sections";
import { parseFountain } from "../screenplay/fountain";
import type { ScreenplayElementType } from "../screenplay/fountain";
import {
  DEFAULT_SETTINGS,
  resolveTheme,
} from "../settings";
import type { ResolvedTheme, VersoSettings } from "../settings";

/* ------------------------------ input ------------------------------ */

/** Already-unlocked plaintext for a private document (coordinator-held). */
export interface ReaderUnlockedContent {
  title?: string;
  bodyJson?: string | null;
  bodyText?: string | null;
}

export interface ReaderDocumentInput {
  id?: string;
  title: string;
  docType: DocumentType;
  metadata?: DocumentMetadata;
  /**
   * Stored fields. For non-private documents these are the readable
   * body. For private documents they are ciphertext/empty and are
   * NEVER read by the reader — see the privacy contract above.
   */
  bodyJson?: string | null;
  bodyText?: string | null;
  /**
   * Plaintext the coordinator obtained through the normal unlock flow.
   * Required to read a private document; ignored for non-private ones
   * unless the stored fields are absent.
   */
  unlockedContent?: ReaderUnlockedContent | null;
}

/** True when the document is private and no unlocked content was given. */
export function isReaderLocked(input: ReaderDocumentInput): boolean {
  return input.metadata?.private === true && !input.unlockedContent;
}

/* --------------------------- document model ------------------------ */

export interface ReaderSegment {
  text: string;
  strong?: boolean;
  em?: boolean;
}

export interface ReaderLine {
  text: string;
  segments: ReaderSegment[];
}

export type ReaderBlockRole = "heading" | "paragraph" | "line" | "screenplay";

export interface ReaderBlock {
  id: string;
  role: ReaderBlockRole;
  /** Full block text, lines joined with "\n". */
  text: string;
  lines: ReaderLine[];
  headingLevel?: 1 | 2 | 3;
  /** Screenplay only: the Fountain element type driving formatting. */
  screenplayType?: ScreenplayElementType;
  /**
   * Song only: 1-based bar number within the section, counting
   * non-empty blocks — the same rule as the editor bar gutter
   * (src/editor/decorations.ts). Null for blank blocks / other types.
   */
  barNumber: number | null;
}

export interface ReaderSection {
  id: string;
  kind: SectionKind;
  label: string;
  /** False for a single generic section (journal/general fallback). */
  labelVisible: boolean;
  blocks: ReaderBlock[];
  wordCount: number;
  /** Non-empty blocks; for songs this is the bar count. */
  lineCount: number;
}

export interface ReaderDocument {
  locked: boolean;
  /** Generic ("Private document") when locked; never the stored title. */
  title: string;
  docType: DocumentType;
  sections: ReaderSection[];
  wordCount: number;
  lineCount: number;
  /** No non-empty text anywhere (locked documents are not "empty"). */
  isEmpty: boolean;
  /** Whole minutes at a calm reading pace; 0 when empty/locked. */
  estimatedMinutes: number;
}

const WORD_RE = /[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g;

export function countWords(text: string): number {
  return text.match(WORD_RE)?.length ?? 0;
}

/** Calm-pace estimate: prose ~200 wpm, verse/script read slower. */
export function estimateReadingMinutes(
  wordCount: number,
  docType: DocumentType,
): number {
  if (wordCount <= 0) return 0;
  const wpm = docType === "song" || docType === "poem" ? 130 : 200;
  return Math.max(1, Math.round(wordCount / wpm));
}

function plainLine(text: string): ReaderLine {
  return { text, segments: text ? [{ text }] : [] };
}

function makeBlock(
  sectionIndex: number,
  blockIndex: number,
  role: ReaderBlockRole,
  lines: ReaderLine[],
  extra: Partial<ReaderBlock> = {},
): ReaderBlock {
  return {
    id: `reader-s${sectionIndex}-b${blockIndex}`,
    role,
    text: lines.map((line) => line.text).join("\n"),
    lines,
    barNumber: null,
    ...extra,
  };
}

function finishSection(
  section: Omit<ReaderSection, "wordCount" | "lineCount">,
  docType: DocumentType,
): ReaderSection {
  let wordCount = 0;
  let lineCount = 0;
  let bar = 0;
  for (const block of section.blocks) {
    wordCount += countWords(block.text);
    if (block.text.trim().length > 0) {
      lineCount += 1;
      if (docType === "song" && block.role !== "heading") {
        bar += 1;
        block.barNumber = bar;
      }
    }
  }
  return { ...section, wordCount, lineCount };
}

/* --------------------- extraction: stored bodyJson ------------------ */

function inlineToLines(content: InlineJson[] | undefined): ReaderLine[] {
  const lines: ReaderLine[] = [{ text: "", segments: [] }];
  for (const inline of content ?? []) {
    if (inline.type === "hard_break") {
      lines.push({ text: "", segments: [] });
      continue;
    }
    const text = inline.text ?? "";
    if (!text) continue;
    const segment: ReaderSegment = { text };
    for (const mark of inline.marks ?? []) {
      if (mark.type === "strong") segment.strong = true;
      if (mark.type === "em") segment.em = true;
    }
    const current = lines[lines.length - 1];
    current.text += text;
    current.segments.push(segment);
  }
  return lines;
}

function blockFromJson(
  block: BlockJson,
  sectionIndex: number,
  blockIndex: number,
  docType: DocumentType,
): ReaderBlock {
  const lines = inlineToLines(block.content);
  if (block.type === "heading") {
    return makeBlock(sectionIndex, blockIndex, "heading", lines, {
      headingLevel: block.attrs?.level ?? 1,
    });
  }
  const role: ReaderBlockRole =
    docType === "song" || docType === "poem" ? "line" : "paragraph";
  return makeBlock(sectionIndex, blockIndex, role, lines);
}

/** Sections from a stored bodyJson, or null when it is not a document. */
function sectionsFromBodyJson(
  bodyJson: string,
  docType: DocumentType,
): ReaderSection[] | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(bodyJson) as unknown;
  } catch {
    return null;
  }
  const normalized = normalizeDocObject(parsed);
  if (!normalized) return null;
  return normalized.content.map((section, sectionIndex) =>
    finishSection(
      {
        id: section.attrs.id,
        kind: section.attrs.kind,
        label: section.attrs.label,
        labelVisible: !(
          (docType === "journal" || docType === "general") &&
          normalized.content.length === 1
        ),
        blocks: section.content.map((block, blockIndex) =>
          blockFromJson(block, sectionIndex, blockIndex, docType),
        ),
      },
      docType,
    ),
  );
}

function textFromSections(sections: ReaderSection[]): string {
  return sections
    .map((section) => section.blocks.map((block) => block.text).join("\n"))
    .join("\n\n");
}

/* ---------------------- extraction: plain text ---------------------- */

const BRACKET_LABEL_RE = /^\[([^\]]{1,80})\]\s*$/;
const CHAPTER_RE =
  /^(chapter|part|act|scene|book)\s+([0-9]+|[ivxlcdm]+)\b[:.\s-]*(.*)$/i;
const MARKDOWN_HEADING_RE = /^(#{1,3})\s+(.+)$/;

function kindFromLabel(label: string, fallback: SectionKind): SectionKind {
  const lower = label.trim().toLowerCase();
  for (const [kind, name] of Object.entries(SECTION_KIND_LABELS)) {
    if (lower === name.toLowerCase() || lower.startsWith(`${name.toLowerCase()} `)) {
      return kind as SectionKind;
    }
  }
  if (lower.startsWith("pre-chorus") || lower.startsWith("prechorus")) {
    return "bridge";
  }
  return fallback;
}

interface RawSection {
  kind: SectionKind;
  label: string;
  labelVisible: boolean;
  lines: string[];
}

function rawToSections(raw: RawSection[], docType: DocumentType): ReaderSection[] {
  const role: ReaderBlockRole =
    docType === "song" || docType === "poem" ? "line" : "paragraph";
  return raw.map((section, sectionIndex) =>
    finishSection(
      {
        id: `reader-section-${sectionIndex + 1}`,
        kind: section.kind,
        label: section.label,
        labelVisible: section.labelVisible,
        blocks: section.lines.map((line, blockIndex) =>
          makeBlock(sectionIndex, blockIndex, role, [plainLine(line)]),
        ),
      },
      docType,
    ),
  );
}

/**
 * Plain-text fallback (imports, bodyText-only documents). Structure is
 * recovered with conservative, documented heuristics per docType:
 * - song: "[Verse 1]" bracket labels start sections; without labels,
 *   blank-line groups are sections.
 * - poem: blank-line groups are stanzas.
 * - novel: "Chapter 3 …" / "Part II" lines start sections.
 * - journal/general: "# Heading" lines start sections; otherwise one
 *   unlabeled section.
 * Blank lines inside a section are paragraph spacing, not content, and
 * are dropped (block margins carry the spacing in presentation).
 */
function sectionsFromText(text: string, docType: DocumentType): ReaderSection[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const raw: RawSection[] = [];
  const push = (section: RawSection) => {
    raw.push(section);
    return section;
  };

  if (docType === "poem") {
    let current: RawSection | null = null;
    for (const line of lines) {
      if (line.trim() === "") {
        current = null;
        continue;
      }
      current ??= push({
        kind: "stanza",
        label: `Stanza ${raw.length + 1}`,
        labelVisible: true,
        lines: [],
      });
      current.lines.push(line);
    }
    return rawToSections(raw, docType);
  }

  if (docType === "song") {
    const hasLabels = lines.some((line) => BRACKET_LABEL_RE.test(line.trim()));
    let current: RawSection | null = null;
    for (const line of lines) {
      const label = BRACKET_LABEL_RE.exec(line.trim())?.[1]?.trim();
      if (label) {
        current = push({
          kind: kindFromLabel(label, "verse"),
          label,
          labelVisible: true,
          lines: [],
        });
        continue;
      }
      if (line.trim() === "") {
        if (!hasLabels) current = null;
        continue;
      }
      current ??= push({
        kind: "verse",
        label: `Section ${raw.length + 1}`,
        labelVisible: true,
        lines: [],
      });
      current.lines.push(line);
    }
    return rawToSections(raw, docType);
  }

  // novel / journal / general
  const fallbackKind: SectionKind = docType === "novel" ? "chapter" : "part";
  let current: RawSection | null = null;
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed === "") continue;
    const chapter = docType === "novel" ? CHAPTER_RE.exec(trimmed) : null;
    const heading = MARKDOWN_HEADING_RE.exec(trimmed);
    if (chapter) {
      const kind = kindFromLabel(chapter[1], "chapter");
      current = push({
        kind,
        label: trimmed,
        labelVisible: true,
        lines: [],
      });
      continue;
    }
    if (heading) {
      current = push({
        kind: fallbackKind,
        label: heading[2].trim(),
        labelVisible: true,
        lines: [],
      });
      continue;
    }
    current ??= push({
      kind: fallbackKind,
      label: docType === "novel" ? "Opening" : "Document",
      labelVisible: false,
      lines: [],
    });
    current.lines.push(line);
  }
  // A lone unlabeled section stays unlabeled; once real headings exist
  // the opening section earns its label in the jump list.
  if (raw.length > 1) {
    for (const section of raw) section.labelVisible = true;
  }
  return rawToSections(raw, docType);
}

/* --------------------- extraction: screenplay ----------------------- */

/**
 * Screenplay presentation: parse Fountain (the app's own parser) and
 * group elements into scenes. Scene headings become section labels
 * (rendered as the heading, not duplicated as a block). Notes and
 * boneyard are writing aids, not reading matter, and are omitted —
 * the same choice a clean printed page makes.
 */
function sectionsFromScreenplay(text: string): ReaderSection[] {
  const script = parseFountain(text);
  const raw: Array<{
    kind: SectionKind;
    label: string;
    labelVisible: boolean;
    blocks: ReaderBlock[];
  }> = [];
  const ensure = (label: string, labelVisible: boolean) => {
    const section = {
      kind: "scene" as SectionKind,
      label,
      labelVisible,
      blocks: [] as ReaderBlock[],
    };
    raw.push(section);
    return section;
  };

  let current: (typeof raw)[number] | null = null;
  if (script.titlePage.length > 0) {
    current = ensure("Title page", true);
    script.titlePage.forEach((entry, index) => {
      current?.blocks.push(
        makeBlock(0, index, "screenplay", entry.value.split("\n").map(plainLine), {
          screenplayType: "centered",
        }),
      );
    });
    current = null;
  }

  for (const element of script.elements) {
    if (element.type === "note" || element.type === "boneyard") continue;
    if (element.type === "scene_heading") {
      const label = element.sceneNumber
        ? `${element.text}  #${element.sceneNumber}#`
        : element.text;
      current = ensure(label, true);
      continue;
    }
    current ??= ensure("Opening", false);
    const sectionIndex = raw.length - 1;
    const displayText =
      element.type === "character" && element.extension
        ? `${element.text} ${element.extension}`
        : element.text;
    current.blocks.push(
      makeBlock(
        sectionIndex,
        current.blocks.length,
        "screenplay",
        displayText.split("\n").map(plainLine),
        { screenplayType: element.type },
      ),
    );
  }

  if (raw.length > 1) {
    for (const section of raw) section.labelVisible = true;
  }
  return raw.map((section, index) =>
    finishSection(
      {
        id: `reader-scene-${index + 1}`,
        kind: section.kind,
        label: section.label,
        labelVisible: section.labelVisible,
        blocks: section.blocks,
      },
      "screenplay",
    ),
  );
}

/* --------------------------- build document ------------------------- */

export function buildReaderDocument(
  input: ReaderDocumentInput,
): ReaderDocument {
  if (isReaderLocked(input)) {
    return {
      locked: true,
      title: "Private document",
      docType: input.docType,
      sections: [],
      wordCount: 0,
      lineCount: 0,
      isEmpty: false,
      estimatedMinutes: 0,
    };
  }

  const unlocked = input.unlockedContent ?? null;
  const bodyJson = unlocked?.bodyJson ?? input.bodyJson ?? null;
  const bodyText = unlocked?.bodyText ?? input.bodyText ?? null;
  const title = (unlocked?.title ?? input.title ?? "").trim() || "Untitled";

  let sections: ReaderSection[] = [];
  if (input.docType === "screenplay") {
    // Fountain source lives in bodyText; fall back to the text derived
    // from stored sections when only bodyJson was supplied.
    let source = bodyText ?? "";
    if (!source.trim() && bodyJson) {
      const fromJson = sectionsFromBodyJson(bodyJson, input.docType);
      if (fromJson) source = textFromSections(fromJson);
    }
    sections = sectionsFromScreenplay(source);
  } else if (bodyJson) {
    sections =
      sectionsFromBodyJson(bodyJson, input.docType) ??
      sectionsFromText(bodyText ?? "", input.docType);
  } else {
    sections = sectionsFromText(bodyText ?? "", input.docType);
  }

  const wordCount = sections.reduce((sum, s) => sum + s.wordCount, 0);
  const lineCount = sections.reduce((sum, s) => sum + s.lineCount, 0);
  return {
    locked: false,
    title,
    docType: input.docType,
    sections,
    wordCount,
    lineCount,
    isEmpty: lineCount === 0,
    estimatedMinutes: estimateReadingMinutes(wordCount, input.docType),
  };
}

/** Per-docType presentation defaults (all user-overridable in the UI). */
export interface ReaderPresentationDefaults {
  showBarNumbers: boolean;
  showSpines: boolean;
  /** Verse lines keep their line breaks; prose flows as paragraphs. */
  preserveLineBreaks: boolean;
  monospace: boolean;
}

export function readerDefaultsFor(
  docType: DocumentType,
): ReaderPresentationDefaults {
  switch (docType) {
    case "song":
      return {
        showBarNumbers: true,
        showSpines: true,
        preserveLineBreaks: true,
        monospace: false,
      };
    case "poem":
      return {
        showBarNumbers: false,
        showSpines: true,
        preserveLineBreaks: true,
        monospace: false,
      };
    case "screenplay":
      return {
        showBarNumbers: false,
        showSpines: false,
        preserveLineBreaks: true,
        monospace: true,
      };
    case "novel":
    case "journal":
    case "general":
      return {
        showBarNumbers: false,
        showSpines: false,
        preserveLineBreaks: false,
        monospace: false,
      };
  }
}

/* ----------------------------- typography --------------------------- */

export type ReaderTheme = ResolvedTheme;

export interface ReaderTypography {
  theme: ReaderTheme;
  fontSizeRem: number;
  lineHeight: number;
}

/** Reader range is wider than the editor's: reading at arm's length. */
export const READER_FONT_SIZE_RANGE = { min: 0.95, max: 1.75, step: 0.0625 } as const;
export const READER_LINE_HEIGHT_RANGE = { min: 1.4, max: 2.2, step: 0.05 } as const;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function finiteOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export const DEFAULT_READER_TYPOGRAPHY: Readonly<ReaderTypography> = Object.freeze({
  theme: "graphite",
  fontSizeRem: DEFAULT_SETTINGS.editorFontSizeRem,
  lineHeight: DEFAULT_SETTINGS.editorLineHeight,
});

/** Defaults come from the shared settings store (lane G8 values). */
export function typographyFromSettings(
  settings: VersoSettings = DEFAULT_SETTINGS,
  osDark = true,
): ReaderTypography {
  return clampTypography(
    {
      theme: resolveTheme(settings.theme, osDark),
      fontSizeRem: settings.editorFontSizeRem,
      lineHeight: settings.editorLineHeight,
    },
    DEFAULT_READER_TYPOGRAPHY,
  );
}

export function clampTypography(
  input: Partial<ReaderTypography>,
  fallback: ReaderTypography = DEFAULT_READER_TYPOGRAPHY,
): ReaderTypography {
  const theme: ReaderTheme =
    input.theme === "graphite" || input.theme === "paper" || input.theme === "contrast"
      ? input.theme
      : fallback.theme;
  return {
    theme,
    fontSizeRem: clamp(
      finiteOr(input.fontSizeRem, fallback.fontSizeRem),
      READER_FONT_SIZE_RANGE.min,
      READER_FONT_SIZE_RANGE.max,
    ),
    lineHeight: clamp(
      finiteOr(input.lineHeight, fallback.lineHeight),
      READER_LINE_HEIGHT_RANGE.min,
      READER_LINE_HEIGHT_RANGE.max,
    ),
  };
}

/** Step font size by whole steps (direction -1/+1), clamped, no drift. */
export function stepFontSize(
  typography: ReaderTypography,
  direction: -1 | 1,
): ReaderTypography {
  const next =
    Math.round(
      (typography.fontSizeRem + direction * READER_FONT_SIZE_RANGE.step) /
        READER_FONT_SIZE_RANGE.step,
    ) * READER_FONT_SIZE_RANGE.step;
  return clampTypography({ ...typography, fontSizeRem: next }, typography);
}

export function stepLineHeight(
  typography: ReaderTypography,
  direction: -1 | 1,
): ReaderTypography {
  const next =
    Math.round(
      (typography.lineHeight + direction * READER_LINE_HEIGHT_RANGE.step) /
        READER_LINE_HEIGHT_RANGE.step,
    ) * READER_LINE_HEIGHT_RANGE.step;
  return clampTypography({ ...typography, lineHeight: next }, typography);
}

/* ------------------------------ viewport ---------------------------- */

/*
 * Responsive classification shared with the design system (tokens.css
 * G10): compact < 600, medium 600–839, expanded >= 840 CSS px (== dp in
 * the WebView). Height is classified separately so short landscape
 * phones (915x412, 640x360) get compact-height treatment even though
 * their width reads "medium".
 *
 * Font scale: Android sp scales text but not layout dp. In the WebView
 * the rem already carries the system font scale, so typographyScale
 * must NOT multiply it again; instead a large font scale shrinks the
 * effective width available to text, which is what layout decisions
 * (column, padding, control width) key off.
 */
export type ReaderWidthClass = "compact" | "medium" | "expanded";
export type ReaderHeightClass = "compact" | "medium" | "expanded";

export interface ReaderViewport {
  width: number;
  height: number;
  orientation: "portrait" | "landscape";
  aspectRatio: number;
  widthClass: ReaderWidthClass;
  heightClass: ReaderHeightClass;
  /** Width divided by font scale — the space text actually gets. */
  effectiveWidth: number;
  /** Reading column cap in rem (scales with font); null = fill width. */
  columnMaxWidthRem: number | null;
  /** Horizontal page padding in px, before safe-area insets. */
  gutterPx: number;
  /** Bottom control bar cap in px; null = full width (compact). */
  controlMaxWidthPx: number | null;
  /** Multiplier on the user's font size for larger screens. */
  typographyScale: number;
  /** Short landscape: slim chrome, panels may use most of the height. */
  shortHeight: boolean;
}

export function classifyViewport(
  width: number,
  height: number,
  fontScale = 1,
): ReaderViewport {
  const w = Math.max(0, finiteOr(width, 0));
  const h = Math.max(0, finiteOr(height, 0));
  const scale = clamp(finiteOr(fontScale, 1), 0.5, 3);
  const effectiveWidth = w / scale;

  const widthClass: ReaderWidthClass =
    effectiveWidth < 600 ? "compact" : effectiveWidth < 840 ? "medium" : "expanded";
  const heightClass: ReaderHeightClass =
    h < 480 ? "compact" : h < 900 ? "medium" : "expanded";

  // Reading measure: ~38rem on foldable/small-tablet, ~42rem expanded.
  // Compact fills the width minus gutters (a 320px phone keeps >= 288px
  // of text at default font scale).
  const columnMaxWidthRem =
    widthClass === "compact" ? null : widthClass === "medium" ? 38 : 42;
  const gutterPx =
    effectiveWidth < 360 ? 16 : widthClass === "compact" ? 20 : widthClass === "medium" ? 32 : 48;
  // Controls stay one-thumb reachable: full-width bar on phones,
  // centered capped bar on larger screens so they are never stranded
  // in a far corner of a tablet.
  const controlMaxWidthPx =
    widthClass === "compact" ? null : widthClass === "medium" ? 600 : 680;
  const typographyScale =
    effectiveWidth < 360 ? 0.94 : widthClass === "compact" ? 1 : widthClass === "medium" ? 1.06 : 1.12;

  return {
    width: w,
    height: h,
    orientation: w > h ? "landscape" : "portrait",
    aspectRatio: h > 0 ? w / h : 0,
    widthClass,
    heightClass,
    effectiveWidth,
    columnMaxWidthRem,
    gutterPx,
    controlMaxWidthPx,
    typographyScale,
    shortHeight: h > 0 && h <= 500,
  };
}

/* ------------------------- progress / sections ---------------------- */

export interface ReaderProgress {
  /** 0..1 through the scrollable distance. */
  fraction: number;
  percent: number;
  atStart: boolean;
  atEnd: boolean;
}

/**
 * Scroll progress. A document that fits the viewport entirely is fully
 * visible, so progress is complete (1) rather than stuck at 0.
 */
export function scrollProgress(
  scrollTop: number,
  scrollHeight: number,
  clientHeight: number,
): ReaderProgress {
  const maxScroll = Math.max(0, scrollHeight - clientHeight);
  if (maxScroll <= 0) {
    return { fraction: 1, percent: 100, atStart: true, atEnd: true };
  }
  const fraction = clamp(finiteOr(scrollTop, 0) / maxScroll, 0, 1);
  return {
    fraction,
    percent: Math.round(fraction * 100),
    atStart: fraction <= 0,
    atEnd: fraction >= 1,
  };
}

/**
 * Index of the section being read: the last section whose top has
 * crossed an activation line partway down the viewport. Offsets are
 * section tops in scroll-content coordinates, ascending.
 */
export function currentSectionIndex(
  sectionOffsets: readonly number[],
  scrollTop: number,
  viewportHeight: number,
  activationRatio = 0.35,
): number {
  if (sectionOffsets.length === 0) return -1;
  const line = scrollTop + Math.max(0, viewportHeight) * clamp(activationRatio, 0, 1);
  let current = 0;
  for (let i = 0; i < sectionOffsets.length; i++) {
    if (sectionOffsets[i] <= line) current = i;
    else break;
  }
  return current;
}

export function adjacentSectionIndex(
  current: number,
  direction: -1 | 1,
  sectionCount: number,
): number {
  if (sectionCount <= 0) return -1;
  return clamp(current + direction, 0, sectionCount - 1);
}

/** Scroll target that puts a section top below the chrome inset. */
export function sectionScrollTarget(
  sectionOffset: number,
  topInsetPx: number,
  maxScroll: number,
): number {
  return clamp(sectionOffset - Math.max(0, topInsetPx), 0, Math.max(0, maxScroll));
}

/* ---------------------------- auto-scroll --------------------------- */

export const AUTO_SCROLL_SPEED_RANGE = { min: 8, max: 140, step: 4 } as const;
export const AUTO_SCROLL_DEFAULT_SPEED = 36; // px per second, calm read

export function clampAutoScrollSpeed(speedPxPerSec: number): number {
  return clamp(
    finiteOr(speedPxPerSec, AUTO_SCROLL_DEFAULT_SPEED),
    AUTO_SCROLL_SPEED_RANGE.min,
    AUTO_SCROLL_SPEED_RANGE.max,
  );
}

export interface AutoScrollAdvance {
  scrollTop: number;
  atEnd: boolean;
}

/** Advance the teleprompter by elapsed time; stops exactly at the end. */
export function advanceAutoScroll(
  scrollTop: number,
  maxScroll: number,
  elapsedMs: number,
  speedPxPerSec: number,
): AutoScrollAdvance {
  const max = Math.max(0, finiteOr(maxScroll, 0));
  const delta =
    (Math.max(0, finiteOr(elapsedMs, 0)) / 1000) *
    clampAutoScrollSpeed(speedPxPerSec);
  const next = clamp(finiteOr(scrollTop, 0) + delta, 0, max);
  return { scrollTop: next, atEnd: next >= max };
}

/**
 * Auto-start rule: a coordinator may ask for the teleprompter to start
 * on open, but reduced motion always vetoes it. An explicit press of
 * Play is a user action, not an auto-start, and is always honored.
 */
export function shouldAutoStartAutoScroll(options: {
  requestedOnOpen: boolean;
  reducedMotion: boolean;
  locked: boolean;
  isEmpty: boolean;
}): boolean {
  return (
    options.requestedOnOpen &&
    !options.reducedMotion &&
    !options.locked &&
    !options.isEmpty
  );
}

/* ------------------------------- chrome ----------------------------- */

export const CHROME_AUTO_HIDE_MS = 4000;

/**
 * Whether the auto-hide timer may hide chrome right now. Chrome stays
 * while a panel is open or focus is inside it (keyboard/switch users
 * must never lose the controls they are using).
 */
export function mayAutoHideChrome(options: {
  panelOpen: boolean;
  focusWithinChrome: boolean;
  locked: boolean;
}): boolean {
  return !options.panelOpen && !options.focusWithinChrome && !options.locked;
}

/** A tap (vs. a scroll drag): short, nearly stationary pointer contact. */
export function isTapGesture(options: {
  dxPx: number;
  dyPx: number;
  durationMs: number;
}): boolean {
  return (
    Math.hypot(options.dxPx, options.dyPx) <= 12 && options.durationMs <= 350
  );
}
