// VersoPad print layout model (wave 10, lane 5) — original, no deps.
//
// Descriptive only: this module models page setup, margins, and
// widow/orphan control as data, validates untrusted layout-shaped
// input, and describes the geometry and page-break decisions a
// renderer would make. It does not paginate, render, or generate
// bytes, and it changes nothing in pdf.ts / docx.ts — both still
// hard-code US Letter with 1-inch margins. The "manuscript-letter"
// preset below is that exact geometry (612x792pt, 72pt margins,
// 36pt header/footer), so future wiring can adopt this model
// without changing today's output; the CSS @page rule, DOCX sectPr
// fragment, and PDF MediaBox helpers exist so that wiring has one
// tested source for the numbers instead of three hand-copied ones.
//
// Canonical unit is the PostScript point (72 per inch), the unit
// pdf.ts already lays out in. DOCX speaks twips (20 per point),
// CSS print speaks inches/mm; conversions live here, once.
//
// Widow/orphan naming follows US typography and Word's control:
// an ORPHAN is a paragraph's first line(s) stranded alone at the
// bottom of a page; a WIDOW is its last line(s) stranded alone at
// the top of the next page. (Some style guides swap the words;
// the definitions above are the ones this model enforces.)

export const POINTS_PER_INCH = 72;
export const TWIPS_PER_POINT = 20;
export const MM_PER_INCH = 25.4;

export function inchesToPt(inches: number): number {
  return inches * POINTS_PER_INCH;
}
export function ptToInches(pt: number): number {
  return pt / POINTS_PER_INCH;
}
export function mmToPt(mm: number): number {
  return (mm / MM_PER_INCH) * POINTS_PER_INCH;
}
export function ptToMm(pt: number): number {
  return (pt / POINTS_PER_INCH) * MM_PER_INCH;
}
export function ptToTwips(pt: number): number {
  return Math.round(pt * TWIPS_PER_POINT);
}

export type LengthUnit = "pt" | "in" | "mm";

/** "612 pt" / "8.5 in" / "210 mm" — trimmed, at most 2 decimals. */
export function formatLength(pt: number, unit: LengthUnit): string {
  const value = unit === "pt" ? pt : unit === "in" ? ptToInches(pt) : ptToMm(pt);
  const rounded = Math.round(value * 100) / 100;
  return `${rounded} ${unit}`;
}

/* ------------------------------------------------------------------ */
/* Page sizes                                                          */
/* ------------------------------------------------------------------ */

export const PAGE_SIZE_IDS = [
  "letter",
  "legal",
  "a4",
  "a5",
  "trade-6x9",
  "pocket-5x8",
] as const;
export type PageSizeId = (typeof PAGE_SIZE_IDS)[number];

export interface PageSize {
  id: PageSizeId;
  name: string;
  /** Portrait dimensions in points. */
  widthPt: number;
  heightPt: number;
  /** Unit this size is conventionally described in. */
  preferredUnit: "in" | "mm";
}

export const PAGE_SIZES: readonly PageSize[] = Object.freeze([
  Object.freeze({
    id: "letter", name: "US Letter",
    widthPt: 612, heightPt: 792, preferredUnit: "in",
  }),
  Object.freeze({
    id: "legal", name: "US Legal",
    widthPt: 612, heightPt: 1008, preferredUnit: "in",
  }),
  Object.freeze({
    // 210 x 297 mm.
    id: "a4", name: "A4",
    widthPt: 595.28, heightPt: 841.89, preferredUnit: "mm",
  }),
  Object.freeze({
    // 148 x 210 mm.
    id: "a5", name: "A5",
    widthPt: 419.53, heightPt: 595.28, preferredUnit: "mm",
  }),
  Object.freeze({
    id: "trade-6x9", name: "Trade paperback (6 × 9 in)",
    widthPt: 432, heightPt: 648, preferredUnit: "in",
  }),
  Object.freeze({
    id: "pocket-5x8", name: "Pocket book (5 × 8 in)",
    widthPt: 360, heightPt: 576, preferredUnit: "in",
  }),
] as PageSize[]);

export class PrintLayoutError extends Error {}

export function getPageSize(id: string): PageSize | undefined {
  return PAGE_SIZES.find((size) => size.id === id);
}

export function requirePageSize(id: string): PageSize {
  const size = getPageSize(id);
  if (!size) {
    throw new PrintLayoutError(
      `Unknown page size "${id}". Known sizes: ${PAGE_SIZE_IDS.join(", ")}.`,
    );
  }
  return size;
}

/* ------------------------------------------------------------------ */
/* Layout setup                                                        */
/* ------------------------------------------------------------------ */

export type PageOrientation = "portrait" | "landscape";

export interface PrintMargins {
  topPt: number;
  rightPt: number;
  bottomPt: number;
  /**
   * Left margin on a recto (odd) page. With mirrorMargins this is
   * the inside margin; rightPt is then the outside margin.
   */
  leftPt: number;
  /** Distance from the top edge to the header baseline area. */
  headerPt: number;
  /** Distance from the bottom edge to the footer baseline area. */
  footerPt: number;
  /**
   * Extra binding allowance added to the inside edge: the left on
   * recto pages, the right on verso pages when mirrored, always
   * the left when not mirrored (Word's gutter behavior).
   */
  gutterPt: number;
}

