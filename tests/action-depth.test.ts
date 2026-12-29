// Tests for src/screenplay/actionDepth.ts (wave 21 / lane 5):
// the action lines as prose — shape, sentences, grammar surface,
// staging categories, caps introductions, runs, scene balance,
// speaker mentions, repetition, and thirds. Descriptive only: no
// score, grade, or advice anywhere in the output.
import { describe, expect, it } from "vitest";
import { parseFountain } from "../src/screenplay/fountain";
import type { ScreenplayScript } from "../src/screenplay/fountain";
import {
  SCREENPLAY_ACTION_BANDS,
  SCREENPLAY_ACTION_CAPS_EXCLUSIONS,
  SCREENPLAY_ACTION_DEPTH_CATEGORIES,
  SCREENPLAY_ACTION_DEPTH_CATEGORY_DEFS,
  SCREENPLAY_ACTION_OPENING_KINDS,
  SCREENPLAY_ACTION_PAST_MARKERS,
  SCREENPLAY_ACTION_PRESENT_MARKERS,
  analyzeScreenplayActionText,
  buildScreenplayActionDepthReport,
  classifyScreenplayActionLine,
  extractScreenplayActionBlocks,
  renderScreenplayActionDepthReport,
  screenplayActionBand,
  screenplayActionCapsTokens,
  screenplayActionGrammar,
  screenplayActionOpeningKind,
  splitScreenplayActionSentences,
} from "../src/screenplay/actionDepth";

// Hand-counted fixture: 24 elements, 5 scenes (+ prelude), 8 action
// blocks, 92 action words, 33 spoken words, 18 action sentences,
// 23 category matches, 7 caps occurrences, 1 caps candidate (WREN).
const SCRIPT: ScreenplayScript = {
  titlePage: [],
  elements: [
    { type: "action", text: "Rain hammers the harbor. A bell rings somewhere in the fog." }, // 0 prelude, 11 words
    { type: "character", text: "NARRATOR", extension: "(V.O.)" }, // 1
    { type: "dialogue", text: "Mara kept the lighthouse log." }, // 2 (5)
    { type: "scene_heading", text: "INT. LIGHTHOUSE - DAY", sceneNumber: "1" }, // 3
    { type: "action", text: "MARA (30s) climbs the stairs, lantern in hand. JON waits below, watching the door." }, // 4 (14)
    { type: "character", text: "MARA" }, // 5
    { type: "dialogue", text: "The lamp is dark again." }, // 6 (5)
    { type: "action", text: "She opens the lamp housing. Oil smells of salt and smoke." }, // 7 (11)
    { type: "character", text: "JON" }, // 8
    { type: "dialogue", text: "Then we light it together." }, // 9 (5)
    { type: "scene_heading", text: "EXT. HARBOR - DUSK" }, // 10
    { type: "action", text: "JON hauls rope across the dock. WREN (20s) waves from a boat. Gulls cry overhead." }, // 11 (15)
    { type: "action", text: "Suddenly the boat rocks. Water slaps the hull." }, // 12 (8)
    { type: "character", text: "PRIYA" }, // 13
    { type: "dialogue", text: "Cast off before the tide turns." }, // 14 (6)
    { type: "scene_heading", text: "INT. BOAT - NIGHT" }, // 15
    { type: "action", text: "CLOSE ON the compass. PRIYA steers through black water, remembering the channel. She knows every rock by heart" }, // 16 (18, unterminated)
    { type: "character", text: "PRIYA" }, // 17
    { type: "dialogue", text: "Hold her steady." }, // 18 (3)
    { type: "action", text: "The engine coughs, then dies. Silence." }, // 19 (6)
    { type: "character", text: "JON" }, // 20
    { type: "dialogue", text: "We drift, then." }, // 21 (3)
    { type: "scene_heading", text: "INT. EMPTY ROOM - DAY" }, // 22
    { type: "action", text: "Dust on the sill. A chair faces the wall." }, // 23 (9)
  ],
};
// A fifth scene with dialogue and no action, appended in a variant
// below so the main fixture's thirds stay hand-countable.
const WITH_QUIET_SCENE: ScreenplayScript = {
  titlePage: [],
  elements: [
    ...SCRIPT.elements,
    { type: "scene_heading", text: "EXT. HARBOR - DAWN" }, // 24
    { type: "character", text: "MARA" }, // 25
    { type: "dialogue", text: "Dawn already." }, // 26 (2)
    { type: "character", text: "JON" }, // 27
    { type: "dialogue", text: "We made it home." }, // 28 (4)
  ],
};

