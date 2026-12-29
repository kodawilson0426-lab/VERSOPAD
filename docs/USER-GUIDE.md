# VersoPad User Guide

*For VersoPad 4.5.0 (overnight wave 33, final build, 2026-12-29). Debug-signed test build — see the honesty note below.*

VersoPad is a writing studio that lives on your Android phone. You can
write songs and rap, poems, novels, screenplays, journal entries, and
anything else that fits in sections. Everything you write is saved on
the phone itself. There is no VersoPad account, no VersoPad server,
and nothing is sent anywhere unless you choose to export a file or
turn on backup sync to a place you control.

This guide walks through every workspace and every tool, in plain
words. Where a tool has a real limit, the guide says so. VersoPad's
tools describe your writing; they do not grade it, and they never
rewrite your words for you.

**About this guide's honesty.** VersoPad is still a test build
(debug-signed, not a store release). The app has been checked
thoroughly off-device, and some parts — microphone recording, the
share sheet, the file picker, syncing to a real server, how panels
fit your exact screen — can only be fully proven on a real phone.
If something in this guide does not match what you see, trust the
phone and treat the difference as a bug worth reporting.

## Contents

1. The big picture
2. The Library: where everything lives
3. The six workspaces
4. The writing screen (the canvas)
5. The Tools sheet (tabs inside a piece)
6. Word Lab
7. Writing tools (the big hub, 19 tabs)
8. Reader Mode, Focus, and Pure Focus
9. Export, import, and compile
10. Private entries and passphrases
11. Backup and sync
12. Settings, themes, and accessibility
13. Help and the command palette
14. Honest limits, all in one place
15. Quick answers

## 1. The big picture

VersoPad has two main screens:

- **The Library** — your shelf. Every piece you have written, plus
  your journal view, your ideas inbox, and backup and sync.
- **The writing screen** — one piece, open for writing, with its
  sections, its tools, and its stats.

Every piece has a **type**: Song, Poem, Novel, Screenplay, Journal,
or General. The type decides which sections it starts with and which
specialist tools appear, but the core is shared. A song and a novel
both autosave the same way, both can take snapshots, both export to
the same file formats. If you pick the "wrong" type, nothing breaks;
you just get a different starting shape.

Every piece is built from **sections**. A song's sections are verses
and hooks. A novel's are chapters and scenes. A poem's are stanzas.
Sections can be added, renamed, reordered, and relabelled in every
workspace, and most tools read your piece section by section.

Your work **autosaves** to storage on the phone as you type. You do
not press a save button. If the app is closed or the phone restarts,
your words should be there when you come back.

## 2. The Library: where everything lives

The Library opens when you start VersoPad. At the top you will find
Help, Settings, **Search all pieces**, and **All commands** (the
command palette). Below that are four views:

- **Library** — all your pieces.
- **Journal** — your journal entries, with a calendar, streaks, daily
  prompts, and writing stats. Private entries' words are never
  counted in the stats.
- **Ideas** — the ideas inbox: stray lines and thoughts you captured
  before they had a home. An idea can be converted into a section of
  a piece when it finds one.
- **Backup and sync** — encrypted backup files and optional sync
  (see section 11).

### Finding pieces

- The search box searches titles and text. **Search all pieces**
  searches across everything, including by meaning, not just exact
  spelling.
- Search is **private-safe**: a locked private entry does not leak
  its words into search results.
- You can sort pieces and **pin** the ones you are actively working
  on so they stay at the top.

### Starting a piece

Under **New document**, pick a type — Song, Poem, Novel, Screenplay,
Journal, or General — and start writing. For a journal entry you can
choose to make it private right away, with a passphrase (see
section 10).

### Working with several pieces at once

Long-press or use select mode to pick multiple pieces, then use the
bulk bar to **tag**, **export**, or **delete** them together. Each
piece also has its own actions: **duplicate** it, **pin/unpin** it,
or **make one file** from it (compile — see section 9).

### Organizing

**Organize your pieces** is the binder view: folders and tags for
keeping a growing library tidy. Tags and folder live with the piece
and travel in backups.

## 3. The six workspaces

### Song (the flagship)

Built for rap and lyric writing. Sections are verses, hooks (also
chorus, bridge, intro, outro, adlibs, notes). Lines are numbered as
**bars**. As you write you get live rhyme and syllable counts,
rhyme-family colors (words that rhyme share a color), a flow view,
Word Lab, a metronome, a beat player pinned to the song, voice takes
pinned to sections, and a performance strip for rehearsing delivery.
A song can remember its BPM, key, and time signature in Details.

### Poem

Stanzas, with the same rhyme and flow tools as Song, tuned for the
page instead of the beat — including dictionary-wide internal rhyme
(rhymes inside lines, not only at line endings) and poem-form
comparison in the Writing tools hub.

### Novel

Chapters and scenes. The **Board** plans the shape of the book, the
**binder** organizes it, **People & places** keeps notes on
characters and locations, and word-count goals track progress.
Snapshots and branching (in History) let you try a different version
of a chapter without losing the first one. Presentation mode shows
the work cleanly for reading aloud or showing someone.

### Screenplay

Scenes and acts in screenplay format. **Fountain** files (the plain-
text screenplay format) come in and go out with round-trip fidelity,
and Final Draft (FDX) export is available. SmartType helps with the
repeating elements (character names, transitions). The Screenplay
tab shows scenes, characters, a beat board, and a formatted page
with a labelled page/runtime estimate — including eighths of a page,
MORE/CONT'D accounting, acts, and an unnumbered title page. It is an
estimate, and it says so; treat it as a guide, not a promise about
another program's pagination.

### Journal

Dated entries with a calendar, streaks, daily prompts, and writing
stats. Any entry can be made **private**: its body, voice takes, and
beats are encrypted on the phone with your passphrase (section 10).
Journal prompts and journaling methods live in the Writing tools
hub.

### General

Anything else — notes, letters, drafts, essays. Parts as sections,
the full editor, the structure rail, the full export set, and all
the creative systems. When in doubt, General is a fine home; you
lose only the specialist defaults.

## 4. The writing screen (the canvas)

Tap a piece in the Library to open it. The writing screen has:

- **Title** at the top; tap to rename.
- **Undo / Redo** — step back and forward through your edits.
- **Search and replace** — find words in this piece and replace
  them, one at a time or all at once.
- **Focus mode** — stage-light dimming: the section you are writing
  stays lit, the rest dims (section 8).
- **Command palette** — type what you want to do instead of hunting
  for the button (section 13).
