// Unit + benchmark tests for M11 dictionary quick-search
// (src/wordlab/dictionarySearch.ts, B5a). All fixtures are original:
// a small hand-authored word list with hand-written ARPABET
// pronunciations, and a deterministic synthetic generator for the
// 150k-entry latency benchmark. No dictionary dataset content.
import { describe, expect, it } from "vitest";
import { parsePronunciation } from "../src/wordlab/phonetics";
import {
  DictionarySearchSession,
  buildDictionarySearchIndex,
  createDictionaryUserState,
  dictionaryRecents,
  entriesFromPronunciations,
  isDictionaryFavorite,
  lookedUpInDocument,
  orthographicSoundKey,
  parseDictionaryUserState,
  pronunciationKey,
  pronunciationSoundKey,
  recordDictionaryLookup,
  rhymeTailKey,
  serializeDictionaryUserState,
  setDictionaryFavorite,
  toggleDictionaryFavorite,
  type DictionaryEntryInput,
} from "../src/wordlab/dictionarySearch";

const FIXTURE: DictionaryEntryInput[] = [
  { headword: "receive", pronunciations: "R IH0 S IY1 V", frequencyRank: 40 },
  { headword: "recipe", pronunciations: "R EH1 S AH0 P IY0", frequencyRank: 900 },
  { headword: "night", pronunciations: "N AY1 T", frequencyRank: 60 },
  { headword: "light", pronunciations: "L AY1 T", frequencyRank: 55 },
  { headword: "flight", pronunciations: "F L AY1 T", frequencyRank: 700 },
  { headword: "nice", pronunciations: "N AY1 S", frequencyRank: 200 },
  { headword: "phone", pronunciations: "F OW1 N", frequencyRank: 80 },
  { headword: "queen", pronunciations: "K W IY1 N", frequencyRank: 500 },
  { headword: "city", pronunciations: "S IH1 T IY0", frequencyRank: 90 },
  { headword: "cat", pronunciations: "K AE1 T", frequencyRank: 300 },
  { headword: "act", pronunciations: "AE1 K T", frequencyRank: 350 },
  { headword: "cap", pronunciations: "K AE1 P", frequencyRank: 400 },
  { headword: "bat", pronunciations: "B AE1 T", frequencyRank: 450 },
  { headword: "pat", pronunciations: "P AE1 T", frequencyRank: 460 },
  { headword: "there", pronunciations: "DH EH1 R", frequencyRank: 20 },
  { headword: "their", pronunciations: "DH EH1 R", frequencyRank: 25 },
  {
    headword: "read",
    pronunciations: ["R EH1 D", "R IY1 D"],
    frequencyRank: 70,
  },
  { headword: "bed", pronunciations: "B EH1 D", frequencyRank: 320 },
  { headword: "bead", pronunciations: "B IY1 D", frequencyRank: 800 },
  {
    headword: "colour",
    variants: ["color"],
    pronunciations: "K AH1 L ER0",
    frequencyRank: 600,
    varietyTags: ["en-gb"],
  },
  {
    headword: "colorful",
    pronunciations: "K AH1 L ER0 F AH0 L",
    frequencyRank: 600,
    varietyTags: ["en-us"],
  },
  { headword: "zqxwv" }, // spelling-only: no supplied pronunciation
];

function fixtureIndex() {
  return buildDictionarySearchIndex(FIXTURE, { datasetVersion: "fixture-1" });
}

