// VersoPad performance rehearsal timing (wave 10, lane 7).
//
// Descriptive timing-versus-beat readings for a rehearsal take: where
// performed onsets sit against the (possibly swung) beat grid, how
// that placement is distributed and how it moves across the take,
// how onsets are spaced, and — when the writer supplies the onsets
// they intended — how far each performed onset sits from its paired
// intended onset. Takes can be read side by side so a performer can
// see what changed between attempts.
//
// There is deliberately no grade, score, rank, or "best take" anywhere
// in this module. Ahead-of-the-beat, behind-the-beat, wide-spread,
// drifting, sparse, and dense placements are all ordinary performance
// choices with long traditions behind them; this module describes
// them in counts, shares, and milliseconds and leaves the artistic
// judgement to the performer. The file name keeps the lane's
// "rehearsalScore" label; the readings themselves assign nothing.
//
// Honesty rules (same contract as music/beatGrid.ts and
// engine/flow.ts):
//   - Onsets are measured against the nearest swung grid slot, so a
//     swung delivery reads "on" against a swung grid. Nearest-slot
//     distance alone can hide an onset landing a whole slot early or
//     late, which is why intended (expected) onsets can be supplied:
//     deviation from the intended onset is then described separately
//     from distance to the nearest slot.
//   - Pairing performed to intended onsets is monotonic and greedy
//     (each performed onset, in time order, takes the nearest still
//     unpaired intended onset within the pairing distance). It is a
//     reading aid, not a claim about which syllable was which;
//     unpaired onsets on either side are counted and kept visible
//     rather than forced into pairs.
//   - Seconds convert to beats only through a supplied BPM (the
//     metronome convention: denominator beats). Without a usable
//     BPM, second-based onsets cannot be placed against the grid and
//     are set aside with a note; beat-based onsets still read fully,
//     with millisecond fields null.
//   - Nothing is inferred from text. No onsets means no timing
//     reading, stated plainly.

import {
  MAX_GRID_SYLLABLES,
  alignOnsetsToBeatGrid,
  resolveBeatGrid,
  type NearestGridSlot,
  type NearestSlotOptions,
  type OnsetPlacement,
  type ResolvedBeatGrid,
} from "./beatGrid";

export type { OnsetPlacement };

/** Onset cap per take so a corrupt/huge input cannot allocate unboundedly. */
export const MAX_REHEARSAL_ONSETS = MAX_GRID_SYLLABLES;
/** Takes read side by side in one comparison. */
export const MAX_REHEARSAL_TAKES = 1_000;
/** Bars materialized in a reading; wider spans list touched bars only. */
export const MAX_REHEARSAL_BARS_LISTED = 10_000;

export type RehearsalTimingUnit = "beats" | "seconds";

/**
 * One performed (or intended) onset. A bare number is read in the
 * options' input unit. An object may carry an explicit beat position
 * (which wins) or a time in seconds, plus the lyric line it belongs
 * to and a display label, both passed through untouched.
 */
export type RehearsalOnsetInput =
  | number
  | {
      beat?: number;
      seconds?: number;
      lineIndex?: number;
      label?: string;
    };

export interface RehearsalTimingOptions extends NearestSlotOptions {
  /**
   * Unit bare-number onsets are read in. Default "beats" (beats from
   * the first downbeat; negative is the pickup). "seconds" needs a
   * usable BPM to place onsets against the grid.
   */
  inputUnit?: RehearsalTimingUnit;
  /**
   * Beats subtracted from every onset before reading (e.g. the
   * performance starts two beats into the recording's grid).
   * Default 0.
   */
  startOffsetBeats?: number;
  /**
   * Seconds subtracted from second-based onsets before conversion
   * (count-in / intro). Applies only to onsets given in seconds.
   * Default 0.
   */
  startOffsetSeconds?: number;
  /**
   * Intended onset positions, in the same input conventions as the
   * performed onsets. When supplied, performed onsets are paired to
   * them (see header) and deviation from intention is described
   * alongside distance to the nearest grid slot.
   */
  expectedOnsets?: readonly RehearsalOnsetInput[];
  /**
   * Furthest a performed onset may sit from an intended onset and
   * still pair with it, in beats. Default 1, clamped to 0..16.
   * Beyond it, both onsets stay unpaired and are counted as such.
   */
  maxPairingDistanceBeats?: number;
  /**
   * How performed onsets pair to intended ones. "nearest" (default)
   * is the monotonic greedy described in the header: it absorbs a
   * skipped intended onset without shifting every later pair, at the
   * cost of an extra performed onset sometimes taking the next
   * intended slot. "in-order" pairs the nth performed onset with the
   * nth intended one (still gated by the pairing distance): it keeps
   * syllable identity when counts match, at the cost of one skipped
   * or extra onset shifting the rest. Neither is a claim about which
   * syllable was which; the choice is named in assumptions.
   */
  pairing?: RehearsalPairingMode;
}

export type RehearsalPairingMode = "nearest" | "in-order";

/* ------------------------------------------------------------------ */
/* Reading shapes                                                      */
/* ------------------------------------------------------------------ */

export interface PlacementShares {
  on: number;
  ahead: number;
  behind: number;
}

export interface PlacementCounts {
  on: number;
  ahead: number;
  behind: number;
}

/**
 * Distribution of signed offsets (negative = ahead, positive =
 * behind). Magnitudes are described, never graded: a wide spread is
 * a feel, a narrow one is another.
 */
export interface OffsetStats {
  count: number;
  meanBeats: number;
  medianBeats: number;
  /** Mean/median distance from the reference, direction aside. */
  meanAbsoluteBeats: number;
  medianAbsoluteBeats: number;
  /** Standard deviation of the signed offsets. */
  spreadBeats: number;
  interquartileRangeBeats: number;
  minBeats: number;
  maxBeats: number;
  /** Percentiles of the signed offsets (linear interpolation). */
  p10Beats: number;
  p25Beats: number;
  p75Beats: number;
  p90Beats: number;
  meanMs: number | null;
  medianMs: number | null;
  medianAbsoluteMs: number | null;
  spreadMs: number | null;
  counts: PlacementCounts;
  /** Share of offsets in each placement band; the three sum to 1. */
  shares: PlacementShares;
}

