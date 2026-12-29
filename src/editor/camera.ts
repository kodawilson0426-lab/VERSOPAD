/*
 * Cursor camera — pure scroll math for keeping the typing spot in
 * frame (device bug fix 1.2.1, Jane 2026-12-28: "no camera tracking
 * on the spot the words are typing").
 *
 * Two modes:
 * - "band" (normal canvas): the cursor may roam inside a comfortable
 *   band of the visible editor; the camera moves only when typing
 *   pushes it out of the band (below the keyboard-side edge or above
 *   the top edge). No per-keystroke jitter, no fighting the writer's
 *   own scrolling while they read.
 * - "typewriter" (Pure Focus): the cursor line is held at a fixed
 *   fraction of the visible height, classic typewriter scroll.
 *
 * All inputs are viewport coordinates (getBoundingClientRect /
 * ProseMirror coordsAtPos) plus the container's current scrollTop.
 * Returns the scrollTop to apply, or null when no move is needed.
 */

export type CameraMode = "band" | "typewriter";

/** Band edges as fractions of visible container height. */
export const CAMERA_BAND_TOP = 0.16;
export const CAMERA_BAND_BOTTOM = 0.68;
/** Where the line lands after a band correction. */
export const CAMERA_LAND_TOP = 0.3;
export const CAMERA_LAND_BOTTOM = 0.6;

/**
 * Where the current line sits in Pure Focus, as a fraction of
 * container height. Tall portrait: 42% (context above and below).
 * Short landscape / keyboard-up: keep at least ~96px of context
 * above the line, capped at 55%.
 */
export function typewriterFraction(containerHeight: number): number {
  if (!Number.isFinite(containerHeight) || containerHeight <= 0) return 0.42;
  const minContext = 96 / containerHeight;
  return Math.min(0.55, Math.max(0.42, minContext));
}

export interface CameraInput {
  scrollTop: number;
  /** Viewport Y of the cursor line top (coordsAtPos().top). */
  cursorTop: number;
  /** Viewport Y of the cursor line bottom (coordsAtPos().bottom). */
  cursorBottom: number;
  containerTop: number;
  containerHeight: number;
  mode: CameraMode;
  /** scrollHeight - clientHeight; omit when unknown. */
  maxScrollTop?: number;
}

export function cameraScrollTop(input: CameraInput): number | null {
  const {
    scrollTop,
    cursorTop,
    cursorBottom,
    containerTop,
    containerHeight,
    mode,
    maxScrollTop,
  } = input;
  if (
    ![scrollTop, cursorTop, cursorBottom, containerTop, containerHeight].every(
      Number.isFinite,
    ) ||
    containerHeight <= 0
  ) {
    return null;
  }
  const relTop = cursorTop - containerTop;
  const relBottom = Math.max(relTop, cursorBottom - containerTop);

  let target: number;
  if (mode === "typewriter") {
    target =
      scrollTop + relTop - containerHeight * typewriterFraction(containerHeight);
  } else if (relBottom > containerHeight * CAMERA_BAND_BOTTOM) {
    // Typing ran past the lower band edge (toward/behind the
    // keyboard): lift the line to the landing fraction.
    target = scrollTop + relBottom - containerHeight * CAMERA_LAND_BOTTOM;
  } else if (relTop < containerHeight * CAMERA_BAND_TOP) {
    // Cursor above the band (jumped up, keyboard shrank the pane,
    // deletion pulled text up): bring it back into view.
    target = scrollTop + relTop - containerHeight * CAMERA_LAND_TOP;
  } else {
    return null; // inside the band: camera holds still
  }

  const max =
    maxScrollTop !== undefined && Number.isFinite(maxScrollTop)
      ? Math.max(0, maxScrollTop)
      : Number.POSITIVE_INFINITY;
  const clamped = Math.min(max, Math.max(0, target));
  return Math.abs(clamped - scrollTop) < 2 ? null : clamped;
}
