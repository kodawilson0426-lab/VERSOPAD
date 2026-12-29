// Flow / cadence analyzer tests (wave 4, lane 7; plan B6, M-L8).
// Fixtures are hand-computed: syllables per bar at BPM, subdivision
// density and shifts, pocket offset as description, rhyme-as-rhythm
// positions, and era profiles compared side by side with no ranking.
// The unbiased rule is asserted mechanically: no graded keys, no
// error language, no winner ordering in profile comparisons.
import { describe, expect, it } from "vitest";
import {
  FLOW_ERA_PROFILES,
  SUBDIVISION_GRIDS,
  analyzeFlow,
  compareToEraProfiles,
  getFlowEraProfile,
  getSubdivisionGrid,
} from "../src/engine/flow";
import { errorLanguageIn } from "../src/engine/gates";

const FOUR_LINES = ["one", "two", "three", "four"];

describe("syllables per bar at BPM", () => {
  it("hand-computed rates at 90 BPM in 4/4", () => {
    const a = analyzeFlow({
      lines: FOUR_LINES,
      syllableCounts: [16, 16, 12, 20],
      bpm: 90,
      meter: "4/4",
    });
    // One 4/4 bar at 90 BPM lasts 4 * 60000/90 ms.
    expect(a.bars[0].barDurationMs).toBeCloseTo(2666.6667, 3);
    expect(a.bars[0].syllablesPerBar).toBe(16);
    expect(a.bars[0].syllablesPerBeat).toBe(4);
    expect(a.bars[0].syllablesPerSecond).toBeCloseTo(6, 4);
    expect(a.bars[0].msPerSyllable).toBeCloseTo(166.6667, 3);
    expect(a.bars[0].estimated).toBe(false);
    expect(a.summary.totalSyllables).toBe(64);
    expect(a.summary.medianSyllablesPerBar).toBe(16);
    expect(a.summary.meanSyllablesPerBar).toBe(16);
    expect(a.summary.minSyllablesPerBar).toBe(12);
    expect(a.summary.maxSyllablesPerBar).toBe(20);
    expect(a.summary.spreadSyllablesPerBar).toBeCloseTo(Math.sqrt(8), 4);
    expect(a.bars.map((b) => b.driftFromMedian)).toEqual([0, 0, -4, 4]);
  });

  it("without BPM, counts stand and time rates are null with a note", () => {
    const a = analyzeFlow({ lines: FOUR_LINES, syllableCounts: [16, 16, 12, 20] });
    expect(a.bpm).toBeNull();
    expect(a.bars[0].syllablesPerBar).toBe(16);
    expect(a.bars[0].syllablesPerSecond).toBeNull();
    expect(a.bars[0].msPerSyllable).toBeNull();
    expect(a.bars[0].barDurationMs).toBeNull();
    expect(a.summary.meanSyllablesPerSecond).toBeNull();
    expect(a.notes.join("\n")).toMatch(/No BPM supplied/);
    // Default meter is assumed out loud, never silently.
    expect(a.meter?.text).toBe("4/4");
    expect(a.assumptions.join("\n")).toMatch(/assume 4\/4/);
  });

  it("unusable BPM values are named, not guessed around", () => {
    for (const bpm of [0, -90, Number.NaN, Number.POSITIVE_INFINITY]) {
      const a = analyzeFlow({ lines: ["one"], syllableCounts: [8], bpm });
      expect(a.bpm).toBeNull();
      expect(a.bars[0].syllablesPerSecond).toBeNull();
      expect(a.notes.join("\n")).toMatch(/not a usable tempo/);
    }
  });

  it("meter and bars-per-line reshape the bar honestly", () => {
    const sixEight = analyzeFlow({
      lines: ["one"],
      syllableCounts: [12],
      bpm: 120,
      meter: "6/8",
    });
    // 6/8 = 3 quarter beats; 12 syllables = 4 per beat; bar = 1500 ms.
    expect(sixEight.bars[0].syllablesPerBeat).toBe(4);
    expect(sixEight.bars[0].barDurationMs).toBe(1500);
    expect(sixEight.assumptions.join("\n")).not.toMatch(/assume 4\/4/);

    const twoBars = analyzeFlow({
      lines: ["one"],
      syllableCounts: [32],
      bpm: 90,
      barsPerLine: 2,
    });
    expect(twoBars.bars[0].syllablesPerBar).toBe(16);
    expect(twoBars.bars[0].syllablesPerBeat).toBe(4);
    expect(twoBars.assumptions.join("\n")).toMatch(/spans 2 bars/);

    const badBars = analyzeFlow({
      lines: ["one"],
      syllableCounts: [8],
      barsPerLine: 1.5,
    });
    expect(badBars.barsPerLine).toBe(1);
    expect(badBars.notes.join("\n")).toMatch(/not a positive whole number/);
  });

  it("unreadable meter leaves grid readings null and says so", () => {
    const a = analyzeFlow({ lines: ["one"], syllableCounts: [8], meter: "banana" });
    expect(a.meter).toBeNull();
    expect(a.bars[0].subdivision).toBeNull();
    expect(a.bars[0].syllablesPerBar).toBe(8);
    expect(a.notes.join("\n")).toMatch(/could not be read/);
  });

  it("spelling counts are labeled estimated; supplied counts are not", () => {
    const estimated = analyzeFlow({ lines: ["cat sat"] });
    expect(estimated.bars[0].syllables).toBe(2);
    expect(estimated.bars[0].estimated).toBe(true);
    expect(estimated.assumptions.join("\n")).toMatch(/estimated come from spelling/);

    const supplied = analyzeFlow({ lines: ["cat sat"], syllableCounts: [5] });
    expect(supplied.bars[0].syllables).toBe(5);
    expect(supplied.bars[0].estimated).toBe(false);
  });

  it("misaligned or unusable supplied counts never slide onto wrong lines", () => {
    const misaligned = analyzeFlow({
      lines: ["cat sat", "dog ran"],
      syllableCounts: [99],
    });
    expect(misaligned.bars.map((b) => b.syllables)).toEqual([2, 2]);
    expect(misaligned.notes.join("\n")).toMatch(/set aside rather than misaligned/);

    const unusable = analyzeFlow({ lines: ["cat sat"], syllableCounts: [-3] });
    expect(unusable.bars[0].syllables).toBe(2);
    expect(unusable.bars[0].estimated).toBe(true);
    expect(unusable.notes.join("\n")).toMatch(/not a usable count/);
  });
});

