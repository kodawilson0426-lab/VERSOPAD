/**
 * FLIP transitions (identity build LANE 1, BUILD-PAPER §6.5).
 *
 * First-Last-Invert-Play: the object the writer touched is the
 * object that arrives — Library spine -> page, Board index card ->
 * editor, Word Lab result -> headline, Binder section -> page.
 * Transform/opacity only, so layout work stays off the animation
 * path; the caller measures both rects, this module computes the
 * invert transform and plays it through an injectable `animate`
 * (Element.animate in the WebView, a fake in tests).
 *
 * Reduced motion: FLIP becomes a crossfade of at most
 * REDUCED_MOTION_MAX_MS (§6.7) — same information, no travel.
 * Where FLIP is impossible (different content), lanes fall back to
 * the `page` token, never a generic fade-everything.
 */

import {
  PAD_MOTION_TOKENS,
  padDurationMs,
  type PadMotionName,
} from "./spring";

/** Structural rect: DOMRect satisfies this; tests pass plain objects. */
export interface FlipRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface FlipTransform {
  /** Px to translate the last layout back over the first rect. */
  translateX: number;
  translateY: number;
  /** Scale that makes the last rect match the first rect's size. */
  scaleX: number;
  scaleY: number;
}

function assertRect(rect: FlipRect, name: string): void {
  for (const key of ["left", "top", "width", "height"] as const) {
    if (!Number.isFinite(rect[key])) {
      throw new RangeError(`${name}.${key} must be finite, got ${rect[key]}`);
    }
  }
  if (rect.width <= 0 || rect.height <= 0) {
    throw new RangeError(
      `${name} must have positive size, got ${rect.width}x${rect.height}`,
    );
  }
}

/**
 * Invert step: transform that makes an element laid out at `last`
 * appear exactly over `first` (transform-origin: top left).
 * Playing from this transform to identity is the FLIP.
 */
export function computeFlipTransform(
  first: FlipRect,
  last: FlipRect,
): FlipTransform {
  assertRect(first, "first");
  assertRect(last, "last");
  return {
    translateX: first.left - last.left,
    translateY: first.top - last.top,
    scaleX: first.width / last.width,
    scaleY: first.height / last.height,
  };
}

/** True when first/last are already the same place (skip the FLIP). */
export function isIdentityFlip(transform: FlipTransform, epsilon = 0.5): boolean {
  return (
    Math.abs(transform.translateX) <= epsilon &&
    Math.abs(transform.translateY) <= epsilon &&
    Math.abs(transform.scaleX - 1) <= epsilon / 100 &&
    Math.abs(transform.scaleY - 1) <= epsilon / 100
  );
}

export function flipTransformCss(transform: FlipTransform): string {
  return (
    `translate(${transform.translateX}px, ${transform.translateY}px) ` +
    `scale(${transform.scaleX}, ${transform.scaleY})`
  );
}

export interface FlipKeyframe {
  transform?: string;
  opacity?: number;
  transformOrigin?: string;
}

export interface FlipPlan {
  mode: "flip" | "crossfade" | "none";
  keyframes: FlipKeyframe[];
  durationMs: number;
  /** CSS easing: the pad token's var() (linear() spring + fallback). */
  easing: string;
  token: PadMotionName;
}

export interface FlipOptions {
  /** Motion token; `section` for shelf->pad, `page` otherwise. */
  token?: PadMotionName;
  reducedMotion?: boolean;
  /** Fade the arriving object in over the first part of travel. */
  fadeIn?: boolean;
}

/**
 * Plan a FLIP without touching the DOM. Identity rects plan "none"
 * (caller just shows the destination); reduced motion plans a
 * crossfade; otherwise invert -> identity on the token's spring.
 */
export function planFlip(
  first: FlipRect,
  last: FlipRect,
  options: FlipOptions = {},
): FlipPlan {
  const token = options.token ?? "page";
  const reducedMotion = options.reducedMotion ?? false;
  const transform = computeFlipTransform(first, last);
  if (isIdentityFlip(transform)) {
    return { mode: "none", keyframes: [], durationMs: 0, easing: "linear", token };
  }
  if (reducedMotion) {
    return {
      mode: "crossfade",
      keyframes: [{ opacity: 0 }, { opacity: 1 }],
      durationMs: padDurationMs(token, true),
      easing: `var(${PAD_MOTION_TOKENS[token].easeVar})`,
      token,
    };
  }
  const fadeIn = options.fadeIn ?? false;
  return {
    mode: "flip",
    keyframes: [
      {
        transform: flipTransformCss(transform),
        transformOrigin: "top left",
        ...(fadeIn ? { opacity: 0.6 } : {}),
      },
      {
        transform: "translate(0px, 0px) scale(1, 1)",
        transformOrigin: "top left",
        ...(fadeIn ? { opacity: 1 } : {}),
      },
    ],
    durationMs: padDurationMs(token, false),
    easing: `var(${PAD_MOTION_TOKENS[token].easeVar})`,
    token,
  };
}

/** Minimal structural slice of Element.animate + getBoundingClientRect. */
export interface FlipElement {
  getBoundingClientRect(): FlipRect;
  animate(
    keyframes: FlipKeyframe[],
    options: { duration: number; easing: string; fill?: string },
  ): { finished?: Promise<unknown>; cancel?: () => void };
}

/**
 * Play a planned FLIP on an element already laid out at its final
 * position. Returns the Animation-like handle, or null when the
 * plan is "none". The caller owns measuring `first` before the
 * layout change and `last` after it — measuring here would force
 * the layout this technique exists to avoid.
 */
export function playFlip(
  element: FlipElement,
  first: FlipRect,
  last: FlipRect,
  options: FlipOptions = {},
): { finished?: Promise<unknown>; cancel?: () => void } | null {
  const plan = planFlip(first, last, options);
  if (plan.mode === "none") return null;
  return element.animate(plan.keyframes, {
    duration: plan.durationMs,
    easing: plan.easing,
    fill: "backwards",
  });
}
