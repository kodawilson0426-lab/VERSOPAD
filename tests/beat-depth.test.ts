// Tests for src/screenplay/beatDepth.ts (wave 19 / lane 5):
// declared beats (sections, synopses, beat notes, centered
// landmarks) beside detected surface plot-event markers, landmark
// windows, spacing/clusters/quiet runs, scene/act/character rows,
// transitions, and setup→payoff pairing.
// Descriptive only: no score, grade, or advice anywhere in output.
import { describe, expect, it } from "vitest";
import { parseFountain } from "../src/screenplay/fountain";
import type {
  ScreenplayElement,
  ScreenplayScript,
} from "../src/screenplay/fountain";
import {
  SCREENPLAY_BEAT_CATEGORIES,
  SCREENPLAY_BEAT_CATEGORY_DEFS,
  SCREENPLAY_BEAT_LANDMARKS,
  SCREENPLAY_BEAT_LANDMARK_DEFS,
  buildScreenplayBeatReport,
  classifyBeatText,
  extractInlineBeatNotes,
  extractScreenplayBeats,
  parseBeatLandmark,
  parseDeclaredBeat,
  renderScreenplayBeatReport,
} from "../src/screenplay/beatDepth";

// Hand-counted fixture: 26 elements, 4 scenes, 2 acts, 26 beats
// (8 declared, 18 detected), 18 categories present, 4 landmarks
// declared, 2 setup→payoff pairs, no quiet scenes.
const SCRIPT: ScreenplayScript = {
  titlePage: [],
  elements: [
    { type: "section", text: "Act One", depth: 1 }, // 0
    { type: "section", text: "Opening image — the locked drawer", depth: 2 }, // 1
    { type: "scene_heading", text: "INT. HOUSE - KITCHEN - DAY", sceneNumber: "1" }, // 2
    { type: "synopsis", text: "Setup: Mara and the locked drawer" }, // 3
    { type: "action", text: "MARA enters and finds a letter. [[beat: setup — the brass key]]" }, // 4
    { type: "character", text: "MARA" }, // 5
    { type: "dialogue", text: "We need to find Jon before midnight." }, // 6
    { type: "character", text: "JON" }, // 7
    { type: "dialogue", text: "I won't. Not a chance." }, // 8
    { type: "action", text: "JON storms out. The phone rings." }, // 9
    { type: "section", text: "Act Two", depth: 1 }, // 10
    { type: "section", text: "Midpoint — Mara decides", depth: 2 }, // 11
    { type: "scene_heading", text: "EXT. PORCH - NIGHT" }, // 12
    { type: "action", text: "MARA runs after him and grabs the brass key." }, // 13
    { type: "character", text: "MARA" }, // 14
    { type: "dialogue", text: "I promise. The truth is, it was me." }, // 15
    { type: "action", text: "JON kisses her. Suddenly the alarm blares." }, // 16
    { type: "scene_heading", text: "INT. EMPTY ROOM - DAY" }, // 17
    { type: "synopsis", text: "Payoff: the locked drawer opens" }, // 18
    { type: "action", text: "Dust on the sill." }, // 19
    { type: "section", text: "Climax — Mara confronts Jon", depth: 2 }, // 20
    { type: "scene_heading", text: "INT. HOUSE - HALL - NIGHT" }, // 21
    { type: "action", text: "MARA confronts JON and hands him the brass key. [[beat: payoff — the brass key]]" }, // 22
    { type: "character", text: "JON" }, // 23
    { type: "dialogue", text: "I love you. I'm leaving." }, // 24
    { type: "centered", text: "FINAL IMAGE" }, // 25
  ],
};

function report(options = {}) {
  return buildScreenplayBeatReport(SCRIPT, options);
}

