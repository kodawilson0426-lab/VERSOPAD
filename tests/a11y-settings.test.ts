// Wave 9 lane 8: accessibility settings model
// (src/design/a11ySettings.ts) — font scale, contrast, motion,
// haptics, and colorblind rhyme mode as one typed model with
// validation and CSS-variable mapping, layered over motion.ts,
// haptics.ts, readability.ts, and editor/rhymeColor.ts.
//
// Invariants pinned here: defaults reproduce the shipped app; the OS
// reduced-motion / forced-colors settings always win; standard
// contrast and full motion emit no inline variables (stylesheet and
// UA stay in charge); high contrast emits the audited contrast
// palette; colorblind rhyme modes emit the audited palettes (lightened
// to clear 4.5:1 when layered on high contrast); apply() removes
// stale managed variables; validate().settings === normalize().

import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  A11Y_MANAGED_CSS_VARS,
  CONTRAST_OPTIONS,
  CONTRAST_PREFERENCES,
  DEFAULT_A11Y_SETTINGS,
  FONT_SCALE_RANGE,
  MOTION_OPTIONS,
  MOTION_PREFERENCES,
  RHYME_COLOR_MODES,
  RHYME_COLOR_OPTIONS,
  RHYME_MODE_PALETTES,
  SCALED_TEXT_TOKENS,
  a11yCssVariables,
  a11yRootAttributes,
  applyA11ySettings,
  describeA11ySettings,
  fontScalePercent,
  isA11ySettings,
  mergeA11ySettings,
  normalizeA11ySettings,
  parseA11ySettings,
  resolveA11ySettings,
  scaledEditorFontSizeRem,
  serializeA11ySettings,
  snapFontScale,
  stepFontScale,
  validateA11ySettings,
} from "../src/design/a11ySettings";
import type {
  A11yRoot,
  A11ySettings,
} from "../src/design/a11ySettings";
import { BASE_TOKENS, THEME_TOKENS } from "../src/design/readability";
import { MOTION_DURATIONS_MS, durationMs } from "../src/design/motion";
import { createHaptics } from "../src/design/haptics";
import {
  contrastRatio,
  rhymeCssVariables,
} from "../src/editor/rhymeColor";

const tokensCss = readFileSync(
  new URL("../src/design/tokens.css", import.meta.url),
  "utf8",
);

function settings(patch: Partial<A11ySettings> = {}): A11ySettings {
  return { ...DEFAULT_A11Y_SETTINGS, ...patch };
}

function fakeRoot(): A11yRoot & {
  attributes: Map<string, string>;
  properties: Map<string, string>;
} {
  const attributes = new Map<string, string>();
  const properties = new Map<string, string>();
  return {
    attributes,
    properties,
    setAttribute: (name, value) => void attributes.set(name, value),
    style: {
      setProperty: (name, value) => void properties.set(name, value),
      removeProperty: (name) => void properties.delete(name),
    },
  };
}

describe("defaults reproduce the shipped app", () => {
  it("scale 1, system contrast/motion, haptics on, theme rhyme hues", () => {
    expect(DEFAULT_A11Y_SETTINGS).toEqual({
      version: 1,
      fontScale: 1,
      contrast: "system",
      motion: "system",
      hapticsEnabled: true,
      rhymeColorMode: "theme",
    });
    expect(Object.isFrozen(DEFAULT_A11Y_SETTINGS)).toBe(true);
  });

  it("option catalogs cover every enum value with plain language", () => {
    expect(CONTRAST_OPTIONS.map((o) => o.id)).toEqual([...CONTRAST_PREFERENCES]);
    expect(MOTION_OPTIONS.map((o) => o.id)).toEqual([...MOTION_PREFERENCES]);
    expect(RHYME_COLOR_OPTIONS.map((o) => o.id)).toEqual([...RHYME_COLOR_MODES]);
    for (const option of [
      ...CONTRAST_OPTIONS,
      ...MOTION_OPTIONS,
      ...RHYME_COLOR_OPTIONS,
    ]) {
      expect(option.label.length).toBeGreaterThan(0);
      expect(option.explanation.length).toBeGreaterThan(0);
      expect(option.explanation.length).toBeLessThanOrEqual(110);
    }
  });

  it("rhyme modes map to the audited palettes (theme = none)", () => {
    expect(RHYME_MODE_PALETTES).toEqual({
      theme: null,
      "colorblind-safe": "okabe-ito",
      "tol-muted": "tol-muted",
      "patterns-only": "mono-amber",
    });
  });
});

