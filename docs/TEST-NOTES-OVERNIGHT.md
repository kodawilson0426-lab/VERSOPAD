# VersoPad — Overnight device test script for Jane (4.5.0 APK)

Updated overnight 2026-12-29, wave 33, to the **4.5.0**
state (overnight wave 33 final build). This covers everything
since your 1.2.0 device test: the 1.2.1 Pure Focus /
cursor-camera fix, and the overnight waves 1.3.0 → 4.5.0.
Since the 4.4.0 version of this script: six more descriptive
depth sections wired into the existing 19 Tools tabs (§4.32 —
chiasmus in Rhetoric figures; quests in Story structure;
home marks in Journal prompts; screenplay animals in Depth;
breakdowns in Flow & cadence; body words in Dictionary). The
starter lexicon is still 1,300 entries (grown in 3.2.0).
Earlier depth sections remain in §4.20–4.31.
It replaces
`docs/TEST-NOTES-FINAL.md` (1.2.0) as the current script; that
file stays for reference.

**Which APK:** **4.5.0, versionCode 46**
(`VersoPad-4.5.0-debug.apk`). If a newer APK was also sent,
use the newest you were sent and note its version in your report.
Install it over your current build — documents carry over, nothing
is wiped. Before starting, export an encrypted backup of anything
you care about (Library → Backup & Sync): VersoPad stays out of
Android Auto Backup / phone transfer by design, so there is no
automatic restore if something goes wrong.

**Honest status:** every build was verified off-device only
(tests + APK checks in `STATE.md`; 4.5.0: vitest 7189 passed
excluding 2 benchmarks, tsc clean, C++ host 121/121, Python
reference 61/61, verify-apk 8/8, APK 16,133,266 B, sha256
a8147083d9ce0f530d14b7365bb1e614ab00850acbcb1f90fe45ec1b599beb30).
GitHub pushes for the overnight checkpoints are still queued for
your approval — nothing here depends on them.
Nothing overnight is device-verified until you run this. Your
verdict is the gate, not a formality.

**How to report:** work top-down, note the step number + what
happened (screenshot if visual). P0 = must pass; P1 = should pass,
fix-or-accept; P2 = your judgment calls (look, feel, wording).
Short on time? Do the **15-minute path** first, the rest when you can.

## 15-minute path (do these first)

1. Install over current build; old documents present and open (§1.1).
2. Normal canvas: type, wait — controls must **stay** (§2.1, your bug).
3. Pure Focus: enter, type, exit — exit must **stick** (§2.3, your bug).
4. Long document: type at the bottom, keyboard up — cursor stays
   visible, page follows (§2.2, your bug).
5. Open a song → labeled **Tools** button → walk all 19 tabs (§4).
6. Dictionary: look up a word, star it, copy it (§5).
7. Genre packs: pick two, mix, read conventions, copy (§6).
8. Rehearsal: run one part cue → recall → reveal (§7).
9. Export a song (TXT + PDF) and a screenplay (Fountain + Final
   Draft (.fdx) — wired since 1.7.0, §8.3) and open the files.
10. Private doc: lock it, confirm nothing leaks, unlock (§9).
11. Backup & Sync: Drive/Dropbox/Firebase say "Setup needed"
    honestly, nothing fake-connects (§10).
12. Library → **Search all pieces**: find a word inside a piece;
    locked private piece leaks nothing (§11).
13. Snapshot diff / voice fingerprint / journal mode prompt
    (§4.16–4.18), then spot-check the newest depth sections:
    Rhetoric figures → Chiasmus; Story structure →
    Quests; Journal prompts → Home marks; Depth
    (screenplay) → Animals; Flow & cadence → Breakdowns;
    Dictionary → Body words (§4.32).

---

## 1. P0 — Install, survive, basics still work

1.1 **Install/upgrade**: install the overnight APK over your current
build. All old documents present, open correctly, nothing blank or
reset. Note the version shown in Settings/Help if you can find it.

1.2 **Cold start**: force-stop, relaunch — time to library usable;
open a document (a brief "Opening your document…" is expected, a
hang/blank is not). Repeat after a reboot if you can.

1.3 **Write + autosave**: new song, type several bars across two
sections, watch save status; kill the app mid-edit, reopen — text
exactly as left. Airplane mode on: everything still works (cloud
sync aside).

1.4 **Sections/editor**: add/reorder/relabel sections, undo/redo,
find/replace, bar numbers correct, section labels not counted as
lyrics. Rhyme colors still appear on line endings.

## 2. P0 — Your two bugs, retested (1.2.1 fix, still the top priority)

You reported on 1.2.0: Pure Focus "forces itself open," and no
camera tracking on the typing spot. Root cause was the chrome
auto-hide running in the normal canvas (all controls vanished ~1.2s
after typing, and re-hid after Pure Focus exit so exit never stuck),
plus cursor tracking that only ran inside Pure Focus. Both were
fixed in 1.2.1 and carried through every overnight build. Prove it:

2.1 **Normal canvas, hands off**: open a song, type a line, stop,
wait 5+ seconds. Toolbar/controls must stay put. Nothing should
fade away or pull you into a focus view on its own. Repeat after
tapping around and scrolling.

2.2 **Cursor camera, normal canvas**: in a long document (50+ lines),
tap near the bottom, type several lines with the keyboard up. The
page should follow so the line you're typing stays visible above
the keyboard — not hidden behind it, not jumping wildly. Then tap
a line far above, type — view follows there. Rotate landscape,
keyboard up: still tracked. Dismiss/reopen keyboard: re-tracks.

2.3 **Pure Focus enter/exit**: enter Pure Focus deliberately —
chrome gone, stage-light dimming, typewriter scroll (typing line
holds position), timer/goal HUD. Exit with the exit button: you
land back in the normal canvas **and stay there** (type, wait 5s,
controls still visible — this exact sequence failed before).
Re-enter, exit with hardware back: same result. Escape/back should
never dump you out of the app or lose edits.

