// Print layout model tests (wave 10, lane 5): page sizes, presets,
// geometry (orientation, mirrored margins, gutter), unit conversion,
// CSS/DOCX/PDF descriptive fragments, widow/orphan + heading break
// decisions, untrusted-layout validation, and preset resolution.
// The manuscript-letter preset must reproduce today's pdf.ts/docx.ts
// geometry exactly (612x792pt, 72pt margins, twips 12240x15840/1440).
import { describe, expect, it } from "vitest";
import {
  DEFAULT_PRINT_LAYOUT_ID,
  PAGE_SIZES,
  PAGE_SIZE_IDS,
  PRINT_LAYOUT_PRESETS,
  PrintLayoutError,
  contentBox,
  defaultPrintLayout,
  describeHeadingPlacement,
  describeParagraphBreak,
  describePrintLayout,
  describeWidowOrphanRules,
  docxSectionPropertiesXml,
  effectiveMargins,
  formatLength,
  getPageSize,
  getPrintLayoutPreset,
  inchesToPt,
  linesPerPage,
  mmToPt,
  pageDimensionsPt,
  pdfMediaBox,
  printLayoutCss,
  ptToInches,
  ptToMm,
  ptToTwips,
  requirePageSize,
  requirePrintLayoutPreset,
  resolvePrintLayout,
  validatePrintLayout,
  type PrintLayoutSetup,
} from "../src/export/printLayout";

type Json = Record<string, unknown>;

/** A valid custom layout, mutated per-test. */
function customLayout(patch: Json = {}): Json {
  return {
    pageSizeId: "letter",
    orientation: "portrait",
    margins: {
      topPt: 72, rightPt: 72, bottomPt: 72, leftPt: 72,
      headerPt: 36, footerPt: 36, gutterPt: 0,
    },
    mirrorMargins: false,
    widowOrphan: {
      widowLines: 2, orphanLines: 2,
      keepHeadingWithNext: true, minLinesAfterHeading: 2,
    },
    ...patch,
  };
}

const codes = (issues: readonly { code: string }[]) =>
  issues.map((entry) => entry.code);

/* ------------------------------------------------------------------ */
/* Page sizes and presets                                              */
/* ------------------------------------------------------------------ */

describe("page sizes", () => {
  it("ships letter, legal, A4, A5, trade, and pocket sizes", () => {
    expect(PAGE_SIZES.map((size) => size.id)).toEqual([
      "letter", "legal", "a4", "a5", "trade-6x9", "pocket-5x8",
    ]);
    expect([...PAGE_SIZE_IDS]).toEqual(PAGE_SIZES.map((size) => size.id));
  });

  it("letter is 612x792pt and A4 is 210x297mm in points", () => {
    expect(requirePageSize("letter")).toMatchObject({
      widthPt: 612, heightPt: 792, preferredUnit: "in",
    });
    const a4 = requirePageSize("a4");
    expect(a4.preferredUnit).toBe("mm");
    expect(ptToMm(a4.widthPt)).toBeCloseTo(210, 1);
    expect(ptToMm(a4.heightPt)).toBeCloseTo(297, 1);
  });

  it("unknown sizes are undefined via get, an error via require", () => {
    expect(getPageSize("tabloid")).toBeUndefined();
    expect(() => requirePageSize("tabloid")).toThrow(PrintLayoutError);
    expect(() => requirePageSize("tabloid")).toThrow(/letter/);
  });

  it("catalog entries are frozen", () => {
    expect(Object.isFrozen(PAGE_SIZES)).toBe(true);
    expect(PAGE_SIZES.every((size) => Object.isFrozen(size))).toBe(true);
  });
});

