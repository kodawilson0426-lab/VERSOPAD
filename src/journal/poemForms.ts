/*
 * VersoPad poem forms (M13, lane 6) — pure data + pure analysis, no I/O.
 *
 * A form here is a *lens*, never a grade (docs/detailed/B-m12-m13.md
 * §2.1 M13-02, §4.0.2): the engine describes how a draft sits next to
 * one tradition's usual shape ("line 9: 11 syllables, guide expects
 * 10") and stops there. It never auto-corrects, never scores, and
 * free verse / prose / spoken-word / rap guides produce no deviation
 * notes at all. Every form carries its tradition, its assumptions and
 * where it may not apply (the Why contract), in original wording.
 *
 * Syllable counting is injectable: the coordinator can pass the
 * contract estimator (native/bridge estimateSyllables) or a
 * dictionary-backed counter. The built-in default is the same
 * vowel-group heuristic family and is labeled estimated wherever a
 * count surfaces. Rhyme keys are likewise injectable; the default is
 * a spelling-based estimate (last vowel group of the end word), so
 * scheme notes are descriptive, not phonetic truth.
 */

export type SyllableExpectation = number | { min: number; max: number };

export type RefrainKind =
  | "villanelle"
  | "pantoum"
  | "blues-repeat"
  | "ghazal-radif"
  | "sestina-rotation";

export interface PoemFormWhy {
  tradition: string;
  assumptions: string;
  whereItMayNotApply: string;
}

export interface PoemForm {
  id: string;
  name: string;
  /** Origin tradition / cultural context, original wording. */
  tradition: string;
  era: string;
  summary: string;
  /** What the guide counts. "none" = no fixed shape is checked. */
  unit: "syllables" | "lines" | "none";
  /** Honesty note about the counted unit (e.g. morae vs syllables). */
  unitNote?: string;
  expectedLines?: { min: number; max?: number };
  /** Exact stanza sizes, e.g. villanelle [3,3,3,3,3,4]. */
  stanzaPattern?: readonly number[];
  /** Every stanza usually has this many lines (ballad, blues, pantoum). */
  repeatingStanza?: number;
  syllablePattern?: readonly SyllableExpectation[];
  /** Pattern restarts each stanza (ballad) or each line (blank verse). */
  syllablePatternRepeats?: boolean;
  /** Rhyme scheme letters, e.g. "ABABCDCDEFEFGG". */
  scheme?: string;
  /** Scheme restarts each stanza (ballad ABCB, blues AAB). */
  schemeRepeatsPerStanza?: boolean;
  refrainKind?: RefrainKind;
  /** Plain-language list of what the guide looks at. */
  checks: readonly string[];
  /** Common, legitimate variations — shown so deviation reads as choice. */
  variations: readonly string[];
  why: PoemFormWhy;
}

const why = (
  tradition: string,
  assumptions: string,
  whereItMayNotApply: string,
): PoemFormWhy => ({ tradition, assumptions, whereItMayNotApply });

