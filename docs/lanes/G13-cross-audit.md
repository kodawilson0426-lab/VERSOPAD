# G13 — Cross-milestone application audit (2026-12-28 evening)

Jane 18:05 EST: every improvement/fix/pattern applies across ALL
milestones/workspaces/docTypes via shared components/tokens; audit each
milestone surface against the findings before the final checkpoint.

Method: read-only audit of source + lane notes G1–G5, G7–G12 (G6 note
had not landed at audit time; its code — board/binder/entity adoption —
was audited directly; G9 landed during the audit and confirms the
reader row below, incl. unwired status). No source edits; only this note + `tests/cross-surface.test.ts`
(23 static/pure-logic tripwires, 23/23 pass — see Tests). Static audit
only: no device/render proof anywhere below; Jane's device verdict
remains the gate for every phone-fit/motion cell.

Legend: **S** = covered by shared token/component (cited) · **L** =
covered locally in the surface · **G** = gap (id in Gap list) · **n/a**
= not applicable, reason given. A cell can be e.g. `S+L` or `S, G-x`.

Columns: **R** responsive breakpoints (all-Android) · **P** phone-fit /
touch / safe-area · **A** animation + reduced-motion · **Lk** look /
tokens · **H** hardening / error honesty · **Pr** private-data guard ·
**Se** settings respect · **D** docType universality (song / novel /
poem / screenplay / journal / general).

## Shared layer the matrix leans on

- Tokens `src/design/tokens.css`: graphite/paper/contrast palettes,
  fluid rem type `--vp-text-*`, `--vp-touch-target: max(44px,2.75rem)`,
  breakpoint token shifts at 600/840, `--vp-sheet-max-height` from
  `--app-height` (88%, 96% at max-height ≤500), duration/ease/stagger
  tokens zeroed under both reduced-motion switches.
- `src/design/global.css`: compact <600 / medium 600–839 / expanded
  ≥840 / short-height ≤500 / tiny ≤359 rules; `.vp-shell` keyboard-aware
  height + safe-area padding; `.vp-btn/.vp-icon-btn/.vp-input` 44px
  token targets; `.vp-sheet` capped/centered; automatic motion (sheet
  rise, menu pop, toast, banner, spinner, save-dot, chip spine glow)
  all inside `(prefers-reduced-motion: no-preference)` +
  `html:not([data-vp-motion="reduced"])`; opt-in utilities
  `.vp-anim-*`, `.vp-pressable`, `.vp-panel-shell`, `.vp-container`,
  `.vp-grid-cards`, `.vp-identity-card`, `.vp-layered-surface`,
  `.vp-goal-fill`, `.vp-board-card`, `.vp-verse-*`, `.vp-spine-glow`,
  `.vp-stats-tick`, `.vp-save-dot-pulse`.
- `src/creative/panelUi.tsx`: shared panel chrome (44px buttons/chips,
  content-token cap, safe-area bottom) for History/Clipboard/Inbox +
  G11 viewport helpers. `src/responsive.ts` (G12): typed viewport
  contract for all 11 surfaces — **not yet consumed by any screen**
  (G-R2). `src/settings.ts` (G8): store + `applySettings` attributes.
- Private core: `privateGates` (`src/screens/canvasWiring.ts`),
  `exportGuard/prepareExport` (`src/journal/session.ts`), bundle
  ciphertext validation (`src/sync/bundle.ts`), App-level background
  `lockAll` + `--app-height` (`src/App.tsx`).

## Matrix

