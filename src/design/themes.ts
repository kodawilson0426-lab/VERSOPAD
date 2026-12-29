/**
 * VersoPad theme identity (wave 6, lane 5) — original code.
 *
 * Two separate axes, deliberately not merged:
 *
 *   1. THEME = palette. The three shipped themes — graphite (dark),
 *      paper (light), contrast (high contrast) — live in
 *      src/design/tokens.css and are selected by settings.ts through
 *      data-vp-theme on <html>. This module is their catalog: plain
 *      names, one-line explanations, swatches, and when each fits.
 *      Swatches are DERIVED from readability.ts THEME_TOKENS (the
 *      snapshot tests already keep honest against tokens.css), never
 *      re-typed here, so the catalog cannot drift from the palette.
 *
 *   2. VARIANT = behavior. Stage / studio / paper describe how the
 *      writing surface behaves — how hard focus dimming bites, whether
 *      chrome auto-hides, how strong the ambient stage-light pool and
 *      rhyme tint are, editor size/measure/leading — expressed as a
 *      token set that layers over ANY theme. A variant never overrides
 *      a palette token (--vp-color-*, section/rhyme hues): identity
 *      stays the theme's, behavior stays the variant's. That invariant
 *      is enforced by assertVariantTokensSafe() and re-checked in
 *      verifyVariant(), so composing a variant can never silently
 *      break the contrast the readability audit verified.
 *
 * "Paper" names both a theme (light palette) and a variant (printed-
 * sheet behavior: no dimming, no ambient pool, quiet rhyme tint, wide
 * measure). They pair naturally but are independent: paper behavior
 * over graphite is a calm dark sheet; stage behavior over paper is a
 * lit page in a dark room. Dim opacity is calibrated per theme inside
 * each variant so the EFFECTIVE contrast of dimmed text lands in the
 * same band on every palette (see DIMMED_CONTRAST_FLOOR).
 *
 * Studio is the shipped behavior, tokenized: every studio value equals
 * what tokens.css / editor.css / global.css hard-code today (dim 0.32
 * is stage/graphite; studio's gentler 0.55 is the one deliberate
 * change, so dimmed sections stay text-safe >= 4.5:1 while working).
 * tests/themes.test.ts parses those CSS files and pins the equality.
 *
 * Wiring status (honest): nothing consumes the variant tokens yet.
 * settings.ts still writes only data-vp-theme/-motion/-focus-dimming/
 * -rhyme-highlights. cssTextForVariant() emits the exact
 * :root[data-vp-variant="…"] blocks a coordinator can drop into
 * tokens.css, and the hard-coded CSS values listed per token below
 * are the spots that would switch to var(--vp-…). The reduced-motion
 * kill-switch in tokens.css must also zero
 * --vp-focus-crossfade-duration when that wiring happens.
 *
 * Nothing here touches the DOM, storage, or the network.
 */

import { STAGE_LIGHT_CROSSFADE_MS } from "./motion";
import {
  READABILITY_STANDARD,
  THEME_NAMES,
  THEME_TOKENS,
  TYPE_SCALE,
  auditThemeContrast,
  compositeOver,
  contrastRatio,
  meetsContrast,
  minLengthPx,
  parseColor,
} from "./readability";
import type { Severity, ThemeName } from "./readability";

export type { ThemeName };
export { THEME_NAMES };

/* ------------------------------------------------------------------ */
/* Theme catalog: graphite / paper / contrast                          */
/* ------------------------------------------------------------------ */

export interface ThemeSwatches {
  bg: string;
  surface: string;
  raised: string;
  accent: string;
  text: string;
}

export interface ThemeIdentity {
  id: ThemeName;
  /** Plain label shown in Settings (matches SettingsPanel wording). */
  label: string;
  /** Identity name: what this palette is, in one word. */
  identityName: string;
  /** Short note under the label in Settings (matches SettingsPanel). */
  note: string;
  /** One plain line: what choosing this theme does. */
  explanation: string;
  colorScheme: "dark" | "light";
  /** Value settings.ts writes to data-vp-theme on <html>. */
  attributeValue: ThemeName;
  /** Derived from THEME_TOKENS — never hand-typed. */
  swatches: ThemeSwatches;
  /** When a writer would pick this one. */
  bestFor: string;
  /** Behavioral variant that pairs naturally (suggestion, not a lock). */
  recommendedVariant: VariantName;
}

