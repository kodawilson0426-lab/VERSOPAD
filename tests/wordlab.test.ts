// Unit tests for stream S1 WordLab/flow (M2): src/wordlab/** pure logic.
// FlowView is presentation over buildFlowModel and is not rendered here
// (no DOM in this suite, matching existing test conventions).
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LineAnalysis, TextAnalysis } from "../src/contract";
import {
  buildFlowModel,
  buildLexiconIndex,
  findAlliterations,
  groupByOnset,
  harvestVocabulary,
  isThesaurusMode,
  lexiconHas,
  lexiconPos,
  lexiconWords,
  loadWordNetLexicon,
  lookupRelation,
  lookupThesaurusMode,
  resetWordNetCache,
  thesaurusSummary,
  normalizeWord,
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
