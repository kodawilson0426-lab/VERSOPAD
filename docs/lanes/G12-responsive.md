# G12 — Responsive viewport system + multi-size test matrix

Jane (2026-12-28 18:04 EST): fit ALL Android phones (small / standard /
large), foldables, tablets, landscape/portrait, aspect ratios,
densities, font scales. Note10+ is one reference, not the target.
Follow-up: apply to EACH milestone/workspace/docType via shared
components/tokens — one system, no per-surface reinvention.

## Files (this lane only)

- `src/responsive.ts` — pure typed viewport logic + `useViewport` hook.
- `tests/responsive.test.ts` — 35 tests, full size matrix.
- This note. No design/screens/components/STATE files touched, no
  version bump, no commit (coordinator integrates).

## Contract

Breakpoints on CSS px (= Android dp, already density-independent):
**compact <600 · medium 600–839 · expanded ≥840** width;
**short height ≤500** (landscape phones, split-screen);
orientation portrait/landscape (square = portrait).
Class comes from the layout viewport (`innerWidth/innerHeight`, what
CSS media queries and split-screen see); the visual viewport feeds
keyboard-inset math only, so opening the keyboard never flips a class.

API: `classifyViewport(size, opts)`, `layoutFor(size, opts)` (shared
core + all surfaces), `surfaceLayoutFor(id, size, opts)`,
`useViewport(opts)` → info + layout + keyboard state (resize /
orientationchange / visualViewport listeners, exact cleanup, SSR-safe
fallback 360×640, identical snapshots don't re-render).
Options: `fontScale`, `rootFontSizePx`, `devicePixelRatio`.
Damaged input never throws; per-axis fallback.

### Viewport → shared decisions (test matrix, asserted verbatim)

| Viewport | Class | Orient. | Short | Lib cols | Editor max | Reader max | Sheet | Panel max | Rail |
|---|---|---|---|---|---|---|---|---|---|
| 320×568 small phone | compact | portrait | – | 1 | 288 | 288 | bottom | 320 | collapsed |
| 360×640 standard | compact | portrait | – | 1 | 328 | 328 | bottom | 360 | collapsed |
| 412×915 Note10+ ref | compact | portrait | – | 2 | 380 | 380 | bottom | 412 | collapsed |
| 480×1040 large phone | compact | portrait | – | 2 | 448 | 448 | bottom | 480 | collapsed |
| 600×960 fold-open/small tablet | medium | portrait | – | 3 | 552 | 552 | centered-dialog | 552 | visible |
| 800×1280 tablet | medium | portrait | – | 4 | 672 | 720 | centered-dialog | 560 | visible |
| 1280×800 tablet land. | expanded | landscape | – | 6 | 672 | 720 | side | 420 | visible |
| 915×412 phone land. | expanded | landscape | yes | 5 | 672 | 720 | side | 412 | collapsed |
| 640×360 phone land. | medium | landscape | yes | 3 | 592 | 592 | side | 288 | collapsed |
| 412×450 split-screen | compact | portrait | yes | 2 | 380 | 380 | bottom | 412 | collapsed |

Boundaries asserted: 599/600, 839/840 (incl. fractional .5), height
500/501. Gutter 16 compact / 24 medium+expanded. Editor cap =
42rem token (`--vp-editor-max-width`), reader cap 720, sheet height
fraction 0.88 (0.96 short-height) matching `--vp-sheet-max-height`.
Library columns monotonic in width (sweep 280–1600 asserted), min card
160px + 12 gap, cap 6; large font scale steps columns down.

### Every surface, per class (from the same core)

`layoutFor().surfaces` covers all 11: library, canvas, board-binder,
screenplay, journal, wordlab, music, sync, reader, focus,
settings-help. Each gets columns, panes (1|2), maxContentWidthPx
(null = full-bleed), panelPresentation + panelMaxWidthPx (shared sheet
rule), rail, gutter, chrome (full/compact/minimal). Highlights:

- **library**: grid cols above; list+detail 2-pane only expanded
  landscape; content cap 1200 expanded.
- **canvas**: editor column cap; structure rail visible only
  medium/expanded non-short, else collapsed chip strip.
- **board-binder**: 1 pane/1 col compact → 2 panes, 2 cols medium →
  2 panes, 3 cols expanded.
- **screenplay**: 640 Courier measure; outline pane joins expanded
  landscape.
- **journal**: library cols −1; 680 cap compact.
- **wordlab**: filter cols 2 compact / 4 above (matches G10 CSS);
  960 cap.
- **music**: 1 pane compact → 2 panes medium+; mixer panel follows
  shared sheet rule (side in short landscape).
- **sync**: single form column, 640 cap, every size.
- **reader**: 720 cap, minimal chrome; two-page spread only
  ≥1100 wide landscape non-short.
- **focus**: editor cap, rail hidden, minimal chrome, every size.
- **settings-help**: single column <840 (720 cap) → nav+content
  2-pane expanded (1200 cap).

Short height forces `chrome: "compact"` on non-immersive surfaces;
reader/focus are always minimal.

### Font scale, density, foldables, insets

- Font scale: UI chrome clamped 0.85–1.3×, editor/reader honored to
  2.0× (`clampFontScale`, `effectiveFontSizePx`); ≥1.3 = large-text
  (columns step down, class never moves).
- Density: bucket mdpi…xxxhdpi + hairline px reported; never changes
  layout class (CSS px already density-independent).
- Foldable posture: **size-only heuristic, honestly labelled**
  (`basis: "size-only"`, confidence low/none). No hinge API exists in
  the WebView and none is claimed. `dual-pane-candidate` ≥600 wide;
  `tabletop-candidate` wide-short landscape (≥560×<600, aspect ≥1.3)
  — also true of plain phone landscape, so it only licenses layouts
  correct either way (side sheets, no critical controls mid-band).
- Insets: `normalizeInsets`, `contentBoxFor`, `keyboardInsetPx`
  (layout vs visual viewport + offsetTop), `isKeyboardOpen` (≥120px,
  URL-bar movement isn't a keyboard), `bottomClearancePx` =
  max(safe, keyboard) — keyboard covers the safe area, never sum —
  `usableHeightPx` (no double-count), `sheetMaxHeightPx`,
  `readSafeAreaInsets(getPropertyValue)` for `--vp-safe-*` vars.

## G10 CSS alignment check (read-only; observed 2026-12-28)

Aligned after G10 landed: 600/840 width classes identical;
short-height ≤500 identical; sheet-height 0.88/0.96 identical;
wordlab 2/4 columns identical; editor 42rem identical.

Mismatches for the coordinator (not edited here):

1. **Sheet presentation**: G10 CSS is bottom-anchored compact+medium
   (medium gets rounded corners + margin, still `flex-end`) and
   centered-card expanded (incl. 1280×800 and 915×412 landscape).
   This contract says centered-dialog for medium portrait and **side
   sheet for landscape** (wide or short). Either G10 adds side-sheet
   CSS for landscape, or the coordinator overrides this contract to
   match shipped CSS. JS consumers must not assume side sheets render
   until CSS exists.
2. **Sheet/panel max widths**: tokens `--vp-sheet-max-width`
   760/680/720 and `--vp-panel-max-width` 760/820/920 by class vs
   contract panel caps (bottom ≤760, centered ≤560, side ≤420).
   Contract caps are narrower (dialog/side geometry); CSS currently
   allows wider sheets than the contract promises components.
3. **Card-min token growth**: `--vp-card-min-width` 10/11/12rem makes
   pure-CSS auto-fill library columns dip 4→3 crossing 840px and
   give 4 cols at 915 wide where the contract says 5. Contract keeps
   160px min for monotonic columns; align by capping token growth or
   driving grid columns from `layoutFor`.
4. **Content cap**: `--vp-content-max-width` grows 760/820/920;
   contract reader cap stays 720 (reading measure, intentional) and
   wide surfaces cap 1200 — shell width and reading width differ by
   design, but screens should pick one source per surface.
5. **Safe-area vars**: CSS uses `env(safe-area-inset-*)` inline;
   `--vp-safe-*` custom properties don't exist yet, so
   `readSafeAreaInsets` returns zeros until G10 exposes them
   (`--vp-safe-top: env(safe-area-inset-top, 0px)` etc.).
6. Legacy sub-breakpoints remain in CSS (420px stats/wordlab-era,
   380px editor, 359px tiny-compact). 359 tiny-compact has no JS
   counterpart — fine as CSS-only tightening, noted so nobody treats
   it as a fourth class.

## Verification

- `npx vitest run tests/responsive.test.ts` — **35/35 passed**
  (matrix rows, boundaries, all-11-surfaces sanity at every size,
  per-class surface spot checks, posture, density, font scale,
  inset math, fake-window hook seams incl. cleanup + SSR).
- `npx tsc --noEmit` (full project) — **clean**.
- Not done (coordinator/device): wiring `useViewport` into screens,
  on-device checks across real form factors, side-sheet CSS (item 1).
