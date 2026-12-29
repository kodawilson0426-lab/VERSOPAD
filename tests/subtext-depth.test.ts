// Tests for src/screenplay/subtextDepth.ts (wave 18 / lane 5):
// screenplay-native subtext surface signals across dialogue,
// parentheticals, action beats, cue extensions, and exchange shape.
// Descriptive only: no score, grade, or advice anywhere in the output.
import { describe, expect, it } from "vitest";
import { parseFountain } from "../src/screenplay/fountain";
import type { ScreenplayScript } from "../src/screenplay/fountain";
import {
  SCREENPLAY_ACTION_SIGNAL_CATEGORIES,
  SCREENPLAY_PARENTHETICAL_SIGNAL_CATEGORIES,
  SCREENPLAY_SPEECH_SIGNAL_CATEGORIES,
  SCREENPLAY_SUBTEXT_SIGNAL_DEFS,
  buildScreenplaySubtextReport,
  classifyScreenplayActionBeat,
  classifyScreenplayParenthetical,
  extractScreenplaySpeeches,
  renderScreenplaySubtextReport,
  screenplayExtensionKind,
  screenplaySpeechSignals,
} from "../src/screenplay/subtextDepth";

// Hand-counted fixture: 34 elements, 3 scenes (+ prelude), 11 speeches,
// 3 speakers, 80 dialogue words, 18 speech signals, 3 parenthetical
// signals, 6 action signals, 3 counterpoints, 1 hanging question.
const SCRIPT: ScreenplayScript = {
  titlePage: [],
  elements: [
    { type: "action", text: "Rain on the awning." }, // 0 prelude
    { type: "character", text: "NARRATOR", extension: "(V.O.)" }, // 1
    { type: "dialogue", text: "I never said it out loud." }, // 2
    { type: "scene_heading", text: "INT. HOUSE - KITCHEN - DAY", sceneNumber: "1" }, // 3
    { type: "action", text: "MARA pours coffee. Her hands shake." }, // 4
    { type: "character", text: "MARA" }, // 5
    { type: "parenthetical", text: "(beat)" }, // 6
    { type: "dialogue", text: "I'm fine. Really, Jon, I'm fine." }, // 7
    { type: "character", text: "JON" }, // 8
    { type: "dialogue", text: "You were gone three winters, Mara. Three winters I kept the porch light burning and told the neighbors you were coming home." }, // 9 (22 words)
    { type: "action", text: "Silence. MARA looks away." }, // 10
    { type: "character", text: "MARA" }, // 11
    { type: "dialogue", text: "Fine." }, // 12 brief reply
    { type: "character", text: "JON" }, // 13
    { type: "dialogue", text: "Did you read the letter I left on the table?" }, // 14
    { type: "character", text: "MARA" }, // 15
    { type: "dialogue", text: "Why would I read it?" }, // 16 question for question
    { type: "action", text: "JON folds the letter. He won't meet her eyes." }, // 17
    { type: "character", text: "JON" }, // 18
    { type: "parenthetical", text: "(whispering)" }, // 19
    { type: "dialogue", text: "Get out of my kitchen—" }, // 20
    { type: "character", text: "MARA" }, // 21
    { type: "dialogue", text: "—if that's what you want..." }, // 22
    { type: "scene_heading", text: "EXT. PORCH - NIGHT" }, // 23
    { type: "action", text: "The porch light hums." }, // 24
    { type: "character", text: "MARA", extension: "(O.S.)" }, // 25
    { type: "dialogue", text: "I love you. I hate that I still—" }, // 26
    { type: "character", text: "JON" }, // 27
    { type: "parenthetical", text: "(laughing)" }, // 28
    { type: "dialogue", text: "He's dead, Mara. Say it plain." }, // 29
    { type: "character", text: "MARA" }, // 30
    { type: "dialogue", text: "Maybe I just... I don't know." }, // 31
    { type: "scene_heading", text: "INT. EMPTY ROOM - DAY" }, // 32
    { type: "action", text: "Dust." }, // 33
  ],
};

