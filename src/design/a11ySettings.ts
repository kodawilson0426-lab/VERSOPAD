/**
 * VersoPad accessibility settings model (wave 9, lane 8) — original code.
 *
 * One typed model for the five accessibility preferences the plan
 * (§1.5, §2.2, §5.5) requires, layered over the systems that already
 * ship instead of duplicating them:
 *
 *   fontScale      in-app text-size multiplier for the UI type tokens
 *                  (1.0–2.0, the 200% resize requirement). The editor
 *                  size stays owned by src/settings.ts
 *                  (editorFontSizeRem); scaledEditorFontSizeRem()
 *                  composes the two so wiring never fights over
 *                  --vp-editor-font-size.
 *   contrast       system / standard / high. "High" emits the audited
 *                  contrast palette from readability.ts THEME_TOKENS
 *                  (kept honest against tokens.css by its tests) as
 *                  inline custom properties, so it layers over either
 *                  base theme instead of forcing a theme switch.
 *   motion         system / full / reduced. Effective reduction is
 *                  `preference === "reduced" || osReducedMotion`: the
 *                  OS setting always wins and "full" can never
 *                  override it (same rule as motion.ts/settings.ts).
 *   hapticsEnabled the one global haptics off switch (haptics.ts).
 *                  No CSS variable: CSS cannot vibrate. The resolved
 *                  boolean is what wiring hands to haptics.setEnabled;
 *                  the visual twin fires regardless, per haptics.ts.
 *   rhymeColorMode theme / colorblind-safe / tol-muted /
 *                  patterns-only. The non-theme modes emit the audited
 *                  palettes from editor/rhymeColor.ts (Okabe–Ito,
 *                  Tol Muted, Mono-amber) — imported, never re-typed,
 *                  so the hexes cannot drift from the contrast audit.
 *                  Patterns + scheme letters are always on in every
 *                  mode (WCAG 1.4.1: color is never the only cue);
 *                  this setting only chooses the hue channel.
 *
 * Defaults reproduce the shipped app exactly: scale 1, contrast and
 * motion follow the OS, haptics on, rhyme hues from the theme tokens.
 *
 * Validation is two-layer, mirroring settings.ts: normalize*() is the
 * forgiving recovery path (per-field fallback, clamp + snap, legacy
 * boolean aliases from the current settings shape), while
 * validate*() reports every problem it had to fix, for a settings UI
 * or an import/migration check. validate().settings always equals
 * normalize() of the same input.
 *
 * CSS-variable mapping rules that keep the cascade honest:
 *   - Reduced motion emits the zero-duration kill-switch (mirroring
 *     tokens.css); full motion emits NO duration variables, so the
 *     stylesheet's prefers-reduced-motion media query stays in charge
 *     if the OS setting changes after apply.
 *   - Standard contrast emits no palette variables; the theme in
 *     tokens.css governs. High contrast emits the full contrast
 *     token set. Forced-colors mode emits no color variables at all:
 *     the UA palette wins and inline hues would only fight it
 *     (rhyme underline patterns still emit — they are not color).
 *   - applyA11ySettings() removes every managed variable the current
 *     mapping does not set, so switching high→standard or
 *     reduced→full never leaves stale inline values behind.
 *
 * Wiring status (honest): nothing consumes this yet. The coordinator
 * step is: persist these fields via settings.ts (its unknown-field
 * preservation already round-trips them), call applyA11ySettings()
 * after applySettings() on the same root, hand hapticsEnabled to
 * haptics.setEnabled(), pass rhymeColorMode's palette to the editor,
 * and re-apply on matchMedia changes for reduced-motion /
 * prefers-contrast / forced-colors. Nothing here touches the DOM,
 * storage, or the network except through the injected root.
 */

import { MOTION_DURATIONS_MS } from "./motion";
import { BASE_TOKENS, THEME_TOKENS } from "./readability";
import type { ThemeName } from "./readability";
import {
  CONTRAST_FLOOR_TEXT,
  adjustForContrast,
  rhymeCssVariables,
} from "../editor/rhymeColor";
import type { RhymePaletteId, RhymeTheme } from "../editor/rhymeColor";

