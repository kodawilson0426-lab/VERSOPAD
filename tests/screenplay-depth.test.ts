// Tests for src/screenplay/depth.ts (wave 7 / lane 3): detailed scene
// headings, character dialogue stats, descriptive act structure, and
// page-estimate refinement.
import { describe, expect, it } from "vitest";
import { parseFountain } from "../src/screenplay/fountain";
import type { ScreenplayElement } from "../src/screenplay/fountain";
import {
  actStructure,
  characterDialogueStats,
  formatEighths,
  parseActLabel,
  parseSceneHeadingDetailed,
  refineElementPageEstimate,
  refinePageEstimate,
  sceneHeadingBreakdown,
  screenplayDepthReport,
} from "../src/screenplay/depth";

describe("parseSceneHeadingDetailed", () => {
  it("parses the standard heading and scene number", () => {
    const heading = parseSceneHeadingDetailed("INT. MASTER BEDROOM - NIGHT #12A#");
    expect(heading).toMatchObject({
      interiorExterior: "INT",
      prefix: "INT.",
      location: "MASTER BEDROOM",
      sublocation: null,
      timeOfDay: "NIGHT",
      timeCategory: "night",
      dayNight: "NIGHT",
      sceneNumber: "12A",
      canonical: "INT. MASTER BEDROOM - NIGHT #12A#",
      observations: [],
    });
  });

  it("splits sublocation, INT/EXT, and relative time with qualifiers", () => {
    expect(parseSceneHeadingDetailed("INT./EXT. CAR - MOVING - DAY"))
      .toMatchObject({
        interiorExterior: "INT/EXT",
        prefix: "INT./EXT.",
        location: "CAR",
        sublocation: "MOVING",
        timeOfDay: "DAY",
        dayNight: "DAY",
      });
    const flashback = parseSceneHeadingDetailed(
      "EXT. HOUSE - KITCHEN - LATER THAT NIGHT - FLASHBACK");
    expect(flashback).toMatchObject({
      location: "HOUSE",
      sublocation: "KITCHEN",
      timeOfDay: "LATER THAT NIGHT",
      timeCategory: "relative",
      dayNight: "NIGHT",
      qualifiers: ["FLASHBACK"],
      canonical: "EXT. HOUSE - KITCHEN - LATER THAT NIGHT - FLASHBACK",
    });
    expect(parseSceneHeadingDetailed("I/E. TRAIN - CONTINUOUS"))
      .toMatchObject({
        interiorExterior: "INT/EXT",
        timeCategory: "relative",
        dayNight: null,
      });
  });

  it("handles leading qualifiers, years, parentheticals, clock times", () => {
    expect(parseSceneHeadingDetailed("FLASHBACK - INT. SCHOOL - DAY - 1998"))
      .toMatchObject({
        interiorExterior: "INT",
        location: "SCHOOL",
        qualifiers: ["FLASHBACK"],
        year: "1998",
        canonical: "INT. SCHOOL - DAY - FLASHBACK - 1998",
      });
    expect(parseSceneHeadingDetailed("INT. CAR (MOVING) - 3:00 AM"))
      .toMatchObject({
        location: "CAR",
        parentheticals: ["MOVING"],
        timeOfDay: "3:00 AM",
        timeCategory: "night",
        dayNight: "NIGHT",
        canonical: "INT. CAR (MOVING) - 3:00 AM",
      });
    expect(parseSceneHeadingDetailed("EST. CITY SKYLINE - DUSK"))
      .toMatchObject({
        interiorExterior: "EST",
        timeCategory: "twilight",
        dayNight: "NIGHT",
      });
  });

  it("reports observations instead of failing on nonstandard headings", () => {
    const forced = parseSceneHeadingDetailed("A ROOFTOP SOMEWHERE");
    expect(forced.interiorExterior).toBeNull();
    expect(forced.location).toBe("A ROOFTOP SOMEWHERE");
    expect(forced.observations.map((o) => o.code))
      .toEqual(["missing-prefix", "missing-time"]);

    const lower = parseSceneHeadingDetailed("int. kitchen - morning");
    expect(lower.observations.map((o) => o.code)).toEqual(["not-uppercase"]);
    expect(lower.canonical).toBe("INT. KITCHEN - MORNING");
    expect(lower.dayNight).toBe("DAY");

    // An unrecognised final segment reads as sublocation, not time.
    const noTime = parseSceneHeadingDetailed("INT. HOUSE - BEDROOM");
    expect(noTime).toMatchObject({ sublocation: "BEDROOM", timeOfDay: null });
    expect(noTime.observations.map((o) => o.code)).toEqual(["missing-time"]);

    expect(parseSceneHeadingDetailed("INT.").observations.map((o) => o.code))
      .toEqual(["missing-location"]);
    expect(parseSceneHeadingDetailed("").observations.map((o) => o.code))
      .toEqual(["empty-heading"]);
  });

  it("takes the scene number from options, text suffix wins", () => {
    expect(parseSceneHeadingDetailed("INT. ROOM - DAY", { sceneNumber: "2A" }))
      .toMatchObject({ sceneNumber: "2A", canonical: "INT. ROOM - DAY #2A#" });
    expect(parseSceneHeadingDetailed("INT. ROOM - DAY #3#", { sceneNumber: "2A" })
      .sceneNumber).toBe("3");
  });
});

