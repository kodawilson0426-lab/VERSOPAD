// VersoPad internal-rhyme detection (lane G4) — original code.
//
// The native engine groups lines by end-word rhyme only; the rhymes
// inside a bar ("back in the NIGHT, chasing the LIGHT, ready to
// FIGHT") were invisible. This module finds mid-line rhyme families
// with the same classification semantics as the native core
// (./phonetics), returning highlight-ready token offsets per line.
//
// Pronunciations come from a caller-supplied provider. Lane J3
// widens the in-app provider to the full CMUdict dictionary
// (dictionaryPronunciationProvider over loadDictionaryPronunciations,
// the same cmudict.tsv the native core loads, fetched as a web asset
// like wordnet.tsv — no new native bridge), with precedence
// taught override > slang seed > dictionary, so the seed's one
// deliberate dictionary override (`ong`) and every taught word keep
// winning. A provider may return alternate pronunciations (read =
// R EH1 D / R IY1 D); a pair links on its best alternate pairing,
// mirroring the native engine's alternate handling. Words no source
// knows are reported as unknown and never guessed from spelling, so
// coverage is honest: families only form between words with a real
// pronunciation, and the UI states which sources were actually
// loaded when it quotes the checked count.
//
// Family rules:
// - A family needs at least two members and at least one non-end
//   member; pure end-word chains are the rhyme scheme, already
//   shown by the flow model (opt in with includeEndWordFamilies).
// - Repeating the identical word is repetition, not rhyme: same
//   normalized words never link directly (a third rhyming word can
//   still pull both into one family).
// - Pure function words (the, and, of, ...) are excluded by
//   default; pronouns stay eligible because I/my/by chains are a
//   real rap device.
// - Strictness gates kinds exactly as the native core: tightening
//   only removes links, never invents them.
// - A family's kind is its weakest link, so a perfect pair chained
//   to a slant pair reads as slant, not perfect.

import type { PronunciationOverrides, RhymeKind } from "../contract";
import {
  classifyRhymePair,
  parsePronunciation,
  rhymeKindAllowed,
  rhymeKindRank,
  rhymePairStrength,
  type Pronunciation,
} from "./phonetics";
import { mergePronunciationOverrides } from "./slang";

/**
 * Returns ARPABET pronunciation(s) for a normalized word — one
 * string, or alternates in preference order — or undefined when the
 * word is unknown. Unknown is honest; nothing is guessed.
 */
export type PronunciationProvider = (
  word: string,
) => string | readonly string[] | undefined;

export function providerFromOverrides(
  overrides: PronunciationOverrides,
): PronunciationProvider {
  return (word) => overrides[word];
}

/** Slang seed under the writer's overrides (no dictionary). */
export function seedPronunciationProvider(
  userOverrides: PronunciationOverrides = {},
): PronunciationProvider {
  return providerFromOverrides(mergePronunciationOverrides(userOverrides));
}

// ---------------------------------------------------------------------------
// Dictionary pronunciations (lane J3)
//
// The native core loads android assets/cmudict.tsv (135k lines);
// the WordNet lexicon the Word Lab loads has no pronunciations at
// all, so dictionary-wide internal rhyme needs the CMUdict asset
// reachable from the web layer. It is fetched from /cmudict.tsv —
// the same public-asset route as /wordnet.tsv — parsed in
// time-budgeted slices, and cached as one shared promise. Until the
// asset is placed in public/ (coordinator wiring, see
// docs/lanes/J3-beat-internal.md) the fetch fails or returns the SPA
// fallback, the load resolves loaded:false, and coverage honestly
// stays seed + taught words. Nothing here invents a pronunciation.
// ---------------------------------------------------------------------------

export const DICTIONARY_URL = "/cmudict.tsv";

/** word -> pronunciation, or alternates (file order, capped). */
export type DictionaryPronunciations = ReadonlyMap<
  string,
  string | readonly string[]
>;

/** Alternate cap per word, mirroring the native dictionary parser. */
const MAX_PRONS_PER_WORD = 4;

function normalizeDictionaryWord(raw: string): string {
  // Same normalization as the native parser + token scanner:
  // lowercase, edge apostrophes stripped ('bout -> bout).
  return raw.trim().toLowerCase().replace(/^'+|'+$/g, "");
}

