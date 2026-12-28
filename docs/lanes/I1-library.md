# I1 Library/App wiring — 2026-12-28

Ownership respected: `src/App.tsx`, `src/screens/LibraryScreen.tsx`,
`src/components/DocumentCard.tsx`, new `src/screens/libraryWiring.ts`,
`tests/wiring-library.test.ts`, this doc. No CanvasScreen/bridge/
contract/editor/android/stream-module edits, no new dependencies, no
external assets, no commit.

## What shipped

- **App private session (WIRING contract 1)**: `App.tsx` creates ONE
  `PrivateDocumentSession` via useRef, passes `privateSession` to both
  LibraryScreen and CanvasScreen, and locks all on
  `visibilitychange` hidden + Capacitor `appStateChange` inactive
  (native only; listener cleanup handled). Session idle auto-lock
  (5 min default) composes.
- **Library views**: Library / Journal / Inbox tabs (with counts) +
  Commands button and Ctrl/Cmd-K for the command palette.
- **DocType creation picker**: all six types (song/novel/poem/
  screenplay/journal/general) with specialist default titles
  (song keeps M1 "Untitled"; journal is dated), default sections
  (verse/chapter/stanza/scene/notes/part written explicitly except a
  plain song, which keeps the exact M1 empty-body migration), and
  default word-goal metadata where the type has one (novel 50k,
  screenplay 25k, journal 250) via `createDocument({title, docType,
  metadata})`.
- **Private creation**: "Make private" toggle in the create form for
  any docType; passphrase + confirm, `assessPassphrase` hint,
  no-recovery warning. Flow: placeholder row titled "Private entry"
  (for the AAD-bound id) → `prepareMakePrivate(..., session)` →
  `saveDocument(payload)` → open unlocked in Canvas. Any failure
  deletes the placeholder and locks the id — no empty private rows.
- **BinderPanel organization**: rendered under the document cards
  (cards keep M1 look + delete). Folders/tags/search/group/sort from
  the panel; intent callbacks persist via `planBinderEdits` +
  per-edit fresh `loadDocument` + `metadataEditSavePayload` +
  `saveDocument`. Body/title pass through untouched; only
  folder/tags change inside a copy of the loaded metadata, so
  bpm/key/goal/extension keys survive the replace-wholesale save;
  docType omitted (preserve-on-omit). Partial failures are reported
  with counts; list reloads after.
- **Private guards**: cards/binder/palette only ever see stored
  fields ("Private entry", Private badge, no word count/folder/tags).
  Binder move/tags on a private doc and folder/tag renames never
  write plaintext organization metadata onto private docs — the UI
  explains that folder/tags live inside the encryption. Deleting a
  private doc locks its session entry.
- **JournalHome**: journal-docType documents only. Summaries have no
  createdAt, so journal docs load on demand (creation day + plain
  bodyText for search; private docs contribute only stored
  createdAt). Private entries show locked; explicit unlock there
  (`loadDocument` + `session.unlock`) shows session plaintext in
  JournalHome only, with per-entry lock, lock-all, and auto-lock
  hint. New entry / use-prompt create a dated journal doc (prompt
  seeds the body) and open it. Lock events re-derive entry state.
- **InboxPanel**: creative inbox store (localStorage) wired for
  capture/archive/reopen/delete; convert runs
  `convertToDocument` → create with specialist defaults + idea tags
  in metadata + idea text seeded → `markConverted` → open. If
  creation fails the idea is reopened (conversion marks first) and
  the panel surfaces the error.
- **Command palette**: open any document (private by stored title),
  new document per type, new private entry, jump to
  library/journal/inbox, import, lock-all (only while something is
  unlocked). Stable command ids built in `libraryWiring.ts`.
- **Import**: TXT/Markdown via the existing export-lane parser
  (M1 behavior, song docs). `.fountain` → screenplay doc via S4
  `parseFountain` + `toVersoPadDocument` (title-page metadata kept;
  filename fallback title). JSON backup parsed in `libraryWiring`
  preserving docType/metadata (the export-lane parser drops both and
  rejects private ciphertext bodies): plain entries import as new
  copies; private entries queue a passphrase prompt and import via
  `importPrivate` — decrypt under the backup id, re-encrypt under
  the new placeholder id, stay locked (not adopted into the
  session). Wrong passphrase deletes the placeholder, keeps the
  entry queued with the clean crypto error; Skip drops it.
- **DocumentCard**: type label, Private badge, folder/tags meta
  (never for private), word count hidden for private.

## Pure logic (`src/screens/libraryWiring.ts`)

DocType options/defaults/seeds, private-create validation, binder
document derivation + edit planning (private exclusion) + save
payload construction, journal entry derivation, palette command
building, import kind detection, Fountain mapping wrapper, JSON
backup parsing. No bridge/storage/DOM access.

## Tests / verification

- `tests/wiring-library.test.ts`: 21 tests, all passing (defaults,
  M1 song seed, private validation, binder planning/payload
  preservation incl. extension keys, private exclusion, journal
  locked/unlocked derivation, palette commands, import
  detection/Fountain/backup parsing incl. malformed + stray-crypto
  stripping).
- Full suite: `npx vitest run` — **533/533 passing, 14 files**.
- `npx tsc --noEmit`: clean for all I1 files (CanvasScreen accepted
  the `privateSession` prop during the lane — I2 landed it). One
  remaining error in another lane's file at report time:
  `src/screens/CanvasScreen.tsx(1331,1): error TS1005: '}' expected`
  (I2 mid-edit; not touched). Vite build not run for that reason.

## Limits / coordinator notes

- Document cards and BinderPanel both list documents (cards = M1
  surface + delete; binder = organization). Deliberate for this
  checkpoint; merging into one list is a future UX call.
- Binder edits are computed from the last loaded summaries, then
  each document is reloaded fresh before saving; rapid overlapping
  binder intents are not serialized (panel stays enabled while
  saving, "Saving…" hint shows).
- JSON backup plain entries trust the backup's bodyText (app-made
  backups are consistent); it is not re-derived from bodyJson.
- Journal detail loading fetches every journal document when the
  Journal tab opens (needed for createdAt + search). Fine at
  personal scale; revisit if libraries grow large.
- Lock-on-background also fires when a system file picker/share
  sheet backgrounds the app — private entries lock; intended
  security posture, worth a device check for feel.
- Inbox ideas and their conversion are plaintext localStorage (S6
  limit stands); nothing private is routed into the inbox.
- On-device checks still needed: tab/palette feel, private create →
  canvas unlock/save round-trip with I2, Fountain import open,
  binder move/tag persistence on native SQLite.
