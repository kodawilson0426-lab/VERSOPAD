// Voice depth analyzer tests (wave 17, lane 2).
// Fixtures are hand-computed: labelled-voice distribution over
// written lines, diction and signature concentration, sentence
// segments split on punctuation, stance lexicons (a word on two
// lists counted in both), address/self-reference candidates, and
// line-length rhythm with exact repeats. The descriptive rule is
// asserted mechanically: no graded keys and no error language.
import { describe, expect, it } from "vitest";
import {
  FIRST_PLURAL_WORDS,
  FIRST_SINGULAR_WORDS,
  IMPERATIVE_STARTERS,
  META_WORDS,
  SECOND_PERSON_WORDS,
  STANCE_CATEGORIES,
  STANCE_CATEGORY_IDS,
  VOICE_DEPTH_FEATURES,
  VOICE_STOPWORDS,
  analyzeAddress,
  analyzeDictionSignature,
  analyzeSentenceShape,
  analyzeStanceMarkers,
  analyzeVoiceDepth,
  analyzeVoiceDistribution,
  analyzeVoiceRhythm,
  classifyVoiceWord,
  getStanceCategory,
  getVoiceDepthFeature,
  isStanceCategoryId,
  isVoiceContraction,
  lineLengthKind,
  normalizeVoiceWord,
  voiceWordBases,
  type VoiceDepthInput,
} from "../src/engine/voiceDepth";
import { FORBIDDEN_FLAG_KEYS, errorLanguageIn } from "../src/engine/gates";

// Hand-counted fixture (51 written words):
//  words per line:        9 | 8 | 8 | 9 | 9 | 8
//  voices:                A   A   B   B   A   —
//  stance certainty:      surely | — | — | — | surely | —   = 2
//  stance hedging:        — | maybe | — | — | — | —          = 1
//  stance negation:       — | cannot | never never | — | — | — = 3
//  person: i×5, me×2, we×1, you×3; meta: write×1
//  line 4 repeats line 0 word for word (a refrain candidate).
const FIXTURE: VoiceDepthInput = {
  lines: [
    {
      text: "I surely know the river, I know the road.",
      section: "Verse",
      voice: "A",
      stanzaIndex: 0,
    },
    {
      text: "Maybe the river remembers what I cannot say.",
      section: "Verse",
      voice: "A",
    },
    { text: "You never call, you never write, do you?", section: "Hook", voice: "B" },
    { text: "Call me when the river rises, call me home.", section: "Hook", voice: "B" },
    {
      text: "I surely know the river, I know the road.",
      section: "Verse",
      voice: "A",
      stanzaIndex: 1,
    },
    { text: "Oh river, oh road — we carry it all." },
  ],
};