export interface WidowOrphanRules {
  /** Min. lines of a paragraph allowed at the top of a page. 0 = off. */
  widowLines: number;
  /** Min. lines of a paragraph allowed at the bottom of a page. 0 = off. */
  orphanLines: number;
  /** A heading may not be the last thing on a page. */
  keepHeadingWithNext: boolean;
  /** Lines of following text that must accompany a heading. */
  minLinesAfterHeading: number;
}

export interface PrintLayoutSetup {
  pageSizeId: PageSizeId | "custom";
  /** Required iff pageSizeId is "custom"; portrait dimensions. */
  customWidthPt?: number;
  customHeightPt?: number;
  orientation: PageOrientation;
  margins: PrintMargins;
  /** Swap left/right on verso (even) pages, for bound books. */
  mirrorMargins: boolean;
  widowOrphan: WidowOrphanRules;
}

export interface PrintLayoutPreset extends PrintLayoutSetup {
  id: string;
  name: string;
  blurb: string;
}

function freezeSetup<T extends PrintLayoutSetup>(setup: T): T {
  Object.freeze(setup.margins);
  Object.freeze(setup.widowOrphan);
  return Object.freeze(setup);
}

const STANDARD_RULES: WidowOrphanRules = {
  widowLines: 2,
  orphanLines: 2,
  keepHeadingWithNext: true,
  minLinesAfterHeading: 2,
};

/**
 * Built-in presets, in picker order. Deeply frozen.
 * "manuscript-letter" reproduces today's pdf.ts/docx.ts geometry
 * exactly; "screenplay-letter" describes the effective text column
 * of the screenplay PDF layout (1.5in left, 1in elsewhere) — the
 * dialogue/cue columns inside it stay pdf.ts's business.
 */
export const PRINT_LAYOUT_PRESETS: readonly PrintLayoutPreset[] =
  Object.freeze([
    freezeSetup({
      id: "manuscript-letter",
      name: "Manuscript (US Letter)",
      blurb: "US Letter, 1 in margins — the current PDF/DOCX geometry.",
      pageSizeId: "letter",
      orientation: "portrait",
      margins: {
        topPt: 72, rightPt: 72, bottomPt: 72, leftPt: 72,
        headerPt: 36, footerPt: 36, gutterPt: 0,
      },
      mirrorMargins: false,
      widowOrphan: { ...STANDARD_RULES },
    }),
    freezeSetup({
      id: "screenplay-letter",
      name: "Screenplay (US Letter)",
      blurb: "US Letter, 1.5 in left margin for binding, 1 in elsewhere.",
      pageSizeId: "letter",
      orientation: "portrait",
      margins: {
        topPt: 72, rightPt: 72, bottomPt: 72, leftPt: 108,
        headerPt: 36, footerPt: 36, gutterPt: 0,
      },
      mirrorMargins: false,
      widowOrphan: { ...STANDARD_RULES },
    }),
    freezeSetup({
      id: "a4-manuscript",
      name: "Manuscript (A4)",
      blurb: "A4, 25 mm margins.",
      pageSizeId: "a4",
      orientation: "portrait",
      margins: {
        topPt: 70.87, rightPt: 70.87, bottomPt: 70.87, leftPt: 70.87,
        headerPt: 35.43, footerPt: 35.43, gutterPt: 0,
      },
      mirrorMargins: false,
      widowOrphan: { ...STANDARD_RULES },
    }),
    freezeSetup({
      id: "trade-paperback",
      name: "Trade paperback (6 × 9 in)",
      blurb: "6 × 9 in book page, mirrored margins for binding.",
      pageSizeId: "trade-6x9",
      orientation: "portrait",
      margins: {
        topPt: 54, rightPt: 45, bottomPt: 54, leftPt: 63,
        headerPt: 36, footerPt: 36, gutterPt: 0,
      },
      mirrorMargins: true,
      widowOrphan: { ...STANDARD_RULES },
    }),
    freezeSetup({
      id: "pocket-book",
      name: "Pocket book (5 × 8 in)",
      blurb: "5 × 8 in book page, mirrored margins for binding.",
      pageSizeId: "pocket-5x8",
      orientation: "portrait",
      margins: {
        topPt: 54, rightPt: 36, bottomPt: 54, leftPt: 54,
        headerPt: 36, footerPt: 36, gutterPt: 0,
      },
      mirrorMargins: true,
      widowOrphan: { ...STANDARD_RULES },
    }),
    freezeSetup({
      id: "narrow-letter",
      name: "Narrow (US Letter)",
      blurb: "US Letter, 0.5 in margins — more text per page, for proofs.",
      pageSizeId: "letter",
      orientation: "portrait",
      margins: {
        topPt: 36, rightPt: 36, bottomPt: 36, leftPt: 36,
        headerPt: 18, footerPt: 18, gutterPt: 0,
      },
      mirrorMargins: false,
      widowOrphan: { ...STANDARD_RULES },
    }),
  ] as PrintLayoutPreset[]);

export const DEFAULT_PRINT_LAYOUT_ID = "manuscript-letter";

export function getPrintLayoutPreset(
  id: string,
): PrintLayoutPreset | undefined {
  return PRINT_LAYOUT_PRESETS.find((preset) => preset.id === id);
}

export function requirePrintLayoutPreset(id: string): PrintLayoutPreset {
  const preset = getPrintLayoutPreset(id);
  if (!preset) {
    throw new PrintLayoutError(
      `Unknown print layout "${id}". Known layouts: ` +
      `${PRINT_LAYOUT_PRESETS.map((preset) => preset.id).join(", ")}.`,
    );
  }
  return preset;
}

