# K4 — performance / bundle audit + fixes (wave 4, on 1.0.0)

Scope: `vite.config.ts`, `src/App.tsx`, `src/main.tsx` (audited, no
change), this doc, `tests/perf-budget.test.ts`. No feature removal,
no size-limit chasing (Jane: no size limit) — cold-start parse/load
only. All numbers measured 2026-12-28 on the build VM; other lanes
were editing concurrently (creative/export/journal/screenplay), so
absolute totals drift, initial-load deltas are the signal.

## Headline

Cold start always lands on the library, but the entry statically
imported the canvas, so the initial load graph (entry script +
modulepreload + stylesheets in `dist/index.html`) was:

| | before (1.0.0) | after K4 | delta |
|---|---|---|---|
| initial JS | 921,087 B | 534,608 B | −386,479 (−42.0%) |
| initial JS gzip | 282,290 B | 163,508 B | −118,782 (−42.1%) |
| initial CSS | 76,310 B | 62,959 B | −13,351 (−17.5%) |
| entry chunk | 368,784 B | 288,672 B | −80,112 |
| initial files | 8 JS + 2 CSS | 6 JS + 2 CSS | |

Total JS+CSS across all chunks is roughly unchanged (~1.27 MB;
+19,907 B in the measured builds, attributable to concurrent lane
edits, not this change). Nothing was removed — canvas/editor code
moved behind a lazy boundary and is idle-preloaded (below).

## Fixes applied