describe("voice distribution", () => {
  it("divides lines and words across labelled and unlabelled voices", () => {
    const result = analyzeVoiceDistribution(FIXTURE);
    expect(result.writtenLineCount).toBe(6);
    expect(result.wordCount).toBe(51);
    expect(result.tokenCount).toBe(51);
    expect(result.labelledVoiceCount).toBe(2);
    expect(result.unlabelledLineCount).toBe(1);
    expect(result.unlabelledWordCount).toBe(8);
    expect(result.unlabelledLineShare).toBeCloseTo(1 / 6);
    expect(result.openingVoice).toBe("A");
    expect(result.closingVoice).toBeNull();
    // First-appearance order, never size order.
    expect(result.voices.map((v) => v.voice)).toEqual(["A", "B", null]);
    const [a, b, unlabelled] = result.voices;
    expect(a).toMatchObject({
      lineCount: 3,
      wordCount: 26,
      firstLineIndex: 0,
      lastLineIndex: 4,
      runCount: 2,
      longestRunLength: 2,
      returnCount: 1,
      sections: ["Verse"],
    });
    expect(a.lineShare).toBeCloseTo(0.5);
    expect(a.wordShare).toBeCloseTo(26 / 51);
    expect(b).toMatchObject({
      lineCount: 2,
      wordCount: 17,
      firstLineIndex: 2,
      lastLineIndex: 3,
      runCount: 1,
      longestRunLength: 2,
      returnCount: 0,
      sections: ["Hook"],
    });
    expect(unlabelled).toMatchObject({ lineCount: 1, wordCount: 8, sections: [] });
  });

  it("counts runs, turns, transitions, and returns after an absence", () => {
    const result = analyzeVoiceDistribution(FIXTURE);
    expect(result.runCount).toBe(4);
    expect(result.turnCount).toBe(3);
    expect(
      result.runs.map((r) => [r.voice, r.startLineIndex, r.endLineIndex, r.length]),
    ).toEqual([
      ["A", 0, 1, 2],
      ["B", 2, 3, 2],
      ["A", 4, 4, 1],
      [null, 5, 5, 1],
    ]);
    expect(result.longestRun).toMatchObject({ voice: "A", length: 2, wordCount: 17 });
    expect(result.transitions).toEqual([
      { from: "A", to: "B", count: 1, lineIndices: [2] },
      { from: "A", to: null, count: 1, lineIndices: [5] },
      { from: "B", to: "A", count: 1, lineIndices: [4] },
    ]);
    expect(result.returns).toEqual([
      { voice: "A", lineIndex: 4, absenceLength: 2 },
    ]);
  });

  it("splits beginning, middle, and end and profiles sections", () => {
    const result = analyzeVoiceDistribution(FIXTURE);
    expect(
      result.thirds.map((t) => [t.third, t.lineCount, t.wordCount]),
    ).toEqual([
      ["beginning", 2, 17],
      ["middle", 2, 17],
      ["end", 2, 17],
    ]);
    expect(result.thirds[2].voices).toEqual([
      { voice: "A", lineCount: 1 },
      { voice: null, lineCount: 1 },
    ]);
    expect(result.voices[0].thirds.map((t) => t.lineCount)).toEqual([2, 0, 1]);
    expect(result.sections.map((s) => [s.section, s.lineCount, s.wordCount])).toEqual([
      ["Verse", 3, 26],
      ["Hook", 2, 17],
      [null, 1, 8],
    ]);
    expect(result.sections[0].voices).toEqual([
      { voice: "A", lineCount: 3, wordCount: 26 },
    ]);
  });

  it("blank lines neither extend nor break a run", () => {
    const result = analyzeVoiceDistribution({
      lines: [
        { text: "first line here", voice: "A" },
        { text: "   ", voice: "B" },
        { text: "second line here", voice: "A" },
        { text: "answer line here", voice: "B" },
      ],
    });
    expect(result.writtenLineCount).toBe(3);
    expect(result.runs.map((r) => [r.voice, r.length, r.lineIndices])).toEqual([
      ["A", 2, [0, 2]],
      ["B", 1, [3]],
    ]);
    expect(result.returns).toEqual([]);
  });

  it("a single unlabelled voice is described, with the limit named", () => {
    const result = analyzeVoiceDistribution("one line\nanother line");
    expect(result.labelledVoiceCount).toBe(0);
    expect(result.voices).toHaveLength(1);
    expect(result.voices[0].voice).toBeNull();
    expect(result.notes.join(" ")).toContain("one unlabelled voice");
  });

  it("accepts a text block and a bare line list", () => {
    expect(analyzeVoiceDistribution("a b c\nd e").wordCount).toBe(5);
    expect(analyzeVoiceDistribution(["a b", "c"]).writtenLineCount).toBe(2);
  });
});

