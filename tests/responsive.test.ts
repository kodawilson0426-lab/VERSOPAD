// Lane G12: responsive viewport system — breakpoint classes, layout
// decisions as data for EVERY milestone surface, font-scale clamping,
// safe-area/keyboard math, and the live-hook seams (fake window, no
// DOM). The size matrix spans small/standard/large phones, fold-open,
// tablets, both orientations, and split-screen; 412x915 (Note10+) is
// one reference row, not the target.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  BREAKPOINTS,
  CARD_GRID,
  LIBRARY_GRID,
  MEDIA_QUERIES,
  SHEET_CAPS,
  SHELL_CAPS,
  SURFACE_IDS,
  bottomClearancePx,
  breakpointForWidth,
  clampFontScale,
  classifyViewport,
  contentBoxFor,
  densityBucketFor,
  effectiveFontSizePx,
  isKeyboardOpen,
  isLargeText,
  keyboardInsetPx,
  layoutFor,
  libraryColumnsFor,
  normalizeInsets,
  normalizeSize,
  postureHintFor,
  readSafeAreaInsets,
  readViewport,
  sheetMaxHeightPx,
  subscribeViewport,
  surfaceLayoutFor,
  usableHeightPx,
} from "../src/responsive";
import type {
  BreakpointClass,
  Orientation,
  RailState,
  SheetPresentation,
  ViewportWindow,
} from "../src/responsive";

interface MatrixRow {
  label: string;
  widthPx: number;
  heightPx: number;
  breakpoint: BreakpointClass;
  orientation: Orientation;
  shortHeight: boolean;
  libraryColumns: number;
  editorMaxWidthPx: number;
  readerMaxWidthPx: number;
  sheet: SheetPresentation;
  panelMaxWidthPx: number;
  rail: Exclude<RailState, "hidden">;
}

const MATRIX: MatrixRow[] = [
  { label: "320x568 small phone", widthPx: 320, heightPx: 568, breakpoint: "compact", orientation: "portrait", shortHeight: false, libraryColumns: 1, editorMaxWidthPx: 288, readerMaxWidthPx: 288, sheet: "bottom", panelMaxWidthPx: 320, rail: "collapsed" },
  { label: "360x640 standard phone", widthPx: 360, heightPx: 640, breakpoint: "compact", orientation: "portrait", shortHeight: false, libraryColumns: 1, editorMaxWidthPx: 328, readerMaxWidthPx: 328, sheet: "bottom", panelMaxWidthPx: 360, rail: "collapsed" },
  { label: "412x915 Note10+ reference", widthPx: 412, heightPx: 915, breakpoint: "compact", orientation: "portrait", shortHeight: false, libraryColumns: 1, editorMaxWidthPx: 380, readerMaxWidthPx: 380, sheet: "bottom", panelMaxWidthPx: 412, rail: "collapsed" },
  { label: "480x1040 large phone", widthPx: 480, heightPx: 1040, breakpoint: "compact", orientation: "portrait", shortHeight: false, libraryColumns: 1, editorMaxWidthPx: 448, readerMaxWidthPx: 448, sheet: "bottom", panelMaxWidthPx: 480, rail: "collapsed" },
  { label: "600x960 fold-open / small tablet", widthPx: 600, heightPx: 960, breakpoint: "medium", orientation: "portrait", shortHeight: false, libraryColumns: 2, editorMaxWidthPx: 552, readerMaxWidthPx: 552, sheet: "centered-dialog", panelMaxWidthPx: 552, rail: "visible" },
  { label: "800x1280 tablet portrait", widthPx: 800, heightPx: 1280, breakpoint: "medium", orientation: "portrait", shortHeight: false, libraryColumns: 2, editorMaxWidthPx: 672, readerMaxWidthPx: 720, sheet: "centered-dialog", panelMaxWidthPx: 560, rail: "visible" },
  { label: "1280x800 tablet landscape", widthPx: 1280, heightPx: 800, breakpoint: "expanded", orientation: "landscape", shortHeight: false, libraryColumns: 3, editorMaxWidthPx: 672, readerMaxWidthPx: 720, sheet: "side", panelMaxWidthPx: 420, rail: "visible" },
  { label: "915x412 phone landscape", widthPx: 915, heightPx: 412, breakpoint: "expanded", orientation: "landscape", shortHeight: true, libraryColumns: 3, editorMaxWidthPx: 672, readerMaxWidthPx: 720, sheet: "side", panelMaxWidthPx: 412, rail: "collapsed" },
  { label: "640x360 phone landscape", widthPx: 640, heightPx: 360, breakpoint: "medium", orientation: "landscape", shortHeight: true, libraryColumns: 2, editorMaxWidthPx: 592, readerMaxWidthPx: 592, sheet: "side", panelMaxWidthPx: 288, rail: "collapsed" },
  { label: "412x450 split-screen", widthPx: 412, heightPx: 450, breakpoint: "compact", orientation: "portrait", shortHeight: true, libraryColumns: 1, editorMaxWidthPx: 380, readerMaxWidthPx: 380, sheet: "bottom", panelMaxWidthPx: 412, rail: "collapsed" },
];

