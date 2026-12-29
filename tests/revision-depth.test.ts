// Tests for src/screenplay/revisionDepth.ts (wave 17 / lane 5):
// descriptive analysis of the revision-color layer — colors, drafts,
// scenes, runs, speakers, layer/script disagreements, observations,
// and Markdown rendering. No score or advice anywhere in the output.
import { describe, expect, it } from "vitest";
import { parseFountain } from "../src/screenplay/fountain";
import type { ScreenplayScript } from "../src/screenplay/fountain";
import {
  EMPTY_REVISION_LAYER,
  tagRevision,
} from "../src/screenplay/revisions";
import type { RevisionLayer } from "../src/screenplay/revisions";
import {
  buildRevisionDepthReport,
  inferCurrentDraft,
  renderRevisionDepthReport,
  revisionTagMatchesDraft,
} from "../src/screenplay/revisionDepth";

// Hand-counted fixture: 24 elements, 4 scenes, 13 valid tags
// (blue x5, pink x5, yellow/green/white x1), drafts 1/2/4 plus two
// unspecified, one color/draft mismatch, two orphan tags.
const SCRIPT: ScreenplayScript = {
  titlePage: [],
  elements: [
    { type: "section", text: "Act One", depth: 1 }, // 0
    { type: "action", text: "Cold open." }, // 1
    { type: "character", text: "NARRATOR" }, // 2
    { type: "dialogue", text: "It began long ago." }, // 3
    { type: "scene_heading", text: "INT. HOUSE - KITCHEN - DAY", sceneNumber: "1" }, // 4
    { type: "action", text: "MARA pours coffee." }, // 5
    { type: "character", text: "MARA" }, // 6
    { type: "dialogue", text: "We leave at dawn." }, // 7
    { type: "character", text: "JON" }, // 8
    { type: "dialogue", text: "Then pack the maps tonight." }, // 9
    { type: "note", text: "check timeline" }, // 10
    { type: "scene_heading", text: "INT. HOUSE - BEDROOM - NIGHT" }, // 11
    { type: "action", text: "Rain ticks." }, // 12
    { type: "character", text: "MARA" }, // 13
    { type: "parenthetical", text: "(softly)" }, // 14
    { type: "dialogue", text: "I hear it too." }, // 15
    { type: "scene_heading", text: "EXT. STREET - DAY" }, // 16
    { type: "action", text: "The street is empty." }, // 17
    { type: "character", text: "TOM" }, // 18
    { type: "dialogue", text: "Let her lead us." }, // 19
    { type: "scene_heading", text: "INT. CAFE - LATER" }, // 20
    { type: "action", text: "Cups steam." }, // 21
    { type: "character", text: "ANA" }, // 22
    { type: "dialogue", text: "We made it here." }, // 23
  ],
};

const LAYER: RevisionLayer = new Map([
  [1, { color: "blue", draft: 1, note: "new open" }],
  [3, { color: "blue", draft: 1 }],
  [4, { color: "pink", draft: 2 }],
  [6, { color: "blue", draft: 1 }],
  [7, { color: "pink", draft: 2, note: "sharper" }],
  [8, { color: "pink", draft: 2 }],
  [9, { color: "yellow", draft: 2 }], // draft 2 implies pink
  [10, { color: "pink", draft: 2 }],
  [12, { color: "blue", draft: 1 }],
  [14, { color: "blue" }],
  [15, { color: "pink", draft: 2 }],
  [19, { color: "green", draft: 4, note: "new ending beat" }],
  [22, { color: "white" }],
  [99, { color: "blue", draft: 1 }], // orphan: past the end
  [-1, { color: "pink", draft: 2 }], // orphan: negative
]);

function report() {
  return buildRevisionDepthReport(SCRIPT, LAYER);
}