describe("diction signature", () => {
  it("counts distinct, single-use, and returning words", () => {
    const result = analyzeDictionSignature(FIXTURE);
    expect(result.wordCount).toBe(51);
    expect(result.distinctWordCount).toBe(25);
    expect(result.typeTokenRatio).toBeCloseTo(25 / 51);
    expect(result.singleUseWordCount).toBe(14);
    expect(result.singleUseShareOfDistinct).toBeCloseTo(14 / 25);
    expect(result.returningWordCount).toBe(11);
    expect(result.contentWordCount).toBe(27);
    expect(result.distinctContentWordCount).toBe(14);
    expect(result.contentShareOfWords).toBeCloseTo(27 / 51);
    expect(result.topContentWords.slice(0, 6).map((w) => [w.word, w.count])).toEqual([
      ["river", 5],
      ["know", 4],
      ["call", 3],
      ["road", 3],
      ["never", 2],
      ["surely", 2],
    ]);
    expect(result.topContentWords[0].lineIndices).toEqual([0, 1, 3, 4, 5]);
    expect(result.topContentWords[0].voices).toEqual(["A", "B", null]);
  });

  it("measures word lengths and contractions", () => {
    const result = analyzeDictionSignature(FIXTURE);
    expect(result.meanWordLength).toBeCloseTo(186 / 51);
    expect(result.wordLengthBuckets.map((b) => [b.bucket, b.count])).toEqual([
      ["1-3", 23],
      ["4-6", 27],
      ["7-9", 1],
      ["10+", 0],
    ]);
    expect(result.longWordCount).toBe(1); // remembers
    expect(result.contractionCount).toBe(0);

    const contractions = analyzeDictionSignature([
      "I can't say we won't go, Mara's coat in hand",
    ]);
    expect(contractions.wordCount).toBe(10);
    expect(contractions.contractionCount).toBe(2);
    expect(contractions.contractionShare).toBeCloseTo(2 / 10);
  });

  it("finds signature words concentrated in one labelled voice", () => {
    const result = analyzeDictionSignature(FIXTURE);
    const [a, b, unlabelled] = result.voices;
    expect(a).toMatchObject({
      voice: "A",
      wordCount: 26,
      distinctWordCount: 11,
      contentWordCount: 15,
      distinctContentWordCount: 8,
    });
    expect(a.meanWordLength).toBeCloseTo(98 / 26);
    expect(a.signatureWords).toEqual([
      {
        word: "know",
        count: 4,
        totalCount: 4,
        concentration: 1,
        lineIndices: [0, 4],
      },
      {
        word: "surely",
        count: 2,
        totalCount: 2,
        concentration: 1,
        lineIndices: [0, 4],
      },
    ]);
    // river (3 of 5 in A) and road (2 of 3 in A) stay below 0.75.
    expect(b.signatureWords.map((w) => [w.word, w.count])).toEqual([
      ["call", 3],
      ["never", 2],
    ]);
    expect(unlabelled.signatureWords).toEqual([]);
    expect(result.signatureMinCount).toBe(2);
    expect(result.signatureMinConcentration).toBe(0.75);
  });

  it("measures vocabulary overlap between labelled voices", () => {
    const result = analyzeDictionSignature(FIXTURE);
    expect(result.overlaps).toEqual([
      {
        voiceA: "A",
        voiceB: "B",
        sharedDistinctWordCount: 2,
        unionDistinctWordCount: 20,
        jaccard: 0.1,
        sharedWords: ["river", "the"],
      },
    ]);
  });

  it("honours signature thresholds and notes unusable ones", () => {
    const relaxed = analyzeDictionSignature({
      ...FIXTURE,
      signatureMinConcentration: 0.6,
    });
    expect(relaxed.voices[0].signatureWords.map((w) => w.word)).toEqual([
      "know",
      "river",
      "surely",
      "road",
    ]);
    const strict = analyzeDictionSignature({ ...FIXTURE, signatureMinCount: 5 });
    expect(strict.voices.every((v) => v.signatureWords.length === 0)).toBe(true);

    const fallback = analyzeDictionSignature({
      ...FIXTURE,
      signatureMinCount: 0,
      signatureMinConcentration: 2,
    });
    expect(fallback.signatureMinCount).toBe(2);
    expect(fallback.signatureMinConcentration).toBe(0.75);
    expect(fallback.notes.join(" ")).toContain("default of 2 was used");
    expect(fallback.notes.join(" ")).toContain("default of 0.75 was used");
  });

  it("digits are tokens, not words, in diction", () => {
    const result = analyzeDictionSignature(["route 66 at dawn"]);
    expect(result.wordCount).toBe(3);
    expect(result.distinctWordCount).toBe(3);
  });
});

