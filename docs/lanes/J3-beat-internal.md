# J3 — beat-store privacy + dictionary internal rhyme

Scope honored: `src/audio/beatStore.ts`, `src/components/PerformanceStrip.tsx`,
`src/wordlab/internal.ts`, `src/components/FlowView.tsx`,
`tests/audio.test.ts`, `tests/wordlab.test.ts`, this note.
`src/audio/beatPlayer.ts` needed no change (its `clear()` already
pauses + revokes the object URL; the strip calls it on lock).
No commit/push/version bump. Closes the H1 residual ("beat store
plaintext for private songs") and the G4 residual ("dictionary-wide
internal rhyme needs a CMUdict provider").

Tests: audio 112 → **119** (+7 J3), wordlab 58 → **65** (+7 J3;
suite totals at run time were higher — concurrent lanes),
`tsc --noEmit` clean, neighbors `wiring-canvas` + `cross-surface`
108/108.

## 1. Beat privacy — real encryption, same scheme as takes

Inspection: one beat per document in the `beats` store (keyPath
`documentId`, DB v2), plaintext `{name,mimeType,size,durationMs,
updatedAt,blob}`. The take scheme (`takeCrypto.ts`) is directly
reusable: the beat encrypts as a take-crypto record with fixed id
`"beat"` (AAD `versopad-take-v1:{meta|audio}:<documentId>:beat`),
name+mime inside the encrypted meta envelope, audio as AES-GCM
ciphertext blob, additive fields in the same store — **DB version
stays 2, every legacy plaintext beat reads back unchanged.**

Design decisions:

- `BeatStore.save(documentId, blob, input?, access?)` /
  `load(documentId, access?)` — additive optional `PrivateTakeAccess`
  (the exact object the strip already receives for takes; **no canvas
  wiring change needed for import/restore**). Memory + IndexedDB now
  share `BaseBeatStore` over a raw-record backend (takes pattern), so
  semantics cannot drift.
- The beat carries its **own per-document salt** (reused across
  re-saves of that document's beat), rather than reaching into the
  takes store for the takes' salt. Cost: one extra PBKDF2 derivation
  (~200 ms desktop-class) per unlock. Both keys live in the shared
  `TakeKeyVault` and drop on lock.
- Locked save throws `TakeCryptoError(LOCKED)`, persists nothing,
  never clobbers the stored beat. Locked load returns a
  `"Private beat"` placeholder (`locked:true`, `lockReason`, empty
  blob — never ciphertext dressed as audio). Wrong passphrase /
  tamper → `lockReason:"wrong-passphrase-or-tampered"` placeholder;
  malformed params → `"damaged"`. `remove()` works locked/damaged.
  A record carrying `encryption` is never read as plaintext
  (`sanitizeBeatRecord` returns null for it).
- **Plaintext save over an encrypted record is refused** — replacing
  a private beat with readable audio must go through `remove()` or
  `decryptBeatToPlaintext()` explicitly, never a silent downgrade.
- Migration ops for coordinator flows (single record, so they
  **throw on failure** instead of returning a `failed[]` — a flow
  must not mistake a stranded beat for a handled one):
  `encryptBeat` (make-private; refuses locked; already-encrypted
  counts only if it decrypts under the current passphrase),
  `reencryptBeat(old,new)` (passphrase change; converts legacy
  plaintext under the new passphrase; idempotent already-current;
  drops cached keys), `decryptBeatToPlaintext` (remove-privacy;
  refuses locked; record untouched on failure).
- Non-private beats stay plaintext, like their document/takes (H1
  reasoning unchanged). `beatStorageLabel` mirrors `takeStorageLabel`.

Strip (`PerformanceStrip.tsx`, performance variant):

- Private + unlocked: import saves encrypted, "Encrypted" badge,
  recorder line reads "Takes and beat are encrypted…".
- Private + locked: Import beat disabled with unlock copy (plus a
  live fail-closed check in the handler); a saved encrypted beat
  shows the locked placeholder copy, Play/loop disabled, Remove
  enabled; unlock re-restores (decrypts) it automatically.
- Lock event: beat playback stops, player unloads (object URL
  revoked), name/waveform fall back to the locked placeholder —
  decrypted beat audio does not play past a lock. An unsaved session
  beat is simply cleared.
- Legacy plaintext beat in a private context: "Not encrypted" badge
  + **Encrypt beat** button (same pattern as legacy takes).
- Private-but-not-wired (`recordDisabledReason`, no access): the
  beat plays for the session but is **never saved plaintext**, with
  an honest message. This was previously a silent plaintext save.

## 2. Dictionary internal rhyme — CMUdict provider, no native bridge

Inspection correction to the lane brief: the WordLab "lexicon"
(WordNet thesaurus) contains **no pronunciations**, and
`cmudict.tsv` (3.6 MB, 135k lines) exists only as an Android native
asset, unreachable from the web layer. The clean route is the
wordnet precedent: fetch it as a public web asset. Implemented in
`internal.ts`:

- `parseDictionaryTsv` / `parseDictionaryTsvChunked` — cmudict TSV,
  alternates in file order (deduped, capped at 4 like native),
  native word normalization (lowercase, edge apostrophes stripped:
  `'bout` → `bout`), malformed lines skipped. Chunked parse yields
  between 8 ms slices (~300 ms uninterrupted on the build VM).
  Retained heap measured ~11 MB (125,259 normalized words; single
  string for most, array only for alternates).
- `loadDictionaryPronunciations()` — lazy, one shared cached
  promise, fetches `/cmudict.tsv`; failure (404, network, or SPA
  fallback HTML with zero TSV entries) resolves `{loaded:false}`,
  is **not cached**, and retries on next open. Mirrors
  `loadWordNetLexicon`.
- `dictionaryPronunciationProvider(dictionary, userOverrides)` —
  precedence **taught > slang seed > dictionary**, so taught words
  and the seed's deliberate `ong` override keep winning, and seed
  slang fills dictionary gaps. `null` dictionary = exact previous
  seed + taught coverage.
- Provider type widened to `string | readonly string[] | undefined`
  (alternates). `findInternalRhymes` links a pair on its **best
  alternate pairing** (kind rank, then strength) — e.g. `read`
  rhymes with `deed` via R IY1 D, which first-pronunciation-only
  coverage missed; the native engine likewise considers alternates.
  Tokens bucket by every alternate's tail vowel; pairs dedupe.
- `FlowView` loads the dictionary lazily on mount (it only mounts
  when the Flow tab opens), recomputes families when it lands, and
  the coverage line states the actual sources: "dictionary + slang
  seed + taught words" / "…so far; dictionary still loading" /
  "…dictionary not available in this build" — with the exact
  known/total counts as before. No canvas wiring change (FlowView
  already receives `pronunciations` + `strictness`).

## Coordinator wiring still needed

1. **Place the asset**: copy `android/app/src/main/assets/cmudict.tsv`
   (+ `cmudict-LICENSE.txt`) to `public/` so `/cmudict.tsv` serves in
   dev and inside the APK (Jane: no APK size limit; ~3.6 MB
   duplicate). Until then FlowView honestly reports the dictionary
   unavailable and coverage stays seed + taught — no regression, but
   the feature is dormant. Prefer a build step that copies from the
   Android asset over a second committed copy, so the two cannot
   drift.
2. **Migration flows** (`canvasWiring.ts`, beside the take calls):
   make-private → `getBeatStore().encryptBeat(documentId, access)`;
   passphrase change → `reencryptBeat(documentId, old, new)` while
   both are known; remove-privacy → `decryptBeatToPlaintext(
   documentId, access)` and abort the removal if it throws (beat
   would strand). All three are safe when no beat exists
   (`status:"absent"`), but `encryptBeat`/`decryptBeatToPlaintext`
   refuse while locked, so run them unlocked like the take ops.
3. Nothing for import/restore/lock/FlowView — the strip and FlowView
   already receive everything they need.

## Tests (exact)

`tests/audio.test.ts` +7 (119 total at lane start +7):

1. Round-trip; at-rest record has no plaintext name/mime/audio,
   scheme/210k pinned, ciphertext = size+16, `sanitizeBeatRecord`
   null; replace reuses salt, fresh IVs.
2. Locked: save `LOCKED` + record untouched, placeholder load
   (empty blob, key dropped), no-access placeholder, remove locked.
3. Wrong passphrase placeholder + cache unpoisoned; plaintext save
   over encrypted refused.
4. Tamper byte, cross-document transplant (AAD), corrupt params →
   damaged placeholder with stored name withheld; removable.
5. Legacy plaintext readable + labels; locked `encryptBeat`
   refuses; converts in place (name/duration/updatedAt preserved),
   idempotent, absent, other-passphrase throws.
6. `reencryptBeat` move/idempotent/neither-passphrase-throws-
   untouched/legacy-convert; `decryptBeatToPlaintext` round-trip,
   already-current, locked refuse.
7. Strip render: private+locked disables Import beat with unlock
   copy; unlocked shows takes-and-beat encrypted copy, import on.

`tests/wordlab.test.ts` +7:

1. TSV parse: alternates order/dedupe, comments/malformed skipped,
   `'bout` normalization.
2. Chunked parse = sync parse, yields between slices.
3. Precedence taught > seed (`ong`, `cappin`) > dictionary; null
   dictionary = seed + taught; unknown stays unknown.
4. Coverage expansion with exact counts (7/8 known, `zzqqx`
   unknown, night/light perfect family seed-only missed).
5. Alternates best-pairing (`read`/`deed`).
6. Loader: cached success (one fetch), 404 honest + retryable,
   SPA-fallback HTML rejected.
7. Real bundled asset: 125,259 normalized words, `night`/`read`
   pronunciations, full-coverage bar with night/light/fight family.

IndexedDB beat path shares semantics via `BaseBeatStore` (memory =
IndexedDB, suite pattern); real IDB structured clone of the
encrypted record (Uint8Array meta + ciphertext Blob) is
device-verified only, same as encrypted takes.

## Residual risks

- Passphrase strength is the boundary (same as takes/journal);
  plaintext fields leak existence/duration/size/timing only.
- While unlocked, decrypted beat + key are in memory; lock drops
  references, does not scrub RAM. Auto-lock without a lock event
  can leave beat playback running (same residual as takes;
  `subscribeLock` is the prompt path).
- Pre-J3 app versions misread an encrypted beat record as a
  plaintext beat named "Imported beat" with unplayable ciphertext
  blob (never decrypted audio); downgrade + Remove there destroys
  ciphertext. Same class as H1 takes.
- Beats are not in document export/sync/backup; if that changes,
  encrypted records must travel as ciphertext and import must
  preserve documentId or re-encrypt (AAD), mirroring takes.
- Dictionary: ~11 MB retained once Flow opens (vs WordNet ~47 MB);
  two asset copies can drift until the build-step copy lands;
  pronunciations unvalidated at parse (invalid entries count as
  unknown at lookup, keeping coverage honest).
- Device verification still Jane's: import/play/lock/unlock/remove
  a beat on a private song, legacy Encrypt beat, Flow coverage line
  with the asset placed, derivation latency on the Note10+.
