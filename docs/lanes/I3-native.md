# I3 — Native/core integration (2026-12-28)

Ownership honored: `src/native/bridge.ts`, `src/contract.ts`,
`src/editor/**` (sections.ts + editor.css), `android/**` (manifest,
MainActivity, Kotlin mirror), `native/kotlin/**`, `tests/bridge.test.ts`,
`LICENSES.md`, this file. No screens/components/stream modules edited,
no commit, nothing paid, no keystore, no device install.

## Shipped

### 1. shareFile bridge (binary share)
- API (WIRING contract 2, exact shape):
  `shareFile(input: {filename: string; mimeType: string; base64: string}): Promise<{shared: boolean}>`
  exported from `src/native/bridge.ts` with `ShareFileOptions`,
  `MAX_SHARE_FILE_BYTES` (64 MiB decoded), `MAX_SHARE_FILE_BASE64_LENGTH`,
  `validateShareFileOptions`, `decodeShareFileBase64` (test/pre-flight).
- Validation (identical TS ↔ Kotlin, `INVALID_ARGUMENT`): filename is a
  plain name ≤255 chars, no `/`, `\`, control chars, `.`/`..` (same rule
  as shareText, so no path traversal); mimeType validated, parameters
  stripped, lowercased; base64 must be canonical padded (length % 4 == 0,
  standard alphabet, final `=`/`==` only, no whitespace/data: prefix),
  decoded size ≤ 64 MiB checked before decoding. Empty base64 = empty file.
- Native (Kotlin `VersoPadNativePlugin.shareFile`, mirrored identical in
  `native/kotlin/**` and `android/.../java/**`, `diff -r` clean): strict
  `java.util.Base64` decode, bytes written to `cacheDir/shared/<filename>`
  (canonical-parent check as in shareText), FileProvider URI
  (`${applicationId}.fileprovider`, existing `file_paths.xml` cache-path
  covers it), `ACTION_SEND` chooser with `FLAG_GRANT_READ_URI_PERMISSION`
  + ClipData. `{shared:true}` once the chooser launches (Android reports
  no completion), `{shared:false}` if write/launch fails. shareText now
  shares the same `launchShareChooser`/`writeShareFile(bytes)` path —
  behavior unchanged.
- Web fallback: Blob + temporary `<a download>` anchor, object URL
  revoked after click; `{shared:true}` once dispatched, `{shared:false}`
  with no DOM/Blob support. (Unlike shareText there is no clipboard
  fallback — binary payloads don't belong on a text clipboard.)
- Contract plugin type `VersoPadNativePlugin.shareFile` added.

### 2. Mic plumbing
- Manifest: `RECORD_AUDIO` (runtime) + `MODIFY_AUDIO_SETTINGS` (normal,
  expected by WebView audio capture) + `uses-feature microphone
  required=false`. Still **no INTERNET permission** (the word appears
  only in the explanatory comment).
- `MainActivity` installs a `BridgeWebChromeClient` subclass (Capacitor's
  other chrome behavior preserved) whose `onPermissionRequest`:
  - denies anything without `RESOURCE_AUDIO_CAPTURE` (video capture and
    unknown resources are never granted — Capacitor's default would
    grant them);
  - denies non-local origins (only `https/http://localhost`,
    `capacitor://`, `file://` — the app's own origin);
  - grants **audio capture only** when `RECORD_AUDIO` is already held,
    otherwise runs the runtime permission prompt
    (`ActivityCompat.requestPermissions`, code `0x5650`) and grants/denies
    the pending WebView request from `onRequestPermissionsResult`;
  - a second request denies the first pending one; `onDestroy` denies
    any pending request.
- Not verified on-device (no install in this lane): real `getUserMedia`
  capture in the WebView is Jane/coordinator device acceptance.

### 3. Contract v3 fold-in (additive)
- `src/contract.ts`: `DocumentType` + `DocumentMetadata` moved up;
  `VersoDocument` and `DocumentSummary` now carry required
  `docType: DocumentType` + `metadata: DocumentMetadata` (bridge already
  always returned them; pre-v3 docs read back song/{}).
  Plugin `createDocument`/`saveDocument` options gain optional
  `docType`/`metadata` (save: omitted = preserve, present = replace
  wholesale). `SectionKind` widened with
  `chapter|scene|stanza|act|part`; `SectionKindV3` kept as alias.
  Bridge `VersoDocumentV3`/`DocumentSummaryV3` remain (metadata with
  bounded extension keys) as subtypes.
- Editor: `SECTION_KINDS`/`SECTION_KIND_LABELS` in
  `src/editor/sections.ts` include the five new kinds (Chapter/Scene/
  Stanza/Act/Part); schema/operations/Editor accept them through the
  existing `isSectionKind` path with auto-labels ("Chapter 1", …);
  spine colors added in `editor.css`. M1 kinds, order, labels, M0
  migration, and unknown-kind repair (→ verse) unchanged.
- **Downstream tsc fallout in other lanes' files (not edited here):**
  `src/export/index.ts:67` `Record<SectionKind,string>` missing the five
  new kinds and `:785` VersoDocument literal missing docType/metadata;
  `src/screens/CanvasScreen.tsx:468` VersoDocument literal;
  `tests/export.test.ts:45`, `tests/export-formats.test.ts:46` document
  fixtures; plus `src/screens/libraryWiring.ts:337` (I1, unrelated
  string|string[]). Owners/coordinator: add kind labels + docType/
  metadata defaults. Runtime tests all pass regardless (below).

### 4. tests/bridge.test.ts
- Exact-shape summary assertion fixed (`docType:'song', metadata:{}`).
- New tests: shareFile base64 decode/empty/padding, non-canonical
  rejection, over-cap rejection, filename traversal + mime validation,
  `INVALID_ARGUMENT` codes, Blob-anchor web fallback (stubbed DOM),
  no-DOM `{shared:false}`, editor v3 kinds/labels/getSections + M0
  migration unchanged.

### 5. LICENSES.md — WordNet 3.1
- Entry added from `public/wordnet-LICENSE.txt` + S1 evidence: source
  https://wordnetcode.princeton.edu/wn3.1.dict.tar.gz, SHA-256
  `3f7d8be8ef6ecc7167d39b10d66954ec734280b5bdcd57f7d9eafe429d11c22a`,
  notice-on-all-copies terms, no Princeton name in publicity, verbatim
  notice in `public/wordnet-LICENSE.txt` + TSV header.
- Asset path verified: `npx vite build --outDir /tmp/i3dist` produced
  `wordnet.tsv` (10,569,032 B) + `wordnet-LICENSE.txt` (2,202 B) at the
  bundle root (Vite copies `public/`). Capacitor `webDir: dist`, so
  coordinator's `cap sync` lands them at
  `android/app/src/main/assets/public/wordnet.tsv` + `wordnet-LICENSE.txt` and
  the APK under `assets/public/`. Coordinator verify after sync/build:
  `ls android/app/src/main/assets/public/wordnet*` and
  `unzip -l <apk> | grep wordnet`. (cap sync not run here — concurrent
  lanes; dist/android assets left untouched.)

## Verification (exact results)
- `npx vitest run tests/bridge.test.ts tests/core-v3.test.ts
  tests/sections.test.ts` — **135/135 pass** (bridge 95, core-v3 19,
  sections 21). bridge-v2 also run earlier in the lane: 22/22.
- Full `npx vitest run` — **512/512 pass, 13 files** (before the final
  editor-kind test was added to bridge.test.ts; targeted rerun above
  covers it).
- `npx tsc --noEmit` — **zero errors in I3 files**; 7 errors in other
  lanes' files listed in §3 above (reported, not fixed).
- Kotlin/Java compile: `./gradlew :app:compileDebugKotlin --offline`
  (L1 JDK 21 env) **blocked twice by the Gradle journal-cache lock**
  (`/root/.gradle/caches/journal-1`, owner PID 19246, a live daemon from
  concurrent work — left untouched, retried once after a wait per spec).
  Fallback verification instead: compiled all three Kotlin files with
  the cached kotlin-compiler-embeddable 2.2.10 against android-37
  `android.jar` + Capacitor/AndroidX classes — **exit 0**; compiled
  `MainActivity.java` with javac 21 against the same classpath —
  **exit 0** (this caught and fixed a real bug: `onDestroy` must be
  `public` to override BridgeActivity's). Coordinator's checkpoint
  Gradle build remains the authoritative compile.
- Kotlin mirror: `diff -r native/kotlin/com android/app/src/main/java/com
  --exclude=MainActivity.java` — clean.

## Limits / notes for coordinator + I2
- shareFile returns `{shared}` object (WIRING shape), unlike shareText's
  bare boolean — canvas/take export should destructure.
- Base64 must be canonical padded; producers using `btoa`/FileReader/
  chunked encoders already emit that. URL-safe alphabets are rejected.
- 64 MiB decoded cap is a sanity ceiling (Binder/cache safety), not a
  product size limit; exports/takes are far below it.
- Mic grant is audio-only + local-origin-only; if a future feature needs
  video or a remote origin it must widen `MicWebChromeClient` explicitly.
