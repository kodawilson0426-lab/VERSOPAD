// Performance rehearsal timing tests (wave 10, lane 7).
// Fixtures are hand-computed: offsets against straight and swung
// grids, distribution statistics, intended-onset pairing (nearest
// and in-order, gated, with unpaired onsets kept visible), drift
// across a take, spacing, bar/line readings, seconds conversion, and
// take-to-take change. No grades anywhere: labels are checked
// against the engine's error-language gate and no reading carries a
// score/grade/rank key.
import { describe, expect, it } from "vitest";
import {
  MAX_REHEARSAL_BARS_LISTED,
  compareRehearsalTakes,
  describeRehearsalTiming,
  formatTimingOffset,
} from "../src/music/rehearsalScore";
import { errorLanguageIn } from "../src/engine/gates";

describe("timing against the grid", () => {
  it("onsets on straight eighths read on, with exact spacing", () => {
    const r = describeRehearsalTiming([0, 0.5, 1, 1.5], { bpm: 120 });
    expect(r.summary.onsetCount).toBe(4);
    expect(r.summary.placement).toBe("on");
    expect(r.summary.offsetStats).toMatchObject({
      count: 4,
      meanBeats: 0,
      medianBeats: 0,
      spreadBeats: 0,
      medianMs: 0,
      shares: { on: 1, ahead: 0, behind: 0 },
    });
    expect(r.summary.durationBeats).toBe(1.5);
    expect(r.summary.durationSeconds).toBe(0.75);
    expect(r.summary.spacing).toMatchObject({
      gapCount: 3,
      medianGapBeats: 0.5,
      minGapBeats: 0.5,
      maxGapBeats: 0.5,
      gapsOverOneBeat: 0,
      simultaneousOnsets: 0,
    });
    expect(r.events.map((e) => e.seconds)).toEqual([0, 0.25, 0.5, 0.75]);
    expect(r.events[0].gapFromPreviousBeats).toBeNull();
    expect(r.events[1].gapFromPreviousSeconds).toBe(0.25);
    expect(r.summary.drift?.direction).toBe("steady");
    expect(r.summary.label).toMatch(/no grade is assigned/);
  });

  it("ahead/behind distribution: median, spread, quartiles, shares", () => {
    // Offsets -0.1, 0, +0.1, 0 against eighth slots.
    const r = describeRehearsalTiming([-0.1, 0.5, 1.1, 1.5], { bpm: 120 });
    const stats = r.summary.offsetStats;
    expect(r.events.map((e) => e.placement)).toEqual([
      "ahead",
      "on",
      "behind",
      "on",
    ]);
    expect(stats?.meanBeats).toBeCloseTo(0, 10);
    expect(stats?.medianBeats).toBe(0);
    expect(stats?.spreadBeats).toBeCloseTo(Math.sqrt(0.02 / 4), 10);
    expect(stats?.medianAbsoluteBeats).toBeCloseTo(0.05, 10);
    expect(stats?.p25Beats).toBeCloseTo(-0.025, 10);
    expect(stats?.p75Beats).toBeCloseTo(0.025, 10);
    expect(stats?.interquartileRangeBeats).toBeCloseTo(0.05, 10);
    expect(stats?.minBeats).toBeCloseTo(-0.1, 10);
    expect(stats?.maxBeats).toBeCloseTo(0.1, 10);
    expect(stats?.shares).toEqual({ on: 0.5, ahead: 0.25, behind: 0.25 });
    // A quarter of onsets on each side is its own placement: mixed,
    // even though the median sits on the slot.
    expect(r.summary.placement).toBe("mixed");
    expect(r.summary.label).toMatch(/both ahead of and behind/);
  });

  it("a swung delivery reads on against a swung grid, behind a straight one", () => {
    const onsets = [0, 2 / 3, 1, 5 / 3];
    const swung = describeRehearsalTiming(onsets, { bpm: 120, swing: 1 });
    expect(swung.summary.offsetStats?.shares.on).toBe(1);
    expect(swung.summary.placement).toBe("on");
    expect(swung.assumptions.join("\n")).toMatch(/carry the swing/);

    const straight = describeRehearsalTiming(onsets, { bpm: 120 });
    expect(straight.summary.offsetStats?.medianBeats).toBeCloseTo(1 / 12, 10);
    expect(straight.summary.offsetStats?.shares.behind).toBe(0.5);
    expect(straight.summary.placement).toBe("behind");
  });

  it("without a BPM, beats still read and milliseconds stay null", () => {
    const r = describeRehearsalTiming([0.1, 1.1]);
    expect(r.grid.bpm).toBeNull();
    expect(r.summary.offsetStats?.medianBeats).toBeCloseTo(0.1, 10);
    expect(r.summary.offsetStats?.medianMs).toBeNull();
    expect(r.events[0].seconds).toBeNull();
    expect(r.events[0].offsetMs).toBeNull();
    expect(r.summary.durationSeconds).toBeNull();
    expect(r.summary.label).toMatch(/0\.10 beats behind/);
    expect(r.notes.join("\n")).toMatch(/No BPM supplied/);
  });

  it("tolerance band and subdivision reshape placement", () => {
    expect(
      describeRehearsalTiming([0.1], { toleranceBeats: 0.15 }).events[0]
        .placement,
    ).toBe("on");
    expect(describeRehearsalTiming([0.1]).events[0].placement).toBe("behind");
    // Sixteenth grid: 0.25 is a slot. Beats-only grid: 0.5 ties
    // between beats and reads against the earlier one.
    expect(
      describeRehearsalTiming([0.25], { subdivision: "sixteenths" })
        .events[0].placement,
    ).toBe("on");
    const off = describeRehearsalTiming([0.5], { subdivision: "off" });
    expect(off.events[0].nearest.slot.slotIndex).toBe(0);
    expect(off.events[0].offsetBeats).toBe(0.5);
  });
});

