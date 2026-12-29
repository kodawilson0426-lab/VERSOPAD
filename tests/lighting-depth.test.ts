// Tests for src/screenplay/lightingDepth.ts (wave 28 / lane 5):
// descriptive lighting cues in action / centred elements,
// source / tone / spatial wording, fenced ambiguities,
// frequency and placement, and scene coverage.
// Descriptive only: no score, grade, or advice anywhere in output.
import { describe, expect, it } from "vitest";
import { parseFountain } from "../src/screenplay/fountain";
import type { ScreenplayScript } from "../src/screenplay/fountain";
import {
  SCREENPLAY_LIGHTING_CATEGORIES,
  SCREENPLAY_LIGHTING_CATEGORY_DEFS,
  SCREENPLAY_LIGHTING_PHRASES,
  SCREENPLAY_LIGHTING_SOURCES,
  SCREENPLAY_LIGHTING_SPATIAL,
  SCREENPLAY_LIGHTING_VERBS,
  buildScreenplayLightingDepthReport,
  classifyScreenplayLightingText,
  extractScreenplayLightingCues,
  extractScreenplayLightingSceneCoverage,
  renderScreenplayLightingDepthReport,
  screenplayLightingExcerpt,
} from "../src/screenplay/lightingDepth";

// Hand-counted fixture: 22 elements, 4 scenes (3 with lighting
// language, 1 without), 14 mentions in 9 categories — 7 declared,
// 7 prose; 12 in action, 2 centred. Dialogue lighting words, the
// FADE TO BLACK transition, and slugline times are never scanned.
const SCRIPT: ScreenplayScript = {
  titlePage: [{ key: "Title", value: "Harbor Light" }],
  elements: [
    { type: "section", text: "Act One", depth: 1 }, // 0
    { type: "centered",
      text: "LIGHTING: cold blue from the window" }, // 1
    { type: "scene_heading", text: "INT. KITCHEN - NIGHT",
      sceneNumber: "1" }, // 2
    { type: "action",
      text: "Candlelight flickers across MARA'S face. " +
        "Her shadow stretches down the hall." }, // 3
    { type: "action",
      text: "The blue neon sign buzzes outside the window." }, // 4
    { type: "character", text: "MARA" }, // 5
    { type: "dialogue",
      text: "Turn off the light and light a candle." }, // 6 spoken
    { type: "action",
      text: "LIGHTS UP on the table. A pool of light gathers " +
        "on the table." }, // 7
    { type: "transition", text: "FADE TO BLACK:" }, // 8 unscanned
    { type: "scene_heading", text: "EXT. HARBOR - DAWN" }, // 9
    { type: "action",
      text: "First light through the blinds. Dawn breaks over " +
        "black water." }, // 10
    { type: "action",
      text: "Moonlight spills across the dock. MARA'S " +
        "silhouette waits in shadow." }, // 11
    { type: "character", text: "JON" }, // 12
    { type: "dialogue", text: "Cast off." }, // 13
    { type: "scene_heading", text: "INT. STAIRWELL - DAY" }, // 14
    { type: "action",
      text: "Mara climbs the stairs and hums." }, // 15
    { type: "character", text: "MARA" }, // 16
    { type: "dialogue", text: "It still ticks." }, // 17
    { type: "scene_heading", text: "EXT. ALLEY - NIGHT" }, // 18
    { type: "action",
      text: "A streetlight flickers overhead. The lights go " +
        "out." }, // 19
    { type: "centered", text: "BLACKOUT" }, // 20
    { type: "centered", text: "THE END" }, // 21
  ],
};

function report() {
  return buildScreenplayLightingDepthReport(SCRIPT);
}