function swatchesFor(theme: ThemeName): ThemeSwatches {
  const tokens = THEME_TOKENS[theme];
  const pick = (token: string): string => {
    const value = tokens[token];
    if (value === undefined) throw new Error(`themes: ${theme} missing ${token}`);
    return value;
  };
  return {
    bg: pick("--vp-color-bg"),
    surface: pick("--vp-color-surface"),
    raised: pick("--vp-color-surface-raised"),
    accent: pick("--vp-color-accent"),
    text: pick("--vp-color-text"),
  };
}

export const THEME_IDENTITIES: Readonly<Record<ThemeName, ThemeIdentity>> = {
  graphite: {
    id: "graphite",
    label: "Dark",
    identityName: "Graphite",
    note: "Graphite, with amber highlights",
    explanation: "Dark graphite surfaces with one warm amber accent, like a pencil under a stage light.",
    colorScheme: "dark",
    attributeValue: "graphite",
    swatches: swatchesFor("graphite"),
    bestFor: "Writing at night or in a booth; the default VersoPad look.",
    recommendedVariant: "studio",
  },
  paper: {
    id: "paper",
    label: "Light",
    identityName: "Paper",
    note: "Paper, like a printed lyric sheet",
    explanation: "Warm off-white pages with ink-dark text, like a printed lyric sheet.",
    colorScheme: "light",
    attributeValue: "paper",
    swatches: swatchesFor("paper"),
    bestFor: "Bright rooms and reading a finished piece like print.",
    recommendedVariant: "paper",
  },
  contrast: {
    id: "contrast",
    label: "High contrast",
    identityName: "Contrast",
    note: "Black, white, and bright amber",
    explanation: "True black, white text, and bright amber; every text token clears 9:1.",
    colorScheme: "dark",
    attributeValue: "contrast",
    swatches: swatchesFor("contrast"),
    bestFor: "Low vision, glare, or when structure must never hide in a hairline.",
    recommendedVariant: "studio",
  },
};

/** Catalog in Settings order (dark, light, high contrast). */
export const THEME_CATALOG: readonly ThemeIdentity[] = THEME_NAMES.map(
  (name) => THEME_IDENTITIES[name],
);

export function isThemeName(value: unknown): value is ThemeName {
  return typeof value === "string" && (THEME_NAMES as readonly string[]).includes(value);
}

export function getThemeIdentity(theme: ThemeName): ThemeIdentity {
  const identity = THEME_IDENTITIES[theme];
  if (!identity) throw new RangeError(`unknown theme: ${String(theme)}`);
  return identity;
}

/* ------------------------------------------------------------------ */
/* Behavioral variants: stage / studio / paper                         */
/* ------------------------------------------------------------------ */

export type VariantName = "stage" | "studio" | "paper";
export const VARIANT_NAMES: readonly VariantName[] = ["stage", "studio", "paper"];

/**
 * Effective-contrast floor for dimmed (non-current) section text.
 * Studio/paper keep dimmed text fully text-safe (4.5:1). Stage is a
 * performance de-emphasis — the current section is lit, the rest is
 * deliberately quiet — so its floor is lower, but still bounded:
 * 2.5:1 keeps dimmed lines findable at a glance on every palette,
 * and dimming is always reversible (focus off / tap the section).
 * The shipped editor.css value (0.32 on graphite = 2.64:1) sits just
 * above this floor; paper needs 0.45 to reach the same band.
 */
export const DIMMED_CONTRAST_FLOOR: Readonly<Record<VariantName, number>> = {
  stage: 2.5,
  studio: READABILITY_STANDARD.minTextContrast,
  paper: READABILITY_STANDARD.minTextContrast,
};

export interface ThemeVariant {
  id: VariantName;
  /** Plain label for a settings picker. */
  label: string;
  /** One plain line: how the surface behaves. */
  explanation: string;
  /** When a writer would pick this one. */
  bestFor: string;
  focusDimming: "strong" | "gentle" | "off";
  /** Chrome (rail/stats/toolbars) fades away while writing. */
  chromeAutoHide: boolean;
  /** Warm ambient pool behind the shell (global.css body gradient). */
  ambientLight: boolean;
  rhymeEmphasis: "strong" | "standard" | "subtle";
  /** Theme this behavior was designed around (suggestion, not a lock). */
  defaultTheme: ThemeName;
  /**
   * Dim opacity per theme, calibrated so effective dimmed-text
   * contrast lands in one band per variant (see DIMMED_CONTRAST_FLOOR).
   * Graphite/contrast stage values are the shipped CSS values
   * (editor.css 0.32; global.css contrast override 0.45).
   */
  dimOpacityByTheme: Readonly<Record<ThemeName, number>>;
  /** Behavior tokens shared across themes (dim opacity is added per theme). */
  tokens: Readonly<Record<string, string>>;
}

