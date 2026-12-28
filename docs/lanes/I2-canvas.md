# I2 Canvas wiring — lane report (2026-12-28)

Ownership honored: `src/screens/CanvasScreen.tsx`,
`src/components/WordLab.tsx`, `src/icons.tsx`, new
`src/screens/canvasWiring.ts`, `tests/wiring-canvas.test.ts`, this doc.
No App/Library/bridge/contract/editor/stream files edited. No commit,
no paid anything, no external assets, no new dependencies. Original
icons added to the existing hand-drawn set (tools/board/flow/perform/
history/clip/entity/screenplay/present/command/lock/tag).

Cross-lane timing: I3's `shareFile` + widened `SectionKind` landed
while this lane ran, so the canvas imports `shareFile` directly from
the bridge (no local wrapper needed). I1's App already passes
`privateSession`; CanvasScreen declares it as a required prop.

## Shipped

- **DocType-aware canvas**: section-kind menus per WIRING §3
  (song/novel/poem/screenplay/journal/general sets in
  `canvasWiring.SECTION_KINDS_BY_DOC_TYPE`; note these differ slightly
  from board `DOC_TYPE_DEFAULTS.primaryKinds` — WIRING wins). Song docs
  keep the M1 `StructureRail` untouched; other types get an equivalent
  rail (jump/move/kind-change) with their own kind sets, since
  StructureRail's menu is song-only and not I2-owned. Placeholders and
  stats are type-aware: song/poem keep StatsBar (words/lines/syllables/
  rhyme families); other types show words, lines (bars for song),
  section count, goal label, and a Present button.
- **Tools drawer** (bottom sheet, same pattern as Word Lab; auto-hiding
  chrome preserved, drawer/palette/presentation count as tools-open):
  Flow, Perform (song/poem), Board, People & places, History,
  Clipboard, Screenplay (screenplay only), Details.
- **FlowView** toggle in drawer; beats/bar from
  `metadata.timeSignature`; line tap jumps to its section.
- **Word Lab modes**: Rhymes (M1 intact) + Synonyms/Antonyms/Related
  (lazy `loadWordNetLexicon()` on first thesaurus/alliteration/pattern
  open, limit 120 > 50, honest loading/failed/unknown-word states with
  retry), Alliteration, Pattern, Saved (browse + search). Word list
  for alliteration/pattern is the lexicon when loaded, else saved +
  harvested document vocabulary. Tap a result inserts at the cursor
  (selection captured before the sheet takes focus, restored on
  insert; copy fallback with toast), star saves.
- **PerformanceStrip**: metadata bpm/key/timeSignature persist as the
  full metadata object (debounced through autosave so slider ticks
  coalesce; `cleanMetadata` strips the strip's `{key: undefined}`
  clear, which the bridge validator would reject). Takes pin to the
  active section (last jumped-to/board-selected/flow-tapped section,
  default first). Take export routes through bridge `shareFile`
  (base64).
- **BoardView + GoalEditor**: reorder applies via a permutation-guarded
  bodyJson section reorder + editor remount + autosave; select jumps;
  goal persists to `metadata.goalWords` immediately (full object);
  entity badges shown for non-private docs.
- **EntityPanel**: entity store load/create/update/delete with
  save-failure toast; continuity via sections+bodyText.
- **HistoryPanel**: snapshot/branch/delete; restore snapshots the
  current version first (same branch, "Before restore: …"), then
  applies the payload through autosave. Diff chips vs current text.
- **ClipboardPanel**: insert at cursor (same selection-restore path),
  copy, tag edit, delete; "Save current selection as a clip" capture.
- **Screenplay**: SceneList (tap jumps, active scene highlighted),
  CharacterList (tap jumps to first scene), BeatBoard (reorder moves
  scene sections among scene slots; act/part/notes stay put — front
  matter never moves), ScreenplayView formatted page, Fountain export.
- **Export menu**: TXT/MD/DOCX/PDF/EPUB/JSON for every type, Fountain
  for screenplay. Binary via `shareFile` base64, text via `shareText`.
  Import (existing formats) kept.
