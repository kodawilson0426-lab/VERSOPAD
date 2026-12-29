# L1 — error boundary + lazy failure recovery (wave 5, on 1.1.0)

Scope: `src/App.tsx`, `src/components/ErrorBoundary.tsx` (new),
`tests/error-boundary.test.ts` (new), this doc. No commit/push/version
bump. Closes the K4-perf follow-up: "No error boundary exists anywhere
in the app; a lazy-chunk load failure … blanks that surface."

## What was built

`ErrorBoundary` (class component, the only React mechanism that
catches render throws) plus exported pure helpers
(`classifyError`, `sanitizeErrorDetail`, `errorCopy`) and an exported
`ErrorFallback` surface:

- **Classification:** chunk-load failures (webpack-style "Loading
  chunk", `ChunkLoadError`, "Failed to fetch dynamically imported
  module", Safari's "Importing a module script failed", …) get
  load-failure copy; everything else is a render failure.
- **Honest copy per surface** (library / canvas / panel): states that
  VersoPad deleted or overwrote nothing and autosaved work is still
  saved, and explicitly does *not* promise that keystrokes from the
  last moment before the crash survived.
- **Actions that work:** "Try again" clears the boundary and calls
  `onRetry` to remount; "Back to library" (canvas) navigates away.
  The boundary performs no storage, autosave, session, or network
  calls — recovery is remount only, document data is never touched.
- **Collapsed, sanitized detail:** a `<details>` disclosure (closed
  by default) shows one line with quoted text, URLs, file paths,
  e-mail-like tokens, and long opaque tokens stripped, so writing
  that ended up inside an error message is not displayed. The raw
  error is not console-logged by the boundary either.
- **Surface:** shared graphite/amber tokens via `vp-screen` /
  `vp-state` / `vp-btn` classes, `role="alert"`, focus moves to the
  heading, buttons wrap at phone width, no animation of its own
  (reduced-motion safe; global transition gate still applies).

## Wiring in App.tsx

One boundary per route, because the Reader/panel lazy boundaries live
inside `LibraryScreen`/`CanvasScreen`, which are outside this lane's
files:

- **Library route** wraps `LibraryScreen`, so its lazy ReaderMode and
  SyncPanel failures land here too. Retry remounts the library
  (`key={libraryAttempt}`). No Back button — it is already the root;
  hardware back exits as before.
- **Canvas route** wraps the `Suspense` + lazy `CanvasScreen`, so
  canvas-chunk failure and every lazy panel/Reader inside the canvas
  land here. Retry bumps `canvasAttempt`; Back to library returns to
  the library route. `resetKey={documentId}` clears a caught error if
  a different document is opened under the boundary.
- **Chunk retry actually re-requests:** `React.lazy` caches a rejected
  loader promise, so remounting the same lazy component would rethrow
  the same failure forever. The canvas `lazy()` therefore moved from
  module scope into a `useMemo` keyed by `canvasAttempt`; Retry
  creates a fresh lazy component and a fresh `import()`. The idle
  preload remains a separate `import()` (still exactly two
  `import("./screens/CanvasScreen")` sites; perf-budget tests pin
  this and pass unchanged).
- **Hardware back stays sane:** on catch, the route's registered back
  handler is cleared. A crashed canvas is never asked to flush
  (autosave state untouched) and hardware back falls through to the
  library; a crashed library cannot trap back in a stale overlay
  handler. Remount on Retry re-registers handlers normally.

## Known limits / follow-ups for owners

- A panel/Reader failure inside a screen replaces that whole route,
  not just the panel — the price of App-level wiring within this
  lane's files. `ErrorBoundary` supports `context="panel"` and an
  optional `onBack`, so LibraryScreen/CanvasScreen owners can later
  wrap individual lazy panels for in-place recovery. Note the
  contract in the component header: for a lazy child, `onRetry` must
  recreate the `lazy()` component, and `onBack` must unmount the
  boundary.
- Boundaries do not catch event-handler, async, or effect errors;
  those keep needing their own handling.
- No DOM test environment exists in this repo, so click behavior is
  covered by the state contract + structural App assertions, and
  React's legacy `renderToString` propagates render throws instead of
  engaging boundaries — the caught-state fallback is SSR-tested by
  driving `getDerivedStateFromError` directly. On-device verification
  (force a chunk failure, tap Try again / Back) remains Jane's gate.

## Verification

- `npx vitest run tests/error-boundary.test.ts tests/perf-budget.test.ts`
  — 26/26 passed (15 new: classification, sanitization incl. private
  content stripping, honest copy for all surface/kind pairs, SSR
  fallback with collapsed detail, boundary state, App wiring).
- `npx tsc --noEmit` — no errors in this lane's files. (At final
  check a concurrent lane had `CanvasScreen.tsx` mid-edit with
  unused-import errors; that file is outside L1 and was not touched.)