function addDictionaryLine(
  dictionary: Map<string, string | string[]>,
  line: string,
): void {
  if (!line || line.startsWith("#")) return;
  const tab = line.indexOf("\t");
  if (tab <= 0) return;
  const word = normalizeDictionaryWord(line.slice(0, tab));
  const phonemes = line.slice(tab + 1).trim();
  if (!word || !/[a-z]/.test(word) || !phonemes) return;
  const existing = dictionary.get(word);
  if (existing === undefined) {
    dictionary.set(word, phonemes);
  } else if (typeof existing === "string") {
    if (existing !== phonemes) dictionary.set(word, [existing, phonemes]);
  } else if (existing.length < MAX_PRONS_PER_WORD && !existing.includes(phonemes)) {
    existing.push(phonemes);
  }
}

/**
 * Parse cmudict TSV (`word<TAB>PHONEME PHONEME…` per line; repeated
 * words are alternates in file order). Malformed lines are skipped,
 * never throw. Pronunciations are not validated here — an invalid
 * one parses to unknown at lookup, exactly like a missing word, so
 * coverage counts stay honest without paying 126k parses up front.
 */
export function parseDictionaryTsv(
  text: string,
): Map<string, string | string[]> {
  const dictionary = new Map<string, string | string[]>();
  for (const line of text.split(/\r?\n/)) addDictionaryLine(dictionary, line);
  return dictionary;
}

export interface DictionaryChunkedOptions {
  /** Max main-thread milliseconds per slice before yielding. */
  budgetMs?: number;
  /** Lines parsed per inner step (budget checked between steps). */
  linesPerStep?: number;
  /** Injectable for tests; defaults to scheduler.yield / setTimeout(0). */
  yieldFn?: () => Promise<void>;
}

