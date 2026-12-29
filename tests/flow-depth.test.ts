// Flow-depth tests (wave 19, lane 6).
// Fixtures are hand-computed: a density arch over five stated
// bars, a marked-up lyric document (breath, pause, aside, held,
// emphasis), placement/span/rest/pickup objects, section returns,
// parsing of markup/chunks/text/documents, unread input listed
// with reasons, transforms/comparison, and caps.
// No grading: labels pass the error-language gate and readings
// carry no score/rank/grade keys.
import { describe, expect, it } from "vitest";
import {
  MAX_FLOW_BARS,
  NAMED_FLOW_SHAPES,
  compareFlows,
  densityBandOf,
  describeFlow,
  expandFlowRepeats,
  mergeFlowBars,
  parseFlowChunk,
  parseFlowDocument,
  parseFlowMarkup,
  parseFlowText,
  reverseFlow,
  shapeOfDensity,
} from "../src/music/flowDepth";
import { errorLanguageIn } from "../src/engine/gates";

const DOCUMENT = [
  "[Verse]",
  "running through the rain / chasing down the light",
  "hold on~ to the FIRE (yeah yeah) ... breathe",
  "[Chorus]",
  "we rise / we rise / we rise~",
].join("\n");

describe("the density arch over stated bars", () => {
  it("density statistics are hand-computed", () => {
    const reading = describeFlow("8 12 16 12 8");
    expect(reading.barCount).toBe(5);
    expect(reading.totalSyllables).toBe(56);
    expect(reading.totalSpanBars).toBe(5);
    expect(reading.estimatedBars).toBe(0);
    const density = reading.density;
    expect(density.valuesPerBar).toEqual([8, 12, 16, 12, 8]);
    expect(density.valuesPerBeat).toEqual([2, 3, 4, 3, 2]);
    expect(density.shape).toBe("arch");
    expect(density.complete).toBe(true);
    expect(density.stats).toEqual({
      count: 5, min: 8, max: 16, mean: 11.2, median: 12,
      spread: 2.9933,
    });
    expect(density.net).toBe(0);
    expect(density.travel).toBe(16);
    expect(density.directions).toEqual({ rising: 2, falling: 2, same: 0 });
    expect(density.directionChanges).toBe(1);
    expect(density.steps.map((step) => step.delta)).toEqual([4, 4, -4, -4]);
    expect(density.steps.map((step) => step.ratio)).toEqual([
      1.5, 1.3333, 0.75, 0.6667,
    ]);
    expect(density.steps.map((step) => step.relativeChange)).toEqual([
      0.5, 0.3333, -0.25, -0.3333,
    ]);
    expect(density.largestRatio).toBe(1.5);
    expect(density.smallestRatio).toBe(0.6667);
    expect(density.peakBars).toEqual([2]);
    expect(density.valleyBars).toEqual([0, 4]);
    expect(density.peakPosition).toBe(0.5);
    expect(density.halves).toEqual({
      firstMean: 10, secondMean: 12, difference: 2,
    });
    expect(density.bandUse).toEqual([
      { band: "two-to-under-three-per-beat", bars: 2, share: 0.4 },
      { band: "three-or-more-per-beat", bars: 3, share: 0.6 },
    ]);
    expect(density.bandChanges).toBe(2);
    expect(reading.label).toContain("arch in shape");
    expect(reading.label).toContain("not graded");
  });

  it("switches at the stated share, and segments between them", () => {
    const density = describeFlow("8 12 16 12 8").density;
    expect(density.switchShare).toBe(0.25);
    // The -0.25 step meets the quarter share exactly.
    expect(density.switchCount).toBe(4);
    expect(density.switchesPerEightBars).toBe(6.4);
    expect(density.segmentCount).toBe(5);
    expect(density.longestSegmentBars).toBe(1);
    expect(density.segments[2]).toEqual({
      startBar: 2, endBar: 2, bars: 1, syllables: 16,
      meanDensityPerBar: 16, band: "three-or-more-per-beat",
    });
    const steady = describeFlow("8 12 16 12 8", { switchShare: 0.6 });
    expect(steady.density.switchCount).toBe(0);
    expect(steady.density.segmentCount).toBe(1);
    expect(steady.density.longestSegmentBars).toBe(5);
    expect(steady.density.segments[0].meanDensityPerBar).toBe(11.2);
    expect(steady.density.segments[0].band).toBe(
      "two-to-under-three-per-beat",
    );
    expect(steady.namedShapes.map((shape) => shape.id)).toContain(
      "steady-density",
    );
  });

  it("bare counts state no breaths, so the run reading is incomplete", () => {
    const reading = describeFlow("8 12 16 12 8");
    expect(reading.breath.barsStatingBreaths).toBe(0);
    expect(reading.breath.runsBetweenBreaths.complete).toBe(false);
    expect(reading.breath.runsBetweenBreaths.runs).toEqual([]);
    expect(reading.breath.runsBetweenBreaths.longestRun).toBeNull();
    expect(reading.assumptions.join(" ")).toContain("incomplete");
    expect(reading.assumptions.join(" ")).toContain("four beats");
    expect(reading.tempo.bpm).toBeNull();
    expect(reading.tempo.totalBeats).toBe(20);
    expect(reading.tempo.durationSeconds).toBeNull();
    expect(reading.patterns.syllablePatternCount).toBe(0);
    expect(reading.patterns.repeatedSyllableValues).toEqual([
      { syllables: 8, bars: 2, share: 0.4 },
      { syllables: 12, bars: 2, share: 0.4 },
    ]);
    expect(reading.namedShapes.map((shape) => shape.id)).toEqual([
      "arch-density", "density-switch",
    ]);
  });
});

