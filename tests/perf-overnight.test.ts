// Wave5 lane7: overnight performance hardening.
//
// Scale benchmarks for the four hot paths a long session leans on:
// dictionary quick-search (150k entries, p95 per keystroke query),
// rhyme-color family assignment (10k lines, realistic + worst-case
// family counts), global search (1k documents with sections), and
// strata + flow analysis over a 100k-word text.
//
// Methodology, chosen so CI noise cannot flake these:
// - Deterministic synthetic corpora (seeded PRNG, original fixtures;
//   no dictionary/dataset content), generated outside the timed span
//   except where index build itself is the thing measured.
// - One warm-up pass (JIT + caches), then repeated timed runs;
//   bulk operations assert on the MEDIAN, per-query operations on
//   p95 over >= 100 samples. A single GC pause or a contended
//   neighbour lane moves neither statistic much.
// - Budgets carry a generous margin over the numbers measured on
//   this repo's dev VM (recorded in each test's console line and in
//   the lane report): they are regression tripwires for algorithmic
//   blowups (a new O(n^2), a per-keystroke full scan), not
//   micro-benchmarks. Tightening one requires re-measuring, the
//   same rule as tests/perf-budget.test.ts.
// - Every benchmark also asserts correctness invariants at scale
//   (exact counts, known hits), so a fast-but-empty result fails.

import { describe, expect, it } from "vitest";
import {
  assignFamilies,
  detectScheme,
  type RhymeSpanInput,
} from "../src/editor/rhymeColor";
import { analyzeFlow } from "../src/engine/flow";
import { STRATA_LEXICON, profileStrata } from "../src/engine/strata";
import {
  buildGlobalSearchIndex,
  searchGlobal,
  type GlobalSearchCorpus,
  type GlobalSearchDocumentInput,
} from "../src/foundation/globalSearch";
import {
  buildDictionarySearchIndex,
  type DictionaryEntryInput,
} from "../src/wordlab/dictionarySearch";

// ---------------------------------------------------------------------------
// Shared timing helpers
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

function percentile(sorted: readonly number[], p: number): number {
  return sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
}

interface Timed<T> {
  result: T;
  medianMs: number;
  p95Ms: number;
  maxMs: number;
  runs: number;
}

/** Warm up once, then time `runs` executions; report median/p95. */
function timeRuns<T>(fn: () => T, runs: number): Timed<T> {
  let result = fn(); // warm-up, untimed
  const times: number[] = [];
  for (let i = 0; i < runs; i++) {
    const start = performance.now();
    result = fn();
    times.push(performance.now() - start);
  }
  const sorted = [...times].sort((a, b) => a - b);
  return {
    result,
    medianMs: percentile(sorted, 0.5),
    p95Ms: percentile(sorted, 0.95),
    maxMs: sorted[sorted.length - 1],
    runs,
  };
}

function report(label: string, detail: string): void {
  // eslint-disable-next-line no-console
  console.info(`[perf-overnight] ${label}: ${detail}`);
}

const fmt = (ms: number): string => `${ms.toFixed(1)}ms`;

// ---------------------------------------------------------------------------
// 1. Dictionary search: 150k entries, keystroke-query p95
// ---------------------------------------------------------------------------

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

function syntheticDictionaryEntries(count: number): DictionaryEntryInput[] {
  const rand = mulberry32(0x0ddc0de);
  const pick = <T,>(arr: readonly T[]): T =>
    arr[Math.floor(rand() * arr.length)];
  const seen = new Set<string>();
  const entries: DictionaryEntryInput[] = [];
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
      frequencyRank: entries.length + 1,
    });
  }
  return entries;
}

