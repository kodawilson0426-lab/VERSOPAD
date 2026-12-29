// Lens registry (M11 engine v1, plan §4.4/§4.7, detailed B14).
//
// The engine's unit is a lens: {layer, school/tradition, era, genre
// tags, rules, explanation} as data. Genre bundles merely preselect a
// visible set; the writer can swap any lens onto any document and
// disabling a lens removes its flags entirely. No lens is default-on
// in any workspace, no bundle is "advanced" or ranked, and competing
// schools (functional vs modal vs neo-Riemannian; prescriptive vs
// descriptive grammar; species counterpoint vs rock power chords) sit
// side by side with what each notices.

import {
  LENS_RULE_KINDS,
  ORIGINAL_PROVENANCE,
  PD_FACTS_PROVENANCE,
  type Lens,
  type LensBundle,
  type LensRule,
  type WorkspaceId,
} from "./types";

function rule(
  id: string,
  kind: LensRule["kind"],
  label: string,
  note: string,
  params?: LensRule["params"],
): LensRule {
  return params === undefined ? { id, kind, label, note } : { id, kind, label, note, params };
}

type LensSeed = Omit<Lens, "defaultEnabled" | "provenance"> & {
  provenance?: Lens["provenance"];
};

function lens(seed: LensSeed): Lens {
  return {
    provenance: ORIGINAL_PROVENANCE,
    ...seed,
    defaultEnabled: false,
  };
}

const SONG: readonly WorkspaceId[] = ["song"];
const SONG_POEM: readonly WorkspaceId[] = ["song", "poem"];
const TEXT: readonly WorkspaceId[] = ["song", "poem", "novel", "screenplay", "journal", "general"];

