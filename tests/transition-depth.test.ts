// Tests for src/screenplay/transitionDepth.ts (wave 24 / lane 5):
// explicit transition elements classified and placed, scene joints
// explicit or implicit with what changes across them, transition
// language inside action lines, spacing and thirds.
// Descriptive only: no score, grade, or advice anywhere in output.
import { describe, expect, it } from "vitest";
import { parseFountain } from "../src/screenplay/fountain";
import type { ScreenplayScript } from "../src/screenplay/fountain";
import {
  SCREENPLAY_TRANSITION_CATEGORIES,
  SCREENPLAY_TRANSITION_CATEGORY_DEFS,
  SCREENPLAY_TRANSITION_MENTION_PHRASES,
  SCREENPLAY_TRANSITION_STANDARD_FORMS,
  buildScreenplayTransitionDepthReport,
  classifyScreenplayTransitionMentionText,
  classifyScreenplayTransitionText,
  extractScreenplaySceneJoints,
  extractScreenplayTransitions,
  renderScreenplayTransitionDepthReport,
  screenplayTransitionExcerpt,
} from "../src/screenplay/transitionDepth";

// Hand-counted fixture: 25 elements, 4 scenes, 3 joints (2 explicit,
// 1 implicit), 6 transitions in 6 categories and 6 forms (3 standard,
// 3 variant), 2 action mentions. Placements: 1 before the first
// scene, 2 between scenes, 1 within a scene, 2 closing.
const SCRIPT: ScreenplayScript = {
  titlePage: [{ key: "Title", value: "Harbor Light" }],
  elements: [
    { type: "section", text: "Act One", depth: 1 }, // 0
    { type: "transition", text: "FADE IN:" }, // 1
    { type: "scene_heading", text: "INT. LIGHTHOUSE - NIGHT", sceneNumber: "1" }, // 2
    { type: "action", text: "MARA climbs the stairs. We cut to the lamp room." }, // 3 (10 words, mention)
    { type: "character", text: "MARA" }, // 4
    { type: "dialogue", text: "Who left the lamp dark?" }, // 5 (5)
    { type: "transition", text: "MATCH CUT TO: CLOSE-UP" }, // 6 within scene 1
    { type: "action", text: "The wick smokes in the glass." }, // 7 (6)
    { type: "transition", text: "SMASH CUT TO:" }, // 8 joint 1
    { type: "scene_heading", text: "EXT. HARBOR - DAWN" }, // 9
    { type: "action", text: "WREN waves from a boat. The image dissolves to white." }, // 10 (10, mention)
    { type: "character", text: "JON" }, // 11
    { type: "dialogue", text: "Cast off before the tide turns." }, // 12 (6)
    { type: "transition", text: "SLOW DISSOLVE TO: FLASHBACK" }, // 13 joint 2
    { type: "scene_heading", text: "INT. LIGHTHOUSE - DAY" }, // 14
    { type: "action", text: "Young MARA winds the clock." }, // 15 (5)
    { type: "character", text: "MARA" }, // 16
    { type: "dialogue", text: "It still ticks." }, // 17 (3)
    { type: "scene_heading", text: "EXT. HARBOR - DAY" }, // 18 joint 3, implicit
    { type: "action", text: "PRIYA steers through black water." }, // 19 (5)
    { type: "character", text: "PRIYA" }, // 20
    { type: "dialogue", text: "Hold her steady." }, // 21 (3)
    { type: "transition", text: "CUT TO BLACK." }, // 22 closing
    { type: "centered", text: "THE END" }, // 23
    { type: "transition", text: "FADE OUT." }, // 24 closing
  ],
};

function report() {
  return buildScreenplayTransitionDepthReport(SCRIPT);
}