describe("summary", () => {
  it("counts tags, words, lines, colors, and drafts", () => {
    const result = report();
    expect(result.descriptiveOnly).toBe(true);
    expect(result.summary).toMatchObject({
      elements: 24,
      tagged: 13,
      untagged: 11,
      taggedShare: 0.5417,
      orphanTags: 2,
      orphanIndexes: [-1, 99],
      printingElements: 22,
      taggedPrinting: 12,
      taggedNonPrinting: 1,
      totalWords: 63,
      taggedWords: 35,
      taggedWordShare: 0.5556,
      totalFormattedLines: 22,
      taggedFormattedLines: 12,
      taggedLineShare: 0.5455,
      pagesTouched: 1,
      touchedPages: [1],
      colorsPresent: ["white", "blue", "pink", "yellow", "green"],
      colorCount: 5,
      colorConcentration: 0.3136,
      draftsPresent: [1, 2, 4],
      draftCount: 3,
      unspecifiedDraftTags: 2,
      draftGaps: [3],
      earliestDraft: 1,
      latestDraft: 4,
      currentDraft: 4,
      currentDraftSource: "inferred-max-draft",
      currentColor: "green",
      currentColorLabel: "Green",
      tagsInCurrentColor: 1,
      tagsInCurrentDraft: 1,
      tagsBeforeCurrentDraft: 10,
      tagsAfterCurrentDraft: 0,
      colorDraftMismatches: 1,
      scenes: 4,
      scenesTouched: 4,
      scenesUntouched: [],
      scenesFullyTagged: [],
      heavilyRevisedScenes: [1, 2],
      heavilyRevisedSceneShare: 0.5,
      multiColorScenes: [1, 2],
      headingTaggedScenes: [1],
      preludeElements: 4,
      preludeTagged: 2,
      meanSceneTaggedShare: 0.4893,
      medianSceneTaggedShare: 0.425,
      sceneConcentration: 0.3884,
      taggedRuns: 7,
      longestTaggedRun: 5,
      longTaggedRuns: 1,
      untaggedStretches: 8,
      longestUntaggedStretch: 3,
      notesPresent: 3,
      distinctNotes: 3,
      speakers: 5,
      speakersWithTaggedMaterial: 5,
      unattributedSpokenElements: 0,
    });
    expect(result.summary.colorsAbsent)
      .toEqual(["goldenrod", "buff", "salmon", "cherry", "tan"]);
    expect(result.summary.estimatedPages).toBeGreaterThan(0);
  });

  it("reads the current draft from the option when supplied", () => {
    const result = buildRevisionDepthReport(SCRIPT, LAYER, {
      currentDraft: 2,
    });
    expect(result.summary).toMatchObject({
      currentDraft: 2,
      currentDraftSource: "option",
      currentColor: "pink",
      currentColorLabel: "Pink",
      tagsInCurrentColor: 5,
      tagsInCurrentDraft: 6,
      tagsBeforeCurrentDraft: 4,
      tagsAfterCurrentDraft: 1,
    });
    const future = result.observations.find(
      (o) => o.code === "future-draft-tags");
    expect(future?.elementIndexes).toEqual([19]);
    expect(future?.drafts).toEqual([4]);
    expect(result.method.join(" ")).toContain("supplied by the caller");
    expect(result.byDraft.find((row) => row.draft === 2)?.isCurrentDraft)
      .toBe(true);
  });

  it("flags an absent current color and clamps thresholds", () => {
    const absent = buildRevisionDepthReport(SCRIPT, LAYER, {
      currentDraft: 5, // goldenrod; none present
    });
    expect(absent.summary).toMatchObject({
      currentColor: "goldenrod",
      tagsInCurrentColor: 0,
    });
    expect(absent.observations.map((o) => o.code))
      .toContain("current-color-absent");

    const loose = buildRevisionDepthReport(SCRIPT, LAYER, {
      heavilyRevisedSceneShare: 0.1,
      longTaggedRun: 2,
    });
    expect(loose.summary.heavilyRevisedScenes).toEqual([1, 2, 3, 4]);
    expect(loose.summary.longTaggedRuns).toBe(3);
    const clamped = buildRevisionDepthReport(SCRIPT, LAYER, {
      heavilyRevisedSceneShare: 9,
      longTaggedRun: 1,
    });
    expect(clamped.summary.heavilyRevisedSceneShare).toBe(1);
    expect(clamped.summary.longTaggedRunThreshold).toBe(2);
    const fallback = buildRevisionDepthReport(SCRIPT, LAYER, {
      heavilyRevisedSceneShare: Number.NaN,
      longTaggedRun: Number.NaN,
      currentDraft: -3,
    });
    expect(fallback.summary.heavilyRevisedSceneShare).toBe(0.5);
    expect(fallback.summary.longTaggedRunThreshold).toBe(5);
    expect(fallback.summary.currentDraftSource).toBe("inferred-max-draft");
  });
});

