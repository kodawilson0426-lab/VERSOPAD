# VersoPad — Identity Overhaul: Revised Plan Summary

Companion to `docs/BUILD-PAPER-IDENTITY.md` (full blueprint) and
`docs/BUILD-PAPER-IDENTITY.html` (designed reading version). This file is the
plan of record: what changes, in what order, and how "done" is judged.
Baseline: 4.5.0, Jane's screenshot verdict 2026-12-29. Docs only here; no code.

## 1. Why

Jane: rhyme colour-coding / scheme / flow and Pure Focus / Reader are alive.
ToolsHub is a wall of pill buttons, Word Lab has mode pills, the canvas
toolbar clips ("Word Lab" / "Pure focus" cut off — 700px+ in a 412px phone),
type is giant with low density, bottom sheets cover the canvas, cards are
generic dark rectangles, settings theme cards are text-heavy, and opening
tools lags. Correction: **"this ain't a daw its a writerspad."**

## 2. Identity: "The Pad"

- **Page** = writing surface, largest and quietest. **Margin** = instrument
  rail (counts, scheme letters, chord scribbles, tallies). **Ink is state**:
  amber `#e8b34b` = active only; rhyme colours = content only, never chrome.
  **Spine/binder tabs** = navigation. **Index cards** = movable structure.
  **Prompt book** = Reader / Pure Focus / performance.
- Graphite `#101114` ground kept; depth from surface steps + hairline seams,
  radii 6–10px, **pills abolished**, no rainbow icons / gradient blobs / glass
  / fake texture. Skeuomorphism functional-only (tabs, cards, stamps, tallies).
- Three type jobs, system fonts only: display serif (titles, headline word),
  UI sans (body/controls), instrument mono caps (margin labels, meta, stamps).
- Density: display 22–26, editor 16–17, body 14–15 (floor 14), labels 11 mono
  caps, meta/data 11–12. Contrast ≥4.5:1, targets ≥48dp, font-scale 1.3× safe.
  Explain once per family, not per section.

## 3. Navigation & key surface changes

- **ToolsHub → binder**: spine tabs grouped by writing act — Write / Shape /
  Sound-out / Knowledge / Keep — housing all 19 existing tabs (~125 sections,
  none deleted). Page preview centre; only active tab mounts; instant skeleton.
- **Word Lab**: headline word in serif, modes as margin stamps, ruled result
  rows, opens at peek.
- **Rhyme**: ink families with margin brackets. **Flow**: verse blocks on graph
  paper (kept alive, refined). **Music**: margin pulse + take cards,
  subordinate — chords as margin scribbles, no mixer/transport.
- **Board**: index cards with status stamps. **Journal**: wall calendar with
  ink tallies. **Library**: spines on a shelf, per-card actions collapsed to
  one sheet. **Settings**: inside front cover; theme cards show a mini page.
- **Toolbar recomposed**: two-zone (≤4 labelled primary acts + "More" sheet
  grouped by act). **Never-clip contract** with automated viewport sweep.
- **Sheets**: peek (~28%, default) / dock (~55%) / full (~92%, explicit only);
  a sheet may never cover the caret line.
- **Reader / Pure Focus**: behaviour kept as approved; un-forked onto shared
  tokens. Every other surface (StructureRail, StatsBar, Binder, Entity,
  Screenplay, Help, Sync, History, Clipboard, Inbox, CommandPalette,
  GlobalSearch, Presentation, ErrorBoundary, onboarding/empty states) has a
  spec in the build paper §7.

## 4. Motion

Calm weight. Spatial springs may overshoot only with gesture velocity; effects
(ink/opacity) never overshoot. Tokens: press / ink / margin / page / section /
settle / exit, authored as CSS `linear()` springs, transform/opacity only.
Sheet gesture physics (detents, rubber-band, velocity, interruptible), FLIP
card→page, never animate while typing, camera band 16–68% preserved, Pure
Focus never auto-opens, reduced motion honoured, haptics at commit only.

## 5. Performance fix

Root causes (audited on 4.5.0): `ToolsHub.tsx` is 55,298 lines / ~7.2MB chunk;
all 19 tabs / ~125 sections mount hidden; analysis recomputes per section with
no shared cache; unmount on close; blank (`null`) fallback; no memo discipline;
no budget test.

Fixes: mount active only + visited-set; per-tab dynamic import (shell ≤60KB
gz); preload on intent/idle; instant skeleton shell; memo + stable props;
shared analysis cache by document/text hash; virtualised lists;
`content-visibility`; catalogues out of the JS parse path; perf-budget CI tests.

Budgets (p95, warm, mid-range Android): shell paint ≤50ms, meaningful ≤100ms,
interactive ≤150ms, visited tab switch <50ms, no long task >50ms.

## 6. Build waves (file-disjoint lanes)

| Wave | Scope | Gate |
|---|---|---|
| W1 | Foundation: tokens, primitives, motion, sheet physics, analysis cache, perf harness | Primitives + budget tests run; camera/focus regression tests in place |
| W2 | ToolsHub binder spine + split (per-tab chunks, mount-active, skeleton) | §5 budgets met; pill wall gone; **APK to Jane** |
| W3 | Canvas / two-zone toolbar / margin rail / tallies / contents leaf | Never-clip sweep + caret-line rule green |
| W4 | WordLab stamps, rhyme brackets, flow graph paper, margin pulse + take cards | Alive-behaviour parity; **APK to Jane** |
| W5 | Library spines, board cards, binder, journal calendar, entity catalogue | Density targets; FLIP + settle physics |
| W6 | Reader/Focus un-fork, inside-cover settings + mini-page themes, help | Focus/camera regression green; Jane screenshot check |
| W7 | Panels migration: sync/history/clipboard/inbox/palette/search/screenplay/presentation/errors; inline→classes | All surfaces on primitives; inline-style budget met |
| W8 | Audit, a11y, perf audit, visual regression, docs, release | Full acceptance green; **APK + screenshots to Jane** |

## 7. Acceptance (summary; full list in build paper §9)

Never-clip sweep green; zero pill navigation; colour law audited; density
targets met at 412×915; sheets never cover caret line; performance budgets met
with mount-count test; motion tokens only + reduced motion + camera/focus
regressions green; all 19 tabs / ~125 sections reachable with existing test
suite green; screenshot set reads as "writer's pad," not DAW or generic dark
app. **Jane's verdict is the final gate.**

## 8. Standing rules (unchanged)

Original code/layout; no external assets; 100% free/open-source where needed
with licences respected; unbiased by design (no genre/era/style/theory school
or Jane's style favoured); all genres, all workspaces; readability floor kept;
camera/focus behaviour must not regress; additive — no working capability
removed to pay for identity; GitHub pushes queued for Jane's approval at
verified checkpoints, never half-written files. Risks and mitigations
(55k-line split, 320px margin, `linear()` WebView variance, density drift) are
named in build paper §10.
