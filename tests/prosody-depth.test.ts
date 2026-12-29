// Prosody depth analyzer tests (wave 12, lane 3).
// Fixtures are hand-computed: stress patterns from supplied
// pronunciations/overrides (unknown syllables stay "?"), punctuated
// caesura placement by syllables, and line-ending classification by
// punctuation and word shape. The descriptive rule is asserted
// mechanically: no graded keys and no error language in the output.
import { describe, expect, it } from "vitest";
import {
  PROSODY_DEPTH_FEATURES,
  analyzeCaesurae,
  analyzeEnjambment,
  analyzeProsodyDepth,
  analyzeStressPatterns,
  getProsodyDepthFeature,
  type ProsodyDepthInput,
} from "../src/engine/prosodyDepth";
import { FORBIDDEN_FLAG_KEYS, errorLanguageIn } from "../src/engine/gates";

const PRONS: Record<string, string | readonly string[]> = {
  the: "DH AH0",
  night: "N AY1 T",
  is: "IH0 Z",
  dark: "D AA1 R K",
  road: "R OW1 D",
  long: "L AO1 NG",
  and: "AH0 N D",
  cold: "K OW1 L D",
  wind: "W IH1 N D",
  it: "IH0 T",
  turns: "T ER1 N Z",
  i: "AY1",
  came: "K EY1 M",
  home: "HH OW1 M",
  nobody: "N OW1 B AA2 D IY0",
  was: "W AH0 Z",
  there: "DH EH1 R",
  record: ["R EH1 K ER0 D", "R IH0 K AO1 R D"],
};

const withProns = (partial: Partial<ProsodyDepthInput>): ProsodyDepthInput => ({
  lines: [],
  pronunciations: PRONS,
  ...partial,
});