describe("the marked-up lyric document", () => {
  it("phrases, breaths, pauses, and marks are read as written", () => {
    const reading = describeFlow(DOCUMENT);
    expect(reading.barCount).toBe(3);
    expect(reading.totalSyllables).toBe(22);
    expect(reading.estimatedBars).toBe(3);
    expect(reading.totalWords).toBe(20);
    expect(reading.bars.map((bar) => bar.syllables)).toEqual([10, 6, 6]);
    expect(reading.bars.map((bar) => bar.section)).toEqual([
      "Verse", "Verse", "Chorus",
    ]);
    expect(reading.bars.map((bar) => bar.kind)).toEqual([
      "verse", "verse", "chorus",
    ]);
    expect(reading.bars[0].phrases.map((phrase) => phrase.syllables))
      .toEqual([5, 5]);
    expect(reading.bars[1].phrases.map((phrase) => phrase.syllables))
      .toEqual([5, 1]);
    expect(reading.bars[2].phrases.map((phrase) => phrase.syllables))
      .toEqual([2, 2, 2]);
    expect(reading.density.shape).toBe("falling");
    expect(reading.density.switchCount).toBe(1);
    expect(reading.density.segmentCount).toBe(2);

    const phrases = reading.phrases;
    expect(phrases.phraseCount).toBe(7);
    expect(phrases.complete).toBe(true);
    expect(phrases.lengthStats).toEqual({
      count: 7, min: 1, max: 5, mean: 3.1429, median: 2,
      spread: 1.6413,
    });
    expect(phrases.lengthUse).toEqual([
      { syllables: 2, phrases: 3, share: 0.4286 },
      { syllables: 5, phrases: 3, share: 0.4286 },
      { syllables: 1, phrases: 1, share: 0.1429 },
    ]);
    expect(phrases.boundaryUse).toEqual([
      { boundary: "bar-end", count: 3 },
      { boundary: "breath", count: 3 },
      { boundary: "pause", count: 1 },
    ]);
    expect(phrases.caesura).toEqual({
      internalBoundaries: 4, early: 0, middle: 3, late: 1,
      meanShare: 0.5833,
    });
    expect(phrases.crossingPhrases).toBe(0);
    expect(phrases.crossingShare).toBe(0);
    expect(phrases.longestPhrase).toEqual({ barIndex: 0, syllables: 5 });
    expect(phrases.shortestPhrase).toEqual({ barIndex: 1, syllables: 1 });
  });

  it("runs between breath marks carry across pauses and bar ends", () => {
    const reading = describeFlow(DOCUMENT);
    expect(reading.breath.breaths).toBe(3);
    expect(reading.breath.barsWithBreaths).toBe(2);
    expect(reading.breath.breathsPerBar).toBe(1);
    expect(reading.breath.breathsPerHundredSyllables).toBe(13.6364);
    expect(reading.breath.internalBreathBars).toBe(2);
    expect(reading.breath.pauses).toBe(1);
    expect(reading.breath.barsWithPauses).toBe(1);
    const runs = reading.breath.runsBetweenBreaths;
    expect(runs.complete).toBe(true);
    expect(runs.runs).toEqual([5, 13, 2, 2]);
    expect(runs.longestRun).toBe(13);
    expect(runs.longRuns).toBe(0);
    expect(runs.lengthStats).toEqual({
      count: 4, min: 2, max: 13, mean: 5.5, median: 3.5, spread: 4.5,
    });
  });

  it("marks, groups, patterns, tempo, and named shapes", () => {
    const reading = describeFlow(DOCUMENT, { bpm: 120 });
    expect(reading.marks.held).toBe(2);
    expect(reading.marks.emphasis).toBe(1);
    expect(reading.marks.asides).toBe(1);
    expect(reading.marks.asideSyllables).toBe(2);
    expect(reading.marks.heldPerHundredSyllables).toBe(9.0909);
    expect(reading.marks.emphasisPerHundredSyllables).toBe(4.5455);
    expect(reading.marks.emphasisWordUse).toEqual([
      { word: "fire", count: 1 },
    ]);
    expect(reading.marks.heldWordUse).toEqual([
      { word: "on", count: 1 },
      { word: "rise", count: 1 },
    ]);
    expect(reading.bySection.groups.map((group) => [
      group.label, group.bars, group.syllables,
      group.meanDensityPerBar, group.breaths, group.phrases,
    ])).toEqual([
      ["Verse", 2, 16, 8, 1, 4],
      ["Chorus", 1, 6, 6, 2, 3],
    ]);
    expect(reading.patterns.phrasePatternCount).toBe(2);
    expect(reading.patterns.phrasePatterns.map((pattern) => [
      pattern.values, pattern.occurrences, pattern.coveredBars,
    ])).toEqual([
      [[5, 5], 2, 2],
      [[2, 2], 2, 1],
    ]);
    expect(reading.tempo).toEqual({
      bpm: 120, secondsPerBeat: 0.5, totalBeats: 12,
      durationSeconds: 6, syllablesPerSecond: 3.6667,
      breathsPerMinute: 30, meanPhraseSeconds: 0.8571,
    });
    expect(reading.namedShapes.map((shape) => shape.id)).toEqual([
      "falling-density", "density-switch",
      "internal-breath-most-bars", "pause-marked", "aside-marked",
      "emphasis-marked", "held-marked", "repeated-phrase-pattern",
    ]);
    expect(reading.assumptions.join(" ")).toContain(
      "estimated from spelling",
    );
    expect(reading.assumptions.join(" ")).toContain("evenly");
  });

  it("a long written run is counted at the stated 24-syllable mark", () => {
    const line = Array.from({ length: 24 }, () => "run").join(" ");
    const reading = describeFlow([line]);
    expect(reading.totalSyllables).toBe(24);
    expect(reading.breath.runsBetweenBreaths.runs).toEqual([24]);
    expect(reading.breath.runsBetweenBreaths.longRuns).toBe(1);
    expect(reading.namedShapes.map((shape) => shape.id)).toContain(
      "long-written-run",
    );
  });
});

