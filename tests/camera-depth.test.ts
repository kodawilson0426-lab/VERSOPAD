// Tests for src/screenplay/cameraDepth.ts (wave 26 / lane 5):
// declared camera moves and shots in action / transition /
// centred elements, shot-scale and angle wording, movement
// verbs, frequency and placement, and scene coverage.
// Descriptive only: no score, grade, or advice anywhere in output.
import { describe, expect, it } from "vitest";
import { parseFountain } from "../src/screenplay/fountain";
import type { ScreenplayScript } from "../src/screenplay/fountain";
import {
  SCREENPLAY_CAMERA_ANGLES,
  SCREENPLAY_CAMERA_CATEGORIES,
  SCREENPLAY_CAMERA_CATEGORY_DEFS,
  SCREENPLAY_CAMERA_MOVEMENT_VERBS,
  SCREENPLAY_CAMERA_PHRASES,
  SCREENPLAY_CAMERA_SCALES,
  buildScreenplayCameraDepthReport,
  classifyScreenplayCameraText,
  extractScreenplayCameraDirections,
  extractScreenplayCameraSceneCoverage,
  renderScreenplayCameraDepthReport,
  screenplayCameraExcerpt,
} from "../src/screenplay/cameraDepth";

// Hand-counted fixture: 22 elements, 4 scenes (3 with camera
// language, 1 without), 12 mentions in 9 categories — 8 declared,
// 4 prose; 9 in action, 2 in transitions, 1 centred. Dialogue
// camera words ("PAN LEFT" spoken) are never scanned.
const SCRIPT: ScreenplayScript = {
  titlePage: [{ key: "Title", value: "Harbor Light" }],
  elements: [
    { type: "section", text: "Act One", depth: 1 }, // 0
    { type: "centered", text: "AERIAL SHOT - THE HARBOR AT DAWN" }, // 1
    { type: "scene_heading", text: "INT. LIGHTHOUSE - NIGHT",
      sceneNumber: "1" }, // 2
    { type: "action",
      text: "WIDE SHOT of the lamp room. MARA climbs the stairs." }, // 3
    { type: "action",
      text: "The camera drifts slowly toward the lamp." }, // 4
    { type: "character", text: "MARA" }, // 5
    { type: "dialogue",
      text: "PAN LEFT and keep the light burning." }, // 6 spoken, unscanned
    { type: "action",
      text: "CLOSE ON MARA'S HANDS as she turns the key. " +
        "INSERT - THE KEY." }, // 7
    { type: "transition", text: "WHIP PAN TO:" }, // 8
    { type: "scene_heading", text: "EXT. HARBOR - DAWN" }, // 9
    { type: "action",
      text: "An aerial tracking shot follows the boat across " +
        "black water." }, // 10
    { type: "action",
      text: "MARA'S POV: the dock below. We push in on the rope." }, // 11
    { type: "character", text: "JON" }, // 12
    { type: "dialogue", text: "Cast off." }, // 13
    { type: "scene_heading", text: "INT. LIGHTHOUSE - DAY" }, // 14
    { type: "action",
      text: "Young MARA winds the clock and hums." }, // 15
    { type: "character", text: "MARA" }, // 16
    { type: "dialogue", text: "It still ticks." }, // 17
    { type: "scene_heading", text: "EXT. HARBOR - DAY" }, // 18
    { type: "action",
      text: "The camera pans left. A medium close-up of PRIYA " +
        "at the wheel." }, // 19
    { type: "transition", text: "CUT TO: ECU" }, // 20
    { type: "centered", text: "THE END" }, // 21
  ],
};

function report() {
  return buildScreenplayCameraDepthReport(SCRIPT);
}