describe("stress patterns", () => {
  it("reads a complete pattern from pronunciations and names the closest meter", () => {
    const result = analyzeStressPatterns(
      withProns({ lines: ["the night is dark, the road is long"] }),
    );
    const line = result.lines[0];
    expect(line.pattern).toBe("01010101");
    expect(line.binaryPattern).toBe("01010101");
    expect(line.marks).toBe("˘ ´ ˘ ´ ˘ ´ ˘ ´");
    expect(line.syllableCount).toBe(8);
    expect(line.coverage).toBe(1);
    expect(line.complete).toBe(true);
    expect(line.estimated).toBe(false);
    expect(line.primaryCount).toBe(4);
    expect(line.unstressedCount).toBe(4);
    expect(line.strongShareOfKnown).toBe(0.5);
    expect(line.opening).toBe("unstressed");
    expect(line.closing).toBe("strong");
    expect(line.closingKind).toBe("masculine-ending");
    expect(line.meterCandidates[0]).toMatchObject({
      label: "iambic tetrameter",
      fit: 1,
    });
    expect(line.words[0]).toMatchObject({
      word: "the",
      pattern: "0",
      source: "pronunciation",
      isFunctionWord: true,
    });
    expect(result.completeLineCount).toBe(1);
    expect(result.coverage).toBe(1);
    expect(result.syllableCountRange).toEqual({ min: 8, max: 8 });
  });

  it("never invents stress from spelling: unknown syllables stay unknown", () => {
    const result = analyzeStressPatterns({ lines: ["gravity pulls"] });
    const line = result.lines[0];
    // Spelling estimate: gravity 3 syllables, pulls 1.
    expect(line.pattern).toBe("????");
    expect(line.syllableCount).toBe(4);
    expect(line.knownSyllables).toBe(0);
    expect(line.coverage).toBe(0);
    expect(line.complete).toBe(false);
    expect(line.estimated).toBe(true);
    expect(line.strongShareOfKnown).toBeNull();
    expect(line.opening).toBe("unknown");
    expect(line.closingKind).toBe("unknown");
    expect(line.meterCandidates).toEqual([]);
    expect(result.unknownWords).toEqual(["gravity", "pulls"]);
    expect(result.notes.join("\n")).toMatch(/never|unknown/);
    expect(result.notes.join("\n")).toMatch(/no meter is named/);
  });

  it("mixes known and unknown syllables without naming a meter", () => {
    const result = analyzeStressPatterns(
      withProns({ lines: ["the night falls"] }),
    );
    const line = result.lines[0];
    expect(line.pattern).toBe("01?");
    expect(line.coverage).toBeCloseTo(2 / 3);
    expect(line.complete).toBe(false);
    expect(line.meterCandidates).toEqual([]);
    expect(line.words[2]).toMatchObject({
      word: "falls",
      source: "unknown",
      estimated: true,
    });
    expect(result.incompleteLineCount).toBe(1);
    expect(result.unknownWords).toEqual(["falls"]);
  });

  it("a word override wins over a pronunciation; alternates are kept", () => {
    const plain = analyzeStressPatterns(withProns({ lines: ["record"] }));
    expect(plain.lines[0].pattern).toBe("10");
    expect(plain.lines[0].words[0].alternatePatterns).toEqual(["01"]);

    const overridden = analyzeStressPatterns(
      withProns({
        lines: ["record"],
        wordStressOverrides: { record: "01" },
      }),
    );
    expect(overridden.lines[0].pattern).toBe("01");
    expect(overridden.lines[0].words[0].source).toBe("word-override");
    expect(overridden.lines[0].estimated).toBe(false);
  });

  it("sets aside malformed overrides and pronunciations instead of guessing", () => {
    const result = analyzeStressPatterns({
      lines: ["record falls"],
      pronunciations: { record: "R EH1 K ER0 D", falls: "not arpabet!!" },
      wordStressOverrides: { record: "0x" },
    });
    expect(result.lines[0].pattern).toBe("10?");
    expect(result.notes.join("\n")).toMatch(/overrides for record/);
    expect(result.notes.join("\n")).toMatch(/Pronunciations supplied for falls/);
  });

  it("provider pronunciations are consulted before the map", () => {
    const result = analyzeStressPatterns({
      lines: ["the night"],
      pronunciations: PRONS,
      pronunciationProvider: (word) =>
        word === "the" ? "DH AH1" : undefined,
    });
    // Citation stress is reported as listed, not silently reduced,
    // even for a function word.
    expect(result.lines[0].pattern).toBe("11");
    expect(result.lines[0].words[0].isFunctionWord).toBe(true);
    expect(result.lines[0].clashes).toEqual([
      { startSyllable: 0, length: 2, pattern: "11" },
    ]);
  });

  it("a supplied line pattern defines the line outright", () => {
    const result = analyzeStressPatterns({
      lines: ["whatever words here"],
      lineStressPatterns: ["001001"],
    });
    const line = result.lines[0];
    expect(line.pattern).toBe("001001");
    expect(line.patternSource).toBe("line-override");
    expect(line.complete).toBe(true);
    expect(line.estimated).toBe(false);
    expect(line.meterCandidates[0]).toMatchObject({
      label: "anapestic dimeter",
      fit: 1,
    });
    // Word-by-word estimate counts 5 syllables; the supplied 6 win,
    // and the difference is noted rather than hidden.
    expect(result.notes.join("\n")).toMatch(/differed from the word-by-word/);
  });

  it("sets aside a malformed line pattern and falls back to words", () => {
    const result = analyzeStressPatterns(
      withProns({
        lines: ["the night"],
        lineStressPatterns: ["0123"],
      }),
    );
    expect(result.lines[0].pattern).toBe("01");
    expect(result.lines[0].patternSource).toBe("words");
    expect(result.notes.join("\n")).toMatch(/line stress patterns for line 1/);
  });

  it("reads clashes, lapses, secondary stress, and closing kinds", () => {
    const result = analyzeStressPatterns({
      lines: ["one", "two", "three"],
      lineStressPatterns: ["110001", "210", "010"],
    });
    const [clashLine, secondaryLine, feminineLine] = result.lines;
    expect(clashLine.clashes).toEqual([
      { startSyllable: 0, length: 2, pattern: "11" },
    ]);
    expect(clashLine.lapses).toEqual([
      { startSyllable: 2, length: 3, pattern: "000" },
    ]);
    expect(clashLine.longestStrongRun).toBe(2);
    expect(clashLine.longestUnstressedRun).toBe(3);
    expect(secondaryLine.primaryCount).toBe(1);
    expect(secondaryLine.secondaryCount).toBe(1);
    expect(secondaryLine.strongCount).toBe(2);
    expect(secondaryLine.binaryPattern).toBe("110");
    expect(secondaryLine.marks).toBe("` ´ ˘");
    expect(feminineLine.closingKind).toBe("feminine-ending");
    expect(result.clashCount).toBe(2);
    expect(result.lapseCount).toBe(1);
    expect(result.linesWithClash).toBe(2);
    expect(result.linesWithLapse).toBe(1);
  });

  it("an unknown syllable breaks a run instead of extending it", () => {
    const result = analyzeStressPatterns(
      withProns({ lines: ["night falls dark"] }),
    );
    // 1?1: two strong syllables with an unknown between them is not
    // read as a clash.
    expect(result.lines[0].pattern).toBe("1?1");
    expect(result.lines[0].clashes).toEqual([]);
    expect(result.lines[0].longestStrongRun).toBe(1);
  });

  it("groups recurring complete patterns and excludes incomplete lines", () => {
    const result = analyzeStressPatterns({
      lines: ["a", "b", "c", "gravity"],
      lineStressPatterns: ["0101", "0101", "1010", null],
    });
    expect(result.completeLineCount).toBe(3);
    expect(result.incompleteLineCount).toBe(1);
    expect(result.distinctCompletePatternCount).toBe(2);
    expect(result.recurringPatterns).toHaveLength(1);
    expect(result.recurringPatterns[0]).toMatchObject({
      pattern: "0101",
      lineIndexes: [0, 1],
      count: 2,
    });
    expect(result.recurringPatterns[0].shareOfCompleteLines).toBeCloseTo(2 / 3);
    expect(result.meanSyllablesPerWrittenLine).toBeCloseTo((4 + 4 + 4 + 3) / 4);
  });

  it("keeps blank lines as stanza space and passes voice/section through", () => {
    const result = analyzeStressPatterns(
      withProns({
        lines: [
          { text: "the night", voice: "narrator", section: "Verse 1" },
          "",
          "the dark",
        ],
      }),
    );
    expect(result.writtenLineCount).toBe(2);
    expect(result.lines[0]).toMatchObject({
      voice: "narrator",
      section: "Verse 1",
      stanzaIndex: 0,
    });
    expect(result.lines[1]).toMatchObject({
      blank: true,
      pattern: "",
      patternSource: "blank",
      coverage: 0,
      stanzaIndex: 1,
    });
    expect(result.lines[2].stanzaIndex).toBe(1);
  });
});