export function defaultPrintLayout(): PrintLayoutPreset {
  return requirePrintLayoutPreset(DEFAULT_PRINT_LAYOUT_ID);
}

/* ------------------------------------------------------------------ */
/* Geometry                                                            */
/* ------------------------------------------------------------------ */

const round2 = (value: number) => Math.round(value * 100) / 100;

/** Page dimensions in points, orientation applied. */
export function pageDimensionsPt(
  setup: PrintLayoutSetup,
): { widthPt: number; heightPt: number } {
  let widthPt: number;
  let heightPt: number;
  if (setup.pageSizeId === "custom") {
    if (setup.customWidthPt === undefined ||
        setup.customHeightPt === undefined) {
      throw new PrintLayoutError(
        "A custom page size needs customWidthPt and customHeightPt.",
      );
    }
    widthPt = setup.customWidthPt;
    heightPt = setup.customHeightPt;
  } else {
    const size = requirePageSize(setup.pageSizeId);
    widthPt = size.widthPt;
    heightPt = size.heightPt;
  }
  return setup.orientation === "landscape"
    ? { widthPt: heightPt, heightPt: widthPt }
    : { widthPt, heightPt };
}

function requirePageNumber(pageNumber: number): void {
  if (!Number.isInteger(pageNumber) || pageNumber < 1) {
    throw new PrintLayoutError(
      `Page number must be a whole number of at least 1; got ${pageNumber}.`,
    );
  }
}

/**
 * Margins as they fall on one page: mirrored layouts swap left and
 * right on verso (even) pages, and the gutter lands on the inside
 * edge. Page 1 is a recto (right-hand) page, as in a bound book.
 */
export function effectiveMargins(
  setup: PrintLayoutSetup, pageNumber = 1,
): PrintMargins {
  requirePageNumber(pageNumber);
  const { margins } = setup;
  const verso = pageNumber % 2 === 0;
  const swapped = setup.mirrorMargins && verso;
  const gutterOnRight = setup.mirrorMargins && verso;
  return {
    topPt: margins.topPt,
    bottomPt: margins.bottomPt,
    headerPt: margins.headerPt,
    footerPt: margins.footerPt,
    gutterPt: margins.gutterPt,
    leftPt: (swapped ? margins.rightPt : margins.leftPt) +
      (gutterOnRight ? 0 : margins.gutterPt),
    rightPt: (swapped ? margins.leftPt : margins.rightPt) +
      (gutterOnRight ? margins.gutterPt : 0),
  };
}

export interface ContentBox {
  pageWidthPt: number;
  pageHeightPt: number;
  /** Distance from the left edge to the text column. */
  leftPt: number;
  /** Distance from the top edge to the text column. */
  topPt: number;
  /** Distance from the right edge to the text column. */
  rightPt: number;
  /** Distance from the bottom edge to the text column. */
  bottomPt: number;
  widthPt: number;
  heightPt: number;
}

/**
 * The text area on one page. Distances are from the named edge
 * (top-left origin, as a print UI thinks); pdf.ts lays out from a
 * bottom-left origin, so wiring must flip the vertical axis.
 */
export function contentBox(
  setup: PrintLayoutSetup, pageNumber = 1,
): ContentBox {
  const { widthPt: pageWidthPt, heightPt: pageHeightPt } =
    pageDimensionsPt(setup);
  const margins = effectiveMargins(setup, pageNumber);
  return {
    pageWidthPt,
    pageHeightPt,
    leftPt: margins.leftPt,
    topPt: margins.topPt,
    rightPt: margins.rightPt,
    bottomPt: margins.bottomPt,
    widthPt: round2(pageWidthPt - margins.leftPt - margins.rightPt),
    heightPt: round2(pageHeightPt - margins.topPt - margins.bottomPt),
  };
}

/** Whole lines of the given leading that fit in the text area. */
export function linesPerPage(
  setup: PrintLayoutSetup, leadingPt: number, pageNumber = 1,
): number {
  if (!Number.isFinite(leadingPt) || leadingPt <= 0) {
    throw new PrintLayoutError(
      `Leading must be a positive number of points; got ${leadingPt}.`,
    );
  }
  return Math.max(
    0, Math.floor(contentBox(setup, pageNumber).heightPt / leadingPt),
  );
}

/** PDF MediaBox for the page: [0, 0, width, height] in points. */
export function pdfMediaBox(
  setup: PrintLayoutSetup,
): [number, number, number, number] {
  const { widthPt, heightPt } = pageDimensionsPt(setup);
  return [0, 0, round2(widthPt), round2(heightPt)];
}

/**
 * DOCX section properties fragment (twips) for this setup, in the
 * same shape docx.ts emits today. Mirrored margins are a Word
 * settings-level flag (w:mirrorMargins in settings.xml), not a
 * section property, so they are deliberately not emitted here;
 * the gutter is emitted as-is and Word applies it per its rules.
 */
