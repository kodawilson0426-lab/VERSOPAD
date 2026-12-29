// VersoPad Word Lab lexicon modes (stream S1, M2): synonym / antonym /
// related-word lookup over a lexicon supplied by the caller.
//
// Dataset (phase 2): public/wordnet.tsv, compiled by
// reference/wordnet_compile.py from Princeton WordNet 3.1 — license
// verified from the data files themselves (permissive with notice;
// see public/wordnet-LICENSE.txt and docs/lanes/S1-wordlab.md).
// src/wordlab/wordnet.ts loads it lazily via fetch('/wordnet.tsv').
// This module stays dataset-agnostic: parser + index + lookup over
// the interchange format below, all original code. Unknown words
// honestly return [] rather than guessing.
//
// TSV interchange format (UTF-8, one entry per line, '#' comments):
//   word <TAB> pos <TAB> synonym,synonym <TAB> antonym,... <TAB> related,...
// pos is free-form ("noun", "verb", ... or empty). Relation lists may
// be empty. Multi-word entries use spaces ("break down").
//
// Memory (lane L2, measured 2026-12-28 on the build VM against the
// real 10,569,032-byte asset; full numbers in
// docs/lanes/L2-wordnet-memory.md): the index is built in ONE pass
// by LexiconIndexBuilder — no full-text lines array, no intermediate
// entry list re-normalized a second time. Interned strings are
// flattened copies so a long word sliced out of a parse chunk cannot
// retain the whole chunk (V8 sliced strings), and identical relation
// lists are hash-consed to one shared frozen array (92,614 of
// 261,553 lists in the asset are exact duplicates of an earlier
// list). Retained heap and transient parse peak both drop versus
// the previous split-everything pipeline; lookup results are
// byte-identical.

import { clampLimit, normalizeWord } from "./modes";

export interface LexiconEntry {
  word: string;
  pos: string;
  synonyms: string[];
  antonyms: string[];
  related: string[];
}

export type LexiconRelation = "synonym" | "antonym" | "related";

export interface LexiconIndex {
  /** normalized word -> entries (one per part of speech) */
  byWord: Map<string, LexiconEntry[]>;
  size: number;
}

/**
 * Shared frozen empty relation list. Most entries lack antonyms or
 * related words; one array for all of them instead of 100k+ empties.
 * Frozen because it is shared — relation lists are read-only data.
 */
const EMPTY_RELATIONS: string[] = Object.freeze([] as string[]) as string[];

// ---------------------------------------------------------------------------
// Normalization fast path
//
// normalizeWord (modes.ts) runs trim + toLowerCase + two regex
// replaces; on the real asset almost every token is already
// normalized, so those calls mostly allocate throwaway strings
// (724k relation mentions). isAlreadyNormalized proves
// normalizeWord(s) === s for plain lowercase ASCII tokens, and
// anything else falls back to normalizeWord unchanged.
// ---------------------------------------------------------------------------

