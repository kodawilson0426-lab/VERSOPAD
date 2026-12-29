// Rhythmic-pattern tests (wave 15, lane 6).
// Fixtures are hand-computed: tresillo / backbeat / clave onset
// sets matched exactly, pickup bars and written barlines against
// the meter, note values read against the beat's denominator,
// triplet fractions, offbeat hits sustained across the beat,
// repeated event and bar patterns, additive groupings, and
// transforms that carry labels without inventing accents.
// No grading: labels pass the error-language gate and readings
// carry no score/rank/grade keys.
import { describe, expect, it } from "vitest";
import {
  MAX_RHYTHM_EVENTS,
  compareRhythms,
  describeRhythmPattern,
  durationFamilyOf,
  eventsFromOnsets,
  fractionOf,
  groupingPartitions,
  parseRhythmText,
  placementOf,
  retrogradeRhythm,
  rotateRhythm,
  scaleRhythm,
  swapHitsAndRests,
} from "../src/music/rhythmDepth";
import { errorLanguageIn } from "../src/engine/gates";

describe("named onset patterns", () => {
  it("tresillo: 1.5 + 1.5 + 1 over four beats", () => {
    const reading = describeRhythmPattern("1.5 1.5 1");
    expect(reading.hitCount).toBe(3);
    expect(reading.restCount).toBe(0);
    expect(reading.events.map((e) => e.onsetBeat)).toEqual([0, 1.5, 3]);
    expect(reading.events.map((e) => e.placement)).toEqual([
      "downbeat", "half-beat", "on-beat",
    ]);
    expect(reading.namedMatches.map((m) => m.id)).toEqual(["tresillo"]);
    expect(reading.namedMatches[0].cycles).toBe(1);
    expect(reading.label).toContain("tresillo");
    expect(reading.label).toContain("not graded");

    expect(reading.totals).toMatchObject({
      totalBeats: 4, hitBeats: 4, restBeats: 0, hitShare: 1,
      hitsPerBeat: 0.75, hitsPerBar: 3, fullBars: 1, remainderBeats: 0,
    });
    expect(reading.interOnset.intervals).toEqual([1.5, 1.5]);
    expect(reading.interOnset.even).toBe(true);
    expect(reading.interOnset.variationRatio).toBe(0);
    expect(reading.hitDurations.meanBeats).toBe(1.3333);
    expect(reading.hitDurations.medianBeats).toBe(1.5);
    expect(reading.hitDurations.mostHeard).toEqual([
      { beats: 1.5, count: 2, share: 0.67 },
    ]);
    expect(reading.grid.occupancy).toBe("x-----x-----x---");
    expect(reading.bars.bars[0].patternSignature).toBe("0+1.5,1.5+1.5,3+1");
    // The half-beat hit is still sounding when beat three arrives.
    expect(reading.offbeat.offbeatHits).toBe(1);
    expect(reading.offbeat.offbeatSustainedAcrossBeat).toEqual([1]);
    expect(reading.offbeat.hitsCrossingBeat).toEqual([0, 1]);
    expect(reading.offbeat.hitsCrossingBarline).toEqual([]);
    // Four beats group only as 2+2; a hit starts at 0 but not at 2.
    expect(reading.groupings).toEqual([
      {
        groups: [2, 2], boundaries: [0, 2],
        boundariesWithHitOnset: 1, boundariesTotal: 2,
        allBoundariesHaveHitOnset: false,
      },
    ]);
    // No meter was stated, and the assumption says so.
    expect(reading.meter).toMatchObject({
      beatsPerBar: 4, source: "default", timeSignatureText: null,
    });
    expect(reading.assumptions.join(" ")).toContain("No meter was stated");
  });

  it("backbeat, four on the floor, habanera, and waltz downbeat", () => {
    const backbeat = describeRhythmPattern("r1 1> r1 1>", {
      timeSignature: "4/4",
    });
    expect(backbeat.namedMatches.map((m) => m.id)).toEqual(["backbeat"]);
    expect(backbeat.meter.source).toBe("stated-time-signature");
    expect(backbeat.assumptions.join(" ")).not.toContain("No meter");
    expect(backbeat.totals).toMatchObject({
      hitShare: 0.5, restShare: 0.5, leadingRestBeats: 1,
      trailingRestBeats: 0,
    });
    expect(backbeat.interOnset.intervals).toEqual([2]);
    expect(backbeat.interOnset.even).toBeNull();
    expect(backbeat.grid.occupancy).toBe("....X---....X---");
    expect(backbeat.accents).toMatchObject({
      statedAccents: 2, statedPlain: 0, unknown: 0,
      accentedOnBeat: 2, accentedOnDownbeat: 0, accentedOffbeat: 0,
      accentedShareOfStated: 1,
    });
    expect(backbeat.restPlacement).toMatchObject({
      downbeat: 1, onBeat: 1, total: 2,
    });
    expect(backbeat.offbeat.restsOnDownbeat).toBe(1);

    expect(
      describeRhythmPattern("1 1 1 1").namedMatches.map((m) => m.id),
    ).toEqual(["four-on-the-floor"]);
    expect(
      describeRhythmPattern("2 2").namedMatches.map((m) => m.id),
    ).toEqual(["two-beat-march"]);

    const habanera = describeRhythmPattern("0.75 0.25 0.5 0.5");
    expect(habanera.namedMatches.map((m) => m.id)).toEqual(["habanera"]);
    expect(habanera.events.map((e) => e.placement)).toEqual([
      "downbeat", "other-fraction", "on-beat", "half-beat",
    ]);
    expect(habanera.fractions.hitFamilies).toEqual({
      binary: 4, "triplet-family": 0, "other-fraction": 0,
    });
    expect(habanera.offbeat.offbeatSustainedAcrossBeat).toEqual([]);

    const waltz = describeRhythmPattern("3 3", { timeSignature: "3/4" });
    expect(waltz.namedMatches).toMatchObject([
      { id: "waltz-downbeat", cycles: 2 },
    ]);
    expect(waltz.bars.barCount).toBe(2);
  });

  it("clave side orders are distinct exact onset sets", () => {
    const son32 = eventsFromOnsets([0, 1.5, 3, 5, 6], {
      totalBeats: 8, hitBeats: 0.5,
    });
    expect(son32.unread).toEqual([]);
    expect(
      describeRhythmPattern(son32.events).namedMatches.map((m) => m.id),
    ).toEqual(["son-clave-3-2"]);

    const son23 = eventsFromOnsets([1, 2, 4, 5.5, 7], {
      totalBeats: 8, hitBeats: 0.5,
    });
    expect(
      describeRhythmPattern(son23.events).namedMatches.map((m) => m.id),
    ).toEqual(["son-clave-2-3"]);

    const rumba = eventsFromOnsets([0, 1.5, 3.5, 5, 6], {
      totalBeats: 8, hitBeats: 0.5,
    });
    expect(
      describeRhythmPattern(rumba.events).namedMatches.map((m) => m.id),
    ).toEqual(["rumba-clave-3-2"]);

    // One onset moved: no named match is claimed.
    const moved = eventsFromOnsets([0, 1.5, 3, 5, 6.5], {
      totalBeats: 8, hitBeats: 0.5,
    });
    expect(describeRhythmPattern(moved.events).namedMatches).toEqual([]);
  });

  it("tresillo twice: two cycles, repeated bar, contained patterns", () => {
    const reading = describeRhythmPattern("1.5 1.5 1 1.5 1.5 1");
    expect(reading.namedMatches).toMatchObject([
      { id: "tresillo", cycles: 2 },
    ]);
    expect(reading.bars.repeatedPatterns).toEqual([
      { patternSignature: "0+1.5,1.5+1.5,3+1", bars: [1, 2], count: 2 },
    ]);
    expect(reading.bars.densestBars).toEqual([1, 2]);
    expect(reading.bars.sparsestBars).toEqual([1, 2]);
    expect(reading.patterns.searchedEventLengths).toEqual([2, 3, 4]);
    expect(reading.patterns.patternCount).toBe(3);
    expect(reading.patterns.longestRepeatedEventLength).toBe(3);
    const three = reading.patterns.patterns.find((p) => p.eventLength === 3);
    expect(three?.signature).toBe("hit:1.5,hit:1.5,hit:1");
    expect(three?.occurrences.map((o) => o.event)).toEqual([0, 3]);
    expect(three?.occurrences.map((o) => o.onsetBeat)).toEqual([0, 4]);
    expect(three?.containedInLonger).toBe(false);
    const twos = reading.patterns.patterns.filter((p) => p.eventLength === 2);
    expect(twos).toHaveLength(2);
    expect(twos.every((p) => p.containedInLonger)).toBe(true);
  });
});

