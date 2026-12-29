# G1 — Native/device-risk hardening (2026-12-28, post-0.7.0)

Scope: native layer only (`MainActivity.java`, `VersoPadNativePlugin.kt`,
`HttpBridge.kt`, `SecureStore.kt`, each Kotlin file mirrored byte-identical
in `native/kotlin/` and `android/app/src/main/java/`; `AndroidManifest.xml`
for the form-factor posture Jane added). No version bump, no commit/push
(coordinator checkpoints), no schema/data-format change: SQLite schema,
secure-store entry format (`1:<iv>:<ciphertext>`), bridge envelopes, and
error codes are all 0.7.0-compatible. New plugin methods are additive only
(`secureStoreReset`, `micPermissionState`, `openAppSettings`) and are not
yet called from JS — wiring is a coordinator/src-lane follow-up, listed
under Residual risks; nothing in the UI claims they exist yet.

## Audit findings: found / fixed

### Microphone permission (MainActivity + plugin)
- FOUND: no `onPermissionRequestCanceled` handling — if the page navigated
  away while the system prompt was up, the stale pending request stayed
  held and a later grant could be delivered into a dead request.
  FIXED: cancellation clears the pending request.
- FOUND: prompting from a finishing/destroyed activity could throw or
  strand the WebView request unanswered (JS hangs instead of
  `NotAllowedError`). FIXED: deny cleanly; grant path re-checks activity
  state; `requestPermissions` wrapped.
- FOUND: denied vs permanently-denied was indistinguishable to JS.
  FIXED: MainActivity records asked/last-granted booleans (no content);
  new `micPermissionState` returns
  `granted|not_asked|denied|permanently_denied` + `canAskAgain`
  (Settings-side revoke after a grant reads as `not_asked`, matching
  Android re-prompt behavior; interrupted prompts record no denial).
  New `openAppSettings` is the permanently-denied recovery path.
  JS wiring pending (recorder error copy).
- FIXED (tightening): mic origin check now requires host `localhost`
  with scheme https/http/capacitor; `file://` and any other host are
  denied even when RECORD_AUDIO is already granted. Video/other
  resources were already denied; audio-only grant unchanged.

### Share sheet / binary export (plugin)
- FOUND: every share wrote `cache/shared/<filename>` — re-sharing the
  same filename truncated a file a previous share target might still be
  reading, and exports (up to 64 MiB) accumulated in cache forever.
  FIXED: one unique directory per share; best-effort prune of share
  files older than 24 h (including flat files from older builds);
  partial file deleted on write failure.
- FOUND: up-to-64 MiB write ran on the bridge thread, blocking autosave
  behind it. FIXED: worker thread; chooser launched on UI thread with
  activity state re-checked there; thread-start failure resolves
  `{shared:false}` instead of crashing/hanging.
- FOUND: filename cap was characters, filesystem cap is bytes — a
  255-char multibyte name failed the write outright. FIXED: on-disk
  name truncated to 240 UTF-8 bytes on a code-point boundary,
  extension preserved (absurd extensions treated as stem).
- FOUND: bidi-override/format characters allowed in share filenames and
  picked-file display names (extension spoofing). FIXED: rejected in
  `validatedFilename`, stripped from picked names. (Native is now
  stricter than bridge.ts here; JS-generated names never contain them.)
- FIXED: chooser intent now also carries ClipData + grant flag (some
  OEM choosers only propagate the URI grant from the chooser's clip
  data). Chooser failures already resolved `{shared:false}`; kept.
- NOT IN MY FILES (coordinator): `res/xml/file_paths.xml` still exposes
  `external-path "."` + `cache-path "."` to the FileProvider. Grants are
  per-intent, but narrowing to `cache-path "shared/"` would be tighter.
  Left untouched per lane file ownership.

