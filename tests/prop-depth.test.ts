// Tests for src/screenplay/propDepth.ts (wave 30 / lane 5):
// descriptive prop / object cues in action / centred elements,
// material / colour / place wording, fenced ambiguities,
// frequency and placement, and scene coverage. Descriptive
// only: no score, grade, or advice anywhere in output.
import { describe, expect, it } from "vitest";
import { parseFountain } from "../src/screenplay/fountain";
import type { ScreenplayScript } from "../src/screenplay/fountain";
import {
  SCREENPLAY_PROP_CATEGORIES,
  SCREENPLAY_PROP_CATEGORY_DEFS,
  SCREENPLAY_PROP_MATERIALS,
  SCREENPLAY_PROP_PHRASES,
  SCREENPLAY_PROP_PLACES,
  SCREENPLAY_PROP_VERBS,
  buildScreenplayPropDepthReport,
  classifyScreenplayPropText,
  extractScreenplayPropCues,
  extractScreenplayPropSceneCoverage,
  renderScreenplayPropDepthReport,
  screenplayPropExcerpt,
} from "../src/screenplay/propDepth";

// Hand-counted fixture: 22 elements, 4 scenes (3 with prop
// language, 1 without), 24 mentions in 13 categories —
// 5 declared, 19 prose; 19 in action, 5 centred. Dialogue prop
// words, the transition, and slugline times are never scanned,
// and bare place furniture ("on the table", "under the bed")
// is place wording, not a second mention.
const SCRIPT: ScreenplayScript = {
  titlePage: [{ key: "Title", value: "Harbor Key" }],
  elements: [
    { type: "section", text: "Act One", depth: 1 }, // 0
    { type: "centered",
      text: "PROP: brass key on the table" }, // 1
    { type: "scene_heading", text: "INT. KITCHEN - NIGHT",
      sceneNumber: "1" }, // 2
    { type: "action",
      text: "Mara picks up a rusty kitchen knife. " +
        "A sealed letter in his pocket." }, // 3
    { type: "action",
      text: "Jon pockets the keycard. The phone on the " +
        "desk buzzes." }, // 4
    { type: "character", text: "MARA" }, // 5
    { type: "dialogue",
      text: "I left the pistol and the letter." }, // 6 spoken
    { type: "action",
      text: "She hands over a red envelope. A wooden box " +
        "under the bed." }, // 7
    { type: "transition", text: "CUT TO:" }, // 8 unscanned
    { type: "scene_heading", text: "EXT. HARBOR - DAWN" }, // 9
    { type: "action",
      text: "First, a loaded pistol in her hand. Mara sips " +
        "a cup of coffee." }, // 10
    { type: "action",
      text: "A laptop, a hammer, and a teddy bear wait. " +
        "Jon drops the wallet." }, // 11
    { type: "character", text: "JON" }, // 12
    { type: "dialogue", text: "Cast off." }, // 13
    { type: "scene_heading", text: "INT. STAIRWELL - DAY" }, // 14
    { type: "action",
      text: "Mara climbs the stairs and hums." }, // 15
    { type: "character", text: "MARA" }, // 16
    { type: "dialogue", text: "It still ticks." }, // 17
    { type: "scene_heading", text: "EXT. ALLEY - NIGHT" }, // 18
    { type: "action",
      text: "A brass key in his pocket. She opens the " +
        "suitcase." }, // 19
    { type: "centered", text: "PROPS: letters and keys" }, // 20
    { type: "centered", text: "THE END" }, // 21
  ],
};

function report() {
  return buildScreenplayPropDepthReport(SCRIPT);
}

