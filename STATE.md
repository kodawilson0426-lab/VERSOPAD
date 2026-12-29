# STATE — VersoPad (Universal Creative Writing Studio)

## 5.1.0 improvement wave (2026-12-29, push queued)
- Jane asked how VersoPad can be made better (UI/UX/animation/
  icons, visual tools, writing-style tools); research + ranked
  plan in docs/PLAN-NEXT-IMPROVEMENTS.md, top wave built same day
  in 8 lanes, coordinator-integrated.
- Shipped: last pill wall killed (Canvas Page-tools sheet is now
  wrapping binder tabs; toolbar act renamed Binder, sheet Page
  tools); 19 new original icons + semantic fixes (Voice notes,
  Ideas, Commands, More, Settings/Read/Help/Pin/Duplicate etc.);
  Tension & Motif Ink Arc strip; rhyme heatmap gutter cells +
  tap-family isolate; Echo finder (repeated words/phrases,
  intentional marks) and Readability shape (distributions, no
  grade) in Words tab; PDF preflight warning in export menu
  (characters PDF would turn into "?", DOCX/EPUB offered);
  genre starting pads in New document (150 workspace x pack
  skeletons, structure only, deletable).
- Honest limits: tension tags session-only; rhyme density is
  end-rhyme only; readability syllables estimated; echo/
  readability describe, never grade. Nothing device-verified.
- releases/VersoPad-5.1.0-debug.apk 16,082,080 B sha256
  baf284757bd21fc2c93bc86ce6240cfd3bc5dc9aacbe71d5b7f6859eab9f0459
  versionCode 48 (installs over 5.0.0), verify-apk 8/8.
  Verification: tsc clean; vitest 212/212 files pass; vite build
  OK; Gradle assembleDebug BUILD SUCCESSFUL (egress CA rotated
  again, truststore refreshed with backup).
- Jane's gates: device verdict 5.0.0 + 5.1.0, GitHub push
  approval (5.0.0 + 5.1.0 queued), plan decisions in
  PLAN-NEXT-IMPROVEMENTS.md §6.

## 5.0.0 identity overhaul FINAL (2026-12-29, push queued)
- "Writer's pad, not a DAW" (docs/BUILD-PAPER-IDENTITY.md): pad
  tokens/motion, ToolsHub binder spine split (mount-active +
  visited-set, per-tab chunks, skeleton shell), two-zone never-clip
  toolbar + margin rail, WordLab stamps/Flow brackets, library
  spines/board/binder/journal, reader un-fork (THEME_TOKENS
  injection, no hex in reader.css), settings mini-pages, help leaf,
  panels migration, perf/identity audits.
- Integration decisions: 12px readability floor wins over the
  paper's 11px instrument sketch (no sub-12 text); 48dp touch floor
  app-wide (44 cohort deleted, incl. panelUi TOUCH_TARGET_PX);
  unused lane-1 pad primitives + dead global wordlab/settings
  blocks removed so initial CSS meets budget (74,769 B ≤ 75,000).
- releases/VersoPad-5.0.0-debug.apk 16,058,198 B sha256
  5b5899b67928cb2a306935e14895d19e736cbc1e2cc0eb7208e819633f62799c
  versionCode 47 (installs over 4.5.0), verify-apk 8/8.
- Verification: tsc clean; vitest 7277/7279 in full run (2 latency
  benchmarks failed under parallel load, pass isolated: dictionary
  p95 6.02ms, meaning p95 48.53ms); vite build OK; ToolsHub shell
  4,770 B gz (≤60KB), largest chunk story 234,373 B gz (≤250KB);
  C++ host 121/121; Python reference 61/61.
- Jane's gates: device verdict (docs/TEST-NOTES-IDENTITY.md — lag,
  toolbar, spine hub, margin, stamps), GitHub push approval.
  Nothing here is device-verified yet.

Updated: 2026-12-28 ~22:50 EST (overnight M10-M15 session; 1.3.0 built,
push QUEUED for Jane approval; APK deliveries 03:00 + 05:00 EST).

## 4.5.0 overnight wave 33 FINAL (~04:20 EST, push queued)
- Wired wave-32 sections (chiasmus/quest/home/animal/breakdown/
  body-word); docs to 4.5.0 final. Overnight session complete:
  waves 1-33, 1.3.0 -> 4.5.0 on top of 1.2.1 focus/camera fix.
