// Tests for src/screenplay/productionDepth.ts (wave 14 / lane 5):
// descriptive locations/cast breakdown — scene sheet, location and
// setting grouping, runs/transitions, day/night matrix, cast roster,
// cast-by-location, observations, and Markdown rendering. No schedule,
// cost, or judgement anywhere in the output.
import { describe, expect, it } from "vitest";
import { parseFountain } from "../src/screenplay/fountain";
import type { ScreenplayScript } from "../src/screenplay/fountain";
import {
  buildProductionBreakdown,
  renderProductionBreakdown,
} from "../src/screenplay/productionDepth";

// Hand-counted fixture: 8 scenes, locations HOUSE x4 / STREET x2 /
// ROOFTOP / CAFE, settings 6, cast MARA 20w / JON 16w / TOM 12w /
// ANA 4w (one empty cue), spoken 52, action 36.
const SCRIPT = `# Act One

INT. HOUSE - KITCHEN - DAY #1#

MARA pours coffee while TOM waits outside.

MARA
We leave at dawn.

JON
Then pack the maps tonight.

INT. HOUSE - BEDROOM - NIGHT #2#

Rain ticks the window.

MARA
I hear it too.

EXT. HOUSE - PORCH - NIGHT #3#

The porch light buzzes.

MARA
Stay close to me.

JON
I am right here.

TOM
Both of you, quiet.

EXT. STREET - DAY #4#

MARA crosses far ahead.

JON
There she goes again.

TOM
Let her lead us.

INT. HOUSE - KITCHEN - DAY #5#

Morning fills the kitchen.

MARA
Back where we started.

TOM
Coffee first, then answers.

ANA
(beat)

EXT. STREET - NIGHT #6#

TOM watches from the curb.

.ROOFTOP

Wind moves the antenna.

ANA
I can see everything.

INT. CAFE - LATER #8#

Cups steam between them.

MARA (V.O.)
We made it here.

JON (O.S.)
Barely, but yes.
`;

function breakdown() {
  return buildProductionBreakdown(parseFountain(SCRIPT));
}

describe("summary", () => {
  it("counts scenes, locations, settings, and cast", () => {
    const report = breakdown();
    expect(report.descriptiveOnly).toBe(true);
    expect(report.summary).toMatchObject({
      scenes: 8,
      locations: 4,
      settings: 6,
      unnamedLocationScenes: [],
      castMembers: 4,
      cues: 14,
      speeches: 13,
      spokenWords: 52,
      actionWords: 36,
      interiorScenes: 4,
      exteriorScenes: 3,
      intExtScenes: 0,
      establishingScenes: 0,
      noPrefixScenes: 1,
      dayScenes: 3,
      nightScenes: 3,
      unspecifiedDayNightScenes: 2,
      locationChanges: 5,
      sameLocationPairs: 2,
      unknownLocationPairs: 0,
      locationRuns: 6,
      singleUseLocations: 2,
      returningLocations: 2,
      averageCastPerScene: 1.75,
      medianCastPerScene: 2,
      maxCastPerScene: 3,
      scenesWithNoCuedCast: [6],
      largeCastScenes: [],
      largeCastThreshold: 5,
    });
    expect(report.summary.estimatedPages).toBeGreaterThan(0);
    expect(report.summary.scenePages).toBeGreaterThan(0);
    // HOUSE 4/8, STREET 2/8, ROOFTOP and CAFE 1/8 each.
    expect(report.summary.locationSceneConcentration).toBe(0.3438);
    expect(report.summary.locationPageConcentration).toBeGreaterThan(0);
    expect(report.summary.locationPageConcentration).toBeLessThanOrEqual(1);
    expect(report.summary.castConcentration).toBeGreaterThan(0);
    expect(report.prelude).toBeNull();
  });

  it("honours and clamps the large-cast threshold", () => {
    const script = parseFountain(SCRIPT);
    expect(buildProductionBreakdown(script, { largeCastThreshold: 3 })
      .summary.largeCastScenes).toEqual([3, 5]);
    const clampedLow = buildProductionBreakdown(script, {
      largeCastThreshold: 1,
    });
    expect(clampedLow.summary.largeCastThreshold).toBe(2);
    expect(clampedLow.summary.largeCastScenes).toEqual([1, 3, 4, 5, 8]);
    expect(buildProductionBreakdown(script, { largeCastThreshold: 999 })
      .summary.largeCastThreshold).toBe(50);
    expect(buildProductionBreakdown(script, {
      largeCastThreshold: Number.NaN,
    }).summary.largeCastThreshold).toBe(5);
  });
});

