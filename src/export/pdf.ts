// VersoPad PDF export (S7, M8) — original, dependency-free.
//
// Hand-rolled PDF 1.4 writer: catalog/pages/page objects, uncompressed
// content streams, the standard Type 1 Helvetica family (no font
// embedding — every PDF reader supplies these), a byte-exact xref table,
// and an info dictionary. Text is laid out with word wrap and
// pagination on US Letter with 1-inch margins; bold/italic runs map to
// the matching Helvetica faces.
//
// Encoding: PDF standard fonts use WinAnsiEncoding. Common typographic
// punctuation (curly quotes, dashes, ellipsis, bullet) is mapped to its
// WinAnsi byte; anything else outside Latin-1 becomes "?" rather than
// corrupting the file. That is the honest limit of a no-embedding
// writer — full Unicode would need an embedded font + ToUnicode CMap,
// which is cut from this stream (Jane rebalance 2026-12-28) and noted
// in docs/lanes/S7-export-release.md. Phase 2: multi-section documents
// get a table-of-contents page (dot leaders + real page numbers from a
// two-pass layout) unless disabled via PdfExportOptions.

import { fromVersoPadDocument } from "../screenplay/verso";
import {
  parseExportDocument,
  exportFilename,
  type ExportBlock,
  type ExportDocumentInput,
  type ExportFile,
  type ExportRun,
  type ParsedExportDocument,
} from "./docx";

/** PDF-only export options; all optional. */
export interface PdfExportOptions {
  /**
   * Table-of-contents page listing each section with its page number.
   * Default: on when the document has two or more sections, off for
   * single-section documents. Set false to always omit it.
   */
  tableOfContents?: boolean;
  /** Section kinds listed in the TOC; default: every section. */
  tocKinds?: readonly string[];
  /** Dedicated title page (title, subtitle, author) before TOC/body. */
  titlePage?: boolean;
  /** Subtitle under the title (title page, or heading block). */
  subtitle?: string;
  /** Author under the title; also the PDF info Author. */
  author?: string;
  /** Start every section after the first on a new page. */
  sectionPageBreaks?: boolean;
  /**
   * Start sections of these kinds on a new page (["chapter"] for a
   * manuscript, ["part"] for a songbook); other sections flow.
   */
  pageBreakBeforeKinds?: readonly string[];
  /**
   * "screenplay": Courier 12pt industry-geometry layout (action 6in
   * column at 1.5in, dialogue 3.3in at 2.5in, cue at 3.7in,
   * parenthetical at 3.1in, transitions right-aligned), classified by
   * the Fountain engine. APPROXIMATION, labelled as such: standard
   * Courier metrics (0.6em advance, no embedded font), no dual-dialogue
   * columns, no (MORE)/(CONT'D) splits, notes/boneyard omitted, TOC
   * ignored. Fountain export remains the exact-fidelity path.
   */
  layout?: "standard" | "screenplay";
}

export const PDF_MIME = "application/pdf";

// Page geometry (points; US Letter).
const PAGE_W = 612;
const PAGE_H = 792;
const MARGIN = 72;
const TEXT_W = PAGE_W - MARGIN * 2;
const TOP_Y = PAGE_H - MARGIN;
const BOTTOM_Y = MARGIN;

// F1-F4 Helvetica family; F5-F8 Courier family (screenplay layout).
type FontId = "F1" | "F2" | "F3" | "F4" | "F5" | "F6" | "F7" | "F8";

function fontFor(run: ExportRun, courier = false): FontId {
  if (courier) {
    if (run.strong && run.em) return "F8";
    if (run.strong) return "F6";
    if (run.em) return "F7";
    return "F5";
  }
  if (run.strong && run.em) return "F4";
  if (run.strong) return "F2";
  if (run.em) return "F3";
  return "F1";
}

// Average glyph advance as a fraction of font size, per face. Helvetica
// averages ~0.5em for mixed-case prose; bold is slightly wider. This is
// an estimate for wrapping only — a line that runs a few points long is
// a cosmetic issue, never a corrupt file. Narrow/wide characters are
// weighted so lines of "iiii" or "WWWW" still wrap sensibly.
const CHAR_WEIGHT: Record<string, number> = {
  i: 0.28, j: 0.28, l: 0.28, f: 0.32, t: 0.36, r: 0.38, " ": 0.28,
  ".": 0.28, ",": 0.28, ":": 0.32, ";": 0.32, "'": 0.24, "!": 0.32,
  "|": 0.28, "(": 0.36, ")": 0.36, "[": 0.36, "]": 0.36, "-": 0.36,
  m: 0.86, w: 0.82, M: 0.88, W: 0.96, "@": 0.96, "%": 0.9,
};