- **Pure Focus** — just your words, chrome hidden (section 8).
- **Reader Mode** — read the piece back cleanly, teleprompter-style
  (section 8).
- **Writing tools** — the big hub with 19 tabs (section 7).
- **Tools** — the sheet of tabs for this piece (section 5).
- **Export or import** — files in and out (section 9).
- The **structure rail** — your sections as a spine down the side.
  Tap a section to jump to it. Add sections, move them up or down,
  rename them, or change a section's kind (verse to hook, chapter to
  scene, and so on).
- The **stats bar** — words, lines, and for songs and poems,
  syllable and rhyme information for where you are writing.

The editor keeps your cursor in view as you type and when the
keyboard opens or resizes, so the line you are writing does not
disappear under the keyboard.

**Rhyme colors.** In songs and poems, words that rhyme with each
other are colored as families, so you can see your rhyme scheme
while you write. Colors are a reading aid, not a judgment: a line
with no color is not wrong. You can turn rhyme coloring off in
Settings.

**Estimated pronunciations.** Rhyme and syllable counts come from a
large bundled pronunciation dictionary (CMUdict, about 135,000
words, plus a slang seed). A word the dictionary does not know is
sounded out by a fallback rule and labelled **estimated** — never
presented as dictionary fact. If it sounds a word wrong, teach it
your pronunciation in Word Lab and your version wins from then on.

## 5. The Tools sheet (tabs inside a piece)

The **Tools** button opens a sheet with tabs. Which tabs you see
depends on the piece type:

- **Flow** (songs and poems lead with this) — how your lines move:
  syllables per bar, stress patterns, where the breath falls.
- **Perform** (Song and Poem) — the performance strip: metronome
  with count-in, subdivisions, and swing; a beat player (import a
  beat file, loop it, change its speed, pin it to this song); and
  the voice recorder for takes pinned to sections. Line-follow keeps
  the current line in view while you perform.
- **Voice notes** (Novel, Screenplay, Journal, General) — record
  spoken notes attached to the piece. Same recorder, no beat tools.
- **Board** — plan the shape of the piece as cards: sections as
  movable blocks, so you can see and rearrange the whole structure
  at once.
- **People & places** — notes on characters and locations (entities):
  who they are, where they appear. Especially useful in novels and
  screenplays, available everywhere.
- **History** — snapshots and branching. Take a snapshot before a
  big rewrite; branch to try an alternate version; compare versions
  with a word-level diff that shows exactly what changed.
- **Ideas** — the ideas inbox from inside the piece; convert an
  idea into a new section here.
- **Clipboard** — saved clips of text you cut or copied, ready to
  paste back where they belong.
- **Screenplay** (Screenplay only) — scenes list, characters list,
  beat board, revisions, and the formatted page with its page/
  runtime estimate.
- **Details** — the piece's metadata: BPM, key, and time signature
  for songs; word goal; tags; folder. Details travel with the piece
  in exports and backups where the format allows.

Recording asks for microphone permission only when you first start
recording, never before. If permission is denied, the app says so
plainly and points you to the system Settings page; writing is
never blocked by a denied microphone.

## 6. Word Lab

Word Lab is the word-finding bench. Type a word, pick a mode:

- **Rhymes** — words that rhyme with yours, grouped by kind and
  closeness: perfect, multisyllabic, slant, assonance. A strictness
  slider controls how close a rhyme must be to count.
- **Same meaning** — synonyms, from the bundled thesaurus
  (Princeton WordNet, about 153,000 entries).
- **Opposite** — antonyms.
- **Related words** — connected in meaning, close but not exact
  swaps.
- **Same start sound** — alliteration: words starting with the same
  sound, for punchy lines.
- **Word pattern** — find words by shape: `*` means any letters,
  `?` means one letter, `_` means one whole word (for example
  `br*ken` or `_ of _`).
- **Saved words** — words you starred, kept for fast grabbing.

Tap a result to use it; star it to save it. **Teach a
pronunciation** lets you correct how a word sounds, and your
correction overrides the dictionary everywhere — rhyme colors,
counts, and search.

Honest limits: the thesaurus is a fixed bundled dataset. A word it
does not know returns **no results rather than guesses**. Slang and
names will sometimes be missing or estimated; that is what Saved
words and Teach a pronunciation are for.


## 7. Writing tools (the big hub, 19 tabs)

The **Writing tools** button opens the hub. It opens on the tab that
fits your piece type, and every tab explains itself in plain words
at the top. Most tabs only **read** your piece — nothing here is
saved into or written over your words unless the tab clearly offers
a button that does that (like copying headings).

