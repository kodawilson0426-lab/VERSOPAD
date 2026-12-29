# Changelog

All notable changes to VersoPad. Format follows Keep a Changelog;
versions follow the milestone plan in `docs/REVISED-PLAN-2026-12-28.md`.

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
