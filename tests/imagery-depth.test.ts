// Imagery depth analyzer tests (wave 16, lane 2).
// Fixtures are hand-computed: concrete words from the shared image
// lexicon, abstract words from the shared abstract list (a word on
// both lists counted in both), particular-detail candidates from
// observable shape, word-level recurrence, motion/stillness lists,
// and sensory breadth. The descriptive rule is asserted
// mechanically: no graded keys and no error language.
import { describe, expect, it } from "vitest";
import {
  DETAIL_CATEGORIES,
  DETAIL_CATEGORY_IDS,
  IMAGERY_DEPTH_FEATURES,
  KINETIC_WORDS,
  STILL_WORDS,
  analyzeConcreteness,
  analyzeImageRecurrence,
  analyzeImageryDensity,
  analyzeImageryDepth,
  analyzeKineticImagery,
  analyzeParticularity,
  analyzeSensoryBreadth,
  classifyImageryWord,
  getDetailCategory,
  getImageryDepthFeature,
  imageryWordBases,
  isDetailCategoryId,
  normalizeImageryWord,
  type ImageryDepthInput,
} from "../src/engine/imageryDepth";
import { FORBIDDEN_FLAG_KEYS, errorLanguageIn } from "../src/engine/gates";

// Hand-counted fixture (48 written words):
//  concrete: kitchen door | river carry road home | — | wood |
//            river | river river road            = 11
//  abstract: grief hope | home | waiting | — | wait | — = 5
//  detail:   blue | — | — | three blue Mara wooden | — | — = 5
//  kinetic:  — | carries | — | — | ran | —        = 2
//  still:    — | — | waiting | — | still sat waited | — = 4
const FIXTURE: ImageryDepthInput = {
  lines: [
    {
      text: "grief at the kitchen table, hope by the blue door",
      section: "Verse",
      voice: "A",
      stanzaIndex: 0,
    },
    { text: "the river carries the road home", section: "Verse", voice: "A" },
    { text: "and the waiting goes on and on", section: "Verse", voice: "A" },
    {
      text: "three blue bowls on Mara's wooden table",
      section: "Hook",
      voice: "B",
      stanzaIndex: 1,
    },
    {
      text: "she ran by the still river, then sat and waited",
      section: "Hook",
      voice: "B",
    },
    { text: "the river again, the river at the road", section: "Hook", voice: "B" },
  ],
};