describe("print layout presets", () => {
  it("ships the six built-ins in picker order, manuscript first", () => {
    expect(PRINT_LAYOUT_PRESETS.map((preset) => preset.id)).toEqual([
      "manuscript-letter", "screenplay-letter", "a4-manuscript",
      "trade-paperback", "pocket-book", "narrow-letter",
    ]);
    expect(DEFAULT_PRINT_LAYOUT_ID).toBe("manuscript-letter");
    expect(defaultPrintLayout().id).toBe("manuscript-letter");
  });

  it("manuscript-letter reproduces today's PDF/DOCX geometry", () => {
    const preset = requirePrintLayoutPreset("manuscript-letter");
    expect(pageDimensionsPt(preset)).toEqual({ widthPt: 612, heightPt: 792 });
    expect(preset.margins).toEqual({
      topPt: 72, rightPt: 72, bottomPt: 72, leftPt: 72,
      headerPt: 36, footerPt: 36, gutterPt: 0,
    });
    expect(preset.mirrorMargins).toBe(false);
    expect(contentBox(preset)).toMatchObject({
      leftPt: 72, topPt: 72, widthPt: 468, heightPt: 648,
    });
  });

  it("screenplay-letter has the 1.5in binding margin", () => {
    const preset = requirePrintLayoutPreset("screenplay-letter");
    expect(preset.margins.leftPt).toBe(108);
    expect(contentBox(preset).widthPt).toBe(432); // the 6in action column
  });

  it("book presets mirror their margins; letter presets do not", () => {
    expect(requirePrintLayoutPreset("trade-paperback").mirrorMargins)
      .toBe(true);
    expect(requirePrintLayoutPreset("pocket-book").mirrorMargins).toBe(true);
    expect(requirePrintLayoutPreset("a4-manuscript").mirrorMargins)
      .toBe(false);
  });

  it("every preset validates clean and is deeply frozen", () => {
    for (const preset of PRINT_LAYOUT_PRESETS) {
      const { id: _id, name: _name, blurb: _blurb, ...setup } = preset;
      const result = validatePrintLayout(setup);
      expect(result.ok, preset.id).toBe(true);
      if (result.ok) expect(result.issues, preset.id).toEqual([]);
      expect(Object.isFrozen(preset)).toBe(true);
      expect(Object.isFrozen(preset.margins)).toBe(true);
      expect(Object.isFrozen(preset.widowOrphan)).toBe(true);
    }
  });

  it("unknown presets are undefined via get, an error via require", () => {
    expect(getPrintLayoutPreset("chapbook")).toBeUndefined();
    expect(() => requirePrintLayoutPreset("chapbook"))
      .toThrow(PrintLayoutError);
  });
});

/* ------------------------------------------------------------------ */
/* Units and geometry                                                  */
/* ------------------------------------------------------------------ */

describe("unit conversion", () => {
  it("converts inches, mm, points, and twips", () => {
    expect(inchesToPt(8.5)).toBe(612);
    expect(ptToInches(792)).toBe(11);
    expect(mmToPt(25.4)).toBeCloseTo(72, 10);
    expect(ptToMm(72)).toBeCloseTo(25.4, 10);
    expect(ptToTwips(72)).toBe(1440);
    expect(ptToTwips(612)).toBe(12240);
  });

  it("formats lengths trimmed to at most two decimals", () => {
    expect(formatLength(612, "pt")).toBe("612 pt");
    expect(formatLength(468, "in")).toBe("6.5 in");
    expect(formatLength(595.28, "mm")).toBe("210 mm");
    expect(formatLength(70.87, "in")).toBe("0.98 in");
  });
});

