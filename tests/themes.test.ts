// Wave 6 lane 5: theme identity — catalog (graphite/paper/contrast)
// plus behavioral variants (stage/studio/paper) as token sets.
// Contrast is verified through readability.ts, and the catalog is
// pinned against the shipped CSS/Settings wording so it cannot drift
// from what Jane actually sees. Known gaps are pinned as warnings,
// never silently passed.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  READABILITY_STANDARD,
  THEME_NAMES,
  THEME_TOKENS,
  contrastRatio,
} from "../src/design/readability";
import type { ThemeName } from "../src/design/readability";
import {
  DIMMED_CONTRAST_FLOOR,
  PALETTE_TOKEN_NAMES,
  THEME_CATALOG,
  THEME_IDENTITIES,
  THEME_VARIANTS,
  VARIANT_CATALOG,
  VARIANT_NAMES,
  VARIANT_TOKEN_NAMES,
  assertVariantTokensSafe,
  auditThemeCatalog,
  composeTokens,
  cssTextForVariant,
  dimmedTextRatio,
  getThemeIdentity,
  getVariant,
  isThemeName,
  isVariantName,
  variantTokens,
  verifyTheme,
  verifyVariant,
} from "../src/design/themes";
import type { VariantName } from "../src/design/themes";

const read = (path: string): string =>
  readFileSync(new URL(path, import.meta.url), "utf8");
const tokensCss = read("../src/design/tokens.css");
const editorCss = read("../src/editor/editor.css");
const globalCss = read("../src/design/global.css");
const settingsPanel = read("../src/components/SettingsPanel.tsx");

