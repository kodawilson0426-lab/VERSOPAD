# D1 — OAuth connect wiring (phase 3, 2026-12-28)

Connect flow for the S10 provider adapters over the C1 panel + C2
native bridge: deep-link redirect capture, Keystore token store,
system-browser PKCE sign-in for Google Drive / Dropbox, Firebase
email/password ID-token wiring, encrypted-bundle upload/download with
keep-both conflicts. Local-first, optional, nothing paid, **no
embedded keys/secrets/client IDs**, encrypted bundles only to
providers. No commit/push (Jane approves pushes). The frozen 0.4.0
test APK was not rebuilt; this lands after Jane's test.

Files owned and delivered:

- `android/app/src/main/AndroidManifest.xml` — OAuth intent-filter
- `android/.../MainActivity.java` — forwards redirect intents
- `android/.../VersoPadNativePlugin.kt` + `native/kotlin/` mirror —
  `openExternalUrl`, `getLaunchOAuthUrl`, redirect validation/event
- `src/contract.ts` — the two plugin methods
- `src/native/bridge.ts` — redirect parse/validate, `openExternalUrl`,
  `onOAuthRedirect`, `getLaunchOAuthUrl`, Keystore OAuth token store,
  pending-attempt store, provider-secret store
- `src/screens/libraryWiring.ts` — provider sync-state persistence,
  default redirect URIs, Firebase session/auth-response helpers
- `src/components/SyncPanel.tsx` — connect/disconnect/probe/upload/
  download/conflict UI, Firebase sign-in form, secret config fields
- `tests/wiring-sync.test.ts` — 9 new tests (22 total in file)
- `docs/lanes/D1-oauth.md` — this report

Not touched: `src/sync/providers/*` (consumed as-is), Canvas, editor.

## 1. Deep-link capture

- Manifest: `VIEW`/`DEFAULT`/`BROWSABLE` intent-filter, scheme
  `com.coldakoda.versopad`, host `oauth`, paths exactly `/google` and
  `/dropbox` (the URIs in `docs/REGISTRATION-CLOUD.md`).
- `MainActivity.onCreate`/`onNewIntent` forward the intent data URL to
  `VersoPadNativePlugin.handleOAuthRedirectUrl`, which re-validates
  scheme/host/path strictly (no credentials/port/fragment, ≤8192
  chars, no control chars) and drops anything else silently. Warm
  start (JS listener registered): `notifyListeners("oauthRedirect",
  {url})`. Otherwise the URL is held for `getLaunchOAuthUrl()`
  (cold start / panel not mounted), consumed on read, never replayed.
- Bridge `parseOAuthRedirectUrl` re-validates in TS: exact
  scheme/host/path, single-valued bounded `code`/`state`/`error`
  params, exactly one of code/error. `onOAuthRedirect(cb)` delivers
  only parsed redirects; `getLaunchOAuthUrl()` returns the parsed
  cold-start redirect or null. **The code/verifier are never logged**
  and never appear in error messages (native or TS).

## 2. Token / secret storage (Keystore secure store)

- `createSecureOAuthTokenStore(providerId)` implements the adapters'
  `OAuthTokenStore` over `secureStore*`, keys **`oauth.google-drive`**
  and **`oauth.dropbox`**. Shape-validated on read/write
  (`accessToken`, optional `refreshToken`, `expiresAt`, `scope`,
  `tokenType`, all bounded); **damage → null** (signed out, reconnect
  recovers) instead of throwing into `status()`. `toJSON` redacted.
- Pending PKCE attempt (`oauth.pending`): Android may kill the app
  process while the system browser is in front, which would lose the
  in-memory verifier/state and make the cold-start redirect useless.
  The attempt {providerId, codeVerifier, state, createdAt} therefore
  also lives in the Keystore store, 10-minute TTL, single-use
  (`takePendingOAuthAttempt` reads + clears), cleared on open-failure.
  This is the one deliberate extension beyond S10's "memory only"
  note; Keystore-encrypted, never localStorage, never logged.
- Provider secrets: `save/load/clearProviderSecret` —
  `oauth.<provider>.client-secret`, `firebase.api-key`. Entered in
  password fields, written to the secure store on config save, field
  cleared, only a "saved in Keystore" placeholder shown afterwards.
  Never in localStorage (the C1 config parser still drops
  `clientSecret`/`apiKey`), source, or git.

## 3. SyncPanel connect flow

- Config form pre-fills the registered redirect URIs
  (`com.coldakoda.versopad://oauth/google|dropbox`) so Jane pastes
  only client ID / app key (+ secret only if his client type needs
  one). Unconfigured cards keep the adapter's exact `setupNeeded`
  text and a disabled "Connect (setup needed)" — never fake-connect.
