// Tempo-depth tests (wave 22, lane 6).
// Fixtures are hand-computed: a five-section arch with markings
// beside the numbers and lengths that give durations, double-
// and half-time steps, a marking-only arc, mixed beat units
// re-expressed in quarter-notes, a stated range kept as a range,
// change words read against the next stated number, groups,
// stated-vs-computed durations, repeats and cumulative starts,
// parsing of chunks/text/documents, unread input listed with
// reasons, and transforms/comparison.
// No grading: labels pass the error-language gate and readings
// carry no score/rank/grade keys.
import { describe, expect, it } from "vitest";
import {
  MAX_TEMPO_POINTS,
  TEMPO_MARKINGS,
  bpmInUnit,
  compareTempo,
  convertBeatUnit,
  describeTempo,
  durationSecondsForBeats,
  expandTempoRepeats,
  markingAtStep,
  markingRangeRelation,
  parseBeatUnit,
  parseTempoChange,
  parseTempoChunk,
  parseTempoDocument,
  parseTempoMarking,
  parseTempoText,
  quarterNoteBpmOf,
  reverseTempo,
  scaleTempo,
  secondsPerBeatAt,
  shapeOfTempoValues,
  shiftTempo,
  simpleRatioOf,
  tempoRatio,
} from "../src/music/tempoDepth";
import { errorLanguageIn } from "../src/engine/gates";

const ARCH =
  "Intro 90 bpm andante 4/4 bars=4; Verse 100 bpm 4/4 bars=8; " +
  "Chorus 120 bpm allegro 4/4 bars=8; Verse 100 bpm 4/4 bars=8; " +
  "Outro 90 bpm 4/4 bars=4";

