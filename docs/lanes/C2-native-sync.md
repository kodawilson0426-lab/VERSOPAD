# C2 — Native secure store + HTTP bridge + INTERNET (phase 2, 2026-12-28)

Ownership honored: `src/native/bridge.ts`, `src/contract.ts`, `android/**`,
`native/kotlin/**`, `tests/bridge.test.ts`, this file. No screens/components/
sync modules edited, no commit/push, nothing paid, no external assets, no
release-signing keystore (the Keystore use here is app-data encryption).

## 1. Secure store bridge

TS (`src/native/bridge.ts`, contract types in `src/contract.ts`):

```ts
secureStoreSet({key, value})    -> {persistent: boolean}
secureStoreGet({key})           -> {value: string | null, persistent: boolean}
secureStoreDelete({key})        -> {deleted: boolean, persistent: boolean}
createSecureWebDavCredentialStore(key = 'webdav.credentials')
  -> {get, set, clear, toJSON}  // CredentialStore-shaped, redacted toJSON
WEBDAV_CREDENTIALS_SECURE_KEY = 'webdav.credentials'
validateSecureStoreKey / validateSecureStoreValue (exported)
```

- Key allowlist: `^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$` (e.g.
  `webdav.credentials`, `oauth.google-drive.tokens`). Value: non-empty,
  ≤ 65,536 chars. Identical validation TS ↔ Kotlin, `INVALID_ARGUMENT`.
- Native (`native/kotlin/.../SecureStore.kt`, mirrored): one AES-256-GCM
  key, alias `versopad-secure-store`, generated inside the Android
  Keystore and never extractable. Per-entry fresh Keystore-generated IV,
  entry key name as GCM AAD (ciphertext swapped between entries fails
  authentication). Only `v1:<b64 iv>:<b64 ciphertext+tag>` persists, in
  app-private SharedPreferences (`versopad-secure-store`, MODE_PRIVATE),
  written with `commit()`. No user-auth binding (sync must not demand a
  biometric/PIN per request); boundary is app sandbox + Keystore
  (hardware-backed where the device offers it).
