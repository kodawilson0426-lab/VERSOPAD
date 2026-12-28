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
precision. M1 replaces it as the primary source with the CMUdict-backed
engine (perfect/slant/multisyllabic/assonance rhymes, stress, strictness
control, user overrides, uncertainty labeled); the heuristic remains
only as the labeled fallback for unknown words / missing dictionary,
and the analysis contract grew additively (v2), it did not break.

## Identity: VersoPad, `com.coldakoda.versopad`, debug signing

- App name **VersoPad** — Jane, 2026-12-28, approving the plan and M0
  start.
- Package `com.coldakoda.versopad`, minSdk 26, target/compile SDK 37.
  versionName/versionCode: 0.1.0/1 at M0, bumped to 0.2.0/2 for M1
  (`package.json` + `android/app/build.gradle` kept in sync). The package name is permanent once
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
**Amended ~15:51 EST 2026-12-28:** checkpoints at fixed times
(16:00/17:00/18:00/18:45/20:28/22:00 EST) integrate/test/build the
APK/commit locally, then report ready for **Jane's approval before
any push**; if Jane is absent, work keeps building and pushes queue.
The 0.3.0 push (`bf91f88`) happened under the earlier auto-approval;
0.4.0 + 0.5.0 are committed locally and queued for Jane's approval.

## M1 design direction: picked by coordinator, concept choice deferred

Jane authorized the 2026-12-28 build session while away (to 17:00 EST).
The plan/research (`docs/RESEARCH-UI-UX.md`) called for three
rap-canvas concept directions to come to Jane before M1 design locks;
with Jane away, the coordinator picked the direction that continues
what Jane already approved — the M0 graphite/amber identity he liked —
plus the identity additions the research sequenced into M1: section
spines, rhyme-family colors, and stage-light focus (current
section/line lit, rest dimmed). This is explicitly **reversible**: the
three-concept choice is deferred, not cancelled, and Jane's on-device
verdict can still redirect the canvas before the design is treated as
locked. Nothing in M1's data model or engine depends on this choice.

## M1 strictness semantics (rhyme kinds)

One strictness dial (default 0.7) gates which rhyme kinds count, in
both line grouping and Word Lab search — same semantics in C++ and the
Python reference (contract v2):

- **≥ 0.85:** perfect and multisyllabic only (identical rhyme tails;
  multisyllabic = perfect across more than one vowel).
- **≥ 0.5 (default zone):** adds slant (stressed vowel + final
  consonant match, tails differ).
- **< 0.5:** adds assonance (stressed vowel match only).

Rhyme tail = phonemes from the last primary-stressed vowel (else last
vowel) to the end of the word. Scores in Word Lab: perfect/
multisyllabic 1, slant 0.75, assonance 0.55. The dial changes which
kinds are admitted, never the underlying phonetics — tightening it can
only remove groups/results, never invent new ones.

## M1 dictionary format and honesty rules

- Bundled asset `android/app/src/main/assets/cmudict.tsv`: UTF-8,
  `word<TAB>ARPABET phonemes with stress digits`, lowercase words,
  alternate pronunciations as repeated lines, sorted. Compiled by our
  `reference/cmudict_compile.py` from CMUdict into our format (the one
  dataset exception to no-external-assets; license in `LICENSES.md`).
  First pronunciation wins for syllables/stress; user overrides win
  over the dictionary.
- Unknown words are never guessed at: heuristic syllables, stress 0s,
  line flagged `estimated`. Unknown Word Lab query (no override) =
  empty results. Missing/invalid dictionary asset =
  `dictionaryLoaded: false` + labeled heuristic fallback, no crash.
  Browser-dev fallback rhyme search likewise reports
  `dictionaryLoaded: false` with empty results.
- Section labels are structure, not lyrics: excluded from `bodyText`,
  so analysis/bar counts are never polluted by "[Verse]" lines. M0
  documents migrate by wrapping in one "Verse 1" section; storage
  `schemaVersion` stays 1 and old documents still open.
- Import never overwrites: TXT/Markdown/JSON import always creates new
  documents.

## No APK size limit (Jane, 2026-12-28)

VersoPad has no size limit: bundle full datasets, dictionaries,
original assets, and future on-device models; never strip a feature or
degrade data quality for size. Size is reported at each checkpoint and
performance budgets still hold (cold start, typing, rhyme-query
latency) — big is fine, slow is not. M1 consequence: the full CMUdict
asset ships untrimmed.

## Tonight: all milestones together, universal documents (contract v3)

