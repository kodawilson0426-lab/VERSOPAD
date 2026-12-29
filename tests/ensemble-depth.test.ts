// Tests for src/screenplay/ensembleDepth.ts (wave 20 / lane 6):
// the cast as a system — presence modes, balance, co-presence
// network, never-meet pairs, turnover, constellations, mentions,
// and action-only candidates. Descriptive only: no score, grade,
// or advice anywhere in the output.
import { describe, expect, it } from "vitest";
import { parseFountain } from "../src/screenplay/fountain";
import type { ScreenplayScript } from "../src/screenplay/fountain";
import {
  ENSEMBLE_PRESENCE_BAND_DEFS,
  SCREENPLAY_ENSEMBLE_CUE_KIND_DEFS,
  SCREENPLAY_ENSEMBLE_CUE_KINDS,
  buildScreenplayEnsembleReport,
  classifyEnsembleCue,
  ensembleBalance,
  renderScreenplayEnsembleReport,
} from "../src/screenplay/ensembleDepth";

// Hand-counted fixture: 55 elements, 6 scenes (+ prelude), 19
// speeches, 8 cue names (7 person-like + ALL), 76 spoken words,
// cast sizes 2/2/3/2/1/5, 11 co-presence pairs, 4 never-meet
// pairs, 1 recurring trio, 1 action-only candidate (WREN).
const SCRIPT: ScreenplayScript = {
  titlePage: [],
  elements: [
    { type: "dialogue", text: "Static on the radio." }, // 0 orphan
    { type: "action", text: "Rain on the harbor." }, // 1 prelude
    { type: "character", text: "NARRATOR", extension: "(V.O.)" }, // 2
    { type: "dialogue", text: "Mara kept the lighthouse log." }, // 3
    { type: "scene_heading", text: "INT. LIGHTHOUSE - DAY", sceneNumber: "1" }, // 4
    { type: "action", text: "MARA (30s) climbs the stairs. JON waits below." }, // 5
    { type: "character", text: "MARA" }, // 6
    { type: "dialogue", text: "Jon, the lamp is dark again." }, // 7
    { type: "character", text: "JON" }, // 8
    { type: "dialogue", text: "Then we climb together, Mara." }, // 9
    { type: "character", text: "MARA" }, // 10
    { type: "dialogue", text: "You always say together." }, // 11
    { type: "scene_heading", text: "INT. KITCHEN - DAY" }, // 12
    { type: "action", text: "MARA pours tea. PRIYA watches the door." }, // 13
    { type: "character", text: "MARA" }, // 14
    { type: "dialogue", text: "Priya, Jon never wrote back." }, // 15
    { type: "character", text: "PRIYA" }, // 16
    { type: "dialogue", text: "He wrote to me twice." }, // 17
    { type: "scene_heading", text: "EXT. HARBOR - DUSK" }, // 18
    { type: "action", text: "JON hauls rope. TOMAS counts crates. MARA arrives late." }, // 19
    { type: "character", text: "JON" }, // 20
    { type: "dialogue", text: "Tomas, count again." }, // 21
    { type: "character", text: "TOMAS" }, // 22
    { type: "dialogue", text: "Twice counted, Jon." }, // 23
    { type: "character", text: "MARA", dual: true }, // 24
    { type: "dialogue", text: "The boat leaves at dawn." }, // 25
    { type: "character", text: "ALL" }, // 26
    { type: "dialogue", text: "At dawn!" }, // 27
    { type: "scene_heading", text: "INT. BOAT - NIGHT" }, // 28
    { type: "action", text: "PRIYA steers. ELIAS (70s) sleeps below deck." }, // 29
    { type: "character", text: "PRIYA" }, // 30
    { type: "dialogue", text: "Elias, wake up." }, // 31
    { type: "character", text: "ELIAS" }, // 32
    { type: "dialogue", text: "I was dreaming of Mara." }, // 33
    { type: "character", text: "PRIYA" }, // 34
    { type: "lyrics", text: "Row, row home." }, // 35
    { type: "scene_heading", text: "INT. LIGHTHOUSE - NIGHT" }, // 36
    { type: "action", text: "MARA alone. The lamp turns." }, // 37
    { type: "character", text: "MARA" }, // 38
    { type: "dialogue", text: "Still turning. Still mine." }, // 39
    { type: "character", text: "JON" }, // 40 empty cue
    { type: "action", text: "No answer from below." }, // 41
    { type: "scene_heading", text: "EXT. HARBOR - DAWN" }, // 42
    { type: "action", text: "MARA, JON, PRIYA and TOMAS board. WREN (20s) waves from the dock." }, // 43
    { type: "action", text: "WREN waves again. ELIAS watches from the shore." }, // 44
    { type: "character", text: "JON" }, // 45
    { type: "dialogue", text: "All aboard, Mara." }, // 46
    { type: "character", text: "PRIYA" }, // 47
    { type: "dialogue", text: "Tomas has the charts." }, // 48
    { type: "character", text: "TOMAS" }, // 49
    { type: "dialogue", text: "And Priya has the key." }, // 50
    { type: "character", text: "MARA" }, // 51
    { type: "dialogue", text: "Then we sail together." }, // 52
    { type: "character", text: "GUARD 1" }, // 53
    { type: "dialogue", text: "Cast off!" }, // 54
  ],
};

