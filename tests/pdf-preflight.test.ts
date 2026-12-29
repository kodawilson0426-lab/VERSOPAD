// PDF preflight honesty (plan §4.4): pdfPreflight must report exactly
// the characters the WinAnsi encoder in src/export/pdf.ts would print
// as "?" — no more (Latin-1 + mapped punctuation print fine), no less
// (emoji / CJK / ♪ / combining marks do not).
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { generatePdf, pdfPreflight } from "../src/export/pdf";
import { PdfPreflightNote } from "../src/components/PdfPreflightNote";
import type { VersoDocument } from "../src/contract";

describe("pdfPreflight", () => {
  it("Latin-1, accents, em dash, and mapped punctuation are ok", () => {
    const text =
      "Café naïve résumé — “quotes” ‘single’ … • €5 ™ Œuvre š " +
      "Škoda Žena Ÿ ƒ † ‡ ‰ ‹ › ‚ „ ˆ ˜ – Ünïcodé ¡¿ ×÷ end\tline\nnext\r\n";
    const result = pdfPreflight(text);
    expect(result.ok).toBe(true);
    expect(result.unsupported).toEqual([]);
    expect(result.totalUnsupported).toBe(0);
    expect(result.distinctUnsupported).toBe(0);
    expect(result.checkedCharacters).toBe(Array.from(text).length);
    expect(result.replacement).toBe("?");
  });

  it("every printable ASCII and Latin-1 supplement char encodes", () => {
    let text = "";
    for (let code = 0x20; code <= 0x7e; code++) text += String.fromCodePoint(code);
    for (let code = 0xa0; code <= 0xff; code++) text += String.fromCodePoint(code);
    expect(pdfPreflight(text).ok).toBe(true);
    // The 27 mapped WinAnsi punctuation characters beyond Latin-1.
    const extra = "‘’“”–—…•€™œŒšŠŸžŽƒ†‡‰‹›‚„ˆ˜";
    expect(Array.from(extra)).toHaveLength(27);
    expect(pdfPreflight(extra).ok).toBe(true);
  });

  it("empty and layout-whitespace-only text is ok", () => {
    expect(pdfPreflight("")).toMatchObject({ ok: true, checkedCharacters: 0 });
    expect(pdfPreflight("\n\r\n\t  \n").ok).toBe(true);
  });

  it("emoji, CJK, and ♪ are exact: distinct, counts, order, labels", () => {
    const result = pdfPreflight("🔥 fire 🔥 中文歌 ♪♪");
    expect(result.ok).toBe(false);
    expect(result.totalUnsupported).toBe(7);
    expect(result.distinctUnsupported).toBe(5);
    expect(result.unsupported).toEqual([
      {
        char: "🔥", codePoint: 0x1f525, label: "U+1F525", count: 2,
        firstIndex: 0, example: "🔥 fire 🔥 中文歌…",
      },
      {
        char: "中", codePoint: 0x4e2d, label: "U+4E2D", count: 1,
        firstIndex: 9, example: "🔥 fire 🔥 中文歌 ♪♪",
      },
      {
        char: "文", codePoint: 0x6587, label: "U+6587", count: 1,
        firstIndex: 10, example: "🔥 fire 🔥 中文歌 ♪♪",
      },
      {
        char: "歌", codePoint: 0x6b4c, label: "U+6B4C", count: 1,
        firstIndex: 11, example: "🔥 fire 🔥 中文歌 ♪♪",
      },
      {
        char: "♪", codePoint: 0x266a, label: "U+266A", count: 2,
        firstIndex: 13, example: "…fire 🔥 中文歌 ♪♪",
      },
    ]);
  });

  it("example is a trimmed window around the first occurrence", () => {
    const result = pdfPreflight(`${"a".repeat(20)}♪${"b".repeat(20)}♪`);
    expect(result.unsupported).toHaveLength(1);
    expect(result.unsupported[0]).toMatchObject({
      char: "♪", count: 2, firstIndex: 20,
      example: `…${"a".repeat(12)}♪${"b".repeat(12)}…`,
    });
  });

  it("decomposed accents flag the combining mark; precomposed is ok", () => {
    expect(pdfPreflight("café").ok).toBe(true); // é = U+00E9
    const decomposed = pdfPreflight("café"); // e + U+0301
    expect(decomposed.unsupported).toEqual([
      expect.objectContaining({
        char: "́", codePoint: 0x0301, label: "U+0301", count: 1,
      }),
    ]);
  });

  it("C1 controls, DEL, joiners, selectors, lone surrogates flag", () => {
    // U+0080 is a C1 control, not € — the € that prints is U+20AC.
    const result = pdfPreflight("\u0080\u007F\u2764\uFE0F\u{1F468}\u200D\u{1F469}\uD83D");
    expect(result.unsupported.map((u) => u.label)).toEqual([
      "U+0080", "U+007F", "U+2764", "U+FE0F",
      "U+1F468", "U+200D", "U+1F469", "U+D83D",
    ]);
    expect(result.totalUnsupported).toBe(8);
  });

  it("agrees with the encoder: flagged chars are the PDF's ? bytes", () => {
    const line = "a♪b 🔥 café — ok";
    const doc: VersoDocument = {
      schemaVersion: 1,
      id: "123e4567-e89b-12d3-a456-426614174000",
      title: "Plain",
      bodyJson: JSON.stringify({
        type: "doc",
        content: [{
          type: "section",
          attrs: { id: "s1", kind: "verse", label: "Verse 1" },
          content: [{
            type: "paragraph",
            content: [{ type: "text", text: line }],
          }],
        }],
      }),
      bodyText: line,
      createdAt: 0,
      updatedAt: Date.UTC(2026, 11, 29, 12, 0, 0),
      docType: "song",
      metadata: {},
    };
    const latin1 = Array.from(generatePdf(doc),
      (b) => String.fromCharCode(b)).join("");
    // ♪ and 🔥 became "?", é stayed byte 0xE9, em dash byte 0x97.
    expect(latin1).toContain("(a?b ? caf\u00E9 \u0097 ok) Tj");
    expect(pdfPreflight(line)).toMatchObject({
      ok: false, totalUnsupported: 2, distinctUnsupported: 2,
    });
  });
});

