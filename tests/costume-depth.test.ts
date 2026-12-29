// Tests for src/screenplay/costumeDepth.ts (wave 29 / lane 5):
// descriptive costume / wardrobe cues in action / centred
// elements, material / colour / body-place wording, fenced
// ambiguities, frequency and placement, and scene coverage.
// Descriptive only: no score, grade, or advice anywhere in output.
import { describe, expect, it } from "vitest";
import { parseFountain } from "../src/screenplay/fountain";
import type { ScreenplayScript } from "../src/screenplay/fountain";
import {
  SCREENPLAY_COSTUME_BODY_PLACES,
  SCREENPLAY_COSTUME_CATEGORIES,
  SCREENPLAY_COSTUME_CATEGORY_DEFS,
  SCREENPLAY_COSTUME_MATERIALS,
  SCREENPLAY_COSTUME_PHRASES,
  SCREENPLAY_COSTUME_VERBS,
  buildScreenplayCostumeDepthReport,
  classifyScreenplayCostumeText,
  extractScreenplayCostumeCues,
  extractScreenplayCostumeSceneCoverage,
  renderScreenplayCostumeDepthReport,
  screenplayCostumeExcerpt,
} from "../src/screenplay/costumeDepth";

// Hand-counted fixture: 22 elements, 4 scenes (3 with costume
// language, 1 without), 21 mentions in 11 categories — 3 declared,
// 18 prose; 18 in action, 3 centred. Dialogue costume words, the
// transition, and slugline times are never scanned.
const SCRIPT: ScreenplayScript = {
  titlePage: [{ key: "Title", value: "Harbor Dress" }],
  elements: [
    { type: "section", text: "Act One", depth: 1 }, // 0
    { type: "centered",
      text: "COSTUME: Mara in a torn red dress" }, // 1
    { type: "scene_heading", text: "INT. KITCHEN - NIGHT",
      sceneNumber: "1" }, // 2
    { type: "action",
      text: "Mara wears a black leather jacket and boots. " +
        "Her gold necklace hangs around her neck." }, // 3
    { type: "action",
      text: "Jon, in a police uniform, holds his cap in his " +
        "hand." }, // 4
    { type: "character", text: "MARA" }, // 5
    { type: "dialogue",
      text: "I love your red dress and boots." }, // 6 spoken
    { type: "action",
      text: "She changes into scrubs. A white lab coat hangs " +
        "by the door." }, // 7
    { type: "transition", text: "CUT TO:" }, // 8 unscanned
    { type: "scene_heading", text: "EXT. HARBOR - DAWN" }, // 9
    { type: "action",
      text: "First, barefoot in pajamas, Mara watches. Her " +
        "torn silk gown tears at the hem." }, // 10
    { type: "action",
      text: "A tuxedo, a wedding dress, and high heels wait. " +
        "Jon is shirtless." }, // 11
    { type: "character", text: "JON" }, // 12
    { type: "dialogue", text: "Cast off." }, // 13
    { type: "scene_heading", text: "INT. STAIRWELL - DAY" }, // 14
    { type: "action",
      text: "Mara climbs the stairs and hums." }, // 15
    { type: "character", text: "MARA" }, // 16
    { type: "dialogue", text: "It still ticks." }, // 17
    { type: "scene_heading", text: "EXT. ALLEY - NIGHT" }, // 18
    { type: "action",
      text: "A red scarf around her neck. She puts on her " +
        "coat." }, // 19
    { type: "centered", text: "COSTUME CHANGE" }, // 20
    { type: "centered", text: "THE END" }, // 21
  ],
};

function report() {
  return buildScreenplayCostumeDepthReport(SCRIPT);
}