function textWidth(
  text: string, size: number, bold: boolean, courier = false,
): number {
  // Courier is monospace: every glyph advances exactly 0.6em.
  if (courier) return Array.from(text).length * 0.6 * size;
  let units = 0;
  for (const ch of text) {
    units += CHAR_WEIGHT[ch] ?? (ch >= "A" && ch <= "Z" ? 0.68 : 0.52);
  }
  return units * size * (bold ? 1.04 : 1);
}

// WinAnsi byte for common punctuation beyond Latin-1.
const WINANSI_EXTRA: Record<string, number> = {
  "\u2018": 0x91, "\u2019": 0x92, "\u201C": 0x93, "\u201D": 0x94,
  "\u2013": 0x96, "\u2014": 0x97, "\u2026": 0x85, "\u2022": 0x95,
  "\u20AC": 0x80, "\u2122": 0x99, "\u0153": 0x9c, "\u0152": 0x8c,
  "\u0161": 0x9a, "\u0160": 0x8a, "\u0178": 0x9f, "\u017E": 0x9e,
  "\u017D": 0x8e, "\u0192": 0x83, "\u2020": 0x86, "\u2021": 0x87,
  "\u2030": 0x89, "\u2039": 0x8b, "\u203A": 0x9b, "\u201A": 0x82,
  "\u201E": 0x84, "\u02C6": 0x88, "\u02DC": 0x98,
};

/**
 * WinAnsi byte for one character, or null when this writer cannot
 * represent it (the encoder then emits "?"). Single source of truth
 * shared by the encoder and pdfPreflight, so the preflight warning
 * can never drift from what actually prints. Representable, exactly:
 * printable ASCII U+0020–U+007E, Latin-1 supplement U+00A0–U+00FF
 * (é, ñ, ü, NBSP, ×, ÷…), the WINANSI_EXTRA punctuation above
 * (curly quotes, em/en dash, ellipsis, bullet, €, ™, Œ/œ, Š/š,
 * Ž/ž, Ÿ, ƒ, †, ‡, ‰, ‹, ›, ‚, „, ˆ, ˜), and tab (printed as a
 * space). Everything else — emoji, CJK, ♪, combining marks, other
 * scripts, control characters — is unrepresentable.
 */
function winAnsiByte(ch: string): number | null {
  const code = ch.codePointAt(0) ?? 0x3f;
  if (code >= 0x20 && code <= 0x7e) return code;
  if (code >= 0xa0 && code <= 0xff) return code;
  if (WINANSI_EXTRA[ch] !== undefined) return WINANSI_EXTRA[ch];
  if (ch === "\t") return 0x20;
  return null;
}

/** Encode a string as WinAnsi bytes; unrepresentable chars become "?". */
function winAnsiBytes(text: string): number[] {
  const bytes: number[] = [];
  for (const ch of text) bytes.push(winAnsiByte(ch) ?? 0x3f); // "?"
  return bytes;
}

/** One distinct character this PDF writer cannot print. */
export interface PdfUnsupportedChar {
  /** The exact character (one Unicode code point). */
  char: string;
  /** Its Unicode code point, e.g. 0x1f525 for 🔥. */
  codePoint: number;
  /** "U+1F525" label — the readable name for invisible characters. */
  label: string;
  /** How many times it occurs in the scanned text. */
  count: number;
  /** Code-point index of its first occurrence in the scanned text. */
  firstIndex: number;
  /**
   * Short context around the first occurrence (whitespace flattened,
   * "…" where trimmed), so the writer can find it in their text.
   */
  example: string;
}

export interface PdfPreflightResult {
  /** True when every character prints exactly as written. */
  ok: boolean;
  /** Distinct unprintable characters, in first-appearance order. */
  unsupported: PdfUnsupportedChar[];
  /** Total unprintable occurrences (sum of unsupported counts). */
  totalUnsupported: number;
  /** Distinct unprintable characters (unsupported.length). */
  distinctUnsupported: number;
  /** Code points scanned. */
  checkedCharacters: number;
  /** What each unprintable character becomes in the PDF: "?". */
  replacement: "?";
}

/**
 * Pure preflight scan (plan §4.4): which characters in `text` cannot
 * encode in this writer's WinAnsi and would print as "?" — exact
 * distinct characters, counts, and a find-it example each. Uses the
 * encoder's own winAnsiByte, so the answer matches generatePdf by
 * construction. Line breaks (\n, \r) are layout, never glyphs, and
 * tab prints as a space, so none of them are flagged; every other
 * unrepresentable character is, including combining marks (a
 * decomposed "e" + U+0301 flags the mark; precomposed "é" is fine)
 * and emoji joiners/selectors (U+200D, U+FE0F) as their own entries.
 * Scan the same text that will print (title + section labels + body)
 * — PDF metadata is UTF-16 and exact, but the printed title is not.
 */
