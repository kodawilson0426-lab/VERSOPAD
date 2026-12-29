// VersoPad dictionary quick-search (M11 lane 3, B5a index + search
// surface; docs/detailed/A-m10-m11.md §B5 and
// docs/detailed/D-architecture-sequencing.md §6) — original code, no
// external assets, datasets, or dependencies. This module is the
// TypeScript reference implementation of the §6 index architecture
// over caller-supplied entries; the shipped datasets and the C++
// query engine behind contract v5 `dictionarySearch` are separate
// lanes. Nothing here bundles dictionary content: entries, frequency
// data, tags, and pronunciations all arrive from the caller, and an
// entry without a supplied pronunciation is searchable by spelling
// only — no pronunciation is ever guessed from orthography (the
// sound-alike spelling key below is labeled as exactly that).
//
// Indexes built once per dataset version (buildDictionarySearchIndex):
//   - prefix trie over headwords + variants (parallel typed arrays,
//     child/sibling linked lists; terminal nodes carry form ids);
//   - fuzzy search by bounded Levenshtein traversal of that same
//     trie (DP row per depth, prune when the row minimum exceeds the
//     distance bound; one adjacent transposition is handled by also
//     searching each transposed query at bound-1, so "recieve" finds
//     "receive" at distance 1);
//   - phoneme-key buckets: full pronunciation, coarse pronunciation
//     (voicing pairs collapsed), rhyme tail (last primary-stressed
//     vowel to word end, the phonetics.ts semantics), and slant /
//     assonance buckets keyed by tail vowel (+ final phoneme);
//   - an original orthographic sound-alike key (grapheme folding:
//     ph→f, silent gh/kn/wr, vowel digraphs, silent e, …) so typing
//     how a word sounds ("nite", "fone") reaches the headword even
//     when the typed form is out of vocabulary.
//
// Latency design (<50 ms keystroke→results p95, §6): every mode is
// an index probe, never a scan of the entry list. Prefix walks the
// query path then collects the subtree; fuzzy visits only trie
// nodes whose DP row stays within the bound and is hard-capped by
// maxVisitedNodes / maxCandidates (truncation is reported, never
// silent); phonetic and rhyme modes read prebuilt buckets. Ranking
// sorts only the collected candidates. The benchmark in
// tests/dictionary-search.test.ts measures p50/p95/max over a fixed
// query set against 150,000 synthetic entries.
//
// Ranking is neutral (D §6.2): exact/prefix before fuzzy/phonetic,
// then a transparent score from match quality, caller-supplied
// frequency, the writer's own recents/favorites/document words, and
// — only when the caller passes a profile — register/variety tag
// match. No register, variety, or dialect is built in as "correct":
// without a profile, tag values cannot change the order, and with
// one, non-matching entries are still returned, just not boosted.
// Every hit carries its reasons and score breakdown for the Why
// surface. Ordering is deterministic: tier, score, headword, id.

import type { RhymeKind } from "../contract";
import type { DictionaryPronunciations } from "./internal";
import { clampLimit, normalizeWord } from "./modes";
import {
  ARPABET_CONSONANTS,
  ARPABET_VOWELS,
  MAX_PHONEMES_PER_PRONUNCIATION,
  rhymeKindAllowed,
  rhymeKindRank,
  sanitizeStrictness,
} from "./phonetics";

// ---------------------------------------------------------------------------
// Entry shapes (adapters for the existing Word Lab data shapes)
// ---------------------------------------------------------------------------

/**
 * One dictionary entry as supplied by the caller. `word` is accepted
 * as an alias for `headword` so LexiconEntry-shaped rows (lexicon.ts)
 * and cmudict-shaped rows (internal.ts) adapt without reshaping.
 * All descriptive fields are caller data with caller provenance;
 * this module adds none of its own.
 */
export interface DictionaryEntryInput {
  /** Stable id; defaults to the normalized headword. */
  id?: string;
  headword?: string;
  word?: string;
  /** Alternate spellings/forms, indexed alongside the headword. */
  variants?: readonly string[];
  /** ARPABET pronunciation(s), "K AE1 T" form (phonetics.ts rules). */
  pronunciations?: string | readonly string[];
  /** 1 = most frequent. Source/date labeling is the caller's (§5.1). */
  frequencyRank?: number;
  /** Alternative frequency signal, 0..1, higher = more frequent. */
  frequencyScore?: number;
  registerTags?: readonly string[];
  varietyTags?: readonly string[];
  /** True when a pronunciation is estimated, never attested (§4.16). */
  estimatedPronunciation?: boolean;
  /** Opaque caller payload (pos, senses, provenance, …), passed through. */
  data?: unknown;
}

/** Normalized entry view stored in the index and returned on hits. */
export interface DictionaryEntry {
  id: string;
  headword: string;
  variants: string[];
  pronunciations: string[];
  frequencyRank?: number;
  frequencyScore?: number;
  registerTags: string[];
  varietyTags: string[];
  estimatedPronunciation: boolean;
  data?: unknown;
}

/**
 * Adapt the cmudict shape (internal.ts DictionaryPronunciations:
 * word -> pronunciation or alternates) into entry inputs. Frequency
 * ranks, when supplied, are keyed by normalized word.
 */
