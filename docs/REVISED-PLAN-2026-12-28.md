# Universal Creative Writing Studio — Revised Plan (APK)

Date: 2026-12-28. Supersedes the platform/phase assumptions in
INSPECTION-2026-12-28.md. Jane's decision: **this will be an APK.**
Governing spec: Jane's master engineering prompt (rap flagship, local-first,
$0 stack, no fake controls, tested increments). Workflow: ~/AGENTS.md
principal rules + ~/workspace/engineering-workflow.md.

## 1. Platform decision: Android APK via Capacitor

Stack: hybrid — Kotlin native + TypeScript/React + C++ native core +
Python reference (see §8 amendment, which governs where it differs from
earlier sections), wrapped with **Capacitor 9.2.1** (MIT, verified on npm
2026-12-28) into a real Android APK. Same frontend can later ship as
PWA/desktop; APK is first and only initial target.

Why Capacitor over the alternatives:
- Native Kotlin/Compose: best raw performance, but rich-text editing,
  screenplay formatting, and the whole specialist UI would be built from
  scratch; loses the prompt's web editor ecosystem (Tiptap/ProseMirror).
- Flutter / React Native: Tiptap doesn't run there; editor becomes a
  WebView anyway, with a second language/ecosystem to maintain.
- Tauri mobile: same WebView idea, younger Android tooling, Rust toolchain
  cost, smaller plugin ecosystem.
- Capacitor: one typed codebase, mature editor, native plugins only where
  needed (filesystem, share, app/back-button, keyboard), MIT, $0.

Android specifics designed in from day one:
- minSdk 26 (Android 8+), target/compile SDK 37 (Capacitor 9 requirement);
  Jane's Galaxy Note10+ (Android 12) is the reference device.
- Keyboard-aware layout (visualViewport + Capacitor Keyboard plugin),
  safe-area insets, Android back button = in-app navigation, never data loss.
- Minimal permissions: none at install for writing; microphone only when
  the recording milestone ships; files via Android's picker/share sheet,
  no broad storage permission.
- Offline by construction: all assets and dictionaries bundled in the APK;
  no network calls in the writing path.

## 2. Toolchain: verified state and gap

Verified 2026-12-28 in this workspace: Node v24.22.1 ✓ (Capacitor 9 needs
Node 24+), npm 10.9.4, 140 GB free disk, Android SDK with platform 34 +
build-tools 34.0.0, JDK 17, Gradle 8.7, sdkmanager present.

Gap: Capacitor 9 needs JDK 21 and SDK platform 37. Fix (free, one-time,
before Milestone 0): install Temurin JDK 21 into ~/workspace/android-tools
and SDK platform 37 + matching build-tools via sdkmanager. No Android
Studio GUI required; Gradle wrapper from the Capacitor template builds the
APK. Known environment quirk: Gradle needs the IPv6/proxy env in
~/AGENTS.md, and the egress-proxy CA in the Java truststore may need
refreshing for dl.google.com (documented fix exists).

Do NOT pin Capacitor 6 just because it matches the old JDK17/SDK34 setup:
starting a new product on an end-of-life major is debt on day one, and its
target SDK 34 blocks any future Play Store release.

## 3. Identity decisions (Jane confirms before release signing)

- App name: **VersoPad** (Jane, 2026-12-28, approving this plan and M0 start).
- Proposed package name: `com.coldakoda.versopad` — permanent once
  released; debug builds can use it before Jane locks it.
- Release keystore: created later, password via secure entry, never in
  chat; losing it means no updates under the same package name.
- Distribution at $0: direct APK (sideload / itch.io / Payhip file).
  Google Play later is optional ($25 one-time, AAB from the same project).

## 4. Architecture (unchanged from inspection, APK-adjusted)

- Canonical versioned document schema (sections/blocks/marks/annotations/
  metadata) owned by us; Tiptap/ProseMirror state is a view, never the
  archive. Import/export adapters at the boundary; round-trip tests.
- Storage behind an adapter interface: Dexie/IndexedDB inside the WebView
  for v1, with explicit JSON backup/restore to user-chosen files via
  Capacitor Filesystem/Share. Evaluate a native SQLite plugin (license +
  maintenance check) before the novel/journal milestones; the adapter
  makes that swap non-destructive.
