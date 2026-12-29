// Energy-arc tests (wave 18, lane 6).
// Fixtures are hand-computed: an arch over five sections with
// dynamics moving beside it, dynamics-only arcs, gaps left
// unstated, plateaus and turning points, hairpins and what follows
// them, channels moving together and opposite with exact
// correlations, label/kind group returns, length-weighted means
// only where lengths are complete, a stated numeric scale with
// values outside it kept, parsing of chunks/text/documents, unread
// input listed with reasons, and transforms/comparison.
// No grading: labels pass the error-language gate and readings
// carry no score/rank/grade keys.
import { describe, expect, it } from "vitest";
import {
  DYNAMICS_TABLE,
  MAX_ENERGY_POINTS,
  compareEnergy,
  describeEnergy,
  dynamicsAtStep,
  expandEnergyRepeats,
  parseDynamics,
  parseEnergyChunk,
  parseEnergyDocument,
  parseEnergyText,
  rescaleEnergy,
  reverseEnergy,
  shapeOfValues,
} from "../src/music/energyDepth";
import { errorLanguageIn } from "../src/engine/gates";

const ARCH =
  "Intro energy=2 dyn=p bars=4; Verse energy=4 dyn=mp bars=8; " +
  "Chorus energy=8 dyn=ff bars=8; Verse energy=4 dyn=mp bars=8; " +
  "Outro energy=2 dyn=p bars=4";

describe("the five-section arch", () => {
  it("numeric arc statistics are hand-computed", () => {
    const reading = describeEnergy(ARCH, { scaleMin: 0, scaleMax: 10 });
    expect(reading.pointCount).toBe(5);
    expect(reading.subjectChannel).toBe("energy");
    const arc = reading.channels.energy;
    expect(arc.values).toEqual([2, 4, 8, 4, 2]);
    expect(arc.complete).toBe(true);
    expect(arc.min).toBe(2);
    expect(arc.max).toBe(8);
    expect(arc.range).toBe(6);
    expect(arc.mean).toBe(4);
    expect(arc.median).toBe(4);
    expect(arc.spread).toBe(2.1909);
    expect(arc.net).toBe(0);
    expect(arc.travel).toBe(12);
    expect(arc.shape).toBe("arch");
    expect(arc.directionChanges).toBe(1);
    expect(arc.directions).toEqual({ rising: 2, falling: 2, same: 0 });
    expect(arc.steps.map((s) => s.delta)).toEqual([2, 4, -4, -2]);
    expect(arc.steps.map((s) => s.shareOfObservedRange)).toEqual([
      0.3333, 0.6667, 0.6667, 0.3333,
    ]);
    expect(arc.largestRise).toBe(4);
    expect(arc.largestFall).toBe(-4);
    expect(arc.largestSteps.map((s) => [s.fromPoint, s.toPoint])).toEqual([
      [1, 2], [2, 3],
    ]);
    expect(arc.turningPoints).toEqual([
      {
        point: 2, label: "Chorus", value: 8, kind: "peak",
        plateauPoints: 1, changeFromPrevious: 6,
      },
    ]);
    expect(arc.peakPoints).toEqual([2]);
    expect(arc.valleyPoints).toEqual([0, 4]);
    expect(arc.peakPosition).toBe(0.5);
    expect(arc.peakZone).toBe("middle");
    expect(arc.halves).toEqual({
      firstMean: 3, secondMean: 4.6667, difference: 1.6667,
      firstStated: 2, secondStated: 3,
    });
    expect(reading.label).toContain("arch in shape");
    expect(reading.label).toContain("not graded");
  });

  it("length-weighted mean, area, and peak placement by bars", () => {
    const arc = describeEnergy(ARCH).channels.energy;
    const bars = arc.lengthWeighted.find((w) => w.unit === "bars");
    expect(bars).toEqual({
      unit: "bars", pointsStatingBoth: 5, knownLength: 32,
      totalLength: 32, mean: 4.5, area: 144,
    });
    expect(arc.peakLengthPosition.bars).toBe(0.375);
    expect(arc.peakLengthPosition.seconds).toBeNull();
    const seconds = arc.lengthWeighted.find((w) => w.unit === "seconds");
    expect(seconds?.mean).toBeNull();
    expect(seconds?.totalLength).toBeNull();
  });

  it("dynamics beside the numeric channel, and the stated scale", () => {
    const reading = describeEnergy(ARCH, { scaleMin: 0, scaleMax: 10 });
    const dyn = reading.channels.dynamics;
    expect(dyn.values).toEqual([3, 4, 7, 4, 3]);
    expect(dyn.shape).toBe("arch");
    expect(reading.dynamics.markingUse).toEqual([
      { marking: "p", step: 3, count: 2, share: 0.4 },
      { marking: "mp", step: 4, count: 2, share: 0.4 },
      { marking: "ff", step: 7, count: 1, share: 0.2 },
    ]);
    expect(reading.dynamics.transitions).toEqual([
      { from: "p", to: "mp", count: 1 },
      { from: "mp", to: "p", count: 1 },
      { from: "mp", to: "ff", count: 1 },
      { from: "ff", to: "mp", count: 1 },
    ]);
    expect(reading.scale).toEqual({
      scaleMin: 0, scaleMax: 10, belowScale: 0, aboveScale: 0,
      firstShareOfScale: 0.2, lastShareOfScale: 0.2,
      observedRangeShareOfScale: 0.6,
    });
    const pair = reading.pairs.find(
      (p) => p.a === "energy" && p.b === "dynamics",
    );
    expect(pair).toMatchObject({
      pairedPoints: 5, pairedSteps: 4, sameDirection: 4,
      oppositeDirection: 0, oneFlat: 0, bothFlat: 0,
    });
    expect(reading.namedShapes.map((s) => s.id)).toEqual([
      "arch", "peak-in-middle-third", "sudden-step",
      "return-to-opening-value", "channels-move-together",
    ]);
  });
});

