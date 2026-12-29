// Beat-grid alignment tests (wave 9, lane 5).
// Fixtures are hand-computed: slot/bar/beat positions, swung offbeat
// times against the metronome's offsets, line-per-bar vs continuous
// layouts, pickup, carry-over/shared slots, stress placement as
// description (unknown stays unknown), and performed onsets measured
// against the swung grid. No grading: labels are checked against the
// engine's error-language gate and summaries carry no score keys.
import { describe, expect, it } from "vitest";
import {
  MAX_GRID_SYLLABLES,
  alignOnsetsToBeatGrid,
  alignSyllablesToBeatGrid,
  alignTextToBeatGrid,
  describeSwing,
  nearestGridSlot,
  resolveBeatGrid,
  slotPosition,
} from "../src/music/beatGrid";
import { errorLanguageIn } from "../src/engine/gates";

describe("slot positions", () => {
  it("straight eighths in 4/4 at 120 BPM", () => {
    const downbeat = slotPosition(0, { bpm: 120 });
    expect(downbeat).toMatchObject({
      bar: 0,
      beatInBar: 0,
      subdivisionIndex: 0,
      onBeat: true,
      onDownbeat: true,
      isPickup: false,
      accentedBeat: true,
      straightBeat: 0,
      swungBeat: 0,
      timeSeconds: 0,
      label: "bar 1, beat 1 (downbeat)",
    });
    const offbeat = slotPosition(1, { bpm: 120 });
    expect(offbeat.straightBeat).toBe(0.5);
    expect(offbeat.swungBeat).toBe(0.5);
    expect(offbeat.timeSeconds).toBe(0.25);
    expect(offbeat.onBeat).toBe(false);
    expect(offbeat.label).toBe("bar 1, beat 1, eighth 2 of 2");
    // Slot 8 is the next bar's downbeat, 4 beats * 0.5 s in.
    const nextBar = slotPosition(8, { bpm: 120 });
    expect(nextBar.bar).toBe(1);
    expect(nextBar.onDownbeat).toBe(true);
    expect(nextBar.timeSeconds).toBe(2);
  });

  it("full swing moves the offbeat to the triplet position, nothing else", () => {
    const swung = slotPosition(1, { bpm: 120, swing: 1 });
    expect(swung.bar).toBe(0);
    expect(swung.beatInBar).toBe(0);
    expect(swung.subdivisionIndex).toBe(1);
    expect(swung.straightBeat).toBe(0.5);
    expect(swung.swungBeat).toBeCloseTo(2 / 3, 10);
    expect(swung.swingDelayBeats).toBeCloseTo(1 / 6, 10);
    expect(swung.timeSeconds).toBeCloseTo(1 / 3, 10);
    expect(swung.straightTimeSeconds).toBe(0.25);
    expect(swung.swingDelayMs).toBeCloseTo(1000 / 12, 6);
    // Beats themselves never move under swing.
    expect(slotPosition(2, { bpm: 120, swing: 1 }).swungBeat).toBe(1);
    expect(slotPosition(2, { bpm: 120, swing: 1 }).swingDelayMs).toBe(0);
  });

  it("negative slots sit in the pickup bar", () => {
    const pickup = slotPosition(-1, { bpm: 120, swing: 1 });
    expect(pickup.isPickup).toBe(true);
    expect(pickup.bar).toBe(-1);
    expect(pickup.beatInBar).toBe(3);
    expect(pickup.subdivisionIndex).toBe(1);
    expect(pickup.swungBeat).toBeCloseTo(-1 / 3, 10);
    expect(pickup.label).toBe("pickup bar, beat 4, eighth 2 of 2");
  });

  it("compound meter accents dotted-quarter groups; BPM counts denominator beats", () => {
    const grid = resolveBeatGrid({ bpm: 120, timeSignature: "6/8" });
    expect(grid.slotsPerBar).toBe(12); // 6 eighth beats * 2 slots
    expect(grid.secondsPerBeat).toBe(0.5);
    expect(grid.secondsPerBar).toBe(3);
    expect(slotPosition(0, { timeSignature: "6/8" }).accentedBeat).toBe(true);
    // Beat 2 (slot 2) unaccented, beat 4 (slot 6) accented in 6/8.
    expect(slotPosition(2, { timeSignature: "6/8" }).accentedBeat).toBe(false);
    expect(slotPosition(6, { timeSignature: "6/8" }).accentedBeat).toBe(true);
    expect(slotPosition(12, { timeSignature: "6/8" }).bar).toBe(1);
  });

  it("startBar offsets numbering and labels", () => {
    const pos = slotPosition(0, { startBar: 8 });
    expect(pos.bar).toBe(8);
    expect(pos.label).toBe("bar 9, beat 1 (downbeat)");
  });
});

