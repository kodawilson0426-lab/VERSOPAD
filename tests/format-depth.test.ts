// Tests for src/screenplay/formatDepth.ts (wave 16 / lane 4):
// descriptive screenplay format report — element inventory against
// column geometry, sequence/speech patterns, casing and consistency
// variants, markup, pagination shape, title-page shape, raw and
// canonical Fountain source lenses, neutral observations, and
// Markdown rendering. No score or advice anywhere in the output.
import { describe, expect, it } from "vitest";
import { parseFountain } from "../src/screenplay/fountain";
import type { ScreenplayScript } from "../src/screenplay/fountain";
import {
  analyzeFountainSourceFormat,
  buildScreenplayFormatReport,
  buildScreenplayFormatReportFromSource,
  extensionFamily,
  renderScreenplayFormatReport,
  SCREENPLAY_ELEMENT_ORDER,
  SCREENPLAY_FORMAT_GEOMETRY,
  textCasing,
} from "../src/screenplay/formatDepth";

// Hand-counted fixture: 19 elements (17 printing, section + synopsis
// non-printing), 3 headings, 4 cues / 4 speeches, 1 paired dual cue,
// printed words 63, non-printing words 8.
const SCRIPT = `Title: The Long Platform
Credit: Written by
Author: Jane Example
Draft date: 2026-12-29
Contact:
   jane@example.com
   555-0100

# Act One
= Mara waits for the last train.

INT. STATION - PLATFORM - NIGHT #1#

MARA clutches a *red* ticket as the CLOCK ticks. [[check the prop]]

MARA (V.O.)
I counted every train but ours.

JON
(whispering)
Then count this one twice.

@Mara (VO)
Wait — listen for it.

JON ^
I hear it now.

> SMASH CUT TO:

INT STATION - DAWN

Rain. **Neon** bleeds on wet stone and _glass_ sings.

> CUT TO

EXT. STREET - DAWN

> THE END <
`;

function report() {
  return buildScreenplayFormatReportFromSource(SCRIPT);
}

describe("summary and element inventory", () => {
  it("counts elements, words, and lines as hand-counted", () => {
    const result = report();
    expect(result.descriptiveOnly).toBe(true);
    expect(result.summary).toMatchObject({
      elements: 19,
      printingElements: 17,
      nonPrintingElements: 2,
      printingShare: 0.8947,
      titlePageEntries: 5,
      hasTitlePage: true,
      sceneHeadings: 3,
      cues: 4,
      speeches: 4,
      dualCues: 1,
      dualPairs: 1,
      standaloneFormattedLines: 17,
      printedWords: 63,
      nonPrintingWords: 8,
      totalWords: 71,
      emptyElements: 0,
      multilineElements: 0,
      inlineNotes: 1,
      emphasisSpans: 3,
      explicitPageBreaks: 0,
      continuations: 0,
      splitElements: 0,
      longActionBlocks: 0,
      longSpeeches: 0,
      longActionThreshold: 5,
      longSpeechThreshold: 10,
    });
    expect(result.summary.pageCount).toBe(1);
    expect(result.summary.estimatedPages).toBeGreaterThan(0);
    // Dual columns share page height, so the paginated total sits
    // below standalone + blank separators.
    expect(result.pagination.residualLines).toBe(
      result.summary.paginatedFormattedLines - 17,
    );
  });

  it("returns one stable row per element type in canonical order", () => {
    const result = report();
    expect(result.elements.map((row) => row.type))
      .toEqual([...SCREENPLAY_ELEMENT_ORDER]);
    const row = (type: string) =>
      result.elements.find((entry) => entry.type === type)!;
    expect(row("scene_heading")).toMatchObject({
      count: 3, prints: true, words: 11, formattedLines: 3, uppercase: 3,
    });
    expect(row("action")).toMatchObject({
      count: 2, words: 18, formattedLines: 2, mixedCase: 2,
    });
    expect(row("character")).toMatchObject({
      count: 4, words: 7, uppercase: 3, mixedCase: 1, forced: 1,
    });
    expect(row("dialogue")).toMatchObject({ count: 4, words: 19 });
    expect(row("transition")).toMatchObject({ count: 2, forced: 2 });
    expect(row("centered")).toMatchObject({ count: 1, forced: 1 });
    expect(row("note")).toMatchObject({
      count: 0, prints: false, averageWords: null, formattedLines: 0,
    });
    expect(row("section")).toMatchObject({ count: 1, prints: false, words: 2 });
    expect(row("synopsis")).toMatchObject({ count: 1, words: 6 });
    const shares = result.elements.reduce(
      (sum, entry) => sum + entry.shareOfElements, 0);
    expect(shares).toBeCloseTo(1, 3);
  });

  it("exposes the column geometry the page renders with", () => {
    expect(SCREENPLAY_FORMAT_GEOMETRY.dialogue).toMatchObject({
      prints: true, indentInches: 1, widthInches: 3.3, wrapColumns: 33,
      dualWrapColumns: 29, alignment: "left", renderedUppercase: false,
    });
    expect(SCREENPLAY_FORMAT_GEOMETRY.character).toMatchObject({
      indentInches: 2.2, wrapColumns: 40, renderedUppercase: true,
    });
    expect(SCREENPLAY_FORMAT_GEOMETRY.parenthetical).toMatchObject({
      indentInches: 1.6, widthInches: 2, wrapColumns: 25, dualWrapColumns: 22,
    });
    expect(SCREENPLAY_FORMAT_GEOMETRY.transition.alignment).toBe("right");
    expect(SCREENPLAY_FORMAT_GEOMETRY.centered.alignment).toBe("center");
    expect(SCREENPLAY_FORMAT_GEOMETRY.note).toMatchObject({
      prints: false, indentInches: null, wrapColumns: null,
    });
    expect(SCREENPLAY_FORMAT_GEOMETRY.dialogue.className)
      .toContain("vp-screenplay__element--dialogue");
  });
});