| Surface | R | P | A | Lk | H | Pr | Se | D |
|---|---|---|---|---|---|---|---|---|
| M1 canvas/sections/rhyme (CanvasScreen, Editor, rail, stats, search) | S tokens/global; L editor gutter clamp + ≤380/≤500 rules in editor.css | S shell/sheet/safe-area; L toolbar scroll-x (G-P1), tool tabs 38px (G-T1) | S gated global; L editor toast/banner/pure keyframes, hardcoded 180–240ms (G-A1) | S depth/chip glow; editor section+rhyme hues hardcoded, contrast-only override (G-L1) | S save retry/backoff, lock clears plaintext (G3); find/replace catch→0 silent (G-H3) | S gates: analysis opt-in, no snapshot/clip/entity writes, lock drops state | focusDimming/rhymeHighlights/reducedMotion consumed in canvas; theme/font need applySettings (G-S1) | S all six: sections per type, placeholder/labels per type; stats bar song/poem only (specialist, ok) |
| M2 WordLab/flow | S sheet caps + 359/599/600 filter grids; flow.css <480 meta wrap, ≥600 | S sheet safe-area/scroll; mode tabs 44px | S panel/card/rhyme-in stagger adopted; analysis-lands only | S tokens/badges; saved-chip depth | L honest coverage counts, unknown never guessed (G4); seed merge in analysis path pending (G-D2) | documentText withheld when private; query word is user-typed only | rhymeHighlights via canvas rhymeGroups; sheet motion via tokens | S all six via palette/toolbar; rhyme value highest song/poem, not gated |
| M3 music (PerformanceStrip, audio) | L own 380/700 breakpoints, wrap-everything; not 600/840 system (G-R1) | L 44px targets incl. beat dots; no safe-area (host sheet) | L level-fill `transition:width 90ms` hardcoded (G-A1); no entrance adoption (G-A2) | S token vars; recording button `#fff` on danger (G-L1) | L G2 state machines, salvage, quota honesty; mic-permission JS wiring pending (G-H2) | **G-Pr1: `recordDisabledReason` never passed — private song/poem can record plaintext takes** | n/a editor settings; motion tokens only via global kill | **G-D1: perform tab song/poem only; `voice-notes` variant unwired for novel/screenplay/journal/general** |
| M4 board/binder/entities/goals | S panel-shell + card-min token grid (board); binder/entity stack+wrap | S 44px everywhere after G10; identity rows | S panel/card-in, board-card, goal scaleX, spine glow adopted | S tokens/identity; board spine colors hardcoded in `board.ts` (G-L1); entity `--vp-color-warn-soft` token doesn't exist (fallback always) | L drag resolver, continuity warn-only (G5); daily/session goal props unwired (G-D3) | S entity writes/badges gated, binder edits skip private (`skippedPrivateIds`) | n/a beyond theme/motion tokens | S all six: cards/goals/entities universal, labels per type |
| M5 screenplay (view, panels, fountain) | L 30rem local breakpoint + % columns; beat grid `minmax(160px,1fr)` no `min(100%,…)` (G-P2) | S 44px rows/move/revision chips in panels.css | n/a own motion; inherits global kill; no entrance adoption (G-A2) | S token vars; revision colors hardcoded industry palette (intentional, G-L1 note) | L pagination labelled estimate, Fountain round-trip fixes (G5) | S via canvas gates; script derived from unlocked body only | ignores editor font size (own 1rem Courier — specialist, note G-S2) | specialist screenplay only (correct); fountain export screenplay-only |
| M6 journal/private (JournalHome, session, crypto) | S content-token cap/center; calendar `repeat(7,minmax(0,1fr))` | L safe-area root, 44px chips; calendar cells ≈33px wide @320 (G-P3, documented tradeoff) | L chip transition token; no identity/stagger adoption (G-A2) | S token vars; no verse-texture/identity adoption | S lazy auto-lock expiry, locked-flag hardening (G3); no-recovery honesty in Help | S locked entries expose no title/body/tags; search never reads private body | auto-lock minutes surfaced; theme via tokens once applied (G-S1) | journal home is journal-only; private encryption itself works for any docType via canvas |
| M7 snapshots/clips/inbox/palette/presentation | S panelUi cap; palette `min(560px,100%)` + app-height clamp; presentation vmin type | S G11 fixes: 44px rows/chrome, safe areas, wrap | L own `vp-g11-*` keyframes, both reduced gates (should absorb G10 utilities, G-A2) | S panelColors/token vars; stale `#6d7284` faint fallbacks (G-L2) | L panel error/feedback states; inbox store-unavailable state honest | S capture gated + warnings passed in canvas; **inbox warning not passed in library (G-Pr2)**; pre-privatization lists visible with warning + cleanup action | motion via tokens/gates; presentation ignores editor font (own clamp, ok) | S all six via commands/tabs (tested) |
| M8 export (txt/md/docx/pdf/epub/fountain/json) | n/a file output; menu capped `100vw-24px`/72% app-height + scroll (editor.css) | S menu items 44px | S menu pop automatic | n/a document styling is format-native | S flush-before-export, share-cancelled vs failed distinguished; native share hardening (G1) | S `prepareExport`: ciphertext JSON or confirmed plaintext only | n/a | S all six × 6 formats, fountain screenplay-only (tested) |
| Cloud/sync (SyncPanel, bundle, providers, PocketBase) | L single stacking column in library cap; import list `min(420px,60dvh)` (G7 audit) | L choice labels ≥44px, anywhere-wrap; buttons via touch token | S banner/toast automatic; no panel-in/pressable adoption (G-A2) | S token vars/classes | S setup-needed first-class, typed errors, verify-after-PUT, real-server verified (G7); REGISTRATION-CLOUD.md Spark text stale (G-H1) | S whole-library ciphertext bundle, private plaintext refused per docType (G7 tests); replaced docs lock session | n/a app settings; sync config is its own store | S docType-agnostic by construction, all six × plain/private tested (G7) |
| Reader (model, ReaderMode, reader.css) | S mirrors 600/840/≤500 + local 380/340; own duplicate `useViewport` (G-R2) | L safe-area chrome, 52px controls, app-height root | L own keyframes + both reduced gates; auto-scroll reduced-motion veto in model | L local palette copies of tokens (sync-tested per G9 claim); verse/spine utilities not adopted | L locked/empty states, never-unlock contract | S locked private renders generic title, stored fields ignored (tested here) | typographyFromSettings + local override — **component unwired, defaults would be DEFAULT_SETTINGS (G-S1)** | S defaults for all six (bars/spines/mono per type) |
| Pure focus (canvas + decorations + HUD) | L HUD compacts ≤380, landscape rules; editor column token cap | L exit 48px safe-area; HUD nowrap+hidden overflow can clip goal/save @320 (G-P4) | L pure-in keyframes gated both switches; typewriter smooth unless reduced | S token vars; HUD fallbacks slightly off-palette | L HUD save state incl. error — but `aria-hidden` hides it from AT (G-P4) | exits on lock; no plaintext surface added | respects focusDimming + reducedMotion (G3) | S all six, toolbar + palette entry (tested via commands) |
| Settings/help (G8 panels) | S sheet system; themes 1/2/4-col by breakpoint | S ≥44px targets, switches 52×44 | S stagger/pop/verse-texture adopted (G10) | S is the theme source; swatch hex intentional | L damaged/throwing storage → defaults/session-only, not surfaced to user (note) | help states no-recovery + backup honesty | **G-S1: panels + applySettings + onboarding unwired in App/screens** | help covers all six docTypes |
| Library (cards, binder host, journal/inbox/sync views, palette) | S content cap/gutter tokens; type picker auto-fit 96px | view tabs 40px (G-T1); doc-card delete/title truncation w/o title attr (G-P5) | S card spine/depth/press automatic; no card-in stagger/`--vp-spine` per docType (G-A2) | S shared card CSS; inline token vars | L load/journal-body/inbox error states honest; create-private placeholder rollback | S private cards hide folder/tags/body; binder skips private; palette hints label private | no settings/help entry point yet (G-S1) | S create/defaults/search across all six |

