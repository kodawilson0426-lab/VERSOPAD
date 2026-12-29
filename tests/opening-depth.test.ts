// Tests for src/screenplay/openingDepth.ts (wave 23 / lane 5):
// how the script opens — title page, prelude, first scenes and
// first estimated pages as measuring windows, first appearances,
// opening markers, introductions, and opening-versus-rest balance.
// Descriptive only: no score, grade, or advice anywhere in output.
import { describe, expect, it } from "vitest";
import { parseFountain } from "../src/screenplay/fountain";
import type { ScreenplayScript } from "../src/screenplay/fountain";
import {
  SCREENPLAY_OPENING_FIRST_KINDS,
  SCREENPLAY_OPENING_MARKER_CATEGORIES,
  SCREENPLAY_OPENING_MARKER_CATEGORY_DEFS,
  buildScreenplayOpeningDepthReport,
  classifyScreenplayOpeningText,
  extractScreenplayOpeningMarkers,
  renderScreenplayOpeningDepthReport,
  screenplayOpeningExcerpt,
  screenplayOpeningExtensionKind,
} from "../src/screenplay/openingDepth";

// Hand-counted fixture: 24 elements, 4 scenes (+ prelude), 4
// speakers, 6 speeches, 47 action words, 32 spoken words. The
// default opening window (prelude + 3 scenes) is elements 0..19:
// 42 action words, 27 spoken words, 5 speeches, all 4 speakers
// introduced, 7 marker matches across 6 categories.
const SCRIPT: ScreenplayScript = {
  titlePage: [
    { key: "Title", value: "Harbor Light" },
    { key: "Author", value: "Jane Example" },
    { key: "Draft date", value: "2026-12-29" },
  ],
  elements: [
    { type: "section", text: "Cold Open", depth: 1 }, // 0
    { type: "transition", text: "FADE IN:" }, // 1
    { type: "action", text: "Black screen. We hear rain on a harbor bell." }, // 2 (9 words)
    { type: "character", text: "NARRATOR", extension: "(V.O.)" }, // 3
    { type: "dialogue", text: "Mara kept the log the winter the light went out." }, // 4 (10)
    { type: "scene_heading", text: "INT. LIGHTHOUSE - NIGHT", sceneNumber: "1" }, // 5
    { type: "action", text: "MARA (30s) climbs the stairs, lantern in hand. A title card: HARBOR LIGHT." }, // 6 (13)
    { type: "character", text: "MARA" }, // 7
    { type: "dialogue", text: "Who left the lamp dark?" }, // 8 (5, question)
    { type: "action", text: "JON waits below, watching the door." }, // 9 (6)
    { type: "character", text: "JON" }, // 10
    { type: "dialogue", text: "I did. Sorry!" }, // 11 (3, exclamation)
    { type: "scene_heading", text: "EXT. HARBOR - DAWN" }, // 12
    { type: "action", text: "WREN (20s) waves from a boat. Gulls cry overhead." }, // 13 (9)
    { type: "character", text: "PRIYA", extension: "(O.S.)" }, // 14
    { type: "dialogue", text: "Cast off before the tide turns." }, // 15 (6)
    { type: "scene_heading", text: "INT. BOAT - DAY" }, // 16
    { type: "action", text: "PRIYA steers through black water." }, // 17 (5)
    { type: "character", text: "PRIYA" }, // 18
    { type: "dialogue", text: "Hold her steady." }, // 19 (3)
    { type: "scene_heading", text: "EXT. HARBOR - DAY" }, // 20 (rest)
    { type: "action", text: "MARA returns with the log." }, // 21 (5)
    { type: "character", text: "MARA" }, // 22
    { type: "dialogue", text: "Then we write it down." }, // 23 (5)
  ],
};

function report() {
  return buildScreenplayOpeningDepthReport(SCRIPT);
}