### OAuth deep-link return (plugin + MainActivity)
- FOUND: activity recreation (font-scale change, don't-keep-activities)
  replays the original VIEW intent through `onCreate`, redelivering a
  single-use authorization code to JS. FIXED: exact-duplicate redirect
  URLs are delivered once per process (SHA-256 hashes only, bounded to
  16; the code itself is never retained or logged).
- FOUND: stale plugin instance could swallow warm redirects
  (`hasListeners()` true on a dead bridge). FIXED: `handleOnDestroy`
  clears the static instance; delivery checks activity
  finishing/destroyed and falls back to holding the URL for
  `getLaunchOAuthUrl` if notify throws.
- FOUND: `openExternalUrl` accepted spaces/controls/backslashes that
  `Uri.parse` and a browser interpret differently, and only caught
  `ActivityNotFoundException`. FIXED: refuse those characters; catch
  all RuntimeExceptions; activity-state checks before and on UI thread.
- NOT FOUND (already correct): strict scheme/host/path validation, no
  credentials/port/fragment, length/control caps, cold-start hold +
  consume-on-read, JS re-validation with duplicate-param rejection.

### HttpBridge error paths
- FOUND: interim 1xx (100 Continue, 103 Early Hints from CDNs) was
  returned as the final response with an empty body. FIXED: interim
  responses consumed (max 8), final response read; 101 fails closed.
- FOUND: whole-request deadline could overshoot by up to a full timeout
  window (per-read `soTimeout` set once; Java sockets have no write
  timeout, so a non-reading server could pin the worker thread
  forever). FIXED: `soTimeout` refreshed to time-remaining before
  reads; chunked body writes with deadline checks; per-hop watchdog
  thread closes the socket at the deadline. DNS resolution remains
  non-interruptible (platform resolver bounds it in practice).
- FOUND: 301/302 rewrote every non-GET/HEAD method to GET — a WebDAV
  PROPFIND redirected to a trailing-slash URL silently became a GET.
  FIXED: Fetch-spec semantics (301/302 rewrite POST only; 303 rewrites
  all but GET/HEAD). `Cookie2` now stripped cross-host with
  Authorization/Cookie.
- FOUND: unsupported Transfer-/Content-Encoding (e.g. `br`, `deflate`)
  returned garbled bytes as a successful sync payload. FIXED: fail
  closed with NETWORK_ERROR (only chunked/identity TE and gzip/identity
  CE accepted — exactly what we advertise).
- FOUND: duplicate identical `Content-Length` headers (legal) failed;
  conflicting duplicates now explicitly fail closed, identical accepted.
- FOUND: request head encoded US-ASCII, mangling non-ASCII header
  values (e.g. Dropbox-API-Arg JSON paths) to `?`; response header
  lines decoded US-ASCII with replacement chars. FIXED: UTF-8 request
  head, ISO-8859-1 (byte-preserving) response lines. Method/header
  CR/LF validation added in the transport itself (defense in depth),
  performed before connecting.
- NOT FOUND (already correct): HTTPS-only with localhost exception,
  https→http downgrade refusal, embedded-credential refusal, TLS SNI +
  endpoint identification + explicit hostname verification, 32 MiB
  decompressed response cap, header caps, chunked/gzip framing,
  generic error messages with no URL/host/headers.
- Residual: underscore hostnames (`my_server.local`) are rejected
  because `java.net.URI` reports no host for registry-based
  authorities — fail-closed, but a user WebDAV server on such a name
  cannot connect. Supporting it needs authority parsing + SNI care;
  not attempted in this lane.

### SecureStore failure modes
- FOUND: permanently invalidated Keystore key had no recovery —
  delete+set reused the same dead key and failed forever; regenerating
  silently would orphan every other credential. FIXED: `set`
  regenerates automatically only when no other entries exist (nothing
  else can be lost); otherwise throws a distinct "key invalidated…
  reset and re-enter" error. New explicit `reset()` (plugin:
  `secureStoreReset`) clears entries then deletes the key, for
  user-confirmed recovery. `get` distinguishes invalidation from
  tamper/corruption in its message. Nothing is silently lost and
  nothing crashes.
- FOUND: `prefs.getString` sat outside the try — a corrupted prefs
  file (wrong value type) crashed instead of surfacing
  SECURE_STORE_ERROR. FIXED: all prefs/key operations wrapped;
  non-secret entry under our alias surfaces a distinct damaged-key
  error instead of an obscure generate-over failure.
- FIXED: locking is now process-wide (static lock), not per-instance;
  entry codec extracted to pure-JVM companion functions
  (`encodeEntry`/`decodeEntry`, format unchanged) and host-tested.
