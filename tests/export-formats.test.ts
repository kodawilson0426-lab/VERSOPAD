// Tests for S7 binary export formats: DOCX / PDF / EPUB generators.
// Original generators, so tests parse the containers back by hand:
// stored-entry ZIP reader for DOCX/EPUB, byte checks for PDF.
import { describe, expect, it } from "vitest";
import { crc32, docxFile, generateDocx, DOCX_MIME } from "../src/export/docx";
import { generatePdf, pdfFile, PDF_MIME } from "../src/export/pdf";
import { epubFile, generateEpub, EPUB_MIME } from "../src/export/epub";
import type { VersoDocument } from "../src/contract";

type Json = Record<string, unknown>;

function textNode(text: string, marks?: string[]): Json {
  return marks
    ? { type: "text", text, marks: marks.map((type) => ({ type })) }
    : { type: "text", text };
}
function para(...inline: Json[]): Json {
  return inline.length > 0
    ? { type: "paragraph", content: inline }
    : { type: "paragraph" };
}
function section(id: string, kind: string, label: string, blocks: Json[]): Json {
  return { type: "section", attrs: { id, kind, label }, content: blocks };
}

function makeDoc(overrides: Partial<VersoDocument> = {}): VersoDocument {
  const body = {
    type: "doc",
    content: [
      section("s1", "verse", "Verse 1", [
        para(textNode("write all day, "), textNode("everyday", ["strong"])),
        para(textNode("soft", ["em"]), textNode(" and "),
          textNode("loud", ["strong", "em"])),
        para(),
        para(textNode('fish & chips <tag> "quoted"')),
      ]),
      section("s2", "chorus", "Big Singalong", [
        { type: "heading", attrs: { level: 2 }, content: [textNode("Sing it")] },
        para(textNode("push and push")),
      ]),
      section("s3", "chapter", "Chapter One", [
        para(textNode("It began in winter.")),
      ]),
    ],
  };
  return {
    schemaVersion: 1,
    id: "123e4567-e89b-12d3-a456-426614174000",
    title: "My Song!",
    bodyJson: JSON.stringify(body),
    bodyText: "write all day, everyday\nsoft and loud\n\nfish & chips",
    createdAt: 0,
    updatedAt: Date.UTC(2026, 11, 28, 15, 0, 0),
    docType: "song",
    metadata: {},
    ...overrides,
  };
}

// --- Stored-entry ZIP reader (test-only, independent of the writer) ---
interface ZipEntry { name: string; method: number; crc: number; data: Uint8Array }

function readStoredZip(bytes: Uint8Array): ZipEntry[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder();
  const entries: ZipEntry[] = [];
  let pos = 0;
  while (pos + 4 <= bytes.length && view.getUint32(pos, true) === 0x04034b50) {
    const method = view.getUint16(pos + 8, true);
    const crc = view.getUint32(pos + 14, true);
    const size = view.getUint32(pos + 18, true);
    const nameLen = view.getUint16(pos + 26, true);
    const extraLen = view.getUint16(pos + 28, true);
    const name = decoder.decode(bytes.subarray(pos + 30, pos + 30 + nameLen));
    const dataStart = pos + 30 + nameLen + extraLen;
    entries.push({ name, method, crc, data: bytes.subarray(dataStart, dataStart + size) });
    pos = dataStart + size;
  }
  // Central directory + end record must follow the local entries.
  expect(view.getUint32(pos, true)).toBe(0x02014b50);
  const eocd = bytes.length - 22;
  expect(view.getUint32(eocd, true)).toBe(0x06054b50);
  expect(view.getUint16(eocd + 10, true)).toBe(entries.length);
  expect(view.getUint32(eocd + 16, true)).toBe(pos); // central dir offset
  for (const entry of entries) {
    expect(entry.method).toBe(0); // stored
    expect(crc32(entry.data)).toBe(entry.crc);
  }
  return entries;
}

function entryText(entries: ZipEntry[], name: string): string {
  const entry = entries.find((e) => e.name === name);
  expect(entry, `missing zip entry ${name}`).toBeDefined();
  return new TextDecoder().decode(entry!.data);
}

describe("crc32", () => {
  it("matches the standard check value", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
    expect(crc32(new Uint8Array(0))).toBe(0);
  });
});

describe("DOCX export", () => {
  it("produces a valid stored ZIP with the OOXML parts", () => {
    const bytes = generateDocx(makeDoc());
    expect(bytes[0]).toBe(0x50); // P
    expect(bytes[1]).toBe(0x4b); // K
    const entries = readStoredZip(bytes);
    expect(entries.map((e) => e.name)).toEqual([
      "[Content_Types].xml",
      "_rels/.rels",
      "word/document.xml",
      "word/styles.xml",
      "word/_rels/document.xml.rels",
      "docProps/core.xml",
    ]);
    expect(entryText(entries, "[Content_Types].xml"))
      .toContain("wordprocessingml.document.main+xml");
  });

  it("writes title, sections, paragraphs, bold and italic", () => {
    const entries = readStoredZip(generateDocx(makeDoc()));
    const xml = entryText(entries, "word/document.xml");
    expect(xml).toContain('<w:pStyle w:val="Title"/>');
    expect(xml).toContain("My Song!");
    // Verse/chorus labels use the section style; chapter is major.
    expect(xml).toContain('<w:pStyle w:val="VersoSection"/>');
    expect(xml).toContain('<w:pStyle w:val="VersoSectionMajor"/>');
    expect(xml).toContain("Verse 1");
    expect(xml).toContain("Big Singalong");
    expect(xml).toContain("Chapter One"); // v3 section kind passes through
    expect(xml).toContain("<w:b/>");
    expect(xml).toContain("everyday");
    expect(xml).toContain("<w:i/>");
    expect(xml).toContain("soft");
    // Editor heading level 2 -> Heading3 style (below section Heading1).
    expect(xml).toContain('<w:pStyle w:val="Heading3"/>');
    expect(xml).toContain("Sing it");
    const styles = entryText(entries, "word/styles.xml");
    expect(styles).toContain('w:styleId="Heading1"');
    expect(styles).toContain('w:styleId="VersoSection"');
    expect(styles).toContain('w:styleId="VersoSectionMajor"');
    expect(styles).toContain("<w:smallCaps/>");
    expect(styles).toContain("<w:keepNext/>");
    expect(entryText(entries, "docProps/core.xml")).toContain("<dc:title>My Song!</dc:title>");
  });

  it("escapes XML-special characters in lyrics", () => {
    const xml = entryText(readStoredZip(generateDocx(makeDoc())), "word/document.xml");
    expect(xml).toContain("fish &amp; chips &lt;tag&gt; &quot;quoted&quot;");
    expect(xml).not.toContain("<tag>");
  });

  it("is deterministic and reports mime/filename", () => {
    const doc = makeDoc();
    expect(generateDocx(doc)).toEqual(generateDocx(doc));
    const file = docxFile(doc);
    expect(file.mimeType).toBe(DOCX_MIME);
    expect(file.filename).toBe("My-Song.docx");
    expect(file.bytes.length).toBeGreaterThan(0);
  });

  it("falls back to bodyText when bodyJson is corrupt, never throws", () => {
    const doc = makeDoc({ bodyJson: "{not json", bodyText: "line one\nline two" });
    const xml = entryText(readStoredZip(generateDocx(doc)), "word/document.xml");
    expect(xml).toContain("line one");
    expect(xml).toContain("line two");
  });

  it("page-break option starts each later section on a new page", () => {
    const count = (xml: string) =>
      xml.split("<w:pageBreakBefore/>").length - 1;
    const plain = entryText(
      readStoredZip(generateDocx(makeDoc())), "word/document.xml");
    expect(count(plain)).toBe(0);
    // 3 sections -> breaks before sections 2 and 3, never before the first.
    const broken = entryText(
      readStoredZip(generateDocx(makeDoc(), { sectionPageBreaks: true })),
      "word/document.xml");
    expect(count(broken)).toBe(2);
    // docxFile forwards the option.
    expect(docxFile(makeDoc(), { sectionPageBreaks: true }).bytes)
      .toEqual(generateDocx(makeDoc(), { sectionPageBreaks: true }));
    expect(generateDocx(makeDoc(), { sectionPageBreaks: true }))
      .not.toEqual(generateDocx(makeDoc()));
    // Single-section document: nothing to break before.
    const single = makeDoc({
      bodyJson: JSON.stringify({
        type: "doc",
        content: [section("s", "chapter", "Only Chapter",
          [para(textNode("alone"))])],
      }),
    });
    const singleXml = entryText(
      readStoredZip(generateDocx(single, { sectionPageBreaks: true })),
      "word/document.xml");
    expect(count(singleXml)).toBe(0);
    expect(singleXml).toContain('<w:pStyle w:val="VersoSectionMajor"/>');
  });

  it("exports an empty document", () => {
    const doc = makeDoc({ title: "", bodyJson: '{"type":"doc","content":[]}', bodyText: "" });
    const xml = entryText(readStoredZip(generateDocx(doc)), "word/document.xml");
    expect(xml).toContain("Untitled");
    expect(docxFile(doc).filename).toBe("Untitled.docx");
  });
});