export type RehearsalPlacement = OnsetPlacement | "mixed";

export interface RehearsalEvent {
  /** 0-based position in time order within the take. */
  index: number;
  /** Position in the caller's array, so reordering stays traceable. */
  sourceIndex: number;
  /** Beats from the first downbeat (negative = pickup). */
  beat: number;
  /** Seconds from the first downbeat; null without a BPM. */
  seconds: number | null;
  lineIndex: number | null;
  label: string | null;
  /** Nearest swung grid slot and the signed distance to it. */
  nearest: NearestGridSlot;
  offsetBeats: number;
  offsetMs: number | null;
  placement: OnsetPlacement;
  /** Time since the previous onset in the take; null for the first. */
  gapFromPreviousBeats: number | null;
  gapFromPreviousSeconds: number | null;
  /** Paired intended onset (index into `expected`), or null. */
  expectedIndex: number | null;
  expectedBeat: number | null;
  /** Performed minus intended, in beats; null when unpaired. */
  deviationFromExpectedBeats: number | null;
  deviationFromExpectedMs: number | null;
  deviationPlacement: OnsetPlacement | null;
}

export interface ExpectedOnsetReading {
  /** 0-based position in time order among intended onsets. */
  index: number;
  sourceIndex: number;
  beat: number;
  seconds: number | null;
  lineIndex: number | null;
  label: string | null;
  /** Paired performed event (index into `events`), or null. */
  pairedEventIndex: number | null;
  /** Performed minus intended, in beats; null when unpaired. */
  deviationBeats: number | null;
}

export interface RehearsalDrift {
  /**
   * Least-squares slope of offset against beat position, expressed
   * per bar: how much later (positive) or earlier (negative) onsets
   * sit, bar by bar, across the take. A description of movement,
   * not a tempo verdict — pushing and laying back across a verse
   * are both deliberate feels.
   */
  slopeBeatsPerBar: number;
  slopeMsPerBar: number | null;
  interceptBeats: number;
  /** Fitted offset change from the first onset to the last. */
  fittedChangeBeats: number;
  fittedChangeMs: number | null;
  /** Pearson correlation of offset with position; null if degenerate. */
  correlation: number | null;
  /** Median offset in each half of the take; null under 4 onsets. */
  firstHalfMedianOffsetBeats: number | null;
  secondHalfMedianOffsetBeats: number | null;
  halfMedianShiftBeats: number | null;
  direction: "later-across-take" | "earlier-across-take" | "steady";
}

export interface RehearsalSpacing {
  gapCount: number;
  meanGapBeats: number;
  medianGapBeats: number;
  spreadGapBeats: number;
  minGapBeats: number;
  maxGapBeats: number;
  medianGapSeconds: number | null;
  /** Event after which the longest gap falls (its own index). */
  longestGapAfterEventIndex: number;
  /** Gaps longer than one beat / one full bar: breaths and rests. */
  gapsOverOneBeat: number;
  gapsOverOneBar: number;
  /** Onsets sharing an instant with the previous onset (gap 0). */
  simultaneousOnsets: number;
}

export interface RehearsalBar {
  bar: number;
  isPickup: boolean;
  /** No onset lands in this bar: open space, kept visible. */
  isEmpty: boolean;
  onsetCount: number;
  eventIndexes: readonly number[];
  medianOffsetBeats: number | null;
  medianOffsetMs: number | null;
  shares: PlacementShares | null;
  firstOnsetBeat: number | null;
  lastOnsetBeat: number | null;
  /** Onsets whose nearest slot is a beat / a downbeat. */
  nearestBeatCount: number;
  nearestDownbeatCount: number;
  label: string;
}

export interface RehearsalLine {
  lineIndex: number;
  onsetCount: number;
  eventIndexes: readonly number[];
  firstBeat: number | null;
  lastBeat: number | null;
  medianOffsetBeats: number | null;
  medianOffsetMs: number | null;
  shares: PlacementShares | null;
  pairedCount: number;
  medianDeviationFromExpectedBeats: number | null;
  label: string;
}

export interface RehearsalSummary {
  onsetCount: number;
  /** Onsets set aside as non-finite / unusable. */
  droppedOnsets: number;
  /** Second-based onsets set aside for want of a BPM. */
  droppedWithoutTempo: number;
  expectedCount: number;
  droppedExpectedOnsets: number;
  pairedCount: number;
  unpairedPerformedCount: number;
  unpairedExpectedCount: number;
  /** Paired / intended, a coverage count; null with no intended set. */
  pairedShareOfExpected: number | null;
  /** False when the caller supplied onsets out of time order. */
  inputWasChronological: boolean;
  truncated: boolean;
  firstBeat: number | null;
  lastBeat: number | null;
  durationBeats: number | null;
  durationSeconds: number | null;
  /** Offsets from the nearest grid slot; null with no usable onsets. */
  offsetStats: OffsetStats | null;
  /** Deviations from paired intended onsets; null when none paired. */
  targetDeviationStats: OffsetStats | null;
  placement: RehearsalPlacement | null;
  drift: RehearsalDrift | null;
  spacing: RehearsalSpacing | null;
  barsTouched: number;
  /** Empty bars between the first and last touched bar. */
  emptyBarsBetween: number;
  barsListedTruncated: boolean;
  linesDescribed: number;
  /** Descriptive one-paragraph reading; assigns no grade. */
  label: string;
}

export interface RehearsalTimingReading {
  grid: ResolvedBeatGrid;
  toleranceBeats: number;
  inputUnit: RehearsalTimingUnit;
  maxPairingDistanceBeats: number;
  pairing: RehearsalPairingMode;
  events: readonly RehearsalEvent[];
  expected: readonly ExpectedOnsetReading[];
  bars: readonly RehearsalBar[];
  lines: readonly RehearsalLine[];
  summary: RehearsalSummary;
  assumptions: readonly string[];
  notes: readonly string[];
}

/* ------------------------------------------------------------------ */
/* Small statistics helpers                                            */
/* ------------------------------------------------------------------ */