describe("summary and placement", () => {
  it("counts mentions, form, element types, and coverage", () => {
    const result = report();
    expect(result.descriptiveOnly).toBe(true);
    expect(result.summary).toMatchObject({
      elements: 22,
      scenes: 4,
      scannedElements: 10,
      actionWords: 77,
      mentions: 24,
      distinctCategories: 13,
      distinctMaterials: 2,
      distinctColours: 1,
      distinctPlaces: 5,
      distinctVerbs: 5,
      distinctDetails: 2,
      declared: 5,
      prose: 19,
      inAction: 19,
      inCentered: 5,
      genericMentions: 0,
      labelNamed: 2,
      materialNamed: 3,
      colourNamed: 1,
      placeNamed: 7,
      verbNamed: 10,
      modifierCarrying: 3,
      detailNamed: 2,
      prelude: 2,
      sceneOpening: 8,
      withinScenes: 11,
      sceneClosing: 3,
      noScenes: 0,
      scenesWithProp: 3,
      scenesWithoutProp: 1,
      sceneCoverage: 0.75,
      longestUncoveredRun: 1,
      mentionsPerScene: 6,
      multiMentionElements: 8,
      largestElementMentionCount: 5,
      firstMention: "PROP:",
      firstMentionCategory: "prop-cue",
      firstMentionElement: 1,
      lastMention: "keys",
      lastMentionCategory: "keys-access",
      lastMentionElement: 20,
      leadingElements: 1,
      trailingElements: 1,
      meanGapElements: 0.5217,
      medianGapElements: 0,
      longestGapElements: 7,
    });
  });

  it("places mentions by scene and scene position", () => {
    const mentions = report().mentions;
    expect(mentions.map((m) => [m.elementIndex, m.category,
      m.placement, m.sceneIndex])).toEqual([
      [1, "prop-cue", "prelude", null],
      [1, "keys-access", "prelude", null],
      [3, "prop-handling", "scene-opening", 1],
      [3, "weapon", "scene-opening", 1],
      [3, "document", "scene-opening", 1],
      [4, "prop-handling", "within-scene", 1],
      [4, "keys-access", "within-scene", 1],
      [4, "communication", "within-scene", 1],
      [7, "prop-handling", "within-scene", 1],
      [7, "document", "within-scene", 1],
      [7, "container", "within-scene", 1],
      [10, "firearm", "scene-opening", 2],
      [10, "consumable", "scene-opening", 2],
      [11, "technology", "within-scene", 2],
      [11, "tool", "within-scene", 2],
      [11, "personal", "within-scene", 2],
      [11, "prop-handling", "within-scene", 2],
      [11, "money-valuables", "within-scene", 2],
      [19, "keys-access", "scene-opening", 4],
      [19, "prop-handling", "scene-opening", 4],
      [19, "container", "scene-opening", 4],
      [20, "prop-cue", "scene-closing", 4],
      [20, "document", "scene-closing", 4],
      [20, "keys-access", "scene-closing", 4],
    ]);
    const closing = mentions.find((m) => m.elementIndex === 20);
    expect(closing?.isLastPrintingInScene).toBe(false);
    expect(closing?.sceneHeading).toBe("EXT. ALLEY - NIGHT");
    expect(mentions[0].elementsSincePrevious).toBeNull();
    expect(mentions[2].elementsSincePrevious).toBe(1);
    expect(mentions[1].elementsSincePrevious).toBe(0);
    expect(mentions[17].mentionsInElement).toBe(5);
    expect(mentions[17].indexInElement).toBe(4);
  });

  it("reads label, material, colour, place, verb, detail", () => {
    const mentions = report().mentions;
    const byEvidence = new Map(mentions.map((m) => [m.evidence, m]));
    expect(byEvidence.get("PROP:")).toMatchObject({
      label: "prop",
      detail: "brass key on the table",
      place: "table",
      casing: "uppercase", form: "declared",
    });
    expect(byEvidence.get("key")).toMatchObject({
      material: "brass", place: "pocket", form: "prose",
    });
    expect(byEvidence.get("kitchen knife")).toMatchObject({
      category: "weapon", verb: "pick", modifiers: ["rusty"],
      form: "prose",
    });
    expect(byEvidence.get("sealed letter")).toMatchObject({
      category: "document", place: "pocket",
      modifiers: ["sealed"], verb: null,
    });
    expect(byEvidence.get("keycard")).toMatchObject({
      category: "keys-access", verb: "pocket",
    });
    expect(byEvidence.get("phone")).toMatchObject({
      category: "communication", place: "desk", verb: null,
    });
    expect(byEvidence.get("envelope")).toMatchObject({
      colour: "red", verb: "hand",
    });
    expect(byEvidence.get("wooden box")).toMatchObject({
      category: "container", material: "wooden", place: "bed",
    });
    expect(byEvidence.get("pistol")).toMatchObject({
      category: "firearm", place: "hand",
      modifiers: ["loaded"], verb: null,
    });
    expect(byEvidence.get("wallet")).toMatchObject({
      category: "money-valuables", verb: "drop",
    });
    expect(byEvidence.get("suitcase")).toMatchObject({
      category: "container", verb: "open",
    });
    expect(byEvidence.get("PROPS:")).toMatchObject({
      label: "props", detail: "letters and keys",
      form: "declared",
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
      mentions: 9,
      hasProp: true,
      declared: 0,
      prose: 9,
      categories: ["prop-handling", "weapon", "document",
        "keys-access", "communication", "container"],
      materials: ["wooden"],
      colours: ["red"],
      verbs: ["pick", "pocket", "hand"],
      actionWords: 35,
      firstMentionElement: 3,
      lastMentionElement: 7,
      opensWithProp: true,
      closesWithProp: false,
      elementIndexes: [3, 4, 7],
    });
    expect(coverage[1]).toMatchObject({
      mentions: 7,
      categories: ["firearm", "consumable", "technology",
        "tool", "personal", "prop-handling", "money-valuables"],
      materials: [],
      opensWithProp: true,
      closesWithProp: false,
    });
    expect(coverage[2]).toMatchObject({
      mentions: 0,
      hasProp: false,
      categories: [],
      firstMentionElement: null,
      opensWithProp: false,
      closesWithProp: false,
    });
    expect(coverage[3]).toMatchObject({
      mentions: 6,
      declared: 3,
      prose: 3,
      categories: ["keys-access", "prop-handling", "container",
        "prop-cue", "document"],
      materials: ["brass"],
      opensWithProp: true,
      closesWithProp: true,
    });
  });

  it("extract helpers agree with the report", () => {
    expect(extractScreenplayPropCues(SCRIPT))
      .toEqual(report().mentions);
    expect(extractScreenplayPropSceneCoverage(SCRIPT))
      .toEqual(report().sceneCoverage);
  });
});