describe("shapes of stated sequences", () => {
  it("rising staircase, alternating, static, valley, falling", () => {
    const stairs = describeEnergy([1, 2, 3, 4]);
    expect(stairs.channels.energy.shape).toBe("rising");
    expect(stairs.namedShapes.map((s) => s.id)).toEqual([
      "rising-throughout", "peak-at-close", "gradual-staircase",
      "ends-higher",
    ]);

    const alternating = describeEnergy([2, 8, 2, 8]);
    expect(alternating.channels.energy.shape).toBe("undulating");
    expect(alternating.channels.energy.alternatingSteps).toBe(true);
    expect(alternating.channels.energy.peakZone).toBe("middle");
    expect(alternating.namedShapes.map((s) => s.id)).toContain("alternating");
    expect(alternating.namedShapes.map((s) => s.id)).toContain("sudden-step");

    const still = describeEnergy([5, 5, 5]);
    expect(still.channels.energy.shape).toBe("static");
    expect(still.channels.energy.plateaus).toEqual([
      { fromPoint: 0, toPoint: 2, value: 5, length: 3 },
    ]);
    expect(still.channels.energy.longestPlateau).toBe(3);
    expect(still.namedShapes.map((s) => s.id)).toEqual([
      "static-throughout", "peak-at-opening", "peak-at-close",
      "plateau-at-peak",
    ]);

    expect(describeEnergy([8, 2, 8]).channels.energy.shape).toBe("valley");
    const falling = describeEnergy([8, 4, 2]);
    expect(falling.channels.energy.shape).toBe("falling");
    expect(falling.channels.energy.largestRise).toBeNull();
    expect(falling.channels.energy.largestFall).toBe(-4);
    expect(falling.namedShapes.map((s) => s.id)).toContain("ends-lower");
    expect(falling.namedShapes.map((s) => s.id)).toContain("peak-at-opening");
  });

  it("single, empty, and label-only points state no arc", () => {
    const single = describeEnergy([7]);
    expect(single.channels.energy.shape).toBe("single");
    expect(single.channels.energy.peakZone).toBe("only-stated");
    expect(single.channels.energy.net).toBeNull();
    expect(single.namedShapes.map((s) => s.id)).toEqual([
      "single-stated-point",
    ]);

    const empty = describeEnergy([]);
    expect(empty.pointCount).toBe(0);
    expect(empty.subjectChannel).toBeNull();
    expect(empty.channels.energy.shape).toBe("none");
    expect(empty.label).toContain("No energy points");

    // A chorus label alone states no energy value.
    const labelOnly = describeEnergy(["Chorus", "Verse"]);
    expect(labelOnly.pointCount).toBe(2);
    expect(labelOnly.subjectChannel).toBeNull();
    expect(labelOnly.channels.energy.stated).toBe(0);
    expect(labelOnly.label).toContain("no numeric energy");
    expect(labelOnly.namedShapes).toEqual([]);
  });

  it("shape thresholds and the sudden-step share are stated", () => {
    expect(shapeOfValues([])).toBe("none");
    expect(shapeOfValues([3])).toBe("single");
    expect(shapeOfValues([3, 3])).toBe("static");
    expect(shapeOfValues([1, 3, 3, 2])).toBe("arch");
    expect(shapeOfValues([3, 1, 3, 1])).toBe("undulating");

    const sudden = describeEnergy([2, 4, 8]);
    expect(sudden.namedShapes.map((s) => s.id)).toContain("sudden-step");
    const stricter = describeEnergy([2, 4, 8], { suddenStepShare: 0.9 });
    expect(stricter.namedShapes.map((s) => s.id)).not.toContain("sudden-step");
    const setAside = describeEnergy([2, 4, 8], { suddenStepShare: 2 });
    expect(setAside.assumptions.join(" ")).toContain("set aside");
    expect(setAside.namedShapes.map((s) => s.id)).toContain("sudden-step");
  });

  it("plateau at the peak is one turning point", () => {
    const reading = describeEnergy([2, 8, 8, 4]);
    const arc = reading.channels.energy;
    expect(arc.shape).toBe("arch");
    expect(arc.peakPoints).toEqual([1, 2]);
    expect(arc.plateaus).toEqual([
      { fromPoint: 1, toPoint: 2, value: 8, length: 2 },
    ]);
    expect(arc.turningPoints).toEqual([
      {
        point: 1, label: "(unlabeled)", value: 8, kind: "peak",
        plateauPoints: 2, changeFromPrevious: 6,
      },
    ]);
    expect(reading.namedShapes.map((s) => s.id)).toContain("plateau-at-peak");
  });
});

