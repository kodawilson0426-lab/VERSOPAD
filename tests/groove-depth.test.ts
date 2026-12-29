// Groove-depth tests (wave 21, lane 6).
// Fixtures are hand-computed: a four-layer one-bar groove (kick,
// accented snare on the backbeat, ghosted swung hat stated 10ms
// behind, bass on every beat) read for coincidence, interlock,
// stacks, gaps, pocket, and named shapes; a three-beat layer
// turning against the four-beat cycle; stated velocity/accent/
// ghost/offset hits; parsing of chunks, text, and documents;
// unread input listed with reasons; transforms and comparison.
// No grading: labels pass the error-language gate and readings
// carry no score/rank/grade keys.
import { describe, expect, it } from "vitest";
import {
  MAX_GROOVE_LAYERS,
  MAX_GROOVE_PAIRS_LISTED,
  NAMED_GROOVE_SHAPES,
  compareGrooves,
  cycleGaps,
  describeGroove,
  extractGrooveLayer,
  parseGrooveChunk,
  parseGrooveDocument,
  parseGrooveText,
  rotateGroove,
  swingDelayBeats,
} from "../src/music/grooveDepth";
import { errorLanguageIn } from "../src/engine/gates";

const GROOVE =
  "kick: x.....x.x.......; " +
  "snare: ....X.......X...; " +
  "hat: x.g.x.g.x.g.x.g. swing=0.6 offsetMs=10; " +
  "bass: x...x...x...x...";

