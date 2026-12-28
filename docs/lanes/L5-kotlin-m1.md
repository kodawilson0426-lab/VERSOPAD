# L5 — Kotlin + bridge (M1, contract v2)

Implements every contract-v2 bridge addition natively (Kotlin/SQLite/C++)
and in the TS fallback with identical semantics. Canonical Kotlin
(`native/kotlin/com/coldakoda/versopad/*.kt`) and the integrated copies
(`android/app/src/main/java/com/coldakoda/versopad/*.kt`) are **identical**
(verified with `diff -r`, excluding the pre-existing `MainActivity.java`,
which already registers the plugin and needed no change).
`AndroidManifest.xml` needed **no change**: no new permissions
(`ACTION_OPEN_DOCUMENT` / `ACTION_SEND` need none), and the FileProvider
(`${applicationId}.fileprovider`, `cache-path "."`) was already declared.

## 1. Files

| File | Role |
|---|---|
| `native/kotlin/.../VersoPadNativePlugin.kt` (+ identical android copy) | All 15 plugin methods, validation, dictionary lazy-load, share/pick intents |
| `native/kotlin/.../DocumentStore.kt` (+ copy) | SQLite DB v2: documents + overrides + saved_words, additive migration |
| `native/kotlin/.../NativeCore.kt` (+ copy) | JNI declarations (below) |
| `src/native/bridge.ts` | Typed TS API (envelopes unwrapped) + localStorage/browser fallback |
| `docs/lanes/L5-kotlin-m1.md` | This doc |

## 2. JNI signatures (coordinator / lane 2 — exact)

`NativeCore` is a Kotlin `object` (no `@JvmStatic`), so the second JNI
parameter is the singleton `jobject`. Verified in compiled bytecode with
`javap`: `public final native boolean nativeSetDictionary(byte[])`,
`public final native java.lang.String analyzeText(java.lang.String)`,
`public final native java.lang.String rhymeSearch(java.lang.String)`.
The C++ side must export:

```cpp
extern "C" JNIEXPORT jboolean JNICALL
Java_com_coldakoda_versopad_NativeCore_nativeSetDictionary(
    JNIEnv* env, jobject thiz, jbyteArray dictionaryBytes);
// true iff the core parsed the bytes and has a usable dictionary;
// false = invalid/empty dictionary, keep heuristic fallback. Bad data
// must return false, not throw/crash.

extern "C" JNIEXPORT jstring JNICALL
Java_com_coldakoda_versopad_NativeCore_analyzeText(
    JNIEnv* env, jobject thiz, jstring requestJson);
// request:  {"schemaVersion":2,"text":"...","strictness":0.7,
//            "overrides":{"cat":"K AE1 T"}}
// response: contract v2 analysis JSON (schemaVersion 2,
//           dictionaryLoaded, rhymeGroupCount, per-line endWord/stress/
//           estimated/rhymeGroup/rhymeKind). Plugin rejects
//           NATIVE_ERROR if schemaVersion != 2 or JSON is malformed;
//           a missing dictionaryLoaded field is patched from the
//           plugin's own load state, a non-boolean one is NATIVE_ERROR.

extern "C" JNIEXPORT jstring JNICALL
Java_com_coldakoda_versopad_NativeCore_rhymeSearch(
    JNIEnv* env, jobject thiz, jstring requestJson);
// request:  {"schemaVersion":2,"word":"cat","strictness":0.7,"limit":50,
//            "overrides":{...}} plus any of "minSyllables",
//            "maxSyllables","minLength","maxLength" — optional bounds
//            are OMITTED when unset, never sent as null.
// response: {"results":[{word,syllables,stress,score,kind}...],
//            "dictionaryLoaded":bool} (schemaVersion optional; if
//            present it must be 2). Plugin shape-validates every
//            candidate (kind in perfect|multisyllabic|slant|assonance)
//            and resolves only {results, dictionaryLoaded} to JS.
```

At lane-5 verification time lane 2's `jni_bridge.cpp` already exported
exactly these three symbols with these signatures (plus an extra
`validatePronunciation(jstring)->jboolean` that Kotlin does not declare —
harmless, unused; override validation is done in Kotlin/TS, §5).

## 3. Dictionary asset (lazy, once, never crashes)

- First `analyzeText`/`rhymeSearch` call (bridge thread) reads
  `assets/cmudict.tsv` once (double-checked locking, `@Volatile` flags),
  caps the read at 256 MB as a corrupt-asset sanity ceiling only (no
  product size limit; the landed asset is ~3.6 MB), and passes the raw
  bytes to `nativeSetDictionary`.
- Missing/unreadable/empty/oversized asset, `nativeSetDictionary`
  returning false, or it throwing: `dictionaryLoaded` stays false, the
  attempt is not retried, and analysis proceeds — the C++ core serves
  the heuristic shape with `dictionaryLoaded:false`. No crash path.
