# VersoPad — Release Readiness (overnight lane 8, M14/M15)

Written 2026-12-28 night at base 1.2.1; **updated wave 8 to the
1.9.0 state** (versionCode 20, minSdk 26 / targetSdk 37, package
`com.coldakoda.versopad`). This is the overnight consolidation of
`docs/RELEASE.md` (the detailed checklist, still the source of
truth for commands) against the M15 plan
(`docs/detailed/C-m14-m15.md` §2). It prepares a release; it does not
sign, price, publish, register, or enroll anything.

**No keystore exists and none was created by any lane.** The signing
keystore and its passwords are Jane's, entered by Jane through secure
entry when he chooses (§2.1.4). No lane generates, stores, transmits,
or asks for a keystore password in chat, code, CI variables, or docs.
Until Jane signs, every release artifact is **unsigned by design** and
cannot be installed or published.

## Where things actually stand (evidenced, not claimed)

- Debug APK `releases/VersoPad-1.9.0-debug.apk` built (13,603,375 B,
  sha256 `712ce803…aaee74`, versionCode 20), verify-apk 8/8,
  vitest 2257/2257 + tsc clean (`STATE.md`, wave 7). Overnight
  waves 1.3.0 → 1.9.0 are all local checkpoints with pushes queued
  for Jane's approval. Jane's on-device retest (1.2.1 Pure Focus /
  cursor camera fix, and everything since) is pending — nothing
  past 1.2.0's first device pass is device-verified.
  `docs/TEST-NOTES-OVERNIGHT.md` is the current device script.
- Feature state at 1.9.0, for claims accuracy: Tools hub has **15
  sections** (Dictionary, Word layers, Genre packs, Rehearsal,
  Rhyme scheme, Flow & cadence, Chords & harmony, Poem forms,
  Knowledge lenses, Story structure, Scene & voice, Tension &
  motifs, Rhetoric figures, Continuity checks, Journal prompts),
  all read-only over the document. **FDX export is wired**
  (since 1.7.0): "Final Draft (.fdx)" in the screenplay export menu
  + command palette, screenplay-only, export-only (no FDX import).
  Starter lexicon is ~520 hand-authored entries. Themes and goals
  (1.8.0) have surfaces (Settings / canvas).
- Built-and-tested but **not yet surfaced** at 1.9.0 — listing copy
  must not claim these until mounted and device-tested: the global
  search panel ("Search everything",
  `src/components/GlobalSearchPanel.tsx`; engine excludes locked
  private pieces from the index entirely; wave-8 library wiring —
  labeled "Search all pieces" header button, private bodies never
  read for search — was in progress in the working tree at this
  update, uncommitted and not in the 1.9.0 APK), the 1.9.0 depth
  analyzers (rap/novel/poem/journal/screenplay), and the 1.8.0
  importers + shortcuts engines. Mounting global search (library
  entry point, section landing, private re-lock drop-out) is a
  lane task, not a Jane gate.
- R8 unsigned smoke last run at **1.2.0**: `assembleRelease` BUILD
  SUCCESSFUL, `app-release-unsigned.apk` 7,671,623 B, genuinely
  unsigned (`apksigner verify` does not verify — expected). It caught
  and fixed a lint-fatal backup-domain error. **It must be re-run on
  the exact signing candidate** — 1.2.1 and all overnight M10–M15
  work (through 1.9.0) landed after it, and signing changes the
  artifact.
- Release config is already wired: R8 `minifyEnabled` +
  `shrinkResources`, `debuggable false`, proguard keep rules for
  Capacitor/JNI; signing credentials read from outside the repo
  (env vars, else gitignored `android/keystore.properties`); missing
  credentials ⇒ unsigned artifact + a loud log line, never a silent
  placeholder (`docs/RELEASE.md` §Signing).
- Backup posture settled: `allowBackup=false` + exclude-all
  data-extraction/legacy rules. Encrypted bundle export/sync is the
  only migration path; listing copy says so.
- Drafts exist: store listing + privacy/data-safety answers +
  permission justifications (`docs/LISTING.md`), cloud registration
  guide (`docs/REGISTRATION-CLOUD.md`), license register
  (`LICENSES.md`). All drafts — nothing submitted, hosted, or
  registered.
