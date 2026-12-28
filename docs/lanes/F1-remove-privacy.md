# F1 Remove-privacy UI — lane report (2026-12-28)

Ownership honored: `src/screens/CanvasScreen.tsx`,
`tests/wiring-canvas.test.ts` (two assertions), this doc. Built
exactly per `docs/lanes/E2-hardening.md` §2 on top of E2's pure
`planRemovePrivacy` / `removePrivacyConfirmData` in
`canvasWiring.ts` (not edited). No commit, no push, nothing paid.

## Flow

- **Details → Privacy, unlocked private entries only:** a
  "Remove privacy…" button next to Change passphrase / Lock now
  (rendered only when `isPrivate && !lockedPrivate`; the locked
  screen early-returns before Details anyway). It arms an inline
  confirm panel (cleanup-confirm pattern, danger border,
  `role="alert"`) rendering `removePrivacyConfirmData(title)`
  verbatim: heading, all five warnings as a list, confirm button
  labeled `confirmLabel` ("Remove privacy — store as plain text"),
  cancel labeled `cancelLabel` ("Keep it private"). Both buttons
  disable while a privacy operation is busy.
- **Armed state hygiene:** `removePrivacyConfirm` is cleared on
  lock events alongside the other privacy fields, and when Details
  is (re)opened, so a stale armed confirm never survives. The
  handler itself also refuses to run unless the confirm is armed.
- **Confirm handler (`removePrivacy`, mirrors `changePassphrase`):**
  1. `flushSave()` first; on false, abort with an honest error —
     session plaintext and stored ciphertext include every edit.
  2. Re-check `isPrivateRef.current` and
     `privateSession.isUnlocked(documentId)`; error if locked.
  3. `planRemovePrivacy(currentFields(), { isPrivate: true,
     isUnlocked: true }, { explicitUserAction: true })` — verified
     by grep: this confirm tap is the only
     `explicitUserAction: true` call site in `src/`. Non-ready
     plan → show `plan.message`, change nothing.
  4. Divergence snapshot (title/bodyJson/bodyText/metadataJson),
     then `saveDocument(plan.payload)` while still private +
     unlocked. Save failure → "Privacy was not removed — the entry
     is still encrypted and unlocked. Try again." Nothing else to
     roll back (session untouched); the confirm stays armed for a
     one-tap retry.
  5. On success, in order: `storedRef.current = saved`;
     `isPrivateRef.current = false; setIsPrivate(false);` then
     `privateSession.lock(documentId)` (lock listener ignores it,
     same pattern as make-private's rollback). Passphrase fields,
     armed confirm, and privacy error cleared; cleanup counts and
     snapshot/entity lists refreshed (gates lifted); analysis
     re-run (allowed again without opt-in); diverged edits →
     `scheduleSave()` as plain autosave, else marked saved.
  6. Toast: "Privacy removed — this entry is now stored as plain
     text. Old encrypted backups still need the old passphrase."
- **Palette:** `remove-privacy` command + handler landed together.
  Deliberate deviation from E2 §2 step 4's letter (add to
  `buildCanvasCommands`): that context has no unlocked fact, and
  this lane's files do not include `canvasWiring.ts`, so
  CanvasScreen appends the command to the built list only when
  `isPrivate && !lockedPrivate &&
  privateSession.isUnlocked(documentId)` (category "Private",
  keywords "decrypt unencrypt plain text remove privacy", placed
  after Lock now). Running it re-checks private+unlocked (stale
  palette entries toast instead of arming), opens Details, and
  arms the confirm — the warnings and explicit confirm tap are
  still required. There is no silent/plaintext path: palette,
  arm button, and handler all funnel into the armed confirm, and
  the planner yields no payload without the explicit action.

## Race guards beyond the spec text

- **Lock during the plaintext save** (manual/auto/background):
  the lock listener clears the on-screen refs while
  `saveDocument` is in flight, but the stored entry is plain text
  once it lands. Detected via `isUnlocked` read before our own
  lock; the just-saved plain document is restored via
  `adoptDocument` instead of leaving an unlock screen for a
  non-private document, and the lock-cleared refs are never
  autosaved (which would have emptied the document). Edits typed
  after the last flush and before that lock are lost, exactly as
  with any lock.
- **Pre-flip autosave landing after the plaintext write:** an
  in-flight flush that started while private can land an
  encrypted write after the payload save. The handler awaits any
  in-flight flush after flipping, and if the stored document is
  private again (or edits diverged) schedules the plain re-save
  that overwrites it. Back-navigation flushes that save too.

## Tests (exact results, 2026-12-28)

- `npx tsc --noEmit` → exit 0, no errors.
- `npx vitest run` (full) → **648/648 passed, 18 files**.
- New coverage: two assertions in `tests/wiring-canvas.test.ts`
  pinning that the base `buildCanvasCommands` set never contains
  `remove-privacy` (non-private and private contexts) — the
  unlocked-gated append lives in CanvasScreen, which has no
  component-test harness in this repo. The planner/confirm-data
  guarantees (locked refusal, no payload without explicit action,
  warning copy, metadata stripping) remain pinned by E2's tests.

## Limits

- **Device unverified:** no on-device run; the flow enters the APK
  at the coordinator's next cap sync + build. Jane's check: make a
  journal entry private, unlock, Details → Remove privacy… (and
  via command palette), confirm, verify the library shows the real
  title, reopening asks no passphrase, snapshots/clips/entities
  work again, and an old encrypted backup still needs the old
  passphrase.
- Save-failure and lock-during-save paths are reasoned from the
  existing make-private/change-passphrase patterns and the lock
  listener, not exercised by automated UI tests (none exist for
  CanvasScreen).