export type { ThemeName };

/* ------------------------------------------------------------------ */
/* The model                                                           */
/* ------------------------------------------------------------------ */

/** "system" follows prefers-contrast; "high" forces the contrast palette. */
export type ContrastPreference = "system" | "standard" | "high";
/** "system"/"full" still yield to the OS; only "reduced" adds reduction. */
export type MotionPreference = "system" | "full" | "reduced";
/**
 * Rhyme hue channel. Patterns + scheme letters carry the scheme in
 * every mode; "patterns-only" (Mono-amber) removes hue distinction
 * entirely, which is also the print/export fallback.
 */
export type RhymeColorMode =
  | "theme"
  | "colorblind-safe"
  | "tol-muted"
  | "patterns-only";

export interface A11ySettings {
  version: 1;
  /** UI text-size multiplier, FONT_SCALE_RANGE, snapped to its step. */
  fontScale: number;
  contrast: ContrastPreference;
  motion: MotionPreference;
  /** Global haptics switch; visual twins fire either way. */
  hapticsEnabled: boolean;
  rhymeColorMode: RhymeColorMode;
}

export const DEFAULT_A11Y_SETTINGS: Readonly<A11ySettings> = Object.freeze({
  version: 1,
  fontScale: 1,
  contrast: "system",
  motion: "system",
  hapticsEnabled: true,
  rhymeColorMode: "theme",
});

/**
 * Font scale never goes below 1.0: the readability floors (body
 * >= 14px, secondary >= 12px at scale 1.0) are minimums, so the
 * in-app control only grows text. 2.0 is the 200% resize target.
 * The OS/Android font scale still applies underneath via rem.
 */
export const FONT_SCALE_RANGE = { min: 1, max: 2, step: 0.05 } as const;

export const CONTRAST_PREFERENCES: readonly ContrastPreference[] = [
  "system",
  "standard",
  "high",
];
export const MOTION_PREFERENCES: readonly MotionPreference[] = [
  "system",
  "full",
  "reduced",
];
export const RHYME_COLOR_MODES: readonly RhymeColorMode[] = [
  "theme",
  "colorblind-safe",
  "tol-muted",
  "patterns-only",
];

/** Palette each rhyme mode renders with; "theme" = tokens.css hues. */
export const RHYME_MODE_PALETTES: Readonly<
  Record<RhymeColorMode, RhymePaletteId | null>
> = Object.freeze({
  theme: null,
  "colorblind-safe": "okabe-ito",
  "tol-muted": "tol-muted",
  "patterns-only": "mono-amber",
});

/* ------------------------------------------------------------------ */
/* Plain-language option catalogs (settings UI reads these)            */
/* ------------------------------------------------------------------ */

export interface A11yOption<T extends string> {
  id: T;
  label: string;
  /** One plain line: what choosing this does. */
  explanation: string;
}

export const CONTRAST_OPTIONS: readonly A11yOption<ContrastPreference>[] = [
  {
    id: "system",
    label: "Follow system",
    explanation: "Use high contrast when your device asks for more contrast.",
  },
  {
    id: "standard",
    label: "Standard",
    explanation: "Keep the graphite or paper palette as designed.",
  },
  {
    id: "high",
    label: "High contrast",
    explanation: "Black, white, and bright amber; text clears 9:1.",
  },
];

export const MOTION_OPTIONS: readonly A11yOption<MotionPreference>[] = [
  {
    id: "system",
    label: "Follow system",
    explanation: "Reduce motion when your device asks for less movement.",
  },
  {
    id: "full",
    label: "Full motion",
    explanation: "Animations on, unless your device asks to reduce them.",
  },
  {
    id: "reduced",
    label: "Reduced motion",
    explanation: "Instant changes with the same information, no animation.",
  },
];