function report() {
  return buildScreenplayEnsembleReport(SCRIPT);
}

function member(name: string) {
  const found = report().members.find((entry) => entry.name === name);
  if (!found) throw new Error(`no member ${name}`);
  return found;
}

describe("summary", () => {
  it("counts the company, cast sizes, and mention modes", () => {
    const result = report();
    expect(result.descriptiveOnly).toBe(true);
    expect(result.summary).toMatchObject({
      elements: 55,
      scenes: 6,
      speeches: 19,
      speakers: 8,
      personSpeakers: 7,
      collectiveSpeakers: 1,
      cues: 20,
      emptyCues: 1,
      orphanBlocks: 1,
      words: 76,
      dialogueWords: 73,
      lyricsWords: 3,
      actionElements: 9,
      actionWords: 64,
      meanCastSize: 2.5,
      medianCastSize: 2,
      minCastSize: 1,
      maxCastSize: 5,
      soloScenes: 1,
      duoScenes: 3,
      trioScenes: 1,
      quartetScenes: 0,
      largeScenes: 1,
      scenesWithoutSpeakers: 0,
      meanTurnoverJaccard: 0.1567,
      pairsMeeting: 11,
      neverMeetPairs: 4,
      recurringConstellations: 1,
      actionMentions: 15,
      dialogueMentions: 12,
      absentMentionScenes: 3,
      actionOnlyCandidates: 1,
    });
    expect(result.summary.topSpeaker).toEqual({
      name: "MARA", words: 28, share: 0.3784,
    });
  });

  it("reads word and scene balance as distribution shape", () => {
    const { wordBalance, sceneBalance } = report().summary;
    // Person words 28/15/11/8/5/5/2 over 74.
    expect(wordBalance).toEqual({
      count: 7, total: 74, topShare: 0.3784, topThreeShare: 0.7297,
      gini: 0.4015, entropy: 1.6768, normalizedEntropy: 0.8617,
      effectiveCount: 5.3486,
    });
    // Speaking scenes 5/3/3/2/1/1 over 15 (prelude-only excluded).
    expect(sceneBalance).toEqual({
      count: 6, total: 15, topShare: 0.3333, topThreeShare: 0.7333,
      gini: 0.3, entropy: 1.6397, normalizedEntropy: 0.9151,
      effectiveCount: 5.1537,
    });
  });

  it("splits the company into thirds of the scenes", () => {
    expect(report().summary.thirds).toEqual([
      {
        third: 1, scenes: [1, 2],
        speakers: ["JON", "MARA", "PRIYA"],
        speeches: 5, words: 25,
        introductions: ["MARA", "JON", "PRIYA"],
      },
      {
        third: 2, scenes: [3, 4],
        speakers: ["ELIAS", "JON", "MARA", "PRIYA", "TOMAS"],
        speeches: 7, words: 24,
        introductions: ["TOMAS", "ALL", "ELIAS"],
      },
      {
        third: 3, scenes: [5, 6],
        speakers: ["GUARD 1", "JON", "MARA", "PRIYA", "TOMAS"],
        speeches: 6, words: 22,
        introductions: ["GUARD 1"],
      },
    ]);
  });
});