describe("summary and placements", () => {
  it("counts transitions, joints, and spacing", () => {
    const result = report();
    expect(result.descriptiveOnly).toBe(true);
    expect(result.summary).toMatchObject({
      elements: 25,
      scenes: 4,
      joints: 3,
      transitions: 6,
      distinctForms: 6,
      distinctCategories: 6,
      standardFormTransitions: 3,
      variantFormTransitions: 3,
      compoundTransitions: 0,
      forcedTransitions: 0,
      beforeFirstScene: 1,
      betweenScenes: 2,
      withinScenes: 1,
      closing: 2,
      noScenes: 0,
      explicitJoints: 2,
      implicitJoints: 1,
      jointCoverage: 0.6667,
      longestImplicitRun: 1,
      transitionsPerScene: 1.5,
      transitionsPer100Elements: 24,
      clusters: 0,
      clusteredTransitions: 0,
      largestCluster: 0,
      mentions: 2,
      mentionCategories: 2,
      destinationNamed: 3,
      firstTransition: "FADE IN:",
      firstTransitionCategory: "fade-in",
      firstTransitionElement: 1,
      lastTransition: "FADE OUT.",
      lastTransitionCategory: "fade-out",
      lastTransitionElement: 24,
      leadingElements: 1,
      trailingElements: 0,
      // Gaps between transitions: 4, 1, 4, 8, 1 elements.
      meanGapElements: 3.6,
      medianGapElements: 4,
      longestGapElements: 8,
    });
    expect(result.summary.pageCount).toBe(1);
    expect(result.summary.transitionsPerEstimatedPage).not.toBeNull();
  });

  it("places every transition with its neighbours", () => {
    const records = report().transitions;
    expect(records.map((r) => [r.elementIndex, r.category, r.placement]))
      .toEqual([
        [1, "fade-in", "before-first-scene"],
        [6, "match-cut", "within-scene"],
        [8, "smash-cut", "between-scenes"],
        [13, "dissolve", "between-scenes"],
        [22, "cut", "closing"],
        [24, "fade-out", "closing"],
      ]);
    expect(records[0]).toMatchObject({
      position: 1, sceneIndex: null, fromSceneIndex: null,
      toSceneIndex: 1, toHeading: "INT. LIGHTHOUSE - NIGHT",
      isOpeningElement: true, isClosingElement: false,
      previousPrinting: null, elementsSincePrevious: null,
      clusterSize: 1, third: 1,
    });
    expect(records[0].nextPrinting).toMatchObject({
      elementIndex: 2, type: "scene_heading",
    });
    expect(records[1]).toMatchObject({
      sceneIndex: 1, destination: "CLOSE-UP",
      destinationKind: "shot", isStandardForm: false,
      elementsSincePrevious: 4,
    });
    expect(records[1].previousPrinting).toMatchObject({
      elementIndex: 5, type: "dialogue",
      excerpt: "Who left the lamp dark?",
    });
    expect(records[1].nextPrinting).toMatchObject({
      elementIndex: 7, type: "action",
    });
    expect(records[3]).toMatchObject({
      modifiers: ["SLOW"], destination: "FLASHBACK",
      destinationKind: "time-shift", fromSceneIndex: 2,
      toSceneIndex: 3, third: 2,
    });
    expect(records[4]).toMatchObject({
      destination: "BLACK", destinationKind: "black",
      punctuation: "period", sceneIndex: 4, toSceneIndex: null,
    });
    expect(records[5]).toMatchObject({
      isClosingElement: true, nextPrinting: null, third: 3,
    });
    expect(records[5].previousPrinting).toMatchObject({
      elementIndex: 23, type: "centered", excerpt: "THE END",
    });
    for (const record of records) {
      expect(record.pageEstimate).not.toBeNull();
      expect(record.shareOfEstimatedPages).not.toBeNull();
    }
    expect(extractScreenplayTransitions(SCRIPT)).toEqual(records);
  });

  it("rows categories, forms, and surface shapes", () => {
    const result = report();
    expect(result.categoryRows).toHaveLength(
      SCREENPLAY_TRANSITION_CATEGORIES.length);
    const categories = new Map(
      result.categoryRows.map((row) => [row.category, row]));
    expect(categories.get("smash-cut")).toMatchObject({
      count: 1, shareOfTransitions: 0.1667, distinctForms: 1,
      firstElementIndex: 8, lastElementIndex: 8,
      betweenScenes: 1, withinScenes: 0, mentions: 0,
    });
    expect(categories.get("match-cut")).toMatchObject({
      count: 1, withinScenes: 1, betweenScenes: 0,
    });
    expect(categories.get("cut")).toMatchObject({
      count: 1, mentions: 1,
    });
    expect(categories.get("dissolve")).toMatchObject({
      count: 1, mentions: 1, betweenScenes: 1,
    });
    expect(categories.get("wipe")).toMatchObject({
      count: 0, firstElementIndex: null, mentions: 0,
    });

    // All forms count once, so category order decides the sort.
    expect(result.formRows.map((row) => row.canonical)).toEqual([
      "FADE IN", "FADE OUT", "CUT TO BLACK", "SMASH CUT TO",
      "MATCH CUT TO: CLOSE-UP", "SLOW DISSOLVE TO: FLASHBACK",
    ]);
    expect(result.formRows[0]).toMatchObject({
      category: "fade-in", isStandardForm: true,
      variants: [{ form: "FADE IN:", count: 1 }],
    });
    expect(result.formRows[4].isStandardForm).toBe(false);

    const placements = new Map(
      result.placementRows.map((row) => [row.value, row.count]));
    expect(placements.get("before-first-scene")).toBe(1);
    expect(placements.get("between-scenes")).toBe(2);
    expect(placements.get("within-scene")).toBe(1);
    expect(placements.get("closing")).toBe(2);
    expect(placements.get("no-scenes")).toBe(0);

    const punctuation = new Map(
      result.punctuationRows.map((row) => [row.value, row.count]));
    // FADE IN: / SMASH CUT TO: end in a colon; the two
    // destination-naming transitions end in a word.
    expect(punctuation.get("colon")).toBe(2);
    expect(punctuation.get("period")).toBe(2);
    expect(punctuation.get("none")).toBe(2);
    const casing = new Map(
      result.casingRows.map((row) => [row.value, row.count]));
    expect(casing.get("uppercase")).toBe(6);
    const destinations = new Map(
      result.destinationRows.map((row) => [row.value, row.count]));
    expect(destinations.get("none")).toBe(3);
    expect(destinations.get("black")).toBe(1);
    expect(destinations.get("shot")).toBe(1);
    expect(destinations.get("time-shift")).toBe(1);
  });
});

