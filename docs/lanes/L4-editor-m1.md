# L4 Editor M1 — sections (2026-12-28)

Ownership respected: only `src/editor/**` + this file. No commit.

## Files
- `src/editor/sections.ts` (new) — pure JSON layer: kinds/labels, doc
  normalization + M0 migration, `getSections`, `sectionsFromDocObject`.
- `src/editor/text.ts` — bodyText extraction on the normalized v2 shape.
- `src/editor/schema.ts` — schema v2 `doc > section+ > block+`, section
  node `{id,kind,label}` (`defining`, not selectable), `docFromJson`
  migration, `newSectionNode`.
- `src/editor/operations.ts` (new) — pure state→transaction helpers behind
  the handle (add/move/setKind/findReplace/id-repair); headlessly testable.
- `src/editor/decorations.ts` (new) — one plugin: bar numbers, rhyme
  end-word highlights, focus dimming.
- `src/editor/Editor.tsx` — `forwardRef` handle, live decoration props.
- `src/editor/editor.css` — spine colors per kind, label chip, bar gutter,
  rhyme palette (8), focus dim. Original CSS, no external assets.
- `src/editor/index.ts` — public surface.

## Contract API (exact)
```ts
<VersoEditor ref initialBodyJson onChange(bodyJson, bodyText, sections)
             rhymeGroups? focusMode? ariaLabel? placeholder? />
interface VersoEditorHandle {
  addSection(kind: SectionKind): void;
  moveSection(id: string, dir: -1 | 1): void;
  setSectionKind(id: string, kind: SectionKind): void;
  scrollToSection(id: string): void;
  undo(): boolean; redo(): boolean;
  findReplace(query: string, replacement: string, all: boolean): number;
}
getSections(bodyJson: string): SectionInfo[]  // {id,kind,label,startLine,lineCount}
```
Pre-existing M0 exports kept (`versoSchema`, `emptyDoc`, `docFromJson`,
`emptyDocJson`, `textToDocJson`, `docJsonToText`, `docObjectToText`), plus
`SECTION_KINDS`, `SECTION_KIND_LABELS`, `isSectionKind`,
`sectionsFromDocObject`, `newSectionNode`, `SectionInfo`/`SectionKind` types.
`initialBodyJson` still read once at mount (remount via `key` per document);
`onChange` third arg is additive, old 2-arg handlers still typecheck.

