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
    expect(text).toContain("/Title (My Song!)");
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