describe("buildDictionarySearchIndex", () => {
  it("indexes entries, variants, pronunciations; reports honest stats", () => {
    const index = fixtureIndex();
    expect(index.stats.entryCount).toBe(FIXTURE.length);
    expect(index.stats.formCount).toBe(FIXTURE.length + 1); // + "color"
    expect(index.stats.spellingOnlyCount).toBe(1);
    expect(index.stats.datasetVersion).toBe("fixture-1");
    expect(index.stats.trieNodeCount).toBeGreaterThan(FIXTURE.length);
    expect(index.lookup("COLOR")?.headword).toBe("colour");
    expect(index.has("night")).toBe(true);
    expect(index.has("notaword")).toBe(false);
    expect(index.lookup("notaword")).toBeUndefined();
  });

  it("merges duplicate ids, skips invalid headwords, drops invalid pronunciations", () => {
    const index = buildDictionarySearchIndex([
      { headword: "bank", pronunciations: "B AE1 NG K", registerTags: ["noun"] },
      {
        headword: "bank",
        pronunciations: ["B AE1 NG K", "NOT A PRONUNCIATION1"],
        variants: ["banks"],
        registerTags: ["verb"],
      },
      { headword: "  " },
      { word: "lexicon-shaped", pronunciations: "L EH1 K S IH0 K AA2 N" },
    ]);
    expect(index.stats.entryCount).toBe(2);
    expect(index.stats.skippedCount).toBe(1);
    const bank = index.lookup("banks");
    expect(bank?.headword).toBe("bank");
    expect(bank?.pronunciations).toEqual(["B AE1 NG K"]);
    expect(bank?.registerTags).toEqual(["noun", "verb"]);
  });

  it("adapts the cmudict pronunciation-map shape", () => {
    const entries = entriesFromPronunciations(
      new Map<string, string | string[]>([
        ["night", "N AY1 T"],
        ["read", ["R EH1 D", "R IY1 D"]],
      ]),
      new Map([["night", 12]]),
    );
    const index = buildDictionarySearchIndex(entries);
    expect(index.lookup("read")?.pronunciations).toHaveLength(2);
    expect(index.lookup("night")?.frequencyRank).toBe(12);
  });
});

describe("prefix search (trie)", () => {
  it("exact first, then prefix by quality/frequency, variants match", () => {
    const index = fixtureIndex();
    const result = index.search("col", { mode: "prefix" });
    expect(result.hits.map((h) => h.headword)).toContain("colour");
    expect(result.hits.map((h) => h.headword)).toContain("colorful");
    const exact = index.search("color", { mode: "prefix" });
    expect(exact.hits[0].headword).toBe("colour");
    expect(exact.hits[0].matchKind).toBe("exact");
    expect(exact.hits[0].matchedForm).toBe("color");
  });

  it("honors limit and returns empty for an unknown prefix", () => {
    const index = fixtureIndex();
    expect(index.search("c", { mode: "prefix", limit: 2 }).hits).toHaveLength(2);
    expect(index.search("zzz", { mode: "prefix" }).hits).toEqual([]);
  });
});

describe("fuzzy search (bounded edit distance)", () => {
  it('"recieve" finds receive at distance 1 via transposition', () => {
    const index = fixtureIndex();
    const result = index.search("recieve", { mode: "fuzzy" });
    expect(result.hits[0].headword).toBe("receive");
    expect(result.hits[0].editDistance).toBe(1);
    expect(result.hits[0].reasons.join(" ")).toContain("transposed");
  });

  it("finds deletions/substitutions and respects the bound", () => {
    const index = fixtureIndex();
    expect(
      index.search("nght", { mode: "fuzzy" }).hits.map((h) => h.headword),
    ).toContain("night");
    expect(
      index.search("recieve", { mode: "fuzzy", maxEditDistance: 0 }).hits,
    ).toEqual([]);
    // distance-2 misspelling needs the wider bound
    const narrow = index.search("reseeve", {
      mode: "fuzzy",
      maxEditDistance: 1,
    });
    expect(narrow.hits.map((h) => h.headword)).not.toContain("receive");
    const wide = index.search("reseeve", { mode: "fuzzy", maxEditDistance: 3 });
    expect(wide.hits.map((h) => h.headword)).toContain("receive");
  });

  it("includes the exact word first in fuzzy mode", () => {
    const index = fixtureIndex();
    const result = index.search("night", { mode: "fuzzy" });
    expect(result.hits[0].headword).toBe("night");
    expect(result.hits[0].matchKind).toBe("exact");
    expect(result.hits[0].editDistance).toBe(0);
  });
});

