// Wave 2 lane 3: haptics vocabulary + motion system
// (src/design/haptics.ts, src/design/motion.ts).
//
// Acceptance carried from docs/PLAN-M10-M15-DETAILED.md §0.4/§5.5.1/B15:
// exactly five haptic signals, primitives <20ms, composed gaps ≥50ms,
// intensity steps 0.5/0.7/1.0, a visual twin per signal delivered even
// when haptics are off/unsupported, off = zero vibration calls (mock),
// capability fallback via guarded navigator.vibrate; motion tokens
// mirroring tokens.css (parsed here so JS/CSS cannot drift), springs
// (spatial ζ≈0.9, effects ζ=1.0 never overshoots, dt clamped ≤50ms,
// velocity-continuous retarget), reduced-motion gate (OS wins), and
// the rhyme-choreography ≥700ms typing-freeze delay rule.

import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  HAPTIC_DEFINITIONS,
  HAPTIC_SIGNALS,
  createHaptics,
  detectHapticCapability,
  fireHaptic,
  hapticDefinition,
  hapticPatternTotalMs,
  haptics,
} from "../src/design/haptics";
import type { HapticSignal } from "../src/design/haptics";
import {
  GESTURE_IDS,
  GESTURE_TWINS,
  HIGHLIGHT_CROSSFADE_MAX_MS,
  MAX_SPRING_DT_MS,
  MAX_STAGGER_INDEX,
  MOTION_DURATIONS_MS,
  MOTION_EASINGS,
  RHYME_MIN_TYPING_PAUSE_MS,
  RHYME_STAGGER_MS,
  SPRING_PRESETS,
  STAGGER_STEP_MS,
  canStartRhymeChoreography,
  createSpring,
  cssTransition,
  durationMs,
  gateDurationMs,
  gestureTwin,
  planRhymeChoreography,
  readReducedMotion,
  resolveReducedMotion,
  retargetSpring,
  rhymeChoreographyWaitMs,
  springDampingCoefficient,
  staggerDelayMs,
  stepSpring,
} from "../src/design/motion";
import type { SpringState } from "../src/design/motion";

const tokensCss = readFileSync(
  new URL("../src/design/tokens.css", import.meta.url),
  "utf8",
);

/** First `--name: value;` declaration in tokens.css. */
function cssVar(name: string): string {
  const match = tokensCss.match(new RegExp(`${name}:\\s*([^;]+);`));
  expect(match, `${name} exists in tokens.css`).not.toBeNull();
  return match![1]!.trim();
}

/* ------------------------------------------------------------------ */
/* Haptics vocabulary                                                  */
/* ------------------------------------------------------------------ */

describe("haptics vocabulary", () => {
  it("is exactly the five plan signals, in order", () => {
    expect(HAPTIC_SIGNALS).toEqual(["tick", "click", "double", "heavy", "text-handle"]);
    expect(Object.keys(HAPTIC_DEFINITIONS).sort()).toEqual([...HAPTIC_SIGNALS].sort());
  });

  it("keeps primitives <20ms, composed gaps ≥50ms, intensity in {0.5,0.7,1.0}", () => {
    for (const signal of HAPTIC_SIGNALS) {
      const def = hapticDefinition(signal);
      expect([0.5, 0.7, 1.0]).toContain(def.intensity);
      expect(def.nativeHint.intensity).toBe(def.intensity);
      def.pattern.forEach((ms, i) => {
        if (i % 2 === 0) expect(ms, `${signal} primitive`).toBeLessThan(20);
        else expect(ms, `${signal} gap`).toBeGreaterThanOrEqual(50);
        expect(ms).toBeGreaterThan(0);
      });
      // Native primitives are the vibrate segments of the web pattern.
      expect(def.nativeHint.primitiveMs).toEqual(
        def.pattern.filter((_, i) => i % 2 === 0),
      );
      expect(hapticPatternTotalMs(signal)).toBe(
        def.pattern.reduce((a, b) => a + b, 0),
      );
      expect(hapticPatternTotalMs(signal)).toBeLessThan(100);
    }
  });

  it("gives every signal a distinct visual twin with an announcement", () => {
    const kinds = new Set<string>();
    const classes = new Set<string>();
    for (const signal of HAPTIC_SIGNALS) {
      const twin = hapticDefinition(signal).visualTwin;
      kinds.add(twin.kind);
      classes.add(twin.cssClass);
      expect(twin.cssClass).toBe(`vp-haptic-twin--${signal}`);
      expect(twin.label.length).toBeGreaterThan(0);
      expect(twin.announce.length).toBeGreaterThan(0);
      expect(twin.durationMs).toBeGreaterThan(0);
      // Transform/opacity/static only — never layout properties.
      for (const prop of twin.properties) {
        expect(["transform", "opacity", "static-outline", "text"]).toContain(prop);
      }
    }
    expect(kinds.size).toBe(5);
    expect(classes.size).toBe(5);
    // Reject is a static outline + reason, never a shake.
    expect(hapticDefinition("heavy").visualTwin.properties).not.toContain("transform");
  });

  it("rejects unknown signals instead of inventing a sixth", () => {
    expect(() => hapticDefinition("buzz" as HapticSignal)).toThrow(RangeError);
    const controller = createHaptics({ vibrate: () => true });
    expect(() => controller.fire("keystroke" as HapticSignal)).toThrow(RangeError);
  });
});

