# E1 — PocketBase client + lazy panels (phase 4, 2026-12-28)

PocketBase adapter for the user's own self-hosted server
(`server/README.md` / `schema.md` / `client-adapter.md` contract),
wired into the SyncPanel provider row, plus React.lazy code-splitting
of the heavy canvas tool panels. Local-first, optional, nothing
paid, **no embedded keys/endpoints/accounts**, encrypted bundles
only. No commit/push (Jane approves).

Files owned and delivered:

- `src/sync/providers/pocketbase.ts` (new) — adapter
- `src/sync/providers/index.ts` — barrel export (+1 line)
- `src/components/SyncPanel.tsx` — PocketBase card + wiring
- `src/screens/CanvasScreen.tsx` — lazy panels
- `tests/sync-providers.test.ts` — 9 new PocketBase tests (26 total)
- `docs/lanes/E1-pocketbase.md` — this report

Not touched: other provider modules, bridge, android, vite config,
libraryWiring, LibraryScreen (concurrent lanes' files left alone).

## 1. PocketBase adapter

Implements `CloudSyncProvider` (same upload/download/conflict
contract as Drive/Dropbox/Firebase, safety rules reused from
`shared.ts`). Config is injected: `{baseUrl, collection?}`
(collection defaults to `bundles`). No URL or token store injected =
first-class UNCONFIGURED: `status()` returns the exact self-host
steps (download + checksum, superuser create, localhost bind +
HTTPS proxy, import `pb_schema.json` / create from `schema.md` and
verify owner-only rules + unique `user` index, create account +
lock registration, enter URL + sign in) and every operation throws
`SETUP_NEEDED`. A present-but-invalid URL is a hard `INVALID_INPUT`:
HTTPS required (http only for localhost), embedded
credentials/query/fragment rejected, path prefixes allowed for
reverse-proxy mounts.

- **Auth**: `signIn(email, password)` →
  `POST /api/collections/users/auth-with-password {identity,
  password}`. The password is sent once to the user's server and
  never stored; the session `{token, userId, email, expiresAt}`
  (expiry from the JWT `exp` claim) lives only in the injected
  `PocketBaseTokenStore`. `connect()` is external-token style
  (verifies a stored session; signed-out is `NOT_CONNECTED`, never
  fake-connected); `completeConnect` explains there is no code flow.
  `disconnect()` clears the stored session (PocketBase JWTs are
  stateless; no revocation endpoint). UI copy states the account
  password and bundle passphrase are different secrets.
- **Token expiry**: expired/401 → exactly one
  `POST /api/collections/users/auth-refresh` + one retry; rejected
  refresh clears the session and surfaces clean `AUTH_FAILED`
  (sign in again). Never loops.
- **Probe**: `GET /api/collections/<collection>/records?perPage=1`
  (owner-only rules ⇒ empty or the one bundle). Version token is
  `"<version>:<contentHash>"`; `fileId` is the record id,
  `modifiedAt` the record `updated`. A 404 (collection not created)
  errors with the schema-import step, not a fake "no backup".
- **Upload**: probe → keep-both conflict check (`shared.ts`
  `isConflict`/`conflictResult`, state unchanged, remote downloaded
  untouched) → encrypt/validate via `prepareUploadText` (plaintext
  `bundleText` refused before any write) → re-probe immediately
  before writing (version moved ⇒ race conflict, per
  client-adapter.md) → multipart create
  (`POST .../records`, `version=1`, fields `user`, `deviceId`,
  `formatVersion`, `bundleCreatedAt`, `contentHash` = hex SHA-256
  of the ciphertext, `ciphertext` file part with
  `backupFilename()` + bundle MIME type) or PATCH update
  (`version = probed + 1`). Unique-index create race (another
  device created first) also takes the conflict path, or PATCHes
  when overwrite was already the user's explicit choice. The
  multipart body is assembled as text (bundle envelope is JSON
  text; random boundary verified absent from the payload) so it
  fits the text-only `FetchLike`/native transport. There is no
  field anywhere that could hold plaintext or a passphrase.
- **Download**: `GET /api/files/<collection>/:id/:ciphertextFilename`
  with the auth header; size-capped; decrypt + `planImport` merge
  via the shared `finishDownload`. Empty remote is clean
  `NOT_FOUND`. Sync itself never deletes.

**Coordinator seam (ownership)**: `CloudProviderId` in
`providers/types.ts` and `ProviderId`/config/state persistence in
`libraryWiring.ts` are coordinator-owned this lane, so the runtime
id `"pocketbase"` flows through one documented cast in
`pocketbase.ts` (and one in SyncPanel's state factory). Runtime
values are exact everywhere (errors, sync state, status). When the
union gains `"pocketbase"`, delete the casts and optionally move
config/state persistence into libraryWiring.

## 2. SyncPanel PocketBase card

Same row/flow as the other providers, sharing the backup-passphrase
field and the keep-both conflict dialog (review remote / save copy /
cancel / checkbox-gated replace):

- Card shows status (Setup needed + exact steps / Configured — not
  connected / Connected as <email>), probe line, and
  Disconnect / Check remote / Download & review / Upload encrypted
  backup when connected; disabled "Connect (setup needed)" when
  unconfigured — never fake-connect.
- Config fields: server URL + optional collection, saved on-device
  only (`versopad.sync.pocketbase-config.v1`); the URL is validated
  through the adapter constructor before persisting (insecure/
  invalid is shown, not saved). **Changing the server clears the
  stored session and sync state**, so a token/version token from one
  server is never sent to or matched against another.
- Sign-in form (email/password) when configured; session token in
  the Keystore secure store under `pocketbase.session` (damage reads
  as signed-out), password field cleared after sign-in, never
  persisted. Sync state (version token only) persists under
  `versopad.sync.pocketbase-state.v1`, only after upload / clean
  import apply, exactly like the other providers; device-id mismatch
  resets recorded state so a foreign bundle conflicts.

## 3. Lazy canvas panels

`React.lazy` + `Suspense` (muted "Loading …" `role="status"`
fallback, no behavior change) for PerformanceStrip, BoardView +
GoalEditor (shared chunk), EntityPanel, HistoryPanel, and
ScreenplayView in `CanvasScreen.tsx`. SyncPanel is not on this
screen: it is statically imported by LibraryScreen (not this lane's
file), while its provider adapters were already behind a dynamic
`import("../sync/providers")` — verified in the build output
(providers chunk is not preloaded by `dist/index.html`).

Measured `npx vite build` before → after (this lane's changes):

| chunk | before | after |
|---|---|---|
| entry `index-*.js` | **378.35 kB** (gzip 110.45) | **312.64 kB** (gzip 91.85) |
| PerformanceStrip (lazy) | in entry | 43.45 kB (gzip 13.38) |
| EntityPanel (lazy) | in entry | 13.46 kB (gzip 4.08) |
| BoardView+GoalEditor (lazy) | in entry | 9.01 kB (gzip 3.45) |
| HistoryPanel (lazy) | in entry | 8.29 kB (gzip 2.81) |
| providers (dynamic, +PocketBase) | 24.64 kB | 36.41 kB (gzip 10.15) |
| feature-screenplay | 20.62 kB | 20.70 kB |

Entry −65.71 kB (−17.4%), gzip −18.60 kB. The four lazy panel
chunks are absent from `dist/index.html` modulepreloads — they load
on first tab open. Honest limits: vendor/feature chunks are still
modulepreloaded at startup (D2 manualChunks), and ScreenplayView
stays inside `feature-screenplay` because vite.config groups all of
`src/screenplay/` there and the entry imports fountain helpers from
it — its lazy wrapper resolves from the already-loaded chunk until
the grouping changes (coordinator-owned config). Total bytes grow
slightly (adapter + lazy wrappers); in the APK all chunks are local
files, so the win is deferred parse of panels until opened.

## Verification (exact results)

- `npx vitest run tests/sync-providers.test.ts` — **26/26 passing**
  (9 new PocketBase: unconfigured steps + `SETUP_NEEDED` on every
  operation; HTTPS/localhost/credential/query rejection; auth stores
  session only, wrong password `AUTH_FAILED`, disconnect clears;
  ciphertext-only upsert with field assertions + no-plaintext /
  no-passphrase scan of every request, download round-trip,
  version-bump re-upload; keep-both conflict incl. never-synced
  device, explicit overwrite to version+1; probe→write race guard;
  plaintext refused before any write, pre-encrypted accepted;
  expired-token refresh-once + rejected-refresh clean `AUTH_FAILED`
  with session cleared; error provider id is `"pocketbase"`).
- `npx vitest run` (full) — **648/648 passing, 18 files**.
- `npx tsc --noEmit` — **clean** (whole project).
- `npx vite build` — succeeds, sizes above, no warnings.

## Limits / unverified (honest)

- **No real PocketBase server was tested.** All transport behavior
  is mock-fetch against the documented REST shape. Unverified
  against a live instance: auth/refresh response shapes, raw-token
  `Authorization` header acceptance on the pinned PocketBase
  version, multipart number/date field parsing, file-download auth
  (protected file fields may require a file token per PocketBase
  version — `schema.md` already flags verifying this with a second
  account), and owner-only rule behavior. Needs Jane's (or a test)
  self-hosted instance + Note10+ run before claiming it works.
- CORS/native transport: production wiring passes the native HTTP
  bridge (`bridgeFetchLike`), so WebView CORS should not apply;
  browser-dev fallback would be CORS-bound (client-adapter.md).
- Whole-library bundles still conflict at bundle level across
  devices (keep-both + merge); per-document sync remains the
  `documents_enc` future design. Probe-then-PATCH race is guarded
  by re-probe, not atomic; a server-side `version = old + 1` hook
  is operator hardening for later.
- Native transport caps (bridge request/response sizes) bound very
  large libraries below the 128 MiB bundle cap; unchanged from the
  other providers.
- Lazy panels: fallback flash on first tab open is possible on
  device (local file load + parse); not device-measured. SyncPanel
  itself remains in the entry via LibraryScreen — lazy-loading it
  is a one-line LibraryScreen change for the coordinator.
- INTERNET permission / Play data-safety copy: unchanged this lane;
  follows the S9 §4 note when sync ships device-tested.