## Gap list for the coordinator (priority order)

### P0 — privacy / dead capability
- **G-Pr1 (M3):** CanvasScreen mounts PerformanceStrip without
  `variant`/`recordDisabledReason`. A private song/poem can record
  takes stored unencrypted in IndexedDB — the one private-guard hole
  found. Pass `recordDisabledReason` when `isPrivate`.
- **G-D1 (M3):** same mount: `voice-notes` variant never used, perform
  tab gated song/poem, so novel/screenplay/journal/general get no
  voice notes despite G2 building them for exactly those types.
- **G-S1 (settings/help/reader):** `SettingsPanel`, `HelpPanel`,
  `ReaderMode`, and `applySettings` are not referenced from
  App/screens/main. Until wired: theme/font-size/line-height settings
  do nothing visible, onboarding never shows, reader unreachable.
  Canvas already consumes focus/rhyme/reduced from the shared store,
  so wiring is shell-only (G8 note has the contract). Apply before
  first paint + OS scheme/motion change listeners; pass real settings
  into ReaderMode (else DEFAULT_SETTINGS).
- **G-Pr2 (M7):** LibraryScreen mounts InboxPanel without
  `privateDocumentWarning`; ideas are plaintext local storage and the
  warning copy exists unused there.

### P1 — phone-fit / responsive consistency
- **G-P1 (M1):** toolbar is scroll-x with hidden scrollbar (editor.css
  G3 override): at ≤412px tools/export start off-screen with no
  affordance. Decide: wrap to two rows, collapse pills to icons under
  600, or visible scroll cue. Also fold editor.css canvas overrides
  into global.css (G3 residual) — they currently override design-lane
  classes from the editor stylesheet, incl. duplicate `@keyframes
  vp-toast-in` (editor.css vs global.css; winner depends on import
  order).
