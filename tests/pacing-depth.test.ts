// VersoPad wave13 lane3 — scene pacing (descriptive): length bands
// relative to the document's own median, sentence cadence, dialogue
// and paragraph density, sequence rhythm (transitions, runs,
// segments), writer intended-tempo tags, and revision comparison.
// Pure model; fixtures are hand-counted so the arithmetic is
// checked, not just the shapes. No composite pace score exists to
// assert — each axis is checked on its own.
import { describe, expect, it } from "vitest";
import {
  analyzeScenePacing,
  classifyDialogueDensity,
  classifyParagraphDensity,
  classifySceneLengthBand,
  classifySentenceCadence,
  compareScenePacing,
  countPacingDialogueWords,
  countPacingWords,
  measurePacingText,
  pacingPercentile,
  pacingScenesFromSections,
  pacingTagCoverage,
  removePacingTag,
  sanitizePacingTag,
  sanitizePacingTags,
  sanitizeScenePacingScene,
  sanitizeScenePacingScenes,
  sentenceLengthBucket,
  splitPacingParagraphs,
  splitPacingSentences,
  upsertPacingTag,
  type PacingTag,
  type ScenePacingScene,
} from "../src/story/pacingDepth";

const scene = (
  id: string,
  extra: Partial<ScenePacingScene> = {},
): ScenePacingScene => ({
  id, title: id.toUpperCase(), chapterId: null, kind: "",
  text: "", wordCount: null, dialogueWordCount: null, beatCount: null,
  ...extra,
});
const sized = (id: string, words: number): ScenePacingScene =>
  scene(id, { wordCount: words });

/** 100/200/300/400/1000 words: median 300, mean 400, total 2000. */
const lengthDoc = (): ScenePacingScene[] => [
  sized("s1", 100), sized("s2", 200), sized("s3", 300),
  sized("s4", 400), sized("s5", 1000),
];

describe("classifiers: bands, cadence, densities, buckets", () => {
  it("bands scene length against the median, boundaries included", () => {
    expect(classifySceneLengthBand(0, 300)).toBe("empty");
    expect(classifySceneLengthBand(149, 300)).toBe("brief");
    expect(classifySceneLengthBand(150, 300)).toBe("compact"); // 0.5×
    expect(classifySceneLengthBand(254, 300)).toBe("compact");
    expect(classifySceneLengthBand(255, 300)).toBe("typical"); // 0.85×
    expect(classifySceneLengthBand(354, 300)).toBe("typical"); // 1.18×
    expect(classifySceneLengthBand(355, 300)).toBe("extended");
    expect(classifySceneLengthBand(599, 300)).toBe("extended");
    expect(classifySceneLengthBand(600, 300)).toBe("expansive"); // 2×
    // A zero/absent median: any written scene stands out against it.
    expect(classifySceneLengthBand(10, 0)).toBe("expansive");
    expect(classifySceneLengthBand(10, null)).toBe("expansive");
  });

  it("bands cadence and densities by their stated thresholds", () => {
    expect(classifySentenceCadence(null)).toBeNull();
    expect(classifySentenceCadence(7)).toBe("staccato");
    expect(classifySentenceCadence(7.1)).toBe("brisk");
    expect(classifySentenceCadence(12)).toBe("brisk");
    expect(classifySentenceCadence(20)).toBe("measured");
    expect(classifySentenceCadence(30)).toBe("flowing");
    expect(classifySentenceCadence(30.1)).toBe("sweeping");

    expect(classifyDialogueDensity(null)).toBe("unknown");
    expect(classifyDialogueDensity(0)).toBe("no-dialogue");
    expect(classifyDialogueDensity(0.14)).toBe("sparse");
    expect(classifyDialogueDensity(0.15)).toBe("mixed");
    expect(classifyDialogueDensity(0.4)).toBe("dialogue-led");
    expect(classifyDialogueDensity(0.7)).toBe("dialogue-dominant");

    expect(classifyParagraphDensity(null)).toBeNull();
    expect(classifyParagraphDensity(25)).toBe("airy");
    expect(classifyParagraphDensity(60)).toBe("open");
    expect(classifyParagraphDensity(120)).toBe("dense");
    expect(classifyParagraphDensity(121)).toBe("sustained");

    expect(sentenceLengthBucket(5)).toBe("fragment");
    expect(sentenceLengthBucket(6)).toBe("short");
    expect(sentenceLengthBucket(13)).toBe("medium");
    expect(sentenceLengthBucket(26)).toBe("long");
    expect(sentenceLengthBucket(41)).toBe("very-long");
  });

  it("percentiles interpolate between closest ranks", () => {
    expect(pacingPercentile([], 50)).toBeNull();
    expect(pacingPercentile([10], 75)).toBe(10);
    expect(pacingPercentile([40, 10, 30, 20], 0)).toBe(10);
    expect(pacingPercentile([10, 20, 30, 40], 25)).toBe(17.5);
    expect(pacingPercentile([10, 20, 30, 40], 50)).toBe(25);
    expect(pacingPercentile([10, 20, 30, 40], 75)).toBe(32.5);
    expect(pacingPercentile([10, 20, 30, 40], 100)).toBe(40);
  });
});