describe("summary and placement", () => {
  it("counts mentions, form, element types, and coverage", () => {
    const result = report();
    expect(result.descriptiveOnly).toBe(true);
    expect(result.summary).toMatchObject({
      elements: 22,
      scenes: 4,
      scannedElements: 10,
      actionWords: 66,
      mentions: 14,
      distinctCategories: 9,
      distinctSources: 5,
      distinctTones: 2,
      distinctSpatial: 4,
      distinctVerbs: 4,
      distinctDetails: 1,
      declared: 7,
      prose: 7,
      inAction: 12,
      inCentered: 2,
      genericMentions: 0,
      labelNamed: 3,
      sourceNamed: 6,
      toneNamed: 2,
      spatialNamed: 5,
      verbNamed: 5,
      modifierCarrying: 1,
      detailNamed: 1,
      prelude: 1,
      sceneOpening: 6,
      withinScenes: 6,
      sceneClosing: 1,
      noScenes: 0,
      scenesWithLighting: 3,
      scenesWithoutLighting: 1,
      sceneCoverage: 0.75,
      longestUncoveredRun: 1,
      mentionsPerScene: 3.5,
      multiMentionElements: 5,
      largestElementMentionCount: 3,
      firstMention: "LIGHTING:",
      firstMentionCategory: "lighting-cue",
      firstMentionElement: 1,
      lastMention: "BLACKOUT",
      lastMentionCategory: "lighting-cue",
      lastMentionElement: 20,
      leadingElements: 1,
      trailingElements: 1,
      meanGapElements: 0.9231,
      medianGapElements: 0,
      longestGapElements: 7,
    });
  });

  it("places mentions by scene and scene position", () => {
    const mentions = report().mentions;
    expect(mentions.map((m) => [m.elementIndex, m.category,
      m.placement, m.sceneIndex])).toEqual([
      [1, "lighting-cue", "prelude", null],
      [3, "candlelight", "scene-opening", 1],
      [3, "shadow", "scene-opening", 1],
      [4, "neon", "within-scene", 1],
      [7, "lighting-cue", "within-scene", 1],
      [7, "beam-spill", "within-scene", 1],
      [10, "dawn-dusk", "scene-opening", 2],
      [10, "dawn-dusk", "scene-opening", 2],
      [11, "moonlight", "within-scene", 2],
      [11, "shadow", "within-scene", 2],
      [11, "shadow", "within-scene", 2],
      [19, "electric-light", "scene-opening", 4],
      [19, "light-change", "scene-opening", 4],
      [20, "lighting-cue", "scene-closing", 4],
    ]);
    const closing = mentions.find((m) => m.elementIndex === 20);
    expect(closing?.isLastPrintingInScene).toBe(false);
    expect(closing?.sceneHeading).toBe("EXT. ALLEY - NIGHT");
    expect(mentions[0].elementsSincePrevious).toBeNull();
    expect(mentions[1].elementsSincePrevious).toBe(1);
    expect(mentions[2].elementsSincePrevious).toBe(0);
    expect(mentions[10].mentionsInElement).toBe(3);
    expect(mentions[10].indexInElement).toBe(2);
  });

  it("reads label, source, tone, spatial, verb, detail", () => {
    const mentions = report().mentions;
    const byEvidence = new Map(mentions.map((m) => [m.evidence, m]));
    expect(byEvidence.get("LIGHTING:")).toMatchObject({
      label: "lighting", tone: "cold",
      detail: "cold blue from the window",
      casing: "uppercase", form: "declared",
    });
    expect(byEvidence.get("Candlelight flickers")).toMatchObject({
      source: "candle", verb: "flicker", spatial: "across",
      form: "declared",
    });
    expect(byEvidence.get("shadow stretches")).toMatchObject({
      verb: "stretch", form: "prose",
    });
    expect(byEvidence.get("neon sign")).toMatchObject({
      source: "neon", tone: "blue", spatial: "outside",
      casing: "lowercase", form: "prose",
    });
    expect(byEvidence.get("LIGHTS UP")).toMatchObject({
      label: "lights up", verb: null,
    });
    expect(byEvidence.get("pool of light")).toMatchObject({
      category: "beam-spill", source: null,
    });
    expect(byEvidence.get("First light through the blinds")).toMatchObject({
      source: "sun", spatial: "through-window",
      modifiers: ["first"],
    });
    expect(byEvidence.get("Dawn breaks")).toMatchObject({
      verb: "break", form: "declared",
    });
    expect(byEvidence.get("Moonlight")).toMatchObject({
      source: "moon", spatial: "across",
    });
    expect(byEvidence.get("streetlight flickers")).toMatchObject({
      source: "streetlight", verb: "flicker",
      spatial: "overhead", form: "prose",
    });
    expect(byEvidence.get("lights go out")).toMatchObject({
      verb: "go", form: "prose",
    });
    expect(byEvidence.get("BLACKOUT")).toMatchObject({
      label: "blackout", form: "declared",
    });
  });
});