export function entriesFromPronunciations(
  dictionary: DictionaryPronunciations,
  frequencyRanks?: ReadonlyMap<string, number>,
): DictionaryEntryInput[] {
  const out: DictionaryEntryInput[] = [];
  for (const [word, pron] of dictionary) {
    out.push({
      headword: word,
      pronunciations: typeof pron === "string" ? [pron] : [...pron],
      frequencyRank: frequencyRanks?.get(normalizeWord(word)),
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Sound-alike keys
// ---------------------------------------------------------------------------

/**
 * Original orthographic sound-alike key: fold common English
 * grapheme spellings of the same sound to one symbol so a typed
 * approximation ("nite", "fone", "kween", "sity") keys identically
 * to the headword ("night", "phone", "queen", "city"). This is a
 * spelling key, not a pronunciation claim — hits found only through
 * it say so in their reasons. Deterministic and total: any string
 * maps to some key (possibly "").
 */
export function orthographicSoundKey(input: string): string {
  let w = normalizeWord(input).replace(/[^a-z]/g, "");
  if (!w) return "";
  // Multi-letter graphemes first, longest match wins by ordering.
  w = w
    .replace(/tch/g, "C")
    .replace(/dge/g, "J")
    .replace(/tion/g, "Sn")
    .replace(/sion/g, "Zn")
    .replace(/cian/g, "Sn")
    .replace(/ph/g, "f")
    .replace(/gh(?=[aeiou])/g, "g") // ghost; elsewhere silent below
    .replace(/gh/g, "")
    .replace(/^kn/, "n")
    .replace(/^wr/, "r")
    .replace(/^gn/, "n")
    .replace(/^ps/, "s")
    .replace(/wh/g, "w")
    .replace(/ck/g, "k")
    .replace(/qu/g, "kw")
    .replace(/x/g, "ks")
    .replace(/ch/g, "C")
    .replace(/sh/g, "S")
    .replace(/th/g, "T")
    .replace(/ng/g, "N")
    .replace(/dg/g, "J");
  // c/g softening before front vowels, hard elsewhere. Plain j is
  // the same sound as the J symbol soft-g/dge fold to.
  w = w
    .replace(/j/g, "J")
    .replace(/c(?=[eiy])/g, "s")
    .replace(/c/g, "k")
    .replace(/g(?=[eiy])/g, "J");
  // Vowel digraphs to single symbols (distinct from plain vowels so
  // "beat" and "bet" do not collide).
  w = w
    .replace(/ee|ea|ie|ei|ey/g, "E")
    .replace(/ai|ay|a(?=.$)/g, "A") // trailing -a as in "sofa" ~ schwa-ish A
    .replace(/oa|ow(?=$|[^aeiou])/g, "O")
    .replace(/oo|ue|ui/g, "U")
    .replace(/ou|ow/g, "W")
    .replace(/oi|oy/g, "Y")
    .replace(/au|aw/g, "o")
    .replace(/er(?=$|[^aeiou])/g, "R")
    .replace(/ar(?=$|[^aeiou])/g, "r")
    .replace(/or(?=$|[^aeiou])/g, "o");
  // Silent final e after a consonant ("nite" -> "nit"), but keep a
  // sole vowel ("the" -> "T" would lose too much; require length > 2
  // and another vowel symbol present).
  if (w.length > 2 && w.endsWith("e") && /[aeiouAEOUWY]/.test(w.slice(0, -1))) {
    w = w.slice(0, -1);
  }
  // Final y sounds like E; doubled letters collapse ("ll" -> "l").
  w = w.replace(/y$/, "E").replace(/(.)\1+/g, "$1");
  // Remaining y between consonants is a vowel ("gym" ~ "jim" key-wise
  // only after g-softening; keep it distinct from i).
  w = w.replace(/y/g, "i");
  return w;
}

/** Voicing-pair collapse for the coarse pronunciation key. */
const COARSE_PHONEME: Readonly<Record<string, string>> = {
  P: "B", T: "D", K: "G", F: "V", S: "Z", SH: "ZH", CH: "JH", TH: "DH",
};

/**
 * Coarse sound-alike key from an ARPABET pronunciation: base
 * phonemes, stress stripped, voicing pairs collapsed (P/B, T/D,
 * K/G, F/V, S/Z, SH/ZH, CH/JH, TH/DH). Returns null for an invalid
 * pronunciation — never a guessed key.
 */
export function pronunciationSoundKey(pronunciation: string): string | null {
  const summary = summarizePronunciation(pronunciation);
  return summary ? summary.coarseKey : null;
}

/** Exact pronunciation key (base phonemes, stress stripped) or null. */
export function pronunciationKey(pronunciation: string): string | null {
  const summary = summarizePronunciation(pronunciation);
  return summary ? summary.fullKey : null;
}

/**
 * Rhyme tail of a pronunciation: base phonemes from the last
 * primary-stressed vowel (else last vowel) to the end — the same
 * tail phonetics.ts computes. Null when invalid.
 */
export function rhymeTailKey(pronunciation: string): string | null {
  const summary = summarizePronunciation(pronunciation);
  return summary ? summary.tail : null;
}

interface PronSummary {
  raw: string;
  fullKey: string;
  coarseKey: string;
  tail: string;
  tailVowel: string;
  tailVowels: number;
  finalBase: string;
  finalIsVowel: boolean;
  syllables: number;
  stress: string;
}

/**
 * Lightweight pronunciation summary mirroring parsePronunciation's
 * validation exactly (case-insensitive, stress digit on vowels
 * only, ≥1 vowel, ≤64 phonemes) without allocating Phoneme objects
 * for every entry at index-build time. Equivalence with
 * parsePronunciation's tail/syllables/stress is pinned by tests.
 */
function summarizePronunciation(text: string): PronSummary | null {
  const tokens = text.trim().toUpperCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0 || tokens.length > MAX_PHONEMES_PER_PRONUNCIATION) {
    return null;
  }
  const bases: string[] = [];
  let syllables = 0;
  let stress = "";
  let lastVowel = -1;
  let lastPrimary = -1;
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const digit = token.charCodeAt(token.length - 1);
    const hasDigit = digit >= 48 && digit <= 57;
    const base = hasDigit ? token.slice(0, -1) : token;
    const isVowel = ARPABET_VOWELS.has(base);
    if (!isVowel && !ARPABET_CONSONANTS.has(base)) return null;
    if (hasDigit && (!isVowel || digit > 50)) return null; // 0/1/2, vowels only
    bases.push(base);
    if (isVowel) {
      syllables += 1;
      stress += hasDigit ? token[token.length - 1] : "0";
      lastVowel = i;
      if (hasDigit && digit === 49) lastPrimary = i; // stress "1"
    }
  }
  if (syllables === 0) return null;
  const tailStart = lastPrimary >= 0 ? lastPrimary : lastVowel;
  const tailBases = bases.slice(tailStart);
  return {
    raw: text.trim().toUpperCase().replace(/\s+/g, " "),
    fullKey: bases.join(" "),
    coarseKey: bases.map((b) => COARSE_PHONEME[b] ?? b).join(" "),
    tail: tailBases.join(" "),
    tailVowel: bases[tailStart],
    tailVowels: tailBases.filter((b) => ARPABET_VOWELS.has(b)).length,
    finalBase: bases[bases.length - 1],
    finalIsVowel: ARPABET_VOWELS.has(bases[bases.length - 1]),
    syllables,
    stress,
  };
}

/** classifyRhymePair semantics over summaries (phonetics.ts rules). */
function classifySummaryPair(
  a: PronSummary,
  b: PronSummary,
): Exclude<RhymeKind, "none"> | null {
  if (a.tail === b.tail) return a.tailVowels > 1 ? "multisyllabic" : "perfect";
  if (a.tailVowel !== b.tailVowel) return null;
  if (
    (a.finalIsVowel && b.finalIsVowel) ||
    (!a.finalIsVowel && !b.finalIsVowel && a.finalBase === b.finalBase)
  ) {
    return "slant";
  }
  return "assonance";
}

// ---------------------------------------------------------------------------
// Recents / favorites model (pure, serializable, private-aware)
// ---------------------------------------------------------------------------

export interface DictionaryRecent {
  /** Normalized word. */
  word: string;
  /** Epoch ms of the most recent lookup (caller-supplied clock). */
  at: number;
  count: number;
  /** Documents it was looked up in (never private ones — see below). */
  documentIds: string[];
}

export interface DictionaryUserState {
  version: 1;
  /** Most recent first. */
  recents: DictionaryRecent[];
  /** Normalized words, insertion order. */
  favorites: string[];
}

export const DEFAULT_MAX_RECENTS = 100;
const MAX_DOCUMENT_IDS_PER_RECENT = 20;

export function createDictionaryUserState(): DictionaryUserState {
  return { version: 1, recents: [], favorites: [] };
}

export interface RecordLookupOptions {
  documentId?: string;
  /**
   * Private-document lookups are not stored at all (A §B5 proposed
   * rule, adopted here): the state is returned unchanged, so a
   * private word never lands in recents, backups, or ranking boosts.
   */
  isPrivate?: boolean;
  /** Epoch ms; injectable for determinism. Defaults to Date.now(). */
  now?: number;
  maxRecents?: number;
}

/** Record a lookup, returning a new state (input is not mutated). */
export function recordDictionaryLookup(
  state: DictionaryUserState,
  word: string,
  options: RecordLookupOptions = {},
): DictionaryUserState {
  const normalized = normalizeWord(word);
  if (!normalized || options.isPrivate) return state;
  const maxRecents = Math.max(
    1,
    Math.min(1000, Math.floor(options.maxRecents ?? DEFAULT_MAX_RECENTS)),
  );
  const existing = state.recents.find((r) => r.word === normalized);
  const documentIds = existing ? [...existing.documentIds] : [];
  if (
    options.documentId &&
    !documentIds.includes(options.documentId)
  ) {
    documentIds.push(options.documentId);
    if (documentIds.length > MAX_DOCUMENT_IDS_PER_RECENT) {
      documentIds.splice(0, documentIds.length - MAX_DOCUMENT_IDS_PER_RECENT);
    }
  }
  const entry: DictionaryRecent = {
    word: normalized,
    at: options.now ?? Date.now(),
    count: (existing?.count ?? 0) + 1,
    documentIds,
  };
  return {
    ...state,
    recents: [
      entry,
      ...state.recents.filter((r) => r.word !== normalized),
    ].slice(0, maxRecents),
  };
}

export function isDictionaryFavorite(
  state: DictionaryUserState,
  word: string,
): boolean {
  return state.favorites.includes(normalizeWord(word));
}

/**
 * Set/clear a favorite. Favoriting is an explicit writer action on
 * the word itself; no document association is stored with it.
 */
export function setDictionaryFavorite(
  state: DictionaryUserState,
  word: string,
  favorite: boolean,
): DictionaryUserState {
  const normalized = normalizeWord(word);
  if (!normalized) return state;
  const has = state.favorites.includes(normalized);
  if (favorite === has) return state;
  return {
    ...state,
    favorites: favorite
      ? [...state.favorites, normalized]
      : state.favorites.filter((w) => w !== normalized),
  };
}

export function toggleDictionaryFavorite(
  state: DictionaryUserState,
  word: string,
): DictionaryUserState {
  return setDictionaryFavorite(state, word, !isDictionaryFavorite(state, word));
}

/** Recents, most recent first; optionally only one document's. */
export function dictionaryRecents(
  state: DictionaryUserState,
  options: { documentId?: string; limit?: number } = {},
): DictionaryRecent[] {
  const list = options.documentId
    ? state.recents.filter((r) => r.documentIds.includes(options.documentId!))
    : state.recents;
  return list.slice(0, clampLimit(options.limit, DEFAULT_MAX_RECENTS));
}

/** Words looked up in one document, most recent first. */
export function lookedUpInDocument(
  state: DictionaryUserState,
  documentId: string,
): string[] {
  return dictionaryRecents(state, { documentId }).map((r) => r.word);
}

export function serializeDictionaryUserState(
  state: DictionaryUserState,
): string {
  return JSON.stringify(state);
}

/**
 * Tolerant parse of a persisted state: unknown/garbage input yields
 * an empty state rather than throwing (a corrupt recents blob must
 * never break lookup). Entries are re-normalized and re-capped.
 */
export function parseDictionaryUserState(raw: unknown): DictionaryUserState {
  let value: unknown = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return createDictionaryUserState();
    }
  }
  if (!value || typeof value !== "object") return createDictionaryUserState();
  const obj = value as Record<string, unknown>;
  const recents: DictionaryRecent[] = [];
  const seen = new Set<string>();
  if (Array.isArray(obj.recents)) {
    for (const item of obj.recents) {
      if (!item || typeof item !== "object") continue;
      const r = item as Record<string, unknown>;
      const word = typeof r.word === "string" ? normalizeWord(r.word) : "";
      if (!word || seen.has(word)) continue;
      seen.add(word);
      recents.push({
        word,
        at: typeof r.at === "number" && Number.isFinite(r.at) ? r.at : 0,
        count:
          typeof r.count === "number" && r.count > 0 ? Math.floor(r.count) : 1,
        documentIds: Array.isArray(r.documentIds)
          ? r.documentIds
              .filter((d): d is string => typeof d === "string")
              .slice(-MAX_DOCUMENT_IDS_PER_RECENT)
          : [],
      });
      if (recents.length >= DEFAULT_MAX_RECENTS) break;
    }
  }
  const favorites: string[] = [];
  if (Array.isArray(obj.favorites)) {
    for (const item of obj.favorites) {
      if (typeof item !== "string") continue;
      const word = normalizeWord(item);
      if (word && !favorites.includes(word)) favorites.push(word);
    }
  }
  return { version: 1, recents, favorites };
}

