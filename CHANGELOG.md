# Changelog

## [5.1.0] — Improvement wave (queued) — 2026-12-29

> Research + ranked plan: docs/PLAN-NEXT-IMPROVEMENTS.md.
> Top wave built in 8 lanes; device verdict + GitHub push
> queued for Jane.

### Added
- Tension & Motif Ink Arc: the tension curve as an ink line over
  ruled paper with motif stamps; gaps break the line honestly.
- Rhyme heatmap: per-line gutter cells (density steps, scheme
  letter, pattern border) and tap-a-family isolate.
- Echo finder: repeated words/phrases near each other, with
  "intentional" marks (Words tab).
- Readability shape: sentence/line-length distributions, long-
  unit share, passive-marker density — described, never graded.
- PDF preflight: export menu warns which characters the PDF
  would replace with "?" and offers DOCX/EPUB instead.
- Genre starting pads: New document can start from any of 150
  workspace x genre-pack skeletons (structure only, deletable).
- 19 new original icons (settings, commands, read, voice notes,
  ideas, help, pin, duplicate, archive, drag grip, play/pause,
  writing-act marks) with semantic fixes across library/canvas.

### Changed
- Last pill wall removed: Page-tools sheet tabs are wrapping
  binder tabs; toolbar act renamed Tools -> Binder, sheet
  renamed Page tools; help copy updated.

## [5.0.0] — Identity overhaul (queued) — 2026-12-29

> "This ain't a DAW, it's a writer's pad." Blueprint:
> docs/BUILD-PAPER-IDENTITY.md. All 8 lanes integrated; device
> verdict + GitHub push queued for Jane
> (docs/TEST-NOTES-IDENTITY.md).

### Changed
- ToolsHub: 19-tab pill wall becomes a binder grouped by writing
  act (Write / Shape / Sound-out / Knowledge / Keep); only the
  active tab mounts, visited tabs stay mounted, tab code loads
  behind dynamic imports with an instant skeleton shell — the
  7.2MB single-chunk open-lag defect (§8) is fixed: shell chunk
  13,030 B raw / 4,770 B gz, largest chunk 234,373 B gz (≤250KB cap).
- Canvas toolbar recomposed two-zone (≤4 labelled primary acts +
  More) so no labelled control can clip; margin rail carries
  tallies/scheme marks; Word Lab modes become margin stamps
  under a serif headline word; sheets peek/dock/full and never
  cover the caret line.
- Density renegotiated: furniture shrinks (12px instrument mono —
  the readability floor won over the paper's 11px sketch; no sub-12
  text ships — 6-10px radii, pills abolished), writing does not
  (sentence floor 14px, editor line-height ≥1.55, contrast audited).
  Touch targets floor at 48dp app-wide; the 44dp cohort is gone.
- Motion tokens (press/ink/margin/page/section/settle/exit)
  with spring linear() curves, bezier fallbacks, and
  reduced-motion zeroing.

### Added
- Perf/audit gates: ToolsHub shell ≤60KB gz, any JS chunk
  ≤250KB gz, tool-open structural budgets, no-pill-wall /
  never-clip / density / motion-token audits
  (tests/perf-budget.test.ts, tests/tool-open-perf.test.ts,
  tests/identity-audits.test.ts).
- Reader un-forked onto THEME_TOKENS injection (no hex in
  reader.css); settings theme mini-pages; help contents leaf;
  library spines/board index cards/binder/journal; panels.css
  migration (ground-on-danger recording text clears AA).

All notable changes to VersoPad. Format follows Keep a Changelog;
versions follow the milestone plan in `docs/REVISED-PLAN-2026-12-28.md`.

## [4.5.0] — Overnight wave 33 final (queued) — 2026-12-29 ~04:20 EST

> Wired sections; overnight M10-M15 session complete.

## [4.4.0] — Overnight wave 32 (queued) — 2026-12-29 ~04:10 EST

> Six depth models, wired sections.

## [4.3.0] — Overnight wave 31 (queued) — 2026-12-29 ~03:58 EST

> Six depth models, wired sections.

## [4.2.0] — Overnight wave 30 (queued) — 2026-12-29 ~03:38 EST

> Six depth models, wired sections.

## [4.1.0] — Overnight wave 29 (queued) — 2026-12-29 ~03:27 EST

> Six depth models, wired sections.

## [4.0.0] — Overnight wave 28 (queued) — 2026-12-29 ~03:18 EST

> Six depth models, wired sections.

## [3.9.0] — Overnight wave 27 (queued) — 2026-12-29 ~03:07 EST

