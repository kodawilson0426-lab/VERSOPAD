# IC — Small fixes + adoption gaps (2026-12-28 evening)

Scope: G13 G-H1/G-H2 (file_paths, secureStoreReset UI), G10 stats-tick
adoption, G11 global stats/lines rules, G13 G-P1/G-P7 editor.css
duplicate keyframes + vh padding. Files touched only:
`src/components/SyncPanel.tsx`, `src/components/StatsBar.tsx`,
`src/design/global.css`, `src/editor/editor.css`,
`android/app/src/main/res/xml/file_paths.xml`,
`docs/REGISTRATION-CLOUD.md`, `tests/wiring-sync.test.ts`, this note.
No commit/push/version bump/keystore.

## Shipped

1. **file_paths.xml narrowed.** Was `external-path "."` +
   `cache-path "."`; now only `cache-path "shared/"`
   (name `shared_exports`). Verified the sole FileProvider consumer:
   `VersoPadNativePlugin.writeShareFile` writes
   `cacheDir/shared/<timestamp-uuid>/<filename>` (`SHARE_DIR="shared"`)
   for both shareText/shareFile; no other `getUriForFile` in app or
   native mirror; Capacitor core/app only (no camera/filesystem
   plugin needing broader paths). Exports keep working by
   construction (path prefix covers the per-share subdirs).
   Coordinator/IB nit: the plugin comment at writeShareFile still
   says `cache-path "."` — stale comment, not in my files.
2. **REGISTRATION-CLOUD Firebase corrected (G7/G-H1).** Intro no
   longer claims all-free/no-billing; free paths first (WebDAV,
   PocketBase, Drive, Dropbox). Firebase section retitled
   "requires Blaze billing; skip under $0/no-billing": Cloud Storage
   not on Spark (ended Sep 2024 new / Feb 2026 all buckets), Blaze
   pay-as-you-go with billing account linked, no-cost quota in some
   regions is not a free promise, ineligible under $0/no-billing.
   Registration steps kept only under "if Jane explicitly decides to
   link billing anyway" (+ budget alert, region quota check;
   google-services.json noted as unneeded by the REST adapter).
3. **SyncPanel secure-store reset UI (G1/G-H2).** Extracted pure
   helpers `isSecureStoreResetError` + `runSecureStoreReset`
   (exported for tests). Detection matches only SecureStore.kt's
   invalidated/damaged-key messages ("Reset the secure store…");
   generic decrypt failures do not surface it. Card placement:
   prominent at panel top only when a live dav/provider/load/
   setup-needed error matches (latched for the session so the
   success notice doesn't jump when errors clear); otherwise inside
   a collapsed "Advanced — saved credentials" `<details>` (44px
   summary) at the bottom. Armed confirm: idle → armed shows
   consequence copy (credentials/tokens/sessions cleared, re-enter
   required; documents incl. private entries, settings, sync
   history untouched; nothing server-side) with Cancel /
   "Yes, clear saved credentials" (`vp-btn--danger`); handler
   guards `phase === "armed"` so the destructive call is
   unreachable unarmed. Bridge access is defensive:
   `typeof bridge.secureStoreReset === "function"` feature-check via
   namespace; absent → honest setup-needed copy that explicitly
   warns against clearing app data (deletes documents); failure →
   native message preserved + partial-clear honesty ("may already
   be cleared") + documents-untouched. On success real state
   follows: secretSaved flags cleared, loaded WebDAV password
   cleared, Firebase/PocketBase account + connected flags cleared,
   prompting errors cleared, success notice shown. Lane IB landed
   during this lane: bridge `secureStoreReset(): Promise<{reset,
   persistent}>` (browser fallback clears in-memory store) — the
   defensive call is compatible and now hits real behavior.
   Card adopts `.vp-anim-panel-in` (G10 sync adoption, partial).
4. **StatsBar tick + global stats/lines (G10/G11).** Each stat value
   (words/lines/syllables/rhyme families) is re-keyed on its value
   with `.vp-stats-tick`; animation is design-CSS gated
   (no-preference + not data-vp-motion=reduced, duration tokens
   zeroed under reduced). `.vp-stats__value` is now inline-block so
   the transform applies. Global `.vp-stats__bar`: flex-wrap, no
   x-scroll (scrollbar rules removed), row-gap 0, content-max-width
   cap + margin-inline auto; tiny-compact gap shorthand →
   column-gap so wrapping doesn't gain row gap. Global `.vp-lines`:
   `min(38dvh, --app-height*0.38)` + overscroll contain;
   short-height cap likewise `min(52dvh, --app-height*0.52)`.
   **G11 inline overrides in StatsBar.tsx kept** (now byte-identical
   values to global): removing them failed
   `tests/phone-fit.test.ts` tripwire pinning `flexWrap: "wrap"`
   inline (not my file). Retirement = update that tripwire + delete
   inline copies together; comments in StatsBar say so.
5. **editor.css (G13 G-P1/G-P7).** Removed duplicate `.vp-toast`
   animation + `@keyframes vp-toast-in` (global.css owns it,
   reduced-motion gated; editor copy was ungated except kill
   blocks — removal also fixes gating; toast now uses global
   duration/14px rise). Banner keyframes stay local. Bottom
   typewriter padding `40vh` → `calc(var(--app-height,100dvh)*0.4)`
   and short-height `55vh` → `*0.55`: scroll room stays proportional
   to visible height with keyboard open instead of full-screen vh.

## Tests (exact)

- `./node_modules/.bin/vitest run tests/wiring-sync.test.ts
  tests/cross-surface.test.ts tests/phone-fit.test.ts
  tests/sync.test.ts tests/sync-providers.test.ts` → **117/117
  passed** (5 files). wiring-sync 26 (4 new: reset-error detection
  incl. exact native messages + generic-failure exclusion; bridge
  present/absent ×5 shapes/failed incl. partial-clear copy).
- `./node_modules/.bin/tsc --noEmit` → 22 errors, **0 in my files**;
  all in concurrent lanes' mid-edit files
  (`src/screens/CanvasScreen.tsx` 19 unused-import,
  `tests/wiring-library.test.ts` 3). Baseline was stated clean;
  re-verify at checkpoint once those lanes land.
- file_paths.xml parses (ElementTree); global/editor CSS brace
  balance clean. Full suite/APK/device not run (coordinator
  checkpoint; share-sheet + reset + keyboard padding need Jane's
  Note10+ pass).

## Risks / coordinator follow-ups

- Share export after file_paths narrowing: device-verify one
  DOCX/PDF share opens in a target app (static path proof only).
- Reset UI untested on device; invalidation can't be forced
  off-device. Browser-dev path clears in-memory secrets only.
- Stats tick replays on every count change (220ms, translateY 4px);
  if syllable count churns per keystroke it may feel busy — Jane's
  eye verdict; reduced-motion fully gated.
- Editor bottom padding now shrinks with keyboard: last-line
  typewriter room is 40% of visible height; device-check cursor
  visibility above keyboard in portrait + landscape.
- phone-fit tripwire update to retire StatsBar inline overrides;
  plugin `cache-path "."` stale comment (IB/coordinator files).
