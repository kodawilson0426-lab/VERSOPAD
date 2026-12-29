# I2 — encrypted private recording wiring (H1 integration)

Scope honored: `src/screens/CanvasScreen.tsx`,
`src/screens/canvasWiring.ts`, `src/journal/session.ts`,
`src/audio/takes.ts`, `tests/wiring-canvas.test.ts`,
`tests/audio.test.ts`, `tests/journal.test.ts`, this note.
(`src/audio/takeCrypto.ts` needed no change.) No commit, push, or
version bump. Private recording is now enabled end to end: the IB
blanket record-disable is gone for wired private documents, and the
strip derives the locked-state reason itself.

## Shipped

1. **Sanctioned `session.passphraseFor(id)`** (`journal/session.ts`).
   Live-only, lazy-expiry fail-closed (an entry past its deadline is
   locked, listeners fire, undefined returned — backgrounded timers
   cannot leak it), passive (never extends the deadline; `touch()`
   is activity). Contract in the doc comment: pull live per
   operation, never store/log/render/persist. `_passphraseFor` now
   delegates to it. `toJSON` redaction unchanged and re-pinned.
2. **Canvas `privateTakes` prop** per the H1 contract, via
   `privateTakeAccessFor(session, documentId, isPrivate)` in
   canvasWiring (memoized in the screen; undefined for non-private).
   `passphraseFor` pulls live from the session — never snapshotted
   into React state/props — `subscribeLock` maps session lock events
   so the strip drops keys/stops playback, `touch` counts recording
   activity. `recordDisabledReasonFor(isPrivate, docType, wired)`:
   undefined when wired (strip derives the locked reason), blanket
   honest reason only for the defensive private-but-not-wired state.
   The permanently-denied mic banner now also shows for
   private+unlocked (recording is real there); locked private keeps
   the strip's locked reason as the surface.
3. **Make-private encrypts legacy takes.** The take store is loaded
   (dynamic import, audio chunk stays lazy) *before* anything
   changes, so a load failure aborts privatization instead of
   stranding plaintext. After the private document save lands,
   `encryptLegacyTakes` runs with on-screen progress
   ("Encrypting voice takes N of M…", each take touches the session
   so the initiated migration is not auto-locked out). Partial or
   thrown migration: persistent notice in Details + toast naming
   the exact count still stored unencrypted and the per-take
   Encrypt/delete remedy — never a blanket "encrypted" claim.
   `encryptLegacyTakes` now also *verifies* already-encrypted takes
   decrypt under the current passphrase; one encrypted under a
   previous passphrase reports `failed[]`, not `alreadyCurrent`.
4. **Change-passphrase moves takes, or rolls everything back.**
   Old passphrase is captured via `passphraseFor` before
   `prepareChangePassphrase` swaps the session (local variable for
   the operation only). Document saves under the new passphrase
   first, then `reencryptTakes(old, new)` with progress. Any
   `failed[]` or throw rolls back: document re-encrypted + saved
   under the old passphrase (autosave quiesced first so a
   new-passphrase save cannot land after the rollback), then takes
   re-encrypted new → old (never-moved takes read already-current
   under old, so rollback is exact). Result is "rolled-back" (old
   passphrase opens document + takes) or an honest "partial" naming
   the mixed state and the retry. The pre-existing save-failure
   path changed too: instead of leaving the session on the new
   passphrase (which would strand old-passphrase takes once an
   autosave landed), it rolls session/document back to old.
   Same-passphrase "change" sweeps legacy plaintext takes under the
   live passphrase instead of re-encrypting pointlessly.
5. **Remove-privacy decrypts takes first — never strands.**
   New store op `decryptTakesToPlaintext(documentId, access)`
   (explicit action, unlocked only, live passphrase re-checked per
   take, idempotent, `failed[]` reported, records untouched on
   failure, cached keys dropped). The armed confirm names the
   **exact** encrypted-take count (fetched when armed; confirm
   stays disabled "Checking voice takes…" until known, and a
   failed check pauses removal). On confirm, takes decrypt to
   plaintext *before* the document goes plain; any failure aborts
   with the document still private, naming how many were already
   decrypted (badged "Not encrypted", re-encryptable) and that the
   damaged take can be deleted and retried. Document save failure
   after decrypt says the same honestly. Success toast names the
   decrypted count.