export function pdfPreflight(text: string): PdfPreflightResult {
  const chars = Array.from(text);
  const byChar = new Map<string, PdfUnsupportedChar>();
  let totalUnsupported = 0;
  chars.forEach((ch, index) => {
    if (ch === "\n" || ch === "\r") return; // layout, not a glyph
    if (winAnsiByte(ch) !== null) return;
    totalUnsupported += 1;
    const seen = byChar.get(ch);
    if (seen) {
      seen.count += 1;
      return;
    }
    const codePoint = ch.codePointAt(0) ?? 0x3f;
    const from = Math.max(0, index - 12);
    const to = Math.min(chars.length, index + 13);
    const example =
      (from > 0 ? "…" : "") +
      chars.slice(from, to).join("").replace(/\s+/g, " ").trim() +
      (to < chars.length ? "…" : "");
    byChar.set(ch, {
      char: ch,
      codePoint,
      label: `U+${codePoint.toString(16).toUpperCase().padStart(4, "0")}`,
      count: 1,
      firstIndex: index,
      example,
    });
  });
  const unsupported = [...byChar.values()];
  return {
    ok: unsupported.length === 0,
    unsupported,
    totalUnsupported,
    distinctUnsupported: unsupported.length,
    checkedCharacters: chars.length,
    replacement: "?",
  };
}

/** PDF literal string "(...)" with escapes, as raw bytes. */
function pdfStringBytes(text: string): number[] {
  const out: number[] = [0x28]; // (
  for (const byte of winAnsiBytes(text)) {
    if (byte === 0x28 || byte === 0x29 || byte === 0x5c) out.push(0x5c);
    out.push(byte);
  }
  out.push(0x29); // )
  return out;
}

interface Segment {
  text: string;
  font: FontId;
  bold: boolean;
  courier?: boolean;
}

interface LayoutLine {
  segments: Segment[];
  size: number;
  leading: number;
  spaceBefore: number;
  /** Left indent in points (verse indentation preserved from source). */
  indent?: number;
  /** Set on section-heading lines so the TOC can cite their page. */
  sectionIndex?: number;
  /** Force a new page before this line (chapter/song/title breaks). */
  pageBreakBefore?: boolean;
  /** Horizontal alignment within the text column. */
  align?: "left" | "center" | "right";
}

interface WrappedLine {
  segments: Segment[];
  indent: number;
}

/**
 * Split an over-wide word into chunks that each fit an empty line.
 * Single pass with accumulated widths: the previous implementation
 * re-measured the whole remainder for every character removed, so a
 * 3,000-char unbroken token (a URL, a base64 blob in a lyric) took
 * ~11 s and a 100k token effectively froze export (G6 probe).
 */
function splitWideWord(
  word: string, size: number, bold: boolean,
  width: number = TEXT_W, courier = false,
): string[] {
  if (textWidth(word, size, bold, courier) <= width) return [word];
  const chunks: string[] = [];
  let start = 0;
  let used = 0;
  let index = 0;
  for (const ch of word) {
    const charWidth = textWidth(ch, size, bold, courier);
    if (index > start && used + charWidth > width) {
      chunks.push(word.slice(start, index));
      start = index;
      used = 0;
    }
    used += charWidth;
    index += ch.length;
  }
  if (start < word.length) chunks.push(word.slice(start));
  return chunks.length > 0 ? chunks : [word];
}

/** Expand tabs to 4 spaces for indent/separator measurement. */
function expandedSpaces(whitespace: string): number {
  let count = 0;
  for (const ch of whitespace) count += ch === "\t" ? 4 : 1;
  return count;
}

/**
 * Split runs into wrapped lines (keeping style); hard breaks force
 * lines. Leading indentation of a block (or of a hard-break line) and
 * deliberate multiple spaces between words are preserved — verse
 * indentation is content, and collapsing it was a fidelity defect.
 * Separators that fall at a wrap point are dropped, as in print.
 */
interface WrapOptions {
  /** Column width in points (default: full text width). */
  width?: number;
  /** Courier metrics + Courier faces (screenplay layout). */
  courier?: boolean;
}

