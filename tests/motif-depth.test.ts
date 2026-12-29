// Motif-depth tests (wave 21, lane 2).
// Fixtures are hand-computed: a nine-line, three-stanza piece
// built on a brass key, cold river light, and Mara — candidates,
// the maximal phrase, each return's company, placement, the
// constellation of meetings, declared motifs read against the
// page, and the caps.
// No grading: copy passes the error-language gate and readings
// carry no score/rank/grade keys; return counts are described and
// meaning is explicitly not measured.
import { describe, expect, it } from "vitest";
import {
  MAX_MOTIF_LINES,
  MOTIF_DEPTH_FEATURES,
  MOTIF_DEPTH_FEATURE_IDS,
  MOTIF_SHAPES,
  MOTIF_SHAPE_IDS,
  analyzeDeclaredMotifs,
  analyzeMotifCandidates,
  analyzeMotifConstellation,
  analyzeMotifDepth,
  analyzeMotifDevelopment,
  analyzeMotifPhrases,
  analyzeMotifPlacement,
  analyzeMotifShapes,
  getMotifDepthFeature,
  getMotifShape,
  isMotifStopWord,
  motifContextSimilarity,
  motifWordBases,
  normalizeMotifWords,
  type MotifDepthLineInput,
} from "../src/engine/motifDepth";
import { errorLanguageIn } from "../src/engine/gates";

const PIECE = [
  "The brass key turned in the cold lock",
  "Mara kept the brass key under the stair",
  "The river carried the cold light home",
  "",
  "The brass key opened the blue door",
  "Cold river light on the harbor wall",
  "Mara turned the key toward the river",
  "",
  "At last the brass key rested by the door",
  "The river gave the cold light back",
  "Mara left the key beside the stair",
].join("\n");

describe("the brass key piece: candidates", () => {
  it("returning elements, forms, dispersion, shares", () => {
    const result = analyzeMotifCandidates(PIECE);
    expect(result.writtenLineCount).toBe(9);
    expect(result.stanzaCount).toBe(3);
    expect(result.wordCount).toBe(67);
    expect(result.contentWordCount).toBe(42);
    expect(result.contentWordShare).toBe(0.6269);
    expect(result.distinctFamilyCount).toBe(21);
    expect(result.singleUseFamilyCount).toBe(12);
    expect(result.candidateCount).toBe(6);
    expect(result.candidates.map((c) => [c.key, c.count])).toEqual([
      ["key", 6],
      ["brass", 4],
      ["cold", 4],
      ["river", 4],
      ["mara", 3],
      ["light", 3],
    ]);
    expect(result.candidateOccurrenceCount).toBe(24);
    expect(result.candidateContentShare).toBe(0.5714);
    expect(result.linesWithCandidate).toBe(9);
    expect(result.linesWithCandidateShare).toBe(1);
    expect(result.mostReturns).toBe(6);
    expect(result.mostReturnedKeys).toEqual(["key"]);

    const key = result.candidates[0];
    expect(key.displayForm).toBe("key");
    expect(key.forms).toEqual([
      { form: "key", count: 6, writtenIndexes: [0, 1, 3, 5, 6, 8] },
    ]);
    expect(key.sharedBaseForms).toEqual(["key"]);
    expect(key.returnCount).toBe(5);
    expect(key.perHundredWords).toBe(8.9552);
    expect(key.writtenIndexes).toEqual([0, 1, 3, 5, 6, 8]);
    expect(key.lineCount).toBe(6);
    expect(key.lineShare).toBe(0.6667);
    expect(key.stanzaIndexes).toEqual([0, 0, 1, 1, 2, 2]);
    expect(key.stanzaCount).toBe(3);
    expect(key.stanzaShare).toBe(1);
    expect(key.gaps).toEqual([1, 2, 2, 1, 2]);
    expect(key.gapStats).toEqual({
      count: 5, mean: 1.6, median: 2, min: 1, max: 2,
    });
    expect(key.longestAbsenceLines).toBe(1);
    expect(key.returnsAfterAbsence).toBe(0);
    expect(key.clusteredOccurrenceCount).toBe(2);
    expect(key.firstPositionShare).toBe(0);
    expect(key.lastPositionShare).toBe(1);
    expect(key.spanLines).toBe(9);
    expect(key.thirds).toEqual([
      { third: "beginning", count: 2, shareOfOccurrences: 0.3333 },
      { third: "middle", count: 2, shareOfOccurrences: 0.3333 },
      { third: "end", count: 2, shareOfOccurrences: 0.3333 },
    ]);
    expect(key.capitalizedCount).toBe(0);
    expect(key.lineOpeningCount).toBe(0);
    expect(key.lineClosingCount).toBe(0);

    const brass = result.candidates[1];
    expect(brass.writtenIndexes).toEqual([0, 1, 3, 6]);
    expect(brass.gaps).toEqual([1, 2, 3]);
    expect(brass.thirds.map((t) => t.count)).toEqual([2, 1, 1]);

    const mara = result.candidates[4];
    expect(mara.displayForm).toBe("Mara");
    expect(mara.capitalizedCount).toBe(3);
    expect(mara.lineOpeningCount).toBe(3);
    expect(mara.writtenIndexes).toEqual([1, 5, 8]);
    expect(mara.returnsAfterAbsence).toBe(1);
    expect(mara.longestAbsenceLines).toBe(3);
  });

  it("the maximal returning phrase", () => {
    const result = analyzeMotifPhrases(PIECE);
    expect(result.phraseCount).toBe(1);
    expect(result.phrases[0]).toMatchObject({
      normalizedText: "the brass key",
      displayText: "The brass key",
      wordLength: 3,
      contentWordCount: 2,
      contentFamilyKeys: ["brass", "key"],
      count: 4,
      writtenIndexes: [0, 1, 3, 6],
      gaps: [1, 2, 3],
      lineCount: 4,
      lineShare: 0.4444,
    });
    expect(result.coveredLineCount).toBe(4);
    expect(result.coveredLineShare).toBe(0.4444);
    expect(result.longestPhraseWords).toBe(3);
  });
});