describe("subdivision density", () => {
  it("grid table ascends 1,2,3,4,6,8 slots per beat with provenance", () => {
    expect(SUBDIVISION_GRIDS.map((g) => g.slotsPerBeat)).toEqual([1, 2, 3, 4, 6, 8]);
    for (const g of SUBDIVISION_GRIDS) {
      expect(g.provenance.licenseLane).toBe("original");
      expect(getSubdivisionGrid(g.id)).toBe(g);
    }
    expect(getSubdivisionGrid("nope")).toBeNull();
  });

  it("nearest grid and occupancy per line, shifts between lines", () => {
    const a = analyzeFlow({
      lines: FOUR_LINES,
      syllableCounts: [16, 16, 12, 20],
      bpm: 90,
    });
    expect(a.bars.map((b) => b.subdivision?.nearestGridId)).toEqual([
      "sixteenth", // 4/beat
      "sixteenth",
      "triplet", // 3/beat
      "sextuplet", // 5/beat sits nearer 6 than 4 on a log scale
    ]);
    const eighth = a.bars[0].subdivision?.grids.find((g) => g.gridId === "eighth");
    expect(eighth?.slotsInSpan).toBe(8);
    expect(eighth?.occupancy).toBe(2);
    const sixteenth = a.bars[0].subdivision?.grids.find(
      (g) => g.gridId === "sixteenth",
    );
    expect(sixteenth?.occupancy).toBe(1);
    expect(a.summary.subdivisionShifts).toEqual([
      { fromLine: 1, toLine: 2, fromGridId: "sixteenth", toGridId: "triplet" },
      { fromLine: 2, toLine: 3, fromGridId: "triplet", toGridId: "sextuplet" },
    ]);
    expect(a.bars[0].subdivision?.label).toMatch(/4 syllables per beat/);
  });

  it("sparse and burst densities name their own grids", () => {
    const a = analyzeFlow({
      lines: ["a", "b", "c"],
      syllableCounts: [4, 8, 32],
    });
    expect(a.bars.map((b) => b.subdivision?.nearestGridId)).toEqual([
      "quarter",
      "eighth",
      "thirty-second",
    ]);
    // Open slots are space, described as occupancy below 1.
    const sixteenth = a.bars[1].subdivision?.grids.find(
      (g) => g.gridId === "sixteenth",
    );
    expect(sixteenth?.occupancy).toBe(0.5);
  });
});

