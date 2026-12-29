/*
 * VersoPad responsive viewport system (lane G12) — original code.
 *
 * One shared contract for every Android form factor Jane named
 * (2026-12-28): small / standard / large phones, foldables, tablets,
 * portrait and landscape, split-screen, any aspect ratio, density, or
 * system font scale. The Note10+ (412x915 CSS px) is one reference
 * size in the test matrix, never the target.
 *
 * Design rules:
 * - Pure, typed, dependency-free logic. Layout decisions are DATA
 *   (numbers/enums) that screens/components/tokens consume; no surface
 *   reinvents its own breakpoints. Every milestone surface (library,
 *   canvas, board/binder, screenplay, journal, wordlab, music, sync,
 *   reader, focus, settings/help) gets its decisions from
 *   `layoutFor()` / `surfaceLayoutFor()` below.
 * - Breakpoints are on CSS pixels (= Android dp in the WebView), so
 *   they are already density-independent: a 412dp-wide phone is
 *   "compact" at mdpi and xxxhdpi alike. Density is reported for
 *   hairline/asset decisions only; it never changes layout class.
 * - Breakpoint class comes from the LAYOUT viewport (innerWidth /
 *   innerHeight — what CSS media queries see, and what split-screen
 *   resizes). The VISUAL viewport only feeds keyboard-inset math, so
 *   opening the keyboard never flips a breakpoint or reflows columns.
 * - Foldable posture is a size-only HEURISTIC, honestly labelled:
 *   there is no hinge API in the WebView, so this module never claims
 *   to detect a fold. It only flags sizes where a dual-pane or
 *   tabletop-style arrangement would also suit a foldable.
 * - CSS alignment (H4 reconciliation, docs/lanes/H4-responsive-
 *   reconcile.md): BREAKPOINTS / MEDIA_QUERIES / caps here are the
 *   one source of truth and src/design/*.css renders exactly these
 *   numbers — sheet presentation (bottom compact portrait, centered
 *   dialog portrait >=600, side sheet landscape), sheet/panel/content
 *   caps, library columns 1/2/3 by class, --vp-safe-* insets. If CSS
 *   and this file ever disagree, that is a bug in one of them, pinned
 *   by tests/responsive.test.ts reading the CSS files.
 */

import { useEffect, useMemo, useState } from "react";

/* ------------------------------- constants ------------------------------ */

/** Width breakpoints (CSS px). compact < 600 <= medium < 840 <= expanded. */
export const BREAKPOINTS = {
  mediumMinWidthPx: 600,
  expandedMinWidthPx: 840,
  /** Height at/below this is "short" (phone landscape, split-screen).
   *  Matches the design lane's `@media (max-height: 500px)` (G10). */
  shortHeightMaxPx: 500,
} as const;

/** Media-query strings for the design lane to mirror verbatim. */
export const MEDIA_QUERIES = {
  compact: "(max-width: 599.98px)",
  medium: "(min-width: 600px) and (max-width: 839.98px)",
  expanded: "(min-width: 840px)",
  shortHeight: "(max-height: 500px)",
  landscape: "(orientation: landscape)",
  portrait: "(orientation: portrait)",
  /** Sheet presentation (H4): global.css mirrors these verbatim. */
  centeredDialog: "(orientation: portrait) and (min-width: 600px)",
  sideSheet:
    "(orientation: landscape) and (min-width: 600px), " +
    "(orientation: landscape) and (min-width: 560px) and (max-height: 500px)",
} as const;

/**
 * Column-width caps (H4: one source per surface, tokens.css mirrors).
 * Editor = --vp-editor-max-width 42rem. Reader 720 is a reading
 * measure, deliberately narrower than the shell content cap. Library
 * measure is the G6 shipped measure (860 medium / 1120 expanded),
 * now owned here and wired inline by LibraryScreen.
 */
export const COLUMN_CAPS = {
  editorRem: 42,
  readerPx: 720,
  contentPx: 760,
  screenplayPx: 640,
  journalPx: 680,
  formPx: 640,
  widePx: 1200,
  libraryMediumPx: 860,
  libraryExpandedPx: 1120,
} as const;

/**
 * Shell caps by breakpoint class = --vp-content-max-width AND
 * --vp-panel-max-width tokens (identical progressions in tokens.css):
 * the generic content column (.vp-container, stats/rail bars) and
 * the inline panel shell (.vp-panel-shell, board/binder/entity).
 * Sheets are NOT panel shells; they use SHEET_CAPS below.
 */
export const SHELL_CAPS: Record<BreakpointClass, number> = {
  compact: 760,
  medium: 820,
  expanded: 920,
};