> Six depth models, wired sections.

## [3.8.0] — Overnight wave 26 (queued) — 2026-12-29 ~02:58 EST

> Six depth models, wired sections.

## [3.7.0] — Overnight wave 25 (queued) — 2026-12-29 ~02:50 EST

> Six depth models, wired sections. 3am delivery build.

## [3.6.0] — Overnight wave 24 (queued) — 2026-12-29 ~02:35 EST

> Seven depth models, wired sections.

## [3.5.0] — Overnight wave 23 (queued) — 2026-12-29 ~02:25 EST

> Six depth models, wired sections. 3am delivery build.

## [3.4.0] — Overnight wave 22 (queued) — 2026-12-29 ~02:15 EST

> Seven depth models, wired sections.

## [3.3.0] — Overnight wave 21 (queued) — 2026-12-29 ~02:05 EST

> Five depth models, wired sections.

## [3.2.0] — Overnight wave 20 (queued) — 2026-12-29 ~01:50 EST

> Lexicon 1300, six depth models, wired sections.

## [3.1.0] — Overnight wave 19 (queued) — 2026-12-29 ~01:40 EST

> Seven depth models, wired sections.

## [3.0.0] — Overnight wave 18 (queued) — 2026-12-29 ~01:30 EST

> Six depth models, wired sections. 3am delivery candidate.

## [2.9.0] — Overnight wave 17 (queued) — 2026-12-29 ~01:20 EST

> Seven depth models, wired sections.

## [2.8.0] — Overnight wave 16 (queued) — 2026-12-29 ~01:10 EST

> Seven depth models, wired sections.

## [2.7.0] — Overnight wave 15 (queued) — 2026-12-29 ~01:05 EST

> Data growth, depth models, CSS split.

## [2.6.0] — Overnight wave 14 (queued) — 2026-12-29 ~00:57 EST

> Seven more depth models, wired sections.

## [2.5.0] — Overnight wave 13 (queued) — 2026-12-29 ~00:45 EST

> Seven depth models, wired sections, entry trim.

## [2.4.0] — Overnight wave 12 (queued) — 2026-12-29 ~00:40 EST

> Readability surfaces + five depth models.

## [2.3.0] — Overnight wave 11 (queued) — 2026-12-29 ~00:28 EST

> Data expansions across engine, preset picker, lazy fountain.

## [2.2.0] — Overnight wave 10 (queued) — 2026-12-29 ~00:22 EST

> Wired meaning search, a11y UI, strata expansion, user guide.

## [2.1.0] — Overnight wave 9 (queued) — 2026-12-29 ~00:12 EST

> Meaning search, scheme, beat grid, fingerprints, prompts, a11y.

## [2.0.0] — Overnight wave 8 (queued) — 2026-12-29 ~00:00 EST

> Depth tab, global search wired, new foundation models.

## [1.9.0] — Overnight wave 7 (queued) — 2026-12-28 ~23:55 EST

> Depth analyzers all workspaces, lexicon 520, global search panel.

## [1.8.0] — Overnight wave 6 (queued) — 2026-12-28 ~23:40 EST

> Importers, goals, themes, shortcuts, backup drill, ToolsHub depth.

## [1.7.0] — Overnight wave 5 (queued) — 2026-12-28 ~23:30 EST

> Harmony/rhetoric/continuity, ToolsHub depth, private-copy audit.

## [1.6.0] — Overnight wave 4 (queued) — 2026-12-28 ~23:20 EST

> FDX export, global search, strata/flow analyzers, a11y audit,
> palette/history/presentation readability, lazy panels.

## [1.5.0] — Overnight wave 3 (queued) — 2026-12-28 ~23:10 EST

> Scene/voice model, tension/motif, dataset compiler, bias/license
> gates, ToolsHub depth, Reader/Journal/Help readability.

## [1.4.0] — Overnight wave 2 (queued) — 2026-12-28 ~23:00 EST

> Genre packs, starter lexicon, haptics/motion, rehearsal mode,
> readability across board/screenplay/export/cloud/music/Word Lab.

## [1.3.0] — Overnight M10-M15 wave 1 (queued) — 2026-12-28 ~22:50 EST

> Detailed plan (38k words); foundation/data-safety, rhyme color
> engine, dictionary quick-search, knowledge lenses, story engine,
> poem forms/journal depth, readability standard + Tools hub UI,
> plugin manifest validator. vitest 1514/1514, verify-apk 8/8.