function report() {
  return buildScreenplayActionDepthReport(SCRIPT);
}

describe("summary", () => {
  it("counts blocks, balance, sentences, and markers", () => {
    const result = report();
    expect(result.descriptiveOnly).toBe(true);
    expect(result.summary).toEqual({
      elements: 24,
      scenes: 4,
      speakers: 4,
      speeches: 6,
      actionBlocks: 8,
      actionWords: 92,
      spokenWords: 27,
      dialogueWords: 27,
      lyricsWords: 0,
      actionWordShare: 0.7731,
      actionFormattedLines: 11,
      meanBlockWords: 11.5,
      medianBlockWords: 11,
      longestBlockWords: 18,
      shortestBlockWords: 6,
      sentences: 18,
      meanSentenceWords: 5.1111,
      longestSentenceWords: 8,
      unterminatedSentences: 1,
      blocksWithMatches: 8,
      matchesTotal: 23,
      matchesPer100ActionWords: 25,
      capsOccurrences: 7,
      capsDistinctTokens: 6,
      capsCandidates: 1,
      introductionForms: 2,
      presentMarkers: 14,
      pastMarkers: 0,
      continuousMarkers: 0,
      passiveMarkers: 0,
      adverbLy: 1,
      dominantTense: "present",
      blocksByDominantTense: { present: 8, past: 0, tied: 0, none: 0 },
      actionRuns: 7,
      longestRunBlocks: 2,
      longestRunWords: 23,
      longestDialogueFreeActionWords: 23,
      scenesOpeningWithAction: 4,
      scenesClosingWithAction: 1,
      scenesWithoutAction: 0,
      actionOnlyScenes: 1,
      orphanSpokenBlocks: 0,
      cuesWithoutSpeech: 0,
    });
  });

  it("totals every category, zeroes included", () => {
    const rows = report().categories;
    expect(rows).toHaveLength(12);
    const byCategory = new Map(rows.map((row) => [row.category, row]));
    expect(byCategory.get("entrance-exit")).toMatchObject({ matches: 0, blocks: 0 });
    expect(byCategory.get("movement")).toMatchObject({ matches: 3, blocks: 3 });
    expect(byCategory.get("gesture-body")).toMatchObject({ matches: 2, blocks: 2 });
    expect(byCategory.get("gaze")).toMatchObject({ matches: 2, blocks: 2 });
    expect(byCategory.get("object-handling")).toMatchObject({ matches: 2, blocks: 2 });
    expect(byCategory.get("sound")).toMatchObject({ matches: 4, blocks: 3 });
    expect(byCategory.get("environment")).toMatchObject({ matches: 4, blocks: 2 });
    expect(byCategory.get("impact-violence")).toMatchObject({ matches: 2, blocks: 2 });
    expect(byCategory.get("camera-direction")).toMatchObject({ matches: 1, blocks: 1 });
    expect(byCategory.get("internal-state")).toMatchObject({ matches: 2, blocks: 1 });
    expect(byCategory.get("time-passage")).toMatchObject({ matches: 1, blocks: 1 });
    expect(byCategory.get("speech-in-action")).toMatchObject({ matches: 0, blocks: 0 });
    expect(rows.reduce((sum, row) => sum + row.matches, 0)).toBe(23);
    expect(byCategory.get("sound")?.shareOfMatches).toBe(0.1739);
    expect(byCategory.get("sound")?.matchesPer100ActionWords).toBe(4.3478);
  });

  it("bands blocks and reads their openings", () => {
    const result = report();
    expect(result.bands).toEqual([
      { band: "micro", blocks: 0, words: 0, shareOfBlocks: 0, shareOfActionWords: 0 },
      { band: "brief", blocks: 5, words: 45, shareOfBlocks: 0.625, shareOfActionWords: 0.4891 },
      { band: "standard", blocks: 3, words: 47, shareOfBlocks: 0.375, shareOfActionWords: 0.5109 },
      { band: "long", blocks: 0, words: 0, shareOfBlocks: 0, shareOfActionWords: 0 },
      { band: "wall", blocks: 0, words: 0, shareOfBlocks: 0, shareOfActionWords: 0 },
    ]);
    const openings = new Map(
      result.openings.map((row) => [row.kind, row.blocks]));
    expect(openings.get("caps-name")).toBe(2);
    expect(openings.get("camera")).toBe(1);
    expect(openings.get("pronoun")).toBe(1);
    expect(openings.get("article")).toBe(1);
    expect(openings.get("time-adverbial")).toBe(1);
    expect(openings.get("capitalized")).toBe(2);
    expect(openings.get("lowercase")).toBe(0);
    expect(openings.get("none")).toBe(0);
  });

  it("spreads action words across thirds by element position", () => {
    expect(report().thirds).toEqual([
      { third: 1, actionBlocks: 3, actionWords: 36, shareOfActionWords: 0.3913 },
      { third: 2, actionBlocks: 2, actionWords: 23, shareOfActionWords: 0.25 },
      { third: 3, actionBlocks: 3, actionWords: 33, shareOfActionWords: 0.3587 },
    ]);
  });
});

