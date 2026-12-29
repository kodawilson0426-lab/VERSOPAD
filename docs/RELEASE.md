# VersoPad — Release Checklist (M9 prep, S7, 2026-12-28)

Status: **release prep only.** No release keystore exists yet and none
was created by an agent. Creating the keystore and entering its
passwords is Jane's step, through secure entry — passwords never go in
chat, in this repo, or in any file that gets committed. Until then,
release builds are **unsigned** by design (see Signing below).

Final state (lane L4, 2026-12-28 evening, HEAD 1.2.0): debug APK
`releases/VersoPad-1.2.0-debug.apk` (13,358,301 B, versionCode 12,
verify-apk 8/8, vitest 1195/1195, tsc clean; `STATE.md`). Since the
0.8.0 H3 smoke: encrypted private takes (0.9.0) and beats (1.0.0),
library bulk/duplicate/sort/pin, dictionary-wide internal rhyme,
screenplay MORE/CONT'D + acts/title-page estimates, manuscript/
songbook/screenplay compile export, journal stats/prompts/streak
correctness, word-level diff, inbox convert-to-section, cold-start
initial JS -42% (bytes, not a device timing claim). The R8 unsigned
smoke WAS re-run at 1.2.0 (2026-12-28 ~19:13 EST): assembleRelease
BUILD SUCCESSFUL, app-release-unsigned.apk 7,671,623 bytes sha256
b26498e23d0896335835d607ce1119861e42942f591fcda32a1c5d778872b825,
genuinely unsigned. It first caught a lint-fatal invalid
device_external backup domain (fixed). Re-run on the exact signing
candidate + archive mapping before signing. Jane gates, consolidated: (1) device verdict on
1.2.0 (`docs/TEST-NOTES-FINAL.md`); (2) GitHub push approvals for
0.8.0-1.2.0 checkpoints; (3) keystore + passwords via secure entry;
(4) Drive/Dropbox registration if shipping, Firebase Blaze decision
(default skip under $0); (5) privacy-policy URL, contact email,
price; (6) screenshots/feature graphic from the release build.
Backup posture is settled (allowBackup=false + exclude-all rules,
lane I3) and PDF remains WinAnsi-only (no embedded font) — listing
copy now states both.

Update (lane H3, 2026-12-28 evening): the R8 unsigned smoke was
re-run at **0.8.0** (versionCode 8) — see "Unsigned release verify
(H3, 0.8.0)" below. Reader Mode, Pure Focus, and
settings/themes/accessibility/help are wired into the app shell as of
0.8.0 (superseding the G8 not-wired note below), so listing copy may
claim them as device-unverified features. WebDAV/PocketBase sync was
verified off-device against real servers (lane G7); Drive/Dropbox
remain setup-needed pending Jane's registration, and Firebase
additionally needs Jane's Blaze-plan decision (Cloud Storage is not
on the free Spark plan). Signing and on-device acceptance remain
Jane's gates; wave-2 source edits were landing concurrently during
the H3 run, so the smoke must be re-run on the final release
candidate after they integrate.

Trimmed scope (Jane rebalance, 2026-12-28): the store-listing polish
(full copy, screenshots, feature graphic) is cut from this checkpoint
and slips to a later one. What is here: signing configuration, R8
release config, the checklist, privacy/data-safety notes, and a short
listing stub to expand later.

Update (lane D3, 2026-12-28 evening): a full store-listing **draft**
now exists at `docs/LISTING.md` (title, short/full description,
feature bullets, privacy/data-safety answers draft, permission
justifications, screenshot shot-list) — draft only, nothing submitted,
with device-unverified/pending items marked in it.

Update (lane G8, 2026-12-28 evening): current build is **0.7.0**
(versionCode 7, debug-signed test APK, vitest 648/648 at checkpoint;
see `STATE.md`). Since 0.4.0: OAuth connect wired (deep links,
Keystore tokens), Firebase email/password behind Jane's apiKey,
PocketBase client wired, remove-privacy UI complete. Drive/Dropbox/
Firebase still stay setup-needed until Jane registers them; no
real-account or real-server sync is device-verified. Settings/themes/
accessibility/help (lane G8) are built but **not yet wired into the
app shell**, so they are not in the 0.7.0 APK and must not be claimed
in listing copy until a wired build is device-tested. The unsigned
release build verification below was run at 0.4.0-era code and must
be re-run at the actual release version. Signing is still pending
Jane (no keystore exists; no agent creates one), and on-device
acceptance is still pending. Remaining gates are the unchecked items
in the checklist below.