- NOT FOUND (already correct): AES-256-GCM, fresh IV, entry-name AAD,
  commit()-durable writes, backup/transfer exclusion of the prefs
  file, no auth-bound key (sync works locked), errors never contain
  secret values. StrongBox not requested (would need a fallback path
  for devices without it; hardware-backed TEE still applies).

### Plugin-wide
- FOUND: `guard()` caught only validation/SQLite errors — any other
  RuntimeException (corrupt row, provider quirk, uninitialized store)
  propagated toward a crash mid-writing. FIXED: catch-all rejects with
  generic `NATIVE_ERROR` (message carries no user data).
- FOUND: unbounded concurrent `httpRequest` threads, each holding up
  to 32/64 MiB bodies. FIXED: max 8 concurrent; excess rejects `BUSY`
  (existing code) instead of queueing bodies in memory. Coordinator:
  confirm no JS path legitimately needs >8 parallel sync requests
  (adapters inspected are sequential; no `Promise.all` over http).
- FIXED: pick-read thread-start failure now rejects READ_ERROR
  instead of leaving the call unanswered.

### Hardware back / keyboard (native level)
- NOT FOUND (already correct, no native change): back is handled by
  the Capacitor App `backButton` listener in JS (canvas → library,
  library → exit); adding a native back handler would double-handle.
  Keyboard height is tracked via `visualViewport` in JS. Manifest now
  pins `adjustResize` (below) so the window behavior under the
  keyboard is deterministic across OEMs and in split-screen.

### Form factor: all phones/tablets/foldables (Jane add)
Current posture before this lane was already mostly right: no
`screenOrientation` lock, no aspect-ratio caps, `match_parent` WebView,
`configChanges` covering orientation/screenSize/smallestScreenSize/
screenLayout/density, microphone feature optional, minSdk 26/target 37.
Manifest fixes applied (documented inline in the manifest):
- `android:resizeableActivity="true"` explicit — multi-window/
  split-screen and foldable posture changes resize instead of
  letterboxing, without relying on the targetSdk default.
- `configChanges` += `fontScale|layoutDirection` — accessibility font
  and RTL locale changes no longer recreate the activity (editor, mic
  prompt, and OAuth state survive; WebView receives the config change).
- `android:windowSoftInputMode="adjustResize"` — deterministic
  keyboard behavior on every OEM and in split-screen.
- `uses-feature touchscreen required=false` — no hardware feature
  gates installation on any device class (store filtering only).
Deliberately not added: `maxAspectRatio`/`minAspectRatio` (absence =
uncapped, correct for unfolded/tablet ratios), `supports-screens`
(deprecated), picture-in-picture (not a writing-app need).

## Coverage across milestones / workspaces / docTypes (Jane add)
Native hardening is shared infrastructure with a single entry point per
capability; verified by inspecting every call site in `src/`:
- Export/share: one dispatch in CanvasScreen (`buildExport(format,
  fields)` → `shareText`/`shareFile`) serves song, novel, poem,
  screenplay (incl. Fountain), journal (incl. private ciphertext and
  confirmed-plaintext modes), and general, across TXT/MD/JSON/DOCX/
  PDF/EPUB. Take export and encrypted-bundle export use the same
  `shareFile`/`shareText`; import uses the same `pickTextFile`
  (LibraryScreen, importExport, SyncPanel). No docType has its own
  share/pick path.
- Microphone: exactly one `getUserMedia` site (`src/audio/recorder.ts`),
  so every workspace that records goes through MainActivity's
  audio-only, local-origin, permission-gated chrome client.
- Secure store / HTTP / OAuth: only SyncPanel + sync adapters, operating
  on the whole-library encrypted bundle — docType-agnostic by
  construction. Private-journal passphrases never touch SecureStore
  (crypto params live in document metadata), so no journal path
  bypasses or depends on it.
- Resize/form factor: single activity + single WebView for library and
  every canvas; manifest posture applies to all workspaces uniformly.
- No direct native bypass: nothing outside `src/native/bridge.ts`
  touches `Capacitor.Plugins`/`VersoPadNative`; `contract.ts` is types
  only.
