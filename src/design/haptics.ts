// VersoPad haptics vocabulary (wave 2, lane 3) — exactly five signals,
// identical across every workspace (docs/PLAN-M10-M15-DETAILED.md §0.4,
// §5.5.1, B15):
//
//   tick        detent/selection (section snap, scheme-letter change,
//               tool toggle)
//   click       commit (save confirmed, take pinned, plugin installed)
//   double      milestone (goal reached, export done)
//   heavy       reject / destructive action armed
//   text-handle selection handle moved
//
// Hard rules, enforced by construction + tests/haptics-motion.test.ts:
//  - Primitives are <20ms; composed gaps are ≥50ms, so repeated
//    effects stay crisp instead of merging into one buzz. Intensity
//    steps are only 0.5 / 0.7 / 1.0.
//  - Every signal has a visual twin carrying the same information.
//    The twin is delivered on EVERY fire — haptics on, off, or
//    unsupported — because the twin, not the vibration, is the
//    guaranteed channel (TalkBack/Switch Access, muted devices,
//    devices with no motor). Callers render the twin; this module
//    describes it and hands it over synchronously via onVisualTwin
//    and in the fire result.
//  - One global off switch. Off = zero vibration calls (tested with a
//    mock), including cancel: nothing of ours is playing, so nothing
//    is called. The visual twin still fires.
//  - Capability-checked with graceful fallback. The web path uses
//    navigator.vibrate, guarded at every step: absent navigator,
//    absent/non-function vibrate, a vibrate that returns false
//    (blocked, e.g. no user activation yet) or throws — all degrade
//    to visual-twin-only, never to an exception in the caller's flow.
//  - navigator.vibrate has no amplitude control, so on the web path
//    intensity is descriptive (it distinguishes the patterns and is
//    carried in `nativeHint` for a future Kotlin bridge, where
//    arePrimitivesSupported/hasAmplitudeControl can honor it). The
//    pattern timing is what the web path actually plays; nothing
//    here pretends otherwise.
//  - Never per-keystroke: there is deliberately no keystroke signal,
//    and repeat vibration starts are throttled (default ≥50ms apart,
//    the composed-gap floor) so a fast detent drag cannot buzz.
//    The visual twin is never throttled.

import { MOTION_DURATIONS_MS } from "./motion";

export type HapticSignal = "tick" | "click" | "double" | "heavy" | "text-handle";

/** The five signals, in vocabulary order. There is no sixth. */
export const HAPTIC_SIGNALS: readonly HapticSignal[] = Object.freeze([
  "tick",
  "click",
  "double",
  "heavy",
  "text-handle",
]);

export type HapticIntensity = 0.5 | 0.7 | 1.0;

/** What the caller renders so the signal is never haptic-only. */
export interface HapticVisualTwin {
  /** Distinct per signal; switch on this to pick the rendering. */
  kind:
    | "detent-highlight"
    | "commit-settle"
    | "milestone-pop"
    | "reject-outline"
    | "handle-emphasis";
  /** Plain-language name, e.g. for a settings preview row. */
  label: string;
  /** Screen-reader announcement carrying the same information. */
  announce: string;
  /**
   * Class hook for the design CSS lane (vp-haptic-twin--<signal>).
   * The descriptor below is the contract; the class is a convenience
   * hook, not a claim that a stylesheet rule already exists.
   */
  cssClass: string;
  /** How long the twin stays visible (motion-token durations). */
  durationMs: number;
  /**
   * Animated properties the twin may use. Transform/opacity only,
   * plus static paint/text — and under reduced motion the caller
   * renders the static end-state for durationMs with no animation
   * (reject-outline is static by design: no shake, ever).
   */
  properties: readonly ("transform" | "opacity" | "static-outline" | "text")[];
}

export interface HapticDefinition {
  id: HapticSignal;
  /** When this signal — and only this signal — is correct. */
  meaning: string;
  /**
   * navigator.vibrate pattern: alternating vibrate/pause ms, starting
   * with vibrate. Every vibrate segment <20ms, every pause ≥50ms.
   */
  pattern: readonly number[];
  intensity: HapticIntensity;
  visualTwin: HapticVisualTwin;
  /**
   * For a future native (Kotlin) bridge: the same signal expressed as
   * primitives + amplitude, to be capability-checked there
   * (arePrimitivesSupported / hasAmplitudeControl) with this web
   * pattern as the fallback. Unused by the web path.
   */
  nativeHint: { intensity: HapticIntensity; primitiveMs: readonly number[] };
}

function define(definition: HapticDefinition): HapticDefinition {
  return Object.freeze({
    ...definition,
    pattern: Object.freeze([...definition.pattern]),
    visualTwin: Object.freeze({
      ...definition.visualTwin,
      properties: Object.freeze([...definition.visualTwin.properties]),
    }),
    nativeHint: Object.freeze({
      ...definition.nativeHint,
      primitiveMs: Object.freeze([...definition.nativeHint.primitiveMs]),
    }),
  });
}