describe("members", () => {
  it("orders members by spoken words and bands their presence", () => {
    expect(report().members.map((entry) => [entry.name, entry.band]))
      .toEqual([
        ["MARA", "core"],
        ["PRIYA", "core"],
        ["JON", "core"],
        ["TOMAS", "recurring"],
        ["ELIAS", "single-scene"],
        ["NARRATOR", "prelude-only"],
        ["ALL", "single-scene"],
        ["GUARD 1", "single-scene"],
      ]);
  });

  it("profiles the most-present member across every mode", () => {
    const mara = member("MARA");
    expect(mara).toMatchObject({
      kind: "individual",
      personLike: true,
      cues: 6,
      speeches: 6,
      emptyCues: 0,
      dualCues: 1,
      words: 28,
      wordShare: 0.3684,
      personWordShare: 0.3784,
      speechShare: 0.3158,
      meanSpeechWords: 4.6667,
      medianSpeechWords: 4.5,
      longestSpeechWords: 6,
      scenesSpeaking: [1, 2, 3, 5, 6],
      scenesCued: [1, 2, 3, 5, 6],
      sceneShare: 0.8333,
      firstScene: 1,
      lastScene: 6,
      entranceOrder: 2,
      exitOrder: 7,
      spanScenes: 6,
      activeShareWithinSpan: 0.8333,
      absenceRuns: [{ fromScene: 4, toScene: 4, scenes: 1 }],
      longestAbsenceScenes: 1,
      returns: 1,
      scenesBeforeFirst: 0,
      scenesAfterLast: 0,
      actionMentions: 5,
      actionMentionScenes: [1, 2, 3, 5, 6],
      dialogueMentionsReceived: 4,
      dialogueMentionScenes: [1, 4, 6],
      absentMentionScenes: [4],
      partners: 4,
      weightedPartnerScenes: 8,
      soloScenes: [5],
      largestSceneCast: 5,
      meanSceneCastSize: 2.6,
    });
    expect(mara.strongestPartner).toEqual({
      name: "JON", scenesTogether: 3, shareOfScenes: 0.6,
    });
    expect(mara.mentionedBy).toEqual([
      { speaker: "JON", count: 2 },
      { speaker: "ELIAS", count: 1 },
      { speaker: "NARRATOR", count: 1 },
    ]);
    expect(mara.mentionsOthers).toEqual([
      { speaker: "JON", count: 2 },
      { speaker: "PRIYA", count: 1 },
    ]);
    expect(mara.thirds).toEqual([
      { third: 1, scenes: [1, 2], speeches: 3, words: 15 },
      { third: 2, scenes: [3], speeches: 1, words: 5 },
      { third: 3, scenes: [5, 6], speeches: 2, words: 8 },
    ]);
  });

  it("separates cued presence from speaking presence", () => {
    const jon = member("JON");
    expect(jon).toMatchObject({
      cues: 4,
      speeches: 3,
      emptyCues: 1,
      words: 11,
      scenesSpeaking: [1, 3, 6],
      scenesCued: [1, 3, 5, 6],
      absenceRuns: [
        { fromScene: 2, toScene: 2, scenes: 1 },
        { fromScene: 4, toScene: 5, scenes: 2 },
      ],
      longestAbsenceScenes: 2,
      returns: 2,
      longAbsenceReturns: 0,
      absentMentionScenes: [2],
      partners: 4,
      weightedPartnerScenes: 7,
      meanSceneCastSize: 3.3333,
    });
    expect(jon.strongestPartner).toEqual({
      name: "MARA", scenesTogether: 3, shareOfScenes: 1,
    });
  });

  it("keeps collective, numbered, and voice-only members distinct", () => {
    const all = member("ALL");
    expect(all).toMatchObject({
      kind: "collective", personLike: false, personWordShare: null,
      speeches: 1, words: 2, partners: 0, strongestPartner: null,
    });
    const guard = member("GUARD 1");
    expect(guard).toMatchObject({
      kind: "numbered", personLike: true, firstScene: 6,
      partners: 4, weightedPartnerScenes: 4, scenesAfterLast: 0,
    });
    const narrator = member("NARRATOR");
    expect(narrator).toMatchObject({
      kind: "role", band: "prelude-only", voiceOnly: true,
      voiceOverSpeeches: 1, preludeSpeeches: 1, scenesSpeaking: [],
      firstScene: null, entranceOrder: 1, exitOrder: 1, partners: 0,
    });
    const elias = member("ELIAS");
    expect(elias).toMatchObject({
      scenesSpeaking: [4], scenesAfterLast: 2,
      absentMentionScenes: [6], partners: 1,
    });
    expect(elias.strongestPartner).toEqual({
      name: "PRIYA", scenesTogether: 1, shareOfScenes: 1,
    });
  });
});

