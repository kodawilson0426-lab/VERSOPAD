# VersoPad

VersoPad is a local-first creative writing studio for Android, built as a
real APK. Rap/lyric writing is the flagship workspace (sections, bars,
rhyme and flow analysis, Word Lab, voice takes, metronome/beat tools),
and the document model is universal: song, novel, poem, screenplay,
journal, and general documents share one section engine, one library,
and one set of tools. Writing works fully on-device with no account.
Sync is optional, encrypted, and only ever to a destination the user
configured themselves (see "Cloud sync posture" below). $0 stack; no
paid services are required to build or use it.

Package: `com.coldakoda.versopad` · Version: 1.2.0 (versionCode 12) ·
minSdk 26 (Android 8+) · target/compile SDK 37 · Reference device:
Galaxy Note10+ (Android 12).

Status honesty: 1.2.0 is built and verified **off-device** (vitest
1195/1195, typecheck clean, Gradle `assembleDebug` successful,
verify-apk 8/8 — see `STATE.md` and `CHANGELOG.md`). On-device
acceptance on Jane's Note10+ is still pending
(`docs/TEST-NOTES-FINAL.md` is the consolidated test script);
anything below that depends on the real device (microphone capture,
share sheet, file picker, real-server sync, fit/reader/focus feel)
is device-unverified until that test happens. GitHub pushes of the
0.8.0-1.2.0 checkpoints are queued for Jane's approval.

Governing documents: `docs/REVISED-PLAN-2026-12-28.md` (plan and
milestones M0–M9), `docs/CONTRACT.md` (shared hybrid contract; M1
addendum = contract v2, universal addendum = contract v3), `STATE.md`
(current status), `ARCHITECTURE.md`, `CONTEXT.md` (decisions),
`LICENSES.md` (dependency/dataset/provider licenses and attribution),
`docs/RELEASE.md` (release checklist), `docs/LISTING.md` (store
listing draft), `docs/REGISTRATION-CLOUD.md` (cloud registration
pack). Per-lane build reports live in `docs/lanes/`.

## Feature map by document type

Every document carries a `docType`
(`song|novel|poem|screenplay|journal|general`) plus metadata
(`bpm`, `key`, `timeSignature`, `goalWords`, `tags`, `folder`,
`private`, `crypto{…}`) in native SQLite. Sections are the shared
structure everywhere; each type just gets specialist default section
kinds and panels. Tools marked "all types" work on any document, not
only songs.