describe("summary and title page", () => {
  it("counts the windows, prelude, and first speech", () => {
    const result = report();
    expect(result.descriptiveOnly).toBe(true);
    expect(result.summary).toMatchObject({
      elements: 24,
      scenes: 4,
      speakers: 4,
      speeches: 6,
      hasTitlePage: true,
      preludeElements: 5,
      preludePrintingElements: 4,
      preludeActionWords: 9,
      preludeSpokenWords: 10,
      preludeSpeeches: 1,
      openingScenesRequested: 3,
      openingScenesActual: 3,
      openingSequenceElements: 20,
      openingSequenceEndExclusive: 20,
      openingShareOfElements: 0.8333,
      openingPagesWindow: 10,
      elementsInOpeningPages: 24,
      scenesStartingInOpeningPages: 4,
      speakersIntroducedInOpening: 4,
      speakersIntroducedInOpeningPages: 4,
      shareOfSpeakersIntroducedInOpening: 1,
      firstSceneHeading: "INT. LIGHTHOUSE - NIGHT",
      firstActionExcerpt: "Black screen. We hear rain on a harbor bell.",
      firstSpeechSpeaker: "NARRATOR",
      elementsBeforeFirstSpeech: 4,
      // FADE IN (2) + action (9) + NARRATOR V O (3).
      printedWordsBeforeFirstSpeech: 14,
      actionWordsBeforeFirstSpeech: 9,
      markerMatchesInOpening: 7,
      markerCategoriesInOpening: 6,
      orphanSpokenBlocks: 0,
      cuesWithoutSpeech: 0,
    });
    expect(result.summary.pageCount).toBe(1);
    expect(result.summary.openingShareOfEstimatedPages)
      .toBeGreaterThan(0.5);
    expect(result.summary.openingShareOfEstimatedPages).toBeLessThan(1);
  });

  it("profiles the title page", () => {
    const titlePage = report().titlePage;
    expect(titlePage.present).toBe(true);
    expect(titlePage.keys).toEqual(["Title", "Author", "Draft date"]);
    expect(titlePage.hasTitle).toBe(true);
    expect(titlePage.hasAuthor).toBe(true);
    expect(titlePage.hasDraftDate).toBe(true);
    expect(titlePage.hasContact).toBe(false);
    // Title Harbor Light / Author Jane Example /
    // Draft date 2026 12 29 = 3 + 3 + 5.
    expect(titlePage.words).toBe(11);
  });

  it("honours a narrower opening-scene window", () => {
    const result = buildScreenplayOpeningDepthReport(SCRIPT, {
      openingScenes: 1,
    });
    expect(result.summary.openingSequenceEndExclusive).toBe(12);
    expect(result.summary.speakersIntroducedInOpening).toBe(3);
    expect(result.laterSpeakers).toEqual(["PRIYA"]);
    expect(result.windows.openingSequence).toMatchObject({
      elements: 12, scenes: 1, actionWords: 28, spokenWords: 18,
      speeches: 3, speakers: 3,
    });
    expect(result.windows.rest).toMatchObject({
      elements: 12, scenes: 3, actionWords: 19, spokenWords: 14,
    });
    // openingScenes clamps to 10, so the whole script is the window.
    const wide = buildScreenplayOpeningDepthReport(SCRIPT, {
      openingScenes: 99,
    });
    expect(wide.summary.openingScenesRequested).toBe(10);
    expect(wide.summary.openingScenesActual).toBe(4);
    expect(wide.summary.openingSequenceEndExclusive).toBe(24);
    expect(wide.windows.rest.elements).toBe(0);
    expect(wide.openingMinusRest.actionWordShare).toBeNull();
  });
});