describe("the five-section arch", () => {
  it("quarter-note arc statistics are hand-computed", () => {
    const reading = describeTempo(ARCH);
    expect(reading.pointCount).toBe(5);
    expect(reading.subjectChannel).toBe("quarterNoteBpm");
    const arc = reading.arcs.quarterNoteBpm;
    expect(arc.values).toEqual([90, 100, 120, 100, 90]);
    expect(arc.complete).toBe(true);
    expect(arc.min).toBe(90);
    expect(arc.max).toBe(120);
    expect(arc.range).toBe(30);
    expect(arc.mean).toBe(100);
    expect(arc.median).toBe(100);
    expect(arc.geometricMean).toBe(99.4336);
    expect(arc.spread).toBe(10.9545);
    expect(arc.net).toBe(0);
    expect(arc.travel).toBe(60);
    expect(arc.shape).toBe("arch");
    expect(arc.directionChanges).toBe(1);
    expect(arc.directions).toEqual({ rising: 2, falling: 2, same: 0 });
    expect(arc.steps.map((s) => s.delta)).toEqual([10, 20, -20, -10]);
    expect(arc.steps.map((s) => s.shareOfObservedRange)).toEqual([
      0.3333, 0.6667, 0.6667, 0.3333,
    ]);
    expect(arc.steps[0].ratio).toEqual({
      ratio: 1.1111,
      percentChange: 11.1111,
      log2: 0.152,
      simple: { numerator: 10, denominator: 9, value: 1.1111, exact: true },
    });
    expect(arc.steps[1].ratio?.simple).toEqual({
      numerator: 6, denominator: 5, value: 1.2, exact: true,
    });
    expect(arc.largestRise).toBe(20);
    expect(arc.largestFall).toBe(-20);
    expect(arc.turningPoints).toEqual([
      {
        point: 2, label: "Chorus", value: 120, kind: "peak",
        plateauPoints: 1, changeFromPrevious: 20,
      },
    ]);
    expect(arc.peakPoints).toEqual([2]);
    expect(arc.valleyPoints).toEqual([0, 4]);
    expect(arc.peakPosition).toBe(0.5);
    expect(arc.peakZone).toBe("middle");
    expect(arc.halves).toEqual({
      firstMean: 95, secondMean: 103.3333, difference: 8.3333,
      firstStated: 2, secondStated: 3,
    });
    expect(reading.label).toContain("arch in shape");
    expect(reading.label).toContain("not graded");
  });

  it("durations, effective tempo, and length weighting", () => {
    const reading = describeTempo(ARCH);
    // Beats: 16, 32, 32, 32, 16. Seconds: 10.6667, 19.2, 16, 19.2, 10.6667.
    expect(reading.points.map((p) => p.beatsInPoint)).toEqual([
      16, 32, 32, 32, 16,
    ]);
    expect(reading.points.map((p) => p.durationSeconds)).toEqual([
      10.6667, 19.2, 16, 19.2, 10.6667,
    ]);
    expect(reading.points.map((p) => p.startSecond)).toEqual([
      0, 10.6667, 29.8667, 45.8667, 65.0667,
    ]);
    expect(reading.duration.knownPoints).toBe(5);
    expect(reading.duration.totalWrittenSeconds).toBe(75.7334);
    expect(reading.duration.totalPlayedSeconds).toBe(75.7334);
    expect(reading.duration.knownBars).toBe(32);
    expect(reading.duration.knownBeats).toBe(128);
    // 128 beats in 75.7334 seconds is 101.4084 beats a minute.
    expect(reading.duration.effectiveBpm).toBe(101.4084);
    expect(reading.duration.effectivePoints).toBe(5);
    const bars = reading.arcs.quarterNoteBpm.lengthWeighted.find(
      (w) => w.unit === "bars",
    );
    expect(bars).toEqual({
      unit: "bars", pointsStatingBoth: 5, knownLength: 32,
      totalLength: 32, mean: 102.5, knownArea: 3280,
    });
    expect(reading.arcs.quarterNoteBpm.peakLengthPosition.bars).toBe(0.375);
  });

  it("markings beside the numbers, and the named shapes", () => {
    const reading = describeTempo(ARCH);
    expect(reading.markings.statingPoints).toBe(2);
    expect(reading.markings.pairedPoints).toBe(2);
    expect(reading.markings.insideRange).toBe(2);
    expect(reading.markings.belowRange).toBe(0);
    expect(reading.markings.aboveRange).toBe(0);
    expect(reading.markings.markingUse).toEqual([
      {
        marking: "andante", step: 7, count: 1, share: 0.5,
        bpmMin: 76, bpmMax: 108, statedQuarterNoteBpms: [90],
        belowRange: 0, insideRange: 1, aboveRange: 0,
      },
      {
        marking: "allegro", step: 11, count: 1, share: 0.5,
        bpmMin: 120, bpmMax: 156, statedQuarterNoteBpms: [120],
        belowRange: 0, insideRange: 1, aboveRange: 0,
      },
    ]);
    expect(reading.markings.transitions).toEqual([
      { from: "andante", to: "allegro", count: 1 },
    ]);
    expect(reading.arcs.markingStep.values).toEqual([7, null, 11, null, null]);
    expect(reading.namedShapes.map((s) => s.id)).toEqual([
      "arch", "peak-in-middle-third", "sudden-step",
      "return-to-opening-tempo", "numbers-inside-marking-ranges",
      "complete-duration",
    ]);
    expect(reading.assumptions.join(" ")).toContain("quarter-note beats");
  });

  it("groups by label and kind read against the rest", () => {
    const reading = describeTempo(ARCH);
    const verse = reading.byLabel.groups.find((g) => g.key === "verse");
    expect(verse).toMatchObject({
      count: 2, quarterNoteBpms: [100, 100], meanQuarterNoteBpm: 100,
    });
    const chorus = reading.byKind.groups.find((g) => g.key === "chorus");
    // Rest of the stated numbers: 90, 100, 100, 90 — mean 95.
    expect(chorus).toMatchObject({
      count: 1, meanQuarterNoteBpm: 120, meanAgainstRest: 25,
      markings: ["allegro"],
    });
    expect(reading.distinctLabels).toBe(4);
    expect(reading.distinctKinds).toBe(4);
  });

  it("a reference tempo reads every stated number against it", () => {
    const reading = describeTempo(ARCH, { referenceBpm: 100 });
    expect(reading.reference).toEqual({
      referenceQuarterNoteBpm: 100,
      ratios: [0.9, 1, 1.2, 1, 0.9],
      sameCount: 2, doubleCount: 0, halfCount: 0,
      aboveCount: 1, belowCount: 2,
    });
    const halfReference = describeTempo(ARCH, {
      referenceBpm: 60, referenceBeatUnit: "half",
    });
    expect(halfReference.reference?.referenceQuarterNoteBpm).toBe(120);
    expect(halfReference.reference?.sameCount).toBe(1);
    expect(describeTempo(ARCH).reference).toBeNull();
    const setAside = describeTempo(ARCH, { referenceBpm: -4 });
    expect(setAside.reference).toBeNull();
    expect(setAside.assumptions.join(" ")).toContain("reference tempo");
  });
});