2.4 **Stage-light Focus Mode** (the other focus): if you use the
dimming focus mode, chrome auto-hide belongs **here only** (~2.5s
after typing) and must come back on tap. Confirm it does not leak
into normal canvas or Pure Focus behavior above.

2.5 **Reader Mode sanity**: Read from a library card and from
canvas. Teleprompter play/pause (touch pauses), section jump, tap
hides chrome, back exits cleanly. (Reader was audited as unaffected
by the bug, but it shares the screen — confirm.)

## 3. P1 — Readability checks (your rule, applied overnight)

Your rule (2026-12-28): clear text labels, no mystery icons alone,
readable body text, plain-language names with one-line explanations,
big tap targets (48dp), no truncated critical text. Overnight waves
applied this to Library, Settings, Help, Tools hub, board,
screenplay, export/cloud, music, Word Lab/flow, Reader, Journal,
command palette, history, and presentation. Judge it everywhere:

3.1 **No mystery icons**: every tool/button you meet has a readable
text label, or you can tell what it does without guessing. Note any
icon-only control you had to guess at, and where.

3.2 **Text size/contrast**: body text comfortably readable at arm's
length in your normal lighting; secondary text (hints, counts,
explanations) still legible, not grey-on-grey. Check in **every**
theme: system, graphite, paper, high-contrast. Editor/rhyme colors
readable in each.

3.3 **Tap targets**: buttons, tabs, chips, list rows easy to hit
first try with your thumb — especially Tools hub tabs, dictionary
star/copy, genre pack select/read, rehearsal choices, export menu.
Note anything you mis-tapped twice.

3.4 **Largest system font**: set Android font size to largest,
reopen: library, canvas, Tools hub, Settings, Help, export menu.
Nothing clipped, overlapping, or unreachable; text wraps instead
of truncating. Restore your font size after.

3.5 **Landscape + split-screen**: rotate on library, canvas, Tools
hub (side panel when wide), Reader, Pure Focus. Split-screen with
another app: still usable, keyboard doesn't cover the typing line.

3.6 **Reduced motion**: turn it on (Settings and/or Android) —
sheets/animations calm down, nothing essential disappears. Turn
off: motion returns, not janky.

3.7 **Wording**: explanations under headings actually explain, in
plain words. Note any label that's jargon, misleading, or says one
thing and does another. (Every button should do what its label says.)

## 4. P1 — Tools hub: all 19 tabs

Open any document → the labeled **Tools** button in the canvas
toolbar → "Writing tools" sheet. On a phone it's a bottom sheet;
wide/landscape it's a side panel. Each tab has a name + a one-line
explanation. Walk all nineteen, even briefly (first eight waves
1–3; Word layers, Flow & cadence, Scene & voice, Tension & motifs
1.7.0; Chords & harmony, Rhetoric figures, Continuity checks
1.8.0; Depth 2.0.0; Goals & sessions, Themes, Keyboard shortcuts
2.1.0; meaning search, stanza scheme, beat grid 2.2.0; snapshot
diff, voice fingerprints, journal mode prompts 2.3.0; depth
sections inside these same tabs 2.5.0–4.5.0, §4.20–4.32):

| Section | What it should do |
|---|---|
| Dictionary | Look up words, plain definitions, formal/casual feel (§5) |
| Word layers | Which historical layers of English your words came through |
| Genre packs | Pick/mix genres, read conventions (§6) |
| Rehearsal | Memorize your lines: cue → recall → reveal (§7) |
| Rhyme scheme | Line endings lettered by rhyme family, in color + words |
| Flow & cadence | Syllables per bar; at your BPM, the rate a listener hears |
| Chords & harmony | Pick a key, see its chords, try progressions in that key |
| Poem forms | Compare lines to a traditional shape; describes, never grades |
| Knowledge lenses | Pick a tradition, read what it notices in your lines, and why |
| Story structure | Story-shape traditions side by side; tag your parts to beats |
| Scene & voice | Detected scene changes, speakers, letters, performance marks |
| Tension & motifs | Tag each part's tension yourself; track what keeps returning |
| Rhetoric figures | Repeated openings, parallel lines, other classic shapes |
| Continuity checks | Voice, tense, names, leftovers consistent across the piece |
| Depth | Rap chains/hooks, poem meter/imagery, screenplay shape, novel summary |
| Journal prompts | Pick a journaling method + a prompt; copy headings; mode prompts |
| Goals & sessions | Count sessions/minutes/scenes/bars/words; days only add |
| Themes | Pick app colors from the catalog; preview behaviors |
| Keyboard shortcuts | Every shortcut in plain words; search by word |

4.1 **Open/close**: Tools opens fast (it loads lazily — a brief
delay first time is OK, a freeze is not), closes with its close
button, hardware back, and tapping outside; your place in the
document is untouched. Reopen: sensible state, no stale results
from a different document.

4.2 **Rhyme scheme**: on a real verse of yours — scheme letters
(e.g. ABAB) match what your ear hears; family colors distinct;
try the palette choices (Clear colors / Soft colors / One color —
in One color, letters/line patterns must still tell families
apart). Note: this view's families are a **spelling estimate and
say so**; the editor's phonetic rhyme colors are the settled
source. If they disagree, that's expected — flag only if the
labeling is unclear or the letters are plainly wrong.

4.3 **Poem forms**: pick a form (e.g. sonnet/haiku if offered),
compare against your lines: counts and notes make sense, tone
describes rather than grades/scores you. Hide a note; it stays
hidden sensibly.

4.4 **Knowledge lenses**: search lenses, turn one on (none are on
by default — confirm), read "what your lenses notice" + why.
Try "Start from a genre" lens sets. Turn all off: back to plain.
Nothing should rewrite or judge your text.

4.5 **Story structure**: pick a tradition, read the beats in order,
tag a part of your piece to a beat, untag it. On a novel/screenplay
this should feel relevant; on a song it should still not break.

4.6 **Journal prompts**: pick a method, get a prompt, ask for
another (no immediate repeats), copy the method's headings and
paste somewhere to confirm the copy worked and reported back.