function report() {
  return buildScreenplaySubtextReport(SCRIPT);
}

describe("summary", () => {
  it("counts speeches, channels, and exchange shapes", () => {
    const result = report();
    expect(result.descriptiveOnly).toBe(true);
    expect(result.summary).toEqual({
      elements: 34,
      scenes: 3,
      speeches: 11,
      speakers: 3,
      dialogueWords: 80,
      actionElements: 6,
      actionWords: 28,
      parentheticals: 3,
      orphanDialogueBlocks: 0,
      cuesWithoutDialogue: 0,
      questions: 2,
      hangingQuestions: 1,
      interruptions: 3,
      trailingOff: 2,
      briefReplies: 1,
      signalsTotal: 27,
      speechSignals: 18,
      parentheticalSignals: 3,
      actionSignals: 6,
      speechesWithSignals: 10,
      speechSignalShare: 0.9091,
      signalsPer100DialogueWords: 22.5,
      actionBeatsBetweenSpeeches: 2,
      silenceBeatsBetweenSpeeches: 1,
      counterpoints: 3,
      dualSpeeches: 0,
      voiceOverSpeeches: 1,
      offScreenSpeeches: 1,
      continuedSpeeches: 0,
    });
  });

  it("totals every category across its channel, zeroes included", () => {
    const rows = report().signalsByCategory;
    expect(rows).toHaveLength(27);
    const byCategory = new Map(rows.map((row) => [row.category, row]));
    expect(byCategory.get("denial")).toMatchObject({ count: 1, carriers: 1, channel: "dialogue" });
    expect(byCategory.get("minimizer")).toMatchObject({ count: 3, carriers: 2 });
    expect(byCategory.get("name-address")).toMatchObject({ count: 3, carriers: 3 });
    expect(byCategory.get("interruption")).toMatchObject({ count: 3, carriers: 3 });
    expect(byCategory.get("trailing-off")).toMatchObject({ count: 2, carriers: 2 });
    expect(byCategory.get("hedge")).toMatchObject({ count: 2, carriers: 1 });
    expect(byCategory.get("stated-feeling")).toMatchObject({ count: 2, carriers: 1 });
    expect(byCategory.get("question-for-question")).toMatchObject({ count: 1, channel: "structure" });
    expect(byCategory.get("brief-reply")).toMatchObject({ count: 1, channel: "structure" });
    expect(byCategory.get("deflection")).toMatchObject({ count: 0, carriers: 0 });
    expect(byCategory.get("echo")).toMatchObject({ count: 0 });
    expect(byCategory.get("beat-pause")).toMatchObject({ count: 1, channel: "parenthetical" });
    expect(byCategory.get("soft-delivery")).toMatchObject({ count: 1 });
    expect(byCategory.get("emotion-direction")).toMatchObject({ count: 1 });
    expect(byCategory.get("silence")).toMatchObject({ count: 1, channel: "action" });
    expect(byCategory.get("gaze")).toMatchObject({ count: 2, carriers: 2 });
    expect(byCategory.get("object-business")).toMatchObject({ count: 2, carriers: 2 });
    expect(byCategory.get("body-signal")).toMatchObject({ count: 1 });
    const total = rows.reduce((sum, row) => sum + row.count, 0);
    expect(total).toBe(27);
  });
});