export const RHYME_COLOR_OPTIONS: readonly A11yOption<RhymeColorMode>[] = [
  {
    id: "theme",
    label: "Theme colors",
    explanation: "Rhyme families use the current theme's hues.",
  },
  {
    id: "colorblind-safe",
    label: "Colorblind-safe",
    explanation:
      "Okabe–Ito hues separable across protan, deutan, and tritan vision.",
  },
  {
    id: "tol-muted",
    label: "Muted (Tol)",
    explanation: "Softer colorblind-safe hues for poems and novels.",
  },
  {
    id: "patterns-only",
    label: "Patterns only",
    explanation: "One amber for every family; patterns and letters distinguish.",
  },
];

/* ------------------------------------------------------------------ */
/* Font scale arithmetic                                               */
/* ------------------------------------------------------------------ */

function roundTo(value: number, places: number): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

/**
 * Clamp into FONT_SCALE_RANGE and snap to its step grid. Non-finite
 * input falls back to 1 (no scaling) rather than throwing, matching
 * the normalize-don't-crash rule for stored settings.
 */
export function snapFontScale(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_A11Y_SETTINGS.fontScale;
  const clamped = Math.min(
    FONT_SCALE_RANGE.max,
    Math.max(FONT_SCALE_RANGE.min, value),
  );
  const snapped =
    Math.round(clamped / FONT_SCALE_RANGE.step) * FONT_SCALE_RANGE.step;
  // Re-clamp after snapping (max is on-grid, but keep the invariant
  // explicit) and kill binary-float dust like 1.1500000000000001.
  return roundTo(
    Math.min(FONT_SCALE_RANGE.max, Math.max(FONT_SCALE_RANGE.min, snapped)),
    2,
  );
}

/** 1.25 -> 125. The number a stepper announces and the root attribute carries. */
export function fontScalePercent(fontScale: number): number {
  return Math.round(snapFontScale(fontScale) * 100);
}

/**
 * Move the scale by whole grid steps (a stepper tap is typically 2
 * steps = 10%). Clamps at both ends instead of wrapping.
 */
export function stepFontScale(fontScale: number, steps = 1): number {
  if (!Number.isInteger(steps)) {
    throw new RangeError(`steps must be an integer, got ${steps}`);
  }
  return snapFontScale(snapFontScale(fontScale) + steps * FONT_SCALE_RANGE.step);
}

/**
 * Compose the UI font scale with the editor size from settings.ts.
 * Deliberately unclamped above: a writer who chose the largest
 * editor size and 200% text gets both (that is the resize
 * requirement working, not an error).
 */
export function scaledEditorFontSizeRem(
  editorFontSizeRem: number,
  fontScale: number,
): number {
  if (!Number.isFinite(editorFontSizeRem) || editorFontSizeRem <= 0) {
    throw new RangeError(
      `editorFontSizeRem must be finite and > 0, got ${editorFontSizeRem}`,
    );
  }
  return roundTo(editorFontSizeRem * snapFontScale(fontScale), 4);
}

function formatScale(fontScale: number): string {
  return String(roundTo(fontScale, 2));
}

/* ------------------------------------------------------------------ */
/* Normalize (forgiving recovery)                                      */
/* ------------------------------------------------------------------ */

const KNOWN_KEYS = new Set([
  "version",
  "fontScale",
  "contrast",
  "motion",
  "hapticsEnabled",
  "rhymeColorMode",
]);

/**
 * Legacy boolean fields from the current settings shape / obvious
 * first-draft names. Consulted only when the canonical field is
 * absent, so a migrated store keeps its meaning.
 */
const ALIAS_KEYS = [
  "reducedMotion",
  "highContrast",
  "haptics",
  "colorblindRhyme",
] as const;

function asRecord(input: unknown): Record<string, unknown> {
  return typeof input === "object" && input !== null && !Array.isArray(input)
    ? (input as Record<string, unknown>)
    : {};
}

function enumOr<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

/**
 * Normalize any partial/unknown input into a complete, valid
 * settings object. Bad fields fall back per-field; unknown keys are
 * dropped here (the persistence layer preserves them separately, as
 * settings.ts already does).
 */