describe("by color and by draft", () => {
  it("rows colors in draft order with scenes, drafts, and runs", () => {
    const result = report();
    expect(result.byColor.map((row) => row.color))
      .toEqual(["white", "blue", "pink", "yellow", "green"]);
    const blue = result.byColor[1];
    expect(blue).toMatchObject({
      label: "Blue",
      order: 1,
      count: 5,
      shareOfElements: 0.2083,
      shareOfTagged: 0.3846,
      words: 10,
      scenes: [1, 2],
      sceneCount: 2,
      preludeCount: 2,
      firstElementIndex: 1,
      lastElementIndex: 14,
      firstScene: 1,
      lastScene: 2,
      drafts: [1],
      unspecifiedDraftTags: 1,
      mismatchedDraftTags: 0,
      notes: 1,
      runs: 5,
      longestRun: 1,
    });
    expect(blue.swatch).toBe("#7bb8e8");
    expect(blue.elementTypes).toEqual([
      { type: "action", count: 2 },
      { type: "character", count: 1 },
      { type: "dialogue", count: 1 },
      { type: "parenthetical", count: 1 },
    ]);
    const pink = result.byColor[2];
    expect(pink).toMatchObject({
      count: 5,
      scenes: [1, 2],
      preludeCount: 0,
      drafts: [2],
      runs: 4, // 4, then 7-8, then 10, then 15
      longestRun: 2,
    });
  });

  it("groups drafts ascending with unspecified last", () => {
    const result = report();
    expect(result.byDraft.map((row) => row.draft)).toEqual([1, 2, 4, null]);
    expect(result.byDraft[0]).toMatchObject({
      label: "Blue",
      expectedColor: "blue",
      count: 4,
      matchingColorTags: 4,
      mismatchedColorTags: 0,
      scenes: [1, 2],
      preludeCount: 2,
      firstElementIndex: 1,
      lastElementIndex: 12,
      isCurrentDraft: false,
    });
    expect(result.byDraft[1]).toMatchObject({
      label: "Pink",
      expectedColor: "pink",
      count: 6,
      matchingColorTags: 5,
      mismatchedColorTags: 1,
      scenes: [1, 2],
      notes: 1,
    });
    expect(result.byDraft[1].colors).toEqual([
      { color: "pink", label: "Pink", count: 5 },
      { color: "yellow", label: "Yellow", count: 1 },
    ]);
    expect(result.byDraft[2]).toMatchObject({
      label: "Green",
      count: 1,
      isCurrentDraft: true,
    });
    expect(result.byDraft[3]).toMatchObject({
      label: "Unspecified",
      expectedColor: null,
      count: 2,
      matchingColorTags: 0,
      mismatchedColorTags: 0,
    });
  });

  it("reads double drafts and tag/draft agreement directly", () => {
    expect(revisionTagMatchesDraft({ color: "blue", draft: 1 })).toBe(true);
    expect(revisionTagMatchesDraft({ color: "blue", draft: 10 })).toBe(true);
    expect(revisionTagMatchesDraft({ color: "pink", draft: 10 })).toBe(false);
    expect(revisionTagMatchesDraft({ color: "white", draft: 0 })).toBe(true);
    expect(revisionTagMatchesDraft({ color: "blue" })).toBeNull();
    expect(inferCurrentDraft(LAYER, SCRIPT.elements.length)).toBe(4);
    expect(inferCurrentDraft(EMPTY_REVISION_LAYER)).toBeNull();

    const doubled = buildRevisionDepthReport(SCRIPT, new Map([
      [5, { color: "blue", draft: 10 }],
      [7, { color: "pink", draft: 11 }],
    ]));
    expect(doubled.byDraft.map((row) => row.label))
      .toEqual(["Double Blue", "Double Pink"]);
    expect(doubled.summary).toMatchObject({
      currentDraft: 11,
      currentColor: "pink",
      currentColorLabel: "Double Pink",
      draftGaps: [],
      colorDraftMismatches: 0,
    });
  });
});