describe("meter, pickup, and written barlines", () => {
  it("pickup segment is bar 0 and blocks a downbeat pattern match", () => {
    const reading = describeRhythmPattern("1 1 1 1 1", { pickupBeats: 1 });
    expect(reading.events[0]).toMatchObject({
      bar: 0, positionInBar: 3, placement: "on-beat",
    });
    expect(reading.events[1]).toMatchObject({
      bar: 1, positionInBar: 0, placement: "downbeat",
    });
    expect(reading.bars.bars.map((b) => [b.bar, b.kind])).toEqual([
      [0, "pickup"], [1, "full"],
    ]);
    expect(reading.bars.bars[0].patternSignature).toBe("3+1");
    expect(reading.totals).toMatchObject({ fullBars: 1, remainderBeats: 0 });
    // The four full-bar hits alone would be four on the floor; the
    // pickup hit is part of the rhythm, so no match is claimed.
    expect(reading.namedMatches).toEqual([]);

    const setAside = describeRhythmPattern("1 1 1 1", { pickupBeats: 4 });
    expect(setAside.meter.pickupBeats).toBe(0);
    expect(setAside.assumptions.join(" ")).toContain("set aside");
  });

  it("written barlines are checked against the meter, not obeyed", () => {
    const reading = describeRhythmPattern("| 1 1 | 1 1 |");
    expect(reading.writtenBarlines).toEqual({
      count: 3, positions: [0, 2, 4], coincidingWithMeter: 2, elsewhere: 1,
    });
    expect(reading.bars.barCount).toBe(1);
    expect(parseRhythmText("1 | 1")).toEqual([
      { durationBeats: 1, barlineAfter: true },
      { durationBeats: 1 },
    ]);
  });

  it("note values read against the beat denominator in 6/8", () => {
    const eighths = describeRhythmPattern("e e e e e e", {
      timeSignature: "6/8",
    });
    expect(eighths.totals.totalBeats).toBe(6);
    expect(eighths.meter).toMatchObject({
      beatsPerBar: 6, beatDenominator: 8, timeSignatureText: "6/8",
    });
    expect(eighths.hitPlacement).toMatchObject({ downbeat: 1, onBeat: 5 });
    expect(eighths.groupings.map((g) => g.groups)).toEqual([
      [2, 2, 2], [3, 3],
    ]);
    expect(eighths.groupings.every((g) => g.allBoundariesHaveHitOnset))
      .toBe(true);

    const quarters = describeRhythmPattern("q q q", { timeSignature: "6/8" });
    expect(quarters.events.map((e) => e.durationBeats)).toEqual([2, 2, 2]);
    expect(quarters.events.map((e) => e.positionInBar)).toEqual([0, 2, 4]);

    const conflict = describeRhythmPattern("1 1 1", {
      timeSignature: "3/4", beatsPerBar: 4,
    });
    expect(conflict.meter.beatsPerBar).toBe(3);
    expect(conflict.assumptions.join(" ")).toContain("time signature");

    const unreadMeter = describeRhythmPattern("1 1 1 1", {
      timeSignature: "6/5",
    });
    expect(unreadMeter.meter).toMatchObject({ beatsPerBar: 4, source: "default" });
    expect(unreadMeter.assumptions.join(" ")).toContain("set aside");
  });

  it("additive groupings of seven, all of them", () => {
    expect(groupingPartitions(7)).toEqual([
      [2, 2, 3], [2, 3, 2], [3, 2, 2],
    ]);
    expect(groupingPartitions(5)).toEqual([[2, 3], [3, 2]]);
    expect(groupingPartitions(4)).toEqual([[2, 2]]);
    expect(groupingPartitions(1)).toEqual([]);
    expect(groupingPartitions(17)).toEqual([]);

    const reading = describeRhythmPattern("2 2 3", { beatsPerBar: 7 });
    expect(reading.groupings.map((g) => [
      g.groups, g.boundariesWithHitOnset, g.allBoundariesHaveHitOnset,
    ])).toEqual([
      [[2, 2, 3], 3, true],
      [[2, 3, 2], 2, false],
      [[3, 2, 2], 1, false],
    ]);
  });
});