describe("scene joints and boundaries", () => {
  it("reads what changes across each joint", () => {
    const joints = report().joints;
    expect(joints).toHaveLength(3);
    expect(joints[0]).toMatchObject({
      jointIndex: 1, fromSceneIndex: 1, toSceneIndex: 2,
      fromHeading: "INT. LIGHTHOUSE - NIGHT",
      toHeading: "EXT. HARBOR - DAWN",
      fromLocation: "LIGHTHOUSE", toLocation: "HARBOR",
      fromTimeOfDay: "NIGHT", toTimeOfDay: "DAWN",
      locationChanged: true, timeChanged: true,
      dayNightChanged: true, interiorExteriorChanged: true,
      qualifiersChanged: false,
      changeKind: "new-place-new-time",
      explicitTransitionElements: [8],
      explicitCategories: ["smash-cut"],
      primaryCategory: "smash-cut",
      explicit: true,
      sharedSpeakers: [], newSpeakers: ["JON"],
      departingSpeakers: ["MARA"],
      fromActionWords: 16, toActionWords: 10,
      fromSpokenWords: 5, toSpokenWords: 6,
    });
    expect(joints[1]).toMatchObject({
      explicit: true, primaryCategory: "dissolve",
      explicitTransitionElements: [13],
      locationChanged: true, timeChanged: true,
      // DAWN and DAY both read as day.
      dayNightChanged: false, interiorExteriorChanged: true,
      changeKind: "new-place-new-time",
      sharedSpeakers: [], newSpeakers: ["MARA"],
      departingSpeakers: ["JON"],
    });
    expect(joints[2]).toMatchObject({
      explicit: false, primaryCategory: null,
      explicitTransitionElements: [],
      locationChanged: true, timeChanged: false,
      dayNightChanged: false,
      changeKind: "new-place-same-time",
      newSpeakers: ["PRIYA"], departingSpeakers: ["MARA"],
      fromActionWords: 5, toActionWords: 5,
      fromSpokenWords: 3, toSpokenWords: 3,
    });
    expect(extractScreenplaySceneJoints(SCRIPT)).toEqual(joints);
  });

  it("reads the entry and exit boundaries", () => {
    const { entry, exit } = report().boundaries;
    expect(entry).toEqual({
      transitionElements: [1],
      categories: ["fade-in"],
      primaryCategory: "fade-in",
      heading: "INT. LIGHTHOUSE - NIGHT",
      sceneIndex: 1,
    });
    expect(exit).toEqual({
      transitionElements: [22, 24],
      categories: ["cut", "fade-out"],
      primaryCategory: "fade-out",
      heading: "EXT. HARBOR - DAY",
      sceneIndex: 4,
    });
  });

  it("spaces transitions by third and gap", () => {
    const result = report();
    expect(result.thirds).toEqual([
      { third: 1, transitions: 3, distinctCategories: 3,
        scenesStarting: 1, explicitJoints: 0, implicitJoints: 0,
        mentions: 1 },
      { third: 2, transitions: 1, distinctCategories: 1,
        scenesStarting: 2, explicitJoints: 2, implicitJoints: 0,
        mentions: 1 },
      { third: 3, transitions: 2, distinctCategories: 2,
        scenesStarting: 1, explicitJoints: 0, implicitJoints: 1,
        mentions: 0 },
    ]);
    expect(result.gaps.map((gap) => [
      gap.fromElementIndex, gap.toElementIndex, gap.elementsBetween,
      gap.scenesCrossed,
    ])).toEqual([
      [1, 6, 4, 1],
      [6, 8, 1, 0],
      [8, 13, 4, 1],
      [13, 22, 8, 2],
      [22, 24, 1, 0],
    ]);
    for (const gap of result.gaps) {
      expect(gap.estimatedPagesBetween).not.toBeNull();
      expect(gap.estimatedPagesBetween ?? -1).toBeGreaterThanOrEqual(0);
    }
  });

  it("lists action mentions apart from transition elements", () => {
    const mentions = report().mentions;
    expect(mentions).toHaveLength(2);
    expect(mentions[0]).toMatchObject({
      category: "cut", evidence: "We cut to", elementIndex: 3,
      elementType: "action", sceneIndex: 1,
    });
    expect(mentions[1]).toMatchObject({
      category: "dissolve", evidence: "dissolves to",
      elementIndex: 10, sceneIndex: 2,
    });
    for (const mention of mentions) {
      const source = SCRIPT.elements[mention.elementIndex].text;
      expect(source.slice(mention.start, mention.end))
        .toBe(mention.evidence);
    }
    const unscanned = buildScreenplayTransitionDepthReport(SCRIPT, {
      includeActionMentions: false,
    });
    expect(unscanned.mentions).toEqual([]);
    expect(unscanned.summary.mentions).toBe(0);
    expect(unscanned.method.join(" ")).toContain("were not scanned");
  });

  it("observes factual shapes only", () => {
    const observations = report().observations;
    expect(observations.map((o) => o.code)).toEqual([
      "opening-transition",
      "closing-transition",
      "custom-forms",
      "action-mentions",
      "within-scene-transitions",
      "destination-named",
    ]);
    expect(observations[2].names).toEqual([
      "CUT TO BLACK", "MATCH CUT TO: CLOSE-UP",
      "SLOW DISSOLVE TO: FLASHBACK",
    ]);
    expect(observations[5].names)
      .toEqual(["CLOSE-UP", "FLASHBACK", "BLACK"]);
  });
});

