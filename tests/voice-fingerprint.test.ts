// Wave 9 lane 6 — character voice fingerprints. Pure model only:
// per-character dialogue stats (descriptive, never ranked or graded)
// and consistency of later lines vs the character's OWN baseline.
import { describe, expect, it } from "vitest";
import {
  compareToBaseline, dialogueLinesFromBlocks, fingerprintForCharacter,
  fingerprintWindows, fingerprintsByCharacter, groupDialogueByCharacter,
  linesWithAtypicalLength, sanitizeDialogueLine, sanitizeDialogueLines,
  splitBaselineComparison, splitDialogueSentences, tokenizeDialogue,
  voiceFingerprint, type DialogueLine,
} from "../src/story/voiceFingerprint";

const line = (
  characterId: string, text: string, id: string | null = null,
): DialogueLine => ({ id, characterId, characterName: "", text, sectionId: null });

const lines = (characterId: string, texts: string[]): DialogueLine[] =>
  texts.map((text, i) => line(characterId, text, `${characterId}-${i}`));

/** Mara: terse, questions, repeats "not tonight". */
const mara = (): DialogueLine[] => lines("mara", [
  "Not tonight.",
  "You knew?",
  "I don't know. I never know.",
  "Well, look — I can't stay. Not tonight.",
]);

const formalBaseline = (): DialogueLine[] => lines("elias", [
  "I have considered the matter carefully and I believe we should wait.",
  "I will write to the council tomorrow morning about the bridge.",
  "The road beyond the river is dangerous after the winter rains.",
  "We must not hurry this decision, however urgent it seems.",
]);

const terseSample = (): DialogueLine[] => lines("elias", [
  "Wait — what?",
  "You're kidding, right?",
  "I can't. I just can't tonight.",
  "Well? Say something!",
]);

describe("sanitizing + grouping + block adapter", () => {
  it("keeps usable lines, drops junk, keeps punctuation-only dialogue", () => {
    expect(sanitizeDialogueLine(null)).toBeNull();
    expect(sanitizeDialogueLine({ text: "hi" })).toBeNull();
    expect(sanitizeDialogueLine({ characterId: "mara", text: "  " })).toBeNull();
    expect(sanitizeDialogueLine({ characterId: " mara ", text: " ... " }))
      .toMatchObject({ characterId: "mara", text: "..." });
    expect(sanitizeDialogueLines("junk")).toEqual([]);
    expect(sanitizeDialogueLines([
      { characterId: "a", text: "one" }, 42, { characterId: "b", text: "two" },
    ])).toHaveLength(2);
  });

  it("groups by character in first-appearance order", () => {
    const mixed = [
      line("mara", "One."), line("elias", "Two."), line("mara", "Three."),
    ];
    const groups = groupDialogueByCharacter(mixed);
    expect(groups.map((g) => g.characterId)).toEqual(["mara", "elias"]);
    expect(groups[0].lines.map((l) => l.text)).toEqual(["One.", "Three."]);
  });

  it("builds dialogue lines from voiced blocks, skipping narration/gaps", () => {
    const result = dialogueLinesFromBlocks(
      [
        { id: "b2", voiceId: "mara", kind: "dialogue", rank: 2048 },
        { id: "n1", voiceId: "narr", kind: "narration", rank: 1024 },
        { id: "b1", voiceId: "elias", kind: "letter", rank: 512 },
        { id: "b3", voiceId: null, kind: "dialogue", rank: 3072 },
        { id: "b4", voiceId: "mara", kind: "dialogue", rank: 4096 },
        { id: "s1", voiceId: "mara", kind: "stage-direction", rank: 256 },
      ],
      { b1: "Dear June,", b2: "Not tonight.", n1: "Dawn.", s1: "Exit." },
      { voiceNames: { mara: "Mara", elias: "Elias" } },
    );
    // b4 has no supplied text and is skipped, never guessed at.
    expect(result.map((l) => [l.id, l.characterId, l.characterName]))
      .toEqual([["b1", "elias", "Elias"], ["b2", "mara", "Mara"]]);
  });
});

describe("tokenizing + sentence splitting", () => {
  it("keeps contractions as one token, normalizes curly apostrophes", () => {
    expect(tokenizeDialogue("Don’t — it’s 3.5 miles, y'all."))
      .toEqual(["don't", "it's", "3", "5", "miles", "y'all"]);
  });

  it("protects titles and reads terminal clusters", () => {
    const sentences = splitDialogueSentences("Dr. Mara said... wait?! Really.");
    expect(sentences).toHaveLength(3);
    expect(sentences[0].words).toEqual(["dr", "mara", "said"]);
    expect(sentences[0].terminal).toBe("...");
    expect(sentences[1].terminal).toBe("?!");
    expect(splitDialogueSentences("...")).toEqual([]);
  });
});