describe("scenes", () => {
  it("rows the prelude, then every scene with its cast", () => {
    const rows = report().scenes;
    expect(rows).toHaveLength(7);
    expect(rows[0]).toMatchObject({
      sceneIndex: null, heading: null, speeches: 1, words: 5,
      personCast: ["NARRATOR"], castSize: 1, sizeClass: "solo",
      dialogueMentioned: ["MARA"], mentionedAbsent: ["MARA"],
      turnoverFromPrevious: null, actionElements: 1, actionWords: 4,
    });
    expect(rows[1]).toMatchObject({
      sceneIndex: 1, sceneNumber: "1", personCast: ["MARA", "JON"],
      sizeClass: "duo", speeches: 3, words: 15,
      newSpeakers: ["MARA", "JON"], returningSpeakers: [],
      coreAbsent: ["PRIYA"], mentionedAbsent: [],
      speakerSwitches: 2, longestSameSpeakerRun: 1,
      concentration: 0.5556, turnoverFromPrevious: null,
    });
    expect(rows[1].topSpeaker).toEqual({
      name: "MARA", words: 10, share: 0.6667,
    });
  });

  it("tracks turnover, returns, and absent mentions scene by scene", () => {
    const rows = report().scenes;
    expect(rows[2]).toMatchObject({
      personCast: ["MARA", "PRIYA"], newSpeakers: ["PRIYA"],
      coreAbsent: ["JON"], mentionedAbsent: ["JON"],
      concentration: 0.5,
    });
    expect(rows[2].turnoverFromPrevious).toEqual({
      retained: ["MARA"], joined: ["PRIYA"], departed: ["JON"],
      jaccard: 0.3333,
    });
    expect(rows[3]).toMatchObject({
      personCast: ["JON", "TOMAS", "MARA"], collectiveCues: ["ALL"],
      sizeClass: "trio", newSpeakers: ["TOMAS", "ALL"],
      returningSpeakers: ["JON"], concentration: 0.2781,
    });
    expect(rows[3].turnoverFromPrevious).toEqual({
      retained: ["MARA"], joined: ["JON", "TOMAS"],
      departed: ["PRIYA"], jaccard: 0.25,
    });
    expect(rows[4]).toMatchObject({
      personCast: ["PRIYA", "ELIAS"], returningSpeakers: ["PRIYA"],
      coreAbsent: ["JON", "MARA"], mentionedAbsent: ["MARA"],
      speakerSwitches: 2, concentration: 0.5041,
    });
    expect(rows[4].turnoverFromPrevious?.jaccard).toBe(0);
    expect(rows[5]).toMatchObject({
      personCast: ["MARA"], sizeClass: "solo",
      returningSpeakers: ["MARA"], coreAbsent: ["JON", "PRIYA"],
      actionElements: 2, actionWords: 9,
    });
    expect(rows[6]).toMatchObject({
      personCast: ["JON", "PRIYA", "TOMAS", "MARA", "GUARD 1"],
      sizeClass: "large", newSpeakers: ["GUARD 1"],
      returningSpeakers: ["JON", "PRIYA", "TOMAS"],
      mentionedAbsent: ["ELIAS"], concentration: 0.216,
      speakerSwitches: 4,
    });
    expect(rows[6].turnoverFromPrevious).toEqual({
      retained: ["MARA"],
      joined: ["JON", "PRIYA", "TOMAS", "GUARD 1"],
      departed: [], jaccard: 0.2,
    });
    expect(rows[6].topSpeaker).toEqual({
      name: "TOMAS", words: 5, share: 0.2778,
    });
  });
});