describe("phonetic / sound-alike search", () => {
  it("orthographic sound key folds typed-how-it-sounds spellings", () => {
    expect(orthographicSoundKey("nite")).toBe(orthographicSoundKey("night"));
    expect(orthographicSoundKey("fone")).toBe(orthographicSoundKey("phone"));
    expect(orthographicSoundKey("kween")).toBe(orthographicSoundKey("queen"));
    expect(orthographicSoundKey("sity")).toBe(orthographicSoundKey("city"));
    expect(orthographicSoundKey("beat")).not.toBe(orthographicSoundKey("bet"));
    expect(orthographicSoundKey("")).toBe("");
  });

  it("typed approximations reach the headword, labeled spelling-based", () => {
    const index = fixtureIndex();
    for (const [typed, headword] of [
      ["nite", "night"],
      ["fone", "phone"],
      ["kween", "queen"],
    ] as const) {
      const result = index.search(typed, { mode: "phonetic" });
      const hit = result.hits.find((h) => h.headword === headword);
      expect(hit, typed).toBeDefined();
      expect(hit!.reasons.join(" ")).toContain("spelling");
    }
  });

  it("known word finds identical and voicing-pair sound-alikes", () => {
    const index = fixtureIndex();
    const homophones = index.search("there", { mode: "phonetic" });
    expect(homophones.hits.map((h) => h.headword)).toContain("their");
    expect(
      homophones.hits.find((h) => h.headword === "their")!.reasons,
    ).toContain("sounds identical");
    const voiced = index.search("bat", { mode: "phonetic", includeSelf: false });
    expect(voiced.hits.map((h) => h.headword)).toContain("pat");
    expect(voiced.hits.map((h) => h.headword)).not.toContain("bat");
  });

  it("pronunciation keys collapse voicing, reject invalid input", () => {
    expect(pronunciationSoundKey("P AE1 T")).toBe(
      pronunciationSoundKey("B AE1 D"),
    );
    expect(pronunciationKey("P AE1 T")).not.toBe(pronunciationKey("B AE1 T"));
    expect(pronunciationSoundKey("XX YY")).toBeNull();
    expect(pronunciationSoundKey("K AE3 T")).toBeNull();
    expect(pronunciationSoundKey("K T")).toBeNull(); // no vowel
  });
});

describe("rhyme-tail search", () => {
  it("tail key matches phonetics.ts tail semantics", () => {
    for (const pron of ["N AY1 T", "R IH0 S IY1 V", "K AH1 L ER0", "AH0 B AH1 V"]) {
      expect(rhymeTailKey(pron)).toBe(parsePronunciation(pron)!.tail);
    }
    expect(rhymeTailKey("bogus")).toBeNull();
  });

  it("perfect rhymes first, identical word excluded by default", () => {
    const index = fixtureIndex();
    const result = index.search("night", { mode: "rhyme" });
    const words = result.hits.map((h) => h.headword);
    expect(words).toContain("light");
    expect(words).toContain("flight");
    expect(words).not.toContain("night");
    expect(result.hits[0].rhymeKind).toBe("perfect");
    const withSelf = index.search("night", { mode: "rhyme", includeSelf: true });
    expect(withSelf.hits.map((h) => h.headword)).toContain("night");
  });

  it("strictness gates slant and assonance like the native dial", () => {
    const index = fixtureIndex();
    const strict = index.search("cat", { mode: "rhyme", strictness: 0.9 });
    expect(strict.hits.map((h) => h.headword)).not.toContain("act"); // slant
    expect(strict.hits.map((h) => h.headword)).not.toContain("cap"); // assonance
    const mid = index.search("cat", { mode: "rhyme", strictness: 0.7 });
    expect(mid.hits.find((h) => h.headword === "act")?.rhymeKind).toBe("slant");
    expect(mid.hits.map((h) => h.headword)).not.toContain("cap");
    const loose = index.search("cat", { mode: "rhyme", strictness: 0.3 });
    expect(loose.hits.find((h) => h.headword === "cap")?.rhymeKind).toBe(
      "assonance",
    );
    // Kind bands dominate: perfect (bat/pat) above slant (act) above
    // assonance (cap) regardless of frequency.
    const kinds = loose.hits.map((h) => h.rhymeKind);
    expect(kinds.indexOf("perfect")).toBeLessThan(kinds.indexOf("slant"));
    expect(kinds.indexOf("slant")).toBeLessThan(kinds.indexOf("assonance"));
  });

  it("heteronyms rhyme by either pronunciation; raw ARPABET queries work", () => {
    const index = fixtureIndex();
    const read = index.search("read", { mode: "rhyme" });
    expect(read.hits.map((h) => h.headword)).toContain("bed");
    expect(read.hits.map((h) => h.headword)).toContain("bead");
    const raw = index.search("N AY1 T", { mode: "rhyme" });
    expect(raw.hits.map((h) => h.headword)).toContain("light");
  });

  it("unknown word is honestly empty, spelling-only entries never rhyme", () => {
    const index = fixtureIndex();
    expect(index.search("qqqq", { mode: "rhyme" }).hits).toEqual([]);
    expect(index.search("zqxwv", { mode: "rhyme" }).hits).toEqual([]);
  });
});

