// Tests for src/screenplay/vehicleDepth.ts:
// descriptive vehicle cues in action / centred elements,
// colour / power / place / occupant wording, fenced
// ambiguities, frequency and placement, and scene coverage.
// Descriptive only: no score, grade, or advice anywhere in
// output.
import { describe, expect, it } from "vitest";
import { parseFountain } from "../src/screenplay/fountain";
import type { ScreenplayScript } from "../src/screenplay/fountain";
import {
  SCREENPLAY_VEHICLE_CATEGORIES,
  SCREENPLAY_VEHICLE_CATEGORY_DEFS,
  SCREENPLAY_VEHICLE_LABELS,
  SCREENPLAY_VEHICLE_PHRASES,
  SCREENPLAY_VEHICLE_PLACES,
  SCREENPLAY_VEHICLE_POWERS,
  SCREENPLAY_VEHICLE_SCANNED_TYPES,
  SCREENPLAY_VEHICLE_VERBS,
  buildScreenplayVehicleDepthReport,
  classifyScreenplayVehicleText,
  extractScreenplayVehicleCues,
  extractScreenplayVehicleSceneCoverage,
  renderScreenplayVehicleDepthReport,
  screenplayVehicleExcerpt,
} from "../src/screenplay/vehicleDepth";

// Hand-counted fixture: 22 elements, 4 scenes (3 with vehicle
// language, 1 without), 20 mentions in 12 categories —
// 4 declared, 16 prose; 16 in action, 4 centred. Dialogue
// vehicle words, the transition, and sluglines are never
// scanned, and bare place wording ("in the garage", "by the
// dock") is place wording, not a second mention.
const SCRIPT: ScreenplayScript = {
  titlePage: [{ key: "Title", value: "Harbor Run" }],
  elements: [
    { type: "section", text: "Act One", depth: 1 }, // 0
    { type: "centered",
      text: "VEHICLE: red sedan at the curb" }, // 1
    { type: "scene_heading", text: "INT. GARAGE - NIGHT",
      sceneNumber: "1" }, // 2
    { type: "action",
      text: "Mara drives a rusty diesel truck. " +
        "The driver grips the steering wheel." }, // 3
    { type: "action",
      text: "Jon parks the electric car in the garage. " +
        "A bicycle leans by the door." }, // 4
    { type: "character", text: "MARA" }, // 5
    { type: "dialogue",
      text: "I left the car and the train." }, // 6 spoken
    { type: "action",
      text: "She boards a ferry by the dock. " +
        "A police car waits on the street." }, // 7
    { type: "transition", text: "CUT TO:" }, // 8 unscanned
    { type: "scene_heading", text: "EXT. HARBOR - DAWN" }, // 9
    { type: "action",
      text: "First, a horse-drawn carriage crosses over " +
        "the bridge. Mara rides a motorcycle." }, // 10
    { type: "action",
      text: "A helicopter hovers over the runway. " +
        "The train arrives at the platform." }, // 11
    { type: "character", text: "JON" }, // 12
    { type: "dialogue", text: "Cast off." }, // 13
    { type: "scene_heading", text: "INT. STAIRWELL - DAY" }, // 14
    { type: "action",
      text: "Mara climbs the stairs and hums." }, // 15
    { type: "character", text: "MARA" }, // 16
    { type: "dialogue", text: "It still ticks." }, // 17
    { type: "scene_heading", text: "EXT. ALLEY - NIGHT" }, // 18
    { type: "action",
      text: "A battered pickup truck idles in the alley. " +
        "She starts the engine." }, // 19
    { type: "centered", text: "PICTURE CAR: black convertible" }, // 20
    { type: "centered", text: "THE END" }, // 21
  ],
};

function report() {
  return buildScreenplayVehicleDepthReport(SCRIPT);
}

