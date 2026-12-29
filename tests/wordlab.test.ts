// Unit tests for stream S1 WordLab/flow (M2): src/wordlab/** pure logic.
// FlowView is presentation over buildFlowModel and is not rendered here
// (no DOM in this suite, matching existing test conventions).
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LineAnalysis, TextAnalysis } from "../src/contract";
import {
  LexiconIndexBuilder,
  SLANG_SEED,
  buildFlowModel,
  buildLexiconIndex,
  classifyRhymePair,
  dictionaryPronunciationProvider,
  findAlliterations,
  findInternalRhymes,
  groupByOnset,
  harvestVocabulary,
  isSlangSeedWord,
  isThesaurusMode,
  lexiconHas,
  lexiconPos,
  lexiconWords,
  loadDictionaryPronunciations,
  loadWordNetLexicon,
  lookupRelation,
  lookupThesaurusMode,
  mergePronunciationOverrides,
  parsePronunciation,
  parseDictionaryTsvChunked,
  providerFromOverrides,
  rankRhymeCandidates,
  resetDictionaryCache,
  resetWordNetCache,
  rhymeKindAllowed,
  rhymePairStrength,
  seedPronunciationProvider,
  sharedTailPhonemes,
  slangEntry,
  slangOnsetOverrides,
  thesaurusSummary,
  normalizeWord,
  parseDictionaryTsv,
  parseLexiconTsv,
  patternToRegExp,
  rhymeColorIndex,
  schemeLetterFor,
  searchByPattern,
  searchSavedWords,
  stressPatternLabel,
  wordOnset,
} from "../src/wordlab";
import { parseWordNetTsvChunked } from "../src/wordlab/wordnet";

// --- modes: normalize / alliteration -------------------------------------

describe("normalizeWord / wordOnset", () => {
  it("normalizes case, spacing, edge punctuation", () => {
    expect(normalizeWord("  Break   Down! ")).toBe("break down");
    expect(normalizeWord('"heart,"')).toBe("heart");
    expect(normalizeWord("don't")).toBe("don't");
  });
  it("extracts consonant clusters and vowel onsets", () => {
    expect(wordOnset("broken")).toBe("br");
    expect(wordOnset("heart")).toBe("h");
    expect(wordOnset("apple")).toBe("a");
    expect(wordOnset("rhythm")).toBe("rh");
    expect(wordOnset("")).toBe("");
  });
});

describe("findAlliterations", () => {
  const words = ["broken", "brave", "bright", "bold", "cold", "Broken"];
  it("ranks full-onset matches above first-letter matches, dedupes", () => {
    const results = findAlliterations("bridge", words);
    expect(results.map((r) => r.word)).toEqual([
      "brave",
      "bright",
      "broken",
      "bold",
    ]);
    expect(results[0].score).toBe(1);
    expect(results[3].score).toBe(0.6);
  });
  it("excludes the query unless asked, honors limit and overrides", () => {
    expect(
      findAlliterations("broken", words).map((r) => r.word),
    ).not.toContain("broken");
    expect(findAlliterations("bridge", words, { limit: 2 })).toHaveLength(2);
    // Phonetic override: knight onsets as "n", so it alliterates with night.
    const phonetic = findAlliterations("night", ["knight", "noon"], {
      onsetOverrides: { knight: "n" },
    });
    expect(phonetic.map((r) => r.word)).toEqual(["knight", "noon"]);
    expect(phonetic[0].score).toBe(1);
  });
  it("empty query yields no results", () => {
    expect(findAlliterations("", words)).toEqual([]);
  });
  it("groups by onset", () => {
    const groups = groupByOnset(["brave", "broken", "cold"]);
    expect(groups.get("br")).toEqual(["brave", "broken"]);
    expect(groups.get("c")).toEqual(["cold"]);
  });
});

// --- modes: pattern + saved ----------------------------------------------

describe("searchByPattern", () => {
  const words = ["broken", "braken", "heart", "heat", "never again", "never say again"];
  it("supports * ? and phrase slot _", () => {
    expect(searchByPattern("br*ken", words)).toContain("broken");
    expect(searchByPattern("h??rt", words)).toEqual(["heart"]);
    expect(searchByPattern("never _ again", words)).toEqual(["never say again"]);
    // Spaces around * are literal: "never again" has no middle word.
    expect(searchByPattern("never * again", words)).toEqual(["never say again"]);
    expect(searchByPattern("never*again", words)).toEqual([
      "never again",
      "never say again",
    ]);
  });
  it("wildcard-free pattern is substring; empty pattern matches nothing", () => {
    expect(searchByPattern("ear", words)).toEqual(["heart"]);
    expect(searchByPattern("  ", words)).toEqual([]);
    expect(patternToRegExp("")).toBeNull();
  });
  it("escapes regex metacharacters in literals", () => {
    expect(searchByPattern("a.c", ["abc", "a.c"])).toEqual(["a.c"]);
  });
  it("honors length filters", () => {
    expect(searchByPattern("h*", words, { maxLength: 4 })).toEqual(["heat"]);
  });
});

describe("searchSavedWords / harvestVocabulary", () => {
  it("prefix beats substring; empty query browses alphabetically", () => {
    const saved = ["heartbreak", "art", "heart", "cold"];
    expect(searchSavedWords("heart", saved)).toEqual(["heart", "heartbreak"]);
    expect(searchSavedWords("art", saved)).toEqual(["art", "heart", "heartbreak"]);
    expect(searchSavedWords("", saved)).toEqual([
      "art",
      "cold",
      "heart",
      "heartbreak",
    ]);
    expect(searchSavedWords("art", saved, { substring: false })).toEqual(["art"]);
  });
  it("harvests vocabulary by frequency from any document text", () => {
    const vocab = harvestVocabulary("Heart of stone, heart of glass. Stone!");
    expect(vocab[0]).toEqual({ word: "heart", count: 2 });
    expect(vocab.map((v) => v.word)).toContain("stone");
    expect(harvestVocabulary("a b c")).toEqual([]); // 1-letter words dropped
    expect(
      harvestVocabulary("one one two", { minCount: 2 }).map((v) => v.word),
    ).toEqual(["one"]);
  });
});

// --- lexicon --------------------------------------------------------------

