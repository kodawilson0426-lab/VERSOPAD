# VersoPad — Next Improvements Plan

Jane, 2026-12-29 11:38 EST: *"How can this be made better, what tools,
features, more improvements to UI UX animations icons, more tools that
can help writers in visuals but also in writing styles etc?"*
Then: build to 13:00 EST today.

Baseline: 5.0.0 "The Pad" (writer's pad, not a DAW). Standing rules
unchanged: original code, no external assets, free open source
license-gated, no copyrighted ingestion (reference-only clean-room),
unbiased — describe, never grade — all genres/workspaces, readable
tools, all-Android, tools-open performance, $0, local-first,
encrypted-only cloud, no fake controls.

## 0. Audit verdict — where "better" actually lives

Four research lanes audited 5.0.0 code + docs and competitor/professional
tools. Three findings dominate:

1. **Unwired logic.** Health engines (sync/privacy/search/session/
   backup/export), presence, stylus model (1,507 lines), print layout,
   rich importers, rehearsal score, FLIP/spring/typing-gate/haptics
   motion modules exist and are tested — imported only by tests.
2. **Unpersisted writer work.** Many ToolsHub sections say "this visit
   only": tension/motif tags, themes, world rules, goals, journal
   marks. Visuals over session-only data are still valuable, but
   persistence is the multiplier.
3. **Text wearing a chart costume.** Most tool sections render stat
   cards/percent bars/prose. Models for plot grid, tree, pagination,
   rhyme density, mood arc exist with no visual consumer.

Also: one surface escaped the identity overhaul (Canvas tool sheet is
still a scrolling pill strip), icons are semantically borrowed in
places (Settings = wrench, Commands = magnifier duplicating Search),
sheet detents are tap-cycle only opening at dock instead of
peek-and-drag, and the margin rail duplicates More-menu acts instead
of showing instruments. 5.0.0 is not yet device-verified; nothing
below may regress tool-open lag, toolbar no-clip, or caret visibility.

Ranking rule: writer value ÷ effort, quality over breadth. Effort
S <30 min, M 30–90 min, L multi-session.

## 1. UI / UX / animation / icons (Pad identity)

| # | Item | Effort | Writer problem → design |
|---|---|---|---|
| 1.1 | **Kill the last pill wall** — Canvas tool sheet becomes binder tabs; rename Binder vs Page tools; identity audit greps all `src/` for pill nav | S/M | Scrolling pills hide tabs, read as DAW menu → rectangular binder tabs, mono caps, amber ink line slides; all tabs visible 320–412px ×1.3 font |
| 1.2 | **Icon system completion** — one registry, correct semantics, ~14 new original glyphs (Settings sliders, Commands index, Read prompt-book, Voice margin-mic, Ideas card, Help leaf, Pin/Duplicate/Archive, drag grip, chevron-right, play/pause, five act marks); delete local SVGs + unicode control glyphs; audit: no duplicate glyph for different acts, no `<svg>` outside registry | S core | Borrowed/duplicate glyphs slow scanning → 24px grid, 1.8 stroke, single colour, amber+weight when active, labels stay (icons support words). Material's weight/fill/optical discipline applied to our own drawings ([Material icons](https://m3.material.io/styles/icons/applying-icons)); 48dp targets ([Android a11y](https://support.google.com/accessibility/android/answer/7101858)) |
| 1.3 | **Sheet physics wired** — drag/flick/peek using existing `spring.ts`; peek default for glance tools; caret never covered; tap-cycle kept as TalkBack path | M | Sheets open at dock covering page → finger-tracked, velocity-seeded settle, rubber-band; spatial springs may overshoot, effects never ([Material motion](https://m3.material.io/blog/m3-expressive-motion-theming/)) |
| 1.4 | **Margin rail earns its width** — section stamp, tallies, scheme letters, collapse to 12px rule, handedness setting, overlay so text never reflows | M | Signature surface duplicates More → instruments in margin, tools at writer's edge ([Procreate](https://help.procreate.com/procreate/handbook/interface-gestures/interface)) |
| 1.5 | **Press/ink feedback + commit-only haptics** — one press treatment, retire infinite glow/pulse and `ease-pop`, save = quiet stamp, wire `firePadCommit` (detent/card-drop/stamp/take only) | S scoped | Inconsistent feedback, raw vibrate bypassing setting → state on the object ([NN/g](https://www.nngroup.com/articles/direct-manipulation/)), crisp discrete haptics ([AOSP](https://source.android.com/docs/core/interaction/haptics/haptics-ux-foundation?authuser=5)) |
| 1.6 | **Object continuity (FLIP)** — WordLab result→headline, card→editor, spine→page | M | Cuts lose the thread → transform/opacity FLIP, reduced-motion crossfade |
| 1.7 | **Loose leaf capture** — blank ruled page, no type/title decision, file later | S/M | Line arrives, app asks questions → capture-first ([Drafts](https://docs.getdrafts.com/gettingstarted/)), ≤2 taps to caret |
| 1.8 | **Selection margin strip** — Word Lab/Clip/Rhyme/Make section at the selection | M | Hunting menus breaks flow → contextual labelled strip, never covers selection |
| 1.9 | Colour-law cleanup (section/doc-type ink vs rhyme ink) | S | Rainbow chrome dilutes signals — **needs Jane's eye**, ship as setting, not silently |
| 1.10 | Adaptive supporting pane (fold/tablet/landscape) | M/L | Wider phone column today → window-size-class layout ([Android adaptive](https://developer.android.com/develop/adaptive-apps/guides/adaptive-dos-and-donts)) |
| 1.11 | Predictive back preview | M | Hard cut → gesture-progress page leaf; native risk, spike first |

Refused: radial menus, rainbow icons, glass/glow, fake texture, DAW
vocabulary, icon-only primary acts, gesture-only features.

## 2. Visual tools for writers

Competitor mechanisms studied, adapted originally: Plottr
plotlines×cards ([plottr.com](https://plottr.com/features/)), Dabble
plot grid ([dabblewriter.com](https://www.dabblewriter.com/docs/planning-story-notes/plot-grid-overview)),
Final Draft story-map strip ([finaldraft.com](https://www.finaldraft.com/blog/story-department-final-draft-10-reviewed)),
Campfire relationship webs/moodboards ([campfirewriting.com](https://campfirewriting.com/write)),
Aeon narrative-vs-chronology, Milanote boards, Scrivener
corkboard/outliner ([scrivener.software](https://scrivener.software/blog/scrivener-features)).
Songcraft rhyme colour — VersoPad already exceeds it.

| # | Item | Effort | Design |
|---|---|---|---|
| 2.1 | **Tension & Motif Ink Arc** | S | Ruled strip, hand-inked polyline through tagged parts only (gaps break, never interpolated), motif stamps under axis, amber dot = selected only, tap point → tag row. Text rows remain TalkBack twin |
| 2.2 | **Structure Ribbon** | S/M | Whole piece at a glance: segment width ∝ words/lines, serif initial + mono tally, status stamp, tap → jump (camera band), optional tension-dot overlay |
| 2.3 | **Rhyme density heatmap gutter + family isolate** | S | Margin cells per line, ink-density 0–4 in dominant family colour (content ink), scheme letter beside; tap family → others dim. Model exists (`lineDensity`), no renderer |
| 2.4 | **Cast Presence Map** | M | Sections × entities ruled matrix, mention tallies, hollow = linked-unmentioned, dotted = mentioned-unlinked (described, not faulted). Never for locked/private docs |
| 2.5 | **Told-order vs story-order timeline** | M | Two ruled lanes, connector ink lines; crossing lines *are* the flashback picture; undated stays undated |
| 2.6 | **Outline table + proportion bars** | S | Density view toggle on Board: ruled rows, ink proportion bar, status stamp, POV initials |
| 2.7 | Plot grid proper (plotlines × scenes over `grid.ts`) | M/L | Needs plotline persistence — read-only derived version is 2.4 |
| 2.8 | Page proof stack (manuscript/screenplay/lyric preview) | M | True-aspect MiniPages from pagination estimator, labelled estimate |
| 2.9 | Relationship web (asserted + co-appearance) | M/L | Deterministic radial, writer-labelled edges, dotted = co-appearance only |
| 2.10 | Performance cue sheet visual | M | Prompt-book, margin pulse, breath ticks, arm's-length legibility |
| 2.11 | Journal year wall + mood/energy arc | S/M | 52-week tally wall, self-report only, gaps never punished |
| 2.12 | Reference/mood clippings board | L defer | Writer's own images; storage/encryption must precede UI |

Rules: describe never grade; every visual ships its text twin; colour
never sole cue; amber = selected/current only; lazy-mount, cached
analysis, session-only honesty copy until persistence lands.

## 3. Writing-style tools

Already deep (do not rebuild): 42 lenses (music/form-skewed), 20
rhetoric figures, prosody/cadence, imagery/motif/tone/voice depth,
dialogue subtext/share, strata/register. Absent: revision-pass
workflow, echo finder, dialogue-tag audit, stated-vs-evidenced,
readability, prose style lenses, consistency sheet, blind voice test,
sentence architecture, own-style baseline, clarity candidates,
read-aloud proof, familiar-phrase notes.

Evidence: ProWritingAid/AutoCrit manuscript reports (repeats, dialogue
tags, pacing, clichés, consistency, house style), Hemingway
highlighting + grade ([comparison](https://prowritingaid.com/prowritingaid-vs-hemingway));
revision = passes big-to-small + reverse outline + read-aloud;
Scrivener Linguistic/Dialogue Focus dimming
([Literature & Latte](https://www.literatureandlatte.com/blog/use-dialogue-focus-and-linguistic-focus-to-revise-and-edit-your-writing-in-scrivener));
PerfectIt consistency vs writer's own style
([perfectit.com](https://www.perfectit.com/blog/best-proofreading-software));
readability formulas are surface proxies, harmful as targets
([critique](https://readabilityofwikipedia.com/formula-limits-human-comprehension/)).
**Refused:** famous-author/genre-norm comparison (copyrighted corpora,
biased), AI detection, auto-rewrite. Dataset traps: NRC/Brysbaert/
LIWC lexicons carry non-commercial terms — do not ingest.

| # | Item | Effort | Design |
|---|---|---|---|
| 3.1 | **Revision Pass Deck** | M | Shape-act tab; passes as index cards (Read-through → Structure/reverse-outline → Scene → Voice/dialogue → Rhythm → Diction/echo → Consistency), stamp states, margin notes KEEP/CHANGE/UNSURE, snapshot on pass start. Suggested order, never enforced |
| 3.2 | **Echo & crutch-word finder** | S/M | Near-repetition within ~150 words, margin brackets, INTENTIONAL stamp clears permanently, personal watchlist. Copy: "returns nearby," never "overused" |
| 3.3 | **Dialogue attribution audit** | M | SAID/MANNER/ADVERB-TAG/BEAT/BARE tallies, narration dimmed; said-only named as one lens among traditions |
| 3.4 | **Stated vs evidenced** | M | STATED/EVIDENCED/BOTH stamps per passage, evidence window writer-set; fable/boast/journal traditions named |
| 3.5 | **Readability, descriptively** | S | Sentence-length histogram, median/spread, dialogue split first; Flesch small in mono with inputs + limit note, trend only, never headline/coloured |
| 3.6 | **Prose style lenses (complete E-L6)** | M | Plain/Grand/Middle/Journalistic/Academic/Oratorical/Epistolary/Minimalist/Maximalist/Oral…; your reading beside authored editable range, two ink marks, no score; "my target" from own sample. Public-domain rhetoric, own words |
| 3.7 | Consistency style sheet (writer's house style) | M | Variant pairs (grey/gray, hyphenation, numbers), DECIDED stamp, departures marked; never auto-applies, no dialect preference |
| 3.8 | Voice differentiation + blind attribution | M | Pairwise overlap matrix + face-down line cards; identical voices describable as choice |
| 3.9 | Sentence architecture (periodic/cumulative) | M/L | Clause-landing strip; heuristic risk — confidence labels, ship later |
| 3.10 | Own-style baseline & draft delta | M | Snapshot delta rows, distributions, sample-size honesty; explicitly not authorship/AI detection |
| 3.11 | Clarity candidates pass | M/L | Pronoun competition, negation stacking, abstract clusters; narrow first |
| 3.12 | Read-aloud proof (device TTS) | M | Prompt-book, STUMBLE stamps; offline platform TTS only, honest degradation |
| 3.13 | Familiar-phrase margin notes | M | Authored genre-tagged list, "genre signal or placeholder, your call"; defer |

## 4. Workspaces, engine, import/export, cloud, accessibility

| # | Item | Effort | Note |
|---|---|---|---|
| 4.1 | **Keep ledger** — wire six health engines into one honest surface | S/M | Stamps KEPT/PENDING/CONFLICT/SETUP NEEDED; sync ≠ backup; private docs never named when locked. Provider registration stays Jane-gated |
| 4.2 | **Resumption + flow protection finished** | S/M | Exact reopen + "next move" park note before stats; notices queue to typing pause |
| 4.3 | **Import matches export** — wire importers, DOCX/FDX import preview | M | Preview sheet, warnings as margin notes, never overwrites, round-trip fixtures |
| 4.4 | **PDF preflight honesty** | S | WinAnsi loss warned with exact characters + DOCX/EPUB acts; print presets wired. Unicode PDF (embedded OFL font) is L + Jane license decision |
| 4.5 | **Persist writer declarations** — one generic writer's-marks store | M | Highest writer value; encrypted for private docs; do not rush privacy path |
| 4.6 | One-thumb + motor finish | S/M | Mirror, 56dp large-target, gesture button-twins, haptic vocabulary at commits |
| 4.7 | Rehearsal memory that remembers | S/M | Persist hiding level + spacing to performance date; never overdue/score |
| 4.8 | Read-aloud TTS all workspaces | S/M | Kotlin bridge, on-device voices, line highlight |
| 4.9 | Screenplay production reports + revision layer | M | Cast/location/eighths ledgers, revision stamps; locked pages deferred |
| 4.10 | **Genre starting pads** | S | 122 packs → native section skeletons, deletable, zero sample prose, none pre-selected; fix stale Help copy |
| 4.11 | Dictionary personal lexicon + provenance | M | Source stamp per result (CMU/WordNet/starter/yours), keep-this-word; Wiktionary CC BY-SA is Jane's licensing decision |
| 4.12 | Dictation with correction UI, on-device only | M | Honest refusal if no on-device recognizer; never cloud |
| 4.13 | S Pen margin ink MVP | M | Margin-anchored vector ink, palm rejection; recognition deferred |
| 4.14 | Cloud conflict = two index cards | M | Keep mine/theirs/both-as-branches, snapshot before resolving |
| 4.15 | Journal On This Day + encrypted media | M/L | Ciphertext attachments, export warnings |
| 4.16 | Editor richness (lists/quote/link/comment/footnote) | M/L | Document-model risk; after 4.5, not in a rush window |
| 4.17 | Plugin execution (data packs only) | L | No code execution; don't market until it ships |
| 4.18 | Presence/collaboration | defer | Conflicts with local-first/$0; Jane-gated |
| 4.19 | Break nudge + capture shortcuts/share-target | S | Never modal, never during typing burst |

## 5. Recommended build waves

**Wave today (to 13:00 EST, 5.1.0)** — top value/effort, file-disjoint
lanes, coordinator integrates:
1.1 pill-wall kill · 1.2 icon core · 2.1 tension ink arc ·
2.3 rhyme heatmap/isolate · 3.2 echo finder · 3.5 readability
distributions · 4.4 PDF preflight · 4.10 genre starting pads.
Cut by ranking if integration threatens the deadline; say what was cut.

**Next wave:** 3.1 revision pass deck · 4.5 writer's-marks persistence
(unlocks 2.1/2.5/2.7 value) · 1.3 sheet physics · 4.1 keep ledger ·
2.4 cast presence · 3.3 dialogue audit · 3.6 prose lenses (6 first).

**Then:** 1.4 margin instruments · 2.2 structure ribbon · 4.3 import
parity · 3.7 consistency sheet · 2.8 page proof · 4.8/3.12 read-aloud ·
1.7 loose leaf · 4.7 rehearsal persistence.

**Later / gated:** 2.12 mood board, 4.16 editor richness, Unicode PDF
(font license = Jane), CC BY-SA dataset (Jane), cloud registration
(Jane), keystore (Jane), presence (Jane).

## 6. Decisions for Jane

1. Colour-law cleanup (1.9) — see A/B screenshots before it ships.
2. Wiktionary/Kaikki CC BY-SA ingestion — share-alike data decision.
3. Unicode PDF embedded font — external-asset/license approval.
4. Cloud registration (Drive/Dropbox; Firebase Blaze default-skip),
   release keystore via secure entry, privacy URL/price, repo-private.
5. Device verdict on 5.0.0 (lag, toolbar, spine hub, margin, stamps)
   still gates calling any of this done.