describe("title page shape", () => {
  it("reads entries, continuations, and presence flags", () => {
    const title = report().titlePage;
    expect(title.present).toBe(true);
    expect(title.entries).toHaveLength(5);
    expect(title.entries[4]).toMatchObject({
      key: "Contact", normalizedKey: "contact", valueLines: 2,
      continuationLines: 1, words: 5, empty: false,
    });
    expect(title.continuationLines).toBe(1);
    expect(title.longestValueLines).toBe(2);
    expect(title.duplicateKeys).toEqual([]);
    expect(title.emptyValueKeys).toEqual([]);
    expect(title).toMatchObject({
      hasTitle: true, hasAuthor: true, hasContact: true,
      hasDraftDate: true, hasCopyright: false, hasSource: false,
    });
  });

  it("groups duplicate and empty title keys", () => {
    const script: ScreenplayScript = {
      titlePage: [
        { key: "Title", value: "One" },
        { key: "title", value: "Two" },
        { key: "Contact", value: "" },
      ],
      elements: [{ type: "action", text: "Rain falls." }],
    };
    const result = buildScreenplayFormatReport(script);
    expect(result.titlePage.duplicateKeys).toEqual([{ key: "title", count: 2 }]);
    expect(result.titlePage.emptyValueKeys).toEqual(["Contact"]);
    const codes = result.observations.map((entry) => entry.code);
    expect(codes).toContain("duplicate-title-keys");
    expect(codes).toContain("empty-title-values");
  });
});