## Semantics / decisions
- **Migration**: M0 `doc > block+` wraps into one `{kind:"verse",
  label:"Verse 1"}`. Normalization never throws: bad kind→verse, missing/
  duplicate ids repaired deterministically from position (so `getSections`
  ids match the editor's migrated doc for the same input), missing label→
  next free auto label, unknown wrappers flattened keeping words, unknown
  marks dropped, empty section→one empty paragraph, unusable input→empty
  doc. Mixed v2+stray blocks: stray runs wrap into verse sections.
  `getSections` on invalid input returns the single empty Verse 1 section
  the editor would open (never `[]`).
- **bodyText**: lyric lines only, labels excluded; blocks joined `\n`,
  `hard_break` = `\n`, sections joined with exactly one blank line.
  `startLine`/`lineCount` index that text (separator consumes one line;
  a block with k hard_breaks counts k+1 lines).
- **addSection** inserts after the cursor's section, smallest free auto
  label (Hook 1 + Hook 3 → "Hook 2"), cursor moves into it, focused.
- **moveSection** swaps with neighbour, selection follows its content,
  edge/unknown id = no-op. **setSectionKind** regenerates the label only
  if it was auto for the old kind (`^Hook \d+$` etc.); custom labels kept.
- **scrollToSection** moves cursor to section start + focus + PM
  scrollIntoView + DOM `scrollIntoView({block:"start",behavior:"smooth"})`.
- **undo/redo**: prosemirror-history; keymap Mod-z / Mod-y / Shift-Mod-z
  (plus Mod-b/i, Mod-Alt-0..3, Shift-Enter hard break). Handle returns
  whether anything happened. Each handle op = one undo step.
- **findReplace**: plain text, **case-insensitive** (chosen; lyrics
  shouldn't care about sentence caps), non-overlapping, document order;
  `all=false` = first match only. Matches never cross a block/hard_break;
  query containing `\n` → 0. Replacement inherits marks of the first
  matched character; `\n` in replacement → hard_break; empty replacement
  deletes. Returns replacement count.
- **Rendering**: section `toDOM` emits `data-kind/data-label/
  data-section-id`; CSS spine (border-left, color per kind) + label chip
  (`::before` attr, non-editable, not in bodyText/clipboard text).
  `parseDOM` reads those attrs back (paste of own sections round-trips;
  duplicate ids from paste are repaired by an appendTransaction,
  `addToHistory:false`).
- **Bar numbers**: decorations, not CSS counters (robust emptiness):
  per section, non-empty paragraphs only, `data-bar` + CSS gutter.
  Headings/blank/whitespace-only paragraphs unnumbered; a paragraph with
  hard_breaks is one bar (number on its first visual line).
- **Rhyme highlights**: `rhymeGroups[line]` (bodyText line, null/negative
  = none) → inline decoration over the line's end word
  (`[A-Za-z]+(['’][A-Za-z]+)*`, trailing punctuation excluded), class
  `vp-rhyme vp-rhyme--{group mod 8}` + `data-rhyme-group`. Line→position
  mapping walks sections/blocks/hard_break segments and skips the blank
  separator line index — verified against bodyText in tests.
- **Focus mode**: node decoration `vp-section--dimmed` (opacity .32) on
  every section except the cursor's; follows selection. `rhymeGroups`/
  `focusMode` prop changes dispatch a meta-only transaction (no doc
  change, no onChange, no history entry).
- **Keyboard**: Enter splits the paragraph inside its section
  (baseKeymap). Backspace at a section's first line merges that section
  into the previous one (its blocks move up; label/kind of the merged-away
  section are lost — standard join behaviour, undoable). Select-all +
  delete leaves exactly one section + one empty paragraph (schema
  `section+`/`block+` fitting).

## Verification (actually run)
- Headless vitest suite (scratch, `/tmp/vp-l4/check.test.ts`, not in repo —
  L7 owns `tests/**`): **16/16 passed**. Covers M0 migration + id agreement
  between `getSections`/`docFromJson`, bodyText/separator/hard_break line
  math, junk-input never-throws, attr/id repair, add/move/setKind,
  findReplace (case, marks, first/all, newline replacement, deletion,
  no cross-block matches), rhyme decoration positions + bar numbering
  through sections/separator/hard_break, focus dimming following
  selection, Enter split, delete-all, undo/redo, backspace merge,
  duplicate-id repair.
- `tsc --noEmit`: **zero errors under `src/editor/**`** (28 errors
  elsewhere at check time were other lanes mid-flight, e.g. bridge.ts).
- Existing `tests/text.test.ts`: 39/42 pass; the 3 failures are the
  intentional v2 shape change (`emptyDocJson`/`textToDocJson` now emit
  `doc > section > paragraph`) — L7 to update those structural
  expectations; all round-trip/text semantics still pass.
- Not verified: on-device/WebView rendering (chip/gutter/placeholder
  offsets, smooth scroll, Android keyboard) — needs Jane/coordinator
  device pass. No DOM test harness exists in-repo.

## Limitations
- Decoration rebuild is O(doc) per doc-changing transaction (and per
  selection move in focus mode); fine for lyric-sized docs, revisit if
  novel-length docs land.
- findReplace match spanning differently-marked runs takes the first
  run's marks for the whole replacement.
- End-word highlight is letters/apostrophes only (matches analysis
  endWord shape); numbers/symbols at line end are not highlighted.
- Placeholder vertical offset assumes the label chip height; cosmetic
  only, check on device.
- Section label is not directly editable in the editor (kind changes via
  handle; custom labels arrive via import/normalization). A rename handle
  method would be a contract addition if UI wants it.