describe("first appearances and sequence", () => {
  it("places every first, with what precedes it", () => {
    const firsts = new Map(report().firsts.map((f) => [f.kind, f]));
    expect(report().firsts).toHaveLength(
      SCREENPLAY_OPENING_FIRST_KINDS.length);
    expect(firsts.get("printed-element")).toMatchObject({
      elementIndex: 1, sceneIndex: null, elementsBefore: 1,
      printedWordsBefore: 0, excerpt: "FADE IN:",
    });
    expect(firsts.get("section")).toMatchObject({
      elementIndex: 0, excerpt: "Cold Open",
    });
    expect(firsts.get("transition")).toMatchObject({ elementIndex: 1 });
    expect(firsts.get("action")).toMatchObject({
      elementIndex: 2, printedWordsBefore: 2,
    });
    expect(firsts.get("character-cue")).toMatchObject({
      elementIndex: 3, speaker: "NARRATOR",
    });
    expect(firsts.get("speech")).toMatchObject({
      elementIndex: 4, sceneIndex: null, speaker: "NARRATOR",
      printedWordsBefore: 14,
    });
    expect(firsts.get("dialogue")).toMatchObject({ elementIndex: 4 });
    expect(firsts.get("scene-heading")).toMatchObject({
      elementIndex: 5, sceneIndex: 1,
      excerpt: "INT. LIGHTHOUSE - NIGHT",
    });
    expect(firsts.get("spoken-question")).toMatchObject({
      elementIndex: 8, sceneIndex: 1, speaker: "MARA",
    });
    expect(firsts.get("spoken-exclamation")).toMatchObject({
      elementIndex: 11, sceneIndex: 1, speaker: "JON",
    });
    for (const absent of [
      "lyrics", "parenthetical", "centered", "synopsis", "note",
      "page-break",
    ] as const) {
      expect(firsts.get(absent)).toMatchObject({
        elementIndex: null, excerpt: null, speaker: null,
      });
    }
  });

  it("reads the first printed elements as a type sequence", () => {
    const result = report();
    expect(result.sequence).toHaveLength(12);
    expect(result.sequence.map((entry) => entry.type)).toEqual([
      "transition", "action", "character", "dialogue",
      "scene_heading", "action", "character", "dialogue", "action",
      "character", "dialogue", "scene_heading",
    ]);
    expect(result.sequence[0]).toMatchObject({
      position: 1, elementIndex: 1, words: 2, excerpt: "FADE IN:",
    });
    expect(result.sequence[2].excerpt).toBe("NARRATOR (V.O.)");
    const transitions = new Map(
      result.sequenceTypeTransitions.map(
        (entry) => [`${entry.from}->${entry.to}`, entry.count]));
    expect(transitions.get("character->dialogue")).toBe(3);
    expect(transitions.get("dialogue->scene_heading")).toBe(2);
    expect(transitions.get("scene_heading->action")).toBe(1);
    expect(transitions.get("action->character")).toBe(3);
    // A shorter readout clamps at the stated size.
    const short = buildScreenplayOpeningDepthReport(SCRIPT, {
      sequenceElements: 3,
    });
    expect(short.sequence.map((entry) => entry.type)).toEqual([
      "transition", "action", "character",
    ]);
  });
});

describe("opening scenes", () => {
  it("rows the prelude and the opening scenes", () => {
    const rows = report().openingScenes;
    expect(rows.map((row) => row.sceneIndex)).toEqual([null, 1, 2, 3]);

    expect(rows[0]).toMatchObject({
      heading: null, actionBlocks: 1, actionWords: 9,
      spokenWords: 10, actionWordShare: 0.4737, speeches: 1,
      speakers: ["NARRATOR"], newSpeakers: ["NARRATOR"],
      openingElementType: "transition",
      closingElementType: "dialogue",
    });
    expect(rows[0].markerCategories).toEqual([
      "fade-in", "voice-over", "prologue-teaser", "black-and-sound",
    ]);

    expect(rows[1]).toMatchObject({
      sceneNumber: "1", heading: "INT. LIGHTHOUSE - NIGHT",
      interiorExterior: "INT", location: "LIGHTHOUSE",
      timeOfDay: "NIGHT", timeCategory: "night",
      elementRange: { start: 5, endExclusive: 12 },
      actionBlocks: 2, actionWords: 19, spokenWords: 8,
      actionWordShare: 0.7037, speeches: 2,
      speakers: ["MARA", "JON"], newSpeakers: ["MARA", "JON"],
      returningSpeakers: [], newLocation: true,
      openingElementType: "action", closingElementType: "dialogue",
      questions: 1, exclamations: 1,
    });
    expect(rows[1].firstSpeech).toMatchObject({
      speaker: "MARA", words: 5,
      excerpt: "Who left the lamp dark?",
    });
    expect(rows[1].markerCategories).toEqual(["title-credit"]);
    // climbs (movement), watching (gaze).
    expect(rows[1].actionCategoryCounts.movement).toBe(1);
    expect(rows[1].actionCategoryCounts.gaze).toBe(1);

    expect(rows[2]).toMatchObject({
      interiorExterior: "EXT", location: "HARBOR",
      timeOfDay: "DAWN", timeCategory: "twilight",
      actionWords: 9, spokenWords: 6, speeches: 1,
      newSpeakers: ["PRIYA"], newLocation: true,
    });
    expect(rows[2].markerCategories).toEqual(["off-screen"]);

    expect(rows[3]).toMatchObject({
      location: "BOAT", timeOfDay: "DAY", actionWords: 5,
      spokenWords: 3, speeches: 1, speakers: ["PRIYA"],
      newSpeakers: [], returningSpeakers: ["PRIYA"],
      newLocation: true,
    });
    for (const row of rows) {
      expect(row.lengthPages).toBeGreaterThan(0);
      expect(row.pageEstimate).not.toBeNull();
    }
  });

  it("reads the first speech in full", () => {
    expect(report().firstSpeech).toMatchObject({
      speaker: "NARRATOR",
      cueElement: 3,
      firstSpokenElement: 4,
      sceneIndex: null,
      extension: "(V.O.)",
      extensionKind: "voice-over",
      words: 10,
      blocks: 1,
      questions: 0,
      exclamations: 0,
      elementsBefore: 4,
      printedWordsBefore: 14,
      actionWordsBefore: 9,
    });
  });
});