const pct = (n: number): string => `${n}%`;

export const THEME_VARIANTS: Readonly<Record<VariantName, ThemeVariant>> = {
  stage: {
    id: "stage",
    label: "Stage",
    explanation: "One section lit like a spotlight; chrome fades and rhymes glow.",
    bestFor: "Performing, rehearsing, or writing one section at a time.",
    focusDimming: "strong",
    chromeAutoHide: true,
    ambientLight: true,
    rhymeEmphasis: "strong",
    defaultTheme: "graphite",
    dimOpacityByTheme: { graphite: 0.32, paper: 0.45, contrast: 0.45 },
    tokens: {
      // Rail/stats opacity inside focus mode (global.css ships 0.55).
      "--vp-focus-chrome-opacity": "0.35",
      // .vp-chrome--hidden opacity (global.css ships 0).
      "--vp-chrome-hidden-opacity": "0",
      // Ambient pool: same 9% mix as shipped (contrast-verified
      // ceiling — stronger mixes push paper muted text under 4.5:1),
      // but a wider, taller pool of light.
      "--vp-ambient-accent-mix": pct(9),
      "--vp-ambient-pool-width": pct(140),
      "--vp-ambient-pool-height": pct(70),
      // Rhyme tint/underline (editor.css ships 26% / 2px; contrast
      // theme already uses a 3px underline).
      "--vp-rhyme-tint-mix": pct(32),
      "--vp-rhyme-mark-width": "3px",
      // Section spine (editor.css ships 2px hairline since identity overhaul).
      "--vp-section-spine-width": "4px",
      // Bigger type, narrower measure: fewer words per line on stage.
      "--vp-editor-font-size": "1.25rem",
      "--vp-editor-line-height": "1.6",
      "--vp-editor-max-width": "38rem",
      "--vp-focus-crossfade-duration": `${STAGE_LIGHT_CROSSFADE_MS}ms`,
    },
  },
  studio: {
    id: "studio",
    label: "Studio",
    explanation: "The everyday workbench: gentle dimming, chrome stays, rhymes marked.",
    bestFor: "Drafting and editing with every tool in reach.",
    focusDimming: "gentle",
    chromeAutoHide: false,
    ambientLight: true,
    rhymeEmphasis: "standard",
    defaultTheme: "graphite",
    // Gentler than the shipped 0.32 so dimmed sections stay >= 4.5:1
    // while working; paper needs more opacity to reach the same band.
    dimOpacityByTheme: { graphite: 0.55, paper: 0.65, contrast: 0.55 },
    tokens: {
      "--vp-focus-chrome-opacity": "0.55",
      "--vp-chrome-hidden-opacity": "1",
      "--vp-ambient-accent-mix": pct(9),
      "--vp-ambient-pool-width": pct(120),
      "--vp-ambient-pool-height": pct(55),
      "--vp-rhyme-tint-mix": pct(26),
      "--vp-rhyme-mark-width": "2px",
      "--vp-section-spine-width": "2px",
      "--vp-editor-font-size": "1.125rem",
      "--vp-editor-line-height": "1.75",
      "--vp-editor-max-width": "42rem",
      "--vp-focus-crossfade-duration": `${STAGE_LIGHT_CROSSFADE_MS}ms`,
    },
  },
  paper: {
    id: "paper",
    label: "Paper",
    explanation: "A flat printed sheet: nothing dims, no glow, quiet rhyme marks.",
    bestFor: "Reading a finished piece, or writing without any stage effects.",
    focusDimming: "off",
    chromeAutoHide: false,
    ambientLight: false,
    rhymeEmphasis: "subtle",
    defaultTheme: "paper",
    dimOpacityByTheme: { graphite: 1, paper: 1, contrast: 1 },
    tokens: {
      "--vp-focus-chrome-opacity": "1",
      "--vp-chrome-hidden-opacity": "1",
      "--vp-ambient-accent-mix": pct(0),
      "--vp-ambient-pool-width": pct(120),
      "--vp-ambient-pool-height": pct(55),
      "--vp-rhyme-tint-mix": pct(14),
      "--vp-rhyme-mark-width": "2px",
      "--vp-section-spine-width": "2px",
      "--vp-editor-font-size": "1.125rem",
      "--vp-editor-line-height": "1.85",
      "--vp-editor-max-width": "46rem",
      // Instant, like turning a page. Reduced-motion wiring must also
      // zero this token for the other variants (see header).
      "--vp-focus-crossfade-duration": "0ms",
    },
  },
};