describe("image density and distribution", () => {
  it("counts concrete words, density, and image-bearing lines", () => {
    const density = analyzeImageryDensity(FIXTURE);
    expect(density.writtenLineCount).toBe(6);
    expect(density.wordCount).toBe(48);
    expect(density.tokenCount).toBe(48);
    expect(density.concreteCount).toBe(11);
    expect(density.abstractCount).toBe(5);
    expect(density.detailCount).toBe(5);
    expect(density.concretePer100Words).toBeCloseTo((11 / 48) * 100);
    expect(density.concreteShareOfWords).toBeCloseTo(11 / 48);
    expect(density.imageBearingLineCount).toBe(5);
    expect(density.imageBearingShare).toBeCloseTo(5 / 6);
    expect(density.abstractBearingLineCount).toBe(4);
    expect(density.detailBearingLineCount).toBe(2);
    expect(density.openingLineIndex).toBe(0);
    expect(density.closingLineIndex).toBe(5);
    expect(density.openingHasConcrete).toBe(true);
    expect(density.closingHasConcrete).toBe(true);
  });

  it("profiles each line with its kind and concrete words in order", () => {
    const density = analyzeImageryDensity(FIXTURE);
    expect(density.lines.map((l) => l.kind)).toEqual([
      "mixed",
      "mixed",
      "abstract",
      "concrete",
      "mixed",
      "concrete",
    ]);
    expect(density.lines[1].concreteWords).toEqual([
      "river",
      "carry",
      "road",
      "home",
    ]);
    expect(density.lines[1].abstractWords).toEqual(["home"]);
    expect(density.lines[0].stanzaIndex).toBe(0);
    expect(density.lines[3].stanzaIndex).toBe(1);
    expect(density.lines[2].concretePer100Words).toBe(0);
    expect(density.lines[5].concretePer100Words).toBeCloseTo(37.5);
  });

  it("finds dense lines, clusters, and gaps", () => {
    const density = analyzeImageryDensity(FIXTURE);
    expect(density.denseLineIndices).toEqual([0, 1, 5]);
    expect(density.denseLineCount).toBe(3);
    expect(density.clusters).toEqual([
      {
        startLineIndex: 0,
        endLineIndex: 1,
        length: 2,
        lineIndices: [0, 1],
        concreteCount: 6,
      },
    ]);
    expect(density.gaps).toEqual([
      {
        startLineIndex: 2,
        endLineIndex: 2,
        length: 1,
        lineIndices: [2],
        touchesStart: false,
        touchesEnd: false,
      },
    ]);
    expect(density.longestGap?.length).toBe(1);
  });

  it("splits beginning, middle, and end over written lines", () => {
    const density = analyzeImageryDensity(FIXTURE);
    expect(
      density.thirds.map((t) => [
        t.part,
        t.writtenLineCount,
        t.wordCount,
        t.concreteCount,
        t.abstractCount,
        t.detailCount,
      ]),
    ).toEqual([
      ["beginning", 2, 16, 6, 3, 1],
      ["middle", 2, 14, 1, 1, 4],
      ["end", 2, 18, 4, 1, 0],
    ]);
    expect(density.thirds[0].concretePer100Words).toBeCloseTo(37.5);
    expect(density.thirds[1].imageBearingLineCount).toBe(1);
  });

  it("distributes imagery across sections and voices", () => {
    const density = analyzeImageryDensity(FIXTURE);
    expect(
      density.sections.map((s) => [
        s.label,
        s.writtenLineCount,
        s.wordCount,
        s.concreteCount,
        s.abstractCount,
        s.detailCount,
        s.kineticCount,
        s.stillCount,
      ]),
    ).toEqual([
      ["Verse", 3, 23, 6, 4, 1, 1, 1],
      ["Hook", 3, 25, 5, 1, 4, 1, 3],
    ]);
    expect(density.voices.map((v) => v.label)).toEqual(["A", "B"]);
    expect(density.sections[0].imageBearingShare).toBeCloseTo(2 / 3);
    expect(density.sections[1].imageBearingShare).toBe(1);
  });

  it("keeps unlabeled lines in a null group and skips blank lines", () => {
    const density = analyzeImageryDensity({
      lines: ["", "the river", { text: "grief and hope", section: "Hook" }, "  "],
    });
    expect(density.writtenLineCount).toBe(2);
    expect(density.lines.map((l) => l.lineIndex)).toEqual([1, 2]);
    expect(density.sections.map((s) => s.label)).toEqual([null, "Hook"]);
    expect(density.voices.map((v) => v.label)).toEqual([null]);
    // The blank lines neither extend nor break the gap on line 2.
    expect(density.gaps).toEqual([
      {
        startLineIndex: 2,
        endLineIndex: 2,
        length: 1,
        lineIndices: [2],
        touchesStart: false,
        touchesEnd: true,
      },
    ]);
    expect(density.openingLineIndex).toBe(1);
    expect(density.closingLineIndex).toBe(2);
  });

  it("reports a leading gap and no cluster for a single dense line", () => {
    const density = analyzeImageryDensity([
      "grief and hope and waiting",
      "only the waiting",
      "the river and the road",
    ]);
    expect(density.gaps[0]).toMatchObject({
      startLineIndex: 0,
      endLineIndex: 1,
      length: 2,
      touchesStart: true,
      touchesEnd: false,
    });
    expect(density.denseLineIndices).toEqual([2]);
    expect(density.clusters).toEqual([]);
    expect(density.openingHasConcrete).toBe(false);
    expect(density.closingHasConcrete).toBe(true);
  });

  it("accepts a text block and a bare line list", () => {
    const fromText = analyzeImageryDensity("the river\nthe road");
    const fromList = analyzeImageryDensity(["the river", "the road"]);
    expect(fromText.concreteCount).toBe(2);
    expect(fromList.concreteCount).toBe(2);
    expect(fromText.wordCount).toBe(fromList.wordCount);
  });
});