describe("summary and placement", () => {
  it("counts mentions, form, element types, and coverage", () => {
    const result = report();
    expect(result.descriptiveOnly).toBe(true);
    expect(result.summary).toMatchObject({
      elements: 22,
      scenes: 4,
      scannedElements: 10,
      actionWords: 81,
      mentions: 21,
      distinctCategories: 11,
      distinctMaterials: 2,
      distinctColours: 4,
      distinctBodyPlaces: 2,
      distinctVerbs: 5,
      distinctDetails: 1,
      declared: 3,
      prose: 18,
      inAction: 18,
      inCentered: 3,
      genericMentions: 0,
      labelNamed: 2,
      materialNamed: 2,
      colourNamed: 5,
      bodyPlaceNamed: 3,
      verbNamed: 9,
      modifierCarrying: 2,
      detailNamed: 1,
      prelude: 2,
      sceneOpening: 9,
      withinScenes: 9,
      sceneClosing: 1,
      noScenes: 0,
      scenesWithCostume: 3,
      scenesWithoutCostume: 1,
      sceneCoverage: 0.75,
      longestUncoveredRun: 1,
      mentionsPerScene: 5.25,
      multiMentionElements: 7,
      largestElementMentionCount: 4,
      firstMention: "COSTUME:",
      firstMentionCategory: "costume-cue",
      firstMentionElement: 1,
      lastMention: "COSTUME CHANGE",
      lastMentionCategory: "costume-change",
      lastMentionElement: 20,
      leadingElements: 1,
      trailingElements: 1,
      meanGapElements: 0.6,
      medianGapElements: 0,
      longestGapElements: 7,
    });
  });

  it("places mentions by scene and scene position", () => {
    const mentions = report().mentions;
    expect(mentions.map((m) => [m.elementIndex, m.category,
      m.placement, m.sceneIndex])).toEqual([
      [1, "costume-cue", "prelude", null],
      [1, "dress", "prelude", null],
      [3, "outerwear", "scene-opening", 1],
      [3, "footwear", "scene-opening", 1],
      [3, "accessories", "scene-opening", 1],
      [4, "uniform", "within-scene", 1],
      [4, "headwear", "within-scene", 1],
      [7, "costume-change", "within-scene", 1],
      [7, "uniform", "within-scene", 1],
      [7, "uniform", "within-scene", 1],
      [10, "wardrobe-state", "scene-opening", 2],
      [10, "sleepwear-underwear", "scene-opening", 2],
      [10, "dress", "scene-opening", 2],
      [11, "formal-wear", "within-scene", 2],
      [11, "formal-wear", "within-scene", 2],
      [11, "footwear", "within-scene", 2],
      [11, "wardrobe-state", "within-scene", 2],
      [19, "accessories", "scene-opening", 4],
      [19, "costume-change", "scene-opening", 4],
      [19, "outerwear", "scene-opening", 4],
      [20, "costume-change", "scene-closing", 4],
    ]);
    const closing = mentions.find((m) => m.elementIndex === 20);
    expect(closing?.isLastPrintingInScene).toBe(false);
    expect(closing?.sceneHeading).toBe("EXT. ALLEY - NIGHT");
    expect(mentions[0].elementsSincePrevious).toBeNull();
    expect(mentions[2].elementsSincePrevious).toBe(1);
    expect(mentions[1].elementsSincePrevious).toBe(0);
    expect(mentions[16].mentionsInElement).toBe(4);
    expect(mentions[16].indexInElement).toBe(3);
  });

  it("reads label, material, colour, body place, verb, detail", () => {
    const mentions = report().mentions;
    const byEvidence = new Map(mentions.map((m) => [m.evidence, m]));
    expect(byEvidence.get("COSTUME:")).toMatchObject({
      label: "costume",
      detail: "Mara in a torn red dress",
      casing: "uppercase", form: "declared",
    });
    expect(byEvidence.get("dress")).toMatchObject({
      colour: "red", modifiers: ["torn"], form: "declared",
    });
    expect(byEvidence.get("leather jacket")).toMatchObject({
      material: "leather", colour: "black", verb: "wear",
      form: "prose",
    });
    expect(byEvidence.get("necklace")).toMatchObject({
      colour: "gold", bodyPlace: "neck", verb: "hang",
    });
    expect(byEvidence.get("police uniform")).toMatchObject({
      category: "uniform", verb: null,
    });
    expect(byEvidence.get("his cap")).toMatchObject({
      category: "headwear", bodyPlace: "hands",
    });
    expect(byEvidence.get("changes into")).toMatchObject({
      category: "costume-change", verb: "change",
    });
    expect(byEvidence.get("scrubs")).toMatchObject({
      category: "uniform", verb: "change",
    });
    expect(byEvidence.get("lab coat")).toMatchObject({
      category: "uniform", colour: "white", verb: "hang",
    });
    expect(byEvidence.get("gown")).toMatchObject({
      material: "silk", modifiers: ["torn"], verb: "tear",
    });
    expect(byEvidence.get("scarf")).toMatchObject({
      colour: "red", bodyPlace: "neck",
    });
    expect(byEvidence.get("coat")).toMatchObject({
      category: "outerwear", verb: "put",
    });
    expect(byEvidence.get("COSTUME CHANGE")).toMatchObject({
      label: "costume change", form: "declared",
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
      mentions: 8,
      hasCostume: true,
      declared: 0,
      prose: 8,
      categories: ["outerwear", "footwear", "accessories",
        "uniform", "headwear", "costume-change"],
      materials: ["leather"],
      colours: ["black", "gold", "white"],
      verbs: ["wear", "hang", "change"],
      actionWords: 38,
      firstMentionElement: 3,
      lastMentionElement: 7,
      opensWithCostume: true,
      closesWithCostume: false,
      elementIndexes: [3, 4, 7],
    });
    expect(coverage[1]).toMatchObject({
      mentions: 7,
      categories: ["wardrobe-state", "sleepwear-underwear",
        "dress", "formal-wear", "footwear"],
      materials: ["silk"],
      opensWithCostume: true,
      closesWithCostume: false,
    });
    expect(coverage[2]).toMatchObject({
      mentions: 0,
      hasCostume: false,
      categories: [],
      firstMentionElement: null,
      opensWithCostume: false,
      closesWithCostume: false,
    });
    expect(coverage[3]).toMatchObject({
      mentions: 4,
      declared: 1,
      prose: 3,
      categories: ["accessories", "costume-change", "outerwear"],
      opensWithCostume: true,
      closesWithCostume: true,
    });
  });

  it("extract helpers agree with the report", () => {
    expect(extractScreenplayCostumeCues(SCRIPT))
      .toEqual(report().mentions);
    expect(extractScreenplayCostumeSceneCoverage(SCRIPT))
      .toEqual(report().sceneCoverage);
  });
});