const LEXICON_TSV = [
  "# comment line",
  "bright\tadjective\tvivid,shining,bright\tdim,dull\tlight",
  "bright\tnoun\tlight\t\t",
  "break down\tverb\tcollapse,crumble\t\tbreak",
  "malformed-no-tabs",
  "\t\torphan",
].join("\n");

describe("lexicon parse + lookup", () => {
  const index = buildLexiconIndex(parseLexiconTsv(LEXICON_TSV));
  it("parses entries, skips comments/orphans, keeps phrases", () => {
    expect(lexiconHas(index, "Bright")).toBe(true);
    expect(lexiconHas(index, "break down")).toBe(true);
    expect(lexiconPos(index, "bright")).toEqual(["adjective", "noun"]);
    expect(lexiconHas(index, "unknown")).toBe(false);
  });
  it("merges synonyms across POS, excludes self, dedupes", () => {
    const syns = lookupRelation(index, "bright", "synonym");
    expect(syns.map((r) => r.word)).toEqual(["light", "shining", "vivid"]);
    expect(syns.find((r) => r.word === "light")?.pos).toEqual(["noun"]);
  });
  it("POS filter and antonym/related relations", () => {
    expect(
      lookupRelation(index, "bright", "synonym", { pos: "adjective" }).map(
        (r) => r.word,
      ),
    ).toEqual(["shining", "vivid"]);
    expect(
      lookupRelation(index, "bright", "antonym").map((r) => r.word),
    ).toEqual(["dim", "dull"]);
    expect(
      lookupRelation(index, "bright", "related").map((r) => r.word),
    ).toEqual(["light"]);
  });
  it("unknown word honestly returns []", () => {
    expect(lookupRelation(index, "zzz", "synonym")).toEqual([]);
  });
});

// --- flow -----------------------------------------------------------------

function line(partial: Partial<LineAnalysis> & { index: number }): LineAnalysis {
  return {
    text: "line",
    wordCount: 2,
    syllables: 4,
    endWord: "line",
    stress: "1010",
    estimated: false,
    rhymeGroup: -1,
    rhymeKind: "none",
    ...partial,
  };
}

function analysis(lines: LineAnalysis[]): TextAnalysis {
  return {
    schemaVersion: 2,
    dictionaryLoaded: true,
    lineCount: lines.length,
    wordCount: lines.reduce((n, l) => n + l.wordCount, 0),
    charCount: 0,
    totalSyllables: lines.reduce((n, l) => n + l.syllables, 0),
    rhymeGroupCount: new Set(
      lines.map((l) => l.rhymeGroup).filter((g) => g >= 0),
    ).size,
    lines,
  };
}

describe("buildFlowModel", () => {
  const model = buildFlowModel(
    analysis([
      line({ index: 0, text: "first line here now", syllables: 8, stress: "10101010", rhymeGroup: 5, rhymeKind: "perfect", endWord: "now" }),
      line({ index: 1, text: "second line", syllables: 4, stress: "1010", rhymeGroup: 2, rhymeKind: "slant", endWord: "line" }),
      line({ index: 2, text: "", syllables: 0, stress: "", wordCount: 0, endWord: "" }),
      line({ index: 3, text: "third rhymes with first", syllables: 6, stress: "010101", rhymeGroup: 5, rhymeKind: "perfect", endWord: "first" }),
      line({ index: 4, text: "unrhymed closer", syllables: 2, stress: "10", estimated: true, endWord: "closer" }),
    ]),
  );

  it("assigns bars on the default 4/4 eighth-note grid (8 syl/bar)", () => {
    expect(model.syllablesPerBar).toBe(8);
    expect(model.lines[0].startBar).toBe(0);
    expect(model.lines[0].endsOnBarline).toBe(true);
    expect(model.lines[1].startBar).toBe(1);
    expect(model.lines[1].startOffsetInBar).toBe(0);
    // Blank line does not advance bars; line 3 continues bar 1 at offset 4.
    expect(model.lines[2].isBlank).toBe(true);
    expect(model.lines[2].startBar).toBe(-1);
    expect(model.lines[3].startBar).toBe(1);
    expect(model.lines[3].startOffsetInBar).toBe(4);
    expect(model.lines[3].barsSpanned).toBe(2);
    expect(model.lines[3].overflowSyllables).toBe(2);
    expect(model.summary.totalBars).toBe(3); // 20 syllables / 8
  });

  it("scheme letters follow first occurrence; colors wrap palette", () => {
    expect(model.lines.map((l) => l.schemeLetter)).toEqual(["A", "B", "", "A", ""]);
    expect(model.summary.rhymeScheme).toBe("ABA-"); // non-blank lines only
    expect(rhymeColorIndex(5)).toBe(5);
    expect(rhymeColorIndex(9)).toBe(1);
    expect(rhymeColorIndex(-1)).toBe(-1);
    expect(schemeLetterFor(26)).toBe("A1");
  });

  it("stress cells carry level, beat, and honest unknown on estimated", () => {
    const cells = model.lines[0].stressCells;
    expect(cells[0]).toMatchObject({ level: "primary", beatInBar: 0, onBeat: true });
    expect(cells[1]).toMatchObject({ level: "unstressed", onBeat: false });
    expect(cells[2].beatInBar).toBe(1);
    expect(model.lines[4].stressCells[1].level).toBe("unknown");
    expect(model.summary.estimatedLines).toBe(1);
    expect(model.summary.rhymedLineRatio).toBeCloseTo(0.75);
    expect(model.summary.avgSyllablesPerLine).toBe(5);
  });

  it("respects custom grid and guards invalid options", () => {
    const waltz = buildFlowModel(analysis([line({ index: 0, syllables: 6 })]), {
      beatsPerBar: 3,
      syllablesPerBeat: 1,
    });
    expect(waltz.syllablesPerBar).toBe(3);
    expect(waltz.lines[0].barsSpanned).toBe(2);
    const guarded = buildFlowModel(analysis([]), { beatsPerBar: 0, syllablesPerBeat: -1 });
    expect(guarded.syllablesPerBar).toBe(8);
    expect(guarded.summary.totalBars).toBe(0);
    expect(guarded.summary.rhymeScheme).toBe("");
  });
});

