# Lane G10 — animation language, look overhaul, responsive system

2026-12-28 evening (Jane 18:03 + 18:04 adds). Graphite/amber identity
deepened, not replaced; original CSS only, no external assets, no
generic button-grid look. The design layer is the **shared layer for
every milestone**: utilities below are generic so library, canvas/
focus, Word Lab, performance, board/binder/entities, screenplay,
journal, sync, reader, and settings/help all get the same motion,
look, and phone-fit by adopting classes — not by re-implementing.
No version bump, no commit/push. Note10+ is one reference viewport,
not the target.

Files touched (mine only): `src/design/tokens.css`,
`src/design/global.css`, `src/wordlab/flow.css`,
`src/components/{WordLab,FlowView,BoardView,BinderPanel,EntityPanel,
SettingsPanel,HelpPanel}.tsx`, this note. (Those files also carry
other lanes' uncommitted work; I edited only motion/look/fit.)

## Motion system (tokens.css + global.css G10 block)

Tokens: `--vp-duration-{instant 80,fast 140,med 220,slow 340,sheet
380}ms`; `--vp-ease-{standard,decel,accel,sheet,pop}` (sheet = restrained
spring `cubic-bezier(.32,1.12,.38,1)`, slight overshoot, no bounce);
`--vp-stagger-step: 28ms`. Legacy `--vp-motion-fast/med` kept as
shorthands (now composed from duration+ease) so existing call sites
keep working; `--vp-motion-sheet` added.

Hard rules, enforced by construction:
- Keyframes animate **transform/opacity only** (audited below).
  Shadows/gradients are static paint, never transitioned. Goal fills
  moved from `width` transition to `scaleX`; switch knob from `left`
  to `transform`.
- **Nothing animates on the typing path.** Entrances run on mount or
  when analysis lands; transforms never shift layout under a cursor.
  Entrance fill is `backwards`, never `forwards` — a forwards fill
  would permanently override inline drag/press transforms.
- **Reduced motion, both switches:** every `animation:` declaration
  lives inside `@media (prefers-reduced-motion: no-preference)` AND
  is scoped `html:not([data-vp-motion="reduced"])`. Either OS reduced
  motion or the in-app toggle disables all keyframe motion. Duration
  tokens + stagger step are zeroed under both conditions in
  tokens.css, so transitions collapse too; the pre-existing kill
  blocks remain as a second belt. The old ungated sheet/save/spinner
  animations were removed and re-homed inside the gate.

### Class contract for other lanes / coordinator

| Class | Use | Notes |
|---|---|---|
| `.vp-anim-sheet-rise` / `.vp-anim-backdrop-in` | any bottom sheet + backdrop | `.vp-sheet`/`.vp-sheet-backdrop` already get this automatically |
| `.vp-anim-panel-in` | panel/section/editor entrance | fade + 8px rise, 340ms |
| `.vp-anim-fade-in`, `.vp-anim-rise-in` | generic entrances | rise-in staggers via `--vp-i` |
| `.vp-anim-card-in` | card/list stagger entrance | set `--vp-i` (0-based) per item; delay capped at 12 steps in CSS |
| `.vp-rhyme-in` | rhyme highlight stagger | **only when analysis lands, never while typing**; `--vp-i` per highlight, capped |
| `.vp-anim-pop-in` | chips, menus, small pops | spring pop, `--vp-i` stagger |
| `.vp-pressable` | inline-styled buttons/chips | press scale + disabled fade; keep your inline look |
| `.vp-board-card` + `--dragging` / `--drop-target` | board/reorder cards | lift shadow static, transform/opacity transitioned |
| `.vp-save-dot-pulse` | save dot settle on write completion | `.vp-save-status--saving` dot breathing is automatic |
| `.vp-stats-tick` | stats number tick | coordinator re-keys the value node on change to replay |
| `.vp-spine-glow` | active section/chapter spine | opacity pulse; selected rail chip spine glows automatically |
| `.vp-goal-fill` | progress/goal fills | pair with inline `transform: scaleX(p)`, width 100% |
| `.vp-layered-surface` | card/panel recipe | gradient + top light edge + card shadow |
| `.vp-identity-card` | spine identity card | set `--vp-spine` to section/doc-type color (default amber) |
| `.vp-spine` | standalone spine bar | gradient from `--vp-spine` |
| `.vp-verse-texture` | verse-line motif texture | sheets, empty states, reader, journal — CSS only |
| `.vp-verse-divider` | section divider | long line, V notch, short line |
| `.vp-panel-shell` | bounded panel container | max-width token, internal scroll, safe-area padding |
| `.vp-container` / `.vp-stack` / `.vp-cluster` / `.vp-grid-cards` | layout primitives | grid columns `minmax(min(100%, --vp-card-min-width), 1fr)` — cannot overflow |
| `.vp-hide-{compact,medium,expanded}`, `.vp-only-{compact,medium,expanded}` | breakpoint visibility | see breakpoint contract |

Automatic (no adoption needed): sheet rise + backdrop fade, menu pop,
toast rise, banner/create-form/confirm panel-in, empty-state fade,
spinner, save-dot breathing, selected-chip spine glow, button/icon/
chip press + hover lift (hover only under `(hover:hover) and
(pointer:fine)` — touch never gets sticky hover), library doc-card
spine/depth/press, focus ring + halo.

## Look depth (within graphite/amber)

Layered surfaces everywhere: ambient amber stage-light pool behind
the shell (static gradient), sheet/card/button gradients with a top
light edge, `--vp-shadow-{card,lift,sheet,pop}` depth tokens, verse-
line texture + V-cut motif, gradient section spines with glow on the
active one, library cards gain spine + depth + wordmark underline
via shared CSS (LibraryScreen untouched), Word Lab badges/rows,
settings preview on verse texture, flow bar-start rule fades from
amber, internal-rhyme glow. `color-mix` tints derive from theme
tokens so paper/contrast themes inherit the depth; solid fallbacks
precede gradient declarations for older WebViews.

## Responsive breakpoint contract (all Android form factors)

CSS px = Android dp in the WebView. **Width:** compact `<600`
(phones, foldable cover, split-screen), medium `600–839` (foldable
open, small tablets, landscape phones), expanded `≥840` (tablets).
**Height is a separate axis:** `max-height:500px` rules compact the
chrome for landscape phones (915×412, 640×360) and keyboard-open
states; sheet cap keys off `--app-height` (visualViewport), so the
keyboard shrinks the sheet, never covers its scroll region.
Tiny-compact `≤359px` rules drop sheet subtitles and stack search.

Token shifts per breakpoint (tokens.css): `--vp-content-max-width`
760/820/920, `--vp-sheet-max-width` 760/680/720 (medium/expanded
sheets are centered columns/cards with backdrop inset, not stretched
phone sheets), `--vp-panel-max-width`, `--vp-card-min-width`
10/11/12rem, `--vp-gutter: clamp(.75rem,4vw,1.5rem)`,
`--vp-sheet-max-height` 88% of `--app-height` (96% when short).
Fluid type: `--vp-text-*` are `clamp()` with **rem bounds** — the vw
term nudges between phone and tablet, Android font scale stays in
charge. Spacing tokens are rem-based; `--vp-touch-target:
max(44px, 2.75rem)` grows with font scale. No fixed-height text
containers (min-height + flex-wrap + internal scroll), so enlarged
fonts grow controls instead of clipping. Foldable posture: no
fixed-width assumptions anywhere in my surfaces; center-column
max-widths + `min(100%, …)` grids tolerate hinge/split widths.
Safe-area insets applied to shell, sheet backdrop/scroll, panel
shell, container, stats, library.

### Viewport verification (static layout math from shipped rules)

No device/browser render was available to this lane; sizes below are
computed from the tokens/rules above (sheet = min(available,
sheet-max), cap = height factor, board columns from card-min token).
Coordinator/Jane device pass still required — see risks.

| Viewport | Class | Sheet w × max-h | Content | Board | Overflow |
|---|---|---|---|---|---|
| 320×568 | compact tiny | 320 × ≤500 | 296 | 1 col × 296 | none |
| 360×640 | compact | 360 × ≤563 | 331 | 2 col × 161 | none |
| 412×915 | compact | 412 × ≤805 | 379 | 2 col × 185 | none |
| 600×960 | medium | 568 × ≤845 | 520 | 2 col × 255 | none |
| 800×1280 | medium | 680 × ≤1126 | 632 | 3 col × 204 | none |
| 915×412 | expanded, short | 720 × ≤364 | 672 | 3 col × 217 | none |
| 640×360 | medium, short | 608 × ≤346 | 560 | 3 col × 180 | none |

Font scale 1.3: touch target 57px, base text ≤22px, rem spacing
grows, sheets/panels scroll internally — no clipping by construction.

## Applied to my components (no behavior changes, no fake controls)

- **WordLab:** result + mode-result stagger (`--vp-i`), saved-chip
  pop, section panel-in, mode tabs 44px + pressable. Sheet motion/
  sizing automatic.
- **FlowView/flow.css:** panel-in, first-16-lines rise stagger (long
  docs don't churn below the fold), end-word + internal-rhyme
  `.vp-rhyme-in` stagger, bar-start amber rule, compact meta wraps
  under the line (<480px) instead of crushing lyric text, medium/
  short-landscape padding, hover slide (pointer only).
- **BoardView:** panel-shell + panel-in, card stagger + board-card
  lift/drop-target classes, selected spine glow, container-safe grid
  (`min(100%, token)`), grip/move/chips 44px + pressable, goal fill
  scaleX, goal input 44px/1rem/`min(120px,100%)`.
- **BinderPanel / EntityPanel:** panel-shell + panel-in, identity
  rows with stagger, entity editor panel-in (replays per entity via
  existing key), all targets raised to 44px, inputs/selects 1rem
  (no focus zoom, font-scale safe), binder goal scaleX, link rows wrap.
- **SettingsPanel / HelpPanel:** group/section rise stagger, theme
  card pop, preview verse texture + rhyme-in demo, help spine
  gradient + type stagger, mark pop. Sheet sizing automatic
  (themes 1-col tiny / 2-col compact / 4-col medium+).

## Every-milestone coverage + coordinator gaps

Shared patterns land everywhere the classes/tokens are used; surfaces
I don't own need only class adoption (no new CSS) to inherit motion,
look, and fit:

| Surface | Covered automatically | Adoption gap for owning lane/coordinator |
|---|---|---|
| Library (M1/M4) | doc-card spine/depth/press/hover, empty texture, create-form/banner/toast motion, content max-width/gutter tokens | add `.vp-anim-card-in` + `--vp-i` to doc cards, `--vp-spine` per docType; LibraryScreen untouched by me |
| Canvas + focus (M1) | sheet/menu/toast/save-dot/chip-spine-glow, chrome opacity tokens, editor sheet depth, focus ring | stats values: add `.vp-stats-tick` + re-key on change; save completion: add `.vp-save-dot-pulse`; editor rhyme decorations: `.vp-rhyme-in` when analysis lands (never typing); stage-light dim cross-fade already token-driven |
| Word Lab (M2) | done in this lane | — |
| Performance strip (M3) | pressable/btn/icon motion, duration tokens | adopt `.vp-anim-panel-in` on strip mount, `.vp-pressable` on transport buttons, `.vp-panel-shell` sizing; live line highlight must stay transform/opacity |
| Board/binder/entities (M4) | done in this lane | — |
| Screenplay panels (M5) | tokens, sheet/panel-shell, pressable, identity-card, grid-cards available | adopt panel-shell + card-in stagger + 44px targets in `src/screenplay/panels.css` surfaces; beat cards = `.vp-board-card` |
| Journal (M6) | verse texture, identity-card, panel-shell available | adopt identity rows + stagger; private-entry surfaces keep same motion (no special casing) |
| Sync panel (M7) | banner/toast/menu motion automatic | adopt panel-shell + panel-in + pressable; progress fills → `.vp-goal-fill` scaleX |
| Reader (M7/M8) | verse texture, spine, container tokens available | adopt `.vp-container` column, `.vp-spine-glow` on current chapter, panel/fade entrances; page turns transform/opacity only |
| Settings/help (G8) | done in this lane | coordinator wiring per G8 note still pending |
| Snapshots/history, clipboard, command palette, inbox | menu/pop/toast automatic where shared classes used | adopt pop/panel-in + stagger on lists; palette = sheet sizing tokens |

## Verification (exact)

- `npx tsc --noEmit` → clean at my checkpoint; a later re-run shows
  6 foreign concurrent errors in `src/screens/LibraryScreen.tsx`
  (unused vars, another lane mid-edit) — none in my files, not fixed
  per lane rules.
- `npx vitest run tests/settings.test.ts tests/board.test.ts
  tests/wordlab.test.ts` → **129/129 passed** (20+51+58). Full suite
  and APK build not run (coordinator checkpoint).
- Reduced-motion audit (scripted grep over my CSS): all **20**
  `animation:` declarations in global.css are inside the
  no-preference gate and scoped `html:not([data-vp-motion=
  "reduced"])`; flow.css has no animation declarations; my TSX has
  zero inline transition/animation. Only hardcoded transition
  durations in design CSS are the two pre-existing reduced-motion
  kill blocks (0.01ms). All other transitions use duration tokens
  (zeroed under both reduced-motion conditions).
- Keyframe audit: all 13 keyframes animate only `transform` and/or
  `opacity`.
- CSS brace balance: global/tokens/flow all balanced.
- Viewport table above computed from shipped tokens/rules for
  320×568, 360×640, 412×915, 600×960, 800×1280, 915×412, 640×360.

## Residual risks

- **No visual/device verification by this lane** — fit is proven by
  layout math + construction rules, not pixels. Jane/coordinator
  pass needed on a small phone, foldable/tablet if available, and
  landscape, plus a large-font-scale check. Note10+ remains a
  reference, not proof for other form factors.
- `.vp-panel-shell` nested inside a sheet scroll region can create
  nested scrolling (board/binder/entity when hosted in a sheet).
  Content stays reachable; coordinator may prefer hosting those
  panels in a bounded non-sheet container.
- `color-mix` needs a modern WebView (Chrome 111+); solid fallbacks
  keep older WebViews readable but flatter.
- Flow/WordLab stagger replays when lists remount (mode switch, new
  search) — intended; it does not replay on re-render with stable keys.
- Stats tick / save settle / editor rhyme-in / library stagger are
  contracts awaiting owning-lane adoption (table above), not yet live.
