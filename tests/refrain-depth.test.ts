// Refrain-depth tests (wave 20, lane 3).
// Fixtures are hand-computed: a three-stanza ballad whose burden
// closes every stanza (the last return gaining an exclamation
// mark), a twin-refrain alternation, an incremental refrain that
// changes a word at each return, a returning two-line block, a
// frame line, voice/section carriers, and the caps.
// No grading: copy passes the error-language gate and readings
// carry no score/rank/grade keys; return counts are described and
// memorability is explicitly not measured.
import { describe, expect, it } from "vitest";
import {
  MAX_REFRAIN_LINES,
  MAX_VARIANT_PAIR_CHECKS,
  REFRAIN_DEPTH_FEATURES,
  REFRAIN_DEPTH_FEATURE_IDS,
  REFRAIN_SHAPES,
  REFRAIN_SHAPE_IDS,
  analyzeRefrainBlocks,
  analyzeRefrainBurdenFrame,
  analyzeRefrainDepth,
  analyzeRefrainPlacement,
  analyzeRefrainShapes,
  analyzeRefrainVariation,
  analyzeRepeatedRefrainLines,
  getRefrainDepthFeature,
  getRefrainShape,
  normalizeRefrainWords,
  refrainCommonClosingWords,
  refrainCommonOpeningWords,
  refrainWordSimilarity,
  type RefrainDepthLineInput,
} from "../src/engine/refrainDepth";
import { errorLanguageIn } from "../src/engine/gates";

const BALLAD = [
  "The road goes down to the river",
  "We packed our coats for the weather",
  "And the bell rings over the water",
  "",
  "We crossed the bridge in the morning",
  "The map was soft at the edges",
  "And the bell rings over the water",
  "",
  "The town was quiet at evening",
  "We left our names on the doorway",
  "And the bell rings over the water!",
].join("\n");

const TWIN = [
  "Do not go quiet into the harbor",
  "The tide was turning under the pier",
  "Sing the low road home to me",
  "The gulls were crying over the foam",
  "Do not go quiet into the harbor",
  "The lanterns swayed along the quay",
  "Sing the low road home to me",
];

const INCREMENTAL = [
  "Carry the light through the winter",
  "We counted every mile of the road",
  "Carry the light through the summer",
  "The orchards opened white in the valley",
  "Carry the light through the long winter",
];