describe("summary and placement", () => {
  it("counts mentions, form, element types, and coverage", () => {
    const result = report();
    expect(result.descriptiveOnly).toBe(true);
    expect(result.summary).toMatchObject({
      elements: 22,
      scenes: 4,
      scannedElements: 11,
      actionWords: 70,
      mentions: 12,
      distinctCategories: 9,
      distinctScales: 4,
      distinctAngles: 1,
      distinctVerbs: 3,
      distinctSubjects: 8,
      declared: 8,
      prose: 4,
      inAction: 9,
      inTransitions: 2,
      inCentered: 1,
      genericMentions: 0,
      scaleNamed: 4,
      angleNamed: 2,
      verbNamed: 3,
      directionNamed: 3,
      modifierCarrying: 2,
      subjectNamed: 8,
      prelude: 1,
      sceneOpening: 4,
      withinScenes: 5,
      sceneClosing: 2,
      noScenes: 0,
      scenesWithCamera: 3,
      scenesWithoutCamera: 1,
      sceneCoverage: 0.75,
      longestUncoveredRun: 1,
      mentionsPerScene: 3,
      multiMentionElements: 3,
      largestElementMentionCount: 2,
      firstMention: "AERIAL SHOT",
      firstMentionCategory: "aerial",
      firstMentionElement: 1,
      lastMention: "ECU",
      lastMentionCategory: "shot-scale",
      lastMentionElement: 20,
      leadingElements: 1,
      trailingElements: 1,
      meanGapElements: 1,
      medianGapElements: 0,
      longestGapElements: 7,
    });
  });

  it("places mentions by scene and scene position", () => {
    const mentions = report().mentions;
    expect(mentions.map((m) => [m.elementIndex, m.category,
      m.placement, m.sceneIndex])).toEqual([
      [1, "aerial", "prelude", null],
      [3, "shot-scale", "scene-opening", 1],
      [4, "camera-move", "within-scene", 1],
      [7, "close-on", "within-scene", 1],
      [7, "insert", "within-scene", 1],
      [8, "pan", "scene-closing", 1],
      [10, "tracking", "scene-opening", 2],
      [11, "pov", "within-scene", 2],
      [11, "push-pull", "within-scene", 2],
      [19, "pan", "scene-opening", 4],
      [19, "shot-scale", "scene-opening", 4],
      [20, "shot-scale", "scene-closing", 4],
    ]);
    const closing = mentions.find((m) => m.elementIndex === 8);
    expect(closing?.isLastPrintingInScene).toBe(true);
    expect(closing?.sceneHeading).toBe("INT. LIGHTHOUSE - NIGHT");
    expect(mentions[0].elementsSincePrevious).toBeNull();
    expect(mentions[1].elementsSincePrevious).toBe(1);
    expect(mentions[4].elementsSincePrevious).toBe(0);
    expect(mentions[4].mentionsInElement).toBe(2);
    expect(mentions[4].indexInElement).toBe(1);
  });

  it("reads scale, angle, verb, direction, modifiers, subject", () => {
    const mentions = report().mentions;
    const byEvidence = new Map(mentions.map((m) => [m.evidence, m]));
    expect(byEvidence.get("AERIAL SHOT")).toMatchObject({
      angle: "aerial", scale: null, subject: "THE HARBOR AT DAWN",
      casing: "uppercase", form: "declared",
    });
    expect(byEvidence.get("WIDE SHOT")).toMatchObject({
      scale: "wide", subject: "the lamp room",
    });
    expect(byEvidence.get("camera drifts")).toMatchObject({
      verb: "drift", modifiers: ["slowly"], subject: "the lamp",
      casing: "lowercase", form: "prose",
    });
    expect(byEvidence.get("CLOSE ON")).toMatchObject({
      scale: "close-up", subject: "MARA'S HANDS",
    });
    expect(byEvidence.get("INSERT")).toMatchObject({
      subject: "THE KEY",
    });
    expect(byEvidence.get("WHIP PAN")).toMatchObject({
      modifiers: ["whip"], verb: null, subject: null,
    });
    expect(byEvidence.get("aerial tracking shot")).toMatchObject({
      category: "tracking", angle: "aerial", verb: null,
      form: "prose",
    });
    expect(byEvidence.get("POV")).toMatchObject({ subject: "MARA" });
    expect(byEvidence.get("We push in")).toMatchObject({
      verb: "push", direction: "in", subject: "the rope",
    });
    expect(byEvidence.get("camera pans")).toMatchObject({
      verb: "pan", direction: "left", form: "prose",
    });
    expect(byEvidence.get("medium close-up")).toMatchObject({
      scale: "medium-close-up", subject: "PRIYA at the wheel",
    });
    expect(byEvidence.get("ECU")).toMatchObject({
      scale: "extreme-close-up", form: "declared",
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
      heading: "INT. LIGHTHOUSE - NIGHT",
      mentions: 5,
      hasCameraDirection: true,
      declared: 4,
      prose: 1,
      categories: ["shot-scale", "camera-move", "close-on",
        "insert", "pan"],
      scales: ["wide", "close-up"],
      angles: [],
      verbs: ["drift"],
      actionWords: 29,
      firstMentionElement: 3,
      lastMentionElement: 8,
      opensWithCamera: true,
      closesWithCamera: true,
      elementIndexes: [3, 4, 7, 8],
    });
    expect(coverage[1]).toMatchObject({
      mentions: 3,
      declared: 2,
      prose: 1,
      categories: ["tracking", "pov", "push-pull"],
      angles: ["aerial"],
      subjects: ["MARA", "the rope"],
      opensWithCamera: true,
      closesWithCamera: false,
    });
    expect(coverage[2]).toMatchObject({
      mentions: 0,
      hasCameraDirection: false,
      categories: [],
      firstMentionElement: null,
      opensWithCamera: false,
      closesWithCamera: false,
    });
    expect(coverage[3]).toMatchObject({
      mentions: 3,
      declared: 1,
      prose: 2,
      scales: ["medium-close-up", "extreme-close-up"],
      opensWithCamera: true,
      closesWithCamera: true,
    });
  });

  it("extract helpers agree with the report", () => {
    expect(extractScreenplayCameraDirections(SCRIPT))
      .toEqual(report().mentions);
    expect(extractScreenplayCameraSceneCoverage(SCRIPT))
      .toEqual(report().sceneCoverage);
  });
});

