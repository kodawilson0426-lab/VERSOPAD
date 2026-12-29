// Tests for src/screenplay/locationDepth.ts (wave 22 / lane 5):
// place-names as written — specificity, place types, variants and
// similar names, arrival/return shape, sensory signature per place,
// and tracked name mentions. Descriptive only: no score, grade, or
// advice anywhere in the output.
import { describe, expect, it } from "vitest";
import { parseFountain } from "../src/screenplay/fountain";
import type { ScreenplayScript } from "../src/screenplay/fountain";
import {
  SCREENPLAY_LOCATION_PLACE_TYPES,
  SCREENPLAY_LOCATION_SENSORY_CATEGORIES,
  SCREENPLAY_LOCATION_SPECIFICITIES,
  buildScreenplayLocationDepthReport,
  classifyScreenplayLocationName,
  extractScreenplayLocationVisits,
  normalizeScreenplayLocationKey,
  renderScreenplayLocationDepthReport,
  screenplayLocationPlaceTypes,
  screenplayLocationSensoryCounts,
} from "../src/screenplay/locationDepth";

// Hand-counted fixture: 49 elements, 11 scenes (10 named, 1 unnamed
// "INT."), 7 places, 9 paths, 107 action words and 58 spoken words
// inside scenes, 48 sensory words, 9 tracked mentions (6 before the
// first visit to the place named).
const SCRIPT: ScreenplayScript = {
  titlePage: [],
  elements: [
    { type: "action", text: "Rain over the harbor. Mara watches the Harborlight Inn sign flicker." }, // 0 prelude
    { type: "character", text: "NARRATOR", extension: "(V.O.)" }, // 1
    { type: "dialogue", text: "We start at Mara's house, before the lighthouse." }, // 2
    { type: "scene_heading", text: "INT. MARA'S HOUSE - KITCHEN - DAY", sceneNumber: "1" }, // 3, scene 1
    { type: "action", text: "Steam curls over the stove. The wooden table smells of salt and smoke." }, // 4 (13 words)
    { type: "character", text: "MARA" }, // 5
    { type: "dialogue", text: "The Harborlight can wait until dark." }, // 6
    { type: "scene_heading", text: "EXT. THE HARBOR - DAWN" }, // 7, scene 2
    { type: "action", text: "Fog hangs over black water. Gulls cry above the docks." }, // 8 (10)
    { type: "character", text: "JON" }, // 9
    { type: "dialogue", text: "Tide's turning, Mara." }, // 10
    { type: "scene_heading", text: "INT. HARBORLIGHT INN - LOBBY - NIGHT" }, // 11, scene 3
    { type: "action", text: "A candle gutters in the draft. Dust on the brass keys, silence in the hall." }, // 12 (15)
    { type: "character", text: "PRIYA" }, // 13
    { type: "dialogue", text: "Room 204 is ready." }, // 14
    { type: "character", text: "MARA" }, // 15
    { type: "dialogue", text: "Then we climb the old lighthouse at dawn." }, // 16
    { type: "scene_heading", text: "EXT. HARBOR - DAY" }, // 17, scene 4
    { type: "action", text: "Sunlight on wet stone. Ropes creak against the pier." }, // 18 (9)
    { type: "character", text: "JON" }, // 19
    { type: "dialogue", text: "Back where we started." }, // 20
    { type: "scene_heading", text: "INT. MARA'S HOUSE - BEDROOM - NIGHT" }, // 21, scene 5
    { type: "action", text: "Moonlight through cracked glass. The room smells of rain." }, // 22 (9)
    { type: "character", text: "MARA" }, // 23
    { type: "dialogue", text: "Home again." }, // 24
    { type: "scene_heading", text: "EXT. OLD LIGHTHOUSE - DUSK" }, // 25, scene 6
    { type: "action", text: "Wind tears at the rusted gate. Waves hammer the shore below." }, // 26 (11)
    { type: "character", text: "PRIYA" }, // 27
    { type: "dialogue", text: "The Harborlight Inn keeps its secrets." }, // 28
    { type: "scene_heading", text: "INT. LIGHTHOUSE - STAIRWELL - NIGHT" }, // 29, scene 7
    { type: "action", text: "Dark steps, damp stone, a bell somewhere above." }, // 30 (8)
    { type: "character", text: "JON" }, // 31
    { type: "dialogue", text: "Nearly there." }, // 32
    { type: "scene_heading", text: "INT. ROOM 204 - DAY" }, // 33, scene 8
    { type: "action", text: "A narrow bed, a chipped cup, morning light on peeling paint." }, // 34 (11)
    { type: "character", text: "PRIYA" }, // 35
    { type: "dialogue", text: "You left the key at Cedar Street." }, // 36
    { type: "scene_heading", text: "EXT. CEDAR STREET - DAY" }, // 37, scene 9
    { type: "action", text: "Leaves drift across warm pavement. A shop bell rings." }, // 38 (9)
    { type: "character", text: "MARA" }, // 39
    { type: "dialogue", text: "Mara's house first, then the inn." }, // 40
    { type: "scene_heading", text: "INT. MARA'S HOUSE - KITCHEN - MORNING" }, // 41, scene 10
    { type: "action", text: "Kettle steam, fresh bread, sunlight on the wooden floor." }, // 42 (9)
    { type: "character", text: "MARA" }, // 43
    { type: "dialogue", text: "We made it back." }, // 44
    { type: "character", text: "JON" }, // 45
    { type: "dialogue", text: "Room 204 can keep its key." }, // 46
    { type: "scene_heading", text: "INT." }, // 47, scene 11 (unnamed)
    { type: "action", text: "Nothing but white." }, // 48 (3)
  ],
};