describe("taxonomy", () => {
  it("defines every category and landmark exactly once", () => {
    expect(SCREENPLAY_BEAT_CATEGORY_DEFS.map((def) => def.category))
      .toEqual([...SCREENPLAY_BEAT_CATEGORIES]);
    expect(SCREENPLAY_BEAT_LANDMARK_DEFS.map((def) => def.landmark))
      .toEqual([...SCREENPLAY_BEAT_LANDMARKS]);
    for (const def of SCREENPLAY_BEAT_CATEGORY_DEFS) {
      if (def.category === "unclassified") {
        expect(def.markers).toEqual([]);
      } else {
        expect(def.markers.length).toBeGreaterThan(0);
      }
    }
    for (const def of SCREENPLAY_BEAT_LANDMARK_DEFS) {
      expect(def.windowStart).toBeLessThanOrEqual(def.windowCenter);
      expect(def.windowCenter).toBeLessThanOrEqual(def.windowEnd);
      expect(def.aliases.length).toBeGreaterThan(0);
    }
  });
});

describe("classifyBeatText", () => {
  it("finds markers across categories in text order, with spans", () => {
    const text = "MARA enters and finds a letter.";
    const matches = classifyBeatText(text);
    expect(matches.map((match) => match.category))
      .toEqual(["entrance", "discovery"]);
    for (const match of matches) {
      expect(text.slice(match.start, match.end)).toBe(match.evidence);
    }
  });

  it("resolves overlapping markers to the longest span", () => {
    // "takes her hand" is intimacy, not also a handover "takes".
    expect(classifyBeatText("He takes her hand.").map((m) => m.category))
      .toEqual(["intimacy"]);
    // "need to find" (12) over "we need to" (10).
    const goal = classifyBeatText("We need to find Jon.");
    expect(goal).toHaveLength(1);
    expect(goal[0].evidence).toBe("need to find");
  });

  it("keeps non-overlapping markers of different categories", () => {
    expect(
      classifyBeatText("He confesses he killed him.")
        .map((match) => match.category),
    ).toEqual(["revelation", "violence"]);
  });

  it("masks inline notes and emphasis, preserving spans", () => {
    const text = "**MARA** enters. [[she finds the key]]";
    const matches = classifyBeatText(text);
    expect(matches.map((match) => match.category)).toEqual(["entrance"]);
    expect(text.slice(matches[0].start, matches[0].end)).toBe("enters");
  });

  it("matches curly apostrophes and case-insensitively", () => {
    expect(classifyBeatText("I WON’T do it.").map((m) => m.category))
      .toEqual(["refusal"]);
  });

  it("does not match inside other words", () => {
    expect(classifyBeatText("The entrance hall.")).toEqual([]);
    expect(classifyBeatText("Dust on the sill.")).toEqual([]);
  });
});

describe("parseBeatLandmark", () => {
  it("recognizes aliases", () => {
    expect(parseBeatLandmark("Opening image — the drawer"))
      .toBe("opening-image");
    expect(parseBeatLandmark("the catalyst: a letter"))
      .toBe("inciting-incident");
    expect(parseBeatLandmark("Break into two")).toBe("first-turning-point");
    expect(parseBeatLandmark("MIDPOINT")).toBe("midpoint");
    expect(parseBeatLandmark("dark night of the soul")).toBe("all-is-lost");
    expect(parseBeatLandmark("final confrontation")).toBe("climax");
    expect(parseBeatLandmark("closing image")).toBe("final-image");
  });

  it("earliest alias wins; none when unnamed", () => {
    expect(parseBeatLandmark("climax after the midpoint")).toBe("climax");
    expect(parseBeatLandmark("Mara decides")).toBeNull();
    expect(parseBeatLandmark("")).toBeNull();
  });
});