// ---------------------------------------------------------------------------
// Index
// ---------------------------------------------------------------------------

export interface DictionarySearchIndexStats {
  entryCount: number;
  formCount: number;
  trieNodeCount: number;
  pronunciationCount: number;
  /** Entries with no valid supplied pronunciation (spelling-only). */
  spellingOnlyCount: number;
  rhymeTailCount: number;
  soundKeyCount: number;
  skippedCount: number;
  datasetVersion?: string;
}

interface IndexedEntry {
  entry: DictionaryEntry;
  forms: string[]; // normalized headword + variants, deduped
  prons: PronSummary[];
  frequency: number; // normalized 0..1, 0 when unknown
}

interface FormRef {
  entryIndex: number;
  form: string;
  isHeadword: boolean;
}

export interface DictionarySearchIndex {
  readonly stats: DictionarySearchIndexStats;
  /** Exact headword/variant lookup; undefined when honestly unknown. */
  lookup(word: string): DictionaryEntry | undefined;
  has(word: string): boolean;
  search(query: string, options?: DictionarySearchOptions): DictionarySearchResult;
}

export type DictionarySearchMode =
  | "auto"
  | "prefix"
  | "fuzzy"
  | "phonetic"
  | "rhyme";

export type DictionaryMatchKind =
  | "exact"
  | "prefix"
  | "fuzzy"
  | "phonetic"
  | "rhyme"
  | "browse";

