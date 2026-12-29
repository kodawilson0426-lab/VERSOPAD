# K1 — Screenplay pagination depth (2026-12-28)

Additive only; no version bump, no commit/push. Files:
`src/screenplay/{fountain,index}.ts`, `src/screenplay/Panels.tsx`
(estimate source only), `tests/screenplay.test.ts`, this doc.
Builds on G5's labelled `paginateScreenplay` estimate; Fountain
parse/generate untouched (round-trip re-tested, input never mutated).

## Shipped

1. **MORE/CONT'D accounting** (default on, `moreContd: false` restores
   the G5 estimate exactly): a speech split across a page boundary
   reserves 1 line at the foot for `(MORE)` and 1 at the next head for
   the repeated cue (`JANE (V.O.) (CONT'D)` — extension kept, no double
   CONT'D if the source cue already carries one). Both lines are
   charged to page/total line budgets. Guards: a first segment needs
   cue + 2 dialogue lines (cue+(MORE) alone never strands — the speech
   moves whole instead), no single dialogue line stranded on either
   side, a parenthetical is moved with its dialogue rather than left
   at the foot (single-column speeches), short speeches still move
   whole, exact-fit speeches gain no markers. Dual dialogue: each
   column that actually crosses gets its own continuation record; the
   markers share one line of height, and a finished column gets none.
   Result gains `continuations[]` (`DialogueContinuation`: cue index,
   speaker, from/to page, labels, `reservedLines: 2`) and per-page
   `continuationLines` + `continuationMarkers`. Placements now mark
   `splitAcrossPages` per element (cue ≠ split when its dialogue
   continues) and page `elementIndexes` only lists elements with lines
   on that page. Long prose widow fix rides along (111 lines →
   55/54/2, not 55/55/1).
2. **Scene page-break rules**: `scenePageBreak: "flow" | "new-page"`
   (default flow = G5 packing + heading widow control). New-page
   starts every scene heading fresh, never inventing a blank page
   (first scene, after an explicit `===`, after an exactly-full page).
   `actPageBreak: true` does the same at act sections. Both honoured
   by `extractScenes(script, options)` scene page estimates.
3. **Title page**: new `paginateScript(script, options)` (and
   `options.titlePage` on `paginateScreenplay`) reports
   `titlePage: { entryCount, pages: 1, countedInScriptPages: false,
   label }` — one unnumbered page, excluded from script pages,
   runtime, and scene positions; `totalPagesIncludingTitlePage`
   carries the print total, and the label gains
   `· + unnumbered title page`. Title-only script: 0 script pages,
   1 total. SceneList now estimates via `paginateScript`, so the
   title-page note surfaces in the app. Blank entries invent nothing.
4. **Per-act runtime**: acts detected from Fountain sections
   (`isActSection`: `# Act One`, `# ACT 2`, `## Act II - The Turn`;
   "Act Break"/sequences/centered ACT ONE do not count). `acts[]`
   (`ActEstimate`) gives label, start `pageEstimate`, fractional
   `estimatedPages` and `estimatedRuntimeMinutes` at eighth precision
   (1 page ≈ 1 min, `runtimeLabel` like `~2 3/8 min`), and scene
   count. Spans run first-printed-element to first-printed-element,
   so forced-break blank remainder charges to the act before it and
   deliberate leading blank pages are not screen time. Material
   before the first act heading is an explicit `preamble` entry
   ("Before Act One") so act pages sum to the script estimate
   (modulo eighth rounding / leading blanks). Empty acts report 0.
   No act sections → `acts: []`.

Estimate honesty preserved: `isEstimate: true`, label still carries
"(55 lines/page estimate)"; options echo back (`moreContd`,
`scenePageBreak`). `estimatePages(elements, options?)` passes options
through and still returns script pages only.

## Tests

- `npx vitest run tests/screenplay.test.ts`: **61/61 pass** (was 51;
  +10 K1 known-case tests: exact 55/14 split budget, opt-out = G5
  numbers, exact-fit/short/cramped no-marker cases, multi-page
  55/55/15, parenthetical move 54/12, dual + uneven dual, scene
  flow/new-page/explicit/full, title-page totals, act sums +
  preamble + empty act + lookalikes, act break, mixed-script
  invariants + round-trip + non-mutation).
- `npx tsc --noEmit`: clean (whole project).
- Scratch fuzz (not committed): 400 generated scripts × 6 option
  sets = 2,400 paginations — no page over budget, page lines sum to
  total, continuation markers present on both pages, placements in
  range, act sum never exceeds script estimate beyond rounding.

## Residual risks / next wiring

- Still a model, not a typeset proof: no font-metric proofing,
  revision-page (A/B) rules, or scene-number margin rules; a split
  can still land mid-parenthetical in dual columns, and a
  parenthetical-first continuation segment is allowed.
- Act runtime inherits the 1 page ≈ 1 minute rule and charges
  forced-break blank remainder to the preceding act — consistent
  with the total, but an act starting on a fresh page after a short
  previous act reads longer than its dialogue alone.
- Title page is modelled as exactly 1 page however long the contact
  block runs; overflow title pages are not estimated.
- UI: only the SceneList label changed. Surfacing `acts[]`,
  continuations, and the scene/act break options in settings is
  coordinator wiring (outside lane files).