describe("speeches", () => {
  it("extracts cues with scene, extension, and parentheticals", () => {
    const speeches = extractScreenplaySpeeches(SCRIPT);
    expect(speeches).toHaveLength(11);
    expect(speeches[0]).toMatchObject({
      speaker: "NARRATOR",
      extension: "(V.O.)",
      extensionKind: "voice-over",
      sceneIndex: null,
      sceneNumber: null,
      cueElementIndex: 1,
      words: 6,
      isQuestion: false,
    });
    expect(speeches[1]).toMatchObject({
      speaker: "MARA",
      sceneIndex: 1,
      sceneNumber: "1",
      elementIndexes: [5, 6, 7],
      dialogueElementIndexes: [7],
      words: 6,
    });
    expect(speeches[1].parentheticals).toHaveLength(1);
    expect(speeches[1].parentheticals[0].signals.map((s) => s.category))
      .toEqual(["beat-pause"]);
    expect(speeches[1].signals.map((s) => s.category)).toEqual([
      "minimizer", "minimizer", "name-address",
    ]);
    const brief = speeches[3];
    expect(brief.text).toBe("Fine.");
    expect(brief.signals.map((s) => s.category)).toEqual(["brief-reply"]);
    const cut = speeches[7];
    expect(cut.startsInterrupted).toBe(true);
    expect(cut.endsTrailingOff).toBe(true);
    expect(speeches[8]).toMatchObject({
      speaker: "MARA",
      extensionKind: "off-screen",
      sceneIndex: 2,
      sceneNumber: "2",
      endsInterrupted: true,
    });
  });

  it("keeps evidence spans indexing into the speech text", () => {
    for (const speech of report().speeches) {
      for (const signal of speech.signals) {
        if (signal.channel !== "dialogue") continue;
        if (signal.category === "repetition") continue;
        expect(speech.text.slice(signal.start, signal.end))
          .toBe(signal.evidence);
      }
    }
  });
});

describe("speaker profiles", () => {
  it("profiles each speaker descriptively", () => {
    const [mara, jon, narrator] = report().speakers;
    expect(mara).toMatchObject({
      speaker: "MARA",
      speeches: 6,
      words: 31,
      wordShare: 0.3875,
      meanSpeechWords: 5.1667,
      medianSpeechWords: 5.5,
      longestSpeechWords: 8,
      questions: 1,
      hangingQuestions: 0,
      briefReplies: 1,
      interruptedSpeeches: 1,
      trailingOffSpeeches: 1,
      speechesWithSignals: 6,
      signalShare: 1,
      signalsPer100Words: 45.1613,
      parentheticals: 1,
      offScreenSpeeches: 1,
      scenes: [1, 2],
      firstScene: 1,
      lastScene: 2,
    });
    expect(mara.signalCounts.minimizer).toBe(3);
    expect(mara.signalCounts["stated-feeling"]).toBe(2);
    expect(jon).toMatchObject({
      speaker: "JON",
      speeches: 4,
      words: 43,
      wordShare: 0.5375,
      meanSpeechWords: 10.75,
      medianSpeechWords: 8,
      longestSpeechWords: 22,
      questions: 1,
      hangingQuestions: 1,
      briefReplies: 0,
      interruptedSpeeches: 1,
      speechesWithSignals: 3,
      signalShare: 0.75,
      signalsPer100Words: 6.9767,
      parentheticals: 2,
      silenceAfter: 1,
      scenes: [1, 2],
    });
    expect(jon.parentheticalCounts["soft-delivery"]).toBe(1);
    expect(jon.parentheticalCounts["emotion-direction"]).toBe(1);
    expect(narrator).toMatchObject({
      speaker: "NARRATOR",
      speeches: 1,
      words: 6,
      voiceOverSpeeches: 1,
      scenes: [],
      firstScene: null,
      lastScene: null,
    });
    expect(narrator.signalCounts.denial).toBe(1);
  });
});

