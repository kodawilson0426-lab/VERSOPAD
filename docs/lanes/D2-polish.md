# D2 QA/polish/performance — lane report (2026-12-28)

Ownership honored: `src/audio/takes.ts`, `tests/audio.test.ts`,
`src/design/{global,tokens}.css`, `vite.config.ts`,
`src/wordlab/wordnet.ts`, `tests/wordlab.test.ts`, this doc. No
screens/components/bridge/android edited, no commit/push, nothing
paid, no external assets, no new dependencies. 0.4.0 untouched
(landed after freeze for the next build).

## 1. Audio ordering flake — fixed deterministically

Root cause: `filterTakes` already tie-broke equal `createdAt` on id,
but ids were bare random UUIDs (`take-<uuid>`), so two takes saved in
the same millisecond listed in random order — "newest first" (and its
test, 581/582 once) flaked whenever saves shared a millisecond.

Fix (`src/audio/takes.ts`): `newTakeId` now returns
`take-<createdAt base36 zero-padded>-<session counter zero-padded>-<random>`,
lexicographically sortable by creation order. The existing
createdAt-desc + id-desc comparator is now a total order that means
"reverse save order" in both stores (memory + IndexedDB share
`filterTakes`). Legacy bare-UUID takes still order deterministically
by id, just not by save order within the same millisecond.

Tests (no sleeps): id monotonicity at a pinned timestamp,
`filterTakes` equal-`createdAt` order identical for forward/reversed
input, 8 rapid saves list in exact reverse save order.
`tests/audio.test.ts` run 3×: **56/56 passed each time**.

## 2. Bundle performance

Baseline `npx vite build` (before): one entry chunk
`index-*.js` **889.27 kB** (gzip 270.99) + `providers` 24.64 kB
(already dynamic) + `web` 0.92 kB; CSS 39.60 kB; chunk-size warning.

Change (`vite.config.ts` only): `manualChunks` groups —
`vendor-react` (react/react-dom/scheduler), `vendor-prosemirror`,
`feature-screenplay`, `feature-board`, `feature-creative`,
`feature-export`. `src/sync` deliberately ungrouped (providers are
behind a dynamic import; grouping would pull them into initial load).

After: entry **357.43 kB** (gzip 105.09), vendor-react 209.37,
vendor-prosemirror 214.12, feature-creative 43.47, feature-export
28.48, feature-screenplay 20.62 (+7.03 CSS split out), feature-board
17.42, providers 24.64 unchanged, web 0.92, runtime 0.09. Total JS
914.83 → 916.56 kB (**+1.73 kB, +0.2%**); no circular-chunk or
size warnings. (Entry later measured 378.35 kB after other lanes'
concurrent landings; chunk structure unchanged.)

Honest scope: this does **not** lazy-load or shrink the APK — all
chunks are modulepreloaded and parsed at startup. It buys smaller
parse units and cache-stable vendor chunks if ever web-deployed.
Real lazy loading needs `import()` in screens (coordinator work);
biggest wins would be SyncPanel (61 kB src), PerformanceStrip,
WordLab, export formats.

## 3. WordNet parse — was blocking, now chunked

Measured on this VM (1.5 shared CPU) against the real
`public/wordnet.tsv` (10,569,032 bytes, 152,921 entries, 145,108
words), 3 runs: `parseLexiconTsv` 893–1055 ms +
`buildLexiconIndex` 577–908 ms = **~1.5–1.9 s uninterrupted
main-thread block** on first thesaurus open. Material, so fixed
rather than documented.

`parseWordNetTsvChunked` (`src/wordlab/wordnet.ts`, same loader API):
parses+indexes in 1000-line steps bounded by an 8 ms budget, yielding
via `scheduler.yield` (fallback `setTimeout(0`) between slices;
chunk indexes merge in file order, so the result is identical to
`buildLexiconIndex(parseLexiconTsv(text))` including bucket order.
`loadWordNetLexicon` uses it; caching/failure semantics unchanged.
Chunked bench: total ~1.8–2.0 s wall (same work, ~90–140 yields;
VM CPU noise makes slice timings unreliable here — slices are
bounded by budget + one 1000-line step by construction).
On-device Note10+ timing still Jane's to feel; the sheet now stays
responsive while loading instead of freezing.

Tests: chunked ≡ sync index (deep equal, same-word-across-chunks
merge), yield count with exhausted budget, small/empty input
resolves with zero yields.

## 4. Accessibility / reduced-motion audit (CSS only)

Already good: `:focus-visible` outline, `prefers-reduced-motion`
(global animation/transition kill + motion tokens zeroed),
`--vp-touch-target: 44px` used by nearly all controls.

Fixed:
- Touch targets below 44px: banner button 40px, save-status retry
  36px, stats retry 36px → `var(--vp-touch-target)`. No sub-44px
  interactive heights remain in `global.css`.
- Keyboard focus on text fields: `.vp-input`/`.vp-canvas__title`
  suppressed outline on `:focus`; added `:focus-visible` outline
  rules that outrank them. `forced-colors: active` focus uses
  `Highlight`.
- `select`/`textarea` now inherit font/color like button/input;
  checkbox/radio get 22px hit area + accent color.
- Reduced-motion also zeroes animation/transition delay.
- Contrast (WCAG ratios computed, text tokens vs bg):
  dark faint #6d7284 3.95:1 → **#868da3** (~5.7:1);
  light faint #8a8fa0 2.64:1 → **#5f6577** (4.75:1);
  light accent #96690e 3.97:1 → **#855c0c** (4.86:1; on-accent text
  5.71:1); light success #2e7d32 4.19:1 → **#27692b** (5.47:1).
  Dark muted/accent/danger/success already ≥6.5:1. Light muted
  (5.11:1) now sits just above faint — hierarchy is thinner in
  light theme, noted not hidden. Section-spine/rhyme hues are
  non-text marks (≥3:1 class) and unchanged.

Not audited (outside ownership): component inline styles
(PerformanceStrip etc.), editor.css, screen-reader semantics/ARIA in
components, actual rendered contrast on device.

## Verification (exact)

- `npx vitest run tests/audio.test.ts` ×3 → **56/56, 56/56, 56/56**.
- `npx vitest run` (full) → **622/622 passed, 18 files**.
- `npx tsc --noEmit` → no errors in D2 files; remaining errors are
  unused imports in `src/components/SyncPanel.tsx` (another lane
  in flight, reported not fixed).
- `npx vite build` → succeeds, sizes above, no warnings.

Not verified: on-device (Note10+) WordNet load feel, chunk parse at
startup, light-theme contrast in hand, mic/take ordering against
real IndexedDB (semantics shared with tested memory store).