describe("introductions and markers", () => {
  it("profiles who the opening introduces, and how", () => {
    const result = report();
    expect(result.introductions.map((entry) => entry.speaker))
      .toEqual(["NARRATOR", "MARA", "JON", "PRIYA"]);
    expect(result.laterSpeakers).toEqual([]);
    const [narrator, mara, jon, priya] = result.introductions;
    expect(narrator).toMatchObject({
      firstCueElement: 3, firstSceneIndex: null,
      firstExtensionKind: "voice-over",
      speechesInOpening: 1, spokenWordsInOpening: 10,
      speechesTotal: 1, spokenWordsTotal: 10,
      shareOfSpokenWordsTotal: 0.3125, firstSpeechWords: 10,
      namedInActionBeforeFirstCue: false,
      capsIntroductionBeforeFirstCue: false,
    });
    expect(mara).toMatchObject({
      firstCueElement: 7, firstSceneIndex: 1,
      firstExtensionKind: "none",
      speechesInOpening: 1, spokenWordsInOpening: 5,
      speechesTotal: 2, spokenWordsTotal: 10,
      shareOfSpokenWordsTotal: 0.3125, firstSpeechWords: 5,
      namedInActionBeforeFirstCue: true,
      capsIntroductionBeforeFirstCue: true,
    });
    expect(jon).toMatchObject({
      firstCueElement: 10, namedInActionBeforeFirstCue: true,
      capsIntroductionBeforeFirstCue: false,
      spokenWordsTotal: 3,
    });
    expect(priya).toMatchObject({
      firstCueElement: 14, firstSceneIndex: 2,
      firstExtensionKind: "off-screen",
      speechesInOpening: 2, spokenWordsInOpening: 9,
      namedInActionBeforeFirstCue: false,
      capsIntroductionBeforeFirstCue: false,
    });
  });

  it("lists opening markers with spans into their source", () => {
    const result = report();
    expect(result.markers).toHaveLength(7);
    expect(result.markers.map((marker) => [
      marker.elementIndex, marker.category,
    ])).toEqual([
      [0, "prologue-teaser"],
      [1, "fade-in"],
      [2, "black-and-sound"],
      [2, "black-and-sound"],
      [3, "voice-over"],
      [6, "title-credit"],
      [14, "off-screen"],
    ]);
    for (const marker of result.markers) {
      const element = SCRIPT.elements[marker.elementIndex];
      const source = marker.source === "character-extension"
        ? element.extension ?? ""
        : element.text;
      expect(source.slice(marker.start, marker.end))
        .toBe(marker.evidence);
      expect(marker.inOpeningSequence).toBe(true);
    }
    const voiceOver = result.markers.find(
      (marker) => marker.category === "voice-over");
    expect(voiceOver).toMatchObject({
      source: "character-extension", evidence: "V.O.",
    });
    expect(extractScreenplayOpeningMarkers(SCRIPT))
      .toEqual(result.markers);

    const rows = new Map(
      result.markerRows.map((row) => [row.category, row]));
    expect(result.markerRows).toHaveLength(11);
    expect(rows.get("black-and-sound")).toMatchObject({
      openingMatches: 2, restMatches: 0, totalMatches: 2,
      openingElements: 1, firstOpeningElementIndex: 2,
    });
    expect(rows.get("fade-in")).toMatchObject({
      openingMatches: 1, firstOpeningElementIndex: 1,
    });
    expect(rows.get("dream-vision")).toMatchObject({
      openingMatches: 0, totalMatches: 0,
      firstOpeningElementIndex: null,
    });
  });

  it("reads declared labels inside the opening", () => {
    expect(report().declaredLabels).toEqual([
      {
        elementIndex: 0,
        type: "section",
        depth: 1,
        text: "Cold Open",
        isActSection: false,
        markerCategories: ["prologue-teaser"],
      },
    ]);
  });
});