describe("swing description", () => {
  it("straight, medium, and triplet swing ratios", () => {
    const straight = describeSwing(0);
    expect(straight.offbeatOffset).toBe(0.5);
    expect(straight.longShortRatio).toBe(1);
    expect(straight.label).toBe("straight");

    const medium = describeSwing(0.5);
    expect(medium.offbeatOffset).toBeCloseTo(7 / 12, 10);
    expect(medium.longShortRatio).toBeCloseTo(1.4, 10);
    expect(medium.label).toBe("medium swing");

    const triplet = describeSwing(1);
    expect(triplet.offbeatOffset).toBeCloseTo(2 / 3, 10);
    expect(triplet.longShortRatio).toBeCloseTo(2, 10);
    expect(triplet.label).toBe("triplet swing");

    expect(describeSwing(0.2).label).toBe("light swing");
    expect(describeSwing(0.9).label).toBe("strong swing");
    // Out-of-range swing clamps rather than breaking the grid.
    expect(describeSwing(5).swing).toBe(1);
    expect(describeSwing(Number.NaN).swing).toBe(0);
  });

  it("sixteenths swing the odd slots; triplets and off are explicit", () => {
    const sixteenths = describeSwing(1, "sixteenths");
    expect(sixteenths.offsets[0]).toBe(0);
    expect(sixteenths.offsets[1]).toBeCloseTo(1 / 3, 10);
    expect(sixteenths.offsets[2]).toBe(0.5);
    expect(sixteenths.offsets[3]).toBeCloseTo(5 / 6, 10);
    expect(sixteenths.longShortRatio).toBeCloseTo(2, 10);
    expect(sixteenths.note).toMatch(/middle sixteenth stays/);

    const triplets = describeSwing(1, "triplets");
    expect(triplets.offsets).toEqual([0, 1 / 3, 2 / 3]);
    expect(triplets.label).toBe("triplet grid");
    expect(triplets.note).toMatch(/does not move them/);

    const off = describeSwing(1, "off");
    expect(off.offbeatOffset).toBeNull();
    expect(off.longShortRatio).toBeNull();
    expect(off.label).toBe("no offbeat slots");
  });
});