describe("parseDeclaredBeat", () => {
  const element = (
    type: ScreenplayElement["type"],
    text: string,
    depth?: number,
  ): ScreenplayElement => ({ type, text, depth });

  it("sections and synopses declare; act sections do not", () => {
    expect(parseDeclaredBeat(element("section", "Midpoint — Mara decides", 2)))
      .toMatchObject({
        declared: true,
        kind: "section",
        landmark: "midpoint",
        category: "decision",
      });
    expect(parseDeclaredBeat(element("section", "Act Two", 1)).declared)
      .toBe(false);
    expect(parseDeclaredBeat(element("synopsis", "Setup: the drawer")))
      .toMatchObject({ declared: true, kind: "synopsis", category: "setup" });
  });

  it("notes declare only when tagged or naming a landmark", () => {
    expect(parseDeclaredBeat(element("note", "beat: she refuses")))
      .toMatchObject({
        declared: true,
        kind: "note",
        label: "she refuses",
        category: "refusal",
      });
    expect(parseDeclaredBeat(element("note", "check the spelling")).declared)
      .toBe(false);
    expect(parseDeclaredBeat(element("note", "midpoint here")))
      .toMatchObject({ declared: true, landmark: "midpoint" });
    // Setup/payoff tags stay in the label as written.
    expect(parseDeclaredBeat(element("note", "setup — the brass key")).label)
      .toBe("setup — the brass key");
  });

  it("centered text declares on a landmark; action never does", () => {
    expect(parseDeclaredBeat(element("centered", "FINAL IMAGE")))
      .toMatchObject({
        declared: true,
        kind: "centered",
        landmark: "final-image",
        category: "unclassified",
      });
    expect(parseDeclaredBeat(element("centered", "THE END")).declared)
      .toBe(false);
    expect(parseDeclaredBeat(element("action", "MARA enters.")).declared)
      .toBe(false);
  });
});

describe("extractInlineBeatNotes", () => {
  it("extracts tagged inline notes with spans, ignoring plain notes", () => {
    const text = "She waits. [[beat: setup — the key]] [[fix later]]";
    const notes = extractInlineBeatNotes(text);
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({
      kind: "inline-note",
      category: "setup",
      label: "setup — the key",
    });
    expect(text.slice(notes[0].start, notes[0].end))
      .toBe("[[beat: setup — the key]]");
  });
});

describe("beat inventory", () => {
  it("interleaves declared and detected beats in script order", () => {
    const beats = extractScreenplayBeats(SCRIPT);
    expect(beats).toHaveLength(26);
    expect(beats.map((beat) => `${beat.source}:${beat.category}`)).toEqual([
      "declared:unclassified", // opening image section
      "declared:setup", // synopsis
      "declared:setup", // inline note
      "detected:entrance",
      "detected:discovery",
      "detected:goal",
      "detected:deadline",
      "detected:refusal",
      "detected:exit",
      "detected:message",
      "declared:decision", // midpoint section
      "detected:pursuit",
      "detected:handover",
      "detected:promise",
      "detected:revelation",
      "detected:intimacy",
      "detected:reversal",
      "detected:message",
      "declared:payoff", // synopsis
      "declared:confrontation", // climax section
      "declared:payoff", // inline note
      "detected:confrontation",
      "detected:handover",
      "detected:intimacy",
      "detected:exit",
      "declared:unclassified", // final image centered
    ]);
    expect(beats[0].id).toBe("beat-1");
    expect(beats[25].id).toBe("beat-26");
  });

  it("assigns scenes, acts, speakers, and characters", () => {
    const beats = extractScreenplayBeats(SCRIPT);
    // A section introducing a scene belongs to that scene.
    expect(beats[0]).toMatchObject({
      sceneIndex: 1,
      actLabel: "Act One",
      actNumber: 1,
      landmark: "opening-image",
    });
    expect(beats[10]).toMatchObject({
      sceneIndex: 2,
      actLabel: "Act Two",
      actNumber: 2,
      landmark: "midpoint",
      characters: ["MARA"],
    });
    expect(beats[19]).toMatchObject({ sceneIndex: 4, landmark: "climax" });
    // Dialogue beat: speaker first, then named known speakers.
    expect(beats[5]).toMatchObject({
      speaker: "MARA",
      characters: ["MARA", "JON"],
      sceneIndex: 1,
    });
    expect(beats[7]).toMatchObject({ speaker: "JON", markerCount: 2 });
    expect(beats[11].markerCount).toBe(2); // runs + after him
    expect(beats[14].markerCount).toBe(2); // the truth is + it was me
  });

  it("records gaps from the previous beat", () => {
    const beats = extractScreenplayBeats(SCRIPT);
    expect(beats[0].gapFromPrevious).toBeNull();
    expect(beats[10].gapFromPrevious).toMatchObject({
      elements: 2,
      scenes: 1,
    });
    expect(beats[3].gapFromPrevious?.elements).toBe(0);
    for (const beat of beats) {
      expect(beat.pageShare).toBeGreaterThanOrEqual(0);
      expect(beat.pageShare).toBeLessThanOrEqual(1);
      expect(beat.pageEstimate).toBeGreaterThanOrEqual(1);
    }
    const shares = beats.map((beat) => beat.pageShare);
    expect([...shares].sort((a, b) => a - b)).toEqual(shares);
  });

  it("does not mutate the input script", () => {
    const before = JSON.stringify(SCRIPT);
    buildScreenplayBeatReport(SCRIPT);
    expect(JSON.stringify(SCRIPT)).toBe(before);
  });
});