describe("windows and observations", () => {
  it("compares the opening with the rest", () => {
    const result = report();
    expect(result.windows.openingSequence).toMatchObject({
      elements: 20, printingElements: 19, scenes: 3,
      actionBlocks: 5, actionWords: 42, spokenWords: 27,
      actionWordShare: 0.6087, speeches: 5, speakers: 4,
      meanActionBlockWords: 8.4, meanSpeechWords: 5.4,
      questionsPer100SpokenWords: 3.7037,
      exclamationsPer100SpokenWords: 3.7037,
      markerMatches: 7,
      interiorScenes: 2, exteriorScenes: 1, intExtScenes: 0,
      // DAWN reads as a day scene in the heading parser.
      dayScenes: 2, nightScenes: 1,
    });
    expect(result.windows.rest).toMatchObject({
      elements: 4, scenes: 1, actionBlocks: 1, actionWords: 5,
      spokenWords: 5, actionWordShare: 0.5, speeches: 1,
      speakers: 1, meanActionBlockWords: 5, meanSpeechWords: 5,
      questionsPer100SpokenWords: 0, markerMatches: 0,
      exteriorScenes: 1, dayScenes: 1,
    });
    expect(result.windows.whole).toMatchObject({
      elements: 24, scenes: 4, actionWords: 47, spokenWords: 32,
      speeches: 6, speakers: 4,
    });
    expect(result.openingMinusRest).toMatchObject({
      actionWordShare: 0.1087,
      meanActionBlockWords: 3.4,
      meanSpeechWords: 0.4,
      questionsPer100SpokenWords: 3.7037,
    });
    // The one-page script fits the default ten-page window whole.
    expect(result.windows.openingPages).toEqual(result.windows.whole);
  });

  it("observes factual shapes only", () => {
    const observations = report().observations;
    expect(observations.map((o) => o.code)).toEqual([
      "prelude-before-first-scene",
      "speech-before-first-scene",
      "voice-over-first-speech",
      "title-credit-marker-in-opening",
      "prologue-teaser-label-in-opening",
      "all-speakers-introduced-in-opening",
    ]);
    expect(observations[1].names).toEqual(["NARRATOR"]);
    expect(observations[5].names)
      .toEqual(["NARRATOR", "MARA", "JON", "PRIYA"]);
  });

  it("shrinks the page window with a tighter page estimate", () => {
    const result = buildScreenplayOpeningDepthReport(SCRIPT, {
      openingPages: 1,
      linesPerPage: 20,
    });
    expect(result.summary.pageCount).toBeGreaterThan(1);
    expect(result.summary.elementsInOpeningPages)
      .toBeLessThan(SCRIPT.elements.length);
    expect(result.windows.openingPages.elements)
      .toBe(result.summary.elementsInOpeningPages);
    expect(result.windows.openingPages.scenes)
      .toBe(result.summary.scenesStartingInOpeningPages);
  });
});