4.7 **Word layers**: on a real verse — each word's historical layer
is shown as texture, never as a rank/grade; spelling estimates and
unknown origins are labeled as such. A word it can't place should
say so, not guess silently.

4.8 **Flow & cadence**: syllable counts per bar roughly match how
you'd rap the lines; set your beat's BPM and check the rate reads
sensibly; change BPM/meter and the numbers follow. It must never
claim to know your pocket placement from text alone — flag any
wording that pretends it heard you perform.

4.9 **Chords & harmony**: pick a key yourself (it should never
guess one for you) — chords listed belong to that key, progressions
are written out in it. If your text contains chord symbols, they're
spotted and labeled as a reading to check, not fact.

4.10 **Scene & voice**: on a piece with scene changes, speakers, a
letter, or performance marks — detections land roughly where you'd
put them, and the tab admits it can misread (e.g. a shouted line as
a speaker). Note the worst misread; that's calibration data.

4.11 **Tension & motifs**: tag a few parts' tension yourself (it
never tags for you), check the arc reflects your tags; motifs list
what actually repeats in your text. Untag: arc updates.

4.12 **Rhetoric figures**: repeated openings / parallel lines in
your piece are found; shapes seen on the page are separated from
candidates only you can confirm. Nothing presented as certain that
isn't.

4.13 **Continuity checks**: person/tense estimates, name-spelling
variants, repeats, and leftover markers (TODO-style) listed to
check, dialogue set aside. Tone describes, never grades. Plant a
name spelled two ways and a leftover marker to prove it catches
them — and that it doesn't flag your intentional choices as errors.

4.14 **No tab edits your piece**: across all 19 tabs, nothing
rewrites, inserts into, or deletes from your document. Copy buttons
copy; everything else only reads. Any silent edit = P0 fail.

4.15 **Every doc type**: open Tools from a song, poem, novel,
screenplay, journal, and general piece. Tabs adapt or explain
themselves; nothing crashes, shows another doc's text, or offers
nonsense for that type. Empty document: each tab explains
what it needs instead of erroring.

4.16 **Snapshot diff (new 2.3.0, in Continuity checks)**: paste an
earlier version of the piece; hunks show what changed with context;
switch to the restore-direction preview — it must label itself as
changing nothing, and your document must be untouched after. It
must **not** pretend to list/restore saved snapshots (those are
Tools → History). Paste identical text: honest "no differences."
Paste something huge/unrelated: no freeze, sensible paging.

4.17 **Voice fingerprints (new 2.3.0, in Scene & voice)**: on a
screenplay/novel scene with two speakers, each named speaker gets
a fingerprint compared only with their own earlier lines;
unattributed quotes are counted and set aside, never assigned.
Copy one fingerprint and paste to verify. A piece with no dialogue
says so plainly instead of inventing speakers.

4.18 **Journal mode prompts (new 2.3.0, in Journal prompts)**:
pick a mode, today's prompt rotates by date; "another prompt"
doesn't immediately repeat; search finds prompts; skipping is
labeled fine — no streak/backlog/score anywhere.

4.19 **Depth / Goals / Themes / Shortcuts (2.0.0–2.1.0)**: Depth
reads your workspace type (too little text = says so, no invented
reading). Goals: pick a unit, days only add, pause/resume/retire,
park note; private-doc sessions are not counted and it says so.
Themes: picking a theme actually recolors the app; behavior
previews label themselves preview-only. Shortcuts: search "undo"
etc.; it's a reference, changes no keys.

4.20 **Depth sections wired 2.5.0–2.9.0 (same 19 tabs, scroll
down)**: each describes, shows its evidence/blind spots, and
edits nothing; marks you type in (mood, tempo, theme/world/arc
tags, pasted entries, focus logs) are for that visit unless the
section says otherwise. Spot-check by tab — Dictionary: Word
families, Word company; Word layers: Register profile, Etymology;
Rhyme scheme: Sound patterns; Flow & cadence: Rhythm pattern,
Song structure; Chords & harmony: Chord voicings, Melody contour;
Story structure: Scene pacing, Themes, World rules, Character
arcs (declare/tag an arc yourself — it must not invent one);
Scene & voice: Dialogue depth; Rhetoric figures: Metaphor &
imagery, Imagery; Continuity checks: Point of view & tense;
Depth: Prosody, Coverage sheet, Production breakdown, Screenplay
format (columns/casing/page estimate on a real screenplay);
Journal prompts: Mood arc, Reflection patterns, Gratitude
patterns, Letters; Goals & sessions: Reading time, cumulative
habit days, Focus sessions. For each you try: does it read
*this* document (not a stale one), admit estimates/unknowns,
stay readable at 48dp/label standard, and never grade or
rewrite? Note any section that feels like filler — §12.3.
Empty/short piece: honest "not enough text," no invented reading,
no freeze on a long piece.

4.21 **Depth sections wired 3.0.0–3.2.0 (same 19 tabs, scroll
down)**: same contract as §4.20 — each describes, shows evidence
and blind spots, edits and grades nothing; anything you declare,
tag, mark, or paste in is for that visit only and is not saved.
Spot-check by tab — Dictionary: Idioms, Synonym shades, Antonym
axes (absence from a table must say so, never guess); Flow &
cadence: Hook reading, Energy arc, Cadence depth, Flow phrasing
(tempo/energy only where you state them; estimated syllables
labelled); Story structure: Character depth, Conflicts, Settings
(declare/tag them yourself — presence, conflict, and place must
not be invented from the text); Scene & voice: Voice depth
(unlabelled lines stay unlabelled), Tone depth (a tone you declare
sits beside the reading, no grade); Depth (screenplay): Revision
colors, Screenplay subtext, Screenplay beats (declared beats kept
apart from detected markers; tagging changes no document);
Journal prompts: Memory patterns, Dream patterns, Goal patterns
(only entries you mark; no dream interpretation, no goal score,
private entries never read). For each you try: reads *this*
document, admits estimates/unknowns, readable labels/targets,
no freeze on a long piece, honest empty state on a short one.
Note any section that feels like filler — §12.3.

