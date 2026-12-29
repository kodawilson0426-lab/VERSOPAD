// Unit + benchmark tests for dictionary meaning search
// (src/wordlab/meaningSearch.ts, wave 9 lane 3): reverse lookup
// over the starter lexicon by gloss keywords. Starter-lexicon
// expectations use glosses as shipped; ranking fixtures are small
// hand-authored entries; the latency benchmark uses a deterministic
// synthetic gloss generator. No external dictionary content.
import { describe, expect, it } from "vitest";
import {
  STARTER_LEXICON,
  STARTER_LEXICON_VERSION,
  type StarterLexiconEntry,
  type StarterSense,
} from "../src/wordlab/starterLexicon";
import {
  MAX_MEANING_QUERY_TERMS,
  buildMeaningSearchIndex,
  meaningProvenanceLabel,
  parseMeaningQuery,
  searchMeaning,
  stemMeaningToken,
  tokenizeMeaningText,
} from "../src/wordlab/meaningSearch";

const PROVENANCE = STARTER_LEXICON[0].provenance;

function sense(gloss: string, overrides: Partial<StarterSense> = {}): StarterSense {
  return {
    gloss,
    register: "neutral",
    era: "established",
    region: "general",
    confidence: 0.95,
    provenance: PROVENANCE,
    ...overrides,
  };
}

function entry(
  headword: string,
  gloss: string,
  overrides: Partial<StarterLexiconEntry> = {},
  senseOverrides: Partial<StarterSense> = {},
): StarterLexiconEntry {
  const senses = overrides.senses ?? [sense(gloss, senseOverrides)];
  return {
    id: `test:${headword}`,
    headword,
    variants: [],
    pos: "noun",
    category: "expressive",
    senses,
    confidence: Math.min(...senses.map((s) => s.confidence)),
    provenance: PROVENANCE,
    ...overrides,
  };
}

describe("tokenization, stemming, query parsing", () => {
  it("drops stopwords/punctuation, splits hyphens, folds possessives", () => {
    expect(tokenizeMeaningText("The writer's heart-break, without feeling!")).toEqual([
      "writer",
      "heart",
      "break",
      "without",
      "feeling",
    ]);
    expect(tokenizeMeaningText("a an the of to")).toEqual([]);
  });

  it("stems inflections to a shared form without inventing letters", () => {
    const cases: [string, string][] = [
      ["mourning", "mourn"],
      ["mourned", "mourn"],
      ["sadness", "sad"],
      ["feelings", "feel"],
      ["feeling", "feel"],
      ["making", "make"],
      ["hoping", "hope"],
      ["hopping", "hop"],
      ["grieving", "grieve"],
      ["loved", "love"],
      ["stories", "story"],
      ["carried", "carry"],
      ["losses", "loss"],
      ["watches", "watch"],
      ["words", "word"],
      ["slowly", "slow"],
      ["lonely", "lone"],
      ["loneliness", "lone"],
      ["happiness", "happy"],
      ["hopeful", "hope"],
      ["hopeless", "hope"],
      ["dangerous", "danger"],
      ["excitement", "excite"],
      ["lingering", "linger"],
      ["developing", "develop"],
      ["suffering", "suffer"],
      ["chaos", "chaos"],
      ["judgment", "judgment"],
      ["sad", "sad"],
    ];
    for (const [token, stem] of cases) {
      expect(stemMeaningToken(token), token).toBe(stem);
    }
  });

  it("dedupes query terms by stem and caps distinct terms honestly", () => {
    expect(parseMeaningQuery("mourn mourning MOURNED").terms).toEqual([
      { term: "mourn", stem: "mourn" },
    ]);
    const many = Array.from({ length: 20 }, (_, i) => `term${"abcdefghijklmnopqrst"[i]}x`);
    const parsed = parseMeaningQuery(many.join(" "));
    expect(parsed.terms).toHaveLength(MAX_MEANING_QUERY_TERMS);
    expect(parsed.truncated).toBe(true);
    expect(parseMeaningQuery("sadness").truncated).toBe(false);
  });
});

