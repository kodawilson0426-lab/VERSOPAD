// VersoPad EPUB export (S7, M8) — original, dependency-free.
//
// An EPUB is a ZIP with strict rules: the first entry must be an
// uncompressed "mimetype" file containing exactly
// "application/epub+zip", followed by META-INF/container.xml pointing
// at an OPF package document. This generator emits EPUB 3 with a title
// page plus one XHTML file per section (so readers paginate and
// bookmark per verse/chapter), a nav document linking each section
// file, and a small original stylesheet, reusing the stored-method ZIP
// writer from docx.ts (stored entries satisfy the mimetype rule by
// construction).
//
// Trimmed scope (Jane rebalance 2026-12-28, phase 2): per-section files
// + nav entries shipped; still cut — cover image, embedded fonts,
// images. Those can slip to a later checkpoint without changing the
// API.

import {
  buildStoredZip,
  escapeXml,
  exportModifiedIso,
  exportFilename,
  parseExportDocument,
  utf8Bytes,
  type ExportBlock,
  type ExportDocumentInput,
  type ExportFile,
  type ExportRun,
  type ExportSection,
  type ParsedExportDocument,
} from "./docx";

export const EPUB_MIME = "application/epub+zip";

/** EPUB-only export options; all optional, defaults preserve phase 1. */
export interface EpubExportOptions {
  /** Author on the title page and in dc:creator. */
  author?: string;
  /** Subtitle under the title on the title page. */
  subtitle?: string;
  /**
   * Visible contents page in the spine (after the title page) linking
   * each listed section. The nav document always exists; this adds the
   * page readers land on when reading linearly (manuscript/songbook).
   */
  tableOfContents?: boolean;
  /** Section kinds listed in the contents page; default: every section. */
  tocKinds?: readonly string[];
  /**
   * Section kinds that must start a new page. Every section already
   * lives in its own XHTML file (readers break there); this adds an
   * explicit CSS break-before + epub:type so the intent survives
   * readers that merge spine items.
   */
  pageBreakBeforeKinds?: readonly string[];
}

const XML_DECL = '<?xml version="1.0" encoding="UTF-8"?>\n';

const CONTAINER_XML = XML_DECL +
  '<container version="1.0" ' +
  'xmlns="urn:oasis:names:tc:opendocument:xmlns:container">' +
  "<rootfiles>" +
  '<rootfile full-path="OEBPS/content.opf" ' +
  'media-type="application/oebps-package+xml"/>' +
  "</rootfiles></container>";

const STYLES_CSS = [
  "body { font-family: Georgia, 'Times New Roman', serif; line-height: 1.5; margin: 5%; }",
  "h1.title { font-size: 1.8em; line-height: 1.2; margin: 3em 0 1em 0; text-align: center; }",
  "section { margin: 0 0 1.5em 0; }",
  "h2.section-label { font-size: 1.3em; margin: 1.2em 0 0.6em 0; }",
  // pre-wrap: verse indentation and deliberate multiple spaces are
  // content in poetry/lyrics and must not collapse in the reader.
  "p { margin: 0 0 0.4em 0; white-space: pre-wrap; overflow-wrap: break-word; }",
  "p.empty { margin: 0; }",
  "h3, h4, h5 { margin: 1em 0 0.4em 0; line-height: 1.25; }",
  "p.subtitle { text-align: center; font-style: italic; font-size: 1.15em; }",
  "p.author { text-align: center; margin-top: 2em; letter-spacing: 0.08em; }",
  "nav.contents ol { line-height: 1.9; }",
  "section.page-break { break-before: page; page-break-before: always; }",
  "",
].join("\n");

function runXhtml(run: ExportRun): string {
  const inner = run.text.split("\n")
    .map((part) => escapeXml(part))
    .join("<br/>");
  if (inner === "") return "";
  if (run.strong && run.em) return `<strong><em>${inner}</em></strong>`;
  if (run.strong) return `<strong>${inner}</strong>`;
  if (run.em) return `<em>${inner}</em>`;
  return inner;
}