1. **Dictionary** — look up words with plain definitions and how
   formal or casual each one feels (its register). Search common
   words and words from this piece, by spelling or by sound. Star a
   word to save it; copy a word, or a word with its definition.
   **Find a word by its meaning** works the other way round: type
   the meaning you have in mind and get words whose definitions
   mention it, each showing which words matched. It is keyword
   matching over the bundled starter lexicon (1,300 hand-written
   entries), not mind-reading — a meaning no definition
   mentions returns no results rather than guesses. **Word families**
   groups words built on a shared stem with their prefixes and
   suffixes, each reading labelled with its confidence; it is a
   spelling-based reading, not etymology, and candidate forms are
   called attested only against the word lists the app actually
   holds. Copy a family to use it elsewhere. **Word company**
   shows which words keep company — pairings from the built-in
   table, pairs this piece repeats, words that travel together —
   and lets you check one word or pairing; co-occurrence is
   described, never presented as meaning. **Idioms** matches
   familiar phrases from a hand-authored table plus idioms you add
   for the visit — absence means not in the table, literal readings
   stay flagged, and altered echoes are candidates only.
   **Synonym shades** shows how near-synonyms in hand-authored
   clusters differ, so you can aim at a shade, compare, or try a
   substitution. **Antonym axes** shows how opposites oppose and
   how strongly — axes, poles, midpoints, and traps from a
   hand-authored table, plus words you add for the visit.
   **Homophones** shows same-sound, different-spelling sets from a
   hand-authored table, plus set members you add for the visit;
   it can compare mates and read a swap, and absence from the
   table is stated, never guessed around. **Suffixes** reads word
   endings across this piece — their functions, layers, and
   stacking, with evidence words in lines, one word taken layer by
   layer, and candidate forms built from a stem you type.
   **Roots** reads the core a word is built on: roots across this
   piece, their kinds and position, root echo nearby, one word's
   core and chain, and two words beside each other. Both describe
   spelling structure; neither claims a word history it cannot
   show. **Compounds** reads words built from words — parts,
   heads, forms, and relations across this piece, one word read
   alone, two compared, and candidate joins from parts you type.
   It reads present-day spelling against a hand-authored catalog,
   not word history; lookalikes whose apparent parts are a
   spelling accident stay whole, and unresolved readings stay
   unresolved rather than guessed. **Blends** reads words
   spliced from words — sources, splice shape, and how much of
   each source survives across this piece, one word read alone,
   two compared, and candidate splices from sources you type.
   It reads present-day spelling against a hand-authored catalog,
   not word history; lookalikes stay whole and unresolved
   readings stay unresolved. **Prefixes** reads openings at the
   front of words — their functions and families across this
   piece, one word read alone, mates sharing an opening, and
   candidate forms built from a stem you type. It reads
   present-day spelling against a hand-authored catalog, not
   word history; lookalikes stay whole and openings with more
   than one sense stay open rather than guessed.
   **Abbreviations** reads shortened forms on the page —
   acronyms, initialisms, abbreviations, and clippings across
   this piece, one form read alone, and two texts compared.
   It reads them against hand-authored tables; an unlisted
   letter sequence stays unclassified, ambiguous forms stay
   open, and a catalog expansion is a candidate reading, not
   a swap. **Numbers** reads number wording on the page —
   kinds, representations, and registers across this piece,
   one form read alone, and two texts compared. It reads
   them against a hand-authored catalog; ambiguous forms
   stay open as candidates, and a value is claimed only
   where the construction settles it. **Colors** reads
   color wording on the page — kinds, families, and
   registers across this piece, one form read alone, and
   two texts compared. It reads them against a
   hand-authored catalog; ambiguous spellings stay open
   as candidates, and no swatch value is claimed for
   any word. **Time words** reads time wording on the
   page — units, dayparts, and calendar wording, with
   orientation, scale, and precision across this piece,
   one form read alone, and two texts compared. It reads
   them against hand-authored tables; ambiguous forms
   stay open as candidates with every reading open, a
   slash date keeps its order open, and no chronology
   is faulted. **Place words** reads place wording on
   the page — kinds, scales, and registers across this
   piece, one form read alone, and two texts compared.
   It reads them against a hand-authored catalog;
   ambiguous spellings and proper-name candidates stay
   open as candidates, and no place is claimed for a
   word the catalog cannot settle. **Body words** reads
   body wording on the page against a hand-authored
   catalog; ambiguous readings stay open, and it never
   makes a health reading.
2. **Word layers** — which historical layers of English your words
   came through (for example, plain everyday words versus Latin-
   rooted formal ones), with a lookup that shows the same idea in
   different layers so you can shift tone on purpose. Its **register
   profile** counts surface signals of formal versus conversational
   texture, with the evidence forms beside each count and the share
   of your words carrying any signal stated plainly — a few markers
   are never dressed up as the whole piece, ambiguous forms are
   excluded unless you opt them in, and there is no formality
   verdict. **Etymology** shows where this piece's words
   travelled from — the word-history mix with unknowns included
   in the share, never silently dropped.
3. **Genre packs** — pick one genre or mix a few, then read the
   conventions writers in them often use. Conventions are described,
   not enforced; breaking one knowingly is a style choice.
4. **Rehearsal** — memorize your own lines: read a cue, recall the
   part, then reveal and check yourself. Choose the cue style and
   part size; mark how each part went. Built for performing songs,
   poems, and speeches from memory.
5. **Rhyme scheme** — which line endings rhyme, letter by letter
   (ABAB and so on), shown stanza by stanza or continuously, in
   color and in words, with a choice of family-color palettes. A
   letter used once means that ending has no rhyming partner yet.
   This view is a spelling estimate and says so; the editor's
   phonetic rhyme colors are the settled source. **Sound
   patterns** reads alliteration, assonance, consonance,
   sibilance, and sound texture; words with a known pronunciation
   are read from it, the rest estimated from spelling, and the
   summary says how much rests on each.
6. **Flow & cadence** — syllables per bar and, at your BPM, the rate
   a listener hears. Includes starting tempos and a beat grid so you
   can see where syllables land against the beat. Rests and empty
   bars are shown, not hidden. **Rhythm pattern** reads hits and
   rests as written (where hits land, durations, repeats and
   groupings, transforms of the pattern view). **Song structure**
   reads the shape of your sections — kinds, returns, transitions,
   landmarks, lengths, and balance. **Hook reading** follows how
   your hook returns, from sections you labelled hook, chorus, or
   refrain (or blocks you paste), with notes, placement, and
   intensity only where you state them. **Energy arc** lays out
   energy marks you state, point by point and channel by channel.
   **Cadence depth** reads how phrases rise and land — breath
   groups, length contour, marked pauses, openings and closes —
   with tempo only at a rate you supply. **Flow phrasing** reads
   written breath marks, density, and switches in this piece or
   bars you type, with estimated syllables labelled. **Refrain**
   reads lines and blocks that keep coming back in this piece (or
   lines you type) — placement, spacing, and changing returns.
   **Delivery** reads direction as stated in the piece or in cues
   you type — volume and pace movement, contrast steps, emphasis
   and breath cues; it describes written direction and never
   claims to have heard a performance. **Groove** reads layers
   stated together in the piece or typed lines, with hits, swing,
   and offsets counted only where they are stated. **Tempo** reads
   speeds stated in the piece — their arc and steps, markings
   beside numbers, change words against the next number — and
   never invents a tempo you did not state. **Bridge** reads a
   section you labelled bridge in context: where it falls, its
   length beside the rest, wording new and shared, and what
   follows and returns. **Intro** reads only a section you
   labelled intro, opening, or introduction — in this piece or a
   sequence you type — its placement, entry, length, wording, and
   what follows; nothing is promoted to intro by position alone,
   and lengths, tempo, and harmony count only where stated.
   **Outro** reads only a section you labelled outro, ending,
   or finale — in this piece or a sequence you type — its
   placement and exit, length beside the rest, wording new and
   shared, harmony, and what follows; nothing is promoted to
   outro by position alone, and lengths and harmony count only
   where stated. **Chorus** reads only sections you labelled
   chorus — in this piece or a sequence you type — its returns,
   placement, and wording new and shared, with hook and refrain
   counted beside it, never folded in; lengths and harmony
   count only where stated. **Verses** reads only sections you
   labelled verse — in this piece or a sequence you type — its
   placement, spacing, and wording new and shared, with
   chorus-like kinds counted beside it, never folded in;
   lengths and harmony count only where stated.
   **Pre-choruses** reads only sections you labelled
   pre-chorus or build-up to chorus — in this piece or a
   sequence you type — its placement, build, and wording
   new and shared, with verse, chorus, and build counted
   beside it, never folded in; lengths and harmony count
   only where stated. **Post-choruses** reads only
   sections you labelled post-chorus — in this piece or
   a sequence you type — its placement and wording new
   and shared, with chorus, hook, and refrain counted
   beside it, never folded in; lengths and harmony count
   only where stated. **Drops** reads only sections you
   labelled drop — in this piece or a sequence you type —
   its placement, spacing, wording new and shared, and
   each return, with build, breakdown, chorus, and
   post-chorus counted beside it, never folded in;
   lengths, key, tempo, and intensity count only where
   stated, and a drop with no stated wording is never
   called instrumental. **Builds** reads only sections
   you labelled build, build-up, buildup, or riser — in
   this piece or a sequence you type — its placement,
   spacing, wording new and shared, and each return, with
   pre-chorus, lift, drop, and chorus counted beside it,
   never folded in; lengths, key, tempo, and intensity
   count only where stated. **Breakdowns** reads only
   sections you labelled breakdown — in this piece or a
   sequence you type; only labelled breakdowns count,
   and anything unstated stays unstated.
