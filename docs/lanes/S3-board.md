# S3 Board/binder (M4 universal) — 2026-12-28

Ownership respected: `src/board/**`, `src/components/BoardView.tsx`,
`tests/board.test.ts`, this doc. No shared screens/bridge/editor touched.
Original code, no external assets (text icon marks, design-token colors).

## Files
- `src/board/board.ts` — cards, reorder, specialist defaults, kind meta.
- `src/board/binder.ts` — folders/tags filtering, grouping, metadata edits.
- `src/board/goals.ts` — word-goal progress/pace/presets.
- `src/board/entities.ts` — character/location/world/item notes, section
  links, continuity, localStorage store.
- `src/board/index.ts` — re-exports all of the above.
- `src/components/BoardView.tsx` — controlled board component.

## API (pure logic, all deterministic, inputs never mutated)
Board: `buildBoardCards(sections, bodyText, {previewLines?, previewMaxChars?})`
→ `BoardCard[]` {id, kind, kindLabel, iconText, spineColor, label, index,
firstLines, preview, wordCount, barCount (non-empty lines), lineCount,
charCount, isEmpty}; `totalWords/totalBars`; `countWords` (contract word
definition); `sectionKindMeta(kind)` (v2 + v3 kinds; unknown kinds render
with a derived label, never dropped); `DOC_TYPE_DEFAULTS` /
`docTypeDefaults(docType)` per type: primaryKinds, defaultKind,
lineUnitLabel ("bars" song, else "lines"), emptyCardText,
suggestedEntityKinds, goalPresets, defaultGoalWords, label/iconText.
Reorder: `moveId(ids,id,-1|1)`, `reorderIds(ids,draggedId,targetId)`
(drop-on-card semantics), `isPermutation`, `applyReorder(items,orderedIds)`
(refuses non-permutations — a stale drag cannot drop/duplicate sections).

Binder: `normalizeBinderDocs(docs)` accepts summaries + v3 metadata
(nested or flattened folder/tags; pre-v3 docs default docType "song");
`normalizeTag/normalizeTags/normalizeFolder` (nested "Albums/2026");
`collectFolders` (incl. parents) / `collectTags` / `collectDocTypes`
with counts; `filterDocuments(docs,{folder (subtree, null=unfiled),
tags (AND), docType, query, untaggedOnly})`; `groupDocuments(docs,
"folder"|"tag"|"docType"|"none", sort?)` (tag groups repeat a doc under
each tag; Unfiled/Untagged last); `sortDocuments`. Pure metadata edits
returning only changed docs for the coordinator to persist via bridge:
`renameFolder` (incl. nested), `moveToFolder`, `renameTag`,
`setDocumentTags`.

Goals: `goalProgress(current, goal)` → null when no usable goal (honest
"set a goal", no fake 0%); percent capped, ratio uncapped, remaining/
overBy/label. `goalPace(current, goal, deadlineMs, nowMs)` words/day +
overdue. `summarizeGoals(normalizedDocs)`, `goalPresetsFor`,
`defaultGoalFor`.

Entities: `BoardEntity` {id, docId, kind: character|location|world|item,
name, aliases, notes, tags, linkedSectionIds, createdAt, updatedAt}.
`createEntity(input,id,now)` / `updateEntity` / `linkSection` /
`unlinkSection` (id+now injected; sanitize untrusted data, never throw,
id/docId immutable); `entitiesForDocument/ForSection`, `searchEntities`,
`groupEntitiesByKind`, `pruneDanglingLinks` (reports pruned count).
Continuity: `findMentions(entity, sections, bodyText)` whole-word,
case-insensitive, name+aliases, longest name wins, per-section counts +
bodyText line numbers; `continuityReport(...)` → linkedNotMentioned,
mentionedNotLinked, danglingLinks, orphan; `entitiesByCard(...)` for
card badges. Persistence: `createEntityStore(storage?, key?)` real
localStorage layer (key `versopad.board.entities.v1`, versioned JSON),
`loadAll/loadForDocument/saveAll/saveForDocument/removeForDocument`;
saves return false on unavailable/full storage (surface it, don't
pretend); corrupt data loads as []. `serialize/deserializeEntities`.

