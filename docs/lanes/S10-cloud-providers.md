# S10 Cloud provider adapters (Google Drive / Dropbox / Firebase) — lane report

Jane explicitly requested these optional proprietary-service adapters
on 2026-12-28, below the S9 encrypted bundles + WebDAV in priority.
Sync stays **optional and local-first**: no account wall, nothing
leaves the device unless the user configured a provider, signed in
with their own account, and asked for an upload. **No SDK is embedded,
no API key / client ID / secret / bucket is embedded, no INTERNET
permission was added, no screens/bridge/contract/android/manifest/
LICENSES files were touched** — wiring is coordinator work (notes
below). No new dependencies, no external assets, original client code
over the providers' public REST APIs.

Files owned and delivered:

- `src/sync/providers/types.ts` — common `CloudSyncProvider` contract,
  `ProviderSyncState`, typed `CloudSyncError`
- `src/sync/providers/oauth.ts` — authorization-code + PKCE (S256),
  token store interface + in-memory impl, refresh-on-expiry/401
- `src/sync/providers/shared.ts` — encrypted-only upload preparation,
  keep-both conflict decision, download decryption (shared so no
  adapter can grow a plaintext or silent-overwrite path)
- `src/sync/providers/google-drive.ts` — Drive REST v3, appDataFolder
- `src/sync/providers/dropbox.ts` — Dropbox API v2, app folder
- `src/sync/providers/firebase.ts` — Firebase Storage REST + injected
  ID-token provider (no SDK, no google-services.json)
- `src/sync/providers/index.ts` — barrel (coordinator re-exports from
  `src/sync/index.ts`; S9 barrel untouched here)
- `tests/sync-providers.test.ts` — 17 tests, all passing (fake
  `FetchLike` per provider; no network, no real accounts)
- `docs/lanes/S10-cloud-providers.md` — this report

## 1. Common contract (`providers/types.ts`)

```ts
interface CloudSyncProvider {
  id: "google-drive" | "dropbox" | "firebase";
  displayName: string;
  status(): Promise<
    | { configured: false; connected: false; setupNeeded: string }
    | { configured: true; connected: boolean }>;
  connect(): Promise<ConnectStart>;          // oauth URL+verifier+state,
                                             // or {kind:"external-token"} (Firebase)
  completeConnect({code, codeVerifier, state?, expectedState?}): Promise<void>;
  disconnect(): Promise<void>;               // revoke best-effort, always clear tokens
  probe(): Promise<ProviderRemoteInfo>;      // exists/versionToken/fileId/modifiedAt/size
  uploadBundle(input): Promise<ProviderUploadResult>;   // uploaded | conflict
  downloadBundle({passphrase, state, now?}): Promise<ProviderDownloadResult>;
  downloadRawBundle(): Promise<{bundleText, versionToken, fileId}>;
}
```

Binding rules, mirroring S9:

- **Encrypted bundles only.** `uploadBundle` accepts either
  `{library, passphrase, state}` (encrypted via S9 `encryptBundle`
  before any request is built) or `{bundleText, state}` that must
  already parse as a S9 envelope (`isBundleText`); anything else —
  including a plaintext library JSON — is refused `INVALID_INPUT`
  before any network call. There is no raw-document upload path.
  Downloads decrypt locally and return the library for S9
  `planImport()`; adapters never write local storage.
- **Unconfigured is first-class.** Adapters are constructible with no
  config. `status()` then returns `{configured:false, setupNeeded}`
  with the exact human steps (also exported as
  `GOOGLE_DRIVE_SETUP_NEEDED` / `DROPBOX_SETUP_NEEDED` /
  `FIREBASE_SETUP_NEEDED`), and **every** operation (connect,
  completeConnect, disconnect, probe, upload, download, raw download)
  throws `CloudSyncError` code `SETUP_NEEDED`. Never fake-connect,
  never pretend success. Configured-but-signed-out is `NOT_CONNECTED`.
- **Keep-both conflicts**, same semantics as WebDAV: upload probes
  first; if the remote bundle exists and its version token differs
  from `state.remoteVersionToken` (or none was recorded), upload
  stops, downloads the remote bundle untouched, and returns
  `{status:"conflict", remoteBundleText, remoteVersionToken, reason}`
  with state unchanged. Only explicit `overwriteRemote:true` (after
  the user saw the conflict and chose local) uploads anyway.