describe("auto mode + browse", () => {
  it("merges exact/prefix, fuzzy, and phonetic with tier order", () => {
    const index = fixtureIndex();
    const typo = index.search("recieve");
    expect(typo.hits[0].headword).toBe("receive");
    const typed = index.search("nite");
    const night = typed.hits.find((h) => h.headword === "night");
    expect(night).toBeDefined();
    expect(night!.reasons.join(" ")).toContain("sounds alike");
    const exact = index.search("night");
    expect(exact.hits[0].headword).toBe("night");
    expect(exact.hits[0].matchKind).toBe("exact");
  });

  it("empty query browses favorites, then recents, then frequent", () => {
    const index = fixtureIndex();
    let state = createDictionaryUserState();
    state = recordDictionaryLookup(state, "queen", { now: 1000 });
    state = setDictionaryFavorite(state, "flight", true);
    const result = index.search("", { userState: state });
    expect(result.hits[0].headword).toBe("flight");
    expect(result.hits[1].headword).toBe("queen");
    expect(result.hits[0].matchKind).toBe("browse");
    expect(index.search("", { mode: "rhyme" }).hits).toEqual([]);
  });
});

describe("neutral ranking", () => {
  it("register/variety tags cannot change order without a profile", () => {
    const make = (aTags: string[], bTags: string[]) =>
      buildDictionarySearchIndex([
        { headword: "alpha", frequencyRank: 100, varietyTags: aTags, registerTags: aTags },
        { headword: "alpine", frequencyRank: 100, varietyTags: bTags, registerTags: bTags },
      ]);
    const one = make(["en-gb", "formal"], ["en-us", "slang"]).search("alp", {
      mode: "prefix",
    });
    const two = make(["en-us", "slang"], ["en-gb", "formal"]).search("alp", {
      mode: "prefix",
    });
    expect(one.hits.map((h) => h.headword)).toEqual(
      two.hits.map((h) => h.headword),
    );
    expect(one.hits[0].breakdown.profile).toBe(0);
  });

  it("a caller profile boosts matches without hiding non-matches", () => {
    const index = fixtureIndex();
    const result = index.search("col", {
      mode: "prefix",
      preferredVarietyTags: ["en-us"],
    });
    expect(result.hits[0].headword).toBe("colorful");
    expect(result.hits.map((h) => h.headword)).toContain("colour");
    expect(result.hits[0].reasons).toContain("matches your profile");
  });

  it("favorites/recents/document boost within a tier, never above exact", () => {
    const index = fixtureIndex();
    let state = createDictionaryUserState();
    state = setDictionaryFavorite(state, "flight", true);
    state = recordDictionaryLookup(state, "flight", {
      documentId: "doc-1",
      now: 5,
    });
    const prefix = index.search("fl", { mode: "prefix", userState: state });
    expect(prefix.hits[0].headword).toBe("flight");
    expect(prefix.hits[0].isFavorite).toBe(true);
    expect(prefix.hits[0].isRecent).toBe(true);
    expect(prefix.hits[0].reasons).toContain("favorite");
    // Exact still wins over a boosted prefix match.
    const exact = index.search("light", { userState: state });
    expect(exact.hits[0].headword).toBe("light");
    expect(exact.hits[0].matchKind).toBe("exact");
    // Document vocabulary boost.
    const doc = index.search("c", {
      mode: "prefix",
      documentWords: ["cap"],
    });
    expect(doc.hits[0].headword).toBe("cap");
    expect(doc.hits[0].reasons).toContain("in this document");
  });

  it("is deterministic across repeated identical queries", () => {
    const index = fixtureIndex();
    const a = index.search("c");
    const b = index.search("c");
    expect(a.hits.map((h) => [h.headword, h.score])).toEqual(
      b.hits.map((h) => [h.headword, h.score]),
    );
  });
});