export const LENSES: readonly Lens[] = [
  // ---------------------------------------------------------- theory: harmony
  lens({
    id: "functional-harmony",
    name: "Functional harmony",
    category: "theory",
    layer: "M-L4",
    tradition: "functional harmony (Rameau/Riemann lineage)",
    era: "1722 to present",
    genreTags: ["classical", "pop", "theatre", "jazz"],
    workspaces: SONG,
    description: "Hears chords as tonic, subdominant, and dominant functions pulling toward cadences. Explains common-practice and much pop motion well; explains modal vamps and loop harmony poorly, by design.",
    assumptions: ["a tonic key is set", "chords are read against the major scale unless another scale is chosen"],
    limits: ["modal, drone, and loop-based music where no cadence is intended", "frameworks outside 12-tone equal temperament"],
    rules: [
      rule("cadences", "functional-cadence", "Cadence shapes", "Names cadence shapes (authentic, plagal, deceptive, half) as this tradition hears them."),
      rule("scale-tones", "scale-membership", "Chord tones against the key scale", "Chord tones outside the key scale are described as chromatic/borrowed color in this tradition."),
    ],
    provenance: PD_FACTS_PROVENANCE,
  }),
  lens({
    id: "modal-harmony",
    name: "Modal harmony",
    category: "theory",
    layer: "M-L5",
    tradition: "modal harmony (jazz/folk/rock modal practice)",
    era: "medieval modes; 1960s revival to present",
    genreTags: ["jazz", "folk", "rock", "funk"],
    workspaces: SONG,
    description: "Hears a mode sustained by vamps and pedal points rather than cadential pull. Explains Dorian and Mixolydian grooves well; explains functional cadence chains poorly.",
    assumptions: ["a tonic and mode can be named", "repetition is structure, not a missing resolution"],
    limits: ["music built on dominant-tonic drive", "rapid modulation"],
    rules: [
      rule("vamp", "modal-vamp", "Two-chord vamps", "A repeating two-chord loop is the modal home shape."),
      rule("dorian-vamp", "progression-pattern", "Dorian i–IV vamp", "Minor tonic to major IV states the Dorian raised sixth.", { progressionId: "dorian-vamp" }),
    ],
  }),
  lens({
    id: "neo-riemannian",
    name: "Neo-Riemannian (PLR)",
    category: "theory",
    layer: "M-L5",
    tradition: "neo-Riemannian transformational theory",
    era: "19th-century roots; modern formulation",
    genreTags: ["classical", "film", "pop"],
    workspaces: SONG,
    description: "Relates major/minor triads by parsimonious voice leading (P, L, R transforms) with no tonic required. Explains chromatic triad chains in film and Romantic music well; says little about rhythm, form, or seventh chords.",
    assumptions: ["chords can be heard as major/minor triads"],
    limits: ["seventh-chord and non-triadic harmony", "music where tonic function is the point"],
    rules: [
      rule("plr-steps", "plr-neighbor", "PLR neighbor steps", "Adjacent triads related by P, L, or R share two common tones."),
    ],
  }),
  lens({
    id: "jazz-chord-scale",
    name: "Jazz chord-scale & guide tones",
    category: "theory",
    layer: "M-L5",
    tradition: "jazz chord-scale practice",
    era: "bebop to present",
    genreTags: ["jazz", "rnb", "gospel"],
    workspaces: SONG,
    description: "Pairs each chord with a scale pool and tracks guide tones (3rds and 7ths) through ii–V–I motion. Explains bebop and standards practice well; other traditions hear the same chords without scale pools.",
    assumptions: ["a key is set", "seventh chords are the norm"],
    limits: ["triadic folk/rock harmony", "non-functional loop harmony"],
    rules: [
      rule("ii-v-i", "progression-pattern", "ii–V–I pattern", "The central cadence pattern of this practice.", { progressionId: "ii-v-i" }),
      rule("guide-tones", "jazz-guide-tones", "Guide-tone motion", "3rds and 7ths resolving by step carry the harmony."),
    ],
  }),
  lens({
    id: "species-counterpoint",
    name: "Species counterpoint",
    category: "theory",
    layer: "M-L6",
    tradition: "species counterpoint (Fux lineage)",
    era: "1725 to present as pedagogy",
    genreTags: ["classical", "choral"],
    workspaces: SONG,
    description: "Strict voice-leading discipline built in species, from note-against-note upward. Parallel perfect fifths/octaves are set aside here to keep voices independent — a rule of this school, not of music in general.",
    assumptions: ["independent melodic voices", "a modal/tonal cantus"],
    limits: ["riff, power-chord, and block-chord idioms where parallels are the sound", "percussion-driven genres"],
    rules: [
      rule("parallels", "parallel-motion", "Parallel perfect motion", "In this school parallel fifths/octaves are set aside so voices stay independent.", { stance: "species" }),
    ],
    provenance: PD_FACTS_PROVENANCE,
  }),
  lens({
    id: "rock-power-chord",
    name: "Rock power-chord harmony",
    category: "genre",
    layer: "M-L5",
    tradition: "rock / metal riff practice",
    era: "1960s to present",
    genreTags: ["rock", "metal", "punk"],
    workspaces: SONG,
    description: "Root-and-fifth shapes moved in parallel are the idiomatic sound here, often with I–IV–V or minor-loop harmony. The same motion species counterpoint sets aside is the point in this tradition.",
    assumptions: ["amplified guitar/bass voicings", "riff repetition as structure"],
    limits: ["four-part choral writing", "jazz seventh-chord practice"],
    rules: [
      rule("parallels", "parallel-motion", "Parallel fifths as idiom", "Parallel root-fifth motion is idiomatic riff language in this tradition.", { stance: "idiomatic" }),
      rule("i-iv-v", "progression-pattern", "I–IV–V", "Three major triads under a large share of rock songs.", { progressionId: "country-i-iv-v" }),
    ],
  }),
  lens({
    id: "maqam-framework",
    name: "Maqam melodic framework",
    category: "theory",
    layer: "M-L3",
    tradition: "maqam practice (Arab/Turkish/Persian worlds)",
    era: "centuries of practice",
    genreTags: ["world"],
    workspaces: SONG,
    description: "A melodic framework: pitch set plus characteristic path, emphases, and ornaments. Shown here as an authored approximation in cents; neutral tones do not exist on a piano, and intonation varies by context.",
    assumptions: ["a tonic is set", "pitch set is an approximation of a living practice"],
    limits: ["fixed-pitch instruments without retuning", "any claim to represent the tradition completely"],
    rules: [
      rule("hijaz-tones", "scale-membership", "Chord tones against hijaz pitch set", "Tones are described against the hijaz-family pitch set, approximation labeled.", { scaleId: "maqam-hijaz" }),
    ],
  }),

  // ---------------------------------------------------------- genre lenses
  lens({
    id: "rap-flow",
    name: "Rap flow",
    category: "genre",
    layer: "M-L8",
    tradition: "hip-hop flow practice",
    era: "1970s to present",
    genreTags: ["rap", "hip-hop"],
    workspaces: SONG_POEM,
    description: "Flow as syllable placement on the beat grid: density, internal rhyme, pocket, rests, and breath as structure. Slant rhyme here frees placement and enables cross-bar lines; it is craft, not a near-miss.",
    assumptions: ["lines map to bars", "a beat grid exists, even if unheard on the page"],
    limits: ["page poetry with no beat", "sung melisma-led delivery"],
    rules: [
      rule("density", "flow-density", "Syllable density per line", "Density and its variation across lines, described against flow practice.", { profile: "flow" }),
      rule("couplets", "rhyme-scheme-pattern", "Couplet scheme AABB", "End-rhyme couplets are one flow skeleton among several.", { scheme: "AABB" }),
      rule("anaphora", "repetition-figure", "Anaphora", "Repeated line openings as a rhythmic and rhetorical device.", { figure: "anaphora" }),
    ],
  }),
  lens({
    id: "boom-bap-era",
    name: "Boom-bap era flow",
    category: "era",
    layer: "M-L8",
    tradition: "1990s boom-bap practice",
    era: "1990s",
    genreTags: ["rap", "hip-hop"],
    workspaces: SONG_POEM,
    description: "A descriptive profile of one era: regular bar lengths, couplet end-rhyme, growing internal-rhyme density. A profile to compare against, not a stage other eras advance from.",
    assumptions: ["lines map to bars", "end-rhyme is structurally prominent"],
    limits: ["triplet/melodic flows of other eras", "free-time spoken word"],
    rules: [
      rule("density", "flow-density", "Bar regularity", "Even syllable counts across lines fit this era profile's regularity.", { profile: "regular" }),
      rule("couplets", "rhyme-scheme-pattern", "Couplet scheme AABB", "Couplet end-rhyme is prominent in this era profile.", { scheme: "AABB" }),
    ],
  }),
  lens({
    id: "triplet-flow-era",
    name: "Triplet / melodic flow era",
    category: "era",
    layer: "M-L8",
    tradition: "2010s triplet and melodic rap practice",
    era: "2010s to present",
    genreTags: ["rap", "hip-hop", "trap"],
    workspaces: SONG_POEM,
    description: "A descriptive profile of triplet subdivision and melodic, slant-heavy rhyme placement. Equal standing with earlier era profiles; neither is the other's improvement.",
    assumptions: ["lines map to bars", "subdivision can shift inside a bar"],
    limits: ["strict couplet regularity as a requirement", "unmetered delivery"],
    rules: [
      rule("density", "flow-density", "Density shifts", "Syllable counts that cluster in threes suit triplet subdivision.", { profile: "triplet" }),
    ],
  }),
  lens({
    id: "pop-hook",
    name: "Pop hook craft",
    category: "genre",
    layer: "M-L9",
    tradition: "pop song practice",
    era: "late 20th century to present",
    genreTags: ["pop"],
    workspaces: SONG,
    description: "Hook-first structure: title placement, four-chord loops, verse–chorus–bridge architecture. One commercial tradition among many; through-composed and loop forms answer to other lenses.",
    assumptions: ["a title/hook phrase exists", "sections are labeled"],
    limits: ["through-composed song", "narrative ballad pacing"],
    rules: [
      rule("title-placement", "hook-title", "Title placement", "Where the title phrase lands in the lyric, as this tradition tracks it.", { withinFirstLines: 4 }),
      rule("four-chord", "progression-pattern", "Four-chord loop", "I–V–vi–IV loop harmony under the hook.", { progressionId: "i-v-vi-iv" }),
      rule("form", "form-sections", "Verse–chorus–bridge form", "Section order against the common pop architecture.", { sequence: ["verse", "chorus", "verse", "chorus", "bridge", "chorus"] }),
    ],
  }),
  lens({
    id: "country-story",
    name: "Country story song",
    category: "genre",
    layer: "M-L9",
    tradition: "country songwriting practice",
    era: "20th century to present",
    genreTags: ["country", "folk"],
    workspaces: SONG,
    description: "Narrative verses, conversational diction, I–IV–V harmony, and a chorus that states the story's point. Story order matters more here than harmonic surprise.",
    assumptions: ["sections are labeled", "a key is set for chord reading"],
    limits: ["abstract or loop-based lyric writing"],
    rules: [
      rule("i-iv-v", "progression-pattern", "I–IV–V", "The three-chord backbone of the tradition.", { progressionId: "country-i-iv-v" }),
      rule("title-placement", "hook-title", "Title as story point", "Title placement tracked as the story's stated point.", { withinFirstLines: 8 }),
    ],
  }),
  lens({
    id: "blues-form",
    name: "Blues form",
    category: "genre",
    layer: "M-L9",
    tradition: "blues practice",
    era: "early 20th century to present",
    genreTags: ["blues", "rock", "jazz"],
    workspaces: SONG,
    description: "Twelve-bar harmonic cycle with AAB lyric stanzas; dominant sevenths on every chord are idiomatic, and blue-note inflection bends pitch in performance.",
    assumptions: ["a key is set", "bars group in three four-bar phrases"],
    limits: ["8- and 16-bar blues variants unless relabeled", "minor blues variants"],
    rules: [
      rule("twelve-bar", "progression-pattern", "12-bar cycle", "The twelve-bar I–IV–V cycle.", { progressionId: "twelve-bar-blues" }),
      rule("aab", "rhyme-scheme-pattern", "AAB stanza", "Line, restatement, answer.", { scheme: "AAB" }),
    ],
  }),
  lens({
    id: "gospel-vamp",
    name: "Gospel vamp & call-and-response",
    category: "genre",
    layer: "M-L9",
    tradition: "gospel practice",
    era: "20th century to present",
    genreTags: ["gospel", "rnb", "soul"],
    workspaces: SONG,
    description: "Vamp sections, call-and-response between leader and choir, and intensity built over repetition. Parallel motion and dominant color are idiomatic here.",
    assumptions: ["sections are labeled", "repetition is a build device"],
    limits: ["through-composed forms with no vamp"],
    rules: [
      rule("vamp", "progression-pattern", "I–IV vamp", "Two-chord vamp for call-and-response.", { progressionId: "gospel-vamp" }),
      rule("call-response", "call-response", "Call-and-response sections", "Alternating call and response labels.", {}),
      rule("parallels", "parallel-motion", "Parallel motion as idiom", "Block-chord parallel motion is idiomatic in this tradition.", { stance: "idiomatic" }),
    ],
  }),
  lens({
    id: "rnb-melisma",
    name: "R&B melisma & vowel color",
    category: "genre",
    layer: "M-L10",
    tradition: "R&B / soul vocal practice",
    era: "1960s to present",
    genreTags: ["rnb", "soul", "gospel"],
    workspaces: SONG,
    description: "Melodic ornament over held vowels; open line-final vowels carry melisma more easily in this practice. A singability description, not a lyric requirement.",
    assumptions: ["line-final words are held or ornamented"],
    limits: ["rap-spoken delivery", "syllabic folk setting"],
    rules: [
      rule("final-vowels", "line-final-vowel", "Line-final vowels", "Open final vowels suit melisma in this tradition.", {}),
      rule("minor-loop", "progression-pattern", "vi–IV–I–V loop", "Minor-side four-chord loop common in the genre.", { progressionId: "vi-iv-i-v" }),
    ],
  }),
  lens({
    id: "edm-loop",
    name: "EDM loop & build/drop",
    category: "genre",
    layer: "M-L9",
    tradition: "EDM / dance practice",
    era: "21st century",
    genreTags: ["edm", "dance"],
    workspaces: SONG,
    description: "Loop harmony and energy architecture: intro, build, drop, breakdown. Harmonic stasis is the design, so cadence-based lenses describe this music poorly and this one does not ask for cadences.",
    assumptions: ["sections are labeled", "loops cycle unchanged"],
    limits: ["narrative verse development", "through-composed harmony"],
    rules: [
      rule("minor-loop", "progression-pattern", "Minor four-chord loop", "i–VI–III–VII cycling under build and drop.", { progressionId: "edm-minor-loop" }),
      rule("form", "form-sections", "Build–drop architecture", "Section order against build/drop energy shape.", { sequence: ["intro", "build", "drop", "breakdown", "build", "drop"] }),
      rule("four-floor", "groove-pattern", "Four on the floor", "Kick on every quarter note as the grid.", { grooveId: "four-on-the-floor" }),
    ],
  }),
  lens({
    id: "latin-clave",
    name: "Clave-based rhythm",
    category: "genre",
    layer: "M-L7",
    tradition: "Afro-Cuban clave practice",
    era: "20th century to present",
    genreTags: ["latin", "salsa", "jazz"],
    workspaces: SONG,
    description: "A five-stroke clave cycle organizes the rhythm section; parts align to its 3–2 or 2–3 direction. Onsets are described against the cycle, not against a metronome grid alone.",
    assumptions: ["onsets are given in beats within the cycle"],
    limits: ["music with no clave organization"],
    rules: [
      rule("son-clave", "groove-pattern", "Son clave 3–2", "Onsets against the son clave cycle.", { grooveId: "son-clave-3-2" }),
      rule("tresillo", "groove-pattern", "Tresillo", "3+3+2 division of the bar.", { grooveId: "tresillo" }),
    ],
  }),
  lens({
    id: "musical-theatre",
    name: "Musical theatre song form",
    category: "genre",
    layer: "M-L9",
    tradition: "musical theatre practice",
    era: "20th century to present",
    genreTags: ["theatre"],
    workspaces: SONG,
    description: "AABA and verse–chorus forms carrying character and plot; reprises and eleven-o'clock numbers are structural events. Rhyme craft is traditionally prominent and exact.",
    assumptions: ["sections are labeled", "song serves a scene"],
    limits: ["loop-based pop structure", "improvised forms"],
    rules: [
      rule("aaba", "form-sections", "AABA form", "Statement, statement, bridge, return.", { sequence: ["A", "A", "B", "A"] }),
      rule("turnaround", "progression-pattern", "Turnaround harmony", "I–vi–ii–V loop back to the top.", { progressionId: "jazz-turnaround" }),
    ],
  }),
  lens({
    id: "folk-ballad",
    name: "Folk ballad meter",
    category: "genre",
    layer: "E-L2",
    tradition: "English ballad / hymn practice",
    era: "centuries of practice",
    genreTags: ["folk", "country", "hymn"],
    workspaces: SONG_POEM,
    description: "Common meter: alternating 8- and 6-syllable lines, second and fourth lines rhyming. The same skeleton carries ballads, hymns, and much folk song.",
    assumptions: ["syllable counts are estimated from spelling unless dictionary counts are supplied"],
    limits: ["free-meter folk delivery", "melismatic singing stretching syllables"],
    rules: [
      rule("common-meter", "syllable-pattern", "Common meter 8–6–8–6", "Alternating line lengths of ballad meter.", { pattern: [8, 6, 8, 6], repeating: true }),
      rule("abcb", "rhyme-scheme-pattern", "ABCB scheme", "Second and fourth lines rhyme.", { scheme: "ABCB" }),
    ],
  }),

  // ---------------------------------------------------------- era lenses
  lens({
    id: "baroque-counterpoint",
    name: "Baroque counterpoint & figured bass",
    category: "era",
    layer: "M-L6",
    tradition: "Baroque contrapuntal practice",
    era: "1600–1750",
    genreTags: ["classical", "choral"],
    workspaces: SONG,
    description: "Independent voices over a figured bass, sequences, and cadential drive. An era profile: later riff and loop idioms are not failed Baroque writing.",
    assumptions: ["independent voices", "a tonic key is set"],
    limits: ["block-chord and riff idioms"],
    rules: [
      rule("parallels", "parallel-motion", "Parallel perfect motion", "Set aside in this era's voice leading to keep voices independent.", { stance: "species" }),
      rule("cadences", "functional-cadence", "Cadence shapes", "Cadential motion as this era hears it."),
      rule("sequence", "progression-pattern", "Descending sequence", "I–V–vi–iii–IV–I–IV–V sequence shape.", { progressionId: "pachelbel" }),
    ],
    provenance: PD_FACTS_PROVENANCE,
  }),
  lens({
    id: "tin-pan-alley",
    name: "Tin Pan Alley / standards era",
    category: "era",
    layer: "M-L9",
    tradition: "Tin Pan Alley songwriting practice",
    era: "1900–1950s",
    genreTags: ["jazz", "theatre", "pop"],
    workspaces: SONG,
    description: "32-bar AABA choruses, turnaround harmony, and exact rhyme craft. An era profile to compare against, not a standard other eras miss.",
    assumptions: ["sections are labeled", "a key is set"],
    limits: ["loop and through-composed forms"],
    rules: [
      rule("aaba", "form-sections", "AABA form", "The 32-bar chorus shape.", { sequence: ["A", "A", "B", "A"] }),
      rule("turnaround", "progression-pattern", "Turnaround", "I–vi–ii–V at section ends.", { progressionId: "jazz-turnaround" }),
    ],
  }),
  lens({
    id: "bebop-era",
    name: "Bebop era harmony",
    category: "era",
    layer: "M-L5",
    tradition: "bebop practice",
    era: "1940s",
    genreTags: ["jazz"],
    workspaces: SONG,
    description: "Fast ii–V–I cycles, substitutions, and chord-scale melody with chromatic passing tones aligning chord tones to beats.",
    assumptions: ["a key is set", "seventh chords are the norm"],
    limits: ["triadic and modal vamps"],
    rules: [
      rule("ii-v-i", "progression-pattern", "ii–V–I cycles", "The era's harmonic engine.", { progressionId: "ii-v-i" }),
      rule("guide-tones", "jazz-guide-tones", "Guide-tone motion", "3rds and 7ths resolving by step."),
    ],
  }),
  lens({
    id: "augustan-couplet",
    name: "Augustan heroic couplet",
    category: "era",
    layer: "E-L2",
    tradition: "Augustan couplet practice",
    era: "late 17th–18th century",
    genreTags: ["poem", "satire"],
    workspaces: ["poem", "song"],
    description: "Closed iambic-pentameter couplets with balanced, end-stopped lines. Strict couplet traditions would note slant rhyme where rap and modern poetry traditions use it as craft.",
    assumptions: ["a stress pattern is supplied by dictionary or writer", "lines pair into couplets"],
    limits: ["open/enjambed couplet practice", "slant-rhyme traditions"],
    rules: [
      rule("pentameter", "stress-meter", "Iambic pentameter", "Five iambs per line in this tradition.", { footId: "iamb", feetPerLine: 5 }),
      rule("couplets", "rhyme-scheme-pattern", "Couplet scheme AABB", "Paired end-rhymes.", { scheme: "AABB" }),
    ],
    provenance: PD_FACTS_PROVENANCE,
  }),

  // ------------------------------------------------- English theory lenses
  lens({
    id: "accentual-syllabic-prosody",
    name: "Accentual-syllabic prosody",
    category: "theory",
    layer: "E-L2",
    tradition: "English accentual-syllabic prosody",
    era: "centuries of practice",
    genreTags: ["poem", "theatre"],
    workspaces: ["poem", "song"],
    description: "Feet and line lengths (iambic pentameter, trochaic tetrameter, and kin), with substitutions described. One prosodic system among accentual, syllabic, quantitative, and free-verse cadence practices.",
    assumptions: ["a stress pattern is supplied by dictionary or writer; stress is never invented from spelling"],
    limits: ["sprung rhythm and free verse, which answer to other descriptions", "rap flow against a beat grid"],
    rules: [
      rule("meter-fit", "stress-meter", "Meter identification", "Best-fitting foot and line length, with fit shown.", {}),
    ],
  }),
  lens({
    id: "descriptive-grammar",
    name: "Descriptive grammar & varieties",
    category: "theory",
    layer: "E-L4",
    tradition: "descriptive linguistics",
    era: "20th century to present",
    genreTags: ["general", "novel", "song"],
    workspaces: TEXT,
    description: "Describes how varieties of English actually work: habitual be, double negation, copula patterns, and code-switching are systematic features of their varieties, described here as such and never as mistakes.",
    assumptions: ["every variety is a system with its own regularities"],
    limits: ["house style for a specific publication, which is a separate, chosen lens"],
    rules: [
      rule("variety-features", "variety-features", "Variety features", "Systematic features of English varieties and code-switching, named descriptively."),
    ],
  }),
  lens({
    id: "strunk-1918",
    name: "Strunk 1918 usage lens",
    category: "theory",
    layer: "E-L4",
    tradition: "prescriptive usage tradition (Strunk, 1918 original)",
    era: "1918",
    genreTags: ["general", "essay"],
    workspaces: TEXT,
    description: "One prescriptive school: omit needless words, prefer the active voice. Presented beside descriptive grammar as a chosen lens, not as the language's law; dialect features are outside its scope and are not flagged here.",
    assumptions: ["formal written register is the writer's chosen target"],
    limits: ["dialogue, dialect, and every variety's own grammar", "poetic and rhetorical uses of passive and intensifiers"],
    rules: [
      rule("passive", "usage-note", "Passive constructions", "This school prefers active voice in formal prose.", { patternId: "passive" }),
      rule("intensifiers", "usage-note", "Intensifiers", "This school trims intensifiers like 'very' as needless words.", { patternId: "intensifier" }),
    ],
    provenance: PD_FACTS_PROVENANCE,
  }),
  lens({
    id: "classical-rhetoric",
    name: "Classical rhetoric figures",
    category: "theory",
    layer: "E-L5",
    tradition: "classical rhetoric (five canons lineage)",
    era: "antiquity to present",
    genreTags: ["speech", "sermon", "slam", "rap"],
    workspaces: TEXT,
    description: "Figures of repetition and arrangement — anaphora, epistrophe, alliteration — as deliberate craft shared by oratory, sermon, slam, and rap traditions.",
    assumptions: ["repetition is available as a device, not only as redundancy"],
    limits: ["plain-style traditions that avoid figured language"],
    rules: [
      rule("anaphora", "repetition-figure", "Anaphora", "Repeated openings building emphasis.", { figure: "anaphora" }),
      rule("epistrophe", "repetition-figure", "Epistrophe", "Repeated endings landing emphasis.", { figure: "epistrophe" }),
      rule("alliteration", "repetition-figure", "Alliteration", "Repeated opening sounds.", { figure: "alliteration" }),
    ],
    provenance: PD_FACTS_PROVENANCE,
  }),
  lens({
    id: "slam-spoken-word",
    name: "Slam / spoken word",
    category: "genre",
    layer: "E-L9",
    tradition: "spoken word and slam practice",
    era: "1980s to present",
    genreTags: ["slam", "poem", "rap"],
    workspaces: SONG_POEM,
    description: "Performance-first cadence: anaphora, breath-length lines, and density shifts for emphasis. Page-meter lenses describe this work poorly; this lens describes its own devices.",
    assumptions: ["the piece is performed aloud"],
    limits: ["silent page forms", "fixed-meter traditions"],
    rules: [
      rule("anaphora", "repetition-figure", "Anaphora", "Repeated openings as performance architecture.", { figure: "anaphora" }),
      rule("density", "flow-density", "Line density shifts", "Density variation as emphasis.", { profile: "flow" }),
    ],
  }),

  // ---------------------------------------------------------- form lenses
  lens({
    id: "sonnet-form",
    name: "Sonnet form",
    category: "form",
    layer: "E-L9",
    tradition: "sonnet practice (Shakespearean scheme)",
    era: "16th century to present",
    genreTags: ["poem"],
    workspaces: ["poem", "song"],
    description: "Fourteen lines, ABAB CDCD EFEF GG scheme, commonly iambic pentameter. A soft guide: deviations are described against the form, never auto-corrected.",
    assumptions: ["a stress pattern is supplied for meter reading"],
    limits: ["Petrarchan and other sonnet schemes unless that lens is chosen", "rap verse, which has its own form traditions"],
    rules: [
      rule("scheme", "rhyme-scheme-pattern", "Sonnet scheme", "ABABCDCDEFEFGG rhyme architecture.", { scheme: "ABABCDCDEFEFGG" }),
      rule("pentameter", "stress-meter", "Iambic pentameter", "The common meter of the form.", { footId: "iamb", feetPerLine: 5 }),
    ],
  }),
  lens({
    id: "haiku-form",
    name: "Haiku form (5–7–5)",
    category: "form",
    layer: "E-L9",
    tradition: "haiku practice, English-language 5–7–5",
    era: "17th century to present",
    genreTags: ["poem"],
    workspaces: ["poem", "journal"],
    description: "Three lines of 5–7–5 syllables in English practice; Japanese practice counts morae, so the counts are related, not identical. Deviations are described, not faulted.",
    assumptions: ["syllable counts are estimated from spelling unless dictionary counts are supplied"],
    limits: ["mora counting in Japanese practice", "one-line and free-form haiku practices"],
    rules: [
      rule("counts", "syllable-pattern", "5–7–5 syllable counts", "The English-practice syllable shape.", { pattern: [5, 7, 5] }),
    ],
  }),

  // ------------------------------------------- wave 11 expansion (+12)
  // Three genre, three era, three theory, three form lenses, all as
  // data over existing rule kinds. Same rules as every lens above:
  // never default-on, tradition named on every flag, competing
  // traditions (flamenco vs metal Phrygian, Shakespearean vs
  // Petrarchan sonnet, accentual vs accentual-syllabic prosody)
  // described side by side with no ranking between them.
  lens({
    id: "flamenco-andalusian",
    name: "Flamenco Andalusian cadence",
    category: "genre",
    layer: "M-L5",
    tradition: "flamenco practice (Andalusian cadence)",
    era: "centuries of practice",
    genreTags: ["flamenco", "latin", "world"],
    workspaces: SONG,
    description: "A descending minor tetrachord, i–VII–VI–V, landing on a major dominant, with Phrygian color around the tonic. Compás rhythm and cante delivery carry as much of the tradition as the chords do.",
    assumptions: ["a tonic key is set", "chords are read in minor"],
    limits: ["compás cycles and palmas, which chord symbols do not show", "Phrygian-dominant voicings this pitch set only approximates"],
    rules: [
      rule("andalusian", "progression-pattern", "Andalusian cadence i–VII–VI–V", "Descending stepwise bass in minor, landing on the major dominant.", { progressionId: "andalusian" }),
      rule("phrygian-tones", "scale-membership", "Chord tones against the Phrygian pitch set", "Tones described against the flattened-second color of this tradition.", { scaleId: "phrygian" }),
    ],
  }),
  lens({
    id: "metal-phrygian-riff",
    name: "Metal Phrygian riff",
    category: "genre",
    layer: "M-L5",
    tradition: "metal riff practice",
    era: "1970s to present",
    genreTags: ["metal", "rock"],
    workspaces: SONG,
    description: "Phrygian flattened-second color over root-and-fifth riff shapes moved in parallel. The same pitch set flamenco hears around its cadence is riff material here; neither hearing replaces the other.",
    assumptions: ["a tonic key is set", "amplified guitar/bass voicings"],
    limits: ["clean-tone and acoustic idioms", "jazz seventh-chord practice"],
    rules: [
      rule("phrygian-tones", "scale-membership", "Chord tones against the Phrygian pitch set", "Flattened-second color as riff tension in this tradition.", { scaleId: "phrygian" }),
      rule("parallels", "parallel-motion", "Parallel fifths as idiom", "Parallel root-fifth motion is idiomatic riff language in this tradition.", { stance: "idiomatic" }),
    ],
  }),
  lens({
    id: "hymn-plagal",
    name: "Hymn plagal close",
    category: "genre",
    layer: "M-L9",
    tradition: "hymn practice (plagal / amen close)",
    era: "centuries of practice",
    genreTags: ["hymn", "gospel", "folk"],
    workspaces: SONG,
    description: "The IV–I plagal motion that closes hymns with an 'amen': a settling close rather than a dominant-driven one, often under common-meter stanzas whose second and fourth lines rhyme.",
    assumptions: ["a key is set", "stanzas group in fours"],
    limits: ["dominant-driven cadence traditions", "through-composed hymnody with no stanza rhyme"],
    rules: [
      rule("amen", "progression-pattern", "Plagal IV–I close", "The amen motion at stanza ends.", { progressionId: "plagal-amen" }),
      rule("abcb", "rhyme-scheme-pattern", "ABCB stanza scheme", "Second and fourth lines rhyme, as in common-meter hymn stanzas.", { scheme: "ABCB" }),
    ],
  }),
  lens({
    id: "disco-era",
    name: "Disco era groove",
    category: "era",
    layer: "M-L7",
    tradition: "1970s disco practice",
    era: "1970s",
    genreTags: ["disco", "dance", "funk"],
    workspaces: SONG,
    description: "A descriptive profile of one era: kick on every quarter note, minor-side loop harmony, and arrangement built for a dance floor. Later dance eras keep the grid and change the harmony; neither profile is the other's improvement.",
    assumptions: ["onsets are given in beats within the bar", "a key is set for chord reading"],
    limits: ["live-band funk with a looser grid", "narrative verse development"],
    rules: [
      rule("four-floor", "groove-pattern", "Four on the floor", "Kick on every quarter note as the era's grid.", { grooveId: "four-on-the-floor" }),
      rule("minor-loop", "progression-pattern", "vi–IV–I–V loop", "Minor-side four-chord loop under the groove.", { progressionId: "vi-iv-i-v" }),
    ],
  }),
  lens({
    id: "doo-wop-era",
    name: "Doo-wop vocal-group era",
    category: "era",
    layer: "M-L9",
    tradition: "1950s vocal-group / doo-wop practice",
    era: "1950s",
    genreTags: ["pop", "rnb", "oldies"],
    workspaces: SONG,
    description: "A descriptive profile of one era: the I–vi–IV–V vocal-group loop with lead and backing voices trading call and response. An era profile to compare against, not a stage other eras advance from.",
    assumptions: ["a key is set", "sections or voice parts are labeled"],
    limits: ["solo singer-songwriter forms", "loop harmony of later dance eras"],
    rules: [
      rule("doo-wop-loop", "progression-pattern", "I–vi–IV–V loop", "The vocal-group loop of the era.", { progressionId: "doo-wop" }),
      rule("call-response", "call-response", "Lead and backing exchange", "Alternating call and response labels between voices.", {}),
    ],
  }),
  lens({
    id: "impressionist-whole-tone",
    name: "Impressionist whole-tone color",
    category: "era",
    layer: "M-L5",
    tradition: "late-Romantic / impressionist practice",
    era: "late 19th–early 20th century",
    genreTags: ["classical", "film", "jazz"],
    workspaces: SONG,
    description: "Six equal whole steps with no single tonic pull, and triads related by smooth voice leading rather than cadence. Functional-harmony lenses describe this music poorly, by design; this one does not ask for a dominant.",
    assumptions: ["a tonic reference is set for pitch-set reading", "chords can be heard as triads for transform reading"],
    limits: ["cadence-driven common-practice writing", "seventh-chord functional harmony"],
    rules: [
      rule("whole-tone-tones", "scale-membership", "Chord tones against the whole-tone pitch set", "Tones described against the six-note whole-step collection.", { scaleId: "whole-tone" }),
      rule("plr-steps", "plr-neighbor", "PLR neighbor steps", "Adjacent triads related by P, L, or R share two common tones.", {}),
    ],
  }),
  lens({
    id: "pentatonic-systems",
    name: "Pentatonic systems",
    category: "theory",
    layer: "M-L3",
    tradition: "pentatonic practice across many traditions",
    era: "ancient and worldwide",
    genreTags: ["folk", "blues", "country", "gospel", "world"],
    workspaces: SONG,
    description: "Five-note collections found across unrelated traditions: major pentatonic in folk, country, and gospel melody; minor pentatonic across blues, rock, and hip-hop. A shared vocabulary, owned by no single genre.",
    assumptions: ["a tonic key is set"],
    limits: ["seven-note diatonic and chromatic harmony", "traditions whose five-note tunings are not equal-tempered"],
    rules: [
      rule("major-pentatonic-tones", "scale-membership", "Chord tones against major pentatonic", "Five-note major collection, described without a leading tone.", { scaleId: "major-pentatonic" }),
      rule("minor-pentatonic-tones", "scale-membership", "Chord tones against minor pentatonic", "Five-note minor collection shared by blues, rock, and hip-hop melody.", { scaleId: "minor-pentatonic" }),
    ],
  }),
  lens({
    id: "gamelan-tuning",
    name: "Gamelan tuning frameworks",
    category: "theory",
    layer: "M-L3",
    tradition: "gamelan practice (sléndro and pélog)",
    era: "centuries of practice",
    genreTags: ["world"],
    workspaces: SONG,
    description: "Sléndro's roughly five equal steps and pélog's seven unequal steps, shown as authored approximations in cents. Actual tuning differs by ensemble and is part of its identity; these pitch sets do not exist on a piano.",
    assumptions: ["a tonic reference is set", "pitch sets are approximations of a living practice"],
    limits: ["fixed-pitch instruments without retuning", "any claim to represent an ensemble's own tuning"],
    rules: [
      rule("slendro-tones", "scale-membership", "Chord tones against sléndro pitch set", "Tones described against the sléndro approximation, labeled as such.", { scaleId: "gamelan-slendro" }),
      rule("pelog-tones", "scale-membership", "Chord tones against pélog pitch set", "Tones described against the pélog approximation, labeled as such.", { scaleId: "gamelan-pelog" }),
    ],
  }),
  lens({
    id: "accentual-prosody",
    name: "Accentual-alliterative prosody",
    category: "theory",
    layer: "E-L2",
    tradition: "Old English accentual-alliterative practice",
    era: "early medieval; later revivals",
    genreTags: ["poem"],
    workspaces: ["poem", "song"],
    description: "Lines organized by counted stresses rather than counted syllables, bound by alliteration across the half-lines. Accentual-syllabic prosody counts both stresses and syllables; this older system counts stresses and lets syllables fall where they may.",
    assumptions: ["lines are read aloud for stress", "alliteration is available as a binding device"],
    limits: ["stress counting itself, which this lens's rules do not measure", "fixed syllable-count forms"],
    rules: [
      rule("alliteration", "repetition-figure", "Alliteration", "Repeated opening sounds binding the line, as this tradition uses them.", { figure: "alliteration" }),
    ],
    provenance: PD_FACTS_PROVENANCE,
  }),
  lens({
    id: "tanka-form",
    name: "Tanka form (5–7–5–7–7)",
    category: "form",
    layer: "E-L9",
    tradition: "tanka practice, English-language counts",
    era: "classical to present",
    genreTags: ["poem"],
    workspaces: ["poem", "journal"],
    description: "Five lines of 5–7–5–7–7 in English practice, extending the haiku shape with a two-line response; Japanese practice counts morae, so the counts are related, not identical. Deviations are described, not faulted.",
    assumptions: ["syllable counts are estimated from spelling unless dictionary counts are supplied"],
    limits: ["mora counting in Japanese practice", "free-form tanka practices"],
    rules: [
      rule("counts", "syllable-pattern", "5–7–5–7–7 syllable counts", "The English-practice syllable shape.", { pattern: [5, 7, 5, 7, 7] }),
    ],
  }),
  lens({
    id: "petrarchan-sonnet",
    name: "Petrarchan sonnet form",
    category: "form",
    layer: "E-L9",
    tradition: "Petrarchan sonnet practice",
    era: "14th century to present",
    genreTags: ["poem"],
    workspaces: ["poem", "song"],
    description: "Fourteen lines as octave and sestet, ABBAABBA CDCDCD, with a turn (volta) between them, commonly iambic pentameter in English practice. Sits beside the Shakespearean scheme as an equal-standing architecture.",
    assumptions: ["a stress pattern is supplied for meter reading"],
    limits: ["Shakespearean and other sonnet schemes unless that lens is chosen", "rap verse, which has its own form traditions"],
    rules: [
      rule("scheme", "rhyme-scheme-pattern", "Petrarchan scheme", "ABBAABBACDCDCD rhyme architecture.", { scheme: "ABBAABBACDCDCD" }),
      rule("pentameter", "stress-meter", "Iambic pentameter", "The common meter of the form in English practice.", { footId: "iamb", feetPerLine: 5 }),
    ],
    provenance: PD_FACTS_PROVENANCE,
  }),
  lens({
    id: "ghazal-form",
    name: "Ghazal form",
    category: "form",
    layer: "E-L9",
    tradition: "ghazal practice (Arabic / Persian / Urdu)",
    era: "centuries of practice",
    genreTags: ["poem", "song"],
    workspaces: ["poem", "song"],
    description: "Couplets linked by a rhyme (qafia) plus a repeated refrain word or phrase (radif); each couplet can stand alone. The scheme shape here is an approximation: the first couplet rhymes both lines, later couplets rhyme into the refrain.",
    assumptions: ["lines pair into couplets", "a refrain ending is present or intended"],
    limits: ["meter systems of the source languages, not measured here", "forms where couplets must continue one narrative"],
    rules: [
      rule("radif", "repetition-figure", "Radif refrain endings", "Repeated line endings carrying the refrain, as this tradition builds them.", { figure: "epistrophe" }),
      rule("scheme", "rhyme-scheme-pattern", "Couplet rhyme shape", "AABACA shape: opening couplet rhymes, later couplets answer into the refrain rhyme.", { scheme: "AABACA" }),
    ],
  }),
];