describe("input conventions", () => {
  it("seconds convert through BPM, count-in offset subtracted", () => {
    const r = describeRehearsalTiming([2, 2.25, 2.5], {
      bpm: 120,
      inputUnit: "seconds",
      startOffsetSeconds: 2,
    });
    expect(r.events.map((e) => e.beat)).toEqual([0, 0.5, 1]);
    expect(r.events.map((e) => e.seconds)).toEqual([0, 0.25, 0.5]);
    expect(r.summary.placement).toBe("on");
    expect(r.assumptions.join("\n")).toMatch(/beat 0 is the first downbeat/);
  });

  it("seconds without a BPM are set aside with a note, never guessed", () => {
    const r = describeRehearsalTiming([0.5, 1.0], { inputUnit: "seconds" });
    expect(r.events).toEqual([]);
    expect(r.summary.droppedWithoutTempo).toBe(2);
    expect(r.summary.droppedOnsets).toBe(0);
    expect(r.summary.offsetStats).toBeNull();
    expect(r.summary.placement).toBeNull();
    expect(r.summary.label).toMatch(/No usable performed onsets/);
    expect(r.notes.join("\n")).toMatch(/no usable BPM/);
  });

  it("object onsets: explicit beat wins, line and label pass through", () => {
    const r = describeRehearsalTiming(
      [
        { beat: 0, seconds: 99, lineIndex: 0, label: "push" },
        { seconds: 0.25, lineIndex: 0 },
        { beat: 1, lineIndex: -2 },
        { label: "no position" },
      ],
      { bpm: 120 },
    );
    expect(r.events.map((e) => e.beat)).toEqual([0, 0.5, 1]);
    expect(r.events[0].label).toBe("push");
    expect(r.events[2].lineIndex).toBeNull();
    expect(r.summary.droppedOnsets).toBe(1);
    expect(r.notes.join("\n")).toMatch(/line assignment/);
    expect(r.lines).toHaveLength(1);
    expect(r.lines[0]).toMatchObject({ lineIndex: 0, onsetCount: 2 });
  });

  it("out-of-order input reads in performance time, source kept", () => {
    const r = describeRehearsalTiming([1, 0, 0, Number.NaN, Number.POSITIVE_INFINITY]);
    expect(r.events.map((e) => e.beat)).toEqual([0, 0, 1]);
    expect(r.events.map((e) => e.sourceIndex)).toEqual([1, 2, 0]);
    expect(r.summary.inputWasChronological).toBe(false);
    expect(r.summary.droppedOnsets).toBe(2);
    expect(r.summary.spacing?.simultaneousOnsets).toBe(1);
    expect(r.notes.join("\n")).toMatch(/out of time order/);
  });

  it("invalid options fall back out loud", () => {
    const r = describeRehearsalTiming([0, 1], {
      inputUnit: "samples" as never,
      pairing: "shuffle" as never,
      maxPairingDistanceBeats: -1,
      startOffsetBeats: Number.NaN,
      expectedOnsets: [0, 1],
    });
    expect(r.inputUnit).toBe("beats");
    expect(r.pairing).toBe("nearest");
    expect(r.maxPairingDistanceBeats).toBe(1);
    expect(r.summary.pairedCount).toBe(2);
    const notes = r.notes.join("\n");
    expect(notes).toMatch(/not beats or seconds/);
    expect(notes).toMatch(/not nearest or in-order/);
    expect(notes).toMatch(/Pairing distance -1 is not usable/);
    expect(notes).toMatch(/Start offset \(beats\) NaN/);
  });

  it("empty and single-onset takes are honest", () => {
    const empty = describeRehearsalTiming([]);
    expect(empty.summary).toMatchObject({
      onsetCount: 0,
      firstBeat: null,
      durationBeats: null,
      drift: null,
      spacing: null,
      barsTouched: 0,
    });
    expect(empty.bars).toEqual([]);

    const single = describeRehearsalTiming([2.1], { bpm: 90 });
    expect(single.summary.durationBeats).toBe(0);
    expect(single.summary.drift).toBeNull();
    expect(single.summary.spacing).toBeNull();
    expect(single.summary.placement).toBe("behind");
    expect(single.bars).toHaveLength(1);
    expect(single.bars[0].bar).toBe(0);
  });
});