describe("classifyScreenplayTransitionText", () => {
  it("reads heads specific-first, with destinations", () => {
    const cases: Array<[string, string, string | null, string]> = [
      ["FADE IN:", "fade-in", null, "none"],
      ["FADE IN ON: MARA", "fade-in", "MARA", "other"],
      ["FADE OUT.", "fade-out", null, "none"],
      ["FADE TO BLACK.", "fade-to-black", "BLACK", "black"],
      ["FADE OUT TO WHITE.", "fade-to-white", "WHITE", "white"],
      ["DIP TO RED:", "dip", "RED", "colour"],
      ["CUT TO:", "cut", null, "none"],
      ["CUT TO: INT. KITCHEN - DAY", "cut", "INT. KITCHEN - DAY", "scene"],
      ["SMASH CUT TO:", "smash-cut", null, "none"],
      ["MATCH CUT TO: WIDE SHOT", "match-cut", "WIDE SHOT", "shot"],
      ["JUMP CUT TO:", "jump-cut", null, "none"],
      ["DISSOLVE TO: PRESENT DAY", "dissolve", "PRESENT DAY", "time-shift"],
      ["CROSSFADE TO:", "dissolve", null, "none"],
      ["WIPE LEFT TO:", "wipe", null, "none"],
      ["IRIS OUT.", "iris", null, "none"],
      ["WHIP PAN TO:", "push-slide", null, "none"],
      ["FREEZE FRAME.", "freeze", null, "none"],
      ["BACK TO:", "return", null, "none"],
      ["CUT BACK TO: MARA", "return", "MARA", "other"],
      ["INTERCUT WITH: HARBOR", "intercut", "HARBOR", "other"],
      ["CUT TO: MAIN TITLES", "cut", "MAIN TITLES", "title-credit"],
      ["SPIN TO:", "other-to", null, "none"],
      ["LATER", "other", null, "none"],
    ];
    for (const [text, category, destination, kind] of cases) {
      const classified = classifyScreenplayTransitionText(text);
      expect(classified.category, text).toBe(category);
      expect(classified.destination, text).toBe(destination);
      expect(classified.destinationKind, text).toBe(kind);
    }
  });

  it("reads modifiers, punctuation, casing, and standard forms", () => {
    const slow = classifyScreenplayTransitionText("Slow Dissolve To:");
    expect(slow).toMatchObject({
      category: "dissolve", modifiers: ["SLOW"],
      punctuation: "colon", casing: "capitalised",
      canonical: "SLOW DISSOLVE TO", isStandardForm: false,
      endsWithTo: true, words: 3,
    });
    expect(classifyScreenplayTransitionText("cut to:").casing)
      .toBe("lowercase");
    expect(classifyScreenplayTransitionText("Cut TO:").casing)
      .toBe("mixed");
    expect(classifyScreenplayTransitionText("CUT TO").punctuation)
      .toBe("none");
    expect(classifyScreenplayTransitionText("FADE OUT...").punctuation)
      .toBe("ellipsis");
    expect(classifyScreenplayTransitionText("SMASH CUT TO!").punctuation)
      .toBe("exclamation");
    expect(classifyScreenplayTransitionText("CUT TO:").isStandardForm)
      .toBe(true);
    expect(classifyScreenplayTransitionText("WIPE LEFT TO:").modifiers)
      .toEqual(["LEFT"]);
    // Notes and emphasis do not print and do not classify.
    expect(classifyScreenplayTransitionText("**CUT TO:** [[check]]"))
      .toMatchObject({ category: "cut", canonical: "CUT TO" });
  });

  it("lists every head of a compound element", () => {
    const compound = classifyScreenplayTransitionText(
      "FADE OUT. CUT TO:");
    expect(compound.category).toBe("fade-out");
    expect(compound.compoundCategories).toEqual(["fade-out", "cut"]);
    expect(compound.destination).toBeNull();
    const reversed = classifyScreenplayTransitionText(
      "CUT TO BLACK. FADE IN:");
    expect(reversed.compoundCategories).toEqual(["cut", "fade-in"]);
    expect(reversed.destination).toBe("BLACK");
  });

  it("classifies every taxonomy example and standard form", () => {
    for (const def of SCREENPLAY_TRANSITION_CATEGORY_DEFS) {
      expect(def.examples.length).toBeGreaterThan(1);
      for (const example of def.examples) {
        expect(
          classifyScreenplayTransitionText(example).category, example)
          .toBe(def.category);
      }
    }
    for (const form of SCREENPLAY_TRANSITION_STANDARD_FORMS) {
      expect(classifyScreenplayTransitionText(form).isStandardForm, form)
        .toBe(true);
    }
    expect(screenplayTransitionExcerpt("  CUT   TO:\nBLACK. "))
      .toBe("CUT TO: BLACK.");
  });
});