// ------------------------------------------------------------------ bundles

export const LENS_BUNDLES: readonly LensBundle[] = [
  { id: "rap", label: "Rap / hip-hop", genreTags: ["rap"], lensIds: ["rap-flow", "descriptive-grammar", "classical-rhetoric"], description: "Flow, variety-aware language description, and rhetoric figures. Preselected only; swap any lens.", provenance: ORIGINAL_PROVENANCE },
  { id: "pop", label: "Pop", genreTags: ["pop"], lensIds: ["pop-hook", "functional-harmony"], description: "Hook craft and functional harmony.", provenance: ORIGINAL_PROVENANCE },
  { id: "country", label: "Country", genreTags: ["country"], lensIds: ["country-story", "folk-ballad"], description: "Story-song structure and ballad meter.", provenance: ORIGINAL_PROVENANCE },
  { id: "blues", label: "Blues", genreTags: ["blues"], lensIds: ["blues-form", "modal-harmony"], description: "12-bar form and modal color.", provenance: ORIGINAL_PROVENANCE },
  { id: "jazz", label: "Jazz", genreTags: ["jazz"], lensIds: ["jazz-chord-scale", "tin-pan-alley"], description: "Chord-scale practice and standards form.", provenance: ORIGINAL_PROVENANCE },
  { id: "gospel", label: "Gospel", genreTags: ["gospel"], lensIds: ["gospel-vamp", "rnb-melisma"], description: "Vamp, call-and-response, and melisma vowels.", provenance: ORIGINAL_PROVENANCE },
  { id: "rock", label: "Rock / metal", genreTags: ["rock", "metal"], lensIds: ["rock-power-chord", "modal-harmony"], description: "Power-chord idiom and modal riffs.", provenance: ORIGINAL_PROVENANCE },
  { id: "edm", label: "EDM / dance", genreTags: ["edm"], lensIds: ["edm-loop"], description: "Loop harmony and build/drop architecture.", provenance: ORIGINAL_PROVENANCE },
  { id: "theatre", label: "Musical theatre", genreTags: ["theatre"], lensIds: ["musical-theatre", "functional-harmony"], description: "AABA form and functional harmony.", provenance: ORIGINAL_PROVENANCE },
  { id: "latin", label: "Latin / clave-based", genreTags: ["latin"], lensIds: ["latin-clave", "descriptive-grammar"], description: "Clave organization and bilingual variety description.", provenance: ORIGINAL_PROVENANCE },
  { id: "poem", label: "Poem", genreTags: ["poem"], lensIds: ["accentual-syllabic-prosody", "classical-rhetoric"], description: "Prosody and rhetoric figures.", provenance: ORIGINAL_PROVENANCE },
  { id: "neutral", label: "No genre — neutral", genreTags: [], lensIds: [], description: "No lenses preselected; all tools available, nothing described until the writer chooses a lens.", provenance: ORIGINAL_PROVENANCE },
];