describe("line-per-bar placement", () => {
  it("full bar then open bar, stressed syllables on beats", () => {
    const a = alignSyllablesToBeatGrid(
      [
        { syllables: 8, stressPattern: "10101010" },
        { syllables: 4, stressPattern: "1000" },
      ],
      { bpm: 90 },
    );
    expect(a.grid.timeSignatureText).toBe("4/4");
    expect(a.placements).toHaveLength(12);
    expect(a.lines[0]).toMatchObject({
      capacitySlots: 8,
      openSlots: 0,
      overflowSlots: 0,
      endsOnBarline: true,
      startsOnDownbeat: true,
      stressedCount: 4,
      stressedOnBeat: 4,
      stressedOffBeat: 0,
    });
    expect(a.lines[1]).toMatchObject({
      startSlot: 8,
      startBar: 1,
      openSlots: 4,
      endsOnBarline: false,
    });
    expect(a.bars).toHaveLength(2);
    expect(a.bars[0]).toMatchObject({
      syllableCount: 8,
      distinctSlotsOccupied: 8,
      openSlots: 0,
      occupancy: 1,
      downbeatSyllable: true,
    });
    expect(a.bars[1]).toMatchObject({ syllableCount: 4, occupancy: 0.5 });
    expect(a.summary.meanSyllablesPerBar).toBe(6);
    expect(a.summary.downbeatShare).toBeCloseTo(2 / 12, 10);
    expect(a.summary.stressedOnBeatShare).toBe(1);
    expect(a.summary.stressedOffBeatShare).toBe(0);
    expect(a.summary.stressedOnDownbeatShare).toBeCloseTo(2 / 5, 10);
    expect(a.summary.linesEndingOnBarline).toBe(1);
  });

  it("text counts are estimated and mapped to words", () => {
    const a = alignSyllablesToBeatGrid(["one two three four"]);
    expect(a.lines[0].syllables).toBe(4);
    expect(a.lines[0].estimated).toBe(true);
    expect(a.placements.map((p) => p.word)).toEqual([
      "one",
      "two",
      "three",
      "four",
    ]);
    expect(a.placements.map((p) => p.wordIndex)).toEqual([0, 1, 2, 3]);
    expect(a.notes.join("\n")).toMatch(/labeled estimated/);
  });

  it("supplied count supersedes estimate; word mapping drops on mismatch", () => {
    const a = alignSyllablesToBeatGrid([{ text: "hello world", syllables: 5 }]);
    expect(a.lines[0].syllables).toBe(5);
    expect(a.lines[0].estimated).toBe(false);
    expect(a.placements.every((p) => p.word === null)).toBe(true);
    expect(a.notes.join("\n")).toMatch(/not mapped to words/);
  });

  it("carry-over past the span shares slots with the next line's start", () => {
    const a = alignSyllablesToBeatGrid([{ syllables: 10 }, { syllables: 8 }]);
    expect(a.lines[0].overflowSlots).toBe(2);
    expect(a.lines[0].endsOnBarline).toBe(false);
    expect(a.summary.linesCarryingOver).toBe(1);
    expect(a.bars).toHaveLength(2);
    // Bar 2 holds the 2 carried syllables plus line 2's 8: 10
    // syllables on 8 distinct slots, 2 of them shared.
    expect(a.bars[1]).toMatchObject({
      syllableCount: 10,
      distinctSlotsOccupied: 8,
      sharedSlots: 2,
      occupancy: 1,
      lineIndexes: [0, 1],
    });
    expect(a.bars[1].label).toMatch(/shared by two lines/);
  });

  it("a long single line extends the bar range past its span", () => {
    const a = alignSyllablesToBeatGrid([{ syllables: 20 }]);
    expect(a.bars.map((b) => b.syllableCount)).toEqual([8, 8, 4]);
    expect(a.lines[0].barsSpanned).toBe(3);
    expect(a.lines[0].overflowSlots).toBe(12);
  });

  it("blank line is a rest bar; barsPerLine widens the span", () => {
    const a = alignSyllablesToBeatGrid([
      { syllables: 2 },
      { syllables: 0 },
      { syllables: 2 },
    ]);
    expect(a.bars.map((b) => b.isRest)).toEqual([false, true, false]);
    expect(a.lines[1].label).toMatch(/rest/);
    expect(a.lines[2].startBar).toBe(2);
    expect(a.summary.restBarCount).toBe(1);
    expect(a.summary.restLineCount).toBe(1);

    const wide = alignSyllablesToBeatGrid(
      [{ syllables: 16 }, { syllables: 4 }],
      { barsPerLine: 2 },
    );
    expect(wide.lines[0].capacitySlots).toBe(16);
    expect(wide.lines[0].overflowSlots).toBe(0);
    expect(wide.lines[1].startBar).toBe(2);
    expect(wide.bars).toHaveLength(4);
  });
});