/** Variants in picker order (stage, studio, paper). */
export const VARIANT_CATALOG: readonly ThemeVariant[] = VARIANT_NAMES.map(
  (name) => THEME_VARIANTS[name],
);

export function isVariantName(value: unknown): value is VariantName {
  return typeof value === "string" && (VARIANT_NAMES as readonly string[]).includes(value);
}

export function getVariant(variant: VariantName): ThemeVariant {
  const entry = THEME_VARIANTS[variant];
  if (!entry) throw new RangeError(`unknown variant: ${String(variant)}`);
  return entry;
}

/** Every token a variant token set carries, dim opacity included. */
export const VARIANT_TOKEN_NAMES: readonly string[] = [
  "--vp-focus-dim-opacity",
  ...Object.keys(THEME_VARIANTS.studio.tokens),
];

/**
 * Resolved token set for one variant on one theme: the shared behavior
 * tokens plus that theme's calibrated dim opacity. Fresh object each
 * call; mutating it cannot corrupt the catalog.
 */
export function variantTokens(
  variant: VariantName,
  theme: ThemeName,
): Record<string, string> {
  const entry = getVariant(variant);
  if (!isThemeName(theme)) throw new RangeError(`unknown theme: ${String(theme)}`);
  return {
    "--vp-focus-dim-opacity": String(entry.dimOpacityByTheme[theme]),
    ...entry.tokens,
  };
}

/* ------------------------------------------------------------------ */
/* Palette-protection invariant                                        */
/* ------------------------------------------------------------------ */

/** Palette tokens a variant must never override (theme identity). */
export const PALETTE_TOKEN_NAMES: ReadonlySet<string> = new Set(
  Object.keys(THEME_TOKENS.graphite),
);

/**
 * Throw if a token set tries to override palette identity. Variants
 * change behavior only; the moment one recolors text, the readability
 * audit's verified ratios no longer describe what ships.
 */
export function assertVariantTokensSafe(tokens: Readonly<Record<string, string>>): void {
  for (const name of Object.keys(tokens)) {
    if (
      PALETTE_TOKEN_NAMES.has(name) ||
      name.startsWith("--vp-color-") ||
      /^--vp-rhyme-\d+$/.test(name)
    ) {
      throw new Error(
        `variant token ${name} overrides the theme palette; variants change behavior only`,
      );
    }
    if (!name.startsWith("--vp-")) {
      throw new Error(`variant token ${name} is outside the --vp- namespace`);
    }
  }
}

/**
 * Full token map for a theme with a variant layered over it — the map
 * auditThemeContrast() grades in verifyVariant(). Palette values are
 * the theme's, untouched, by construction.
 */
export function composeTokens(
  theme: ThemeName,
  variant?: VariantName,
): Record<string, string> {
  const composed: Record<string, string> = { ...THEME_TOKENS[theme] };
  if (variant !== undefined) {
    const behavior = variantTokens(variant, theme);
    assertVariantTokensSafe(behavior);
    Object.assign(composed, behavior);
  }
  return composed;
}

/**
 * CSS blocks for one variant, ready for tokens.css: a base block
 * (graphite dim calibration) plus per-theme overrides for the tokens
 * that differ by theme (today: dim opacity only). Deterministic
 * ordering so diffs stay reviewable.
 */
