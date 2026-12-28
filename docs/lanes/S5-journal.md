# S5 Journal / encryption (M6) — lane report

Files owned and delivered:

- `src/journal/crypto.ts` — private-document encryption (WebCrypto only)
- `src/journal/journal.ts` — entries-by-date, calendar grid, streaks, tags, search, stats
- `src/journal/prompts.ts` — 34 original reflection prompts (written for VersoPad)
- `src/journal/session.ts` — phase 2: in-memory unlock session +
  coordinator helpers (open/save/export/import/passphrase change)
- `src/journal/index.ts` — barrel export (crypto, journal, prompts, session)
- `src/components/JournalHome.tsx` — props-driven journal home UI
- `tests/journal.test.ts` — 58 tests, all passing (real WebCrypto in Node)

No shared screens/bridge edited. No external assets, no new dependencies,
no hand-rolled crypto. Nothing was converted from open source: the scheme
is the contract spec implemented directly on platform WebCrypto, and the
journal logic/prompts are original — that was faster and safer than
adapting a library for a 210k-PBKDF2/AES-GCM envelope.

## Encryption design (contract v3)

- Key: PBKDF2-SHA256, **210,000 iterations**, 16-byte random salt →
  AES-GCM 256-bit, non-extractable key.
- Cipher: AES-GCM, 12-byte random IV, additional data
  `"versopad-private-v1"` (plus `":" + documentId` when the caller
  supplies one — binds ciphertext to that document; transplanting it
  into another document then fails authentication).
- **Fresh salt and IV on every encrypt**, including re-saves and
  passphrase changes — IV reuse under a key is impossible by
  construction (the key itself is fresh each time).
- One envelope: plaintext is JSON `{v:1, title, bodyJson, bodyText,
  metadata}`. The real title, tags, folder, bpm etc. live *inside* the
  ciphertext. Stored fields are exactly:
  - `title: "Private entry"`, `bodyText: ""` (wordCount/search leak nothing)
  - `bodyJson: base64(ciphertext incl. 16-byte GCM tag)`
  - `metadata: { private: true, crypto: { salt, iv, iterations } }` (base64 salt/iv)
- Universal: identical for any `docType` (song/novel/poem/screenplay/
  journal/general). Only the `docType` column, timestamps, and
  ciphertext length remain visible.
- Stored-parameter validation on decrypt: strict canonical base64,
  salt must be 16 bytes, IV 12 bytes, iterations within
  [210,000, 2,000,000] (rejects downgrade attempts and iteration-count
  DoS). Malformed → `JournalCryptoError` code `INVALID_METADATA`.
- Wrong passphrase **or** any tampering (ciphertext, salt, IV,
  iterations, AAD/document id) → one clean error, code
  `WRONG_PASSPHRASE_OR_TAMPERED`, message "Wrong passphrase, or this
  entry has been altered. Nothing was unlocked." GCM cannot distinguish
  these cases, so the API honestly doesn't pretend to. **Never** a
  plaintext fallback, never partial plaintext.
- `assessPassphrase()` gives advisory strength feedback for the lock UI
  (length-first heuristic + common-passphrase list). It never blocks.

### API (`src/journal/crypto.ts`)

```ts
encryptDocument({title, bodyJson, bodyText, metadata}, passphrase, {documentId?})
  : Promise<{title:"Private entry", bodyJson, bodyText:"", metadata:{private:true, crypto}}>
decryptDocument({bodyJson, metadata}, passphrase, {documentId?})
  : Promise<{title, bodyJson, bodyText, metadata}>   // throws JournalCryptoError
changePassphrase(stored, oldPass, newPass, {documentId?}) : Promise<PrivateStoredFields>
isPrivateMetadata(metadata) : boolean
validateCryptoMetadata(crypto) : {salt, iv, iterations}  // throws INVALID_METADATA
assessPassphrase(pass) : {score:0..4, label, hint}
PBKDF2_ITERATIONS = 210_000; PRIVATE_TITLE = "Private entry"
```

Coordinator wiring notes:

1. Lock: `saveDocument({id, ...await encryptDocument(doc, pass, {documentId:id})})`
   and persist the returned `metadata` (needs the v3 metadata column).