| Type | Default sections | Specialist tools |
|---|---|---|
| **Song** (flagship) | verse / hook (also chorus, bridge, intro, outro, adlibs, notes) | Bar numbering, CMUdict rhyme/syllable/stress analysis with rhyme-family colors and strictness control, flow view, Word Lab, metronome (count-in/subdivisions/swing), beat player pinned per document, voice takes pinned to sections, performance strip |
| **Novel** | chapter / scene | Board + binder, entities (characters/places), word-count goals, snapshots/branching, presentation mode |
| **Poem** | stanza | Rhyme/flow analysis incl. dictionary-wide internal rhyme, Word Lab (rhyme, thesaurus, alliteration, pattern), stage-light focus |
| **Screenplay** | scene / act | Fountain import/export with round-trip, SmartType, scene/character/beat panels, revisions, labelled page/runtime estimate (eighths, MORE/CONT'D accounting, acts, unnumbered title page) |
| **Journal** | entry (notes section) | Calendar/streaks/daily prompts/writing stats (private words never counted); private entries: AES-GCM-256 encryption of body, voice takes, and beats, key from passphrase via PBKDF2-SHA256 (210k iterations), stored title "Private entry", in-memory unlock with auto-lock, locked = no record/play, wrong passphrase = clean error, never a plaintext fallback |
| **General** | part | Full editor, structure rail, export set, creative systems |

All types: ProseMirror-primitives editor (original schema/UI — no
Tiptap/Tailwind/shadcn/Lucide, own SVG icons, system fonts), autosave
to SQLite through the Kotlin `VersoPadNative` plugin, undo/redo,
find/replace, section add/reorder/relabel, Reader Mode, Pure Focus,
stage-light dimming, settings/themes (system/graphite/paper/high
contrast)/accessibility/help, responsive layout for all Android
sizes, library search (private-safe), bulk select/tag/export/delete,
duplicate, sort/pin, snapshots/branching with word-level diff,
clipboard, ideas inbox (convert to section), command palette, saved
words, pronunciation overrides, voice notes, and export to TXT /
Markdown / DOCX / PDF / EPUB / JSON (Fountain for screenplays) via
the Android share sheet — plus compile export (novel manuscript,
songbook, screenplay Courier PDF; title page + contents; private
documents refused/skipped from the library). PDF is WinAnsi-only
(CJK/emoji/RTL become "?"; no embedded font); DOCX/EPUB/TXT/MD/JSON
are full Unicode. Import (TXT/Markdown/Fountain/JSON) via the system
file picker always creates new documents; it never overwrites
existing ones.

Word Lab and analysis honesty rules: the C++ core uses the bundled
CMUdict pronunciation dictionary (135,164 entries, plus a slang
pronunciation seed) with strength-ordered rhyme results for
syllables/stress/rhyme kinds (perfect / multisyllabic / slant /
assonance); unknown words fall back to a heuristic and are labeled
*estimated*, never presented as dictionary fact, and user
pronunciation overrides win over the dictionary. The thesaurus uses
the bundled Princeton WordNet 3.1 data (152,921 entries, lazy-loaded).
An unknown query word returns no results rather than guesses. See
`LICENSES.md` for both datasets' licenses/notices.

## Cloud sync posture (optional, encrypted, setup-needed where stated)

VersoPad is local-first: no VersoPad account exists, there is no
VersoPad server, and nothing leaves the device unless the user
explicitly exports a backup or configures and triggers sync. Every
sync path carries only the **encrypted backup bundle** (whole library,
PBKDF2-SHA256/210k + AES-GCM-256, header bound as AAD); there is no
plaintext upload path, and private documents travel as ciphertext
inside the ciphertext. Conflicts are keep-both: sync never silently
overwrites either side.

What is wired in 1.2.0 (Library → Backup & Sync tab):

- **Encrypted bundle export/import** — passphrase-protected
  `.versopad-backup` file via share sheet / file picker, with an
  import review (new / changed / conflict / unchanged; local-only
  documents are never deleted).
- **WebDAV** to the user's own server (Nextcloud/ownCloud/any WebDAV
  host): test connection, upload/download encrypted bundle, keep-both
  conflict dialog. Credentials are stored in the Android
  Keystore-backed secure store (excluded from backups); transport is
  the native HTTPS bridge (plain HTTP refused except localhost).

Also wired, to the user's own server/account only:

- **PocketBase** client adapter (self-host; server package in
  `server/`, MIT, not in the APK) — ciphertext only, keep-both.
  WebDAV and PocketBase were verified off-device against real
  servers (WsgiDAV, PocketBase 0.40.6; lane G7); device round-trip
  is still Jane's test.

What is **setup-needed** — Connect/sign-in code is wired (OAuth
deep-link redirect capture, Keystore token store, Firebase
email/password behind Jane's apiKey; original REST clients in
`src/sync/providers/`, no SDK, no embedded keys), but the UI says
"setup needed" and never fake-connects until Jane registers the
providers (`docs/REGISTRATION-CLOUD.md`) and real-account sign-in
is device-tested:

- **Google Drive / Dropbox** — free paths once registered.
- **Firebase** — Cloud Storage requires Google's pay-as-you-go
  **Blaze** plan with billing linked; it is not free-Spark eligible.
  Under the $0 constraint the default is skip, pending Jane's
  explicit Blaze decision. Do not describe Firebase as a free path.

Terms/verification flags for the proprietary providers (consent-screen
verification, Dropbox production approval, Firebase Blaze) are
recorded in `LICENSES.md`; verify against current terms before any
public release that enables them.

## Privacy posture

- Documents, saved words, and overrides live on-device in SQLite.
  Private/journal entries are encrypted on-device; the passphrase is
  never stored or sent, and there is no recovery if it is forgotten.
- No accounts, no analytics, no ads, no third-party tracking SDKs.
- Permissions (final manifest re-check is a release gate):
  `RECORD_AUDIO` (+ `MODIFY_AUDIO_SETTINGS`) is requested at runtime
  only when voice-take recording starts; `INTERNET` exists solely for
  optional user-configured encrypted sync above — no network request
  happens until the user configures sync and triggers it, and
  cleartext traffic is forbidden except localhost. Microphone
  hardware is declared not required.
- Sync providers/servers see ciphertext only, plus bundle size,
  timing, and the bundle header's `createdAt`. Strength of a backup
  is the strength of its passphrase.
- Nothing leaves the device except what the user explicitly shares,
  exports, or syncs. Android Auto Backup and device-to-device
  transfer are disabled for all VersoPad data (`allowBackup="false"`
  plus exclude-every-domain data-extraction/legacy backup rules,
  lane I3), so nothing restores automatically on a new phone — the
  passphrase-encrypted bundle export/sync is the only migration
  path, and sync credentials must be re-entered. Deleting documents
  in-app or uninstalling removes the local data.