describe("the four-layer bar", () => {
  it("layers, hits, and cycle are exact", () => {
    const reading = describeGroove(GROOVE);
    expect(reading.layerCount).toBe(4);
    expect(reading.hitCount).toBe(17);
    expect(reading.requestedHits).toBe(17);
    expect(reading.distinctNames).toBe(4);
    expect(reading.beatsPerBar).toBe(4);
    expect(reading.meterSource).toBe("default");
    expect(reading.cycleBeats).toBe(4);
    expect(reading.cycleSource).toBe("default");
    expect(reading.stepsPerBeat).toBe(4);
    expect(reading.cycleSeconds).toBeNull();
    expect(reading.layers.map((l) => l.name)).toEqual([
      "kick", "snare", "hat", "bass",
    ]);
    expect(reading.layers.map((l) => l.pattern?.length)).toEqual([
      16, 16, 16, 16,
    ]);
    expect(reading.label).toContain("4 layers placing 17 hits");
    expect(reading.label).toContain("not graded");
    expect(reading.assumptions.join(" ")).toContain("No meter was stated");
    expect(reading.assumptions.join(" ")).toContain("millisecond offsets");
  });

  it("per-layer onsets, gaps, and placements are exact", () => {
    const reading = describeGroove(GROOVE);
    const [kick, snare, hat, bass] = reading.layerReadings;
    expect(kick.onsets).toEqual([0, 1.5, 2]);
    expect(kick.gaps.gaps).toEqual([1.5, 0.5, 2]);
    expect(kick.gaps.meanBeats).toBe(1.3333);
    expect(kick.gaps.longestBeats).toBe(2);
    expect(kick.gaps.even).toBe(false);
    expect(kick.hitsPerBeat).toBe(0.75);
    expect(kick.hitsPerBar).toBe(3);
    expect(kick.placements).toMatchObject({
      downbeat: 1, onBeat: 1, halfBeat: 1, otherFraction: 0, total: 3,
    });
    expect(kick.occupancy).toBe("x.....x.x.......");
    expect(snare.onsets).toEqual([1, 3]);
    expect(snare.gaps.gaps).toEqual([2, 2]);
    expect(snare.gaps.even).toBe(true);
    expect(snare.accents.statedAccents).toBe(2);
    expect(snare.backbeatHits).toBe(2);
    expect(hat.hitCount).toBe(8);
    expect(hat.accents.ghostHits).toBe(4);
    expect(hat.swing).toBe(0.6);
    expect(hat.swingSource).toBe("layer");
    // Sixteenth-grid swing leaves the half-beat slot where it is.
    expect(hat.swingDelayedHits).toBe(0);
    expect(hat.meanSwingDelayBeats).toBeNull();
    expect(bass.onsets).toEqual([0, 1, 2, 3]);
    expect(bass.hitsEveryBeat).toBe(true);
    expect(bass.gaps.gaps).toEqual([1, 1, 1, 1]);
    expect(bass.backbeatHits).toBe(2);
    expect(reading.layerReadings.every((l) => l.phase.sameLength)).toBe(true);
  });

  it("the hat pocket reads behind, in milliseconds only", () => {
    const reading = describeGroove(GROOVE);
    const hat = reading.layerReadings[2];
    expect(hat.pocket.stated).toBe(8);
    expect(hat.pocket.behind).toBe(8);
    expect(hat.pocket.ahead).toBe(0);
    expect(hat.pocket.offsetMs.mean).toBe(10);
    expect(hat.pocket.effectiveOffsetBeats.stated).toBe(0);
    expect(hat.pocket.meanEffectiveOffsetMs).toBeNull();
    expect(reading.pocket.stated).toBe(8);
    expect(reading.pocket.unknown).toBe(9);

    const atTempo = describeGroove(GROOVE, { bpm: 120 });
    const hatAtTempo = atTempo.layerReadings[2];
    expect(hatAtTempo.pocket.effectiveOffsetBeats.mean).toBe(0.02);
    expect(hatAtTempo.pocket.meanEffectiveOffsetMs).toBe(10);
    expect(atTempo.cycleSeconds).toBe(2);
  });

  it("the composite stacks, grid, and landmarks are exact", () => {
    const composite = describeGroove(GROOVE).composite;
    expect(composite.expandedHitCount).toBe(17);
    expect(composite.distinctOnsets).toBe(8);
    expect(composite.positions.map((p) => p.beat)).toEqual([
      0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5,
    ]);
    expect(composite.stackDistribution).toEqual([
      { layers: 1, positions: 3 },
      { layers: 2, positions: 1 },
      { layers: 3, positions: 4 },
    ]);
    expect(composite.deepestStack).toBe(3);
    expect(composite.deepestPositions).toEqual([0, 1, 2, 3]);
    expect(composite.soloPositions).toBe(3);
    expect(composite.sharedPositions).toBe(5);
    expect(composite.placements).toMatchObject({
      downbeat: 1, onBeat: 3, halfBeat: 4, otherFraction: 0,
    });
    expect(composite.downbeatLayers).toEqual(["kick", "hat", "bass"]);
    expect(composite.downbeatHitCount).toBe(3);
    expect(composite.backbeatHitCount).toBe(6);
    expect(composite.backbeatLayers).toEqual(["snare", "hat", "bass"]);
    expect(composite.gaps.gaps).toEqual([
      0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5,
    ]);
    expect(composite.gaps.even).toBe(true);
    expect(composite.gridCells).toBe(16);
    expect(composite.occupiedCells).toBe(8);
    expect(composite.emptyCells).toBe(8);
    expect(composite.occupancy).toBe("3.1.3.2.3.1.3.1.");
  });

  it("pairs read coincidence, interlock, and answering exactly", () => {
    const reading = describeGroove(GROOVE);
    expect(reading.pairCount).toBe(6);
    const byPair = new Map(
      reading.pairs.map((p) => [`${p.aName}-${p.bName}`, p]),
    );
    const kickSnare = byPair.get("kick-snare");
    expect(kickSnare?.sharedOnsets).toBe(0);
    expect(kickSnare?.unionOnsets).toBe(5);
    expect(kickSnare?.sharedShareOfUnion).toBe(0);
    expect(kickSnare?.fullyInterleaved).toBe(true);
    expect(kickSnare?.answering).toEqual({
      transitions: 4, switches: 3, switchShare: 0.75,
      longestAlternatingRun: 3, sharedBreaks: 0,
    });
    expect(kickSnare?.meanNearestBeats).toEqual({ aToB: 0.8333, bToA: 0.75 });
    expect(kickSnare?.farthestNearestBeats).toEqual({ aToB: 1, bToA: 1 });

    const kickHat = byPair.get("kick-hat");
    expect(kickHat?.sharedPositions).toEqual([0, 1.5, 2]);
    expect(kickHat?.onlyA).toBe(0);
    expect(kickHat?.onlyB).toBe(5);
    expect(kickHat?.sharedShareOfUnion).toBe(0.375);
    expect(kickHat?.aInsideB).toBe(true);

    expect(byPair.get("kick-bass")?.sharedOnsets).toBe(2);
    expect(byPair.get("kick-bass")?.sharedShareOfUnion).toBe(0.4);
    expect(byPair.get("snare-hat")?.sharedOnsets).toBe(2);
    expect(byPair.get("snare-bass")?.sharedShareOfUnion).toBe(0.5);
    const hatBass = byPair.get("hat-bass");
    expect(hatBass?.sharedOnsets).toBe(4);
    expect(hatBass?.bInsideA).toBe(true);
    expect(reading.pairs.every((p) => p.rotationSteps === null)).toBe(true);
  });

  it("named shapes list every exact match and no others", () => {
    const ids = describeGroove(GROOVE).namedShapes.map((s) => s.id);
    expect(ids).toEqual([
      "layered",
      "unison-downbeat",
      "backbeat-stated",
      "four-on-the-floor-layer",
      "fully-interleaved-pair",
      "nested-layer-pair",
      "ghosted-layer",
      "accented-layer",
      "swung-layer",
      "laid-back-layer",
      "even-spacing-layer",
      "half-empty-grid",
    ]);
    for (const shape of NAMED_GROOVE_SHAPES) {
      expect(shape.description.length).toBeGreaterThan(0);
    }
  });
});