describe("sceneHeadingBreakdown", () => {
  it("tallies interiors, times, locations, and gaps", () => {
    const script = parseFountain([
      "INT. HOUSE - KITCHEN - NIGHT",
      "",
      "Beat.",
      "",
      "EXT. HOUSE - PORCH - DAY",
      "",
      "Beat.",
      "",
      "INT. OFFICE",
      "",
      "Beat.",
      "",
    ].join("\n"));
    const breakdown = sceneHeadingBreakdown(script);
    expect(breakdown.totalScenes).toBe(3);
    expect(breakdown.headings.map((h) => h.sceneIndex)).toEqual([1, 2, 3]);
    expect(breakdown.byInteriorExterior).toEqual([
      { value: "INT", count: 2, share: 0.6667 },
      { value: "EXT", count: 1, share: 0.3333 },
    ]);
    expect(breakdown.byDayNight.map((e) => [e.value, e.count])).toEqual([
      ["DAY", 1], ["NIGHT", 1], ["UNSPECIFIED", 1],
    ]);
    expect(breakdown.locations[0]).toMatchObject({
      location: "HOUSE", count: 2, sceneIndexes: [1, 2],
      interiorExterior: ["INT", "EXT"], timesOfDay: ["NIGHT", "DAY"],
    });
    expect(breakdown.uniqueLocations).toBe(2);
    expect(breakdown.scenesMissingTime).toEqual([3]);
    expect(breakdown.scenesMissingPrefix).toEqual([]);
    expect(sceneHeadingBreakdown(parseFountain("")).totalScenes).toBe(0);
  });
});

const DIALOGUE_SCRIPT = `INT. KITCHEN - NIGHT

JANE
(whispering)
I write all day. Every day!
Wait...

MOTHER (O.S.)
Jane? Are you awake--

JANE (V.O.)
~Push and push~

Action line here.

EXT. PORCH - DAWN

MOTHER
Up.

JANE
Still writing.
`;