export function normalizeA11ySettings(input: unknown): A11ySettings {
  const raw = asRecord(input);

  const fontScale =
    typeof raw.fontScale === "number" && Number.isFinite(raw.fontScale)
      ? snapFontScale(raw.fontScale)
      : DEFAULT_A11Y_SETTINGS.fontScale;

  let contrast = enumOr(
    raw.contrast,
    CONTRAST_PREFERENCES,
    DEFAULT_A11Y_SETTINGS.contrast,
  );
  if (raw.contrast === undefined && typeof raw.highContrast === "boolean") {
    contrast = raw.highContrast ? "high" : "standard";
  }

  let motion = enumOr(raw.motion, MOTION_PREFERENCES, DEFAULT_A11Y_SETTINGS.motion);
  if (raw.motion === undefined && typeof raw.reducedMotion === "boolean") {
    motion = raw.reducedMotion ? "reduced" : "system";
  }

  let hapticsEnabled =
    typeof raw.hapticsEnabled === "boolean"
      ? raw.hapticsEnabled
      : DEFAULT_A11Y_SETTINGS.hapticsEnabled;
  if (raw.hapticsEnabled === undefined && typeof raw.haptics === "boolean") {
    hapticsEnabled = raw.haptics;
  }

  let rhymeColorMode = enumOr(
    raw.rhymeColorMode,
    RHYME_COLOR_MODES,
    DEFAULT_A11Y_SETTINGS.rhymeColorMode,
  );
  if (
    raw.rhymeColorMode === undefined &&
    typeof raw.colorblindRhyme === "boolean"
  ) {
    rhymeColorMode = raw.colorblindRhyme ? "colorblind-safe" : "theme";
  }

  return { version: 1, fontScale, contrast, motion, hapticsEnabled, rhymeColorMode };
}

/** Merge a patch over current settings and normalize the result. */
export function mergeA11ySettings(
  current: A11ySettings,
  patch: Partial<A11ySettings>,
): A11ySettings {
  return normalizeA11ySettings({ ...current, ...patch });
}

/** Parse a stored JSON string; any damage yields defaults, never a throw. */
export function parseA11ySettings(raw: string | null): A11ySettings {
  if (!raw) return { ...DEFAULT_A11Y_SETTINGS };
  try {
    return normalizeA11ySettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_A11Y_SETTINGS };
  }
}

export function serializeA11ySettings(settings: A11ySettings): string {
  return JSON.stringify(normalizeA11ySettings(settings));
}

/* ------------------------------------------------------------------ */
/* Environment + resolution                                            */
/* ------------------------------------------------------------------ */

export interface A11yEnvironment {
  /**
   * Resolved base theme from settings.ts (graphite/paper/contrast).
   * Defaults to graphite, matching settings.ts's no-browser default.
   * A "contrast" base theme already renders the high-contrast
   * palette, so effective contrast resolves high regardless of the
   * preference (validate*() flags the standard+contrast conflict).
   */
  theme?: ThemeName;
  /** OS prefers-reduced-motion. Always wins over the preference. */
  osReducedMotion?: boolean;
  /** OS prefers-contrast: more. Honored by contrast: "system". */
  osPrefersContrastMore?: boolean;
  /** OS forced-colors (Windows High Contrast / forced palette). */
  osForcedColors?: boolean;
}

export type ContrastSource =
  | "setting"
  | "system"
  | "theme"
  | "forced-colors"
  | "default";
export type MotionSource = "setting" | "system" | "default";

export interface ResolvedA11ySettings {
  /** Normalized settings the resolution was computed from. */
  settings: A11ySettings;
  fontScale: number;
  fontScalePercent: number;
  /** Effective contrast after preference + OS + base theme. */
  contrast: "standard" | "high";
  contrastSource: ContrastSource;
  /** True when the UA forced palette owns color; no hues are emitted. */
  forcedColors: boolean;
  reducedMotion: boolean;
  motionSource: MotionSource;
  hapticsEnabled: boolean;
  rhymeColorMode: RhymeColorMode;
  /** Null in "theme" mode (tokens.css hues govern). */
  rhymePaletteId: RhymePaletteId | null;
  /** Dark/light palette rendering the rhyme hues were audited for. */
  rhymeTheme: RhymeTheme;
}