describe("pocket offset (descriptive)", () => {
  const base = { lines: ["one"], syllableCounts: [8], bpm: 90 };

  it("on, ahead, and behind are placements with signed offsets", () => {
    const on = analyzeFlow({
      ...base,
      lineOnsets: [[0.02, 0.52, 1.02, 1.52]],
      pocketSubdivision: 2,
    });
    expect(on.bars[0].pocket?.placement).toBe("on");
    expect(on.bars[0].pocket?.medianOffsetBeats).toBeCloseTo(0.02, 4);
    expect(on.bars[0].pocket?.medianOffsetMs).toBeCloseTo(13.3333, 3);
    expect(on.bars[0].pocket?.shares.on).toBe(1);

    const behind = analyzeFlow({
      ...base,
      lineOnsets: [[0.1, 0.6, 1.1]],
      pocketSubdivision: 2,
    });
    expect(behind.bars[0].pocket?.placement).toBe("behind");
    expect(behind.bars[0].pocket?.medianOffsetMs).toBeCloseTo(66.6667, 3);
    expect(behind.bars[0].pocket?.shares.behind).toBe(1);
    expect(behind.bars[0].pocket?.label).toMatch(/pocket choice/);

    const ahead = analyzeFlow({
      ...base,
      lineOnsets: [[0.4, 0.9, 1.4]],
      pocketSubdivision: 2,
    });
    expect(ahead.bars[0].pocket?.placement).toBe("ahead");
    expect(ahead.bars[0].pocket?.medianOffsetBeats).toBeCloseTo(-0.1, 4);
    expect(ahead.bars[0].pocket?.shares.ahead).toBe(1);
  });

  it("both sides of the grid reads mixed, even with a zero median", () => {
    const a = analyzeFlow({
      ...base,
      lineOnsets: [[0.1, 0.4, 1.1, 1.4]],
      pocketSubdivision: 2,
    });
    expect(a.bars[0].pocket?.medianOffsetBeats).toBe(0);
    expect(a.bars[0].pocket?.placement).toBe("mixed");
    expect(a.bars[0].pocket?.shares).toEqual({ on: 0, ahead: 0.5, behind: 0.5 });
  });

  it("no onsets means no pocket claim — text carries no timing", () => {
    const a = analyzeFlow(base);
    expect(a.bars[0].pocket).toBeNull();
    expect(a.notes.join("\n")).toMatch(/pocket placement/);
    expect(a.notes.join("\n")).toMatch(/rather than inferred from text/);
  });

  it("pocket without BPM keeps beats and drops milliseconds", () => {
    const a = analyzeFlow({
      lines: ["one"],
      syllableCounts: [8],
      lineOnsets: [[0.1, 0.6]],
      pocketSubdivision: 2,
    });
    expect(a.bars[0].pocket?.placement).toBe("behind");
    expect(a.bars[0].pocket?.medianOffsetMs).toBeNull();
  });

  it("empty and unusable onsets yield null, never a fabricated pocket", () => {
    const empty = analyzeFlow({ ...base, lineOnsets: [[]] });
    expect(empty.bars[0].pocket).toBeNull();
    const junk = analyzeFlow({
      ...base,
      lineOnsets: [[-1, Number.NaN]],
    });
    expect(junk.bars[0].pocket).toBeNull();
  });
});

describe("rhyme as rhythm", () => {
  it("internal and line-final positions with syllable offsets and gaps", () => {
    const a = analyzeFlow({ lines: ["the light in the night"] });
    expect(a.rhyme.positions.map((p) => p.word)).toEqual(["light", "night"]);
    const [internal, final] = a.rhyme.positions;
    expect(internal.lineFinal).toBe(false);
    expect(internal.syllableOffset).toBe(1);
    expect(internal.beatEstimate).toBeCloseTo(0.8, 4); // 1/5 of a 4-beat span
    expect(final.lineFinal).toBe(true);
    expect(final.syllableOffset).toBe(4);
    expect(final.beatEstimate).toBeCloseTo(3.2, 4);
    expect(final.familySize).toBe(2);
    expect(a.rhyme.internalCount).toBe(1);
    expect(a.rhyme.lineFinalCount).toBe(1);
    expect(a.rhyme.gapsSyllables).toEqual([3]);
    expect(a.rhyme.medianGapSyllables).toBe(3);
    expect(a.rhyme.estimated).toBe(true);
  });

  it("scheme letters from end words; supplied keys clear the estimate label", () => {
    const lines = [
      "walking through the light",
      "running through the night",
      "rolling with the tide",
      "moving with the ride",
    ];
    const a = analyzeFlow({ lines });
    expect(a.rhyme.scheme).toBe("AABB");
    expect(a.rhyme.schemeEstimated).toBe(true);
    expect(a.bars.map((b) => b.schemeLetter)).toEqual(["A", "A", "B", "B"]);
    expect(a.rhyme.lineFinalCount).toBe(4);
    // Silent final -e does not collapse tide/ride to the key "e".
    const finals = a.rhyme.positions.filter((p) => p.lineFinal);
    expect(finals.map((p) => p.familyKey)).toEqual(["ight", "ight", "id", "id"]);

    const keyed = analyzeFlow({ lines, rhymeKeys: ["x", "x", "y", "z"] });
    expect(keyed.rhyme.scheme).toBe("AABC");
    expect(keyed.rhyme.schemeEstimated).toBe(false);
  });

  it("stopwords and singletons do not form rhyme families", () => {
    const a = analyzeFlow({ lines: ["the the the", "a cat naps"] });
    expect(a.rhyme.positions).toEqual([]);
    expect(a.rhyme.gapsSyllables).toEqual([]);
    expect(a.rhyme.medianGapSyllables).toBeNull();
  });
});