- If the `.so` itself is unloadable, analyze/rhyme reject
  `NATIVE_UNAVAILABLE` (M0 behavior); CRUD/overrides/saved/share/pick
  keep working.
- Overrides in requests: when the JS caller **omits** `overrides`, the
  plugin injects the stored SQLite overrides; when present (even `{}`),
  exactly those are sent. TS fallback mirrors this with localStorage.

## 4. SQLite migration (M0-safe)

`versopad.db` `DB_VERSION` 1 → 2. `onUpgrade(old<2)` and fresh
`onCreate` share `createM1Tables`:

```sql
CREATE TABLE IF NOT EXISTS overrides (
    word TEXT PRIMARY KEY, phonemes TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS saved_words (
    word TEXT PRIMARY KEY, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_saved_words_created_at
    ON saved_words(created_at DESC);
```

Purely additive; `documents` is never altered/dropped, `onDowngrade`
stays a no-op. Ordering: overrides by `word ASC`; saved words
`created_at DESC, word ASC` (re-adding a word refreshes its timestamp
and moves it to the front; same in TS fallback). Entry caps: 10,000
overrides / 10,000 saved words (adding a *new* entry past the cap
rejects `INVALID_ARGUMENT`; replacing/removing always works).

## 5. Validation (identical in Kotlin and TS, strict types)

Raw-JSON type checks in Kotlin (numbers/booleans/null are rejected, not
coerced); same checks in TS. Lengths are UTF-16 code units both sides.