describe("rows, gaps, and thirds", () => {
  it("tallies categories with declared/prose and scene spread", () => {
    const rows = report().categoryRows;
    expect(rows.map((row) => row.category))
      .toEqual([...SCREENPLAY_COSTUME_CATEGORIES]);
    const change = rows.find(
      (row) => row.category === "costume-change");
    expect(change).toMatchObject({
      count: 3, declared: 1, prose: 2, scenes: 2,
      firstElementIndex: 7, lastElementIndex: 20,
    });
    const uniform = rows.find((row) => row.category === "uniform");
    expect(uniform?.count).toBe(3);
    expect(uniform?.shareOfMentions).toBe(0.1429);
    expect(rows.find((row) => row.category === "outfit")?.count)
      .toBe(0);
  });

  it("tallies material, colour, body-place, verb, modifier wording", () => {
    const result = report();
    expect(result.materialRows.map((row) => row.value))
      .toEqual([...SCREENPLAY_COSTUME_MATERIALS]);
    expect(result.materialRows.find((row) => row.value === "leather"))
      .toMatchObject({ count: 1, share: 0.5 });
    expect(result.bodyPlaceRows.map((row) => row.value))
      .toEqual([...SCREENPLAY_COSTUME_BODY_PLACES]);
    expect(result.bodyPlaceRows.find((row) => row.value === "neck"))
      .toMatchObject({ count: 2, share: 0.6667 });
    expect(result.colourRows.map((row) => row.value).sort())
      .toEqual(["black", "gold", "red", "white"]);
    expect(result.labelRows.map((row) => row.value).sort())
      .toEqual(["costume", "costume change"]);
    expect(result.verbRows.find((row) => row.value === "change"))
      .toMatchObject({ count: 3, share: 0.3333 });
    expect(result.modifierRows.map((row) => row.value))
      .toEqual(["torn"]);
    expect(result.formRows).toEqual([
      { value: "declared", count: 3, share: 0.1429 },
      { value: "prose", count: 18, share: 0.8571 },
    ]);
    expect(result.elementTypeRows.map((row) => row.count))
      .toEqual([18, 3]);
  });

  it("groups details case-insensitively, first form displayed", () => {
    const script: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. ROOM - DAY" },
        { type: "action",
          text: "A dress of silk. Later, a dress of Silk." },
      ],
    };
    const grouped = buildScreenplayCostumeDepthReport(script)
      .detailRows;
    expect(grouped).toHaveLength(1);
    expect(grouped[0]).toMatchObject({
      detail: "silk", key: "SILK", count: 2, shareOfDetails: 1,
      categories: ["dress"],
    });
  });

  it("measures gaps and thirds", () => {
    const result = report();
    expect(result.gaps).toHaveLength(20);
    expect(result.gaps.map((gap) => gap.elementsBetween))
      .toEqual([0, 1, 0, 0, 0, 0, 2, 0, 0, 2,
        0, 0, 0, 0, 0, 0, 7, 0, 0, 0]);
    const longGap = result.gaps.find(
      (gap) => gap.elementsBetween === 7);
    expect(longGap).toMatchObject({
      fromElementIndex: 11, toElementIndex: 19, scenesCrossed: 2,
    });
    expect(result.thirds.map((third) => third.mentions))
      .toEqual([10, 7, 4]);
    expect(result.thirds.map((third) => third.scenesStarting))
      .toEqual([1, 2, 1]);
    expect(result.thirds.map((third) => third.scenesWithCostume))
      .toEqual([1, 1, 1]);
  });

  it("raises neutral observations only", () => {
    const codes = report().observations.map((o) => o.code);
    expect(codes).toContain("material-wording");
    expect(codes).toContain("colour-wording");
    expect(codes).toContain("details-named");
    expect(codes).toContain("multi-mention-elements");
    expect(codes).toContain("opening-costume");
    expect(codes).toContain("closing-costume");
    expect(codes).not.toContain("all-scenes-covered");
    expect(codes).not.toContain("long-uncovered-run");
    const text = report().observations.map((o) => o.message).join(" ");
    expect(text).not.toMatch(/\bshould\b|\bconsider\b|\bscore\b/i);
  });
});