describe("scenes, dyads, transitions", () => {
  it("rows the prelude and each scene", () => {
    const scenes = report().scenes;
    expect(scenes.map((row) => row.sceneIndex)).toEqual([null, 1, 2, 3]);
    expect(scenes[0]).toMatchObject({
      speeches: 1, dialogueWords: 6, actionElements: 1,
      dialogueWordShare: 0.6,
    });
    expect(scenes[1]).toMatchObject({
      sceneNumber: "1",
      heading: "INT. HOUSE - KITCHEN - DAY",
      speeches: 7,
      speakers: ["MARA", "JON"],
      dialogueWords: 54,
      actionElements: 3,
      actionWords: 19,
      dialogueWordShare: 0.7397,
      parentheticals: 2,
      questions: 2,
      hangingQuestions: 1,
      interruptions: 2,
      briefReplies: 1,
      speechesWithSignals: 6,
      actionBeatsBetweenSpeeches: 2,
      silenceBeatsBetweenSpeeches: 1,
      counterpoints: 2,
    });
    expect(scenes[1].actionCounts.silence).toBe(1);
    expect(scenes[1].actionCounts.gaze).toBe(2);
    expect(scenes[2]).toMatchObject({
      speeches: 3, dialogueWords: 20, dialogueWordShare: 0.8333,
      interruptions: 1, counterpoints: 1,
    });
    expect(scenes[3]).toMatchObject({
      speeches: 0, dialogueWords: 0, dialogueWordShare: 0,
    });
  });

  it("builds the one dyad from handovers", () => {
    const dyads = report().dyads;
    expect(dyads).toHaveLength(1);
    expect(dyads[0]).toEqual({
      speakers: ["JON", "MARA"],
      exchanges: 8,
      words: [43, 31],
      firstWordShare: 0.5811,
      questions: [1, 1],
      briefReplies: [0, 1],
      interruptions: [1, 1],
      echoes: 0,
      questionForQuestion: 1,
      silenceBeatsBetween: 1,
      scenesTogether: [1, 2],
    });
  });

  it("classifies what sits between speeches", () => {
    const transitions = report().transitions;
    expect(transitions).toHaveLength(10);
    expect(transitions.map((t) => t.kind)).toEqual([
      "scene-break", "immediate", "action-between", "immediate",
      "immediate", "action-between", "immediate", "scene-break",
      "immediate", "immediate",
    ]);
    expect(transitions[2]).toMatchObject({
      fromSpeaker: "JON", toSpeaker: "MARA",
      actionElementIndexes: [10], actionWords: 4,
      silenceActionElements: 1,
    });
    expect(transitions[5]).toMatchObject({
      actionElementIndexes: [17], silenceActionElements: 0,
    });
    expect(transitions[7].sameSpeaker).toBe(true);
  });
});

describe("hanging questions, counterpoints, action beats", () => {
  it("lists the question met by a question", () => {
    expect(report().hangingQuestions).toEqual([
      {
        speechIndex: 4,
        speaker: "JON",
        sceneIndex: 1,
        text: "Did you read the letter I left on the table?",
        resolution: "question-for-question",
      },
    ]);
  });

  it("sets dialogue evidence against direction evidence", () => {
    const points = report().counterpoints;
    expect(points.map((point) => point.kind)).toEqual([
      "fine-vs-distress", "soft-vs-hard-words", "laughter-vs-grief-words",
    ]);
    expect(points[0]).toMatchObject({
      speaker: "MARA",
      dialogueEvidence: "I'm fine",
      directionEvidence: "hands shake",
      directionElementIndex: 4,
    });
    expect(points[1]).toMatchObject({
      speaker: "JON",
      dialogueEvidence: "Get out",
      directionEvidence: "whispering",
      directionElementIndex: 19,
    });
    expect(points[2]).toMatchObject({
      speaker: "JON",
      dialogueEvidence: "dead",
      directionEvidence: "laughing",
      directionElementIndex: 28,
    });
  });

  it("classifies action beats and names who is mentioned", () => {
    const beats = report().actionBeats;
    expect(beats.map((beat) => beat.elementIndex)).toEqual([4, 10, 17]);
    expect(beats[0].categories).toEqual(["object-business", "body-signal"]);
    expect(beats[0].mentionedSpeakers).toEqual(["MARA"]);
    expect(beats[0].betweenSpeeches).toBe(false);
    expect(beats[1].categories).toEqual(["silence", "gaze"]);
    expect(beats[1].betweenSpeeches).toBe(true);
    expect(beats[2].categories).toEqual(["gaze", "object-business"]);
    expect(beats[2].mentionedSpeakers).toEqual(["JON"]);
  });

  it("observes factual shapes only", () => {
    const observations = report().observations;
    expect(observations.map((o) => o.code)).toEqual([
      "scene-without-speeches", "speaker-voice-only",
    ]);
    expect(observations[0].refs).toEqual([3]);
    expect(observations[1].speakers).toEqual(["NARRATOR"]);
  });
});

