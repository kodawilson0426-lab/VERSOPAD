// VersoPad DOCX export (S7, M8) — original, dependency-free.
//
// A .docx is a ZIP of XML parts (OOXML / WordprocessingML). This module
// hand-rolls both layers: a stored-method (no compression) ZIP writer
// with CRC-32, and the WordprocessingML document/styles/core-properties
// parts. Stored entries keep the writer small and deterministic; Word,
// LibreOffice, and Google Docs all open stored-method DOCX files.
//
// This file also owns the shared export model used by pdf.ts and epub.ts
// (parseExportDocument / buildStoredZip / escapeXml / exportFilename),
// because stream S7 owns exactly docx.ts + pdf.ts + epub.ts and must not
// add a fourth shared file or edit index.ts. The shared helpers are
// exported for those two sibling modules; UI code should use the
// per-format *File() helpers.
//
// Scope (Jane rebalance 2026-12-28): DOCX/PDF core + release config are
// the priority; phase 2 added distinct section heading styles (major
// chapter/act/part vs verse/hook/...) and an optional page break before
// each section. Cut from this stream: images, tables, lists, footnotes,
// headers/footers, tracked changes, per-format style theming. Bold,
// italic, headings, sections, and paragraphs are preserved.

// ---------------------------------------------------------------------------
// Shared export model
// ---------------------------------------------------------------------------

/** What the binary exporters need; extra document fields are ignored. */
export interface ExportDocumentInput {
  title: string;
  bodyJson: string;
  bodyText: string;
  id?: string;
  updatedAt?: number;
  /** Contract v3, when present; only used for metadata, never required. */
  docType?: string;
  /** Stored metadata, when present (screenplay title page rides here). */
  metadata?: object;
}

export interface ExportRun {
  text: string;
  strong: boolean;
  em: boolean;
}

export interface ExportBlock {
  /** null = paragraph, else heading level 1-3 from the editor. */
  headingLevel: number | null;
  runs: ExportRun[];
}

export interface ExportSection {
  /** SectionKind (v2 or v3) as stored; unknown kinds pass through. */
  kind: string;
  label: string;
  blocks: ExportBlock[];
}

export interface ParsedExportDocument {
  title: string;
  sections: ExportSection[];
}

export interface ExportFile {
  bytes: Uint8Array;
  mimeType: string;
  filename: string;
}

/** DOCX-only export options; all optional, defaults preserve phase 1. */
export interface DocxExportOptions {
  /**
   * Start every section after the first on a new page
   * (`<w:pageBreakBefore/>` on the section heading). Useful for
   * chapter-per-page manuscripts; off by default so songs flow.
   */
  sectionPageBreaks?: boolean;
  /**
   * Start sections of these kinds on a new page (e.g. ["chapter"] for a
   * manuscript, ["part"] for a songbook), leaving other sections to
   * flow. The first section also breaks when a title page or contents
   * page precedes it. Additive to sectionPageBreaks.
   */
  pageBreakBeforeKinds?: readonly string[];
  /** Dedicated title page (title, subtitle, author) before the body. */
  titlePage?: boolean;
  /** Subtitle shown under the title (title page / heading block). */
  subtitle?: string;
  /** Author shown on the title page and written to core properties. */
  author?: string;
  /**
   * Static contents page after the title page: one entry per section
   * (or per tocKinds section), hyperlinked to a bookmark on that
   * section heading. No page numbers — Word/LibreOffice can insert a
   * field TOC from the heading styles if numbers are wanted; a static
   * list never shows stale numbers.
   */
  tableOfContents?: boolean;
  /** Section kinds listed in the contents; default: every section. */
  tocKinds?: readonly string[];
}

const KIND_DISPLAY: Record<string, string> = {
  verse: "Verse", hook: "Hook", chorus: "Chorus", bridge: "Bridge",
  intro: "Intro", outro: "Outro", adlibs: "Adlibs", notes: "Notes",
  chapter: "Chapter", scene: "Scene", stanza: "Stanza", act: "Act",
  part: "Part",
};