- **State is pure data**: `ProviderSyncState {version:1, providerId,
  deviceId, lastSyncAt, remoteVersionToken, remoteFileId}` +
  `createProviderSyncState()` / `parseProviderSyncState()`.
  Coordinator persists it per provider; adapters store nothing except
  through the injected token store.
- Errors are typed (`CloudSyncError` codes: `SETUP_NEEDED`,
  `NOT_CONNECTED`, `AUTH_FAILED`, `NOT_FOUND`, `INVALID_INPUT`,
  `HTTP_ERROR` + status, `NETWORK_ERROR`) with user-readable messages;
  transport errors are deliberately generic so they can't embed URLs
  or tokens. `fetch` is injectable (`FetchLike`, reused from S9
  webdav) for tests and a future native HTTP bridge.

### OAuth + PKCE (`providers/oauth.ts`)

Authorization-code flow with PKCE S256 (RFC 7636), CSRF `state`
checked in `completeConnect` when the coordinator passes
`expectedState`, offline-access params per provider so refresh tokens
are issued. Config is injected `{clientId, redirectUri,
clientSecret?}` — `clientSecret` only if Jane's registered client
type requires one at the token endpoint (e.g. Google Desktop/Web
client); it is supplied via config, never embedded, and a secret
shipped in an APK is not secret, so prefer a client type needing
none. Plain-http redirect URIs are refused except localhost.
Tokens live in an injected `OAuthTokenStore` (interface +
`InMemoryOAuthTokenStore`, redacted `toJSON`, mirroring S9
`CredentialStore`); production impl is coordinator Keystore work.
Refresh: proactive when stored expiry passes (60 s margin), reactive
once on HTTP 401, then exactly one retry. A rejected refresh token
clears the store and surfaces `NOT_CONNECTED` so `status()` stops
claiming connected. `disconnect()` revokes best-effort (Google
`/revoke`, Dropbox `/auth/token/revoke`) and always clears locally.

## 2. Google Drive (`providers/google-drive.ts`)

- Scope: **only** `https://www.googleapis.com/auth/drive.appdata`;
  bundle `versopad-library.versopad-backup` lives in the hidden
  **appDataFolder** space. VersoPad cannot see any other Drive file;
  the user can't accidentally edit the bundle in the Drive UI.
  (Trade-off to tell Jane: appDataFolder files are invisible in
  Drive and deleted if the app's Drive access is removed — bundle
  export/WebDAV remain the visible-copy paths.)
- REST v3: `files.list?spaces=appDataFolder&q=name=…` (probe),
  multipart upload create/update (≤4.5 MB), **resumable upload**
  session + single PUT above that (Drive multipart caps at 5 MB),
  `files.get?alt=media` download.
- Conflict token: `"<version>:<md5Checksum>"`. Honest limit: Drive
  REST has no If-Match conditional media update, so detection is
  probe-then-upload; a change inside that small window is caught as
  a token mismatch next sync, not atomically. Duplicate bundle files
  (two devices creating before either probed) resolve to the first
  listed; the token check still prevents silent overwrite.
- Auth endpoints: `accounts.google.com/o/oauth2/v2/auth`
  (`access_type=offline&prompt=consent` so a refresh token is issued
  on first connect), `oauth2.googleapis.com/token` + `/revoke`.

## 3. Dropbox (`providers/dropbox.ts`)

- App must be registered **App folder** type; paths are relative to
  `/Apps/<app name>/`, default `/versopad-library.versopad-backup`.
  Scopes only `files.metadata.read files.content.read
  files.content.write`.
- API v2: `files/get_metadata` (probe; 409 `path/not_found` →
  `exists:false`), content `files/upload` + `files/download`
  (metadata from `Dropbox-API-Result` header).
- Conflict token: `rev` (fallback `content_hash`). Dropbox supports a
  real optimistic-concurrency guard and the adapter uses it: write
  mode `add` when absent, `{".tag":"update", update:<rev>}` when
  present-and-unchanged, `overwrite` only for explicit user-chosen
  overwrite. A 409 race takes the keep-both conflict path.