describe("intended-onset pairing", () => {
  it("deviation from intention is separate from nearest-slot distance", () => {
    const r = describeRehearsalTiming([0.02, 0.62, 1, 2.4], {
      bpm: 120,
      expectedOnsets: [0, 0.5, 1, 1.5, 2],
    });
    expect(r.events.map((e) => e.expectedIndex)).toEqual([0, 1, 2, 4]);
    expect(r.events[3].deviationFromExpectedBeats).toBeCloseTo(0.4, 10);
    expect(r.expected[3].pairedEventIndex).toBeNull();
    expect(r.summary.pairedCount).toBe(4);
    expect(r.summary.unpairedExpectedCount).toBe(1);
    expect(r.summary.unpairedPerformedCount).toBe(0);
    expect(r.summary.pairedShareOfExpected).toBeCloseTo(0.8, 10);
    const target = r.summary.targetDeviationStats;
    // Deviations 0.02, 0.12, 0, 0.4.
    expect(target?.medianBeats).toBeCloseTo(0.07, 10);
    expect(target?.meanBeats).toBeCloseTo(0.135, 10);
    expect(target?.shares).toEqual({ on: 0.5, ahead: 0, behind: 0.5 });
    expect(r.summary.label).toMatch(/4 of 5 intended onsets paired/);
    expect(r.assumptions.join("\n")).toMatch(/nearest still-unpaired/);
  });

  it("a whole slot late is visible against intention, invisible to the grid", () => {
    const r = describeRehearsalTiming([0.5], { expectedOnsets: [0] });
    expect(r.events[0].placement).toBe("on"); // sits on the next slot
    expect(r.events[0].deviationFromExpectedBeats).toBe(0.5);
    expect(r.events[0].deviationPlacement).toBe("behind");
  });

  it("pairing distance gates pairs; both sides stay counted", () => {
    const gated = describeRehearsalTiming([0.5], {
      expectedOnsets: [0],
      maxPairingDistanceBeats: 0.25,
    });
    expect(gated.summary.pairedCount).toBe(0);
    expect(gated.summary.unpairedPerformedCount).toBe(1);
    expect(gated.summary.unpairedExpectedCount).toBe(1);
    expect(gated.summary.targetDeviationStats).toBeNull();
    expect(gated.events[0].expectedIndex).toBeNull();

    // Extra performed onset between two intended ones stays unpaired
    // at a tight gate instead of stealing a slot.
    const extra = describeRehearsalTiming([0, 0.5, 1], {
      expectedOnsets: [0, 1],
      maxPairingDistanceBeats: 0.25,
    });
    expect(extra.events.map((e) => e.expectedIndex)).toEqual([0, null, 1]);
    expect(extra.summary.pairedShareOfExpected).toBe(1);
  });

  it("nearest pairing absorbs a skipped intended onset without shifting", () => {
    const r = describeRehearsalTiming([0.38, 1.02], {
      expectedOnsets: [0, 0.4, 1],
      maxPairingDistanceBeats: 0.25,
    });
    expect(r.events.map((e) => e.expectedIndex)).toEqual([1, 2]);
    expect(r.events[0].deviationFromExpectedBeats).toBeCloseTo(-0.02, 10);
    expect(r.expected[0].pairedEventIndex).toBeNull();
  });

  it("in-order pairing keeps nth-to-nth identity", () => {
    const r = describeRehearsalTiming([0.4, 0.5], {
      expectedOnsets: [0, 0.5],
      pairing: "in-order",
    });
    expect(r.pairing).toBe("in-order");
    expect(r.events.map((e) => e.expectedIndex)).toEqual([0, 1]);
    expect(r.events[0].deviationFromExpectedBeats).toBeCloseTo(0.4, 10);
    expect(r.assumptions.join("\n")).toMatch(/nth performed onset/);
    // Same input under nearest pairing takes the closer slot instead.
    const nearest = describeRehearsalTiming([0.4, 0.5], {
      expectedOnsets: [0, 0.5],
    });
    expect(nearest.events.map((e) => e.expectedIndex)).toEqual([1, null]);
  });

  it("no intended onsets: pairing fields null and the limit is named", () => {
    const r = describeRehearsalTiming([0, 0.5]);
    expect(r.expected).toEqual([]);
    expect(r.summary.pairedShareOfExpected).toBeNull();
    expect(r.events.every((e) => e.expectedIndex === null)).toBe(true);
    expect(r.notes.join("\n")).toMatch(/whole slot early or late/);
  });
});