describe("motif development: the changing company", () => {
  it("key returns in wholly new company; brass keeps the key", () => {
    const result = analyzeMotifDevelopment(PIECE);
    expect(result.motifCount).toBe(6);
    const key = result.motifs[0];
    expect(key.key).toBe("key");
    expect(key.occurrences.map((row) => row.contextKeys)).toEqual([
      ["brass", "turned", "cold"],
      ["mara", "kept", "brass", "stair"],
      ["brass", "opened", "blue", "door"],
      ["mara", "turned", "river"],
      ["last", "brass", "rested", "door"],
      ["mara", "left", "stair"],
    ]);
    expect(key.occurrences.map((row) => row.newContextKeys)).toEqual([
      ["brass", "turned", "cold"],
      ["mara", "kept", "stair"],
      ["opened", "blue", "door"],
      ["river"],
      ["last", "rested"],
      ["left"],
    ]);
    expect(
      key.occurrences.map((row) => row.cumulativeContextCount),
    ).toEqual([3, 6, 9, 10, 12, 13]);
    expect(key.collocateCount).toBe(13);
    expect(
      key.collocates.map((c) => [c.key, c.occurrenceCount]),
    ).toEqual([
      ["brass", 4],
      ["mara", 3],
      ["turned", 2],
      ["stair", 2],
      ["door", 2],
      ["cold", 1],
      ["kept", 1],
      ["blue", 1],
      ["opened", 1],
      ["river", 1],
      ["last", 1],
      ["rested", 1],
      ["left", 1],
    ]);
    expect(key.collocates[0]).toMatchObject({
      occurrenceShare: 0.6667,
      tokenCount: 4,
      firstWrittenIndex: 0,
      lastWrittenIndex: 6,
    });
    expect(key.steadyContextKeys).toEqual([]);
    expect(key.meanContextSize).toBe(3.5);
    expect(key.solitaryOccurrenceCount).toBe(0);
    expect(key.firstToLast).toEqual({
      firstContextKeys: ["brass", "turned", "cold"],
      secondContextKeys: ["mara", "left", "stair"],
      sharedContextKeys: [],
      addedContextKeys: ["mara", "left", "stair"],
      setAsideContextKeys: ["brass", "turned", "cold"],
      similarity: 0,
    });
    expect(key.firstHalfToSecondHalf.sharedContextKeys).toEqual([
      "brass", "turned", "mara", "stair", "door",
    ]);
    expect(key.firstHalfToSecondHalf.addedContextKeys).toEqual([
      "river", "last", "rested", "left",
    ]);
    expect(key.firstHalfToSecondHalf.setAsideContextKeys).toEqual([
      "cold", "kept", "opened", "blue",
    ]);
    expect(key.firstHalfToSecondHalf.similarity).toBe(0.3846);
    expect(key.formSequence).toEqual([
      "key", "key", "key", "key", "key", "key",
    ]);
    expect(key.formChangeCount).toBe(0);
    expect(key.leftNeighbors).toEqual([
      { label: "brass", count: 4 },
      { label: null, count: 2 },
    ]);
    expect(key.rightNeighbors).toEqual([
      { label: "turned", count: 1 },
      { label: "opened", count: 1 },
      { label: "rested", count: 1 },
      { label: null, count: 3 },
    ]);

    const brass = result.motifs[1];
    expect(brass.steadyContextKeys).toEqual(["key"]);
    const light = result.motifs[5];
    expect(light.steadyContextKeys).toEqual(["cold", "river"]);
  });

  it("a narrower window reads narrower company", () => {
    const result = analyzeMotifDevelopment({
      lines: PIECE.split("\n"),
      contextWindowWords: 1,
    });
    const key = result.motifs[0];
    expect(key.occurrences[0].contextKeys).toEqual(["brass", "turned"]);
    expect(key.occurrences[3].contextKeys).toEqual([]);
    expect(key.solitaryOccurrenceCount).toBeGreaterThan(0);
  });
});