export function resolveA11ySettings(
  input: A11ySettings,
  env: A11yEnvironment = {},
): ResolvedA11ySettings {
  const settings = normalizeA11ySettings(input);
  const theme = env.theme ?? "graphite";
  const forcedColors = env.osForcedColors === true;

  let contrast: ResolvedA11ySettings["contrast"] = "standard";
  let contrastSource: ContrastSource = "default";
  if (settings.contrast === "high") {
    contrast = "high";
    contrastSource = "setting";
  } else if (forcedColors) {
    // The UA palette is a high-contrast palette by construction, and
    // no in-app "standard" choice can opt out of it.
    contrast = "high";
    contrastSource = "forced-colors";
  } else if (theme === "contrast") {
    contrast = "high";
    contrastSource = "theme";
  } else if (settings.contrast === "system" && env.osPrefersContrastMore) {
    contrast = "high";
    contrastSource = "system";
  }

  const osReduced = env.osReducedMotion === true;
  const reducedMotion = settings.motion === "reduced" || osReduced;
  const motionSource: MotionSource =
    settings.motion === "reduced" ? "setting" : osReduced ? "system" : "default";

  return {
    settings,
    fontScale: settings.fontScale,
    fontScalePercent: fontScalePercent(settings.fontScale),
    contrast,
    contrastSource,
    forcedColors,
    reducedMotion,
    motionSource,
    hapticsEnabled: settings.hapticsEnabled,
    rhymeColorMode: settings.rhymeColorMode,
    rhymePaletteId: RHYME_MODE_PALETTES[settings.rhymeColorMode],
    // High contrast is a black-ground palette; paper is the only
    // light ground. Palette renderings were audited per ground.
    rhymeTheme: contrast === "high" || theme !== "paper" ? "dark" : "light",
  };
}

/* ------------------------------------------------------------------ */
/* Validation (reporting)                                              */
/* ------------------------------------------------------------------ */

export type A11yIssueCode =
  | "not-an-object"
  | "unknown-field"
  | "deprecated-alias"
  | "unsupported-version"
  | "invalid-type"
  | "invalid-value"
  | "out-of-range"
  | "off-step"
  | "conflict";

export interface A11yValidationIssue {
  /** Field the issue belongs to ("settings" for whole-input issues). */
  field: string;
  code: A11yIssueCode;
  severity: "error" | "warning";
  /** Plain-language explanation, safe to show in a settings UI. */
  message: string;
}

export interface A11yValidationResult {
  /** True when no error-severity issue was found (warnings allowed). */
  ok: boolean;
  /** Always the normalize*() result, so callers can proceed either way. */
  settings: A11ySettings;
  issues: readonly A11yValidationIssue[];
}

function checkEnum<T extends string>(
  raw: Record<string, unknown>,
  field: string,
  allowed: readonly T[],
  issues: A11yValidationIssue[],
): void {
  const value = raw[field];
  if (value === undefined) return;
  if (typeof value !== "string") {
    issues.push({
      field,
      code: "invalid-type",
      severity: "error",
      message: `${field} must be one of: ${allowed.join(", ")}.`,
    });
  } else if (!(allowed as readonly string[]).includes(value)) {
    issues.push({
      field,
      code: "invalid-value",
      severity: "error",
      message: `${field} "${value}" is not one of: ${allowed.join(", ")}.`,
    });
  }
}

/**
 * Validate unknown input and report everything normalize*() would
 * have to fix or ignore. Pass the environment to also surface
 * preference/OS conflicts (e.g. full motion under an OS reduction
 * request — legal, but the OS wins and the UI should say so).
 */
