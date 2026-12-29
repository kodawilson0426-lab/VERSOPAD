# H1 — encrypted voice-take storage (private recording fix)

Scope: `src/audio/**` (new `takeCrypto.ts`, `takes.ts` store refactor,
`index.ts`), `src/components/PerformanceStrip.tsx`,
`tests/audio.test.ts`, this note. No commit/push/version bump
(coordinator integrates + wires canvas). Additive only: same
IndexedDB database/store, **DB version stays 2**, every plaintext
record written by 0.8.0 or earlier reads back unchanged.

Baseline `tests/audio.test.ts` 94/94 → **105/105** (11 new H1 tests).
`tsc --noEmit` clean. Neighbor suites re-run at integration check
(see report).

## Design

Private documents' takes encrypt at rest under the private-session
passphrase, journal scheme family (`src/journal/crypto.ts` constants
and base64 helpers imported so the schemes cannot drift; derivation
repeated with identical parameters because journal's `deriveKey` is
not exported and journal files are outside this lane):

- Per-document 16-byte random salt, minted with the first encrypted
  take and stored base64 in each encrypted record (self-describing
  records; no side table, resumable migrations).
- Key = PBKDF2-SHA256(passphrase, salt, 210,000) → AES-GCM-256,
  non-extractable, cached in `TakeKeyVault` memory only while
  unlocked (one ~200 ms derivation per unlock on desktop-class CPU;
  listing/playback after that are AES-only).
- Per take: fresh 12-byte meta IV + fresh 12-byte audio IV.
  Meta envelope JSON `{v,name,mimeType,bpm?,key?,timeSignature?}`
  and audio bytes are separate AES-GCM ciphertexts, AAD-bound to
  `versopad-take-v1:{meta|audio}:<documentId>:<takeId>` — transplant
  to another document/take or meta/audio swap fails authentication.
  The take name (often a private section label) is never plaintext.
- Plaintext record fields: id, documentId, sectionId (opaque pin),
  createdAt, durationMs, plaintext size, crypto params. Leaks
  existence/timing/length/pin — same metadata class the journal
  scheme leaks — never name/mime/context/audio.
- Passphrase is pulled live from `PrivateTakeAccess.passphraseFor`
  on **every** operation and never stored by the audio layer. Locked
  or auto-lock-expired ⇒ `TakeCryptoError(LOCKED)`, nothing persisted,
  nothing handed out, cached keys evicted. Vault reuse additionally
  validates a memory-only SHA-256 passphrase fingerprint, so a missed
  lock event or passphrase change can never serve a stale key.
  Lock events (`subscribeLock`), strip unmount, and document switch
  evict keys eagerly; lock also stops decrypted playback and revokes
  its object URL in the strip.
- Wrong passphrase vs tampering are indistinguishable (GCM) →
  `WRONG_PASSPHRASE_OR_TAMPERED`, never partial/plaintext fallback.
  A record carrying an `encryption` field is never interpreted as
  plaintext audio, even if malformed: it lists as a locked
  "Private take" placeholder, `get` throws `INVALID_METADATA`, and
  it remains deletable while locked.
- Export of a decrypted take is a two-tap explicit action in the
  strip ("Export" → note that the file is unencrypted → "Export
  decrypted?") and still requires unlocked at `get` time.

## Non-private takes: plaintext, labeled (decision)

Non-private takes stay plaintext, like their document. A
device-local key stored in IndexedDB beside the ciphertext was
rejected: anyone with a database copy decrypts everything, so it is
obfuscation-grade; it would add key-loss = all-takes-lost failure
modes and a false sense of security to protect content whose
document is itself stored readable. Honesty instead: the strip
shows "Takes are stored unencrypted on this device, like this
document" when plaintext takes exist, encrypted takes badge
"Encrypted", and plaintext takes in a private context badge
"Not encrypted" with an Encrypt action. Android app-private storage
sandboxing is the actual boundary for non-private takes; say no more
than that.

## Migration

- Legacy plaintext takes (recorded before privatization) remain
  playable/exportable/deletable, badged "Not encrypted" in private
  context. `encryptTake(id, access)` converts one in place (same
  id/pin/timestamp); `encryptLegacyTakes(documentId, access)`
  converts all, idempotent, per-record failures reported in
  `failed[]`, refuses up front while locked.
- Passphrase change: `reencryptTakes(documentId, oldPassphrase,
  newPassphrase)` re-encrypts encrypted takes under a fresh salt and
  encrypts any legacy plaintext under the new passphrase. Idempotent
  and resumable (records already readable under the new passphrase
  are skipped; a partial run leaves a readable mix). Failed ids stay
  under the old passphrase and are reported. Cached keys are dropped
  at the end. **Coordinator must run this while both passphrases are
  known, before discarding the old one** — otherwise existing takes
  become undecryptable under the new passphrase (new takes still
  work; old ones placeholder until re-encrypted with the old
  passphrase supplied).

## Coordinator contract (enabling private recording)

Canvas wiring is the coordinator's. Exact change in CanvasScreen
where PerformanceStrip is mounted: for a private document pass
`privateTakes` and stop passing the blanket `recordDisabledReason`
(keep `recordDisabledReason` only if private-but-not-wired is ever a
state; the strip derives the locked-state reason itself):

```tsx
<PerformanceStrip
  variant={audioVariantForDocType(docType)}
  // recordDisabledReason: remove for private docs once privateTakes is passed
  privateTakes={isPrivate ? {
    documentId,
    passphraseFor: (id) => privateSession._passphraseFor(id),
    subscribeLock: (cb) => privateSession.subscribe((e) => cb(e.id)),
    touch: (id) => { privateSession.touch(id); },
  } : undefined}
  ... />
```

Notes:

- `_passphraseFor` is the session's existing internal accessor (it
  enforces lazy auto-lock expiry, which is exactly the fail-closed
  behavior needed). If the coordinator prefers not to use an
  underscore API from canvas, add a sanctioned `passphraseFor(id)`
  to `PrivateDocumentSession` in the integration commit and point
  the adapter at it — audio layer contract is unchanged either way.
  Do **not** snapshot the passphrase into React state/props.
