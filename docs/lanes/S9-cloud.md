# S9 Cloud sync (encrypted bundles + WebDAV) — lane report

Jane added cloud to tonight's build (research: docs/RESEARCH-CLOUD.md).
Sync is **optional and local-first**: no account, no mandatory server,
nothing leaves the device unless the user exports a bundle or
configures their own WebDAV server. No INTERNET permission was added,
no manifest/screens/bridge/journal files were touched — UI wiring,
Keystore credential storage, and the permission are coordinator /
later-lane work (notes below). No new dependencies, no external
assets, no hand-rolled crypto (platform WebCrypto only, S5 parameters).

Files owned and delivered:

- `src/sync/bundle.ts` — encrypted full-library backup bundles + import planning
- `src/sync/webdav.ts` — WebDAV adapter (ciphertext only, keep-both conflicts)
- `src/sync/index.ts` — barrel export
- `tests/sync.test.ts` — 11 tests, all passing (real WebCrypto; mock
  WebDAV server in the test file via node `http`)
- `docs/lanes/S9-cloud.md` — this report (incl. PocketBase design for
  the coordinator; no `server/` created, per file ownership)

## 1. Encrypted backup bundles (`src/sync/bundle.ts`)

Payload: the whole library — every document with `docType`/`metadata`,
plus `savedWords` and pronunciation `overrides` when the caller
supplies them (shapes from contract/bridge types; this module imports
types only, never the Capacitor bridge).

Crypto: PBKDF2-SHA256, **210,000 iterations** (same constant as S5,
imported from `src/journal/crypto.ts`), fresh 16-byte salt →
AES-GCM-256, fresh 12-byte IV, non-extractable key. Serialized form is
one JSON text document, share-sheet / file / Syncthing friendly:

```json
{ "magic": "VERSOPAD-BACKUP", "formatVersion": 1,
  "kdf":    { "name": "PBKDF2", "hash": "SHA-256", "iterations": 210000, "salt": "<b64>" },
  "cipher": { "name": "AES-GCM", "keyLength": 256, "iv": "<b64>" },
  "createdAt": "<ISO 8601>",
  "ciphertext": "<base64 incl. 16-byte GCM tag>" }
```

- **AAD binding**: the whole header (magic, version, KDF/cipher
  parameters, salt, IV, createdAt) is AES-GCM additional data. Editing
  any header field fails authentication exactly like editing the
  ciphertext. `createdAt` is the only plaintext metadata — titles,
  counts, docTypes, timestamps are inside the ciphertext.
- **Private documents** travel exactly as stored (title
  "Private entry", `bodyText: ""`, ciphertext `bodyJson`):
  ciphertext-inside-ciphertext, id AAD binding preserved. A document
  flagged `metadata.private` but carrying plaintext-shaped fields is
  **refused** (`INVALID_INPUT` + documentIds) — unlocked private
  plaintext is never bundled; removing privacy stays the explicit S5
  `prepareRemovePrivacy()` path.