describe("classifyScreenplayTransitionMentionText", () => {
  it("matches phrases with spans, longest phrase winning", () => {
    const text = "A smash cut to the harbor. We fade to black.";
    const matches = classifyScreenplayTransitionMentionText(text);
    expect(matches.map((match) => match.category))
      .toEqual(["smash-cut", "fade-to-black"]);
    expect(matches[0].evidence).toBe("smash cut to");
    for (const match of matches) {
      expect(text.slice(match.start, match.end)).toBe(match.evidence);
    }
    const dissolve = classifyScreenplayTransitionMentionText(
      "The image dissolves to white as we cut to MARA.");
    expect(dissolve.map((match) => match.category))
      .toEqual(["dissolve", "cut"]);
    expect(classifyScreenplayTransitionMentionText(
      "She cuts the rope and fades into the crowd.")).toEqual([]);
    // Word boundaries: "cut" inside other words does not match.
    expect(classifyScreenplayTransitionMentionText(
      "A shortcut to the cutoff.")).toEqual([]);
  });

  it("masks notes and emphasis without moving spans", () => {
    const text = "We [[check]] **dissolve to** the past.";
    const matches = classifyScreenplayTransitionMentionText(text);
    expect(matches).toHaveLength(1);
    expect(matches[0].category).toBe("dissolve");
    expect(text.slice(matches[0].start, matches[0].end))
      .toBe(matches[0].evidence);
  });

  it("every exported mention phrase classifies as its category", () => {
    for (const entry of SCREENPLAY_TRANSITION_MENTION_PHRASES) {
      for (const phrase of entry.phrases) {
        const matches = classifyScreenplayTransitionMentionText(
          `Then ${phrase} the harbor.`);
        expect(matches.map((m) => m.category), phrase)
          .toEqual([entry.category]);
      }
    }
  });
});