/**
 * Sheet width caps by presentation = --vp-sheet-max-width token,
 * which tokens.css now shifts by presentation media query (not by
 * width class): bottom <=760, centered dialog <=560 (backdrop pads
 * 24px/side, so also <= width-48), side <=420 and <=45% of width.
 * global.css renders exactly this geometry.
 */
export const SHEET_CAPS = {
  bottomPx: 760,
  centeredPx: 560,
  sidePx: 420,
  sideWidthFraction: 0.45,
} as const;

/**
 * Auto-fill card grids (.vp-grid-cards, board) = --vp-card-min-width
 * token. Growth stops at 11rem (H4): the old 12rem expanded step
 * made auto-fill columns dip 4->3 crossing 840px. 10rem compact /
 * 11rem medium+ keeps column count monotonic in width.
 */
export const CARD_GRID = {
  minCardWidthRemCompact: 10,
  minCardWidthRemMediumPlus: 11,
  gapPx: 12,
} as const;

/**
 * Library document grid columns (H4 decision: G6 cap wins over the
 * G12 auto-fill counts). Document cards carry title + meta + search
 * snippet + a Read action; at 412px two columns would squeeze cards
 * to ~184px and at 1280px six columns to ~165px, both unreadable
 * for snippets. 1/2/3 by breakpoint class keeps cards >= ~280px,
 * is monotonic (no dip at 840), and matches the shipped 0.8.0
 * library exactly — LibraryScreen now drives it from here inline.
 */
export const LIBRARY_GRID = {
  gapPx: 12,
  maxColumns: 3,
  columnsByBreakpoint: { compact: 1, medium: 2, expanded: 3 },
} as const;

/**
 * Android system font-scale guidance. The OS allows roughly
 * 0.85x–2.0x. Chrome (toolbars, rails, stats) growth is capped so
 * controls stay reachable, but the writing surface itself is never
 * capped below what the user asked for — that is their text.
 */
export const FONT_SCALE_GUIDANCE = {
  min: 0.85,
  uiMax: 1.3,
  editorMax: 2.0,
  /** At/above this, treat as large-text layout (fewer columns). */
  largeTextThreshold: 1.3,
} as const;

/** SSR / pre-hydration fallback: a standard compact phone, not a target. */
export const DEFAULT_VIEWPORT: Readonly<ViewportSize> = Object.freeze({
  widthPx: 360,
  heightPx: 640,
});

/* --------------------------------- types -------------------------------- */

export interface ViewportSize {
  widthPx: number;
  heightPx: number;
}

export type BreakpointClass = "compact" | "medium" | "expanded";
export type Orientation = "portrait" | "landscape";
/** Material-style height classes; "short" is the one layout acts on. */
export type HeightClass = "short" | "medium" | "tall";

export type SheetPresentation = "bottom" | "side" | "centered-dialog";
export type RailState = "visible" | "collapsed" | "hidden";
export type ChromeDensity = "full" | "compact" | "minimal";

/** Every milestone surface that consumes this contract. */
export type SurfaceId =
  | "library"
  | "canvas"
  | "board-binder"
  | "screenplay"
  | "journal"
  | "wordlab"
  | "music"
  | "sync"
  | "reader"
  | "focus"
  | "settings-help";

export const SURFACE_IDS: readonly SurfaceId[] = [
  "library",
  "canvas",
  "board-binder",
  "screenplay",
  "journal",
  "wordlab",
  "music",
  "sync",
  "reader",
  "focus",
  "settings-help",
] as const;

export type DensityBucket =
  | "mdpi"
  | "hdpi"
  | "xhdpi"
  | "xxhdpi"
  | "xxxhdpi";

/**
 * Size-only foldable heuristic. `basis: "size-only"` is part of the
 * type so no caller can mistake this for hinge detection.
 */
export interface PostureHint {
  hint: "none" | "dual-pane-candidate" | "tabletop-candidate";
  confidence: "none" | "low";
  basis: "size-only";
  note: string;
}

export interface ViewportInfo {
  size: ViewportSize;
  breakpoint: BreakpointClass;
  orientation: Orientation;
  heightClass: HeightClass;
  /** Landscape with short height: chrome must give space back. */
  shortHeight: boolean;
  /** width / height, rounded to 3 decimals for stable comparisons. */
  aspectRatio: number;
  /** null when the caller did not supply a devicePixelRatio. */
  densityBucket: DensityBucket | null;
  /** CSS px for a true 1-device-px hairline; null without a DPR. */
  hairlinePx: number | null;
  posture: PostureHint;
}