describe("continuous layout and pickup", () => {
  it("cursor carries across lines and barlines; blank separates", () => {
    const a = alignSyllablesToBeatGrid(
      [{ syllables: 6 }, { syllables: 0 }, { syllables: 6 }],
      { layout: "continuous" },
    );
    expect(a.lines[1].startSlot).toBeNull();
    expect(a.lines[1].barsSpanned).toBe(0);
    expect(a.lines[2].startSlot).toBe(6);
    expect(a.lines[2].startBar).toBe(0);
    expect(a.lines[2].endBar).toBe(1);
    expect(a.lines[2].barsSpanned).toBe(2);
    expect(a.lines[2].capacitySlots).toBeNull();
    expect(a.lines[2].openSlots).toBeNull();
    expect(a.lines[2].overflowSlots).toBe(0);
    expect(a.bars.map((b) => b.syllableCount)).toEqual([8, 4]);
  });

  it("pickup syllables sit before the first downbeat", () => {
    const a = alignSyllablesToBeatGrid([{ syllables: 10 }], {
      pickupSlots: 2,
    });
    expect(a.placements[0]).toMatchObject({
      slotIndex: -2,
      bar: -1,
      beatInBar: 3,
      subdivisionIndex: 0,
      isPickup: true,
    });
    expect(a.placements[2]).toMatchObject({ slotIndex: 0, onDownbeat: true });
    expect(a.lines[0].startsOnDownbeat).toBe(false);
    expect(a.lines[0].endsOnBarline).toBe(true);
    expect(a.bars).toHaveLength(2);
    expect(a.bars[0]).toMatchObject({ isPickup: true, syllableCount: 2 });
    expect(a.bars[1]).toMatchObject({ bar: 0, syllableCount: 8 });
    expect(a.summary.pickupSyllables).toBe(2);
    // Mean per bar excludes the partial pickup bar.
    expect(a.summary.meanSyllablesPerBar).toBe(8);
    expect(a.assumptions.join("\n")).toMatch(/pickup/);
  });

  it("pickup larger than a bar clamps inside the bar with a note", () => {
    const grid = resolveBeatGrid({ pickupSlots: 99 });
    expect(grid.pickupSlots).toBe(7);
    expect(grid.notes.join("\n")).toMatch(/Pickup of 99/);
  });
});

describe("stress honesty", () => {
  it("no pattern: unknown stress, null shares, named note", () => {
    const a = alignSyllablesToBeatGrid([{ syllables: 4 }]);
    expect(a.placements.every((p) => p.stress === "unknown")).toBe(true);
    expect(a.summary.knownStressCount).toBe(0);
    expect(a.summary.stressedOnBeatShare).toBeNull();
    expect(a.summary.stressedOffBeatShare).toBeNull();
    expect(a.notes.join("\n")).toMatch(/never|rather than invented/);
  });

  it("stressed offbeats and secondary stress are counted as placement", () => {
    const a = alignSyllablesToBeatGrid([
      { syllables: 4, stressPattern: "0102" },
    ]);
    expect(a.placements.map((p) => p.stress)).toEqual([
      "unstressed",
      "primary",
      "unstressed",
      "secondary",
    ]);
    expect(a.summary.stressedCount).toBe(2);
    expect(a.summary.stressedOffBeatShare).toBe(1);
    expect(a.summary.stressedOnBeatShare).toBe(0);
    expect(a.bars[0].stressedOffBeat).toBe(2);
  });

  it("short pattern leaves the rest unknown with a note", () => {
    const a = alignSyllablesToBeatGrid([
      { syllables: 4, stressPattern: "10" },
    ]);
    expect(a.placements.map((p) => p.stress)).toEqual([
      "primary",
      "unstressed",
      "unknown",
      "unknown",
    ]);
    expect(a.summary.knownStressCount).toBe(2);
    expect(a.notes.join("\n")).toMatch(/covers 2 of 4/);
  });
});