- Rhyme/syllable/stress analysis in a Web Worker, incremental + debounced,
  never on the typing path. CMUdict bundled (license/attribution recorded
  in LICENSES.md at adoption); custom pronunciation overrides stored as
  user data.
- No collaboration, no cloud, no AI rewriting. Journal privacy: optional
  passphrase encryption (WebCrypto) designed into the schema now, shipped
  with the journal milestone.
- Docs, one home per fact: README, ARCHITECTURE.md, ROADMAP.md (this plan
  becomes it), STATE.md, CONTEXT.md, CHANGELOG.md, LICENSES.md,
  .agents/memory/. Not the prompt's nine overlapping docs.
- License gate per dependency/dataset before adoption. Known traps:
  aubio (GPL — avoid), Hunspell dictionaries (vary — check each), Tiptap
  paid extensions (core only), shadcn/ui generic look (Radix + own design
  system instead).

## 5. Milestones with acceptance criteria

M0 — Toolchain + installable proof. JDK21/SDK37 installed; Capacitor shell
with library + editor + autosave; debug APK builds, signs (debug), and
installs on the Note10+. Pass: Jane opens it, types, kills the app,
reopens, text is there. No placeholder screens.

M1 — Rap vertical slice (flagship). Song documents, reorderable sections
(verse/hook/bridge/intro/outro/ad-libs/notes), bar numbering, counts,
undo/redo, search/replace, visible autosave state, TXT/Markdown/JSON
export-import. Rhyme engine v1: perfect/slant/multisyllabic end rhymes,
per-line syllable + stress, strictness control, overrides, uncertainty
labeled. Pass: known-case rhyme/syllable unit tests, schema round-trip
tests, Playwright user path, zero console errors, phone layout with
keyboard open.

M2 — Word Lab + flow view. Rhyme/synonym search with syllable/length
filters, saved words/collections; flow visualization (stress, rhyme
positions, bar boundaries). Pass: query latency budget met on Note10+.

M3 — Music tools. BPM/key/time signature, metronome + beat playback/loop
(Web Audio), audio import + waveform + markers. Mic permission only here,
only if recording ships in this milestone.

M4 — Novel workspace. Books/chapters/scenes, characters/locations,
outlines, POV/continuity notes, goals. Continuity map only if it earns
its place as a tool, not decoration.

M5 — Screenwriting. Fountain import/export, script formatting/pagination,
scene/character lists, beat board. FDX evaluated here, not promised.

M6 — Journal. Entries, calendar, tags, search, passphrase-encrypted
private documents, backup/deletion controls.

M7 — Creative systems. Creative Clipboard, version branching with
compare/restore, Idea Inbox, command palette (may land earlier if cheap),
presentation mode.

M8 — Export + polish. DOCX/PDF, accessibility pass, performance pass
against budgets, design refinement from Jane's on-device verdicts.

M9 — Release. Signed release APK (+ AAB if Play chosen), store/listing
assets if selling, final regression, dependency/license audit.

Performance budgets (measured on Note10+, set before M1 code): cold start
to editable < 2 s; typing never blocked by analysis (worker + debounce);
rhyme query < 100 ms after dictionary load; autosave off the typing path;
large-document test (100k words) scrolls and searches without freezing.

## 6. Design process

Three lightweight concept boards for the rap canvas (palette, type,
layout, density) → Jane picks → one design system built consistently.
Dark-first + light theme, reduced-motion support, 100–250 ms transitions,
nothing that fights the keyboard or shrinks the writing canvas.

## 7. Next step

Jane approves this revised plan (and package name, or changes it), then
M0 starts: toolchain install, project scaffold, installable proof APK.
Local git repo for commit checkpoints: recommended, Jane's call.

## 8. Amendment (2026-12-28, Jane): hybrid structure, original code, no external assets

Jane's direction: hybrid code structure; original code, not external
assets; free open source used so the product is more original and better
in itself. This matches his standing engineering direction (study how the
best open source achieves its results, then build our own implementation;
use open-source code directly only where it genuinely helps, with
attribution and license respected).

### Hybrid layers (same pattern as Hybrid Voice Morph)