describe("sentence shape", () => {
  it("segments the fixture into five statements and one question", () => {
    const result = analyzeSentenceShape(FIXTURE);
    expect(result.segmentCount).toBe(6);
    expect(result.segmentsPerLine).toBe(1);
    expect(result.multiSegmentLineCount).toBe(0);
    expect(result.segmentWordStats).toMatchObject({
      count: 6,
      total: 51,
      min: 8,
      max: 9,
    });
    expect(result.segmentWordStats.mean).toBeCloseTo(8.5);
    expect(result.segmentWordStats.median).toBeCloseTo(8.5);
    expect(result.shortSegmentCount).toBe(0);
    expect(result.mediumSegmentCount).toBe(6);
    expect(result.longSegmentCount).toBe(0);
    expect(
      result.kindCounts.map((k) => [k.kind, k.count]),
    ).toEqual([
      ["statement", 5],
      ["question", 1],
      ["exclamation", 0],
      ["ellipsis", 0],
      ["open", 0],
    ]);
    expect(result.segments[2]).toMatchObject({
      lineIndex: 2,
      voice: "B",
      kind: "question",
      wordCount: 8,
      openingWord: "you",
      closingWord: "you",
    });
    expect(result.recurringOpeningWords).toEqual([
      { word: "i", count: 2, lineIndices: [0, 4] },
    ]);
    expect(result.recurringClosingWords).toEqual([
      { word: "road", count: 2, lineIndices: [0, 4] },
    ]);
    expect(result.voices.map((v) => [v.voice, v.segmentCount, v.questionCount])).toEqual([
      ["A", 3, 0],
      ["B", 2, 1],
      [null, 1, 0],
    ]);
  });

  it("splits multi-segment lines and reads every ending kind", () => {
    const result = analyzeSentenceShape([
      "Wait... what now? Go!",
      "no terminal mark here",
      "One. Two short ones. A much longer closing segment carries on past the others here tonight.",
    ]);
    expect(result.segmentCount).toBe(7);
    expect(result.multiSegmentLineIndices).toEqual([0, 2]);
    expect(result.segments.map((s) => [s.kind, s.wordCount])).toEqual([
      ["ellipsis", 1],
      ["question", 2],
      ["exclamation", 1],
      ["open", 4],
      ["statement", 1],
      ["statement", 3],
      ["statement", 12],
    ]);
    expect(result.shortSegmentCount).toBe(6);
    expect(result.mediumSegmentCount).toBe(1);
  });

  it("an unpunctuated lyric reads as open segments, named as such", () => {
    const result = analyzeSentenceShape(["river road home", "carry it all"]);
    expect(result.kindCounts.find((k) => k.kind === "open")?.count).toBe(2);
    expect(result.notes.join(" ")).toContain("open segment");
  });
});

