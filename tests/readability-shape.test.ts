// Readability, descriptively (plan §3.5) — hand-computed fixtures.
// Sentence shape and the dialogue split are the reading; the Flesch
// values are checked against their published arithmetic with the
// inputs beside them. The descriptive rule is asserted mechanically
// over the engine and section sources: no judgement vocabulary, no
// value-colour tokens, distribution rendered before the formulas.
// (Named apart from tests/readability.test.ts, the design-standard
// audit; this file covers src/engine/readability.ts.)
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  analyzeReadability,
  segmentSentences,
} from "../src/engine/readability";

/** A sentence of exactly n one-syllable words. */
const sentenceOf = (n: number): string =>
  `${Array.from({ length: n }, () => "word").join(" ")}.`;

describe("known text fixture", () => {
  // 3 + 4 + 4 words; every word one estimated syllable.
  const text = "The cat sat. The dog ran fast! Did the bird sing?";
  const report = analyzeReadability(text);

  it("segments and tallies sentences", () => {
    expect(report.mode).toBe("prose");
    expect(report.unit).toBe("sentence");
    expect(report.unitCount).toBe(3);
    expect(report.wordCount).toBe(11);
    expect(report.distribution.wordLengths).toEqual([3, 4, 4]);
    expect(report.distribution.median).toBe(4);
    expect(report.distribution.min).toBe(3);
    expect(report.distribution.max).toBe(4);
    expect(report.sentences.map((s) => s.terminated)).toEqual([
      true, true, true,
    ]);
  });

  it("labels syllables as a spelling estimate", () => {
    expect(report.syllableCount).toBe(11);
    expect(report.syllablesPerWord).toBe(1);
    expect(report.syllableSource).toBe("spelling-estimate");
    expect(report.estimatedSyllables).toBe(true);
  });

  it("computes both Flesch values from stated inputs", () => {
    // words/sentence 11/3, syllables/word 1.
    expect(report.formula.applicable).toBe(true);
    expect(report.formula.inputs).toMatchObject({
      words: 11, sentences: 3, syllables: 11,
    });
    expect(report.formula.inputs.wordsPerSentence).toBeCloseTo(11 / 3, 10);
    // 206.835 − 1.015·(11/3) − 84.6·1
    expect(report.formula.fleschReadingEase).toBeCloseTo(118.513, 2);
    // 0.39·(11/3) + 11.8·1 − 15.59
    expect(report.formula.fleschKincaid).toBeCloseTo(-2.36, 2);
    expect(report.formula.note).toContain("Surface counts only");
  });

  it("uses a supplied syllable counter and names it", () => {
    const supplied = analyzeReadability(text, { syllableCounter: () => 2 });
    expect(supplied.syllableCount).toBe(22);
    expect(supplied.syllablesPerWord).toBe(2);
    expect(supplied.syllableSource).toBe("supplied-counter");
    expect(supplied.estimatedSyllables).toBe(false);
    expect(supplied.formula.fleschReadingEase).toBeCloseTo(33.913, 2);
    expect(supplied.formula.fleschKincaid).toBeCloseTo(9.44, 2);
  });
});

describe("sentence segmentation", () => {
  it("keeps abbreviations, decimals, initials, and ellipses whole", () => {
    const text = "Dr. Ellis paid 3.50 for it. J. R. smiled... then left.";
    expect(segmentSentences(text)).toEqual([
      "Dr. Ellis paid 3.50 for it.",
      "J. R. smiled... then left.",
    ]);
    const report = analyzeReadability(text);
    expect(report.distribution.wordLengths).toEqual([6, 5]);
  });

  it("splits on ! and ? before a capital, not before a dialogue tag", () => {
    expect(segmentSentences("Wait! She ran. Really? Yes.")).toEqual([
      "Wait!", "She ran.", "Really?", "Yes.",
    ]);
    expect(segmentSentences('"Stop!" she cried. Then silence.')).toEqual([
      '"Stop!" she cried.',
      "Then silence.",
    ]);
    // Lowercase sentence starts split; ellipses run on.
    expect(segmentSentences("first one here. second starts low.")).toEqual([
      "first one here.",
      "second starts low.",
    ]);
  });

  it("counts an unterminated fragment and says so", () => {
    const report = analyzeReadability(
      "A heading with no stop\n\nReal sentence here.",
    );
    expect(report.unitCount).toBe(2);
    expect(report.unterminatedUnits).toBe(1);
    expect(report.sentences[0].terminated).toBe(false);
    expect(report.notes.join(" ")).toContain("without closing punctuation");
  });
});

