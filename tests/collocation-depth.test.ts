// VersoPad wave 14 lane 7 — collocation depth (descriptive).
// src/wordlab/collocationDepth.ts: table-listed pairings with
// evidence spans, candidate bigrams/trigrams the passage repeats,
// within-text window associations, single-term readings, collocates
// of a target, passage comparison, and segment recurrence. The
// stance under test throughout: counted company-keeping with
// caveats — never a freshness verdict, never a cliché judgment,
// absence from the table never dressed up as unusualness.
import { describe, expect, it } from "vitest";
import {
  COLLOCATION_FUNCTION_WORDS,
  COLLOCATION_KINDS,
  COLLOCATION_TABLES_REVIEW_DUE,
  KNOWN_COLLOCATIONS,
  analyzeCollocationSegments,
  analyzeCollocations,
  classifyCollocation,
  collocationAssociation,
  collocatesFor,
  compareCollocations,
  isCollocationContentWord,
  normalizeCollocationTerm,
  sanitizeCollocationLexicon,
  sanitizeCollocationSegments,
  tokenizeCollocationText,
  type CollocationKind,
  type CollocationProfile,
} from "../src/wordlab/collocationDepth";

const kindCount = (profile: CollocationProfile, kind: CollocationKind) =>
  profile.knownByKind.find((k) => k.kind === kind)?.count ?? -1;
const knownMatch = (profile: CollocationProfile, phrase: string) =>
  profile.knownMatches.find((m) => m.phrase === phrase);
const bigram = (profile: CollocationProfile, phrase: string) =>
  profile.topBigrams.find((b) => b.phrase === phrase);

const PASSAGE =
  "Heavy rain hammered the roof, and the heavy rain kept falling. " +
  "Mara made a decision to wait, because she could depend on the " +
  "old bridge. In fact, the silver river bends past the silver " +
  "river market, black and white stones along the bank. " +
  "She told a joke to break the ice, then took a break.";

