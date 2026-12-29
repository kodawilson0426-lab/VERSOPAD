// VersoPad motion system (wave 2, lane 3) — the JS half of the motion
// language whose CSS half lives in src/design/tokens.css + global.css
// (G10). Durations/easings/stagger below MIRROR the CSS custom
// properties exactly; tests/haptics-motion.test.ts parses tokens.css
// and fails if the two drift apart. Change both or neither.
//
// Rules carried from docs/PLAN-M10-M15-DETAILED.md §0/§5.5 + B15:
//  - transform/opacity only, never on the typing path;
//  - reduced motion = OS `prefers-reduced-motion` OR the in-app toggle
//    (settings.ts writes data-vp-motion="reduced" on <html>); the OS
//    setting can only add reduction, never be overridden away;
//  - springs where fingers are involved: spatial ζ≈0.9, effects ζ=1.0
//    (never overshoots), bounce ζ0.6–0.8 for rare hero moments only;
//  - rhyme choreography (families lighting in reading order, 20–30ms
//    stagger) starts only on entering an analysis view or after a
//    ≥700ms typing pause — the typing-freeze rule. Reduced motion
//    keeps the same information with zero stagger/duration, but the
//    700ms freeze itself still applies: no recolor <700ms after a
//    keystroke, animated or not;
//  - every gesture has a visible button/menu twin (GESTURE_TWINS).
//
// This module is pure + environment-injectable: no DOM access except
// through the guarded readReducedMotion(), so it runs identically in
// the WebView, in vitest (node), and during SSR/first paint.

/* ------------------------------------------------------------------ */
/* Tokens (mirror tokens.css --vp-duration-* / --vp-ease-*)            */
/* ------------------------------------------------------------------ */

export const MOTION_DURATIONS_MS = Object.freeze({
  instant: 80,
  fast: 140,
  med: 220,
  slow: 340,
  sheet: 380,
} as const);
export type MotionDurationName = keyof typeof MOTION_DURATIONS_MS;

export const MOTION_EASINGS = Object.freeze({
  standard: "cubic-bezier(0.2, 0, 0, 1)",
  decel: "cubic-bezier(0.05, 0.7, 0.1, 1)",
  accel: "cubic-bezier(0.3, 0, 0.8, 0.15)",
  /** Sheet settle: restrained spring, slight overshoot, no bounce. */
  sheet: "cubic-bezier(0.32, 1.12, 0.38, 1)",
  pop: "cubic-bezier(0.34, 1.4, 0.4, 1)",
} as const);
export type MotionEasingName = keyof typeof MOTION_EASINGS;

/** Stagger step for card/rhyme/pop entrances (--vp-stagger-step). */
export const STAGGER_STEP_MS = 28;
/** Stagger delay caps at this index, matching the CSS min(--vp-i, 12). */
export const MAX_STAGGER_INDEX = 12;

/** Stage-light focus-dimming cross-fade (B15). */
export const STAGE_LIGHT_CROSSFADE_MS = 200;
/** Rhyme highlight cross-fades are opacity-only and at most this long. */
export const HIGHLIGHT_CROSSFADE_MAX_MS = 150;