describe("rows, gaps, and thirds", () => {
  it("tallies categories with declared/prose and scene spread", () => {
    const rows = report().categoryRows;
    expect(rows.map((row) => row.category))
      .toEqual([...SCREENPLAY_PROP_CATEGORIES]);
    const handling = rows.find(
      (row) => row.category === "prop-handling");
    expect(handling).toMatchObject({
      count: 5, declared: 0, prose: 5, scenes: 3,
      firstElementIndex: 3, lastElementIndex: 19,
    });
    expect(handling?.shareOfMentions).toBe(0.2083);
    const keys = rows.find((row) => row.category === "keys-access");
    expect(keys).toMatchObject({
      count: 4, declared: 2, prose: 2, scenes: 2,
    });
    expect(rows.find((row) => row.category === "household")?.count)
      .toBe(0);
    expect(rows.find((row) => row.category === "medical")?.count)
      .toBe(0);
  });

  it("tallies material, colour, place, verb, modifier wording", () => {
    const result = report();
    expect(result.materialRows.map((row) => row.value))
      .toEqual([...SCREENPLAY_PROP_MATERIALS]);
    expect(result.materialRows.find((row) => row.value === "brass"))
      .toMatchObject({ count: 2, share: 0.6667 });
    expect(result.placeRows.map((row) => row.value))
      .toEqual([...SCREENPLAY_PROP_PLACES]);
    expect(result.placeRows.find((row) => row.value === "pocket"))
      .toMatchObject({ count: 2, share: 0.2857 });
    expect(result.placeRows.find((row) => row.value === "table"))
      .toMatchObject({ count: 2, share: 0.2857 });
    expect(result.colourRows.map((row) => row.value))
      .toEqual(["red"]);
    expect(result.labelRows.map((row) => row.value).sort())
      .toEqual(["prop", "props"]);
    expect(result.verbRows.find((row) => row.value === "pick"))
      .toMatchObject({ count: 2, share: 0.2 });
    expect(result.modifierRows.map((row) => row.value).sort())
      .toEqual(["loaded", "rusty", "sealed"]);
    expect(result.formRows).toEqual([
      { value: "declared", count: 5, share: 0.2083 },
      { value: "prose", count: 19, share: 0.7917 },
    ]);
    expect(result.elementTypeRows.map((row) => row.count))
      .toEqual([19, 5]);
  });

  it("groups details case-insensitively, first form displayed", () => {
    const script: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. ROOM - DAY" },
        { type: "action",
          text: "A key of brass. Later, a key of Brass." },
      ],
    };
    const grouped = buildScreenplayPropDepthReport(script)
      .detailRows;
    expect(grouped).toHaveLength(1);
    expect(grouped[0]).toMatchObject({
      detail: "brass", key: "BRASS", count: 2, shareOfDetails: 1,
      categories: ["keys-access"],
    });
  });

  it("measures gaps and thirds", () => {
    const result = report();
    expect(result.gaps).toHaveLength(23);
    expect(result.gaps.map((gap) => gap.elementsBetween))
      .toEqual([0, 1, 0, 0, 0, 0, 0, 2, 0, 0, 2,
        0, 0, 0, 0, 0, 0, 7, 0, 0, 0, 0, 0]);
    const longGap = result.gaps.find(
      (gap) => gap.elementsBetween === 7);
    expect(longGap).toMatchObject({
      fromElementIndex: 11, toElementIndex: 19, scenesCrossed: 2,
    });
    expect(result.thirds.map((third) => third.mentions))
      .toEqual([11, 7, 6]);
    expect(result.thirds.map((third) => third.scenesStarting))
      .toEqual([1, 2, 1]);
    expect(result.thirds.map((third) => third.scenesWithProp))
      .toEqual([1, 1, 1]);
  });

  it("raises neutral observations only", () => {
    const codes = report().observations.map((o) => o.code);
    expect(codes).toContain("material-wording");
    expect(codes).toContain("colour-wording");
    expect(codes).toContain("details-named");
    expect(codes).toContain("multi-mention-elements");
    expect(codes).toContain("opening-prop");
    expect(codes).toContain("closing-prop");
    expect(codes).not.toContain("all-scenes-covered");
    expect(codes).not.toContain("long-uncovered-run");
    const text = report().observations.map((o) => o.message).join(" ");
    expect(text).not.toMatch(/\bshould\b|\bconsider\b|\bscore\b/i);
  });
});