describe("characterDialogueStats", () => {
  it("measures speeches, words, shares, and shape per character", () => {
    const report = characterDialogueStats(parseFountain(DIALOGUE_SCRIPT));
    const jane = report.characters.find((c) => c.name === "JANE")!;
    expect(jane).toMatchObject({
      cues: 3,
      speeches: 3,
      emptyCues: 0,
      dialogueBlocks: 2,
      lyricsBlocks: 1,
      dialogueWords: 9,
      lyricsWords: 3,
      spokenWords: 12,
      parentheticalCount: 1,
      shareOfSpokenWords: 0.7059,
      averageWordsPerSpeech: 4,
      medianSpeechWords: 3,
      longestSpeechWords: 7,
      shortestSpeechWords: 2,
      sentenceCount: 5,
      averageSentenceWords: 2.4,
      exclamationCount: 1,
      trailingOffCount: 1,
      uniqueWords: 10,
      vocabularyRatio: 0.8333,
      voiceOverCues: 1,
      offScreenCues: 0,
      scenes: [1, 2],
      firstScene: 1,
      lastScene: 2,
    });
    const mother = report.characters.find((c) => c.name === "MOTHER")!;
    expect(mother).toMatchObject({
      cues: 2,
      spokenWords: 5,
      shareOfSpokenWords: 0.2941,
      averageWordsPerSpeech: 2.5,
      medianSpeechWords: 2.5,
      questionCount: 1,
      interruptedCount: 1,
      offScreenCues: 1,
    });
    expect(report.characters[0].name).toBe("JANE");
    expect(report.totals).toMatchObject({
      speakers: 2,
      cues: 5,
      speeches: 5,
      spokenWords: 17,
      actionWords: 3,
      dialogueShareOfWords: 0.85,
      topSpeakerShare: 0.7059,
      concentrationIndex: 0.5848,
      medianWordsPerSpeaker: 8.5,
    });
    expect(report.coAppearances).toEqual([
      { characters: ["JANE", "MOTHER"], scenes: [1, 2], count: 2 },
    ]);
    expect(report.turnTransitions).toEqual([
      { from: "JANE", to: "MOTHER", count: 2 },
      { from: "MOTHER", to: "JANE", count: 2 },
    ]);
  });

  it("honours the monologue threshold and groups names case-insensitively", () => {
    const report = characterDialogueStats(
      parseFountain(DIALOGUE_SCRIPT), { monologueWordThreshold: 5 });
    expect(report.characters.find((c) => c.name === "JANE")!.monologueCount)
      .toBe(1);
    const grouped = characterDialogueStats(
      parseFountain("@Jane\nHello.\n\nJANE\nAgain.\n"));
    expect(grouped.characters).toHaveLength(1);
    expect(grouped.characters[0]).toMatchObject({
      name: "Jane", cues: 2, spokenWords: 2, firstScene: null,
    });
  });

  it("counts orphans and empty cues; inline notes are not spoken", () => {
    const elements: ScreenplayElement[] = [
      { type: "dialogue", text: "Hello [[secret words here]] world." },
      { type: "character", text: "JANE" },
      { type: "action", text: "She waits." },
    ];
    const report = characterDialogueStats({ titlePage: [], elements });
    expect(report.totals.orphanSpokenBlocks).toBe(1);
    expect(report.totals.orphanSpokenWords).toBe(2);
    expect(report.characters[0]).toMatchObject({
      name: "JANE", cues: 1, speeches: 0, emptyCues: 1,
      averageWordsPerSpeech: null, longestSpeechWords: null,
    });
    expect(characterDialogueStats(parseFountain("")).totals)
      .toMatchObject({ speakers: 0, spokenWords: 0, concentrationIndex: 0 });
  });
});