export function kindDisplay(kind: string): string {
  return KIND_DISPLAY[kind] ??
    (kind === "" ? "Section" : kind[0].toUpperCase() + kind.slice(1));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function runsFromInline(node: unknown, out: ExportRun[]): void {
  // Iterative with an explicit stack: a hostile or corrupt bodyJson can
  // nest unknown wrappers tens of thousands deep, and export must never
  // die with a stack overflow (G6 probe: 20k-deep nesting).
  const stack: unknown[] = [node];
  while (stack.length > 0) {
    const current = stack.pop();
    if (!isRecord(current)) continue;
    if (current.type === "text") {
      if (typeof current.text === "string" && current.text !== "") {
        const marks = Array.isArray(current.marks) ? current.marks : [];
        const has = (type: string) =>
          marks.some((m) => isRecord(m) && m.type === type);
        out.push({ text: current.text, strong: has("strong"), em: has("em") });
      }
      continue;
    }
    if (current.type === "hard_break") {
      out.push({ text: "\n", strong: false, em: false });
      continue;
    }
    if (Array.isArray(current.content)) {
      for (let i = current.content.length - 1; i >= 0; i--) {
        stack.push(current.content[i]);
      }
    }
  }
}

/** Collapse a section label to one line; labels are headings, not prose. */
export function cleanSectionLabel(raw: string): string {
  return raw.replace(/\s+/g, " ").trim();
}

/** Slice by code points so a surrogate pair is never split in half. */
export function sliceCodePoints(text: string, max: number): string {
  if (text.length <= max) return text;
  return Array.from(text).slice(0, max).join("");
}

/**
 * ISO timestamp for export metadata. A corrupt updatedAt (NaN, negative,
 * or beyond the Date range) must not crash the export or emit
 * "Invalid Date"/NaN fields — it falls back to the ZIP epoch.
 */
export function exportModifiedIso(updatedAt: number | undefined): string {
  if (typeof updatedAt === "number" && Number.isFinite(updatedAt) &&
      updatedAt > 0) {
    const date = new Date(updatedAt);
    if (!Number.isNaN(date.getTime())) return date.toISOString();
  }
  return "1980-01-01T00:00:00.000Z";
}

function blockFromNode(node: unknown): ExportBlock {
  const runs: ExportRun[] = [];
  if (isRecord(node) && Array.isArray(node.content)) {
    for (const child of node.content) runsFromInline(child, runs);
  } else if (isRecord(node)) {
    runsFromInline(node, runs);
  }
  let headingLevel: number | null = null;
  if (isRecord(node) && node.type === "heading") {
    const attrs = isRecord(node.attrs) ? node.attrs : {};
    const level = typeof attrs.level === "number" ? Math.trunc(attrs.level) : 1;
    headingLevel = Math.min(3, Math.max(1, level));
  }
  return { headingLevel, runs };
}

function sectionFromNode(node: Record<string, unknown>): ExportSection {
  const attrs = isRecord(node.attrs) ? node.attrs : {};
  const kind = typeof attrs.kind === "string" && attrs.kind !== ""
    ? attrs.kind
    : "verse";
  const label = typeof attrs.label === "string" &&
      cleanSectionLabel(attrs.label) !== ""
    ? cleanSectionLabel(attrs.label)
    : kind === "verse"
      ? "Verse 1"
      : kindDisplay(kind);
  const blocks = Array.isArray(node.content)
    ? node.content.map(blockFromNode)
    : [];
  return {
    kind,
    label,
    blocks: blocks.length > 0 ? blocks : [{ headingLevel: null, runs: [] }],
  };
}

/**
 * Reduce a stored document to title + sections. Mirrors the semantics of
 * src/export/index.ts: M1/v3 sectioned bodyJson is read directly, M0
 * top-level blocks wrap in one verse section, and an unparseable bodyJson
 * falls back to bodyText so words are never lost. Never throws on bad
 * document data.
 */
export function parseExportDocument(
  doc: ExportDocumentInput,
): ParsedExportDocument {
  const title = sliceCodePoints(
    (doc.title ?? "").replace(/\s+/g, " ").trim(), 500,
  ).trim() || "Untitled";
  try {
    const parsed: unknown = JSON.parse(doc.bodyJson);
    if (isRecord(parsed) && parsed.type === "doc" &&
        Array.isArray(parsed.content)) {
      const sections: ExportSection[] = [];
      let loose: ExportBlock[] = [];
      const flushLoose = () => {
        if (loose.length > 0) {
          sections.push({ kind: "verse", label: "Verse 1", blocks: loose });
          loose = [];
        }
      };
      for (const child of parsed.content) {
        if (isRecord(child) && child.type === "section") {
          flushLoose();
          sections.push(sectionFromNode(child));
        } else {
          loose.push(blockFromNode(child));
        }
      }
      flushLoose();
      if (sections.length > 0) return { title, sections };
    }
  } catch {
    // fall through to bodyText
  }
  const lines = (doc.bodyText ?? "").replace(/\r\n?/g, "\n").split("\n");
  return {
    title,
    sections: [{
      kind: "verse",
      label: "Verse 1",
      blocks: lines.map((line) => ({
        headingLevel: null,
        runs: line === "" ? [] : [{ text: line, strong: false, em: false }],
      })),
    }],
  };
}

/** Plain text of a block (hard breaks stay as "\n"). */
export function blockPlainText(block: ExportBlock): string {
  return block.runs.map((r) => r.text).join("");
}

/** Safe download filename from a title: "My Song!" -> "My-Song.docx". */
export function exportFilename(title: string, extension: string): string {
  const base = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");
  return `${base === "" ? "versopad-document" : base}.${extension}`;
}

/** Escape text for XML/XHTML content and attribute values. */
export function escapeXml(text: string): string {
  return text
    // Strip characters XML 1.0 forbids (keep tab/newline/carriage return).
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    // Lone surrogates are not valid XML either; keep valid pairs intact.
    .replace(/([\uD800-\uDBFF][\uDC00-\uDFFF])|[\uD800-\uDFFF]/g,
      (_match, pair: string | undefined) => pair ?? "\uFFFD")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

// ---------------------------------------------------------------------------
// Stored-method ZIP writer (shared by DOCX and EPUB)
// ---------------------------------------------------------------------------

export interface ZipEntryInput {
  name: string;
  data: Uint8Array;
}

// CRC-32 (IEEE 802.3 polynomial), table built once.
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = CRC_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

const utf8 = new TextEncoder();

export function utf8Bytes(text: string): Uint8Array {
  return utf8.encode(text);
}

/**
 * Build a ZIP archive with stored (uncompressed) entries, in the given
 * order. Entry order is preserved exactly — EPUB relies on "mimetype"
 * being first. Timestamps are pinned to the ZIP epoch (1980-01-01) so
 * output is deterministic for a given document. Throws if the archive
 * would exceed classic ZIP limits (no ZIP64; documents are text, so
 * 4 GiB / 65535 entries is not a practical limit — failing loudly beats
 * writing a corrupt file).
 */
export function buildStoredZip(entries: ZipEntryInput[]): Uint8Array {
  if (entries.length > 0xffff) {
    throw new Error("Export is too large (too many parts for a ZIP file).");
  }
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = utf8Bytes(entry.name);
    if (entry.data.length > 0xffffffff ||
        offset + 30 + nameBytes.length + entry.data.length > 0xffffffff) {
      throw new Error("Export is too large (over 4 GB).");
    }
    const crc = crc32(entry.data);

    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true); // local file header signature
    local.setUint16(4, 20, true); // version needed (2.0, for UTF-8 flag)
    local.setUint16(6, 0x0800, true); // flags: bit 11 = UTF-8 names
    local.setUint16(8, 0, true); // method 0 = stored
    local.setUint16(10, 0, true); // mod time (pinned)
    local.setUint16(12, 0x21, true); // mod date: 1980-01-01
    local.setUint32(14, crc, true);
    local.setUint32(18, entry.data.length, true); // compressed size
    local.setUint32(22, entry.data.length, true); // uncompressed size
    local.setUint16(26, nameBytes.length, true);
    local.setUint16(28, 0, true); // extra field length
    chunks.push(new Uint8Array(local.buffer), nameBytes, entry.data);

    const dir = new DataView(new ArrayBuffer(46));
    dir.setUint32(0, 0x02014b50, true); // central directory signature
    dir.setUint16(4, 20, true); // version made by
    dir.setUint16(6, 20, true); // version needed
    dir.setUint16(8, 0x0800, true); // UTF-8 flag
    dir.setUint16(10, 0, true); // stored
    dir.setUint16(12, 0, true); // mod time
    dir.setUint16(14, 0x21, true); // mod date 1980-01-01
    dir.setUint32(16, crc, true);
    dir.setUint32(20, entry.data.length, true);
    dir.setUint32(24, entry.data.length, true);
    dir.setUint16(28, nameBytes.length, true);
    // extra/comment/disk/attrs all zero (bytes 30..41)
    dir.setUint32(42, offset, true); // local header offset
    central.push(new Uint8Array(dir.buffer), nameBytes);

    offset += 30 + nameBytes.length + entry.data.length;
  }

  const centralSize = central.reduce((sum, c) => sum + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); // end of central directory
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);

  const out = new Uint8Array(offset + centralSize + 22);
  let pos = 0;
  for (const chunk of [...chunks, ...central, new Uint8Array(end.buffer)]) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  return out;
}