describe("stated hits, velocity, and pocket units", () => {
  const STATED = [
    {
      name: "chop",
      hits: [
        { beat: 0, accent: true, velocity: 100, offsetBeats: -0.05 },
        { beat: 1, velocity: 80, offsetBeats: 0 },
        { beat: 2.5, ghost: true, velocity: 60, offsetMs: 25 },
        { beat: 3, offsetMs: 10, offsetBeats: -0.1 },
      ],
    },
  ];

  it("velocity reads apart by stated flag, never converted", () => {
    const reading = describeGroove(STATED);
    expect(reading.velocity.all).toMatchObject({
      stated: 3, min: 60, max: 100, range: 40, mean: 80, median: 80,
      spread: 16.3299,
    });
    expect(reading.velocity.accented.mean).toBe(100);
    expect(reading.velocity.ghost.mean).toBe(60);
    expect(reading.velocity.other.mean).toBe(80);
    const layer = reading.layerReadings[0];
    expect(layer.accents).toMatchObject({
      statedAccents: 1, statedPlain: 0, unknown: 3, ghostHits: 1,
      accentedOnDownbeat: 1,
    });
    expect(layer.allOffbeat).toBe(false);
  });

  it("pocket needs one unit or a tempo to join both", () => {
    const reading = describeGroove(STATED);
    const hits = reading.layers[0].hits;
    expect(hits.map((h) => h.pocket)).toEqual([
      "ahead", "on", "behind", "unknown",
    ]);
    expect(hits[3].effectiveOffsetBeats).toBeNull();
    expect(reading.pocket).toMatchObject({
      stated: 4, ahead: 1, on: 1, behind: 1, unknown: 1,
    });

    const atTempo = describeGroove(STATED, { bpm: 120 });
    // -0.1 beats + 10ms at 120bpm (0.02 beats) reads -0.08: ahead.
    expect(atTempo.layers[0].hits[3].effectiveOffsetBeats).toBe(-0.08);
    expect(atTempo.layers[0].hits[3].pocket).toBe("ahead");
    expect(atTempo.layers[0].hits[2].effectiveOffsetBeats).toBe(0.05);
  });

  it("hit tokens and fields parse as written", () => {
    expect(parseGrooveChunk("chop: hits=0+1.5X@90+2.5g role=answer")).toEqual({
      name: "chop",
      hits: ["0", "1.5X@90", "2.5g"],
      role: "answer",
    });
    const reading = describeGroove("chop: hits=0+1.5X@90+2.5g role=answer");
    expect(reading.layers[0].hits.map((h) => h.beat)).toEqual([0, 1.5, 2.5]);
    expect(reading.layers[0].hits[1].accent).toBe(true);
    expect(reading.layers[0].hits[1].velocity).toBe(90);
    expect(reading.layers[0].hits[2].ghost).toBe(true);
    expect(reading.byRole.groups).toEqual([
      {
        key: "answer", label: "answer", count: 1, layers: [0],
        hitCount: 3, expandedHitCount: 3,
      },
    ]);
  });

  it("sustain steps lengthen the preceding hit", () => {
    const reading = describeGroove("pad: x---x---");
    const layer = reading.layerReadings[0];
    expect(layer.layerCycleBeats).toBe(2);
    expect(layer.onsets).toEqual([0, 1]);
    expect(layer.soundingBeats).toBe(2);
    expect(layer.durationStatedHits).toBe(2);

    const across = describeGroove("pad: ..x-----");
    expect(across.layerReadings[0].offbeatSustainedAcrossBeat).toBe(1);
    expect(across.layers[0].hits[0].durationBeats).toBe(1.5);
  });

  it("duplicates stay written and read as zero gaps", () => {
    const reading = describeGroove([{ name: "kick", hits: [0, 0, 2] }]);
    const layer = reading.layerReadings[0];
    expect(layer.hitCount).toBe(3);
    expect(layer.distinctOnsets).toBe(2);
    expect(layer.duplicateOnsets).toBe(1);
    expect(layer.gaps.gaps).toEqual([0, 2, 2]);
    expect(reading.composite.positions[0].hitCount).toBe(2);
  });
});

