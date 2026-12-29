// Rhyme density heatmap gutter model (plan §2.3) —
// src/components/toolsHub/rhymeHeat.ts: step→ink mapping, per-line
// dominant family, cell building over lineDensity, and the family
// isolate opacity rule. Colour is never the sole cue: letter,
// pattern, tick count, and cell size all carry the step.
import { describe, expect, it } from "vitest";
import {
  HEAT_INK_ALPHAS,
  buildHeatCells,
  dominantFamilyForLine,
  heatInkAlpha,
  heatStepLabel,
  isolateOpacity,
} from "../src/components/toolsHub/rhymeHeat";
import type { HeatLineInput } from "../src/components/toolsHub/rhymeHeat";
import type { RhymeSpanInput } from "../src/editor/rhymeColor";

function span(partial: Partial<RhymeSpanInput>): RhymeSpanInput {
  return {
    line: 0,
    startChar: 0,
    endChar: 4,
    familyId: "ight",
    kind: "near",
    position: "end",
    ...partial,
  };
}

const familyStyle = new Map([
  ["ight", { color: "#E69F00", pattern: "solid" as const }],
  ["ay", { color: "#3992C3", pattern: "dashed" as const }],
  ["dim", { color: null, pattern: "dotted" as const }],
]);

function input(partial: Partial<HeatLineInput>): HeatLineInput {
  return {
    line: 0,
    totalSyllables: 8,
    spans: [],
    letter: "–",
    familyStyle,
    ...partial,
  };
}

describe("heatInkAlpha", () => {
  it("is hollow at step 0 and rises monotonically to full ink", () => {
    expect(HEAT_INK_ALPHAS).toHaveLength(5);
    expect(heatInkAlpha(0)).toBe(0);
    expect(heatInkAlpha(4)).toBe(1);
    for (let step = 1; step <= 4; step++) {
      expect(heatInkAlpha(step)).toBeGreaterThan(heatInkAlpha(step - 1));
    }
  });

  it("clamps out-of-range steps", () => {
    expect(heatInkAlpha(-2)).toBe(0);
    expect(heatInkAlpha(9)).toBe(1);
  });

  it("labels steps in plain language", () => {
    expect(heatStepLabel(0)).toContain("step 0 of 4");
    expect(heatStepLabel(3)).toBe("density step 3 of 4");
  });
});

describe("dominantFamilyForLine", () => {
  it("picks the family with the most weighted rhyming syllables", () => {
    expect(
      dominantFamilyForLine([
        span({ familyId: "ay", syllables: 1 }),
        span({ familyId: "ight", syllables: 2 }),
      ]),
    ).toBe("ight");
  });

  it("counts slant at half weight", () => {
    expect(
      dominantFamilyForLine([
        span({ familyId: "ay", kind: "slant", syllables: 2 }),
        span({ familyId: "ight", kind: "near", syllables: 2 }),
      ]),
    ).toBe("ight");
  });

  it("breaks ties by first span and ignores identical/eye/unmatched", () => {
    expect(
      dominantFamilyForLine([
        span({ familyId: "ay" }),
        span({ familyId: "ight" }),
      ]),
    ).toBe("ay");
    expect(
      dominantFamilyForLine([
        span({ kind: "identical" }),
        span({ kind: "eye" }),
        span({ familyId: null }),
      ]),
    ).toBeNull();
    expect(dominantFamilyForLine([])).toBeNull();
  });
});

describe("buildHeatCells", () => {
  it("maps density to steps 0–4 with letter, colour, pattern, ticks", () => {
    const cells = buildHeatCells([
      input({ line: 0 }), // no spans → step 0, hollow
      input({ line: 1, letter: "A", spans: [span({ line: 1 })] }), // 1/8 → 1
      input({
        line: 2,
        letter: "A",
        totalSyllables: 4,
        spans: [span({ line: 2, syllables: 2 })], // 2/4 → 3
      }),
      input({
        line: 3,
        letter: "B",
        totalSyllables: 2,
        spans: [span({ line: 3, familyId: "ay", syllables: 2 })], // 2/2 → 4
      }),
    ]);
    expect(cells.map((c) => c.step)).toEqual([0, 1, 3, 4]);
    expect(cells.map((c) => c.ticks)).toEqual([0, 1, 3, 4]);
    expect(cells[0]).toMatchObject({
      letter: "–", familyId: null, color: null, pattern: null, inkAlpha: 0,
    });
    expect(cells[1]).toMatchObject({
      letter: "A", familyId: "ight", color: "#E69F00", pattern: "solid",
    });
    expect(cells[3]).toMatchObject({
      letter: "B", familyId: "ay", color: "#3992C3", pattern: "dashed",
      inkAlpha: 1,
    });
    // Cell size grows with the step (grayscale twin).
    for (let i = 1; i < cells.length; i++) {
      expect(cells[i].cellScale).toBeGreaterThan(cells[i - 1].cellScale);
    }
  });

  it("keeps a colourless family legible via letter, pattern, ticks", () => {
    const [cell] = buildHeatCells([
      input({
        letter: "C",
        totalSyllables: 4,
        spans: [span({ familyId: "dim", syllables: 1 })],
      }),
    ]);
    expect(cell.step).toBe(2);
    expect(cell.color).toBeNull();
    expect(cell.pattern).toBe("dotted");
    expect(cell.letter).toBe("C");
    expect(cell.ticks).toBe(2);
  });

  it("handles zero-syllable lines without dividing by zero", () => {
    const [cell] = buildHeatCells([input({ totalSyllables: 0 })]);
    expect(cell.step).toBe(0);
    expect(cell.density).toBe(0);
  });
});

describe("isolateOpacity", () => {
  it("dims non-isolated lines to 40% and keeps the family full", () => {
    expect(isolateOpacity(null, "ight")).toBe(1);
    expect(isolateOpacity(null, null)).toBe(1);
    expect(isolateOpacity("ight", "ight")).toBe(1);
    expect(isolateOpacity("ight", "ay")).toBe(0.4);
    expect(isolateOpacity("ight", null)).toBe(0.4);
  });
});