function blockXhtml(block: ExportBlock): string {
  const inner = block.runs.map(runXhtml).join("");
  if (block.headingLevel !== null) {
    // Editor levels 1-3 sit below the section <h2>.
    const tag = `h${block.headingLevel + 2}`;
    return `<${tag}>${inner}</${tag}>`;
  }
  if (inner === "") return '<p class="empty">&#160;</p>';
  return `<p>${inner}</p>`;
}

function sectionId(index: number): string {
  return `section-${index + 1}`;
}

/** Per-section content file name, zero-padded so spine order sorts. */
function sectionFilename(index: number): string {
  return `section-${String(index + 1).padStart(3, "0")}.xhtml`;
}

function xhtmlPage(title: string, body: string): string {
  return XML_DECL +
    '<html xmlns="http://www.w3.org/1999/xhtml" ' +
    'xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="en" lang="en">' +
    `<head><title>${escapeXml(title)}</title>` +
    '<link rel="stylesheet" type="text/css" href="styles.css"/></head>' +
    `<body>${body}</body></html>`;
}

function titleXhtml(
  parsed: ParsedExportDocument, options: EpubExportOptions,
): string {
  const subtitle = options.subtitle?.trim();
  const author = options.author?.trim();
  return xhtmlPage(
    parsed.title,
    `<section epub:type="titlepage"><h1 class="title">${escapeXml(parsed.title)}</h1>` +
    (subtitle ? `<p class="subtitle">${escapeXml(subtitle)}</p>` : "") +
    (author ? `<p class="author">${escapeXml(author)}</p>` : "") +
    "</section>",
  );
}

function tocEntries(
  parsed: ParsedExportDocument, options: EpubExportOptions,
): Array<{ section: ExportSection; index: number }> {
  return parsed.sections
    .map((section, index) => ({ section, index }))
    .filter(({ section }) =>
      !options.tocKinds || options.tocKinds.includes(section.kind));
}

function contentsXhtml(
  parsed: ParsedExportDocument, options: EpubExportOptions,
): string {
  const items = tocEntries(parsed, options).map(({ section, index }) =>
    `<li><a href="${sectionFilename(index)}#${sectionId(index)}">` +
    `${escapeXml(section.label)}</a></li>`,
  ).join("");
  return xhtmlPage(
    `${parsed.title} — Contents`,
    '<nav class="contents" epub:type="toc"><h1>Contents</h1><ol>' +
    items + "</ol></nav>",
  );
}

function sectionXhtml(
  parsed: ParsedExportDocument, section: ExportSection, index: number,
  options: EpubExportOptions,
): string {
  const pageBreak = options.pageBreakBeforeKinds?.includes(section.kind);
  const epubType = section.kind === "chapter"
    ? "chapter"
    : section.kind === "part"
      ? "part"
      : "bodymatter";
  return xhtmlPage(
    `${section.label} — ${parsed.title}`,
    `<section id="${sectionId(index)}" epub:type="${epubType}"` +
    (pageBreak ? ' class="page-break"' : "") + ">" +
    `<h2 class="section-label">${escapeXml(section.label)}</h2>` +
    section.blocks.map(blockXhtml).join("") +
    "</section>",
  );
}

function navXhtml(
  parsed: ParsedExportDocument, options: EpubExportOptions,
): string {
  const items = tocEntries(parsed, options).map(({ section, index: i }) =>
    `<li><a href="${sectionFilename(i)}#${sectionId(i)}">` +
    `${escapeXml(section.label)}</a></li>`,
  ).join("");
  return XML_DECL +
    '<html xmlns="http://www.w3.org/1999/xhtml" ' +
    'xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="en" lang="en">' +
    `<head><title>${escapeXml(parsed.title)} — Contents</title></head>` +
    '<body><nav epub:type="toc"><h1>Contents</h1><ol>' +
    items +
    "</ol></nav></body></html>";
}