describe("font scale arithmetic", () => {
  it("range is 1.0–2.0 on a 0.05 grid (floors preserved, 200% reachable)", () => {
    expect(FONT_SCALE_RANGE).toEqual({ min: 1, max: 2, step: 0.05 });
  });

  it("snapFontScale clamps, snaps, and survives non-finite input", () => {
    expect(snapFontScale(1)).toBe(1);
    expect(snapFontScale(0.5)).toBe(1);
    expect(snapFontScale(3)).toBe(2);
    expect(snapFontScale(1.13)).toBe(1.15);
    expect(snapFontScale(1.12)).toBe(1.1);
    expect(snapFontScale(1.125)).toBe(1.15);
    expect(snapFontScale(Number.NaN)).toBe(1);
    expect(snapFontScale(Number.POSITIVE_INFINITY)).toBe(1);
    // No binary-float dust in the result.
    expect(String(snapFontScale(1.15))).toBe("1.15");
  });

  it("percent and stepping", () => {
    expect(fontScalePercent(1)).toBe(100);
    expect(fontScalePercent(1.25)).toBe(125);
    expect(fontScalePercent(2)).toBe(200);
    expect(stepFontScale(1, 2)).toBe(1.1);
    expect(stepFontScale(1.1, -2)).toBe(1);
    expect(stepFontScale(2, 5)).toBe(2);
    expect(stepFontScale(1, -5)).toBe(1);
    expect(() => stepFontScale(1, 0.5)).toThrow(RangeError);
  });

  it("scaledEditorFontSizeRem composes with the settings.ts editor size", () => {
    expect(scaledEditorFontSizeRem(1.125, 1)).toBe(1.125);
    expect(scaledEditorFontSizeRem(1.125, 1.5)).toBe(1.6875);
    expect(scaledEditorFontSizeRem(1.5, 2)).toBe(3);
    expect(() => scaledEditorFontSizeRem(0, 1)).toThrow(RangeError);
    expect(() => scaledEditorFontSizeRem(Number.NaN, 1)).toThrow(RangeError);
  });
});

describe("normalizeA11ySettings (forgiving recovery)", () => {
  it("falls back per-field, keeping valid fields", () => {
    const out = normalizeA11ySettings({
      fontScale: "huge",
      contrast: "high",
      motion: "sideways",
      hapticsEnabled: false,
      rhymeColorMode: "colorblind-safe",
    });
    expect(out).toEqual(
      settings({
        contrast: "high",
        hapticsEnabled: false,
        rhymeColorMode: "colorblind-safe",
      }),
    );
  });

  it("clamps and snaps fontScale; rejects non-numbers", () => {
    expect(normalizeA11ySettings({ fontScale: 99 }).fontScale).toBe(2);
    expect(normalizeA11ySettings({ fontScale: 0 }).fontScale).toBe(1);
    expect(normalizeA11ySettings({ fontScale: 1.13 }).fontScale).toBe(1.15);
    expect(normalizeA11ySettings({ fontScale: Number.NaN }).fontScale).toBe(1);
  });

  it("survives null / array / primitive input", () => {
    for (const input of [null, undefined, [], "x", 42]) {
      expect(normalizeA11ySettings(input)).toEqual(DEFAULT_A11Y_SETTINGS);
    }
  });

  it("reads legacy boolean aliases only when the canonical field is absent", () => {
    expect(normalizeA11ySettings({ reducedMotion: true }).motion).toBe("reduced");
    expect(normalizeA11ySettings({ reducedMotion: false }).motion).toBe("system");
    expect(normalizeA11ySettings({ highContrast: true }).contrast).toBe("high");
    expect(normalizeA11ySettings({ highContrast: false }).contrast).toBe(
      "standard",
    );
    expect(normalizeA11ySettings({ haptics: false }).hapticsEnabled).toBe(false);
    expect(normalizeA11ySettings({ colorblindRhyme: true }).rhymeColorMode).toBe(
      "colorblind-safe",
    );
    // Canonical field wins over a disagreeing alias.
    expect(
      normalizeA11ySettings({ motion: "full", reducedMotion: true }).motion,
    ).toBe("full");
    expect(
      normalizeA11ySettings({ contrast: "standard", highContrast: true }).contrast,
    ).toBe("standard");
  });

  it("merge, parse, serialize round-trip; damage yields defaults", () => {
    const merged = mergeA11ySettings(settings(), { fontScale: 1.3 });
    expect(merged.fontScale).toBe(1.3);
    expect(parseA11ySettings(serializeA11ySettings(merged))).toEqual(merged);
    expect(parseA11ySettings(null)).toEqual(DEFAULT_A11Y_SETTINGS);
    expect(parseA11ySettings("{not json")).toEqual(DEFAULT_A11Y_SETTINGS);
    expect(parseA11ySettings('"a string"')).toEqual(DEFAULT_A11Y_SETTINGS);
  });
});