export function validateA11ySettings(
  input: unknown,
  env: A11yEnvironment = {},
): A11yValidationResult {
  const issues: A11yValidationIssue[] = [];
  const settings = normalizeA11ySettings(input);

  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    issues.push({
      field: "settings",
      code: "not-an-object",
      severity: "error",
      message: "Accessibility settings must be an object; defaults were used.",
    });
    return { ok: false, settings, issues };
  }
  const raw = input as Record<string, unknown>;

  if (raw.version !== undefined && raw.version !== 1) {
    issues.push({
      field: "version",
      code: "unsupported-version",
      severity: "error",
      message: `version ${String(raw.version)} is not supported; known fields were still read.`,
    });
  }

  for (const key of Object.keys(raw)) {
    if (KNOWN_KEYS.has(key)) continue;
    if ((ALIAS_KEYS as readonly string[]).includes(key)) {
      issues.push({
        field: key,
        code: "deprecated-alias",
        severity: "warning",
        message: `${key} is a legacy field; it is read only when the current field is absent.`,
      });
    } else {
      issues.push({
        field: key,
        code: "unknown-field",
        severity: "warning",
        message: `${key} is not an accessibility setting this build knows; it was ignored.`,
      });
    }
  }

  if (raw.fontScale !== undefined) {
    if (typeof raw.fontScale !== "number" || !Number.isFinite(raw.fontScale)) {
      issues.push({
        field: "fontScale",
        code: "invalid-type",
        severity: "error",
        message: "fontScale must be a number between 1 and 2.",
      });
    } else if (
      raw.fontScale < FONT_SCALE_RANGE.min ||
      raw.fontScale > FONT_SCALE_RANGE.max
    ) {
      issues.push({
        field: "fontScale",
        code: "out-of-range",
        severity: "error",
        message: `fontScale ${raw.fontScale} is outside ${FONT_SCALE_RANGE.min}–${FONT_SCALE_RANGE.max}; it was clamped to ${settings.fontScale}.`,
      });
    } else if (snapFontScale(raw.fontScale) !== raw.fontScale) {
      issues.push({
        field: "fontScale",
        code: "off-step",
        severity: "error",
        message: `fontScale ${raw.fontScale} is off the ${FONT_SCALE_RANGE.step} step grid; it was snapped to ${settings.fontScale}.`,
      });
    }
  }

  checkEnum(raw, "contrast", CONTRAST_PREFERENCES, issues);
  checkEnum(raw, "motion", MOTION_PREFERENCES, issues);
  checkEnum(raw, "rhymeColorMode", RHYME_COLOR_MODES, issues);

  if (
    raw.hapticsEnabled !== undefined &&
    typeof raw.hapticsEnabled !== "boolean"
  ) {
    issues.push({
      field: "hapticsEnabled",
      code: "invalid-type",
      severity: "error",
      message: "hapticsEnabled must be true or false.",
    });
  }

  // Preference/environment conflicts: legal stored values whose
  // effective result differs from what the preference alone says.
  if (settings.motion === "full" && env.osReducedMotion) {
    issues.push({
      field: "motion",
      code: "conflict",
      severity: "warning",
      message:
        "Full motion is selected, but the device asks for reduced motion; the device setting wins.",
    });
  }
  if (settings.contrast === "standard" && env.theme === "contrast") {
    issues.push({
      field: "contrast",
      code: "conflict",
      severity: "warning",
      message:
        "Standard contrast is selected, but the high-contrast theme is active; the theme palette wins.",
    });
  }
  if (settings.contrast === "standard" && env.osForcedColors) {
    issues.push({
      field: "contrast",
      code: "conflict",
      severity: "warning",
      message:
        "Standard contrast is selected, but forced colors are on; the device palette wins.",
    });
  }

  return {
    ok: !issues.some((issue) => issue.severity === "error"),
    settings,
    issues,
  };
}

/** Strict guard: exactly the known fields, all already valid. */
export function isA11ySettings(value: unknown): value is A11ySettings {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const keys = Object.keys(value as Record<string, unknown>);
  if (!keys.every((key) => KNOWN_KEYS.has(key))) return false;
  return validateA11ySettings(value).ok;
}

/* ------------------------------------------------------------------ */
/* CSS variable + root attribute mapping                               */
/* ------------------------------------------------------------------ */

