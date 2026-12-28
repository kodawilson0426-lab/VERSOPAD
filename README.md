# VersoPad

VersoPad is a local-first creative writing studio for Android, built as a
real APK. The flagship workspace is rap/lyric writing (sections, bars,
rhyme and flow analysis); the document model is universal — song, novel,
poem, screenplay, journal, and general documents share one section
engine, one library, and one set of tools (contract v3, below).
Everything runs on-device: no account, no cloud, no network calls in
the writing path, $0 stack.

Package: `com.coldakoda.versopad` · Version: 0.2.0 (versionCode 2) ·
minSdk 26 (Android 8+) · target/compile SDK 37 · Reference device:
Galaxy Note10+ (Android 12).

Governing documents: `docs/REVISED-PLAN-2026-12-28.md` (plan and
milestones M0–M9), `docs/CONTRACT.md` (shared hybrid contract; M1
addendum = contract v2, tonight addendum = contract v3 universal),
`STATE.md` (current status), `ARCHITECTURE.md`, `CONTEXT.md` (decisions),
`LICENSES.md` (dependency licenses and attribution).

## Tonight: all milestones, universal documents (contract v3)

Jane's direction for the 2026-12-28 night session (away, auto-approved
checkpoints at 16:00 / 17:00 / 18:00 / 18:45 / 20:28 / 22:00 EST, APK +
GitHub push each): **all milestones M1–M9 together** as parallel
streams, capabilities universal across document types, quality gate
over breadth. M9 is release prep only — the signing keystore/password
must come from Jane via secure entry, so no signed release tonight.

Contract v3 (additive; storage `schemaVersion` stays 1):

- **DocumentType** `song|novel|poem|screenplay|journal|general` +
  **metadata** JSON (`bpm`, `key`, `timeSignature`, `goalWords`,
  `tags`, `folder`, `private`, `crypto{salt,iv,iterations}`) on every
  document, stored in SQLite columns `doc_type` / `metadata_json`
  (DB v3 additive migration; M0/M1 documents default to `song` / `{}`).
  Bridge: `createDocument({title, docType?, metadata?})`,
  `saveDocument` accepts `docType`/`metadata` (omitted = preserve,
  present = replace), summaries include both. Metadata is validated
  and capped on both the Kotlin and TS-fallback paths (sane bpm/key/
  tags, bounded extension keys, 16 KB serialized cap).
- **SectionKind** expands additively: `chapter|scene|stanza|act|part`
  join the M1 kinds. Specialist defaults per type (song: verse/hook;
  novel: chapter/scene; poem: stanza; screenplay: scene/act; journal:
  entry = notes section; general: part) — same section engine
  everywhere.
- **Private/journal encryption** (journal stream): body encrypted in
  TS via WebCrypto AES-GCM, key from passphrase (PBKDF2-SHA256, 210k
  iterations), salt/iv in metadata, stored title "Private entry",
  unlock in-memory only, wrong passphrase = clean error, never a
  plaintext fallback.
- Streams (disjoint ownership, coordinator wires shared screens):
  S1 WordLab/flow (M2), S2 music/audio (M3), S3 board/binder (M4),
  S4 screenplay/Fountain (M5), S5 journal/crypto (M6), S6 creative
  systems (M7), S7 export formats + release prep (M8/M9), S8 core/QA/
  docs (this contract-v3 core). Per-stream reports in `docs/lanes/`.

## M1 scope — rap vertical slice (0.2.0, shipped)

M1 shipped as 0.2.0 (GitHub checkpoint `da2b3dd`): built and verified
off-device (tests, C++/Python golden vectors, Gradle APK, signature/
alignment/badging checks); on-device acceptance is Jane's.

M1 builds the rap/lyric slice on the M0 hybrid foundation:

- **Song sections:** documents are made of sections (verse, hook,
  chorus, bridge, intro, outro, adlibs, notes) with labels, section
  spines/chips in the UI, add/reorder/relabel, and bar (line) numbering.
  M0 documents migrate automatically (wrapped in one "Verse 1" section);
  old documents still open. Section labels are structure, not lyric
  text, so they never pollute syllable/bar counts.
- **CMUdict rhyme/syllable/stress engine (C++ core):** dictionary-backed
  syllables and stress per line, end-word rhyme groups colored by rhyme
  family, rhyme kinds (perfect / multisyllabic / slant / assonance) and
  a strictness control (see `CONTEXT.md` for the exact semantics).
  Unknown words fall back to the M0 heuristic and are labeled
  *estimated* — never presented as dictionary fact. User pronunciation
  overrides win over the dictionary.