describe("text measurement: words, sentences, dialogue", () => {
  it("counts words with contractions once and numbers split", () => {
    expect(countPacingWords("Don't count 3.5 twice—really.")).toBe(6);
    expect(countPacingWords("")).toBe(0);
    expect(splitPacingParagraphs("One.\n\n\nTwo.\nStill two."))
      .toEqual(["One.", "Two.\nStill two."]);
  });

  it("splits sentences: tags, abbreviations, initials, decimals", () => {
    expect(splitPacingSentences('"What?" she asked. "Nothing."'))
      .toEqual(['"What?" she asked.', '"Nothing."']);
    // Capitalized attribution stays in the sentence; an action does not.
    expect(splitPacingSentences('"Now?" Tomas asked. Rain fell.'))
      .toEqual(['"Now?" Tomas asked.', "Rain fell."]);
    expect(splitPacingSentences('"Now?" Tomas left.')).toHaveLength(2);
    expect(splitPacingSentences('"Go." Said Mara.')).toHaveLength(1);
    expect(splitPacingSentences(
      "Dr. Mara met J. R. Ellis at 3.5 past noon. She left."))
      .toHaveLength(2);
    expect(splitPacingSentences("Fruit, e.g. apples, fell. Snow came."))
      .toHaveLength(2);
    // Documented limit: a sentence ending in a dotted acronym merges.
    expect(splitPacingSentences("He lives in the U.S. He left."))
      .toHaveLength(1);
  });

  it("splits sentences: ellipses, fragments, paragraph bounds", () => {
    expect(splitPacingSentences('"Nothing..." He turned away'))
      .toEqual(['"Nothing..."', "He turned away"]);
    expect(splitPacingSentences("Wait... then go. Now.")).toHaveLength(2);
    expect(splitPacingSentences("Chapter One\n\nRain fell"))
      .toEqual(["Chapter One", "Rain fell"]);
    expect(splitPacingSentences("...")).toEqual([]);
    expect(splitPacingSentences("Rain. ... Snow.")).toHaveLength(2);
    expect(splitPacingSentences("")).toEqual([]);
  });

  it("counts dialogue words: quotes, unclosed, opt-in forms", () => {
    expect(countPacingDialogueWords("“We go,” she said. “Now.”")).toBe(3);
    expect(countPacingDialogueWords('"We go now')).toBe(3);
    expect(countPacingDialogueWords("Rain fell.")).toBe(0);
    const single = "‘We go,’ she said.";
    expect(countPacingDialogueWords(single)).toBe(0);
    expect(countPacingDialogueWords(single, { singleQuoteDialogue: true }))
      .toBe(2);
    const dash = "—We go now.\n\nRain fell.";
    expect(countPacingDialogueWords(dash)).toBe(0);
    expect(countPacingDialogueWords(dash, { emDashDialogue: true })).toBe(3);
  });

  it("measures a hand-counted scene exactly", () => {
    // 16 words; paragraphs 13 + 3; sentences 5, 8, 3; dialogue 3 + 1.
    const measure = measurePacingText(
      '"We go now," Mara said. The rain hammered the tin roof ' +
      'above them.\n\n"Now?" Tomas asked.');
    expect(measure).toMatchObject({
      words: 16, paragraphs: 2, sentences: 3, lines: 2,
      dialogueWords: 4, questions: 1, exclamations: 0, ellipses: 0,
    });
    expect(measure.paragraphWordCounts).toEqual([13, 3]);
    expect(measure.sentenceWordCounts).toEqual([5, 8, 3]);
    expect(measure.sentenceBuckets).toEqual({
      fragment: 2, short: 1, medium: 0, long: 0, "very-long": 0,
    });
  });

  it("counts question/exclamation/ellipsis marks", () => {
    const measure = measurePacingText("What?! Wait... Go!");
    expect(measure).toMatchObject({
      words: 3, sentences: 3, questions: 1, exclamations: 2, ellipses: 1,
    });
  });
});