describe("placement, span, rest, and voices", () => {
  const BARS = [
    {
      label: "Intro", section: "Intro", syllables: 4, startBeat: -1,
      breaths: 0, pauses: 0,
    },
    {
      section: "Verse", syllables: 16, bars: 2, startBeat: 0.5,
      phrases: [8, 8], breaths: 1, voice: "A",
    },
    {
      section: "Verse", syllables: 0, breaths: 0, pauses: 1,
      pauseBeats: 2, voice: "B",
    },
    {
      section: "Chorus", syllables: 8, startBeat: 0, voice: "A",
      repeat: 2, breaths: 0, pauses: 0,
    },
  ];

  it("density across spans and into a rest bar", () => {
    const reading = describeFlow(BARS);
    expect(reading.density.valuesPerBar).toEqual([4, 8, 0, 8]);
    expect(reading.density.valuesPerBeat).toEqual([1, 2, 0, 2]);
    expect(reading.density.shape).toBe("mixed");
    expect(reading.bars.map((bar) => bar.band)).toEqual([
      "one-to-under-two-per-beat",
      "two-to-under-three-per-beat",
      "no-syllables",
      "two-to-under-three-per-beat",
    ]);
    expect(reading.density.steps.map((step) => step.ratio)).toEqual([
      2, 0, null,
    ]);
    expect(reading.density.switchCount).toBe(3);
    expect(reading.density.largestRatio).toBe(2);
    expect(reading.expandedBarCount).toBe(5);
    expect(reading.totalSpanBars).toBe(5);
  });

  it("stated placement and phrases crossing barlines", () => {
    const reading = describeFlow(BARS);
    expect(reading.placement).toMatchObject({
      barsStatingStart: 3,
      downbeatEntries: 1,
      pickupEntries: 1,
      lateEntries: 1,
      offbeatEntries: 1,
      meanStartBeat: -0.1667,
    });
    expect(reading.placement.startUse).toEqual([
      { startBeat: -1, bars: 1 },
      { startBeat: 0, bars: 1 },
      { startBeat: 0.5, bars: 1 },
    ]);
    expect(reading.bars[0].pickup).toBe(true);
    expect(reading.phrases.phraseCount).toBe(2);
    expect(reading.phrases.complete).toBe(false);
    expect(reading.phrases.crossingPhrases).toBe(2);
    expect(reading.phrases.crossingShare).toBe(1);
    // Explicit phrase lengths with a stated breath count but no
    // boundary positions leave the run reading incomplete.
    expect(reading.breath.runsBetweenBreaths.complete).toBe(false);
    // One bar leaves its pauses unstated, so no pause share.
    expect(reading.breath.statedPauseBeats).toBe(2);
    expect(reading.breath.pauseShareOfBeats).toBeNull();
  });

  it("voice alternation and group returns", () => {
    const reading = describeFlow(BARS);
    expect(reading.byVoice.alternations).toBe(2);
    expect(reading.byVoice.unattributedBars).toBe(1);
    expect(reading.byVoice.longestVoiceRun).toBe(1);
    expect(reading.byVoice.groups.map((group) => [
      group.label, group.bars, group.runs, group.syllables,
    ])).toEqual([
      ["A", 2, 2, 24],
      ["B", 1, 1, 0],
    ]);
    expect(reading.bySection.groups.map((group) => [
      group.label, group.bars, group.runs,
    ])).toEqual([
      ["Intro", 1, 1],
      ["Verse", 2, 1],
      ["Chorus", 1, 1],
    ]);
    expect(reading.namedShapes.map((shape) => shape.id)).toEqual([
      "density-switch", "doubling-step", "rest-bar", "pickup-entry",
      "offbeat-entry", "phrases-cross-barlines", "pause-marked",
      "voice-alternation",
    ]);
  });

  it("pause share only where every bar states its pauses", () => {
    const reading = describeFlow([
      { syllables: 8, pauses: 1, pauseBeats: 1 },
      { syllables: 8, pauses: 0 },
    ]);
    expect(reading.breath.pauseShareOfBeats).toBe(0.125);
    expect(reading.breath.statedPauseBeats).toBe(1);
  });

  it("a pickup phrase crosses into the bar under even spread", () => {
    const reading = describeFlow([{ text: "running home", startBeat: -1 }]);
    expect(reading.bars[0].syllables).toBe(3);
    expect(reading.phrases.crossingPhrases).toBe(1);
    expect(reading.placement.pickupEntries).toBe(1);
  });

  it("stated meter carries density per beat", () => {
    const reading = describeFlow([{ syllables: 12 }], { beatsPerBar: 3 });
    expect(reading.beatsPerBar).toBe(3);
    expect(reading.bars[0].densityPerBeat).toBe(4);
    expect(reading.bars[0].band).toBe("three-or-more-per-beat");
    expect(reading.assumptions.join(" ")).not.toContain("four beats");
  });
});

