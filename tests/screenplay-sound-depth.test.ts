// Tests for src/screenplay/soundDepth.ts (wave 27 / lane 5):
// declared sound cues in action / centred elements, cue labels,
// source and spatial wording, sound verbs, frequency and
// placement, and scene coverage. Descriptive only: no grade or
// advice anywhere in output. (Named screenplay-sound-depth
// because tests/sound-depth.test.ts is the engine phonetics
// suite for src/engine/soundDepth.ts.)
import { describe, expect, it } from "vitest";
import { parseFountain } from "../src/screenplay/fountain";
import type { ScreenplayScript } from "../src/screenplay/fountain";
import {
  SCREENPLAY_SOUND_CATEGORIES,
  SCREENPLAY_SOUND_CATEGORY_DEFS,
  SCREENPLAY_SOUND_PHRASES,
  SCREENPLAY_SOUND_SCANNED_TYPES,
  SCREENPLAY_SOUND_SOURCES,
  SCREENPLAY_SOUND_SPATIAL,
  SCREENPLAY_SOUND_VERBS,
  buildScreenplaySoundDepthReport,
  classifyScreenplaySoundText,
  extractScreenplaySoundCues,
  extractScreenplaySoundSceneCoverage,
  renderScreenplaySoundDepthReport,
  screenplaySoundExcerpt,
} from "../src/screenplay/soundDepth";

// Hand-counted fixture: 22 elements, 4 scenes (3 with sound
// language, 1 without), 14 mentions in 12 categories — 7
// declared, 7 prose; 12 in action, 2 centred. Dialogue sound
// words and the transition are never scanned.
const SCRIPT: ScreenplayScript = {
  titlePage: [{ key: "Title", value: "Harbor Light" }],
  elements: [
    { type: "section", text: "Act One", depth: 1 }, // 0
    { type: "centered", text: "MUSIC CUE - THE HARBOR THEME" }, // 1
    { type: "scene_heading", text: "INT. LIGHTHOUSE - NIGHT",
      sceneNumber: "1" }, // 2
    { type: "action",
      text: "SFX: a distant siren off-screen. MARA climbs." }, // 3
    { type: "action",
      text: "The room tone hums under her steps as silence falls." }, // 4
    { type: "character", text: "MARA" }, // 5
    { type: "dialogue",
      text: "Play the MUSIC CUE and BANG the door." }, // 6 spoken, unscanned
    { type: "action",
      text: "NEEDLE DROP: \"Blue Suede Shoes\" as the radio plays." }, // 7
    { type: "transition", text: "SMASH CUT TO:" }, // 8 unscanned join
    { type: "scene_heading", text: "EXT. HARBOR - DAWN" }, // 9
    { type: "action",
      text: "We hear gulls overhead. The music fades out slowly." }, // 10
    { type: "action",
      text: "A muffled voice from off-screen calls her name. BANG!" }, // 11
    { type: "character", text: "JON" }, // 12
    { type: "dialogue", text: "Cast off." }, // 13
    { type: "scene_heading", text: "INT. LIGHTHOUSE - DAY" }, // 14
    { type: "action",
      text: "Young MARA winds the clock and hums." }, // 15
    { type: "character", text: "MARA" }, // 16
    { type: "dialogue", text: "It still ticks." }, // 17
    { type: "scene_heading", text: "EXT. HARBOR - DAY" }, // 18
    { type: "action",
      text: "The score swells. Dead silence." }, // 19
    { type: "centered", text: "SILENCE" }, // 20
    { type: "centered", text: "THE END" }, // 21
  ],
};

function report() {
  return buildScreenplaySoundDepthReport(SCRIPT);
}