describe("tokens, fractions, and unread input", () => {
  it("step tokens, sustain, and stated accent", () => {
    expect(parseRhythmText("X-x.")).toEqual([
      { durationBeats: 0.5, fromStep: true, accent: true },
      { sustain: true, durationBeats: 0.5, fromStep: true },
      { durationBeats: 0.5, fromStep: true },
      { rest: true, durationBeats: 0.5, fromStep: true },
    ]);
    const reading = describeRhythmPattern("X-x.");
    expect(reading.hitCount).toBe(2);
    expect(reading.events.map((e) => [e.kind, e.onsetBeat, e.durationBeats]))
      .toEqual([
        ["hit", 0, 1], ["hit", 1, 0.5], ["rest", 1.5, 0.5],
      ]);
    expect(reading.grid.occupancy).toBe("X---x-..");
    expect(reading.accents).toMatchObject({
      statedAccents: 1, unknown: 1, accentedShareOfStated: 1,
    });
    expect(reading.assumptions.join(" ")).toContain("step tokens carry");

    const orphan = describeRhythmPattern("- x");
    expect(orphan.hitCount).toBe(1);
    expect(orphan.unread[0].reason).toContain("no preceding hit");
  });

  it("note values, dots, triplets, labels, and bare rests", () => {
    const parsed = parseRhythmText("q e. rq e3 1:kick R");
    expect(parsed[0]).toEqual({ durationBeats: 1 });
    expect(parsed[1]).toEqual({ durationBeats: 0.75 });
    expect(parsed[2]).toEqual({ rest: true, durationBeats: 1 });
    expect(parsed[4]).toEqual({ durationBeats: 1, label: "kick" });
    expect(parsed[5]).toEqual({
      rest: true, durationBeats: 1, assumedDuration: true,
    });

    const reading = describeRhythmPattern("q e. rq e3");
    expect(reading.totals.totalBeats).toBe(3.0833);
    expect(reading.fractions.hitFamilies).toEqual({
      binary: 2, "triplet-family": 1, "other-fraction": 0,
    });
    expect(reading.fractions.hitFractions).toEqual([
      { beats: 0.333333, fraction: "1/3", count: 1 },
      { beats: 0.75, fraction: "3/4", count: 1 },
      { beats: 1, fraction: "1", count: 1 },
    ]);

    const bare = describeRhythmPattern("R 1");
    expect(bare.totals.leadingRestBeats).toBe(1);
    expect(bare.assumptions.join(" ")).toContain("bare rest token reads");
  });

  it("fraction families and placement thresholds are the stated ones", () => {
    expect(fractionOf(1.5)).toEqual({
      numerator: 3, denominator: 2, text: "3/2",
    });
    expect(fractionOf(2)?.text).toBe("2");
    expect(fractionOf(1 / 3)?.text).toBe("1/3");
    expect(fractionOf(0)).toBeNull();
    expect(durationFamilyOf(0.5)).toBe("binary");
    expect(durationFamilyOf(2 / 3)).toBe("triplet-family");
    expect(durationFamilyOf(0.2)).toBe("other-fraction");
    expect(placementOf(0)).toBe("downbeat");
    expect(placementOf(2)).toBe("on-beat");
    expect(placementOf(2.5)).toBe("half-beat");
    expect(placementOf(2.25)).toBe("other-fraction");
  });

  it("unread input is listed with reasons, never dropped quietly", () => {
    const reading = describeRhythmPattern([
      "zz", 0, {}, { durationBeats: -1 }, -1, "1",
    ]);
    expect(reading.requestedEvents).toBe(6);
    expect(reading.hitCount).toBe(1);
    expect(reading.restCount).toBe(1);
    expect(reading.unread.map((u) => u.given)).toEqual([
      "zz", "0", "(empty object)", "-1 beats",
    ]);
    expect(reading.unread[2].reason).toContain("no duration stated");
    expect(reading.assumptions.join(" ")).toContain("listed unread");

    const restAccent = describeRhythmPattern([
      { rest: true, durationBeats: 1, accent: true },
      { durationBeats: 1, accent: false },
      { durationBeats: 1, accent: true },
    ]);
    expect(restAccent.events[0].accent).toBeNull();
    expect(restAccent.assumptions.join(" ")).toContain("read without one");
    expect(restAccent.accents).toMatchObject({
      statedAccents: 1, statedPlain: 1, unknown: 0,
      accentedShareOfStated: 0.5,
    });
  });

  it("empty and rest-only rhythms read as themselves", () => {
    const empty = describeRhythmPattern("");
    expect(empty.events).toEqual([]);
    expect(empty.totals).toMatchObject({
      totalBeats: 0, hitShare: null, hitsPerBeat: null,
    });
    expect(empty.bars.barCount).toBe(0);
    expect(empty.grid.occupancy).toBeNull();
    expect(empty.namedMatches).toEqual([]);
    expect(empty.label).toContain("No rhythmic events");

    const restOnly = describeRhythmPattern("r2");
    expect(restOnly.hitCount).toBe(0);
    expect(restOnly.hitPlacement.shares.downbeat).toBeNull();
    expect(restOnly.offbeat.longestRest).toEqual({
      event: 0, beats: 2, onsetBeat: 0,
    });
    expect(restOnly.totals.leadingRestBeats).toBe(2);
    expect(restOnly.totals.trailingRestBeats).toBe(2);
    expect(restOnly.halves).toEqual({
      firstHalfHits: 0, secondHalfHits: 0, midpointBeat: 1,
    });
  });
});