describe("stress placement against the grid", () => {
  it("stressed syllables land on estimated beats (even spread, labeled)", () => {
    const a = analyzeFlow({
      lines: ["one", "two"],
      syllableCounts: [8, 4],
      stressPatterns: ["10101010", "0101"],
    });
    expect(a.stressPlacements.map((p) => [p.lineIndex, p.beatEstimate])).toEqual([
      [0, 0],
      [0, 1],
      [0, 2],
      [0, 3],
      [1, 1],
      [1, 3],
    ]);
    expect(a.stressPlacements.every((p) => p.estimated)).toBe(true);
    expect(a.stressPlacements.every((p) => p.offsetBeats === 0)).toBe(true);
  });

  it("mismatched stress patterns are set aside with a note, not stretched", () => {
    const a = analyzeFlow({
      lines: ["one"],
      syllableCounts: [8],
      stressPatterns: ["101"],
    });
    expect(a.stressPlacements).toEqual([]);
    expect(a.notes.join("\n")).toMatch(/set aside rather than stretched/);
  });

  it("no stress input means no stress placement is invented", () => {
    const a = analyzeFlow({ lines: ["walking through the light"] });
    expect(a.stressPlacements).toEqual([]);
  });
});

describe("rest lines, short sections, empty input", () => {
  it("blank lines are rest bars, kept out of medians and drift", () => {
    const a = analyzeFlow({ lines: ["", "cat sat", "dog ran fast", "bird flew"] });
    expect(a.bars[0].isRest).toBe(true);
    expect(a.bars[0].syllables).toBe(0);
    expect(a.bars[0].subdivision).toBeNull();
    expect(a.bars[0].driftFromMedian).toBeNull();
    expect(a.summary.restLineCount).toBe(1);
    expect(a.summary.medianSyllablesPerBar).toBe(2);
  });

  it("fewer than three non-rest lines: counts only, no drift claims", () => {
    const a = analyzeFlow({ lines: ["cat sat", "dog ran fast"] });
    expect(a.bars.every((b) => b.driftFromMedian === null)).toBe(true);
    expect(a.notes.join("\n")).toMatch(/without drift claims/);
  });

  it("empty input measures nothing and says so", () => {
    const a = analyzeFlow({ lines: [] });
    expect(a.bars).toEqual([]);
    expect(a.summary.medianSyllablesPerBar).toBeNull();
    expect(a.summary.totalSyllables).toBe(0);
    expect(a.rhyme.scheme).toBe("");
    expect(a.notes.join("\n")).toMatch(/nothing to measure/);
  });
});