describe("geometry", () => {
  it("landscape swaps the page dimensions", () => {
    const layout = resolvePrintLayout("manuscript-letter", {
      orientation: "landscape",
    });
    expect(pageDimensionsPt(layout)).toEqual({ widthPt: 792, heightPt: 612 });
    expect(contentBox(layout)).toMatchObject({ widthPt: 648, heightPt: 468 });
  });

  it("custom sizes use their own dimensions, orientation applied", () => {
    const layout = resolvePrintLayout("manuscript-letter", {
      pageSizeId: "custom", customWidthPt: 400, customHeightPt: 600,
      orientation: "landscape",
    });
    expect(pageDimensionsPt(layout)).toEqual({ widthPt: 600, heightPt: 400 });
  });

  it("a custom setup missing dimensions is an error, not a guess", () => {
    const broken = {
      ...defaultPrintLayout(),
      pageSizeId: "custom",
    } as PrintLayoutSetup;
    expect(() => pageDimensionsPt(broken)).toThrow(PrintLayoutError);
  });

  it("mirrored margins swap inside/outside on verso pages", () => {
    const trade = requirePrintLayoutPreset("trade-paperback");
    expect(effectiveMargins(trade, 1)).toMatchObject({
      leftPt: 63, rightPt: 45,
    });
    expect(effectiveMargins(trade, 2)).toMatchObject({
      leftPt: 45, rightPt: 63,
    });
    // Text width is the same on both sides of the spread.
    expect(contentBox(trade, 1).widthPt).toBe(contentBox(trade, 2).widthPt);
    expect(contentBox(trade, 2).leftPt).toBe(45);
  });

  it("the gutter lands on the inside edge", () => {
    const mirrored = resolvePrintLayout("trade-paperback", {
      margins: { gutterPt: 18 },
    });
    expect(effectiveMargins(mirrored, 1).leftPt).toBe(63 + 18);
    expect(effectiveMargins(mirrored, 2).rightPt).toBe(63 + 18);
    expect(effectiveMargins(mirrored, 2).leftPt).toBe(45);

    const flat = resolvePrintLayout("manuscript-letter", {
      margins: { gutterPt: 36 },
    });
    // Not mirrored: gutter is always on the left, even on page 2.
    expect(effectiveMargins(flat, 2).leftPt).toBe(108);
    expect(effectiveMargins(flat, 2).rightPt).toBe(72);
  });

  it("page numbers must be whole and at least 1", () => {
    const preset = defaultPrintLayout();
    expect(() => effectiveMargins(preset, 0)).toThrow(PrintLayoutError);
    expect(() => contentBox(preset, 1.5)).toThrow(PrintLayoutError);
  });

  it("linesPerPage floors the text height over the leading", () => {
    const preset = defaultPrintLayout(); // 648pt text height
    expect(linesPerPage(preset, 15)).toBe(43);
    expect(linesPerPage(preset, 14)).toBe(46);
    expect(linesPerPage(preset, 1000)).toBe(0);
    expect(() => linesPerPage(preset, 0)).toThrow(PrintLayoutError);
    expect(() => linesPerPage(preset, Number.NaN)).toThrow(PrintLayoutError);
  });
});

/* ------------------------------------------------------------------ */
/* Descriptive fragments                                               */
/* ------------------------------------------------------------------ */

