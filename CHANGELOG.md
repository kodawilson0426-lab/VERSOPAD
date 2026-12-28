# Changelog

All notable changes to VersoPad. Format follows Keep a Changelog;
versions follow the milestone plan in `docs/REVISED-PLAN-2026-12-28.md`.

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
  estimate (M1); Word Lab + flow view (M2); music tools (M3); novel
  (M4), screenwriting (M5), journal with passphrase encryption (M6);
  creative systems (M7); DOCX/PDF export + polish (M8); signed release
  (M9).
- Release keystore and any store distribution.