4.22 **Depth sections wired 3.3.0–3.4.0 (same 19 tabs, scroll
down)**: same contract as §4.20–4.21 — each describes, shows
evidence and blind spots, edits and grades nothing; anything you
declare, tag, mark, or paste in is for that visit only and is
not saved. Spot-check by tab — Dictionary: Homophones (same-sound
sets from a hand-authored table plus sets you add for the visit;
absence from the table must say so, never guess); Flow & cadence:
Refrain (lines that return in this piece or lines you type),
Delivery (direction stated in the piece or cues you type — it
must not claim to have heard you), Groove (layers stated in the
piece or typed lines; hits, swing, and offsets counted only
where stated); Story structure: Foreshadowing (promises you
declare and mark-tag yourself — nothing read from the text),
Subplots (secondary lines you declare and beat-tag yourself —
nothing read from the text); Tension & motifs: Motif depth
(returning word families and phrases found in this piece or
typed lines, beside motifs you declare for the visit — candidates
stay candidates until you claim them); Depth (screenplay only):
Screenplay ensemble (cast presence, who meets whom, mentioned-
not-present kept apart), Screenplay action (action blocks between
dialogue, staging words and repeats measured, not judged);
Journal prompts: Timeline patterns, Ritual patterns (only entries
you mark, plus this piece by an explicit toggle; private entries
never read, no streak/score, quiet days subtract nothing). For
each you try: reads *this* document, admits estimates/unknowns,
readable labels/targets, no freeze on a long piece, honest empty
state on a short one. Note any section that feels like filler —
§12.3.

4.23 **Depth sections wired 3.5.0–3.6.0 (same 19 tabs, scroll
down)**: same contract as §4.20–4.22 — each describes, shows
evidence and blind spots, edits and grades nothing; anything you
declare, tag, mark, or paste in is for that visit only and is
not saved. Spot-check by tab — Rhetoric figures: Symbols
(candidates and families beside meanings you declare — a
candidate must not be presented as a proven meaning), Allusions
(candidates and possible mentions beside borrowings you declare
— never proven references); Story structure: Story timeline
(strands, eras, and entries you declare and place yourself —
told order beside story days, nothing read from the text),
Endings (closing candidates and beats you declare/tag — it must
not pick or grade an ending); Journal prompts: Season patterns,
Energy marks (only entries/marks you mark or type in; private
entries never read, no feeling inferred, no streak/score);
Depth (screenplay only): Screenplay locations (places as the
headings name them, similar names flagged to check), Screenplay
opening (title page, prelude, first scenes/speech, order of
firsts — measured, not judged); Flow & cadence: Tempo (speeds
stated in the piece only — flag any invented tempo), Bridge
(the section you labelled bridge, in context); Dictionary:
Suffixes (endings, functions, layers, stacking; candidate forms
from your stem labelled candidates), Roots (core and chain, two
words beside each other; no word history claimed beyond what it
shows). For each you try: reads *this* document, admits
estimates/unknowns, readable labels/targets, no freeze on a long
piece, honest empty state on a short one. Note any section that
feels like filler — §12.3.

4.24 **Depth sections wired in 3.7.0 (same 19 tabs, scroll
down)**: same contract as §4.20–4.23 — each describes, shows
evidence and blind spots, edits and grades nothing; anything you
declare, tag, mark, or paste in is for that visit only and is
not saved. Spot-check by tab — Rhetoric figures: Paradoxes
(contrary pairs matched against your lines, plus pairs and
tensions you declare — both poles standing is a surface reading,
not proof of a paradox); Story structure: Reveals (secrets you
declare and beat-tag yourself — nothing read from the text, who
knows is who you say knows); Journal prompts: Place marks (only
places you state, this piece by an explicit toggle — no entry
text read, no location used, private entries never read);
Depth (screenplay only): Screenplay transitions (stated
transition elements beside plain scene joints, mentions inside
action kept apart; on a song or novel it must say it only runs
on screenplays, not invent transitions); Flow & cadence: Intro
(only a section you labelled intro/opening/introduction, in this
piece or typed — nothing promoted by position, lengths and
tempo only where stated); Dictionary: Compounds (words built
from words, parts and heads across this piece, one word read,
two compared, candidate joins from your parts — present-day
spelling against a hand-authored catalog, lookalikes stay whole,
unresolved stays unresolved). For each you try: reads *this*
document, admits estimates/unknowns, readable labels/targets,
no freeze on a long piece, honest empty state on a short one.
Note any section that feels like filler — §12.3.

4.25 **Depth sections wired in 3.8.0 (same 19 tabs, scroll
down)**: same contract as §4.20–4.24 — each describes, shows
evidence and blind spots, edits and grades nothing; anything you
declare, tag, mark, or paste in is for that visit only and is
not saved. Spot-check by tab — Rhetoric figures: Irony
(catalog candidates matched against your lines, each with its
plain reading beside it, plus signals and gaps you declare — a
candidate is not proof the line is ironic); Story structure:
Openings (entry designs you declare and beat-tag yourself —
nothing read from the text, mixes and shared parts as stated);
Journal prompts: People marks (only people you state, this
piece by an explicit toggle, labels never merged — no entry
text read for names, private entries never read); Depth
(screenplay only): Montages (compressed sequences you declare,
shot by shot, mentions inside action kept apart; on a song or
novel it must say it only runs on screenplays, not invent
montages); Flow & cadence: Outro (only a section you labelled
outro/ending/finale, in this piece or typed — nothing promoted
by position, lengths and harmony only where stated);
Dictionary: Blends (words spliced from words, sources and
splice shape across this piece, one word read, two compared,
candidate splices from your sources — present-day spelling
against a hand-authored catalog, lookalikes stay whole,
unresolved stays unresolved). For each you try: reads *this*
document, admits estimates/unknowns, readable labels/targets,
no freeze on a long piece, honest empty state on a short one.
Note any section that feels like filler — §12.3.