describe("per-character fingerprint (descriptive stats)", () => {
  it("describes Mara's terse, questioning voice", () => {
    const fp = voiceFingerprint(mara());
    expect(fp.characterId).toBe("mara");
    expect(fp).toMatchObject({
      lineCount: 4, wordCount: 17, sentenceCount: 6,
      sampleStatus: "sample", fragmentLineShare: 0,
    });
    expect(fp.lineLengthWords).toMatchObject(
      { mean: 4.25, median: 4, min: 2, max: 7 });
    expect(fp.sentenceLengthWords?.mean).toBeCloseTo(2.83);
    expect(fp.sentenceLengthShares).toEqual({ short: 1, medium: 0, long: 0 });
    expect(fp.questionSentenceShare).toBeCloseTo(0.167);
    expect(fp.contractionRatePer100Words).toBeCloseTo(11.76); // don't, can't
    expect(fp.discourseMarkerRatePer100Words).toBeCloseTo(11.76); // well, look
    expect(fp.pronounRatesPer100Words.first).toBeCloseTo(17.65);
    expect(fp.pronounRatesPer100Words.second).toBeCloseTo(5.88);
    expect(fp.signatureWords.map((w) => w.word)).toEqual(["know", "tonight"]);
    expect(fp.repeatedPhrases).toEqual([
      { phrase: "not tonight", wordCount: 2, count: 2 },
    ]);
    expect(fp.openingWords.map((w) => w.word))
      .toEqual(["i", "not", "well", "you"]);
  });

  it("counts caps, ellipses, dashes, and fragments as surface traits", () => {
    const fp = voiceFingerprint(lines("mara", ["STOP. Wait... I— I can't—"]));
    expect(fp.capsWordShare).toBeCloseTo(0.2);
    expect(fp.punctuationPer100Words.ellipsis).toBe(20);
    expect(fp.punctuationPer100Words.dash).toBe(40);
    expect(fp.fragmentLineShare).toBe(1);
    expect(fp.sampleStatus).toBe("small-sample");
    expect(fp.caveats.join(" ")).toContain("Only 1 line");
  });

  it("excludes possessive 's from contractions; counts pronoun persons", () => {
    const possessive = voiceFingerprint(
      lines("mara", ["Mara's coat isn't here."]));
    expect(possessive.contractionRatePer100Words).toBe(25); // isn't only
    const pronouns = voiceFingerprint(
      lines("mara", ["I'm telling you, she told them herself."]));
    expect(pronouns.pronounRatesPer100Words).toEqual(
      { first: 14.29, second: 14.29, third: 42.86 });
  });

  it("reports vocabulary ratios and keeps stopwords out of signature words", () => {
    const fp = voiceFingerprint(lines("mara", ["the cat the dog"]));
    expect(fp.typeTokenRatio).toBeCloseTo(0.75);
    expect(fp.hapaxShare).toBeCloseTo(0.667);
    const repeated = voiceFingerprint(
      lines("mara", ["the the the bridge bridge"]));
    expect(repeated.signatureWords.map((w) => w.word)).toEqual(["bridge"]);
  });

  it("surfaces repeated trigrams ahead of their bigrams", () => {
    const fp = voiceFingerprint(lines("mara", [
      "I don't know.", "Honestly, I don't know.",
    ]));
    expect(fp.repeatedPhrases[0])
      .toEqual({ phrase: "i don't know", wordCount: 3, count: 2 });
  });

  it("empty input yields nulls and a caveat, never NaN or a grade", () => {
    const fp = voiceFingerprint([]);
    expect(fp.sampleStatus).toBe("empty");
    expect(fp.lineLengthWords).toBeNull();
    expect(fp.questionSentenceShare).toBeNull();
    expect(fp.caveats).toHaveLength(1);
    // Descriptive by construction: no score/rank fields exist.
    expect(Object.keys(fp)).not.toContain("score");
    expect(Object.keys(fp)).not.toContain("rank");
  });

  it("fingerprints each character from mixed input, appearance order", () => {
    const mixed = [...mara(), ...formalBaseline(), line("mara", "Again?")];
    const all = fingerprintsByCharacter(mixed);
    expect(all.map((f) => f.characterId)).toEqual(["mara", "elias"]);
    expect(all[0].lineCount).toBe(5);
    expect(fingerprintForCharacter(mixed, "elias").lineCount).toBe(4);
    expect(fingerprintForCharacter(mixed, "ghost").sampleStatus).toBe("empty");
  });

  it("windows a long run of lines for drift viewing", () => {
    const seven = lines("mara", Array.from({ length: 7 }, () => "Not tonight."));
    const windows = fingerprintWindows(seven, 3);
    expect(windows.map((w) => [w.startIndex, w.endIndex]))
      .toEqual([[0, 3], [3, 6], [6, 7]]);
    expect(windows[2].fingerprint.sampleStatus).toBe("small-sample");
    expect(fingerprintWindows(seven, 0)).toEqual([]);
    expect(fingerprintWindows([], 3)).toEqual([]);
  });

  it("is deterministic and does not mutate its input", () => {
    const input = mara();
    const snapshot = JSON.stringify(input);
    expect(voiceFingerprint(input)).toEqual(voiceFingerprint(input));
    expect(JSON.stringify(input)).toBe(snapshot);
  });
});

