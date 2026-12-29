// Tone depth analyzer tests (wave 18, lane 2).
// Fixtures are hand-computed: tone-family assignments (a word on
// two lists counted in both), marked/blended lines, family-set
// shifts and returns, contrast meetings, surface cues, nearest
// attitude targets, and declared-tone labels beside the lexicon.
// The descriptive rule is asserted mechanically: no graded keys
// and no error language.
import { describe, expect, it } from "vitest";
import {
  ADDRESSEE_TARGET_WORDS,
  SELF_TARGET_WORDS,
  THIRD_PERSON_TARGET_WORDS,
  TONE_CONTRAST_PAIRS,
  TONE_CUE_CATEGORIES,
  TONE_CUE_IDS,
  TONE_DEPTH_FEATURES,
  TONE_FAMILIES,
  TONE_FAMILY_IDS,
  analyzeDeclaredTone,
  analyzeToneCues,
  analyzeToneDepth,
  analyzeToneDistribution,
  analyzeTonePalette,
  analyzeToneShifts,
  analyzeToneTargets,
  classifyToneWord,
  getToneCueCategory,
  getToneDepthFeature,
  getToneFamily,
  isToneCueId,
  isToneFamilyId,
  normalizeToneWord,
  toneWordBases,
  type ToneDepthInput,
} from "../src/engine/toneDepth";
import { FORBIDDEN_FLAG_KEYS, errorLanguageIn } from "../src/engine/gates";

// Hand-counted fixture (44 written words, 24 known tone words,
// 29 family assignments — laugh, empty, rise, free, and grave
// each carry two families):
//  tender 5 (dear love stay close darling), joyful 2, playful 2,
//  hopeful 4, mournful 3, bitter 2, defiant 4, reverent 2,
//  solemn 3, wry 2. Every line is marked and blended.
const FIXTURE: ToneDepthInput = {
  lines: [
    {
      text: "Dear love, stay close — hope will heal us.",
      section: "Verse",
      voice: "A",
      intendedTone: "tender",
    },
    {
      text: "Ha, you silly darling, laugh and dance!",
      section: "Verse",
      voice: "A",
      intendedTone: "playful",
    },
    {
      text: "I weep for the bitter empty room...",
      section: "Hook",
      voice: "B",
      intendedTone: "mournful",
    },
    {
      text: "We rise, we refuse the chains, we are free.",
      section: "Hook",
      voice: "B",
      intendedTone: "defiant",
    },
    {
      text: "In silence we kneel, holy and grave.",
      section: "Bridge",
      voice: "A",
      intendedTone: "reverent",
    },
    {
      text: "Oh great, obviously you lied again?",
      section: "Bridge",
      voice: "B",
      intendedTone: "wry",
    },
  ],
};