4.26 **Depth sections wired in 3.9.0 (same 19 tabs, scroll
down)**: same contract as §4.20–4.25 — each describes, shows
evidence and blind spots, edits and grades nothing; anything you
declare, tag, mark, or paste in is for that visit only and is
not saved. Spot-check by tab — Rhetoric figures: Hyperbole
(catalog candidates matched against your lines, each with its
plain reading beside it, plus signals and instances you declare
— a candidate is not proof the line stretches anything);
Story structure: Climaxes (peaks you declare and beat-tag
yourself — nothing read from the text, mixes and shared parts
as stated); Journal prompts: Weather marks (only weather you
state, this piece by an explicit toggle, stated temperatures
kept in their stated unit — no entry text read for weather, no
location used, private entries never read); Depth (screenplay
only): Camera (camera wording in action, transition, and
centred elements, dialogue never scanned; on a song or novel
it must say it only runs on screenplays, not invent camera
work); Flow & cadence: Chorus (only sections you labelled
chorus, in this piece or typed — hook and refrain counted
beside it, never folded in, lengths and harmony only where
stated); Dictionary: Prefixes (openings at the front of words,
functions and families across this piece, one word read, mates
sharing an opening, candidate forms from your stem —
present-day spelling against a hand-authored catalog,
lookalikes stay whole, multi-sense openings stay open). For
each you try: reads *this* document, admits estimates/unknowns,
readable labels/targets, no freeze on a long piece, honest
empty state on a short one. Note any section that feels like
filler — §12.3.

4.27 **Depth sections wired in 4.0.0 (same 19 tabs, scroll
down)**: same contract as §4.20–4.26 — each describes, shows
evidence and blind spots, edits and grades nothing; anything you
declare, tag, mark, or paste in is for that visit only and is
not saved. Spot-check by tab — Rhetoric figures: Euphemisms
(catalog candidates matched against your lines, each with its
other account beside it, plus signals and instances you declare
— a candidate is not proof of softening, and directness bands
are never averaged); Story structure: Backstory (pasts you
declare and beat-tag yourself — nothing read from the text,
who knows only as you state it, mixes and shared parts as
stated); Journal prompts: Sleep marks (only sleep you state,
this piece by an explicit toggle, durations never worked out
from clock times — no entry text read for sleep, private
entries never read); Depth (screenplay only): Sound (sound
wording in action and centred elements, dialogue and
transitions never scanned; on a song or novel it must say it
only runs on screenplays, not invent sound cues); Flow &
cadence: Verses (only sections you labelled verse, in this
piece or typed — chorus-like kinds counted beside it, never
folded in, lengths and harmony only where stated); Dictionary:
Abbreviations (shortened forms against a hand-authored
catalog, one form read, two texts compared — unlisted letter
sequences stay unclassified, ambiguous candidates stay open,
an expansion is a candidate, not a swap). For each you try:
reads *this* document, admits estimates/unknowns, readable
labels/targets, no freeze on a long piece, honest empty state
on a short one. Note any section that feels like filler —
§12.3.

4.28 **Depth sections wired in 4.1.0 (same 19 tabs, scroll
down)**: same contract as §4.20–4.27 — each describes, shows
evidence and blind spots, edits and grades nothing; anything you
declare, tag, mark, or paste in is for that visit only and is
not saved. Spot-check by tab — Rhetoric figures:
Personification (catalog candidates matched against your lines,
each with its plain account beside it, plus lendings you declare
— a candidate is not proof anything was lent human qualities);
Story structure: Mysteries (questions you declare and beat-tag
yourself — nothing read from the text, the true answer is
whatever you file, mixes and shared parts as stated); Journal
prompts: Food marks (only food you state, this piece by an
explicit toggle, occasions never inferred — no entry text read
for food, private entries never read); Depth (screenplay only):
Lighting (lighting wording in action and centred elements,
dialogue and transitions never scanned; on a song or novel it
must say it only runs on screenplays, not invent lighting);
Flow & cadence: Pre-choruses (only sections you labelled
pre-chorus or build-up to chorus, in this piece or typed —
verse, chorus, and build counted beside it, never folded in,
lengths and harmony only where stated); Dictionary: Numbers
(number wording against a hand-authored catalog, one form read,
two texts compared — ambiguous forms stay open as candidates,
a value claimed only where construction settles it). For each
you try: reads *this* document, admits estimates/unknowns,
readable labels/targets, no freeze on a long piece, honest
empty state on a short one. Note any section that feels like
filler — §12.3.

4.29 **Depth sections wired in 4.2.0 (same 19 tabs, scroll
down)**: same contract as §4.20–4.28 — each describes, shows
evidence and blind spots, edits and grades nothing; anything you
declare, tag, mark, or paste in is for that visit only and is
not saved. Spot-check by tab — Rhetoric figures: Similes
(catalog candidates matched against your lines, each with its
plain reading beside it, literal like/as uses fenced and named,
plus signals and comparisons you declare — a candidate is not
proof a likeness was meant); Story structure: Romances
(connections you declare and beat-tag yourself — nothing read
from the text, no endpoint treated as the one a connection
travels toward, mixes and shared parts as stated); Journal
prompts: Movement marks (only movement you state, this piece
by an explicit toggle, the three namespaces kept apart — no
entry text read for movement, private entries never read);
Depth (screenplay only): Costume (costume wording in action
and centred elements, dialogue and transitions never scanned;
on a song or novel it must say it only runs on screenplays,
not invent costume); Flow & cadence: Post-choruses (only
sections you labelled post-chorus, in this piece or typed —
chorus, hook, and refrain counted beside it, never folded in,
lengths and harmony only where stated); Dictionary: Colors
(color wording against a hand-authored catalog, one form read,
two texts compared — ambiguous spellings stay open as
candidates, no swatch value claimed for any word). For each
you try: reads *this* document, admits estimates/unknowns,
readable labels/targets, no freeze on a long piece, honest
empty state on a short one. Note any section that feels like
filler — §12.3.

