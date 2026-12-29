/**
 * VersoPad calm-weight motion (identity build LANE 1, BUILD-PAPER §6).
 *
 * Paper and card have weight; they settle, they don't bounce around.
 * Two spring families, per the Material 3 law the paper adopts:
 *  - spatial (position/size/sheet travel): may overshoot a hair,
 *    and only when a gesture supplied the velocity (`settle`);
 *  - effects (opacity/colour/ink): critically damped, never
 *    overshoots, <= 200ms. Ink doesn't bounce.
 *
 * The solver itself already exists in src/design/motion.ts (dt-clamped,
 * velocity-continuous retarget) and is re-exported here unchanged —
 * this module adds the pad token table, CSS `linear()` spring curves
 * sampled from the analytic step response (compositor-run, no
 * per-frame JS for standard transitions), and sheet detent physics
 * (peek/dock/full, velocity-aware snapping, rubber-banding).
 *
 * Durations mirror --vp-pad-duration-* in src/design/tokens.css.
 * Change both or neither. Reduced motion: durations collapse to 0
 * (tokens.css) / <= 120ms fades via `padDurationMs(..., true)`.
 */

import type { SpringParams } from "../design/motion";

export {
  MAX_SPRING_DT_MS,
  SPRING_PRESETS,
  createSpring,
  retargetSpring,
  springDampingCoefficient,
  stepSpring,
} from "../design/motion";
export type {
  SpringParams,
  SpringPreset,
  SpringPresetName,
  SpringState,
  SpringStepOptions,
} from "../design/motion";

/* ------------------------------------------------------------------ */
/* Pad motion tokens (§6.3)                                            */
/* ------------------------------------------------------------------ */

export type PadMotionKind = "spatial" | "effects";

export interface PadMotionToken {
  /** Nominal duration, ms. Mirrors --vp-pad-duration-<name>. */
  durationMs: number;
  kind: PadMotionKind;
  /** Damping ratio ζ of the authored spring curve. */
  dampingRatio: number;
  /** CSS custom property carrying the easing (linear() + fallback). */
  easeVar: string;
  /** Where this token may be used. */
  use: string;
}

export const PAD_MOTION_TOKENS = Object.freeze({
  press: Object.freeze({
    durationMs: 90,
    kind: "effects",
    dampingRatio: 1,
    easeVar: "--vp-pad-ease-effects",
    use: "touch down/up feedback, scale 0.98 -> 1",
  }),
  ink: Object.freeze({
    durationMs: 160,
    kind: "effects",
    dampingRatio: 1,
    easeVar: "--vp-pad-ease-effects",
    use: "amber state change, stamp landing, rhyme ink",
  }),
  margin: Object.freeze({
    durationMs: 220,
    kind: "spatial",
    dampingRatio: 0.95,
    easeVar: "--vp-pad-ease-margin",
    use: "margin rail expand/collapse, brackets drawing",
  }),
  page: Object.freeze({
    durationMs: 260,
    kind: "spatial",
    dampingRatio: 0.92,
    easeVar: "--vp-pad-ease-spatial",
    use: "page/section change, binder tab switch; slide <= 24px + fade",
  }),
  section: Object.freeze({
    durationMs: 320,
    kind: "spatial",
    dampingRatio: 0.92,
    easeVar: "--vp-pad-ease-spatial",
    use: "act change in ToolsHub, shelf -> pad; FLIP where an object persists",
  }),
  settle: Object.freeze({
    durationMs: 380,
    kind: "spatial",
    dampingRatio: 0.82,
    easeVar: "--vp-pad-ease-settle",
    use: "card drop, sheet detent landing; overshoot earned by gesture velocity, capped ~1.1%",
  }),
  exit: Object.freeze({
    durationMs: 180,
    kind: "effects",
    dampingRatio: 1,
    easeVar: "--vp-pad-ease-exit",
    use: "dismissals; faster than entrance, no overshoot",
  }),
} as const satisfies Record<string, PadMotionToken>);

export type PadMotionName = keyof typeof PAD_MOTION_TOKENS;

