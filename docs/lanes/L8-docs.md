# Lane 8 — Docs / Licenses / QA Script: report

Date: 2026-12-28. Scope per `docs/CONTRACT.md` file ownership; no other
lane's files touched, `STATE.md` not edited.

## What was written

- `README.md` — what VersoPad is; M0 scope stated honestly (hybrid-seam
  proof: library + editor + SQLite autosave + one C++ analysis call;
  explicitly not the rap slice, syllables labeled estimated); toolchain
  (Node 24, JDK 21, SDK 37) with the workspace Gradle env from
  `~/AGENTS.md` (IPv6 loopback + egress proxy + truststore, JAVA_HOME
  exported in its own statement, stale-daemon and stale-CA fixes);
  build steps (`npm install`, `npm run build`, `npx cap sync android`,
  `assembleDebug`); verify + install (`scripts/verify-apk.sh`,
  `adb install -r`, sideload note, debug-signing caveat); project
  structure map with lane ownership.
- `ARCHITECTURE.md` — four hybrid layers (Kotlin / TS+React / C++ /
  Python reference), contract v1 summary (document model, plugin
  interface + validation, analysis shape, estimated-syllable rule),
  data flow diagrams (editor → autosave → Kotlin SQLite; text → C++
  analysis → stats, Python golden vectors), Tier A/B/C boundary + no
  external assets + CMUdict exception, module/lane ownership table,
  platform rules and performance budgets from the plan.
- `CONTEXT.md` — decisions log: APK; Capacitor 9.2.1 not 6 (JDK21/SDK37
  install instead of EOL pin); hybrid structure; three open-source
  tiers; ProseMirror primitives not Tiptap (no Tailwind/shadcn/Lucide);
  native SQLite not Dexie; syllable heuristic labeled estimate; name
  VersoPad / package `com.coldakoda.versopad` / debug signing; no git
  repo yet (verified: not a git work tree at writing); deferred items.
- `CHANGELOG.md` — 0.1.0 M0 entry marked **UNRELEASED / in progress**
  until the coordinator integrates, verifies the APK, and confirms the
  on-device acceptance test; "not in M0" section lists M1–M9 scope.
- `LICENSES.md` — see verification below.
- `scripts/verify-apk.sh` — executable; takes an APK path; locates the
  highest-version build-tools under `~/workspace/android-sdk/
  build-tools/` (overridable via `ANDROID_HOME` /
  `VERSOPAD_BUILD_TOOLS`); runs `apksigner verify --verbose`,
  `zipalign -c -v 4`, `aapt2 dump badging`; asserts package
  `com.coldakoda.versopad`, versionName `0.1.0`, sdkVersion `26`,
  targetSdkVersion `37`; prints PASS/FAIL per check + summary; exit 0
  pass / 1 check failure / 2 usage-or-environment error. Also
  auto-discovers a JDK (JAVA_HOME, else `~/workspace/android-tools/
  jdk-21*`, else `jdk-*`) because `apksigner` needs `java` on PATH.

## License verification: method and results

Method: read `package.json` / `package-lock.json` as landed by Lane 2
(it appeared mid-lane; devDependencies landed during this lane and
LICENSES.md was updated from "planned" to the resolved set), and
cross-checked every direct dependency with
`npm view <pkg>@<version> version license`.

Results:

- `@capacitor/core`, `@capacitor/android`, `@capacitor/cli` 9.2.1 —
  MIT. **`@capacitor/app@9.2.1` does not exist** (npm 404): Capacitor
  plugins version independently; Lane 2 correctly pinned
  `@capacitor/app` 9.0.3 — MIT. Noted in LICENSES.md so nobody "fixes"
  it to 9.2.1 later.
- `react` / `react-dom` 19.3.1 — MIT. `@types/react` 19.3.4,
  `@types/react-dom` 19.3.0 — MIT.
- ProseMirror runtime set as adopted (model 1.26.0, state 1.4.4, view
  1.46.0, commands 1.7.3, history 1.5.3, keymap 1.2.3) — all MIT.
  `prosemirror-schema-basic` / `prosemirror-inputrules` also MIT but
  **not adopted** (own schema, Tier A); recorded as checked-not-used.