describe("concrete and abstract balance", () => {
  it("counts both-list words in both totals, openly", () => {
    const result = analyzeConcreteness(FIXTURE);
    expect(result.concreteCount).toBe(11);
    expect(result.abstractCount).toBe(5);
    expect(result.bothCount).toBe(1);
    expect(result.concreteOnlyCount).toBe(10);
    expect(result.abstractOnlyCount).toBe(4);
    expect(result.classifiedCount).toBe(15);
    expect(result.neitherCount).toBe(33);
    expect(result.concreteShareOfClassified).toBeCloseTo(11 / 15);
    expect(result.abstractShareOfClassified).toBeCloseTo(5 / 15);
    expect(result.concreteToAbstractRatio).toBeCloseTo(11 / 5);
    expect(result.bothWords).toEqual([{ word: "home", count: 1 }]);
    expect(result.distinctConcreteWordCount).toBe(7);
    expect(result.distinctAbstractWordCount).toBe(4);
    expect(result.abstractWords[0]).toEqual({ word: "wait", count: 2 });
    expect(result.concreteWords[0]).toEqual({ word: "river", count: 4 });
    expect(result.concreteWords[1]).toEqual({ word: "road", count: 2 });
    expect(result.lineKindCounts).toEqual({
      concrete: 2,
      abstract: 1,
      mixed: 3,
      neither: 0,
    });
  });

  it("reads grounding from the same and neighbouring written lines", () => {
    const result = analyzeConcreteness(FIXTURE);
    expect(
      result.abstractOccurrences.map((o) => [o.baseWord, o.grounding]),
    ).toEqual([
      ["grief", "both"],
      ["hope", "both"],
      ["home", "both"],
      ["wait", "adjacent-line"],
      ["wait", "both"],
    ]);
    expect(result.abstractOccurrences[2].alsoConcrete).toBe(true);
    expect(result.groundedAbstractCount).toBe(5);
    expect(result.ungroundedAbstractCount).toBe(0);
    expect(result.groundedShare).toBe(1);
    expect(result.neverGroundedAbstractWords).toEqual([]);
    expect(result.notes.join(" ")).toContain("both the concrete and abstract");
  });

  it("leaves distant abstractions ungrounded, without judging them", () => {
    const result = analyzeConcreteness([
      "grief and hope",
      "only waiting here",
      "the river",
    ]);
    expect(
      result.abstractOccurrences.map((o) => [o.baseWord, o.grounding]),
    ).toEqual([
      ["grief", "none"],
      ["hope", "none"],
      ["wait", "adjacent-line"],
    ]);
    expect(result.groundedShare).toBeCloseTo(1 / 3);
    expect(result.neverGroundedAbstractWords).toEqual(["grief", "hope"]);
  });

  it("a both-list word alone grounds itself in its own line", () => {
    const result = analyzeConcreteness(["home"]);
    expect(result.concreteCount).toBe(1);
    expect(result.abstractCount).toBe(1);
    expect(result.lineKindCounts.mixed).toBe(1);
    expect(result.abstractOccurrences[0]).toMatchObject({
      baseWord: "home",
      alsoConcrete: true,
      grounding: "same-line",
    });
  });

  it("ratio is null, never infinite, with no abstract word", () => {
    const result = analyzeConcreteness(["the river and the road"]);
    expect(result.abstractCount).toBe(0);
    expect(result.concreteToAbstractRatio).toBeNull();
    expect(JSON.stringify(result)).not.toMatch(/NaN|Infinity/);
  });
});