describe("built-in tables", () => {
  it("are well-formed, normalized, unique, and review-dated", () => {
    expect(COLLOCATION_TABLES_REVIEW_DUE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(KNOWN_COLLOCATIONS.length).toBeGreaterThan(800);
    const kinds = new Set(COLLOCATION_KINDS.map((k) => k.kind));
    const phrases = new Set<string>();
    const surfaceForms = new Set<string>();
    for (const entry of KNOWN_COLLOCATIONS) {
      expect(kinds.has(entry.kind), entry.phrase).toBe(true);
      expect(entry.phrase).toBe(normalizeCollocationTerm(entry.phrase));
      expect(entry.note.length).toBeGreaterThan(10);
      expect(entry.source).toBe("built-in");
      expect(phrases.has(entry.phrase), entry.phrase).toBe(false);
      phrases.add(entry.phrase);
      expect(surfaceForms.has(entry.phrase), entry.phrase).toBe(false);
      surfaceForms.add(entry.phrase);
      const wordCount = entry.phrase.split(" ").length;
      expect(wordCount).toBeGreaterThanOrEqual(2);
      expect(wordCount).toBeLessThanOrEqual(7);
      for (const form of entry.forms) {
        expect(form).toBe(normalizeCollocationTerm(form));
        expect(form.split(" ")).toHaveLength(wordCount);
        // No variant collides with another entry's surface form.
        expect(surfaceForms.has(form), form).toBe(false);
        surfaceForms.add(form);
      }
      if (entry.ambiguous) {
        expect(entry.note).toContain("literal reading is also possible");
      }
    }
    // Every kind is populated.
    for (const info of COLLOCATION_KINDS) {
      expect(
        KNOWN_COLLOCATIONS.some((e) => e.kind === info.kind),
        info.kind,
      ).toBe(true);
      expect(info.description.length).toBeGreaterThan(20);
    }
    // Ambiguous idioms exist and are flagged, not guessed at.
    const ambiguous = KNOWN_COLLOCATIONS.filter((e) => e.ambiguous);
    expect(ambiguous.map((e) => e.phrase)).toContain("break the ice");
    expect(ambiguous.map((e) => e.phrase)).toContain("piece of cake");
  });

  it("function words are sorted, unique, and drive the content rule", () => {
    expect(COLLOCATION_FUNCTION_WORDS).toEqual(
      [...COLLOCATION_FUNCTION_WORDS].sort(),
    );
    expect(new Set(COLLOCATION_FUNCTION_WORDS).size).toBe(
      COLLOCATION_FUNCTION_WORDS.length,
    );
    expect(isCollocationContentWord("rain")).toBe(true);
    expect(isCollocationContentWord("the")).toBe(false);
    expect(isCollocationContentWord("depend")).toBe(true);
    expect(isCollocationContentWord("on")).toBe(false);
    expect(isCollocationContentWord("I")).toBe(false);
    expect(isCollocationContentWord("heavy rain")).toBe(false);
  });
});

describe("normalizing + tokenizing", () => {
  it("folds case, curly apostrophes, hyphens, and punctuation", () => {
    expect(normalizeCollocationTerm("  Heavy—Rain! ")).toBe("heavy rain");
    expect(normalizeCollocationTerm("Women’s Rights")).toBe("women's rights");
    expect(normalizeCollocationTerm("well-known")).toBe("well known");
    expect(normalizeCollocationTerm("'quoted'")).toBe("quoted");
    expect(normalizeCollocationTerm("...")).toBe("");
  });

  it("keeps offsets exact, splits hyphens, tracks lines/sentences", () => {
    const text = "Dr. Mara saw the well-known sign.\nDon’t wait, Mara!";
    const tokens = tokenizeCollocationText(text);
    expect(tokens.map((t) => t.normalized)).toEqual([
      "dr", "mara", "saw", "the", "well", "known", "sign",
      "don't", "wait", "mara",
    ]);
    for (const token of tokens) {
      expect(text.slice(token.start, token.end)).toBe(token.text);
    }
    // The title's period does not split the sentence.
    expect(tokens[1].sentenceIndex).toBe(0);
    expect(tokens[7].sentenceIndex).toBe(1);
    expect(tokens[7].lineIndex).toBe(1);
    expect(tokens[3].isContent).toBe(false); // the
    expect(tokens[4].isContent).toBe(true); // well
  });
});

describe("table-listed pairings", () => {
  it("matches kinds, variant forms, and ambiguous idioms with evidence", () => {
    const profile = analyzeCollocations(PASSAGE);
    expect(knownMatch(profile, "heavy rain")?.count).toBe(2);
    expect(knownMatch(profile, "heavy rain")?.kind).toBe("adjective-noun");
    // Variant form matched, canonical phrase reported.
    const decision = knownMatch(profile, "make a decision");
    expect(decision?.count).toBe(1);
    expect(decision?.formsSeen).toEqual([
      { form: "made a decision", count: 1 },
    ]);
    expect(knownMatch(profile, "depend on")?.kind).toBe("verb-preposition");
    expect(knownMatch(profile, "black and white")?.kind).toBe("binomial");
    expect(knownMatch(profile, "in fact")?.kind).toBe("fixed-phrase");
    expect(knownMatch(profile, "take a break")?.formsSeen).toEqual([
      { form: "took a break", count: 1 },
    ]);
    const ice = knownMatch(profile, "break the ice");
    expect(ice?.ambiguous).toBe(true);
    expect(ice?.note).toContain("literal reading is also possible");
    expect(kindCount(profile, "adjective-noun")).toBe(2);
    expect(
      profile.knownByKind.reduce((sum, k) => sum + k.count, 0),
    ).toBe(profile.knownMatchCount);
    expect(profile.knownByKind).toHaveLength(COLLOCATION_KINDS.length);
    // Evidence spans slice back to the source.
    for (const match of profile.knownMatches) {
      for (const occurrence of match.occurrences) {
        expect(PASSAGE.slice(occurrence.start, occurrence.end)).toBe(
          occurrence.text,
        );
      }
    }
    // Descriptive by construction: no grading fields exist.
    for (const key of ["score", "grade", "rank", "rating", "verdict"]) {
      expect(Object.keys(profile)).not.toContain(key);
    }
    expect(profile.caveats.join(" ")).toContain("unlisted, not unusual");
    expect(profile.summary.join(" ")).toContain("table-listed");
  });

  it("longest match wins and consumes its tokens", () => {
    const profile = analyzeCollocations(
      "Take care of the lantern, then take care.",
    );
    expect(knownMatch(profile, "take care of")?.count).toBe(1);
    expect(knownMatch(profile, "take care")?.count).toBe(1);
    expect(profile.knownMatchCount).toBe(2);
  });

  it("does not match across sentences by default; lines are opt-out", () => {
    const acrossSentences = analyzeCollocations("It was heavy. Rain fell.");
    expect(knownMatch(acrossSentences, "heavy rain")).toBeUndefined();
    const allowed = analyzeCollocations("It was heavy. Rain fell.", {
      crossSentenceBoundaries: true,
    });
    expect(knownMatch(allowed, "heavy rain")?.count).toBe(1);

    const acrossLines = analyzeCollocations("heavy\nrain fell");
    expect(knownMatch(acrossLines, "heavy rain")?.count).toBe(1);
    const verseLines = analyzeCollocations("heavy\nrain fell", {
      crossLineBreaks: false,
    });
    expect(knownMatch(verseLines, "heavy rain")).toBeUndefined();
  });

  it("kinds allowlist limits table matches and known readings", () => {
    const profile = analyzeCollocations(PASSAGE, {
      kinds: ["verb-noun"],
    });
    expect(knownMatch(profile, "heavy rain")).toBeUndefined();
    expect(knownMatch(profile, "make a decision")?.count).toBe(1);
    expect(bigram(profile, "heavy rain")?.known).toBeNull();
    expect(
      classifyCollocation("heavy rain", { kinds: ["verb-noun"] }).known,
    ).toBeNull();
  });
});

describe("candidate bigrams and trigrams", () => {
  it("counts repeated content pairings with dice and shares", () => {
    const profile = analyzeCollocations("silver river silver river");
    expect(profile.bigramTotal).toBe(3);
    expect(profile.uniqueBigramCount).toBe(2);
    expect(profile.repeatedBigramCount).toBe(1);
    expect(profile.hapaxBigramCount).toBe(1);
    const pair = bigram(profile, "silver river");
    expect(pair?.count).toBe(2);
    expect(pair?.dice).toBe(1);
    expect(pair?.shareAfterFirstWord).toBe(1);
    expect(pair?.shareBeforeSecondWord).toBe(1);
    expect(pair?.known).toBeNull();
    expect(profile.topBigrams[0].phrase).toBe("silver river");
  });

  it("filters function-word syntax unless opted in", () => {
    const text = "the silver river and the silver river";
    const profile = analyzeCollocations(text);
    expect(bigram(profile, "silver river")?.count).toBe(2);
    expect(bigram(profile, "the silver")).toBeUndefined();
    expect(bigram(profile, "river and")).toBeUndefined();
    const withFunction = analyzeCollocations(text, {
      includeFunctionWords: true,
    });
    expect(bigram(withFunction, "the silver")?.count).toBe(2);
    // Table-listed function-heavy phrases count either way.
    const listed = analyzeCollocations("in fact in fact");
    expect(
      listed.topBigrams.find((b) => b.phrase === "in fact")?.count,
    ).toBe(2);
  });

  it("trigrams carry table readings, variants included", () => {
    const profile = analyzeCollocations(
      "She made a decision. He made a decision too.",
    );
    const trigram = profile.topTrigrams.find(
      (t) => t.phrase === "made a decision",
    );
    expect(trigram?.count).toBe(2);
    expect(trigram?.dice).toBeNull();
    expect(trigram?.known?.phrase).toBe("make a decision");
    expect(trigram?.known?.kind).toBe("verb-noun");
    expect(profile.repeatedTrigramCount).toBeGreaterThanOrEqual(1);
  });

  it("dispersion counts distinct lines and sentences", () => {
    const profile = analyzeCollocations(
      "silver river bends.\nsilver river bends again. silver river rests.",
    );
    const pair = bigram(profile, "silver river");
    expect(pair?.count).toBe(3);
    expect(pair?.lineSpread).toBe(2);
    expect(pair?.sentenceSpread).toBe(3);
  });

  it("caller function-word adjustments move the content rule", () => {
    const text = "the silver river";
    const silverFunction = analyzeCollocations(text, {
      additionalFunctionWords: ["silver"],
    });
    expect(bigram(silverFunction, "silver river")).toBeUndefined();
    const theContent = analyzeCollocations(text, {
      contentWordOverrides: ["the"],
    });
    expect(bigram(theContent, "the silver")?.count).toBe(1);
  });
});

describe("within-text associations", () => {
  it("measures match hand-computed values and reject undefined inputs", () => {
    const measures = collocationAssociation(4, 4, 4, 20, 40);
    expect(measures?.expectedCount).toBeCloseTo(1.6);
    expect(measures?.pmi).toBeCloseTo(Math.log2(2.5));
    expect(measures?.tScore).toBeCloseTo(1.2);
    expect(measures?.normalizedPmi).toBeCloseTo(
      Math.log2(2.5) / -Math.log2(0.1),
    );
    expect(collocationAssociation(0, 4, 4, 20, 40)).toBeNull();
    expect(collocationAssociation(4, 0, 4, 20, 40)).toBeNull();
    expect(collocationAssociation(4, 4, 4, 0, 40)).toBeNull();
    expect(collocationAssociation(4, 4, 4, 20, 0)).toBeNull();
  });

  it("finds repeated window company, gated by minimum count", () => {
    const text =
      "The lantern glows beside the harbor. ".repeat(3) +
      "A single purple algebra appeared once.";
    const profile = analyzeCollocations(text);
    const pair = profile.associations.find(
      (a) => a.left === "lantern" && a.right === "harbor",
    );
    expect(pair?.cooccurrenceCount).toBe(3);
    expect(pair?.meanDistance).toBe(4);
    expect(pair?.adjacentCount).toBe(0);
    expect(pair?.pmi).toBeGreaterThan(0);
    expect(profile.windowPairTotal).toBeGreaterThan(0);
    // One-off pairings stay out at the default minimum of 2.
    expect(
      profile.associations.some((a) => a.left === "purple"),
    ).toBe(false);
    const lowered = analyzeCollocations(text, { minAssociationCount: 1 });
    expect(
      lowered.associations.some(
        (a) => a.left === "purple" && a.right === "algebra",
      ),
    ).toBe(true);
    // Only positive associations are listed.
    expect(profile.associations.every((a) => a.pmi > 0)).toBe(true);
    // Sorted by t-score descending.
    const tScores = profile.associations.map((a) => a.tScore);
    expect(tScores).toEqual([...tScores].sort((a, b) => b - a));
  });

  it("window size is clamped and bounds the pairing distance", () => {
    expect(analyzeCollocations("a b", { windowSize: 99 }).windowSize).toBe(8);
    expect(analyzeCollocations("a b", { windowSize: 1 }).windowSize).toBe(2);
    const text = "lantern one two three four harbor. ".repeat(2);
    const narrow = analyzeCollocations(text, { windowSize: 2 });
    expect(
      narrow.associations.some(
        (a) => a.left === "lantern" && a.right === "harbor",
      ),
    ).toBe(false);
    const wide = analyzeCollocations(text, { windowSize: 8 });
    expect(
      wide.associations.some(
        (a) => a.left === "lantern" && a.right === "harbor",
      ),
    ).toBe(true);
  });
});

describe("single-term readings", () => {
  it("reads listed, variant, and unlisted phrases honestly", () => {
    const listed = classifyCollocation("Heavy Rain");
    expect(listed.known?.kind).toBe("adjective-noun");
    expect(listed.matchedForm).toBeNull();
    expect(listed.components.map((c) => c.isContent)).toEqual([true, true]);

    const variant = classifyCollocation("made a decision");
    expect(variant.known?.phrase).toBe("make a decision");
    expect(variant.matchedForm).toBe("made a decision");

    const unlisted = classifyCollocation("purple algebra");
    expect(unlisted.known).toBeNull();
    expect(unlisted.structuralReading).toContain("Adjacent content words");
    expect(unlisted.structuralReading).toContain("not evidence");

    expect(classifyCollocation("salt and vinegar").structuralReading)
      .toContain("Binomial-shaped");
    expect(classifyCollocation("depend upon").structuralReading)
      .toContain("Ends in a preposition");
    expect(classifyCollocation("").structuralReading)
      .toContain("Nothing word-like");
  });

  it("single words return their table partners", () => {
    const rain = classifyCollocation("rain");
    expect(
      rain.knownPartners.some(
        (p) => p.word === "heavy" && p.position === "before",
      ),
    ).toBe(true);
    expect(
      rain.knownPartners.some(
        (p) => p.word === "heavily" && p.position === "after",
      ),
    ).toBe(true);
    // Preposition partners are the point for verb + preposition.
    expect(
      classifyCollocation("depend").knownPartners.some(
        (p) => p.word === "on" && p.position === "after",
      ),
    ).toBe(true);
    const unknown = classifyCollocation("quixotica");
    expect(unknown.knownPartners).toEqual([]);
    expect(unknown.structuralReading).toContain("not a collocation");
  });
});

describe("collocates of a target", () => {
  it("reports neighbors, window company, and partners", () => {
    const text =
      "Heavy rain fell. Heavy rain returned. Cold rain lingered " +
      "beside the harbor, and heavy rain closed the day.";
    const result = collocatesFor("rain", text);
    expect(result.frequency).toBe(4);
    const heavy = result.leftNeighbors.find((n) => n.word === "heavy");
    expect(heavy?.count).toBe(3);
    expect(heavy?.shareOfTarget).toBeCloseTo(0.75);
    expect(heavy?.knownPhrase).toBe("heavy rain");
    expect(heavy?.knownKind).toBe("adjective-noun");
    expect(
      result.knownPartners.some((p) => p.word === "heavy"),
    ).toBe(true);
    for (const occurrence of result.occurrences) {
      expect(text.slice(occurrence.start, occurrence.end).toLowerCase())
        .toBe("rain");
    }
  });

  it("function-word neighbors appear when the pair is table-listed", () => {
    const result = collocatesFor(
      "depend",
      "We depend on the bridge. They depend on it too.",
    );
    expect(result.frequency).toBe(2);
    const on = result.rightNeighbors.find((n) => n.word === "on");
    expect(on?.count).toBe(2);
    expect(on?.isContent).toBe(false);
    expect(on?.knownPhrase).toBe("depend on");
  });

  it("absent targets still return table partners; phrases work too", () => {
    const absent = collocatesFor("snow", "Heavy rain fell all day.");
    expect(absent.frequency).toBe(0);
    expect(absent.leftNeighbors).toEqual([]);
    expect(
      absent.knownPartners.some(
        (p) => p.word === "heavily" && p.phrase === "snow heavily",
      ),
    ).toBe(true);

    const phrase = collocatesFor(
      "heavy rain",
      "The heavy rain fell. Heavy rain returned.",
    );
    expect(phrase.frequency).toBe(2);
    expect(phrase.known?.phrase).toBe("heavy rain");
    expect(
      phrase.rightNeighbors.some((n) => n.word === "fell"),
    ).toBe(true);
  });
});

describe("caller lexicon", () => {
  it("sanitizes untrusted entries and lets later entries win", () => {
    const clean = sanitizeCollocationLexicon([
      { phrase: "Velvet Static", kind: "noun-noun", note: "our sound" },
      { phrase: "velvet static", kind: "fixed-phrase" },
      { phrase: "single" },
      { phrase: "bad kind here", kind: "nope" },
      { phrase: 42 },
      "junk",
      null,
      {
        phrase: "make a decision",
        forms: ["made a decision", "wrong length form here", 7],
      },
    ]);
    expect(clean).toHaveLength(3);
    expect(clean.find((e) => e.phrase === "velvet static")?.kind).toBe(
      "fixed-phrase",
    );
    expect(clean.find((e) => e.phrase === "bad kind here")?.kind).toBe(
      "fixed-phrase",
    );
    expect(
      clean.find((e) => e.phrase === "make a decision")?.forms,
    ).toEqual(["made a decision"]);
    expect(sanitizeCollocationLexicon("nope")).toEqual([]);
    expect(sanitizeCollocationLexicon(undefined)).toEqual([]);
  });

  it("caller pairings match and override the built-in table", () => {
    const profile = analyzeCollocations(
      "Velvet static filled the room. Heavy rain fell.",
      {
        lexicon: [
          { phrase: "velvet static", kind: "noun-noun", note: "our sound" },
          { phrase: "heavy rain", kind: "fixed-phrase", note: "our title" },
        ],
      },
    );
    const velvet = knownMatch(profile, "velvet static");
    expect(velvet?.source).toBe("caller");
    expect(velvet?.note).toBe("our sound");
    const rain = knownMatch(profile, "heavy rain");
    expect(rain?.source).toBe("caller");
    expect(rain?.kind).toBe("fixed-phrase");
    expect(rain?.note).toBe("our title");
  });
});

describe("comparison and segments", () => {
  it("compares overlap descriptively with exact set counts", () => {
    const comparison = compareCollocations(
      "heavy rain silver river",
      "heavy rain copper river",
    );
    expect(comparison.sharedBigrams.map((b) => b.phrase)).toEqual([
      "heavy rain",
    ]);
    expect(comparison.sharedBigrams[0].known?.kind).toBe("adjective-noun");
    expect(comparison.sharedBigramCount).toBe(1);
    expect(comparison.onlyACount).toBe(2);
    expect(comparison.onlyBCount).toBe(2);
    expect(comparison.bigramJaccard).toBeCloseTo(1 / 5);
    expect(comparison.sharedKnownPhrases).toEqual(["heavy rain"]);
    expect(compareCollocations("", "").bigramJaccard).toBeNull();
  });

  it("segments name pairings that recur across parts", () => {
    const result = analyzeCollocationSegments([
      { label: "Verse", text: "Heavy rain on the silver river." },
      { label: "Chorus", text: "Heavy rain, silver river, carry me." },
      { label: "Bridge", text: "Copper bells at dawn." },
    ]);
    expect(result.segments.map((s) => s.label)).toEqual([
      "Verse", "Chorus", "Bridge",
    ]);
    expect(result.segments[0].knownMatchCount).toBe(1);
    const shared = result.sharedAcrossSegments.map((s) => s.phrase);
    expect(shared).toContain("heavy rain");
    expect(shared).toContain("silver river");
    expect(shared).not.toContain("copper bells");
    expect(result.sharedKnownPhrases).toEqual(["heavy rain"]);
    const rain = result.sharedAcrossSegments.find(
      (s) => s.phrase === "heavy rain",
    );
    expect(rain?.segmentLabels).toEqual(["Verse", "Chorus"]);
    expect(rain?.totalCount).toBe(2);
  });

  it("sanitizes segment input", () => {
    expect(
      sanitizeCollocationSegments([
        { label: "  Verse  ", text: "heavy rain" },
        { text: "no label" },
        { label: "missing text" },
        "junk",
      ]),
    ).toEqual([
      { label: "Verse", text: "heavy rain" },
      { label: "Segment 2", text: "no label" },
    ]);
    expect(sanitizeCollocationSegments(null)).toEqual([]);
    expect(analyzeCollocationSegments([]).segments).toEqual([]);
  });
});

describe("caps, samples, and determinism", () => {
  it("empty and small inputs are labelled, not dressed up", () => {
    const empty = analyzeCollocations("  ...  ");
    expect(empty.sampleStatus).toBe("empty");
    expect(empty.wordCount).toBe(0);
    expect(empty.knownMatchCount).toBe(0);
    expect(empty.summary.join(" ")).toContain("No words");
    const small = analyzeCollocations("heavy rain fell");
    expect(small.sampleStatus).toBe("small-sample");
    expect(small.summary.join(" ")).toContain("Small sample");
  });

  it("word cap truncates analysis and says so", () => {
    const profile = analyzeCollocations(PASSAGE, { maxWords: 5 });
    expect(profile.wordCount).toBe(5);
    expect(profile.totalWordCount).toBeGreaterThan(5);
    expect(profile.truncatedByWordCap).toBe(true);
    expect(profile.summary.join(" ")).toContain("capped at 5");
  });

  it("list and evidence caps never cap the counts", () => {
    const text = "heavy rain ".repeat(10) + "silver river ".repeat(3);
    const profile = analyzeCollocations(text, {
      maxResults: 1,
      maxOccurrencesPerPhrase: 2,
    });
    expect(profile.knownMatches).toHaveLength(1);
    expect(knownMatch(profile, "heavy rain")?.count).toBe(10);
    expect(knownMatch(profile, "heavy rain")?.occurrences).toHaveLength(2);
    expect(knownMatch(profile, "heavy rain")?.occurrencesTruncated).toBe(
      true,
    );
    expect(profile.topBigrams).toHaveLength(1);
    expect(profile.repeatedBigramCount).toBeGreaterThanOrEqual(2);
    const minCount = analyzeCollocations(text, { minCount: 5 });
    expect(
      minCount.topBigrams.every((b) => b.count >= 5),
    ).toBe(true);
    expect(minCount.repeatedBigramCount).toBe(
      profile.repeatedBigramCount,
    );
  });

  it("is deterministic across runs", () => {
    expect(analyzeCollocations(PASSAGE)).toEqual(
      analyzeCollocations(PASSAGE),
    );
    expect(collocatesFor("rain", PASSAGE)).toEqual(
      collocatesFor("rain", PASSAGE),
    );
  });
});