- `vite` 8.4.6 MIT, `@vitejs/plugin-react` 6.4.0 MIT, `typescript`
  7.1.2 Apache-2.0, `vitest` 5.1.2 MIT.
- Runtime transitives from the lockfile: prosemirror-transform,
  orderedmap, rope-sequence, w3c-keyname, scheduler (MIT), tslib
  (0BSD).
- Native: AndroidX + Kotlin stdlib Apache-2.0, SQLite public domain,
  LLVM libc++ Apache-2.0-with-LLVM-exceptions if linked — exact
  artifacts/versions marked **verify at integration** (no `android/`
  yet when written).
- No datasets in M0 (CMUdict is M1; license row required at adoption),
  no external assets.
- **Flag:** dev-only transitives include BlueOak-1.0.0 (glob/minimatch/
  rimraf/tar via Capacitor CLI) and MPL-2.0 (`lightningcss` 1.33.0 via
  Vite). Neither ships in the APK, but both sit outside the plan's
  Tier B license list; LICENSES.md calls this out for an explicit
  coordinator decision if the gate applies to build tools too.

## QA script tests actually run

- `bash -n scripts/verify-apk.sh` — syntax OK; `chmod +x` applied
  (verified `-rwxrwx---`).
- Nonexistent APK path → clean `FAIL: APK not found`, exit 2.
- No arguments → usage message, exit 2.
- Garbage file (not a ZIP) → all three tool checks FAIL with the tools'
  own errors shown, summary `FAIL: 3 of 3 checks failed`, exit 1.
  First run exposed `apksigner` failing with exit 127 (`java: not
  found`) in a bare environment; script now auto-discovers the
  workspace JDK and re-test shows the real apksigner verdict (exit 1,
  malformed APK).
- Not yet run against a real APK (none exists until integration);
  badging assertions parse the standard `aapt2` output format
  (`package: name='…' versionName='…'`, `sdkVersion:'…'`,
  `targetSdkVersion:'…'`). At writing, only build-tools 34.0.0 was
  installed; the script picks the highest version present, so it will
  use the SDK 37 build-tools automatically once Lane 1 lands them.

## Open items for the coordinator

1. Run `scripts/verify-apk.sh` on the real debug APK at integration;
   confirm all 7 checks pass (3 tools + 4 badging assertions). If
   `aapt2` badging format differs under the newer build-tools, adjust
   the sed patterns in the script (Lane 8 file).
2. Verify LICENSES.md rows marked "verify at integration": AndroidX /
   Kotlin stdlib exact versions from `android/` Gradle files, libc++
   STL choice in `native/cpp/CMakeLists.txt`, and that the final
   lockfile still matches the npm tables.
3. Decide the BlueOak-1.0.0 / MPL-2.0 build-time-only question (above)
   and record the decision in LICENSES.md / CONTEXT.md.
4. Gradle invocation: README documents `./gradlew assembleDebug` with
   the AGENTS.md fallback (direct Gradle binary from
   `~/workspace/android-tools/`) if the wrapper download is blocked by
   the egress proxy. Confirm which path actually built M0 and trim the
   README note to match reality. Also confirm the JDK 21 directory name
   (README uses a `jdk-21*` glob; `jdk-21.0.13.1+2` was present by the
   end of this lane).
5. Git: CONTEXT.md records "no git repo yet" per the M0-start state.
   If integration adds local git / a GitHub remote, update that entry
   (and README structure map if a remote workflow is adopted).
6. CHANGELOG 0.1.0 stays UNRELEASED until the APK verifies and the
   on-device kill/reopen acceptance test passes; flip it (with date)
   only then. Same for any STATE.md update — coordinator-owned, not
   touched by this lane.
7. README build section assumes `android/` is generated once via
   `cap add android` at integration and Kotlin/C++ sources are wired
   in per L5/L6 lane notes; adjust paths if integration wires them
   differently.
