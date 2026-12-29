// VersoPad dictionary meaning search (wave 9, lane 3) — reverse
// lookup over the starter lexicon: the writer knows the meaning
// ("deep sorrow after a loss", "without feeling") and wants the
// word. Original code, no external assets, datasets, embeddings, or
// dependencies; the only content searched is the hand-authored
// starter lexicon (starterLexicon.ts), whose per-sense provenance
// rides on every hit so the UI can show exactly where a gloss came
// from and how far to trust it (single-source, original gloss,
// review-due date).
//
// Honesty rules, mirroring starterLexicon.ts / dictionarySearch.ts:
// - This is keyword matching over gloss text, not semantic search.
//   No synonyms are guessed, no meaning is inferred beyond the
//   words the gloss actually contains, and a query whose terms
//   appear in no gloss honestly returns []. A light, documented
//   suffix stemmer (mourn/mourning, sad/sadness) and bounded
//   prefix matching (obsess/obsession) are the only fuzz, and
//   every hit labels which kind of match each term made.
// - The headword itself is not indexed: spelling lookup belongs to
//   dictionarySearch.ts. Searching "grief" returns entries whose
//   *glosses* mention grief, not the grief entry by name.
// - Examples are excluded by default (they illustrate usage; they
//   are not the definition). includeExamples opts in at reduced
//   weight, labeled "example" in the hit's term matches/reasons.
// - Ranking is neutral: register/era/region/category never change
//   the order unless the caller passes them as explicit filters.
//   Sense confidence is a small, disclosed tiebreak only.
//
// Latency design (<50 ms keystroke→results): an inverted index
// (stem → sense postings) is built once per dataset; a query only
// touches the postings of its own terms plus a capped, binary-
// searched prefix expansion over the sorted vocabulary. Work
// tracks the match set, not the lexicon size. The benchmark in
// tests/meaning-search.test.ts measures p95 over the shipped
// starter lexicon and over 30,000 synthetic gloss entries.
//
// Ranking: entries matching more query terms always outrank
// partial matches (coverage tier); within a tier, a transparent
// score combines coverage, IDF-weighted term relevance (rare gloss
// words count more than common ones), an exact-phrase bonus, and
// the confidence tiebreak. Every hit carries the score breakdown
// and per-term match kinds for the Why surface. Ordering is
// deterministic: matched-term count, score, headword, id.

import { clampLimit } from "./modes";
import {
  STARTER_LEXICON,
  STARTER_LEXICON_VERSION,
  type StarterCategory,
  type StarterEra,
  type StarterLexiconEntry,
  type StarterPos,
  type StarterProvenance,
  type StarterRegion,
  type StarterRegister,
  type StarterSense,
} from "./starterLexicon";

// ---------------------------------------------------------------------------
// Tokenization + light stemming
// ---------------------------------------------------------------------------

/**
 * Function words dropped from queries and glosses alike. Kept
 * deliberately small: negation and relation words (without, not,
 * against, before…) carry meaning in a gloss query, so they stay
 * and are merely down-weighted by IDF when common.
 */
export const MEANING_STOPWORDS: readonly string[] = Object.freeze([
  "a", "an", "the", "and", "or", "but", "if", "then", "else",
  "of", "to", "in", "on", "for", "with", "by", "at", "from", "as",
  "is", "are", "was", "were", "be", "been", "being", "am",
  "do", "does", "did", "have", "has", "had",
  "will", "would", "can", "could", "shall", "should", "may", "might",
  "i", "you", "he", "she", "it", "we", "they",
  "me", "him", "her", "us", "them",
  "my", "your", "his", "its", "our", "their",
  "this", "that", "these", "those", "there", "here",
  "what", "when", "where", "who", "whom", "which", "how",
  "all", "any", "both", "each", "few", "more", "most", "other",
  "some", "such", "only", "so", "than", "too", "very", "just",
  "into", "about", "again", "further", "once", "indeed",
]);

const STOPWORD_SET = new Set(MEANING_STOPWORDS);

/**
 * Content tokens of a gloss or query: lowercase letter tokens with
 * stopwords, single letters, digits, and punctuation removed.
 * Hyphens split ("heart-break" → heart, break); possessives fold
 * ("writer's" → writer). Order and repeats are preserved (the
 * phrase check and term frequency need them).
 */