describe("pairs and network", () => {
  it("lists co-presence pairs with exchanges and shared words", () => {
    const pairs = report().pairs;
    expect(pairs).toHaveLength(11);
    expect(pairs[0]).toEqual({
      speakers: ["JON", "MARA"],
      scenesTogether: [1, 3, 6],
      count: 3,
      jaccardScenes: 0.6,
      shareOfFirstScenes: 1,
      shareOfSecondScenes: 0.6,
      exchanges: 2,
      firstToSecond: 1,
      secondToFirst: 1,
      exchangeBalance: 1,
      wordsTogether: [11, 19],
      firstTogetherScene: 1,
      lastTogetherScene: 6,
      mentionsEachOther: [2, 2],
      actionCoMentionScenes: [1, 3, 6],
    });
    // Alphabetical speaker order: JON before MARA, so shares and
    // words follow that order, not billing order.
    const maraTomas = pairs.find(
      (pair) => pair.speakers.join("/") === "MARA/TOMAS");
    expect(maraTomas).toMatchObject({
      scenesTogether: [3, 6], jaccardScenes: 0.4,
      exchanges: 2, firstToSecond: 0, secondToFirst: 2,
      exchangeBalance: 0, wordsTogether: [9, 8],
      mentionsEachOther: [0, 0],
    });
    const eliasPriya = pairs.find(
      (pair) => pair.speakers.join("/") === "ELIAS/PRIYA");
    expect(eliasPriya).toMatchObject({
      count: 1, exchanges: 2, exchangeBalance: 1,
      wordsTogether: [5, 6],
    });
  });

  it("names the pairs who never share a scene", () => {
    expect(report().neverMeetPairs).toEqual([
      { speakers: ["ELIAS", "MARA"], sceneCounts: [1, 5], combinedWords: 33 },
      { speakers: ["ELIAS", "JON"], sceneCounts: [1, 3], combinedWords: 16 },
      { speakers: ["ELIAS", "TOMAS"], sceneCounts: [1, 2], combinedWords: 13 },
      { speakers: ["ELIAS", "GUARD 1"], sceneCounts: [1, 1], combinedWords: 7 },
    ]);
  });

  it("reads components, isolates, bridges, and articulation points", () => {
    const network = report().network;
    expect(network.nodes).toBe(7);
    expect(network.edges).toBe(11);
    expect(network.density).toBe(0.5238);
    expect(network.isolates).toEqual(["NARRATOR"]);
    expect(network.articulationPoints).toEqual(["PRIYA"]);
    expect(network.bridges).toEqual([
      { speakers: ["ELIAS", "PRIYA"], scenesTogether: 1 },
    ]);
    expect(network.components).toEqual([
      {
        members: ["ELIAS", "GUARD 1", "JON", "MARA", "PRIYA", "TOMAS"],
        size: 6, edges: 11, scenes: [1, 2, 3, 4, 5, 6],
      },
      { members: ["NARRATOR"], size: 1, edges: 0, scenes: [] },
    ]);
  });

  it("finds the recurring trio and the action-only candidate", () => {
    const result = report();
    expect(result.constellations).toEqual([
      {
        kind: "trio", members: ["JON", "MARA", "TOMAS"],
        scenes: [3, 6], count: 2,
      },
    ]);
    expect(result.actionOnlyCandidates).toEqual([
      {
        name: "WREN", mentions: 2, elements: 2, scenes: [6],
        elementIndexes: [43, 44], basis: "introduced-and-repeated",
      },
    ]);
  });

  it("observes shapes factually, in a stable order", () => {
    expect(report().observations.map((entry) => entry.code)).toEqual([
      "orphan-dialogue",
      "empty-cue",
      "collective-cue",
      "voice-only-member",
      "isolate",
      "disconnected-ensemble",
      "never-meet-pairs",
      "late-introduction",
      "action-only-candidate",
      "mentioned-but-absent",
      "mentioned-but-absent",
      "mentioned-but-absent",
    ]);
    const late = report().observations.find(
      (entry) => entry.code === "late-introduction");
    expect(late?.speakers).toEqual(["GUARD 1"]);
    expect(late?.refs).toEqual([6]);
  });
});

describe("classifyEnsembleCue", () => {
  it("reads individual, role, numbered, collective, and joint cues", () => {
    expect(classifyEnsembleCue("MARA")).toBe("individual");
    expect(classifyEnsembleCue("@Mara")).toBe("individual");
    expect(classifyEnsembleCue("DR. VANCE")).toBe("individual");
    expect(classifyEnsembleCue("MARLA CROWD")).toBe("individual");
    expect(classifyEnsembleCue("HENRY VIII")).toBe("individual");
    expect(classifyEnsembleCue("WAITER")).toBe("role");
    expect(classifyEnsembleCue("THE STRANGER")).toBe("role");
    expect(classifyEnsembleCue("OLD MAN")).toBe("role");
    expect(classifyEnsembleCue("NARRATOR")).toBe("role");
    expect(classifyEnsembleCue("GUARD 1")).toBe("numbered");
    expect(classifyEnsembleCue("MAN #2")).toBe("numbered");
    expect(classifyEnsembleCue("GUARD II")).toBe("numbered");
    expect(classifyEnsembleCue("ALL")).toBe("collective");
    expect(classifyEnsembleCue("THE CROWD")).toBe("collective");
    expect(classifyEnsembleCue("STUDENTS")).toBe("collective");
    expect(classifyEnsembleCue("ALL (O.S.)")).toBe("collective");
    expect(classifyEnsembleCue("MARA AND JON")).toBe("joint");
    expect(classifyEnsembleCue("MARA & JON")).toBe("joint");
    expect(classifyEnsembleCue("MARA/JON")).toBe("joint");
    expect(classifyEnsembleCue("")).toBe("individual");
  });

  it("ships definitions for every kind and band", () => {
    expect(SCREENPLAY_ENSEMBLE_CUE_KIND_DEFS.map((def) => def.kind))
      .toEqual([...SCREENPLAY_ENSEMBLE_CUE_KINDS]);
    expect(
      SCREENPLAY_ENSEMBLE_CUE_KIND_DEFS
        .filter((def) => def.personLike)
        .map((def) => def.kind),
    ).toEqual(["individual", "role", "numbered"]);
    expect(ENSEMBLE_PRESENCE_BAND_DEFS.map((def) => def.band)).toEqual([
      "core", "recurring", "single-scene", "prelude-only", "cue-only",
    ]);
  });
});

