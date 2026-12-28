# S6 Creative systems (M7) — lane report

Universal across document types (song/novel/poem/screenplay/journal/
general). Original code, no external assets. No shared screens/bridge
edited; coordinator wires UI entry points at checkpoints.

## Files

- `src/creative/core.ts` — storage seam, errors, tag/word/line helpers
- `src/creative/diff.ts` — original line-level LCS diff + summary
- `src/creative/snapshots.ts` — snapshots + version branching
- `src/creative/clipboard.ts` — creative clipboard (bars/phrases/paragraphs)
- `src/creative/inbox.ts` — idea inbox + convert-to-document payload
- `src/creative/fuzzy.ts` — original fuzzy scorer + command ranking
- `src/creative/presentation.ts` — presentation model (slides/nav/pacing)
- `src/creative/PresentationView.tsx` — full-screen presentation component
- `src/creative/index.ts` — pure-logic barrel (components imported by path)
- `src/components/CommandPalette.tsx` — command palette component
- `tests/creative.test.ts` — 52 tests, all passing (phase 1 + 2);
  `tsc --noEmit` clean for S6 files (one pre-existing error in
  `tests/journal.test.ts`, another lane, at phase-2 report time)

Phase 2 (creative UI panels):

- `src/components/HistoryPanel.tsx` — snapshots by branch, take
  snapshot, restore confirm + diff summary, branch-from, delete
- `src/components/ClipboardPanel.tsx` — clip search, tag/kind
  filters, insert/copy, tag editing, delete
- `src/components/InboxPanel.tsx` — capture, status tabs + search,
  convert-to-document, archive/reopen, delete
- `src/creative/panelLogic.ts` — pure grouping/filtering/validation/
  formatting behind the panels (exported from the barrel)
- `src/creative/panelUi.tsx` — shared panel chrome (token styles,
  buttons/chips/badges, warning banner) + `usePanelAction` hook

## Persistence

localStorage, versioned envelopes `{schemaVersion:1, items:[…]}`:

- snapshots: `versopad.creative.v1.snapshots.<documentId>` (per document)
- clipboard: `versopad.creative.v1.clipboard` (global — clips travel)
- inbox: `versopad.creative.v1.inbox` (global)

Every store factory accepts `{store?, now?, idGen?}` (snapshots also
`maxPerDocument?`). `store` is a `KeyValueStore`
(`getItem/setItem/removeItem`); default is probed localStorage with an
in-memory session fallback if localStorage throws. Corrupt or
future-version data reads as empty (never throws, never fabricates)
and is overwritten on next write. Quota failure on write throws
`CreativeError` code `STORAGE_FULL`. Other codes: `VALIDATION`,
`NOT_FOUND`, `TOO_LARGE`.

Note: private/journal documents — snapshots/clips store plaintext
bodyText/bodyJson in localStorage. Coordinator should not offer
snapshots/clip-capture for encrypted documents, or must accept that
trade-off explicitly (see Limits).

## API

### Snapshots — `createSnapshotStore(options?)`

```ts
create({documentId, title, bodyJson, bodyText, docType?, label?, note?,
        branchName?, parentId?}): Snapshot
list(documentId, branchName?): SnapshotSummary[]   // newest first, isBranchHead
get(documentId, snapshotId): Snapshot
branchFrom(documentId, snapshotId, branchName, label?): Snapshot
listBranches(documentId): {name, headId, snapshotCount, updatedAt}[]
restore(documentId, snapshotId): {snapshotId, documentId, title, bodyJson, bodyText, docType?}
remove(documentId, snapshotId): boolean
diffAgainst(documentId, snapshotId, currentBodyText): DiffSummary
diffBetween(documentId, aId, bId): DiffSummary
```

- Default branch `main`; plain `create` chains `parentId` onto the
  branch head. `branchFrom` copies content into a new named branch
  (duplicate branch name → `VALIDATION`).
- Restore is a pure read: coordinator applies the payload through the
  normal bridge `saveDocument` (take a fresh snapshot first if the
  current state should be recoverable — recommended UX).
- Retention: 50/document default; oldest pruned first, branch heads
  never pruned (list may exceed cap by number of branches).
- Text ceiling 2,000,000 chars (matches bridge). Default labels
  `Snapshot N`, numbering survives pruning.

### Diff — `diffLines(before, after)`, `diffSummary(before, after)`

Original algorithm: common prefix/suffix trim + LCS dynamic program,
ties prefer remove-before-add. `DiffSummary`:
`{addedLines, removedLines, unchangedLines, wordDelta,
firstChangedLine, approximate, identical, summaryText}` e.g.
`"+3 lines, −1 line, +12 words"`. Above ~2M DP cells the middle is a
block replace: still a correct edit script, flagged
`approximate: true` and labeled in `summaryText`.

