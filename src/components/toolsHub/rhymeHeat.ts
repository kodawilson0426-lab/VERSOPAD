/* Rhyme density heatmap gutter model (plan §2.3).
 *
 * Pure mapping from the rhyme tab's existing per-line spans to one
 * margin cell per line: ink-density step 0–4 (from lineDensity in
 * editor/rhymeColor.ts — rhyming syllables ÷ line syllables, slant
 * counts half) drawn in the line's dominant family colour.
 *
 * Colour is never the sole cue: each cell also carries the scheme
 * letter, the family's underline pattern, a tick count equal to the
 * step, and an ink block whose size grows with the step, so the
 * strip reads in grayscale. Density describes how much of the line
 * rhymes; it is never a grade — a step-0 line is a choice, not a
 * fault.
 */
import { densityWeight, lineDensity } from "../../editor/rhymeColor";
import type { RhymeSpanInput, UnderlinePattern } from "../../editor/rhymeColor";

export type HeatStep = 0 | 1 | 2 | 3 | 4;

/**
 * Ink alpha per step. Step 0 is a hollow cell (no ink); steps 1–4
 * rise monotonically so luminance alone orders the strip in
 * grayscale, with cell size and tick count as further twins.
 */
export const HEAT_INK_ALPHAS: readonly number[] = [0, 0.35, 0.55, 0.8, 1];

export function heatInkAlpha(step: number): number {
  const clamped = Math.min(4, Math.max(0, Math.trunc(step)));
  return HEAT_INK_ALPHAS[clamped];
}

/** Plain-language step twin for row text and screen readers. */
export function heatStepLabel(step: number): string {
  const clamped = Math.min(4, Math.max(0, Math.trunc(step)));
  return clamped === 0
    ? "density step 0 of 4, no rhyming syllables counted"
    : `density step ${clamped} of 4`;
}

export interface HeatLineInput {
  /** 0-based line index among the previewed lines. */
  line: number;
  /** Estimated syllables in the whole line. */
  totalSyllables: number;
  /** Rhyme spans on this line (end rhyme today; internal-ready). */
  spans: readonly RhymeSpanInput[];
  /** Scheme letter for the line, "–" when it has no family. */
  letter: string;
  /** Family colour + pattern by familyId, from the tab's legend. */
  familyStyle: ReadonlyMap<
    string,
    { color: string | null; pattern: UnderlinePattern }
  >;
}

export interface HeatCell {
  line: number;
  step: HeatStep;
  /** Rhyming ÷ total syllables, 0–1. */
  density: number;
  /** Ink-block size scale for the step (from lineDensity). */
  cellScale: number;
  /** Ink alpha for the step (HEAT_INK_ALPHAS). */
  inkAlpha: number;
  /** Filled ticks to draw — always equal to the step. */
  ticks: HeatStep;
  letter: string;
  /** The line's dominant rhyme family, or null when none rhymes. */
  familyId: string | null;
  /** Dominant family colour; null for step 0 / colourless family. */
  color: string | null;
  /** Dominant family underline pattern; null when no family. */
  pattern: UnderlinePattern | null;
}

/**
 * The family carrying the most weighted rhyming syllables on a line
 * (slant counts half, identical/eye never count — densityWeight).
 * Ties break by first span order, so the result is deterministic.
 */
export function dominantFamilyForLine(
  spans: readonly RhymeSpanInput[],
): string | null {
  const weightByFamily = new Map<string, number>();
  for (const span of spans) {
    if (span.familyId === null || span.familyId === undefined) continue;
    const weight = densityWeight(span.kind) * (span.syllables ?? 1);
    if (weight <= 0) continue;
    const id = String(span.familyId);
    weightByFamily.set(id, (weightByFamily.get(id) ?? 0) + weight);
  }
  let best: string | null = null;
  let bestWeight = 0;
  for (const [id, weight] of weightByFamily) {
    if (weight > bestWeight) {
      best = id;
      bestWeight = weight;
    }
  }
  return best;
}

/** One heat cell per input line, in input order. */
export function buildHeatCells(
  inputs: readonly HeatLineInput[],
): HeatCell[] {
  return inputs.map((input) => {
    const density = lineDensity(input.line, input.totalSyllables, input.spans);
    const familyId = dominantFamilyForLine(input.spans);
    const style = familyId === null ? undefined : input.familyStyle.get(familyId);
    return {
      line: input.line,
      step: density.step,
      density: density.density,
      cellScale: density.cellScale,
      inkAlpha: heatInkAlpha(density.step),
      ticks: density.step,
      letter: input.letter,
      familyId,
      // A step-0 cell stays hollow even if a span exists but counted
      // zero (identical/eye); a colourless (dimmed past cap) family
      // keeps letter + pattern + ticks with no ink colour.
      color: density.step === 0 ? null : (style?.color ?? null),
      pattern: style?.pattern ?? null,
    };
  });
}

/**
 * Family isolate: with a family isolated, its lines keep full ink
 * and every other line (other families and family-less lines alike)
 * dims to 40%. No isolate, no dimming.
 */
export function isolateOpacity(
  isolatedFamilyId: string | null,
  lineFamilyId: string | null,
): 1 | 0.4 {
  if (isolatedFamilyId === null) return 1;
  return lineFamilyId === isolatedFamilyId ? 1 : 0.4;
}