describe("shapes of stated sequences", () => {
  it("double-time up, half-time down", () => {
    const reading = describeTempo([60, 120, 60]);
    const arc = reading.arcs.quarterNoteBpm;
    expect(arc.shape).toBe("arch");
    expect(arc.geometricMean).toBe(75.5953);
    expect(arc.steps.map((s) => s.relation)).toEqual(["double", "half"]);
    expect(arc.steps[0].ratio).toEqual({
      ratio: 2, percentChange: 100, log2: 1,
      simple: { numerator: 2, denominator: 1, value: 2, exact: true },
    });
    expect(arc.steps[1].ratio?.log2).toBe(-1);
    expect(reading.namedShapes.map((s) => s.id)).toEqual([
      "arch", "peak-in-middle-third", "sudden-step",
      "return-to-opening-tempo", "double-time-step", "half-time-step",
    ]);
  });

  it("rising staircase, alternating, static, valley, falling", () => {
    const stairs = describeTempo([80, 90, 100, 110]);
    expect(stairs.arcs.quarterNoteBpm.shape).toBe("rising");
    expect(stairs.namedShapes.map((s) => s.id)).toEqual([
      "rising-throughout", "peak-at-close", "gradual-staircase",
      "ends-faster",
    ]);

    const alternating = describeTempo([90, 120, 90, 120]);
    expect(alternating.arcs.quarterNoteBpm.shape).toBe("undulating");
    expect(alternating.arcs.quarterNoteBpm.alternatingSteps).toBe(true);
    expect(alternating.namedShapes.map((s) => s.id)).toContain("alternating");

    const still = describeTempo([96, 96, 96]);
    expect(still.arcs.quarterNoteBpm.shape).toBe("static");
    expect(still.arcs.quarterNoteBpm.plateaus).toEqual([
      { fromPoint: 0, toPoint: 2, value: 96, length: 3 },
    ]);
    expect(still.arcs.quarterNoteBpm.longestPlateau).toBe(3);
    expect(still.namedShapes.map((s) => s.id)).toEqual([
      "static-throughout", "peak-at-opening", "peak-at-close",
      "plateau-at-peak",
    ]);

    expect(describeTempo([120, 90, 120]).arcs.quarterNoteBpm.shape).toBe(
      "valley",
    );
    const falling = describeTempo([132, 110, 92]);
    expect(falling.arcs.quarterNoteBpm.shape).toBe("falling");
    expect(falling.arcs.quarterNoteBpm.largestRise).toBeNull();
    expect(falling.namedShapes.map((s) => s.id)).toContain("ends-slower");
    expect(shapeOfTempoValues([])).toBe("none");
    expect(shapeOfTempoValues([120])).toBe("single");
    expect(describeTempo([120]).namedShapes.map((s) => s.id)).toEqual([
      "single-stated-point",
    ]);
  });

  it("gaps stay unstated; the arc reads stated values in order", () => {
    const reading = describeTempo("Intro 90 bpm; Verse; Chorus 120 bpm");
    expect(reading.pointCount).toBe(3);
    expect(reading.arcs.quarterNoteBpm.values).toEqual([90, null, 120]);
    expect(reading.arcs.quarterNoteBpm.complete).toBe(false);
    expect(reading.arcs.quarterNoteBpm.steps).toHaveLength(1);
    expect(reading.arcs.quarterNoteBpm.steps[0]).toMatchObject({
      fromPoint: 0, toPoint: 2, delta: 30,
    });
    expect(reading.assumptions.join(" ")).toContain("fills in none");
  });
});