describe("size matrix: classification + shared layout decisions", () => {
  it.each(MATRIX)("$label", (row) => {
    const size = { widthPx: row.widthPx, heightPx: row.heightPx };
    const info = classifyViewport(size);
    expect(info.breakpoint).toBe(row.breakpoint);
    expect(info.orientation).toBe(row.orientation);
    expect(info.shortHeight).toBe(row.shortHeight);
    expect(info.aspectRatio).toBeCloseTo(row.widthPx / row.heightPx, 2);

    const layout = layoutFor(size);
    expect(layout.breakpoint).toBe(row.breakpoint);
    expect(layout.libraryColumns).toBe(row.libraryColumns);
    expect(layout.editorMaxWidthPx).toBe(row.editorMaxWidthPx);
    expect(layout.readerMaxWidthPx).toBe(row.readerMaxWidthPx);
    expect(layout.sheetPresentation).toBe(row.sheet);
    expect(layout.sheetMaxWidthPx).toBe(row.panelMaxWidthPx);
    expect(layout.panelMaxWidthPx).toBe(row.panelMaxWidthPx);
    expect(layout.structureRail).toBe(row.rail);
    // H4: side sheets are full height; bottom/centered 0.88 (0.96 short).
    expect(layout.sheetMaxHeightFraction).toBe(
      row.sheet === "side" ? 1 : row.shortHeight ? 0.96 : 0.88,
    );
    expect(layout.contentMaxWidthPx).toBe(SHELL_CAPS[row.breakpoint]);
    expect(layout.panelShellMaxWidthPx).toBe(SHELL_CAPS[row.breakpoint]);
    expect(layout.largeText).toBe(false);
  });

  it("is deterministic and never exceeds the viewport or token caps", () => {
    for (const row of MATRIX) {
      const size = { widthPx: row.widthPx, heightPx: row.heightPx };
      expect(layoutFor(size)).toEqual(layoutFor(size));
      const layout = layoutFor(size);
      // 42rem editor token at the default 16px root.
      expect(layout.editorMaxWidthPx).toBeLessThanOrEqual(672);
      expect(layout.editorMaxWidthPx).toBeLessThanOrEqual(row.widthPx);
      expect(layout.panelMaxWidthPx).toBeLessThanOrEqual(row.widthPx);
    }
  });

  it("library columns are monotonic in width, capped at 3 (H4/G6)", () => {
    let previous = 0;
    for (let width = 280; width <= 1600; width += 20) {
      const columns = libraryColumnsFor(width);
      expect(columns).toBeGreaterThanOrEqual(previous);
      expect(columns).toBeGreaterThanOrEqual(1);
      expect(columns).toBeLessThanOrEqual(LIBRARY_GRID.maxColumns);
      previous = columns;
    }
    // Exact class steps, no dip crossing 840.
    expect(libraryColumnsFor(599)).toBe(1);
    expect(libraryColumnsFor(600)).toBe(2);
    expect(libraryColumnsFor(839)).toBe(2);
    expect(libraryColumnsFor(840)).toBe(3);
    expect(LIBRARY_GRID.columnsByBreakpoint).toEqual({
      compact: 1,
      medium: 2,
      expanded: 3,
    });
  });
});