## Signing

`android/app/build.gradle` reads release credentials from outside the
repo, in this order (environment wins):

1. Environment variables: `VERSOPAD_RELEASE_STORE_FILE`,
   `VERSOPAD_RELEASE_STORE_PASSWORD`, `VERSOPAD_RELEASE_KEY_ALIAS`,
   `VERSOPAD_RELEASE_KEY_PASSWORD`.
2. `android/keystore.properties` with keys `storeFile`,
   `storePassword`, `keyAlias`, `keyPassword`. A relative `storeFile`
   resolves against the `android/` directory. This file, `*.jks`, and
   `*.keystore` are already in `.gitignore` — keep it that way and
   double-check `git status` before every commit near a release.

If any of the four values is missing, no signing config is created:
`assembleRelease`/`bundleRelease` still run and produce an **unsigned**
artifact (the build log says so), which cannot be installed or
published. Nothing fails silently and no placeholder credentials are
ever invented.

### Jane's one-time keystore step (secure entry)

1. Generate the upload keystore on a machine Jane controls, with
   passwords Jane chooses and stores in a password manager:
   `keytool -genkeypair -v -keystore versopad-upload.jks -alias versopad -keyalg RSA -keysize 4096 -validity 10000`
   (keytool prompts for the passwords; they are not typed into chat or
   committed anywhere.)
2. Back the `.jks` file up in at least two places Jane controls.
   Losing it means losing the ability to update the app under the same
   identity (Play App Signing can reset an *upload* key, but only
   through Google support — do not rely on it).
3. Put the four values in `android/keystore.properties` (local only)
   or the environment variables above, then rebuild and confirm the
   log line flips to "release signing: configured".

## Release build configuration

- `release` buildType: R8 `minifyEnabled` + `shrinkResources`,
  `debuggable false`, `proguard-android-optimize.txt` plus
  `android/app/proguard-rules.pro` (Capacitor plugin/bridge keep rules,
  `@JavascriptInterface`, Kotlin/AndroidX attributes, JNI entry points,
  line-number preservation).
- **Archive the R8 mapping file**
  (`android/app/build/outputs/mapping/release/mapping.txt`) with every
  distributed build — without it, obfuscated crash reports cannot be
  deobfuscated.
- A minified build must be smoke-tested on device before release:
  plugin loading is reflection-based, so "debug works" does not prove
  "release works". Minimum: cold start, open/create/save a document,
  run analysis, share/export.

## R8 unsigned smoke steps (run at every release candidate)

The unsigned artifact cannot be installed, so this smoke proves the
R8/minify pipeline and artifact shape only — it never substitutes for
the on-device smoke of a signed (or debug-signed equivalent) build.

1. `npm run build` (tsc + vite) and the full `npm test` suite green.
2. `npx cap sync android` so `android/app/src/main/assets/public`
   matches the current `src/` (a stale sync verifies old web code).
3. From `android/` with the JDK 21 environment: `./gradlew
   :app:assembleRelease` — confirm the log prints the designed
   "release signing: not configured — UNSIGNED" line (or, once Jane
   has configured signing, "release signing: configured").
4. Confirm `:app:minifyReleaseWithR8` ran with no missing-class
   errors, and archive `app/build/outputs/mapping/release/mapping.txt`
   alongside the artifact.
5. `apksigner verify` on the unsigned APK must report it does not
   verify (missing manifest) — that is the expected unsigned state.
   On a signed artifact it must verify; use `--print-certs` and check
   the certificate is Jane's upload key.
6. Check the artifact's badging (package, versionCode/versionName,
   min/target SDK, permissions) against the intended release and the
   privacy declarations in `docs/LISTING.md`.
7. Only then: install the signed release build (or a debug-signed
   equivalent of the same code) on Jane's Note10+ and run the device
   smoke — cold start, create/open/edit/save a document, kill and
   reopen, analysis + Word Lab, mic take, share/export each format,
   private entry lock/unlock, sync round-trip if claimed. "Debug
   works" does not prove the minified build works.