describe("consistency vs the character's own baseline", () => {
  it("describes later terseness/questions as shifts from own baseline", () => {
    const comparison = compareToBaseline(formalBaseline(), terseSample());
    expect(comparison.status).toBe("compared");
    expect(comparison.characterId).toBe("elias");
    const byMetric = new Map(comparison.metrics.map((m) => [m.metric, m]));
    expect(byMetric.get("meanWordsPerLine")?.direction).toBe("lower");
    expect(byMetric.get("questionSentenceShare")?.direction).toBe("higher");
    expect(byMetric.get("contractionRatePer100Words")?.direction).toBe("higher");
    expect(comparison.shifts.length).toBeGreaterThan(0);
    expect(comparison.shifts.every(
      (m) => m.direction === "higher" || m.direction === "lower")).toBe(true);
    // No overall consistency score is produced, by design.
    expect(Object.keys(comparison)).not.toContain("score");
    expect(comparison.newVocabulary?.examples).toContain("kidding");
    expect(comparison.caveats.join(" ")).toContain("under 10 lines");
  });

  it("identical sides are similar on every metric", () => {
    const comparison = compareToBaseline(mara(), mara());
    expect(comparison.shifts).toEqual([]);
    expect(comparison.metrics.every((m) => m.direction === "similar")).toBe(true);
    expect(comparison.newVocabulary?.newWordCount).toBe(0);
  });

  it("a wide tolerance band absorbs relative moves, not emergence from zero", () => {
    const comparison = compareToBaseline(
      formalBaseline(), terseSample(), { relativeTolerance: 10 });
    // Every remaining shift starts from a zero baseline (questions,
    // contractions, markers appear where there were none); relative
    // tolerance cannot absorb those, only the absolute floor applies.
    expect(comparison.shifts.length).toBeGreaterThan(0);
    expect(comparison.shifts.every((m) => m.baseline === 0)).toBe(true);
    expect(comparison.shifts.map((m) => m.metric))
      .not.toContain("meanWordsPerLine");
  });

  it("refuses directions when a side is too small, still shows values", () => {
    const thin = compareToBaseline(formalBaseline().slice(0, 2), terseSample());
    expect(thin.status).toBe("insufficient-baseline");
    expect(thin.shifts).toEqual([]);
    expect(thin.metrics.every((m) => m.direction === "not-comparable")).toBe(true);
    expect(thin.metrics[0].baseline).not.toBeNull();
    const thinSample = compareToBaseline(formalBaseline(), terseSample().slice(0, 1));
    expect(thinSample.status).toBe("insufficient-sample");
    expect(compareToBaseline([], []).newVocabulary).toBeNull();
  });

  it("tracks baseline catchphrases into (or out of) the sample", () => {
    const baseline = lines("mara", [
      "Not tonight, June.", "Not tonight. Ask me tomorrow.",
      "The bridge can wait.", "Not tonight, I said.",
    ]);
    const kept = compareToBaseline(baseline, lines("mara", [
      "Not tonight.", "Tomorrow, maybe.", "Ask June instead.",
    ]));
    expect(kept.baselinePhrasesInSample).toContain("not tonight");
    const dropped = compareToBaseline(baseline, lines("mara", [
      "Fine. Tonight, then.", "Bring the ledger.", "We leave at dawn.",
    ]));
    expect(dropped.baselinePhrasesAbsentFromSample).toContain("not tonight");
  });

  it("splits early baseline from later sample in document order", () => {
    const all = [...formalBaseline(), ...terseSample()];
    const comparison = splitBaselineComparison(all);
    expect(comparison.baselineEndIndex).toBe(4);
    expect(comparison.baselineLineCount).toBe(4);
    expect(comparison.sampleLineCount).toBe(4);
    expect(comparison.shifts.map((m) => m.metric))
      .toContain("meanWordsPerLine");
    const explicit = splitBaselineComparison(all, { baselineLineCount: 6 });
    expect(explicit.baselineEndIndex).toBe(6);
    expect(splitBaselineComparison([]).status).toBe("insufficient-baseline");
  });
});

describe("lines atypical for this character's own length", () => {
  it("flags much longer/shorter lines against the own median", () => {
    const input = lines("mara", [
      "one two three four",
      "one two three four",
      "one two three four",
      "one two three four",
      "one two three four",
      Array.from({ length: 20 }, () => "word").join(" "),
      "No.",
    ]);
    const atypical = linesWithAtypicalLength(input);
    expect(atypical).toEqual([
      expect.objectContaining(
        { index: 5, wordCount: 20, medianWordsPerLine: 4, kind: "much-longer" }),
      expect.objectContaining(
        { index: 6, wordCount: 1, kind: "much-shorter" }),
    ]);
    expect(atypical[0].id).toBe("mara-5");
  });

  it("needs a minimum sample before calling anything atypical", () => {
    expect(linesWithAtypicalLength(mara())).toEqual([]);
    const uniform = lines("mara", Array.from({ length: 6 }, () => "Not tonight."));
    expect(linesWithAtypicalLength(uniform)).toEqual([]);
  });
});