describe("dynamics, hairpins, and accents", () => {
  it("markings resolve by table and by written-out word", () => {
    expect(DYNAMICS_TABLE).toHaveLength(10);
    expect(parseDynamics("ff")).toEqual({ marking: "ff", step: 7 });
    expect(parseDynamics("Mezzo-Forte")).toEqual({ marking: "mf", step: 5 });
    expect(parseDynamics("piano")).toEqual({ marking: "p", step: 3 });
    expect(parseDynamics("sfz")).toBeNull();
    expect(parseDynamics("loud")).toBeNull();
    expect(dynamicsAtStep(0)).toBe("pppp");
    expect(dynamicsAtStep(9)).toBe("ffff");
    expect(dynamicsAtStep(10)).toBeNull();
  });

  it("a dynamics-only arc is the subject when no numbers are stated", () => {
    const reading = describeEnergy("p mf ff mf");
    expect(reading.subjectChannel).toBe("dynamics");
    expect(reading.channels.dynamics.values).toEqual([3, 5, 7, 5]);
    expect(reading.channels.dynamics.shape).toBe("arch");
    expect(reading.channels.dynamics.peakPosition).toBe(0.6667);
    expect(reading.channels.dynamics.peakZone).toBe("middle");
    expect(reading.namedShapes.map((s) => s.id)).toContain("dynamics-only-arc");
    expect(reading.label).toContain("p to ff");
  });

  it("what follows a hairpin is counted as observation", () => {
    const reading = describeEnergy([
      { label: "Verse", dynamics: "p", hairpin: "crescendo" },
      { label: "Chorus", dynamics: "ff" },
      { label: "Bridge", dynamics: "ff", hairpin: "diminuendo" },
      { label: "Outro", dynamics: "p" },
    ]);
    expect(reading.dynamics.hairpins.crescendoPoints).toEqual([0]);
    expect(reading.dynamics.hairpins.afterCrescendo).toEqual({
      higher: 1, same: 0, lower: 0, noneStated: 0,
    });
    expect(reading.dynamics.hairpins.afterDiminuendo).toEqual({
      higher: 0, same: 0, lower: 1, noneStated: 0,
    });
    expect(reading.namedShapes.map((s) => s.id)).toContain(
      "crescendo-followed-by-higher",
    );
    expect(reading.namedShapes.map((s) => s.id)).toContain(
      "diminuendo-followed-by-lower",
    );
    expect(reading.namedShapes.map((s) => s.id)).toContain("plateau-at-peak");
  });

  it("gesture-only points and accent uses", () => {
    const reading = describeEnergy([
      { label: "Drop", hairpin: "crescendo", accents: ["sfz"] },
      "Chorus ff sfz energy=8",
    ]);
    expect(reading.dynamics.gestureOnlyPoints).toEqual([0]);
    expect(reading.dynamics.accentUse).toEqual([
      { marking: "sfz", count: 2, points: [0, 1] },
    ]);
    expect(reading.dynamics.hairpins.afterCrescendo.noneStated).toBe(1);
    expect(reading.points[1].dynamics).toBe("ff");
    expect(reading.points[1].energy).toBe(8);
  });
});