describe("scene sheet", () => {
  it("rows carry setting, time, cast, and mentions per scene", () => {
    const report = breakdown();
    expect(report.scenes).toHaveLength(8);
    const [first, , third, fourth, , sixth, seventh, eighth] = report.scenes;
    expect(first).toMatchObject({
      index: 1,
      number: "1",
      explicitNumber: "1",
      canonicalHeading: "INT. HOUSE - KITCHEN - DAY #1#",
      interiorExterior: "INT",
      location: "HOUSE",
      sublocation: "KITCHEN",
      setting: "INT. HOUSE - KITCHEN",
      timeOfDay: "DAY",
      dayNight: "DAY",
      actLabel: "Act One",
      castCount: 2,
      mentionedNotCued: [{ name: "TOM", mentions: 1 }],
      actionWords: 7,
      spokenWords: 9,
    });
    expect(first.cast).toEqual([
      { name: "MARA", cues: 1, speeches: 1, spokenWords: 4 },
      { name: "JON", cues: 1, speeches: 1, spokenWords: 5 },
    ]);
    expect(first.lengthLabel).toMatch(/pp\.$/);
    expect(third.cast.map((member) => member.name))
      .toEqual(["MARA", "JON", "TOM"]);
    expect(fourth.mentionedNotCued).toEqual([{ name: "MARA", mentions: 1 }]);
    expect(sixth).toMatchObject({
      cast: [],
      castCount: 0,
      spokenWords: 0,
      mentionedNotCued: [{ name: "TOM", mentions: 1 }],
    });
    // Forced heading: location read, no prefix, no time.
    expect(seventh).toMatchObject({
      interiorExterior: null,
      location: "ROOFTOP",
      setting: "ROOFTOP",
      timeOfDay: null,
      dayNight: null,
      explicitNumber: null,
      number: "7",
    });
    // Relative time carries no DAY/NIGHT reading.
    expect(eighth).toMatchObject({
      timeOfDay: "LATER",
      timeCategory: "relative",
      dayNight: null,
    });
    const pageEstimates = report.scenes.map((scene) => scene.pageEstimate);
    expect(pageEstimates).toEqual([...pageEstimates].sort((a, b) => a - b));
  });

  it("distributes cast sizes across scenes", () => {
    expect(breakdown().castSizeDistribution).toEqual([
      { castSize: 0, count: 1, share: 0.125 },
      { castSize: 1, count: 2, share: 0.25 },
      { castSize: 2, count: 3, share: 0.375 },
      { castSize: 3, count: 2, share: 0.25 },
    ]);
  });
});