describe("caesura", () => {
  it("places a medial comma pause by syllables", () => {
    const result = analyzeCaesurae(
      withProns({ lines: ["the night is dark, the road is long"] }),
    );
    expect(result.totalCount).toBe(1);
    expect(result.caesurae[0]).toMatchObject({
      kind: "comma",
      strength: "light",
      punctuation: ",",
      wordsBefore: 4,
      wordsAfter: 4,
      syllablesBefore: 4,
      syllablesAfter: 4,
      totalSyllables: 8,
      placement: "medial",
      estimated: false,
      beforeText: "the night is dark",
      afterText: "the road is long",
    });
    expect(result.caesurae[0].fraction).toBe(0.5);
    expect(result.caesurae[0].distanceFromMidpoint).toBe(0);
    expect(result.meanFraction).toBe(0.5);
    expect(result.countsByPlacement).toEqual({ early: 0, medial: 1, late: 0 });
  });

  it("reads a strong dash caesura with secondary stress counted in syllables", () => {
    const result = analyzeCaesurae(
      withProns({ lines: ["I came home — and nobody was there"] }),
    );
    expect(result.totalCount).toBe(1);
    // I(1) came(1) home(1) | and(1) nobody(3) was(1) there(1) = 9.
    expect(result.caesurae[0]).toMatchObject({
      kind: "dash",
      strength: "strong",
      syllablesBefore: 3,
      totalSyllables: 9,
      placement: "medial",
    });
    expect(result.caesurae[0].fraction).toBeCloseTo(1 / 3);
  });

  it("classifies comma, semicolon, and colon pauses across a line", () => {
    const result = analyzeCaesurae(
      withProns({
        lines: ["the night is dark, and cold; the wind: it turns"],
      }),
    );
    expect(result.caesurae.map((c) => c.kind)).toEqual([
      "comma",
      "semicolon",
      "colon",
    ]);
    expect(result.caesurae.map((c) => c.strength)).toEqual([
      "light",
      "strong",
      "strong",
    ]);
    // 10 syllables; pauses after 4, 6, and 8.
    expect(result.caesurae.map((c) => c.fraction)).toEqual([0.4, 0.6, 0.8]);
    expect(result.caesurae.map((c) => c.placement)).toEqual([
      "medial",
      "medial",
      "late",
    ]);
    expect(result.countsByStrength).toEqual({ light: 1, strong: 2 });
    expect(result.perWrittenLine).toBe(3);
  });

  it("does not read numbers, times, or abbreviations as pauses", () => {
    const numbers = analyzeCaesurae({
      lines: ["at 3:30, 1,000 stars were out"],
    });
    // Only the syntactic comma after the time counts; the colon in
    // 3:30 and the comma in 1,000 do not.
    expect(numbers.totalCount).toBe(1);
    expect(numbers.caesurae[0].kind).toBe("comma");

    const abbreviations = analyzeCaesurae({
      lines: ["Dr. Lane came home. The night was dark"],
    });
    expect(abbreviations.totalCount).toBe(1);
    expect(abbreviations.caesurae[0]).toMatchObject({
      kind: "sentence-break",
      strength: "strong",
      beforeText: "Dr. Lane came home",
    });
  });

  it("reads parentheses, a spaced slash, and an ellipsis", () => {
    const result = analyzeCaesurae({
      lines: ["we stayed (all night) / then left … before dawn"],
    });
    expect(result.caesurae.map((c) => c.kind)).toEqual([
      "parenthetical-open",
      "parenthetical-close",
      "slash",
      "ellipsis",
    ]);
    expect(result.caesurae.map((c) => c.strength)).toEqual([
      "light",
      "light",
      "strong",
      "strong",
    ]);
    // No pronunciations supplied: placement rests on estimates.
    expect(result.estimated).toBe(true);
    expect(result.caesurae.every((c) => c.estimated)).toBe(true);
  });

  it("line-final punctuation belongs to the ending, not a caesura", () => {
    const result = analyzeCaesurae(
      withProns({ lines: ["the night is dark,", "the road is long."] }),
    );
    expect(result.totalCount).toBe(0);
    expect(result.meanFraction).toBeNull();
    expect(result.notes.join("\n")).toMatch(/No internal punctuation pauses/);
    expect(result.notes.join("\n")).toMatch(/Only punctuated pauses/);
  });

  it("places an early pause and counts lines with caesurae", () => {
    const result = analyzeCaesurae(
      withProns({
        lines: [
          "dark, the night is long and the road is dark",
          "the night is dark",
          "the road is long; the night is dark",
        ],
      }),
    );
    expect(result.caesurae[0].placement).toBe("early");
    expect(result.caesurae[0].syllablesBefore).toBe(1);
    expect(result.linesWithCaesura).toBe(2);
    expect(result.writtenLineCount).toBe(3);
    expect(result.perWrittenLine).toBeCloseTo(2 / 3);
  });
});