describe("scene inputs: sanitize and section adapter", () => {
  it("sanitizes scenes, keeps empty ones, drops unusable ones", () => {
    expect(sanitizeScenePacingScene({ text: "Hi." })).toBeNull();
    expect(sanitizeScenePacingScene("junk")).toBeNull();
    expect(sanitizeScenePacingScene({ id: " s1 " })).toMatchObject({
      id: "s1", title: "", chapterId: null, kind: "", text: "",
      wordCount: null, dialogueWordCount: null, beatCount: null,
    });
    expect(sanitizeScenePacingScene({
      id: "s2", kind: "Action", wordCount: 120.9,
      dialogueWordCount: -5, beatCount: 6,
    })).toMatchObject({
      kind: "action", wordCount: 120, dialogueWordCount: null,
      beatCount: 6,
    });
  });

  it("keeps the first of duplicate ids and reports the rest", () => {
    const { scenes, dropped, duplicateIds } = sanitizeScenePacingScenes([
      { id: "s1", wordCount: 100 },
      { id: "s1", wordCount: 999 },
      { wordCount: 5 },
      { id: "s2", wordCount: 200 },
    ]);
    expect(scenes.map((s) => [s.id, s.wordCount]))
      .toEqual([["s1", 100], ["s2", 200]]);
    expect(dropped).toBe(2);
    expect(duplicateIds).toEqual(["s1"]);
    expect(sanitizeScenePacingScenes("nope"))
      .toEqual({ scenes: [], dropped: 0, duplicateIds: [] });
  });

  it("builds scenes from sections, keeping textless slots", () => {
    const scenes = pacingScenesFromSections(
      [
        { id: "a", title: "Opening", chapterId: "ch1", kind: "action" },
        { id: "b", title: "Unwritten" },
      ],
      { a: "Rain fell hard." },
      { wordCounts: { b: 450 }, beatCounts: { a: 2 } },
    );
    expect(scenes).toHaveLength(2);
    expect(scenes[0]).toMatchObject({
      id: "a", chapterId: "ch1", kind: "action", beatCount: 2,
    });
    expect(scenes[1]).toMatchObject({ id: "b", text: "", wordCount: 450 });
  });
});