describe("locations and settings", () => {
  it("groups sublocations under one location and ranks by use", () => {
    const report = breakdown();
    expect(report.locations.map((location) => location.location))
      .toEqual(["HOUSE", "STREET", "CAFE", "ROOFTOP"]);
    const house = report.locations[0];
    expect(house).toMatchObject({
      rank: 1,
      sceneCount: 4,
      sceneShare: 0.5,
      sceneIndexes: [1, 2, 3, 5],
      firstScene: 1,
      lastScene: 5,
      spanScenes: 5,
      absentWithinSpan: 1,
      gaps: [0, 0, 1],
      longestAbsenceScenes: 1,
      runCount: 2,
      longestRun: 3,
      returns: 1,
      interiorScenes: 3,
      exteriorScenes: 1,
      dayScenes: 2,
      nightScenes: 2,
      unspecifiedDayNightScenes: 0,
      settingCount: 3,
      castCount: 4,
      averageCastPerScene: 2.25,
      maxCastPerScene: 3,
      noCastScenes: [],
      singleCastScenes: [2],
      cues: 9,
      spokenWords: 33,
      actionWords: 19,
    });
    expect(house.estimatedPages).toBeGreaterThan(0);
    expect(house.pageShare).toBeGreaterThan(0.5);
    expect(house.sublocations.map((entry) => entry.sublocation).sort())
      .toEqual(["BEDROOM", "KITCHEN", "PORCH"]);
    expect(house.sublocations.find((entry) => entry.sublocation === "KITCHEN"))
      .toMatchObject({ sceneCount: 2, sceneIndexes: [1, 5] });
    expect(house.cast.map((member) => member.name))
      .toEqual(["MARA", "JON", "TOM", "ANA"]);
    expect(house.cast[0]).toMatchObject({
      scenes: [1, 2, 3, 5],
      cues: 4,
      spokenWords: 16,
    });
    expect(house.timesOfDay).toContainEqual(
      expect.objectContaining({ value: "DAY", count: 2 }));

    const street = report.locations[1];
    expect(street).toMatchObject({
      sceneIndexes: [4, 6],
      gaps: [1],
      returns: 1,
      exteriorScenes: 2,
      dayScenes: 1,
      nightScenes: 1,
      settingCount: 1,
      noCastScenes: [6],
      spokenWords: 8,
      actionWords: 9,
    });
    expect(street.sublocations).toEqual([
      expect.objectContaining({ sublocation: null, sceneCount: 2 }),
    ]);
  });

  it("splits settings by prefix and sublocation", () => {
    const report = breakdown();
    expect(report.settings).toHaveLength(6);
    const kitchen = report.settings.find(
      (setting) => setting.label === "INT. HOUSE - KITCHEN");
    expect(kitchen).toMatchObject({
      interiorExterior: "INT",
      location: "HOUSE",
      sublocation: "KITCHEN",
      sceneCount: 2,
      sceneIndexes: [1, 5],
      dayScenes: 2,
      nightScenes: 0,
      castCount: 4,
      spokenWords: 17,
      actionWords: 11,
    });
    const street = report.settings.find(
      (setting) => setting.label === "EXT. STREET");
    expect(street).toMatchObject({
      sublocation: null,
      sceneIndexes: [4, 6],
      dayScenes: 1,
      nightScenes: 1,
    });
    // The two most-used settings lead the ranking.
    expect(report.settings.slice(0, 2).map((setting) => setting.sceneCount))
      .toEqual([2, 2]);
  });

  it("records location runs and moves in script order", () => {
    const report = breakdown();
    expect(report.locationRuns.map((run) => [run.location, run.sceneIndexes]))
      .toEqual([
        ["HOUSE", [1, 2, 3]],
        ["STREET", [4]],
        ["HOUSE", [5]],
        ["STREET", [6]],
        ["ROOFTOP", [7]],
        ["CAFE", [8]],
      ]);
    expect(report.locationRuns[0]).toMatchObject({
      sceneCount: 3,
      dayScenes: 1,
      nightScenes: 2,
      cast: ["MARA", "JON", "TOM"],
    });
    expect(report.locationTransitions).toContainEqual({
      from: "HOUSE", to: "STREET", count: 2, landingScenes: [4, 6],
    });
    expect(report.locationTransitions).toContainEqual({
      from: "STREET", to: "HOUSE", count: 1, landingScenes: [5],
    });
    expect(report.locationTransitions).toHaveLength(4);
  });

  it("builds the INT/EXT by day/night matrix", () => {
    const matrix = breakdown().dayNightMatrix;
    const cell = (prefix: string, dayNight: string) => matrix.find(
      (entry) => entry.interiorExterior === prefix &&
        entry.dayNight === dayNight);
    expect(cell("INT", "DAY")).toMatchObject({
      sceneCount: 2, sceneIndexes: [1, 5], sceneShare: 0.25,
    });
    expect(cell("INT", "NIGHT")?.sceneIndexes).toEqual([2]);
    expect(cell("INT", "UNSPECIFIED")?.sceneIndexes).toEqual([8]);
    expect(cell("EXT", "DAY")?.sceneIndexes).toEqual([4]);
    expect(cell("EXT", "NIGHT")?.sceneIndexes).toEqual([3, 6]);
    expect(cell("NONE", "UNSPECIFIED")?.sceneIndexes).toEqual([7]);
    expect(cell("EST", "DAY")).toBeUndefined();
    expect(matrix.reduce((sum, entry) => sum + entry.sceneCount, 0)).toBe(8);
  });

  it("keeps qualifiers and INT/EXT / EST prefixes in the grouping", () => {
    const report = buildProductionBreakdown(parseFountain(
      "INT./EXT. CAR - MOVING - DAY - FLASHBACK\n\nWheels hum.\n\n" +
      "EST. HARBOR - DAWN\n\nGulls cry.\n\n" +
      "INT. CAR - PARKED - NIGHT\n\nSilence.\n",
    ));
    expect(report.summary).toMatchObject({
      locations: 2,
      settings: 3,
      intExtScenes: 1,
      establishingScenes: 1,
      interiorScenes: 1,
    });
    const car = report.locations.find((location) => location.location === "CAR");
    expect(car).toMatchObject({
      sceneIndexes: [1, 3],
      intExtScenes: 1,
      interiorScenes: 1,
      settingCount: 2,
    });
    expect(car?.qualifiers).toContainEqual(
      expect.objectContaining({ value: "FLASHBACK", count: 1 }));
    expect(report.scenes[0].qualifiers).toEqual(["FLASHBACK"]);
    // DAWN is twilight with a DAY production reading (depth rule).
    expect(report.scenes[1]).toMatchObject({
      interiorExterior: "EST",
      timeCategory: "twilight",
      dayNight: "DAY",
    });
  });
});