- Auth: `dropbox.com/oauth2/authorize` with
  `token_access_type=offline` (short-lived access token + refresh),
  `api.dropboxapi.com/oauth2/token`, PKCE public client — no app
  secret used or embedded. `clientId` in config = Dropbox app key.
- Limit: `files/upload` caps at 150 MB; the S9 bundle text cap is
  128 MB of characters, so only an extreme library could approach
  it. Upload sessions are future work if that ever matters.

## 4. Firebase (`providers/firebase.ts`) — clean REST design, shipped

A clean REST design **is** possible without faking, so the full
adapter shipped (not a stub): Firebase Storage REST
(`firebasestorage.googleapis.com/v0`) needs only the bucket name and
a Firebase Auth **ID token** as Bearer credential.

- Config: `{storageBucket?, apiKey?, objectPath?}` + injected
  `idTokenProvider: (forceRefresh?) => Promise<string|null>`.
  Missing bucket **or** missing token provider = unconfigured.
  `apiKey` is part of the config shape because Jane's Firebase
  project config contains one, but the Storage REST calls do not
  send it; it is never embedded. Sign-in itself is **not** done here
  — the auth layer behind `idTokenProvider` is coordinator work.
  `connect()` verifies a token is obtainable and returns
  `{kind:"external-token"}`; signed-out is `NOT_CONNECTED`.
  `disconnect()` is a documented local no-op (adapter holds no
  tokens; Firebase sign-out belongs to the auth layer).
- Ops: object metadata GET (probe), `?alt=media` download,
  `POST …/o?uploadType=media&name=<objectPath>` upload.
- Conflict token: object `generation` (fallback `md5Hash`). Honest
  limit: the Firebase Storage REST upload has no documented
  generation precondition (GCS `ifGenerationMatch` needs a Google
  OAuth token, not a Firebase ID token), so detection is
  probe-then-upload like Drive.
- On 401 the adapter calls `idTokenProvider(true)` once and retries
  once. `status()` calls the provider non-interactively — the
  coordinator's implementation must never pop sign-in UI from it.
- **Security rules are load-bearing.** Default object path
  `versopad/versopad-library.versopad-backup` is shared across every
  user of the project. Coordinator should pass per-user
  `objectPath: "users/<uid>/versopad-library.versopad-backup"` with
  rules like:

  ```
  rules_version = '2';
  service firebase.storage {
    match /b/{bucket}/o {
      match /users/{uid}/{allPaths=**} {
        allow read, write: if request.auth != null && request.auth.uid == uid;
      }
    }
  }
  ```

  The bundle is encrypted either way; rules decide who can
  overwrite/delete it. `google-services.json` is only needed if the
  native Firebase SDK is adopted later — this adapter never reads it.

## 5. Jane's exact setup steps (per provider)

These are the same steps `status().setupNeeded` shows in-app. All
free tiers; nothing paid; values go into VersoPad sync config
(coordinator settings storage), **never into source code / git**.

**Google Drive**
1. console.cloud.google.com → create/pick a project → enable the
   **Google Drive API**.
2. OAuth consent screen: External; while in Testing, add Jane's
   Google account as a test user (no verification needed for own use).
3. Credentials → Create OAuth client ID. Client type + redirect is
   the one integration point to verify on device (see §7): an
   **Android** client (package `com.coldakoda.versopad` + signing
   SHA-1) needs no secret; a **Desktop/Web** client needs the
   `clientSecret` config field and an exact registered redirect URI.
4. Put client ID (+ redirect URI, + secret only if that client type
   requires it) into VersoPad sync config. Only scope requested:
   `drive.appdata`.

**Dropbox**
1. dropbox.com/developers/apps → Create app → Scoped access →
   **App folder** (not Full Dropbox) → name it (folder becomes
   `/Apps/<name>/`).
2. Permissions tab: enable only `files.metadata.read`,
   `files.content.read`, `files.content.write`.
3. Settings tab: add the exact redirect URI VersoPad will use; copy
   the **app key**.
4. Put app key (as `clientId`) + redirect URI into VersoPad config.
   No app secret is used (PKCE).

**Firebase**
1. console.firebase.google.com → create project → add Android app,
   package `com.coldakoda.versopad`.