## Unsigned release verify (C3, 2026-12-28)

Verified with the JDK 21 environment in `docs/lanes/L1-toolchain.md`,
from `android/`. No keystore or password was created; signing remains
Jane's secure-entry step above, and every run printed the designed
line:

```
VersoPad release signing: not configured — release builds will be UNSIGNED until Jane provides keystore credentials (see docs/RELEASE.md).
```

Attempts, in order (concurrent lanes were landing native code):

1. `./gradlew :app:assembleRelease --offline` — FAILED at
   `:app:compileReleaseKotlin`: in-flight `VersoPadNativePlugin.kt`
   referenced `HttpBridge` before `HttpBridge.kt` landed.
2. Same command — FAILED at `:app:compileReleaseKotlin` with one
   error: `VersoPadNativePlugin.kt:1628:31 Unsupported escape
   sequence` (`\$` / `\-` in `HTTP_HEADER_NAME_REGEX`; the
   android-owning lane fixed it to `\\$` / `\\-`). C3 edited no
   `android/**` files; no Gradle/ProGuard change was needed.
3. Same command after the fix — FAILED at
   `:app:mergeReleaseNativeLibs`: three AndroidX jars
   (`resourceinspection-annotation`, `concurrent-futures`,
   `collection-jvm`) had no cached version for offline mode. The
   Gradle cache simply had never resolved the release runtime
   classpath; no dependency had changed.
4. `./gradlew :app:assembleRelease` (online, to warm the cache) —
   **BUILD SUCCESSFUL in 2m 53s**, including `:app:minifyReleaseWithR8`
   (R8 minify + resource shrink, no missing-class errors).
5. `./gradlew :app:assembleRelease --offline` again — **BUILD
   SUCCESSFUL in 24s**. Offline release builds work once the cache
   has resolved the release classpath once.

Artifact: `android/app/build/outputs/apk/release/app-release-unsigned.apk`,
**6,639,583 bytes** (~6.3 MiB). `apksigner verify` on it reports
`DOES NOT VERIFY / Missing META-INF/MANIFEST.MF` — exactly right for
an unsigned artifact: it cannot be installed or published until Jane
configures signing. R8 outputs are in
`android/app/build/outputs/mapping/release/` (`mapping.txt`
6,691,905 bytes, plus `usage.txt`/`seeds.txt`/`resources.txt`);
archive `mapping.txt` with any distributed build, per above.

Caveats: the APK's web assets
(`android/app/src/main/assets/public`) predate the current `src/`
until the coordinator's next `cap sync`, so this artifact verifies
the native/R8/signing pipeline, not the latest canvas code. The
minified build still needs the on-device smoke test in the checklist
below (cold start, open/create/save, analysis, share/export) once
signed or installed via a debug-signed equivalent.

## Unsigned release verify (H3, 0.8.0, 2026-12-28 evening)

Full 7-step R8 unsigned smoke at HEAD 0.8.0 (versionCode 8), JDK 21
environment from `docs/lanes/L1-toolchain.md` (truststore-jdk21.jks
refreshed after the 18:18 EST egress-CA rotation). No keystore,
signing secret, commit, push, or version bump. No
`android/keystore.properties` and no `VERSOPAD_RELEASE_*` env vars
were present.

1. `npm run build` clean (tsc + vite; ReaderMode chunk present);
   `npm test` **vitest 1000/1000** (23 files).
2. `npx cap sync android` — 1 plugin (`@capacitor/app@9.0.3`), web
   assets copied. Caveat: wave-2 lanes were editing `src/`
   concurrently minutes after this sync, so this artifact proves
   HEAD 0.8.0 as synced, not the in-flight wave-2 tree; re-sync and
   re-run on the final candidate.
3. `./gradlew :app:assembleRelease --offline` from `android/` —
   **BUILD SUCCESSFUL in 5m 14s** (123 tasks, 32 executed), log
   printed the designed "release signing: not configured — release
   builds will be UNSIGNED" line. Offline works; no network needed.
4. `:app:minifyReleaseWithR8` ran, no missing-class errors.
   `app/build/outputs/mapping/release/`: `mapping.txt` 6,779,282 B
   (68,308 lines), `usage.txt` 1,287,936 B, `seeds.txt` 273,694 B,
   `resources.txt` 124,662 B, `configuration.txt` 42,858 B. Archive
   the signed build's `mapping.txt` with any distribution.