describe("summary and placement", () => {
  it("counts mentions, form, element types, and coverage", () => {
    const result = report();
    expect(result.descriptiveOnly).toBe(true);
    expect(result.summary).toMatchObject({
      elements: 22,
      scenes: 4,
      scannedElements: 10,
      actionElements: 7,
      centeredElements: 3,
      actionWords: 83,
      scannedWords: 95,
      mentions: 20,
      distinctCategories: 12,
      distinctLabels: 2,
      distinctColours: 2,
      distinctPowers: 3,
      distinctPlaces: 8,
      distinctOccupants: 1,
      distinctVerbs: 10,
      distinctModifiers: 2,
      distinctDetails: 2,
      declared: 4,
      prose: 16,
      inAction: 16,
      inCentered: 4,
      genericMentions: 0,
      partMentions: 1,
      actionMentions: 5,
      cueMentions: 2,
      labelNamed: 2,
      colourNamed: 2,
      powerNamed: 3,
      placeNamed: 9,
      occupantNamed: 1,
      verbNamed: 14,
      modifierCarrying: 2,
      detailNamed: 2,
      prelude: 2,
      sceneOpening: 8,
      withinScenes: 8,
      sceneClosing: 2,
      noScenes: 0,
      scenesWithVehicle: 3,
      scenesWithoutVehicle: 1,
      sceneCoverage: 0.75,
      longestUncoveredRun: 1,
      mentionsPerScene: 5,
      mentionsPer100Elements: 90.9091,
      mentionsPer100ActionWords: 24.0964,
      multiMentionElements: 8,
      largestElementMentionCount: 3,
      firstMention: "VEHICLE:",
      firstMentionCategory: "vehicle-cue",
      firstMentionElement: 1,
      lastMention: "convertible",
      lastMentionCategory: "road-car",
      lastMentionElement: 20,
      leadingElements: 1,
      trailingElements: 1,
      meanGapElements: 1,
      medianGapElements: 0,
      longestGapElements: 8,
    });
  });

  it("places mentions by scene and scene position", () => {
    const mentions = report().mentions;
    expect(mentions.map((m) => [m.elementIndex, m.category,
      m.placement, m.sceneIndex])).toEqual([
      [1, "vehicle-cue", "prelude", null],
      [1, "road-car", "prelude", null],
      [3, "vehicle-action", "scene-opening", 1],
      [3, "truck-bus-work", "scene-opening", 1],
      [3, "vehicle-part", "scene-opening", 1],
      [4, "vehicle-action", "within-scene", 1],
      [4, "road-car", "within-scene", 1],
      [4, "bicycle", "within-scene", 1],
      [7, "vehicle-action", "within-scene", 1],
      [7, "watercraft", "within-scene", 1],
      [7, "emergency", "within-scene", 1],
      [10, "carriage-sled", "scene-opening", 2],
      [10, "vehicle-action", "scene-opening", 2],
      [10, "motorcycle", "scene-opening", 2],
      [11, "aircraft", "within-scene", 2],
      [11, "rail", "within-scene", 2],
      [19, "truck-bus-work", "scene-opening", 4],
      [19, "vehicle-action", "scene-opening", 4],
      [20, "vehicle-cue", "scene-closing", 4],
      [20, "road-car", "scene-closing", 4],
    ]);
    const closing = mentions.find((m) => m.elementIndex === 20);
    // Centred closing tail: only "THE END" prints after it.
    expect(closing?.placement).toBe("scene-closing");
    expect(closing?.isLastPrintingInScene).toBe(false);
    expect(mentions.find((m) => m.elementIndex === 7)
      ?.sceneHeading).toBe("INT. GARAGE - NIGHT");
    expect(mentions[0].elementsSincePrevious).toBeNull();
    expect(mentions[2].elementsSincePrevious).toBe(2);
    expect(mentions[1].elementsSincePrevious).toBe(0);
    expect(mentions[4].mentionsInElement).toBe(3);
    expect(mentions[4].indexInElement).toBe(2);
    expect(mentions.every((m) => m.pageEstimate !== null)).toBe(true);
  });

  it("reads label, colour, power, place, occupant, verb, detail", () => {
    const mentions = report().mentions;
    const byEvidence = new Map(mentions.map((m) => [m.evidence, m]));
    expect(byEvidence.get("VEHICLE:")).toMatchObject({
      label: "vehicle", place: "curb",
      detail: "red sedan at the curb",
      casing: "uppercase", form: "declared",
    });
    expect(byEvidence.get("sedan")).toMatchObject({
      colour: "red", place: "curb", form: "declared",
    });
    expect(byEvidence.get("truck")).toMatchObject({
      category: "truck-bus-work", power: "diesel",
      modifiers: ["rusty"], verb: "drive", form: "prose",
    });
    expect(byEvidence.get("steering wheel")).toMatchObject({
      category: "vehicle-part", occupant: "driver", verb: "grip",
    });
    expect(byEvidence.get("electric car")).toMatchObject({
      category: "road-car", power: "electric", place: "garage",
      verb: "park",
    });
    expect(byEvidence.get("ferry")).toMatchObject({
      category: "watercraft", place: "dock", verb: "board",
    });
    expect(byEvidence.get("police car")).toMatchObject({
      category: "emergency", place: "street", verb: "wait",
    });
    expect(byEvidence.get("horse-drawn carriage")).toMatchObject({
      category: "carriage-sled", power: "horse-drawn",
      place: "bridge",
    });
    expect(byEvidence.get("helicopter")).toMatchObject({
      category: "aircraft", place: "runway", verb: "hover",
    });
    expect(byEvidence.get("train")).toMatchObject({
      category: "rail", place: "platform", verb: "arrive",
    });
    expect(byEvidence.get("pickup truck")).toMatchObject({
      modifiers: ["battered"], place: "alley", verb: "idle",
    });
    expect(byEvidence.get("PICTURE CAR:")).toMatchObject({
      label: "picture car", detail: "black convertible",
    });
    expect(byEvidence.get("convertible")).toMatchObject({
      colour: "black", form: "declared",
    });
  });

  it("keeps action wording free of the vehicle's attributes", () => {
    const drives = report().mentions.find(
      (m) => m.evidence === "drives");
    expect(drives).toMatchObject({
      category: "vehicle-action", verb: "drive",
      colour: null, power: null, place: null,
      occupant: null, modifiers: [],
    });
  });
});