describe("analyzeScenePacing: length distribution", () => {
  it("reports median-relative bands and distribution statistics", () => {
    const report = analyzeScenePacing(lengthDoc());
    expect(report).toMatchObject({
      sceneCount: 5, totalWords: 2000, scenesWithText: 0,
      scenesWithSuppliedCountOnly: 5, emptySceneIds: [],
      meanSceneWords: 400, medianSceneWords: 300,
      minSceneWords: 100, maxSceneWords: 1000,
      p25SceneWords: 200, p75SceneWords: 400,
      sceneWordsStdDev: 316.23, coefficientOfVariation: 0.7906,
      longestScene: { sceneId: "s5", words: 1000 },
      shortestNonEmptyScene: { sceneId: "s1", words: 100 },
      estimatedReadingMinutes: 10, wordsPerMinute: 200,
    });
    expect(report.entries.map((e) => e.lengthBand)).toEqual([
      "brief", "compact", "typical", "extended", "expansive",
    ]);
    expect(report.bandCounts).toEqual([
      { band: "empty", scenes: 0, words: 0 },
      { band: "brief", scenes: 1, words: 100 },
      { band: "compact", scenes: 1, words: 200 },
      { band: "typical", scenes: 1, words: 300 },
      { band: "extended", scenes: 1, words: 400 },
      { band: "expansive", scenes: 1, words: 1000 },
    ]);
    // IQR fences: 200 − 300 .. 400 + 300, so only s5 sits outside.
    expect(report.entries.map((e) => e.lengthOutlier))
      .toEqual([null, null, null, null, "above-iqr"]);
  });

  it("places each scene in the document by cumulative words", () => {
    const report = analyzeScenePacing(lengthDoc());
    const s3 = report.entries[2];
    expect(s3).toMatchObject({
      wordShare: 0.15, cumulativeWordsBefore: 300,
      cumulativeWordsAfter: 600, startPosition: 0.15,
      endPosition: 0.3, midpointPosition: 0.225,
      ratioToMedianWords: 1, ratioToMeanWords: 0.75,
      estimatedReadingMinutes: 1.5,
    });
    expect(report.entries[4].endPosition).toBe(1);
    expect(report.entries.map((e) => e.wordShare))
      .toEqual([0.05, 0.1, 0.15, 0.2, 0.5]);
  });

  it("supplied-count scenes leave cadence/dialogue honestly unknown", () => {
    const report = analyzeScenePacing(lengthDoc());
    expect(report.entries[0]).toMatchObject({
      hasText: false, paragraphs: null, sentences: null, cadence: null,
      paragraphDensity: null, dialogueWords: null, dialogueShare: null,
      dialogueSource: "unknown", dialogueDensity: "unknown",
    });
    expect(report.dialogueShare).toBeNull();
    expect(report.dialogueCoverage).toBe(0);
    expect(report.meanSentenceWords).toBeNull();
    expect(report.notes.map((n) => n.code)).toContain(
      "pacing-dialogue-unknown");
    expect(report.notes.map((n) => n.code)).toContain(
      "pacing-supplied-count-only");
  });

  it("honours a custom reading ruler, clamped", () => {
    expect(analyzeScenePacing(lengthDoc(), { wordsPerMinute: 100 })
      .estimatedReadingMinutes).toBe(20);
    expect(analyzeScenePacing(lengthDoc(), { wordsPerMinute: 5 })
      .wordsPerMinute).toBe(50);
  });
});

describe("analyzeScenePacing: measured text scenes", () => {
  const textScene = scene("t1", {
    title: "Platform",
    text: '"We go now," Mara said. The rain hammered the tin roof ' +
      'above them.\n\n"Now?" Tomas asked.',
  });

  it("derives cadence, densities, and grain from the text", () => {
    const report = analyzeScenePacing([textScene]);
    expect(report.entries[0]).toMatchObject({
      words: 16, hasText: true, paragraphs: 2,
      meanParagraphWords: 8, medianParagraphWords: 8,
      longestParagraphWords: 13, paragraphDensity: "airy",
      sentences: 3, meanSentenceWords: 5.33, medianSentenceWords: 5,
      longestSentenceWords: 8, cadence: "staccato", lines: 2,
      dialogueWords: 4, dialogueShare: 0.25,
      dialogueSource: "quoted", dialogueDensity: "mixed",
      questions: 1, paragraphBreaksPer1000Words: 62.5,
      sentencesPer1000Words: 187.5,
    });
    expect(report).toMatchObject({
      totalParagraphs: 2, totalSentences: 3,
      meanSentenceWords: 5.33, medianSentenceWords: 5,
      dialogueWords: 4, dialogueKnownWords: 16, dialogueShare: 0.25,
      dialogueCoverage: 1,
    });
    expect(report.sentenceBuckets.fragment).toBe(2);
    expect(report.notes.map((n) => n.code))
      .toContain("pacing-small-sample");
  });

  it("measured text wins over a supplied word count", () => {
    const report = analyzeScenePacing([
      scene("t1", { text: "Rain fell.", wordCount: 9999 }),
    ]);
    expect(report.totalWords).toBe(2);
    expect(report.scenesWithSuppliedCountOnly).toBe(0);
  });

  it("supplied dialogue overrides quotes and clamps to scene length", () => {
    const report = analyzeScenePacing([
      scene("a", { wordCount: 100, dialogueWordCount: 30 }),
      scene("b", { wordCount: 100, dialogueWordCount: 150 }),
    ]);
    expect(report.entries[0]).toMatchObject({
      dialogueWords: 30, dialogueShare: 0.3,
      dialogueSource: "supplied", dialogueDensity: "mixed",
    });
    expect(report.entries[1]).toMatchObject({
      dialogueWords: 100, dialogueShare: 1,
      dialogueDensity: "dialogue-dominant",
    });
    expect(report.notes.map((n) => n.code))
      .toContain("pacing-dialogue-clamped");
  });

  it("dialogue totals exclude unknown scenes from the denominator", () => {
    // 16 measured words (4 dialogue) + 84 unmeasured words.
    const report = analyzeScenePacing([textScene, sized("big", 84)]);
    expect(report.totalWords).toBe(100);
    expect(report.dialogueKnownWords).toBe(16);
    expect(report.dialogueShare).toBe(0.25);
    expect(report.dialogueCoverage).toBe(0.16);
    expect(report.medianSceneWords).toBe(50);
    expect(report.entries.map((e) => e.lengthBand))
      .toEqual(["brief", "extended"]);
  });

  it("words per beat only where beats were supplied", () => {
    const report = analyzeScenePacing([
      scene("a", { wordCount: 300, beatCount: 6 }),
      scene("b", { wordCount: 500 }),
    ]);
    expect(report.entries[0].wordsPerBeat).toBe(50);
    expect(report.entries[1].wordsPerBeat).toBeNull();
    expect(report.totalBeats).toBe(6);
    // Denominator is the beat-counted scenes' words, not the total.
    expect(report.wordsPerBeat).toBe(50);
    expect(analyzeScenePacing(lengthDoc()).totalBeats).toBeNull();
  });
});