describe("extraction edge cases", () => {
  it("clusters consecutive transitions and reads compounds", () => {
    const result = buildScreenplayTransitionDepthReport({
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. ROOM - DAY" }, // 0
        { type: "action", text: "MARA waits." }, // 1
        { type: "transition", text: "FADE OUT. CUT TO:" }, // 2 compound
        { type: "note", text: "check timing" }, // 3 non-printing
        { type: "transition", text: "DISSOLVE TO:", forced: true }, // 4
        { type: "scene_heading", text: "EXT. STREET - DAY" }, // 5
        { type: "action", text: "JON crosses." }, // 6
      ],
    });
    expect(result.summary).toMatchObject({
      transitions: 2, compoundTransitions: 1, forcedTransitions: 1,
      clusters: 1, clusteredTransitions: 2, largestCluster: 2,
      explicitJoints: 1, implicitJoints: 0, jointCoverage: 1,
    });
    expect(result.transitions.map((r) => [
      r.placement, r.clusterId, r.clusterSize, r.indexInCluster,
    ])).toEqual([
      ["between-scenes", 1, 2, 0],
      ["between-scenes", 1, 2, 1],
    ]);
    expect(result.transitions[0].compoundCategories)
      .toEqual(["fade-out", "cut"]);
    expect(result.clusters).toEqual([{
      clusterId: 1, size: 2, elementIndexes: [2, 4],
      categories: ["fade-out", "dissolve"], sceneIndex: 1,
      placement: "between-scenes",
    }]);
    // The joint's primary category is the last explicit transition.
    expect(result.joints[0]).toMatchObject({
      explicitCategories: ["fade-out", "dissolve"],
      primaryCategory: "dissolve",
    });
    expect(result.observations.map((o) => o.code)).toContain(
      "all-joints-explicit");
    expect(result.observations.map((o) => o.code)).toContain(
      "transition-clusters");
    expect(result.observations.map((o) => o.code)).toContain(
      "compound-transitions");
  });

  it("a transition after a heading is within-scene, not a joint", () => {
    const result = buildScreenplayTransitionDepthReport({
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. ROOM - DAY" },
        { type: "action", text: "MARA waits." },
        { type: "scene_heading", text: "EXT. STREET - DAY" },
        { type: "transition", text: "DISSOLVE TO:" },
        { type: "action", text: "JON crosses." },
      ],
    });
    expect(result.transitions[0].placement).toBe("within-scene");
    expect(result.joints[0].explicit).toBe(false);
    expect(result.summary.jointCoverage).toBe(0);
    expect(result.observations.map((o) => o.code)).toContain(
      "all-joints-implicit");
  });

  it("same place and time, shared speakers, unknown fields", () => {
    const result = buildScreenplayTransitionDepthReport({
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. THE KITCHEN - DAY" },
        { type: "character", text: "@Mara" },
        { type: "dialogue", text: "Tea?" },
        { type: "scene_heading", text: "INT. KITCHEN - DAY" },
        { type: "character", text: "MARA" },
        { type: "dialogue", text: "Please." },
        { type: "scene_heading", text: "SOMEWHERE ELSE" },
        { type: "action", text: "Rain." },
      ],
    });
    // "THE KITCHEN" and "KITCHEN" normalise to one place.
    expect(result.joints[0]).toMatchObject({
      locationChanged: false, timeChanged: false,
      changeKind: "same-place-same-time",
      sharedSpeakers: ["Mara"], newSpeakers: [],
      departingSpeakers: [],
    });
    expect(result.joints[1]).toMatchObject({
      locationChanged: true, timeChanged: null,
      dayNightChanged: null, changeKind: "unknown",
    });
  });

  it("flags a long implicit run at the stated threshold", () => {
    const elements: ScreenplayScript["elements"] = [];
    for (let scene = 1; scene <= 6; scene += 1) {
      elements.push({
        type: "scene_heading",
        text: `INT. ROOM ${scene} - DAY`,
      });
      elements.push({ type: "action", text: "MARA waits." });
    }
    const script: ScreenplayScript = { titlePage: [], elements };
    const result = buildScreenplayTransitionDepthReport(script);
    expect(result.summary).toMatchObject({
      scenes: 6, joints: 5, transitions: 0,
      explicitJoints: 0, implicitJoints: 5,
      longestImplicitRun: 5,
    });
    expect(result.observations.map((o) => o.code)).toContain(
      "no-transitions");
    expect(result.observations.map((o) => o.code)).toContain(
      "long-implicit-run");
    const patient = buildScreenplayTransitionDepthReport(script, {
      implicitRunThreshold: 10,
    });
    expect(patient.observations.map((o) => o.code)).not.toContain(
      "long-implicit-run");
  });

  it("reads a parsed Fountain script end to end", () => {
    const script = parseFountain([
      "Title: Harbor Light",
      "",
      "FADE IN:",
      "",
      "INT. KITCHEN - NIGHT",
      "",
      "MARA pours coffee. We cut to the window.",
      "",
      "MARA",
      "You came back?",
      "",
      "CUT TO:",
      "",
      "EXT. STREET - DAY",
      "",
      "JON enters, shaking off rain.",
      "",
      "> BACK TO:",
      "",
      "INT. KITCHEN - NIGHT",
      "",
      "MARA",
      "I said I would.",
      "",
      "FADE OUT.",
      "",
    ].join("\n"));
    const result = buildScreenplayTransitionDepthReport(script);
    expect(result.summary).toMatchObject({
      scenes: 3, joints: 2, transitions: 4,
      explicitJoints: 2, implicitJoints: 0,
      beforeFirstScene: 1, betweenScenes: 2, closing: 1,
      forcedTransitions: 1, mentions: 1,
    });
    expect(result.transitions.map((r) => r.category)).toEqual([
      "fade-in", "cut", "return", "fade-out",
    ]);
    expect(result.joints.map((joint) => joint.primaryCategory))
      .toEqual(["cut", "return"]);
    expect(result.mentions[0]).toMatchObject({
      category: "cut", evidence: "We cut to",
    });
  });
});

