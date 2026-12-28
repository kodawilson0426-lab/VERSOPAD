# C3 Hardening + release verify + PocketBase package — lane report (2026-12-28)

Ownership honored: `src/editor/**`, `src/screens/CanvasScreen.tsx`,
`src/screens/canvasWiring.ts`, `server/**` (new),
`tests/wiring-canvas.test.ts`, this doc, `docs/RELEASE.md`.
No App/Library/bridge/android/sync/wordlab files edited. No commit,
no push, nothing paid, no external assets, no new dependencies, and
**no release keystore or password was created** (unsigned verify
only; signing stays Jane's secure-entry step per `docs/RELEASE.md`).

Closes the three I2 flags: execCommand insert hack, last-jumped-to
active-section pin, missing make-private.

## 1. Editor handle: insertTextAtCursor + onCursorSectionChange

- `src/editor/operations.ts` (pure, headless-testable):
  - `insertTextTransaction(state, text)` — replaces the selection in
    one transaction (one undo step); `\n` becomes a hard_break
    (same semantics as find/replace); inserted text inherits stored
    marks or marks at the selection start; cursor lands after the
    inserted text; empty text returns null (refused no-op).
  - `cursorSectionId(state)` — section containing the selection
    anchor; never guesses (NodeSelection of a section reports that
    section; between-sections reports the following/last section;
    sectionless doc returns null).
- `src/editor/Editor.tsx`:
  - Handle gains `insertTextAtCursor(text): boolean` (dispatch +
    focus; false when unmounted/empty so callers keep the copy
    fallback) and `getCursorSectionId()`.
  - Prop `onCursorSectionChange?: (sectionId: string | null) => void`
    fires on mount and whenever the cursor's section changes
    (typing, tapping, jumps, undo, insert). Latest closure via ref,
    no EditorView recreation; change-only (deduped by last reported
    id). A successful insert fires `onChange`, so autosave/analysis
    follow exactly as for typed text.
  - Exported from `src/editor/index.ts` (handle/prop types +
    `cursorSectionId`/`insertTextTransaction`).
- Canvas: local `insertTextAtCursor` now delegates to the editor
  handle — **the `document.execCommand("insertText")` path and the
  DOM-range restore are gone**. Because the ProseMirror-state
  selection survives focus moving to a sheet/palette (the DOM
  selection does not), Word Lab insert and clip insert land at the
  real cursor even after the sheet took focus. Copy fallback + toast
  unchanged when insert returns false. `captureEditorSelection`
  remains only for clip capture, which reads the selected text.
  `onCursorSectionChange` drives `activeSectionId`, so the
  **PerformanceStrip take pin follows the cursor**, not the last
  jump/board/flow tap (jumps still move the cursor, so they still
  move the pin). Null reports keep the previous pin.

## 2. Canvas privacy completion (Details tab → Privacy section)

- **Make private** (non-private docs): passphrase + confirm, live
  `assessPassphrase` strength line (warns, never blocks), no-recovery
  warning, "library shows Private entry" note. Flow: validate pair
  (`canvasWiring.validatePassphrasePair` — empty/mismatch hard-stop)
  → `flushSave()` (abort if the doc cannot be saved first) →
  `prepareMakePrivate(currentFields, passphrase, privateSession)`
  (encrypts current doc, session adopts plaintext so editing
  continues unlocked, stored title is "Private entry") →
  `saveDocument(payload)` immediately. On save failure the session
  adoption is dropped via `privateSession.lock(id)` (the canvas lock
  listener ignores it while `isPrivateRef` is still false, so the
  screen is untouched) and the error says the doc is still plain
  text. On success: `isPrivate` flips, analysis plaintext + snapshot/
  entity lists leave the screen, analysis opt-in resets (fresh
  explicit opt-in required), passphrase fields cleared.
- **Change passphrase** (unlocked private docs): new + confirm, same
  validation/strength. Flow: `flushSave()` first so the session
  plaintext being re-encrypted includes every on-screen edit →
  guards (stored entry present + private, session still unlocked) →
  `prepareChangePassphrase({stored, newPassphrase, confirmPassphrase,
  session})` → save immediately. If that save fails, the error is
  exact: new passphrase is set for the session, keep the app open and
  save again to finish, stored entry still opens with the old
  passphrase until a save succeeds (document marked unsaved so the
  next autosave completes it). Success toast notes old backups still
  need the old passphrase. Weak new passphrase warned in the toast.
- **Delete pre-privatization plaintext** (both states, explicit +
  confirmed): counts of *this document's* snapshots, clips captured
  from it, and people/places are read directly from the stores
  (counts only; the private-gated list refreshers still hide the
  lists themselves) and shown on the button. First tap arms an
  inline confirm naming the exact counts, permanence, "this document
  only", and that sourceless clips are kept. Confirm re-plans from
  live store lists (`canvasWiring.planPlaintextCleanup` — other
  documents' items and sourceless clips are never included),
  deletes item by item (entities via `removeForDocument`, which is
  doc-scoped), and reports the honest deleted count; partial failure
  surfaces as an error with counts, never a success toast.
- Command palette: `make-private` (non-private), `change-passphrase`
  (private), `cleanup-plaintext` (both; arms the confirm when counts
  > 0) — all open Details. Private command gating otherwise
  unchanged (no snapshot/capture commands for private docs).
- Lock events also clear the privacy form fields/error/confirm/counts.
  Passphrase fields clear after every attempt, like unlock.
- Not added, deliberately: remove-privacy (not in C3 scope; session
  helper exists when a surface wants it).

## 3. Unsigned release build verify

Command (JDK 21 env per `docs/lanes/L1-toolchain.md`, from
`android/`): `./gradlew :app:assembleRelease --offline`. Signing line
in every run, exactly as designed: `VersoPad release signing: not
configured — release builds will be UNSIGNED until Jane provides
keystore credentials (see docs/RELEASE.md).` No keystore/password
created or touched; `android/**` not edited (C2 owns it).

Attempts: (1) offline FAILED `:app:compileReleaseKotlin` — C2
in-flight plugin referenced `HttpBridge` before it landed;
(2) offline FAILED same task, one error
`VersoPadNativePlugin.kt:1628:31 Unsupported escape sequence`
(`\$`/`\-` in `HTTP_HEADER_NAME_REGEX`; C2 fixed to `\\$`/`\\-`);
(3) offline FAILED `:app:mergeReleaseNativeLibs` — three AndroidX
jars uncached for offline mode (release classpath had never resolved
in this Gradle cache; no dependency changed); (4) online
`assembleRelease` to warm the cache — **BUILD SUCCESSFUL 2m 53s**,
`:app:minifyReleaseWithR8` ran (minify + shrinkResources, no
missing-class errors); (5) offline again — **BUILD SUCCESSFUL 24s**.

Artifact: `android/app/build/outputs/apk/release/app-release-unsigned.apk`,
**6,639,583 bytes** (~6.3 MiB); `apksigner verify` → `DOES NOT
VERIFY / Missing META-INF/MANIFEST.MF`, i.e. genuinely unsigned and
uninstallable until Jane configures signing (external credentials
only, per `docs/RELEASE.md`, updated with this evidence). R8
`mapping.txt` (6,691,905 bytes) + usage/seeds/resources in
`android/app/build/outputs/mapping/release/`. No proguard/gradle fix
was needed. Caveat: APK web assets predate current `src/` until the
coordinator's next `cap sync`, so this verifies the native/R8/
signing pipeline, not the latest canvas code; minified on-device
smoke test still owed (RELEASE.md checklist).

## 4. PocketBase server package (`server/`, new)

Per S9 §5. No secrets, no real endpoints, binary fetched at deploy
time (never committed), no client code this phase.

- `server/README.md` — security model (ciphertext only, passphrase
  never reaches the server), plain-binary and Docker setup, schema
  application + verification, backups/upgrades, operator hardening
  checklist. Deliberately pins no version number: operator pins an
  exact PocketBase release and verifies its official checksum at
  deploy time.
- `server/schema.md` — **authoritative schema**: built-in `users`
  auth + one `bundles` collection (user relation, deviceId,
  formatVersion, bundleCreatedAt, ciphertext file ≤128 MiB matching
  the client bundle cap, contentHash, version counter; unique index
  on user; owner-only list/view/create/update/delete rules). No
  plaintext/title/passphrase field exists. `documents_enc`
  per-document sync documented as future design only, gated on
  key-management + security review — not created.
- `server/pb_schema.json` — same `bundles` schema in PocketBase
  collection-import shape (convenience; README/schema require
  diffing the import against `schema.md`, especially rules/index,
  and verifying with a second account). JSON validated.
- `server/Dockerfile` + `docker-compose.yml` — image downloads the
  pinned release at build time and SHA-256-verifies it; both
  `PB_VERSION`/`PB_SHA256` build args are required (no "latest"
  fallback). App published on `127.0.0.1:8090` only; optional Caddy
  TLS profile (`Caddyfile.example`, placeholder domain).
- `server/client-adapter.md` — interface design note only: mirrors
  the WebDAV/provider upload-download-conflict contract
  (ciphertext-only upload API, keep-both conflicts via
  contentHash/version, HTTPS enforced, CredentialStore tokens),
  REST mapping, and honest limits (probe-then-patch race vs
  WebDAV `If-Match`, CORS/native-transport question, realtime
  deliberately unused, INTERNET permission only when it ships).
- `server/pb_migrations/README.md` — intentionally empty: PocketBase
  migration API is version-sensitive, so the operator snapshots the
  schema from their pinned version instead of trusting a guessed
  migration. `server/.gitignore` keeps `pb_data/`, binaries, DBs,
  `.env`, and the real `Caddyfile` out of git.

## Verification (exact)

- `npx vitest run tests/wiring-canvas.test.ts` → **29/29 passed**
  (was 21; +8: cursor-section tracking, insert at cursor / replace
  selection / hard-break newlines / empty refusal / mark inheritance
  against real ProseMirror state, passphrase-pair validation,
  cleanup-plan doc-scoping incl. sourceless-clip exclusion, cleanup
  count wording; command-set expectations extended for
  make-private/change-passphrase/cleanup-plaintext).
- `npx vitest run` (full) → **616/616 passed, 18 files**.
- `npx tsc --noEmit` → **no errors in C3 files**. Remaining errors
  are C2 in-flight (`tests/bridge.test.ts` HttpRequestOptions
  typing); earlier in the lane a `SyncPanel.tsx` syntax error from
  another lane has since resolved. Reported, not fixed (ownership).
- Release build: see §3 / `docs/RELEASE.md` — unsigned
  `app-release-unsigned.apk` (6,639,583 bytes) built successfully
  offline after cache warm-up; R8 minify/shrink ran clean.
- Not verified on-device: insert-at-cursor from Word Lab/clips in
  the Capacitor WebView (now state-based, but touch/focus feel is
  Jane's device check), cursor-pin while recording takes,
  make-private/change/cleanup against the real App session +
  bridge save, PocketBase import against a real pinned binary.

## Limits / coordinator notes

1. Insert with a selection spanning multiple sections replaces via
   ProseMirror fitting (same class of behavior as the old
   execCommand path); word/clip inserts are the intended use.
2. Make-private does not auto-delete pre-privatization snapshots/
   clips/entities — that stays the explicit confirmed action, so
   nothing is destroyed as a side effect of encrypting. The Details
   copy says they remain plain text until deleted. PerformanceStrip
   takes for a now-private song remain in IndexedDB (I2 limit 5,
   unchanged).
3. Change-passphrase save-failure window is documented in the error
   itself; there is no session API to revert the passphrase swap.
4. Cleanup counts read store lists for a private doc (counts only,
   no plaintext rendered). Sourceless clips are kept by design —
   they cannot be proven to belong to this document.
5. The verified unsigned APK's web assets lag current `src/` until
   the coordinator's next `cap sync` (C2/coordinator-owned), so it
   does not contain this lane's canvas changes; re-run
   assembleRelease after sync + signing for a distributable build,
   and smoke-test the minified build on the Note10+.