- Backup exclusion: `res/xml/backup_rules.xml` (pre-12) +
  `res/xml/data_extraction_rules.xml` (12+, cloud + device transfer)
  exclude the secure-store prefs — the Keystore key cannot travel, so
  ciphertext in a backup would be useless exposure. Credentials are
  re-entered on a new device. (Existing `allowBackup=true` for documents
  was left as-is; that is a coordinator decision, not this lane's.)
- Failure honesty: corrupted entry / invalidated key rejects
  `SECURE_STORE_ERROR` ("re-enter it") instead of returning null;
  delete + set recovers. Error messages never contain the secret.
- Web fallback: in-memory Map only, never localStorage, results report
  `persistent:false` so UI can say credentials last one session.
- Credential adapter: stores `{username,password}` JSON under the key;
  unparseable stored value reads as null; `toJSON()` is
  `{hasCredentials}` only. OAuth tokens use `secureStoreSet` directly
  with per-provider keys (e.g. `oauth.<provider>.tokens`).

## 2. HTTP bridge for sync

```ts
httpRequest({url, method, headers?, bodyText? | bodyBase64?, timeoutMs?})
  -> {status, headers /* lowercase names, repeats joined ", " */,
      bodyText, bodyBase64? /* only when body is not valid UTF-8 */}
nativeFetch(url, {method, headers, body?})
  -> {status, ok, headers: {get(name)}, text()}   // S9 FetchLike shape
validateHttpUrl / validateHttpRequestOptions (exported)
```

Coordinator wiring (no sync-module edits needed):
`new WebDavSyncClient({config, credentialStore:
createSecureWebDavCredentialStore(), fetch: nativeFetch})`; providers
take the same `fetch: nativeFetch`. Binary uploads use `httpRequest`
`bodyBase64` directly.

- Methods: GET HEAD POST PUT PATCH DELETE OPTIONS PROPFIND MKCOL.
  **Why not HttpURLConnection:** Android's implementation throws
  `ProtocolException` for methods outside its fixed list, and WebDAV
  needs PROPFIND/MKCOL. Native transport is a small original HTTP/1.1
  client (`native/kotlin/.../HttpBridge.kt`, plain JVM, no Android
  imports, no new dependency) over Socket/SSLSocket: chunked +
  Content-Length + connection-close framing, gzip content-encoding,
  one request per connection.
- HTTPS only: plain HTTP rejects `INSECURE_URL` except
  localhost/127.0.0.1/[::1]. Embedded URL credentials rejected;
  fragment dropped. TLS: platform default trust manager, SNI, hostname
  verification (endpoint identification + explicit verifier).
- Redirects: 301/302/303/307/308 with Location followed manually, max
  5. Authorization + Cookie stripped when host:port changes;
  https→http downgrade refused (`INSECURE_URL`); 301/302/303 rewrite
  non-GET/HEAD to GET without body (Content-Type dropped). A 3xx
  without Location (Google Drive 308 resume signal) returns as-is.
- Caps: URL ≤ 8192 chars; ≤ 64 headers, name ≤ 128 (token chars),
  value ≤ 8192, no control chars (CRLF injection refused); hop-by-hop/
  framing headers (Host, Content-Length, Connection, Transfer-Encoding,
  Expect, …) refused from callers — transport owns them. Request body
  ≤ 64 MiB decoded (canonical base64 for `bodyBase64`, mutually
  exclusive with `bodyText`; GET/HEAD carry no body). Response body
  ≤ 32 MiB decompressed, else `RESPONSE_TOO_LARGE`; header block
  ≤ 64 KiB / 200 headers. `timeoutMs` default 30,000, range
  100–300,000, whole-request deadline (connect ≤ 20 s, redirects, body).
- Errors: `INVALID_ARGUMENT`, `INSECURE_URL`, `RESPONSE_TOO_LARGE`,
  `NETWORK_ERROR` with a generic message that never embeds URL/host/
  headers. HTTP error statuses are returned, not thrown (FetchLike
  semantics). Native exchange runs on a worker thread so a slow server
  never blocks document autosave on the bridge thread.
- Web fallback: `fetch` with `redirect:'manual'` and the identical
  validation/redirect/auth-strip rules. Browser CORS still applies in
  dev (that is what the native transport exists to avoid on device);
  an opaque redirect (status 0) rejects `NETWORK_ERROR` rather than
  guessing. Response cap is checked on the received buffer (no
  streaming cap in the fallback).

Known limits: a library bundle download over 32 MiB rejects
`RESPONSE_TOO_LARGE` (raise `MAX_HTTP_RESPONSE_BYTES` deliberately if
real libraries approach it); underscore hostnames parse in TS `URL`
but the Kotlin URI parser rejects them natively; no HTTP/2, no
keep-alive pooling, no client certificates, no proxy support — none
needed for WebDAV/provider APIs. Set-Cookie repeats are joined with
`", "` like other headers (sync APIs here are token/Basic-auth, not
cookie-session).

## 3. INTERNET permission

`AndroidManifest.xml` now declares `android.permission.INTERNET` with an
in-manifest justification comment: optional, user-configured sync only
(user's own WebDAV server / cloud account, end-to-end-encrypted
bundles); local-first, no mandatory account, no analytics, no network
request until the user configures and triggers sync.
`android:networkSecurityConfig=@xml/network_security_config`:
`cleartextTrafficPermitted=false` base config, localhost/127.0.0.1
dev exception only. `ACCESS_NETWORK_STATE` deliberately omitted —
nothing needs connectivity state up front; connect failures surface as
sync errors. Play Data-safety/privacy copy must match (S9 §4.4).

## Verification (exact results)

- `npx vitest run tests/bridge.test.ts` — **108/108 pass** (13 new C2
  tests: secure-store round-trip/persistent:false/never-localStorage,
  fresh-import amnesia, key/value validation, credential adapter
  redaction + damage tolerance, URL/method/header/body/timeout
  validation, fetch fallback status/headers, binary bodyBase64,
  cross-host auth strip, 303 rewrite, downgrade refusal, 308
  passthrough, oversized + generic-error, nativeFetch shape).
- `npx tsc --noEmit` — **clean** (whole project at time of run).
- Kotlin mirror: `diff -r native/kotlin/com android/app/src/main/java/com
  --exclude=MainActivity.java` — clean.
- Gradle `:app:compileDebugKotlin --offline` — **BUILD SUCCESSFUL**
  (wrapper Gradle 9.8.2, L1 JDK 21 env). Path there: first attempt
  blocked by the journal-cache lock (concurrent lane daemon); the VM
  then restarted, wiping `/root/.gradle` (wrapper dist + caches) and
  rotating the egress CA. Re-imported the live CA into
  `truststore-jdk21.jks` per L1/AGENTS recipe (backup
  `truststore-jdk21.jks.bak-c2` alongside), re-downloaded via
  `./gradlew` online, fixed one real compile error it caught
  (unsupported `\-` escape in the header-name regex), then offline
  compile passed; two later HttpBridge edits each re-verified with
  the same offline compile.
- HttpBridge host test — **6/6 PASS**: plain-JVM client (compiled with
  the cached kotlin-compiler-embeddable 2.2.10) against local
  raw-socket servers on `[::1]` (sandbox intercepts Java TCP to
  127.0.0.1): PROPFIND with body → chunked 207 + ETag, cross-port
  redirect followed with Authorization absent at the second server
  (verified in its request log), gzip decoded, binary body →
  bodyBase64 `//4A`, 308-without-Location returned as-is, plain HTTP
  to example.com → `INSECURE_URL`. It also caught a double-bracket
  IPv6 Host header (`[[::1]]`), fixed and re-verified
  (`Host: [::1]:<port>`).
- Full `npx vitest run` — **616/616 pass, 18 files**.

## On-device unverified (Jane/coordinator acceptance)

Keystore encrypt/decrypt round-trip, real WebDAV server (Nextcloud)
PROPFIND/MKCOL/PUT/GET through HttpBridge incl. TLS/SNI/hostname
verification, redirect behavior against a real provider, manifest
merge (INTERNET + network security config + backup rules) in the
built APK, and secure-store survival across app restart. Nothing in
this lane was installed on a device.
