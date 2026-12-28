// VersoPad Word Lab modes (stream S1, M2) — original logic, no external
// assets or datasets. Universal across document types: every function is
// pure and operates on word lists passed in by the caller (dictionary
// words from the native engine, saved words, or words harvested from any
// document), so song/novel/poem/screenplay/journal/general all share it.
//
// Synonym/antonym/related modes live in ./lexicon.ts and work over any
// lexicon the caller supplies; this file covers the modes that need only
// the words themselves: alliteration, phrase-pattern search, and
// saved-word / vocabulary search.

export type WordLabMode =
  | "synonym"
  | "antonym"
  | "related"
  | "alliteration"
  | "pattern"
  | "saved";

export const WORD_LAB_MODES: readonly WordLabMode[] = [
  "synonym",
  "antonym",
  "related",
  "alliteration",
  "pattern",
  "saved",
];

/** Lowercase, trim, collapse internal whitespace, strip edge punctuation. */
export function normalizeWord(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, "");
}

/** Dedupe (case-insensitive) + normalize a caller-supplied word list. */
export function cleanWordList(words: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of words) {
    const word = normalizeWord(raw);
    if (word && !seen.has(word)) {
      seen.add(word);
      out.push(word);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Alliteration
// ---------------------------------------------------------------------------

/**
 * Orthographic onset of a word: the initial consonant cluster, or the
 * initial vowel sound marker for vowel-initial words. This is spelling
 * based (honest approximation — "knight" onsets as "kn", not "n"); when
 * the caller has pronunciations it can pass `onsetOverrides` keyed by
 * normalized word to get phonetic grouping instead.
 */
export function wordOnset(word: string): string {
  const w = normalizeWord(word).replace(/'/g, "");
  if (!w) return "";
  if (/^[aeiou]/.test(w)) return w[0]; // vowel-initial: group by vowel
  const match = /^[^aeiouy]+/.exec(w);
  return match ? match[0] : w[0];
}

export interface AlliterationOptions {
  /** Exact onset to match; defaults to the query word's onset. */
  onset?: string;
  /** Phonetic onset per normalized word, wins over spelling. */
  onsetOverrides?: Readonly<Record<string, string>>;
  limit?: number;
  /** Include the query word itself in results (default false). */
  includeQuery?: boolean;
}

export interface AlliterationResult {
  word: string;
  onset: string;
  /** 1 = same full onset cluster, 0.6 = same first letter only. */
  score: number;
}

/**
 * Words that alliterate with `query`: same onset cluster first, then
 * same initial letter. Deterministic: score desc, then alphabetical.
 */
export function findAlliterations(
  query: string,
  words: readonly string[],
  options: AlliterationOptions = {},
): AlliterationResult[] {
  const q = normalizeWord(query);
  const onsetOf = (w: string) =>
    options.onsetOverrides?.[w] ?? wordOnset(w);
  const target = options.onset ?? (q ? onsetOf(q) : "");
  if (!target) return [];
  const limit = clampLimit(options.limit, 50);
  const results: AlliterationResult[] = [];
  for (const word of cleanWordList(words)) {
    if (word === q && !options.includeQuery) continue;
    const onset = onsetOf(word);
    if (!onset) continue;
    if (onset === target) results.push({ word, onset, score: 1 });
    else if (onset[0] === target[0]) results.push({ word, onset, score: 0.6 });
  }
  results.sort((a, b) => b.score - a.score || a.word.localeCompare(b.word));
  return results.slice(0, limit);
}

/** Group a word list by onset — e.g. to surface alliterative clusters. */
export function groupByOnset(
  words: readonly string[],
  onsetOverrides?: Readonly<Record<string, string>>,
): Map<string, string[]> {
  const groups = new Map<string, string[]>();
  for (const word of cleanWordList(words)) {
    const onset = onsetOverrides?.[word] ?? wordOnset(word);
    if (!onset) continue;
    const bucket = groups.get(onset);
    if (bucket) bucket.push(word);
    else groups.set(onset, [word]);
  }
  for (const bucket of groups.values()) bucket.sort();
  return groups;
}

// ---------------------------------------------------------------------------
// Phrase-pattern search
// ---------------------------------------------------------------------------

/**
 * Pattern syntax (original, deliberately small):
 *   *        any run of characters (including spaces in phrases)
 *   ?        exactly one character
 *   _        exactly one word (one or more non-space chars) — phrase slot
 *   literal  matched literally, case-insensitive
 * Examples: "br*ken", "h??rt", "_ of _", "never * again".
 * A pattern with no wildcards matches as a substring.
 */
export function patternToRegExp(pattern: string): RegExp | null {
  const p = pattern.trim().toLowerCase().replace(/\s+/g, " ");
  if (!p) return null;
  if (!/[*?_]/.test(p)) {
    return new RegExp(escapeRegExp(p), "i");
  }
  let source = "^";
  for (const ch of p) {
    if (ch === "*") source += ".*";
    else if (ch === "?") source += ".";
    else if (ch === "_") source += "\\S+";
    else source += escapeRegExp(ch);
  }
  source += "$";
  return new RegExp(source, "i");
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export interface PatternSearchOptions {
  limit?: number;
  minLength?: number;
  maxLength?: number;
}

/**
 * Search words/phrases by pattern. Ranking is deterministic and favors
 * tight matches: exact-length matches first, then shorter, then A–Z.
 */
export function searchByPattern(
  pattern: string,
  words: readonly string[],
  options: PatternSearchOptions = {},
): string[] {
  const regex = patternToRegExp(pattern);
  if (!regex) return [];
  const limit = clampLimit(options.limit, 50);
  const literalLength = pattern.replace(/[*?_]/g, "").trim().length;
  return cleanWordList(words)
    .filter(
      (w) =>
        regex.test(w) &&
        (options.minLength === undefined || w.length >= options.minLength) &&
        (options.maxLength === undefined || w.length <= options.maxLength),
    )
    .sort(
      (a, b) =>
        Math.abs(a.length - literalLength) -
          Math.abs(b.length - literalLength) ||
        a.length - b.length ||
        a.localeCompare(b),
    )
    .slice(0, limit);
}

// ---------------------------------------------------------------------------
// Saved-word / vocabulary search
// ---------------------------------------------------------------------------

export interface SavedWordSearchOptions {
  limit?: number;
  /** Also match words that merely contain the query (default true). */
  substring?: boolean;
}

/**
 * Search the writer's own saved words (or any personal vocabulary list).
 * Prefix matches rank above substring matches; alphabetical within tier.
 * Empty query returns the whole list alphabetically (browse mode).
 */
export function searchSavedWords(
  query: string,
  savedWords: readonly string[],
  options: SavedWordSearchOptions = {},
): string[] {
  const q = normalizeWord(query);
  const limit = clampLimit(options.limit, 100);
  const words = cleanWordList(savedWords);
  if (!q) return words.sort().slice(0, limit);
  const prefix: string[] = [];
  const contains: string[] = [];
  for (const word of words) {
    if (word.startsWith(q)) prefix.push(word);
    else if (options.substring !== false && word.includes(q)) {
      contains.push(word);
    }
  }
  prefix.sort();
  contains.sort();
  return [...prefix, ...contains].slice(0, limit);
}

/**
 * Harvest candidate vocabulary from document text (any doc type): unique
 * words, optionally only those used at least `minCount` times, ordered
 * by frequency desc then A–Z. Feeds alliteration/pattern modes when no
 * dictionary list is available, and surfaces a writer's own word bank.
 */
export function harvestVocabulary(
  text: string,
  options: { minCount?: number; limit?: number } = {},
): { word: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const match of text.toLowerCase().matchAll(/[a-z][a-z']*/g)) {
    const word = match[0].replace(/'+$/, "");
    if (word.length < 2) continue;
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  const minCount = options.minCount ?? 1;
  return [...counts.entries()]
    .filter(([, count]) => count >= minCount)
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
    .slice(0, clampLimit(options.limit, 500));
}

export function clampLimit(limit: number | undefined, fallback: number): number {
  if (limit === undefined || !Number.isFinite(limit)) return fallback;
  return Math.max(0, Math.min(1000, Math.floor(limit)));
}
