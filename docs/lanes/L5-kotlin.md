# L5 — Kotlin native plugin + SQLite + TS bridge (integration notes)

Implements the "VersoPadNative" plugin interface from `docs/CONTRACT.md`
exactly. Coordinator: follow §2–§4 after `cap add android`.

## 1. Files delivered

| File | Role |
|---|---|
| `native/kotlin/com/coldakoda/versopad/VersoPadNativePlugin.kt` | Capacitor plugin (`@CapacitorPlugin(name = "VersoPadNative")`), validation, envelopes, rejection codes |
| `native/kotlin/com/coldakoda/versopad/DocumentStore.kt` | `SQLiteOpenHelper` (`versopad.db`, v1), CRUD, word counting, synchronized access |
| `native/kotlin/com/coldakoda/versopad/NativeCore.kt` | `object` loading `libversopad_core.so`, `external fun analyzeText(String): String` |
| `src/native/bridge.ts` | Typed TS API (envelopes unwrapped) + localStorage fallback with identical semantics for browser dev |

No extra dependencies: Kotlin side uses only Android framework + `org.json`
(built into Android) + Capacitor classes. TS side uses only
`@capacitor/core` and `src/contract.ts`.

## 2. Copy Kotlin into the Android project

```sh
mkdir -p android/app/src/main/java/com/coldakoda/versopad
cp native/kotlin/com/coldakoda/versopad/*.kt \
   android/app/src/main/java/com/coldakoda/versopad/
```

Package is already `com.coldakoda.versopad`; no edits needed after copying.
Keep the copies in sync if either side changes (or symlink during dev —
but a real copy is what ships, so prefer copy + re-copy on change).

## 3. Register the plugin in MainActivity

Capacitor requires `registerPlugin` **before** `super.onCreate(...)`.
Default generated `MainActivity.java`
(`android/app/src/main/java/com/coldakoda/versopad/MainActivity.java`):

```java
package com.coldakoda.versopad;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(VersoPadNativePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
```

(No import needed for the plugin — same package.) If MainActivity is ever
converted to Kotlin, the equivalent is `registerPlugin(VersoPadNativePlugin::class.java)`
before `super.onCreate(savedInstanceState)`.

## 4. Gradle: Kotlin + CMake wiring (coordinator)

### 4a. Kotlin Android plugin — check first

Capacitor's generated Android project may or may not already apply the
Kotlin plugin to the app module. Check `android/app/build.gradle` for
`apply plugin: 'kotlin-android'` (or `id 'org.jetbrains.kotlin.android'`).
If absent, add it — Kotlin version must be compatible with the AGP version
Capacitor 9.2.1 pins; use the `kotlinVersion` from `android/variables.gradle`
if defined there, otherwise pick a current stable 2.x and verify the build:

```gradle
// android/build.gradle (project level), inside buildscript { dependencies { } }
classpath "org.jetbrains.kotlin:kotlin-gradle-plugin:$kotlinVersion"

// android/app/build.gradle
apply plugin: 'kotlin-android'

android {
    compileOptions {
        sourceCompatibility JavaVersion.VERSION_17
        targetCompatibility JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = '17'   // must match compileOptions above
    }
}

dependencies {
    implementation "org.jetbrains.kotlin:kotlin-stdlib:$kotlinVersion"
}
```

(If the template already sets Java 21 compile options, use 21 in both
places instead — the rule is only that `jvmTarget` matches.)

### 4b. CMake / externalNativeBuild (C++ core, lane 6)

The Kotlin side loads library name **`versopad_core`**, so lane 6's
`CMakeLists.txt` must contain `add_library(versopad_core SHARED ...)`
(producing `libversopad_core.so`). Wire it in `android/app/build.gradle`:

```gradle
android {
    defaultConfig {
        externalNativeBuild {
            cmake {
                cppFlags ""
                // arguments "-DANDROID_STL=c++_shared"  // only if L6 needs it
            }
        }
        // Optional: limit ABIs for a smaller debug APK. Note10+ is arm64;
        // keep x86_64 if an emulator build is wanted.
        // ndk { abiFilters 'arm64-v8a' }
    }
    externalNativeBuild {
        cmake {
            // Path is relative to android/app/. Adjust if L6's CMakeLists
            // lands elsewhere; canonical location per contract ownership:
            path file("../../native/cpp/CMakeLists.txt")
            version "3.22.1"   // must match an installed SDK CMake version
        }
    }
}
```

Requires the Android NDK + CMake installed in the SDK (lane 1 toolchain);
AGP downloads them via SDK manager if licenses are accepted and network
allows, otherwise install explicitly. If the `.so` is missing at runtime,
the app does **not** crash: `analyzeText` rejects with code
`NATIVE_UNAVAILABLE` and document CRUD keeps working.

## 5. JNI contract with lane 6 (must match exactly)

`NativeCore` is a Kotlin `object`, so `analyzeText` is an **instance**
native method on the singleton. The C++ side must export:

```cpp
extern "C" JNIEXPORT jstring JNICALL
Java_com_coldakoda_versopad_NativeCore_analyzeText(
    JNIEnv* env, jobject thiz, jstring requestJson);
```

- Second parameter is `jobject` (the `NativeCore.INSTANCE` singleton),
  **not** `jclass` — that would only be correct with `@JvmStatic`, which
  we deliberately do not use.