describe("classifyScreenplayCostumeText", () => {
  it("reads declared cues with label and detail", () => {
    const [cue] = classifyScreenplayCostumeText(
      "WARDROBE: period coats for the crowd.");
    expect(cue).toMatchObject({
      category: "costume-cue", label: "wardrobe",
      detail: "period coats for the crowd", form: "declared",
      startsElement: true,
    });
    const [lower] = classifyScreenplayCostumeText(
      "costume: a red dress");
    expect(lower).toMatchObject({
      category: "costume-cue", label: "costume",
    });
    const matches = classifyScreenplayCostumeText(
      "COSTUME. Then WARDROBE.");
    expect(matches.map((m) => m.label))
      .toEqual(["costume", "wardrobe"]);
  });

  it("reads outfits, uniforms, and formal wear", () => {
    const matches = classifyScreenplayCostumeText(
      "Her outfit, in costume, a police uniform, scrubs, " +
        "a tuxedo, and an evening gown.");
    expect(matches.map((m) => m.category)).toEqual([
      "outfit", "outfit", "uniform", "uniform",
      "formal-wear", "formal-wear",
    ]);
    const [suit] = classifyScreenplayCostumeText(
      "He wears a three-piece suit and a bow tie.");
    expect(suit).toMatchObject({
      category: "formal-wear", verb: "wear",
    });
  });

  it("reads garments head to foot", () => {
    const matches = classifyScreenplayCostumeText(
      "A sundress, a trench coat, a white shirt, jeans, " +
        "pajamas, boots, a fedora, gloves, and a wig.");
    expect(matches.map((m) => m.category)).toEqual([
      "dress", "outerwear", "top", "bottoms",
      "sleepwear-underwear", "footwear", "headwear",
      "accessories", "hair-makeup",
    ]);
    expect(matches[2].colour).toBe("white");
  });

  it("reads change and state wording", () => {
    const matches = classifyScreenplayCostumeText(
      "Costume change. She changes into a red dress, " +
        "barefoot. He gets dressed, then undresses.");
    expect(matches.map((m) => [m.category, m.verb])).toEqual([
      ["costume-change", "change"],
      ["costume-change", "change"],
      ["dress", "change"],
      ["wardrobe-state", null],
      ["costume-change", "dress"],
      ["costume-change", "undress"],
    ]);
    const [state] = classifyScreenplayCostumeText(
      "Dressed in black, well-dressed and shirtless.");
    expect(state).toMatchObject({
      category: "wardrobe-state", verb: "dress",
    });
  });

  it("longest phrase wins: combos count once", () => {
    const wedding = classifyScreenplayCostumeText(
      "A wedding dress on the bed.");
    expect(wedding).toHaveLength(1);
    expect(wedding[0].category).toBe("formal-wear");
    const lab = classifyScreenplayCostumeText(
      "A white lab coat by the door.");
    expect(lab).toHaveLength(1);
    expect(lab[0]).toMatchObject({
      category: "uniform", colour: "white",
    });
    const shirt = classifyScreenplayCostumeText(
      "A dress shirt and a leather jacket.");
    expect(shirt.map((m) => m.category))
      .toEqual(["top", "outerwear"]);
    expect(shirt[1].material).toBe("leather");
    const tie = classifyScreenplayCostumeText(
      "Black tie, then a bow tie.");
    expect(tie.map((m) => m.category))
      .toEqual(["formal-wear", "accessories"]);
  });

  it("reads colour, material, modifier, and body place together", () => {
    const [dress] = classifyScreenplayCostumeText(
      "She wears a torn red dress.");
    expect(dress).toMatchObject({
      category: "dress", colour: "red", verb: "wear",
      modifiers: ["torn"],
    });
    const [shirt] = classifyScreenplayCostumeText(
      "An oversized plaid shirt.");
    expect(shirt).toMatchObject({
      category: "top", material: "plaid",
      modifiers: ["oversized"],
    });
    const [silk] = classifyScreenplayCostumeText(
      "A dress of silk on the chair.");
    expect(silk).toMatchObject({
      category: "dress", material: "silk",
      detail: "silk on the chair",
    });
    const [red] = classifyScreenplayCostumeText(
      "The dress is red.");
    expect(red.colour).toBe("red");
    const [necklace] = classifyScreenplayCostumeText(
      "A gold necklace around her neck.");
    expect(necklace).toMatchObject({
      colour: "gold", bodyPlace: "neck",
    });
    const [coat] = classifyScreenplayCostumeText(
      "A muddy coat over his shoulders.");
    expect(coat).toMatchObject({
      bodyPlace: "shoulders", modifiers: ["muddy"],
    });
  });

  it("fences ambiguous bare words", () => {
    expect(classifyScreenplayCostumeText(
      "Suit yourself. The lawsuit drags on.")).toEqual([]);
    expect(classifyScreenplayCostumeText(
      "She goes to dress. Dress him quickly. " +
        "The dress code and dress rehearsal.")).toEqual([]);
    expect(classifyScreenplayCostumeText(
      "A coat of paint. The book jacket is torn.")).toEqual([]);
    expect(classifyScreenplayCostumeText(
      "Uniform grey walls. A bad habit.")).toEqual([]);
    expect(classifyScreenplayCostumeText(
      "Tie the rope. Watch television. Ring the bell. " +
        "Cap the bottle.")).toEqual([]);
    expect(classifyScreenplayCostumeText(
      "The glove compartment. The makeup artist waits. " +
        "Glasses of water.")).toEqual([]);
    expect(classifyScreenplayCostumeText(
      "She opens the wardrobe. Gas pumps and city flats. " +
        "Legal briefs.")).toEqual([]);
  });

  it("counts bare garment references apart, and can omit them", () => {
    const text = "Her clothes on the chair. Clothing everywhere.";
    const matches = classifyScreenplayCostumeText(text);
    expect(matches.map((m) => m.category))
      .toEqual(["garment-mention", "garment-mention"]);
    expect(classifyScreenplayCostumeText(text,
      { includeGenericGarmentMentions: false })).toEqual([]);
    const named = classifyScreenplayCostumeText(
      "Her clothes and a red dress.");
    expect(named.map((m) => m.category))
      .toEqual(["garment-mention", "dress"]);
  });

  it("masks notes and emphasis, spans index the original", () => {
    const text = "Mara waits [[red dress here]]. **Boots** " +
      "by the door.";
    const matches = classifyScreenplayCostumeText(text);
    expect(matches).toHaveLength(1);
    expect(matches[0].evidence).toBe("Boots");
    expect(text.slice(matches[0].start, matches[0].end))
      .toBe("Boots");
  });

  it("centred text is declared by placement", () => {
    const [match] = classifyScreenplayCostumeText(
      "red dress and boots", { elementType: "centered" });
    expect(match).toMatchObject({
      category: "dress", colour: "red", form: "declared",
      casing: "lowercase",
    });
  });

  it("reads modifiers standing next to a mention", () => {
    const [vintage] = classifyScreenplayCostumeText(
      "A vintage tailored suit waits.");
    expect(vintage.modifiers).toEqual(["vintage", "tailored"]);
    const [muddy] = classifyScreenplayCostumeText(
      "Her muddy boots by the door.");
    expect(muddy.modifiers).toEqual(["muddy"]);
  });
});