describe("validateA11ySettings (reporting)", () => {
  it("accepts defaults and a fully-specified valid object", () => {
    expect(validateA11ySettings(DEFAULT_A11Y_SETTINGS)).toEqual({
      ok: true,
      settings: DEFAULT_A11Y_SETTINGS,
      issues: [],
    });
    const full = settings({
      fontScale: 1.45,
      contrast: "high",
      motion: "reduced",
      hapticsEnabled: false,
      rhymeColorMode: "patterns-only",
    });
    expect(validateA11ySettings(full).ok).toBe(true);
    // Partial input is valid: absent fields take defaults.
    expect(validateA11ySettings({}).ok).toBe(true);
  });

  it("reports each fixable problem with field, code, and message", () => {
    const result = validateA11ySettings({
      version: 2,
      fontScale: 3,
      contrast: "neon",
      motion: 7,
      hapticsEnabled: "yes",
      rhymeColorMode: "rainbow",
    });
    expect(result.ok).toBe(false);
    const byField = new Map(result.issues.map((i) => [i.field, i]));
    expect(byField.get("version")?.code).toBe("unsupported-version");
    expect(byField.get("fontScale")?.code).toBe("out-of-range");
    expect(byField.get("contrast")?.code).toBe("invalid-value");
    expect(byField.get("motion")?.code).toBe("invalid-type");
    expect(byField.get("hapticsEnabled")?.code).toBe("invalid-type");
    expect(byField.get("rhymeColorMode")?.code).toBe("invalid-value");
    for (const issue of result.issues) {
      expect(issue.severity).toBe("error");
      expect(issue.message.length).toBeGreaterThan(0);
    }
    // The recovered settings are still complete and valid.
    expect(result.settings.fontScale).toBe(2);
    expect(isA11ySettings(result.settings)).toBe(true);
  });

  it("flags off-grid fontScale and non-object input", () => {
    const offStep = validateA11ySettings({ fontScale: 1.13 });
    expect(offStep.ok).toBe(false);
    expect(offStep.issues[0]?.code).toBe("off-step");
    expect(offStep.settings.fontScale).toBe(1.15);

    const notObject = validateA11ySettings(null);
    expect(notObject.ok).toBe(false);
    expect(notObject.issues[0]?.code).toBe("not-an-object");
    expect(notObject.settings).toEqual(DEFAULT_A11Y_SETTINGS);
  });

  it("unknown fields and aliases warn without failing", () => {
    const result = validateA11ySettings({
      futureField: true,
      reducedMotion: true,
    });
    expect(result.ok).toBe(true);
    expect(result.issues.map((i) => i.code).sort()).toEqual([
      "deprecated-alias",
      "unknown-field",
    ]);
    expect(result.issues.every((i) => i.severity === "warning")).toBe(true);
    expect(result.settings.motion).toBe("reduced");
  });

  it("surfaces preference/OS conflicts as warnings", () => {
    const motion = validateA11ySettings(settings({ motion: "full" }), {
      osReducedMotion: true,
    });
    expect(motion.ok).toBe(true);
    expect(motion.issues).toHaveLength(1);
    expect(motion.issues[0]).toMatchObject({ field: "motion", code: "conflict" });

    const theme = validateA11ySettings(settings({ contrast: "standard" }), {
      theme: "contrast",
    });
    expect(theme.issues[0]).toMatchObject({ field: "contrast", code: "conflict" });

    const forced = validateA11ySettings(settings({ contrast: "standard" }), {
      osForcedColors: true,
    });
    expect(forced.issues[0]).toMatchObject({ field: "contrast", code: "conflict" });

    // No environment, no conflict claims.
    expect(validateA11ySettings(settings({ motion: "full" })).issues).toEqual([]);
  });

  it("validate().settings always equals normalize() of the same input", () => {
    const inputs: unknown[] = [
      null,
      {},
      { fontScale: 1.13, contrast: "high" },
      { reducedMotion: true, mystery: 1 },
      { fontScale: "big", hapticsEnabled: 0 },
      settings({ rhymeColorMode: "tol-muted" }),
    ];
    for (const input of inputs) {
      expect(validateA11ySettings(input).settings).toEqual(
        normalizeA11ySettings(input),
      );
    }
  });

  it("isA11ySettings is strict about keys and values", () => {
    expect(isA11ySettings(DEFAULT_A11Y_SETTINGS)).toBe(true);
    expect(isA11ySettings({ fontScale: 1.2 })).toBe(true);
    expect(isA11ySettings({ fontScale: 1.2, extra: 1 })).toBe(false);
    expect(isA11ySettings({ fontScale: 9 })).toBe(false);
    expect(isA11ySettings(null)).toBe(false);
  });
});

