# VersoPad — Plan M10–M15 (next phase)

Prepared 2026-12-28 ~22:15 EST at Jane's request. **Plan only — nothing
here is built or approved until Jane says go.** Research basis: audit of
1.2.0 (STATE/CHANGELOG/CONTEXT/TEST-NOTES-FINAL + source structure),
competitor research on rap/rhyme tools, novel/screenwriting/journal/
poetry tools and plugins, and rhyme color-coding/accessibility design
research. Web sources are cited inline; prices/features were checked
Nov–Dec 2026 and several comparison pages are competitor-authored, so
feature inventories are used as evidence and verdicts are discounted.

Standing rules carry through every milestone: original code, no
external assets, 100% free open source when needed (including converted
PC code where the license permits, with attribution), no size limit,
$0 stack, local-first, cloud optional and ciphertext-only, quality
gate over breadth, verified checkpoints with Jane-approved GitHub
pushes, all-Android responsive (not just Note10+), capabilities applied
across all workspaces/document types, animations never while typing.
**No bias (Jane, 2026-12-28):** no favoring one genre, era, style,
theory school, or Jane's own style over others — competing
theories/styles presented even-handedly with evidence, writer
chooses, defaults neutral and changeable (see §4.0).

---

## 0. Where VersoPad actually is (1.2.0, honest baseline)

VersoPad 1.2.0 is broad and well tested off-device (vitest 1195/1195,
C++ 97/97, verify-apk 8/8, R8 unsigned smoke passed) and **nothing is
device-verified yet**. Song is the deepest workspace (sections, bar
gutter, CMUdict rhyme engine with family colors, slang lexicon, BPM/
key, metronome, beat player, section-pinned takes, Word Lab + WordNet
thesaurus, flow view). Screenplay (Fountain round-trip, SmartType,
panels, revisions, pagination estimate) and journal (encryption,
calendar/streaks/prompts) are credible. Novel is structural but flat
(part/chapter/scene are sibling kinds, no hierarchy/timeline/research).
Poem and general are labels, not workspaces (stanza kind + borrowed
song tools; no meter/form awareness). The document model is plain by
construction (`section+ > paragraph|heading`, strong/em only — no
lists, checklists, links, images, footnotes, comments). Storage is
fragmented: SQLite holds documents/overrides/saved words; audio is in
IndexedDB; entities/snapshots/clips/inbox/settings are plaintext
localStorage, which is why private documents silently lose those tools.
Export is pro-grade (TXT/MD/JSON/Fountain/DOCX/PDF/EPUB + compile) but
import is not (no DOCX/EPUB/FDX in; PDF is WinAnsi-only, CJK/emoji/RTL
become "?"). Cloud is wired but not usable by default (Drive/Dropbox
need Jane's registration; Firebase Storage needs paid Blaze, so it is
default-skipped under $0; WebDAV/PocketBase need his own server).
Design was never locked with Jane on-device; panel sprawl leans on the
command palette; `CanvasScreen.tsx` is 5,313 lines.

**Conclusion that shapes this plan:** the next phase is not "more
features everywhere." It is (1) device truth + data safety, (2) the
rhyme/sound identity overhaul Jane asked for, (3) genre-aware depth in
every workspace, (4) story structure, (5) poem/journal/general becoming
real, (6) tools/plugins + release. Six milestones, in that order.

---

## 1. Jane's writing style — in detail, and what it demands from the tool