describe("placement, constellation, declared, shapes", () => {
  it("placement and carriers", () => {
    const placement = analyzeMotifPlacement(PIECE);
    expect(placement.motifs.map((row) => [row.key, row.spacing])).toEqual([
      ["key", "near-even"],
      ["brass", "varied"],
      ["cold", "near-even"],
      ["river", "near-even"],
      ["mara", "near-even"],
      ["light", "near-even"],
    ]);
    expect(placement.motifs[0]).toMatchObject({
      coversEveryStanza: true,
      isFrameMotif: true,
      inFirstLine: true,
      inLastLine: true,
    });
    expect(placement.motifs[4].returnAfterAbsenceIndexes).toEqual([5]);
    expect(placement.linesWithCandidate).toBe(9);
    expect(placement.thirds.map((t) => [t.count, t.shareOfOccurrences]))
      .toEqual([
        [9, 0.375],
        [8, 0.3333],
        [7, 0.2917],
      ]);
    expect(placement.longestStretchWithoutCandidate).toEqual({
      lineCount: 0, startWrittenIndex: null, endWrittenIndex: null,
    });
    expect(placement.voices).toEqual([
      {
        label: null,
        lineCount: 9,
        wordCount: 67,
        candidateOccurrenceCount: 24,
        candidateKeys: ["key", "brass", "cold", "river", "mara", "light"],
        candidateCount: 6,
      },
    ]);
  });

  it("meetings, never-meetings, and one constellation", () => {
    const result = analyzeMotifConstellation(PIECE);
    expect(result.consideredKeys).toEqual([
      "key", "brass", "cold", "river", "mara", "light",
    ]);
    expect(result.meetingPairCount).toBe(10);
    expect(result.neverMeetingPairCount).toBe(5);
    expect(
      result.pairs.map((pair) => [
        pair.firstKey, pair.secondKey, pair.sharedLineCount,
      ]),
    ).toEqual([
      ["key", "brass", 4],
      ["key", "mara", 3],
      ["cold", "light", 3],
      ["cold", "river", 3],
      ["river", "light", 3],
      ["brass", "cold", 1],
      ["key", "cold", 1],
      ["brass", "mara", 1],
      ["key", "river", 1],
      ["river", "mara", 1],
    ]);
    expect(result.pairs[0]).toMatchObject({
      sharedWrittenIndexes: [0, 1, 3, 6],
      sharedStanzaCount: 3,
      lineJaccard: 0.6667,
      shareOfFirstLines: 0.6667,
      shareOfSecondLines: 1,
      sameLineSet: false,
    });
    expect(result.pairs[2]).toMatchObject({
      lineJaccard: 0.75,
      shareOfFirstLines: 0.75,
      shareOfSecondLines: 1,
    });
    expect(result.constellationCount).toBe(1);
    expect(result.constellations[0]).toMatchObject({
      keys: ["key", "brass", "cold", "river", "mara", "light"],
      size: 6,
      meetingPairCount: 10,
      lineCount: 9,
    });
    expect(result.isolatedKeys).toEqual([]);
  });

  it("declared motifs read against the page", () => {
    const result = analyzeDeclaredMotifs({
      lines: PIECE.split("\n"),
      declaredMotifs: [
        { name: "Brass key", forms: ["the brass key", "brass key"] },
        { name: "Silver bell" },
      ],
    });
    expect(result.declaredCount).toBe(2);
    const brassKey = result.declared[0];
    expect(brassKey.count).toBe(4);
    expect(brassKey.formCounts).toEqual([
      { label: "the brass key", count: 4 },
      { label: "brass key", count: 0 },
    ]);
    expect(brassKey.writtenIndexes).toEqual([0, 1, 3, 6]);
    expect(brassKey.absent).toBe(false);
    expect(brassKey.matchedCandidateKeys).toEqual(["key", "brass"]);
    expect(brassKey.matchedPhraseTexts).toEqual(["the brass key"]);
    expect(brassKey.occurrences[0]).toMatchObject({
      displayText: "The brass key",
      formText: "the brass key",
    });
    expect(result.declared[1]).toMatchObject({
      name: "Silver bell",
      formTexts: ["silver bell"],
      count: 0,
      absent: true,
      firstWrittenIndex: null,
    });
    expect(result.absentNames).toEqual(["Silver bell"]);
    expect(result.undeclaredCandidateKeys).toEqual([
      "cold", "river", "mara", "light",
    ]);
    expect(result.undeclaredCandidateCount).toBe(4);
  });

  it("named shapes and the aggregate", () => {
    expect(analyzeMotifShapes(PIECE).matchedShapeIds).toEqual([
      "frame-motif",
      "every-stanza-motif",
      "motif-constellation",
      "transforming-context",
      "steady-company",
    ]);
    const withDeclared = analyzeMotifShapes({
      lines: PIECE.split("\n"),
      declaredMotifs: [{ name: "Silver bell" }],
    });
    expect(withDeclared.matchedShapeIds).toContain("declared-motif-absent");
    const transforming = withDeclared.matches.find(
      (match) => match.id === "transforming-context",
    );
    expect(transforming?.motifKeys).toEqual(["key", "cold"]);
    const steady = withDeclared.matches.find(
      (match) => match.id === "steady-company",
    );
    expect(steady?.motifKeys).toEqual(["brass", "mara", "light"]);

    const analysis = analyzeMotifDepth(PIECE);
    expect(analysis.version).toBe("motif-depth-1");
    expect(analysis.summary[0]).toContain("9 written lines in 3 stanzas");
    expect(analysis.summary.join(" ")).toContain(
      "what it means is the writer's and the reader's work, and is not measured here",
    );
    expect(analyzeMotifDepth(PIECE)).toEqual(analysis);
  });
});