describe("cast", () => {
  it("ranks members and tracks scenes, gaps, and solo scenes", () => {
    const report = breakdown();
    expect(report.cast.map((member) => member.name))
      .toEqual(["MARA", "JON", "TOM", "ANA"]);
    const mara = report.cast[0];
    expect(mara).toMatchObject({
      rank: 1,
      cues: 5,
      speeches: 5,
      emptyCues: 0,
      spokenWords: 20,
      shareOfSpokenWords: 0.3846,
      voiceOverCues: 1,
      offScreenCues: 0,
      sceneCues: 5,
      preludeCues: 0,
      scenes: [1, 2, 3, 5, 8],
      sceneCount: 5,
      sceneShare: 0.625,
      firstScene: 1,
      lastScene: 8,
      spanScenes: 8,
      absentWithinSpan: 3,
      gaps: [0, 0, 1, 2],
      longestAbsenceScenes: 2,
      runCount: 3,
      longestRun: 3,
      soloScenes: [2],
      locationCount: 2,
      settingCount: 4,
      interiorScenes: 4,
      exteriorScenes: 1,
      dayScenes: 2,
      nightScenes: 2,
      unspecifiedDayNightScenes: 1,
      actionMentions: 2,
      scenesMentionedInAction: [1, 4],
      mentionedNotCuedScenes: [4],
      partnerCount: 3,
    });
    expect(mara.locations).toEqual([
      {
        location: "HOUSE", scenes: [1, 2, 3, 5], sceneCount: 4,
        cues: 4, spokenWords: 16,
      },
      {
        location: "CAFE", scenes: [8], sceneCount: 1,
        cues: 1, spokenWords: 4,
      },
    ]);
    expect(mara.partners).toEqual([
      { name: "JON", sharedScenes: 3 },
      { name: "TOM", sharedScenes: 2 },
      { name: "ANA", sharedScenes: 1 },
    ]);

    const ana = report.cast[3];
    expect(ana).toMatchObject({
      cues: 2,
      speeches: 1,
      emptyCues: 1,
      spokenWords: 4,
      scenes: [5, 7],
      gaps: [1],
      soloScenes: [7],
      noPrefixScenes: 1,
      unspecifiedDayNightScenes: 1,
      locationCount: 2,
    });
    const tom = report.cast[2];
    expect(tom).toMatchObject({
      scenes: [3, 4, 5],
      actionMentions: 2,
      scenesMentionedInAction: [1, 6],
      mentionedNotCuedScenes: [1, 6],
    });
    expect(report.cast[1]).toMatchObject({
      name: "JON",
      offScreenCues: 1,
      scenes: [1, 3, 4, 8],
      locationCount: 3,
    });
  });

  it("crosses cast with locations and pairs shared scenes", () => {
    const report = breakdown();
    expect(report.castByLocation).toContainEqual({
      cast: "MARA", location: "HOUSE", scenes: [1, 2, 3, 5],
      sceneCount: 4, cues: 4, spokenWords: 16,
    });
    expect(report.castByLocation).toContainEqual({
      cast: "TOM", location: "STREET", scenes: [4],
      sceneCount: 1, cues: 1, spokenWords: 4,
    });
    // MARA is never cued on the STREET, only named there.
    expect(report.castByLocation.some(
      (cell) => cell.cast === "MARA" && cell.location === "STREET")).toBe(false);
    expect(report.castPairs[0]).toEqual({
      characters: ["JON", "MARA"],
      scenes: [1, 3, 8],
      count: 3,
      sharedLocations: ["HOUSE", "CAFE"],
    });
    expect(report.castPairs).toContainEqual({
      characters: ["MARA", "TOM"],
      scenes: [3, 5],
      count: 2,
      sharedLocations: ["HOUSE"],
    });
    expect(report.castPairs).toHaveLength(5);
  });

  it("groups cast case-insensitively and locations by uppercase", () => {
    const report = buildProductionBreakdown(parseFountain(
      "int. house - day\n\n@Mara\nHello there friend.\n\n" +
      "INT. HOUSE - NIGHT\n\nMARA\nBack again now.\n",
    ));
    expect(report.summary).toMatchObject({ locations: 1, castMembers: 1 });
    expect(report.locations[0]).toMatchObject({
      location: "HOUSE",
      sceneIndexes: [1, 2],
      dayScenes: 1,
      nightScenes: 1,
    });
    expect(report.cast[0]).toMatchObject({
      name: "Mara",
      cues: 2,
      scenes: [1, 2],
      spokenWords: 6,
    });
  });
});