5. Artifact `app/build/outputs/apk/release/app-release-unsigned.apk`:
   **6,742,560 bytes** (~6.43 MiB), sha256
   `b5c9971648b8e3a8b31eac0dbfb854b7e604d504af695bc478057dbe758c4523`.
   `apksigner verify` → `DOES NOT VERIFY / Missing
   META-INF/MANIFEST.MF` (exit 1) — genuinely unsigned, cannot
   install/publish. `zipalign -c 4` passes.
6. Badging (`aapt2 dump badging`): package
   `com.coldakoda.versopad`, versionCode 8, versionName 0.8.0,
   compileSdk/targetSdk 37, minSdk 26, label VersoPad, launchable
   `MainActivity`, native-code arm64-v8a/armeabi-v7a/x86_64,
   microphone+touchscreen not required. Permissions exactly
   `RECORD_AUDIO`, `MODIFY_AUDIO_SETTINGS`, `INTERNET`, and the
   AndroidX signature permission
   `com.coldakoda.versopad.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`
   — matches the merged manifest and `docs/LISTING.md` justifications.
7. Device smoke: **not done** — blocked on Jane (unsigned artifact
   cannot install; needs his signed build or a debug-signed
   equivalent on the Note10+).

Shrink results vs the 0.8.0 debug APK (12,135,885 B): release is
44% smaller. Dex 8 files / 10,623,556 B raw → 1 file / 1,041,360 B
(R8). `resources.arsc` 282,048 → 185,092 B and `res/` entries
354 → 290 (resource shrink). Native libs 2,020,980 → 1,237,672 B
total. Web/dictionary assets are unchanged and dominate what
remains: wordnet.tsv 10,569,032 B raw (3,335,208 compressed) +
cmudict.tsv 3,590,767 B raw (902,357 compressed) ≈ 63% of the APK.

APK content smoke: `assets/cmudict.tsv` + `cmudict-LICENSE.txt`,
`assets/public/wordnet.tsv` + `wordnet-LICENSE.txt`,
`assets/public/index.html` + 19 JS/CSS chunks (incl. ReaderMode),
`assets/capacitor.config.json` + `capacitor.plugins.json`, and
`lib/<abi>/libversopad_core.so` for all three ABIs (arm64-v8a
477,520 B, armeabi-v7a 297,928 B, x86_64 462,224 B) are all present.

Keep-rule audit (no `proguard-rules.pro` change needed): mapping
shows `VersoPadNativePlugin`, `com.capacitorjs.plugins.app.AppPlugin`
(covered by the `@CapacitorPlugin` keep, not by `com.getcapacitor.**`),
`NativeCore`, and `MainActivity` all unrenamed; all 25
`@PluginMethod` names and the 3 JNI entry names
(`nativeSetDictionary`, `analyzeText`, `rhymeSearch`) are present in
the release dex, and each `.so` exports the matching
`Java_com_coldakoda_versopad_NativeCore_*` symbols. (The `.so` also
exports a `validatePronunciation` JNI symbol with no Kotlin
`external fun` — dead export, harmless.) This proves name
preservation only; reflective plugin dispatch in the minified build
still needs the on-device smoke.

Remaining Jane gates after H3: (1) keystore creation + passwords via
secure entry (never chat/repo); (2) on-device smoke of the signed
(or debug-signed equivalent) minified build on the Note10+;
(3) privacy-policy URL + contact email + price for the listing;
(4) Drive/Dropbox provider registration if those sync paths ship;
(5) Firebase Blaze/billing decision (default: skip under $0);
(6) Android Auto Backup posture decision (checklist above) —
**resolved lane I3**: `allowBackup="false"` plus exclude-every-domain
cloud-backup/device-transfer/legacy rules; nothing restores
automatically, the user's encrypted bundle is the only backup path
(see checklist + `docs/lanes/I3-backup-posture.md`).


## Pre-release checklist

State as of 2026-12-28 evening (1.2.0, lane L4). Checked = done and
evidenced; unchecked = remaining gate, with owner noted.