describe("distribution, median, and spread", () => {
  const text = [2, 4, 6, 8, 10].map(sentenceOf).join(" ");
  const report = analyzeReadability(text);

  it("buckets lengths and shares", () => {
    const byLabel = new Map(
      report.distribution.buckets.map((b) => [b.label, b]),
    );
    expect(byLabel.get("1–5")?.count).toBe(2);
    expect(byLabel.get("6–10")?.count).toBe(3);
    expect(byLabel.get("51+")?.count).toBe(0);
    expect(byLabel.get("6–10")?.share).toBeCloseTo(3 / 5, 10);
    const shareSum = report.distribution.buckets.reduce(
      (sum, b) => sum + b.share, 0,
    );
    expect(shareSum).toBeCloseTo(1, 10);
  });

  it("reports median and the middle half", () => {
    expect(report.distribution.median).toBe(6);
    expect(report.distribution.mean).toBe(6);
    expect(report.distribution.p25).toBe(4);
    expect(report.distribution.p75).toBe(8);
    expect(report.distribution.interquartileRange).toBe(4);
  });

  it("puts bucket edges where the labels say", () => {
    const edge = analyzeReadability(
      [sentenceOf(5), sentenceOf(6), sentenceOf(51)].join(" "),
    );
    const byLabel = new Map(edge.distribution.buckets.map((b) => [b.label, b]));
    expect(byLabel.get("1–5")?.count).toBe(1);
    expect(byLabel.get("6–10")?.count).toBe(1);
    expect(byLabel.get("51+")?.count).toBe(1);
  });

  it("tallies units over the writer's own mark", () => {
    expect(report.longUnits).toEqual({
      thresholdWords: 25, count: 0, share: 0, percent: 0,
    });
    const marked = analyzeReadability(text, { longUnitWords: 5 });
    expect(marked.longUnits.thresholdWords).toBe(5);
    expect(marked.longUnits.count).toBe(3);
    expect(marked.longUnits.share).toBeCloseTo(3 / 5, 10);
    expect(marked.longUnits.percent).toBeCloseTo(60, 10);
  });

  it("clamps the writer's mark to a sane span", () => {
    expect(analyzeReadability(text, { longUnitWords: 0 })
      .longUnits.thresholdWords).toBe(1);
    expect(analyzeReadability(text, { longUnitWords: 9999 })
      .longUnits.thresholdWords).toBe(500);
  });
});

describe("dialogue against narration", () => {
  const text =
    '"We leave at dawn," she said. The road was empty. "Then we walk."';
  const report = analyzeReadability(text);

  it("splits words by quoted spans", () => {
    expect(report.wordCount).toBe(13);
    expect(report.dialogue).toMatchObject({
      dialogueWords: 7,
      narrationWords: 6,
      totalWords: 13,
      quotedSpans: 2,
      unclosedQuotes: 0,
      dialogueSentences: 1,
      narrationSentences: 1,
      mixedSentences: 1,
    });
    expect(report.dialogue?.dialogueShare).toBeCloseTo(7 / 13, 10);
    expect(report.dialogue?.narrationShare).toBeCloseTo(6 / 13, 10);
    expect(report.sentences.map((s) => s.kind)).toEqual([
      "mixed", "narration", "dialogue",
    ]);
  });

  it("reads curly quotes the same way", () => {
    const curly = analyzeReadability("“We leave at dawn,” she said.");
    expect(curly.dialogue?.dialogueWords).toBe(4);
    expect(curly.dialogue?.narrationWords).toBe(2);
    expect(curly.sentences[0].kind).toBe("mixed");
  });

  it("runs an unclosed quote to the paragraph end and notes it", () => {
    const open = analyzeReadability('She paused. "We never finished');
    expect(open.dialogue?.unclosedQuotes).toBe(1);
    expect(open.dialogue?.dialogueWords).toBe(3);
    expect(open.notes.join(" ")).toContain("never closed");
  });

  it("does not read apostrophes as speech", () => {
    const plain = analyzeReadability("Don't wait. It's late.");
    expect(plain.dialogue?.dialogueWords).toBe(0);
    expect(plain.dialogue?.quotedSpans).toBe(0);
  });
});