describe("classifyScreenplayOpeningText", () => {
  it("matches categories with spans, longest phrase winning", () => {
    const text = "FADE IN FROM BLACK. A title card over black.";
    const matches = classifyScreenplayOpeningText(text);
    // "fade in from black" contains "fade in" and "over black"
    // is its own match; the contained "fade in" is not recounted.
    expect(matches.map((match) => match.category)).toEqual([
      "fade-in", "title-credit", "black-and-sound",
    ]);
    expect(matches[0].evidence).toBe("FADE IN FROM BLACK");
    for (const match of matches) {
      expect(text.slice(match.start, match.end)).toBe(match.evidence);
    }
  });

  it("reads time, dream, montage, and address language", () => {
    const matches = classifyScreenplayOpeningText(
      "FLASHBACK - a dream sequence. MONTAGE. She speaks to camera.",
    );
    expect(matches.map((match) => match.category)).toEqual([
      "time-shift", "dream-vision", "montage", "direct-address",
    ]);
    const establishing = classifyScreenplayOpeningText(
      "An establishing shot of the harbor at dawn.",
    );
    expect(establishing.map((match) => match.category))
      .toEqual(["establishing"]);
    expect(classifyScreenplayOpeningText("The table.")).toEqual([]);
    // Word boundaries: "dreamy" and "credits" inside other words
    // do not match; standalone "credits" does.
    expect(classifyScreenplayOpeningText("A dreamy, creditworthy card."))
      .toEqual([]);
  });

  it("masks notes and emphasis without moving spans", () => {
    const text = "She [[check]] **fades in** from the fog.";
    const matches = classifyScreenplayOpeningText(text);
    expect(matches).toHaveLength(1);
    expect(matches[0].category).toBe("fade-in");
    expect(text.slice(matches[0].start, matches[0].end))
      .toBe(matches[0].evidence);
    expect(matches[0].evidence).toContain("fades in");
  });

  it("classifies extensions and excerpts", () => {
    expect(screenplayOpeningExtensionKind("(V.O.)")).toBe("voice-over");
    expect(screenplayOpeningExtensionKind("(O.S.)")).toBe("off-screen");
    expect(screenplayOpeningExtensionKind("(O.C.)")).toBe("off-screen");
    expect(screenplayOpeningExtensionKind("(CONT'D)")).toBe("other");
    expect(screenplayOpeningExtensionKind(null)).toBe("none");
    expect(screenplayOpeningExtensionKind("")).toBe("none");

    expect(screenplayOpeningExcerpt("  Rain   on\nthe  harbor. "))
      .toBe("Rain on the harbor.");
    expect(screenplayOpeningExcerpt("[[note]] **Bold** line."))
      .toBe("Bold line.");
    const long = screenplayOpeningExcerpt(
      Array.from({ length: 40 }, () => "word").join(" "), 20);
    expect(long.length).toBeLessThanOrEqual(20);
    expect(long.endsWith("…")).toBe(true);
  });
});