## Toolchain

- Node 24+ (verified: v24.22.1) and npm. (`package.json` engines:
  Node ≥22.12.0.)
- JDK 21 (Capacitor 9 requirement) — Temurin 21.0.13.1+2 under
  `~/workspace/android-tools/jdk-21.0.13.1+2` in this workspace.
- Gradle **9.8.2** via the project wrapper
  (`android/gradle/wrapper/gradle-wrapper.properties`); AGP 9.4.1.
- Android SDK under `~/workspace/android-sdk/` with platform 37,
  build-tools 37.0.0, and NDK r27c for the C++ core.
- Python 3 for the reference implementation / dataset compilers /
  test vectors (not shipped in the APK).

Do not downgrade to Capacitor 6 to match older JDK 17 / SDK 34 setups:
that is end-of-life on day one and its target SDK blocks future store
releases (see `CONTEXT.md`).

### Workspace environment quirk (this VM)

Gradle in this workspace needs IPv6 loopback preferred and the egress
proxy settings, per `~/AGENTS.md` and `docs/lanes/L1-toolchain.md`.
Note the JDK 21 truststore is `truststore-jdk21.jks` (not the older
`truststore.jks`). Export before any Gradle build:

```bash
export JAVA_HOME="$HOME/workspace/android-tools/jdk-21.0.13.1+2"
export ANDROID_HOME="$HOME/workspace/android-sdk"
export PATH="$JAVA_HOME/bin:$PATH"   # separate statement: PATH must expand after JAVA_HOME is set
export JDK_JAVA_OPTIONS="-Dhttps.proxyHost=hatch-egress-proxy -Dhttps.proxyPort=3128 -Dhttp.proxyHost=hatch-egress-proxy -Dhttp.proxyPort=3128 -Dhttp.nonProxyHosts=localhost|127.0.0.1 -Djava.net.preferIPv6Addresses=true -Djavax.net.ssl.trustStore=$HOME/workspace/android-tools/certs/truststore-jdk21.jks -Djavax.net.ssl.trustStorePassword=changeit"
```

If a build fails with "Could not receive a message from the daemon",
check `JDK_JAVA_OPTIONS` first, then remove the stale daemon registry
(`rm /root/.gradle/daemon/*/registry.bin*`) and retry. If Google-hosted
artifacts fail with `PKIX path validation failed` / "Resource missing"
for dl.google.com, the proxy CA in the Java truststore is stale; the
refresh procedure is documented in `~/AGENTS.md` (re-import
`/etc/ssl/certs/hatch-egress-ca.pem` into `truststore-jdk21.jks`).

## Build, run, test

```bash
cd ~/workspace/universal-creative-writing-studio
npm install
npm run build          # tsc --noEmit && vite build  -> dist/
npx cap sync android   # copies dist/ into android/ and syncs plugins
cd android
./gradlew assembleDebug
```