describe("breakpoint boundaries", () => {
  it("599/600 and 839/840 flip exactly at the contract values", () => {
    expect(breakpointForWidth(599)).toBe("compact");
    expect(breakpointForWidth(600)).toBe("medium");
    expect(breakpointForWidth(839)).toBe("medium");
    expect(breakpointForWidth(840)).toBe("expanded");
    // Fractional CSS px (density rounding) follow the same rule.
    expect(breakpointForWidth(599.5)).toBe("compact");
    expect(breakpointForWidth(839.5)).toBe("medium");
    expect(BREAKPOINTS.mediumMinWidthPx).toBe(600);
    expect(BREAKPOINTS.expandedMinWidthPx).toBe(840);
  });

  it("short-height boundary is 500 (matches G10 max-height media query)", () => {
    expect(classifyViewport({ widthPx: 412, heightPx: 500 }).shortHeight).toBe(true);
    expect(classifyViewport({ widthPx: 412, heightPx: 501 }).shortHeight).toBe(false);
    expect(classifyViewport({ widthPx: 412, heightPx: 500 }).heightClass).toBe("short");
    expect(classifyViewport({ widthPx: 412, heightPx: 915 }).heightClass).toBe("tall");
  });

  it("square is portrait; media queries mirror the same numbers", () => {
    expect(classifyViewport({ widthPx: 600, heightPx: 600 }).orientation).toBe("portrait");
    expect(MEDIA_QUERIES.medium).toContain("600px");
    expect(MEDIA_QUERIES.expanded).toContain("840px");
    expect(MEDIA_QUERIES.compact).toContain("599.98px");
  });

  it("damaged sizes fall back per-axis, never throw", () => {
    expect(normalizeSize(null)).toEqual({ widthPx: 360, heightPx: 640 });
    expect(normalizeSize({ widthPx: Number.NaN, heightPx: 800 })).toEqual({
      widthPx: 360,
      heightPx: 800,
    });
    expect(normalizeSize({ widthPx: -5, heightPx: 0 })).toEqual({
      widthPx: 360,
      heightPx: 640,
    });
    expect(layoutFor(undefined).breakpoint).toBe("compact");
  });
});