describe("report edge cases", () => {
  it("empty script", () => {
    const result = buildScreenplayCostumeDepthReport(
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

  it("no costume language, and no scenes", () => {
    const quiet: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. ROOM - DAY" },
        { type: "action", text: "Mara reads a letter in silence." },
      ],
    };
    const quietReport = buildScreenplayCostumeDepthReport(quiet);
    expect(quietReport.summary.mentions).toBe(0);
    expect(quietReport.summary.scenesWithoutCostume).toBe(1);
    expect(quietReport.observations.map((o) => o.code))
      .toContain("no-costume-language");

    const headless: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "action", text: "Boots by the door." },
        { type: "note", text: "red dress in a note" },
        { type: "boneyard", text: "a tuxedo" },
        { type: "dialogue", text: "Nice boots." },
      ],
    };
    const headlessReport =
      buildScreenplayCostumeDepthReport(headless);
    expect(headlessReport.summary.mentions).toBe(1);
    expect(headlessReport.summary.noScenes).toBe(1);
    expect(headlessReport.mentions[0].placement).toBe("no-scenes");
    expect(headlessReport.observations.map((o) => o.code))
      .toContain("no-scenes");
  });

  it("long uncovered run observation honours the threshold", () => {
    const elements: ScreenplayScript["elements"] = [
      { type: "scene_heading", text: "INT. A - DAY" },
      { type: "action", text: "Boots by the door." },
    ];
    for (const name of ["B", "C", "D", "E"]) {
      elements.push(
        { type: "scene_heading", text: `INT. ${name} - DAY` },
        { type: "action", text: "Silence in the room." });
    }
    const script: ScreenplayScript = { titlePage: [], elements };
    const result = buildScreenplayCostumeDepthReport(script);
    expect(result.summary.longestUncoveredRun).toBe(4);
    expect(result.summary.sceneCoverage).toBe(0.2);
    expect(result.observations.map((o) => o.code))
      .toContain("long-uncovered-run");
    const raised = buildScreenplayCostumeDepthReport(script,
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
          text: "Her clothes on the chair. Boots by the door." },
      ],
    };
    const withGeneric = buildScreenplayCostumeDepthReport(script);
    expect(withGeneric.summary.mentions).toBe(2);
    expect(withGeneric.summary.genericMentions).toBe(1);
    const without = buildScreenplayCostumeDepthReport(script,
      { includeGenericGarmentMentions: false });
    expect(without.summary.mentions).toBe(1);
    expect(without.summary.genericMentions).toBe(0);
    expect(without.method.join(" ")).toContain("not counted");
  });

  it("does not mutate the input script", () => {
    const before = JSON.stringify(SCRIPT);
    buildScreenplayCostumeDepthReport(SCRIPT);
    expect(JSON.stringify(SCRIPT)).toBe(before);
  });

  it("reads a parsed Fountain script end to end", () => {
    const script = parseFountain([
      "INT. KITCHEN - NIGHT",
      "",
      "Mara wears a red dress and boots.",
      "",
      "MARA",
      "I love your tuxedo, truly I do.",
      "",
      "EXT. HARBOR - DAWN",
      "",
      "Jon, barefoot in pajamas, watches.",
      "",
    ].join("\n"));
    const result = buildScreenplayCostumeDepthReport(script);
    expect(result.summary.scenes).toBe(2);
    expect(result.summary.mentions).toBe(4);
    expect(result.mentions.map((m) => m.category))
      .toEqual(["dress", "footwear", "wardrobe-state",
        "sleepwear-underwear"]);
    expect(result.summary.sceneCoverage).toBe(1);
    expect(result.observations.map((o) => o.code))
      .toContain("all-scenes-covered");
  });
});