describe("the ballad burden", () => {
  it("repeated lines: family, variants, shares", () => {
    const result = analyzeRepeatedRefrainLines(BALLAD);
    expect(result.writtenLineCount).toBe(9);
    expect(result.stanzaCount).toBe(3);
    expect(result.wordCount).toBe(62);
    expect(result.distinctNormalizedLineCount).toBe(7);
    expect(result.eligibleDistinctLineCount).toBe(7);
    expect(result.singleUseLineCount).toBe(6);
    expect(result.familyCount).toBe(1);
    expect(result.refrainLineCount).toBe(3);
    expect(result.refrainLineShare).toBe(0.3333);
    expect(result.refrainWordCount).toBe(21);
    expect(result.refrainWordShare).toBe(0.3387);
    expect(result.mostReturns).toBe(3);
    expect(result.mostReturnedTexts).toEqual([
      "and the bell rings over the water",
    ]);

    const family = result.families[0];
    expect(family.displayText).toBe("And the bell rings over the water");
    expect(family.wordCount).toBe(7);
    expect(family.count).toBe(3);
    expect(family.returnCount).toBe(2);
    expect(family.writtenIndexes).toEqual([2, 5, 8]);
    expect(family.lineIndexes).toEqual([2, 6, 10]);
    expect(family.stanzaIndexes).toEqual([0, 1, 2]);
    expect(family.stanzaCount).toBe(3);
    expect(family.gaps).toEqual([3, 3]);
    expect(family.gapStats).toEqual({
      count: 2, mean: 3, median: 3, min: 3, max: 3,
    });
    expect(family.adjacentRepeatCount).toBe(0);
    expect(family.firstPositionShare).toBe(0.25);
    expect(family.lastPositionShare).toBe(1);
    expect(family.totalWords).toBe(21);
    expect(family.exactTextUniform).toBe(false);
    expect(family.exactVariantCount).toBe(2);
    expect(family.exactVariants).toEqual([
      {
        text: "And the bell rings over the water",
        count: 2,
        writtenIndexes: [2, 5],
      },
      {
        text: "And the bell rings over the water!",
        count: 1,
        writtenIndexes: [8],
      },
    ]);
    expect(family.stanzaPositions).toEqual([
      { label: "stanza-closing", count: 3 },
    ]);
    expect(family.voices).toEqual([{ label: null, count: 3 }]);
  });

  it("placement: thirds, stanzas, stretch, exact cycle", () => {
    const placement = analyzeRefrainPlacement(BALLAD);
    expect(placement.refrainWrittenIndexes).toEqual([2, 5, 8]);
    expect(placement.families[0]).toMatchObject({
      spacing: "even",
      stanzaCoverage: 1,
      stanzasReached: 3,
      coversEveryStanza: true,
      stanzaOpeningCount: 0,
      stanzaMiddleCount: 0,
      stanzaClosingCount: 3,
      singleLineStanzaCount: 0,
    });
    expect(placement.thirds).toEqual([
      {
        third: "beginning", lineCount: 3, refrainLineCount: 1,
        shareOfThird: 0.3333, shareOfRefrainLines: 0.3333,
      },
      {
        third: "middle", lineCount: 3, refrainLineCount: 1,
        shareOfThird: 0.3333, shareOfRefrainLines: 0.3333,
      },
      {
        third: "end", lineCount: 3, refrainLineCount: 1,
        shareOfThird: 0.3333, shareOfRefrainLines: 0.3333,
      },
    ]);
    expect(placement.stanzas.map((row) => [
      row.stanzaIndex, row.lineCount, row.refrainLineCount, row.share,
    ])).toEqual([
      [0, 3, 1, 0.3333],
      [1, 3, 1, 0.3333],
      [2, 3, 1, 0.3333],
    ]);
    expect(placement.stanzasWithRefrain).toBe(3);
    expect(placement.linesBeforeFirstRefrain).toBe(2);
    expect(placement.linesAfterLastRefrain).toBe(0);
    expect(placement.longestStretchWithoutRefrain).toEqual({
      lineCount: 2, startWrittenIndex: 0, endWrittenIndex: 1,
    });
    expect(placement.exactCycleLines).toBe(3);
    expect(placement.exactCyclePattern).toBe("··R");
  });

  it("burden, carriers, shapes, and the aggregate", () => {
    const burden = analyzeRefrainBurdenFrame(BALLAD);
    expect(burden.burdenFamilies.map((row) => row.normalizedText)).toEqual([
      "and the bell rings over the water",
    ]);
    expect(burden.everyStanzaBurdenTexts).toEqual([
      "and the bell rings over the water",
    ]);
    expect(burden.openingFamilies).toEqual([]);
    expect(burden.frame).toMatchObject({
      isFrame: false,
      firstText: "The road goes down to the river",
      lastText: "And the bell rings over the water!",
      frameLineCount: null,
    });
    expect(burden.voices).toEqual([
      {
        label: null, lineCount: 9, refrainLineCount: 3,
        refrainShare: 0.3333, wordCount: 62, refrainWordCount: 21,
        familyTexts: ["and the bell rings over the water"], familyCount: 1,
      },
    ]);
    expect(burden.labeledRefrainLineCount).toBe(0);
    expect(burden.voiceUnlabelledCount).toBe(3);

    expect(analyzeRefrainBlocks(BALLAD).blockCount).toBe(0);
    expect(analyzeRefrainVariation(BALLAD).familyCount).toBe(0);
    expect(analyzeRefrainShapes(BALLAD).matchedShapeIds).toEqual([
      "single-returning-line",
      "burden-after-every-stanza",
      "even-return-spacing",
    ]);

    const analysis = analyzeRefrainDepth(BALLAD);
    expect(analysis.version).toBe("refrain-depth-1");
    expect(analysis.summary[0]).toContain("9 written lines in 3 stanzas");
    expect(analysis.summary.join(" ")).toContain(
      "memorability is melody, delivery, and listening, and is not measured here",
    );
    expect(analyzeRefrainDepth(BALLAD)).toEqual(analysis);
  });
});