/** Reduced-motion ceiling: springs become fades of at most this (§6.7). */
export const REDUCED_MOTION_MAX_MS = 120;

/**
 * Token duration, reduced-motion gated. Reduced motion never gets a
 * spatial spring: callers crossfade for at most REDUCED_MOTION_MAX_MS
 * (CSS token transitions collapse to 0ms in tokens.css; JS-driven
 * fades use this cap so state change stays perceptible, not animated).
 */
export function padDurationMs(name: PadMotionName, reducedMotion = false): number {
  const { durationMs } = PAD_MOTION_TOKENS[name];
  return reducedMotion ? Math.min(durationMs, REDUCED_MOTION_MAX_MS) : durationMs;
}

/** `var(--vp-pad-motion-page)`-style shorthand reference for inline styles. */
export function padMotionVar(name: PadMotionName): string {
  return `var(--vp-pad-motion-${name})`;
}

/**
 * Physical spring presets for gesture-driven JS motion (sheet drag,
 * card flight), stepped with stepSpring(). These are the finger
 * springs; the CSS token curves above are their normalized twins.
 * `settle` is the only preset allowed to overshoot, and only when
 * seeded with real gesture velocity — programmatic motion uses
 * `spatial`/`effects` and never overshoots.
 */
export const PAD_SPRING_PRESETS = Object.freeze({
  spatial: Object.freeze({
    stiffness: 170,
    dampingRatio: 0.92,
    mass: 1,
    use: "programmatic spatial travel (page, section, margin)",
  }),
  effects: Object.freeze({
    stiffness: 210,
    dampingRatio: 1,
    mass: 1,
    use: "opacity/colour/ink; never overshoots",
  }),
  settle: Object.freeze({
    stiffness: 190,
    dampingRatio: 0.82,
    mass: 1,
    use: "gesture-seeded landing only (sheet detent, card drop)",
  }),
} as const satisfies Record<
  string,
  Required<SpringParams> & { use: string }
>);
export type PadSpringPresetName = keyof typeof PAD_SPRING_PRESETS;

/* ------------------------------------------------------------------ */
/* Analytic spring response + CSS linear() authoring                   */
/* ------------------------------------------------------------------ */

/**
 * Settle exponent: curves are normalized so ζωT = 7.5, i.e. the
 * response has reached >= 99.3% when the token duration ends and
 * the final linear() stop can land exactly on 1 without a jump.
 */
export const SPRING_SETTLE_EXPONENT = 7.5;

function assertDampingRatio(zeta: number): void {
  if (!Number.isFinite(zeta) || zeta <= 0) {
    throw new RangeError(`dampingRatio must be finite and > 0, got ${zeta}`);
  }
}

/**
 * Unit step response of a damped spring at time t (seconds), for
 * natural frequency omega (rad/s). 0 at t=0, -> 1 as t grows;
 * overshoots above 1 only when zeta < 1. Analytic, so sampled
 * curves are exact spring curves, not hand-tuned beziers.
 */
export function springStepResponse(
  dampingRatio: number,
  omega: number,
  tSeconds: number,
): number {
  assertDampingRatio(dampingRatio);
  if (!Number.isFinite(omega) || omega <= 0) {
    throw new RangeError(`omega must be finite and > 0, got ${omega}`);
  }
  if (!Number.isFinite(tSeconds)) {
    throw new RangeError(`tSeconds must be finite, got ${tSeconds}`);
  }
  if (tSeconds <= 0) return 0;
  const zeta = dampingRatio;
  if (zeta < 1) {
    const wd = omega * Math.sqrt(1 - zeta * zeta);
    return (
      1 -
      Math.exp(-zeta * omega * tSeconds) *
        (Math.cos(wd * tSeconds) +
          ((zeta * omega) / wd) * Math.sin(wd * tSeconds))
    );
  }
  if (zeta === 1) {
    return 1 - Math.exp(-omega * tSeconds) * (1 + omega * tSeconds);
  }
  const s = Math.sqrt(zeta * zeta - 1);
  const r1 = -omega * (zeta - s);
  const r2 = -omega * (zeta + s);
  return (
    1 +
    (r2 * Math.exp(r1 * tSeconds) - r1 * Math.exp(r2 * tSeconds)) / (r1 - r2)
  );
}