describe("scenes, prelude, and element types", () => {
  it("rows each scene with share, colors, and speakers", () => {
    const result = report();
    expect(result.scenes).toHaveLength(4);
    const [first, second, third, fourth] = result.scenes;
    expect(first).toMatchObject({
      index: 1,
      number: "1",
      heading: "INT. HOUSE - KITCHEN - DAY",
      elementRange: { start: 4, endExclusive: 11 },
      actLabel: "Act One",
      totalElements: 7,
      tagged: 6,
      untagged: 1,
      taggedShare: 0.8571,
      headingTagged: true,
      fullyTagged: false,
      untouched: false,
      heavilyRevised: true,
      dominantColor: "pink",
      drafts: [1, 2],
      unspecifiedDraftTags: 0,
      words: 20,
      taggedWords: 17,
      speakers: ["MARA", "JON"],
      taggedSpeakers: ["MARA", "JON"],
      notes: 1,
    });
    expect(first.colors).toEqual([
      { color: "blue", label: "Blue", count: 1, shareOfSceneTagged: 0.1667 },
      { color: "pink", label: "Pink", count: 4, shareOfSceneTagged: 0.6667 },
      { color: "yellow", label: "Yellow", count: 1, shareOfSceneTagged: 0.1667 },
    ]);
    expect(second).toMatchObject({
      totalElements: 5,
      tagged: 3,
      taggedShare: 0.6,
      dominantColor: "blue",
      drafts: [1, 2],
      unspecifiedDraftTags: 1,
      words: 12,
      taggedWords: 7,
      speakers: ["MARA"],
      taggedSpeakers: ["MARA"],
    });
    expect(third).toMatchObject({
      tagged: 1,
      taggedShare: 0.25,
      heavilyRevised: false,
      dominantColor: "green",
      drafts: [4],
      taggedSpeakers: ["TOM"],
    });
    expect(fourth).toMatchObject({
      tagged: 1,
      dominantColor: "white",
      drafts: [],
      unspecifiedDraftTags: 1,
      taggedSpeakers: ["ANA"],
    });
    expect(result.prelude).toMatchObject({
      elementRange: { start: 0, endExclusive: 4 },
      totalElements: 4,
      tagged: 2,
      taggedShare: 0.5,
      drafts: [1],
      words: 9,
      taggedWords: 6,
    });
    expect(result.prelude?.colors)
      .toEqual([{ color: "blue", label: "Blue", count: 2 }]);
  });

  it("inventories every element type, printing or not", () => {
    const result = report();
    expect(result.byElementType).toHaveLength(13);
    const byType = new Map(result.byElementType.map((row) => [row.type, row]));
    expect(byType.get("dialogue")).toMatchObject({
      prints: true, total: 6, tagged: 5, untagged: 1, taggedShare: 0.8333,
    });
    expect(byType.get("character")).toMatchObject({ total: 6, tagged: 3 });
    expect(byType.get("action")).toMatchObject({ total: 5, tagged: 2 });
    expect(byType.get("scene_heading")).toMatchObject({ total: 4, tagged: 1 });
    expect(byType.get("note")).toMatchObject({
      prints: false, total: 1, tagged: 1,
    });
    expect(byType.get("section")).toMatchObject({
      prints: false, total: 1, tagged: 0,
    });
    expect(byType.get("boneyard")).toMatchObject({ total: 0, tagged: 0 });
    expect(result.byElementType.reduce((sum, row) => sum + row.tagged, 0))
      .toBe(13);
  });
});