describe("twin-refrain alternation", () => {
  it("two families alternating, exact 2-line cycle", () => {
    const repeated = analyzeRepeatedRefrainLines(TWIN);
    expect(repeated.familyCount).toBe(2);
    expect(repeated.families.map((f) => [f.normalizedText, f.count])).toEqual([
      ["do not go quiet into the harbor", 2],
      ["sing the low road home to me", 2],
    ]);
    expect(repeated.refrainLineCount).toBe(4);
    expect(repeated.refrainLineShare).toBe(0.5714);

    const placement = analyzeRefrainPlacement(TWIN);
    expect(placement.refrainWrittenIndexes).toEqual([0, 2, 4, 6]);
    expect(placement.families.map((row) => row.spacing)).toEqual([
      "single-return",
      "single-return",
    ]);
    expect(placement.exactCycleLines).toBe(2);
    expect(placement.exactCyclePattern).toBe("R·");
    expect(placement.thirds.map((t) => [
      t.lineCount, t.refrainLineCount, t.shareOfThird, t.shareOfRefrainLines,
    ])).toEqual([
      [2, 1, 0.5, 0.25],
      [2, 1, 0.5, 0.25],
      [3, 2, 0.6667, 0.5],
    ]);
    expect(placement.longestStretchWithoutRefrain.lineCount).toBe(1);

    const shapes = analyzeRefrainShapes(TWIN);
    expect(shapes.matchedShapeIds).toEqual([
      "twin-refrain-alternation",
      "refrain-and-verse-alternation",
    ]);
    expect(shapes.matches[0].evidence).toContain("alternate A B A B");
    expect(shapes.matches[0].evidence).toContain(
      "rhyme and stanza form are not read",
    );
  });

  it("non-alternating twins do not match the twin shape", () => {
    const shapes = analyzeRefrainShapes([
      "Do not go quiet into the harbor",
      "Do not go quiet into the harbor",
      "Sing the low road home to me",
      "Sing the low road home to me",
    ]);
    expect(shapes.matchedShapeIds).not.toContain("twin-refrain-alternation");
    expect(shapes.matchedShapeIds).toContain("adjacent-repeat");
  });
});