/** Per-surface decisions, all derived from the one shared core. */
export interface SurfaceLayout {
  surface: SurfaceId;
  /** Grid/list columns for this surface (1 = single column). */
  columns: number;
  /** Side-by-side panes (list+detail, nav+content, two-page reader). */
  panes: 1 | 2;
  /** Cap for the main content column; null = full-bleed width. */
  maxContentWidthPx: number | null;
  /** How this surface's panels/sheets present at this size. */
  panelPresentation: SheetPresentation;
  panelMaxWidthPx: number;
  rail: RailState;
  gutterPx: number;
  chrome: ChromeDensity;
}

export interface LayoutDecisions {
  breakpoint: BreakpointClass;
  orientation: Orientation;
  shortHeight: boolean;
  gutterPx: number;
  libraryColumns: number;
  editorMaxWidthPx: number;
  readerMaxWidthPx: number;
  sheetPresentation: SheetPresentation;
  sheetMaxWidthPx: number;
  /** Fraction of app height the sheet may use: bottom 0.88 (0.96
   *  short), centered 0.88, side 1 (full height beside content). */
  sheetMaxHeightFraction: number;
  /** Generic content column cap = --vp-content-max-width token. */
  contentMaxWidthPx: number;
  /** Inline panel shell cap = --vp-panel-max-width token. */
  panelShellMaxWidthPx: number;
  /** Structure rail (canvas sections): full labels vs chip strip. */
  structureRail: Exclude<RailState, "hidden">;
  panelMaxWidthPx: number;
  /** True when system font scale is in large-text territory. */
  largeText: boolean;
  surfaces: Record<SurfaceId, SurfaceLayout>;
}

export interface LayoutOptions {
  /** Android system font scale (1 = default). Default 1. */
  fontScale?: number;
  /** Root font size for rem-based caps. Default 16. */
  rootFontSizePx?: number;
  /** window.devicePixelRatio, for density reporting only. */
  devicePixelRatio?: number;
}

/* ------------------------------ sanitizing ------------------------------ */

function positiveOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Never throws: damaged dimensions fall back per-axis to the default. */
export function normalizeSize(
  size: Partial<ViewportSize> | null | undefined,
): ViewportSize {
  return {
    widthPx: positiveOr(size?.widthPx, DEFAULT_VIEWPORT.widthPx),
    heightPx: positiveOr(size?.heightPx, DEFAULT_VIEWPORT.heightPx),
  };
}

/* ----------------------------- classification --------------------------- */

export function breakpointForWidth(widthPx: number): BreakpointClass {
  const width = positiveOr(widthPx, DEFAULT_VIEWPORT.widthPx);
  if (width >= BREAKPOINTS.expandedMinWidthPx) return "expanded";
  if (width >= BREAKPOINTS.mediumMinWidthPx) return "medium";
  return "compact";
}

export function heightClassFor(heightPx: number): HeightClass {
  const height = positiveOr(heightPx, DEFAULT_VIEWPORT.heightPx);
  if (height <= BREAKPOINTS.shortHeightMaxPx) return "short";
  if (height < 900) return "medium";
  return "tall";
}

/** Square counts as portrait (the safer single-column default). */
export function orientationFor(size: ViewportSize): Orientation {
  const { widthPx, heightPx } = normalizeSize(size);
  return widthPx > heightPx ? "landscape" : "portrait";
}

export function densityBucketFor(
  devicePixelRatio: number | undefined,
): DensityBucket | null {
  if (
    devicePixelRatio === undefined ||
    !Number.isFinite(devicePixelRatio) ||
    devicePixelRatio <= 0
  ) {
    return null;
  }
  // Android buckets at 1 / 1.5 / 2 / 3 / 4, split at midpoints.
  if (devicePixelRatio < 1.25) return "mdpi";
  if (devicePixelRatio < 1.75) return "hdpi";
  if (devicePixelRatio < 2.5) return "xhdpi";
  if (devicePixelRatio < 3.5) return "xxhdpi";
  return "xxxhdpi";
}

/**
 * Foldable-ish posture from size alone. A wide-short landscape window
 * COULD be a half-folded tabletop foldable — or any phone in
 * landscape; a medium/expanded window COULD be an open foldable — or
 * a tablet. The hint only licenses layouts that are also correct for
 * the non-foldable explanation (dual pane, no critical bottom-anchored
 * controls in the hinge band). It never asserts a hinge exists.
 */