describe("classifyScreenplayPropText", () => {
  it("reads declared cues with label and detail", () => {
    const [cue] = classifyScreenplayPropText(
      "PROPS: letters and keys for the crowd.");
    expect(cue).toMatchObject({
      category: "prop-cue", label: "props",
      detail: "letters and keys for the crowd",
      form: "declared", startsElement: true,
    });
    const [lower] = classifyScreenplayPropText(
      "prop: a brass key");
    expect(lower).toMatchObject({
      category: "prop-cue", label: "prop",
    });
    const matches = classifyScreenplayPropText(
      "PROP. Then PROPS.");
    expect(matches.map((m) => m.label)).toEqual(["prop", "props"]);
    const [stage] = classifyScreenplayPropText(
      "The stage props wait by the door.");
    expect(stage).toMatchObject({
      category: "prop-cue", label: "prop", place: "door",
    });
  });

  it("reads firearms and weapons", () => {
    const matches = classifyScreenplayPropText(
      "A pistol, a revolver, a shotgun, a kitchen knife, " +
        "a sword, and a baseball bat.");
    expect(matches.map((m) => m.category)).toEqual([
      "firearm", "firearm", "firearm",
      "weapon", "weapon", "weapon",
    ]);
    const [knuckles] = classifyScreenplayPropText(
      "Brass knuckles in his pocket.");
    expect(knuckles).toMatchObject({
      category: "weapon", material: "brass", place: "pocket",
    });
  });

  it("reads documents, money, communication, technology", () => {
    const matches = classifyScreenplayPropText(
      "A sealed letter, a photograph, a stack of cash, " +
        "a cell phone, a laptop, and a video camera.");
    expect(matches.map((m) => m.category)).toEqual([
      "document", "document", "money-valuables",
      "communication", "technology", "technology",
    ]);
    const [coin] = classifyScreenplayPropText(
      "A gold coin on the counter.");
    expect(coin).toMatchObject({
      category: "money-valuables", material: "gold",
      place: "counter",
    });
  });

  it("reads keys, containers, and consumables", () => {
    const matches = classifyScreenplayPropText(
      "A brass key, a keycard, a wooden box, a suitcase, " +
        "a cup of coffee, and a cigarette.");
    expect(matches.map((m) => m.category)).toEqual([
      "keys-access", "keys-access", "container", "container",
      "consumable", "consumable",
    ]);
    expect(matches[0].material).toBe("brass");
    expect(matches[2].material).toBe("wooden");
  });

  it("reads household, tool, medical, and personal objects", () => {
    const matches = classifyScreenplayPropText(
      "A wooden chair, a wall clock, a hammer, duct tape, " +
        "a syringe, a pill bottle, a teddy bear, and an umbrella.");
    expect(matches.map((m) => m.category)).toEqual([
      "household", "household", "tool", "tool",
      "medical", "medical", "personal", "personal",
    ]);
  });

  it("reads handling wording with its object as two mentions", () => {
    const matches = classifyScreenplayPropText(
      "She picks up a pistol, pockets the keycard, " +
        "and hands over a letter.");
    expect(matches.map((m) => [m.category, m.verb])).toEqual([
      ["prop-handling", "pick"],
      ["firearm", "pick"],
      ["prop-handling", "pocket"],
      ["keys-access", "pocket"],
      ["prop-handling", "hand"],
      ["document", "hand"],
    ]);
    const [opens] = classifyScreenplayPropText(
      "She opens the suitcase.");
    expect(opens).toMatchObject({
      category: "prop-handling", verb: "open",
    });
  });

  it("longest phrase wins: combos count once", () => {
    const pill = classifyScreenplayPropText(
      "A pill bottle on the shelf.");
    expect(pill).toHaveLength(1);
    expect(pill[0]).toMatchObject({
      category: "medical", place: "shelf",
    });
    const wine = classifyScreenplayPropText(
      "A bottle of wine on the counter.");
    expect(wine).toHaveLength(1);
    expect(wine[0].category).toBe("consumable");
    const recorder = classifyScreenplayPropText(
      "A tape recorder and a keycard.");
    expect(recorder.map((m) => m.category))
      .toEqual(["technology", "keys-access"]);
    const toy = classifyScreenplayPropText(
      "A toy gun and a water pistol.");
    expect(toy.map((m) => m.category))
      .toEqual(["personal", "personal"]);
  });

  it("reads material, colour, modifier, and place together", () => {
    const key = classifyScreenplayPropText(
      "She pockets the rusty brass key in her hand.")
      .find((m) => m.category === "keys-access");
    expect(key).toMatchObject({
      category: "keys-access", material: "brass",
      place: "hand", verb: "pocket", modifiers: ["rusty"],
    });
    const [box] = classifyScreenplayPropText(
      "A red wooden box under the bed.");
    expect(box).toMatchObject({
      category: "container", material: "wooden",
      colour: "red", place: "bed",
    });
    const [brass] = classifyScreenplayPropText(
      "A key of brass on the desk.");
    expect(brass).toMatchObject({
      material: "brass", detail: "brass on the desk",
      place: "desk",
    });
    const [red] = classifyScreenplayPropText(
      "The envelope is red.");
    expect(red.colour).toBe("red");
    const [cue] = classifyScreenplayPropText(
      "PROP: red envelope for Mara.");
    expect(cue).toMatchObject({ label: "prop", colour: "red" });
  });

  it("separates state modifiers from handling verbs", () => {
    const [loaded] = classifyScreenplayPropText(
      "A loaded pistol, a smoking gun, an open box.");
    expect(loaded).toMatchObject({
      modifiers: ["loaded"], verb: null,
    });
    const matches = classifyScreenplayPropText(
      "She loaded the pistol. Open a box. Light a cigarette.");
    expect(matches.map((m) => [m.evidence, m.verb,
      m.modifiers])).toEqual([
      ["pistol", "load", []],
      ["box", "open", []],
      ["cigarette", "light", []],
    ]);
    const list = classifyScreenplayPropText(
      "A lock, key in hand, set of keys.");
    expect(list.map((m) => m.verb)).toEqual([null, null, null]);
    expect(list[1].place).toBe("hand");
  });

  it("fences ambiguous bare words", () => {
    expect(classifyScreenplayPropText(
      "Prop up the shelf. Props to you. " +
        "The prop department waits.")).toEqual([]);
    expect(classifyScreenplayPropText(
      "Gun control and gun violence. A shotgun wedding."))
      .toEqual([]);
    expect(classifyScreenplayPropText(
      "The key point. A key decision. Piano keys."))
      .toEqual([]);
    expect(classifyScreenplayPropText(
      "A capital letter. Phone him. Book her in. " +
        "File a report.")).toEqual([]);
    expect(classifyScreenplayPropText(
      "The box office. A radio station. A phone call. " +
        "A book club.")).toEqual([]);
    expect(classifyScreenplayPropText(
      "Camera pans left. A bat flies past. She is safe."))
      .toEqual([]);
    expect(classifyScreenplayPropText(
      "Cup his hands. Rope them together.")).toEqual([]);
  });

  it("does not count worn accessories or light sources", () => {
    expect(classifyScreenplayPropText(
      "A necklace, a wristwatch, sunglasses, and a handbag."))
      .toEqual([]);
    expect(classifyScreenplayPropText(
      "A candle, a lantern, a lamp, and a flashlight."))
      .toEqual([]);
    const [wardrobe] = classifyScreenplayPropText(
      "A wardrobe in the corner.");
    expect(wardrobe.category).toBe("household");
  });

  it("counts bare object references apart, and can omit them", () => {
    const text = "The object on the desk. An item beside it.";
    const matches = classifyScreenplayPropText(text);
    expect(matches.map((m) => m.category))
      .toEqual(["object-mention", "object-mention"]);
    expect(matches[0].place).toBe("desk");
    expect(classifyScreenplayPropText(text,
      { includeGenericObjectMentions: false })).toEqual([]);
    const named = classifyScreenplayPropText(
      "The thing and a brass key.");
    expect(named.map((m) => m.category))
      .toEqual(["object-mention", "keys-access"]);
  });

  it("masks notes and emphasis, spans index the original", () => {
    const text = "Mara waits [[brass key here]]. **Pistol** " +
      "on the table.";
    const matches = classifyScreenplayPropText(text);
    expect(matches).toHaveLength(1);
    expect(matches[0].evidence).toBe("Pistol");
    expect(matches[0].place).toBe("table");
    expect(text.slice(matches[0].start, matches[0].end))
      .toBe("Pistol");
  });

  it("centred text is declared by placement", () => {
    const [match] = classifyScreenplayPropText(
      "brass key and pistol", { elementType: "centered" });
    expect(match).toMatchObject({
      category: "keys-access", material: "brass",
      form: "declared", casing: "lowercase",
    });
  });
});

