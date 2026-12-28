# VersoPad Architecture

VersoPad is a hybrid Android app: four layers, one shared versioned JSON
contract (`docs/CONTRACT.md`; v1 at M0, M1 addendum = contract v2,
tonight addendum = contract v3 universal),
wrapped with Capacitor 9.2.1
into a real APK (`com.coldakoda.versopad`, minSdk 26, target SDK 37).
The hybrid seam is proven in M0, not bolted on later. Plan:
`docs/REVISED-PLAN-2026-12-28.md` §8–§9.

## Layers

### Kotlin (Android native) — `native/kotlin/com/coldakoda/versopad/`

App shell and everything that must be truly native: the
`VersoPadNative` Capacitor plugin, native SQLite storage using our own
schema, and (in later milestones) Android Keystore encryption, audio
recording/playback, back button/keyboard/haptics, S Pen. Storage is
native SQLite behind the bridge adapter interface — chosen over
Dexie/IndexedDB for archive reliability (see `CONTEXT.md`). M1 adds:
additive SQLite tables for pronunciation overrides and saved words,
share-sheet export (`ACTION_SEND`), file-picker import
(`ACTION_OPEN_DOCUMENT`), and lazy loading of the bundled dictionary
asset (`assets/cmudict.tsv`, read once, bytes passed to the C++ core).

### TypeScript + React (web layer in the APK) — `src/`

Writing canvas, library, and contextual tools. The editor is built by us
directly on ProseMirror primitives (`prosemirror-model/state/view/
commands/history/keymap`) — not Tiptap's prebuilt layer. No Tailwind, no
shadcn/ui, no Lucide: original components, original CSS design system,
hand-drawn SVG icons, Android system fonts. The TS side talks to native
only through the typed bridge (`src/native/bridge.ts`), which also
provides a real localStorage fallback with identical semantics for
browser development (not a mock).

### C++ (NDK native core) — `native/cpp/`

Deterministic analysis engine: M0 shipped line/word/character counts
and estimated syllables; M1 is the phonetic engine — dictionary-backed
syllables/stress, end-word rhyme grouping (perfect / multisyllabic /
slant / assonance, strictness-gated), and rhyme search for Word Lab —
plus search indexing and version diff later. Narrow JNI boundary
(documents/text in, analysis out) via our own Capacitor plugin path, to
contain build/debug cost. Analysis never runs on the typing path in the
UI; calls are debounced off the keystroke path.

### Python (reference, not shipped) — `reference/`

Algorithm research, the CMUdict dictionary compiler
(`reference/cmudict_compile.py`, M1), golden test-vector generation,
metrics. The Python reference implements the same contract
as the C++ core and must produce identical results; shared golden
vectors pin both implementations (and the TS tests) to the same numbers.

## Shared contract (v1 summary)

Full text: `docs/CONTRACT.md`; TS types: `src/contract.ts`.

- **Document model (canonical, ours):** `{schemaVersion: 1, id (uuid),
  title, bodyJson (serialized ProseMirror doc JSON), bodyText (plain
  text, paragraphs joined by \n), createdAt, updatedAt}` — timestamps in
  epoch milliseconds. ProseMirror state is a view, never the archive;
  `bodyText` is derived from `bodyJson` on save (TS side) and is the
  analysis/search source. List summaries: `{id, title, updatedAt,
  wordCount}`.
- **Native plugin `VersoPadNative`:** `listDocuments`,
  `createDocument({title})`, `loadDocument({id})`,
  `saveDocument({id, title, bodyJson, bodyText})`,
  `deleteDocument({id})`, `analyzeText({text})`. Validation: ids/titles/
  text must be strings; title trimmed, max 500 chars; text max
  2,000,000 chars; unknown id rejects with code `NOT_FOUND`.
- **Analysis:** request `{"schemaVersion":1,"text":"..."}`; result
  `{schemaVersion, lineCount, wordCount, charCount, totalSyllables,
  lines:[{index, text, wordCount, syllables}]}`. Lines split on `\n`
  (trailing `\n` adds no extra line; empty text = 0 lines, all counts
  0). Words are maximal runs of `[A-Za-z']` containing at least one
  letter. `charCount` counts Unicode code points. Syllables use the
  original deterministic heuristic specified exactly in the contract
  and are labeled **"estimated syllables"** in the UI; M1 replaces the
  heuristic with the CMUdict-backed engine while keeping the contract
  shape.

## M1 contract v2 (sections, rhyme engine, dictionary, Word Lab, export)