7. **Chords & harmony** — pick a key, see its scale notes and
   chords, spot chords you have written into the text, and try
   common progressions written out in that key. Copy a progression
   to use it elsewhere. **Chord voicings** builds the named
   constructions (root position, inversions, spread shapes) for a
   chord you type, note by note low to high, and can identify notes
   you type, listing every exact candidate. Order is construction
   order, never a recommendation, and a construction that is not
   available says why. **Melody contour** reads a melody you
   enter: intervals in order, turning points, repeated figures
   and phrases, rhythm where stated, and which scales the pitches
   fit inside; moving the melody moves the view, not your piece.
8. **Poem forms** — compare your lines with a traditional shape
   (sonnet, haiku, and others). It describes the difference; it
   never grades, and a poem that does not fit a form is not a failed
   poem.
9. **Knowledge lenses** — choose a tradition — music and language
   theory, forms and shapes, genre traditions, eras and schools —
   and read what it would notice in your lines, and why. Turn lenses
   on and off; search the lens list. A lens is a way of reading, not
   a verdict.
10. **Story structure** — view your story through different
    traditions of story shape, side by side. Assign each part of
    your piece to a beat in the tradition and see where your shape
    matches, stretches, or deliberately differs. Its **scene pacing**
    section measures each part against your own piece's median part
    — length, sentence cadence, dialogue share — with no composite
    pace score. You can tag a part's intended tempo for this visit;
    tags are cross-tabulated against the measurements without
    calling either side wrong, and they are not saved. **Themes**
    lets you tag parts with themes you declare and see how each
    runs through the piece and where themes share a part.
    **World rules** does the same for claims your world makes,
    including claims that disagree — you declare and tag; the app
    cross-tabulates, it does not decide your canon. **Character
    arcs** works the same way: declare an arc, tag its beats
    yourself, and read the shape your tags make. **Character
    depth** is declared and appearance-tagged by you for the visit
    — presence is never read from names in the text, and nothing
    is saved. **Conflicts** are oppositions you declare and
    beat-tag yourself; nothing is read from the text. **Settings**
    are places you declare and visit-tag for the visit, including
    the journey through them; again, nothing is read from the text
    and nothing is saved. **Foreshadowing** works the same declared
    way: promises you plant, mark-tagged by role and kind, with
    their tracks and payoffs cross-tabulated — nothing is detected
    from the text. **Subplots** are secondary lines you declare
    and beat-tag yourself beside the main plot, with their contact
    points and landings as you state them; again, nothing is read
    from the text and nothing is saved. **Story timeline** sets
    told order beside story days, from strands, eras, and entries
    you declare and place yourself, with excursions and gaps as
    stated. **Endings** works from closing designs you declare:
    ending candidates and closing beats you tag, read candidate
    by candidate, including mixes and candidates sharing parts.
    Neither decides how the story should land. **Reveals** are
    secrets you declare and place yourself — the truth, its cover,
    who already knows, and beats you tag for setup, disclosure,
    and aftermath, several side by side. Nothing is read from the
    text and nothing is saved. **Openings** are entry designs
    you declare and place yourself — opening candidates and
    beats you tag, read candidate by candidate, including mixes
    and candidates sharing parts. Nothing is read from the text
    and nothing is saved; it never decides how the story should
    begin. **Climaxes** are peaks you declare and beat-tag
    yourself — pressure, choice, cost, and release as you state
    them, read peak by peak including mixes and peaks sharing
    parts. Nothing is read from the text and nothing is saved;
    it never decides where your story should crest.
    **Backstory** is pasts you declare and place yourself —
    seeding, showing, withholding, and revealing, and who
    knows, as you state and beat-tag them. Nothing is read
    from the text and nothing is saved; revealed and withheld
    are your filing decisions, never verdicts. **Mysteries**
    are questions you declare and beat-tag yourself — the
    true answer as you file it, who knows, and beats for
    setup, investigation, and aftermath, several side by
    side. Nothing is read from the text and nothing is
    saved; it never decides what the answer should be.
    **Romances** are connections you declare and beat-tag
    yourself — who is involved, how it stands as you file
    it, and beats for meeting, strain, choice, and
    aftermath, several side by side. Nothing is read from
    the text and nothing is saved; no endpoint is treated
    as the one a connection travels toward. **Horrors**
    are dread and threats you declare and beat-tag
    yourself — signs, rules, refuges, and costs, and who
    knows, doubts, protects, and learns, several side by
    side. Nothing is read from the text and nothing is
    saved; whether a threat is real, imagined, or
    explained away stays as you file it, and leaving it
    unresolved is a complete design. **Comedy** is
    threads you declare and beat-tag yourself — setups,
    turns, and payoffs as you file them, several side by
    side. Nothing is read from the text and nothing is
    saved; no funniness is judged, and a thread left
    without a payoff is a complete design. **Quests**
    are quests you declare yourself; nothing is read
    from the text and nothing is saved.
