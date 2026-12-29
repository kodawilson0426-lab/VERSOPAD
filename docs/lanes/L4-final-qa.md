# L4 — Final QA/docs consolidation (wave 5, HEAD 1.1.0, 2026-12-28)

Scope: docs only, no commit/push/version bump, no source edits.
Files: `docs/TEST-NOTES-FINAL.md` (new), `docs/LISTING.md`,
`docs/RELEASE.md`, `README.md`, this note. Cross-checked against
STATE/CHANGELOG, lane notes K1-K4/I5 (+G7/H3/I3 via RELEASE), the
manifest (`allowBackup="false"`, extraction/backup rules present,
permissions RECORD_AUDIO/MODIFY_AUDIO_SETTINGS/INTERNET),
`package.json`/`build.gradle` (1.1.0/versionCode 11), and code
presence (compile sheet wiring, takeCrypto, JournalHome stats,
ReaderMode, themes, SyncPanel setup-needed states, pdf.ts WinAnsi).

## Created

- `docs/TEST-NOTES-FINAL.md`: consolidated Jane script for the 1.1.0
  APK (hash/size from STATE), prioritized P0 (install/upgrade, cold
  start, autosave/kill, private entry + private takes/beats,
  export/import, encrypted backup, mic permission), P1 (fit incl.
  landscape/split-screen/font/keyboard, Reader, Pure Focus,
  settings/themes, animations/focus-trap, library bulk, back-button
  matrix, rhyme/flow/Word Lab, music, novel, screenplay estimate,
  journal, inbox→section, compile export, WebDAV/PocketBase,
  Drive/Dropbox/Firebase setup-needed + Blaze), P2 judgment calls,
  known limits, Jane gates.

## Discrepancies found and fixed

1. **README was frozen at 0.4.0** (version, vitest 616, APK/verify
   examples, package.json comment) → 1.1.0/versionCode 11/1164.
2. **README cloud section was false**: said Drive/Dropbox Connect
   disabled pending OAuth wiring and "no in-app PocketBase client"
   (both landed 0.5.0/0.6.0). Rewritten: Connect wired but
   setup-needed until Jane registers + device-tests; PocketBase
   client wired, real-server verified off-device (G7); Firebase
   requires Blaze (not free Spark), default skip under $0.
3. **README privacy omitted backup posture** → allowBackup=false +
   exclude-all extraction/legacy rules, no automatic restore,
   encrypted bundle is the only migration path.
4. **README feature map missing 0.8-1.1.0**: Reader/Pure Focus,
   settings/themes/a11y, responsive, library bulk/duplicate/sort/pin,
   word diff, inbox→section, compile export, journal
   calendar/streaks/prompts/stats, encrypted private takes/beats,
   dictionary-wide internal rhyme, slang seed, strength-ordered
   rhyme, screenplay estimate. Added, with PDF WinAnsi limit.
5. **LISTING was frozen at 0.8.0** (header, vitest 1000, manifest
   basis) → 1.1.0/1164. Added compile export, journal depth,
   library bulk/diff/inbox bullets, encrypted private takes/beats
   (incl. data-safety audio answer), internal-rhyme/screenplay
   estimate wording, compile/journal screenshot shot.
6. **LISTING omitted the PDF unicode limit** → stated in full
   description + bullets (WinAnsi; CJK/emoji/RTL → "?"; DOCX/EPUB/
   TXT/MD/JSON full Unicode). Also qualified "works fully offline"
   → writing offline, sync optional. Screenplay estimate +
   compile-PDF approximation limits stated (no dual columns, no
   MORE/CONT'D in PDF; Fountain exact) — not overstated as typeset.
7. **RELEASE checklist/header frozen at 0.8.0** → 1.1.0 final-state
   summary + consolidated Jane gates (device verdict, push
   approvals 0.8-1.1, keystore secure entry, registration/Blaze,
   privacy URL/email/price, screenshots). Checklist version/test
   items updated; **R8 unsigned smoke explicitly NOT re-run at
   1.1.0** (last: 0.8.0 H3) and unchecked as a remaining gate —
   previously read as done for the release candidate.

## Flagged, not fixed (outside lane files)

- `docs/TEST-NOTES-1.0.0.md` is internally contradictory: item 6
  says private recording disabled and a "Known limits" bullet says
  encrypted takes are a future lane, while two sections both titled
  "Added in 1.0.0" describe 0.9.0 encrypted takes and 1.0.0 beats.
  Superseded by TEST-NOTES-FINAL; coordinator may annotate/retire.
- K1 `acts[]`/continuations have no dedicated UI surface beyond the
  SceneList label (per K1 residual risks); docs therefore claim
  only "page/runtime estimates", not an acts view. Compile order is
  library order with no reorder UI (I5) — test script says so.
- Cold-start "-42%" is initial-JS bytes (K4), not device timing;
  no doc now claims a launch-speed percentage.
- Concurrent uncommitted source edits (`src/App.tsx`,
  `src/components/ErrorBoundary.tsx`) appeared during this lane —
  not mine, untouched; if they land, 1.1.0 hash/test counts in
  STATE and these docs need coordinator refresh.

## Verification

Docs-only change; no build/test run claimed. `git status` confirms
only the five lane files changed by L4 (plus the concurrent source
edits above). All feature claims traced to STATE/CHANGELOG/lane
notes or code presence; everything device-dependent remains marked
device-unverified/pending.
