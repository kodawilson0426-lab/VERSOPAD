# I4 — wave-3 integration wiring (2026-12-28)

Closes the coordinator wiring left by J3 (cmudict asset + beat
migrations), J2 (Board/Entity `onRequestClose`, board.ts spine
tokens), and J1 (CONTRACT rhyme sort order). Files touched only:
`src/screens/CanvasScreen.tsx`, `src/screens/canvasWiring.ts`,
`src/board/board.ts`, `docs/CONTRACT.md`, `vite.config.ts`,
`tests/wiring-canvas.test.ts`, `tests/board.test.ts`, this note.
`package.json` needed no change (build already runs `tsc && vite
build`, and the asset step is a vite plugin). No commit/push/version
bump.

Tests: wiring-canvas 77 → **84** (+7 I4), board 51 → **52** (+1 I4),
neighbors audio + wordlab + cross-surface **217/217**,
`tsc --noEmit` clean, `npm run build` clean with dist asset
verified (below).

## 1. cmudict web asset — emitted from canonical source, no public/ copy

Deviation from the brief's literal "copy to public/", deliberate:
`.gitignore` has no `public/cmudict*` entry and is not an I4 file,
and the wordnet precedent is a *committed* public copy — but
`public/wordnet.tsv` is wordnet's only copy, while cmudict's
canonical copy is the committed Android native asset. A public/
copy would be a second copy that can drift (exactly what J3 asked
to avoid) or an untracked generated file polluting every status.
Instead, a vite plugin in `vite.config.ts`
(`versopad-cmudict-web-asset`):

- **Build**: `generateBundle` emits `cmudict.tsv` +
  `cmudict-LICENSE.txt` into `dist/` read from
  `android/app/src/main/assets/` — byte-identical by construction,
  regenerated every build, nothing to commit or gitignore.
  Capacitor sync carries `dist/cmudict.tsv` into the APK web assets
  (`webDir: dist`), so `/cmudict.tsv` serves inside the APK; the
  ~3.6 MB in-APK duplicate (native + web) is the J3-accepted cost.
- **Dev**: `configureServer` middleware serves both files from the
  same canonical source.
- **Missing canonical asset fails the build loudly** (dev reads as
  the honest 404 FlowView already handles) — the dictionary feature
  can never silently go dormant again.

Verified: `npm run build` → `dist/cmudict.tsv` 3,590,767 bytes,
sha256 identical to the Android asset (license likewise); dev
server `GET /cmudict.tsv` 200, 3,590,767 bytes, sha256 identical.
`public/` still contains only the wordnet pair.

## 2. Beat migrations beside the take calls (all three privacy flows)

New structural helpers in `canvasWiring.ts` (same outcome/honesty
shape as the I2 take helpers; beat ops throw, helpers convert):

- `runBeatEncryption` — make-private + same-passphrase sweep.
  Converted/already-current/absent messages; a throw reports the
  beat may still be stored unencrypted with the Encrypt-beat/remove
  remedy, never a blanket "encrypted".
- `runRemovePrivacyBeatDecryption` — decrypt before the document
  goes plain; caller aborts removal on failure (beat would strand
  under the old passphrase). `takesDecrypted` names the partial
  state (takes already plaintext inside the still-private document).
- `runPassphraseChangeBeatMigration` — beat re-encrypts after the
  takes while both passphrases are known; on failure the whole
  change rolls back in order (document → takes new→old → beat
  new→old; a never-moved beat reads already-current under the old
  passphrase, so rollback is exact). Failed rollback = honest
  partial with the retry named, mirroring the take migration.

CanvasScreen wiring, mirroring the take flows exactly: beat store
dynamically imported (`loadBeatStore`, lazy chunk preserved —
build shows a separate `beatStore-*.js` chunk) and loaded *before*
anything changes in make-private / change-passphrase /
remove-privacy (load failure aborts with the document untouched);
failure notices from takes + beat are combined into the persistent
Details notice + toast; success messages append to the toast. If
takes fail a passphrase change, the beat is never attempted — it
stays under the old passphrase, consistent with the rolled-back
document/takes.

Remove-privacy confirm honesty: `removePrivacyConfirmData` gains a
beat-state parameter (`encrypted`/`plaintext`/`absent`/unknown),
the armed-confirm effect checks the beat beside the encrypted-take
count (load without access; encrypted beats report
`encryption:"private"`), and the confirm button stays disabled
("Checking voice takes and beat…") until both facts are known.
Beat state resets wherever the take count resets (lock, cancel,
success).

## 3. Board/Entity sheet-host trap

`<BoardView onRequestClose={() => setToolTab(null)}>` and the same
for `<EntityPanel>` — J2's opt-in contract activates: Tab cycles
inside the tool sheet, Escape closes exactly that layer, focus
restores to the invoker. (Host-level trap on the tool sheet itself
remains J2's preferred end state; per-panel wiring is the correct
fallback and switching board↔entity re-steals initial focus to the
sheet's first focusable, as J2 documented.)

## 4. board.ts spine tokens

chapter/scene/stanza/act/part now
`spine("<kind>", "<graphite token value>")` like the other eight
kinds (fallbacks #c98f6d/#5fc4c9/#a4c86b/#9d8fe8/#e87fa8 from
tokens.css graphite). Board cards now follow paper/contrast themes
for those kinds; graphite appearance unchanged.

## 5. CONTRACT.md

Rhyme sort order updated to J1: kind rank desc → shared-tail
strength desc (definition spelled out, kind dominates) → syllable
closeness → alphabetical. Dictionary-asset section now also
documents the `/cmudict.tsv` web route and the no-second-copy
plugin.

## Tests (exact)

`tests/wiring-canvas.test.ts` +7: beat-encryption
converted/already/absent/thrown-honest; confirm beat-state copy
(encrypted/plaintext/absent/unknown); remove-privacy beat
decryption complete/absent/thrown-abort with and without the
takes-decrypted partial note; passphrase-change beat success
(no rollback, converted copy); beat-failure rollback order
(beat old→new, rollback-document, takes new→old, beat new→old);
failed rollback = partial copy; static pins (three beat calls +
lazy beatStore import in CanvasScreen, exactly two
`onRequestClose={() => setToolTab(null)}`, vite plugin emits from
Android asset, CONTRACT sort order, no stale "sort score desc").
`tests/board.test.ts` +1: all 13 spine colors are exact
`var(--vp-section-<kind>, <graphite fallback>)` strings.

## Residual risks

- No DOM/device verification: beat migration flows, confirm
  arming, and the board/entity trap need Jane's Note10+ pass
  (private song with beat: make-private, change passphrase,
  remove privacy; Flow coverage line now dictionary-backed).
- Passphrase-change ordering: takes move before the beat, so a
  beat failure rolls back takes that already moved — correct but
  two extra PBKDF2-bound migrations on the failure path only.
- The beat store load-failure abort in make-private/change means a
  broken beat chunk blocks privatizing even with no beat saved —
  deliberate fail-closed, same as the take store.
- APK grows ~3.6 MB (web cmudict duplicate); accepted per J3/no
  size limit. Cap sync itself not run here (coordinator APK lane).