describe("summary and placement", () => {
  it("counts mentions, form, element types, and coverage", () => {
    const result = report();
    expect(result.descriptiveOnly).toBe(true);
    expect(result.summary).toMatchObject({
      elements: 22,
      scenes: 4,
      scannedElements: 10,
      actionWords: 58,
      mentions: 14,
      distinctCategories: 12,
      distinctLabels: 3,
      distinctSources: 1,
      distinctSpatial: 2,
      distinctVerbs: 4,
      distinctDetails: 3,
      declared: 7,
      prose: 7,
      inAction: 12,
      inCentered: 2,
      genericMentions: 1,
      labelNamed: 3,
      sourceNamed: 1,
      spatialNamed: 4,
      verbNamed: 4,
      modifierCarrying: 3,
      detailNamed: 3,
      prelude: 1,
      sceneOpening: 5,
      withinScenes: 7,
      sceneClosing: 1,
      noScenes: 0,
      scenesWithSound: 3,
      scenesWithoutSound: 1,
      sceneCoverage: 0.75,
      longestUncoveredRun: 1,
      mentionsPerScene: 3.5,
      mentionsPer100Elements: 63.6364,
      mentionsPer100ActionWords: 24.1379,
      multiMentionElements: 5,
      largestElementMentionCount: 3,
      firstMention: "MUSIC CUE",
      firstMentionCategory: "music-cue",
      firstMentionElement: 1,
      lastMention: "SILENCE",
      lastMentionCategory: "silence",
      lastMentionElement: 20,
      leadingElements: 1,
      trailingElements: 1,
      meanGapElements: 0.9231,
      medianGapElements: 0,
      longestGapElements: 7,
    });
  });

  it("keeps evidence, label, detail, and placement per mention", () => {
    const mentions = report().mentions;
    expect(mentions.map((m) => [m.elementIndex, m.category])).toEqual([
      [1, "music-cue"], [3, "sfx"], [4, "ambience"], [4, "silence"],
      [7, "needle-drop"], [7, "source-music"],
      [10, "sound-mention"], [10, "audio-fade"],
      [11, "sound-treatment"], [11, "off-screen-sound"],
      [11, "written-sound"], [19, "swell"], [19, "silence"],
      [20, "silence"],
    ]);
    expect(mentions[0]).toMatchObject({
      evidence: "MUSIC CUE",
      label: "music cue",
      detail: "THE HARBOR THEME",
      placement: "prelude",
      sceneIndex: null,
      form: "declared",
      casing: "uppercase",
      elementType: "centered",
    });
    expect(mentions[1]).toMatchObject({
      evidence: "SFX:",
      label: "sfx",
      detail: "a distant siren off-screen",
      spatial: "off-screen",
      placement: "scene-opening",
      sceneIndex: 1,
      isFirstPrintingInScene: true,
    });
    expect(mentions[4]).toMatchObject({
      evidence: "NEEDLE DROP",
      detail: "\"Blue Suede Shoes\"",
      form: "declared",
    });
    expect(mentions[5]).toMatchObject({
      evidence: "radio plays",
      source: "source",
      verb: "play",
      form: "prose",
    });
    expect(mentions[7]).toMatchObject({
      evidence: "music fades out",
      verb: "fade",
      modifiers: ["slowly"],
      form: "prose",
    });
    expect(mentions[13]).toMatchObject({
      evidence: "SILENCE",
      placement: "scene-closing",
      sceneIndex: 4,
      elementType: "centered",
    });
    // Spans index into the element text as written.
    for (const mention of mentions) {
      const element = SCRIPT.elements[mention.elementIndex];
      expect(element.text.slice(mention.start, mention.end))
        .toBe(mention.evidence);
    }
  });

  it("never scans dialogue, transitions, or headings", () => {
    const mentions = report().mentions;
    expect(mentions.some((m) => m.elementIndex === 6)).toBe(false);
    expect(mentions.some((m) => m.elementIndex === 8)).toBe(false);
    expect(SCREENPLAY_SOUND_SCANNED_TYPES)
      .toEqual(["action", "centered"]);
    const script: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "scene_heading", text: "INT. STUDIO - DAY" },
        { type: "transition", text: "MUSIC CUE:" },
        { type: "parenthetical", text: "(silence)" },
        { type: "lyrics", text: "we hear the music cue" },
        { type: "note", text: "SFX: thunder" },
      ],
    };
    expect(buildScreenplaySoundDepthReport(script).summary.mentions)
      .toBe(0);
  });

  it("rows count categories, labels, sources, spatial, verbs", () => {
    const result = report();
    const silence = result.categoryRows.find(
      (row) => row.category === "silence");
    expect(silence).toMatchObject({
      count: 3,
      shareOfMentions: 0.2143,
      declared: 2,
      prose: 1,
      scenes: 2,
      firstElementIndex: 4,
      lastElementIndex: 20,
    });
    const musicCue = result.categoryRows.find(
      (row) => row.category === "music-cue");
    expect(musicCue).toMatchObject({ count: 1, scenes: 0 });
    expect(result.categoryRows).toHaveLength(
      SCREENPLAY_SOUND_CATEGORIES.length);
    expect(result.labelRows).toEqual([
      { value: "music cue", count: 1, share: 0.3333 },
      { value: "room tone", count: 1, share: 0.3333 },
      { value: "sfx", count: 1, share: 0.3333 },
    ]);
    expect(result.sourceRows.find((row) => row.value === "source"))
      .toEqual({ value: "source", count: 1, share: 1 });
    expect(result.spatialRows.filter((row) => row.count > 0))
      .toEqual([
        { value: "off-screen", count: 3, share: 0.75 },
        { value: "overhead", count: 1, share: 0.25 },
      ]);
    expect(result.verbRows.map((row) => row.value))
      .toEqual(["fade", "fall", "play", "swell"]);
    expect(result.modifierRows.map((row) => row.value))
      .toEqual(["dead", "muffled", "slowly"]);
    expect(result.detailRows).toHaveLength(3);
    expect(result.detailRows.every(
      (row) => row.count === 1 && row.shareOfDetails === 0.3333))
      .toBe(true);
    expect(result.formRows).toEqual([
      { value: "declared", count: 7, share: 0.5 },
      { value: "prose", count: 7, share: 0.5 },
    ]);
    expect(result.placementRows.find(
      (row) => row.value === "scene-opening")?.count).toBe(5);
  });

  it("scene coverage maps each scene, covered or not", () => {
    const coverage = report().sceneCoverage;
    expect(coverage).toHaveLength(4);
    expect(coverage[0]).toMatchObject({
      sceneIndex: 1,
      sceneNumber: "1",
      heading: "INT. LIGHTHOUSE - NIGHT",
      mentions: 5,
      hasSoundCue: true,
      declared: 2,
      prose: 3,
      categories: ["sfx", "ambience", "silence", "needle-drop",
        "source-music"],
      labels: ["sfx", "room tone"],
      sources: ["source"],
      spatial: ["off-screen"],
      verbs: ["fall", "play"],
      actionWords: 27,
      mentionsPer100ActionWords: 18.5185,
      opensWithSound: true,
      closesWithSound: false,
    });
    expect(coverage[1]).toMatchObject({
      mentions: 5,
      categories: ["sound-mention", "audio-fade", "sound-treatment",
        "off-screen-sound", "written-sound"],
      spatial: ["overhead", "off-screen"],
      opensWithSound: true,
      closesWithSound: false,
    });
    expect(coverage[2]).toMatchObject({
      mentions: 0,
      hasSoundCue: false,
      categories: [],
      firstMentionElement: null,
      opensWithSound: false,
      closesWithSound: false,
    });
    expect(coverage[3]).toMatchObject({
      mentions: 3,
      categories: ["swell", "silence"],
      opensWithSound: true,
      closesWithSound: true,
    });
  });

  it("gaps and thirds follow element positions", () => {
    const result = report();
    expect(result.gaps).toHaveLength(13);
    expect(result.gaps[0]).toMatchObject({
      fromElementIndex: 1,
      toElementIndex: 3,
      elementsBetween: 1,
      scenesCrossed: 1,
    });
    const longest = result.gaps.reduce((a, b) =>
      b.elementsBetween > a.elementsBetween ? b : a);
    expect(longest).toMatchObject({
      fromElementIndex: 11,
      toElementIndex: 19,
      elementsBetween: 7,
      scenesCrossed: 2,
    });
    expect(result.thirds.map((third) => [
      third.third, third.mentions, third.declared, third.prose,
      third.distinctCategories, third.scenesStarting,
      third.scenesWithSound,
    ])).toEqual([
      [1, 6, 3, 3, 6, 1, 1],
      [2, 5, 2, 3, 5, 2, 1],
      [3, 3, 2, 1, 2, 1, 1],
    ]);
    expect(result.mentions[0].third).toBe(1);
    expect(result.mentions[13].third).toBe(3);
    expect(result.mentions[1].elementsSincePrevious).toBe(1);
    expect(result.mentions[0].elementsSincePrevious).toBeNull();
  });

  it("observations name what is written, without advice", () => {
    const codes = report().observations.map((o) => o.code);
    expect(codes).toContain("labels-named");
    expect(codes).toContain("details-named");
    expect(codes).toContain("silence-written");
    expect(codes).toContain("music-written");
    expect(codes).toContain("off-screen-written");
    expect(codes).toContain("multi-mention-elements");
    expect(codes).toContain("opening-sound");
    expect(codes).toContain("closing-sound");
    expect(codes).not.toContain("all-scenes-covered");
    const text = report().observations.map((o) => o.message).join(" ");
    expect(text).not.toMatch(
      /\bshould\b|\bconsider\b|\brecommend\b|\bgrade\b/i);
  });
});