describe("runs, transitions, speakers, and notes", () => {
  it("clusters consecutive tags and the stretches between them", () => {
    const result = report();
    expect(result.taggedRuns.map((run) => [
      run.startElementIndex, run.endElementIndex, run.length,
    ])).toEqual([
      [1, 1, 1], [3, 4, 2], [6, 10, 5], [12, 12, 1],
      [14, 15, 2], [19, 19, 1], [22, 22, 1],
    ]);
    const crossing = result.taggedRuns[1];
    expect(crossing).toMatchObject({
      scenes: [1],
      includesPrelude: true,
      drafts: [1, 2],
      preview: "It began long ago.",
      long: false,
    });
    expect(crossing.colors).toEqual([
      { color: "blue", label: "Blue", count: 1 },
      { color: "pink", label: "Pink", count: 1 },
    ]);
    const longest = result.taggedRuns[2];
    expect(longest).toMatchObject({
      scenes: [1],
      includesPrelude: false,
      words: 13,
      long: true,
    });
    expect(result.untaggedStretches.map((stretch) => [
      stretch.startElementIndex, stretch.endElementIndex,
    ])).toEqual([
      [0, 0], [2, 2], [5, 5], [11, 11], [13, 13],
      [16, 18], [20, 21], [23, 23],
    ]);
    expect(result.untaggedStretches[5]).toMatchObject({
      length: 3, scenes: [3], includesPrelude: false,
    });
  });

  it("counts adjacent color steps", () => {
    const result = report();
    expect(result.colorTransitions).toEqual([
      {
        from: "blue", to: "pink", count: 3,
        landingElementIndexes: [4, 7, 15],
      },
      { from: "pink", to: "pink", count: 1, landingElementIndexes: [8] },
      { from: "pink", to: "yellow", count: 1, landingElementIndexes: [9] },
      { from: "yellow", to: "pink", count: 1, landingElementIndexes: [10] },
    ]);
  });

  it("attributes tagged material to speakers by cue", () => {
    const result = report();
    expect(result.characters.map((row) => row.name))
      .toEqual(["MARA", "JON", "NARRATOR", "TOM", "ANA"]);
    expect(result.characters[0]).toMatchObject({
      cues: 2,
      taggedCues: 1,
      spokenElements: 2,
      taggedSpokenElements: 2,
      spokenWords: 8,
      taggedSpokenWords: 8,
      taggedSpokenWordShare: 1,
      parentheticals: 1,
      taggedParentheticals: 1,
      taggedElements: 4,
      taggedScenes: [1, 2],
      firstTaggedElementIndex: 6,
      lastTaggedElementIndex: 15,
    });
    expect(result.characters[0].colors).toEqual([
      { color: "blue", label: "Blue", count: 2 },
      { color: "pink", label: "Pink", count: 2 },
    ]);
    expect(result.characters[2]).toMatchObject({
      name: "NARRATOR",
      taggedCues: 0,
      taggedSpokenWords: 4,
      taggedScenes: [],
    });
    expect(result.characters[4]).toMatchObject({
      name: "ANA",
      taggedCues: 1,
      taggedSpokenWords: 0,
      taggedSpokenWordShare: 0,
    });
    expect(result.notes).toEqual([
      {
        elementIndex: 1, sceneIndex: null, color: "blue",
        draft: 1, note: "new open",
      },
      {
        elementIndex: 7, sceneIndex: 1, color: "pink",
        draft: 2, note: "sharper",
      },
      {
        elementIndex: 19, sceneIndex: 3, color: "green",
        draft: 4, note: "new ending beat",
      },
    ]);
  });
});