## [1.2.1] — Device bug fix (queued) — 2026-12-28 ~22:31 EST

> Jane device test: Pure Focus "forces itself open" + no camera
> tracking on the typing spot. Root causes: chrome auto-hide ran in
> the normal canvas (all controls vanished 1.2s after typing, and
> re-hid after Pure Focus exit so exit never stuck); cursor
> tracking only ran in Pure Focus on doc changes, nothing tracked
> normal-canvas typing, selection moves, or keyboard resize.
> Fixes: auto-hide gated to stage-light Focus Mode only
> (shouldAutoHideChrome, 2.5s); shared cursor camera in the editor
> (src/editor/camera.ts) — band tracking in normal canvas,
> typewriter in Pure Focus, coalesced rAF, instant scroll while
> typing, re-track on keyboard/viewport resize and focus.
> Reader Mode audited: own teleprompter/section scroll, no typing
> surface, unaffected. vitest 1208/1208 (13 new camera/chrome
> regression tests), tsc clean, verify-apk 8/8, versionCode 13.
> APK releases/VersoPad-1.2.1-debug.apk 13,358,440 bytes sha256
> 818113b80fd3f2c8636f1f44923db20f62f250b61bdff49231b97d3455f6706d.
> Installs over 1.2.0. Push queued for Jane approval.

## [1.2.0] — Final checkpoint (queued) — 2026-12-28 ~19:15 EST

> Error boundary + lazy recovery; WordNet streaming memory;
> canvas compile incl. private-unlocked; compile reorder;
> docs QA; R8 unsigned smoke re-run (fixed lint-fatal backup
> domain). vitest 1195/1195, tsc clean, verify-apk 8/8,
> versionCode 12. APK releases/VersoPad-1.2.0-debug.apk
> 13,358,301 bytes sha256
> 5fa3afaff204b6760fdf941caf3d3c80943a396e91d7fdf6cd60084987fb7d6c.
> Push queued for Jane approval.

## [1.1.0] — Compile + pagination + perf (queued) — 2026-12-28 ~19:05 EST

> Screenplay MORE/CONT'D pagination, acts, title page;
> manuscript/songbook/screenplay compile export with sheet;
> journal stats/prompts/streak correctness, word-level diff,
> inbox convert-to-section; cold-start initial JS -42%.
> vitest 1164/1164, tsc clean, assembleDebug SUCCESSFUL,
> verify-apk 8/8, versionCode 11.
> APK releases/VersoPad-1.1.0-debug.apk 13,351,868 bytes sha256
> e56e81c830481308a3b06ef43e5f5d6717e41a91317e7983f30c939f5888136d.
> Push queued for Jane approval.

## [1.0.0] — Tools depth (queued) — 2026-12-28 ~18:55 EST

> Native rhyme tail-strength ordering (C++/Python/TS agree),
> focus-trap adoption + editor token hues all themes, encrypted
> private beats with migrations, dictionary-wide internal rhyme,
> library bulk select/export/tag/delete, duplicate, sort + pin.
> vitest 1083/1083, C++ 97/97, Python 22/22, tsc clean,
> assembleDebug SUCCESSFUL, verify-apk 8/8, versionCode 10.
> APK releases/VersoPad-1.0.0-debug.apk 13,335,828 bytes sha256
> 4e15c1a5518726dc2ba79cff431bd26d6e864ff92847d2de1fadc131fa63c8cc.
> Push queued for Jane approval.

## [0.9.0] — Encrypted takes + release readiness (queued) — 2026-12-28 ~18:45 EST

> Encrypted voice-take storage with private recording enabled
> (make-private/change-passphrase/remove-privacy migrations,
> honest partial states), focus trap/a11y depth, responsive
> reconciliation (side sheets in landscape, caps/columns aligned,
> safe-area vars), R8 unsigned release smoke passed, Android
> Auto Backup fail-closed (encrypted bundle = migration path).
> vitest 1042/1042, tsc clean, assembleDebug SUCCESSFUL,
> verify-apk 8/8, versionCode 9.
> APK releases/VersoPad-0.9.0-debug.apk 12,148,729 bytes sha256
> 0ec790e5228fe72f811e9cd24f2c05f7dc8b1e748dc9cb0ee501721aeb3e40af.
> Push queued for Jane approval.

## [0.8.0] — UI/UX overhaul + hardening (queued) — 2026-12-28 ~18:30 EST

