# S4 Screenplay / Fountain (M5) — lane report

Ownership honored: only `src/screenplay/**`, `tests/screenplay.test.ts`,
and this file. No shared screens/bridge/export/editor edits, no commit.
Original code implementing the open Fountain format; no third-party code
or assets (nothing to attribute).

## Files

- `src/screenplay/fountain.ts` — types, parser, generator, typing
  detection, scene/character extraction, page estimation.
- `src/screenplay/verso.ts` — screenplay <-> VersoPad document mapping.
- `src/screenplay/format.ts` — stable formatting class names.
- `src/screenplay/ScreenplayView.tsx` + `screenplay.css` — formatted
  page view (monospace, dialogue column at industry geometry as % of
  the text column, phone-width fallback).
- `src/screenplay/index.ts` — public API re-exports.
- `tests/screenplay.test.ts` — 23 tests.

## API

```ts
parseFountain(source: string): ScreenplayScript
  // { titlePage: {key,value}[], elements: ScreenplayElement[] }
  // Element types: scene_heading (sceneNumber?), action, character
  // (extension?, dual?), dialogue, parenthetical, transition, centered,
  // lyrics, note, section (depth), synopsis, page_break, boneyard.
  // Forced markers . ! @ > and ~, [[ ]], /* */, ===, # sections,
  // = synopses, title page with indented continuations all parsed.
generateFountain(script): string
  // Canonical Fountain. Re-forces markers only when an element would be
  // misread without one (mixed-case character -> @, non-INT/EXT scene
  // -> ., lowercase transition -> >, scene-like action -> !).
  // parse->generate->parse is element-stable; generate is a fixed point.
classifyLine(line, context?): { type | "blank", confidence, reason, forced }
  // context: previousType, previousBlank, nextBlank, inDialogue,
  // knownCharacters. For live typing detection.
suggestNextElement(previousType): ScreenplayElementType  // Enter key
cycleElementType(current, direction?): ScreenplayElementType // Tab key
extractScenes(script): SceneInfo[]
  // index, number (#n# or position), heading, elementIndex,
  // interiorExterior, location, timeOfDay, pageEstimate (start page,
  // eighth precision), lengthPages, dialogueBlocks, characters.
extractCharacters(script): CharacterInfo[]
  // name, cues, dialogueBlocks/Lines/Words, extensions, firstScene,
  // scenes; sorted by dialogue words desc.
estimatePages(elements): number   // eighths; ~55 formatted lines/page
formattedLineCount(element): number
extractInlineNotes(text): string[] // [[...]] inside element text
scriptTitle(script): string | null
isSceneHeadingLine / isTransitionLine / parseCharacterLine / parseSceneHeading

// VersoPad shared model (docType "screenplay"):
screenplayToSections(script, {idFactory?}): ScreenplaySection[]
toVersoPadDocument(script, {title?, idFactory?}):
  { docType:"screenplay", title, bodyJson, bodyText, metadata, sections }
fromVersoPadDocument({title?, bodyJson?, bodyText?, metadata?}): ScreenplayScript

SCREENPLAY_CLASS_NAMES / SCREENPLAY_ELEMENT_CLASS  // vp-screenplay__*
<ScreenplayView script? fountainText? showNotes? showSceneNumbers? className? />
```

## Document mapping decisions

- Scene heading -> `{kind:"scene", label: heading}` section; Fountain
  `#` -> `act`, `##`+ -> `part`; pre-scene material -> `notes`
  "Front matter". These are `SectionKindV3` kinds from contract v3.
- Section bodies hold canonical Fountain lines, one paragraph per line,
  heading line included first (so bodyText search sees locations; the
  label duplicates it for the rail and is not in bodyText, per M1).
  bodyText = lines joined `\n`, sections separated by one blank line.
- Reversible: `fromVersoPadDocument` re-parses the Fountain lines and
  recovers exact elements; if a heading line was edited away it is
  restored from the section label. Corrupt bodyJson falls back to
  bodyText; never throws.
- Title-page entries beyond Title ride in
  `metadata.screenplay.titlePage` (additive metadata JSON). If storage
  drops unknown metadata keys, only the title survives — elements do
  not depend on it.

## Phase 2 — panels, beat board, revisions, SmartType

New files (same ownership): `src/screenplay/Panels.tsx` + `panels.css`,
`beatboard.ts`, `revisions.ts`, `smarttype.ts`; all re-exported from
`index.ts`. Original code; industry conventions (revision colors,
SmartType, page eighths) implemented from scratch, no third-party code.

```tsx
<SceneList scenes? script? selectedIndex? onSelectScene?(scene) emptyText? />
  // tappable rows: number, heading, start page, length, characters.
<CharacterList characters? script? selectedName? onSelectCharacter?(c) />
  // cues / dialogue words / scene count / extensions + words bar.
<BeatBoard cards onReorder?(orderedSceneIndexes, cards) onSelectScene?(card)
           selectedSceneIndex? readOnly? />
  // scene cards (heading, act/INT-EXT/time/length chips, description,
  // characters) with always-visible move earlier/later buttons
  // (Android touch: no HTML5 drag). Controlled: reports full new order.
<RevisionLegend summary activeColor? onSelectColor?(color|null) />
```