describe("sequence and speech shape", () => {
  it("counts adjacent pairs, runs, and speech patterns", () => {
    const sequence = report().sequence;
    expect(sequence.totalPairs).toBe(18);
    const pair = (from: string, to: string) =>
      sequence.pairs.find((entry) => entry.from === from && entry.to === to);
    expect(pair("character", "dialogue")?.count).toBe(3);
    expect(pair("transition", "scene_heading")?.count).toBe(2);
    expect(pair("heading", "action")).toBeUndefined();
    expect(pair("scene_heading", "action")?.count).toBe(2);
    expect(pair("section", "synopsis")?.count).toBe(1);
    expect(sequence.pairs.reduce((sum, entry) => sum + entry.count, 0)).toBe(18);

    const run = (type: string) =>
      sequence.runs.find((entry) => entry.type === type)!;
    expect(run("dialogue")).toMatchObject({ runs: 4, longestRun: 1 });
    expect(run("scene_heading")).toMatchObject({ runs: 3, longestRun: 1 });
    expect(run("note")).toMatchObject({ runs: 0, longestRun: 0, longestRunStart: null });
    expect(sequence.longestRun).toEqual({
      type: "scene_heading", length: 1, startIndex: 2,
    });

    expect(sequence.speech).toMatchObject({
      cues: 4,
      speeches: 4,
      emptyCues: 0,
      orphanDialogue: 0,
      orphanParentheticals: 0,
      blocksWithParenthetical: 1,
      parentheticalsInBlocks: 1,
      dialogueBlocksInSpeeches: 4,
      lyricsBlocksInSpeeches: 0,
      dualCues: 1,
      dualPairs: 1,
      unpairedDualCueIndexes: [],
    });
    expect(sequence.speech.patterns).toEqual([
      { pattern: "character>dialogue", count: 3, share: 0.75 },
      { pattern: "character>parenthetical>dialogue", count: 1, share: 0.25 },
    ]);
    expect(sequence.speech.spokenBlocksPerSpeech).toMatchObject({
      count: 4, mean: 1, median: 1, min: 1, max: 1,
    });
    // Jon's block is cue + parenthetical + dialogue = 3 lines.
    expect(sequence.speech.longestSpeechFormattedLines).toBe(3);
    expect(sequence.speech.longestSpeechElementIndex).toBe(6);
  });

  it("finds orphan spoken elements, empty cues, and unpaired dual cues", () => {
    const script: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "dialogue", text: "No cue above me." },
        { type: "parenthetical", text: "(alone)" },
        { type: "character", text: "SOLO" },
        { type: "action", text: "A door closes." },
        { type: "character", text: "DUAL", dual: true },
        { type: "dialogue", text: "Beside nobody." },
      ],
    };
    const result = buildScreenplayFormatReport(script);
    expect(result.sequence.speech).toMatchObject({
      cues: 2,
      speeches: 1,
      emptyCues: 1,
      emptyCueIndexes: [2],
      orphanDialogue: 1,
      orphanParentheticals: 1,
      orphanIndexes: [0, 1],
      dualCues: 1,
      dualPairs: 0,
      unpairedDualCueIndexes: [4],
    });
    const codes = result.observations.map((entry) => entry.code);
    expect(codes).toContain("orphan-spoken-elements");
    expect(codes).toContain("empty-cues");
    expect(codes).toContain("unpaired-dual-cues");
    expect(codes).toContain("no-title-page");
  });

  it("does not pair a dual cue across a standalone note", () => {
    const script: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "character", text: "MARA" },
        { type: "dialogue", text: "First line." },
        { type: "action", text: "Rain." },
        { type: "note", text: "check timing" },
        { type: "character", text: "JON", dual: true },
        { type: "dialogue", text: "Second line." },
      ],
    };
    const speech = buildScreenplayFormatReport(script).sequence.speech;
    expect(speech.dualPairs).toBe(0);
    expect(speech.unpairedDualCueIndexes).toEqual([4]);
  });

  it("flags consecutive headings/transitions and a trailing heading", () => {
    const script: ScreenplayScript = {
      titlePage: [{ key: "Title", value: "Shapes" }],
      elements: [
        { type: "transition", text: "CUT TO:" },
        { type: "transition", text: "DISSOLVE TO:" },
        { type: "scene_heading", text: "INT. ROOM - DAY" },
        { type: "scene_heading", text: "EXT. ROOF - NIGHT" },
        { type: "page_break", text: "" },
        { type: "page_break", text: "" },
        { type: "scene_heading", text: "INT. HALL - LATER" },
      ],
    };
    const result = buildScreenplayFormatReport(script);
    expect(result.sequence.consecutiveTransitions).toEqual([1]);
    expect(result.sequence.consecutiveSceneHeadings).toEqual([3]);
    expect(result.sequence.adjacentPageBreaks).toEqual([5]);
    expect(result.sequence.trailingSceneHeadingIndex).toBe(6);
    const codes = result.observations.map((entry) => entry.code);
    expect(codes).toContain("consecutive-transitions");
    expect(codes).toContain("consecutive-scene-headings");
    expect(codes).toContain("trailing-scene-heading");
    expect(codes).toContain("adjacent-page-breaks");
    expect(codes).toContain("explicit-page-breaks");
  });
});