describe("ensembleBalance", () => {
  it("reads even, concentrated, and degenerate distributions", () => {
    expect(ensembleBalance([10, 10])).toEqual({
      count: 2, total: 20, topShare: 0.5, topThreeShare: 1,
      gini: 0, entropy: 0.6931, normalizedEntropy: 1, effectiveCount: 2,
    });
    expect(ensembleBalance([30, 10])).toEqual({
      count: 2, total: 40, topShare: 0.75, topThreeShare: 1,
      gini: 0.25, entropy: 0.5623, normalizedEntropy: 0.8113,
      effectiveCount: 1.7548,
    });
    expect(ensembleBalance([0, 10])).toMatchObject({
      count: 2, total: 10, topShare: 1, gini: 0.5,
      entropy: 0, effectiveCount: 1,
    });
    expect(ensembleBalance([])).toEqual({
      count: 0, total: 0, topShare: 0, topThreeShare: 0,
      gini: 0, entropy: 0, normalizedEntropy: 0, effectiveCount: 0,
    });
    expect(ensembleBalance([0, 0]).count).toBe(2);
    expect(ensembleBalance([-5, Number.NaN, 10]).count).toBe(1);
  });
});

describe("options", () => {
  it("can leave lyrics uncounted", () => {
    const result = buildScreenplayEnsembleReport(SCRIPT, {
      includeLyrics: false,
    });
    expect(result.summary).toMatchObject({
      speeches: 18, words: 73, lyricsWords: 0,
    });
    const priya = result.members.find((entry) => entry.name === "PRIYA");
    expect(priya).toMatchObject({ speeches: 3, words: 12 });
    const boat = result.scenes.find((row) => row.sceneIndex === 4);
    expect(boat?.topSpeaker).toEqual({
      name: "ELIAS", words: 5, share: 0.625,
    });
  });

  it("moves the long-absence and core thresholds", () => {
    const result = buildScreenplayEnsembleReport(SCRIPT, {
      longAbsenceScenes: 2,
      coreSceneShare: 0.9,
    });
    const longReturns = result.observations.filter(
      (entry) => entry.code === "long-absence-return");
    expect(longReturns.map((entry) => entry.speakers[0]).sort())
      .toEqual(["JON", "TOMAS"]);
    expect(result.members.some((entry) => entry.band === "core"))
      .toBe(false);
    expect(result.scenes.every((row) => row.coreAbsent.length === 0))
      .toBe(true);
    const jon = result.members.find((entry) => entry.name === "JON");
    expect(jon?.longAbsenceReturns).toBe(1);
  });

  it("can put collective cues in the network without splitting them", () => {
    const result = buildScreenplayEnsembleReport(SCRIPT, {
      includeCollectiveInNetwork: true,
    });
    expect(result.network.nodes).toBe(8);
    expect(result.network.edges).toBe(14);
    expect(result.network.density).toBe(0.5);
    expect(result.summary.pairsMeeting).toBe(14);
    // Never-meet stays a person fact either way.
    expect(result.summary.neverMeetPairs).toBe(4);
    const all = result.members.find((entry) => entry.name === "ALL");
    expect(all?.partners).toBe(3);
  });

  it("caps the never-meet list and raises the constellation bar", () => {
    const result = buildScreenplayEnsembleReport(SCRIPT, {
      maxNeverMeetPairs: 2,
      recurringGroupMinScenes: 3,
    });
    expect(result.neverMeetPairs).toHaveLength(2);
    expect(result.summary.neverMeetPairs).toBe(4);
    expect(result.constellations).toEqual([]);
  });

  it("clamps out-of-range options instead of failing", () => {
    const result = buildScreenplayEnsembleReport(SCRIPT, {
      longAbsenceScenes: 0,
      coreSceneShare: 5,
      maxNeverMeetPairs: -3,
      actionOnlyMinElements: Number.NaN,
    });
    expect(result.neverMeetPairs).toEqual([]);
    expect(result.summary.neverMeetPairs).toBe(4);
    // WREN is introduced, so the candidate survives any repetition bar.
    const strict = buildScreenplayEnsembleReport(SCRIPT, {
      actionOnlyMinElements: 3,
    });
    expect(strict.actionOnlyCandidates[0]?.basis).toBe("introduced");
  });
});