// ---------------------------------------------------------------------------
// DOCX (WordprocessingML)
// ---------------------------------------------------------------------------

export const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const XML_DECL = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

function runXml(run: ExportRun): string {
  const props = run.strong || run.em
    ? `<w:rPr>${run.strong ? "<w:b/>" : ""}${run.em ? "<w:i/>" : ""}</w:rPr>`
    : "";
  // Hard breaks split the run into text/break/text inside one <w:r>.
  const inner = run.text.split("\n")
    .map((part) =>
      part === ""
        ? ""
        : `<w:t xml:space="preserve">${escapeXml(part)}</w:t>`)
    .join("<w:br/>");
  return `<w:r>${props}${inner}</w:r>`;
}

function paragraphXml(
  block: ExportBlock, styleId?: string, extraPPr = "", rawInner?: string,
): string {
  const pPr = styleId || extraPPr
    ? `<w:pPr>${styleId ? `<w:pStyle w:val="${styleId}"/>` : ""}${extraPPr}</w:pPr>`
    : "";
  const runs = rawInner ??
    block.runs.filter((r) => r.text !== "").map(runXml).join("");
  return `<w:p>${pPr}${runs}</w:p>`;
}

function textParagraph(text: string, styleId: string, extraPPr = ""): string {
  return paragraphXml(
    { headingLevel: null, runs: [{ text, strong: false, em: false }] },
    styleId, extraPPr,
  );
}

