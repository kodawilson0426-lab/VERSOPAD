# G11 — Phone-fit audit + panel refinement

Jane priority 2026-12-28 18:03 EST + adds: fit **all** Android
phones/tablets/foldables, landscape/portrait, aspect ratios, densities,
font scales; apply findings to **each milestone/workspace/docType**.
Note10+ (~412×915 CSS px) is one reference, not the target.

Scope honored: only the 11 assigned files + `tests/phone-fit.test.ts` +
this note. No `design/**`, screens, App, STATE edits; no commit/push/
version bump. G8/G10 were editing design concurrently (600/840px
breakpoints appeared in tokens/global during this lane) — read-only
here; component-local inline styles only. No G10 animation utilities
existed at audit time, so entrance motion is minimal transform/opacity
keyframes in-component, killed by both `prefers-reduced-motion` and
`html[data-vp-motion="reduced"]`; transitions use `--vp-motion-*`
tokens (already 0ms under reduced motion).

## Method / honest limits

Static audit of each surface + pure layout math extracted to
`src/creative/panelUi.tsx` and pinned in `tests/phone-fit.test.ts`
(18 tests). CSS px are density-independent in Android WebView, so
density is covered by construction; font scale is covered by rem text +
wrapping (no fixed-height text boxes in audited files). **Not** proven:
on-device rendering, real keyboard heights, WebView `dvh` behavior,
foldable hinge/posture, TalkBack. Jane's device verdict still required.

Viewport matrix: 320×568, 360×640, 412×915, 600×960 (foldable/small
tablet), 800×1280 (tablet), 915×412 + 640×360 (landscape), keyboard-open
(~300–450px visible height), large font scale (~1.3×).

## Per-surface audit (issue → fix)

| Surface | Issue found | Fix (in-file) |
|---|---|---|
| `creative/panelUi.tsx` (shared) | PanelButton 40px, FilterChip 36px (<44); panel root stretched full tablet width; select could overflow; textarea unbounded height; badge nowrap | Buttons/chips 44×44 min + motion-token transitions; root `width:100%`, `maxWidth:--vp-content-max-width (760)`, centered, safe-area bottom padding, `overflowWrap:anywhere`; select `flex:1 1 140px;maxWidth:100%`; textarea `minHeight:44;maxHeight:40dvh`; badge wraps. Pure helpers added (below) |
| History / Clipboard / Inbox panels | Inherited all panelUi issues; long branch/tag/title text | Fixed via shared panelUi (one fix, three surfaces); body text already `pre-wrap/anywhere`; rows already wrap. No per-file edit needed — verified, not assumed |
| `CommandPalette.tsx` | `10vh` top pad + `70vh` max-height ignore keyboard/safe areas (palette buried/clipped keyboard-open + landscape); rows ~40px, title squeezed by category+hint at 320px; footer nowrap | Safe-area padding, top `min(10dvh,56px)`; `maxHeight:min(calc(var(--app-height,100dvh)-32px),70dvh)`; width `min(560px,100%)` centered; rows `minHeight:44`, wrap, title `flex:1 1 160px` + anywhere; input 52px; list `minHeight:0`, overscroll contain; footer wraps; entrance rise animation, reduced-motion safe |
| `creative/PresentationView.tsx` | Chrome buttons ~32px; no safe areas; title nowrap-ellipsis hid meaning; `4.5vw` type balloons in landscape; edge tap zones 12% = 38px at 320px; hardcoded 240ms transition | Buttons 44×44; root `height:--app-height/100dvh` + all safe-area insets; header/footer wrap, title/label wrap anywhere; type `clamp(1.25rem,4.5vmin,1.75rem)`; tap zones `max(12%,44px)`; progress/slide motion via tokens + reduced-motion kill. Polished as-is; no Reader-Mode duplication |
| `JournalHome.tsx` | Tag chips 36px; calendar `repeat(7,1fr)` could force overflow; no safe-area bottom; long titles/previews | Chips 44px; grid `repeat(7,minmax(0,1fr))`; root safe-area L/R/bottom padding, already capped 760 + centered; title/entry/preview `overflowWrap:anywhere`; cell transition via token. **Residual:** calendar cell width ≈33px at 320px (≈44px height) — 7-across cannot reach 44px wide at 320 without horizontal scroll or dropping weekday columns; kept visible + tested honestly rather than hidden |
| `StructureRail.tsx` | Long section label pushed chip/actions off-screen; actions row horizontal-scroll trap; add/kind menus unbounded height (keyboard/landscape); rail stretched on tablet | Label ellipsis `maxWidth:min(40vw,220px)` + `title` + full aria-label (meaning preserved); actions wrap, label capped; menus `maxHeight:40% of --app-height`, scroll, overscroll contain; rail/menus capped 760 + centered. Chip scroll itself is intentional (structure strip) with scroll-padding |
| `StatsBar.tsx` | Global `.vp-stats__bar` is `overflow-x:auto` — stats + Lines toggle scroll-trap at 320px/large font; `.vp-lines` 38dvh ignores keyboard; line text ellipsis, no title | Inline override: bar wraps, no x-scroll, capped/centered; lines panel `maxHeight:min(38dvh,38% of --app-height)`; line `title` attr. **Coordinator:** fix `.vp-stats__bar`/`.vp-lines` in global.css so override can retire |
| `SaveStatus.tsx` | Unbounded width could squeeze canvas title / clip Retry at 320px | `maxWidth:min(52vw,320px)`, text ellipsis, full status in `aria-label` (incl. saved time), Retry pinned 44×44 `flexShrink:0` |
| `SearchReplaceBar.tsx` | Two inputs + 3 actions in fixed rows squeeze/clip at 320px + large font; unbounded height keyboard-open; long feedback overflow | Fields/actions wrap, inputs `flex:1 1 140px`, buttons `flex:1 1 120px` 44px, close 44×44; bar capped 760/centered, `maxHeight:60% of --app-height` scroll; feedback anywhere. Bottom-anchoring not possible from here (screen owns placement) — flagged below |

