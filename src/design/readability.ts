/**
 * VersoPad readability standard (M14 lane 7) — original code.
 *
 * Jane's rule (2026-12-28 22:31 EST, docs/PLAN-M10-M15-DETAILED.md):
 * every tool surface gets clear text labels (no mystery icons alone),
 * body text >= 14px equivalent, secondary >= 12px, contrast >= 4.5:1
 * in both themes, line-height >= 1.45, plain-language names with a
 * one-line explanation, scannable grouping with headings, a consistent
 * layout (title, explanation, controls, results), results readable at
 * a glance on a phone, touch targets >= 48dp, and no truncated
 * critical text.
 *
 * This module is the machine-checkable half of that standard:
 *   1. WCAG 2.x contrast math (sRGB luminance, alpha compositing for
 *      the *-soft tokens) with no rounding up — 4.49:1 fails 4.5:1.
 *   2. A snapshot of the audited design tokens (THEME_TOKENS) plus an
 *      audit that grades every foreground/background pair the UI
 *      actually combines. tests/readability.test.ts parses the real
 *      src/design/tokens.css and asserts the snapshot still matches
 *      it, so the snapshot cannot silently drift from the shipped CSS.
 *   3. The minimum type scale (READABILITY_STANDARD / TYPE_SCALE).
 *   4. The plain-language label registry for every tool surface
 *      (TOOL_LABELS): one plain name + one-line explanation + group,
 *      so dock, command sheet, settings, and help can all read from
 *      one source instead of inventing their own wording.
 *   5. auditReadability(): one call that returns every finding with a
 *      severity, for CI and for a future in-app accessibility report.
 *
 * Density renegotiation (identity build LANE 1, BUILD-PAPER §4):
 * Jane's "giant type / low density" and the readability floor were
 * both right, applied to the wrong text. Sentence text keeps its
 * 14px floor and secondary its 12px floor; what may now be small
 * and quiet is furniture — instrument labels, data, tallies, tags,
 * counts — at the 12px floor in mono caps, because those are marks in the
 * margin, not sentences. Their touch targets stay >= 48dp
 * (--vp-pad-target), contrast stays >= 4.5:1, and no chrome text
 * may exceed the 26px display cap. PAD_TYPE_SCALE + the pad half
 * of auditTypeScale() make that machine-checkable; the legacy
 * TYPE_SCALE stays for existing surfaces until lanes migrate.
 *
 * Severity model (honest, not flattering):
 *   - "fail": body/secondary text below 4.5:1 on bg/surface/raised,
 *     on-accent text below 4.5:1, meaningful non-text (rhyme marks,
 *     section spines, focus accent) below 3:1, type below the floor,
 *     a tool surface with no label or a label that breaks the rules.
 *   - "warn": real gaps that do not break the headline rule but a
 *     coordinator should fix in tokens.css — text on the rarely used
 *     overlay surface below 4.5:1, section/rhyme hues that pass as
 *     marks (>= 3:1) but are not safe as small text on that ground,
 *     hairline borders below 3:1, touch-target token below 48dp.
 *   - "pass": meets the standard.
 *
 * Nothing here touches the DOM, storage, or the network; every
 * function is pure and unit-tested.
 */

/* ------------------------------------------------------------------ */
/* The standard, as numbers                                            */
/* ------------------------------------------------------------------ */

export const READABILITY_STANDARD = {
  /** Body/control text floor, px equivalent at font scale 1.0. */
  minBodyTextPx: 14,
  /** Secondary/meta text floor, px equivalent at font scale 1.0. */
  minSecondaryTextPx: 12,
  /** WCAG AA for normal text. No rounding up. */
  minTextContrast: 4.5,
  /** Body-text target (AAA) the themes aim for, reported not gated. */
  targetBodyContrast: 7,
  /** WCAG non-text contrast for meaningful marks and focus. */
  minNonTextContrast: 3,
  /** Minimum line-height for running text. */
  minLineHeight: 1.45,
  /** Minimum touch target, dp (== CSS px in the Android WebView). */
  minTouchTargetDp: 48,
  /** Instrument-label floor: mono caps marks, never sentences (§4.2). */
  minInstrumentTextPx: 12,
  /** Data/tally/tag floor: dense mono figures (§4.2). */
  minDataTextPx: 12,
  /** No chrome text above this; display serif is the only big text. */
  maxChromeTextPx: 26,
  /** Editor text band (§2.4); user-adjustable above the floor. */
  minEditorTextPx: 16,
  /** A tool name stays scannable: at most this many words. */
  maxToolNameWords: 4,
  /** One-line explanation budget, characters. */
  maxExplanationChars: 110,
} as const;

/**
 * Minimum type scale every tool surface must use. `token` names the
 * tokens.css variable that carries the size; `floorPx` is the smallest
 * rendered size allowed at font scale 1.0 (the clamp() minimum).
 * Sizes are rem-based in CSS so the Android font scale still grows
 * them; px here is the 16px-root equivalent.
 */
export interface TypeStep {
  role: "secondary" | "body" | "body-large" | "title" | "display" | "editor";
  token: string;
  floorPx: number;
  minLineHeight: number;
}

export const TYPE_SCALE: readonly TypeStep[] = [
  { role: "secondary", token: "--vp-text-xs", floorPx: 12, minLineHeight: 1.45 },
  { role: "body", token: "--vp-text-sm", floorPx: 14, minLineHeight: 1.45 },
  { role: "body-large", token: "--vp-text-base", floorPx: 16, minLineHeight: 1.5 },
  { role: "title", token: "--vp-text-lg", floorPx: 19, minLineHeight: 1.3 },
  { role: "display", token: "--vp-text-xl", floorPx: 24, minLineHeight: 1.2 },
  { role: "editor", token: "--vp-editor-font-size", floorPx: 18, minLineHeight: 1.45 },
] as const;

/**
 * "The Pad" density scale (§2.4): the scale new surfaces must use.
 * `floorPx`/`capPx` bound the clamp() in tokens.css; auditTypeScale
 * checks both ends, so density cannot creep back to giant type and
 * furniture cannot shrink through the floor. Instrument/data are
 * the renegotiated 12px-floor roles — mono marks only, never sentences,
 * always on >= 48dp targets.
 */