describe("observations", () => {
  it("states measured facts with evidence, nothing prescriptive", () => {
    const result = report();
    const byCode = new Map(result.observations.map((o) => [o.code, o]));
    expect(byCode.get("orphan-tags")?.elementIndexes).toEqual([-1, 99]);
    expect(byCode.get("white-tags")?.elementIndexes).toEqual([22]);
    expect(byCode.get("color-draft-mismatch")?.elementIndexes).toEqual([9]);
    expect(byCode.get("color-draft-mismatch")?.drafts).toEqual([2]);
    expect(byCode.get("unspecified-draft-tags")?.elementIndexes)
      .toEqual([14, 22]);
    expect(byCode.get("draft-gaps")?.drafts).toEqual([3]);
    expect(byCode.get("heavily-revised-scenes")?.sceneIndexes).toEqual([1, 2]);
    expect(byCode.get("multi-color-scenes")?.sceneIndexes).toEqual([1, 2]);
    expect(byCode.get("heading-tagged-scenes")?.elementIndexes).toEqual([4]);
    expect(byCode.get("prelude-tags")?.elementIndexes).toEqual([1, 3]);
    expect(byCode.get("non-printing-tags")?.elementIndexes).toEqual([10]);
    expect(byCode.get("long-tagged-runs")?.elementIndexes).toEqual([6]);
    expect(byCode.get("notes-present")?.sceneIndexes).toEqual([1, 3]);
    expect(byCode.has("untouched-scenes")).toBe(false);
    expect(byCode.has("fully-tagged-scenes")).toBe(false);
    expect(byCode.has("future-draft-tags")).toBe(false);
    for (const observation of result.observations) {
      expect(observation.message).not.toMatch(
        /should|recommend|consider|verdict|grade/i);
    }
  });
});

describe("edge cases", () => {
  it("handles an empty script and an orphan-only layer", () => {
    const result = buildRevisionDepthReport(
      { titlePage: [], elements: [] },
      new Map([[0, { color: "blue", draft: 1 }]]),
    );
    expect(result.summary).toMatchObject({
      elements: 0,
      tagged: 0,
      taggedShare: 0,
      orphanTags: 1,
      currentDraft: null,
      currentDraftSource: null,
      currentColor: null,
      meanSceneTaggedShare: null,
      medianSceneTaggedShare: null,
      longestTaggedRun: 0,
      longestUntaggedStretch: 0,
    });
    expect(result.byColor).toEqual([]);
    expect(result.byDraft).toEqual([]);
    expect(result.scenes).toEqual([]);
    expect(result.prelude).toBeNull();
    expect(result.observations.map((o) => o.code))
      .toEqual(expect.arrayContaining(["no-elements", "orphan-tags"]));
    expect(renderRevisionDepthReport(result))
      .toContain("No revision tags in the layer.");
  });

  it("handles no tags, all tags, and untouched/fully tagged scenes", () => {
    const untagged = buildRevisionDepthReport(SCRIPT, EMPTY_REVISION_LAYER);
    expect(untagged.summary).toMatchObject({
      tagged: 0,
      scenesTouched: 0,
      scenesUntouched: [1, 2, 3, 4],
      currentDraft: null,
      colorConcentration: 0,
      sceneConcentration: 0,
    });
    expect(untagged.observations.map((o) => o.code)).toContain("no-tags");
    // Untouched scenes are only remarked on beside tagged material.
    expect(untagged.observations.map((o) => o.code))
      .not.toContain("untouched-scenes");
    expect(untagged.untaggedStretches).toEqual([
      {
        startElementIndex: 0, endElementIndex: 23, length: 24,
        scenes: [1, 2, 3, 4], includesPrelude: true,
      },
    ]);

    const sceneThree = tagRevision(
      EMPTY_REVISION_LAYER, [16, 17, 18, 19], "blue", { draft: 1 });
    const partial = buildRevisionDepthReport(SCRIPT, sceneThree);
    expect(partial.summary.scenesFullyTagged).toEqual([3]);
    expect(partial.summary.scenesUntouched).toEqual([1, 2, 4]);
    expect(partial.observations.map((o) => o.code)).toEqual(
      expect.arrayContaining(["fully-tagged-scenes", "untouched-scenes"]));

    const everything = tagRevision(
      EMPTY_REVISION_LAYER,
      SCRIPT.elements.map((_, index) => index),
      "pink",
      { draft: 2 },
    );
    const full = buildRevisionDepthReport(SCRIPT, everything);
    expect(full.summary).toMatchObject({
      tagged: 24,
      taggedShare: 1,
      scenesFullyTagged: [1, 2, 3, 4],
      taggedRuns: 1,
      longestTaggedRun: 24,
      untaggedStretches: 0,
    });
    expect(full.observations.map((o) => o.code)).toContain("all-tagged");
  });

  it("keeps unattributed spoken elements out of the speaker rows", () => {
    const script: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "dialogue", text: "Words with no cue." },
        { type: "scene_heading", text: "INT. ROOM - DAY" },
        { type: "character", text: "MARA" },
        { type: "dialogue", text: "Hello room." },
      ],
    };
    const result = buildRevisionDepthReport(script, new Map([
      [0, { color: "blue", draft: 1 }],
      [3, { color: "blue", draft: 1 }],
    ]));
    expect(result.summary).toMatchObject({
      unattributedSpokenElements: 1,
      unattributedTaggedSpokenElements: 1,
      speakers: 1,
    });
    expect(result.characters[0]).toMatchObject({
      name: "MARA",
      spokenWords: 2,
      taggedSpokenWords: 2,
      taggedScenes: [1],
    });
    expect(result.prelude).toMatchObject({ tagged: 1, totalElements: 1 });
  });

  it("works over a parsed Fountain script and is pure/deterministic", () => {
    const script = parseFountain(
      "INT. ROOM - DAY\n\nMARA\nHello there friend.\n\n" +
      "EXT. STREET - NIGHT\n\nRain falls.\n",
    );
    const layer = tagRevision(
      EMPTY_REVISION_LAYER, [2], "blue", { draft: 1, note: "kept" });
    const scriptSnapshot = JSON.stringify(script);
    const layerSnapshot = JSON.stringify([...layer.entries()]);
    const first = buildRevisionDepthReport(script, layer);
    const second = buildRevisionDepthReport(script, layer);
    expect(first).toEqual(second);
    expect(JSON.stringify(script)).toBe(scriptSnapshot);
    expect(JSON.stringify([...layer.entries()])).toBe(layerSnapshot);
    expect(first.summary).toMatchObject({
      scenes: 2,
      tagged: 1,
      scenesTouched: 1,
      scenesUntouched: [2],
    });
    expect(first.scenes[0].taggedSpeakers).toEqual(["MARA"]);
    expect(first.method.join(" ")).toContain("55 lines/page");
    const dense = buildRevisionDepthReport(script, layer, {
      linesPerPage: 80,
    });
    expect(dense.method.join(" ")).toContain("80 lines/page");
  });
});

