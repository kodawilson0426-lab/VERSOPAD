/**
 * Typing gate (identity build LANE 1, BUILD-PAPER §6.6).
 *
 * No animation runs while typing except caret-adjacent ink (rhyme
 * colour updates are effects-token, <= 160ms, and must not move
 * text). The rhyme-choreography freeze already exists in
 * src/design/motion.ts (>= 700ms after a keystroke, reduced motion
 * never shortens it) and is re-exported unchanged; this module
 * generalises it into one gate every lane asks before animating,
 * plus the camera-band contract constants.
 *
 * Camera/focus behaviour itself is NOT touched here — the band is
 * exported as numbers so sheet/toolbar lanes can respect it
 * (sheetCoversCaret in spring.ts) without reimplementing the camera.
 */

import {
  RHYME_MIN_TYPING_PAUSE_MS,
  canStartRhymeChoreography,
  rhymeChoreographyWaitMs,
} from "../design/motion";

export {
  RHYME_MIN_TYPING_PAUSE_MS,
  RHYME_STAGGER_MS,
  canStartRhymeChoreography,
  planRhymeChoreography,
  rhymeChoreographyWaitMs,
} from "../design/motion";
export type {
  RhymeChoreographyInput,
  RhymeChoreographyItem,
  RhymeChoreographyPlan,
  RhymeChoreographyTrigger,
} from "../design/motion";

/** Spatial/choreography motion waits this long after a keystroke. */
export const TYPING_FREEZE_MS = RHYME_MIN_TYPING_PAUSE_MS;

/**
 * Camera band contract (§6.6): the caret/typing line stays within
 * 16-68% of the visible editor height. Read-only constants for
 * lanes that must not cover the caret line; the camera that
 * enforces the band is owned by the editor lane, untouched here.
 */
export const CAMERA_BAND = Object.freeze({ top: 0.16, bottom: 0.68 });

/** True when a caret position (fraction of visible height) is in band. */
export function isInCameraBand(caretFraction: number): boolean {
  if (!Number.isFinite(caretFraction)) {
    throw new RangeError(`caretFraction must be finite, got ${caretFraction}`);
  }
  return caretFraction >= CAMERA_BAND.top && caretFraction <= CAMERA_BAND.bottom;
}

/**
 * What a lane wants to animate:
 *  - "ink": caret-adjacent colour/opacity only, moves no text.
 *    Always allowed, even mid-keystroke (effects token, <= 160ms).
 *  - "choreography": rhyme families lighting, staggered entrances.
 *    Blocked until the 700ms freeze passes.
 *  - "spatial": anything that travels (sheet, card, page, margin).
 *    Blocked until the freeze passes; camera moves additionally
 *    never run during a sheet gesture (caller's gesture state).
 */
export type TypingGateKind = "ink" | "choreography" | "spatial";

export interface TypingGateDecision {
  allowed: boolean;
  /** Ms to wait before asking again; 0 when allowed. */
  waitMs: number;
  kind: TypingGateKind;
}

/**
 * One decision, pure: given the last keystroke time (null = none
 * yet, e.g. entering an analysis view cold), may `kind` animate at
 * `nowMs`? A future lastKeystrokeAt (clock skew) counts as "just
 * typed", never as a negative wait. Reduced motion does not change
 * the gate: the freeze protects the writing, not the animation.
 */
export function typingGateDecision(
  kind: TypingGateKind,
  lastKeystrokeAtMs: number | null,
  nowMs: number,
): TypingGateDecision {
  if (kind === "ink") return { allowed: true, waitMs: 0, kind };
  const waitMs = rhymeChoreographyWaitMs(lastKeystrokeAtMs, nowMs);
  return { allowed: waitMs === 0, waitMs, kind };
}

export function canAnimateWhileTyping(
  kind: TypingGateKind,
  lastKeystrokeAtMs: number | null,
  nowMs: number,
): boolean {
  return typingGateDecision(kind, lastKeystrokeAtMs, nowMs).allowed;
}

/**
 * Stateful gate for a surface: stamp keystrokes as they happen,
 * ask before animating. Clock injectable for tests. Deliberately
 * has no timers — callers schedule their own retry after waitMs,
 * so nothing here can fire motion on its own.
 */
export class TypingGate {
  private lastKeystrokeAtMs: number | null = null;
  private readonly now: () => number;

  constructor(now: () => number = Date.now) {
    this.now = now;
  }

  noteKeystroke(atMs: number = this.now()): void {
    if (!Number.isFinite(atMs)) {
      throw new RangeError(`atMs must be finite, got ${atMs}`);
    }
    this.lastKeystrokeAtMs = atMs;
  }

  get lastKeystrokeAt(): number | null {
    return this.lastKeystrokeAtMs;
  }

  decision(kind: TypingGateKind, atMs: number = this.now()): TypingGateDecision {
    return typingGateDecision(kind, this.lastKeystrokeAtMs, atMs);
  }

  canAnimate(kind: TypingGateKind, atMs: number = this.now()): boolean {
    return this.decision(kind, atMs).allowed;
  }

  /** Rhyme choreography specifically (the original 700ms rule). */
  canStartChoreography(atMs: number = this.now()): boolean {
    return canStartRhymeChoreography(this.lastKeystrokeAtMs, atMs);
  }

  reset(): void {
    this.lastKeystrokeAtMs = null;
  }
}