describe("particular detail", () => {
  it("counts detail categories, words, and co-occurrences", () => {
    const result = analyzeParticularity(FIXTURE);
    expect(result.detailCount).toBe(5);
    expect(result.categoryAssignmentCount).toBe(5);
    expect(result.detailsPer100Words).toBeCloseTo((5 / 48) * 100);
    expect(result.detailsPerConcreteWord).toBeCloseTo(5 / 11);
    expect(result.detailBearingLineCount).toBe(2);
    expect(result.detailBearingShare).toBeCloseTo(1 / 3);
    expect(result.multiDetailLineCount).toBe(1);
    expect(result.digitCount).toBe(0);
    expect(result.numberWordCount).toBe(1);
    expect(result.properNameCount).toBe(1);
    expect(result.distinctProperNames).toEqual(["mara"]);
    expect(
      result.categories.map((c) => [c.category, c.count, c.distinctWordCount]),
    ).toEqual([
      ["color", 2, 1],
      ["material", 1, 1],
      ["number", 1, 1],
      ["proper-name", 1, 1],
    ]);
    expect(result.mostFrequentCategories).toEqual(["color"]);
    expect(result.cooccurrences.map((c) => c.categories)).toEqual([
      ["color", "material"],
      ["color", "number"],
      ["color", "proper-name"],
      ["material", "number"],
      ["material", "proper-name"],
      ["number", "proper-name"],
    ]);
    expect(result.cooccurrences.every((c) => c.lineIndices.length === 1)).toBe(
      true,
    );
    expect(
      result.occurrences.map((o) => [o.baseWord, o.categories]),
    ).toEqual([
      ["blue", ["color"]],
      ["three", ["number"]],
      ["blue", ["color"]],
      ["mara", ["proper-name"]],
      ["wood", ["material"]],
    ]);
  });

  it("counts digits as numbers and keeps them out of the word count", () => {
    const result = analyzeParticularity(["42 cups and 3.5 miles"]);
    expect(result.wordCount).toBe(3);
    expect(result.digitCount).toBe(2);
    // 42, cup (a measurement word), 3.5, and mile.
    expect(result.detailCount).toBe(4);
    expect(
      result.occurrences.map((o) => [o.baseWord, o.categories, o.isDigit]),
    ).toEqual([
      ["42", ["number"], true],
      ["cup", ["measurement"], false],
      ["3.5", ["number"], true],
      ["mile", ["measurement"], false],
    ]);
    expect(result.occurrences.map((o) => o.word)).toEqual([
      "42",
      "cups",
      "3.5",
      "miles",
    ]);
    const density = analyzeImageryDensity(["42 cups and 3.5 miles"]);
    expect(density.tokenCount).toBe(5);
    expect(density.wordCount).toBe(3);
    expect(density.concreteCount).toBe(1); // mile, from the road field
  });

  it("a token can carry two detail categories", () => {
    const result = analyzeParticularity(["the golden second bell"]);
    // golden: color + material; second: number + measurement.
    expect(result.detailCount).toBe(2);
    expect(result.categoryAssignmentCount).toBe(4);
    expect(
      result.occurrences.map((o) => [o.baseWord, o.categories]),
    ).toEqual([
      ["gold", ["color", "material"]],
      ["second", ["number", "measurement"]],
    ]);
  });

  it("proper-name candidates need mid-line capitalization", () => {
    const result = analyzeParticularity([
      "Mara left early. June stayed home",
      "we saw Mara and JUNE and I",
    ]);
    // Line-opening Mara and sentence-opening June are not candidates;
    // all-capitals JUNE and the pronoun I are not either.
    expect(result.properNameCount).toBe(1);
    expect(result.distinctProperNames).toEqual(["mara"]);
    expect(result.occurrences[0]).toMatchObject({ lineIndex: 1, word: "Mara" });
  });

  it("details per concrete word is null with no concrete word", () => {
    const result = analyzeParticularity(["three blue wishes"]);
    expect(result.detailCount).toBe(2);
    expect(result.detailsPerConcreteWord).toBeNull();
    expect(JSON.stringify(result)).not.toMatch(/NaN|Infinity/);
  });
});