describe("tempo, meter, and option validation", () => {
  it("without BPM placement stands and times are null", () => {
    const a = alignSyllablesToBeatGrid([{ syllables: 2 }], { swing: 1 });
    expect(a.grid.bpm).toBeNull();
    expect(a.placements[1].swungBeat).toBeCloseTo(2 / 3, 10);
    expect(a.placements[1].timeSeconds).toBeNull();
    expect(a.placements[1].swingDelayMs).toBeNull();
    expect(a.notes.join("\n")).toMatch(/No BPM supplied/);
  });

  it("invalid BPM is named; out-of-range BPM clamps with a note", () => {
    for (const bpm of [0, -90, Number.NaN, Number.POSITIVE_INFINITY]) {
      const grid = resolveBeatGrid({ bpm });
      expect(grid.bpm).toBeNull();
      expect(grid.notes.join("\n")).toMatch(/not a usable tempo/);
    }
    const clamped = resolveBeatGrid({ bpm: 1000 });
    expect(clamped.bpm).toBe(300);
    expect(clamped.notes.join("\n")).toMatch(/read as 300/);
  });

  it("invalid meter/subdivision/layout fall back out loud", () => {
    const grid = resolveBeatGrid({
      timeSignature: "banana",
      subdivision: "quintuplets" as never,
      layout: "spiral" as never,
      barsPerLine: 0,
      swing: 2,
    });
    expect(grid.timeSignatureText).toBe("4/4");
    expect(grid.subdivision).toBe("eighths");
    expect(grid.layout).toBe("line-per-bar");
    expect(grid.barsPerLine).toBe(1);
    expect(grid.swing).toBe(1);
    const notes = grid.notes.join("\n");
    expect(notes).toMatch(/could not be read/);
    expect(notes).toMatch(/not one of/);
    expect(notes).toMatch(/not line-per-bar or continuous/);
  });

  it("swing with triplets/off is noted as moving nothing", () => {
    expect(
      resolveBeatGrid({ subdivision: "triplets", swing: 0.5 }).notes.join("\n"),
    ).toMatch(/already sit on the swung grid/);
    expect(
      resolveBeatGrid({ subdivision: "off", swing: 0.5 }).notes.join("\n"),
    ).toMatch(/no offbeat slot/);
  });

  it("subdivision choices reshape slots per bar", () => {
    expect(resolveBeatGrid({ subdivision: "off" }).slotsPerBar).toBe(4);
    expect(resolveBeatGrid({ subdivision: "sixteenths" }).slotsPerBar).toBe(16);
    expect(resolveBeatGrid({ subdivision: "triplets" }).slotsPerBar).toBe(12);
    const off = alignSyllablesToBeatGrid([{ syllables: 4 }], {
      subdivision: "off",
    });
    expect(off.placements.every((p) => p.onBeat)).toBe(true);
    expect(off.lines[0].endsOnBarline).toBe(true);
    const triplets = alignSyllablesToBeatGrid([{ syllables: 6 }], {
      subdivision: "triplets",
    });
    expect(triplets.placements[1].swungBeat).toBeCloseTo(1 / 3, 10);
    expect(triplets.placements[3].beatInBar).toBe(1);
  });
});

describe("performed onsets against the swung grid", () => {
  it("a swung delivery reads on against a swung grid, behind a straight one", () => {
    const swung = nearestGridSlot(2 / 3, { swing: 1, bpm: 120 });
    expect(swung?.slot.slotIndex).toBe(1);
    expect(swung?.offsetBeats).toBeCloseTo(0, 10);
    expect(swung?.placement).toBe("on");

    const straight = nearestGridSlot(2 / 3, { bpm: 120 });
    expect(straight?.slot.slotIndex).toBe(1);
    expect(straight?.offsetBeats).toBeCloseTo(1 / 6, 10);
    expect(straight?.placement).toBe("behind");
    expect(straight?.offsetMs).toBeCloseTo(1000 / 12, 6);
  });

  it("ahead placement, exact ties go to the earlier slot, invalid is null", () => {
    const ahead = nearestGridSlot(0.5, { swing: 1 });
    expect(ahead?.slot.slotIndex).toBe(1);
    expect(ahead?.offsetBeats).toBeCloseTo(-1 / 6, 10);
    expect(ahead?.placement).toBe("ahead");

    const tie = nearestGridSlot(0.25, {});
    expect(tie?.slot.slotIndex).toBe(0);
    expect(tie?.offsetBeats).toBe(0.25);
    expect(tie?.placement).toBe("behind");
    // A wider tolerance band reads the same offset as on.
    expect(nearestGridSlot(0.25, { toleranceBeats: 0.25 })?.placement).toBe("on");

    expect(nearestGridSlot(Number.NaN)).toBeNull();
    expect(nearestGridSlot(Number.POSITIVE_INFINITY)).toBeNull();
  });

  it("batch reading: shares, median, spread, dropped onsets", () => {
    const a = alignOnsetsToBeatGrid([0.1, -0.1, 0, Number.NaN], {
      bpm: 120,
    });
    expect(a.onsets).toHaveLength(3);
    expect(a.droppedOnsets).toBe(1);
    expect(a.meanOffsetBeats).toBeCloseTo(0, 10);
    expect(a.medianOffsetBeats).toBe(0);
    expect(a.spreadBeats).toBeCloseTo(Math.sqrt(0.02 / 3), 10);
    expect(a.shares?.on).toBeCloseTo(1 / 3, 10);
    expect(a.shares?.ahead).toBeCloseTo(1 / 3, 10);
    expect(a.shares?.behind).toBeCloseTo(1 / 3, 10);
    expect(a.label).toMatch(/sit on the nearest slots/);
    expect(a.notes.join("\n")).toMatch(/left out/);
  });

  it("swung batch label names the swing; empty batch is honest", () => {
    const swung = alignOnsetsToBeatGrid([0, 2 / 3, 1, 5 / 3], {
      swing: 1,
      bpm: 120,
    });
    expect(swung.shares?.on).toBe(1);
    expect(swung.medianOffsetBeats).toBeCloseTo(0, 10);
    expect(swung.label).toMatch(/triplet swing/);

    const empty = alignOnsetsToBeatGrid([]);
    expect(empty.meanOffsetBeats).toBeNull();
    expect(empty.shares).toBeNull();
    expect(empty.label).toMatch(/No usable onsets/);
  });
});

