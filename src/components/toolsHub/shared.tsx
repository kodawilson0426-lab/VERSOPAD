/*
 * Tools hub (wiring lane W1, deepened wave 3 lane 1; wave 5 lane 1
 * adds word layers, flow & cadence, scene & voice, and tension &
 * motifs; wave 6 lane 1 adds chords & harmony, rhetoric figures,
 * and continuity checks; wave 8 lane 1 adds the Depth tab: rap
 * chains/internal density/hook, poem meter/enjambment/imagery,
 * screenplay shape, and a novel summary; wave 9 lane 1 adds
 * Goals & sessions, Themes, and Keyboard shortcuts; wave 10 lane 1
 * adds meaning search in Dictionary, stanza scheme letters in
 * Rhyme scheme, and a beat grid summary in Flow & cadence; wave 11
 * lane 1 adds a snapshot-diff section in Continuity checks, a voice
 * fingerprint section in Scene & voice, and journal mode prompts
 * in Journal prompts; wave 13 lane 1 adds word families in
 * Dictionary, a dialogue-depth section in Scene & voice, a prosody
 * section in Depth, a mood-arc section in Journal prompts, and a
 * reading-time and session-shape section in Goals & sessions;
 * wave 15 lane 1 adds sound patterns in Rhyme scheme, story themes
 * in Story structure, reflection patterns in Journal prompts, a
 * production breakdown in Depth, melody contour in Chords & harmony,
 * word company in Dictionary, and focus sessions in Goals & sessions;
 * wave 14 lane 1 adds metaphor & imagery in Rhetoric figures,
 * scene pacing in Story structure, a coverage sheet in Depth,
 * cumulative habit days in Goals & sessions, chord voicings in
 * Chords & harmony, and a register profile in Word layers;
 * wave 16 lane 1 adds point of view & tense in Continuity checks,
 * world rules in Story structure, a rhythm pattern reading in
 * Flow & cadence, and gratitude patterns in Journal prompts;
 * wave 17 lane 1 adds imagery depth in Rhetoric figures,
 * character arcs in Story structure, screenplay format in Depth,
 * letter patterns in Journal prompts, song structure in Flow &
 * cadence, and etymology in Word layers; wave 18 lane 1 adds
 * voice depth in Scene & voice, character depth in Story
 * structure, memory patterns in Journal prompts, revision colors
 * in Depth, hook reading in Flow & cadence, and idioms in
 * Dictionary) —
 * one readable sheet that gathers the writing tools that
 * already exist as engines but had no surface: dictionary search,
 * word-layer (strata) profiling, genre packs, rehearsal, rhyme
 * scheme, flow/cadence analysis at a writer-supplied BPM, poem
 * forms, knowledge lenses, story structure lenses, detected scene
 * and voice markers, writer-tagged tension with motif tracking,
 * and journal prompts. Every section reads the same documentText;
 * none of them writes to the document.
 *
 * Readability contract (Jane's rule, src/design/readability.ts):
 * every tool has a plain text name and a one-line explanation, body
 * text is never below the 14px token, colors come only from the
 * contrast-audited design tokens, controls are grouped under clear
 * headings, every tap target is at least 48dp, the sheet is a bottom
 * sheet on a phone and a side panel when wide, and motion is removed
 * under reduced-motion (toolsHub.css).
 *
 * Honesty rules: the dictionary searches the hand-authored starter
 * lexicon (src/wordlab/starterLexicon.ts — definitions, register,
 * era, and region shown with each hit, labeled single-source
 * guidance) plus words harvested from this document, which carry no
 * definition and say so. Genre packs (src/engine/genrePacks.ts) are
 * selectable and mixable here for reading and copying their
 * conventions; selecting one in this sheet changes nothing in the
 * document and locks no tool. Rehearsal (src/creative/rehearsal.ts)
 * runs cue -> recall -> reveal over this document's own lines, with
 * no score. Rhyme families here are a spelling estimate (labeled as
 * such); the editor's phonetic analyzer remains the settled source.
 * Lenses and poem forms describe, never grade, and no lens is on by
 * default. Word layers are textures, never ranks, with spelling
 * estimates and unknown origins labeled. Flow numbers rest on
 * spelling-estimated syllables and a BPM the writer supplies;
 * pocket placement is never inferred from text. Scene/voice
 * markers are detected from headings, cues, quotes, salutations,
 * and pronouns, and say they can misread. Tension is tagged by the
 * writer only. Harmony reads chords in a key the writer picks (never
 * guessed) and labels chord symbols spotted in the text as a reading
 * to check. Rhetoric hits separate shapes seen on the page from
 * candidates only the writer can confirm. Continuity estimates
 * person and tense from pronoun and verb signals with dialogue set
 * aside, and lists name spellings, repeats, and leftover markers to
 * check — it describes, never grades. Goals are writer-chosen and
 * cumulative (src/foundation/goals.ts): days only add up, pausing or
 * retiring subtracts nothing, and this sheet's plaintext store never
 * holds private-document sessions, so it says so instead of counting
 * them. Themes come from the design catalog (src/design/themes.ts);
 * picking a theme writes the shared settings store the app applies,
 * while behavior variants are previewed locally only, because no
 * settings field consumes them yet — the section labels that plainly
 * rather than pretending a preview changed the app. Meaning search
 * (src/wordlab/meaningSearch.ts) is keyword
 * matching over starter-lexicon glosses, not semantic search: the
 * headword is not indexed, each hit shows which gloss words matched
 * and how, and the sense's provenance (single-source, original
 * gloss, authored and review-due dates) rides on every card.
 * Scheme letters (src/editor/rhymeScheme.ts) letter every line
 * ending from the same spelling estimate, per stanza or continuous;
 * a letter used once means no rhyming partner yet, and no slant
 * prime is claimed from spelling alone. The beat grid summary
 * (src/music/beatGrid.ts) places one spelling-estimated syllable per
 * subdivision slot at the writer's BPM, meter, and bars per line —
 * a page-side placement map that describes open slots and
 * carry-over, never grades placement, and invents no stress.
 * Shortcuts are
 * the foundation registry's own list (src/foundation/shortcuts.ts),
 * a reference that changes no keys. The snapshot diff
 * (src/foundation/snapshotDiff.ts) compares an earlier version the
 * writer pastes here with the current text — this sheet receives no
 * snapshot store, so it never pretends to list or restore snapshots;
 * the restore view is a preview in restore direction, labeled as
 * changing nothing. Voice fingerprints
 * (src/story/voiceFingerprint.ts) read only dialogue the scene
 * detector could attribute to a named speaker; unattributed quoted
 * lines are counted and set aside, never guessed into a character,
 * and each character is compared only with their own earlier lines.
 * Journal mode prompts (src/journal/prompts.ts) rotate by date with
 * no streak, backlog, or score, and skipping is labeled as fine.
 * Word families (src/wordlab/wordFamilies.ts) are spelling-based
 * stem-plus-affix readings with confidence labels — not etymology
 * and never a correctness judgment; candidate forms are labeled
 * attested only against the word lists this sheet actually holds.
 * Dialogue depth (src/story/dialogueDepth.ts) reports surface
 * markers that can carry subtext (deflection, hedges, trailing
 * off, stated feeling beside them) and dialogue/action balance; it
 * never infers what a line really means, and unattributed quoted
 * lines are never guessed into a speaker. Prosody depth
 * (src/engine/prosodyDepth.ts) reads stress only from supplied
 * pronunciations — the slang seed at first, the bundled dictionary
 * only after the writer taps to load it, with coverage stated —
 * and never guesses stress from spelling; caesurae are punctuated
 * pauses only, and line endings name the signals behind each
 * reading. The mood arc (src/journal/moodArc.ts) arranges only
 * mood/energy marks the writer types into this sheet, because the
 * sheet receives no journal entries; entry text is never read, no
 * feeling is inferred, and the marks are not saved. Reading time
 * and session shape (src/foundation/readingStats.ts) state their
 * pace, describe sessions already counted in Goals & sessions
 * (private sessions excluded and counted as excluded), and carry
 * no streak, score, or verdict. Metaphor depth
 * (src/engine/metaphorDepth.ts) reports image fields, tenor–vehicle
 * frames, and sensory channels as candidates from authored starting
 * lexicons — literal uses count toward the image system, and the
 * figurative reading stays the writer's. Scene pacing
 * (src/story/pacingDepth.ts) measures this sheet's parts against
 * the piece's own median part, with sentence cadence and dialogue
 * share beside it and no composite pace score; intended-tempo tags
 * are the writer's, kept for this visit only, and cross-tabulated
 * against the measurements without calling either side wrong.
 * Coverage (src/screenplay/coverage.ts) is the descriptive half of
 * a coverage sheet — measured figures and labeled excerpts, the
 * writer's own Fountain synopses where they exist, and no verdict,
 * grade, or recommendation; screenplays only, like screenplay
 * depth. Habit depth (src/journal/habitDepth.ts) lays the sessions
 * already counted in Goals & sessions out as cumulative writing
 * days that only rise — no streak, quiet stretches subtract
 * nothing, private sessions are excluded and counted as excluded,
 * and no journal entry text is read because this sheet receives
 * none. Chord voicings (src/music/chordVoicing.ts) build the
 * named constructions for a chord the writer types and describe
 * notes the writer types; order is construction order, never a
 * recommendation, unavailable constructions say why, and
 * identification lists every exact candidate. Register depth
 * (src/wordlab/registerDepth.ts) counts surface signals with
 * evidence forms beside them — no formality verdict, ambiguous
 * forms excluded unless the writer opts in, and the share of words
 * carrying any signal stated so a few markers are never dressed up
 * as the whole piece. Sound patterns
 * (src/engine/soundDepth.ts) read supplied pronunciations where known
 * and label spelling estimates, with the share resting on each stated.
 * Story themes (src/story/themeDepth.ts) are writer-declared and
 * writer-tagged in this visit only — presence is never inferred from
 * cue words, which are cross-tabulated as surface evidence only.
 * Reflection patterns (src/journal/reflectionDepth.ts) count shape,
 * questions, and listed words in this piece plus entries the writer
 * pastes for this visit; no feeling is inferred and nothing is saved.
 * Production (src/screenplay/productionDepth.ts) counts locations and
 * cued cast on screenplays only, with mentions kept apart from cast
 * and no schedule, cost, or advice. Melody contour
 * (src/music/melodyDepth.ts) reads notes the writer types, spelling as
 * written, unread input listed, and every exact scale fit named with
 * none declared the key. Word company
 * (src/wordlab/collocationDepth.ts) reports table pairings and this
 * passage's own repeats with sample sizes, never a freshness verdict.
 * Focus sessions (src/foundation/focusDepth.ts) describe sessions the
 * writer logs in this visit only; unknown pauses or words stay
 * unknown, never zero, and targets are references, not debts.
 * Narrative depth (src/engine/narrativeDepth.ts) counts pronouns and
 * verb phrases with narration and quoted dialogue kept apart, and a
 * declared person/tense is compared descriptively, never as errors.
 * World rules (src/story/worldDepth.ts) are claims the writer declares
 * and tags in parts for this visit only; term hits are surface
 * evidence cross-tabulated against those tags, and a settled
 * disagreement is a place to look, never a consistency score.
 * Rhythm (src/music/rhythmDepth.ts) reads a pattern the writer types
 * at a meter and BPM they state; accent is read only where stated,
 * unread tokens are listed, and named-pattern matches are exact
 * onset sets with no claim about intent. Gratitude
 * (src/journal/gratitudeDepth.ts) counts only entries the writer
 * marks — this piece by an explicit toggle, pasted entries by their
 * mark, subjects, or method — with no score, streak, or feeling
 * inferred, and nothing saved. Imagery depth
 * (src/engine/imageryDepth.ts) counts image-lexicon words over
 * this piece's lines, with writer-added and excluded words for
 * this reading only; words the lexicon does not know stay
 * invisible and say so. Character arcs (src/story/arcDepth.ts)
 * are declared and beat-tagged by the writer in this visit only —
 * this sheet receives no arc store, position and pressure are
 * never inferred from text, and nothing is saved. Screenplay
 * format (src/screenplay/formatDepth.ts) reads columns, casing,
 * markup, and estimated pages on screenplays only, with no
 * verdict and no rewrite. Letters (src/journal/letterDepth.ts)
 * count only entries the writer marks — this piece by an explicit
 * toggle, pasted entries by their marks — with addressees and
 * kinds in the writer's own words, status never guessed, and
 * nothing saved, sent, or opened. Song structure
 * (src/music/structureDepth.ts) reads section headers in this
 * piece or a sequence the writer types; labels stay as written,
 * lengths and intensity count only where stated, and every exact
 * named-form match is listed with none declared the form.
 * Voice depth (src/engine/voiceDepth.ts) reads the whole piece's
 * speaking voice; labels come only from “Name:” line starts the
 * writer wrote, unlabelled lines stay unlabelled. Character depth
 * (src/story/characterDepth.ts) is declared and appearance-tagged
 * by the writer in this visit only — no cast store reaches this
 * sheet, presence is never read from names in the text, and
 * nothing is saved. Memory (src/journal/memoryDepth.ts) counts
 * only entries the writer marks — this piece by an explicit
 * toggle, pasted entries by their marks — with anchors, eras,
 * people, places, remembered year or age in the writer's words,
 * and nothing saved. Revision colors
 * (src/screenplay/revisionDepth.ts) read a tag layer the writer
 * applies to scenes or element ranges in this visit only, because
 * no saved revision layer reaches this sheet; screenplays only,
 * and tagging here changes no document. Hook reading
 * (src/music/hookDepth.ts) takes occurrences from sections the
 * writer labelled hook, chorus, or refrain, or blocks they paste,
 * with notes, onsets, placement, and intensity only where stated.
 * wave 19 lane 1 adds tone in Scene & voice, conflicts in Story
 * structure, dream patterns in Journal prompts, screenplay subtext
 * in Depth, energy arc in Flow & cadence, and synonym shades in
 * Dictionary. Tone (src/engine/toneDepth.ts) reads known tone
 * words, cues, targets, and a declared tone side by side.
 * Conflicts (src/story/conflictDepth.ts) are declared and
 * beat-tagged by the writer in this sheet; nothing is read from
 * the text. Dreams (src/journal/dreamDepth.ts) count only entries
 * the writer marks, with no interpretation. Subtext
 * (src/screenplay/subtextDepth.ts) maps surface signals on
 * screenplays only. Energy (src/music/energyDepth.ts) reads
 * stated marks from the piece or typed points, channel by
 * channel. Synonyms (src/wordlab/synonymDepth.ts) describe shade
 * differences inside hand-authored clusters.
 * wave 20 lane 1 adds cadence in Flow & cadence, settings in
 * Story structure, goal patterns in Journal prompts, screenplay
 * beats in Depth, flow phrasing in Flow & cadence, and antonym
 * axes in Dictionary. Cadence (src/engine/cadenceDepth.ts) reads
 * breath groups, contour, pauses, closes, and cycles, with tempo
 * only at a rate the writer supplies. Settings
 * (src/story/settingDepth.ts) are declared and visit-tagged by
 * the writer in this visit only; nothing is read from the text.
 * Goal patterns (src/journal/goalDepth.ts) count only entries
 * the writer marks — this piece by an explicit toggle, pasted
 * entries by their marks — with no score and nothing saved.
 * Beats (src/screenplay/beatDepth.ts) keep declared outline
 * beats apart from detected surface markers on screenplays
 * only, landmark windows as references, never targets. Flow
 * phrasing (src/music/flowDepth.ts) reads written breath marks,
 * density, and switches from this piece or typed bars, with
 * estimated syllables labelled. Antonyms
 * (src/wordlab/antonymDepth.ts) describe axes, poles,
 * midpoints, and traps inside a hand-authored table, plus words
 * the writer adds for this visit.
 * Idioms (src/wordlab/idiomDepth.ts) match a hand-authored table
 * plus idioms the writer adds for this visit; absence means not
 * in the table, literal readings stay flagged, and altered echoes
 * are candidates only.
 * Etymology (src/wordlab/etymologyDepth.ts) traces one typed word
 * against hand-authored tables — absence means not in the table,
 * spelling root candidates are labeled candidates — and profiles
 * this piece from strata tags with unknown and estimated shares
 * stated.
 * wave 21 lane 1 adds refrain in Flow & cadence, foreshadowing
 * in Story structure, timeline in Journal prompts, ensemble in
 * Depth, delivery in Flow & cadence, and homophones in
 * Dictionary. Refrain (src/engine/refrainDepth.ts) reads lines
 * that return in this piece or typed lines. Foreshadowing
 * (src/story/foreshadowDepth.ts) is declared and mark-tagged by
 * the writer in this visit only; nothing is read from the text.
 * Timeline (src/journal/timelineDepth.ts) counts only entries
 * the writer marks, plus this piece by an explicit toggle.
 * Ensemble (src/screenplay/ensembleDepth.ts) maps cast presence
 * on screenplays only. Delivery (src/music/deliveryDepth.ts)
 * reads stated direction from this piece or typed cues.
 * Homophones (src/wordlab/homophoneDepth.ts) describe
 * same-sound sets in a hand-authored table, plus sets the
 * writer adds for this visit.
 * wave 22 lane 1 adds motif depth in Tension & motifs,
 * subplots in Story structure, ritual patterns in Journal
 * prompts, screenplay action in Depth, and groove layers in
 * Flow & cadence. Motif (src/engine/motifDepth.ts) discovers
 * returning word families and phrases in this piece or typed
 * lines, beside motifs the writer declares for this visit.
 * Subplots (src/story/subplotDepth.ts) are declared and
 * beat-tagged by the writer in this visit only; nothing is
 * read from the text. Rituals (src/journal/ritualDepth.ts)
 * count only entries the writer marks, plus this piece by an
 * explicit toggle, with nothing saved. Action
 * (src/screenplay/actionDepth.ts) maps action blocks on
 * screenplays only. Groove (src/music/grooveDepth.ts) reads
 * stated layers from this piece or typed lines; hits, swing,
 * and offsets count only where stated.
 * wave 23 lane 1 adds symbols in Rhetoric figures, story
 * timeline in Story structure, seasons in Journal prompts,
 * locations in Depth, tempo in Flow & cadence, and suffixes
 * in Dictionary. Symbols (src/engine/symbolDepth.ts) match a
 * starting catalog against the lines; associations are
 * starting points and declared meanings are the writer's.
 * Story timeline (src/story/timelineStoryDepth.ts) is
 * declared and placed by the writer in this visit only;
 * nothing is read from the text. Seasons
 * (src/journal/seasonDepth.ts) count only entries the writer
 * marks, plus this piece by an explicit toggle, with
 * declared seasons beside calendar seasons. Locations
 * (src/screenplay/locationDepth.ts) read place names as
 * written on screenplays only; similar names are listed,
 * never merged. Tempo (src/music/tempoDepth.ts) reads stated
 * speeds from this piece or typed points; unread input is
 * listed. Suffixes (src/wordlab/suffixDepth.ts) count
 * endings from spelling against a hand-authored catalog,
 * with unresolved readings left unresolved.
 * wave 24 lane 1 adds allusions in Rhetoric figures,
 * endings in Story structure, energy marks in Journal
 * prompts, screenplay opening in Depth, bridge in Flow &
 * cadence, and roots in Dictionary. Allusions
 * (src/engine/allusionDepth.ts) match a starting catalog
 * against the lines; a candidate is a name on the page,
 * associations are starting points, and declared
 * borrowings are the writer's. Endings
 * (src/story/endingDepth.ts) are declared and beat-tagged
 * by the writer in this visit only; nothing is read from
 * the text and nothing is saved. Energy marks
 * (src/journal/energyJournalDepth.ts) count only marks
 * the writer states — this piece by an explicit toggle,
 * past marks added by hand — with entry text unread, no
 * feeling inferred, and nothing saved. Opening
 * (src/screenplay/openingDepth.ts) reads the front of the
 * script on screenplays only, markers as surface shapes
 * and windows as measuring frames. Bridge
 * (src/music/bridgeDepth.ts) reads sections the writer
 * labelled bridge or middle eight, in this piece or typed;
 * lengths and harmony count only where stated. Roots
 * (src/wordlab/rootDepth.ts) read present-day spelling
 * against a hand-authored catalog, with unresolved kinds
 * left unresolved and no word history claimed.
 * wave 25 lane 1 adds paradoxes in Rhetoric figures,
 * reveals in Story structure, place marks in Journal
 * prompts, screenplay transitions in Depth, intro in
 * Flow & cadence, and compounds in Dictionary. Paradoxes
 * (src/engine/paradoxDepth.ts) match a starting catalog
 * against the lines; both poles standing is a surface
 * reading, and declared tensions are the writer's.
 * Reveals (src/story/revealDepth.ts) are declared and
 * beat-tagged by the writer in this visit only; nothing
 * is read from the text and nothing is saved. Place marks
 * (src/journal/placeDepth.ts) count only marks the writer
 * states — this piece by an explicit toggle, past marks
 * added by hand — with entry text unread, no location
 * used, and nothing saved. Transitions
 * (src/screenplay/transitionDepth.ts) read stated
 * transition elements and plain scene joints on
 * screenplays only, mentions in action kept apart. Intro
 * (src/music/introDepth.ts) reads sections the writer
 * labelled intro, opening, or introduction, in this piece
 * or typed; lengths and harmony count only where stated.
 * Compounds (src/wordlab/compoundDepth.ts) read
 * present-day spelling against a hand-authored catalog,
 * with lookalikes left whole and unresolved readings
 * left unresolved.
 * wave 26 lane 1 adds irony in Rhetoric figures,
 * openings in Story structure, people marks in Journal
 * prompts, screenplay montages in Depth, outro in
 * Flow & cadence, and blends in Dictionary. Irony
 * (src/engine/ironyDepth.ts) matches a starting catalog
 * against the lines; every moment is a candidate with
 * its plain reading beside it, and declared gaps are
 * the writer's. Openings (src/story/openingStoryDepth.ts)
 * are declared and beat-tagged by the writer in this
 * visit only; nothing is read from the text and nothing
 * is saved. People marks (src/journal/peopleDepth.ts)
 * count only marks the writer states — this piece by an
 * explicit toggle, past marks added by hand — with entry
 * text unread for names, labels never merged, and
 * nothing saved. Montages (src/screenplay/montageDepth.ts)
 * read declared compressed sequences and their shots on
 * screenplays only, mentions in action kept apart.
 * Outro (src/music/outroDepth.ts) reads sections the
 * writer labelled outro, ending, or finale, in this
 * piece or typed; lengths and harmony count only where
 * stated. Blends (src/wordlab/blendDepth.ts) read
 * present-day spelling against a hand-authored catalog,
 * with lookalikes left whole and unresolved readings
 * left unresolved.
 * wave 27 lane 1 adds hyperbole in Rhetoric figures,
 * climaxes in Story structure, weather marks in Journal
 * prompts, screenplay camera in Depth, chorus in
 * Flow & cadence, and prefixes in Dictionary. Hyperbole
 * (src/engine/hyperboleDepth.ts) matches a starting catalog
 * against the lines; every instance is a candidate with
 * its plain reading beside it, stated numbers are named
 * by value and band only, and declared stretches are the
 * writer's. Climaxes (src/story/climaxDepth.ts) are
 * declared and beat-tagged by the writer in this visit
 * only; nothing is read from the text and nothing is
 * saved. Weather marks (src/journal/weatherDepth.ts)
 * count only marks the writer states — this piece by an
 * explicit toggle, past marks added by hand — with entry
 * text unread for weather, no location used, stated
 * temperatures kept in their stated unit, and nothing
 * saved. Camera (src/screenplay/cameraDepth.ts) reads
 * camera wording in action, transition, and centred
 * elements on screenplays only, dialogue never scanned.
 * Chorus (src/music/chorusDepth.ts) reads sections the
 * writer labelled chorus, in this piece or typed, with
 * hook and refrain counted beside it, never folded in;
 * lengths and harmony count only where stated. Prefixes
 * (src/wordlab/prefixDepth.ts) read present-day spelling
 * against a hand-authored catalog, with lookalikes left
 * whole and homographic senses left open.
 * wave 28 lane 1 adds euphemisms in Rhetoric figures,
 * backstory in Story structure, sleep marks in Journal
 * prompts, screenplay sound in Depth, verses in
 * Flow & cadence, and abbreviations in Dictionary.
 * Euphemisms (src/engine/euphemismDepth.ts) match a
 * starting catalog against the lines; every instance is
 * a candidate with its other account beside it, bands
 * are counted and sequenced and never averaged, and
 * declared instances are the writer's. Backstory
 * (src/story/backstoryDepth.ts) is declared and
 * beat-tagged by the writer in this visit only; nothing
 * is read from the text and nothing is saved. Sleep
 * marks (src/journal/sleepDepth.ts) count only marks
 * the writer states — this piece by an explicit toggle,
 * past marks added by hand — with entry text unread
 * for sleep, durations never worked out from clock
 * times, and nothing saved. Screenplay sound
 * (src/screenplay/soundDepth.ts) reads sound wording
 * in action and centred elements on screenplays only,
 * dialogue and transitions never scanned. Verses
 * (src/music/verseDepth.ts) read sections the writer
 * labelled verse, in this piece or typed, with
 * chorus-like kinds counted beside it, never folded
 * in; lengths and harmony count only where stated.
 * Abbreviations (src/wordlab/abbreviationDepth.ts)
 * read shortened forms against a hand-authored
 * catalog, with unlisted letter sequences left
 * unclassified and every ambiguous candidate open.
 * wave 29 lane 1 adds personification in Rhetoric
 * figures, mysteries in Story structure, food marks
 * in Journal prompts, screenplay lighting in Depth,
 * pre-choruses in Flow & cadence, and numbers in
 * Dictionary. Personification
 * (src/engine/personificationDepth.ts) matches a
 * starting catalog against the lines; every instance
 * is a candidate with its plain account beside it,
 * and declared lendings are the writer's. Mysteries
 * (src/story/mysteryDepth.ts) are declared and
 * beat-tagged by the writer in this visit only;
 * nothing is read from the text, the true answer is
 * whatever the writer files, and nothing is saved.
 * Food marks (src/journal/foodDepth.ts) count only
 * marks the writer states — this piece by an explicit
 * toggle, past marks added by hand — with entry text
 * unread for food, occasions never inferred, and
 * nothing saved. Screenplay lighting
 * (src/screenplay/lightingDepth.ts) reads lighting
 * wording in action and centred elements on
 * screenplays only, dialogue and transitions never
 * scanned. Pre-choruses (src/music/prechorusDepth.ts)
 * read sections the writer labelled pre-chorus or
 * build-up to chorus, in this piece or typed, with
 * verse, chorus, and build counted beside it, never
 * folded in; lengths and harmony count only where
 * stated. Numbers (src/wordlab/numberDepth.ts) read
 * number wording against a hand-authored catalog,
 * with ambiguous forms left open as candidates and
 * values claimed only where construction settles them.
 * wave 30 lane 1 adds similes in Rhetoric figures,
 * romances in Story structure, movement marks in
 * Journal prompts, screenplay costume in Depth,
 * post-choruses in Flow & cadence, and colors in
 * Dictionary. Similes (src/engine/simileDepth.ts)
 * match a starting catalog against the lines; every
 * instance is a candidate with its plain reading
 * beside it, literal like/as uses are fenced and
 * named, and declared comparisons are the writer's.
 * Romances (src/story/romanceDepth.ts) are declared
 * and beat-tagged by the writer in this visit only;
 * nothing is read from the text, no endpoint is
 * treated as the one a connection travels toward,
 * and nothing is saved. Movement marks
 * (src/journal/movementDepth.ts) count only marks
 * the writer states — this piece by an explicit
 * toggle, past marks added by hand — with entry
 * text unread for movement, the three namespaces
 * kept apart, and nothing saved. Screenplay costume
 * (src/screenplay/costumeDepth.ts) reads costume
 * wording in action and centred elements on
 * screenplays only, dialogue and transitions never
 * scanned. Post-choruses
 * (src/music/postchorusDepth.ts) read sections the
 * writer labelled post-chorus, in this piece or
 * typed, with chorus, hook, and refrain counted
 * beside it, never folded in; lengths and harmony
 * count only where stated. Colors
 * (src/wordlab/colorDepth.ts) read color wording
 * against a hand-authored catalog, with ambiguous
 * spellings left open as candidates and no swatch
 * value claimed for any word.
 * wave 31 lane 1 adds apostrophes in Rhetoric figures,
 * horrors in Story structure, work marks in Journal
 * prompts, screenplay props in Depth, drops in Flow &
 * cadence, and time words in Dictionary. Apostrophes
 * (src/engine/apostropheDepth.ts) match a starting
 * catalog against the lines; every instance is a
 * candidate with its plain reading beside it, question
 * reasons are named, and declared addresses are the
 * writer's. Horrors (src/story/horrorDepth.ts) are
 * declared and beat-tagged by the writer in this visit
 * only; nothing is read from the text, whether the
 * threat is real stays as filed, and nothing is saved.
 * Work marks (src/journal/workDepth.ts) count only
 * marks the writer states — this piece by an explicit
 * toggle, past marks added by hand — with entry text
 * unread for work, durations and clock times kept
 * exactly as stated and never worked out from one
 * another, and nothing saved. Screenplay props
 * (src/screenplay/propDepth.ts) read object wording
 * in action and centred elements on screenplays only,
 * dialogue and transitions never scanned. Drops
 * (src/music/dropDepth.ts) read sections the writer
 * labelled drop, in this piece or typed, with build,
 * breakdown, and chorus counted beside it, never
 * folded in; lengths and harmony count only where
 * stated. Time words (src/wordlab/timeDepth.ts) read
 * time wording against a hand-authored catalog, with
 * ambiguous spellings left open as candidates, slash
 * dates keeping their order open, and scale figures
 * stated as neighborhoods.
 * wave 32 lane 1 adds anaphora in Rhetoric figures,
 * comedy in Story structure, social marks in Journal
 * prompts, screenplay vehicles in Depth, builds in
 * Flow & cadence, and place words in Dictionary, each
 * section compact (at most 110 lines) with honest
 * labeled copy. Anaphora (src/engine/anaphoraDepth.ts)
 * reads exact-word repetition arrangements with each
 * plain counter-reading beside it, never as intent.
 * Comedy (src/story/comedyDepth.ts) is declared and
 * beat-tagged by the writer in this visit only;
 * nothing is read from the text, no funniness is
 * judged, and nothing is saved. Social marks
 * (src/journal/socialDepth.ts) count only marks the
 * writer states — this piece by an explicit toggle,
 * past marks added by hand — with entry text unread
 * for company, solo counted like any form, and
 * nothing saved. Screenplay vehicles
 * (src/screenplay/vehicleDepth.ts) read vehicle
 * wording in action and centred elements on
 * screenplays only, dialogue and sluglines never
 * scanned. Builds (src/music/buildDepth.ts) read
 * sections the writer labelled build, in this piece
 * or typed, with pre-chorus, drop, and chorus counted
 * beside them, never folded in; lengths and harmony
 * count only where stated. Place words
 * (src/wordlab/placeWordDepth.ts) read place wording
 * against a hand-authored catalog, with ambiguous
 * spellings and proper-name candidates left open.
 * wave 33 lane 1 adds chiasmus in Rhetoric figures,
 * quests in Story structure, home marks in Journal
 * prompts, screenplay animals in Depth, breakdowns in
 * Flow & cadence, and body words in Dictionary, each
 * section compact (at most 110 lines) with honest
 * labeled copy. Chiasmus (src/engine/chiasmusDepth.ts)
 * reads exact-word arrangements with each plain
 * counter-reading beside it, never as intent, and no
 * score exists. Quests (src/story/questDepth.ts) are
 * declared and beat-tagged by the writer in this visit
 * only; nothing is read from the text, no quest is
 * graded, and nothing is saved. Home marks
 * (src/journal/homeDepth.ts) count only marks the
 * writer states — this piece by an explicit toggle,
 * past marks added by hand — with entry text never
 * scanned, private entries counted by existence only,
 * no location or address ever asked for, and nothing
 * saved. Screenplay animals
 * (src/screenplay/animalDepth.ts) read animal wording
 * in action and centred elements on screenplays only,
 * dialogue and sluglines never scanned, and page
 * counts are estimates. Breakdowns
 * (src/music/breakdownDepth.ts) read sections the
 * writer labelled breakdown, in this piece or typed;
 * only labeled breakdowns count, and what is unstated
 * stays unstated. Body words
 * (src/wordlab/bodyDepth.ts) read body wording against
 * a hand-authored catalog, with ambiguous readings
 * left open and no health reading ever.
 * Every button does the thing its
 * label says; copying reports back whether it worked.
 */