describe("summary and categories", () => {
  it("counts the fixture", () => {
    const result = report();
    expect(result.descriptiveOnly).toBe(true);
    expect(result.summary).toMatchObject({
      elements: 26,
      scenes: 4,
      beats: 26,
      declaredBeats: 8,
      detectedBeats: 18,
      beatsPerScene: 6.5,
      scenesWithBeats: 4,
      sceneBeatShare: 1,
      quietScenes: 0,
      preludeBeats: 0,
      categoriesPresent: 18,
      landmarksDeclared: 4,
      setupBeats: 2,
      payoffBeats: 2,
      pairedSetups: 2,
      unpairedSetups: 0,
      unpairedPayoffs: 0,
      clusters: 1,
      charactersInvolved: 2,
    });
    expect(result.summary.estimatedPages).toBeGreaterThan(0);
    expect(result.summary.beatsPer10Pages).toBeGreaterThan(0);
  });

  it("totals every category, zeroes included", () => {
    const rows = report().byCategory;
    expect(rows).toHaveLength(SCREENPLAY_BEAT_CATEGORIES.length);
    const byCategory = new Map(rows.map((row) => [row.category, row]));
    expect(byCategory.get("setup")).toMatchObject({
      count: 2, declared: 2, detected: 0, places: 1,
      firstBeatId: "beat-2", lastBeatId: "beat-3",
    });
    expect(byCategory.get("confrontation")).toMatchObject({
      count: 2, declared: 1, detected: 1,
    });
    expect(byCategory.get("message")).toMatchObject({ count: 2, places: 2 });
    expect(byCategory.get("violence")).toMatchObject({
      count: 0, firstBeatId: null, lastBeatId: null,
    });
    expect(rows.reduce((sum, row) => sum + row.count, 0)).toBe(26);
  });
});

describe("landmarks", () => {
  it("reports declared landmarks against reference windows", () => {
    const rows = report().landmarks;
    expect(rows).toHaveLength(SCREENPLAY_BEAT_LANDMARKS.length);
    const byLandmark = new Map(rows.map((row) => [row.landmark, row]));
    expect(byLandmark.get("opening-image")).toMatchObject({
      declaredBeatIds: ["beat-1"],
      firstDeclaredInWindow: true,
    });
    expect(byLandmark.get("midpoint")?.declaredBeatIds).toEqual(["beat-11"]);
    expect(byLandmark.get("climax")?.declaredBeatIds).toEqual(["beat-20"]);
    expect(byLandmark.get("final-image")?.declaredBeatIds).toEqual(["beat-26"]);
    expect(byLandmark.get("inciting-incident")).toMatchObject({
      declaredBeatIds: [],
      firstDeclaredPageShare: null,
      firstDeclaredInWindow: null,
    });
    for (const row of rows) {
      expect(row.nearestBeatId).not.toBeNull();
      expect(row.nearestDistanceShare).toBeGreaterThanOrEqual(0);
    }
  });
});