describe("tone palette", () => {
  it("counts assignments per family in catalog order, two-family words in both", () => {
    const result = analyzeTonePalette(FIXTURE);
    expect(result.writtenLineCount).toBe(6);
    expect(result.wordCount).toBe(44);
    expect(result.toneWordCount).toBe(24);
    expect(result.assignmentCount).toBe(29);
    expect(result.toneWordsPer100Words).toBeCloseTo((24 / 44) * 100);
    expect(result.familyBreadth).toBe(10);
    expect(result.familiesPresent).toEqual([...TONE_FAMILY_IDS]);
    expect(
      result.families.map((f) => [f.family, f.assignmentCount, f.lineCount]),
    ).toEqual([
      ["tender", 5, 2],
      ["joyful", 2, 1],
      ["playful", 2, 1],
      ["hopeful", 4, 2],
      ["mournful", 3, 2],
      ["bitter", 2, 2],
      ["defiant", 4, 1],
      ["reverent", 2, 1],
      ["solemn", 3, 2],
      ["wry", 2, 1],
    ]);
    const tender = result.families[0];
    expect(tender.assignmentShare).toBeCloseTo(5 / 29);
    expect(tender.per100Words).toBeCloseTo((5 / 44) * 100);
    expect(tender.firstLineIndex).toBe(0);
    expect(tender.lastLineIndex).toBe(1);
    expect(tender.words).toEqual(["dear", "love", "stay", "close", "darling"]);
    expect(result.multiFamilyWordCount).toBe(5);
    expect(result.multiFamilyOccurrences.map((o) => o.base)).toEqual([
      "laugh",
      "empty",
      "rise",
      "free",
      "grave",
    ]);
    expect(result.occurrences[0]).toMatchObject({
      text: "Dear",
      base: "dear",
      families: ["tender"],
      lineIndex: 0,
      voice: "A",
      section: "Verse",
      inQuotes: false,
    });
  });

  it("describes spread as entropy over assignment shares", () => {
    const result = analyzeTonePalette(FIXTURE);
    const counts = [5, 2, 2, 4, 3, 2, 4, 2, 3, 2];
    const expected = counts.reduce((sum, count) => {
      const p = count / 29;
      return sum - p * Math.log2(p);
    }, 0);
    expect(result.entropyBits).toBeCloseTo(expected);
    expect(result.effectiveFamilyCount).toBeCloseTo(2 ** expected);
    const single = analyzeTonePalette("dear gentle whisper");
    expect(single.entropyBits).toBe(0);
    expect(single.effectiveFamilyCount).toBe(1);
    expect(single.familyBreadth).toBe(1);
  });

  it("counts returning and single-use tone words by listed form", () => {
    const result = analyzeTonePalette({
      lines: ["Hope and hope, dear hope", "dear again, loving dear"],
    });
    // hope x3, dear x3, love (from loving) x1.
    expect(result.toneWordCount).toBe(7);
    expect(result.distinctToneWordCount).toBe(3);
    expect(result.singleUseWordCount).toBe(1);
    expect(result.returningWordCount).toBe(2);
    expect(result.returningWordShare).toBeCloseTo(6 / 7);
    expect(
      result.returningWords.map((w) => [w.base, w.count, w.lineIndices]),
    ).toEqual([
      ["hope", 3, [0]],
      ["dear", 3, [0, 1]],
    ]);
    expect(result.words.map((w) => w.base)).toEqual(["hope", "dear", "love"]);
    expect(result.words[2].forms).toEqual(["loving"]);
  });

  it("an unmarked piece is described as lexicon reach, not absence of tone", () => {
    const result = analyzeTonePalette("the table by the window\nplain wooden chair");
    expect(result.toneWordCount).toBe(0);
    expect(result.assignmentCount).toBe(0);
    expect(result.familyBreadth).toBe(0);
    expect(result.entropyBits).toBe(0);
    expect(result.effectiveFamilyCount).toBe(0);
    expect(result.families.every((f) => f.assignmentCount === 0)).toBe(true);
    expect(result.notes.join(" ")).toContain("starting list does not know");
  });

  it("writer-added and excluded words reshape the reading openly", () => {
    const added = analyzeTonePalette({
      lines: ["the undertow pulls at the table"],
      additionalToneWords: { mournful: ["undertow"] },
    });
    expect(added.toneWordCount).toBe(1);
    expect(added.familiesPresent).toEqual(["mournful"]);

    const excluded = analyzeTonePalette({
      lines: ["dear table, dear window"],
      excludedWords: ["dear"],
    });
    expect(excluded.toneWordCount).toBe(0);
    expect(excluded.wordCount).toBe(4);
    expect(excluded.notes.join(" ")).toContain("left out of every word lexicon");

    const unknown = analyzeTonePalette({
      lines: ["dear table"],
      additionalToneWords: {
        // @ts-expect-error deliberately unknown family id
        spooky: ["table"],
        tender: ["two words"],
      },
    });
    expect(unknown.toneWordCount).toBe(1);
    expect(unknown.notes.join(" ")).toContain('unknown family "spooky"');
    expect(unknown.notes.join(" ")).toContain("contains a space");
  });
});