function wrapBlock(
  runs: ExportRun[], size: number, boldBase: boolean,
  wrap: WrapOptions = {},
): WrappedLine[] {
  const columnW = wrap.width ?? TEXT_W;
  const courier = wrap.courier ?? false;
  const lines: WrappedLine[] = [];
  let line: Segment[] = [];
  let lineWidth = 0;
  let lineIndent = 0;
  // Indent waiting for the first token of the current hard-break part.
  let pendingIndent = 0;
  let atPartStart = true;

  const flush = () => {
    lines.push({ segments: line, indent: lineIndent });
    line = [];
    lineWidth = 0;
    lineIndent = 0;
  };

  const place = (
    word: string, font: FontId, bold: boolean, spaceBefore: number,
  ) => {
    const wordWidth = textWidth(word, size, bold, courier);
    if (line.length === 0) {
      // First token on the line: apply the part's indent, clamped so
      // the word itself always fits.
      lineIndent = Math.max(
        0, Math.min(pendingIndent, columnW - wordWidth),
      );
      lineWidth = lineIndent;
    } else {
      const separator = " ".repeat(Math.max(1, Math.min(spaceBefore, 12)));
      const separatorWidth = textWidth(separator, size, boldBase, courier);
      if (lineWidth + separatorWidth + wordWidth > columnW) {
        flush();
        pendingIndent = 0; // wrapped lines start at the margin
        place(word, font, bold, 0);
        return;
      }
      // The separating spaces ride on the previous segment (invisible
      // style-wise) — keeps same-font phrases in one Tj string.
      line[line.length - 1].text += separator;
      lineWidth += separatorWidth;
    }
    const last = line[line.length - 1];
    if (last && last.font === font) {
      last.text += word;
    } else {
      line.push({ text: word, font, bold, courier });
    }
    lineWidth += wordWidth;
  };

  for (const run of runs) {
    const font = boldBase
      ? fontFor({ ...run, strong: true }, courier)
      : fontFor(run, courier);
    const bold = boldBase || run.strong;
    const parts = run.text.split("\n");
    parts.forEach((part, i) => {
      if (i > 0) {
        flush();
        atPartStart = true;
        pendingIndent = 0;
      }
      // Tokens: separator whitespace + word. Only space/tab/CR count
      // as separators, so a non-breaking space stays inside its word.
      const tokenPattern = /([ \t\r]*)([^ \t\r]+)/g;
      let match: RegExpExecArray | null;
      while ((match = tokenPattern.exec(part)) !== null) {
        const spaces = expandedSpaces(match[1]);
        if (atPartStart) {
          const indentChars = Math.min(spaces, 24);
          pendingIndent = Math.min(
            textWidth(" ".repeat(indentChars), size, boldBase, courier),
            columnW / 3,
          );
          atPartStart = false;
          const chunks = splitWideWord(match[2], size, bold, columnW, courier);
          chunks.forEach((chunk, chunkIndex) =>
            place(chunk, font, bold, chunkIndex === 0 ? 0 : 1));
        } else {
          const chunks = splitWideWord(match[2], size, bold, columnW, courier);
          chunks.forEach((chunk, chunkIndex) =>
            place(chunk, font, bold, chunkIndex === 0 ? spaces : 1));
        }
      }
    });
  }
  flush();
  return lines;
}

function documentFlow(
  parsed: ParsedExportDocument,
  options: PdfExportOptions = {},
  includeTitle = true,
): LayoutLine[] {
  const flow: LayoutLine[] = [];

  const pushBlock = (
    block: ExportBlock, size: number, leading: number,
    spaceBefore: number, boldBase: boolean, sectionIndex?: number,
    pageBreakBefore = false,
  ) => {
    const wrapped = wrapBlock(block.runs, size, boldBase);
    wrapped.forEach(({ segments, indent }, i) => {
      flow.push({
        segments, size, leading, indent,
        spaceBefore: i === 0 ? spaceBefore : 0,
        sectionIndex: i === 0 ? sectionIndex : undefined,
        pageBreakBefore: i === 0 && pageBreakBefore ? true : undefined,
      });
    });
  };

  if (includeTitle) {
    pushBlock(
      { headingLevel: null, runs: [{ text: parsed.title, strong: true, em: false }] },
      22, 28, 0, true,
    );
    if (options.subtitle?.trim()) {
      pushBlock(
        { headingLevel: null, runs: [{ text: options.subtitle.trim(), strong: false, em: true }] },
        13, 17, 2, false,
      );
    }
    if (options.author?.trim()) {
      pushBlock(
        { headingLevel: null, runs: [{ text: options.author.trim(), strong: false, em: false }] },
        12, 16, 2, false,
      );
    }
  }
  const breakKinds = new Set(options.pageBreakBeforeKinds ?? []);
  parsed.sections.forEach((section, index) => {
    const pageBreakBefore = Boolean(
      (options.sectionPageBreaks && index > 0) ||
      (breakKinds.has(section.kind) &&
        (index > 0 || options.titlePage || options.tableOfContents)),
    );
    pushBlock(
      { headingLevel: null, runs: [{ text: section.label, strong: true, em: false }] },
      14, 18, 22, true, index, pageBreakBefore,
    );
    for (const block of section.blocks) {
      if (block.headingLevel !== null) {
        const size = [16, 14, 12][block.headingLevel - 1];
        pushBlock(block, size, size + 5, 14, true);
      } else if (block.runs.every((r) => r.text.trim() === "")) {
        flow.push({ segments: [], size: 11, leading: 8, spaceBefore: 0 });
      } else {
        pushBlock(block, 11, 15, 4, false);
      }
    }
  });
  return flow;
}