describe("swing, meter, and cycle options", () => {
  it("swing delay follows the beat-grid convention", () => {
    expect(swingDelayBeats(0.5, 2, 0.6)).toBe(0.1);
    expect(swingDelayBeats(0.25, 4, 0.6)).toBe(0.05);
    expect(swingDelayBeats(0.75, 4, 1)).toBe(0.083333);
    expect(swingDelayBeats(0.5, 4, 0.6)).toBe(0);
    expect(swingDelayBeats(0, 4, 1)).toBe(0);
    expect(swingDelayBeats(0.5, 3, 0.6)).toBeNull();
    expect(swingDelayBeats(0.5, 2, 2)).toBeNull();
  });

  it("an eighth-grid layer reads its delayed offbeats", () => {
    const reading = describeGroove("hat: xxxxxxxx swing=0.6", {
      stepsPerBeat: 2,
    });
    const hat = reading.layerReadings[0];
    expect(hat.onsets).toEqual([0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]);
    expect(hat.swingDelayedHits).toBe(4);
    expect(hat.meanSwingDelayBeats).toBe(0.1);
  });

  it("groove-wide swing is inherited, a layer's own wins", () => {
    const reading = describeGroove(
      "kick: x...x...x...x...; hat: x.x.x.x.x.x.x.x. swing=0.2",
      { swing: 0.5 },
    );
    expect(reading.layerReadings[0].swing).toBe(0.5);
    expect(reading.layerReadings[0].swingSource).toBe("groove");
    expect(reading.layerReadings[1].swing).toBe(0.2);
    expect(reading.layerReadings[1].swingSource).toBe("layer");
  });

  it("meter and cycle options resolve out loud", () => {
    const compound = describeGroove("kick: x.....x.....x.....x.....", {
      timeSignature: "6/8",
    });
    expect(compound.beatsPerBar).toBe(6);
    expect(compound.timeSignatureText).toBe("6/8");
    expect(compound.cycleBeats).toBe(6);
    expect(compound.layerReadings[0].backbeatHits).toBeNull();
    expect(compound.composite.backbeatHitCount).toBeNull();

    const twoBars = describeGroove(GROOVE, { barsPerCycle: 2 });
    expect(twoBars.cycleBeats).toBe(8);
    expect(twoBars.cycleSource).toBe("stated-bars-per-cycle");
    expect(twoBars.composite.expandedHitCount).toBe(34);

    const stated = describeGroove(GROOVE, { cycleBeats: 2, barsPerCycle: 2 });
    expect(stated.cycleBeats).toBe(2);
    expect(stated.cycleSource).toBe("stated-cycle-beats");
    expect(stated.assumptions.join(" ")).toContain("cycle reads by");

    const setAside = describeGroove(GROOVE, {
      beatsPerBar: 99, bpm: -3, swing: 2, stepsPerBeat: 0,
    });
    expect(setAside.beatsPerBar).toBe(4);
    expect(setAside.bpm).toBeNull();
    expect(setAside.stepsPerBeat).toBe(4);
    expect(setAside.assumptions.join(" ")).toContain("set aside");
  });
});