describe("tone distribution", () => {
  it("profiles marked and blended lines, thirds, sections, and voices", () => {
    const result = analyzeToneDistribution(FIXTURE);
    expect(result.markedLineCount).toBe(6);
    expect(result.unmarkedLineCount).toBe(0);
    expect(result.markedLineShare).toBe(1);
    expect(result.blendedLineCount).toBe(6);
    expect(result.soleFamilyLineCount).toBe(0);
    expect(result.meanToneWordsPerMarkedLine).toBe(4);
    expect(result.openingFamilies).toEqual(["tender", "hopeful"]);
    expect(result.closingFamilies).toEqual(["bitter", "wry"]);
    expect(result.unmarkedStretches).toEqual([]);
    expect(result.longestUnmarkedStretch).toBeNull();
    expect(
      result.thirds.map((t) => [t.third, t.lineCount, t.wordCount, t.toneWordCount]),
    ).toEqual([
      ["beginning", 2, 15, 10],
      ["middle", 2, 16, 7],
      ["end", 2, 13, 7],
    ]);
    expect(
      result.sections.map((s) => [s.label, s.lineCount, s.markedLineCount]),
    ).toEqual([
      ["Verse", 2, 2],
      ["Hook", 2, 2],
      ["Bridge", 2, 2],
    ]);
    expect(result.voices.map((v) => [v.label, v.lineCount, v.toneWordCount])).toEqual([
      ["A", 3, 14],
      ["B", 3, 10],
    ]);
    expect(result.lines[3]).toMatchObject({
      lineIndex: 3,
      families: ["hopeful", "defiant"],
      blended: true,
      soleFamily: null,
      declaredTone: "defiant",
    });
  });

  it("finds unmarked stretches and sole-family lines; blanks set aside", () => {
    const result = analyzeToneDistribution({
      lines: [
        "dear gentle whisper",
        "",
        "the table by the window",
        "plain wooden chair",
        "another ordinary object",
        "bitter curse",
      ],
    });
    expect(result.writtenLineCount).toBe(5);
    expect(result.markedLineCount).toBe(2);
    expect(result.soleFamilyLineCount).toBe(2);
    expect(result.lines[0].soleFamily).toBe("tender");
    expect(result.lines[4].soleFamily).toBe("bitter");
    expect(result.unmarkedStretches).toEqual([
      { startLineIndex: 2, endLineIndex: 4, length: 3, lineIndices: [2, 3, 4] },
    ]);
    expect(result.longestUnmarkedStretch?.length).toBe(3);
    expect(result.notes.join(" ")).toContain("longest unmarked stretch runs 3");
    // Unlabelled lines keep their own group.
    expect(result.sections).toHaveLength(1);
    expect(result.sections[0].label).toBeNull();
  });
});

describe("tone shifts and blends", () => {
  it("compares neighbouring marked lines as family sets", () => {
    const result = analyzeToneShifts(FIXTURE);
    expect(result.markedLineCount).toBe(6);
    expect(result.shifts).toHaveLength(5);
    expect(result.shifts[0]).toMatchObject({
      fromLineIndex: 0,
      toLineIndex: 1,
      keptFamilies: ["tender"],
      addedFamilies: ["joyful", "playful"],
      leftBehindFamilies: ["hopeful"],
      kind: "overlap-shift",
      unmarkedBetween: 0,
    });
    expect(result.shifts.slice(1).every((s) => s.kind === "replacement")).toBe(true);
    expect(result.changedShiftCount).toBe(5);
    expect(
      result.shiftKindCounts.filter((entry) => entry.count > 0),
    ).toEqual([
      { kind: "overlap-shift", count: 1 },
      { kind: "replacement", count: 4 },
    ]);
    expect(result.blendedLineIndices).toEqual([0, 1, 2, 3, 4, 5]);
    expect(result.firstAppearanceOrder).toEqual([
      "tender",
      "hopeful",
      "joyful",
      "playful",
      "mournful",
      "bitter",
      "solemn",
      "defiant",
      "reverent",
      "wry",
    ]);
  });

  it("counts family returns after an absence of at least two lines", () => {
    const result = analyzeToneShifts(FIXTURE);
    // Hopeful: line 0, away lines 1-2, back line 3.
    // Bitter: line 2, away lines 3-4, back line 5.
    // Solemn and mournful are away for one line only.
    expect(result.returns).toEqual([
      { family: "hopeful", lineIndex: 3, absenceLength: 2 },
      { family: "bitter", lineIndex: 5, absenceLength: 2 },
    ]);
    const stricter = analyzeToneShifts({
      lines: FIXTURE.lines,
      returnMinAbsence: 3,
    });
    expect(stricter.returns).toEqual([]);
    const invalid = analyzeToneShifts({ lines: FIXTURE.lines, returnMinAbsence: 0 });
    expect(invalid.returnMinAbsence).toBe(2);
    expect(invalid.notes.join(" ")).toContain("default of 2 was used");
  });

  it("reads same, widening, narrowing, runs, and unmarked gaps", () => {
    const result = analyzeToneShifts({
      lines: [
        "dear gentle whisper",
        "dear gentle whisper",
        "dear gentle hope",
        "hope dawn",
        "the table by the window",
        "bitter curse",
      ],
    });
    expect(result.shifts.map((s) => s.kind)).toEqual([
      "same",
      "widening",
      "narrowing",
      "replacement",
    ]);
    expect(result.shifts[3].unmarkedBetween).toBe(1);
    expect(result.runs.map((r) => [r.families, r.length])).toEqual([
      [["tender"], 2],
      [["tender", "hopeful"], 1],
      [["hopeful"], 1],
      [["bitter"], 1],
    ]);
    expect(result.longestRun?.length).toBe(2);
    expect(result.changedShiftCount).toBe(3);
  });

  it("finds catalogued contrast pairs meeting across neighbouring lines", () => {
    const result = analyzeToneShifts(FIXTURE);
    expect(result.contrastMeetings).toHaveLength(9);
    const hopefulMournful = result.contrastMeetings.find(
      (m) => m.families[0] === "hopeful" && m.families[1] === "mournful",
    );
    expect(hopefulMournful?.sameLineCount).toBe(0);
    expect(hopefulMournful?.adjacentCount).toBe(2);
    expect(
      result.contrastMeetings.some(
        (m) => m.families[0] === "tender" && m.families[1] === "defiant",
      ),
    ).toBe(false);

    const sameLine = analyzeToneShifts("dear bitter heart, joyful grief");
    const tenderBitter = sameLine.contrastMeetings.find(
      (m) => m.families[0] === "tender" && m.families[1] === "bitter",
    );
    expect(tenderBitter?.sameLineIndices).toEqual([0]);
    const joyfulMournful = sameLine.contrastMeetings.find(
      (m) => m.families[0] === "joyful" && m.families[1] === "mournful",
    );
    expect(joyfulMournful?.sameLineCount).toBe(1);
  });
});

