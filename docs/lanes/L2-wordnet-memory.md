# L2 — WordNet transient memory reduction (wave 5, on 1.1.0)

Scope: `src/wordlab/wordnet.ts`, `src/wordlab/lexicon.ts`,
`tests/wordlab.test.ts`, this doc. No commit/push/version bump.
Follow-up to the K4 dictionary audit (retained 47 MB, transient
+154–194 MB, parse 1.5–3.9 s) and G4 interning (~106 → ~47 MB).

## Headline (measured, real asset, Node --expose-gc)

Harness: rolldown bundle of the real parsers, fresh process per
run, heap sampled at 1 ms + at every parse yield; retained =
heapUsed after dropping the source text and double GC, minus
pre-load baseline. Load path fed a 64 KB-chunk web stream (the
fetch shape). VM was contended by concurrent lanes, so times are
ranges; memory figures were stable across runs.

| path | peak heap above baseline | retained | parse time |
|---|---|---|---|
| load, before (text()+split) | +96.5–104.5 MB | 47.5 MB | 2.3–4.9 s |
| load, after (streaming) | **+80.9–83.4 MB** | **42.0 MB** | 1.4–2.0 s |
| chunked text, before | +114.9–125.6 MB | 47.3 MB | 2.6–2.7 s |
| chunked text, after | +102.7–108.1 MB | 41.5 MB | 1.6–1.8 s |
| sync parse+build, before | +191.8–257.4 MB | 47.2 MB | 2.7–4.0 s |
| sync parse+build, after | +192.2–201.2 MB | 41.5 MB | 2.1–2.2 s |

Peak is garbage-inclusive (Node's default heap limit lets V8 defer
collection), so the phone-relevant check is a constrained heap —
same load path under `--max-old-space-size`:

| old-space cap | before | after |
|---|---|---|
| 64 MB | **fatal OOM** ("JavaScript heap out of memory") | completes, 3.5 s, peak +59.4 MB |
| 80 MB | 9.9 s (GC thrash), peak +68.4 MB | 3.0 s, peak +57.0 MB |
| 96 MB | 8.1 s, peak +81.5 MB | 2.9 s, peak +56.9 MB |

Correctness is byte-identical: SHA-256 over every
word/entry/POS/relation list in index order is
`ce46f813ce035afe…` before and after, on all three paths
(145,108 words, 152,921 entries). Spot checks unchanged: happy →
felicitous/glad/well-chosen, hot antonym → [cold], bright related
→ 71 results.

## What changed

1. **Streaming fetch parse** (`wordnet.ts`). `loadWordNetLexicon`
   reads `response.body` with a reader + incremental `TextDecoder`
   and feeds complete lines to one builder; only the current chunk
   plus one partial line are held. The full 10.6 MB text and the
   153k-entry lines array never exist. Lines/CRLF/multi-byte UTF-8
   split across chunks parse exactly as whole-text (tested).
   Fallback to `text()` + chunked scan when there is no body or no
   `getReader` (older WebView, test doubles). Mid-stream failure
   cancels the reader, discards the partial index, resolves
   `{loaded:false}`, and stays retryable — same contract as before.
   The 8 ms slice budget/yield behavior is preserved in both the
   streaming and chunked-text paths (yield-count tests unchanged).
2. **Single-pass builder** (`lexicon.ts`, new exported
   `LexiconIndexBuilder`). Lines are cursor-scanned into fields
   (scratch object, no fields/lines arrays, no per-chunk
   slice/join copy) and indexed directly — no intermediate
   `LexiconEntry[]` that `buildLexiconIndex` then re-normalized
   (the old pipeline normalized every token twice and allocated a
   `Set` per relation list twice). `parseLexiconTsv` and
   `buildLexiconIndex` keep their signatures and semantics on top
   of the same scanner/builder.
3. **Flattened interning.** Interned strings ≥13 chars are stored
   as flat copies (JSON round-trip, fastest exact copy measured:
   23 ms/50k vs 77 ms split/join). V8 sliced strings otherwise
   retain their parent chunk: with streaming, skipping the flatten
   measured retained 52.1 MB instead of 42.0 MB — flattening alone
   is worth 10.0 MB and is what makes streaming a retained win,
   not just a transient one. Correctness never depends on it.
4. **Pending-only intern table.** A string already in the index is
   interned through `byWord` itself; the side table only holds
   relation words mentioned before their headword, relation-only
   words, and POS values. Peak table size on the asset: 39,511
   entries instead of 145k distinct strings. Dropped at `finish()`.
5. **Hash-consed relation lists.** Identical relation lists share
   one frozen array (92,614 of 261,553 non-empty lists in the asset
   are exact duplicates; FNV-1a hash + elementwise confirm, bucket
   only on collision). Exact-size copy before freezing — freezing
   the push-grown token array retained its over-allocated backing
   store and measured +18 MB retained; that trap is commented in
   code. Relation lists in a built index are now frozen/shared:
   read-only data (no consumer mutated them; lookup unchanged).
6. **Normalize fast path.** Already-normalized lowercase ASCII
   tokens (nearly all of the 724k mentions) skip trim/lowercase/
   regex allocation after a proof-shaped scan; anything else takes
   the exact `normalizeWord` path. Tricky-line equivalence
   (uppercase, dup relations, phrases, edge punctuation, extra tab
   fields, CRLF, leading tabs, non-ASCII) is pinned by test across
   builder/chunked/sync paths.

## Tests (exact)

- `./node_modules/.bin/vitest run tests/wordlab.test.ts` —
  **72/72 passed** (67 pre-existing + 5 new: relation-list sharing
  + frozen + single-use builder, tricky-line equivalence across
  paths, streaming with CRLF/UTF-8 split across chunks, no-body
  and no-getReader text() fallback, mid-stream failure retry).
- `./node_modules/.bin/tsc --noEmit` — clean (whole project).

## Residual / not done

- Retained 42 MB is now structural: 152,921 entry objects, 145,108
  bucket arrays, ~169k distinct relation arrays, the byWord map,
  and 145k strings. Cutting it materially means changing the
  `LexiconIndex` representation (typed-array store + lazy entry
  materialization), which breaks the public shape consumers and
  tests use — not a clean in-lane change. Lazy relation indexes
  were considered and rejected: lookup is already a direct map hit,
  there is no secondary index to defer.
- Sync `parseLexiconTsv` still materializes the entry list by
  design (caller-chosen API; the app path streams). Its peak is
  garbage-dominated and roughly unchanged; retained improved.
- Builder-only caches (pending intern table + relation hash cache,
  ~209k map entries combined at peak) are live during parse and
  dropped at `finish()`; they are included in the peak numbers
  above.
- On-device WebView streaming behavior still needs Jane's Note10+
  verdict; the text() fallback covers platforms without it.
