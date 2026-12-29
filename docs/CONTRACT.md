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

## M1 addendum — Contract v2 (coordinator, 2026-12-28, Jane away session)

Deadline discipline: feature freeze 16:25 EST, verified checkpoint by
17:00 EST. Regression: M0 tests stay green; old documents still open.

### Sections (document bodyJson v2, storage schemaVersion stays 1)
ProseMirror doc content is now `section+`. Section node attrs:
`{id:string, kind:SectionKind, label:string}`; content `block+`
(paragraph/heading as M0). SectionKind = verse|hook|chorus|bridge|
intro|outro|adlibs|notes. Migration: docFromJson wraps M0 top-level
blocks in one section {kind:"verse",label:"Verse 1"}; never throws.
bodyText = lyric lines only (paragraphs joined \n, sections separated
by one blank line; section labels NOT in bodyText, so analysis/bar
counts stay clean). Export reads sections from bodyJson.
Editor exports (lane 4): `getSections(bodyJson): SectionInfo[]`
{id,kind,label,startLine,lineCount}; VersoEditorHandle
{addSection(kind),moveSection(id,dir:-1|1),setSectionKind(id,kind),
scrollToSection(id),undo(),redo(),findReplace(q,r,all):number};
props add optional rhymeGroups:(number|null)[] (per bodyText line),
focusMode?:boolean; onChange(bodyJson,bodyText,sections).

### Dictionary asset
`android/app/src/main/assets/cmudict.tsv`: UTF-8 lines
`word<TAB>PHONEME PHONEME...` ARPABET with stress digits on vowels,
lowercase words, alternate pronunciations as repeated lines, sorted.
Compiled by reference/ tooling from CMUdict (license verified +
recorded in LICENSES.md by lane 1/8). No size limit. Kotlin reads the
asset once and passes bytes to C++ `setDictionary`; absent/invalid
dictionary => dictionaryLoaded:false + M0 heuristic fallback, labeled
estimated. Never crash on bad data. The web layer (FlowView internal
rhyme, J3) fetches the same dictionary as `/cmudict.tsv` (+
`/cmudict-LICENSE.txt`): the vite plugin in vite.config.ts emits both
into dist/ from this canonical Android asset at build time and serves
them in dev — there is no second committed copy to drift (unlike
public/wordnet.tsv, whose only copy is the public one), and Capacitor
sync carries dist/cmudict.tsv into the APK web assets.

### Analysis v2 (C++ core + Python reference, identical semantics)
analyzeText({text, strictness?=0.7, overrides?}) where overrides is
{word:"K AE1 T"} ARPABET. Result schemaVersion:2 adds
dictionaryLoaded, rhymeGroupCount; each line adds endWord (lowercase,
"" if none), stress (digits per syllable, unknown words use 0s),
estimated (true if any word fell back to heuristic), rhymeGroup
(-1 none, else stable group id), rhymeKind
perfect|multisyllabic|slant|assonance|none.
Rhyme tail = phonemes from last primary-stressed vowel (else last
vowel) to end. Perfect: tails identical. Multisyllabic: perfect and
tail spans >1 vowel. Slant: stressed vowel equal and final consonant
equal (or both end in vowel) but tails differ. Assonance: stressed
vowel equal only. Strictness gates kinds: >=0.85 perfect/multi only;
>=0.5 +slant; <0.5 +assonance. Groups formed among line end words
(pairwise best kind; deterministic order by first occurrence).
Syllables/stress from dictionary first pronunciation (overrides win);
unknown word = M0 heuristic syllables, stress 0s, estimated:true.

rhymeSearch({word,strictness?=0.7,limit?=50,minSyllables?,maxSyllables?,
minLength?,maxLength?,overrides?}) ->
{results:[{word,syllables,stress,score,kind}],dictionaryLoaded}
score: perfect 1, multisyllabic 1, slant 0.75, assonance 0.55;
sort by kind rank desc (multisyllabic > perfect > slant >
assonance), then shared-tail strength desc (tail phonemes shared
with the query — the longer of the run from the tail start and
the run from the word end, base phonemes, stress ignored, max
over pronunciation pairs achieving the best kind; kind dominates,
so a lower-kind pair sharing more tail never outranks a higher
kind), then syllable closeness to the query's first
pronunciation, then alphabetical. (J1; subsumes the old
score-desc sort, which interleaved multisyllabic/perfect by
spelling.)
Exclude the query word itself. Unknown query word with no override:
results [] (honest, no guessing).

### Bridge additions (lane 5, native + real TS fallback)
listOverrides():{overrides:Record<string,string>}
setOverride({word,phonemes}):{overrides}  (validate ARPABET tokens)
deleteOverride({word}):{overrides}
listSavedWords():{words:string[]}; addSavedWord({word}):{words};
removeSavedWord({word}):{words}
shareText({filename,mimeType,text}):{shared:boolean}
pickTextFile():{cancelled:true}|{cancelled:false,name:string,text:string}
Native: SQLite tables overrides(word,phonemes), saved_words(word,
createdAt) additive migration; share via ACTION_SEND chooser; pick via
ACTION_OPEN_DOCUMENT + activity result; dictionary asset init lazy.
TS fallback: localStorage same semantics; rhymeSearch fallback returns
dictionaryLoaded:false, results:[] (honest; native engine required).