describe("perf-overnight: dictionary search (150k entries)", () => {
  it(
    "index build and keystroke-query p95 stay inside budget",
    () => {
      const entries = syntheticDictionaryEntries(150_000);

      const buildStart = performance.now();
      const index = buildDictionarySearchIndex(entries, {
        datasetVersion: "perf-overnight-150k",
      });
      const buildMs = performance.now() - buildStart;
      expect(index.stats.entryCount).toBe(150_000);

      // Fixed query set from sampled entries, every search mode a
      // keystroke can trigger: 1/3-char prefix, fuzzy deletion and
      // transposition, phonetic, rhyme, and the default auto mode.
      const samples = entries.filter((_, i) => i % 5000 === 0);
      const queries: { label: string; run: () => number }[] = [];
      for (const sample of samples) {
        const word = sample.headword as string;
        queries.push(
          { label: "prefix1", run: () => index.search(word[0], { mode: "prefix" }).hits.length },
          { label: "prefix3", run: () => index.search(word.slice(0, 3), { mode: "prefix" }).hits.length },
          { label: "fuzzy-delete", run: () => index.search(word.slice(0, 2) + word.slice(3), { mode: "fuzzy" }).hits.length },
          { label: "fuzzy-transpose", run: () => index.search(word[0] + word[2] + word[1] + word.slice(3), { mode: "fuzzy" }).hits.length },
          { label: "phonetic", run: () => index.search(word, { mode: "phonetic" }).hits.length },
          { label: "rhyme", run: () => index.search(word, { mode: "rhyme" }).hits.length },
          { label: "auto", run: () => index.search(word.slice(0, 4)).hits.length },
        );
      }

      // Correctness at scale before timing.
      const probe = samples[3].headword as string;
      expect(
        index
          .search(probe.slice(0, 3), { mode: "prefix", limit: 1000 })
          .hits.map((h) => h.headword),
      ).toContain(probe);
      expect(index.search(probe, { mode: "rhyme" }).hits.length).toBeGreaterThan(0);

      for (const q of queries) q.run(); // warm-up round
      const timings: { label: string; ms: number }[] = [];
      let totalHits = 0;
      for (let round = 0; round < 5; round++) {
        for (const q of queries) {
          const start = performance.now();
          totalHits += q.run();
          timings.push({ label: q.label, ms: performance.now() - start });
        }
      }
      expect(totalHits).toBeGreaterThan(0);

      const sorted = timings.map((t) => t.ms).sort((a, b) => a - b);
      const p50 = percentile(sorted, 0.5);
      const p95 = percentile(sorted, 0.95);
      const worstModeP95 = new Map<string, number>();
      for (const label of new Set(timings.map((t) => t.label))) {
        const modeTimes = timings
          .filter((t) => t.label === label)
          .map((t) => t.ms)
          .sort((a, b) => a - b);
        worstModeP95.set(label, percentile(modeTimes, 0.95));
      }
      report(
        "dictionary-search",
        `entries=150000 build=${fmt(buildMs)} (budget 30000ms) ` +
          `queries=${timings.length} p50=${fmt(p50)} p95=${fmt(p95)} ` +
          `(budget 100ms) max=${fmt(sorted[sorted.length - 1])} ` +
          `p95-by-mode=` +
          [...worstModeP95.entries()]
            .map(([label, ms]) => `${label}:${fmt(ms)}`)
            .join(" "),
      );
      // Measured on the dev VM at ~4.5s build / ~5ms p95 (the
      // dictionary-search.test.ts benchmark); budgets are ~7x / ~20x
      // that, so only an algorithmic regression trips them.
      expect(buildMs).toBeLessThan(30_000);
      expect(p95).toBeLessThan(100);
      for (const [label, ms] of worstModeP95) {
        expect(ms, `${label} p95`).toBeLessThan(150);
      }
    },
    180_000,
  );
});

// ---------------------------------------------------------------------------
// 2. Rhyme-color assignment: 10k lines
// ---------------------------------------------------------------------------