- releases/VersoPad-4.5.0-debug.apk 16,133,266 B sha256
  a8147083d9ce0f530d14b7365bb1e614ab00850acbcb1f90fe45ec1b599beb30
  versionCode 46, verify-apk 8/8, vitest 7189 excl benchmarks
  (benchmarks pass isolated: dictionary p95 6.06ms, meaning
  p95 17.55ms), tsc clean, C++ host 121/121, Python 61/61,
  R8 unsigned release builds (10,016,349 B, unsigned).

## 4.4.0 overnight wave 32 (~04:10 EST, push queued)
- Wired wave-31 sections (anaphora/comedy/social/vehicle/build/
  place-word); chiasmus/quest/home/animal/breakdown/body models;
  docs to 4.3.0.
- releases/VersoPad-4.4.0-debug.apk 15,985,730 B sha256
  7b5e31b377b38e2579f68a277f6c7d938910ae9bedafe0979ecb97c4b8bf2488
  versionCode 45, verify-apk 8/8, vitest 7189 excl benchmarks.

## 4.3.0 overnight wave 31 (~03:58 EST, push queued)
- Wired wave-30 sections; anaphora/comedy/social/vehicle/build/
  place-word models; docs to 4.2.0. CA rotated, truststore refreshed.
- releases/VersoPad-4.3.0-debug.apk 15,849,686 B sha256
  d64f1a9014e58888ee3fd15b2271caf46a11810db1dd3a0e55d8f447017ecc3c
  versionCode 44, verify-apk 8/8, vitest 6941 excl benchmarks.

## 4.2.0 overnight wave 30 (~03:38 EST, push queued)
- Wired wave-29 sections; apostrophe/horror/work/prop/drop/time
  models; docs to 4.1.0.
- releases/VersoPad-4.2.0-debug.apk 15,700,814 B sha256
  7818560e66052c4b1518a7849f4eb3fe9011c27a74a07cb55817d33a39e87108
  versionCode 43, verify-apk 8/8, vitest 6709 excl benchmarks.

## 4.1.0 overnight wave 29 (~03:27 EST, push queued)
- Wired wave-28 sections; simile/romance/movement/costume/
  postchorus/color models; docs to 4.0.0.
- releases/VersoPad-4.1.0-debug.apk 15,568,686 B sha256
  0a247e48d2199788d45d87c750623ccfa44c8bf9a5f512e375854a558fb59c52
  versionCode 42, verify-apk 8/8, vitest 6478 excl benchmarks.

## 4.0.0 overnight wave 28 (~03:18 EST, push queued)
- Wired wave-27 sections; personification/mystery/food/lighting/
  prechorus/number models; docs to 3.9.0; private-copy example fixed.
- releases/VersoPad-4.0.0-debug.apk 15,443,926 B sha256
  065bee1d3d878101d1570522a2866bb7b7c749ac7c285d067aa49bdd62552f7f
  versionCode 41, verify-apk 8/8, vitest 6256 excl benchmarks.

## 3.9.0 overnight wave 27 (~03:07 EST, push queued)
- Wired wave-26 sections; euphemism/backstory/sleep/sound/verse/
  abbreviation models; docs to 3.8.0.
- releases/VersoPad-3.9.0-debug.apk 15,309,774 B sha256
  2196c1a1c49423e888ebb376e41ebb93223c0eb841a00f0a3a0a84b40a822004
  versionCode 40, verify-apk 8/8, vitest 6027 excl benchmarks.

## 3.8.0 overnight wave 26 (~02:58 EST, push queued)
- Wired wave-25 sections (irony/opening-story/people/montage/outro/blend);
  hyperbole/climax/weather/camera/chorus/prefix models; docs to 3.7.0.
- releases/VersoPad-3.8.0-debug.apk 15,184,002 B sha256
  804177eda025feef4092853755ea9d5f8215dc5f9e88074929907dd70d88a6e0
  versionCode 39, verify-apk 8/8, vitest 5816 excl benchmarks.

## 3.7.0 overnight wave 25 (~02:50 EST, push queued) — 3AM DELIVERY
- Wired wave-24 sections; irony/opening-story/people/montage/outro/
  blend models.