/* ------------------------------------------------------------------ */
/* Haptics controller: off switch, capability fallback, throttling     */
/* ------------------------------------------------------------------ */

describe("haptics controller", () => {
  it("fires pattern + visual twin when enabled and supported", () => {
    const vibrate = vi.fn((_pattern: number | number[]) => true);
    const twins: string[] = [];
    const controller = createHaptics({
      vibrate,
      onVisualTwin: (r) => twins.push(r.visualTwin.kind),
    });
    const result = controller.fire("double");
    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(vibrate).toHaveBeenCalledWith([12, 60, 12]);
    expect(result).toMatchObject({ signal: "double", vibrated: true, reason: "fired" });
    expect(result.visualTwin.kind).toBe("milestone-pop");
    expect(twins).toEqual(["milestone-pop"]);
    // The sink got a copy; mutating it cannot corrupt the definition.
    (vibrate.mock.calls[0]![0] as number[]).push(999);
    expect(hapticDefinition("double").pattern).toEqual([12, 60, 12]);
  });

  it("off = zero vibration calls, visual twin still delivered", () => {
    const vibrate = vi.fn(() => true);
    const twins: string[] = [];
    const controller = createHaptics({
      enabled: false,
      vibrate,
      onVisualTwin: (r) => twins.push(r.signal),
    });
    for (const signal of HAPTIC_SIGNALS) {
      const result = controller.fire(signal);
      expect(result).toMatchObject({ vibrated: false, reason: "disabled" });
      expect(result.visualTwin).toBe(hapticDefinition(signal).visualTwin);
    }
    expect(controller.cancel()).toBe(false);
    expect(vibrate).not.toHaveBeenCalled();
    expect(twins).toEqual([...HAPTIC_SIGNALS]);

    // Toggling off mid-session also makes zero further calls.
    controller.setEnabled(true);
    expect(controller.fire("tick").vibrated).toBe(true);
    controller.setEnabled(false);
    expect(controller.fire("tick").reason).toBe("disabled");
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  it("falls back to visual-only when vibrate is unavailable", () => {
    const controller = createHaptics({ vibrate: null });
    const result = controller.fire("click");
    expect(result).toMatchObject({ vibrated: false, reason: "unsupported" });
    expect(result.visualTwin.kind).toBe("commit-settle");
    expect(controller.capability()).toEqual({
      supported: false,
      reason: "explicitly-unavailable",
    });
    expect(controller.cancel()).toBe(false);
  });

  it("treats vibrate returning false as rejected, not as success", () => {
    const controller = createHaptics({ vibrate: () => false });
    expect(controller.fire("tick")).toMatchObject({
      vibrated: false,
      reason: "rejected",
    });
  });

  it("never lets a throwing vibrate or twin handler break the caller", () => {
    const throwing = createHaptics({
      vibrate: () => {
        throw new Error("no motor");
      },
    });
    expect(throwing.fire("heavy")).toMatchObject({ vibrated: false, reason: "error" });

    const badTwin = createHaptics({
      vibrate: () => true,
      onVisualTwin: () => {
        throw new Error("renderer broke");
      },
    });
    const result = badTwin.fire("tick");
    expect(result.vibrated).toBe(true);
    expect(result.visualDelivered).toBe(false);
    expect(result.visualTwin.kind).toBe("detent-highlight");
  });

  it("throttles repeat vibration starts to ≥50ms apart, never the twin", () => {
    let nowMs = 1_000;
    const vibrate = vi.fn(() => true);
    const twins: string[] = [];
    const controller = createHaptics({
      vibrate,
      now: () => nowMs,
      onVisualTwin: (r) => twins.push(r.signal),
    });
    expect(controller.fire("tick").reason).toBe("fired");
    nowMs += 30;
    expect(controller.fire("tick").reason).toBe("throttled");
    nowMs += 20; // exactly 50ms after the first start
    expect(controller.fire("tick").reason).toBe("fired");
    expect(vibrate).toHaveBeenCalledTimes(2);
    expect(twins).toEqual(["tick", "tick", "tick"]);

    const unthrottled = createHaptics({
      vibrate,
      now: () => nowMs,
      minVibrationIntervalMs: 0,
    });
    expect(unthrottled.fire("tick").reason).toBe("fired");
    expect(unthrottled.fire("tick").reason).toBe("fired");
    expect(() => createHaptics({ minVibrationIntervalMs: -1 })).toThrow(RangeError);
  });

  it("cancel stops a pattern only while enabled and supported", () => {
    const vibrate = vi.fn(() => true);
    const controller = createHaptics({ vibrate });
    expect(controller.cancel()).toBe(true);
    expect(vibrate).toHaveBeenCalledWith(0);
  });

  it("preview uses the same honest path as fire", () => {
    const vibrate = vi.fn(() => true);
    const controller = createHaptics({ enabled: false, vibrate });
    expect(controller.preview("double").reason).toBe("disabled");
    expect(vibrate).not.toHaveBeenCalled();
  });

  it("capability detection is guarded without a navigator.vibrate", () => {
    expect(detectHapticCapability(null).supported).toBe(false);
    expect(detectHapticCapability(() => true)).toEqual({
      supported: true,
      reason: "available",
    });
    // Live probe in node: navigator may exist, vibrate does not.
    // Either way it must answer, not throw.
    const live = detectHapticCapability();
    expect(typeof live.supported).toBe("boolean");
    if (!live.supported) expect(["no-navigator", "no-vibrate"]).toContain(live.reason);
  });

  it("default controller fires visual-only here and restores cleanly", () => {
    const seen: string[] = [];
    haptics.setVisualTwinHandler((r) => seen.push(r.signal));
    try {
      const result = fireHaptic("tick");
      expect(result.visualTwin.kind).toBe("detent-highlight");
      expect(seen).toEqual(["tick"]);
    } finally {
      haptics.setVisualTwinHandler(null);
      haptics.setEnabled(true);
    }
  });
});

/* ------------------------------------------------------------------ */
/* Motion tokens mirror tokens.css                                     */
/* ------------------------------------------------------------------ */

describe("motion tokens", () => {
  it("durations/easings/stagger match tokens.css exactly", () => {
    for (const [name, ms] of Object.entries(MOTION_DURATIONS_MS)) {
      expect(cssVar(`--vp-duration-${name}`)).toBe(`${ms}ms`);
    }
    for (const [name, easing] of Object.entries(MOTION_EASINGS)) {
      expect(cssVar(`--vp-ease-${name}`)).toBe(easing);
    }
    expect(cssVar("--vp-stagger-step")).toBe(`${STAGGER_STEP_MS}ms`);
  });

  it("tokens.css zeroes durations under both reduced-motion switches", () => {
    expect(tokensCss).toContain("@media (prefers-reduced-motion: reduce)");
    expect(tokensCss).toContain(':root[data-vp-motion="reduced"]');
    for (const name of Object.keys(MOTION_DURATIONS_MS)) {
      const zeroed = tokensCss.match(
        new RegExp(`--vp-duration-${name}:\\s*0ms;`, "g"),
      );
      expect(zeroed?.length, `${name} zeroed twice`).toBe(2);
    }
  });

  it("gates durations and stagger under reduced motion", () => {
    expect(durationMs("med")).toBe(220);
    expect(durationMs("med", true)).toBe(0);
    expect(gateDurationMs(150, false)).toBe(150);
    expect(gateDurationMs(150, true)).toBe(0);
    expect(() => gateDurationMs(-1, false)).toThrow(RangeError);
    expect(staggerDelayMs(0)).toBe(0);
    expect(staggerDelayMs(3)).toBe(3 * STAGGER_STEP_MS);
    expect(staggerDelayMs(99)).toBe(MAX_STAGGER_INDEX * STAGGER_STEP_MS);
    expect(staggerDelayMs(3, true)).toBe(0);
    expect(() => staggerDelayMs(-1)).toThrow(RangeError);
    expect(cssTransition("opacity", "med", "decel")).toBe(
      `opacity 220ms ${MOTION_EASINGS.decel}`,
    );
    expect(cssTransition("opacity", "med", "decel", true)).toContain("0ms");
  });
});

/* ------------------------------------------------------------------ */
/* Reduced-motion gate                                                 */
/* ------------------------------------------------------------------ */

describe("reduced-motion gate", () => {
  it("OS reduction always wins; in-app toggle only adds", () => {
    expect(resolveReducedMotion({})).toBe(false);
    expect(resolveReducedMotion({ osReducedMotion: true })).toBe(true);
    expect(resolveReducedMotion({ inAppReducedMotion: true })).toBe(true);
    expect(resolveReducedMotion({ rootMotion: "reduced" })).toBe(true);
    expect(resolveReducedMotion({ rootMotion: "full" })).toBe(false);
    expect(
      resolveReducedMotion({ osReducedMotion: true, inAppReducedMotion: false }),
    ).toBe(true);
  });

  it("readReducedMotion uses injected env and survives a throwing matchMedia", () => {
    expect(
      readReducedMotion({ matchMedia: () => ({ matches: true }), rootMotion: "full" }),
    ).toBe(true);
    expect(
      readReducedMotion({ matchMedia: () => ({ matches: false }), rootMotion: "reduced" }),
    ).toBe(true);
    expect(readReducedMotion({ matchMedia: null, rootMotion: null })).toBe(false);
    expect(
      readReducedMotion({
        matchMedia: () => {
          throw new Error("broken WebView");
        },
        rootMotion: "reduced",
      }),
    ).toBe(true);
    // No-arg probe in node: answers instead of throwing.
    expect(typeof readReducedMotion()).toBe("boolean");
  });
});

/* ------------------------------------------------------------------ */
/* Springs                                                             */
/* ------------------------------------------------------------------ */

function simulate(
  preset: keyof typeof SPRING_PRESETS,
  from: number,
  target: number,
  dtMs: number,
  maxMs = 5_000,
): { state: SpringState; peak: number; steps: number } {
  let state = createSpring(from, target);
  let peak = from;
  let steps = 0;
  while (!state.settled && steps * dtMs < maxMs) {
    state = stepSpring(state, SPRING_PRESETS[preset], dtMs);
    peak = Math.max(peak, state.value);
    steps += 1;
  }
  return { state, peak, steps };
}

describe("springs", () => {
  it("presets carry the plan damping ratios", () => {
    expect(SPRING_PRESETS.spatial.dampingRatio).toBeCloseTo(0.9);
    expect(SPRING_PRESETS.effects.dampingRatio).toBe(1.0);
    expect(SPRING_PRESETS.bounce.dampingRatio).toBeGreaterThanOrEqual(0.6);
    expect(SPRING_PRESETS.bounce.dampingRatio).toBeLessThanOrEqual(0.8);
    expect(springDampingCoefficient({ stiffness: 100, dampingRatio: 1 })).toBe(20);
    expect(() => springDampingCoefficient({ stiffness: 0, dampingRatio: 1 })).toThrow(
      RangeError,
    );
  });

  it("effects spring (ζ=1.0) settles without overshoot at 60/90/120Hz", () => {
    for (const hz of [60, 90, 120]) {
      const { state, peak } = simulate("effects", 0, 1, 1000 / hz);
      expect(state.settled).toBe(true);
      expect(state.value).toBe(1);
      expect(peak).toBeLessThanOrEqual(1 + 1e-9);
    }
  });

  it("spatial spring settles; bounce overshoots (hero only)", () => {
    const spatial = simulate("spatial", 0, 100, 1000 / 60);
    expect(spatial.state.settled).toBe(true);
    expect(spatial.state.value).toBe(100);
    const bounce = simulate("bounce", 0, 1, 1000 / 60);
    expect(bounce.state.settled).toBe(true);
    expect(bounce.peak).toBeGreaterThan(1.01);
  });

  it("clamps dt to ≤50ms so a jank spike cannot teleport the value", () => {
    const start = createSpring(0, 100);
    const clamped = stepSpring(start, SPRING_PRESETS.spatial, 5_000);
    const atCap = stepSpring(start, SPRING_PRESETS.spatial, MAX_SPRING_DT_MS);
    expect(clamped).toEqual(atCap);
    expect(stepSpring(start, SPRING_PRESETS.spatial, 0).value).toBe(0);
    expect(() => stepSpring(start, SPRING_PRESETS.spatial, Number.NaN)).toThrow(
      RangeError,
    );
    // Pure: input state untouched.
    expect(start).toEqual({ value: 0, velocity: 0, target: 100, settled: false });
  });

  it("retargeting mid-flight preserves value and velocity (no discontinuity)", () => {
    let state = createSpring(0, 100);
    for (let i = 0; i < 6; i += 1) {
      state = stepSpring(state, SPRING_PRESETS.spatial, 1000 / 60);
    }
    expect(state.velocity).toBeGreaterThan(0);
    const reversed = retargetSpring(state, 0);
    expect(reversed.value).toBe(state.value);
    expect(reversed.velocity).toBe(state.velocity);
    expect(reversed.settled).toBe(false);
    // And it still settles at the new target.
    let s = reversed;
    for (let i = 0; i < 600 && !s.settled; i += 1) {
      s = stepSpring(s, SPRING_PRESETS.spatial, 1000 / 60);
    }
    expect(s).toMatchObject({ value: 0, velocity: 0, settled: true });
  });
});

/* ------------------------------------------------------------------ */
/* Rhyme choreography ≥700ms rule                                      */
/* ------------------------------------------------------------------ */

describe("rhyme choreography", () => {
  it("wait is the remainder of the 700ms freeze, boundary-exact", () => {
    expect(RHYME_MIN_TYPING_PAUSE_MS).toBe(700);
    expect(rhymeChoreographyWaitMs(null, 10_000)).toBe(0);
    expect(rhymeChoreographyWaitMs(10_000, 10_000)).toBe(700);
    expect(rhymeChoreographyWaitMs(10_000, 10_699)).toBe(1);
    expect(rhymeChoreographyWaitMs(10_000, 10_700)).toBe(0);
    expect(rhymeChoreographyWaitMs(10_000, 20_000)).toBe(0);
    // Clock skew (keystroke stamped in the future) = just typed.
    expect(rhymeChoreographyWaitMs(11_000, 10_000)).toBe(700);
    expect(canStartRhymeChoreography(10_000, 10_699)).toBe(false);
    expect(canStartRhymeChoreography(10_000, 10_700)).toBe(true);
  });

  it("stagger sits in the 20–30ms band and items light in reading order", () => {
    expect(RHYME_STAGGER_MS).toBeGreaterThanOrEqual(20);
    expect(RHYME_STAGGER_MS).toBeLessThanOrEqual(30);
    const plan = planRhymeChoreography({
      itemCount: 4,
      lastKeystrokeAtMs: 0,
      nowMs: 5_000,
      trigger: "typing-pause",
    });
    expect(plan.status).toBe("ready");
    expect(plan.startDelayMs).toBe(0);
    expect(plan.items.map((i) => i.delayMs)).toEqual([
      0,
      RHYME_STAGGER_MS,
      2 * RHYME_STAGGER_MS,
      3 * RHYME_STAGGER_MS,
    ]);
    expect(plan.itemDurationMs).toBeLessThanOrEqual(HIGHLIGHT_CROSSFADE_MAX_MS);
    // Stagger caps like the CSS --vp-i cap.
    const long = planRhymeChoreography({
      itemCount: 30,
      lastKeystrokeAtMs: null,
      nowMs: 0,
      trigger: "analysis-enter",
    });
    expect(long.items[29]!.delayMs).toBe(MAX_STAGGER_INDEX * RHYME_STAGGER_MS);
  });

  it("entering analysis view does not bypass a fresh keystroke", () => {
    const plan = planRhymeChoreography({
      itemCount: 3,
      lastKeystrokeAtMs: 10_000,
      nowMs: 10_200,
      trigger: "analysis-enter",
    });
    expect(plan.status).toBe("waiting");
    expect(plan.startDelayMs).toBe(500);
    expect(plan.items[0]!.delayMs).toBe(500);
    expect(plan.items[2]!.delayMs).toBe(500 + 2 * RHYME_STAGGER_MS);
    // Cold entry (no keystroke yet) is ready immediately.
    expect(
      planRhymeChoreography({
        itemCount: 3,
        lastKeystrokeAtMs: null,
        nowMs: 10_200,
        trigger: "analysis-enter",
      }).status,
    ).toBe("ready");
  });

  it("while typing, choreography is blocked with no schedulable items", () => {
    const plan = planRhymeChoreography({
      itemCount: 5,
      lastKeystrokeAtMs: 0,
      nowMs: 60_000, // even with an old stamp, "typing" means typing
      trigger: "typing",
    });
    expect(plan.status).toBe("blocked-typing");
    expect(plan.items).toEqual([]);
    const unstamped = planRhymeChoreography({
      itemCount: 5,
      lastKeystrokeAtMs: null,
      nowMs: 60_000,
      trigger: "typing",
    });
    expect(unstamped.startDelayMs).toBe(700);
  });

  it("reduced motion zeroes stagger/duration but never the 700ms freeze", () => {
    const plan = planRhymeChoreography({
      itemCount: 4,
      lastKeystrokeAtMs: 10_000,
      nowMs: 10_100,
      trigger: "typing-pause",
      reducedMotion: true,
    });
    expect(plan.status).toBe("waiting");
    expect(plan.startDelayMs).toBe(600);
    expect(plan.staggerMs).toBe(0);
    expect(plan.itemDurationMs).toBe(0);
    expect(plan.items.every((i) => i.delayMs === 600 && i.durationMs === 0)).toBe(true);
    expect(() =>
      planRhymeChoreography({
        itemCount: -1,
        lastKeystrokeAtMs: null,
        nowMs: 0,
        trigger: "analysis-enter",
      }),
    ).toThrow(RangeError);
  });
});

/* ------------------------------------------------------------------ */
/* Gesture twins                                                       */
/* ------------------------------------------------------------------ */

describe("gesture twins", () => {
  it("every gesture has a visible button/menu twin and an accessible path", () => {
    expect(GESTURE_IDS).toEqual([
      "swipe-section",
      "drag-reorder",
      "pinch-text-size",
      "edge-swipe-dock",
      "two-finger-tap-undo",
    ]);
    for (const id of GESTURE_IDS) {
      const twin = gestureTwin(id);
      expect(twin).toBe(GESTURE_TWINS[id]);
      expect(twin.buttonTwin.length).toBeGreaterThan(0);
      expect(twin.accessiblePath.length).toBeGreaterThan(0);
    }
  });
});