export const POEM_FORMS: readonly PoemForm[] = [
  {
    id: "sonnet-shakespearean",
    name: "Sonnet (Shakespearean)",
    tradition: "English Renaissance sonnet tradition",
    era: "16th–17th century, still in use",
    summary:
      "Fourteen lines: three quatrains that build an argument and a closing couplet that turns or lands it.",
    unit: "syllables",
    expectedLines: { min: 14, max: 14 },
    stanzaPattern: [4, 4, 4, 2],
    syllablePattern: [{ min: 9, max: 11 }],
    syllablePatternRepeats: true,
    scheme: "ABABCDCDEFEFGG",
    checks: ["14 lines", "quatrain/couplet grouping", "about 10 syllables a line", "ABAB CDCD EFEF GG rhyme"],
    variations: [
      "Many modern sonnets keep 14 lines and drop strict meter or rhyme.",
      "A feminine ending (an extra unstressed syllable) is a long-standing variation.",
    ],
    why: why(
      "The English sonnet as practiced in the Renaissance and after.",
      "Assumes syllable-counted English lines and end-rhyme as the organizing sound.",
      "Accentual, unrhymed, or 14-line prose sonnets follow other, equally established practices.",
    ),
  },
  {
    id: "sonnet-petrarchan",
    name: "Sonnet (Petrarchan)",
    tradition: "Italian sonnet tradition, carried into English",
    era: "14th century onward",
    summary:
      "Fourteen lines split into an octave that poses a situation and a sestet that responds to it.",
    unit: "syllables",
    expectedLines: { min: 14, max: 14 },
    stanzaPattern: [8, 6],
    syllablePattern: [{ min: 9, max: 11 }],
    syllablePatternRepeats: true,
    scheme: "ABBAABBACDECDE",
    checks: ["14 lines", "octave + sestet grouping", "about 10 syllables a line", "ABBAABBA CDECDE rhyme"],
    variations: [
      "The sestet also commonly runs CDCDCD; this guide shows one common pattern.",
      "The turn (volta) often lands at line 9, but poets place it elsewhere.",
    ],
    why: why(
      "The Italian sonnet shape associated with Petrarch and his successors.",
      "Assumes the octave/sestet split carries the poem's turn.",
      "English-language practice often blends this with the Shakespearean grouping.",
    ),
  },
  {
    id: "sonnet-spenserian",
    name: "Sonnet (Spenserian)",
    tradition: "English Renaissance sonnet tradition",
    era: "16th century onward",
    summary:
      "Fourteen lines whose rhymes interlock, each quatrain handing a rhyme to the next.",
    unit: "syllables",
    expectedLines: { min: 14, max: 14 },
    stanzaPattern: [4, 4, 4, 2],
    syllablePattern: [{ min: 9, max: 11 }],
    syllablePatternRepeats: true,
    scheme: "ABABBCBCCDCDEE",
    checks: ["14 lines", "interlocking ABAB BCBC CDCD EE rhyme", "about 10 syllables a line"],
    variations: ["The interlock is the signature; meter is often loosened in modern use."],
    why: why(
      "The linked-rhyme sonnet associated with Edmund Spenser's sequence.",
      "Assumes rhyme linkage, not stanza breaks, carries the poem forward.",
      "If the linkage is not the point, the Shakespearean guide may describe the draft better.",
    ),
  },
  {
    id: "haiku",
    name: "Haiku",
    tradition: "Japanese short-form tradition; English-language adaptation",
    era: "17th century onward in Japan; global since the 20th",
    summary:
      "A very short poem, often a seasonal image and a cut between two parts. The English guide counts 5-7-5 syllables.",
    unit: "syllables",
    unitNote:
      "Japanese haiku count morae (sound units), not syllables. The 5-7-5 syllable shape is one English-language adaptation, not the definition of the form; many English haiku are shorter.",
    expectedLines: { min: 3, max: 3 },
    stanzaPattern: [3],
    syllablePattern: [5, 7, 5],
    checks: ["3 lines", "5-7-5 syllables (English adaptation)"],
    variations: [
      "One-line and two-line haiku are established in English practice.",
      "A season word and a cutting word are central in the Japanese tradition and optional in many English ones.",
    ],
    why: why(
      "Haiku as adapted into English syllable counting.",
      "Assumes the 5-7-5 syllable frame is the shape being explored.",
      "Mora-based, minimalist, or one-line haiku need a different lens; this guide will describe them as differing from 5-7-5, which is expected, not a fault.",
    ),
  },
  {
    id: "senryu",
    name: "Senryū",
    tradition: "Japanese short-form tradition; English-language adaptation",
    era: "18th century onward",
    summary:
      "Haiku's sibling shape turned toward human foibles and humor rather than seasonal nature.",
    unit: "syllables",
    unitNote:
      "Like haiku, senryū count morae in Japanese; 5-7-5 syllables is the common English adaptation.",
    expectedLines: { min: 3, max: 3 },
    stanzaPattern: [3],
    syllablePattern: [5, 7, 5],
    checks: ["3 lines", "5-7-5 syllables (English adaptation)"],
    variations: ["The haiku/senryū boundary is porous; poets and editors draw it differently."],
    why: why(
      "Senryū as adapted into English syllable counting.",
      "Assumes the same 5-7-5 frame as the haiku guide, with a human subject.",
      "Subject matter is never checked here — only the shape.",
    ),
  },
  {
    id: "tanka",
    name: "Tanka",
    tradition: "Japanese waka tradition; English-language adaptation",
    era: "Over a thousand years in Japan",
    summary:
      "Five lines: an upper image (5-7-5) answered by a lower turn (7-7), often personal or emotional.",
    unit: "syllables",
    unitNote:
      "Japanese tanka count morae; 5-7-5-7-7 syllables is the common English adaptation, and many English tanka run shorter.",
    expectedLines: { min: 5, max: 5 },
    stanzaPattern: [5],
    syllablePattern: [5, 7, 5, 7, 7],
    checks: ["5 lines", "5-7-5-7-7 syllables (English adaptation)"],
    variations: ["Short/long/short/long/long line balance matters to many practitioners more than exact counts."],
    why: why(
      "Tanka as adapted into English syllable counting.",
      "Assumes the five-part 5-7-5-7-7 frame.",
      "Mora-based or free tanka will read as differing from this guide by design.",
    ),
  },
  {
    id: "villanelle",
    name: "Villanelle",
    tradition: "French fixed-form tradition, widely used in English",
    era: "16th-century roots; 19th–20th century English flourishing",
    summary:
      "Nineteen lines: five tercets and a closing quatrain, carried by two refrains that keep returning.",
    unit: "lines",
    expectedLines: { min: 19, max: 19 },
    stanzaPattern: [3, 3, 3, 3, 3, 4],
    scheme: "ABAABAABAABAABAABAA",
    refrainKind: "villanelle",
    checks: [
      "19 lines in five tercets + a quatrain",
      "refrain 1 (line 1) returns at lines 6, 12, 18",
      "refrain 2 (line 3) returns at lines 9, 15, 19",
      "two-rhyme ABA pattern throughout",
    ],
    variations: [
      "Refrains are often varied slightly as meaning shifts; this guide notes exact-text differences so the writer can judge.",
      "Line length is the poet's choice; no syllable count is checked.",
    ],
    why: why(
      "The villanelle as fixed in French and English practice.",
      "Assumes the two refrains repeat verbatim and the poem uses two rhymes.",
      "Loose villanelles that bend refrains or rhyme are a recognized modern practice.",
    ),
  },
  {
    id: "sestina",
    name: "Sestina",
    tradition: "Occitan troubadour invention, carried through European poetry",
    era: "12th century onward",
    summary:
      "Six stanzas of six lines plus a three-line envoi. The six end-words rotate in a fixed order, so the poem spirals around the same words.",
    unit: "lines",
    expectedLines: { min: 39, max: 39 },
    stanzaPattern: [6, 6, 6, 6, 6, 6, 3],
    refrainKind: "sestina-rotation",
    checks: [
      "39 lines: six sestets + a three-line envoi",
      "end-words rotate 6-1-5-2-4-3 from stanza to stanza",
      "all six end-words appear in the envoi",
    ],
    variations: [
      "End-words may shift form (plural, tense, homophone) in many sestinas; this guide compares exact words.",
      "Double sestinas and shortened versions exist.",
    ],
    why: why(
      "The sestina's rotating end-word pattern (retrogradatio cruciata).",
      "Assumes the same six end-words, spelled the same way, in the standard rotation.",
      "Wordplay on the end-words is traditional too; differences noted here may be the point.",
    ),
  },
  {
    id: "ghazal",
    name: "Ghazal",
    tradition: "Arabic and Persian lyric tradition, flourishing in Urdu and many other languages",
    era: "7th century onward; a living form worldwide",
    summary:
      "A chain of couplets, each fairly self-contained, bound by a rhyme (qafia) and a repeated refrain word or phrase (radif) closing the second line.",
    unit: "lines",
    expectedLines: { min: 10 },
    refrainKind: "ghazal-radif",
    checks: [
      "couplets (even line count, commonly five or more)",
      "both lines of the opening couplet end with the radif",
      "each later couplet's second line ends with the same radif",
    ],
    variations: [
      "The radif can be a phrase, not one word; this guide tracks the final word.",
      "The closing couplet often carries the poet's signature name — never checked here.",
      "English ghazals vary widely in how strictly they keep qafia and radif.",
    ],
    why: why(
      "The ghazal's couplet-and-refrain architecture.",
      "Assumes a single repeated end-word (radif) anchors the couplets.",
      "Ghazals without a radif, or with phrase refrains, need the writer's eye, not this check.",
    ),
  },
  {
    id: "pantoum",
    name: "Pantoum",
    tradition: "Malay pantun tradition, adapted into French and English",
    era: "Centuries old in Malay; 19th century onward in Europe",
    summary:
      "Quatrains that interlock: lines 2 and 4 of one stanza return as lines 1 and 3 of the next, so images keep resurfacing in new company.",
    unit: "lines",
    expectedLines: { min: 8 },
    repeatingStanza: 4,
    refrainKind: "pantoum",
    checks: [
      "four-line stanzas",
      "lines 2 and 4 return as the next stanza's lines 1 and 3",
    ],
    variations: [
      "The final stanza often brings back the opening lines to close the circle; that return is not required here.",
      "Repeated lines are often adjusted slightly in translation-minded practice.",
    ],
    why: why(
      "The pantoum's interlocking repetition.",
      "Assumes repeated lines match exactly.",
      "Slight rewording on return is common and may be deliberate.",
    ),
  },
  {
    id: "limerick",
    name: "Limerick",
    tradition: "English-language comic verse tradition",
    era: "18th–19th century onward",
    summary: "Five bouncing lines, AABBA, built for a setup and a punchline.",
    unit: "syllables",
    expectedLines: { min: 5, max: 5 },
    stanzaPattern: [5],
    syllablePattern: [
      { min: 7, max: 10 },
      { min: 7, max: 10 },
      { min: 5, max: 7 },
      { min: 5, max: 7 },
      { min: 7, max: 10 },
    ],
    scheme: "AABBA",
    checks: ["5 lines", "long/long/short/short/long line balance", "AABBA rhyme"],
    variations: ["Anapest rhythm matters more than exact syllable counts; ranges here are generous."],
    why: why(
      "The limerick as a comic fixed form.",
      "Assumes syllable ranges approximate the bounce.",
      "Performed limericks stretch and squeeze lines freely.",
    ),
  },
  {
    id: "ballad",
    name: "Ballad stanza",
    tradition: "British and American folk-ballad tradition",
    era: "Medieval roots; living in folk song",
    summary:
      "Quatrains alternating longer and shorter lines (about 8 and 6 syllables), rhyming on the second and fourth lines. Built to be sung and remembered.",
    unit: "syllables",
    repeatingStanza: 4,
    syllablePattern: [
      { min: 7, max: 9 },
      { min: 5, max: 7 },
      { min: 7, max: 9 },
      { min: 5, max: 7 },
    ],
    syllablePatternRepeats: true,
    scheme: "ABCB",
    schemeRepeatsPerStanza: true,
    checks: ["four-line stanzas", "about 8-6-8-6 syllables", "lines 2 and 4 rhyme (ABCB)"],
    variations: [
      "Folk practice varies line length and rhyme freely; refrains are common.",
      "Common meter in hymns uses the same 8-6-8-6 frame.",
    ],
    why: why(
      "The ballad/common-meter quatrain.",
      "Assumes alternating line lengths with rhyme on the short lines.",
      "Sung ballads answer to melody, not to this count.",
    ),
  },
  {
    id: "blues-stanza",
    name: "Blues stanza",
    tradition: "African American blues tradition",
    era: "Late 19th–20th century onward",
    summary:
      "Three lines: a statement, the statement again (often with a twist), and a resolving line that rhymes. AAB.",
    unit: "lines",
    repeatingStanza: 3,
    scheme: "AAB",
    schemeRepeatsPerStanza: true,
    refrainKind: "blues-repeat",
    checks: ["three-line stanzas", "line 2 echoes line 1", "line 3 rhymes with them (AAB)"],
    variations: [
      "The repeated line often changes a word or two; this guide notes when there is no echo at all.",
      "Twelve-bar musical structure is a performance frame, not checked here.",
    ],
    why: why(
      "The classic blues lyric stanza.",
      "Assumes the statement/repeat/resolution shape.",
      "Blues writing ranges far beyond this stanza; it is one home shape among many.",
    ),
  },
  {
    id: "blank-verse",
    name: "Blank verse",
    tradition: "English dramatic and epic tradition",
    era: "16th century onward",
    summary:
      "Unrhymed lines of about ten syllables (iambic pentameter in its classic form) — the sound of English stage speech and long poems.",
    unit: "syllables",
    expectedLines: { min: 1 },
    syllablePattern: [{ min: 9, max: 11 }],
    syllablePatternRepeats: true,
    checks: ["about 10 syllables a line", "no rhyme scheme is expected"],
    variations: [
      "Feminine endings, short lines, and shared lines are classic tools, not slips.",
      "Stress pattern (iambic) is not checked here; only length.",
    ],
    why: why(
      "Blank verse as unrhymed pentameter.",
      "Assumes line length approximates the meter.",
      "Accentual or syllabic variants follow other rules.",
    ),
  },
  {
    id: "free-verse",
    name: "Free verse",
    tradition: "Many traditions; dominant in modern English-language poetry",
    era: "19th century onward",
    summary:
      "No fixed line count, syllable count, or rhyme scheme. Line breaks, cadence, and image carry the shape. This guide checks nothing.",
    unit: "none",
    checks: [],
    variations: ["Every free-verse poem sets its own terms; cadence tools remain available."],
    why: why(
      "Free verse as a deliberate absence of fixed form.",
      "Assumes the poem's shape is its own argument.",
      "If a hidden pattern is being explored, another form's guide can be overlaid temporarily.",
    ),
  },
  {
    id: "prose-poem",
    name: "Prose poem",
    tradition: "French and later international prose-poetry traditions",
    era: "19th century onward",
    summary:
      "Poetry in paragraphs: density, image, and sentence rhythm instead of line breaks. This guide checks nothing.",
    unit: "none",
    checks: [],
    variations: ["Paragraph breaks may do the work stanzas do elsewhere."],
    why: why(
      "The prose poem's paragraph-based shape.",
      "Assumes line-based checks would misdescribe the piece.",
      "Sentence cadence is a separate lens, not applied here.",
    ),
  },
  {
    id: "spoken-word",
    name: "Spoken word / slam",
    tradition: "Performance poetry traditions, including slam",
    era: "20th century onward",
    summary:
      "Written for the voice and the room. Slam pieces commonly run about three minutes; page shape is the performer's choice. This guide checks nothing.",
    unit: "none",
    checks: [],
    variations: ["Page and stage versions often differ; both are the poem."],
    why: why(
      "Performance-first poetry.",
      "Assumes timing and delivery, not page shape, are the constraints.",
      "A performance timer is the fitting tool here, not a form check.",
    ),
  },
  {
    id: "rap-verse",
    name: "Rap verse",
    tradition: "Hip-hop lyric tradition",
    era: "1970s onward",
    summary:
      "Bars over a beat. A 16-bar verse is a common convention, with hooks and bridges around it; flow, rhyme density, and breath placement are the craft. This guide checks nothing.",
    unit: "none",
    checks: [],
    variations: [
      "8, 12, 24, and 32-bar verses are all common; the beat decides.",
      "Internal and multisyllabic rhyme matter more than end-rhyme schemes.",
    ],
    why: why(
      "Rap verse as a bar-based form with standing equal to any page form.",
      "Assumes the beat, not a page pattern, sets the frame.",
      "Flow and rhyme lenses describe bars better than syllable counts do.",
    ),
  },
  {
    id: "ode",
    name: "Ode",
    tradition: "Greek and later lyric traditions of address and praise",
    era: "Ancient roots; continuously reinvented",
    summary:
      "A poem of address — to a person, place, object, or idea. Horatian, Pindaric, and irregular odes differ; modern odes set their own shape. This guide checks nothing.",
    unit: "none",
    checks: [],
    variations: ["Stanza shapes may repeat exactly or wander; both are traditional."],
    why: why(
      "The ode as a mode of address rather than one fixed shape.",
      "Assumes occasion and address define the form.",
      "If a repeating stanza shape is in play, a stanza-based guide may describe it better.",
    ),
  },
  {
    id: "elegy",
    name: "Elegy",
    tradition: "Lyric traditions of mourning and remembrance across cultures",
    era: "Ancient roots; continuously reinvented",
    summary:
      "A poem of grief or remembrance. Classical elegiac couplets are one ancestor; modern elegies take many shapes. This guide checks nothing.",
    unit: "none",
    checks: [],
    variations: ["There is no required movement from grief to consolation."],
    why: why(
      "The elegy as a mode rather than one fixed shape.",
      "Assumes subject and stance define the form.",
      "Shape checks would misdescribe most modern elegies.",
    ),
  },
  // Wave 11 expansion: fifteen further poem and song forms. Shapes the
  // analyzer can describe honestly carry checks; mode and section-based
  // song forms stay unit "none" and are described, never checked.
  {
    id: "cinquain-american",
    name: "Cinquain (American)",
    tradition: "American lyric tradition associated with Adelaide Crapsey",
    era: "Early 20th century onward",
    summary:
      "Five lines that swell and close: 2, 4, 6, 8, then 2 syllables — a small arc from a single image out and back.",
    unit: "syllables",
    expectedLines: { min: 5, max: 5 },
    stanzaPattern: [5],
    syllablePattern: [2, 4, 6, 8, 2],
    checks: ["5 lines", "2-4-6-8-2 syllables"],
    variations: [
      "A word-count cinquain (1-2-3-4-1 words) is a separate, common schoolroom shape.",
      "Crapsey's own cinquains also tracked stress; this guide counts syllables only.",
    ],
    why: why(
      "The American cinquain as a syllable-counted miniature.",
      "Assumes the 2-4-6-8-2 frame is the shape being explored.",
      "Word-count and stress-led cinquains follow other frames and will differ here by design.",
    ),
  },
  {
    id: "triolet",
    name: "Triolet",
    tradition: "French fixed-form tradition, widely used in English",
    era: "13th-century roots; living in English",
    summary:
      "Eight lines on two rhymes. The first line returns twice and the second line closes the poem, so the same words keep landing in new light.",
    unit: "lines",
    expectedLines: { min: 8, max: 8 },
    stanzaPattern: [8],
    scheme: "ABAAABAB",
    checks: ["8 lines", "two rhyme families in an ABAAABAB pattern"],
    variations: [
      "Lines 1, 4, and 7 traditionally repeat word for word, as do lines 2 and 8; this guide compares rhyme families, so exact repetition is the writer's eye.",
      "Line length is the poet's choice; no syllable count is checked.",
    ],
    why: why(
      "The triolet's two-rhyme, two-refrain architecture.",
      "Assumes the ABAAABAB rhyme pattern carries the returns.",
      "Loose triolets that bend the refrains are a recognized modern practice.",
    ),
  },
  {
    id: "rondeau",
    name: "Rondeau",
    tradition: "French fixed-form and song tradition, carried into English",
    era: "Medieval roots; 19th-century English revival and after",
    summary:
      "Fifteen lines on two rhymes, grouped 5-4-6. A short refrain drawn from the opening line closes the second and third stanzas.",
    unit: "lines",
    expectedLines: { min: 15, max: 15 },
    stanzaPattern: [5, 4, 6],
    scheme: "AABBAAABAAABBAA",
    checks: ["15 lines grouped 5-4-6", "two rhyme families throughout"],
    variations: [
      "The refrain is traditionally the opening phrase, not a full line, so it rhymes with the A family without matching its length; exact refrain wording is the writer's eye here.",
      "The rondeau redoublé and other cousins repeat whole lines on a larger frame.",
    ],
    why: why(
      "The rondeau as fixed in French and English practice.",
      "Assumes two rhymes and the 5-4-6 grouping carry the poem.",
      "Song settings and loose rondeaux stretch the frame to fit a melody or a turn of thought.",
    ),
  },
  {
    id: "terza-rima",
    name: "Terza rima",
    tradition: "Italian narrative-poem tradition associated with Dante",
    era: "14th century onward",
    summary:
      "Tercets that chain forward: ABA, then BCB, then CDC — each middle line seeds the rhyme that wraps the next stanza.",
    unit: "lines",
    repeatingStanza: 3,
    scheme: "ABA",
    schemeRepeatsPerStanza: true,
    checks: ["three-line stanzas", "outer lines of each tercet rhyme (ABA)"],
    variations: [
      "The chain between stanzas — one tercet's middle rhyme becoming the next tercet's outer rhyme — is described here but not compared; the guide checks each tercet's own ABA.",
      "A closing single line or couplet often caps the chain.",
    ],
    why: why(
      "Terza rima as a forward-chaining tercet form.",
      "Assumes each tercet's outer lines share a rhyme.",
      "English has fewer easy rhyme families than Italian, so slant rhyme is ordinary craft here.",
    ),
  },
  {
    id: "ottava-rima",
    name: "Ottava rima",
    tradition: "Italian epic and narrative stanza tradition",
    era: "14th century onward; Byron carried it into English",
    summary:
      "Eight-line stanzas rhyming ABABABCC: six alternating lines build the scene and a closing couplet lands the point or the joke.",
    unit: "lines",
    repeatingStanza: 8,
    scheme: "ABABABCC",
    schemeRepeatsPerStanza: true,
    checks: ["eight-line stanzas", "ABABABCC rhyme in each stanza"],
    variations: [
      "Line length is usually about ten syllables in English use, but this guide checks rhyme and stanza size only.",
      "Comic and serious ottava rima share the same skeleton; tone is the writer's choice.",
    ],
    why: why(
      "The ottava rima stanza as a narrative engine.",
      "Assumes the closing couplet turns or caps each stanza.",
      "Stanzas that run on past the couplet into the next are a deliberate overflow, not a slip.",
    ),
  },
  {
    id: "rhyme-royal",
    name: "Rhyme royal",
    tradition: "English medieval stanza tradition associated with Chaucer",
    era: "14th century onward",
    summary:
      "Seven-line stanzas rhyming ABABBCC — a roomy stanza for narrative and ceremony, long used for tales told in verse.",
    unit: "lines",
    repeatingStanza: 7,
    scheme: "ABABBCC",
    schemeRepeatsPerStanza: true,
    checks: ["seven-line stanzas", "ABABBCC rhyme in each stanza"],
    variations: [
      "Lines are traditionally about ten syllables; this guide checks rhyme and stanza size only.",
      "Single-stanza rhyme royal lyrics exist alongside long narrative sequences.",
    ],
    why: why(
      "The rhyme royal stanza in English practice.",
      "Assumes the ABABBCC pattern groups each seven lines.",
      "Modern uses often loosen meter while keeping the rhyme skeleton.",
    ),
  },
  {
    id: "rubai-quatrain",
    name: "Ruba'i quatrain",
    tradition: "Persian quatrain tradition, carried into many languages",
    era: "11th century onward; a living form worldwide",
    summary:
      "A four-line stanza rhyming AABA. The unrhymed third line is the hinge — it turns away, and the fourth line answers.",
    unit: "lines",
    repeatingStanza: 4,
    scheme: "AABA",
    schemeRepeatsPerStanza: true,
    checks: ["four-line stanzas", "AABA rhyme, third line unrhymed"],
    variations: [
      "Sequences of ruba'i quatrains (the rubaiyat) chain many stanzas; each is checked on its own here.",
      "A repeated refrain word or phrase may close the rhyming lines in some traditions; that return is the writer's eye here.",
    ],
    why: why(
      "The ruba'i quatrain's AABA architecture.",
      "Assumes the third line stands apart from the rhyme.",
      "Translations and adaptations vary line length widely; only the rhyme shape is described here.",
    ),
  },
  {
    id: "decima",
    name: "Décima",
    tradition: "Spanish and Latin American sung-poetry traditions",
    era: "16th century onward; living and often improvised",
    summary:
      "Ten short lines rhyming ABBAACCDDC, built to be sung or improvised — a stanza that can carry story, argument, or celebration.",
    unit: "syllables",
    unitNote:
      "Spanish décima lines count poetic syllables, merging vowels across word boundaries. The about-eight-syllables guide here is an English-language approximation of that frame.",
    repeatingStanza: 10,
    syllablePattern: [{ min: 7, max: 9 }],
    syllablePatternRepeats: true,
    scheme: "ABBAACCDDC",
    schemeRepeatsPerStanza: true,
    checks: ["ten-line stanzas", "about 8 syllables a line", "ABBAACCDDC rhyme in each stanza"],
    variations: [
      "This ABBAACCDDC shape is the décima espinela; other décima rhyme orders exist.",
      "Improvised décimas in Cuba, Puerto Rico, and elsewhere answer to a melody and an audience, not to a page count.",
    ],
    why: why(
      "The décima espinela as a sung stanza.",
      "Assumes ten short lines and the ABBAACCDDC rhyme order.",
      "Sung and improvised practice stretches lines to fit the tune; differences here may be the performance working as intended.",
    ),
  },
  {
    id: "sijo",
    name: "Sijo",
    tradition: "Korean lyric tradition",
    era: "Goryeo and Joseon roots; living in Korean and in English adaptation",
    summary:
      "Three long lines: a situation, its development, and a third line that twists or resolves it. Each line breathes in two halves.",
    unit: "syllables",
    unitNote:
      "Korean sijo count syllable blocks in a flexible frame, commonly 14–16 a line. The 13–17 range here is an English-language adaptation of that breathing room.",
    expectedLines: { min: 3, max: 3 },
    stanzaPattern: [3],
    syllablePattern: [
      { min: 13, max: 17 },
      { min: 13, max: 17 },
      { min: 13, max: 17 },
    ],
    checks: ["3 lines", "about 14–16 syllables a line (English adaptation)"],
    variations: [
      "Sijo are often printed as six half-lines, showing the pause inside each long line.",
      "The third line's turn — a twist, a counter-image, a release — is the form's signature and is never checked here.",
    ],
    why: why(
      "Sijo as adapted into English syllable counting.",
      "Assumes three long lines of roughly equal weight.",
      "Sijo written to Korean counts, or printed as half-lines, will read as differing from this guide by design.",
    ),
  },
  {
    id: "cherita",
    name: "Cherita",
    tradition: "Malaysian-born modern short form, now international",
    era: "1997 onward",
    summary:
      "A small story in six lines, grouped 1-2-3: one line opens, two lines deepen, three lines land it. Cherita means story.",
    unit: "lines",
    expectedLines: { min: 6, max: 6 },
    stanzaPattern: [1, 2, 3],
    checks: ["6 lines grouped 1-2-3"],
    variations: [
      "The reversed cherita groups its lines 3-2-1; this guide shows the 1-2-3 shape.",
      "Cherita sequences link several six-line units into a longer tale.",
    ],
    why: why(
      "The cherita's expanding stanza shape.",
      "Assumes the 1-2-3 grouping carries the story's growth.",
      "Line length, rhyme, and subject are entirely the writer's choice.",
    ),
  },
  {
    id: "corrido",
    name: "Corrido",
    tradition: "Mexican and Mexican-American narrative song tradition",
    era: "19th century onward; a living song form",
    summary:
      "A sung story in short quatrains, about eight syllables a line — news, history, and heroism carried in verses a crowd can hold.",
    unit: "syllables",
    repeatingStanza: 4,
    syllablePattern: [{ min: 7, max: 9 }],
    syllablePatternRepeats: true,
    checks: ["four-line stanzas", "about 8 syllables a line"],
    variations: [
      "Rhyme and assonance patterns vary by region, era, and singer, so no scheme is checked here.",
      "Opening and closing verses often greet and take leave of the audience; melody stretches lines in performance.",
    ],
    why: why(
      "The corrido quatrain as a narrative song frame.",
      "Assumes short, even lines that sit easily on a repeating melody.",
      "Sung corridos answer to the tune and the room; page counts describe only the skeleton.",
    ),
  },
  {
    id: "sea-shanty",
    name: "Sea shanty",
    tradition: "Maritime work-song traditions of many coasts",
    era: "18th–19th century sailing era; living in folk revival",
    summary:
      "A crew song built on call and response: a solo line, then the crew answers on the pull. The refrain is where the work happens. This guide checks nothing.",
    unit: "none",
    checks: [],
    variations: [
      "Hauling, capstan, and pumping shanties keep different tempos for different jobs.",
      "Modern shanty singing keeps the call-and-response frame and writes new verses freely.",
    ],
    why: why(
      "The shanty as a work-timing song rather than a page shape.",
      "Assumes a leader line and a crew response set the frame.",
      "Page line counts cannot describe the pull-and-rest rhythm that defines the form.",
    ),
  },
  {
    id: "aaba-song",
    name: "AABA song form",
    tradition: "Tin Pan Alley and jazz-standard songwriting tradition",
    era: "Early to mid-20th century; still in use",
    summary:
      "Four sections, commonly eight bars each: the main tune twice (A, A), a contrasting bridge (B), then the main tune home again (A). This guide checks nothing.",
    unit: "none",
    checks: [],
    variations: [
      "The bridge is where harmony and lyric often travel furthest before the return.",
      "Verses before the AABA chorus, and tag endings after it, are common additions.",
    ],
    why: why(
      "The AABA architecture of the standard song.",
      "Assumes sections and bars, not page lines, are the units that matter.",
      "Through-composed and loop-based songs follow other architectures entirely.",
    ),
  },
  {
    id: "verse-chorus-song",
    name: "Verse–chorus song",
    tradition: "Popular song traditions across many genres",
    era: "20th century onward; the dominant pop architecture",
    summary:
      "Verses move the story or argument forward; the chorus returns with the title and the feeling. Sections, not line counts, carry the shape. This guide checks nothing.",
    unit: "none",
    checks: [],
    variations: [
      "Pre-choruses lift into the chorus, bridges depart from it, and post-choruses extend its hook — all optional.",
      "Rap songs often set verses of bars against a sung or chanted hook in the same architecture.",
    ],
    why: why(
      "Verse–chorus form as a section-based song architecture.",
      "Assumes repetition of the chorus is the song's anchor.",
      "Strophic songs that repeat one section, and through-composed songs that repeat none, need other lenses.",
    ),
  },
  {
    id: "golden-shovel",
    name: "Golden shovel",
    tradition: "Contemporary American poetry, created by Terrance Hayes",
    era: "2010 onward",
    summary:
      "The end words of the lines, read in order, spell out a line from another poem — a borrowed spine the new poem grows around. This guide checks nothing.",
    unit: "none",
    checks: [],
    variations: [
      "The source line is traditionally credited, and the end words keep its order even when punctuation shifts.",
      "The end-word sequence is the writer's eye here; this guide does not compare it against a source.",
    ],
    why: why(
      "The golden shovel as a form of homage and constraint.",
      "Assumes the borrowed line's words anchor each line ending.",
      "Without the source line in hand, no shape check could describe the poem fairly.",
    ),
  },
];