describe("recents / favorites model", () => {
  it("records, dedupes with counts, tracks documents, caps length", () => {
    let state = createDictionaryUserState();
    state = recordDictionaryLookup(state, "Night", { documentId: "d1", now: 1 });
    state = recordDictionaryLookup(state, "light", { documentId: "d1", now: 2 });
    state = recordDictionaryLookup(state, "night", { documentId: "d2", now: 3 });
    expect(state.recents.map((r) => r.word)).toEqual(["night", "light"]);
    expect(state.recents[0].count).toBe(2);
    expect(state.recents[0].documentIds).toEqual(["d1", "d2"]);
    expect(lookedUpInDocument(state, "d1")).toEqual(["night", "light"]);
    expect(dictionaryRecents(state, { documentId: "d2" })).toHaveLength(1);

    let capped = createDictionaryUserState();
    for (let i = 0; i < 10; i++) {
      capped = recordDictionaryLookup(capped, `word${i}`, {
        now: i,
        maxRecents: 3,
      });
    }
    expect(capped.recents.map((r) => r.word)).toEqual([
      "word9",
      "word8",
      "word7",
    ]);
  });

  it("private-document lookups are not stored", () => {
    const state = createDictionaryUserState();
    const after = recordDictionaryLookup(state, "secretword", {
      documentId: "private-doc",
      isPrivate: true,
      now: 1,
    });
    expect(after).toBe(state);
    expect(after.recents).toEqual([]);
  });

  it("favorites toggle/set and serialization round-trip tolerantly", () => {
    let state = createDictionaryUserState();
    state = toggleDictionaryFavorite(state, "Night");
    expect(isDictionaryFavorite(state, "night")).toBe(true);
    state = recordDictionaryLookup(state, "night", { documentId: "d1", now: 7 });
    const roundTrip = parseDictionaryUserState(
      serializeDictionaryUserState(state),
    );
    expect(roundTrip).toEqual(state);
    state = toggleDictionaryFavorite(state, "night");
    expect(isDictionaryFavorite(state, "night")).toBe(false);

    expect(parseDictionaryUserState("not json")).toEqual(
      createDictionaryUserState(),
    );
    expect(parseDictionaryUserState(null)).toEqual(createDictionaryUserState());
    const messy = parseDictionaryUserState({
      recents: [{ word: " Night ", at: "x", count: -1, documentIds: [1, "d"] }, 42],
      favorites: ["LIGHT", "light", 3],
    });
    expect(messy.recents).toEqual([
      { word: "night", at: 0, count: 1, documentIds: ["d"] },
    ]);
    expect(messy.favorites).toEqual(["light"]);
  });
});