describe("era profiles: descriptive and unbiased", () => {
  it("profiles are well-formed data with provenance and honest limits", () => {
    const ids = FLOW_ERA_PROFILES.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain("spoken-word");
    for (const p of FLOW_ERA_PROFILES) {
      expect(p.tradition.trim()).not.toBe("");
      expect(p.era.trim()).not.toBe("");
      expect(p.assumptions.length).toBeGreaterThan(0);
      expect(p.limits.length).toBeGreaterThan(0);
      expect(p.provenance.licenseLane).toBe("original");
      expect(p.provenance.note).toMatch(/approximation/);
      for (const range of [p.typicalBpmRange, p.typicalSyllablesPerBar]) {
        if (range !== null) expect(range[0]).toBeLessThan(range[1]);
      }
      for (const id of p.subdivisions) {
        expect(getSubdivisionGrid(id)).not.toBeNull();
      }
      expect(getFlowEraProfile(p.id)).toBe(p);
    }
    expect(getFlowEraProfile("nope")).toBeNull();
    // Spoken word is not organized around a fixed grid; ranges say so.
    const spoken = getFlowEraProfile("spoken-word");
    expect(spoken?.typicalBpmRange).toBeNull();
    expect(spoken?.typicalSyllablesPerBar).toBeNull();
  });

  it("comparison describes each profile in table order, with no winner", () => {
    const a = analyzeFlow({
      lines: FOUR_LINES,
      syllableCounts: [16, 16, 12, 20],
      bpm: 90,
    });
    const comparisons = compareToEraProfiles(a);
    expect(comparisons.map((c) => c.profileId)).toEqual(
      FLOW_ERA_PROFILES.map((p) => p.id),
    );
    const byId = new Map(comparisons.map((c) => [c.profileId, c]));
    // Median 16 syllables/bar at 90 BPM.
    expect(byId.get("boom-bap")?.syllablesPerBarRelation).toBe("within");
    expect(byId.get("boom-bap")?.bpmRelation).toBe("within");
    expect(byId.get("double-time")?.syllablesPerBarRelation).toBe("below");
    expect(byId.get("drill")?.bpmRelation).toBe("above");
    expect(byId.get("spoken-word")?.syllablesPerBarRelation).toBe("not-applicable");
    expect(byId.get("spoken-word")?.bpmRelation).toBe("not-applicable");
    for (const c of comparisons) {
      expect(c.syllablesPerBarNote).toContain(c.tradition);
      expect(c.bpmNote).toContain(c.tradition);
      expect(c.provenance.licenseLane).toBe("original");
    }
    // Heard grids here: sixteenth, triplet, sextuplet.
    expect(byId.get("triplet-melodic")?.sharedSubdivisions).toEqual([
      "triplet",
      "sextuplet",
    ]);
  });

  it("comparison without BPM or lines draws no tempo conclusion", () => {
    const a = analyzeFlow({ lines: [] });
    for (const c of compareToEraProfiles(a)) {
      expect(c.bpmRelation).toBe("not-applicable");
      expect(c.syllablesPerBarRelation).toBe("not-applicable");
      expect(c.subdivisionNote).toMatch(/No subdivision density was measured/);
    }
  });

  it("no graded keys anywhere in analysis or comparisons", () => {
    const a = analyzeFlow({
      lines: ["the light in the night", "we ride with the tide"],
      bpm: 90,
      lineOnsets: [[0.1, 0.6], [0.02, 0.52]],
    });
    const forbidden = ["score", "rank", "grade", "severity", "error", "fix", "correct", "level"];
    const seen: string[] = [];
    const walk = (value: unknown): void => {
      if (Array.isArray(value)) value.forEach(walk);
      else if (value !== null && typeof value === "object") {
        for (const [key, inner] of Object.entries(value)) {
          seen.push(key);
          walk(inner);
        }
      }
    };
    walk(a);
    walk(compareToEraProfiles(a));
    walk(FLOW_ERA_PROFILES);
    for (const key of forbidden) expect(seen).not.toContain(key);
  });

  it("copy carries no error language and no ranking of practices", () => {
    const a = analyzeFlow({
      lines: ["the light in the night", "walking through the light"],
      bpm: 90,
      lineOnsets: [[0.1, 0.6], [0.4, 0.9]],
      stressPatterns: ["01010", "10010"],
    });
    const strings: string[] = [];
    const walk = (value: unknown): void => {
      if (typeof value === "string") strings.push(value);
      else if (Array.isArray(value)) value.forEach(walk);
      else if (value !== null && typeof value === "object") {
        Object.values(value).forEach(walk);
      }
    };
    walk(a);
    walk(compareToEraProfiles(a));
    walk(FLOW_ERA_PROFILES);
    walk(SUBDIVISION_GRIDS);
    const graded =
      /\b(best|worst|better|worse|superior|inferior|advanced|primitive|amateur|low quality|high quality)\b/i;
    for (const text of strings) {
      expect(errorLanguageIn(text), text).toBeNull();
      expect(graded.test(text), text).toBe(false);
    }
  });
});

describe("determinism", () => {
  it("same input, same reading; input arrays are not mutated", () => {
    const input = {
      lines: ["the light in the night", "walking through the light"],
      bpm: 90,
      lineOnsets: [[0.1, 0.6], [0.02, 0.52]],
    };
    const first = analyzeFlow(input);
    const second = analyzeFlow(input);
    expect(second).toEqual(first);
    expect(input.lines).toEqual([
      "the light in the night",
      "walking through the light",
    ]);
    expect(input.lineOnsets).toEqual([[0.1, 0.6], [0.02, 0.52]]);
  });
});