describe("form families and writer adjustments", () => {
  it("inflections gather, exact forms kept beside the family", () => {
    const result = analyzeMotifCandidates([
      "The bell rings",
      "Bells ringing over the harbor",
      "Ring the bell at dawn",
    ]);
    expect(result.candidates.map((c) => [c.key, c.count])).toEqual([
      ["bell", 3],
      ["rings", 3],
    ]);
    expect(result.candidates[0].forms).toEqual([
      { form: "bell", count: 2, writtenIndexes: [0, 2] },
      { form: "bells", count: 1, writtenIndexes: [1] },
    ]);
    expect(result.candidates[0].sharedBaseForms).toEqual(["bell"]);
    expect(
      result.candidates[1].forms.map((form) => form.form),
    ).toEqual(["rings", "ringing", "ring"]);
    expect(result.candidates[1].sharedBaseForms).toEqual(["ring"]);
    const development = analyzeMotifDevelopment([
      "The bell rings",
      "Bells ringing over the harbor",
      "Ring the bell at dawn",
    ]);
    expect(development.motifs[1].formSequence).toEqual([
      "rings", "ringing", "ring",
    ]);
    expect(development.motifs[1].formChangeCount).toBe(2);
  });

  it("stop words, restored small words, exclusions, minimums", () => {
    const lines = ["No no no, the ash ash ash"];
    expect(
      analyzeMotifCandidates(lines).candidates.map((c) => c.key),
    ).toEqual(["ash"]);
    expect(
      analyzeMotifCandidates({ lines, includedWords: ["no"] })
        .candidates.map((c) => [c.key, c.count]),
    ).toEqual([
      ["ash", 3],
      ["no", 3],
    ]);
    expect(
      analyzeMotifCandidates({ lines, excludedWords: ["ash"] })
        .candidateCount,
    ).toBe(0);
    expect(
      analyzeMotifCandidates({ lines, additionalStopWords: ["ash"] })
        .candidateCount,
    ).toBe(0);
    const atTwo = analyzeMotifCandidates({
      lines: PIECE.split("\n"),
      minOccurrences: 2,
    });
    expect(atTwo.candidates.map((c) => c.key)).toContain("door");
    expect(atTwo.candidates.map((c) => c.key)).toContain("stair");
    expect(atTwo.candidateCount).toBe(9);
  });

  it("helpers", () => {
    expect(normalizeMotifWords("Mara's KEY, cold-lit!")).toEqual([
      "mara", "key", "cold", "lit",
    ]);
    expect(isMotifStopWord("the")).toBe(true);
    expect(isMotifStopWord("being")).toBe(true);
    expect(isMotifStopWord("brass")).toBe(false);
    expect(motifWordBases("rings")).toContain("ring");
    expect(motifWordBases("ran")).toContain("run");
    expect(motifContextSimilarity(["a", "b"], ["b", "c"])).toBe(0.3333);
    expect(motifContextSimilarity([], [])).toBe(1);
    expect(motifContextSimilarity(["a"], [])).toBe(0);
  });
});