- releases/VersoPad-3.7.0-debug.apk 15,061,438 B sha256
  bdebbfafce68cfd7b9d58ad78d4f54e4e93f6aa81b81ff396bd040009d0e6963
  versionCode 38, verify-apk 8/8, vitest 5586 excl benchmarks.

## 3.6.0 overnight wave 24 (~02:35 EST, push queued)
- Wired wave-23 sections; paradox/reveal/place/transition/intro/
  compound/sync-health models.
- versionCode 37, verify-apk 8/8, vitest 5378 excl benchmarks.

## 3.5.0 overnight wave 23 (~02:25 EST, push queued) — 3AM DELIVERY
- Wired wave-22 sections; allusion/ending/energy-journal/opening/
  bridge/root models.
- releases/VersoPad-3.5.0-debug.apk 14,842,422 B sha256
  d388d869ec17ffbedf74893ec6a3b21134e7a9ed67ca8e37a32926ad9a2aaa30
  versionCode 36, verify-apk 8/8, vitest 5119 excl benchmarks.

## 3.4.0 overnight wave 22 (~02:15 EST, push queued)
- Wired wave-21 sections; symbol/timeline-story/season/location/
  tempo/suffix/privacy-health models.
- versionCode 35, verify-apk 8/8, vitest 4939 excl benchmarks.

## 3.3.0 overnight wave 21 (~02:05 EST, push queued)
- Wired wave-20 sections; motif/subplot/ritual/action/groove models
  (prefix lane still in flight, lands next wave).
- releases/VersoPad-3.3.0-debug.apk 14,653,606 B sha256
  2f5f2697317ce9c392eaf18c83645866ab18508e89f04f13660c2674ac54fda4
  versionCode 34, verify-apk 8/8, vitest 4695 excl benchmarks.

## 3.2.0 overnight wave 20 (~01:50 EST, push queued)
- Wired wave-19 sections; lexicon 1300; refrain/foreshadow/timeline/
  ensemble/delivery/homophone models. CA rotated, truststore refreshed.
- releases/VersoPad-3.2.0-debug.apk 14,535,578 B sha256
  21d1ec4c4253e15e294a1e9549d25acd87c5680ec89da2db031010c3253257aa
  versionCode 33, verify-apk 8/8, vitest 4524 excl benchmarks.

## 3.1.0 overnight wave 19 (~01:40 EST, push queued)
- Wired wave-18 sections; cadence/setting/goal/beat/flow/antonym/
  session-health models.
- versionCode 32, verify-apk 8/8, vitest 4338 excl benchmarks.

## 3.0.0 overnight wave 18 (~01:30 EST, push queued)
- Wired wave-17 sections; tone/conflict/dream/subtext/energy/
  synonym models. 3am delivery candidate.
- releases/VersoPad-3.0.0-debug.apk 14,310,190 B sha256
  a5dbaaf3d192375be839a94fd0f1231666dc9de49bc508231d65bbb132f0f744
  versionCode 31, verify-apk 8/8, vitest 4094 excl benchmarks.

## 2.9.0 overnight wave 17 (~01:20 EST, push queued)
- Wired wave-16 sections; voice/character/memory/revision/hook/
  idiom/search-health models.
- versionCode 30, verify-apk 8/8, vitest 3909 excl benchmarks.

## 2.8.0 overnight wave 16 (~01:10 EST, push queued)
- Wired wave-15 sections; imagery/arc/format/letter/structure/
  etymology/export-health models.
- versionCode 29, verify-apk 8/8, vitest 3669 excl benchmarks.

## 2.7.0 overnight wave 15 (~01:05 EST, push queued)
- Wired wave-14 sections; lexicon 1050, strata +300, narrative/
  world/rhythm/gratitude models; library CSS out of JS (entry 308k,
  CSS budget reallocated +5k, total initial down).
- versionCode 28, verify-apk 8/8, vitest 3429 excl benchmarks.

## 2.6.0 overnight wave 14 (~00:57 EST, push queued)
- Wired wave-13 sections; sound/theme/reflection/production/melody/
  collocation/focus depth models.
- versionCode 27, verify-apk 8/8, vitest 3305 excl benchmarks.

## 2.5.0 overnight wave 13 (~00:45 EST, push queued)
- Depth sections wired; metaphor/pacing/coverage/habit/voicing/
  backup-health/register models; Library labels inlined (entry 310k).