describe("turning cycles and hits past the cycle", () => {
  it("a three-beat layer walks against the four-beat cycle", () => {
    const reading = describeGroove("bell: x..x..x..x..");
    const bell = reading.layerReadings[0];
    expect(bell.layerCycleBeats).toBe(3);
    expect(bell.onsets).toEqual([0, 0.75, 1.5, 2.25]);
    expect(bell.expandedOnsets).toEqual([0, 0.75, 1.5, 2.25, 3, 3.75]);
    expect(bell.expandedHitCount).toBe(6);
    expect(bell.phase).toEqual({
      layerCycleBeats: 3,
      grooveCycleBeats: 4,
      ratio: 0.75,
      sameLength: false,
      layerCyclesPerGrooveCycle: null,
      realignBeats: 12,
      layerRepeatsToRealign: 4,
      grooveRepeatsToRealign: 3,
      phaseAtGrooveRestartBeats: 1,
    });
    expect(reading.assumptions.join(" ")).toContain("every 12 beats");
    expect(reading.namedShapes.map((s) => s.id)).toContain(
      "turning-cycle-layer",
    );
  });

  it("a half-cycle layer repeats exactly twice", () => {
    const reading = describeGroove("kick: x...x...");
    const kick = reading.layerReadings[0];
    expect(kick.layerCycleBeats).toBe(2);
    expect(kick.expandedOnsets).toEqual([0, 1, 2, 3]);
    expect(kick.phase.layerCyclesPerGrooveCycle).toBe(2);
    expect(kick.phase.realignBeats).toBe(4);
    expect(kick.phase.phaseAtGrooveRestartBeats).toBe(0);
  });

  it("hits past the cycle are counted apart from the composite", () => {
    const reading = describeGroove([{ name: "kick", hits: [0, 4.5] }]);
    const kick = reading.layerReadings[0];
    expect(kick.beyondCycleHits).toBe(1);
    expect(kick.expandedHitCount).toBe(1);
    expect(reading.composite.distinctOnsets).toBe(1);
    expect(reading.assumptions.join(" ")).toContain("past the groove cycle");
  });

  it("repeats expand only the played count", () => {
    const reading = describeGroove("kick: x...x... x2");
    expect(reading.layers[0].repeatCount).toBe(2);
    expect(reading.layerReadings[0].expandedHitCount).toBe(4);
    expect(reading.expandedPlayHitCount).toBe(8);
    expect(reading.hitCount).toBe(2);
  });
});

describe("parsing text and documents", () => {
  it("chunks keep names, patterns, and fields apart", () => {
    expect(parseGrooveChunk("vocal chop: x..x swing=0.3")).toEqual({
      name: "vocal chop", pattern: "x..x", swing: 0.3,
    });
    expect(parseGrooveChunk("kick x...x...")).toEqual({
      name: "kick", pattern: "x...x...",
    });
    expect(parseGrooveChunk("")).toBeNull();
    expect(parseGrooveText("kick: x...\nsnare: ..X.")).toHaveLength(2);
  });

  it("documents attach sections and skip lyric lines", () => {
    const layers = parseGrooveDocument(
      [
        "[Verse]",
        "we ride all night",
        "kick: x.....x.x.......",
        "snare: ....X.......X...",
        "[Chorus]",
        "hat: x.x.x.x.x.x.x.x.",
      ].join("\n"),
    );
    expect(layers.map((l) => [l.name, l.section])).toEqual([
      ["kick", "Verse"],
      ["snare", "Verse"],
      ["hat", "Chorus"],
    ]);
    const reading = describeGroove(layers);
    expect(reading.bySection.groups.map((g) => [g.label, g.count])).toEqual([
      ["Verse", 2],
      ["Chorus", 1],
    ]);
    expect(reading.byName.groupCount).toBe(3);
  });

  it("an empty stated layer stays empty, name states no pattern", () => {
    const reading = describeGroove([{ name: "snare" }]);
    expect(reading.layerCount).toBe(1);
    expect(reading.layerReadings[0].hitCount).toBe(0);
    expect(reading.layerReadings[0].allOffbeat).toBeNull();
    expect(reading.namedShapes.map((s) => s.id)).toEqual([
      "single-layer", "empty-layer", "silent-cycle",
    ]);
  });

  it("unread and unusable input is counted with reasons", () => {
    const reading = describeGroove([
      "",
      {},
      { name: "kick", pattern: "x...x...", velocity: 200, swing: 2 },
      { name: "hat", hits: ["soon", -1, { beat: 1, velocity: -5 }] },
    ]);
    expect(reading.unread).toHaveLength(2);
    expect(reading.unread[0].reason).toContain("empty chunk");
    expect(reading.unread[1].reason).toContain("no name");
    expect(reading.layerCount).toBe(2);
    expect(reading.layers[0].hits[0].velocity).toBeNull();
    expect(reading.layers[0].swing).toBeNull();
    expect(reading.layers[1].hits).toHaveLength(1);
    const assumptions = reading.assumptions.join(" ");
    expect(assumptions).toContain("velocity");
    expect(assumptions).toContain("swing");
    expect(assumptions).toContain("no readable position");
    expect(assumptions).toContain("listed unread");
  });

  it("off-grid onsets keep their positions, occupancy withheld", () => {
    const reading = describeGroove([{ name: "chop", hits: [0, 1 / 3, 2] }]);
    expect(reading.composite.occupancy).toBeNull();
    expect(reading.composite.occupancyNote).toContain("off the");
    expect(reading.composite.positions.map((p) => p.beat)).toEqual([
      0, 0.333333, 2,
    ]);
    expect(reading.layerReadings[0].placements.otherFraction).toBe(1);
  });
});

