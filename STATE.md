# STATE — VersoPad (Universal Creative Writing Studio)

Updated: 2026-12-28 ~15:23 EST (M1 checkpoint; all-milestones night session).

## Tonight (Jane, away, auto-approved checkpoints)
ALL milestones M1-M9 together as parallel streams across 8 lanes,
capabilities universal across document types (rap/novel/poetry/
screenplay/journal/general), quality gate over breadth. Verified
integration checkpoints 16:00, 17:00, 18:00, 18:45, 20:28, 22:00 EST
(APK + GitHub push each). M9 = release prep only; signing keystore/
password must come from Jane via secure entry.

## M1 status: BUILT + VERIFIED off-device (checkpoint ~15:23 EST)
- releases/VersoPad-0.2.0-debug.apk 7.6MB sha256
  6393ee46c8aa7db2dea41e2f0d543238525b8baea1b7773de784548747c39aac
  v2-signed, zipalign OK, versionCode 2/0.2.0, min26/target37, no
  INTERNET permission.
- Sections (8 kinds, reorder, spines, bar gutter, structure rail),
  CMUdict rhyme engine in C++ (135,164 entries bundled, license
  verified BSD-2-style, notice in assets/cmudict-LICENSE.txt),
  strictness, overrides, rhyme highlights, stage-light focus,
  Word Lab sheet + saved words, search/replace, undo/redo,
  TXT/MD/JSON export-import via share/picker.
- Tests: vitest 195/195, Python reference 20/20, C++ host 94/94
  (39 v1 + 55 v2 golden), tsc+vite build PASS, Gradle assembleDebug
  BUILD SUCCESSFUL. On-device still unverified (Jane verdict pending).


## M0 status: BUILT + VERIFIED (on-device acceptance pending Jane)

- Deliverable: `releases/VersoPad-0.1.0-debug.apk` — 5,902,292 bytes,
  sha256 ee4c3a99206345bec4ae635e8376fc3c8d21b192196551b8722509f95297981d.
  Debug-signed (v2), zipalign OK, badging: com.coldakoda.versopad,
  versionCode 1, versionName 0.1.0, minSdk 26, targetSdk 37,
  native-code arm64-v8a/armeabi-v7a/x86_64, no INTERNET permission
  (only the AndroidX dynamic-receiver permission). verify-apk.sh 7/7.
- Hybrid seam in one APK: TS/React library+canvas (original design,
  own SVG icons, system fonts) -> ProseMirror-primitives editor ->
  autosave via typed bridge -> Kotlin VersoPadNative plugin -> native
  SQLite (versopad.db); analysis text -> JNI -> C++ core
  (libversopad_core.so per ABI) -> per-line estimated syllables in UI.
  Python reference + 39 golden vectors pin C++/TS behavior.
- Tests actually run at integration: `npm run build` (tsc strict +
  vite, 44 modules) PASS; `npm test` vitest 129/129 PASS; C++ host
  test vs golden vectors 39/39 PASS; Gradle assembleDebug BUILD
  SUCCESSFUL (100 tasks, AGP 9.4.1/Gradle 9.8.2/JDK 21/SDK 37).
- Toolchain installed: Temurin JDK 21.0.13.1+2
  (~/workspace/android-tools/jdk-21.0.13.1+2), SDK platform 37.0 +
  build-tools 37.0.0, truststore-jdk21.jks with live egress CA.
  Gradle env: see docs/lanes/L1-toolchain.md / README.
- NOT verified: anything on-device (install, WebView rendering,
  keyboard, back button, SQLite kill/reopen, JNI load on ART).
  Jane installs the APK on his Note10+; acceptance = type, kill,
  reopen, text still there.

## Decisions / context

- Plan: docs/REVISED-PLAN-2026-12-28.md (§8 hybrid/original, §9
  open-source tiers). Contract: docs/CONTRACT.md. UI/UX competitor
  research for M1+ identity: docs/RESEARCH-UI-UX.md (Jane likes the
  M0 graphite/amber direction; verse-line motif already in icon/UI).
- Git: local repo on main, checkpoint commits; GitHub
  kodawilson0426-lab/VERSOPAD (Jane created; docs snapshot 5c50319
  pushed by parent). Push cadence: every verified checkpoint.
- Known limitations: syllables are a labeled heuristic estimate
  (CMUdict engine is M1); no sections/rhyme/Word Lab yet (M1);
  debug signing only; dev-only transitive licenses BlueOak-1.0.0 /
  MPL-2.0 in build tooling (don't ship; see LICENSES.md).

## Next concrete task

Jane's on-device M0 acceptance. Then M1 rap vertical slice: song
sections + bar numbering, CMUdict rhyme/syllable engine in C++ core,
Word Lab v1, TXT/Markdown/JSON export-import — design concepts from
docs/RESEARCH-UI-UX.md for Jane before M1 design locks.