2. Unlock: `decryptDocument(doc, pass, {documentId:id})`, keep the result
   **in memory only**; on lock, drop the reference. Never write plaintext
   back to storage for a private doc; re-saving while unlocked must
   re-encrypt (fresh salt/IV) rather than saving plaintext.
3. Import/export of a private doc under a **new id**: decrypt first, then
   re-encrypt with the new id — AAD binding intentionally breaks naive
   ciphertext copies. Export should warn that private entries export as
   ciphertext (or be excluded); never export decrypted plaintext silently.
4. Search/list/analysis must treat private docs as title-only
   ("Private entry", wordCount 0). `bodyText` is `""`, so existing
   pipelines are safe as long as nobody feeds `bodyJson` (ciphertext)
   into analysis/export as if it were a ProseMirror doc.

### Security limits (honest)

- Strength = passphrase strength. PBKDF2-SHA256/210k slows offline
  guessing (~250 ms/attempt measured in Node; similar order on device),
  but a short/common passphrase can still be brute-forced from a copied
  database. Argon2id would be stronger but is not in WebCrypto; adding a
  WASM KDF was out of scope for tonight and would need its own review.
- No recovery: forgotten passphrase = entry is gone. UI says so.
- Plaintext/passphrase are JS strings while unlocked; they cannot be
  reliably wiped from memory. Locking drops references for GC.
- Metadata not hidden: existence, docType, created/updated timestamps,
  approximate length (ciphertext size).
- One passphrase per document (each doc has its own salt). There is no
  master-key/keychain layer; unlocking N private docs = N passphrase
  entries unless the coordinator caches the passphrase in memory for the
  session (its choice, with the memory caveat above).

## Journal logic (`src/journal/journal.ts`)

`JournalEntry {id, title, bodyText?, createdAt, updatedAt, tags?,
private?, locked?}` — a view over universal documents. Locked entries
carry no bodyText and are invisible to search/tags/word-counts even if a
caller mistakenly passes text for them.

- `dateKey(ts, timeZone?)` / `todayKey()` — local calendar day (IANA tz,
  default device). `addDays`, `daysBetween`, `isDateKey` — DST-immune
  calendar math on `YYYY-MM-DD` keys.
- `groupEntriesByDate`, `entriesOnDate` (newest first).
- `calendarMonthGrid(year, month, entries, {weekStartsOn=0, today,
  timeZone})` → weeks of 7 cells `{dateKey, day, inMonth, isToday,
  entryCount, hasLocked, entryIds}`; adjacent-month cells included.
- `computeStreaks(entries, {today, timeZone})` → `{current, longest,
  totalDays, lastEntryDate}`; current streak stays alive through
  yesterday if today has no entry yet.