11. **Scene & voice** — detects scene changes, speakers, letters,
    and performance marks from headings, speaker cues, quotes,
    salutations, and pronouns. Detection can misread — a shouted
    short line can look like a speaker cue — and nothing here is
    saved into your piece. Its **voice fingerprint** section reads
    only dialogue it could attribute to a named speaker and compares
    each character with their own earlier lines (sentence length,
    word choices, habits); unattributed quoted lines are counted
    and set aside, never guessed into a character. You can copy a
    character's fingerprint. Its **dialogue depth** section reports
    surface markers that can carry subtext — deflections, hedges,
    trailing off, stated feeling beside them — and the balance of
    dialogue to action. It never infers what a line really means,
    and unattributed quoted lines are never guessed into a speaker.
    **Voice depth** reads the speaking voice of the whole piece —
    distribution, diction, sentence shape, stance, address — with
    labels taken only from "Name:" line starts you wrote;
    unlabelled lines stay unlabelled. **Tone depth** reads known
    tone words, cues, and targets, and sets a tone you declare
    beside the reading rather than grading against it.
12. **Tension & motifs** — tag each part's tension yourself (the app
    does not guess your intent) and track motifs: words and images
    that keep coming back. Suggested motifs come from repetition in
    your text; you choose what to track and can stop tracking any
    time. **Motif depth** goes further in the same tab: returning
    word families and phrases found in this piece (or lines you
    type), their development, placement, and meetings, set beside
    motifs you declare for the visit. Found returns are candidates
    with their evidence shown, not meanings assigned for you.
13. **Rhetoric figures** — finds repeated openings, parallel lines,
    and other classic shapes in your text, explains how each figure
    is spotted, and says where detection runs out. Capitalized
    headings and acronyms are set aside so they do not fake a
    pattern. Its **metaphor & imagery** section reports image fields,
    tenor–vehicle frames ("X is a Y" shapes), and sensory channels
    as candidates from authored starting lexicons; literal uses
    count toward the image system, and whether a candidate is truly
    figurative stays your call. **Imagery** shows where the
    pictures gather: density and spread, concrete/abstract
    balance, particular detail, returning images, and motion,
    stillness, and senses. **Symbols** gathers charged things and
    their company — candidates and families with framing cues,
    set beside meanings you declare for the visit, their
    development through the piece, and meetings and oppositions;
    a candidate is not a meaning until you claim it. **Allusions**
    does the same for borrowed stories behind a line: candidates,
    possible mentions, and domains beside borrowings you declare,
    never presented as proven references. **Paradoxes** matches a
    starting catalog of contrary pairs against your lines, plus
    pairs and tensions you declare: both poles standing on the
    page is a surface reading, since a shared word can carry
    another sense, and only a paradox you declare says what the
    tension belongs to. **Irony** matches a starting catalog
    against your lines, plus signals and gaps you declare:
    every moment is a candidate with its plain reading beside
    it, since the same words can be meant straight, and only a
    gap you declare says what was said versus meant.
    **Hyperbole** matches a starting catalog of stretches and
    shrinks against your lines, plus signals and instances you
    declare: every instance is a candidate with its plain
    reading beside it, stated numbers are named by value and
    band only, and only a stretch you declare says what it
    stretches or shrinks. **Euphemisms** matches a starting
    catalog of softer, plainer, and harder names against your
    lines, plus signals and instances you declare: every
    instance is a candidate with its other account beside it,
    and directness bands name wording form only and are never
    averaged. **Personification** matches a starting catalog
    of human qualities lent to things against your lines,
    plus lendings you declare: every instance is a candidate
    with its plain account beside it, since the same words
    can be meant literally, and only a lending you declare
    says what was lent to what. **Similes** matches a
    starting catalog of likeness markers against your
    lines, plus signals and comparisons you declare:
    every instance is a candidate with its plain reading
    beside it, literal like/as uses are fenced and named,
    and only a comparison you declare says what is set
    beside what. **Apostrophes** matches a starting
    catalog of address wording against your lines, plus
    signals and addresses you declare — addressees,
    questions, and framing: every instance is a candidate
    with its plain reading beside it, expecting no answer
    is a reading whose reasons are named, and no voice or
    section label is guessed. **Anaphora** reads
    exact-word repetition arrangements in your lines —
    runs and their anchors, with each plain
    counter-reading beside it. A repeated opening is a
    candidate arrangement, never proof of intent, and
    nothing is rewritten or graded. **Chiasmus** reads
    mirrored, reversed-order arrangements in your lines
    as candidates, never proof of intent, and nothing
    is rewritten or graded.
14. **Continuity checks** — checks that voice, tense, names, and
    leftovers stay consistent across the piece: names tracked across
    parts, tense shifts flagged to look at. A name used only at
    sentence starts may be missed, and the tab says so. Its
    **snapshot diff** section compares an earlier version you paste
    in (from a snapshot, a backup, anywhere) with the current text,
    hunk by hunk, including a restore-direction preview. Comparing
    changes nothing: this tab cannot list or restore your saved
    snapshots — those live in Tools → History. **Point of view &
    tense** reads pronouns by kind and role, tense in narration
    versus dialogue, most-used head verbs, interiority and
    distance, free-indirect and direct-address candidates, and
    temporal framing — candidates, labelled as candidates.