describe("stance markers", () => {
  it("counts the fixture categories with evidence", () => {
    const result = analyzeStanceMarkers(FIXTURE);
    expect(result.totalMarkerCount).toBe(6);
    expect(result.markerBearingLineCount).toBe(4);
    expect(result.markerBearingLineShare).toBeCloseTo(4 / 6);
    const byCategory = new Map(result.categories.map((c) => [c.category, c]));
    expect(byCategory.get("certainty")).toMatchObject({
      count: 2,
      distinctWordCount: 1,
      lineCount: 2,
    });
    expect(byCategory.get("certainty")?.per100Words).toBeCloseTo((2 / 51) * 100);
    expect(byCategory.get("certainty")?.words).toEqual([
      { word: "surely", count: 2, lineIndices: [0, 4] },
    ]);
    expect(byCategory.get("hedging")?.count).toBe(1);
    expect(byCategory.get("negation")?.words).toEqual([
      { word: "never", count: 2, lineIndices: [2] },
      { word: "cannot", count: 1, lineIndices: [1] },
    ]);
    expect(byCategory.get("modal")?.count).toBe(0);
    expect(byCategory.get("intensifier")?.count).toBe(0);
    expect(byCategory.get("downtoner")?.count).toBe(0);
    expect(result.certaintyAndHedgingLineIndices).toEqual([]);
    expect(result.certaintyToHedgingRatio).toBeCloseTo(2);
  });

  it("distributes stance across voices and thirds", () => {
    const result = analyzeStanceMarkers(FIXTURE);
    const voiceCounts = (voice: string | null) =>
      result.voices
        .find((v) => v.voice === voice)
        ?.categories.map((c) => [c.category, c.count]);
    expect(voiceCounts("A")).toEqual([
      ["certainty", 2],
      ["hedging", 1],
      ["intensifier", 0],
      ["downtoner", 0],
      ["negation", 1],
      ["modal", 0],
    ]);
    expect(voiceCounts("B")?.find(([c]) => c === "negation")?.[1]).toBe(2);
    expect(
      result.thirds.map((t) =>
        t.categories.filter((c) => c.count > 0).map((c) => [c.category, c.count]),
      ),
    ).toEqual([
      [
        ["certainty", 1],
        ["hedging", 1],
        ["negation", 1],
      ],
      [["negation", 2]],
      [["certainty", 1]],
    ]);
  });

  it("a word on two lists counts in both, openly", () => {
    const result = analyzeStanceMarkers(["absolutely somewhat sure"]);
    const byCategory = new Map(result.categories.map((c) => [c.category, c.count]));
    expect(byCategory.get("certainty")).toBe(2); // absolutely, sure
    expect(byCategory.get("intensifier")).toBe(1); // absolutely
    expect(byCategory.get("hedging")).toBe(1); // somewhat
    expect(byCategory.get("downtoner")).toBe(1); // somewhat
    expect(result.totalMarkerCount).toBe(5);
    expect(result.certaintyAndHedgingLineIndices).toEqual([0]);
  });

  it("folds inflections back to the listed base", () => {
    const result = analyzeStanceMarkers(["it seemed plain, she refuses"]);
    // Exact listed forms are the evidence words; an unlisted
    // inflection folds back to its listed base.
    expect(result.occurrences.map((o) => [o.word, o.category])).toEqual([
      ["seemed", "hedging"],
      ["plain", "certainty"],
      ["refuses", "negation"],
    ]);
    const folded = analyzeStanceMarkers(["she is refusing, it is seeming"]);
    expect(folded.occurrences.map((o) => [o.word, o.category])).toEqual([
      ["refuse", "negation"],
      ["seem", "hedging"],
    ]);
  });

  it("ratio is null, never infinite, with no hedging word", () => {
    const result = analyzeStanceMarkers(["surely certainly always"]);
    expect(result.certaintyToHedgingRatio).toBeNull();
    expect(JSON.stringify(result)).not.toMatch(/NaN|Infinity/);
  });

  it("writer-added words join; excluded words leave; unknowns are noted", () => {
    const added = analyzeStanceMarkers({
      lines: ["the undertow pulls surely"],
      additionalStanceWords: { certainty: ["undertow"] },
    });
    expect(
      added.categories.find((c) => c.category === "certainty")?.count,
    ).toBe(2);

    const excluded = analyzeStanceMarkers({
      lines: ["surely surely"],
      excludedWords: ["surely"],
    });
    expect(excluded.totalMarkerCount).toBe(0);
    expect(excluded.notes.join(" ")).toContain("left out of every lexicon");

    const unknown = analyzeStanceMarkers({
      lines: ["surely"],
      additionalStanceWords: {
        bogus: ["zzz"],
        certainty: ["two words"],
      } as VoiceDepthInput["additionalStanceWords"],
    });
    expect(unknown.notes.join(" ")).toContain('unknown category "bogus"');
    expect(unknown.notes.join(" ")).toContain("contains a space");
  });

  it("no known stance word says so as a lexicon limit", () => {
    const result = analyzeStanceMarkers(["zzzqq vvvxx"]);
    expect(result.totalMarkerCount).toBe(0);
    expect(result.notes.join(" ")).toContain("limit of the lexicon");
  });
});

