# Integration wiring spec (coordinator, 2026-12-28 ~15:35 EST)

All stream modules are built + unit-tested; this phase wires them into the
shared screens. Three file-disjoint integration lanes. Read the lane docs
(docs/lanes/S*.md) for exact props/APIs of the components you wire.

## Cross-lane contracts (binding)

1. **Private session**: `App.tsx` creates ONE `PrivateDocumentSession`
   (src/journal/session.ts) via useRef and passes it as prop
   `privateSession` to both LibraryScreen and CanvasScreen. App locks all
   on `visibilitychange` hidden and Capacitor `appStateChange` inactive.
   Canvas routes open/save/export/import of private docs through the
   session helpers (prepareOpen/prepareSave/exportGuard/prepareExport);
   plaintext of a private doc NEVER reaches analysis, snapshots, clips,
   entities, inbox, or export unless unlocked + explicit user action.
   Stored title stays "Private entry"; unlock is in-memory only.
2. **Binary share**: bridge gains
   `shareFile(input: {filename: string; mimeType: string; base64: string}): Promise<{shared: boolean}>`
   (I3 implements native + web-download fallback). Canvas export menu and
   take export use it. Text share keeps using existing shareText.
3. **Section kinds v3**: contract `SectionKind` widens additively to include
   chapter/scene/stanza/act/part (I3); editor schema/operations accept them
   with labels. Canvas new-section menu is docType-aware using
   `DEFAULT_SECTION_KIND_BY_DOC_TYPE` (bridge) + sensible kind sets per type
   (song: verse/hook/chorus/bridge/intro/outro/adlibs/notes; novel:
   chapter/scene/part/notes; poem: stanza/notes; screenplay: scene/act/part/notes;
   journal: notes; general: notes/chapter). Existing M1 behavior unchanged.
4. **Metadata**: summaries/documents carry docType + metadata (bridge v3).
   Autosave either omits docType/metadata (preserve) or sends the full
   current metadata object (replace wholesale) — never a partial merge.
   Metadata edits (bpm/key/timeSignature/goalWords/tags/folder) save
   immediately with full object.
5. **Private guards in UI**: for private docs omit snapshot/clip/entity
   write callbacks and pass `privateDocumentWarning` where panels support
   it; EntityPanel `isPrivateDocument`; BinderPanel shows Private badge
   from metadata.private.
6. **WordNet**: Word Lab thesaurus modes lazy-load via
   `loadWordNetLexicon()` on first open of a thesaurus mode; related-word
   lists use limit > 50. Honest loading/error state, no fake results.
7. **Design**: graphite/amber identity, own SVG icons (src/icons.tsx —
   add icons there only if your lane owns it; I2 owns icons additions),
   auto-hiding chrome behavior from M1 preserved, reduced-motion respected.
   No external assets, no new dependencies without license check + LICENSES.
8. **Regression**: M0/M1 flows unchanged for song docs. Full vitest suite
   green at lane end except failures in other lanes' files (report them).

## Lane ownership

- **I1 Library/App**: src/App.tsx, src/screens/LibraryScreen.tsx,
  src/components/DocumentCard.tsx, new src/screens/libraryWiring.ts,
  tests/wiring-library.test.ts, docs/lanes/I1-library.md.
  Scope: docType creation picker (6 types, specialist defaults/titles),
  BinderPanel as library organization (folders/tags/search/group; persist
  via metadata edits), JournalHome entry (journal docs + prompts + streak),
  InboxPanel (capture/convert to any docType), command palette (open doc,
  new doc per type, jump to journal/inbox), private doc creation flow
  (passphrase set → encrypted create via session helpers; locked docs open
  into Canvas which prompts unlock), import (existing + Fountain .fountain
  → screenplay doc via S4 mapping; JSON private backup import re-encrypts
  under new id via session).
- **I2 Canvas**: src/screens/CanvasScreen.tsx, src/components/WordLab.tsx,
  src/icons.tsx, new src/screens/canvasWiring.ts,
  tests/wiring-canvas.test.ts, docs/lanes/I2-canvas.md.
  Scope: docType-aware canvas (section kinds, stats), FlowView toggle,
  Word Lab thesaurus modes, PerformanceStrip (metadata bpm/key persist,
  active section pin, take export via shareFile), BoardView + GoalEditor,
  EntityPanel, HistoryPanel (snapshot before restore), ClipboardPanel
  (insert at cursor), ScreenplayView + scene/character/beat panels for
  screenplay docs + Fountain export, export menu (TXT/MD/JSON/DOCX/PDF/
  EPUB/Fountain via shareFile/shareText), presentation mode, command
  palette (canvas actions), private unlock prompt + guarded save/export,
  metadata editor (tags/folder/goal/bpm/key as fits).
- **I3 Native/core**: src/native/bridge.ts, src/contract.ts (additive v3
  fold-in: docType/metadata on document/summary/plugin shapes, SectionKind
  widening), src/editor/**, android/** (manifest RECORD_AUDIO + FileProvider,
  MainActivity WebView mic grant, Kotlin shareFile), native/kotlin/** mirror,
  tests/bridge.test.ts (fix exact-shape assertion), LICENSES.md (WordNet
  entry from public/wordnet-LICENSE.txt evidence), docs/lanes/I3-native.md.
  Scope: shareFile bridge+native, mic permission plumbing, editor v3 kinds,
  contract fold-in, license record. Kotlin compile must pass offline.

## Checkpoint after integration (~17:00 EST, flexible)

Coordinator: full tests, tsc+vite, cap sync, Gradle assembleDebug (JDK21
env per docs/lanes/L1-toolchain.md), APK verify via build-tools directly,
version 0.3.0, STATE/CHANGELOG/LICENSES/CONTEXT, local commit, GitHub
snapshot push (watch 16 MiB limit: wordnet.tsv 10.6MB + cmudict 3.6MB).