describe("tone surface cues", () => {
  it("counts marks and small words with evidence, without family assignment", () => {
    const result = analyzeToneCues(FIXTURE);
    expect(result.totalCueCount).toBe(8);
    expect(result.cueLineCount).toBe(4);
    const byCue = new Map(result.cues.map((c) => [c.cue, c]));
    expect(byCue.get("dash-break")?.count).toBe(1);
    expect(byCue.get("endearment")?.count).toBe(2);
    expect(byCue.get("endearment")?.lineIndices).toEqual([0, 1]);
    expect(byCue.get("laughter")?.count).toBe(1);
    expect(byCue.get("exclamation")?.count).toBe(1);
    expect(byCue.get("ellipsis")?.count).toBe(1);
    expect(byCue.get("interjection")?.count).toBe(1);
    expect(byCue.get("question")?.count).toBe(1);
    expect(byCue.get("capitalised-word")?.count).toBe(0);
    expect(result.cueOnlyLineIndices).toEqual([]);
    expect(result.toneOnlyLineIndices).toEqual([3, 4]);
    expect(
      result.occurrences.find((o) => o.cue === "ellipsis")?.text,
    ).toBe("...");
  });

  it("reads capitals, stretched spellings, repetition, and quoted tone words", () => {
    const result = analyzeToneCues({
      lines: ['She said "bitter" and NOOO, no no — wait...'],
    });
    const byCue = new Map(result.cues.map((c) => [c.cue, c.count]));
    expect(byCue.get("quoted-tone-word")).toBe(1);
    expect(byCue.get("capitalised-word")).toBe(1);
    expect(byCue.get("stretched-spelling")).toBe(1);
    expect(byCue.get("adjacent-repetition")).toBe(1);
    expect(byCue.get("dash-break")).toBe(1);
    expect(byCue.get("ellipsis")).toBe(1);
    const quoted = result.occurrences.find(
      (o) => o.cue === "quoted-tone-word",
    );
    expect(quoted?.text).toBe("bitter");
    expect(quoted?.lineFamilies).toEqual(["bitter"]);
  });

  it("cue-only lines and writer-added cue words are described openly", () => {
    const result = analyzeToneCues({
      lines: ["wait, what?!", "gentle whisper close", "huzzah table"],
      additionalCueWords: {
        interjection: ["huzzah"],
        // @ts-expect-error deliberately unknown cue id
        sparkle: ["table"],
        exclamation: ["bang"],
      },
    });
    expect(result.cueOnlyLineIndices).toEqual([0, 2]);
    expect(result.toneOnlyLineIndices).toEqual([1]);
    const byCue = new Map(result.cues.map((c) => [c.cue, c.count]));
    expect(byCue.get("question")).toBe(1);
    expect(byCue.get("exclamation")).toBe(1);
    expect(byCue.get("interjection")).toBe(1);
    expect(result.notes.join(" ")).toContain('unknown cue "sparkle"');
    expect(result.notes.join(" ")).toContain("read from marks as written");
  });
});

