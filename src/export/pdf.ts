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
}

export const PDF_MIME = "application/pdf";

// Page geometry (points; US Letter).
const PAGE_W = 612;
const PAGE_H = 792;
const MARGIN = 72;
const TEXT_W = PAGE_W - MARGIN * 2;
const TOP_Y = PAGE_H - MARGIN;
const BOTTOM_Y = MARGIN;

type FontId = "F1" | "F2" | "F3" | "F4"; // regular, bold, oblique, bold-oblique

function fontFor(run: ExportRun): FontId {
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

function textWidth(text: string, size: number, bold: boolean): number {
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

/** Encode a string as WinAnsi bytes; unrepresentable chars become "?". */
function winAnsiBytes(text: string): number[] {
  const bytes: number[] = [];
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0x3f;
    if (code >= 0x20 && code <= 0x7e) bytes.push(code);
    else if (code >= 0xa0 && code <= 0xff) bytes.push(code);
    else if (WINANSI_EXTRA[ch] !== undefined) bytes.push(WINANSI_EXTRA[ch]);
    else if (ch === "\t") bytes.push(0x20);
    else bytes.push(0x3f); // "?"
  }
  return bytes;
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
}

interface LayoutLine {
  segments: Segment[];
  size: number;
  leading: number;
  spaceBefore: number;
  /** Set on section-heading lines so the TOC can cite their page. */
  sectionIndex?: number;
}

/** Split runs into word tokens (keeping style), hard breaks force lines. */
function wrapBlock(
  runs: ExportRun[], size: number, boldBase: boolean,
): Segment[][] {
  const lines: Segment[][] = [];
  let line: Segment[] = [];
  let lineWidth = 0;
  const spaceW = textWidth(" ", size, boldBase);

  const flush = () => {
    lines.push(line);
    line = [];
    lineWidth = 0;
  };
  const place = (word: string, font: FontId, bold: boolean) => {
    // Split words wider than the whole text column.
    let rest = word;
    while (textWidth(rest, size, bold) > TEXT_W && rest.length > 1) {
      let cut = rest.length - 1;
      while (cut > 1 && textWidth(rest.slice(0, cut), size, bold) > TEXT_W) {
        cut--;
      }
      place(rest.slice(0, cut), font, bold);
      flush();
      rest = rest.slice(cut);
    }
    const wordW = textWidth(rest, size, bold);
    const needed = line.length === 0 ? wordW : lineWidth + spaceW + wordW;
    if (line.length > 0 && needed > TEXT_W) flush();
    if (line.length > 0) {
      // The separating space rides on the previous segment (it is
      // invisible, so its font does not matter) — this keeps same-font
      // phrases in one Tj string instead of one segment per word.
      line[line.length - 1].text += " ";
      lineWidth += spaceW;
    }
    const last = line[line.length - 1];
    if (last && last.font === font) {
      last.text += rest;
    } else {
      line.push({ text: rest, font, bold });
    }
    lineWidth += wordW;
  };

  for (const run of runs) {
    const font = boldBase && !run.em ? "F2" : boldBase ? "F4" : fontFor(run);
    const bold = boldBase || run.strong;
    const parts = run.text.split("\n");
    parts.forEach((part, i) => {
      if (i > 0) flush();
      for (const word of part.split(/\s+/)) {
        if (word !== "") place(word, font, bold);
      }
    });
  }
  flush();
  return lines;
}

function documentFlow(parsed: ParsedExportDocument): LayoutLine[] {
  const flow: LayoutLine[] = [];

  const pushBlock = (
    block: ExportBlock, size: number, leading: number,
    spaceBefore: number, boldBase: boolean, sectionIndex?: number,
  ) => {
    const wrapped = wrapBlock(block.runs, size, boldBase);
    wrapped.forEach((segments, i) => {
      flow.push({
        segments, size, leading,
        spaceBefore: i === 0 ? spaceBefore : 0,
        sectionIndex: i === 0 ? sectionIndex : undefined,
      });
    });
  };

  pushBlock(
    { headingLevel: null, runs: [{ text: parsed.title, strong: true, em: false }] },
    22, 28, 0, true,
  );
  parsed.sections.forEach((section, index) => {
    pushBlock(
      { headingLevel: null, runs: [{ text: section.label, strong: true, em: false }] },
      14, 18, 22, true, index,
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
    const reserve = line.spaceBefore >= 14 && index < flow.length - 1
      ? flow[index + 1].leading
      : 0;
    if (y - line.spaceBefore - line.leading - reserve < BOTTOM_Y &&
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
): LayoutLine[] {
  const flow: LayoutLine[] = [];
  wrapBlock(
    [{ text: "Contents", strong: true, em: false }], 18, true,
  ).forEach((segments, i) => {
    flow.push({ segments, size: 18, leading: 24, spaceBefore: i === 0 ? 0 : 0 });
  });
  parsed.sections.forEach((section, index) => {
    const pageNumber = (sectionPages[index] ?? 0) + pageOffset + 1;
    const wrapped = wrapBlock(
      [{ text: section.label, strong: false, em: false }], 11, false,
    );
    wrapped.forEach((segments, i) => {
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
    let x = MARGIN;
    for (const segment of line.segments) {
      pushAscii(
        `BT /${segment.font} ${line.size} Tf ${x.toFixed(1)} ${y.toFixed(1)} Td `,
      );
      bytes.push(...pdfStringBytes(segment.text));
      pushAscii(" Tj ET\n");
      x += textWidth(segment.text, line.size, segment.bold);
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
  const d = typeof epochMs === "number" && epochMs > 0
    ? new Date(epochMs)
    : new Date(Date.UTC(1980, 0, 1));
  const p = (n: number) => String(n).padStart(2, "0");
  return `D:${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}` +
    `${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`;
}

/** Generate a PDF 1.4 file for a document. Deterministic for a given input. */
export function generatePdf(
  doc: ExportDocumentInput, options: PdfExportOptions = {},
): Uint8Array {
  const parsed = parseExportDocument(doc);
  const content = paginate(documentFlow(parsed));
  let pages = content.pages;
  if (options.tableOfContents !== false && parsed.sections.length >= 2) {
    // Two-pass: the TOC shifts content page numbers by its own length,
    // which is only known after paginating it. Entry line counts do not
    // depend on the cited digits (the dot leader absorbs the width), so
    // this converges immediately; the loop is belt-and-braces.
    let tocPageCount = 1;
    for (let attempt = 0; attempt < 3; attempt++) {
      const toc = paginate(
        tocFlow(parsed, content.sectionPages, tocPageCount),
      );
      if (toc.pages.length === tocPageCount) {
        pages = [...toc.pages, ...content.pages];
        break;
      }
      tocPageCount = toc.pages.length;
      if (attempt === 2) pages = [...toc.pages, ...content.pages];
    }
  }

  // Object plan: 1 catalog, 2 pages, 3-6 fonts, then per page a page
  // object + content object, finally the info dictionary.
  const fontObjects = [
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-BoldOblique /Encoding /WinAnsiEncoding >>",
  ];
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
      `/Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R /F4 6 0 R >> >> ` +
      `/Contents ${pageObjectId(i) + 1} 0 R >>`,
    ));
    const stream = contentStream(page, i + 1, pages.length);
    objects.push([
      ...ascii(`<< /Length ${stream.length} >>\nstream\n`),
      ...stream,
      ...ascii("endstream"),
    ]);
  });

  const info: number[] = [
    ...ascii("<< /Title "),
    ...pdfStringBytes(parsed.title),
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