function report() {
  return buildScreenplayLocationDepthReport(SCRIPT);
}

function profile(name: string) {
  const found = report().locations.find((row) => row.location === name);
  if (!found) throw new Error(`no profile for ${name}`);
  return found;
}

describe("summary", () => {
  it("counts places, paths, returns, mentions, and sensory words", () => {
    const result = report();
    expect(result.descriptiveOnly).toBe(true);
    expect(result.summary).toEqual({
      elements: 49,
      scenes: 11,
      namedScenes: 10,
      unnamedScenes: 1,
      distinctLocations: 7,
      distinctPaths: 9,
      distinctSublocations: 4,
      scenesWithSublocation: 5,
      deepestPathDepth: 2,
      singleUseLocations: 5,
      recurringLocations: 2,
      returningLocations: 2,
      totalReturns: 3,
      longestGapScenes: 4,
      dominantLocation: "MARA'S HOUSE",
      dominantSceneShare: 0.2727,
      locationConcentration: 0.18,
      meanScenesPerLocation: 1.4286,
      medianScenesPerLocation: 1,
      meanNameWords: 1.8571,
      possessiveLocations: 1,
      ownerSpeakerLocations: 1,
      numberedLocations: 1,
      variantGroups: 1,
      similarPairs: 1,
      trackedMentionLocations: 5,
      untrackedMentionLocations: 2,
      totalMentions: 9,
      mentionsBeforeFirstVisit: 6,
      locationsMentionedBeforeFirstVisit: 5,
      sensoryTotal: 48,
      actionWords: 107,
      spokenWords: 58,
      lastNewLocationScene: 9,
      scenesSinceLastNewLocation: 2,
      speakers: 4,
    });
  });

  it("totals specificity and place types, zeroes included", () => {
    const result = report();
    expect(result.specificities.map((row) => row.specificity))
      .toEqual([...SCREENPLAY_LOCATION_SPECIFICITIES]);
    const bySpecificity = new Map(
      result.specificities.map((row) => [row.specificity, row]));
    expect(bySpecificity.get("generic"))
      .toMatchObject({ locations: 2, scenes: 3 });
    expect(bySpecificity.get("qualified-generic"))
      .toMatchObject({ locations: 1, scenes: 1 });
    expect(bySpecificity.get("numbered"))
      .toMatchObject({ locations: 1, scenes: 1 });
    expect(bySpecificity.get("named"))
      .toMatchObject({ locations: 2, scenes: 2 });
    expect(bySpecificity.get("possessive"))
      .toMatchObject({ locations: 1, scenes: 3 });
    expect(bySpecificity.get("unnamed"))
      .toMatchObject({ locations: 0, scenes: 0 });

    expect(result.placeTypes.map((row) => row.type))
      .toEqual([...SCREENPLAY_LOCATION_PLACE_TYPES]);
    const byType = new Map(result.placeTypes.map((row) => [row.type, row]));
    expect(byType.get("dwelling")).toMatchObject({ locations: 1, scenes: 3 });
    expect(byType.get("room")).toMatchObject({ locations: 1, scenes: 1 });
    expect(byType.get("hospitality"))
      .toMatchObject({ locations: 1, scenes: 1 });
    expect(byType.get("transit")).toMatchObject({ locations: 4, scenes: 5 });
    expect(byType.get("natural")).toMatchObject({ locations: 0, scenes: 0 });
  });

  it("totals sensory families across places", () => {
    const result = report();
    expect(result.sensory.map((row) => row.category))
      .toEqual([...SCREENPLAY_LOCATION_SENSORY_CATEGORIES]);
    const byCategory = new Map(
      result.sensory.map((row) => [row.category, row]));
    expect(byCategory.get("weather")?.count).toBe(3);
    expect(byCategory.get("light")?.count).toBe(5);
    expect(byCategory.get("sound")?.count).toBe(5);
    expect(byCategory.get("smell-taste"))
      .toMatchObject({ count: 5, places: 1 });
    expect(byCategory.get("temperature-touch")?.count).toBe(6);
    expect(byCategory.get("material"))
      .toMatchObject({ count: 10, places: 6 });
    expect(byCategory.get("vegetation")?.count).toBe(1);
    expect(byCategory.get("water")?.count).toBe(8);
    expect(byCategory.get("decay")?.count).toBe(5);
    expect(byCategory.get("crowd")?.count).toBe(0);
    expect(result.sensory.reduce((sum, row) => sum + row.count, 0)).toBe(48);
  });

  it("tracks new-place introductions by curve and thirds", () => {
    const result = report();
    expect(result.introductionCurve).toEqual([1, 2, 3, 3, 3, 4, 5, 6, 7, 7, 7]);
    expect(result.thirds).toEqual([
      { third: 1, scenes: 4, newLocations: 3, locationsVisited: 3, actionWords: 47, sensoryTotal: 20 },
      { third: 2, scenes: 4, newLocations: 3, locationsVisited: 4, actionWords: 39, sensoryTotal: 21 },
      { third: 3, scenes: 3, newLocations: 1, locationsVisited: 2, actionWords: 21, sensoryTotal: 7 },
    ]);
  });
});