/** Peak overshoot fraction for zeta < 1 (0 when critically/over damped). */
export function springOvershoot(dampingRatio: number): number {
  assertDampingRatio(dampingRatio);
  if (dampingRatio >= 1) return 0;
  return Math.exp(
    (-Math.PI * dampingRatio) / Math.sqrt(1 - dampingRatio * dampingRatio),
  );
}

export interface SpringLinearOptions {
  /** Sampled stops, endpoints included. Default 21. */
  points?: number;
  /** Decimal places per stop. Default 4. */
  precision?: number;
}

/**
 * Sample a spring into a CSS `linear()` easing string, normalized
 * to `durationMs` (ζωT = SPRING_SETTLE_EXPONENT). This is exactly
 * how the --vp-pad-ease-* curves in tokens.css were generated;
 * lanes should consume those tokens, not regenerate curves inline.
 * Effects tokens (zeta >= 1) can never overshoot by construction.
 */
export function springLinearEasing(
  dampingRatio: number,
  durationMs: number,
  options: SpringLinearOptions = {},
): string {
  assertDampingRatio(dampingRatio);
  if (!Number.isFinite(durationMs) || durationMs <= 0) {
    throw new RangeError(`durationMs must be finite and > 0, got ${durationMs}`);
  }
  const points = options.points ?? 21;
  if (!Number.isInteger(points) || points < 2) {
    throw new RangeError(`points must be an integer >= 2, got ${points}`);
  }
  const precision = options.precision ?? 4;
  const omega = SPRING_SETTLE_EXPONENT / (dampingRatio * (durationMs / 1000));
  const stops: string[] = [];
  for (let i = 0; i < points; i += 1) {
    const t = (durationMs / 1000) * (i / (points - 1));
    const value = i === points - 1 ? 1 : springStepResponse(dampingRatio, omega, t);
    stops.push(String(Number(value.toFixed(precision))));
  }
  return `linear(${stops.join(", ")})`;
}

/** Cubic-bezier fallback for a pad token (older WebViews, no linear()). */
export const PAD_EASE_FALLBACKS: Readonly<Record<PadMotionName, string>> =
  Object.freeze({
    press: "cubic-bezier(0.22, 1, 0.36, 1)",
    ink: "cubic-bezier(0.22, 1, 0.36, 1)",
    margin: "cubic-bezier(0.22, 1.04, 0.36, 1)",
    page: "cubic-bezier(0.22, 1.08, 0.36, 1)",
    section: "cubic-bezier(0.22, 1.08, 0.36, 1)",
    settle: "cubic-bezier(0.22, 1.18, 0.32, 1)",
    exit: "cubic-bezier(0.3, 0, 0.8, 0.15)",
  });

/* ------------------------------------------------------------------ */
/* Sheet detents: peek / dock / full (§3.4, §6.4)                      */
/* ------------------------------------------------------------------ */

export type SheetDetent = "peek" | "dock" | "full";

/** Detent heights as fractions of the keyboard-aware app height. */
export const SHEET_DETENTS: Readonly<Record<SheetDetent, number>> = Object.freeze({
  peek: 0.28,
  dock: 0.55,
  full: 0.92,
});

export const SHEET_DETENT_ORDER: readonly SheetDetent[] = Object.freeze([
  "peek",
  "dock",
  "full",
]);

/** Sheets open at peek; dock/full are earned by drag or explicit act. */
export const SHEET_DEFAULT_DETENT: SheetDetent = "peek";

function assertFraction(value: number, name: string): void {
  if (!Number.isFinite(value)) {
    throw new RangeError(`${name} must be finite, got ${value}`);
  }
}