describe("extraction edge cases", () => {
  const edge: ScreenplayScript = {
    titlePage: [],
    elements: [
      { type: "dialogue", text: "Orphan line." }, // 0
      { type: "scene_heading", text: "INT. ROOM - DAY" }, // 1
      { type: "character", text: "@Mara Vance" }, // 2
      { type: "lyrics", text: "Sing it low tonight." }, // 3
      { type: "character", text: "GHOST" }, // 4 cue, no dialogue
      { type: "action", text: "MARA VANCE crosses to GHOST." }, // 5
      { type: "character", text: "MARA VANCE" }, // 6
      { type: "dialogue", text: "Back again?" }, // 7
    ],
  };

  it("groups speakers, counts orphans and empty cues", () => {
    const result = buildScreenplayOpeningDepthReport(edge);
    expect(result.summary).toMatchObject({
      scenes: 1, speakers: 2, speeches: 2,
      orphanSpokenBlocks: 1, cuesWithoutSpeech: 1,
      firstSpeechSpeaker: "Mara Vance",
    });
    expect(result.firstSpeech).toMatchObject({
      speaker: "Mara Vance", firstSpokenElement: 3, words: 4,
    });
    const [mara, ghost] = result.introductions;
    expect(mara).toMatchObject({
      speaker: "Mara Vance", speechesTotal: 2, spokenWordsTotal: 6,
      namedInActionBeforeFirstCue: false,
    });
    expect(ghost).toMatchObject({
      speaker: "GHOST", speechesTotal: 0, firstSpeechWords: null,
    });
    // The single scene is the whole opening window.
    expect(result.observations.map((o) => o.code))
      .toContain("opening-covers-whole-script");
  });

  it("can leave lyrics uncounted as speech", () => {
    const result = buildScreenplayOpeningDepthReport(edge, {
      includeLyrics: false,
    });
    expect(result.summary).toMatchObject({
      speeches: 1, cuesWithoutSpeech: 2,
      firstSpeechSpeaker: "Mara Vance",
    });
    expect(result.firstSpeech?.firstSpokenElement).toBe(7);
    expect(result.method.join(" ")).toContain(
      "Lyrics are not counted");
  });

  it("reads a parsed Fountain script end to end", () => {
    const script = parseFountain([
      "Title: Harbor Light",
      "Author: Jane Example",
      "",
      "FADE IN:",
      "",
      "INT. KITCHEN - NIGHT",
      "",
      "MARA (30s) pours coffee. Rain on the window.",
      "",
      "MARA",
      "You came back?",
      "",
      "EXT. STREET - DAY",
      "",
      "JON enters, shaking off rain.",
      "",
      "JON",
      "I said I would.",
      "",
    ].join("\n"));
    const result = buildScreenplayOpeningDepthReport(script, {
      openingScenes: 1,
    });
    expect(result.titlePage.hasTitle).toBe(true);
    expect(result.summary).toMatchObject({
      scenes: 2, speakers: 2, firstSpeechSpeaker: "MARA",
    });
    expect(result.markers.map((marker) => marker.category))
      .toContain("fade-in");
    expect(result.introductions[0]).toMatchObject({
      speaker: "MARA",
      namedInActionBeforeFirstCue: true,
      capsIntroductionBeforeFirstCue: true,
    });
    expect(result.laterSpeakers).toEqual(["JON"]);
    expect(result.observations.map((o) => o.code)).toContain(
      "first-speech-contains-question");
  });

  it("flags a long silence and a dialogue-free first scene", () => {
    const longAction = Array.from({ length: 160 }, () => "rain")
      .join(" ");
    const result = buildScreenplayOpeningDepthReport({
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "EXT. FIELD - DAY" },
        { type: "action", text: `${longAction}.` },
        { type: "scene_heading", text: "INT. BARN - DAY" },
        { type: "character", text: "MARA" },
        { type: "dialogue", text: "Finally." },
      ],
    });
    expect(result.summary.actionWordsBeforeFirstSpeech).toBe(160);
    expect(result.observations.map((o) => o.code)).toContain(
      "long-silence-before-first-speech");
    expect(result.observations.map((o) => o.code)).toContain(
      "first-scene-dialogue-free");
    // A higher threshold silences that observation.
    const patient = buildScreenplayOpeningDepthReport(
      {
        titlePage: [],
        elements: [
          { type: "scene_heading", text: "EXT. FIELD - DAY" },
          { type: "action", text: `${longAction}.` },
          { type: "character", text: "MARA" },
          { type: "dialogue", text: "Finally." },
        ],
      },
      { longSilenceActionWords: 500 },
    );
    expect(patient.observations.map((o) => o.code)).not.toContain(
      "long-silence-before-first-speech");
  });
});