15. **Depth** — deeper readings matched to your workspace, with a
    filter to show one reading or all: rap rhyme chains and hooks,
    poem meter and imagery (with stress patterns per line),
    **prosody** (stress read only from real pronunciations — the
    slang seed first, the bundled dictionary after you tap to load
    it, with coverage stated; stress is never guessed from spelling,
    and pauses are punctuated pauses only), screenplay shape (scene
    headings, dialogue share, acts, page estimate, headings missing
    a prefix or time of day listed to check, not judged), a
    screenplay **coverage sheet** (measured figures, labelled
    excerpts, and your own Fountain synopses where they exist — the
    descriptive half of coverage, with no verdict, grade, or
    recommendation), and a novel summary. If there is not enough
    text to read, Depth says so instead of inventing a reading. Depth
    also holds the screenplay **production breakdown** (locations
    and cast, scene-by-scene sheet, cast pairs) and **screenplay
    format** (elements and their columns, sequence and speeches,
    casing and written forms, markup/source shape, estimated
    pages) — measured from the page, never a verdict on it.
    Screenplays also get **revision colors** (a tag layer you
    apply to scenes or element ranges for the visit — tagging
    changes no document), **screenplay subtext** (surface signals
    mapped by kind, speaker, and scene, hanging questions and
    counterpoints — signals only, never what a line really
    means), and **screenplay beats** (declared outline beats kept
    apart from detected surface markers, with landmark windows as
    references, never targets), **screenplay ensemble** (the cast
    as a company: presence scene by scene, who meets whom, company
    shape, and mentioned-not-present kept apart from present), and
    **screenplay action** (the action blocks between dialogue:
    staging words, capitals, and repeats, measured from the page).
    Ensemble and action are screenplay-only and describe; neither
    grades the script. Screenplays also get **locations** (places
    as the scene headings name them — place by place, kinds and
    specificity, sensory words, similar names to check, thirds of
    the script) and **opening** (how the script begins: title
    page, prelude, first scenes and first speech, order of firsts,
    introductions inside the opening). Both measure the page as
    written; neither judges whether the opening works.
    Screenplays also get **transitions** (how scenes are joined —
    stated transition elements beside plain scene joints, their
    forms and spread, transition wording mentioned inside action
    kept apart from real transition elements; page counts are
    estimates, and on a non-screenplay it says so instead of
    inventing transitions). Screenplays also get **montages**
    (compressed sequences you declare, shot by shot — their
    kinds, tags, and spread, with montage wording mentioned
    inside action kept apart from declared sequences; on a
    non-screenplay it says so instead of inventing montages).
    Screenplays also get **camera** (camera wording in action,
    transition, and centred elements — moves, shots, framing,
    and scene coverage; dialogue is never scanned for it, and
    on a non-screenplay it says so instead of inventing camera
    work). Screenplays also get **sound** (sound wording in
    action and centred elements — effects, music, silence, cue
    wording, and scene coverage; dialogue and transitions are
    never scanned for it, and on a non-screenplay it says so
    instead of inventing sound cues). Screenplays also get
    **lighting** (lighting wording in action and centred
    elements — sources, quality, and scene coverage; dialogue
    and transitions are never scanned for it, and on a
    non-screenplay it says so instead of inventing lighting).
    Screenplays also get **costume** (costume wording in
    action and centred elements — garments, materials,
    colours, body places, and scene coverage; dialogue
    and transitions are never scanned for it, and on a
    non-screenplay it says so instead of inventing costume).
    Screenplays also get **props** (prop wording in action
    and centred elements — objects, materials, colours,
    places, and scene coverage; dialogue, character cues,
    and transitions are never scanned for it, and on a
    non-screenplay it says so instead of inventing props).
    Screenplays also get **vehicles** (vehicle wording in
    action and centred elements — kinds, colours, powers,
    places, and scene coverage; dialogue and sluglines
    are never scanned for it, and on a non-screenplay it
    says so instead of inventing vehicles). Screenplays
    also get **animals** (animal wording in action and
    centred elements only — dialogue and sluglines are
    never scanned for it, page counts are estimates,
    and on a non-screenplay it says so instead of
    inventing animals).
16. **Journal prompts** — pick a journaling method and a prompt to
    write from today. Some methods are headings rather than prompts;
    copy the headings into a new entry and write under each one.
    **Mode prompts** rotate by date for the mode you pick, with
    search and "another prompt"; there is no streak, backlog, or
    score, and skipping a day is fine. Its **mood arc** section
    arranges only mood and energy marks you type into the sheet
    yourself — it reads no journal entries, infers no feeling, and
    the marks are not saved. **Reflection patterns** and **gratitude
    patterns** count only what you marked or paste in for the
    visit — shapes, recurring questions, subjects you named,
    months — and **letters** does the same for letter patterns in
    entries you mark or paste. **Memory patterns**, **dream
    patterns**, and **goal patterns** count only entries you mark
    — this piece by an explicit toggle, pasted entries by their
    marks — in your own words for anchors, motifs, named goals,
    statuses, and horizons. None of them reads private entries,
    interprets a dream, scores a goal, or infers how you feel,
    and the marks are not saved. **Timeline patterns** counts only
    entries you mark (plus this piece by an explicit toggle):
    anchors, eras, chapters, milestones, and anniversaries exactly
    as you named them, spread over days, months, and years, with
    quiet days subtracting nothing. **Ritual patterns** counts
    marked entries the same visit-only way — ritual names, phases,
    and anchors as you state them. **Season patterns** places
    marked entries in the calendar year — season by season and
    across years, with declared marks, boundaries, and quiet
    stretches. **Energy marks** arranges only the words and
    numbers you type in for the visit over days and clock; it
    reads no entries and infers no feeling. **Place marks**
    counts only places you state — this piece by an explicit
    toggle, past marks you add by hand — named places, kinds,
    movement, and returns as you declare them; it reads no entry
    text, uses no location, and infers nothing. **People
    marks** counts only people you state — this piece by an
    explicit toggle, past marks you add by hand — relations,
    contexts, contact, and presence as you declare them, with
    labels never merged; it reads no entry text for names and
    infers nothing. **Weather marks** counts only weather you
    state — this piece by an explicit toggle, past marks you
    add by hand — skies and stated temperatures kept in the
    unit you stated them in; it reads no entry text for
    weather, uses no location, and infers nothing. **Sleep
    marks** counts only sleep you state — this piece by an
    explicit toggle, past marks you add by hand — declared
    duration, bedtime, wake, descriptors, and dreamt as you
    mark them; it reads no entry text for sleep, never works
    a duration out from clock times, and infers nothing.
    **Food marks** counts only food you state — this piece by
    an explicit toggle, past marks you add by hand — named
    foods, kinds, and occasions as you declare them; it reads
    no entry text for food, infers no occasion, and infers
    nothing. **Movement marks** counts only movement you
    state — this piece by an explicit toggle, past marks
    you add by hand — named movement, kinds, and places
    as you declare them, with the three namespaces kept
    apart; it reads no entry text for movement and infers
    nothing. **Work marks** counts only work you state —
    this piece by an explicit toggle, past marks you add
    by hand — kinds, descriptors, markers, and projects,
    with durations and clock times exactly as stated; it
    reads no entry text for work, never works a length
    out from stated start and end times, and grades no
    productivity. **Social marks** counts only company
    you state — this piece by an explicit toggle, past
    marks you add by hand — who was there and in what
    form, as you declare them, with solo counted like
    any other form; it reads no entry text for company
    and infers nothing. **Home marks** counts only home
    as you declare it; entry text is never scanned,
    private entries count by existence only and are
    never read, and it never records an address. None
    of these reads private entries or
    infers anything from wording, and the marks are not saved.