describe("frequency, thirds, gaps, and scene coverage", () => {
  it("rows categories in canonical order with splits", () => {
    const rows = report().byCategory;
    expect(rows.map((row) => row.category))
      .toEqual([...SCREENPLAY_VEHICLE_CATEGORIES]);
    const byCategory = new Map(rows.map((row) => [row.category, row]));
    expect(byCategory.get("vehicle-action")).toMatchObject({
      count: 5, share: 0.25, prose: 5, inAction: 5, scenes: 3,
    });
    expect(byCategory.get("road-car")).toMatchObject({
      count: 3, declared: 2, prose: 1, inCentered: 2,
    });
    expect(byCategory.get("generic-vehicle")).toMatchObject({
      count: 0, share: 0, firstElement: null, lastElement: null,
    });
    expect(report().byLabel).toEqual([
      { value: "vehicle", count: 1, share: 0.05 },
      { value: "picture car", count: 1, share: 0.05 },
    ]);
    expect(report().byPower.map((row) => row.value).sort())
      .toEqual(["diesel", "electric", "horse-drawn"]);
  });

  it("splits mentions by script third", () => {
    expect(report().thirds.map((third) => [
      third.third, third.mentions, third.share,
    ])).toEqual([
      ["first", 11, 0.55],
      ["middle", 5, 0.25],
      ["final", 4, 0.2],
    ]);
  });

  it("records gaps between successive mentions", () => {
    const gaps = report().gaps;
    expect(gaps).toHaveLength(19);
    expect(gaps[0]).toMatchObject({
      fromElement: 1, toElement: 1, elements: 0,
    });
    expect(Math.max(...gaps.map((gap) => gap.elements))).toBe(8);
    expect(report().summary.longestGapScenes).toBe(2);
  });

  it("covers every scene, including the uncovered one", () => {
    const scenes = report().scenes;
    expect(scenes).toHaveLength(4);
    expect(scenes[0]).toMatchObject({
      sceneIndex: 1, heading: "INT. GARAGE - NIGHT",
      sceneNumber: "1", mentions: 9, hasVehicle: true,
      opensWithVehicle: true, closesWithVehicle: false,
      firstEvidence: "drives", lastEvidence: "police car",
    });
    expect(scenes[1]).toMatchObject({
      sceneIndex: 2, mentions: 5, opensWithVehicle: true,
      closesWithVehicle: false,
    });
    expect(scenes[2]).toMatchObject({
      sceneIndex: 3, mentions: 0, hasVehicle: false,
      distinctCategories: 0, firstEvidence: null,
      shareOfMentions: 0,
    });
    expect(scenes[3]).toMatchObject({
      sceneIndex: 4, mentions: 4, inCentered: 2,
      closesWithVehicle: true,
    });
    expect(report().observations.map((o) => o.code))
      .toContain("scenes-without-vehicle");
  });

  it("extract helpers agree with the report", () => {
    expect(extractScreenplayVehicleCues(SCRIPT))
      .toEqual(report().mentions);
    expect(extractScreenplayVehicleSceneCoverage(SCRIPT))
      .toEqual(report().scenes);
  });

  it("renders descriptive markdown with no advice language", () => {
    const rendered = renderScreenplayVehicleDepthReport(report());
    expect(rendered).toContain("# Screenplay vehicle depth");
    expect(rendered).toContain("VEHICLE:");
    expect(rendered).toContain("INT. STAIRWELL - DAY");
    expect(rendered).not.toMatch(
      /\b(score|grade|recommend|should|target|rank)\b/i);
    const capped = renderScreenplayVehicleDepthReport(report(), {
      maxMentions: 2, maxScenes: 1,
    });
    expect(capped).toContain("18 more mentions");
    expect(capped).toContain("3 more scenes");
  });
});