Full text: `docs/CONTRACT.md` M1 addendum. Storage `schemaVersion`
stays 1; the changes are additive.

- **Sections:** the ProseMirror doc is now `section+`; each section
  node carries `{id, kind, label}` with kind one of verse / hook /
  chorus / bridge / intro / outro / adlibs / notes, containing
  paragraph/heading blocks. M0 documents (top-level blocks) migrate on
  load by wrapping in one `{kind:"verse", label:"Verse 1"}` section;
  migration never throws. `bodyText` is lyric lines only — paragraphs
  joined by `\n`, sections separated by one blank line, labels excluded
  — so analysis and bar counts stay clean. Export reads sections from
  `bodyJson`. Editor handle: add/move/relabel sections, scroll-to,
  undo/redo, find/replace; per-line rhyme groups and focus mode are
  passed in as props.
- **Dictionary asset:** `android/app/src/main/assets/cmudict.tsv` —
  UTF-8 `word<TAB>ARPABET phonemes with stress digits`, lowercase,
  alternate pronunciations as repeated lines, sorted; compiled by
  `reference/cmudict_compile.py` from CMUdict (license/attribution in
  `LICENSES.md`). No size limit: the full dictionary bundles. Kotlin
  reads it once and passes bytes to C++ `setDictionary`; absent/invalid
  data yields `dictionaryLoaded: false` plus the labeled M0 heuristic
  fallback — never a crash.
- **Analysis v2:** `analyzeText({text, strictness?, overrides?})`
  (strictness default 0.7). Result `schemaVersion: 2` adds
  `dictionaryLoaded` and `rhymeGroupCount`; each line adds `endWord`,
  `stress` (digit per syllable; unknown words get 0s), `estimated`
  (true if any word fell back to the heuristic), `rhymeGroup`, and
  `rhymeKind`. Rhyme tail = phonemes from the last primary-stressed
  vowel (else last vowel) to the end. Perfect: tails identical;
  multisyllabic: perfect across >1 vowel; slant: stressed vowel and
  final consonant match but tails differ; assonance: stressed vowel
  only. Strictness gates kinds: ≥0.85 perfect/multisyllabic only,
  ≥0.5 adds slant, <0.5 adds assonance. Groups form among line end
  words, deterministic by first occurrence. Syllables/stress come from
  the dictionary's first pronunciation; user overrides win.
- **Word Lab / rhyme search:** `rhymeSearch({word, strictness?, limit?,
  syllable/length filters, overrides?})` returns scored results
  (perfect/multisyllabic 1, slant 0.75, assonance 0.55; sorted by score,
  syllable closeness, then alphabetically), excluding the query word.
  Unknown query word without an override returns `[]` — no guessing.
  Bridge additions: pronunciation overrides and saved words (SQLite
  tables `overrides`, `saved_words`; ARPABET validated on write),
  `shareText`, `pickTextFile`. The TS localStorage fallback mirrors the
  semantics; its rhyme search honestly returns
  `dictionaryLoaded: false, results: []` (native engine required).
- **Export/import (`src/export/`):** `serializeTxt` (`[Verse]` label
  lines), `serializeMarkdown` (`## [Verse] label` headings, sections
  preserved), `serializeJsonBackup` (exact), `parseImport` for
  txt/markdown/json. Round-trip tested; import always creates new
  documents, never overwrites.

## Contract v3 universal (tonight: all milestones M1–M9, parallel streams)

Full text: `docs/CONTRACT.md` tonight addendum. Jane's direction:
every milestone together as disjoint streams, capabilities universal
across document types, quality gate over breadth, verified checkpoints
(APK + GitHub push) through the night; M9 is release prep only
(keystore/password from Jane via secure entry). M1 (0.2.0) shipped at
GitHub checkpoint `da2b3dd` before the streams started.

- **Universal document model:** `DocumentType =
  song|novel|poem|screenplay|journal|general`; every document carries
  `docType` + `metadata` JSON `{bpm?, key?, timeSignature?,
  goalWords?, tags?, folder?, private?, crypto?:{salt,iv,iterations}}`.
  Storage is additive: SQLite DB v3 adds `doc_type TEXT NOT NULL
  DEFAULT 'song'` and `metadata_json TEXT NOT NULL DEFAULT '{}'`
  (column-existence-checked ALTERs, so downgrade→upgrade re-entry is
  safe); M0/M1 rows read back as `song`/`{}` and are never rewritten.
  Storage `schemaVersion` stays 1.