describe("starter lexicon reverse lookup", () => {
  it("finds the word for a meaning, phrase match first, provenance shown", () => {
    const result = searchMeaning("deep sorrow after a loss");
    expect(result.terms).toEqual(["deep", "sorrow", "after", "loss"]);
    const top = result.hits[0];
    expect(top.headword).toBe("grief");
    expect(top.matchedTermCount).toBe(4);
    expect(top.reasons.join(" ")).toContain("exact phrase in gloss");
    expect(top.gloss).toContain("deep sorrow after a loss");
    // Provenance is on the hit, not buried in the entry payload.
    expect(top.provenance).toBe(top.sense.provenance);
    expect(top.provenance.attestation).toBe("single-source");
    expect(top.provenance.licenseLane).toBe("original");
    expect(top.provenanceLabel).toContain("single-source");
    expect(top.provenanceLabel).toContain(top.provenance.source);
    expect(top.provenanceLabel).toContain(top.provenance.reviewDue);
    expect(meaningProvenanceLabel(top.provenance)).toBe(top.provenanceLabel);
    // Breakdown is transparent and sums to the score.
    const sum =
      top.breakdown.coverage +
      top.breakdown.termRelevance +
      top.breakdown.phrase +
      top.breakdown.confidence;
    expect(sum).toBeCloseTo(top.score, 10);
  });

  it("resolves meaning phrases across categories", () => {
    expect(searchMeaning("quiet lingering sadness").hits[0].headword).toBe(
      "melancholy",
    );
    expect(searchMeaning("without feeling").hits[0].headword).toBe("numb");
    expect(searchMeaning("heavy fear of something coming").hits[0].headword).toBe(
      "dread",
    );
    // Stem match: "mourn" reaches the gloss word "mourning".
    const elegy = searchMeaning("mourn someone lost");
    expect(elegy.hits[0].headword).toBe("elegy");
    expect(elegy.hits[0].matchedTermCount).toBe(3);
    expect(
      elegy.hits[0].termMatches.find((m) => m.term === "mourn"),
    ).toMatchObject({ matchedToken: "mourning", kind: "stem" });
  });

  it("single keyword returns every gloss containing it, deterministically", () => {
    const a = searchMeaning("sadness");
    const b = searchMeaning("sadness");
    expect(a.hits.map((h) => h.headword)).toContain("melancholy");
    expect(a.hits.map((h) => h.headword)).toContain("sorrow");
    expect(a.hits.map((h) => [h.headword, h.score])).toEqual(
      b.hits.map((h) => [h.headword, h.score]),
    );
    expect(a.candidateCount).toBeGreaterThanOrEqual(a.hits.length);
  });

  it("does not index headwords: 'grief' finds glosses mentioning grief", () => {
    const result = searchMeaning("grief");
    expect(result.hits.map((h) => h.headword)).not.toContain("grief");
    expect(result.hits.map((h) => h.headword)).toContain("villanelle");
  });

  it("empty, stopword-only, and unknown queries are honestly empty", () => {
    expect(searchMeaning("").hits).toEqual([]);
    const stopwords = searchMeaning("the and of to");
    expect(stopwords.terms).toEqual([]);
    expect(stopwords.hits).toEqual([]);
    expect(searchMeaning("zzqqx").hits).toEqual([]);
  });

  it("honors limit and minScore", () => {
    const limited = searchMeaning("sadness", { limit: 1 });
    expect(limited.hits).toHaveLength(1);
    expect(limited.candidateCount).toBeGreaterThan(1);
    expect(searchMeaning("sadness", { minScore: 0.99 }).hits).toEqual([]);
  });

  it("reports honest index stats for the shipped lexicon", () => {
    const index = buildMeaningSearchIndex();
    expect(index.stats.entryCount).toBe(STARTER_LEXICON.length);
    expect(index.stats.senseCount).toBeGreaterThanOrEqual(index.stats.entryCount);
    expect(index.stats.vocabularySize).toBeGreaterThan(500);
    expect(index.stats.postingCount).toBeGreaterThan(index.stats.senseCount);
    expect(index.stats.datasetVersion).toBe(STARTER_LEXICON_VERSION);
  });
});