describe("blocks", () => {
  it("extracts blocks with scene, position, and shape", () => {
    const blocks = extractScreenplayActionBlocks(SCRIPT);
    expect(blocks).toHaveLength(8);
    expect(blocks[0]).toMatchObject({
      index: 0, elementIndex: 0, sceneIndex: null, sceneNumber: null,
      position: "prelude", words: 11, sentenceCount: 2,
      band: "brief", openingWord: "Rain", openingKind: "capitalized",
      mentionedSpeakers: [],
    });
    expect(blocks[1]).toMatchObject({
      elementIndex: 4, sceneIndex: 1, sceneNumber: "1",
      heading: "INT. LIGHTHOUSE - DAY", position: "scene-opening",
      isSceneOpening: true, isSceneClosing: false,
      beforeFirstSpeech: true, words: 14, band: "standard",
      openingKind: "caps-name",
      mentionedSpeakers: ["MARA", "JON"],
      capsTokenNames: ["MARA", "JON"],
    });
    expect(blocks[2]).toMatchObject({
      elementIndex: 7, position: "between-speeches",
      betweenSpeeches: true, openingKind: "pronoun",
    });
    expect(blocks[4]).toMatchObject({
      elementIndex: 12, position: "before-first-speech",
      openingKind: "time-adverbial",
    });
    expect(blocks[5]).toMatchObject({
      elementIndex: 16, sceneIndex: 3, position: "scene-opening",
      openingKind: "camera", words: 18, sentenceCount: 3,
      unterminatedSentences: 1, longestSentenceWords: 8,
      mentionedSpeakers: ["PRIYA"],
    });
    expect(blocks[5].categories).toEqual([
      "movement", "camera-direction", "internal-state",
    ]);
    expect(blocks[7]).toMatchObject({
      elementIndex: 23, sceneIndex: 4, position: "scene-opening",
      isSceneOpening: true, isSceneClosing: true,
      beforeFirstSpeech: false, afterLastSpeech: false,
    });
  });

  it("keeps match and caps spans indexing into the block text", () => {
    for (const block of report().blocks) {
      for (const match of block.matches) {
        expect(block.text.slice(match.start, match.end))
          .toBe(match.evidence);
      }
      for (const token of block.capsTokens) {
        expect(block.text.slice(token.start, token.end)).toBe(token.token);
      }
      for (const sentence of block.sentences) {
        expect(block.text.slice(sentence.start, sentence.end))
          .toBe(sentence.text);
      }
    }
  });

  it("groups consecutive action into runs", () => {
    const runs = report().runs;
    expect(runs).toHaveLength(7);
    const joined = runs.find((run) => run.blocks === 2);
    expect(joined).toEqual({
      blockIndexes: [3, 4],
      elementIndexes: [11, 12],
      sceneIndex: 2,
      blocks: 2,
      words: 23,
      sentences: 5,
    });
  });
});

