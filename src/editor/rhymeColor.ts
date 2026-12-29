// VersoPad M11 rhyme color-coding engine (plan §2 / detailed B2–B3).
//
// Pure functions only: no DOM, no React, no ProseMirror, no analyzer.
// The analyzer (B1) decides *what* rhymes; this module decides how a
// rhyme family is *shown* — palette slot, underline pattern, scheme
// letter, intensity — so the editor, legend, heatmap gutter, Reader
// Mode, and colored-sheet export all render one identical system.
//
// Design rules implemented here (PLAN-M10-M15 §2, detailed A-m10-m11 B2/B3):
//  - Color is the fast channel, never the only channel (WCAG 1.4.1):
//    every family also carries a distinct underline pattern and a
//    scheme letter, so a grayscale screenshot reconstructs the scheme.
//  - Tail-only highlighting: only the rhyming syllable tail is marked,
//    never the whole word (see tailRangeFor).
//  - Okabe–Ito palette in two renderings (dark graphite / light paper)
//    because contrast inverts between themes. Slot order puts the
//    orange/blue pair first (most distinct pair); slot 0 orange is the
//    amber brand anchor and is pinned to the dominant family on a
//    fresh assignment. Tol Muted and Mono-amber are the selectable
//    alternatives; Mono-amber is also the print/export fallback.
//  - Perfect vs slant is intensity, not new hues: perfect 100%,
//    near 75%, slant 65%, assonance/consonance 55%. Intensity is
//    floored so the *effective* (alpha-blended) underline never drops
//    below the 3:1 meaningful-non-text floor — a 55% blend of a
//    4.6:1 slot over the editor background is only ~2.2:1, which
//    would silently break §2.6. The floor wins; the pattern/letter
//    channel still separates slant from perfect.
//  - Stable, local assignment: first-appearance order in the section,
//    16-line locality window, a slot is recycled only after its
//    family has been absent ≥8 lines, cap 7 simultaneous families
//    (oldest inactive dims to neutral, letter kept). Passing the
//    previous assignment back in preserves slot+letter for every
//    surviving family, so editing line 12 never recolors lines 1–8.
//    Callers must still only re-run assignment on idle (typing freeze,
//    §2.6) — this module is deterministic, not debounced.
//  - Identical repeated word = neutral chip, not a rhyme. Eye rhyme =
//    no highlight at all. Neither inflates density.
//  - Density heatmap: rhyming syllables ÷ total per bar, slant counts
//    0.5, 5 discrete steps, amber sequential ramp (cividis-style
//    alternative), cell size also encodes the step.
//  - Contrast floors are numeric and never rounded up: text ≥4.5:1,
//    meaningful non-text ≥3:1, audited per slot on both themes
//    against the real editor backgrounds from design/tokens.css
//    (graphite bg/surface/raised, paper bg/surface/raised). Every
//    shipped slot clears 4.5:1 on *all three* surfaces of its theme,
//    so gutter letters and vivid syllable text are safe too, not
//    just underlines. Raw Okabe–Ito does not (blue #0072B2 is ~3.5:1
//    on graphite; yellow #F0E442 is ~1.2:1 on paper), so the two
//    renderings are lightness-adjusted toward white/black with hue
//    preserved — see `base` vs `hex` per slot and adjustForContrast.

/** Match kinds from the B1 analyzer (superset of contract RhymeKind). */
export type RhymeMatchKind =
  | "perfect"
  | "near" // voicing pair / ±-s/-t/-d
  | "slant" // generic slant (analyzer did not split assonance/consonance)
  | "assonance" // vowel matches, coda differs
  | "consonance" // coda matches, vowel differs
  | "multisyllabic" // ≥2-syllable chain, perfect-grade rail
  | "identical" // same word repeated — neutral chip, not a rhyme
  | "eye"; // looks like a rhyme, isn't — no highlight

export type RhymePosition = "end" | "internal";

export type RhymeTheme = "dark" | "light";
export type RhymePaletteId = "okabe-ito" | "tol-muted" | "mono-amber";

/** Distinct underline pattern per slot — the grayscale channel. */
export type UnderlinePattern =
  | "solid"
  | "dashed"
  | "dotted"
  | "double"
  | "wavy"
  | "dash-dot"
  | "solid-tick";

export const RHYME_PATTERNS: readonly UnderlinePattern[] = [
  "solid",
  "dashed",
  "dotted",
  "double",
  "wavy",
  "dash-dot",
  "solid-tick",
];

/** Hard cap on simultaneous colored families (§2.1). */
export const MAX_RHYME_FAMILIES = 7;
/** Default locality window, in lines (§2.1). */
export const DEFAULT_LOCALITY_WINDOW = 16;
/** A slot recycles only after its family is absent this many lines. */
export const DEFAULT_RECYCLE_ABSENT_LINES = 8;
/** Density guardrail: above this share highlighted, internal steps down. */
export const DENSITY_GUARDRAIL = 0.6;

/** WCAG floors (§2.6). Comparisons never round up. */
export const CONTRAST_FLOOR_TEXT = 4.5;
export const CONTRAST_FLOOR_NON_TEXT = 3;

/**
 * Editor backgrounds the palettes are audited against — copied from
 * design/tokens.css (graphite --vp-color-bg/surface/surface-raised,
 * paper likewise). If tokens.css changes, update here; the audit
 * test will fail until the palettes clear the floors again.
 */
export const RHYME_BACKGROUNDS: Record<
  RhymeTheme,
  { bg: string; surface: string; raised: string }
> = {
  dark: { bg: "#101114", surface: "#17181D", raised: "#1F2129" },
  light: { bg: "#ECE8DF", surface: "#FBF9F4", raised: "#FFFFFF" },
};

// ---------------------------------------------------------------------------
// Color math (sRGB, WCAG 2.x relative luminance)
// ---------------------------------------------------------------------------

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

/** Parse "#RGB" / "#RRGGBB" (case-insensitive). Throws on anything else. */
export function parseHex(hex: string): Rgb {
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) throw new Error(`not a hex color: ${hex}`);
  let body = match[1];
  if (body.length === 3) body = body.split("").map((c) => c + c).join("");
  return {
    r: parseInt(body.slice(0, 2), 16),
    g: parseInt(body.slice(2, 4), 16),
    b: parseInt(body.slice(4, 6), 16),
  };
}