// Chapter/act/part sections get the major heading treatment; verse,
// hook, scene, stanza, etc. get the standard section heading. Both sit
// at outline level 0 so Word's navigation pane lists every section.
const MAJOR_SECTION_KINDS = new Set(["chapter", "act", "part"]);

function documentXml(
  parsed: ParsedExportDocument, options: DocxExportOptions,
): string {
  const body: string[] = [];
  const author = options.author?.trim();
  const subtitle = options.subtitle?.trim();
  if (options.titlePage) {
    // Title page: breathing room, then title / subtitle / author, each
    // centered by its style. The contents or first section breaks to a
    // fresh page, so the title page stands alone.
    body.push(paragraphXml({ headingLevel: null, runs: [] }, "VersoTitleSpacer"));
    body.push(textParagraph(parsed.title, "VersoTitlePageTitle"));
    if (subtitle) body.push(textParagraph(subtitle, "VersoSubtitle"));
    if (author) body.push(textParagraph(author, "VersoAuthor"));
  } else {
    body.push(textParagraph(parsed.title, "Title"));
    if (subtitle) body.push(textParagraph(subtitle, "VersoSubtitle"));
    if (author) body.push(textParagraph(author, "VersoAuthor"));
  }
  const tocSections = parsed.sections
    .map((section, index) => ({ section, index }))
    .filter(({ section }) =>
      !options.tocKinds || options.tocKinds.includes(section.kind));
  if (options.tableOfContents && tocSections.length > 0) {
    body.push(textParagraph(
      "Contents", "VersoContentsHeading",
      options.titlePage ? "<w:pageBreakBefore/>" : "",
    ));
    for (const { section, index } of tocSections) {
      const link =
        `<w:hyperlink w:anchor="_VersoToc${index}">` +
        `<w:r><w:t xml:space="preserve">${escapeXml(section.label)}</w:t></w:r>` +
        "</w:hyperlink>";
      body.push(paragraphXml(
        { headingLevel: null, runs: [] }, "VersoTocEntry", "", link,
      ));
    }
  }
  const breakKinds = new Set(options.pageBreakBeforeKinds ?? []);
  parsed.sections.forEach((section, index) => {
    const styleId = MAJOR_SECTION_KINDS.has(section.kind)
      ? "VersoSectionMajor"
      : "VersoSection";
    const frontMatter = Boolean(options.titlePage || options.tableOfContents);
    const pageBreak =
      (options.sectionPageBreaks && index > 0) ||
      (breakKinds.has(section.kind) && (index > 0 || frontMatter)) ||
      // Body never starts on the title/contents page itself.
      (index === 0 && frontMatter)
        ? "<w:pageBreakBefore/>"
        : "";
    // Bookmark target for the contents hyperlink (harmless without one).
    const heading =
      `<w:bookmarkStart w:id="${index}" w:name="_VersoToc${index}"/>` +
      runXml({ text: section.label, strong: false, em: false }) +
      `<w:bookmarkEnd w:id="${index}"/>`;
    body.push(paragraphXml(
      { headingLevel: null, runs: [] }, styleId, pageBreak, heading,
    ));
    for (const block of section.blocks) {
      // Editor heading levels 1-3 sit below the section heading.
      const style = block.headingLevel === null
        ? undefined
        : `Heading${block.headingLevel + 1}`;
      body.push(paragraphXml(block, style));
    }
  });
  // US Letter, 1-inch margins (twips: 1440 per inch).
  const sectPr =
    "<w:sectPr><w:pgSz w:w=\"12240\" w:h=\"15840\"/>" +
    "<w:pgMar w:top=\"1440\" w:right=\"1440\" w:bottom=\"1440\" " +
    "w:left=\"1440\" w:header=\"720\" w:footer=\"720\" w:gutter=\"0\"/></w:sectPr>";
  return XML_DECL +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/' +
    'wordprocessingml/2006/main"><w:body>' +
    body.join("") + sectPr + "</w:body></w:document>";
}