describe("act structure (descriptive)", () => {
  it("parses act labels: digits, words, roman, subtitles", () => {
    expect(parseActLabel("Act II - The Turn")).toEqual({
      label: "Act II - The Turn", numeral: "II", number: 2,
      subtitle: "The Turn",
    });
    expect(parseActLabel("ACT 3: Climax").number).toBe(3);
    expect(parseActLabel("Act Twelve").number).toBe(12);
    expect(parseActLabel("Act - Cold Open")).toMatchObject({
      number: null, subtitle: "Cold Open",
    });
    expect(parseActLabel("Sequence One").number).toBeNull();
  });

  it("describes preamble and acts as measured", () => {
    const script = parseFountain(`FADE IN:

# Act One

INT. BEDROOM - NIGHT

JANE
Hello.

## Sequence A

EXT. PORCH - DAWN

MOTHER
Up.

# Act Two - The Turn

INT. KITCHEN - MORNING

MOTHER
Sit.

JANE
Writing.
`);
    const report = actStructure(script);
    expect(report.hasActSections).toBe(true);
    expect(report.actCount).toBe(2);
    expect(report.totalScenes).toBe(3);
    expect(report.segments.map((s) => s.kind))
      .toEqual(["preamble", "act", "act"]);
    const [preamble, actOne, actTwo] = report.segments;
    expect(preamble.sceneIndexes).toEqual([]);
    expect(preamble.estimatedPages).toBeGreaterThan(0);
    expect(actOne).toMatchObject({
      index: 1, actNumber: 1, sceneIndexes: [1, 2], sceneCount: 2,
      interiorScenes: 1, exteriorScenes: 1, dayScenes: 1, nightScenes: 1,
      newCharacters: ["JANE", "MOTHER"],
    });
    expect(actOne.locations.map((l) => l.value).sort())
      .toEqual(["BEDROOM", "PORCH"]);
    expect(actOne.sections).toEqual([
      { label: "Sequence A", depth: 2, elementIndex: expect.any(Number) },
    ]);
    expect(actTwo).toMatchObject({
      index: 2, actNumber: 2, subtitle: "The Turn",
      sceneIndexes: [3], newCharacters: [], dayScenes: 1,
    });
    // Positions are descriptive fractions of the whole, ending at 1.
    expect(actOne.startFraction).toBeGreaterThan(0);
    expect(actTwo.endFraction).toBe(1);
    expect(actOne.startFraction).toBeLessThan(actTwo.startFraction);
    const shareSum = report.segments
      .reduce((sum, s) => sum + s.shareOfPages, 0);
    expect(Math.abs(shareSum - 1)).toBeLessThan(0.2);
    expect(report.sceneLengthPages.count).toBe(3);
    expect(report.longestSegmentLabel).not.toBeNull();
  });

  it("falls back to one whole-script segment without act sections", () => {
    const report = actStructure(
      parseFountain("INT. ROOM - DAY\n\nJANE\nHello.\n"));
    expect(report.hasActSections).toBe(false);
    expect(report.actCount).toBe(0);
    expect(report.segments).toHaveLength(1);
    expect(report.segments[0]).toMatchObject({
      kind: "whole", label: "Whole script", sceneCount: 1,
      newCharacters: ["JANE"], startFraction: 0, endFraction: 1,
    });
    const empty = actStructure(parseFountain(""));
    expect(empty.segments[0].estimatedPages).toBe(0);
    expect(empty.sceneLengthPages).toMatchObject({ count: 0, mean: null });
  });
});