describe("resolveA11ySettings", () => {
  it("contrast: setting, system, theme, and forced-colors sources", () => {
    expect(resolveA11ySettings(settings({ contrast: "high" }))).toMatchObject({
      contrast: "high",
      contrastSource: "setting",
    });
    expect(
      resolveA11ySettings(settings(), { osPrefersContrastMore: true }),
    ).toMatchObject({ contrast: "high", contrastSource: "system" });
    expect(
      resolveA11ySettings(settings({ contrast: "standard" }), {
        osPrefersContrastMore: true,
      }),
    ).toMatchObject({ contrast: "standard", contrastSource: "default" });
    expect(
      resolveA11ySettings(settings({ contrast: "standard" }), {
        theme: "contrast",
      }),
    ).toMatchObject({ contrast: "high", contrastSource: "theme" });
    expect(
      resolveA11ySettings(settings({ contrast: "standard" }), {
        osForcedColors: true,
      }),
    ).toMatchObject({
      contrast: "high",
      contrastSource: "forced-colors",
      forcedColors: true,
    });
    expect(resolveA11ySettings(settings())).toMatchObject({
      contrast: "standard",
      contrastSource: "default",
      forcedColors: false,
    });
  });

  it("motion: the OS always wins; 'full' cannot override it", () => {
    expect(resolveA11ySettings(settings({ motion: "reduced" }))).toMatchObject({
      reducedMotion: true,
      motionSource: "setting",
    });
    expect(
      resolveA11ySettings(settings({ motion: "full" }), {
        osReducedMotion: true,
      }),
    ).toMatchObject({ reducedMotion: true, motionSource: "system" });
    expect(
      resolveA11ySettings(settings(), { osReducedMotion: true }),
    ).toMatchObject({ reducedMotion: true, motionSource: "system" });
    expect(resolveA11ySettings(settings({ motion: "full" }))).toMatchObject({
      reducedMotion: false,
      motionSource: "default",
    });
    // Resolved reduction gates the motion tokens to zero.
    const reduced = resolveA11ySettings(settings(), { osReducedMotion: true });
    expect(durationMs("med", reduced.reducedMotion)).toBe(0);
    expect(durationMs("med", resolveA11ySettings(settings()).reducedMotion)).toBe(
      MOTION_DURATIONS_MS.med,
    );
  });

  it("rhyme theme follows the ground the hues sit on", () => {
    expect(resolveA11ySettings(settings()).rhymeTheme).toBe("dark");
    expect(resolveA11ySettings(settings(), { theme: "paper" }).rhymeTheme).toBe(
      "light",
    );
    // High contrast is a black ground even over the paper theme.
    expect(
      resolveA11ySettings(settings({ contrast: "high" }), { theme: "paper" })
        .rhymeTheme,
    ).toBe("dark");
    expect(
      resolveA11ySettings(settings({ rhymeColorMode: "colorblind-safe" }))
        .rhymePaletteId,
    ).toBe("okabe-ito");
    expect(resolveA11ySettings(settings()).rhymePaletteId).toBeNull();
  });

  it("haptics flag passes through to the haptics controller", () => {
    const vibrate = vi.fn(() => true);
    const off = createHaptics({
      enabled: resolveA11ySettings(settings({ hapticsEnabled: false }))
        .hapticsEnabled,
      vibrate,
    });
    const result = off.fire("click");
    expect(vibrate).not.toHaveBeenCalled();
    expect(result.reason).toBe("disabled");
    // The visual twin still fires: haptics off never loses information.
    expect(result.visualTwin.announce).toBe("Saved");

    const on = createHaptics({
      enabled: resolveA11ySettings(settings()).hapticsEnabled,
      vibrate,
    });
    expect(on.fire("click").vibrated).toBe(true);
    expect(vibrate).toHaveBeenCalledTimes(1);
  });
});