describe("rows, gaps, and thirds", () => {
  it("tallies categories with declared/prose and scene spread", () => {
    const rows = report().categoryRows;
    expect(rows.map((row) => row.category))
      .toEqual([...SCREENPLAY_CAMERA_CATEGORIES]);
    const pan = rows.find((row) => row.category === "pan");
    expect(pan).toMatchObject({
      count: 2, declared: 1, prose: 1, scenes: 2,
      firstElementIndex: 8, lastElementIndex: 19,
    });
    const scale = rows.find((row) => row.category === "shot-scale");
    expect(scale?.count).toBe(3);
    expect(scale?.shareOfMentions).toBe(0.25);
    expect(rows.find((row) => row.category === "tilt")?.count).toBe(0);
  });

  it("tallies scale, angle, verb, direction, and modifier wording", () => {
    const result = report();
    const scaleCount = (value: string) =>
      result.scaleRows.find((row) => row.value === value)?.count;
    expect(result.scaleRows.map((row) => row.value))
      .toEqual([...SCREENPLAY_CAMERA_SCALES]);
    expect(scaleCount("wide")).toBe(1);
    expect(scaleCount("close-up")).toBe(1);
    expect(scaleCount("medium-close-up")).toBe(1);
    expect(scaleCount("extreme-close-up")).toBe(1);
    expect(result.angleRows.map((row) => row.value))
      .toEqual([...SCREENPLAY_CAMERA_ANGLES]);
    expect(result.angleRows.find((row) => row.value === "aerial"))
      .toMatchObject({ count: 2, share: 1 });
    expect(result.verbRows.map((row) => row.value).sort())
      .toEqual(["drift", "pan", "push"]);
    expect(result.directionRows.map((row) => row.value).sort())
      .toEqual(["in", "left", "toward"]);
    expect(result.modifierRows.map((row) => row.value).sort())
      .toEqual(["slowly", "whip"]);
    expect(result.formRows).toEqual([
      { value: "declared", count: 8, share: 0.6667 },
      { value: "prose", count: 4, share: 0.3333 },
    ]);
    expect(result.elementTypeRows.map((row) => row.count))
      .toEqual([9, 2, 1]);
  });

  it("groups subjects case-insensitively, first form displayed", () => {
    const rows = report().subjectRows;
    expect(rows).toHaveLength(8);
    expect(rows.every((row) => row.count === 1)).toBe(true);
    const script: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. ROOM - DAY" },
        { type: "action", text: "CLOSE ON MARA. Later, close on Mara." },
      ],
    };
    const grouped = buildScreenplayCameraDepthReport(script).subjectRows;
    expect(grouped).toHaveLength(1);
    expect(grouped[0]).toMatchObject({
      subject: "MARA", key: "MARA", count: 2, shareOfSubjects: 1,
      categories: ["close-on"],
    });
  });

  it("measures gaps and thirds", () => {
    const result = report();
    expect(result.gaps).toHaveLength(11);
    expect(result.gaps.map((gap) => gap.elementsBetween))
      .toEqual([1, 0, 2, 0, 0, 1, 0, 0, 7, 0, 0]);
    const longGap = result.gaps.find(
      (gap) => gap.elementsBetween === 7);
    expect(longGap).toMatchObject({
      fromElementIndex: 11, toElementIndex: 19, scenesCrossed: 2,
    });
    expect(result.thirds.map((third) => third.mentions))
      .toEqual([5, 4, 3]);
    expect(result.thirds.map((third) => third.scenesStarting))
      .toEqual([1, 2, 1]);
    expect(result.thirds.map((third) => third.scenesWithCamera))
      .toEqual([1, 1, 1]);
  });

  it("raises neutral observations only", () => {
    const codes = report().observations.map((o) => o.code);
    expect(codes).toContain("scale-wording");
    expect(codes).toContain("angle-wording");
    expect(codes).toContain("subjects-named");
    expect(codes).toContain("multi-mention-elements");
    expect(codes).toContain("opening-camera");
    expect(codes).toContain("closing-camera");
    expect(codes).not.toContain("all-scenes-covered");
    expect(codes).not.toContain("long-uncovered-run");
    const text = report().observations.map((o) => o.message).join(" ");
    expect(text).not.toMatch(/\bshould\b|\bconsider\b|\bscore\b/i);
  });
});

