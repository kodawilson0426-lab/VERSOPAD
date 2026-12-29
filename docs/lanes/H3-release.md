# H3 — Release readiness: R8 unsigned smoke + docs (wave 2, 2026-12-28)

HEAD 0.8.0 (versionCode 8). Files touched: `docs/RELEASE.md`,
`docs/LISTING.md`, this file. `android/app/proguard-rules.pro`
inspected, **not changed** (evidence below). No keystore, no signing
secrets, no commit/push/version bump.

## Build run (7-step smoke, docs/RELEASE.md)

- `npm run build` clean; `npm test` vitest **1000/1000** (23 files).
- `npx cap sync android` — `@capacitor/app@9.0.3`, assets copied.
  Caveat: wave-2 lanes began editing `src/` concurrently right after
  the sync, so the artifact proves HEAD 0.8.0 as synced, not the
  in-flight tree. Re-sync + re-run on the final candidate.
- `./gradlew :app:assembleRelease --offline` (JDK 21 env per
  L1-toolchain, refreshed truststore-jdk21.jks): **BUILD SUCCESSFUL
  5m 14s**, designed UNSIGNED log line, no
  `keystore.properties`/env credentials present,
  `:app:minifyReleaseWithR8` clean (no missing-class errors).
- Artifact `app-release-unsigned.apk`: **6,742,560 B**, sha256
  `b5c9971648b8e3a8b31eac0dbfb854b7e604d504af695bc478057dbe758c4523`.
  `apksigner verify` DOES NOT VERIFY (missing MANIFEST.MF) —
  genuinely unsigned. `zipalign -c 4` OK.
- Badging: `com.coldakoda.versopad` vc8 / 0.8.0, min26/target37,
  perms RECORD_AUDIO + MODIFY_AUDIO_SETTINGS + INTERNET + AndroidX
  `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`, native
  arm64-v8a/armeabi-v7a/x86_64, mic/touchscreen not required.
- Shrink vs 0.8.0 debug (12,135,885 B): −44%. Dex 8 files/10.62 MB
  raw → 1/1.04 MB; resources.arsc 282,048 → 185,092 B, res entries
  354 → 290; native libs 2.02 → 1.24 MB. Remaining bulk is assets:
  wordnet.tsv (3.34 MB compressed) + cmudict.tsv (0.90 MB) ≈ 63%.
- Mapping: `mapping.txt` 6,779,282 B (+ usage/seeds/resources/
  configuration) in `app/build/outputs/mapping/release/` — archive
  the signed build's copy with any distribution.
- Content smoke: cmudict.tsv+license, wordnet.tsv+license,
  index.html + 19 JS/CSS chunks (incl. ReaderMode), capacitor
  config/plugins json, `libversopad_core.so` all 3 ABIs — present.

## Keep-rule audit (why proguard-rules.pro unchanged)

Mapping: `VersoPadNativePlugin`, `AppPlugin`
(`com.capacitorjs.plugins.app` — covered by the `@CapacitorPlugin`
keep, not `com.getcapacitor.**`), `NativeCore`, `MainActivity` all
unrenamed. All 25 `@PluginMethod` names + 3 JNI names
(`nativeSetDictionary`/`analyzeText`/`rhymeSearch`) present in the
release dex; every `.so` exports matching
`Java_com_coldakoda_versopad_NativeCore_*` symbols. Merged manifest
components (MainActivity, FileProvider, AndroidX startup/profile
installer) are manifest-kept by R8. Minor: `.so` exports a dead
`validatePronunciation` JNI symbol (no Kotlin `external fun`) —
harmless. Name preservation ≠ proven runtime dispatch: minified
on-device smoke is still required.

## Docs updated

- RELEASE.md: H3 update note, full H3 verify section, checklist
  moved to 0.8.0 (settings/Reader/Focus wired item closed), privacy
  notes to 0.8.0 merged manifest, new gates (Auto Backup, Blaze).
- LISTING.md: 0.8.0 accuracy — Reader Mode/Pure Focus/settings/
  themes/help now claimed as device-unverified (pending-wiring marks
  removed); WebDAV/PocketBase real-server-verified off-device (G7),
  still device-unverified; Firebase Blaze warning; Auto Backup
  disclosure flag; DYNAMIC_RECEIVER permission note; Reader
  screenshot added.

## Risks / remaining Jane gates

1. **Keystore** creation + passwords via secure entry (Jane only).
2. **Device smoke** of signed/debug-signed-equivalent minified build
   on Note10+ (cold start, CRUD, analysis, mic, export/share,
   private lock, sync) — nothing on-device verified yet.
3. **Privacy-policy URL**, contact email, price (listing).
4. **Provider registration** Drive/Dropbox if shipping enabled.
5. **Firebase Blaze decision** — Storage needs pay-as-you-go Blaze;
   default skip under $0/no-billing.
6. **Android Auto Backup posture** — `allowBackup="true"`, only
   secure-store excluded; ordinary docs can enter device backup.
   Disclose in data-safety or tighten rules before submission.
7. Re-run smoke on final candidate after wave-2 integration
   (concurrent edits during H3) and archive its mapping.txt.