### Export/import (lane 6, src/export/**)
serializeTxt(doc), serializeMarkdown(doc), serializeJsonBackup(docs),
parseImport(name,text): {kind:"txt"|"markdown"|"json", documents:
{title,bodyJson,bodyText}[]} — sections preserved in MD as
`## [Verse] label` headings and in JSON exactly; TXT uses
`[Verse]` label lines. Round-trip tests required. Import never
overwrites existing documents (always creates new).

### Lane ownership M1 (disjoint)
L1 dictionary: reference/cmudict_compile.py, android/app/src/main/
assets/cmudict.tsv, docs/lanes/L1-dictionary.md (license evidence).
L2 C++ engine: native/cpp/** except tests/, docs/lanes/L2-cpp-rhyme.md.
L3 UI: src/App.tsx, src/design/**, src/screens/**, src/components/**,
src/icons.tsx, docs/lanes/L3-ui-m1.md.
L4 Editor: src/editor/**, docs/lanes/L4-editor-m1.md.
L5 Kotlin+bridge: src/native/bridge.ts, native/kotlin/**,
android/app/src/main/java/**, AndroidManifest if needed,
docs/lanes/L5-kotlin-m1.md. (Coordinator copies nothing; lane edits
both canonical + integrated Kotlin copies, keeps them identical.)
L6 Export: src/export/**, tests/export.test.ts, docs/lanes/L6-export.md.
L7 Python+tests: reference/analysis_reference.py, reference/
golden_vectors*.json, tests/** except export.test.ts,
native/cpp/tests/**, docs/lanes/L7-tests-m1.md.
L8 Docs/QA: README/ARCHITECTURE/CONTEXT/CHANGELOG/LICENSES,
scripts/verify-apk.sh, version bump files (package.json,
android/app/build.gradle versionName 0.2.0/versionCode 2),
docs/lanes/L8-docs-m1.md. STATE.md coordinator at integration.
Coordinator: CONTRACT.md, src/contract.ts, integration, build, push.

## Tonight addendum — Contract v3 universal (coordinator, 2026-12-28 ~15:25 EST)
Jane: ALL milestones M1-M9 together, capabilities universal across
document types, quality gate over breadth. Checkpoints 16:00, 17:00,
18:00, 18:45, 20:28, 22:00 EST (APK+push each, auto-approved).
M9 release prep only (keystore/password from Jane via secure entry).

Universal model: DocumentType = song|novel|poem|screenplay|journal|
general. Every document has docType + metadata JSON {bpm?,key?,
timeSignature?,goalWords?,tags?:string[],folder?,private?:boolean,
crypto?:{salt,iv,iterations}} stored additively (SQLite columns
doc_type/metadata, defaults song/{}; M0/M1 docs keep opening).
SectionKind expands additively: + chapter|scene|stanza|act|part.
Specialist defaults per type (song: verse/hook; novel: chapter/scene;
poem: stanza; screenplay: scene/act; journal: entry=notes section;
general: part) — same section engine everywhere.
Private/journal encryption: bodyJson/bodyText encrypted in TS via
WebCrypto AES-GCM, key from passphrase PBKDF2-SHA256 210k iterations,
salt/iv in metadata, stored title "Private entry", unlock in-memory
only, wrong passphrase = clean error, never plaintext fallback.

Streams (disjoint files; coordinator wires shared screens):
S1 WordLab/flow M2: src/wordlab/**, src/components/FlowView.tsx,
  WordNet asset+compiler if license verified (else original
  alliteration/phrase modes only), tests/wordlab.test.ts.
S2 Music/audio M3: src/audio/**, src/components/PerformanceStrip.tsx,
  tests/audio.test.ts. Metronome/beat loop/waveform/recorder pinned
  to section id; audio blobs IndexedDB (native files later).
S3 Board/binder M4: src/board/**, src/components/BoardView.tsx,
  tests/board.test.ts. Universal board/binder/tags/goals/characters.
S4 Screenplay M5: src/screenplay/**, tests/screenplay.test.ts.
  Fountain parse/generate round-trip, element detection, scene list.
S5 Journal/crypto M6: src/journal/**, src/components/JournalHome.tsx,
  tests/journal.test.ts. Calendar/tags/prompts/encryption.
S6 Creative M7: src/creative/**, src/components/CommandPalette.tsx,
  tests/creative.test.ts. Snapshots/branching model, idea inbox,
  creative clipboard, presentation mode data.
S7 Export/release M8/M9: src/export/docx.ts,pdf.ts,epub.ts (original
  generators), tests/export-formats.test.ts, docs/RELEASE.md,
  android release config (R8, external signing props, NO keystore).
S8 Core/QA/docs: src/contract.ts support, src/native/bridge.ts,
  native/kotlin/**, android java copies, docs (README/ARCH/CONTEXT/
  CHANGELOG/LICENSES), version bumps, tests/core-v3.test.ts.
Coordinator: CONTRACT, shared screen wiring at checkpoints, builds,
STATE, commits, pushes. Streams must not edit shared screens/bridge.