describe("refinePageEstimate", () => {
  it("formats eighths reduced", () => {
    expect(formatEighths(0)).toBe("0");
    expect(formatEighths(0.125)).toBe("1/8");
    expect(formatEighths(0.5)).toBe("1/2");
    expect(formatEighths(1.375)).toBe("1 3/8");
    expect(formatEighths(2.25)).toBe("2 1/4");
    expect(formatEighths(-1)).toBe("0");
    expect(formatEighths(Number.NaN)).toBe("0");
  });

  it("adds range, breakdown, density, and notes around the base estimate", () => {
    const script = parseFountain(
      "Title: Test\nAuthor: Jane\n\nINT. ROOM - DAY\n\nBeat.\n");
    const result = refinePageEstimate(script);
    expect(result.isEstimate).toBe(true);
    expect(result.estimatedPages).toBe(0.125);
    expect(result.pageCount).toBe(1);
    expect(result.hasTitlePage).toBe(true);
    expect(result.totalPagesIncludingTitlePage).toBe(1.125);
    expect(result.range).toMatchObject({
      lowPages: 0.125, highPages: 0.125,
      lowLinesPerPage: 52, highLinesPerPage: 58,
    });
    expect(result.label).toContain("Estimated 1/8 pages");
    expect(result.label).toContain("range 1/8-1/8");
    expect(result.label).toContain("+ unnumbered title page");
    // Standalone lines exclude the blank separator the pagination charges.
    expect(result.standaloneFormattedLines).toBe(2);
    expect(result.totalFormattedLines).toBe(3);
    expect(result.breakdown.map((e) => [e.type, e.count, e.formattedLines, e.words]))
      .toEqual([
        ["action", 1, 1, 1],
        ["scene_heading", 1, 1, 3],
      ]);
    expect(result.density).toMatchObject({
      printedWords: 4, wordsPerPage: 32, scenesPerPage: 8,
      speechesPerPage: 0,
    });
    expect(result.runtime.pageRuleMinutes).toBe(0.125);
    expect(result.runtime.dialogueSpeechMinutes).toBe(0);
    expect(result.runtime.nonDialogueMinutes).toBe(0.03);
    expect(result.notes.join(" ")).toContain("unnumbered");
    expect(result.assumptions.length).toBeGreaterThanOrEqual(3);
  });

  it("sensitivity range widens on a long script", () => {
    const elements: ScreenplayElement[] = [{
      type: "action",
      text: Array.from({ length: 550 }, () => "x").join("\n"),
    }];
    const result = refineElementPageEstimate(elements);
    expect(result.estimatedPages).toBe(10);
    expect(result.range.lowPages).toBe(9.5); // at 58 lines/page
    expect(result.range.highPages).toBe(10.625); // at 52 lines/page
    expect(result.range.lowRuntimeMinutes).toBe(9.5);
    expect(result.lastPageFill).toBe(1);
    expect(result.averagePageFill).toBe(1);
    // Options clamp instead of producing nonsense.
    const clamped = refineElementPageEstimate(elements, {
      sensitivityLinesPerPage: 99, dialogueWordsPerMinute: 10000,
    });
    expect(clamped.range.lowLinesPerPage).toBe(45);
    expect(clamped.range.highLinesPerPage).toBe(65);
    expect(clamped.runtime.dialogueWordsPerMinute).toBe(300);
  });

  it("component runtime: speech pace plus non-dialogue page-equivalents", () => {
    const elements: ScreenplayElement[] = [
      { type: "character", text: "JANE" },
      { type: "dialogue", text: "word ".repeat(160).trim() },
    ];
    const result = refineElementPageEstimate(elements);
    // 160 spoken words at 160 wpm = 1 minute of speech; the cue line
    // is the only non-dialogue line (1/55 page * 0.5 min).
    expect(result.spokenFormattedLines).toBe(27);
    expect(result.runtime).toMatchObject({
      dialogueSpeechMinutes: 1,
      nonDialogueMinutes: 0.01,
      componentMinutes: 1.01,
      dialogueWordsPerMinute: 160,
    });
    expect(result.runtime.componentRangeMinutes).toEqual({ low: 0.85, high: 1.24 });
    // A faster chosen pace shortens the speech component.
    expect(refineElementPageEstimate(elements, { dialogueWordsPerMinute: 200 })
      .runtime.dialogueSpeechMinutes).toBe(0.8);
  });

  it("notes dual dialogue; breakdown measures its columns separately", () => {
    const speech = "word ".repeat(30).trim();
    const script = parseFountain(`JANE\n${speech}\n\nMOTHER ^\n${speech}\n`);
    const result = refinePageEstimate(script);
    expect(result.notes.join(" ")).toContain("Dual dialogue");
    expect(result.standaloneFormattedLines)
      .toBeGreaterThan(result.totalFormattedLines);
  });

  it("is empty-safe", () => {
    const result = refinePageEstimate(parseFountain(""));
    expect(result).toMatchObject({
      estimatedPages: 0, pageCount: 0, hasTitlePage: false,
    });
    expect(result.range.lowPages).toBe(0);
    expect(result.density.wordsPerPage).toBeNull();
    expect(result.label).toContain("Estimated 0 pages");
    expect(result.notes.join(" ")).toContain("zero pages");
  });
});

describe("screenplayDepthReport", () => {
  it("combines all four lenses without mutating the script", () => {
    const script = parseFountain(DIALOGUE_SCRIPT);
    const snapshot = JSON.stringify(script);
    const report = screenplayDepthReport(script);
    expect(report.headings.totalScenes).toBe(2);
    expect(report.dialogue.totals.spokenWords).toBe(17);
    expect(report.acts.totalScenes).toBe(2);
    expect(report.pages.estimatedPages).toBeGreaterThan(0);
    expect(JSON.stringify(script)).toBe(snapshot);
  });
});