function isAlreadyNormalized(s: string): boolean {
  const n = s.length;
  if (n === 0) return false;
  // Edge punctuation is stripped by normalizeWord, so both ends must
  // be word characters it keeps.
  const first = s.charCodeAt(0);
  const last = s.charCodeAt(n - 1);
  const isEdge = (c: number) =>
    (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c === 39; // a-z 0-9 '
  if (!isEdge(first) || !isEdge(last)) return false;
  let prevSpace = false;
  for (let i = 0; i < n; i++) {
    const c = s.charCodeAt(i);
    if (c === 32) {
      // Single internal spaces survive normalization; runs collapse.
      if (prevSpace) return false;
      prevSpace = true;
      continue;
    }
    prevSpace = false;
    // Printable ASCII except uppercase: toLowerCase and the \s+
    // collapse are both no-ops on these. Anything else (uppercase,
    // tabs, non-ASCII) takes the exact normalizeWord path.
    if (c < 33 || c > 126 || (c >= 65 && c <= 90)) return false;
  }
  return true;
}

function normalizeToken(raw: string): string {
  return isAlreadyNormalized(raw) ? raw : normalizeWord(raw);
}

/** pos normalization: trim + lowercase, fast path for plain values. */
function normalizePos(raw: string): string {
  if (raw === "") return "";
  for (let i = 0; i < raw.length; i++) {
    const c = raw.charCodeAt(i);
    if (c < 97 || c > 122) return raw.trim().toLowerCase();
  }
  return raw;
}

// ---------------------------------------------------------------------------
// Line scanning
//
// A lexicon line is trimmed, then split on tabs into at most five
// fields (extras ignored). Scanning field bounds with indexOf
// avoids allocating a fields array (and a lines array for the whole
// asset) per parse; field slices are transient except the interned
// copies the builder keeps.
// ---------------------------------------------------------------------------

/** Characters String.prototype.trim removes (ECMAScript WhiteSpace + line terminators). */
function isTrimSpace(c: number): boolean {
  return (
    c === 32 ||
    (c >= 9 && c <= 13) ||
    c === 160 ||
    c === 5760 ||
    (c >= 8192 && c <= 8202) ||
    c === 8232 ||
    c === 8233 ||
    c === 8239 ||
    c === 8287 ||
    c === 12288 ||
    c === 65279
  );
}

interface LineFields {
  word: string;
  pos: string;
  /** Raw relation fields; undefined when the line has fewer tabs. */
  synonyms: string | undefined;
  antonyms: string | undefined;
  related: string | undefined;
}

/**
 * Split one raw line into fields, written into a caller-owned
 * scratch object so the per-line path allocates no field objects
 * (153k lines on the real asset). Returns false for blank/comment
 * lines. The scratch is only valid until the next scanLine call.
 */
function scanLine(rawLine: string, out: LineFields): boolean {
  let start = 0;
  let end = rawLine.length;
  while (start < end && isTrimSpace(rawLine.charCodeAt(start))) start++;
  while (end > start && isTrimSpace(rawLine.charCodeAt(end - 1))) end--;
  if (start >= end || rawLine.charCodeAt(start) === 35) return false; // blank or '#'
  out.pos = "";
  out.synonyms = undefined;
  out.antonyms = undefined;
  out.related = undefined;
  // Walk at most five tab-separated fields; extras are ignored,
  // exactly like indexing fields[0..4] of a split.
  let from = start;
  for (let index = 0; index < 5; index++) {
    const tab = rawLine.indexOf("\t", from);
    const fieldEnd = tab === -1 || tab >= end ? end : tab;
    const text = rawLine.slice(from, fieldEnd);
    if (index === 0) out.word = text;
    else if (index === 1) out.pos = text;
    else if (index === 2) out.synonyms = text;
    else if (index === 3) out.antonyms = text;
    else out.related = text;
    if (fieldEnd === end) break;
    from = tab + 1;
  }
  return true;
}

function newLineFields(): LineFields {
  return { word: "", pos: "", synonyms: undefined, antonyms: undefined, related: undefined };
}

/**
 * Normalized, deduped relation tokens from one comma-separated
 * field, in first-seen order — cleanWordList(field.split(","))
 * semantics without the split array or the Set (lists are short;
 * the longest in the asset is 391, typical is under 5).
 */
function relationTokens(field: string | undefined): string[] {
  if (!field) return [];
  const out: string[] = [];
  let start = 0;
  for (;;) {
    const comma = field.indexOf(",", start);
    const raw = comma === -1 ? field.slice(start) : field.slice(start, comma);
    const word = normalizeToken(raw);
    if (word && !out.includes(word)) out.push(word);
    if (comma === -1) return out;
    start = comma + 1;
  }
}

/** cleanWordList semantics over an existing list (builder addEntry). */
function cleanedTokens(words: readonly string[]): string[] {
  const out: string[] = [];
  for (const raw of words) {
    const word = normalizeToken(raw);
    if (word && !out.includes(word)) out.push(word);
  }
  return out;
}

/**
 * Parse lexicon TSV into entries. Malformed lines are skipped,
 * never throw. Scans line by line with a cursor instead of
 * splitting the whole text into a lines array first; the entries
 * themselves are plain (uninterned, unfrozen) data. For the
 * memory-lean index used by the app, feed lines to
 * LexiconIndexBuilder instead (wordnet.ts streams them).
 */
export function parseLexiconTsv(text: string): LexiconEntry[] {
  const entries: LexiconEntry[] = [];
  const fields = newLineFields();
  let start = 0;
  for (;;) {
    const newline = text.indexOf("\n", start);
    const rawLine = newline === -1 ? text.slice(start) : text.slice(start, newline);
    if (scanLine(rawLine, fields)) {
      const word = normalizeToken(fields.word);
      if (word) {
        entries.push({
          word,
          pos: normalizePos(fields.pos),
          synonyms: relationTokens(fields.synonyms),
          antonyms: relationTokens(fields.antonyms),
          related: relationTokens(fields.related),
        });
      }
    }
    if (newline === -1) return entries;
    start = newline + 1;
  }
}

// ---------------------------------------------------------------------------
// Index builder: interning + relation-list hash-consing
// ---------------------------------------------------------------------------

/**
 * Force a flat copy of a string that may be a slice of a much
 * larger parse chunk. V8 represents substrings of length >= 13 as
 * sliced strings retaining their parent, so interning a slice
 * verbatim would keep the whole chunk (or, for a whole-text parse,
 * the whole asset) alive for the life of the index. A JSON
 * round-trip is the fastest exact copy measured (50k strings:
 * 23 ms vs 77 ms for split/join) and round-trips every code unit,
 * including lone surrogates. Shorter strings are already copied by
 * the engine when sliced. Correctness never depends on this — on
 * an engine without sliced strings it is just a copy.
 */
function flattenString(value: string): string {
  return value.length >= 13 ? (JSON.parse(JSON.stringify(value)) as string) : value;
}

/** FNV-1a over the tokens with a separator mix; order-sensitive. */
function relationListHash(words: readonly string[]): number {
  let hash = 2166136261;
  for (const word of words) {
    for (let i = 0; i < word.length; i++) {
      hash ^= word.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    hash ^= 44; // ',' separator so ["ab","c"] != ["a","bc"]
    hash = Math.imul(hash, 16777619);
  }
  return (hash ^ words.length) >>> 0;
}

function sameWords(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * Incremental lexicon index builder. Feed TSV lines (addLine, the
 * streaming path) or parsed entries (addEntry) in file order, then
 * finish() once. Strings are interned through one table so each
 * distinct word/POS exists once no matter how many relation lists
 * mention it, interned copies are flattened (see flattenString),
 * and identical relation lists share one frozen array. The intern
 * table and relation cache are builder-only state, dropped by
 * finish() so they are not retained with the index.
 *
 * Relation lists in the finished index are frozen and may be
 * shared between entries: treat them as read-only data.
 */
export class LexiconIndexBuilder {
  private readonly byWord = new Map<string, LexiconEntry[]>();
  private readonly fields = newLineFields();
  /**
   * Interned strings that are not (yet) headwords: relation words
   * mentioned before their own entry arrives, relation-only words,
   * and POS values. A string that is already a headword is interned
   * through byWord itself (the bucket's first entry holds the key
   * instance), so this table peaks at 39,511 entries on the real
   * asset instead of holding all 145k distinct strings.
   */
  private internTable: Map<string, string>;
  /**
   * Hash -> shared list, promoted to a bucket of lists only on a
   * hash collision between different lists (expected ~3 collisions
   * at asset scale with a 32-bit hash). A stored value whose first
   * element is a string is a list; whose first element is an array
   * is a bucket. Empty lists never enter the cache.
   */
  private relationCache = new Map<number, string[] | string[][]>();
  private finished = false;

  /**
   * Callers building an index in chunks may pass one shared
   * `internTable` so string dedupe spans chunks. It is builder
   * scratch: entries are removed as their word becomes a headword
   * (byWord then owns the instance), and it can be dropped once
   * building finishes. Prefer one builder for the whole asset:
   * relation-list sharing then spans chunks too.
   */
  constructor(internTable: Map<string, string> = new Map()) {
    this.internTable = internTable;
  }

  private intern(value: string): string {
    const bucket = this.byWord.get(value);
    if (bucket) return bucket[0].word;
    const hit = this.internTable.get(value);
    if (hit !== undefined) return hit;
    const stored = flattenString(value);
    // Key by the flattened copy itself: keying by the original
    // slice would retain its parent chunk through the map key.
    this.internTable.set(stored, stored);
    return stored;
  }

  /** Intern + hash-cons one relation list; empty shares the frozen empty. */
  private relations(words: string[]): string[] {
    if (words.length === 0) return EMPTY_RELATIONS;
    // Exact-size copy: the token array was push-grown, and freezing
    // it as-is would retain its over-allocated backing store
    // (measured +18 MB retained on the real asset).
    const interned = new Array<string>(words.length);
    for (let i = 0; i < words.length; i++) interned[i] = this.intern(words[i]);
    const hash = relationListHash(interned);
    const cached = this.relationCache.get(hash);
    if (cached !== undefined) {
      if (typeof cached[0] === "string") {
        if (sameWords(cached as string[], interned)) return cached as string[];
        this.relationCache.set(hash, [cached as string[], Object.freeze(interned) as string[]]);
        return interned;
      }
      for (const candidate of cached as string[][]) {
        if (sameWords(candidate, interned)) return candidate;
      }
      (cached as string[][]).push(Object.freeze(interned) as string[]);
      return interned;
    }
    const shared = Object.freeze(interned) as string[];
    this.relationCache.set(hash, shared);
    return shared;
  }

  private add(
    word: string,
    pos: string,
    synonyms: string[],
    antonyms: string[],
    related: string[],
  ): void {
    const entry: LexiconEntry = {
      word: this.intern(word),
      pos: this.intern(pos),
      synonyms: this.relations(synonyms),
      antonyms: this.relations(antonyms),
      related: this.relations(related),
    };
    const bucket = this.byWord.get(entry.word);
    if (bucket) {
      bucket.push(entry);
    } else {
      this.byWord.set(entry.word, [entry]);
      // byWord owns the instance now; the pending table entry is
      // redundant (future mentions intern through the bucket).
      this.internTable.delete(entry.word);
    }
  }

  /** Add one raw TSV line. Blank/comment/malformed lines are skipped. */
  addLine(rawLine: string): void {
    if (this.finished) throw new Error("LexiconIndexBuilder already finished");
    const fields = this.fields;
    if (!scanLine(rawLine, fields)) return;
    const word = normalizeToken(fields.word);
    if (!word) return;
    this.add(
      word,
      normalizePos(fields.pos),
      relationTokens(fields.synonyms),
      relationTokens(fields.antonyms),
      relationTokens(fields.related),
    );
  }

  /** Add one parsed entry (normalized/deduped exactly as before). */
  addEntry(entry: LexiconEntry): void {
    if (this.finished) throw new Error("LexiconIndexBuilder already finished");
    const word = normalizeToken(entry.word);
    if (!word) return;
    this.add(
      word,
      normalizePos(entry.pos),
      cleanedTokens(entry.synonyms),
      cleanedTokens(entry.antonyms),
      cleanedTokens(entry.related),
    );
  }

  /** Finish building; drops builder-only caches. Single-use. */
  finish(): LexiconIndex {
    this.finished = true;
    this.internTable = new Map();
    this.relationCache = new Map();
    return { byWord: this.byWord, size: this.byWord.size };
  }
}

/**
 * Build the lookup index from parsed entries. Strings are interned
 * and identical relation lists shared (see LexiconIndexBuilder);
 * measured against the real WordNet asset this is the difference
 * between a thesaurus a phone WebView can hold and one that
 * pressures the whole app (docs/lanes/L2-wordnet-memory.md).
 */
export function buildLexiconIndex(
  entries: readonly LexiconEntry[],
  internTable: Map<string, string> = new Map(),
): LexiconIndex {
  const builder = new LexiconIndexBuilder(internTable);
  for (const entry of entries) builder.addEntry(entry);
  return builder.finish();
}

export interface LexiconLookupOptions {
  /** Restrict to one part of speech (e.g. "verb"). */
  pos?: string;
  limit?: number;
}

export interface LexiconResult {
  word: string;
  /** Parts of speech of the source entries this result came from. */
  pos: string[];
  relation: LexiconRelation;
}

/**
 * Synonyms/antonyms/related words for `query`. Merges across parts of
 * speech (or one POS if filtered), excludes the query itself, dedupes,
 * deterministic alphabetical order. Unknown word -> [] (honest).
 */
export function lookupRelation(
  index: LexiconIndex,
  query: string,
  relation: LexiconRelation,
  options: LexiconLookupOptions = {},
): LexiconResult[] {
  const q = normalizeWord(query);
  const entries = index.byWord.get(q);
  if (!entries) return [];
  const field =
    relation === "synonym"
      ? "synonyms"
      : relation === "antonym"
        ? "antonyms"
        : "related";
  const found = new Map<string, Set<string>>();
  for (const entry of entries) {
    if (options.pos && entry.pos !== options.pos.toLowerCase()) continue;
    for (const word of entry[field]) {
      if (word === q) continue;
      const poses = found.get(word) ?? new Set<string>();
      if (entry.pos) poses.add(entry.pos);
      found.set(word, poses);
    }
  }
  return [...found.entries()]
    .map(([word, poses]) => ({
      word,
      pos: [...poses].sort(),
      relation,
    }))
    .sort((a, b) => a.word.localeCompare(b.word))
    .slice(0, clampLimit(options.limit, 50));
}

/** True when the lexicon knows the word at all (any POS). */
export function lexiconHas(index: LexiconIndex, word: string): boolean {
  return index.byWord.has(normalizeWord(word));
}

/** Parts of speech available for a word, sorted; [] if unknown. */
export function lexiconPos(index: LexiconIndex, word: string): string[] {
  const entries = index.byWord.get(normalizeWord(word)) ?? [];
  return [...new Set(entries.map((e) => e.pos).filter(Boolean))].sort();
}