/** UI type tokens the font scale multiplies (base values in BASE_TOKENS). */
export const SCALED_TEXT_TOKENS = [
  "--vp-text-xs",
  "--vp-text-sm",
  "--vp-text-base",
  "--vp-text-lg",
  "--vp-text-xl",
  // Pad density scale (identity overhaul): pad surfaces must grow
  // with the same font-scale setting as legacy surfaces.
  "--vp-pad-text-display",
  "--vp-pad-text-section",
  "--vp-pad-text-body",
  "--vp-pad-text-secondary",
  "--vp-pad-text-instrument",
  "--vp-pad-text-data",
] as const;

const DURATION_VARS = Object.keys(MOTION_DURATIONS_MS).map(
  (name) => `--vp-duration-${name}`,
);
const RHYME_PATTERN_VARS = Array.from(
  { length: 8 },
  (_, index) => `--vp-rhyme-pattern-${index}`,
);

/**
 * Every custom property applyA11ySettings() may set inline. Anything
 * in this list that the current mapping omits is removed from the
 * root, so no stale value survives a settings change. (Removing an
 * inline property never removes the tokens.css stylesheet value.)
 */
export const A11Y_MANAGED_CSS_VARS: readonly string[] = Object.freeze([
  ...new Set([
    "--vp-a11y-font-scale",
    ...SCALED_TEXT_TOKENS,
    "--vp-touch-target",
    ...DURATION_VARS,
    "--vp-stagger-step",
    "--vp-motion-fast",
    "--vp-motion-med",
    "--vp-motion-sheet",
    // Contrast palette + rhyme hues 0–7 (same key set).
    ...Object.keys(THEME_TOKENS.contrast),
    ...RHYME_PATTERN_VARS,
  ]),
]);

/**
 * The inline custom properties for these settings in this
 * environment. See the header for the omission rules (full motion /
 * standard contrast / forced colors emit no variables for their
 * axis, leaving the stylesheet and UA in charge).
 */
export function a11yCssVariables(
  input: A11ySettings,
  env: A11yEnvironment = {},
): Record<string, string> {
  const resolved = resolveA11ySettings(input, env);
  const scale = formatScale(resolved.fontScale);
  const vars: Record<string, string> = {};

  vars["--vp-a11y-font-scale"] = scale;
  for (const token of SCALED_TEXT_TOKENS) {
    const base = BASE_TOKENS[token];
    if (base === undefined) {
      throw new Error(`a11ySettings: BASE_TOKENS missing ${token}`);
    }
    vars[token] = `calc(${base} * ${scale})`;
  }
  // 48dp floor (readability standard), growing with text so enlarged
  // labels never squeeze into a standard-size target.
  vars["--vp-touch-target"] = `max(48px, calc(2.75rem * ${scale}))`;

  if (resolved.contrast === "high" && !resolved.forcedColors) {
    Object.assign(vars, THEME_TOKENS.contrast);
  }

  if (resolved.reducedMotion) {
    // Mirror the tokens.css kill-switch exactly.
    for (const name of DURATION_VARS) vars[name] = "0ms";
    vars["--vp-stagger-step"] = "0ms";
    vars["--vp-motion-fast"] = "0ms";
    vars["--vp-motion-med"] = "0ms";
    vars["--vp-motion-sheet"] = "0ms";
  }

  if (resolved.rhymePaletteId !== null) {
    const paletteVars = rhymeCssVariables(
      resolved.rhymePaletteId,
      resolved.rhymeTheme,
    );
    // The contrast surfaces the dark palette renderings must clear
    // when high contrast is layered underneath them.
    const contrastSurfaces = [
      THEME_TOKENS.contrast["--vp-color-bg"]!,
      THEME_TOKENS.contrast["--vp-color-surface"]!,
      THEME_TOKENS.contrast["--vp-color-surface-raised"]!,
    ];
    for (const [name, value] of Object.entries(paletteVars)) {
      if (name.startsWith("--vp-rhyme-pattern-")) {
        // Patterns are not color: they emit even under forced colors.
        vars[name] = value;
      } else if (!resolved.forcedColors) {
        vars[name] =
          resolved.contrast === "high"
            ? adjustForContrast(value, contrastSurfaces, CONTRAST_FLOOR_TEXT)
            : value;
      }
    }
    // Slot 7 exists in tokens.css/editor.css but palettes cap at 7
    // families (slots 0–6). An 8th mark, if one ever renders, gets
    // neutral text color + a plain underline instead of a theme hue
    // that could collide with the colorblind-safe set.
    if (!resolved.forcedColors) {
      const ground =
        resolved.contrast === "high"
          ? THEME_TOKENS.contrast
          : resolved.rhymeTheme === "dark"
            ? THEME_TOKENS.graphite
            : THEME_TOKENS.paper;
      vars["--vp-rhyme-7"] = ground["--vp-color-text"]!;
    }
    vars["--vp-rhyme-pattern-7"] = "solid";
  }

  return vars;
}