/** Centered title-page flow; caller paginates it as its own page(s). */
function titlePageFlow(
  parsed: ParsedExportDocument, options: PdfExportOptions,
  extraLines: string[] = [],
): LayoutLine[] {
  const flow: LayoutLine[] = [];
  const centered = (
    text: string, size: number, leading: number, spaceBefore: number,
    strong: boolean, em = false,
  ) => {
    wrapBlock([{ text, strong, em }], size, strong).forEach(({ segments }) => {
      flow.push({
        segments, size, leading, align: "center",
        spaceBefore: flow.length === 0 ? spaceBefore : Math.min(spaceBefore, 36),
      });
    });
  };
  // Drop the title about a third of the way down the page.
  flow.push({ segments: [], size: 11, leading: 180, spaceBefore: 0 });
  centered(parsed.title, 26, 32, 0, true);
  if (options.subtitle?.trim()) {
    centered(options.subtitle.trim(), 14, 19, 14, false, true);
  }
  const author = options.author?.trim();
  if (author) centered(author, 13, 18, 54, false);
  for (const line of extraLines) {
    if (line.trim() !== "") centered(line.trim(), 12, 16, 10, false);
  }
  return flow;
}

/* ------------------------------------------------------------------ */
/* Screenplay layout (Courier approximation — see PdfExportOptions)    */
/* ------------------------------------------------------------------ */

// Geometry in points from the left margin (72pt): the industry column
// starts at 1.5in, so action indents 36pt into our 1in margin and the
// 6in (432pt) column ends at the right margin.
const SP = {
  size: 12,
  leading: 14,
  action: { indent: 36, width: 432 },
  character: { indent: 194, width: 216 },
  dialogue: { indent: 108, width: 237 },
  parenthetical: { indent: 151, width: 165 },
} as const;