describe("descriptive fragments", () => {
  it("PDF MediaBox matches the box pdf.ts emits for letter", () => {
    expect(pdfMediaBox(defaultPrintLayout())).toEqual([0, 0, 612, 792]);
    const a4 = requirePrintLayoutPreset("a4-manuscript");
    expect(pdfMediaBox(a4)).toEqual([0, 0, 595.28, 841.89]);
  });

  it("DOCX sectPr matches the fragment docx.ts emits today", () => {
    expect(docxSectionPropertiesXml(defaultPrintLayout())).toBe(
      "<w:sectPr><w:pgSz w:w=\"12240\" w:h=\"15840\"/>" +
      "<w:pgMar w:top=\"1440\" w:right=\"1440\" w:bottom=\"1440\" " +
      "w:left=\"1440\" w:header=\"720\" w:footer=\"720\" " +
      "w:gutter=\"0\"/></w:sectPr>",
    );
  });

  it("DOCX sectPr carries orientation and unfolds the gutter", () => {
    const layout = resolvePrintLayout("manuscript-letter", {
      orientation: "landscape", margins: { gutterPt: 36 },
    });
    const xml = docxSectionPropertiesXml(layout);
    expect(xml).toContain("w:w=\"15840\" w:h=\"12240\" w:orient=\"landscape\"");
    // Base left margin stays 1440; the gutter is its own attribute.
    expect(xml).toContain("w:left=\"1440\"");
    expect(xml).toContain("w:gutter=\"720\"");
  });

  it("CSS @page describes size, margins, and widow/orphan control", () => {
    const css = printLayoutCss(defaultPrintLayout());
    expect(css).toContain("size: 8.5in 11in;");
    expect(css).toContain("margin: 1in 1in 1in 1in;");
    expect(css).toContain("orphans: 2;");
    expect(css).toContain("widows: 2;");
    expect(css).toContain("break-after: avoid;");
  });

  it("CSS uses mm for A sizes and 1 for a disabled control", () => {
    const layout = resolvePrintLayout("a4-manuscript", {
      widowOrphan: { widowLines: 0, orphanLines: 0, keepHeadingWithNext: false },
    });
    const css = printLayoutCss(layout);
    expect(css).toContain("size: 210mm 297mm;");
    expect(css).toContain("orphans: 1;");
    expect(css).toContain("widows: 1;");
    expect(css).not.toContain("break-after");
  });

  it("CSS states its mirrored-margin limit instead of hiding it", () => {
    const css = printLayoutCss(requirePrintLayoutPreset("trade-paperback"));
    expect(css).toContain("Mirrored margins / gutter are not expressed");
  });

  it("describePrintLayout summarizes page, margins, and text area", () => {
    const text = describePrintLayout(defaultPrintLayout());
    expect(text).toContain("US Letter portrait (8.5 in × 11 in)");
    expect(text).toContain("1 in margins");
    expect(text).toContain("text area 6.5 in × 9 in");
    expect(text).toContain("no orphan");
    expect(text).toContain("no widow");
  });

  it("describePrintLayout names inside/outside for mirrored books", () => {
    const text = describePrintLayout(
      requirePrintLayoutPreset("trade-paperback"));
    expect(text).toContain("inside 0.88 in");
    expect(text).toContain("outside 0.63 in");
    expect(text).toContain("mirrored for binding");
  });

  it("describeWidowOrphanRules covers off and heading rules", () => {
    expect(describeWidowOrphanRules({
      widowLines: 0, orphanLines: 0,
      keepHeadingWithNext: false, minLinesAfterHeading: 0,
    })).toContain("control is off");
    expect(describeWidowOrphanRules({
      widowLines: 3, orphanLines: 1,
      keepHeadingWithNext: true, minLinesAfterHeading: 1,
    })).toBe(
      "at least 1 line of a paragraph stays at the bottom of a page " +
      "(no orphan); at least 3 lines carries to the top of the next " +
      "page (no widow); a heading keeps with at least 1 following line.",
    );
  });
});

/* ------------------------------------------------------------------ */
/* Widow/orphan break decisions                                        */
/* ------------------------------------------------------------------ */