- Cloud: WebDAV/PocketBase verified off-device against real servers
  (ciphertext-only). Drive/Dropbox adapters are setup-needed until
  Jane registers his own developer apps. Firebase Storage needs the
  paid Blaze plan, so it stays default-skipped under the $0 rule
  unless Jane decides otherwise.
- GitHub: head (0357de7 at last record) is behind every overnight
  checkpoint 1.2.1 → 1.9.0; pushes are queued for Jane's approval
  per checkpoint. Repo visibility (private confirmation) is still
  Jane's gate.

## R8 / unsigned prep checklist (lane-runnable, no Jane input needed)

Run on the exact candidate that Jane will sign, in this order
(full commands in `docs/RELEASE.md` §"R8 unsigned smoke steps"):

- [ ] Version bump for the release: `versionCode` (monotonic, never
      reused) + `versionName` in `android/app/build.gradle`,
      `package.json` in sync.
- [ ] `npm run build` (tsc + vite) and full `npm test` green on the
      candidate tree; record counts in `STATE.md`/`CHANGELOG.md`.
- [ ] `npx cap sync android` so bundled web assets match current
      `src/` (a stale sync verifies old code).
- [ ] `./gradlew :app:assembleRelease --offline` (JDK 21 env) —
      confirm the log prints the designed "release signing: not
      configured — UNSIGNED" line; confirm `:app:minifyReleaseWithR8`
      ran with no missing-class errors.
- [ ] Archive `app/build/outputs/mapping/release/mapping.txt` with
      the artifact (needed to deobfuscate crash reports; never ship
      it inside the APK).
- [ ] `apksigner verify` on the unsigned APK must report it does not
      verify (missing manifest) — that is the expected unsigned
      state. Record artifact size + sha256.
- [ ] Badging check (`aapt2 dump badging`): package, versionCode/
      Name, min/target SDK, permissions vs the allowlist
      (`RECORD_AUDIO`, `MODIFY_AUDIO_SETTINGS`, `INTERNET` for
      optional encrypted sync, AndroidX signature permission) —
      each justified in `docs/LISTING.md`; any drift updates the
      privacy declarations before submission.
- [ ] `scripts/verify-apk.sh` green on the debug artifact of the
      same code; native ABIs present (arm64-v8a, armeabi-v7a,
      x86_64) and 16KB-page alignment verified for native libs
      (verify the current Android requirement live at build time).
- [ ] Secret scan: `git status` + history contain no
      `keystore.properties`, no `.jks`/`.keystore`, no passwords, no
      provider client secrets. Re-check immediately before any
      release commit or push.
- [ ] License audit against the final lockfile/Gradle resolution;
      `LICENSES.md` rows current, shipped notices present in assets
      (CMUdict/WordNet), no Tier C (GPL/AGPL/NC/paid) code or text
      in the artifact.
- [ ] Network audit: fresh install + core flows = zero network
      calls until the writer configures sync; sync endpoints see
      ciphertext only. Every privacy claim tied to this test.
- [ ] Claims cross-check: listing/release-notes copy vs the
      acceptance suite — no feature claimed that the shipped build
      does not contain (Drive/Dropbox/Firebase stay "setup-needed"
      wording until registered and device-tested; global search,
      depth analyzers, importers, and shortcuts unclaimed until
      mounted; FDX claimed as screenplay export-only; dictionary
      as a ~520-entry starter lexicon, not a full dictionary; PDF
      WinAnsi limit and screenplay-estimate limits stated).
- [ ] Size report by component (code / datasets / assets) recorded
      honestly. No size limit (Jane), but size is reported.

What the unsigned smoke proves: the R8/minify pipeline and artifact
shape. What it never proves: on-device behavior of the minified
build. That needs Jane's signed build (or a debug-signed equivalent
of the same code) on a real device.

## Jane gates (only Jane decides; lanes prepare packets)

Each gate is **pending** until Jane decides or explicitly defers.
Nothing below is presented as done.

1. **Keystore + signing** — Jane generates the upload keystore on a
   machine he controls, passwords chosen by him and stored in his
   password manager, `.jks` backed up in two places he controls
   (losing it blocks updates under the same identity; Play App
   Signing upload-key reset exists but goes through Google support —
   do not rely on it). Values go into `android/keystore.properties`
   (local, gitignored) or the `VERSOPAD_RELEASE_*` env vars via
   secure entry — never chat, never the repo. Lane prep already
   done: signing config + unsigned fallback + this checklist.
   Post-sign lane steps: `apksigner verify --print-certs` shows
   Jane's upload key; install-over test confirms data intact (or
   the signature-change reinstall path is stated honestly first).