describe("scenes and speakers", () => {
  it("rows the prelude and each scene with its balance", () => {
    const scenes = report().scenes;
    expect(scenes.map((row) => row.sceneIndex)).toEqual([null, 1, 2, 3, 4]);
    expect(scenes[0]).toMatchObject({
      actionBlocks: 1, actionWords: 11, spokenWords: 5,
      actionWordShare: 0.6875, speeches: 1, speakers: ["NARRATOR"],
    });
    expect(scenes[1]).toMatchObject({
      sceneNumber: "1", heading: "INT. LIGHTHOUSE - DAY",
      actionBlocks: 2, actionWords: 25, spokenWords: 10,
      actionWordShare: 0.7143, speeches: 2, speakers: ["MARA", "JON"],
      meanBlockWords: 12.5, longestBlockWords: 14,
      openingElementType: "action", closingElementType: "dialogue",
      opensWithAction: true, closesWithAction: false,
      capsOccurrences: 2,
    });
    expect(scenes[1].categoryCounts.movement).toBe(1);
    expect(scenes[1].bandCounts).toEqual({
      micro: 0, brief: 1, standard: 1, long: 0, wall: 0,
    });
    expect(scenes[2]).toMatchObject({
      actionBlocks: 2, actionWords: 23, spokenWords: 6, speeches: 1,
    });
    expect(scenes[3]).toMatchObject({
      actionBlocks: 2, actionWords: 24, spokenWords: 6,
      unterminatedSentences: 1,
    });
    expect(scenes[4]).toMatchObject({
      actionBlocks: 1, actionWords: 9, spokenWords: 0,
      actionWordShare: 1, speeches: 0, actionOnly: true,
      opensWithAction: true, closesWithAction: true,
    });
  });

  it("profiles who action names, and in what order", () => {
    const speakers = report().speakers;
    expect(speakers.map((speaker) => speaker.speaker))
      .toEqual(["NARRATOR", "MARA", "JON", "PRIYA"]);
    const [narrator, mara, jon, priya] = speakers;
    expect(narrator).toMatchObject({
      speeches: 1, spokenWords: 5, actionMentions: 0,
      actionBlocksNaming: 0, firstActionMentionElement: null,
      firstCueElement: 1, introductionOrder: "never-named-in-action",
    });
    expect(mara).toMatchObject({
      speeches: 1, spokenWords: 5, actionMentions: 1,
      actionBlocksNaming: 1, scenesNamedInAction: [1],
      firstActionMentionElement: 4, firstCueElement: 5,
      introductionOrder: "action-first", capsNamedBlocks: 1,
      introductionElements: [4],
    });
    expect(mara.coMentionedWith).toEqual([{ speaker: "JON", blocks: 1 }]);
    expect(jon).toMatchObject({
      speeches: 2, spokenWords: 8, actionMentions: 2,
      actionBlocksNaming: 2, scenesNamedInAction: [1, 2],
      introductionOrder: "action-first", introductionElements: [],
    });
    expect(priya).toMatchObject({
      speeches: 2, spokenWords: 9, actionMentions: 1,
      firstActionMentionElement: 16, firstCueElement: 13,
      introductionOrder: "speech-first",
    });
    expect(priya.categoryCounts["internal-state"]).toBe(2);
    expect(priya.categoryCounts["camera-direction"]).toBe(1);
  });

  it("lists caps candidates as tokens, not people", () => {
    expect(report().capsCandidates).toEqual([
      {
        token: "WREN",
        occurrences: 1,
        blocks: 1,
        scenes: [2],
        firstElementIndex: 11,
        introductionElements: [11],
      },
    ]);
  });

  it("observes factual shapes only", () => {
    const observations = report().observations;
    expect(observations.map((o) => o.code)).toEqual([
      "scene-action-only",
      "camera-direction-present",
      "internal-state-present",
      "caps-candidate",
      "speaker-never-named-in-action",
    ]);
    expect(observations[0].refs).toEqual([4]);
    expect(observations[3].names).toEqual(["WREN"]);
    expect(observations[4].names).toEqual(["NARRATOR"]);
  });

  it("adds a dialogue-only scene without disturbing the rest", () => {
    const result = buildScreenplayActionDepthReport(WITH_QUIET_SCENE);
    expect(result.summary).toMatchObject({
      elements: 29, scenes: 5, speeches: 8, spokenWords: 33,
      actionBlocks: 8, actionWords: 92, scenesWithoutAction: 1,
      scenesOpeningWithAction: 4,
    });
    expect(result.scenes[5]).toMatchObject({
      sceneIndex: 5, actionBlocks: 0, spokenWords: 6,
      actionWordShare: 0, noAction: true,
      openingElementType: "character",
    });
    expect(result.observations.map((o) => o.code)).toContain(
      "scene-without-action");
  });
});

describe("classifyScreenplayActionLine", () => {
  it("matches categories with spans, longest phrase winning", () => {
    const text = "MARA walks in, picks up the letter, and whispers.";
    const matches = classifyScreenplayActionLine(text);
    // "walks in" is entrance-exit; the contained "walks" movement
    // match is not counted again.
    expect(matches.map((match) => match.category)).toEqual([
      "entrance-exit", "object-handling", "speech-in-action",
    ]);
    expect(matches[0].evidence).toBe("walks in");
    for (const match of matches) {
      expect(text.slice(match.start, match.end)).toBe(match.evidence);
    }
  });

  it("reads camera and internal-state language as surface shapes", () => {
    const matches = classifyScreenplayActionLine(
      "CLOSE ON her hands. She remembers the winter and decides.",
    );
    expect(matches.map((match) => match.category)).toEqual([
      "camera-direction", "internal-state", "internal-state",
    ]);
    const wide = classifyScreenplayActionLine("A wide shot of the harbor.");
    expect(wide.map((match) => match.category))
      .toEqual(["camera-direction"]);
    expect(classifyScreenplayActionLine("The table.")).toEqual([]);
  });

  it("masks notes and emphasis without moving spans", () => {
    const text = "She [[check this]] **opens** the door.";
    const matches = classifyScreenplayActionLine(text);
    expect(matches).toHaveLength(1);
    expect(matches[0].category).toBe("object-handling");
    expect(text.slice(matches[0].start, matches[0].end))
      .toBe(matches[0].evidence);
    expect(matches[0].evidence).toContain("opens");
  });
});