describe("scene coverage", () => {
  it("reports every scene, covered or not", () => {
    const coverage = report().sceneCoverage;
    expect(coverage).toHaveLength(4);
    expect(coverage[0]).toMatchObject({
      sceneIndex: 1,
      sceneNumber: "1",
      heading: "INT. KITCHEN - NIGHT",
      mentions: 5,
      hasLighting: true,
      declared: 2,
      prose: 3,
      categories: ["candlelight", "shadow", "neon",
        "lighting-cue", "beam-spill"],
      sources: ["candle", "neon"],
      tones: ["blue"],
      verbs: ["flicker", "stretch"],
      actionWords: 32,
      firstMentionElement: 3,
      lastMentionElement: 7,
      opensWithLighting: true,
      closesWithLighting: false,
      elementIndexes: [3, 4, 7],
    });
    expect(coverage[1]).toMatchObject({
      mentions: 5,
      declared: 3,
      prose: 2,
      categories: ["dawn-dusk", "moonlight", "shadow"],
      sources: ["sun", "moon"],
      opensWithLighting: true,
      closesWithLighting: false,
    });
    expect(coverage[2]).toMatchObject({
      mentions: 0,
      hasLighting: false,
      categories: [],
      firstMentionElement: null,
      opensWithLighting: false,
      closesWithLighting: false,
    });
    expect(coverage[3]).toMatchObject({
      mentions: 3,
      declared: 1,
      prose: 2,
      categories: ["electric-light", "light-change",
        "lighting-cue"],
      opensWithLighting: true,
      closesWithLighting: true,
    });
  });

  it("extract helpers agree with the report", () => {
    expect(extractScreenplayLightingCues(SCRIPT))
      .toEqual(report().mentions);
    expect(extractScreenplayLightingSceneCoverage(SCRIPT))
      .toEqual(report().sceneCoverage);
  });
});

describe("rows, gaps, and thirds", () => {
  it("tallies categories with declared/prose and scene spread", () => {
    const rows = report().categoryRows;
    expect(rows.map((row) => row.category))
      .toEqual([...SCREENPLAY_LIGHTING_CATEGORIES]);
    const cue = rows.find((row) => row.category === "lighting-cue");
    expect(cue).toMatchObject({
      count: 3, declared: 3, prose: 0, scenes: 2,
      firstElementIndex: 1, lastElementIndex: 20,
    });
    const shadow = rows.find((row) => row.category === "shadow");
    expect(shadow?.count).toBe(3);
    expect(shadow?.shareOfMentions).toBe(0.2143);
    expect(rows.find((row) => row.category === "darkness")?.count)
      .toBe(0);
  });

  it("tallies source, tone, spatial, verb, and modifier wording", () => {
    const result = report();
    expect(result.sourceRows.map((row) => row.value))
      .toEqual([...SCREENPLAY_LIGHTING_SOURCES]);
    expect(result.sourceRows.find((row) => row.value === "sun"))
      .toMatchObject({ count: 2, share: 0.3333 });
    expect(result.spatialRows.map((row) => row.value))
      .toEqual([...SCREENPLAY_LIGHTING_SPATIAL]);
    expect(result.spatialRows.find((row) => row.value === "across"))
      .toMatchObject({ count: 2, share: 0.4 });
    expect(result.toneRows.map((row) => row.value).sort())
      .toEqual(["blue", "cold"]);
    expect(result.labelRows.map((row) => row.value).sort())
      .toEqual(["blackout", "lighting", "lights up"]);
    expect(result.verbRows.find((row) => row.value === "flicker"))
      .toMatchObject({ count: 2, share: 0.4 });
    expect(result.modifierRows.map((row) => row.value))
      .toEqual(["first"]);
    expect(result.formRows).toEqual([
      { value: "declared", count: 7, share: 0.5 },
      { value: "prose", count: 7, share: 0.5 },
    ]);
    expect(result.elementTypeRows.map((row) => row.count))
      .toEqual([12, 2]);
  });

  it("groups details case-insensitively, first form displayed", () => {
    const script: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. ROOM - DAY" },
        { type: "action",
          text: "The shadow of MARA. Later, the shadow of Mara." },
      ],
    };
    const grouped = buildScreenplayLightingDepthReport(script)
      .detailRows;
    expect(grouped).toHaveLength(1);
    expect(grouped[0]).toMatchObject({
      detail: "MARA", key: "MARA", count: 2, shareOfDetails: 1,
      categories: ["shadow"],
    });
  });

  it("measures gaps and thirds", () => {
    const result = report();
    expect(result.gaps).toHaveLength(13);
    expect(result.gaps.map((gap) => gap.elementsBetween))
      .toEqual([1, 0, 0, 2, 0, 2, 0, 0, 0, 0, 7, 0, 0]);
    const longGap = result.gaps.find(
      (gap) => gap.elementsBetween === 7);
    expect(longGap).toMatchObject({
      fromElementIndex: 11, toElementIndex: 19, scenesCrossed: 2,
    });
    expect(result.thirds.map((third) => third.mentions))
      .toEqual([6, 5, 3]);
    expect(result.thirds.map((third) => third.scenesStarting))
      .toEqual([1, 2, 1]);
    expect(result.thirds.map((third) => third.scenesWithLighting))
      .toEqual([1, 1, 1]);
  });

  it("raises neutral observations only", () => {
    const codes = report().observations.map((o) => o.code);
    expect(codes).toContain("source-wording");
    expect(codes).toContain("tone-wording");
    expect(codes).toContain("details-named");
    expect(codes).toContain("multi-mention-elements");
    expect(codes).toContain("opening-lighting");
    expect(codes).toContain("closing-lighting");
    expect(codes).not.toContain("all-scenes-covered");
    expect(codes).not.toContain("long-uncovered-run");
    const text = report().observations.map((o) => o.message).join(" ");
    expect(text).not.toMatch(/\bshould\b|\bconsider\b|\bscore\b/i);
  });
});