// ----------------------------------------------------------------- registry

export class LensRegistryError extends Error {}

/** Validate one lens as data. Throws LensRegistryError naming the gap. */
export function validateLens(candidate: Lens): void {
  const fail = (msg: string): never => {
    throw new LensRegistryError(`lens "${candidate.id || "?"}": ${msg}`);
  };
  if (!candidate.id.trim()) fail("id is required");
  if (!candidate.name.trim()) fail("name is required");
  if (!candidate.tradition.trim()) fail("tradition is required — every flag must name it");
  if (!candidate.layer.trim()) fail("layer is required");
  if (!candidate.era.trim()) fail("era is required");
  if (candidate.workspaces.length === 0) fail("at least one workspace is required");
  if (candidate.rules.length === 0) fail("at least one rule is required (no fake lenses)");
  if (candidate.defaultEnabled !== false) fail("no lens may be default-on");
  const prov = candidate.provenance;
  if (!prov || !prov.source.trim() || !prov.licenseLane || !prov.version.trim()) {
    fail("provenance {source, licenseLane, version} is required");
  }
  const ruleIds = new Set<string>();
  for (const r of candidate.rules) {
    if (!r.id.trim() || !r.label.trim() || !r.note.trim()) {
      fail(`rule "${r.id || "?"}" needs id, label, and note`);
    }
    if (!LENS_RULE_KINDS.includes(r.kind)) fail(`rule "${r.id}" has unknown kind "${r.kind}"`);
    if (ruleIds.has(r.id)) fail(`duplicate rule id "${r.id}"`);
    ruleIds.add(r.id);
  }
}