describe("splitScreenplayActionSentences", () => {
  it("splits on terminal punctuation and keeps fragments", () => {
    const sentences = splitScreenplayActionSentences(
      "Rain. Silence! Who is there? A long pause...",
    );
    expect(sentences.map((sentence) => sentence.terminal)).toEqual([
      "period", "exclamation", "question", "ellipsis",
    ]);
    expect(sentences.map((sentence) => sentence.words))
      .toEqual([1, 1, 3, 3]);
    const fragment = splitScreenplayActionSentences("MARA alone");
    expect(fragment).toHaveLength(1);
    expect(fragment[0]).toMatchObject({
      text: "MARA alone", words: 2, terminal: "none",
      unterminated: true,
    });
  });

  it("does not split abbreviations, initials, or decimals", () => {
    const sentences = splitScreenplayActionSentences(
      "Dr. Ellis meets J. R. Hart at 3.5 knots, e.g. slowly. Then silence.",
    );
    expect(sentences).toHaveLength(2);
    expect(sentences[0].text).toContain("Dr. Ellis");
    expect(sentences[1].text).toBe("Then silence.");
  });

  it("absorbs closing quotes and breaks lines at fragments", () => {
    const quoted = splitScreenplayActionSentences(
      'She reads the sign: "No entry." Then she waits.',
    );
    expect(quoted).toHaveLength(2);
    expect(quoted[0].text).toContain('"No entry."');
    const lines = splitScreenplayActionSentences(
      "MARA at the window\nRain on the glass\nShe turns.",
    );
    expect(lines.map((sentence) => sentence.text)).toEqual([
      "MARA at the window", "Rain on the glass", "She turns.",
    ]);
    expect(lines.map((sentence) => sentence.unterminated))
      .toEqual([true, true, false]);
    expect(splitScreenplayActionSentences("")).toEqual([]);
    expect(splitScreenplayActionSentences("[[only a note]]")).toEqual([]);
  });
});

describe("grammar surface", () => {
  it("counts tense, voice, and punctuation markers", () => {
    const present = screenplayActionGrammar(
      "She is walking slowly. The door is lit, and she knows it!",
    );
    expect(present).toMatchObject({
      continuousMarkers: 1,
      passiveMarkers: 1,
      exclamations: 1,
      adverbLy: 1,
      dominantTense: "present",
    });
    // is, is, knows. The passive participle "lit" is also a past
    // form, so the marker counts overlap by design.
    expect(present.presentMarkers).toBe(3);
    expect(present.pastMarkers).toBe(1);

    const past = screenplayActionGrammar(
      "She walked home. He had taken the letter and wept.",
    );
    // walked, had, taken? no: taken is a participle, not in the
    // past list; wept is. walked + had + wept = 3.
    expect(past.pastMarkers).toBe(3);
    expect(past.presentMarkers).toBe(0);
    expect(past.dominantTense).toBe("past");
    expect(past.passiveMarkers).toBe(0);
  });

  it("reads passive and continuous shapes through adverbs", () => {
    const grammar = screenplayActionGrammar(
      "The letter was quietly taken. She was slowly turning.",
    );
    expect(grammar.passiveMarkers).toBe(1);
    expect(grammar.continuousMarkers).toBe(1);
    expect(grammar.adverbLy).toBe(2);
  });

  it("counts quotes, numbers, and dashes; skips non-adverb -ly", () => {
    const grammar = screenplayActionGrammar(
      'The sign reads "HARBOR 1912" — only family nearby, 3 boats.',
    );
    expect(grammar.quotedSpans).toBe(1);
    expect(grammar.dashes).toBe(1);
    expect(grammar.numbers).toBe(2);
    // only / family are excluded; nearby does not end in -ly.
    expect(grammar.adverbLy).toBe(0);
    expect(screenplayActionGrammar("The table by the wall.")
      .dominantTense).toBe("none");
    const tied = screenplayActionGrammar("She walks. She walked.");
    expect(tied.dominantTense).toBe("tied");
  });
});