describe("empty and degenerate scripts", () => {
  it("reports zeroes without dividing by them", () => {
    const result = buildScreenplayTransitionDepthReport({
      titlePage: [],
      elements: [],
    });
    expect(result.summary).toMatchObject({
      elements: 0, scenes: 0, joints: 0, transitions: 0,
      jointCoverage: 0, transitionsPerScene: null,
      transitionsPer100Elements: null,
      firstTransition: null, leadingElements: null,
      meanGapElements: null, longestGapElements: null,
    });
    expect(result.transitions).toEqual([]);
    expect(result.joints).toEqual([]);
    expect(result.observations.map((o) => o.code))
      .toEqual(["empty-script"]);
    const sheet = renderScreenplayTransitionDepthReport(result);
    expect(sheet).toContain("Elements: 0");
    expect(sheet).toContain("No scene joints in the script.");
    expect(sheet).toContain("No transition elements in the script.");
  });

  it("reads transitions with no scene headings", () => {
    const result = buildScreenplayTransitionDepthReport({
      titlePage: [],
      elements: [
        { type: "transition", text: "FADE IN:" },
        { type: "action", text: "Rain on the harbor." },
        { type: "transition", text: "CUT TO:" },
        { type: "action", text: "A bell rings." },
        { type: "transition", text: "CUT TO:" },
      ],
    });
    expect(result.summary).toMatchObject({
      scenes: 0, joints: 0, transitions: 3, noScenes: 3,
      distinctCategories: 2,
    });
    expect(result.transitions.every(
      (r) => r.placement === "no-scenes")).toBe(true);
    // Repeated form groups its variants.
    const cutForm = result.formRows.find(
      (row) => row.canonical === "CUT TO");
    expect(cutForm).toMatchObject({
      count: 2, shareOfTransitions: 0.6667,
      variants: [{ form: "CUT TO:", count: 2 }],
      firstElementIndex: 2, lastElementIndex: 4,
    });
    expect(result.observations.map((o) => o.code))
      .toContain("no-scenes");
  });

  it("is deterministic and does not mutate the script", () => {
    const snapshot = JSON.stringify(SCRIPT);
    const first = buildScreenplayTransitionDepthReport(SCRIPT);
    const second = buildScreenplayTransitionDepthReport(SCRIPT);
    expect(first).toEqual(second);
    expect(JSON.stringify(SCRIPT)).toBe(snapshot);
  });
});