describe("attitude targets", () => {
  it("pairs tone words with the nearest candidate inside the window", () => {
    const result = analyzeToneTargets(FIXTURE);
    expect(result.toneWordCount).toBe(24);
    // "Dear" stands seven words from "us", outside the window of six.
    expect(result.targetedToneWordCount).toBe(23);
    expect(result.untargetedToneWordCount).toBe(1);
    expect(result.occurrences[0]).toMatchObject({
      text: "Dear",
      nearestKinds: [],
      nearestDistance: null,
    });
    expect(result.occurrences[1]).toMatchObject({
      text: "love",
      nearestKinds: ["self"],
      nearestDistance: 6,
      nearestWords: ["us"],
    });
    const byKind = new Map(result.kinds.map((k) => [k.kind, k]));
    expect(byKind.get("self")?.toneWordCount).toBe(16);
    expect(byKind.get("addressee")?.toneWordCount).toBe(7);
    expect(byKind.get("third-person")?.candidateCount).toBe(0);
    expect(byKind.get("named-candidate")?.candidateCount).toBe(0);
    expect(result.directAddressLineIndices).toEqual([1, 5]);
    expect(result.selfReferenceLineIndices).toEqual([0, 2, 3, 4]);
    expect(result.noCandidateLineIndices).toEqual([]);
  });

  it("reads third-person and named candidates, keeping ties openly", () => {
    const result = analyzeToneTargets({
      lines: ["she told Mara bitter words", "you bitter she"],
    });
    expect(result.occurrences[0]).toMatchObject({
      text: "bitter",
      nearestKinds: ["named-candidate"],
      nearestDistance: 1,
      nearestWords: ["Mara"],
    });
    expect(result.occurrences[1].nearestKinds).toEqual([
      "addressee",
      "third-person",
    ]);
    const byKind = new Map(result.kinds.map((k) => [k.kind, k]));
    expect(byKind.get("third-person")?.candidateCount).toBe(2);
    expect(byKind.get("named-candidate")?.candidateCount).toBe(1);
    // The tied tone word counts under both kinds.
    expect(byKind.get("addressee")?.toneWordCount).toBe(1);
    expect(byKind.get("third-person")?.toneWordCount).toBe(1);
  });

  it("the window is the writer's to set, with invalid values noted", () => {
    const narrow = analyzeToneTargets({
      lines: ["dear table window chair us"],
      targetWindowWords: 2,
    });
    expect(narrow.targetWindowWords).toBe(2);
    expect(narrow.untargetedToneWordCount).toBe(1);
    const invalid = analyzeToneTargets({
      lines: ["dear us"],
      targetWindowWords: 0,
    });
    expect(invalid.targetWindowWords).toBe(6);
    expect(invalid.notes.join(" ")).toContain("default of 6 was used");
    const noCandidate = analyzeToneTargets("bitter empty room");
    expect(noCandidate.noCandidateLineIndices).toEqual([0]);
    expect(noCandidate.notes.join(" ")).toContain("No tone word stands within");
  });
});

describe("declared tone", () => {
  it("describes each declared line beside the known families on it", () => {
    const result = analyzeDeclaredTone(FIXTURE);
    expect(result.declaredLineCount).toBe(6);
    expect(result.undeclaredLineCount).toBe(0);
    expect(result.groups.map((g) => g.declaredTone)).toEqual([
      "tender",
      "playful",
      "mournful",
      "defiant",
      "reverent",
      "wry",
    ]);
    for (const group of result.groups) {
      expect(group.lineCount).toBe(1);
      expect(group.declaredPresentLineCount).toBe(1);
      expect(group.declaredPresentShare).toBe(1);
      expect(group.declaredOnlyLineCount).toBe(0);
      expect(group.withOtherFamiliesLineCount).toBe(1);
      expect(group.otherFamiliesOnlyLineCount).toBe(0);
      expect(group.unmarkedLineCount).toBe(0);
    }
    expect(result.lines[0]).toMatchObject({
      declaredTone: "tender",
      declaredFrom: "line",
      families: ["tender", "hopeful"],
      otherFamilies: ["hopeful"],
    });
    const tender = result.groups[0];
    expect(tender.otherFamilies).toEqual([
      { family: "hopeful", count: 2, lineCount: 1 },
    ]);
  });

  it("resolves line over section over piece, unknown labels undeclared", () => {
    const result = analyzeDeclaredTone({
      lines: [
        { text: "dear gentle whisper", section: "Verse" },
        { text: "bitter curse", section: "Verse", intendedTone: "bitter" },
        { text: "the table by the window", section: "Hook" },
        { text: "hope dawn", section: "Bridge" },
        { text: "silly joke", intendedTone: "spooky" },
      ],
      declaredTone: "hopeful",
      declaredTonesBySection: { Verse: "tender", Hook: "solemn" },
    });
    expect(result.lines.map((l) => [l.lineIndex, l.declaredTone, l.declaredFrom])).toEqual([
      [0, "tender", "section"],
      [1, "bitter", "line"],
      [2, "solemn", "section"],
      [3, "hopeful", "piece"],
      [4, "hopeful", "piece"],
    ]);
    const solemn = result.groups.find((g) => g.declaredTone === "solemn");
    expect(solemn?.unmarkedLineCount).toBe(1);
    expect(solemn?.declaredPresentShare).toBe(0);
    const hopeful = result.groups.find((g) => g.declaredTone === "hopeful");
    expect(hopeful?.lineCount).toBe(2);
    expect(hopeful?.declaredPresentLineCount).toBe(1);
    expect(hopeful?.otherFamiliesOnlyLineCount).toBe(1);
    expect(result.notes.join(" ")).toContain('declared tone label "spooky"');
    expect(result.notes.join(" ")).toContain("never a check on the label");
  });

  it("no labels at all is described, with the routes named", () => {
    const result = analyzeDeclaredTone("dear gentle whisper");
    expect(result.declaredLineCount).toBe(0);
    expect(result.groups).toEqual([]);
    expect(result.notes.join(" ")).toContain("per line, per section, or for the whole piece");
  });
});