- Tags: `normalizeTag`, `extractHashtags` (#tags in body),
  `entryTags` (metadata + hashtags, unlocked only), `collectTags`,
  `filterByTag`.
- `searchEntries(entries, query)` — token-AND over title (×3), tags
  (×2), body (×1) of **unlocked** entries, ranked, with snippet.
- `journalStats(...)` — totals, locked count, days written, streaks,
  unlocked word count, entries in last 7 days.

## Prompts (`src/journal/prompts.ts`)

34 original prompts in 6 categories (today, gratitude, craft,
hard-days, future, memory). `promptForDate(dateKey)` is deterministic
(FNV-1a over the date — same prompt all day, no stored state);
`randomPrompt(rng?)`, `promptsByCategory(cat)`.

## Component (`src/components/JournalHome.tsx`)

Props-driven, no bridge imports; inline styles over existing `--vp-*`
tokens with fallbacks.

```tsx
<JournalHome
  entries={entries}            // locked private: {locked:true, bodyText:""}
  today="2026-12-28"           // optional
  onSelectEntry={(id) => …}
  onNewEntry={(dateKey) => …}
  onUnlockEntry={async (id, passphrase) => { /* decrypt; reject to show error */ }}
  onLockAll={() => …}          // optional
  onUsePrompt={(text, dateKey) => …}  // optional
/>
```

Renders streak/entry header, prompt-of-the-day card, month calendar
(entry dots, 🔒 for locked days, today/selected states), search box
(unlocked only, labeled as such), tag chips, and the selected day's /
search results' entry list. Locked entries show an unlock form;
passphrase is cleared after every attempt and a rejected
`onUnlockEntry` message is shown verbatim as the clean error.

## Tests

`npx vitest run tests/journal.test.ts` — **58/58 passing** (phase 1: 31,
phase 2 session: 27; most of the runtime is real 210k-iteration
PBKDF2 in Node). Coverage: round-trip (incl. unicode/emoji/empty/250 KB body),
no-plaintext-leak in stored fields, salt/IV sizes, fresh salt+IV per
encrypt, AAD document binding + transplant failure, wrong passphrase
(incl. trailing-space/case variants), single-character ciphertext
tamper, truncation, tampered salt/IV/iterations, iteration downgrade +
DoS rejection, malformed metadata, empty passphrase, passphrase change,
passphrase assessment; timezone date keys, leap/month/year boundaries,
calendar grid (Dec 2026 shape, Monday start, leap Feb, locked flags),
streaks (today/yesterday-alive/gap/multi-per-day/empty), tags/hashtags,
search excluding locked entries, stats, prompt determinism.

`npx tsc --noEmit`: no errors in S5 files. (One pre-existing in-flight
error in another lane at time of writing: `src/audio/takes.ts` — not S5.)

Not done / coordinator's call: wiring into shared screens, metadata
column persistence (S8), calling `lockAll()` on app background,
biometric unlock, master passphrase, Argon2id. Component has no
automated UI test (no DOM test setup in repo); logic under it is
fully unit-tested.

---

# Phase 2 — private document session (`src/journal/session.ts`)

In-memory unlock session manager + the coordinator helpers, built so
no wiring mistake can persist or export private plaintext silently.
Nothing in this module touches storage/bridge/localStorage/network;
plaintext + passphrase exist only in the session's private Map while
unlocked, and `JSON.stringify(session)` is redacted. The passphrase
is retained per unlocked document so saves re-encrypt without
re-prompting — the deliberate trade, bounded by auto-lock.

## Session manager

```ts
const session = new PrivateDocumentSession({
  autoLockMs: 5 * 60_000,          // default; null/0 disables
  onLock: ({id, reason}) => …,     // manual|all|auto|replaced|disposed
});
await session.unlock(storedDoc, passphrase); // decrypt (AAD=id), hold in Map
session.adopt(id, plaintext, passphrase);    // hold known plaintext
session.get(id);                             // copy; passive, no timer reset
session.update(id, {bodyText});              // merge edit; counts as activity
session.touch(id);                           // activity ping from editor
session.isUnlocked(id); session.unlockedIds(); session.remainingMs(id);
session.lock(id); session.lockAll();         // drop plaintext+passphrase
session.setAutoLockMs(ms|null);              // reconfigures live entries
session.subscribe(fn); session.dispose();
```

Semantics that matter:

- **Auto-lock** is per-document idle time (platform `setTimeout`),
  reset by unlock/adopt/update/touch/save/passphrase-change, **not**
  by passive `get()` reads (a render loop must not keep a document
  unlocked forever; `get(id,{touch:true})` opts in). Entries lock
  independently. Coordinator should *also* call `lockAll()` on app
  background — they compose.
- Wrong passphrase on unlock throws `JournalCryptoError` and leaves
  any existing unlocked entry untouched. `lock()`/`lockAll()` during
  an in-flight unlock cancels its landing (`UNLOCK_CANCELLED`) —
  a document never pops unlocked after the user locked everything.
- Locking drops references and blanks the entry; JS strings cannot
  be scrubbed from RAM (phase-1 limit stands).

## Coordinator helpers

All take/return structural `DocumentFields`/`SavePayload`
(`{id,title,bodyJson,bodyText,docType?,metadata}` — `VersoDocumentV3`
fits, payload fits `saveDocument`). Errors: `PrivateSessionError`
with `code` + `documentIds`, or phase-1 `JournalCryptoError`.

```ts
prepareOpen(stored, {passphrase?, session?})
  → {status:"open", private, document}     // plain / unlocked / decrypted+adopted
  | {status:"locked", private:true, document /* redacted, prompt UI */}
  // session copy wins when unlocked (may hold unsaved edits — don't
  // use this to refresh from disk while dirty; lock first)

prepareSave(doc, session?)
  // unlocked → encrypt latest fields (fresh salt/IV, AAD=id), update session
  // private but locked → throws PRIVATE_LOCKED_SAVE, writes nothing
  // plain → passthrough (stale private/crypto keys stripped)

prepareMakePrivate(doc, passphrase, session?) → {payload, assessment}
prepareRemovePrivacy(doc, session, {confirmPlaintextStorage:true})
  // the one deliberate plaintext-storage path; requires unlocked +
  // explicit confirm, then locks the entry

exportGuard(doc, session?, {mode?, explicitPlaintextExport?})
  → {allowed, mode, private, unlocked, reason}   // never throws
prepareExport(doc, session?, opts) → payload & {exportMode}  // or throws EXPORT_REFUSED
prepareExportMany(docs, session?, opts)  // all-or-nothing, names refused ids
  // plaintext (default): private refused unless unlocked AND explicit;
  //   allowed plaintext comes from the session, never stored fields
  // ciphertext (JSON backup): private exports as stored ciphertext;
  //   passphrase still required, re-import via importPrivate only
  // private flag with damaged crypto metadata is still guarded

importPrivate(imported, passphrase, newId, {sourceDocumentId?, newPassphrase?, session?})
  // decrypt under source id (AAD), re-encrypt fresh under newId;
  // session adoption is opt-in only

prepareChangePassphrase({stored, newPassphrase, confirmPassphrase?,
                         session?, oldPassphrase?, unlockAfterChange?})
  → {payload, assessment}
  // unlocked: re-encrypts session plaintext incl. unsaved edits,
  //   swaps session passphrase, no old-passphrase re-entry
  // locked: oldPassphrase verified by decrypting stored
  // NOTE: old ciphertext/backups stay readable with the old
  //   passphrase until/unless overwritten — save payload promptly
```

Suggested wiring: one app-level `PrivateDocumentSession`; editor
save path always through `prepareSave`, open path through
`prepareOpen`, every export/share through `prepareExport(Many)`,
import of a `private:true` document through `importPrivate` (prompt
for its passphrase), `lockAll()` on background, `onLock` → re-render
locked state / close editor if its document locked. `JournalHome`
gained optional `onLockEntry` (per-entry Lock button on unlocked
private entries), `autoLockMinutes` hint in the unlock form, and the
Lock-all button now shows only when a private entry is actually
unlocked.

## Phase-2 tests

27 new tests in `tests/journal.test.ts` (58 total, all passing):
session lifecycle (unlock/get-copy isolation/no-leak stringify/lock,
wrong-passphrase non-eviction, update-while-locked refusal, lockAll
events + broken-listener survival, in-flight unlock cancellation);
prepareOpen (plain/locked-redacted/passphrase+adopt/session-wins/
wrong-passphrase); prepareSave (encrypt-on-save + round-trip +
no-leak, locked-private refusal incl. plaintext-shaped, plain
passthrough); make-private/remove-privacy guards; export guard
(locked, unlocked-unconfirmed, unlocked+explicit from session,
ciphertext backup, damaged-metadata still guarded, batch
all-or-nothing naming ids); importPrivate (AAD rebind proven both
ways, naive-copy failure, new passphrase, opt-in adoption, bad
input); passphrase change (locked + unlocked flows, mismatch,
unsaved edits carried, session passphrase swapped); auto-lock with
fake timers (default/validation, idle expiry, passive reads don't
extend, touch/update extend, independent entries, re-adopt deadline,
live reconfigure/disable, real unlock under fake timers).

`npx tsc --noEmit`: no errors in S5 files (in-flight errors in
`tests/creative.test.ts` are another lane's, untouched).

## Phase-2 limits (honest)

- While unlocked, plaintext + passphrase are in JS memory; auto-lock
  and lockAll bound the window but cannot scrub RAM or stop a
  compromised/unlocked device, screenshots, or shoulder-surfing.
- Session copy wins in `prepareOpen`: if the stored ciphertext
  changes externally while unlocked (sync/restore), the session is
  stale until locked. There is no sync today; revisit if one lands.
- Ciphertext exports are bound to the document id: restoring a
  backup under new ids requires `importPrivate` + passphrase per
  private document. That is intentional (AAD), but the restore UX
  must prompt per private entry — no master passphrase exists.
- Auto-lock timers pause/sleep with the OS in background; the
  coordinator's lock-on-background call is the real guarantee there.