export function toHex({ r, g, b }: Rgb): string {
  const part = (v: number) =>
    Math.min(255, Math.max(0, Math.round(v)))
      .toString(16)
      .padStart(2, "0")
      .toUpperCase();
  return `#${part(r)}${part(g)}${part(b)}`;
}

function linearize(channel: number): number {
  const c = channel / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** WCAG relative luminance, 0 (black) to 1 (white). */
export function relativeLuminance(hex: string): number {
  const { r, g, b } = parseHex(hex);
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

/** WCAG contrast ratio, 1 to 21. Symmetric. */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

/** True when `fg` on `bg` meets `floor` — exact, never rounded up. */
export function meetsContrast(fg: string, bg: string, floor: number): boolean {
  return contrastRatio(fg, bg) >= floor;
}

/** Blend `from` toward `to` by `fraction` (0 = from, 1 = to), sRGB space. */
export function blendHex(from: string, to: string, fraction: number): string {
  const a = parseHex(from);
  const b = parseHex(to);
  const f = Math.min(1, Math.max(0, fraction));
  return toHex({
    r: a.r + (b.r - a.r) * f,
    g: a.g + (b.g - a.g) * f,
    b: a.b + (b.b - a.b) * f,
  });
}

/**
 * Lightness-adjust `hex` (toward white on dark backgrounds, black on
 * light ones, hue preserved) until it clears `floor` against *every*
 * background in `backgrounds`. Returns the input unchanged when it
 * already clears. This is how the shipped renderings below were
 * derived from the raw Okabe–Ito / Tol bases; it is exported so a
 * future palette (or a tokens.css background change) re-derives
 * instead of hand-tuning.
 */
export function adjustForContrast(
  hex: string,
  backgrounds: readonly string[],
  floor: number = CONTRAST_FLOOR_TEXT,
): string {
  const clears = (candidate: string) =>
    backgrounds.every((bg) => contrastRatio(candidate, bg) >= floor);
  if (clears(hex)) return toHex(parseHex(hex));
  // Direction: away from the backgrounds' luminance. Mixed sets are
  // not meaningful here; the mean decides.
  const meanLum =
    backgrounds.reduce((sum, bg) => sum + relativeLuminance(bg), 0) /
    Math.max(1, backgrounds.length);
  const toward = meanLum < 0.5 ? "#FFFFFF" : "#000000";
  // Binary search the smallest blend that clears; contrast is
  // monotonic along the blend once moving away from the backgrounds.
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (clears(blendHex(hex, toward, mid))) hi = mid;
    else lo = mid;
  }
  return blendHex(hex, toward, hi);
}

/**
 * Effective color of `hex` drawn at `alpha` over `bg` (what the eye
 * actually sees for a translucent underline), and the alpha floor:
 * the smallest alpha at which that effective color still clears the
 * non-text floor. Returns 1 when even full strength cannot clear
 * (caller should treat the slot as unusable on that background).
 */
export function alphaFloorForContrast(
  hex: string,
  bg: string,
  floor: number = CONTRAST_FLOOR_NON_TEXT,
): number {
  if (contrastRatio(hex, bg) < floor) return 1;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (contrastRatio(blendHex(bg, hex, mid), bg) >= floor) hi = mid;
    else lo = mid;
  }
  return hi;
}

// ---------------------------------------------------------------------------
// Palettes
// ---------------------------------------------------------------------------

export interface RhymeSlot {
  /** 0-based slot; slot 0 is the amber anchor / dominant family. */
  index: number;
  /** Human name for legend/Why ("orange", "blue", …). Never color-only UI. */
  name: string;
  /** Canonical published base color (Okabe–Ito / Tol), before adjustment. */
  base: string;
  /** Shipped rendering for this theme — clears 4.5:1 on all theme surfaces. */
  hex: string;
  pattern: UnderlinePattern;
}

export interface RhymePalette {
  id: RhymePaletteId;
  label: string;
  dark: readonly RhymeSlot[];
  light: readonly RhymeSlot[];
}

function slots(
  defs: readonly { name: string; base: string; dark: string; light: string }[],
): Pick<RhymePalette, "dark" | "light"> {
  return {
    dark: defs.map((d, index) => ({
      index,
      name: d.name,
      base: d.base,
      hex: d.dark,
      pattern: RHYME_PATTERNS[index],
    })),
    light: defs.map((d, index) => ({
      index,
      name: d.name,
      base: d.base,
      hex: d.light,
      pattern: RHYME_PATTERNS[index],
    })),
  };
}

/**
 * Okabe–Ito, reordered orange/blue first (§2.2), then sky blue,
 * bluish green, vermillion, reddish purple, yellow. Dark rendering:
 * blue and vermillion lightened (raw blue is ~3.5:1 on graphite).
 * Light rendering: every slot darkened to clear 4.5:1 on paper bg
 * (raw yellow is ~1.2:1 there); hue preserved, so yellow reads as a
 * deep olive-gold on paper — pattern+letter carry it the rest.
 */
export const OKABE_ITO: RhymePalette = {
  id: "okabe-ito",
  label: "Okabe–Ito",
  ...slots([
    { name: "orange", base: "#E69F00", dark: "#E69F00", light: "#8A5F00" },
    { name: "blue", base: "#0072B2", dark: "#3992C3", light: "#006CA9" },
    { name: "sky blue", base: "#56B4E9", dark: "#56B4E9", light: "#346D8D" },
    { name: "bluish green", base: "#009E73", dark: "#009E73", light: "#007656" },
    { name: "vermillion", base: "#D55E00", dark: "#D86B14", light: "#AA4B00" },
    { name: "reddish purple", base: "#CC79A7", dark: "#CC79A7", light: "#8F5575" },
    { name: "yellow", base: "#F0E442", dark: "#F0E442", light: "#6E691E" },
  ]),
};

