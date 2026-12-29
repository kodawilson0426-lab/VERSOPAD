# I3 — Android Auto Backup posture + manifest privacy (2026-12-28)

Resolves H3-release flag 6. HEAD 0.8.0 + wave2. Files touched (only
this lane's): `android/app/src/main/AndroidManifest.xml`,
`android/app/src/main/res/xml/backup_rules.xml`,
`android/app/src/main/res/xml/data_extraction_rules.xml`,
`docs/RELEASE.md`, `docs/LISTING.md`, this file. No commit/push/
version bump. No code, schema, or data-format change.

## Decision

**Nothing travels. Fail closed, zero inclusions.**

1. Manifest: `android:allowBackup="false"` (was `"true"`), with the
   reasoning inline. This disables cloud Auto Backup and legacy
   `adb backup`.
2. `data_extraction_rules.xml` (Android 12+): **every** domain
   (`root`, `file`, `database`, `sharedpref`, `external`, and all
   `device_*` equivalents) excluded wholesale (`path="."`) from
   **both** `<cloud-backup>` and `<device-transfer>`. The
   device-transfer section is load-bearing, not redundant: on
   Android 12+, `allowBackup="false"` alone does **not** stop
   user-initiated device-to-device transfer — the extraction rules
   are the only opt-out.
3. `backup_rules.xml` (pre-Android-12 `fullBackupContent`, minSdk 26
   devices): same exclude-every-domain set. With `allowBackup=
   "false"` these rules are not consulted on Android ≤11; they are
   defense in depth + auditable intent, so flipping the manifest
   flag back on someday cannot silently start shipping writing.

Why wholesale `path="."` per domain instead of naming today's files:
an allowlist-by-exclusion of known filenames fails **open** — the
next lane that adds a database, prefs file, or filesDir store would
silently enter plaintext backup. Exclude-all fails closed; any
future inclusion must be a deliberate, reviewed rule change.

Why not keep `allowBackup="true"` with targeted excludes (the H3
"tighten" option): same fail-open problem for future storage, and
there is no inclusion worth the risk (below). `allowBackup="false"`
+ exclude-all is the only posture that makes "writing never leaves
except as your encrypted bundle" true by construction rather than
by enumeration.

## Storage inventory (what was at risk, verified in code)

| Domain | Contents today | Why excluded |
|---|---|---|
| `database` | `versopad.db` (+ `-journal`/`-wal`/`-shm`) — `DocumentStore.kt`: ordinary docs plaintext (`title`, `body_json`, `body_text`, `metadata_json`), private docs ciphertext body but plaintext title/metadata, overrides, saved words | Plaintext writing + private-doc metadata must not enter cloud backup/D2D |
| `root` | `app_webview/` — WebView localStorage (settings **mixed with** snapshots containing body text, board entities, inbox/clipboard, sync server config/state) + IndexedDB `versopad-audio` (voice takes, imported beats; `src/audio/db.ts`) | Writing-adjacent plaintext + takes; localStorage is one LevelDB store — settings keys cannot be included without the rest |
| `sharedpref` | `versopad-secure-store.xml` (Keystore-AES-GCM sync credentials, `SecureStore.kt`); `versopad-permissions.xml` (mic asked/granted booleans, `MainActivity.java`) | Secure store: Keystore key never leaves device → ciphertext undecryptable elsewhere, must not ship as secret-shaped data. Mic prefs: content harmless, but restoring `asked=true` to a device where `RECORD_AUDIO` was never granted misreports state as permanently denied — excluded as not harmless-*and-correct* |
| `file`, `external`, `device_*` | Nothing of VersoPad's own (grep: no `getFilesDir`/`getExternalFilesDir`/device-protected-storage use in app code; Capacitor/WebView internals may use `file`) | Excluded so future use is opt-in by rule change, never accidental |
| cache (not a domain) | `cacheDir/shared/<uuid>/<file>` share exports (`VersoPadNativePlugin.kt`) | Android never includes cacheDir in Auto Backup or device transfer and no rule can name it — omission is platform-guaranteed, stated in both XML files so a reviewer doesn't read it as a gap |

**Inclusions: none.** The only candidates were settings (inseparable
from writing in WebView storage) and mic booleans (actively wrong
after restore). Nothing else exists that is both harmless and
correct to restore. `android:hasFragileUserData` was considered and
not adopted: it would retain plaintext data after uninstall, which
contradicts the deletion expectation the listing states.

## Docs updated

- `docs/RELEASE.md`: H3 gate (6) marked resolved; checklist item
  checked with decision + trade-off; privacy/data-safety notes now
  state `allowBackup="false"` + exclude-all, no backup copy to
  declare/delete, encrypted bundle is the only backup path.
- `docs/LISTING.md`: user-facing backup paragraph now says VersoPad
  stays out of Auto Backup/phone-to-phone transfer **and** that a
  new phone restores nothing on its own (export/sync first, import
  after); data-safety Auto Backup bullet rewritten from the H3 flag
  to the implemented posture; encryption-at-rest and deletion
  bullets aligned. The "data leaves only on export/sync" claim is
  now accurate as written.

## Verification (exact)

- XML well-formedness (Python `xml.etree`): manifest, `backup_rules
  .xml` (10 excludes), `data_extraction_rules.xml` (20 excludes:
  10 cloud + 10 transfer) all parse.
- Gradle, JDK 21 env per L1-toolchain (refreshed
  `truststore-jdk21.jks`), `--offline`:
  `:app:processDebugMainManifest :app:processDebugResources` —
  **BUILD SUCCESSFUL 12s** (resource compile validates the rules
  XML through aapt2, not just well-formedness).
  `:app:processReleaseMainManifest :app:processReleaseResources` —
  **BUILD SUCCESSFUL 7s**.
- Merged manifests inspected (debug
  `merged_manifest/debug/processDebugMainManifest/` and release
  equivalent): both carry `android:allowBackup="false"`,
  `android:dataExtractionRules="@xml/data_extraction_rules"`,
  `android:fullBackupContent="@xml/backup_rules"` — no library
  manifest overrides the posture. (The pre-existing stale release
  merged manifest still showed `"true"` until this run regenerated
  it; the H3 unsigned APK on disk predates I3 and must be rebuilt
  on the final candidate, as H3 already requires.)
- Not run: full APK/AAB build, vitest (no src/test files touched),
  anything on-device. Rules semantics (backup actually empty,
  D2D actually empty) are platform behavior from the manifest/rules
  as merged; on-device confirmation (e.g. `adb shell bmgr backupnow`
  / a real transfer) belongs to Jane's device-acceptance gate.

## Risks / trade-off (stated honestly)

1. **Restore/migration trade-off is real data-loss risk.** New
   phone, factory reset, or reinstall restores **nothing**
   automatically — no documents, takes, settings, or credentials.
   The user's passphrase-encrypted bundle export / optional
   encrypted sync, imported on the new device, is the only path.
   A user who never exports and loses the phone loses the library.
   This is the deliberate price of "never silently in plaintext";
   listing copy now says it plainly.
2. **In-app warning gap (coordinator/src follow-up, not this lane's
   files):** nothing in the app yet tells the user at the right
   moment (first run / Backup & Sync panel / settings) that Android
   backup/transfer will not carry VersoPad and they should export
   before switching devices. Recommend a short line in the sync/
   backup UI before release; without it, risk 1 lands as a surprise.
3. **Pre-existing backups are not retroactively deleted.** Any
   backup already made by a pre-I3 build (0.8.0 as H3 found it,
   `allowBackup="true"`, secure-store-only exclusion) under the
   user's Google account / device backup remains there until the
   user deletes that device backup in Android/Google settings or it
   ages out. This change stops future extraction; it cannot recall
   past backups. Relevant if Jane's Note10+ ran a pre-I3 build with
   Auto Backup on.
4. **Credentials re-entry:** sync secrets never migrate (already
   true pre-I3); on a new device the user re-enters/reconnects
   WebDAV/OAuth/PocketBase after importing the bundle. Expected,
   and the secure-store error copy already anticipates it.
5. **OEM variance:** backup/transfer honoring of extraction rules
   is platform behavior (Android 12+); aggressive OEM migration
   tools that copy app data outside the platform mechanism are
   outside what manifest rules can govern. Nothing further is
   available at the app level short of encrypting everything at
   rest, which is a separate, larger decision.