describe("PDF export", () => {
  const latin1 = (bytes: Uint8Array) =>
    Array.from(bytes, (b) => String.fromCharCode(b)).join("");

  it("produces a PDF 1.4 file with a byte-exact xref table", () => {
    const bytes = generatePdf(makeDoc());
    const text = latin1(bytes);
    expect(text.startsWith("%PDF-1.4\n")).toBe(true);
    expect(text.trimEnd().endsWith("%%EOF")).toBe(true);
    // Every xref offset must point at its "N 0 obj" header.
    const xrefAt = text.indexOf("\nxref\n") + 1;
    const lines = text.slice(xrefAt).split("\n");
    const count = Number(lines[1].split(" ")[1]);
    expect(count).toBeGreaterThan(2);
    for (let n = 1; n < count; n++) {
      const offset = Number(lines[2 + n].slice(0, 10));
      expect(text.slice(offset, offset + `${n} 0 obj`.length)).toBe(`${n} 0 obj`);
    }
    const startxref = Number(/startxref\n(\d+)/.exec(text)![1]);
    expect(startxref).toBe(xrefAt);
  });

  it("contains title, sections, lyrics and bold/italic fonts", () => {
    const text = latin1(generatePdf(makeDoc()));
    expect(text).toContain("(My Song!)");
    expect(text).toContain("(Verse 1)");
    expect(text).toContain("(Big Singalong)");
    expect(text).toContain("everyday");
    expect(text).toContain("/Helvetica-Bold");
    expect(text).toContain("/Helvetica-Oblique");
    expect(text).toContain("/Helvetica-BoldOblique");
    // 3 sections -> TOC page + 1 content page.
    expect(text).toContain("/Count 2");
    expect(text).toContain("(Contents)");
    // Info title is UTF-16BE hex (PDFDocEncoding would mangle dashes).
    expect(text).toContain(
      "/Title <FEFF004D007900200053006F006E00670021>");
  });

  it("escapes parentheses/backslashes and maps curly punctuation", () => {
    const doc = makeDoc({
      title: "Test (live) \\ cut",
      bodyJson: JSON.stringify({
        type: "doc",
        content: [section("s", "verse", "Verse 1", [
          para(textNode("it\u2019s a \u2014 dash\u2026")),
        ])],
      }),
    });
    const bytes = generatePdf(doc);
    const text = latin1(bytes);
    expect(text).toContain("(Test \\(live\\) \\\\ cut)");
    expect(bytes).toContain(0x92); // WinAnsi right single quote
    expect(bytes).toContain(0x97); // WinAnsi em dash
    expect(bytes).toContain(0x85); // WinAnsi ellipsis
  });

  it("paginates long documents and numbers the pages", () => {
    const blocks = Array.from({ length: 120 }, (_, i) =>
      para(textNode(`line ${i} of the long song that keeps going on`)));
    const doc = makeDoc({
      bodyJson: JSON.stringify({
        type: "doc",
        content: [section("s", "verse", "Verse 1", blocks)],
      }),
    });
    const text = latin1(generatePdf(doc));
    const count = Number(/\/Count (\d+)/.exec(text)![1]);
    expect(count).toBeGreaterThan(1);
    expect(text).toContain(`(1 / ${count})`);
    expect(text).toContain("line 119");
  });

  it("wraps long lines instead of overflowing the page", () => {
    const longLine = "word ".repeat(60).trim();
    const doc = makeDoc({
      bodyJson: JSON.stringify({
        type: "doc",
        content: [section("s", "verse", "Verse 1", [para(textNode(longLine))])],
      }),
    });
    const text = latin1(generatePdf(doc));
    // The full unwrapped line must not appear as one Tj string.
    expect(text).not.toContain(`(${longLine})`);
    expect(text.match(/\(word/g)!.length).toBeGreaterThan(1);
  });

  it("adds a TOC page with footer-matching page numbers", () => {
    const text = latin1(generatePdf(makeDoc()));
    // All content fits on the page after the TOC, so every entry cites 2.
    expect(text).toMatch(/\(Verse 1 \.+ 2\)/);
    expect(text).toMatch(/\(Big Singalong \.+ 2\)/);
    expect(text).toMatch(/\(Chapter One \.+ 2\)/);
    expect(text).toContain("(1 / 2)"); // TOC page footer
    expect(text).toContain("(2 / 2)"); // content page footer
    // TOC comes before the content it lists.
    expect(text.indexOf("(Contents)")).toBeLessThan(text.indexOf("(My Song!)"));
  });

  it("cites the real page when a later section starts pages in", () => {
    const blocks = Array.from({ length: 120 }, (_, i) =>
      para(textNode(`line ${i} of the long first part keeps going`)));
    const doc = makeDoc({
      bodyJson: JSON.stringify({
        type: "doc",
        content: [
          section("a", "chapter", "First Part", blocks),
          section("b", "chapter", "Second Part",
            [para(textNode("the end"))]),
        ],
      }),
    });
    const text = latin1(generatePdf(doc));
    const total = Number(/\/Count (\d+)/.exec(text)![1]);
    const cited = Number(/\(Second Part \.+ (\d+)\)/.exec(text)![1]);
    expect(cited).toBeGreaterThan(2);
    expect(cited).toBeLessThanOrEqual(total);
    // The cited page's footer exists, and Second Part is on the last page.
    expect(text).toContain(`(${cited} / ${total})`);
    expect(cited).toBe(total);
    expect(text).toMatch(/\(First Part \.+ 2\)/);
  });

  it("omits the TOC for single-section docs and when disabled", () => {
    const single = makeDoc({
      bodyJson: JSON.stringify({
        type: "doc",
        content: [section("s", "verse", "Verse 1",
          [para(textNode("only section"))])],
      }),
    });
    const singleText = latin1(generatePdf(single));
    expect(singleText).not.toContain("(Contents)");
    expect(singleText).toContain("/Count 1");
    const disabled = latin1(generatePdf(makeDoc(), { tableOfContents: false }));
    expect(disabled).not.toContain("(Contents)");
    expect(disabled).toContain("/Count 1");
    expect(pdfFile(makeDoc(), { tableOfContents: false }).bytes)
      .toEqual(generatePdf(makeDoc(), { tableOfContents: false }));
  });

  it("is deterministic and reports mime/filename", () => {
    const doc = makeDoc();
    expect(generatePdf(doc)).toEqual(generatePdf(doc));
    const file = pdfFile(doc);
    expect(file.mimeType).toBe(PDF_MIME);
    expect(file.filename).toBe("My-Song.pdf");
  });
});

describe("EPUB export", () => {
  it("puts an uncompressed mimetype entry first, per spec", () => {
    const entries = readStoredZip(generateEpub(makeDoc()));
    expect(entries[0].name).toBe("mimetype");
    expect(entries[0].method).toBe(0);
    expect(new TextDecoder().decode(entries[0].data)).toBe("application/epub+zip");
    expect(entries.map((e) => e.name)).toEqual([
      "mimetype",
      "META-INF/container.xml",
      "OEBPS/content.opf",
      "OEBPS/nav.xhtml",
      "OEBPS/title.xhtml",
      "OEBPS/section-001.xhtml",
      "OEBPS/section-002.xhtml",
      "OEBPS/section-003.xhtml",
      "OEBPS/styles.css",
    ]);
  });

  it("writes container, OPF metadata, nav and content", () => {
    const entries = readStoredZip(generateEpub(makeDoc()));
    expect(entryText(entries, "META-INF/container.xml"))
      .toContain('full-path="OEBPS/content.opf"');
    const opf = entryText(entries, "OEBPS/content.opf");
    expect(opf).toContain("<dc:title>My Song!</dc:title>");
    expect(opf).toContain("urn:uuid:123e4567-e89b-12d3-a456-426614174000");
    expect(opf).toContain('properties="nav"');
    const nav = entryText(entries, "OEBPS/nav.xhtml");
    expect(nav).toContain("Verse 1");
    expect(nav).toContain('href="section-001.xhtml#section-1"');
    expect(nav).toContain('href="section-002.xhtml#section-2"');
    expect(nav).toContain('href="section-003.xhtml#section-3"');
    // Manifest + spine list title then sections in reading order.
    expect(opf).toContain('<item id="section-2" href="section-002.xhtml"');
    expect(opf).toContain(
      '<spine><itemref idref="title"/><itemref idref="section-1"/>' +
      '<itemref idref="section-2"/><itemref idref="section-3"/></spine>');
    const title = entryText(entries, "OEBPS/title.xhtml");
    expect(title).toContain('<h1 class="title">My Song!</h1>');
    expect(title).not.toContain("everyday");
    const first = entryText(entries, "OEBPS/section-001.xhtml");
    expect(first).toContain("<strong>everyday</strong>");
    expect(first).toContain("<em>soft</em>");
    expect(first).toContain("<strong><em>loud</em></strong>");
    expect(first).toContain("fish &amp; chips &lt;tag&gt;");
    expect(first).not.toContain("push and push"); // other section's file
    const second = entryText(entries, "OEBPS/section-002.xhtml");
    expect(second).toContain("Big Singalong");
    expect(second).toContain("push and push");
    const third = entryText(entries, "OEBPS/section-003.xhtml");
    expect(third).toContain("Chapter One");
    expect(third).toContain("It began in winter.");
  });

  it("one section still gets title + one section file; names pad past 9", () => {
    const single = makeDoc({
      bodyJson: JSON.stringify({
        type: "doc",
        content: [section("s", "verse", "Verse 1",
          [para(textNode("only"))])],
      }),
    });
    expect(readStoredZip(generateEpub(single)).map((e) => e.name)).toEqual([
      "mimetype",
      "META-INF/container.xml",
      "OEBPS/content.opf",
      "OEBPS/nav.xhtml",
      "OEBPS/title.xhtml",
      "OEBPS/section-001.xhtml",
      "OEBPS/styles.css",
    ]);
    const many = makeDoc({
      bodyJson: JSON.stringify({
        type: "doc",
        content: Array.from({ length: 12 }, (_, i) =>
          section(`s${i}`, "verse", `Verse ${i + 1}`,
            [para(textNode(`words ${i + 1}`))])),
      }),
    });
    const entries = readStoredZip(generateEpub(many));
    expect(entries.map((e) => e.name)).toContain("OEBPS/section-012.xhtml");
    expect(entryText(entries, "OEBPS/nav.xhtml"))
      .toContain('href="section-012.xhtml#section-12"');
    expect(entryText(entries, "OEBPS/section-012.xhtml"))
      .toContain("words 12");
  });

  it("is deterministic and reports mime/filename", () => {
    const doc = makeDoc();
    expect(generateEpub(doc)).toEqual(generateEpub(doc));
    const file = epubFile(doc);
    expect(file.mimeType).toBe(EPUB_MIME);
    expect(file.filename).toBe("My-Song.epub");
  });
});

/* ------------------------------------------------------------------ */
/* G6 fidelity round-trips: parse the generated bytes back with        */
/* independent readers and assert structure, order, and content.       */
/* ------------------------------------------------------------------ */

function unescapeXml(text: string): string {
  return text
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/** Minimal XML well-formedness check: balanced tags, quoted attrs. */
function expectWellFormedXml(xml: string, part: string): void {
  const stack: string[] = [];
  const tagPattern = /<(\?xml[^>]*\?|!--[\s\S]*?--|\/?[A-Za-z_][\w:.-]*(?:\s+[\w:.-]+="[^"]*")*\s*\/?)>/g;
  let match: RegExpExecArray | null;
  let sawRoot = false;
  while ((match = tagPattern.exec(xml)) !== null) {
    const inner = match[1];
    if (inner.startsWith("?") || inner.startsWith("!")) continue;
    if (inner.startsWith("/")) {
      expect(stack.pop(), `${part}: closing ${inner}`).toBe(inner.slice(1));
    } else if (inner.endsWith("/")) {
      sawRoot = true;
    } else {
      sawRoot = true;
      stack.push(inner.split(/\s/)[0]);
    }
  }
  expect(sawRoot, `${part}: has a root element`).toBe(true);
  expect(stack, `${part}: all tags closed`).toEqual([]);
  // No raw ampersands outside entities in text/attributes.
  expect(xml.replace(/&(amp|lt|gt|quot|apos|#\d+);/g, ""), part)
    .not.toContain("&");
}

interface DocxParagraph { style: string | null; text: string }

function docxParagraphs(bytes: Uint8Array): DocxParagraph[] {
  const xml = entryText(readStoredZip(bytes), "word/document.xml");
  const paragraphs: DocxParagraph[] = [];
  for (const match of xml.matchAll(/<w:p>([\s\S]*?)<\/w:p>/g)) {
    const inner = match[1];
    const style = /<w:pStyle w:val="([^"]+)"/.exec(inner)?.[1] ?? null;
    const text = [...inner.matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>|<w:br\/>/g)]
      .map((part) => part[1] === undefined ? "\n" : unescapeXml(part[1]))
      .join("");
    paragraphs.push({ style, text });
  }
  return paragraphs;
}

const WINANSI_REVERSE: Record<number, string> = {
  0x80: "€", 0x82: "‚", 0x83: "ƒ", 0x84: "„", 0x85: "…",
  0x86: "†", 0x87: "‡", 0x88: "ˆ", 0x89: "‰", 0x8a: "Š",
  0x8b: "‹", 0x8c: "Œ", 0x8e: "Ž", 0x91: "‘", 0x92: "’",
  0x93: "“", 0x94: "”", 0x95: "•", 0x96: "–", 0x97: "—",
  0x98: "˜", 0x99: "™", 0x9a: "š", 0x9b: "›", 0x9c: "œ",
  0x9e: "ž", 0x9f: "Ÿ",
};

/**
 * Extract Tj strings in file order (= page order), unescaping PDF
 * literal strings and decoding WinAnsi bytes back to Unicode.
 */
function pdfExtractedText(bytes: Uint8Array): string[] {
  const latin1 = Array.from(bytes, (b) => String.fromCharCode(b)).join("");
  const out: string[] = [];
  for (const match of latin1.matchAll(/\(((?:\\.|[^\\()])*)\) Tj/g)) {
    const raw = match[1].replace(/\\([()\\])/g, "$1");
    out.push([...raw].map((ch) => {
      const code = ch.charCodeAt(0);
      return WINANSI_REVERSE[code] ?? ch;
    }).join(""));
  }
  return out;
}

function unicodeDoc(): VersoDocument {
  return makeDoc({
    title: "Café — 東京 🎤",
    bodyJson: JSON.stringify({
      type: "doc",
      content: [
        section("u1", "verse", "Verse 1 — café", [
          para(textNode("naïve résumé “quotes” 🎤 مرحبا שלום é")),
          { type: "heading", attrs: { level: 1 },
            content: [textNode("Ünïcodé heading")] },
          para(textNode("    indented   spaced   out")),
        ]),
        section("u2", "hook", "Hook", [para(textNode("second section"))]),
      ],
    }),
    bodyText: "naïve résumé",
  });
}

describe("G6 DOCX fidelity", () => {
  it("round-trips paragraph order, styles, headings, and unicode", () => {
    const bytes = generateDocx(unicodeDoc());
    const entries = readStoredZip(bytes);
    for (const entry of entries) {
      expectWellFormedXml(new TextDecoder().decode(entry.data), entry.name);
    }
    expect(docxParagraphs(bytes)).toEqual([
      { style: "Title", text: "Café — 東京 🎤" },
      { style: "VersoSection", text: "Verse 1 — café" },
      { style: null, text: "naïve résumé “quotes” 🎤 مرحبا שלום é" },
      { style: "Heading2", text: "Ünïcodé heading" },
      { style: null, text: "    indented   spaced   out" },
      { style: "VersoSection", text: "Hook" },
      { style: null, text: "second section" },
    ]);
    // Every referenced style is defined; every part is declared.
    const styles = entryText(entries, "word/styles.xml");
    for (const style of ["Title", "VersoSection", "Heading2"]) {
      expect(styles).toContain(`w:styleId="${style}"`);
    }
    const contentTypes = entryText(entries, "[Content_Types].xml");
    for (const part of ["word/document.xml", "word/styles.xml",
                        "docProps/core.xml"]) {
      expect(contentTypes).toContain(`PartName="/${part}"`);
      expect(entries.map((e) => e.name)).toContain(part);
    }
    // CT_RPr element order: color precedes spacing in style runs.
    const sectionStyle = /VersoSection"[\s\S]*?<\/w:style>/.exec(styles)![0];
    const runProps = sectionStyle.slice(sectionStyle.indexOf("<w:rPr>"));
    expect(runProps.indexOf("<w:color"))
      .toBeLessThan(runProps.indexOf("<w:spacing"));
  });

  it("empty and corrupt-date documents export cleanly", () => {
    const empty = makeDoc({
      title: "", bodyJson: '{"type":"doc","content":[]}', bodyText: "",
      updatedAt: 1e20,
    });
    expect(docxParagraphs(generateDocx(empty))[0])
      .toEqual({ style: "Title", text: "Untitled" });
    const core = entryText(
      readStoredZip(generateDocx(empty)), "docProps/core.xml");
    expect(core).toContain("1980-01-01T00:00:00.000Z");
    expect(core).not.toContain("NaN");
    for (const bad of [Number.NaN, -5, Number.POSITIVE_INFINITY]) {
      expect(() => generateDocx(makeDoc({ updatedAt: bad }))).not.toThrow();
      expect(() => generateEpub(makeDoc({ updatedAt: bad }))).not.toThrow();
      expect(() => generatePdf(makeDoc({ updatedAt: bad }))).not.toThrow();
    }
  });

  it("huge document: 200 sections keep order end to end", () => {
    const doc = makeDoc({
      bodyJson: JSON.stringify({
        type: "doc",
        content: Array.from({ length: 200 }, (_, i) =>
          section(`s${i}`, "chapter", `Chapter ${i + 1}`,
            Array.from({ length: 25 }, (_, j) =>
              para(textNode(`chapter ${i + 1} line ${j + 1}`))))),
      }),
    });
    const started = performance.now();
    const paragraphs = docxParagraphs(generateDocx(doc));
    console.log(
      `docx huge (200 sections/5000 lines): ${(performance.now() - started).toFixed(0)}ms`);
    expect(paragraphs).toHaveLength(1 + 200 * 26);
    expect(paragraphs[1]).toEqual(
      { style: "VersoSectionMajor", text: "Chapter 1" });
    expect(paragraphs[paragraphs.length - 1].text)
      .toBe("chapter 200 line 25");
  });

  it("deeply nested corrupt bodyJson exports via fallback, no crash", () => {
    let inner = '{"type":"text","text":"deep"}';
    for (let i = 0; i < 20000; i++) {
      inner = `{"type":"wrapper","content":[${inner}]}`;
    }
    const bodyJson = `{"type":"doc","content":[{"type":"section",` +
      `"attrs":{"id":"s","kind":"verse","label":"Verse 1"},"content":` +
      `[{"type":"paragraph","content":[${inner}]}]}]}`;
    const paragraphs = docxParagraphs(
      generateDocx(makeDoc({ bodyJson, bodyText: "fallback words" })));
    const allText = paragraphs.map((p) => p.text).join("\n");
    // Iterative inline walk recovers the text itself.
    expect(allText).toContain("deep");
  });
});

describe("G6 EPUB fidelity", () => {
  it("manifest, spine, and nav agree; unicode survives per section", () => {
    const entries = readStoredZip(generateEpub(unicodeDoc()));
    const names = entries.map((e) => e.name);
    for (const entry of entries) {
      if (/\.(xml|xhtml|opf)$/.test(entry.name)) {
        expectWellFormedXml(new TextDecoder().decode(entry.data), entry.name);
      }
    }
    const opf = entryText(entries, "OEBPS/content.opf");
    const manifest = [...opf.matchAll(/<item id="([^"]+)" href="([^"]+)"/g)]
      .map((m) => ({ id: m[1], href: m[2] }));
    for (const item of manifest) {
      expect(names, `manifest href ${item.href}`).toContain(`OEBPS/${item.href}`);
    }
    const spine = [...opf.matchAll(/<itemref idref="([^"]+)"/g)]
      .map((m) => m[1]);
    expect(spine).toEqual(["title", "section-1", "section-2"]);
    for (const idref of spine) {
      expect(manifest.map((item) => item.id)).toContain(idref);
    }
    const nav = entryText(entries, "OEBPS/nav.xhtml");
    for (const href of [...nav.matchAll(/href="([^"#]+)#[^"]+"/g)]
      .map((m) => m[1])) {
      expect(names).toContain(`OEBPS/${href}`);
    }
    expect(entryText(entries, "OEBPS/title.xhtml"))
      .toContain("Café — 東京 🎤");
    const first = entryText(entries, "OEBPS/section-001.xhtml");
    expect(first).toContain("naïve résumé “quotes” 🎤 مرحبا שלום");
    expect(first).toContain("<h3>Ünïcodé heading</h3>");
    expect(first).toContain("    indented   spaced   out");
    // Verse whitespace must not collapse in readers.
    expect(entryText(entries, "OEBPS/styles.css"))
      .toContain("white-space: pre-wrap");
    expect(entryText(entries, "OEBPS/section-002.xhtml"))
      .toContain("second section");
    expect(opf).not.toContain("NaN");
  });

  it("empty document and 150-section book stay structurally sound", () => {
    const empty = readStoredZip(generateEpub(makeDoc({
      title: "", bodyJson: '{"type":"doc","content":[]}', bodyText: "",
      updatedAt: 1e20,
    })));
    expect(entryText(empty, "OEBPS/content.opf"))
      .toContain("1980-01-01T00:00:00Z");
    const many = makeDoc({
      bodyJson: JSON.stringify({
        type: "doc",
        content: Array.from({ length: 150 }, (_, i) =>
          section(`s${i}`, "chapter", `Chapter ${i + 1}`,
            [para(textNode(`body of chapter ${i + 1}`))])),
      }),
    });
    const started = performance.now();
    const entries = readStoredZip(generateEpub(many));
    console.log(
      `epub huge (150 sections): ${(performance.now() - started).toFixed(0)}ms`);
    expect(entries).toHaveLength(150 + 6);
    expect(entryText(entries, "OEBPS/section-150.xhtml"))
      .toContain("body of chapter 150");
    const opf = entryText(entries, "OEBPS/content.opf");
    expect([...opf.matchAll(/<itemref /g)]).toHaveLength(151);
  });
});

describe("G6 PDF fidelity", () => {
  it("extracted text preserves order, indentation, and spacing", () => {
    const extracted = pdfExtractedText(generatePdf(unicodeDoc()));
    const joined = extracted.join("\n");
    const order = ["Contents", "Café — ?? ?", "Verse 1 — café",
      "naïve résumé “quotes” ?",
      "Ünïcodé heading", "indented   spaced   out",
      "Hook", "second section"];
    let cursor = -1;
    for (const needle of order) {
      const at = joined.indexOf(needle, cursor + 1);
      expect(at, `extracted order: ${needle}`).toBeGreaterThan(cursor);
      cursor = at;
    }
    // Indentation is a real x offset (past the 72pt margin), and
    // internal multiple spaces survive inside the Tj string.
    const latin1 = Array.from(generatePdf(unicodeDoc()),
      (b) => String.fromCharCode(b)).join("");
    const indentedAt = /BT \/F1 11 Tf ([\d.]+) [\d.]+ Td \(indented/
      .exec(latin1);
    expect(indentedAt).not.toBeNull();
    expect(Number(indentedAt![1])).toBeGreaterThan(72);
    // Documented WinAnsi limit: CJK/emoji/RTL extract as "?", never
    // as corrupt bytes; Latin-1 + curly punctuation extract exactly.
    expect(joined).toContain("Café");
    expect(joined).not.toContain("NaN");
  });

  it("stream lengths and page count are exact; empty doc is one page", () => {
    const bytes = generatePdf(makeDoc());
    const latin1 = Array.from(bytes, (b) => String.fromCharCode(b)).join("");
    for (const match of latin1.matchAll(/<< \/Length (\d+) >>\nstream\n/g)) {
      const declared = Number(match[1]);
      const streamStart = match.index! + match[0].length;
      expect(latin1.slice(streamStart + declared,
        streamStart + declared + 9)).toBe("endstream");
    }
    const empty = generatePdf(makeDoc({
      title: "", bodyJson: '{"type":"doc","content":[]}', bodyText: "",
      updatedAt: 1e20,
    }));
    const emptyText = Array.from(empty, (b) => String.fromCharCode(b)).join("");
    expect(emptyText).toContain("/Count 1");
    expect(emptyText).toContain("(Untitled)");
    expect(emptyText).toMatch(/CreationDate \(D:19800101000000Z\)/);
    expect(pdfExtractedText(empty)).toContain("Untitled");
  });

  it("a 100k unbroken token wraps fast and loses no characters", () => {
    const doc = makeDoc({
      bodyJson: JSON.stringify({
        type: "doc",
        content: [section("s", "verse", "Verse 1",
          [para(textNode("x".repeat(100_000)))])],
      }),
    });
    const started = performance.now();
    const extracted = pdfExtractedText(generatePdf(doc));
    const elapsed = performance.now() - started;
    console.log(`pdf 100k unbroken token: ${elapsed.toFixed(0)}ms`);
    const xCount = extracted.join("").split("x").length - 1;
    expect(xCount).toBe(100_000);
    // Quadratic predecessor needed minutes here; generous bound.
    expect(elapsed).toBeLessThan(10_000);
  });

  it("huge document paginates with first/last lines extractable", () => {
    const doc = makeDoc({
      bodyJson: JSON.stringify({
        type: "doc",
        content: [section("s", "verse", "Verse 1",
          Array.from({ length: 6000 }, (_, i) =>
            para(textNode(`line ${i} of the very long song`))))],
      }),
    });
    const started = performance.now();
    const bytes = generatePdf(doc);
    const elapsed = performance.now() - started;
    console.log(
      `pdf huge (6000 lines, ${bytes.length} bytes): ${elapsed.toFixed(0)}ms`);
    const extracted = pdfExtractedText(bytes);
    expect(extracted).toContain("line 0 of the very long song");
    expect(extracted).toContain("line 5999 of the very long song");
    const latin1 = Array.from(bytes, (b) => String.fromCharCode(b)).join("");
    expect(Number(/\/Count (\d+)/.exec(latin1)![1])).toBeGreaterThan(50);
  });
});

describe("G6 per-docType export coverage", () => {
  it("every docType exports through DOCX/PDF/EPUB with content intact", () => {
    const kinds: Record<string, string> = {
      song: "verse", novel: "chapter", poem: "stanza",
      screenplay: "scene", journal: "notes", general: "part",
    };
    for (const [docType, kind] of Object.entries(kinds)) {
      const doc = makeDoc({
        title: `${docType} title`,
        docType: docType as VersoDocument["docType"],
        bodyJson: JSON.stringify({
          type: "doc",
          content: [section("s", kind, `${kind} label`,
            [para(textNode(`${docType} body words`))])],
        }),
        bodyText: `${docType} body words`,
      });
      expect(docxParagraphs(generateDocx(doc)).map((p) => p.text),
        docType).toContain(`${docType} body words`);
      expect(pdfExtractedText(generatePdf(doc)).join("\n"), docType)
        .toContain(`${docType} body words`);
      const epub = readStoredZip(generateEpub(doc));
      expect(entryText(epub, "OEBPS/section-001.xhtml"), docType)
        .toContain(`${docType} body words`);
    }
  });
});

/* ------------------------------------------------------------------ */
/* K2 manuscript compile                                               */
/* ------------------------------------------------------------------ */

import {
  compileDocuments,
  compileManuscript,
  compileScreenplayPdf,
  compileSongbook,
  compileSurfaceForDocType,
  planCompile,
} from "../src/export/compile";

function novelDoc(): VersoDocument {
  return makeDoc({
    title: "The Winter Cartographer",
    docType: "novel",
    bodyJson: JSON.stringify({
      type: "doc",
      content: [
        section("n0", "notes", "Preface", [para(textNode("A note before."))]),
        section("n1", "chapter", "Chapter 1 — Ice", [
          para(textNode("Mara drew the frozen river.")),
          para(textNode("It moved anyway.")),
        ]),
        section("n2", "chapter", "Chapter 2 — Thaw", [
          para(textNode("Spring came early.")),
        ]),
        section("n3", "part", "Part Two", [para(textNode("South."))]),
      ],
    }),
    bodyText: "Mara drew the frozen river.",
  });
}

function songDoc(title: string, verse: string): VersoDocument {
  return makeDoc({
    title,
    docType: "song",
    bodyJson: JSON.stringify({
      type: "doc",
      content: [
        section("v", "verse", "Verse 1", [para(textNode(verse))]),
        section("h", "hook", "Hook", [para(textNode(`${title} hook line`))]),
      ],
    }),
    bodyText: verse,
  });
}

/** Tj strings grouped by content stream (= page), in file order. */
function pdfPagesText(bytes: Uint8Array): string[][] {
  const latin1 = Array.from(bytes, (b) => String.fromCharCode(b)).join("");
  return [...latin1.matchAll(/stream\n([\s\S]*?)endstream/g)].map((stream) =>
    [...stream[1].matchAll(/\(((?:\\.|[^\\()])*)\) Tj/g)]
      .map((match) => [...match[1].replace(/\\([()\\])/g, "$1")]
        .map((ch) => WINANSI_REVERSE[ch.charCodeAt(0)] ?? ch).join("")),
  );
}

describe("K2 manuscript compile", () => {
  it("plan keeps chapter order from sections, contents = major kinds", () => {
    const plan = planCompile([novelDoc()], {
      mode: "manuscript", author: "Koda Wilson",
    });
    expect(plan.title).toBe("The Winter Cartographer");
    expect(plan.entries.map((e) => [e.kind, e.label, e.inContents])).toEqual([
      ["notes", "Preface", false],
      ["chapter", "Chapter 1 — Ice", true],
      ["chapter", "Chapter 2 — Thaw", true],
      ["part", "Part Two", true],
    ]);
    expect(plan.entries.filter((e) => e.pageBreakBefore)
      .map((e) => e.label)).toEqual(
      ["Chapter 1 — Ice", "Chapter 2 — Thaw", "Part Two"]);
  });

  it("DOCX: title page, contents hyperlinks, chapter page breaks, order", () => {
    const file = compileManuscript([novelDoc()], "docx", {
      author: "Koda Wilson", subtitle: "A novel",
    });
    expect(file.filename).toBe("The-Winter-Cartographer-manuscript.docx");
    expect(file.mimeType).toBe(DOCX_MIME);
    const entries = readStoredZip(file.bytes);
    const xml = entryText(entries, "word/document.xml");
    expectWellFormedXml(xml, "word/document.xml");
    const paragraphs = docxParagraphs(file.bytes);
    expect(paragraphs.map((p) => [p.style, p.text])).toEqual([
      ["VersoTitleSpacer", ""],
      ["VersoTitlePageTitle", "The Winter Cartographer"],
      ["VersoSubtitle", "A novel"],
      ["VersoAuthor", "Koda Wilson"],
      ["VersoContentsHeading", "Contents"],
      ["VersoTocEntry", "Chapter 1 — Ice"],
      ["VersoTocEntry", "Chapter 2 — Thaw"],
      ["VersoTocEntry", "Part Two"],
      ["VersoSection", "Preface"],
      ["Normal", "A note before."],
      ["VersoSectionMajor", "Chapter 1 — Ice"],
      ["Normal", "Mara drew the frozen river."],
      ["Normal", "It moved anyway."],
      ["VersoSectionMajor", "Chapter 2 — Thaw"],
      ["Normal", "Spring came early."],
      ["VersoSectionMajor", "Part Two"],
      ["Normal", "South."],
    ].map(([style, text]) => [style === "Normal" ? null : style, text]));
    // Contents entries hyperlink to bookmarks on the chapter headings.
    expect(xml).toContain('<w:hyperlink w:anchor="_VersoToc1">');
    expect(xml).toContain('<w:bookmarkStart w:id="1" w:name="_VersoToc1"/>');
    // Page breaks: contents page + body start (Preface) + 3 majors.
    expect(xml.match(/<w:pageBreakBefore\/>/g)).toHaveLength(5);
    expect(entryText(entries, "docProps/core.xml"))
      .toContain("<dc:creator>Koda Wilson</dc:creator>");
    // pageBreaks:false -> front-matter separation breaks remain.
    const flowing = compileManuscript([novelDoc()], "docx",
      { pageBreaks: false });
    expect(entryText(readStoredZip(flowing.bytes), "word/document.xml")
      .match(/<w:pageBreakBefore\/>/g)).toHaveLength(2);
  });

  it("PDF: title page, contents cites real chapter pages, breaks hold", () => {
    const file = compileManuscript([novelDoc()], "pdf", {
      author: "Koda Wilson",
    });
    expect(file.filename).toBe("The-Winter-Cartographer-manuscript.pdf");
    const pages = pdfPagesText(file.bytes);
    // title, contents, preface+? no: chapter breaks -> preface page,
    // then one page per major section.
    expect(pages).toHaveLength(6);
    expect(pages[0]).toContain("The Winter Cartographer");
    expect(pages[0]).toContain("Koda Wilson");
    expect(pages[1][0]).toBe("Contents");
    expect(pages[1].join("\n")).toMatch(/Chapter 1 — Ice \.+ 4/);
    expect(pages[1].join("\n")).toMatch(/Chapter 2 — Thaw \.+ 5/);
    expect(pages[1].join("\n")).toMatch(/Part Two \.+ 6/);
    expect(pages[1].join("\n")).not.toContain("Preface");
    expect(pages[2]).toContain("Preface");
    expect(pages[3]).toContain("Chapter 1 — Ice");
    expect(pages[3]).toContain("Mara drew the frozen river.");
    expect(pages[4]).toContain("Chapter 2 — Thaw");
    expect(pages[5]).toContain("Part Two");
    const text = Array.from(file.bytes, (b) => String.fromCharCode(b)).join("");
    expect(text).toContain("/Count 6");
    expect(text).toContain("(6 / 6)");
    // Author in info dict (UTF-16BE hex).
    expect(text).toMatch(/\/Author <FEFF[0-9A-F]+>/);
  });

  it("EPUB: title page, contents in spine, chapter breaks + types", () => {
    const file = compileManuscript([novelDoc()], "epub", {
      author: "Koda Wilson", subtitle: "A novel",
    });
    expect(file.filename).toBe("The-Winter-Cartographer-manuscript.epub");
    const entries = readStoredZip(file.bytes);
    expect(entries.map((e) => e.name)).toEqual([
      "mimetype", "META-INF/container.xml", "OEBPS/content.opf",
      "OEBPS/nav.xhtml", "OEBPS/title.xhtml", "OEBPS/contents.xhtml",
      "OEBPS/section-001.xhtml", "OEBPS/section-002.xhtml",
      "OEBPS/section-003.xhtml", "OEBPS/section-004.xhtml",
      "OEBPS/styles.css",
    ]);
    const opf = entryText(entries, "OEBPS/content.opf");
    expect(opf).toContain("<dc:creator>Koda Wilson</dc:creator>");
    expect(opf.indexOf('idref="title"'))
      .toBeLessThan(opf.indexOf('idref="contents"'));
    expect(opf.indexOf('idref="contents"'))
      .toBeLessThan(opf.indexOf('idref="section-1"'));
    const title = entryText(entries, "OEBPS/title.xhtml");
    expect(title).toContain("The Winter Cartographer");
    expect(title).toContain("A novel");
    expect(title).toContain("Koda Wilson");
    const contents = entryText(entries, "OEBPS/contents.xhtml");
    expect(contents).toContain('href="section-002.xhtml#section-2"');
    expect(contents).toContain("Chapter 2 — Thaw");
    expect(contents).not.toContain("Preface");
    const nav = entryText(entries, "OEBPS/nav.xhtml");
    expect(nav).toContain("Chapter 1 — Ice");
    expect(nav).not.toContain("Preface");
    const chapter = entryText(entries, "OEBPS/section-002.xhtml");
    expect(chapter).toContain('epub:type="chapter" class="page-break"');
    expect(chapter).toContain("Mara drew the frozen river.");
    const preface = entryText(entries, "OEBPS/section-001.xhtml");
    expect(preface).not.toContain("page-break");
    expect(entryText(entries, "OEBPS/styles.css"))
      .toContain("break-before: page");
    for (const entry of entries) {
      if (entry.name.endsWith(".xhtml") || entry.name.endsWith(".opf")) {
        expectWellFormedXml(
          new TextDecoder().decode(entry.data), entry.name);
      }
    }
  });

  it("single-chapter manuscript still gets a contents page", () => {
    const one = makeDoc({
      title: "One Chapter Book", docType: "novel",
      bodyJson: JSON.stringify({ type: "doc", content: [
        section("c", "chapter", "Chapter 1", [para(textNode("only"))]),
      ] }),
    });
    const pages = pdfPagesText(compileManuscript([one], "pdf").bytes);
    expect(pages).toHaveLength(3); // title, contents, chapter
    expect(pages[1].join("\n")).toMatch(/Chapter 1 \.+ 3/);
  });

  it("multi-document manuscript: chapterless docs become chapters", () => {
    const a = songDoc("Opening", "first words");
    const b = novelDoc();
    const plan = planCompile([a, b], { mode: "manuscript", title: "Book" });
    expect(plan.entries[0]).toMatchObject({
      kind: "chapter", label: "Opening", inContents: true,
    });
    const paragraphs = docxParagraphs(
      compileManuscript([a, b], "docx", { title: "Book" }).bytes);
    const texts = paragraphs.map((p) => p.text);
    // Section labels of the flattened doc demote to headings, in order.
    // lastIndexOf: contents entries precede the body occurrences.
    expect(texts.lastIndexOf("Opening"))
      .toBeLessThan(texts.indexOf("Verse 1"));
    expect(texts.indexOf("first words"))
      .toBeLessThan(texts.lastIndexOf("Chapter 1 — Ice"));
  });
});

describe("K2 songbook compile", () => {
  const songs = () => [
    songDoc("Push and Push", "push verse"),
    songDoc("Sorry Mother", "sorry verse"),
  ];

  it("plan: song parts in contents, sections formatted under each", () => {
    const plan = planCompile(songs(), { mode: "songbook" });
    expect(plan.title).toBe("Songbook");
    expect(plan.entries.map((e) => [e.kind, e.label, e.inContents])).toEqual([
      ["part", "Push and Push", true],
      ["verse", "Verse 1", false],
      ["hook", "Hook", false],
      ["part", "Sorry Mother", true],
      ["verse", "Verse 1", false],
      ["hook", "Hook", false],
    ]);
  });

  it("PDF: each song starts a page, contents lists songs only", () => {
    const file = compileSongbook(songs(), "pdf", { author: "colda koda" });
    expect(file.filename).toBe("Songbook-songbook.pdf");
    const pages = pdfPagesText(file.bytes);
    expect(pages).toHaveLength(4); // title, contents, song 1, song 2
    expect(pages[1].join("\n")).toMatch(/Push and Push \.+ 3/);
    expect(pages[1].join("\n")).toMatch(/Sorry Mother \.+ 4/);
    expect(pages[1].join("\n")).not.toContain("Verse 1");
    expect(pages[2]).toContain("push verse");
    expect(pages[2]).toContain("Push and Push hook line");
    expect(pages[3]).toContain("sorry verse");
  });

  it("DOCX/EPUB: song order and breaks survive both containers", () => {
    const docx = compileSongbook(songs(), "docx");
    const texts = docxParagraphs(docx.bytes).map((p) => p.text);
    expect(texts.lastIndexOf("Push and Push"))
      .toBeLessThan(texts.indexOf("push verse"));
    expect(texts.indexOf("push verse"))
      .toBeLessThan(texts.lastIndexOf("Sorry Mother"));
    const xml = entryText(readStoredZip(docx.bytes), "word/document.xml");
    // contents break + one break per song part (first part is also
    // the body start, counted once).
    expect(xml.match(/<w:pageBreakBefore\/>/g)).toHaveLength(3);

    const epub = compileSongbook(songs(), "epub");
    const entries = readStoredZip(epub.bytes);
    const contents = entryText(entries, "OEBPS/contents.xhtml");
    expect(contents).toContain("Push and Push");
    expect(contents).toContain("Sorry Mother");
    expect(contents).not.toContain("Verse 1");
    expect(entryText(entries, "OEBPS/section-001.xhtml"))
      .toContain('epub:type="part" class="page-break"');
    expect(entryText(entries, "OEBPS/section-004.xhtml"))
      .toContain("Sorry Mother");
  });
});

describe("K2 screenplay PDF compile", () => {
  function screenplayDoc(): VersoDocument {
    const lines = [
      "INT. KITCHEN - NIGHT",
      "",
      "Mara stares at the frozen window. [[check the prop list]]",
      "",
      "MARA",
      "(whispering)",
      "It moved again.",
      "",
      "CUT TO:",
      "",
      "EXT. RIVER - DAWN",
      "",
      "/* boneyard line that must not print */",
      "",
      "The ice cracks like a held breath letting go.",
    ];
    return makeDoc({
      title: "The Cartographer",
      docType: "screenplay",
      bodyJson: JSON.stringify({
        type: "doc",
        content: [section("sc1", "scene", "INT. KITCHEN - NIGHT",
          lines.map((line) => line === "" ? para() : para(textNode(line))))],
      }),
      bodyText: lines.join("\n"),
      metadata: {
        screenplay: {
          titlePage: [
            { key: "Title", value: "The Cartographer" },
            { key: "Author", value: "Koda Wilson" },
            { key: "Draft date", value: "2026-12-28" },
          ],
        },
      } as VersoDocument["metadata"],
    });
  }

  it("Courier layout: geometry, faces, title page, notes omitted", () => {
    const file = compileScreenplayPdf(screenplayDoc());
    expect(file.filename).toBe("The-Cartographer-screenplay.pdf");
    const text = Array.from(file.bytes, (b) => String.fromCharCode(b)).join("");
    expect(text).toContain("/BaseFont /Courier ");
    expect(text).toContain("/BaseFont /Courier-Bold");
    const pages = pdfPagesText(file.bytes);
    expect(pages).toHaveLength(2); // title page + script page
    expect(pages[0]).toContain("The Cartographer");
    expect(pages[0]).toContain("Koda Wilson");
    expect(pages[0]).toContain("2026-12-28");
    // Explicit author replaces the stored entry, never duplicates it.
    const overridden = pdfPagesText(compileScreenplayPdf(screenplayDoc(),
      { author: "colda koda" }).bytes);
    expect(overridden[0]).toContain("colda koda");
    expect(overridden[0]).not.toContain("Koda Wilson");
    const script = pages[1].join("\n");
    expect(script).toContain("INT. KITCHEN - NIGHT");
    expect(script).toContain("MARA");
    expect(script).toContain("(whispering)");
    expect(script).toContain("It moved again.");
    expect(script).toContain("CUT TO:");
    expect(script).toContain("EXT. RIVER - DAWN");
    expect(script).not.toContain("prop list");
    expect(script).not.toContain("boneyard");
    expect(script).not.toContain("Contents");
    // Geometry: action x=108 (1.5in), dialogue x=180 (2.5in),
    // cue x=266 (3.7in), parenthetical x=223 (3.1in), Courier 12.
    expect(text).toMatch(/BT \/F6 12 Tf 108\.0 [\d.]+ Td \(INT\. KITCHEN/);
    expect(text).toMatch(/BT \/F5 12 Tf 108\.0 [\d.]+ Td \(Mara stares/);
    expect(text).toMatch(/BT \/F5 12 Tf 266\.0 [\d.]+ Td \(MARA\)/);
    expect(text).toMatch(/BT \/F5 12 Tf 223\.0 [\d.]+ Td \(\\\(whispering\\\)\)/);
    expect(text).toMatch(/BT \/F5 12 Tf 180\.0 [\d.]+ Td \(It moved again\.\)/);
    // Transition right-aligned to the 540pt column edge.
    const cutX = Number(/BT \/F5 12 Tf ([\d.]+) [\d.]+ Td \(CUT TO:\)/
      .exec(text)![1]);
    expect(cutX).toBeGreaterThan(450);
    expect(cutX + "CUT TO:".length * 0.6 * 12).toBeCloseTo(540, 0);
  });

  it("screenplay compile is PDF-only and single-script", () => {
    expect(() => compileDocuments([screenplayDoc()], "docx",
      { mode: "screenplay" })).toThrow(/PDF-only/);
    expect(() => compileDocuments(
      [screenplayDoc(), screenplayDoc()], "pdf", { mode: "screenplay" },
    )).toThrow(/one script/);
    expect(() => compileManuscript([], "pdf")).toThrow(/Nothing to compile/);
  });

  it("compile surface per docType for coordinator UI", () => {
    expect(compileSurfaceForDocType("novel").mode).toBe("manuscript");
    expect(compileSurfaceForDocType("song")).toMatchObject({
      mode: "songbook", multiDocument: true,
    });
    expect(compileSurfaceForDocType("screenplay")).toMatchObject({
      mode: "screenplay", formats: ["pdf"], multiDocument: false,
    });
  });
});