> Reader Mode + Pure Focus (all docTypes), settings/themes/a11y/
> onboarding wired, animation + responsive breakpoint system for
> all Android sizes, phone-fit panels, internal rhyme + slang
> lexicon, screenplay pagination, goals/continuity, export
> fidelity, private-safe library search, real-server WebDAV/
> PocketBase verification, native/audio/canvas hardening,
> private recording hole closed, voice notes all docTypes.
> vitest 1000/1000, tsc clean, assembleDebug SUCCESSFUL,
> verify-apk 8/8, versionCode 8.
> APK releases/VersoPad-0.8.0-debug.apk 12,135,885 bytes sha256
> bd9e3b489f7959a742ab1b46983b33977ad3d26d03d1cdeb123bc08ac9753dbd.
> Test notes docs/TEST-NOTES-0.8.0.md. Push queued for Jane.

## [0.7.0] — Remove-privacy UI (queued) — 2026-12-28 ~16:40 EST

> Remove-privacy armed-confirm UI + palette command (save-first
> ordering, no silent plaintext path). vitest 648/648, tsc clean,
> assembleDebug SUCCESSFUL, verify-apk 8/8, versionCode 7.
> APK releases/VersoPad-0.7.0-debug.apk 12,072,990 bytes sha256
> 64fff10da6f7533f8eb2b120b738a70ccb3e7ae6faf1ddcbe9a85db77404b1bf.
> Final 18:00 Jane test build (TEST-NOTES-0.7.0.md). Push queued.

## [0.6.0] — PocketBase client + lazy panels (queued) — 2026-12-28 ~16:35 EST

> PocketBase adapter + SyncPanel card (self-host, ciphertext only,
> keep-both), lazy-loaded canvas panels + SyncPanel (entry chunk
> ~313kB), verify-apk.sh parameterized (8/8 on this APK),
> remove-privacy logic+tests (UI wiring documented, not yet in
> canvas), Python 20/20 + C++ host 94/94 re-verified.
> vitest 648/648, tsc clean, assembleDebug SUCCESSFUL.
> APK releases/VersoPad-0.6.0-debug.apk 12,071,478 bytes sha256
> 7f932ca8e89cd7579ab444025052c0119d7af7236dbcc39462cdbe29a7a91120.
> Supersedes 0.5.0 as 18:00 Jane test build (TEST-NOTES-0.6.0.md).
> Push queued for Jane approval. On-device unverified.

## [0.5.0] — OAuth wiring + polish (queued for Jane approval) — 2026-12-28 ~16:30 EST

> Drive/Dropbox connect flow wired (deep-link redirect capture,
> Keystore token store + pending PKCE, browser sign-in, encrypted
> upload/download keep-both), Firebase email/password behind Jane's
> apiKey, audio ordering flake fixed at root, WordNet chunked parse
> (~1.5-1.9s block removed), bundle code-split (entry 889→357kB),
> a11y/contrast CSS fixes, LICENSES/README/LISTING completed.
> Verified: vitest 631/631 (18 files), tsc clean, assembleDebug
> SUCCESSFUL, APK v2-signed/zipalign OK versionCode 5.
> APK releases/VersoPad-0.5.0-debug.apk 12,060,434 bytes sha256
> 9578ecec5e8068e24b43948380d32622ea1dce3fba319b63c35c.
> 18:00 Jane test build; notes docs/TEST-NOTES-0.5.0.md.
> Push queued for Jane approval. On-device unverified.

## [0.4.0] — Cloud + hardening checkpoint (queued for Jane approval) — 2026-12-28 ~16:25 EST

> Encrypted backup bundles + WebDAV sync UI, Drive/Dropbox/Firebase
> adapters behind config (setup-needed until Jane registers),
> Keystore secure store, native HTTPS bridge, INTERNET permission
> (optional encrypted sync only), editor insert-at-cursor + cursor
> section pin, make-private/change-passphrase/cleanup, PocketBase
> server/ package, unsigned release build verified (6,639,583 B,
> genuinely unsigned — signing pending Jane secure entry).
> Verified: vitest 616/616 (18 files), tsc clean, Gradle
> assembleDebug SUCCESSFUL, APK v2-signed/zipalign OK versionCode 4.
> APK releases/VersoPad-0.4.0-debug.apk 12,033,740 bytes sha256
> 9222a8f9c64f1ad1e8e12ddf0c913f654baf9e6a0308bc027314122cd4c6c35c.
> Test notes: docs/TEST-NOTES-0.4.0.md. On-device unverified;
> GitHub push queued for Jane approval per checkpoint rule.

## [0.3.0] — All-milestones integration checkpoint — 2026-12-28 ~15:50 EST

