# C1 Cloud sync UI — lane report

Phase-2 lane C1 (2026-12-28): the Library **Backup & Sync** tab over
S9 encrypted bundles + WebDAV and S10 provider adapters. Local-first,
optional, nothing paid, no external assets, no embedded keys/secrets.
No commit/push (coordinator; Jane approves pushes).

Files owned and delivered:

- `src/components/SyncPanel.tsx` (new) — all sync UI + effects
- `src/screens/LibraryScreen.tsx` — "Backup & Sync" tab + render;
  replaced-document ids are locked in the private session and the
  library reloads after an import
- `src/screens/libraryWiring.ts` — pure sync logic (apply-plan
  decisions, settings/provider-config parsing, base64) + `sync` view
  and palette command
- `tests/wiring-sync.test.ts` — 13 tests
- `docs/lanes/C1-cloud-ui.md` — this report

Not touched: App/Canvas/bridge/android/`src/sync/**`.

## 1. Encrypted backup export

Passphrase + confirm with S5 `assessPassphrase()` guidance and an
explicit no-recovery warning. Gathers the full library via the bridge
(`listDocuments` + `loadDocument` each + `listSavedWords` +
`listOverrides`); private documents are gathered exactly as stored
(ciphertext) — session-unlocked plaintext never enters the gather, and
S9 refuses unlocked-private plaintext as a backstop. `encryptBundle`
with the persisted deviceId, shared via `shareFile`
(`backupFilename()`, `BUNDLE_MIME_TYPE`) with `shareText` fallback. If
sharing doesn't complete, the encrypted text is held in memory with a
"Share backup again" retry and an honest warning that leaving the
screen loses it. Progress stages (gather n/total → encrypt → share)
and errors are shown in-panel; passphrase fields clear on success.

## 2. Backup import + review

`pickTextFile` (10 MB cap noted in UI copy and in the error path).
Non-bundle files get a clean pointer to the Library Import path.
`inspectBundle` header (created date, marked unverified) shows before
the passphrase prompt. Wrong passphrase / altered backup = S9's single
clean `DECRYPT_FAILED` message, prompt stays, nothing applied.

Review UI from `planImport`: summary counts (new / changed /
conflict / unchanged / local-only kept / saved words / overrides),
per-document rows with classification + reason + local vs backup edit
times. New/changed have opt-out checkboxes (default on); conflicts
are keep-mine (default) / use-backup-copy radios; pronunciation
override conflicts likewise. Apply executes exactly
`decideApplyPlan()`'s set:

- **create** (new plain): `createDocument` (docType/metadata
  preserved) + `saveDocument` body; a failed save deletes the
  placeholder and counts as a failure.
- **replace** (changed selected, conflict use-incoming):
  `saveDocument` under the same id, as stored — private ciphertext
  keeps its AAD binding. Replaced ids are locked in the private
  session by LibraryScreen (held plaintext would be stale).
- **new private**: the bridge cannot create a document with a chosen
  id and the ciphertext is AAD-bound to the bundle id, so copying it
  as-stored under a new id would produce an unopenable entry. These
  queue into a passphrase form using S5 `importPrivate`
  (decrypt under bundle id → re-encrypt under new id, stays locked,
  skippable). This is the one deliberate deviation from a literal
  "private as-stored" reading; as-stored applies to replace.
- saved words via `addSavedWord`, overrides via `setOverride`.
- **local-only documents are never deleted** (stated in UI + result).
- Partial failures are counted and reported; nothing is rolled back
  silently and nothing is deleted.

Honest limit: the bridge assigns `createdAt`/`updatedAt` on
create/save, so imported documents don't keep bundle timestamps.
Re-importing the same bundle later will classify those documents as
conflicts (hash differs, incoming older) rather than unchanged —
safe direction (keep-local default), but worth a coordinator note if
a timestamp-preserving bridge method is ever added.

## 3. WebDAV

Server URL / username / password / optional remote path form,
**Test connection** (`probe()` with exists/size/modified/version
line), **Upload encrypted backup** (gather → S9 adapter encrypts
before PUT), **Download & review** (`downloadBundle` → same import
review; sync state persisted only after the merge is applied, per
S9). Backup passphrase is a separate field from the server password.