- **Bridge semantics (Kotlin plugin + TS fallback, identical):**
  `createDocument({title, docType?, metadata?})` (the M0/M1
  `createDocument(title)` shape still works, defaulting song/{}),
  `saveDocument({..., docType?, metadata?})` where an omitted field
  **preserves** the stored value — autosave snapshots must never wipe
  metadata — and a present field replaces it (metadata wholesale,
  never merged). `listDocuments` summaries and full documents include
  `docType` + `metadata`. Pre-v3 stored records/payloads default to
  song/{} on read; present-but-invalid values are rejected, never
  silently defaulted (except a corrupt stored metadata row, which
  degrades to {} so the writing itself always loads).
- **Metadata validation (both paths, mirrored):** known fields strictly
  typed and sane — bpm 20–400, musical key (`C# minor`, `Bb`, `Am`),
  timeSignature `n/d` with power-of-two denominator, goalWords int
  0–10,000,000, tags ≤50 × ≤64 chars (trimmed/deduped), folder ≤200
  chars, `private` boolean, `crypto` exactly `{salt, iv, iterations}`
  (base64-ish salt/iv, iterations ≤5,000,000). Unknown extension keys
  are preserved but bounded generic JSON (≤32 keys per object,
  ≤2,048-char strings, ≤200-entry arrays, ≤4 container levels,
  ≤16,384 chars serialized) so metadata can
  never become a second document body.
- **Sections everywhere:** SectionKind expands additively with
  `chapter|scene|stanza|act|part`. Specialist defaults per type
  (song: verse/hook; novel: chapter/scene; poem: stanza; screenplay:
  scene/act; journal: entry = notes; general: part) over the same
  section engine — board/binder, goals, tags, snapshots, and export
  operate on every type, not per-workspace silos.
- **Private/journal encryption:** bodyJson/bodyText encrypted in TS
  via WebCrypto AES-GCM; key from passphrase via PBKDF2-SHA256 (210k
  iterations); salt/iv in metadata; stored title "Private entry";
  unlock in-memory only; wrong passphrase is a clean error, never a
  plaintext fallback. Platform crypto only (Tier B rule).
- **Streams (disjoint files; coordinator wires shared screens at
  checkpoints):** S1 WordLab/flow M2 (`src/wordlab/**`), S2
  music/audio M3 (`src/audio/**`), S3 board/binder M4 (`src/board/**`),
  S4 screenplay M5 (`src/screenplay/**`, Fountain round-trip), S5
  journal/crypto M6 (`src/journal/**`), S6 creative M7
  (`src/creative/**`), S7 export/release M8/M9 (DOCX/PDF/EPUB original
  generators, release config, no keystore), S8 core/QA/docs (bridge,
  Kotlin, docs, `tests/core-v3.test.ts`). Streams never edit shared
  screens or the bridge; the coordinator owns contract, integration,
  version bumps, builds, and pushes.

## Data flow

**Editing → autosave → SQLite**

```text
ProseMirror editor (src/editor/)
  -> autosave hook (debounced, off the typing path)
  -> derive bodyText from bodyJson (TS)
  -> bridge.saveDocument({id, title, bodyJson, bodyText, docType?, metadata?})
       (omitted docType/metadata preserve the stored values)
  -> VersoPadNative plugin (Kotlin)
  -> SQLite (our schema)
Library screen <- bridge.listDocuments() <- Kotlin summaries
Open document  <- bridge.loadDocument({id}) <- SQLite row -> editor state
```

Acceptance property (M0): type, kill the app, reopen — text is there,
because the archive is the SQLite row, not WebView state.

**Text → C++ analysis → stats**

```text
editor text (bodyText; section labels excluded)
  -> bridge.analyzeText({text, strictness, overrides})   (debounced)
  -> VersoPadNative plugin (Kotlin; dictionary asset loaded once)
  -> JNI -> C++ rhyme/syllable/stress core (native/cpp/)
  -> Analysis JSON (contract v2: rhyme groups/kinds, stress, estimated)
  -> rhyme-family colors + stats UI (estimated lines labeled)
Word Lab -> bridge.rhymeSearch(...) -> same C++ dictionary engine.
Python reference (reference/) implements the same semantics;
golden vectors must match C++ and TS results exactly.
```

## Original vs open-source boundary (three tiers)

Per plan §9. Rule of thumb: if users would recognize it as "our
product," it is Tier A. If users would never see it and it is a solved
problem, Tier B is allowed and preferred over a worse reinvention.

- **Tier A — original only (identity):** document model, editor
  behavior/section system, design system/components/icons, rhyme/
  syllable/stress/flow algorithms, Word Lab ranking, workspace
  workflows, templates/content, visual identity. Competitors and open
  source are studied for mechanisms and benchmarks only; nothing copied.