describe("incremental variation", () => {
  it("the changing return, word by word", () => {
    expect(analyzeRepeatedRefrainLines(INCREMENTAL).familyCount).toBe(0);
    const variation = analyzeRefrainVariation(INCREMENTAL);
    expect(variation.familyCount).toBe(1);
    expect(variation.distinctWordingCount).toBe(5);
    const family = variation.families[0];
    expect(family.distinctWordingCount).toBe(3);
    expect(family.totalOccurrences).toBe(3);
    expect(family.writtenIndexes).toEqual([0, 2, 4]);
    expect(family.gaps).toEqual([2, 2]);
    expect(family.anchors).toEqual(["opening"]);
    expect(family.linkCount).toBe(3);
    expect(family.weakestLinkSimilarity).toBe(0.7692);
    expect(family.sharedOpeningWords).toEqual([
      "carry", "the", "light", "through", "the",
    ]);
    expect(family.sharedClosingWords).toEqual([]);
    expect(family.minWordCount).toBe(6);
    expect(family.maxWordCount).toBe(7);
    expect(family.wordings.map((w) => [
      w.normalizedText, w.similarityToFirst, w.addedWords, w.setAsideWords,
      w.commonOpeningWithFirst, w.commonClosingWithFirst,
    ])).toEqual([
      ["carry the light through the winter", 1, [], [], 6, 6],
      [
        "carry the light through the summer", 0.8333,
        ["summer"], ["winter"], 5, 0,
      ],
      [
        "carry the light through the long winter", 0.9231,
        ["long"], [], 5, 1,
      ],
    ]);
    expect(analyzeRefrainShapes(INCREMENTAL).matchedShapeIds).toEqual([
      "incremental-refrain",
    ]);
    const placement = analyzeRefrainPlacement(INCREMENTAL);
    expect(placement.refrainLineCount).toBe(0);
    expect(placement.longestStretchWithoutRefrain).toEqual({
      lineCount: 5, startWrittenIndex: 0, endWrittenIndex: 4,
    });
    expect(placement.exactCycleLines).toBeNull();
  });

  it("closing anchor, chaining, and stated thresholds", () => {
    const closing = analyzeRefrainVariation([
      "Winter over the water",
      "We counted every mile of the road",
      "Summer over the water",
    ]);
    expect(closing.familyCount).toBe(1);
    expect(closing.families[0].anchors).toEqual(["closing"]);
    expect(closing.families[0].sharedOpeningWords).toEqual([]);
    expect(closing.families[0].sharedClosingWords).toEqual([
      "over", "the", "water",
    ]);
    expect(closing.families[0].weakestLinkSimilarity).toBe(0.75);
    expect(
      closing.families[0].wordings[1].commonClosingWithFirst,
    ).toBe(3);

    // A~B and B~C at 0.6, A~C below it: one chained family whose
    // weakest link is the A-B likeness.
    const chained = analyzeRefrainVariation({
      lines: [
        "Carry the light through winter snow",
        "Carry the light through summer rain",
        "Carry the light over summer rain",
      ],
      variantMinSimilarity: 0.6,
    });
    expect(chained.familyCount).toBe(1);
    expect(chained.families[0].distinctWordingCount).toBe(3);
    expect(chained.families[0].linkCount).toBe(2);
    expect(chained.families[0].weakestLinkSimilarity).toBe(0.6667);
    expect(chained.families[0].sharedOpeningWords).toEqual([
      "carry", "the", "light",
    ]);

    const strict = analyzeRefrainVariation({
      lines: INCREMENTAL,
      variantMinSimilarity: 0.9,
    });
    expect(strict.familyCount).toBe(1);
    expect(strict.families[0].distinctWordingCount).toBe(2);
    expect(strict.families[0].totalOccurrences).toBe(2);

    const wideAnchor = analyzeRefrainVariation({
      lines: INCREMENTAL,
      variantAnchorWords: 6,
    });
    expect(wideAnchor.familyCount).toBe(0);
  });

  it("likeness and anchor helpers", () => {
    expect(normalizeRefrainWords("Don't stop, BELIEVER!")).toEqual([
      "don't", "stop", "believer",
    ]);
    expect(normalizeRefrainWords("We’re  home…")).toEqual(["we're", "home"]);
    expect(refrainWordSimilarity(["a", "b", "b"], ["b", "c"])).toBe(0.4);
    expect(refrainWordSimilarity([], ["b"])).toBe(0);
    expect(refrainCommonOpeningWords(["a", "b", "c"], ["a", "b", "d"])).toBe(2);
    expect(refrainCommonClosingWords(["a", "b", "c"], ["d", "b", "c"])).toBe(2);
  });
});