describe("analyzeScenePacing: sequence rhythm", () => {
  it("classifies transitions and counts side changes", () => {
    const report = analyzeScenePacing(lengthDoc());
    expect(report.transitions.map((t) => [t.fromSceneId, t.toSceneId,
      t.wordDelta, t.wordRatio, t.change])).toEqual([
      ["s1", "s2", 100, 2, "surge"],
      ["s2", "s3", 100, 1.5, "step-up"],
      ["s3", "s4", 100, 1.3333, "step-up"],
      ["s4", "s5", 600, 2.5, "surge"],
    ]);
    expect(report.sideChanges).toBe(2);
    expect(report.transitionCounts).toContainEqual(
      { change: "surge", count: 2 });
    expect(report.transitions[0].cadenceChanged).toBeNull();
    expect(report.transitions[0].dialogueShareDelta).toBeNull();
  });

  it("runs group consecutive scenes by length side", () => {
    const report = analyzeScenePacing(lengthDoc());
    expect(report.runs.map((r) => [r.side, r.sceneIds, r.words])).toEqual([
      ["short-side", ["s1", "s2"], 300],
      ["typical", ["s3"], 300],
      ["long-side", ["s4", "s5"], 1400],
    ]);
    expect(report.longestShortSideRun?.sceneCount).toBe(2);
    expect(report.longestLongSideRun?.wordShare).toBe(0.7);
  });

  it("profiles quarters by scene count, remainder first", () => {
    const report = analyzeScenePacing(lengthDoc());
    expect(report.segments.map((s) => [s.label, s.sceneIds, s.words,
      s.wordShare])).toEqual([
      ["Quarter 1", ["s1", "s2"], 300, 0.15],
      ["Quarter 2", ["s3"], 300, 0.15],
      ["Quarter 3", ["s4"], 400, 0.2],
      ["Quarter 4", ["s5"], 1000, 0.5],
    ]);
    expect(report.segments[0]).toMatchObject({
      meanSceneWords: 150, medianSceneWords: 150, briefScenes: 1,
      dialogueShare: null, meanSentenceWords: null,
    });
    expect(report.observations.some(
      (o) => o.includes("Quarter 4 holds 50%"))).toBe(true);
  });

  it("brief-then-long runs and thirds read as stretches", () => {
    const report = analyzeScenePacing(
      [10, 10, 10, 100, 100, 100].map((w, i) => sized(`s${i}`, w)),
      { segmentCount: 3 });
    expect(report.medianSceneWords).toBe(55);
    expect(report.longestShortSideRun?.sceneCount).toBe(3);
    expect(report.longestLongSideRun?.sceneCount).toBe(3);
    expect(report.segments.map((s) => [s.label, s.words, s.wordShare]))
      .toEqual([
        ["Third 1", 20, 0.0606],
        ["Third 2", 110, 0.3333],
        ["Third 3", 200, 0.6061],
      ]);
    expect(report.observations.some(
      (o) => o.includes("run of 3 short-side scenes"))).toBe(true);
    expect(report.observations.some(
      (o) => o.includes("run of 3 long-side scenes"))).toBe(true);
  });

  it("empty scenes keep their slot and shape transitions", () => {
    const report = analyzeScenePacing(
      [sized("a", 0), sized("b", 100), sized("c", 100)]);
    expect(report.medianSceneWords).toBe(100);
    expect(report.entries.map((e) => e.lengthBand))
      .toEqual(["empty", "typical", "typical"]);
    expect(report.emptySceneIds).toEqual(["a"]);
    expect(report.transitions.map((t) => t.change))
      .toEqual(["from-empty", "level"]);
    expect(report.transitions[0].wordRatio).toBeNull();
    expect(report.notes.map((n) => n.code))
      .toContain("pacing-empty-scenes");
  });

  it("chapter and kind tables preserve first-appearance order", () => {
    const report = analyzeScenePacing([
      scene("s1", { wordCount: 100, chapterId: "ch1", kind: "action" }),
      scene("s2", { wordCount: 200, chapterId: "ch1", kind: "action" }),
      scene("s3", { wordCount: 300, chapterId: "ch2", kind: "reflection" }),
      scene("s4", { wordCount: 400, chapterId: "ch2" }),
      scene("s5", { wordCount: 1000, kind: "action" }),
    ]);
    expect(report.byChapter.map((g) => [g.key, g.sceneCount, g.words]))
      .toEqual([["ch1", 2, 300], ["ch2", 2, 700], [null, 1, 1000]]);
    expect(report.byChapter[0]).toMatchObject({
      wordShare: 0.15, meanSceneWords: 150, briefScenes: 1,
      firstSceneId: "s1", lastSceneId: "s2",
    });
    expect(report.byKind.map((g) => [g.key, g.sceneIds, g.words]))
      .toEqual([
        ["action", ["s1", "s2", "s5"], 1300],
        ["reflection", ["s3"], 300],
        [null, ["s4"], 400],
      ]);
  });

  it("an empty document reports nulls, not zeroes dressed as data", () => {
    const report = analyzeScenePacing([]);
    expect(report).toMatchObject({
      sceneCount: 0, totalWords: 0, meanSceneWords: null,
      medianSceneWords: null, longestScene: null,
      dialogueShare: null, segments: [], transitions: [], runs: [],
      tagCoverage: null,
    });
    expect(report.observations[0]).toContain("No scenes");
  });

  it("duplicate ids in analysis keep the first and are noted", () => {
    const report = analyzeScenePacing([sized("s1", 100), sized("s1", 999)]);
    expect(report.sceneCount).toBe(1);
    expect(report.totalWords).toBe(100);
    expect(report.notes.map((n) => n.code))
      .toContain("pacing-duplicate-scene-ids");
  });
});