describe("classifyScreenplaySoundText", () => {
  it("reads declared labels with their detail as written", () => {
    const [sfx] = classifyScreenplaySoundText(
      "SFX: a distant siren");
    expect(sfx).toMatchObject({
      category: "sfx",
      evidence: "SFX:",
      label: "sfx",
      detail: "a distant siren",
      form: "declared",
      casing: "uppercase",
    });
    const [cue] = classifyScreenplaySoundText(
      "MUSIC CUE - the harbor theme");
    expect(cue).toMatchObject({
      category: "music-cue",
      label: "music cue",
      detail: "the harbor theme",
    });
    const [sound] = classifyScreenplaySoundText(
      "SOUND: rain on tin");
    expect(sound).toMatchObject({
      category: "sound-cue",
      label: "sound",
      detail: "rain on tin",
    });
  });

  it("keeps needle-drop wording exactly as written", () => {
    const matches = classifyScreenplaySoundText(
      "NEEDLE DROP: \"Blue Suede\" then a record scratch, " +
        "and she drops the needle again.");
    expect(matches.map((m) => [m.evidence, m.category])).toEqual([
      ["NEEDLE DROP", "needle-drop"],
      ["record scratch", "needle-drop"],
      ["drops the needle", "needle-drop"],
    ]);
    expect(matches[0].detail).toBe("\"Blue Suede\"");
    expect(matches[2].verb).toBe("drop");
  });

  it("reads silence wording in declaration and prose", () => {
    const matches = classifyScreenplaySoundText(
      "Dead silence. Mara waits as silence falls, then no sound.");
    expect(matches.map((m) => [m.evidence, m.form])).toEqual([
      ["Dead silence", "declared"],
      ["silence falls", "prose"],
      ["no sound", "prose"],
    ]);
    expect(matches[0].modifiers).toEqual(["dead"]);
    expect(matches[1].verb).toBe("fall");
    const [beat] = classifyScreenplaySoundText(
      "A beat of silence before she answers.");
    expect(beat.category).toBe("silence");
  });

  it("reads off-screen sound, and fences a bare look off-screen", () => {
    const matches = classifyScreenplaySoundText(
      "An off-screen sound, then a voice from off-screen.");
    expect(matches.map((m) => m.category)).toEqual([
      "off-screen-sound", "off-screen-sound",
    ]);
    expect(matches.every((m) => m.spatial === "off-screen"))
      .toBe(true);
    // Mid-sentence bare "off-screen" directs a look: fenced out.
    expect(classifyScreenplaySoundText(
      "Mara looks off-screen and waits.")).toEqual([]);
    // As a declaration it is read as written.
    const [declared] = classifyScreenplaySoundText(
      "OFF-SCREEN: a siren wails.");
    expect(declared).toMatchObject({
      category: "off-screen-sound",
      detail: "a siren wails",
      spatial: "off-screen",
    });
    const [os] = classifyScreenplaySoundText(
      "A bell tolls O.S. twice.");
    expect(os).toMatchObject({
      category: "off-screen-sound",
      label: "o.s.",
      spatial: "off-screen",
    });
  });

  it("reads source wording: diegetic, non-diegetic, source, score", () => {
    const matches = classifyScreenplaySoundText(
      "Source music from the radio; non-diegetic music under " +
        "it; the film score takes over.");
    expect(matches.map((m) => [m.category, m.source])).toEqual([
      ["source-music", "source"],
      ["music-cue", "non-diegetic"],
      ["score", "score"],
    ]);
    const [diegetic] = classifyScreenplaySoundText(
      "Diegetic music spills from the bar.");
    expect(diegetic).toMatchObject({
      category: "source-music",
      source: "diegetic",
      form: "declared",
    });
    const [song] = classifyScreenplaySoundText(
      "SONG: \"Harbor Light\"");
    expect(song).toMatchObject({
      category: "source-music",
      label: "song",
      source: "source",
      detail: "\"Harbor Light\"",
    });
  });

  it("reads level moves only with their sound subject", () => {
    const matches = classifyScreenplaySoundText(
      "The music cuts out. Then the sound drops out, the " +
        "score swells, and the music fades in.");
    expect(matches.map((m) => [m.category, m.verb])).toEqual([
      ["dropout", "cut"],
      ["dropout", "drop"],
      ["swell", "swell"],
      ["audio-fade", "fade"],
    ]);
    // A bare "cuts out" with no sound subject is not read.
    expect(classifyScreenplaySoundText(
      "He cuts out early and leaves.")).toEqual([]);
    const [fade] = classifyScreenplaySoundText(
      "Fade in the music over the harbor.");
    expect(fade).toMatchObject({
      category: "audio-fade",
      verb: "fade",
      form: "declared",
    });
  });

  it("reads ambience, stinger, and treatment wording", () => {
    const matches = classifyScreenplaySoundText(
      "Room tone and walla under a musical sting; her " +
        "muffled voice echoes in the stairwell.");
    expect(matches.map((m) => m.category)).toEqual([
      "ambience", "ambience", "stinger", "sound-treatment",
    ]);
    expect(matches[3].modifiers).toEqual(["muffled"]);
    const [reverb] = classifyScreenplaySoundText(
      "A long reverb tail hangs in the hall.");
    expect(reverb.category).toBe("sound-treatment");
  });

  it("reads written sounds as written, fenced when bare", () => {
    const matches = classifyScreenplaySoundText(
      "BANG! Then a soft thud! and CRASH of glass.");
    expect(matches.map((m) => [m.evidence, m.category])).toEqual([
      ["BANG!", "written-sound"],
      ["thud!", "written-sound"],
      ["CRASH", "written-sound"],
    ]);
    expect(matches[1].modifiers).toEqual(["soft"]);
    // Bare lowercase "crash" is an ordinary verb here.
    expect(classifyScreenplaySoundText(
      "The waves crash against the pier.")).toEqual([]);
  });

  it("generic references count unless turned off", () => {
    const text = "We hear the sound of rain. MUSIC CUE - theme.";
    const withGeneric = classifyScreenplaySoundText(text);
    expect(withGeneric.map((m) => m.category)).toEqual([
      "sound-mention", "sound-mention", "music-cue",
    ]);
    expect(withGeneric[1].detail).toBe("rain");
    const without = classifyScreenplaySoundText(text,
      { includeGenericSoundMentions: false });
    expect(without.map((m) => m.category)).toEqual(["music-cue"]);
  });

  it("bare labels count only in uppercase", () => {
    expect(classifyScreenplaySoundText(
      "The music in the hall is soft.")).toEqual([]);
    const [music] = classifyScreenplaySoundText(
      "MUSIC over the harbor at dawn.");
    expect(music).toMatchObject({
      category: "music-cue",
      label: "music",
      casing: "uppercase",
    });
    expect(classifyScreenplaySoundText(
      "She will score the winning goal.")).toEqual([]);
    const [score] = classifyScreenplaySoundText(
      "SCORE - strings and piano.");
    expect(score).toMatchObject({
      category: "score",
      label: "score",
      detail: "strings and piano",
    });
  });

  it("longer phrases win over overlapping shorter ones", () => {
    const matches = classifyScreenplaySoundText(
      "MUSIC CUE: theme. Dead silence. An off-screen sound.");
    expect(matches).toHaveLength(3);
    expect(matches.map((m) => m.evidence)).toEqual([
      "MUSIC CUE:", "Dead silence", "off-screen sound",
    ]);
  });

  it("centred placement declares; spans survive notes and emphasis", () => {
    const [centered] = classifyScreenplaySoundText(
      "silence", { elementType: "centered" });
    expect(centered.form).toBe("declared");
    const text = "Then **SFX:** thunder [[check level]] rolls in.";
    const [sfx] = classifyScreenplaySoundText(text);
    expect(sfx.category).toBe("sfx");
    expect(text.slice(sfx.start, sfx.end)).toBe(sfx.evidence);
    expect(sfx.detail).toBe("thunder rolls in");
    // Sound words inside an inline note do not print.
    expect(classifyScreenplaySoundText(
      "Mara waits [[add MUSIC CUE here]] by the door.")).toEqual([]);
  });

  it("spatial wording is read just after the mention", () => {
    const [sfx] = classifyScreenplaySoundText(
      "SFX: a siren outside the window.");
    expect(sfx.spatial).toBe("outside");
    const [cue] = classifyScreenplaySoundText(
      "MUSIC CUE - theme over the credits.");
    expect(cue.spatial).toBeNull();
  });
});