describe("intervals, bars, and grid", () => {
  it("written long-short pairing and interval variation", () => {
    const reading = describeRhythmPattern("0.75 0.25 0.75 0.25 1");
    expect(reading.interOnset.intervals).toEqual([0.75, 0.25, 0.75, 0.25]);
    expect(reading.interOnset.even).toBe(false);
    expect(reading.interOnset.meanBeats).toBe(0.5);
    expect(reading.interOnset.spreadBeats).toBe(0.25);
    expect(reading.interOnset.variationRatio).toBe(0.5);
    expect(reading.interOnset.mostHeard.map((u) => u.beats)).toEqual([
      0.25, 0.75,
    ]);
    expect(reading.interOnset.longShortPairs).toEqual({
      pairs: 2, longFirst: 2, shortFirst: 0, evenPairs: 0,
      meanFirstToSecondRatio: 3,
    });

    const even = describeRhythmPattern("0.5 0.5 0.5");
    expect(even.interOnset.longShortPairs).toEqual({
      pairs: 1, longFirst: 0, shortFirst: 0, evenPairs: 1,
      meanFirstToSecondRatio: 1,
    });
  });

  it("density halves split at the midpoint beat", () => {
    const reading = describeRhythmPattern("0.5 0.5 r2 1");
    expect(reading.halves).toEqual({
      firstHalfHits: 2, secondHalfHits: 1, midpointBeat: 2,
    });
    expect(reading.offbeat.longestRest).toEqual({
      event: 2, beats: 2, onsetBeat: 1,
    });
  });

  it("repeated bars, partial final bar, and empty bar", () => {
    const reading = describeRhythmPattern("1 1 1 1 2 2 1 1 1 1");
    expect(reading.bars.repeatedPatterns).toEqual([
      { patternSignature: "0+1,1+1,2+1,3+1", bars: [1, 3], count: 2 },
    ]);
    expect(reading.bars.densestBars).toEqual([1, 3]);
    expect(reading.bars.sparsestBars).toEqual([2]);

    const partial = describeRhythmPattern("1 1 1 1 1 1");
    expect(partial.bars.bars.map((b) => [b.bar, b.kind, b.lengthBeats]))
      .toEqual([[1, "full", 4], [2, "partial-final", 2]]);
    expect(partial.totals).toMatchObject({ fullBars: 1, remainderBeats: 2 });

    const emptyBar = describeRhythmPattern("r4 1 1 1 1");
    expect(emptyBar.bars.bars[0]).toMatchObject({
      patternSignature: "empty", hitCount: 0, restBeats: 4,
    });
    expect(emptyBar.bars.sparsestBars).toEqual([1]);
    expect(emptyBar.bars.densestBars).toEqual([2]);
  });

  it("a hit sustained across the barline is clipped per bar", () => {
    const reading = describeRhythmPattern("3 2 1");
    expect(reading.offbeat.hitsCrossingBarline).toEqual([1]);
    expect(reading.bars.bars[0]).toMatchObject({
      hitCount: 2, hitBeats: 4, patternSignature: "0+3,3+2",
    });
    expect(reading.bars.bars[1]).toMatchObject({
      hitCount: 1, hitBeats: 2, patternSignature: "1+1",
      onsetPositionsInBar: [1],
    });
  });

  it("off-grid boundaries are reported, not moved onto the grid", () => {
    const triplets = describeRhythmPattern("1/3 1/3 1/3");
    expect(triplets.totals.totalBeats).toBe(1);
    expect(triplets.grid).toMatchObject({
      gridBeats: 0.25, cells: 4, occupancy: null,
      hitsOnGrid: 1, hitsOffGrid: 2, eventsOffGrid: 3,
    });
    expect(triplets.grid.occupancyNote).toContain("not moved onto the grid");
    expect(triplets.fractions.hitFamilies["triplet-family"]).toBe(3);

    const onTripletGrid = describeRhythmPattern("1/3 1/3 1/3", {
      gridBeats: 1 / 3,
    });
    expect(onTripletGrid.grid.occupancy).toBe("xxx");
    expect(onTripletGrid.grid.cells).toBe(3);
  });

  it("tempo only where stated, in denominator beats", () => {
    const timed = describeRhythmPattern("1 1 1 1", { bpm: 120 });
    expect(timed.tempo).toEqual({
      bpm: 120, secondsPerBeat: 0.5, secondsPerBar: 2,
      totalSeconds: 2, hitsPerMinute: 120,
    });
    expect(describeRhythmPattern("1 1").tempo).toEqual({
      bpm: null, secondsPerBeat: null, secondsPerBar: null,
      totalSeconds: null, hitsPerMinute: null,
    });
    const unusable = describeRhythmPattern("1 1", { bpm: 0 });
    expect(unusable.tempo.bpm).toBeNull();
    expect(unusable.assumptions.join(" ")).toContain("time fields are left null");
  });

  it("invalid pattern lengths are set aside and named", () => {
    const reading = describeRhythmPattern("1 1 1 1", {
      patternEventLengths: [1, 13, 2],
    });
    expect(reading.patterns.searchedEventLengths).toEqual([2]);
    expect(reading.assumptions.join(" ")).toContain("set aside");
  });
});