describe("lexicon, excerpt, and rendering", () => {
  it("category defs cover every category with examples", () => {
    expect(SCREENPLAY_COSTUME_CATEGORY_DEFS.map((def) => def.category))
      .toEqual([...SCREENPLAY_COSTUME_CATEGORIES]);
    for (const def of SCREENPLAY_COSTUME_CATEGORY_DEFS) {
      expect(def.examples.length).toBeGreaterThan(0);
      for (const example of def.examples) {
        const matches = classifyScreenplayCostumeText(example);
        expect(matches.some((m) => m.category === def.category),
          `${def.category} example ${example}`).toBe(true);
      }
    }
  });

  it("lexicon phrases classify into their stated category", () => {
    for (const phraseEntry of SCREENPLAY_COSTUME_PHRASES) {
      for (const phrase of phraseEntry.phrases) {
        const written = phraseEntry.uppercaseOnly ||
            phraseEntry.declaredOnly
          ? phrase.toUpperCase()
          : phrase;
        const matches = classifyScreenplayCostumeText(
          `Then ${written} here.`);
        const atStart = classifyScreenplayCostumeText(
          `${written} here.`);
        const found = [...matches, ...atStart].some(
          (m) => m.category === phraseEntry.category);
        expect(found, `${phraseEntry.category}: ${phrase}`).toBe(true);
      }
    }
    expect(SCREENPLAY_COSTUME_VERBS.length).toBeGreaterThan(20);
  });

  it("excerpt strips notes and emphasis and truncates", () => {
    expect(screenplayCostumeExcerpt(
      "Boots by **MARA** [[note]]  as she waits."))
      .toBe("Boots by MARA as she waits.");
    const long = screenplayCostumeExcerpt("word ".repeat(60), 40);
    expect(long.length).toBeLessThanOrEqual(40);
    expect(long.endsWith("…")).toBe(true);
  });

  it("renders a descriptive markdown sheet", () => {
    const sheet = renderScreenplayCostumeDepthReport(report());
    expect(sheet).toContain("# Costume depth");
    expect(sheet).toContain(
      "Scenes with costume language: 3 of 4 (75%)");
    expect(sheet).toContain("| Costume change | 3 |");
    expect(sheet).toContain("## Scene coverage");
    expect(sheet).toContain("INT. STAIRWELL - DAY");
    expect(sheet).toContain("## Method");
    expect(sheet).not.toMatch(/\bshould\b|\bconsider\b|\bscore\b/i);
    const capped = renderScreenplayCostumeDepthReport(report(),
      { maxMentions: 2, maxScenes: 1 });
    expect(capped).toContain("…and 19 more mention(s).");
    expect(capped).toContain("…and 3 more scene(s).");
    const empty = renderScreenplayCostumeDepthReport(
      buildScreenplayCostumeDepthReport(
        { titlePage: [], elements: [] }));
    expect(empty).toContain("No costume language");
    expect(empty).toContain("No scenes in the script.");
  });
});