- Input: contract request JSON string `{"schemaVersion":1,"text":"..."}`.
- Output: contract result JSON string (see CONTRACT.md "Analysis
  contract"). The plugin parses it with `org.json`, verifies
  `schemaVersion == 1`, and resolves `{ analysis: <parsed object> }`.
  Malformed JSON or wrong schemaVersion → rejection code `NATIVE_ERROR`.
- Verified against compiled bytecode: `public final native java.lang.String
  analyzeText(java.lang.String)` on `com.coldakoda.versopad.NativeCore`.

## 6. Permissions / manifest

**None.** No `<uses-permission>`, no extra manifest entries, no providers.
The SQLite database (`versopad.db`) lives in app-private internal storage
via `SQLiteOpenHelper`. Nothing in this lane touches network, files
outside the sandbox, or other apps.

## 7. Behavior details (both native and browser-dev paths, identical)

- **Validation** (TS bridge *and* Kotlin plugin, same rules/limits):
  ids/titles/text/body fields must be strings (checked against the raw
  JSON payload in Kotlin, so JS numbers/objects are rejected, not coerced);
  title is trimmed, max 500 chars (empty-after-trim title is allowed);
  `text`/`bodyText` max 2,000,000 chars; `bodyJson` max 16,000,000 chars
  (serialized ProseMirror JSON is larger than its plain text); id non-empty,
  max 256 chars. Lengths are UTF-16 code units on both sides
  (JS `.length` == Kotlin `String.length`). Violations reject/throw with
  code `INVALID_ARGUMENT`.
- **Unknown id**: `loadDocument`/`saveDocument` reject with code
  `NOT_FOUND` (save is not upsert). `deleteDocument` resolves
  `{ deleted: false }` instead of rejecting.
- **createDocument** returns a document with a fresh UUID,
  `bodyJson = {"type":"doc","content":[{"type":"paragraph"}]}` (empty
  ProseMirror doc — `EMPTY_BODY_JSON`, identical constant in Kotlin and
  TS; **L4/coordinator: confirm the editor accepts this as its empty
  state**), `bodyText = ""`, `createdAt == updatedAt == now` (epoch ms).
- **saveDocument** preserves `createdAt`, stamps `updatedAt`, recomputes
  `wordCount` from `bodyText` (contract word definition: maximal runs of
  `[A-Za-z']` containing at least one letter) and stores it in the
  `word_count` column.
- **listDocuments** ordering: `updatedAt DESC, createdAt DESC, id ASC`
  (deterministic tie-breaks; same comparator in the TS fallback).
- **analyzeText**: native path delegates to the C++ core; browser path
  runs `analyzeTextLocal` in `bridge.ts`, an exact implementation of the
  contract syllable heuristic (also exported: `estimateSyllables`,
  `countWords`, `extractWords` for tests/UI).
- **Threading**: plugin methods run on Capacitor's bridge thread;
  `DocumentStore` serializes all operations on an internal lock.
- **Schema/migrations**: `documents(id TEXT PK, title TEXT, body_json TEXT,
  body_text TEXT, word_count INTEGER, created_at INTEGER,
  updated_at INTEGER)` + index on `updated_at DESC`. `onUpgrade` is an
  additive-only stub; `onDowngrade` is a no-op. Neither ever drops data.
- **Browser fallback storage**: `localStorage` key `versopad.documents.v1`
  (JSON array of records incl. `wordCount`). Corrupt stored JSON throws
  code `STORAGE_CORRUPT` rather than silently overwriting user writing;
  quota failures throw `STORAGE_FULL`. If `localStorage` is unavailable
  entirely (non-browser test runs), an in-memory store with the same
  semantics is used.
- **TS API** (`src/native/bridge.ts`, envelopes unwrapped):
  `listDocuments(): Promise<DocumentSummary[]>`,
  `createDocument(title): Promise<VersoDocument>`,
  `loadDocument(id): Promise<VersoDocument>`,
  `saveDocument({id,title,bodyJson,bodyText}): Promise<VersoDocument>`,
  `deleteDocument(id): Promise<boolean>`,
  `analyzeText(text): Promise<TextAnalysis>`.
  Native responses are shape-checked before being handed to the UI
  (`INVALID_RESPONSE` on mismatch). Plugin rejections pass through with
  their `code` property intact; locally thrown errors are
  `VersoPadBridgeError` with the same `code` values.

## 8. Verification done in this lane (honest limits)

- **Kotlin**: no `android/` project exists yet, so no real AGP build.
  The three `.kt` files were compiled cleanly (exit 0, no warnings) with
  the Kotlin 1.9.22 compiler from the local Gradle distribution against
  hand-written stubs mirroring the real `android.*`, `org.json`, and
  Capacitor (`Plugin`, `PluginCall`, `JSObject`, `JSArray`,
  `@CapacitorPlugin`, `@PluginMethod`) API signatures used. This proves
  syntax + type correctness against those signatures; it does not prove
  the real Capacitor 9.2.1 artifacts match the stubs — first real build
  is the coordinator's integration step. Stub sources were scratch in
  `/tmp`, not committed.
- **TypeScript**: `node_modules` does not exist yet (lane 2 in flight), so
  no `tsc` typecheck. `bridge.ts` + `contract.ts` were executed under
  Node 24 type-stripping with a stubbed `@capacitor/core`
  (`isNativePlatform() === false`, so the fallback path ran): syllable
  heuristic spot-checks (table/able/make/walked/wanted/boxes/watches/
  rhythm/beautiful/queue/…), word definition incl. apostrophe-only runs,
  line splitting (trailing newline, blank lines, empty text), Unicode
  code-point `charCount`, full CRUD round-trip, `NOT_FOUND` semantics,
  and validation limits all passed. Re-run a real `tsc --noEmit` once
  lane 2 lands.