describe("transforms, onsets, and comparison", () => {
  it("scale, retrograde, rotate, and swap carry what was stated", () => {
    expect(scaleRhythm("1 r0.5 0.5", 2).events).toEqual([
      { durationBeats: 2 },
      { durationBeats: 1, rest: true },
      { durationBeats: 1 },
    ]);
    const unusable = scaleRhythm("1", 0);
    expect(unusable.events).toEqual([]);
    expect(unusable.unread[0].reason).toContain("positive number");

    expect(retrogradeRhythm("1:kick | r1 2").events).toEqual([
      { durationBeats: 2 },
      { durationBeats: 1, rest: true },
      { durationBeats: 1, label: "kick", barlineAfter: true },
    ]);

    expect(rotateRhythm("1 2 3", 1).events.map((e) => e.durationBeats))
      .toEqual([2, 3, 1]);
    expect(rotateRhythm("1 2 3", -1).events.map((e) => e.durationBeats))
      .toEqual([3, 1, 2]);
    expect(rotateRhythm("1 2 3", 1).description).toContain("by events");

    expect(swapHitsAndRests("1> r1").events).toEqual([
      { durationBeats: 1, rest: true },
      { durationBeats: 1 },
    ]);
  });

  it("onsets build a sequence; duplicates and overlaps are unread", () => {
    const sustained = eventsFromOnsets([0, 1.5, 3], { totalBeats: 4 });
    expect(sustained.events).toEqual([
      { durationBeats: 1.5 }, { durationBeats: 1.5 }, { durationBeats: 1 },
    ]);
    expect(
      describeRhythmPattern(sustained.events).namedMatches.map((m) => m.id),
    ).toEqual(["tresillo"]);

    const gapped = eventsFromOnsets([2, 0], { totalBeats: 4, hitBeats: 1 });
    expect(gapped.events).toEqual([
      { durationBeats: 1 },
      { rest: true, durationBeats: 1 },
      { durationBeats: 1 },
      { rest: true, durationBeats: 1 },
    ]);

    const duplicate = eventsFromOnsets([0, 0, 1], {
      totalBeats: 2, hitBeats: 1,
    });
    expect(duplicate.events).toHaveLength(2);
    expect(duplicate.unread).toHaveLength(1);
    expect(duplicate.unread[0].reason).toContain("inside the preceding");

    const unusableTotal = eventsFromOnsets([0], { totalBeats: 0 });
    expect(unusableTotal.unread[0].reason).toContain("positive number");
    expect(unusableTotal.events).toEqual([{ durationBeats: 1 }]);

    const pastEnd = eventsFromOnsets([0, 4], { totalBeats: 4, hitBeats: 1 });
    expect(pastEnd.events).toEqual([{ durationBeats: 1 }, { rest: true, durationBeats: 3 }]);
    expect(pastEnd.unread[0].reason).toContain("past the stated total");
  });

  it("comparison: identical, scaled, same onsets, unpaired counts", () => {
    const same = compareRhythms("1 r1 1", "1 r1 1");
    expect(same.identicalEvents).toBe(true);
    expect(same.totalRatio).toBe(1);
    expect(same.durationDifferences).toEqual([0, 0, 0]);

    const scaled = compareRhythms("1 1", "2 2");
    expect(scaled.identicalDurations).toBe(false);
    expect(scaled.identicalHitOnsets).toBe(false);
    expect(scaled.totalRatio).toBe(2);
    expect(scaled.durationDifferences).toEqual([1, 1]);

    const sameOnsets = compareRhythms("1 r1 1", "2 1");
    expect(sameOnsets.identicalHitOnsets).toBe(true);
    expect(sameOnsets.identicalEvents).toBe(false);
    expect(sameOnsets.label).toContain("same onsets");

    const uneven = compareRhythms("1 1 1", "1 1");
    expect(uneven.sameEventCount).toBe(false);
    expect(uneven.durationDifferences).toBeNull();
    expect(uneven.label).toContain("not paired");
  });
});