describe("channels against each other", () => {
  it("exact co-movement: tempo with energy, layers against it", () => {
    const reading = describeEnergy([
      { label: "Intro", energy: 2, bpm: 90, layers: 8, density: 0.5 },
      { label: "Verse", energy: 4, bpm: 100, layers: 6, density: 0.5 },
      { label: "Chorus", energy: 6, bpm: 110, layers: 4, density: 1 },
      { label: "Outro", energy: 8, bpm: 120, layers: 2, density: 1 },
    ]);
    const pair = (a: string, b: string) =>
      reading.pairs.find((p) => p.a === a && p.b === b);
    expect(pair("energy", "tempo")).toMatchObject({
      pairedPoints: 4, pairedSteps: 3, sameDirection: 3,
      oppositeDirection: 0, correlation: 1,
    });
    expect(pair("energy", "layers")).toMatchObject({
      pairedSteps: 3, sameDirection: 0, oppositeDirection: 3,
      correlation: -1,
    });
    expect(pair("energy", "density")).toMatchObject({
      pairedSteps: 3, sameDirection: 1, oneFlat: 2, bothFlat: 0,
    });
    expect(reading.namedShapes.map((s) => s.id)).toContain(
      "channels-move-together",
    );
    expect(reading.namedShapes.map((s) => s.id)).toContain(
      "channels-move-opposite",
    );
    // A channel stated nowhere pairs with nothing and correlates null.
    expect(pair("energy", "register")).toMatchObject({
      pairedPoints: 0, pairedSteps: 0, correlation: null,
    });
  });

  it("register from a stated mean or a low/high midpoint", () => {
    const reading = describeEnergy([
      { label: "Verse", lowMidi: 48, highMidi: 72 },
      { label: "Chorus", registerMidi: 65, lowMidi: 55, highMidi: 79 },
    ]);
    expect(reading.points[0].registerMidi).toBe(60);
    expect(reading.points[0].registerSpan).toBe(24);
    expect(reading.points[0].registerSource).toBe("low-high-midpoint");
    expect(reading.points[1].registerMidi).toBe(65);
    expect(reading.points[1].registerSource).toBe("stated-mean");
    expect(reading.assumptions.join(" ")).toContain("midpoint");
  });

  it("layers from an instrument list, delivery kept verbatim", () => {
    const reading = describeEnergy([
      {
        label: "Verse", energy: 3, delivery: "whispered",
        instruments: ["kick", "bass", "Kick"],
      },
      {
        label: "Chorus", energy: 8, delivery: "shouted", layers: 5,
        instruments: ["kick", "synth"],
      },
      { label: "Chorus", energy: 9, delivery: "shouted" },
    ]);
    expect(reading.points[0].layers).toBe(2);
    expect(reading.points[1].layers).toBe(2);
    expect(reading.assumptions.join(" ")).toContain("duplicate instruments");
    expect(reading.assumptions.join(" ")).toContain("differ");
    expect(reading.deliveryUses.uses).toEqual([
      { word: "shouted", count: 2, share: 0.6667, points: [1, 2] },
      { word: "whispered", count: 1, share: 0.3333, points: [0] },
    ]);
    expect(reading.instrumentUses.uses[0]).toMatchObject({
      word: "kick", count: 2, points: [0, 1],
    });
  });
});