- **G-T1:** last sub-44 inline targets: CanvasScreen tool tabs 38px,
  LibraryScreen view tabs 40px (tripwire-allowlisted in tests).
  Landscape editor.css also drops title to 40px / stats bar 42px.
- **G-R1:** local breakpoint dialects remain: PerformanceStrip
  380/700, screenplay 30rem, editor 380, global legacy 420 + tiny
  359. Functional, but not the one 600/840 system Jane asked for;
  align or document as deliberate sub-breakpoints.
- **G-R2:** `src/responsive.ts` (G12) has zero consumers; ReaderMode
  re-implements `useViewport`. G12↔G10 mismatches stand: sheet
  presentation (side/centered-dialog vs shipped bottom/centered-card),
  sheet/panel caps, card-min token growth vs monotonic columns,
  `--vp-safe-*` vars don't exist. Pick one source per surface before
  screens start consuming either.
- **G-P2:** screenplay beat grid `minmax(160px,1fr)` lacks
  `min(100%,…)` — overflows containers <160px (narrow split-screen);
  board grid already does this right via token.
- **G-P3:** journal calendar cells ≈33px wide at 320px (G11 documented
  tradeoff; height is 44). Accept explicitly or scroll/6-col variant.
- **G-P4:** pure-focus HUD `nowrap` + `overflow:hidden` can clip
  goal/save text at 320px/large font; HUD is `aria-hidden` including
  the save-failed state.
- **G-P5:** doc-card title ellipsis without `title`/aria full text
  (G11 flagged); same check for binder/entity names (they wrap —
  ok) and reader jump rows (ellipsis, no title).
- **G-P6:** panelUi `PANEL_MAX_WIDTH_PX=760` hardcodes what tokens now
  shift to 820/920; helper math and shipped CSS diverge on
  medium/expanded. Same for `presentationFontPx` mirror.

### P2 — look / animation adoption
- **G-A2:** G10 opt-in utilities adopted only by WordLab/Flow/Board/
  Binder/Entity/Settings/Help. Not yet: library card stagger +
  `--vp-spine`, canvas `.vp-stats-tick`/`.vp-save-dot-pulse`/editor
  `.vp-rhyme-in`, performance panel-in/pressable, screenplay
  panel-shell/board-card, journal identity/verse, sync
  panel-in/pressable, history/clips/inbox/palette stagger (palette +
  presentation still carry G11-local keyframes), reader
  container/spine-glow. `.vp-container/.vp-grid-cards/
  .vp-layered-surface` have zero consumers anywhere.
- **G-A1:** hardcoded motion durations outside tokens: editor.css
  180/220/240/160ms transitions+animations (locally gated, so safe,
  but not the shared language), PerformanceStrip level-fill width
  transition (layout property; goal fills already moved to scaleX).
- **G-L1:** hardcoded color islands: editor section/rhyme hues (only
  contrast theme overrides — paper/graphite ignore section/rhyme
  tokens), `board.ts` spine colors, screenplay revision palette
  (industry colors, deliberate), audio `peaks.ts` canvas colors,
  PerformanceStrip `#fff` on danger (weak contrast in graphite/
  contrast themes), reader local palette duplication.
- **G-L2:** stale fallbacks: `#6d7284` faint in panelUi/CommandPalette/
  PresentationView/JournalHome/screenplay.css (token was raised to
  `#868da3` for contrast; fallback only shows if tokens fail to load,
  but it reintroduces the failing color), EntityPanel
  `--vp-color-warn-soft` references a token that doesn't exist.
- **G-P7:** vh-only paddings: editor `40vh/55vh` bottom, screenplay
  title page `18vh/12vh`, pure-focus `9vh` — keyboard/dvh-unaware
  (tripwire-allowlisted to editor/screenplay files).

### P3 — honesty / wiring leftovers from lanes
- **G-H1:** `docs/REGISTRATION-CLOUD.md` still says Firebase Spark +
  Cloud Storage (G7: Blaze required, effectively ineligible at $0).
  Fix before Jane registers anything.
- **G-H2:** native-ready but JS-unwired (G1): `micPermissionState`/
  `openAppSettings` (permanently-denied recovery copy),
  `secureStoreReset` recovery UI, `file_paths.xml` narrowing,
  Drive/Dropbox revoke via raw `fetch` bypassing HttpBridge policy.