/** Nearest detent to a height fraction (ties resolve to the lower detent). */
export function nearestSheetDetent(heightFraction: number): SheetDetent {
  assertFraction(heightFraction, "heightFraction");
  let best: SheetDetent = "peek";
  let bestDistance = Infinity;
  for (const detent of SHEET_DETENT_ORDER) {
    const distance = Math.abs(SHEET_DETENTS[detent] - heightFraction);
    if (distance < bestDistance) {
      best = detent;
      bestDistance = distance;
    }
  }
  return best;
}

/**
 * Flick velocity (fraction of app height per second) at or above
 * which release snaps one detent in the flick direction instead of
 * settling to the nearest. ~0.45 heights/s is a deliberate flick,
 * not drag drift.
 */
export const SHEET_FLICK_VELOCITY = 0.45;

export type SheetSnapResult = SheetDetent | "dismissed";

/**
 * Where a released sheet lands. Drag follows the finger 1:1 while
 * held (caller's job, with rubberBand() beyond the ends); on
 * release: a flick moves one detent from the detent nearest the
 * release point (flick down from peek dismisses), otherwise the
 * sheet settles to the nearest detent. Seed the settle spring with
 * the release velocity so motion is interruptible and continuous —
 * grabbing a moving sheet catches it (retargetSpring preserves
 * value + velocity).
 */
export function snapSheetDetent(
  heightFraction: number,
  velocityFractionPerSecond: number,
): SheetSnapResult {
  assertFraction(heightFraction, "heightFraction");
  assertFraction(velocityFractionPerSecond, "velocityFractionPerSecond");
  const nearest = nearestSheetDetent(heightFraction);
  const index = SHEET_DETENT_ORDER.indexOf(nearest);
  if (velocityFractionPerSecond >= SHEET_FLICK_VELOCITY) {
    // Flick up: taller sheet.
    return SHEET_DETENT_ORDER[Math.min(index + 1, SHEET_DETENT_ORDER.length - 1)]!;
  }
  if (velocityFractionPerSecond <= -SHEET_FLICK_VELOCITY) {
    if (index === 0) return "dismissed";
    return SHEET_DETENT_ORDER[index - 1]!;
  }
  return nearest;
}

/**
 * Rubber-banding beyond a limit (§6.4): resistance grows with
 * overscroll so the sheet feels attached, never loose. `offsetPx`
 * is signed distance past the limit; returns the displayed offset
 * with the same sign, always smaller in magnitude. Disabled under
 * reduced motion by the caller (pass through 0 / don't drag).
 */
export function rubberBandOffset(
  offsetPx: number,
  dimensionPx: number,
  constant = 0.55,
): number {
  assertFraction(offsetPx, "offsetPx");
  if (!Number.isFinite(dimensionPx) || dimensionPx <= 0) {
    throw new RangeError(`dimensionPx must be finite and > 0, got ${dimensionPx}`);
  }
  if (!Number.isFinite(constant) || constant <= 0 || constant >= 1) {
    throw new RangeError(`constant must be in (0, 1), got ${constant}`);
  }
  const sign = Math.sign(offsetPx);
  const distance = Math.abs(offsetPx);
  return (
    sign *
    ((distance * dimensionPx * constant) /
      (dimensionPx + constant * distance))
  );
}

/**
 * Hard rule (§3.4): a sheet may not cover the caret line. Given the
 * caret line's position as a fraction of app height (0 = top) and a
 * candidate detent, true when the sheet top would sit above the
 * caret line. Callers then open at peek or scroll the camera band
 * first — camera behaviour itself is owned elsewhere, untouched here.
 */
export function sheetCoversCaret(
  detent: SheetDetent,
  caretFractionFromTop: number,
): boolean {
  assertFraction(caretFractionFromTop, "caretFractionFromTop");
  const sheetTopFraction = 1 - SHEET_DETENTS[detent];
  return caretFractionFromTop > sheetTopFraction;
}

/** Tallest detent that still leaves the caret line visible. */
export function tallestDetentClearingCaret(
  caretFractionFromTop: number,
): SheetDetent {
  for (const detent of [...SHEET_DETENT_ORDER].reverse()) {
    if (!sheetCoversCaret(detent, caretFractionFromTop)) return detent;
  }
  return "peek";
}