Jane, 2026-12-28 (~15:25 EST), away with auto-approved checkpoints
(16:00–22:00 EST, APK + GitHub push each): **all milestones M1–M9
together** as parallel streams across 8 lanes, capabilities universal
across document types, quality gate over breadth. This supersedes the
one-milestone-at-a-time sequencing, not the milestone definitions.
M1 (0.2.0) shipped first (GitHub checkpoint `da2b3dd`, verified
off-device; on-device verdict still Jane's). M9 tonight is release
prep only: the signing keystore/password must come from Jane via
secure entry — no keystore is created by an agent, ever.

Why universal: a song, a novel chapter, a screenplay scene, and a
journal entry are the same object — titled sections with metadata —
so board/binder, tags, goals, snapshots, search, and export are built
once and work everywhere, with specialist defaults per type instead
of per-workspace silos. Contract v3 is additive: `docType`
(song|novel|poem|screenplay|journal|general) + `metadata` JSON in new
SQLite columns (`doc_type`, `metadata_json`, DB v3), M0/M1 documents
defaulting to song/{}; SectionKind grows by chapter/scene/stanza/act/
part. Old documents still open is a hard regression gate at every
checkpoint.

Two semantics decisions worth recording:

- **Omitted = preserve on save.** Autosave snapshots that know nothing
  about docType/metadata must never wipe them, so `saveDocument`
  preserves omitted fields and replaces present ones (metadata
  wholesale, not merged — merge semantics would make deleting a tag
  or clearing crypto parameters impossible to express).
- **Metadata is validated and capped, extension keys bounded.**
  Known fields are strictly sane (bpm/key/timeSignature/tags/crypto
  shape) identically in Kotlin and the TS fallback; unknown keys are
  allowed for stream features (characters, board state) but size/
  shape-capped (16 KB serialized) so metadata never becomes a second,
  unvalidated document body. Private/journal encryption parameters
  live in metadata (`crypto{salt,iv,iterations}`); the passphrase and
  derived key never touch storage.

## Deferred on purpose

No collaboration, no AI rewriting. FDX remains evaluated, not
promised. (Superseded below: journal encryption, DOCX/PDF/EPUB
export, microphone recording, and optional encrypted cloud sync all
shipped during the 2026-12-28 build session.)

## Current state: 0.5.0 (2026-12-28 ~16:30 EST, push queued)

`releases/VersoPad-0.5.0-debug.apk` — 12,060,434 bytes, sha256
`9578ecec5e8068e24b43948380d32622ea1dce3fba319b63c35e41739e89d89c`,
versionCode 5, debug-signed (v2), zipalign OK, minSdk 26/target 37,
permissions RECORD_AUDIO + INTERNET. Jane's test build for 18:00 EST;
test script in `docs/TEST-NOTES-0.5.0.md`. Nothing has been
device-verified yet — every result so far is off-device (unit/host
tests, builds, APK badging/signature checks).

What 0.5.0 contains, beyond M1: all document types on the universal
model (song/novel/poem/screenplay/journal/general), WordNet
thesaurus, audio (metronome/beat/takes), board/binder/entities/
goals, Fountain screenplay tools, journal encryption with private
sessions (make-private / change-passphrase / plaintext cleanup in
the canvas; remove-privacy planned in `canvasWiring.planRemovePrivacy`,
UI wiring pending coordinator — see `docs/lanes/E2-hardening.md`),
snapshots/clips/inbox/command palette/presentation, DOCX/PDF/EPUB
export, and the cloud layer below. `scripts/verify-apk.sh` derives
expected version/package/SDK from `android/app/build.gradle`,
`android/variables.gradle`, and `package.json` (flags/env override),
so it no longer goes stale each release.

## Cloud posture: local-first, encrypted, opt-in, unregistered

The app is local-first with no account and no analytics; INTERNET
exists only for optional sync Jane configures. Backups/sync move
**ciphertext only** — the bundle passphrase never reaches a server.
Shipped: encrypted bundle export/import (passphrase, review/conflict
screen), WebDAV adapter with credentials in the Android Keystore
secure store, native HTTPS bridge, Drive/Dropbox OAuth connect flow
(deep-link redirect capture + Keystore token store) and Firebase
email/password — the last three behind Jane's own provider
registration (`docs/REGISTRATION-CLOUD.md`); until he registers
them the UI honestly shows "Setup needed" and adapters are
mock-tested only. A self-hosted PocketBase option is packaged in
`server/` (schema + deploy docs; binary fetched and checksum-
verified at deploy time, never committed). No provider account,
client ID, or secret has been created by an agent.

## Jane's next steps (in order)

1. **Test verdict** on the 0.5.0 APK (Note10+, `docs/TEST-NOTES-0.5.0.md`)
   — especially basics/kill-reopen, mic takes, share sheet,
   thesaurus load, private lock/unlock. This gates design lock-in
   and the polish queue.
2. **Approve queued pushes** (0.4.0 + 0.5.0 local commits) under the
   checkpoint-approval rule above.
3. **Cloud registration** (only if he wants sync): create the
   Google/Dropbox/Firebase apps per `docs/REGISTRATION-CLOUD.md`
   and supply client IDs / Firebase apiKey; WebDAV needs his server.
4. **Release keystore**: create it via secure entry (password never
   in chat) so M9 release signing can replace debug signing;
   unsigned release build already verified (R8 clean), see
   `docs/RELEASE.md`. Losing the keystore means no updates under
   `com.coldakoda.versopad`, so it needs a backed-up home.