/** Tol Muted (§2.2 softer alternative), same adjustment treatment. */
export const TOL_MUTED: RhymePalette = {
  id: "tol-muted",
  label: "Tol Muted",
  ...slots([
    { name: "rose", base: "#CC6677", dark: "#CE6B7C", light: "#9E4F5C" },
    { name: "indigo", base: "#332288", dark: "#8C82BC", light: "#332288" },
    { name: "sand", base: "#DDCC77", dark: "#DDCC77", light: "#70673C" },
    { name: "green", base: "#117733", dark: "#4D9966", light: "#117733" },
    { name: "cyan", base: "#88CCEE", dark: "#88CCEE", light: "#486C7E" },
    { name: "wine", base: "#882255", dark: "#B67796", light: "#882255" },
    { name: "teal", base: "#44AA99", dark: "#44AA99", light: "#2E7267" },
  ]),
};

/**
 * Mono-amber: one amber for every family; pattern+letter do all the
 * distinguishing. Print/export fallback and patterns-only mode (§2.2).
 * Amber values match the theme accent family (tokens.css accent,
 * darkened on paper to clear the text floor on paper bg).
 */
export const MONO_AMBER: RhymePalette = {
  id: "mono-amber",
  label: "Mono-amber",
  ...slots(
    RHYME_PATTERNS.map((_, i) => ({
      name: `amber ${i + 1}`,
      base: "#E69F00",
      dark: "#E8B34B",
      light: "#855C0C",
    })),
  ),
};

export const RHYME_PALETTES: Record<RhymePaletteId, RhymePalette> = {
  "okabe-ito": OKABE_ITO,
  "tol-muted": TOL_MUTED,
  "mono-amber": MONO_AMBER,
};

export function paletteSlots(
  palette: RhymePaletteId | RhymePalette,
  theme: RhymeTheme,
): readonly RhymeSlot[] {
  const resolved = typeof palette === "string" ? RHYME_PALETTES[palette] : palette;
  return theme === "dark" ? resolved.dark : resolved.light;
}

/** CSS custom properties for the integrator: --vp-rhyme-0..6 + patterns. */
export function rhymeCssVariables(
  palette: RhymePaletteId | RhymePalette,
  theme: RhymeTheme,
): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const slot of paletteSlots(palette, theme)) {
    vars[`--vp-rhyme-${slot.index}`] = slot.hex;
    vars[`--vp-rhyme-pattern-${slot.index}`] = slot.pattern;
  }
  return vars;
}

export interface SlotContrastAudit {
  slot: number;
  name: string;
  hex: string;
  /** Ratio against each theme surface. */
  ratios: { bg: number; surface: number; raised: number };
  /** Worst surface — the number that must clear the floor. */
  minRatio: number;
  passesText: boolean;
  passesNonText: boolean;
}

/** Numeric per-slot audit (§2.6). No rounding: pass means ratio >= floor. */
export function auditPalette(
  palette: RhymePaletteId | RhymePalette,
  theme: RhymeTheme,
): SlotContrastAudit[] {
  const bgs = RHYME_BACKGROUNDS[theme];
  return paletteSlots(palette, theme).map((slot) => {
    const ratios = {
      bg: contrastRatio(slot.hex, bgs.bg),
      surface: contrastRatio(slot.hex, bgs.surface),
      raised: contrastRatio(slot.hex, bgs.raised),
    };
    const minRatio = Math.min(ratios.bg, ratios.surface, ratios.raised);
    return {
      slot: slot.index,
      name: slot.name,
      hex: slot.hex,
      ratios,
      minRatio,
      passesText: minRatio >= CONTRAST_FLOOR_TEXT,
      passesNonText: minRatio >= CONTRAST_FLOOR_NON_TEXT,
    };
  });
}

// ---------------------------------------------------------------------------
// Spans in, styles out
// ---------------------------------------------------------------------------

/**
 * One analyzer span (B1 output shape, rendering-relevant subset).
 * Char offsets are within the line's text. `familyId` is the
 * analyzer's stable family identity (phonetic tail key or group id);
 * null/absent = unmatched. `wordStart/wordEnd` bound the whole word
 * so tail-only clamping can prove it never paints the whole word
 * unless the tail genuinely is the whole word.
 */
export interface RhymeSpanInput {
  line: number;
  startChar: number;
  endChar: number;
  wordStart?: number;
  wordEnd?: number;
  /** Vowel-letter sub-range inside the tail (assonance rendering). */
  vowelStart?: number;
  vowelEnd?: number;
  /** Coda-letter sub-range inside the tail (consonance rendering). */
  codaStart?: number;
  codaEnd?: number;
  /** True when the syllable split is confident enough for sub-ranges. */
  syllableConfident?: boolean;
  familyId?: string | number | null;
  kind: RhymeMatchKind;
  position?: RhymePosition;
  /** Analyzer strength 0–1; scales intensity within the kind band. */
  strength?: number;
  /** Syllables this span covers (multi chains ≥2). Default 1. */
  syllables?: number;
  /** Syllable indexes covered, for overlap-safe density counting. */
  syllableIndexes?: readonly number[];
  chainId?: string | number | null;
  /** Estimated pronunciation (OOV) — rendered, but flagged (§4.16). */
  estimated?: boolean;
  /** The word text, for legend examples. */
  word?: string;
}

export interface TailRange {
  startChar: number;
  endChar: number;
  /** "tail" | "vowel" | "coda" | "chip" (identical) — what got painted. */
  painted: "tail" | "vowel" | "coda" | "chip";
}

/**
 * Tail-only range for a span (§2.1, §2.3):
 *  - eye rhyme → null (no highlight, ever);
 *  - identical → the word range as a neutral chip (or the tail when
 *    no word range was supplied);
 *  - assonance → vowel letters only, when the syllable split is
 *    confident and a vowel range was supplied; otherwise the tail;
 *  - consonance → coda letters only, same confidence rule;
 *  - everything else → the tail, clamped inside the word range when
 *    one is supplied (a buggy analyzer span can never paint past
 *    the word, and a tail that starts before the word is pulled in).
 * Returns null for empty/inverted ranges.
 */