- releases/VersoPad-2.5.0-debug.apk 13,834,273 B sha256
  34fff3cb9d6ccae57494a06856083544769414b4093f8adacd8f2963bcd1d9e7
  versionCode 26, verify-apk 8/8, vitest 3072 excl benchmarks.

## 2.4.0 overnight wave 12 (~00:40 EST, push queued)
- Readability: Board/Screenplay/Performance/WordLab 48dp + labels;
  prosody/dialogue/mood/reading/word-family depth models.
- versionCode 25, verify-apk 8/8, vitest 2869 excl benchmarks.

## 2.3.0 overnight wave 11 (~00:28 EST, push queued)
- Snapshot/fingerprint/prompts in ToolsHub, compile preset picker,
  lexicon 800, genre +40, lenses +12, harmony +20, forms +15,
  rhetoric +15, fountain import lazy split (initial JS 560k).
- releases/VersoPad-2.3.0-debug.apk 13,784,495 B sha256
  d5948c02e8777ee5abc33325e6de2a186a7d6067f475f054e96b773f689ab551
  versionCode 24, verify-apk 8/8, vitest 2713 excl benchmarks.

## 2.2.0 overnight wave 10 (~00:22 EST, push queued)
- Meaning search/scheme/beat-grid in ToolsHub, a11y settings UI,
  snapshot diff, presence, print layout, strata +300, rehearsal
  score, user guide.
- versionCode 23, verify-apk 8/8, vitest 2669 excl. 2 benchmarks
  (pass isolated), tsc clean. APK sha256 in release listing.

## 2.1.0 overnight wave 9 (~00:12 EST, push queued)
- ToolsHub goals/themes/shortcuts, Settings plugins, meaning search
  (p95 16ms @30k after posting cap), rhyme scheme, beat grid, voice
  fingerprints, journal prompts, a11y settings model.
- releases/VersoPad-2.1.0-debug.apk sha256 recorded in git log msg;
  versionCode 22, verify-apk 8/8, vitest 2575 (benchmark flaky under
  parallel load, passes isolated), tsc clean.

## 2.0.0 overnight wave 8 (~00:00 EST, push queued)
- ToolsHub Depth tab (16 tabs), Library "Search all pieces" wired,
  barrels, dictation/stylus/compile-presets/plugin-manager models,
  lazy Binder/Inbox/JournalHome (entry 302k).
- releases/VersoPad-2.0.0-debug.apk 13,645,102 B sha256
  b5f05540ffe81d26a3030d884139e2e20d0f300e4b280ec8be5d837ec12e9fef
  versionCode 21, verify-apk 8/8, vitest 2407/2407, tsc clean.

## 1.9.0 overnight wave 7 (~23:55 EST, push queued)
- Global search panel, lexicon 520 entries, screenplay/novel/poem/
  journal/rap depth analyzers, cloud error copy, scrim token.
- releases/VersoPad-1.9.0-debug.apk 13,603,375 B sha256
  712ce8033b2bf4f75ceb3c734006c352de79e4518906c1943545e60840aaee74
  versionCode 20, verify-apk 8/8, vitest 2257/2257, tsc clean.
  Note: egress CA rotated again, truststore refreshed.

## 1.8.0 overnight wave 6 (~23:40 EST, push queued)
- ToolsHub harmony/rhetoric/continuity; importers, goals, themes,
  shortcuts, backup drill, golden vectors, listing/privacy drafts.
- releases/VersoPad-1.8.0-debug.apk 13,590,067 B sha256
  fbcd822843456b4da83d17fdcb6ff70b68fea317d4c0d8665e55b951aabfd312
  versionCode 19, verify-apk 8/8, vitest 2121/2121, tsc clean.

## 1.7.0 overnight wave 5 (~23:30 EST, push queued)
- ToolsHub layers/flow/scene/tension; harmony, rhetoric, continuity
  analyzers; private-copy audit; perf budgets; test notes draft.
- releases/VersoPad-1.7.0-debug.apk 13,559,096 B sha256
  1114f27380d2b7e202b61aa0582e01f9d9d5ac0eb36c8ee623d94d0ea6f92272
  versionCode 18, verify-apk 8/8, vitest 1983/1983, tsc clean.

## 1.6.0 overnight wave 4 (~23:20 EST, push queued)
- FDX export, global search, strata lens, flow analyzer, a11y audit
  suite; command palette/history/presentation readability; lazy
  ToolsHub/Help/Settings/Palette (perf budgets held).