export const HAPTIC_DEFINITIONS: Readonly<Record<HapticSignal, HapticDefinition>> =
  Object.freeze({
    tick: define({
      id: "tick",
      meaning: "Detent/selection: section snap, scheme-letter change, tool toggle",
      pattern: [10],
      intensity: 0.5,
      visualTwin: {
        kind: "detent-highlight",
        label: "Detent highlight",
        announce: "Selection changed",
        cssClass: "vp-haptic-twin--tick",
        durationMs: MOTION_DURATIONS_MS.fast,
        properties: ["opacity", "static-outline"],
      },
      nativeHint: { intensity: 0.5, primitiveMs: [10] },
    }),
    click: define({
      id: "click",
      meaning: "Commit: save confirmed, take pinned, plugin installed",
      pattern: [15],
      intensity: 0.7,
      visualTwin: {
        kind: "commit-settle",
        label: "Commit settle (save dot / check)",
        announce: "Saved",
        cssClass: "vp-haptic-twin--click",
        durationMs: MOTION_DURATIONS_MS.med,
        properties: ["transform", "opacity"],
      },
      nativeHint: { intensity: 0.7, primitiveMs: [15] },
    }),
    double: define({
      id: "double",
      meaning: "Milestone: goal reached, export done",
      pattern: [12, 60, 12],
      intensity: 1.0,
      visualTwin: {
        kind: "milestone-pop",
        label: "Milestone badge pop",
        announce: "Milestone reached",
        cssClass: "vp-haptic-twin--double",
        durationMs: MOTION_DURATIONS_MS.slow,
        properties: ["transform", "opacity", "text"],
      },
      nativeHint: { intensity: 1.0, primitiveMs: [12, 12] },
    }),
    heavy: define({
      id: "heavy",
      meaning: "Reject / destructive action armed",
      pattern: [18, 50, 18],
      intensity: 1.0,
      visualTwin: {
        kind: "reject-outline",
        label: "Reject outline with reason text (no shake)",
        announce: "Action rejected",
        cssClass: "vp-haptic-twin--heavy",
        durationMs: MOTION_DURATIONS_MS.slow,
        properties: ["static-outline", "text"],
      },
      nativeHint: { intensity: 1.0, primitiveMs: [18, 18] },
    }),
    "text-handle": define({
      id: "text-handle",
      meaning: "Selection handle moved",
      pattern: [8],
      intensity: 0.5,
      visualTwin: {
        kind: "handle-emphasis",
        label: "Selection handle emphasis",
        announce: "Selection moved",
        cssClass: "vp-haptic-twin--text-handle",
        durationMs: MOTION_DURATIONS_MS.fast,
        properties: ["transform", "opacity"],
      },
      nativeHint: { intensity: 0.5, primitiveMs: [8] },
    }),
  });

export function hapticDefinition(signal: HapticSignal): HapticDefinition {
  const definition = HAPTIC_DEFINITIONS[signal];
  if (!definition) throw new RangeError(`unknown haptic signal: ${String(signal)}`);
  return definition;
}

/** Total pattern length (vibrate + pauses), ms. */
export function hapticPatternTotalMs(signal: HapticSignal): number {
  return hapticDefinition(signal).pattern.reduce((sum, ms) => sum + ms, 0);
}

/* ------------------------------------------------------------------ */
/* Capability detection (guarded navigator.vibrate)                    */
/* ------------------------------------------------------------------ */

/** navigator.vibrate's shape; returns false when the platform refuses. */
export type VibrateFn = (pattern: number | number[]) => boolean;

export interface HapticCapability {
  supported: boolean;
  reason: "available" | "no-navigator" | "no-vibrate" | "explicitly-unavailable";
}

/**
 * The live navigator.vibrate, bound, or undefined. Guarded: node,
 * SSR, and WebViews without the API all yield undefined, and merely
 * reading the property is wrapped because some embeddings throw.
 */
export function defaultVibrate(): VibrateFn | undefined {
  try {
    const nav = (globalThis as { navigator?: { vibrate?: unknown } }).navigator;
    if (!nav) return undefined;
    if (typeof nav.vibrate !== "function") return undefined;
    return (pattern) => (nav.vibrate as VibrateFn).call(nav, pattern);
  } catch {
    return undefined;
  }
}

/**
 * Capability check without vibrating. Pass an injected vibrate (or
 * null for "known unavailable") in tests; omit to probe the live
 * navigator. Note: "available" means the API exists — a given call
 * can still return false (e.g. before user activation), which fire()
 * reports as reason "rejected" with the visual twin already shown.
 */
export function detectHapticCapability(vibrate?: VibrateFn | null): HapticCapability {
  if (vibrate === null) return { supported: false, reason: "explicitly-unavailable" };
  if (vibrate !== undefined) {
    return typeof vibrate === "function"
      ? { supported: true, reason: "available" }
      : { supported: false, reason: "no-vibrate" };
  }
  try {
    const nav = (globalThis as { navigator?: unknown }).navigator;
    if (!nav) return { supported: false, reason: "no-navigator" };
  } catch {
    return { supported: false, reason: "no-navigator" };
  }
  return defaultVibrate()
    ? { supported: true, reason: "available" }
    : { supported: false, reason: "no-vibrate" };
}

