// Lane G8: settings store/persistence/apply + theme contrast, computed
// from the real src/design/tokens.css so the numbers cannot drift from
// what ships. No DOM: storage and root are injected fakes.

import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_SETTINGS,
  FONT_SIZE_RANGE,
  LINE_HEIGHT_RANGE,
  SETTINGS_STORAGE_KEY,
  applySettings,
  createSettingsStore,
  effectiveReducedMotion,
  normalizeSettings,
  parseSettings,
  resolveTheme,
  shouldShowOnboarding,
} from "../src/settings";
import type { SettingsRoot, SettingsStorage } from "../src/settings";

function fakeStorage(initial: Record<string, string> = {}): SettingsStorage & {
  data: Map<string, string>;
} {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

describe("defaults reproduce the pre-settings app", () => {
  it("system theme, 1.125rem/1.75, dimming+highlights on, OS motion", () => {
    expect(DEFAULT_SETTINGS).toEqual({
      version: 1,
      theme: "system",
      editorFontSizeRem: 1.125,
      editorLineHeight: 1.75,
      focusDimming: true,
      rhymeHighlights: true,
      reducedMotion: false,
      onboardingDismissed: false,
    });
  });
});

describe("normalizeSettings", () => {
  it("falls back per-field, keeping valid fields", () => {
    const out = normalizeSettings({
      theme: "contrast",
      editorFontSizeRem: "huge",
      focusDimming: false,
      rhymeHighlights: "yes",
    });
    expect(out.theme).toBe("contrast");
    expect(out.editorFontSizeRem).toBe(DEFAULT_SETTINGS.editorFontSizeRem);
    expect(out.focusDimming).toBe(false);
    expect(out.rhymeHighlights).toBe(true);
  });

  it("rejects unknown themes and clamps numeric ranges", () => {
    expect(normalizeSettings({ theme: "neon" }).theme).toBe("system");
    expect(normalizeSettings({ editorFontSizeRem: 99 }).editorFontSizeRem).toBe(
      FONT_SIZE_RANGE.max,
    );
    expect(normalizeSettings({ editorFontSizeRem: 0 }).editorFontSizeRem).toBe(
      FONT_SIZE_RANGE.min,
    );
    expect(normalizeSettings({ editorLineHeight: 99 }).editorLineHeight).toBe(
      LINE_HEIGHT_RANGE.max,
    );
    expect(
      normalizeSettings({ editorFontSizeRem: Number.NaN }).editorFontSizeRem,
    ).toBe(DEFAULT_SETTINGS.editorFontSizeRem);
  });

  it("survives null / non-object input", () => {
    expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings("junk")).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings("{not json")).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
  });
});