describe("PdfPreflightNote", () => {
  it("renders nothing when the preflight is ok", () => {
    const html = renderToStaticMarkup(createElement(PdfPreflightNote, {
      result: pdfPreflight("Café — fine"),
      onExportAnyway: () => {},
    }));
    expect(html).toBe("");
  });

  it("names the exact characters and offers the three acts", () => {
    const html = renderToStaticMarkup(createElement(PdfPreflightNote, {
      result: pdfPreflight("sing ♪♪ 🔥"),
      onExportAnyway: () => {},
      onUseDocx: () => {},
      onUseEpub: () => {},
    }));
    expect(html).toContain("3 characters can\u2019t print in this PDF yet");
    expect(html).toContain("♪");
    expect(html).toContain("U+266A");
    expect(html).toContain("×2");
    expect(html).toContain("🔥");
    expect(html).toContain("U+1F525");
    expect(html).toContain("Export PDF anyway");
    expect(html).toContain("Use DOCX instead");
    expect(html).toContain("Use EPUB instead");
  });

  it("omits acts whose callback is not supplied and caps the list", () => {
    const html = renderToStaticMarkup(createElement(PdfPreflightNote, {
      result: pdfPreflight("中文歌♪🔥🎤"),
      maxListed: 2,
      onUseEpub: () => {},
    }));
    expect(html).toContain("Use EPUB instead");
    expect(html).not.toContain("Export PDF anyway");
    expect(html).not.toContain("Use DOCX instead");
    expect(html).toContain("+4 more distinct characters not listed.");
  });
});