describe("a11yCssVariables: font scale", () => {
  it("multiplies every UI type token by the scale, from BASE_TOKENS", () => {
    const vars = a11yCssVariables(settings({ fontScale: 1.25 }));
    expect(vars["--vp-a11y-font-scale"]).toBe("1.25");
    for (const token of SCALED_TEXT_TOKENS) {
      expect(vars[token]).toBe(`calc(${BASE_TOKENS[token]} * 1.25)`);
      // The base token really exists in the shipped stylesheet.
      expect(tokensCss).toContain(`${token}:`);
    }
    expect(vars["--vp-touch-target"]).toBe("max(48px, calc(2.75rem * 1.25))");
  });

  it("at scale 1 the type tokens are identity and targets hit the 48dp floor", () => {
    const vars = a11yCssVariables(settings());
    for (const token of SCALED_TEXT_TOKENS) {
      expect(vars[token]).toBe(`calc(${BASE_TOKENS[token]} * 1)`);
    }
    expect(vars["--vp-touch-target"]).toBe("max(48px, calc(2.75rem * 1))");
  });

  it("never touches the editor size (settings.ts owns it)", () => {
    const vars = a11yCssVariables(settings({ fontScale: 2 }));
    expect(vars).not.toHaveProperty("--vp-editor-font-size");
    expect(vars).not.toHaveProperty("--vp-editor-line-height");
  });
});

describe("a11yCssVariables: contrast + motion omission rules", () => {
  it("standard contrast + full motion emit no palette/duration variables", () => {
    const vars = a11yCssVariables(settings({ motion: "full" }));
    for (const name of Object.keys(vars)) {
      expect(name.startsWith("--vp-color-")).toBe(false);
      expect(name.startsWith("--vp-section-")).toBe(false);
      expect(name.startsWith("--vp-duration-")).toBe(false);
      expect(name.startsWith("--vp-rhyme-")).toBe(false);
    }
    expect(vars).not.toHaveProperty("--vp-stagger-step");
    expect(vars).not.toHaveProperty("--vp-motion-fast");
  });

  it("high contrast emits the full audited contrast palette", () => {
    const vars = a11yCssVariables(settings({ contrast: "high" }));
    for (const [name, value] of Object.entries(THEME_TOKENS.contrast)) {
      expect(vars[name]).toBe(value);
    }
    // System preference + OS request resolves the same way.
    const viaSystem = a11yCssVariables(settings(), {
      osPrefersContrastMore: true,
    });
    expect(viaSystem["--vp-color-bg"]).toBe(THEME_TOKENS.contrast["--vp-color-bg"]);
  });

  it("reduced motion emits the tokens.css kill-switch, from any source", () => {
    for (const vars of [
      a11yCssVariables(settings({ motion: "reduced" })),
      a11yCssVariables(settings({ motion: "full" }), { osReducedMotion: true }),
    ]) {
      for (const name of Object.keys(MOTION_DURATIONS_MS)) {
        expect(vars[`--vp-duration-${name}`]).toBe("0ms");
        expect(tokensCss).toContain(`--vp-duration-${name}:`);
      }
      expect(vars["--vp-stagger-step"]).toBe("0ms");
      expect(vars["--vp-motion-fast"]).toBe("0ms");
      expect(vars["--vp-motion-med"]).toBe("0ms");
      expect(vars["--vp-motion-sheet"]).toBe("0ms");
    }
    // The stylesheet kill-switch zeroes the same names.
    const reducedBlock = tokensCss.slice(
      tokensCss.indexOf(':root[data-vp-motion="reduced"]'),
    );
    for (const name of [
      ...Object.keys(MOTION_DURATIONS_MS).map((n) => `--vp-duration-${n}`),
      "--vp-stagger-step",
      "--vp-motion-fast",
      "--vp-motion-med",
      "--vp-motion-sheet",
    ]) {
      expect(reducedBlock).toContain(`${name}: 0ms`);
    }
  });

  it("forced colors emit no hues at all, but keep font/motion/patterns", () => {
    const vars = a11yCssVariables(
      settings({
        contrast: "high",
        motion: "reduced",
        rhymeColorMode: "colorblind-safe",
      }),
      { osForcedColors: true },
    );
    for (const name of Object.keys(vars)) {
      expect(name.startsWith("--vp-color-")).toBe(false);
      expect(name.startsWith("--vp-section-")).toBe(false);
      expect(/^--vp-rhyme-\d$/.test(name)).toBe(false);
    }
    expect(vars["--vp-rhyme-pattern-0"]).toBe("solid");
    expect(vars["--vp-a11y-font-scale"]).toBe("1");
    expect(vars["--vp-duration-med"]).toBe("0ms");
  });
});