describe("classifyScreenplayLightingText", () => {
  it("reads declared cues with label, tone, and detail", () => {
    const [cue] = classifyScreenplayLightingText(
      "LIGHTING: warm amber from practicals.");
    expect(cue).toMatchObject({
      category: "lighting-cue", label: "lighting", tone: "warm",
      detail: "warm amber from practicals", form: "declared",
      startsElement: true,
    });
    const [key] = classifyScreenplayLightingText(
      "A key light from the left, low-key lighting overall.");
    expect(key).toMatchObject({
      category: "lighting-cue", label: "lighting technique",
    });
    const matches = classifyScreenplayLightingText(
      "LIGHTS UP. Then LIGHTS DOWN.");
    expect(matches.map((m) => m.label))
      .toEqual(["lights up", "lights down"]);
  });

  it("reads natural sources by time of day", () => {
    const matches = classifyScreenplayLightingText(
      "Sunlight through the window. At dusk, moonlight and " +
        "starlight. Golden hour over the fields.");
    expect(matches.map((m) => [m.category, m.source])).toEqual([
      ["daylight", "sun"],
      ["dawn-dusk", "sun"],
      ["moonlight", "moon"],
      ["moonlight", "star"],
      ["dawn-dusk", "sun"],
    ]);
    expect(matches[0].spatial).toBe("through-window");
    expect(matches[4].tone).toBe("golden");
    const [dawn] = classifyScreenplayLightingText(
      "It is dawn over the harbor.");
    expect(dawn).toMatchObject({ category: "dawn-dusk" });
  });

  it("reads flame, neon, electric, and screen sources", () => {
    const matches = classifyScreenplayLightingText(
      "By candlelight, then firelight from the hearth. " +
        "A neon sign, a streetlight, headlights, and TV glow.");
    expect(matches.map((m) => [m.category, m.source])).toEqual([
      ["candlelight", "candle"],
      ["firelight", "fire"],
      ["firelight", "fire"],
      ["neon", "neon"],
      ["electric-light", "streetlight"],
      ["electric-light", "headlight"],
      ["screen-light", "screen"],
    ]);
    const [sign] = classifyScreenplayLightingText(
      "The neon sign glows pink.");
    expect(sign).toMatchObject({ tone: "pink", source: "neon" });
    const [fluoro] = classifyScreenplayLightingText(
      "Harsh fluorescent light overhead.");
    expect(fluoro).toMatchObject({
      source: "fluorescent", modifiers: ["harsh"],
      spatial: "overhead",
    });
  });

  it("reads beam, glow, illumination, shadow, and darkness", () => {
    const matches = classifyScreenplayLightingText(
      "A shaft of light. A warm glow. The room is dimly lit. " +
        "Her shadow, then darkness falls.");
    expect(matches.map((m) => m.category)).toEqual([
      "beam-spill", "glow", "illumination", "shadow", "darkness",
    ]);
    expect(matches[1].tone).toBe("warm");
    expect(matches[4].verb).toBe("fall");
    const [under] = classifyScreenplayLightingText(
      "Light under the door, and a shadow under the door.");
    expect(under).toMatchObject({
      category: "beam-spill", spatial: "under-door",
    });
    const [detail] = classifyScreenplayLightingText(
      "The shadow of the figure crosses the wall.");
    expect(detail.detail).toBe("the figure crosses the wall");
  });

  it("reads flicker and light change as behaviour", () => {
    const matches = classifyScreenplayLightingText(
      "The bulb flickers. She dims the lights. " +
        "The room fades to black.");
    expect(matches.map((m) => [m.category, m.verb])).toEqual([
      ["electric-light", "flicker"],
      ["light-change", "dim"],
      ["light-change", "fade"],
    ]);
    const [strobe] = classifyScreenplayLightingText(
      "A strobe light pulses.");
    expect(strobe.category).toBe("flicker");
    const [prose] = classifyScreenplayLightingText(
      "After the blackout, they lit candles.");
    expect(prose.category).toBe("darkness");
    const [declared] = classifyScreenplayLightingText("BLACKOUT.");
    expect(declared).toMatchObject({
      category: "lighting-cue", label: "blackout",
    });
  });

  it("longest phrase wins: combos count once", () => {
    const neon = classifyScreenplayLightingText(
      "Blue neon glow over the bar.");
    expect(neon).toHaveLength(1);
    expect(neon[0]).toMatchObject({
      category: "neon", evidence: "neon glow", tone: "blue",
    });
    const candle = classifyScreenplayLightingText(
      "Flickering candlelight on the table.");
    expect(candle).toHaveLength(1);
    expect(candle[0]).toMatchObject({
      category: "candlelight", verb: "flicker",
    });
    const first = classifyScreenplayLightingText(
      "First light, then daylight.");
    expect(first.map((m) => m.category))
      .toEqual(["dawn-dusk", "daylight"]);
  });

  it("fences ambiguous bare words", () => {
    expect(classifyScreenplayLightingText(
      "Light rain. She carries a light bag and lights a " +
        "cigarette.")).toEqual([]);
    expect(classifyScreenplayLightingText(
      "Her dark hair and dark eyes. A bright idea."))
      .toEqual([]);
    expect(classifyScreenplayLightingText(
      "Dawn enters. DAWN smiles at Jon.")).toEqual([]);
    expect(classifyScreenplayLightingText(
      "A neon jacket. They shadow him. Her eyes flicker."))
      .toEqual([]);
    expect(classifyScreenplayLightingText(
      "She pulls the window shade and the screen door shut."))
      .toEqual([]);
    expect(classifyScreenplayLightingText(
      "She wears a sun hat by the flame war poster."))
      .toEqual([]);
  });

  it("counts bare light references apart, and can omit them", () => {
    const text = "The light falls. A light in the window.";
    const matches = classifyScreenplayLightingText(text);
    expect(matches.map((m) => m.category))
      .toEqual(["light-mention", "light-mention"]);
    expect(classifyScreenplayLightingText(text,
      { includeGenericLightMentions: false })).toEqual([]);
    // A named source absorbs the bare reference inside it.
    const named = classifyScreenplayLightingText(
      "Warm candlelight, and the light falls.");
    expect(named.map((m) => m.category))
      .toEqual(["candlelight", "light-mention"]);
    expect(named[0].tone).toBe("warm");
  });

  it("masks notes and emphasis, spans index the original", () => {
    const text = "Mara waits [[candlelight here]]. **Moonlight** " +
      "on the water.";
    const matches = classifyScreenplayLightingText(text);
    expect(matches).toHaveLength(1);
    expect(matches[0].evidence).toBe("Moonlight");
    expect(text.slice(matches[0].start, matches[0].end))
      .toBe("Moonlight");
  });

  it("centred text is declared by placement", () => {
    const [match] = classifyScreenplayLightingText(
      "candlelight and shadow", { elementType: "centered" });
    expect(match).toMatchObject({
      category: "candlelight", form: "declared",
      casing: "lowercase",
    });
  });

  it("reads modifiers standing next to a mention", () => {
    const [dim] = classifyScreenplayLightingText(
      "Dim candlelight in the corner.");
    expect(dim.modifiers).toEqual(["dim"]);
    const [dark] = classifyScreenplayLightingText(
      "Pitch black in the cellar.");
    expect(dark).toMatchObject({
      category: "darkness", modifiers: ["pitch"],
    });
    const [slow] = classifyScreenplayLightingText(
      "Darkness falls slowly over the town.");
    expect(slow.modifiers).toEqual(["slowly"]);
  });
});

