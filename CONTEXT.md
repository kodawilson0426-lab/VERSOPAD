# VersoPad — Decisions Log

Why things are the way they are. Newest decisions amend older ones where
they conflict; the governing plan is `docs/REVISED-PLAN-2026-12-28.md`
and the shared contract is `docs/CONTRACT.md`. All entries 2026-12-28
unless noted.

## Product will be an Android APK

Jane's decision after the initial inspection. The same frontend could
later ship as PWA/desktop, but the APK is the first and only initial
target. Distribution at $0: direct APK (sideload / itch.io / Payhip
file); Google Play later is optional ($25 one-time, AAB from the same
project).

## Capacitor 9.2.1, not Capacitor 6

Capacitor wraps the web layer into a real APK with native plugins only
where needed; MIT, $0. Alternatives rejected: native Kotlin/Compose
(rich-text editor and specialist UI from scratch, loses the web editor
ecosystem), Flutter/React Native (editor becomes a WebView anyway, plus
a second ecosystem), Tauri mobile (younger Android tooling, Rust
toolchain cost).

Capacitor 9 needs JDK 21, SDK platform 37, and Node 24+. The workspace
had JDK 17 / SDK 34 / Node 24.22.1, so the gap is closed by installing
free JDK 21 + SDK 37 — **not** by pinning Capacitor 6 to match the old
setup. Starting a new product on an end-of-life major is debt on day
one, and target SDK 34 blocks any future Play Store release.

## Hybrid structure: Kotlin + TypeScript/React + C++ + Python

Jane's direction (§8 of the plan): hybrid code structure, original code,
no external assets, free open source used so the product is more
original and better in itself — study how the best open source achieves
its results, build our own implementation, use open-source code directly
only where it genuinely helps, with attribution and license respected.

- Kotlin: shell, native SQLite, Keystore, files, audio, platform input.
- TypeScript/React: writing canvas and tools, original design system.
- C++ (NDK): rhyme/syllable/stress/flow engine, search, diff —
  deterministic, fast, narrow JSON interface over JNI.
- Python (not shipped): algorithm research, dictionary compiler, golden
  test vectors — same role as the Hybrid Voice Morph reference engine.
- One versioned JSON contract across all four, with contract tests.

M0 must prove the hybrid seam in the installable APK (Kotlin SQLite
save/load + one C++ analysis call + TypeScript editor). Hybrid is the
foundation, not a later bolt-on.

## Three open-source tiers

Jane's clarification (§9): some areas can be open source directly.

- **Tier A, original only:** anything users would recognize as the
  product — document model, editor behavior/sections, design system/
  components/icons, rhyme/syllable/stress/flow algorithms, Word Lab
  ranking, workflows, templates/content, visual identity.
- **Tier B, open source directly:** commodity/solved-hard areas —
  React, Vite, Capacitor, ProseMirror core, SQLite, AndroidX/Kotlin
  stdlib, platform crypto (never roll our own), Markdown/ZIP/PDF/DOCX/
  EPUB libraries, spellcheck, waveform primitives, open datasets
  (CMUdict, WordNet) compiled into our formats. License gate per
  adoption: permissive license, maintained, no generic look, adapter-
  wrapped, recorded in `LICENSES.md`.
- **Tier C, study only, never ship:** competitor code/assets/layouts,
  GPL/AGPL (e.g. aubio), paid extensions, asset packs.

No external assets at all: no stock images, icon packs, downloaded
fonts (Android system fonts), sound packs, templates, or outside sample
text. Own hand-drawn SVG icons. Sole exception: CMUdict pronunciation
data (M1), compiled into our own format; inventing 134k pronunciations
would make the engine worse, not more original.

## ProseMirror primitives, not Tiptap

The editor is built by us directly on ProseMirror core packages
(model/state/view/commands/history/keymap). Tiptap's prebuilt layer is
rejected: it imposes someone else's editor behavior on a Tier A surface,
and its paid extensions are a license trap (Tier C). Likewise no
Tailwind, no shadcn/ui, no Lucide — generic look is a rejection reason,
not a shortcut. The canonical document schema is ours; ProseMirror
state is a view, never the archive.

## Native SQLite, not Dexie/IndexedDB

The first plan draft had Dexie/IndexedDB in the WebView with a possible
later swap. The hybrid amendment supersedes it: storage is native
SQLite (our schema) behind the bridge adapter interface from day one —
more reliable for a writing archive than WebView storage, and it proves
the Kotlin seam in M0. The browser-dev fallback in the bridge is
localStorage with identical semantics, for development only.

## Syllable heuristic is an estimate, labeled as such

M0 ships an original deterministic syllable heuristic (specified exactly
in `docs/CONTRACT.md`, implemented identically in C++ and Python). It is
known-imperfect, so the UI labels it "estimated syllables" — no fake
precision. M1 replaces it with the CMUdict-backed engine (perfect/slant/
multisyllabic rhymes, stress, strictness control, user overrides,
uncertainty labeled); the analysis contract shape stays.

## Identity: VersoPad, `com.coldakoda.versopad`, debug signing

- App name **VersoPad** — Jane, 2026-12-28, approving the plan and M0
  start.
- Package `com.coldakoda.versopad`, versionName 0.1.0, versionCode 1,
  minSdk 26, target/compile SDK 37. The package name is permanent once
  released; debug builds use it before final lock-in.
- **Debug signing only in M0.** The release keystore is created later
  (M9), password via secure entry, never in chat; losing it would mean
  no updates under the same package name.

## Git + GitHub

Jane asked for VersoPad on GitHub (2026-12-28), settling the git
question: local repo initialized on `main` during M0 with checkpoint
commits at integration points; Jane created
`kodawilson0426-lab/VERSOPAD` (public at creation, to be made private)
and the docs snapshot was pushed as `5c50319`. Cadence chosen by Jane:
push at every verified checkpoint (integrated + tests passed,
STATE/CHANGELOG updated), never half-written lane files. Binaries,
keystores, and build outputs are gitignored and never pushed.

## Deferred on purpose

No collaboration, no cloud, no AI rewriting. Journal passphrase
encryption is designed into the schema now, shipped with the journal
milestone (M6). DOCX/PDF/EPUB/FDX export is evaluated at its milestone,
not promised. Microphone permission only when recording ships.
