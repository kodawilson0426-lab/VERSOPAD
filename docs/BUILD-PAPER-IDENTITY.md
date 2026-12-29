# VersoPad — Identity Overhaul Build Paper

**"This ain't a DAW, it's a writer's pad."**

| | |
|---|---|
| Status | Built as VersoPad 5.0.0 (identity overhaul integration, 2026-12-29). Device verdict + GitHub push queued for Jane. |
| Baseline | VersoPad 4.5.0 (Jane's screenshot verdict, 2026-12-29) |
| Scope | Every surface. Identity, density, motion, and the ToolsHub performance defect, treated as one overhaul — not a reskin. |
| Standing rules | Original code and layout. No external assets. 100% free/open-source where needed, licences respected. Unbiased by design — no genre, era, style, theory school, or Jane's own style favoured. All genres, all workspaces. Readability floor kept. Camera/focus behaviour must not regress. Additive: nothing that works today is removed to pay for this. GitHub pushes queued for Jane's approval at verified checkpoints, never half-written. |

---

## 0. The verdict this paper answers

Jane reviewed 4.5.0 screenshots and split the app cleanly in two.

**Alive — keep, refine, do not rebuild:**

- Rhyme colour-coding, rhyme scheme, and flow. These read as *ink on the page*: the writing itself is coloured, so the tool disappears into the work.
- Pure Focus and Reader. Clean, quiet, page-first. They already look like a pad.

**Basic — the reason for this overhaul:**

- **ToolsHub is a wall of pill buttons** — a text grid of 19 tabs. It reads as a settings menu for a DAW, not as part of a writer's pad.
- **Word Lab mode pills** — same pill-wall disease at smaller scale.
- **The canvas toolbar clips.** "Word Lab" and "Pure focus" are cut off: more than 700px of toolbar content is being poured into a 412px phone. This is not a styling nit; it is a layout contract failure. Nothing in VersoPad may ever clip a labelled control again (§5.3 makes this a testable rule).
- **Giant type, low density.** Screens show few things, very large. The app feels like it is shouting its labels and whispering its content — backwards for a writing tool, where the words are the content.
- **Bottom sheets cover the canvas.** Opening a tool hides the page you opened it for. The writing vanishes at the exact moment you asked for help with it.
- **Generic dark cards.** Rounded rectangles on near-black, interchangeable with any app. No material, no place, no identity.
- **Settings theme cards are text-heavy** — paragraphs describing a theme instead of showing a page in that theme.
- **Opening tools lags.** Measured root causes in §8; this is structural, not a tuning problem.

Jane's correction is the brief, and it is an identity correction, not a colour correction:

> "this ain't a daw its a writerspad"

VersoPad has music tools because writers of songs need them, the way a songwriter's notebook has chord scribbles in the margin. The moment the chrome looks like a DAW — transport bars, pill grids, channel-strip density, neon-on-black — the app has misidentified itself. Every decision in this paper is downstream of one sentence:

**VersoPad is a writer's pad. Music tools serve the writing, from the margin.**

---

## 1. Research synthesis — what the lanes taught us

This section records the evidence base so build lanes don't re-litigate it. Sources are cited by product/document; the synthesis (what we take, what we refuse) is ours and original.

### 1.1 Instruments that feel like objects (GarageBand, Drambo, Koala)

- **GarageBand** (Apple) proves a complex creative tool can present as a *place with objects* — instruments you touch, not menus you read. Lesson taken: tools should be graspable things with a fixed location and a visible state, not entries in a list. Lesson refused: literal skeuomorphic imagery (photographic wood, chrome). We take the object-ness, not the costume.
- **Drambo** (BeepStreet) shows deep modular power can stay legible through consistent module cards, colour used sparingly for signal type, and direct manipulation of the thing itself. Lesson taken: one card grammar, colour means one thing. Lesson refused: DAW module density as the default face of the app — that is precisely Jane's complaint.
- **Koala Sampler** (Elf Audio) is the strongest evidence that *playfulness and speed* come from direct manipulation: pads you hit, waveforms you drag, almost no modal text. Lesson taken: the fastest surface is the one where the content is the control. In VersoPad the content is words — so words, lines, and cards must be the controls wherever possible (tap a line ending to see its rhyme family; drag an index card to reorder a structure).

### 1.2 Writing tools that disappear (iA Writer, Bear, Ulysses, Scrivener)

- **iA Writer** — typography as the entire interface; focus mode dims everything but the current sentence. VersoPad's Pure Focus already learned this lesson and Jane confirmed it works. Taken: restraint, one type decision made well, chrome that recedes. Refused: iA's austerity as a whole-app identity — VersoPad has 19 tool families to house; it needs a *place* for them, which iA deliberately doesn't have.
- **Bear** — notes as a library with a warm, paper-adjacent identity; themes change the *page*, and the page is always visible in the preview. Taken: theme = page treatment, previewed as a page (fixes our text-heavy theme cards). Also: a sidebar that reads as a contents list, not a control panel.
- **Ulysses** — three-pane library/sheet/editor with the sheet metaphor carried through (sheets, glue, groups). Taken: a sustained physical metaphor, applied consistently, makes a large feature set navigable without labels everywhere. Our equivalent metaphor is the pad (§2).
- **Scrivener** — binder, corkboard/index cards, outliner: three views of the same manuscript, each a real writer's object. Taken, directly: **binder** and **index cards** are the correct native objects for structure in a writing app, and VersoPad already has Board/Binder features waiting for this identity. Refused: Scrivener's desktop density and menu depth on a 412px phone.

### 1.3 Craft tools: direct manipulation and honest controls (Procreate, Halide, VSCO)

- **Procreate** — the canvas is the app; tools live at the edges, summoned and dismissed, never covering the work for long; gestures are the interface. Taken: edge-docked tools, canvas primacy, gesture-first sheets. This is the direct answer to "bottom sheets covering canvas."
- **Halide** — professional camera controls presented as tactile, labelled, instrument-grade UI: small caps labels, precise values, amber/orange used only for the active state. Taken: the *instrument label* style (mono caps, small, quiet) and the discipline that accent colour means "this is live/active" and nothing else.
- **VSCO** — restraint, grid discipline, content-forward. Taken: quiet chrome lets coloured content (our rhyme ink) carry the visual energy.

### 1.4 Hardware honesty (Teenage Engineering, Nothing)

- **Teenage Engineering** — exposed structure, printed labels, screws and seams shown, one accent colour, typography as the decoration. Taken: hairline seams, printed-label typography, visible structure instead of fake depth. A pad has a spine, a margin rule, perforations, a binding — show them, functionally.
- **Nothing** — dot-matrix/technical labelling, monochrome with a single red accent, glyphs as information. Taken: single-accent discipline and label-as-ornament. Refused: novelty glyphs that don't inform.

### 1.5 Motion science (Material 3, Apple fluid interface, FLIP, CSS `linear()`)

- **Material 3 motion** distinguishes *spatial* springs (position/size — may overshoot slightly) from *effects* springs (colour/opacity — must not overshoot). Taken as the core motion law (§6).
- **Apple's fluid-interface guidance** (WWDC design sessions): interruptible animations, velocity carried from gesture into animation, rubber-banding at limits, motion that responds to the finger rather than playing at the user. Taken for sheets, cards, and tab changes.
- **FLIP** (First-Last-Invert-Play) is the technique for card→page and list→detail transitions using only `transform`/`opacity`, keeping layout work off the animation path. Taken as the standard for Library card → Canvas, Board card → editor, Word Lab headline expansion.
- **CSS `linear()` easing** lets a true spring curve be expressed as a CSS easing function, so spring motion runs on the compositor without a JS animation loop. Taken: spring tokens are authored as `linear()` curves with a cubic-bezier fallback; no per-frame JS for standard transitions.

### 1.6 Interaction limits (functional skeuomorphism, NN/g, radial menus, Android accessibility)

- **Skeuomorphism, functional only.** The research consensus since the flat-design correction: physical metaphor helps when it communicates *how a thing behaves* (a tab you pull, a card you move, a margin you write in) and hurts when it is decoration (fake leather, fake paper grain, drop-shadow theatre). VersoPad's pad metaphor is therefore restricted to behaviour-bearing elements: spine tabs, margin rail, index cards, stamps, tallies. No fake texture, ever (§2.6).
- **NN/g direct-manipulation guidance**: visible objects, immediate feedback, reversible actions, and recognition over recall. Taken: state is shown on the object (stamp on the card, tally in the margin), not reported in a toast.
- **Radial/pie menus**: fast for experts with few, stable items; poor for discovery, poor for >8 items, poor for accessibility. **Refused** as a primary navigation pattern for ToolsHub's 19 families. (A small radial for 4–6 canvas acts was considered and also refused: labelled two-zone toolbar + command palette covers it with better discoverability.)
- **Android accessibility**: 48dp minimum touch targets, 4.5:1 text contrast, TalkBack semantics, reduced-motion respect, font-scaling tolerance. These are floors, not aspirations (§4.3, §6.7). Density is renegotiated *above* these floors, never through them.

### 1.7 The synthesis in one paragraph

The alive parts of 4.5.0 (rhyme ink, flow, Reader, Pure Focus) share one property: **the writing is the interface**. The basic parts share the opposite property: **the interface is a menu about the writing**. Every reference above, from Koala to Scrivener to Halide, points the same way: make the objects of writing — page, margin, line, card, spine, stamp — into the controls, keep accent colour for state and content colour for content, dock tools at the edges where a writer's hand already is, and let motion feel like paper and card, not like a software demo. That is "The Pad."

---

## 2. Identity system — "The Pad"

### 2.1 The metaphor, stated once

VersoPad is a bound writer's pad that lives on the phone:

- **The page** is where writing happens. It is the largest, quietest surface on every screen.
- **The margin** is the instrument rail. Writers have always put the working marks there — counts, rhyme letters, chord scribbles, asterisks, tallies. All of VersoPad's instruments live in the margin, subordinate to the page.
- **Ink is state.** Amber ink means *active/live/selected* and nothing else. Rhyme colours are *content* ink — they belong to the words and never appear in chrome.
- **The spine and binder tabs** are navigation. You flip to a section of the pad; you don't open a menu.
- **Index cards** are the movable unit of structure — scenes, sections, takes, board items. Cards can be picked up, stamped, filed.
- **The prompt book** is the stage-for-words: Reader/Pure Focus/performance surfaces where the page is presented, lit, and nothing else competes.

If a proposed UI element cannot be described in pad vocabulary — page, margin, ink, spine, tab, card, stamp, tally, cover, contents — it is probably DAW vocabulary wearing a costume, and it goes back for redesign.

### 2.2 Colour law

Existing tokens are kept (graphite `#101114` ground, amber `#e8b34b` accent — already in `src/design/tokens.css`); the overhaul is about *discipline*, not new hues.

1. **Amber = active only.** Selected tab, live control, current line marker, recording state, focus ring. If it isn't active, it isn't amber. Amber is never decoration, never a heading colour, never a chart series.
2. **Rhyme colours = content only.** The rhyme palette colours line endings, scheme letters, margin brackets, and flow blocks — things that *are* the writing's sound structure. Rhyme colours never colour buttons, tabs, icons, or cards' chrome.
3. **Chrome is graphite and paper.** Surfaces are graphite steps (§2.5); text is paper-white at graded opacities. One accent (amber), content colours (rhyme), semantic colours only where meaning demands (destructive red, success — used as ink stamps, small).
4. **No rainbow icons.** Icons are single-weight line glyphs in text colour; the active one may take amber. Category colour-coding of tools is refused — that is the DAW look Jane rejected.
5. **No gradient blobs, no glassmorphism, no glow.** Depth comes from seams and surface steps (§2.5), not from effects.

### 2.3 Typography — three jobs, no more

| Job | Face (system only) | Used for | Never for |
|---|---|---|---|
| **Display serif** | System serif stack (`Georgia, 'Times New Roman', serif` → platform serif) | Piece titles, headline word in Word Lab, section titles on the page, Reader/Pure Focus text option, empty-state headlines | Buttons, labels, data |
| **UI sans** | System sans (`system-ui, Roboto, sans-serif`) | Body text, controls, explanations, lists | Instrument labels (too soft), titles (too generic) |
| **Instrument mono** | System mono (`ui-monospace, 'Roboto Mono', monospace`), caps, letterspaced | Margin labels, counts, scheme letters, tab labels, stamps, meta, data rows | Sentences, explanations |

No external fonts are loaded — system stacks only, per standing rules and the performance budget. The serif/sans/mono contrast *is* the identity: a pad has a printed cover (serif), handwriting space (the editor), and printed margin furniture (mono caps).

### 2.4 Density scale (the giant-type fix)

4.5.0's failure was inverted hierarchy: labels huge, content small. The scale below inverts it back. Sizes are CSS px at default font scale; all must survive Android font scaling to 1.3× without clipping (§5.3).

| Role | Size | Notes |
|---|---|---|
| Display (piece title, headline word) | 22–26 | Serif. The only "big" text in chrome. |
| Section title | 17–19 | Serif or semibold sans, on the page only. |
| Editor text | 16–17 | User-adjustable; line-height ≥1.55. |
| Body / control label | 14–15 | Floor 14 for anything read as a sentence. |
| Secondary / list meta | 12–13 | Sans, muted. |
| Instrument label | 12 | Mono caps, letterspacing 0.08em, muted; amber when active. |
| Data / tally / tag | 12–13 | Mono, tabular figures. Quiet, dense, allowed to be small (§4). |

Rules: no chrome text above 26px anywhere; no heading larger than the content it heads by more than one step; a screen must show *more writing than furniture* — if furniture wins, density is wrong.

### 2.5 Material and depth

- **Surface steps, not shadows.** Four graphite levels (ground `#101114`, page, raised card, sheet) separated by **hairline seams** (1px, low-opacity paper-white) — the TE lesson: show the join.
- **Radii 6–10px.** Cards 8, sheets 10 (top corners), controls 6. **Pills are abolished** as a default shape; the only fully-round elements are true toggles/knobs and the record dot. A wall of pills was the single most "basic" signal in 4.5.0.
- **Margin rule.** Where a margin rail exists, a single hairline vertical rule separates margin from page — the ruled-pad line, functional: it tells the eye where instruments end and writing begins.
- **Verse-line motif.** Section dividers and empty states may use a short stack of ruled lines with one line inked amber or in a rhyme colour — the pad's signature mark, drawn with CSS borders, no image assets.
- **Stamps.** Status (draft/final, take kept, scene done) is shown as a small mono-caps stamp: bordered, slightly rotated (≤2°), ink-coloured. Stamps are state on the object, per NN/g.

### 2.6 Refused, permanently

Fake paper texture/grain/leather; gradient blobs; glass blur panels; rainbow category colours; pill walls; icon-plus-paragraph menu rows; DAW vocabulary in UI copy ("track", "channel", "mixer", "transport" — the words are *line, section, take, page*); radial menus as primary navigation; modal dialogs for anything that can be a sheet or an inline stamp; toasts for state that can be shown on the object.

---

## 3. Navigation architecture — spine, tabs, margin

### 3.1 The spine

Primary navigation is the pad's spine: a slim vertical rail (portrait phone: bottom-anchored spine bar is *not* used — see below) — correction, made deliberately: on a 412px phone a permanent vertical rail steals page width, so the spine manifests as:

- **Library** is the shelf (§7.1) — spines of pads.
- **Inside a piece**, navigation is **binder tabs**: a tab strip along one edge (top on phone, side on wide screens) whose tabs are labelled in instrument mono, grouped by writing act (§3.2). The active tab is physically continuous with the page below it (same surface, seam broken at the tab) — the binder illusion, done with borders, not images.
- **The margin rail** (§3.3) carries instruments for the current page.

Tabs are never pills. A binder tab is a rectangle with a 6px top radius, a hairline seam, mono-caps label, and an amber ink line under the active tab. Inactive tabs sit one surface-step darker, as if behind the page.

### 3.2 Grouping by writing act

ToolsHub's 19 tabs are re-homed under five acts — the order a writer actually moves through work. Every existing tab survives; none is deleted; the grouping is the navigation.

| Act (binder section) | Writing question it answers | Existing tabs housed |
|---|---|---|
| **Write** | What words, what lines? | Dictionary (`words`), Word layers (`layers`), Genre packs (`genre`), Journal prompts (`journal`) |
| **Shape** | What form does it take? | Poem forms (`forms`), Story structure (`story`), Scene & voice (`scene`), Tension & motifs (`tension`), Rhetoric figures (`rhetoric`), Continuity checks (`continuity`), Depth (`depth`) |
| **Sound-out** | How does it sound aloud? | Rhyme scheme (`rhyme`), Flow & cadence (`flow`), Chords & harmony (`harmony`), Rehearsal (`rehearsal`) |
| **Knowledge** | What do traditions notice? | Knowledge lenses (`knowledge`) (+ dictionary depth surfaced here as reference, §7.7) |
| **Keep** | How do I hold onto it? | Goals (`goals`), Themes (`themes`), Shortcuts (`shortcuts`) (+ History/Sync entry points, §7.17–7.18) |

Unbiased-by-design check: the acts are genre-neutral verbs. A novelist lives in Shape/Keep; a rapper in Write/Sound-out; a journaller in Write/Keep. No act is "the music act" — Sound-out houses chords next to rhyme and rehearsal because all three are *hearing the words*, which is a writer's act, not a producer's.

### 3.3 The margin rail

The margin is a 44–56px rail (collapsible to a 12px rule with a pull tab) on the page's edge carrying, top to bottom: section marker, line counts/scheme letters, rhyme-family brackets, pulse/tempo mark (when music tools are in use), and the pull-tab for tools. Margin content is mono, 12px, quiet; amber only for the current position. On narrow screens the margin overlays as a translucent ruled strip rather than reflowing the editor text — the page never jumps because an instrument appeared.

### 3.4 Sheets: peek and dock, never cover

Bottom sheets get three detents and a hard rule:

- **Peek** (~28% height): glanceable result, page still readable above. Default opening state for Word Lab, rhyme family, stats.
- **Dock** (~55%): working state; the page's current lines remain visible and the camera band (§6.6) keeps the caret line in view.
- **Full** (~92%): only on explicit drag-up or for genuinely page-sized content (Board, Binder). Never the default.
- **Hard rule:** a sheet may not cover the caret line. If opening a sheet would hide the line being edited, the editor camera scrolls the line into the visible band first (§6.6), or the sheet opens at peek. "Sheet ate my page" must become impossible, and §9 tests it.

---

## 4. Density renegotiation

Jane's "giant type / low density" and the standing readability rule are both right; they were being applied to the wrong text. The renegotiation:

### 4.1 The floor (non-negotiable)

- Sentence text ≥14px; editor 16–17px default.
- **Integration decision (5.0.0): the 12px readability floor wins over
  this paper's 11px instrument sketch.** Every lane shipped 12px, so
  instrument/data tokens floor at 12px (`--vp-pad-text-instrument/data`
  clamp min 0.75rem) and no sub-12 text ships anywhere; audits assert
  the 12px floor. Density comes from layout, not sub-floor type.
- Text contrast ≥4.5:1 (large display ≥3:1).
- Touch targets ≥48dp, even when the visible label is 12px mono — padding carries the target, type carries the information. This is the Halide lesson: small labels, big targets.
- Font scaling to 1.3× without clipping or overlap.

### 4.2 What may be small and quiet

Data rows, tallies, scheme letters, tags, timestamps, counts, margin marks, table cells: 12–13px mono, muted, dense. A writer's margin is dense with small marks; that density *is* the professional feel Jane is asking for. Density is achieved by shrinking furniture, never by shrinking writing.

### 4.3 The explanation tax, cut

4.5.0 explains every section in prose (the ToolsHub `explanation` strings, per-section paragraphs). New rule: **explain once per family, not per section.** Each binder section (act) gets one quiet line of orientation at its head; sections inside carry a mono label and, at most, a one-line hint that collapses after first use. Help (§7.16) holds the long explanations. This alone removes a large fraction of the text-wall feel and a real amount of render cost.

### 4.4 Density targets per screen

- ToolsHub (any act): page preview + tab strip + ≥6 tool rows/sections visible without scrolling on a 412×915 phone.
- Library: ≥7 pad spines/cards visible.
- Word Lab: headline word + mode stamps + ≥8 results visible.
- Settings: ≥8 rows visible; theme chooser shows ≥4 mini-pages.

---

## 5. Component grammar

### 5.1 Primitives (W1 builds these; every lane uses them)

`PadPage` (surface + margin rule), `BinderTabs`, `MarginRail`, `InstrumentLabel`, `Stamp`, `IndexCard`, `Sheet` (peek/dock/full, gesture physics §6.4), `DataRow` (mono meta + sans value), `VerseDivider`, `MiniPage` (theme/preview thumbnail rendered from real tokens), `SkeletonPage` (instant shell, §8.3). Primitives are class-based CSS (§7.19 migration), token-driven, and theme-aware — Reader/Pure Focus un-fork onto the same tokens (§7.14).

### 5.2 Rows, not cards, for lists

Generic dark cards are replaced by **ruled rows**: hairline seam between entries, mono meta at the margin, sans title, stamp at the right. Cards (IndexCard) are reserved for genuinely movable units — board items, takes, binder sections — where card-ness means "you can pick this up." If it can't be moved, it isn't a card.

### 5.3 The never-clip contract

The clipped toolbar is elevated to a contract with tests:

1. No labelled control may be partially off-screen at any supported width (320–430px phone, tablet, fold) or font scale (1.0–1.3).
2. Toolbars are **two-zone**: primary acts (≤4, labelled) + overflow (one labelled "More" act opening a sheet/palette). Zone contents are chosen by priority table, not by flex overflow.
3. Horizontal scrolling toolbars are banned for primary acts (discoverability); permitted only inside data strips (chord row, scheme strip) where the strip *is* data.
4. Automated test: render every toolbar/sheet header at 320/360/412px × font-scale 1.0/1.3, assert no element's bounding box exceeds the viewport and no text node is truncated without an explicit ellipsis rule. (§9.)

---

## 6. Motion system — calm weight

### 6.1 Character

Paper and card have weight; they settle, they don't bounce around. Motion in VersoPad is **calm, weighted, interruptible**. The page never performs. Delight is allowed exactly where the hand caused it.

### 6.2 Spatial vs effects springs (Material 3 law)

- **Spatial** (position, size, sheet travel, card flight): spring, slight overshoot permitted *only* when the gesture supplied velocity.
- **Effects** (opacity, colour, ink appearing): critically damped, never overshoot, ≤200ms. Ink doesn't bounce.
- Authored as CSS `linear()` spring curves with cubic-bezier fallbacks; compositor-only properties (`transform`, `opacity`). No layout animation, no per-frame JS for standard transitions.

### 6.3 Tokens

| Token | Use | Character |
|---|---|---|
| `press` | Touch down/up feedback | 90ms, scale 0.98→1, effects |
| `ink` | Amber state change, stamp landing | 160ms, opacity/colour, no overshoot |
| `margin` | Margin rail expand/collapse, brackets drawing | 220ms spatial, gentle |
| `page` | Page/section change, binder tab switch | 260ms spatial, slide ≤24px + fade |
| `section` | Act change in ToolsHub, shelf→pad | 320ms spatial, FLIP where an object persists |
| `settle` | Card drop, sheet detent landing | Spring from gesture velocity; overshoot earned, capped |
| `exit` | Dismissals | 180ms, faster than entrance, no overshoot |

Bounce is **earned by gesture**: a flicked card may overshoot; a tapped button may not. Programmatic motion (auto-scroll, camera) never overshoots.

### 6.4 Sheet gesture physics

Drag follows the finger 1:1; detents at peek/dock/full with velocity-aware snapping (flick up = next detent, flick down = previous/dismiss); rubber-banding beyond full and below peek; release velocity seeds the settle spring. Sheets are interruptible mid-flight — grabbing a moving sheet catches it, per Apple fluid-interface guidance.

### 6.5 FLIP transitions

Library card → Canvas (the pad opens), Board index card → editor, Word Lab result → headline, Binder section → page. FLIP with transform/opacity only; the object the writer touched is the object that arrives. Where FLIP is impossible (different content), fall back to `page` token — never a generic fade-everything.

### 6.6 Camera band, preserved

The editor camera behaviour Jane already approved is a hard constraint: the caret/typing line is kept within the **16–68% band** of the visible editor height, camera moves are smooth and never while a sheet gesture is in progress, and **no animation runs while typing** except caret-adjacent ink (rhyme colour updates are effects-token, ≤160ms, and must not move text). Focus Mode must never force itself open (the 1.2.0 lesson); Pure Focus is entered only by explicit act.

### 6.7 Reduced motion and haptics

`prefers-reduced-motion` (and the in-app setting): springs become ≤120ms fades; FLIP becomes crossfade; rubber-banding off; camera jumps instead of gliding. Haptics fire **at commit only** — card dropped, stamp landed, detent settled, take kept — never on scroll, hover, or press. One haptic vocabulary: light tick (detent), medium thock (stamp/drop), none elsewhere.

---

## 7. Per-surface overhaul specifications

Every surface, no exceptions. "Keep" means behaviour preserved; identity still applies.

### 7.1 Library — spines on a shelf

Pads stand as **spines**: title in serif down the spine (or across, by width), mono meta (type, lines/words, edited date) at the foot, a thin rhyme-ink or section-ink band showing the piece's dominant section kind, stamp if final/shared. Shelf rows separated by a hairline "shelf" seam. **Card action reduction:** today's per-card action cluster collapses to tap = open, long-press / overflow = sheet of acts (rename, duplicate, export, archive, delete). Search and sort live in a contents header, mono-labelled. Empty state: one blank pad spine + verse-line motif + "Start a pad" — no illustration, no paragraph. FLIP: spine → page on open.

### 7.2 Canvas / editor — the page

The page gets wider and quieter: margin rail left (or right, by handedness setting), editor text 16–17px, section bands as margin brackets with mono section labels (VERSE / HOOK / SCENE 3) instead of full-width coloured bars. Rhyme ink stays exactly as alive as 4.5.0 — same palette, same underline-weight — now explicitly *content ink* under the colour law. Line numbers/counts move to the margin as tallies. Selection handles and caret are amber (active). Nothing animates while typing (§6.6).

### 7.3 Canvas toolbar — recomposed, never clips

Two-zone (§5.3). Zone 1 (primary, labelled, ≤4): by workspace priority table — e.g. song/poem: **Word Lab · Rhyme · Focus · More**; novel/screenplay: **Structure · Word Lab · Focus · More**; journal: **Prompts · Word Lab · Focus · More**. Zone 2 ("More") opens a sheet grouped by act (Write/Shape/Sound-out/Knowledge/Keep) — the same binder grouping as ToolsHub, so the writer learns one map. Toolbar height shrinks (labels 12px mono caps under 20px glyphs, 48dp targets). The 4.5.0 failure (>700px in 412px) is impossible by construction: zone 1 is capped, zone 2 is a sheet.

### 7.4 StructureRail — contents in the margin

Becomes the pad's contents leaf: section list as ruled rows, mono section kind + serif/sans title + line tally; drag to reorder (index-card behaviour in list form); current section amber ink line; tap scrolls the camera (band rules apply). Collapses to margin ticks when the page needs width.

### 7.5 StatsBar — margin tallies

No longer a bar of big numbers. Stats become margin tallies: `LINES 48 · WORDS 312 · SYL/LINE 9.4` in 12px mono at the page foot or margin foot, updating as ink (effects token), tap to open the dock sheet with the full table as DataRows. Numbers are quiet; the writing is loud.

### 7.6 Word Lab — margin stamps and a headline word

Mode pills abolished. The looked-up word is the **headline**: display serif 24–26px, with pronunciation/register as mono meta beneath — a dictionary headword entry, because that is what it is. Modes (rhymes, synonyms, families, roots, compounds, blends, suffixes, idioms, homophones, slang…) become **margin stamps**: a vertical stamp rail at the sheet's edge, mono caps, active stamp inked amber and slightly rotated; tapping a stamp re-inks the results list below the headline. Results are ruled DataRows (word sans 15, meta mono 11: syllables, stress, register), tap a result to make it the headline (FLIP), long-press to insert at caret. Opens at peek, docks for browsing; never covers the caret line (§3.4).

### 7.7 ToolsHub — the binder

The centrepiece. The pill wall is replaced by the binder:

- **Spine tabs by act** (Write / Shape / Sound-out / Knowledge / Keep, §3.2) across the top; within an act, its tabs as a contents list of ruled rows (mono label + one-line hint, §4.3) — or, on wide screens, a second tab row. Only the **active tab's content mounts** (§8); visited tabs stay mounted in a visited-set so returning is instant; unvisited tabs are not in the DOM at all.
- **Page preview centre:** the writer's current page (or selection) stays visible as a reduced page at the head of the binder — tools act *on* visible writing. Tapping a line in the preview retargets line-scoped tools.
- Each of the 19 tabs keeps its full capability, re-skinned to row/stamp/margin grammar, grouped by family in §7.8. Explanation: one line per act, hints per tab, depth in Help.
- Instant shell: binder chrome + skeleton page paint immediately on open (§8.3); content streams into the skeleton, never a blank or spinner-only screen.

### 7.8 ToolsHub families (19 tabs, ~125 sections)

All sections survive; each family gets one grammar so 125 sections stop feeling like 125 inventions.

- **Word families** (Dictionary, Word layers): headword-entry grammar shared with Word Lab — serif headline, mono meta, ruled rows. Roots/layers shown as a margin timeline of ink marks (era ticks), not paragraphs.
- **Genre packs**: packs as index cards on a cork strip — pick/mix by tapping cards (stamp = in the mix); conventions as ruled rows under the chosen cards. Unbiased: packs presented alphabetically/by family, none promoted.
- **Rehearsal**: prompt-book grammar — cue line large in serif, recall space blank-ruled, reveal inks the line in. Progress as margin tallies (`RECALLED 12/20`).
- **Rhyme scheme**: ink families with **margin brackets** — lines grouped by family, bracket in the family's rhyme colour in the margin, scheme letters as mono tallies. Tap a family to isolate its lines (others dim to 40%). This is the alive 4.5.0 behaviour, promoted to the margin where it belongs.
- **Flow & cadence**: **verse blocks on graph paper** — keep the alive flow view; refine: faint ruled grid (CSS lines, not texture), syllable blocks as ink bars in rhyme colour, stress marks as margin ticks, hook/refrain as stamped blocks. Grid is functional (it measures), so it passes the skeuomorphism rule.
- **Chords & harmony**: subordinate, margin-first — key/chord scribbles as a margin strip over the page preview; chord row is a data strip (horizontal scroll permitted, §5.3); voicings as small ruled diagrams. No piano-roll, no transport. It serves the lyric.
- **Poem forms**: form as a ruled template page beside/below your page; line-by-line comparison as margin ticks (match = ink tick, differs = quiet note). Describes, never grades — copy rule kept.
- **Knowledge lenses**: lens as a margin annotation layer — choose a tradition (stamp rail), its observations appear as margin notes against the preview lines, each note one or two lines with a "why" expansion. Unbiased: traditions listed neutrally, none defaulted as correct.
- **Story / Scene / Tension / Rhetoric / Continuity / Depth** (Shape family): one shared grammar — findings as margin notes pinned to preview lines; structure shapes as index-card strips; tension/motifs as ink tallies over a ruled timeline; continuity checks as a proofreader's margin (quiet ticks, issues inked). No scores, no grades, anywhere.
- **Journal prompts**: prompt cards (index cards, shuffle = deal a new card with settle motion), mood/energy as ink tallies, letters/seasons as contents rows.
- **Goals / Themes / Shortcuts** (Keep family): goals as margin tallies against targets; themes as mini-pages (§7.15); shortcuts as a printed reference card — mono keys, ruled rows, the inside-cover cheat sheet.

### 7.9 Flow view (standalone)

Same graph-paper verse-block grammar as §7.8, full-page. Playback/pulse, where present, is a margin pulse mark travelling the margin rule — not a DAW playhead across the content.

### 7.10 PerformanceStrip — margin pulse and take cards

Demoted from strip-of-controls to **margin pulse + take cards**: tempo/pulse lives in the margin (mono `92 BPM`, amber pulse dot on the beat — active ink, correctly used); takes are index cards (waveform as ink line, duration/tally mono, stamp = kept). Record is one amber act. Nothing here may look like a mixer.

### 7.11 Board — index cards with status stamps

Cards on a ruled board; status as stamps (DRAFT / REVISED / FINAL / CUT); drag with settle physics; card face = serif title + mono meta + first line in italic serif. Columns, where used, are binder sections with mono headers. Card → editor via FLIP.

### 7.12 Binder — contents leaf

Sections as contents rows with page tallies; drag reorder; section kind as mono margin label; add-section is a blank ruled row at the foot ("＋ new section" as a ruled line you tap and type on). 

### 7.13 Entity panel — cast/places as card index

Entities as index cards in a card catalogue: name serif, kind mono stamp, appearances as margin tallies; tap opens the card (FLIP) with notes as ruled rows. Continuity links shown as ink references, not a graph diagram.

### 7.14 Reader & Pure Focus — keep, un-fork

Behaviour and cleanliness kept exactly as Jane approved. Work is underneath: both move onto the shared token/primitive system (today's forked palette is deleted), page typography options (serif/sans, size, measure) presented as mini-page choices. Prompt-book presentation: page centred, margin tallies optional, exit is one quiet act. Pure Focus entry is explicit only; camera band 16–68% preserved; no forced opening, ever (regression-tested, §9).

### 7.15 Settings — inside front cover

Settings becomes the pad's inside cover: owner's name line, then ruled rows grouped by mono section labels (Page / Ink / Margin / Sound / Keep / About). **Theme cards show a mini page** — a real rendered page fragment (title serif, three verse lines, one rhyme-inked, margin rule) in that theme's tokens — replacing text-heavy description cards. Toggles are ink stamps (ON inked amber) with 48dp targets. Destructive acts are red ink, small, at the foot.

### 7.16 Help — the printed manual leaf

Contents rows by act; each entry: serif question, sans answer ≤3 short paragraphs, mono shortcut where relevant. Search at head. Help absorbs the long explanations evicted by §4.3.

### 7.17 Sync — the Keep ledger

Sync state as a ledger: ruled rows per pad (name, last kept tally, state stamp: KEPT / PENDING / CONFLICT), conflicts as two index cards side by side to choose between. No spinner theatre; state is ink on the row. Cloud adapters remain setup-needed until Jane registers them — the UI must say so plainly as a stamp, not a dead button.

### 7.18 History — earlier drafts as filed pages

Versions as filed pages in a stack: date tally mono, first line serif italic, tap to preview as a page, restore is a stamp act. Diff shown as ink (added = amber underline, removed = struck quiet) on the preview page.

### 7.19 Clipboard, Inbox, CommandPalette, GlobalSearch

- **Clipboard**: clippings as index cards in a tray; tap to paste at caret, stamp to pin.
- **Inbox**: incoming items as unfiled cards; file = stamp + FLIP into binder; empty state is a clean tray.
- **CommandPalette**: the contents index — mono act labels, ruled rows, fuzzy search, grouped by act; opens as dock sheet, never full-cover.
- **GlobalSearch**: results as margin-note rows grouped by pad (spine label + line snippet with match inked amber); tap FLIPs to the line, camera band respected.

### 7.20 Screenplay, Journal, Presentation

- **Screenplay**: page grammar honoured literally — Courier-class mono page option, scene headings as margin stamps, dialogue measure preserved; tools in the margin, never over the page.
- **Journal home**: **wall calendar with ink tallies** — month grid as ruled calendar, days inked by entry tally (dot = entry, amber = today, stamp = milestone), tap a day to open its page. Streaks as margin tallies, no gamified flames.
- **Presentation**: prompt-book mode — page large, margin dark, one act to advance; verse lines ink in sequence where rehearsal data exists.

### 7.21 ErrorBoundary, onboarding, empty states

- **ErrorBoundary**: a torn-page notice — serif headline ("This page tore"), plain explanation, acts: reopen pad / copy diagnostics. Never a stack trace on the page; diagnostics behind a stamp.
- **Onboarding**: three leaves of the pad itself (page, margin, binder), each demonstrated on a real mini page, skippable in one act, never repeated.
- **Empty states**: verse-line motif + one serif line + one act. No illustrations, no mascots, no paragraphs.

### 7.22 Inline-style migration

Panels still carrying large inline-style objects move to token classes during their wave (§10, W7). Inline styles are a density/consistency leak and a render cost; the migration is mechanical and covered by visual regression (§9).

---

## 8. Performance — why opening tools lags, and the fix

### 8.1 Audit findings (root causes, measured on 4.5.0)

1. **One 55,298-line file.** `src/components/ToolsHub.tsx` is ~55k lines; its built chunk is ~7.2MB of JS. Parsing/evaluating that chunk is paid on first open, on a phone CPU, in the tap's critical path.
2. **Everything mounts, hidden.** All 19 tabs and ~125 sections mount on open (visibility toggled), so first paint pays for 125 sections of DOM, effects, and analysis the writer didn't ask for.
3. **Analysis recomputes on open.** Rhyme/flow/story/continuity analyses run across the whole document for every mounted section, with no shared cache — the same text is analysed many times in one open.
4. **Unmount on close.** Closing ToolsHub throws the whole tree away; reopening pays full price again. No visited-set, no keep-alive.
5. **Blank fallback.** The lazy boundary's fallback is effectively `null` — the writer taps, sees nothing change, then everything arrives at once. Perceived lag is worse than real lag.
6. **No memoisation discipline.** Sections re-render on parent state changes (tab switch, preview line change) because props are unstable and components unmemoised.
7. **No budget test.** Nothing in CI fails when a chunk grows or an open gets slower, so 7.2MB happened gradually and invisibly.

### 8.2 Architecture fixes

- **Mount active only + visited-set.** Only the active tab mounts; visited tabs stay mounted (hidden) for instant return; unvisited tabs cost nothing. Target: first open mounts 1 tab, not 19.
- **Per-tab dynamic import.** ToolsHub splits into a thin binder shell + 19 tab chunks (grouped by act where a tab is small). The shell chunk budget is ≤60KB gz; no tab chunk >250KB gz without a written exception.
- **Preload on intent and idle.** Pointer-down / focus on a tab preloads its chunk; after first paint, idle time preloads the writer's most-used act (learned locally). Tap-to-content then rarely waits on the network/disk.
- **Instant shell skeleton.** Binder chrome + `SkeletonPage` paint in the same frame as the tap (§8.3 budgets); content replaces skeleton in place, no layout shift.
- **Memo + stable props.** Sections memoised; analysis results passed as stable references; preview-line changes re-render only line-scoped sections.
- **Shared analysis cache.** One analysis service keyed by (document id, text hash, analysis kind); rhyme/flow/continuity results computed once, shared by margin, ToolsHub, StatsBar, and Reader. Cache invalidates on text change only.
- **Virtualise long lists** (dictionary results, search, history) and use `content-visibility: auto` for off-screen sections within a tab.
- **Catalogues out of the JS parse path** where feasible: large lexicon/knowledge data loads as data (JSON/binary) on demand per family, not as JS literals parsed at chunk evaluation.
- **Perf-budget tests in CI** (§9): chunk-size budgets, mount-count assertion (opening ToolsHub mounts exactly one tab), and a scripted open-timing harness on a throttled profile.

### 8.3 Budgets (p95, warm, mid-range Android, 412px)

| Metric | Budget |
|---|---|
| Shell paint after tap (binder + skeleton) | ≤50ms |
| Meaningful content (active tab readable) | ≤100ms |
| Interactive (tab responds to input) | ≤150ms |
| Tab switch (visited) | <50ms |
| Tab switch (unvisited, preloaded) | ≤100ms |
| Long task during open/switch | none >50ms |
| Typing: keystroke to ink | ≤16ms, no animation, no layout shift |
| Cold first open (chunk fetch+parse, shell only) | shell ≤50ms; tab ≤300ms with skeleton visible throughout |

Warm = app already running, pad open. These are acceptance criteria (§9), not aspirations; a wave that misses them is not done.

---

## 9. Acceptance criteria (measurable)

A wave is done when all of its criteria pass; the overhaul is done when all pass together on a device build Jane can install.

1. **Never-clip:** automated viewport sweep (320/360/412/430px × font-scale 1.0/1.3) over every toolbar, tab strip, and sheet header: zero clipped labelled controls. Manual screenshot pass at 412px for the surfaces Jane flagged.
2. **No pill walls:** zero pill-shaped navigation controls in ToolsHub, Word Lab, toolbar (audit by class + screenshot).
3. **Colour law:** amber appears only on active/live states; rhyme colours only on content (audit: grep token usage; screenshot review).
4. **Density:** §4.4 visible-count targets met at 412×915; no chrome text >26px; sentence text ≥14px; contrast ≥4.5:1 (automated token check); targets ≥48dp (automated where feasible).
5. **Sheets:** no sheet covers the caret line in scripted tests (open Word Lab/ToolsHub/Stats with caret at top/middle/bottom of page); peek is the default detent.
6. **Performance:** §8.3 budgets met in the throttled harness; ToolsHub shell ≤60KB gz; mount-count test passes; no long task >50ms on open.
7. **Motion:** tokens only (no ad-hoc durations in new code — lint/grep); reduced-motion honoured; no animation while typing (scripted); camera band 16–68% regression test passes; Pure Focus never auto-opens (regression test).
8. **Capability preserved:** all 19 tabs / ~125 sections reachable and functional; feature-parity checklist signed per family; existing test suite green (vitest + C++ core), no test deleted to pass.
9. **Identity read:** screenshot set reviewed against §2 — a stranger should say "writer's pad," not "DAW" and not "generic dark app." Jane's verdict is the final gate.
10. **Standing rules:** no external assets added; no genre/style favouring introduced; pushes queued for Jane, checkpoints verified, APK built at wave ends W2/W4/W8 at minimum.

---

## 10. Build waves — eight file-disjoint lanes

Lanes are file-disjoint within a wave so parallel work doesn't collide; waves are sequential where dependencies demand (W1 first, W8 last). Each wave ends with tests green + checkpoint + queued push; APKs at W2, W4, W8 (and on Jane's ask).

| Wave | Lane scope | Key files (disjoint) | Exit criteria |
|---|---|---|---|
| **W1 Foundation** | Tokens (colour law, type scale, radii, seams), primitives (§5.1), motion tokens + `linear()` springs, sheet physics, analysis-cache service, perf harness + budgets in CI | `src/design/*`, `src/components/primitives/*` (new), `src/foundation/*`, tests | Primitives render in isolation; budget tests run (may fail on old ToolsHub — recorded as baseline); camera/focus regression tests in place |
| **W2 ToolsHub spine + split** | Binder shell, act grouping, per-tab dynamic import, mount-active/visited-set, skeleton, preload-on-intent; tabs re-homed unmodified inside new shell first, then family grammar (§7.8) | `src/components/ToolsHub.tsx` → `src/toolshub/*` (new), shell in `src/components/` | §8.3 budgets met; 19 tabs reachable; pill wall gone; APK to Jane |
| **W3 Canvas / toolbar / margin** | Two-zone toolbar + priority tables, margin rail, section brackets, StatsBar tallies, StructureRail contents leaf, never-clip tests | `src/screens/CanvasScreen.tsx`, `src/editor/*`, `src/components/StructureRail.tsx`, `StatsBar.tsx` | Never-clip sweep green; caret-line sheet rule green; typing budget green |
| **W4 WordLab / rhyme / flow** | Headline word + stamp rail, rhyme margin brackets, flow graph-paper refinement, PerformanceStrip margin pulse + take cards | `src/components/WordLab.tsx`, `FlowView.tsx`, `PerformanceStrip.tsx`, `src/wordlab/*` (UI only) | Alive behaviours preserved (parity checklist); APK to Jane |
| **W5 Library / board / binder / journal** | Shelf spines + action reduction, index-card board + stamps, binder contents, journal wall calendar, entity card index | `src/screens/LibraryScreen.tsx`, `src/components/BoardView.tsx`, `BinderPanel.tsx`, `JournalHome.tsx`, `EntityPanel.tsx` | Density targets met; FLIP transitions in; drag settle physics |
| **W6 Reader / focus / settings / help** | Un-fork Reader/Pure Focus onto tokens, inside-cover settings + mini-page themes, help manual leaf, onboarding leaves | `src/components/ReaderMode.tsx`, `SettingsPanel.tsx`, `HelpPanel.tsx`, `src/reader/*` | Focus/camera regression green; theme mini-pages live; Jane screenshot check |
| **W7 Panels migration** | Sync ledger, History filed pages, Clipboard/Inbox trays, CommandPalette contents index, GlobalSearch margin rows, Screenplay/Presentation grammar, ErrorBoundary, inline→class migration sweep | `src/components/SyncPanel.tsx`, `HistoryPanel.tsx`, `ClipboardPanel.tsx`, `InboxPanel.tsx`, `CommandPalette.tsx`, `GlobalSearchPanel.tsx`, `ScreenplayView.tsx`, `ErrorBoundary.tsx` | Zero large inline-style objects remaining (grep budget); all surfaces on primitives |
| **W8 Audit / tests / APK** | Full acceptance run (§9), a11y pass (TalkBack, contrast, targets, reduced motion), perf audit vs §8.3, visual regression set, docs/changelog, release APK | `tests/*`, `docs/*`, release scripts | §9 all green; APK + screenshot set to Jane; pushes queued |

**Sequencing notes.** W2 before W4 because Word Lab/rhyme/flow live inside ToolsHub families as well as standalone — the shell and cache must exist first. W3 before W6 because Reader/Pure Focus inherit the margin/camera work. W7 is deliberately last-but-one: panels migrate onto proven primitives rather than inventing their own. If a wave slips, scope is cut from the end of its lane list, never from tests or budgets.

**Risks, named.** (1) Splitting a 55k-line file is the riskiest mechanical step — mitigation: split by tab with parity tests per tab, no behaviour change in the split commit. (2) Margin rail on 320px screens — mitigation: overlay mode (§3.3), never reflow. (3) Spring `linear()` support variance in older WebViews — mitigation: cubic-bezier fallback tokens, tested on Jane's Note10+ class device. (4) Density vs readability drift — mitigation: §4 floors are automated checks, not review opinions.

---

## 11. What success looks like

Jane opens VersoPad and sees a shelf of pads. He opens one; the page is wide, the margin holds quiet tallies, rhyme ink colours the line endings. He taps Word Lab — a dock sheet rises to peek, headline word in serif, stamps down the margin, his page still visible above it, caret line untouched. He flips the binder to Sound-out; the tab is already there, instantly, because only what he asked for was ever mounted. Nothing clips. Nothing shouts. The chords are a scribble in the margin, where a songwriter would put them.

It ain't a DAW. It's a writer's pad — and now it looks like one, moves like one, and opens like one.

*Companion documents: `docs/BUILD-PAPER-IDENTITY.html` (designed reading version), `docs/PLAN-IDENTITY-OVERHAUL.md` (revised plan summary).*