describe("scene, act, and character rows", () => {
  it("rows per scene with first/last shape", () => {
    const rows = report().scenes;
    expect(rows).toHaveLength(4);
    expect(rows.map((row) => row.beats)).toEqual([10, 8, 1, 7]);
    expect(rows[0]).toMatchObject({
      sceneIndex: 1,
      sceneNumber: "1",
      declared: 3,
      detected: 7,
      firstBeatCategory: "unclassified",
      lastBeatCategory: "message",
      actLabel: "Act One",
    });
    expect(rows[2]).toMatchObject({
      firstBeatCategory: "payoff",
      lastBeatCategory: "payoff",
    });
    expect(rows[3].landmarks).toEqual(["climax", "final-image"]);
    expect(rows[0].categoryCounts.setup).toBe(2);
  });

  it("rows per act", () => {
    const rows = report().acts;
    expect(rows.map((row) => [row.label, row.beats, row.scenes])).toEqual([
      ["Act One", 10, 1],
      ["Act Two", 16, 3],
    ]);
    expect(rows[1].landmarks).toEqual(["midpoint", "climax", "final-image"]);
    expect(rows[0].shareOfBeats).toBeCloseTo(10 / 26, 4);
  });

  it("rows per character, ties alphabetical", () => {
    const rows = report().characters;
    expect(rows.map((row) => [row.name, row.beats])).toEqual([
      ["JON", 13],
      ["MARA", 13],
    ]);
    const mara = rows.find((row) => row.name === "MARA");
    expect(mara?.categoryCounts.setup).toBe(1);
    expect(mara?.firstBeatId).toBe("beat-2");
  });
});

describe("spacing, transitions, setup/payoff", () => {
  it("distributes element gaps and finds the cluster", () => {
    const spacing = report().spacing;
    expect(spacing.gapElements).toEqual({
      count: 25, mean: 0.96, median: 1, min: 0, max: 2,
    });
    expect(spacing.leadingGap?.elements).toBe(1);
    expect(spacing.trailingGap?.elements).toBe(0);
    expect(spacing.clusters).toHaveLength(1);
    expect(spacing.clusters[0].count).toBe(26);
    expect(spacing.quietRuns).toEqual([]);
    expect(spacing.longestGap?.elements).toBe(2);
  });

  it("counts adjacent category transitions and runs", () => {
    const result = report();
    const pair = (from: string, to: string) =>
      result.transitions.find((row) => row.from === from && row.to === to)
        ?.count;
    expect(pair("entrance", "discovery")).toBe(1);
    expect(pair("setup", "setup")).toBe(1);
    expect(pair("intimacy", "exit")).toBe(1);
    expect(result.transitions.reduce((sum, row) => sum + row.count, 0))
      .toBe(25);
    expect(result.categoryRuns).toEqual([
      { category: "setup", beatIds: ["beat-2", "beat-3"], count: 2 },
    ]);
  });

  it("pairs setups to payoffs on shared label words", () => {
    const { pairs, unpairedSetupBeatIds, unpairedPayoffBeatIds } =
      report().setupPayoff;
    expect(pairs).toHaveLength(2);
    expect(pairs[0]).toMatchObject({
      setupBeatId: "beat-2",
      payoffBeatId: "beat-19",
      sharedTerms: ["drawer", "locked"],
      gapScenes: 2,
    });
    expect(pairs[1]).toMatchObject({
      setupBeatId: "beat-3",
      payoffBeatId: "beat-21",
      sharedTerms: ["brass"],
      gapScenes: 3,
    });
    expect(unpairedSetupBeatIds).toEqual([]);
    expect(unpairedPayoffBeatIds).toEqual([]);
  });
});

describe("options", () => {
  it("can read declared only or detected only", () => {
    expect(report({ includeDetected: false }).summary).toMatchObject({
      beats: 8, declaredBeats: 8, detectedBeats: 0,
    });
    expect(report({ includeDeclared: false }).summary).toMatchObject({
      beats: 18, declaredBeats: 0, detectedBeats: 18,
    });
  });

  it("can gate sections and synopses out of declared beats", () => {
    // Sections: opening, midpoint, climax (3). Synopses: setup, payoff (2).
    expect(report({ sectionsAsBeats: false }).summary.declaredBeats).toBe(5);
    expect(report({ synopsesAsBeats: false }).summary.declaredBeats).toBe(6);
  });

  it("can exclude lyrics from detected scanning", () => {
    const script: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. STAGE - NIGHT" },
        { type: "character", text: "MARA" },
        { type: "lyrics", text: "I promise I will find you" },
      ],
    };
    expect(buildScreenplayBeatReport(script).summary.detectedBeats).toBe(1);
    expect(
      buildScreenplayBeatReport(script, { includeLyrics: false })
        .summary.detectedBeats,
    ).toBe(0);
  });

  it("clamps cluster options", () => {
    const spacing = report({
      clusterWindowElements: 1,
      clusterMinBeats: 3,
    }).spacing;
    for (const cluster of spacing.clusters) {
      expect(cluster.count).toBeGreaterThanOrEqual(3);
    }
    expect(report({ clusterWindowElements: 999 }).summary.clusters).toBe(1);
  });
});