describe("drift, spacing, bars, and lines", () => {
  it("placement moving later across the take is described as drift", () => {
    // Offsets -0.12, -0.04, +0.04, +0.12 at bars 1..4.
    const r = describeRehearsalTiming([-0.12, 3.96, 8.04, 12.12], {
      bpm: 120,
    });
    const drift = r.summary.drift;
    expect(drift?.direction).toBe("later-across-take");
    expect(drift?.slopeBeatsPerBar).toBeCloseTo(0.08, 2);
    expect(drift?.firstHalfMedianOffsetBeats).toBeCloseTo(-0.08, 10);
    expect(drift?.secondHalfMedianOffsetBeats).toBeCloseTo(0.08, 10);
    expect(drift?.halfMedianShiftBeats).toBeCloseTo(0.16, 10);
    expect(drift?.correlation).toBeGreaterThan(0.99);
    expect(r.summary.label).toMatch(/moves later across the take/);

    const earlier = describeRehearsalTiming([0.12, 4.04, 7.96, 11.88]);
    expect(earlier.summary.drift?.direction).toBe("earlier-across-take");
    expect(earlier.summary.drift?.slopeBeatsPerBar).toBeLessThan(0);
  });

  it("bars list empties between touched bars; spacing counts breaths", () => {
    const r = describeRehearsalTiming([
      { beat: 0, lineIndex: 0 },
      { beat: 0.5, lineIndex: 0 },
      { beat: 8, lineIndex: 1 },
      { beat: 8.5, lineIndex: 1 },
      { beat: 12, lineIndex: 1 },
    ]);
    expect(r.bars.map((b) => b.bar)).toEqual([0, 1, 2, 3]);
    expect(r.bars.map((b) => b.isEmpty)).toEqual([false, true, false, false]);
    expect(r.bars[1].label).toMatch(/open space/);
    expect(r.summary.barsTouched).toBe(3);
    expect(r.summary.emptyBarsBetween).toBe(1);
    // Gaps 0.5, 7.5, 0.5, 3.5.
    expect(r.summary.spacing).toMatchObject({
      medianGapBeats: 2,
      maxGapBeats: 7.5,
      longestGapAfterEventIndex: 1,
      gapsOverOneBeat: 2,
      gapsOverOneBar: 1,
    });
    expect(r.lines.map((l) => l.onsetCount)).toEqual([2, 3]);
    expect(r.lines[1].firstBeat).toBe(8);
    expect(r.summary.linesDescribed).toBe(2);
  });

  it("pickup onsets and just-before-barline onsets keep their bar", () => {
    const r = describeRehearsalTiming([-0.5, 0, 3.95]);
    expect(r.bars[0]).toMatchObject({ bar: -1, isPickup: true, onsetCount: 1 });
    expect(r.bars[0].label).toMatch(/Pickup bar/);
    // 3.95 sounds in bar 1 even though its nearest slot is bar 2's
    // downbeat.
    const bar0 = r.bars.find((b) => b.bar === 0);
    expect(bar0?.onsetCount).toBe(2);
    expect(bar0?.nearestDownbeatCount).toBe(2);
    expect(r.events[2].nearest.slot.onDownbeat).toBe(true);
  });

  it("a line named only by intended onsets still gets a reading", () => {
    const r = describeRehearsalTiming([{ beat: 0, lineIndex: 0 }], {
      expectedOnsets: [
        { beat: 0, lineIndex: 0 },
        { beat: 10, lineIndex: 1 },
      ],
    });
    expect(r.lines).toHaveLength(2);
    expect(r.lines[1]).toMatchObject({ lineIndex: 1, onsetCount: 0 });
    expect(r.lines[1].medianOffsetBeats).toBeNull();
    expect(r.lines[1].label).toMatch(/no performed onset carries this line/);
    expect(r.lines[0].pairedCount).toBe(1);
    expect(r.lines[0].medianDeviationFromExpectedBeats).toBe(0);
  });

  it("very wide spans list touched bars only and count the rest", () => {
    const r = describeRehearsalTiming([0, 40_004]);
    expect(r.summary.barsListedTruncated).toBe(true);
    expect(r.bars).toHaveLength(2);
    expect(r.bars.length).toBeLessThanOrEqual(MAX_REHEARSAL_BARS_LISTED);
    expect(r.summary.emptyBarsBetween).toBe(10_000);
    expect(r.notes.join("\n")).toMatch(/only the 2 bars carrying onsets/);
  });
});