describe("observations", () => {
  it("states measured facts with evidence, nothing prescriptive", () => {
    const report = breakdown();
    const byCode = new Map(report.observations.map((o) => [o.code, o]));
    expect(byCode.get("missing-scene-prefix")?.sceneIndexes).toEqual([7]);
    expect(byCode.get("unspecified-day-night")?.sceneIndexes).toEqual([7, 8]);
    expect(byCode.get("single-use-locations")?.locations)
      .toEqual(["CAFE", "ROOFTOP"]);
    expect(byCode.get("returning-locations")?.locations)
      .toEqual(["HOUSE", "STREET"]);
    expect(byCode.get("scenes-with-no-cued-cast")?.sceneIndexes).toEqual([6]);
    expect(byCode.get("mentioned-not-cued")?.characters)
      .toEqual(["MARA", "TOM"]);
    expect(byCode.get("mentioned-not-cued")?.sceneIndexes).toEqual([1, 4, 6]);
    expect(byCode.get("empty-cues")?.characters).toEqual(["ANA"]);
    expect(byCode.get("voice-over-or-off-screen")?.characters)
      .toEqual(["MARA", "JON"]);
    expect(byCode.has("large-cast-scenes")).toBe(false);
    expect(byCode.has("single-scene-cast")).toBe(false);
    for (const observation of report.observations) {
      expect(observation.message).not.toMatch(
        /should|recommend|consider|expensive|difficult/i);
    }
  });
});