function defaultYield(): Promise<void> {
  const scheduler = (
    globalThis as { scheduler?: { yield?: () => Promise<void> } }
  ).scheduler;
  if (typeof scheduler?.yield === "function") return scheduler.yield();
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * Chunked parse for the real asset (~3.6 MB / 135k lines; ~300 ms
 * uninterrupted on the build VM, more on a phone WebView). Same
 * result as parseDictionaryTsv; yields between time-budgeted slices
 * so the sheet stays responsive while it builds.
 */
export async function parseDictionaryTsvChunked(
  text: string,
  options: DictionaryChunkedOptions = {},
): Promise<Map<string, string | string[]>> {
  const budgetMs = options.budgetMs ?? 8;
  const linesPerStep = Math.max(1, options.linesPerStep ?? 4000);
  const yieldFn = options.yieldFn ?? defaultYield;
  const lines = text.split(/\r?\n/);
  const dictionary = new Map<string, string | string[]>();
  let sliceStart = performance.now();
  for (let i = 0; i < lines.length; i += linesPerStep) {
    const end = Math.min(i + linesPerStep, lines.length);
    for (let j = i; j < end; j += 1) addDictionaryLine(dictionary, lines[j]);
    if (end < lines.length && performance.now() - sliceStart >= budgetMs) {
      await yieldFn();
      sliceStart = performance.now();
    }
  }
  return dictionary;
}

export interface DictionaryLoadResult {
  /** Null when not loaded; provider then covers seed + taught only. */
  dictionary: DictionaryPronunciations | null;
  loaded: boolean;
  /** Unique words in the dictionary (0 when not loaded). */
  wordCount: number;
}

export interface DictionaryLoadOptions {
  url?: string;
  /** Injectable for tests; defaults to the global fetch. */
  fetchFn?: typeof fetch;
}

const EMPTY_DICTIONARY_RESULT: DictionaryLoadResult = {
  dictionary: null,
  loaded: false,
  wordCount: 0,
};

let dictionaryCache: Promise<DictionaryLoadResult> | null = null;

/**
 * Load (once) the bundled CMUdict pronunciations. Concurrent and
 * repeat callers share the same promise. Failure (missing asset,
 * SPA-fallback HTML with no TSV entries, network) resolves to
 * {loaded:false} and is NOT cached, so a later open can retry —
 * mirroring loadWordNetLexicon.
 */
export function loadDictionaryPronunciations(
  options: DictionaryLoadOptions = {},
): Promise<DictionaryLoadResult> {
  if (dictionaryCache) return dictionaryCache;
  const fetchFn = options.fetchFn ?? fetch;
  const url = options.url ?? DICTIONARY_URL;
  dictionaryCache = (async (): Promise<DictionaryLoadResult> => {
    try {
      const response = await fetchFn(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const text = await response.text();
      const dictionary = await parseDictionaryTsvChunked(text);
      if (dictionary.size === 0) throw new Error("empty dictionary asset");
      return { dictionary, loaded: true, wordCount: dictionary.size };
    } catch {
      dictionaryCache = null; // honest failure, retryable
      return EMPTY_DICTIONARY_RESULT;
    }
  })();
  return dictionaryCache;
}

/** Test hook: forget the cached load so the next call refetches. */
export function resetDictionaryCache(): void {
  dictionaryCache = null;
}

/**
 * Dictionary-wide provider: taught overrides win, then the slang
 * seed (it deliberately overrides the dictionary for `ong` and fills
 * the words CMUdict lacks), then dictionary pronunciations with
 * alternates. Pass a null dictionary (not loaded yet / unavailable)
 * for exact seed + taught coverage.
 */
export function dictionaryPronunciationProvider(
  dictionary: DictionaryPronunciations | null,
  userOverrides: PronunciationOverrides = {},
): PronunciationProvider {
  const merged = mergePronunciationOverrides(userOverrides);
  return (word) => merged[word] ?? dictionary?.get(word);
}

const FUNCTION_WORDS: ReadonlySet<string> = new Set([
  "the", "a", "an", "and", "or", "but", "of", "to", "in", "on", "at",
  "is", "it", "its", "this", "that", "with", "for", "as", "by", "be",
  "are", "was", "were", "am", "if", "so", "than", "then", "there",
]);

export interface InternalRhymeToken {
  lineIndex: number;
  /** Index among the line's word tokens. */
  tokenIndex: number;
  /** Normalized word (lowercase, edge apostrophes stripped). */
  word: string;
  /** Original text slice, for highlight rendering. */
  text: string;
  /** Character offsets into the original line text. */
  start: number;
  end: number;
  isEndWord: boolean;
  /** True when the provider knew a pronunciation for this word. */
  known: boolean;
  /** Family id, or -1 when the token is in no family. */
  familyId: number;
}

export interface InternalRhymeFamily {
  id: number;
  /** Weakest link kind among the family's connecting pairs. */
  kind: Exclude<RhymeKind, "none">;
  /** Palette slot 0..7, assigned in first-occurrence order. */
  colorIndex: number;
  members: InternalRhymeToken[];
  /** Strongest pair strength in the family (ordering/diagnostics). */
  strength: number;
}

export interface InternalRhymeResult {
  families: InternalRhymeFamily[];
  tokensByLine: InternalRhymeToken[][];
  /** Distinct words with no pronunciation, alphabetical. */
  unknownWords: string[];
  knownTokenCount: number;
  totalTokenCount: number;
  /** True when maxTokens cut the scan short (families are partial). */
  truncated: boolean;
}

export interface InternalRhymeOptions {
  /** Same dial as the native engine. Default 0.7 (perfect+slant). */
  strictness?: number;
  /** Keep pure end-word chains as families too. Default false. */
  includeEndWordFamilies?: boolean;
  /** Let function words (the/and/of...) join families. Default false. */
  includeFunctionWords?: boolean;
  /** Safety cap on tokens scanned. Default 4000. */
  maxTokens?: number;
}

const TOKEN_PATTERN = /[A-Za-z']+/g;

function normalizeToken(raw: string): string {
  return raw.toLowerCase().replace(/^'+|'+$/g, "");
}

interface ScannedToken extends InternalRhymeToken {
  /** Valid pronunciations (alternates); empty = unknown word. */
  prons: Pronunciation[];
  eligible: boolean;
}

export function findInternalRhymes(
  lines: readonly string[],
  provider: PronunciationProvider,
  options: InternalRhymeOptions = {},
): InternalRhymeResult {
  const strictness = options.strictness ?? 0.7;
  const maxTokens = Math.max(0, options.maxTokens ?? 4000);
  const pronCache = new Map<string, Pronunciation[]>();
  const pronsFor = (word: string): Pronunciation[] => {
    const cached = pronCache.get(word);
    if (cached !== undefined) return cached;
    const raw = provider(word);
    const raws =
      raw === undefined ? [] : typeof raw === "string" ? [raw] : raw;
    const prons: Pronunciation[] = [];
    for (const entry of raws) {
      const pron = parsePronunciation(entry);
      if (pron) prons.push(pron);
    }
    pronCache.set(word, prons);
    return prons;
  };

  const tokensByLine: ScannedToken[][] = [];
  const all: ScannedToken[] = [];
  const unknown = new Set<string>();
  let truncated = false;

  lines.forEach((lineText, lineIndex) => {
    const lineTokens: ScannedToken[] = [];
    for (const match of lineText.matchAll(TOKEN_PATTERN)) {
      const word = normalizeToken(match[0]);
      if (!/[a-z]/.test(word)) continue;
      if (all.length >= maxTokens) {
        truncated = true;
        break;
      }
      const prons = pronsFor(word);
      if (prons.length === 0) unknown.add(word);
      const token: ScannedToken = {
        lineIndex,
        tokenIndex: lineTokens.length,
        word,
        text: match[0],
        start: match.index,
        end: match.index + match[0].length,
        isEndWord: false, // set below once the line is scanned
        known: prons.length > 0,
        familyId: -1,
        prons,
        eligible:
          prons.length > 0 &&
          (options.includeFunctionWords === true ||
            !FUNCTION_WORDS.has(word)),
      };
      lineTokens.push(token);
      all.push(token);
    }
    if (lineTokens.length > 0) {
      lineTokens[lineTokens.length - 1].isEndWord = true;
    }
    tokensByLine.push(lineTokens);
  });

  // Union-find over eligible tokens. Pairs are bucketed by tail-start
  // vowel: every rhyme kind requires that vowel to match, so pairs
  // across buckets can never link.
  const parent = all.map((_, i) => i);
  const find = (x: number): number => {
    let root = x;
    while (parent[root] !== root) root = parent[root];
    while (parent[x] !== root) {
      const next = parent[x];
      parent[x] = root;
      x = next;
    }
    return root;
  };
  interface Link {
    a: number;
    b: number;
    kind: Exclude<RhymeKind, "none">;
    strength: number;
  }
  const links: Link[] = [];
  const buckets = new Map<string, number[]>();
  all.forEach((token, i) => {
    if (!token.eligible) return;
    // Alternates may start their tails on different vowels; the
    // token joins each such bucket (pairs dedupe below).
    const vowels = new Set(
      token.prons.map((pron) => pron.phonemes[pron.tailStart].base),
    );
    for (const vowel of vowels) {
      const bucket = buckets.get(vowel);
      if (bucket) bucket.push(i);
      else buckets.set(vowel, [i]);
    }
  });
  const seenPairs = new Set<string>();
  for (const bucket of buckets.values()) {
    for (let x = 0; x < bucket.length; x += 1) {
      for (let y = x + 1; y < bucket.length; y += 1) {
        const pairKey = `${bucket[x]}:${bucket[y]}`;
        if (seenPairs.has(pairKey)) continue;
        seenPairs.add(pairKey);
        const a = all[bucket[x]];
        const b = all[bucket[y]];
        if (a.word === b.word) continue; // repetition, not rhyme
        // Best alternate pairing: strongest kind, then strength —
        // the native engine likewise considers every alternate.
        let best: Link | null = null;
        for (const pronA of a.prons) {
          for (const pronB of b.prons) {
            const kind = classifyRhymePair(pronA, pronB);
            if (kind === "none" || !rhymeKindAllowed(kind, strictness)) {
              continue;
            }
            const strength = rhymePairStrength(pronA, pronB);
            if (
              !best ||
              rhymeKindRank(kind) > rhymeKindRank(best.kind) ||
              (kind === best.kind && strength > best.strength)
            ) {
              best = { a: bucket[x], b: bucket[y], kind, strength };
            }
          }
        }
        if (!best) continue;
        links.push(best);
        const ra = find(bucket[x]);
        const rb = find(bucket[y]);
        if (ra !== rb) parent[rb] = ra;
      }
    }
  }

  // Collect families in first-occurrence order for stable colors.
  const groups = new Map<number, number[]>();
  all.forEach((token, i) => {
    if (!token.eligible) return;
    const root = find(i);
    const group = groups.get(root);
    if (group) group.push(i);
    else groups.set(root, [i]);
  });
  const families: InternalRhymeFamily[] = [];
  const orderedGroups = [...groups.values()]
    .filter((group) => group.length >= 2)
    .sort((a, b) => a[0] - b[0]);
  for (const group of orderedGroups) {
    const members = group.map((i) => all[i]);
    if (
      options.includeEndWordFamilies !== true &&
      members.every((member) => member.isEndWord)
    ) {
      continue;
    }
    const memberSet = new Set(group);
    const familyLinks = links.filter(
      (link) => memberSet.has(link.a) && memberSet.has(link.b),
    );
    const weakest = familyLinks.reduce((worst, link) =>
      rhymeKindRank(link.kind) < rhymeKindRank(worst.kind) ? link : worst,
    );
    const id = families.length;
    for (const member of members) member.familyId = id;
    families.push({
      id,
      kind: weakest.kind,
      colorIndex: id % 8,
      members: members.map(stripScanFields),
      strength: Math.max(...familyLinks.map((link) => link.strength)),
    });
  }

  return {
    families,
    tokensByLine: tokensByLine.map((line) => line.map(stripScanFields)),
    unknownWords: [...unknown].sort(),
    knownTokenCount: all.filter((token) => token.known).length,
    totalTokenCount: all.length,
    truncated,
  };
}

function stripScanFields(token: ScannedToken): InternalRhymeToken {
  const { prons: _prons, eligible: _eligible, ...rest } = token;
  return rest;
}