- **Kotlin (Android native):** app shell, native SQLite storage (our
  schema), Android Keystore encryption, file picker/share, audio
  recording/playback, back button/keyboard/haptics, S Pen later.
  Storage moves from Dexie/IndexedDB to native SQLite behind the same
  adapter interface — more reliable for a writing archive.
- **TypeScript + React (web layer in the APK):** writing canvas, library,
  contextual tools, original components and CSS design system. Editor
  built by us directly on ProseMirror primitives, not Tiptap's prebuilt
  layer. No Tailwind, no shadcn/ui, no Lucide.
- **C++ (NDK native core):** phonetic/rhyme/syllable/stress/flow engine,
  search indexing, version diff — deterministic, fast dictionary queries,
  narrow JSON interface over JNI via our own Capacitor plugin.
- **Python (reference, not shipped):** algorithm research, dictionary
  compiler, golden test-vector generation, metrics. Same role as the
  Hybrid Voice Morph reference engine.
- **Shared contract:** one versioned JSON schema for documents and
  analysis requests/results across Kotlin/TypeScript/C++/Python, with
  contract tests — the Character Map pattern applied to writing.

M0 must prove the hybrid seam on day one: Kotlin SQLite save/load +
one C++ analysis call round-trip + TypeScript editor, in the installable
APK. Hybrid is the foundation, not a later bolt-on. The JNI boundary
stays narrow (documents in, analysis out) to contain build/debug cost.

### Original vs open-source boundary

Ours, written originally: document model, editor behavior and section
system, design system/components/icons, rhyme/syllable/stress/flow
algorithms, Word Lab ranking, import/export adapters, storage layer,
Kotlin plugins, audio timing, templates and all in-app content, visual
identity. Competitors and open-source projects are studied for
mechanisms and benchmarks only — no copied code, layouts, or identity
in the differentiating layers.

Open source as commodity infrastructure only, license-checked and
recorded in LICENSES.md: React, Vite, Capacitor runtime, ProseMirror
core primitives. If a library would make the product look or behave
generic, it is rejected in favor of our own implementation.

No external assets: no stock images, icon packs, downloaded fonts
(Android system fonts), sound packs, templates, or sample text from
outside. Icons are our own hand-drawn SVG set; every visual and sound
in the APK is made for this product.

One honest exception: pronunciation data. CMUdict is an open dataset
(~134k words); inventing that data ourselves would make the rhyme
engine worse, not more original. We compile it with our Python tooling
into our own compact binary format, and everything around it is ours:
the matching algorithms, grapheme-to-phoneme fallback for unknown/
slang words, our slang lexicon, and user pronunciation overrides.
Attribution and license recorded in LICENSES.md.

## 9. Amendment (2026-12-28, Jane): some areas can be open source

Jane clarified: some areas can use open source directly. The boundary is
three tiers, decided per area by whether it differentiates the product:

**Tier A — original only (the product's identity):** document model,
editor behavior/sections, design system/components/icons, rhyme/
syllable/stress/flow algorithms, Word Lab ranking, workspace workflows,
templates/content, visual identity. Study the best, build our own.

**Tier B — open source used directly where it helps:** commodity
infrastructure and solved-hard-problem areas where reinventing would
make the product worse or less safe: React, Vite, Capacitor runtime,
ProseMirror core, SQLite, AndroidX/Kotlin stdlib, cryptography (never
roll our own — platform Keystore/WebCrypto), Markdown parsing, ZIP/
compression, PDF/DOCX/EPUB generation libraries, spellcheck engine,
audio waveform decoding/rendering primitives, and open datasets
(CMUdict, WordNet) compiled into our formats. Each adoption still
passes the license gate: permissive license (MIT/Apache-2.0/BSD/ISC/
public domain), maintained, no generic look imposed, wrapped behind
our adapter so it can be replaced, recorded in LICENSES.md with
attribution.

**Tier C — study only, never ship:** competitor code/assets/layouts,
GPL/AGPL code (e.g. aubio), paid/proprietary extensions, external
asset packs. Mechanisms and benchmarks may inform Tier A design;
nothing is copied.

Rule of thumb: if users would recognize it as "our product," it's
Tier A. If users would never see it and it's a solved problem, Tier B
is allowed and preferred over a worse reinvention.
