# S8 — Core / QA / docs (contract v3 universal document core)

Phase 1, 2026-12-28. Ownership honored: `src/native/bridge.ts`,
`native/kotlin/**`, `android/app/src/main/java/**` (Kotlin copies kept
identical, verified with `diff -r`), `tests/core-v3.test.ts`,
`README.md`, `ARCHITECTURE.md`, `CONTEXT.md`, `CHANGELOG.md`,
`LICENSES.md` (unchanged — no new dependencies), this file. No shared
screens/editor/`src/contract.ts` edits, no version bump, no commit.

## What shipped in this lane

Document `docType` + `metadata` end-to-end, identical semantics on the
Kotlin/SQLite path and the TS localStorage fallback:

- **SQLite (DB v3, additive):** `doc_type TEXT NOT NULL DEFAULT 'song'`
  and `metadata_json TEXT NOT NULL DEFAULT '{}'` columns. Fresh installs
  create them in `onCreate`; upgrades add them via
  column-existence-checked `ALTER TABLE` (PRAGMA `table_info`), so a
  downgrade→upgrade re-entry cannot throw duplicate-column. M0/M1 rows
  read back as `song`/`{}` and are never rewritten. Storage
  `schemaVersion` stays 1. Migration logic also exercised against a
  simulated M1 database (defaults applied, re-entry safe,
  preserve-on-omit update).
- **Bridge API (backward compatible):**
  - `createDocument({title, docType?, metadata?})`, plus the existing
    `createDocument(title)` (defaults song/{}) and
    `createDocument(title, {docType?, metadata?})`.
  - `saveDocument({id, title, bodyJson, bodyText, docType?, metadata?})`
    — **omitted = preserve stored value** (autosave safety),
    **present = replace** (metadata wholesale, never merged).
  - `listDocuments()` summaries and `loadDocument`/create/save results
    include `docType` + `metadata`.
  - New exported types `VersoDocumentV3`, `DocumentSummaryV3`,
    `DocumentMetadataV3`, `CreateDocumentOptions`,
    `SaveDocumentOptions` (subtypes of the contract types, since
    `src/contract.ts` is coordinator-owned and its
    `VersoDocument`/`DocumentSummary`/plugin shapes don't yet carry the
    v3 fields — coordinator may fold these in at integration).
  - SectionKind expansion support: `SECTION_KINDS_V3`,
    `isSectionKindV3`, `DOCUMENT_TYPES`, `isDocumentType`,
    `DEFAULT_SECTION_KIND_BY_DOC_TYPE` (song verse, novel chapter,
    poem stanza, screenplay scene, journal notes, general part),
    `validateDocumentType`, `validateMetadata` (exported for streams).
- **Validation (mirrored TS ↔ Kotlin, same caps/messages):** docType
  enum (trim/lowercase-normalized); metadata known fields strictly
  sane — bpm 20–400, musical key (`C# minor`, `Bb`, `Am`, modes),
  timeSignature `n/d` (power-of-two denominator), goalWords int
  0–10,000,000, tags ≤50×≤64 chars (trimmed, empties dropped,
  deduped), folder ≤200 chars (empty drops the field), `private`
  boolean, `crypto` exactly `{salt, iv, iterations}` (base64-ish
  8–256 chars, iterations 1–5,000,000; S5's 16-byte salt / 12-byte IV /
  210k iterations pass). Unknown extension keys are preserved as
  bounded generic JSON (≤32 keys/object, ≤2,048-char strings,
  ≤200-entry arrays, ≤4 container levels, ≤16,384 chars serialized) —
  sized so S4's `metadata.screenplay.titlePage` (array of objects)
  round-trips. Present-but-invalid stored values are corruption on the
  TS path; on the native path a corrupt stored metadata row degrades
  to `{}` so the writing always loads.
- **Docs:** README/ARCHITECTURE/CONTEXT/CHANGELOG updated for tonight's
  universal plan (all milestones M1–M9, streams S1–S8, checkpoints,
  M9 release-prep-only) and M1 shipped (0.2.0, GitHub `da2b3dd`).
  CHANGELOG gains an `[Unreleased]` entry; no version claimed.

## Tests actually run

- `npx vitest run tests/core-v3.test.ts` — **19/19 pass** (defaults,
  pre-v3 record migration, corrupt-record rejection, all six docTypes
  round-trip, song + journal-crypto metadata, preserve-on-omit,
  replace-wholesale, copy isolation, extension keys incl. screenplay
  titlePage shape, full validation matrix, section kinds/defaults).
- `tests/bridge-v2.test.ts` — 22/22 pass (no v2 regression).
- `tests/bridge.test.ts` — **1 pre-existing exact-shape assertion now
  fails by design**: line 138 expects a summary without
  `docType`/`metadata`. That file is outside S8 ownership; coordinator
  should add `docType: 'song', metadata: {}` to that expectation at
  integration. Everything else in the file passes.
- `npx tsc --noEmit` — no errors in S8 files (concurrent S3
  `BoardView.tsx` unused-import errors appeared while streams were
  landing; not S8's to fix).
- `./gradlew :app:compileDebugKotlin --offline` (JDK 21) — **passed**
  for the v3 Kotlin. A later small Kotlin delta (extension-cap
  relaxation to match TS) could not be recompiled in this lane: the
  Gradle journal cache was locked by a concurrent daemon build
  (PID 19246, left untouched). The delta is mechanical and was
  reviewed line-by-line; coordinator's checkpoint build is the
  authoritative recompile.

## Notes for the coordinator / other streams

- Local git HEAD at lane start was `d253632` (contract v3) over
  `f1117fb` (M1); docs record M1's GitHub checkpoint as `da2b3dd` per
  the S8 task brief.
- Streams persisting metadata must stay inside the caps above;
  `validateMetadata` is exported from the bridge for pre-flight checks.
- Editor/screen lanes still need to accept the new section kinds
  (chapter/scene/stanza/act/part) in the ProseMirror schema and UI —
  the bridge/store already carry them as bodyJson content untouched.