describe("DictionarySearchSession", () => {
  it("generation counter marks stale results", () => {
    const session = new DictionarySearchSession(fixtureIndex());
    const first = session.search("n");
    const second = session.search("ni");
    expect(session.isCurrent(first.generation)).toBe(false);
    expect(session.isCurrent(second.generation)).toBe(true);
    session.cancel();
    expect(session.isCurrent(second.generation)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Benchmark: 150k synthetic entries, fixed query set, p95 < 50 ms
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

const ONSETS: [string, string][] = [
  ["b", "B"], ["br", "B R"], ["d", "D"], ["f", "F"], ["g", "G"],
  ["h", "HH"], ["k", "K"], ["l", "L"], ["m", "M"], ["n", "N"],
  ["p", "P"], ["r", "R"], ["s", "S"], ["st", "S T"], ["t", "T"],
  ["tr", "T R"], ["v", "V"], ["z", "Z"], ["sh", "SH"], ["ch", "CH"],
  ["", ""],
];
const VOWELS: [string, string][] = [
  ["a", "AE"], ["e", "EH"], ["i", "IH"], ["o", "AA"], ["u", "AH"],
  ["ay", "EY"], ["ee", "IY"], ["oo", "UW"], ["ow", "AW"], ["oy", "OY"],
];
const CODAS: [string, string][] = [
  ["", ""], ["n", "N"], ["m", "M"], ["p", "P"], ["t", "T"],
  ["k", "K"], ["s", "S"], ["l", "L"], ["r", "R"], ["nd", "N D"],
  ["st", "S T"], ["ng", "NG"],
];

function syntheticEntries(count: number): DictionaryEntryInput[] {
  const rand = mulberry32(0x5eed);
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)];
  const seen = new Set<string>();
  const entries: DictionaryEntryInput[] = [];
  // Frequency ranks as a shuffled permutation (1 = most frequent).
  const ranks = Array.from({ length: count }, (_, i) => i + 1);
  for (let i = ranks.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [ranks[i], ranks[j]] = [ranks[j], ranks[i]];
  }
  while (entries.length < count) {
    const syllables = rand() < 0.55 ? 2 : 3;
    let word = "";
    const phonemes: string[] = [];
    for (let s = 0; s < syllables; s++) {
      const [onsetSpelling, onsetPhon] = pick(ONSETS);
      const [vowelSpelling, vowelPhon] = pick(VOWELS);
      const [codaSpelling, codaPhon] = pick(CODAS);
      word += onsetSpelling + vowelSpelling + codaSpelling;
      if (onsetPhon) phonemes.push(...onsetPhon.split(" "));
      phonemes.push(vowelPhon + (s === 0 ? "1" : "0"));
      if (codaPhon) phonemes.push(...codaPhon.split(" "));
    }
    if (word.length < 4 || seen.has(word)) continue;
    seen.add(word);
    entries.push({
      headword: word,
      pronunciations: phonemes.join(" "),
      frequencyRank: ranks[entries.length],
    });
  }
  return entries;
}

describe("benchmark: 150k synthetic entries", () => {
  it(
    "keystroke→results p95 < 50 ms over a fixed query set",
    () => {
      const entries = syntheticEntries(150_000);
      const buildStart = performance.now();
      const index = buildDictionarySearchIndex(entries, {
        datasetVersion: "synthetic-150k",
      });
      const buildMs = performance.now() - buildStart;
      expect(index.stats.entryCount).toBe(150_000);

      // Fixed query set derived deterministically from sampled
      // entries: 1-char and 3-char prefixes (first keystrokes),
      // fuzzy deletion + transposition, phonetic, rhyme, auto.
      const samples = entries.filter((_, i) => i % 5000 === 0);
      const queries: { label: string; run: () => unknown }[] = [];
      for (const sample of samples) {
        const word = sample.headword!;
        queries.push(
          { label: "prefix1", run: () => index.search(word[0], { mode: "prefix" }) },
          { label: "prefix3", run: () => index.search(word.slice(0, 3), { mode: "prefix" }) },
          {
            label: "fuzzy-delete",
            run: () =>
              index.search(word.slice(0, 2) + word.slice(3), { mode: "fuzzy" }),
          },
          {
            label: "fuzzy-transpose",
            run: () =>
              index.search(word[0] + word[2] + word[1] + word.slice(3), {
                mode: "fuzzy",
              }),
          },
          { label: "phonetic", run: () => index.search(word, { mode: "phonetic" }) },
          { label: "rhyme", run: () => index.search(word, { mode: "rhyme" }) },
          { label: "auto", run: () => index.search(word.slice(0, 4)) },
        );
      }

      // Correctness spot-checks at scale before timing.
      const probe = samples[3].headword!;
      expect(
        index
          .search(probe.slice(0, 3), { mode: "prefix", limit: 1000 })
          .hits.map((h) => h.headword),
      ).toContain(probe);
      expect(index.search(probe, { mode: "rhyme" }).hits.length).toBeGreaterThan(0);

      for (const q of queries) q.run(); // warm-up (JIT + caches)
      const timings: { label: string; ms: number }[] = [];
      for (let round = 0; round < 3; round++) {
        for (const q of queries) {
          const start = performance.now();
          q.run();
          timings.push({ label: q.label, ms: performance.now() - start });
        }
      }
      const sorted = timings.map((t) => t.ms).sort((a, b) => a - b);
      const percentile = (p: number) =>
        sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
      const p50 = percentile(0.5);
      const p95 = percentile(0.95);
      const max = sorted[sorted.length - 1];
      const byLabel = new Map<string, number>();
      for (const t of timings) {
        byLabel.set(t.label, Math.max(byLabel.get(t.label) ?? 0, t.ms));
      }
      // eslint-disable-next-line no-console
      console.info(
        `[dictionary-search benchmark] entries=150000 build=${buildMs.toFixed(1)}ms ` +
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