describe("classification and fences", () => {
  const categories = (text: string) =>
    classifyScreenplayVehicleText(text, { elementType: "action" })
      .map((m) => [m.evidence, m.category]);

  it("scans action and centred only", () => {
    expect(SCREENPLAY_VEHICLE_SCANNED_TYPES)
      .toEqual(["action", "centered"]);
    for (const type of ["dialogue", "scene_heading", "character",
      "parenthetical", "transition", "lyrics", "note"] as const) {
      expect(classifyScreenplayVehicleText(
        "A red car waits.", { elementType: type })).toEqual([]);
    }
    expect(categories("A red car waits."))
      .toEqual([["car", "road-car"]]);
    const centred = classifyScreenplayVehicleText(
      "a red car waits", { elementType: "centered" });
    expect(centred[0].form).toBe("declared");
  });

  it("never scans sluglines or dialogue in a parsed script", () => {
    const parsed = parseFountain([
      "INT. CAR - DAY",
      "",
      "Mara waits.",
      "",
      "MARA",
      "The train is late.",
      "",
      "A bus pulls up.",
    ].join("\n"));
    const result = buildScreenplayVehicleDepthReport(parsed);
    expect(result.mentions.map((m) => m.evidence))
      .toEqual(["bus", "pulls up"]);
  });

  it("fences places and people named with vehicle words", () => {
    expect(categories(
      "Mara waits at the train station by the bus stop."))
      .toEqual([]);
    expect(categories(
      "The car park, car keys, and car insurance office."))
      .toEqual([]);
    expect(categories(
      "The bus driver and boat captain argue.")).toEqual([]);
    expect(categories("A helicopter parent hovers.")).toEqual([]);
    expect(categories("The truck stop and bike lane.")).toEqual([]);
  });

  it("fences toys, models, and pictures of vehicles", () => {
    expect(categories(
      "A toy car, a model train, and a paper plane."))
      .toEqual([]);
    expect(categories("A miniature truck on the shelf."))
      .toEqual([]);
    expect(categories("A real truck on the road."))
      .toEqual([["truck", "truck-bus-work"]]);
  });

  it("fences verb readings of vehicle nouns", () => {
    expect(categories("She trains daily and will ship it."))
      .toEqual([]);
    expect(categories("They ferry them across at dawn."))
      .toEqual([]);
    expect(categories("The train to Chicago waits."))
      .toEqual([["train", "rail"]]);
    expect(categories("The ship waits by the dock."))
      .toEqual([["ship", "watercraft"]]);
  });

  it("fences bare ambiguous nouns, keeps qualified forms", () => {
    expect(categories(
      "The plane, jet, coach, cart, and subway.")).toEqual([]);
    expect(categories(
      "A jet plane, a private jet, a tour coach, " +
      "a golf cart, and a subway train.").map(([, c]) => c))
      .toEqual(["aircraft", "aircraft", "truck-bus-work",
        "personal-mobility", "rail"]);
    expect(categories("A shopping cart and a baby carriage."))
      .toEqual([]);
  });

  it("fences the drives-her-crazy idiom, keeps real driving", () => {
    expect(categories("It drives her crazy.")).toEqual([]);
    expect(categories("Mara drives her home."))
      .toEqual([["drives", "vehicle-action"]]);
    expect(categories("Mara drives the sedan home."))
      .toEqual([["drives", "vehicle-action"],
        ["sedan", "road-car"]]);
  });

  it("does not let a fence word cross a sentence boundary", () => {
    expect(categories("A car. Park the truck by the curb."))
      .toEqual([["car", "road-car"], ["truck", "truck-bus-work"]]);
  });

  it("reads declared labels and production wording", () => {
    const cue = classifyScreenplayVehicleText(
      "VEHICLE: battered pickup", { elementType: "centered" });
    expect(cue[0]).toMatchObject({
      category: "vehicle-cue", label: "vehicle",
      detail: "battered pickup",
    });
    expect(categories("The hero car and the stunt car wait."))
      .toEqual([["hero car", "road-car"],
        ["stunt car", "road-car"]]);
    const hero = classifyScreenplayVehicleText(
      "The hero car waits.", { elementType: "action" });
    expect(hero[0].label).toBe("hero car");
    expect(categories("A picture car waits."))
      .toEqual([["picture car", "road-car"]]);
    expect(categories("PICTURE CAR waits in the alley."))
      .toEqual([["PICTURE CAR", "vehicle-cue"]]);
  });

  it("reads bare VEHICLE as a cue only in uppercase", () => {
    expect(categories("VEHICLE waits."))
      .toEqual([["VEHICLE", "vehicle-cue"]]);
    expect(categories("The vehicle waits."))
      .toEqual([["The vehicle", "generic-vehicle"]]);
    expect(categories("Vehicles line the street."))
      .toEqual([["Vehicles", "generic-vehicle"]]);
  });

  it("longest phrase wins over overlapping shorter ones", () => {
    expect(categories("A police car and a pickup truck."))
      .toEqual([["police car", "emergency"],
        ["pickup truck", "truck-bus-work"]]);
    expect(categories("She starts the engine."))
      .toEqual([["starts the engine", "vehicle-action"]]);
    expect(categories("The steering wheel and the car door."))
      .toEqual([["steering wheel", "vehicle-part"],
        ["car door", "vehicle-part"]]);
    expect(categories("A fire truck and an ambulance."))
      .toEqual([["fire truck", "emergency"],
        ["ambulance", "emergency"]]);
  });

  it("reads colour, power, modifiers, and painted wording", () => {
    const [truck] = classifyScreenplayVehicleText(
      "A battered old red diesel truck waits.",
      { elementType: "action" });
    expect(truck).toMatchObject({
      colour: "red", power: "diesel",
      modifiers: ["battered", "old"],
    });
    const [sedan] = classifyScreenplayVehicleText(
      "The sedan is crimson.", { elementType: "action" });
    expect(sedan.colour).toBe("crimson");
    const [car] = classifyScreenplayVehicleText(
      "The car, muddy and dented, waits.",
      { elementType: "action" });
    expect(car.modifiers).toEqual(["muddy", "dented"]);
    const [plain] = classifyScreenplayVehicleText(
      "Mara in red drives a car.", { elementType: "action" });
    expect(plain.evidence).toBe("drives");
    const carMention = classifyScreenplayVehicleText(
      "Mara in red drives a car.", { elementType: "action" })[1];
    expect(carMention.colour).toBeNull();
  });

  it("reads place before and after, and the nearest occupant", () => {
    const [sedan] = classifyScreenplayVehicleText(
      "At the curb, the driver waits by a sedan.",
      { elementType: "action" });
    expect(sedan).toMatchObject({
      evidence: "sedan", place: "curb", occupant: "driver",
    });
    const [ferry] = classifyScreenplayVehicleText(
      "A passenger boards the ferry at the pier.",
      { elementType: "action" });
    expect(ferry.evidence).toBe("boards");
    const ferryMention = classifyScreenplayVehicleText(
      "A passenger boards the ferry at the pier.",
      { elementType: "action" })[1];
    expect(ferryMention).toMatchObject({
      place: "pier", occupant: "passenger", verb: "board",
    });
  });

  it("lemmatises driving verbs before and after the vehicle", () => {
    const mentions = classifyScreenplayVehicleText(
      "Jon drove the truck. The helicopter landed. " +
      "She parks the sedan.",
      { elementType: "action" });
    const byEvidence = new Map(mentions.map((m) => [m.evidence, m]));
    expect(byEvidence.get("truck")?.verb).toBe("drive");
    expect(byEvidence.get("helicopter")?.verb).toBe("land");
    expect(byEvidence.get("sedan")?.verb).toBe("park");
    expect(byEvidence.get("drove")?.verb).toBe("drive");
  });

  it("reads detail after colon, dash, parenthesis, and of", () => {
    const detailOf = (text: string) =>
      classifyScreenplayVehicleText(text,
        { elementType: "action" })[0]?.detail;
    expect(detailOf("A sedan: red, dented, waiting."))
      .toBe("red, dented, waiting");
    expect(detailOf("A sedan — red and dented."))
      .toBe("red and dented");
    expect(detailOf("A sedan (1972) waits.")).toBe("1972");
    expect(detailOf("A carriage of polished wood waits."))
      .toBe("polished wood");
    expect(detailOf("A sedan waits.")).toBeNull();
  });

  it("masks notes and emphasis while keeping spans exact", () => {
    const text = "A **red** sedan [[check the car]] waits.";
    const mentions = classifyScreenplayVehicleText(text,
      { elementType: "action" });
    expect(mentions).toHaveLength(1);
    expect(mentions[0].evidence).toBe("sedan");
    expect(text.slice(mentions[0].start, mentions[0].end))
      .toBe("sedan");
    expect(mentions[0].colour).toBe("red");
  });

  it("marks sentence-opening and uppercase forms declared", () => {
    const mentions = classifyScreenplayVehicleText(
      "Cars line the street. A RED TRUCK waits. " +
      "Mara sees a bus.",
      { elementType: "action" });
    expect(mentions.map((m) => [m.evidence, m.form, m.casing]))
      .toEqual([
        ["Cars", "declared", "capitalised"],
        ["TRUCK", "declared", "uppercase"],
        ["bus", "prose", "lowercase"],
      ]);
  });
});