describe("screenplaySpeechSignals", () => {
  it("matches the lexical categories with spans", () => {
    const text = "Never mind. Maybe I guess it doesn't matter, I mean—";
    const signals = screenplaySpeechSignals(text);
    const categories = signals.map((s) => s.category);
    expect(categories).toContain("deflection");
    expect(categories.filter((c) => c === "hedge")).toHaveLength(2);
    expect(categories).toContain("self-correction");
    expect(categories).toContain("interruption");
    for (const signal of signals) {
      expect(text.slice(signal.start, signal.end)).toBe(signal.evidence);
    }
  });

  it("counts a phrase inside a longer phrase once", () => {
    const signals = screenplaySpeechSignals("I love you and I don't know why.");
    expect(signals.filter((s) => s.category === "stated-feeling"))
      .toHaveLength(1);
    expect(signals.filter((s) => s.category === "hedge")).toHaveLength(1);
  });

  it("reads trailing off, interruption, and repetition", () => {
    const signals = screenplaySpeechSignals("No, no, no... wait—");
    expect(signals.filter((s) => s.category === "trailing-off"))
      .toHaveLength(1);
    expect(signals.filter((s) => s.category === "interruption"))
      .toHaveLength(1);
    const repetition = signals.filter((s) => s.category === "repetition");
    expect(repetition).toHaveLength(1);
    expect(repetition[0].evidence).toBe("no ×3");
    const pickedUp = screenplaySpeechSignals("—and then we left.");
    expect(pickedUp.map((s) => s.category)).toEqual(["interruption"]);
  });

  it("needs context for the structural categories", () => {
    const plain = screenplaySpeechSignals("Why the letter, Mara?");
    expect(plain.map((s) => s.category)).not.toContain("echo");
    expect(plain.map((s) => s.category)).not.toContain("name-address");
    const withContext = screenplaySpeechSignals("Why the letter, Mara?", {
      otherSpeakers: ["MARA"],
      previousOtherText: "Did you burn the letter by the river?",
    });
    const categories = withContext.map((s) => s.category);
    expect(categories).toContain("name-address");
    expect(categories).toContain("question-for-question");
    // Only "letter" is shared: below the default echo threshold of 2.
    expect(categories).not.toContain("echo");
    const echo = screenplaySpeechSignals(
      "The letter by the river, then.",
      { previousOtherText: "Did you burn the letter by the river?" },
    );
    const echoSignal = echo.find((s) => s.category === "echo");
    expect(echoSignal?.evidence).toBe("letter, river");
  });

  it("applies brief-reply thresholds and clamps options", () => {
    const context = { previousOtherWords: 20 };
    expect(screenplaySpeechSignals("Fine.", context)
      .map((s) => s.category)).toContain("brief-reply");
    expect(screenplaySpeechSignals("Fine, if you say so now.", context)
      .map((s) => s.category)).not.toContain("brief-reply");
    // briefReplyMaxWords clamps to 6, so a 6-word reply counts.
    expect(screenplaySpeechSignals("Fine, if you say so now.", context, {
      briefReplyMaxWords: 99,
    }).map((s) => s.category)).toContain("brief-reply");
    // NaN falls back to the default long-speech threshold of 15.
    expect(screenplaySpeechSignals("Fine.", { previousOtherWords: 14 }, {
      longSpeechMinWords: Number.NaN,
    }).map((s) => s.category)).not.toContain("brief-reply");
  });

  it("masks notes and emphasis without moving spans", () => {
    const text = "I'm [[check this]] **fine** today.";
    const signals = screenplaySpeechSignals(text);
    const minimizer = signals.find((s) => s.category === "minimizer");
    expect(minimizer).toBeDefined();
    expect(text.slice(minimizer!.start, minimizer!.end))
      .toBe(minimizer!.evidence);
    expect(minimizer!.evidence).toContain("fine");
  });
});