describe("observations and edge cases", () => {
  const scriptOf = (elements: ScreenplayElement[]): ScreenplayScript => ({
    titlePage: [],
    elements,
  });

  it("empty script: no beats, no scenes, one observation", () => {
    const result = buildScreenplayBeatReport(scriptOf([]));
    expect(result.summary).toMatchObject({
      beats: 0, scenes: 0, beatsPerScene: null, beatsPer10Pages: null,
    });
    expect(result.scenes).toEqual([]);
    expect(result.acts).toEqual([]);
    expect(result.landmarks.every((row) => row.nearestBeatId === null))
      .toBe(true);
    expect(result.observations.map((row) => row.code)).toEqual(["no-beats"]);
  });

  it("prelude beats and a whole-script act row without act sections", () => {
    const result = buildScreenplayBeatReport(scriptOf([
      { type: "action", text: "MARA enters." },
      { type: "scene_heading", text: "INT. HOUSE - DAY" },
      { type: "action", text: "Dust." },
    ]));
    expect(result.summary.preludeBeats).toBe(1);
    expect(result.scenes[0]).toMatchObject({ sceneIndex: null, beats: 1 });
    expect(result.acts).toMatchObject([{ kind: "whole", beats: 1 }]);
    expect(result.observations.map((row) => row.code)).toContain(
      "prelude-beats",
    );
    expect(result.observations.map((row) => row.code)).toContain(
      "no-declared-beats",
    );
  });

  it("flags out-of-order and duplicate landmarks", () => {
    const result = buildScreenplayBeatReport(scriptOf([
      { type: "section", text: "Climax — the fight", depth: 2 },
      { type: "scene_heading", text: "INT. HOUSE - DAY" },
      { type: "section", text: "Midpoint — the turn", depth: 2 },
      { type: "scene_heading", text: "EXT. PORCH - NIGHT" },
      { type: "section", text: "Midpoint again", depth: 2 },
      { type: "scene_heading", text: "INT. HALL - NIGHT" },
    ]));
    const codes = result.observations.map((row) => row.code);
    expect(codes).toContain("landmarks-out-of-order");
    expect(codes).toContain("duplicate-landmark");
    expect(codes).toContain("no-detected-beats");
  });

  it("flags unpaired setups and payoffs", () => {
    const result = buildScreenplayBeatReport(scriptOf([
      { type: "scene_heading", text: "INT. HOUSE - DAY" },
      { type: "synopsis", text: "Setup: the silver locket" },
      { type: "synopsis", text: "Payoff: the wooden gate" },
    ]));
    expect(result.setupPayoff.pairs).toEqual([]);
    const codes = result.observations.map((row) => row.code);
    expect(codes).toContain("unpaired-setup");
    expect(codes).toContain("unpaired-payoff");
  });

  it("flags quiet runs, quiet opening/closing, and long gaps", () => {
    const filler = Array.from({ length: 30 }, () => ({
      type: "action" as const,
      text: "Dust settles on the sill.",
    }));
    const elements: ScreenplayElement[] = [
      { type: "scene_heading", text: "INT. A - DAY" },
      ...filler,
      { type: "scene_heading", text: "INT. B - DAY" },
      ...filler,
      { type: "scene_heading", text: "INT. C - DAY" },
      { type: "action", text: "MARA enters." },
      { type: "scene_heading", text: "INT. D - DAY" },
      ...filler,
    ];
    const result = buildScreenplayBeatReport(scriptOf(elements), {
      linesPerPage: 20,
      longGapPages: 1,
    });
    expect(result.spacing.quietRuns.map((row) => row.sceneIndexes))
      .toEqual([[1, 2], [4]]);
    const codes = result.observations.map((row) => row.code);
    expect(codes).toContain("opening-scene-quiet");
    expect(codes).toContain("closing-scene-quiet");
    // Only one beat, so no inter-beat gap exists to flag.
    expect(codes).not.toContain("long-gap");
    expect(result.summary.longestGapPages).toBeNull();
  });

  it("flags a long gap between distant beats", () => {
    const filler = Array.from({ length: 120 }, () => ({
      type: "action" as const,
      text: "Dust settles on the sill.",
    }));
    const result = buildScreenplayBeatReport(scriptOf([
      { type: "scene_heading", text: "INT. A - DAY" },
      { type: "action", text: "MARA enters." },
      ...filler,
      { type: "scene_heading", text: "INT. B - NIGHT" },
      { type: "action", text: "MARA leaves." },
    ]), { linesPerPage: 20, longGapPages: 5 });
    expect(result.summary.longestGapPages).toBeGreaterThanOrEqual(5);
    expect(result.observations.map((row) => row.code)).toContain("long-gap");
  });

  it("flags a single-category beat set", () => {
    const result = buildScreenplayBeatReport(scriptOf([
      { type: "scene_heading", text: "INT. HOUSE - DAY" },
      { type: "action", text: "MARA enters." },
      { type: "action", text: "JON enters." },
      { type: "action", text: "ANA enters." },
    ]));
    expect(result.observations.map((row) => row.code))
      .toContain("single-category");
  });
});