describe("report edge cases", () => {
  it("empty script", () => {
    const result = buildScreenplayPropDepthReport(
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

  it("no prop language, and no scenes", () => {
    const quiet: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. ROOM - DAY" },
        { type: "action", text: "Mara reads in silence." },
      ],
    };
    const quietReport = buildScreenplayPropDepthReport(quiet);
    expect(quietReport.summary.mentions).toBe(0);
    expect(quietReport.summary.scenesWithoutProp).toBe(1);
    expect(quietReport.observations.map((o) => o.code))
      .toContain("no-prop-language");

    const headless: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "action", text: "A pistol on the table." },
        { type: "note", text: "brass key in a note" },
        { type: "boneyard", text: "a letter" },
        { type: "dialogue", text: "Nice pistol." },
      ],
    };
    const headlessReport = buildScreenplayPropDepthReport(headless);
    expect(headlessReport.summary.mentions).toBe(1);
    expect(headlessReport.summary.noScenes).toBe(1);
    expect(headlessReport.mentions[0].placement).toBe("no-scenes");
    expect(headlessReport.mentions[0].place).toBe("table");
    expect(headlessReport.observations.map((o) => o.code))
      .toContain("no-scenes");
  });

  it("long uncovered run observation honours the threshold", () => {
    const elements: ScreenplayScript["elements"] = [
      { type: "scene_heading", text: "INT. A - DAY" },
      { type: "action", text: "A pistol on the table." },
    ];
    for (const name of ["B", "C", "D", "E"]) {
      elements.push(
        { type: "scene_heading", text: `INT. ${name} - DAY` },
        { type: "action", text: "Silence in the room." });
    }
    const script: ScreenplayScript = { titlePage: [], elements };
    const result = buildScreenplayPropDepthReport(script);
    expect(result.summary.longestUncoveredRun).toBe(4);
    expect(result.summary.sceneCoverage).toBe(0.2);
    expect(result.observations.map((o) => o.code))
      .toContain("long-uncovered-run");
    const raised = buildScreenplayPropDepthReport(script,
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
          text: "The object on the desk. A pistol beside it." },
      ],
    };
    const withGeneric = buildScreenplayPropDepthReport(script);
    expect(withGeneric.summary.mentions).toBe(2);
    expect(withGeneric.summary.genericMentions).toBe(1);
    const without = buildScreenplayPropDepthReport(script,
      { includeGenericObjectMentions: false });
    expect(without.summary.mentions).toBe(1);
    expect(without.summary.genericMentions).toBe(0);
    expect(without.method.join(" ")).toContain("not counted");
  });

  it("does not mutate the input script", () => {
    const before = JSON.stringify(SCRIPT);
    buildScreenplayPropDepthReport(SCRIPT);
    expect(JSON.stringify(SCRIPT)).toBe(before);
  });

  it("reads a parsed Fountain script end to end", () => {
    const script = parseFountain([
      "INT. KITCHEN - NIGHT",
      "",
      "Mara picks up a brass key and a pistol.",
      "",
      "MARA",
      "I left the letter on the desk, truly I did.",
      "",
      "EXT. HARBOR - DAWN",
      "",
      "Jon pockets the keycard.",
      "",
    ].join("\n"));
    const result = buildScreenplayPropDepthReport(script);
    expect(result.summary.scenes).toBe(2);
    expect(result.summary.mentions).toBe(5);
    expect(result.mentions.map((m) => m.category))
      .toEqual(["prop-handling", "keys-access", "firearm",
        "prop-handling", "keys-access"]);
    expect(result.summary.sceneCoverage).toBe(1);
    expect(result.observations.map((o) => o.code))
      .toContain("all-scenes-covered");
  });
});