export function tailRangeFor(span: RhymeSpanInput): TailRange | null {
  if (span.kind === "eye") return null;
  const wordStart = span.wordStart ?? span.startChar;
  const wordEnd = span.wordEnd ?? span.endChar;
  if (span.kind === "identical") {
    return wordEnd > wordStart
      ? { startChar: wordStart, endChar: wordEnd, painted: "chip" }
      : null;
  }
  let start = Math.max(span.startChar, wordStart);
  let end = Math.min(span.endChar, wordEnd);
  let painted: TailRange["painted"] = "tail";
  if (span.syllableConfident) {
    if (
      span.kind === "assonance" &&
      span.vowelStart !== undefined &&
      span.vowelEnd !== undefined &&
      span.vowelEnd > span.vowelStart
    ) {
      start = Math.max(span.vowelStart, start);
      end = Math.min(span.vowelEnd, end);
      painted = "vowel";
    } else if (
      span.kind === "consonance" &&
      span.codaStart !== undefined &&
      span.codaEnd !== undefined &&
      span.codaEnd > span.codaStart
    ) {
      start = Math.max(span.codaStart, start);
      end = Math.min(span.codaEnd, end);
      painted = "coda";
    }
  }
  return end > start ? { startChar: start, endChar: end, painted } : null;
}

/** Base intensity per kind (§2.3). Identical/eye are not rhymes: 0. */
export const KIND_INTENSITY: Record<RhymeMatchKind, number> = {
  perfect: 1,
  multisyllabic: 1,
  near: 0.75,
  slant: 0.65,
  assonance: 0.55,
  consonance: 0.55,
  identical: 0,
  eye: 0,
};

/** Density weight per kind (B3: slant = 0.5; identical/eye never count). */
export function densityWeight(kind: RhymeMatchKind): number {
  switch (kind) {
    case "perfect":
    case "multisyllabic":
    case "near":
      return 1;
    case "slant":
    case "assonance":
    case "consonance":
      return 0.5;
    case "identical":
    case "eye":
      return 0;
  }
}

export interface SpanStyleOptions {
  palette?: RhymePaletteId | RhymePalette;
  theme?: RhymeTheme;
  /** Background the underline sits on; defaults to the theme bg. */
  background?: string;
  /** Optional alpha tint behind the tail, 0.12–0.18 (§2.2). 0 = off. */
  tintAlpha?: number;
  /** Density guardrail already tripped for this line (see lineDensity). */
  guardrailSteppedDown?: boolean;
}

export interface SpanStyle {
  visible: boolean;
  /** Slot hex at full strength; null when dimmed/neutral/invisible. */
  color: string | null;
  /** Effective underline alpha after kind/internal/guardrail + floor. */
  alpha: number;
  /** What the eye sees: color blended at alpha over the background. */
  effectiveColor: string | null;
  pattern: UnderlinePattern | null;
  /** Scheme letter — always present for a family, even when dimmed. */
  letter: string | null;
  /** Underline weight in dp: end 2, internal one step lighter (§2.4). */
  weightDp: number;
  tintAlpha: number;
  /** Neutral chip (identical word) instead of a colored underline. */
  chip: boolean;
  estimated: boolean;
}

/**
 * Resolve one span + its family assignment to a render style.
 * Assonance forces a dotted underline (§2.3) — the letter still
 * distinguishes two dotted families, which is exactly why the letter
 * channel exists. Internal rhyme is one weight lighter and slightly
 * lower intensity; a tripped density guardrail steps internal
 * highlights down one more level. Alpha is floored at the 3:1
 * effective-contrast minimum (see header).
 */
export function resolveSpanStyle(
  span: RhymeSpanInput,
  assignment: FamilyAssignment | null,
  options: SpanStyleOptions = {},
): SpanStyle {
  const theme = options.theme ?? "dark";
  const background = options.background ?? RHYME_BACKGROUNDS[theme].bg;
  const base: SpanStyle = {
    visible: false,
    color: null,
    alpha: 0,
    effectiveColor: null,
    pattern: null,
    letter: assignment?.letter ?? null,
    weightDp: 0,
    tintAlpha: 0,
    chip: false,
    estimated: span.estimated ?? false,
  };
  if (span.kind === "eye" || tailRangeFor(span) === null) return base;
  if (span.kind === "identical") {
    return { ...base, visible: true, chip: true, letter: null };
  }
  if (!assignment) return base;

  const internal = (span.position ?? "end") === "internal";
  let intensity = KIND_INTENSITY[span.kind];
  if (span.strength !== undefined) {
    // Strength scales within the kind band, never across bands:
    // a weak perfect (0.85) still outranks a strong near (0.75).
    const s = Math.min(1, Math.max(0, span.strength));
    intensity = intensity * (0.85 + 0.15 * s);
  }
  if (internal) intensity *= 0.9;
  if (internal && options.guardrailSteppedDown) intensity *= 0.75;

  const pattern: UnderlinePattern =
    span.kind === "assonance" ? "dotted" : assignment.pattern;
  const weightDp = internal ? 1.5 : 2;

  if (assignment.slot === null) {
    // Dimmed past the 7-family cap: neutral, letter+pattern kept so
    // grayscale reconstruction still works (§2.1).
    return {
      ...base,
      visible: true,
      pattern,
      weightDp,
      alpha: intensity,
    };
  }
  const slot = paletteSlots(options.palette ?? "okabe-ito", theme)[assignment.slot];
  const alpha = Math.max(
    Math.min(1, intensity),
    alphaFloorForContrast(slot.hex, background),
  );
  const tintAlpha =
    options.tintAlpha === undefined
      ? 0
      : Math.min(0.18, Math.max(0, options.tintAlpha));
  return {
    ...base,
    visible: true,
    color: slot.hex,
    alpha,
    effectiveColor: blendHex(background, slot.hex, alpha),
    pattern,
    weightDp,
    tintAlpha: tintAlpha > 0 && tintAlpha < 0.12 ? 0.12 : tintAlpha,
  };
}

// ---------------------------------------------------------------------------
// Family assignment — stable across edits
// ---------------------------------------------------------------------------

