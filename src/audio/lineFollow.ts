// VersoPad audio — performance line-follow (S2, phase 2).
//
// Pure math: given tempo, meter and how many bars each lyric line takes,
// work out which line the performer is on. Two entry points share one
// model: currentLineAt (elapsed seconds, e.g. from beat playback or a
// take) and currentLineForBeat (metronome beat index, negative during
// count-in). No browser APIs; fully unit-tested in Node.
//
// Convention: line 0 starts at beat 0 / elapsed = startOffsetSeconds.
// Before that (count-in, intro offset) lineIndex is -1. barsPerLine may
// be fractional: 0.5 = two lines per bar (fast 16-bar verses), 2 = one
// line stretched over two bars (slow hooks).

import {
  clampBpm,
  secondsPerBar,
  secondsPerBeat,
  type TimeSignature,
} from "./music";

export interface LineFollowOptions {
  bpm: number;
  /** Bars per lyric line; fractional allowed. Default 1. */
  barsPerLine?: number;
  /** Meter; only the numerator (beats per bar) matters. Default 4/4. */
  timeSignature?: TimeSignature;
  /** Total lines, when known: enables isComplete / clamping. */
  lineCount?: number;
  /**
   * Seconds before line 0 starts (count-in, beat intro). Elapsed times
   * before this report lineIndex -1. Default 0. (currentLineAt only.)
   */
  startOffsetSeconds?: number;
}

export interface LinePosition {
  /** 0-based current line; -1 before line 0 (count-in / intro). */
  lineIndex: number;
  /** 0..1 through the current line (0 before line 0). */
  lineProgress: number;
  /** Bar within the current line, fractional when barsPerLine < 1. */
  barInLine: number;
  /** Beat within the current bar, 0-based (fractional part = in-beat). */
  beatInBar: number;
  /** Seconds since the current line started (0 before line 0). */
  secondsIntoLine: number;
  /** Seconds until the next line (or until line 0, when lineIndex -1). */
  secondsUntilNextLine: number;
  /** True when lineCount is known and every line has passed. */
  isComplete: boolean;
}

const MIN_BARS_PER_LINE = 0.25;
const MAX_BARS_PER_LINE = 16;

export function clampBarsPerLine(barsPerLine: number | null | undefined): number {
  if (typeof barsPerLine !== "number" || !Number.isFinite(barsPerLine) || barsPerLine <= 0) {
    return 1;
  }
  return Math.min(MAX_BARS_PER_LINE, Math.max(MIN_BARS_PER_LINE, barsPerLine));
}

function beatsPerBar(options: LineFollowOptions): number {
  const n = options.timeSignature?.numerator;
  return typeof n === "number" && Number.isFinite(n) && n >= 1
    ? Math.min(16, Math.floor(n))
    : 4;
}

function validLineCount(options: LineFollowOptions): number | null {
  const n = options.lineCount;
  return typeof n === "number" && Number.isFinite(n) && n > 0
    ? Math.floor(n)
    : null;
}

/** Seconds one line lasts at this tempo/meter/bars-per-line. */
export function lineDurationSeconds(options: LineFollowOptions): number {
  const ts = { numerator: beatsPerBar(options), denominator: 4 };
  return secondsPerBar(clampBpm(options.bpm), ts) * clampBarsPerLine(options.barsPerLine);
}

function startOffset(options: LineFollowOptions): number {
  const offset = options.startOffsetSeconds;
  return typeof offset === "number" && Number.isFinite(offset)
    ? Math.max(0, offset)
    : 0;
}

/** Elapsed time at which `lineIndex` starts (includes start offset). */
export function lineStartSeconds(
  lineIndex: number,
  options: LineFollowOptions,
): number {
  const index = Number.isFinite(lineIndex) ? Math.max(0, Math.floor(lineIndex)) : 0;
  return startOffset(options) + index * lineDurationSeconds(options);
}

function positionFromBeats(
  beatsElapsed: number,
  options: LineFollowOptions,
): LinePosition {
  const bpm = clampBpm(options.bpm);
  const perBar = beatsPerBar(options);
  const beatsPerLine = perBar * clampBarsPerLine(options.barsPerLine);
  const lineSeconds = beatsPerLine * secondsPerBeat(bpm);
  const lineCount = validLineCount(options);

  if (!Number.isFinite(beatsElapsed) || beatsElapsed < 0) {
    const untilStart = Number.isFinite(beatsElapsed)
      ? -beatsElapsed * secondsPerBeat(bpm)
      : 0;
    return {
      lineIndex: -1,
      lineProgress: 0,
      barInLine: 0,
      beatInBar: 0,
      secondsIntoLine: 0,
      secondsUntilNextLine: untilStart,
      isComplete: false,
    };
  }

  const rawLine = Math.floor(beatsElapsed / beatsPerLine);
  const isComplete = lineCount !== null && rawLine >= lineCount;
  const lineIndex = lineCount !== null ? Math.min(rawLine, lineCount - 1) : rawLine;
  const beatsIntoLine = beatsElapsed - lineIndex * beatsPerLine;
  const lineProgress = isComplete
    ? 1
    : Math.min(1, Math.max(0, beatsIntoLine / beatsPerLine));
  return {
    lineIndex,
    lineProgress,
    barInLine: Math.min(beatsIntoLine, beatsPerLine) / perBar,
    beatInBar: beatsElapsed % perBar,
    secondsIntoLine: Math.min(beatsIntoLine, beatsPerLine) * secondsPerBeat(bpm),
    secondsUntilNextLine: isComplete
      ? 0
      : Math.max(0, lineSeconds - beatsIntoLine * secondsPerBeat(bpm)),
    isComplete,
  };
}

/**
 * Which line is current `elapsedSeconds` into the performance.
 * Negative / non-finite elapsed is treated as "not started" (line -1).
 */
export function currentLineAt(
  elapsedSeconds: number,
  options: LineFollowOptions,
): LinePosition {
  const offset = startOffset(options);
  if (!Number.isFinite(elapsedSeconds)) {
    return positionFromBeats(Number.NaN, options);
  }
  const beats = (elapsedSeconds - offset) / secondsPerBeat(clampBpm(options.bpm));
  return positionFromBeats(beats, options);
}

/**
 * Which line a metronome beat index falls in. Negative indices are the
 * count-in and report line -1, matching the click scheduler. Fractional
 * beat positions are accepted (beat 6.5 = halfway through beat 7).
 */
export function currentLineForBeat(
  beatIndex: number,
  options: LineFollowOptions,
): LinePosition {
  return positionFromBeats(beatIndex, options);
}