describe("perf-overnight: rhyme color assignment (10k lines)", () => {
  const LINES = 10_000;

  it(
    "realistic density: 64 recurring families, end + internal spans",
    () => {
      // End span per line in rhyming pairs across 64 families, plus
      // one internal span per line from a second family: 20k spans,
      // families recurring throughout, so the 7-slot cap, dimming,
      // and dominant pinning all engage for the whole document.
      const spans: RhymeSpanInput[] = [];
      for (let line = 0; line < LINES; line++) {
        spans.push({
          line,
          startChar: 24,
          endChar: 28,
          familyId: `fam-${(line >> 1) % 64}`,
          kind: "perfect",
          position: "end",
          word: "night",
        });
        spans.push({
          line,
          startChar: 6,
          endChar: 9,
          familyId: `fam-${((line >> 1) + 32) % 64}`,
          kind: "slant",
          position: "internal",
          word: "day",
        });
      }

      const timed = timeRuns(() => {
        const assignments = assignFamilies(spans);
        const scheme = detectScheme(spans, {
          assignments,
          lineCount: LINES,
        });
        return { assignments, scheme };
      }, 5);

      const { assignments, scheme } = timed.result;
      expect(assignments).toHaveLength(64);
      expect(assignments.filter((a) => a.slot !== null)).toHaveLength(7);
      expect(assignments.filter((a) => a.dimmed)).toHaveLength(57);
      expect(assignments.filter((a) => a.dominant)).toHaveLength(1);
      expect(scheme.letters).toHaveLength(LINES);
      expect(scheme.rhymedLines).toBe(LINES);

      report(
        "rhyme-color-10k",
        `lines=${LINES} spans=${spans.length} families=64 ` +
          `median=${fmt(timed.medianMs)} p95=${fmt(timed.p95Ms)} ` +
          `max=${fmt(timed.maxMs)} runs=${timed.runs} (budget median 1000ms)`,
      );
      // Measured ~15-20ms median on the dev VM; ~50x margin.
      expect(timed.medianMs).toBeLessThan(1_000);
    },
    120_000,
  );

  it(
    "worst case: a fresh family on every one of 10k lines",
    () => {
      // 10k distinct families: slot recycling is exercised on every
      // line and family-count-driven loops (letters, slot holders)
      // run at their largest realistic size. This is the case that
      // turns any per-family linear scan into an O(F^2) blowup.
      const spans: RhymeSpanInput[] = [];
      for (let line = 0; line < LINES; line++) {
        spans.push({
          line,
          startChar: 24,
          endChar: 28,
          familyId: `solo-${line}`,
          kind: "perfect",
          position: "end",
        });
      }

      const timed = timeRuns(() => assignFamilies(spans), 5);
      const assignments = timed.result;
      expect(assignments).toHaveLength(LINES);
      // Every family is absent >= 8 lines before later families
      // arrive, so slots recycle instead of dimming en masse.
      expect(assignments.filter((a) => a.slot !== null).length).toBeGreaterThan(
        LINES / 2,
      );
      expect(new Set(assignments.map((a) => a.letter)).size).toBe(LINES);

      report(
        "rhyme-color-10k-unique-families",
        `lines=${LINES} families=${LINES} median=${fmt(timed.medianMs)} ` +
          `p95=${fmt(timed.p95Ms)} max=${fmt(timed.maxMs)} ` +
          `runs=${timed.runs} (budget median 1000ms)`,
      );
      // This case measured ~2.9s median before the holder-lookup
      // map in assignFamilies (O(F^2) families.find per slot probe);
      // the budget sits below that so the quadratic cannot return
      // unnoticed, with a wide margin over the linear cost
      // (~15ms median measured after the fix).
      expect(timed.medianMs).toBeLessThan(1_000);
    },
    120_000,
  );
});

// ---------------------------------------------------------------------------
// 3. Global search: 1k documents
// ---------------------------------------------------------------------------

const SEARCH_VOCAB = [
  "harbor", "lighthouse", "keeper", "tide", "ledger", "morning",
  "verse", "chorus", "bridge", "midnight", "static", "velvet",
  "paper", "lantern", "orchard", "winter", "signal", "borrowed",
  "car", "river", "stone", "window", "letter", "garden", "thunder",
  "quiet", "amber", "hollow", "silver", "meadow", "cinder", "voyage",
  "anchor", "compass", "feather", "granite", "harvest", "inkwell",
  "juniper", "kindred", "lagoon", "mosaic", "nightfall", "obsidian",
  "prairie", "quiver", "rowan", "saffron", "timber", "umber",
  "violet", "willow", "yonder", "zephyr", "atlas", "birch",
  "cobalt", "delta", "ember", "flint", "garnet", "hazel",
];