export interface FamilyAssignment {
  familyId: string;
  /** Palette slot 0–6, or null when dimmed past the cap (neutral). */
  slot: number | null;
  /** Scheme letter, unique within the section, kept even when dimmed. */
  letter: string;
  pattern: UnderlinePattern;
  firstLine: number;
  lastLine: number;
  /** End-position occurrences (scheme/dominance counting). */
  endCount: number;
  /** All occurrences including internal. */
  totalCount: number;
  dominant: boolean;
  dimmed: boolean;
}

export interface AssignOptions {
  /** Locality window in lines (default 16). */
  windowLines?: number;
  /** Absence (lines) before a slot may recycle (default 8). */
  recycleAbsentLines?: number;
  /** Simultaneous colored families (default 7, max 7). */
  maxFamilies?: number;
  /**
   * Previous assignment for this section. Surviving families keep
   * their slot and letter exactly — this is the stability contract.
   * New families take free slots / fresh letters; letters of
   * vanished families are never reused within the section.
   */
  previous?: readonly FamilyAssignment[];
  /**
   * Pin the dominant family to slot 0 on a *fresh* assignment
   * (default true). With `previous`, stability wins over re-pinning:
   * a dominant-family change mid-edit must not recolor the section;
   * re-pin happens on the next fresh (idle/section) assignment.
   */
  pinDominant?: boolean;
  /**
   * Letters carried from earlier sections (continuous scheme, §2.5):
   * familyId -> letter, plus every letter already used. Unlike
   * `previous`, this carries no slot claim — colors stay local.
   */
  previousLetters?: Readonly<Record<string, string>>;
}

