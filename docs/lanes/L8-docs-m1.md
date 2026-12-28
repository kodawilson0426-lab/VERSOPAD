# Lane 8 — Docs / licenses / QA / version (M1)

Date: 2026-12-28. Ownership honored: only README.md, ARCHITECTURE.md,
CONTEXT.md, CHANGELOG.md, LICENSES.md, scripts/verify-apk.sh,
package.json, android/app/build.gradle, and this file were edited by
Lane 8. STATE.md untouched (coordinator). No git commit.

## Version bump

- `package.json`: version 0.1.0 → **0.2.0**.
- `android/app/build.gradle`: versionName **"0.2.0"**, versionCode
  1 → **2**. Nothing else in that file changed.

## scripts/verify-apk.sh

- Expected values parameterized via env vars with M1 defaults:
  `VERSOPAD_EXPECTED_VERSION_NAME` (0.2.0),
  `VERSOPAD_EXPECTED_VERSION_CODE` (2),
  `VERSOPAD_EXPECTED_PACKAGE` (com.coldakoda.versopad),
  `VERSOPAD_EXPECTED_SDK_VERSION` (26),
  `VERSOPAD_EXPECTED_TARGET_SDK_VERSION` (37).
- Added a versionCode badging assertion (now **8 checks**, was 7).
- Actually run by Lane 8: `bash -n` OK; against the existing M0 APK
  with overrides
  (`VERSOPAD_EXPECTED_VERSION_NAME=0.1.0 VERSOPAD_EXPECTED_VERSION_CODE=1
  scripts/verify-apk.sh releases/VersoPad-0.1.0-debug.apk`) →
  **PASS, all 8 checks**. Default run against the 0.2.0 APK is for
  integration (APK does not exist yet).

## Docs updated

- **README.md** — version header 0.2.0/2; M1 scope section (sections,
  CMUdict engine + strictness, Word Lab v1, export/import, design
  direction + deferred concept choice, honest fallbacks) with M0 kept
  as history; dictionary asset + regeneration steps
  (`reference/cmudict_compile.py`, `--offline`, `--check`; asset
  committed, normal builds don't regenerate); verify-apk docs (8
  checks, env overrides with 0.1.0 example); project structure
  (src/export/, assets/cmudict.tsv).
- **ARCHITECTURE.md** — contract v2 section: sections model +
  migration, dictionary asset format/loading/fallback, analysis v2
  (rhyme tail/kinds/strictness gates), Word Lab/rhymeSearch + bridge
  additions (overrides/saved words/share/pick, honest TS fallback),
  export/import; data-flow updated; M1 lane map; no-size-limit rule;
  Tier A/B boundary unchanged (CMUdict = stated dataset exception).
- **CONTEXT.md** — new decisions: M1 design direction picked by
  coordinator while Jane away (graphite/amber + section spines +
  rhyme colors + stage-light focus), three-concept choice deferred
  and direction reversible; strictness semantics (≥0.85 / ≥0.5 / <0.5,
  default 0.7); dictionary format + honesty rules (estimated labeling,
  no guessing, import never overwrites, labels excluded from
  bodyText); no APK size limit (Jane) and its M1 consequence (full
  dictionary untrimmed); version history note.
- **CHANGELOG.md** — 0.2.0 M1 entry, honest status: built in lanes,
  verified off-device at integration, on-device pending Jane; no
  test results claimed. M0 "not in" list corrected for Word Lab v1
  landing in M1.
- **LICENSES.md** — CMUdict dataset entry added (see license status
  below). No new code dependencies were introduced by Lane 8; other
  lanes added none visible at check time (coordinator: confirm final
  package.json/lockfile unchanged at integration).

## License status — CMUdict ⚠️ placeholder pending Lane 1 evidence

`docs/lanes/L1-dictionary.md` had **not landed** at Lane 8's first
check nor at the re-check before finishing (Lane 1's
`reference/cmudict_compile.py` had landed; the compiled
`assets/cmudict.tsv` had not yet). Per instructions, LICENSES.md
carries a **clearly marked placeholder** with provisional details from
the compiler header: Copyright (C) 1993–2015 Carnegie Mellon
University, BSD-2-Clause-style redistribution grant, source
`cmusphinx/cmudict` pinned at commit
`74790861f652b15e4ac49015a90074ad62a27690`, compiler refuses to build
if the upstream LICENSE lacks the expected grant.
**Coordinator action before verified checkpoint/push:** replace the
placeholder with Lane 1's verified evidence (exact license text +
attribution requirement) from `docs/lanes/L1-dictionary.md`.

## Integration results (coordinator fills in)

> _Placeholder — Lane 8 did not run the full suite/build (parallel
> lanes still landing). Coordinator: record exact results here and in
> STATE.md at integration: `npm run build`, `npm test` (incl. M0
> regression + export round-trip), C++ host tests vs golden vectors,
> Python reference agreement, Gradle assembleDebug, APK size/sha256,
> `scripts/verify-apk.sh` on the 0.2.0 APK (expect 8/8), dictionary
> asset present + entry count, old-document migration check._
> On-device acceptance remains Jane's (install 0.2.0 over/without
> 0.1.0, sections, rhyme colors, Word Lab, export/import, kill/reopen).

## Known limitations / notes

- Docs describe the contract-v2 feature set as specified; if a lane
  descopes anything at integration, README/CHANGELOG/ARCHITECTURE
  must be trimmed to match what actually ships (honesty rule).
- README dictionary regeneration assumes Lane 1's CLI as landed
  (default / `--offline` / `--check`); re-verify if Lane 1 changes it.