describe("phrases, shapes, and carriers in isolation", () => {
  it("overlapping phrase occurrences counted as written", () => {
    const result = analyzeMotifPhrases([
      "Cold light cold light",
      "Cold light over water",
      "The cold light returns",
    ]);
    const phrase = result.phrases.find(
      (row) => row.normalizedText === "cold light",
    );
    expect(phrase).toMatchObject({
      count: 4,
      writtenIndexes: [0, 0, 1, 2],
      gaps: [0, 1, 1],
    });
  });

  it("late return, clustered return, even return, paired motifs", () => {
    const late = analyzeMotifShapes([
      "The bell over the harbor",
      "Gulls crying over foam",
      "Lanterns along the quay",
      "Tide turning under piers",
      "Frost on the road",
      "Maps soft at edges",
      "The bell over the town",
      "The bell at evening",
    ]);
    expect(late.matchedShapeIds).toContain("late-return");
    expect(late.matchedShapeIds).toContain("frame-motif");

    const clustered = analyzeMotifShapes([
      "Bell bell bell in the tower",
      "Gulls crying over foam",
      "Lanterns along the quay",
      "Tide turning under piers",
    ]);
    expect(clustered.matchedShapeIds).toContain("clustered-return");
    expect(clustered.matchedShapeIds).toContain("single-motif");

    const even = analyzeMotifPlacement([
      "The bell at dawn",
      "Gulls crying over foam",
      "Lanterns along the quay",
      "The bell at noon",
      "Tide turning under piers",
      "Frost on the road",
      "The bell at dusk",
    ]);
    const bell = even.motifs.find((row) => row.key === "bell");
    expect(bell).toMatchObject({ spacing: "even", gaps: [3, 3] });
    expect(
      analyzeMotifShapes([
        "The bell at dawn",
        "Gulls crying over foam",
        "Lanterns along the quay",
        "The bell at noon",
        "Tide turning under piers",
        "Frost on the road",
        "The bell at dusk",
      ]).matchedShapeIds,
    ).toContain("evenly-returning-motif");

    const paired = analyzeMotifShapes([
      "The brass key turned",
      "Gulls crying over foam",
      "The brass key rested",
      "Lanterns along the quay",
      "The brass key waited",
    ]);
    expect(paired.matchedShapeIds).toContain("paired-motifs");
  });

  it("voices, sections, and supplied stanza indexes", () => {
    const lines: MotifDepthLineInput[] = [
      { voice: "lead", section: "Verse", stanzaIndex: 5, text: "The bell over the harbor" },
      { voice: "group", section: "Hook", stanzaIndex: 5, text: "Ring the bell home" },
      { voice: "lead", section: "Verse", stanzaIndex: 9, text: "The bell over the town" },
    ];
    const placement = analyzeMotifPlacement({ lines });
    expect(placement.stanzaCount).toBe(2);
    expect(placement.voices.map((row) => [
      row.label, row.lineCount, row.candidateOccurrenceCount,
    ])).toEqual([
      ["lead", 2, 2],
      ["group", 1, 1],
    ]);
    expect(placement.sections.map((row) => row.label)).toEqual([
      "Verse", "Hook",
    ]);
    const bell = placement.motifs.find((row) => row.key === "bell");
    expect(bell).toMatchObject({ coversEveryStanza: true, stanzaCount: 2 });
  });

  it("empty, single-line, and no-return pieces", () => {
    const empty = analyzeMotifDepth("");
    expect(empty.candidates.writtenLineCount).toBe(0);
    expect(empty.shapes.matches).toEqual([]);
    expect(empty.summary[0]).toContain("No written lines yet");

    const single = analyzeMotifDepth(["The brass key turned"]);
    expect(single.candidates.candidateCount).toBe(0);
    expect(single.shapes.matchedShapeIds).toEqual(["no-recurring-motif"]);

    const noReturn = analyzeMotifDepth([
      "Brass key turned slowly",
      "River light over harbor",
      "Mara waited beside stair",
    ]);
    expect(noReturn.candidates.candidateCount).toBe(0);
    expect(noReturn.shapes.matchedShapeIds).toEqual(["no-recurring-motif"]);
  });
});