describe("refrain blocks", () => {
  it("a two-line unit returning together", () => {
    const lines = [
      "We left the harbor before the dawn",
      "Carry the light home",
      "Carry it through the winter",
      "The road was white with early frost",
      "Carry the light home",
      "Carry it through the winter",
    ];
    const blocks = analyzeRefrainBlocks(lines);
    expect(blocks.blockCount).toBe(1);
    expect(blocks.blocks[0]).toMatchObject({
      normalizedLines: [
        "carry the light home",
        "carry it through the winter",
      ],
      lineLength: 2,
      count: 2,
      startWrittenIndexes: [1, 4],
      gaps: [3],
      wordsPerOccurrence: 9,
      coveredLineCount: 4,
    });
    expect(blocks.coveredLineCount).toBe(4);
    expect(blocks.coveredLineShare).toBe(0.6667);
    expect(blocks.longestBlockLines).toBe(2);
    expect(analyzeRefrainShapes(lines).matchedShapeIds).toEqual([
      "twin-refrain-alternation",
      "returning-block",
    ]);
  });

  it("maximal blocks only; overlapping chant occurrences as written", () => {
    const maximal = analyzeRefrainBlocks([
      "Alpha line one",
      "Bravo line two",
      "Charlie line three",
      "Delta line four",
      "Alpha line one",
      "Bravo line two",
      "Charlie line three",
    ]);
    expect(maximal.blockCount).toBe(1);
    expect(maximal.blocks[0].lineLength).toBe(3);
    expect(maximal.blocks[0].startWrittenIndexes).toEqual([0, 4]);

    const chant = analyzeRefrainDepth(["Home", "Home", "Home", "Home"]);
    expect(chant.repeatedLines.families[0]).toMatchObject({
      count: 4, gaps: [1, 1, 1], adjacentRepeatCount: 3,
    });
    expect(chant.blocks.blocks.map((b) => [b.lineLength, b.count])).toEqual([
      [3, 2],
      [2, 3],
    ]);
    expect(chant.blocks.coveredLineShare).toBe(1);
    expect(chant.placement.exactCycleLines).toBe(1);
    expect(chant.placement.exactCyclePattern).toBe("R");
    expect(chant.placement.longestStretchWithoutRefrain).toEqual({
      lineCount: 0, startWrittenIndex: null, endWrittenIndex: null,
    });
    expect(chant.shapes.matchedShapeIds).toEqual([
      "single-returning-line",
      "frame-refrain",
      "returning-block",
      "even-return-spacing",
      "adjacent-repeat",
    ]);
  });
});