describe("describeParagraphBreak", () => {
  it("a paragraph that fits stays whole", () => {
    const decision = describeParagraphBreak({
      totalLines: 5, linesFittingOnCurrentPage: 9,
    });
    expect(decision).toMatchObject({
      action: "fits", linesOnCurrentPage: 5, linesOnNextPage: 0,
      violations: [],
    });
  });

  it("no room moves the whole paragraph", () => {
    expect(describeParagraphBreak({
      totalLines: 5, linesFittingOnCurrentPage: 0,
    })).toMatchObject({
      action: "move-all", linesOnCurrentPage: 0, linesOnNextPage: 5,
    });
  });

  it("a clean split breaks where the page ends", () => {
    expect(describeParagraphBreak({
      totalLines: 6, linesFittingOnCurrentPage: 4,
    })).toMatchObject({
      action: "split", linesOnCurrentPage: 4, linesOnNextPage: 2,
      violations: [],
    });
  });

  it("an orphan (1 line at the bottom) moves the paragraph", () => {
    const decision = describeParagraphBreak({
      totalLines: 6, linesFittingOnCurrentPage: 1,
    });
    expect(decision).toMatchObject({
      action: "move-all", linesOnCurrentPage: 0, linesOnNextPage: 6,
      violations: ["orphan"],
    });
    expect(decision.explanation).toContain("orphan");
  });

  it("a widow (1 line carried over) pulls a line back", () => {
    const decision = describeParagraphBreak({
      totalLines: 6, linesFittingOnCurrentPage: 5,
    });
    expect(decision).toMatchObject({
      action: "split-adjusted", linesOnCurrentPage: 4, linesOnNextPage: 2,
      violations: ["widow"],
    });
    expect(decision.explanation).toContain("widow");
  });

  it("a 3-line paragraph cannot split under 2/2 rules", () => {
    // 1/2 strands an orphan; 2/1 strands a widow and pulling back
    // would strand an orphan instead. Both move whole.
    for (const fitting of [1, 2]) {
      expect(describeParagraphBreak({
        totalLines: 3, linesFittingOnCurrentPage: fitting,
      }).action).toBe("move-all");
    }
  });

  it("stricter rules pull back more lines", () => {
    const decision = describeParagraphBreak({
      totalLines: 10, linesFittingOnCurrentPage: 8,
      rules: {
        widowLines: 3, orphanLines: 3,
        keepHeadingWithNext: true, minLinesAfterHeading: 2,
      },
    });
    expect(decision).toMatchObject({
      action: "split-adjusted", linesOnCurrentPage: 7, linesOnNextPage: 3,
    });
  });

  it("disabled control (0/0) breaks anywhere", () => {
    const decision = describeParagraphBreak({
      totalLines: 6, linesFittingOnCurrentPage: 5,
      rules: {
        widowLines: 0, orphanLines: 0,
        keepHeadingWithNext: false, minLinesAfterHeading: 0,
      },
    });
    expect(decision).toMatchObject({
      action: "split", linesOnCurrentPage: 5, linesOnNextPage: 1,
    });
  });

  it("keep-together moves a stanza whole", () => {
    const decision = describeParagraphBreak({
      totalLines: 6, linesFittingOnCurrentPage: 3, keepTogether: true,
    });
    expect(decision).toMatchObject({
      action: "move-all", violations: ["keep-together"],
    });
  });

  it("a paragraph longer than a page must split, rule named", () => {
    const decision = describeParagraphBreak({
      totalLines: 60, linesFittingOnCurrentPage: 1,
      pageCapacityLines: 43,
    });
    expect(decision.action).toBe("split");
    expect(decision.violations).toEqual(["orphan"]);
    expect(decision.explanation).toContain("longer than a full page");
    // Same for keep-together: impossible, so it splits.
    expect(describeParagraphBreak({
      totalLines: 60, linesFittingOnCurrentPage: 20,
      keepTogether: true, pageCapacityLines: 43,
    }).action).toBe("split");
  });

  it("rejects nonsensical line counts", () => {
    expect(() => describeParagraphBreak({
      totalLines: 0, linesFittingOnCurrentPage: 1,
    })).toThrow(PrintLayoutError);
    expect(() => describeParagraphBreak({
      totalLines: 4, linesFittingOnCurrentPage: -1,
    })).toThrow(PrintLayoutError);
    expect(() => describeParagraphBreak({
      totalLines: 4.5, linesFittingOnCurrentPage: 2,
    })).toThrow(PrintLayoutError);
  });
});

describe("describeHeadingPlacement", () => {
  it("a heading with room for following lines keeps", () => {
    expect(describeHeadingPlacement({
      headingLines: 1, linesFittingOnCurrentPage: 3,
    }).action).toBe("keep");
  });

  it("a heading stranded at the page bottom moves with its text", () => {
    const decision = describeHeadingPlacement({
      headingLines: 1, linesFittingOnCurrentPage: 2,
    });
    expect(decision.action).toBe("move");
    expect(decision.explanation).toContain("moves to the next page");
  });

  it("multi-line headings need their own lines plus the minimum", () => {
    expect(describeHeadingPlacement({
      headingLines: 2, linesFittingOnCurrentPage: 3,
    }).action).toBe("move");
    expect(describeHeadingPlacement({
      headingLines: 2, linesFittingOnCurrentPage: 4,
    }).action).toBe("keep");
  });

  it("with the rule off a heading may end a page", () => {
    expect(describeHeadingPlacement({
      headingLines: 1, linesFittingOnCurrentPage: 1,
      rules: {
        widowLines: 2, orphanLines: 2,
        keepHeadingWithNext: false, minLinesAfterHeading: 0,
      },
    }).action).toBe("keep");
  });
});

/* ------------------------------------------------------------------ */
/* Validation                                                          */
/* ------------------------------------------------------------------ */