describe("address and self-reference", () => {
  it("counts person words in the fixture", () => {
    const result = analyzeAddress(FIXTURE);
    const byPerson = new Map(result.persons.map((p) => [p.person, p]));
    expect(byPerson.get("first-singular")).toMatchObject({
      count: 7,
      lineCount: 4,
      inQuotesCount: 0,
      outsideQuotesCount: 7,
    });
    expect(byPerson.get("first-singular")?.words).toEqual([
      { word: "i", count: 5 },
      { word: "me", count: 2 },
    ]);
    expect(byPerson.get("first-plural")?.count).toBe(1);
    expect(byPerson.get("second")).toMatchObject({ count: 3, lineCount: 1 });
    expect(result.questionCount).toBe(1);
    expect(result.questionLineIndices).toEqual([2]);
  });

  it("finds imperative, vocative, and meta candidates", () => {
    const result = analyzeAddress(FIXTURE);
    expect(result.imperativeCandidates).toEqual([
      {
        lineIndex: 3,
        segmentIndex: 0,
        voice: "B",
        word: "call",
        segmentText: "Call me when the river rises, call me home.",
      },
    ]);
    expect(result.vocativeCandidates).toEqual([
      { lineIndex: 5, voice: null, marker: "oh", addressedWord: "river" },
      { lineIndex: 5, voice: null, marker: "oh", addressedWord: "road" },
    ]);
    expect(result.metaOccurrences).toEqual([
      { word: "write", lineIndex: 2, voice: "B" },
    ]);
    expect(result.directAddressLineIndices).toEqual([2, 3, 5]);
    expect(result.directAddressLineShare).toBeCloseTo(0.5);
    // Meta "write" makes line 2 a self-reference line too.
    expect(result.selfReferenceLineIndices).toEqual([0, 1, 2, 3, 4, 5]);
    expect(result.voices.map((v) => [v.voice, v.secondPersonCount, v.metaCount])).toEqual([
      ["A", 0, 0],
      ["B", 3, 1],
      [null, 0, 0],
    ]);
  });

  it("quoted person words are counted apart from unquoted ones", () => {
    const result = analyzeAddress([
      'she said "I will follow you" and I stayed',
      "“we carry you home” she wrote",
    ]);
    const byPerson = new Map(result.persons.map((p) => [p.person, p]));
    expect(byPerson.get("first-singular")).toMatchObject({
      count: 2,
      inQuotesCount: 1,
      outsideQuotesCount: 1,
    });
    expect(byPerson.get("first-plural")).toMatchObject({
      count: 1,
      inQuotesCount: 1,
      outsideQuotesCount: 0,
    });
    expect(byPerson.get("second")).toMatchObject({
      count: 2,
      inQuotesCount: 2,
      outsideQuotesCount: 0,
    });
  });

  it("dear reads as address only when it opens the line", () => {
    const result = analyzeAddress([
      "Dear river, carry this home",
      "my dear river runs cold",
      "hey now, listen",
    ]);
    expect(result.vocativeCandidates).toEqual([
      { lineIndex: 0, voice: null, marker: "dear", addressedWord: "river" },
      { lineIndex: 2, voice: null, marker: "hey", addressedWord: "now" },
    ]);
    expect(result.imperativeCandidates.map((c) => c.word)).toEqual([]);
  });

  it("writer-added meta and imperative words join the reading", () => {
    const result = analyzeAddress({
      lines: ["Holler at the undertow, holler"],
      additionalMetaWords: ["undertow"],
      additionalImperativeStarters: ["holler"],
    });
    expect(result.metaCount).toBe(1);
    expect(result.imperativeCandidates.map((c) => c.word)).toEqual(["holler"]);
  });
});

describe("voice rhythm", () => {
  it("measures line lengths and their variation", () => {
    const result = analyzeVoiceRhythm(FIXTURE);
    expect(result.lineLengths.map((l) => l.wordCount)).toEqual([9, 8, 8, 9, 9, 8]);
    expect(result.lineWordStats).toMatchObject({ count: 6, total: 51, min: 8, max: 9 });
    expect(result.lineWordStats.mean).toBeCloseTo(8.5);
    expect(result.lineWordStats.median).toBeCloseTo(8.5);
    expect(result.lineWordStats.standardDeviation).toBeCloseTo(0.5);
    expect(result.coefficientOfVariation).toBeCloseTo(0.5 / 8.5);
    expect(result.kindCounts.map((k) => [k.kind, k.count])).toEqual([
      ["short", 0],
      ["medium", 6],
      ["long", 0],
    ]);
    expect(result.transitions).toEqual([
      { from: "medium", to: "medium", count: 5 },
    ]);
    expect(result.longestSameKindRun).toEqual({
      kind: "medium",
      length: 6,
      startLineIndex: 0,
      endLineIndex: 5,
    });
    expect(result.voices.map((v) => [v.voice, v.lineCount])).toEqual([
      ["A", 3],
      ["B", 2],
      [null, 1],
    ]);
    expect(result.voices[0].meanLineWords).toBeCloseTo(26 / 3);
    expect(result.voices[0].medianLineWords).toBe(9);
  });

  it("finds the returning line as a refrain candidate", () => {
    const result = analyzeVoiceRhythm(FIXTURE);
    expect(result.repeatedLines).toEqual([
      {
        text: "i surely know the river i know the road",
        count: 2,
        lineIndices: [0, 4],
        voices: ["A"],
        adjacentReturnCount: 0,
        refrainCandidate: true,
      },
    ]);
    expect(result.refrainCandidates).toHaveLength(1);
    expect(result.repeatedLineShare).toBeCloseTo(2 / 6);
    expect(result.repeatedOpenings).toEqual([
      { phrase: "i surely", count: 2, lineIndices: [0, 4] },
    ]);
    expect(result.repeatedClosings).toEqual([
      { phrase: "the road", count: 2, lineIndices: [0, 4] },
    ]);
  });

  it("an adjacent repeat is a repeat, not a refrain candidate", () => {
    const result = analyzeVoiceRhythm([
      "carry it home",
      "carry it home",
      "carry it home tonight",
      "carry it home",
    ]);
    expect(result.repeatedLines).toHaveLength(1);
    expect(result.repeatedLines[0]).toMatchObject({
      count: 3,
      lineIndices: [0, 1, 3],
      adjacentReturnCount: 1,
      refrainCandidate: true,
    });
    const adjacentOnly = analyzeVoiceRhythm(["carry it home", "carry it home"]);
    expect(adjacentOnly.repeatedLines[0].refrainCandidate).toBe(false);
    expect(adjacentOnly.refrainCandidates).toEqual([]);
  });

  it("short and long lines alternate in the transition table", () => {
    const long = "one two three four five six seven eight nine ten eleven twelve";
    const result = analyzeVoiceRhythm(["short line", long, "tiny", long]);
    expect(result.lineLengths.map((l) => l.kind)).toEqual([
      "short",
      "long",
      "short",
      "long",
    ]);
    expect(result.transitions).toEqual([
      { from: "short", to: "long", count: 2 },
      { from: "long", to: "short", count: 1 },
    ]);
    expect(lineLengthKind(4)).toBe("short");
    expect(lineLengthKind(5)).toBe("medium");
    expect(lineLengthKind(11)).toBe("medium");
    expect(lineLengthKind(12)).toBe("long");
  });
});