2. Enable **Authentication** (≥1 sign-in provider) and **Cloud
   Storage**; set the per-user security rules in §4.
3. Copy the storage bucket name (`<project>.appspot.com` or the
   newer `<project>.firebasestorage.app` form) from Project settings.
4. Put bucket into VersoPad config; coordinator wires the signed-in
   user's ID-token provider + per-user objectPath.
   **Verify current free-tier terms first** (§6): Cloud Storage for
   Firebase pricing/plan requirements changed in late 2024 and may
   require the Blaze pay-as-you-go plan (card on file) for the
   default bucket even at $0 usage. Do not promise Jane "free"
   until checked; nothing was signed up for tonight.

## 6. License / terms posture (for coordinator → LICENSES.md)

From knowledge of the public API terms; no live accounts browsed.
**Coordinator must verify each item against current terms before
release** — these are flags, not legal conclusions.

- **No SDK embedded tonight** → no SDK licenses enter the APK. (If
  adopted later: Google API client libraries and Firebase SDKs are
  Apache-2.0, Dropbox SDKs MIT — add to LICENSES then.) Client code
  here is original, written against the public REST APIs.
- **Google Drive API**: use is under the Google APIs Terms of
  Service + Google API Services User Data Policy (incl. Limited Use
  requirements for user data). `drive.appdata` is a narrow,
  non-restricted scope by design (verify current scope
  classification); publishing the consent screen beyond test users
  can trigger Google app verification + a privacy policy URL.
  Drive API quota is per-project and free at this scale; bundle
  bytes count against the **user's** Drive storage. OAuth branding
  rules apply if Google sign-in buttons/logos are shown — use
  provider names nominatively in settings text, ship no logos.
- **Dropbox API**: use is under the Dropbox Developer Terms /
  API terms. Apps start in development status (limited linked
  users; verify the current cap) and need Dropbox production
  approval before general public use. Branding guidelines apply to
  any Dropbox logo/button. Storage counts against the user's
  Dropbox quota.
- **Firebase**: use is under the Firebase Terms of Service / Google
  Cloud terms for the project Jane owns. **Flag:** verify Spark
  (free) plan eligibility for Cloud Storage default buckets — late-
  2024 changes moved new default buckets toward requiring Blaze.
  Auth/Storage quotas and egress pricing are Jane's project costs if
  ever exceeded; the encrypted-bundle design means Firebase never
  holds plaintext, but metadata (size/timing) is visible to Google.
- **All three**: these are proprietary services Jane explicitly
  requested as *optional* adapters. They must never become mandatory,
  never the only copy (local library + bundle export always work),
  and Play Data-safety / privacy copy must disclose optional sync to
  a user-chosen provider, end-to-end encrypted, no VersoPad account.
  Trademark names used nominatively only.

## 7. Security properties / limits (honest)

- Providers store **ciphertext only** (S9 envelope); they learn bundle
  size, timing, header `createdAt`, and that VersoPad synced. Titles,
  counts, content stay inside the ciphertext. Strength = bundle
  passphrase strength (S9 §3 limits apply unchanged).
- Least privilege: Drive appDataFolder-only scope; Dropbox app-folder
  + 3 file scopes; Firebase per-user rules (coordinator/Jane step).
  A leaked access token exposes at most the encrypted bundle in that
  app space until expiry/revocation — never plaintext, never the
  rest of the account. Refresh tokens are the sensitive item:
  Keystore storage is required before shipping wired (below).
- PKCE + state protect the code flow; redirect capture must use the
  system browser/Custom Tab (never an embedded WebView credential
  prompt — Google blocks those, and it would be phishing-shaped).
- **Unverified against real accounts tonight** — mock/fake-transport
  tested only, same as S9 WebDAV. First real-account test per
  provider is a coordinator/device step, including: Google client
  type/redirect/secret behavior, Dropbox redirect-URI registration
  rules for the chosen scheme, Firebase rules + ID-token minting,
  and CORS behavior from the Capacitor WebView (Drive/Dropbox APIs
  generally send CORS headers; Firebase Storage REST CORS depends on
  bucket CORS config — a native HTTP bridge behind `FetchLike` may
  still be the reliable transport, shared with the S9 WebDAV note).