export function docxSectionPropertiesXml(
  setup: PrintLayoutSetup, pageNumber = 1,
): string {
  const { widthPt, heightPt } = pageDimensionsPt(setup);
  const margins = effectiveMargins(setup, pageNumber);
  // effectiveMargins folds the gutter into left/right; DOCX wants
  // the base margins plus a separate gutter, so unfold it.
  const gutterOnRight = setup.mirrorMargins && pageNumber % 2 === 0;
  const leftPt = margins.leftPt - (gutterOnRight ? 0 : margins.gutterPt);
  const rightPt = margins.rightPt - (gutterOnRight ? margins.gutterPt : 0);
  const orient = setup.orientation === "landscape"
    ? ` w:orient="landscape"`
    : "";
  return "<w:sectPr>" +
    `<w:pgSz w:w="${ptToTwips(widthPt)}" w:h="${ptToTwips(heightPt)}"${orient}/>` +
    `<w:pgMar w:top="${ptToTwips(margins.topPt)}" ` +
    `w:right="${ptToTwips(rightPt)}" w:bottom="${ptToTwips(margins.bottomPt)}" ` +
    `w:left="${ptToTwips(leftPt)}" w:header="${ptToTwips(margins.headerPt)}" ` +
    `w:footer="${ptToTwips(margins.footerPt)}" ` +
    `w:gutter="${ptToTwips(margins.gutterPt)}"/></w:sectPr>`;
}

/**
 * CSS print rules for this setup: an @page rule for the geometry
 * plus widow/orphan control on the print container. CSS requires
 * orphans/widows >= 1, so a disabled control (0) is emitted as 1,
 * which permits a single stranded line — the same effect.
 * Mirrored margins and gutters have no @page equivalent here; the
 * recto margins are emitted and that limit is stated in the rule.
 */
export function printLayoutCss(setup: PrintLayoutSetup): string {
  const { widthPt, heightPt } = pageDimensionsPt(setup);
  const unit: LengthUnit = setup.pageSizeId !== "custom" &&
      requirePageSize(setup.pageSizeId).preferredUnit === "mm"
    ? "mm"
    : "in";
  const length = (pt: number) => formatLength(pt, unit).replace(" ", "");
  const { margins, widowOrphan } = setup;
  const lines = [
    "@page {",
    `  size: ${length(widthPt)} ${length(heightPt)};`,
    `  margin: ${length(margins.topPt)} ${length(margins.rightPt)} ` +
      `${length(margins.bottomPt)} ${length(margins.leftPt)};`,
    "}",
    ".versopad-print {",
    `  orphans: ${Math.max(1, widowOrphan.orphanLines)};`,
    `  widows: ${Math.max(1, widowOrphan.widowLines)};`,
    "}",
  ];
  if (widowOrphan.keepHeadingWithNext) {
    lines.push(
      ".versopad-print h1, .versopad-print h2, .versopad-print h3 {",
      "  break-after: avoid;",
      "}",
    );
  }
  if (setup.mirrorMargins || margins.gutterPt > 0) {
    lines.push(
      "/* Mirrored margins / gutter are not expressed above; " +
      "recto margins shown. */",
    );
  }
  return lines.join("\n");
}

/* ------------------------------------------------------------------ */
/* Description                                                         */
/* ------------------------------------------------------------------ */

/** Plain-language summary of the widow/orphan rules. */
export function describeWidowOrphanRules(
  rules: WidowOrphanRules,
): string {
  const parts: string[] = [];
  if (rules.orphanLines > 0) {
    parts.push(
      `at least ${rules.orphanLines} line${rules.orphanLines === 1 ? "" : "s"} ` +
      "of a paragraph stays at the bottom of a page (no orphan)",
    );
  }
  if (rules.widowLines > 0) {
    parts.push(
      `at least ${rules.widowLines} line${rules.widowLines === 1 ? "" : "s"} ` +
      "carries to the top of the next page (no widow)",
    );
  }
  if (parts.length === 0) {
    parts.push("widow/orphan control is off; paragraphs break anywhere");
  }
  if (rules.keepHeadingWithNext) {
    parts.push(
      `a heading keeps with at least ${rules.minLinesAfterHeading} ` +
      `following line${rules.minLinesAfterHeading === 1 ? "" : "s"}`,
    );
  }
  return parts.join("; ") + ".";
}

/** One-paragraph plain-language summary of a whole setup. */
export function describePrintLayout(setup: PrintLayoutSetup): string {
  const { widthPt, heightPt } = pageDimensionsPt(setup);
  const box = contentBox(setup);
  const unit: LengthUnit = setup.pageSizeId !== "custom" &&
      requirePageSize(setup.pageSizeId).preferredUnit === "mm"
    ? "mm"
    : "in";
  const pageName = setup.pageSizeId === "custom"
    ? "Custom page"
    : requirePageSize(setup.pageSizeId).name;
  const { margins } = setup;
  const uniform = margins.topPt === margins.rightPt &&
    margins.rightPt === margins.bottomPt &&
    margins.bottomPt === margins.leftPt;
  const marginText = uniform
    ? `${formatLength(margins.topPt, unit)} margins`
    : `margins top ${formatLength(margins.topPt, unit)}, ` +
      `${setup.mirrorMargins ? "inside" : "left"} ` +
      `${formatLength(margins.leftPt, unit)}, ` +
      `${setup.mirrorMargins ? "outside" : "right"} ` +
      `${formatLength(margins.rightPt, unit)}, ` +
      `bottom ${formatLength(margins.bottomPt, unit)}`;
  const extras = [
    setup.mirrorMargins ? "mirrored for binding" : "",
    margins.gutterPt > 0
      ? `${formatLength(margins.gutterPt, unit)} gutter`
      : "",
  ].filter(Boolean).join(", ");
  return `${pageName} ${setup.orientation} ` +
    `(${formatLength(widthPt, unit)} × ${formatLength(heightPt, unit)}), ` +
    `${marginText}${extras ? ` (${extras})` : ""}; text area ` +
    `${formatLength(box.widthPt, unit)} × ${formatLength(box.heightPt, unit)}. ` +
    `Widow/orphan: ${describeWidowOrphanRules(setup.widowOrphan)}`;
}

