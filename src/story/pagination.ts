// VersoPad M12 story engine — screenplay pagination estimate extensions
// (docs/detailed/B-m12-m13.md §1.9 M12-11). The core estimator already
// lives in src/screenplay/fountain.ts (wrap widths, dual dialogue,
// (MORE)/(CONT'D) reservation, scene/act break rules, eighth-page
// reporting); this module adds pure functions on top of it: page setups
// (Letter/A4/custom geometry), per-scene page spans, page-break
// warnings a writer can act on, and runtime estimates with their
// assumptions stated. Everything here is an estimate model, labeled as
// such — page ≈ minute is a convention of one tradition, not a law.

import {
  paginateScreenplay,
  type PaginationOptions,
  type ScreenplayElement,
  type ScreenplayPagination,
} from "../screenplay/fountain";

/* ---------------- Page setups ---------------- */

export interface PageSetup {
  id: string;
  name: string;
  widthIn: number;
  heightIn: number;
  linesPerPage: number;
  note: string;
}

export const PAGE_SETUPS: readonly PageSetup[] = [
  {
    id: "letter", name: "US Letter", widthIn: 8.5, heightIn: 11,
    linesPerPage: 55,
    note: "The common North American screenplay page at 12pt Courier-style metrics.",
  },
  {
    id: "a4", name: "A4", widthIn: 8.27, heightIn: 11.69,
    linesPerPage: 58,
    note: "A4 is taller than Letter, so the same margins hold roughly three more lines; page counts run lower than Letter for the same script.",
  },
];

export const pageSetupById = (id: string): PageSetup | null =>
  PAGE_SETUPS.find((s) => s.id === id) ?? null;

/** Lines per page from geometry: usable height × lines per inch
 *  (6 at 12pt single spacing). Clamped to the estimator's 20..80 range. */
export function linesForPageGeometry(
  heightIn: number,
  topMarginIn = 1,
  bottomMarginIn = 1,
  linesPerInch = 6,
): number {
  const usable = Math.max(0, heightIn - topMarginIn - bottomMarginIn);
  return Math.max(20, Math.min(80, Math.floor(usable * linesPerInch)));
}

export function customPageSetup(
  name: string, widthIn: number, heightIn: number,
  topMarginIn = 1, bottomMarginIn = 1,
): PageSetup {
  return {
    id: "custom", name: name.trim() || "Custom page",
    widthIn, heightIn,
    linesPerPage: linesForPageGeometry(heightIn, topMarginIn, bottomMarginIn),
    note: "Derived from page height and margins at 6 lines per inch; an estimate, like every setup here.",
  };
}

export interface SetupEstimate {
  setup: PageSetup;
  pagination: ScreenplayPagination;
  label: string;
}

export function estimateWithSetup(
  elements: readonly ScreenplayElement[],
  setup: PageSetup,
  options: Omit<PaginationOptions, "linesPerPage"> = {},
): SetupEstimate {
  const pagination = paginateScreenplay(elements, {
    ...options, linesPerPage: setup.linesPerPage,
  });
  return {
    setup, pagination,
    label: `${setup.name}: ${pagination.label}`,
  };
}

/** The same script under several setups, in request order — for writers
 *  submitting across Letter/A4 regions. No setup is presented as the
 *  standard the others deviate from. */
export function comparePageSetups(
  elements: readonly ScreenplayElement[],
  setups: readonly PageSetup[] = PAGE_SETUPS,
  options: Omit<PaginationOptions, "linesPerPage"> = {},
): SetupEstimate[] {
  return setups.map((setup) => estimateWithSetup(elements, setup, options));
}

/** Eighth-page label: 12.375 -> "12 3/8", 0.5 -> "1/2", 4 -> "4". */
export function eighthLabel(pages: number): string {
  if (!Number.isFinite(pages) || pages <= 0) return "0";
  const eighths = Math.round(pages * 8);
  const whole = Math.floor(eighths / 8);
  const rest = eighths % 8;
  if (rest === 0) return String(whole);
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const d = gcd(rest, 8);
  const fraction = `${rest / d}/${8 / d}`;
  return whole === 0 ? fraction : `${whole} ${fraction}`;
}

/* ---------------- Per-scene page spans ---------------- */

export interface ScenePageSpan {
  /** Index of the scene-heading element. */
  elementIndex: number;
  heading: string;
  /** Fractional start page (1-based), eighth precision. */
  startPage: number;
  /** Fractional page where the next scene starts (or the script ends). */
  endPage: number;
  /** Pages spanned, eighth precision; never negative. */
  pages: number;
  label: string;
}

const toEighth = (v: number) => Math.round(v * 8) / 8;

/** Where each scene falls in the paginated estimate. Positions derive
 *  from element placements, so they agree with the preview by
 *  construction. Material before the first heading is not a scene and
 *  is not reported here. */
export function scenePageSpans(
  elements: readonly ScreenplayElement[],
  pagination: ScreenplayPagination,
): ScenePageSpan[] {
  const lpp = pagination.linesPerPage;
  const fractionAt = (elementIndex: number): number | null => {
    const placement = pagination.placements.find((p) => p.elementIndex === elementIndex);
    if (!placement) return null;
    return (placement.page - 1) + placement.lineOffset / lpp;
  };
  const headings = elements
    .map((el, i) => ({ el, i }))
    .filter(({ el }) => el.type === "scene_heading");
  const lastPage = pagination.pages[pagination.pages.length - 1];
  const scriptEnd = pagination.pageCount === 0
    ? 0
    : (pagination.pageCount - 1) + (lastPage ? lastPage.formattedLines / lpp : 0);
  return headings.map(({ el, i }, h) => {
    const start = fractionAt(i) ?? 0;
    const next = headings[h + 1];
    const end = next ? (fractionAt(next.i) ?? scriptEnd) : scriptEnd;
    const pages = toEighth(Math.max(0, end - start));
    return {
      elementIndex: i,
      heading: el.text,
      startPage: toEighth(start + 1),
      endPage: toEighth(end + 1),
      pages,
      label: `${el.text} — p. ${eighthLabel(start + 1)}, ${eighthLabel(pages)} pp.`,
    };
  });
}