export interface DictionaryScoreBreakdown {
  matchQuality: number;
  frequency: number;
  favorite: number;
  recent: number;
  document: number;
  profile: number;
}

export interface DictionarySearchHit {
  entry: DictionaryEntry;
  headword: string;
  /** The headword/variant form that matched. */
  matchedForm: string;
  matchKind: DictionaryMatchKind;
  /** Fuzzy mode only. */
  editDistance?: number;
  /** Rhyme mode only. */
  rhymeKind?: Exclude<RhymeKind, "none">;
  score: number;
  breakdown: DictionaryScoreBreakdown;
  /** Human-readable Why fragments, e.g. ["prefix", "favorite"]. */
  reasons: string[];
  isFavorite: boolean;
  isRecent: boolean;
}

export interface DictionarySearchResult {
  query: string;
  normalizedQuery: string;
  mode: DictionarySearchMode;
  hits: DictionarySearchHit[];
  /** Candidates considered before ranking/limit. */
  candidateCount: number;
  /** True when a safety cap cut candidate collection (never silent). */
  truncated: boolean;
}

export interface DictionarySearchOptions {
  mode?: DictionarySearchMode;
  limit?: number;
  /** Fuzzy bound, clamped 0..3. Default: 1 for ≤3 chars, else 2. */
  maxEditDistance?: number;
  /** Rhyme strictness dial (phonetics.ts semantics). Default 0.7. */
  strictness?: number;
  /**
   * Include the query word itself. Default: true except rhyme mode,
   * where the identical word is repetition, not a rhyme (D §6.2).
   */
  includeSelf?: boolean;
  /** Writer's recents/favorites for ranking boosts. */
  userState?: DictionaryUserState;
  /** Boost words looked up in this document. */
  documentId?: string;
  /** Boost these words (e.g. vocabulary harvested from the document). */
  documentWords?: Iterable<string>;
  /**
   * Caller-chosen profile tags. Matching entries get a small boost;
   * nothing is boosted or penalized without a profile, and no tag
   * value is intrinsically preferred (neutral ranking).
   */
  preferredRegisterTags?: readonly string[];
  preferredVarietyTags?: readonly string[];
  /** Safety caps; defaults sized for the 50 ms envelope. */
  maxCandidates?: number;
  maxVisitedNodes?: number;
}

const DEFAULT_LIMIT = 30;
const DEFAULT_MAX_CANDIDATES = 8192;
const DEFAULT_MAX_VISITED_NODES = 131072;

interface Candidate {
  entryIndex: number;
  matchedForm: string;
  matchKind: DictionaryMatchKind;
  tier: number;
  matchQuality: number;
  editDistance?: number;
  rhymeKind?: Exclude<RhymeKind, "none">;
  reasons: string[];
}

// Tier order (§6.2): exact, then prefix, then fuzzy/phonetic/rhyme
// quality bands. Browse (empty query) is its own surface.
const TIER = { exact: 0, prefix: 1, fuzzy: 2, phonetic: 3, rhyme: 2, browse: 0 } as const;

class DictionarySearchIndexImpl implements DictionarySearchIndex {
  readonly stats: DictionarySearchIndexStats;
  private readonly entries: IndexedEntry[] = [];
  private readonly forms: FormRef[] = [];
  // Trie as parallel arrays; node 0 is the root.
  private readonly firstChild: number[] = [-1];
  private readonly nextSibling: number[] = [-1];
  private readonly nodeChar: number[] = [0];
  private readonly terminalForm: number[] = [-1]; // head of form linked list
  private readonly formNext: number[] = []; // per form: next form at same node
  private readonly byForm = new Map<string, number[]>(); // form -> entry indexes
  private readonly byFullPron = new Map<string, number[]>();
  private readonly byCoarsePron = new Map<string, number[]>();
  private readonly byTail = new Map<string, number[]>();
  private readonly byTailVowelFinal = new Map<string, number[]>();
  private readonly byTailVowel = new Map<string, number[]>();
  private readonly bySoundKey = new Map<string, number[]>();
  private readonly topByFrequency: number[] = [];
  // Top completions per shallow trie node (depth 1-2): the first
  // keystroke's subtree can hold tens of thousands of forms, so
  // 1-2 character prefixes read a precomputed frequency-ranked
  // shortlist instead of collecting and sorting the whole subtree.
  private readonly shallowTop = new Map<number, number[]>(); // node -> form indexes