describe("section returns and repeated patterns", () => {
  it("a returning section and a repeated count pattern", () => {
    const reading = describeFlow([
      "Verse syl=8", "Chorus syl=8", "Verse syl=8",
    ]);
    expect(reading.bySection.groups.map((group) => [
      group.label, group.bars, group.runs,
    ])).toEqual([
      ["Verse", 2, 2],
      ["Chorus", 1, 1],
    ]);
    expect(reading.patterns.syllablePatterns).toEqual([
      {
        length: 2, values: [8, 8], occurrences: 2, firstBar: 0,
        coveredBars: 3,
      },
    ]);
    expect(reading.namedShapes.map((shape) => shape.id)).toEqual([
      "steady-density", "repeated-syllable-pattern", "section-return",
    ]);
  });

  it("patterns do not span an unstated bar", () => {
    const reading = describeFlow([
      { syllables: 8 }, { label: "Chorus" }, { syllables: 8 },
      { syllables: 8 },
    ]);
    // Only the final consecutive pair counts; the pair across the
    // label-only bar is not a consecutive pattern.
    expect(reading.patterns.syllablePatterns).toEqual([]);
    expect(reading.patterns.syllablePatternCount).toBe(0);
    expect(reading.density.statedBars).toBe(3);
    expect(reading.density.complete).toBe(false);
  });
});