describe("validatePrintLayout", () => {
  it("accepts a well-formed layout and freezes the normalized copy", () => {
    const result = validatePrintLayout(customLayout());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.issues).toEqual([]);
    expect(result.layout.pageSizeId).toBe("letter");
    expect(Object.isFrozen(result.layout)).toBe(true);
    expect(Object.isFrozen(result.layout.margins)).toBe(true);
  });

  it("rounds point values to two decimals", () => {
    const result = validatePrintLayout(customLayout({
      margins: {
        topPt: 70.8661, rightPt: 72, bottomPt: 72, leftPt: 72,
        headerPt: 36, footerPt: 36, gutterPt: 0,
      },
    }));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.layout.margins.topPt).toBe(70.87);
  });

  it("rejects non-objects and unknown fields, collecting every issue", () => {
    expect(validatePrintLayout("letter").ok).toBe(false);
    expect(validatePrintLayout(null).ok).toBe(false);
    const result = validatePrintLayout(customLayout({
      bleedPt: 9, orientation: "sideways",
    }));
    expect(result.ok).toBe(false);
    expect(codes(result.issues)).toContain("unknown-field");
    expect(codes(result.issues)).toContain("bad-orientation");
  });

  it("rejects unknown nested fields in margins and rules", () => {
    const result = validatePrintLayout(customLayout({
      margins: {
        topPt: 72, rightPt: 72, bottomPt: 72, leftPt: 72,
        headerPt: 36, footerPt: 36, gutterPt: 0, insidePt: 72,
      },
      widowOrphan: {
        widowLines: 2, orphanLines: 2, keepHeadingWithNext: true,
        minLinesAfterHeading: 2, keepWithPrevious: true,
      },
    }));
    expect(result.ok).toBe(false);
    expect(result.issues.filter(
      (entry) => entry.code === "unknown-field")).toHaveLength(2);
  });

  it("rejects bad page sizes and stray custom dimensions", () => {
    expect(codes(validatePrintLayout(
      customLayout({ pageSizeId: "tabloid" })).issues))
      .toContain("bad-page-size");
    expect(codes(validatePrintLayout(
      customLayout({ customWidthPt: 400 })).issues))
      .toContain("custom-size-not-custom");
  });

  it("custom sizes need sane dimensions", () => {
    const ok = validatePrintLayout(customLayout({
      pageSizeId: "custom", customWidthPt: 400, customHeightPt: 600,
    }));
    expect(ok.ok).toBe(true);
    for (const patch of [
      { pageSizeId: "custom" },
      { pageSizeId: "custom", customWidthPt: 10, customHeightPt: 600 },
      { pageSizeId: "custom", customWidthPt: 400, customHeightPt: 5000 },
    ]) {
      const result = validatePrintLayout(customLayout(patch));
      expect(result.ok).toBe(false);
      expect(codes(result.issues)).toContain("bad-custom-size");
    }
  });

  it("rejects negative, oversized, and non-numeric margins", () => {
    for (const topPt of [-1, 500, "72", Number.NaN]) {
      const result = validatePrintLayout(customLayout({
        margins: {
          topPt, rightPt: 72, bottomPt: 72, leftPt: 72,
          headerPt: 36, footerPt: 36, gutterPt: 0,
        },
      }));
      expect(result.ok).toBe(false);
      expect(codes(result.issues)).toContain("bad-length");
    }
  });

  it("rejects margins that leave no text area", () => {
    const result = validatePrintLayout(customLayout({
      pageSizeId: "pocket-5x8",
      margins: {
        topPt: 72, rightPt: 200, bottomPt: 72, leftPt: 200,
        headerPt: 36, footerPt: 36, gutterPt: 0,
      },
    }));
    expect(result.ok).toBe(false);
    expect(codes(result.issues)).toContain("no-text-area");
  });

  it("rejects out-of-range widow/orphan line counts", () => {
    for (const widowLines of [-1, 11, 1.5, "2"]) {
      const result = validatePrintLayout(customLayout({
        widowOrphan: {
          widowLines, orphanLines: 2,
          keepHeadingWithNext: true, minLinesAfterHeading: 2,
        },
      }));
      expect(result.ok).toBe(false);
      expect(codes(result.issues)).toContain("bad-line-count");
    }
  });

  it("warns, without blocking, on printer-unsafe margins", () => {
    const result = validatePrintLayout(customLayout({
      margins: {
        topPt: 9, rightPt: 72, bottomPt: 72, leftPt: 72,
        headerPt: 4, footerPt: 36, gutterPt: 0,
      },
    }));
    expect(result.ok).toBe(true);
    expect(codes(result.issues)).toContain("margin-below-printer-safe");
    expect(result.issues.every(
      (entry) => entry.severity === "warning")).toBe(true);
  });

  it("warns when header/footer sit inside the text area", () => {
    const result = validatePrintLayout(customLayout({
      margins: {
        topPt: 36, rightPt: 72, bottomPt: 36, leftPt: 72,
        headerPt: 54, footerPt: 54, gutterPt: 0,
      },
    }));
    expect(result.ok).toBe(true);
    expect(codes(result.issues)).toContain("header-inside-text");
    expect(codes(result.issues)).toContain("footer-inside-text");
  });

  it("warns when mirroring or heading lines have no effect", () => {
    const result = validatePrintLayout(customLayout({
      mirrorMargins: true,
      widowOrphan: {
        widowLines: 2, orphanLines: 2,
        keepHeadingWithNext: false, minLinesAfterHeading: 2,
      },
    }));
    expect(result.ok).toBe(true);
    expect(codes(result.issues)).toContain("mirror-has-no-effect");
    expect(codes(result.issues)).toContain("heading-lines-unused");
  });
});