Debug APK output: `android/app/build/outputs/apk/debug/app-debug.apk`.
Checkpoint APKs are copied to `releases/` (latest:
`releases/VersoPad-1.2.0-debug.apk`, debug-signed — not a release
build; signing is pending Jane's keystore, see `docs/RELEASE.md`).

Browser-dev mode (UI work without a device; native bridge falls back
to localStorage, rhyme search reports `dictionaryLoaded: false`):

```bash
npm run dev            # vite dev server
```

Tests:

```bash
npm test               # vitest run (TS unit/contract tests)
npm run typecheck      # tsc --noEmit
```

Python reference and C++ host tests live under `reference/`, `tests/`,
and `native/cpp/tests/` (see `docs/lanes/L7-tests.md`).

### Dataset assets (committed; regenerate only when source/format changes)

There is no APK size limit (Jane, 2026-12-28): full datasets are
bundled, never trimmed to hit a size target. Normal builds use the
committed assets and need no network for them.

Pronunciation dictionary (CMUdict → our TSV, ships at
`android/app/src/main/assets/cmudict.tsv`, license notice alongside it
at `cmudict-LICENSE.txt`):

```bash
cd ~/workspace/universal-creative-writing-studio
python3 reference/cmudict_compile.py           # download/cache + compile + validate
python3 reference/cmudict_compile.py --offline # cache only, no network
python3 reference/cmudict_compile.py --check   # validate existing TSV only
```

Thesaurus (Princeton WordNet 3.1 → our TSV at `public/wordnet.tsv`,
notice at `public/wordnet-LICENSE.txt`; Vite copies `public/` into
`dist/`, and `cap sync` carries it into the APK under
`assets/public/`). The compiler pins the source archive SHA-256 and
re-verifies the license header on every run, refusing on mismatch.
Note: the 0.3.0 GitHub snapshot excluded `wordnet.tsv`; regenerate it
with this before building from a fresh clone that lacks it:

```bash
python3 reference/wordnet_compile.py           # download/cache + compile + validate
python3 reference/wordnet_compile.py --offline # cache only, no network
python3 reference/wordnet_compile.py --check   # validate existing TSV only
# then rebuild so the asset is packaged:
npm run build && npx cap sync android
cd android && ./gradlew assembleDebug
```

If either asset is missing or invalid at runtime the app degrades
honestly — `dictionaryLoaded: false` with labeled-estimated fallback
for analysis, an honest "thesaurus unavailable" state for Word Lab —
instead of crashing.

Notes:

- The `android/` project was generated once with `npx cap add android`
  (M0 integration); after that, `cap sync` is the routine step. Native
  Kotlin sources live in `native/kotlin/` (kept identical to the
  integrated copies under `android/app/src/main/java/`) and the C++
  core in `native/cpp/`.
- In this workspace the Gradle wrapper download may be blocked by the
  egress proxy (known quirk, `~/AGENTS.md`). `./gradlew` is the normal
  path (Gradle 9.8.2 distribution); if it cannot fetch its
  distribution, use a directly installed Gradle 9.8.2 binary from
  `~/workspace/android-tools/` with the environment above. Do not use
  the older Gradle 8.7 install for this project.

## Verify and install the debug APK

```bash
VERSOPAD_EXPECTED_VERSION_NAME=1.2.0 VERSOPAD_EXPECTED_VERSION_CODE=11 \
  scripts/verify-apk.sh releases/VersoPad-1.2.0-debug.apk
```

This checks the signature (`apksigner verify --verbose`), alignment
(`zipalign -c -v 4`), and badging (`aapt2 dump badging`): package
`com.coldakoda.versopad`, versionName/versionCode, sdkVersion `26`,
targetSdkVersion `37`. Expected values are parameterized via
environment variables (the script's built-in defaults still expect
0.2.0/versionCode 2, so pass the overrides above for current builds;
older checkpoint APKs can be checked the same way). It prints a
PASS/FAIL summary and exits non-zero on any failure.

Install on a connected device (USB debugging on):

```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

Or copy the APK to the phone and open it (allow installs from that
source when Android asks). This is a debug-signed build for testing —
not signed with the eventual release keystore.

## Project structure

```text
.
├── README.md / ARCHITECTURE.md / CONTEXT.md / CHANGELOG.md / LICENSES.md
├── STATE.md                  # current status (coordinator-owned)
├── docs/
│   ├── CONTRACT.md           # shared hybrid contract + addenda
│   ├── REVISED-PLAN-2026-12-28.md
│   ├── RELEASE.md / LISTING.md / REGISTRATION-CLOUD.md
│   └── lanes/                # per-lane reports (L*, S*, I*, C*, D*)
├── index.html, vite.config.ts, tsconfig.json, capacitor.config.ts
├── package.json              # versopad 1.2.0; Capacitor 9.2.1, React, ProseMirror
├── public/wordnet.tsv        # bundled thesaurus data (+ wordnet-LICENSE.txt)
├── src/
│   ├── contract.ts           # TS types for the contract
│   ├── App.tsx, design/, screens/, components/, icons.tsx   # UI
│   ├── editor/               # ProseMirror sections/editor/autosave
│   ├── wordlab/ audio/ board/ screenplay/ journal/ creative/
│   ├── export/               # TXT/MD/DOCX/PDF/EPUB/Fountain/JSON + compile
│   ├── reader/ design/ responsive.ts settings.ts  # Reader/Focus, themes, fit
│   ├── sync/                 # encrypted bundles, WebDAV, providers/
│   └── native/bridge.ts      # typed bridge to VersoPadNative
├── native/
│   ├── kotlin/com/coldakoda/versopad/   # plugin, SQLite, secure store, HTTP
│   └── cpp/                  # rhyme/syllable/stress core + JNI + CMake
├── reference/                # Python reference, golden vectors, dataset compilers
├── server/                   # optional PocketBase self-host package (not in APK)
├── tests/                    # TS unit tests
├── scripts/verify-apk.sh     # APK QA checks
└── android/                  # Capacitor Android project
    └── app/src/main/assets/cmudict.tsv   # bundled pronunciation dictionary
```

See `ARCHITECTURE.md` for how the layers fit together and who owns what.