describe("edge cases", () => {
  it("handles an empty script without inventing material", () => {
    const report = buildProductionBreakdown(parseFountain(""));
    expect(report.summary).toMatchObject({
      scenes: 0,
      locations: 0,
      settings: 0,
      castMembers: 0,
      estimatedPages: 0,
      averageCastPerScene: null,
      medianCastPerScene: null,
      maxCastPerScene: 0,
      locationSceneConcentration: 0,
    });
    expect(report.scenes).toEqual([]);
    expect(report.locations).toEqual([]);
    expect(report.cast).toEqual([]);
    expect(report.dayNightMatrix).toEqual([]);
    expect(report.prelude).toBeNull();
    expect(report.observations.map((o) => o.code))
      .toEqual(expect.arrayContaining(["no-scenes", "no-cued-cast"]));
    expect(renderProductionBreakdown(report))
      .toContain("No named locations in the script.");
  });

  it("separates prelude speakers from scene cast", () => {
    const report = buildProductionBreakdown(parseFountain(
      "FADE IN:\n\nNARRATOR (V.O.)\nIt began long ago.\n\n" +
      "INT. ROOM - DAY\n\nNARRATOR\nHere we are.\n\nMARA\nAt last.\n",
    ));
    expect(report.prelude).toMatchObject({
      speakers: ["NARRATOR"],
      cues: 1,
      spokenWords: 4,
    });
    const narrator = report.cast.find((member) => member.name === "NARRATOR");
    expect(narrator).toMatchObject({
      cues: 2,
      spokenWords: 7,
      sceneCues: 1,
      preludeCues: 1,
      sceneSpokenWords: 3,
      preludeSpokenWords: 4,
      scenes: [1],
    });
    expect(report.observations.map((o) => o.code))
      .toContain("prelude-speakers");
  });

  it("keeps unnamed-location scenes outside the grouping", () => {
    const script: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT." },
        { type: "action", text: "A bare stage." },
        { type: "dialogue", text: "Words with no cue." },
        { type: "scene_heading", text: "INT. ROOM - DAY" },
        { type: "character", text: "MARA" },
        { type: "dialogue", text: "Hello room." },
        { type: "scene_heading", text: "EXT." },
        { type: "action", text: "Open sky." },
      ],
    };
    const report = buildProductionBreakdown(script);
    expect(report.summary.unnamedLocationScenes).toEqual([1, 3]);
    expect(report.summary.locations).toBe(1);
    expect(report.summary.unknownLocationPairs).toBe(2);
    expect(report.summary.locationChanges).toBe(0);
    expect(report.scenes[0]).toMatchObject({
      location: null,
      setting: null,
      cast: [],
      spokenWords: 4,
    });
    expect(report.locationRuns.map((run) => run.location)).toEqual(["ROOM"]);
    expect(report.observations.map((o) => o.code))
      .toContain("unnamed-location-scenes");
  });

  it("is deterministic, pure, and passes pagination options through", () => {
    const script = parseFountain(SCRIPT);
    const snapshot = JSON.stringify(script);
    const first = buildProductionBreakdown(script);
    const second = buildProductionBreakdown(script);
    expect(first).toEqual(second);
    expect(JSON.stringify(script)).toBe(snapshot);
    const dense = buildProductionBreakdown(script, { linesPerPage: 80 });
    const sparse = buildProductionBreakdown(script, { linesPerPage: 20 });
    expect(dense.summary.estimatedPages)
      .toBeLessThanOrEqual(sparse.summary.estimatedPages);
    expect(dense.method.join(" ")).toContain("80 lines/page");
  });
});

describe("renderProductionBreakdown", () => {
  it("renders a Markdown sheet with locations, cast, and scene rows", () => {
    const sheet = renderProductionBreakdown(breakdown());
    expect(sheet).toContain("# Production breakdown — locations and cast");
    expect(sheet).toContain("Scenes: 8 · Locations: 4 · Settings: 6 · Cast: 4");
    expect(sheet).toContain("| 1 | HOUSE | 4 (50%) |");
    expect(sheet).toContain("| 1 | MARA | 5 | 20 | 38% | 5 | 2 | 1–8 |");
    expect(sheet).toContain(
      "| 1 | INT. HOUSE - KITCHEN | DAY |");
    expect(sheet).toContain("(named in action: TOM)");
    expect(sheet).toContain("Most-used settings:");
    expect(sheet).toContain("INT/DAY ×2");
    expect(sheet).toContain("## Observations");
    expect(sheet).toContain("## Method");
    expect(sheet).not.toMatch(/recommend|should|verdict|grade:/i);
  });

  it("honours render caps and section switches", () => {
    const report = breakdown();
    const capped = renderProductionBreakdown(report, {
      maxLocations: 2,
      maxCast: 1,
      maxScenes: 3,
    });
    expect(capped).toContain("…and 2 more location(s).");
    expect(capped).toContain("…and 3 more cast member(s).");
    expect(capped).toContain("…and 5 more scene(s).");
    const bare = renderProductionBreakdown(report, {
      includeSceneSheet: false,
      includeObservations: false,
    });
    expect(bare).not.toContain("## Scene sheet");
    expect(bare).not.toContain("## Observations");
    expect(bare).toContain("## Locations");
    expect(bare).toContain("## Cast");
  });
});