function assertFiniteNonNegative(value: number, name: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${name} must be a finite number >= 0, got ${value}`);
  }
}

/** Zero a duration under reduced motion; identity otherwise. */
export function gateDurationMs(durationMs: number, reducedMotion: boolean): number {
  assertFiniteNonNegative(durationMs, "durationMs");
  return reducedMotion ? 0 : durationMs;
}

/** Named duration token, already reduced-motion gated. */
export function durationMs(name: MotionDurationName, reducedMotion = false): number {
  return gateDurationMs(MOTION_DURATIONS_MS[name], reducedMotion);
}

/** Entrance stagger delay for item `index` (0-based, capped, gated). */
export function staggerDelayMs(index: number, reducedMotion = false): number {
  if (!Number.isInteger(index) || index < 0) {
    throw new RangeError(`index must be an integer >= 0, got ${index}`);
  }
  if (reducedMotion) return 0;
  return Math.min(index, MAX_STAGGER_INDEX) * STAGGER_STEP_MS;
}

/**
 * CSS transition shorthand from tokens, e.g.
 * cssTransition("opacity", "med", "decel") -> "opacity 220ms cubic-bezier(...)".
 * Under reduced motion the duration collapses to 0ms (instant swap,
 * same information), matching the token kill-switch in tokens.css.
 */
export function cssTransition(
  property: string,
  name: MotionDurationName,
  easing: MotionEasingName = "standard",
  reducedMotion = false,
): string {
  return `${property} ${durationMs(name, reducedMotion)}ms ${MOTION_EASINGS[easing]}`;
}

/* ------------------------------------------------------------------ */
/* Reduced-motion gate                                                 */
/* ------------------------------------------------------------------ */

export interface ReducedMotionInputs {
  /** OS `prefers-reduced-motion: reduce`. Always wins. */
  osReducedMotion?: boolean;
  /** In-app toggle (settings.reducedMotion). Can only add reduction. */
  inAppReducedMotion?: boolean;
  /** data-vp-motion attribute value from <html>, if already applied. */
  rootMotion?: string | null;
}

/** Effective reduction: any source asking for reduced motion gets it. */
export function resolveReducedMotion(inputs: ReducedMotionInputs = {}): boolean {
  return Boolean(
    inputs.osReducedMotion ||
      inputs.inAppReducedMotion ||
      inputs.rootMotion === "reduced",
  );
}

export interface MotionEnvironment {
  matchMedia?: ((query: string) => { matches: boolean }) | null;
  rootMotion?: string | null;
}

/**
 * Read the live reduced-motion state. Injectable for tests; with no
 * argument it probes window/document, guarded so node/SSR and broken
 * WebViews return "not reduced" instead of throwing. Callers that
 * know the in-app setting should OR it in via resolveReducedMotion —
 * settings.ts already folds it into data-vp-motion, which this reads.
 */
export function readReducedMotion(env?: MotionEnvironment): boolean {
  let matchMedia = env?.matchMedia;
  let rootMotion = env?.rootMotion;
  if (env === undefined) {
    const g = globalThis as {
      window?: { matchMedia?: MotionEnvironment["matchMedia"] };
      document?: {
        documentElement?: { getAttribute(name: string): string | null };
      };
    };
    matchMedia = g.window?.matchMedia ?? null;
    try {
      rootMotion = g.document?.documentElement?.getAttribute("data-vp-motion");
    } catch {
      rootMotion = null;
    }
  }
  let osReducedMotion = false;
  if (typeof matchMedia === "function") {
    try {
      osReducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch {
      osReducedMotion = false;
    }
  }
  return resolveReducedMotion({ osReducedMotion, rootMotion });
}

/* ------------------------------------------------------------------ */
/* Springs (B15: dt-clamped solver, velocity-continuous retarget)      */
/* ------------------------------------------------------------------ */

export interface SpringParams {
  /** Spring constant k. Higher = snappier. */
  stiffness: number;
  /** Damping ratio ζ: <1 underdamped, 1 critically damped, >1 overdamped. */
  dampingRatio: number;
  mass?: number;
}

export interface SpringPreset extends Required<SpringParams> {
  /** Where this preset may be used; bounce is hero-only, never chrome. */
  use: string;
}

export const SPRING_PRESETS = Object.freeze({
  /** Finger-driven spatial motion (sheet drag, reorder): ζ≈0.9. */
  spatial: Object.freeze({
    stiffness: 170,
    dampingRatio: 0.9,
    mass: 1,
    use: "spatial, finger-driven (sheet drag, drag reorder)",
  }),
  /** Opacity/effects: ζ=1.0, critically damped, never overshoots. */
  effects: Object.freeze({
    stiffness: 210,
    dampingRatio: 1.0,
    mass: 1,
    use: "effects (opacity, color-adjacent fades); never overshoots",
  }),
  /** Rare hero moments only (ζ0.6–0.8). Never editor chrome. */
  bounce: Object.freeze({
    stiffness: 150,
    dampingRatio: 0.7,
    mass: 1,
    use: "rare hero moments only; never editor chrome",
  }),
} as const satisfies Record<string, SpringPreset>);
export type SpringPresetName = keyof typeof SPRING_PRESETS;

/** Frame dt is clamped to this before integrating (B15: rAF dt ≤50ms). */
export const MAX_SPRING_DT_MS = 50;

export interface SpringState {
  value: number;
  /** Units per second, in the same unit as value (px, opacity, …). */
  velocity: number;
  target: number;
  settled: boolean;
}

function assertSpringParams(params: SpringParams): Required<SpringParams> {
  const mass = params.mass ?? 1;
  for (const [name, value] of [
    ["stiffness", params.stiffness],
    ["dampingRatio", params.dampingRatio],
    ["mass", mass],
  ] as const) {
    if (!Number.isFinite(value) || value <= 0) {
      throw new RangeError(`spring ${name} must be finite and > 0, got ${value}`);
    }
  }
  return { stiffness: params.stiffness, dampingRatio: params.dampingRatio, mass };
}

/** Damping coefficient c = 2ζ√(km). */
export function springDampingCoefficient(params: SpringParams): number {
  const { stiffness, dampingRatio, mass } = assertSpringParams(params);
  return 2 * dampingRatio * Math.sqrt(stiffness * mass);
}

export function createSpring(value: number, target: number = value): SpringState {
  if (!Number.isFinite(value) || !Number.isFinite(target)) {
    throw new RangeError(`spring value/target must be finite, got ${value}/${target}`);
  }
  return { value, velocity: 0, target, settled: value === target };
}

/**
 * Retarget mid-flight (e.g. an interrupted sheet drag reversing).
 * Value and velocity carry over untouched, so there is no velocity
 * discontinuity at the reversal.
 */
export function retargetSpring(state: SpringState, target: number): SpringState {
  if (!Number.isFinite(target)) {
    throw new RangeError(`spring target must be finite, got ${target}`);
  }
  return {
    value: state.value,
    velocity: state.velocity,
    target,
    settled: state.value === target && state.velocity === 0,
  };
}

export interface SpringStepOptions {
  /** Settle when |value − target| ≤ this (default 0.01 units). */
  positionEpsilon?: number;
  /** …and |velocity| ≤ this units/s (default 0.01). */
  velocityEpsilon?: number;
}

/**
 * Advance a spring by dtMs (clamped to [0, MAX_SPRING_DT_MS] so a
 * backgrounded tab or a jank spike cannot teleport the value).
 * Semi-implicit Euler in ≤2ms substeps: deterministic, dt-integrated
 * (never frame-counted), and stable at 60/90/120Hz alike. Pure:
 * returns a new state, never mutates the input.
 */
export function stepSpring(
  state: SpringState,
  params: SpringParams,
  dtMs: number,
  options: SpringStepOptions = {},
): SpringState {
  const { stiffness, mass } = assertSpringParams(params);
  const damping = springDampingCoefficient(params);
  if (!Number.isFinite(dtMs)) {
    throw new RangeError(`dtMs must be finite, got ${dtMs}`);
  }
  const positionEpsilon = options.positionEpsilon ?? 0.01;
  const velocityEpsilon = options.velocityEpsilon ?? 0.01;
  if (state.settled && state.value === state.target && state.velocity === 0) {
    return { ...state };
  }
  const clampedMs = Math.min(Math.max(dtMs, 0), MAX_SPRING_DT_MS);
  let { value, velocity } = state;
  if (clampedMs > 0) {
    const substeps = Math.max(1, Math.ceil(clampedMs / 2));
    const h = clampedMs / 1000 / substeps;
    for (let i = 0; i < substeps; i += 1) {
      const acceleration =
        (-stiffness * (value - state.target) - damping * velocity) / mass;
      velocity += acceleration * h;
      value += velocity * h;
    }
  }
  const settled =
    Math.abs(value - state.target) <= positionEpsilon &&
    Math.abs(velocity) <= velocityEpsilon;
  return settled
    ? { value: state.target, velocity: 0, target: state.target, settled: true }
    : { value, velocity, target: state.target, settled: false };
}

/* ------------------------------------------------------------------ */
/* Rhyme choreography + typing freeze (≥700ms rule)                    */
/* ------------------------------------------------------------------ */

/** No recolor/choreography <700ms after a keystroke (typing freeze). */
export const RHYME_MIN_TYPING_PAUSE_MS = 700;
/** Family-lighting stagger; inside the plan's 20–30ms band. */
export const RHYME_STAGGER_MS = STAGGER_STEP_MS;

/**
 * Milliseconds still to wait before rhyme choreography may start,
 * given the last keystroke time. 0 once the pause reaches 700ms, and
 * 0 when there has been no keystroke (entering an analysis view
 * cold). A lastKeystrokeAt in the future (clock skew) counts as
 * "just typed", never as a negative wait.
 */
export function rhymeChoreographyWaitMs(
  lastKeystrokeAtMs: number | null,
  nowMs: number,
): number {
  if (!Number.isFinite(nowMs)) {
    throw new RangeError(`nowMs must be finite, got ${nowMs}`);
  }
  if (lastKeystrokeAtMs === null) return 0;
  if (!Number.isFinite(lastKeystrokeAtMs)) {
    throw new RangeError(
      `lastKeystrokeAtMs must be finite or null, got ${lastKeystrokeAtMs}`,
    );
  }
  const elapsedMs = Math.max(0, nowMs - lastKeystrokeAtMs);
  return Math.max(0, RHYME_MIN_TYPING_PAUSE_MS - elapsedMs);
}

export function canStartRhymeChoreography(
  lastKeystrokeAtMs: number | null,
  nowMs: number,
): boolean {
  return rhymeChoreographyWaitMs(lastKeystrokeAtMs, nowMs) === 0;
}

export type RhymeChoreographyTrigger =
  /** Entering an analysis view (Word Lab, flow view, rhyme panel). */
  | "analysis-enter"
  /** Typing has paused; caller measured the pause. */
  | "typing-pause"
  /** Writer is actively typing: choreography is blocked outright. */
  | "typing";

export interface RhymeChoreographyInput {
  /** Number of rhyme families/highlights, in reading order. */
  itemCount: number;
  lastKeystrokeAtMs: number | null;
  nowMs: number;
  trigger: RhymeChoreographyTrigger;
  reducedMotion?: boolean;
}

export interface RhymeChoreographyItem {
  index: number;
  /** Delay from now until this family lights (wait + capped stagger). */
  delayMs: number;
  /** Light-up duration (opacity-only cross-fade; 0 if reduced). */
  durationMs: number;
}

export interface RhymeChoreographyPlan {
  status: "ready" | "waiting" | "blocked-typing";
  /** Wait before the first family may light (the ≥700ms rule). */
  startDelayMs: number;
  staggerMs: number;
  itemDurationMs: number;
  /** Empty while blocked-typing, so a caller cannot start it by accident. */
  items: RhymeChoreographyItem[];
}

/**
 * Plan a rhyme-family light-up. Families light in reading order with
 * a capped stagger. The plan is "waiting" (schedule it after
 * startDelayMs) until 700ms have passed since the last keystroke,
 * and "blocked-typing" while the writer is typing, regardless of
 * clocks. Reduced motion zeroes stagger + duration — identical
 * information, instant swap — but never shortens the 700ms freeze.
 */
export function planRhymeChoreography(
  input: RhymeChoreographyInput,
): RhymeChoreographyPlan {
  const { itemCount, lastKeystrokeAtMs, nowMs, trigger } = input;
  if (!Number.isInteger(itemCount) || itemCount < 0) {
    throw new RangeError(`itemCount must be an integer >= 0, got ${itemCount}`);
  }
  const reducedMotion = input.reducedMotion ?? false;
  const staggerMs = reducedMotion ? 0 : RHYME_STAGGER_MS;
  const itemDurationMs = reducedMotion
    ? 0
    : Math.min(MOTION_DURATIONS_MS.fast, HIGHLIGHT_CROSSFADE_MAX_MS);

  if (trigger === "typing") {
    // Actively typing: treat "now" as a keystroke if none was stamped,
    // so the reported wait still honors the full freeze.
    const startDelayMs = rhymeChoreographyWaitMs(lastKeystrokeAtMs ?? nowMs, nowMs);
    return { status: "blocked-typing", startDelayMs, staggerMs, itemDurationMs, items: [] };
  }

  const startDelayMs = rhymeChoreographyWaitMs(lastKeystrokeAtMs, nowMs);
  const items: RhymeChoreographyItem[] = Array.from({ length: itemCount }, (_, index) => ({
    index,
    delayMs: startDelayMs + Math.min(index, MAX_STAGGER_INDEX) * staggerMs,
    durationMs: itemDurationMs,
  }));
  return {
    status: startDelayMs === 0 ? "ready" : "waiting",
    startDelayMs,
    staggerMs,
    itemDurationMs,
    items,
  };
}

/* ------------------------------------------------------------------ */
/* Gestures: every gesture has a visible button/menu twin (§5.5.1)     */
/* ------------------------------------------------------------------ */

export type GestureId =
  | "swipe-section"
  | "drag-reorder"
  | "pinch-text-size"
  | "edge-swipe-dock"
  | "two-finger-tap-undo";

export interface GestureTwin {
  id: GestureId;
  label: string;
  /** The visible control that completes the same task without the gesture. */
  buttonTwin: string;
  /** How the task reads with gestures disabled / TalkBack / Switch Access. */
  accessiblePath: string;
}

/**
 * The gesture vocabulary and its mandatory twins. A surface may add
 * the gesture only alongside its twin; task scripts must pass with
 * gestures disabled. Gesture timings respect the system touch-and-
 * hold delay (long-press duration stays user-adjustable, §14.5.6) —
 * this registry deliberately carries no hard-coded long-press time.
 */
export const GESTURE_TWINS: Readonly<Record<GestureId, GestureTwin>> = Object.freeze({
  "swipe-section": Object.freeze({
    id: "swipe-section",
    label: "Swipe to previous/next section",
    buttonTwin: "Previous/Next section buttons in the section bar",
    accessiblePath: "Section list in the binder, each section a button",
  }),
  "drag-reorder": Object.freeze({
    id: "drag-reorder",
    label: "Drag to reorder",
    buttonTwin: "Move up / Move down in the item menu",
    accessiblePath: "Item menu Move up/Move down, announced after each move",
  }),
  "pinch-text-size": Object.freeze({
    id: "pinch-text-size",
    label: "Pinch to change text size",
    buttonTwin: "Text size stepper in Settings (and the editor menu)",
    accessiblePath: "Settings text-size stepper with the size announced",
  }),
  "edge-swipe-dock": Object.freeze({
    id: "edge-swipe-dock",
    label: "Edge-swipe to open the tool dock",
    buttonTwin: "Visible dock button in the bottom bar",
    accessiblePath: "Dock button, then each tool as a labeled button",
  }),
  "two-finger-tap-undo": Object.freeze({
    id: "two-finger-tap-undo",
    label: "Two-finger tap to undo",
    buttonTwin: "Undo button in the toolbar",
    accessiblePath: "Toolbar Undo button with the undone action announced",
  }),
});

export const GESTURE_IDS = Object.freeze(Object.keys(GESTURE_TWINS) as GestureId[]);

export function gestureTwin(id: GestureId): GestureTwin {
  const twin = GESTURE_TWINS[id];
  if (!twin) throw new RangeError(`unknown gesture: ${String(id)}`);
  return twin;
}