describe("burden, frame, and carriers", () => {
  it("frame refrain and stanza-opening refrain", () => {
    const frame = [
      "We begin where the river bends",
      "The orchards opened white in the valley",
      "We counted every mile of the road",
      "We begin where the river bends!",
    ];
    const burden = analyzeRefrainBurdenFrame(frame);
    expect(burden.frame).toMatchObject({
      isFrame: true, frameLineCount: 2, writtenLineCount: 4,
    });
    expect(analyzeRefrainShapes(frame).matchedShapeIds).toEqual([
      "single-returning-line",
      "frame-refrain",
    ]);

    const opening = [
      "Open the gate to the morning",
      "The orchards opened white in the valley",
      "",
      "Open the gate to the morning",
      "We counted every mile of the road",
    ].join("\n");
    const openingBurden = analyzeRefrainBurdenFrame(opening);
    expect(openingBurden.everyStanzaOpeningTexts).toEqual([
      "open the gate to the morning",
    ]);
    expect(openingBurden.burdenFamilies).toEqual([]);
    expect(analyzeRefrainShapes(opening).matchedShapeIds).toEqual([
      "single-returning-line",
      "stanza-opening-refrain",
    ]);
  });

  it("voices, sections, labels, and call-and-response", () => {
    const lines: RefrainDepthLineInput[] = [
      { voice: "lead", section: "Verse", text: "We walked the long road down" },
      { voice: "group", section: "Refrain", text: "Carry the light home" },
      { voice: "lead", section: "Verse", text: "The night was cold and clear" },
      { voice: "group", section: "Refrain", text: "Carry the light home!" },
      { voice: "lead", section: "Verse", text: "We saw the harbor lights" },
    ];
    const burden = analyzeRefrainBurdenFrame({ lines });
    expect(burden.voices.map((row) => [
      row.label, row.lineCount, row.refrainLineCount, row.refrainShare,
      row.wordCount, row.refrainWordCount,
    ])).toEqual([
      ["lead", 3, 0, 0, 17, 0],
      ["group", 2, 2, 1, 8, 8],
    ]);
    expect(burden.sections.map((row) => [row.label, row.refrainShare]))
      .toEqual([
        ["Verse", 0],
        ["Refrain", 1],
      ]);
    expect(burden.labeledRefrainLineCount).toBe(2);
    expect(burden.labeledRefrainLabels).toEqual([
      { label: "Refrain", count: 2 },
    ]);
    expect(burden.labeledAndReturningLineCount).toBe(2);
    expect(burden.answeredByDifferentVoiceCount).toBe(2);
    expect(burden.sameVoiceAsPreviousCount).toBe(0);
    expect(burden.voiceUnlabelledCount).toBe(0);

    // A label alone promotes nothing: written once, counted as
    // labeled, and no family forms.
    const labeledOnce = analyzeRefrainDepth({
      lines: [
        { section: "Verse", text: "We walked the long road down" },
        { section: "Refrain", text: "Carry the light home" },
        { section: "Verse", text: "The night was cold and clear" },
      ],
    });
    expect(labeledOnce.repeatedLines.familyCount).toBe(0);
    expect(labeledOnce.burdenFrame.labeledRefrainLineCount).toBe(1);
    expect(labeledOnce.burdenFrame.labeledAndReturningLineCount).toBe(0);
    expect(labeledOnce.shapes.matchedShapeIds).toEqual([
      "no-returning-line",
    ]);
  });

  it("supplied stanza indexes are read as supplied", () => {
    const lines: RefrainDepthLineInput[] = [
      { stanzaIndex: 5, text: "We walked the long road down" },
      { stanzaIndex: 5, text: "Carry the light home" },
      { stanzaIndex: 9, text: "The night was cold and clear" },
      { stanzaIndex: 9, text: "Carry the light home" },
    ];
    const placement = analyzeRefrainPlacement({ lines });
    expect(placement.stanzaCount).toBe(2);
    expect(placement.stanzas.map((row) => row.stanzaIndex)).toEqual([5, 9]);
    expect(placement.families[0]).toMatchObject({
      stanzaClosingCount: 2, coversEveryStanza: true,
    });
    expect(analyzeRefrainShapes({ lines }).matchedShapeIds).toContain(
      "burden-after-every-stanza",
    );
  });
});