function screenplayFlow(doc: ExportDocumentInput): LayoutLine[] {
  const script = fromVersoPadDocument({
    title: doc.title,
    bodyJson: doc.bodyJson,
    bodyText: doc.bodyText,
    metadata: doc.metadata as
      { screenplay?: { titlePage?: Array<{ key: string; value: string }> } }
      | undefined,
  });
  const flow: LayoutLine[] = [];
  let breakNext = false;
  // Inline notes [[...]] and boneyard /*...*/ are writer-only markup;
  // standalone note/boneyard elements are skipped below, inline ones
  // must not print either.
  const printText = (text: string) => text
    .replace(/\[\[[\s\S]*?\]\]/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
  const push = (
    text: string,
    geo: { indent: number; width: number },
    opts: {
      spaceBefore?: number; strong?: boolean; em?: boolean;
      align?: LayoutLine["align"];
    } = {},
  ) => {
    const wrapped = wrapBlock(
      [{ text: printText(text), strong: opts.strong ?? false, em: opts.em ?? false }],
      SP.size, opts.strong ?? false,
      { width: geo.width, courier: true },
    );
    wrapped.forEach(({ segments, indent }, i) => {
      flow.push({
        segments, size: SP.size, leading: SP.leading,
        indent: geo.indent + indent, align: opts.align,
        spaceBefore: i === 0 ? (opts.spaceBefore ?? 12) : 0,
        pageBreakBefore: i === 0 && breakNext ? true : undefined,
      });
      if (i === 0) breakNext = false;
    });
  };
  for (const element of script.elements) {
    switch (element.type) {
      case "scene_heading":
        push(element.text.toUpperCase(), SP.action,
          { spaceBefore: 24, strong: true });
        break;
      case "action":
      case "lyrics":
        for (const line of element.text.split("\n")) {
          push(line, SP.action, { spaceBefore: flow.length === 0 ? 0 : 12 });
        }
        break;
      case "character":
        push(
          (element.text + (element.extension ? ` ${element.extension}` : ""))
            .toUpperCase(),
          SP.character, { spaceBefore: 12 },
        );
        break;
      case "dialogue":
        for (const line of element.text.split("\n")) {
          push(line, SP.dialogue, { spaceBefore: 0 });
        }
        break;
      case "parenthetical":
        push(element.text, SP.parenthetical, { spaceBefore: 0 });
        break;
      case "transition":
        push(element.text.toUpperCase(), SP.action,
          { spaceBefore: 12, align: "right" });
        break;
      case "centered":
        push(element.text, SP.action, { spaceBefore: 12, align: "center" });
        break;
      case "section":
        push(element.text.toUpperCase(), SP.action,
          { spaceBefore: 24, strong: true, align: "center" });
        break;
      case "synopsis":
        push(element.text, SP.action, { spaceBefore: 12, em: true });
        break;
      case "page_break":
        breakNext = true;
        break;
      case "note":
      case "boneyard":
        // Writer notes and cut material never print.
        break;
    }
  }
  if (flow.length === 0) {
    flow.push({ segments: [], size: SP.size, leading: SP.leading, spaceBefore: 0 });
  }
  // A trailing forced break with nothing after it adds no blank page.
  return flow;
}

function screenplayTitleExtras(
  doc: ExportDocumentInput, authorOverride?: string,
): string[] {
  const script = fromVersoPadDocument({
    title: doc.title, bodyJson: doc.bodyJson, bodyText: doc.bodyText,
    metadata: doc.metadata as
      { screenplay?: { titlePage?: Array<{ key: string; value: string }> } }
      | undefined,
  });
  return script.titlePage
    .filter((entry) => entry.key.trim().toLowerCase() !== "title")
    // An explicit author option replaces the stored author entry
    // instead of printing both.
    .filter((entry) => !authorOverride ||
      !["author", "written by"].includes(entry.key.trim().toLowerCase()))
    .flatMap((entry) => entry.value.split("\n"));
}

interface Paginated {
  pages: LayoutLine[][];
  /** 0-based page index of each section heading, by section index. */
  sectionPages: number[];
}

function paginate(flow: LayoutLine[]): Paginated {
  // A line moves to the next page when it would cross the bottom
  // margin. Section/heading lines keep with the next line when
  // possible by also reserving one body line after them.
  const pages: LayoutLine[][] = [[]];
  const sectionPages: number[] = [];
  let y = TOP_Y;
  flow.forEach((line, index) => {
    const reserve = line.spaceBefore >= 14 && index < flow.length - 1 &&
        !flow[index + 1].pageBreakBefore
      ? flow[index + 1].leading
      : 0;
    if (line.pageBreakBefore && pages[pages.length - 1].length > 0) {
      pages.push([]);
      y = TOP_Y;
      line = { ...line, spaceBefore: 0, pageBreakBefore: undefined };
    } else if (y - line.spaceBefore - line.leading - reserve < BOTTOM_Y &&
        pages[pages.length - 1].length > 0) {
      pages.push([]);
      y = TOP_Y;
      line = { ...line, spaceBefore: 0 };
    }
    y -= line.spaceBefore + line.leading;
    if (line.sectionIndex !== undefined) {
      sectionPages[line.sectionIndex] = pages.length - 1;
    }
    pages[pages.length - 1].push(line);
  });
  return { pages, sectionPages };
}

/**
 * TOC flow: "Contents" heading plus one entry per section, label with a
 * dot leader to its (1-based, footer-matching) page number.
 * `pageOffset` is the number of TOC pages preceding the content, so
 * cited numbers match the printed footer numbers.
 */
function tocFlow(
  parsed: ParsedExportDocument, sectionPages: number[], pageOffset: number,
  tocKinds?: readonly string[],
): LayoutLine[] {
  const flow: LayoutLine[] = [];
  wrapBlock(
    [{ text: "Contents", strong: true, em: false }], 18, true,
  ).forEach(({ segments }) => {
    flow.push({ segments, size: 18, leading: 24, spaceBefore: 0 });
  });
  parsed.sections.forEach((section, index) => {
    if (tocKinds && !tocKinds.includes(section.kind)) return;
    const pageNumber = (sectionPages[index] ?? 0) + pageOffset + 1;
    const wrapped = wrapBlock(
      [{ text: section.label, strong: false, em: false }], 11, false,
    );
    wrapped.forEach(({ segments }, i) => {
      const isLast = i === wrapped.length - 1;
      if (isLast) {
        const used = segments.reduce(
          (sum, seg) => sum + textWidth(seg.text, 11, seg.bold), 0,
        );
        const suffix = ` ${pageNumber}`;
        const dotW = textWidth(".", 11, false);
        const dots = Math.floor(
          (TEXT_W - used - textWidth(suffix, 11, false)) / dotW,
        );
        const leader = dots >= 3
          ? ` ${".".repeat(dots)}${suffix}`
          : ` (${pageNumber})`;
        // Merge into the label's last segment (same face) so the entry
        // extracts as one text string: "Verse 1 ........ 2".
        segments = segments.map((seg, j) =>
          j === segments.length - 1
            ? { ...seg, text: seg.text + leader }
            : seg,
        );
      }
      flow.push({
        segments, size: 11, leading: 18,
        spaceBefore: i === 0 ? 6 : 0,
      });
    });
  });
  return flow;
}

function contentStream(page: LayoutLine[], pageNumber: number, pageCount: number): number[] {
  const bytes: number[] = [];
  const pushAscii = (s: string) => {
    for (let i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i) & 0xff);
  };
  let y = TOP_Y;
  for (const line of page) {
    y -= line.spaceBefore + line.leading;
    if (line.segments.length === 0) continue;
    let x = MARGIN + (line.indent ?? 0);
    if (line.align === "center" || line.align === "right") {
      const lineWidth = line.segments.reduce(
        (sum, seg) => sum + textWidth(seg.text, line.size, seg.bold, seg.courier),
        0,
      );
      const columnRight = MARGIN + TEXT_W;
      x = line.align === "center"
        ? Math.max(MARGIN, (x + columnRight - lineWidth) / 2)
        : Math.max(x, columnRight - lineWidth);
    }
    for (const segment of line.segments) {
      pushAscii(
        `BT /${segment.font} ${line.size} Tf ${x.toFixed(1)} ${y.toFixed(1)} Td `,
      );
      bytes.push(...pdfStringBytes(segment.text));
      pushAscii(" Tj ET\n");
      x += textWidth(segment.text, line.size, segment.bold, segment.courier);
    }
  }
  // Footer page number, centered, only when there is more than one page.
  if (pageCount > 1) {
    const label = `${pageNumber} / ${pageCount}`;
    const x = (PAGE_W - textWidth(label, 9, false)) / 2;
    pushAscii(`BT /F1 9 Tf ${x.toFixed(1)} ${(MARGIN - 28).toFixed(1)} Td `);
    bytes.push(...pdfStringBytes(label));
    pushAscii(" Tj ET\n");
  }
  return bytes;
}