describe("takes side by side", () => {
  it("change between takes is described; no take is singled out", () => {
    const comparison = compareRehearsalTakes(
      [
        { label: "morning", onsets: [0, 1] },
        { onsets: [0.1, 1.1] },
        { label: "evening", onsets: [-0.1, 0.9] },
      ],
      { bpm: 120 },
    );
    expect(comparison.takes.map((t) => t.label)).toEqual([
      "morning",
      "Take 2",
      "evening",
    ]);
    expect(comparison.takes.map((t) => t.placement)).toEqual([
      "on",
      "behind",
      "ahead",
    ]);
    expect(comparison.consecutiveChanges).toHaveLength(2);
    expect(comparison.consecutiveChanges[0].medianOffsetShiftBeats).toBeCloseTo(0.1, 10);
    expect(comparison.consecutiveChanges[0].medianOffsetShiftMs).toBeCloseTo(50, 10);
    expect(comparison.consecutiveChanges[1].medianOffsetShiftBeats).toBeCloseTo(-0.2, 10);
    expect(comparison.medianOffsetRangeBeats).toBeCloseTo(0.2, 10);
    expect(comparison.label).toMatch(/no take is ranked/);
  });

  it("per-take intended onsets override the shared set", () => {
    const comparison = compareRehearsalTakes(
      [
        { onsets: [0, 1] },
        { onsets: [0, 1], expectedOnsets: [0, 1, 2] },
      ],
      { expectedOnsets: [0, 1] },
    );
    expect(comparison.takes[0].pairedShareOfExpected).toBe(1);
    expect(comparison.takes[1].pairedShareOfExpected).toBeCloseTo(2 / 3, 10);
    expect(comparison.consecutiveChanges[0].pairedShareChange).toBeCloseTo(-1 / 3, 10);
  });

  it("empty comparison and unusable takes stay honest", () => {
    const empty = compareRehearsalTakes([]);
    expect(empty.takes).toEqual([]);
    expect(empty.medianOffsetRangeBeats).toBeNull();
    expect(empty.label).toMatch(/No takes supplied/);

    const mixed = compareRehearsalTakes([{ onsets: [] }, { onsets: [0] }]);
    expect(mixed.takes[0].medianOffsetBeats).toBeNull();
    expect(mixed.consecutiveChanges[0].medianOffsetShiftBeats).toBeNull();
    expect(mixed.medianOffsetRangeBeats).toBeNull();
  });
});