No fake controls added; no behavior/logic changes — layout, targets,
motion only.

## Per viewport class

| Class | Result after fixes |
|---|---|
| 320×568 small phone | All audited surfaces fit without x-scroll except intentional rail chip strip; calendar cells ~33×44px (residual above); palette/search/stats wrap to 2 rows |
| 360×640 phone | Fits; calendar ~38×44px; single-row stats at default font |
| 412×915 large phone (Note10+ ref) | Fits; calendar >44px cells; palette top-anchored with results clear of keyboard via `--app-height` |
| 600×960 foldable/small tablet | Panels/journal/rail/search/stats cap at 760 (full-bleed is correct here), palette caps 560 centered; presentation type caps 28px |
| 800×1280 tablet | Content caps 760 + centers instead of stretching; palette 560 centered; presentation measure caps 42rem |
| 915×412 / 640×360 landscape | Palette/search/menus height-clamped to visible height + scroll; presentation `vmin` type + wrapping chrome keeps body visible; stats wrap |
| Keyboard-open (~300–450px visible) | `--app-height`-based clamps (palette, search, rail menus, lines, presentation root) keep primary actions reachable; panel textareas cap 40dvh |
| Large font scale (~1.3×) | rem text + wrap everywhere audited; fixed px only for touch targets/padding; ellipsis only where `title`/aria carries full text (rail label, save status, stats line) |

## Pure helpers (panelUi, tested)

`TOUCH_TARGET_PX=44`, `PANEL_MAX_WIDTH_PX=760`, `VIEWPORT_CLASSES`,
`meetsTouchTarget`, `panelContentWidthPx` (cap+center math),
`clampPanelHeightPx` (visible-height/keyboard clamp),
`isLandscape`, `calendarCellWidthPx`, `presentationFontPx`.

## Milestone / workspace / docType mapping

Shared-component fixes land everywhere the component is mounted — all
docTypes (rap/novel/poetry/screenplay/journal/general) share canvas
chrome, palette, panels, presentation. Per-surface patterns must be
re-applied by owning lanes where flagged.