export interface LensRegistry {
  list(): readonly Lens[];
  get(id: string): Lens | null;
  has(id: string): boolean;
  byCategory(category: Lens["category"]): Lens[];
  byWorkspace(workspace: WorkspaceId): Lens[];
  byGenreTag(tag: string): Lens[];
  byLayer(layer: string): Lens[];
  /** Return a NEW registry with the lens added/replaced; original unchanged. */
  register(candidate: Lens): LensRegistry;
  bundles(): readonly LensBundle[];
  bundle(id: string): LensBundle | null;
}

export function createLensRegistry(
  lenses: readonly Lens[] = LENSES,
  bundles: readonly LensBundle[] = LENS_BUNDLES,
): LensRegistry {
  const byId = new Map<string, Lens>();
  for (const candidate of lenses) {
    validateLens(candidate);
    if (byId.has(candidate.id)) {
      throw new LensRegistryError(`duplicate lens id "${candidate.id}"`);
    }
    byId.set(candidate.id, candidate);
  }
  for (const bundle of bundles) {
    for (const lensId of bundle.lensIds) {
      if (!byId.has(lensId)) {
        throw new LensRegistryError(
          `bundle "${bundle.id}" references unknown lens "${lensId}"`,
        );
      }
    }
  }
  const all = [...byId.values()];
  return {
    list: () => all,
    get: (id) => byId.get(id) ?? null,
    has: (id) => byId.has(id),
    byCategory: (category) => all.filter((l) => l.category === category),
    byWorkspace: (workspace) => all.filter((l) => l.workspaces.includes(workspace)),
    byGenreTag: (tag) => all.filter((l) => l.genreTags.includes(tag)),
    byLayer: (layer) => all.filter((l) => l.layer === layer),
    register: (candidate) => {
      validateLens(candidate);
      const next = all.filter((l) => l.id !== candidate.id);
      next.push(candidate);
      return createLensRegistry(next, bundles);
    },
    bundles: () => bundles,
    bundle: (id) => bundles.find((b) => b.id === id) ?? null,
  };
}