describe("markings and change words", () => {
  it("the marking table, parsing, and range relations", () => {
    expect(TEMPO_MARKINGS).toHaveLength(15);
    expect(TEMPO_MARKINGS[0]).toEqual({
      marking: "larghissimo", step: 0, bpmMin: null, bpmMax: 24,
    });
    expect(TEMPO_MARKINGS[14]).toEqual({
      marking: "prestissimo", step: 14, bpmMin: 200, bpmMax: null,
    });
    expect(markingAtStep(11)).toBe("allegro");
    expect(markingAtStep(15)).toBeNull();
    expect(parseTempoMarking("Allegro molto")).toEqual({
      marking: "allegro", step: 11, modifiers: ["molto"],
      verbatim: "Allegro molto",
    });
    expect(parseTempoMarking("andante con moto")?.modifiers).toEqual([
      "con moto",
    ]);
    expect(parseTempoMarking("ma non troppo allegro")?.marking).toBe("allegro");
    expect(parseTempoMarking("allegro moderato")?.modifiers).toEqual([
      "moderato",
    ]);
    expect(parseTempoMarking("accelerando")).toBeNull();
    expect(parseTempoMarking("loud")).toBeNull();
    expect(markingRangeRelation("allegro", 119)).toBe("below");
    expect(markingRangeRelation("allegro", 120)).toBe("inside");
    expect(markingRangeRelation("allegro", 156)).toBe("inside");
    expect(markingRangeRelation("allegro", 157)).toBe("above");
    expect(markingRangeRelation("prestissimo", 240)).toBe("inside");
    expect(markingRangeRelation("larghissimo", 30)).toBe("above");
    expect(markingRangeRelation("loud", 120)).toBeNull();
  });

  it("a marking-only arc invents no numbers", () => {
    const reading = describeTempo("andante; allegro; andante");
    expect(reading.subjectChannel).toBe("markingStep");
    expect(reading.arcs.bpm.stated).toBe(0);
    expect(reading.arcs.quarterNoteBpm.stated).toBe(0);
    expect(reading.arcs.markingStep.values).toEqual([7, 11, 7]);
    expect(reading.arcs.markingStep.shape).toBe("arch");
    expect(reading.arcs.markingStep.geometricMean).toBeNull();
    expect(reading.arcs.markingStep.steps[0].ratio).toBeNull();
    expect(reading.markings.transitions).toEqual([
      { from: "andante", to: "allegro", count: 1 },
      { from: "allegro", to: "andante", count: 1 },
    ]);
    expect(reading.namedShapes.map((s) => s.id)).toContain("marking-only-arc");
    expect(reading.label).toContain("andante to allegro");
  });

  it("a number outside the printed range is counted, kept as written", () => {
    const reading = describeTempo([
      { label: "Verse", bpm: 72, marking: "allegro" },
      { label: "Chorus", bpm: 180, marking: "andante" },
    ]);
    expect(reading.points.map((p) => p.markingRelation)).toEqual([
      "below", "above",
    ]);
    expect(reading.markings.belowRange).toBe(1);
    expect(reading.markings.aboveRange).toBe(1);
    expect(reading.namedShapes.map((s) => s.id)).not.toContain(
      "numbers-inside-marking-ranges",
    );
    expect(reading.assumptions.join(" ")).toContain("nothing more");
  });

  it("change words read against the next stated number", () => {
    expect(parseTempoChange("rit.")).toEqual({
      id: "ritardando", category: "slowing", verbatim: "rit.",
    });
    expect(parseTempoChange("riten.")?.id).toBe("ritenuto");
    expect(parseTempoChange("a tempo")?.category).toBe("return");
    expect(parseTempoChange("più mosso")?.id).toBe("piu-mosso");
    expect(parseTempoChange("allegro")).toBeNull();

    const reading = describeTempo(
      "Verse 90 bpm accel.; Chorus 120 bpm rit.; Outro 90 bpm a tempo",
    );
    expect(reading.changes.statingPoints).toBe(3);
    expect(reading.changes.byCategory).toEqual({
      speeding: 1, slowing: 1, return: 1, flexible: 0,
    });
    expect(reading.changes.afterSpeeding).toEqual({
      read: 1, higher: 1, lower: 0, same: 0, unread: 0,
    });
    expect(reading.changes.afterSlowing).toEqual({
      read: 1, higher: 0, lower: 1, same: 0, unread: 0,
    });
    expect(reading.changes.returns).toEqual({
      read: 1, matchesOpening: 1, matchesEarlier: 0,
      matchesNeither: 0, unread: 0,
    });
    const ids = reading.namedShapes.map((s) => s.id);
    expect(ids).toContain("accelerando-followed-by-faster");
    expect(ids).toContain("rallentando-followed-by-slower");
    expect(ids).toContain("a-tempo-return");
  });

  it("character and feel words are kept verbatim, never converted", () => {
    const reading = describeTempo(
      "Verse 92 bpm half-time character=con-fuoco; Chorus 92 bpm half-time",
    );
    expect(reading.feelUses.uses).toEqual([
      { word: "half-time", count: 2, share: 1 },
    ]);
    expect(reading.characterUses.uses).toEqual([
      { word: "con fuoco", count: 1, share: 1 },
    ]);
    expect(reading.arcs.quarterNoteBpm.values).toEqual([92, 92]);
  });
});