/* ------------------------------------------------------------------ */
/* Widow/orphan break decisions (descriptive)                          */
/* ------------------------------------------------------------------ */

export type ParagraphBreakAction =
  | "fits"           // whole paragraph on the current page
  | "split"          // breaks across pages, rules satisfied as-is
  | "split-adjusted" // breaks, but lines pulled back to fix a widow
  | "move-all";      // whole paragraph moves to the next page

export interface ParagraphBreakInput {
  /** Lines in the paragraph, at the layout's text width. */
  totalLines: number;
  /** Lines that would fit in the space left on the current page. */
  linesFittingOnCurrentPage: number;
  rules?: WidowOrphanRules;
  /** Paragraph may not split at all (verse stanza, list item). */
  keepTogether?: boolean;
  /**
   * Lines a full empty page holds (see linesPerPage). When given
   * and the paragraph is longer than a page, keep-together and
   * move-all are impossible and the paragraph must split.
   */
  pageCapacityLines?: number;
}

export interface ParagraphBreakDecision {
  action: ParagraphBreakAction;
  linesOnCurrentPage: number;
  linesOnNextPage: number;
  /** Rule codes the unadjusted break would have violated. */
  violations: Array<"orphan" | "widow" | "keep-together">;
  explanation: string;
}

function requireLineCount(name: string, value: number, min: number): void {
  if (!Number.isInteger(value) || value < min) {
    throw new PrintLayoutError(
      `"${name}" must be a whole number of at least ${min}; got ${value}.`,
    );
  }
}

function requireRules(rules: WidowOrphanRules): void {
  requireLineCount("widowLines", rules.widowLines, 0);
  requireLineCount("orphanLines", rules.orphanLines, 0);
  requireLineCount("minLinesAfterHeading", rules.minLinesAfterHeading, 0);
}

/**
 * Describe where a paragraph breaks given the space left on the
 * current page. This is the decision a paginator would make, as
 * data — applying it (actually moving lines) is a renderer's job.
 *
 * Order of remedies matches Word/print practice: an orphan moves
 * the whole paragraph; a widow first pulls lines back from the
 * current page, and only moves the whole paragraph when pulling
 * back would itself strand an orphan.
 */
export function describeParagraphBreak(
  input: ParagraphBreakInput,
): ParagraphBreakDecision {
  const rules = input.rules ?? STANDARD_RULES;
  requireRules(rules);
  requireLineCount("totalLines", input.totalLines, 1);
  requireLineCount(
    "linesFittingOnCurrentPage", input.linesFittingOnCurrentPage, 0);
  if (input.pageCapacityLines !== undefined) {
    requireLineCount("pageCapacityLines", input.pageCapacityLines, 1);
  }
  const total = input.totalLines;
  const fitting = Math.min(input.linesFittingOnCurrentPage, total);
  const longerThanPage = input.pageCapacityLines !== undefined &&
    total > input.pageCapacityLines;

  if (fitting >= total) {
    return {
      action: "fits",
      linesOnCurrentPage: total,
      linesOnNextPage: 0,
      violations: [],
      explanation:
        `All ${total} line${total === 1 ? "" : "s"} fit on the current page.`,
    };
  }
  if (fitting === 0) {
    return {
      action: "move-all",
      linesOnCurrentPage: 0,
      linesOnNextPage: total,
      violations: [],
      explanation: "No room on the current page; the paragraph starts " +
        "on the next page.",
    };
  }

  const violations: ParagraphBreakDecision["violations"] = [];
  if (input.keepTogether) violations.push("keep-together");
  if (fitting < rules.orphanLines) violations.push("orphan");
  if (total - fitting < rules.widowLines) violations.push("widow");

  if (violations.length === 0) {
    return {
      action: "split",
      linesOnCurrentPage: fitting,
      linesOnNextPage: total - fitting,
      violations,
      explanation:
        `Breaks cleanly: ${fitting} lines on this page, ` +
        `${total - fitting} on the next.`,
    };
  }

  // A paragraph longer than a full page cannot move whole; it must
  // split somewhere, so report the least-bad split at the natural
  // break and name the rule it cannot satisfy.
  if (longerThanPage) {
    return {
      action: "split",
      linesOnCurrentPage: fitting,
      linesOnNextPage: total - fitting,
      violations,
      explanation:
        `The paragraph is longer than a full page ` +
        `(${total} lines, page holds ${input.pageCapacityLines}), so it ` +
        `must split at ${fitting} lines despite the ` +
        `${violations.join(" and ")} rule.`,
    };
  }

  if (input.keepTogether) {
    return {
      action: "move-all",
      linesOnCurrentPage: 0,
      linesOnNextPage: total,
      violations,
      explanation:
        "Keep-together: the whole paragraph moves to the next page " +
        "rather than splitting.",
    };
  }

  if (fitting < rules.orphanLines) {
    return {
      action: "move-all",
      linesOnCurrentPage: 0,
      linesOnNextPage: total,
      violations,
      explanation:
        `Only ${fitting} line${fitting === 1 ? "" : "s"} would stay at ` +
        `the bottom of the page (orphan; minimum ${rules.orphanLines}), ` +
        "so the whole paragraph moves to the next page.",
    };
  }

  // Widow: pull lines back so the next page starts with widowLines.
  const pulledBack = rules.widowLines - (total - fitting);
  const linesHere = fitting - pulledBack;
  if (linesHere >= rules.orphanLines && linesHere > 0) {
    return {
      action: "split-adjusted",
      linesOnCurrentPage: linesHere,
      linesOnNextPage: total - linesHere,
      violations,
      explanation:
        `Only ${total - fitting} line${total - fitting === 1 ? "" : "s"} ` +
        `would carry to the next page (widow; minimum ` +
        `${rules.widowLines}), so ${pulledBack} ` +
        `line${pulledBack === 1 ? "" : "s"} pull${pulledBack === 1 ? "s" : ""} ` +
        `back: ${linesHere} lines here, ${total - linesHere} on the next page.`,
    };
  }
  return {
    action: "move-all",
    linesOnCurrentPage: 0,
    linesOnNextPage: total,
    violations,
    explanation:
      "Any split strands a widow or an orphan (the paragraph is too " +
      "short to satisfy both), so the whole paragraph moves to the " +
      "next page.",
  };
}

