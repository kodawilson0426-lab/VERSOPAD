# G5 — Screenplay + novel/board depth (2026-12-28)

Additive only; no version bump, no commit. Files: `src/screenplay/**`,
`src/board/**`, `src/components/{BoardView,EntityPanel}.tsx`
(BinderPanel untouched), `tests/{screenplay,board}.test.ts`.

## Findings (what was thin / broken)

- Page estimate was `ceil(chars/width)`: no word wrap, inline `[[notes]]`
  and emphasis counted as print, dual dialogue counted twice (stacked),
  cue extensions/scene numbers ignored, page break after an exactly-full
  page invented a blank page, scene page estimates rounded across page
  boundaries, no widow control, no per-element placement.
- Fountain round-trip bugs: note/boneyard inside dialogue regenerated
  with a blank line so following dialogue reparsed as action; text after
  a `[[note]]` / `/* boneyard */` closer was silently dropped;
  `!BANG`/`!CRASH` forced action regenerated unforced and reparsed as
  cue+dialogue; bare cue interrupted by transition/heading orphaned.
- Goals: only total-goal progress + ms-based pace (DST/wrong-day math,
  "0 days" label). No daily/session goals, no streaks/history model.
- Continuity: link-vs-mention only. Possessive mentions ("Mary's") were
  missed, Unicode names/hyphen boundaries were ASCII-only, multi-word
  names needed exactly one space. No collision/spelling-variant checks.
- Drag: `pointercancel` emitted a reorder; drop far outside the board
  targeted the nearest card; drop target was the stale last-move state;
  a second finger could steal/leak a press; click-suppression flag never
  expired (ate the next genuine tap); no edge auto-scroll.

## Shipped

1. **Pagination estimate** (`paginateScreenplay` in `fountain.ts`,
   exported from `src/screenplay/index.ts`): industry model — 55
   formatted lines/page, per-element column widths (action/scene 60,
   dialogue 33, parenthetical 25, cue 40, dual columns 29), greedy word
   wrap + hard-wrap, inline notes/emphasis non-printing, dual dialogue
   side-by-side (taller column), speech blocks, scene-heading widow
   control, long prose/speech splitting without stranded lines, explicit
   page breaks (no invented blank page; leading break leaves page 1
   blank). Returns labelled estimate (`isEstimate`, label with
   lines/page), whole pages, eighths, ~runtime (1 page ≈ 1 min),
   per-page element indexes, per-element placements. `estimatePages`
   and `extractScenes` now derive from it. SceneList shows the labelled
   estimate when given a script. Fountain round-trip preserved (tested).
2. **Novel goals** (`src/board/goals.ts`): `WritingDay` history with
   local date keys (`localDateKey` w/ IANA zone + fallback),
   DST-immune calendar arithmetic (`addDaysToDateKey`, `diffDateKeys`),
   `sanitizeWritingDays`/`recordWritingDay` (merge dupes, clamp ≥ 0),
   `writingStreak` (unwritten today doesn't break it; longest, 7/28-day
   totals, active-day average), `dailyGoalProgress`,
   `sessionGoalProgress` (net deletions shown honestly). `goalPace` now
   counts calendar days (optional `timeZone`) and labels due-today.
   BoardView/GoalEditor accept additive `writingDays`, `dailyGoalWords`,
   `sessionGoalWords`, `sessionStartWords` and render daily/streak/
   session lines only when supplied — coordinator still needs to persist
   history and pass these props for it to appear in the app.
3. **Continuity** (`src/board/entities.ts`, `panels.ts`, EntityPanel):
   mention matching fixed (possessives incl. plural, Unicode/hyphen
   boundaries, flexible spaces in multi-word names). New
   `consistencyIssues` / `entityConsistencyWarnings`: name/alias
   collisions across entities, capitalized spelling variants (edit
   distance 1 incl. transposition, capped, with section/line evidence),
   unused alias / name-only-by-alias, mid-sentence case drift
   (ALL-CAPS cues exempt). Warnings only — nothing auto-rewrites text or
   entities; EntityPanel merges them into existing warnings.
4. **Board drag** (`panels.ts`, `BoardView.tsx`): bounded drop target
   (28px outside tolerance; farther = cancel/null; malformed/duplicate
   rects ignored), `resolveDragDrop` (cancel/self/stale → emit nothing;
   result always an exact permutation), `pointercancel` never emits,
   target recomputed at release point, single-press/multi-touch guard,
   cancel if board becomes unmovable mid-drag, expiring click
   suppression, edge auto-scroll (`dragAutoScrollDelta`). HTML5 drag
   uses the same resolver.
5. **Fountain edges**: all round-trip bugs above fixed and tested
   (dual dialogue + extension, centered, forced/lowercase transitions,
   notes/boneyard in dialogue + trailing text + unclosed-to-EOF,
   forced action lines, bare-cue interruptions). Completed speech keeps
   the canonical blank line before transitions.

## Tests

- `npx vitest run tests/screenplay.test.ts tests/board.test.ts`:
  **102/102 pass** (was 77; +25 G5 tests).
- `npx tsc --noEmit`: no errors in G5 files. Foreign concurrent-lane
  errors (not touched): `src/editor/decorations.ts(267,20)` TS2339,
  `src/sync/webdav.ts(385,10)` + `(713,9)` TS6133,
  `src/wordlab/lexicon.ts(66,35)` TS4104.

## Residual risks / next wiring

- Pagination is a model, not a typeset proof: no MORE/CONT'D lines,
  revision-page rules, or font-metric proofing; label says estimate.
- Daily/session UI needs coordinator persistence of `WritingDay[]`
  (per document or global — product decision) + passing the new props;
  recording deltas on save is not wired (outside lane files).
- Spelling-variant check is heuristic (capitalized tokens, distance 1):
  can false-positive on intentional similar names; warn-only by design.
- Touch drag card does not follow the finger (scale + target outline
  only); following would need original-rect snapshotting that survives
  auto-scroll. Needs on-device feel check (Jane) like all touch paths.
- Note/boneyard text containing its own closer (`]]` / `*/`) still
  cannot round-trip — inherent Fountain limitation, now at least the
  trailing text is preserved as action/dialogue instead of dropped.