describe("empty and degenerate scripts", () => {
  it("reports zeroes without dividing by them", () => {
    const result = buildScreenplayOpeningDepthReport({
      titlePage: [],
      elements: [],
    });
    expect(result.summary).toMatchObject({
      elements: 0, scenes: 0, speakers: 0, speeches: 0,
      openingSequenceElements: 0, openingShareOfElements: 0,
      firstSceneHeading: null, firstSpeechSpeaker: null,
      elementsBeforeFirstSpeech: null,
    });
    expect(result.firstSpeech).toBeNull();
    expect(result.openingScenes).toEqual([]);
    expect(result.introductions).toEqual([]);
    expect(result.windows.whole.meanSpeechWords).toBeNull();
    expect(result.observations.map((o) => o.code))
      .toEqual(["empty-script"]);
    const sheet = renderScreenplayOpeningDepthReport(result);
    expect(sheet).toContain("Elements: 0");
    expect(sheet).toContain("No scenes in the script.");
    expect(sheet).toContain("Nothing appears: the script is empty.");
  });

  it("reads a script with no scene headings", () => {
    const result = buildScreenplayOpeningDepthReport({
      titlePage: [],
      elements: [
        { type: "action", text: "Rain on the harbor." },
        { type: "character", text: "MARA" },
        { type: "dialogue", text: "Still here." },
      ],
    });
    expect(result.summary).toMatchObject({
      scenes: 0, openingScenesActual: 0,
      openingSequenceElements: 3, preludeElements: 3,
    });
    expect(result.openingScenes).toHaveLength(1);
    expect(result.openingScenes[0].sceneIndex).toBeNull();
    expect(result.observations.map((o) => o.code))
      .toContain("no-scene-headings");
  });

  it("reads an action-only opening", () => {
    const result = buildScreenplayOpeningDepthReport({
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "EXT. HARBOR - DAWN" },
        { type: "action", text: "A bell rings in the fog." },
      ],
    });
    expect(result.summary.speeches).toBe(0);
    expect(result.firstSpeech).toBeNull();
    expect(result.observations.map((o) => o.code)).toContain(
      "no-speech");
    expect(result.windows.openingSequence.actionWordShare).toBe(1);
  });

  it("is deterministic and does not mutate the script", () => {
    const snapshot = JSON.stringify(SCRIPT);
    const first = buildScreenplayOpeningDepthReport(SCRIPT);
    const second = buildScreenplayOpeningDepthReport(SCRIPT);
    expect(first).toEqual(second);
    expect(JSON.stringify(SCRIPT)).toBe(snapshot);
  });
});

describe("taxonomy and rendering", () => {
  it("exports a reproducible taxonomy with no duplicate phrases", () => {
    expect(SCREENPLAY_OPENING_MARKER_CATEGORIES).toHaveLength(11);
    expect(SCREENPLAY_OPENING_MARKER_CATEGORY_DEFS).toHaveLength(11);
    const seen = new Map<string, string>();
    for (const def of SCREENPLAY_OPENING_MARKER_CATEGORY_DEFS) {
      expect(def.phrases.length).toBeGreaterThan(4);
      for (const phrase of def.phrases) {
        expect(seen.has(phrase)).toBe(false);
        seen.set(phrase, def.category);
      }
    }
  });

  it("renders a Markdown sheet with no advice", () => {
    const sheet = renderScreenplayOpeningDepthReport(report());
    expect(sheet).toContain("# Opening depth — how the script begins");
    expect(sheet).toContain(
      "Elements: 24 · Scenes: 4 · Speakers: 4 · Speeches: 6");
    expect(sheet).toMatch(
      /\| speech \| 4 \| prelude \| 1\.[0-9]+ \| 14 \| Mara kept/);
    expect(sheet).toContain(
      "| 1 — INT. LIGHTHOUSE - NIGHT | 19 | 8 | 70% | 2 | " +
        "MARA, JON | action | dialogue |");
    expect(sheet).toContain(
      "| MARA | 7 | 1 | — | 1 / 2 | 5 / 10 | yes | yes |");
    expect(sheet).toContain("| Black / sound first | 2 | 0 | 2 | 2 |");
    expect(sheet).toContain(
      "| Opening sequence | 20 | 3 | 42 | 27 | 61% | 5 | 4 |");
    expect(sheet).toContain("Opening minus rest: action share +0.1087");
    expect(sheet).toContain("## Observations");
    expect(sheet).toContain("## Method");
    expect(sheet).not.toMatch(/recommend|should|verdict|grade:/i);
  });

  it("honours render caps and section switches", () => {
    const result = report();
    const capped = renderScreenplayOpeningDepthReport(result, {
      maxScenes: 2,
      maxIntroductions: 1,
      maxFirsts: 3,
    });
    expect(capped).toContain("…and 2 more scene row(s).");
    expect(capped).toContain("…and 3 more introduction(s).");
    expect(capped).toContain("…and 7 more first(s).");
    const bare = renderScreenplayOpeningDepthReport(result, {
      includeFirsts: false,
      includeScenes: false,
      includeIntroductions: false,
      includeObservations: false,
    });
    expect(bare).not.toContain("## First appearances");
    expect(bare).not.toContain("## Opening scenes");
    expect(bare).not.toContain("## Introductions in the opening");
    expect(bare).not.toContain("## Observations");
    expect(bare).toContain("## Opening markers");
  });
});