function syntheticCorpus(docCount: number): GlobalSearchCorpus {
  const rand = mulberry32(0x5ea2c4);
  const pick = (): string =>
    SEARCH_VOCAB[Math.floor(rand() * SEARCH_VOCAB.length)];
  const documents: GlobalSearchDocumentInput[] = [];
  for (let d = 0; d < docCount; d++) {
    // 50 lines x 10 words = 500 words per document (500k words
    // across the corpus), split into 4 sections. A rare unique
    // token per document gives the rare-term query a known answer.
    const lines: string[] = [];
    for (let line = 0; line < 50; line++) {
      const words: string[] = [];
      for (let w = 0; w < 10; w++) words.push(pick());
      lines.push(words.join(" "));
    }
    lines[7] += ` quixotic${d}`;
    if (d % 10 === 0) lines[20] = "the lighthouse keeper counts the tide";
    documents.push({
      id: `doc-${d}`,
      title: `${pick()} ${pick()} ${d}`,
      docType: d % 3 === 0 ? "song" : d % 3 === 1 ? "novel" : "poem",
      genre: d % 2 === 0 ? "Hip-Hop" : "mystery",
      metadata: { tags: [`tag-${d % 25}`] },
      bodyText: lines.join("\n"),
      sections: [0, 1, 2, 3].map((s) => ({
        id: `sec-${d}-${s}`,
        kind: s === 0 ? "verse" : s === 1 ? "hook" : "chapter",
        label: `Part ${s + 1}`,
        startLine: s * 13,
        lineCount: s === 3 ? 11 : 13,
      })),
      updatedAt: 1_700_000_000_000 + d,
    });
  }
  return { documents };
}

describe("perf-overnight: global search (1k documents)", () => {
  it(
    "index build and query p95 stay inside budget",
    () => {
      const corpus = syntheticCorpus(1_000);

      const build = timeRuns(() => buildGlobalSearchIndex(corpus), 3);
      const index = build.result;
      expect(index.stats.documents).toBe(1_000);
      expect(index.stats.sections).toBe(4_000);

      // Known-answer checks before timing.
      const rare = searchGlobal(index, "quixotic777");
      expect(rare.map((r) => r.documentId)).toContain("doc-777");
      expect(searchGlobal(index, '"lighthouse keeper"').length).toBeGreaterThan(0);
      expect(searchGlobal(index, "harbor").length).toBeGreaterThan(0);

      const queries: { label: string; run: () => number }[] = [
        { label: "common", run: () => searchGlobal(index, "harbor").length },
        { label: "multi-term", run: () => searchGlobal(index, "lighthouse keeper tide").length },
        { label: "phrase", run: () => searchGlobal(index, '"lighthouse keeper counts"').length },
        { label: "rare", run: () => searchGlobal(index, "quixotic777").length },
        { label: "no-match", run: () => searchGlobal(index, "zzqqxxyy").length },
        {
          label: "filtered",
          run: () =>
            searchGlobal(index, "harbor", {
              kinds: ["document"],
              docTypes: ["song"],
              genres: ["hip hop"],
              limit: 200,
            }).length,
        },
      ];
      for (const q of queries) q.run(); // warm-up round
      const timings: { label: string; ms: number }[] = [];
      let totalHits = 0;
      for (let round = 0; round < 20; round++) {
        for (const q of queries) {
          const start = performance.now();
          totalHits += q.run();
          timings.push({ label: q.label, ms: performance.now() - start });
        }
      }
      expect(totalHits).toBeGreaterThan(0);

      const sorted = timings.map((t) => t.ms).sort((a, b) => a - b);
      const p50 = percentile(sorted, 0.5);
      const p95 = percentile(sorted, 0.95);
      const worstByMode = [...new Set(timings.map((t) => t.label))].map(
        (label) => {
          const modeTimes = timings
            .filter((t) => t.label === label)
            .map((t) => t.ms)
            .sort((a, b) => a - b);
          return `${label}:${fmt(percentile(modeTimes, 0.95))}`;
        },
      );
      report(
        "global-search-1k-docs",
        `docs=1000 sections=4000 entries=${index.entries.length} ` +
          `build-median=${fmt(build.medianMs)} (budget 2000ms) ` +
          `queries=${timings.length} p50=${fmt(p50)} p95=${fmt(p95)} ` +
          `(budget 1000ms) max=${fmt(sorted[sorted.length - 1])} ` +
          `p95-by-mode=${worstByMode.join(" ")}`,
      );
      // Measured ~30-90ms build / ~165-190ms p95 on the dev VM across
      // runs under parallel-lane contention (common-term
      // and 200-result filtered queries dominate: every entry is
      // scored, snippets fold per returned hit). Budgets are ~65x /
      // ~6x that — p95 is the tightest margin here because the
      // linear scan is the design, not a regression. Rare-term p95
      // alone swung 6ms -> 50ms between runs, hence the margin.
      expect(build.medianMs).toBeLessThan(2_000);
      expect(p95).toBeLessThan(1_000);
    },
    120_000,
  );
});

