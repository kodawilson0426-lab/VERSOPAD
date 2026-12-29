import { describe, expect, it } from "vitest";
import {
  cameraScrollTop,
  typewriterFraction,
} from "../src/editor/camera";

// Container: top=100, height=600 (keyboard-up phone pane).
// Band: top edge 16% => rel 96; bottom edge 68% => rel 408.
const base = {
  scrollTop: 1000,
  containerTop: 100,
  containerHeight: 600,
  maxScrollTop: 5000,
};

describe("cursor camera — band mode (normal canvas)", () => {
  it("holds still while the cursor is inside the band", () => {
    expect(
      cameraScrollTop({ ...base, cursorTop: 300, cursorBottom: 330, mode: "band" }),
    ).toBeNull();
  });

  it("lifts the line when typing runs past the lower band edge", () => {
    // relBottom = 560 > 408: land at 60% of 600 = 360.
    expect(
      cameraScrollTop({ ...base, cursorTop: 630, cursorBottom: 660, mode: "band" }),
    ).toBe(1000 + 560 - 360);
  });

  it("tracks when the cursor is below the visible pane (behind keyboard)", () => {
    expect(
      cameraScrollTop({ ...base, cursorTop: 760, cursorBottom: 790, mode: "band" }),
    ).toBe(1000 + 690 - 360);
  });

  it("brings the cursor back when it is above the band", () => {
    // relTop = 20 < 96: land at 30% of 600 = 180.
    expect(
      cameraScrollTop({ ...base, cursorTop: 120, cursorBottom: 150, mode: "band" }),
    ).toBe(1000 + 20 - 180);
  });

  it("clamps to max scroll and to document top", () => {
    expect(
      cameraScrollTop({
        ...base, scrollTop: 4990, cursorTop: 760, cursorBottom: 790, mode: "band",
      }),
    ).toBe(5000);
    expect(
      cameraScrollTop({
        ...base, scrollTop: 50, cursorTop: 110, cursorBottom: 140, mode: "band",
      }),
    ).toBe(0);
  });

  it("short keyboard-up pane still tracks (height 240)", () => {
    const short = { ...base, containerHeight: 240 };
    // relBottom 230 > 0.68*240=163.2: land 0.6*240=144.
    expect(
      cameraScrollTop({ ...short, cursorTop: 300, cursorBottom: 330, mode: "band" }),
    ).toBe(1000 + 230 - 144);
    expect(
      cameraScrollTop({ ...short, cursorTop: 180, cursorBottom: 210, mode: "band" }),
    ).toBeNull();
  });
});

describe("cursor camera — typewriter mode (Pure Focus)", () => {
  it("holds the line at the typewriter fraction", () => {
    // fraction(600)=0.42 => line top lands at rel 252.
    expect(
      cameraScrollTop({
        ...base, cursorTop: 400, cursorBottom: 430, mode: "typewriter",
      }),
    ).toBe(1000 + 300 - 252);
  });

  it("no move when already on the fraction (no jitter)", () => {
    expect(
      cameraScrollTop({
        ...base, cursorTop: 352, cursorBottom: 382, mode: "typewriter",
      }),
    ).toBeNull();
  });

  it("fraction grows on short panes, capped", () => {
    expect(typewriterFraction(915)).toBe(0.42);
    expect(typewriterFraction(200)).toBeCloseTo(0.48, 5);
    expect(typewriterFraction(120)).toBe(0.55);
    expect(typewriterFraction(0)).toBe(0.42);
  });
});

describe("cursor camera — guards", () => {
  it("rejects non-finite / zero-height input", () => {
    expect(
      cameraScrollTop({ ...base, cursorTop: NaN, cursorBottom: 0, mode: "band" }),
    ).toBeNull();
    expect(
      cameraScrollTop({
        ...base, containerHeight: 0, cursorTop: 0, cursorBottom: 0, mode: "band",
      }),
    ).toBeNull();
  });
});

import { shouldAutoHideChrome } from "../src/screens/canvasWiring";

describe("chrome auto-hide gate (Pure Focus forcing itself open)", () => {
  const off = {
    focusMode: false,
    pureFocus: false,
    toolsOpen: false,
    reducedMotion: false,
  };
  it("normal canvas typing never hides chrome", () => {
    expect(shouldAutoHideChrome(off)).toBe(false);
  });
  it("after exiting Pure Focus, typing does not re-hide chrome", () => {
    // Exit state is exactly the normal-canvas state above.
    expect(shouldAutoHideChrome({ ...off, pureFocus: false })).toBe(false);
  });
  it("only stage-light Focus Mode auto-hides", () => {
    expect(shouldAutoHideChrome({ ...off, focusMode: true })).toBe(true);
    expect(
      shouldAutoHideChrome({ ...off, focusMode: true, pureFocus: true }),
    ).toBe(false);
    expect(
      shouldAutoHideChrome({ ...off, focusMode: true, toolsOpen: true }),
    ).toBe(false);
    expect(
      shouldAutoHideChrome({ ...off, focusMode: true, reducedMotion: true }),
    ).toBe(false);
  });
});