describe("word classification", () => {
  it("classifies single words across every lexicon", () => {
    expect(classifyVoiceWord("surely")).toMatchObject({
      normalized: "surely",
      stanceCategories: ["certainty"],
      person: null,
      contentWord: true,
    });
    expect(classifyVoiceWord("absolutely").stanceCategories).toEqual([
      "certainty",
      "intensifier",
    ]);
    expect(classifyVoiceWord("can't")).toMatchObject({
      stanceCategories: ["negation"],
      contraction: true,
    });
    expect(classifyVoiceWord("y'all")).toMatchObject({ person: "second" });
    expect(classifyVoiceWord("ain't").stanceCategories).toEqual(["negation"]);
    expect(classifyVoiceWord("we")).toMatchObject({
      person: "first-plural",
      stopword: true,
      contentWord: false,
    });
    expect(classifyVoiceWord("songs")).toMatchObject({
      meta: true,
      baseWord: "songs",
    });
    expect(classifyVoiceWord("call").imperativeStarter).toBe(true);
    expect(classifyVoiceWord("oh").vocative).toBe(true);
    expect(classifyVoiceWord("river")).toMatchObject({
      stanceCategories: [],
      person: null,
      meta: false,
      contentWord: true,
    });
  });

  it("normalizes words and folds inflections to bases", () => {
    expect(normalizeVoiceWord("Mara’s")).toBe("mara");
    expect(normalizeVoiceWord("CAN'T")).toBe("can't");
    expect(voiceWordBases("stories")[0]).toBe("stories");
    expect(voiceWordBases("stories")).toContain("story");
    expect(voiceWordBases("seemed")).toContain("seem");
    expect(voiceWordBases("running")).toContain("run");
    expect(voiceWordBases("knew")).toContain("know");
    expect(isVoiceContraction("won't")).toBe(true);
    expect(isVoiceContraction("we're")).toBe(true);
    expect(isVoiceContraction("mara's")).toBe(false);
    expect(isVoiceContraction("river")).toBe(false);
  });
});

