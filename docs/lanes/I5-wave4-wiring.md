# I5 — wave-4 wiring (compile sheet, word diffs, inbox→section, barrel leak)

Base: 1.0.0 + wave-4 uncommitted (K1–K4). No commit/push/version bump.
Files owned/changed only: `src/screens/LibraryScreen.tsx`,
`src/screens/libraryWiring.ts`, `src/screens/CanvasScreen.tsx`,
`src/screens/canvasWiring.ts`, `tests/wiring-library.test.ts`,
`tests/wiring-canvas.test.ts`, this note.

## 1. Compile export sheet (K2 follow-up)

- Entry points: **Compile** button in the bulk-select bar (selection)
  and on every document card (single doc, incl. private — tapping a
  private card gives the honest refusal, not a silent absence).
- Planning is pure in `libraryWiring.planCompileSelection(orderedDocs,
  selectedIds)`; compile order is library display order
  (`sortedDocuments`), shown in the preview — no reorder UI yet.
  - Single doc: mode from its docType (novel/journal/general →
    manuscript, song/poem → songbook, screenplay → screenplay).
  - Bulk all song/poem → songbook; other bulk → manuscript.
  - **Private docs are skipped with a count** in bulk (sheet + result
    notice), never loaded, never plaintext. All-private / single
    private refuses: "aren't compiled from the library … export from
    the document screen after unlocking. Nothing was compiled."
  - Screenplays in a multi-selection are skipped with a count
    (one script at a time; no silent flattening into chapters).
  - Loaded rows re-checked via `compileDocumentsFromLoaded`: a doc
    that became private between listing and loading is dropped whole
    (counted); plain rows have private/crypto keys stripped before
    the compiler sees them. `buildCompiledExport`'s own private
    refusal remains the backstop.
- Sheet (`vp-sheet` host pattern): blurb + formats from
  `compileSurfaceForDocType(surfaceDocType)`, title/author/subtitle
  inputs, format picker (screenplay = PDF only), plan preview from
  `planCompiledExport` (entries: label, in-contents, fresh-page,
  source doc; capped at 50 rows + "…and N more"), skip/load-failure
  notices, compile/cancel. Preview entries are memoized on
  docs+mode only — title keystrokes never re-parse bodies.
- Build: `buildCompiledExport` → binary share via existing
  `shareFile({filename, mimeType, base64: bytesToBase64(file.bytes)})`
  (new `bytesToBase64` in libraryWiring). Shared=false and build
  errors stay in the sheet; success closes with a notice carrying
  skip counts.
- Phone-fit: scoped `.vp-i5-compile*` CSS in `LIBRARY_RESPONSIVE_CSS`
  (flex-wrap, min-width 0, ≥48px inputs/formats/actions, reduced
  motion), card actions now wrap. Focus: shared
  `useDialogFocusTrap` (creative/panelUi, same as Settings/Help) —
  initial focus on Close, Tab cycles, Escape closes this sheet only,
  focus restores to the invoker. Hardware back:
  `libraryBackAction` gains `compileOpen`/`close-compile`, ranked
  above bulk-select so back closes the sheet and keeps the selection;
  closing mid-build is refused (backdrop/Escape/back all gated).
- Compile generators load via dynamic `import("../components/importExport")`
  on sheet open (type-only static import), so they stay out of the
  library initial graph: build shows `importExport-*.js` 21.23 kB as
  a lazy chunk.

## 2. History word diffs + inbox→section (K3 follow-ups)

- `HistoryPanel wordDiffs`: `snapshotWordDiffs` memo beside
  `snapshotDiffs`, identical gate (`gates.canSnapshot` + history tab
  open) — private documents pass neither map and bodyText never
  reaches the plaintext snapshot store. Per-snapshot try/catch like
  diffSummaries.
- New canvas **Ideas** tool tab (lazy `InboxPanel`, same store as the
  library inbox): capture/archive/reopen/delete mirror the library;
  `onConvertIdeaToSection` wired only when the open document is
  **not private** — private targets omit the action and show an
  honest note (ideas are plaintext, outside the encryption).
  Section-kind options/default come from the open docType
  (`ideaSectionKindOptions`/`defaultIdeaSectionKind` in canvasWiring).
- Conversion orchestration is pure/testable in canvasWiring:
  `convertIdeaToSectionWithReopen` refuses private targets *before*
  `convertToSection` marks the idea; insert failure (false or throw)
  reopens the idea before surfacing the error.
  `appendIdeaSectionToBodyJson` appends the payload as a new final
  section (label preserved, lines → paragraphs, existing nodes
  untouched; null on non-sectioned body / id collision). Canvas
  applies it through `applyBody` (restore/reorder path), so autosave
  and analysis follow; toast confirms kind + label.
- Inbox store creation failure (storage unavailable) shows the same
  honest unavailable state as the library instead of crashing canvas.

## 3. libraryWiring barrel leak (K4 follow-up)

`libraryWiring.ts` now imports `parseFountain` from
`../screenplay/fountain` and `toVersoPadDocument` from
`../screenplay/verso` directly; no `../screenplay` barrel import
remains in library code (CanvasScreen/canvasWiring still use the
barrel — canvas is lazy, out of scope here).

Build verification (`npm run build`, this lane's tree): initial graph
in `dist/index.html` is entry 284,248 B + rolldown-runtime 299 +
vendor-react 217,545 + Capacitor dist 7,798 + panelUi 27,942 =
**537,832 B initial JS**, initial CSS 55,722 B (K4 after: 534,608 /
62,959 — JS +3,224 B is this lane's sheet/planning code; CSS fell
because screenplay CSS left the initial sheet). `ScreenplayView`
chunk (0.06 kB stub) and `.vp-screenplay` CSS (now only in
`CanvasScreen-*.css`) are **not** in the initial graph. Vite still
warns `INEFFECTIVE_DYNAMIC_IMPORT` for ScreenplayView because
CanvasScreen statically imports the screenplay barrel — that now
only affects the lazy canvas chunk, not cold start.

## Tests

- `npx vitest run tests/wiring-library.test.ts tests/wiring-canvas.test.ts tests/perf-budget.test.ts`
  → **173/173 pass** (library 71, canvas 91, perf-budget 11 against
  the fresh dist). New: 11 library (mode matrix, bulk songbook/
  manuscript + order, private skip count, honest refusals,
  screenplay skip, became-private drop + key stripping, base64
  round-trip, back-action ranking, screen wiring needles, direct
  imports, CSS) and 7 canvas (append shape, append refusals,
  convert success, reopen on false/throw, private refusal before
  conversion, kind options, screen wiring needles).
- `npx tsc --noEmit` clean; `npm run build` clean (one pre-existing
  ineffective-dynamic-import warning, above).

## Risks / limits

- Not device-verified: sheet share flow, focus trap, Ideas tab, and
  word-diff rendering need Jane's Note10+ pass.
- Compile order is library display order (pinned first); preview is
  the truth, but there is no reorder/binder UI for compile yet.
- Idea→section appends at the end via editor remount (`applyBody`),
  so it is not one undo step and cursor position resets — same
  trade-off as restore/reorder. Payload tags are not merged into
  document metadata.
- Private compile still has no canvas compile surface: refusal
  points at document-screen export (existing DOCX/PDF/EPUB), which
  is true but is not book-shaped compile. A canvas compile sheet
  behind `prepareExport` is the follow-up if Jane wants it.
- Bulk compile loads eligible bodies sequentially (bulk-export
  pattern); very large selections compile synchronously on tap —
  generators are the K2 cost, unchanged.