6. **Migration progress plumbing** in the take store:
   `TakeMigrationOptions.onProgress` on all three migrations
   (done/total/failed after each take), `decrypted` count added to
   `TakeMigrationResult`. Lock mid-migration (encrypt/decrypt)
   stops fail-closed and reports every unprocessed take failed.
   Lock-now button is disabled during a privacy migration;
   background lock still can, and is reported honestly.
   Orchestration + all user-facing migration copy live in
   canvasWiring (`runLegacyTakeEncryption`,
   `runRemovePrivacyTakeDecryption`,
   `runPassphraseChangeTakeMigration`) over structural store/session
   interfaces, so the sequencing is unit-tested without React.

LibraryScreen's only `prepareMakePrivate` use is create-new-private
(fresh id, no legacy takes possible), so no other surface needed
wiring. Takes remain outside export/sync/backup (H1 residual), and
the imported **beat** for a private song is still plaintext in the
beats store — Details copy claims encryption for voice takes only.

## Tests (exact)

- `tests/wiring-canvas.test.ts` — **77/77** (70 pre-existing, IB
  record-gate test updated to wired/unwired, +7 I2: adapter
  live-passphrase/lock-mapping/touch/absent-when-plain;
  legacy-encryption complete/none/partial/thrown honesty;
  remove-privacy confirm exact counts 3/1/0/unknown;
  remove-privacy decryption complete/partial/thrown;
  passphrase-change complete, failed-take rollback order,
  thrown-migration rollback + save-pending/failed-document partials).
- `tests/audio.test.ts` — **112/112** (105 H1 baseline +7 I2:
  decrypt round-trip in place + idempotent + progress + key drop;
  locked refusal changes nothing; wrong-passphrase failed[] +
  untouched + retry; partial damaged take; lock mid-decrypt;
  encryptLegacy wrong-passphrase verification; reencrypt progress
  + rollback round-trip).
- `tests/journal.test.ts` — **68/68** (+3 `passphraseFor`:
  unlocked/locked/redaction, lazy expiry + passive-no-extend,
  tracks passphrase change + lockAll).
- Neighbors `tests/cross-surface.test.ts` + `tests/reader.test.ts`
  run with the three above: **334/334** together.
- `./node_modules/.bin/tsc --noEmit` — clean.

No DOM/device render proof: CanvasScreen flows are logic-tested at
the canvasWiring/store/session seams, not mounted. Jane's Note10+
pass: private song + private journal record/play/export/rename
unlocked, locked reason + placeholder takes, lock mid-playback,
make-private with pre-existing takes (progress + badges),
change-passphrase with takes, remove-privacy confirm count +
takes playable after, background mid-migration.

## Residual risks

- A background lock (app backgrounded) mid change-passphrase
  migration: re-encryption itself uses the two captured passphrases
  and completes or rolls back, but the rollback document step needs
  the session unlocked; if it locked, the outcome is the honest
  partial message (document on new passphrase, takes wherever they
  landed, retry named) rather than a silent strand. The notice
  persists in Details after unlock; the toast may show counts only
  on the locked screen.
- Rollback "save-pending" relies on autosave landing the
  old-passphrase document save; killing the app before it lands
  leaves stored document on the new passphrase with takes on the
  old — recoverable by unlocking with the new passphrase and
  changing back to the old one (takes then read already-current),
  and the message says to keep the app open and save again.
- `reencryptTakes` already-current check decrypts meta only (H1
  behavior kept): a take with intact meta but damaged audio counts
  current and surfaces its damage on play/export, not migration.
- Decrypt-to-plaintext is deliberate plaintext at rest, gated by
  unlocked + armed confirm with exact count; there is no undo
  beyond making the document private again (which re-encrypts).
- IndexedDB structured-clone of encrypted records remains
  device-verified only (H1 residual, unchanged).