describe("classifyScreenplayCameraText", () => {
  it("reads declared moves with direction and subject", () => {
    const [pan] = classifyScreenplayCameraText(
      "PAN LEFT TO MARA at the window.");
    expect(pan).toMatchObject({
      category: "pan", evidence: "PAN LEFT", direction: "left",
      subject: "MARA at the window", form: "declared",
      startsElement: true,
    });
    const [tilt] = classifyScreenplayCameraText(
      "TILT UP to the tower.");
    expect(tilt).toMatchObject({
      category: "tilt", direction: "up", subject: "the tower",
    });
    const [dolly] = classifyScreenplayCameraText(
      "A slow dolly in to a medium close-up.");
    expect(dolly).toMatchObject({
      category: "dolly", direction: "in", modifiers: ["slow"],
    });
  });

  it("longest phrase wins: scales and combos count once", () => {
    const matches = classifyScreenplayCameraText(
      "An extreme close-up, then a medium close-up, then a close-up.");
    expect(matches.map((m) => m.scale)).toEqual([
      "extreme-close-up", "medium-close-up", "close-up",
    ]);
    const combo = classifyScreenplayCameraText(
      "A handheld tracking shot through the market.");
    expect(combo).toHaveLength(1);
    expect(combo[0]).toMatchObject({
      category: "tracking", modifiers: ["handheld"],
    });
    const dutch = classifyScreenplayCameraText(
      "DUTCH TILT. The room leans.");
    expect(dutch).toHaveLength(1);
    expect(dutch[0]).toMatchObject({ category: "angle", angle: "dutch" });
  });

  it("reads angle, framing, and shot-type wording", () => {
    const matches = classifyScreenplayCameraText(
      "HIGH ANGLE on the yard. A two-shot, then over-the-shoulder " +
        "on JON. ESTABLISHING SHOT of the town.");
    expect(matches.map((m) => [m.category, m.angle, m.scale])).toEqual([
      ["angle", "high", null],
      ["shot-scale", null, "two-shot"],
      ["shot-scale", null, "over-the-shoulder"],
      ["shot-type", null, null],
    ]);
    expect(matches[0].subject).toBe("the yard");
    expect(matches[2].subject).toBe("JON");
  });

  it("reads movement verbs with camera and we subjects", () => {
    const matches = classifyScreenplayCameraText(
      "The camera slowly pans left. We rise over the roof. " +
        "The camera circles her, then settles.");
    expect(matches.map((m) => [m.category, m.verb])).toEqual([
      ["pan", "pan"],
      ["camera-move", "rise"],
      ["orbit", "circle"],
    ]);
    expect(matches[0]).toMatchObject({
      direction: "left", modifiers: ["slowly"], form: "prose",
    });
    const pull = classifyScreenplayCameraText(
      "PULL BACK TO WIDE as the door closes.");
    expect(pull[0]).toMatchObject({
      category: "push-pull", direction: "back", subject: "WIDE",
    });
  });

  it("reads support, stillness, focus, and zoom wording", () => {
    const matches = classifyScreenplayCameraText(
      "STEADICAM through the hall. LOCKED-OFF on the door. " +
        "RACK FOCUS to the bell. Crash zoom on the tower.");
    expect(matches.map((m) => m.category)).toEqual([
      "steadicam", "static", "focus", "zoom",
    ]);
    expect(matches[3].modifiers).toContain("crash");
    expect(matches[3].direction).toBeNull();
    const zoom = classifyScreenplayCameraText("ZOOM IN on the bell.");
    expect(zoom[0]).toMatchObject({
      category: "zoom", direction: "in", subject: "the bell",
    });
  });

  it("fences ambiguous bare words", () => {
    expect(classifyScreenplayCameraText(
      "She puts the pan on the stove and tilts her head."))
      .toEqual([]);
    expect(classifyScreenplayCameraText(
      "Insert the key and turn it.")).toEqual([]);
    expect(classifyScreenplayCameraText(
      "He takes a shot of whiskey. Ms. Wilson enters."))
      .toEqual([]);
    expect(classifyScreenplayCameraText(
      "They push in through the crowd and pull back the curtain."))
      .toEqual([]);
    const declared = classifyScreenplayCameraText(
      "PUSH IN ON the photograph.");
    expect(declared).toHaveLength(1);
    expect(declared[0].category).toBe("push-pull");
    const abbrev = classifyScreenplayCameraText(
      "MS of MARA, then CU on the letter.");
    expect(abbrev.map((m) => m.scale)).toEqual(["medium", "close-up"]);
  });

  it("counts bare camera references apart, and can omit them", () => {
    const text = "We see the empty room. She looks into camera.";
    const matches = classifyScreenplayCameraText(text);
    expect(matches.map((m) => m.category))
      .toEqual(["camera-mention", "camera-mention"]);
    expect(classifyScreenplayCameraText(text,
      { includeGenericCameraMentions: false })).toEqual([]);
    // A named move absorbs the bare reference inside it.
    const move = classifyScreenplayCameraText(
      "The camera drifts toward the door.");
    expect(move).toHaveLength(1);
    expect(move[0].category).toBe("camera-move");
  });

  it("masks notes and emphasis, spans index the original", () => {
    const text = "Mara waits [[PAN LEFT here]]. **CLOSE ON** her face.";
    const matches = classifyScreenplayCameraText(text);
    expect(matches).toHaveLength(1);
    expect(matches[0].evidence).toBe("CLOSE ON");
    expect(text.slice(matches[0].start, matches[0].end))
      .toBe("CLOSE ON");
    expect(matches[0].subject).toBe("her face");
  });

  it("transition and centred text is declared by placement", () => {
    const [match] = classifyScreenplayCameraText("whip pan to:",
      { elementType: "transition" });
    expect(match).toMatchObject({
      category: "pan", form: "declared", casing: "lowercase",
      modifiers: ["whip"],
    });
  });
});