- Whole-library bundles: two devices editing different documents
  still conflict at bundle level (keep-both + `planImport` merge).
  No forward secrecy/revocation for already-downloaded bundles (S9).

## 8. Coordinator wiring notes (not done here, by ownership)

1. **Barrel**: add `export * from "./providers";` to
   `src/sync/index.ts`.
2. **Settings UI states** per provider (Library/settings, beside S9
   WebDAV): unconfigured → show `setupNeeded` text + config fields
   (client ID / redirect URI / bucket) with "values stay on this
   device" copy; configured + not connected → Connect button;
   connected → probe line (remote bundle exists / modified / size),
   Upload / Download buttons, Disconnect, last-sync from
   `ProviderSyncState`. Conflict dialog identical to WebDAV: both
   `createdAt`s (via `inspectBundle` on `remoteBundleText`),
   keep-both default (import-merge or save copy), explicit
   "replace remote" → `overwriteRemote:true`. Passphrase prompt +
   `assessPassphrase` reuse from S5/S9; gather library exactly as S9
   §4.1 (never session-unlocked private plaintext).
3. **OAuth redirect capture**: `connect()` → open
   `authorizationUrl` in system browser/Custom Tab → capture redirect
   (Capacitor `appUrlOpen` deep link / app-link) → verify `state` →
   `completeConnect({code, codeVerifier, state, expectedState})`.
   Keep `codeVerifier`/`state` in memory only, never persisted.
   Decide the redirect URI scheme per provider during device testing
   (https app link vs custom scheme) and register exactly that.
4. **Keystore token store**: implement `OAuthTokenStore` per provider
   over the native bridge (Android Keystore AES-GCM wrapped secret,
   separate key per provider), same lane as S9 `CredentialStore`.
   Until then in-memory means reconnecting each session — say so in
   the UI if shipped that way. Persist config values (client ID,
   redirect URI, bucket, objectPath) and `ProviderSyncState` in app
   settings storage; do not commit Jane's values to git.
5. **Firebase auth layer**: sign-in UI/flow + `idTokenProvider`
   (non-interactive, force-refresh capable) + per-user `objectPath`
   from the signed-in uid; sign-out there, then adapter operations
   become `NOT_CONNECTED`. Verify Spark/Blaze terms (§5/§6) with
   Jane before he creates the project.
6. **INTERNET permission**: same rule as S9 — add
   `android.permission.INTERNET` only when a provider ships wired and
   working on device (incl. CORS/native-transport decision), with
   Play Data-safety/privacy copy updated then. Unconfigured adapters
   make no network calls and need no permission.
7. **LICENSES.md**: add the §6 findings (no SDK tonight; API terms
   flags) — coordinator-owned file, not edited here.

## Tests

`npx vitest run tests/sync-providers.test.ts` — **17/17 passing**:
unconfigured status + `SETUP_NEEDED` on every operation for all three
providers (incl. partial config), configured-but-signed-out
`NOT_CONNECTED`; Drive PKCE URL (scope/S256/offline/state) + forged
state refusal, encrypted upload into appDataFolder with
no-plaintext-marker scan over all captured requests, download
round-trip, re-upload without false conflict (PATCH, no parents),
conflict keep-both (remote byte-identical, decryptable) + explicit
overwrite, plaintext `bundleText` refusal + pre-encrypted acceptance,
>5 MB resumable upload session, refresh-on-401 with refresh-token
preservation, disconnect revoke + token clearing; Dropbox PKCE URL
(offline + exact scopes), `add` then rev-pinned `update` write modes,
conflict + overwrite, refresh-on-401, disconnect clearing, clean
`NOT_FOUND`; Firebase external-token connect, encrypted upload to
per-user object path + no-plaintext scan, download round-trip,
conflict + overwrite + plaintext refusal, force-refresh-on-401 retry,
typed error shape.

`npx tsc --noEmit`: **clean** (whole project at time of writing).
Full suite: `npx vitest run` — first run **581/581 passing, 17
files** (before the resumable-upload test). Two later full runs:
**581/582**, the one failure in `tests/audio.test.ts` ("pins takes
to document+section, lists newest first" — ordering assertion,
other lane's file, not touched or fixed here; it passed in the
first full run, so it looks timing-sensitive). Provider file
itself: 17/17 on every run. No other lanes' files touched.