describe("image recurrence", () => {
  it("counts returning and single-use image words", () => {
    const result = analyzeImageRecurrence(FIXTURE);
    expect(result.concreteCount).toBe(11);
    expect(result.distinctWordCount).toBe(7);
    expect(result.distinctShare).toBeCloseTo(7 / 11);
    expect(result.repeatedWordCount).toBe(2);
    expect(result.singleUseWordCount).toBe(5);
    expect(result.singleUseWords).toEqual([
      "carry",
      "door",
      "home",
      "kitchen",
      "wood",
    ]);
    expect(result.singleUseShareOfDistinct).toBeCloseTo(5 / 7);
    expect(result.repeatedTokenCount).toBe(6);
    expect(result.repeatedTokenShare).toBeCloseTo(6 / 11);
    expect(result.mostFrequentWords).toEqual(["river"]);
  });

  it("measures absences and returns in written lines", () => {
    const result = analyzeImageRecurrence(FIXTURE);
    expect(result.recurringWords).toEqual([
      {
        word: "river",
        count: 4,
        domains: ["water"],
        lineIndices: [1, 4, 5],
        firstLineIndex: 1,
        lastLineIndex: 5,
        longestAbsence: 2,
        returnCount: 1,
      },
      {
        word: "road",
        count: 2,
        domains: ["road-and-journey"],
        lineIndices: [1, 5],
        firstLineIndex: 1,
        lastLineIndex: 5,
        longestAbsence: 3,
        returnCount: 1,
      },
    ]);
  });

  it("tracks where new image words are introduced", () => {
    const result = analyzeImageRecurrence(FIXTURE);
    expect(
      result.introductions.map((l) => [
        l.lineIndex,
        l.newWords,
        l.cumulativeDistinctCount,
      ]),
    ).toEqual([
      [0, ["kitchen", "door"], 2],
      [1, ["river", "carry", "road", "home"], 6],
      [2, [], 6],
      [3, ["wood"], 7],
      [4, [], 7],
      [5, [], 7],
    ]);
    expect(result.linesIntroducingNewWords).toBe(3);
  });

  it("adjacent appearances are not returns", () => {
    const result = analyzeImageRecurrence([
      "the river",
      "the river again",
      "grief and hope",
      "the river home",
    ]);
    const river = result.recurringWords.find((w) => w.word === "river");
    expect(river?.count).toBe(3);
    expect(river?.longestAbsence).toBe(1);
    expect(river?.returnCount).toBe(0);
  });
});

describe("kinetic and still imagery", () => {
  it("counts motion and stillness words and line kinds", () => {
    const result = analyzeKineticImagery(FIXTURE);
    expect(result.kineticCount).toBe(2);
    expect(result.stillCount).toBe(4);
    expect(result.bothCount).toBe(0);
    expect(result.kineticShareOfMarked).toBeCloseTo(1 / 3);
    expect(result.kineticPer100Words).toBeCloseTo((2 / 48) * 100);
    expect(result.stillPer100Words).toBeCloseTo((4 / 48) * 100);
    expect(result.kineticWords).toEqual([
      { word: "carry", count: 1 },
      { word: "run", count: 1 },
    ]);
    expect(result.stillWords).toEqual([
      { word: "wait", count: 2 },
      { word: "sit", count: 1 },
      { word: "still", count: 1 },
    ]);
    expect(result.distinctKineticWordCount).toBe(2);
    expect(result.distinctStillWordCount).toBe(3);
    expect(result.lineKindCounts).toEqual({
      kinetic: 1,
      still: 1,
      both: 1,
      neither: 3,
    });
    expect(result.kineticLineIndices).toEqual([1]);
    expect(result.stillLineIndices).toEqual([2]);
    expect(result.bothLineIndices).toEqual([4]);
  });

  it("folds irregular past forms back to their base", () => {
    const result = analyzeKineticImagery([
      "she ran, fell, and shook",
      "he sat and stood still",
    ]);
    expect(result.kineticWords).toEqual([
      { word: "fall", count: 1 },
      { word: "run", count: 1 },
      { word: "shake", count: 1 },
    ]);
    expect(result.stillWords).toEqual([
      { word: "sit", count: 1 },
      { word: "stand", count: 1 },
      { word: "still", count: 1 },
    ]);
  });

  it("a writer-added word on both lists counts in both", () => {
    const result = analyzeKineticImagery({
      lines: ["run"],
      additionalStillWords: ["run"],
    });
    expect(result.kineticCount).toBe(1);
    expect(result.stillCount).toBe(1);
    expect(result.bothCount).toBe(1);
    expect(result.lineKindCounts.both).toBe(1);
  });
});