describe("bands, openings, and caps", () => {
  it("bands by the resolved thresholds, clamping options", () => {
    expect(screenplayActionBand(4)).toBe("micro");
    expect(screenplayActionBand(5)).toBe("brief");
    expect(screenplayActionBand(12)).toBe("brief");
    expect(screenplayActionBand(13)).toBe("standard");
    expect(screenplayActionBand(34)).toBe("standard");
    expect(screenplayActionBand(35)).toBe("long");
    expect(screenplayActionBand(74)).toBe("long");
    expect(screenplayActionBand(75)).toBe("wall");
    // microMaxWords clamps to 10.
    expect(screenplayActionBand(10, { microMaxWords: 99 })).toBe("micro");
    expect(screenplayActionBand(11, { microMaxWords: 99 })).toBe("brief");
    // NaN falls back to the default long threshold.
    expect(screenplayActionBand(35, { longMinWords: Number.NaN }))
      .toBe("long");
    // A wall threshold below the long threshold empties "long".
    expect(screenplayActionBand(40, { wallMinWords: 20 })).toBe("wall");
  });

  it("reads opening shapes in precedence order", () => {
    expect(screenplayActionOpeningKind("MARA enters.")).toBe("caps-name");
    expect(screenplayActionOpeningKind("CLOSE ON the door.")).toBe("camera");
    expect(screenplayActionOpeningKind("We see the harbor.")).toBe("camera");
    expect(screenplayActionOpeningKind("She waits.")).toBe("pronoun");
    expect(screenplayActionOpeningKind("The door opens.")).toBe("article");
    expect(screenplayActionOpeningKind("Suddenly, rain."))
      .toBe("time-adverbial");
    expect(screenplayActionOpeningKind("Rain falls.")).toBe("capitalized");
    expect(screenplayActionOpeningKind("rain falls.")).toBe("lowercase");
    expect(screenplayActionOpeningKind("1912. The harbor.")).toBe("number");
    expect(screenplayActionOpeningKind("")).toBe("none");
    expect(screenplayActionOpeningKind("[[note]]")).toBe("none");
  });

  it("finds caps tokens and the introduction form", () => {
    const tokens = screenplayActionCapsTokens(
      "MARA (30s) meets WREN (late 20s) by the BANG of a door. I wait.",
    );
    expect(tokens.map((token) => token.token))
      .toEqual(["MARA", "WREN", "BANG"]);
    expect(tokens.map((token) => token.introductionForm))
      .toEqual([true, true, false]);
    // capsMinLetters clamps to 6 at most, so MARA drops out at 99.
    expect(screenplayActionCapsTokens("MARA waits.", {
      capsMinLetters: 99,
    })).toEqual([]);
    // Mixed-case tails are not caps tokens.
    expect(screenplayActionCapsTokens("McDONALD waits.")).toEqual([]);
  });

  it("analyzes one text without script context", () => {
    const shape = analyzeScreenplayActionText(
      "MARA (30s) opens the letter. Silence.",
    );
    expect(shape).toMatchObject({
      words: 6,
      sentenceCount: 2,
      band: "brief",
      openingKind: "caps-name",
      categories: ["object-handling", "sound"],
    });
    expect(shape.categoryCounts["object-handling"]).toBe(1);
    expect(shape.capsTokens[0]).toMatchObject({
      token: "MARA", introductionForm: true,
    });
  });
});

describe("repetition", () => {
  const repetitive: ScreenplayScript = {
    titlePage: [],
    elements: [
      { type: "scene_heading", text: "INT. HOUSE - DAY" },
      { type: "action", text: "The door closes. MARA waits by the window." },
      { type: "action", text: "The door closes. JON waits by the window." },
      { type: "action", text: "The door closes again. Silence." },
    ],
  };

  it("lists repeated phrases, duplicate sentences, and openings", () => {
    const result = buildScreenplayActionDepthReport(repetitive);
    const phrase = result.repeatedPhrases.find(
      (entry) => entry.phrase === "the door closes");
    expect(phrase).toMatchObject({ occurrences: 3, blockIndexes: [0, 1, 2] });
    expect(result.duplicateSentences).toEqual([
      {
        normalized: "the door closes",
        example: "The door closes.",
        occurrences: 2,
        blockIndexes: [0, 1],
      },
    ]);
    expect(result.repeatedOpeningWords).toEqual([
      { word: "the", blocks: 3 },
    ]);
    // A higher threshold empties the phrase list.
    const stricter = buildScreenplayActionDepthReport(repetitive, {
      repeatedPhraseMinCount: 4,
    });
    expect(stricter.repeatedPhrases).toEqual([]);
  });

  it("runs join across notes but not across printing elements", () => {
    const withNote: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. HOUSE - DAY" },
        { type: "action", text: "Rain." },
        { type: "note", text: "keep" },
        { type: "action", text: "Wind." },
        { type: "transition", text: "CUT TO:" },
        { type: "action", text: "Snow." },
      ],
    };
    const result = buildScreenplayActionDepthReport(withNote);
    expect(result.runs.map((run) => run.blockIndexes))
      .toEqual([[0, 1], [2]]);
    expect(result.summary.actionRuns).toBe(2);
  });
});