describe("stressPatternLabel", () => {
  const label = (stress: string, estimated = false) =>
    stressPatternLabel(
      buildFlowModel(
        analysis([line({ index: 0, stress, syllables: stress.length, estimated })]),
      ).lines[0],
    );
  it("classifies feet and refuses to guess on estimated lines", () => {
    expect(label("0101")).toBe("iambic");
    expect(label("1010")).toBe("trochaic");
    expect(label("1111")).toBe("even");
    expect(label("0110")).toBe("mixed");
    expect(label("0101", true)).toBe("estimated");
  });
});

// --- WordNet loader + mode helpers (phase 2) ------------------------------

describe("loadWordNetLexicon", () => {
  beforeEach(() => resetWordNetCache());

  it("fetches /wordnet.tsv lazily, parses, caches the index", async () => {
    const fetchFn = vi.fn(async (url: string) => {
      expect(url).toBe("/wordnet.tsv");
      return new Response(LEXICON_TSV, { status: 200 });
    });
    const first = await loadWordNetLexicon({ fetchFn: fetchFn as never });
    expect(first.loaded).toBe(true);
    expect(first.entryCount).toBe(4); // bright, break down, malformed-no-tabs, orphan
    expect(lexiconHas(first.index, "bright")).toBe(true);
    const second = await loadWordNetLexicon({ fetchFn: fetchFn as never });
    expect(second).toBe(first);
    expect(fetchFn).toHaveBeenCalledTimes(1); // cached, no refetch
  });

  it("honest failure on HTTP error: empty index, loaded false, retryable", async () => {
    const notFound = vi.fn(async () => new Response("nope", { status: 404 }));
    const failed = await loadWordNetLexicon({ fetchFn: notFound as never });
    expect(failed.loaded).toBe(false);
    expect(failed.entryCount).toBe(0);
    expect(lookupRelation(failed.index, "bright", "synonym")).toEqual([]);
    // Failure is not cached: a later open retries and can succeed.
    const ok = vi.fn(async () => new Response(LEXICON_TSV, { status: 200 }));
    const retried = await loadWordNetLexicon({ fetchFn: ok as never });
    expect(retried.loaded).toBe(true);
  });

  it("honest failure when fetch throws or asset is empty", async () => {
    const boom = vi.fn(async () => {
      throw new Error("offline");
    });
    expect(
      (await loadWordNetLexicon({ fetchFn: boom as never })).loaded,
    ).toBe(false);
    const empty = vi.fn(async () => new Response("# only comments\n"));
    expect(
      (await loadWordNetLexicon({ fetchFn: empty as never })).loaded,
    ).toBe(false);
  });
});

describe("parseWordNetTsvChunked (D2: no multi-second UI block)", () => {
  it("matches the synchronous parse+index exactly, incl. bucket order", async () => {
    // Same word in two chunks (linesPerStep 2) must merge in file order.
    const tsv = [
      "bright\tadjective\tvivid\tdim\t",
      "calm\tadjective\tserene\t\t",
      "bright\tnoun\tlight\t\t",
      "# comment",
      "dim\tadjective\tdull\tbright\t",
    ].join("\n");
    const sync = buildLexiconIndex(parseLexiconTsv(tsv));
    const chunked = await parseWordNetTsvChunked(tsv, {
      linesPerStep: 2,
      budgetMs: 0,
      yieldFn: async () => {},
    });
    expect(chunked.size).toBe(sync.size);
    expect([...chunked.byWord.entries()]).toEqual([...sync.byWord.entries()]);
    expect(lookupRelation(chunked, "bright", "synonym").map((r) => r.word))
      .toEqual(["light", "vivid"]);
  });

  it("yields between slices when the budget is exhausted", async () => {
    let yields = 0;
    const tsv = Array.from(
      { length: 10 },
      (_, i) => `word${i}\tnoun\tother${i}\t\t`,
    ).join("\n");
    const index = await parseWordNetTsvChunked(tsv, {
      linesPerStep: 1,
      budgetMs: 0, // every step is over budget -> yield after each but last
      yieldFn: async () => {
        yields += 1;
      },
    });
    expect(index.size).toBe(10);
    expect(yields).toBe(9);
  });

  it("small input resolves in one slice with no yield; empty stays empty", async () => {
    let yields = 0;
    const yieldFn = async () => {
      yields += 1;
    };
    const index = await parseWordNetTsvChunked(LEXICON_TSV, { yieldFn });
    expect(index.size).toBe(4);
    expect(yields).toBe(0);
    expect((await parseWordNetTsvChunked("# only comments\n")).size).toBe(0);
    expect((await parseWordNetTsvChunked("")).size).toBe(0);
  });
});

describe("thesaurus mode helpers", () => {
  const index = buildLexiconIndex(parseLexiconTsv(LEXICON_TSV));
  it("dispatches thesaurus modes, refuses word-list modes", () => {
    expect(isThesaurusMode("synonym")).toBe(true);
    expect(isThesaurusMode("alliteration")).toBe(false);
    expect(
      lookupThesaurusMode(index, "antonym", "bright").map((r) => r.word),
    ).toEqual(["dim", "dull"]);
    expect(lookupThesaurusMode(index, "pattern", "bright")).toEqual([]);
  });
  it("summarizes all relations; unknown word is honestly empty", () => {
    const summary = thesaurusSummary(index, "bright");
    expect(summary.known).toBe(true);
    expect(summary.pos).toEqual(["adjective", "noun"]);
    expect(summary.synonyms.map((r) => r.word)).toContain("vivid");
    expect(summary.antonyms.map((r) => r.word)).toEqual(["dim", "dull"]);
    const unknown = thesaurusSummary(index, "zzz");
    expect(unknown.known).toBe(false);
    expect(unknown.synonyms).toEqual([]);
  });
  it("lexiconWords feeds word-list modes alphabetically", () => {
    expect(lexiconWords(index)).toEqual([
      "break down",
      "bright",
      "malformed-no-tabs",
      "orphan",
    ]);
  });
});