describe("lexicon, excerpt, and rendering", () => {
  it("category defs cover every category with examples", () => {
    expect(SCREENPLAY_PROP_CATEGORY_DEFS.map((def) => def.category))
      .toEqual([...SCREENPLAY_PROP_CATEGORIES]);
    for (const def of SCREENPLAY_PROP_CATEGORY_DEFS) {
      expect(def.examples.length).toBeGreaterThan(0);
      for (const example of def.examples) {
        const matches = classifyScreenplayPropText(example);
        expect(matches.some((m) => m.category === def.category),
          `${def.category} example ${example}`).toBe(true);
      }
    }
  });

  it("lexicon phrases classify into their stated category", () => {
    for (const phraseEntry of SCREENPLAY_PROP_PHRASES) {
      for (const phrase of phraseEntry.phrases) {
        const written = phraseEntry.uppercaseOnly ||
            phraseEntry.declaredOnly
          ? phrase.toUpperCase()
          : phrase;
        const matches = classifyScreenplayPropText(
          `Then ${written} here.`);
        const atStart = classifyScreenplayPropText(
          `${written} here.`);
        const found = [...matches, ...atStart].some(
          (m) => m.category === phraseEntry.category);
        expect(found, `${phraseEntry.category}: ${phrase}`).toBe(true);
      }
    }
    expect(SCREENPLAY_PROP_VERBS.length).toBeGreaterThan(20);
  });

  it("excerpt strips notes and emphasis and truncates", () => {
    expect(screenplayPropExcerpt(
      "Pistol by **MARA** [[note]]  as she waits."))
      .toBe("Pistol by MARA as she waits.");
    const long = screenplayPropExcerpt("word ".repeat(60), 40);
    expect(long.length).toBeLessThanOrEqual(40);
    expect(long.endsWith("…")).toBe(true);
  });

  it("renders a descriptive markdown sheet", () => {
    const sheet = renderScreenplayPropDepthReport(report());
    expect(sheet).toContain("# Prop depth");
    expect(sheet).toContain(
      "Scenes with prop language: 3 of 4 (75%)");
    expect(sheet).toContain("| Prop handling | 5 |");
    expect(sheet).toContain("## Scene coverage");
    expect(sheet).toContain("INT. STAIRWELL - DAY");
    expect(sheet).toContain("## Method");
    expect(sheet).not.toMatch(/\bshould\b|\bconsider\b|\bscore\b/i);
    const capped = renderScreenplayPropDepthReport(report(),
      { maxMentions: 2, maxScenes: 1 });
    expect(capped).toContain("…and 22 more mention(s).");
    expect(capped).toContain("…and 3 more scene(s).");
    const empty = renderScreenplayPropDepthReport(
      buildScreenplayPropDepthReport(
        { titlePage: [], elements: [] }));
    expect(empty).toContain("No prop language");
    expect(empty).toContain("No scenes in the script.");
  });
});