describe("options, empty scripts, and purity", () => {
  it("can drop generic mentions and parts", () => {
    const script: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "EXT. ROAD - DAY" },
        { type: "action",
          text: "The vehicle waits. Headlights flare. " +
            "A sedan waits." },
      ],
    };
    expect(buildScreenplayVehicleDepthReport(script)
      .mentions.map((m) => m.category))
      .toEqual(["generic-vehicle", "vehicle-part", "road-car"]);
    expect(buildScreenplayVehicleDepthReport(script, {
      includeGenericVehicleMentions: false,
      includeVehicleParts: false,
    }).mentions.map((m) => m.category)).toEqual(["road-car"]);
    expect(classifyScreenplayVehicleText("The vehicle waits.", {
      elementType: "action",
      includeGenericVehicleMentions: false,
    })).toEqual([]);
  });

  it("reports an empty script in the same neutral terms", () => {
    const result = buildScreenplayVehicleDepthReport({
      titlePage: [], elements: [],
    });
    expect(result.summary).toMatchObject({
      elements: 0, scenes: 0, mentions: 0, sceneCoverage: 0,
      firstMention: null, meanGapElements: null,
    });
    expect(result.observations.map((o) => o.code))
      .toContain("no-vehicle-language");
    expect(renderScreenplayVehicleDepthReport(result))
      .toContain("Mentions: 0");
  });

  it("places mentions as no-scene when there are no headings", () => {
    const result = buildScreenplayVehicleDepthReport({
      titlePage: [],
      elements: [
        { type: "action", text: "A red sedan waits." },
        { type: "centered", text: "VEHICLE: black truck" },
      ],
    });
    expect(result.summary.noScenes).toBe(3);
    expect(result.mentions.every(
      (m) => m.placement === "no-scene" && m.sceneIndex === null))
      .toBe(true);
    expect(result.observations.map((o) => o.code))
      .toContain("no-scenes");
  });

  it("raises the uncovered-run observation at the threshold", () => {
    const elements: ScreenplayScript["elements"] = [
      { type: "scene_heading", text: "EXT. ROAD - DAY" },
      { type: "action", text: "A sedan waits." },
    ];
    for (let i = 0; i < 4; i++) {
      elements.push(
        { type: "scene_heading", text: `INT. ROOM ${i} - DAY` },
        { type: "action", text: "Mara hums." });
    }
    const script: ScreenplayScript = { titlePage: [], elements };
    const result = buildScreenplayVehicleDepthReport(script);
    expect(result.summary.longestUncoveredRun).toBe(4);
    expect(result.observations.map((o) => o.code))
      .toContain("uncovered-run");
    const raised = buildScreenplayVehicleDepthReport(script, {
      uncoveredRunThreshold: 5,
    });
    expect(raised.observations.map((o) => o.code))
      .not.toContain("uncovered-run");
  });

  it("clamps excerpt length and keeps excerpts one line", () => {
    expect(screenplayVehicleExcerpt("A  red\nsedan   waits."))
      .toBe("A red sedan waits.");
    const long = screenplayVehicleExcerpt(
      "word ".repeat(100), 20);
    expect(long.length).toBeLessThanOrEqual(20);
    expect(long.endsWith("…")).toBe(true);
    const result = buildScreenplayVehicleDepthReport(SCRIPT, {
      excerptChars: 20,
    });
    expect(result.mentions.every(
      (m) => m.excerpt.length <= 20)).toBe(true);
  });

  it("does not mutate the input script", () => {
    const before = JSON.stringify(SCRIPT);
    buildScreenplayVehicleDepthReport(SCRIPT);
    classifyScreenplayVehicleText("A red sedan waits.",
      { elementType: "action" });
    expect(JSON.stringify(SCRIPT)).toBe(before);
  });

  it("exports a consistent lexicon and taxonomy", () => {
    expect(SCREENPLAY_VEHICLE_CATEGORY_DEFS.map((d) => d.category))
      .toEqual([...SCREENPLAY_VEHICLE_CATEGORIES]);
    for (const phraseEntry of SCREENPLAY_VEHICLE_PHRASES) {
      expect(SCREENPLAY_VEHICLE_CATEGORIES)
        .toContain(phraseEntry.category);
      expect(phraseEntry.phrases.length).toBeGreaterThan(0);
      if (phraseEntry.label !== undefined) {
        expect(SCREENPLAY_VEHICLE_LABELS).toContain(phraseEntry.label);
      }
      if (phraseEntry.power !== undefined) {
        expect(SCREENPLAY_VEHICLE_POWERS).toContain(phraseEntry.power);
      }
      if (phraseEntry.place !== undefined) {
        expect(SCREENPLAY_VEHICLE_PLACES).toContain(phraseEntry.place);
      }
    }
    const lemmas = SCREENPLAY_VEHICLE_VERBS.map((v) => v.lemma);
    expect(new Set(lemmas).size).toBe(lemmas.length);
    expect(lemmas).toContain("drive");
  });
});