/* Shared ToolsHub helpers (binder split): declarations used by
 * more than one tab, moved verbatim from ToolsHub.tsx. The long
 * honesty/readability contract above still governs every tab. */

import { memo } from "react";
import type { JSX } from "react";

/** Copy with an honest result the caller can show. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (!navigator.clipboard?.writeText) return false;
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export const SectionHeading = memo(function SectionHeading(props: { title: string; explanation: string }): JSX.Element {
  return (
    <div className="vp-tools-heading">
      <h3 className="vp-tools-heading__title">{props.title}</h3>
      <p className="vp-tools-heading__text">{props.explanation}</p>
    </div>
  );
});

export function harvestDocumentWords(text: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const match of text.toLowerCase().matchAll(/[a-z][a-z']*/g)) {
    const word = match[0].replace(/'+$/, "");
    if (word.length < 2) continue;
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return counts;
}

export function localDateKey(now: Date): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

/* ------------------------------------------------------------------ */
/* Shared document parts (strata / tension / motifs)                   */
/* ------------------------------------------------------------------ */

/**
 * The new wave-5 sections all read the same documentText the rest of
 * the hub receives. A "part" is a headed section when the piece has
 * headers ([Chorus], ## Chapter 2, INT. KITCHEN - NIGHT, a bare
 * "Verse 2" line), otherwise a blank-line paragraph. Part ids carry
 * their number ("Part 3 · Chorus") so engine summaries that name a
 * section by id stay readable. Nothing here writes to the document.
 */

export interface DocPart {
  id: string;
  label: string;
  text: string;
  startLine: number;
}

export const PERFORMANCE_TOKEN_WORDS: ReadonlySet<string> = new Set([
  "breath", "pause", "long-pause", "emphasis", "flat", "push", "hold",
  "whisper", "shout", "pitch-up", "pitch-down", "stop", "deadpan",
]);

export function headerLabel(line: string): string | null {
  const trimmed = line.trim();
  if (trimmed === "") return null;
  const bracket = /^\[([^\]]{1,80})\]$/.exec(trimmed);
  if (bracket) {
    const label = bracket[1].trim();
    // A lone [breath] is a performance mark, not a section header.
    if (PERFORMANCE_TOKEN_WORDS.has(label.toLowerCase())) return null;
    return label;
  }
  const markdown = /^#{1,6}\s+(.+)$/.exec(trimmed);
  if (markdown) return markdown[1].trim();
  if (/^(INT\.|EXT\.|INT\.\/EXT\.|EXT\.\/INT\.|EST\.|I\/E\.)\s+\S/i.test(trimmed)) {
    return trimmed;
  }
  if (/^(verse|chorus|hook|pre-chorus|post-chorus|bridge|intro|outro|refrain|scene|chapter|act|part|stanza|letter|monologue|dialogue|ad-libs?)(\s+\d+)?\s*:?$/i.test(trimmed)) {
    return trimmed.replace(/:$/, "");
  }
  return null;
}