describe("report edges and options", () => {
  it("empty script reports zeroes and nulls", () => {
    const result = buildScreenplaySoundDepthReport(
      { titlePage: [], elements: [] });
    expect(result.summary).toMatchObject({
      elements: 0,
      scenes: 0,
      mentions: 0,
      sceneCoverage: 0,
      mentionsPerScene: null,
      firstMention: null,
      leadingElements: null,
      meanGapElements: null,
    });
    expect(result.observations.map((o) => o.code))
      .toContain("empty-script");
    expect(result.sceneCoverage).toEqual([]);
    expect(result.thirds).toHaveLength(3);
  });

  it("no scenes: mentions sit in no-scenes placement", () => {
    const script: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "action", text: "SFX: thunder. Silence." },
        { type: "centered", text: "MUSIC CUE" },
      ],
    };
    const result = buildScreenplaySoundDepthReport(script);
    expect(result.summary.mentions).toBe(3);
    expect(result.summary.noScenes).toBe(3);
    expect(result.mentions.every(
      (m) => m.placement === "no-scenes" && m.sceneIndex === null))
      .toBe(true);
    expect(result.observations.map((o) => o.code))
      .toContain("no-scenes");
  });

  it("prelude-only sound covers no scene", () => {
    const script: ScreenplayScript = {
      titlePage: [],
      elements: [
        { type: "centered", text: "MUSIC CUE" },
        { type: "scene_heading", text: "INT. ROOM - DAY" },
        { type: "action", text: "Mara waits by the window." },
      ],
    };
    const result = buildScreenplaySoundDepthReport(script);
    expect(result.summary).toMatchObject({
      mentions: 1,
      prelude: 1,
      scenesWithSound: 0,
      sceneCoverage: 0,
    });
    expect(result.observations.map((o) => o.code))
      .toContain("no-scene-covered");
  });

  it("long uncovered run observation honours the threshold", () => {
    const elements: ScreenplayScript["elements"] = [
      { type: "scene_heading", text: "INT. A - DAY" },
      { type: "action", text: "SFX: a bell." },
    ];
    for (let i = 0; i < 4; i += 1) {
      elements.push(
        { type: "scene_heading", text: `INT. ROOM ${i} - DAY` },
        { type: "action", text: "Mara waits." });
    }
    const script: ScreenplayScript = { titlePage: [], elements };
    const result = buildScreenplaySoundDepthReport(script);
    expect(result.summary.longestUncoveredRun).toBe(4);
    expect(result.observations.map((o) => o.code))
      .toContain("long-uncovered-run");
    const raised = buildScreenplaySoundDepthReport(script,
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
          text: "We hear rain. SFX: thunder." },
      ],
    };
    const withGeneric = buildScreenplaySoundDepthReport(script);
    expect(withGeneric.summary.mentions).toBe(2);
    expect(withGeneric.summary.genericMentions).toBe(1);
    const without = buildScreenplaySoundDepthReport(script,
      { includeGenericSoundMentions: false });
    expect(without.summary.mentions).toBe(1);
    expect(without.summary.genericMentions).toBe(0);
    expect(without.method.join(" ")).toContain("not counted");
  });

  it("extract helpers return mentions and coverage", () => {
    expect(extractScreenplaySoundCues(SCRIPT)).toHaveLength(14);
    const coverage = extractScreenplaySoundSceneCoverage(SCRIPT);
    expect(coverage.map((scene) => scene.hasSoundCue))
      .toEqual([true, true, false, true]);
  });

  it("does not mutate the input script", () => {
    const before = JSON.stringify(SCRIPT);
    buildScreenplaySoundDepthReport(SCRIPT);
    expect(JSON.stringify(SCRIPT)).toBe(before);
  });

  it("reads a parsed Fountain script end to end", () => {
    const script = parseFountain([
      "INT. LIGHTHOUSE - NIGHT",
      "",
      "SFX: a distant siren. The music fades out.",
      "",
      "MARA",
      "Play the MUSIC CUE now.",
      "",
      "EXT. HARBOR - DAWN",
      "",
      "Dead silence over the water.",
      "",
    ].join("\n"));
    const result = buildScreenplaySoundDepthReport(script);
    expect(result.summary.scenes).toBe(2);
    expect(result.mentions.map((m) => m.category))
      .toEqual(["sfx", "audio-fade", "silence"]);
    expect(result.summary.sceneCoverage).toBe(1);
    expect(result.observations.map((o) => o.code))
      .toContain("all-scenes-covered");
  });
});