17. **Goals & sessions** — choose something to count — sessions,
    minutes, scenes, bars, or words — and watch writing days add
    up. Days only ever add; resting breaks nothing. Goals can be
    paused, resumed, or retired, and a park note lets you leave
    yourself a message for next time. **Reading time and session
    shape** states its reading pace and describes the sessions
    already counted here; **cumulative habit days** lays those
    sessions out as a line that only rises, with milestones reached
    and quiet stretches subtracting nothing. Private sessions are
    excluded from both and counted as excluded, and no journal
    entry text is read. **Focus sessions** logs sittings you
    record for the visit, by length band, beside the goals above.
18. **Themes** — pick the app's colors from the theme catalog,
    preview each theme's swatches, and preview how each writing-
    surface behavior would feel before you commit.
19. **Keyboard shortcuts** — every shortcut in plain words: what it
    does, the keys, and where it works. Search by word ("undo",
    "heading", "palette") and switch the platform view if you use an
    external keyboard.

## 8. Reader Mode, Focus, and Pure Focus

- **Reader Mode** — your piece as a clean reading surface, section
  by section, teleprompter-style. Made for reading aloud, rehearsing
  delivery, or just seeing the work without the editing chrome.
  There is no typing surface in Reader Mode, so you cannot
  accidentally edit while performing.
- **Focus mode (stage light)** — the section you are writing stays
  fully lit and the others dim, so your eye stays where your pen
  is. Controls auto-hide only in this mode, after a short pause,
  and come back when you reach for them.
- **Pure Focus** — the quietest surface: your words, typewriter-style
  cursor tracking that keeps the current line centered, and an
  obvious exit. Pure Focus never forces itself open and never traps
  you; leaving it returns you to the normal canvas with controls
  visible.

## 9. Export, import, and compile

From **Export or import** in a piece, or bulk export in the Library:

- **Plain text (TXT)**, **Markdown**, **Word document (DOCX)**,
  **PDF**, **EPUB ebook**, **JSON backup**, and for screenplays
  **Fountain** and **Final Draft (FDX)**.
- Files leave through the Android share sheet, so you choose where
  they go: email, Drive, a notes app, anywhere.
- **Compile** makes one finished file from a piece (or several, in
  an order you set with Up/Down): a novel manuscript, a songbook, a
  poetry collection, or a screenplay in Courier PDF, with a title
  page and contents, and a preview before you share. (2.3.0 built a
  plain-language "What are you making?" picker model — Manuscript /
  Songbook / Screenplay / Poetry collection — but it is not wired
  into the compile sheet yet, so do not hunt for it; the existing
  compile flow is the current surface.) Private documents are refused or skipped
  in library compile — they never slip into a shared file by
  accident. An unlocked private piece can be compiled from its own
  screen, by you, on purpose.
- **Import** (TXT, Markdown, Fountain, JSON) uses the system file
  picker and **always creates new documents**. Import never
  overwrites an existing piece.

Honest limit: **PDF export is WinAnsi-only** — plain Latin text
renders fine, but characters outside that set (CJK, emoji, right-to-
left scripts) become "?" because no font is embedded yet. DOCX,
EPUB, TXT, Markdown, and JSON are full Unicode; use those for
anything the PDF would mangle.

## 10. Private entries and passphrases

Making a journal entry (or another piece) **private** encrypts it on
the phone: the body, its voice takes, and its beats are locked with
a key made from your passphrase (AES-GCM-256 with PBKDF2-SHA256,
210,000 iterations, for those who check such things). The stored
title is just "Private entry". Unlocking happens in memory only,
with auto-lock; while locked, the piece cannot be read, recorded
into, or played back, and search does not see inside it. A wrong
passphrase is a clean error — there is never a plaintext fallback.

You can change the passphrase, and you can remove privacy entirely
with an armed-confirm step, so it cannot happen by a stray tap.

**The hard truth, plainly:** your passphrase is never stored and
never sent anywhere, which means **if you forget it, nobody can
recover the entry — not you, not VersoPad, not anyone.** There is no
reset and no back door. Choose a passphrase you will remember, and
consider keeping it somewhere safe outside the phone.

## 11. Backup and sync

VersoPad is local-first. Nothing leaves the phone unless you export
a file or set up sync yourself and trigger it. There is no VersoPad
account and no VersoPad server.

**Encrypted backup file (works today, no setup).** In Library →
Backup and sync, export a passphrase-protected `.versopad-backup`
file containing your whole library, and keep it wherever you like.
To restore, import the file and review what will happen first:
which pieces are new, changed, in conflict, or unchanged.
Documents that exist only on the phone are never deleted by an
import. If both sides changed, you choose per piece — **Keep mine**
or **Use backup copy** — including pronunciation fixes that differ.
Sync never silently overwrites either side; conflicts are keep-both
until you decide.

**Sync to a place you control.** WebDAV (Nextcloud, ownCloud, or
any WebDAV host you run or rent) and PocketBase (self-hosted) are
wired: test the connection, upload and download the encrypted
bundle, resolve conflicts the same keep-both way. Credentials are
stored in the Android Keystore-backed secure store. Only ciphertext
travels — the server sees an encrypted bundle, its size, timing, and
its creation date, never your words. Plain HTTP is refused except
to localhost; use HTTPS.

**Setup needed — read this before expecting it to work.** Google
Drive, Dropbox, and Firebase show **"Setup needed"** and will not
fake-connect. The sign-in code is wired, but those providers need
registration and real-account testing first, so the buttons honestly
say they are not ready. Firebase additionally requires Google's
pay-as-you-go Blaze plan with billing linked; it is **not** a free
path, and under VersoPad's $0 rule the default is to skip it.

**Moving to a new phone.** Android Auto Backup and device-to-device
transfer are deliberately disabled for VersoPad data, so nothing
restores automatically. The encrypted backup file (or your sync) is
the migration path, and sync credentials must be re-entered on the
new phone. Export a backup before wiping or replacing a phone —
deleting the app deletes its local data.

A backup is only as strong as its passphrase. Use a long one you
will remember; the same no-recovery rule as private entries applies.

## 12. Settings, themes, and accessibility

Settings holds only controls that really do something:

- **Color theme** — follow your device, or pick graphite, paper,
  high contrast, and more from the catalog (also previewable in
  Writing tools → Themes).
- **Writing text size** and **line spacing**, with a live preview of
  your writing page.
- **Dim other sections** — the stage-light focus behavior.
- **Color rhyming words** — turn rhyme-family colors on or off.
- **Use less movement** — reduces animation.
- **Accessibility** — text size everywhere, contrast, and reading
  comfort options, with a plain summary of your choices; tap
  targets are at least 48dp with plain text labels across the main
  surfaces — including the Board, Screenplay, Performance, and
  Word Lab surfaces, brought up to the same standard in 2.4.0 —
  and body text follows a readability standard (size, line height,
  and contrast) in every theme.