describe("parenthetical and action classifiers", () => {
  it("classifies parenthetical directions", () => {
    expect(classifyScreenplayParenthetical("(beat, whispering)")
      .map((s) => s.category)).toEqual(["beat-pause", "soft-delivery"]);
    expect(classifyScreenplayParenthetical("(to MARA, sharply)", ["MARA"])
      .map((s) => s.category)).toEqual(["raised-voice", "directed-address"]);
    expect(classifyScreenplayParenthetical("(to himself)")
      .map((s) => s.category)).toEqual(["aside"]);
    expect(classifyScreenplayParenthetical("(into the phone)")
      .map((s) => s.category)).toEqual(["directed-address"]);
    expect(classifyScreenplayParenthetical("(smiling)")).toHaveLength(1);
    expect(classifyScreenplayParenthetical("(re: the letter)")).toEqual([]);
  });

  it("classifies nonverbal action", () => {
    expect(classifyScreenplayActionBeat("Silence. She looks away.")
      .map((s) => s.category)).toEqual(["silence", "gaze"]);
    expect(classifyScreenplayActionBeat("He steps back and closes the door.")
      .map((s) => s.category)).toEqual(["touch-distance", "exit-avoidance"]);
    expect(classifyScreenplayActionBeat("Rain on the awning.")).toEqual([]);
  });

  it("reads cue extensions", () => {
    expect(screenplayExtensionKind("(V.O.)")).toBe("voice-over");
    expect(screenplayExtensionKind("(O.S.)")).toBe("off-screen");
    expect(screenplayExtensionKind("(O.C.)")).toBe("off-screen");
    expect(screenplayExtensionKind("(CONT'D)")).toBe("continued");
    expect(screenplayExtensionKind("(PRE-LAP)")).toBe("pre-lap");
    expect(screenplayExtensionKind("(FILTERED)")).toBe("other");
    expect(screenplayExtensionKind(undefined)).toBe("none");
    expect(screenplayExtensionKind(null)).toBe("none");
  });
});