- **Tier B — open source used directly, license-gated:** commodity
  infrastructure and solved-hard-problem areas — React, Vite, Capacitor
  runtime, ProseMirror core, SQLite, AndroidX/Kotlin stdlib,
  cryptography (never roll our own: platform Keystore/WebCrypto),
  Markdown parsing, ZIP/compression, PDF/DOCX/EPUB generation,
  spellcheck engine, audio waveform primitives, open datasets
  (CMUdict, WordNet) compiled into our formats. Each adoption requires a
  permissive license (MIT/Apache-2.0/BSD/ISC/public domain), active
  maintenance, no generic look imposed, wrapping behind our adapter,
  and an entry in `LICENSES.md` with attribution.
- **Tier C — study only, never ship:** competitor code/assets/layouts,
  GPL/AGPL code (e.g. aubio), paid/proprietary extensions (e.g. Tiptap
  paid extensions), external asset packs.

**No external assets:** no stock images, icon packs, downloaded fonts
(Android system fonts), sound packs, templates, or outside sample text.
Icons are our own SVG set; every visual and sound in the APK is made for
this product. The one stated exception is pronunciation data: CMUdict
(~134k words) compiled by our Python tooling into our own compact format
from M1 (`assets/cmudict.tsv`), with our algorithms and user overrides
around it; unknown words use the labeled heuristic fallback (a
grapheme-to-phoneme/slang layer is future work, not M1). No datasets
shipped in M0; CMUdict is the first, license recorded in `LICENSES.md`.

## Module map and lane ownership (M1; M0 map in git history)

M1 lanes (disjoint, contract addendum): L1 dictionary
(`reference/cmudict_compile.py`, `assets/cmudict.tsv`), L2 C++ rhyme
engine (`native/cpp/**` except tests), L3 UI, L4 editor/sections, L5
Kotlin+bridge (canonical `native/kotlin/**` and integrated
`android/app/src/main/java/**` kept identical), L6 export
(`src/export/**`), L7 Python reference + tests, L8 docs/licenses/QA +
version bump. Coordinator: contract, `src/contract.ts`, integration,
build, push. The M0 ownership table below remains the path map.

| Area | Paths | Owner |
|---|---|---|
| Contract + integration + `android/` generation + final build | `docs/CONTRACT.md`, `src/contract.ts`, `android/` | Coordinator |
| Toolchain (JDK 21, SDK 37) | `~/workspace/android-tools/`, `~/workspace/android-sdk/` | Lane 1 |
| Web scaffold | `package.json`, `vite.config.ts`, `tsconfig*.json`, `index.html`, `capacitor.config.ts`, `src/main.tsx`, `src/vite-env.d.ts`, `.gitignore` | Lane 2 |
| UI | `src/App.tsx`, `src/design/**`, `src/screens/**`, `src/components/**`, `src/icons.tsx` | Lane 3 |
| Editor | `src/editor/**` | Lane 4 |
| Kotlin plugin + TS bridge | `src/native/bridge.ts`, `native/kotlin/com/coldakoda/versopad/**` | Lane 5 |
| C++ core | `native/cpp/**` (analysis, JNI, CMake) | Lane 6 |
| Python reference + tests | `reference/**`, `tests/**`, `native/cpp/tests/**` | Lane 7 |
| Docs / licenses / QA script | `README.md`, `ARCHITECTURE.md`, `CONTEXT.md`, `CHANGELOG.md`, `LICENSES.md`, `scripts/verify-apk.sh` | Lane 8 |

Per-lane reports live in `docs/lanes/L1-*.md` … `L8-*.md`. `STATE.md`
is updated by the coordinator after integration.

## Platform rules designed in from day one

- Keyboard-aware layout (visualViewport + Capacitor Keyboard plugin),
  safe-area insets, Android back button = in-app navigation, never data
  loss.
- Minimal permissions: none at install for writing; microphone only
  when the recording milestone ships; files via Android's picker/share
  sheet, no broad storage permission.
- Offline by construction: all assets and dictionaries bundled in the
  APK; no network calls in the writing path. No APK size limit (Jane,
  2026-12-28): bundle full datasets/models as needed, never strip a
  feature for size; performance budgets below still hold — big is
  fine, slow is not.
- Performance budgets (measured on the Note10+, set before M1): cold
  start to editable < 2 s; typing never blocked by analysis; rhyme
  query < 100 ms after dictionary load; autosave off the typing path;
  100k-word document scrolls and searches without freezing.