4.30 **Depth sections wired in 4.3.0 (same 19 tabs, scroll
down)**: same contract as §4.20–4.29 — each describes, shows
evidence and blind spots, edits and grades nothing; anything you
declare, tag, mark, or paste in is for that visit only and is
not saved. Spot-check by tab — Rhetoric figures: Apostrophes
(catalog address wording matched against your lines, each
candidate with its plain reading beside it, plus signals and
addresses you declare — expecting no answer is a reading with
its reasons named, no voice or section guessed); Story
structure: Horrors (dread and threats you declare and beat-tag
yourself — nothing read from the text, real / imagined /
explained-away stays as you file it, unresolved is complete,
mixes and shared parts as stated); Journal prompts: Work marks
(only work you state, this piece by an explicit toggle, past
marks by hand — no entry text read for work, no length worked
out from stated start/end clock times, no productivity grade,
private entries never read); Depth (screenplay only): Props
(prop wording in action and centred elements, dialogue,
character cues, and transitions never scanned; on a song or
novel it must say it only runs on screenplays, not invent
props); Flow & cadence: Drops (only sections you labelled
drop, in this piece or typed — build, breakdown, chorus, and
post-chorus counted beside it, never folded in, lengths, key,
tempo, and intensity only where stated, no stated wording
never called instrumental); Dictionary: Time words (time
wording against hand-authored tables, one form read, two texts
compared — ambiguous forms stay open as candidates with every
reading open, a slash date keeps its order open, no chronology
faulted). For each you try: reads *this* document, admits
estimates/unknowns, readable labels/targets, no freeze on a
long piece, honest empty state on a short one. Note any
section that feels like filler — §12.3.

4.31 **Depth sections wired in 4.4.0 (same 19 tabs, scroll
down)**: same contract as §4.20–4.30 — each describes, shows
evidence and blind spots, edits and grades nothing; anything you
declare, tag, mark, or paste in is for that visit only and is
not saved. Spot-check by tab — Rhetoric figures: Anaphora
(exact-word repetition arrangements in your lines, runs and
anchors with each plain counter-reading beside it — a scheme
is an arrangement, not proof of intent); Story structure:
Comedy (threads you declare and beat-tag yourself — setups,
payoffs, callbacks, and who is in on it as you file them;
nothing read from the text, no funniness judged, a setup left
unpaid is a structure); Journal prompts: Social marks (only
company you state, this piece by an explicit toggle, past
marks by hand — no entry text read for company, solo counted
like any form, private entries never read); Depth
(screenplay only): Vehicles (vehicle wording in action and
centred elements, dialogue and sluglines never scanned; on a
song or novel it must say it only runs on screenplays, not
invent vehicles); Flow & cadence: Builds (only sections you
labelled build, build-up, buildup, or riser, in this piece or
typed — pre-chorus, lift, drop, and chorus counted beside it,
never folded in, lengths, key, tempo, and intensity only
where stated); Dictionary: Place words (place wording against
a hand-authored catalog, one form read, two texts compared —
ambiguous spellings and proper-name candidates stay open as
candidates, a place reading is not proof that reading is at
work). For each you try: reads *this* document, admits
estimates/unknowns, readable labels/targets, no freeze on a
long piece, honest empty state on a short one. Note any
section that feels like filler — §12.3.

4.32 **Depth sections wired in 4.5.0 (same 19 tabs, scroll
down)**: same contract as §4.20–4.31 — each describes, shows
evidence and blind spots, edits and grades nothing; anything you
declare, tag, mark, or paste in is for that visit only and is
not saved. Spot-check by tab — Rhetoric figures: Chiasmus
(mirrored, reversed-order arrangements in your lines, as
candidates — never proof of intent); Story structure: Quests
(quests you declare yourself — nothing read from the text,
nothing saved); Journal prompts: Home marks (declared only —
entry text never scanned, private entries counted by
existence only and never read, never an address); Depth
(screenplay only): Animals (animal wording in action and
centred elements only, dialogue and sluglines never scanned,
page counts labelled estimates; on a song or novel it must
say it only runs on screenplays, not invent animals); Flow &
cadence: Breakdowns (only sections you labelled breakdown, in
this piece or typed — only labelled breakdowns count, and
anything unstated stays unstated); Dictionary: Body words
(body wording against a hand-authored catalog — ambiguous
readings stay open, and no health reading is ever made). For
each you try: reads *this* document, admits
estimates/unknowns, readable labels/targets, no freeze on a
long piece, honest empty state on a short one. Note any
section that feels like filler — §12.3.

## 5. P1 — Dictionary (Tools → Dictionary)

5.1 **Look up**: search a common word, a slang word, and a word
from your own piece. The starter lexicon grew to 1,300 hand-authored
entries by 3.2.0 and is still that size at 4.5.0 — a starter set,
not a full dictionary.
Also try **Find a word by its meaning** (2.2.0): type a meaning
(e.g. "quiet sadness"), hits show which definition words matched;
a meaning no definition mentions returns honest no-results — it is
keyword matching over definitions, not semantic search, and should
never claim otherwise.
Starter-dictionary hits show a plain
definition plus register (formal/casual), era, and region labels —
labeled as single-source guidance. Words harvested from your piece
have **no definition and say so** (expected, not a bug).

5.2 **Match modes**: All ways / Starts with / Close spelling
(try a typo) / Sounds like (try a sound-alike spelling). Results
change the way the labels promise.

5.3 **Filters**: Kind of word (All / writing-craft / expressive /
slang / from your piece) and register filter narrow results
sensibly; the note about document words having no register label
is clear.

5.4 **Star + copy**: star a word (star fills, unstar works), copy
the word, copy word + definition + register — paste elsewhere to
verify, and confirm the app reports copy success/failure honestly.

5.5 **Browse + empty states**: clear the search — "Words to browse"
list appears. Search gibberish — honest no-results, no fake hits.
First open shouldn't freeze the app while it loads.

5.6 **Word Lab still works** (separate from Dictionary): rhyme,
thesaurus, alliteration, pattern, saved words, strictness slider,
slang rhymes, unknown words labeled *estimated*, pronunciation
override wins. Dictionary didn't replace it — both should coexist.

## 6. P1 — Genre packs (Tools → Genre packs)