describe("casing and consistency", () => {
  it("groups name, extension, and prefix variants as written", () => {
    const casing = report().casing;
    expect(casing.distinctCharacterNames).toBe(2);
    expect(casing.characterNameVariants).toEqual([
      {
        group: "MARA",
        forms: [
          { value: "Mara", count: 1, share: 0.5 },
          { value: "MARA", count: 1, share: 0.5 },
        ],
        total: 2,
      },
    ]);
    expect(casing.extensions).toEqual([
      { value: "(V.O.)", count: 1, share: 0.5 },
      { value: "(VO)", count: 1, share: 0.5 },
    ]);
    expect(casing.extensionFamilies).toEqual([
      { family: "none", count: 2, share: 0.5 },
      { family: "voice-over", count: 2, share: 0.5 },
    ]);
    expect(casing.extensionVariants.map((group) => group.group))
      .toEqual(["voice-over"]);
    expect(casing.cuesWithExtension).toBe(2);
    expect(casing.cuesWithoutExtension).toBe(2);
    expect(casing.scenePrefixes).toEqual([
      { value: "INT.", count: 2, share: 0.6667 },
      { value: "EXT.", count: 1, share: 0.3333 },
    ]);
    expect(casing.scenePrefixVariants).toEqual([
      {
        group: "INT.",
        forms: [
          { value: "INT", count: 1, share: 0.5 },
          { value: "INT.", count: 1, share: 0.5 },
        ],
        total: 2,
      },
    ]);
    expect(casing.nonUppercaseCues).toEqual([9]);
    expect(casing.nonUppercaseSceneHeadings).toEqual([]);
    expect(casing.nonUppercaseTransitions).toEqual([]);
    expect(casing.transitionPunctuation).toEqual({
      colon: 1, period: 0, none: 1, other: 0,
    });
    expect(casing.transitionVariants).toEqual([]);
    expect(casing.parentheticals).toMatchObject({
      total: 1, empty: 0, oneWord: 1, multiWord: 0, lowercase: 1,
    });
    expect(casing.parentheticals.common).toEqual([
      { value: "(whispering)", count: 1, share: 1 },
    ]);
  });

  it("detects transition punctuation variants and lowercase headings", () => {
    const script: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "int. room - day" },
        { type: "action", text: "Rain." },
        { type: "transition", text: "CUT TO:" },
        { type: "transition", text: "Cut to" },
        { type: "transition", text: "FADE OUT." },
      ],
    };
    const casing = buildScreenplayFormatReport(script).casing;
    expect(casing.nonUppercaseSceneHeadings).toEqual([0]);
    expect(casing.nonUppercaseTransitions).toEqual([3]);
    expect(casing.transitionVariants).toHaveLength(1);
    expect(casing.transitionVariants[0].group).toBe("CUT TO");
    expect(casing.transitionVariants[0].forms.map((form) => form.value))
      .toEqual(["Cut to", "CUT TO:"]);
    expect(casing.transitionPunctuation).toEqual({
      colon: 1, period: 1, none: 1, other: 0,
    });
  });

  it("classifies extension families and text casing", () => {
    expect(extensionFamily("(V.O.)")).toBe("voice-over");
    expect(extensionFamily("(vo)")).toBe("voice-over");
    expect(extensionFamily("(O.S.)")).toBe("off-screen");
    expect(extensionFamily("(CONT'D)")).toBe("continued");
    expect(extensionFamily("(PRE-LAP)")).toBe("pre-lap");
    expect(extensionFamily("(FILTERED)")).toBe("other");
    expect(extensionFamily(undefined)).toBe("none");
    expect(textCasing("INT. ROOM")).toBe("uppercase");
    expect(textCasing("(whispering)")).toBe("lowercase");
    expect(textCasing("Mara")).toBe("mixed");
    expect(textCasing("123 ...")).toBe("no-letters");
  });
});

