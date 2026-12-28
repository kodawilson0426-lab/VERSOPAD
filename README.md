# VersoPad

VersoPad is a local-first creative writing studio for Android, built as a
real APK. The flagship workspace is rap/lyric writing (sections, bars,
rhyme and flow analysis); novel, screenwriting, and journal workspaces
follow in later milestones. Everything runs on-device: no account, no
cloud, no network calls in the writing path, $0 stack.

Package: `com.coldakoda.versopad` · Version: 0.1.0 (versionCode 1) ·
minSdk 26 (Android 8+) · target/compile SDK 37 · Reference device:
Galaxy Note10+ (Android 12).

Governing documents: `docs/REVISED-PLAN-2026-12-28.md` (plan and
milestones M0–M9), `docs/CONTRACT.md` (shared hybrid contract v1),
`STATE.md` (current status), `ARCHITECTURE.md`, `CONTEXT.md` (decisions),
`LICENSES.md` (dependency licenses and attribution).

## M0 scope — honestly

M0 is a toolchain + installable-proof milestone. It proves the hybrid
seam end to end in one debug APK:

- Library + editor screens (original TypeScript/React UI on ProseMirror
  primitives — no Tiptap, no Tailwind/shadcn/Lucide, no external assets).
- Documents saved to native SQLite through our own Kotlin Capacitor
  plugin (`VersoPadNative`), with autosave. The M0 acceptance test:
  type, kill the app, reopen, text is still there.
- One C++ native analysis call (line/word/character counts and
  *estimated* syllables per line) round-tripping through JNI, with a
  Python reference implementation and golden test vectors that must
  agree exactly.
- Debug signing only. No release keystore yet.

M0 is **not** the rap vertical slice. Sections/bar numbering, the
CMUdict-backed rhyme engine, Word Lab, music tools, novel/screenwriting/
journal workspaces, and export formats are M1 and later (see the plan).
The syllable count in M0 is a deterministic heuristic and is labeled
"estimated" in the UI; it is replaced by the dictionary-backed engine
in M1.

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

Notes:

- The `android/` project is generated once with `npx cap add android`
  (coordinator-owned at integration); after that, `cap sync` is the
  routine step. Native Kotlin sources live in `native/kotlin/` and the
  C++ core in `native/cpp/`; integration wires them into `android/`
  (see `docs/lanes/L5-kotlin.md` and `docs/lanes/L6-cpp.md`).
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
`com.coldakoda.versopad`, versionName `0.1.0`, sdkVersion `26`,
targetSdkVersion `37`. It prints a PASS/FAIL summary and exits non-zero
on any failure.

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
│   ├── CONTRACT.md           # shared hybrid contract v1 (coordinator-owned)
│   ├── REVISED-PLAN-2026-12-28.md
│   ├── INSPECTION-2026-12-28.md
│   └── lanes/                # per-lane reports (L1–L8)
├── index.html, vite.config.ts, tsconfig.json, capacitor.config.ts
├── package.json              # versopad 0.1.0; Capacitor 9.2.1, React, ProseMirror
├── src/
│   ├── contract.ts           # TS types for contract v1 (coordinator-owned)
│   ├── main.tsx, vite-env.d.ts
│   ├── App.tsx, design/, screens/, components/, icons.tsx   # UI (Lane 3)
│   ├── editor/               # ProseMirror schema/component/autosave (Lane 4)
│   └── native/bridge.ts      # typed bridge to VersoPadNative (Lane 5)
├── native/
│   ├── kotlin/com/coldakoda/versopad/   # plugin + SQLite helper (Lane 5)
│   └── cpp/                  # analysis core + JNI + CMake (Lane 6)
├── reference/                # Python reference + golden vectors (Lane 7)
├── tests/                    # TS unit tests (Lane 7)
├── scripts/verify-apk.sh     # APK QA checks (Lane 8)
└── android/                  # generated by `cap add android` at integration
```

See `ARCHITECTURE.md` for how the layers fit together and who owns what.