export function postureHintFor(size: ViewportSize): PostureHint {
  const { widthPx, heightPx } = normalizeSize(size);
  const aspect = widthPx / heightPx;
  if (widthPx >= 560 && heightPx < 600 && aspect >= 1.3) {
    return {
      hint: "tabletop-candidate",
      confidence: "low",
      basis: "size-only",
      note: "Wide-short landscape: could be tabletop fold or phone landscape. Keep critical controls out of the vertical middle band; side sheets preferred.",
    };
  }
  if (widthPx >= BREAKPOINTS.mediumMinWidthPx) {
    return {
      hint: "dual-pane-candidate",
      confidence: "low",
      basis: "size-only",
      note: "Medium/expanded width: could be open foldable or tablet. Dual-pane layouts are safe either way.",
    };
  }
  return {
    hint: "none",
    confidence: "none",
    basis: "size-only",
    note: "Compact width: single pane regardless of device type.",
  };
}

export function classifyViewport(
  size: Partial<ViewportSize> | null | undefined,
  options: LayoutOptions = {},
): ViewportInfo {
  const normalized = normalizeSize(size);
  const dpr =
    options.devicePixelRatio !== undefined &&
    Number.isFinite(options.devicePixelRatio) &&
    options.devicePixelRatio > 0
      ? options.devicePixelRatio
      : null;
  return {
    size: normalized,
    breakpoint: breakpointForWidth(normalized.widthPx),
    orientation: orientationFor(normalized),
    heightClass: heightClassFor(normalized.heightPx),
    shortHeight: normalized.heightPx <= BREAKPOINTS.shortHeightMaxPx,
    aspectRatio:
      Math.round((normalized.widthPx / normalized.heightPx) * 1000) / 1000,
    densityBucket: densityBucketFor(options.devicePixelRatio),
    hairlinePx: dpr === null ? null : 1 / dpr,
    posture: postureHintFor(normalized),
  };
}

/* ------------------------------- font scale ----------------------------- */

export type FontScaleSurface = "ui" | "editor" | "reader";

/**
 * Clamp a system font scale for a surface kind. UI chrome caps at
 * 1.3x so toolbars/rails cannot push content off a small phone; the
 * writing/reading surface honors up to 2.0x. Nothing shrinks below
 * 0.85x. Non-finite input is treated as 1.
 */
export function clampFontScale(
  fontScale: number | undefined,
  surface: FontScaleSurface = "ui",
): number {
  const scale =
    fontScale !== undefined && Number.isFinite(fontScale) && fontScale > 0
      ? fontScale
      : 1;
  const max =
    surface === "ui" ? FONT_SCALE_GUIDANCE.uiMax : FONT_SCALE_GUIDANCE.editorMax;
  return clamp(scale, FONT_SCALE_GUIDANCE.min, max);
}

export function effectiveFontSizePx(
  basePx: number,
  fontScale: number | undefined,
  surface: FontScaleSurface = "ui",
): number {
  return positiveOr(basePx, 16) * clampFontScale(fontScale, surface);
}

export function isLargeText(fontScale: number | undefined): boolean {
  return clampFontScale(fontScale, "editor") >= FONT_SCALE_GUIDANCE.largeTextThreshold;
}

/* --------------------------- layout decisions --------------------------- */

function gutterFor(breakpoint: BreakpointClass): number {
  return breakpoint === "compact" ? 16 : 24;
}

/**
 * Library grid columns by breakpoint class (LIBRARY_GRID). Large
 * system text steps one column down (min 1) instead of squeezing
 * card labels/snippets; the class itself never moves. Monotonic
 * non-decreasing in width at any fixed font scale.
 */
export function libraryColumnsFor(
  widthPx: number,
  options: LayoutOptions = {},
): number {
  const width = positiveOr(widthPx, DEFAULT_VIEWPORT.widthPx);
  const columns =
    LIBRARY_GRID.columnsByBreakpoint[breakpointForWidth(width)];
  return isLargeText(options.fontScale)
    ? Math.max(1, columns - 1)
    : columns;
}

function sheetPresentationFor(info: ViewportInfo): SheetPresentation {
  const { widthPx } = info.size;
  // Short landscape (phone landscape / tabletop candidate): a bottom
  // sheet would cover nearly everything; slide from the side.
  if (info.orientation === "landscape" && info.shortHeight && widthPx >= 560) {
    return "side";
  }
  if (info.breakpoint === "compact") return "bottom";
  // Wide landscape has room beside the content; portrait medium/
  // expanded (fold-open, tablets) reads best as a centered dialog.
  if (info.orientation === "landscape") return "side";
  return "centered-dialog";
}

