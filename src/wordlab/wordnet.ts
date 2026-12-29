// VersoPad Word Lab thesaurus loader (stream S1, phase 2).
//
// Dataset: public/wordnet.tsv, compiled by reference/wordnet_compile.py
// from the Princeton WordNet 3.1 database (license verified from the
// data files themselves; notice in public/wordnet-LICENSE.txt and in
// the TSV header comments, as the license requires on all copies).
// Vite copies public/ into the bundle root, so the asset is served at
// /wordnet.tsv in browser dev and inside the Capacitor APK alike.
//
// Loading is lazy (nothing is fetched until a thesaurus mode is first
// opened), cached as a single in-flight/resolved promise, and honest
// on failure: a failed fetch resolves to an empty index with
// loaded:false — never a throw into the UI, never invented results —
// and clears the cache so a later open can retry.
//
// Memory (lane L2): the response body is streamed and parsed line by
// line into one LexiconIndexBuilder, so the full 10.6 MB text and a
// 153k-entry lines array are never held alongside the growing index
// (the previous response.text() + split pipeline peaked at
// +96–126 MB above baseline in Node; see
// docs/lanes/L2-wordnet-memory.md for before/after numbers). Where
// a body stream is unavailable (older WebView, test doubles), the
// loader falls back to text() + the same chunked line scan.

import {
  LexiconIndexBuilder,
  buildLexiconIndex,
  lexiconPos,
  lookupRelation,
  type LexiconIndex,
  type LexiconLookupOptions,
  type LexiconRelation,
  type LexiconResult,
} from "./lexicon";
import type { WordLabMode } from "./modes";

export const WORDNET_URL = "/wordnet.tsv";

export interface WordNetLoadResult {
  index: LexiconIndex;
  /** False when the asset could not be fetched/parsed; index is empty. */
  loaded: boolean;
  /** Unique words in the index (0 when not loaded). */
  entryCount: number;
}

export interface WordNetLoadOptions {
  url?: string;
  /** Injectable for tests; defaults to the global fetch. */
  fetchFn?: typeof fetch;
}

const EMPTY_RESULT: WordNetLoadResult = {
  index: buildLexiconIndex([]),
  loaded: false,
  entryCount: 0,
};

let cached: Promise<WordNetLoadResult> | null = null;

// ---------------------------------------------------------------------------
// Chunked parse+index (D2 performance, L2 memory)
//
// Measured 2026-12-28 on the build VM (1.5 shared CPU) against the real
// 10,569,032-byte asset: the original parse+index was ~1.5–1.9 s of
// uninterrupted main-thread work on first thesaurus open (152,921
// entries, 145,108 words). A Note10+ WebView single thread is not
// faster than that. So the load path parses and indexes in slices
// bounded by a time budget, yielding to the event loop between
// slices: the sheet stays responsive (spinner animates, taps land)
// while the index builds. Result is identical to
// buildLexiconIndex(parseLexiconTsv(text)) — same entries, same order
// within each word bucket (lines are fed to one builder in file
// order). L2 removed the transient memory the old pipeline stacked
// on top of the index: no lines array, no per-chunk slice/join copy,
// no intermediate entry list, and (on the fetch path) no full text.
// ---------------------------------------------------------------------------