/** A, B, …, Z, AA, AB, … (spreadsheet-style, unbounded). */
export function schemeLetter(index: number): string {
  if (!Number.isInteger(index) || index < 0) {
    throw new Error(`scheme letter index must be a non-negative integer: ${index}`);
  }
  let n = index;
  let letter = "";
  do {
    letter = String.fromCharCode(65 + (n % 26)) + letter;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return letter;
}

function familyKey(id: string | number): string {
  return String(id);
}

interface FamilyStats {
  familyId: string;
  firstLine: number;
  lastLine: number;
  endCount: number;
  totalCount: number;
  /** First-appearance order (line, then char) — deterministic tiebreak. */
  order: number;
}

function collectFamilies(spans: readonly RhymeSpanInput[]): FamilyStats[] {
  const byId = new Map<string, FamilyStats>();
  const sorted = [...spans]
    .filter(
      (s) =>
        s.familyId !== null &&
        s.familyId !== undefined &&
        s.kind !== "identical" &&
        s.kind !== "eye",
    )
    .sort((a, b) => a.line - b.line || a.startChar - b.startChar);
  for (const span of sorted) {
    const id = familyKey(span.familyId as string | number);
    let stats = byId.get(id);
    if (!stats) {
      stats = {
        familyId: id,
        firstLine: span.line,
        lastLine: span.line,
        endCount: 0,
        totalCount: 0,
        order: byId.size,
      };
      byId.set(id, stats);
    }
    stats.lastLine = Math.max(stats.lastLine, span.line);
    stats.totalCount += 1;
    if ((span.position ?? "end") === "end") stats.endCount += 1;
  }
  return [...byId.values()].sort((a, b) => a.order - b.order);
}

/** Dominant = most end occurrences; ties break by first appearance. */
export function dominantFamilyId(spans: readonly RhymeSpanInput[]): string | null {
  const families = collectFamilies(spans);
  if (families.length === 0) return null;
  return [...families].sort(
    (a, b) => b.endCount - a.endCount || b.totalCount - a.totalCount || a.order - b.order,
  )[0].familyId;
}

/**
 * Assign palette slots + scheme letters to the families in one
 * section's spans.
 *
 * Fresh assignment: letters in first-appearance order; dominant
 * family pinned to slot 0, remaining families take slots in
 * first-appearance order. When more than `maxFamilies` families are
 * simultaneously active inside the locality window, the oldest
 * inactive ones dim to neutral (slot null, letter+pattern kept);
 * a slot only recycles to a new family once its previous family has
 * been absent ≥ `recycleAbsentLines` lines before the new family's
 * first line, so two families a reader can see together never share
 * a color+pattern.
 *
 * With `previous`: surviving families keep slot+letter verbatim
 * (even if the dominant family changed — stability beats re-pinning
 * mid-edit), vanished families free their slot only under the same
 * recycle rule measured from their last line, and new families get
 * the lowest free slot + a never-before-used letter.
 */
export function assignFamilies(
  spans: readonly RhymeSpanInput[],
  options: AssignOptions = {},
): FamilyAssignment[] {
  const windowLines = options.windowLines ?? DEFAULT_LOCALITY_WINDOW;
  // A slot recycles once its holder has been absent the recycle
  // threshold, or once it falls outside the locality window —
  // whichever comes first. Defaults (window 16, absence 8) make the
  // absence rule binding, per §2.1.
  const recycleAbsent = Math.min(
    options.recycleAbsentLines ?? DEFAULT_RECYCLE_ABSENT_LINES,
    windowLines,
  );
  const maxFamilies = Math.min(
    MAX_RHYME_FAMILIES,
    Math.max(1, options.maxFamilies ?? MAX_RHYME_FAMILIES),
  );
  const families = collectFamilies(spans);
  if (families.length === 0) return [];
  const dominantId = dominantFamilyId(spans);
  const previous = new Map((options.previous ?? []).map((p) => [p.familyId, p]));

  // Letters: previous letters are kept; fresh letters continue after
  // the highest index ever used in this section (never reused).
  const usedLetters = new Set([
    ...[...previous.values()].map((p) => p.letter),
    ...Object.values(options.previousLetters ?? {}),
  ]);
  let nextLetterIndex = 0;
  const freshLetter = (): string => {
    while (usedLetters.has(schemeLetter(nextLetterIndex))) nextLetterIndex++;
    const letter = schemeLetter(nextLetterIndex);
    usedLetters.add(letter);
    nextLetterIndex++;
    return letter;
  };
  const letters = new Map<string, string>();
  for (const family of families) {
    letters.set(
      family.familyId,
      previous.get(family.familyId)?.letter ??
        options.previousLetters?.[family.familyId] ??
        freshLetter(),
    );
  }

  // Slot occupancy timeline: slot -> last line its holder was seen.
  // Seeded from previous assignments (including vanished families,
  // whose slots stay reserved until the recycle absence elapses).
  const slotLastLine = new Array<number>(maxFamilies).fill(-Infinity);
  const slotHolder = new Array<string | null>(maxFamilies).fill(null);
  for (const prev of previous.values()) {
    if (prev.slot !== null && prev.slot < maxFamilies) {
      slotLastLine[prev.slot] = Math.max(slotLastLine[prev.slot], prev.lastLine);
      slotHolder[prev.slot] = prev.familyId;
    }
  }

  const slotsByFamily = new Map<string, number | null>();

  // 1. Survivors keep their slot verbatim.
  for (const family of families) {
    const prev = previous.get(family.familyId);
    if (prev) {
      slotsByFamily.set(
        family.familyId,
        prev.slot !== null && prev.slot < maxFamilies ? prev.slot : null,
      );
      if (prev.slot !== null && prev.slot < maxFamilies) {
        slotLastLine[prev.slot] = Math.max(slotLastLine[prev.slot], family.lastLine);
        slotHolder[prev.slot] = family.familyId;
      }
    }
  }

  // 2. New families in first-appearance order, dominant first on a
  //    fresh assignment so it lands on slot 0 (amber anchor).
  const fresh = families.filter((f) => !previous.has(f.familyId));
  const pinDominant = (options.pinDominant ?? true) && previous.size === 0;
  const freshOrder = pinDominant
    ? [...fresh].sort((a, b) =>
        a.familyId === dominantId ? -1 : b.familyId === dominantId ? 1 : a.order - b.order,
      )
    : fresh;

  // Holder lookup by id: a linear families.find per slot probe made
  // assignment O(families^2) — ~2.9s at 10k distinct families
  // (tests/perf-overnight.test.ts). The map keeps it linear.
  const familyById = new Map(families.map((f) => [f.familyId, f]));

  for (const family of freshOrder) {
    let chosen: number | null = null;
    // Lowest free slot, or recyclable: the holder's *last* occurrence
    // is at least `recycleAbsent` lines before this family starts,
    // so the two are never visible together (§2.1). A holder that
    // reappears later has lastLine in the future and never recycles.
    // When every slot is held by a still-active family, the new
    // family dims to neutral (letter+pattern kept) instead of
    // stealing a visible color — the 7-family cap.
    for (let slot = 0; slot < maxFamilies; slot++) {
      const holder = slotHolder[slot];
      if (holder === null) {
        chosen = slot;
        break;
      }
      const holderStats = familyById.get(holder);
      const holderLast = holderStats ? holderStats.lastLine : slotLastLine[slot];
      if (family.firstLine - holderLast >= recycleAbsent) {
        chosen = slot;
        break;
      }
    }
    slotsByFamily.set(family.familyId, chosen);
    if (chosen !== null) {
      slotHolder[chosen] = family.familyId;
      slotLastLine[chosen] = family.lastLine;
    }
  }

  return families.map((family) => {
    const slot = slotsByFamily.get(family.familyId) ?? null;
    const letter = letters.get(family.familyId) as string;
    // Pattern follows the slot; dimmed families keep a pattern from
    // their letter index so grayscale still distinguishes them.
    const pattern =
      slot !== null
        ? RHYME_PATTERNS[slot]
        : (previous.get(family.familyId)?.pattern ??
          RHYME_PATTERNS[letterIndexOf(letter) % RHYME_PATTERNS.length]);
    return {
      familyId: family.familyId,
      slot,
      letter,
      pattern,
      firstLine: family.firstLine,
      lastLine: family.lastLine,
      endCount: family.endCount,
      totalCount: family.totalCount,
      dominant: family.familyId === dominantId,
      dimmed: slot === null,
    };
  });
}

function letterIndexOf(letter: string): number {
  let index = 0;
  for (const ch of letter) index = index * 26 + (ch.charCodeAt(0) - 64);
  return index - 1;
}

// ---------------------------------------------------------------------------
// Scheme letters / detection (ABAB etc.)
// ---------------------------------------------------------------------------

export interface SchemeResult {
  /** Letter per line; "–" for unmatched (ABCB must stay visible, §2.5). */
  letters: string[];
  /** Compact scheme, e.g. "ABAB". Unmatched lines are "–". */
  scheme: string;
  /** Scheme grouped in 4s for the section chip, e.g. "ABAB CDCD". */
  grouped: string;
  familyCount: number;
  /** Lines whose end word rhymes with at least one other line. */
  rhymedLines: number;
  /** Recognized form name, or null when no known pattern matches. */
  form: string | null;
}

/**
 * Scheme for one section from its end-rhyme spans. Letters come from
 * the family assignment when supplied (stable across edits);
 * otherwise first-appearance order. `lineCount` pads trailing
 * unmatched lines so the gutter always has one cell per line.
 */
export function detectScheme(
  spans: readonly RhymeSpanInput[],
  options: {
    assignments?: readonly FamilyAssignment[];
    lineCount?: number;
  } = {},
): SchemeResult {
  const assignments = options.assignments ?? assignFamilies(spans);
  const letterByFamily = new Map(assignments.map((a) => [a.familyId, a.letter]));
  const endByLine = new Map<number, string>();
  const endStrength = new Map<number, number>();
  let maxLine = -1;
  for (const span of spans) {
    maxLine = Math.max(maxLine, span.line);
    if (
      (span.position ?? "end") === "end" &&
      span.familyId !== null &&
      span.familyId !== undefined &&
      span.kind !== "identical" &&
      span.kind !== "eye"
    ) {
      // Strongest end span wins if a line somehow carries two.
      const existing = endStrength.get(span.line) ?? -1;
      const strength = span.strength ?? KIND_INTENSITY[span.kind];
      if (strength > existing) {
        endStrength.set(span.line, strength);
        endByLine.set(span.line, familyKey(span.familyId));
      }
    }
  }
  const lineCount = options.lineCount ?? maxLine + 1;
  const letters: string[] = [];
  for (let line = 0; line < lineCount; line++) {
    const familyId = endByLine.get(line);
    letters.push(familyId ? (letterByFamily.get(familyId) ?? "–") : "–");
  }
  const scheme = letters.join("");
  const grouped = (scheme.match(/.{1,4}/g) ?? []).join(" ");
  const counts = new Map<string, number>();
  for (const letter of letters) {
    if (letter !== "–") counts.set(letter, (counts.get(letter) ?? 0) + 1);
  }
  const rhymedLines = letters.filter(
    (letter) => letter !== "–" && (counts.get(letter) ?? 0) > 1,
  ).length;
  return {
    letters,
    scheme,
    grouped,
    familyCount: assignments.length,
    rhymedLines,
    form: classifyScheme(letters),
  };
}

/**
 * Recognize common schemes from per-line letters. Pattern matching is
 * structural (letters normalized by first appearance), so "CDCD"
 * classifies as alternating rhyme exactly like "ABAB". Unmatched
 * "–" lines break strict forms except ABCB-style (odd lines free).
 */
export function classifyScheme(letters: readonly string[]): string | null {
  const matched = letters.filter((l) => l !== "–");
  if (matched.length < 2) return null;
  // Normalize: A = first distinct letter, B = second, …
  const rename = new Map<string, string>();
  const normalized = letters
    .map((letter) => {
      if (letter === "–") return "–";
      if (!rename.has(letter)) rename.set(letter, schemeLetter(rename.size));
      return rename.get(letter) as string;
    })
    .join("");
  if (/^(.)\1+$/.test(normalized)) return "monorhyme";
  if (normalized === "ABAB") return "alternating rhyme (ABAB)";
  if (normalized === "AABB") return "couplet rhyme (AABB)";
  if (normalized === "ABBA") return "enclosed rhyme (ABBA)";
  if (normalized === "ABCB") return "ballad rhyme (ABCB)";
  if (normalized === "AABBA") return "limerick rhyme (AABBA)";
  if (normalized === "ABABCC") return "Venus and Adonis stanza (ABABCC)";
  if (normalized === "ABABBCC") return "rhyme royal (ABABBCC)";
  if (normalized === "ABABABCC") return "ottava rima (ABABABCC)";
  if (normalized === "ABABCDCDEFEFGG") return "Shakespearean sonnet";
  if (normalized === "ABBAABBACDECDE" || normalized === "ABBAABBACDCDCD") {
    return "Petrarchan sonnet";
  }
  // Terza rima: ABA BCB CDC … (chain: middle of each tercet seeds next).
  if (
    normalized.length >= 6 &&
    normalized.length % 3 === 0 &&
    !normalized.includes("–")
  ) {
    let terza = true;
    for (let i = 0; i < normalized.length; i += 3) {
      if (normalized[i] !== normalized[i + 2]) terza = false;
      if (i + 3 < normalized.length && normalized[i + 1] !== normalized[i + 3]) {
        terza = false;
      }
    }
    if (terza) return "terza rima";
  }
  // Repeated couplet / alternating blocks of 4.
  if (/^(AABB)+$/.test(normalized)) return "couplets (AABB)";
  if (/^(ABAB)+$/.test(normalized)) return "alternating rhyme (ABAB)";
  if (/^(ABBA)+$/.test(normalized)) return "enclosed rhyme (ABBA)";
  return null;
}

/**
 * Letters across sections: reset per section by default (§2.5);
 * `continuous: true` keeps one letter sequence across the song
 * (sonnet/poem setting) by feeding each section's assignment in as
 * the next section's `previous` letter source. Slot stability is
 * per-section either way — colors are local, letters may be global.
 */
export function assignAcrossSections(
  sections: readonly (readonly RhymeSpanInput[])[],
  options: AssignOptions & { continuous?: boolean } = {},
): FamilyAssignment[][] {
  const results: FamilyAssignment[][] = [];
  const carriedLetters: Record<string, string> = {};
  for (const spans of sections) {
    const assignment = assignFamilies(spans, {
      ...options,
      previous: options.continuous ? undefined : options.previous,
      previousLetters: options.continuous ? { ...carriedLetters } : undefined,
    });
    results.push(assignment);
    if (options.continuous) {
      for (const a of assignment) carriedLetters[a.familyId] = a.letter;
    }
  }
  return results;
}

// ---------------------------------------------------------------------------
// Density heatmap (B3)
// ---------------------------------------------------------------------------

export interface LineDensity {
  line: number;
  totalSyllables: number;
  /** Weighted rhyming syllables (slant = 0.5), overlap-safe. */
  rhymingSyllables: number;
  /** rhyming ÷ total, 0–1. 0 when the line has no syllables. */
  density: number;
  /** 5 discrete steps: 0 = none … 4 = saturated. */
  step: 0 | 1 | 2 | 3 | 4;
  /** Cell size scale encoding the step alongside color (§2.5). */
  cellScale: number;
  /** >60% of syllables highlighted → internal highlights step down. */
  guardrailTripped: boolean;
}

/** Step thresholds: (0, .2, .4, .6, .8] boundaries, 0 stays 0. */
export function densityStep(density: number): 0 | 1 | 2 | 3 | 4 {
  if (density <= 0) return 0;
  if (density <= 0.2) return 1;
  if (density <= 0.4) return 2;
  if (density <= 0.6) return 3;
  return 4;
}

export const HEAT_CELL_SCALES: readonly number[] = [0.4, 0.55, 0.7, 0.85, 1];

/**
 * Per-line density from spans + syllable totals. Overlap-safe: when
 * spans carry `syllableIndexes`, each syllable counts once at its
 * strongest weight (overlapping chains never double-count, §2.4);
 * without indexes, weighted syllable counts sum and clamp to total.
 */
export function lineDensity(
  line: number,
  totalSyllables: number,
  spans: readonly RhymeSpanInput[],
): LineDensity {
  const lineSpans = spans.filter((s) => s.line === line);
  let rhyming = 0;
  const indexed = lineSpans.filter((s) => s.syllableIndexes?.length);
  if (indexed.length > 0) {
    const perSyllable = new Map<number, number>();
    for (const span of indexed) {
      const weight = densityWeight(span.kind);
      for (const index of span.syllableIndexes as readonly number[]) {
        perSyllable.set(index, Math.max(perSyllable.get(index) ?? 0, weight));
      }
    }
    rhyming = [...perSyllable.values()].reduce((a, b) => a + b, 0);
    // Unindexed spans on the same line still count, clamped below.
    rhyming += lineSpans
      .filter((s) => !s.syllableIndexes?.length)
      .reduce((sum, s) => sum + densityWeight(s.kind) * (s.syllables ?? 1), 0);
  } else {
    rhyming = lineSpans.reduce(
      (sum, s) => sum + densityWeight(s.kind) * (s.syllables ?? 1),
      0,
    );
  }
  rhyming = Math.min(rhyming, Math.max(0, totalSyllables));
  const density = totalSyllables > 0 ? rhyming / totalSyllables : 0;
  const step = densityStep(density);
  return {
    line,
    totalSyllables,
    rhymingSyllables: rhyming,
    density,
    step,
    cellScale: HEAT_CELL_SCALES[step],
    guardrailTripped: density > DENSITY_GUARDRAIL,
  };
}

/** Heatmap for a whole section; `syllableTotals[line]` per line. */
export function densityHeatmap(
  syllableTotals: readonly number[],
  spans: readonly RhymeSpanInput[],
): LineDensity[] {
  return syllableTotals.map((total, line) => lineDensity(line, total, spans));
}

export type HeatRampId = "amber" | "cividis";

/**
 * Sequential ramps, step 0 = neutral (null: render the empty gutter
 * cell, not a color). Non-zero steps clear 3:1 on every surface of
 * their theme and are luminance-monotonic, so the ramp survives
 * grayscale and color-vision deficiency; cell size encodes the step
 * a second time. Cividis-style = blue → grey → yellow progression.
 */
export const HEAT_RAMPS: Record<
  HeatRampId,
  Record<RhymeTheme, readonly (string | null)[]>
> = {
  amber: {
    dark: [null, "#A87414", "#C98F1D", "#E8B34B", "#F7D488"],
    light: [null, "#A87B1E", "#8F6714", "#6E4E0A", "#4A3405"],
  },
  cividis: {
    dark: [null, "#546E8A", "#7E8F8A", "#B0AC7E", "#E3D68F"],
    light: [null, "#5F7488", "#5E6E62", "#6B6216", "#3E3600"],
  },
};

export function heatColor(
  step: number,
  theme: RhymeTheme,
  ramp: HeatRampId = "amber",
): string | null {
  const clamped = Math.min(4, Math.max(0, Math.trunc(step)));
  return HEAT_RAMPS[ramp][theme][clamped];
}

// ---------------------------------------------------------------------------
// Legend (B3) — examples always from the writer's own text
// ---------------------------------------------------------------------------

export interface LegendEntry {
  familyId: string;
  letter: string;
  slot: number | null;
  pattern: UnderlinePattern;
  /** Slot hex for the theme, null when dimmed (neutral swatch). */
  color: string | null;
  /** Distinct example words from the document, first-appearance order. */
  examples: string[];
  kindCounts: Partial<Record<RhymeMatchKind, number>>;
  totalCount: number;
  dominant: boolean;
  dimmed: boolean;
  /** "A — night/light/flight — perfect ×3" (B3 legend row). */
  label: string;
}

export function buildLegend(
  spans: readonly RhymeSpanInput[],
  assignments: readonly FamilyAssignment[],
  options: { palette?: RhymePaletteId | RhymePalette; theme?: RhymeTheme } = {},
): LegendEntry[] {
  const theme = options.theme ?? "dark";
  const slots = paletteSlots(options.palette ?? "okabe-ito", theme);
  return assignments.map((assignment) => {
    const familySpans = spans
      .filter(
        (s) =>
          s.familyId !== null &&
          s.familyId !== undefined &&
          familyKey(s.familyId) === assignment.familyId &&
          s.kind !== "identical" &&
          s.kind !== "eye",
      )
      .sort((a, b) => a.line - b.line || a.startChar - b.startChar);
    const examples: string[] = [];
    const kindCounts: Partial<Record<RhymeMatchKind, number>> = {};
    for (const span of familySpans) {
      kindCounts[span.kind] = (kindCounts[span.kind] ?? 0) + 1;
      if (span.word && !examples.includes(span.word)) examples.push(span.word);
    }
    const kindSummary = (Object.entries(kindCounts) as [RhymeMatchKind, number][])
      .sort((a, b) => b[1] - a[1])
      .map(([kind, count]) => `${kind} ×${count}`)
      .join(", ");
    const label =
      examples.length > 0
        ? `${assignment.letter} — ${examples.slice(0, 4).join("/")} — ${kindSummary}`
        : `${assignment.letter} — ${kindSummary}`;
    return {
      familyId: assignment.familyId,
      letter: assignment.letter,
      slot: assignment.slot,
      pattern: assignment.pattern,
      color: assignment.slot === null ? null : slots[assignment.slot].hex,
      examples,
      kindCounts,
      totalCount: familySpans.length,
      dominant: assignment.dominant,
      dimmed: assignment.dimmed,
      label,
    };
  });
}

/** Section chip text: "AABB · 4 families · 2 multis" (B3). */
export function schemeChip(
  spans: readonly RhymeSpanInput[],
  assignments?: readonly FamilyAssignment[],
): string {
  const scheme = detectScheme(spans, { assignments });
  const multis = new Set(
    spans
      .filter((s) => s.kind === "multisyllabic" || (s.syllables ?? 1) >= 2)
      .map((s) => (s.chainId != null ? `chain:${s.chainId}` : `line:${s.line}`)),
  ).size;
  const parts = [scheme.grouped || "–"];
  parts.push(
    `${scheme.familyCount} ${scheme.familyCount === 1 ? "family" : "families"}`,
  );
  if (multis > 0) parts.push(`${multis} ${multis === 1 ? "multi" : "multis"}`);
  return parts.join(" · ");
}