describe("stated counts beside estimates", () => {
  it("a stated count carries the bar, phrases stay estimated", () => {
    const reading = describeFlow([{ text: "running home", syllables: 10 }]);
    expect(reading.bars[0].syllables).toBe(10);
    expect(reading.bars[0].syllablesEstimated).toBe(false);
    expect(reading.bars[0].phrasesEstimated).toBe(true);
    expect(reading.bars[0].phrases[0].syllables).toBe(3);
    expect(reading.assumptions.join(" ")).toContain("stated count");
  });

  it("explicit phrase lengths sum to the count, or both are kept", () => {
    const summed = describeFlow([{ phrases: [4, 4] }]);
    expect(summed.bars[0].syllables).toBe(8);
    expect(summed.bars[0].phrases.map((phrase) => phrase.boundaryAfter))
      .toEqual(["unstated", "bar-end"]);
    const both = describeFlow([{ phrases: [4, 4], syllables: 10 }]);
    expect(both.bars[0].densityPerBar).toBe(10);
    expect(both.phrases.phraseCount).toBe(2);
    expect(both.phrases.caesura).toMatchObject({
      internalBoundaries: 1, middle: 1, meanShare: 0.5,
    });
    expect(both.assumptions.join(" ")).toContain("summing to 8");
  });
});