describe("every milestone surface consumes the one contract", () => {
  it("all 11 surfaces present and sane at every matrix size", () => {
    for (const row of MATRIX) {
      const layout = layoutFor({ widthPx: row.widthPx, heightPx: row.heightPx });
      expect(Object.keys(layout.surfaces).sort()).toEqual([...SURFACE_IDS].sort());
      for (const id of SURFACE_IDS) {
        const surface = layout.surfaces[id];
        expect(surface.surface).toBe(id);
        expect(surface.columns).toBeGreaterThanOrEqual(1);
        expect([1, 2]).toContain(surface.panes);
        expect(surface.panelPresentation).toBe(layout.sheetPresentation);
        expect(surface.panelMaxWidthPx).toBeLessThanOrEqual(row.widthPx);
        expect(surface.gutterPx).toBe(layout.gutterPx);
        if (surface.maxContentWidthPx !== null) {
          expect(surface.maxContentWidthPx).toBeLessThanOrEqual(row.widthPx);
          expect(surface.maxContentWidthPx).toBeGreaterThan(0);
        }
        // surfaceLayoutFor agrees with the full record.
        expect(
          surfaceLayoutFor(id, { widthPx: row.widthPx, heightPx: row.heightPx }),
        ).toEqual(surface);
      }
    }
  });

  it("compact phone (412x915): single pane everywhere, bottom sheets", () => {
    const s = layoutFor({ widthPx: 412, heightPx: 915 }).surfaces;
    expect(s.library).toMatchObject({ columns: 1, panes: 1, rail: "hidden", maxContentWidthPx: 412 });
    expect(s.canvas).toMatchObject({ maxContentWidthPx: 380, rail: "collapsed" });
    expect(s["board-binder"]).toMatchObject({ panes: 1, columns: 1 });
    expect(s.screenplay).toMatchObject({ panes: 1, maxContentWidthPx: 380 });
    expect(s.journal).toMatchObject({ columns: 1, maxContentWidthPx: 380 });
    expect(s.wordlab).toMatchObject({ columns: 2, maxContentWidthPx: 380 });
    expect(s.music).toMatchObject({ panes: 1, columns: 1 });
    expect(s.sync).toMatchObject({ maxContentWidthPx: 380 });
    expect(s.reader).toMatchObject({ columns: 1, chrome: "minimal" });
    expect(s.focus).toMatchObject({ rail: "hidden", chrome: "minimal" });
    expect(s["settings-help"]).toMatchObject({ panes: 1, maxContentWidthPx: 380 });
  });

  it("tablet portrait (800x1280): two-pane board/music, centered dialogs", () => {
    const layout = layoutFor({ widthPx: 800, heightPx: 1280 });
    const s = layout.surfaces;
    expect(s.library).toMatchObject({ columns: 2, panes: 1, maxContentWidthPx: 800 });
    expect(s.canvas).toMatchObject({ maxContentWidthPx: 672, rail: "visible" });
    expect(s["board-binder"]).toMatchObject({ panes: 2, columns: 2 });
    expect(s.screenplay).toMatchObject({ panes: 1, maxContentWidthPx: 640 });
    expect(s.journal.columns).toBe(2);
    expect(s.wordlab).toMatchObject({ columns: 4, maxContentWidthPx: 752 });
    expect(s.music).toMatchObject({ panes: 2, columns: 2 });
    expect(s.sync.maxContentWidthPx).toBe(640);
    expect(s.reader).toMatchObject({ columns: 1, maxContentWidthPx: 720 });
    expect(s["settings-help"]).toMatchObject({ panes: 1, maxContentWidthPx: 720 });
    for (const id of SURFACE_IDS) {
      expect(s[id].panelPresentation).toBe("centered-dialog");
    }
  });

  it("tablet landscape (1280x800): dual panes, side sheets, two-page reader", () => {
    const s = layoutFor({ widthPx: 1280, heightPx: 800 }).surfaces;
    expect(s.library).toMatchObject({ columns: 3, panes: 2, maxContentWidthPx: 1120 });
    expect(s["board-binder"]).toMatchObject({ panes: 2, columns: 3 });
    expect(s.screenplay).toMatchObject({ panes: 2, maxContentWidthPx: 640 });
    expect(s.journal.columns).toBe(2);
    expect(s.music).toMatchObject({ panes: 2, columns: 3 });
    expect(s.reader.columns).toBe(2);
    expect(s["settings-help"]).toMatchObject({ panes: 2, maxContentWidthPx: 1200 });
    for (const id of SURFACE_IDS) {
      expect(s[id].panelPresentation).toBe("side");
      expect(s[id].panelMaxWidthPx).toBe(420);
    }
  });

  it("short phone landscape (915x412): compact chrome, collapsed rail, side sheets", () => {
    const layout = layoutFor({ widthPx: 915, heightPx: 412 });
    const s = layout.surfaces;
    expect(s.canvas).toMatchObject({ rail: "collapsed", chrome: "compact" });
    expect(s.reader.columns).toBe(1); // no two-page spread without height
    expect(s.focus.chrome).toBe("minimal");
    expect(s.library.columns).toBe(3);
    for (const id of SURFACE_IDS) {
      expect(s[id].panelPresentation).toBe("side");
    }
  });

  it("split-screen (412x450) keeps compact layout with compact chrome", () => {
    const layout = layoutFor({ widthPx: 412, heightPx: 450 });
    expect(layout.breakpoint).toBe("compact");
    expect(layout.surfaces.canvas.chrome).toBe("compact");
    expect(layout.surfaces.library.columns).toBe(1);
    expect(layout.sheetPresentation).toBe("bottom");
  });
});