function stylesXml(): string {
  const style = (
    id: string, name: string, sizeHalfPoints: number,
    opts: { bold?: boolean; italic?: boolean; before?: number; after?: number;
            outline?: number; color?: string; basedOn?: string;
            keepNext?: boolean; smallCaps?: boolean; align?: string;
            letterSpacing?: number } = {},
  ) =>
    `<w:style w:type="paragraph" w:styleId="${id}">` +
    `<w:name w:val="${name}"/><w:basedOn w:val="${opts.basedOn ?? "Normal"}"/>` +
    `<w:pPr>${opts.keepNext ? "<w:keepNext/><w:keepLines/>" : ""}` +
    `<w:spacing w:before="${opts.before ?? 0}" ` +
    `w:after="${opts.after ?? 120}" w:line="276" w:lineRule="auto"/>` +
    (opts.align ? `<w:jc w:val="${opts.align}"/>` : "") +
    (opts.outline !== undefined
      ? `<w:outlineLvl w:val="${opts.outline}"/>`
      : "") +
    "</w:pPr><w:rPr>" +
    (opts.bold ? "<w:b/>" : "") + (opts.italic ? "<w:i/>" : "") +
    (opts.smallCaps ? "<w:smallCaps/>" : "") +
    // CT_RPr sequence: color precedes spacing (strict readers care).
    (opts.color ? `<w:color w:val="${opts.color}"/>` : "") +
    (opts.letterSpacing
      ? `<w:spacing w:val="${opts.letterSpacing}"/>`
      : "") +
    `<w:sz w:val="${sizeHalfPoints}"/><w:szCs w:val="${sizeHalfPoints}"/>` +
    "</w:rPr></w:style>";
  return XML_DECL +
    '<w:styles xmlns:w="http://schemas.openxmlformats.org/' +
    'wordprocessingml/2006/main">' +
    '<w:docDefaults><w:rPrDefault><w:rPr>' +
    '<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>' +
    '<w:sz w:val="22"/><w:szCs w:val="22"/>' +
    '<w:lang w:val="en-US"/></w:rPr></w:rPrDefault></w:docDefaults>' +
    '<w:style w:type="paragraph" w:default="1" w:styleId="Normal">' +
    '<w:name w:val="Normal"/><w:qFormat/></w:style>' +
    style("Title", "Title", 52, { bold: true, after: 240, outline: 0 }) +
    style("Heading1", "heading 1", 32, { bold: true, before: 360, after: 120, outline: 0, color: "1F3864", keepNext: true }) +
    style("Heading2", "heading 2", 28, { bold: true, before: 240, after: 80, outline: 1, color: "2E5596", keepNext: true }) +
    style("Heading3", "heading 3", 24, { bold: true, before: 200, after: 80, outline: 2, keepNext: true }) +
    style("Heading4", "heading 4", 22, { bold: true, italic: true, before: 160, after: 80, outline: 3, keepNext: true }) +
    // Section headings: distinct from editor headings so a writer can
    // restyle every verse/chapter label in Word in one place. Based on
    // Heading1 (navigation pane + outline), visually their own.
    style("VersoSection", "Verso Section", 28, { bold: true, before: 360, after: 120, outline: 0, color: "1F3864", basedOn: "Heading1", keepNext: true, smallCaps: true, letterSpacing: 20 }) +
    style("VersoSectionMajor", "Verso Section Major", 36, { bold: true, before: 480, after: 240, outline: 0, color: "1F3864", basedOn: "Heading1", keepNext: true, align: "center" }) +
    // Compile front matter (manuscript/songbook): title page + contents.
    style("VersoTitleSpacer", "Verso Title Spacer", 22, { after: 2880 }) +
    style("VersoTitlePageTitle", "Verso Title Page Title", 56, { bold: true, after: 240, align: "center" }) +
    style("VersoSubtitle", "Verso Subtitle", 28, { italic: true, after: 480, align: "center" }) +
    style("VersoAuthor", "Verso Author", 26, { before: 720, after: 120, align: "center", smallCaps: true, letterSpacing: 20 }) +
    style("VersoContentsHeading", "Verso Contents Heading", 36, { bold: true, before: 240, after: 240, color: "1F3864", keepNext: true }) +
    style("VersoTocEntry", "Verso Contents Entry", 24, { after: 80 }) +
    "</w:styles>";
}