export function documentParts(text: string): DocPart[] {
  const lines = text.split(/\r\n|\r|\n/);
  const hasHeaders = lines.some((line) => headerLabel(line) !== null);
  const groups: { label: string; startLine: number; lines: string[] }[] = [];
  let current: { label: string; startLine: number; lines: string[] } | null = null;

  lines.forEach((line, index) => {
    const label = hasHeaders ? headerLabel(line) : null;
    if (label !== null) {
      current = { label, startLine: index, lines: [] };
      groups.push(current);
      return;
    }
    if (!hasHeaders && line.trim() === "") {
      current = null;
      return;
    }
    if (current === null) {
      current = {
        label: hasHeaders ? "Opening" : "",
        startLine: index,
        lines: [],
      };
      groups.push(current);
    }
    current.lines.push(line);
  });

  return groups
    .map((group) => ({
      label: group.label,
      text: group.lines.join("\n").trim(),
      startLine: group.startLine,
    }))
    .filter((group) => group.text !== "")
    .map((group, index) => ({
      id: group.label === ""
        ? `Part ${index + 1}`
        : `Part ${index + 1} · ${group.label}`,
      label: group.label === "" ? `Part ${index + 1}` : group.label,
      text: group.text,
      startLine: group.startLine,
    }));
}

export function snippetOf(text: string, max = 90): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max)}…` : flat;
}

export function formatNumber(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "not measured";
  }
  return Number.isInteger(value) ? String(value) : value.toFixed(digits);
}

export const StatCard = memo(function StatCard(props: { name: string; value: string; explanation: string }): JSX.Element {
  return (
    <div className="vp-tools-stat">
      <span className="vp-tools-stat__name">{props.name}</span>
      <span className="vp-tools-stat__value">{props.value}</span>
      <span className="vp-tools-stat__text">{props.explanation}</span>
    </div>
  );
});

/** A bar that always travels with its number in text beside it. */
export const PercentBar = memo(function PercentBar(props: { percent: number; label: string }): JSX.Element {
  const clamped = Math.min(100, Math.max(0, props.percent));
  return (
    <div
      className="vp-tools-progress"
      role="progressbar"
      aria-label={props.label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
    >
      <div className="vp-tools-progress__fill" style={{ width: `${clamped}%` }} />
    </div>
  );
});

export function voiceSlug(name: string): string {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return slug === "" ? "voice" : `voice-${slug}`;
}

/* ------------------------------------------------------------------ */
/* Continuity checks (wave 6)                                          */
/* ------------------------------------------------------------------ */

/**
 * Continuity checks over the document text alone: narrative person
 * and tense estimated per part (src/story/continuity.ts signal
 * reader, quoted dialogue set aside), where those estimates change
 * between parts, capitalized names and near-spellings that may be
 * one name drifting, exact repeated lines, leftover placeholder
 * markers, and unbalanced quotes or brackets. Every item is a
 * thing to check, labeled as an estimate or candidate — a shift or
 * repeat may be deliberate, and nothing here grades the writing.
 * The structured codex/timeline continuity report needs scene and
 * entity records this sheet does not receive, so it is not faked.
 */

export const PERSON_LABELS: Record<string, string> = {
  first: "First person (I / we)",
  second: "Second person (you)",
  third: "Third person (he / she / they)",
  mixed: "Mixed — signals point more than one way",
  inconclusive: "Not enough signal to read",
};

export const TENSE_LABELS: Record<string, string> = {
  past: "Past tense",
  present: "Present tense",
  future: "Future tense",
  mixed: "Mixed — signals point more than one way",
  inconclusive: "Not enough signal to read",
};

export function editDistance(a: string, b: string): number {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) rows[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      rows[i][j] = Math.min(
        rows[i - 1][j] + 1,
        rows[i][j - 1] + 1,
        rows[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
  }
  return rows[a.length][b.length];
}

export function percentText(fraction: number): string {
  return `${Math.round(Math.min(1, Math.max(0, fraction)) * 100)}%`;
}

export function countWordsIn(text: string): number {
  return text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu)?.length ?? 0;
}

/* ------------------------------------------------------------------ */
/* Wave 15: sound / story themes / reflection / production / melody / */
/* collocation / focus sections                                       */
/* ------------------------------------------------------------------ */

/**
 * Wave 15 lane 1 surfaces seven depth engines that had no sheet
 * reading yet. Each section describes and never grades, labels what
 * it estimated, and keeps writer-entered material (story themes and
 * tags, pasted reflection entries, typed melody notes, logged focus
 * sessions) in this visit only, because this sheet receives no store
 * for any of them — it says so rather than pretending to save.
 */

export const WAVE15_ROW_CAP = 12;

export function wave15Copy(
  text: string,
  done: string,
  setStatus: (value: string) => void,
): void {
  void copyText(text).then((ok) =>
    setStatus(ok ? done : "Copy did not work on this device. The reading is on this card to read."));
}

/* ------------------------------------------------------------------ */
/* Wave 16 lane 1: narrative / world / rhythm / gratitude sections     */
/* ------------------------------------------------------------------ */

export const WAVE16_ROW_CAP = 12;

export function wave16Copy(
  text: string,
  done: string,
  setStatus: (value: string) => void,
): void {
  void copyText(text).then((ok) =>
    setStatus(ok ? done : "Copy did not work on this device. The reading is on this card to read."));
}

/* ------------------------------------------------------------------ */
/* Wave 17 lane 1: imagery / arc / format / letter / structure /      */
/* etymology sections                                                  */
/* ------------------------------------------------------------------ */

/**
 * Imagery (src/engine/imageryDepth.ts) counts image-lexicon words
 * over this piece's lines; a word the lexicon does not know stays
 * invisible unless the writer adds it here. Character arcs
 * (src/story/arcDepth.ts) and letters (src/journal/letterDepth.ts)
 * are declared by the writer in this visit only — this sheet
 * receives no arc store and no journal entries, position and
 * letter marks are never inferred from text, and nothing is saved.
 * Screenplay format (src/screenplay/formatDepth.ts) runs only on
 * screenplays, like coverage and production. Song structure
 * (src/music/structureDepth.ts) reads section headers in this
 * piece or a sequence the writer types; lengths and intensity
 * count only where stated. Etymology
 * (src/wordlab/etymologyDepth.ts) reads one typed word against
 * hand-authored tables and profiles this piece from strata tags,
 * with unknown and estimated shares stated. Every reading
 * describes; none grades. Explanations stay within the 110-char
 * readability budget; longer honesty notes ride as plain notes.
 */

export const WAVE17_ROW_CAP = 12;

export function Wave17Choices<T extends string>(props: {
  label: string;
  options: readonly { id: T; name: string; explanation: string }[];
  value: T;
  onPick: (id: T) => void;
}): JSX.Element {
  return (
    <div className="vp-tools-field">
      <span className="vp-tools-label">{props.label}</span>
      <div className="vp-tools-choices" role="group" aria-label={props.label}>
        {props.options.map((option) => (
          <button
            key={option.id}
            type="button"
            className="vp-tools-choice"
            aria-pressed={props.value === option.id}
            onClick={() => props.onPick(option.id)}
          >
            <span className="vp-tools-choice__name">{option.name}</span>
            <span className="vp-tools-choice__text">{option.explanation}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export const Wave17TextField = memo(function Wave17TextField(props: {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  type?: string;
  onChange: (value: string) => void;
}): JSX.Element {
  return (
    <div className="vp-tools-field">
      <label className="vp-tools-label" htmlFor={props.id}>{props.label}</label>
      <input
        id={props.id}
        className="vp-tools-input"
        type={props.type ?? "text"}
        value={props.value}
        placeholder={props.placeholder}
        autoComplete="off"
        onChange={(event) => props.onChange(event.target.value)}
      />
    </div>
  );
});

export function Wave17Select<T extends string>(props: {
  id: string;
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}): JSX.Element {
  return (
    <div className="vp-tools-field">
      <label className="vp-tools-label" htmlFor={props.id}>{props.label}</label>
      <select
        id={props.id}
        className="vp-tools-input"
        value={props.value}
        onChange={(event) => props.onChange(event.target.value as T)}
      >
        {props.options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </div>
  );
}

export const Wave17Chips = memo(function Wave17Chips(props: {
  label: string;
  items: readonly string[];
  emptyText: string;
}): JSX.Element {
  if (props.items.length === 0) {
    return <p className="vp-tools-note">{props.label}: {props.emptyText}</p>;
  }
  const shown = props.items.slice(0, 24);
  return (
    <div className="vp-tools-field">
      <span className="vp-tools-label">{props.label}</span>
      <div className="vp-tools-chiprow">
        {shown.map((item, index) => (
          <span key={`${item}-${index}`} className="vp-tools-tag">{item}</span>
        ))}
      </div>
      {props.items.length > shown.length && (
        <p className="vp-tools-note">
          {props.items.length - shown.length} more not shown here.
        </p>
      )}
    </div>
  );
});

export function wave17Words(raw: string): string[] {
  return raw.split(",").map((word) => word.trim()).filter(Boolean);
}

export function wave17Share(fraction: number): string {
  return percentText(fraction);
}

/* ------------------------------------------------------------------ */
/* Wave 18: voice / character / memory / revision / hook / idiom       */
/* ------------------------------------------------------------------ */

/**
 * Voice depth reads this piece's lines, taking a voice label only
 * from a “Name:” line start the writer wrote. Character depth,
 * memory patterns, and revision colors are declared, marked, or
 * tagged by the writer in this visit only — this sheet receives no
 * cast store, no journal entries, and no saved revision layer, so
 * presence, memory marks, and draft colors are never inferred
 * from text and nothing is saved. Hook reading takes occurrences
 * from sections labelled hook, chorus, or refrain, or blocks the
 * writer pastes; notes, onsets, placement, and intensity count
 * only where stated. Idioms match a hand-authored table plus
 * idioms the writer adds for this visit; absence means not in the
 * table. Every reading describes; none grades. Explanations stay
 * within the 110-char readability budget; longer honesty notes
 * ride as plain notes.
 */

export const WAVE18_ROW_CAP = 12;

export const WAVE18_LINE_CAP = 1500;

export function wave18Num(raw: string): number | undefined {
  if (raw.trim() === "") return undefined;
  const value = Number(raw);
  return Number.isFinite(value) ? value : undefined;
}

export function wave18Toggle(props: {
  label: string;
  text: string;
  pressed: boolean;
  onToggle: () => void;
}): JSX.Element {
  return (
    <div className="vp-tools-choices" role="group" aria-label={props.label}>
      <button
        type="button"
        className="vp-tools-choice"
        aria-pressed={props.pressed}
        onClick={props.onToggle}
      >
        <span className="vp-tools-choice__name">
          {props.label}: {props.pressed ? "on" : "off"}
        </span>
        <span className="vp-tools-choice__text">{props.text}</span>
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Wave 19: tone / conflict / dream / subtext / energy / synonym       */
/* ------------------------------------------------------------------ */

export const WAVE19_ROW_CAP = 24;

export const Wave19Rows = memo(function Wave19Rows(props: {
  title: string;
  explanation: string;
  rows: readonly { name: string; text: string }[];
  emptyText: string;
}): JSX.Element {
  const shown = props.rows.slice(0, WAVE19_ROW_CAP);
  return (
    <>
      <SectionHeading title={props.title} explanation={props.explanation} />
      {shown.length === 0 ? (
        <p className="vp-tools-note">{props.emptyText}</p>
      ) : (
        <ul className="vp-tools-list">
          {shown.map((row, index) => (
            <li key={`${row.name}-${index}`} className="vp-tools-row">
              <div className="vp-tools-row__main">
                <span className="vp-tools-row__name">{row.name}</span>
                <span className="vp-tools-row__text">{row.text}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
      {props.rows.length > shown.length && (
        <p className="vp-tools-note">
          {props.rows.length - shown.length} more rows are counted above
          but not listed here.
        </p>
      )}
    </>
  );
});

export const Wave19TextArea = memo(function Wave19TextArea(props: {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
}): JSX.Element {
  return (
    <div className="vp-tools-field">
      <label className="vp-tools-label" htmlFor={props.id}>{props.label}</label>
      <textarea
        id={props.id}
        className="vp-tools-input vp-tools-textarea"
        value={props.value}
        placeholder={props.placeholder}
        autoComplete="off"
        onChange={(event) => props.onChange(event.target.value)}
      />
    </div>
  );
});

export function wave19NumText(value: number | null | undefined): string {
  return value === null || value === undefined ? "not stated" : formatNumber(value, 2);
}

/* ---------------- Wave 32: compact sections (each ≤110 lines) ---------------- */

export const Wave32Rows = memo(function Wave32Rows(props: {
  label: string;
  rows: readonly { name: string; text: string }[];
  empty: string;
}): JSX.Element {
  const shown = props.rows.slice(0, 12);
  return (
    <div className="vp-tools-stack">
      <span className="vp-tools-label">{props.label}</span>
      {shown.length === 0 ? (
        <p className="vp-tools-note">{props.empty}</p>
      ) : (
        <ul className="vp-tools-list">
          {shown.map((row, index) => (
            <li key={`${row.name}-${index}`} className="vp-tools-row vp-tools-row--stack">
              <span className="vp-tools-row__name">{row.name}</span>
              <span className="vp-tools-row__text">{row.text}</span>
            </li>
          ))}
        </ul>
      )}
      {props.rows.length > shown.length && (
        <p className="vp-tools-note">
          {props.rows.length - shown.length} more not shown here.
        </p>
      )}
    </div>
  );
});