describe("place profiles", () => {
  it("reads the possessive home: returns, sublocations, signature", () => {
    const home = profile("MARA'S HOUSE");
    expect(home.key).toBe("MARAS HOUSE");
    expect(home.analysis.specificity).toBe("possessive");
    expect(home.analysis.possessiveOwner).toBe("MARA");
    expect(home.ownerIsSpeaker).toBe(true);
    expect(home.sceneIndexes).toEqual([1, 5, 10]);
    expect(home.returns).toBe(2);
    expect(home.consecutiveStays).toBe(0);
    expect(home.gaps).toEqual([3, 4]);
    expect(home.longestGapScenes).toBe(4);
    expect(home.spanScenes).toBe(10);
    expect(home.introducedThird).toBe(1);
    expect(home.sublocations.map((sub) => [sub.sublocation, sub.sceneIndexes]))
      .toEqual([["KITCHEN", [1, 10]], ["BEDROOM", [5]]]);
    expect(home.scenesWithoutSublocation).toBe(0);
    expect(home.pathCount).toBe(2);
    expect(home.interiorScenes).toBe(3);
    expect(home.dayScenes).toBe(2);
    expect(home.nightScenes).toBe(1);
    expect(home.timesOfDay.map((row) => row.value))
      .toEqual(["DAY", "MORNING", "NIGHT"]);
    expect(home.speakers).toEqual(["MARA", "JON"]);
    expect(home.actionWords).toBe(31);
    expect(home.spokenWords).toBe(18);
    expect(home.firstVisitActionWords).toBe(13);
    expect(home.firstVisitOpeningWords).toBe(13);
    expect(home.meanLaterVisitActionWords).toBe(9);
    expect(home.meanActionWordsPerVisit).toBe(10.3333);
    expect(home.sensoryTotal).toBe(16);
    expect(home.sensorySignature.map((row) => [row.category, row.count]))
      .toEqual([
        ["smell-taste", 5],
        ["material", 4],
        ["light", 2],
        ["temperature-touch", 2],
        ["weather", 1],
        ["water", 1],
        ["decay", 1],
      ]);
  });

  it("groups article variants under one harbour", () => {
    const harbor = profile("THE HARBOR");
    expect(harbor.key).toBe("HARBOR");
    expect(harbor.variants).toEqual([
      { form: "HARBOR", scenes: 1 },
      { form: "THE HARBOR", scenes: 1 },
    ]);
    expect(harbor.analysis.article).toBe("THE");
    expect(harbor.analysis.specificity).toBe("generic");
    expect(harbor.sceneIndexes).toEqual([2, 4]);
    expect(harbor.returns).toBe(1);
    expect(harbor.gaps).toEqual([1]);
    expect(harbor.exteriorScenes).toBe(2);
    expect(harbor.dayScenes).toBe(2); // DAWN reads as a day scene
    expect(harbor.unspecifiedDayNightScenes).toBe(0);
    expect(harbor.sensoryTotal).toBe(10);
    expect(harbor.sensory.water).toBe(4);
    expect(harbor.mentions.tracked).toBe(false);
    expect(harbor.mentions.untrackedReason).toContain("Generic one-word");
  });

  it("orders profiles by scenes, then first visit", () => {
    expect(report().locations.map((row) => row.location)).toEqual([
      "MARA'S HOUSE",
      "THE HARBOR",
      "HARBORLIGHT INN",
      "OLD LIGHTHOUSE",
      "LIGHTHOUSE",
      "ROOM 204",
      "CEDAR STREET",
    ]);
  });
});