describe("word classification", () => {
  it("classifies known, folded, candidate, and unknown words", () => {
    expect(classifyToneWord("dear")).toMatchObject({
      families: ["tender"],
      toneBase: "dear",
      cueKinds: ["endearment"],
    });
    expect(classifyToneWord("loving")).toMatchObject({
      families: ["tender"],
      toneBase: "love",
    });
    expect(classifyToneWord("hopeful")).toMatchObject({
      families: ["hopeful"],
      toneBase: "hope",
    });
    expect(classifyToneWord("wept")).toMatchObject({
      families: ["mournful"],
      toneBase: "weep",
    });
    expect(classifyToneWord("laugh")).toMatchObject({
      families: ["joyful", "playful"],
    });
    expect(classifyToneWord("obviously").families).toEqual(["wry"]);
    // The longest folded base wins: "hopes" is hope, not hop.
    expect(classifyToneWord("hopes")).toMatchObject({
      families: ["hopeful"],
      toneBase: "hope",
    });
    expect(classifyToneWord("ha").cueKinds).toEqual(["laughter"]);
    expect(classifyToneWord("you").targetKind).toBe("addressee");
    expect(classifyToneWord("table")).toMatchObject({
      families: [],
      toneBase: null,
      cueKinds: [],
      targetKind: null,
    });
  });

  it("normalizes words and folds inflections to bases", () => {
    expect(normalizeToneWord("Mara’s")).toBe("mara");
    expect(normalizeToneWord("WON'T")).toBe("won't");
    expect(toneWordBases("loved")).toContain("love");
    expect(toneWordBases("hopefully")).toContain("hope");
    expect(toneWordBases("joyful")).toContain("joy");
    expect(toneWordBases("chains")).toContain("chain");
    expect(toneWordBases("wept")).toContain("weep");
  });
});

