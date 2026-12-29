/*
 * Shared analysis cache for ToolsHub tab panels.
 *
 * Before the binder split, opening ToolsHub mounted all 19 tabs and
 * the same whole-document analyses ran again and again: the
 * screenplay parse alone (`parseFountain(documentText)`) was called
 * from 19 different sections, each paying a full parse of the same
 * text. Analyses that are pure functions of the document text now go
 * through this cache, keyed by analysis kind + a hash of the text.
 * The stored text is compared on every hit, so a hash collision can
 * never serve another document's result — it just recomputes.
 *
 * The cache is deliberately small and bounded: a handful of recent
 * (kind, text) results, oldest evicted first. It holds derived
 * readings only, never writes to the document, and a changed text
 * is a different key, so stale results cannot outlive an edit.
 */

import { parseFountain, type ScreenplayScript } from "../../screenplay/fountain";

const MAX_ENTRIES = 24;

interface CacheEntry {
  text: string;
  value: unknown;
}

const cache = new Map<string, CacheEntry>();

/* FNV-1a over the text, memoised for the most recent text so the
 * common case (many sections, one document) hashes once. */
let lastHashText: string | null = null;
let lastHash = "";
function textHash(text: string): string {
  if (text === lastHashText) return lastHash;
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  lastHashText = text;
  lastHash = `${text.length}:${(hash >>> 0).toString(36)}`;
  return lastHash;
}

/**
 * Run `compute` for `text` once per (kind, text) and share the
 * result with every later caller asking about the same text.
 */
export function cachedAnalysis<T>(kind: string, text: string, compute: () => T): T {
  const key = `${kind}:${textHash(text)}`;
  const hit = cache.get(key);
  if (hit && hit.text === text) {
    // Refresh recency so the live document's readings stay cached.
    cache.delete(key);
    cache.set(key, hit);
    return hit.value as T;
  }
  const value = compute();
  cache.set(key, { text, value });
  while (cache.size > MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
  return value;
}

/** The screenplay parse, shared by every section that reads it. */
export function cachedParseFountain(text: string): ScreenplayScript {
  return cachedAnalysis("fountain", text, () => parseFountain(text));
}