describe("compiled public/wordnet.tsv (Princeton WordNet 3.1)", () => {
  const text = readFileSync(
    new URL("../public/wordnet.tsv", import.meta.url),
    "utf8",
  );
  const index = buildLexiconIndex(parseLexiconTsv(text));

  it("carries the Princeton notice and a full-size lexicon", () => {
    const notice = text.replace(/^# ?/gm, "").replace(/\s+/g, " ");
    expect(notice).toContain(
      "WordNet 3.1 Copyright 2011 by Princeton University",
    );
    expect(notice).toContain(
      "Permission to use, copy, modify and distribute",
    );
    expect(index.size).toBeGreaterThan(100_000);
  });

  it("spot checks: happy synonyms, hot/cold antonyms", () => {
    const happy = lookupRelation(index, "happy", "synonym", { limit: 100 });
    expect(happy.map((r) => r.word)).toContain("glad");
    expect(happy.map((r) => r.word)).toContain("felicitous");
    expect(lookupRelation(index, "hot", "antonym").map((r) => r.word)).toEqual(
      ["cold"],
    );
    expect(
      lookupRelation(index, "cold", "antonym").map((r) => r.word),
    ).toContain("hot");
    expect(lexiconPos(index, "happy")).toEqual(["adjective"]);
  });
});

// --- phonetics (G4: TS mirror of native rhyme semantics) ------------------

const pron = (text: string) => {
  const parsed = parsePronunciation(text);
  if (!parsed) throw new Error(`bad test pronunciation ${text}`);
  return parsed;
};

describe("parsePronunciation", () => {
  it("parses stress, syllables, and rhyme tail", () => {
    const forever = pron("F ER0 EH1 V ER0");
    expect(forever.syllables).toBe(3);
    expect(forever.stress).toBe("010");
    expect(forever.tail).toBe("EH V ER");
    expect(forever.tailVowels).toBe(2);
    // No primary stress: tail starts at the last vowel (native rule).
    expect(pron("AH0 B AH0 V").tail).toBe("AH V");
    // Case-insensitive; absent stress digit means 0.
    expect(pron("k ae t")?.stress).toBe("0");
  });
  it("rejects invalid pronunciations instead of guessing", () => {
    expect(parsePronunciation("")).toBeNull();
    expect(parsePronunciation("K T S")).toBeNull(); // no vowel
    expect(parsePronunciation("K1 AE1 T")).toBeNull(); // stress on consonant
    expect(parsePronunciation("K AE3 T")).toBeNull(); // stress digit > 2
    expect(parsePronunciation("K XX1 T")).toBeNull(); // unknown phoneme
    expect(parsePronunciation("K AE1 T9")).toBeNull();
  });
});

describe("classifyRhymePair (native semantics)", () => {
  it("perfect vs multisyllabic by tail vowels", () => {
    expect(classifyRhymePair(pron("N AY1 T"), pron("B R AY1 T"))).toBe("perfect");
    expect(
      classifyRhymePair(pron("F ER0 EH1 V ER0"), pron("W AH0 T EH1 V ER0")),
    ).toBe("multisyllabic");
    // Stress digits are ignored for tail identity.
    expect(classifyRhymePair(pron("N AY1 T"), pron("L AY0 T"))).toBe("perfect");
  });
  it("slant needs stressed vowel + final consonant; else assonance", () => {
    // send/bed: EH vowel and final D match, tails differ.
    expect(classifyRhymePair(pron("S EH1 N D"), pron("B EH1 D"))).toBe("slant");
    // day/maybe: both end in a vowel, tails differ.
    expect(classifyRhymePair(pron("D EY1"), pron("M EY1 B IY0"))).toBe("slant");
    // night/nine: AY matches, final T vs N does not.
    expect(classifyRhymePair(pron("N AY1 T"), pron("N AY1 N"))).toBe("assonance");
    // Different stressed vowel: no rhyme at all, however close spelling is.
    expect(classifyRhymePair(pron("L AH1 V"), pron("P R UW1 V"))).toBe("none");
    expect(classifyRhymePair(pron("K AE1 T"), pron("D AO1 G"))).toBe("none");
  });
  it("strictness gating matches the native dial, NaN = 0.7", () => {
    expect(rhymeKindAllowed("perfect", 0.85)).toBe(true);
    expect(rhymeKindAllowed("multisyllabic", 1)).toBe(true);
    expect(rhymeKindAllowed("slant", 0.85)).toBe(false);
    expect(rhymeKindAllowed("slant", 0.7)).toBe(true);
    expect(rhymeKindAllowed("assonance", 0.5)).toBe(false);
    expect(rhymeKindAllowed("assonance", 0.49)).toBe(true);
    expect(rhymeKindAllowed("slant", Number.NaN)).toBe(true);
    expect(rhymeKindAllowed("assonance", Number.NaN)).toBe(false);
    expect(rhymeKindAllowed("none", 0)).toBe(false);
  });
  it("strength orders kinds first, then shared tail", () => {
    const night = pron("N AY1 T");
    const perfect = rhymePairStrength(night, pron("L AY1 T"));
    const slant = rhymePairStrength(pron("S EH1 N D"), pron("B EH1 D"));
    const assonance = rhymePairStrength(night, pron("N AY1 N"));
    expect(perfect).toBeGreaterThan(slant);
    expect(slant).toBeGreaterThan(assonance);
    expect(rhymePairStrength(night, pron("D AO1 G"))).toBe(0);
    expect(sharedTailPhonemes(night, pron("B R AY1 T"))).toBe(2);
    expect(sharedTailPhonemes(pron("S EH1 N D"), pron("B EH1 D"))).toBe(1);
  });
  it("shared tail counts the longer of start/end runs (J1 known cases)", () => {
    // Same cases the native golden vectors pin (cat vs cast/zattat).
    expect(sharedTailPhonemes(pron("K AE1 T"), pron("K AE1 S T"))).toBe(1);
    expect(sharedTailPhonemes(pron("K AE1 T"), pron("Z AE1 T AH0 T"))).toBe(2);
    expect(sharedTailPhonemes(pron("K AE1 T"), pron("Z AE1 T AH0"))).toBe(2);
    // shining/grinding: AY N from the start, IH NG from the end.
    expect(
      sharedTailPhonemes(pron("SH AY1 N IH0 NG"), pron("G R AY1 N D IH0 NG")),
    ).toBe(2);
    // Within a kind, the stronger tail is the stronger pair.
    const cat = pron("K AE1 T");
    expect(rhymePairStrength(cat, pron("Z AE1 T AH0 T"))).toBeGreaterThan(
      rhymePairStrength(cat, pron("K AE1 S T")),
    );
  });
});

describe("rankRhymeCandidates", () => {
  it("multisyllabic before perfect, native order kept within a kind", () => {
    const candidate = (word: string, kind: "perfect" | "multisyllabic" | "slant" | "assonance", score: number) => ({
      word, kind, score, syllables: 2, stress: "10",
    });
    const ranked = rankRhymeCandidates([
      candidate("alpha", "perfect", 1),
      candidate("whatever", "multisyllabic", 1),
      candidate("beta", "perfect", 1),
      candidate("gamma", "slant", 0.75),
      candidate("never", "multisyllabic", 1),
      candidate("delta", "assonance", 0.55),
    ]);
    expect(ranked.map((c) => c.word)).toEqual([
      "whatever", "never", "alpha", "beta", "gamma", "delta",
    ]);
  });
  it("is the identity on J1 native order (safety net, never disturbs it)", () => {
    const candidate = (word: string, kind: "perfect" | "multisyllabic" | "slant" | "assonance", score: number) => ({
      word, kind, score, syllables: 2, stress: "10",
    });
    // Native order: kind rank, then shared-tail strength within a
    // kind (zattat before cast despite spelling), then closeness,
    // then alphabetical. The re-rank must preserve it exactly.
    const nativeOrder = [
      candidate("zpresent", "multisyllabic", 1),
      candidate("asent", "perfect", 1),
      candidate("zattat", "slant", 0.75),
      candidate("cast", "slant", 0.75),
      candidate("zatta", "assonance", 0.55),
      candidate("cab", "assonance", 0.55),
    ];
    expect(rankRhymeCandidates(nativeOrder).map((c) => c.word)).toEqual(
      nativeOrder.map((c) => c.word),
    );
  });
});

// --- slang seed (G4) -------------------------------------------------------

describe("slang seed", () => {
  it("every entry is a valid single token with a parseable pronunciation", () => {
    expect(SLANG_SEED.length).toBeGreaterThanOrEqual(100);
    const seen = new Set<string>();
    for (const entry of SLANG_SEED) {
      expect(entry.word).toMatch(/^[a-z]+('[a-z]+)*$/);
      expect(seen.has(entry.word)).toBe(false);
      seen.add(entry.word);
      expect(parsePronunciation(entry.phonemes), entry.word).not.toBeNull();
      expect(entry.gloss.length).toBeGreaterThan(0);
    }
  });
  it("only adds words CMUdict lacks (ong = documented sense exception)", () => {
    const dict = readFileSync(
      new URL("../android/app/src/main/assets/cmudict.tsv", import.meta.url),
      "utf8",
    );
    const dictWords = new Set(
      dict.split("\n").map((row) => row.split("\t")[0]),
    );
    for (const entry of SLANG_SEED) {
      if (entry.word === "ong") continue;
      expect(dictWords.has(entry.word), entry.word).toBe(false);
    }
    expect(dictWords.has("ong")).toBe(true);
    expect(slangEntry("ong")?.gloss).toContain("on god");
  });
  it("user overrides always win over the seed", () => {
    const merged = mergePronunciationOverrides({ finna: "F IH1 N AH0", koda: "K OW1 D AH0" });
    expect(merged.finna).toBe("F IH1 N AH0");
    expect(merged.koda).toBe("K OW1 D AH0");
    expect(merged.bruh).toBe("B R AH1");
    const custom = mergePronunciationOverrides({ bruh: "B R UW1" });
    expect(custom.bruh).toBe("B R UW1");
    expect(isSlangSeedWord("Flexin")).toBe(true);
    expect(isSlangSeedWord("night")).toBe(false);
  });
  it("seed words rhyme with each other under native semantics", () => {
    const seedPron = (word: string) => pron(slangEntry(word)!.phonemes);
    // Identical multi-vowel tails.
    expect(classifyRhymePair(seedPron("cappin"), seedPron("rappin"))).toBe("multisyllabic");
    expect(classifyRhymePair(seedPron("dippin"), seedPron("sippin"))).toBe("multisyllabic");
    // Dropped-g slant chain: same stressed vowel + final N.
    expect(classifyRhymePair(seedPron("shinin"), seedPron("ridin"))).toBe("slant");
    expect(classifyRhymePair(seedPron("grindin"), seedPron("shinin"))).toBe("slant");
    expect(classifyRhymePair(seedPron("bruh"), seedPron("fam"))).toBe("none");
  });
  it("onset overrides are phonetic but in orthographic onset space", () => {
    const onsets = slangOnsetOverrides();
    expect(onsets.cuz).toBe("k");
    expect(onsets.whatchu).toBe("w");
    expect(onsets.shawty).toBe("sh");
    expect(onsets.imma).toBe("i");
    // "cuz" groups with K-sound words, not C-spelling words; a
    // candidate-side spelling onset ("cold" = "c") remains the
    // documented modes.ts approximation.
    const results = findAlliterations("cuz", ["king", "kick", "krill", "cold"], {
      onsetOverrides: onsets,
    });
    expect(results.map((r) => r.word)).toEqual(["kick", "king", "krill"]);
    expect(results[0].score).toBe(1);
    expect(results[2].score).toBe(0.6);
  });
});

// --- internal rhyme (G4) ---------------------------------------------------

const BAR_PROVIDER = providerFromOverrides({
  night: "N AY1 T",
  light: "L AY1 T",
  fight: "F AY1 T",
  nine: "N AY1 N",
  send: "S EH1 N D",
  bed: "B EH1 D",
  the: "DH AH0",
  a: "AH0",
});

describe("findInternalRhymes", () => {
  it("finds mid-line families with highlight offsets on a known bar", () => {
    const text = "back in the night chasing the light ready to fight";
    const result = findInternalRhymes([text], BAR_PROVIDER);
    expect(result.families).toHaveLength(1);
    const family = result.families[0];
    expect(family.kind).toBe("perfect");
    expect(family.members.map((m) => m.word)).toEqual(["night", "light", "fight"]);
    for (const member of family.members) {
      expect(text.slice(member.start, member.end)).toBe(member.text);
    }
    expect(family.members[2].isEndWord).toBe(true);
    expect(family.members[0].isEndWord).toBe(false);
    // Unknown words are reported, never guessed into a family.
    expect(result.unknownWords).toContain("back");
    expect(result.unknownWords).toContain("chasing");
    expect(result.knownTokenCount).toBe(5); // the x2, night, light, fight
  });
  it("offsets survive punctuation and capitalization", () => {
    const text = "Night, chasing LIGHT!";
    const result = findInternalRhymes([text], BAR_PROVIDER);
    expect(result.families).toHaveLength(1);
    const [first, second] = result.families[0].members;
    expect(text.slice(first.start, first.end)).toBe("Night");
    expect(text.slice(second.start, second.end)).toBe("LIGHT");
  });
  it("chains families across lines", () => {
    const result = findInternalRhymes(
      ["stuck in the night", "chasing the light now"],
      BAR_PROVIDER,
    );
    expect(result.families).toHaveLength(1);
    expect(result.families[0].members.map((m) => m.lineIndex)).toEqual([0, 1]);
  });
  it("pure end-word chains are scheme, not internal, unless opted in", () => {
    const lines = ["stuck in the night", "chasing the light"];
    expect(findInternalRhymes(lines, BAR_PROVIDER).families).toHaveLength(0);
    expect(
      findInternalRhymes(lines, BAR_PROVIDER, { includeEndWordFamilies: true })
        .families,
    ).toHaveLength(1);
  });
  it("repetition alone is not rhyme; a rhyming third word joins both", () => {
    expect(
      findInternalRhymes(["night after night"], BAR_PROVIDER).families,
    ).toHaveLength(0);
    const result = findInternalRhymes(
      ["night after night in the light"],
      BAR_PROVIDER,
    );
    expect(result.families).toHaveLength(1);
    expect(result.families[0].members.map((m) => m.word)).toEqual([
      "night", "night", "light",
    ]);
  });
  it("function words stay out by default, join when asked", () => {
    const lines = ["the a the night light"];
    const result = findInternalRhymes(lines, BAR_PROVIDER);
    expect(result.families.map((f) => f.members.map((m) => m.word))).toEqual([
      ["night", "light"],
    ]);
    const withFunction = findInternalRhymes(lines, BAR_PROVIDER, {
      includeFunctionWords: true,
    });
    expect(withFunction.families.length).toBeGreaterThan(1);
  });
  it("strictness gates slant and assonance exactly like the native dial", () => {
    const slantBar = ["send them to bed tonight"];
    expect(findInternalRhymes(slantBar, BAR_PROVIDER).families).toHaveLength(1);
    expect(
      findInternalRhymes(slantBar, BAR_PROVIDER, { strictness: 0.9 }).families,
    ).toHaveLength(0);
    const assonanceBar = ["night nine night light"];
    expect(
      findInternalRhymes(assonanceBar, BAR_PROVIDER).families[0].members.map(
        (m) => m.word,
      ),
    ).toEqual(["night", "night", "light"]); // nine excluded at 0.7
    const loose = findInternalRhymes(assonanceBar, BAR_PROVIDER, {
      strictness: 0.4,
    });
    expect(loose.families[0].members.map((m) => m.word)).toContain("nine");
    // Family kind is the weakest link.
    expect(loose.families[0].kind).toBe("assonance");
  });
  it("unknown provider coverage yields no families and honest counts", () => {
    const result = findInternalRhymes(
      ["night light fight"],
      providerFromOverrides({}),
    );
    expect(result.families).toEqual([]);
    expect(result.knownTokenCount).toBe(0);
    expect(result.totalTokenCount).toBe(3);
    expect(result.unknownWords).toEqual(["fight", "light", "night"]);
  });
  it("seed provider finds slang internal rhymes; user override wins", () => {
    const result = findInternalRhymes(
      ["they cappin and rappin, never cappin"],
      seedPronunciationProvider(),
    );
    expect(result.families).toHaveLength(1);
    expect(result.families[0].kind).toBe("multisyllabic");
    expect(result.families[0].members.map((m) => m.word)).toEqual([
      "cappin", "rappin", "cappin",
    ]);
    // Teaching cappin a different pronunciation breaks the family:
    // the writer's override, not the seed, decides.
    const taught = findInternalRhymes(
      ["they cappin and rappin, never cappin"],
      seedPronunciationProvider({ cappin: "K OW1 P IH0 N" }),
    );
    expect(taught.families).toHaveLength(0);
  });
  it("maxTokens cap is reported, not silent", () => {
    const result = findInternalRhymes(
      ["night light fight night light"],
      BAR_PROVIDER,
      { maxTokens: 2 },
    );
    expect(result.truncated).toBe(true);
    expect(result.totalTokenCount).toBe(2);
  });
});

// --- flow depth (G4) --------------------------------------------------------

describe("flow stress depth", () => {
  it("pads missing stress digits with honest unknown cells", () => {
    const model = buildFlowModel(
      analysis([line({ index: 0, syllables: 6, stress: "1010" })]),
    );
    const cells = model.lines[0].stressCells;
    expect(cells).toHaveLength(6);
    expect(cells[4].level).toBe("unknown");
    expect(cells[5].level).toBe("unknown");
    // Pattern label refuses to classify around the gap.
    expect(model.lines[0].stressPattern).toBe("estimated");
    expect(stressPatternLabel(model.lines[0])).toBe("estimated");
  });
  it("exposes the pattern label on the line model", () => {
    const model = buildFlowModel(
      analysis([line({ index: 0, syllables: 4, stress: "0101" })]),
    );
    expect(model.lines[0].stressPattern).toBe("iambic");
  });
});

// --- lexicon interning (G4 thesaurus memory) --------------------------------

describe("lexicon index interning", () => {
  it("shares one frozen empty list and keeps lookup behavior identical", () => {
    const index = buildLexiconIndex(parseLexiconTsv(LEXICON_TSV));
    const bright = index.byWord.get("bright")!;
    const breakDown = index.byWord.get("break down")!;
    // bright (noun) has no antonyms/related; break down has no antonyms.
    expect(bright[1].antonyms).toBe(breakDown[0].antonyms);
    expect(Object.isFrozen(bright[1].antonyms)).toBe(true);
    expect(lookupRelation(index, "bright", "synonym").map((r) => r.word)).toEqual([
      "light", "shining", "vivid",
    ]);
  });
  it("a shared intern table spans chunk builds without changing results", () => {
    const table = new Map<string, string>();
    const first = buildLexiconIndex(parseLexiconTsv(LEXICON_TSV), table);
    const second = buildLexiconIndex(parseLexiconTsv(LEXICON_TSV), table);
    expect(second.size).toBe(first.size);
    expect([...second.byWord.entries()]).toEqual([...first.byWord.entries()]);
    expect(table.size).toBeGreaterThan(0);
  });
});

// --- WordNet transient memory (L2: streaming + hash-consing) ---------------

describe("lexicon builder memory shape (L2)", () => {
  it("identical relation lists share one frozen array across entries", () => {
    const builder = new LexiconIndexBuilder();
    builder.addLine("bright\tadjective\tvivid,shining\tdim\tlight");
    builder.addLine("radiant\tadjective\tvivid,shining\tdim\tlight");
    builder.addLine("dim\tadjective\tdull\tvivid,shining\t");
    const index = builder.finish();
    const bright = index.byWord.get("bright")![0];
    const radiant = index.byWord.get("radiant")![0];
    // Same list content in different fields/entries: one array.
    expect(radiant.synonyms).toBe(bright.synonyms);
    expect(radiant.antonyms).toBe(bright.antonyms);
    expect(radiant.related).toBe(bright.related);
    expect(index.byWord.get("dim")![0].antonyms).toBe(bright.synonyms);
    expect(Object.isFrozen(bright.synonyms)).toBe(true);
    // Lookup behavior unchanged by sharing.
    expect(lookupRelation(index, "radiant", "synonym").map((r) => r.word)).toEqual([
      "shining",
      "vivid",
    ]);
    // Builder is single-use; caches are dropped at finish.
    expect(() => builder.addLine("late\tnoun\t\t\t")).toThrow();
  });

  it("tricky lines parse identically via builder, chunked, and sync paths", async () => {
    const tsv = [
      "# comment",
      "  Bright \t Adjective \t Vivid, vivid ,SHINING,,bright \t Dim \t Light \t extra-field",
      "\t\torphan",
      "break   down\tverb\tcollapse,crumble\t\tbreak",
      "'quoted'\tnoun\tmother-in-law,don't\t\t",
      "café\tnoun\tcoffee\t\t",
      "trailing\tnoun\t\t\t",
      "",
      "crlf\tnoun\twindows\t\t",
    ].join("\r\n");
    const sync = buildLexiconIndex(parseLexiconTsv(tsv));
    const chunked = await parseWordNetTsvChunked(tsv, {
      linesPerStep: 2,
      budgetMs: 0,
      yieldFn: async () => {},
    });
    expect([...chunked.byWord.entries()]).toEqual([...sync.byWord.entries()]);
    // Self-mention in the synonym list is excluded from results.
    expect(lookupRelation(sync, "bright", "synonym").map((r) => r.word)).toEqual([
      "shining",
      "vivid",
    ]);
    expect(lexiconPos(sync, "bright")).toEqual(["adjective"]);
    expect(lexiconHas(sync, "break down")).toBe(true);
    expect(lexiconHas(sync, "orphan")).toBe(true);
    expect(lexiconHas(sync, "crlf")).toBe(true);
    // Extra tab fields are ignored, never folded into related.
    expect(lookupRelation(sync, "bright", "related").map((r) => r.word)).toEqual([
      "light",
    ]);
  });
});

describe("loadWordNetLexicon streaming (L2)", () => {
  beforeEach(() => resetWordNetCache());

  it("streams the body: lines, CRLF, and UTF-8 split across chunks", async () => {
    const encoder = new TextEncoder();
    const full = encoder.encode(
      "# comment\r\nbright\tadjective\tvivid\tdim\tlight\r\ncafé\tnoun\tcoffee\t\t\nlast\tnoun\tfinal\t\t",
    );
    // Split inside the CRLF pair and inside the two-byte é.
    const crlfAt = full.indexOf(13);
    const eAt = full.indexOf(0xc3);
    const chunks = [
      full.slice(0, crlfAt + 1),
      full.slice(crlfAt + 1, eAt + 1),
      full.slice(eAt + 1),
    ];
    const fetchFn = vi.fn(async () => {
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          for (const chunk of chunks) controller.enqueue(chunk);
          controller.close();
        },
      });
      return new Response(body, { status: 200 });
    });
    const result = await loadWordNetLexicon({ fetchFn: fetchFn as never });
    expect(result.loaded).toBe(true);
    expect(result.entryCount).toBe(3);
    expect(lookupRelation(result.index, "bright", "antonym").map((r) => r.word)).toEqual([
      "dim",
    ]);
    expect(lexiconHas(result.index, "last")).toBe(true); // no trailing newline
  });

  it("falls back to text() when the response has no body stream", async () => {
    const fetchFn = vi.fn(async () => ({
      ok: true,
      status: 200,
      body: null,
      text: async () => LEXICON_TSV,
    }));
    const result = await loadWordNetLexicon({ fetchFn: fetchFn as never });
    expect(result.loaded).toBe(true);
    expect(result.entryCount).toBe(4);
    // Body present but no getReader (older WebView): same fallback.
    resetWordNetCache();
    const noReader = vi.fn(async () => ({
      ok: true,
      status: 200,
      body: {},
      text: async () => LEXICON_TSV,
    }));
    const fallback = await loadWordNetLexicon({ fetchFn: noReader as never });
    expect(fallback.loaded).toBe(true);
    expect(fallback.entryCount).toBe(4);
  });

  it("mid-stream failure is honest and retryable, partial index discarded", async () => {
    const encoder = new TextEncoder();
    const fetchFn = vi.fn(async () => {
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(encoder.encode("bright\tadjective\tvivid\t\t\n"));
          controller.error(new Error("connection dropped"));
        },
      });
      return new Response(body, { status: 200 });
    });
    const failed = await loadWordNetLexicon({ fetchFn: fetchFn as never });
    expect(failed.loaded).toBe(false);
    expect(failed.entryCount).toBe(0);
    const ok = vi.fn(async () => new Response(LEXICON_TSV, { status: 200 }));
    const retried = await loadWordNetLexicon({ fetchFn: ok as never });
    expect(retried.loaded).toBe(true);
    expect(retried.entryCount).toBe(4);
  });
});