describe("spacing, options, and edges", () => {
  it("near-even and varied spacing; no exact cycle", () => {
    const refrain = "Carry the light home";
    const nearEven = analyzeRefrainPlacement([
      refrain,
      "Orchards opened white in the valley",
      "Gulls were crying over the foam",
      refrain,
      "Lanterns swayed along the quay",
      "Tide was turning under the pier",
      "Road was white with early frost",
      refrain,
      "Map was soft at the edges",
      "Town was quiet at evening",
      refrain,
    ]);
    expect(nearEven.families[0].gaps).toEqual([3, 4, 3]);
    expect(nearEven.families[0].spacing).toBe("near-even");

    const varied = analyzeRefrainPlacement([
      refrain,
      "Orchards opened white in the valley",
      refrain,
      "Gulls were crying over the foam",
      "Lanterns swayed along the quay",
      "Tide was turning under the pier",
      "Road was white with early frost",
      refrain,
    ]);
    expect(varied.families[0].gaps).toEqual([2, 5]);
    expect(varied.families[0].spacing).toBe("varied");

    const noCycle = analyzeRefrainPlacement([
      refrain,
      "Orchards opened white in the valley",
      "Gulls were crying over the foam",
      refrain,
      "Lanterns swayed along the quay",
    ]);
    expect(noCycle.exactCycleLines).toBeNull();
    expect(noCycle.exactCyclePattern).toBeNull();
  });

  it("stated minimums and set-aside options", () => {
    expect(
      analyzeRepeatedRefrainLines({ lines: TWIN, minRepeatCount: 3 })
        .familyCount,
    ).toBe(0);
    expect(
      analyzeRepeatedRefrainLines({ lines: BALLAD.split("\n"), minRepeatCount: 3 })
        .familyCount,
    ).toBe(1);
    const longOnly = analyzeRepeatedRefrainLines({
      lines: BALLAD.split("\n"),
      minLineWords: 8,
    });
    expect(longOnly.familyCount).toBe(0);
    expect(longOnly.eligibleDistinctLineCount).toBe(0);
    expect(longOnly.refrainLineShare).toBe(0);

    // Blocks read sequences as written even when the minimum line
    // words sets the single lines aside.
    const chantBlocks = analyzeRefrainDepth({
      lines: ["Home", "Home", "Home"],
      minLineWords: 2,
    });
    expect(chantBlocks.repeatedLines.familyCount).toBe(0);
    expect(chantBlocks.blocks.blockCount).toBeGreaterThan(0);
    expect(chantBlocks.shapes.matchedShapeIds).toEqual([
      "frame-refrain",
      "returning-block",
    ]);

    const setAside = analyzeRefrainDepth({
      lines: TWIN,
      minRepeatCount: 1,
      minLineWords: 0,
      variantAnchorWords: 9,
      variantMinSimilarity: 2,
      maxBlockLines: 1,
    });
    expect(setAside.repeatedLines.minRepeatCount).toBe(2);
    expect(setAside.repeatedLines.minLineWords).toBe(1);
    expect(setAside.variation.anchorWords).toBe(2);
    expect(setAside.variation.minSimilarity).toBe(0.5);
    expect(setAside.blocks.maxBlockLines).toBe(12);
    expect(
      setAside.notes.filter((note) => note.includes("was set aside")),
    ).toHaveLength(5);
  });

  it("empty, single-line, and two-identical-line pieces", () => {
    const empty = analyzeRefrainDepth("");
    expect(empty.repeatedLines.writtenLineCount).toBe(0);
    expect(empty.shapes.matches).toEqual([]);
    expect(empty.burdenFrame.frame).toMatchObject({
      isFrame: false, firstText: null, lastText: null,
    });
    expect(empty.placement.thirds.map((t) => t.lineCount)).toEqual([0, 0, 0]);
    expect(empty.summary[0]).toContain("No written lines yet");

    const single = analyzeRefrainDepth(["Carry the light home"]);
    expect(single.repeatedLines.familyCount).toBe(0);
    expect(single.burdenFrame.frame.isFrame).toBe(false);
    expect(single.shapes.matchedShapeIds).toEqual(["no-returning-line"]);

    const doubled = analyzeRefrainDepth([
      "Carry the light home",
      "Carry the light home",
    ]);
    expect(doubled.repeatedLines.families[0].gaps).toEqual([1]);
    expect(doubled.burdenFrame.frame).toMatchObject({
      isFrame: true, frameLineCount: 2,
    });
    // The frame shape needs a line standing between the ends.
    expect(doubled.shapes.matchedShapeIds).toEqual([
      "single-returning-line",
      "adjacent-repeat",
    ]);
  });

  it("caps keep counts exact", () => {
    const many = Array.from(
      { length: MAX_REFRAIN_LINES + 1 },
      (_, i) => `Line ${i} walking`,
    );
    const capped = analyzeRepeatedRefrainLines(many);
    expect(capped.writtenLineCount).toBe(MAX_REFRAIN_LINES);
    expect(capped.omittedWrittenLineCount).toBe(1);
    expect(capped.notes.join(" ")).toContain("left out of the readings");

    const families = analyzeRepeatedRefrainLines(
      Array.from({ length: 30 }, (_, i) => [
        `Refrain number${i} sings`,
        `Refrain number${i} sings`,
      ]).flat(),
    );
    expect(families.familyCount).toBe(30);
    expect(families.families).toHaveLength(24);
    expect(families.omittedFamilyCount).toBe(6);

    const pairing = analyzeRefrainVariation(
      Array.from(
        { length: 450 },
        (_, i) => `Carry the marker${i} through winter`,
      ),
    );
    expect(pairing.pairChecks).toBe(MAX_VARIANT_PAIR_CHECKS);
    expect(pairing.pairCheckLimitReached).toBe(true);
    expect(pairing.familyCount).toBe(1);
    expect(pairing.families[0].distinctWordingCount).toBe(450);
    expect(pairing.families[0].wordings).toHaveLength(24);
    expect(pairing.families[0].omittedWordingCount).toBe(426);
    expect(pairing.notes.join(" ")).toContain("pair checks");
  });
});