### Clipboard — `createClipboardStore(options?)`

```ts
add({text, kind?, tags?, sourceDocumentId?, sourceTitle?}): Clip
list(): Clip[]                       // recently used, then newest
search(query, {tags?, kind?, limit?}): Clip[]   // token-AND over text+tags
get(clipId) / updateTags(clipId, tags) / remove(clipId): boolean
use(clipId): string                  // records use, returns insert-ready text
tagCounts(): {tag, count}[]
classifyClip(text): "bar" | "phrase" | "paragraph"
insertTextFor(clip): string
```

Kind auto-classified when omitted (multi-line/long → paragraph;
single line ≥5 words → bar; else phrase). Cap 500 clips
(least-recently-used dropped), 20,000 chars/clip. Tags normalized
(lowercase, `#` stripped, deduped, ≤12).

### Inbox — `createInboxStore(options?)`

```ts
capture(text, tags?): Idea
list(status? = "inbox" | "converted" | "archived" | "all"): Idea[]
search(query, status?): Idea[]
archive(ideaId) / reopen(ideaId) / remove(ideaId): boolean
convertToDocument(ideaId, {docType?, title?}):
  {ideaId, title, bodyText, suggestedDocType, tags}
markConverted(ideaId, documentId): Idea
deriveIdeaTitle(text): string
```

Conversion marks the idea converted; coordinator creates the document
from the payload (bodyJson built from bodyText by editor/export lane
helpers), then `markConverted` with the new id. Cap 500 ideas
(oldest archived pruned first, then converted, inbox last).

### Fuzzy — `fuzzyMatch(query, target)`, `rankCommands(commands, query, limit?)`

Case-insensitive subsequence; bonuses for word starts (incl.
camelCase), consecutive runs, exact case; gap + length penalties.
`rankCommands` also matches `category`/`keywords` (small penalty),
returns `{command, score, titleIndices}` for highlight rendering;
empty query returns commands in given order. Deterministic ordering.

### Presentation — model + view

```ts
presentationFromSections(title, bodyText, sections: SectionInfo[], {maxLinesPerSlide?}): Presentation
presentationFromText(title, bodyText, options?): Presentation  // blank-line blocks
presentationReducer(state, action, slideCount)  // next/prev/first/last/goTo/autoScroll
slideDwellMs(slide, wordsPerMinute?)            // 2.5s floor, 60s cap
autoScrollOffset(elapsedMs, durationMs, maxOffset)
```

Long sections split at 14 lines/slide default (`part`/`partCount`).

`<PresentationView presentation onClose initialIndex? autoScroll?
wordsPerMinute? onSlideChange? />` — full-screen overlay, progress
bar, prev/next + edge tap zones, keyboard (←/→/Space/PgUp/PgDn/
Home/End, `A` auto-scroll, Esc close). Auto-scroll glides through
slide overflow over its dwell time then advances; stops at the end.

### Command palette component

```tsx
<CommandPalette open commands onClose onRun placeholder? maxResults? />
// PaletteCommand = {id, title, keywords?, category?, hint?, disabled?}
```

Commands passed as props; coordinator owns the command set and `onRun`
effects. Fuzzy search with match highlighting, ↑/↓ (wraps, skips
disabled), PgUp/PgDn, Home/End, Enter runs + closes, Esc/backdrop
closes, ARIA listbox/combobox semantics. Self-contained styling via
`--vp-*` design tokens with fallbacks — no shared CSS edits needed.
Suggested coordinator wiring: global shortcut (e.g. Ctrl/Cmd-K where
a keyboard exists) + a visible button for touch.

### Creative panels (phase 2)

All three are embeddable sections (not modals), props-driven only:
data in, callbacks out, no bridge import, no storage access. Every
callback may return `void | Promise<void>`; the panel shows busy
state, surfaces the real error message on failure, and keeps
drafts/confirms open for retry. Omitting a callback hides that
action — that is also how a coordinator gates private documents.
Shared optional props: `onClose`, `disabled`, `now` (clock for
relative times), `className`, and `privateDocumentWarning`
(`true` = panel's default plaintext-storage warning, string = exact
text, omitted/false = none; the warning alone blocks nothing).
Styling is self-contained via `--vp-*` tokens with fallbacks.

```tsx
<HistoryPanel
  snapshots={store.list(docId)} branches={store.listBranches(docId)}
  diffSummaries={new Map(snaps.map(s =>
    [s.id, store.diffAgainst(docId, s.id, currentBodyText)]))}
  documentTitle activeBranchName? preRestoreSnapshot?
  onCreateSnapshot={({label, branchName}) => …}
  onRestoreSnapshot={(snapshot) => …}
  onBranchFromSnapshot={(snapshot, branchName) => …}
  onDeleteSnapshot? privateDocumentWarning? onClose? disabled? now? />
```