describe("parsing", () => {
  it("markup: breath, pause, aside, held, emphasis, empty phrases", () => {
    const markup = parseFlowMarkup("hold on~ / FIRE ... (yeah) go~");
    expect(markup).toMatchObject({
      words: 4, syllables: 4, breaths: 1, pauses: 1, held: 2,
      emphasis: 1, asides: 1, asideWords: 1, asideSyllables: 1,
      emptyPhrases: 0, marked: true,
    });
    expect(markup.phrases).toEqual([
      { syllables: 2, words: 2, boundaryAfter: "breath" },
      { syllables: 1, words: 1, boundaryAfter: "pause" },
      { syllables: 1, words: 1, boundaryAfter: "bar-end" },
    ]);
    const empty = parseFlowMarkup("/ run // run /");
    expect(empty.breaths).toBe(3);
    expect(empty.pauses).toBe(1);
    expect(empty.emptyPhrases).toBe(1);
    expect(empty.phrases).toHaveLength(2);
    const starred = parseFlowMarkup("*fire* in the *rain*");
    expect(starred.emphasis).toBe(2);
    expect(starred.emphasisWords).toEqual(["fire", "rain"]);
    const barline = parseFlowMarkup("running home | we rise");
    expect(barline.writtenBarlines).toBe(1);
    expect(barline.phrases[0].boundaryAfter).toBe("barline");
  });

  it("chunks: counts, fields, labels, prefixes, repeats", () => {
    expect(parseFlowChunk("12")).toEqual({ syllables: 12 });
    expect(parseFlowChunk("12 [x3]")).toEqual({
      syllables: 12, repeat: 3,
    });
    expect(
      parseFlowChunk("Verse syl=12 breaths=2 start=-0.5 voice=A [x2]"),
    ).toEqual({
      syllables: 12, breaths: 2, startBeat: -0.5, voice: "A",
      label: "Verse", repeat: 2,
    });
    expect(parseFlowChunk('label="Rain Room" syl=8')).toEqual({
      label: "Rain Room", syllables: 8,
    });
    expect(parseFlowChunk("Chorus")).toEqual({
      label: "Chorus", section: "Chorus",
    });
    expect(parseFlowChunk("[Bridge] running home")).toEqual({
      text: "running home", section: "Bridge",
    });
    expect(parseFlowChunk("Verse: running home / again")).toEqual({
      text: "running home / again", section: "Verse",
    });
    expect(parseFlowChunk("bogus=3")).toBeNull();
    expect(parseFlowChunk("Verse syl=8 stray")).toBeNull();
    expect(parseFlowChunk("")).toBeNull();
    expect(parseFlowChunk("running home")).toEqual({
      text: "running home",
    });
  });

  it("text and document parsing carry sections", () => {
    expect(parseFlowText("8, 8, 12")).toEqual([
      { syllables: 8 }, { syllables: 8 }, { syllables: 12 },
    ]);
    expect(parseFlowText("Verse syl=8; Chorus syl=12")).toEqual([
      { syllables: 8, label: "Verse" },
      { syllables: 12, label: "Chorus" },
    ]);
    const document = parseFlowDocument(DOCUMENT);
    expect(document).toHaveLength(3);
    expect(document.map((bar) => bar.section)).toEqual([
      "Verse", "Verse", "Chorus",
    ]);
  });

  it("bands and shapes at their stated boundaries", () => {
    expect(densityBandOf(0)).toBe("no-syllables");
    expect(densityBandOf(0.5)).toBe("under-one-per-beat");
    expect(densityBandOf(1)).toBe("one-to-under-two-per-beat");
    expect(densityBandOf(1.999)).toBe("one-to-under-two-per-beat");
    expect(densityBandOf(2)).toBe("two-to-under-three-per-beat");
    expect(densityBandOf(3)).toBe("three-or-more-per-beat");
    expect(shapeOfDensity([])).toBe("unstated");
    expect(shapeOfDensity([8])).toBe("single");
    expect(shapeOfDensity([8, 8, 8])).toBe("level");
    expect(shapeOfDensity([8, 12, 12, 8])).toBe("arch");
    expect(shapeOfDensity([12, 8, 12])).toBe("valley");
    expect(shapeOfDensity([8, 16, 8, 16, 8])).toBe("alternating");
    expect(shapeOfDensity([8, 16, 12, 16])).toBe("mixed");
  });
});