```ts
buildBeatCards(script): BeatCard[]
  // sceneIndex, number, heading, interiorExterior, location, timeOfDay,
  // pageStart, lengthPages, lengthLabel ("1 3/8 pp."), dialogueBlocks,
  // characters, description (scene synopsis, else first action line),
  // descriptionSource, actLabel (nearest preceding # section), elementIndex.
formatPageLength(pages) / moveBeatCard(cards, from, to)
reorderBeatCards(cards, orderedSceneIndexes)  // non-permutation = no-op copy
reorderScenes(script, orderedSceneIndexes): ScreenplayScript
  // Applies an order to the script. Front matter never moves; a trailing
  // section/synopsis run travels with the FOLLOWING scene (act headings
  // introduce what follows). Non-permutation = unchanged copy.

// Revision colors: white, blue, pink, yellow, green, goldenrod, buff,
// salmon, cherry, tan, then double blue... (white never repeats).
REVISION_COLORS / revisionColorForDraft(n) / revisionLabelForDraft(n)
nextRevisionColor(color)
tagRevision(layer, indexes, color, {draft?, note?}): RevisionLayer // immutable
clearRevisionTags(layer, indexes?)
withRevisions / filterByRevision(elements, layer, "all"|"tagged"|"untagged"|colors[])
highlightRevision(elements, layer, activeColor|null) // {highlighted, dimmed}
revisionSummary(elements, layer) // total/tagged/untagged/byColor[{count,share}]
serializeRevisionLayer / parseRevisionLayer  // metadata JSON, never throws
revisionClassName(color) // vp-screenplay__revision--<color> (panels.css)

// SmartType: character names + scene-heading parts learned from the script.
buildSmartTypeIndex(script): SmartTypeIndex
  // characters/locations/times from the script with use counts; prefixes,
  // standard times/transitions/extensions seeded at count 0.
suggestSmartType(index, kind, prefix, {limit?, excludeExact?})
  // prefix match, then word-prefix ("BED" -> "MASTER BEDROOM");
  // ranked count desc, A-Z. Empty prefix = most-used (dropdown on focus).
suggestForLine(index, elementType, lineText): LineCompletion | null
  // scene_heading walks prefix -> location -> time_of_day stages;
  // character walks name -> extension after " ("; transition whole-line;
  // null for action/dialogue/etc. Returns {kind, typed, replaceFrom, suggestions}.
applySuggestion(lineText, completion, suggestion): string
  // appends " " after a prefix and " - " after a location so the next
  // stage starts immediately.
```

Phase-2 limits: revision tags anchor to element indexes (shift on
structural edits — coordinator re-anchors or stores per section);
SmartType is prefix/word-prefix only, no fuzzy matching (predictable
while typing); beat-card description truncates at 140 chars; page
lengths inherit the phase-1 estimator heuristic.

Phase-2 tests: +15 in `tests/screenplay.test.ts` (beat cards/reorder
incl. act-heading travel, revision cycle/tag/filter/highlight/summary/
serialization, SmartType index/ranking/stages/apply, SSR smoke for all
four panels). Suite total 38/38 passed; no `tsc` errors in screenplay
files (one pre-existing error in `tests/journal.test.ts`, another
stream's in-flight work).

## Coordinator wiring needed (not done here, by ownership)

1. Editor schema (`src/editor/sections.ts` SECTION_KINDS) must accept
   v3 kinds `scene|act|part` (plus chapter/stanza) or opening a
   screenplay doc in the current editor coerces them to `verse`.
   Stored bodyJson is already valid v3 data.
2. Library/screen wiring: create doc with docType "screenplay", render
   `<ScreenplayView>` for preview, `<SceneList>` / `<CharacterList>` /
   `<BeatBoard cards={buildBeatCards(script)}>` / `<RevisionLegend>`
   panels (phase 2); BeatBoard `onReorder` -> `reorderScenes` or section
   reorder; Fountain import/export via `parseFountain`/`generateFountain`
   + `to/fromVersoPadDocument` (export lane owns file plumbing).
3. Typing surface: `classifyLine` + `suggestNextElement` +
   `cycleElementType` + SmartType `suggestForLine`/`applySuggestion`
   are ready for an editor decoration/keymap lane.

## Limits (honest)

- Fountain-inherent ambiguities: lone uppercase action followed by text
  reads as a character (force with `!`); a fully parenthesized dialogue
  line reads as parenthetical; dialogue starting with `~ > # = [[`
  reads as that element. Documented in fountain.ts header.
- `forced` flag is informational; generation normalizes markers away
  when unneeded, so it may not survive a round trip (types/text do).
- Emphasis markup (`*bold*`, `_underline_`) is preserved as raw text,
  not parsed into marks — screenplay convention is plain Courier.
- Dual dialogue is parsed/generated (`^`) but ScreenplayView renders
  cues stacked, not side-by-side columns.
- Page estimate is a formatted-line heuristic (wrap widths 60/33/25,
  55 lines/page), not a paginator; no widow/orphan or MORE/CONT'D.
- Title page accepts the standard key set only (Title, Credit, Author,
  Draft date, Contact, Copyright, Notes, etc.); unknown keys at file
  start are treated as body text rather than swallowed.

## Tests

`npx vitest run tests/screenplay.test.ts` — 23/23 passed
(parse of all element types + title page, forced elements, uppercase
action guard, FADE IN:, dialogue-block notes, round-trip stability +
generator fixed point, forced re-emission, classifyLine context cases,
suggest/cycle, scene/character extraction, page estimation, document
mapping round-trip + label restore + corrupt-bodyJson fallback, class
names). `npx tsc --noEmit` clean at time of run.

Full suite at the same moment: 388 passed, 4 failed in
`tests/bridge.test.ts` (summary shape) — that is another stream's
in-flight bridge change, untouched by S4; screenplay file passed
within the full run.