describe("Fountain integration", () => {
  it("reads beats from parsed Fountain source", () => {
    const script = parseFountain([
      "# Act One",
      "",
      "## Opening image — the locked drawer",
      "",
      "INT. HOUSE - KITCHEN - DAY",
      "",
      "= Setup: Mara and the locked drawer",
      "",
      "MARA enters and finds a letter. [[beat: setup — the brass key]]",
      "",
      "MARA",
      "We need to find Jon before midnight.",
      "",
    ].join("\n"));
    const result = buildScreenplayBeatReport(script);
    expect(result.summary.scenes).toBe(1);
    expect(result.summary.declaredBeats).toBe(3);
    expect(result.beats.map((beat) => beat.category)).toEqual([
      "unclassified", "setup", "setup", "entrance", "discovery",
      "goal", "deadline",
    ]);
    expect(result.beats[0].landmark).toBe("opening-image");
  });
});

describe("rendering", () => {
  it("renders a Markdown beat sheet with method and no advice", () => {
    const text = renderScreenplayBeatReport(report());
    expect(text).toContain("# Beat depth");
    expect(text).toContain("## At a glance");
    expect(text).toContain("Beats: 26 (8 declared, 18 detected)");
    expect(text).toContain("## Landmarks");
    expect(text).toContain("## Beat sheet");
    expect(text).toContain("beat-11");
    expect(text).toContain("## Scenes");
    expect(text).toContain("## Acts");
    expect(text).toContain("## Characters in beats");
    expect(text).toContain("## Spacing");
    expect(text).toContain("Setup → payoff: beat-2 → beat-19");
    expect(text).toContain("## Method");
    expect(text.toLowerCase()).not.toContain("you should");
    expect(text.toLowerCase()).not.toContain("consider adding");
  });

  it("caps beat rows and can omit sections", () => {
    const capped = renderScreenplayBeatReport(report(), { maxBeats: 3 });
    expect(capped).toContain("…and 23 more beat(s).");
    const lean = renderScreenplayBeatReport(report(), {
      includeBeats: false,
      includeScenes: false,
      includeObservations: false,
    });
    expect(lean).not.toContain("## Beat sheet");
    expect(lean).not.toContain("## Observations");
  });

  it("escapes pipes in evidence cells", () => {
    const result = buildScreenplayBeatReport({
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. HOUSE - DAY" },
        { type: "action", text: "MARA enters | stage left." },
      ],
    });
    expect(renderScreenplayBeatReport(result)).toContain("enters \\| stage");
  });

  it("renders the empty script without crashing", () => {
    const text = renderScreenplayBeatReport(
      buildScreenplayBeatReport({ titlePage: [], elements: [] }),
    );
    expect(text).toContain("No beats in the script.");
    expect(text).toContain("No declared beats and no detected");
  });
});