describe("text entry, empties, cap, and descriptive language", () => {
  it("alignTextToBeatGrid splits lines and ignores a trailing newline", () => {
    const a = alignTextToBeatGrid("one two\r\nthree four\n");
    expect(a.lines).toHaveLength(2);
    expect(a.summary.totalSyllables).toBe(4);
    expect(a.bars).toHaveLength(2);
  });

  it("empty input: no bars, null shares, honest label", () => {
    const a = alignSyllablesToBeatGrid([]);
    expect(a.placements).toEqual([]);
    expect(a.bars).toEqual([]);
    expect(a.summary.meanSyllablesPerBar).toBeNull();
    expect(a.summary.overallOccupancy).toBeNull();
    expect(a.summary.downbeatShare).toBeNull();
    expect(a.summary.label).toMatch(/grid stands empty/);

    const blankContinuous = alignSyllablesToBeatGrid(["", ""], {
      layout: "continuous",
    });
    expect(blankContinuous.bars).toEqual([]);
    expect(blankContinuous.summary.restLineCount).toBe(2);
  });

  it("placement cap truncates with the request total kept honest", () => {
    const a = alignSyllablesToBeatGrid([
      { syllables: MAX_GRID_SYLLABLES + 5 },
    ]);
    expect(a.placements).toHaveLength(MAX_GRID_SYLLABLES);
    expect(a.summary.truncated).toBe(true);
    expect(a.summary.requestedSyllables).toBe(MAX_GRID_SYLLABLES + 5);
    expect(a.lines[0].placedSyllables).toBe(MAX_GRID_SYLLABLES);
    expect(a.notes.join("\n")).toMatch(/capped/);
  });

  it("labels carry no error language and summaries no grade keys", () => {
    const a = alignSyllablesToBeatGrid(
      [
        { text: "one two three", stressPattern: "010" },
        { syllables: 12 },
        { syllables: 0 },
      ],
      { bpm: 90, swing: 0.5, pickupSlots: 1 },
    );
    const copy = [
      ...a.assumptions,
      ...a.notes,
      a.summary.label,
      a.swing.label,
      a.swing.note,
      ...a.lines.map((l) => l.label),
      ...a.bars.map((b) => b.label),
      ...a.placements.map((p) => p.label),
    ];
    for (const text of copy) expect(errorLanguageIn(text)).toBeNull();
    for (const record of [a.summary, a.lines[0], a.bars[0]]) {
      for (const key of Object.keys(record)) {
        expect(["score", "grade", "rank", "severity", "error"]).not.toContain(
          key,
        );
      }
    }
    expect(a.summary.label).toMatch(/do not grade/);
  });
});