function panelMaxWidthFor(
  presentation: SheetPresentation,
  widthPx: number,
): number {
  switch (presentation) {
    case "bottom":
      return Math.min(widthPx, SHEET_CAPS.bottomPx);
    case "side":
      return Math.round(
        Math.min(SHEET_CAPS.sidePx, widthPx * SHEET_CAPS.sideWidthFraction),
      );
    case "centered-dialog":
      return Math.min(SHEET_CAPS.centeredPx, Math.max(280, widthPx - 48));
  }
}

interface CoreLayout {
  info: ViewportInfo;
  gutterPx: number;
  availablePx: number;
  libraryColumns: number;
  editorMaxWidthPx: number;
  readerMaxWidthPx: number;
  sheetPresentation: SheetPresentation;
  panelMaxWidthPx: number;
  structureRail: Exclude<RailState, "hidden">;
  largeText: boolean;
}

function coreLayout(
  size: Partial<ViewportSize> | null | undefined,
  options: LayoutOptions,
): CoreLayout {
  const info = classifyViewport(size, options);
  const { widthPx } = info.size;
  const gutterPx = gutterFor(info.breakpoint);
  const availablePx = Math.max(240, widthPx - gutterPx * 2);
  const rootFontSizePx = positiveOr(options.rootFontSizePx, 16);
  const sheetPresentation = sheetPresentationFor(info);
  return {
    info,
    gutterPx,
    availablePx,
    libraryColumns: libraryColumnsFor(widthPx, options),
    editorMaxWidthPx: Math.min(
      COLUMN_CAPS.editorRem * rootFontSizePx,
      availablePx,
    ),
    readerMaxWidthPx: Math.min(COLUMN_CAPS.readerPx, availablePx),
    sheetPresentation,
    panelMaxWidthPx: panelMaxWidthFor(sheetPresentation, widthPx),
    // Full labelled rail only when there is width AND height for it;
    // compact phones and short landscape get the collapsed chip strip.
    structureRail:
      info.breakpoint !== "compact" && !info.shortHeight
        ? "visible"
        : "collapsed",
    largeText: isLargeText(options.fontScale),
  };
}

/**
 * Per-surface decisions. Every surface reads the same core (gutter,
 * sheet presentation, rail, column caps); only the surface's own
 * geometry (columns/panes/chrome) varies, by breakpoint class —
 * never by device name.
 */
function surfaceLayout(surface: SurfaceId, core: CoreLayout): SurfaceLayout {
  const { info } = core;
  const bp = info.breakpoint;
  const landscape = info.orientation === "landscape";
  const base: SurfaceLayout = {
    surface,
    columns: 1,
    panes: 1,
    maxContentWidthPx: null,
    panelPresentation: core.sheetPresentation,
    panelMaxWidthPx: core.panelMaxWidthPx,
    rail: core.structureRail,
    gutterPx: core.gutterPx,
    chrome: info.shortHeight ? "compact" : "full",
  };
  switch (surface) {
    case "library":
      return {
        ...base,
        columns: core.libraryColumns,
        // Expanded landscape can hold list + detail preview side by side.
        panes: bp === "expanded" && landscape ? 2 : 1,
        // G6 shipped measure, owned here since H4 and wired inline by
        // LibraryScreen (overrides the scoped .vp-g6-inner CSS).
        maxContentWidthPx: Math.min(
          bp === "expanded"
            ? COLUMN_CAPS.libraryExpandedPx
            : bp === "medium"
              ? COLUMN_CAPS.libraryMediumPx
              : COLUMN_CAPS.contentPx,
          info.size.widthPx,
        ),
        rail: "hidden",
      };
    case "canvas":
      return { ...base, maxContentWidthPx: core.editorMaxWidthPx };
    case "board-binder":
      return {
        ...base,
        // Binder + board panes from medium up; board columns grow with class.
        panes: bp === "compact" ? 1 : 2,
        columns: bp === "compact" ? 1 : bp === "medium" ? 2 : 3,
        maxContentWidthPx:
          bp === "expanded"
            ? Math.min(COLUMN_CAPS.widePx, info.size.widthPx)
            : null,
      };
    case "screenplay":
      return {
        ...base,
        // Courier page measure; outline pane joins on expanded landscape.
        panes: bp === "expanded" && landscape ? 2 : 1,
        maxContentWidthPx: Math.min(COLUMN_CAPS.screenplayPx, core.availablePx),
      };
    case "journal":
      return {
        ...base,
        // Journal entries are text rows: 1 column compact, 2 above
        // (independent of the library cap since H4).
        columns: bp === "compact" ? 1 : 2,
        maxContentWidthPx:
          bp === "compact"
            ? Math.min(COLUMN_CAPS.journalPx, core.availablePx)
            : null,
        rail: "hidden",
      };
    case "wordlab":
      return {
        ...base,
        // Matches design CSS (G10): 2 filter columns compact, 4 above
        // (cells widen on tablets instead of multiplying).
        columns: bp === "compact" ? 2 : 4,
        maxContentWidthPx: Math.min(960, core.availablePx),
        rail: "hidden",
      };
    case "music":
      return {
        ...base,
        // Track list + transport/mixer panes from medium up; the mixer
        // panel follows the shared sheet rule (side in short landscape).
        panes: bp === "compact" ? 1 : 2,
        columns: bp === "compact" ? 1 : bp === "medium" ? 2 : 3,
        maxContentWidthPx:
          bp === "expanded"
            ? Math.min(COLUMN_CAPS.widePx, info.size.widthPx)
            : null,
        rail: "hidden",
      };
    case "sync":
      return {
        ...base,
        // Form-like surface: one readable column at every size.
        maxContentWidthPx: Math.min(COLUMN_CAPS.formPx, core.availablePx),
        rail: "hidden",
      };
    case "reader":
      return {
        ...base,
        // Two-page spread only with real width and height to spare.
        columns:
          info.size.widthPx >= 1100 && landscape && !info.shortHeight ? 2 : 1,
        maxContentWidthPx: core.readerMaxWidthPx,
        rail: "hidden",
        chrome: "minimal",
      };
    case "focus":
      return {
        ...base,
        maxContentWidthPx: core.editorMaxWidthPx,
        rail: "hidden",
        chrome: "minimal",
      };
    case "settings-help":
      return {
        ...base,
        // Nav + content two-pane on expanded; single column below.
        panes: bp === "expanded" ? 2 : 1,
        maxContentWidthPx:
          bp === "expanded"
            ? Math.min(COLUMN_CAPS.widePx, info.size.widthPx)
            : Math.min(720, core.availablePx),
        rail: "hidden",
      };
  }
}