/** All `--vp-*: value;` pairs in the first block matching `selector`. */
function tokenBlock(css: string, selector: string): Record<string, string> {
  const start = css.indexOf(selector);
  expect(start, `selector ${selector} exists`).toBeGreaterThanOrEqual(0);
  const open = css.indexOf("{", start);
  const close = css.indexOf("\n}", open);
  const body = css.slice(open, close).replace(/\/\*[\s\S]*?\*\//g, "");
  const vars: Record<string, string> = {};
  for (const match of body.matchAll(/(--vp-[a-z0-9-]+):\s*([^;]+);/g)) {
    vars[match[1]!] = match[2]!.trim().replace(/\s+/g, " ");
  }
  return vars;
}

const SHIPPED: Record<ThemeName, Record<string, string>> = {
  graphite: tokenBlock(tokensCss, ":root {"),
  paper: tokenBlock(tokensCss, ':root[data-vp-theme="paper"]'),
  contrast: tokenBlock(tokensCss, ':root[data-vp-theme="contrast"]'),
};

/* ------------------------------------------------------------------ */
/* Theme catalog                                                       */
/* ------------------------------------------------------------------ */

describe("theme catalog", () => {
  it("catalogs exactly graphite, paper, contrast in Settings order", () => {
    expect(THEME_CATALOG.map((t) => t.id)).toEqual(["graphite", "paper", "contrast"]);
    expect(THEME_CATALOG.map((t) => t.id)).toEqual([...THEME_NAMES]);
    for (const entry of THEME_CATALOG) {
      expect(THEME_IDENTITIES[entry.id]).toBe(entry);
      expect(entry.attributeValue).toBe(entry.id);
    }
  });

  it("labels and notes match the shipped Settings wording verbatim", () => {
    for (const entry of THEME_CATALOG) {
      expect(settingsPanel).toContain(`label: "${entry.label}"`);
      expect(settingsPanel).toContain(`note: "${entry.note}"`);
    }
  });

  it("swatches are the shipped palette, derived not re-typed", () => {
    for (const entry of THEME_CATALOG) {
      const shipped = SHIPPED[entry.id];
      expect(entry.swatches.bg).toBe(shipped["--vp-color-bg"]);
      expect(entry.swatches.surface).toBe(shipped["--vp-color-surface"]);
      expect(entry.swatches.raised).toBe(shipped["--vp-color-surface-raised"]);
      expect(entry.swatches.accent).toBe(shipped["--vp-color-accent"]);
      expect(entry.swatches.text).toBe(shipped["--vp-color-text"]);
      expect(entry.swatches.bg).toBe(THEME_TOKENS[entry.id]["--vp-color-bg"]);
    }
  });

  it("color schemes match tokens.css (paper light, others dark)", () => {
    expect(THEME_IDENTITIES.paper.colorScheme).toBe("light");
    expect(THEME_IDENTITIES.graphite.colorScheme).toBe("dark");
    expect(THEME_IDENTITIES.contrast.colorScheme).toBe("dark");
    expect(tokensCss).toContain(':root[data-vp-theme="paper"] {\n  color-scheme: light;');
    expect(tokensCss).toContain(':root[data-vp-theme="contrast"] {\n  color-scheme: dark;');
  });

  it("every entry explains itself in one plain line", () => {
    for (const entry of [...THEME_CATALOG, ...VARIANT_CATALOG]) {
      expect(entry.explanation).not.toContain("\n");
      expect(entry.explanation.length).toBeLessThanOrEqual(
        READABILITY_STANDARD.maxExplanationChars,
      );
      expect(entry.explanation).toMatch(/[.!?]$/);
      expect(entry.bestFor.length).toBeGreaterThan(0);
    }
    const labels = THEME_CATALOG.map((t) => t.label);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("guards and getters reject unknown names", () => {
    expect(isThemeName("graphite")).toBe(true);
    expect(isThemeName("stage")).toBe(false);
    expect(isThemeName(undefined)).toBe(false);
    expect(isVariantName("stage")).toBe(true);
    expect(isVariantName("graphite")).toBe(false);
    expect(() => getThemeIdentity("stage" as ThemeName)).toThrow(RangeError);
    expect(() => getVariant("graphite" as VariantName)).toThrow(RangeError);
    expect(() => variantTokens("stage", "nope" as ThemeName)).toThrow(RangeError);
  });
});

/* ------------------------------------------------------------------ */
/* Behavioral variants as token sets                                   */
/* ------------------------------------------------------------------ */

describe("behavioral variants", () => {
  it("catalogs stage, studio, paper with distinct behavior", () => {
    expect(VARIANT_CATALOG.map((v) => v.id)).toEqual(["stage", "studio", "paper"]);
    expect(THEME_VARIANTS.stage.focusDimming).toBe("strong");
    expect(THEME_VARIANTS.studio.focusDimming).toBe("gentle");
    expect(THEME_VARIANTS.paper.focusDimming).toBe("off");
    expect(THEME_VARIANTS.stage.chromeAutoHide).toBe(true);
    expect(THEME_VARIANTS.studio.chromeAutoHide).toBe(false);
    expect(THEME_VARIANTS.paper.ambientLight).toBe(false);
  });

  it("every variant × theme token set is complete and identical in shape", () => {
    for (const variant of VARIANT_NAMES) {
      for (const theme of THEME_NAMES) {
        const tokens = variantTokens(variant, theme);
        expect(Object.keys(tokens).sort()).toEqual([...VARIANT_TOKEN_NAMES].sort());
        expect(Number(tokens["--vp-focus-dim-opacity"])).toBe(
          THEME_VARIANTS[variant].dimOpacityByTheme[theme],
        );
      }
    }
  });

  it("token sets are fresh objects; mutating one cannot corrupt the catalog", () => {
    const tokens = variantTokens("stage", "graphite");
    tokens["--vp-focus-dim-opacity"] = "0";
    expect(variantTokens("stage", "graphite")["--vp-focus-dim-opacity"]).toBe("0.32");
    expect(THEME_VARIANTS.stage.dimOpacityByTheme.graphite).toBe(0.32);
  });

  it("studio tokenizes the shipped behavior exactly", () => {
    const studio = variantTokens("studio", "graphite");
    // Editor type/measure from tokens.css :root.
    expect(studio["--vp-editor-font-size"]).toBe(SHIPPED.graphite["--vp-editor-font-size"]);
    expect(studio["--vp-editor-line-height"]).toBe(SHIPPED.graphite["--vp-editor-line-height"]);
    expect(studio["--vp-editor-max-width"]).toBe(SHIPPED.graphite["--vp-editor-max-width"]);
    // Identity overhaul removed the ambient gradient pool (§2.6: no
    // glow; flat ground + seams). The variant token values remain as
    // the calibrated model, but global.css must not paint the pool.
    expect(globalCss).not.toContain("120% 55% at 50% -12%");
    expect(globalCss).toContain("background: var(--vp-pad-surface-ground)");
    expect(studio["--vp-ambient-pool-width"]).toBe("120%");
    expect(studio["--vp-ambient-pool-height"]).toBe("55%");
    expect(studio["--vp-ambient-accent-mix"]).toBe("9%");
    // Rhyme tint/underline and section spine from editor.css.
    expect(editorCss).toContain("26%, transparent); box-shadow: inset 0 -2px 0");
    expect(studio["--vp-rhyme-tint-mix"]).toBe("26%");
    expect(studio["--vp-rhyme-mark-width"]).toBe("2px");
    expect(editorCss).toContain("border-left: 2px solid var(--vp-section-color)");
    expect(studio["--vp-section-spine-width"]).toBe("2px");
    // Focus-mode rail/stats opacity from global.css.
    expect(globalCss).toContain(".vp-canvas--focus .vp-stats {\n  opacity: 0.55;");
    expect(studio["--vp-focus-chrome-opacity"]).toBe("0.55");
  });

  it("stage dim opacity is the shipped value on graphite and contrast", () => {
    expect(editorCss).toContain(".vp-section--dimmed {\n  opacity: 0.32;");
    expect(globalCss).toContain(
      'html[data-vp-theme="contrast"] .vp-section--dimmed { opacity: 0.45; }',
    );
    expect(THEME_VARIANTS.stage.dimOpacityByTheme.graphite).toBe(0.32);
    expect(THEME_VARIANTS.stage.dimOpacityByTheme.contrast).toBe(0.45);
    // Paper has no shipped dim value; 0.45 is calibrated to the same
    // effective-contrast band (asserted in the contrast suite below).
    expect(THEME_VARIANTS.stage.dimOpacityByTheme.paper).toBe(0.45);
  });

  it("variants never override the palette (identity stays the theme's)", () => {
    for (const variant of VARIANT_NAMES) {
      for (const theme of THEME_NAMES) {
        const behavior = variantTokens(variant, theme);
        expect(() => assertVariantTokensSafe(behavior)).not.toThrow();
        for (const name of Object.keys(behavior)) {
          expect(PALETTE_TOKEN_NAMES.has(name)).toBe(false);
        }
        const composed = composeTokens(theme, variant);
        for (const [name, value] of Object.entries(THEME_TOKENS[theme])) {
          expect(composed[name]).toBe(value);
        }
      }
    }
    expect(() => assertVariantTokensSafe({ "--vp-color-text": "#fff" })).toThrow(
      /palette/,
    );
    expect(() => assertVariantTokensSafe({ "--vp-rhyme-0": "#fff" })).toThrow(/palette/);
    expect(() => assertVariantTokensSafe({ "--vp-section-verse": "#fff" })).toThrow(
      /palette/,
    );
    expect(() => assertVariantTokensSafe({ "--other": "1" })).toThrow(/namespace/);
  });

  it("pairing suggestions point at real themes and variants", () => {
    for (const entry of THEME_CATALOG) {
      expect(isVariantName(entry.recommendedVariant)).toBe(true);
    }
    for (const variant of VARIANT_CATALOG) {
      expect(isThemeName(variant.defaultTheme)).toBe(true);
    }
    expect(THEME_IDENTITIES.paper.recommendedVariant).toBe("paper");
    expect(THEME_VARIANTS.paper.defaultTheme).toBe("paper");
    expect(THEME_VARIANTS.stage.defaultTheme).toBe("graphite");
  });

  it("emits deterministic CSS blocks; per-theme overrides only where values differ", () => {
    const stage = cssTextForVariant("stage");
    expect(stage).toBe(cssTextForVariant("stage"));
    expect(stage).toContain(':root[data-vp-variant="stage"] {');
    expect(stage).toContain("--vp-focus-dim-opacity: 0.32;");
    expect(stage).toContain(':root[data-vp-theme="paper"][data-vp-variant="stage"] {');
    expect(stage).toContain(':root[data-vp-theme="contrast"][data-vp-variant="stage"] {');
    // Paper behavior dims identically (never) on every theme: one block.
    const paper = cssTextForVariant("paper");
    expect(paper).toContain(':root[data-vp-variant="paper"] {');
    expect(paper).not.toContain("data-vp-theme=");
    expect(paper).toContain("--vp-focus-dim-opacity: 1;");
    expect(paper).toContain("--vp-ambient-accent-mix: 0%;");
  });

  it("if tokens.css gains variant blocks, they must match these token sets", () => {
    // Wiring status: variant tokens are not consumed by CSS yet. When
    // a coordinator drops cssTextForVariant() output into tokens.css,
    // this guard keeps the two copies identical instead of failing
    // merely because wiring happened.
    for (const variant of VARIANT_NAMES) {
      const selector = `:root[data-vp-variant="${variant}"]`;
      if (!tokensCss.includes(selector)) continue;
      expect(tokenBlock(tokensCss, selector)).toEqual(
        variantTokens(variant, "graphite"),
      );
    }
  });
});

/* ------------------------------------------------------------------ */
/* Contrast verification via readability                               */
/* ------------------------------------------------------------------ */

describe("contrast verification", () => {
  it("every theme passes the readability audit with no fails", () => {
    for (const theme of THEME_NAMES) {
      const result = verifyTheme(theme);
      expect(result.ok, `${theme}: ${JSON.stringify(result.checks.filter((c) => c.severity === "fail"))}`).toBe(true);
      expect(result.minPrimaryTextRatio).toBeGreaterThanOrEqual(
        READABILITY_STANDARD.minTextContrast,
      );
    }
  });

  it("body-text ratios are the measured palette values", () => {
    expect(verifyTheme("graphite").bodyTextRatio).toBeCloseTo(16.27, 1);
    expect(verifyTheme("paper").bodyTextRatio).toBeCloseTo(13.46, 1);
    expect(verifyTheme("contrast").bodyTextRatio).toBeCloseTo(21, 1);
    // The catalog claim: contrast text tokens clear 9:1 on primary grounds.
    expect(verifyTheme("contrast").minPrimaryTextRatio).toBeGreaterThanOrEqual(9);
  });

  it("all 9 theme × variant pairings verify with no fails", () => {
    for (const theme of THEME_NAMES) {
      for (const variant of VARIANT_NAMES) {
        const result = verifyVariant(theme, variant);
        const fails = result.checks.filter((c) => c.severity === "fail");
        expect(result.ok, `${variant} on ${theme}: ${JSON.stringify(fails)}`).toBe(true);
        expect(result.checks.length).toBeGreaterThanOrEqual(10);
      }
    }
    const audit = auditThemeCatalog();
    expect(audit.ok).toBe(true);
    expect(audit.themes).toHaveLength(3);
    expect(audit.variants).toHaveLength(9);
    expect(audit.summary.fail).toBe(0);
  });

  it("dimmed text lands in each variant's contrast band on every theme", () => {
    for (const theme of THEME_NAMES) {
      const body = verifyTheme(theme).bodyTextRatio;
      // Stage: deliberately quiet, but never below the 2.5:1 floor.
      const stage = dimmedTextRatio(theme, THEME_VARIANTS.stage.dimOpacityByTheme[theme]);
      expect(stage).toBeGreaterThanOrEqual(DIMMED_CONTRAST_FLOOR.stage);
      expect(stage).toBeLessThan(READABILITY_STANDARD.minTextContrast);
      // Studio: dimmed sections stay fully text-safe while working.
      const studio = dimmedTextRatio(theme, THEME_VARIANTS.studio.dimOpacityByTheme[theme]);
      expect(studio).toBeGreaterThanOrEqual(READABILITY_STANDARD.minTextContrast);
      expect(studio).toBeLessThan(body);
      // Paper: no dimming at all — dimmed ratio is the body ratio.
      const paper = dimmedTextRatio(theme, THEME_VARIANTS.paper.dimOpacityByTheme[theme]);
      expect(paper).toBeCloseTo(
        contrastRatio(THEME_TOKENS[theme]["--vp-color-text"]!, THEME_TOKENS[theme]["--vp-color-bg"]!),
        6,
      );
    }
  });

  it("dimmedTextRatio is monotonic in opacity and validates input", () => {
    const ratios = [0.2, 0.4, 0.6, 0.8, 1].map((o) => dimmedTextRatio("graphite", o));
    for (let i = 1; i < ratios.length; i += 1) {
      expect(ratios[i]!).toBeGreaterThan(ratios[i - 1]!);
    }
    expect(dimmedTextRatio("graphite", 0)).toBeCloseTo(1, 6);
    expect(() => dimmedTextRatio("graphite", 1.5)).toThrow(RangeError);
    expect(() => dimmedTextRatio("graphite", Number.NaN)).toThrow(RangeError);
  });

  it("pins the one ambient warning: paper faint over the shipped 9% pool", () => {
    // Pre-existing shipped behavior (global.css 9% accent pool), not
    // introduced by variants: paper --vp-color-faint over the tinted
    // bg is ~4.23:1. Stage/studio inherit it as a warning; paper
    // behavior (0% mix) does not have it. Weakening the pool or
    // darkening paper faint in tokens.css should shrink this list.
    for (const variant of ["stage", "studio"] as const) {
      const result = verifyVariant("paper", variant);
      const warns = result.checks.filter((c) => c.severity === "warn");
      expect(warns.map((c) => c.id)).toEqual([
        `variant:${variant}-on-paper:ambient-faint`,
      ]);
      expect(warns[0]!.value).toBeCloseTo(4.23, 1);
    }
    const paperBehavior = verifyVariant("paper", "paper");
    expect(paperBehavior.summary.warn).toBe(0);
    // Dark themes have no ambient warning at the same 9% mix.
    for (const theme of ["graphite", "contrast"] as const) {
      expect(verifyVariant(theme, "stage").summary.warn).toBe(0);
    }
  });

  it("rhyme tint and ambient checks carry measured values, not assertions of faith", () => {
    const stage = verifyVariant("graphite", "stage");
    const tint = stage.checks.find((c) => c.id.endsWith(":rhyme-tint-text"));
    expect(tint?.severity).toBe("pass");
    expect(tint?.value).toBeGreaterThanOrEqual(7); // measured ~7.15 at 32%
    const ambient = stage.checks.find((c) => c.id.endsWith(":ambient-text"));
    expect(ambient?.value).toBeGreaterThanOrEqual(
      READABILITY_STANDARD.targetBodyContrast,
    );
  });
});