function corePropsXml(
  doc: ExportDocumentInput, title: string, author?: string,
): string {
  const modified = exportModifiedIso(doc.updatedAt);
  return XML_DECL +
    '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/' +
    'package/2006/metadata/core-properties" ' +
    'xmlns:dc="http://purl.org/dc/elements/1.1/" ' +
    'xmlns:dcterms="http://purl.org/dc/terms/" ' +
    'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
    `<dc:title>${escapeXml(title)}</dc:title>` +
    `<dc:creator>${escapeXml(author?.trim() || "VersoPad")}</dc:creator>` +
    `<dcterms:modified xsi:type="dcterms:W3CDTF">${modified}</dcterms:modified>` +
    "</cp:coreProperties>";
}

const CONTENT_TYPES_XML = XML_DECL +
  '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
  '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
  '<Default Extension="xml" ContentType="application/xml"/>' +
  '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
  '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
  '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
  "</Types>";

const ROOT_RELS_XML = XML_DECL +
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
  '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
  "</Relationships>";

const DOCUMENT_RELS_XML = XML_DECL +
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
  "</Relationships>";

/** Generate a .docx file for a document. Deterministic for a given input. */
export function generateDocx(
  doc: ExportDocumentInput, options: DocxExportOptions = {},
): Uint8Array {
  const parsed = parseExportDocument(doc);
  return buildStoredZip([
    { name: "[Content_Types].xml", data: utf8Bytes(CONTENT_TYPES_XML) },
    { name: "_rels/.rels", data: utf8Bytes(ROOT_RELS_XML) },
    { name: "word/document.xml", data: utf8Bytes(documentXml(parsed, options)) },
    { name: "word/styles.xml", data: utf8Bytes(stylesXml()) },
    { name: "word/_rels/document.xml.rels", data: utf8Bytes(DOCUMENT_RELS_XML) },
    { name: "docProps/core.xml", data: utf8Bytes(corePropsXml(doc, parsed.title, options.author)) },
  ]);
}

/** DOCX bytes + MIME type + filename, ready for share/save wiring. */
export function docxFile(
  doc: ExportDocumentInput, options: DocxExportOptions = {},
): ExportFile {
  const parsed = parseExportDocument(doc);
  return {
    bytes: generateDocx(doc, options),
    mimeType: DOCX_MIME,
    filename: exportFilename(parsed.title, "docx"),
  };
}

