# VersoPad — UI/UX research lessons (Jane's research, 2026-12-28)

Source: competitor tables supplied by Jane (Songcraft, Ulysses,
LivingWriter, Arc Studio, MasterWriter, Scrivener, Final Draft, Lyric
Studio, WriterDuet). Mechanisms and benchmarks only — no copied layouts,
assets, or identity (Tier C study-only per plan §9). Jane likes the M0
UI direction and asked for more identity built from these lessons.

## Lessons → VersoPad identity

| Source | Lesson | VersoPad version | Milestone |
|---|---|---|---|
| Songcraft | Dark studio UI, color-coded rhyme highlights, collapsible audio/rhyme panels | Rhyme-family color system on the graphite/amber base: each rhyme group gets a functional color, end words + internal rhymes highlighted in place; tools live in a collapsible bottom sheet, never permanent panels | M1–M2 |
| Ulysses | Sliding 3-pane library, full-screen focus with line/paragraph dimming | Phone: library as sliding drawer over canvas; Focus mode dims everything except current section/line ("stage light" on the active line, our amber identity); typewriter scroll keeps active line centered | M1 |
| LivingWriter | Dashboard cards, collapsible sidebars, distraction-free toggle | Library cards gain type identity: colored spine + own icon per workspace (song/novel/script/poem/journal), progress (bars/words/goal) on the card; no dashboard clutter, no subscription | M1, M4 |
| Arc Studio | Airy script page, visual beat cards, auto-hiding toolbars while typing | Chrome auto-fades while typing, returns on scroll-up/tap; structure rail of section/beat cards above the sheet, tap to jump, drag to reorder | M1, M5 |
| MasterWriter | Rhyme/phrase/synonym/alliteration search; BPM/key/version library; voice memo tied to lyrics | Word Lab modes: rhyme, phrase, synonym, alliteration, wordplay; song header chips (BPM/key/time sig); voice takes pinned to the section/line they were recorded against | M2–M3 |
| Scrivener | Corkboard, binder, outliner, snapshots, split-screen research | Board view toggle (section/scene cards, drag to rearrange) beside list view; snapshots = version branching with compare/restore; research drawer as sheet on phone, split on tablet | M4, M7 |
| Final Draft | SmartType auto-fill, revision color pages, beat board + story map | Context autocomplete from the document itself (character names, section labels, repeated hooks); revision layers in color; story map timeline for scripts/novels | M5, M7 |
| Lyric Studio | Beat player + vocal recorder + syllable/rhyme tracker in one place | Performance strip: beat loop + record + live line highlight following playback, syllable/rhyme readout without leaving the canvas | M3 |
| WriterDuet | Automatic screenplay formatting, cross-device sync | Fountain auto-formatting as you type; local-first instead of cloud sync — explicit backup/export, optional sync only later with permission | M5 |

Trade-offs we refuse: web-wrapper feel (native APK, hybrid core),
Apple-only lock-in (Android first), subscription gates (free, local,
offline), trial limits on songs/scripts.

## Identity additions (ours)

- **Verse-line motif:** the logo's two lines + V cut repeats as section
  dividers, empty-state art, and the focus-mode marker.
- **Rhyme colors as identity:** functional palette derived from the amber
  accent family, consistent across highlights, Word Lab, and flow view.
- **Section spines:** each section type (verse/hook/bridge/intro/outro)
  has its own spine color + label chip; structure is readable at a glance.
- **Bar gutter:** monospace bar numbers in the margin, current bar lit
  amber — studio precision without DAW clutter.
- **Stage-light focus:** current line/section lit, rest dimmed; the
  product's signature writing state.
- **Paper sheet:** writing surface is a raised sheet over graphite chrome
  (already in M0); subtle CSS-only texture, no external assets.

## Animation language

Tokens already set: 140ms fast / 220ms medium, reduced-motion respected.
Apply as: bottom-sheet drag with spring settle; toolbar auto-hide fade;
focus dim cross-fade; rhyme highlights fade/stagger in when analysis
lands (never while typing); section reorder lift + shadow + neighbors
slide; board/card enter with short stagger; save dot pulse on write;
stats numbers tick, not jump; library↔canvas shared-element feel via
card-to-sheet expansion. Nothing animates on the typing path; layout
never shifts under the cursor.

## Sequencing

M0 keeps the foundation (graphite/amber, sheet, stats bar, keyboard/
back/autosave behavior). Identity additions land with the features they
belong to (M1 sections/focus/rhyme colors, M2 Word Lab, M3 performance
strip), each shown to Jane on-device before the next layer builds on it.
Three rap-canvas concept directions still come to Jane before M1 design
locks.

## Standing rule (Jane, restated 2026-12-28)

Original code, no external assets — but use 100% free open source when
needed. Every feature/tool above is rebuilt with our own code and our
own assets (icons, visuals, sounds, templates, content); free
open-source libraries/data are used directly in Tier B areas per plan
§9, license-checked and attributed. Nothing paid, nothing copied,
nothing that makes VersoPad look or behave generic.

## No size limit (Jane, 2026-12-28)

VersoPad has no APK size limit. Bundle what the product needs: full
pronunciation/word datasets, dictionaries, original audio/assets, and
future on-device models — never strip a feature or degrade data quality
to hit an arbitrary size. Size is still reported at each checkpoint,
and performance budgets (cold start, typing, query latency) still hold:
big is fine, slow is not.