export type PadTypeRole =
  | "display"
  | "section"
  | "body"
  | "secondary"
  | "instrument"
  | "data";

export interface PadTypeStep {
  role: PadTypeRole;
  token: string;
  floorPx: number;
  capPx: number;
  /** Which of the three type jobs (§2.3) carries this role. */
  job: "display-serif" | "ui-sans" | "instrument-mono";
  /** True when the role carries sentences (14/12px floors apply). */
  sentence: boolean;
}

export const PAD_TYPE_SCALE: readonly PadTypeStep[] = [
  { role: "display", token: "--vp-pad-text-display", floorPx: 22, capPx: 26, job: "display-serif", sentence: false },
  { role: "section", token: "--vp-pad-text-section", floorPx: 17, capPx: 19, job: "display-serif", sentence: false },
  { role: "body", token: "--vp-pad-text-body", floorPx: 14, capPx: 15, job: "ui-sans", sentence: true },
  { role: "secondary", token: "--vp-pad-text-secondary", floorPx: 12, capPx: 13, job: "ui-sans", sentence: true },
  { role: "instrument", token: "--vp-pad-text-instrument", floorPx: 12, capPx: 13, job: "instrument-mono", sentence: false },
  { role: "data", token: "--vp-pad-text-data", floorPx: 12, capPx: 13, job: "instrument-mono", sentence: false },
] as const;

/**
 * Density targets at 412x915 (§4.4): visible without scrolling.
 * A screen must show more writing than furniture; these counts are
 * the checkable form of that rule for lane acceptance.
 */
export const PAD_DENSITY_TARGETS = {
  toolsHubRowsVisible: 6,
  librarySpinesVisible: 7,
  wordLabResultsVisible: 8,
  settingsRowsVisible: 8,
  settingsThemeMiniPagesVisible: 4,
} as const;

/** Explanation tax (§4.3): explain once per family, not per section. */
export const PAD_EXPLANATION_RULE = {
  actOrientationLines: 1,
  sectionHintLines: 1,
  hintCollapsesAfterFirstUse: true,
} as const;

/* ------------------------------------------------------------------ */
/* Color math (WCAG 2.x)                                               */
/* ------------------------------------------------------------------ */

export interface RgbaColor {
  /** 0-255 */ r: number;
  /** 0-255 */ g: number;
  /** 0-255 */ b: number;
  /** 0-1 */ a: number;
}

/** Parse #rgb, #rrggbb, rgb(), or rgba(). Throws on anything else. */
export function parseColor(value: string): RgbaColor {
  const text = value.trim().toLowerCase();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(text);
  if (hex) {
    const digits = hex[1]!;
    const full =
      digits.length === 3
        ? digits.split("").map((c) => c + c).join("")
        : digits;
    return {
      r: parseInt(full.slice(0, 2), 16),
      g: parseInt(full.slice(2, 4), 16),
      b: parseInt(full.slice(4, 6), 16),
      a: 1,
    };
  }
  const fn =
    /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*(0|1|0?\.\d+)\s*)?\)$/.exec(
      text,
    );
  if (fn) {
    const channel = (raw: string): number => {
      const n = Number(raw);
      if (n > 255) throw new Error(`color channel out of range: ${value}`);
      return n;
    };
    return {
      r: channel(fn[1]!),
      g: channel(fn[2]!),
      b: channel(fn[3]!),
      a: fn[4] === undefined ? 1 : Number(fn[4]),
    };
  }
  throw new Error(`unsupported color value: ${value}`);
}

/** Composite a possibly translucent color over an opaque backdrop. */
export function compositeOver(fg: RgbaColor, backdrop: RgbaColor): RgbaColor {
  if (fg.a >= 1) return { ...fg, a: 1 };
  const mix = (f: number, b: number): number => fg.a * f + (1 - fg.a) * b;
  return {
    r: mix(fg.r, backdrop.r),
    g: mix(fg.g, backdrop.g),
    b: mix(fg.b, backdrop.b),
    a: 1,
  };
}

/** WCAG relative luminance of an opaque color, 0 (black) to 1 (white). */
export function relativeLuminance(color: RgbaColor): number {
  const linear = (channel: number): number => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return (
    0.2126 * linear(color.r) +
    0.7152 * linear(color.g) +
    0.0722 * linear(color.b)
  );
}

/**
 * WCAG contrast ratio between a foreground and a background, 1 to 21.
 * A translucent foreground is composited over the background first; a
 * translucent background is composited over `backdrop` (required then,
 * because the ratio depends on what is underneath — e.g. accent text
 * on accent-soft over surface).
 */