describe("gaps, groups, and the stated scale", () => {
  it("unstated points are gaps, never filled from the label", () => {
    const reading = describeEnergy([
      { label: "Intro", energy: 2, bars: 4 },
      { label: "Verse" },
      { label: "Chorus", energy: 8, bars: 8 },
    ]);
    const arc = reading.channels.energy;
    expect(arc.stated).toBe(2);
    expect(arc.complete).toBe(false);
    expect(arc.values).toEqual([2, null, 8]);
    expect(arc.steps).toHaveLength(1);
    expect(arc.steps[0]).toMatchObject({
      fromPoint: 0, toPoint: 2, delta: 6,
      unstatedBetween: 1, adjacent: false,
    });
    expect(arc.directions.rising).toBe(1);
    expect(arc.adjacentDirections.rising).toBe(0);
    expect(reading.assumptions.join(" ")).toContain("stated for 2 of 3");
    const bars = arc.lengthWeighted.find((w) => w.unit === "bars");
    expect(bars).toMatchObject({
      pointsStatingBoth: 2, knownLength: 12,
      totalLength: null, mean: null, area: null,
    });
    expect(arc.peakLengthPosition.bars).toBeNull();
  });

  it("label and kind groups read returns apart", () => {
    const reading = describeEnergy([
      { label: "Verse 1", energy: 3, dynamics: "mp" },
      { label: "Chorus", energy: 8, dynamics: "ff" },
      { label: "Verse 2", energy: 5, dynamics: "mf" },
      { label: "Chorus", energy: 9, dynamics: "ff" },
      { label: "Rain Room", energy: 4 },
    ]);
    const chorus = reading.byLabel.groups.find((g) => g.key === "chorus");
    expect(chorus).toMatchObject({ count: 2, points: [1, 3] });
    expect(chorus?.energy).toEqual({
      stated: 2, min: 8, max: 9, mean: 8.5, first: 8, last: 9, net: 1,
    });
    expect(reading.byLabel.groupCount).toBe(4);
    const verse = reading.byKind.groups.find((g) => g.key === "verse");
    expect(verse?.energy).toMatchObject({ stated: 2, mean: 4, net: 2 });
    const custom = reading.byKind.groups.find(
      (g) => g.key === "custom:rain room",
    );
    expect(custom?.count).toBe(1);
    expect(reading.distinctLabels).toBe(4);
    expect(reading.assumptions.join(" ")).toContain("Custom labels");
  });

  it("values outside a stated scale are kept, not clipped", () => {
    const reading = describeEnergy([-1, 11], { scaleMin: 0, scaleMax: 10 });
    expect(reading.scale).toEqual({
      scaleMin: 0, scaleMax: 10, belowScale: 1, aboveScale: 1,
      firstShareOfScale: -0.1, lastShareOfScale: 1.1,
      observedRangeShareOfScale: 1.2,
    });
    expect(reading.assumptions.join(" ")).toContain("not clipped");

    const half = describeEnergy([2, 4], { scaleMin: 0 });
    expect(half.scale.scaleMin).toBeNull();
    expect(half.assumptions.join(" ")).toContain("both ends");
    const noScale = describeEnergy([2, 4]);
    expect(noScale.assumptions.join(" ")).toContain("observed range");
  });

  it("repeats count as played beside the written points", () => {
    const reading = describeEnergy("Chorus energy=8 x2; Verse energy=4");
    expect(reading.pointCount).toBe(2);
    expect(reading.expandedPointCount).toBe(3);
    expect(reading.channels.energy.values).toEqual([8, 4]);
  });
});