This section exists because Jane asked for it explicitly ("explain in
great detail your style of writing, your rhyming"). It is based on what
Jane has shared and decided across his songs, not on quoting his
lyrics. VersoPad should be built *for* this writer without becoming
only-for-him: every demand below generalizes to storytelling rappers,
spoken-word poets, musical-theatre writers, and narrative songwriters
in every genre.

### 1.1 What the style is

**Emo storytelling rap delivered as sprechgesang** — speech-song:
pitched, rhythmic, dramatic speech that moves between talking,
half-singing, character voices, and full melodic release. The unit of
composition is not the bar or the hook; it is the **scene**. Songs are
dark, cinematic character pieces: a narrator inside a situation,
dialogue between people (sometimes one performer playing all of them),
letters addressed to someone who may never answer, perspective shifts
mid-song, and endings deliberately left unresolved so the listener
decides what happened. Theatrical build is structural, not decorative
— Queen is a named influence: slow, singy openings, choppy flow
passages, atmospheric journeys, dynamics that swell and crash. Horror
storytelling is one mode (a killer narrating while impersonating his
victim, the performer's natural voice left audible underneath the
impersonation); confessional letter-writing is another (a character
who believes his cell — his mind — is closed, ending on a single flat,
no-energy word the whole flow crashes into); brag-rap is a third mode
(writing itself as purpose and weapon, regional pride, hard boom-bap).
Symbolism is layered and personal: places and people carry double
meanings the writer tracks deliberately. Timing is sacred: takes are
used as recorded, intros breathe before the voice enters, and a final
word can be an event, not a rhyme.

### 1.2 What the rhyming does

Rhyme serves scene and character first. End-rhyme anchors bars, but
the expressive work is in **internal rhyme, slant rhyme, and
multisyllabic chains** that tighten as tension rises and loosen in
speech-like passages; perfect rhyme is a landing, slant is the
traveling. Character voices can carry different rhyme densities — an
impersonated voice rhyming differently from the narrator is
characterization. Repetition is motif, not filler: a returning phrase
means something different each time the perspective shifts. Breath,
pause, emphasis, pitch, and flatness are written into the delivery
plan, not improvised later.

### 1.3 What this demands from VersoPad (mapped to milestones)

1. **Scene/character/dialogue blocks** inside a song, not just
   verse/hook: who is speaking, to whom, where, with voice/perspective
   tags per block and per line (M11).
2. **Letter mode**: addressee, salutation/sign-off structure,
   unsent/answered state (M11, reused by journal/novel/screenplay).
3. **Performance marks as first-class text**: breath `/`, long pause
   `//`, push `>`, hold `_`, flat/stop, whisper/shout, pitch direction
   — rendered in the gutter, exported in the take sheet, never
   cluttering the lyric (M11).
4. **Tension/energy arc per section**: a simple arc lane over sections
   (calm → build → crash) the writer sketches; rhyme density heatmap
   and syllable drift read against it (M11).
5. **Ending-state tracking**: resolved / ambiguous / cliffhanger /
   final-word-event, with alternate endings as branches (existing
   snapshots/branching, surfaced for songs) (M11).
6. **Motif tracker**: mark a phrase as a motif; every return is
   highlighted and listed with its context, across perspective shifts
   (M11, universal).
7. **Voice-character rhyme profiles**: rhyme families and density can
   be viewed per character voice, so impersonation reads visually
   (M11).
8. **Take timing respected**: line-level take pinning and comping
   without retiming; intro/voice-entry markers on the beat timeline
   (M11).
9. **Symbolism/continuity notes** attached to lines/sections (what the
   prison/mother/cell means), private-capable, exportable or not at
   the writer's choice (M12 codex, applied to song).

None of this requires AI generation, and none of it is only for Jane:
musical theatre, country story songs, folk ballads, gospel testimony,
and spoken word all write scenes, voices, letters, and arcs.

---

## 2. Rhyme color-coding overhaul — full design

Current state: rhyme-family colors exist (M1, refined since). The
overhaul makes color the *fast* channel, never the *only* channel.
Competitor evidence: Songcraft pairs end-rhyme color with a scheme
letter and per-line syllable counts
[https://zoundroom.com/en/blog/songcraft-alternatives]; Rhymer's Block
proves mobile demand but users ask for more colors, manual add/remove,
and stable highlights after edits
[https://apps.apple.com/us/app/rhymers-block/id796584182]; RhymeFlux
shows live family colors incl. slant/internal/multi-word, per-bar
syllable strip, and section-relative drift warnings
[https://rhymeflux.com/features/]; Lyriquee/rhymepad show tail-only
highlighting, locality windows, and manual force/unlink
[https://www.hoiraudio.com/rhyme-highlighter]
[https://pypi.org/project/rhymepad/] (rhymepad license unverified —
design evidence only, no code reuse).

### 2.1 Families
- Family = phonetic, not spelling: rhyme suffix from last
  primary-stressed vowel to word end (CMUdict anchor), fallback
  secondary stress → last vowel.
- **Tail-only highlighting**: only rhyming syllables are marked, never
  whole words (whole-word color is what makes rhyme tools unreadable).
- Stable, local assignment: palette slots in first-appearance order
  within a section (default window 16 bars/lines); recycle only after
  ≥8 lines absent; cap 7 simultaneous families, oldest inactive dims
  to neutral with its letter kept. Categorical palettes top out around
  7–9 distinguishable colors even when colorblind-safe
  [https://www.sciicons.com/blog/best-colour-palettes-scientific-figures].

### 2.2 Palette (colorblind-safe, graphite-first)
Okabe–Ito base (`#E69F00, #56B4E9, #009E73, #F0E442, #0072B2,
#D55E00, #CC79A7`), designed separable across protan/deutan/tritan
vision [https://scifigure.org/blog/okabe-ito-color-palette-hex-codes],
with **two renderings** (dark graphite / light paper) because contrast
inverts between themes. Slot 1 orange doubles as the amber brand
anchor for the dominant family. Blue/orange first (most distinct
pair). User-selectable alternatives: Tol Muted (softer, poem/novel)
[https://scifigure.org/colorblind-friendly-palette] and Mono-amber
(patterns + letters only; also the print/export fallback).
Rendering order: colored **underline** (2dp) with body-color text by
default; optional vivid mode colors syllables; optional 12–18% alpha
tint. Every family also has a **distinct underline pattern** (solid,
dashed, dotted, double, wavy, dash-dot, solid+tick) and a **scheme
letter** — color is never the only cue (WCAG 1.4.1); grayscale
screenshot must still reconstruct the scheme.

### 2.3 Perfect vs slant = intensity, not new hues
Perfect: full-strength solid. Near (voicing pair, ±-s/-t/-d): 75%.
Assonance (vowel only): 55%, dotted, vowel letters only when syllable
split is confident. Consonance (coda only): 55%, coda letters only.
Identical repeated word: neutral chip, not a rhyme (repetition ≠
rhyme; counting it inflates density). Eye rhyme: no highlight, listed
in Word Lab as "looks like a rhyme, isn't." **Strict↔Loose slider**;
slant is never rendered as an error — rappers use slant deliberately
to avoid forced perfect rhymes
[https://wordplay.pro/choose-perfect-rhyme-rhyme-type-comparison-templates-checklist].

### 2.4 Internal, multisyllabic, overlapping
End rhyme strongest + gutter letter. Internal rhyme same family, one
weight lighter, stricter match threshold mid-line than at line end
(Lyriquee rule); ad-libs/parentheticals internal-only. Multisyllabic
chain (≥2 syllables) gets a continuous rail under the whole chain with
syllable ticks — one gesture, not three colored words. Overlapping
chains: stronger chain = underline rail, second = top tick; never
blend hues. Density guardrail: >60% syllables highlighted in a bar
auto-steps internal highlights down one level.

### 2.5 Scheme letters, density heatmap, stress
Right-gutter letter per line in family color + pattern swatch;
unmatched = `–` (ABCB must be visible). Section chip: `AABB · 4
families · 2 multis`, expandable grouped in 4s. Letters reset per
section; continuous-across-song setting for sonnet/poem. TalkBack
reads letters, never colors. **Density heatmap** in the left bar
gutter: rhyming syllables ÷ total per bar (slant = 0.5), 5 discrete
steps on a custom amber sequential ramp (cividis alternative
[https://www.sciicons.com/blog/best-colour-palettes-scientific-figures]),
cell size also encodes step; tap shows the number. **Stress overlay**
(off by default): amber dot above primary stress, hollow for
secondary; poem scansion layer (`˘ ´`, foot dividers, meter label only
when confident); rap beat grid (4 columns/bar) in analysis/performance
view. Stress above text, rhyme below — no collisions.

### 2.6 Contrast, legend, animation rules (hard requirements)
WCAG AA floors: text ≥4.5:1, meaningful non-text ≥3:1, verified
numerically per slot on both themes, no rounding up
[https://accessibilitenumerique.eu/en/resources/colour-contrast-digital-accessibility/].
Legend is a collapsible sheet with examples from the user's own text
("A — night/light/flight — perfect ×3"). Independent toggles: colors /
letters / patterns-only / heatmap / stress / slant. Defaults per
workspace (rap: colors+letters+heatmap; poem: letters+stress
available; novel/journal: off). **Never while typing:** analysis
debounced 700–900ms idle or on line commit; highlights cross-fade
≤150ms opacity-only; family reassignment only on idle with dominant
family pinned to slot A; reduced-motion honored; no pulsing/looping
on text, ever.

---

## 3. Genre system — all genres, every workspace

Jane's add: cover **all genres**, not just rap. Architecture: one
universal engine; a **genre pack** is data + defaults, not a fork:
section kinds, templates/scaffolds, analysis profile (what gets
measured), Word Lab weighting, performance defaults, export preset,
and vocabulary (bar vs line vs stanza vs slugline). Genre is chosen
per document, changeable, mixable (a country-rap song, a horror
comedy script), and never locks the writer out of any tool. Genre
packs are original authored data (Tier A), informed by conventions,
never copied template text (Plottr/Campfire lesson: scaffolds must be
deletable, never mandatory).

### 3.1 Music genres (song workspace)
| Genre | Conventions that change tool design |
|---|---|
| Rap/hip-hop | Bars, internal/multi/slant density, flow vs beat grid, ad-libs, takes per bar, freestyle prompts |
| R&B/soul | Melisma-friendly long vowels, run/breath marks, hook repetition, vocal range notes per section |
| Pop | Hook-first structure, pre-chorus lift, syllable symmetry, title-in-hook check, 3-minute structure map |
| Rock/metal | Riff-section energy, shouted/sung contrast, dynamics arc, breakdown markers |
| Country | Story-song scenes, verse narrative clarity, title payoff line, conversational diction check |
| Folk/Americana | Ballad stanzas, refrain variation, narrative timeline, traditional form templates |
| Jazz/blues | 12-bar blues form, AAB lyric pattern, call-and-response blocks, scat/improv sections |
| EDM/dance | Drop/build structure, chant hooks, loop-length sections, BPM/key/camelot-style key notes |
| Gospel | Call-and-response, vamp/repeat-until-cue sections, testimony arc, choir parts |
| Musical theatre | Character songs (I-want, eleven-o'clock), reprise tracking, dialogue-into-song transitions, scene linkage to script |
| Singer-songwriter/indie | Fingerstyle-friendly phrasing, imagery density, open-tuning/capo notes |
| Latin/reggaetón, K-pop, Afrobeat | Bilingual line handling, hook chant structure, dance-break sections — analysis must not punish code-switching (pronunciation overrides per language tag) |

Tools per genre are defaults, not gates: e.g. blues template inserts
AAB sections; theatre template links song to script scene and tracks
reprises; pop analysis checks hook title placement. Chord/key/capo
notes (Songcraft lesson) arrive as optional section metadata, not a
chord-chart clone.

### 3.2 Screenplay genres
Drama, comedy, horror, thriller, action, sci-fi/fantasy, romance,
musical, animation, TV (pilot/series/episode, act breaks for
commercials), short film, documentary/voiceover script, stage play.
Genre changes: beat scaffolds (original, minimal), page-count targets,
dialogue/action ratio expectations in reports, horror tension-arc
lane, comedy joke-density markers (setup/payoff tags), TV act-break
structure, animation description density. Fountain stays canonical for
all; stage play gets its own element set (act/scene, stage directions)
on the same engine.

### 3.3 Poetry forms/genres
Sonnet, haiku/senryū, tanka, villanelle, sestina, limerick, ballad,
ode, elegy, free verse, prose poem, spoken word/slam, concrete/visual,
found/blackout, ghazal, pantoum. Form = soft guide: line/syllable/
refrain checks with deviation highlights, never auto-correct;
scansion with manual stress override; spoken word gets performance
mode + breath marks shared with rap. Poetry tooling is nearly free
from rap machinery and the Android niche is empty (Poet Assistant is
reference-only, no editor
[https://iroi.ro/blog/posts/2026-11-22-best-poetry-writing-apps]).
Note: a browser tool named "Versepad" exists — trademark/name check
before public launch.

### 3.4 Novel genres
Literary, thriller/mystery, romance, sci-fi, fantasy, horror, YA,
middle-grade, historical, crime, memoir/nonfiction, short story,
serial/web-novel. Genre changes: structure scaffolds, POV/tense
consistency checks, chapter-length norms in reports, series bible
needs (fantasy/sci-fi codex depth), romance beat sheet, mystery clue/
red-herring tracker, thriller chapter-hook endings list.

### 3.5 Journal genres
Daily log, gratitude, dream journal, prayer/devotional, travel,
workout/health log, bullet journal, morning pages, grief/therapy
workbook, songwriting journal (hook/line capture), dream-to-story
bridge. Genre changes: prompts, templates, mood/energy taps, streak
rules (morning pages = words, gratitude = entries), media attachments,
on-this-day. All analysis on-device; private by default.

### 3.6 General writing
Essays, letters, speeches/toasts, sermons, lesson plans, game writing
(dialogue trees as sections), comics/graphic-novel script (panel
descriptions), podcast script, YouTube/video script, resumes/cover
letters (templates), notes/research. This is where lists/checklists/
links (document-model depth, M10 decision) matter most.

---

## 4. Knowledge engine — music theory + 300 years of English practice, many layers, many styles, many theories

Jane's adds: train the writing engine on music theory and top English
practices from the last 300 years; then, "No copyright, add more
research to the engine, too many layers, many styles, theories";
"don't use bias for the build"; and research on real English — its
layers, theories, styles, methods, techniques from many cultures,
focus English — for the datasets and analysis, checking the two
most popular dictionaries plus slang dictionaries, open source if
need be, slang open-source only (§4.10–4.14).

### 4.0 Governing principles (non-negotiable)

1. **No copyrighted material is ingested, ever.** The engine is a
   **knowledge/rules engine** compiled from public-domain and
   openly-licensed sources into our own datasets, rules, and
   analyzers — not a neural model, not a fake AI claim, and never
   trained on copyrighted text, lyrics, manuals, or corpora.
   Concepts, facts, systems, and methods are free for anyone to use;
   an author's *expression* (their wording, examples, diagrams,
   selection/arrangement) is not. So: we encode facts in our own
   tables and write every explanation originally. A modern
   copyrighted theory/style book may be *studied* to know a concept
   exists; its text, examples, and structure never enter the APK.
2. **Unbiased by design (Jane's rule).** No favoring one genre, era,
   style, theory school, or Jane's own style over others. Where
   theories compete (functional vs modal vs neo-Riemannian harmony;
   prescriptive vs descriptive grammar; three-act vs kishōtenketsu;
   perfect-rhyme craft vs slant-rhyme craft), the engine presents
   them even-handedly, with what each explains well and poorly, and
   lets the writer choose. Defaults are neutral, visible, and
   changeable; no style is scored as "correct," no genre's
   conventions are treated as universal law, and analysis is framed
   as *description against a chosen lens*, never as a grade. §1
   (Jane's style) is one writer profile among many the engine
   serves — a worked example, not the center of gravity.
3. **It knows, checks, and explains; the writer writes.** No
   generative text, no auto-rewrite, no authorship claims, no cloud.
   Every suggestion carries a Why (§4.8) and an off switch.

### 4.1 Source register — license verified per source, traps flagged

Attribution lands in LICENSES.md + in-app notices. "Use" below means
what may enter the product; everything else is study-only.

**Public domain (use freely; still attribute as scholarship):**
- Music treatises: Zarlino (1558), Rameau *Traité de l'harmonie*
  (1722), Fux *Gradus ad Parnassum* (1725), Koch (1782–93), Marx on
  form (1837–47), Berlioz *Grand traité d'instrumentation* (1844),
  Helmholtz *On the Sensations of Tone* (1863), Bosanquet on
  temperament (1876), Riemann on harmonic function (1893),
  Rimsky-Korsakov *Principles of Orchestration* (1913; Gutenberg
  #33900, public domain in the USA). IMSLP's music-theory category
  (900+ treatises) is the finding aid
  [https://imslp.org/wiki/category%3AMusic%20theory]; historical
  temperament treatises are indexed at
  [https://graphs.unequaltemperament.com/resources/resources.html].
  **Trap:** a public-domain original does not make a modern
  *translation, edition, or arrangement* public domain (e.g. Mann's
  1943 Fux translation, Gossett's 1971 Rameau) — use originals or
  pre-1930 translations only, verify per item, and note IMSLP
  status is jurisdiction-dependent.
- English/rhetoric/prosody: Aristotle *Poetics* and *Rhetoric*,
  *Rhetorica ad Herennium*, Cicero, Quintilian, Horace, Longinus
  (all in pre-1930 translations; Butcher's *Poetics* is Gutenberg
  #1974 [https://www.gutenberg.org/files/1974/1974-h/1974-h.htm]);
  Blair, Campbell, Bain (rhetoric/composition), Saintsbury
  (prosody), Fowler *The King's English* (1906), Strunk *The
  Elements of Style* 1918 original (Gutenberg #37134
  [https://www.gutenberg.org/files/37134/37134-h/37134-h.htm]) —
  **trap:** the later Strunk & White revisions are copyrighted and
  stay out. Sidney, Shelley, Poe on composition; Marcus Aurelius,
  Pepys, and other public-domain journals/diaries as journaling
  models. **Trap:** Project Gutenberg's *trademark* terms apply to
  redistribution under its name; the underlying public-domain text
  is free — strip PG boilerplate, keep our own attribution.

**Openly licensed (use within license, adapter-wrapped):**
- CMUdict, BSD-2-Clause (raw data only; **trap:** GPL-3.0 wrapper
  packages around it are Tier C) and Princeton WordNet, WordNet
  license with notice retained; Open English WordNet is CC BY 4.0
  (attribution) if we ever migrate.
- Harper grammar checker, Apache-2.0, offline English linting
  (evaluate for M13; measure size/perf on mid-range Android).
- Tonal (TypeScript music-theory library: notes/intervals/scales/
  chords/keys/progressions/voicings/rhythm), MIT — candidate Tier B
  for chord/scale math behind our adapter, or a reference for our
  own C++ implementation.
- music21 (computational musicology toolkit), BSD-3-Clause for code
  [https://github.com/cuthbertlab/music21] — Python-side reference/
  test-vector generator; **trap:** its bundled score corpus has
  separate per-item licenses (some non-commercial) — use the
  no-corpus distribution, never ship corpus encodings unchecked.

**Share-alike / copyleft (facts yes, text/code no — unless Jane
explicitly accepts the obligations):**
- *Open Music Theory* v2, CC BY-SA 4.0: a complete undergraduate
  sequence incl. jazz, popular music, counterpoint, orchestration
  [https://asccc-oeri.org/open-educational-resources-and-music/].
  Its *text/examples* would force share-alike on derivatives, so
  they stay out; the underlying facts/rules, rewritten originally,
  are the safe path. Same handling for Wikipedia (CC BY-SA) and
  LibreTexts chapters: read to learn, never copy expression.
- OpenStax *Writing Guide with Handbook*: license statements differ
  by edition (CC BY-NC-SA 4.0 on the current preface
  [https://openstax.org/books/writing-guide/pages/preface], CC BY
  in older printings) — treat as NC-SA trap: study-only for a
  potentially paid app unless a specific edition's license is
  verified in writing.
- Hutchinson *Music Theory for the 21st-Century Classroom* (GFDL):
  copyleft text, study-only.
- LanguageTool core, LGPL-2.1+: never embedded; optional
  user-run-server connector only, as already planned.
- GPL/AGPL anything (aubio, Beat, GPL dictionaries/wrappers):
  Tier C, study-only, zero code/data.

**Modern copyrighted theory/style/structure books (study-only):**
Schenker/Lewin/Cohn/Tymoczko (analysis), Russell's *Lydian
Chromatic Concept* (1953), Aebersold/Baker/Coker (jazz pedagogy),
Campbell/Vogler (hero's journey), Field (paradigm), Snyder (*Save
the Cat*), Gulino/Daniel (sequences), McKee, Truby, Hauge, Harmon's
story circle, Cameron (*The Artist's Way* / morning pages),
Carroll (bullet journal), Pennebaker/Emmons (journaling research —
findings are facts we may cite; their instruments/text stay out),
modern style guides (Chicago/AP/MLA), MasterWriter/Rhyme Genie
data, all lyrics corpora. Concepts these books name may be
implemented from first principles with original names/explanations
where a name is a trademark or distinctive coinage; where a term is
generic craft vocabulary (ii–V–I, midpoint, volta), use it plainly
and credit the tradition in the Why inspector.

### 4.2 Music layers (M-L1 … M-L12) — styles and theories per layer

Each layer lists competing schools even-handedly (§4.0.2); the
engine stores them as alternative lenses, not a ranking.

- **M-L1 Acoustics & perception.** Harmonic series, consonance/
  dissonance as beating/roughness (Helmholtz), critical bands,
  pitch perception, timbre/formants, loudness. Becomes: interval
  consonance tables, vowel-formant data for singability checks
  (which vowels carry on long/high notes, per genre), Why text.
- **M-L2 Tuning & temperament.** Pythagorean, just intonation,
  meantone, well temperaments, equal temperament, microtonal
  systems (24-EDO quarter tones, 22 śruti, gamelan sléndro/pélog
  unequal intervals, maqam intonation that varies by context —
  raga/maqam are melodic frameworks with characteristic paths, not
  mere scales [https://mindhaos.com/en/e/ragas-maqam-gamelan]).
  Becomes: cents-accurate pitch tables, "this note doesn't exist
  on a piano" honesty in scale tools, drone/tonic-relative views.
- **M-L3 Scales, modes, melodic frameworks worldwide.** Major/minor
  and church modes; harmonic/melodic minor and their modes;
  pentatonic/blues; whole-tone, octatonic/diminished, augmented;
  bebop scales (chromatic passing tone aligning chord tones to
  beats); maqam ajnās + sayr, raga āroha/avaroha + pakad + rasa,
  Chinese lü/pentatonic, Japanese ritsu/ryō/miyakobushi, gamelan
  pathet, Andean/African/Celtic modal traditions as authored data.
  Becomes: scale/mode dictionary with era/genre/region tags,
  chord-scale pools, melodic-framework cards (path, emphases,
  ornaments) — presented as parallel systems, Western tonality
  labeled as one local system among many.
- **M-L4 Harmony — functional school.** Rameau's fundamental bass,
  Riemann's T/S/D functions, figured bass, cadences, sequences,
  secondary dominants, modulation, chromatic harmony (Neapolitan,
  augmented sixths, common-tone diminished), 19th-century
  expansions. Becomes: Roman-numeral analyzer, cadence detector,
  progression library by era.
- **M-L5 Harmony — modal, jazz, popular, and transformational
  schools.** Modal harmony (Dorian vamps, Mixolydian rock, Lydian
  film color), jazz chord-scale theory + extensions/alterations/
  substitutions (tritone sub, backdoor, Coltrane changes as
  patterns), guide-tone voice leading (3rds/7ths), Barry Harris
  sixth-diminished as a named modern system (concept-level),
  neo-Riemannian PLR transformations + Tonnetz (triads related by
  parsimonious voice leading without a tonic
  [https://en.wikipedia.org/wiki/Neo-Riemannian_theory] — facts
  implemented originally), pop/EDM loop harmony (four-chord,
  Andalusian, doo-wop, gospel vamps, country I–IV–V), power-chord/
  riff harmony, drone/pedal traditions. Becomes: progression
  suggestions *by chosen lens* with original explanations, PLR
  neighbor explorer, substitution suggester — each labeled with
  its school so no school masquerades as "the" theory.
- **M-L6 Counterpoint & voice leading.** Fux species 1–5,
  invertible counterpoint, canon/fugue basics, Bach-style chorale
  voice leading, strict vs free counterpoint, jazz guide-tone
  lines, gospel/choir part-writing, string/horn section writing.
  Becomes: voice-leading checker for chord notes/backing-vocal
  lines (parallel fifths/octaves flagged as *style-dependent* —
  forbidden in species, idiomatic in rock/gospel), species
  exercises as original generated drills.
- **M-L7 Rhythm, meter, groove.** Simple/compound/odd meters,
  additive rhythms, polyrhythm/polymeter, swing ratios and
  shuffle, syncopation, tresillo/clave (son/rumba, 2-3/3-2),
  tala cycles, aksak, groove/microtiming (ahead/behind the beat),
  EDM grid/drop timing, metal breakdown meters. Becomes: beat-grid
  analyzer, groove pattern library as rhythmic facts, swing-aware
  metronome/Booth, syllable-placement vs subdivision analysis.
- **M-L8 Rap flow theory (its own layer, equal standing).** Flow =
  syllable placement on the beat grid; cadence = pitch/volume/
  tempo delivery; pocket (on/ahead/behind), subdivision shifts
  (8ths/16ths/triplets), rhyme placement as rhythm (end/internal/
  multi chains landing on/off beats), slant rhyme freeing
  placement and enabling cross-bar enjambment, rests/negative
  space, breath as structure, era styles (old-school couplet
  regularity → internal-rhyme density → triplet/melodic flows) as
  descriptive profiles, not a progress narrative. Becomes: flow
  map (stress × subdivision), pocket/drift metrics, density
  curves, era/style lenses the writer can compare against without
  being graded.
- **M-L9 Form across eras and genres.** Binary/ternary, rondo,
  sonata principle, theme & variations, fugue, 12-bar blues/AAB,
  Tin Pan Alley AABA, verse–pre–chorus–bridge pop, EDM
  build/drop, gospel vamp, musical-theatre song forms (I-want,
  charm, eleven-o'clock, reprise), through-composed, loop-based
  hip-hop form. Becomes: form templates/scaffolds per genre pack,
  section-energy arc expectations as *options*.
- **M-L10 Melody & motif.** Contour, phrase structure (Koch's
  punctuation of phrases; sentence/period), motif development
  (sequence, inversion, augmentation), hook construction,
  call-and-response, melisma vs syllabic setting, word-painting.
  Becomes: motif tracker support, phrase-length symmetry checks,
  hook title-placement lens (pop), melisma-friendly vowel lens
  (R&B/gospel).
- **M-L11 Orchestration & arrangement basics.** Instrument ranges/
  transpositions, doubling/balance rules (Berlioz, Rimsky-
  Korsakov), section roles (rhythm section, horns, strings,
  choir), arranging for band/choir/beat. Becomes: range checker
  for written parts, transposition/capo math, arrangement notes
  metadata. Modern orchestration texts are study-only.
- **M-L12 Notation & representation.** Staff/lead-sheet/chord-chart/
  Nashville numbers, figured bass, tablature, piano-roll thinking.
  Becomes: chord-over-lyric rendering, Nashville-number transpose
  view, export presets. (Full notation engraving is a non-goal.)

### 4.3 English layers (E-L1 … E-L12) — 300 years, many schools

- **E-L1 Phonetics & phonology.** IPA/ARPAbet, stress, syllable
  structure (onset/nucleus/coda), vowel space, dialect variation
  (rhotic/non-rhotic, AAVE and other varieties described
  respectfully as systems, never as errors), code-switching.
  Becomes: pronunciation overrides per language/dialect tag,
  rhyme/slant distance metrics, singability data (with M-L1).
- **E-L2 Prosody & meter.** Feet (iamb/trochee/anapest/dactyl/
  spondee/pyrrhic), line lengths, substitutions, caesura,
  enjambment, sprung rhythm (Hopkins), accentual vs syllabic vs
  quantitative verse, ballad/common meter, blank verse, free-verse
  cadence theories. Becomes: scansion analyzer with confidence +
  manual override, meter identification as a lens.
- **E-L3 Rhyme history & schemes.** Perfect/slant/assonance/
  consonance/eye rhyme, internal/multi, monorhyme, terza rima,
  rhyme royal, ottava rima, Spenserian stanza, sonnet schemes,
  rap schemes (AABB→internal chains) — one continuous history,
  no era privileged. Becomes: scheme recognizer feeding §2 colors.
- **E-L4 Grammar traditions.** Prescriptive (18th-c. grammarians,
  Strunk 1918) vs descriptive linguistics, sentence grammar,
  punctuation conventions by workspace/era, usage disputes
  presented with both sides and evidence. Becomes: toggleable
  lint rules, each labeled by tradition ("Strunk lens",
  "descriptive note"), never silent correction.
- **E-L5 Rhetoric.** Five canons — invention, arrangement, style,
  memory, delivery (Rhetorica ad Herennium/Cicero/Quintilian
  [https://www.thoughtco.com/the-5-canons-of-classical-rhetoric-1691771])
  — ethos/pathos/logos, topoi, stasis, figures (anaphora,
  antithesis, chiasmus, polysyndeton, metaphor/simile systems),
  plain/middle/grand styles, Blair/Campbell/Bain composition
  theory. Becomes: figure detection/highlighting, speech/sermon/
  essay scaffolds, delivery marks shared with performance mode.
- **E-L6 Style schools across 300 years.** Augustan balance,
  Romantic expressiveness, plain-style/Hemingway minimalism,
  maximalist periodic sentences, modernist fragmentation,
  postmodern play, journalistic inverted pyramid, academic,
  legal, technical, advertising copy — as selectable lenses with
  measurable correlates (sentence length/variety, diction level,
  passive rate, echo words), each described neutrally.
- **E-L7 Narrative theory.** Aristotle (plot unity, reversal,
  recognition, beginning/middle/end
  [https://www.gutenberg.org/files/1974/1974-h/1974-h.htm]),
  Freytag's pyramid (1863, public domain), Propp's functions
  (1928; concept-level, translation copyrighted), Russian
  formalism (fabula/syuzhet), narratology (focalization, order/
  duration/frequency), hero's-journey and story-circle as modern
  lenses, kishōtenketsu (introduction/development/twist/
  reconciliation — structure without conflict-centrism), in
  medias res, frame/embedded narratives, unreliable narration.
  Becomes: structure lenses on the M12 grid/timeline; writer
  picks or mixes, engine reports fit descriptively.
- **E-L8 Screenwriting structure theories.** Three-act paradigm,
  eight sequences, fifteen-beat sheet, six-stage/turning-point,
  story circle, TV act breaks, stage-play acts — all modern
  formulations are study-only concepts, implemented with original
  beat names/explanations where names are distinctive, credited
  as traditions in Why. Genre expectations (horror tension,
  comedy setup/payoff) as optional overlays.
- **E-L9 Poetry forms worldwide.** Sonnet (Petrarchan/Shakespearean/
  Spenserian), haiku/senryū, tanka, renga, ghazal (radif/qafia),
  qasida, villanelle, sestina, pantoum/pantun, ballad, ode, elegy,
  limerick, blank/free verse, prose poem, spoken word/slam,
  concrete, found/blackout, blues stanza, rap verse as a form
  with equal standing. Form = soft guide with deviation
  highlights, never auto-correct.
- **E-L10 Journaling methods.** Daily log/diary tradition,
  gratitude lists, expressive writing protocol (15–20 min,
  3–5 sessions; evidence modest and stated honestly), morning
  free-writing (concept-level; name/text copyrighted), bullet/
  rapid logging (concept-level), dream journal, devotional,
  travel, workout, commonplace book, morning/evening review
  (Stoic examen, public-domain roots). No medical claims; prompts
  original; private entries never analyzed beyond on-device
  counts.
- **E-L11 Dialogue & voice.** Character voice differentiation,
  subtext, dialect on the page (and its pitfalls), monologue/
  soliloquy, letter/epistolary form, perspective/voice tags
  (§1.3 generalized). Becomes: dialogue tuner support, speaking-
  share stats, voice-consistency lens.
- **E-L12 Editing & revision craft.** Structural vs line vs copy
  editing, read-aloud pass, reverse outline, echo/continuity
  checks, manuscript reports (pacing, dialogue %, readability
  trend — explain, never rewrite). Becomes: reports + revision
  passes (M12/M13), all rules individually toggleable.

### 4.4 Era × genre mapping (how layers combine without bias)

The engine's unit is a **lens**: {layer, school/style, era, genre
tags, rules, explanation}. Genre packs (§3) merely *preselect* a
neutral, visible bundle of lenses; the writer can swap any lens
(a country song analyzed with neo-Riemannian harmony, a sonnet
scanned as rap flow, a script structured by kishōtenketsu).
Examples of even-handed bundles: Baroque counterpoint + figured
bass; bebop chord-scales + guide tones; boom-bap pocket + internal
density; Tin Pan Alley AABA + rhyme craft; Augustan couplet +
periodic style; slam delivery + anaphora; TV act-break + story
circle. No bundle is "advanced" or "correct"; the UI language is
"lens", "tradition", "school" — never "level" as a value judgment
on the writer's genre.

### 4.5 How each layer becomes data, rules, and analyzers

- **Python (reference, not shipped):** source compilers turn
  public-domain/open material and our authored tables into binary
  datasets + rule tables; every dataset row carries provenance
  {source, license, era, school} so the Why inspector and
  LICENSES.md are generated, not hand-maintained. Golden vectors
  are authored here first.
- **C++ core (shipped):** analyzers behind the JSON contract —
  pitch/scale/chord math (cents-accurate), progression/PLR graph,
  voice-leading checks, rhythm/groove grids, rhyme/prosody/
  scansion, figure/style lints, form/scheme recognizers. Pure
  functions over datasets; deterministic; no network; performance
  budgets from the base plan (rhyme <100ms, typing never blocked).
- **TypeScript/React (shipped):** lens picker, explanations,
  visualizations (Tonnetz, beat grid, scheme letters, arc lanes),
  settings per lens. TS never reimplements analysis; it renders
  contract results.
- **Kotlin (shipped):** dataset storage/versioning in SQLite,
  private-doc gating (knowledge tools respect unlock state),
  share/export of lens bundles as data files (M14 plugin surface).
- **Data formats:** versioned, documented, diffable; genre packs
  and lens bundles are data, so Jane's own packs export/share
  without code.

### 4.6 Per-workspace / per-genre application

- **Song (all music genres):** M-L1–M-L12 as selected by genre
  pack; key/scale-aware Word Lab, progression-by-lens suggestions,
  chord/capo/transpose, flow/pocket analysis (rap) or phrase/
  melisma analysis (R&B/gospel) or riff-energy arcs (rock/metal),
  form templates AABA→build/drop, rhyme-form history in Why.
- **Poem:** E-L2/E-L3/E-L9 scansion + form guides, E-L5 figures,
  M-L7 rhythm for spoken word, performance mode shared with rap.
- **Novel:** E-L6 style lenses, E-L7 structure lenses on grid/
  timeline, E-L11 dialogue, E-L12 reports, codex continuity.
- **Screenplay/stage:** E-L8 structure lenses, E-L11 dialogue
  craft questions (not verdicts), genre overlays, M-L9/M-L10 for
  musicals (song↔scene linkage, reprise tracking).
- **Journal:** E-L10 methods/prompts, optional form-of-the-day
  from E-L9/M-L9; no content analysis of private entries.
- **General:** E-L4/E-L5/E-L6 for essays/speeches/sermons/letters,
  templates with rhetoric scaffolds.
- **Universal:** Why inspector, lens picker, provenance notices.

### 4.7 Test vectors and acceptance for the engine

Golden vectors per layer, authored in Python, enforced in C++/TS:
interval/cents tables; scale/mode spellings incl. maqam/raga/
gamelan pitch sets; PLR transformations (P/L/R involutions,
Tonnetz adjacency); ii–V–I guide-tone motion; species-counterpoint
rule cases (legal/illegal per species, and the same motion legal
under rock/gospel lens — bias test); groove grids (swing ratios,
clave, tala); rap flow maps (pocket, subdivision shift, slant
cross-bar chain); scansion fixtures (iambic pentameter with
substitutions, ballad meter, sprung rhythm, free verse must not
false-flag); scheme recognition (sonnet variants, ghazal radif/
qafia, villanelle refrains, sestina rotation); figure detection
(anaphora/chiasmus positives + near-miss negatives); style-lens
metrics on authored passages; structure-lens fit reports
(three-act vs kishōtenketsu on the same outline — both reported,
neither scored). **Bias acceptance tests:** no lens is default-
on for a workspace it doesn't belong to; every flag names its
tradition; disabling a lens removes its flags entirely; dialect/
code-switch fixtures produce no "error" flags; identical text
under two lenses yields two labeled descriptions, not a winner.
License acceptance: dataset provenance complete, no CC BY-SA/
NC/GPL/LGPL text or code in the APK (automated scan + manual
register review), attribution screens match LICENSES.md.

### 4.8 The Why inspector (identity feature)

Every color, flag, suggestion, and template can explain itself:
what tradition/school it comes from, what it assumes, where it
doesn't apply, and how to turn it off — in original wording, e.g.
"Slant rhyme (assonance): vowel matches, coda differs. Common in
rap and modern poetry to avoid forced perfect rhyme; strict
couplet traditions would flag it. Lens: rhyme craft — change or
disable." A writing studio that knows the craft's history, shows
its work, and takes no side. This is identity (§5) as much as
feature.

### 4.9 Honest limits

Rules describe traditions, not taste; scansion/stress from
dictionary is fallible (manual override always); microtonal and
world-framework data is authored approximation, labeled as such,
with cultural context and no claim to represent living traditions
completely; genre conventions are defaults, not gates; evidence
claims (journaling, readability) are stated at their real strength;
no generative text, no authorship claims, no cloud, no copyrighted
ingestion — and if a future source's license can't be verified, it
doesn't enter, however good it is.

**Milestone mapping:** M11 ships engine v1 (M-L3/M-L5/M-L7/M-L8/
M-L9 + Why + lens picker for song); M12 adds E-L7/E-L8 structure
lenses; M13 ships engine v2 (E-L1–E-L6, E-L9–E-L12, Harper
evaluation, reports); M14 makes lens bundles shareable data and
audits bias/accessibility; M10 lays dataset/provenance plumbing.
Depth beyond that (full species exercises, Tonnetz explorer,
world-framework cards) is sequenced inside those milestones by
the cut-priority order in §8, never by favoring a genre.


### 4.10 Real English — layers, history, varieties (Jane: "research on real English, the layers of it, theories, styles, methods, techniques used from many cultures but focus on English")

English is layered, not pure. Strata: Old English Germanic core;
Old Norse everyday words and even pronouns (*they/them/their*);
Norman French legal/government/culinary prestige layer (*cow* in
the field, *beef* at table); repeated Latin/Greek learned layers;
world borrowings (Arabic *algebra/coffee*, Hindi/Urdu *jungle/
shampoo*, Japanese *tsunami/emoji*, Nahuatl via Spanish
*chocolate/tomato*, Malay *bamboo/ketchup*). Finkenstaedt &
Wolff's 1973 survey of 75,150 *Shorter Oxford* headwords:
French/Anglo-French 28.30%, Latin 28.24%, Germanic 25%, Greek
5.32% — a dictionary-type count that over-represents learned
vocabulary; in running text the Germanic core dominates (top
1,000 words ~83% Germanic in Williams's sample)
[https://en.wikipedia.org/wiki/Foreign-language_influences_in_English].
Immediate donor ≠ root origin (*chocolate*: Nahuatl via Spanish),
so the etymology dataset stores both. Register triplets
(*ask/question/interrogate*, *kingly/royal/regal*) are the same
concept in different strata — Word Lab shows synonym sets across
layers without ranking one as better (**Etymology/Strata Lens**:
tag/color by layer, balance per section).

**Great Vowel Shift (c.1400–1700) + printing (1476)** froze
spellings while sounds moved: hence eye-rhymes (*love/move*,
*good/food/blood*), true rhymes that look different
(*right/site*), and morphophonemic spelling (*sign/signal*,
*-ed* = /t/ /d/ /ɪd/). Rhyme is variety-dependent (rhotic vs
non-rhotic, cot–caught, pin–pen). Analyzers therefore separate
**sound-rhyme / slant / eye-rhyme / historical-rhyme**, phoneme-
based and profile-aware, with a "page vs performance" note —
choice, not mistake.

**Varieties are systems.** Kachru's inner/outer/expanding
circles are a discovery map, not a hierarchy
[https://owl.purdue.edu/owl/multilingual/world_englishes/index.html].
Profiles (user-selected, never auto-"corrected"): AAVE
(aspect system — habitual *be*, completive *done*, remote-past
*BIN*; LSA affirmed systematicity 1997), Scots (sister language,
continuum with Scottish Standard English), Hiberno-English,
Indian English, Singapore English/Singlish repertoire, Nigerian
English vs Nigerian Pidgin (distinct systems, never conflated),
and more. Each profile: phonology variants, lexicon, grammar
rules, discourse particles, spelling, sources, confidence.
**Registers/code-switching** get a Register Timeline (formal↔
informal, technical↔vernacular, switch points, per-span variety
tags so spellcheck/rhyme/grammar apply the right rules).
Linguistic layers map to analyzers: phonology→rhyme/flow,
morphology→word-building/root families, syntax→sentence
architecture/parallelism, semantics→synonym nuance/ambiguity,
pragmatics→subtext/directness, discourse→cohesion/voice
consistency — one shared token/span model carrying phonemes,
morphemes, POS, senses, register, variety, etymology, frequency
band, discourse role. Vocabulary layers: core ~2,000 (≈90% of
conversation), academic (AWL 570 families — copyright, NC-only,
verify; NGSL/NAWL reported CC BY-SA), technical, slang/in-group
(dated, community-tagged, never timeless). **Vocabulary
Profiler** shows balance per section as an estimate tied to a
named list, not a quality score.

**Cross-cultural techniques applied to English** (parallel
traditions, not exotic tricks): Greek/Roman rhetoric (ethos/
pathos/logos, five canons); Arabic balāgha (fit-to-occasion,
imagery ladder, sajʿ rhymed prose); Sanskrit alaṅkāra/rasa/
dhvani (sound- vs meaning-figures, emotion-arc, suggestion);
Chinese piantiwen parallel prose (parallelism builder: matched
clause length/stress/POS); kishōtenketsu (already E-L7). Oral/
memory traditions: Parry–Lord oral-formulaic (formula bank by
meter/beat slot, type-scenes), griot/bardic lineage-keeping
(world-bible/praise forms, credited, no costume imitation),
ḥifẓ three-cycle memorization (rehearsal scheduler for lyrics/
scripts, respectfully framed), slam (3-minute timer, page-vs-
stage versioning). **Prosody Lab**: selectable systems —
accentual, accentual-syllabic, syllabic, mora-approximate
(haiku counts morae, not syllables), quantitative-approximate
(Arabic ʿarūḍ, Sanskrit chandas adapted honestly), parallel-
clause, breath-group, beat/bar — each stating its tradition,
counted unit, and what the English adaptation changes; multiple
simultaneous scansions, never one forced meter.

### 4.11 The two most popular dictionaries — verdict: study, never ingest

By measured web traffic the top two are **Merriam-Webster**
(99.78M visits Nov 2026, Semrush estimate) and **Cambridge**
(48.87M Oct 2026); by prestige/print authority the pairing is
**Oxford (OED/Oxford Dictionaries)** + Merriam-Webster — the OED
is the historical authority (520,779 entries, 888,251 meanings,
Jan 2026) but oed.com draws only ~3.54M visits/mo (paywalled);
MW Unabridged claims >476,000 entries. Traffic figures are
third-party estimates, not audited
[https://www.semrush.com/website/merriam-webster.com/overview/;
https://en.wikipedia.org/wiki/Oxford_English_Dictionary].
Either way the verdict is identical: **all are fully copyrighted;
definitions, etymologies, examples, and sense selection may not
be copied into VersoPad datasets** (no-copyright rule, §4.0).
Oxford Dictionaries API (current-English dictionaries, *not* the
full OED; pricing verified live 2026-12-28): Sandbox free trial
500 total calls, first-letter only; Lite £50/mo (1,000 calls/mo);
Growing from £200/mo (10,000/mo/language); Enterprise from
£415/mo (500,000/mo/language); caching/storage expressly
banned, offline data is an enterprise licence
[https://account.oxforddictionaries.com/pricing;
https://developer.oxforddictionaries.com/api-terms-and-conditions].
Separate OED Researcher API: non-commercial academic only, no
reproducing content in output without consent. Merriam-Webster
API (verified live): free key 1,000 queries/day, ≤2 reference
APIs, **non-commercial only** (ads/paid = case-by-case paid
terms), logo required, no offline/storage grant
[https://dictionaryapi.com/]. Either API also breaks
local-first/offline, so neither belongs in the core loop. Cambridge API commercial-only;
Collins cheapest online (£50/mo tier) but no caching; Longman no
public API. OED ≠ Oxford Dictionaries API content; Dictionary.com
is Random House, not Merriam-Webster. Facts (a word exists, its
POS, that a sense exists) may be stated in our own words, but
bulk-copying a headword list copies editorial selection, UK/EU
database rights are broader than US *Feist*, and terms bind
contractually — so headwords/facts come from open sources (§4.12)
and definitions are open-licensed or written originally. Brand
lookup, if ever wanted, is an optional paid online feature with
attribution — never an offline dependency, never scraped.

### 4.12 Open dictionary/dataset register (license verified per source)

**Ship — permissive/public-domain core (paid-safe):**
Open English WordNet 2025+ (161,875 words / 120,564 synsets),
CC BY 4.0 (definitions/synonyms/relations; best permissive core)
[https://github.com/globalwordnet/english-wordnet/blob/main/LICENSE.md];
Webster's Revised Unabridged **1913 raw**, public domain
(etymology/historical senses, labeled "1913") — preferred over
**GCIDE, which is GPL-3.0** as a compilation despite its PD base:
take the PD ingredients, skip the GPL wrapper; Moby Project,
public domain (thesaurus 30,260 roots / 2.52M related terms,
POS, hyphenation; noisy, no sense separation, needs ranking —
use pure Moby/Gutenberg, some packages bundle separately-licensed
OpenOffice thesaurus); CMUdict 0.7b, BSD-2 (>134,000 North
American pronunciations, 39 ARPAbet phonemes, stress 0/1/2;
NA accent only, gaps for new/slang/UK — rhyme/syllable/flow);
SCOWL/ESDB permissive notice (spelling, US/UK/CA/AU variants,
commonality bands — stay ≤70; >80 triggers UKACD copyright);
ENABLE/12dicts public domain (common-word cross-check); Google
Books 1-grams **CC BY 3.0** (frequency; *Syntactic* Ngrams are
NC-SA — excluded); Project Gutenberg PD texts for frequency/
collocations/examples (strip PG trademark/header, per-ebook PD
check) [https://dev.gutenberg.org/policy/license.html]; Tatoeba
CC BY (modern examples, per-sentence attribution; exclude
OpenSubtitles-sourced lists); VerbNet permissive (~329 classes + 270 subclasses, 6,791 verb
senses, commercial use stated) + FrameNet 1.7 (~1,200 frames,
~13,000 lexical units; CC BY 3.0 per NLTK index, 1.5 was NC —
**verify upstream Berkeley licence text before commercial ship**,
deep research could not confirm it live);
Wikidata Lexemes CC0 (structured supplement).
**Ship only as separated share-alike silo:** English Wiktionary
(CC BY-SA 4.0 + GFDL; ~1.396M English entries / 719,082 lemmas,
Oct 2026 dump; best modern coverage incl. etymology/IPA/forms/
slang senses) via wiktextract/kaikki (tool MIT, data inherits
CC BY-SA) — bundled as its own CC BY-SA dataset file with
attribution/entry links, never merged into the proprietary
lexicon; drop quotations/examples of uncertain rights.
ConceptNet 5.7 (34M edges all languages, ~6.36M English-start;
CC BY-SA data, frozen 2019, filter heavily) and wordfreq (Zipf
frequencies; code Apache-2.0, **data CC BY-SA 4.0**, snapshot
~2021, unlikely updated) only if a feature needs them, same
silo. Etymological WordNet / EtymDB (CC BY-SA, dated) are
optional etymology enrichment; fresher is parsing Wiktionary
etymology templates via Wiktextract.
**Study-only / avoid shipping:** SUBTLEX direct (no clear
standard licence found — Ghent page/paper say freely available
for research; wordfreq's author obtained email permission to
redistribute inside wordfreq; treat direct commercial shipping
as permission-needed, use via wordfreq with credit or compute
own frequencies from PD corpora),
Brown Corpus (non-commercial), OpenSubtitles text/lists
(scraper can't license others' subtitles), dwyl/english-words
(provenance contradiction), packaged Hunspell dictionaries
(LGPL labeling — generate from SCOWL instead), NLTK corpora as a
bundle (per-corpus licenses; ship only individually verified
packages), AWL (NC without permission). No candidate is
unbiased — Webster 1913 dated, WordNet US-academic, subtitles
conversational, Gutenberg old/published — so every dataset is
labeled source + date + register in-app, never one blended
"truth."

### 4.13 Slang — open source only (Jane's clarification)

**Slang in the build is openly-licensed/public-domain only,
license verified.** Copyrighted slang dictionaries are
study/reference at most, never ingested: Green's Dictionary of
Slang (largest historical slang dictionary — print 53,000
entries / 413,000+ citations; free to read, all contents
© Green/Abecedary, no API)
[https://greensdictofslang.com/about/terms]; Urban Dictionary
(contributors retain rights and grant UD LLC an irrevocable
sublicenseable licence — that grant runs to the company, **not**
to downstream users; API by express permission only)
[https://urbandictionary.help/tos/] —
and therefore **every scraped UD dataset is rejected whatever
its label** (Kaggle "CC0", GitHub MIT word lists, HF CC BY-SA
mirrors: a scraper cannot grant rights it doesn't hold);
Partridge/New Partridge (© Routledge; original not PD until
~2050); Oxford slang dictionaries; Online Slang Dictionary;
Calloway's *Hepster's Dictionary* (1938); Baker's Polari works.
**Shippable slang core = public-domain historical dictionaries**
(verify edition, strip later forewords): Grose *Classical
Dictionary of the Vulgar Tongue* 1785/1811 (Gutenberg #5402),
Matsell *Vocabulum* 1859 (#52320), Hotten *Slang Dictionary*
1859/1874 (#42108, early Cockney rhyming slang), Barrère &
Leland 1889–90 (archive.org PD; colonial labels need modern
framing), Farmer & Henley *Slang and Its Analogues* 1890–1904
(richest, dated citations; OCR cleanup is the cost), Ware
*Passing English* 1909. PD glosses ship in a marked "historical
definition (year)" field — period slurs are evidence, not
VersoPad's voice — beside a modern original gloss + content
note. Plus Wiktionary slang/informal/regional senses inside the
CC BY-SA silo (§4.12), quotations dropped — its English slang
category (19,882 entries, region/register-labelled) is the
largest openly-licensed modern slang set found. Small GitHub
slang lists (MIT/Apache-labelled) are leads only: a repo licence
does not prove definitions weren't copied from UD/Green's;
provenance unaudited, never ingest blindly.
**Our own original slang lexicon grows legally:** editors write
short original glosses (facts learned anywhere, expression ours;
*Feist* is narrow — human-authored entries only, never bulk
extraction, never scraping against terms), each requiring two
independent attestations, mandatory era/region/register tags,
origin community credited separately from current spread (much
"Gen Z" slang is AAVE/ballroom in origin — tag both), formation
type (rhyming slang as a productive rule, clipping, backslang),
audience-risk labels (in-group/reclaimed/slur-historical/vulgar)
instead of correct/incorrect, confidence + review date.
User-contributed entries are local-only personal packs, labeled
"your entry," never auto-merged into the shipped lexicon. AAVE
is a dialect system, not slang (§4.10); Polari handled as LGBTQ+
heritage; no mock-dialect examples.

### 4.14 Dataset architecture — what feeds what

| Dataset (lane) | Feeds |
|---|---|
| CMUdict + own overrides (PD/BSD) | rhyme families/slant distance, syllable/stress, flow/pocket, scansion |
| OEWN CC BY + Moby PD | Word Lab definitions/synonyms/antonyms/related, semantic fields |
| Webster 1913 PD + Wiktionary silo CC BY-SA | etymology/strata tagging, historical vs modern senses, IPA/forms |
| SCOWL ≤70 + ENABLE PD | spelling/variant profiles, commonality bands, word-list games/checks |
| Google 1-grams CC BY + Gutenberg PD-derived | frequency/rank, era curves, collocations, example context |
| Tatoeba CC BY | modern example sentences (attributed) |
| VerbNet + FrameNet 1.7 CC BY | verb frames, semantic roles, dialogue/action analysis |
| PD slang dictionaries + original lexicon + Wiktionary slang silo | slang/register detection, era/region tagging, rhyming-slang formation |
| Authored tables (ours) | strata/register/variety tags, figure taxonomies, prosody templates, genre packs |

Provenance per row {source, license lane, era, register/variety,
confidence} (§4.5) generates LICENSES.md + in-app attribution;
license lanes stay physically separated (permissive core /
CC BY-SA silo / original / user-local) so share-alike never
contaminates the proprietary lexicon and the silo can be dropped
without breaking the app. Sizes: permissive core tens of MB
uncompressed (no size limit, §standing rules; lazy-load by
workspace), Wiktionary silo filtered to English lemmas at build
time (raw dump is GBs — pin dump date + hash). Update path:
Python compilers re-run per pinned source version, diff report,
golden vectors re-checked; slang lexicon versioned with review
dates. Tests/bias checks extend §4.7: strata tagger fixtures
(triplets, donor-vs-root), eye- vs sound-rhyme fixtures per
variety profile, dialect/code-switch fixtures produce no error
flags, slang entries require attestation+tags (build fails
otherwise), license scan proves no study-only text (Oxford/MW/
Green's/UD/Partridge) and no NC/GPL/LGPL data in the APK, SA
silo attribution present. Milestone fit: M10 provenance/lane
plumbing, M11 rhyme datasets + slang v1 (PD core), M13 Word Lab
definitions/etymology/vocabulary profiler + variety profiles,
M14 slang lexicon growth + bias audit. Dictionary quick search
(§4.15) and the verification pipeline (§4.16–4.17) land with the
datasets they serve: index + one-tap lookup in M11, full
Word Lab search surface + golden set in M13, editorial queue +
reference-verification log in M14.


### 4.15 Dictionary search — easy and quick (Jane, 22:22 EST)

The dictionary is a writing tool, not a reference book: finding
a word must never break a line being written. **Latency budget:
keystroke→results <50ms on a mid-range phone, fully offline**,
measured in tests (query p95 over a fixed query set on the
shipped index; budget failure = build failure, like other perf
budgets). Search-as-you-type from the first character, results
ranked frequency × register match × variety-profile match ×
recency, exact/prefix first, then fuzzy. **Ways in, all one
surface:** typed search (prefix + infix); fuzzy (edit distance,
transposition, missing/extra letters — "recieve" finds
*receive*); **phonetic/sound-alike search** (type how it sounds,
or tap a word and ask "sounds like" — CMUdict phoneme index,
Soundex/Metaphone-class original implementation as fallback for
OOV); rhyme search (perfect/slant/multi, §2); meaning search
(synonym/antonym/semantic field via OEWN); pattern search
(starts/ends/contains, syllable count, stress pattern, strata/
register/era filters); **one-tap from editor** — long-press or
select any word in any workspace → dictionary sheet with
definition, pronunciation, syllables/stress, rhymes, synonyms,
etymology layer, register tags, and insert/replace actions,
without leaving the document or losing cursor/selection;
recent searches + favorites + "words I looked up in this
document"; voice input where the platform offers it (optional,
never required). **Index architecture:** build-time compiled
offline indexes shipped with the datasets — SQLite FTS5 for
text, a compact trie/prefix index for completion, phoneme-key
index (rhyme tail + full pronunciation) for sound search,
BK-tree or deletion-neighborhood index for fuzzy; indexes are
derived data regenerated by the Python compilers per pinned
dataset version (§4.14), memory-mapped/lazy-loaded so cold
start pays nothing until first lookup. All-Android fit:
bottom-sheet on phones, side panel on large/foldable/tablet,
keyboard-aware, one-thumb reach, ≥44px targets, works at large
font scales; results list virtualized, no layout shift under
the thumb while typing. Empty/no-result state is honest and
useful: nearest spellings, sound-alikes, "add as your word"
(user-local entry, §4.13) — never a dead end, never a fake
definition.

### 4.16 Words must be correct — per-word research and verification pipeline (Jane, 22:22 EST)

Every shipped entry is researched, not merely imported. The
Python compilers run a **cross-check pipeline**: each field of
each entry — spelling/variants, pronunciation, stress,
syllables, POS, definition, synonyms/antonyms, register, era,
region/variety, etymology/strata — is compared across the
independent open sources that cover it (OEWN, Wiktionary silo,
CMUdict, SCOWL/ESDB, Moby, Webster 1913, PD slang, frequency
data). **Confidence and provenance are stored per field**, not
per entry: {value, sources agreeing, sources disagreeing,
method (attested/derived/estimated), confidence, last-verified
date}. Agreement across independent sources raises confidence;
a single-source field is labeled as such in-app ("one source —
treat with care" in the Why inspector, §4.8), never silently
presented as settled. **Conflict handling is explicit, never
averaged away:** variant spellings/pronunciations are kept as
variants with variety/era tags (REcord/reCORD, rhotic/non-rhotic
forms, US/UK spellings are all *correct* — the profile decides
display order, §4.10); genuine disagreements (stress placement,
sense existence, register label) keep both values with sources
and a conflict flag for editorial review; estimated fields
(grapheme-derived syllables/pronunciation for OOV words) are
marked estimated everywhere they surface, including rhyme
coloring (§2). **Golden test set:** a hand-verified fixture of
words covering the hard cases — heteronyms, eye-rhymes,
multisyllabic rhyme tails, dialect forms, slang with era/region
tags, recent coinages, words whose sources disagree — asserted
field-by-field in CI; any dataset update that changes a golden
field fails the build until a human reviews the diff (§4.14
diff report). Editorial queue: conflicts, single-source slang,
and user-reported errors (in-app "this looks wrong" → local
report, no account) feed a review list; corrections ship as
dataset version bumps with changelog, never silent edits.
Acceptance: 100% of shipped fields carry provenance; golden set
green; conflict count reported per release and trending down;
no estimated value displayed without its estimate marker.

### 4.17 Copyrighted dictionaries as reference only — clean-room verification workflow (Jane, 22:22 EST)

Where open data has **no coverage** (a word/sense/pronunciation
missing from every open source), copyrighted dictionaries
(Oxford, Merriam-Webster, Cambridge, Green's, Urban Dictionary)
may be consulted **as reference to verify facts** — that a
headword exists, its spelling, its pronunciation/stress, how
many senses it has, its register/era labels as facts — under a
documented clean-room workflow so no copyrighted expression
ever enters the datasets: (1) **human/agent lookup only** —
individual lookups to answer a specific verification question;
never scraping, never bulk extraction, never API harvesting,
never copying a headword list or sense inventory wholesale
(selection/arrangement is protected expression, §4.11);
(2) **facts in, expression never** — the verifier records only
the factual answer (exists / spelled X / stressed on syllable
2 / N senses / labeled informal) in a verification log; no
definition text, example sentences, etymology prose, or
citation text is copied, paraphrased line-by-line, or stored;
(3) **our words written from the fact** — the shipped gloss is
written originally by an editor who works from the factual
note (and open attestations where they exist), not by editing
the copyrighted definition; where possible a second person/
pass checks the gloss against the log to confirm independence;
(4) **provenance honesty** — the field's provenance records
"fact verified against [reference], [date]; gloss original"
(§4.16), so the audit trail shows exactly what was consulted
and that no expression crossed over; (5) **preference order** —
open sources first, PD historical sources second, copyrighted
reference only for the residual gap, and the gap list is
reviewed each release so reference-verified fields shrink as
open coverage grows. This keeps Jane's two rules together:
words correct (§4.16) and no copyright (§4.0). The license scan
(§4.14) plus verification-log review are the enforcement: any
shipped text traceable to a copyrighted definition fails the
release.

## 5. Identity system (what makes VersoPad recognizable)

Identity from geometry, typography, motion, behavior — no external
assets. (1) **Bar gutter as signature** in every workspace, meaning
something different per type (heatmap/bars, stanza/meter, scene spine,
chapter ticks, date spine). (2) **Section spine patterns** (solid
verse, double hook, dashed bridge…) — same pattern language as rhyme
underlines, one visual grammar. (3) **Rhyme ribbon** in the library:
each song/poem's scheme fingerprint as color ticks — identity made
from the user's own writing. (4) **Amber is earned**: dominant rhyme
family, current line, record state, primary actions; other hues only
as data. (5) **Verso slash motif** (scansion tick `´`) in icon, empty
states, markers — own SVG on one grid/stroke. (6) **Type contrast**:
mono data voice vs literary body. (7) **Motion signature**: one
easing, 120/200ms, sheets rise like pages, stage-light fades, linear
performance scroll. (8) **Craft-literate microcopy** ("Bar 9 · B ·
multi ×3"), never SaaS/AI chatter on the writing surface.
Anti-identity: gradients, glassmorphism, emoji icons, stock
illustration, competitor chrome clones. Competitor lesson: nobody
does rap+novel+screenplay+journal+poetry locally on Android without
accounts/caps/subscriptions — breadth without lock-in is the moat,
if each workspace is genuinely deep.

---

## 5.5 Deep UI/UX expansion — physical, mental, motion (Jane, 22:24 EST)

Jane asked how UI/UX expands *deeper*: physical and mental
improvements, animations, features. Answer in one line: VersoPad
treats the writer's body and attention as part of the instrument —
hands, eyes, posture, working memory, flow — with the same
engineering rigor as the rhyme engine. Every item below is original
design, unbiased (no genre/style favored, no grades, writer
chooses), and mapped to milestones with measurable acceptance.
Evidence cited; weak/popular claims are flagged as such, not used.

### 5.5.1 Physical — the body writing

**Haptics vocabulary (small, semantic, optional).** Android
distinguishes clear haptics (one crisp effect per discrete change)
from rich/buzzy vibration; repeated effects must stay subtle or
they merge into one buzz
[https://source.android.com/docs/core/interaction/haptics/haptics-ux-foundation].
VersoPad defines exactly five signals, each with a visual twin and
an off switch: *tick* (selection/detent — section snap, scheme
letter change), *click* (commit — save confirmed, take pinned),
*double* (milestone — goal reached, export done), *heavy* (reject/
destructive armed), *text-handle* (selection move). Primitives
<20ms, composed gaps ≥50ms, intensity steps 0.5/0.7/1.0, capability
checks (`arePrimitivesSupported`, `hasAmplitudeControl`) with
graceful fallback — one unsupported primitive can kill a whole
composed effect [https://developer.android.com/develop/ui/views/haptics/custom-haptic-effects].
Never vibrate per keystroke beyond the keyboard's own feedback;
never while typing except the writer's own keypresses.
*Acceptance:* haptics off = zero vibration calls (test); every
signal has a non-haptic equivalent; vocabulary identical across
workspaces. (M10 plumbing, M11 vocabulary.)

**Gesture system with button twins.** Swipe section, drag reorder,
pinch text size, edge-swipe tool dock, two-finger tap undo —
each gesture has a visible button/menu equivalent, because
Android guidance is explicit: never rely on gestures alone
[https://developer.android.com/design/ui/mobile/guides/foundations/accessibility].
Gesture timings respect system touch-and-hold delay; destructive
actions get undo windows, not precision taps or confirm dialogs.
*Acceptance:* full task script completable with gestures disabled;
TalkBack/Switch Access pass on core flows. (M10–M14.)

**One-thumb ergonomics + reach zones.** Hoober's field study
(n=1,333): 49% one-handed, 36% cradled, 15% two-handed, grips
change every few seconds, accuracy best at center, worst at
corners — the fixed thumb-zone heatmap is a myth, the lower-arc
principle is real. Frequent writing actions (format, undo,
section jump, record/dictate, save state) live in a
bottom-anchored bar/sheet, mirrorable for left hand; titles and
settings stay top; corner targets larger than center targets.
Targets ≥48×48dp with ≥8dp separation (Material/Android;
≈9mm, inside the 7–10mm recommended band)
[https://support.google.com/accessibility/android/answer/7101858];
WCAG 2.5.8 AA floor is 24px, 2.5.5 AAA 44px — 48dp is our floor,
dense toolbars scroll/overflow rather than shrink. Reach layout
adapts per size class (compact/standard/large/foldable/tablet,
landscape two-pane) — tested at the 9 viewports, not one phone.
*Acceptance:* top-10 writing actions reachable in bottom arc on
compact portrait; zero targets <48dp in audit; left-hand mirror
one toggle. (M10.)

**S Pen / stylus.** Android exposes pressure, tilt, hover, palm
detection, eraser tool type
[https://developer.android.com/develop/ui/views/touch-and-input/stylus-input/advanced-stylus-features].
VersoPad: margin annotation layer (ink anchored to lines/sections,
never altering text), scratch/idea ink capture, hover preview of
rhyme/Word Lab, eraser-end erase, palm-rejection stroke history.
Handwriting-to-text via on-device recognition is possible
(ML Kit Digital Ink, offline, ~20MB model) but the model download
breaks pure no-network first run — opt-in only, ink stored as
strokes so recognition can happen later or never; evaluate
open-source recognizers first under Tier B rules.
*Acceptance:* ink survives backup/restore; palm touches never
create strokes (fixture test); recognition off by default.
(M12 annotation, M14 recognition decision.)

**Eyes: contrast, size, light.** Honest evidence: for normal
vision, dark-on-light wins legibility/proofreading; dark mode's
supported benefit is glare reduction in dim rooms, fatigue scores
show no significant mode difference. So both themes first-class,
default follows system/ambient, never pure-white-on-pure-black
small text. Contrast tokens enforced: text ≥4.5:1 AA (7:1 AAA
target for body), UI objects ≥3:1; editor default 16–18px at
line-height 1.5, line length capped 45–80 characters on
tablet/foldable instead of full-width prose; text resizes to
200% without loss; night palette lowers blue/brightness without
dropping contrast below floor.
*Acceptance:* numeric contrast audit both themes in CI; 200%
font-scale no clipped controls at 9 viewports. (M10, audited M14.)

**Posture, breaks, sessions.** 20-20-20 (20min/20ft/20s) is a
memorable heuristic, never dose-validated; small studies lean
positive for breaks generally, including self-paced, and reminder
gains fade when reminders stop. VersoPad: optional gentle break
nudge after 20–25min continuous writing — peripheral, dismissible,
never modal mid-flow, no health claims, off switch respected
forever. Session ergonomics: wake-lock only in performance mode,
landscape writing layout, external-keyboard shortcuts with
discoverable cheat sheet, split/floating/one-handed IME support,
caret line always visible above keyboard (camera tracking —
Jane's 1.2.0 bug is the acceptance test).
*Acceptance:* typing at document end with keyboard open keeps
caret line in frame (device test); break nudge never interrupts
a typing burst (<10s since keystroke = suppressed). (M10.)

**Motor accessibility.** Tremor/dwell patterns: adjustable
long-press, ignore-repeat debounce on destructive actions, no
time-limited interactions, large-target mode (56dp), switch
access + voice access tested, undo everywhere instead of
confirmation. Voice input as capture multiplier — dictation
measured 153wpm vs 52wpm keyboard in quiet conditions, but error
rates climb from ~1–3% clean to ~14–26% conversational/noisy,
worse whispered — so dictation UI assumes correction: raw
transcript kept, low-confidence spans marked, one-tap alternates,
re-dictate a line, punctuation never silently committed.
*Acceptance:* core flows completable via Switch Access; dictation
never overwrites existing text without explicit accept. (M11
dictation correction UI, M14 motor finish.)

**Physical metaphor, no skeuomorphic clutter.** Paper (lyric
sheet, section spines), stage (stage-light focus, Booth),
studio (takes, beat, Word Lab bench) as *behavioral* metaphors —
geometry and motion, not fake leather/wood textures. Identity
§5 already sets this; the physical layer adds weight: sheets
rise like pages, cards lift on drag, sections settle with
spring physics (§5.5.3).

### 5.5.2 Mental — attention, memory, motivation

**Flow protection.** Flow needs clear immediate goal, immediate
feedback, challenge matched to skill. Interruptions cost more
than the pause: people compensate faster with more stress and
frustration. VersoPad: one writer-selected session intention
("finish this hook"), ambient nonjudgmental feedback (bars,
minutes), and a hard rule — no prompts, badges, sync notices,
suggestions, or celebrations while typing; everything queues to
a natural pause or session end. Pure Focus is the extreme form;
normal canvas obeys the same queue.
*Acceptance:* zero non-writer-initiated UI appears during a
typing burst (test with injected events). (M10.)

**Resumption — "where was I" in under a second.** Resumption lag
is the real cost (the popular "23 minutes to refocus" is a
misquote). In 9,899 recorded sessions only ~10% resumed within
a minute; a visible last-location cue lifted rapid resumption
to 35%. VersoPad reopens exactly: cursor, scroll, section,
beat/take, open panels, last lines in frame — plus the writer's
own one-line *next move* note, captured in an optional 5-second
"park this" on exit (a specific plan for an unfinished goal
reduces intrusive thoughts; finish it or park it with a plan).
Open loops used gently — the Zeigarnik memory claim is weak
(meta-analysis recall ratio 0.99); the motivational pull is
real, so cues inform, never nag.
*Acceptance:* cold reopen to editable at exact prior position
<2s; next-move cue shown before any stats screen. (M10.)

**Cognitive load budgets.** Working memory ≈4 chunks, not 7±2
independent items. Writing already loads verbal + visuospatial
systems; UI must remove extraneous load, keep productive effort.
Budgets, enforced in review: ≤4 simultaneously competing elements
on the writing surface; progressive disclosure ≤2 levels deep,
split by actual frequency (hiding frequent controls backfires);
chunk by creative unit (verse/hook, scene/beat, stanza, chapter
movement) with spine/color/label making chunks glanceable.
*Acceptance:* panel audit counts competing elements; top tasks
≤3 taps from canvas (measured, listed per workspace). (M10 IA
pass, held every milestone.)

**Working-memory offloading.** Trusted external memory improves
performance; feared loss makes writers rehearse instead of
create. One-tap capture (stray line, name, question, fix-later)
from anywhere without leaving the page, persistent scratchpad/
parking lot per document, automatic snapshots, visible autosave
state, reliable undo. Capture travels to scratchpad with a
short motion so the writer sees where it went (§5.5.3).
*Acceptance:* capture-to-saved ≤2 taps, ≤300ms, cursor position
unchanged. (M10–M11.)

**Motivation without guilt.** Streaks work partly through loss
aversion and can shift focus to protecting the counter; rigid
tracking links to shame/guilt/discouragement for some users;
expected tangible rewards can undermine intrinsic motivation.
VersoPad: progress = writer-chosen process goals (sessions,
minutes, scenes, bars explored), cumulative writing days and
"seasons" instead of breakable chains, rest/fallow treated as
part of the work, celebrations retrospective and quiet, every
motivational surface opt-in and private. Progress monitoring
itself helps goal attainment (138 RCTs, d=0.40
[https://pubmed.ncbi.nlm.nih.gov/26479070/]) — show *where am I
vs what I chose*, never *how good is this* (unbiased rule).
Implementation intentions offered as writer-authored plans
("after dinner, four bars before anything else"; real effect,
smaller than first claimed, d≈0.15–0.36 corrected).
*Acceptance:* no loss-framed copy anywhere (string audit); all
motivation surfaces default-off or opt-in. (M13–M14.)

**Decision fatigue, honestly.** Ego-depletion as a willpower
battery replicated near zero (d=0.04–0.06) — we don't claim it.
Choice overload is conditional: worst with complex options,
uncertain preference, time pressure (jam study 24 vs 6 options:
3% vs 30% purchase). So: low-choice start (continue / capture /
pinned project), full library/templates/prompts one deliberate
step away; browse-and-discover separated from begin-writing.
*Acceptance:* app open → writing in ≤2 taps on the continue
path. (M10.)

**Memory aids — rehearsal for lyrics/lines.** Spaced practice
beats massed (meta-analytic d≈0.46–0.74); retrieval practice
g≈0.50, g≈0.73 with feedback; optimal gap ≈10–20% of desired
retention interval. Performer Memory Mode: writer selects
pieces, cue → recall → reveal at line/bar/stanza/scene level,
progressive hiding, cadence generated backward from a chosen
performance/recording date, no overdue queues or punishment,
feedback = the original text shown neutrally, never a score.
*Acceptance:* rehearsal scheduling matches spacing rule on
fixtures; missed days never produce penalty state. (M11 Booth
extension, M13 poem/monologue.)

**Anxiety reduction + generation/review separation.** Writing
apprehension ≠ low ability; judgment association drives
avoidance; anxiety consumes working memory. Draft mode hides
scores, correctness warnings, comparative stats, unsolicited
critique; analysis lives in deliberately entered review mode.
Low-stakes ramps: voice/fragment capture, timed freewrite with
optional dimmed text, "bad first version" mode, hide-previous-
lines toggle. Private by default, no grades anywhere (unbiased
rule), journal tools never promise therapy (expressive-writing
benefit is small on average, g=-0.12, not universal) and never
force disclosure.
*Acceptance:* draft surface contains zero evaluative elements
(audit); every analysis flag names its lens/tradition (§4).
(M10–M13.)

**Mental models per genre + emotional design.** Each genre pack
(§3) carries its native mental model — bars/sections, acts/
beats, stanzas/forms, entries/seasons, chapters/movements — so
structure matches how that writer already thinks; models are
visible, swappable, never ranked. Emotional design in three
layers: visceral (typography, stage-light calm), behavioral
(instant response, autosave trust, exact resumption),
reflective (body-of-work view, identity without ranking).
Tension/energy arc visualization (§1.3) makes the emotional
shape of a piece visible and editable as data, not judgment.
*Acceptance:* arc lane renders from writer tags only, no
inferred emotion scoring. (M11–M12.)

### 5.5.3 Animations — deeper motion system

**Tokens, not ad-hoc.** Duration by distance: 50–200ms state,
250–400ms entering/expanding, 450–600ms large surfaces; most
transitions 200–300ms, exits shorter than entrances, feedback
begins <100ms after input (NN/g; Material motion tokens).
Easing: standard `cubic-bezier(0.2,0,0,1)`, decelerate in,
accelerate out, emphasized for focal transitions. One motion
signature (§5) expressed as tokens every component consumes.
*Acceptance:* no hard-coded durations outside token file (lint).

**Springs where fingers are involved.** Tweens restart from
~zero velocity when retargeted — visible corner. Springs carry
velocity, so drag/swipe release, sheet dismissal, reorder lift
hand off smoothly. Standard-scheme springs: spatial ζ≈0.9
(settle, minimal overshoot), effects (opacity/color) ζ=1.0
never overshoot; ζ0.6–0.8 bounce reserved for rare hero moments
(goal complete), never editor chrome. JS spring solver with
dt-clamped rAF (≤50ms) — CSS sampled springs restart on
interruption.
*Acceptance:* interrupted sheet drag reverses without velocity
discontinuity (host test on solver).

**Shared-element continuity (FLIP).** Card → editor, board
reorder, section expand, Word Lab morph: measure, invert with
transform, play to identity — layout change as transform/opacity
only, object permanence preserved. Batch reads before writes
(no layout thrash), counter-scale or crossfade children.
View Transitions API as progressive enhancement where WebView
supports it; manual FLIP is the baseline.
*Acceptance:* card→canvas 300–450ms, no layout shift of
surrounding content, fallback instant under reduced motion.

**Rhyme choreography + section transitions.** Rhyme families
light in reading order with 20–30ms stagger *only* on entering
analysis view or after a ≥700ms typing pause — never while
typing, never recoloring under the caret (§2.6 hard rule).
Section transitions shared-axis (forward/back spatial sense);
stage-light focus cross-fades 200ms; save dot pulses once,
peripherally, non-moving. Micro-interactions single-purpose
≤200ms: save confirmed, rhyme found, take recorded, capture
parked. Evidence caution: precise "% usability lift" claims for
micro-interactions are marketing, not studies — we spend the
budget where feedback/uncertainty reduction is defensible.
*Acceptance:* typing-freeze test (no motion/recolor <700ms
after keystroke) green.

**Ambient motion: almost none.** Peripheral vision is
motion-sensitive; ambient motion taxes attention, comfort, and
battery for the whole session. Zero ambient motion in editor/
reader. Elsewhere (empty states, onboarding) opt-in or one-shot,
slow, low-contrast, stoppable, paused off-screen/hidden/
reduced-motion. WCAG: 2.2.2 pause/stop/hide for auto-motion
>5s; 2.3.1 ≤3 flashes/s; 2.3.3 interaction motion disableable.
Vestibular dysfunction affects ~35% of US adults 40+ (NHANES) —
this is not an edge case
[https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html].

**Reduced-motion parity.** `prefers-reduced-motion` + in-app
toggle (system setting alone insufficient); JS/rAF paths check
`matchMedia` and listen for changes — CSS alone doesn't stop
them. Reduced = fades/instant swaps with identical information
and state, not a lesser app. Gate motion behind
`no-preference` so default is safe.
*Acceptance:* every animated transition has a reduced equivalent
in the motion audit table; grayscale+reduced+TalkBack scheme
reconstruction passes (M14).

**Frame budgets 60/90/120Hz.** Budget = 1000/refresh: 16.7 /
11.1 / 8.3ms; practical main-thread allowance ~4ms/frame at
120Hz. Higher refresh makes main-thread animation harder, and
frame-count animation runs 2× fast at 120Hz — always integrate
by elapsed dt. Transform/opacity only keeps motion on the
compositor. Note10+ reference is 60Hz; 120Hz behavior simulated
in tests, not assumed. Perceived performance: skeleton screens
show no reliable perceived-speed win (Viget n=136: skeleton
slowest) — their real value is reserving geometry (CLS ≤0.1).
Local-first loads are near-instant: show nothing <100ms,
optimistic UI over skeletons; skeletons only for genuine
>300ms loads (cloud restore) with exact geometry.
*Acceptance:* animation frame-time p95 within budget at
simulated 120Hz on host profile; zero layout/paint properties
animated (lint).

### 5.5.4 Milestone mapping (summary)

| Layer | M10 | M11 | M12 | M13 | M14 | M15 |
|---|---|---|---|---|---|---|
| Physical | targets/reach, caret tracking, flow queue, resumption | haptics vocabulary, dictation correction | stylus annotation | break/session ergonomics | motor finish, switch/voice access audit | device-matrix verification |
| Mental | load budgets, low-choice start, offloading capture | rehearsal mode, arc lane | genre mental models (novel/screen) | motivation surfaces, journal calm | body-of-work reflective view | — |
| Motion | tokens, FLIP card→canvas | springs, rhyme choreography | board/section transitions | reader/focus motion | reduced-motion + frame audit | store-listing motion honesty |

Cross-cutting acceptance (every milestone): top tasks ≤3 taps,
open→writing ≤2 taps, resume <2s exact, zero interruptions
while typing, targets ≥48dp, contrast audit green, motion
tokens only, reduced-motion parity, no loss-framed or graded
copy. Measured on device where Jane's verdict governs; host
tests where numbers are host-true. Nothing here overrides the
quality gate: a physical/mental feature that can't meet its
acceptance number ships later, not faked.


## 6. The six milestones

Session sizing assumes Jane's established pattern: coordinator + 8
lanes, verified checkpoints, pushes queued for his approval. "Session"
≈ one long build block like 2026-12-28 (which shipped 0.1.0→1.2.0).
Sizes are honest ranges, not promises.

### M10 — Device truth, data safety, foundation (1 session)
**Goal/identity:** the app Jane can trust in his hand. Nothing new
stacks until his TEST-NOTES-FINAL script passes on hardware.
- **Features:** fix everything his device verdict finds (install/
  upgrade, kill-reopen autosave, keyboard/back, mic, share sheet,
  panel fit, animation jank); storage unification — entities/
  snapshots/clips/inbox/settings move from plaintext localStorage into
  SQLite with private-doc support (encrypted where private); backup
  bundle coverage audit (audio/entities/snapshots/clips in or honest
  UI about omissions); DOCX import; Unicode PDF with embedded font
  (open-licensed font, license recorded — first deliberate exception
  to system-fonts-only, Jane decides); document-model decision
  implemented: lists/checklists/links/marks (strikethrough/underline)
  as additive schema, images/footnotes deferred with reasons;
  genre-pack architecture (data model + picker + defaults plumbing,
  content lands M11–M13); CanvasScreen decomposition + panel
  information-architecture pass; design lock with Jane (canvas
  direction confirmed on-device).
- **UI/UX fixes:** auto-hiding chrome while typing on canvas,
  shared-element card→canvas transition, panel discoverability
  (grouped tool dock, not sprawl), TalkBack pass.
- **Architecture:** contract v4 (genre field, block/mark types,
  SQLite tables), additive migrations with rollback tests, golden
  vectors extended. Original code; DOCX import via Tier B ZIP/XML
  libraries; font license-gated.
- **Acceptance:** Jane's P0 script passes on his phone; backup
  round-trip restores a full library incl. audio/entities on a fresh
  install (test-proven); DOCX manuscript imports with chapters;
  PDF renders emoji/CJK correctly; 100k-word typing stays ~5ms;
  vitest/C++ suites green and grown.
- **Does not do:** new workspaces, collaboration, AI anything.
- **Risks:** device findings could eat the session — that is the
  point; scope cuts come from DOCX/font, never from data safety.

### M11 — Rhyme, sound, scene: the flagship overhaul (1–2 sessions)
**Goal/identity:** the best rap/lyric writing surface on Android, and
the genre-aware song workspace for every music genre.
- **Features:** full rhyme color-coding system (§2); Word Lab depth —
  phrase rhymes generated originally over CMUdict, collect basket
  (MasterWriter pattern), similarity slider perfect→slant→assonance
  (Rhyme Genie pattern, plain-language chips), syllable-matching
  synonyms, common-bold/rare-dimmed frequency ranking, manual
  link/unlink + slang pronunciation that survives edits; density/
  flow views with component metrics (RapPad Blueprint pattern, no
  single grade); dead-ending/near-miss hints; colored sheet PNG/PDF
  export; scene/character/dialogue blocks, voice/perspective tags,
  letter mode, performance marks, tension arc lane, ending-state +
  alternate endings, motif tracker, per-voice rhyme profiles (§1.3);
  genre packs for all music genres (§3.1) with templates, analysis
  profiles, chord/key/capo section metadata + transpose; performance
  Booth evolution (BPM scroll, bar-step practice, beat dots, breath
  marks, loop sections, tap-zone/volume-key controls, wake-lock;
  5–10 words/line, current+next bar legible at 60cm
  [https://easyteleprompter.app/blogs/teleprompter-font-size-guide/]);
  line-level take pinning/comping without retiming, beat trim/loop
  points, intro/voice-entry markers; freestyle prompt deck (offline,
  original prompts); knowledge engine v1 for music (scales/progressions
  by genre/era, form templates AABA→build/drop, Why inspector).
- **UI/UX:** rhyme legend sheet, scheme chip, heatmap gutter, slant
  slider, genre picker with plain-language descriptions; animations
  per §2.6.
- **Architecture:** C++ rhyme/prosody analyzer v2 (families, chains,
  density, meter), Python reference parity, contract v5 (scene
  blocks, marks, genre pack id, overrides persisted in document).
  CMUdict/WordNet Tier B with attribution; slang lexicon grows as
  original authored data; no proprietary dictionaries, no scraping.
- **Acceptance:** known-case rhyme suite (perfect/slant/multi/internal/
  overlapping/dead-ending) green in C++/Python/TS; grayscale scheme
  reconstruction test passes; contrast ratios verified numerically
  both themes; typing-freeze test (no recolor <700ms after keystroke);
  Booth BPM drift ≤1 frame over 16 bars at 90 BPM (host test);
  Jane writes a scene-song with two voices and exports a take sheet.
- **Does not do:** AI lyric generation/autocomplete, public feed,
  DAW features (pitch/tuning/mixing stay out).
- **Risks:** syllable-boundary confidence for slant underlining
  (fallback whole-syllable), family churn (stability rule), dense
  verses (guardrail). Biggest milestone — split M11a color/Word Lab,
  M11b scene/genre/performance if needed.

### M12 — Story engine: novel + screenplay depth (1–2 sessions)
**Goal/identity:** structure as strong as Scrivener/Arc, calm as
Ulysses, on a phone, local.
- **Novel:** hierarchical part/chapter/scene tree rendered four ways
  (binder list, card board, outline table with POV/status/word-count
  columns, continuous draft — Scrivener/Longform pattern
  [https://scrivener.software/blog/scrivener-features]); plot grid
  (plotlines × scenes, Dabble pattern); timeline/story map; codex
  (opt-in element types — characters/places default, maps/magic/
  languages optional, Campfire tamed
  [https://deckle.studio/wiki/workflow/software/campfire-price/]);
  in-draft entity highlighting with tap-to-open cards (LivingWriter/
  Arc pattern); series bible shared across projects (Plottr pattern);
  goals with deadline pace ("412 words/day to finish by…", Ulysses
  pattern); research drawer (notes/images, material ≠ manuscript);
  genre packs (§3.4) incl. mystery clue tracker, romance beats,
  POV/tense consistency checks; compile presets (3–4 opinionated,
  not a Compile clone) with include-in-compile toggles.
- **Screenplay:** Fountain canonical + golden-vector parser suite;
  FDX import/export (observed-structure implementation, round-trip
  tested, no compatibility overclaim); paginated preview with dual
  dialogue + (MORE)/(CONT'D) in PDF; beat board linked to scenes +
  beat inbox + storyline/character/location tagging + thread filter
  (Arc pattern [https://help.arcstudiopro.com/guides/the-plot-board-outlining]);
  dialogue tuner (one character's lines consecutively) +
  speaking-share stats (Fade In/Highland patterns); shelf for cut
  material (Highland pattern, universal); revision passes as named
  color-tagged snapshots with change list; genre packs (§3.2) incl.
  TV act breaks, stage play elements, horror tension lane, comedy
  setup/payoff tags. Beat (GPLv3) is study-only, zero code
  [https://github.com/lmparppei/Beat].
- **Universal:** shelf + snapshots everywhere, entity system shared
  with song characters (§1.3 symbolism notes land here).
- **Acceptance:** restructure in any view restructures everywhere
  (test); FDX round-trip on fixture set; screenplay PDF page count
  matches pagination preview ±0 on fixtures; entity highlight never
  fires in private docs without unlock; Jane outlines a novel chapter
  and a script act on the phone.
- **Does not do:** real-time co-writing (conflicts local-first),
  production sides/locked pages, template text copied from anyone.
- **Risks:** tree model migration (flat→hierarchical) must be
  additive/lossless; FDX edge cases; panel sprawl returns — tool
  dock discipline from M10 is the guardrail.

### M13 — Poem, journal, general become real + knowledge engine (1 session)
**Goal/identity:** no thin workspaces; the craft-knowledge layer
across everything.
- **Poem:** stanza editor (line breaks sacred), live syllable/stress,
  scheme gutter letters, form templates as soft guides (§3.3:
  sonnet/haiku/villanelle/sestina/ghazal/spoken word…), scansion
  layer with manual override, read-aloud, performance mode shared
  with rap. Empty Android niche; near-zero marginal cost from M11.
- **Journal:** date-first entry stream, multiple journals, tags,
  on-this-day, calendar heatmap, prompts/templates by journal genre
  (§3.5), mood/energy taps, photo/audio attachments (encrypted when
  private), full-text search, encrypted export, streak rules per
  genre. Day One feature bar, Diarium own-cloud/pay-once ethos
  [https://journalidea.com/best-journaling-app/]; no AI reading
  private entries, location opt-in/strippable.
- **General:** templates (essay/letter/speech/sermon/comic script/
  podcast/video script/game dialogue), checklists/lists from M10
  model, research notes with links.
- **Knowledge engine v2 (§4):** English practice — grammar/style lens
  (Harper Apache-2.0 evaluated for on-device spell/grammar
  [https://github.com/automattic/harper]; LanguageTool LGPL = optional
  user-server connector only), rhetoric figure detection/highlights,
  prosody/form library, manuscript reports (pacing, echoes, dialogue
  %, readability trend — ProWritingAid pattern, local, explain-don't-
  rewrite), Why inspector everywhere. Music theory depth: counterpoint/
  voice-leading checks for chord notes, groove pattern library.
- **Acceptance:** sonnet + haiku + villanelle guides detect deviations
  on fixtures without false-flagging free verse; journal private
  entry with photo survives backup/restore encrypted; style lens
  rules individually toggleable with ignore/add-to-dictionary;
  reports explain every flag; no private text leaves device (network
  audit test).
- **Does not do:** AI summaries/chat over journals, grammar
  auto-rewrite, cloud analysis.
- **Risks:** Harper WASM/native size+perf on mid-range Android
  (measure; fallback original rule subset); scansion fallibility
  (override + honest labels).

### M14 — Tools, plugins, identity finish (1 session)
**Goal/identity:** composable tools, recognizable product, accessible
to every writer.
- **First-party tool modules** (Obsidian/VS Code lesson): counts,
  sprints, typewriter scroll, lint rules, rhyme/stress/heatmap,
  teleprompter — toggleable per workspace/genre, each with settings;
  command sheet; tool dock finalized. **Sandboxed plugin API**
  design + v1 only if quality allows: declarative tools (analysis
  views, exporters, prompt decks, genre packs as data), no arbitrary
  code execution, per-plugin permission/license disclosure — the
  anti-Obsidian-unsandboxed stance. Genre packs become shareable data
  files (Jane's own packs exportable).
- **Identity finish:** rhyme ribbon in library, verso-slash motif
  pass, microcopy pass, export identity (gutter letters + footer),
  onboarding per workspace/genre, help rewritten from real workflows.
- **Accessibility finish:** TalkBack full pass (letters not colors),
  font-scale 200% layouts, foldable/tablet split views (draft +
  research/Word Lab side by side), landscape performance mode,
  high-contrast theme audit, reduced-motion audit.
- **Reader/Pure Focus evolution:** Reader typography presets per
  genre, Focus session plans (sprint + goal + arc), presentation
  mode polish.
- **Acceptance:** grayscale + TalkBack scheme reconstruction; 200%
  font scale no clipped controls at 9 viewports; plugin sandbox
  escape tests; Jane identifies VersoPad from a screenshot with the
  name covered (the identity test).
- **Does not do:** third-party plugin marketplace, accounts, themes
  store.
- **Risks:** plugin API scope creep — declarative-only is the fence.

### M15 — Release + ecosystem (1 session + Jane gates)
**Goal/identity:** a product other writers can buy, without betraying
local-first.
- **Release:** signed build with Jane's keystore (secure entry),
  R8 device smoke, Play listing (or direct APK/itch/Payhip per Jane),
  privacy policy URL, price decision (one-time positioning vs
  subscription rivals — Fade In/Diarium evidence), name/trademark
  check (Versepad proximity), repo-private confirmation.
- **Cloud live:** Drive/Dropbox registration session with Jane →
  adapters flip live via config; WebDAV/PocketBase setup guide;
  Firebase stays skipped unless Jane chooses Blaze.
- **Ecosystem:** feedback bundles (share encrypted bundle + comments
  file, no accounts), desktop companion evaluation (Tauri/WebView
  reuse study — plan only unless Jane approves), importers for
  Scrivener/Obsidian folders (plain-text first), backup/restore
  migration guide.
- **Acceptance:** signed APK installs over debug with data intact
  (or documented migration), store listing assets original, privacy
  claims match network audit, Jane publishes or explicitly defers.
- **Does not do:** subscriptions, ads, AI credits, song/document caps
  — the traps every competitor uses and VersoPad differentiates
  against.
- **Risks:** Play policy (permissions: mic/internet justification),
  keystore loss (backup guidance), support burden.

---

## 7. Cross-cutting (every milestone)
All-Android responsive at 9 viewports; animations transform/opacity
only, never while typing, reduced-motion honored; Reader/Pure Focus
evolve with each workspace; cloud/privacy unchanged (optional,
ciphertext-only, private excluded from search/stats/compile unless
unlocked); quality gate (tests actually run, honest partial slices);
checkpoints with Jane-approved pushes; $0, no external assets, no
size limit; every finding applied across all milestones/docTypes via
shared components; deep UI/UX physical/mental/motion budgets (§5.5) held;
docs (STATE/CHANGELOG/LICENSES/CONTEXT) updated per
checkpoint; competitor patterns studied, never copied — code, assets,
templates, dictionaries, branding all original or Tier B licensed.

## 8. If time is cut — priority order
1. M10 device truth + data safety (non-negotiable).
2. M11a rhyme color-coding + Word Lab depth (Jane's headline ask).
3. M11b scene/voice/letter + genre packs for music + Booth.
4. M13 poem forms + journal stream (cheapest specialist wins).
5. M12 novel tree/grid + screenplay FDX/pagination.
6. M13 knowledge engine style lens/reports.
7. M14 tools/identity/accessibility finish.
8. M15 release (whenever Jane's gates are ready; can jump the queue).

## 9. Decisions Jane must make
1. Approve/reorder M10–M15 and session sizing.
2. Embedded open-licensed font for Unicode PDF (exception to
   system-fonts-only) — yes/no, which look.
3. Document-model depth: lists/checklists/links now, images/footnotes
   later — or plain-by-design as a marketed stance.
4. Plugin API in M14 (declarative v1) or defer entirely.
5. Price + distribution (one-time? Play vs direct?) and privacy URL.
6. Cloud registration session timing; Firebase Blaze yes/no (default no).
7. Release keystore via secure entry when ready.
8. Repo private confirmation; Versepad name-proximity check before launch.

## 10. Summary table
| Milestone | Goal | Headline deliverables | Size |
|---|---|---|---|
| M10 | Device truth + data safety | Jane's test fixes, SQLite unification, DOCX import, Unicode PDF, genre architecture, design lock | 1 session |
| M11 | Rhyme/sound/scene flagship | Color-coding overhaul, Word Lab depth, scene/voice/letter, all music genres, Booth, knowledge v1 | 1–2 sessions |
| M12 | Story engine | Novel tree/grid/codex, screenplay FDX/pagination/beat board, shelf, genre packs | 1–2 sessions |
| M13 | Poem/journal/general + knowledge | Forms/scansion, journal stream/media, templates, style lens + reports, rhetoric/prosody | 1 session |
| M14 | Tools/plugins/identity | Toggleable tools, declarative plugin API, rhyme ribbon, accessibility finish | 1 session |
| M15 | Release + ecosystem | Signed release, listing/price, cloud live, feedback bundles, importers | 1 session + Jane gates |

*Plan only. Jane approves before building.*