- Branch filter chips (All + each branch with counts); snapshots
  grouped by branch, `main` first, newest first, branch-head and
  current-branch badges, word/line counts, note, differing stored
  title flagged. Diff chip reads "Current vs this: +2 lines"
  (diffAgainst direction: current relative to the snapshot).
- Take-snapshot form: optional label (blank = store auto-number),
  branch picker when >1 branch (defaults to filter/active/main).
- Restore is a two-step inline confirm (never `window.confirm`)
  spelling out replacement + diff direction; `preRestoreSnapshot`
  controls whether it promises a safety snapshot or suggests one.
- Branch-from validates the name inline (empty / >60 / duplicate,
  case-insensitive) before calling back. Delete is confirm-gated.

```tsx
<ClipboardPanel clips={store.list()}
  onUseClip={(clip) => insertAtCursor(store.use(clip.id))}
  onCopyClip={(clip) => navigator.clipboard.writeText(insertTextFor(clip))}
  onDeleteClip? onUpdateClipTags={(clip, tags) => …}
  autoFocusSearch? pageSize? privateDocumentWarning? … />
```

- Token-AND search over text/tags/kind/source title (mirrors store
  search, over props), kind chips, tag chips with counts (toggle),
  per-clip tag chips filter too. Cards show kind, source title,
  saved/used recency; Insert/Copy/Tags…/Delete… (delete confirms).
  Renders `pageSize` (default 50) cards with "Show more".

```tsx
<InboxPanel ideas={store.list("all")}
  onCaptureIdea={({text, tags}) => store.capture(text, tags)}
  onConvertIdea={(idea, docType) => …}   // convert + create + mark
  onArchiveIdea onReopenIdea? onDeleteIdea?
  defaultConvertDocType? initialStatusFilter?
  autoFocusCapture? pageSize? privateDocumentWarning? … />
```

- Capture box (Ctrl/⌘+Enter) + optional tags; empty draft is
  rejected inline, failed capture keeps the draft. Status tabs
  (Inbox/Converted/Archived/All) with counts, token-AND search.
- Convert is a confirm with document-type picker (all six types)
  and derived-title preview; archive is one tap (reversible via
  reopen), delete confirms and suggests archiving instead.


## Suggested wiring (coordinator)

1. Canvas: mount `HistoryPanel` with `list` + `listBranches` +
   per-snapshot `diffAgainst` map. `onCreateSnapshot` supplies the
   document's title/bodyJson/bodyText/docType; `onRestoreSnapshot`
   should snapshot the current version first (then pass
   `preRestoreSnapshot`), apply `restore()` via bridge
   `saveDocument`, and refresh the props. `onBranchFromSnapshot` →
   `branchFrom`. For private/journal documents pass
   `privateDocumentWarning` and omit write callbacks to gate.
2. Selection → "Save to clipboard" (source doc/title attached);
   mount `ClipboardPanel` with `list()`; `onUseClip` inserts
   `use(clip.id)` at the cursor, `onCopyClip` writes
   `insertTextFor(clip)` to the system clipboard (handle rejection —
   the panel surfaces it), `onUpdateClipTags` → `updateTags`.
3. Library: mount `InboxPanel` with `list("all")`; capture →
   `capture`, convert → `convertToDocument(idea.id, {docType})` →
   create document → `markConverted(idea.id, newDocId)`, archive →
   `archive`, reopen → `reopen`. Refresh props after each callback.
4. Palette commands: navigation, snapshot, present, capture idea,
   section jumps (keywords = section labels), etc.
5. Present button → `presentationFromSections(title, bodyText,
   sections)` → `PresentationView`.

## Limits / honest notes

- localStorage only: snapshots/clips/ideas do not sync and are not in
  the SQLite document store; clearing WebView storage loses them.
  The `KeyValueStore` seam allows a native-backed store later.
- Plaintext at rest (see Persistence note re private documents).
- Snapshot size: full bodyJson+bodyText per snapshot; 50 large
  documents' snapshots can hit the WebView localStorage quota —
  surfaced as `STORAGE_FULL`, never silent data loss of the document
  itself.
- Diff is line-level only (no word-level intra-line highlight) and
  approximate above the DP size guard (flagged).
- Components have SSR smoke tests + unit-tested panel logic (no DOM
  interaction harness in repo, so tap/keyboard flows are not
  automated). On-device check still needed: palette focus/keyboard,
  presentation tap zones and auto-scroll feel, panel confirm flows,
  capture keyboard behavior, and long-list scrolling.
- Panels render what props give them: stale props (e.g. a tag filter
  whose tag was deleted elsewhere) show the honest empty state with a
  clear-filters path; coordinators should refresh props after writes.
- No commit made (per task); files are untracked in the working tree.