export const defaultRegistry: LensRegistry = createLensRegistry();

/** No lens is default-on anywhere (§4.7). Bundles preselect explicitly. */
export const DEFAULT_LENS_IDS: readonly string[] = [];

// ------------------------------------------------------- selection (pure)

export type LensSelection = readonly string[];

export function enableLens(selection: LensSelection, lensId: string): LensSelection {
  return selection.includes(lensId) ? selection : [...selection, lensId];
}

/** Disabling a lens removes it from the selection; analysis then
 * produces none of its flags (§4.7 bias test). */
export function disableLens(selection: LensSelection, lensId: string): LensSelection {
  return selection.filter((id) => id !== lensId);
}

export function toggleLens(selection: LensSelection, lensId: string): LensSelection {
  return selection.includes(lensId)
    ? disableLens(selection, lensId)
    : enableLens(selection, lensId);
}

/** Swap one lens for another, keeping position (swappable lenses, §4.4). */
export function swapLens(
  selection: LensSelection,
  fromId: string,
  toId: string,
): LensSelection {
  if (!selection.includes(fromId)) return enableLens(selection, toId);
  return selection.map((id) => (id === fromId ? toId : id));
}

/**
 * Resolve a genre bundle into a selection, with writer overrides.
 * The bundle only preselects; enable/disable/swap always win.
 */
export function resolveBundle(
  bundleId: string,
  overrides: {
    enable?: readonly string[];
    disable?: readonly string[];
    swap?: readonly (readonly [string, string])[];
  } = {},
  registry: LensRegistry = defaultRegistry,
): LensSelection {
  const bundle = registry.bundle(bundleId);
  let selection: LensSelection = bundle ? [...bundle.lensIds] : [];
  for (const [from, to] of overrides.swap ?? []) selection = swapLens(selection, from, to);
  for (const id of overrides.enable ?? []) selection = enableLens(selection, id);
  for (const id of overrides.disable ?? []) selection = disableLens(selection, id);
  return selection;
}