describe("extraction edge cases", () => {
  const edge: ScreenplayScript = {
    titlePage: [],
    elements: [
      { type: "dialogue", text: "Orphan line." }, // 0
      { type: "scene_heading", text: "INT. ROOM - DAY" }, // 1
      { type: "character", text: "@Mara Vance" }, // 2
      { type: "dialogue", text: "First part." }, // 3
      { type: "character", text: "GHOST" }, // 4 cue, no dialogue
      { type: "action", text: "MARA crosses to GHOST by the door." }, // 5
      { type: "character", text: "MARA VANCE" }, // 6
      { type: "lyrics", text: "Sing it low tonight." }, // 7
    ],
  };

  it("groups speakers, counts orphans, and names first tokens", () => {
    const result = buildScreenplayActionDepthReport(edge);
    expect(result.summary).toMatchObject({
      speakers: 2,
      speeches: 2,
      orphanSpokenBlocks: 1,
      cuesWithoutSpeech: 1,
      dialogueWords: 4,
      lyricsWords: 4,
      spokenWords: 8,
    });
    const [mara, ghost] = result.speakers;
    expect(mara).toMatchObject({
      speaker: "Mara Vance",
      speeches: 2,
      actionMentions: 1,
      introductionOrder: "speech-first",
    });
    expect(ghost).toMatchObject({
      speaker: "GHOST",
      speeches: 0,
      actionMentions: 1,
      introductionOrder: "named-but-never-speaks",
    });
    expect(result.blocks[0]).toMatchObject({
      position: "between-speeches",
      mentionedSpeakers: ["Mara Vance", "GHOST"],
    });
  });

  it("can leave lyrics uncounted in the balance", () => {
    const result = buildScreenplayActionDepthReport(edge, {
      includeLyrics: false,
    });
    expect(result.summary).toMatchObject({
      speeches: 1, spokenWords: 4, cuesWithoutSpeech: 2,
    });
    expect(result.method.join(" ")).toContain("Lyrics are not counted");
  });

  it("reads a parsed Fountain script end to end", () => {
    const script = parseFountain([
      "INT. KITCHEN - NIGHT",
      "",
      "MARA (30s) pours coffee. Rain on the window.",
      "",
      "MARA",
      "You came back.",
      "",
      "JON enters, shaking off rain.",
      "",
      "JON",
      "I said I would.",
      "",
    ].join("\n"));
    const result = buildScreenplayActionDepthReport(script);
    expect(result.summary.actionBlocks).toBe(2);
    expect(result.summary.speeches).toBe(2);
    expect(result.speakers[0]).toMatchObject({
      speaker: "MARA", introductionOrder: "action-first",
      introductionElements: [1],
    });
    expect(result.blocks[1].categories).toContain("entrance-exit");
  });

  it("flags long blocks and past-tense dominance as observations", () => {
    const longText = Array.from({ length: 40 }, () => "word").join(" ");
    const result = buildScreenplayActionDepthReport({
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. ROOM - DAY" },
        { type: "action", text: `${longText}.` },
        { type: "action", text: "She walked home and wept. He had left." },
      ],
    });
    expect(result.blocks[0].band).toBe("long");
    expect(result.observations.map((o) => o.code)).toContain(
      "long-action-block");
    expect(result.observations.map((o) => o.code)).toContain(
      "past-markers-exceed-present");
    expect(result.summary.dominantTense).toBe("past");
  });
});