describe("store persistence (additive)", () => {
  it("persists updates and reloads them", () => {
    const storage = fakeStorage();
    const store = createSettingsStore(storage);
    store.update({ theme: "paper", editorFontSizeRem: 1.25 });
    const reloaded = createSettingsStore(storage);
    expect(reloaded.get().theme).toBe("paper");
    expect(reloaded.get().editorFontSizeRem).toBe(1.25);
    expect(storage.data.has(SETTINGS_STORAGE_KEY)).toBe(true);
  });

  it("preserves unknown fields from a newer build on every save", () => {
    const storage = fakeStorage({
      [SETTINGS_STORAGE_KEY]: JSON.stringify({
        theme: "graphite",
        futureSetting: { nested: [1, 2] },
      }),
    });
    const store = createSettingsStore(storage);
    store.update({ focusDimming: false });
    const saved = JSON.parse(storage.data.get(SETTINGS_STORAGE_KEY)!);
    expect(saved.futureSetting).toEqual({ nested: [1, 2] });
    expect(saved.theme).toBe("graphite");
    expect(saved.focusDimming).toBe(false);
  });

  it("damaged storage yields defaults, then saves cleanly", () => {
    const storage = fakeStorage({ [SETTINGS_STORAGE_KEY]: "{broken" });
    const store = createSettingsStore(storage);
    expect(store.get()).toEqual(DEFAULT_SETTINGS);
    store.update({ theme: "contrast" });
    expect(JSON.parse(storage.data.get(SETTINGS_STORAGE_KEY)!).theme).toBe(
      "contrast",
    );
  });

  it("storage that throws never breaks the session", () => {
    const hostile: SettingsStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => undefined,
    };
    const store = createSettingsStore(hostile);
    expect(store.update({ theme: "paper" }).theme).toBe("paper");
    expect(store.get().theme).toBe("paper");
  });

  it("notifies subscribers; unsubscribe works", () => {
    const store = createSettingsStore(fakeStorage());
    const listener = vi.fn();
    const off = store.subscribe(listener);
    store.update({ rhymeHighlights: false });
    expect(listener).toHaveBeenCalledTimes(1);
    off();
    store.update({ rhymeHighlights: true });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("reset restores defaults but keeps onboarding dismissal", () => {
    const store = createSettingsStore(fakeStorage());
    store.update({ theme: "contrast", onboardingDismissed: true });
    const reset = store.reset();
    expect(reset.theme).toBe("system");
    expect(reset.onboardingDismissed).toBe(true);
    expect(shouldShowOnboarding(reset)).toBe(false);
    expect(shouldShowOnboarding({ ...DEFAULT_SETTINGS })).toBe(true);
  });
});

describe("theme + motion resolution", () => {
  it("system resolves graphite on dark OS, paper on light OS", () => {
    expect(resolveTheme("system", true)).toBe("graphite");
    expect(resolveTheme("system", false)).toBe("paper");
    expect(resolveTheme("paper", true)).toBe("paper");
    expect(resolveTheme("graphite", false)).toBe("graphite");
    expect(resolveTheme("contrast", false)).toBe("contrast");
  });

  it("OS reduced motion always wins; toggle only adds", () => {
    const off = { ...DEFAULT_SETTINGS, reducedMotion: false };
    const on = { ...DEFAULT_SETTINGS, reducedMotion: true };
    expect(effectiveReducedMotion(off, true)).toBe(true);
    expect(effectiveReducedMotion(off, false)).toBe(false);
    expect(effectiveReducedMotion(on, false)).toBe(true);
  });
});

describe("applySettings", () => {
  function fakeRoot() {
    const attrs = new Map<string, string>();
    const vars = new Map<string, string>();
    const root: SettingsRoot = {
      setAttribute: (name, value) => void attrs.set(name, value),
      style: { setProperty: (name, value) => void vars.set(name, value) },
    };
    return { root, attrs, vars };
  }

  it("sets theme/motion/toggle attributes and editor CSS variables", () => {
    const { root, attrs, vars } = fakeRoot();
    const result = applySettings(
      {
        ...DEFAULT_SETTINGS,
        theme: "contrast",
        editorFontSizeRem: 1.25,
        editorLineHeight: 1.9,
        focusDimming: false,
        rhymeHighlights: false,
        reducedMotion: true,
      },
      root,
      { osDark: false, osReducedMotion: false },
    );
    expect(result).toEqual({ theme: "contrast", reducedMotion: true });
    expect(attrs.get("data-vp-theme")).toBe("contrast");
    expect(attrs.get("data-vp-motion")).toBe("reduced");
    expect(attrs.get("data-vp-focus-dimming")).toBe("off");
    expect(attrs.get("data-vp-rhyme-highlights")).toBe("off");
    expect(vars.get("--vp-editor-font-size")).toBe("1.25rem");
    expect(vars.get("--vp-editor-line-height")).toBe("1.9");
  });

  it("system theme + OS motion flow through apply", () => {
    const { root, attrs } = fakeRoot();
    applySettings({ ...DEFAULT_SETTINGS }, root, {
      osDark: false,
      osReducedMotion: true,
    });
    expect(attrs.get("data-vp-theme")).toBe("paper");
    expect(attrs.get("data-vp-motion")).toBe("reduced");
    expect(attrs.get("data-vp-focus-dimming")).toBe("on");
    expect(attrs.get("data-vp-rhyme-highlights")).toBe("on");
  });
});

/* ---------------- contrast, from the shipped tokens.css ---------------- */

const tokensCss = readFileSync(
  new URL("../src/design/tokens.css", import.meta.url),
  "utf8",
);
const globalCss = readFileSync(
  new URL("../src/design/global.css", import.meta.url),
  "utf8",
);

/** Extract `--name: #hex` pairs from the first block matching `selector`. */
function palette(selector: string): Map<string, string> {
  const start = tokensCss.indexOf(selector);
  expect(start, `selector ${selector} exists`).toBeGreaterThanOrEqual(0);
  const open = tokensCss.indexOf("{", start);
  const close = tokensCss.indexOf("\n}", open);
  const body = tokensCss.slice(open, close);
  const vars = new Map<string, string>();
  for (const match of body.matchAll(/(--vp-[a-z0-9-]+):\s*(#[0-9a-f]{6})/gi)) {
    vars.set(match[1], match[2].toLowerCase());
  }
  return vars;
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const linear = channels.map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const THEMES = {
  graphite: palette(":root {"),
  paper: palette(':root[data-vp-theme="paper"]'),
  contrast: palette(':root[data-vp-theme="contrast"]'),
} as const;

const TEXT_TOKENS = [
  "--vp-color-text",
  "--vp-color-muted",
  "--vp-color-faint",
  "--vp-color-accent",
  "--vp-color-danger",
  "--vp-color-success",
];
const SURFACES = [
  "--vp-color-bg",
  "--vp-color-surface",
  "--vp-color-surface-raised",
];

describe("theme contrast (WCAG AA, from tokens.css)", () => {
  for (const [theme, vars] of Object.entries(THEMES)) {
    it(`${theme}: every text token >= 4.5:1 on bg/surface/raised`, () => {
      for (const fg of TEXT_TOKENS) {
        for (const bg of SURFACES) {
          const ratio = contrastRatio(vars.get(fg)!, vars.get(bg)!);
          expect(
            ratio,
            `${theme} ${fg} on ${bg} = ${ratio.toFixed(2)}:1`,
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
      const onAccent = contrastRatio(
        vars.get("--vp-color-on-accent")!,
        vars.get("--vp-color-accent")!,
      );
      expect(onAccent, `${theme} on-accent`).toBeGreaterThanOrEqual(4.5);
    });
  }

  it("contrast theme is genuinely stronger: text >= 15:1, borders >= 4.5:1", () => {
    const vars = THEMES.contrast;
    expect(
      contrastRatio(vars.get("--vp-color-text")!, vars.get("--vp-color-bg")!),
    ).toBeGreaterThanOrEqual(15);
    for (const border of ["--vp-color-border", "--vp-color-border-strong"]) {
      expect(
        contrastRatio(vars.get(border)!, vars.get("--vp-color-bg")!),
        border,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("paper media fallback is identical to the explicit paper palette", () => {
    const fallback = palette(
      ':root:not([data-vp-theme="graphite"]):not([data-vp-theme="contrast"])',
    );
    expect(Object.fromEntries(fallback)).toEqual(
      Object.fromEntries(THEMES.paper),
    );
  });

  it("settings attribute hooks exist in the shipped CSS", () => {
    for (const hook of [
      'html[data-vp-motion="reduced"]',
      'html[data-vp-focus-dimming="off"] .vp-section--dimmed',
      'html[data-vp-rhyme-highlights="off"] .vp-rhyme',
      'html[data-vp-theme="contrast"] .vp-rhyme--0',
      ":focus-visible",
    ]) {
      expect(globalCss, hook).toContain(hook);
    }
    expect(tokensCss).toContain(':root[data-vp-motion="reduced"]');
  });
});