- `subscribeLock` is required for prompt key-drop/playback-stop on
  lock; without it operations still fail closed on next tap, but
  decrypted playback could continue past a lock.
- Make-private flow: after `prepareMakePrivate` succeeds, offer/run
  `getTakeStore().encryptLegacyTakes(documentId, access)` so
  pre-privatization takes don't stay plaintext (strip also offers
  per-take Encrypt). Surface `failed[]` honestly.
- Change-passphrase flow: call `reencryptTakes` with old+new before
  the old passphrase is discarded; surface `failed[]`.
- Remove-privacy flow: encrypted takes stay encrypted under the old
  passphrase after the document goes plain (strip then has no
  `privateTakes`, so they list as locked placeholders and cannot
  play). Coordinator decision needed: re-encrypt/decrypt takes to
  plaintext on remove-privacy (needs a decrypt-to-plaintext store
  op, deliberately not built here), keep them encrypted with a
  passphrase prompt, or warn-and-delete. Do not silently strand them
  without telling Jane.
- Update `recordDisabledReasonFor` copy/tests in canvasWiring: the
  "stored unencrypted" reason is now only correct when privateTakes
  is not wired.
- Beat store is **not** covered: an imported beat for a private song
  still sits plaintext in the `beats` store. It is usually external
  music rather than document content, but do not claim the whole
  strip is encrypted; coordinator/Jane decision if beats need the
  same treatment.

## Tests (exact)

`./node_modules/.bin/vitest run tests/audio.test.ts` — **105/105**
(94 pre-existing + 11 H1):

1. Round-trip audio+metadata; at-rest record contains no plaintext
   name/mime/context/audio; scheme/iterations pinned (210,000);
   ciphertext blob = size + 16-byte GCM tag.
2. Document salt reused; fresh meta/audio IVs per take.
3. Locked: saveEncrypted persists nothing, placeholder list,
   get/rename `LOCKED`, cached key dropped, delete works locked.
4. Wrong passphrase: placeholder list, `WRONG_PASSPHRASE_OR_TAMPERED`
   get, cache not poisoned (correct passphrase works after).
5. Tamper: flipped audio byte, flipped meta byte, AAD transplant to
   other document id and other take id all fail GCM.
6. Legacy: playable without access, "Not encrypted" label,
   encryptLegacyTakes converts + idempotent, same id/timestamp/audio,
   then locked refuses.
7. Rename re-encrypts meta envelope only (new meta IV, same audio
   IV), name never plaintext at rest.
8. Corrupt encrypted record: placeholder (stored name never
   surfaces), `INVALID_METADATA` get, deletable.
9. Passphrase change: re-encrypt + legacy convert, new works/old
   fails, idempotent re-run, damaged take reported in `failed[]`
   while others convert.
10. Direct encrypt/decrypt round-trip, vault lock + redacted JSON.
11. Strip render: private+locked disables Record with reason;
    private+unlocked enables Record with encrypted copy.

IndexedDB path shares all semantics via `BaseTakeStore` over a raw
backend seam (memory = IndexedDB, the suite's existing pattern); no
fake-indexeddb dependency exists in the repo, so real IDB structured
clone of `Uint8Array` meta + ciphertext Blob is device-verified only.

## Residual risks

- Passphrase strength is the whole boundary (PBKDF2 210k slows, does
  not stop, offline guessing from a copied DB). No recovery.
- While unlocked, key + decrypted audio are in memory; lock drops
  references for GC, does not scrub RAM (same as journal session).
- Auto-lock mid-take: strip touches the session at Record tap and
  before save, but a take longer than the auto-lock window still
  fails to save (`LOCKED`, error shown, plaintext dropped). Data
  loss chosen over plaintext persistence; coordinator may lengthen
  touch cadence during recording if Jane hits this.
- Export/share already handed to the OS when a lock fires cannot be
  recalled; the confirm tap + unlocked-at-get is the gate.
- Pre-H1 app versions misread encrypted records as a plaintext take
  named "Take" with unplayable ciphertext blob (never decrypted
  audio). Downgrade + delete/rename there could destroy ciphertext.
- Takes are not part of document export/sync/backup today; if that
  changes, encrypted records must travel as ciphertext with their
  params, and import must preserve documentId/takeId or re-encrypt
  (AAD binding), mirroring journal `importPrivate`.
- Device verification still Jane's: record/play/export/rename on a
  private song + private journal on the Note10+, lock mid-playback,
  background mid-take, legacy Encrypt button, derivation latency.