describe("empty and degenerate scripts", () => {
  it("reports zeroes without dividing by them", () => {
    const result = buildScreenplayActionDepthReport({
      titlePage: [],
      elements: [],
    });
    expect(result.summary.actionBlocks).toBe(0);
    expect(result.summary.actionWordShare).toBe(0);
    expect(result.summary.meanBlockWords).toBeNull();
    expect(result.summary.dominantTense).toBe("none");
    expect(result.scenes).toEqual([]);
    expect(result.speakers).toEqual([]);
    expect(result.thirds.map((row) => row.actionWords)).toEqual([0, 0, 0]);
    expect(result.observations.map((o) => o.code)).toEqual(["no-action"]);
    const sheet = renderScreenplayActionDepthReport(result);
    expect(sheet).toContain("Action blocks: 0");
    expect(sheet).toContain("No speakers in the script.");
    expect(sheet).toContain("No scenes in the script.");
  });

  it("reads an action-only script", () => {
    const result = buildScreenplayActionDepthReport({
      titlePage: [],
      elements: [
        { type: "action", text: "Rain on the harbor." },
        { type: "action", text: "A bell rings." },
      ],
    });
    expect(result.summary).toMatchObject({
      scenes: 0, speeches: 0, actionBlocks: 2, actionWordShare: 1,
    });
    expect(result.scenes).toHaveLength(1);
    expect(result.scenes[0].sceneIndex).toBeNull();
    expect(result.observations.map((o) => o.code))
      .toEqual(["action-only-script"]);
  });

  it("is deterministic and does not mutate the script", () => {
    const snapshot = JSON.stringify(SCRIPT);
    const first = buildScreenplayActionDepthReport(SCRIPT);
    const second = buildScreenplayActionDepthReport(SCRIPT);
    expect(first).toEqual(second);
    expect(JSON.stringify(SCRIPT)).toBe(snapshot);
  });
});

describe("taxonomy and rendering", () => {
  it("exports a reproducible taxonomy with no duplicate phrases", () => {
    expect(SCREENPLAY_ACTION_DEPTH_CATEGORIES).toHaveLength(12);
    expect(SCREENPLAY_ACTION_DEPTH_CATEGORY_DEFS).toHaveLength(12);
    expect(SCREENPLAY_ACTION_BANDS).toHaveLength(5);
    expect(SCREENPLAY_ACTION_OPENING_KINDS).toHaveLength(9);
    const seen = new Map<string, string>();
    for (const def of SCREENPLAY_ACTION_DEPTH_CATEGORY_DEFS) {
      expect(def.phrases.length).toBeGreaterThan(20);
      for (const phrase of def.phrases) {
        expect(seen.has(phrase)).toBe(false);
        seen.set(phrase, def.category);
      }
    }
    expect(SCREENPLAY_ACTION_PRESENT_MARKERS.length).toBeGreaterThan(100);
    expect(SCREENPLAY_ACTION_PAST_MARKERS).toContain("wept");
    expect(SCREENPLAY_ACTION_CAPS_EXCLUSIONS).toContain("CLOSE");
  });

  it("renders a Markdown sheet with no advice", () => {
    const sheet = renderScreenplayActionDepthReport(report());
    expect(sheet).toContain(
      "# Action depth — the lines between the dialogue");
    expect(sheet).toContain(
      "Action blocks: 8 · Action words: 92 · Spoken words: 27");
    expect(sheet).toContain("| Sound | 4 | 3 | 17% | 4.3478 |");
    expect(sheet).toContain("| brief | 5 | 45 | 63% |");
    expect(sheet).toContain("Openings: caps-name 2 · camera 1");
    expect(sheet).toContain(
      "| 1 — INT. LIGHTHOUSE - DAY | 2 | 25 | 10 | 71% | action | dialogue |");
    expect(sheet).toContain(
      "| MARA | 1 | 5 | 1 | 1 | action-first |");
    expect(sheet).toContain("| WREN | 1 | 1 | 11 | yes |");
    expect(sheet).toContain("## Observations");
    expect(sheet).toContain("## Method");
    expect(sheet).not.toMatch(/recommend|should|verdict|grade:/i);
  });

  it("honours render caps and section switches", () => {
    const result = report();
    const capped = renderScreenplayActionDepthReport(result, {
      maxScenes: 2,
      maxSpeakers: 1,
      maxCapsCandidates: 0,
    });
    expect(capped).toContain("…and 3 more scene(s).");
    expect(capped).toContain("…and 3 more speaker(s).");
    expect(capped).toContain("…and 1 more caps candidate(s).");
    const bare = renderScreenplayActionDepthReport(result, {
      includeScenes: false,
      includeSpeakers: false,
      includeObservations: false,
    });
    expect(bare).not.toContain("## Scenes");
    expect(bare).not.toContain("## Speakers named in action");
    expect(bare).not.toContain("## Observations");
    expect(bare).toContain("## Categories");
  });
});