describe("lexicon, excerpt, and rendering", () => {
  it("category defs cover every category with examples", () => {
    expect(SCREENPLAY_SOUND_CATEGORY_DEFS.map((def) => def.category))
      .toEqual([...SCREENPLAY_SOUND_CATEGORIES]);
    for (const def of SCREENPLAY_SOUND_CATEGORY_DEFS) {
      expect(def.examples.length).toBeGreaterThan(0);
      for (const example of def.examples) {
        const matches = classifyScreenplaySoundText(example);
        expect(matches.some((m) => m.category === def.category),
          `${def.category} example ${example}`).toBe(true);
      }
    }
    expect(SCREENPLAY_SOUND_SOURCES).toContain("diegetic");
    expect(SCREENPLAY_SOUND_SPATIAL).toContain("off-screen");
  });

  it("lexicon phrases classify into their stated category", () => {
    for (const phraseEntry of SCREENPLAY_SOUND_PHRASES) {
      for (const phrase of phraseEntry.phrases) {
        const written = phraseEntry.uppercaseOnly ||
            phraseEntry.declaredOnly
          ? phrase.toUpperCase()
          : phrase;
        const matches = classifyScreenplaySoundText(
          `Then ${written} here.`);
        // Sentence position can fence declared-only phrases out;
        // those are checked at element start instead.
        const atStart = classifyScreenplaySoundText(
          `${written} here.`);
        const found = [...matches, ...atStart].some(
          (m) => m.category === phraseEntry.category);
        expect(found, `${phraseEntry.category}: ${phrase}`).toBe(true);
      }
    }
    expect(SCREENPLAY_SOUND_VERBS.length).toBeGreaterThan(20);
  });

  it("excerpt strips notes and emphasis and truncates", () => {
    expect(screenplaySoundExcerpt(
      "SFX: **thunder** [[note]]  rolls in."))
      .toBe("SFX: thunder rolls in.");
    const long = screenplaySoundExcerpt("word ".repeat(60), 40);
    expect(long.length).toBeLessThanOrEqual(40);
    expect(long.endsWith("…")).toBe(true);
  });

  it("renders a descriptive markdown sheet", () => {
    const sheet = renderScreenplaySoundDepthReport(report());
    expect(sheet).toContain("# Sound depth");
    expect(sheet).toContain("Scenes with sound cues: 3 of 4 (75%)");
    expect(sheet).toContain("| Silence | 3 |");
    expect(sheet).toContain("## Scene coverage");
    expect(sheet).toContain("INT. LIGHTHOUSE - DAY");
    expect(sheet).toContain("## Method");
    expect(sheet).not.toMatch(
      /\bshould\b|\bconsider\b|\brecommend\b|\bgrade\b/i);
    const capped = renderScreenplaySoundDepthReport(report(),
      { maxMentions: 2, maxScenes: 1 });
    expect(capped).toContain("…and 12 more mention(s).");
    expect(capped).toContain("…and 3 more scene(s).");
    const empty = renderScreenplaySoundDepthReport(
      buildScreenplaySoundDepthReport({ titlePage: [], elements: [] }));
    expect(empty).toContain("No sound language");
    expect(empty).toContain("No scenes in the script.");
  });
});