- Two WebView-fetch exceptions found, neither docType-specific, flagged
  for the coordinator (not my files): Drive/Dropbox token-revoke calls
  use global `fetch` directly (hardcoded https, still bound by the
  cleartext network-security config, but bypass HttpBridge redirect/
  auth-strip policy and may hit CORS), and SyncPanel falls back to
  WebView fetch if native `httpRequest` were absent (it is present on
  device; fallback is for browser dev).

## Files changed
- `android/app/src/main/java/com/coldakoda/versopad/MainActivity.java`
- `android/app/src/main/java/com/coldakoda/versopad/VersoPadNativePlugin.kt`
  + identical `native/kotlin/com/coldakoda/versopad/VersoPadNativePlugin.kt`
- `android/app/src/main/java/com/coldakoda/versopad/HttpBridge.kt`
  + identical `native/kotlin/.../HttpBridge.kt`
- `android/app/src/main/java/com/coldakoda/versopad/SecureStore.kt`
  + identical `native/kotlin/.../SecureStore.kt`
- `android/app/src/main/AndroidManifest.xml` (form-factor posture only,
  reasons inline)
- `docs/lanes/G1-native-hardening.md` (this note)
Canonical/mirror diff: clean except MainActivity.java, which has no
canonical twin. DocumentStore.kt/NativeCore.kt audited, unchanged
(additive migrations and LinkageError handling already correct; no
schema touched). No new dependencies; no external assets.

## Verification (exact results)
- Host tests (new, /tmp harness, Kotlin 2.2.10 compiler from the Gradle
  cache, JDK 21, local server on [::1] — sandbox intercepts Java
  127.0.0.1): HttpBridge + SecureStore codec compiled and run —
  **23/23 PASS**: interim-103, duplicate-CL identical/conflicting,
  content-encoding-br refused, transfer-encoding-deflate refused,
  PROPFIND-301 keeps method, POST-302 rewrites to GET, cleartext
  refused, embedded credentials refused, header-CRLF refused, UTF-8
  header bytes preserved, response-too-large, slow-drip deadline
  (1.5 s timeout failed < 4 s), unread-body deadline (8 MiB PUT to a
  non-reading server failed < 5 s), chunked+gzip regression,
  secure-store codec round-trip + 5 malformed-entry rejections.
  One initial failure (header validation ran after connect) was fixed
  by validating the request head before connecting, then 23/23.
- Gradle (JDK 21/SDK 37 env from L1-toolchain.md, `--offline`):
  `:app:compileDebugKotlin :app:compileDebugJavaWithJavac` —
  **BUILD SUCCESSFUL** (run twice, before/after final edits), and
  `:app:processDebugMainManifest` — **SUCCESSFUL**, merged manifest
  inspected: `resizeableActivity=true`, `windowSoftInputMode=
  adjustResize`, touchscreen feature optional all present.
- Not run: full APK build, vitest (no src/tests files touched), and
  anything on-device. Coordinator checkpoint build covers the APK.

## Residual device risks for Jane's test
1. Mic: deny once → recording should fail cleanly with the recorder's
   error, not hang; deny permanently (or revoke in Settings) → same
   clean failure today; the clearer "open Settings" guidance needs the
   JS wiring for `micPermissionState`/`openAppSettings` (native ready).
2. Share: export the same document twice in a row, and a DOCX/PDF/EPUB
   to a real target app — files should open; a long/unicode title
   export should still share (name may truncate on disk).
3. Keyboard/resize: rotate, split-screen drag, and (if available)
   fold/unfold while writing — text, cursor, and stats bar should
   survive without the app restarting; keyboard should shrink the
   canvas, not cover the stats bar. Font-size change in Settings while
   backgrounded should not lose the open document.
4. Cloud (only if configured): WebDAV against a server that redirects
   (trailing slash) or sits behind a CDN sending 103 Early Hints should
   now sync; underscore-hostname servers still cannot connect (above).
5. Secure store: if saved WebDAV/OAuth secrets ever become unreadable,
   the error now says so explicitly; recovery UI (`secureStoreReset`
   confirmation) still needs JS wiring before Jane can act on it
   in-app — until then, clearing app data is the only reset, which
   also removes documents, so treat any such error as report-first.
6. OAuth return: completing sign-in, then rotating/changing font size,
   must not re-trigger connect with the spent code.
7. `file_paths.xml` narrowing and Drive/Dropbox revoke-via-fetch are
   coordinator follow-ups outside this lane's files.