- **Presentation mode** from sections; **command palette** (toolbar
  button + Ctrl/Cmd-K) with canvas actions: tools, word lab, search,
  focus, present, snapshot, capture clip, add-section kinds, section
  jumps, exports, lock/analyze for private, back.
- **Metadata editor** (Details tab): goal, tags, folder, and
  bpm/key/time signature for song/poem, validated, saved immediately
  as the full object. DocType itself is displayed, not editable.
- **Private documents**: unlock prompt (passphrase cleared on every
  attempt, wrong-passphrase error verbatim, no-recovery note); open via
  `prepareOpen`, every save via `prepareSave` (re-encrypt; locked =
  refusal), export via `prepareExport` — plaintext formats require an
  explicit confirmation banner, JSON offers ciphertext backup
  (stored envelope, passphrase still required) vs explicit plaintext.
  Lock events (manual Lock now, auto-lock, App background `lockAll`)
  drop all plaintext state/refs and return to the prompt, with an
  honest notice if unsaved changes were dropped. Editing touches the
  session (auto-lock activity). Private gates: analysis off until
  explicit opt-in (reset on lock), snapshot/clip-capture/entity write
  callbacks omitted + `privateDocumentWarning`/`isPrivateDocument`
  passed, entity badges and Word Lab document harvesting omitted.
  Clip insert/copy/delete of existing clips still works (inbound only).

## Verification (exact)

- `npx vitest run tests/wiring-canvas.test.ts` → **21/21 passed**
  (kind sets, metadata clean/merge, private gates, reorder guards,
  scene-slot reorder, export building incl. DOCX/PDF magic + Fountain,
  base64, command gating).
- `npx vitest run` (full) → **565/565 passed, 16 files**.
- `npx tsc --noEmit` → **no errors in I2 files**. Remaining errors are
  outside I2 ownership (reported, not fixed): `src/export/index.ts`
  (KIND_DISPLAY missing v3 kinds; imported-document shape missing
  docType/metadata) and `tests/export.test.ts` /
  `tests/export-formats.test.ts` fixture shapes vs the widened
  `VersoDocument`.
- `npx vite build` → succeeds (120 modules; chunk-size warning only).
  `dist/wordnet.tsv` (10,569,032 bytes) + `wordnet-LICENSE.txt`
  present at bundle root, so the lazy thesaurus fetch path exists.

Not verified on-device: insert-at-cursor via `execCommand("insertText")`
in the Capacitor WebView (editor handle has no insert method and I3
owns the editor; copy fallback covers failure), drawer/palette touch
feel, mic/take share, private unlock/lock lifecycle against the real
App session, WordNet parse time on the Note10+.

## Limits / coordinator notes

1. **TXT/MD export of v3 sections** depends on `src/export/index.ts`
   learning chapter/scene/stanza/act/part (see tsc errors above); until
   then its parser coerces unknown kinds, so a novel's TXT/MD section
   markers may read as verse. DOCX/PDF/EPUB already handle v3 kinds.
2. **Active-section pin** is last-jumped-to, not cursor-tracked (the
   editor exposes no cursor callback). Takes record against that pin.
3. **Beat reorder** keeps act/part/notes sections in place rather than
   `reorderScenes`' act-heading-travels semantics, because the canvas
   reorders stored sections, not script elements.
4. **Metadata saves always send the full object** (canvas owns it while
   open). A concurrent binder edit from the library would be
   overwritten by the next canvas autosave; no concurrent editing
   exists today.
5. **Private takes**: PerformanceStrip recordings for a private song
   still store audio in IndexedDB pinned by document id (explicit user
   recording; not in the WIRING §5 plaintext-store list). Gate later if
   Jane wants takes inside the envelope.
6. **Make-private / remove-privacy / passphrase change** are not in the
   canvas (I1 owns private creation; session helpers exist when a
   settings surface wants them).
7. Snapshot/clip/entity data for a document that later becomes private
   is hidden in the canvas (empty lists + warning, no callbacks) but
   not deleted; a cleanup path is coordinator follow-up.
8. Song present button lives in the palette (custom stats bar with
   Present shows for non-song/poem or analysis-off private docs).