describe("visits", () => {
  it("marks first visits, returns, gaps, and the unnamed scene", () => {
    const visits = extractScreenplayLocationVisits(SCRIPT);
    expect(visits).toHaveLength(11);
    expect(visits.map((visit) => visit.isFirstVisit)).toEqual([
      true, true, true, false, false, true, true, true, true, false, false,
    ]);
    expect(visits.filter((visit) => visit.isReturn)
      .map((visit) => [visit.sceneIndex, visit.gapScenes]))
      .toEqual([[4, 1], [5, 3], [10, 4]]);
    const unnamed = visits[10];
    expect(unnamed.location).toBeNull();
    expect(unnamed.locationKey).toBeNull();
    expect(unnamed.path).toBeNull();
    expect(unnamed.pathDepth).toBe(0);
    expect(unnamed.actionWords).toBe(3);
    const first = visits[0];
    expect(first.sceneNumber).toBe("1");
    expect(first.path).toBe("MARA'S HOUSE - KITCHEN");
    expect(first.pathDepth).toBe(2);
    expect(first.openingActionWords).toBe(13);
    expect(first.actionWordShare).toBe(0.6842); // 13 / (13 + 6)
    expect(first.speakers).toEqual(["MARA"]);
  });
});

describe("mentions", () => {
  it("finds places named before, away from, and after visits", () => {
    const inn = profile("HARBORLIGHT INN");
    expect(inn.mentions.total).toBe(3);
    expect(inn.mentions.beforeFirstVisit).toBe(2);
    expect(inn.mentions.afterLastVisit).toBe(1);
    expect(inn.mentions.atLocation).toBe(0);
    expect(inn.mentions.byChannel).toEqual({
      action: 1, dialogue: 2, lyrics: 0, centered: 0,
    });
    expect(inn.mentions.scenesMentioning).toEqual([1, 6]);
    // Prelude mention carries no scene; the proper-name form alone
    // ("the Harborlight") counts, and the full form is one mention,
    // not a full form plus its contained proper name.
    expect(inn.mentions.mentions.map((mention) => [
      mention.sceneIndex, mention.channel, mention.evidence,
    ])).toEqual([
      [null, "action", "Harborlight Inn"],
      [1, "dialogue", "Harborlight"],
      [6, "dialogue", "Harborlight Inn"],
    ]);

    const home = profile("MARA'S HOUSE");
    expect(home.mentions.total).toBe(2);
    expect(home.mentions.beforeFirstVisit).toBe(1);
    expect(home.mentions.away).toBe(1);
    expect(home.mentions.mentions[1].atLocation).toBe("CEDAR STREET");

    const room = profile("ROOM 204");
    expect(room.mentions.beforeFirstVisit).toBe(1);
    expect(room.mentions.afterLastVisit).toBe(1);

    expect(profile("OLD LIGHTHOUSE").mentions.beforeFirstVisit).toBe(1);
    expect(profile("CEDAR STREET").mentions.beforeFirstVisit).toBe(1);
    expect(profile("LIGHTHOUSE").mentions.tracked).toBe(false);
  });

  it("tracks generic one-word names when asked", () => {
    const result = buildScreenplayLocationDepthReport(SCRIPT, {
      mentionGenericNames: true,
    });
    const lighthouse = result.locations
      .find((row) => row.location === "LIGHTHOUSE");
    // Prelude dialogue "before the lighthouse" + scene 3 "the old
    // lighthouse" (the longer tracked name also matches there; each
    // place's mentions are counted independently).
    expect(lighthouse?.mentions.tracked).toBe(true);
    expect(lighthouse?.mentions.total).toBe(2);
    expect(lighthouse?.mentions.beforeFirstVisit).toBe(2);
    const harbor = result.locations
      .find((row) => row.location === "THE HARBOR");
    expect(harbor?.mentions.total).toBe(1); // prelude "the harbor"
    expect(result.summary.untrackedMentionLocations).toBe(0);
    expect(result.summary.totalMentions).toBe(12);
  });
});