## BoardView props
`sections` (SectionInfo[] fits), `bodyText`, optional prebuilt `cards`,
`docType`, `onReorder(orderedSectionIds)` (full permutation; omit or
`readOnly` to disable), `onSelect(sectionId)`, `selectedId`,
`goalWords` (progress bar), `entityBadges: Map<sectionId,string[]>`.
Cards: kind spine + text icon, label, kind, first lines (clamped 3),
word + bar/line counts, entity chips. Reorder via HTML5 drag (mouse)
and always-visible ←/→ buttons (touch/keyboard; 40×36px targets).
Inline styles over `--vp-*` tokens with fallbacks — no stylesheet needed.

## Coordinator wiring needed
1. Render BoardView from a screen; apply `onReorder` to the editor
   document (guard with `applyReorder`), persist via existing save.
2. Binder UI over `listDocuments` + metadata once bridge exposes
   docType/metadata; persist `MetadataEdit[]` results.
3. Entity panel UI over `createEntityStore()`; pass
   `crypto.randomUUID()` + `Date.now()` into create/update.

## Limits (honest)
- Entity store is plaintext localStorage: do NOT attach entities to
  private/journal-encrypted documents until an encrypted/native store
  exists. Also not backed up/synced; clearing WebView data loses them.
- HTML5 drag is mouse-only in practice; touch uses move buttons (no
  long-press drag yet).
- Mention detection is name/alias matching only — pronouns and
  misspellings are not continuity-checked.
- Binder logic is ready but has no UI in this lane (BoardView only);
  folder/tag editing UI is coordinator/future work.
- v3 section kinds (chapter/scene/stanza/act/part) use literal spine
  colors until design tokens exist for them.

## Tests
`tests/board.test.ts`: 23 tests, all passing (cards/counts/preview,
reorder incl. permutation guard, defaults for all 6 doc types, binder
normalize/collect/filter/group/edits, goals/pace, entities/continuity,
store round-trip + corrupt/full storage, BoardView SSR smoke incl.
readOnly/empty). S3 files typecheck clean standalone; whole-project
`tsc` currently fails in another in-flight lane (`src/audio/takes.ts`),
not in S3 files.

## Phase 2 (2026-12-28, same day) — binder/entity UI
Ownership respected: `src/board/**`, `src/components/BoardView.tsx`,
`src/components/BinderPanel.tsx`, `src/components/EntityPanel.tsx`,
`tests/board.test.ts`, this doc. No shared screens/bridge/editor touched.
All components controlled, no bridge/storage import, original code,
text marks only, `--vp-*` tokens with fallbacks.

### New files / additions
- `src/board/panels.ts` — pure UI logic: `buildFolderTree` (nested,
  direct+subtree counts, implicit parents), `folderPaths`,
  `flattenFolderTree(collapsed)`, `deriveBinderView(docs, state)` (one
  derivation: normalized/filtered/groups/tree/tags/type chips/counts/
  goal summary), `toggleTagSelection`, `formatUpdatedAt(ts, now)`,
  `parseListInput/parseTagInput/formatListInput`, entity draft
  (`emptyEntityDraft/draftFromEntity/validateEntityDraft` — errors shown,
  never silent truncation — `draftToCreateInput/draftToPatch/
  isEntityDraftDirty`), `orderedEntityKinds(docType)`,
  `continuityWarnings(report, sectionLabel)` +
  `danglingLinkWarnings` (no-bodyText mode), `parseGoalInput`
  (empty=clear at API level), touch geometry (`LONG_PRESS_MS=320`,
  `pressMovedTooFar`, `dropTargetId` — finger over dragged card = no-op
  target, grid gaps = nearest centre). Re-exported from `src/board`.