export function poemFormById(id: string): PoemForm | null {
  return POEM_FORMS.find((f) => f.id === id) ?? null;
}

export function listPoemForms(): PoemForm[] {
  return [...POEM_FORMS];
}

// ---------------------------------------------------------------------------
// parsing
// ---------------------------------------------------------------------------

export interface PoemLine {
  /** 0-based among non-blank lines. */
  index: number;
  stanzaIndex: number;
  lineInStanza: number;
  text: string;
  endWord: string;
}

export interface ParsedPoem {
  lines: PoemLine[];
  /** Line counts per stanza, in order. */
  stanzaSizes: number[];
}

/** Words: letter runs with internal apostrophes, Unicode-aware. */
export function poemWords(text: string): string[] {
  return text.match(/[\p{L}][\p{L}'’-]*/gu) ?? [];
}

function normalizeLine(text: string): string {
  return poemWords(text)
    .map((w) => w.toLowerCase().replace(/['’]/g, ""))
    .join(" ");
}

export function endWordOf(text: string): string {
  const words = poemWords(text);
  if (words.length === 0) return "";
  return words[words.length - 1].toLowerCase().replace(/['’]/g, "");
}

/**
 * Split poem text into stanzas (blank-line separated) and lines.
 * Leading/trailing blank lines are ignored; a line containing only
 * spaces is a stanza break. Line text is trimmed for display; the
 * writer's original text is never modified by this layer.
 */
export function parsePoem(text: string): ParsedPoem {
  const lines: PoemLine[] = [];
  const stanzaSizes: number[] = [];
  let stanzaIndex = -1;
  let lineInStanza = 0;
  for (const raw of text.split(/\r\n|\r|\n/)) {
    const trimmed = raw.trim();
    if (trimmed === "") {
      lineInStanza = 0;
      continue;
    }
    if (lineInStanza === 0) {
      stanzaIndex++;
      stanzaSizes.push(0);
    }
    lines.push({
      index: lines.length,
      stanzaIndex,
      lineInStanza,
      text: trimmed,
      endWord: endWordOf(trimmed),
    });
    stanzaSizes[stanzaIndex]++;
    lineInStanza++;
  }
  return { lines, stanzaSizes };
}

// ---------------------------------------------------------------------------
// estimated syllables + rhyme keys (injectable)
// ---------------------------------------------------------------------------

/**
 * Vowel-group syllable estimate for one word (English-oriented).
 * Coordinator may inject the contract estimator or a dictionary
 * counter instead; results are estimates either way and labeled so.
 */
export function estimateWordSyllables(word: string): number {
  const letters = word.toLowerCase().replace(/[^a-z]/g, "");
  if (letters.length === 0) return 0;
  if (letters.length <= 3) return 1;
  let syllables = 0;
  let inVowelGroup = false;
  for (const ch of letters) {
    const isVowel = "aeiouy".includes(ch);
    if (isVowel && !inVowelGroup) syllables++;
    inVowelGroup = isVowel;
  }
  if (letters.endsWith("e") && !/[^aeiouy]le$/.test(letters)) syllables--;
  if (letters.endsWith("ed")) {
    const before = letters[letters.length - 3];
    if (before !== "t" && before !== "d") syllables--;
  }
  if (letters.endsWith("es")) {
    const before = letters[letters.length - 3];
    const pronounced =
      before === "s" || before === "x" || before === "z" ||
      letters.endsWith("ches") || letters.endsWith("shes");
    if (!pronounced) syllables--;
  }
  return Math.max(1, syllables);
}

export function estimateLineSyllables(
  text: string,
  countWord: (word: string) => number = estimateWordSyllables,
): number {
  return poemWords(text).reduce((sum, w) => sum + countWord(w), 0);
}

/**
 * Spelling-based rhyme key estimate: the end word from its last
 * vowel group onward, silent-e trimmed ("night"/"light" -> "ight",
 * "day"/"way" -> "ay", "stone"/"alone" -> "on"). Estimated, never
 * phonetic truth; inject a pronunciation-based key when available.
 */
export function estimateRhymeKey(endWord: string): string {
  let w = endWord.toLowerCase().replace(/[^a-z]/g, "");
  if (w === "") return "";
  if (w.length > 2 && w.endsWith("e") && !/[^aeiouy]le$/.test(w)) w = w.slice(0, -1);
  const match = /[aeiouy]+[^aeiouy]*$/.exec(w);
  const key = match ? match[0] : w;
  // Common spelling variants of the same sound ("sea"/"me",
  // "deep"/"sleep") should land on one key.
  return key.replace(/ea/g, "e").replace(/ee/g, "e");
}

/** Scheme letters for lines by rhyme key: A, B, C…; "–" when no end word. */
export function schemeLettersFor(
  lines: readonly PoemLine[],
  rhymeKey: (endWord: string) => string = estimateRhymeKey,
): string[] {
  const seen = new Map<string, string>();
  return lines.map((line) => {
    const key = rhymeKey(line.endWord);
    if (key === "") return "–";
    let letter = seen.get(key);
    if (!letter) {
      const n = seen.size;
      letter = n < 26 ? String.fromCharCode(65 + n) : `${String.fromCharCode(65 + (n % 26))}${Math.floor(n / 26)}`;
      seen.set(key, letter);
    }
    return letter;
  });
}

// ---------------------------------------------------------------------------
// form guide analysis (descriptive observations, never a grade)
// ---------------------------------------------------------------------------

export type ObservationKind =
  | "line-count"
  | "stanza-shape"
  | "syllable-count"
  | "scheme"
  | "refrain"
  | "end-word-rotation"
  | "radif";

export interface FormObservation {
  /** Stable id, for per-observation dismissal. */
  id: string;
  kind: ObservationKind;
  /** 0-based line index when the note is about one line. */
  lineIndex?: number;
  message: string;
  expected: string;
  actual: string;
}

export interface AnalyzedLine extends PoemLine {
  syllables: number;
  expectedSyllables: SyllableExpectation | null;
  schemeLetter: string;
  expectedSchemeLetter: string | null;
}

export interface PoemFormAnalysis {
  form: PoemForm;
  lines: AnalyzedLine[];
  stanzaSizes: number[];
  /** Differences from the guide, described. Empty for free forms. */
  observations: FormObservation[];
  /** Observation ids the writer dismissed (excluded from observations). */
  dismissedCount: number;
  /** Check kinds with nothing to note, e.g. ["line-count", "scheme"]. */
  quietChecks: ObservationKind[];
  /** One honest sentence for the UI. Contains no grade language. */
  summary: string;
  /** Syllable/rhyme figures are estimates unless injected counters say otherwise. */
  estimated: boolean;
}

export interface AnalyzePoemOptions {
  countWordSyllables?: (word: string) => number;
  rhymeKey?: (endWord: string) => string;
  /** Observation ids to hide (writer dismissed them). */
  dismissedIds?: ReadonlySet<string> | readonly string[];
}

function expectationLabel(exp: SyllableExpectation): string {
  return typeof exp === "number" ? String(exp) : `${exp.min}–${exp.max}`;
}

function withinExpectation(value: number, exp: SyllableExpectation): boolean {
  return typeof exp === "number" ? value === exp : value >= exp.min && value <= exp.max;
}

function expectedSyllablesFor(form: PoemForm, line: PoemLine): SyllableExpectation | null {
  const pattern = form.syllablePattern;
  if (!pattern || pattern.length === 0) return null;
  if (form.syllablePatternRepeats) {
    // Ballad-style patterns restart per stanza; single-entry patterns
    // (blank verse, sonnets) simply apply to every line.
    const idx = pattern.length === 1 ? 0 : line.lineInStanza % pattern.length;
    return pattern[idx];
  }
  return line.index < pattern.length ? pattern[line.index] : null;
}

function expectedSchemeFor(form: PoemForm, line: PoemLine): string | null {
  if (!form.scheme) return null;
  if (form.schemeRepeatsPerStanza) {
    return line.lineInStanza < form.scheme.length ? form.scheme[line.lineInStanza] : null;
  }
  return line.index < form.scheme.length ? form.scheme[line.index] : null;
}

const SESTINA_ROTATION = [5, 0, 4, 1, 3, 2]; // 6-1-5-2-4-3, 0-based

export function analyzePoemForm(
  text: string,
  formId: string,
  options: AnalyzePoemOptions = {},
): PoemFormAnalysis | null {
  const form = poemFormById(formId);
  if (!form) return null;
  const countWord = options.countWordSyllables ?? estimateWordSyllables;
  const rhymeKey = options.rhymeKey ?? estimateRhymeKey;
  const dismissed = new Set(options.dismissedIds ?? []);
  const parsed = parsePoem(text);
  const letters = schemeLettersFor(parsed.lines, rhymeKey);

  const lines: AnalyzedLine[] = parsed.lines.map((line, i) => ({
    ...line,
    syllables: estimateLineSyllables(line.text, countWord),
    expectedSyllables: expectedSyllablesFor(form, line),
    schemeLetter: letters[i],
    expectedSchemeLetter: expectedSchemeFor(form, line),
  }));

  const all: FormObservation[] = [];
  const push = (o: FormObservation) => all.push(o);
  const n = lines.length;

  // line count
  if (form.expectedLines && n > 0) {
    const { min, max } = form.expectedLines;
    if (n < min || (max !== undefined && n > max)) {
      push({
        id: "line-count",
        kind: "line-count",
        message:
          max !== undefined && min === max
            ? `The ${form.name} guide uses ${min} lines; this draft has ${n}.`
            : `The ${form.name} guide usually runs ${min}${max !== undefined ? `–${max}` : " or more"} lines; this draft has ${n}.`,
        expected: max !== undefined ? (min === max ? `${min} lines` : `${min}–${max} lines`) : `${min}+ lines`,
        actual: `${n} lines`,
      });
    }
  }

  // stanza shape
  if (n > 0 && form.stanzaPattern) {
    const expected = form.stanzaPattern;
    const actual = parsed.stanzaSizes;
    const same =
      actual.length === expected.length && actual.every((s, i) => s === expected[i]);
    // A single unbroken block of the right total is a presentation
    // choice, not a shape difference worth noting.
    const oneBlock = actual.length === 1 && n === expected.reduce((a, b) => a + b, 0);
    if (!same && !oneBlock) {
      push({
        id: "stanza-shape",
        kind: "stanza-shape",
        message: `The guide groups lines as ${expected.join("-")}; this draft groups them as ${actual.join("-")}.`,
        expected: expected.join("-"),
        actual: actual.join("-"),
      });
    }
  }
  if (n > 0 && form.repeatingStanza) {
    parsed.stanzaSizes.forEach((size, i) => {
      if (size !== form.repeatingStanza) {
        push({
          id: `stanza-shape:${i}`,
          kind: "stanza-shape",
          message: `Stanza ${i + 1} has ${size} line${size === 1 ? "" : "s"}; the ${form.name} guide uses groups of ${form.repeatingStanza}. A short closing group is a common choice.`,
          expected: `${form.repeatingStanza} lines`,
          actual: `${size} lines`,
        });
      }
    });
  }

  // syllables per line
  for (const line of lines) {
    if (line.expectedSyllables !== null && !withinExpectation(line.syllables, line.expectedSyllables)) {
      push({
        id: `syllable-count:${line.index}`,
        kind: "syllable-count",
        lineIndex: line.index,
        message: `Line ${line.index + 1}: about ${line.syllables} syllables (estimated); the guide expects ${expectationLabel(line.expectedSyllables)}.`,
        expected: expectationLabel(line.expectedSyllables),
        actual: String(line.syllables),
      });
    }
  }

  // rhyme scheme: lines the guide rhymes together, compared by key.
  // Different guide letters landing on the same sound are not noted —
  // slant and extra rhyme are ordinary craft.
  if (form.scheme) {
    const reference = new Map<string, { key: string; lineIndex: number }>();
    for (const line of lines) {
      const letter = line.expectedSchemeLetter;
      if (!letter) continue;
      const group = form.schemeRepeatsPerStanza ? `${line.stanzaIndex}:${letter}` : letter;
      const key = rhymeKey(line.endWord);
      const ref = reference.get(group);
      if (!ref) {
        reference.set(group, { key, lineIndex: line.index });
      } else if (key !== "" && ref.key !== "" && key !== ref.key) {
        push({
          id: `scheme:${line.index}`,
          kind: "scheme",
          lineIndex: line.index,
          message: `Line ${line.index + 1} ends on “${line.endWord}”; the guide rhymes it with line ${ref.lineIndex + 1} (“${lines[ref.lineIndex].endWord}”). Rhyme here is estimated from spelling.`,
          expected: `rhyme with line ${ref.lineIndex + 1}`,
          actual: line.endWord,
        });
      }
    }
  }

  // refrains / rotations
  const norm = lines.map((l) => normalizeLine(l.text));
  if (form.refrainKind === "villanelle" && n > 0) {
    const returns: Array<[number, number]> = [
      [0, 5], [0, 11], [0, 17], // refrain 1 at lines 6, 12, 18
      [2, 8], [2, 14], [2, 18], // refrain 2 at lines 9, 15, 19
    ];
    for (const [source, at] of returns) {
      if (at < n && source < n && norm[at] !== norm[source]) {
        push({
          id: `refrain:${at}`,
          kind: "refrain",
          lineIndex: at,
          message: `Line ${at + 1} differs from the refrain set at line ${source + 1}. Varied refrains are a recognized choice; this note just marks the difference.`,
          expected: lines[source].text,
          actual: lines[at].text,
        });
      }
    }
  }
  if (form.refrainKind === "pantoum" && n > 0) {
    // stanza s lines 2,4 (0-based 1,3) return as stanza s+1 lines 1,3.
    const byStanza = new Map<number, PoemLine[]>();
    for (const line of lines) {
      const list = byStanza.get(line.stanzaIndex) ?? [];
      list.push(line);
      byStanza.set(line.stanzaIndex, list);
    }
    const stanzaIds = [...byStanza.keys()].sort((a, b) => a - b);
    for (let s = 0; s + 1 < stanzaIds.length; s++) {
      const cur = byStanza.get(stanzaIds[s])!;
      const next = byStanza.get(stanzaIds[s + 1])!;
      const pairs: Array<[number, number]> = [[1, 0], [3, 2]];
      for (const [from, to] of pairs) {
        if (cur[from] && next[to] && norm[cur[from].index] !== norm[next[to].index]) {
          push({
            id: `refrain:${next[to].index}`,
            kind: "refrain",
            lineIndex: next[to].index,
            message: `Line ${next[to].index + 1} does not repeat line ${cur[from].index + 1}; the pantoum guide carries lines 2 and 4 into the next stanza as lines 1 and 3.`,
            expected: cur[from].text,
            actual: next[to].text,
          });
        }
      }
    }
  }
  if (form.refrainKind === "blues-repeat" && n > 0) {
    const byStanza = new Map<number, PoemLine[]>();
    for (const line of lines) {
      const list = byStanza.get(line.stanzaIndex) ?? [];
      list.push(line);
      byStanza.set(line.stanzaIndex, list);
    }
    for (const stanza of byStanza.values()) {
      if (stanza.length >= 2) {
        const [a, b] = stanza;
        const aWords = norm[a.index].split(" ").filter(Boolean);
        const bWords = norm[b.index].split(" ").filter(Boolean);
        const sharedOpening =
          aWords.slice(0, 3).join(" ") === bWords.slice(0, 3).join(" ") && aWords.length >= 3;
        if (norm[a.index] !== norm[b.index] && !sharedOpening) {
          push({
            id: `refrain:${b.index}`,
            kind: "refrain",
            lineIndex: b.index,
            message: `Line ${b.index + 1} does not echo line ${a.index + 1}; the classic blues stanza repeats its first line, often with a twist.`,
            expected: `echo of line ${a.index + 1}`,
            actual: b.text,
          });
        }
      }
    }
  }
  if (form.refrainKind === "ghazal-radif" && n > 0) {
    if (n % 2 === 1) {
      push({
        id: "radif:odd-lines",
        kind: "radif",
        message: `This draft has ${n} lines; ghazal couplets pair lines, so an even count is usual.`,
        expected: "even line count",
        actual: `${n} lines`,
      });
    }
    if (n >= 2) {
      const radif = lines[1].endWord;
      const radifLines = [0, ...lines.filter((l) => l.index % 2 === 1).map((l) => l.index)];
      for (const idx of radifLines) {
        if (idx !== 1 && lines[idx].endWord !== radif) {
          push({
            id: `radif:${idx}`,
            kind: "radif",
            lineIndex: idx,
            message: `Line ${idx + 1} ends on “${lines[idx].endWord}”; the radif set in the opening couplet is “${radif}”. A phrase radif would need the writer's eye here.`,
            expected: radif,
            actual: lines[idx].endWord,
          });
        }
      }
    }
  }
  if (form.refrainKind === "sestina-rotation" && n >= 6) {
    const firstSix = lines.slice(0, 6).map((l) => l.endWord);
    let order = [0, 1, 2, 3, 4, 5];
    for (let stanza = 1; stanza < 6; stanza++) {
      order = SESTINA_ROTATION.map((i) => order[i]);
      for (let pos = 0; pos < 6; pos++) {
        const lineIndex = stanza * 6 + pos;
        if (lineIndex >= n) break;
        const expectedWord = firstSix[order[pos]];
        if (lines[lineIndex].endWord !== expectedWord) {
          push({
            id: `end-word-rotation:${lineIndex}`,
            kind: "end-word-rotation",
            lineIndex,
            message: `Line ${lineIndex + 1} ends on “${lines[lineIndex].endWord}”; the rotation brings “${expectedWord}” to this spot. Shifted forms of the word are traditional.`,
            expected: expectedWord,
            actual: lines[lineIndex].endWord,
          });
        }
      }
    }
    if (n >= 39) {
      const envoiWords = new Set(lines.slice(36, 39).flatMap((l) => poemWords(l.text).map((w) => w.toLowerCase())));
      const missing = firstSix.filter((w) => !envoiWords.has(w));
      if (missing.length > 0) {
        push({
          id: "end-word-rotation:envoi",
          kind: "end-word-rotation",
          message: `The envoi (last three lines) does not yet carry: ${missing.join(", ")}. The guide gathers all six end-words there.`,
          expected: firstSix.join(", "),
          actual: [...envoiWords].filter((w) => firstSix.includes(w)).join(", ") || "none of the six",
        });
      }
    }
  }

  const observations = all.filter((o) => !dismissed.has(o.id));
  const dismissedCount = all.length - observations.length;

  const applicable: ObservationKind[] = [];
  if (form.expectedLines) applicable.push("line-count");
  if (form.stanzaPattern || form.repeatingStanza) applicable.push("stanza-shape");
  if (form.syllablePattern) applicable.push("syllable-count");
  if (form.scheme) applicable.push("scheme");
  if (form.refrainKind === "villanelle" || form.refrainKind === "pantoum" || form.refrainKind === "blues-repeat") applicable.push("refrain");
  if (form.refrainKind === "ghazal-radif") applicable.push("radif");
  if (form.refrainKind === "sestina-rotation") applicable.push("end-word-rotation");
  const noted = new Set(all.map((o) => o.kind));
  const quietChecks = applicable.filter((k) => !noted.has(k));

  const summary =
    n === 0
      ? `Empty draft. The ${form.name} guide is ready when lines arrive; nothing is checked against an empty page.`
      : form.unit === "none"
        ? `${n} line${n === 1 ? "" : "s"} in ${parsed.stanzaSizes.length} stanza${parsed.stanzaSizes.length === 1 ? "" : "s"}. The ${form.name} guide applies no fixed shape, so there is nothing to note.`
        : observations.length === 0
          ? `${n} line${n === 1 ? "" : "s"} in ${parsed.stanzaSizes.length} stanza${parsed.stanzaSizes.length === 1 ? "" : "s"}, sitting inside the ${form.name} guide's usual shape. That is a description, not a verdict.`
          : `${n} line${n === 1 ? "" : "s"} in ${parsed.stanzaSizes.length} stanza${parsed.stanzaSizes.length === 1 ? "" : "s"}. Viewed through the ${form.name} guide, ${observations.length} difference${observations.length === 1 ? "" : "s"} from its usual shape ${observations.length === 1 ? "is" : "are"} noted below. Differences are description, not a verdict.`;

  return {
    form,
    lines,
    stanzaSizes: parsed.stanzaSizes,
    observations,
    dismissedCount,
    quietChecks,
    summary,
    estimated: !options.countWordSyllables || !options.rhymeKey,
  };
}

// ---------------------------------------------------------------------------
// scaffold (ghost structure for an empty or new poem)
// ---------------------------------------------------------------------------

export interface ScaffoldLine {
  /** 1-based overall line number in the guide. */
  lineNumber: number;
  hint: string;
}

export interface ScaffoldStanza {
  lines: ScaffoldLine[];
}

/**
 * Ghost structure the UI can show behind an empty poem: stanza groups
 * with per-line hints (syllable guide, scheme letter, refrain role).
 * Purely presentational data — inserting it is the writer's choice
 * and existing text is never touched by this layer.
 */
export function scaffoldForForm(formId: string): ScaffoldStanza[] | null {
  const form = poemFormById(formId);
  if (!form) return null;
  let sizes: number[];
  if (form.stanzaPattern) sizes = [...form.stanzaPattern];
  else if (form.repeatingStanza) sizes = [form.repeatingStanza, form.repeatingStanza, form.repeatingStanza];
  else if (form.expectedLines) sizes = [Math.min(form.expectedLines.min, 16)];
  else sizes = [4];

  const stanzas: ScaffoldStanza[] = [];
  let lineNumber = 0;
  sizes.forEach((size, stanzaIndex) => {
    const stanza: ScaffoldStanza = { lines: [] };
    for (let i = 0; i < size; i++) {
      lineNumber++;
      const probe: PoemLine = {
        index: lineNumber - 1,
        stanzaIndex,
        lineInStanza: i,
        text: "",
        endWord: "",
      };
      const hints: string[] = [];
      const syl = expectedSyllablesFor(form, probe);
      if (syl !== null) hints.push(`about ${expectationLabel(syl)} syllables`);
      const scheme = expectedSchemeFor(form, probe);
      if (scheme) hints.push(`rhyme ${scheme}`);
      if (form.refrainKind === "villanelle") {
        if (lineNumber === 1) hints.push("refrain 1 — set it here");
        if (lineNumber === 3) hints.push("refrain 2 — set it here");
        if ([6, 12, 18].includes(lineNumber)) hints.push("refrain 1 returns");
        if ([9, 15, 19].includes(lineNumber)) hints.push("refrain 2 returns");
      }
      if (form.refrainKind === "sestina-rotation") {
        if (lineNumber <= 6) hints.push(`end-word ${lineNumber} — choose it here`);
        else if (lineNumber > 36) hints.push("envoi — gather the six end-words");
        else hints.push("rotated end-word");
      }
      if (form.refrainKind === "ghazal-radif") {
        hints.push(lineNumber <= 2 || lineNumber % 2 === 0 ? "closes with the radif" : "couplet opens");
      }
      if (form.refrainKind === "pantoum" && stanzaIndex > 0 && (i === 0 || i === 2)) {
        hints.push("carried from the stanza above");
      }
      if (form.refrainKind === "blues-repeat" && i === 1) hints.push("echo the first line, with a twist if you like");
      stanza.lines.push({
        lineNumber,
        hint: hints.length > 0 ? hints.join(" · ") : "open line — your shape",
      });
    }
    stanzas.push(stanza);
  });
  return stanzas;
}