describe("similar names", () => {
  it("reports subset + shared head without merging", () => {
    expect(report().similarNames).toEqual([{
      locations: ["OLD LIGHTHOUSE", "LIGHTHOUSE"],
      keys: ["OLD LIGHTHOUSE", "LIGHTHOUSE"],
      reasons: ["subset", "shared-head"],
      editDistance: 3,
      sceneCounts: [1, 1],
    }]);
  });

  it("adds the edit-distance reason when the threshold allows", () => {
    const result = buildScreenplayLocationDepthReport(SCRIPT, {
      similarNameMaxEditDistance: 3,
    });
    expect(result.similarNames[0]?.reasons)
      .toEqual(["subset", "shared-head", "edit-distance"]);
    const clamped = buildScreenplayLocationDepthReport(SCRIPT, {
      similarNameMaxEditDistance: 99,
    });
    expect(clamped.similarNames[0]?.reasons)
      .toEqual(["subset", "shared-head", "edit-distance"]);
  });

  it("pairs spelling neighbours and shared owners", () => {
    const script: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "EXT. THE DOCKS - DAY" },
        { type: "action", text: "Crates." },
        { type: "scene_heading", text: "EXT. THE DOCK - DAY" },
        { type: "action", text: "Rope." },
        { type: "scene_heading", text: "INT. MARA'S HOUSE - DAY" },
        { type: "action", text: "Tea." },
        { type: "scene_heading", text: "INT. MARA'S CABIN - DAY" },
        { type: "action", text: "Wood." },
      ],
    };
    const result = buildScreenplayLocationDepthReport(script);
    const byPair = new Map(result.similarNames.map(
      (pair) => [pair.locations.join(" / "), pair.reasons]));
    expect(byPair.get("THE DOCKS / THE DOCK")).toEqual(["edit-distance"]);
    expect(byPair.get("MARA'S HOUSE / MARA'S CABIN"))
      .toEqual(["shared-owner"]);
  });
});