- releases/VersoPad-1.6.0-debug.apk 13,508,384 B sha256
  3278755485bd4e2cfc364364ba336293036dfda610b678a2cfef0978655e434d
  versionCode 17, verify-apk 8/8, vitest 1848/1848, tsc clean.

## 1.5.0 overnight wave 3 (~23:10 EST, push queued)
- ToolsHub genre/dictionary-definitions/rehearsal; scene/voice/
  performance model; tension arc + motif tracker; dataset compiler
  (license lanes/provenance); bias/license gates; Reader/Journal/
  Help readability+content.
- releases/VersoPad-1.5.0-debug.apk 13,500,272 B sha256
  ec691bc3eb727c92b76fc7049017902c1b6ab8b6d2bcfaa599ecddcb9b3bcf73
  versionCode 16, verify-apk 8/8, vitest 1713/1713, tsc clean.

## 1.4.0 overnight wave 2 (~23:00 EST, push queued)
- Genre packs all workspaces, original starter lexicon, haptics/
  motion system, rehearsal mode; readability pass board/screenplay,
  export/cloud, music, Word Lab/flow (48dp standard).
- releases/VersoPad-1.4.0-debug.apk 13,436,592 B sha256
  427ff503f90310a4254dd1b15c58e972c206e3a510f694abb482970ddef584b9
  versionCode 15, verify-apk 8/8, vitest 1633/1633, tsc clean.

## 1.3.0 overnight wave 1 (~22:50 EST, push queued)
- Detailed plan docs/PLAN-M10-M15-DETAILED.md (38,447 words).
- M10 foundation (integrity/migrations/resumption), M11 rhyme color
  engine + dictionary quick-search + knowledge engine/lenses,
  M12 story engine, M13 poem forms/journal depth, M14 readability
  audit/labels + declarative plugin manifest, M15 readiness doc.
- Readable Tools hub wired into Canvas (labeled Tools button);
  Library/Settings/Help readability pass (48dp targets).
- releases/VersoPad-1.3.0-debug.apk 13,432,252 B sha256
  fee84c634b45180db952a47bef83255b088cd4bc442a7530d63306a060f6aaab
  versionCode 14, verify-apk 8/8, vitest 1514/1514, tsc clean.

## 1.2.1 device bug fix (~22:31 EST, push queued)
- Jane tested 1.2.0: Pure Focus "forces itself open"; no camera
  tracking on typing spot. Fixed: chrome auto-hide gated to
  stage-light Focus Mode only (was hiding all controls 1.2s after
  typing in normal canvas and after Pure Focus exit); shared
  editor cursor camera (band normal / typewriter Pure Focus,
  keyboard-resize re-track). Reader audited, unaffected.
- releases/VersoPad-1.2.1-debug.apk 13,358,440 B sha256
  818113b80fd3f2c8636f1f44923db20f62f250b61bdff49231b97d3455f6706d
  versionCode 13, verify-apk 8/8, vitest 1208/1208, tsc clean.
  Installs over 1.2.0, no data changes.
- Note: egress CA rotated again; truststore-jdk21.jks refreshed
  (backup .bak-20261228) before Gradle would build.

## 1.2.0 final checkpoint (~19:15 EST, push queued)
- releases/VersoPad-1.2.0-debug.apk 13,358,301 B sha256
  5fa3afaff204b6760fdf941caf3d3c80943a396e91d7fdf6cd60084987fb7d6c
  versionCode 12, verify-apk 8/8, vitest 1195/1195, tsc clean.
- R8 unsigned release smoke RE-RUN at 1.2.0: BUILD SUCCESSFUL,
  7,671,623 B, genuinely unsigned. Caught+fixed invalid lint-fatal
  device_external backup domain from I3.
- Wave 5: error boundary, WordNet memory (64MB heap OOM->completes),
  canvas compile incl private-unlocked, compile reorder, docs QA.
  docs/TEST-NOTES-FINAL.md is Jane script.
- Queued pushes: 0.8.0 458db39, 0.9.0 66eea65, 1.0.0 9cca074,
  1.1.0 28efb11, 1.2.0 (this commit). GitHub head 0357de7.
- Jane gates: device verdict, push approvals, cloud registration,
  Firebase Blaze decision, keystore secure entry, privacy URL/price,
  repo private confirmation.

