# VersoPad — Release Checklist (M9 prep, S7, 2026-12-28)

Status: **release prep only.** No release keystore exists yet and none
was created by an agent. Creating the keystore and entering its
passwords is Jane's step, through secure entry — passwords never go in
chat, in this repo, or in any file that gets committed. Until then,
release builds are **unsigned** by design (see Signing below).

Trimmed scope (Jane rebalance, 2026-12-28): the store-listing polish
(full copy, screenshots, feature graphic) is cut from this checkpoint
and slips to a later one. What is here: signing configuration, R8
release config, the checklist, privacy/data-safety notes, and a short
listing stub to expand later.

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

## Pre-release checklist

- [ ] Version bump: `versionCode` incremented, `versionName` set in
      `android/app/build.gradle` (and `package.json` kept in sync).
- [ ] Full test suite green (`npm test`), typecheck clean
      (`npm run typecheck`), web build + `cap sync` done.
- [ ] License audit against final lockfile/Gradle resolution;
      `LICENSES.md` rows complete (CMUdict notice ships in assets).
- [ ] Release (R8) build installed and smoke-tested on the Note10+
      (see above), including export/share of DOCX/PDF/EPUB/TXT/MD/JSON.
- [ ] Signing configured by Jane; artifact verified signed
      (`apksigner verify --print-certs` on the APK, or Play Console
      upload validation for the AAB).
- [ ] R8 `mapping.txt` archived with the release artifacts.
- [ ] `git status` clean of secrets: no `keystore.properties`, no
      `.jks`/`.keystore`, no passwords in any tracked file.
- [ ] Privacy/data-safety declarations below re-verified against the
      actual final manifest and feature set.
- [ ] Store listing finished (stub below; full polish deferred).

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
- As of this writing the Android manifest declares **no
  `uses-permission` entries** (in particular no INTERNET permission in
  the M0 build). Re-check the final manifest before declaring: later
  features (e.g. audio recording) may add permissions such as
  `RECORD_AUDIO`, and each one must be declared and justified.
- No accounts, no analytics, no ads, no third-party tracking SDKs.
  Nothing leaves the device except what the user explicitly shares or
  exports through the system share sheet / file picker.
- Play Data Safety form (expected answers, to confirm at submission):
  no data collected, no data shared; data is stored locally and can be
  deleted by uninstalling or deleting documents in-app.

## Store listing stub (polish deferred)

- **Name:** VersoPad
- **Short description (draft):** A local-first writing studio for
  songs, poems, novels, screenplays, and journals — with rhyme and
  flow tools built in.
- **Full description, screenshots, feature graphic, category, content
  rating, and contact details:** deferred to a later checkpoint
  (Jane rebalance, 2026-12-28). Draft copy must not claim features
  that are not in the shipped build.
