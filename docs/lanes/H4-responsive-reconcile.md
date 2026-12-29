# H4 — Responsive reconciliation (G12 contract vs G10 CSS vs G6 library)

Wave-2 lane, 2026-12-28. One source of truth per surface: the JS
contract in `src/responsive.ts` states the numbers, CSS renders
exactly those numbers, tests pin both sides (including reading the
CSS files). No commit/push/version bump.

Files: `src/responsive.ts`, `src/design/tokens.css`,
`src/design/global.css`, `src/screens/LibraryScreen.tsx`,
`tests/responsive.test.ts`, `tests/wiring-library.test.ts`, this note.

## Decisions (G12 mismatches 1–6)

1. **Sheet presentation — contract wins, CSS implemented.**
   Bottom sheet: compact portrait (base). Centered dialog: portrait
   ≥600 (was bottom-anchored at medium). **Side sheet: landscape**
   (medium/expanded, plus short landscape ≥560 wide) — full
   `--app-height`, right-anchored, width `min(420px, 45vw)`, grab
   handle hidden, slide-in-from-right animation (transform/opacity,
   same reduced-motion gate as all keyframes). Rationale: on a
   915×412 phone a bottom sheet covers 96% of the height and hides
   the writing surface; a side sheet leaves >55% of the width
   visible and gives the scroll region the full 412px. Media
   queries mirror `MEDIA_QUERIES.centeredDialog` / `sideSheet`
   verbatim in both CSS files. `sheetMaxHeightFraction` is now
   1 for side, 0.88 bottom/centered, 0.96 short bottom.
   Sheet-internal 4-column grids (Word Lab filters, settings
   themes) drop to 2 columns inside a side sheet — viewport is
   wide but the sheet is ≤420px.
2. **Sheet/panel/content caps aligned.** New contract constants
   `SHEET_CAPS` (bottom 760 / centered 560 / side 420 + 45%),
   `SHELL_CAPS` (760/820/920), `CARD_GRID`. `--vp-sheet-max-width`
   now shifts by *presentation* media query (760 base / 560
   centered / 420 side; old 680/720 width-class values removed).
   Centered backdrop pads 24px/side, so rendered width is
   `min(560, width−48)` = contract `panelMaxWidthPx`. Content and
   panel-shell tokens already shared 760/820/920; contract now
   exposes them as `contentMaxWidthPx` / `panelShellMaxWidthPx`.
   Reader 720 stays a deliberate reading measure, narrower than
   the shell cap (mismatch 4 resolved by naming, not merging).
3. **Library columns — G6 cap wins: 1/2/3 by class.** Document
   cards carry title + meta + search snippet + Read action; G12
   auto-fill would squeeze them to ~184px at 412 wide and ~165px
   at 1280 (6 cols). 1 compact / 2 medium / 3 expanded keeps cards
   ≥~280px, is monotonic (2→3 at 840, no dip), and matches shipped
   0.8.0 exactly. Large font scale (≥1.3) steps one column down.
   Journal columns decoupled: 1 compact / 2 above (was library−1).
   Card-min token growth capped at 11rem (12rem expanded step
   removed) so auto-fill grids (`.vp-grid-cards`, board) no longer
   dip 4→3 crossing 840.
4. **Safe-area vars exposed.** `--vp-safe-{top,right,bottom,left}`
   in tokens.css from `env()`, registered via `@property` as
   `<length>` so `getComputedStyle` resolves them to px and
   `readSafeAreaInsets` returns real values (unregistered custom
   properties return the raw `env()` token stream). Inline `env()`
   uses in global.css kept — same values; vars are the JS source.
5. **First `useViewport` consumer: LibraryScreen.** Grid columns,
   library measure (contract now owns G6's 860/1120; rendered
   `min(cap, width)`, visually identical at every size), and
   `--vp-sheet-max-width` inline on `<main>` come from the
   contract, overriding the scoped `LIBRARY_RESPONSIVE_CSS`
   grid/measure (kept as pre-JS fallback with identical numbers;
   `libraryWiring.ts` is another lane's file). Decision exposed as
   `data-vp-breakpoint` / `data-vp-sheet-presentation` /
   `data-vp-columns` for tests. No behavior regression: same
   columns/measure as 0.8.0 at every viewport.
6. Legacy sub-breakpoints (420/380/359) unchanged, still CSS-only
   tightening, not classes.

## Reconciled matrix (asserted in tests)

| Viewport | Class | Lib cols | Sheet | Sheet max w | Height frac |
|---|---|---|---|---|---|
| 320×568 | compact | 1 | bottom | 320 | 0.88 |
| 412×915 Note10+ | compact | 1 | bottom | 412 | 0.88 |
| 600×960 | medium | 2 | centered | 552 | 0.88 |
| 800×1280 | medium | 2 | centered | 560 | 0.88 |
| 1280×800 | expanded | 3 | side | 420 | 1 |
| 915×412 | expanded short | 3 | side | 412 | 1 |
| 640×360 | medium short | 2 | side | 288 | 1 |
| 412×450 split | compact short | 1 | bottom | 412 | 0.96 |

## Verification

- `npx vitest run tests/responsive.test.ts tests/wiring-library.test.ts
  tests/cross-surface.test.ts` — **115/115 passed** (41 + 47 + 27).
  Responsive grew 35→41 (CSS source pins: safe vars + @property,
  presentation token shifts, shell caps, card-min cap, side/centered
  geometry + gated slide-in, presentation decision table).
  Wiring-library grew 45→47 (contract↔`libraryGridColumns` sweep
  280–1600, LibraryScreen consumer source pins).
- `npx tsc --noEmit` — clean.
- CSS brace balance: global/tokens balanced. Full suite/APK not run
  (coordinator checkpoint; parallel lanes mid-flight in other files).

## Risks / follow-ups

- **Not device-verified.** Side/centered sheet geometry is proven
  by construction + source pins, not pixels. Jane/coordinator pass:
  landscape phone (Word Lab/settings/help/canvas tools sheets),
  fold-open/tablet portrait (centered dialog), large font scale.
- `@property` needs Chrome 85+ WebView; older WebViews ignore the
  registration and `readSafeAreaInsets` returns 0 (CSS layout still
  uses `env()` inline, so nothing visually breaks).
- `useViewport` first render uses the 360×640 fallback, then syncs
  in an effect: on tablet the library grid may paint 1 column for
  one frame before documents finish loading (grid renders after
  load in practice). Sheet cap var likewise syncs before any sheet
  can be opened.
- Font-scale column step-down is contract-only until a caller can
  supply a real system font scale; LibraryScreen passes none.
- Other surfaces' `maxContentWidthPx` (board/settings/music 1200
  expanded) remains decision data for adoption; only library +
  sheets + shell caps are rendered truth today. `.vp-panel-shell`
  renders the 920 expanded shell cap.
- Floating library action bar widths (728/1088 in libraryWiring
  CSS) still derive from the old measure−32; unchanged, consistent
  with the 860/1120 measure the contract now owns.