describe("enjambment", () => {
  it("reads a run-on ending and an end-stopped close", () => {
    const result = analyzeEnjambment({
      lines: [
        "we packed the letters and the long",
        "winter coat, and left before the snow.",
        "the night was dark",
      ],
    });
    const [first, second, third] = result.endings;
    expect(first.kind).toBe("enjambed");
    expect(first.signals).toContain("lowercase-continuation");
    expect(first.endWord).toBe("long");
    expect(first.nextStartWord).toBe("winter");
    expect(first.runsOn).toBe(true);
    expect(second.kind).toBe("end-stopped");
    expect(second.punctuation).toBe(".");
    expect(second.runsOn).toBe(false);
    expect(third.kind).toBe("poem-close");
    expect(third.nextLineIndex).toBeNull();
    expect(result.enjambedCount).toBe(1);
    expect(result.linesWithNextWrittenLine).toBe(2);
    expect(result.enjambmentShare).toBe(0.5);
    expect(result.continuationShare).toBe(0.5);
  });

  it("reads strong run-ons: run-on end word, hyphen split, slash", () => {
    const result = analyzeEnjambment({
      lines: [
        "and the road runs through the",
        "long winter, and the win-",
        "ter coat stayed by the door /",
        "where nobody waited",
      ],
    });
    expect(result.endings[0].kind).toBe("strongly-enjambed");
    expect(result.endings[0].signals).toContain("run-on-end-word");
    expect(result.endings[1].kind).toBe("strongly-enjambed");
    expect(result.endings[1].signals).toContain("hyphen-split");
    expect(result.endings[2].kind).toBe("strongly-enjambed");
    expect(result.endings[2].signals).toContain("slash-continuation");
    expect(result.stronglyEnjambedCount).toBe(3);
    expect(result.enjambmentShare).toBe(1);
    expect(result.runs).toEqual([
      expect.objectContaining({ startLineIndex: 0, endLineIndex: 2, length: 3 }),
    ]);
    expect(result.longestRun).toBe(3);
  });

  it("a spaced trailing dash pauses; it does not split a word", () => {
    const result = analyzeEnjambment({
      lines: ["I came home -", "and nobody was there"],
    });
    expect(result.endings[0].kind).toBe("paused");
    expect(result.endings[0].signals).toContain("pause-punctuation");
    expect(result.endings[0].signals).not.toContain("hyphen-split");
  });

  it("pause punctuation continues the sentence without enjambing", () => {
    const result = analyzeEnjambment({
      lines: [
        "the night is dark,",
        "the road is long;",
        "the wind kept turning…",
        "and nobody came home?",
        "the house stayed quiet!",
      ],
    });
    expect(result.endings.map((e) => e.kind)).toEqual([
      "paused",
      "paused",
      "paused",
      "end-stopped",
      "poem-close",
    ]);
    expect(result.pausedCount).toBe(3);
    expect(result.enjambmentShare).toBe(0);
    expect(result.continuationShare).toBeCloseTo(3 / 4);
  });

  it("reads stanza breaks from blank lines and supplied stanza indexes", () => {
    const blankSeparated = analyzeEnjambment({
      lines: ["the sentence carries over", "", "the stanza turn."],
    });
    expect(blankSeparated.endings[0]).toMatchObject({
      kind: "stanza-break",
      crossesStanza: true,
      runsOn: true,
      nextLineIndex: 2,
    });
    expect(blankSeparated.endings[1].kind).toBe("blank");
    expect(blankSeparated.endings[2].kind).toBe("poem-close");
    expect(blankSeparated.stanzaBreakCount).toBe(1);
    expect(blankSeparated.linesWithNextWrittenLine).toBe(1);
    expect(blankSeparated.continuationShare).toBe(1);
    expect(blankSeparated.enjambmentShare).toBe(0);

    const indexed = analyzeEnjambment({
      lines: [
        { text: "the sentence carries over", stanzaIndex: 0 },
        { text: "the stanza turn.", stanzaIndex: 1 },
      ],
    });
    expect(indexed.endings[0].kind).toBe("stanza-break");

    const closedAtStanzaTurn = analyzeEnjambment({
      lines: ["the sentence closes here.", "", "a new stanza opens"],
    });
    expect(closedAtStanzaTurn.endings[0]).toMatchObject({
      kind: "end-stopped",
      crossesStanza: true,
      runsOn: false,
    });
  });

  it("a blank line breaks a run of run-on endings", () => {
    const result = analyzeEnjambment({
      lines: [
        "we packed the letters and the long",
        "winter coat and left before",
        "",
        "the snow came down over the",
        "quiet road home",
      ],
    });
    // Endings: enjambed, stanza-break, blank, strongly-enjambed, close.
    expect(result.endings.map((e) => e.kind)).toEqual([
      "enjambed",
      "stanza-break",
      "blank",
      "strongly-enjambed",
      "poem-close",
    ]);
    expect(result.runs).toEqual([]);
    expect(result.longestRun).toBe(1);
  });

  it("names conjunction and preposition openings as continuation signals", () => {
    const result = analyzeEnjambment({
      lines: [
        "we kept the fire burning",
        "and the house stayed warm",
        "we walked the long road",
        "through the sleeping town",
      ],
    });
    expect(result.endings[0].kind).toBe("enjambed");
    expect(result.endings[0].signals).toContain("conjunction-opening");
    expect(result.endings[2].signals).toContain("preposition-opening");
  });

  it("closing quotes do not hide terminal punctuation", () => {
    const result = analyzeEnjambment({
      lines: ['she said "we stayed."', "the night went on"],
    });
    expect(result.endings[0].kind).toBe("end-stopped");
    expect(result.endings[0].punctuation).toBe(".");
  });
});