// --- dictionary-wide internal rhyme (J3) -----------------------------------

describe("dictionary pronunciations (J3)", () => {
  const TSV = [
    "# comment",
    "night\tN AY1 T",
    "light\tL AY1 T",
    "read\tR EH1 D",
    "read\tR IY1 D",
    "read\tR IY1 D", // exact duplicate alternate: stored once
    "'bout\tB AW1 T",
    "ong\tAO1 NG",
    "malformed line without tab",
    "\tN OW1 W ER1 D",
    "empty\t",
    "",
  ].join("\n");

  it("parses cmudict TSV: alternates in file order, malformed skipped, words normalized", () => {
    const dictionary = parseDictionaryTsv(TSV);
    expect(dictionary.get("night")).toBe("N AY1 T");
    expect(dictionary.get("read")).toEqual(["R EH1 D", "R IY1 D"]);
    expect(dictionary.get("bout")).toBe("B AW1 T"); // edge apostrophe stripped
    expect(dictionary.has("malformed")).toBe(false);
    expect(dictionary.has("empty")).toBe(false);
    expect(dictionary.size).toBe(5);
  });

  it("chunked parse equals sync parse and yields between slices", async () => {
    let yields = 0;
    const chunked = await parseDictionaryTsvChunked(TSV, {
      budgetMs: 0,
      linesPerStep: 2,
      yieldFn: async () => {
        yields += 1;
      },
    });
    expect([...chunked.entries()]).toEqual([...parseDictionaryTsv(TSV).entries()]);
    expect(yields).toBeGreaterThan(0);
  });

  it("provider precedence: taught > slang seed > dictionary; null dictionary = seed + taught", () => {
    const dictionary = parseDictionaryTsv(TSV);
    const provider = dictionaryPronunciationProvider(dictionary, {
      night: "N OW1 T",
    });
    expect(provider("night")).toBe("N OW1 T"); // taught wins
    // Seed deliberately overrides the dictionary surname for `ong`.
    expect(provider("ong")).not.toBe("AO1 NG");
    expect(provider("cappin")).toBeDefined(); // seed fills dictionary gaps
    expect(provider("light")).toBe("L AY1 T"); // dictionary
    expect(provider("read")).toEqual(["R EH1 D", "R IY1 D"]);
    expect(provider("zzqqx")).toBeUndefined(); // never guessed

    const seedOnly = dictionaryPronunciationProvider(null);
    expect(seedOnly("light")).toBeUndefined();
    expect(seedOnly("cappin")).toBeDefined();
  });

  it("dictionary coverage expands internal rhyme beyond seed + taught, with exact counts", () => {
    const dictionary = parseDictionaryTsv(
      [
        "chasing\tCH EY1 S IH0 NG",
        "night\tN AY1 T",
        "through\tTH R UW1",
        "city\tS IH1 T IY0",
        "light\tL AY1 T",
        "the\tDH AH0",
      ].join("\n"),
    );
    const lines = ["chasing the night through the city light zzqqx"];
    const seedOnly = findInternalRhymes(lines, seedPronunciationProvider());
    const wide = findInternalRhymes(
      lines,
      dictionaryPronunciationProvider(dictionary),
    );
    expect(seedOnly.knownTokenCount).toBeLessThan(wide.knownTokenCount);
    expect(wide.totalTokenCount).toBe(8);
    expect(wide.knownTokenCount).toBe(7); // only zzqqx unknown
    expect(wide.unknownWords).toEqual(["zzqqx"]);
    expect(wide.families).toHaveLength(1);
    expect(wide.families[0].kind).toBe("perfect");
    expect(wide.families[0].members.map((member) => member.word)).toEqual([
      "night",
      "light",
    ]);
  });

  it("alternate pronunciations link on the best pairing (read/deed)", () => {
    const dictionary = parseDictionaryTsv(
      ["read\tR EH1 D", "read\tR IY1 D", "deed\tD IY1 D", "the\tDH AH0"].join("\n"),
    );
    const result = findInternalRhymes(
      ["read the deed"],
      dictionaryPronunciationProvider(dictionary),
    );
    // Only the R IY1 D alternate rhymes with deed; first-pronunciation
    // -only coverage would find nothing.
    expect(result.families).toHaveLength(1);
    expect(result.families[0].members.map((member) => member.word)).toEqual([
      "read",
      "deed",
    ]);
  });

  it("load: caches success, honest retryable failure, SPA fallback is not a dictionary", async () => {
    resetDictionaryCache();
    let fetches = 0;
    const okFetch = (async () => {
      fetches += 1;
      return { ok: true, status: 200, text: async () => TSV };
    }) as unknown as typeof fetch;
    const first = await loadDictionaryPronunciations({ fetchFn: okFetch });
    expect(first.loaded).toBe(true);
    expect(first.wordCount).toBe(5);
    const second = await loadDictionaryPronunciations({ fetchFn: okFetch });
    expect(second).toBe(first);
    expect(fetches).toBe(1); // shared cached promise

    resetDictionaryCache();
    const missingFetch = (async () => ({
      ok: false,
      status: 404,
      text: async () => "",
    })) as unknown as typeof fetch;
    const missing = await loadDictionaryPronunciations({ fetchFn: missingFetch });
    expect(missing).toEqual({ dictionary: null, loaded: false, wordCount: 0 });
    // Failure is not cached: the next call can succeed.
    const retried = await loadDictionaryPronunciations({ fetchFn: okFetch });
    expect(retried.loaded).toBe(true);

    resetDictionaryCache();
    const spaFetch = (async () => ({
      ok: true,
      status: 200,
      text: async () => "<!doctype html><html><body>app</body></html>",
    })) as unknown as typeof fetch;
    const spa = await loadDictionaryPronunciations({ fetchFn: spaFetch });
    expect(spa.loaded).toBe(false);
    expect(spa.dictionary).toBeNull();
    resetDictionaryCache();
  });

  it("the real bundled cmudict asset parses dictionary-wide", () => {
    const text = readFileSync(
      new URL("../android/app/src/main/assets/cmudict.tsv", import.meta.url),
      "utf8",
    );
    const dictionary = parseDictionaryTsv(text);
    // 126,052 raw entries; edge-apostrophe normalization ('bout ->
    // bout) merges variants exactly as the native parser does.
    expect(dictionary.size).toBe(125_259);
    expect(dictionary.get("night")).toBe("N AY1 T");
    expect(dictionary.get("read")).toEqual(["R EH1 D", "R IY1 D"]);
    const result = findInternalRhymes(
      ["back in the night chasing the light ready to fight"],
      dictionaryPronunciationProvider(dictionary),
    );
    expect(result.knownTokenCount).toBe(result.totalTokenCount);
    expect(result.unknownWords).toEqual([]);
    const words = result.families.flatMap((family) =>
      family.members.map((member) => member.word),
    );
    expect(words).toEqual(expect.arrayContaining(["night", "light", "fight"]));
  });
});
