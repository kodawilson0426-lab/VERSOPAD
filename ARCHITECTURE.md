# VersoPad Architecture

VersoPad is a hybrid Android app: four layers, one shared versioned JSON
contract (`docs/CONTRACT.md`, contract v1), wrapped with Capacitor 9.2.1
into a real APK (`com.coldakoda.versopad`, minSdk 26, target SDK 37).
The hybrid seam is proven in M0, not bolted on later. Plan:
`docs/REVISED-PLAN-2026-12-28.md` §8–§9.

## Layers

### Kotlin (Android native) — `native/kotlin/com/coldakoda/versopad/`

App shell and everything that must be truly native: the
`VersoPadNative` Capacitor plugin, native SQLite storage using our own
schema, and (in later milestones) Android Keystore encryption, file
picker/share, audio recording/playback, back button/keyboard/haptics,
S Pen. Storage is native SQLite behind the bridge adapter interface —
chosen over Dexie/IndexedDB for archive reliability (see `CONTEXT.md`).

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

Deterministic analysis engine: in M0, line/word/character counts and
estimated syllables; from M1, the phonetic/rhyme/syllable/stress/flow
engine, plus search indexing and version diff later. Narrow JNI boundary
(documents/text in, analysis out) via our own Capacitor plugin path, to
contain build/debug cost. Analysis never runs on the typing path in the
UI; calls are debounced off the keystroke path.

### Python (reference, not shipped) — `reference/`

Algorithm research, dictionary compiler (M1), golden test-vector
generation, metrics. The Python reference implements the same contract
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

## Data flow

**Editing → autosave → SQLite**

```text
ProseMirror editor (src/editor/)
  -> autosave hook (debounced, off the typing path)
  -> derive bodyText from bodyJson (TS)
  -> bridge.saveDocument({id, title, bodyJson, bodyText})
  -> VersoPadNative plugin (Kotlin)
  -> SQLite (our schema)
Library screen <- bridge.listDocuments() <- Kotlin summaries
Open document  <- bridge.loadDocument({id}) <- SQLite row -> editor state
```

Acceptance property (M0): type, kill the app, reopen — text is there,
because the archive is the SQLite row, not WebView state.

**Text → C++ analysis → stats**

```text
editor text (bodyText)
  -> bridge.analyzeText({text})            (debounced)
  -> VersoPadNative plugin (Kotlin)
  -> JNI -> C++ analysis core (native/cpp/)
  -> Analysis JSON (contract v1)
  -> stats UI (counts; syllables labeled "estimated")
Python reference (reference/) implements the same contract;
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
from M1, with our algorithms, grapheme-to-phoneme fallback, slang
lexicon, and user overrides around it. No datasets ship in M0.

## Module map and lane ownership (M0)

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
  APK; no network calls in the writing path.
- Performance budgets (measured on the Note10+, set before M1): cold
  start to editable < 2 s; typing never blocked by analysis; rhyme
  query < 100 ms after dictionary load; autosave off the typing path;
  100k-word document scrolls and searches without freezing.