describe("unread input and unstated readings", () => {
  it("unread entries are listed with reasons, never dropped quietly", () => {
    const reading = describeFlow([
      { syllables: -1 },
      { syllables: 2.5 },
      { bars: 0, syllables: 8 },
      { syllables: 8, startBeat: 4 },
      { syllables: 8, startBeat: -4 },
      { syllables: 8, repeat: 0 },
      {},
      "bogus=3",
      8,
    ]);
    expect(reading.requestedBars).toBe(9);
    expect(reading.barCount).toBe(1);
    expect(reading.unread).toHaveLength(8);
    expect(reading.unread.map((entry) => entry.index)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7,
    ]);
    expect(reading.unread[0].reason).toContain("syllable count");
    expect(reading.unread[3].reason).toContain("start beat");
    expect(reading.unread[7].reason).toContain("nothing");
  });

  it("unusable options are named and set aside", () => {
    const reading = describeFlow([8, 12], {
      beatsPerBar: 99,
      bpm: 0,
      switchShare: 0,
      patternLengths: [1, 2, 2, 99],
    });
    expect(reading.beatsPerBar).toBe(4);
    expect(reading.tempo.bpm).toBeNull();
    expect(reading.density.switchShare).toBe(0.25);
    expect(reading.patterns.lengthsRead).toEqual([2]);
    const copy = reading.assumptions.join(" ");
    expect(copy).toContain("beats-per-bar");
    expect(copy).toContain("tempo");
    expect(copy).toContain("switch share");
    expect(copy).toContain("Pattern lengths");
  });

  it("label-only, empty, and single rest readings state what they are", () => {
    const labels = describeFlow(["Chorus", "Verse"]);
    expect(labels.barCount).toBe(2);
    expect(labels.density.statedBars).toBe(0);
    expect(labels.density.shape).toBe("unstated");
    expect(labels.totalWords).toBeNull();
    expect(labels.namedShapes.map((shape) => shape.id)).toEqual([
      "no-stated-syllables",
    ]);
    const empty = describeFlow([]);
    expect(empty.barCount).toBe(0);
    expect(empty.label).toContain("No flow bars");
    expect(empty.namedShapes).toEqual([]);
    expect(empty.tempo.totalBeats).toBe(0);
    const rest = describeFlow([0]);
    expect(rest.bars[0].band).toBe("no-syllables");
    expect(rest.phrases.complete).toBe(true);
    expect(rest.phrases.phraseCount).toBe(0);
    expect(rest.namedShapes.map((shape) => shape.id)).toEqual([
      "rest-bar", "single-bar",
    ]);
  });
});