describe("beat units and meters", () => {
  it("unit parsing and conversion at the same speed", () => {
    expect(parseBeatUnit("quarter")).toBe("quarter");
    expect(parseBeatUnit("dotted-quarter")).toBe("dotted-quarter");
    expect(parseBeatUnit("dq")).toBe("dotted-quarter");
    expect(parseBeatUnit("crotchet")).toBe("quarter");
    expect(parseBeatUnit("♩")).toBe("quarter");
    expect(parseBeatUnit("minim")).toBe("half");
    expect(parseBeatUnit("banana")).toBeNull();
    expect(bpmInUnit(60, "half", "quarter")).toBe(120);
    expect(bpmInUnit(120, "quarter", "half")).toBe(60);
    expect(bpmInUnit(80, "dotted-quarter", "quarter")).toBe(120);
    expect(quarterNoteBpmOf(40, "dotted-half")).toBe(120);
    expect(bpmInUnit(0, "half", "quarter")).toBeNull();
    expect(secondsPerBeatAt(120)).toBe(0.5);
    expect(secondsPerBeatAt(-1)).toBeNull();
    expect(durationSecondsForBeats(32, 120)).toBe(16);
  });

  it("mixed units sit on one quarter-note scale", () => {
    const reading = describeTempo([
      { label: "Verse", bpm: 60, beatUnit: "half" },
      { label: "Chorus", bpm: 120 },
    ]);
    expect(reading.arcs.bpm.values).toEqual([60, 120]);
    expect(reading.arcs.quarterNoteBpm.values).toEqual([120, 120]);
    expect(reading.arcs.quarterNoteBpm.shape).toBe("static");
    expect(reading.beatUnits.mixedUnits).toBe(true);
    expect(reading.beatUnits.uses).toEqual([
      {
        unit: "half", count: 1, share: 0.5, statedCount: 1,
        assumedCount: 0, statedBpms: [60], quarterNoteBpms: [120],
      },
      {
        unit: "quarter", count: 1, share: 0.5, statedCount: 0,
        assumedCount: 1, statedBpms: [120], quarterNoteBpms: [120],
      },
    ]);
    expect(reading.namedShapes.map((s) => s.id)).toContain("mixed-beat-units");
    expect(reading.points[1].beatUnitSource).toBe("assumed");
  });

  it("unstated units can stay unknown", () => {
    const reading = describeTempo(["Verse 90 bpm", "Chorus half=60"], {
      unstatedBeatUnit: null,
    });
    expect(reading.arcs.bpm.values).toEqual([90, 60]);
    expect(reading.arcs.quarterNoteBpm.values).toEqual([null, 120]);
    expect(reading.points[0].beatUnit).toBeNull();
    expect(reading.assumptions.join(" ")).toContain("unknown-unit");
  });

  it("meters: seconds per bar needs a stated meter", () => {
    const reading = describeTempo(
      "Verse 120 bpm 4/4 bars=8; Bridge 120 bpm 3/4 bars=8; Outro 120 bpm bars=8",
    );
    expect(reading.points.map((p) => p.secondsPerBar)).toEqual([2, 1.5, null]);
    expect(reading.points.map((p) => p.durationSeconds)).toEqual([
      16, 12, null,
    ]);
    expect(reading.meters.mixedMeters).toBe(true);
    expect(reading.meters.uses.map((u) => u.meter)).toEqual(["3/4", "4/4"]);
    expect(reading.duration.totalWrittenSeconds).toBeNull();
    expect(reading.duration.knownWrittenSeconds).toBe(28);
    expect(reading.points[2].startSecond).toBe(28);
    expect(reading.namedShapes.map((s) => s.id)).toContain("mixed-meters");
  });

  it("a stated range is kept as a range, midpoint labeled derived", () => {
    const reading = describeTempo("Verse 120-124 bpm; Chorus 128 bpm");
    const verse = reading.points[0];
    expect(verse.bpm).toBeNull();
    expect(verse.bpmMin).toBe(120);
    expect(verse.bpmMax).toBe(124);
    expect(verse.rangeMidpoint).toBe(122);
    expect(reading.arcs.quarterNoteBpm.values).toEqual([null, 128]);
    expect(reading.assumptions.join(" ")).toContain("labeled derived");
    const halfRange = describeTempo([{ label: "Verse", bpmMin: 120 }]);
    expect(halfRange.points[0].bpmMin).toBeNull();
    expect(halfRange.assumptions.join(" ")).toContain("both ends");
  });
});