/** Full decision set for a viewport: shared core + every surface. */
export function layoutFor(
  size: Partial<ViewportSize> | null | undefined,
  options: LayoutOptions = {},
): LayoutDecisions {
  const core = coreLayout(size, options);
  const surfaces = Object.fromEntries(
    SURFACE_IDS.map((id) => [id, surfaceLayout(id, core)]),
  ) as Record<SurfaceId, SurfaceLayout>;
  return {
    breakpoint: core.info.breakpoint,
    orientation: core.info.orientation,
    shortHeight: core.info.shortHeight,
    gutterPx: core.gutterPx,
    libraryColumns: core.libraryColumns,
    editorMaxWidthPx: core.editorMaxWidthPx,
    readerMaxWidthPx: core.readerMaxWidthPx,
    sheetPresentation: core.sheetPresentation,
    sheetMaxWidthPx: core.panelMaxWidthPx,
    // Matches global.css (H4): side sheets are full app height;
    // bottom/centered use --vp-sheet-max-height (0.88, 0.96 short).
    sheetMaxHeightFraction:
      core.sheetPresentation === "side"
        ? 1
        : core.info.shortHeight
          ? 0.96
          : 0.88,
    contentMaxWidthPx: SHELL_CAPS[core.info.breakpoint],
    panelShellMaxWidthPx: SHELL_CAPS[core.info.breakpoint],
    structureRail: core.structureRail,
    panelMaxWidthPx: core.panelMaxWidthPx,
    largeText: core.largeText,
    surfaces,
  };
}

/** One surface's decisions without building the whole record. */
export function surfaceLayoutFor(
  surface: SurfaceId,
  size: Partial<ViewportSize> | null | undefined,
  options: LayoutOptions = {},
): SurfaceLayout {
  return surfaceLayout(surface, coreLayout(size, options));
}

/* ------------------------- safe-area / keyboard ------------------------- */

export interface Insets {
  topPx: number;
  rightPx: number;
  bottomPx: number;
  leftPx: number;
}

export const ZERO_INSETS: Readonly<Insets> = Object.freeze({
  topPx: 0,
  rightPx: 0,
  bottomPx: 0,
  leftPx: 0,
});

/** Negative / non-finite inset values become 0; never throws. */
export function normalizeInsets(
  insets: Partial<Insets> | null | undefined,
): Insets {
  const clean = (value: unknown): number =>
    typeof value === "number" && Number.isFinite(value) && value > 0
      ? value
      : 0;
  return {
    topPx: clean(insets?.topPx),
    rightPx: clean(insets?.rightPx),
    bottomPx: clean(insets?.bottomPx),
    leftPx: clean(insets?.leftPx),
  };
}

export interface ContentBox {
  xPx: number;
  yPx: number;
  widthPx: number;
  heightPx: number;
}