describe("ranking", () => {
  it("full coverage outranks a rare-term partial; IDF orders partials", () => {
    const fillers = ["alpha", "bravo", "charlie", "delta", "echo", "foxtrot", "golf", "hotel"]
      .map((w) => entry(`filler-${w}`, `sadness ${w}`));
    const index = buildMeaningSearchIndex([
      entry("fullmatch", "quiet sadness after loss"),
      entry("partialrare", "loss kingdom"),
      entry("partialcommon", "sadness winter"),
      ...fillers,
    ]);
    const result = index.search("sadness loss");
    expect(result.hits[0].headword).toBe("fullmatch");
    expect(result.hits[0].matchedTermCount).toBe(2);
    const order = result.hits.map((h) => h.headword);
    expect(order.indexOf("partialrare")).toBeLessThan(
      order.indexOf("partialcommon"),
    );
    expect(result.candidateCount).toBe(11);
    const all = index.search("sadness loss", { matchMode: "all" });
    expect(all.hits.map((h) => h.headword)).toEqual(["fullmatch"]);
  });

  it("exact phrase beats the same terms scattered", () => {
    const index = buildMeaningSearchIndex([
      entry("scattered", "sorrow runs deep tonight"),
      entry("phrased", "deep sorrow fills the room"),
    ]);
    const result = index.search("deep sorrow");
    expect(result.hits[0].headword).toBe("phrased");
    expect(result.hits[0].breakdown.phrase).toBe(0.1);
    expect(result.hits[1].breakdown.phrase).toBe(0);
  });

  it("exact token beats stem match; kinds and quality are labeled", () => {
    const index = buildMeaningSearchIndex([
      entry("stemword", "a mourning ritual"),
      entry("exactword", "a mourn ritual"),
    ]);
    const result = index.search("mourn");
    expect(result.hits[0].headword).toBe("exactword");
    expect(result.hits[0].termMatches[0]).toMatchObject({
      kind: "exact",
      quality: 1,
    });
    expect(result.hits[1].termMatches[0]).toMatchObject({
      kind: "stem",
      matchedToken: "mourning",
      quality: 0.85,
    });
    expect(result.hits[1].reasons.join(" ")).toContain("stem match");
  });

  it("prefix matching works both directions and never for short stems", () => {
    const starter = searchMeaning("obsess");
    const villanelle = starter.hits.find((h) => h.headword === "villanelle");
    expect(villanelle).toBeDefined();
    expect(villanelle!.termMatches[0]).toMatchObject({
      kind: "prefix",
      matchedToken: "obsession",
    });

    const index = buildMeaningSearchIndex([
      entry("heartword", "heart stone"),
      entry("saddleword", "saddle leather"),
    ]);
    const reverse = index.search("heartbreak");
    expect(reverse.hits[0].headword).toBe("heartword");
    expect(reverse.hits[0].termMatches[0].kind).toBe("prefix");
    // "sad" is too short to prefix-match "saddle".
    expect(index.search("sad").hits).toEqual([]);
  });

  it("examples are excluded by default and labeled when opted in", () => {
    expect(
      searchMeaning("million").hits.map((h) => h.headword),
    ).not.toContain("hyperbole");
    const withExamples = searchMeaning("million", { includeExamples: true });
    const hyperbole = withExamples.hits.find((h) => h.headword === "hyperbole");
    expect(hyperbole).toBeDefined();
    expect(hyperbole!.termMatches[0].kind).toBe("example");
    expect(hyperbole!.termMatches[0].quality).toBeLessThan(1);
    expect(hyperbole!.reasons.join(" ")).toContain("example match");
  });

  it("confidence is only a disclosed tiebreak", () => {
    const index = buildMeaningSearchIndex([
      entry("alpha", "quiet sadness", {}, { confidence: 0.8 }),
      entry("beta", "quiet sadness", {}, { confidence: 0.95 }),
    ]);
    const result = index.search("sadness");
    expect(result.hits[0].headword).toBe("beta");
    expect(result.hits[0].breakdown.confidence).toBeGreaterThan(
      result.hits[1].breakdown.confidence,
    );
    expect(result.hits[0].breakdown.coverage).toBe(
      result.hits[1].breakdown.coverage,
    );
  });

  it("register/category/era/region cannot change order without filters", () => {
    const make = (swap: boolean) =>
      buildMeaningSearchIndex([
        entry(
          "alpha",
          "quiet sadness",
          { category: swap ? "slang" : "writing-craft" },
          {
            register: swap ? "slang" : "literary",
            era: swap ? "emerging" : "established",
            region: swap ? "online" : "general",
          },
        ),
        entry(
          "beta",
          "quiet sadness",
          { category: swap ? "writing-craft" : "slang" },
          {
            register: swap ? "literary" : "slang",
            era: swap ? "established" : "emerging",
            region: swap ? "general" : "online",
          },
        ),
      ]);
    const one = make(false).search("sadness");
    const two = make(true).search("sadness");
    expect(one.hits.map((h) => h.headword)).toEqual(["alpha", "beta"]);
    expect(two.hits.map((h) => h.headword)).toEqual(
      one.hits.map((h) => h.headword),
    );
  });

  it("top-k selection matches full-sort order under heavy ties", () => {
    const letters = "abcdefghjklmnpqrtvwxz";
    const entries: StarterLexiconEntry[] = [];
    for (const a of letters) {
      for (const b of letters) {
        entries.push(entry(`word${a}${b}`, "quiet sadness"));
      }
    }
    const index = buildMeaningSearchIndex(entries);
    const top5 = index.search("sadness", { limit: 5 });
    const all = index.search("sadness", { limit: 1000 });
    expect(top5.candidateCount).toBe(entries.length);
    expect(all.hits).toHaveLength(entries.length);
    expect(top5.hits.map((h) => h.headword)).toEqual(
      all.hits.slice(0, 5).map((h) => h.headword),
    );
    expect(index.search("sadness", { limit: 0 }).hits).toEqual([]);
    expect(index.search("sadness", { limit: 0 }).candidateCount).toBe(
      entries.length,
    );
  });

  it("multi-sense entries return once, with the best sense shown", () => {
    const multi = entry("multiword", "unused", {
      senses: [
        sense("a river bank in spring"),
        sense("deep sorrow after loss"),
        sense("sorrow alone"),
      ],
    });
    const index = buildMeaningSearchIndex([multi]);
    const result = index.search("deep sorrow loss");
    expect(result.hits).toHaveLength(1);
    expect(result.candidateCount).toBe(1);
    expect(result.hits[0].gloss).toBe("deep sorrow after loss");
    expect(result.hits[0].matchedTermCount).toBe(3);
  });
});