  constructor(
    inputs: readonly DictionaryEntryInput[],
    datasetVersion?: string,
  ) {
    // Merge duplicate ids (same headword from two sources / POS rows
    // sharing an id): union variants, pronunciations, tags; keep the
    // strongest frequency signal. Distinct ids stay distinct entries.
    const merged = new Map<string, DictionaryEntry>();
    let skipped = 0;
    for (const input of inputs) {
      const headword = normalizeWord(input.headword ?? input.word ?? "");
      if (!headword) {
        skipped += 1;
        continue;
      }
      const id = input.id?.trim() ? input.id.trim() : headword;
      const variants = (input.variants ?? [])
        .map(normalizeWord)
        .filter((v) => v && v !== headword);
      const pronunciations = (
        typeof input.pronunciations === "string"
          ? [input.pronunciations]
          : [...(input.pronunciations ?? [])]
      ).filter((p) => typeof p === "string" && p.trim().length > 0);
      const existing = merged.get(id);
      if (!existing) {
        merged.set(id, {
          id,
          headword,
          variants: [...new Set(variants)],
          pronunciations: [...new Set(pronunciations)],
          frequencyRank: validRank(input.frequencyRank),
          frequencyScore: validScore(input.frequencyScore),
          registerTags: cleanTags(input.registerTags),
          varietyTags: cleanTags(input.varietyTags),
          estimatedPronunciation: input.estimatedPronunciation === true,
          data: input.data,
        });
      } else {
        existing.variants = [...new Set([...existing.variants, ...variants])];
        existing.pronunciations = [
          ...new Set([...existing.pronunciations, ...pronunciations]),
        ];
        existing.registerTags = cleanTags([
          ...existing.registerTags,
          ...(input.registerTags ?? []),
        ]);
        existing.varietyTags = cleanTags([
          ...existing.varietyTags,
          ...(input.varietyTags ?? []),
        ]);
        const rank = validRank(input.frequencyRank);
        if (rank !== undefined) {
          existing.frequencyRank =
            existing.frequencyRank === undefined
              ? rank
              : Math.min(existing.frequencyRank, rank);
        }
        const score = validScore(input.frequencyScore);
        if (score !== undefined) {
          existing.frequencyScore = Math.max(existing.frequencyScore ?? 0, score);
        }
        existing.estimatedPronunciation =
          existing.estimatedPronunciation &&
          input.estimatedPronunciation === true;
      }
    }

    const total = merged.size;
    let pronunciationCount = 0;
    let spellingOnlyCount = 0;
    for (const entry of merged.values()) {
      const entryIndex = this.entries.length;
      const forms = [...new Set([entry.headword, ...entry.variants])];
      const prons: PronSummary[] = [];
      const seenPron = new Set<string>();
      for (const raw of entry.pronunciations) {
        const summary = summarizePronunciation(raw);
        if (summary && !seenPron.has(summary.fullKey + "|" + summary.stress)) {
          seenPron.add(summary.fullKey + "|" + summary.stress);
          prons.push(summary);
        }
      }
      // Keep only valid pronunciations on the public entry view, in
      // canonical form; invalid supplied strings are dropped, never
      // repaired by guessing.
      entry.pronunciations = prons.map((p) => p.raw);
      pronunciationCount += prons.length;
      if (prons.length === 0) spellingOnlyCount += 1;

      let frequency = 0;
      if (entry.frequencyScore !== undefined) frequency = entry.frequencyScore;
      else if (entry.frequencyRank !== undefined && total > 1) {
        frequency =
          1 - Math.log(entry.frequencyRank) / Math.log(total + 1);
        frequency = Math.min(1, Math.max(0, frequency));
      } else if (entry.frequencyRank !== undefined) frequency = 1;

      this.entries.push({ entry, forms, prons, frequency });

      forms.forEach((form, i) => {
        const formIndex = this.forms.length;
        this.forms.push({ entryIndex, form, isHeadword: i === 0 });
        this.formNext.push(-1);
        this.insertTrie(form, formIndex);
        pushBucket(this.byForm, form, entryIndex);
        const key = orthographicSoundKey(form);
        if (key) pushBucket(this.bySoundKey, key, entryIndex);
      });
      for (const pron of prons) {
        pushBucket(this.byFullPron, pron.fullKey, entryIndex);
        pushBucket(this.byCoarsePron, pron.coarseKey, entryIndex);
        pushBucket(this.byTail, pron.tail, entryIndex);
        pushBucket(
          this.byTailVowelFinal,
          pron.tailVowel + "|" + (pron.finalIsVowel ? "" : pron.finalBase),
          entryIndex,
        );
        pushBucket(this.byTailVowel, pron.tailVowel, entryIndex);
      }
    }

    this.topByFrequency.push(
      ...this.entries
        .map((e, i) => ({ i, f: e.frequency, h: e.entry.headword }))
        .sort((a, b) => b.f - a.f || a.h.localeCompare(b.h))
        .slice(0, 256)
        .map((x) => x.i),
    );

    {
      const buckets = new Map<number, number[]>();
      this.forms.forEach((form, formIndex) => {
        for (const depth of [1, 2]) {
          if (form.form.length < depth) continue;
          const node = this.walkTrie(form.form.slice(0, depth));
          if (node === -1) continue;
          const bucket = buckets.get(node);
          if (bucket) bucket.push(formIndex);
          else buckets.set(node, [formIndex]);
        }
      });
      for (const [node, formIndexes] of buckets) {
        formIndexes.sort((a, b) => {
          const fa = this.forms[a];
          const fb = this.forms[b];
          return (
            this.entries[fb.entryIndex].frequency -
              this.entries[fa.entryIndex].frequency ||
            fa.form.length - fb.form.length ||
            fa.form.localeCompare(fb.form)
          );
        });
        // Dedupe entries (headword + variant both in shortlist).
        const seenEntries = new Set<number>();
        const top: number[] = [];
        for (const formIndex of formIndexes) {
          const entryIndex = this.forms[formIndex].entryIndex;
          if (seenEntries.has(entryIndex)) continue;
          seenEntries.add(entryIndex);
          top.push(formIndex);
          if (top.length >= 256) break;
        }
        this.shallowTop.set(node, top);
      }
    }

    this.stats = {
      entryCount: this.entries.length,
      formCount: this.forms.length,
      trieNodeCount: this.firstChild.length,
      pronunciationCount,
      spellingOnlyCount,
      rhymeTailCount: this.byTail.size,
      soundKeyCount: this.bySoundKey.size,
      skippedCount: skipped,
      datasetVersion,
    };
  }

  // -- trie ---------------------------------------------------------------

  private insertTrie(form: string, formIndex: number): void {
    let node = 0;
    for (let i = 0; i < form.length; i++) {
      const code = form.charCodeAt(i);
      let child = this.firstChild[node];
      let prev = -1;
      while (child !== -1 && this.nodeChar[child] !== code) {
        prev = child;
        child = this.nextSibling[child];
      }
      if (child === -1) {
        child = this.firstChild.length;
        this.firstChild.push(-1);
        this.nextSibling.push(-1);
        this.nodeChar.push(code);
        this.terminalForm.push(-1);
        if (prev === -1) this.firstChild[node] = child;
        else this.nextSibling[prev] = child;
      }
      node = child;
    }
    this.formNext[formIndex] = this.terminalForm[node];
    this.terminalForm[node] = formIndex;
  }

  private walkTrie(prefix: string): number {
    let node = 0;
    for (let i = 0; i < prefix.length; i++) {
      const code = prefix.charCodeAt(i);
      let child = this.firstChild[node];
      while (child !== -1 && this.nodeChar[child] !== code) {
        child = this.nextSibling[child];
      }
      if (child === -1) return -1;
      node = child;
    }
    return node;
  }

  /** Collect form indexes in a subtree, capped; returns truncation. */
  private collectSubtree(
    root: number,
    cap: number,
    out: number[],
  ): boolean {
    const stack: number[] = [root];
    while (stack.length > 0) {
      const node = stack.pop()!;
      let form = this.terminalForm[node];
      while (form !== -1) {
        out.push(form);
        if (out.length >= cap) return true;
        form = this.formNext[form];
      }
      let child = this.firstChild[node];
      while (child !== -1) {
        stack.push(child);
        child = this.nextSibling[child];
      }
    }
    return false;
  }

  // -- public lookup ------------------------------------------------------

  lookup(word: string): DictionaryEntry | undefined {
    const indexes = this.byForm.get(normalizeWord(word));
    return indexes?.length ? this.entries[indexes[0]].entry : undefined;
  }

  has(word: string): boolean {
    return this.byForm.has(normalizeWord(word));
  }

  // -- search -------------------------------------------------------------