describe("sensory breadth", () => {
  it("distributes lines by distinct-channel count", () => {
    const result = analyzeSensoryBreadth(FIXTURE);
    // blue twice (sight) and ran, read as run (motion).
    expect(result.sensoryWordCount).toBe(3);
    expect(result.channelAssignmentCount).toBe(3);
    expect(result.channels).toEqual([
      {
        channel: "sight",
        name: "Sight",
        count: 2,
        share: 2 / 3,
        lineCount: 2,
      },
      {
        channel: "motion",
        name: "Motion",
        count: 1,
        share: 1 / 3,
        lineCount: 1,
      },
    ]);
    expect(result.mostFrequentChannels).toEqual(["sight"]);
    expect(result.breadthDistribution).toEqual([3, 3, 0, 0, 0, 0, 0, 0, 0]);
    expect(result.noChannelLineCount).toBe(3);
    expect(result.singleChannelLineCount).toBe(3);
    expect(result.multiChannelLineCount).toBe(0);
    expect(result.maxBreadth).toBe(1);
    expect(result.meanBreadth).toBeCloseTo(3 / 6);
  });

  it("a line can carry several channels at once", () => {
    const result = analyzeSensoryBreadth([
      "a loud red bell in the cold sweet air",
    ]);
    // loud=sound, red=sight, bell=sound, cold=temperature,
    // sweet=taste+smell.
    expect(result.sensoryWordCount).toBe(5);
    expect(result.channelAssignmentCount).toBe(6);
    expect(result.lines[0].channels).toEqual([
      "sight",
      "sound",
      "taste",
      "smell",
      "temperature",
    ]);
    expect(result.lines[0].breadth).toBe(5);
    expect(result.maxBreadth).toBe(5);
    expect(result.multiChannelLineCount).toBe(1);
    expect(result.mostFrequentChannels).toEqual(["sound"]);
    expect(result.channels.map((c) => [c.channel, c.count])).toEqual([
      ["sound", 2],
      ["sight", 1],
      ["taste", 1],
      ["smell", 1],
      ["temperature", 1],
    ]);
  });
});