describe("filters", () => {
  it("category/register/pos filters narrow without hiding by default", () => {
    const craft = searchMeaning("mourn someone lost", {
      categories: ["writing-craft"],
    });
    expect(craft.hits[0].headword).toBe("elegy");
    const expressive = searchMeaning("mourn someone lost", {
      categories: ["expressive"],
    });
    expect(expressive.hits.map((h) => h.headword)).not.toContain("elegy");
    const literary = searchMeaning("mourn someone lost", {
      registers: ["literary"],
    });
    expect(literary.hits.map((h) => h.headword)).toContain("elegy");
    const slang = searchMeaning("mourn someone lost", { registers: ["slang"] });
    expect(slang.hits.map((h) => h.headword)).not.toContain("elegy");
    const adjective = searchMeaning("without feeling", { pos: ["adjective"] });
    expect(adjective.hits[0].headword).toBe("numb");
    const noun = searchMeaning("without feeling", { pos: ["noun"] });
    expect(noun.hits.map((h) => h.headword)).not.toContain("numb");
  });

  it("era/region filters apply per sense", () => {
    const index = buildMeaningSearchIndex([
      entry("oldword", "quiet sadness", {}, { era: "dated", region: "uk" }),
      entry("newword", "quiet sadness", {}, { era: "emerging", region: "online" }),
    ]);
    expect(
      index.search("sadness", { eras: ["emerging"] }).hits.map((h) => h.headword),
    ).toEqual(["newword"]);
    expect(
      index.search("sadness", { regions: ["uk"] }).hits.map((h) => h.headword),
    ).toEqual(["oldword"]);
    expect(index.search("sadness").hits).toHaveLength(2);
  });

  it("prefix expansion cap is reported, never silent", () => {
    const letters = "bcdefghjklmnpqrtvwxz";
    const entries: StarterLexiconEntry[] = [];
    for (const a of letters) {
      for (const b of letters) {
        entries.push(entry(`w${a}${b}`, `aaaa${a}${b} token`));
      }
    }
    const index = buildMeaningSearchIndex(entries);
    const result = index.search("aaaa");
    expect(result.truncated).toBe(true);
    expect(result.hits.length).toBeGreaterThan(0);
    expect(result.hits.length).toBeLessThanOrEqual(30);
  });
});

// ---------------------------------------------------------------------------
// Benchmark: starter lexicon + 30k synthetic gloss entries, p95 < 50 ms
// ---------------------------------------------------------------------------

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Letter-only synthetic token (the tokenizer drops digits). */
function syntheticToken(i: number): string {
  let n = i;
  let suffix = "";
  do {
    suffix = "abcdefghjklmnpqrtvwxz"[n % 21] + suffix;
    n = Math.floor(n / 21);
  } while (n > 0);
  return `tok${suffix.padStart(3, "a")}`;
}