describe("name analysis", () => {
  it("classifies specificity shapes", () => {
    expect(classifyScreenplayLocationName("HOUSE").specificity)
      .toBe("generic");
    expect(classifyScreenplayLocationName("OLD HOUSE").specificity)
      .toBe("qualified-generic");
    expect(classifyScreenplayLocationName("NORTH PIER").specificity)
      .toBe("qualified-generic");
    expect(classifyScreenplayLocationName("ROOM 204").specificity)
      .toBe("numbered");
    expect(classifyScreenplayLocationName("FIFTH STREET").specificity)
      .toBe("numbered");
    expect(classifyScreenplayLocationName("HARBORLIGHT INN").specificity)
      .toBe("named");
    expect(classifyScreenplayLocationName("MARA'S HOUSE").specificity)
      .toBe("possessive");
    expect(classifyScreenplayLocationName("").specificity).toBe("unnamed");
    expect(classifyScreenplayLocationName("SOMEWHERE ELSE").headToken)
      .toBeNull();
  });

  it("reads owner, numbers, modifiers, directionals, and head noun", () => {
    const analysis = classifyScreenplayLocationName(
      "THE OLD NORTH LIGHTHOUSE");
    expect(analysis.article).toBe("THE");
    expect(analysis.modifiers).toEqual(["OLD"]);
    expect(analysis.directionals).toEqual(["NORTH"]);
    expect(analysis.headToken).toBe("LIGHTHOUSE");
    expect(analysis.headTypes).toEqual(["transit"]);
    expect(analysis.nameTokens).toEqual([]);
    const room = classifyScreenplayLocationName("ROOM 204");
    expect(room.numbers).toEqual(["204"]);
    expect(room.headToken).toBe("ROOM");
    expect(screenplayLocationPlaceTypes("CEDAR STREET"))
      .toEqual(["transit"]);
    expect(screenplayLocationPlaceTypes("HOSPITAL WARD"))
      .toEqual(["room", "medical"]);
  });

  it("normalises keys across article, case, and punctuation", () => {
    expect(normalizeScreenplayLocationKey("THE HARBOR")).toBe("HARBOR");
    expect(normalizeScreenplayLocationKey("Harbor.")).toBe("HARBOR");
    expect(normalizeScreenplayLocationKey("Mara’s House"))
      .toBe("MARAS HOUSE");
    expect(normalizeScreenplayLocationKey("HARBOR PIER"))
      .not.toBe(normalizeScreenplayLocationKey("HARBOR"));
  });

  it("counts sensory words per family, notes masked", () => {
    const counts = screenplayLocationSensoryCounts(
      "Rain on the wooden dock [[sunlight]] and silence.");
    expect(counts.weather).toBe(1);
    expect(counts.water).toBe(2); // rain + dock
    expect(counts.material).toBe(1);
    expect(counts.sound).toBe(1);
    expect(counts.light).toBe(0); // inside the note
  });
});

describe("observations and rendering", () => {
  it("states measured facts only", () => {
    expect(report().observations.map((row) => row.code)).toEqual([
      "unnamed-location-scenes",
      "single-use-locations",
      "name-variants",
      "similar-names",
      "mentioned-before-first-visit",
      "untracked-generic-names",
    ]);
  });

  it("renders a markdown sheet with caps and toggles", () => {
    const sheet = renderScreenplayLocationDepthReport(report());
    expect(sheet).toContain("# Location depth — the places as written");
    expect(sheet).toContain("Places: 7");
    expect(sheet).toContain("| MARA'S HOUSE | possessive | dwelling | 3 |");
    expect(sheet).toContain(
      "OLD LIGHTHOUSE / LIGHTHOUSE (subset, shared-head; edit distance 3)");
    expect(sheet).toContain("## Method");
    const capped = renderScreenplayLocationDepthReport(report(), {
      maxLocations: 2,
      includeObservations: false,
    });
    expect(capped).toContain("…and 5 more place(s).");
    expect(capped).not.toContain("## Observations");
    expect(sheet.toLowerCase()).not.toMatch(
      /\b(should|must|consider|improve|score|grade)\b/);
  });
});

