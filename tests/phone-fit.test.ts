// G11 phone-fit: pure layout-logic tests for the helpers in
// src/creative/panelUi.tsx + static guards that the audited surfaces
// keep 44px targets / keyboard-aware heights. These pin the math for
// every viewport class; they do NOT prove on-device rendering (Jane's
// device verdict still required) — see docs/lanes/G11-phone-fit.md.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  PANEL_MAX_WIDTH_PX,
  TOUCH_TARGET_PX,
  VIEWPORT_CLASSES,
  calendarCellWidthPx,
  clampPanelHeightPx,
  isLandscape,
  meetsTouchTarget,
  panelContentWidthPx,
  panelButtonStyle,
  chipStyle,
  presentationFontPx,
} from "../src/creative/panelUi";

const read = (rel: string) =>
  readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");

describe("viewport matrix", () => {
  it("covers small phone -> tablet + landscape", () => {
    expect(VIEWPORT_CLASSES.map((v) => `${v.width}x${v.height}`)).toEqual([
      "320x568",
      "360x640",
      "412x915",
      "600x960",
      "800x1280",
      "915x412",
      "640x360",
    ]);
  });
  it("landscape detection", () => {
    expect(isLandscape(915, 412)).toBe(true);
    expect(isLandscape(640, 360)).toBe(true);
    expect(isLandscape(412, 915)).toBe(false);
    expect(isLandscape(800, 1280)).toBe(false);
  });
});

describe("panel width: cap + center on tablet/foldable, never stretch", () => {
  it("phone widths use full width minus padding", () => {
    expect(panelContentWidthPx(320)).toBe(288);
    expect(panelContentWidthPx(360)).toBe(328);
    expect(panelContentWidthPx(412)).toBe(380);
  });
  it("foldable/tablet cap at PANEL_MAX_WIDTH_PX", () => {
    expect(panelContentWidthPx(600)).toBe(568);
    expect(panelContentWidthPx(800)).toBe(PANEL_MAX_WIDTH_PX - 32);
    expect(panelContentWidthPx(1280)).toBe(PANEL_MAX_WIDTH_PX - 32);
    expect(panelContentWidthPx(915)).toBe(PANEL_MAX_WIDTH_PX - 32); // landscape
  });
  it("degenerate inputs are safe", () => {
    expect(panelContentWidthPx(0)).toBe(0);
    expect(panelContentWidthPx(-10)).toBe(0);
    expect(panelContentWidthPx(Number.NaN)).toBe(0);
    expect(panelContentWidthPx(20)).toBe(0);
  });
});

describe("panel height: keyboard/landscape clamp", () => {
  it("portrait sheet fraction", () => {
    expect(clampPanelHeightPx(915)).toBeCloseTo(915 * 0.88);
    expect(clampPanelHeightPx(640)).toBeCloseTo(640 * 0.88);
  });
  it("keyboard-open visible height (~45% of portrait) still usable", () => {
    const kb = clampPanelHeightPx(412); // 915 - keyboard ~503
    expect(kb).toBeCloseTo(412 * 0.88);
    expect(kb).toBeLessThan(412);
    expect(clampPanelHeightPx(300)).toBeCloseTo(264);
  });
  it("landscape heights never exceed visible minus margin", () => {
    expect(clampPanelHeightPx(360)).toBeLessThanOrEqual(336);
    expect(clampPanelHeightPx(412, 1)).toBe(388);
    expect(clampPanelHeightPx(100, 1)).toBe(76);
    expect(clampPanelHeightPx(10)).toBe(0);
    expect(clampPanelHeightPx(0)).toBe(0);
  });
  it("fraction is clamped", () => {
    expect(clampPanelHeightPx(800, 5)).toBe(776);
    expect(clampPanelHeightPx(800, 0)).toBeCloseTo(80);
  });
});

describe("touch targets >= 48px", () => {
  it("helper", () => {
    expect(TOUCH_TARGET_PX).toBe(48);
    expect(meetsTouchTarget(48, 48)).toBe(true);
    expect(meetsTouchTarget(47, 48)).toBe(false);
    expect(meetsTouchTarget(48, 36)).toBe(false);
  });
  it("shared panel button + chip styles meet it (were 40 / 36)", () => {
    for (const variant of ["primary", "secondary", "danger", "ghost"] as const) {
      const s = panelButtonStyle(variant, false);
      expect(s.minHeight).toBe(TOUCH_TARGET_PX);
      expect(s.minWidth).toBe(TOUCH_TARGET_PX);
    }
    const chip = chipStyle(true);
    expect(chip.minHeight).toBe(TOUCH_TARGET_PX);
    expect(chip.minWidth).toBe(TOUCH_TARGET_PX);
  });
  it("journal calendar: height 44 everywhere; width honest per class", () => {
    // 320px: ~33px wide cells — unavoidable for 7-across without
    // horizontal scroll; flagged in lane note, not hidden here.
    expect(calendarCellWidthPx(320)).toBeLessThan(44);
    expect(calendarCellWidthPx(320)).toBeGreaterThan(30);
    expect(calendarCellWidthPx(412)).toBeGreaterThan(44);
    expect(calendarCellWidthPx(800)).toBeGreaterThan(44); // capped, not stretched
    expect(calendarCellWidthPx(800)).toBe(calendarCellWidthPx(1280));
  });
});