describe("ratios", () => {
  it("simple fractions near a ratio, with tolerance", () => {
    expect(simpleRatioOf(1.5)).toEqual({
      numerator: 3, denominator: 2, value: 1.5, exact: true,
    });
    expect(simpleRatioOf(2)).toEqual({
      numerator: 2, denominator: 1, value: 2, exact: true,
    });
    expect(simpleRatioOf(1.02)).toBeNull();
    expect(simpleRatioOf(1.02, 16, 0.05)).toEqual({
      numerator: 1, denominator: 1, value: 1, exact: false,
    });
    expect(simpleRatioOf(-1)).toBeNull();
    expect(tempoRatio(80, 120)).toEqual({
      ratio: 1.5, percentChange: 50, log2: 0.585,
      simple: { numerator: 3, denominator: 2, value: 1.5, exact: true },
    });
    expect(tempoRatio(0, 120)).toBeNull();
  });
});

describe("duration details", () => {
  it("stated and computed durations sit beside each other", () => {
    const reading = describeTempo([
      {
        label: "Chorus", bpm: 120, bars: 8, timeSignature: "4/4",
        durationSeconds: 20,
      },
      { label: "Outro", durationSeconds: 12 },
    ]);
    const chorus = reading.points[0];
    expect(chorus.computedDurationSeconds).toBe(16);
    expect(chorus.statedDurationSeconds).toBe(20);
    expect(chorus.durationSeconds).toBe(16);
    expect(chorus.durationSource).toBe("computed");
    expect(chorus.durationDifferenceSeconds).toBe(4);
    expect(reading.points[1].durationSource).toBe("stated");
    expect(reading.duration.bothStatedPoints).toBe(1);
    expect(reading.duration.largestDifferenceSeconds).toBe(4);
    expect(reading.duration.totalWrittenSeconds).toBe(28);
  });

  it("repeats: written subject, played totals, expansion", () => {
    const text = "Intro 60 bpm 4/4 bars=4 x2; Verse 120 bpm 4/4 bars=4";
    const reading = describeTempo(text);
    expect(reading.pointCount).toBe(2);
    expect(reading.expandedPointCount).toBe(3);
    expect(reading.points.map((p) => p.durationSeconds)).toEqual([16, 8]);
    expect(reading.points.map((p) => p.startSecond)).toEqual([0, 32]);
    expect(reading.duration.totalWrittenSeconds).toBe(24);
    expect(reading.duration.totalPlayedSeconds).toBe(40);
    const expanded = expandTempoRepeats(text);
    expect(expanded.points).toHaveLength(3);
    expect(expanded.points.map((p) => p.bpm)).toEqual([60, 60, 120]);
    expect(expanded.description).toContain("3 played points");
  });
});