function identifierFor(doc: ExportDocumentInput, title: string): string {
  // Prefer the document's own UUID so re-exports keep one identity.
  if (typeof doc.id === "string" &&
      /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/
        .test(doc.id)) {
    return `urn:uuid:${doc.id.toLowerCase()}`;
  }
  const slug = exportFilename(title, "").replace(/\.$/, "");
  return `urn:versopad:${slug}`;
}

function contentOpf(
  doc: ExportDocumentInput, parsed: ParsedExportDocument,
  options: EpubExportOptions,
): string {
  const hasContents = Boolean(options.tableOfContents) &&
    tocEntries(parsed, options).length > 0;
  const modified = exportModifiedIso(doc.updatedAt)
    .replace(/\.\d{3}Z$/, "Z");
  return XML_DECL +
    '<package xmlns="http://www.idpf.org/2007/opf" version="3.0" ' +
    'unique-identifier="bookid" xml:lang="en">' +
    '<metadata xmlns:dc="http://purl.org/dc/elements/1.1/">' +
    `<dc:identifier id="bookid">${escapeXml(identifierFor(doc, parsed.title))}</dc:identifier>` +
    `<dc:title>${escapeXml(parsed.title)}</dc:title>` +
    "<dc:language>en</dc:language>" +
    `<dc:creator>${escapeXml(options.author?.trim() || "VersoPad")}</dc:creator>` +
    `<meta property="dcterms:modified">${modified}</meta>` +
    "</metadata>" +
    "<manifest>" +
    '<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>' +
    '<item id="title" href="title.xhtml" media-type="application/xhtml+xml"/>' +
    (hasContents
      ? '<item id="contents" href="contents.xhtml" media-type="application/xhtml+xml"/>'
      : "") +
    parsed.sections.map((_, i) =>
      `<item id="${sectionId(i)}" href="${sectionFilename(i)}" ` +
      'media-type="application/xhtml+xml"/>',
    ).join("") +
    '<item id="styles" href="styles.css" media-type="text/css"/>' +
    "</manifest>" +
    '<spine><itemref idref="title"/>' +
    (hasContents ? '<itemref idref="contents"/>' : "") +
    parsed.sections.map((_, i) => `<itemref idref="${sectionId(i)}"/>`).join("") +
    "</spine>" +
    "</package>";
}

/**
 * Generate an EPUB 3 file for a document. The "mimetype" entry is first
 * and stored uncompressed, as the spec requires.
 */
export function generateEpub(
  doc: ExportDocumentInput, options: EpubExportOptions = {},
): Uint8Array {
  const parsed = parseExportDocument(doc);
  const hasContents = Boolean(options.tableOfContents) &&
    tocEntries(parsed, options).length > 0;
  return buildStoredZip([
    { name: "mimetype", data: utf8Bytes(EPUB_MIME) },
    { name: "META-INF/container.xml", data: utf8Bytes(CONTAINER_XML) },
    { name: "OEBPS/content.opf", data: utf8Bytes(contentOpf(doc, parsed, options)) },
    { name: "OEBPS/nav.xhtml", data: utf8Bytes(navXhtml(parsed, options)) },
    { name: "OEBPS/title.xhtml", data: utf8Bytes(titleXhtml(parsed, options)) },
    ...(hasContents
      ? [{ name: "OEBPS/contents.xhtml",
           data: utf8Bytes(contentsXhtml(parsed, options)) }]
      : []),
    ...parsed.sections.map((section, i) => ({
      name: `OEBPS/${sectionFilename(i)}`,
      data: utf8Bytes(sectionXhtml(parsed, section, i, options)),
    })),
    { name: "OEBPS/styles.css", data: utf8Bytes(STYLES_CSS) },
  ]);
}

/** EPUB bytes + MIME type + filename, ready for share/save wiring. */
export function epubFile(
  doc: ExportDocumentInput, options: EpubExportOptions = {},
): ExportFile {
  const parsed = parseExportDocument(doc);
  return {
    bytes: generateEpub(doc, options),
    mimeType: EPUB_MIME,
    filename: exportFilename(parsed.title, "epub"),
  };
}