describe("foldable posture heuristic (size-only, honest)", () => {
  it("flags candidates without ever claiming a hinge", () => {
    expect(postureHintFor({ widthPx: 412, heightPx: 915 })).toMatchObject({
      hint: "none",
      confidence: "none",
      basis: "size-only",
    });
    expect(postureHintFor({ widthPx: 800, heightPx: 1280 })).toMatchObject({
      hint: "dual-pane-candidate",
      confidence: "low",
      basis: "size-only",
    });
    expect(postureHintFor({ widthPx: 915, heightPx: 412 })).toMatchObject({
      hint: "tabletop-candidate",
      confidence: "low",
      basis: "size-only",
    });
    expect(postureHintFor({ widthPx: 640, heightPx: 360 }).hint).toBe(
      "tabletop-candidate",
    );
    // Tablet landscape is dual-pane, not tabletop (height to spare).
    expect(postureHintFor({ widthPx: 1280, heightPx: 800 }).hint).toBe(
      "dual-pane-candidate",
    );
  });
});

describe("density (reported, never layout-changing)", () => {
  it("buckets Android densities and computes hairlines", () => {
    expect(densityBucketFor(1)).toBe("mdpi");
    expect(densityBucketFor(1.5)).toBe("hdpi");
    expect(densityBucketFor(2)).toBe("xhdpi");
    expect(densityBucketFor(2.625)).toBe("xxhdpi");
    expect(densityBucketFor(3.5)).toBe("xxxhdpi");
    expect(densityBucketFor(undefined)).toBeNull();
    expect(densityBucketFor(Number.NaN)).toBeNull();

    const dense = classifyViewport(
      { widthPx: 412, heightPx: 915 },
      { devicePixelRatio: 2.625 },
    );
    expect(dense.breakpoint).toBe("compact"); // same CSS px, same class
    expect(dense.hairlinePx).toBeCloseTo(1 / 2.625);
    expect(classifyViewport({ widthPx: 412, heightPx: 915 }).hairlinePx).toBeNull();
  });
});

describe("font-scale clamping guidance", () => {
  it("caps chrome growth, honors the writing surface, floors at 0.85", () => {
    expect(clampFontScale(2, "ui")).toBe(1.3);
    expect(clampFontScale(2, "editor")).toBe(2);
    expect(clampFontScale(2.5, "reader")).toBe(2);
    expect(clampFontScale(0.5, "ui")).toBe(0.85);
    expect(clampFontScale(1.15, "ui")).toBe(1.15);
    expect(clampFontScale(undefined)).toBe(1);
    expect(clampFontScale(Number.NaN)).toBe(1);
    expect(effectiveFontSizePx(16, 2, "ui")).toBeCloseTo(20.8);
    expect(effectiveFontSizePx(18, 1.5, "editor")).toBe(27);
  });

  it("large text steps columns down instead of squeezing labels", () => {
    expect(isLargeText(1.29)).toBe(false);
    expect(isLargeText(1.3)).toBe(true);
    expect(libraryColumnsFor(800)).toBe(2);
    expect(libraryColumnsFor(800, { fontScale: 1.3 })).toBe(1);
    expect(libraryColumnsFor(1280, { fontScale: 1.3 })).toBe(2);
    expect(libraryColumnsFor(412, { fontScale: 2 })).toBe(1);
    const layout = layoutFor(
      { widthPx: 800, heightPx: 1280 },
      { fontScale: 1.5 },
    );
    expect(layout.largeText).toBe(true);
    expect(layout.breakpoint).toBe("medium"); // class itself never moves
  });

  it("editor cap follows the root font size (42rem token)", () => {
    expect(
      layoutFor({ widthPx: 1280, heightPx: 800 }, { rootFontSizePx: 20 })
        .editorMaxWidthPx,
    ).toBe(840);
  });
});