- **Plugins** — declarative packs VersoPad reads as information.
  A plugin can add data like prompts or conventions; it **cannot run
  code**, reach your documents, or phone home. Each plugin shows
  what it can do and what it can never do, and a blocked
  (quarantined) plugin is labelled as blocked rather than silently
  used.

Layout adapts to all Android sizes — phones, foldables, tablets,
landscape side sheets — not one reference device.

## 13. Help and the command palette

**Help** (Library, top) reopens the welcome guide any time: what you
can write, the Tools hub, rhyme colors, lenses and genres, the
dictionary, your privacy, backups, and making it yours. It remembers
where you left off in the same session and never resets anything.

The **command palette** (All commands in the Library, or the palette
button in a piece) is for when you know what you want but not where
it lives: type a few letters — "export", "snapshot", "focus" — and
pick the command. It is also the fastest way to discover features
you did not know existed.

## 14. Honest limits, all in one place

- **Test build.** Current builds are debug-signed, not store
  releases. On-device acceptance is still in progress; microphone,
  share sheet, file picker, real-server sync, and exact screen fit
  are the things most likely to surprise.
- **No account, no cloud of ours.** If you never export a backup and
  the phone is lost, the writing is lost. Back up.
- **Forgotten passphrase = gone.** Private entries and encrypted
  backups cannot be recovered by anyone.
- **Drive / Dropbox / Firebase are setup-needed**, not working
  connections. Firebase would cost money (Blaze plan); the $0
  default is skip.
- **PDF is WinAnsi-only.** CJK, emoji, and RTL text become "?" in
  PDF. Use DOCX/EPUB/TXT/Markdown/JSON for full Unicode.
- **Dictionaries are finite.** The starter lexicon is 1,300
  hand-written entries — a starter set, not a full English
  dictionary; meaning search only finds meanings its definitions
  mention. Unknown words are labelled *estimated* or return no
  results; slang, names, and new coinages may miss. Teach
  pronunciations and star saved words to fill gaps. Genre packs,
  knowledge lenses, harmony progressions, poem forms, and rhetoric
  figures grew in 2.3.0 and the lexicon reached 1,300
  entries in 3.2.0, but every catalog is still finite and
  describes conventions rather than enforcing them.
- **Depth sections describe, never decide.** The readings added in
  2.5.0–4.5.0 (word families and word company, dialogue depth,
  prosody, mood arc, reading time, metaphor & imagery, imagery,
  scene pacing, coverage, production breakdown, screenplay
  format, cumulative habit days, chord voicings, melody contour,
  register profile, etymology, sound patterns, themes, world
  rules, character arcs, reflection, gratitude, letters, point of
  view & tense, rhythm pattern, song structure, focus sessions,
  voice and tone depth, character depth, conflicts, settings,
  memory, dream and goal patterns, revision colors, screenplay
  subtext and beats, hook reading, energy arc, cadence, flow
  phrasing, idioms, synonym shades, antonym axes, homophones,
  refrain, delivery, groove, foreshadowing, subplots, motif depth,
  screenplay ensemble and action, timeline and ritual patterns,
  symbols, story timeline, seasons, screenplay locations, tempo,
  suffixes, allusions, endings, energy marks, screenplay opening,
  bridge, roots, paradoxes, reveals, place marks, screenplay
  transitions, intro, compounds, irony, story openings, people
  marks, screenplay montages, outro, blends, hyperbole,
  climaxes, weather marks, screenplay camera, chorus, prefixes,
  euphemisms, backstory, sleep marks, screenplay sound, verses,
  abbreviations, personification, mysteries, food marks,
  screenplay lighting, pre-choruses, numbers, similes,
  romances, movement marks, screenplay costume,
  post-choruses, colors, apostrophes, horrors, work
  marks, screenplay props, drops, time words, anaphora,
  comedy, social marks, screenplay vehicles, builds,
  place words, chiasmus, quests, home marks, screenplay
  animals, breakdowns, body words)
  report candidates and measurements with their evidence and
  blind spots. Marks you type into them (mood, intended tempo,
  theme/world/arc tags, pasted entries) live for that visit only
  and are not saved, unless a section says otherwise.
- **Some engines have no surface yet.** 4.5.0 also contains tested
  models for sync health (plus earlier
  privacy/search/session/backup/export health and
  health/plugin/presence/dictation/stylus/print items) that are
  not wired into any screen yet — do not hunt for them; they will
  be described here when they get a surface.
- **Detection tools can misread.** Scene & voice, rhetoric,
  continuity, and Depth are pattern-readers, not editors. They show
  their reasoning and their blind spots; your ear outranks them.
- **Estimates are labelled estimates.** Screenplay pages/runtime,
  flow rates, and syllable counts for unknown words are guides.
- **No AI writing your lines.** VersoPad analyzes and organizes what
  you wrote. It does not generate verses, judge quality, or grade
  forms.
- **Android only, Android 8+.** No iOS or desktop version exists.
  A browser-dev mode exists for development, with reduced features
  (no bundled dictionary); it is not a product.
- **Permissions are minimal and late.** Microphone is asked only
  when you record. Internet exists solely for sync you configure
  and trigger; no request happens before that. No analytics, no
  ads, no tracking SDKs.

## 15. Quick answers

**Where are my words?** On your phone, in VersoPad's storage,
autosaved. Nowhere else, unless you export or sync.

**Do I need an account or internet to write?** No. Writing works
fully offline, forever.

**Can VersoPad read my private journal?** No. It is encrypted with
your passphrase, which is never stored or sent. Locked means
unreadable, including to search and stats.

**What if I forget my passphrase?** That entry or backup cannot be
opened by anyone. There is no reset.

**How do I move to a new phone?** Export an encrypted backup file
(or sync), install VersoPad on the new phone, import, and review.
Auto Backup will not do it for you — by design.

**Why does a rhyme count say "estimated"?** The word is not in the
pronunciation dictionary, so VersoPad sounded it out by rule and
labelled it honestly. Teach it the pronunciation in Word Lab to fix
it everywhere.

**Why did Drive say "Setup needed"?** Because it is. VersoPad will
not pretend a connection exists before registration and real testing
are done. The backup file, WebDAV, and PocketBase paths work
without it.

**Does VersoPad write for me or grade me?** Neither. Every tool
describes, counts, compares, or organizes. The writing and the
judgment stay yours.

---

*VersoPad — your words, on your phone, under your control.*
