# VersoPad Shared Contract v1 (coordinator-owned, 2026-12-28)

All lanes implement against this. Changes only via coordinator.

## Document model (canonical, ours)
```json
{ "schemaVersion": 1, "id": "string (uuid)", "title": "string",
  "bodyJson": "string (ProseMirror doc JSON, serialized)",
  "bodyText": "string (plain text, paragraphs joined by \\n)",
  "createdAt": 0, "updatedAt": 0 }
```
Timestamps: epoch milliseconds. bodyText is derived from bodyJson on save
(TS side) and is the analysis/search source. List view returns summaries:
`{id,title,updatedAt,wordCount}` (wordCount computed in Kotlin from bodyText
or stored column — lane 5 decides, contract shape fixed).

## Native plugin interface (Capacitor plugin name: "VersoPadNative")
TS bridge: `src/native/bridge.ts` (lane 5) exposes typed functions and a
real localStorage fallback for browser dev (same semantics, not a mock).
- listDocuments(): Promise<{documents: Summary[]}>
- createDocument({title}): Promise<{document: Document}>
- loadDocument({id}): Promise<{document: Document}>
- saveDocument({id,title,bodyJson,bodyText}): Promise<{document: Document}>
- deleteDocument({id}): Promise<{deleted: boolean}>
- analyzeText({text}): Promise<{analysis: Analysis}>
Validation: ids/titles/text must be strings; title trimmed, max 500 chars;
text max 2,000,000 chars; unknown id -> reject with code "NOT_FOUND".

## Analysis contract (C++ core, Python reference, identical results)
Request: `{"schemaVersion":1,"text":"..."}`
Result:
```json
{ "schemaVersion":1, "lineCount":0, "wordCount":0, "charCount":0,
  "totalSyllables":0,
  "lines":[{"index":0,"text":"...","wordCount":0,"syllables":0}] }
```
Lines split on \n (a trailing \n does not create an extra empty line;
empty text = 0 lines, all counts 0). Words = maximal runs of [A-Za-z']
containing at least one letter. charCount = Unicode code points of text
(C++: count UTF-8 code points; Python: len(str)).

### Syllable heuristic (original, deterministic — implement exactly)
For each word: lowercase, keep a-z only (drop apostrophes). If empty: 0.
If length <= 3: 1. Else:
1. Count vowel groups: maximal runs of [aeiouy].
2. If word ends with 'e' and not with 'le' preceded by a consonant
   (i.e. not regex [^aeiouy]le$), subtract 1 (silent e).
3. If word ends with 'ed' and the letter before 'ed' is not 't' or 'd',
   subtract 1. (Apply after step 2; both may not double-subtract below 1.)
   Note: words ending 'ed' don't end with 'e', so no conflict.
4. If word ends with 'es' and letter before 'es' not in [sxz] and not
   ending 'ches'/'shes', subtract 1.
5. Minimum 1.
Known-imperfect heuristic, labeled "estimated syllables" in UI. M1 replaces
with CMUdict-backed engine; contract shape stays.

## File ownership (disjoint lanes)
- Coordinator: docs/CONTRACT.md, src/contract.ts, integration, android/
  generation (cap add), final build + verification.
- L1 Toolchain: ~/workspace/android-tools/ (JDK21), ~/workspace/android-sdk/
  (platform 37, build-tools), report only. No project files except
  docs/lanes/L1-toolchain.md.
- L2 Web scaffold: package.json, package-lock.json, vite.config.ts,
  tsconfig*.json, index.html, capacitor.config.ts, src/main.tsx,
  src/vite-env.d.ts, .gitignore. Must NOT run cap add android.
- L3 UI: src/App.tsx, src/design/**, src/screens/**, src/components/**,
  src/icons.tsx. Consumes bridge + editor via contract types.
- L4 Editor: src/editor/** (ProseMirror schema, component, autosave hook,
  text extraction). Exports documented in docs/lanes/L4-editor.md.
- L5 Kotlin+bridge: src/native/bridge.ts,
  native/kotlin/com/coldakoda/versopad/** (plugin + SQLite helper),
  docs/lanes/L5-kotlin.md (integration notes: manifest/gradle needs).
- L6 C++ core: native/cpp/** (analysis.h/.cpp, jni bridge .cpp,
  CMakeLists.txt), docs/lanes/L6-cpp.md.
- L7 Python+tests: reference/** (python reference + golden vectors JSON),
  tests/** (TS unit tests), native/cpp/tests/** (host test main),
  docs/lanes/L7-tests.md.
- L8 Docs/QA: README.md, ARCHITECTURE.md, CONTEXT.md, CHANGELOG.md,
  LICENSES.md, scripts/verify-apk.sh. STATE.md updated by coordinator
  after integration using L8 input.

## App identity
Name VersoPad, package com.coldakoda.versopad, versionName 0.1.0,
versionCode 1, minSdk 26, target/compile SDK 37, debug signing only.