describe("report edge cases", () => {
  it("empty script", () => {
    const result = buildScreenplayCameraDepthReport(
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

  it("no camera language, and no scenes", () => {
    const quiet: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. ROOM - DAY" },
        { type: "action", text: "Mara reads a letter in silence." },
      ],
    };
    const quietReport = buildScreenplayCameraDepthReport(quiet);
    expect(quietReport.summary.mentions).toBe(0);
    expect(quietReport.summary.scenesWithoutCamera).toBe(1);
    expect(quietReport.observations.map((o) => o.code))
      .toContain("no-camera-language");

    const headless: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "action", text: "CLOSE ON the letter." },
        { type: "note", text: "PAN LEFT in a note" },
        { type: "boneyard", text: "INSERT - THE KEY" },
      ],
    };
    const headlessReport = buildScreenplayCameraDepthReport(headless);
    expect(headlessReport.summary.mentions).toBe(1);
    expect(headlessReport.summary.noScenes).toBe(1);
    expect(headlessReport.mentions[0].placement).toBe("no-scenes");
    expect(headlessReport.observations.map((o) => o.code))
      .toContain("no-scenes");
  });

  it("long uncovered run observation honours the threshold", () => {
    const elements: ScreenplayScript["elements"] = [
      { type: "scene_heading", text: "INT. A - DAY" },
      { type: "action", text: "CLOSE ON the letter." },
    ];
    for (const name of ["B", "C", "D", "E"]) {
      elements.push(
        { type: "scene_heading", text: `INT. ${name} - DAY` },
        { type: "action", text: "Silence in the room." });
    }
    const script: ScreenplayScript = { titlePage: [], elements };
    const result = buildScreenplayCameraDepthReport(script);
    expect(result.summary.longestUncoveredRun).toBe(4);
    expect(result.summary.sceneCoverage).toBe(0.2);
    expect(result.observations.map((o) => o.code))
      .toContain("long-uncovered-run");
    const raised = buildScreenplayCameraDepthReport(script,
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
          text: "We see the room. CLOSE ON the letter." },
      ],
    };
    const withGeneric = buildScreenplayCameraDepthReport(script);
    expect(withGeneric.summary.mentions).toBe(2);
    expect(withGeneric.summary.genericMentions).toBe(1);
    const without = buildScreenplayCameraDepthReport(script,
      { includeGenericCameraMentions: false });
    expect(without.summary.mentions).toBe(1);
    expect(without.summary.genericMentions).toBe(0);
    expect(without.method.join(" ")).toContain("not counted");
  });

  it("does not mutate the input script", () => {
    const before = JSON.stringify(SCRIPT);
    buildScreenplayCameraDepthReport(SCRIPT);
    expect(JSON.stringify(SCRIPT)).toBe(before);
  });

  it("reads a parsed Fountain script end to end", () => {
    const script = parseFountain([
      "INT. LIGHTHOUSE - NIGHT",
      "",
      "WIDE SHOT of the lamp room. The camera drifts toward MARA.",
      "",
      "MARA",
      "PAN LEFT, quickly now.",
      "",
      "EXT. HARBOR - DAWN",
      "",
      "INSERT - THE KEY.",
      "",
    ].join("\n"));
    const result = buildScreenplayCameraDepthReport(script);
    expect(result.summary.scenes).toBe(2);
    expect(result.summary.mentions).toBe(3);
    expect(result.mentions.map((m) => m.category))
      .toEqual(["shot-scale", "camera-move", "insert"]);
    expect(result.summary.sceneCoverage).toBe(1);
    expect(result.observations.map((o) => o.code))
      .toContain("all-scenes-covered");
  });
});