describe("taxonomy and rendering", () => {
  it("exports a reproducible taxonomy", () => {
    expect(SCREENPLAY_TRANSITION_CATEGORIES).toHaveLength(18);
    expect(SCREENPLAY_TRANSITION_CATEGORY_DEFS).toHaveLength(18);
    expect(SCREENPLAY_TRANSITION_CATEGORY_DEFS.map((d) => d.category))
      .toEqual([...SCREENPLAY_TRANSITION_CATEGORIES]);
    const seen = new Set<string>();
    for (const entry of SCREENPLAY_TRANSITION_MENTION_PHRASES) {
      for (const phrase of entry.phrases) {
        expect(seen.has(phrase)).toBe(false);
        seen.add(phrase);
      }
    }
  });

  it("renders a Markdown sheet with no advice", () => {
    const sheet = renderScreenplayTransitionDepthReport(report());
    expect(sheet).toContain(
      "# Transition depth — how the script joins its scenes");
    expect(sheet).toContain(
      "Elements: 25 · Scenes: 4 · Joints: 3 · Transitions: 6");
    expect(sheet).toContain("Explicit joints: 2 of 3 (67%)");
    expect(sheet).toContain("| Smash cut | 1 | 17% | 1 | 1 | 0 | 0 |");
    expect(sheet).toContain(
      "| 1 | INT. LIGHTHOUSE - NIGHT | EXT. HARBOR - DAWN | " +
        "smash-cut | new-place-new-time | — |");
    expect(sheet).toContain(
      "| 3 | INT. LIGHTHOUSE - DAY | EXT. HARBOR - DAY | " +
        "implicit | new-place-same-time | — |");
    expect(sheet).toContain(
      "| 4 | 13 | SLOW DISSOLVE TO: FLASHBACK | dissolve | " +
        "between-scenes | 2 | FLASHBACK |");
    expect(sheet).toContain("Entry boundary: fade-in into");
    expect(sheet).toContain("Exit boundary: cut, fade-out after");
    expect(sheet).toContain("## Transition language in action");
    expect(sheet).toContain("## Observations");
    expect(sheet).toContain("## Method");
    expect(sheet).not.toMatch(/recommend|should|verdict|grade:/i);
  });

  it("honours render caps and section switches", () => {
    const result = report();
    const capped = renderScreenplayTransitionDepthReport(result, {
      maxTransitions: 2,
      maxJoints: 1,
      maxMentions: 1,
    });
    expect(capped).toContain("…and 4 more transition(s).");
    expect(capped).toContain("…and 2 more joint(s).");
    expect(capped).toContain("…and 1 more mention(s).");
    const bare = renderScreenplayTransitionDepthReport(result, {
      includeTransitions: false,
      includeJoints: false,
      includeMentions: false,
      includeObservations: false,
    });
    expect(bare).not.toContain("## Transitions");
    expect(bare).not.toContain("## Scene joints");
    expect(bare).not.toContain("## Transition language in action");
    expect(bare).not.toContain("## Observations");
    expect(bare).toContain("## Categories");
  });
});