describe("parsing", () => {
  it("chunks: label, variant, marks in any order", () => {
    expect(parseTempoChunk("Verse 2 120 bpm allegro molto 6/8 bars=8")).toEqual({
      label: "Verse 2", bpm: 120, marking: "allegro molto",
      timeSignature: "6/8", bars: 8,
    });
    expect(parseTempoChunk("Chorus q=132 half-time")).toEqual({
      label: "Chorus", bpm: 132, beatUnit: "quarter", feel: "half-time",
    });
    expect(parseTempoChunk("Bridge rit.")).toEqual({
      label: "Bridge", change: "rit.",
    });
    expect(parseTempoChunk("Outro 90 bpm a tempo")).toEqual({
      label: "Outro", bpm: 90, change: "a tempo",
    });
    expect(parseTempoChunk("Chorus ♩=128")).toEqual({
      label: "Chorus", bpm: 128, beatUnit: "quarter",
    });
    expect(parseTempoChunk("Verse unit=dotted-quarter bpm=80")).toEqual({
      label: "Verse", beatUnit: "dotted-quarter", bpm: 80,
    });
    expect(parseTempoChunk("")).toBeNull();
  });

  it("text: bare numbers and bare markings state one point each", () => {
    expect(parseTempoText("92 104 128")).toEqual([
      { bpm: 92 }, { bpm: 104 }, { bpm: 128 },
    ]);
    expect(parseTempoText("andante allegro")).toEqual([
      { marking: "andante" }, { marking: "allegro" },
    ]);
    const reading = describeTempo("92 104 128 104");
    expect(reading.arcs.quarterNoteBpm.values).toEqual([92, 104, 128, 104]);
    expect(reading.arcs.quarterNoteBpm.shape).toBe("arch");
  });

  it("documents: headers start points, lyric wording states nothing", () => {
    const document = [
      "[Intro]",
      "92 bpm",
      "soft rain on the window",
      "[Chorus]",
      "allegro",
      "we run [128 bpm] tonight",
      "Verse 2:",
      "rit.",
    ].join("\n");
    const points = parseTempoDocument(document);
    expect(points).toEqual([
      { label: "Intro", bpm: 92 },
      { label: "Chorus", marking: "allegro", bpm: 128 },
      { label: "Verse 2", change: "rit." },
    ]);
    const reading = describeTempo(points);
    expect(reading.arcs.quarterNoteBpm.values).toEqual([92, 128, null]);
    expect(parseTempoDocument("just some words\nmore words")).toEqual([]);
  });

  it("unread input is listed with reasons, never dropped quietly", () => {
    const reading = describeTempo([
      "",
      { label: "Verse", bpm: -5, marking: "loud" },
      0,
      { bpm: 120 },
    ]);
    expect(reading.pointCount).toBe(2);
    expect(reading.unread).toHaveLength(2);
    expect(reading.unread[0].reason).toContain("empty chunk");
    expect(reading.unread[1].reason).toContain("positive finite");
    expect(reading.points[0].bpm).toBeNull();
    expect(reading.points[0].marking).toBeNull();
    expect(reading.assumptions.join(" ")).toContain("not usable as written");
    expect(reading.assumptions.join(" ")).toContain("listed unread");
    expect(describeTempo([]).label).toContain("No tempo points");
    expect(describeTempo([]).subjectChannel).toBeNull();
  });

  it("options outside their stated ranges are set aside and named", () => {
    const reading = describeTempo([90, 120], {
      suddenStepShare: 2, ratioTolerance: 0,
    });
    expect(reading.assumptions.join(" ")).toContain("sudden-step share");
    expect(reading.assumptions.join(" ")).toContain("ratio tolerance");
    expect(reading.namedShapes.map((s) => s.id)).toContain("sudden-step");
  });
});