describe("transforms and comparison", () => {
  it("expand and reverse carry the stated bars", () => {
    const expanded = expandFlowRepeats("Chorus syl=8 [x2]; Verse syl=12");
    expect(expanded.bars).toHaveLength(3);
    expect(expanded.bars.map((bar) => bar.syllables)).toEqual([8, 8, 12]);
    expect(expanded.truncated).toBe(false);
    expect(expanded.description).toContain("expand to 3");
    const reversed = reverseFlow([8, 12, 16]);
    expect(reversed.bars.map((bar) => bar.syllables)).toEqual([16, 12, 8]);
    expect(describeFlow(reversed.bars).density.shape).toBe("falling");
  });

  it("merge keeps phrase boundaries without inventing a breath", () => {
    const merged = mergeFlowBars(
      ["running home / again", "we rise"],
      2,
    );
    expect(merged.bars).toHaveLength(1);
    expect(merged.bars[0].text).toBe("running home / again | we rise");
    expect(merged.bars[0].bars).toBe(2);
    const reading = describeFlow(merged.bars);
    expect(reading.bars[0].phrases.map((phrase) => phrase.syllables))
      .toEqual([3, 2, 2]);
    expect(reading.bars[0].phrases.map((phrase) => phrase.boundaryAfter))
      .toEqual(["breath", "barline", "bar-end"]);
    expect(reading.breath.breaths).toBe(1);
    const counts = mergeFlowBars(
      [{ syllables: 8, breaths: 1 }, { syllables: 12, breaths: 2 }],
      2,
    );
    expect(counts.bars[0]).toMatchObject({
      syllables: 20, breaths: 3, bars: 2,
    });
    expect(describeFlow(counts.bars).bars[0].densityPerBar).toBe(10);
    const fallback = mergeFlowBars([8, 12], 1);
    expect(fallback.description).toContain("groups of 2");
  });

  it("comparison pairs positions and names unpaired counts", () => {
    const comparison = compareFlows([8, 12, 16], [8, 16, 12]);
    expect(comparison).toMatchObject({
      pairedBars: 3,
      unpairedA: 0,
      unpairedB: 0,
      sameSyllables: 1,
      sameBand: 3,
      meanAbsDensityDelta: 2.6667,
      maxAbsDensityDelta: 4,
      sameDirectionSteps: 1,
      pairedSteps: 2,
      totalSyllablesA: 36,
      totalSyllablesB: 36,
      switchCountA: 2,
      switchCountB: 2,
      shapeA: "rising",
      shapeB: "arch",
    });
    const unpaired = compareFlows([8], [8, 12]);
    expect(unpaired.pairedBars).toBe(1);
    expect(unpaired.unpairedB).toBe(1);
    expect(unpaired.label).toContain("neither flow is graded");
  });
});

describe("bounds and descriptive contract", () => {
  it("input past the cap is counted, not read", () => {
    const reading = describeFlow(
      Array.from({ length: MAX_FLOW_BARS + 1 }, () => 8),
    );
    expect(reading.requestedBars).toBe(MAX_FLOW_BARS + 1);
    expect(reading.truncated).toBe(true);
    expect(reading.barCount).toBe(MAX_FLOW_BARS);
    expect(reading.assumptions.join(" ")).toContain("capped");
    expect(reading.density.stepsTruncated).toBe(true);
    expect(reading.density.stepCount).toBe(MAX_FLOW_BARS - 1);
  });

  it("no grading keys anywhere in the reading or comparison", () => {
    const forbidden = [
      "score", "rank", "grade", "severity", "error", "correct", "fix",
      "level",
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
    collectKeys(describeFlow(DOCUMENT, { bpm: 120 }), keys);
    collectKeys(compareFlows([8, 12], [12, 8]), keys);
    collectKeys(expandFlowRepeats("Chorus syl=8 [x2]"), keys);
    collectKeys(mergeFlowBars([8, 12], 2), keys);
    collectKeys(NAMED_FLOW_SHAPES, keys);
    for (const key of forbidden) expect(keys.has(key), key).toBe(false);
  });

  it("labels and assumptions carry no error language", () => {
    const reading = describeFlow(
      [{ syllables: -1 }, "Chorus syl=8"],
      { beatsPerBar: 99 },
    );
    const copy = [
      reading.label,
      ...reading.assumptions,
      ...reading.unread.map((entry) => entry.reason),
      ...NAMED_FLOW_SHAPES.flatMap((shape) => [shape.name, shape.definition]),
      compareFlows([8], [8, 12]).label,
      expandFlowRepeats("Chorus syl=8 [x2]").description,
      reverseFlow([8, 12]).description,
      mergeFlowBars([8, 12], 2).description,
      describeFlow([]).label,
      describeFlow(DOCUMENT).label,
    ];
    for (const text of copy) expect(errorLanguageIn(text), text).toBeNull();
  });
});