describe("a11yCssVariables: colorblind rhyme modes", () => {
  it("colorblind-safe emits the Okabe–Ito rendering for the ground", () => {
    const dark = a11yCssVariables(settings({ rhymeColorMode: "colorblind-safe" }));
    for (const [name, value] of Object.entries(
      rhymeCssVariables("okabe-ito", "dark"),
    )) {
      expect(dark[name]).toBe(value);
    }
    // Slot 7 (no palette family) falls back to neutral text + solid.
    expect(dark["--vp-rhyme-7"]).toBe(THEME_TOKENS.graphite["--vp-color-text"]);
    expect(dark["--vp-rhyme-pattern-7"]).toBe("solid");

    const light = a11yCssVariables(
      settings({ rhymeColorMode: "colorblind-safe" }),
      { theme: "paper" },
    );
    for (const [name, value] of Object.entries(
      rhymeCssVariables("okabe-ito", "light"),
    )) {
      expect(light[name]).toBe(value);
    }
    expect(light["--vp-rhyme-7"]).toBe(THEME_TOKENS.paper["--vp-color-text"]);
  });

  it("tol-muted and patterns-only emit their palettes; patterns-only is one hue", () => {
    const tol = a11yCssVariables(settings({ rhymeColorMode: "tol-muted" }));
    for (const [name, value] of Object.entries(
      rhymeCssVariables("tol-muted", "dark"),
    )) {
      expect(tol[name]).toBe(value);
    }

    const mono = a11yCssVariables(settings({ rhymeColorMode: "patterns-only" }));
    const hues = new Set(
      Array.from({ length: 7 }, (_, i) => mono[`--vp-rhyme-${i}`]),
    );
    expect(hues.size).toBe(1);
    const patterns = new Set(
      Array.from({ length: 7 }, (_, i) => mono[`--vp-rhyme-pattern-${i}`]),
    );
    expect(patterns.size).toBe(7);
  });

  it("every mode keeps distinct underline patterns (never color-only)", () => {
    for (const mode of RHYME_COLOR_MODES) {
      if (mode === "theme") continue;
      const vars = a11yCssVariables(settings({ rhymeColorMode: mode }));
      const patterns = Array.from(
        { length: 7 },
        (_, i) => vars[`--vp-rhyme-pattern-${i}`],
      );
      expect(new Set(patterns).size).toBe(7);
    }
  });

  it("layered on high contrast, rhyme hues still clear 4.5:1 on its surfaces", () => {
    const surfaces = [
      THEME_TOKENS.contrast["--vp-color-bg"]!,
      THEME_TOKENS.contrast["--vp-color-surface"]!,
      THEME_TOKENS.contrast["--vp-color-surface-raised"]!,
    ];
    for (const mode of ["colorblind-safe", "tol-muted", "patterns-only"] as const) {
      const vars = a11yCssVariables(
        settings({ contrast: "high", rhymeColorMode: mode }),
      );
      // The contrast palette is still underneath…
      expect(vars["--vp-color-bg"]).toBe("#000000");
      // …and every rhyme hue clears the text floor on all surfaces.
      for (let slot = 0; slot < 7; slot += 1) {
        const hex = vars[`--vp-rhyme-${slot}`]!;
        for (const surface of surfaces) {
          expect(contrastRatio(hex, surface)).toBeGreaterThanOrEqual(4.5);
        }
      }
      expect(vars["--vp-rhyme-7"]).toBe(THEME_TOKENS.contrast["--vp-color-text"]);
    }
  });
});