- **Conflict = keep both**: upload conflict opens a dialog with the
  server copy's created/modified times and three safe paths —
  review server copy as an import (merge; state then records the
  remote ETag), save server copy as an encrypted file, or cancel —
  plus an explicitly checkbox-gated "Replace server copy with mine"
  (`overwriteRemote: true`, re-gathers the library first).
- **Persistence**: `versopad.sync.webdav.v1` in localStorage holds
  deviceId, baseUrl, username, remotePath, and S9 `SyncState` only.
  The password lives in component state + `InMemoryCredentialStore`
  for the session and is never persisted; the parser drops any
  `password` field if one ever appears. UI copy says this plainly
  (re-enter each session until Keystore storage is wired).
- **Transport**: runtime-probed — bridge `nativeFetch` if present,
  else an adapter over bridge `httpRequest`
  (`{url, method, headers, bodyBase64}` → `bodyText`/`body`/
  `bodyBase64` response), else WebView `fetch` with an honest CORS +
  INTERNET-permission note in the UI. During this lane C2 landed
  `httpRequest`/`nativeFetch`, the INTERNET permission, and a
  SecureStore; the panel picks the transport up automatically.
- HTTPS enforcement, URL-credential rejection, and auth errors are
  the S9 adapter's typed messages, surfaced as-is.

## 4. Providers (Drive / Dropbox / Firebase)

Status cards via defensive dynamic `import("../sync/providers")`
(code-split chunk; load failure falls back to config-only cards with
an honest notice). Unconfigured cards show the adapter's exact
`setupNeeded` steps + `docs/REGISTRATION-CLOUD.md` reference.
Local config (Drive client ID + redirect URI, Dropbox app key +
redirect URI, Firebase bucket) is editable and persisted on-device
only (`versopad.sync.providers.v1`); client secrets/API keys are
deliberately not part of the persisted shape and the parser drops
them. Connect buttons are disabled with the reason: setup needed
while unconfigured; "not wired yet" when configured (OAuth redirect
capture / Firebase ID-token provider are coordinator lanes) — never
fake-connect. Firebase with a saved bucket reads "Bucket saved —
sign-in wiring pending" rather than blaming Jane's setup, since the
adapter also requires the token provider. Provider upload/download
UI is not in this lane's scope (status + config only, per task).

## Tests / verification

- `npx vitest run tests/wiring-sync.test.ts` — **13/13 passing**
  (apply-plan matrix incl. private routing + deselection + missing-
  choice safety, defaults/summary, settings round-trip with password
  dropping + malformed/foreign-state fallback, provider config
  secret-dropping + statuses, passphrase validation, base64 UTF-8
  round-trip, byte sizes).
- Full suite `npx vitest run` — **616/616 passing, 18 files**
  (run before C2's in-flight bridge test edits landed).
- `npx tsc --noEmit` — clean for all C1 files. At final check the
  only tsc errors were in `tests/bridge.test.ts` (C2 lane, in
  flight, not touched here).
- `npm run build` — passed (tsc + vite; providers split into their
  own chunk by the dynamic import) before the C2 test errors above.
- Not device-tested: share sheet, file picker, WebDAV against a real
  server, and provider status on the Note10+ are coordinator/device
  steps. No real server/account was contacted from this lane.

## Coordinator notes

1. **SecureStore landed (C2)** during this lane: wiring the WebDAV
   `CredentialStore` (and later provider token stores) over
   `secureStoreGet/Set/Delete` is the immediate follow-up; the panel
   currently keeps the password session-only per task instruction and
   says so in the UI. Use the `persistent` flag for honest copy
   (browser fallback is in-memory).
2. **OAuth redirect capture + Firebase auth** are what unblock the
   provider Connect buttons; config persistence and status cards are
   ready for them. Provider upload/download/conflict UI can reuse
   this panel's import-review + keep-both patterns.
3. **pickTextFile 10 MB cap** still bounds bundle import (S9 note);
   a larger cap for `.versopad-backup` remains a bridge decision.
4. **Timestamp preservation** on import (see §2 limit) if re-import
   idempotence matters.
5. Barrel: `src/sync/index.ts` still doesn't re-export providers
   (S10 note); this panel imports `../sync/providers` directly, so
   nothing blocks on it.