export function cssTextForVariant(variant: VariantName): string {
  const entry = getVariant(variant);
  const block = (selector: string, tokens: Record<string, string>): string => {
    const lines = Object.keys(tokens)
      .sort()
      .map((name) => `  ${name}: ${tokens[name]};`);
    return `${selector} {\n${lines.join("\n")}\n}`;
  };
  const base = variantTokens(variant, "graphite");
  const blocks = [block(`:root[data-vp-variant="${entry.id}"]`, base)];
  for (const theme of THEME_NAMES) {
    if (theme === "graphite") continue;
    const themed = variantTokens(variant, theme);
    const differing: Record<string, string> = {};
    for (const [name, value] of Object.entries(themed)) {
      if (base[name] !== value) differing[name] = value;
    }
    if (Object.keys(differing).length > 0) {
      blocks.push(
        block(
          `:root[data-vp-theme="${theme}"][data-vp-variant="${entry.id}"]`,
          differing,
        ),
      );
    }
  }
  return blocks.join("\n\n");
}

/* ------------------------------------------------------------------ */
/* Contrast verification (via readability)                             */
/* ------------------------------------------------------------------ */

export interface ThemeCheck {
  severity: Severity;
  /** Stable machine id, e.g. "variant:stage-on-paper:dimmed-text". */
  id: string;
  /** Plain-language, one line. */
  message: string;
  value?: number;
  required?: number;
}

export interface ThemeVerification {
  theme: ThemeName;
  /** True when nothing failed (warnings may still be present). */
  ok: boolean;
  summary: Record<Severity, number>;
  /** Weakest text ratio on bg/surface/raised (the primary grounds). */
  minPrimaryTextRatio: number;
  /** Body text on bg — the headline number for the catalog. */
  bodyTextRatio: number;
  checks: ThemeCheck[];
}