describe("benchmark: meaning search latency", () => {
  it(
    "starter lexicon keystroke queries p95 < 50 ms",
    () => {
      const queries = [
        "sadness",
        "deep sorrow after a loss",
        "without feeling",
        "mourn someone lost",
        "fear",
        "obsess",
        "quiet",
        "zzqqx",
      ];
      for (const q of queries) searchMeaning(q); // warm-up + lazy index
      const timings: number[] = [];
      for (let round = 0; round < 25; round++) {
        for (const q of queries) {
          const start = performance.now();
          searchMeaning(q);
          timings.push(performance.now() - start);
        }
      }
      const sorted = timings.sort((a, b) => a - b);
      const p95 = sorted[Math.floor(0.95 * sorted.length)];
      // eslint-disable-next-line no-console
      console.info(
        `[meaning-search benchmark] starter entries=${STARTER_LEXICON.length} ` +
          `queries=${timings.length} p95=${p95.toFixed(3)}ms ` +
          `max=${sorted[sorted.length - 1].toFixed(3)}ms`,
      );
      expect(p95).toBeLessThan(50);
    },
    30_000,
  );

  it(
    "30k synthetic gloss entries p95 < 50 ms",
    () => {
      const rand = mulberry32(0x5eed);
      const vocabSize = 400;
      const entries: StarterLexiconEntry[] = [];
      for (let i = 0; i < 30_000; i++) {
        const glossTokens = Array.from({ length: 12 }, () =>
          syntheticToken(Math.floor(rand() * vocabSize)),
        );
        entries.push(entry(syntheticToken(i + vocabSize), glossTokens.join(" ")));
      }
      const buildStart = performance.now();
      const index = buildMeaningSearchIndex(entries, {
        datasetVersion: "synthetic-30k",
      });
      const buildMs = performance.now() - buildStart;
      expect(index.stats.entryCount).toBe(30_000);

      const queries: { label: string; run: () => unknown }[] = [
        { label: "single", run: () => index.search(syntheticToken(7)) },
        {
          label: "three-term",
          run: () =>
            index.search(
              `${syntheticToken(7)} ${syntheticToken(42)} ${syntheticToken(199)}`,
            ),
        },
        {
          label: "three-term-all",
          run: () =>
            index.search(
              `${syntheticToken(7)} ${syntheticToken(42)} ${syntheticToken(199)}`,
              { matchMode: "all" },
            ),
        },
        // Worst-case prefix: every synthetic stem shares "tok".
        { label: "prefix-flood", run: () => index.search("toka") },
        { label: "unknown", run: () => index.search("zzqqx") },
        {
          label: "filtered",
          run: () =>
            index.search(syntheticToken(7), { categories: ["expressive"] }),
        },
      ];
      // Correctness spot-check at scale before timing.
      expect(index.search(syntheticToken(7)).hits.length).toBeGreaterThan(0);
      expect(index.search("toka").truncated).toBe(true);

      for (let round = 0; round < 3; round++) {
        for (const q of queries) q.run(); // warm-up (JIT + caches)
      }
      const timings: { label: string; ms: number }[] = [];
      for (let round = 0; round < 20; round++) {
        for (const q of queries) {
          const start = performance.now();
          q.run();
          timings.push({ label: q.label, ms: performance.now() - start });
        }
      }
      const sorted = timings.map((t) => t.ms).sort((a, b) => a - b);
      const p50 = sorted[Math.floor(0.5 * sorted.length)];
      const p95 = sorted[Math.floor(0.95 * sorted.length)];
      const max = sorted[sorted.length - 1];
      const byLabel = new Map<string, number>();
      for (const t of timings) {
        byLabel.set(t.label, Math.max(byLabel.get(t.label) ?? 0, t.ms));
      }
      // eslint-disable-next-line no-console
      console.info(
        `[meaning-search benchmark] entries=30000 build=${buildMs.toFixed(1)}ms ` +
          `queries=${timings.length} p50=${p50.toFixed(2)}ms p95=${p95.toFixed(2)}ms ` +
          `max=${max.toFixed(2)}ms worst-by-mode=` +
          [...byLabel.entries()]
            .map(([label, ms]) => `${label}:${ms.toFixed(2)}ms`)
            .join(" "),
      );
      expect(p95).toBeLessThan(50);
    },
    60_000,
  );
});