  search(
    query: string,
    options: DictionarySearchOptions = {},
  ): DictionarySearchResult {
    const mode = options.mode ?? "auto";
    const normalizedQuery = normalizeWord(query);
    const limit = clampLimit(options.limit, DEFAULT_LIMIT);
    const maxCandidates = Math.max(
      limit,
      Math.floor(options.maxCandidates ?? DEFAULT_MAX_CANDIDATES),
    );
    const candidates = new Map<number, Candidate>();
    let truncated = false;

    const add = (candidate: Candidate) => {
      const existing = candidates.get(candidate.entryIndex);
      if (!existing) {
        if (candidates.size >= maxCandidates) {
          truncated = true;
          return;
        }
        candidates.set(candidate.entryIndex, candidate);
        return;
      }
      // Keep the strongest tier/quality; merge reasons either way.
      const better =
        candidate.tier < existing.tier ||
        (candidate.tier === existing.tier &&
          candidate.matchQuality > existing.matchQuality);
      const reasons = [...new Set([...existing.reasons, ...candidate.reasons])];
      if (better) candidates.set(candidate.entryIndex, { ...candidate, reasons });
      else existing.reasons = reasons;
    };

    if (!normalizedQuery) {
      if (mode === "auto" || mode === "prefix") {
        truncated = this.collectBrowse(options, add) || truncated;
      }
      return this.finish(query, normalizedQuery, mode, candidates, limit, options, truncated);
    }

    if (mode === "auto" || mode === "prefix") {
      truncated =
        this.collectPrefix(normalizedQuery, maxCandidates, add, limit) ||
        truncated;
      // A favorite/recent/document word matching the prefix must
      // surface even when the shallow shortlist cut it.
      this.collectBoostedPrefix(normalizedQuery, options, add);
    }
    if (mode === "auto" || mode === "fuzzy") {
      truncated =
        this.collectFuzzy(normalizedQuery, options, add, mode === "fuzzy") ||
        truncated;
    }
    if (mode === "auto" || mode === "phonetic") {
      truncated =
        this.collectPhonetic(normalizedQuery, options, add) || truncated;
    }
    if (mode === "rhyme") {
      truncated = this.collectRhyme(normalizedQuery, options, add) || truncated;
    }

    return this.finish(query, normalizedQuery, mode, candidates, limit, options, truncated);
  }

  private collectBrowse(
    options: DictionarySearchOptions,
    add: (c: Candidate) => void,
  ): boolean {
    // Empty query surface: favorites, then recents, then most
    // frequent — the writer's own words before the dictionary's.
    const seen = new Set<number>();
    const pushWord = (word: string, reason: string, quality: number) => {
      for (const entryIndex of this.byForm.get(word) ?? []) {
        if (seen.has(entryIndex)) continue;
        seen.add(entryIndex);
        add({
          entryIndex,
          matchedForm: this.entries[entryIndex].entry.headword,
          matchKind: "browse",
          tier: TIER.browse,
          matchQuality: quality,
          reasons: [reason],
        });
      }
    };
    const state = options.userState;
    if (state) {
      state.favorites.forEach((w) => pushWord(w, "favorite", 1));
      state.recents.forEach((r, i) =>
        pushWord(r.word, "recent", Math.max(0.5, 0.95 - i * 0.01)),
      );
    }
    for (const entryIndex of this.topByFrequency) {
      if (seen.has(entryIndex)) continue;
      seen.add(entryIndex);
      add({
        entryIndex,
        matchedForm: this.entries[entryIndex].entry.headword,
        matchKind: "browse",
        tier: TIER.browse,
        matchQuality: 0.4,
        reasons: ["frequent"],
      });
      if (seen.size >= 256) break;
    }
    return false;
  }

  private collectPrefix(
    query: string,
    cap: number,
    add: (c: Candidate) => void,
    limit: number,
  ): boolean {
    const node = this.walkTrie(query);
    if (node === -1) return false;
    let formIndexes: number[] = [];
    let truncated = false;
    const shallow = query.length <= 2 ? this.shallowTop.get(node) : undefined;
    if (shallow && limit <= shallow.length) {
      formIndexes = shallow;
    } else {
      truncated = this.collectSubtree(node, cap, formIndexes);
    }
    for (const formIndex of formIndexes) {
      const form = this.forms[formIndex];
      const exact = form.form === query;
      add({
        entryIndex: form.entryIndex,
        matchedForm: form.form,
        matchKind: exact ? "exact" : "prefix",
        tier: exact ? TIER.exact : TIER.prefix,
        matchQuality: exact
          ? 1
          : 0.55 + 0.45 * (query.length / form.form.length),
        reasons: [exact ? "exact" : "prefix"],
      });
    }
    return truncated;
  }

  private collectBoostedPrefix(
    query: string,
    options: DictionarySearchOptions,
    add: (c: Candidate) => void,
  ): void {
    const words = new Set<string>();
    const state = options.userState;
    if (state) {
      for (const w of state.favorites) words.add(w);
      for (const r of state.recents) words.add(r.word);
    }
    if (options.documentWords) {
      for (const w of options.documentWords) words.add(normalizeWord(w));
    }
    for (const word of words) {
      if (!word.startsWith(query)) continue;
      for (const entryIndex of this.byForm.get(word) ?? []) {
        const exact = word === query;
        add({
          entryIndex,
          matchedForm: word,
          matchKind: exact ? "exact" : "prefix",
          tier: exact ? TIER.exact : TIER.prefix,
          matchQuality: exact ? 1 : 0.55 + 0.45 * (query.length / word.length),
          reasons: [exact ? "exact" : "prefix"],
        });
      }
    }
  }

  private collectFuzzy(
    query: string,
    options: DictionarySearchOptions,
    add: (c: Candidate) => void,
    includeExact: boolean,
  ): boolean {
    const maxDistance = Math.max(
      0,
      Math.min(
        3,
        Math.floor(
          options.maxEditDistance ?? (query.length <= 3 ? 1 : 2),
        ),
      ),
    );
    if (maxDistance === 0) return false;
    const maxVisited = Math.max(
      1024,
      Math.floor(options.maxVisitedNodes ?? DEFAULT_MAX_VISITED_NODES),
    );
    const budget = { visited: 0, max: maxVisited, truncated: false };
    // Plain bounded Levenshtein over the trie, plus each adjacent
    // transposition of the query at bound-1 (Damerau distance 1 for
    // the swap itself, remaining budget for other edits).
    const searches: { text: string; bound: number; extra: number }[] = [
      { text: query, bound: maxDistance, extra: 0 },
    ];
    for (let i = 0; i + 1 < query.length; i++) {
      if (query[i] === query[i + 1]) continue;
      searches.push({
        text: query.slice(0, i) + query[i + 1] + query[i] + query.slice(i + 2),
        bound: maxDistance - 1,
        extra: 1,
      });
    }
    for (const search of searches) {
      if (budget.truncated) break;
      this.fuzzyTrieWalk(search.text, search.bound, (formIndex, distance) => {
        const form = this.forms[formIndex];
        const total = distance + search.extra;
        if (total === 0 && !includeExact) return; // prefix collector owns exact in auto mode
        if (total > maxDistance) return;
        add({
          entryIndex: form.entryIndex,
          matchedForm: form.form,
          matchKind: total === 0 ? "exact" : "fuzzy",
          tier: total === 0 ? TIER.exact : TIER.fuzzy,
          matchQuality:
            1 - total / (Math.max(query.length, form.form.length) + 1),
          editDistance: total,
          reasons: [
            total === 0
              ? "exact"
              : search.extra > 0 && distance < total
                ? "near spelling (transposed letters)"
                : "near spelling",
          ],
        });
      }, budget);
    }
    return budget.truncated;
  }