- **Connect** (configured Drive/Dropbox): adapter `connect()` builds
  the PKCE authorization URL → pending attempt saved → bridge
  `openExternalUrl` (https-only validated in TS and Kotlin;
  `ACTION_VIEW` to the system browser — no `androidx.browser`
  dependency exists, so no embedded Custom Tab; the user's browser
  handles it, never a WebView credential prompt) → redirect returns
  via listener/launch URL → pending attempt taken, provider + state
  checked → `completeConnect({code, codeVerifier, state,
  expectedState})` → status refresh shows **Connected**.
  `access_denied`, expired/mismatched attempts, and token-exchange
  failures surface as plain errors; nothing syncs on failure.
- **Disconnect**: adapter `disconnect()` (best-effort revoke, always
  clears Keystore tokens); Firebase session cleared locally.
- **Check remote / Upload / Download** when connected, over
  `nativeFetch`, with one provider backup-passphrase field. Upload
  gathers the library as stored (private = ciphertext) and calls
  `uploadBundle({library, passphrase, state})` — the adapter encrypts
  before any request; no plaintext path exists. Download decrypts
  into the shared import review; provider sync state
  (`versopad.sync.provider-state.v1`, version tokens only) persists
  only after a clean apply. **Conflict dialog mirrors WebDAV**:
  keep-both review-remote / save-remote-copy / cancel, plus
  checkbox-gated explicit replace (`overwriteRemote: true`,
  re-gathers). Device-id mismatch resets recorded state, so a foreign
  remote bundle conflicts instead of being silently overwritten.

## 4. Firebase (clean REST wiring, shipped)

Email/password via Identity Toolkit REST behind Jane's own config —
no SDK, no `google-services.json`, no embedded apiKey:

- Configured = storage bucket (localStorage) **+** web API key
  (Keystore). Bucket-only shows the exact next step, not a fake
  connect. Jane must enable Authentication → Email/Password and
  Cloud Storage, with per-user rules (REGISTRATION-CLOUD.md).
- Sign in / Create account POST to
  `identitytoolkit.googleapis.com/v1/accounts:signInWithPassword|signUp`
  over `nativeFetch`; provider error codes map to plain messages
  (incl. `OPERATION_NOT_ALLOWED` → enable Email/Password). Session
  {uid, email, idToken, refreshToken, expiresAt} in the secure store
  (`firebase.session`); password field cleared, never persisted.
- `idTokenProvider(forceRefresh)` returns the stored ID token,
  refreshes via `securetoken.googleapis.com/v1/token` near expiry /
  on the adapter's 401 retry, clears the session on a rejected
  refresh token (honest signed-out). Object path is per-user:
  `users/<uid>/versopad-library.versopad-backup`.
- Caveat carried from S10: verify current Cloud Storage free-tier /
  Spark-vs-Blaze terms before relying on "free" — flagged in the UI
  copy; nothing was signed up for.

## Verification (exact results)

- `npx vitest run tests/wiring-sync.test.ts` — **22/22 passing**
  (9 new: exact redirect parse, 16 malformed/foreign rejections,
  https-only external URL, token-store keys/round-trip/redaction,
  damage→null, pending-attempt single-use + expiry, secret keys,
  provider-state round-trip/damage-drop, Firebase path/auth/refresh/
  session parsing).
- `npx vitest run` (full) — **631/631 passing, 18 files**.
- `npx tsc --noEmit` — **clean** (whole project).
- Gradle (wrapper 9.8.2, L1 JDK 21 env) `:app:compileDebugKotlin
  --offline` — **BUILD SUCCESSFUL**; also
  `:app:compileDebugJavaWithJavac :app:processDebugMainManifest
  --offline` — **BUILD SUCCESSFUL**, merged manifest contains the
  oauth intent-filter with both paths.
- Kotlin mirror: `diff -r native/kotlin/com
  android/app/src/main/java/com --exclude=MainActivity.java` — clean.

## Limits / unverified (honest)

- **Device unverified, real accounts untested.** No provider account
  was registered or contacted; sign-in, redirect return, token
  exchange/refresh/revoke, and bundle round-trips need Jane's
  registration + Note10+ test per provider.
- **Google client type is the open question**: an Android-type OAuth
  client (package + SHA-1) does not use a custom-scheme redirect the
  way this flow does; a Web/Desktop-type client with the exact
  `com.coldakoda.versopad://oauth/google` redirect (and possibly a
  client secret, hence the Keystore field) may be required. Verify
  at registration; the adapter/UI already support both shapes.
- Dropbox redirect-URI registration must accept the custom scheme
  exactly as written; verify in the App Console.
- Custom-scheme deep links can be claimed by another app on the
  device (no app-link verification); PKCE + state mean a hijacked
  code is useless without the verifier, which never leaves the
  Keystore/in-memory attempt. Acceptable for own-account sync;
  https app links are the future hardening if this ships publicly.
- Browser-dev fallback: `openExternalUrl` opens a tab, but there is
  no deep-link return, so connect cannot complete in dev — the panel
  says sign-in opened in the browser and no fake completion occurs.
- Firebase Storage rules and Spark/Blaze terms are Jane's console
  steps; the adapter's conflict detection is probe-then-upload
  (S10 limit, unchanged).