describe("root attributes + apply", () => {
  it("attributes carry effective values in the existing data-vp-* contract", () => {
    expect(
      a11yRootAttributes(
        settings({
          fontScale: 1.5,
          contrast: "high",
          motion: "reduced",
          hapticsEnabled: false,
          rhymeColorMode: "colorblind-safe",
        }),
      ),
    ).toEqual({
      "data-vp-font-scale": "150",
      "data-vp-contrast": "high",
      "data-vp-motion": "reduced",
      "data-vp-haptics": "off",
      "data-vp-rhyme-color": "colorblind-safe",
      "data-vp-forced-colors": "off",
    });
    // OS reduction shows up as effective "reduced" even for "full".
    expect(
      a11yRootAttributes(settings({ motion: "full" }), {
        osReducedMotion: true,
      })["data-vp-motion"],
    ).toBe("reduced");
  });

  it("apply sets attributes + variables and returns the resolution", () => {
    const root = fakeRoot();
    const resolved = applyA11ySettings(
      settings({ contrast: "high", motion: "reduced" }),
      root,
    );
    expect(resolved.contrast).toBe("high");
    expect(root.attributes.get("data-vp-motion")).toBe("reduced");
    expect(root.properties.get("--vp-color-bg")).toBe("#000000");
    expect(root.properties.get("--vp-duration-med")).toBe("0ms");
  });

  it("apply removes stale managed variables when settings relax", () => {
    const root = fakeRoot();
    applyA11ySettings(
      settings({
        contrast: "high",
        motion: "reduced",
        rhymeColorMode: "colorblind-safe",
      }),
      root,
    );
    expect(root.properties.has("--vp-color-bg")).toBe(true);
    expect(root.properties.has("--vp-duration-med")).toBe(true);
    expect(root.properties.has("--vp-rhyme-pattern-0")).toBe(true);

    applyA11ySettings(settings(), root);
    expect(root.properties.has("--vp-color-bg")).toBe(false);
    expect(root.properties.has("--vp-duration-med")).toBe(false);
    expect(root.properties.has("--vp-rhyme-0")).toBe(false);
    expect(root.properties.has("--vp-rhyme-pattern-0")).toBe(false);
    // Font-scale variables are always managed and stay set.
    expect(root.properties.get("--vp-a11y-font-scale")).toBe("1");
    expect(root.attributes.get("data-vp-contrast")).toBe("standard");
    expect(root.attributes.get("data-vp-motion")).toBe("full");
  });

  it("apply is idempotent", () => {
    const root = fakeRoot();
    const input = settings({ fontScale: 1.3, rhymeColorMode: "tol-muted" });
    applyA11ySettings(input, root, { theme: "paper" });
    const first = new Map(root.properties);
    applyA11ySettings(input, root, { theme: "paper" });
    expect(root.properties).toEqual(first);
  });

  it("every emitted variable is in the managed list (no stale leaks)", () => {
    const managed = new Set(A11Y_MANAGED_CSS_VARS);
    for (const contrast of CONTRAST_PREFERENCES) {
      for (const motion of MOTION_PREFERENCES) {
        for (const rhymeColorMode of RHYME_COLOR_MODES) {
          for (const env of [
            {},
            { theme: "paper" as const },
            { osForcedColors: true },
            { osReducedMotion: true, osPrefersContrastMore: true },
          ]) {
            const vars = a11yCssVariables(
              settings({ contrast, motion, rhymeColorMode, fontScale: 1.6 }),
              env,
            );
            for (const name of Object.keys(vars)) {
              expect(managed.has(name)).toBe(true);
            }
          }
        }
      }
    }
  });
});

describe("describeA11ySettings", () => {
  it("describes effective state, naming overrides honestly", () => {
    expect(describeA11ySettings(settings())).toEqual([
      "Text size 100 percent",
      "Standard contrast",
      "Full motion",
      "Haptics on",
      "Rhyme colors: theme colors, with patterns and letters",
    ]);
    expect(
      describeA11ySettings(
        settings({
          fontScale: 1.5,
          motion: "full",
          hapticsEnabled: false,
          rhymeColorMode: "colorblind-safe",
        }),
        { osReducedMotion: true, osPrefersContrastMore: true },
      ),
    ).toEqual([
      "Text size 150 percent",
      "High contrast on (device setting)",
      "Reduced motion on (device setting)",
      "Haptics off",
      "Rhyme colors: colorblind-safe, with patterns and letters",
    ]);
    expect(
      describeA11ySettings(settings(), { osForcedColors: true })[1],
    ).toBe("Forced colors on (device palette)");
  });
});