export function tokenizeMeaningText(text: string): string[] {
  const tokens: string[] = [];
  for (const raw of text.toLowerCase().split(/[^a-z']+/)) {
    const token = raw.replace(/^'+|'+$/g, "").replace(/'s$/, "").replace(/'/g, "");
    if (token.length < 2 || STOPWORD_SET.has(token)) continue;
    tokens.push(token);
  }
  return tokens;
}

const UNDOUBLE = new Set(["bb", "dd", "ff", "gg", "mm", "nn", "pp", "rr", "tt", "zz"]);

/** Restore a silent e after -ing/-ed stripping where English needs one. */
function restoreSilentE(stem: string): string {
  if (stem.endsWith("v")) return stem + "e"; // loving→love, grieving→grieve
  // CVC pattern with a single vowel group: making→make, hoping→hope,
  // coming→come, losing→lose, chasing→chase. Multi-group stems are
  // usually complete already (lingering→linger, developing→develop,
  // suffering→suffer) and must not gain a spurious e; the -z ending
  // is the exception (amazing→amaze). Final w/x/y never take the e
  // (played→play). Remaining ambiguities (adhering/adhere) fall back
  // to a labeled prefix match rather than a wrong stem.
  if (!/[^aeiou][aeiou][^aeiouwxy]$/.test(stem)) return stem;
  const vowelGroups = stem.match(/[aeiou]+/g)?.length ?? 0;
  if (vowelGroups === 1 || stem.endsWith("z")) return stem + "e";
  return stem;
}

function stripVerbSuffix(word: string, suffix: "ing" | "ed"): string {
  const stem = word.slice(0, -suffix.length);
  const tail = stem.slice(-2);
  if (UNDOUBLE.has(tail)) return stem.slice(0, -1); // running→run, stopped→stop
  return restoreSilentE(stem);
}

/**
 * Light original suffix stemmer — just enough morphology for gloss
 * keywords to meet their inflections (mourn/mourning/mourned,
 * sad/sadness, feel/feeling/feelings, hope/hopeful/hopeless).
 * It is not Porter and claims no linguistic authority: rules are
 * conservative, length-guarded, and applied identically to query
 * and gloss, and an exact token match always outranks a stem
 * match, so over-stemming can only add a labeled weaker hit.
 */
const stemCache = new Map<string, string>();

export function stemMeaningToken(token: string): string {
  const cached = stemCache.get(token);
  if (cached !== undefined) return cached;
  const stem = stemMeaningTokenUncached(token);
  // Bounded: gloss/query vocabulary is small, but never grow forever.
  if (stemCache.size >= 8192) stemCache.clear();
  stemCache.set(token, stem);
  return stem;
}

function stemMeaningTokenUncached(token: string): string {
  let word = token;
  for (let pass = 0; pass < 4; pass++) {
    const before = word;
    if (word.length > 4 && (word.endsWith("ies") || word.endsWith("ied"))) {
      word = word.slice(0, -3) + "y"; // stories→story, carried→carry
    } else if (word.length > 5 && word.endsWith("ing")) {
      word = stripVerbSuffix(word, "ing");
    } else if (word.length > 4 && word.endsWith("ed")) {
      word = stripVerbSuffix(word, "ed");
    } else if (word.length > 6 && word.endsWith("ness")) {
      word = word.slice(0, -4); // sadness→sad, darkness→dark
    } else if (word.length >= 7 && word.endsWith("less")) {
      word = word.slice(0, -4); // hopeless→hope, endless→end
    } else if (word.length > 6 && word.endsWith("ful")) {
      word = word.slice(0, -3); // hopeful→hope, painful→pain
    } else if (word.length > 7 && word.endsWith("ment")) {
      const stem = word.slice(0, -4);
      // excitement→excite, movement→move, development→develop;
      // judgment→judg is not a stem, so short non-e stems stay.
      if (stem.length >= 5 || (stem.length >= 4 && stem.endsWith("e"))) {
        word = stem;
      }
    } else if (word.length > 7 && word.endsWith("ous")) {
      const stem = word.slice(0, -3);
      if (stem.length >= 5) word = stem; // dangerous→danger
    } else if (word.length >= 6 && word.endsWith("ly")) {
      word = word.slice(0, -2); // slowly→slow, lonely→lone
    } else if (
      word.length > 4 &&
      /(?:ses|xes|zes|ches|shes)$/.test(word)
    ) {
      word = word.slice(0, -2); // losses→loss, watches→watch
    } else if (
      word.length > 3 &&
      word.endsWith("s") &&
      !/(?:ss|us|is|os)$/.test(word)
    ) {
      word = word.slice(0, -1); // words→word, feelings→feeling→feel
    } else if (
      word.length >= 4 &&
      word.endsWith("i") &&
      !/[aeiou]/.test(word[word.length - 2])
    ) {
      word = word.slice(0, -1) + "y"; // happi(ness)→happy, loneli→lonely→lone
    }
    if (word === before || word.length <= 3) break;
  }
  return word;
}

export interface MeaningQueryTerm {
  /** The query token as typed (normalized). */
  term: string;
  stem: string;
}

export const MAX_MEANING_QUERY_TERMS = 16;

/**
 * Query terms: content tokens deduped by stem (so "mourn mourning"
 * counts once), capped at MAX_MEANING_QUERY_TERMS distinct terms.
 * `truncated` reports the cap instead of dropping terms silently.
 */
export function parseMeaningQuery(query: string): {
  terms: MeaningQueryTerm[];
  truncated: boolean;
} {
  const seen = new Set<string>();
  const terms: MeaningQueryTerm[] = [];
  let truncated = false;
  for (const token of tokenizeMeaningText(query)) {
    const stem = stemMeaningToken(token);
    if (seen.has(stem)) continue;
    seen.add(stem);
    if (terms.length >= MAX_MEANING_QUERY_TERMS) {
      truncated = true;
      continue;
    }
    terms.push({ term: token, stem });
  }
  return { terms, truncated };
}

// ---------------------------------------------------------------------------
// Index
// ---------------------------------------------------------------------------

export type MeaningMatchKind = "exact" | "stem" | "prefix" | "example";

export interface MeaningTermMatch {
  /** Query term as typed (normalized). */
  term: string;
  /** Gloss (or example) token that matched it. */
  matchedToken: string;
  kind: MeaningMatchKind;
  /** 0..1 match quality: exact 1, stem 0.85, prefix <0.75, example scaled. */
  quality: number;
}

export interface MeaningScoreBreakdown {
  /** 0.6 · coverage^1.5 — matching every term dominates. */
  coverage: number;
  /** 0.3 · IDF-weighted term relevance, capped at 0.3. */
  termRelevance: number;
  /** 0.1 when the query's term sequence appears contiguously in the gloss. */
  phrase: number;
  /** 0.03 · sense confidence — disclosed tiebreak only. */
  confidence: number;
}

export interface MeaningSearchHit {
  entry: StarterLexiconEntry;
  headword: string;
  pos: StarterPos;
  category: StarterCategory;
  /** The best-matching sense; its gloss is what matched. */
  sense: StarterSense;
  gloss: string;
  score: number;
  breakdown: MeaningScoreBreakdown;
  matchedTermCount: number;
  termMatches: MeaningTermMatch[];
  /** Human-readable Why fragments, e.g. ['matches 3 of 3 gloss terms']. */
  reasons: string[];
  /** Provenance of the matched sense, for display next to the gloss. */
  provenance: StarterProvenance;
  provenanceLabel: string;
}

export interface MeaningSearchResult {
  query: string;
  /** Distinct content terms actually searched (stopwords removed). */
  terms: string[];
  hits: MeaningSearchHit[];
  /** Distinct entries matching ≥1 term and passing filters, pre-limit. */
  candidateCount: number;
  /** True when a safety cap (query terms / prefix expansion) cut work. */
  truncated: boolean;
}

export interface MeaningSearchOptions {
  limit?: number;
  /** "any" (default): partial matches rank below full ones. "all": full only. */
  matchMode?: "any" | "all";
  categories?: readonly StarterCategory[];
  pos?: readonly StarterPos[];
  registers?: readonly StarterRegister[];
  eras?: readonly StarterEra[];
  regions?: readonly StarterRegion[];
  /** Also search example sentences, at reduced, labeled weight. Default false. */
  includeExamples?: boolean;
  minScore?: number;
}

export interface MeaningSearchIndexStats {
  entryCount: number;
  senseCount: number;
  /** Distinct gloss stems in the inverted index. */
  vocabularySize: number;
  postingCount: number;
  examplePostingCount: number;
  datasetVersion?: string;
}

export interface MeaningSearchIndex {
  readonly stats: MeaningSearchIndexStats;
  search(query: string, options?: MeaningSearchOptions): MeaningSearchResult;
}

/** One-line provenance for display: source, attestation, method, dates. */
export function meaningProvenanceLabel(provenance: StarterProvenance): string {
  return (
    `${provenance.source} · ${provenance.attestation} · ` +
    `${provenance.method} · authored ${provenance.authored} · ` +
    `review due ${provenance.reviewDue}`
  );
}

export const DEFAULT_MEANING_SEARCH_LIMIT = 30;
const MIN_PREFIX_LENGTH = 4;
const MAX_PREFIX_EXPANSIONS = 24;
/** Per-stem posting scan cap: a gloss stem in tens of thousands of
 * senses ("feeling") cannot be scanned whole per keystroke. Buckets
 * are tf-sorted at build so the cap keeps the strongest senses;
 * truncation is reported, never silent. */
const MAX_POSTING_SCAN = 2500;
const EXAMPLE_QUALITY_SCALE = 0.55;

interface Posting {
  senseId: number;
  /** Occurrences of this stem in the sense's gloss (or example). */
  tf: number;
  /** Distinct surface tokens carrying this stem. */
  tokens: string[];
}

interface IndexedSense {
  entry: StarterLexiconEntry;
  entryIndex: number;
  sense: StarterSense;
  senseIndex: number;
  /** Gloss tokens/stems in order (phrase check + match reconstruction). */
  glossTokens: string[];
  glossStems: string[];
  exampleTokens: string[];
  exampleStems: string[];
}

class MeaningSearchIndexImpl implements MeaningSearchIndex {
  readonly stats: MeaningSearchIndexStats;
  private readonly senses: IndexedSense[] = [];
  private readonly glossPostings = new Map<string, Posting[]>();
  private readonly examplePostings = new Map<string, Posting[]>();
  private readonly vocabulary: string[] = []; // sorted gloss+example stems
  // Per-search accumulation scratch, indexed by senseId and reset
  // by serial stamp instead of clearing: a common-word query can
  // touch tens of thousands of senses, and per-sense Map/object
  // allocation there is GC pressure the latency budget feels.
  // Search is synchronous and non-reentrant, so sharing is safe.
  private scratchMask = new Uint16Array(0); // matched-term bitmask (≤16 terms)
  private scratchRelevance = new Float64Array(0);
  private scratchScore = new Float64Array(0);
  private scratchPhrase = new Uint8Array(0);
  private scratchStamp = new Int32Array(0);
  private searchSerial = 0;

  constructor(
    entries: readonly StarterLexiconEntry[],
    datasetVersion?: string,
  ) {
    let postingCount = 0;
    let examplePostingCount = 0;
    entries.forEach((entry, entryIndex) => {
      entry.senses.forEach((sense, senseIndex) => {
        const senseId = this.senses.length;
        const glossTokens = tokenizeMeaningText(sense.gloss);
        const exampleTokens = sense.example
          ? tokenizeMeaningText(sense.example)
          : [];
        this.senses.push({
          entry,
          entryIndex,
          sense,
          senseIndex,
          glossTokens,
          glossStems: glossTokens.map(stemMeaningToken),
          exampleTokens,
          exampleStems: exampleTokens.map(stemMeaningToken),
        });
        postingCount += this.indexField(
          this.glossPostings,
          senseId,
          glossTokens,
        );
        if (exampleTokens.length > 0) {
          examplePostingCount += this.indexField(
            this.examplePostings,
            senseId,
            exampleTokens,
          );
        }
      });
    });
    this.sortBuckets();
    this.vocabulary = [
      ...new Set([...this.glossPostings.keys(), ...this.examplePostings.keys()]),
    ].sort();
    this.scratchMask = new Uint16Array(this.senses.length);
    this.scratchRelevance = new Float64Array(this.senses.length);
    this.scratchScore = new Float64Array(this.senses.length);
    this.scratchPhrase = new Uint8Array(this.senses.length);
    this.scratchStamp = new Int32Array(this.senses.length);
    this.stats = {
      entryCount: entries.length,
      senseCount: this.senses.length,
      vocabularySize: this.glossPostings.size,
      postingCount,
      examplePostingCount,
      datasetVersion,
    };
  }

  private indexField(
    postings: Map<string, Posting[]>,
    senseId: number,
    tokens: string[],
  ): number {
    const byStem = new Map<string, Posting>();
    for (const token of tokens) {
      const stem = stemMeaningToken(token);
      let posting = byStem.get(stem);
      if (!posting) {
        posting = { senseId, tf: 0, tokens: [] };
        byStem.set(stem, posting);
      }
      posting.tf += 1;
      if (!posting.tokens.includes(token)) posting.tokens.push(token);
    }
    for (const [stem, posting] of byStem) {
      const bucket = postings.get(stem);
      if (bucket) bucket.push(posting);
      else postings.set(stem, [posting]);
    }
    return byStem.size;
  }

  /** Sort posting buckets strongest-first for the scan cap. */
  private sortBuckets(): void {
    for (const map of [this.glossPostings, this.examplePostings]) {
      for (const bucket of map.values()) {
        if (bucket.length > 1) bucket.sort((a, b) => b.tf - a.tf);
      }
    }
  }

  /** IDF over senses: rare gloss stems outweigh common ones. */
  private idf(df: number): number {
    return Math.log(1 + this.senses.length / Math.max(1, df));
  }

  search(
    query: string,
    options: MeaningSearchOptions = {},
  ): MeaningSearchResult {
    const { terms, truncated: termsTruncated } = parseMeaningQuery(query);
    const limit = clampLimit(options.limit, DEFAULT_MEANING_SEARCH_LIMIT);
    if (terms.length === 0 || this.senses.length === 0) {
      return {
        query,
        terms: terms.map((t) => t.term),
        hits: [],
        candidateCount: 0,
        truncated: termsTruncated,
      };
    }

    let truncated = termsTruncated;
    const includeExamples = options.includeExamples === true;
    const termIdf: number[] = new Array(terms.length).fill(0);
    // Accumulate into typed-array scratch (see field comment):
    // touched senseIds, each with a matched-term bitmask and an
    // IDF-weighted relevance sum. Per-term match detail is not
    // stored; it is reconstructed for returned hits only.
    if (this.searchSerial >= 1_000_000_000) {
      this.scratchStamp.fill(0);
      this.searchSerial = 0;
    }
    const serial = ++this.searchSerial;
    const touched: number[] = [];

    terms.forEach(({ term, stem }, termIndex) => {
      // This term's best match quality per sense. Quality alone
      // orders exact > stem > prefix and gloss > example, so no
      // match objects are allocated here.
      // Packed value: tf * 10 + quality (quality ≤ 1), one map.
      const best = new Map<number, number>();
      const offer = (posting: Posting, quality: number) => {
        const existing = best.get(posting.senseId);
        if (existing !== undefined && existing % 10 >= quality) return;
        best.set(posting.senseId, posting.tf * 10 + quality);
      };
      const offerField = (
        postings: Map<string, Posting[]>,
        fieldStem: string,
        kind: "stem" | "prefix",
        quality: number,
        example: boolean,
      ) => {
        const bucket = postings.get(fieldStem) ?? [];
        if (bucket.length > MAX_POSTING_SCAN) truncated = true;
        for (const posting of bucket.slice(0, MAX_POSTING_SCAN)) {
          if (kind === "prefix") {
            offer(
              posting,
              example ? quality * EXAMPLE_QUALITY_SCALE : quality,
            );
          } else if (posting.tokens.includes(term)) {
            offer(posting, example ? EXAMPLE_QUALITY_SCALE : 1);
          } else {
            offer(posting, example ? 0.85 * EXAMPLE_QUALITY_SCALE : 0.85);
          }
        }
      };

      offerField(this.glossPostings, stem, "stem", 0.85, false);
      if (includeExamples) {
        offerField(this.examplePostings, stem, "stem", 0.85, true);
      }

      // Bounded prefix matching, both directions: the query stem
      // may be a prefix of a gloss stem (obsess→obsession) or a
      // gloss stem a prefix of it (heartbreak→heart). Short stems
      // never prefix-match — "sad" must not reach "saddle".
      if (stem.length >= MIN_PREFIX_LENGTH) {
        let expansions = 0;
        for (const vocabStem of this.prefixStems(stem)) {
          if (vocabStem === stem) continue;
          if (expansions >= MAX_PREFIX_EXPANSIONS) {
            truncated = true;
            break;
          }
          expansions += 1;
          const quality = 0.45 + 0.3 * (stem.length / vocabStem.length);
          offerField(this.glossPostings, vocabStem, "prefix", quality, false);
          if (includeExamples) {
            offerField(this.examplePostings, vocabStem, "prefix", quality, true);
          }
        }
        for (let len = MIN_PREFIX_LENGTH; len < stem.length; len++) {
          const prefix = stem.slice(0, len);
          if (!this.glossPostings.has(prefix) && !this.examplePostings.has(prefix)) {
            continue;
          }
          const quality = 0.45 + 0.3 * (len / stem.length);
          offerField(this.glossPostings, prefix, "prefix", quality, false);
          if (includeExamples) {
            offerField(this.examplePostings, prefix, "prefix", quality, true);
          }
        }
      }

      // IDF from the term's actual match set: a term matching few
      // senses is the discriminating one. Unmatched terms keep the
      // maximum IDF in the denominator, penalizing partial hits.
      const idf = best.size > 0 ? this.idf(best.size) : this.idf(1);
      termIdf[termIndex] = idf;
      const bit = 1 << termIndex;
      for (const [senseId, packed] of best) {
        if (this.scratchStamp[senseId] !== serial) {
          this.scratchStamp[senseId] = serial;
          this.scratchMask[senseId] = 0;
          this.scratchRelevance[senseId] = 0;
          touched.push(senseId);
        }
        this.scratchMask[senseId] |= bit;
        const tf = Math.floor(packed / 10);
        this.scratchRelevance[senseId] +=
          idf * (packed % 10) * (tf > 1 ? 1 + 0.15 * Math.log(tf) : 1);
      }
    });

    const idfTotal = termIdf.reduce((sum, v) => sum + v, 0) || 1;
    const queryStems = terms.map((t) => t.stem);
    const minScore =
      options.minScore !== undefined && Number.isFinite(options.minScore)
        ? options.minScore
        : undefined;

    // Score senses into lightweight records and keep the best sense
    // per entry. Full hits (reasons, provenance label) are only
    // materialized for the returned slice: a common gloss word can
    // match thousands of senses, and building Why strings for all
    // of them would blow the latency budget for no benefit.
    // Coverage contribution per possible matched-term count.
    const coverageByCount = Array.from({ length: terms.length + 1 }, (_, n) =>
      0.6 * Math.pow(n / terms.length, 1.5),
    );
    // Score into scratch arrays; dedupe to the best sense per
    // entry by senseId. No per-candidate objects: a common gloss
    // word can touch tens of thousands of senses.
    const filters = {
      categories: options.categories?.length ? new Set(options.categories) : undefined,
      pos: options.pos?.length ? new Set(options.pos) : undefined,
      registers: options.registers?.length ? new Set(options.registers) : undefined,
      eras: options.eras?.length ? new Set(options.eras) : undefined,
      regions: options.regions?.length ? new Set(options.regions) : undefined,
    };
    const bestSenseByEntry = new Map<number, number>();
    for (const senseId of touched) {
      const indexed = this.senses[senseId];
      if (!passesFilters(indexed, filters)) continue;
      const matchedCount = popcount(this.scratchMask[senseId]);
      if (options.matchMode === "all" && matchedCount < terms.length) continue;

      const phrase =
        terms.length >= 2 && containsSequence(indexed.glossStems, queryStems);
      const score =
        coverageByCount[matchedCount] +
        0.3 * Math.min(1, this.scratchRelevance[senseId] / idfTotal) +
        (phrase ? 0.1 : 0) +
        0.03 * indexed.sense.confidence;
      if (minScore !== undefined && score < minScore) continue;
      this.scratchScore[senseId] = score;
      this.scratchPhrase[senseId] = phrase ? 1 : 0;

      const existingId = bestSenseByEntry.get(indexed.entryIndex);
      if (existingId === undefined) {
        bestSenseByEntry.set(indexed.entryIndex, senseId);
        continue;
      }
      const existingCount = popcount(this.scratchMask[existingId]);
      if (
        matchedCount > existingCount ||
        (matchedCount === existingCount &&
          (score > this.scratchScore[existingId] ||
            (score === this.scratchScore[existingId] &&
              indexed.senseIndex < this.senses[existingId].senseIndex)))
      ) {
        bestSenseByEntry.set(indexed.entryIndex, senseId);
      }
    }

    // Total order: coverage tier, score, then headword/id by code
    // unit (deterministic; localeCompare is needlessly slow when
    // thousands of candidates tie). Top-k heap selection keeps a
    // common-word flood at O(candidates · log limit), not a full
    // sort of every matching entry.
    const compareSenseIds = (a: number, b: number): number =>
      popcount(this.scratchMask[b]) - popcount(this.scratchMask[a]) ||
      this.scratchScore[b] - this.scratchScore[a] ||
      compareStrings(
        this.senses[a].entry.headword,
        this.senses[b].entry.headword,
      ) ||
      compareStrings(this.senses[a].entry.id, this.senses[b].entry.id);
    const candidateCount = bestSenseByEntry.size;
    let rankedIds: number[];
    if (limit === 0) {
      rankedIds = [];
    } else if (candidateCount <= limit) {
      rankedIds = [...bestSenseByEntry.values()].sort(compareSenseIds);
    } else {
      const heap: number[] = []; // worst of the kept top-k at [0]
      for (const senseId of bestSenseByEntry.values()) {
        if (heap.length < limit) {
          heap.push(senseId);
          siftUp(heap, heap.length - 1, compareSenseIds);
        } else if (compareSenseIds(senseId, heap[0]) < 0) {
          heap[0] = senseId;
          siftDown(heap, 0, compareSenseIds);
        }
      }
      rankedIds = heap.sort(compareSenseIds);
    }
    return {
      query,
      terms: terms.map((t) => t.term),
      hits: rankedIds.map((senseId) => {
        const indexed = this.senses[senseId];
        const mask = this.scratchMask[senseId];
        const matchedCount = popcount(mask);
        const phrase = this.scratchPhrase[senseId] === 1;
        const termMatches = this.reconstructTermMatches(
          indexed,
          terms,
          mask,
          includeExamples,
        );
        const reasons = [
          `matches ${matchedCount} of ${terms.length} gloss term${terms.length === 1 ? "" : "s"}: ` +
            termMatches.map((m) => `"${m.term}"`).join(", "),
        ];
        if (phrase) reasons.push("exact phrase in gloss");
        for (const match of termMatches) {
          if (match.kind !== "exact") {
            reasons.push(
              `${match.kind} match "${match.term}" → "${match.matchedToken}"`,
            );
          }
        }
        return {
          entry: indexed.entry,
          headword: indexed.entry.headword,
          pos: indexed.entry.pos,
          category: indexed.entry.category,
          sense: indexed.sense,
          gloss: indexed.sense.gloss,
          score: this.scratchScore[senseId],
          breakdown: {
            coverage: coverageByCount[matchedCount],
            termRelevance:
              0.3 * Math.min(1, this.scratchRelevance[senseId] / idfTotal),
            phrase: phrase ? 0.1 : 0,
            confidence: 0.03 * indexed.sense.confidence,
          },
          matchedTermCount: matchedCount,
          termMatches,
          reasons,
          provenance: indexed.sense.provenance,
          provenanceLabel: meaningProvenanceLabel(indexed.sense.provenance),
        };
      }),
      candidateCount,
      truncated,
    };
  }

  /**
   * Rebuild per-term match detail for a returned hit from its
   * matched-term mask, mirroring the quality rules used during
   * accumulation (exact 1, stem 0.85, prefix <0.75, example
   * scaled). Only called for the returned slice.
   */
  private reconstructTermMatches(
    indexed: IndexedSense,
    terms: readonly MeaningQueryTerm[],
    mask: number,
    includeExamples: boolean,
  ): MeaningTermMatch[] {
    const matches: MeaningTermMatch[] = [];
    terms.forEach(({ term, stem }, termIndex) => {
      if (!(mask & (1 << termIndex))) return;
      let best: MeaningTermMatch | undefined;
      const scan = (
        tokens: readonly string[],
        stems: readonly string[],
        example: boolean,
      ) => {
        for (let i = 0; i < tokens.length; i++) {
          const token = tokens[i];
          const tokenStem = stems[i];
          let kind: MeaningMatchKind;
          let quality: number;
          if (token === term) {
            kind = example ? "example" : "exact";
            quality = example ? EXAMPLE_QUALITY_SCALE : 1;
          } else if (tokenStem === stem) {
            kind = example ? "example" : "stem";
            quality = example ? 0.85 * EXAMPLE_QUALITY_SCALE : 0.85;
          } else if (
            stem.length >= MIN_PREFIX_LENGTH &&
            tokenStem.length > stem.length &&
            tokenStem.startsWith(stem)
          ) {
            kind = example ? "example" : "prefix";
            quality = 0.45 + 0.3 * (stem.length / tokenStem.length);
            if (example) quality *= EXAMPLE_QUALITY_SCALE;
          } else if (
            tokenStem.length >= MIN_PREFIX_LENGTH &&
            tokenStem.length < stem.length &&
            stem.startsWith(tokenStem)
          ) {
            kind = example ? "example" : "prefix";
            quality = 0.45 + 0.3 * (tokenStem.length / stem.length);
            if (example) quality *= EXAMPLE_QUALITY_SCALE;
          } else {
            continue;
          }
          if (!best || quality > best.quality) {
            best = { term, matchedToken: token, kind, quality };
          }
        }
      };
      scan(indexed.glossTokens, indexed.glossStems, false);
      if (includeExamples) {
        scan(indexed.exampleTokens, indexed.exampleStems, true);
      }
      // A set mask bit came from a real posting, so a token must
      // reconstruct; the fallback keeps the hit honest regardless.
      matches.push(best ?? { term, matchedToken: term, kind: "stem", quality: 0.85 });
    });
    return matches;
  }

  /** Vocabulary stems starting with `prefix`, via binary search. */
  private prefixStems(prefix: string): string[] {
    const vocab = this.vocabulary;
    let lo = 0;
    let hi = vocab.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (vocab[mid] < prefix) lo = mid + 1;
      else hi = mid;
    }
    const out: string[] = [];
    for (let i = lo; i < vocab.length && vocab[i].startsWith(prefix); i++) {
      out.push(vocab[i]);
      // Past the cap (plus the exact stem itself, which the caller
      // skips) so the caller can report truncation honestly.
      if (out.length > MAX_PREFIX_EXPANSIONS + 1) break;
    }
    return out;
  }
}

interface MeaningFilters {
  categories?: ReadonlySet<StarterCategory>;
  pos?: ReadonlySet<StarterPos>;
  registers?: ReadonlySet<StarterRegister>;
  eras?: ReadonlySet<StarterEra>;
  regions?: ReadonlySet<StarterRegion>;
}

function passesFilters(indexed: IndexedSense, filters: MeaningFilters): boolean {
  const { entry, sense } = indexed;
  if (filters.categories && !filters.categories.has(entry.category)) return false;
  if (filters.pos && !filters.pos.has(entry.pos)) return false;
  if (filters.registers && !filters.registers.has(sense.register)) return false;
  if (filters.eras && !filters.eras.has(sense.era)) return false;
  if (filters.regions && !filters.regions.has(sense.region)) return false;
  return true;
}

/** Population count of a matched-term bitmask (≤16 bits). */
function popcount(mask: number): number {
  let count = 0;
  let bits = mask;
  while (bits) {
    bits &= bits - 1;
    count += 1;
  }
  return count;
}

/** Deterministic code-unit string order (headwords are normalized). */
function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Max-heap by `compare` (worst-ranked element at the root). */
function siftUp<T>(
  heap: T[],
  index: number,
  compare: (a: T, b: T) => number,
): void {
  let child = index;
  while (child > 0) {
    const parent = (child - 1) >> 1;
    if (compare(heap[child], heap[parent]) <= 0) break;
    [heap[child], heap[parent]] = [heap[parent], heap[child]];
    child = parent;
  }
}

function siftDown<T>(
  heap: T[],
  index: number,
  compare: (a: T, b: T) => number,
): void {
  let parent = index;
  for (;;) {
    const left = parent * 2 + 1;
    const right = left + 1;
    let worst = parent;
    if (left < heap.length && compare(heap[left], heap[worst]) > 0) worst = left;
    if (right < heap.length && compare(heap[right], heap[worst]) > 0) worst = right;
    if (worst === parent) break;
    [heap[parent], heap[worst]] = [heap[worst], heap[parent]];
    parent = worst;
  }
}

function containsSequence(haystack: readonly string[], needle: readonly string[]): boolean {
  if (needle.length === 0 || needle.length > haystack.length) return false;
  outer: for (let i = 0; i + needle.length <= haystack.length; i++) {
    for (let j = 0; j < needle.length; j++) {
      if (haystack[i + j] !== needle[j]) continue outer;
    }
    return true;
  }
  return false;
}

/**
 * Build a meaning-search index over caller-supplied starter-shaped
 * entries (defaults to the shipped starter lexicon). Build once
 * per dataset version and reuse; search itself is index probes.
 */
export function buildMeaningSearchIndex(
  entries: readonly StarterLexiconEntry[] = STARTER_LEXICON,
  options: { datasetVersion?: string } = {},
): MeaningSearchIndex {
  return new MeaningSearchIndexImpl(
    entries,
    options.datasetVersion ??
      (entries === STARTER_LEXICON ? STARTER_LEXICON_VERSION : undefined),
  );
}

let starterIndex: MeaningSearchIndex | undefined;

/**
 * Search the shipped starter lexicon by gloss keywords — the
 * reverse-dictionary surface. The index is built lazily once and
 * reused, so repeat keystrokes are pure postings probes.
 */
export function searchMeaning(
  query: string,
  options: MeaningSearchOptions = {},
): MeaningSearchResult {
  starterIndex ??= buildMeaningSearchIndex();
  return starterIndex.search(query, options);
}