describe("markup", () => {
  it("inventories notes, emphasis, sections, and all-caps action", () => {
    const markup = report().markup;
    expect(markup.inlineNotes).toMatchObject({
      count: 1, elementsWithNotes: 1, words: 3, characters: 14,
      longestCharacters: 14,
    });
    expect(markup.inlineNotes.byElementType)
      .toEqual([{ type: "action", count: 1 }]);
    expect(markup.emphasis).toMatchObject({
      bold: 1, italic: 1, boldItalic: 0, underline: 1, totalSpans: 3,
      elementsWithEmphasis: 2,
    });
    expect(markup.emphasis.byElementType)
      .toEqual([{ type: "action", count: 3 }]);
    expect(markup.standaloneNotes).toBe(0);
    expect(markup.boneyardElements).toBe(0);
    expect(markup.sections).toBe(1);
    expect(markup.sectionDepths).toEqual([{ value: "#", count: 1, share: 1 }]);
    expect(markup.maxSectionDepth).toBe(1);
    expect(markup.sectionDepthJumps).toEqual([]);
    expect(markup.synopses).toBe(1);
    expect(markup.synopsesAfterSection).toBe(1);
    expect(markup.synopsesElsewhere).toEqual([]);
    expect(markup.actionAllCaps.count).toBe(2);
    expect(markup.actionAllCaps.distinct).toBe(2);
    expect(markup.actionAllCaps.words.map((entry) => entry.value).sort())
      .toEqual(["CLOCK", "MARA"]);
    const terminal = (type: string) =>
      markup.terminalPunctuation.find((entry) => entry.type === type)!;
    expect(terminal("action")).toMatchObject({ period: 2 });
    expect(terminal("dialogue")).toMatchObject({ period: 4 });
    expect(terminal("parenthetical")).toMatchObject({ other: 1 });
    expect(terminal("lyrics")).toMatchObject({
      period: 0, question: 0, empty: 0,
    });
  });

  it("separates bold-italic spans and finds section depth jumps", () => {
    const script: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "section", text: "Act One", depth: 1 },
        { type: "section", text: "Deep beat", depth: 3 },
        { type: "action", text: "A ***loud*** and **bold** word." },
        { type: "synopsis", text: "Floating synopsis." },
        { type: "note", text: "standalone note here" },
        { type: "boneyard", text: "cut material lives here" },
      ],
    };
    const result = buildScreenplayFormatReport(script);
    expect(result.markup.emphasis).toMatchObject({
      boldItalic: 1, bold: 1, italic: 0, totalSpans: 2,
    });
    expect(result.markup.sectionDepthJumps).toEqual([1]);
    expect(result.markup.maxSectionDepth).toBe(3);
    expect(result.markup.synopsesElsewhere).toEqual([3]);
    expect(result.markup.standaloneNoteWords).toBe(3);
    expect(result.markup.boneyardWords).toBe(4);
    expect(result.summary.nonPrintingWords).toBe(2 + 2 + 2 + 3 + 4);
  });
});