describe("catalog and no-grading gates", () => {
  it("features and shapes carry tradition, limits, provenance", () => {
    expect(REFRAIN_DEPTH_FEATURE_IDS).toEqual([
      "repeated-lines",
      "refrain-blocks",
      "incremental-variation",
      "placement-periodicity",
      "burden-and-frame",
      "named-shapes",
    ]);
    for (const feature of REFRAIN_DEPTH_FEATURES) {
      expect(feature.tradition.length).toBeGreaterThan(0);
      expect(feature.definition.length).toBeGreaterThan(0);
      expect(feature.detection.length).toBeGreaterThan(0);
      expect(feature.limits.length).toBeGreaterThan(0);
      expect(feature.example.length).toBeGreaterThan(0);
      expect(feature.provenance.licenseLane).toBe("original");
      expect(feature.provenance.version).toBe("refrain-depth-1");
      expect(getRefrainDepthFeature(feature.id)).toBe(feature);
    }
    expect(getRefrainDepthFeature("nope")).toBeNull();

    expect(REFRAIN_SHAPE_IDS).toHaveLength(11);
    for (const shape of REFRAIN_SHAPES) {
      expect(shape.tradition.length).toBeGreaterThan(0);
      expect(shape.definition.length).toBeGreaterThan(0);
      expect(shape.limits.length).toBeGreaterThan(0);
      expect(shape.provenance.licenseLane).toBe("original");
      expect(getRefrainShape(shape.id)).toBe(shape);
    }
    expect(getRefrainShape("villanelle")).toBeNull();
  });

  it("no error language and no grading keys anywhere", () => {
    const analysis = analyzeRefrainDepth(BALLAD);
    const copy = [
      ...analysis.summary,
      ...analysis.notes,
      ...analysis.assumptions,
      ...analysis.shapes.matches.map((match) => match.evidence),
      ...REFRAIN_DEPTH_FEATURES.flatMap((f) => [
        f.name, f.tradition, f.definition, f.detection, f.limits, f.example,
      ]),
      ...REFRAIN_SHAPES.flatMap((s) => [
        s.name, s.tradition, s.definition, s.limits,
      ]),
    ];
    for (const text of copy) {
      expect(errorLanguageIn(text), text).toBeNull();
    }
    const forbidden = new Set([
      "error", "severity", "score", "rank", "grade", "level",
      "correct", "fix",
    ]);
    const walk = (value: unknown): void => {
      if (Array.isArray(value)) {
        value.forEach(walk);
      } else if (value !== null && typeof value === "object") {
        for (const [key, entry] of Object.entries(value)) {
          expect(forbidden.has(key), key).toBe(false);
          walk(entry);
        }
      }
    };
    walk(analysis);
    walk(REFRAIN_DEPTH_FEATURES);
    walk(REFRAIN_SHAPES);
  });
});