describe("extraction edge cases", () => {
  const edge: ScreenplayScript = {
    titlePage: [],
    elements: [
      { type: "dialogue", text: "Orphan line." }, // 0
      { type: "scene_heading", text: "INT. ROOM - DAY" }, // 1
      { type: "character", text: "@Mara" }, // 2
      { type: "dialogue", text: "First part." }, // 3
      { type: "note", text: "keep" }, // 4 does not break the speech
      { type: "dialogue", text: "Second part." }, // 5
      { type: "character", text: "MARA", extension: "(CONT'D)", dual: true }, // 6
      { type: "lyrics", text: "Sing it low." }, // 7
      { type: "character", text: "GHOST" }, // 8 cue with no dialogue
      { type: "action", text: "A door closes." }, // 9
    ],
  };

  it("groups speakers case-insensitively and keeps dual/continued", () => {
    const speeches = extractScreenplaySpeeches(edge);
    expect(speeches).toHaveLength(2);
    expect(speeches[0]).toMatchObject({
      speaker: "Mara",
      text: "First part.\nSecond part.",
      dialogueElementIndexes: [3, 5],
      words: 4,
      lines: 2,
    });
    expect(speeches[1]).toMatchObject({
      speaker: "Mara",
      extensionKind: "continued",
      dual: true,
      lyricsElementIndexes: [7],
    });
    const result = buildScreenplaySubtextReport(edge);
    expect(result.summary).toMatchObject({
      speeches: 2,
      speakers: 1,
      orphanDialogueBlocks: 1,
      cuesWithoutDialogue: 1,
      continuedSpeeches: 1,
      dualSpeeches: 1,
    });
    expect(result.observations.map((o) => o.code)).toEqual([
      "orphan-dialogue", "cue-without-dialogue",
    ]);
  });

  it("can leave lyrics uncounted", () => {
    const speeches = extractScreenplaySpeeches(edge, { includeLyrics: false });
    expect(speeches).toHaveLength(1);
    const result = buildScreenplaySubtextReport(edge, {
      includeLyrics: false,
    });
    expect(result.summary.cuesWithoutDialogue).toBe(2);
    expect(result.method.join(" ")).toContain("Lyrics are not counted");
  });

  it("reads a parsed Fountain script end to end", () => {
    const script = parseFountain([
      "INT. KITCHEN - NIGHT",
      "",
      "MARA",
      "(beat)",
      "I'm fine...",
      "",
      "JON",
      "Are you?",
      "",
    ].join("\n"));
    const result = buildScreenplaySubtextReport(script);
    expect(result.summary.speeches).toBe(2);
    expect(result.summary.questions).toBe(1);
    // Jon's question is the last speech of the scene.
    expect(result.hangingQuestions).toHaveLength(1);
    expect(result.hangingQuestions[0].resolution)
      .toBe("no-next-speech-in-scene");
    expect(result.observations.map((o) => o.code))
      .toContain("question-without-next-speech");
  });
});

describe("question resolutions", () => {
  function scriptOf(elements: ScreenplayScript["elements"]) {
    return buildScreenplaySubtextReport({ titlePage: [], elements });
  }

  it("distinguishes answered, after-silence, and self-continued", () => {
    const answered = scriptOf([
      { type: "scene_heading", text: "INT. ROOM - DAY" },
      { type: "character", text: "MARA" },
      { type: "dialogue", text: "Ready?" },
      { type: "character", text: "JON" },
      { type: "dialogue", text: "Ready." },
    ]);
    expect(answered.hangingQuestions).toEqual([]);

    const afterSilence = scriptOf([
      { type: "scene_heading", text: "INT. ROOM - DAY" },
      { type: "character", text: "MARA" },
      { type: "dialogue", text: "Ready?" },
      { type: "action", text: "Silence." },
      { type: "character", text: "JON" },
      { type: "dialogue", text: "Ready." },
    ]);
    expect(afterSilence.hangingQuestions[0].resolution)
      .toBe("answered-after-silence");

    const selfContinued = scriptOf([
      { type: "scene_heading", text: "INT. ROOM - DAY" },
      { type: "character", text: "MARA" },
      { type: "dialogue", text: "Ready?" },
      { type: "character", text: "MARA" },
      { type: "dialogue", text: "I asked myself that." },
    ]);
    expect(selfContinued.hangingQuestions[0].resolution)
      .toBe("self-continued");
  });

  it("options move the structural thresholds", () => {
    const echoing = buildScreenplaySubtextReport(SCRIPT, {
      echoMinSharedWords: 1,
    });
    // "Why would I read it?" now echoes "read" from Jon's question.
    const echoRow = echoing.signalsByCategory
      .find((row) => row.category === "echo");
    expect(echoRow?.count).toBeGreaterThanOrEqual(1);
    const noBrief = buildScreenplaySubtextReport(SCRIPT, {
      longSpeechMinWords: 30,
    });
    expect(noBrief.summary.briefReplies).toBe(0);
  });
});