  /**
   * Bounded Levenshtein traversal: one DP row per trie depth,
   * reused across siblings; a subtree is pruned when every cell in
   * its row exceeds the bound, so work tracks the neighborhood of
   * the query, not the size of the dictionary.
   */
  private fuzzyTrieWalk(
    query: string,
    bound: number,
    onMatch: (formIndex: number, distance: number) => void,
    budget: { visited: number; max: number; truncated: boolean },
  ): void {
    const qLen = query.length;
    const maxDepth = qLen + bound;
    const rows: Int16Array[] = [];
    const rowFor = (depth: number): Int16Array => {
      let row = rows[depth];
      if (!row) {
        row = new Int16Array(qLen + 1);
        rows[depth] = row;
      }
      return row;
    };
    const rootRow = rowFor(0);
    for (let j = 0; j <= qLen; j++) rootRow[j] = j;

    const visit = (node: number, depth: number): void => {
      if (budget.truncated) return;
      budget.visited += 1;
      if (budget.visited > budget.max) {
        budget.truncated = true;
        return;
      }
      const row = rows[depth];
      if (row[qLen] <= bound) {
        let form = this.terminalForm[node];
        while (form !== -1) {
          onMatch(form, row[qLen]);
          form = this.formNext[form];
        }
      }
      if (depth >= maxDepth) return;
      let rowMin = row[0];
      for (let j = 1; j <= qLen; j++) if (row[j] < rowMin) rowMin = row[j];
      if (rowMin > bound) return;
      let child = this.firstChild[node];
      while (child !== -1) {
        const code = this.nodeChar[child];
        const childRow = rowFor(depth + 1);
        childRow[0] = depth + 1;
        for (let j = 1; j <= qLen; j++) {
          const cost = query.charCodeAt(j - 1) === code ? 0 : 1;
          childRow[j] = Math.min(
            row[j] + 1, // deletion from form
            childRow[j - 1] + 1, // insertion into form
            row[j - 1] + cost, // substitution / match
          );
        }
        visit(child, depth + 1);
        if (budget.truncated) return;
        child = this.nextSibling[child];
      }
    };
    visit(0, 0);
  }

  private collectPhonetic(
    query: string,
    options: DictionarySearchOptions,
    add: (c: Candidate) => void,
  ): boolean {
    const includeSelf = options.includeSelf ?? true;
    const selfIndexes = new Set(this.byForm.get(query) ?? []);
    const emit = (
      indexes: readonly number[] | undefined,
      quality: number,
      reason: string,
    ) => {
      for (const entryIndex of indexes ?? []) {
        if (!includeSelf && selfIndexes.has(entryIndex)) continue;
        add({
          entryIndex,
          matchedForm: this.entries[entryIndex].entry.headword,
          matchKind: "phonetic",
          tier: TIER.phonetic,
          matchQuality: quality,
          reasons: [reason],
        });
      }
    };

    // 1) Query is a known word: sound-alikes by its pronunciations.
    //    Query parses as ARPABET: sound-alikes by that pronunciation.
    const queryProns: PronSummary[] = [];
    for (const entryIndex of selfIndexes) {
      queryProns.push(...this.entries[entryIndex].prons);
    }
    if (queryProns.length === 0) {
      const asPron = summarizePronunciation(query);
      if (asPron) queryProns.push(asPron);
    }
    for (const pron of queryProns) {
      emit(this.byFullPron.get(pron.fullKey), 1, "sounds identical");
      emit(this.byCoarsePron.get(pron.coarseKey), 0.85, "sounds alike");
    }

    // 2) Typed-how-it-sounds: orthographic sound key of the query
    //    against every form's key. Labeled as spelling-based.
    const key = orthographicSoundKey(query);
    if (key) emit(this.bySoundKey.get(key), 0.7, "sounds alike (spelling)");
    return false;
  }

  private collectRhyme(
    query: string,
    options: DictionarySearchOptions,
    add: (c: Candidate) => void,
  ): boolean {
    const strictness = sanitizeStrictness(options.strictness ?? 0.7);
    const includeSelf = options.includeSelf ?? false;
    const selfIndexes = new Set(this.byForm.get(query) ?? []);
    const queryProns: PronSummary[] = [];
    for (const entryIndex of selfIndexes) {
      queryProns.push(...this.entries[entryIndex].prons);
    }
    if (queryProns.length === 0) {
      // Raw ARPABET query ("N AY1 T") rhymes by its own tail.
      const asPron = summarizePronunciation(query);
      if (asPron) queryProns.push(asPron);
    }
    if (queryProns.length === 0) return false; // unknown: honest empty

    // Candidate pool from tail buckets at the loosest admitted kind:
    // exact tail always; slant bucket when slant admitted; whole
    // tail-vowel bucket when assonance admitted.
    const pool = new Set<number>();
    for (const pron of queryProns) {
      for (const i of this.byTail.get(pron.tail) ?? []) pool.add(i);
      if (rhymeKindAllowed("slant", strictness)) {
        const key =
          pron.tailVowel + "|" + (pron.finalIsVowel ? "" : pron.finalBase);
        for (const i of this.byTailVowelFinal.get(key) ?? []) pool.add(i);
      }
      if (rhymeKindAllowed("assonance", strictness)) {
        for (const i of this.byTailVowel.get(pron.tailVowel) ?? []) pool.add(i);
      }
    }

    for (const entryIndex of pool) {
      if (!includeSelf && selfIndexes.has(entryIndex)) continue;
      const indexed = this.entries[entryIndex];
      // Best kind over all pronunciation pairings (heteronyms).
      let best: Exclude<RhymeKind, "none"> | null = null;
      for (const candidatePron of indexed.prons) {
        for (const queryPron of queryProns) {
          const kind = classifySummaryPair(queryPron, candidatePron);
          if (
            kind &&
            rhymeKindAllowed(kind, strictness) &&
            (!best || rhymeKindRank(kind) > rhymeKindRank(best))
          ) {
            best = kind;
          }
        }
      }
      if (!best) continue;
      add({
        entryIndex,
        matchedForm: indexed.entry.headword,
        matchKind: "rhyme",
        // Perfect/multisyllabic outrank slant, which outranks
        // assonance, regardless of frequency or recency boosts.
        tier: TIER.rhyme + (4 - rhymeKindRank(best)),
        matchQuality: best === "assonance" ? 0.55 : best === "slant" ? 0.75 : 1,
        rhymeKind: best,
        reasons: [`${best} rhyme`],
      });
    }
    return false;
  }