describe("report edge cases", () => {
  it("empty script", () => {
    const result = buildScreenplayLightingDepthReport(
      { titlePage: [], elements: [] });
    expect(result.summary).toMatchObject({
      elements: 0, scenes: 0, mentions: 0, sceneCoverage: 0,
      mentionsPerScene: null, firstMention: null,
      leadingElements: null, trailingElements: null,
      meanGapElements: null,
    });
    expect(result.observations.map((o) => o.code))
      .toContain("empty-script");
    expect(result.sceneCoverage).toEqual([]);
    expect(result.thirds.map((third) => third.mentions))
      .toEqual([0, 0, 0]);
  });

  it("no lighting language, and no scenes", () => {
    const quiet: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. ROOM - DAY" },
        { type: "action", text: "Mara reads a letter in silence." },
      ],
    };
    const quietReport = buildScreenplayLightingDepthReport(quiet);
    expect(quietReport.summary.mentions).toBe(0);
    expect(quietReport.summary.scenesWithoutLighting).toBe(1);
    expect(quietReport.observations.map((o) => o.code))
      .toContain("no-lighting-language");

    const headless: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "action", text: "Candlelight on the table." },
        { type: "note", text: "moonlight in a note" },
        { type: "boneyard", text: "neon sign" },
        { type: "transition", text: "FADE TO BLACK:" },
      ],
    };
    const headlessReport =
      buildScreenplayLightingDepthReport(headless);
    expect(headlessReport.summary.mentions).toBe(1);
    expect(headlessReport.summary.noScenes).toBe(1);
    expect(headlessReport.mentions[0].placement).toBe("no-scenes");
    expect(headlessReport.observations.map((o) => o.code))
      .toContain("no-scenes");
  });

  it("long uncovered run observation honours the threshold", () => {
    const elements: ScreenplayScript["elements"] = [
      { type: "scene_heading", text: "INT. A - DAY" },
      { type: "action", text: "Candlelight on the table." },
    ];
    for (const name of ["B", "C", "D", "E"]) {
      elements.push(
        { type: "scene_heading", text: `INT. ${name} - DAY` },
        { type: "action", text: "Silence in the room." });
    }
    const script: ScreenplayScript = { titlePage: [], elements };
    const result = buildScreenplayLightingDepthReport(script);
    expect(result.summary.longestUncoveredRun).toBe(4);
    expect(result.summary.sceneCoverage).toBe(0.2);
    expect(result.observations.map((o) => o.code))
      .toContain("long-uncovered-run");
    const raised = buildScreenplayLightingDepthReport(script,
      { uncoveredRunThreshold: 5 });
    expect(raised.observations.map((o) => o.code))
      .not.toContain("long-uncovered-run");
  });

  it("generic-mentions option flows through the report", () => {
    const script: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. ROOM - DAY" },
        { type: "action",
          text: "The light falls. Candlelight on the table." },
      ],
    };
    const withGeneric = buildScreenplayLightingDepthReport(script);
    expect(withGeneric.summary.mentions).toBe(2);
    expect(withGeneric.summary.genericMentions).toBe(1);
    const without = buildScreenplayLightingDepthReport(script,
      { includeGenericLightMentions: false });
    expect(without.summary.mentions).toBe(1);
    expect(without.summary.genericMentions).toBe(0);
    expect(without.method.join(" ")).toContain("not counted");
  });

  it("does not mutate the input script", () => {
    const before = JSON.stringify(SCRIPT);
    buildScreenplayLightingDepthReport(SCRIPT);
    expect(JSON.stringify(SCRIPT)).toBe(before);
  });

  it("reads a parsed Fountain script end to end", () => {
    const script = parseFountain([
      "INT. KITCHEN - NIGHT",
      "",
      "Candlelight flickers across the table.",
      "",
      "MARA",
      "Turn off the light, quickly now.",
      "",
      "FADE TO BLACK:",
      "",
      "EXT. HARBOR - DAWN",
      "",
      "First light through the blinds.",
      "",
    ].join("\n"));
    const result = buildScreenplayLightingDepthReport(script);
    expect(result.summary.scenes).toBe(2);
    expect(result.summary.mentions).toBe(2);
    expect(result.mentions.map((m) => m.category))
      .toEqual(["candlelight", "dawn-dusk"]);
    expect(result.summary.sceneCoverage).toBe(1);
    expect(result.observations.map((o) => o.code))
      .toContain("all-scenes-covered");
  });
});