describe("transforms and comparison", () => {
  it("scale, shift, convert, reverse carry the other marks", () => {
    const scaled = scaleTempo(ARCH, 2);
    expect(scaled.points.map((p) => p.bpm)).toEqual([180, 200, 240, 200, 180]);
    expect(scaled.points[2].marking).toBe("allegro");
    expect(scaleTempo([90], 0).points[0].bpm).toBe(90);
    expect(scaleTempo([90], 0).description).toContain("carried as written");

    const shifted = shiftTempo([90, 120], -100);
    expect(shifted.points[0].bpm).toBeUndefined();
    expect(shifted.points[1].bpm).toBe(20);
    expect(shifted.description).toContain("at or below zero");

    const converted = convertBeatUnit(
      [{ label: "Verse", bpm: 60, beatUnit: "half" }, { bpm: 120 }],
      "half",
    );
    expect(converted.points.map((p) => [p.bpm, p.beatUnit])).toEqual([
      [60, "half"], [60, "half"],
    ]);
    expect(describeTempo(converted.points).arcs.quarterNoteBpm.values).toEqual([
      120, 120,
    ]);

    const reversed = reverseTempo([90, 120, 100]);
    expect(reversed.points.map((p) => p.bpm)).toEqual([100, 120, 90]);
  });

  it("comparison pairs positions and reads ratios", () => {
    const same = compareTempo([90, 120], [90, 120]);
    expect(same.identicalTempos).toBe(true);
    expect(same.differences).toEqual([0, 0]);
    expect(same.geometricMeanRatio).toBe(1);

    const doubled = compareTempo([60, 90], [120, 180]);
    expect(doubled.differences).toEqual([60, 90]);
    expect(doubled.ratios).toEqual([2, 2]);
    expect(doubled.meanAbsDifference).toBe(75);
    expect(doubled.geometricMeanRatio).toBe(2);
    expect(doubled.identicalTempos).toBe(false);

    const uneven = compareTempo([90, 120, 90], [90, 120]);
    expect(uneven.samePointCount).toBe(false);
    expect(uneven.pairedPoints).toBe(2);
    expect(uneven.differences).toBeNull();
    expect(uneven.label).toContain("not paired");

    const markings = compareTempo("andante; allegro", "allegro; andante");
    expect(markings.pairedMarkingPoints).toBe(2);
    expect(markings.markingStepDifferences).toEqual([4, -4]);
    expect(markings.identicalMarkings).toBe(false);
  });
});

describe("bounds and descriptive contract", () => {
  it("input past the cap is counted, not read", () => {
    const reading = describeTempo(
      Array.from({ length: MAX_TEMPO_POINTS + 1 }, () => 120),
    );
    expect(reading.requestedPoints).toBe(MAX_TEMPO_POINTS + 1);
    expect(reading.truncated).toBe(true);
    expect(reading.pointCount).toBe(MAX_TEMPO_POINTS);
    expect(reading.assumptions.join(" ")).toContain("capped");
    expect(reading.arcs.quarterNoteBpm.stepsTruncated).toBe(true);
    expect(reading.arcs.quarterNoteBpm.stepCount).toBe(MAX_TEMPO_POINTS - 1);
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
    collectKeys(describeTempo(ARCH, { referenceBpm: 100 }), keys);
    collectKeys(compareTempo([90, 120], [120, 90]), keys);
    collectKeys(expandTempoRepeats("Chorus 120 bpm x2"), keys);
    collectKeys(scaleTempo([90], 2), keys);
    collectKeys(convertBeatUnit([90], "half"), keys);
    for (const key of forbidden) expect(keys.has(key), key).toBe(false);
  });

  it("labels and assumptions carry no error language", () => {
    const reading = describeTempo(
      [{ label: "Rain Room", marking: "loud" }, "Chorus 128 bpm"],
      { referenceBpm: -1 },
    );
    const copy = [
      reading.label,
      ...reading.assumptions,
      ...reading.unread.map((u) => u.reason),
      compareTempo([90], [90, 120]).label,
      expandTempoRepeats("Chorus x2").description,
      reverseTempo([90, 120]).description,
      scaleTempo([90], 2).description,
      shiftTempo([90], -100).description,
      convertBeatUnit([90], "half").description,
      describeTempo([]).label,
      describeTempo("andante allegro andante").label,
    ];
    for (const text of copy) expect(errorLanguageIn(text), text).toBeNull();
  });
});