- **Word Lab v1:** rhyme search over the bundled dictionary (strictness,
  syllable/length filters), saved words, and pronunciation overrides.
  Honest limits: an unknown query word with no override returns no
  results (no guessing); in browser-dev fallback mode (no native
  engine) rhyme search reports `dictionaryLoaded: false` and returns
  empty results.
- **Export / import:** TXT (`[Verse]` label lines), Markdown
  (`## [Verse] label` headings, sections preserved), and JSON backup
  (exact round-trip), shared via the Android share sheet and imported
  via the system file picker. Import always creates new documents; it
  never overwrites existing ones.
- **Design:** graphite/amber identity continued from M0, plus section
  spines, rhyme-family colors, and stage-light focus mode (current
  section/line lit, rest dimmed) per `docs/RESEARCH-UI-UX.md`. The
  three-concept rap-canvas choice is deferred to Jane; this direction
  is reversible (see `CONTEXT.md`).
- Documents in native SQLite through our own Kotlin Capacitor plugin
  (`VersoPadNative`), autosave, no account/cloud/network in the writing
  path. Debug signing only; no release keystore yet.

Not in M1 itself: music tools / performance strip (M3), novel (M4),
screenwriting (M5), journal + encryption (M6), DOCX/PDF export (M8),
signed release (M9) — all pulled into tonight's parallel streams
above, on the universal document model. See the plan for the full
milestone map.

### M0 (0.1.0) — what it proved

M0 was the toolchain + installable-proof milestone: library + editor on
ProseMirror primitives (no Tiptap/Tailwind/shadcn/Lucide, no external
assets), SQLite autosave through the Kotlin plugin, and one C++
analysis call over JNI (counts + heuristic *estimated* syllables) with a
Python reference and golden vectors in exact agreement. M1 keeps that
seam and replaces the heuristic-first analysis with the dictionary
engine above (heuristic remains only as the labeled fallback).

## Toolchain

- Node 24+ (verified: v24.22.1) and npm.
- JDK 21 (Capacitor 9 requirement) — installed under
  `~/workspace/android-tools/` (Temurin; exact directory name depends on
  the installed build).
- Android SDK under `~/workspace/android-sdk/` with platform 37 and
  matching build-tools; NDK for the C++ core.
- Python 3 for the reference implementation / test vectors (not shipped
  in the APK).

Do not downgrade to Capacitor 6 to match older JDK 17 / SDK 34 setups:
that is end-of-life on day one and its target SDK blocks future store
releases (see `CONTEXT.md`).

### Workspace environment quirk (this VM)

Gradle in this workspace needs IPv6 loopback preferred and the egress
proxy settings, per `~/AGENTS.md`. Export before any Gradle build:

```bash
export JAVA_HOME="$(ls -d ~/workspace/android-tools/jdk-21* | head -n 1)"
export ANDROID_HOME="$HOME/workspace/android-sdk"
export PATH="$JAVA_HOME/bin:$PATH"   # separate statement: PATH must expand after JAVA_HOME is set
export JDK_JAVA_OPTIONS="-Dhttps.proxyHost=hatch-egress-proxy -Dhttps.proxyPort=3128 -Dhttp.proxyHost=hatch-egress-proxy -Dhttp.proxyPort=3128 -Dhttp.nonProxyHosts=localhost|127.0.0.1 -Djava.net.preferIPv6Addresses=true -Djavax.net.ssl.trustStore=$HOME/workspace/android-tools/certs/truststore.jks -Djavax.net.ssl.trustStorePassword=changeit"
```

If a build fails with "Could not receive a message from the daemon",
check `JDK_JAVA_OPTIONS` first, then remove the stale daemon registry
(`rm /root/.gradle/daemon/*/registry.bin*`) and retry. If Google-hosted
artifacts fail with `PKIX path validation failed` / "Resource missing"
for dl.google.com, the proxy CA in the Java truststore is stale; the
refresh procedure is documented in `~/AGENTS.md`.

## Build

```bash
cd ~/workspace/universal-creative-writing-studio
npm install
npm run build          # tsc --noEmit && vite build  -> dist/
npx cap sync android   # copies dist/ into android/ and syncs plugins
cd android
./gradlew assembleDebug
```

### Pronunciation dictionary asset (M1)

The rhyme engine's dictionary ships inside the APK as
`android/app/src/main/assets/cmudict.tsv` (UTF-8, one
`word<TAB>PHONEME PHONEME...` ARPABET line per pronunciation, lowercase
words, alternate pronunciations as repeated lines, sorted — format in
`docs/CONTRACT.md` M1 addendum). It is compiled from CMUdict by our own
tooling (`reference/cmudict_compile.py`); see `LICENSES.md` for the
dictionary license/attribution and `docs/lanes/L1-dictionary.md` for
source evidence. Regenerate it (only when the source data or format
changes — the compiled asset is committed, normal builds don't need
this):