function medianOf(sorted: readonly number[]): number {
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function percentileOf(sorted: readonly number[], p: number): number {
  if (sorted.length === 1) return sorted[0];
  const rank = p * (sorted.length - 1);
  const low = Math.floor(rank);
  const high = Math.ceil(rank);
  if (low === high) return sorted[low];
  return sorted[low] + (sorted[high] - sorted[low]) * (rank - low);
}

function placementOf(offsetBeats: number, toleranceBeats: number): OnsetPlacement {
  if (Math.abs(offsetBeats) <= toleranceBeats) return "on";
  return offsetBeats < 0 ? "ahead" : "behind";
}

function offsetStats(
  values: readonly number[],
  toleranceBeats: number,
  secondsPerBeat: number | null,
): OffsetStats | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const absoluteSorted = values
    .map((v) => Math.abs(v))
    .sort((a, b) => a - b);
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  const meanAbsolute =
    absoluteSorted.reduce((sum, v) => sum + v, 0) / values.length;
  const spread = Math.sqrt(
    values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length,
  );
  const counts: PlacementCounts = { on: 0, ahead: 0, behind: 0 };
  for (const v of values) counts[placementOf(v, toleranceBeats)] += 1;
  const median = medianOf(sorted);
  const medianAbsolute = medianOf(absoluteSorted);
  const p25 = percentileOf(sorted, 0.25);
  const p75 = percentileOf(sorted, 0.75);
  const toMs = (beats: number): number | null =>
    secondsPerBeat === null ? null : beats * secondsPerBeat * 1000;
  return {
    count: values.length,
    meanBeats: mean,
    medianBeats: median,
    meanAbsoluteBeats: meanAbsolute,
    medianAbsoluteBeats: medianAbsolute,
    spreadBeats: spread,
    interquartileRangeBeats: p75 - p25,
    minBeats: sorted[0],
    maxBeats: sorted[sorted.length - 1],
    p10Beats: percentileOf(sorted, 0.1),
    p25Beats: p25,
    p75Beats: p75,
    p90Beats: percentileOf(sorted, 0.9),
    meanMs: toMs(mean),
    medianMs: toMs(median),
    medianAbsoluteMs: toMs(medianAbsolute),
    spreadMs: toMs(spread),
    counts,
    shares: {
      on: counts.on / values.length,
      ahead: counts.ahead / values.length,
      behind: counts.behind / values.length,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Input normalization                                                 */
/* ------------------------------------------------------------------ */

interface NormalizedOnset {
  beat: number;
  sourceIndex: number;
  lineIndex: number | null;
  label: string | null;
}

interface NormalizeResult {
  onsets: NormalizedOnset[];
  dropped: number;
  droppedWithoutTempo: number;
  invalidLineIndexes: number;
  chronological: boolean;
}

function normalizeOnsets(
  inputs: readonly RehearsalOnsetInput[],
  context: {
    inputUnit: RehearsalTimingUnit;
    secondsPerBeat: number | null;
    startOffsetBeats: number;
    startOffsetSeconds: number;
  },
): NormalizeResult {
  const onsets: NormalizedOnset[] = [];
  let dropped = 0;
  let droppedWithoutTempo = 0;
  let invalidLineIndexes = 0;
  let chronological = true;
  let previousBeat = Number.NEGATIVE_INFINITY;

  inputs.forEach((input, sourceIndex) => {
    let beat: number | null = null;
    let lineIndex: number | null = null;
    let label: string | null = null;

    const fromSeconds = (seconds: number): number | null => {
      if (!Number.isFinite(seconds)) return null;
      if (context.secondsPerBeat === null) {
        droppedWithoutTempo += 1;
        return null;
      }
      return (
        (seconds - context.startOffsetSeconds) / context.secondsPerBeat -
        context.startOffsetBeats
      );
    };
    const fromBeat = (value: number): number | null =>
      Number.isFinite(value) ? value - context.startOffsetBeats : null;

    if (typeof input === "number") {
      beat =
        context.inputUnit === "seconds" ? fromSeconds(input) : fromBeat(input);
    } else if (input !== null && typeof input === "object") {
      if (input.lineIndex !== undefined) {
        if (
          typeof input.lineIndex === "number" &&
          Number.isInteger(input.lineIndex) &&
          input.lineIndex >= 0
        ) {
          lineIndex = input.lineIndex;
        } else {
          invalidLineIndexes += 1;
        }
      }
      if (typeof input.label === "string" && input.label.trim() !== "") {
        label = input.label;
      }
      // An explicit beat position wins over seconds when both ride along.
      if (input.beat !== undefined) beat = fromBeat(input.beat);
      else if (input.seconds !== undefined) beat = fromSeconds(input.seconds);
    }

    if (beat === null || !Number.isFinite(beat)) {
      // fromSeconds already counted the no-tempo case; everything
      // else unusable lands in the plain dropped count.
      if (
        !(
          context.secondsPerBeat === null &&
          ((typeof input === "number" && context.inputUnit === "seconds" && Number.isFinite(input)) ||
            (typeof input === "object" &&
              input !== null &&
              input.beat === undefined &&
              typeof input.seconds === "number" &&
              Number.isFinite(input.seconds)))
        )
      ) {
        dropped += 1;
      }
      return;
    }
    if (beat < previousBeat) chronological = false;
    previousBeat = beat;
    onsets.push({ beat, sourceIndex, lineIndex, label });
  });

  return { onsets, dropped, droppedWithoutTempo, invalidLineIndexes, chronological };
}

function sortOnsets(onsets: NormalizedOnset[]): NormalizedOnset[] {
  return [...onsets].sort(
    (a, b) => a.beat - b.beat || a.sourceIndex - b.sourceIndex,
  );
}

/* ------------------------------------------------------------------ */
/* Pairing performed to intended onsets                                */
/* ------------------------------------------------------------------ */

/**
 * Monotonic greedy pairing: performed onsets in time order each take
 * the nearest still-unpaired intended onset, provided it sits within
 * the pairing distance. Intended onsets left behind by more than the
 * pairing distance stay unpaired, as do performed onsets with no
 * intended onset near them. Returns, per performed index, the
 * intended index or null. Linear in the size of both lists.
 */
function pairOnsets(
  performedBeats: readonly number[],
  expectedBeats: readonly number[],
  maxDistanceBeats: number,
  mode: RehearsalPairingMode,
): (number | null)[] {
  const pairing: (number | null)[] = performedBeats.map(() => null);
  if (mode === "in-order") {
    const shared = Math.min(performedBeats.length, expectedBeats.length);
    for (let i = 0; i < shared; i++) {
      if (Math.abs(performedBeats[i] - expectedBeats[i]) <= maxDistanceBeats) {
        pairing[i] = i;
      }
    }
    return pairing;
  }
  let e = 0;
  for (let p = 0; p < performedBeats.length; p++) {
    const beat = performedBeats[p];
    // Intended onsets too far behind this performed onset can never
    // pair with it or any later one; leave them unpaired.
    while (e < expectedBeats.length && expectedBeats[e] < beat - maxDistanceBeats) {
      e += 1;
    }
    if (e >= expectedBeats.length) break;
    // Advance past intended onsets that a later one sits closer to.
    // A skipped intended onset is farther from every later performed
    // onset than from this one, so skipping is final. Ties keep the
    // earlier intended onset.
    while (
      e + 1 < expectedBeats.length &&
      Math.abs(expectedBeats[e + 1] - beat) < Math.abs(expectedBeats[e] - beat)
    ) {
      e += 1;
    }
    if (Math.abs(expectedBeats[e] - beat) <= maxDistanceBeats) {
      pairing[p] = e;
      e += 1;
    }
    // Otherwise the nearest intended onset is still ahead beyond the
    // pairing distance; a later performed onset may reach it.
  }
  return pairing;
}

/* ------------------------------------------------------------------ */
/* Drift and spacing                                                   */
/* ------------------------------------------------------------------ */

function driftOf(
  events: readonly RehearsalEvent[],
  beatsPerBar: number,
  toleranceBeats: number,
  secondsPerBeat: number | null,
): RehearsalDrift | null {
  if (events.length < 2) return null;
  const n = events.length;
  const meanBeat = events.reduce((s, e) => s + e.beat, 0) / n;
  const meanOffset = events.reduce((s, e) => s + e.offsetBeats, 0) / n;
  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  for (const event of events) {
    const dx = event.beat - meanBeat;
    const dy = event.offsetBeats - meanOffset;
    sxx += dx * dx;
    sxy += dx * dy;
    syy += dy * dy;
  }
  if (sxx === 0) return null; // every onset at one instant: no span
  const slopePerBeat = sxy / sxx;
  const intercept = meanOffset - slopePerBeat * meanBeat;
  const duration = events[n - 1].beat - events[0].beat;
  const fittedChange = slopePerBeat * duration;
  const correlation =
    syy === 0 ? null : sxy / Math.sqrt(sxx * syy);

  let firstHalfMedian: number | null = null;
  let secondHalfMedian: number | null = null;
  let halfShift: number | null = null;
  if (n >= 4) {
    const half = Math.floor(n / 2);
    const first = events
      .slice(0, half)
      .map((e) => e.offsetBeats)
      .sort((a, b) => a - b);
    const second = events
      .slice(half)
      .map((e) => e.offsetBeats)
      .sort((a, b) => a - b);
    firstHalfMedian = medianOf(first);
    secondHalfMedian = medianOf(second);
    halfShift = secondHalfMedian - firstHalfMedian;
  }

  const toMs = (beats: number): number | null =>
    secondsPerBeat === null ? null : beats * secondsPerBeat * 1000;
  return {
    slopeBeatsPerBar: slopePerBeat * beatsPerBar,
    slopeMsPerBar: toMs(slopePerBeat * beatsPerBar),
    interceptBeats: intercept,
    fittedChangeBeats: fittedChange,
    fittedChangeMs: toMs(fittedChange),
    correlation,
    firstHalfMedianOffsetBeats: firstHalfMedian,
    secondHalfMedianOffsetBeats: secondHalfMedian,
    halfMedianShiftBeats: halfShift,
    direction:
      Math.abs(fittedChange) <= toleranceBeats
        ? "steady"
        : fittedChange > 0
          ? "later-across-take"
          : "earlier-across-take",
  };
}

function spacingOf(
  events: readonly RehearsalEvent[],
  beatsPerBar: number,
  secondsPerBeat: number | null,
): RehearsalSpacing | null {
  if (events.length < 2) return null;
  const gaps: number[] = [];
  let longestGap = Number.NEGATIVE_INFINITY;
  let longestGapAfter = 0;
  for (let i = 1; i < events.length; i++) {
    const gap = events[i].beat - events[i - 1].beat;
    gaps.push(gap);
    if (gap > longestGap) {
      longestGap = gap;
      longestGapAfter = i - 1;
    }
  }
  const sorted = [...gaps].sort((a, b) => a - b);
  const mean = gaps.reduce((s, g) => s + g, 0) / gaps.length;
  const median = medianOf(sorted);
  return {
    gapCount: gaps.length,
    meanGapBeats: mean,
    medianGapBeats: median,
    spreadGapBeats: Math.sqrt(
      gaps.reduce((s, g) => s + (g - mean) ** 2, 0) / gaps.length,
    ),
    minGapBeats: sorted[0],
    maxGapBeats: sorted[sorted.length - 1],
    medianGapSeconds:
      secondsPerBeat === null ? null : median * secondsPerBeat,
    longestGapAfterEventIndex: longestGapAfter,
    gapsOverOneBeat: gaps.filter((g) => g > 1).length,
    gapsOverOneBar: gaps.filter((g) => g > beatsPerBar).length,
    simultaneousOnsets: gaps.filter((g) => g === 0).length,
  };
}

/* ------------------------------------------------------------------ */
/* Plain-language offset description                                   */
/* ------------------------------------------------------------------ */

export interface FormatTimingOffsetOptions {
  bpm?: number | null;
  toleranceBeats?: number;
}

/**
 * One offset in plain words: "on the nearest slot",
 * "32 ms behind the nearest slot", "0.08 beats ahead of the nearest
 * slot". Milliseconds need a BPM; without one the reading stays in
 * beats rather than inventing a tempo.
 */
export function formatTimingOffset(
  offsetBeats: number,
  options: FormatTimingOffsetOptions = {},
): string {
  if (typeof offsetBeats !== "number" || !Number.isFinite(offsetBeats)) {
    return "placement not described";
  }
  const tolerance =
    typeof options.toleranceBeats === "number" &&
    Number.isFinite(options.toleranceBeats) &&
    options.toleranceBeats >= 0
      ? Math.min(0.25, options.toleranceBeats)
      : 0.03;
  const placement = placementOf(offsetBeats, tolerance);
  if (placement === "on") return "on the nearest slot";
  const bpm =
    typeof options.bpm === "number" &&
    Number.isFinite(options.bpm) &&
    options.bpm > 0
      ? options.bpm
      : null;
  const amount =
    bpm === null
      ? `${Math.abs(offsetBeats).toFixed(2)} beats`
      : `${Math.abs((offsetBeats * 60_000) / bpm).toFixed(0)} ms`;
  return `${amount} ${placement} ${placement === "ahead" ? "of" : ""} the nearest slot`.replace(
    "  ",
    " ",
  );
}

/* ------------------------------------------------------------------ */
/* The take reading                                                    */
/* ------------------------------------------------------------------ */

function resolveOffsetOption(
  value: number | undefined,
  name: string,
  notes: string[],
): number {
  if (value === undefined) return 0;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  notes.push(`${name} ${String(value)} is not a usable number; read as 0.`);
  return 0;
}

/**
 * Describe one rehearsal take's timing against the beat grid.
 * Performed onsets are the only required input; intended onsets,
 * line assignments, swing, meter, and tempo sharpen the reading when
 * the caller has them. Pure and deterministic.
 */
export function describeRehearsalTiming(
  onsets: readonly RehearsalOnsetInput[],
  options: RehearsalTimingOptions = {},
): RehearsalTimingReading {
  const grid = resolveBeatGrid(options);
  const notes: string[] = [...grid.notes];
  const assumptions: string[] = [
    "Each onset is measured against its nearest swung grid slot; ahead, on, and behind describe placement, and no grade is assigned to any of them.",
  ];

  const inputUnit: RehearsalTimingUnit =
    options.inputUnit === "seconds" ? "seconds" : "beats";
  if (
    options.inputUnit !== undefined &&
    options.inputUnit !== "beats" &&
    options.inputUnit !== "seconds"
  ) {
    notes.push(
      `Input unit "${String(options.inputUnit)}" is not beats or seconds; onsets are read in beats.`,
    );
  }
  const startOffsetBeats = resolveOffsetOption(
    options.startOffsetBeats,
    "Start offset (beats)",
    notes,
  );
  const startOffsetSeconds = resolveOffsetOption(
    options.startOffsetSeconds,
    "Start offset (seconds)",
    notes,
  );
  if (startOffsetBeats !== 0 || startOffsetSeconds !== 0) {
    assumptions.push(
      "Start offsets are subtracted before reading, so beat 0 is the first downbeat of the performance, not of the recording.",
    );
  }

  let maxPairingDistanceBeats = 1;
  if (options.maxPairingDistanceBeats !== undefined) {
    const value = options.maxPairingDistanceBeats;
    if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
      maxPairingDistanceBeats = Math.min(16, value);
      if (maxPairingDistanceBeats !== value) {
        notes.push(
          `Pairing distance ${value} beats was read as ${maxPairingDistanceBeats} (range 0–16).`,
        );
      }
    } else {
      notes.push(
        `Pairing distance ${String(value)} is not usable; readings pair within 1 beat.`,
      );
    }
  }

  const pairingMode: RehearsalPairingMode =
    options.pairing === "in-order" ? "in-order" : "nearest";
  if (
    options.pairing !== undefined &&
    options.pairing !== "nearest" &&
    options.pairing !== "in-order"
  ) {
    notes.push(
      `Pairing mode "${String(options.pairing)}" is not nearest or in-order; readings pair by nearest intended onset.`,
    );
  }

  const context = {
    inputUnit,
    secondsPerBeat: grid.secondsPerBeat,
    startOffsetBeats,
    startOffsetSeconds,
  };
  const performed = normalizeOnsets(onsets ?? [], context);
  const expectedRaw =
    options.expectedOnsets === undefined
      ? null
      : normalizeOnsets(options.expectedOnsets, context);

  if (performed.dropped > 0) {
    notes.push(
      `${performed.dropped} performed onset(s) were not usable numbers and were left out.`,
    );
  }
  if (performed.droppedWithoutTempo > 0) {
    notes.push(
      `${performed.droppedWithoutTempo} performed onset(s) arrived in seconds with no usable BPM to place them against the grid; they are left out rather than guessed.`,
    );
  }
  if (expectedRaw !== null && expectedRaw.dropped + expectedRaw.droppedWithoutTempo > 0) {
    notes.push(
      `${expectedRaw.dropped + expectedRaw.droppedWithoutTempo} intended onset(s) were not usable and were left out of pairing.`,
    );
  }
  const invalidLineIndexes =
    performed.invalidLineIndexes + (expectedRaw?.invalidLineIndexes ?? 0);
  if (invalidLineIndexes > 0) {
    notes.push(
      `${invalidLineIndexes} line assignment(s) were not whole numbers from 0 up and were set aside; the onsets themselves still read.`,
    );
  }
  if (!performed.chronological) {
    notes.push(
      "Performed onsets arrived out of time order; the reading follows performance time and keeps each onset's source position.",
    );
  }

  let sortedPerformed = sortOnsets(performed.onsets);
  let truncated = false;
  if (sortedPerformed.length > MAX_REHEARSAL_ONSETS) {
    sortedPerformed = sortedPerformed.slice(0, MAX_REHEARSAL_ONSETS);
    truncated = true;
    notes.push(
      `The take was capped at the earliest ${MAX_REHEARSAL_ONSETS} onsets for this reading.`,
    );
  }
  let sortedExpected = expectedRaw === null ? [] : sortOnsets(expectedRaw.onsets);
  if (sortedExpected.length > MAX_REHEARSAL_ONSETS) {
    sortedExpected = sortedExpected.slice(0, MAX_REHEARSAL_ONSETS);
    truncated = true;
    notes.push(
      `Intended onsets were capped at the earliest ${MAX_REHEARSAL_ONSETS} for pairing.`,
    );
  }
  if (expectedRaw !== null) {
    assumptions.push(
      pairingMode === "in-order"
        ? `The nth performed onset pairs with the nth intended onset when they sit within ${maxPairingDistanceBeats} beat${maxPairingDistanceBeats === 1 ? "" : "s"}; pairing is a reading aid, not a claim about which syllable was which.`
        : `Performed onsets pair to the nearest still-unpaired intended onset within ${maxPairingDistanceBeats} beat${maxPairingDistanceBeats === 1 ? "" : "s"}, in time order; pairing is a reading aid, not a claim about which syllable was which.`,
    );
  } else if (sortedPerformed.length > 0) {
    notes.push(
      "No intended onsets supplied: placement is described against the nearest grid slot only, which cannot show an onset landing a whole slot early or late.",
    );
  }
  if (grid.swing > 0 && grid.subdivision !== "triplets" && grid.subdivision !== "off") {
    assumptions.push(
      "Reference slots carry the swing, so a swung delivery reads on the slot rather than behind a straight one.",
    );
  }

  // Batch alignment reuses the beat grid's swung-slot measurement.
  const alignment = alignOnsetsToBeatGrid(
    sortedPerformed.map((o) => o.beat),
    options,
  );
  const toleranceBeats = alignment.toleranceBeats;
  const spb = grid.secondsPerBeat;
  const beatsPerBar = grid.timeSignature.numerator;

  const pairing = pairOnsets(
    sortedPerformed.map((o) => o.beat),
    sortedExpected.map((o) => o.beat),
    maxPairingDistanceBeats,
    pairingMode,
  );

  const events: RehearsalEvent[] = sortedPerformed.map((onset, index) => {
    const nearest = alignment.onsets[index].nearest;
    const expectedIndex = pairing[index];
    const expectedBeat =
      expectedIndex === null ? null : sortedExpected[expectedIndex].beat;
    const deviation =
      expectedBeat === null ? null : onset.beat - expectedBeat;
    const previous = index > 0 ? sortedPerformed[index - 1].beat : null;
    const gap = previous === null ? null : onset.beat - previous;
    return {
      index,
      sourceIndex: onset.sourceIndex,
      beat: onset.beat,
      seconds: spb === null ? null : onset.beat * spb,
      lineIndex: onset.lineIndex,
      label: onset.label,
      nearest,
      offsetBeats: nearest.offsetBeats,
      offsetMs: nearest.offsetMs,
      placement: nearest.placement,
      gapFromPreviousBeats: gap,
      gapFromPreviousSeconds:
        gap === null || spb === null ? null : gap * spb,
      expectedIndex,
      expectedBeat,
      deviationFromExpectedBeats: deviation,
      deviationFromExpectedMs:
        deviation === null || spb === null ? null : deviation * spb * 1000,
      deviationPlacement:
        deviation === null ? null : placementOf(deviation, toleranceBeats),
    };
  });

  const pairedEventByExpected = new Map<number, number>();
  events.forEach((event) => {
    if (event.expectedIndex !== null) {
      pairedEventByExpected.set(event.expectedIndex, event.index);
    }
  });
  const expected: ExpectedOnsetReading[] = sortedExpected.map((onset, index) => {
    const pairedEventIndex = pairedEventByExpected.get(index) ?? null;
    return {
      index,
      sourceIndex: onset.sourceIndex,
      beat: onset.beat,
      seconds: spb === null ? null : onset.beat * spb,
      lineIndex: onset.lineIndex,
      label: onset.label,
      pairedEventIndex,
      deviationBeats:
        pairedEventIndex === null
          ? null
          : events[pairedEventIndex].beat - onset.beat,
    };
  });

  const offsetStatsResult = offsetStats(
    events.map((e) => e.offsetBeats),
    toleranceBeats,
    spb,
  );
  const deviations = events
    .map((e) => e.deviationFromExpectedBeats)
    .filter((d): d is number => d !== null);
  const targetDeviationStats = offsetStats(deviations, toleranceBeats, spb);
  const pairedCount = deviations.length;

  const placement: RehearsalPlacement | null =
    offsetStatsResult === null
      ? null
      : offsetStatsResult.shares.ahead >= 0.25 &&
          offsetStatsResult.shares.behind >= 0.25
        ? "mixed"
        : placementOf(offsetStatsResult.medianBeats, toleranceBeats);

  const drift = driftOf(events, beatsPerBar, toleranceBeats, spb);
  const spacing = spacingOf(events, beatsPerBar, spb);

  /* Bars: assigned by the onset's own beat, not its nearest slot, so
     an onset a hair before a barline stays in the bar it sounded in. */
  const barOfBeat = (beat: number): number =>
    grid.startBar + Math.floor(beat / beatsPerBar);
  const eventsByBar = new Map<number, RehearsalEvent[]>();
  for (const event of events) {
    const bar = barOfBeat(event.beat);
    const group = eventsByBar.get(bar);
    if (group) group.push(event);
    else eventsByBar.set(bar, [event]);
  }
  const touchedBars = [...eventsByBar.keys()].sort((a, b) => a - b);
  const barsTouched = touchedBars.length;
  const emptyBarsBetween =
    barsTouched === 0
      ? 0
      : touchedBars[barsTouched - 1] - touchedBars[0] + 1 - barsTouched;
  const barRange =
    barsTouched === 0 ? 0 : touchedBars[barsTouched - 1] - touchedBars[0] + 1;
  const barsListedTruncated = barRange > MAX_REHEARSAL_BARS_LISTED;
  if (barsListedTruncated) {
    notes.push(
      `The take spans ${barRange} bars; only the ${barsTouched} bars carrying onsets are listed, and empty bars between them are counted in the summary.`,
    );
  }
  const listedBarNumbers = barsListedTruncated
    ? touchedBars
    : barsTouched === 0
      ? []
      : Array.from(
          { length: barRange },
          (_, i) => touchedBars[0] + i,
        );
  const bars: RehearsalBar[] = listedBarNumbers.map((bar) => {
    const inBar = eventsByBar.get(bar) ?? [];
    const stats = offsetStats(
      inBar.map((e) => e.offsetBeats),
      toleranceBeats,
      spb,
    );
    const isPickup = bar < grid.startBar;
    const barName = isPickup ? "Pickup bar" : `Bar ${bar + 1}`;
    return {
      bar,
      isPickup,
      isEmpty: inBar.length === 0,
      onsetCount: inBar.length,
      eventIndexes: inBar.map((e) => e.index),
      medianOffsetBeats: stats?.medianBeats ?? null,
      medianOffsetMs: stats?.medianMs ?? null,
      shares: stats?.shares ?? null,
      firstOnsetBeat: inBar.length > 0 ? inBar[0].beat : null,
      lastOnsetBeat: inBar.length > 0 ? inBar[inBar.length - 1].beat : null,
      nearestBeatCount: inBar.filter((e) => e.nearest.slot.onBeat).length,
      nearestDownbeatCount: inBar.filter((e) => e.nearest.slot.onDownbeat)
        .length,
      label:
        inBar.length === 0
          ? `${barName}: no onsets; open space in the take.`
          : `${barName}: ${inBar.length} onset${inBar.length === 1 ? "" : "s"}, median ${formatTimingOffset(stats?.medianBeats ?? 0, { bpm: grid.bpm, toleranceBeats })}.`,
    };
  });

  /* Lines: every line either side names, performed or intended. */
  const lineIndexes = new Set<number>();
  for (const event of events) {
    if (event.lineIndex !== null) lineIndexes.add(event.lineIndex);
  }
  for (const onset of expected) {
    if (onset.lineIndex !== null) lineIndexes.add(onset.lineIndex);
  }
  const eventsByLine = new Map<number, RehearsalEvent[]>();
  for (const event of events) {
    if (event.lineIndex === null) continue;
    const group = eventsByLine.get(event.lineIndex);
    if (group) group.push(event);
    else eventsByLine.set(event.lineIndex, [event]);
  }
  const lines: RehearsalLine[] = [...lineIndexes]
    .sort((a, b) => a - b)
    .map((lineIndex) => {
      const inLine = eventsByLine.get(lineIndex) ?? [];
      const stats = offsetStats(
        inLine.map((e) => e.offsetBeats),
        toleranceBeats,
        spb,
      );
      const lineDeviations = inLine
        .map((e) => e.deviationFromExpectedBeats)
        .filter((d): d is number => d !== null);
      const deviationStats = offsetStats(lineDeviations, toleranceBeats, spb);
      return {
        lineIndex,
        onsetCount: inLine.length,
        eventIndexes: inLine.map((e) => e.index),
        firstBeat: inLine.length > 0 ? inLine[0].beat : null,
        lastBeat: inLine.length > 0 ? inLine[inLine.length - 1].beat : null,
        medianOffsetBeats: stats?.medianBeats ?? null,
        medianOffsetMs: stats?.medianMs ?? null,
        shares: stats?.shares ?? null,
        pairedCount: lineDeviations.length,
        medianDeviationFromExpectedBeats: deviationStats?.medianBeats ?? null,
        label:
          inLine.length === 0
            ? `Line ${lineIndex + 1}: intended onsets are named here, but no performed onset carries this line.`
            : `Line ${lineIndex + 1}: ${inLine.length} onset${inLine.length === 1 ? "" : "s"}, median ${formatTimingOffset(stats?.medianBeats ?? 0, { bpm: grid.bpm, toleranceBeats })}.`,
      };
    });

  const firstBeat = events.length > 0 ? events[0].beat : null;
  const lastBeat = events.length > 0 ? events[events.length - 1].beat : null;
  const durationBeats =
    firstBeat === null || lastBeat === null ? null : lastBeat - firstBeat;

  let label: string;
  if (events.length === 0) {
    label =
      "No usable performed onsets: timing against the beat is not described. Supply onset positions in beats, or in seconds with a BPM.";
  } else if (offsetStatsResult !== null) {
    const medianText = formatTimingOffset(offsetStatsResult.medianBeats, {
      bpm: grid.bpm,
      toleranceBeats,
    });
    const spreadText =
      offsetStatsResult.spreadMs === null
        ? `spread ${offsetStatsResult.spreadBeats.toFixed(2)} beats`
        : `spread ${offsetStatsResult.spreadMs.toFixed(0)} ms`;
    const shareText = `ahead/on/behind shares ${offsetStatsResult.shares.ahead.toFixed(2)}/${offsetStatsResult.shares.on.toFixed(2)}/${offsetStatsResult.shares.behind.toFixed(2)}`;
    const placementText =
      placement === "mixed"
        ? "onsets sit both ahead of and behind the nearest slots"
        : `onsets sit ${placement === "on" ? "on" : `${placement} of`} the nearest slots`;
    const driftText =
      drift === null || drift.direction === "steady"
        ? ""
        : `; placement moves ${drift.direction === "later-across-take" ? "later" : "earlier"} across the take (fitted change ${drift.fittedChangeMs === null ? `${Math.abs(drift.fittedChangeBeats).toFixed(2)} beats` : `${Math.abs(drift.fittedChangeMs).toFixed(0)} ms`})`;
    const targetText =
      expectedRaw === null
        ? ""
        : `; ${pairedCount} of ${expected.length} intended onsets paired within ${maxPairingDistanceBeats} beat${maxPairingDistanceBeats === 1 ? "" : "s"}${targetDeviationStats === null ? "" : `, median deviation ${formatTimingOffset(targetDeviationStats.medianBeats, { bpm: grid.bpm, toleranceBeats }).replace("nearest slot", "the intended onset")}`}`;
    label = `${events.length} onset${events.length === 1 ? "" : "s"} over ${barsTouched} bar${barsTouched === 1 ? "" : "s"}: ${placementText} (median ${medianText}, ${spreadText}, ${shareText})${driftText}${targetText}. Timing is described against the grid; no grade is assigned.`;
  } else {
    label = "Timing against the beat is not described.";
  }

  const summary: RehearsalSummary = {
    onsetCount: events.length,
    droppedOnsets: performed.dropped,
    droppedWithoutTempo: performed.droppedWithoutTempo,
    expectedCount: expected.length,
    droppedExpectedOnsets:
      expectedRaw === null
        ? 0
        : expectedRaw.dropped + expectedRaw.droppedWithoutTempo,
    pairedCount,
    unpairedPerformedCount: events.length - pairedCount,
    unpairedExpectedCount: expected.length - pairedCount,
    pairedShareOfExpected:
      expectedRaw === null || expected.length === 0
        ? null
        : pairedCount / expected.length,
    inputWasChronological: performed.chronological,
    truncated,
    firstBeat,
    lastBeat,
    durationBeats,
    durationSeconds:
      durationBeats === null || spb === null ? null : durationBeats * spb,
    offsetStats: offsetStatsResult,
    targetDeviationStats,
    placement,
    drift,
    spacing,
    barsTouched,
    emptyBarsBetween,
    barsListedTruncated,
    linesDescribed: lines.length,
    label,
  };

  return {
    grid,
    toleranceBeats,
    inputUnit,
    maxPairingDistanceBeats,
    pairing: pairingMode,
    events,
    expected,
    bars,
    lines,
    summary,
    assumptions,
    notes: [...new Set(notes)],
  };
}

/* ------------------------------------------------------------------ */
/* Takes side by side                                                  */
/* ------------------------------------------------------------------ */

export interface RehearsalTakeInput {
  label?: string;
  onsets: readonly RehearsalOnsetInput[];
  /** Per-take intended onsets; falls back to the shared options'. */
  expectedOnsets?: readonly RehearsalOnsetInput[];
}

export interface RehearsalTakeReading {
  index: number;
  label: string;
  reading: RehearsalTimingReading;
  onsetCount: number;
  medianOffsetBeats: number | null;
  medianOffsetMs: number | null;
  spreadBeats: number | null;
  shares: PlacementShares | null;
  placement: RehearsalPlacement | null;
  driftDirection: RehearsalDrift["direction"] | null;
  pairedShareOfExpected: number | null;
}

export interface RehearsalTakeChange {
  fromIndex: number;
  toIndex: number;
  /** Later take's median offset minus the earlier take's. */
  medianOffsetShiftBeats: number | null;
  medianOffsetShiftMs: number | null;
  spreadChangeBeats: number | null;
  onShareChange: number | null;
  pairedShareChange: number | null;
}

export interface RehearsalTakeComparison {
  /** Takes in the order supplied; the order carries no ranking. */
  takes: readonly RehearsalTakeReading[];
  /** Change between consecutive takes, described, never scored. */
  consecutiveChanges: readonly RehearsalTakeChange[];
  /** Widest gap between any two takes' median offsets. */
  medianOffsetRangeBeats: number | null;
  label: string;
  notes: readonly string[];
}

/**
 * Read several takes against the same grid and describe how the
 * placement moved from one to the next. No take is singled out as
 * the one to keep: a performer may be rehearsing toward the grid,
 * away from it, or around it, and only they know which.
 */
export function compareRehearsalTakes(
  takes: readonly RehearsalTakeInput[],
  options: RehearsalTimingOptions = {},
): RehearsalTakeComparison {
  const notes: string[] = [];
  let usable = takes ?? [];
  if (usable.length > MAX_REHEARSAL_TAKES) {
    usable = usable.slice(0, MAX_REHEARSAL_TAKES);
    notes.push(
      `Comparison was capped at the first ${MAX_REHEARSAL_TAKES} takes.`,
    );
  }

  const readings: RehearsalTakeReading[] = usable.map((take, index) => {
    const reading = describeRehearsalTiming(take.onsets ?? [], {
      ...options,
      expectedOnsets: take.expectedOnsets ?? options.expectedOnsets,
    });
    const stats = reading.summary.offsetStats;
    return {
      index,
      label:
        typeof take.label === "string" && take.label.trim() !== ""
          ? take.label
          : `Take ${index + 1}`,
      reading,
      onsetCount: reading.summary.onsetCount,
      medianOffsetBeats: stats?.medianBeats ?? null,
      medianOffsetMs: stats?.medianMs ?? null,
      spreadBeats: stats?.spreadBeats ?? null,
      shares: stats?.shares ?? null,
      placement: reading.summary.placement,
      driftDirection: reading.summary.drift?.direction ?? null,
      pairedShareOfExpected: reading.summary.pairedShareOfExpected,
    };
  });

  const difference = (
    later: number | null,
    earlier: number | null,
  ): number | null =>
    later === null || earlier === null ? null : later - earlier;

  const consecutiveChanges: RehearsalTakeChange[] = [];
  for (let i = 1; i < readings.length; i++) {
    const earlier = readings[i - 1];
    const later = readings[i];
    const shiftBeats = difference(
      later.medianOffsetBeats,
      earlier.medianOffsetBeats,
    );
    const spb = later.reading.grid.secondsPerBeat;
    consecutiveChanges.push({
      fromIndex: earlier.index,
      toIndex: later.index,
      medianOffsetShiftBeats: shiftBeats,
      medianOffsetShiftMs:
        shiftBeats === null || spb === null ? null : shiftBeats * spb * 1000,
      spreadChangeBeats: difference(later.spreadBeats, earlier.spreadBeats),
      onShareChange: difference(
        later.shares?.on ?? null,
        earlier.shares?.on ?? null,
      ),
      pairedShareChange: difference(
        later.pairedShareOfExpected,
        earlier.pairedShareOfExpected,
      ),
    });
  }

  const medians = readings
    .map((t) => t.medianOffsetBeats)
    .filter((m): m is number => m !== null);
  const medianOffsetRangeBeats =
    medians.length < 2 ? null : Math.max(...medians) - Math.min(...medians);

  const described = readings.filter((t) => t.medianOffsetBeats !== null).length;
  const label =
    readings.length === 0
      ? "No takes supplied: nothing to read side by side."
      : `${readings.length} take${readings.length === 1 ? "" : "s"} read against the same grid in the order supplied (${described} with a timing reading)${medianOffsetRangeBeats === null ? "" : `; median placement ranges across ${medianOffsetRangeBeats.toFixed(2)} beats between takes`}. Changes between takes are described; no take is ranked or singled out.`;

  return {
    takes: readings,
    consecutiveChanges,
    medianOffsetRangeBeats,
    label,
    notes,
  };
}