describe("writer intended-tempo tags", () => {
  const tag = (
    sceneId: string, intendedTempo: string,
  ): PacingTag => ({
    sceneId, intendedTempo, note: "", createdAt: 0, updatedAt: 0,
  });

  it("sanitizes tags; a later tag for a scene replaces the earlier", () => {
    expect(sanitizePacingTag({ sceneId: "s1" })).toBeNull();
    expect(sanitizePacingTag({ intendedTempo: "brisk" })).toBeNull();
    expect(sanitizePacingTag({ sceneId: " s1 ", intendedTempo: " Brisk " }))
      .toMatchObject({ sceneId: "s1", intendedTempo: "brisk" });
    const { tags, dropped } = sanitizePacingTags([
      tag("s1", "steady"), tag("s1", "breathless"), { junk: true },
    ]);
    expect(tags).toEqual([tag("s1", "breathless")]);
    expect(dropped).toBe(1);
  });

  it("upserts and removes by scene, purely", () => {
    const start = [tag("s1", "steady")];
    const added = upsertPacingTag(start, tag("s2", "still"), 1000);
    expect(added.ok).toBe(true);
    expect(added.tags).toHaveLength(2);
    expect(added.tags[1]).toMatchObject({ createdAt: 1000, updatedAt: 1000 });
    const replaced = upsertPacingTag(added.tags, tag("s2", "brisk"), 2000);
    expect(replaced.tags[1]).toMatchObject({
      intendedTempo: "brisk", createdAt: 1000, updatedAt: 2000,
    });
    expect(start).toHaveLength(1); // input untouched
    expect(removePacingTag(replaced.tags, "s2").tags).toHaveLength(1);
    expect(removePacingTag(replaced.tags, "nope")).toMatchObject({
      ok: false, reason: "unknown-tag",
    });
    expect(upsertPacingTag([], tag("", "brisk"))).toMatchObject({
      ok: false, reason: "invalid-tag",
    });
  });

  it("cross-tabulates intention against measured band and cadence", () => {
    const report = analyzeScenePacing(lengthDoc(), {
      tags: [
        tag("s1", "breathless"), // brief
        tag("s5", "breathless"), // expansive — intention ≠ size alone
        tag("s3", "steady"), // typical
        tag("ghost", "lingering"), // dangling
      ],
    });
    expect(report.entries[0].intendedTempo).toBe("breathless");
    expect(report.entries[1].intendedTempo).toBeNull();
    const coverage = report.tagCoverage;
    expect(coverage).toMatchObject({
      totalTags: 4, taggedScenes: 3, taggedShare: 0.6,
      danglingSceneIds: ["ghost"],
    });
    expect(coverage?.byTempo).toEqual([
      { intendedTempo: "breathless", scenes: 2 },
      { intendedTempo: "lingering", scenes: 1 },
      { intendedTempo: "steady", scenes: 1 },
    ]);
    expect(coverage?.tempoByLengthBand).toEqual([
      { intendedTempo: "breathless", byBand: { brief: 1, expansive: 1 } },
      { intendedTempo: "steady", byBand: { typical: 1 } },
    ]);
    // Supplied-count scenes have no cadence to cross-tabulate.
    expect(coverage?.tempoByCadence).toEqual([
      { intendedTempo: "breathless", byCadence: {}, unmeasured: 2 },
      { intendedTempo: "steady", byCadence: {}, unmeasured: 1 },
    ]);
    expect(report.notes.map((n) => n.code))
      .toContain("pacing-tag-dangling");
  });

  it("coverage works standalone against report entries", () => {
    const report = analyzeScenePacing([
      scene("t1", { text: '"We go now," Mara said. Rain fell hard.' }),
    ]);
    const coverage = pacingTagCoverage(
      [tag("t1", "breathless")], report.entries);
    expect(coverage.taggedShare).toBe(1);
    expect(coverage.tempoByCadence[0].byCadence)
      .toEqual({ staccato: 1 });
  });
});