describe("edge cases", () => {
  it("handles an empty script", () => {
    const result = buildScreenplayLocationDepthReport({
      titlePage: [], elements: [],
    });
    expect(result.summary.scenes).toBe(0);
    expect(result.summary.distinctLocations).toBe(0);
    expect(result.summary.dominantLocation).toBeNull();
    expect(result.summary.lastNewLocationScene).toBeNull();
    expect(result.locations).toEqual([]);
    expect(result.introductionCurve).toEqual([]);
    expect(result.observations.map((row) => row.code)).toEqual(["no-scenes"]);
    expect(renderScreenplayLocationDepthReport(result))
      .toContain("No named places in the script.");
  });

  it("handles prelude-only material with no scenes", () => {
    const result = buildScreenplayLocationDepthReport({
      titlePage: [],
      elements: [
        { type: "action", text: "Rain." },
        { type: "character", text: "MARA" },
        { type: "dialogue", text: "Soon." },
      ],
    });
    expect(result.summary.scenes).toBe(0);
    expect(result.summary.speakers).toBe(1);
    expect(result.summary.actionWords).toBe(0); // scene action only
  });

  it("reads consecutive stays, deep paths, EST and INT/EXT", () => {
    const script: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "EST. CEDAR VALLEY - DAY" },
        { type: "action", text: "Wide and green." },
        { type: "scene_heading", text: "INT./EXT. TRAIN - CARRIAGE - DAY" },
        { type: "action", text: "Rocking." },
        { type: "scene_heading", text: "INT. TRAIN - CARRIAGE - NIGHT" },
        { type: "action", text: "Still rocking." },
        { type: "scene_heading", text: "INT. HOUSE - UPPER - BEDROOM - NIGHT" },
        { type: "action", text: "Quiet." },
      ],
    };
    const result = buildScreenplayLocationDepthReport(script);
    const train = result.locations.find((row) => row.location === "TRAIN");
    expect(train?.sceneCount).toBe(2);
    expect(train?.consecutiveStays).toBe(1);
    expect(train?.returns).toBe(0);
    expect(train?.intExtScenes).toBe(1);
    expect(train?.interiorScenes).toBe(1);
    const valley = result.locations
      .find((row) => row.location === "CEDAR VALLEY");
    expect(valley?.establishingScenes).toBe(1);
    expect(valley?.analysis.placeTypes).toEqual(["natural"]);
    expect(result.summary.deepestPathDepth).toBe(3);
    expect(result.observations.map((row) => row.code))
      .toContain("deep-sublocation-path");
    const deep = result.visits[3];
    expect(deep.path).toBe("HOUSE - UPPER - BEDROOM");
    expect(deep.sublocation).toBe("UPPER - BEDROOM");
  });

  it("counts lyrics as spoken and scanned unless excluded", () => {
    const script: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. HARBORLIGHT INN - NIGHT" },
        { type: "character", text: "MARA" },
        { type: "lyrics", text: "Back to Cedar Street we go" },
        { type: "scene_heading", text: "EXT. CEDAR STREET - DAY" },
        { type: "action", text: "Leaves." },
      ],
    };
    const withLyrics = buildScreenplayLocationDepthReport(script);
    expect(withLyrics.visits[0].spokenWords).toBe(6);
    expect(withLyrics.visits[0].lyricsWords).toBe(6);
    const cedar = withLyrics.locations
      .find((row) => row.location === "CEDAR STREET");
    expect(cedar?.mentions.byChannel.lyrics).toBe(1);
    expect(cedar?.mentions.beforeFirstVisit).toBe(1);
    const without = buildScreenplayLocationDepthReport(script, {
      includeLyrics: false,
    });
    expect(without.visits[0].spokenWords).toBe(0);
    expect(without.locations
      .find((row) => row.location === "CEDAR STREET")
      ?.mentions.total).toBe(0);
  });

  it("works on a parsed Fountain script and does not mutate input", () => {
    const script = parseFountain([
      "INT. MARA'S HOUSE - KITCHEN - DAY",
      "",
      "Steam and silence.",
      "",
      "MARA",
      "Home.",
      "",
      "EXT. THE HARBOR - DUSK",
      "",
      "Fog over water.",
      "",
    ].join("\n"));
    const before = JSON.stringify(script);
    const result = buildScreenplayLocationDepthReport(script);
    expect(JSON.stringify(script)).toBe(before);
    expect(result.summary.scenes).toBe(2);
    expect(result.locations.map((row) => row.location))
      .toEqual(["MARA'S HOUSE", "THE HARBOR"]);
    expect(result.summary.sensoryTotal).toBeGreaterThan(0);
  });
});