- **G-H3:** silent catches that misreport: canvas find/replace
  exception → returns 0 ("0 replaced"); settings persist failure →
  session-only with no notice. Most other swallowing catches are
  commented best-effort cleanup — audited, acceptable.
- **G-D2:** WordLab slang seed not merged into canvas analysis path /
  FlowView props (G4 wiring note) — slang lines still read
  "estimated" in canvas stats/flow.
- **G-D3:** board daily/session/streak goal UI needs coordinator
  persistence + props (G5); currently total-goal only in app.
- **G-S2:** editor font-size setting reaches editor + reader only;
  screenplay/presentation/journal/board use own rem scales. Probably
  correct per surface, but it is a settings-respect decision to state,
  not discover.
- Focus trap + focus restore for sheets still missing everywhere
  (G8 noted; shared fix, all sheet surfaces).

## What is genuinely covered everywhere (verified, not assumed)

- Reduced motion: OS + in-app toggle both kill keyframes (global gate
  + kill blocks + zeroed duration tokens) and every file defining
  `@keyframes` handles it locally — pinned by test.
- No fixed width/min-width >360px in any CSS or inline style; content/
  sheet/panel caps + centering on tablet/foldable; keyboard-aware
  `--app-height` shell/sheets/palette; safe-area on shell, sheet,
  palette, presentation, journal, panels, reader, pure focus.
- Private guard: analysis opt-in, snapshot/clip/entity write omission,
  export prepareExport, sync ciphertext-only, library/binder/search
  never reading private body, reader never-unlock, lock clears
  on-screen plaintext, background lockAll. Sole hole: G-Pr1 takes.
- DocType: core tools (word lab, search, focus, pure focus, present,
  flow, board, entities, history, clips, details) + 6 export formats
  for all six types — pinned by test against `buildCanvasCommands` /
  `exportFormatsFor`. Specialists stay specialist (perform,
  screenplay, journal home, fountain).
- Error honesty pattern (setup-needed, typed errors, ambiguous
  outcomes admitted, malformed = error) is real in sync (G7) and
  echoed in audio (G2), canvas save/lock (G3), journal (G3/G11);
  exceptions are G-H3 only.

## Tests (exact)

- `./node_modules/.bin/vitest run tests/cross-surface.test.ts` →
  **23/23 passed**. Covers: shared 600/840/≤500 breakpoint contract in
  tokens/global/reader; no >360px fixed widths (CSS + inline); 44px
  touch token on shared controls + no new sub-44 inline targets
  (G-T1 allowlisted); safe-area/app-height presence per surface + no
  new vh-only heights (G-P7 allowlisted); reduced-motion double gate,
  all global animations inside no-preference gate, every @keyframes
  file handles reduced motion; no bare hex/rgba in .tsx outside var()
  fallbacks (G-L1 allowlisted); theme/settings attributes + canvas
  settings consumption; privateGates behavior, prepareExport/
  documentText-withheld/bundle/library-search references, reader
  never-unlock behavior; all-six-docType commands + specialist gating
  + private command omission + export formats; setup-needed/Blaze/
  no-recovery honesty copy.
- Assertions that would fail today were **not** weakened: sub-44
  targets, vh paddings, and bare-color islands are explicit
  allowlists naming the gap id, so fixing a gap stays green and any
  new violation fails.
- Full suite / tsc / APK not run (coordinator checkpoint; other lanes
  were mid-edit throughout — G6 note absent, reader/settings
  wiring still landing). Re-run cross-surface at integration: if
  coordinator wiring lands G-S1/G-Pr1/G-D1, add assertions for
  applySettings/ReaderMode/SettingsPanel references and
  recordDisabledReason passing, which deliberately do not exist yet
  because they would fail against the current tree.

## Residual risks

- Every phone-fit/motion cell is static math + source audit; no
  surface was rendered. Small phone, foldable/tablet, landscape,
  large font scale, keyboard-open, and TalkBack passes are still
  Jane/coordinator device work (all lanes agree).
- Audit snapshot is mid-integration: lanes were landing during the
  audit (global.css, editor.css, board adoption, ReaderMode all
  changed under it). Cells cite the state observed at ~18:10 EST;
  re-verify G-S1/G-Pr1/G-D1/G-A2 at the final checkpoint before
  claiming closure.
