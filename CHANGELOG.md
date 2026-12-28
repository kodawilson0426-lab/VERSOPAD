# Changelog

All notable changes to VersoPad. Format follows Keep a Changelog;
versions follow the milestone plan in `docs/REVISED-PLAN-2026-12-28.md`.

## [0.2.0] — M1: rap vertical slice — 2026-12-28

> Status: **M1 feature set built in parallel lanes; verified
> off-device at integration; on-device acceptance pending Jane.**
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