describe("presentation font clamp mirror", () => {
  it("readable floor on small phone, capped on tablet", () => {
    expect(presentationFontPx(320)).toBe(20);
    expect(presentationFontPx(412)).toBe(20);
    expect(presentationFontPx(600)).toBe(27);
    expect(presentationFontPx(800)).toBe(28);
    expect(presentationFontPx(0)).toBe(20);
  });
});

describe("static guards on audited surfaces (regression tripwires)", () => {
  const files: Record<string, string> = {
    palette: read("src/components/CommandPalette.tsx"),
    panelsCss: read("src/components/panels.css"),
    presentation: read("src/creative/PresentationView.tsx"),
    journal: read("src/components/JournalHome.tsx"),
    stats: read("src/components/StatsBar.tsx"),
    search: read("src/components/SearchReplaceBar.tsx"),
    rail: read("src/components/StructureRail.tsx"),
    save: read("src/components/SaveStatus.tsx"),
  };
  it("no vh-only panel heights remain in palette (keyboard-unsafe)", () => {
    expect(files.palette).not.toContain('"70vh"');
    // Palette layout migrated to panels.css .vp-pad-dialog--palette:
    // keyboard-aware height + safe-area live there, rows are 48dp.
    expect(files.panelsCss).toContain("--app-height");
    expect(files.panelsCss).toContain("safe-area-inset-bottom");
    expect(files.panelsCss).toMatch(/\.vp-pad-dialog__row \{[^}]*min-height: var\(--vp-pad-target\)/);
    expect(files.palette).toContain("vp-pad-dialog--palette");
  });
  it("presentation is safe-area + dvh + vmin type", () => {
    expect(files.presentation).toContain("100dvh");
    expect(files.presentation).toContain("safe-area-inset-bottom");
    expect(files.presentation).toContain("4.5vmin");
    expect(files.presentation).toContain("minHeight: 48");
  });
  it("reduced-motion respected in animated surfaces", () => {
    expect(files.panelsCss).toContain("prefers-reduced-motion");
    expect(files.presentation).toContain("prefers-reduced-motion");
    expect(files.panelsCss).toContain('data-vp-motion="reduced"');
    expect(files.presentation).toContain('data-vp-motion="reduced"');
  });
  it("no sub-48 interactive heights left in audited files", () => {
    for (const [name, src] of Object.entries(files)) {
      expect(src, name).not.toMatch(/minHeight:\s*"(3[0-9]|4[0-7])px"/);
      expect(src, name).not.toMatch(/minHeight:\s*(3[0-9]|4[0-7])[,}]/);
    }
  });
  it("search/rail wrap instead of horizontal-scroll traps", () => {
    expect(files.search).toContain('flexWrap: "wrap"');
    expect(files.rail).toContain('flexWrap: "wrap"');
  });
  it("stats wrap/cap + lines height live in global.css, no inline copies (H2)", () => {
    // IC moved the rules global; H2 retired StatsBar's byte-identical
    // inline overrides. Pin the global rules so retiring the copies
    // cannot silently lose wrap-at-320px or keyboard-aware height.
    const global = read("src/design/global.css");
    const bar = global.slice(global.indexOf("\n.vp-stats__bar {"));
    expect(bar.slice(0, 600)).toContain("flex-wrap: wrap");
    expect(bar.slice(0, 600)).toContain("row-gap: 0");
    expect(bar.slice(0, 600)).toContain("max-width: var(--vp-content-max-width");
    expect(bar.slice(0, 600)).toContain("margin-inline: auto");
    expect(bar.slice(0, 600)).not.toContain("overflow-x: auto");
    const lines = global.slice(global.indexOf("\n.vp-lines {"));
    expect(lines.slice(0, 400)).toContain(
      "max-height: min(38dvh, calc(var(--app-height, 100dvh) * 0.38))",
    );
    expect(lines.slice(0, 400)).toContain("overscroll-behavior: contain");
    expect(files.stats).not.toContain('flexWrap: "wrap"');
    expect(files.stats).not.toContain("maxHeight:");
    expect(files.stats).not.toContain("marginInline:");
  });
});