export interface HeadingPlacementInput {
  /** Lines the heading itself occupies. */
  headingLines: number;
  /** Lines that fit in the space left on the current page. */
  linesFittingOnCurrentPage: number;
  rules?: WidowOrphanRules;
}

export interface HeadingPlacementDecision {
  action: "keep" | "move";
  explanation: string;
}

/**
 * Describe whether a heading may stay at the bottom of the current
 * page: it needs its own lines plus minLinesAfterHeading lines of
 * what follows, or it moves with its text to the next page.
 */
export function describeHeadingPlacement(
  input: HeadingPlacementInput,
): HeadingPlacementDecision {
  const rules = input.rules ?? STANDARD_RULES;
  requireRules(rules);
  requireLineCount("headingLines", input.headingLines, 1);
  requireLineCount(
    "linesFittingOnCurrentPage", input.linesFittingOnCurrentPage, 0);
  if (!rules.keepHeadingWithNext) {
    return {
      action: "keep",
      explanation: "Keep-heading-with-next is off; the heading may " +
        "end a page.",
    };
  }
  const needed = input.headingLines + rules.minLinesAfterHeading;
  if (input.linesFittingOnCurrentPage >= needed) {
    return {
      action: "keep",
      explanation:
        `The heading (${input.headingLines} ` +
        `line${input.headingLines === 1 ? "" : "s"}) plus ` +
        `${rules.minLinesAfterHeading} following lines fit here.`,
    };
  }
  return {
    action: "move",
    explanation:
      `Only ${input.linesFittingOnCurrentPage} lines fit here but the ` +
      `heading needs ${needed} (itself plus ` +
      `${rules.minLinesAfterHeading} following), so it moves to the ` +
      "next page with its text.",
  };
}

/* ------------------------------------------------------------------ */
/* Validation of untrusted layout data                                 */
/* ------------------------------------------------------------------ */

export interface PrintLayoutIssue {
  code: string;
  field: string;
  message: string;
  severity: "error" | "warning";
}

export type PrintLayoutValidation =
  | { ok: true; layout: PrintLayoutSetup; issues: PrintLayoutIssue[] }
  | { ok: false; issues: PrintLayoutIssue[] };

export const MAX_MARGIN_PT = 432; // 6 in
export const MAX_GUTTER_PT = 144; // 2 in
export const MIN_CUSTOM_PAGE_PT = 72; // 1 in
export const MAX_CUSTOM_PAGE_PT = 1224; // 17 in (tabloid long edge)
export const MAX_WIDOW_ORPHAN_LINES = 10;
/** Below this a margin risks the printer's unprintable edge. */
export const PRINTER_SAFE_MARGIN_PT = 18; // 0.25 in