describe("mentions", () => {
  const aliasScript: ScreenplayScript = {
    titlePage: [],
    elements: [
      { type: "scene_heading", text: "INT. OFFICE - DAY" },
      { type: "action", text: "Mara's coat hangs by the door. MARA VANCE enters." },
      { type: "character", text: "MARA VANCE" },
      { type: "dialogue", text: "Mara Vance keeps her word, Mara." },
      { type: "character", text: "JON VANCE" },
      { type: "dialogue", text: "Understood." },
      { type: "character", text: "ELIAS" },
      { type: "dialogue", text: "Mara, tell Vance and Jon Vance." },
    ],
  };

  it("matches full names and unique tokens, never shared tokens", () => {
    const result = buildScreenplayEnsembleReport(aliasScript);
    const mara = result.members.find(
      (entry) => entry.name === "MARA VANCE");
    // Action: possessive alias + full name. Dialogue: Elias's
    // "Mara" counts; the bare shared token "Vance" does not.
    expect(mara).toMatchObject({
      actionMentions: 2,
      dialogueMentionsReceived: 1,
      selfMentions: 2,
    });
    const jon = result.members.find((entry) => entry.name === "JON VANCE");
    expect(jon).toMatchObject({
      actionMentions: 0, dialogueMentionsReceived: 1,
    });
    expect(result.summary.dialogueMentions).toBe(2);
  });

  it("does not double-count a full name as its own alias", () => {
    const result = buildScreenplayEnsembleReport({
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. ROOM - DAY" },
        { type: "action", text: "MARA VANCE waits." },
        { type: "character", text: "MARA VANCE" },
        { type: "dialogue", text: "Here." },
      ],
    });
    expect(result.members[0]?.actionMentions).toBe(1);
  });
});