describe("word classification and lexicon options", () => {
  it("classifies single words across every lexicon", () => {
    expect(classifyImageryWord("rivers")).toMatchObject({
      baseWord: "river",
      concrete: true,
      abstract: false,
      domains: ["water"],
    });
    expect(classifyImageryWord("grief")).toMatchObject({
      concrete: false,
      abstract: true,
    });
    expect(classifyImageryWord("home")).toMatchObject({
      concrete: true,
      abstract: true,
    });
    expect(classifyImageryWord("wooden")).toMatchObject({
      baseWord: "wood",
      detailCategories: ["material"],
    });
    expect(classifyImageryWord("ran")).toMatchObject({
      baseWord: "run",
      kinetic: true,
      still: false,
    });
    expect(classifyImageryWord("still")).toMatchObject({
      kinetic: false,
      still: true,
    });
    expect(classifyImageryWord("42")).toMatchObject({
      detailCategories: ["number"],
      concrete: false,
    });
    expect(classifyImageryWord("zzzqq")).toMatchObject({
      baseWord: "zzzqq",
      concrete: false,
      abstract: false,
      detailCategories: [],
      sensoryChannels: [],
    });
    // Proper-name reading needs a line, so it never appears here.
    expect(classifyImageryWord("Mara").detailCategories).toEqual([]);
  });

  it("normalizes words and folds inflections to bases", () => {
    expect(normalizeImageryWord("  River's ")).toBe("river");
    expect(imageryWordBases("rivers")).toContain("river");
    expect(imageryWordBases("ran")[1]).toBe("run");
    expect(imageryWordBases("")).toEqual([]);
  });

  it("writer-added words join the reading; excluded words leave it", () => {
    const added = analyzeImageryDepth({
      lines: ["the undertow took the ledger"],
      additionalConcreteWords: ["undertow", "ledger"],
      additionalAbstractWords: ["ledger"],
      additionalDetailWords: { color: ["ledger"] },
      additionalKineticWords: ["undertow"],
    });
    expect(added.density.concreteCount).toBe(2);
    expect(added.concreteness.bothWords).toEqual([
      { word: "ledger", count: 1 },
    ]);
    expect(added.particularity.categories.map((c) => c.category)).toEqual([
      "color",
    ]);
    expect(added.kinetic.kineticCount).toBe(1);

    const excluded = analyzeImageryDepth({
      lines: ["the river and the road"],
      excludedWords: ["river"],
    });
    expect(excluded.density.concreteCount).toBe(1);
    expect(excluded.notes.join(" ")).toContain("excluded");
    expect(classifyImageryWord("river", { excludedWords: ["river"] }).concrete)
      .toBe(false);
  });

  it("unknown categories and multi-word entries are noted, not fatal", () => {
    const analysis = analyzeImageryDepth({
      lines: ["the river"],
      additionalConcreteWords: ["two words"],
      additionalDetailWords: {
        // Runtime callers can pass keys the type does not allow.
        flavor: ["umami"],
      } as ImageryDepthInput["additionalDetailWords"],
    });
    expect(analysis.density.concreteCount).toBe(1);
    expect(analysis.notes.join(" ")).toContain("unknown category");
    expect(analysis.notes.join(" ")).toContain("contains a space");
  });
});