describe("rotation, answering, and shape edges", () => {
  it("a rotated pattern pair reads its rotation", () => {
    const reading = describeGroove(
      "a: x..x....; b: ..x..x..",
    );
    expect(reading.pairs[0].rotationSteps).toBe(2);
    expect(reading.namedShapes.map((s) => s.id)).toContain("rotation-pair");
  });

  it("strict alternation reads as an answering pair", () => {
    const reading = describeGroove(
      "call: x...x...x...x...; answer: ..x...x...x...x.",
    );
    const pair = reading.pairs[0];
    expect(pair.fullyInterleaved).toBe(true);
    expect(pair.answering.transitions).toBe(7);
    expect(pair.answering.switches).toBe(7);
    expect(pair.answering.switchShare).toBe(1);
    expect(pair.answering.longestAlternatingRun).toBe(8);
    expect(reading.namedShapes.map((s) => s.id)).toContain("answering-pair");
  });

  it("split pocket and offbeat layers are named", () => {
    const reading = describeGroove([
      { name: "kick", pattern: ".x...x...x...x..", offsetMs: -8 },
      { name: "hat", pattern: "..x...x...x...x.", offsetMs: 12 },
    ]);
    const ids = reading.namedShapes.map((s) => s.id);
    expect(ids).toContain("ahead-layer");
    expect(ids).toContain("laid-back-layer");
    expect(ids).toContain("split-pocket");
    expect(ids).toContain("offbeat-layer");
    expect(ids).toContain("no-downbeat-hit");
  });

  it("cycle gaps wrap and state their evenness honestly", () => {
    expect(cycleGaps([1, 3], 4)).toMatchObject({
      gaps: [2, 2], even: true, variationRatio: 0,
    });
    expect(cycleGaps([0], 4).even).toBeNull();
    expect(cycleGaps([], 4)).toMatchObject({
      gaps: [], count: 0, meanBeats: null, even: null,
    });
  });
});