// ---------------------------------------------------------------------------
// 4. Strata + flow over 100k words
// ---------------------------------------------------------------------------

const WORDS = 100_000;

/**
 * 100k words of running text: authored strata-lexicon headwords
 * (so tagging hits the lexicon path, not only heuristics) shuffled
 * deterministically with synthetic unknown words mixed in.
 */
function syntheticWordStream(count: number): string[] {
  const rand = mulberry32(0x57a7a);
  const lexiconWords = STRATA_LEXICON.map((entry) => entry.word);
  const unknown = [
    "zorblax", "quintrel", "vexmora", "thistledown", "krenwick",
    "solmira", "duskhaven", "orvandel", "prismfall", "yewbranch",
  ];
  const words: string[] = [];
  while (words.length < count) {
    const pool = rand() < 0.85 ? lexiconWords : unknown;
    words.push(pool[Math.floor(rand() * pool.length)]);
  }
  return words;
}

describe("perf-overnight: strata + flow (100k words)", () => {
  it(
    "profileStrata over 100k words stays inside budget",
    () => {
      const words = syntheticWordStream(WORDS);
      const text = words.join(" ");

      const timed = timeRuns(() => profileStrata(text), 3);
      const profile = timed.result;
      expect(profile.totalTokens).toBe(WORDS);
      expect(profile.taggedTokens).toBeGreaterThan(WORDS / 2);
      expect(profile.taggedTokens + profile.unknownTokens).toBe(WORDS);
      const percentSum = Object.values(profile.byLayer).reduce(
        (sum, share) => sum + share.percent,
        0,
      );
      expect(percentSum).toBeCloseTo(100, 5);

      report(
        "strata-100k-words",
        `words=${WORDS} unique=${profile.uniqueWords} ` +
          `tagged=${profile.taggedTokens} median=${fmt(timed.medianMs)} ` +
          `p95=${fmt(timed.p95Ms)} max=${fmt(timed.maxMs)} ` +
          `runs=${timed.runs} (budget median 5000ms)`,
      );
      // Measured ~300-335ms median on the dev VM; ~15x margin.
      expect(timed.medianMs).toBeLessThan(5_000);
    },
    120_000,
  );

  it(
    "analyzeFlow over 100k words (10k bars at 90 BPM) stays inside budget",
    () => {
      const words = syntheticWordStream(WORDS);
      const lines: string[] = [];
      for (let i = 0; i < words.length; i += 10) {
        lines.push(words.slice(i, i + 10).join(" "));
      }
      expect(lines).toHaveLength(10_000);

      const timed = timeRuns(
        () => analyzeFlow({ lines, bpm: 90, meter: "4/4" }),
        3,
      );
      const analysis = timed.result;
      expect(analysis.bars).toHaveLength(10_000);
      expect(analysis.summary.totalSyllables).toBeGreaterThan(WORDS);
      expect(analysis.bpm).toBe(90);
      expect(analysis.bars[0].syllablesPerSecond).not.toBeNull();

      report(
        "flow-100k-words",
        `words=${WORDS} lines=${lines.length} ` +
          `syllables=${analysis.summary.totalSyllables} ` +
          `median=${fmt(timed.medianMs)} p95=${fmt(timed.p95Ms)} ` +
          `max=${fmt(timed.maxMs)} runs=${timed.runs} ` +
          `(budget median 5000ms)`,
      );
      // Measured ~200-500ms median on the dev VM (contention swings
      // it 2.5x between runs); budget is >=10x the worst observed.
      expect(timed.medianMs).toBeLessThan(5_000);
    },
    120_000,
  );
});