/* ------------------------------------------------------------------ */
/* Resolving presets with overrides                                    */
/* ------------------------------------------------------------------ */

describe("resolvePrintLayout", () => {
  it("applies partial margin and rule overrides over a preset", () => {
    const layout = resolvePrintLayout("manuscript-letter", {
      margins: { leftPt: 108 },
      widowOrphan: { widowLines: 3 },
    });
    expect(layout.margins.leftPt).toBe(108);
    expect(layout.margins.rightPt).toBe(72);
    expect(layout.widowOrphan.widowLines).toBe(3);
    expect(layout.widowOrphan.orphanLines).toBe(2);
    expect(Object.isFrozen(layout)).toBe(true);
  });

  it("never mutates the preset or the overrides", () => {
    const overrides = { margins: { leftPt: 108 } };
    const layout = resolvePrintLayout("manuscript-letter", overrides);
    expect(requirePrintLayoutPreset("manuscript-letter").margins.leftPt)
      .toBe(72);
    overrides.margins.leftPt = 999;
    expect(layout.margins.leftPt).toBe(108);
  });

  it("accepts a setup object as the base", () => {
    const base = resolvePrintLayout("trade-paperback");
    const layout = resolvePrintLayout(base, { orientation: "landscape" });
    expect(layout.pageSizeId).toBe("trade-6x9");
    expect(pageDimensionsPt(layout)).toEqual({ widthPt: 648, heightPt: 432 });
  });

  it("switching from custom to a named size drops custom dimensions", () => {
    const custom = resolvePrintLayout("manuscript-letter", {
      pageSizeId: "custom", customWidthPt: 400, customHeightPt: 600,
    });
    const named = resolvePrintLayout(custom, { pageSizeId: "a5" });
    expect(named.pageSizeId).toBe("a5");
    expect(named.customWidthPt).toBeUndefined();
  });

  it("throws, naming the problem, on an impossible override", () => {
    expect(() => resolvePrintLayout("pocket-book", {
      margins: { leftPt: 300, rightPt: 300 },
    })).toThrow(PrintLayoutError);
    expect(() => resolvePrintLayout("pocket-book", {
      margins: { leftPt: 300, rightPt: 300 },
    })).toThrow(/no text area/);
    expect(() => resolvePrintLayout("manuscript-letter", {
      pageSizeId: "custom",
    })).toThrow(/customWidthPt/);
    expect(() => resolvePrintLayout("nope")).toThrow(PrintLayoutError);
  });
});