export function contrastRatio(
  foreground: string | RgbaColor,
  background: string | RgbaColor,
  backdrop?: string | RgbaColor,
): number {
  const fg = typeof foreground === "string" ? parseColor(foreground) : foreground;
  let bg = typeof background === "string" ? parseColor(background) : background;
  if (bg.a < 1) {
    if (backdrop === undefined) {
      throw new Error(
        "contrastRatio: translucent background needs a backdrop to composite over",
      );
    }
    const under = typeof backdrop === "string" ? parseColor(backdrop) : backdrop;
    bg = compositeOver(bg, under);
  }
  const solidFg = compositeOver(fg, bg);
  const l1 = relativeLuminance(solidFg);
  const l2 = relativeLuminance(bg);
  const [hi, lo] = l1 >= l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

/** True when `ratio` meets `required`, with no rounding up. */
export function meetsContrast(ratio: number, required: number): boolean {
  return ratio >= required;
}

/* ------------------------------------------------------------------ */
/* Theme token snapshot (kept honest by tests vs tokens.css)           */
/* ------------------------------------------------------------------ */

export type ThemeName = "graphite" | "paper" | "contrast";
export const THEME_NAMES: readonly ThemeName[] = ["graphite", "paper", "contrast"];

/** Surfaces text and marks actually sit on, most to least common. */
export const SURFACE_TOKENS = [
  "--vp-color-bg",
  "--vp-color-surface",
  "--vp-color-surface-raised",
  "--vp-color-surface-overlay",
] as const;

/** Tokens used as text (must clear 4.5:1 on the primary surfaces). */
export const TEXT_TOKENS = [
  "--vp-color-text",
  "--vp-color-muted",
  "--vp-color-faint",
  "--vp-color-accent",
  "--vp-color-accent-strong",
  "--vp-color-danger",
  "--vp-color-warn",
  "--vp-color-success",
] as const;

/**
 * Meaningful non-text marks: section spines, rhyme underlines/dots.
 * They must clear 3:1 everywhere; below 4.5:1 they are flagged "warn"
 * because the same hue must not then be reused as small text there.
 */
export const MARK_TOKENS = [
  "--vp-section-verse", "--vp-section-hook", "--vp-section-chorus",
  "--vp-section-bridge", "--vp-section-intro", "--vp-section-outro",
  "--vp-section-adlibs", "--vp-section-notes", "--vp-section-chapter",
  "--vp-section-scene", "--vp-section-stanza", "--vp-section-act",
  "--vp-section-part",
  "--vp-rhyme-0", "--vp-rhyme-1", "--vp-rhyme-2", "--vp-rhyme-3",
  "--vp-rhyme-4", "--vp-rhyme-5", "--vp-rhyme-6", "--vp-rhyme-7",
] as const;

/** Soft-chip pairs: text token on its translucent wash over surface. */
export const SOFT_PAIRS: readonly { text: string; wash: string }[] = [
  { text: "--vp-color-accent", wash: "--vp-color-accent-soft" },
  { text: "--vp-color-danger", wash: "--vp-color-danger-soft" },
  { text: "--vp-color-warn", wash: "--vp-color-warn-soft" },
] as const;

/**
 * Audited color tokens per theme, mirroring src/design/tokens.css.
 * The test suite parses tokens.css and fails if any value here drifts.
 * Type/touch tokens are theme-independent and live in BASE_TOKENS.
 */
export const THEME_TOKENS: Record<ThemeName, Readonly<Record<string, string>>> = {
  graphite: {
    "--vp-color-bg": "#101114",
    "--vp-color-surface": "#17181d",
    "--vp-color-surface-raised": "#1f2129",
    "--vp-color-surface-overlay": "#262933",
    "--vp-color-border": "#2b2e38",
    "--vp-color-border-strong": "#3a3e4c",
    "--vp-color-text": "#eceef4",
    "--vp-color-muted": "#9ba1b1",
    "--vp-color-faint": "#868da3",
    "--vp-color-accent": "#e8b34b",
    "--vp-color-accent-strong": "#f2c66d",
    "--vp-color-on-accent": "#211806",
    "--vp-color-accent-soft": "rgba(232, 179, 75, 0.14)",
    "--vp-color-danger": "#f0716b",
    "--vp-color-danger-soft": "rgba(240, 113, 107, 0.13)",
    "--vp-color-warn": "#f0a35e",
    "--vp-color-warn-soft": "rgba(240, 163, 94, 0.14)",
    "--vp-color-success": "#7bc47f",
    "--vp-section-verse": "#e8b34b",
    "--vp-section-hook": "#f0716b",
    "--vp-section-chorus": "#e88bb0",
    "--vp-section-bridge": "#7bb8e8",
    "--vp-section-intro": "#7bc47f",
    "--vp-section-outro": "#b49ae0",
    "--vp-section-adlibs": "#e89a5b",
    "--vp-section-notes": "#9ba1b1",
    "--vp-section-chapter": "#c98f6d",
    "--vp-section-scene": "#5fc4c9",
    "--vp-section-stanza": "#a4c86b",
    "--vp-section-act": "#9d8fe8",
    "--vp-section-part": "#e87fa8",
    "--vp-rhyme-0": "#e8b34b",
    "--vp-rhyme-1": "#7bb8e8",
    "--vp-rhyme-2": "#e88bb0",
    "--vp-rhyme-3": "#7bc47f",
    "--vp-rhyme-4": "#b49ae0",
    "--vp-rhyme-5": "#e89a5b",
    "--vp-rhyme-6": "#6fd3c9",
    "--vp-rhyme-7": "#f0716b",
  },
  paper: {
    "--vp-color-bg": "#ece8df",
    "--vp-color-surface": "#fbf9f4",
    "--vp-color-surface-raised": "#ffffff",
    "--vp-color-surface-overlay": "#ffffff",
    "--vp-color-border": "#d9d2c2",
    "--vp-color-border-strong": "#bfb59c",
    "--vp-color-text": "#1d1f26",
    "--vp-color-muted": "#5c6070",
    "--vp-color-faint": "#5f6577",
    "--vp-color-accent": "#855c0c",
    "--vp-color-accent-strong": "#7d570a",
    "--vp-color-on-accent": "#fffaf0",
    "--vp-color-accent-soft": "rgba(150, 105, 14, 0.12)",
    "--vp-color-danger": "#b3261e",
    "--vp-color-danger-soft": "rgba(179, 38, 30, 0.09)",
    "--vp-color-warn": "#9a5410",
    "--vp-color-warn-soft": "rgba(154, 84, 16, 0.12)",
    "--vp-color-success": "#27692b",
    "--vp-section-verse": "#96690e",
    "--vp-section-hook": "#b3261e",
    "--vp-section-chorus": "#a83a6b",
    "--vp-section-bridge": "#2563a8",
    "--vp-section-intro": "#2e7d32",
    "--vp-section-outro": "#6a4fa3",
    "--vp-section-adlibs": "#b05a14",
    "--vp-section-notes": "#5c6070",
    "--vp-section-chapter": "#7a4a2b",
    "--vp-section-scene": "#0f6b73",
    "--vp-section-stanza": "#4c7016",
    "--vp-section-act": "#4b3a9e",
    "--vp-section-part": "#a81c5c",
    "--vp-rhyme-0": "#96690e",
    "--vp-rhyme-1": "#2563a8",
    "--vp-rhyme-2": "#a83a6b",
    "--vp-rhyme-3": "#2e7d32",
    "--vp-rhyme-4": "#6a4fa3",
    "--vp-rhyme-5": "#b05a14",
    "--vp-rhyme-6": "#14756c",
    "--vp-rhyme-7": "#b3261e",
  },
  contrast: {
    "--vp-color-bg": "#000000",
    "--vp-color-surface": "#0b0b0b",
    "--vp-color-surface-raised": "#161616",
    "--vp-color-surface-overlay": "#1f1f1f",
    "--vp-color-border": "#8a8a8a",
    "--vp-color-border-strong": "#c4c4c4",
    "--vp-color-text": "#ffffff",
    "--vp-color-muted": "#e6e6e6",
    "--vp-color-faint": "#c9c9c9",
    "--vp-color-accent": "#ffd23f",
    "--vp-color-accent-strong": "#ffe066",
    "--vp-color-on-accent": "#000000",
    "--vp-color-accent-soft": "rgba(255, 210, 63, 0.22)",
    "--vp-color-danger": "#ff9d94",
    "--vp-color-danger-soft": "rgba(255, 157, 148, 0.2)",
    "--vp-color-warn": "#ffc46b",
    "--vp-color-warn-soft": "rgba(255, 196, 107, 0.2)",
    "--vp-color-success": "#8dff9a",
    "--vp-section-verse": "#ffd23f",
    "--vp-section-hook": "#ff9d94",
    "--vp-section-chorus": "#ffb3d1",
    "--vp-section-bridge": "#9fd0ff",
    "--vp-section-intro": "#8dff9a",
    "--vp-section-outro": "#d3b8ff",
    "--vp-section-adlibs": "#ffc48f",
    "--vp-section-notes": "#e6e6e6",
    "--vp-section-chapter": "#e0aa7e",
    "--vp-section-scene": "#8fe8ee",
    "--vp-section-stanza": "#c6f28f",
    "--vp-section-act": "#c0b3ff",
    "--vp-section-part": "#ffa8c8",
    "--vp-rhyme-0": "#ffd23f",
    "--vp-rhyme-1": "#9fd0ff",
    "--vp-rhyme-2": "#ffb3d1",
    "--vp-rhyme-3": "#8dff9a",
    "--vp-rhyme-4": "#d3b8ff",
    "--vp-rhyme-5": "#ffc48f",
    "--vp-rhyme-6": "#8ff2e4",
    "--vp-rhyme-7": "#ff9d94",
  },
};

/** Theme-independent audited tokens (type, line-height, touch). */
export const BASE_TOKENS: Readonly<Record<string, string>> = {
  "--vp-text-xs": "clamp(0.75rem, 0.72rem + 0.15vw, 0.8125rem)",
  "--vp-text-sm": "clamp(0.875rem, 0.85rem + 0.18vw, 0.9375rem)",
  "--vp-text-base": "clamp(1rem, 0.97rem + 0.22vw, 1.0625rem)",
  "--vp-text-lg": "clamp(1.1875rem, 1.12rem + 0.45vw, 1.375rem)",
  "--vp-text-xl": "clamp(1.5rem, 1.36rem + 0.8vw, 1.875rem)",
  "--vp-editor-font-size": "1.125rem",
  "--vp-editor-line-height": "1.75",
  "--vp-touch-target": "max(48px, 3rem)",
  // Pad density scale + 48dp target (identity LANE 1). The shared
  // --vp-touch-target floor rose 44px -> 48px with it (§4.1), so
  // legacy surfaces and pad primitives share one target floor.
  "--vp-pad-text-display": "clamp(1.375rem, 1.31rem + 0.7vw, 1.625rem)",
  "--vp-pad-text-section": "clamp(1.0625rem, 1.03rem + 0.35vw, 1.1875rem)",
  "--vp-pad-text-body": "clamp(0.875rem, 0.86rem + 0.18vw, 0.9375rem)",
  "--vp-pad-text-secondary": "clamp(0.75rem, 0.735rem + 0.15vw, 0.8125rem)",
  "--vp-pad-text-instrument": "clamp(0.75rem, 0.74rem + 0.1vw, 0.8125rem)",
  "--vp-pad-text-data": "clamp(0.75rem, 0.74rem + 0.1vw, 0.8125rem)",
  "--vp-pad-target": "max(48px, 3rem)",
};

/* ------------------------------------------------------------------ */
/* Audit findings                                                      */
/* ------------------------------------------------------------------ */

export type Severity = "pass" | "warn" | "fail";

export interface ReadabilityFinding {
  severity: Severity;
  /** Stable machine id, e.g. "contrast:graphite:--vp-color-faint:on:--vp-color-bg". */
  id: string;
  category: "contrast" | "type" | "touch" | "label";
  /** Plain-language, one line, safe to show a writer. */
  message: string;
  /** Measured value (ratio, px, dp, chars) when numeric. */
  value?: number;
  /** The floor `value` was judged against. */
  required?: number;
}

export interface ReadabilityAudit {
  findings: ReadabilityFinding[];
  summary: Record<Severity, number>;
  /** True when nothing failed (warnings may still be present). */
  ok: boolean;
}

function summarize(findings: ReadabilityFinding[]): ReadabilityAudit {
  const summary: Record<Severity, number> = { pass: 0, warn: 0, fail: 0 };
  for (const f of findings) summary[f.severity] += 1;
  return { findings, summary, ok: summary.fail === 0 };
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

/**
 * Grade every foreground/background pair one theme actually combines.
 * `tokens` defaults to the snapshot; pass a parsed tokens.css map to
 * audit the shipped CSS directly.
 */
export function auditThemeContrast(
  theme: ThemeName,
  tokens: Readonly<Record<string, string>> = THEME_TOKENS[theme],
): ReadabilityFinding[] {
  const findings: ReadabilityFinding[] = [];
  const get = (token: string): string => {
    const value = tokens[token];
    if (value === undefined) {
      throw new Error(`auditThemeContrast(${theme}): missing token ${token}`);
    }
    return value;
  };
  const primarySurfaces = SURFACE_TOKENS.slice(0, 3);

  for (const fg of TEXT_TOKENS) {
    for (const bg of SURFACE_TOKENS) {
      const ratio = contrastRatio(get(fg), get(bg));
      const primary = (primarySurfaces as readonly string[]).includes(bg);
      const severity: Severity = meetsContrast(ratio, READABILITY_STANDARD.minTextContrast)
        ? "pass"
        : primary
          ? "fail"
          : "warn";
      findings.push({
        severity,
        id: `contrast:${theme}:${fg}:on:${bg}`,
        category: "contrast",
        message:
          severity === "pass"
            ? `${theme}: ${fg} text on ${bg} is ${round2(ratio)}:1.`
            : `${theme}: ${fg} text on ${bg} is only ${round2(ratio)}:1 (needs 4.5:1)` +
              (primary ? "." : " — overlay is rarely a text ground, fix before using it as one."),
        value: round2(ratio),
        required: READABILITY_STANDARD.minTextContrast,
      });
    }
  }

  // Primary-button text on the accent fills.
  for (const fill of ["--vp-color-accent", "--vp-color-accent-strong"]) {
    const ratio = contrastRatio(get("--vp-color-on-accent"), get(fill));
    const pass = meetsContrast(ratio, READABILITY_STANDARD.minTextContrast);
    findings.push({
      severity: pass ? "pass" : "fail",
      id: `contrast:${theme}:--vp-color-on-accent:on:${fill}`,
      category: "contrast",
      message: `${theme}: button text on ${fill} is ${round2(ratio)}:1${pass ? "." : " (needs 4.5:1)."}`,
      value: round2(ratio),
      required: READABILITY_STANDARD.minTextContrast,
    });
  }

  // Soft chips: colored text on its own translucent wash over surface.
  for (const { text, wash } of SOFT_PAIRS) {
    const ratio = contrastRatio(get(text), get(wash), get("--vp-color-surface"));
    const pass = meetsContrast(ratio, READABILITY_STANDARD.minTextContrast);
    findings.push({
      severity: pass ? "pass" : "fail",
      id: `contrast:${theme}:${text}:on:${wash}`,
      category: "contrast",
      message: `${theme}: ${text} chip text on ${wash} over surface is ${round2(ratio)}:1${pass ? "." : " (needs 4.5:1)."}`,
      value: round2(ratio),
      required: READABILITY_STANDARD.minTextContrast,
    });
  }

  // Meaningful marks (spines, rhyme underlines/dots, focus accent).
  for (const fg of [...MARK_TOKENS, "--vp-color-accent"]) {
    for (const bg of SURFACE_TOKENS) {
      const ratio = contrastRatio(get(fg), get(bg));
      const severity: Severity = !meetsContrast(ratio, READABILITY_STANDARD.minNonTextContrast)
        ? "fail"
        : meetsContrast(ratio, READABILITY_STANDARD.minTextContrast)
          ? "pass"
          : "warn";
      findings.push({
        severity,
        id: `mark:${theme}:${fg}:on:${bg}`,
        category: "contrast",
        message:
          severity === "pass"
            ? `${theme}: ${fg} mark on ${bg} is ${round2(ratio)}:1.`
            : severity === "warn"
              ? `${theme}: ${fg} on ${bg} is ${round2(ratio)}:1 — fine as a mark, not safe as small text there.`
              : `${theme}: ${fg} mark on ${bg} is only ${round2(ratio)}:1 (needs 3:1).`,
        value: round2(ratio),
        required: READABILITY_STANDARD.minNonTextContrast,
      });
    }
  }

  // Hairline borders: structure must not rely on them alone.
  for (const border of ["--vp-color-border", "--vp-color-border-strong"]) {
    const ratio = contrastRatio(get(border), get("--vp-color-surface"));
    const pass = meetsContrast(ratio, READABILITY_STANDARD.minNonTextContrast);
    findings.push({
      severity: pass ? "pass" : "warn",
      id: `border:${theme}:${border}:on:--vp-color-surface`,
      category: "contrast",
      message: pass
        ? `${theme}: ${border} on surface is ${round2(ratio)}:1.`
        : `${theme}: ${border} on surface is ${round2(ratio)}:1 — decorative only; never let a border be the only sign of a control or boundary.`,
      value: round2(ratio),
      required: READABILITY_STANDARD.minNonTextContrast,
    });
  }

  return findings;
}

/** Smallest px a CSS length/clamp/max token can render at (16px root). */
export function minLengthPx(value: string): number {
  const text = value.trim().toLowerCase();
  const lengths = [...text.matchAll(/(\d+(?:\.\d+)?)(rem|px)\b/g)].map((m) =>
    m[2] === "rem" ? Number(m[1]) * 16 : Number(m[1]),
  );
  if (lengths.length === 0) throw new Error(`no rem/px length in: ${value}`);
  // clamp(min, preferred, max): the floor is the first length.
  // max(a, b): the floor is the larger length.
  if (text.startsWith("max(")) return Math.max(...lengths);
  return lengths[0]!;
}

/** Largest px a CSS length/clamp/max token can render at (16px root). */
export function maxLengthPx(value: string): number {
  const text = value.trim().toLowerCase();
  const lengths = [...text.matchAll(/(\d+(?:\.\d+)?)(rem|px)\b/g)].map((m) =>
    m[2] === "rem" ? Number(m[1]) * 16 : Number(m[1]),
  );
  if (lengths.length === 0) throw new Error(`no rem/px length in: ${value}`);
  // clamp(min, preferred, max): the cap is the last length.
  // max(a, b): the cap is the larger length.
  if (text.startsWith("clamp(")) return lengths[lengths.length - 1]!;
  return Math.max(...lengths);
}

/**
 * Grade the type scale, editor line-height, and touch-target token.
 * `tokens` defaults to BASE_TOKENS; pass parsed tokens.css to audit
 * the shipped CSS directly.
 */
export function auditTypeScale(
  tokens: Readonly<Record<string, string>> = BASE_TOKENS,
): ReadabilityFinding[] {
  const findings: ReadabilityFinding[] = [];
  const get = (token: string): string => {
    const value = tokens[token];
    if (value === undefined) throw new Error(`auditTypeScale: missing token ${token}`);
    return value;
  };

  for (const step of TYPE_SCALE) {
    const px = minLengthPx(get(step.token));
    const floor =
      step.role === "secondary"
        ? READABILITY_STANDARD.minSecondaryTextPx
        : READABILITY_STANDARD.minBodyTextPx;
    const pass = px >= Math.max(floor, step.floorPx);
    findings.push({
      severity: pass ? "pass" : "fail",
      id: `type:${step.token}`,
      category: "type",
      message: pass
        ? `${step.role} text (${step.token}) starts at ${px}px.`
        : `${step.role} text (${step.token}) starts at ${px}px (needs at least ${Math.max(floor, step.floorPx)}px).`,
      value: px,
      required: Math.max(floor, step.floorPx),
    });
  }

  const lineHeight = Number(get("--vp-editor-line-height"));
  const lhPass =
    Number.isFinite(lineHeight) && lineHeight >= READABILITY_STANDARD.minLineHeight;
  findings.push({
    severity: lhPass ? "pass" : "fail",
    id: "type:--vp-editor-line-height",
    category: "type",
    message: lhPass
      ? `Editor line-height is ${lineHeight}.`
      : `Editor line-height is ${get("--vp-editor-line-height")} (needs at least ${READABILITY_STANDARD.minLineHeight}).`,
    value: Number.isFinite(lineHeight) ? lineHeight : undefined,
    required: READABILITY_STANDARD.minLineHeight,
  });

  // Pad density scale: floor AND cap. A step fails if it shrinks
  // through its floor, grows past its cap (giant-type creep), or a
  // sentence role drops below the sentence floors.
  for (const step of PAD_TYPE_SCALE) {
    const raw = tokens[step.token];
    if (raw === undefined) {
      findings.push({
        severity: "fail",
        id: `pad-type:${step.token}`,
        category: "type",
        message: `Pad ${step.role} text (${step.token}) is missing from tokens.css.`,
        required: step.floorPx,
      });
      continue;
    }
    const floor = minLengthPx(raw);
    const cap = maxLengthPx(raw);
    const sentenceFloor =
      step.role === "body"
        ? READABILITY_STANDARD.minBodyTextPx
        : step.role === "secondary"
          ? READABILITY_STANDARD.minSecondaryTextPx
          : step.floorPx;
    const pass =
      floor >= Math.max(step.floorPx, sentenceFloor) &&
      cap <= Math.min(step.capPx, READABILITY_STANDARD.maxChromeTextPx);
    findings.push({
      severity: pass ? "pass" : "fail",
      id: `pad-type:${step.token}`,
      category: "type",
      message: pass
        ? `Pad ${step.role} text (${step.token}) runs ${floor}-${cap}px (${step.job}).`
        : `Pad ${step.role} text (${step.token}) runs ${floor}-${cap}px ` +
          `(needs ${Math.max(step.floorPx, sentenceFloor)}-${Math.min(step.capPx, READABILITY_STANDARD.maxChromeTextPx)}px).`,
      value: floor,
      required: Math.max(step.floorPx, sentenceFloor),
    });
  }

  const padTouchRaw = tokens["--vp-pad-target"];
  const padTouch = padTouchRaw === undefined ? 0 : minLengthPx(padTouchRaw);
  findings.push({
    severity: padTouch >= READABILITY_STANDARD.minTouchTargetDp ? "pass" : "fail",
    id: "touch:--vp-pad-target",
    category: "touch",
    message:
      padTouch >= READABILITY_STANDARD.minTouchTargetDp
        ? `Pad touch targets are at least ${padTouch}dp, even under 12px instrument labels.`
        : `Pad touch-target token floors at ${padTouch}dp (standard is ${READABILITY_STANDARD.minTouchTargetDp}dp).`,
    value: padTouch,
    required: READABILITY_STANDARD.minTouchTargetDp,
  });

  const touch = minLengthPx(get("--vp-touch-target"));
  const touchPass = touch >= READABILITY_STANDARD.minTouchTargetDp;
  findings.push({
    severity: touchPass ? "pass" : "warn",
    id: "touch:--vp-touch-target",
    category: "touch",
    message: touchPass
      ? `Touch targets are at least ${touch}dp.`
      : `Touch-target token floors at ${touch}dp (standard is ${READABILITY_STANDARD.minTouchTargetDp}dp) — raise --vp-touch-target or pad controls to 48dp.`,
    value: touch,
    required: READABILITY_STANDARD.minTouchTargetDp,
  });

  return findings;
}

/* ------------------------------------------------------------------ */
/* Plain-language label registry: every tool surface                   */
/* ------------------------------------------------------------------ */

/** Scannable groups, in dock order. Headings, not mystery icons. */
export const TOOL_GROUPS = [
  "Write",
  "Sound",
  "Structure",
  "Review",
  "Share",
  "App",
] as const;
export type ToolGroup = (typeof TOOL_GROUPS)[number];

export interface ToolLabel {
  /** Stable id; canvas tool-tab ids are reused verbatim where they exist. */
  id: string;
  /** Plain-language name shown next to (never replaced by) the icon. */
  name: string;
  /** One line: what it does, in words a first-time writer understands. */
  explanation: string;
  group: ToolGroup;
  /** What the writer sees at a glance when it works. */
  glance: string;
  /** Extra search words for the command sheet. */
  keywords: readonly string[];
}

/**
 * Every tool surface in the app. Canvas tool tabs (flow, perform,
 * voice, board, entities, history, inbox, clips, screenplay, details)
 * and library views (library, journal, sync) keep their shipped ids;
 * the test suite reads those files and fails if a surface ships
 * without a label here.
 */
export const TOOL_LABELS: readonly ToolLabel[] = [
  // Write
  { id: "harmony", name: "Chords & harmony", group: "Write",
    explanation: "Pick a key, see its chords, and try progressions in that key.",
    glance: "Chords and progressions written out in your key.",
    keywords: ["chords", "harmony", "key", "progression"] },
  { id: "rhetoric", name: "Rhetoric figures", group: "Write",
    explanation: "Find repeated openings and parallel lines in your text.",
    glance: "Figures found, each with the lines that show it.",
    keywords: ["rhetoric", "anaphora", "parallel", "figures"] },
  { id: "depth", name: "Depth check", group: "Write",
    explanation: "See how chains, meter, dialogue, and scenes are working.",
    glance: "Counts and examples for each pattern, by workspace.",
    keywords: ["depth", "chains", "meter", "dialogue", "scenes"] },
  { id: "continuity", name: "Continuity checks", group: "Write",
    explanation: "Check voice, tense, and names stay consistent across your piece.",
    glance: "Inconsistencies listed with where they happen.",
    keywords: ["continuity", "consistency", "tense", "names"] },
  { id: "layers", name: "Word layers", group: "Write",
    explanation: "See which historical layers of English your words came through.",
    glance: "Layer shares for the whole piece, word by word on tap.",
    keywords: ["etymology", "strata", "history", "register"] },
  { id: "scene", name: "Scene & voice", group: "Write",
    explanation: "Detect scene changes, speakers, letters, and performance marks.",
    glance: "Scenes and voices listed in the order they appear.",
    keywords: ["scene", "voice", "dialogue", "letter", "speaker"] },
  { id: "tension", name: "Tension & motifs", group: "Write",
    explanation: "Tag each part's tension yourself and track what keeps coming back.",
    glance: "Your tension arc and returning motifs at a glance.",
    keywords: ["tension", "arc", "motif", "build"] },
  { id: "word-lab", name: "Word Lab", group: "Write",
    explanation: "Find rhymes, near-rhymes, and other words for the line you are on.",
    glance: "Matching words grouped by how close the rhyme is.",
    keywords: ["rhyme", "dictionary", "synonym", "slant", "words"] },
  { id: "counts", name: "Counts", group: "Write",
    explanation: "See words, lines, and syllables for the whole piece or one section.",
    glance: "Totals up top, one row per section below.",
    keywords: ["words", "syllables", "bars", "length", "stats"] },
  { id: "search-replace", name: "Find and replace", group: "Write",
    explanation: "Find a word everywhere in this piece and swap it if you want.",
    glance: "How many matches, and where each one is.",
    keywords: ["search", "find", "replace", "swap"] },
  { id: "inbox", name: "Ideas", group: "Write",
    explanation: "Catch stray lines and ideas fast, then sort them into pieces later.",
    glance: "Unsorted ideas first, newest at the top.",
    keywords: ["capture", "ideas", "scratch", "notes", "parking"] },
  { id: "clips", name: "Clipboard", group: "Write",
    explanation: "Keep lines you cut so you can paste them back somewhere else.",
    glance: "Saved clips with the section each one came from.",
    keywords: ["clips", "cut", "paste", "saved lines"] },
  { id: "journal", name: "Journal", group: "Write",
    explanation: "Write a dated entry with a prompt if you want one.",
    glance: "Today first, past entries by date.",
    keywords: ["diary", "daily", "prompt", "entry"] },
  { id: "goals", name: "Writing goal", group: "Write",
    explanation: "Set a target in minutes or bars and watch quiet progress.",
    glance: "Progress ring and how much is left, no penalties.",
    keywords: ["sprint", "timer", "target", "focus session"] },
  // Sound
  { id: "flow", name: "Flow and rhyme", group: "Sound",
    explanation: "See rhyme families, syllable counts, and stress for each line.",
    glance: "Scheme letters and density per line, grouped by section.",
    keywords: ["rhyme", "scheme", "stress", "density", "heatmap"] },
  { id: "perform", name: "Perform", group: "Sound",
    explanation: "Read your piece big and steady, scrolling at your tempo.",
    glance: "Current line large, next line ready below it.",
    keywords: ["booth", "teleprompter", "bpm", "practice", "stage"] },
  { id: "voice", name: "Voice notes", group: "Sound",
    explanation: "Record takes and voice notes and pin them to sections.",
    glance: "Takes listed under the section they belong to.",
    keywords: ["record", "takes", "audio", "mic", "beat"] },
  { id: "metronome", name: "Metronome", group: "Sound",
    explanation: "Hear a steady click at the tempo you set.",
    glance: "Tempo number big, beat dots while it plays.",
    keywords: ["tempo", "bpm", "click", "beat"] },
  // Structure
  { id: "structure", name: "Sections", group: "Structure",
    explanation: "Jump between verses, hooks, chapters, or scenes and reorder them.",
    glance: "One chip per section, colored spine shows its kind.",
    keywords: ["rail", "sections", "verse", "hook", "chapter", "scene"] },
  { id: "board", name: "Board", group: "Structure",
    explanation: "Arrange section cards to plan the shape of the piece.",
    glance: "Cards in order, drag or use buttons to move them.",
    keywords: ["cards", "outline", "plan", "arrange"] },
  { id: "binder", name: "Binder", group: "Structure",
    explanation: "Group pieces and research into one project folder.",
    glance: "Project contents grouped by kind.",
    keywords: ["project", "folder", "research", "compile"] },
  { id: "entities", name: "People and places", group: "Structure",
    explanation: "Keep notes on characters, places, and things so details stay straight.",
    glance: "One card per person or place, searchable.",
    keywords: ["characters", "places", "codex", "entities", "cast"] },
  { id: "screenplay", name: "Screenplay tools", group: "Structure",
    explanation: "Format scenes, dialogue, and action the screenplay way.",
    glance: "Scene list with page estimate and element kinds.",
    keywords: ["script", "scenes", "dialogue", "fountain", "slugline"] },
  { id: "details", name: "Details", group: "Structure",
    explanation: "Set the title, kind, genre, and privacy for this piece.",
    glance: "Current settings listed with plain names.",
    keywords: ["metadata", "genre", "private", "title", "kind"] },
  // Review
  { id: "history", name: "History", group: "Review",
    explanation: "Look back at earlier versions and restore one if you need it.",
    glance: "Versions newest first with date and size of change.",
    keywords: ["versions", "snapshots", "restore", "undo", "backup copy"] },
  { id: "reader", name: "Reader", group: "Review",
    explanation: "Read the finished piece cleanly, without editing controls.",
    glance: "One page of text at a time, position remembered.",
    keywords: ["read", "preview", "pages"] },
  { id: "pure-focus", name: "Pure focus", group: "Review",
    explanation: "Hide every control so only your words stay on screen.",
    glance: "Text only; tap the edge to bring controls back.",
    keywords: ["distraction free", "hide chrome", "zen"] },
  { id: "presentation", name: "Present", group: "Review",
    explanation: "Show the piece section by section, like slides.",
    glance: "One section per screen with its kind labeled.",
    keywords: ["slides", "show", "share screen"] },
  // Share
  { id: "export", name: "Export", group: "Share",
    explanation: "Save a copy as text, PDF, Word, ebook, or screenplay file.",
    glance: "Format list with what each file is good for.",
    keywords: ["pdf", "docx", "epub", "txt", "markdown", "fountain", "compile"] },
  { id: "import", name: "Import", group: "Share",
    explanation: "Bring in a file from another app and turn it into a piece.",
    glance: "What was found: sections, lines, and anything skipped.",
    keywords: ["open file", "docx", "txt", "bring in"] },
  { id: "sync", name: "Backup and sync", group: "Share",
    explanation: "Keep an encrypted backup, on this phone or your own cloud.",
    glance: "Last backup time and exactly what is included.",
    keywords: ["backup", "cloud", "webdav", "restore", "encrypted"] },
  // App
  { id: "library", name: "Library", group: "App",
    explanation: "All your pieces in one place; tap one to keep writing.",
    glance: "Most recently edited first, kind shown on each card.",
    keywords: ["home", "documents", "pieces", "songs"] },
  { id: "commands", name: "All commands", group: "App",
    explanation: "Search every action in the app by name and run it.",
    glance: "Recent commands first, results as you type.",
    keywords: ["command palette", "search actions", "menu"] },
  { id: "settings", name: "Settings", group: "App",
    explanation: "Theme, text size, motion, and how tools behave.",
    glance: "Grouped settings, each with a one-line note.",
    keywords: ["theme", "font size", "accessibility", "options"] },
  { id: "help", name: "Help", group: "App",
    explanation: "Short guides for real tasks, searchable offline.",
    glance: "Topics grouped by task, steps in plain words.",
    keywords: ["guide", "how to", "tutorial", "support"] },
] as const;

/** Ids that must always have a label (the completeness contract). */
export const REQUIRED_TOOL_IDS: readonly string[] = TOOL_LABELS.map((t) => t.id);

const JARGON_IN_NAME = /\b(lexicon|prosody|phoneme|metadata|entities|inbox|clips|ui|ux)\b/i;

/**
 * Grade a label registry: completeness against `requiredIds`, unique
 * ids/names, plain short names, one-line explanations, known groups.
 */
export function auditLabels(
  labels: readonly ToolLabel[] = TOOL_LABELS,
  requiredIds: readonly string[] = REQUIRED_TOOL_IDS,
): ReadabilityFinding[] {
  const findings: ReadabilityFinding[] = [];
  const byId = new Map<string, ToolLabel>();
  const seenNames = new Set<string>();

  for (const id of requiredIds) {
    if (!labels.some((t) => t.id === id)) {
      findings.push({
        severity: "fail",
        id: `label:missing:${id}`,
        category: "label",
        message: `Tool "${id}" has no plain-language label.`,
      });
    }
  }

  for (const label of labels) {
    const problems: string[] = [];
    if (byId.has(label.id)) problems.push(`duplicate id "${label.id}"`);
    byId.set(label.id, label);
    const nameKey = label.name.trim().toLowerCase();
    if (seenNames.has(nameKey)) problems.push(`duplicate name "${label.name}"`);
    seenNames.add(nameKey);
    if (!label.name.trim()) problems.push("name is empty");
    if (label.name.trim().split(/\s+/).length > READABILITY_STANDARD.maxToolNameWords) {
      problems.push(`name "${label.name}" is longer than ${READABILITY_STANDARD.maxToolNameWords} words`);
    }
    if (JARGON_IN_NAME.test(label.name)) {
      problems.push(`name "${label.name}" uses jargon a first-time writer may not know`);
    }
    const explanation = label.explanation.trim();
    if (!explanation) problems.push("explanation is empty");
    if (explanation.includes("\n")) problems.push("explanation is not one line");
    if (explanation.length > READABILITY_STANDARD.maxExplanationChars) {
      problems.push(
        `explanation is ${explanation.length} characters (max ${READABILITY_STANDARD.maxExplanationChars})`,
      );
    }
    if (explanation && !/[.!?]$/.test(explanation)) {
      problems.push("explanation does not end with a full stop");
    }
    if (!label.glance.trim()) problems.push("no at-a-glance result description");
    if (!(TOOL_GROUPS as readonly string[]).includes(label.group)) {
      problems.push(`unknown group "${label.group}"`);
    }
    if (label.keywords.length === 0) problems.push("no search keywords");

    findings.push({
      severity: problems.length === 0 ? "pass" : "fail",
      id: `label:${label.id}`,
      category: "label",
      message:
        problems.length === 0
          ? `"${label.name}" (${label.group}): ${label.explanation}`
          : `Label "${label.id}": ${problems.join("; ")}.`,
    });
  }

  return findings;
}

/** Look up one tool's label; undefined means the surface is unlabeled. */
export function toolLabel(id: string): ToolLabel | undefined {
  return TOOL_LABELS.find((t) => t.id === id);
}

/** Labels grouped for a scannable dock/settings/help listing. */
export function labelsByGroup(
  labels: readonly ToolLabel[] = TOOL_LABELS,
): { group: ToolGroup; tools: ToolLabel[] }[] {
  return TOOL_GROUPS.map((group) => ({
    group,
    tools: labels.filter((t) => t.group === group),
  })).filter((entry) => entry.tools.length > 0);
}

/* ------------------------------------------------------------------ */
/* Whole-standard audit                                                */
/* ------------------------------------------------------------------ */

export interface ReadabilityAuditOptions {
  /** Parsed tokens.css maps per theme; defaults to the snapshot. */
  themes?: Partial<Record<ThemeName, Readonly<Record<string, string>>>>;
  /** Parsed base tokens; defaults to BASE_TOKENS. */
  baseTokens?: Readonly<Record<string, string>>;
  labels?: readonly ToolLabel[];
  requiredIds?: readonly string[];
}

/** Run every readability check and return findings + counts. */
export function auditReadability(
  options: ReadabilityAuditOptions = {},
): ReadabilityAudit {
  const findings: ReadabilityFinding[] = [];
  for (const theme of THEME_NAMES) {
    findings.push(...auditThemeContrast(theme, options.themes?.[theme]));
  }
  findings.push(...auditTypeScale(options.baseTokens));
  findings.push(...auditLabels(options.labels, options.requiredIds));
  return summarize(findings);
}