describe("line mode for poem and lyric", () => {
  const text = [
    "[Chorus]",
    "we run through the winter light",
    "short line",
    "",
    "another longer line of words here now",
    "Verse 2",
    "last line here",
  ].join("\n");
  const report = analyzeReadability(text, { mode: "lines" });

  it("measures lines and sets headers aside", () => {
    expect(report.mode).toBe("lines");
    expect(report.unit).toBe("line");
    expect(report.unitCount).toBe(4);
    expect(report.excludedHeaderLines).toBe(2);
    expect(report.distribution.wordLengths).toEqual([6, 2, 7, 3]);
    expect(report.distribution.median).toBe(4.5);
    expect(report.lines.map((l) => l.words)).toEqual([6, 2, 7, 3]);
    expect(report.sentences).toEqual([]);
    expect(report.dialogue).toBeNull();
  });

  it("marks the sentence formulas not applicable", () => {
    expect(report.formula.applicable).toBe(false);
    expect(report.formula.fleschReadingEase).toBeNull();
    expect(report.formula.fleschKincaid).toBeNull();
    expect(report.formula.note).toContain("not applied to lines");
  });

  it("still tallies lines over the writer's mark", () => {
    const marked = analyzeReadability(text, {
      mode: "lines", longUnitWords: 5,
    });
    expect(marked.longUnits.count).toBe(2);
    expect(marked.longUnits.share).toBeCloseTo(0.5, 10);
  });
});

describe("determinism and empty text", () => {
  it("gives identical numbers for identical text", () => {
    const text =
      '"We leave at dawn," she said. The road was empty and the ' +
      "winter light lay thin over the fields beyond the river.";
    const options = { longUnitWords: 9 };
    const first = analyzeReadability(text, options);
    const second = analyzeReadability(text, options);
    expect(second).toEqual(first);
    expect(options).toEqual({ longUnitWords: 9 });
    const lines = { mode: "lines" as const };
    expect(analyzeReadability(text, lines))
      .toEqual(analyzeReadability(text, lines));
  });

  it("reports zeros and nulls, not invented numbers, when empty", () => {
    for (const empty of ["", "  \n\n  "]) {
      const report = analyzeReadability(empty);
      expect(report.unitCount).toBe(0);
      expect(report.wordCount).toBe(0);
      expect(report.distribution.median).toBeNull();
      expect(report.syllablesPerWord).toBeNull();
      expect(report.formula.applicable).toBe(false);
      expect(report.formula.fleschReadingEase).toBeNull();
      expect(report.longUnits.share).toBe(0);
      expect(report.dialogue?.dialogueShare).toBe(0);
    }
  });
});

describe("descriptive language, mechanically", () => {
  const engine = readFileSync(
    new URL("../src/engine/readability.ts", import.meta.url), "utf8",
  );
  const section = readFileSync(
    new URL(
      "../src/components/toolsHub/ReadabilitySection.tsx", import.meta.url,
    ),
    "utf8",
  );

  it("carries no judgement vocabulary in engine or section", () => {
    // (?<!\.) keeps DOM property access (event.target) out of it.
    const judgement = /(?<!\.)\b(grade|graded|target|score|scoring|verdict)\b/i;
    expect(engine).not.toMatch(judgement);
    expect(section).not.toMatch(judgement);
  });

  it("colours nothing by value in the section", () => {
    expect(section).not.toMatch(
      /vp-color-(success|danger|warn|accent)/,
    );
  });

  it("renders the distribution before the formulas", () => {
    const distributionAt = section.indexOf('data-readability="distribution"');
    const formulaAt = section.indexOf('data-readability="formula"');
    expect(distributionAt).toBeGreaterThan(-1);
    expect(formulaAt).toBeGreaterThan(distributionAt);
  });
});