```bash
cd ~/workspace/universal-creative-writing-studio
python3 reference/cmudict_compile.py          # download/cache + compile + validate
python3 reference/cmudict_compile.py --offline # cache only, no network
python3 reference/cmudict_compile.py --check   # validate existing TSV only
# then rebuild so the asset is packaged:
npm run build && npx cap sync android
cd android && ./gradlew assembleDebug
```

There is no APK size limit (Jane, 2026-12-28): the full dictionary is
bundled, never trimmed to hit a size target. If the asset is missing or
invalid at runtime the engine degrades honestly —
`dictionaryLoaded: false`, M0 heuristic fallback, results labeled
estimated — instead of crashing.

Notes:

- The `android/` project was generated once with `npx cap add android`
  (M0 integration); after that, `cap sync` is the routine step. Native
  Kotlin sources live in `native/kotlin/` (kept identical to the
  integrated copies under `android/app/src/main/java/`) and the C++
  core in `native/cpp/` (see `docs/lanes/L5-kotlin*.md`,
  `docs/lanes/L2-cpp-rhyme.md` / `L6-cpp.md`).
- In this workspace the Gradle wrapper download may be blocked by the
  egress proxy (known quirk from the TV launcher project, `~/AGENTS.md`).
  If `./gradlew` cannot fetch its distribution, use a directly installed
  Gradle binary from `~/workspace/android-tools/` at the version the
  Capacitor 9 template requires, with the environment above.
- Debug APK output: `android/app/build/outputs/apk/debug/app-debug.apk`.

Tests:

```bash
npm test               # vitest run (TS unit/contract tests)
```

Python reference and C++ host tests live under `reference/`, `tests/`,
and `native/cpp/tests/` (see `docs/lanes/L7-tests.md`).

## Verify and install the debug APK

```bash
scripts/verify-apk.sh android/app/build/outputs/apk/debug/app-debug.apk
```

This checks the signature (`apksigner verify --verbose`), alignment
(`zipalign -c -v 4`), and badging (`aapt2 dump badging`): package
`com.coldakoda.versopad`, versionName `0.2.0`, versionCode `2`,
sdkVersion `26`, targetSdkVersion `37` (8 checks). Expected values are
parameterized via environment variables, so an older APK can be checked
without editing the script:

```bash
VERSOPAD_EXPECTED_VERSION_NAME=0.1.0 VERSOPAD_EXPECTED_VERSION_CODE=1 \
  scripts/verify-apk.sh releases/VersoPad-0.1.0-debug.apk
```

It prints a PASS/FAIL summary and exits non-zero on any failure.

Install on a connected device (USB debugging on):

```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

Or copy the APK to the phone and open it (allow installs from that
source when Android asks). This is a debug-signed build for testing —
not a release build, and not signed with the eventual release keystore.

## Project structure

```text
.
├── README.md / ARCHITECTURE.md / CONTEXT.md / CHANGELOG.md / LICENSES.md
├── STATE.md                  # current status (coordinator-owned)
├── docs/
│   ├── CONTRACT.md           # shared hybrid contract + M1 addendum (coordinator-owned)
│   ├── REVISED-PLAN-2026-12-28.md
│   ├── INSPECTION-2026-12-28.md
│   └── lanes/                # per-lane reports (L1–L8)
├── index.html, vite.config.ts, tsconfig.json, capacitor.config.ts
├── package.json              # versopad 0.2.0; Capacitor 9.2.1, React, ProseMirror
├── src/
│   ├── contract.ts           # TS types for the contract (coordinator-owned)
│   ├── main.tsx, vite-env.d.ts
│   ├── App.tsx, design/, screens/, components/, icons.tsx   # UI
│   ├── editor/               # ProseMirror sections/editor/autosave
│   ├── export/               # TXT/Markdown/JSON serialize + import parse (M1)
│   └── native/bridge.ts      # typed bridge to VersoPadNative
├── native/
│   ├── kotlin/com/coldakoda/versopad/   # plugin + SQLite helper (Lane 5)
│   └── cpp/                  # rhyme/syllable/stress core + JNI + CMake
├── reference/                # Python reference, golden vectors, cmudict_compile.py
├── tests/                    # TS unit tests (Lane 7)
├── scripts/verify-apk.sh     # APK QA checks (Lane 8)
└── android/                  # Capacitor Android project (cap add, M0)
    └── app/src/main/assets/cmudict.tsv   # bundled pronunciation dictionary (M1)
```

See `ARCHITECTURE.md` for how the layers fit together and who owns what.
