# STATE — VersoPad (Universal Creative Writing Studio)

Updated: 2026-12-28 ~16:40 EST (0.7.0 built = 18:00 Jane test APK;
0.4.0–0.7.0 pushes QUEUED for Jane approval; all buildable scope
done, remaining items Jane-gated).

## Tonight (Jane, away, auto-approved checkpoints)
ALL milestones M1-M9 together as parallel streams across 8 lanes,
capabilities universal across document types (rap/novel/poetry/
screenplay/journal/general), quality gate over breadth. Jane moved
checkpoint times to coordinator discretion (verified APK + GitHub push
checkpoints through the evening, final report 22:00 EST); rebalance
toward hard/important work (rhyme, Fountain, journal encryption,
document model), trim easy/polish, open source to save time. Working
schedule: M1 checkpoint landed early ~15:23 (GitHub da2b3dd);
0.3.0 integration checkpoint built ~15:50 and pushed bf91f88 under
the then-active auto-approval (wordnet.tsv excluded, snapshot 413;
regenerate via reference/wordnet_compile.py). Jane then changed the
rule (~15:51): fixed checkpoint times 16:00/17:00/18:00/18:45/20:28/
22:00 EST, each integrate/test/APK/local-commit then report ready
for HIS approval before push; if absent, keep building and queue.
Phase 2 (cloud UI, native secure-store/HTTP+INTERNET, hardening/
release-verify/PocketBase) targets 17:00 checkpoint-ready. M9 =
release prep only; signing keystore/password via Jane secure entry.

## 0.7.0 checkpoint (~16:40 EST, push queued)
- releases/VersoPad-0.7.0-debug.apk 12,072,990 B sha256
  64fff10da6f7533f8eb2b120b738a70ccb3e7ae6faf1ddcbe9a85db77404b1bf
  versionCode 7, verify-apk 8/8, vitest 648/648.
- Remove-privacy UI complete. All tonight scope built; remaining:
  Jane device verdict, push approvals, cloud registration,
  keystore secure entry, real-server verification.

## 0.6.0 checkpoint (~16:35 EST, push queued)
- releases/VersoPad-0.6.0-debug.apk 12,071,478 B sha256
  7f932ca8e89cd7579ab444025052c0119d7af7236dbcc39462cdbe29a7a91120
  versionCode 6, verify-apk 8/8. vitest 648/648.
- PocketBase client wired, lazy panels, remove-privacy logic.
- Remaining: Jane test verdict + push approval, cloud registration,
  keystore, remove-privacy UI, real-server/device verification.

## 0.5.0 checkpoint (~16:30 EST, push queued)
- releases/VersoPad-0.5.0-debug.apk 12,060,434 B sha256
  9578ecec5e8068e24b43948380d32622ea1dce3fba319b63c35c, versionCode 5,
  v2-signed/zipalign OK. vitest 631/631, tsc clean.
- OAuth connect wired (deep links, Keystore tokens), Firebase
  email/password behind Jane apiKey, audio flake fixed, WordNet
  chunked parse, code-split, a11y, docs/listing complete.
- Next: Jane 18:00 test + approval; checkpoints 18:45/20:28/22:00.

## 0.4.0 checkpoint (~16:25 EST, push queued for Jane)
- releases/VersoPad-0.4.0-debug.apk 12,033,740 B sha256
  9222a8f9c64f1ad1e8e12ddf0c913f654baf9e6a0308bc027314122cd4c6c35c
  v2-signed, zipalign OK, versionCode 4, INTERNET+RECORD_AUDIO.
  vitest 616/616, tsc clean, assembleDebug SUCCESSFUL.
- Cloud UI wired (bundle export/import, WebDAV + Keystore creds,
  provider setup-needed cards), native secure store + HTTPS bridge,
  editor insert/cursor, privacy completion, PocketBase server/,
  unsigned release verified. docs/TEST-NOTES-0.4.0.md for Jane 18:00.
- Remaining tonight: provider OAuth redirect capture + token store
  wiring, Firebase ID-token wiring, polish from Jane test verdict,
  checkpoints 18:00/18:45/20:28/22:00 (pushes on Jane approval).

## 0.3.0 checkpoint (~15:50 EST)
- releases/VersoPad-0.3.0-debug.apk 11,983,874 bytes sha256
  483e4d943c2ea6fbdcbae314a7223730b3fb410e3634636b4a76f9ff5d8c1865
  v2-signed, zipalign OK, versionCode 3/0.3.0, min26/target37,
  RECORD_AUDIO+MODIFY_AUDIO_SETTINGS, NO INTERNET. WordNet+CMUdict
  assets inside APK.
- All stream modules wired (I1 library/App, I2 canvas, I3 native:
  shareFile, mic grant, editor v3 kinds, contract fold-in).
  vitest 565/565, tsc clean, Gradle assembleDebug SUCCESSFUL
  (Gradle 9.8.2 wrapper dist; stale daemons holding journal lock
  killed). On-device unverified.
- Cloud: S9 encrypted bundles + WebDAV adapter built/tested (11/11),
  NOT yet UI-wired; no INTERNET permission yet. S10 Drive/Dropbox/
  Firebase adapters in flight (behind config, setup-needed state).
  docs/RESEARCH-CLOUD.md + docs/REGISTRATION-CLOUD.md in repo.
  Next phase: cloud UI (bundle export/import first), Keystore
  credential/token store, native HTTP if WebView CORS blocks,
  PocketBase server/ package, polish/hardening, release-prep verify.

## Stream modules built (wired in 0.3.0)
- S1 WordLab/flow + WordNet 3.1 thesaurus (license verified, notice in
  public/wordnet-LICENSE.txt, asset public/wordnet.tsv 10.6MB/152,921
  entries) tests 29/29.
- S2 audio: metronome count-in/subdivisions/swing, beat player persisted
  per doc, voice recorder pinned to sections, take export, line-follow;
  tests 53/53. Needs RECORD_AUDIO + WebView mic grant (I3).
- S3 board/binder/entities/goals + BinderPanel/EntityPanel/touch drag;
  tests 39/39. Entity store plaintext — never for private docs.
- S4 screenplay: Fountain parser/generator round-trip, SmartType, scene/
  character/beat panels, revisions; tests 38/38.
- S5 journal/crypto: AES-GCM-256 + PBKDF2 210k, private session
  (in-memory unlock, auto-lock, export guards); tests 58/58.
- S6 creative: snapshots/branching, diff, clipboard, inbox, command
  palette, presentation + panels; tests 52/52. Plaintext — private guard.
- S7 export DOCX/PDF(+TOC)/EPUB(per-section) original generators +
  release prep (R8, external signing config, docs/RELEASE.md);
  tests 44/44 with export.test. Binary share bridge = I3.
- S8 core v3: docType+metadata end-to-end, SQLite additive migration;
  tests core-v3 19/19. Editor v3 section kinds = I3.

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