2. **Device verdict** — install the candidate (signed, or
   debug-signed equivalent) on the Note10+ and run
   `docs/TEST-NOTES-OVERNIGHT.md` (15-minute path first): cold
   start, create/open/edit/save, kill/reopen exact resume, the
   1.2.1 Pure Focus / cursor-camera retest, all 15 Tools sections,
   share/export each format including screenplay FDX, private
   lock/unlock, sync round-trip if claimed. "Debug works" does
   not prove the R8 build works.
3. **Privacy URL + contact email** — privacy policy draft exists in
   `docs/LISTING.md`; Jane approves the text and hosts it at his
   URL. Lanes never publish it. Play data-safety answers are
   drafted to match the network audit; Jane confirms at submission.
4. **Price + distribution** — Google Play vs direct APK (own
   site/Payhip/itch) vs both; one-time price vs free vs
   pay-what-you-want. No subscriptions/ads/AI credits/caps in any
   option. Lane deliverable is a one-page packet with fees, policy
   constraints, and update mechanics **verified live at decision
   time** (never quoted from memory, every number sourced + dated).
   No lane enrolls, pays, or publishes anything.
5. **Cloud registration** — Drive/Dropbox developer-app
   registration is Jane's (`docs/REGISTRATION-CLOUD.md` is the
   step-by-step pack: least-privilege app-folder scopes, values
   copied into secure entry, no secrets in repo). After
   registration, lanes run the ciphertext-only verification
   (connect → upload bundle → download → decrypt → hash match;
   server bytes inspected = ciphertext). Firebase Blaze (paid,
   billing linked) is a separate Jane decision; default is skip
   under $0, adapter stays behind config with no nagging UI.
6. **Repo visibility** — Jane confirms private/public for
   `kodawilson0426-lab/VERSOPAD`, plus the LICENSE-file decision
   (proprietary vs open — affects plugin/dataset licensing
   language) and approval for each queued checkpoint push. Lane
   prep: secret scan of history (checklist above). No visibility
   change without Jane.
7. **Listing assets + name check** — screenshots/feature graphic
   from the actual release build on device (original sample
   writing only, no private work), Jane approves final copy before
   any submission. Name-proximity memo ("VersoPad" vs existing
   "Versepad" browser tool and any other proximity) delivered
   before listing submission; not legal advice, no lane contacts
   any third party.
8. **Plugin API go/no-go (M14 §1.3)** — declarative-only v1 is
   designed and the manifest validator is built
   (`src/creative/pluginManifest.ts`: allowlisted capabilities,
   per-kind least privilege, license required, no code execution
   surface). Shipping plugins at all — manager UI, `.verso` import —
   is Jane's decision; deferring costs nothing, and genre/lens
   data-pack export works either way.

## Honest gate list (M15-T08)

| Item | State |
|---|---|
| Unsigned R8 prep + verify tooling | Done at 1.2.0; re-run on signing candidate (now 1.9.0 code) |
| Tools hub (15 sections) + FDX export | Wired in 1.9.0 build; device verdict pending |
| Global search panel | Built + tested 1.9.0, not in that APK; wave-8 library wiring in progress — claim only after it lands + device test |
| Depth analyzers / importers / shortcuts | Engines built + tested, no surface yet — unclaimed |
| Privacy/data-safety/listing drafts | Drafted, unsubmitted |
| Keystore / signing | **Jane gate — pending, no keystore exists** |
| Device acceptance (1.9.0 script incl. 1.2.1 retest, 15 Tools tabs, FDX) | **Jane gate — pending** |
| Privacy URL / contact email | **Jane gate — pending** |
| Price / distribution channel | **Jane gate — pending** |
| Drive/Dropbox registration | **Jane gate — pending (setup-needed until then)** |
| Firebase Blaze | **Jane gate — default skip under $0** |
| Repo private confirmation + push approvals | **Jane gate — pending** |
| Name/trademark memo | Lane prep, before any listing submission |
| Plugin API shipping decision | **Jane gate — validator built, UI not wired** |

*Prep only. Signing, price, distribution, privacy URL, cloud
registration, and repo visibility are Jane's. No keystore was
created by any lane, and none will be.*