describe("compareScenePacing: revision deltas", () => {
  it("matches by id: kept, added, removed, band movement", () => {
    const before = [sized("s1", 100), sized("s2", 200), sized("s3", 300)];
    const after = [sized("s1", 100), sized("s2", 400), sized("s4", 50)];
    const comparison = compareScenePacing(before, after);
    expect(comparison).toMatchObject({
      scenesBefore: 3, scenesAfter: 3,
      totalWordsBefore: 600, totalWordsAfter: 550, totalWordDelta: -50,
      medianSceneWordsBefore: 200, medianSceneWordsAfter: 100,
      keptScenes: 2, addedSceneIds: ["s4"], removedSceneIds: ["s3"],
      changedScenes: 1, unchangedScenes: 1,
      // s1 compact→typical and s2 typical→expansive against each
      // draft's own median, though s1 itself did not change.
      bandChangedScenes: 2,
    });
    expect(comparison.deltas.map((d) => [d.sceneId, d.status,
      d.wordDelta])).toEqual([
      ["s1", "kept", 0],
      ["s2", "kept", 200],
      ["s4", "added", null],
      ["s3", "removed", null],
    ]);
    expect(comparison.deltas[0]).toMatchObject({
      bandBefore: "compact", bandAfter: "typical",
    });
    expect(comparison.observations[0]).toContain("600 → 550");
  });

  it("identical drafts report no change", () => {
    const comparison = compareScenePacing(lengthDoc(), lengthDoc());
    expect(comparison).toMatchObject({
      totalWordDelta: 0, changedScenes: 0, unchangedScenes: 5,
      bandChangedScenes: 0, addedSceneIds: [], removedSceneIds: [],
    });
  });
});
