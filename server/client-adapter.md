# PocketBase client adapter — contract note

Status: **shipped** as `src/sync/providers/pocketbase.ts` (lane E1)
and verified against a real PocketBase 0.40.6 with this schema
(lane G7, `docs/lanes/G7-cloud-verify.md`). This note is the
contract the adapter implements. It mirrors the WebDAV adapter
(`src/sync/webdav.ts`, S9) and the provider shape in
`src/sync/providers/types.ts` — same upload/download/conflict
contract, different transport.

## Non-negotiables (inherited, not renegotiated here)

1. **Ciphertext only.** The adapter's upload API takes
   `{library, passphrase, state}` and encrypts via
   `encryptBundle()` before any network call, exactly like WebDAV.
   There is no method that uploads a raw document. The bundle
   passphrase is never sent to the server; the account password and
   the bundle passphrase are different secrets and the UI must say so.
2. **Keep-both conflicts.** Upload probes first. If the server bundle
   exists and its `contentHash`/`version` differs from recorded sync
   state — or there is no recorded state but a bundle already exists
   (another device got there first) — upload stops, downloads the
   remote bundle untouched, and returns a conflict result with state
   unchanged. Only explicit user choice (`overwriteRemote: true`
   after seeing the conflict) uploads anyway.
3. **HTTPS enforced** (localhost excepted for dev), URLs with
   embedded credentials/query/fragment rejected, transport errors
   generic so they cannot embed the URL — same rules as WebDAV.
4. **Credentials via the injected `CredentialStore`** (Keystore-backed
   in production, coordinator work). The PocketBase auth token is a
   credential: same storage, never localStorage/documents/sync state,
   redacted `toJSON`.
5. **Local-first.** No account wall: the adapter is configured only
   when the user enters their server URL. Local library + bundle
   export keep working with the server down, deleted, or never
   configured.

## Interface sketch

```ts
// src/sync/pocketbase.ts (future; types align with providers/types.ts)
interface PocketBaseSyncConfig {
  baseUrl: string; // https://sync.example.com (user's own server)
}

class PocketBaseSyncClient {
  constructor(options: {
    config: PocketBaseSyncConfig;
    credentialStore: CredentialStore; // account email/password or token
    fetch?: FetchLike;                // injectable, as in webdav.ts
  });

  /** Authenticate (auth-with-password); token held via CredentialStore. */
  login(): Promise<void>;
  logout(): Promise<void>; // clears stored token; local data untouched

  /** Exists? + version/contentHash/bundleCreatedAt/formatVersion. */
  probe(): Promise<RemoteFileInfo>;

  uploadBundle(input: {
    library: BundleLibrary;
    passphrase: string;             // bundle passphrase, device-only
    state: SyncState;               // remoteEtag := contentHash
    overwriteRemote?: boolean;      // only after user saw the conflict
    now?: number;
  }): Promise<
    | { status: "uploaded"; state: SyncState; etag: string; bundleText: string }
    | { status: "conflict"; state: SyncState; remoteBundleText: string;
        remoteEtag: string; remoteLastModified: string | null; reason: string }
  >;

  downloadBundle(input: { passphrase: string; state: SyncState; now?: number })
    : Promise<{ bundle: DecryptedBundle; bundleText: string;
                etag: string; lastModified: string | null; state: SyncState }>;

  downloadRawBundle()
    : Promise<{ bundleText: string; etag: string; lastModified: string | null }>;
}
```

`SyncState.remoteEtag` carries the server `contentHash`, so state
persistence and `planImport()` merge are reused unchanged. Errors
reuse the WebDAV typed-error vocabulary (`AUTH_FAILED`, `NOT_FOUND`,
`CONFLICT`, `INSECURE_URL`, `NETWORK_ERROR`, …) so the settings UI
handles every provider the same way.

## Mapping to the REST API (schema.md collections)

- Login: `POST /api/collections/users/auth-with-password`
  `{identity, password}` → token; send as `Authorization` header.
  Token refresh/expiry: re-login on 401 once, then surface
  `AUTH_FAILED` — never loop.
- Probe: `GET /api/collections/bundles/records?perPage=1`
  (owner-only rule means the list is empty or the one bundle).
- Create (first upload): multipart `POST /api/collections/bundles/records`
  with `user`, `deviceId`, `formatVersion`, `bundleCreatedAt`,
  `contentHash`, `version=1`, and the `ciphertext` file
  (`backupFilename()`, `BUNDLE_MIME_TYPE`).
- Update: multipart `PATCH /api/collections/bundles/records/:id`
  with `version = probedVersion + 1` and the new file/hash. The
  probe-then-patch race (another device uploads in between) is the
  one place this transport is weaker than WebDAV's `If-Match`: guard
  by re-probing immediately before PATCH and, if `version` moved,
  taking the conflict path instead. A server-side hook enforcing
  `version = old + 1` would close the race properly — operator-side
  `pb_hooks` are a future hardening step, to be reviewed with the
  pinned PocketBase version, not assumed here.
- Download: the `ciphertext` file field is **protected**, so the
  auth header alone gets 404 (verified on 0.40.6). The client first
  `POST /api/files/token` (authenticated; token is short-lived and
  scoped to the account), then
  `GET /api/files/bundles/:id/:ciphertextFilename?token=<fileToken>`.
  Another account's file token still 404s. Deployments created
  before the protected schema fall back to the plain authenticated
  GET if the token endpoint is unavailable.
- Delete account/bundle: user-initiated only, from settings, with
  confirmation. Sync itself never deletes.

## Known limits to state in the UI when this ships

- Whole-library bundles: two devices editing different documents
  still conflict at bundle level (keep-both + `planImport` merge).
  Per-document sync is the `documents_enc` future design in
  `schema.md`, gated on key management + security review.
- CORS: `fetch()` in the Capacitor WebView is CORS-bound. PocketBase
  allows configuring allowed origins; a self-hoster can allow the
  app origin, or the adapter uses the same native-HTTP transport
  question already open for WebDAV. Decide with a real device test
  against a real PocketBase instance — mock tests alone do not prove
  this transport.
- Realtime subscriptions are available in PocketBase but deliberately
  unused in v1: manual upload/download with explicit conflicts beats
  surprise overwrites for a writing app. Revisit only with a
  conflict UX that is at least as safe.
- INTERNET permission: add only when this (or WebDAV) actually ships
  wired and device-tested, with Play data-safety copy updated to
  "optional sync to a user-chosen server, end-to-end encrypted, no
  VersoPad account" (S9 §4).