describe("combined analysis", () => {
  const input = withProns({
    lines: [
      "the night is dark, the road is long",
      "the road is long, the night is dark",
      "",
      "I came home — and nobody was there.",
    ],
  });

  it("combines the three readings over one parse", () => {
    const analysis = analyzeProsodyDepth(input);
    expect(analysis.version).toBe("prosody-depth-1");
    expect(analysis.stress.recurringPatterns).toHaveLength(1);
    expect(analysis.stress.recurringPatterns[0].pattern).toBe("01010101");
    expect(analysis.caesura.totalCount).toBe(3);
    expect(analysis.enjambment.endings.map((e) => e.kind)).toEqual([
      "enjambed",
      "stanza-break",
      "blank",
      "poem-close",
    ]);
    expect(analysis.estimated).toBe(false);
    expect(analysis.summary.join("\n")).toMatch(/01010101/);
    expect(analysis.summary.join("\n")).toMatch(/caesurae/);
    expect(analysis.assumptions.join("\n")).toMatch(/never guessed from spelling/);
    // The standalone readings agree with the combined ones.
    expect(analyzeStressPatterns(input)).toEqual(analysis.stress);
    expect(analyzeCaesurae(input)).toEqual(analysis.caesura);
    expect(analyzeEnjambment(input)).toEqual(analysis.enjambment);
  });

  it("is deterministic", () => {
    expect(analyzeProsodyDepth(input)).toEqual(analyzeProsodyDepth(input));
  });

  it("empty and blank-only input read as empty, with no NaN anywhere", () => {
    for (const lines of [[], ["", "  "]] as const) {
      const analysis = analyzeProsodyDepth({ lines: [...lines] });
      expect(analysis.stress.writtenLineCount).toBe(0);
      expect(analysis.stress.coverage).toBe(0);
      expect(analysis.stress.meanSyllablesPerWrittenLine).toBeNull();
      expect(analysis.stress.syllableCountRange).toBeNull();
      expect(analysis.caesura.totalCount).toBe(0);
      expect(analysis.caesura.perWrittenLine).toBe(0);
      expect(analysis.enjambment.enjambmentShare).toBe(0);
      expect(analysis.enjambment.continuationShare).toBe(0);
      expect(analysis.enjambment.longestRun).toBe(0);
      expect(JSON.stringify(analysis)).not.toMatch(/NaN|Infinity/);
    }
  });

  it("scales to a long draft with stable counts", () => {
    const lines = Array.from({ length: 2000 }, (_, i) =>
      i % 2 === 0
        ? "the night is dark, the road is long"
        : "the road is long, the night is dark",
    );
    const analysis = analyzeProsodyDepth(withProns({ lines }));
    expect(analysis.stress.completeLineCount).toBe(2000);
    expect(analysis.stress.recurringPatterns[0].count).toBe(2000);
    expect(analysis.caesura.totalCount).toBe(2000);
    expect(analysis.enjambment.enjambedCount).toBe(1999);
    expect(analysis.enjambment.longestRun).toBe(1999);
  });

  it("no graded keys and no error language in the output", () => {
    const analysis = analyzeProsodyDepth(input);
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
    walk(PROSODY_DEPTH_FEATURES);
    for (const forbidden of FORBIDDEN_FLAG_KEYS) {
      expect(keys).not.toContain(forbidden);
    }
    for (const text of strings) {
      expect(errorLanguageIn(text)).toBeNull();
    }
  });

  it("feature catalog names traditions, detection, and limits", () => {
    expect(PROSODY_DEPTH_FEATURES.map((f) => f.id)).toEqual([
      "stress-patterns",
      "caesura",
      "enjambment",
    ]);
    for (const info of PROSODY_DEPTH_FEATURES) {
      expect(info.tradition.length).toBeGreaterThan(0);
      expect(info.definition.length).toBeGreaterThan(10);
      expect(info.detection.length).toBeGreaterThan(10);
      expect(info.limits.length).toBeGreaterThan(10);
      expect(info.example.length).toBeGreaterThan(0);
      expect(info.provenance.licenseLane).toBe("original");
      expect(info.provenance.version).toBe("prosody-depth-1");
      expect(getProsodyDepthFeature(info.id)).toBe(info);
    }
    expect(getProsodyDepthFeature("nope")).toBeNull();
  });
});