describe("safe-area + keyboard inset math", () => {
  it("normalizes insets and computes the content box", () => {
    expect(normalizeInsets({ topPx: 24, bottomPx: -3 })).toEqual({
      topPx: 24,
      rightPx: 0,
      bottomPx: 0,
      leftPx: 0,
    });
    expect(
      contentBoxFor(
        { widthPx: 412, heightPx: 915 },
        { topPx: 24, bottomPx: 16, leftPx: 0, rightPx: 0 },
      ),
    ).toEqual({ xPx: 0, yPx: 24, widthPx: 412, heightPx: 875 });
    // Insets larger than the viewport clamp at zero, never negative.
    expect(
      contentBoxFor({ widthPx: 320, heightPx: 568 }, { leftPx: 400 }).widthPx,
    ).toBe(0);
  });

  it("keyboard inset from visual viewport; chrome movement is not a keyboard", () => {
    expect(
      keyboardInsetPx({ layoutHeightPx: 915, visualHeightPx: 615 }),
    ).toBe(300);
    expect(
      keyboardInsetPx({
        layoutHeightPx: 915,
        visualHeightPx: 615,
        visualOffsetTopPx: 100,
      }),
    ).toBe(200);
    expect(
      keyboardInsetPx({ layoutHeightPx: 915, visualHeightPx: 915 }),
    ).toBe(0);
    expect(isKeyboardOpen(60)).toBe(false); // URL bar show/hide
    expect(isKeyboardOpen(300)).toBe(true);
  });

  it("bottom clearance is max(safe, keyboard), usable height does not double-count", () => {
    expect(bottomClearancePx(24, 0)).toBe(24);
    expect(bottomClearancePx(24, 300)).toBe(300);
    // 915 - 24 bottom safe = 891 box; keyboard 300 overlaps the 24
    // safe area, so only 276 more comes off: 615 usable.
    expect(
      usableHeightPx({ widthPx: 412, heightPx: 915 }, { bottomPx: 24 }, 300),
    ).toBe(615);
    expect(
      sheetMaxHeightPx({ widthPx: 412, heightPx: 915 }, { bottomPx: 24 }, 300),
    ).toBe(541); // floor(615 * 0.88), matching .vp-sheet CSS
    expect(
      usableHeightPx({ widthPx: 412, heightPx: 915 }, { bottomPx: 24 }, 0),
    ).toBe(891);
  });

  it("reads design-lane safe-area custom properties, tolerating junk", () => {
    const vars: Record<string, string> = {
      "--vp-safe-top": "24px",
      "--vp-safe-bottom": "16px",
      "--vp-safe-left": "bogus",
    };
    expect(readSafeAreaInsets((name) => vars[name] ?? "")).toEqual({
      topPx: 24,
      rightPx: 0,
      bottomPx: 16,
      leftPx: 0,
    });
    expect(
      readSafeAreaInsets(() => {
        throw new Error("no style");
      }),
    ).toEqual({ topPx: 0, rightPx: 0, bottomPx: 0, leftPx: 0 });
  });
});

/* --------------------------- hook seams (fake window) ------------------ */