describe("pagination shape and thresholds", () => {
  it("describes the single estimated page", () => {
    const pagination = report().pagination;
    expect(pagination.isEstimate).toBe(true);
    expect(pagination.pageCount).toBe(1);
    expect(pagination.pages).toHaveLength(1);
    expect(pagination.pages[0]).toMatchObject({
      pageNumber: 1,
      firstElementType: "scene_heading",
      lastElementType: "centered",
      sceneHeadingsStarting: 3,
      continuationLines: 0,
    });
    expect(pagination.pages[0].fill).toBeGreaterThan(0);
    expect(pagination.pages[0].fill).toBeLessThan(1);
    expect(pagination.blankPages).toEqual([]);
    expect(pagination.sparsePages).toEqual([]);
    // The first heading opens page 1; the other two sit mid-page.
    expect(pagination.headingsStartingPage).toBe(1);
    expect(pagination.headingsMidPage).toBe(2);
    expect(pagination.splitElements).toEqual([]);
    expect(pagination.continuations).toEqual([]);
  });

  it("records split speeches and (MORE)/(CONT'D) continuations", () => {
    const longDialogue = Array.from(
      { length: 220 }, (_, index) => `word${index}`).join(" ");
    const script: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. ROOM - DAY" },
        { type: "character", text: "MARA" },
        { type: "dialogue", text: longDialogue },
      ],
    };
    const result = buildScreenplayFormatReport(script, { linesPerPage: 20 });
    expect(result.pagination.pageCount).toBeGreaterThan(1);
    expect(result.pagination.splitElements.length).toBeGreaterThan(0);
    expect(result.pagination.splitElements[0]).toMatchObject({
      elementIndex: 2, type: "dialogue",
    });
    expect(result.pagination.continuationCount).toBeGreaterThan(0);
    expect(result.pagination.continuations[0].speaker).toBe("MARA");
    expect(result.pagination.continuationLines).toBeGreaterThan(0);
    const codes = result.observations.map((entry) => entry.code);
    expect(codes).toContain("split-elements");
    expect(codes).toContain("continuations");
  });

  it("lists long action and speeches at clamped thresholds", () => {
    const script: ScreenplayScript = {
      titlePage: [],
      elements: [
        {
          type: "action",
          text: Array.from({ length: 90 }, () => "rain").join(" "),
        },
        { type: "character", text: "MARA" },
        {
          type: "dialogue",
          text: Array.from({ length: 90 }, () => "stay").join(" "),
        },
      ],
    };
    const result = buildScreenplayFormatReport(script);
    expect(result.summary.longActionBlocks).toBe(1);
    expect(result.summary.longSpeeches).toBe(1);
    const relaxed = buildScreenplayFormatReport(script, {
      longActionFormattedLines: 40,
      longSpeechFormattedLines: 60,
    });
    expect(relaxed.summary.longActionBlocks).toBe(0);
    expect(relaxed.summary.longSpeeches).toBe(0);
    const clamped = buildScreenplayFormatReport(script, {
      longActionFormattedLines: 1,
      longSpeechFormattedLines: Number.NaN,
    });
    expect(clamped.summary.longActionThreshold).toBe(2);
    expect(clamped.summary.longSpeechThreshold).toBe(10);
  });
});

describe("source lenses", () => {
  it("measures raw Fountain whitespace, endings, and markers", () => {
    const source =
      "Title: X\r\n\r\nINT. ROOM - DAY  \n\n\n\tMARA\nHello  there.\n";
    const lens = analyzeFountainSourceFormat(source);
    expect(lens).toMatchObject({
      lines: 7,
      blankLines: 3,
      maxBlankRun: 2,
      multipleBlankRuns: 1,
      leadingBlankLines: 0,
      trailingBlankLines: 0,
      endsWithNewline: true,
      tabCharacters: 1,
      linesWithTabs: 1,
      trailingWhitespaceLines: 1,
      leadingWhitespaceLines: 1,
      linesWithDoubleSpace: 1,
      parsedElements: 3,
      parsedTitlePageEntries: 1,
    });
    expect(lens.lineEndings).toEqual({ lf: 5, crlf: 2, cr: 0, mixed: true });
    expect(lens.blankShare).toBe(0.4286);
  });

  it("counts forcing markers in supplied and canonical source", () => {
    const result = report();
    expect(result.source).not.toBeNull();
    expect(result.source).toMatchObject({
      parsedElements: 19,
      parsedTitlePageEntries: 5,
      tabCharacters: 0,
      trailingWhitespaceLines: 0,
      indentedLines: 2,
      endsWithNewline: true,
    });
    expect(result.source!.forcingMarkers).toEqual({
      sceneHeading: 0, action: 0, character: 1, transition: 2,
      centered: 1, lyrics: 0, total: 4,
    });
    // Canonical Fountain keeps @ for the mixed-case cue and > for
    // CUT TO / THE END, but SMASH CUT TO: needs no marker.
    expect(result.canonical.parsedElements).toBe(19);
    expect(result.canonical.parsedTitlePageEntries).toBe(5);
    expect(result.canonical.forcingMarkers).toEqual({
      sceneHeading: 0, action: 0, character: 1, transition: 1,
      centered: 1, lyrics: 0, total: 3,
    });
    expect(result.canonical.maxBlankRun).toBe(1);
    expect(result.canonical.multipleBlankRuns).toBe(0);
  });

  it("attaches the source lens only when source is supplied", () => {
    const script = parseFountain(SCRIPT);
    expect(buildScreenplayFormatReport(script).source).toBeNull();
    const withSource = buildScreenplayFormatReport(script, { source: SCRIPT });
    expect(withSource.source?.parsedElements).toBe(19);
    expect(withSource.summary).toEqual(report().summary);
  });

  it("handles empty source", () => {
    const lens = analyzeFountainSourceFormat("");
    expect(lens).toMatchObject({
      characters: 0, bytes: 0, lines: 0, blankLines: 0,
      averageNonBlankLineLength: null, parsedElements: 0,
    });
    expect(lens.forcingMarkers.total).toBe(0);
  });
});

