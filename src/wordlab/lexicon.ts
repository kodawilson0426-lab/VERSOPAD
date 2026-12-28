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

import { cleanWordList, clampLimit, normalizeWord } from "./modes";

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

function parseRelationList(field: string | undefined): string[] {
  if (!field) return [];
  return cleanWordList(field.split(","));
}

/** Parse lexicon TSV. Malformed lines are skipped, never throw. */
export function parseLexiconTsv(text: string): LexiconEntry[] {
  const entries: LexiconEntry[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const fields = line.split("\t");
    const word = normalizeWord(fields[0] ?? "");
    if (!word) continue;
    entries.push({
      word,
      pos: (fields[1] ?? "").trim().toLowerCase(),
      synonyms: parseRelationList(fields[2]),
      antonyms: parseRelationList(fields[3]),
      related: parseRelationList(fields[4]),
    });
  }
  return entries;
}

export function buildLexiconIndex(
  entries: readonly LexiconEntry[],
): LexiconIndex {
  const byWord = new Map<string, LexiconEntry[]>();
  for (const entry of entries) {
    const word = normalizeWord(entry.word);
    if (!word) continue;
    const normalized: LexiconEntry = {
      word,
      pos: entry.pos.trim().toLowerCase(),
      synonyms: cleanWordList(entry.synonyms),
      antonyms: cleanWordList(entry.antonyms),
      related: cleanWordList(entry.related),
    };
    const bucket = byWord.get(word);
    if (bucket) bucket.push(normalized);
    else byWord.set(word, [normalized]);
  }
  return { byWord, size: byWord.size };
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