describe("plain-language offsets and descriptive guarantees", () => {
  it("formatTimingOffset in ms, beats, and the on band", () => {
    expect(formatTimingOffset(0)).toBe("on the nearest slot");
    expect(formatTimingOffset(0.02)).toBe("on the nearest slot");
    expect(formatTimingOffset(0.1, { bpm: 120 })).toBe(
      "50 ms behind the nearest slot",
    );
    expect(formatTimingOffset(-0.1)).toBe(
      "0.10 beats ahead of the nearest slot",
    );
    expect(formatTimingOffset(0.1, { toleranceBeats: 0.15 })).toBe(
      "on the nearest slot",
    );
    expect(formatTimingOffset(Number.NaN)).toBe("placement not described");
  });

  it("labels carry no error language and readings no grade keys", () => {
    const r = describeRehearsalTiming(
      [
        { beat: -0.4, lineIndex: 0 },
        { beat: 0.62, lineIndex: 0 },
        { beat: 4.1, lineIndex: 1 },
        { beat: 9.9, lineIndex: 1 },
      ],
      {
        bpm: 90,
        swing: 0.5,
        expectedOnsets: [0, 0.5, 4, 8, 12],
      },
    );
    const comparison = compareRehearsalTakes(
      [{ onsets: [0, 1] }, { onsets: [0.2, 1.2] }],
      { bpm: 90 },
    );
    const copy = [
      ...r.assumptions,
      ...r.notes,
      r.summary.label,
      ...r.bars.map((b) => b.label),
      ...r.lines.map((l) => l.label),
      comparison.label,
      ...comparison.takes.map((t) => t.reading.summary.label),
    ];
    for (const text of copy) expect(errorLanguageIn(text)).toBeNull();
    const forbidden = ["score", "grade", "rank", "severity", "error", "best", "worst"];
    const records: object[] = [
      r.summary,
      r.events[0],
      r.bars[0],
      r.lines[0],
      comparison,
      comparison.takes[0],
      comparison.consecutiveChanges[0],
    ];
    if (r.summary.offsetStats) records.push(r.summary.offsetStats);
    if (r.summary.drift) records.push(r.summary.drift);
    for (const record of records) {
      for (const key of Object.keys(record)) {
        expect(forbidden).not.toContain(key);
      }
    }
    expect(r.summary.label).toMatch(/no grade is assigned/);
  });
});