> M2–M8 stream modules wired into the shared screens (docs/WIRING.md):
> universal docTypes, Word Lab thesaurus/flow, music tools, board/
> binder/entities, screenplay/Fountain, journal + private encryption,
> creative systems, DOCX/PDF/EPUB export, encrypted backup bundles +
> WebDAV adapter (modules; cloud UI/Keystore/INTERNET next phase),
> release prep (M9 signing still Jane's secure-entry step).
> Verified: vitest 565/565 (16 files), tsc clean, vite build,
> Gradle assembleDebug BUILD SUCCESSFUL, APK v2-signed/zipalign OK,
> versionCode 3, RECORD_AUDIO added, still no INTERNET permission.
> APK releases/VersoPad-0.3.0-debug.apk 11,983,874 bytes sha256
> 483e4d943c2ea6fbdcbae314a7223730b3fb410e3634636b4a76f9ff5d8c1865.
> On-device unverified.

### Added

- Contract v3 universal document model (stream S8 core): every
  document carries `docType`
  (song|novel|poem|screenplay|journal|general) + `metadata` JSON
  (`bpm`, `key`, `timeSignature`, `goalWords`, `tags`, `folder`,
  `private`, `crypto{salt,iv,iterations}`), end-to-end through the
  Kotlin plugin, SQLite, the TS bridge, and the browser-dev fallback.
  `createDocument({title, docType?, metadata?})`; `saveDocument`
  accepts `docType`/`metadata` (omitted = preserve, present = replace
  wholesale); list summaries include both. The M0/M1
  `createDocument(title)` shape still works (defaults song/{}).
- Metadata validation identical on native and fallback paths: sane
  bpm (20–400), musical key, timeSignature, goalWords, capped/deduped
  tags, folder, `private`, exact crypto shape; unknown extension keys
  preserved but bounded generic JSON (≤32 keys/object, ≤2,048-char
  strings, ≤200-entry arrays, ≤4 container levels, ≤16,384 chars
  serialized).
- SectionKind expansion support in the bridge: `chapter|scene|stanza|
  act|part` join the M1 kinds, with specialist default section kind
  per document type (song verse, novel chapter, poem stanza,
  screenplay scene, journal notes, general part).
- Parallel streams S1–S7 build M2–M9 capabilities on the universal
  model (WordLab/flow, music/audio, board/binder, screenplay/Fountain,
  journal + AES-GCM/PBKDF2 encryption, creative systems, DOCX/PDF/EPUB
  export + release prep); their entries land here as checkpoints
  verify. No new dependencies in the S8 core; `LICENSES.md` unchanged.

### Changed

- SQLite DB v2 → v3, additive only: `doc_type` (DEFAULT 'song') and
  `metadata_json` (DEFAULT '{}') columns added with existence-checked
  ALTERs; M0/M1 documents read back as song/{} and are never
  rewritten. Storage `schemaVersion` stays 1. The TS fallback applies
  the same defaults to pre-v3 localStorage records.

## [0.2.0] — M1: rap vertical slice — 2026-12-28

> Status: **shipped** (GitHub checkpoint `da2b3dd`); built in parallel
> lanes, verified off-device at integration; on-device acceptance
> pending Jane.
> versionName 0.2.0, versionCode 2 (`package.json` +
> `android/app/build.gradle`). Debug signing only. Jane was away for
> this build session; the M1 design direction (graphite/amber +
> section spines + rhyme-family colors + stage-light focus) was picked
> by the coordinator as a reversible continuation of the approved M0
> identity, with the three-concept rap-canvas choice deferred to Jane
> (see `CONTEXT.md`). Exact integration test/build results are
> recorded by the coordinator in `STATE.md` at the verified
> checkpoint; this entry does not claim results not yet run.

### Added

- Song sections: verse/hook/chorus/bridge/intro/outro/adlibs/notes
  with labels, section spines/chips, add/reorder/relabel, bar (line)
  numbering, undo/redo, find/replace. M0 documents migrate
  automatically into one "Verse 1" section; section labels are
  excluded from lyric text/analysis.
- CMUdict-backed rhyme/syllable/stress engine in the C++ core
  (contract v2): per-line syllables, stress pattern, end word,
  rhyme groups colored by family, rhyme kinds
  (perfect/multisyllabic/slant/assonance) gated by a strictness
  control (≥0.85 perfect only, ≥0.5 +slant, <0.5 +assonance; default
  0.7). Bundled dictionary asset `assets/cmudict.tsv` compiled by
  `reference/cmudict_compile.py` (license/attribution in
  `LICENSES.md`); no APK size limit, full dictionary ships.
- Honest fallback: unknown words use the M0 heuristic, labeled
  *estimated* (stress unknown); missing/invalid dictionary degrades
  to `dictionaryLoaded: false` + heuristic, never a crash.
- Word Lab v1: rhyme search with strictness and syllable/length
  filters, saved words, user pronunciation overrides (validated
  ARPABET, stored in SQLite, win over the dictionary). Unknown query
  words return no results rather than guesses.
- Export/import: TXT (`[Verse]` lines), Markdown (`## [Verse] label`,
  sections preserved), JSON backup (exact round-trip); Android share
  sheet out, system file picker in; import always creates new
  documents, never overwrites.
- Stage-light focus mode and rhyme-family color identity on the
  graphite/amber base (reversible direction, see above).
- QA: `scripts/verify-apk.sh` now defaults to expecting
  0.2.0/versionCode 2 and also asserts versionCode (8 checks);
  expected values parameterized via `VERSOPAD_EXPECTED_*` env vars so
  older APKs remain checkable.

### Changed

- Analysis contract v1 → v2 (additive: `dictionaryLoaded`, per-line
  endWord/stress/estimated/rhymeGroup/rhymeKind); storage
  `schemaVersion` stays 1; SQLite gains additive `overrides` and
  `saved_words` tables. M0 tests must stay green; old documents still
  open (regression gate at integration).

### Not in M1 (planned, later milestones)

- Word Lab expansion (phrase/synonym/alliteration modes), flow view
  (M2); music tools/performance strip (M3); novel (M4),
  screenwriting (M5), journal + encryption (M6); creative systems
  (M7); DOCX/PDF export + polish (M8); signed release (M9).

## [0.1.0] — M0: toolchain + installable proof — 2026-12-28

> Status: **built and verified off-device.** Debug APK
> `releases/VersoPad-0.1.0-debug.apk` (5,902,292 bytes, sha256
> `ee4c3a99206345bec4ae635e8376fc3c8d21b192196551b8722509f95297981d`)
> passed `scripts/verify-apk.sh` (7/7: apksigner v2, zipalign,
> badging com.coldakoda.versopad / 0.1.0 / minSdk 26 / targetSdk 37).
> Remaining acceptance is Jane's on-device test: install, type, kill
> the app, reopen, text is there. Not yet confirmed on device.

### Added

- Project scaffold: Capacitor 9.2.1 Android app
  (`com.coldakoda.versopad`, versionName 0.1.0, versionCode 1,
  minSdk 26, target/compile SDK 37), React + TypeScript + Vite web
  layer, debug signing only.
- Hybrid foundation proving the seam in one APK:
  - Kotlin `VersoPadNative` plugin with native SQLite document storage
    (our schema) — list/create/load/save/delete.
  - TypeScript/React library + editor on ProseMirror primitives, with
    autosave through the typed native bridge (localStorage fallback
    with identical semantics for browser development).
  - C++ native analysis core over JNI: line/word/character counts and
    per-line *estimated* syllables (original deterministic heuristic,
    labeled "estimated" in the UI).
  - Python reference implementation and golden test vectors; C++, TS,
    and Python results must agree exactly under contract v1.
- Shared contract v1 (`docs/CONTRACT.md`, `src/contract.ts`): document
  model, plugin interface with validation rules, analysis shape.
- Original design system, components, and hand-drawn SVG icons; Android
  system fonts; no external assets, no Tiptap/Tailwind/shadcn/Lucide.
- Documentation: README (build/install), ARCHITECTURE, CONTEXT
  (decisions log), LICENSES (dependency attribution), per-lane reports
  in `docs/lanes/`.
- QA: `scripts/verify-apk.sh` — signature, alignment, and badging
  checks (package, versionName, min/target SDK) with PASS/FAIL summary
  and non-zero exit on failure.

### Not in M0 (planned, later milestones)

- Rap vertical slice: song sections, bar numbering, undo/redo,
  search/replace, TXT/Markdown/JSON export-import (M1).
- CMUdict-backed rhyme/syllable/stress engine replacing the heuristic
  estimate (M1); Word Lab v1 shipped in M1, expansion + flow view
  (M2); music tools (M3); novel
  (M4), screenwriting (M5), journal with passphrase encryption (M6);
  creative systems (M7); DOCX/PDF export + polish (M8); signed release
  (M9).
- Release keystore and any store distribution.