/* ------------------------------------------------------------------ */
/* Controller                                                          */
/* ------------------------------------------------------------------ */

export type HapticFireReason =
  | "fired"
  | "disabled"
  | "unsupported"
  | "rejected"
  | "error"
  | "throttled";

export interface HapticFireResult {
  signal: HapticSignal;
  definition: HapticDefinition;
  /** Always present: render this whether or not vibration happened. */
  visualTwin: HapticVisualTwin;
  vibrated: boolean;
  /** False only if the onVisualTwin handler itself threw. */
  visualDelivered: boolean;
  reason: HapticFireReason;
}

export interface HapticsOptions {
  /** Global off switch. Default true; false = zero vibration calls. */
  enabled?: boolean;
  /**
   * Vibration sink. Omit to use the live navigator.vibrate (probed
   * per fire, so a late-appearing API is picked up); pass null to
   * force visual-twin-only; pass a mock in tests.
   */
  vibrate?: VibrateFn | null;
  /** Synchronous visual-twin delivery, on every fire. */
  onVisualTwin?: ((result: HapticFireResult) => void) | null;
  /** Clock for throttling; injectable for tests. Default Date.now. */
  now?: () => number;
  /**
   * Minimum ms between vibration starts (default 50, the composed-
   * gap floor). 0 disables throttling. Visual twins never throttle.
   */
  minVibrationIntervalMs?: number;
}

export interface HapticsController {
  fire(signal: HapticSignal): HapticFireResult;
  /** Settings preview: same path as fire, so off/unsupported stay honest. */
  preview(signal: HapticSignal): HapticFireResult;
  /** Stop a playing pattern. No-op (zero calls) while disabled. */
  cancel(): boolean;
  setEnabled(enabled: boolean): void;
  isEnabled(): boolean;
  setVisualTwinHandler(handler: ((result: HapticFireResult) => void) | null): void;
  capability(): HapticCapability;
}

export function createHaptics(options: HapticsOptions = {}): HapticsController {
  let enabled = options.enabled ?? true;
  let onVisualTwin = options.onVisualTwin ?? null;
  const now = options.now ?? Date.now;
  const minIntervalMs = options.minVibrationIntervalMs ?? 50;
  if (!Number.isFinite(minIntervalMs) || minIntervalMs < 0) {
    throw new RangeError(
      `minVibrationIntervalMs must be finite and >= 0, got ${minIntervalMs}`,
    );
  }
  let lastVibrationAtMs: number | null = null;

  const resolveVibrate = (): VibrateFn | undefined =>
    options.vibrate === null ? undefined : (options.vibrate ?? defaultVibrate());

  function fire(signal: HapticSignal): HapticFireResult {
    const definition = hapticDefinition(signal);
    let vibrated = false;
    let reason: HapticFireReason;

    if (!enabled) {
      reason = "disabled";
    } else {
      const vibrate = resolveVibrate();
      if (!vibrate) {
        reason = "unsupported";
      } else if (
        minIntervalMs > 0 &&
        lastVibrationAtMs !== null &&
        now() - lastVibrationAtMs < minIntervalMs
      ) {
        reason = "throttled";
      } else {
        try {
          // Copy: the frozen pattern must never be handed to a sink
          // that might mutate its argument.
          vibrated = vibrate([...definition.pattern]) === true;
          reason = vibrated ? "fired" : "rejected";
          if (vibrated) lastVibrationAtMs = now();
        } catch {
          vibrated = false;
          reason = "error";
        }
      }
    }

    const result: HapticFireResult = {
      signal,
      definition,
      visualTwin: definition.visualTwin,
      vibrated,
      visualDelivered: true,
      reason,
    };
    if (onVisualTwin) {
      try {
        onVisualTwin(result);
      } catch {
        // A broken twin renderer must not break the caller's flow;
        // the result still carries the twin for the caller to render.
        result.visualDelivered = false;
      }
    }
    return result;
  }

  return {
    fire,
    preview: fire,
    cancel() {
      if (!enabled) return false;
      const vibrate = resolveVibrate();
      if (!vibrate) return false;
      try {
        return vibrate(0) === true;
      } catch {
        return false;
      }
    },
    setEnabled(next: boolean) {
      // No vibrate(0) here: off means zero vibration calls, full stop.
      // The longest pattern is <100ms, so nothing meaningful outlives it.
      enabled = next;
    },
    isEnabled: () => enabled,
    setVisualTwinHandler(handler) {
      onVisualTwin = handler;
    },
    capability: () => detectHapticCapability(options.vibrate),
  };
}

/**
 * App-wide default controller. Creating it touches no platform API;
 * navigator.vibrate is probed per fire. The settings lane owns
 * wiring setEnabled() to the persisted haptics toggle and
 * setVisualTwinHandler() to the twin renderer.
 */
export const haptics: HapticsController = createHaptics();

/** Convenience: fire on the app-wide controller. */
export function fireHaptic(signal: HapticSignal): HapticFireResult {
  return haptics.fire(signal);
}