describe("combined analysis", () => {
  it("summarizes descriptively and carries assumptions", () => {
    const analysis = analyzeToneDepth(FIXTURE);
    expect(analysis.version).toBe("tone-depth-1");
    expect(analysis.summary[0]).toContain("6 written lines");
    expect(analysis.summary[0]).toContain("44 words");
    expect(analysis.summary[0]).toContain("24 known tone words");
    expect(analysis.summary[0]).toContain("10 families");
    expect(analysis.summary.join("\n")).toContain("6 blended lines");
    expect(analysis.summary.join("\n")).toContain("8 surface cues");
    expect(analysis.assumptions.length).toBeGreaterThan(0);
    expect(analysis.palette.toneWordCount).toBe(
      analysis.distribution.toneWordCount,
    );
    expect(analysis.targets.toneWordCount).toBe(24);
    expect(analysis.declared.declaredLineCount).toBe(6);
  });

  it("empty and blank input read as empty, with no NaN anywhere", () => {
    for (const input of ["", [], ["", "   "], { lines: [] }]) {
      const analysis = analyzeToneDepth(input as ToneDepthInput);
      expect(analysis.distribution.writtenLineCount).toBe(0);
      expect(analysis.palette.toneWordCount).toBe(0);
      expect(analysis.palette.effectiveFamilyCount).toBe(0);
      expect(analysis.distribution.longestUnmarkedStretch).toBeNull();
      expect(analysis.shifts.longestRun).toBeNull();
      expect(analysis.cues.totalCueCount).toBe(0);
      expect(analysis.summary[0]).toContain("No written lines yet");
      expect(JSON.stringify(analysis)).not.toMatch(/NaN|Infinity/);
    }
  });

  it("is deterministic and does not mutate its input", () => {
    const input: ToneDepthInput = {
      lines: [{ text: "dear hope", voice: "A", section: "Verse" }],
      additionalToneWords: { mournful: ["undertow"] },
      declaredTone: "tender",
    };
    const snapshot = JSON.stringify(input);
    const first = analyzeToneDepth(input);
    const second = analyzeToneDepth(input);
    expect(second).toEqual(first);
    expect(JSON.stringify(input)).toBe(snapshot);
  });

  it("scales to a long draft with stable counts", () => {
    const lines = Array.from({ length: 2000 }, (_, i) => ({
      text: i % 2 === 0 ? "dear gentle hope" : "bitter empty room",
      voice: i % 2 === 0 ? "A" : "B",
    }));
    const analysis = analyzeToneDepth({ lines });
    expect(analysis.distribution.markedLineCount).toBe(2000);
    expect(analysis.palette.toneWordCount).toBe(5000);
    expect(analysis.shifts.shifts).toHaveLength(1999);
    expect(analysis.shifts.changedShiftCount).toBe(1999);
    expect(
      analysis.palette.families.find((f) => f.family === "tender")
        ?.assignmentCount,
    ).toBe(2000);
    expect(JSON.stringify(analysis)).not.toMatch(/NaN|Infinity/);
  });

  it("no graded keys and no error language in the output", () => {
    const analysis = analyzeToneDepth(FIXTURE);
    const keys: string[] = [];
    const strings: string[] = [];
    const walk = (value: unknown) => {
      if (typeof value === "string") strings.push(value);
      else if (Array.isArray(value)) value.forEach(walk);
      else if (value && typeof value === "object") {
        for (const [key, entry] of Object.entries(value)) {
          keys.push(key);
          walk(entry);
        }
      }
    };
    walk(analysis);
    walk(TONE_DEPTH_FEATURES);
    walk(TONE_FAMILIES);
    walk(TONE_CUE_CATEGORIES);
    walk(TONE_CONTRAST_PAIRS);
    for (const forbidden of FORBIDDEN_FLAG_KEYS) {
      expect(keys).not.toContain(forbidden);
    }
    for (const text of strings) {
      expect(errorLanguageIn(text)).toBeNull();
    }
    expect(analysis.summary.join("\n")).not.toMatch(
      /\b(weak|poor|strong|vivid|powerful|should|better|worse)\b/i,
    );
  });

  it("feature, family, cue, and contrast catalogs are complete and clean", () => {
    expect(TONE_DEPTH_FEATURES.map((f) => f.id)).toEqual([
      "tone-palette",
      "tone-distribution",
      "tone-shifts-and-blends",
      "tone-surface-cues",
      "attitude-targets",
      "declared-tone",
    ]);
    for (const info of TONE_DEPTH_FEATURES) {
      expect(info.tradition.length).toBeGreaterThan(0);
      expect(info.definition.length).toBeGreaterThan(10);
      expect(info.detection.length).toBeGreaterThan(10);
      expect(info.limits.length).toBeGreaterThan(10);
      expect(info.example.length).toBeGreaterThan(0);
      expect(info.provenance.licenseLane).toBe("original");
      expect(info.provenance.version).toBe("tone-depth-1");
      expect(getToneDepthFeature(info.id)).toBe(info);
    }
    expect(getToneDepthFeature("nope")).toBeNull();

    expect(TONE_FAMILY_IDS).toEqual([
      "tender",
      "joyful",
      "playful",
      "hopeful",
      "mournful",
      "bitter",
      "defiant",
      "reverent",
      "solemn",
      "wry",
    ]);
    for (const family of TONE_FAMILIES) {
      expect(family.description.length).toBeGreaterThan(10);
      expect(family.words.length).toBeGreaterThanOrEqual(30);
      expect(family.provenance.licenseLane).toBe("original");
      expect(getToneFamily(family.id)).toBe(family);
      expect(isToneFamilyId(family.id)).toBe(true);
      expect(new Set(family.words).size).toBe(family.words.length);
      // Every listed form is one token the tokenizer can hear.
      for (const word of family.words) {
        expect(word).toMatch(/^[a-z]+(?:'[a-z]+)?$/);
        expect(classifyToneWord(word).families).toContain(family.id);
      }
    }
    expect(getToneFamily("nope")).toBeNull();
    expect(isToneFamilyId("nope")).toBe(false);

    for (const category of TONE_CUE_CATEGORIES) {
      expect(category.description.length).toBeGreaterThan(10);
      expect(category.provenance.licenseLane).toBe("original");
      expect(getToneCueCategory(category.id)).toBe(category);
      expect(isToneCueId(category.id)).toBe(true);
      expect(new Set(category.words).size).toBe(category.words.length);
    }
    expect(TONE_CUE_IDS).toHaveLength(11);
    expect(getToneCueCategory("nope")).toBeNull();
    expect(isToneCueId("nope")).toBe(false);

    for (const pair of TONE_CONTRAST_PAIRS) {
      expect(pair.families[0]).not.toBe(pair.families[1]);
      expect(pair.note.length).toBeGreaterThan(10);
      expect(pair.provenance.licenseLane).toBe("original");
      expect(
        TONE_FAMILY_IDS.indexOf(pair.families[0]),
      ).toBeLessThan(TONE_FAMILY_IDS.indexOf(pair.families[1]));
    }
    for (const list of [
      SELF_TARGET_WORDS,
      ADDRESSEE_TARGET_WORDS,
      THIRD_PERSON_TARGET_WORDS,
    ]) {
      expect(new Set(list).size).toBe(list.length);
    }
  });
});

describe("input shapes and remaining readings", () => {
  it("accepts a text block, a bare line list, and an input object alike", () => {
    const fromBlock = analyzeToneDepth("dear hope\nbitter curse");
    const fromList = analyzeToneDepth(["dear hope", "bitter curse"]);
    const fromObject = analyzeToneDepth({
      lines: ["dear hope", "bitter curse"],
    });
    expect(fromList).toEqual(fromBlock);
    expect(fromObject).toEqual(fromBlock);
    expect(fromBlock.distribution.writtenLineCount).toBe(2);
  });

  it("numbers are tokens but never words or tone words", () => {
    const result = analyzeTonePalette("3 dear hearts, 2026 hopes");
    expect(result.wordCount).toBe(3);
    expect(result.toneWordCount).toBe(3);
    expect(result.words.map((w) => w.base)).toEqual(["dear", "heart", "hope"]);
  });

  it("stanza position and voice ride along on line profiles", () => {
    const result = analyzeToneDistribution({
      lines: [
        { text: "dear hope", voice: "A", section: "Verse", stanzaIndex: 2 },
      ],
    });
    expect(result.lines[0]).toMatchObject({
      voice: "A",
      section: "Verse",
      stanzaIndex: 2,
      families: ["tender", "hopeful"],
    });
    expect(result.sections[0].families).toEqual([
      { family: "tender", count: 1, lineCount: 1 },
      { family: "hopeful", count: 1, lineCount: 1 },
    ]);
  });

  it("one marked line has no shifts, and a steady set is described", () => {
    const single = analyzeToneShifts("dear hope\nthe table by the window");
    expect(single.shifts).toEqual([]);
    expect(single.notes.join(" ")).toContain("One marked line stands alone");
    const steady = analyzeToneShifts("dear hope\ndear gentle hope");
    expect(steady.changedShiftCount).toBe(0);
    expect(steady.notes.join(" ")).toContain("same on every marked line");
  });

  it("cue summaries name the families known on the cue's lines", () => {
    const result = analyzeToneCues(FIXTURE);
    const exclamation = result.cues.find((c) => c.cue === "exclamation");
    expect(exclamation?.onMarkedLineCount).toBe(1);
    expect(exclamation?.families).toEqual([
      { family: "tender", count: 1, lineCount: 1 },
      { family: "joyful", count: 2, lineCount: 1 },
      { family: "playful", count: 2, lineCount: 1 },
    ]);
  });

  it("target kind summaries carry family assignments", () => {
    const result = analyzeToneTargets(FIXTURE);
    const addressee = result.kinds.find((k) => k.kind === "addressee");
    expect(addressee?.families).toEqual([
      { family: "tender", count: 1 },
      { family: "joyful", count: 2 },
      { family: "playful", count: 2 },
      { family: "bitter", count: 1 },
      { family: "wry", count: 2 },
    ]);
    expect(addressee?.lineIndices).toEqual([1, 5]);
  });

  it("a declared-only line is counted as its own shape", () => {
    const result = analyzeDeclaredTone({
      lines: [{ text: "dear gentle whisper", intendedTone: "Tender" }],
    });
    expect(result.groups[0]).toMatchObject({
      declaredTone: "tender",
      declaredOnlyLineCount: 1,
      withOtherFamiliesLineCount: 0,
    });
    expect(result.lines[0].declaredOnly).toBe(true);
  });

  it("quoted tone words keep their quote flag in the palette", () => {
    const result = analyzeTonePalette('she called it "bitter" twice');
    expect(result.occurrences).toHaveLength(1);
    expect(result.occurrences[0].inQuotes).toBe(true);
    expect(analyzeTonePalette("obviously").notes.join(" ")).toContain(
      "candidate family",
    );
  });
});