describe("combined analysis", () => {
  it("summarizes descriptively and carries assumptions", () => {
    const analysis = analyzeVoiceDepth(FIXTURE);
    expect(analysis.version).toBe("voice-depth-1");
    expect(analysis.summary[0]).toContain("6 written lines");
    expect(analysis.summary[0]).toContain("51 words");
    expect(analysis.summary[0]).toContain("2 labelled voices");
    expect(analysis.summary.join("\n")).toContain("25 distinct words");
    expect(analysis.summary.join("\n")).toContain("refrain candidate");
    expect(analysis.assumptions.length).toBeGreaterThan(0);
    expect(analysis.distribution.wordCount).toBe(analysis.diction.wordCount);
    expect(analysis.stance.totalMarkerCount).toBe(6);
    expect(analysis.rhythm.refrainCandidates).toHaveLength(1);
  });

  it("empty and blank input read as empty, with no NaN anywhere", () => {
    for (const input of ["", [], ["", "   "], { lines: [] }]) {
      const analysis = analyzeVoiceDepth(input as VoiceDepthInput);
      expect(analysis.distribution.writtenLineCount).toBe(0);
      expect(analysis.distribution.longestRun).toBeNull();
      expect(analysis.distribution.openingVoice).toBeNull();
      expect(analysis.diction.typeTokenRatio).toBe(0);
      expect(analysis.stance.certaintyToHedgingRatio).toBeNull();
      expect(analysis.rhythm.coefficientOfVariation).toBeNull();
      expect(analysis.rhythm.longestSameKindRun).toBeNull();
      expect(analysis.summary[0]).toContain("No written lines yet");
      expect(JSON.stringify(analysis)).not.toMatch(/NaN|Infinity/);
    }
  });

  it("is deterministic and does not mutate its input", () => {
    const input: VoiceDepthInput = {
      lines: [{ text: "I surely know", voice: "A", section: "Verse" }],
      additionalStanceWords: { certainty: ["undertow"] },
    };
    const snapshot = JSON.stringify(input);
    const first = analyzeVoiceDepth(input);
    const second = analyzeVoiceDepth(input);
    expect(second).toEqual(first);
    expect(JSON.stringify(input)).toBe(snapshot);
  });

  it("scales to a long draft with stable counts", () => {
    const lines = Array.from({ length: 2000 }, (_, i) => ({
      text: i % 2 === 0 ? "i surely know" : "you never call",
      voice: i % 2 === 0 ? "A" : "B",
    }));
    const analysis = analyzeVoiceDepth({ lines });
    expect(analysis.distribution.runCount).toBe(2000);
    expect(analysis.distribution.turnCount).toBe(1999);
    expect(analysis.diction.distinctWordCount).toBe(6);
    expect(
      analysis.stance.categories.find((c) => c.category === "certainty")?.count,
    ).toBe(1000);
    expect(
      analysis.stance.categories.find((c) => c.category === "negation")?.count,
    ).toBe(1000);
    expect(analysis.rhythm.repeatedLines.map((r) => r.count)).toEqual([1000, 1000]);
    expect(analysis.rhythm.refrainCandidates).toHaveLength(2);
    expect(JSON.stringify(analysis)).not.toMatch(/NaN|Infinity/);
  });

  it("no graded keys and no error language in the output", () => {
    const analysis = analyzeVoiceDepth(FIXTURE);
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
    walk(VOICE_DEPTH_FEATURES);
    walk(STANCE_CATEGORIES);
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

  it("feature and stance catalogs name traditions, detection, and limits", () => {
    expect(VOICE_DEPTH_FEATURES.map((f) => f.id)).toEqual([
      "voice-distribution",
      "diction-signature",
      "sentence-shape",
      "stance-markers",
      "address-and-self-reference",
      "voice-rhythm",
    ]);
    for (const info of VOICE_DEPTH_FEATURES) {
      expect(info.tradition.length).toBeGreaterThan(0);
      expect(info.definition.length).toBeGreaterThan(10);
      expect(info.detection.length).toBeGreaterThan(10);
      expect(info.limits.length).toBeGreaterThan(10);
      expect(info.example.length).toBeGreaterThan(0);
      expect(info.provenance.licenseLane).toBe("original");
      expect(info.provenance.version).toBe("voice-depth-1");
      expect(getVoiceDepthFeature(info.id)).toBe(info);
    }
    expect(getVoiceDepthFeature("nope")).toBeNull();

    expect(STANCE_CATEGORY_IDS).toEqual([
      "certainty",
      "hedging",
      "intensifier",
      "downtoner",
      "negation",
      "modal",
    ]);
    for (const category of STANCE_CATEGORIES) {
      expect(category.description.length).toBeGreaterThan(10);
      expect(category.provenance.licenseLane).toBe("original");
      expect(getStanceCategory(category.id)).toBe(category);
      expect(isStanceCategoryId(category.id)).toBe(true);
      expect(new Set(category.words).size).toBe(category.words.length);
    }
    expect(getStanceCategory("nope")).toBeNull();
    expect(isStanceCategoryId("nope")).toBe(false);
    for (const list of [
      FIRST_SINGULAR_WORDS,
      FIRST_PLURAL_WORDS,
      SECOND_PERSON_WORDS,
      META_WORDS,
      IMPERATIVE_STARTERS,
      VOICE_STOPWORDS,
    ]) {
      expect(new Set(list).size).toBe(list.length);
    }
  });
});