1. **`src/App.tsx`: CanvasScreen is `React.lazy`.** It was a static
   import, dragging ProseMirror (214,129 B), editor, Word Lab,
   board/screenplay logic, and canvas CSS (13,384 B) into cold
   start. Step measured alone: initial JS 921,087 → 556,203 B.
   - Idle preload: after the library paints, `requestIdleCallback`
     (3 s timeout; `setTimeout` fallback) dynamically imports the
     canvas chunk so the first document open normally never waits.
     The preload is a *separate* `import()` from the `lazy()` loader
     and swallows failure, so a failed preload cannot wedge
     React.lazy's cached promise; opening retries fresh.
   - Suspense fallback reuses the canvas's own loading state
     verbatim (`vp-screen`/`vp-state`/`vp-spinner`, "Opening your
     document…"), so an early open looks identical to today.
   - Hardware back during canvas-chunk load (no handler registered
     yet) now returns to the library instead of exiting the app.
     No edits can exist before the canvas mounts, so nothing needs
     flushing.
2. **`vite.config.ts`: directory `manualChunks` groups removed,
   vendor-only `codeSplitting` groups.** The D2 feature-*
   (screenplay/board/creative/export) groups hurt two measured ways:
   - Whole-feature preload: the library touching one module
     (`board/binder` via BinderPanel, `screenplay/fountain` via
     libraryWiring, the `export` barrel) pulled each full feature
     chunk into the initial modulepreload list and defeated
     tree-shaking (export docx/pdf/epub generators were initial;
     they now sit in the canvas chunk where they're used).
   - Recursive dependency capture: rolldown groups include
     dependencies recursively by default, so `feature-creative`
     swallowed React core (18,040 B source) and `src/icons.tsx`,
     and `vendor-react` imported React *from* feature-creative.
   Now: `vendor-react` (react/react-dom/scheduler, 217,545 B,
   contains React core — asserted by test) and
   `vendor-prosemirror` (214,129 B) at priority 30 with
   `includeDependenciesRecursively: false`; app code splits by the
   real import graph. Step measured: initial JS 556,203 → 530,977 B (534,608 B at final build after a concurrent screenplay-lane edit grew fountain)
   and React core back in vendor-react. `src/sync` remains
   ungrouped (providers behind dynamic import, as before).

## Audit findings (no change; owners noted)

### Lazy boundaries inventory (after K4, chunk sizes)
Real, load-on-use: CanvasScreen ~191.2 kB + CSS 13,384;
vendor-prosemirror 214,129; SyncPanel ~76.5 kB; sync providers
39,593 (dynamic import inside SyncPanel); PerformanceStrip ~55.7 kB
(audio music/recorder/metronome/beatPlayer/peaks inside);
ReaderMode ~21.8 kB + CSS 18,662; BoardView ~10.8 kB; EntityPanel
~13.9 kB; HistoryPanel ~9.2 kB; audio takes 9,199 / beatStore 6,356
/ takeCrypto 7,648 (dynamic imports in CanvasScreen).
Partial: BoardView/EntityPanel/HistoryPanel/ScreenplayView defer
only component code — CanvasScreen statically imports the
`board`/`screenplay`/`creative`/`export` barrels, so their logic
loads with the canvas. Acceptable now that the canvas itself is
lazy; splitting further is CanvasScreen-owner work.
Leak: `ScreenplayView` (2,031 B + CSS 2,095 B) is in the initial
graph because `libraryWiring.ts` imports `{ parseFountain,
toVersoPadDocument }` from the `../screenplay` barrel, which
re-exports the component. Coordinator fix: import from
`../screenplay/fountain` / `../screenplay/verso` directly; saves
4,126 B initial and makes that boundary real. (CanvasScreen.tsx:214
comment referencing feature-screenplay is also stale now.)

### Dictionary assets (measured in Node, real parsers via rolldown bundle)
Both already lazy on first use, chunked with 8 ms slices, single
cached promise, failures not cached. No preload (asserted by test).
- wordnet.tsv 10,569,032 B: parse+index sync 2.9–3.9 s on the
  contended VM (D2 recorded 1.5–1.9 s uncontended), chunked
  2.2–3.4 s wall; retained heap 47.1 MB (145,108 words); transient
  pre-GC heap +154–194 MB during parse.
- cmudict.tsv 3,590,767 B: parse sync 114–211 ms, chunked
  122–490 ms; retained 11.3 MB (125,259 words).
- Both loaded together ≈ 58.4 MB retained. On low-RAM devices the
  wordnet transient peak is the risk; chunking keeps the UI
  responsive but does not reduce peak. Wordlab-owner options if
  Jane's device verdict shows pressure: stream-parse without
  retaining the full text/lines array, or drop the index when the
  sheet closes. Not changed here (outside K4 files).

### Cold-start path
`main.tsx` is lean: settings pre-paint (no theme flash) + global
CSS + App. No change. Remaining initial weight is library-real:
entry 288,672 B (bridge, libraryWiring, LibraryScreen,
export/index, journal/session+crypto, responsive, settings, icons),
vendor-react 217,545, fountain 18,263 (library import feature),
Capacitor core 7,798, ScreenplayView leak above, CSS 62,959.
Further candidates for the LibraryScreen owner, in order:
dynamic-import the export barrel on import/export action
(export/index is 35,587 B source in entry); lazy
SettingsPanel/HelpPanel/CommandPalette (~31 kB source combined;
Binder/Journal/Inbox panels render on the library home, leave
them). No preload hints added — in the APK all assets are local,
so `modulepreload` beyond Vite's own graph would be dishonest.

### Render hot spots
None provable in K4 files. App's visualViewport handler writes a
CSS variable directly (no setState per resize); settings
subscription re-renders the shell only on user/OS change. Canvas
decoration cost was already addressed in G-lanes (100k-word
95 → ~5 ms per STATE).

## Budgets
`tests/perf-budget.test.ts` (11 tests): structural lazy-boundary
assertions plus, when `dist/` exists, initial JS ≤ 580,000 B,
initial CSS ≤ 70,000 B, entry ≤ 320,000 B, heavy lazy chunks and
dictionary assets absent from the initial graph, React core only in
vendor-react. Caps are measured-after + ~9–11% headroom. A stale
`dist/` failing these means rebuild and re-measure — do not raise
caps silently.

## Risks / open items
- First document open before idle preload completes shows the
  (identical) loading state briefly; chunk is a local APK asset.
- No error boundary exists anywhere in the app; a lazy-chunk load
  failure (corrupt install / dev server) blanks that surface.
  Hardware back still escapes to the library from the canvas route.
  Recommend a shell-level boundary as coordinator work — all lazy
  panels share this exposure, not just the canvas.
- Idle preload parses ~405 kB (canvas + ProseMirror) on the main
  thread during library idle; `requestIdleCallback` keeps it off
  the critical path, the 3 s timeout can force it during use on a
  busy device. One-line disable in App.tsx if Jane's device verdict
  shows library jank.
- On-device cold-start timing still needs Jane's Note10+ verdict;
  VM numbers are parse/load bytes, not device milliseconds.