describe("lexicon, excerpt, and rendering", () => {
  it("category defs cover every category with examples", () => {
    expect(SCREENPLAY_CAMERA_CATEGORY_DEFS.map((def) => def.category))
      .toEqual([...SCREENPLAY_CAMERA_CATEGORIES]);
    for (const def of SCREENPLAY_CAMERA_CATEGORY_DEFS) {
      expect(def.examples.length).toBeGreaterThan(0);
      for (const example of def.examples) {
        const matches = classifyScreenplayCameraText(example);
        expect(matches.some((m) => m.category === def.category),
          `${def.category} example ${example}`).toBe(true);
      }
    }
  });

  it("lexicon phrases classify into their stated category", () => {
    for (const phraseEntry of SCREENPLAY_CAMERA_PHRASES) {
      for (const phrase of phraseEntry.phrases) {
        const written = phraseEntry.uppercaseOnly ||
            phraseEntry.declaredOnly
          ? phrase.toUpperCase()
          : phrase;
        const matches = classifyScreenplayCameraText(
          `Then ${written} here.`);
        // Sentence position can fence declared-only phrases out;
        // those are checked at element start instead.
        const atStart = classifyScreenplayCameraText(
          `${written} here.`);
        const found = [...matches, ...atStart].some(
          (m) => m.category === phraseEntry.category);
        expect(found, `${phraseEntry.category}: ${phrase}`).toBe(true);
      }
    }
    expect(SCREENPLAY_CAMERA_MOVEMENT_VERBS.length)
      .toBeGreaterThan(20);
  });

  it("excerpt strips notes and emphasis and truncates", () => {
    expect(screenplayCameraExcerpt(
      "CLOSE ON **MARA** [[note]]  as she waits."))
      .toBe("CLOSE ON MARA as she waits.");
    const long = screenplayCameraExcerpt("word ".repeat(60), 40);
    expect(long.length).toBeLessThanOrEqual(40);
    expect(long.endsWith("…")).toBe(true);
  });

  it("renders a descriptive markdown sheet", () => {
    const sheet = renderScreenplayCameraDepthReport(report());
    expect(sheet).toContain("# Camera depth");
    expect(sheet).toContain("Scenes with camera direction: 3 of 4 (75%)");
    expect(sheet).toContain("| Pan | 2 |");
    expect(sheet).toContain("## Scene coverage");
    expect(sheet).toContain("INT. LIGHTHOUSE - DAY");
    expect(sheet).toContain("## Method");
    expect(sheet).not.toMatch(/\bshould\b|\bconsider\b|\bscore\b/i);
    const capped = renderScreenplayCameraDepthReport(report(),
      { maxMentions: 2, maxScenes: 1 });
    expect(capped).toContain("…and 10 more mention(s).");
    expect(capped).toContain("…and 3 more scene(s).");
    const empty = renderScreenplayCameraDepthReport(
      buildScreenplayCameraDepthReport({ titlePage: [], elements: [] }));
    expect(empty).toContain("No camera language");
    expect(empty).toContain("No scenes in the script.");
  });
});