describe("empty and non-printing scripts", () => {
  it("reports an empty script without NaN or invented pages", () => {
    const result = buildScreenplayFormatReport({ titlePage: [], elements: [] });
    expect(result.summary).toMatchObject({
      elements: 0, printingElements: 0, printingShare: 0,
      estimatedPages: 0, pageCount: 0, totalWords: 0,
    });
    expect(result.elements).toHaveLength(13);
    expect(result.elements.every((row) => row.count === 0)).toBe(true);
    expect(result.sequence.longestRun).toBeNull();
    expect(result.sequence.speech.patterns).toEqual([]);
    expect(result.pagination.pages).toEqual([]);
    expect(result.pagination.lastPageFill).toBe(0);
    expect(result.observations.map((entry) => entry.code)).toEqual(["no-elements"]);
    expect(JSON.stringify(result)).not.toContain("NaN");
  });

  it("reports a notes-only script as non-printing", () => {
    const result = buildScreenplayFormatReport({
      titlePage: [],
      elements: [
        { type: "note", text: "an idea" },
        { type: "section", text: "Act One", depth: 1 },
      ],
    });
    expect(result.summary.printingElements).toBe(0);
    expect(result.summary.nonPrintingWords).toBe(4);
    const codes = result.observations.map((entry) => entry.code);
    expect(codes).toContain("no-printing-elements");
    expect(codes).toContain("no-title-page");
  });

  it("counts empty elements but not page breaks as empty", () => {
    const result = buildScreenplayFormatReport({
      titlePage: [],
      elements: [
        { type: "action", text: "   " },
        { type: "parenthetical", text: "()" },
        { type: "page_break", text: "" },
      ],
    });
    expect(result.summary.emptyElements).toBe(2);
    const empty = result.observations.find(
      (entry) => entry.code === "empty-elements");
    expect(empty?.elementIndexes).toEqual([0, 1]);
  });
});

describe("rendering and purity", () => {
  it("renders a Markdown sheet with caps honoured", () => {
    const markdown = renderScreenplayFormatReport(report());
    expect(markdown).toContain("# Screenplay format — descriptive report");
    expect(markdown).toContain("## Elements");
    expect(markdown).toContain("| dialogue | 4 |");
    expect(markdown).toContain("Pattern character>dialogue: x3 (75%)");
    expect(markdown).toContain("## Pages (estimate)");
    expect(markdown).toContain("Canonical Fountain:");
    expect(markdown).toContain("Supplied source:");
    expect(markdown).toContain("## Method");
    expect(markdown).not.toMatch(/you should|grade:|score:/i);
    expect(markdown.endsWith("\n")).toBe(true);

    const capped = renderScreenplayFormatReport(report(), {
      maxPatterns: 1,
      maxPages: 0,
      includeSource: false,
      includeObservations: false,
    });
    expect(capped).toContain("…and 1 more pattern(s).");
    expect(capped).not.toContain("Supplied source:");
    expect(capped).not.toContain("## Observations");
    expect(capped).not.toContain("| Page | Lines |");
  });

  it("does not mutate the input script", () => {
    const script = parseFountain(SCRIPT);
    const before = JSON.stringify(script);
    buildScreenplayFormatReport(script, { source: SCRIPT, linesPerPage: 40 });
    expect(JSON.stringify(script)).toBe(before);
  });

  it("is deterministic across calls", () => {
    expect(report()).toEqual(report());
  });
});