export interface ChunkedParseOptions {
  /** Max main-thread milliseconds per slice before yielding. */
  budgetMs?: number;
  /** Lines parsed per inner step (budget is checked between steps). */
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
 * Parse + index lexicon TSV without blocking the UI thread for the
 * whole asset. Yields between time-budgeted slices; never yields
 * before the first slice, so small inputs resolve in one slice.
 * Scans with a cursor — the text is the only large allocation, and
 * only because the caller already holds it; the fetch path below
 * streams instead and never materializes it.
 */
export async function parseWordNetTsvChunked(
  text: string,
  options: ChunkedParseOptions = {},
): Promise<LexiconIndex> {
  const budgetMs = options.budgetMs ?? 8; // half a 60fps frame
  const linesPerStep = Math.max(1, options.linesPerStep ?? 1000);
  const yieldFn = options.yieldFn ?? defaultYield;
  const builder = new LexiconIndexBuilder();
  let sliceStart = performance.now();
  let start = 0;
  for (;;) {
    // One inner step: up to linesPerStep lines, cursor-scanned.
    let done = false;
    for (let i = 0; i < linesPerStep; i++) {
      const newline = text.indexOf("\n", start);
      if (newline === -1) {
        builder.addLine(text.slice(start));
        done = true;
        break;
      }
      builder.addLine(text.slice(start, newline));
      start = newline + 1;
    }
    if (done) return builder.finish();
    if (performance.now() - sliceStart >= budgetMs) {
      await yieldFn();
      sliceStart = performance.now();
    }
  }
}

/**
 * Stream a response body into the builder line by line. Only the
 * current network chunk plus one partial line are ever held; the
 * decoder is incremental, so multi-byte characters and CRLF pairs
 * split across chunks parse exactly as in the whole-text path.
 * Yields on the same 8 ms budget as the chunked text parse, so a
 * single huge chunk cannot block the sheet either.
 */
async function parseWordNetStream(
  body: ReadableStream<Uint8Array>,
): Promise<LexiconIndex> {
  const builder = new LexiconIndexBuilder();
  const reader = body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let sliceStart = performance.now();
  let linesSinceCheck = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      let lineStart = 0;
      let newline = buffer.indexOf("\n", lineStart);
      while (newline !== -1) {
        builder.addLine(buffer.slice(lineStart, newline));
        lineStart = newline + 1;
        linesSinceCheck += 1;
        if (linesSinceCheck >= 1000) {
          linesSinceCheck = 0;
          if (performance.now() - sliceStart >= 8) {
            await defaultYield();
            sliceStart = performance.now();
          }
        }
        newline = buffer.indexOf("\n", lineStart);
      }
      // Keep only the partial line; the consumed prefix (and the
      // chunk it came from) becomes garbage here, not retained.
      buffer = lineStart === 0 ? buffer : buffer.slice(lineStart);
      if (done) break;
    }
  } catch (error) {
    // Honest failure upstream; stop pulling bytes we will not use.
    await reader.cancel().catch(() => undefined);
    throw error;
  } finally {
    reader.releaseLock();
  }
  // Final line without a trailing newline (empty buffer is a no-op).
  builder.addLine(buffer);
  return builder.finish();
}

/**
 * Load (once) and index the bundled WordNet thesaurus. Concurrent and
 * repeat callers share the same promise. Failure resolves to
 * {loaded:false, empty index} and is NOT cached, so retry is possible.
 */
export function loadWordNetLexicon(
  options: WordNetLoadOptions = {},
): Promise<WordNetLoadResult> {
  if (cached) return cached;
  const fetchFn = options.fetchFn ?? fetch;
  const url = options.url ?? WORDNET_URL;
  cached = (async (): Promise<WordNetLoadResult> => {
    try {
      const response = await fetchFn(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      // Stream when the platform supports it; a body without
      // getReader (older WebView) falls back to text() rather than
      // failing a load that would otherwise work.
      const body = response.body;
      const index =
        body && typeof body.getReader === "function"
          ? await parseWordNetStream(body)
          : await parseWordNetTsvChunked(await response.text());
      if (index.size === 0) throw new Error("empty lexicon asset");
      return { index, loaded: true, entryCount: index.size };
    } catch {
      cached = null; // honest failure, retryable
      return EMPTY_RESULT;
    }
  })();
  return cached;
}

/** Test hook: forget the cached load so the next call refetches. */
export function resetWordNetCache(): void {
  cached = null;
}

// ---------------------------------------------------------------------------
// UI mode helpers
// ---------------------------------------------------------------------------

/** Thesaurus modes backed by the lexicon (vs word-list modes). */
export function isThesaurusMode(
  mode: WordLabMode,
): mode is LexiconRelation {
  return mode === "synonym" || mode === "antonym" || mode === "related";
}

/**
 * Dispatch a Word Lab mode against the lexicon. Thesaurus modes return
 * relation results; word-list modes (alliteration/pattern/saved) are
 * not lexicon queries and return [] here — feed those modes
 * lexiconWords(index) or saved/harvested words instead.
 */
export function lookupThesaurusMode(
  index: LexiconIndex,
  mode: WordLabMode,
  word: string,
  options: LexiconLookupOptions = {},
): LexiconResult[] {
  if (!isThesaurusMode(mode)) return [];
  return lookupRelation(index, word, mode, options);
}

export interface ThesaurusSummary {
  word: string;
  pos: string[];
  synonyms: LexiconResult[];
  antonyms: LexiconResult[];
  related: LexiconResult[];
  /** True when the lexicon knows the word at all. */
  known: boolean;
}

/** All three relations + parts of speech for one word, one call. */
export function thesaurusSummary(
  index: LexiconIndex,
  word: string,
  options: LexiconLookupOptions = {},
): ThesaurusSummary {
  const pos = lexiconPos(index, word);
  return {
    word,
    pos,
    synonyms: lookupRelation(index, word, "synonym", options),
    antonyms: lookupRelation(index, word, "antonym", options),
    related: lookupRelation(index, word, "related", options),
    known: pos.length > 0,
  };
}

/**
 * Every word/phrase in the lexicon, alphabetical — the word list that
 * feeds alliteration/pattern modes when no saved/harvested list is at
 * hand. 145k entries: call once per sheet open, not per keystroke.
 */
export function lexiconWords(index: LexiconIndex): string[] {
  return [...index.byWord.keys()].sort();
}
