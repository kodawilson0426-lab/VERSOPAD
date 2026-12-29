# J2 — Focus-trap adoption everywhere + editor token hues (wave 3)

2026-12-28 evening. Closes H2 residual "palette/WordLab/panel hosts
still lack the trap" and G13 P2 G-L1/G-L2/G-P7 (+G-A1 editor half).
No commit/push/version bump. Files touched only:
`src/components/CommandPalette.tsx`, `src/components/WordLab.tsx`,
`src/components/BoardView.tsx`, `src/components/BinderPanel.tsx`,
`src/components/EntityPanel.tsx`, `src/components/SyncPanel.tsx`,
`src/editor/editor.css`, `src/design/tokens.css`,
`tests/cross-surface.test.ts`, this note.

## Shipped

1. **Live trap on the two true modal hosts in scope.** CommandPalette
   (initial focus = search input, as before; rAF focus + duplicate
   Escape case deleted) and WordLab (initial focus = close button,
   Settings/Help pattern, so opening does not pop the keyboard;
   duplicate document Escape effect deleted). Both: Tab/Shift+Tab
   cycle inside, Escape consumed in capture = exactly one layer per
   press (canvas/library handlers underneath no longer also fire),
   focus restores to the invoker on close.
2. **Board/Binder/Entity/Sync: opt-in sheet-host contract, not an
   unconditional trap.** None of the four is itself a modal —
   Board/Entity render inside the canvas tool sheet (host in
   CanvasScreen, not a J2 file), Binder/Sync render inline in the
   library. Trapping them unconditionally would strand keyboard
   users in an inline page section and exclude the tool sheet's
   header/tabs — a regression, so adoption is a uniform
   `onRequestClose?: () => void` prop: when a host supplies it (only
   when sheet-hosting), `useDialogFocusTrap` activates with the
   container resolved to the enclosing `[aria-modal="true"]` sheet
   (header/tabs included) or the panel root, Escape requests close
   of that one layer, focus restores to the invoker. Without the
   prop: zero behavior change. **Coordinator wiring (1 line each):**
   CanvasScreen `<BoardView onRequestClose={() => setToolTab(null)}>`
   and same for `<EntityPanel>`; Binder/Sync stay unwired while
   inline. Preferred end state is still one trap on the CanvasScreen
   tool-sheet host itself (covers flow/history/clips/etc. and avoids
   initial-focus re-steal on board↔entity tab switches); the panel
   contract is the correct fallback until that host adopts.
   The ~14-line contract block is duplicated in the four panels
   because panelUi was not a J2 file; move it into panelUi as a
   shared `useSheetHostTrap` when that file is next owned.
3. **Editor hues tokenized (G-L1).** All 13 section kinds now
   `var(--vp-section-<kind>, <graphite>)`; rhyme 0–7 tint is
   `color-mix(in srgb, var(--vp-rhyme-N) 26%, transparent)` with the
   token as underline — graphite/paper/contrast all follow the theme
   (previously only contrast overrode, in global.css; that override
   is now redundant but harmless, global.css not a J2 file). Note
   rhyme index→hue mapping now matches the token order StatsBar
   dots/FlowView already used (1=blue, 2=pink, 3=green…), so editor
   highlights finally agree with the dots; hues per index shift
   versus the old hardcoded palette. Worst-case body-text contrast
   on the 26% tint: 8.35:1 graphite / 10.09:1 paper / 9.84:1
   contrast (asserted ≥4.5 in tests).
4. **Missing tokens defined in all four theme blocks** (graphite,
   paper, contrast, paper media-fallback; paper copies identical):
   `--vp-color-warn` + `--vp-color-warn-soft` (EntityPanel referenced
   warn-soft before it existed, G13-L2 — its fallback always won;
   badge text now warn-on-warn-soft, ≥4.5:1 every theme, banner
   keeps danger border) and `--vp-section-chapter/-scene/-stanza/
   -act/-part` (editor + StructureRail referenced them; rail chips
   for novel/screenplay/poem kinds now resolve). Chip/warn text
   ≥4.5:1 on surface in every theme, asserted from tokens.css.
5. **Stale fallbacks + vh + durations in J2 files (G-L2/G-P7/G-A1).**
   Palette faint `#6d7284`→`#868da3` (×2); editor fallbacks were a
   stale light palette (`#b3541e/#1c1a17/#8a8175/#e5534b/#3a3f4d`,
   line-height 1.65) → graphite token values; selection text now
   `--vp-color-on-accent` (was surface, wrong on paper's dark
   accent); Pure Focus `9vh` top padding →
   `calc(var(--app-height, 100dvh) * 0.09)` (editor.css leaves the
   vh tripwire allowlist; screenplay remains); editor hardcoded
   160/180/220/240ms → duration/ease tokens (reduced-motion gates
   kept); SyncPanel accent-soft fallback 0.08→0.14; BoardView drag
   shadow → `--vp-color-shadow` (bare-color allowlist entry retired).
   Landscape canvas title 40px→44px and stats bar 42px→44px (H2
   residual).

## Tests (exact)

- `./node_modules/.bin/vitest run tests/cross-surface.test.ts
  tests/settings.test.ts tests/board.test.ts tests/wordlab.test.ts
  tests/creative.test.ts tests/phone-fit.test.ts
  tests/sections.test.ts tests/responsive.test.ts
  tests/reader.test.ts` → **345/345 passed** (9 files).
  cross-surface 27→31: palette/WordLab adoption + no-duplicate-Escape
  + initial-focus pin, four-panel contract pin (incl. never
  `active: true`), editor token-hue/no-bare-color/no-vh/no-stale
  pins, new-token presence in all theme blocks + computed contrast
  (section/warn on surface, warn on warn-soft, text on rhyme tint).
- `./node_modules/.bin/vitest run tests/wiring-sync.test.ts
  tests/wiring-canvas.test.ts tests/wiring-library.test.ts` →
  **163/163 passed** (3 files).
- `./node_modules/.bin/tsc --noEmit` → 1 error, in a concurrent
  lane's `src/audio/beatStore.ts` (unused `records`); **0 in J2
  files**.
- Full suite/APK/device not run (coordinator checkpoint; other
  lanes mid-edit in audio/native/library/wordlab).

## Residual risks

- No DOM test environment: trap adoption is static-contract +
  hook-math verified, not interaction verified. Palette/WordLab
  Tab cycling, Escape one-layer against canvas handlers, invoker
  restore, and WordLab close-button initial focus need Jane's
  Note10+ / hardware-keyboard pass.
- Board/Entity trap is dormant until the coordinator wires
  `onRequestClose` (or traps the CanvasScreen tool-sheet host);
  until then those tabs keep today's focus behavior. If wired
  per-panel, switching board↔entity remounts the trap and initial
  focus lands on the sheet's first focusable (Close tools) —
  acceptable, but the host-level trap avoids it.
- `board.ts` spine colors (not a J2 file): chapter/scene/stanza/
  act/part still hardcoded graphite hexes there; now that the
  tokens exist, its owner can switch them to
  `spine("chapter", "#c98f6d")` etc. like the other eight kinds.
- global.css contrast-theme section/rhyme overrides are now
  redundant with editor.css token hues (same values); removing them
  is a global.css-owner cleanup, not required for correctness.
- Rhyme/section hue shifts are visual changes Jane should eyeball
  in graphite + paper; contrast math is asserted, taste is his.
