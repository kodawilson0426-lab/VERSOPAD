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

Update (lane D3, 2026-12-28 evening): a full store-listing **draft**
now exists at `docs/LISTING.md` (title, short/full description,
feature bullets, privacy/data-safety answers draft, permission
justifications, screenshot shot-list) — draft only, nothing submitted,
with device-unverified/pending items marked in it. Current build is
0.4.0 (versionCode 4): encrypted bundle + WebDAV sync UI wired,
Drive/Dropbox/Firebase adapters behind config (setup-needed, Connect
not wired), INTERNET + RECORD_AUDIO permissions declared. The
unsigned release build is verified (below); signing is still pending
Jane, and on-device acceptance is still pending. Remaining gates are
the unchecked items in the checklist below.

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

## Pre-release checklist

State as of 2026-12-28 evening (0.4.0, lane D3). Checked = done and
evidenced; unchecked = remaining gate, with owner noted.

- [x] Version bump for 0.4.0: `versionCode 4` / `versionName "0.4.0"`
      in `android/app/build.gradle`, `package.json` in sync. (Repeat
      for the actual release version.)
- [x] Full test suite green at 0.4.0 checkpoint (`npm test` vitest
      616/616), typecheck clean, web build + `cap sync` done,
      `assembleDebug` successful (see `STATE.md`). Re-run at release.
- [x] Unsigned release build verified: `assembleRelease` (R8 minify +
      resource shrink) successful online and offline, artifact
      genuinely unsigned (see "Unsigned release verify" above).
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
      + OAuth redirect capture / Firebase sign-in wiring + real-account
      device test, **only if** Drive/Dropbox/Firebase sync is to ship
      enabled; otherwise they stay setup-needed and listing copy must
      keep saying so.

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
- The 0.4.0 manifest declares `RECORD_AUDIO` +
  `MODIFY_AUDIO_SETTINGS` (voice takes; runtime request only when
  recording starts; microphone hardware not required) and `INTERNET`
  (solely optional, user-configured sync of the encrypted backup
  bundle; no request until the user configures and triggers it;
  cleartext forbidden except localhost). Re-check the final manifest
  before declaring, and keep the justifications in `docs/LISTING.md`
  in sync with it.
- No VersoPad accounts, no analytics, no ads, no third-party tracking
  SDKs, no VersoPad server. Nothing leaves the device except what the
  user explicitly shares/exports, or the encrypted bundle synced to a
  destination the user configured (their WebDAV server in 0.4.0;
  Drive/Dropbox/Firebase only if registered, wired, and enabled
  later). Destinations see ciphertext plus size/timing/`createdAt`.
- Play Data Safety form (draft answers in `docs/LISTING.md`, to
  confirm at submission): no data collected by the developer; the
  optional user-directed encrypted transfer must be disclosed
  accurately; data is stored locally and can be deleted by
  uninstalling or deleting documents in-app; no account deletion
  applies (no accounts).

## Store listing

Drafted in `docs/LISTING.md` (lane D3, 2026-12-28): title, short/full
description, feature bullets, privacy/data-safety answers draft,
permission justifications, screenshot shot-list, and a pre-submission
honesty checklist. Still pending Jane: contact email, privacy-policy
URL, price, on-device screenshots/feature graphic, and submission.
Draft copy must not claim features that are not in the shipped build
— in particular Drive/Dropbox/Firebase sync stays "in preparation"
until registered, wired, and device-tested.