describe("parsing", () => {
  it("chunks: fields, markings, lengths, variant numbers", () => {
    expect(
      parseEnergyChunk(
        "Verse 1 energy=3 dyn=mp bars=16 bpm=92 layers=3 delivery=whispered",
      ),
    ).toEqual({
      label: "Verse 1", energy: 3, dynamics: "mp", bars: 16,
      bpm: 92, layers: 3, delivery: "whispered",
    });
    expect(parseEnergyChunk("Chorus ff sfz 8 bars x2")).toEqual({
      label: "Chorus", dynamics: "ff", accents: ["sfz"],
      bars: 8, repeatCount: 2,
    });
    // A bare number after a known label is its variant, not energy.
    expect(parseEnergyChunk("Chorus 8")).toEqual({ label: "Chorus 8" });
    expect(parseEnergyChunk("Rain Room 8")).toEqual({
      label: "Rain Room", energy: 8,
    });
    expect(parseEnergyChunk("Bridge cresc. energy=5")).toEqual({
      label: "Bridge", hairpin: "crescendo", energy: 5,
    });
    expect(parseEnergyChunk("")).toBeNull();
  });

  it("text: bare sequences and separated points", () => {
    expect(parseEnergyText("2 4 8 4")).toEqual([
      { energy: 2 }, { energy: 4 }, { energy: 8 }, { energy: 4 },
    ]);
    expect(parseEnergyText("Intro energy=2\nChorus energy=8")).toEqual([
      { label: "Intro", energy: 2 },
      { label: "Chorus", energy: 8 },
    ]);
  });

  it("documents: headers and stated marks only, lyrics state nothing", () => {
    const points = parseEnergyDocument(
      [
        "energy=1 dyn=p",
        "[Verse 1]",
        "energy in my bones tonight",
        "energy=3 dyn=mp",
        "[Chorus]",
        "ff",
        "[energy=8] we rise together",
        "shout it out",
      ].join("\n"),
    );
    expect(points).toEqual([
      { label: "(unlabeled opening)", kind: "unlabeled", energy: 1, dynamics: "p" },
      { label: "Verse 1", energy: 3, dynamics: "mp" },
      { label: "Chorus", dynamics: "ff", energy: 8 },
    ]);
    const reading = describeEnergy(points);
    expect(reading.channels.energy.values).toEqual([1, 3, 8]);
    expect(parseEnergyDocument("just some lyric lines\nmore words")).toEqual([]);
  });

  it("unread input is listed with reasons, never dropped quietly", () => {
    const reading = describeEnergy([
      "",
      {},
      Number.NaN,
      { label: "Verse", energy: Number.NaN, dynamics: "loud", bpm: -1 },
      { label: "Chorus", energy: 8 },
    ]);
    expect(reading.pointCount).toBe(2);
    expect(reading.unread.map((u) => u.given)).toEqual([
      "", "(empty object)", "NaN",
    ]);
    expect(reading.unread[1].reason).toContain("no label and no stated mark");
    expect(reading.points[0].energy).toBeNull();
    expect(reading.points[0].dynamics).toBeNull();
    expect(reading.points[0].bpm).toBeNull();
    expect(reading.assumptions.join(" ")).toContain("listed unread");
    expect(reading.assumptions.join(" ")).toContain("not a sustained marking");
  });
});