describe("bounds and descriptive contract", () => {
  it("input past the cap is counted, not read", () => {
    const reading = describeRhythmPattern(
      Array.from({ length: MAX_RHYTHM_EVENTS + 1 }, () => 1),
    );
    expect(reading.requestedEvents).toBe(MAX_RHYTHM_EVENTS + 1);
    expect(reading.truncated).toBe(true);
    expect(reading.hitCount).toBe(MAX_RHYTHM_EVENTS);
    expect(reading.assumptions.join(" ")).toContain("capped");
    expect(reading.grid.occupancy).toBeNull();
    expect(reading.grid.occupancyNote).toContain("drawing cap");
  });

  it("one long step string cannot expand past the event cap", () => {
    const reading = describeRhythmPattern([
      "x".repeat(MAX_RHYTHM_EVENTS + 5),
    ]);
    expect(reading.hitCount).toBe(MAX_RHYTHM_EVENTS);
    expect(reading.assumptions.join(" ")).toContain("counted (5) but not read");
  });

  it("a span past the bar list cap keeps its exact bar count", () => {
    const reading = describeRhythmPattern("8193");
    expect(reading.bars.barCount).toBe(2049);
    expect(reading.bars.truncated).toBe(true);
    expect(reading.bars.bars).toHaveLength(512);
    expect(reading.bars.densestBars).toEqual([1]);
  });

  it("no grading keys anywhere in the reading or comparison", () => {
    const forbidden = [
      "score", "rank", "grade", "severity", "error", "correct", "fix", "level",
    ];
    const collectKeys = (value: unknown, into: Set<string>) => {
      if (Array.isArray(value)) {
        for (const entry of value) collectKeys(entry, into);
      } else if (value !== null && typeof value === "object") {
        for (const [key, entry] of Object.entries(value)) {
          into.add(key);
          collectKeys(entry, into);
        }
      }
    };
    const keys = new Set<string>();
    collectKeys(
      describeRhythmPattern("X-x. r1 1.5 | e3", {
        timeSignature: "6/8", bpm: 90, pickupBeats: 1,
      }),
      keys,
    );
    collectKeys(compareRhythms("1 r1", "2"), keys);
    collectKeys(scaleRhythm("1", 2), keys);
    collectKeys(eventsFromOnsets([0, 1], { totalBeats: 2 }), keys);
    for (const key of forbidden) expect(keys.has(key), key).toBe(false);
  });

  it("labels and assumptions carry no error language", () => {
    const reading = describeRhythmPattern("zz R 1.5 - x", {
      timeSignature: "6/5", bpm: 0, pickupBeats: 9,
      patternEventLengths: [99],
    });
    const copy = [
      reading.label,
      ...reading.assumptions,
      ...reading.unread.map((u) => u.reason),
      reading.grid.occupancyNote ?? "",
      compareRhythms("1", "1 1").label,
      scaleRhythm("1", 2).description,
      retrogradeRhythm("1 r1").description,
      rotateRhythm("1 2", 1).description,
      swapHitsAndRests("1 r1").description,
      eventsFromOnsets([0], { totalBeats: 1 }).description,
    ];
    for (const text of copy) expect(errorLanguageIn(text), text).toBeNull();
  });
});