describe("empty and degenerate scripts", () => {
  it("reports zeroes without dividing by them", () => {
    const result = buildScreenplaySubtextReport({
      titlePage: [],
      elements: [],
    });
    expect(result.summary.speeches).toBe(0);
    expect(result.summary.speechSignalShare).toBe(0);
    expect(result.summary.signalsPer100DialogueWords).toBe(0);
    expect(result.speakers).toEqual([]);
    expect(result.scenes).toEqual([]);
    expect(result.dyads).toEqual([]);
    expect(result.observations.map((o) => o.code)).toEqual(["no-speeches"]);
    const sheet = renderScreenplaySubtextReport(result);
    expect(sheet).toContain("Speeches: 0");
    expect(sheet).toContain("No speakers in the script.");
  });

  it("is deterministic and does not mutate the script", () => {
    const snapshot = JSON.stringify(SCRIPT);
    const first = buildScreenplaySubtextReport(SCRIPT);
    const second = buildScreenplaySubtextReport(SCRIPT);
    expect(first).toEqual(second);
    expect(JSON.stringify(SCRIPT)).toBe(snapshot);
  });
});

describe("taxonomy and rendering", () => {
  it("exports a reproducible taxonomy", () => {
    expect(SCREENPLAY_SPEECH_SIGNAL_CATEGORIES).toHaveLength(15);
    expect(SCREENPLAY_PARENTHETICAL_SIGNAL_CATEGORIES).toHaveLength(6);
    expect(SCREENPLAY_ACTION_SIGNAL_CATEGORIES).toHaveLength(6);
    expect(SCREENPLAY_SUBTEXT_SIGNAL_DEFS).toHaveLength(27);
    const categories = SCREENPLAY_SUBTEXT_SIGNAL_DEFS.map((d) => d.category);
    expect(new Set(categories).size).toBe(27);
    for (const def of SCREENPLAY_SUBTEXT_SIGNAL_DEFS) {
      if (def.channel === "structure" ||
          def.category === "trailing-off" ||
          def.category === "interruption" ||
          def.category === "repetition" ||
          def.category === "name-address") {
        expect(def.phrases).toEqual([]);
      } else {
        expect(def.phrases.length).toBeGreaterThan(0);
      }
    }
  });

  it("renders a Markdown sheet with no advice", () => {
    const sheet = renderScreenplaySubtextReport(report());
    expect(sheet).toContain(
      "# Subtext depth — signals in dialogue, direction, and action");
    expect(sheet).toContain("Speeches: 11 · Speakers: 3 · Scenes: 3");
    expect(sheet).toContain("Signals: 27 (dialogue/structure 18");
    expect(sheet).toContain("| Minimizer | dialogue | 3 | 2 | 11% |");
    expect(sheet).toContain("| MARA | 6 | 31 | 1 | 0 | 1 | 1 | 6 (100%) |");
    expect(sheet).toContain("| 1 — INT. HOUSE - KITCHEN - DAY | 7 | 54 | 74% | 1 | 1 | 2 |");
    expect(sheet).toContain("| JON / MARA | 8 | 43 / 31 | 58% | 0 | 1 | 1 |");
    expect(sheet).toContain("## Hanging questions");
    expect(sheet).toContain("question-for-question");
    expect(sheet).toContain("## Counterpoints");
    expect(sheet).toContain("fine-vs-distress");
    expect(sheet).toContain("## Observations");
    expect(sheet).toContain("## Method");
    expect(sheet).not.toMatch(/recommend|should|verdict|grade:/i);
  });

  it("honours render caps and section switches", () => {
    const result = report();
    const capped = renderScreenplaySubtextReport(result, {
      maxSpeakers: 1,
      maxScenes: 2,
      maxDyads: 0,
    });
    expect(capped).toContain("…and 2 more speaker(s).");
    expect(capped).toContain("…and 2 more scene(s).");
    expect(capped).toContain("…and 1 more dyad(s).");
    const bare = renderScreenplaySubtextReport(result, {
      includeScenes: false,
      includeDyads: false,
      includeObservations: false,
    });
    expect(bare).not.toContain("## Scenes");
    expect(bare).not.toContain("## Dyads");
    expect(bare).not.toContain("## Observations");
    expect(bare).toContain("## Speakers");
  });
});
