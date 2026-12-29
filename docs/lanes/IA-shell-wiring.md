# Lane IA — shell/library wiring (settings, help, reader, inbox)

2026-12-28 evening. Closes G13 gaps **G-S1** (settings/help/reader
unwired), **G-Pr2** (inbox warning not passed in library), and the
library half of **G-T1** (view tabs ≥44px), plus G10 card stagger +
`--vp-spine` adoption in the library grid (G-A2 library row). No
version bump, no commit/push. Files touched only: `src/App.tsx`,
`src/main.tsx`, `src/screens/LibraryScreen.tsx`,
`src/screens/libraryWiring.ts`, `tests/wiring-library.test.ts`, this
note.

## Shipped

1. **Settings store + apply (G-S1).** `main.tsx` applies the shared
   store (`applySettings(getSharedSettingsStore().get())`) before
   first paint, so an explicit graphite/paper/contrast theme never
   flashes the OS palette. `App` subscribes via `useVersoSettings`,
   re-applies on every change, and re-applies on OS
   `prefers-color-scheme` / `prefers-reduced-motion` `change` events
   so theme "system" and effective motion track the OS live. Canvas
   already consumed the same shared store; now theme/font/line-height
   reach every surface through the `<html>` attributes.
2. **Settings + Help entry points.** 44px icon buttons in the G6
   header action slot, beside Commands (Help, Settings, Commands;
   count hides ≤380px as before, header gaps tighten ≤380px so 320px
   phones keep all three). Also palette commands `settings` / `help`.
   Panels swap into each other (Settings→Help, Help→Settings)
   preserving the original invoker for focus restore.
3. **First-run onboarding.** `helpModeOnMount(onboardingDismissed)`
   decides once at library mount: `HelpPanel firstRun` shows only
   while never dismissed. Every exit route (Start writing, X,
   backdrop, Escape, Android back, jump to Settings) persists
   `onboardingDismissed: true`; dismiss is always available, so
   writing is never blocked. Reopening Help from header/palette/
   Settings is `firstRun=false` and resets nothing.
4. **ReaderMode from the library.** Per-document **Read** footer
   action under each card (44px, spine-accented; "Read · locked" for
   private) plus palette `read:<id>` commands. `ReaderMode` is
   `React.lazy` — verified as its own chunk (20.61 kB JS + 18.66 kB
   CSS) out of the entry bundle; the Suspense fallback is a real
   loading screen with a Cancel button, never a trap. Plain
   documents load fresh, then open with live shared `settings`.
   **Private contract:** `readerInputForLibraryDocument` returns a
   locked input only — stored `bodyJson`/`bodyText` are never passed
   (the stored row is not even loaded), crypto metadata is stripped
   to `{private: true}`, `unlockedContent: null` always (unlocked
   plaintext is not available in library context). A document that
   became private between listing and load also opens locked.
5. **Android back + focus restore.** Library registers a back
   handler with App (`registerBackHandler`, additive optional prop);
   `libraryBackAction` closes reader → settings → help → palette,
   and App exits only when nothing is open. Canvas back behavior is
   unchanged. Closing any overlay restores focus to its invoking
   button (first-run dismissal falls back to New document, then
   Help). Ctrl/Cmd-K no longer opens the palette over reader/sheets.
6. **Inbox warning (G-Pr2).** Library `InboxPanel` now receives
   `privateDocumentWarning={LIBRARY_INBOX_PRIVATE_WARNING}` —
   always, not only when private documents exist, because the
   capture surface itself is plaintext local storage.
7. **View tabs ≥44px (G-T1).** `.vp-g6-tab` already had
   `min-height:44px` from G6; now explicit `min-width:44px` +
   centered, pinned by test. (The G13 cross-surface allowlist entry
   `LibraryScreen.tsx:40` is stale — no sub-44 target exists there;
   that test file belongs to another lane.)
8. **G10 adoption in the grid.** Each card sits in a
   `.vp-ia-card-wrap.vp-anim-card-in` wrapper carrying `--vp-i`
   (capped 12) and `--vp-spine` (per-docType `DOC_TYPE_SPINE`) via
   `libraryCardStyle`; the shared reduced-motion-gated stagger
   replaces the local card keyframe inside the wrapper, and the
   spine/type-mark/read-footer key off `--vp-spine`. The grid is now
   `div[role=list]` with `role=listitem` wrappers (DocumentCard's
   `<li>` is another lane's file and has no read-action slot, so the
   Read footer lives in the wrapper).

## Tests (exact)

- `npx vitest run tests/wiring-library.test.ts` → **45/45**
  (35 pre-existing + 10 new IA tests: private reader input never
  carries stored fields/crypto, plain load/race/id-mismatch, back
  priority, onboarding once-only, inbox warning copy + prop, palette
  settings/help/read with generic private title, card style
  spine/stagger caps, tab/read 44px CSS, pre-paint apply + OS
  listeners, panels + lazy reader mounting).
- `npx vitest run tests/settings.test.ts tests/reader.test.ts
  tests/cross-surface.test.ts` → **92/92**.
- `npx tsc --noEmit` → **clean** (a concurrent CanvasScreen lane's
  transient unused-import errors appeared mid-lane and cleared;
  none were in IA files).
- `npx vite build` → succeeds; ReaderMode split into its own chunk.
- Full suite `npx vitest run` → **1000/1000** (23 files; baseline
  was 974, +10 here, rest from concurrent lanes).

## Residual risks / notes for the coordinator

- **Locked-reader copy mismatch:** ReaderMode's locked screen says
  "Unlock it first, then open Reader Mode," but the library path
  never passes unlocked plaintext, so unlocking in JournalHome/
  canvas and returning still shows locked. Honest (nothing leaks),
  but the copy implies a flow that does not exist yet. Fix options:
  reader-lane copy change, or a future lane passing session
  plaintext when `privateSession.isUnlocked(id)` — deliberately not
  done here per the locked-in-library contract.
- First-run help opens at library mount, over the loading state;
  it is dismissible immediately. If Jane prefers after-load timing,
  gate `helpMode` initial state on `loadState === "ready"` (one
  effect) — behavior otherwise identical.
- Inbox warning banner now always shows in the library inbox view.
  If that reads as noise on device, condition it on private
  documents existing — but then plaintext capture has no warning
  before the first private entry is created.
- Read footer adds a 44px row under every card; grid density drops
  slightly vs 0.7.0. Device verdict is Jane's; moving Read into
  DocumentCard (its owner's file) would reclaim the row.
- `MediaQueryList.addEventListener` is assumed (modern Android
  WebView); on a WebView without it, OS changes apply on next
  settings change instead of live. No crash either way.
- Not device-verified: header fit at 320px, sheet/reader feel,
  hardware-back order, and focus restore are logic/CSS-verified
  only. Jane's Note10+ pass remains the gate.