describe("options, caps, catalog, and no-grading gates", () => {
  it("set-aside options fall back to stated defaults, named", () => {
    const setAside = analyzeMotifDepth({
      lines: PIECE.split("\n"),
      minOccurrences: 1,
      maxPhraseWords: 1,
      contextWindowWords: 0,
      returnAbsenceLines: 0,
    });
    expect(setAside.candidates.minOccurrences).toBe(3);
    expect(setAside.phrases.maxPhraseWords).toBe(4);
    expect(setAside.development.contextWindowWords).toBe(4);
    expect(setAside.placement.returnAbsenceLines).toBe(3);
    expect(
      setAside.notes.filter((note) => note.includes("was set aside")),
    ).toHaveLength(4);
  });

  it("caps keep counts exact", () => {
    const many = Array.from(
      { length: MAX_MOTIF_LINES + 1 },
      (_, i) => `Line ${i} walking`,
    );
    const capped = analyzeMotifCandidates(many);
    expect(capped.writtenLineCount).toBe(MAX_MOTIF_LINES);
    expect(capped.omittedWrittenLineCount).toBe(1);
    expect(capped.notes.join(" ")).toContain("left out of the readings");

    const families = analyzeMotifCandidates(
      Array.from(
        { length: 30 },
        (_, i) => `marker${i} marker${i} marker${i}`,
      ),
    );
    expect(families.candidateCount).toBe(30);
    expect(families.candidates).toHaveLength(24);
    expect(families.omittedCandidateCount).toBe(6);

    const occurrences = analyzeMotifDevelopment(
      Array.from({ length: 30 }, () => "The bell over the harbor"),
    );
    const bell = occurrences.motifs.find((row) => row.key === "bell");
    expect(bell?.count).toBe(30);
    expect(bell?.occurrences).toHaveLength(24);
    expect(bell?.omittedOccurrenceCount).toBe(6);
  });

  it("features and shapes carry tradition, limits, provenance", () => {
    expect(MOTIF_DEPTH_FEATURE_IDS).toEqual([
      "motif-candidates",
      "motif-phrases",
      "motif-development",
      "placement-and-carriers",
      "motif-constellation",
      "declared-and-named-shapes",
    ]);
    for (const feature of MOTIF_DEPTH_FEATURES) {
      expect(feature.tradition.length).toBeGreaterThan(0);
      expect(feature.definition.length).toBeGreaterThan(0);
      expect(feature.detection.length).toBeGreaterThan(0);
      expect(feature.limits.length).toBeGreaterThan(0);
      expect(feature.example.length).toBeGreaterThan(0);
      expect(feature.provenance.licenseLane).toBe("original");
      expect(feature.provenance.version).toBe("motif-depth-1");
      expect(getMotifDepthFeature(feature.id)).toBe(feature);
    }
    expect(getMotifDepthFeature("nope")).toBeNull();

    expect(MOTIF_SHAPE_IDS).toHaveLength(12);
    for (const shape of MOTIF_SHAPES) {
      expect(shape.tradition.length).toBeGreaterThan(0);
      expect(shape.definition.length).toBeGreaterThan(0);
      expect(shape.limits.length).toBeGreaterThan(0);
      expect(shape.provenance.licenseLane).toBe("original");
      expect(getMotifShape(shape.id)).toBe(shape);
    }
    expect(getMotifShape("leitmotif")).toBeNull();
  });

  it("no error language and no grading keys anywhere", () => {
    const analysis = analyzeMotifDepth({
      lines: PIECE.split("\n"),
      declaredMotifs: [
        { name: "Brass key", forms: ["the brass key", "brass key"] },
        { name: "Silver bell" },
      ],
    });
    const copy = [
      ...analysis.summary,
      ...analysis.notes,
      ...analysis.assumptions,
      ...analysis.shapes.matches.map((match) => match.evidence),
      ...MOTIF_DEPTH_FEATURES.flatMap((f) => [
        f.name, f.tradition, f.definition, f.detection, f.limits, f.example,
      ]),
      ...MOTIF_SHAPES.flatMap((s) => [
        s.name, s.tradition, s.definition, s.limits,
      ]),
    ];
    for (const text of copy) {
      expect(errorLanguageIn(text), text).toBeNull();
    }
    const forbidden = new Set([
      "error", "severity", "score", "rank", "grade", "level",
      "correct", "fix",
    ]);
    const walk = (value: unknown): void => {
      if (Array.isArray(value)) {
        value.forEach(walk);
      } else if (value !== null && typeof value === "object") {
        for (const [key, entry] of Object.entries(value)) {
          expect(forbidden.has(key), key).toBe(false);
          walk(entry);
        }
      }
    };
    walk(analysis);
    walk(MOTIF_DEPTH_FEATURES);
    walk(MOTIF_SHAPES);
  });
});