- **One clean error**: wrong passphrase, tampered
  ciphertext/header, and parameter downgrade (iterations < 210k or
  > 2M DoS ceiling, wrong salt/IV size, weaker algorithm names) all
  throw `SyncBundleError` code `DECRYPT_FAILED`, message "Wrong
  passphrase, or this backup has been altered. Nothing was imported."
  Never partial plaintext. Not-a-bundle input is `INVALID_BUNDLE`;
  a future `formatVersion` is `UNSUPPORTED_VERSION` ("update
  VersoPad") so the UI doesn't loop on passphrase prompts.
- Validation mirrors bridge caps (title/body/metadata sizes, docType
  set, duplicate-id rejection, ≤10,000 documents) on both encrypt and
  decrypt, so a bundle can never carry a document the store refuses.

### API

```ts
encryptBundle(library, passphrase, {deviceId?, createdAt?}) : Promise<string>  // bundle text
decryptBundle(text, passphrase) : Promise<DecryptedBundle>  // {documents, savedWords?, overrides?, formatVersion, createdAt, deviceId?}
inspectBundle(text) : {formatVersion, createdAt, iterations}  // UNAUTHENTICATED header, for UI before passphrase prompt
isBundleText(text) : boolean
backupFilename(date?, deviceLabel?) : string  // "versopad-backup-2026-12-28-1535-note10.versopad-backup"
BUNDLE_EXTENSION = ".versopad-backup"; BUNDLE_MIME_TYPE = "application/vnd.versopad.backup+json"
hashDocument(doc) : Promise<string>  // SHA-256 over canonical JSON of identity fields
planImport(incoming, local) : Promise<ImportPlan>
```

### Import planning — never silently overwrite

`decryptBundle` only returns the library (original ids kept).
`planImport(incoming, local)` classifies each incoming document by
id + `updatedAt` + SHA-256 content hash:

| class | meaning | recommendedAction | user choice? |
|---|---|---|---|
| `new` | id unknown locally | `create` | no |
| `unchanged` | identical hash | `none` | no |
| `changed` | differs, incoming strictly newer | `replace` | no (still show summary) |
| `conflict` | differs, incoming older or same-age | `keep-local` | **yes** |

Plus `localOnlyIds` (never auto-delete), `newSavedWords`,
`newOverrides`, and `overrideConflicts` (same word, different
phonemes — user picks). Honest limit: without a common ancestor this
cannot prove only one side changed; `updatedAt` is the conservative
approximation and `conflict` is exactly what it cannot settle. Clock
skew between devices can push a genuinely-newer edit into `conflict`
— safe direction (keeps both, asks).

Versioned filenames matter: Syncthing/folder sync propagates deletes
and overwrites, so the UI should encourage keeping several dated
bundles, not one file. Note the bridge `pickTextFile` cap is 10 MB —
a very large library bundle may exceed it on import; coordinator may
need a larger pick limit for `.versopad-backup` (bundle cap here is
128 MB of text).

## 2. WebDAV adapter (`src/sync/webdav.ts`)

Works with Nextcloud / OpenCloud / ownCloud / any WebDAV host. Original
client code only — no server code embedded, so AGPL server licenses
never enter the APK.

- **Server never sees plaintext**: the upload API takes
  `{library, passphrase, state}` and encrypts before the PUT; there is
  no method that uploads a raw document. Downloads decrypt locally.
  The server learns ciphertext size, timing, header `createdAt`.
- **Credentials via injected `CredentialStore`** (interface +
  `InMemoryCredentialStore` for tests/session; redacted `toJSON`).
  Production impl is coordinator/later-lane: Android Keystore-backed
  storage through the native bridge — never localStorage/documents/
  sync state. Credentials are sent only as HTTP Basic auth.
- **HTTPS enforced**: plain HTTP refused (`INSECURE_URL`) except
  localhost/127.0.0.1/::1 (tests, local dev), because Basic passwords
  over HTTP are readable on the path even though the bundle is
  encrypted. URLs with embedded credentials/query/fragment are
  rejected so passwords can't leak into logs/state via the URL.
- **Ops**: PROPFIND Depth:0 (`probe`: exists/ETag/Last-Modified/size),
  PROPFIND Depth:1 (`listCollection`), MKCOL parent collections as
  needed (405/301 already-exists tolerated), PUT with
  `If-Match`/`If-None-Match: *` guards, GET. Default remote path
  `VersoPad/versopad-library.versopad-backup` under the user's base
  URL (e.g. Nextcloud `…/remote.php/dav/files/<user>/`).
- **Conflict = keep both**: upload PROPFINDs first. If the remote
  bundle exists and its ETag differs from `state.remoteEtag` — or
  there is no recorded ETag (someone else's bundle already there) —
  upload stops, downloads the remote bundle untouched, and returns
  `{status:"conflict", remoteBundleText, remoteEtag, reason}` with
  state unchanged. A 412 race between probe and PUT takes the same
  path. Only explicit `overwriteRemote: true` (after the user has
  seen the conflict and chosen local) PUTs anyway, still
  `If-Match`-guarded.
- **Sync state is pure data**: `SyncState {version:1, deviceId,
  lastSyncAt, remoteEtag, remoteLastModified}` +
  `createSyncState()` / `parseSyncState()`; coordinator persists it
  wherever it likes. This module stores nothing.
- Errors are typed (`WebDavSyncError` codes: `INVALID_INPUT`,
  `INSECURE_URL`, `NO_CREDENTIALS`, `AUTH_FAILED`, `NOT_FOUND`,
  `CONFLICT`, `HTTP_ERROR` + status, `NETWORK_ERROR`) with
  user-readable messages; transport errors are deliberately generic
  so they can't embed the URL.

### API

```ts
const client = new WebDavSyncClient({ config: {baseUrl, remotePath?}, credentialStore, fetch? });
await client.probe() : Promise<RemoteFileInfo>
await client.listCollection(pathSegments?) : Promise<RemoteEntry[]>
await client.uploadBundle({library, passphrase, state, overwriteRemote?, now?})
  : Promise<{status:"uploaded", state, etag, bundleText}
           | {status:"conflict", state, remoteBundleText, remoteEtag, remoteLastModified, reason}>
await client.downloadBundle({passphrase, state, now?})
  : Promise<{bundle, bundleText, etag, lastModified, state}>  // merge via planImport, then persist state
await client.downloadRawBundle() : Promise<{bundleText, etag, lastModified}>
```

`fetch` is injectable (`FetchLike`) for tests and a future native
transport. **Honest limit — CORS**: `fetch()` in the Capacitor
WebView is subject to CORS and many WebDAV servers send no CORS
headers for arbitrary origins, so on a real device this may need a
native HTTP bridge method (Kotlin `HttpURLConnection`) behind the
same `FetchLike` shape. Untested against a real Nextcloud/OpenCloud
server tonight — mock-server tested only; first real-server test is
a coordinator/device step. ETag support varies by server; without
ETags, an existing remote file with no recorded state is treated as
a conflict (safe) rather than overwritten.

## 3. Security properties / limits (honest)

- Strength = bundle passphrase strength. PBKDF2-SHA256/210k slows
  offline guessing (~250 ms/attempt in Node) but a short/common
  passphrase can be brute-forced from a copied bundle — the UI should
  reuse S5 `assessPassphrase()` and say there is no recovery.
  Argon2id is not in WebCrypto; a WASM KDF would need its own review.
- A bundle passphrase is separate from per-document private
  passphrases; private docs inside still need their own passphrase
  after import (double encryption is intentional).
- Metadata visible to a server/folder holder: bundle existence, size,
  `createdAt`, sync timing, deviceId is *inside* the ciphertext.
- No forward secrecy / no revocation: anyone who ever had the bundle
  + passphrase can read that snapshot forever. Changing the bundle
  passphrase only protects future bundles.
- Whole-library bundles, not per-document sync: two devices editing
  different documents still conflict at bundle level (keep-both +
  `planImport` merge resolves it, but it is a manual step). Per-doc
  encrypted objects are the PocketBase/future step below.
- Passphrase/plaintext are JS strings in memory during
  encrypt/decrypt; they cannot be reliably wiped.

## 4. Coordinator wiring notes (not done here, by ownership)

1. **UI entry points** (Library/settings): "Export encrypted backup"
   (passphrase + confirm + `assessPassphrase` → `encryptBundle` →
   `shareText`/`shareFile` with `backupFilename()` +
   `BUNDLE_MIME_TYPE`); "Import encrypted backup" (`pickTextFile` →
   `inspectBundle` header line → passphrase → `decryptBundle` →
   `planImport` summary screen: counts, conflicts listed with
   keep-mine / use-backup / keep-both-as-copy; apply via existing
   create/save paths; private docs import as stored ciphertext under
   their original id, or via S5 `importPrivate` if re-id'd).
   Gathering the library = `listDocuments` + `loadDocument` each +
   `listSavedWords` + `listOverrides`. Never pass session-unlocked
   private plaintext (the bundle module refuses it, but don't rely on
   the refusal as the UX).
2. **WebDAV settings UI**: server URL + username/password fields,
   "Test connection" = `probe()`, Upload/Download buttons, conflict
   dialog showing both `createdAt`s with keep-both default (save
   `remoteBundleText` via share/file or import-merge it), last-sync
   line from `SyncState`. Recommend Nextcloud app passwords in help
   text. Persist `SyncState` + baseUrl/remotePath (not credentials)
   in app settings storage.
3. **Keystore credential store**: implement `CredentialStore` over a
   new native bridge method (Android Keystore AES-GCM wrapped secret
   in app-private storage, like the journal crypto parameters).
   Until then `InMemoryCredentialStore` means re-entering the
   password each session — acceptable for a first wired version,
   say so in the UI.
4. **INTERNET permission**: add `android.permission.INTERNET` **only
   when WebDAV ships wired and working on device** (incl. the CORS /
   native-transport question above). Bundle export/import via share
   sheet/folder/Syncthing needs no permission and can ship first,
   keeping the current no-INTERNET privacy story intact until then.
   Play Data-safety / privacy copy must then say: optional sync to a
   user-chosen server, end-to-end encrypted, no VersoPad account.
5. **pickTextFile 10 MB cap** may block large-library bundle import;
   consider a dedicated larger cap for `.versopad-backup`.

## 5. PocketBase server design (for coordinator; not created here)

If real multi-device sync with accounts is wanted later, per
RESEARCH-CLOUD.md the candidate is **PocketBase (MIT, single binary:
SQLite + auth + file storage + realtime + admin UI)** — self-hostable
by anyone on a tiny VPS/home machine, free hosted tier only if a
sustainable free host exists. Design sketch, keeping the same
client-side-encryption rule (server stores ciphertext only):

- `server/` package (coordinator-owned): pinned PocketBase release
  binary fetched at deploy time (not committed), `pb_migrations/`
  schema, `docker-compose.yml` + plain-binary runbook, LICENSES note
  (MIT), backup/restore notes for `pb_data/`.
- Collections:
  - `users` (PocketBase auth; email+password or OAuth) — account is
    for the *hosted* instance only; self-hosters are their own admin.
  - `bundles`: `user` (relation), `deviceId`, `createdAt`,
    `formatVersion`, `ciphertext` (file field, the exact
    `.versopad-backup` text), `etag`/version counter. API rules:
    owner-only read/write. This is WebDAV-equivalent sync with
    accounts; client reuses `encryptBundle`/`planImport` unchanged,
    only the transport adapter is new (`src/sync/pocketbase.ts`
    implementing the same upload/download/conflict contract).
  - Later, per-document sync: `documents_enc`: `user`, `docId`,
    `updatedAt`, `contentHash`, `ciphertext` (per-doc envelope,
    same PBKDF2/AES-GCM scheme with docId AAD) + tombstones for
    deletes. That removes whole-bundle conflicts; it needs a
    key-management decision first (per-device keys vs one library
    passphrase) and its own security review — do not rush it.
- Server never receives passphrases or plaintext; TLS via reverse
  proxy (Caddy) in the compose file; rate-limit auth; the hosted
  instance (if any) is a mirror, never the only home for writing —
  local library + bundle export always work without it.

## Tests

`npx vitest run tests/sync.test.ts` — **11/11 passing**:
bundle round-trip (docType/metadata/saved words/overrides, private
doc as stored, no-plaintext-leak scan of serialized text), fresh
salt/IV per encrypt, wrong passphrase / trailing-space / ciphertext
flip / header edit / iteration downgrade / weaker-hash claim /
truncation all = single `DECRYPT_FAILED`, non-bundle + future-version
codes, unlocked-private-plaintext refusal with ids, duplicate-id and
empty-passphrase refusal, filename helper, `planImport` full
classification matrix + saved-words/override planning + hash
stability; WebDAV HTTP-refusal/localhost/URL-credential rules,
upload→download round-trip against the mock server with
server-never-sees-plaintext assertions over everything stored/received,
MKCOL parent creation, ETag state tracking, re-upload without false
conflict, conflict keep-both (stale device and stale-ETag device,
remote byte-identical, remote bundle decryptable), explicit
overwrite after conflict, auth failure / no credentials / missing
remote bundle clean errors.

`npx tsc --noEmit`: no errors in S9 files. (In-flight errors in other
lanes at time of writing: `src/export/index.ts`,
`tests/export*.test.ts` — SectionKind/docType contract widening, not S9.)