6.1 **Browse**: packs grouped by kind of writing (music / screen /
poetry / novel / journal / general). Search by name; filter by
family. Each pack shows its name and how many section shapes it has.

6.2 **Read one**: open a pack you know (e.g. Rap / hip-hop) — read
its conventions and section shapes (verse/hook etc. with purposes,
repeatable parts marked). Does it ring true? Note anything wrong,
generic, or copy-paste-feeling — your ear outranks our text.

6.3 **Mix**: select two or three packs (e.g. rap + R&B/soul) —
"Selected: A + B" summary, combined conventions labeled with which
pack each came from, section shapes combined without duplicates
exploding. Remove one; summary updates.

6.4 **Copy**: copy the selected conventions/shapes, paste into a
note — complete and readable, app confirms the copy.

6.5 **Nothing locked, nothing changed**: selecting packs in this
sheet changes **nothing** in your document and locks no tool —
close Tools, your piece is exactly as before. (By design; if you
*want* "apply this shape to my piece," say so — that's a feature
request, not a bug.)

## 7. P1 — Rehearsal (Tools → Rehearsal)

7.1 **Setup**: on a song you know: mode (lyrics = groups of lines,
[Chorus]-style headers become labels, not lines to memorize;
monologue = groups of sentences for prose/scenes), cue style
(previous line's last words / first words / section label / none),
hiding level (show all → first word of each line → first letters
only → hide all).

7.2 **Run it**: cue shows, you recall (out loud counts), reveal,
mark "I recalled it" / "Partly there" / "Not yet." Next part hides
a little more / stays / shows more help respectively. **No score,
no penalty** — confirm the tone matches that. Progress through
parts is clear; finishing feels finished.

7.3 **Edges**: one-line piece, empty piece ("No lines to rehearse
yet," no crash), prose paragraph in monologue mode, screenplay
dialogue. Close mid-session and reopen: no corruption, document
untouched (rehearsal never edits your text).

## 8. P1 — Exports, including FDX

8.1 **Every format, one song**: export/share Plain text (.txt),
Markdown (.md), Word (.docx), PDF, EPUB, JSON backup — open each
in another app/files: content complete, sections intact, title
right. Import a .txt/.md/.json back: arrives as a **new**
document, never overwrites.

8.2 **Screenplay**: Fountain (.fountain) export + re-import
round-trip (scenes, dialogue, parentheticals survive). Page
estimate with eighths; long dialogue split shows (MORE)/(CONT'D)
accounting; title page unnumbered; acts listed. It is a labeled
estimate (55 lines/page), not a typeset proof — judge if it's
close enough to trust.

8.3 **FDX (Final Draft format) — wired**: the FDX exporter was
built in wave 4 and wired into the export menu + command palette in
1.7.0 (wave 5), so 4.5.0 offers **"Final Draft (.fdx)"** for
screenplays only (like Fountain, it should not appear for songs,
novels, etc. — check that too). Export it from a screenplay:
- The .fdx file shares/saves like other exports; if you have any
  app that opens FDX (Final Draft-class tools), open it there —
  scene headings, action, character, dialogue, parentheticals in
  the right element types. Note anything in the wrong type.
- No FDX-opening app handy? The file is XML text — opening it in a
  text viewer should show readable `<Paragraph Type="...">` entries
  with your lines inside, not garbage.
- From an unlocked private screenplay, FDX is a plaintext export
  and must be labeled like the others (§8.5).
- If "Final Draft (.fdx)" is missing from a screenplay's export
  menu on 4.5.0, that's a bug now, not a known limit — report it
  with the build version. Fountain remains the exact round-trip
  interchange format; FDX export is one-way (no FDX import).

8.4 **Compile export**: Compile from a library card and bulk-select.
Novel → manuscript (title page, contents, chapter breaks) as
DOCX/PDF/EPUB; several songs → songbook; screenplay → Courier PDF
(labeled approximation: no dual-dialogue columns, no (MORE)/(CONT'D)
in the PDF). Order = library order shown in preview; PDF contents
page numbers right. Private docs skipped/refused with a count,
never compiled silently.

8.5 **Private export guards**: from an unlocked private doc, every
plaintext export is labeled "— plaintext…" (JSON offers ciphertext
backup vs plaintext as separate, clearly named choices). Locked
private doc: no export path leaks content.

## 9. P0 — Private documents (regression check)

9.1 **Make private**: journal entry → private with passphrase.
Library shows only "Private entry"; library search finds no
snippet; wrong passphrase reveals nothing; correct one unlocks in
memory; auto-lock after timeout/backgrounding. Change passphrase;
remove privacy (armed confirm, exact wording, exact counts) →
normal document again. Re-make private to end where you want.

9.2 **Private + Tools**: unlock a private doc, open Tools, use
Dictionary/Rehearsal on its text — works while unlocked. Lock it
(or background until auto-lock): Tools and every plaintext surface
close; nothing of the text remains on screen. Reader on a locked
private doc shows its locked state, no title/body.

9.3 **Private audio**: in a private doc record a take + attach a
beat; lock — no record/play while locked; unlock — both play.
Make a plain doc with takes private (old takes encrypt), remove
privacy (count shown first, takes decrypt). Exporting a private
take warns it creates an unencrypted file and needs a second
confirm tap. Any take playable while locked = P0 fail.

9.4 **No recovery, by design**: there is no passphrase reset or
back door. Confirm the warnings say so plainly before you commit
a real entry. (Don't test this with anything irreplaceable.)

## 10. P1 — Cloud: setup-needed is the expected state

10.1 **Backup & Sync screen**: encrypted bundle export
(.versopad-backup) with passphrase → import back: review shows
new/changed/conflict/unchanged honestly, local-only docs never
deleted, wrong passphrase fails cleanly. This is your migration
path — it must work even if you never touch cloud providers.

10.2 **Drive / Dropbox / Firebase**: expect **"Setup needed"**
cards. Connect is wired in code, but the providers stay
unregistered until **you** register your own developer apps
(`docs/REGISTRATION-CLOUD.md`). Nothing should fake-connect, spin
forever, or error cryptically; tapping through should explain
what's missing. Firebase additionally needs Google's paid Blaze
plan — default is skip under the $0 rule unless you decide
otherwise. Seeing "Setup needed" here is a **pass**.

10.3 **WebDAV / PocketBase** (only if you run your own server):
test connection, upload, download, force a conflict — keep-both
dialog, nothing silently overwritten, server only ever holds
ciphertext. Verified off-device against real servers; your device
round-trip is the missing proof. Skip guilt-free if no server.

10.4 **Permissions**: mic asked only at first record, never at
launch; deny once — app usable, recording explains itself; grant
later in Android Settings and record. No other permission prompts
should appear for writing/export/Tools.

## 11. P1 — Global search panel (honest status first)

The global search panel (search titles, tags, and the words inside
every piece, with Pieces/Sections filters and snippets) was built
in 1.9.0 and **wired into the Library in 2.0.0** behind the labeled
**"Search all pieces"** button in the library header, so on 4.5.0
it should be reachable — if that button is missing, that's a bug
now, not a known limit. Meaning search inside Dictionary (§5.1)
is a separate feature; don't confuse the two.

11.1 **Find**: search a word that appears inside a piece (not just
its title) — the piece shows with a snippet around the match;
title/tag matches rank sensibly; Pieces vs Sections filter narrows
as labeled; tapping a result opens the right piece (and section,
for section results).

11.2 **Private rule (P0 if it fails)**: lock a private piece
containing a unique word, search that word — zero results, no
title/snippet leak, and the panel honestly reports locked private
pieces as excluded. Unlock it, search again — it may appear,
badged "Private, unlocked," or stay excluded entirely (the wave-8
library wiring never reads private bodies for search, locked or
unlocked — stricter, also a pass). Either way, re-locking must
leave zero trace in results.

11.3 **Empty/gibberish**: no-results state is honest, no fake hits;
clearing the search restores a sensible state; large library
search doesn't freeze typing.

## 12. P2 — Judgment calls only you can make

12.1 Look/identity: graphite/amber, rhyme-family colors, section
spines, Tools hub — your studio, or generic app? Anything "basic
AI look" left standing?

12.2 Feel: typing in a long document, scrolling the library,
opening Tools/Word Lab first time, sheet animations, haptics if
present — smooth or janky? Battery/heat over a real session?

12.3 Content quality: genre conventions, dictionary definitions,
journal prompts, lens notes — useful, or filler? Name the worst
offender; that's the most valuable note you can send.

12.4 Missing/extra: anything you expected that isn't there, or
present that you'll never use (candidates to hide/remove)?

## Known limits (expected — not bugs; still note if wording hides them)

- **FDX is wired** (since 1.7.0): "Final Draft (.fdx)" in the
  screenplay export menu + command palette, screenplay-only,
  export-only (no FDX import) — §8.3. Its absence on 4.5.0 is a bug.
- **Global search is wired** (since 2.0.0): "Search all pieces" in
  the Library header — §11. Its absence on 4.5.0 is a bug. Depth
  analyzers, goals, themes, and shortcuts all have Tools-tab
  surfaces now (§4.19); the 19 Tools tabs, library search, and Flow
  view are the current surfaces.
- **Remaining engines are model-only** (4.5.0): sync-health
  (plus earlier privacy/search/session/backup/export-health
  and health/plugin/presence/dictation/stylus/print items)
  are built and tested with **no screen yet** — don't hunt
  for them; §4.20–4.32 list what *is* wired.
- **Compile preset picker is model-only** (2.3.0): the plain
  "What are you making?" picker (Manuscript / Songbook / Screenplay
  / Poetry collection) is built and tested as a model but **not yet
  wired into the compile sheet** — don't hunt for it; judge the
  existing compile flow (§8.4). Its absence is expected, not a bug.
- **Dictionary is a starter lexicon** (1,300 entries, unchanged at 4.5.0):
  original hand-authored entries (definitions/register/era/region,
  single-source labeled)
  plus words from your piece (no definitions). It is not a full
  English dictionary; Word Lab/thesaurus cover rhyme/synonyms.
- **Genre packs are read-and-copy guidance**: selecting/mixing
  changes nothing in your document and applies no structure (§6.5).
- **Rhyme-scheme view is a spelling estimate** (labeled); editor
  phonetic colors are authoritative (§4.2). Unknown words anywhere
  are labeled *estimated*.
- **PDF export is WinAnsi**: CJK/emoji/RTL become "?". DOCX/EPUB/
  TXT/MD/JSON/Fountain are full Unicode. No embedded PDF font yet.
- **Screenplay page count is an estimate**; screenplay compile PDF
  is a labeled Courier approximation (§8.2/§8.4).
- **Cloud providers setup-needed** until you register them;
  Firebase needs paid Blaze (default skip). WebDAV/PocketBase need
  your own server (§10).
- **No passphrase recovery; no Android Auto Backup/transfer
  restore** — encrypted bundle is the only migration path (§9/§10.1).
- **Debug-signed build**: release signing still needs your keystore
  via secure entry (`docs/RELEASE.md`). Overnight checkpoint pushes
  to GitHub are queued for your approval; repo-private confirmation,
  privacy URL, and price are still your gates
  (`docs/READINESS-OVERNIGHT.md`).
- **Nothing overnight is device-verified** until this script runs —
  including on your Note10+ specifically (keyboard, WebView, mic).

## Report template (copy, fill, send)

```
Build tested: 4.5.0 / newer (version if shown: ___)
15-minute path: pass / fails at step ___
P0 fails: (step + what happened + screenshot?)
P1 issues:
P2 verdicts (look / feel / content / missing):
FDX (.fdx) exported + opened OK? yes / no / no app to open it
Global search reachable via "Search all pieces"? (expected: yes on 4.5.0) yes / no
Snapshot diff / voice fingerprint / journal mode prompt OK? yes / no / didn't try
New depth sections (§4.20–4.32) tried / felt like filler:
Tools tabs (of 19) that felt broken or useless:
One thing to fix first:
```