/** Usable rectangle inside safe-area insets, clamped at zero. */
export function contentBoxFor(
  size: Partial<ViewportSize> | null | undefined,
  insets: Partial<Insets> | null | undefined,
): ContentBox {
  const { widthPx, heightPx } = normalizeSize(size);
  const safe = normalizeInsets(insets);
  return {
    xPx: safe.leftPx,
    yPx: safe.topPx,
    widthPx: Math.max(0, widthPx - safe.leftPx - safe.rightPx),
    heightPx: Math.max(0, heightPx - safe.topPx - safe.bottomPx),
  };
}

/**
 * Keyboard height from layout vs visual viewport. offsetTop covers
 * the visual viewport being pushed up (iOS-style) as well as shrunk
 * (Android resize). Result is never negative.
 */
export function keyboardInsetPx(input: {
  layoutHeightPx: number;
  visualHeightPx: number;
  visualOffsetTopPx?: number;
}): number {
  const layout = positiveOr(input.layoutHeightPx, 0);
  const visual = positiveOr(input.visualHeightPx, layout);
  const offset =
    input.visualOffsetTopPx !== undefined &&
    Number.isFinite(input.visualOffsetTopPx) &&
    input.visualOffsetTopPx > 0
      ? input.visualOffsetTopPx
      : 0;
  return Math.max(0, layout - (visual + offset));
}

/**
 * A real keyboard is tall; browser chrome show/hide is ~60px. Default
 * threshold 120px keeps URL-bar movement from reading as a keyboard.
 */
export function isKeyboardOpen(
  insetPx: number,
  thresholdPx: number = 120,
): boolean {
  return (
    Number.isFinite(insetPx) && insetPx >= positiveOr(thresholdPx, 120)
  );
}

/**
 * Bottom padding that clears BOTH the gesture bar and the keyboard.
 * The keyboard covers the safe area, so this is a max, not a sum —
 * summing would float content a gesture-bar-height above the keys.
 */
export function bottomClearancePx(
  safeBottomPx: number,
  keyboardInset: number,
): number {
  const safe =
    Number.isFinite(safeBottomPx) && safeBottomPx > 0 ? safeBottomPx : 0;
  const keyboard =
    Number.isFinite(keyboardInset) && keyboardInset > 0 ? keyboardInset : 0;
  return Math.max(safe, keyboard);
}

/** Height left for content after safe areas and the keyboard. */
export function usableHeightPx(
  size: Partial<ViewportSize> | null | undefined,
  insets: Partial<Insets> | null | undefined,
  keyboardInset: number = 0,
): number {
  const box = contentBoxFor(size, insets);
  const safe = normalizeInsets(insets);
  const keyboard =
    Number.isFinite(keyboardInset) && keyboardInset > 0 ? keyboardInset : 0;
  // Keyboard overlaps the bottom safe area; only the part beyond it
  // eats into the content box.
  return Math.max(0, box.heightPx - Math.max(0, keyboard - safe.bottomPx));
}

/** Bottom-sheet max height: fraction of usable height (CSS uses 0.88). */
export function sheetMaxHeightPx(
  size: Partial<ViewportSize> | null | undefined,
  insets: Partial<Insets> | null | undefined,
  keyboardInset: number = 0,
  fraction: number = 0.88,
): number {
  const f =
    Number.isFinite(fraction) && fraction > 0 ? Math.min(fraction, 1) : 0.88;
  return Math.floor(usableHeightPx(size, insets, keyboardInset) * f);
}

/**
 * Read safe-area insets exposed as CSS custom properties.
 * tokens.css defines --vp-safe-{top,right,bottom,left} from env()
 * and registers them via @property as <length>, so the computed
 * value resolves to px (an unregistered property would return the
 * raw env() token stream). Accepts any getPropertyValue source so
 * tests inject a fake; missing/unparsable values are 0. This module
 * does not invent values the platform did not report.
 */
export function readSafeAreaInsets(
  getPropertyValue: (name: string) => string,
): Insets {
  const parse = (name: string): number => {
    try {
      const value = Number.parseFloat(getPropertyValue(name));
      return Number.isFinite(value) && value > 0 ? value : 0;
    } catch {
      return 0;
    }
  };
  return {
    topPx: parse("--vp-safe-top"),
    rightPx: parse("--vp-safe-right"),
    bottomPx: parse("--vp-safe-bottom"),
    leftPx: parse("--vp-safe-left"),
  };
}

/* ------------------------------ live hook ------------------------------- */

