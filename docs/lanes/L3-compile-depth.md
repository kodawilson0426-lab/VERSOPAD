# L3 — canvas compile + compile reorder (wave 5)

Base: 1.1.0. No commit/push/version bump.
Files owned/changed only: `src/screens/CanvasScreen.tsx`,
`src/screens/canvasWiring.ts`, `src/screens/LibraryScreen.tsx`,
`tests/wiring-canvas.test.ts`, `tests/wiring-library.test.ts`, this note.
(`libraryWiring.ts` was not in this lane, so the reorder helper is
exported from `LibraryScreen.tsx`; importing `canvasWiring` into the
library would have pulled the canvas graph into cold start.)

## 1. Canvas compile entry (I5 risk: no canvas compile for private)

- Entry points: export menu item (`Compile manuscript/songbook/
  screenplay…`, private adds `— plaintext file`) and a `compile`
  command-palette entry (`buildCanvasCommands`, label via
  `canvasCompileLabel` mirroring `compileSurfaceForDocType` modes).
- Sheet mirrors the library compile sheet: surface blurb, title/
  author/subtitle inputs, format picker from the surface (screenplay
  PDF only), `planCompiledExport` preview (capped at 50 entries),
  Compile/Cancel. Phone-fit inline styles (single column, min-width 0,
  ≥48px inputs/formats/actions, wrapping rows); shared
  `useDialogFocusTrap` — initial focus on Close, Tab cycles, Escape
  closes this sheet only, focus restores. Hardware back closes the
  sheet before leaving the document; closing mid-build is refused
  (backdrop/Escape/back all gated on `compileBusy`).
- Private flow, in order, at both open and build:
  1. `canvasCompileRefusal({isPrivate, locked, unlocked})` — locked
     or session-expired private refuses honestly ("…locked, so it
     can't be compiled. Unlock it here first — nothing was
     compiled."); plain documents always pass.
  2. `flushSave()` so session plaintext is current (failure stops).
  3. Gate again, then `prepareExport(currentFields(), session,
     {mode:"plaintext", explicitPlaintextExport:true})` — plaintext
     comes from the session, in memory only. At open it feeds the
     preview; the sheet is the explicit-confirmation surface and
     nothing leaves the device until the Compile tap. At build the
     payload is re-prepared fresh (never the preview snapshot), so a
     lock/expiry since opening refuses instead of compiling stale
     plaintext; a final gate runs before `shareFile`.
  4. `compileDocumentFromCanvasPayload` strips private/crypto via
     `cleanMetadata` (same as library loaded-row stripping) so
     `buildCompiledExport`'s own private refusal is not tripped by
     cleared plaintext. Stored fields never reach the compiler.
- Honest copy: private sheet shows `canvasCompilePrivateNotice`
  (in-memory only, compiled file readable/not encrypted, nothing
  exported until Compile, locking clears the sheet); success toast
  for private adds "The file is not encrypted."
- Locking (manual/auto/background) clears the sheet, its in-memory
  plaintext document, and title/author/subtitle inputs alongside the
  existing plaintext drop. If lock lands during the share sheet, the
  success toast (which names the file) is suppressed. Closing the
  sheet also drops the document and inputs.
- Compile generators are statically imported in CanvasScreen, which
  already imported `importFromFile` from the same module — no new
  chunk-graph cost; canvas stays lazy.

## 2. Compile-order reorder (I5 risk: no reorder UI)

- Library compile sheet gains a **Compile order** section when more
  than one document is compiling: numbered rows in current order,
  title wrapping with min-width 0, up/down buttons at 44×44px with
  `Move “Title” up/down in compile order` labels. Edge buttons are
  disabled, not hidden (stable tab order); native buttons keep it
  keyboard accessible, and focus follows the moved document (opposite
  direction when the pressed button disables at the edge) so it never
  drops to `<body>` inside the focus trap.
- Pure `moveCompileDocument(docs, index, direction)` (new array on a
  real move, same array on edge/stale no-op, input never mutated) +
  `compileOrderAnnouncement` shown in an `aria-live="polite"` status.
- Order is state, not a copy: reorder replaces `compileSheet.docs`,
  which both the preview memo and `buildCompiledExport` already read,
  so preview and compiled file follow the shown order. Notice resets
  on open/close/build success. Inline styles (the sheet CSS lives in
  `libraryWiring`, outside this lane); focus trap unchanged.

## Tests

- `npx vitest run tests/wiring-canvas.test.ts tests/wiring-library.test.ts`
  → **173/173 pass** (canvas 97, library 76). New: 6 canvas (gate
  matrix incl. expired session, label mapping, private notice,
  payload stripping, palette command plain+private, screen needles:
  session gate, explicit prepareExport at open+build, no stored-fields
  compile path, trap, lock/back clearing) and 5 library (move
  up/down/immutability, edge/stale no-ops, composed order,
  announcement, screen needles: 44px buttons, focus-follow refs,
  aria-live, preview/build reading reordered docs).
- `npx tsc --noEmit` clean.

## Risks / limits

- Not device-verified: canvas sheet share flow, focus trap, reorder
  focus-follow, and lock-during-share need Jane's Note10+ pass.
- Canvas compile is one document (the open one); multi-document
  compile with reorder stays in the library, and private documents
  still cannot join a library bulk compile — compile them from the
  canvas while unlocked, one at a time.
- Opening the sheet materializes cleared plaintext in memory for the
  preview before the Compile tap (the editor already holds it while
  unlocked; nothing persists or shares until Compile). The build
  re-prepares from the session regardless.
- Reorder is up/down buttons only (no drag); very long selections
  scroll the sheet list.