function pdfDate(epochMs: number | undefined): string {
  // A corrupt updatedAt must not emit "D:NaNNaN..." (G6 probe).
  let d = new Date(Date.UTC(1980, 0, 1));
  if (typeof epochMs === "number" && Number.isFinite(epochMs) &&
      epochMs > 0) {
    const candidate = new Date(epochMs);
    const year = candidate.getUTCFullYear();
    if (!Number.isNaN(candidate.getTime()) && year >= 1970 && year <= 9999) {
      d = candidate;
    }
  }
  const p = (n: number) => String(n).padStart(2, "0");
  return `D:${String(d.getUTCFullYear()).padStart(4, "0")}` +
    `${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}` +
    `${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`;
}

/** Generate a PDF 1.4 file for a document. Deterministic for a given input. */
export function generatePdf(
  doc: ExportDocumentInput, options: PdfExportOptions = {},
): Uint8Array {
  const parsed = parseExportDocument(doc);
  const screenplay = options.layout === "screenplay";
  let pages: LayoutLine[][];
  if (screenplay) {
    // No TOC in screenplay layout (industry scripts have none); the
    // title page, when requested, carries Fountain title-page entries.
    const body = paginate(screenplayFlow(doc));
    pages = options.titlePage
      ? [...paginate(titlePageFlow(parsed, options, screenplayTitleExtras(doc, options.author))).pages,
         ...body.pages]
      : body.pages;
  } else if (options.titlePage) {
    const titlePages = paginate(titlePageFlow(parsed, options)).pages;
    const content = paginate(documentFlow(parsed, options, false));
    const tocCount = parsed.sections.filter(
      (section) => !options.tocKinds || options.tocKinds.includes(section.kind),
    ).length;
    // Explicit tableOfContents:true forces a contents page even for a
    // single chapter (compile); undefined keeps the >=2 auto rule.
    if (options.tableOfContents === true
      ? tocCount >= 1
      : options.tableOfContents !== false && tocCount >= 2) {
      let tocPageCount = 1;
      pages = [...titlePages, ...content.pages];
      for (let attempt = 0; attempt < 3; attempt++) {
        const toc = paginate(tocFlow(
          parsed, content.sectionPages,
          titlePages.length + tocPageCount, options.tocKinds,
        ));
        pages = [...titlePages, ...toc.pages, ...content.pages];
        if (toc.pages.length === tocPageCount) break;
        tocPageCount = toc.pages.length;
      }
    } else {
      pages = [...titlePages, ...content.pages];
    }
  } else {
    const content = paginate(documentFlow(parsed, options));
    pages = content.pages;
    const tocCount = parsed.sections.filter(
      (section) => !options.tocKinds || options.tocKinds.includes(section.kind),
    ).length;
    if (options.tableOfContents === true
      ? tocCount >= 1
      : options.tableOfContents !== false && tocCount >= 2) {
      // Two-pass: the TOC shifts content page numbers by its own length,
      // which is only known after paginating it. Entry line counts do not
      // depend on the cited digits (the dot leader absorbs the width), so
      // this converges immediately; the loop is belt-and-braces.
      let tocPageCount = 1;
      for (let attempt = 0; attempt < 3; attempt++) {
        const toc = paginate(tocFlow(
          parsed, content.sectionPages, tocPageCount, options.tocKinds,
        ));
        pages = [...toc.pages, ...content.pages];
        if (toc.pages.length === tocPageCount) break;
        tocPageCount = toc.pages.length;
      }
    }
  }

  // Object plan: 1 catalog, 2 pages, then fonts (Helvetica always;
  // Courier only for screenplay layout, so standard PDFs are unchanged),
  // then per page a page object + content object, finally the info dict.
  const fontObjects = [
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-BoldOblique /Encoding /WinAnsiEncoding >>",
    ...(screenplay ? [
      "<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Oblique /Encoding /WinAnsiEncoding >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Courier-BoldOblique /Encoding /WinAnsiEncoding >>",
    ] : []),
  ];
  const fontResources = fontObjects
    .map((_, i) => `/F${i + 1} ${3 + i} 0 R`).join(" ");
  const firstPageObject = 3 + fontObjects.length;
  const pageObjectId = (i: number) => firstPageObject + i * 2;
  const infoObjectId = firstPageObject + pages.length * 2;

  const objects: Array<number[]> = [];
  const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0) & 0xff);

  objects.push(ascii(
    `<< /Type /Catalog /Pages 2 0 R /PageMode /UseNone >>`,
  ));
  objects.push(ascii(
    `<< /Type /Pages /Kids [${pages.map((_, i) => `${pageObjectId(i)} 0 R`).join(" ")}] /Count ${pages.length} >>`,
  ));
  for (const font of fontObjects) objects.push(ascii(font));

  pages.forEach((page, i) => {
    objects.push(ascii(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] ` +
      `/Resources << /Font << ${fontResources} >> >> ` +
      `/Contents ${pageObjectId(i) + 1} 0 R >>`,
    ));
    const stream = contentStream(page, i + 1, pages.length);
    objects.push([
      ...ascii(`<< /Length ${stream.length} >>\nstream\n`),
      ...stream,
      ...ascii("endstream"),
    ]);
  });

  // Info-dictionary strings are PDFDocEncoding or UTF-16BE, not
  // WinAnsi: an em dash written as WinAnsi 0x97 reads back as "Š" in
  // pdfinfo (G6 probe). UTF-16BE hex keeps every title exact.
  const utf16Hex = (text: string) => [...text]
    .map((ch) => ch.charCodeAt(0).toString(16).padStart(4, "0"))
    .join("").toUpperCase();
  const author = options.author?.trim();
  const info: number[] = [
    ...ascii(`<< /Title <FEFF${utf16Hex(parsed.title)}>`),
    ...(author ? ascii(` /Author <FEFF${utf16Hex(author)}>`) : []),
    ...ascii(" /Creator (VersoPad) /Producer (VersoPad) /CreationDate "),
    ...ascii(`(${pdfDate(doc.updatedAt)}) /ModDate (${pdfDate(doc.updatedAt)}) >>`),
  ];
  objects.push(info);

  // Assemble with byte-exact xref offsets.
  const out: number[] = [];
  const pushBytes = (chunk: number[]) => {
    for (const byte of chunk) out.push(byte);
  };
  pushBytes(ascii("%PDF-1.4\n"));
  // Binary marker comment so tools treat the file as binary.
  pushBytes([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]);
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(out.length);
    pushBytes(ascii(`${i + 1} 0 obj\n`));
    pushBytes(body);
    pushBytes(ascii("\nendobj\n"));
  });
  const xrefStart = out.length;
  const count = objects.length + 1;
  pushBytes(ascii(`xref\n0 ${count}\n`));
  pushBytes(ascii("0000000000 65535 f \n"));
  for (const offset of offsets) {
    pushBytes(ascii(`${String(offset).padStart(10, "0")} 00000 n \n`));
  }
  pushBytes(ascii(
    `trailer\n<< /Size ${count} /Root 1 0 R /Info ${infoObjectId} 0 R >>\n` +
    `startxref\n${xrefStart}\n%%EOF\n`,
  ));
  return Uint8Array.from(out);
}

/** PDF bytes + MIME type + filename, ready for share/save wiring. */
export function pdfFile(
  doc: ExportDocumentInput, options: PdfExportOptions = {},
): ExportFile {
  const parsed = parseExportDocument(doc);
  return {
    bytes: generatePdf(doc, options),
    mimeType: PDF_MIME,
    filename: exportFilename(parsed.title, "pdf"),
  };
}