| Field | Rule |
|---|---|
| word (override/saved/rhyme) | trimmed, lowercased, `^[a-z]+('[a-z]+)*$`, ≤64 chars |
| phonemes | uppercased, single-spaced ARPABET tokens (15 vowels/24 consonants), stress 0/1/2 on vowels only, ≥1 vowel, 1–64 tokens |
| overrides map | object, ≤10,000 entries, keys/values validated as above, duplicate-after-normalization rejected |
| strictness | number, finite, 0–1, default 0.7 (NaN rejected) |
| limit | integer 1–500, default 50 |
| min/maxSyllables | integer 0–50, min ≤ max |
| min/maxLength | integer 1–64, min ≤ max |
| filename | trimmed, plain name (no `/`, `\`, control chars, `.`/`..`), ≤255 |
| mimeType | `type/subtype` (+ optional `;k=v` params, stripped for the intent), lowercased |
| share text | string ≤16,000,000 chars |
| M0 fields | unchanged (title ≤500 trimmed, text/bodyText ≤2,000,000, bodyJson ≤16,000,000, id 1–256) |

Error codes: `NOT_FOUND`, `INVALID_ARGUMENT`, `NATIVE_UNAVAILABLE`,
`NATIVE_ERROR`, `STORAGE_ERROR` (SQLite), `BUSY` (picker already open),
`FILE_TOO_LARGE` (>10 MiB picked file), `INVALID_FILE` (not UTF-8 /
unopenable), `READ_ERROR`, `PICK_UNAVAILABLE`. TS fallback throws
`VersoPadBridgeError` with the same codes (`STORAGE_CORRUPT` /
`STORAGE_FULL` for localStorage, as in M0).

## 6. Share / pick (native)

- `shareText({filename,mimeType,text})`: writes UTF-8 to
  `cacheDir/shared/<filename>` (canonical-parent checked), shares via
  `ACTION_SEND` + FileProvider URI + `ClipData` + read-grant flag,
  chooser launched on the UI thread. File (not `EXTRA_TEXT`) so large
  exports don't hit the Binder limit. Resolves `{shared:true}` once the
  chooser is launched — Android gives no completion signal — and
  `{shared:false}` if the write/launch fails. Validation still rejects.
- `pickTextFile()`: `ACTION_OPEN_DOCUMENT` + `CATEGORY_OPENABLE`,
  `type */*` with `EXTRA_MIME_TYPES`
  (text/plain, text/markdown, text/x-markdown, application/json),
  launched via Capacitor `startActivityForResult` with an
  `@ActivityCallback` (`pickTextFileResult`). Cancel/no-URI →
  `{cancelled:true}`. Otherwise reads on a worker thread: display name
  + declared size from `OpenableColumns`, hard 10 MiB cap enforced
  while streaming (declared size alone is not trusted), strict UTF-8
  decode (BOM stripped), name reduced to a basename ≤255 chars.
  A second concurrent pick rejects `BUSY` (also guarded in TS).

## 7. TS bridge API + browser fallback

Envelopes unwrapped, M0 shapes preserved, object-or-scalar overloads
where the UI adapter might use either:

```ts
analyzeText(text, options?) / analyzeText({text, strictness?, overrides?})
  : Promise<TextAnalysis>            // v2 shape always
rhymeSearch({word, strictness?, limit?, minSyllables?, maxSyllables?,
             minLength?, maxLength?, overrides?})
  / rhymeSearch(word, options?)      : Promise<{results, dictionaryLoaded}>
listOverrides()                      : Promise<PronunciationOverrides>
setOverride(word, phonemes) / setOverride({word, phonemes})
deleteOverride(word) / deleteOverride({word})
listSavedWords() / addSavedWord(word|{word}) / removeSavedWord(word|{word})
  : Promise<string[]>
shareText({filename, mimeType, text}): Promise<boolean>
pickTextFile()                       : Promise<{cancelled:true} |
                                              {cancelled:false,name,text}>
```

Also exported: `validateWord`, `validatePhonemes`, `isValidPhonemes`,
`normalizeWord` (lowercase + strip outer apostrophes, matches C++),
`ARPABET_VOWELS/CONSONANTS`, all limit constants, storage keys
(`versopad.overrides.v1`, `versopad.savedWords.v1`).

Fallback honesty: no dictionary in the browser, so `analyzeText`
returns the v2 shape from the contract heuristic
(`dictionaryLoaded:false`, `rhymeGroup:-1`, `rhymeKind:"none"`,
`rhymeGroupCount:0`; `stress` is whole-line digits, override words use
their ARPABET syllables/stress and don't mark the line estimated) and
`rhymeSearch` returns `{results:[], dictionaryLoaded:false}` after full
validation. `shareText` uses `navigator.share` (AbortError → false, no
silent clipboard copy), else clipboard, else false. `pickTextFile`
uses a hidden `<input type=file>` (change/cancel events, same 10 MiB /
strict-UTF-8 / BOM rules); no DOM → `{cancelled:true}`. Native responses
are shape-checked (`INVALID_RESPONSE` on mismatch), including v2
analysis fields and rhyme candidates.

## 8. Verification (honest)

- **TypeScript**: `npx tsc --noEmit` clean (whole project, incl. other
  lanes' landed files).
- **TS fallback smoke** (own vitest file in `/tmp`, 6 tests, all pass):
  v2 heuristic shape + stored-vs-explicit-`{}` overrides, override CRUD
  + ARPABET rejections (unknown phoneme, no vowel, consonant stress,
  multi-word), saved-word add/remove/validation, rhyme fallback +
  strictness/bounds/limit/duplicate-override rejections, share/pick
  honest false/cancelled in Node + filename/MIME rejections, corrupt
  overrides storage → `STORAGE_CORRUPT`.
- **Existing `tests/bridge.test.ts`**: 48 pass; the 39 golden-vector
  cases fail **only** on the expected v1→v2 shape change
  (schemaVersion 2, dictionaryLoaded/rhymeGroupCount, per-line
  endWord/stress/estimated/rhymeGroup/rhymeKind) — counts/syllables
  identical. Lane 7's updated vectors/tests should close this; lane 5
  does not own `tests/**`.
- **Kotlin**: Gradle `compileDebugKotlin` could not run — another
  lane's build held the Gradle journal-cache lock
  (`Timeout waiting to lock journal cache`, owner PID alive); not
  retried against the lock. Instead the three canonical `.kt` files
  were compiled directly with the Kotlin 2.4.10 embeddable compiler
  (JDK 21) against `android.jar` (API 37) + the real Capacitor
  `classes.jar` + AndroidX transform jars: **exit 0, no warnings**
  after fixing one unnecessary-`!!` warning. `javap` confirmed the JNI
  declarations in §2. This proves syntax/types against the real APIs;
  the full AGP build + on-device share/pick/dictionary behavior remain
  the coordinator's integration/device checks.
- **Migration SQL**: simulated in sqlite3 — v1 schema + document row →
  v2 statements (run twice, idempotent) → document preserved,
  overrides/saved-words CRUD + ordering + re-add-to-front verified.
- **Identical copies**: `diff -r native/kotlin/... android/.../java/...`
  clean (excluding `MainActivity.java`).

## 9. Coordinator notes

1. No manifest/gradle changes needed from this lane. Plugin
   registration in `MainActivity` is unchanged and sufficient;
   `@ActivityCallback` launchers are registered by Capacitor itself.
2. `cmudict.tsv` was present in assets (~3.6 MB) at verification; if it
   is ever absent the app still runs heuristic-only (§3).
3. UI lane's `m1Bridge.ts` adapter shapes match §7 exactly
   (`analyzeText(text, options)`, scalar `setOverride(word, phonemes)`,
   etc.), so its retry fallbacks should never trigger; it can be
   tightened to direct calls at integration.
4. `shared:true` means "chooser launched", not "share completed" —
   UI copy should not claim the file was sent.