function fakeWindow(widthPx: number, heightPx: number) {
  const listeners = new Map<string, Set<() => void>>();
  const visualListeners = new Map<string, Set<() => void>>();
  const add = (map: Map<string, Set<() => void>>) => (type: string, fn: () => void) => {
    if (!map.has(type)) map.set(type, new Set());
    map.get(type)!.add(fn);
  };
  const remove =
    (map: Map<string, Set<() => void>>) => (type: string, fn: () => void) => {
      map.get(type)?.delete(fn);
    };
  const win: ViewportWindow = {
    innerWidth: widthPx,
    innerHeight: heightPx,
    devicePixelRatio: 2.625,
    visualViewport: {
      height: heightPx,
      offsetTop: 0,
      addEventListener: add(visualListeners),
      removeEventListener: remove(visualListeners),
    },
    addEventListener: add(listeners),
    removeEventListener: remove(listeners),
  };
  const fire = (map: Map<string, Set<() => void>>, type: string) => {
    for (const fn of map.get(type) ?? []) fn();
  };
  return {
    win,
    listeners,
    visualListeners,
    fireWindow: (type: string) => fire(listeners, type),
    fireVisual: (type: string) => fire(visualListeners, type),
  };
}

describe("readViewport / subscribeViewport (hook seams)", () => {
  it("reads size, density, and keyboard state from a window", () => {
    const { win } = fakeWindow(412, 915);
    expect(readViewport(win)).toEqual({
      size: { widthPx: 412, heightPx: 915 },
      devicePixelRatio: 2.625,
      keyboardInsetPx: 0,
      keyboardOpen: false,
    });
    win.visualViewport!.height = 615; // keyboard opens
    const withKeyboard = readViewport(win);
    expect(withKeyboard.keyboardInsetPx).toBe(300);
    expect(withKeyboard.keyboardOpen).toBe(true);
    // Layout size (and therefore breakpoint) does not move.
    expect(withKeyboard.size).toEqual({ widthPx: 412, heightPx: 915 });
  });

  it("SSR-safe: no window means fallback size, keyboard closed", () => {
    expect(readViewport(undefined)).toEqual({
      size: { widthPx: 360, heightPx: 640 },
      devicePixelRatio: null,
      keyboardInsetPx: 0,
      keyboardOpen: false,
    });
    const unsubscribe = subscribeViewport(() => {
      throw new Error("must never fire");
    }, undefined);
    expect(() => unsubscribe()).not.toThrow();
  });

  it("subscribes to resize/orientation/visualViewport and cleans up exactly", () => {
    const fake = fakeWindow(800, 1280);
    let calls = 0;
    const unsubscribe = subscribeViewport(() => {
      calls += 1;
    }, fake.win);
    expect([...fake.listeners.keys()].sort()).toEqual([
      "orientationchange",
      "resize",
    ]);
    expect([...fake.visualListeners.keys()].sort()).toEqual([
      "resize",
      "scroll",
    ]);
    fake.fireWindow("resize");
    fake.fireWindow("orientationchange");
    fake.fireVisual("resize");
    fake.fireVisual("scroll");
    expect(calls).toBe(4);
    unsubscribe();
    for (const set of fake.listeners.values()) expect(set.size).toBe(0);
    for (const set of fake.visualListeners.values()) expect(set.size).toBe(0);
    fake.fireWindow("resize");
    expect(calls).toBe(4);
  });

  it("tolerates a window without visualViewport", () => {
    const fake = fakeWindow(360, 640);
    fake.win.visualViewport = null;
    expect(readViewport(fake.win).keyboardInsetPx).toBe(0);
    const unsubscribe = subscribeViewport(() => {}, fake.win);
    expect(() => unsubscribe()).not.toThrow();
  });
});