describe("renderRevisionDepthReport", () => {
  it("renders a Markdown sheet with colors, drafts, and scenes", () => {
    const sheet = renderRevisionDepthReport(report());
    expect(sheet).toContain(
      "# Revision depth — colors, drafts, and where they fall");
    expect(sheet).toContain("Elements: 24 · Tagged: 13 (54%)");
    expect(sheet).toContain("Current draft: 4 (Green, inferred-max-draft)");
    expect(sheet).toContain("| Blue | 5 | 38% | 10 | 2 | 1–2 | 5 |");
    expect(sheet).toContain("| 2 | Pink | 6 | Pink ×5, Yellow ×1 | 2 |");
    expect(sheet).toContain("Draft numbers with no tags: 3");
    expect(sheet).toContain(
      "| 1 | INT. HOUSE - KITCHEN - DAY | 6/7 | 86% |");
    expect(sheet).toContain("Before scene 1: 2/4 element(s) tagged");
    expect(sheet).toContain("| MARA | 1/2 | 8/8 | 100% | 1, 2 |");
    expect(sheet).toContain("Elements 6–10 (5 tagged");
    expect(sheet).toContain("## Observations");
    expect(sheet).toContain("## Method");
    expect(sheet).not.toMatch(/recommend|should|verdict|grade:/i);
  });

  it("honours render caps and section switches", () => {
    const result = report();
    const capped = renderRevisionDepthReport(result, {
      maxScenes: 2,
      maxCharacters: 2,
      maxRuns: 3,
    });
    expect(capped).toContain("…and 2 more scene(s).");
    expect(capped).toContain("…and 3 more speaker(s).");
    expect(capped).toContain("…and 4 more run(s).");
    const bare = renderRevisionDepthReport(result, {
      includeScenes: false,
      includeObservations: false,
    });
    expect(bare).not.toContain("## Scenes");
    expect(bare).not.toContain("## Observations");
    expect(bare).toContain("## Colors");
    expect(bare).toContain("## Drafts");
  });
});