| Pattern | Lands via (shared) | Also must land on (per-surface, coordinator) |
|---|---|---|
| 44px targets | panelUi buttons/chips → History/Clipboard/Inbox (M7 creative, all docTypes); palette rows (M7); presentation chrome; journal chips (M6); search/save/rail already 44 via global | **Gaps found by grep, outside my files:** WordLab minHeight 38 (M1/M2), BoardView 34–38 + BinderPanel 30–40 + EntityPanel 34–40 (M4 novel/board), LibraryScreen 40 (M0/M4), CanvasScreen 38, global.css 30px control. Screenplay Panels (M5), PerformanceStrip (M3), SyncPanel/cloud (M8), Settings/Help (G8) not fully audited — assume same sweep needed |
| Cap 760 + center on tablet | panelUi root, JournalHome, rail, stats, search (M1/M6/M7, all docTypes) | Library cards/binder (M0/M4), WordLab sheet (global `.vp-sheet` already caps 760 ✓), board view (M4 — decide wider cap vs 760), screenplay panels (M5), sync/settings sheets (M8/G8) |
| Keyboard-aware height (`--app-height`, not vh) | Palette, search, rail menus, stats lines, presentation (M1/M7) | `.vp-sheet` global already uses `--app-height` ✓ (WordLab M1/M2, settings G8); editor.css `padding-bottom:40vh` (M0 editor, all docTypes) — check vs keyboard; any sheet in M3 audio/M5 screenplay/M8 cloud |
| Wrap, no x-scroll traps | Stats, search, rail actions, palette rows/footer, presentation chrome, panel rows | Canvas toolbar (M0/M1, global.css — many icon buttons, likely trap at 320px), PerformanceStrip groups `minWidth:110–160` (M3), WordLab filter grid (M2, global has 420px breakpoint ✓), board columns (M4) |
| Safe areas | Palette, presentation, journal, panel root bottom | App shell global already pads top/L/R, stats bottom ✓; toast bottom ✓; screens' bottom bars (M0), performance strip (M3), any fixed overlay (M5/M8) |
| Reduced-motion entrance | Palette, presentation keyframes + token transitions everywhere audited | G10 utilities should absorb `vp-g11-*` keyframes when they land; board/card stagger (M4), sheet drag (M1/M2), library↔canvas (M0) per RESEARCH-UI-UX animation language |
| Truncation keeps meaning (title/aria) | Rail label, save status, stats line, presentation title (now wraps) | Doc-card titles (M0 library, global ellipsis — add title/aria), binder/entity names (M4), snapshot/clip titles already wrap ✓ |
| Bottom-anchored primary actions | Panels are sheet-hosted (host decides); palette top-anchored by design (keyboard below) | Search bar placement + canvas toolbars are screen-owned (CanvasScreen) — coordinator: consider bottom anchoring above keyboard for search/WordLab triggers (M1, all docTypes); journal New-entry is top — consider FAB/bottom bar (M6) |
| Landscape sanity | Presentation vmin, palette/search/menu clamps | Editor + toolbar + stats combined height in 640×360 (M0/M1 all docTypes), performance strip (M3), board (M4) — needs device/emulator pass |

## Tests

- `npx vitest run tests/phone-fit.test.ts` — **18/18 pass** (viewport
  matrix, width cap, height clamp incl. keyboard/landscape, touch
  targets incl. shared styles, calendar honesty, presentation font,
  static regression guards).
- `npx vitest run tests/creative.test.ts tests/journal.test.ts` —
  **117/117 pass** (no panel/journal regressions).
- `npx tsc --noEmit` — clean at run time (foreign lanes editing
  concurrently; re-verify at integration).

## Residual device risks

1. Real keyboard height + WebView resize/`dvh`/`--app-height` behavior
   (Note10+ + one small phone + tablet) — unverified off-device.
2. Calendar cell width <44px at ≤360px (documented tradeoff above).
3. Foldable hinge/posture + split-screen multi-window — CSS px math
   holds, posture APIs not used.
4. Large font scale beyond 1.3× and display-size zoom — wrap logic
   should hold, untested on device.
5. TalkBack focus order with wrapped/duplicated title+aria text.
6. G8/G10 design changes landing after this audit may shift global
   classes my inline overrides sit on (`.vp-stats__bar`, `.vp-lines`,
   `.vp-rail__*`, `.vp-searchbar`) — re-check at integration.