describe("H4 reconciliation: CSS renders the contract (source pins)", () => {
  const root = new URL("..", import.meta.url).pathname;
  const tokens = readFileSync(join(root, "src/design/tokens.css"), "utf8");
  const global = readFileSync(join(root, "src/design/global.css"), "utf8");

  it("safe-area vars exist and are registered <length> for JS reads", () => {
    for (const side of ["top", "right", "bottom", "left"]) {
      expect(tokens).toContain(`@property --vp-safe-${side}`);
      expect(tokens).toContain(
        `--vp-safe-${side}: env(safe-area-inset-${side}, 0px)`,
      );
    }
    expect(tokens).toContain('syntax: "<length>"');
  });

  it("sheet cap token shifts by presentation, matching SHEET_CAPS", () => {
    expect(SHEET_CAPS).toEqual({
      bottomPx: 760,
      centeredPx: 560,
      sidePx: 420,
      sideWidthFraction: 0.45,
    });
    expect(tokens).toContain("--vp-sheet-max-width: 760px"); // bottom base
    expect(tokens).toContain(
      `@media ${MEDIA_QUERIES.centeredDialog} {\n  :root {\n    --vp-sheet-max-width: 560px;`,
    );
    // Side-sheet media in tokens (line-wrapped) + 420 cap.
    expect(tokens).toContain("(orientation: landscape) and (min-width: 600px)");
    expect(tokens).toContain("--vp-sheet-max-width: 420px");
    // Old width-class sheet caps are gone.
    expect(tokens).not.toContain("--vp-sheet-max-width: 680px");
    expect(tokens).not.toContain("--vp-sheet-max-width: 720px");
  });

  it("content/panel shell caps share the SHELL_CAPS progression", () => {
    expect(SHELL_CAPS).toEqual({ compact: 760, medium: 820, expanded: 920 });
    for (const px of [760, 820, 920]) {
      expect(tokens).toContain(`--vp-content-max-width: ${px}px`);
      expect(tokens).toContain(`--vp-panel-max-width: ${px}px`);
    }
  });

  it("card-min growth stops at 11rem so auto-fill never dips at 840", () => {
    expect(CARD_GRID.minCardWidthRemCompact).toBe(10);
    expect(CARD_GRID.minCardWidthRemMediumPlus).toBe(11);
    expect(tokens).toContain("--vp-card-min-width: 10rem");
    expect(tokens).toContain("--vp-card-min-width: 11rem");
    expect(tokens).not.toContain("--vp-card-min-width: 12rem");
  });

  it("global.css renders centered-dialog portrait and side-sheet landscape", () => {
    expect(global).toContain(`@media ${MEDIA_QUERIES.centeredDialog} {`);
    expect(global).toContain("(orientation: landscape) and (min-width: 600px),");
    expect(global).toContain(
      "(orientation: landscape) and (min-width: 560px) and (max-height: 500px)",
    );
    // Side geometry: 45vw cap, full app height, right-anchored.
    expect(global).toContain("width: min(var(--vp-sheet-max-width), 45vw)");
    expect(global).toContain("height: var(--app-height, 100dvh)");
    expect(global).toContain("justify-content: flex-end");
    // Centered geometry: centered both axes, grab handle hidden.
    expect(global).toContain("align-items: center;");
    // Side slide-in is reduced-motion gated like every animation.
    const slide = global.indexOf("animation: vp-sheet-slide-in");
    const gate = global.indexOf(
      "@media (prefers-reduced-motion: no-preference) and (orientation: landscape)",
    );
    expect(gate).toBeGreaterThan(0);
    expect(slide).toBeGreaterThan(gate);
    expect(global).toContain("@keyframes vp-sheet-slide-in");
  });

  it("sheet presentation decisions match the CSS media conditions", () => {
    const at = (widthPx: number, heightPx: number) =>
      layoutFor({ widthPx, heightPx }).sheetPresentation;
    expect(at(412, 915)).toBe("bottom"); // compact portrait
    expect(at(590, 550)).toBe("bottom"); // compact landscape, not short
    expect(at(580, 360)).toBe("side"); // short landscape >=560
    expect(at(600, 960)).toBe("centered-dialog"); // medium portrait
    expect(at(800, 1280)).toBe("centered-dialog");
    expect(at(700, 600)).toBe("side"); // medium landscape
    expect(at(915, 412)).toBe("side"); // phone landscape
    expect(at(1280, 800)).toBe("side"); // tablet landscape
    expect(at(840, 1180)).toBe("centered-dialog"); // expanded portrait
  });
});