describe("edge cases", () => {
  it("reads an empty script without inventing a cast", () => {
    const result = buildScreenplayEnsembleReport({
      titlePage: [], elements: [],
    });
    expect(result.summary).toMatchObject({
      elements: 0, scenes: 0, speeches: 0, speakers: 0,
      meanCastSize: null, maxCastSize: null, topSpeaker: null,
      meanTurnoverJaccard: null,
    });
    expect(result.members).toEqual([]);
    expect(result.scenes).toEqual([]);
    expect(result.network).toMatchObject({ nodes: 0, edges: 0 });
    expect(result.observations.map((entry) => entry.code))
      .toEqual(["no-speeches"]);
  });

  it("reads a single speaker and a speakerless scene", () => {
    const result = buildScreenplayEnsembleReport({
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. CELL - NIGHT" },
        { type: "action", text: "MARA counts the bricks." },
        { type: "character", text: "MARA" },
        { type: "dialogue", text: "One. Two. Three." },
        { type: "scene_heading", text: "EXT. YARD - DAWN" },
        { type: "action", text: "Empty. A gate swings." },
      ],
    });
    expect(result.summary).toMatchObject({
      scenes: 2, soloScenes: 1, scenesWithoutSpeakers: 1,
      neverMeetPairs: 0,
    });
    expect(result.observations.map((entry) => entry.code)).toContain(
      "single-speaker");
    expect(result.observations.map((entry) => entry.code)).toContain(
      "scene-without-speakers");
    // A lone member is an isolate in a one-node network, and the
    // turnover into an empty cast is a full departure.
    expect(result.network.isolates).toEqual(["MARA"]);
    expect(result.scenes[1]?.turnoverFromPrevious).toEqual({
      retained: [], joined: [], departed: ["MARA"], jaccard: 0,
    });
  });

  it("bands a cue that never speaks as cue-only", () => {
    const result = buildScreenplayEnsembleReport({
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. ROOM - DAY" },
        { type: "character", text: "MARA" },
        { type: "dialogue", text: "Say something." },
        { type: "character", text: "JON" },
        { type: "action", text: "JON says nothing." },
      ],
    });
    const jon = result.members.find((entry) => entry.name === "JON");
    expect(jon).toMatchObject({
      band: "cue-only", speeches: 0, entranceOrder: null,
      scenesCued: [1], scenesSpeaking: [], actionMentions: 1,
      absentMentionScenes: [1],
    });
    // Cue-only members are not network nodes.
    expect(result.network.nodes).toBe(1);
  });

  it("groups case variants of one cue as one member", () => {
    const result = buildScreenplayEnsembleReport({
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. ROOM - DAY" },
        { type: "character", text: "@Mara" },
        { type: "dialogue", text: "First." },
        { type: "character", text: "MARA" },
        { type: "dialogue", text: "Second." },
      ],
    });
    expect(result.members).toHaveLength(1);
    expect(result.members[0]).toMatchObject({
      name: "Mara", key: "MARA", speeches: 2,
    });
  });

  it("does not mutate the input script", () => {
    const snapshot = JSON.stringify(SCRIPT);
    buildScreenplayEnsembleReport(SCRIPT);
    expect(JSON.stringify(SCRIPT)).toBe(snapshot);
  });

  it("reads a parsed Fountain script end to end", () => {
    const script = parseFountain([
      "INT. KITCHEN - DAY",
      "",
      "MARA pours tea. JON watches.",
      "",
      "MARA",
      "Jon, sit down.",
      "",
      "JON",
      "Mara, I am sitting.",
      "",
      "EXT. PORCH - NIGHT",
      "",
      "MARA alone with the rain.",
      "",
      "MARA",
      "Still raining.",
      "",
    ].join("\n"));
    const result = buildScreenplayEnsembleReport(script);
    expect(result.summary).toMatchObject({
      scenes: 2, speeches: 3, speakers: 2, duoScenes: 1,
      soloScenes: 1, pairsMeeting: 1, neverMeetPairs: 0,
    });
    expect(result.pairs[0]?.speakers).toEqual(["JON", "MARA"]);
    expect(result.pairs[0]?.exchanges).toBe(1);
  });
});

describe("rendering", () => {
  it("renders the sheet with every section", () => {
    const text = renderScreenplayEnsembleReport(report());
    expect(text).toContain("# Ensemble depth — the cast as a system");
    expect(text).toContain("## At a glance");
    expect(text).toContain("## Members");
    expect(text).toContain("## Scenes");
    expect(text).toContain("## Co-presence pairs");
    expect(text).toContain("## Never-meet pairs");
    expect(text).toContain("## Recurring constellations");
    expect(text).toContain("## Action-only candidates");
    expect(text).toContain("## Observations");
    expect(text).toContain("## Method");
    expect(text).toContain("WREN");
    expect(text).toContain("effective cast 5.3486 of 7");
  });

  it("caps rows and can drop sections", () => {
    const text = renderScreenplayEnsembleReport(report(), {
      maxMembers: 2,
      maxScenes: 1,
      maxPairs: 0,
      includeObservations: false,
    });
    expect(text).toContain("…and 6 more member(s).");
    expect(text).toContain("…and 6 more scene(s).");
    expect(text).toContain("…and 11 more pair(s).");
    expect(text).not.toContain("## Observations");
    const bare = renderScreenplayEnsembleReport(report(), {
      includeScenes: false,
      includePairs: false,
    });
    expect(bare).not.toContain("## Scenes");
    expect(bare).not.toContain("## Co-presence pairs");
    expect(bare).not.toContain("## Never-meet pairs");
  });

  it("stays descriptive: no scores, grades, or advice", () => {
    const text = renderScreenplayEnsembleReport(report());
    expect(text).not.toMatch(
      /\b(score|grade|ranking|ranked|should|must fix|weak|strong|better|worse)\b/i,
    );
    for (const observation of report().observations) {
      expect(observation.message).not.toMatch(/\bshould\b/i);
    }
  });

  it("renders an empty report plainly", () => {
    const text = renderScreenplayEnsembleReport(
      buildScreenplayEnsembleReport({ titlePage: [], elements: [] }));
    expect(text).toContain("No cue names in the script.");
    expect(text).toContain("No scenes or prelude material");
    expect(text).toContain("No two members share a numbered scene.");
  });
});