describe("lexicon, excerpt, and rendering", () => {
  it("category defs cover every category with examples", () => {
    expect(SCREENPLAY_LIGHTING_CATEGORY_DEFS.map((def) => def.category))
      .toEqual([...SCREENPLAY_LIGHTING_CATEGORIES]);
    for (const def of SCREENPLAY_LIGHTING_CATEGORY_DEFS) {
      expect(def.examples.length).toBeGreaterThan(0);
      for (const example of def.examples) {
        const matches = classifyScreenplayLightingText(example);
        expect(matches.some((m) => m.category === def.category),
          `${def.category} example ${example}`).toBe(true);
      }
    }
  });

  it("lexicon phrases classify into their stated category", () => {
    for (const phraseEntry of SCREENPLAY_LIGHTING_PHRASES) {
      for (const phrase of phraseEntry.phrases) {
        const written = phraseEntry.uppercaseOnly ||
            phraseEntry.declaredOnly
          ? phrase.toUpperCase()
          : phrase;
        const matches = classifyScreenplayLightingText(
          `Then ${written} here.`);
        // Sentence position can fence declared-only phrases out;
        // those are checked at element start instead.
        const atStart = classifyScreenplayLightingText(
          `${written} here.`);
        const found = [...matches, ...atStart].some(
          (m) => m.category === phraseEntry.category);
        expect(found, `${phraseEntry.category}: ${phrase}`).toBe(true);
      }
    }
    expect(SCREENPLAY_LIGHTING_VERBS.length).toBeGreaterThan(20);
  });

  it("excerpt strips notes and emphasis and truncates", () => {
    expect(screenplayLightingExcerpt(
      "Candlelight on **MARA** [[note]]  as she waits."))
      .toBe("Candlelight on MARA as she waits.");
    const long = screenplayLightingExcerpt("word ".repeat(60), 40);
    expect(long.length).toBeLessThanOrEqual(40);
    expect(long.endsWith("…")).toBe(true);
  });

  it("renders a descriptive markdown sheet", () => {
    const sheet = renderScreenplayLightingDepthReport(report());
    expect(sheet).toContain("# Lighting depth");
    expect(sheet).toContain(
      "Scenes with lighting language: 3 of 4 (75%)");
    expect(sheet).toContain("| Lighting cue / label | 3 |");
    expect(sheet).toContain("## Scene coverage");
    expect(sheet).toContain("INT. STAIRWELL - DAY");
    expect(sheet).toContain("## Method");
    expect(sheet).not.toMatch(/\bshould\b|\bconsider\b|\bscore\b/i);
    const capped = renderScreenplayLightingDepthReport(report(),
      { maxMentions: 2, maxScenes: 1 });
    expect(capped).toContain("…and 12 more mention(s).");
    expect(capped).toContain("…and 3 more scene(s).");
    const empty = renderScreenplayLightingDepthReport(
      buildScreenplayLightingDepthReport(
        { titlePage: [], elements: [] }));
    expect(empty).toContain("No lighting language");
    expect(empty).toContain("No scenes in the script.");
  });
});