- `src/components/BinderPanel.tsx` — folder tree (expand/collapse,
  counts, All/Unfiled), tag chips (AND filter, rename), doc-type chips
  (only types present), search, group (folder/tag/type/none) + sort
  selects, grouped rows (type icon, title=open, Private badge, words/
  edited/folder meta, per-doc goal bar, tag chips), inline Move…
  (folder select incl. new nested folder) and Tags… editors, inline
  folder/tag rename (active filter follows the rename), binder goal
  summary header, empty vs no-match states with Clear filters.
  Props: `documents` (BinderDocument[]), `selectedId?`, `onOpen(id)`,
  `onMoveToFolder(id, folder|null)`, `onRenameFolder(from,to)`,
  `onRenameTag(from,to)`, `onSetTags(id,tags)`, `initialFilter?`,
  `readOnly?`, `now?`. Coordinator turns intent into MetadataEdit[] via
  phase-1 `moveToFolder/renameFolder/renameTag/setDocumentTags`.
- `src/components/EntityPanel.tsx` — grouped-by-kind list (suggested
  kinds first per docType), search + kind chips, warning badges,
  create row (kind select + name), editor (kind/name/aliases/tags/
  notes, explicit Save with dirty state + Discard, two-step delete),
  section-link checkboxes with mention counts + Go-to-section,
  continuity warnings with one-tap fixes (Link it, remove dangling),
  private-document plaintext banner. Props: `entities`, `sections?`,
  `bodyText?` (omit → dangling-only warnings, no false mention flags),
  `docType?`, `selectedId?` (controlled or internal), `onSelect?`,
  `onCreate({kind,name,aliases,notes,tags})` (coordinator adds
  docId/id/now via `createEntity`), `onUpdate(id,patch)` (editor saves
  AND immediate link toggles/fixes), `onDelete(id)`,
  `onSelectSection(id)`, `isPrivateDocument?`, `readOnly?`.
- `src/components/BoardView.tsx` — touch long-press drag: grip handle
  (⠿, 40×36, `touch-action:none` on the grip only so cards still
  scroll the board; 320ms press arms it, early movement cancels as a
  scroll, haptic tick, live drop outline, release emits the same
  `reorderIds` permutation, click suppressed after drop). Move buttons
  and HTML5 mouse drag kept. New `GoalEditor` export (per-doc-type
  preset chips, tap-active-to-clear, custom amount with validation,
  progress + pace) rendered by BoardView when `onGoalChange` is given
  and not readOnly; new BoardView props `onGoalChange`,
  `goalDeadlineMs?`, `nowMs?`. Static goal bar unchanged otherwise.

### Coordinator wiring needed (phase 2)
1. Render BinderPanel from library screen over `listDocuments` +
   docType/metadata; persist intent callbacks via phase-1 edit helpers.
2. Render EntityPanel beside board/editor; persist via
   `createEntityStore().saveForDocument` + `createEntity/updateEntity`
   (pass `crypto.randomUUID()`, `Date.now()`); surface save=false.
   Do not render for private docs without the banner / encrypted store.
3. Pass `onGoalChange` to BoardView; persist into metadata.goalWords.

### Limits (honest, phase 2)
- Touch drag is grip-initiated long-press, not whole-card long-press
  (whole-card would fight board scrolling); untested on a real device —
  pointer capture/haptics guarded, buttons remain the reliable path.
- Entity editor draft is keyed by entity id: external changes to the
  selected entity while editing are not merged (Save overwrites fields;
  link toggles are immediate and separate). Create does not auto-select
  the new entity (coordinator owns ids; pass `selectedId` to select).
- Binder filter/group/sort state is panel-internal (seed via
  `initialFilter`); not persisted across mounts.
- Phase-1 limits still apply: plaintext entity store, name/alias-only
  mention detection, v3 spine colors literal.

### Tests (phase 2)
`tests/board.test.ts` now 39 tests, all passing (16 new: folder tree/
binder view/toggle/relative time, draft validation/dirty, warnings,
goal parsing, press/drop geometry, BinderPanel + EntityPanel +
GoalEditor/BoardView SSR smoke incl. readOnly/empty/private/no-bodyText).
S3 files typecheck clean; whole-project `tsc` currently fails only in
another in-flight lane (`tests/journal.test.ts`), not in S3 files.