describe("transforms and comparison", () => {
  it("rotation moves patterns inside their own span", () => {
    const rotated = rotateGroove(GROOVE, 4);
    expect(rotated.layers[0].pattern).toBe("....x.....x.x...");
    expect(rotated.layers[1].pattern).toBe("X.......X.......");
    expect(rotated.description).toContain("Rotated 4 layers by 4 steps");
    const reread = describeGroove(rotated.layers);
    expect(reread.layerReadings[0].onsets).toEqual([1, 2.5, 3]);
    expect(reread.composite.distinctOnsets).toBe(8);

    const unmoved = rotateGroove(GROOVE, 1.5);
    expect(unmoved.layers[0].pattern).toBe("x.....x.x.......");
    expect(unmoved.description).toContain("whole step count");
  });

  it("extraction keeps the named layer as written", () => {
    const kept = extractGrooveLayer(GROOVE, "Hat");
    expect(kept.layers).toHaveLength(1);
    expect(kept.layers[0].name).toBe("hat");
    expect(kept.layers[0].swing).toBe(0.6);
    expect(extractGrooveLayer(GROOVE, "shaker").layers).toEqual([]);
    expect(extractGrooveLayer(GROOVE, "shaker").description).toContain(
      "No layer carries",
    );
  });

  it("comparison pairs names and composite onsets", () => {
    const same = compareGrooves(GROOVE, GROOVE);
    expect(same.sharedNames).toEqual(["kick", "snare", "hat", "bass"]);
    expect(same.onlyInA).toEqual([]);
    expect(same.perName.every((p) => p.identicalOnsets)).toBe(true);
    expect(same.compositeOnsets).toEqual({ a: 8, b: 8, shared: 8 });
    expect(same.identicalCompositeOnsets).toBe(true);
    expect(same.label).toContain("not graded");

    const moved = compareGrooves(
      GROOVE,
      "kick: x...x...x...x...; shaker: x.x.x.x.x.x.x.x.",
    );
    expect(moved.sharedNames).toEqual(["kick"]);
    expect(moved.onlyInA).toEqual(["snare", "hat", "bass"]);
    expect(moved.onlyInB).toEqual(["shaker"]);
    expect(moved.perName[0]).toEqual({
      name: "kick", aOnsets: 3, bOnsets: 4, sharedOnsets: 2,
      identicalOnsets: false,
    });
    // Different layers, same composite positions: kick on the
    // beats and shaker on every half beat cover the same grid.
    expect(moved.compositeOnsets).toEqual({ a: 8, b: 8, shared: 8 });
    expect(moved.identicalCompositeOnsets).toBe(true);
  });
});

describe("bounds and descriptive contract", () => {
  it("layers past the cap are counted, not read", () => {
    const reading = describeGroove(
      Array.from({ length: MAX_GROOVE_LAYERS + 1 }, (_, i) => ({
        name: `layer ${i}`,
        pattern: "x...",
      })),
    );
    expect(reading.requestedLayers).toBe(MAX_GROOVE_LAYERS + 1);
    expect(reading.truncated).toBe(true);
    expect(reading.layerCount).toBe(MAX_GROOVE_LAYERS);
    expect(reading.assumptions.join(" ")).toContain("capped");
  });

  it("pairs past the listing cap keep an exact count", () => {
    const reading = describeGroove(
      Array.from({ length: 24 }, (_, i) => ({
        name: `layer ${i}`,
        pattern: "x...x...x...x...",
      })),
    );
    expect(reading.pairCount).toBe(276);
    expect(reading.pairs).toHaveLength(MAX_GROOVE_PAIRS_LISTED);
    expect(reading.pairsTruncated).toBe(true);
    expect(reading.namedShapes.map((s) => s.id)).toContain(
      "identical-onset-pair",
    );
  });

  it("no grading keys anywhere in reading or comparison", () => {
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
    collectKeys(describeGroove(GROOVE, { bpm: 120 }), keys);
    collectKeys(compareGrooves(GROOVE, GROOVE), keys);
    collectKeys(rotateGroove(GROOVE, 2), keys);
    collectKeys(extractGrooveLayer(GROOVE, "kick"), keys);
    for (const key of forbidden) expect(keys.has(key), key).toBe(false);
  });

  it("labels and assumptions carry no error language", () => {
    const reading = describeGroove(
      [{ name: "snare" }, "kick: x...x...", ""],
      { beatsPerBar: 99 },
    );
    const copy = [
      reading.label,
      ...reading.assumptions,
      ...reading.unread.map((u) => u.reason),
      compareGrooves(GROOVE, "kick: x...").label,
      rotateGroove(GROOVE, 1.5).description,
      extractGrooveLayer(GROOVE, "shaker").description,
      describeGroove([]).label,
      describeGroove("bell: x..x..x..x..").label,
      ...NAMED_GROOVE_SHAPES.map((s) => s.description),
    ];
    for (const text of copy) expect(errorLanguageIn(text), text).toBeNull();
  });
});