/**
 * Root attributes for these settings. data-vp-motion keeps the
 * existing settings.ts contract ("reduced" | "full", effective value
 * including the OS); the rest are new hooks for the wiring lane.
 */
export function a11yRootAttributes(
  input: A11ySettings,
  env: A11yEnvironment = {},
): Record<string, string> {
  const resolved = resolveA11ySettings(input, env);
  return {
    "data-vp-font-scale": String(resolved.fontScalePercent),
    "data-vp-contrast": resolved.contrast,
    "data-vp-motion": resolved.reducedMotion ? "reduced" : "full",
    "data-vp-haptics": resolved.hapticsEnabled ? "on" : "off",
    "data-vp-rhyme-color": resolved.rhymeColorMode,
    "data-vp-forced-colors": resolved.forcedColors ? "on" : "off",
  };
}

/** Minimal root surface applyA11ySettings needs (documentElement satisfies it). */
export interface A11yRoot {
  setAttribute(name: string, value: string): void;
  style: {
    setProperty(name: string, value: string): void;
    removeProperty(name: string): void;
  };
}

/**
 * Push attributes + variables onto the root element, removing any
 * managed variable the current mapping omits. Idempotent; safe to
 * call on every settings or OS-preference change. Returns the
 * resolved settings for haptics wiring and announcements.
 */
export function applyA11ySettings(
  input: A11ySettings,
  root: A11yRoot,
  env: A11yEnvironment = {},
): ResolvedA11ySettings {
  const resolved = resolveA11ySettings(input, env);
  for (const [name, value] of Object.entries(
    a11yRootAttributes(resolved.settings, env),
  )) {
    root.setAttribute(name, value);
  }
  const vars = a11yCssVariables(resolved.settings, env);
  for (const name of A11Y_MANAGED_CSS_VARS) {
    const value = vars[name];
    if (value === undefined) root.style.removeProperty(name);
    else root.style.setProperty(name, value);
  }
  return resolved;
}

/* ------------------------------------------------------------------ */
/* Plain-language description (announcements / settings summary)       */
/* ------------------------------------------------------------------ */

/**
 * One line per axis, describing the EFFECTIVE state (including when
 * the device overrode a preference), for a TalkBack announcement or
 * a settings summary. Rhyme lines name the mode, never a hue.
 */
export function describeA11ySettings(
  input: A11ySettings,
  env: A11yEnvironment = {},
): string[] {
  const resolved = resolveA11ySettings(input, env);
  const rhymeLabel =
    RHYME_COLOR_OPTIONS.find((option) => option.id === resolved.rhymeColorMode)
      ?.label ?? resolved.rhymeColorMode;
  return [
    `Text size ${resolved.fontScalePercent} percent`,
    resolved.forcedColors
      ? "Forced colors on (device palette)"
      : resolved.contrast === "high"
        ? `High contrast on (${resolved.contrastSource === "system" ? "device setting" : resolved.contrastSource === "theme" ? "theme" : "your setting"})`
        : "Standard contrast",
    resolved.reducedMotion
      ? `Reduced motion on (${resolved.motionSource === "system" ? "device setting" : "your setting"})`
      : "Full motion",
    resolved.hapticsEnabled ? "Haptics on" : "Haptics off",
    `Rhyme colors: ${rhymeLabel.toLowerCase()}, with patterns and letters`,
  ];
}
