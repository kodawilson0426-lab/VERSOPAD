# E2 Final hardening + verification sweep — lane report (2026-12-28)

Ownership honored: `scripts/verify-apk.sh`,
`src/screens/canvasWiring.ts`, `tests/wiring-canvas.test.ts`, this
doc, `CONTEXT.md`. `CanvasScreen.tsx` (E1's this phase) not edited;
remove-privacy ships as pure logic + tests with exact UI wiring
below for the coordinator. No commit, no push, nothing paid, no
external assets, no keystore/password created.

## 1. verify-apk.sh parameterized (stale 0.2.0 defaults gone)

Defaults are now derived from the project (read as text, never
executed): versionName/versionCode/package from
`android/app/build.gradle` (versionName falls back to `package.json`
"version"), minSdk/targetSdk from `android/variables.gradle`, APK
path defaults to `releases/VersoPad-<versionName>-debug.apk`.
Overrides: flags `--version-name/--version-code/--package/
--min-sdk/--target-sdk` win over the existing
`VERSOPAD_EXPECTED_*` env vars (plus new `VERSOPAD_APK`), which win
over derived defaults. Direct build-tools checks unchanged
(apksigner verify --verbose, zipalign -c -v 4, aapt2 badging
assertions, 8 checks). Extra hardening: unknown options and
multiple APK paths are usage errors (exit 2), non-numeric
versionCode rejected, and a `package.json` vs gradle versionName
mismatch prints a WARNING (not a failure, so verifying an old APK
still works).

Tested exactly (build-tools 37.0.0):

- `scripts/verify-apk.sh releases/VersoPad-0.5.0-debug.apk` → exit 0,
  **8/8 PASS**: expecting `com.coldakoda.versopad versionName=0.5.0
  versionCode=5 minSdk=26 targetSdk=37` (all derived), apksigner v2
  scheme true, zipalign OK, badging matches.
- `scripts/verify-apk.sh` (no args; default APK path) → exit 0, 8/8.
- `scripts/verify-apk.sh releases/VersoPad-0.1.0-debug.apk
  --version-name 0.1.0 --version-code 1` → exit 0, 8/8 (old APKs
  still checkable).
- Same 0.1.0 check via `VERSOPAD_EXPECTED_VERSION_NAME/CODE` env →
  exit 0, 8/8.
- Negative: `--version-name 9.9.9` against the 0.5.0 APK → exit 1,
  `FAIL: versionName is '0.5.0', expected 9.9.9`, 1 of 8 failed.
- APK identity re-confirmed: 12,060,434 bytes, sha256
  `9578ecec5e8068e24b43948380d32622ea1dce3fba319b63c35e41739e89d89c`
  (matches docs/TEST-NOTES-0.5.0.md).

## 2. Remove-privacy pure logic (`canvasWiring.planRemovePrivacy`)

Closes the C3 "not added, deliberately" gap at the logic layer.

API:

```ts
planRemovePrivacy(doc, sessionState, options?)
  doc:          RemovePrivacyDocument   // on-screen plaintext fields
  sessionState: { isPrivate, isUnlocked }
  options:      { explicitUserAction?: boolean }
  -> { status: "refused", reason, message, confirm: null, payload: null }
   | { status: "needs-confirmation", reason, message, confirm, payload: null }
   | { status: "ready", confirm, payload }  // metadata private/crypto stripped
removePrivacyConfirmData(title) -> { heading, body, warnings[],
  confirmLabel, cancelLabel, requiresExplicitUserAction: true }
```

Guarantees, all test-pinned:

- **Only when unlocked**: locked → refused (`locked`), even with
  `explicitUserAction: true`. A locked entry can never be decrypted
  to disk through this path. Non-private → refused (`not-private`).
- **No silent path**: without `explicitUserAction === true`
  (omitted, false, or anything else) the plan is
  `needs-confirmation` with `payload: null` — a plaintext payload
  cannot be obtained by omission.
- **Explicit confirm data**: warnings name plaintext-at-rest
  (anyone with the app/backup/export can read it, no passphrase),
  real title/text in library + search instead of "Private entry",
  snapshots/clips/people-places/analysis becoming possible again
  (plaintext stores), old encrypted backups still needing the old
  passphrase, and re-privatizing later not recalling plain copies.
- **Stored-fields guard**: if `doc.metadata.crypto` is present the
  caller passed the stored envelope (ciphertext body, "Private
  entry" title) → refused (`stored-ciphertext-fields`); persisting
  that as a plain document would destroy the entry. Empty
  `bodyJson` (locked/redacted fields) → refused (`empty-body`).
- Payload metadata is `cleanMetadata(...)` — full inner metadata,
  `private`/`crypto` stripped, input never mutated.

Why not `session.prepareRemovePrivacy()` (it exists): it locks the
session entry as a side effect of *preparing*, before the caller
saves. If that save fails, stored entry is still private but the
session is locked and the canvas lock listener clears the on-screen
plaintext. The planner is pure (no session mutation) so the caller
can order it safely: save first while still private + unlocked;
flip to non-private and lock only after the save succeeds. On save
failure nothing has changed and retry is trivial. This deviation
from "prepare via session helpers" is deliberate, for correctness;
the payload is equivalent (inner metadata, private/crypto stripped).

Not added: a `remove-privacy` command-palette entry. CanvasScreen's
command handler has no branch for it yet, so shipping the command
now would put a dead entry in the palette. Add command + handler
together in the wiring step below.

### Exact Canvas UI wiring for coordinator/E1

In `CanvasScreen.tsx` Details tab → Privacy section, unlocked
private state only (next to Change passphrase), plus palette:

1. State: `removePrivacyConfirm` boolean (armed inline confirm,
   like cleanup), cleared on lock events alongside the other
   privacy fields.
2. Button "Remove privacy…" → sets `removePrivacyConfirm`; the
   armed panel renders `removePrivacyConfirmData(title).warnings`
   verbatim, confirm button labeled `confirmLabel`
   ("Remove privacy — store as plain text"), cancel `cancelLabel`.
3. Confirm handler (mirror `changePassphrase` structure):
   - `flushSave()` first; abort with error if it returns false
     (session plaintext + stored ciphertext include every edit).
   - Re-check `isPrivateRef.current` and
     `privateSession.isUnlocked(documentId)`; error if locked.
   - `const plan = planRemovePrivacy(currentFields(),
     { isPrivate: true, isUnlocked: true },
     { explicitUserAction: true })` — this call site is the only
     place `explicitUserAction: true` may appear, inside the
     confirm tap handler. If `plan.status !== "ready"`, show
     `plan.message`, change nothing.
   - Snapshot title/bodyJson/bodyText/metadataJson (divergence
     check, as in makePrivate/changePassphrase), then
     `saved = await saveDocument(plan.payload)`.
   - On save failure: error "Privacy was not removed — the entry
     is still encrypted and unlocked. Try again." Nothing else to
     roll back (session untouched, still private).
   - On success, in this order: `storedRef.current = saved`;
     `isPrivateRef.current = false; setIsPrivate(false);` then
     `privateSession.lock(documentId)` (lock listener ignores it
     because `isPrivateRef` is already false — same pattern as
     make-private's rollback). Clear passphrase fields,
     `removePrivacyConfirm`, privacy error; refresh cleanup counts
     and snapshot/entity lists (gates have lifted); diverged edits
     → `scheduleSave()` (now plain autosave), else mark saved.
   - Toast: "Privacy removed — this entry is now stored as plain
     text. Old encrypted backups still need the old passphrase."
4. Palette: add `remove-privacy` to `buildCanvasCommands` (private
   branch, category "Private", keywords "decrypt unencrypt plain
   text remove privacy") and a handler branch with
   make-private/change-passphrase opening Details (arming the
   confirm is optional; opening Details is enough).

Until that lands, remove-privacy is logic-only: no UI surface can
trigger it, which is the safe intermediate state.

## 3. Verification sweep (exact results, 2026-12-28 ~16:29 EST)

- Python reference: `python3 -m unittest discover -s reference
  -p 'test_*.py'` → **20 tests, OK** (exit 0).
- C++ host: `g++ -std=c++17 -O2 -Wall -Wextra -I native/cpp
  native/cpp/analysis.cpp native/cpp/tests/host_test.cpp
  -o /tmp/e2-host_test` → build exit 0, no warnings shown;
  run → **94 passed, 0 failed** (v1: 39, v2: 55) vs golden vectors.
- vitest full: `npx vitest run` → **639/639 passed, 18 files**
  (631 at 0.5.0 + 8 new remove-privacy tests;
  `tests/wiring-canvas.test.ts` alone 37/37, was 29).
- TypeScript: `npx tsc --noEmit` → **exit 0, no errors**.
- APK: §1 above, 8/8 on `releases/VersoPad-0.5.0-debug.apk`.
- No failures outside E2 files; nothing else needed fixing.

Not verified: anything on-device (Jane's 18:00 test), remove-privacy
UI (not wired yet, by design above), Gradle rebuild (no native/
source-for-APK change in this lane except canvasWiring logic, which
enters the APK at the coordinator's next cap sync + build).

## 4. CONTEXT.md brought current

- Git cadence amended with the ~15:51 checkpoint-approval rule
  (fixed checkpoint times, local commit + report, Jane approves
  before push, queue when absent; 0.4.0+0.5.0 queued).
- "Deferred on purpose" corrected (cloud/encryption/export/mic no
  longer deferred) and a **Current state: 0.5.0** section added
  (APK identity, permissions, off-device-only verification honesty,
  remove-privacy status, verify-apk derivation).
- **Cloud posture** section: local-first, no account/analytics,
  ciphertext-only bundles, WebDAV + Keystore creds, Drive/Dropbox
  OAuth + Firebase behind Jane's registration ("Setup needed"
  until then), PocketBase `server/` package, no agent-created
  accounts/secrets.
- **Jane's next steps** in order: 0.5.0 test verdict → approve
  queued pushes → cloud registration (if wanted) → release
  keystore via secure entry.