describe("transforms and comparison", () => {
  it("expand, reverse, and rescale carry the other channels", () => {
    const expanded = expandEnergyRepeats("Chorus energy=8 dyn=ff x2; Verse energy=4");
    expect(expanded.points.map((p) => p.label)).toEqual([
      "Chorus", "Chorus", "Verse",
    ]);
    expect(expanded.points[0].dynamics).toBe("ff");
    expect(expanded.description).toContain("3 played points");

    const reversed = reverseEnergy([2, 8, 4]);
    expect(reversed.points.map((p) => p.energy)).toEqual([4, 8, 2]);
    expect(describeEnergy(reversed.points).channels.energy.shape).toBe("arch");

    const rescaled = rescaleEnergy(
      [{ label: "Verse", energy: 5, dynamics: "mf" }, -5, 10],
      0, 10, 0, 100,
    );
    expect(rescaled.points.map((p) => p.energy)).toEqual([50, -50, 100]);
    expect(rescaled.points[0].dynamics).toBe("mf");
    expect(rescaled.description).toContain("straight-line map");

    const unusable = rescaleEnergy([5], 10, 10, 0, 100);
    expect(unusable.points.map((p) => p.energy)).toEqual([5]);
    expect(unusable.description).toContain("no value was moved");
  });

  it("comparison pairs positions and names unpaired counts", () => {
    const same = compareEnergy([2, 4, 8], [2, 4, 8]);
    expect(same.identicalEnergyValues).toBe(true);
    expect(same.energyDifferences).toEqual([0, 0, 0]);
    expect(same.meanAbsEnergyDifference).toBe(0);
    expect(same.shapes).toEqual({ a: "rising", b: "rising", sameShape: true });

    const moved = compareEnergy([2, 4, 8], [3, 4, 6]);
    expect(moved.identicalEnergyValues).toBe(false);
    expect(moved.energyDifferences).toEqual([1, 0, -2]);
    expect(moved.meanAbsEnergyDifference).toBe(1);

    const uneven = compareEnergy([2, 4, 8], [2, 4]);
    expect(uneven.samePointCount).toBe(false);
    expect(uneven.energyDifferences).toBeNull();
    expect(uneven.pairedEnergyPoints).toBe(2);
    expect(uneven.label).toContain("not paired");

    const dynamics = compareEnergy("p mf ff", "p f ff");
    expect(dynamics.dynamicsStepDifferences).toEqual([0, 1, 0]);
    expect(dynamics.identicalDynamicsMarkings).toBe(false);
    expect(compareEnergy("p mf", "p mf").identicalDynamicsMarkings).toBe(true);
  });
});

describe("bounds and descriptive contract", () => {
  it("input past the cap is counted, not read", () => {
    const reading = describeEnergy(
      Array.from({ length: MAX_ENERGY_POINTS + 1 }, () => 5),
    );
    expect(reading.requestedPoints).toBe(MAX_ENERGY_POINTS + 1);
    expect(reading.truncated).toBe(true);
    expect(reading.pointCount).toBe(MAX_ENERGY_POINTS);
    expect(reading.assumptions.join(" ")).toContain("capped");
    expect(reading.channels.energy.stepsTruncated).toBe(true);
    expect(reading.channels.energy.stepCount).toBe(MAX_ENERGY_POINTS - 1);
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
    collectKeys(describeEnergy(ARCH, { scaleMin: 0, scaleMax: 10 }), keys);
    collectKeys(compareEnergy([2, 4], [4, 2]), keys);
    collectKeys(expandEnergyRepeats("Chorus energy=8 x2"), keys);
    collectKeys(rescaleEnergy([5], 0, 10, 0, 100), keys);
    for (const key of forbidden) expect(keys.has(key), key).toBe(false);
  });

  it("labels and assumptions carry no error language", () => {
    const reading = describeEnergy(
      [{ label: "Rain Room", dynamics: "loud" }, "Chorus energy=8"],
      { scaleMin: 0 },
    );
    const copy = [
      reading.label,
      ...reading.assumptions,
      ...reading.unread.map((u) => u.reason),
      compareEnergy([2], [2, 4]).label,
      expandEnergyRepeats("Chorus x2").description,
      reverseEnergy([2, 4]).description,
      rescaleEnergy([5], 0, 10, 0, 100).description,
      describeEnergy([]).label,
      describeEnergy("p mf ff").label,
    ];
    for (const text of copy) expect(errorLanguageIn(text), text).toBeNull();
  });
});