/** Minimal window surface the hook needs; fakes satisfy it in tests. */
export interface ViewportWindow {
  innerWidth: number;
  innerHeight: number;
  devicePixelRatio?: number;
  visualViewport?: {
    height: number;
    offsetTop?: number;
    addEventListener(type: string, listener: () => void): void;
    removeEventListener(type: string, listener: () => void): void;
  } | null;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

export interface ViewportSnapshot {
  size: ViewportSize;
  devicePixelRatio: number | null;
  keyboardInsetPx: number;
  keyboardOpen: boolean;
}

function defaultWindow(): ViewportWindow | undefined {
  return typeof window !== "undefined"
    ? (window as unknown as ViewportWindow)
    : undefined;
}

/** Read one snapshot; SSR/test-safe (falls back, keyboard closed). */
export function readViewport(
  win: ViewportWindow | undefined = defaultWindow(),
  fallback: ViewportSize = DEFAULT_VIEWPORT,
): ViewportSnapshot {
  if (!win) {
    return {
      size: normalizeSize(fallback),
      devicePixelRatio: null,
      keyboardInsetPx: 0,
      keyboardOpen: false,
    };
  }
  const size = normalizeSize({
    widthPx: win.innerWidth,
    heightPx: win.innerHeight,
  });
  const inset = win.visualViewport
    ? keyboardInsetPx({
        layoutHeightPx: size.heightPx,
        visualHeightPx: win.visualViewport.height,
        visualOffsetTopPx: win.visualViewport.offsetTop,
      })
    : 0;
  return {
    size,
    devicePixelRatio:
      win.devicePixelRatio !== undefined &&
      Number.isFinite(win.devicePixelRatio) &&
      win.devicePixelRatio > 0
        ? win.devicePixelRatio
        : null,
    keyboardInsetPx: inset,
    keyboardOpen: isKeyboardOpen(inset),
  };
}

/**
 * Subscribe to every signal that can change the viewport: window
 * resize (split-screen, fold unfold, density change), orientation
 * change, and visualViewport resize/scroll (keyboard). Returns an
 * unsubscribe that removes exactly what was added. No window = no-op
 * subscription that never fires.
 */
export function subscribeViewport(
  listener: () => void,
  win: ViewportWindow | undefined = defaultWindow(),
): () => void {
  if (!win) return () => {};
  const visual = win.visualViewport ?? null;
  win.addEventListener("resize", listener);
  win.addEventListener("orientationchange", listener);
  visual?.addEventListener("resize", listener);
  visual?.addEventListener("scroll", listener);
  return () => {
    win.removeEventListener("resize", listener);
    win.removeEventListener("orientationchange", listener);
    visual?.removeEventListener("resize", listener);
    visual?.removeEventListener("scroll", listener);
  };
}

export interface UseViewportResult extends ViewportInfo {
  layout: LayoutDecisions;
  keyboardInsetPx: number;
  keyboardOpen: boolean;
}

function sameSnapshot(a: ViewportSnapshot, b: ViewportSnapshot): boolean {
  return (
    a.size.widthPx === b.size.widthPx &&
    a.size.heightPx === b.size.heightPx &&
    a.devicePixelRatio === b.devicePixelRatio &&
    a.keyboardInsetPx === b.keyboardInsetPx
  );
}

/**
 * Live viewport + layout decisions for components. SSR/test-safe:
 * first render uses the fallback size, then the effect syncs to the
 * real window and follows resize/orientation/keyboard changes.
 * Identical snapshots do not re-render (visualViewport scroll fires
 * often while typing).
 */
export function useViewport(
  options: LayoutOptions & { fallback?: ViewportSize } = {},
): UseViewportResult {
  const fallback = options.fallback ?? DEFAULT_VIEWPORT;
  const [snapshot, setSnapshot] = useState<ViewportSnapshot>(() =>
    readViewport(undefined, fallback),
  );
  useEffect(() => {
    const sync = () =>
      setSnapshot((prev) => {
        const next = readViewport();
        return sameSnapshot(prev, next) ? prev : next;
      });
    sync();
    return subscribeViewport(sync);
  }, []);
  const { fontScale, rootFontSizePx } = options;
  return useMemo(() => {
    const layoutOptions: LayoutOptions = {
      fontScale,
      rootFontSizePx,
      devicePixelRatio: snapshot.devicePixelRatio ?? undefined,
    };
    return {
      ...classifyViewport(snapshot.size, layoutOptions),
      layout: layoutFor(snapshot.size, layoutOptions),
      keyboardInsetPx: snapshot.keyboardInsetPx,
      keyboardOpen: snapshot.keyboardOpen,
    };
  }, [snapshot, fontScale, rootFontSizePx]);
}