export interface VariantVerification {
  theme: ThemeName;
  variant: VariantName;
  ok: boolean;
  summary: Record<Severity, number>;
  checks: ThemeCheck[];
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

function summarize(checks: ThemeCheck[]): Record<Severity, number> {
  const summary: Record<Severity, number> = { pass: 0, warn: 0, fail: 0 };
  for (const check of checks) summary[check.severity] += 1;
  return summary;
}

/**
 * Verify one theme's palette with the readability audit: every text
 * token on the primary surfaces, button text on accent fills, soft
 * chips, and meaningful marks. Warnings (overlay text, hairline
 * borders, mark-not-text hues) are reported, never hidden.
 */
export function verifyTheme(theme: ThemeName): ThemeVerification {
  getThemeIdentity(theme);
  const findings = auditThemeContrast(theme);
  const checks: ThemeCheck[] = findings.map((f) => ({
    severity: f.severity,
    id: f.id,
    message: f.message,
    value: f.value,
    required: f.required,
  }));
  const primaryText = findings.filter(
    (f) =>
      f.id.startsWith(`contrast:${theme}:`) &&
      !f.id.includes("surface-overlay") &&
      !f.id.includes("on-accent") &&
      !f.id.includes("-soft") &&
      f.value !== undefined,
  );
  const tokens = THEME_TOKENS[theme];
  const summary = summarize(checks);
  return {
    theme,
    ok: summary.fail === 0,
    summary,
    minPrimaryTextRatio: round2(Math.min(...primaryText.map((f) => f.value!))),
    bodyTextRatio: round2(
      contrastRatio(tokens["--vp-color-text"]!, tokens["--vp-color-bg"]!),
    ),
    checks,
  };
}

/** Effective contrast of text rendered at `opacity` over a ground. */
export function dimmedTextRatio(
  theme: ThemeName,
  opacity: number,
  ground: "--vp-color-bg" | "--vp-color-surface" = "--vp-color-bg",
): number {
  if (!Number.isFinite(opacity) || opacity < 0 || opacity > 1) {
    throw new RangeError(`opacity must be within [0, 1], got ${opacity}`);
  }
  const tokens = THEME_TOKENS[theme];
  const bg = parseColor(tokens[ground]!);
  const text = parseColor(tokens["--vp-color-text"]!);
  const effective = compositeOver({ ...text, a: opacity }, bg);
  return contrastRatio(effective, bg);
}

function percentToken(tokens: Record<string, string>, name: string): number {
  const raw = tokens[name];
  const match = raw === undefined ? null : /^(\d+(?:\.\d+)?)%$/.exec(raw);
  if (!match) throw new Error(`themes: token ${name} is not a percent: ${String(raw)}`);
  return Number(match[1]) / 100;
}

/**
 * Verify one variant layered over one theme:
 *   - palette untouched, and the composed map still passes the full
 *     readability contrast audit with zero fails;
 *   - dimmed text effective contrast meets the variant's floor on
 *     both bg and surface;
 *   - text over the ambient-tinted bg (accent mixed into bg at the
 *     variant's strength) stays readable — body text at the AAA
 *     target, muted at AA, faint reported as a warning when the
 *     shipped 9% pool already dips it under AA on paper;
 *   - body text over the strongest rhyme tint stays >= AA for all
 *     eight rhyme hues;
 *   - editor size/leading meet the readability type floors;
 *   - behavior flags agree with the tokens that implement them.
 */
export function verifyVariant(
  theme: ThemeName,
  variant: VariantName,
): VariantVerification {
  const entry = getVariant(variant);
  getThemeIdentity(theme);
  const behavior = variantTokens(variant, theme);
  const palette = THEME_TOKENS[theme];
  const checks: ThemeCheck[] = [];
  const prefix = `variant:${variant}-on-${theme}`;
  const add = (
    severity: Severity,
    id: string,
    message: string,
    value?: number,
    required?: number,
  ): void => {
    checks.push({
      severity,
      id: `${prefix}:${id}`,
      message,
      value: value === undefined ? undefined : round2(value),
      required,
    });
  };

  // Palette untouched + composed audit.
  let paletteSafe = true;
  try {
    assertVariantTokensSafe(behavior);
  } catch {
    paletteSafe = false;
  }
  add(
    paletteSafe ? "pass" : "fail",
    "palette-untouched",
    paletteSafe
      ? `${variant} on ${theme}: variant overrides no palette token.`
      : `${variant} on ${theme}: variant overrides a palette token.`,
  );
  const composed = composeTokens(theme, variant);
  const auditFails = auditThemeContrast(theme, composed).filter(
    (f) => f.severity === "fail",
  );
  add(
    auditFails.length === 0 ? "pass" : "fail",
    "composed-contrast-audit",
    auditFails.length === 0
      ? `${variant} on ${theme}: composed tokens pass the readability contrast audit.`
      : `${variant} on ${theme}: composed tokens fail the audit (${auditFails[0]!.id}).`,
    auditFails.length,
    0,
  );

  // Dimmed text, effective contrast on both editor grounds.
  const dimOpacity = entry.dimOpacityByTheme[theme];
  const dimFloor = DIMMED_CONTRAST_FLOOR[variant];
  for (const ground of ["--vp-color-bg", "--vp-color-surface"] as const) {
    const ratio = dimmedTextRatio(theme, dimOpacity, ground);
    const pass = meetsContrast(ratio, dimFloor);
    add(
      pass ? "pass" : "fail",
      `dimmed-text-on-${ground.replace("--vp-color-", "")}`,
      `${variant} on ${theme}: dimmed text (opacity ${dimOpacity}) on ${ground} is ${round2(ratio)}:1${pass ? "." : ` (needs ${dimFloor}:1).`}`,
      ratio,
      dimFloor,
    );
  }

  // Ambient pool: accent mixed into bg behind the shell.
  const ambientMix = percentToken(behavior, "--vp-ambient-accent-mix");
  const tintedBg = compositeOver(
    { ...parseColor(palette["--vp-color-accent"]!), a: ambientMix },
    parseColor(palette["--vp-color-bg"]!),
  );
  const ambientCases: {
    token: string;
    required: number;
    severityWhenShort: Severity;
  }[] = [
    { token: "--vp-color-text", required: READABILITY_STANDARD.targetBodyContrast, severityWhenShort: "fail" },
    { token: "--vp-color-muted", required: READABILITY_STANDARD.minTextContrast, severityWhenShort: "fail" },
    // Faint meta text over the pool: the shipped 9% mix already puts
    // paper faint at 4.23:1, so this is a pinned warning, not a gate
    // the variant introduced. Fixing it means weakening the pool or
    // darkening paper faint in tokens.css — a coordinator call.
    { token: "--vp-color-faint", required: READABILITY_STANDARD.minTextContrast, severityWhenShort: "warn" },
  ];
  for (const { token, required, severityWhenShort } of ambientCases) {
    const ratio = contrastRatio(parseColor(palette[token]!), tintedBg);
    const pass = meetsContrast(ratio, required);
    add(
      pass ? "pass" : severityWhenShort,
      `ambient-${token.replace("--vp-color-", "")}`,
      `${variant} on ${theme}: ${token} over the ambient pool (${ambientMix * 100}% accent) is ${round2(ratio)}:1${pass ? "." : ` (needs ${required}:1).`}`,
      ratio,
      required,
    );
  }

  // Rhyme tint behind body text, worst of the eight hues.
  const tintMix = percentToken(behavior, "--vp-rhyme-tint-mix");
  const surface = parseColor(palette["--vp-color-surface"]!);
  let worstTint = Number.POSITIVE_INFINITY;
  for (let i = 0; i < 8; i += 1) {
    const tinted = compositeOver(
      { ...parseColor(palette[`--vp-rhyme-${i}`]!), a: tintMix },
      surface,
    );
    worstTint = Math.min(
      worstTint,
      contrastRatio(parseColor(palette["--vp-color-text"]!), tinted),
    );
  }
  const tintPass = meetsContrast(worstTint, READABILITY_STANDARD.minTextContrast);
  add(
    tintPass ? "pass" : "fail",
    "rhyme-tint-text",
    `${variant} on ${theme}: body text over the strongest rhyme tint (${tintMix * 100}%) is ${round2(worstTint)}:1${tintPass ? "." : " (needs 4.5:1)."}`,
    worstTint,
    READABILITY_STANDARD.minTextContrast,
  );

  // Editor type floors.
  const editorPx = minLengthPx(behavior["--vp-editor-font-size"]!);
  const editorFloorPx = TYPE_SCALE.find((step) => step.role === "editor")!.floorPx;
  add(
    editorPx >= editorFloorPx ? "pass" : "fail",
    "editor-font-size",
    `${variant} on ${theme}: editor text starts at ${editorPx}px${editorPx >= editorFloorPx ? "." : ` (needs ${editorFloorPx}px).`}`,
    editorPx,
    editorFloorPx,
  );
  const lineHeight = Number(behavior["--vp-editor-line-height"]);
  const lhPass =
    Number.isFinite(lineHeight) && lineHeight >= READABILITY_STANDARD.minLineHeight;
  add(
    lhPass ? "pass" : "fail",
    "editor-line-height",
    `${variant} on ${theme}: editor line-height is ${lineHeight}${lhPass ? "." : ` (needs ${READABILITY_STANDARD.minLineHeight}).`}`,
    Number.isFinite(lineHeight) ? lineHeight : undefined,
    READABILITY_STANDARD.minLineHeight,
  );

  // Flags agree with tokens.
  const hiddenOpacity = Number(behavior["--vp-chrome-hidden-opacity"]);
  const chromeConsistent = entry.chromeAutoHide === (hiddenOpacity === 0);
  add(
    chromeConsistent ? "pass" : "fail",
    "chrome-flag",
    `${variant} on ${theme}: chromeAutoHide=${entry.chromeAutoHide} matches --vp-chrome-hidden-opacity ${hiddenOpacity}.`,
  );
  const dimConsistent =
    entry.focusDimming === "off" ? dimOpacity === 1 : dimOpacity < 1;
  add(
    dimConsistent ? "pass" : "fail",
    "dimming-flag",
    `${variant} on ${theme}: focusDimming=${entry.focusDimming} matches dim opacity ${dimOpacity}.`,
  );
  const ambientConsistent = entry.ambientLight === (ambientMix > 0);
  add(
    ambientConsistent ? "pass" : "fail",
    "ambient-flag",
    `${variant} on ${theme}: ambientLight=${entry.ambientLight} matches ambient mix ${ambientMix * 100}%.`,
  );

  const summary = summarize(checks);
  return { theme, variant, ok: summary.fail === 0, summary, checks };
}

export interface ThemeCatalogAudit {
  ok: boolean;
  summary: Record<Severity, number>;
  themes: ThemeVerification[];
  variants: VariantVerification[];
  checks: ThemeCheck[];
}

/** Verify the whole catalog: 3 themes + all 9 theme×variant pairings. */
export function auditThemeCatalog(): ThemeCatalogAudit {
  const themes = THEME_NAMES.map((theme) => verifyTheme(theme));
  const variants = THEME_NAMES.flatMap((theme) =>
    VARIANT_NAMES.map((variant) => verifyVariant(theme, variant)),
  );
  const checks = [
    ...themes.flatMap((t) => t.checks),
    ...variants.flatMap((v) => v.checks),
  ];
  const summary = summarize(checks);
  return { ok: summary.fail === 0, summary, themes, variants, checks };
}