  private finish(
    query: string,
    normalizedQuery: string,
    mode: DictionarySearchMode,
    candidates: Map<number, Candidate>,
    limit: number,
    options: DictionarySearchOptions,
    truncated: boolean,
  ): DictionarySearchResult {
    const state = options.userState;
    const favoriteWords = new Set(state?.favorites ?? []);
    const recentRank = new Map<string, number>();
    state?.recents.forEach((r, i) => {
      if (!recentRank.has(r.word)) recentRank.set(r.word, i);
    });
    const documentWords = new Set<string>();
    if (options.documentId && state) {
      for (const word of lookedUpInDocument(state, options.documentId)) {
        documentWords.add(word);
      }
    }
    if (options.documentWords) {
      for (const word of options.documentWords) {
        const normalized = normalizeWord(word);
        if (normalized) documentWords.add(normalized);
      }
    }
    const preferredRegister = new Set(cleanTags(options.preferredRegisterTags));
    const preferredVariety = new Set(cleanTags(options.preferredVarietyTags));

    const hits: (DictionarySearchHit & { tier: number })[] = [];
    for (const candidate of candidates.values()) {
      const indexed = this.entries[candidate.entryIndex];
      const { entry } = indexed;
      const isFavorite =
        favoriteWords.has(entry.headword) ||
        entry.variants.some((v) => favoriteWords.has(v));
      const recentIndex = Math.min(
        recentRank.get(entry.headword) ?? Infinity,
        ...entry.variants.map((v) => recentRank.get(v) ?? Infinity),
      );
      const isRecent = Number.isFinite(recentIndex);
      const inDocument =
        documentWords.has(entry.headword) ||
        entry.variants.some((v) => documentWords.has(v));
      const profileMatches =
        entry.registerTags.filter((t) => preferredRegister.has(t)).length +
        entry.varietyTags.filter((t) => preferredVariety.has(t)).length;

      const breakdown: DictionaryScoreBreakdown = {
        matchQuality: candidate.matchQuality,
        frequency: indexed.frequency * 0.35,
        favorite: isFavorite ? 0.5 : 0,
        recent: isRecent ? Math.max(0.05, 0.4 - recentIndex * 0.02) : 0,
        document: inDocument ? 0.3 : 0,
        profile: Math.min(0.3, profileMatches * 0.15),
      };
      const score =
        breakdown.matchQuality +
        breakdown.frequency +
        breakdown.favorite +
        breakdown.recent +
        breakdown.document +
        breakdown.profile;

      const reasons = [...candidate.reasons];
      if (isFavorite) reasons.push("favorite");
      if (isRecent) reasons.push("recently looked up");
      if (inDocument) reasons.push("in this document");
      if (profileMatches > 0) reasons.push("matches your profile");
      if (entry.estimatedPronunciation && candidate.matchKind !== "prefix" && candidate.matchKind !== "exact") {
        reasons.push("estimated pronunciation");
      }

      hits.push({
        entry,
        headword: entry.headword,
        matchedForm: candidate.matchedForm,
        matchKind: candidate.matchKind,
        editDistance: candidate.editDistance,
        rhymeKind: candidate.rhymeKind,
        score,
        breakdown,
        reasons: [...new Set(reasons)],
        isFavorite,
        isRecent,
        tier: candidate.tier,
      });
    }

    hits.sort(
      (a, b) =>
        a.tier - b.tier ||
        b.score - a.score ||
        a.headword.localeCompare(b.headword) ||
        a.entry.id.localeCompare(b.entry.id),
    );

    return {
      query,
      normalizedQuery,
      mode,
      hits: hits.slice(0, limit).map(({ tier: _tier, ...hit }) => hit),
      candidateCount: candidates.size,
      truncated,
    };
  }
}

function validRank(rank: number | undefined): number | undefined {
  return rank !== undefined && Number.isFinite(rank) && rank >= 1
    ? Math.floor(rank)
    : undefined;
}

function validScore(score: number | undefined): number | undefined {
  return score !== undefined && Number.isFinite(score)
    ? Math.min(1, Math.max(0, score))
    : undefined;
}

function cleanTags(tags: readonly string[] | undefined): string[] {
  if (!tags) return [];
  return [
    ...new Set(
      tags.map((t) => t.trim().toLowerCase()).filter((t) => t.length > 0),
    ),
  ];
}

function pushBucket(
  map: Map<string, number[]>,
  key: string,
  entryIndex: number,
): void {
  const bucket = map.get(key);
  if (bucket) {
    if (bucket[bucket.length - 1] !== entryIndex) bucket.push(entryIndex);
  } else {
    map.set(key, [entryIndex]);
  }
}

/**
 * Build the quick-search index over caller-supplied entries. Build
 * once per dataset version, lazily on first lookup (§6.1: cold
 * start pays nothing); queries then probe the index in the 50 ms
 * envelope. Duplicate ids merge; invalid headwords are skipped and
 * counted in stats, never thrown on.
 */
export function buildDictionarySearchIndex(
  entries: readonly DictionaryEntryInput[],
  options: { datasetVersion?: string } = {},
): DictionarySearchIndex {
  return new DictionarySearchIndexImpl(entries, options.datasetVersion);
}

// ---------------------------------------------------------------------------
// Search session (stale-result guard, D §6.2 cancellation)
// ---------------------------------------------------------------------------

/**
 * Generation counter for search-as-you-type: each keystroke begins
 * a new generation; the UI renders a result only while its
 * generation is still current, so a slow earlier query can never
 * overwrite a newer one.
 */
export class DictionarySearchSession {
  private generation = 0;

  constructor(private readonly index: DictionarySearchIndex) {}

  search(
    query: string,
    options: DictionarySearchOptions = {},
  ): DictionarySearchResult & { generation: number } {
    const generation = ++this.generation;
    return { ...this.index.search(query, options), generation };
  }

  isCurrent(generation: number): boolean {
    return generation === this.generation;
  }

  /** Invalidate any in-flight result without running a new query. */
  cancel(): void {
    this.generation += 1;
  }
}