const SETUP_FIELDS: readonly string[] = [
  "pageSizeId", "customWidthPt", "customHeightPt", "orientation",
  "margins", "mirrorMargins", "widowOrphan",
];
const MARGIN_FIELDS: readonly string[] = [
  "topPt", "rightPt", "bottomPt", "leftPt",
  "headerPt", "footerPt", "gutterPt",
];
const RULE_FIELDS: readonly string[] = [
  "widowLines", "orphanLines",
  "keepHeadingWithNext", "minLinesAfterHeading",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function issue(
  issues: PrintLayoutIssue[], code: string, field: string,
  message: string, severity: "error" | "warning" = "error",
): void {
  issues.push({ code, field, message, severity });
}

function cleanLength(
  issues: PrintLayoutIssue[],
  raw: Record<string, unknown>,
  field: string,
  path: string,
  maxPt: number,
): number | undefined {
  const value = raw[field];
  if (typeof value !== "number" || !Number.isFinite(value) ||
      value < 0 || value > maxPt) {
    issue(issues, "bad-length", path,
      `"${path}" must be a number of points between 0 and ${maxPt}.`);
    return undefined;
  }
  return round2(value);
}

/**
 * Validate untrusted layout-shaped data (a stored/imported custom
 * setup). Collects every issue; unknown fields are rejected, never
 * silently ignored — a layout must not promise behavior no
 * renderer has. Warnings (printer-safe margins, a header inside
 * the text area, mirroring that changes nothing) do not block:
 * the normalized, frozen layout is returned alongside them.
 */
export function validatePrintLayout(
  input: unknown,
): PrintLayoutValidation {
  const issues: PrintLayoutIssue[] = [];
  if (!isRecord(input)) {
    issue(issues, "not-object", "", "A print layout must be an object.");
    return { ok: false, issues };
  }
  for (const key of Object.keys(input)) {
    if (!SETUP_FIELDS.includes(key)) {
      issue(issues, "unknown-field", key,
        `"${key}" is not a print layout field.`);
    }
  }

  let pageSizeId: PrintLayoutSetup["pageSizeId"] | undefined;
  if (input.pageSizeId === "custom" ||
      (typeof input.pageSizeId === "string" &&
        (PAGE_SIZE_IDS as readonly string[]).includes(input.pageSizeId))) {
    pageSizeId = input.pageSizeId as PrintLayoutSetup["pageSizeId"];
  } else {
    issue(issues, "bad-page-size", "pageSizeId",
      `"pageSizeId" must be one of: ${PAGE_SIZE_IDS.join(", ")}, custom.`);
  }

  let customWidthPt: number | undefined;
  let customHeightPt: number | undefined;
  if (pageSizeId === "custom") {
    for (const field of ["customWidthPt", "customHeightPt"] as const) {
      const value = input[field];
      if (typeof value !== "number" || !Number.isFinite(value) ||
          value < MIN_CUSTOM_PAGE_PT || value > MAX_CUSTOM_PAGE_PT) {
        issue(issues, "bad-custom-size", field,
          `"${field}" must be between ${MIN_CUSTOM_PAGE_PT} and ` +
          `${MAX_CUSTOM_PAGE_PT} points for a custom page size.`);
      } else if (field === "customWidthPt") {
        customWidthPt = round2(value);
      } else {
        customHeightPt = round2(value);
      }
    }
  } else if (pageSizeId !== undefined &&
      (input.customWidthPt !== undefined ||
        input.customHeightPt !== undefined)) {
    issue(issues, "custom-size-not-custom", "customWidthPt",
      "Custom dimensions only apply when \"pageSizeId\" is \"custom\"; " +
      "they would otherwise be silently ignored.");
  }

  let orientation: PageOrientation | undefined;
  if (input.orientation === "portrait" || input.orientation === "landscape") {
    orientation = input.orientation;
  } else {
    issue(issues, "bad-orientation", "orientation",
      "\"orientation\" must be \"portrait\" or \"landscape\".");
  }

  let margins: PrintMargins | undefined;
  if (!isRecord(input.margins)) {
    issue(issues, "bad-margins", "margins",
      `"margins" must be an object with ${MARGIN_FIELDS.join(", ")}.`);
  } else {
    for (const key of Object.keys(input.margins)) {
      if (!MARGIN_FIELDS.includes(key)) {
        issue(issues, "unknown-field", `margins.${key}`,
          `"margins.${key}" is not a margin field.`);
      }
    }
    const parsed = {} as Record<string, number | undefined>;
    let valid = true;
    for (const field of MARGIN_FIELDS) {
      const max = field === "gutterPt" ? MAX_GUTTER_PT : MAX_MARGIN_PT;
      parsed[field] = cleanLength(
        issues, input.margins, field, `margins.${field}`, max);
      if (parsed[field] === undefined) valid = false;
    }
    if (valid) {
      margins = {
        topPt: parsed.topPt!, rightPt: parsed.rightPt!,
        bottomPt: parsed.bottomPt!, leftPt: parsed.leftPt!,
        headerPt: parsed.headerPt!, footerPt: parsed.footerPt!,
        gutterPt: parsed.gutterPt!,
      };
    }
  }

  let mirrorMargins: boolean | undefined;
  if (typeof input.mirrorMargins === "boolean") {
    mirrorMargins = input.mirrorMargins;
  } else {
    issue(issues, "bad-boolean", "mirrorMargins",
      "\"mirrorMargins\" must be true or false.");
  }

  let widowOrphan: WidowOrphanRules | undefined;
  if (!isRecord(input.widowOrphan)) {
    issue(issues, "bad-rules", "widowOrphan",
      `"widowOrphan" must be an object with ${RULE_FIELDS.join(", ")}.`);
  } else {
    for (const key of Object.keys(input.widowOrphan)) {
      if (!RULE_FIELDS.includes(key)) {
        issue(issues, "unknown-field", `widowOrphan.${key}`,
          `"widowOrphan.${key}" is not a widow/orphan rule field.`);
      }
    }
    const parsed = {} as Record<string, number | undefined>;
    let valid = true;
    for (const field of ["widowLines", "orphanLines", "minLinesAfterHeading"]) {
      const value = input.widowOrphan[field];
      if (typeof value !== "number" || !Number.isInteger(value) ||
          value < 0 || value > MAX_WIDOW_ORPHAN_LINES) {
        issue(issues, "bad-line-count", `widowOrphan.${field}`,
          `"widowOrphan.${field}" must be a whole number between 0 ` +
          `and ${MAX_WIDOW_ORPHAN_LINES}.`);
        valid = false;
      } else {
        parsed[field] = value;
      }
    }
    let keepHeadingWithNext: boolean | undefined;
    if (typeof input.widowOrphan.keepHeadingWithNext === "boolean") {
      keepHeadingWithNext = input.widowOrphan.keepHeadingWithNext;
    } else {
      issue(issues, "bad-boolean", "widowOrphan.keepHeadingWithNext",
        "\"widowOrphan.keepHeadingWithNext\" must be true or false.");
      valid = false;
    }
    if (valid && keepHeadingWithNext !== undefined) {
      widowOrphan = {
        widowLines: parsed.widowLines!,
        orphanLines: parsed.orphanLines!,
        keepHeadingWithNext,
        minLinesAfterHeading: parsed.minLinesAfterHeading!,
      };
    }
  }

  if (margins !== undefined) {
    for (const field of ["topPt", "rightPt", "bottomPt", "leftPt"] as const) {
      if (margins[field] < PRINTER_SAFE_MARGIN_PT) {
        issue(issues, "margin-below-printer-safe", `margins.${field}`,
          `"margins.${field}" is under ${PRINTER_SAFE_MARGIN_PT}pt ` +
          "(0.25 in); many printers cannot print that close to the edge.",
          "warning");
      }
    }
    if (margins.headerPt > margins.topPt) {
      issue(issues, "header-inside-text", "margins.headerPt",
        "The header distance exceeds the top margin, so the header " +
        "would sit inside the text area.", "warning");
    }
    if (margins.footerPt > margins.bottomPt) {
      issue(issues, "footer-inside-text", "margins.footerPt",
        "The footer distance exceeds the bottom margin, so the footer " +
        "would sit inside the text area.", "warning");
    }
    if (mirrorMargins === true && margins.leftPt === margins.rightPt &&
        margins.gutterPt === 0) {
      issue(issues, "mirror-has-no-effect", "mirrorMargins",
        "Mirroring changes nothing when left and right margins are " +
        "equal and there is no gutter.", "warning");
    }
  }
  if (widowOrphan !== undefined && !widowOrphan.keepHeadingWithNext &&
      widowOrphan.minLinesAfterHeading > 0) {
    issue(issues, "heading-lines-unused", "widowOrphan.minLinesAfterHeading",
      "\"minLinesAfterHeading\" has no effect while " +
      "\"keepHeadingWithNext\" is false.", "warning");
  }

  // Cross-field geometry: the text area must exist on both a recto
  // and a verso page (mirroring/gutter move the inside edge).
  let layout: PrintLayoutSetup | undefined;
  if (pageSizeId !== undefined && orientation !== undefined &&
      margins !== undefined && mirrorMargins !== undefined &&
      widowOrphan !== undefined &&
      (pageSizeId !== "custom" ||
        (customWidthPt !== undefined && customHeightPt !== undefined))) {
    layout = {
      pageSizeId,
      ...(pageSizeId === "custom" ? { customWidthPt, customHeightPt } : {}),
      orientation,
      margins,
      mirrorMargins,
      widowOrphan,
    };
    for (const pageNumber of [1, 2]) {
      const box = contentBox(layout, pageNumber);
      if (box.widthPt <= 0 || box.heightPt <= 0) {
        issue(issues, "no-text-area", "margins",
          `Margins leave no text area on page ${pageNumber} ` +
          `(${box.widthPt} × ${box.heightPt}pt).`);
      } else if (box.widthPt < 144 || box.heightPt < 144) {
        issue(issues, "tiny-text-area", "margins",
          `The text area on page ${pageNumber} is very small ` +
          `(${box.widthPt} × ${box.heightPt}pt).`, "warning");
      }
    }
  }

  if (layout === undefined ||
      issues.some((entry) => entry.severity === "error")) {
    return { ok: false, issues };
  }
  return { ok: true, layout: freezeSetup(layout), issues };
}

/* ------------------------------------------------------------------ */
/* Resolving a preset plus overrides                                   */
/* ------------------------------------------------------------------ */

export interface PrintLayoutOverrides {
  pageSizeId?: PrintLayoutSetup["pageSizeId"];
  customWidthPt?: number;
  customHeightPt?: number;
  orientation?: PageOrientation;
  margins?: Partial<PrintMargins>;
  mirrorMargins?: boolean;
  widowOrphan?: Partial<WidowOrphanRules>;
}

/**
 * A preset (or setup) with caller overrides applied, validated as
 * a whole: an override that leaves no text area, or custom
 * dimensions on a named size, throws PrintLayoutError naming every
 * error instead of producing a layout no renderer could honor.
 * The result is a fresh frozen setup; inputs are never mutated.
 */
export function resolvePrintLayout(
  presetOrId: PrintLayoutPreset | PrintLayoutSetup | string,
  overrides: PrintLayoutOverrides = {},
): PrintLayoutSetup {
  const base = typeof presetOrId === "string"
    ? requirePrintLayoutPreset(presetOrId)
    : presetOrId;
  const candidate: Record<string, unknown> = {
    pageSizeId: overrides.pageSizeId ?? base.pageSizeId,
    orientation: overrides.orientation ?? base.orientation,
    margins: { ...base.margins, ...overrides.margins },
    mirrorMargins: overrides.mirrorMargins ?? base.mirrorMargins,
    widowOrphan: { ...base.widowOrphan, ...overrides.widowOrphan },
  };
  // Switching away from a custom size drops the inherited custom
  // dimensions (there is no override spelling for "clear them");
  // explicitly overridden dimensions are still validated as-is.
  const switchedToNamed = overrides.pageSizeId !== undefined &&
    overrides.pageSizeId !== "custom";
  const customWidthPt = overrides.customWidthPt ??
    (switchedToNamed ? undefined : base.customWidthPt);
  const customHeightPt = overrides.customHeightPt ??
    (switchedToNamed ? undefined : base.customHeightPt);
  if (customWidthPt !== undefined) candidate.customWidthPt = customWidthPt;
  if (customHeightPt !== undefined) candidate.customHeightPt = customHeightPt;
  const result = validatePrintLayout(candidate);
  if (!result.ok) {
    const errors = result.issues
      .filter((entry) => entry.severity === "error")
      .map((entry) => entry.message);
    throw new PrintLayoutError(
      `Invalid print layout: ${errors.join(" ")}`);
  }
  return result.layout;
}