describe("combined analysis", () => {
  it("summarizes descriptively and carries assumptions", () => {
    const analysis = analyzeImageryDepth(FIXTURE);
    expect(analysis.version).toBe("imagery-depth-1");
    expect(analysis.summary[0]).toContain("6 written lines");
    expect(analysis.summary[0]).toContain("11 concrete words");
    expect(analysis.summary.join("\n")).toContain("“river” returns most often");
    expect(analysis.assumptions.length).toBeGreaterThan(0);
    expect(analysis.density.concreteCount).toBe(
      analysis.concreteness.concreteCount,
    );
    expect(analysis.recurrence.concreteCount).toBe(11);
  });

  it("empty and blank input read as empty, with no NaN anywhere", () => {
    for (const input of ["", [], ["", "   "], { lines: [] }]) {
      const analysis = analyzeImageryDepth(input as ImageryDepthInput);
      expect(analysis.density.writtenLineCount).toBe(0);
      expect(analysis.density.longestGap).toBeNull();
      expect(analysis.density.openingLineIndex).toBeNull();
      expect(analysis.concreteness.concreteToAbstractRatio).toBeNull();
      expect(analysis.particularity.detailsPerConcreteWord).toBeNull();
      expect(analysis.sensoryBreadth.breadthDistribution).toEqual([
        0, 0, 0, 0, 0, 0, 0, 0, 0,
      ]);
      expect(analysis.summary[0]).toContain("No written lines yet");
      expect(JSON.stringify(analysis)).not.toMatch(/NaN|Infinity/);
    }
  });

  it("a draft with no known image word says so as a lexicon limit", () => {
    const analysis = analyzeImageryDepth(["zzzqq vvvxx"]);
    expect(analysis.density.concreteCount).toBe(0);
    expect(analysis.notes.join(" ")).toContain("limit of the lexicon");
  });

  it("is deterministic and does not mutate its input", () => {
    const input: ImageryDepthInput = {
      lines: [{ text: "the river home", section: "Verse" }],
      additionalConcreteWords: ["undertow"],
    };
    const snapshot = JSON.stringify(input);
    const first = analyzeImageryDepth(input);
    const second = analyzeImageryDepth(input);
    expect(second).toEqual(first);
    expect(JSON.stringify(input)).toBe(snapshot);
  });

  it("scales to a long draft with stable counts", () => {
    const lines = Array.from({ length: 2000 }, (_, i) =>
      i % 2 === 0 ? "the river" : "grief and hope",
    );
    const analysis = analyzeImageryDepth({ lines });
    expect(analysis.density.concreteCount).toBe(1000);
    expect(analysis.concreteness.abstractCount).toBe(2000);
    expect(analysis.density.gaps).toHaveLength(1000);
    expect(analysis.density.gaps.every((g) => g.length === 1)).toBe(true);
    expect(analysis.density.clusters).toEqual([]);
    expect(analysis.recurrence.recurringWords[0]).toMatchObject({
      word: "river",
      count: 1000,
      longestAbsence: 1,
      returnCount: 0,
    });
    expect(JSON.stringify(analysis)).not.toMatch(/NaN|Infinity/);
  });

  it("no graded keys and no error language in the output", () => {
    const analysis = analyzeImageryDepth(FIXTURE);
    const keys: string[] = [];
    const strings: string[] = [];
    const walk = (value: unknown) => {
      if (typeof value === "string") strings.push(value);
      else if (Array.isArray(value)) value.forEach(walk);
      else if (value && typeof value === "object") {
        for (const [key, entry] of Object.entries(value)) {
          keys.push(key);
          walk(entry);
        }
      }
    };
    walk(analysis);
    walk(IMAGERY_DEPTH_FEATURES);
    walk(DETAIL_CATEGORIES);
    for (const forbidden of FORBIDDEN_FLAG_KEYS) {
      expect(keys).not.toContain(forbidden);
    }
    for (const text of strings) {
      expect(errorLanguageIn(text)).toBeNull();
    }
    // No evaluative framing in the summary copy either.
    expect(analysis.summary.join("\n")).not.toMatch(
      /\b(weak|poor|strong|vivid|powerful|should|must|better|worse)\b/i,
    );
  });

  it("feature and detail catalogs name traditions, detection, and limits", () => {
    expect(IMAGERY_DEPTH_FEATURES.map((f) => f.id)).toEqual([
      "image-density-distribution",
      "concrete-abstract-balance",
      "particular-detail",
      "image-recurrence",
      "kinetic-and-still",
      "sensory-breadth",
    ]);
    for (const info of IMAGERY_DEPTH_FEATURES) {
      expect(info.tradition.length).toBeGreaterThan(0);
      expect(info.definition.length).toBeGreaterThan(10);
      expect(info.detection.length).toBeGreaterThan(10);
      expect(info.limits.length).toBeGreaterThan(10);
      expect(info.example.length).toBeGreaterThan(0);
      expect(info.provenance.licenseLane).toBe("original");
      expect(info.provenance.version).toBe("imagery-depth-1");
      expect(getImageryDepthFeature(info.id)).toBe(info);
    }
    expect(getImageryDepthFeature("nope")).toBeNull();

    expect(DETAIL_CATEGORY_IDS).toEqual([
      "color",
      "material",
      "scale-and-shape",
      "number",
      "measurement",
      "proper-name",
    ]);
    for (const category of DETAIL_CATEGORIES) {
      expect(category.description.length).toBeGreaterThan(10);
      expect(category.provenance.licenseLane).toBe("original");
      expect(getDetailCategory(category.id)).toBe(category);
      expect(isDetailCategoryId(category.id)).toBe(true);
      // No duplicate entries inside a category list.
      expect(new Set(category.words).size).toBe(category.words.length);
    }
    expect(getDetailCategory("nope")).toBeNull();
    expect(isDetailCategoryId("nope")).toBe(false);
    expect(new Set(KINETIC_WORDS).size).toBe(KINETIC_WORDS.length);
    expect(new Set(STILL_WORDS).size).toBe(STILL_WORDS.length);
  });
});