/* ---------------- Page-break warnings ---------------- */

export type PageBreakWarningCode =
  | "heading-near-page-end"
  | "cue-separated-from-dialogue"
  | "transition-at-page-top"
  | "sparse-page";

export interface PageBreakWarning {
  code: PageBreakWarningCode;
  /** 1-based script page the warning concerns. */
  page: number;
  elementIndex: number | null;
  message: string;
}

/** Breaks a writer may want to nudge, described without prescribing:
 *  a heading stranded at a page foot, a character cue separated from its
 *  dialogue, a transition opening a page, a nearly empty page mid-script.
 *  The estimator's widow control already prevents some of these; the
 *  warnings cover what remains visible in the placements. */
export function pageBreakWarnings(
  elements: readonly ScreenplayElement[],
  pagination: ScreenplayPagination,
): PageBreakWarning[] {
  const warnings: PageBreakWarning[] = [];
  const lpp = pagination.linesPerPage;
  const placementOf = new Map(pagination.placements.map((p) => [p.elementIndex, p]));
  const printed = pagination.placements.filter((p) => p.formattedLines > 0);

  elements.forEach((el, i) => {
    const placement = placementOf.get(i);
    if (!placement || placement.formattedLines === 0) return;
    if (el.type === "scene_heading" && placement.lineOffset >= lpp - 2) {
      const next = printed.find((p) => p.elementIndex > i);
      if (next && next.page > placement.page) {
        warnings.push({
          code: "heading-near-page-end", page: placement.page, elementIndex: i,
          message: `"${el.text}" sits at the foot of page ${placement.page} with its scene starting on page ${next.page}; many house styles keep a heading with at least two lines of its scene.`,
        });
      }
    }
    if (el.type === "character") {
      const dialogue = printed.find(
        (p) => p.elementIndex > i &&
          (elements[p.elementIndex].type === "dialogue" ||
            elements[p.elementIndex].type === "parenthetical" ||
            elements[p.elementIndex].type === "lyrics"),
      );
      // Only the immediately following speech block counts.
      const nextPrinted = printed.find((p) => p.elementIndex > i);
      if (dialogue && nextPrinted && dialogue.elementIndex === nextPrinted.elementIndex &&
          dialogue.page > placement.page) {
        warnings.push({
          code: "cue-separated-from-dialogue", page: placement.page, elementIndex: i,
          message: `${el.text}'s cue ends page ${placement.page} and the dialogue starts page ${dialogue.page}; typesetters usually keep a cue with its first dialogue line.`,
        });
      }
    }
    if (el.type === "transition" && placement.lineOffset === 0 && placement.page > 1) {
      warnings.push({
        code: "transition-at-page-top", page: placement.page, elementIndex: i,
        message: `"${el.text}" opens page ${placement.page}; transitions usually sit at the foot of the scene they leave.`,
      });
    }
  });

  pagination.pages.forEach((page, idx) => {
    const isLast = idx === pagination.pages.length - 1;
    if (!isLast && page.formattedLines > 0 && page.formattedLines < lpp * 0.25) {
      warnings.push({
        code: "sparse-page", page: page.pageNumber, elementIndex: null,
        message: `Page ${page.pageNumber} holds ${page.formattedLines} of ${lpp} lines before a break; that is sometimes an act or scene choice and sometimes a stray page break.`,
      });
    }
  });
  return warnings.sort((a, b) =>
    a.page - b.page ||
    (a.elementIndex ?? Infinity) - (b.elementIndex ?? Infinity));
}

/* ---------------- Runtime estimates ---------------- */

export interface RuntimeEstimates {
  /** The page ≈ minute convention, eighth precision. */
  pageConventionMinutes: number;
  dialogueWords: number;
  /** Speaking time for dialogue alone at the stated rate range. Action,
   *  pauses, and visuals are not in this figure — it is a floor with
   *  its assumption attached, not a prediction. */
  dialogueSpeakingMinutes: { low: number; high: number; wordsPerMinute: readonly [number, number] };
  note: string;
}

const countSpokenWords = (text: string): number =>
  (text.replace(/\[\[[\s\S]*?\]\]/g, "").match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) ?? []).length;

export function runtimeEstimates(
  elements: readonly ScreenplayElement[],
  pagination: ScreenplayPagination,
  options: { dialogueWordsPerMinute?: readonly [number, number] } = {},
): RuntimeEstimates {
  const [slow, fast] = options.dialogueWordsPerMinute ?? [130, 160];
  const dialogueWords = elements
    .filter((el) => el.type === "dialogue" || el.type === "lyrics")
    .reduce((sum, el) => sum + countSpokenWords(el.text), 0);
  const round1 = (v: number) => Math.round(v * 10) / 10;
  return {
    pageConventionMinutes: pagination.estimatedPages,
    dialogueWords,
    dialogueSpeakingMinutes: {
      low: round1(dialogueWords / Math.max(1, fast)),
      high: round1(dialogueWords / Math.max(1, slow)),
      wordsPerMinute: [slow, fast],
    },
    note: "Page ≈ minute is a production convention, not a measurement; dialogue speaking time covers spoken words only, at the stated rate, and excludes action and pauses.",
  };
}