## 1.1.0 checkpoint (~19:05 EST, push queued)
- releases/VersoPad-1.1.0-debug.apk 13,351,868 B sha256
  e56e81c830481308a3b06ef43e5f5d6717e41a91317e7983f30c939f5888136d
  versionCode 11, verify-apk 8/8, vitest 1164/1164, tsc clean.
- Wave 4: screenplay MORE/CONT'D pagination + acts/title page,
  manuscript/songbook/screenplay compile export + sheet wiring,
  journal stats/prompts/streak correctness + word diff + inbox
  convert-to-section, cold-start initial JS -42%. Lane notes
  docs/lanes/K1..K4, I5.
- Remaining: Jane device verdict, push approvals, cloud
  registration, keystore, Firebase Blaze decision, privacy
  URL/price. Checkpoints 20:28/22:00.

## 1.0.0 checkpoint (~18:55 EST, push queued)
- releases/VersoPad-1.0.0-debug.apk 13,335,828 B sha256
  4e15c1a5518726dc2ba79cff431bd26d6e864ff92847d2de1fadc131fa63c8cc
  versionCode 10, verify-apk 8/8, vitest 1083/1083, tsc clean,
  C++ host 97/97, Python reference 22/22.
- Wave 3: native rhyme tail-strength ordering, focus-trap
  adoption + editor token hues, encrypted private beats +
  dictionary-wide internal rhyme (cmudict web asset via build
  plugin, no drift copy), library bulk select/duplicate/sort/pin.
  Lane notes docs/lanes/J1..J4, I4.
- Remaining: Jane device verdict, push approvals (0.8/0.9/1.0),
  cloud registration, keystore secure entry, Firebase Blaze
  decision (default skip), privacy URL/price. Final 22:00.

## 0.9.0 checkpoint (~18:45 EST, push queued)
- releases/VersoPad-0.9.0-debug.apk 12,148,729 B sha256
  0ec790e5228fe72f811e9cd24f2c05f7dc8b1e748dc9cb0ee501721aeb3e40af
  versionCode 9, verify-apk 8/8, vitest 1042/1042, tsc clean.
- Wave 2: encrypted voice takes (private recording enabled end to
  end; make-private/change-passphrase/remove-privacy migrations),
  focus trap/a11y, responsive reconciliation (side sheets),
  R8 unsigned release smoke passed at 0.8.0 (6.74MB, -44%),
  Auto Backup fail-closed (allowBackup=false + extraction rules;
  encrypted bundle is the device-migration path, UI says so).
  Lane notes docs/lanes/H1..H4, I2/I3.
- Remaining: Jane device verdict, push approvals (0.8.0+0.9.0),
  cloud registration, keystore secure entry, Firebase Blaze
  decision (default skip), privacy URL/price. Final 22:00.

## 0.8.0 checkpoint (~18:30 EST, push queued)
- releases/VersoPad-0.8.0-debug.apk 12,135,885 B sha256
  bd9e3b489f7959a742ab1b46983b33977ad3d26d03d1cdeb123bc08ac9753dbd
  versionCode 8, verify-apk 8/8, vitest 1000/1000, tsc clean.
  Test notes docs/TEST-NOTES-0.8.0.md.
- Continuation session (Jane "keep building" + UI/UX overhaul adds):
  13 lanes + 3 integration lanes. Reader Mode + Pure Focus (all
  docTypes), settings/themes/a11y/onboarding wired, animation +
  responsive breakpoint system (all Android sizes, not just
  Note10+), phone-fit panels, internal rhyme + 162 slang lexicon,
  thesaurus heap 106->47MB, screenplay pagination, goals/
  continuity, export fidelity, private-safe library search,
  real-server WebDAV/PocketBase verification (2 defects fixed),
  native/audio/canvas hardening (100k-word decoration 95->~5ms),
  private recording hole closed, voice notes all docTypes.
  Lane notes docs/lanes/G1..G13, IA/IB/IC.
- Egress CA rotated again 18:18; truststore-jdk21.jks refreshed
  (backup .bak-20261228-1818), build then succeeded.
- Remaining: Jane device verdict (0.7.0/0.8.0), push approval,
  cloud registration, keystore secure entry, encrypted take
  storage, embedded-font PDF. Checkpoints 20:28/22:00 tonight.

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