- [x] Version bump for 1.2.0: `versionCode 12` / `versionName "1.2.0"`
      in `android/app/build.gradle`, `package.json` in sync. (Repeat
      for the actual release version.)
- [x] Full test suite green at 1.2.0 (tsc clean, vitest 1195/1195),
      debug APK built and verified off-device (verify-apk 8/8; see
      `STATE.md`). Re-run at release.
- [ ] Unsigned release build re-verified at 1.2.0 — last run was
      0.8.0 (lane H3):
      `assembleRelease --offline` (R8 minify + resource shrink)
      successful, artifact genuinely unsigned (see "Unsigned release
      verify (H3, 0.8.0)" below). **Re-run the R8 unsigned smoke on
      the 1.2.0/final candidate** — three checkpoints of code landed
      after H3, and signing changes the artifact.
- [ ] License audit against final lockfile/Gradle resolution.
      `LICENSES.md` rows are current including CMUdict/WordNet notices
      (ship in assets) and Drive/Dropbox/Firebase/PocketBase terms
      flags (D3), but the final audit against the submitted build's
      exact resolution is still a release gate — including verifying
      provider terms (Google verification, Dropbox production
      approval, Firebase Spark/Blaze) before enabling those adapters
      publicly.
- [ ] On-device acceptance on Jane's Note10+ (Jane): install, write,
      kill/reopen, mic takes, share sheet, file picker, WebDAV
      round-trip against a real server. Nothing on-device is verified
      yet.
- [ ] Release (R8) build installed and smoke-tested on the Note10+
      (see above), including export/share of DOCX/PDF/EPUB/TXT/MD/JSON.
      Blocked on signing (unsigned artifact cannot install) or a
      debug-signed equivalent.
- [ ] Signing configured by Jane (secure entry, above); artifact
      verified signed (`apksigner verify --print-certs` on the APK,
      or Play Console upload validation for the AAB). **No keystore
      exists yet; no agent creates one.**
- [ ] R8 `mapping.txt` archived with the release artifacts (mapping
      from the unsigned verify exists in build outputs; archive the
      one from the actual signed release build).
- [ ] `git status` clean of secrets: no `keystore.properties`, no
      `.jks`/`.keystore`, no passwords, no provider client IDs/secrets
      in any tracked file. Re-check immediately before release commit.
- [ ] Privacy/data-safety declarations below re-verified against the
      actual final manifest and feature set (draft answers in
      `docs/LISTING.md`).
- [ ] Store listing finished: draft exists (`docs/LISTING.md`);
      remaining are Jane's contact email, privacy-policy URL, price
      decision, screenshots from the release build on device, feature
      graphic, and submission under Jane's account.
- [ ] Cloud provider registration (Jane, `docs/REGISTRATION-CLOUD.md`)
      + real-account device test (OAuth connect and Firebase sign-in
      are wired as of 0.5.0; PocketBase client wired 0.6.0), **only
      if** Drive/Dropbox/Firebase/PocketBase sync is to ship enabled;
      otherwise they stay setup-needed/unverified and listing copy
      must keep saying so.
- [x] Settings/themes/help + Reader Mode + Pure Focus wired into the
      app shell (0.8.0, lanes IA/G9); listing copy claims them as
      device-unverified. Device test remains part of the on-device
      acceptance gate above.
- [x] Android Auto Backup posture decided and implemented (lane I3,
      resolving H3 flag 6): `allowBackup="false"` in the manifest,
      and `data_extraction_rules.xml` (Android 12+, cloud-backup
      **and** device-transfer — the latter is not stopped by
      `allowBackup="false"` alone) plus legacy `backup_rules.xml`
      exclude **every** domain wholesale, so documents (plaintext
      SQLite), WebView localStorage/IndexedDB (settings mixed with
      snapshots/entities/sync config, voice takes/beats), private-doc
      ciphertext+metadata, and the secure store never enter cloud
      Auto Backup or device transfer; share cache is never extracted
      (cache is not a backup domain). No inclusion was justified:
      settings cannot be separated from writing in WebView storage,
      and mic-permission booleans would misreport permission state on
      a new device. Merged debug+release manifests verified
      (`allowBackup="false"`, both rule refs). **Trade-off:**
      new phone / factory reset / reinstall restores nothing
      automatically — the user's passphrase-encrypted bundle
      export/sync is the only backup/migration path, so listing copy
      says so and in-app copy should warn before a device switch
      (coordinator/src follow-up). Any backup already made by a
      pre-I3 build under the old `allowBackup="true"` is not
      retroactively deleted by this change. On-device backup/
      transfer behavior remains part of the device-acceptance gate.
      Detail: `docs/lanes/I3-backup-posture.md`.
- [ ] Firebase Blaze decision (Jane): Cloud Storage requires the
      pay-as-you-go Blaze plan with billing linked — not free Spark.
      Under the $0/no-billing constraint Firebase sync stays
      ineligible unless Jane explicitly accepts Blaze; WebDAV/
      PocketBase/Drive/Dropbox are the free paths (lane G7).

## Build commands (once signing is configured)

From `android/`, with JDK 21 and the Android SDK on the environment
(coordinator's build setup):

- APK (direct install/testing): `./gradlew :app:assembleRelease`
  → `app/build/outputs/apk/release/app-release.apk`
- AAB (Play Store upload): `./gradlew :app:bundleRelease`
  → `app/build/outputs/bundle/release/app-release.aab`

## Privacy and data-safety notes

VersoPad is local-first by design; the release declarations should say
exactly what the shipped build does, re-verified at release time:

- Documents, overrides, and saved words are stored on-device (SQLite);
  private/journal entries are encrypted on-device (AES-GCM, key from
  the user's passphrase) and the passphrase is never stored or sent.
- The merged manifest (permissions unchanged 0.8.0→1.2.0; re-verify
  in the 1.2.0 R8 re-run) declares `RECORD_AUDIO` +
  `MODIFY_AUDIO_SETTINGS` (voice takes; runtime request only when
  recording starts; microphone hardware not required) and `INTERNET`
  (solely optional, user-configured sync of the encrypted backup
  bundle; no request until the user configures and triggers it;
  cleartext forbidden except localhost), plus the AndroidX
  app-defined signature permission
  `com.coldakoda.versopad.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`
  (no data implication). Backup posture (lane I3):
  `allowBackup="false"` with exclude-every-domain data-extraction
  rules (cloud backup and device transfer) and legacy backup rules,
  so no VersoPad data enters Android Auto Backup or device-to-device
  transfer in plaintext (or as undecryptable secure-store
  ciphertext); the user's own passphrase-encrypted bundle
  export/optional sync is the only backup path, and nothing
  restores automatically on a new device. Re-check the final
  manifest before declaring, and keep the justifications in
  `docs/LISTING.md` in sync with it.
- No VersoPad accounts, no analytics, no ads, no third-party tracking
  SDKs, no VersoPad server. Nothing leaves the device except what the
  user explicitly shares/exports, or the encrypted bundle synced to a
  destination the user configured (their WebDAV/PocketBase server, or
  Drive/Dropbox/Firebase once Jane registers them and they are
  enabled). Destinations see ciphertext plus size/timing/`createdAt`.
- Play Data Safety form (draft answers in `docs/LISTING.md`, to
  confirm at submission): no data collected by the developer; the
  optional user-directed encrypted transfer must be disclosed
  accurately; Android Auto Backup and device transfer carry no
  VersoPad data (`allowBackup="false"` + exclude-all rules, lane
  I3), so there is no developer/Google backup copy to declare or
  delete; data is stored locally and can be deleted by
  uninstalling or deleting documents in-app; no account deletion
  applies (no accounts).

## Store listing

Drafted in `docs/LISTING.md` (lanes D3+G8, updated L4 for 1.2.0): title, short/full
description, feature bullets, privacy/data-safety answers draft,
permission justifications, screenshot shot-list, and a pre-submission
honesty checklist. Still pending Jane: contact email, privacy-policy
URL, price, on-device screenshots/feature graphic, and submission.
Draft copy must not claim features that are not in the shipped build
— in particular Drive/Dropbox/Firebase sync stays setup-needed until
Jane registers the providers (Firebase also needs the Blaze
decision) and real-account sign-in is device-tested. Settings/themes/help, Reader/Pure Focus, encrypted private
takes/beats, library bulk tools, and compile export are wired as of
1.2.0 and claimed only as device-unverified; PDF WinAnsi limit and
screenplay-estimate/approximation limits are stated in the copy.
