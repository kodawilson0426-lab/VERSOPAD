// VersoPad starter lexicon (wave 2, lane 2; expanded wave 7,
// lane 2; expanded wave 11, lane 3; expanded wave 15, lane 2;
// expanded wave 20, lane 2)
// — an original, hand-authored gloss layer of ~1,300 words
// writers actually reach for: writing/music/screen/poetry/journal
// craft terms, expressive everyday vocabulary, and current +
// established slang. Every gloss and example below
// was written originally for VersoPad in the author's own words.
// No dictionary was copied, scraped, or consulted for wording, and
// no external dataset is bundled or derived from here (the B5
// clean-room rule, docs/detailed/A-m10-m11.md §B5).
//
// Honesty rules, mirroring slang.ts:
// - Provenance is single-source and says so. These entries are a
//   starter floor for lookup, not an attested dictionary: slang
//   era/region/origin tags are guidance with a stated confidence,
//   never presented as verified attestation. The §4.13 two-
//   attestation gate for shipped slang still applies before any
//   entry here is promoted into a verified dataset lane.
// - No pronunciations are supplied. CMUdict and the slang seed
//   (slang.ts) own pronunciation; inventing ARPABET here would
//   create a second, unreviewed source. Entries are therefore
//   spelling-searchable (prefix/fuzzy/orthographic sound-alike)
//   and join rhyme search only when another lane supplies sounds.
// - No frequency ranks are supplied either: none were measured,
//   so none are claimed. Ranking falls back to match quality and
//   the writer's own recents/favorites/profile (dictionarySearch).
// - Origin community is credited separately from spread/region
//   where it is well established (e.g. ball culture, Black
//   American English, hip-hop culture); where origin is genuinely
//   unsettled the field is omitted rather than guessed.
//
// Authoring format: one tuple per entry —
//   [headword(|variant…), pos, gloss, register, era, region,
//    confidence, example?, originCommunity?]
// expanded below into the full entry schema with provenance on
// every entry and every sense. validateStarterLexicon() is the
// build gate: tests fail if any shipped field loses provenance,
// a tag leaves its vocabulary, or confidence leaves [0, 1].

import type { DictionaryEntryInput } from "./dictionarySearch";
import { normalizeWord } from "./modes";

export const STARTER_LEXICON_VERSION = "starter-lexicon-5";
export const STARTER_LEXICON_AUTHORED = "2026-12-29";
/** Slang moves fast; entries are due a human re-read by this date. */
export const STARTER_LEXICON_REVIEW_DUE = "2027-06-29";

export type StarterCategory = "writing-craft" | "expressive" | "slang";
export type StarterPos =
  | "noun"
  | "verb"
  | "adjective"
  | "adverb"
  | "interjection"
  | "phrase";
export type StarterRegister =
  | "formal"
  | "neutral"
  | "informal"
  | "slang"
  | "literary"
  | "technical";
export type StarterEra =
  | "established"
  | "contemporary"
  | "emerging"
  | "dated"
  | "historical";
export type StarterRegion =
  | "general"
  | "us"
  | "uk"
  | "us-south"
  | "us-west"
  | "us-east"
  | "online";

export const STARTER_REGISTERS: readonly StarterRegister[] = [
  "formal", "neutral", "informal", "slang", "literary", "technical",
];
export const STARTER_ERAS: readonly StarterEra[] = [
  "established", "contemporary", "emerging", "dated", "historical",
];
export const STARTER_REGIONS: readonly StarterRegion[] = [
  "general", "us", "uk", "us-south", "us-west", "us-east", "online",
];
export const STARTER_CATEGORIES: readonly StarterCategory[] = [
  "writing-craft", "expressive", "slang",
];

export interface StarterProvenance {
  sourceId: string;
  source: string;
  /** License lane: this content is ours, in no external lane. */
  licenseLane: "original";
  method: "original-gloss";
  authored: string;
  reviewDue: string;
  /** One author, no corroborating source yet — labeled as such. */
  attestation: "single-source";
  note: string;
}

const PROVENANCE: StarterProvenance = Object.freeze({
  sourceId: "versopad-original-starter-lexicon",
  source: "VersoPad original starter lexicon (hand-authored)",
  licenseLane: "original",
  method: "original-gloss",
  authored: STARTER_LEXICON_AUTHORED,
  reviewDue: STARTER_LEXICON_REVIEW_DUE,
  attestation: "single-source",
  note:
    "Gloss and example written originally for VersoPad; no dictionary " +
    "text copied or consulted for wording. Single-source: treat slang " +
    "era/region/origin tags as guidance, not attestation.",
});

export interface StarterSense {
  gloss: string;
  register: StarterRegister;
  era: StarterEra;
  region: StarterRegion;
  /** Community the usage comes from, when well established. */
  originCommunity?: string;
  example?: string;
  /** 0..1 confidence in gloss + tags for this sense. */
  confidence: number;
  provenance: StarterProvenance;
}

export interface StarterLexiconEntry {
  id: string;
  headword: string;
  variants: string[];
  pos: StarterPos;
  category: StarterCategory;
  senses: StarterSense[];
  /** Entry confidence: the weakest sense governs. */
  confidence: number;
  provenance: StarterProvenance;
}

type Row = readonly [
  headword: string,
  pos: StarterPos,
  gloss: string,
  register: StarterRegister,
  era: StarterEra,
  region: StarterRegion,
  confidence: number,
  example?: string,
  originCommunity?: string,
];

function build(category: StarterCategory, rows: readonly Row[]): StarterLexiconEntry[] {
  return rows.map((row) => {
    const [forms, pos, gloss, register, era, region, confidence, example, origin] = row;
    const [headword, ...variants] = forms.split("|").map((f) => normalizeWord(f));
    const sense: StarterSense = {
      gloss,
      register,
      era,
      region,
      ...(origin ? { originCommunity: origin } : {}),
      ...(example ? { example } : {}),
      confidence,
      provenance: PROVENANCE,
    };
    return Object.freeze({
      // POS in the id: homographs (ghost noun / ghost verb) stay
      // distinct entries instead of merging into one.
      id: `starter:${headword.replace(/'/g, "").replace(/\s+/g, "-")}:${pos}`,
      headword,
      variants: Object.freeze(variants) as string[],
      pos,
      category,
      senses: Object.freeze([Object.freeze(sense)]) as StarterSense[],
      confidence,
      provenance: PROVENANCE,
    });
  });
}

// ---------------------------------------------------------------------------
// Writing & music craft
// ---------------------------------------------------------------------------

const CRAFT: readonly Row[] = [
  ["allegory", "noun", "a story whose people and events stand for larger ideas, so the surface tale carries a second meaning underneath", "literary", "established", "general", 0.95],
  ["alliteration", "noun", "repeating the same opening sound in nearby words so a line sticks in the ear", "technical", "established", "general", 0.95, "cold corners, cracked concrete"],
  ["allusion", "noun", "a brief nod to a known story, song, or event that borrows its weight without stopping to explain it", "literary", "established", "general", 0.95],
  ["anaphora", "noun", "starting successive lines or clauses with the same words to build pressure and rhythm", "technical", "established", "general", 0.95, "we came hungry, we came honest, we came home"],
  ["antagonist", "noun", "the force or person standing against the main character, whose resistance gives the story its friction", "technical", "established", "general", 0.95],
  ["arc", "noun", "the path a character or story travels from where it starts to where it ends up changed", "technical", "established", "general", 0.95],
  ["assonance", "noun", "echoing the same vowel sound across nearby words, a softer cousin of rhyme", "technical", "established", "general", 0.95, "slow smoke over stone"],
  ["backstory", "noun", "what happened to a character before the story opens, revealed only as much as the present needs", "neutral", "established", "general", 0.95],
  ["bar", "noun", "in rap, one line of verse fitted to a measure of the beat; also the measure itself", "slang", "established", "us", 0.92, "he packed three meanings into one bar", "hip-hop culture"],
  ["beat", "noun", "the pulse under a song, and by extension the instrumental track a vocal rides on; in a script, a small pause or moment of action", "neutral", "established", "general", 0.95],
  ["bridge", "noun", "a contrasting middle section that leaves the main pattern and earns the return to it", "technical", "established", "general", 0.95],
  ["cadence", "noun", "the rise, fall, and timing of spoken lines — how the words land in time, not just what they say", "technical", "established", "general", 0.95],
  ["catharsis", "noun", "the release an audience feels when built-up emotion finally breaks open", "literary", "established", "general", 0.95],
  ["character", "noun", "a person in a story, built from what they want, what they hide, and what they do under pressure", "neutral", "established", "general", 0.95],
  ["chorus", "noun", "the repeating section of a song that carries its central feeling or claim", "neutral", "established", "general", 0.95],
  ["cliffhanger", "noun", "an ending that stops mid-crisis so the audience has to come back for the answer", "informal", "established", "general", 0.95],
  ["climax", "noun", "the highest-pressure point of a story, where the main conflict can no longer be avoided", "technical", "established", "general", 0.95],
  ["coda", "noun", "a closing passage after the main ending, like a last look back before the lights go out", "literary", "established", "general", 0.95],
  ["cold open", "noun", "starting a scene or episode already in motion, before any title or setup", "technical", "established", "us", 0.92],
  ["consonance", "noun", "repeating consonant sounds inside or at the ends of nearby words", "technical", "established", "general", 0.95, "black smoke, cracked throat"],
  ["couplet", "noun", "two lines paired together, often rhyming, that complete one thought", "technical", "established", "general", 0.95],
  ["cypher", "noun", "a circle of rappers or dancers taking turns performing while the others hold the energy", "slang", "established", "us", 0.9, "he stepped into the cypher with no written verse", "hip-hop culture"],
  ["delivery", "noun", "how a performer says the lines — breath, emphasis, speed, and attitude — apart from the words on the page", "technical", "established", "general", 0.95],
  ["denouement", "noun", "the unwinding after the climax, where loose threads settle and consequences show", "literary", "established", "general", 0.93],
  ["dialogue", "noun", "spoken exchange between characters, at its best doing two jobs at once: moving plot and revealing people", "neutral", "established", "general", 0.95],
  ["diction", "noun", "word choice as a style signal — formal or street, plain or ornate", "technical", "established", "general", 0.95],
  ["diss", "noun", "a track or line aimed at insulting a rival, meant to be heard by everyone watching the feud", "slang", "established", "us", 0.9, undefined, "hip-hop culture"],
  ["draft", "noun", "a working version of a piece, expected to be wrong in ways the next pass fixes", "neutral", "established", "general", 0.95],
  ["elegy", "noun", "a poem or song of mourning for someone or something lost", "literary", "established", "general", 0.95],
  ["ellipsis", "noun", "three dots marking words trailing off or left out, letting silence do the talking", "technical", "established", "general", 0.95],
  ["epigraph", "noun", "a short quotation placed at the front of a work to set its key before it starts", "literary", "established", "general", 0.95],
  ["epilogue", "noun", "a closing section after the story proper, showing where things landed", "literary", "established", "general", 0.95],
  ["exposition", "noun", "the background facts an audience needs, best smuggled in through action rather than announced", "technical", "established", "general", 0.95],
  ["fable", "noun", "a short tale, often with animals, built to deliver one clear lesson", "literary", "established", "general", 0.95],
  ["flashback", "noun", "a scene set earlier than the main timeline, shown out of order for effect", "technical", "established", "general", 0.95],
  ["flow", "noun", "how a rapper's syllables move over the beat — where they bunch, stretch, and land", "slang", "established", "us", 0.92, "her flow switches pockets every four bars", "hip-hop culture"],
  ["foreshadowing", "noun", "an early detail that quietly promises a later event, so the payoff feels earned", "technical", "established", "general", 0.95],
  ["free verse|freeverse", "noun", "poetry without a fixed meter or rhyme scheme, shaped by breath and image instead", "literary", "established", "general", 0.95],
  ["freestyle", "noun", "rapping improvised on the spot, or in looser usage any verse performed without a written script in hand", "slang", "established", "us", 0.9, undefined, "hip-hop culture"],
  ["genre", "noun", "a family of works sharing conventions an audience recognizes and a writer can honor or break", "neutral", "established", "general", 0.95],
  ["haiku", "noun", "a very short poem, traditionally three lines of five, seven, and five syllables, catching one moment", "literary", "established", "general", 0.93],
  ["hook", "noun", "the catchy repeated line or melody built to stay in a listener's head; also an opening that grabs attention fast", "informal", "established", "general", 0.93],
  ["hyperbole", "noun", "deliberate exaggeration for emphasis, saying more than is literally true to land the feeling", "technical", "established", "general", 0.95, "I told you a million times"],
  ["imagery", "noun", "language that makes the senses work — what a scene looks, sounds, smells, or feels like", "technical", "established", "general", 0.95],
  ["inciting incident", "noun", "the event that knocks the main character's normal life off balance and starts the story moving", "technical", "established", "general", 0.95],
  ["internal rhyme", "noun", "rhyming sounds placed inside a line rather than only at its end", "technical", "established", "general", 0.95, "I keep the heat in the beat when I speak"],
  ["intro", "noun", "the opening section that sets mood and stakes before the main body begins", "informal", "established", "general", 0.93],
  ["irony", "noun", "a gap between what is said or expected and what is meant or happens, often with a sting", "neutral", "established", "general", 0.95],
  ["juxtaposition", "noun", "placing two unlike things side by side so each changes how the other reads", "literary", "established", "general", 0.95],
  ["lyric", "noun", "the words of a song; as an adjective, personal and songlike rather than story-driven", "neutral", "established", "general", 0.95],
  ["metaphor", "noun", "calling one thing another thing outright, so its qualities carry over without a 'like' or 'as'", "technical", "established", "general", 0.95, "grief is a room with no door"],
  ["meter", "noun", "the repeating pattern of stressed and unstressed syllables that gives verse its underlying beat", "technical", "established", "general", 0.95],
  ["monologue", "noun", "one character speaking at length, alone or holding the floor", "neutral", "established", "general", 0.95],
  ["motif", "noun", "a recurring image, phrase, or object that gathers meaning each time it returns", "literary", "established", "general", 0.95],
  ["narrator", "noun", "the voice telling the story, who may be a character in it or standing outside it", "neutral", "established", "general", 0.95],
  ["ode", "noun", "a formal lyric poem praising or addressing its subject directly", "literary", "established", "general", 0.95],
  ["onomatopoeia", "noun", "a word that imitates the sound it names, like buzz or clang", "technical", "established", "general", 0.95],
  ["outro", "noun", "the closing section of a track, often where the voice loosens, repeats, or fades", "informal", "established", "us", 0.92],
  ["pacing", "noun", "how fast or slow a piece moves, controlled by scene length, sentence length, and where you cut", "technical", "established", "general", 0.95],
  ["paradox", "noun", "a statement that looks self-contradictory but holds a truth when you sit with it", "literary", "established", "general", 0.95],
  ["persona", "noun", "the performed self a writer or artist speaks through, related to but not identical with the real person", "literary", "established", "general", 0.95],
  ["personification", "noun", "giving human traits to something not human so it can act, want, or speak", "technical", "established", "general", 0.95, "the city never sleeps, it just pretends"],
  ["plot", "noun", "the chain of events in a story and the cause-and-effect links between them", "neutral", "established", "general", 0.95],
  ["plot twist", "noun", "a turn that reframes what the audience thought was happening", "informal", "established", "general", 0.93],
  ["point of view", "noun", "whose eyes and knowledge filter the story, and how close the telling sits to them", "technical", "established", "general", 0.95],
  ["prologue", "noun", "an opening section before the main story, often a different time, place, or voice", "literary", "established", "general", 0.95],
  ["protagonist", "noun", "the central character whose choices drive the story, whether or not they are likable", "technical", "established", "general", 0.95],
  ["punchline", "noun", "the line a setup has been aiming at, where the joke or the point lands", "informal", "established", "general", 0.95],
  ["refrain", "noun", "a line or phrase that returns at intervals, anchoring a poem or song", "literary", "established", "general", 0.95],
  ["resolution", "noun", "the settling of the main conflict, for better or worse, near a story's end", "technical", "established", "general", 0.95],
  ["rhyme", "noun", "matching sounds, usually at line ends, that link words by ear", "neutral", "established", "general", 0.95],
  ["rhythm", "noun", "the pattern of movement in language or music — where the weight falls and how it repeats", "neutral", "established", "general", 0.95],
  ["sample", "noun", "a borrowed slice of an existing recording reused inside a new track", "technical", "established", "us", 0.93, undefined, "hip-hop culture"],
  ["sarcasm", "noun", "saying the opposite of what you mean with an edge meant to cut", "neutral", "established", "general", 0.95],
  ["satire", "noun", "mockery aimed at power or folly, using humor to expose rather than just amuse", "literary", "established", "general", 0.95],
  ["scene", "noun", "a unit of story in one time and place, where something changes by the end of it", "technical", "established", "general", 0.95],
  ["setting", "noun", "where and when a story happens, and the pressures that place puts on everyone in it", "neutral", "established", "general", 0.95],
  ["simile", "noun", "a comparison using 'like' or 'as' that borrows one thing's qualities to light up another", "technical", "established", "general", 0.95, "quiet like a held breath"],
  ["slant rhyme", "noun", "a near rhyme where sounds almost match, close enough to feel linked but not identical", "technical", "established", "general", 0.95, "home / gone, said low"],
  ["soliloquy", "noun", "a character speaking their inner thoughts aloud, alone on stage", "literary", "established", "general", 0.95],
  ["sonnet", "noun", "a fourteen-line lyric poem, traditionally in iambic pentameter with a set rhyme scheme", "literary", "established", "general", 0.95],
  ["stanza", "noun", "a grouped set of lines in a poem, separated by blank space like a paragraph", "technical", "established", "general", 0.95],
  ["structure", "noun", "the arrangement of a work's parts — what comes first, what repeats, what is withheld", "technical", "established", "general", 0.95],
  ["subtext", "noun", "what a line means underneath what it says, carried by context and delivery", "technical", "established", "general", 0.95, "'I'm fine,' she said, packing a bag"],
  ["symbolism", "noun", "using objects or images to carry meanings larger than themselves", "literary", "established", "general", 0.95],
  ["syntax", "noun", "how words are ordered in a sentence, and the effects that ordering creates", "technical", "established", "general", 0.95],
  ["theme", "noun", "the underlying idea a work keeps circling, shown through events rather than stated as a lesson", "technical", "established", "general", 0.95],
  ["tone", "noun", "the attitude a voice takes toward its subject — tender, bitter, playful, cold", "technical", "established", "general", 0.95],
  ["tragedy", "noun", "a story where a character's flaws or fate drive them toward ruin the audience can see coming", "literary", "established", "general", 0.95],
  ["trope", "noun", "a recurring device or pattern audiences recognize, useful shorthand that can go stale", "informal", "established", "general", 0.93],
  ["verse", "noun", "a section of a song between choruses, or poetry as opposed to prose", "neutral", "established", "general", 0.95],
  ["villain", "noun", "a character who does harm on purpose, most interesting when their reasons make sense to them", "neutral", "established", "general", 0.95],
  ["voice", "noun", "the recognizable way a writer or performer sounds — word choice, rhythm, and stance combined", "technical", "established", "general", 0.95],
  ["wordplay", "noun", "playing with a word's sounds or double meanings so one line works on two levels", "informal", "established", "general", 0.95],
  ["worldbuilding", "noun", "inventing the rules, history, and texture of a fictional place so it feels lived in", "informal", "contemporary", "general", 0.93],
  // Wave 7 expansion: poetry forms & rhetoric.
  ["acrostic", "noun", "a poem whose line-opening letters spell a word or name down the side, a hidden signature in the margin", "technical", "established", "general", 0.94],
  ["anapest", "noun", "a metrical foot of two light syllables rolling into one stressed beat, da-da-DUM", "technical", "established", "general", 0.94, "in the DARK of the NIGHT"],
  ["apostrophe", "noun", "in rhetoric, turning to address someone absent, dead, or not human as if they could hear you", "literary", "established", "general", 0.92, "O night, keep what I told you"],
  ["ballad", "noun", "a story-song in short rhyming stanzas, built to be remembered and passed mouth to mouth", "literary", "established", "general", 0.95],
  ["blank verse", "noun", "unrhymed iambic pentameter, the steady five-beat line English drama and epic lean on", "technical", "established", "general", 0.94],
  ["caesura", "noun", "a deliberate pause inside a line of verse, a breath the meter makes room for", "technical", "established", "general", 0.94, "I came home — and nobody was there"],
  ["chiasmus", "noun", "a mirrored arrangement where the second half of a phrase reverses the first, AB then BA", "technical", "established", "general", 0.93, "ask not what the song owes you, but what you owe the song"],
  ["cinquain", "noun", "a five-line poem that swells and narrows by syllable or word count, small and shaped like a breath", "literary", "established", "general", 0.92],
  ["concrete poem", "noun", "a poem whose words are arranged into a visible shape that is part of its meaning", "literary", "established", "general", 0.93],
  ["dactyl", "noun", "a metrical foot of one stressed syllable falling into two light ones, DUM-da-da", "technical", "established", "general", 0.94, "MER-ci-ful, TEN-der-ly"],
  ["dramatic monologue", "noun", "a poem spoken by a character who reveals more about themselves than they mean to", "literary", "established", "general", 0.94],
  ["ekphrasis", "noun", "writing that answers a work of visual art, describing it while arguing with what it shows", "literary", "established", "general", 0.92],
  ["enjambment", "noun", "letting a sentence run past the end of a verse line without pausing, so sense and line pull against each other", "technical", "established", "general", 0.94],
  ["envoy", "noun", "a short closing stanza that sends a poem out into the world, often addressing the reader directly", "literary", "established", "general", 0.92],
  ["epistrophe", "noun", "ending successive lines or clauses with the same words, hammering the point home at the close", "technical", "established", "general", 0.93, "we did it for the block, we bled for the block"],
  ["ghazal", "noun", "a lyric form of independent rhyming couplets bound by a refrain, traditionally circling love and loss", "literary", "established", "general", 0.92],
  ["iamb", "noun", "a metrical foot of one light syllable rising into a stressed one, da-DUM, the heartbeat of English verse", "technical", "established", "general", 0.95, "the NIGHT, the ROAD, the LONG way HOME"],
  ["iambic pentameter", "noun", "a line of five iambs, ten syllables alternating light and stressed, close to the grain of spoken English", "technical", "established", "general", 0.95],
  ["limerick", "noun", "a five-line comic poem with an AABBA rhyme scheme and a bounce that begs for a punchline", "literary", "established", "general", 0.94],
  ["narrative poem", "noun", "a poem that tells a story with characters and events, verse doing the work of fiction", "literary", "established", "general", 0.94],
  ["pantoum", "noun", "a form where lines repeat in a woven pattern, each stanza recycling lines from the one before", "literary", "established", "general", 0.92],
  ["pastoral", "noun", "writing that idealizes country life and shepherds, often to comment on the city it pretends to leave", "literary", "established", "general", 0.93],
  ["prose poem", "noun", "a piece set in paragraphs like prose but working by image, compression, and music like a poem", "literary", "established", "general", 0.93],
  ["quatrain", "noun", "a stanza of four lines, the most common building block of ballads and hymns", "technical", "established", "general", 0.95],
  ["sestina", "noun", "a demanding form of six six-line stanzas rotating the same six end-words in a set pattern", "literary", "established", "general", 0.92],
  ["spondee", "noun", "a metrical foot of two stressed syllables side by side, heavy as two boots landing", "technical", "established", "general", 0.93, "HEART-BREAK, STONE-COLD"],
  ["tanka", "noun", "a short Japanese form of five lines, traditionally 5-7-5-7-7 syllables, turning on a shift of feeling", "literary", "established", "general", 0.92],
  ["tercet", "noun", "a stanza or unit of three lines, often rhyming or linked to the next three", "technical", "established", "general", 0.94],
  ["trochee", "noun", "a metrical foot of one stressed syllable dropping into a light one, DUM-da", "technical", "established", "general", 0.94, "TROU-ble, DOU-ble"],
  ["villanelle", "noun", "a nineteen-line form built on two refrains that keep returning, suited to obsession and grief", "literary", "established", "general", 0.93],
  ["volta", "noun", "the turn in a poem, especially a sonnet, where the argument or feeling shifts direction", "technical", "established", "general", 0.93],
  // Wave 7 expansion: screenwriting & screen craft.
  ["action line", "noun", "the descriptive lines of a screenplay that say only what the camera can see and the mic can hear", "technical", "established", "general", 0.93],
  ["act break", "noun", "the hinge between major movements of a script, where the story commits to a new direction", "technical", "established", "general", 0.93],
  ["blocking", "noun", "planning where performers stand and move in a scene so the action reads clearly on camera or stage", "technical", "established", "general", 0.93],
  ["close-up|closeup", "noun", "a shot framed tight on a face or object so small reactions carry large weight", "technical", "established", "general", 0.94],
  ["coverage", "noun", "in screenwriting, a reader's report summarizing and judging a script; on set, the extra angles shot to cover a scene", "technical", "established", "us", 0.9],
  ["establishing shot", "noun", "a wide opening shot that tells the audience where they are before the scene narrows in", "technical", "established", "general", 0.94],
  ["fade in", "noun", "the standard opening transition of a screenplay, picture rising out of black", "technical", "established", "general", 0.93],
  ["fade out", "noun", "the closing transition of a screenplay or scene, picture sinking back into black", "technical", "established", "general", 0.93],
  ["flash forward", "noun", "a scene set later than the main timeline, shown early to plant dread or curiosity", "technical", "established", "general", 0.93],
  ["insert shot", "noun", "a close shot of a detail — a hand, a letter, a key — cut in to make sure the audience notices it", "technical", "established", "general", 0.92],
  ["jump cut", "noun", "an edit that skips time inside the same shot, making the subject lurch forward in place", "technical", "established", "general", 0.93],
  ["logline", "noun", "a one-or-two-sentence pitch of a story: who wants what, what blocks them, what it costs", "technical", "established", "us", 0.93, "a getaway driver who swore off the life takes one last job to save his brother"],
  ["match cut", "noun", "an edit linking two shots by shape, movement, or idea so the cut itself makes a comparison", "technical", "established", "general", 0.93],
  ["montage", "noun", "a compressed sequence of short shots that shows time passing, training, or change without full scenes", "technical", "established", "general", 0.94],
  ["parenthetical", "noun", "a small direction under a character's name in a script, steering how one line is played", "technical", "established", "general", 0.92, "(quietly, not looking up)"],
  ["pilot", "noun", "the first episode of a series, written to prove the world, cast, and engine can run for seasons", "technical", "established", "us", 0.93],
  ["pitch", "noun", "a short spoken sell of a story to someone who can green-light, buy, or champion it", "informal", "established", "us", 0.92],
  ["screenplay", "noun", "a script written for film, formatted so one page runs about one minute of screen time", "technical", "established", "general", 0.95],
  ["script doctor", "noun", "a writer hired to fix a troubled script — structure, dialogue, or ending — often without credit", "informal", "established", "us", 0.9],
  ["shooting script", "noun", "the locked, production-ready version of a script with scene numbers the crew schedules around", "technical", "established", "general", 0.92],
  ["showrunner", "noun", "the writer-producer who runs a television series day to day and answers for its creative voice", "technical", "contemporary", "us", 0.92],
  ["slugline|scene heading", "noun", "the screenplay line that opens a scene with interior or exterior, location, and time of day", "technical", "established", "us", 0.93, "INT. STUDIO APARTMENT - NIGHT"],
  ["spec script", "noun", "a screenplay written on speculation, without a buyer, to sell or to prove the writer's craft", "technical", "established", "us", 0.92],
  ["storyboard", "noun", "a sequence of drawings planning shots in order, so a scene can be seen before it is filmed", "technical", "established", "general", 0.94],
  ["subplot", "noun", "a secondary storyline running beside the main plot, echoing or complicating its theme", "technical", "established", "general", 0.94],
  ["table read", "noun", "the cast reading a script aloud together for the first time, hearing what works and what dies", "technical", "established", "us", 0.92],
  ["teaser", "noun", "the short opening of an episode before the credits, built to hook before the title lands", "technical", "established", "us", 0.91],
  ["transition", "noun", "in a script, the instruction for how one scene gives way to the next; in prose, the bridge between passages", "technical", "established", "general", 0.93],
  ["treatment", "noun", "a prose telling of a screen story, scene by scene, written before or instead of a full script", "technical", "established", "us", 0.92],
  ["voiceover|voice-over", "noun", "narration or a character's thoughts heard over the picture while the speaker is not seen talking", "technical", "established", "general", 0.94],
  ["wide shot", "noun", "a framing that takes in a whole place or full bodies, showing people small inside their world", "technical", "established", "general", 0.93],
  ["writers room", "noun", "the team of writers who break and write a television season together under the showrunner", "technical", "contemporary", "us", 0.92],
  // Wave 7 expansion: music & production craft.
  ["ad-lib|adlib", "noun", "an improvised vocal aside layered around a main take — echoes, shouts, and answers that fill the gaps", "slang", "established", "us", 0.9, "the ad-libs carry the whole outro", "hip-hop culture"],
  ["arrangement", "noun", "how a song's parts are ordered and layered — what enters, what drops out, and when", "technical", "established", "general", 0.94],
  ["backbeat", "noun", "the accent on beats two and four that makes a groove nod instead of march", "technical", "established", "general", 0.93],
  ["bassline", "noun", "the low melodic line under a track, carrying both rhythm and harmony in its pocket", "technical", "established", "general", 0.94],
  ["bpm", "noun", "beats per minute, the number that pins down a track's tempo", "technical", "established", "general", 0.94, "the beat sits at 92 bpm"],
  ["breakbeat", "noun", "a drum break chopped and looped into a new rhythm, a founding move of hip-hop production", "technical", "established", "us", 0.91, undefined, "hip-hop culture"],
  ["chord progression", "noun", "the sequence of chords a song cycles through, the harmonic road the melody travels", "technical", "established", "general", 0.94],
  ["count-in", "noun", "the clicks or stick hits before a take that give everyone the tempo to enter on", "technical", "established", "general", 0.93],
  ["crossfade", "noun", "an edit where one sound fades out as another fades in, overlapping at the seam", "technical", "established", "general", 0.93],
  ["demo", "noun", "a rough recording made to test a song or pitch it, before anyone pays for polish", "informal", "established", "general", 0.93],
  ["drop", "noun", "the moment a track's full weight lands after a build, or the release of a song itself", "informal", "contemporary", "general", 0.9],
  ["falsetto", "noun", "the light, high register above a singer's normal range, airy where the chest voice is solid", "technical", "established", "general", 0.94],
  ["harmony", "noun", "notes sounding together in support of a melody, or a second vocal line shadowing the first", "technical", "established", "general", 0.95],
  ["hi-hat", "noun", "the paired cymbals whose ticking subdivisions stitch a drum pattern together", "technical", "established", "general", 0.94],
  ["instrumental", "noun", "a track without lead vocals, the beat standing on its own for a writer to work over", "neutral", "established", "general", 0.94],
  ["key signature", "noun", "the set of sharps or flats that tells a player which scale a piece lives in", "technical", "established", "general", 0.94],
  ["melody", "noun", "the main tune of a song, the line a listener can hum back after one hearing", "neutral", "established", "general", 0.95],
  ["metronome", "noun", "a device or click that marks steady time so practice and takes stay honest", "technical", "established", "general", 0.94],
  ["mixdown", "noun", "the final blending of all tracks into one stereo file, balances and effects committed", "technical", "established", "general", 0.92],
  ["modulation", "noun", "shifting a song into a new key, often near the end to lift the final chorus", "technical", "established", "general", 0.93],
  ["octave", "noun", "the distance between a note and the next note of the same name, double or half its frequency", "technical", "established", "general", 0.94],
  ["overdub", "verb", "to record an additional part over an existing take, stacking layers one pass at a time", "technical", "established", "general", 0.93],
  ["pitch correction", "noun", "software that nudges sung notes toward their target pitch, from invisible polish to audible effect", "technical", "contemporary", "general", 0.93],
  ["pocket", "noun", "the sweet spot in a groove where a vocal or instrument sits locked against the drums", "slang", "established", "us", 0.9, "he raps right in the pocket, never rushing the snare", "hip-hop culture"],
  ["pre-chorus|prechorus", "noun", "the ramp section between verse and chorus that builds tension the chorus releases", "technical", "established", "general", 0.93],
  ["punch-in|punch in", "noun", "re-recording a short stretch inside an existing take to fix a line without redoing the whole verse", "technical", "established", "general", 0.92],
  ["quantization", "noun", "snapping recorded notes to the timing grid, tightening a performance toward mechanical precision", "technical", "established", "general", 0.92],
  ["reverb", "noun", "the wash of reflected sound that places a voice in a room, real or invented", "technical", "established", "general", 0.94],
  ["riff", "noun", "a short, repeated musical phrase that gives a song its fingerprint", "informal", "established", "general", 0.93],
  ["scale", "noun", "an ordered set of notes a melody draws from, the palette a key allows", "technical", "established", "general", 0.94],
  ["snare", "noun", "the crisp, rattling drum that cracks on the backbeat and anchors a groove", "technical", "established", "general", 0.94],
  ["syncopation", "noun", "accenting the off-beats where the ear does not expect weight, making rhythm lean and bounce", "technical", "established", "general", 0.93],
  ["tempo", "noun", "the speed of a piece, how fast the beat pulses underneath everything else", "technical", "established", "general", 0.95],
  ["topline", "noun", "the vocal melody and lyric written over a finished beat, the part a listener sings back", "technical", "contemporary", "us", 0.91],
  ["vocal chain", "noun", "the ordered run of processing on a voice — cleanup, tone, dynamics, space — from raw take to finished sound", "technical", "contemporary", "general", 0.92],
  ["vocal run", "noun", "a quick cascade of notes sung on one syllable, showing control at speed", "technical", "established", "general", 0.92],
  ["vocal stack", "noun", "multiple takes of the same line layered together so one voice sounds like a choir of itself", "technical", "contemporary", "general", 0.91],
  // Wave 7 expansion: journal & writing process.
  ["beta reader", "noun", "a test reader who reports where a draft confused, bored, or moved them before publication", "informal", "contemporary", "online", 0.91],
  ["blurb", "noun", "the short promotional summary on a book's cover or page, written to make a stranger pick it up", "informal", "established", "general", 0.93],
  ["brain dump", "noun", "emptying everything in your head onto the page without order or judgment, to sort later", "informal", "contemporary", "general", 0.91],
  ["bullet journal", "noun", "a notebook system of rapid logs, trackers, and lists kept in one place by hand", "informal", "contemporary", "online", 0.9],
  ["byline", "noun", "the line naming who wrote a piece, credit printed where readers can see it", "technical", "established", "general", 0.93],
  ["commonplace book", "noun", "a personal notebook of copied passages, ideas, and observations kept for later use", "literary", "historical", "general", 0.92],
  ["copyedit", "verb", "to correct a manuscript's grammar, spelling, and consistency without reshaping its argument", "technical", "established", "general", 0.93],
  ["critique partner", "noun", "a fellow writer who trades honest feedback on drafts, each sharpening the other's work", "informal", "contemporary", "online", 0.91],
  ["developmental edit", "noun", "big-picture revision of structure, pacing, and character before sentence-level polish begins", "technical", "contemporary", "general", 0.92],
  ["diary", "noun", "a dated record of days as they were lived, written for the writer rather than an audience", "neutral", "established", "general", 0.95],
  ["freewriting", "noun", "writing continuously without stopping to correct, outrunning the inner editor on purpose", "technical", "established", "general", 0.93],
  ["gratitude journal", "noun", "a notebook practice of recording what went right or what you are thankful for, entry by entry", "informal", "contemporary", "general", 0.9],
  ["journaling", "noun", "the regular practice of writing entries to think, remember, and process on paper", "neutral", "contemporary", "general", 0.93],
  ["lede", "noun", "the opening of a news story that carries its most important facts up front", "technical", "established", "us", 0.92],
  ["line edit", "noun", "sentence-by-sentence revision for clarity, rhythm, and voice, after the structure is settled", "technical", "contemporary", "general", 0.92],
  ["manuscript", "noun", "the author's complete draft of a work before it is typeset and published", "neutral", "established", "general", 0.95],
  ["marginalia", "noun", "notes, marks, and arguments written in the margins of a text by its reader", "literary", "established", "general", 0.93],
  ["memoir", "noun", "a true story from the author's life, shaped like a narrative rather than a full biography", "literary", "established", "general", 0.94],
  ["morning pages", "noun", "a daily practice of longhand stream-of-consciousness pages written first thing, before the critic wakes", "informal", "contemporary", "general", 0.9],
  ["nut graf", "noun", "the paragraph in a feature story that states plainly why the story matters now", "technical", "established", "us", 0.9],
  ["outline", "noun", "a plan of a work's parts in order, the skeleton a draft is fleshed out on", "neutral", "established", "general", 0.95],
  ["proofread", "verb", "to read a near-final text hunting the last typos and errors before it ships", "neutral", "established", "general", 0.94],
  ["pull quote", "noun", "a striking line lifted from an article and displayed large to pull readers in", "technical", "established", "general", 0.92],
  ["query letter", "noun", "a short pitch letter asking an agent or editor to consider a manuscript", "technical", "established", "us", 0.92],
  ["revision", "noun", "re-seeing and reworking a draft, where most writing actually becomes good", "neutral", "established", "general", 0.95],
  ["stream of consciousness", "noun", "writing that follows thought as it flows, unfiltered, associative, and present-tense", "literary", "established", "general", 0.94],
  ["synopsis", "noun", "a compressed summary of a whole story, ending included, used to sell or plan it", "technical", "established", "general", 0.94],
  ["word count", "noun", "the number of words in a piece, a rough measure of length and daily progress", "neutral", "established", "general", 0.94],
  ["writer's block", "noun", "the stuck state where words will not come, from fear, fatigue, or a problem in the work itself", "informal", "established", "general", 0.93],
  ["writing sprint", "noun", "a timed burst of drafting against the clock, trading perfection for momentum", "informal", "contemporary", "online", 0.91],
  // Wave 11 expansion: narrative, rhetoric, screen, music, publishing.
  ["antihero", "noun", "a central character who lacks the usual heroic virtues — selfish, damaged, or morally gray — yet holds the audience's allegiance anyway", "literary", "established", "general", 0.94],
  ["archetype", "noun", "a recurring character type or story pattern audiences recognize at once, like the mentor, the trickster, or the reluctant hero", "technical", "established", "general", 0.94],
  ["beat sheet", "noun", "a one-page map of a story's major beats in order, used to test structure before drafting scenes", "technical", "established", "us", 0.92],
  ["characterization", "noun", "the methods a writer uses to reveal who a character is — choices, speech, habits, and what others say about them", "technical", "established", "general", 0.94],
  ["chekhov's gun", "noun", "the principle that a detail shown early, like a gun on the wall, should matter later or be cut", "literary", "established", "general", 0.93],
  ["coming of age", "noun", "a story about a young person crossing into adult knowledge, losing innocence and gaining a self", "literary", "established", "general", 0.94],
  ["deus ex machina", "noun", "a sudden, unearned rescue that solves the plot from outside its own logic, named for gods lowered onto Greek stages", "literary", "established", "general", 0.93],
  ["foil", "noun", "a character whose contrasting traits throw the main character's qualities into sharper relief", "technical", "established", "general", 0.93],
  ["frame story", "noun", "a story told inside another story, where the outer tale explains why the inner one is being told", "literary", "established", "general", 0.93],
  ["in medias res", "phrase", "opening in the middle of the action and filling in what came before as the story moves", "literary", "established", "general", 0.93, "the novel opens in medias res, mid-argument, bags already packed"],
  ["macguffin", "noun", "an object everyone in the story chases — a briefcase, a jewel, a file — whose real job is to move the plot", "technical", "established", "general", 0.92],
  ["mary sue", "noun", "a character written as flawlessly capable and universally adored, with no weakness the story will test", "informal", "contemporary", "online", 0.88],
  ["unreliable narrator", "noun", "a teller whose account the audience learns not to trust, through bias, blindness, or outright lying", "literary", "established", "general", 0.94],
  ["red herring", "noun", "a clue or suspect planted to mislead, drawing attention away from the real answer", "technical", "established", "general", 0.94],
  ["rising action", "noun", "the stretch of a story where complications stack and pressure builds toward the climax", "technical", "established", "general", 0.94],
  ["falling action", "noun", "the stretch after the climax where consequences play out and tension drains toward the ending", "technical", "established", "general", 0.94],
  ["stakes", "noun", "what a character stands to gain or lose, the reason the audience should care how it turns out", "technical", "established", "general", 0.94, "raise the stakes: it is not the job, it is custody of his kid"],
  ["midpoint", "noun", "the turn at a story's center where the goal, the stakes, or the hero's understanding shifts for good", "technical", "established", "general", 0.92],
  ["plot hole", "noun", "a gap or contradiction in a story's logic that the audience can see through", "informal", "established", "general", 0.92],
  ["plot armor", "noun", "the invisible protection that keeps a favored character alive through dangers that kill everyone else", "informal", "contemporary", "online", 0.88],
  ["prequel", "noun", "a work released later but set before an earlier story, showing how its world or characters began", "neutral", "established", "general", 0.94],
  ["sequel", "noun", "a work that continues an earlier story, picking up its characters or world after the first ending", "neutral", "established", "general", 0.94],
  ["trilogy", "noun", "a set of three connected works that form one larger arc with a beginning, middle, and end", "neutral", "established", "general", 0.95],
  ["novella", "noun", "a work of fiction longer than a short story and shorter than a novel, built around one concentrated arc", "literary", "established", "general", 0.94],
  ["short story", "noun", "a brief work of fiction that aims at one effect, one turn, or one slice of a life", "neutral", "established", "general", 0.95],
  ["flash fiction", "noun", "a complete story told in very few words, often under a thousand, where every line carries weight", "literary", "contemporary", "general", 0.92],
  ["vignette", "noun", "a short, impressionistic scene or sketch that captures a moment rather than a full plot", "literary", "established", "general", 0.93],
  ["anecdote", "noun", "a short, true-seeming story told to illustrate a point or reveal a person in one incident", "neutral", "established", "general", 0.94],
  ["parable", "noun", "a brief story built to teach a moral or spiritual lesson through a simple, memorable situation", "literary", "established", "general", 0.94],
  ["dystopia", "noun", "an imagined society gone wrong — controlled, broken, or cruel — used to warn the real one", "literary", "established", "general", 0.94],
  ["anadiplosis", "noun", "repeating the last word of one clause at the start of the next, chaining ideas link by link", "technical", "established", "general", 0.92, "fear leads to silence, silence leads to surrender"],
  ["antithesis", "noun", "setting opposed ideas in parallel structure so the contrast itself makes the argument", "technical", "established", "general", 0.93, "we came to build, not to beg"],
  ["asyndeton", "noun", "dropping conjunctions between items in a list so the phrases hit fast and hard", "technical", "established", "general", 0.92, "he ran, he hid, he lied, he lived"],
  ["polysyndeton", "noun", "repeating conjunctions between every item in a list, slowing the line into a heavy procession", "technical", "established", "general", 0.92, "and the rain and the rent and the long road home"],
  ["litotes", "noun", "understatement by negating the opposite, saying a thing is not bad when you mean it is very good", "literary", "established", "general", 0.92, "not a bad verse for a first take"],
  ["metonymy", "noun", "naming a thing by something closely associated with it, like calling the film industry Hollywood", "technical", "established", "general", 0.93],
  ["synecdoche", "noun", "letting a part stand for the whole or the whole for a part, like wheels for a car", "technical", "established", "general", 0.92],
  ["oxymoron", "noun", "pairing contradictory words on purpose so the clash names a feeling neither word holds alone", "technical", "established", "general", 0.94, "deafening silence, bitter mercy"],
  ["euphemism", "noun", "a softer word swapped in for a harsh or taboo one, cushioning what it still means", "neutral", "established", "general", 0.94],
  ["rhetorical question", "noun", "a question asked for effect rather than an answer, because the answer is meant to be obvious", "technical", "established", "general", 0.94, "who among us has not lied to survive?"],
  ["zeugma", "noun", "one verb yoked to two objects in different senses, so a single word does double duty", "literary", "established", "general", 0.91, "she lost her keys and her temper"],
  ["end rhyme", "noun", "rhyme placed at the ends of lines, the most familiar pattern in songs and verse", "technical", "established", "general", 0.94],
  ["eye rhyme", "noun", "words that look like they should rhyme from their spelling but do not sound alike", "technical", "established", "general", 0.92, "love and move, paired on the page only"],
  ["perfect rhyme", "noun", "a rhyme where the stressed vowel and everything after it match exactly", "technical", "established", "general", 0.94, "night and light, stone and alone"],
  ["rhyme scheme", "noun", "the pattern of rhymes across a stanza, usually mapped with letters like ABAB", "technical", "established", "general", 0.94],
  ["hexameter", "noun", "a line of six metrical feet, the long rolling measure of classical epic", "technical", "established", "general", 0.93],
  ["tetrameter", "noun", "a line of four metrical feet, quick and songlike in English verse", "technical", "established", "general", 0.93],
  ["heroic couplet", "noun", "a rhyming pair of iambic pentameter lines, the workhorse of English narrative poetry", "literary", "established", "general", 0.92],
  ["prose", "noun", "ordinary written language in sentences and paragraphs, as opposed to verse arranged in lines", "neutral", "established", "general", 0.95],
  ["doggerel", "noun", "rough, comic verse with clumsy rhythm and rhyme, sometimes deliberately so", "literary", "established", "general", 0.92],
  ["bottle episode", "noun", "an episode shot cheaply in one location with the regular cast, where character has to carry what budget cannot", "technical", "established", "us", 0.91],
  ["cold read", "noun", "reading a script or part aloud with no rehearsal, to hear it fresh or test an actor on the spot", "technical", "established", "us", 0.91],
  ["fourth wall", "noun", "the imaginary wall between performers and audience, which some works break by speaking straight through it", "technical", "established", "general", 0.93],
  ["greenlight", "verb", "to approve a project for production, committing the money and the schedule behind it", "informal", "established", "us", 0.91],
  ["option", "verb", "to buy the exclusive right to develop a book or script for film within a set window of time", "technical", "established", "us", 0.9],
  ["page-one rewrite", "noun", "starting a script over from the first page, keeping the premise and little else", "technical", "established", "us", 0.91],
  ["punch-up", "noun", "a pass over a comedy script that sharpens jokes and adds new ones without rebuilding the story", "informal", "established", "us", 0.9],
  ["room tone", "noun", "the recorded sound of a quiet set, laid under edits so silence does not sound like a hole", "technical", "established", "general", 0.91],
  ["series bible", "noun", "the document that lays out a show's world, characters, and episode engine for everyone who writes it", "technical", "established", "us", 0.91],
  ["staff writer", "noun", "the entry-level writer on a television staff, learning the room while contributing scripts", "technical", "established", "us", 0.92],
  ["story editor", "noun", "a senior writer on a television staff who helps shape other writers' scripts as well as their own", "technical", "established", "us", 0.91],
  ["writer-producer", "noun", "a television writer who also carries producer duties, from casting calls to the edit bay", "technical", "established", "us", 0.91],
  ["808", "noun", "the deep, tuned kick-drum sound from a classic drum machine, now the low-end backbone of trap and much of rap", "slang", "contemporary", "us", 0.9, "the 808 slides under the whole hook", "hip-hop culture"],
  ["arpeggio", "noun", "the notes of a chord played one after another instead of together, outlining the harmony in motion", "technical", "established", "general", 0.94],
  ["baritone", "noun", "a male singing voice between tenor and bass, warm and weighty without reaching the floor", "technical", "established", "general", 0.94],
  ["soprano", "noun", "the highest singing voice range, bright enough to carry over a full arrangement", "technical", "established", "general", 0.94],
  ["alto", "noun", "a low female singing voice, or the harmony part that sits under the soprano line", "technical", "established", "general", 0.94],
  ["tenor", "noun", "a high male singing voice, or the part written in that range", "technical", "established", "general", 0.94],
  ["countermelody", "noun", "a second melodic line woven against the main one, answering it without stealing the spotlight", "technical", "established", "general", 0.92],
  ["de-esser", "noun", "a processor that tames harsh sibilance, the spitting edge on s and sh sounds in a vocal", "technical", "contemporary", "general", 0.92],
  ["distortion", "noun", "the gritty breakup of a signal pushed past clean, adding harmonics and aggression to a sound", "technical", "established", "general", 0.93],
  ["equalization", "noun", "boosting or cutting ranges of frequencies to shape a sound's tone, often shortened to EQ", "technical", "established", "general", 0.93],
  ["gain staging", "noun", "setting levels at each step of a recording chain so nothing clips and nothing drowns in noise", "technical", "contemporary", "general", 0.91],
  ["headroom", "noun", "the space between a signal's loudest peaks and the point where it distorts, kept as safety margin", "technical", "established", "general", 0.92],
  ["limiter", "noun", "a processor that stops a signal from passing a ceiling, catching peaks a compressor would miss", "technical", "established", "general", 0.92],
  ["mastering", "noun", "the final polish of a finished mix for release, balancing loudness and tone across every playback system", "technical", "established", "general", 0.93],
  ["sidechain", "noun", "using one signal to control a processor on another, like a kick drum ducking the bass on every hit", "technical", "contemporary", "general", 0.91],
  ["stem", "noun", "one grouped element of a mix — drums, vocals, synths — exported separately for remixing or sync work", "technical", "contemporary", "general", 0.92],
  ["literary agent", "noun", "a professional who represents writers to publishers, selling manuscripts and negotiating the deals", "technical", "established", "general", 0.93],
  ["backlist", "noun", "a publisher's older titles that keep selling year after year, the quiet engine under new releases", "technical", "established", "general", 0.92],
  ["copyright", "noun", "the legal right that controls who may copy, adapt, or sell a creative work, and for how long", "neutral", "established", "general", 0.95],
  ["deadline", "noun", "the date or hour work is due, the fixed point a draft organizes itself around", "neutral", "established", "general", 0.95],
  ["editor", "noun", "the person who shapes a manuscript with its writer, from structure down to the last comma", "neutral", "established", "general", 0.95],
  ["galley", "noun", "a pre-publication proof of a book, sent out for review and final correction before printing", "technical", "established", "general", 0.92],
  ["imprint", "noun", "a brand or division inside a publishing house, with its own list and editorial taste", "technical", "established", "general", 0.92],
  ["pen name", "noun", "a false name a writer publishes under, for privacy, genre, or a fresh start", "neutral", "established", "general", 0.94],
  ["royalty", "noun", "the writer's share of each sale, paid as a percentage after any advance earns out", "technical", "established", "general", 0.93],
  ["self-publishing", "noun", "releasing a book yourself, keeping control and royalties while carrying the costs and the marketing", "technical", "contemporary", "general", 0.93],
  ["slush pile", "noun", "the stack of unsolicited manuscripts an agent or editor reads through hunting for the one", "informal", "established", "us", 0.91],
  ["submission", "noun", "a manuscript sent to an agent, editor, or journal for consideration, and the act of sending it", "technical", "established", "general", 0.93],
  // Wave 15 expansion: narrative form, poetry & rhetoric,
  // screen, music & rap production.
  ["analepsis", "noun", "a flashback named in narratology: the telling steps back to an earlier time, then returns to the present line of the story", "technical", "established", "general", 0.93],
  ["prolepsis", "noun", "a flash-forward in narratology: the telling leaps ahead to a later event, then comes back to earn its way there", "technical", "established", "general", 0.93],
  ["focalization", "noun", "the angle of perception a narrative is filtered through — whose senses and knowledge limit what the reader is shown", "technical", "established", "general", 0.93],
  ["free indirect discourse", "noun", "narration that slips inside a character's thoughts without quotation marks, blending the narrator's voice with the character's own", "technical", "established", "general", 0.93],
  ["interior monologue", "noun", "a character's unspoken thoughts rendered directly on the page, as they arrive rather than as they would be explained", "technical", "established", "general", 0.93],
  ["first person", "noun", "narration told by an 'I' inside the story, limited to what that teller saw, knows, and is willing to admit", "technical", "established", "general", 0.93],
  ["third person", "noun", "narration told from outside the characters, by a voice that can range from one mind to every mind in the room", "technical", "established", "general", 0.93],
  ["present tense", "noun", "telling a story as it happens, trading the safety of hindsight for immediacy and uncertainty", "technical", "established", "general", 0.93],
  ["past tense", "noun", "telling a story after it happened, the default gear of fiction, where the teller already knows how it ends", "technical", "established", "general", 0.93],
  ["dialogue tag", "noun", "the small attribution after a spoken line — she said, he whispered — that tells the reader who is talking", "technical", "established", "general", 0.93],
  ["info dump", "noun", "a heavy block of background delivered all at once, where the story stops so the author can explain the world", "informal", "established", "general", 0.93],
  ["show don't tell", "phrase", "the craft rule that a scene should let readers witness feeling and fact through action instead of being handed conclusions", "informal", "established", "general", 0.92, "don't say she was furious; show the plate hitting the wall"],
  ["telling detail", "noun", "one concrete, chosen particular that reveals a whole character, place, or era without a paragraph of description", "technical", "established", "general", 0.93],
  ["leitmotif", "noun", "a recurring musical or literary phrase tied to a person or idea, gathering meaning each time it returns", "literary", "established", "general", 0.93],
  ["callback", "noun", "a later line that deliberately echoes an earlier one, so the audience feels the story remembering itself", "informal", "established", "general", 0.93],
  ["payoff", "noun", "the moment a setup delivers what it promised, the answer or explosion the earlier planting was for", "informal", "established", "general", 0.93],
  ["setup", "noun", "the early planting of a fact, object, or line whose real purpose only becomes clear when it pays off later", "informal", "established", "general", 0.93],
  ["open ending", "noun", "a closing that leaves the central question unresolved on purpose, handing the last judgment to the audience", "literary", "established", "general", 0.93],
  ["bildungsroman", "noun", "a novel of formation, following a young protagonist's education by experience into an adult self", "literary", "established", "general", 0.93],
  ["gothic", "adjective", "of a dark, atmospheric mode of fiction built on decayed places, buried secrets, and dread that will not stay buried", "literary", "established", "general", 0.93],
  ["magical realism", "noun", "a mode where impossible things occur inside an otherwise ordinary world and nobody in the story stops to explain them", "literary", "established", "general", 0.93],
  ["speculative fiction", "noun", "the umbrella for fiction that asks what if — science fiction, fantasy, horror, and every hybrid between them", "neutral", "established", "general", 0.93],
  ["microfiction", "noun", "a complete story compressed to a few hundred words or fewer, where implication carries most of the weight", "literary", "contemporary", "general", 0.93],
  ["epistolary", "adjective", "told through documents — letters, messages, diary entries — so the story assembles itself from what characters wrote", "literary", "established", "general", 0.93],
  ["verse novel", "noun", "a novel-length story told in poems instead of prose chapters, trading exposition for image and breath", "literary", "established", "general", 0.93],
  ["graphic novel", "noun", "a long-form story told in sequential art, panels and words carrying the narrative together", "neutral", "established", "general", 0.93],
  ["preface", "noun", "the author's own introduction to a book, explaining how or why it came to be written", "neutral", "established", "general", 0.93],
  ["foreword", "noun", "an introduction written by someone other than the author, lending the book their name and blessing", "neutral", "established", "general", 0.93],
  ["afterword", "noun", "a closing note after the main text, often reflecting on the work with the distance of time", "neutral", "established", "general", 0.93],
  ["glossary", "noun", "an alphabetical list at the back of a book defining the specialized words the text relies on", "neutral", "established", "general", 0.93],
  ["alexandrine", "noun", "a line of twelve syllables in six iambic feet, the grand measure of French classical verse", "technical", "established", "general", 0.93],
  ["pentameter", "noun", "a line of five metrical feet, the length English poetry reaches for most often", "technical", "established", "general", 0.93],
  ["trimeter", "noun", "a line of three metrical feet, short and quick, common in hymns and ballads", "technical", "established", "general", 0.93],
  ["syllabic verse", "noun", "verse measured by counting syllables per line rather than by stress, the governing principle of haiku and tanka", "technical", "established", "general", 0.93],
  ["accentual verse", "noun", "verse measured by counting stressed beats while letting the unstressed syllables fall where they may", "technical", "established", "general", 0.93],
  ["found poem", "noun", "a poem assembled from words lifted out of existing texts — signs, manuals, transcripts — reframed by selection and line breaks", "literary", "established", "general", 0.93],
  ["erasure poem", "noun", "a poem made by blacking out most of an existing page, leaving a new text standing in the gaps", "literary", "contemporary", "general", 0.93],
  ["cento", "noun", "a patchwork poem stitched entirely from lines borrowed from other poets, arranged to say something new", "literary", "established", "general", 0.93],
  ["haibun", "noun", "a form pairing a short prose passage with a haiku, the prose setting the scene the poem then distills", "literary", "established", "general", 0.93],
  ["senryu", "noun", "a short three-line poem in haiku's shape but aimed at human foibles, wry where haiku is reverent", "literary", "established", "general", 0.93],
  ["terza rima", "noun", "a chain of three-line stanzas where the middle line's rhyme becomes the outer rhyme of the next, pulling the poem forward", "literary", "established", "general", 0.93],
  ["ottava rima", "noun", "an eight-line stanza rhyming ABABABCC, roomy enough for narrative and a closing couplet's snap", "literary", "established", "general", 0.93],
  ["rhyme royal", "noun", "a seven-line stanza in iambic pentameter rhyming ABABBCC, Chaucer's chosen measure for storytelling", "literary", "established", "general", 0.93],
  ["common meter", "noun", "alternating lines of eight and six syllables, the singable pattern behind countless hymns and ballads", "technical", "established", "general", 0.93],
  ["ethos", "noun", "persuasion through the speaker's credibility — why this voice, of all voices, deserves to be believed", "literary", "established", "general", 0.93],
  ["pathos", "noun", "persuasion through feeling, the appeal that moves an audience's pity, anger, or joy before its logic", "literary", "established", "general", 0.93],
  ["logos", "noun", "persuasion through reasoning, the argument's skeleton of evidence and inference laid bare", "literary", "established", "general", 0.93],
  ["kairos", "noun", "the opportune moment for saying a thing, timing as a rhetorical weapon separate from the argument itself", "literary", "established", "general", 0.93],
  ["anticlimax", "noun", "a deliberate drop from the grand to the trivial, deflating expectation for comic or bitter effect", "literary", "established", "general", 0.93],
  ["bathos", "noun", "an unintended or deliberate plunge from the sublime into the ridiculous, sentiment curdling into silliness", "literary", "established", "general", 0.93],
  ["pleonasm", "noun", "using more words than the sense requires, redundancy that can be wasteful or a deliberate drumbeat", "technical", "established", "general", 0.93],
  ["tautology", "noun", "saying the same thing twice in different words, a circle that adds emphasis but no new information", "technical", "established", "general", 0.93],
  ["circumlocution", "noun", "talking around a subject in many words instead of naming it directly, from tact, fear, or style", "literary", "established", "general", 0.93],
  ["periphrasis", "noun", "naming a thing by a descriptive phrase instead of its plain name, as when the sea becomes the whale-road", "literary", "established", "general", 0.93],
  ["hypophora", "noun", "asking a question and immediately answering it yourself, staging a dialogue with an absent opponent", "technical", "established", "general", 0.92, "what do we owe the dead? everything we can still say"],
  ["three-act structure", "noun", "the classic screenplay shape: setup, confrontation, and resolution, divided by two major turning points", "technical", "established", "us", 0.93],
  ["hero's journey", "noun", "a story pattern of departure, trials, and return, where the hero comes home changed by what the road demanded", "literary", "established", "general", 0.93],
  ["call sheet", "noun", "the daily production document listing who is needed on set, where, and at what hour", "technical", "established", "us", 0.93],
  ["dailies", "noun", "the unedited footage from a day's shooting, reviewed to judge performances and coverage before the edit", "technical", "established", "us", 0.93],
  ["rough cut", "noun", "the first assembled version of a film, complete in shape but loose in timing, sound, and polish", "technical", "established", "general", 0.93],
  ["picture lock", "noun", "the point where a film's edit is declared final, so sound, music, and effects can be finished against it", "technical", "established", "general", 0.93],
  ["foley", "noun", "sound effects performed live in a studio to picture — footsteps, cloth, keys — replacing what the set recording missed", "technical", "established", "general", 0.93],
  ["needle drop", "noun", "a pre-existing recorded song placed into a film or show, chosen for the charge it already carries", "informal", "contemporary", "us", 0.93],
  ["diegetic", "adjective", "of sound or music that exists inside the story's world, heard by the characters as well as the audience", "technical", "established", "general", 0.93],
  ["master shot", "noun", "a wide shot that captures a whole scene's action in one take, the safety net closer angles are cut into", "technical", "established", "general", 0.93],
  ["dutch angle", "noun", "a tilted camera framing that leans the horizon, making a scene feel unstable or wrong", "technical", "established", "general", 0.93],
  ["tracking shot", "noun", "a shot where the camera travels with or through the action, moving on rails, wheels, or a steady rig", "technical", "established", "general", 0.93],
  ["long take", "noun", "a single shot held far beyond the usual length, letting tension and performance build without a cut to hide in", "technical", "established", "general", 0.93],
  ["smash cut", "noun", "an abrupt edit from one scene to a sharply contrasting one, the jolt itself doing the storytelling", "technical", "established", "general", 0.93],
  ["aspect ratio", "noun", "the width-to-height proportion of a frame, a quiet choice that shapes how every shot feels", "technical", "established", "general", 0.93],
  ["post-chorus", "noun", "the section right after a chorus that keeps its energy going, often a chant, drop, or melodic tag", "technical", "established", "general", 0.93],
  ["breakdown", "noun", "the stripped-back section of a track where most elements fall away, building hunger for the full return", "informal", "established", "general", 0.93],
  ["compression", "noun", "processing that narrows the gap between loud and quiet, gluing a vocal or mix into a steadier level", "technical", "established", "general", 0.93],
  ["noise gate", "noun", "a processor that silences a signal below a set level, cutting room noise between phrases", "technical", "established", "general", 0.93],
  ["saturation", "noun", "gentle distortion that adds harmonics and warmth, the sound of a signal pushed pleasantly too hard", "technical", "established", "general", 0.93],
  ["clipping", "noun", "the harsh distortion when a signal exceeds the maximum level a system can represent and its peaks are sheared flat", "technical", "established", "general", 0.93],
  ["latency", "noun", "the delay between making a sound and hearing it back through a system, the enemy of recording in time", "technical", "established", "general", 0.93],
  ["midi", "noun", "the digital language instruments and software use to exchange notes and control data, performance without audio", "technical", "established", "general", 0.93],
  ["piano roll", "noun", "the grid editor where notes are drawn as blocks against pitch and time, composing by placement", "technical", "established", "general", 0.93],
  ["synthesizer|synth", "noun", "an electronic instrument that generates and shapes sound from oscillators, filters, and envelopes", "technical", "established", "general", 0.93],
  ["low-pass filter", "noun", "a filter that lets low frequencies through and rolls off the highs, darkening a sound as it closes", "technical", "established", "general", 0.93],
  ["high-pass filter", "noun", "a filter that removes low frequencies and lets the highs pass, clearing rumble out of a vocal", "technical", "established", "general", 0.93],
  ["vibrato", "noun", "a small, regular wobble in pitch that warms a sustained note, in voices and instruments alike", "technical", "established", "general", 0.93],
  ["crescendo", "noun", "a gradual swell in volume, tension rising as the sound grows toward its peak", "literary", "established", "general", 0.93],
  ["time signature", "noun", "the fraction at a piece's start that says how many beats fill a bar and which note value counts as one", "technical", "established", "general", 0.93],
  ["multisyllabic rhyme", "noun", "rhyming several syllables across words at once, a display of control prized in rap writing", "slang", "established", "us", 0.9, "camera-ready / already heavy, every syllable locked", "hip-hop culture"],
  ["double time", "noun", "rapping at twice the beat's subdivision, packing syllables at double speed without losing the pocket", "slang", "established", "us", 0.9, undefined, "hip-hop culture"],
  ["boom bap", "noun", "the hard-kicking, sample-based rap sound of the late eighties and nineties, named for its kick and snare", "slang", "established", "us-east", 0.9, "that boom bap knock still raises a crowd", "hip-hop culture"],
  ["split sheet", "noun", "the document where collaborators record who wrote what share of a song, signed before money makes it awkward", "technical", "contemporary", "us", 0.93],
  ["sample clearance", "noun", "the legal permission, usually paid, to reuse a piece of someone else's recording in a new track", "technical", "established", "us", 0.93],
  // Wave 20 expansion (original glosses; see header).
  ["epanalepsis", "noun", "repeating a clause's opening word or phrase at its end, so the line closes where it began", "technical", "established", "general", 0.93, "the night took everything, and everything was the night"],
  ["tricolon", "noun", "three parallel words, phrases, or clauses set in a row, the third usually landing hardest", "technical", "established", "general", 0.93, "we came hungry, we came honest, we came home"],
  ["isocolon", "noun", "parallel clauses built to the same length and shape, balance you can hear before you can name it", "technical", "established", "general", 0.92],
  ["parataxis", "noun", "placing clauses side by side with no subordinating links, letting sequence and rhythm carry the logic", "technical", "established", "general", 0.93, "the door opened. nobody spoke. the rain kept falling."],
  ["hypotaxis", "noun", "nesting clauses inside one another with subordinating words, a sentence built like a set of rooms", "technical", "established", "general", 0.93],
  ["aposiopesis", "noun", "breaking off mid-sentence, the thought abandoned in a way that says more than finishing it would", "literary", "established", "general", 0.92, "if you ever tell her what I— never mind"],
  ["hyperbaton", "noun", "deliberately inverted word order, bending normal syntax so a word lands where the stress wants it", "technical", "established", "general", 0.92, "strong in the force, he was"],
  ["hendiadys", "noun", "splitting one idea into two nouns joined by 'and', so a single quality arrives as a pair", "technical", "established", "general", 0.91, "sound and fury, for the noise of a furious sound"],
  ["anacoluthon", "noun", "a sentence that shifts its grammar midstream and never returns, speech thinking faster than syntax", "technical", "established", "general", 0.91],
  ["praeteritio", "noun", "mentioning something by announcing you will not mention it, the denial doing the accusing", "literary", "established", "general", 0.92, "I won't even bring up the money you still owe"],
  ["rondeau", "noun", "a French fixed form, usually fifteen lines on two rhymes, with a refrain borrowed from its opening words", "literary", "established", "general", 0.92],
  ["triolet", "noun", "an eight-line poem on two rhymes where the first line returns twice and the second line closes it", "literary", "established", "general", 0.93],
  ["ballade", "noun", "a lyric form of three stanzas sharing one rhyme scheme and refrain, finished with a short envoi", "literary", "established", "general", 0.92],
  ["canzone", "noun", "an Italian lyric form whose first stanza invents a rhyme pattern the rest must repeat exactly", "literary", "historical", "general", 0.91],
  ["clerihew", "noun", "a comic four-line biographical verse, irregular in meter and rhyme, opening with the subject's name", "literary", "established", "uk", 0.92],
  ["epigram", "noun", "a very short, pointed poem or statement built to land one witty turn and stop", "literary", "established", "general", 0.94],
  ["epitaph", "noun", "the words carved for the dead, or any brief text that sums up a life in a few lines", "literary", "established", "general", 0.94],
  ["mesostic", "noun", "a poem whose hidden message reads down the middle of its lines rather than along their edge", "technical", "established", "general", 0.91],
  ["golden shovel", "noun", "a poem whose line-ending words, read in order, reproduce a line borrowed from another poem", "literary", "contemporary", "us", 0.91],
  ["sprung rhythm", "noun", "a meter counted by stressed syllables alone, letting the unstressed ones crowd or stretch between beats", "technical", "established", "general", 0.92],
  ["diegesis", "noun", "telling a story by narration and summary rather than staging it in action before the audience", "technical", "established", "general", 0.92],
  ["mimesis", "noun", "imitation or representation of life in art, the making of a likeness an audience can recognize", "literary", "established", "general", 0.93],
  ["anagnorisis", "noun", "the moment of recognition when a character finally understands who someone is or what they have done", "technical", "established", "general", 0.92],
  ["peripeteia", "noun", "a sudden reversal of fortune, the plot turning on the very action meant to prevent it", "technical", "established", "general", 0.92],
  ["hamartia", "noun", "the error or flaw in a tragic hero that helps bring about their own downfall", "technical", "established", "general", 0.92],
  ["hubris", "noun", "excessive pride that overreaches human limits and invites the fall the story has been promising", "literary", "established", "general", 0.94],
  ["dramatic irony", "noun", "the audience knowing what a character does not, so innocent lines carry a second, darker meaning", "technical", "established", "general", 0.94],
  ["verbal irony", "noun", "saying the opposite of what you mean, with tone doing the work of flipping the words", "technical", "established", "general", 0.94, "great, another flat tire, just what today needed"],
  ["cosmic irony", "noun", "the sense that fate or the universe is mocking a character's plans with perfectly timed reversals", "literary", "established", "general", 0.92],
  ["omniscient narrator", "noun", "a narrator who can enter any mind and know any fact, standing above the story rather than inside it", "technical", "established", "general", 0.94],
  ["second person", "noun", "narration addressed to 'you', drafting the reader into the scene as its actor", "technical", "established", "general", 0.94, "you open the door and the room is already empty"],
  ["nonlinear narrative", "noun", "a story told out of chronological order, so understanding arrives in pieces the reader must assemble", "technical", "established", "general", 0.93],
  ["ensemble cast", "noun", "a story shared among several major characters instead of resting on one central figure", "technical", "established", "general", 0.93],
  ["flat character", "noun", "a character built around a single trait, useful for clarity, comedy, or pressure on rounder figures", "technical", "established", "general", 0.93],
  ["round character", "noun", "a character with layered, sometimes contradictory traits, capable of surprising the reader convincingly", "technical", "established", "general", 0.93],
  ["mise-en-scene|mise en scene", "noun", "everything arranged inside the frame — set, light, costume, blocking — and what that arrangement means", "technical", "established", "general", 0.92],
  ["aside", "noun", "a line spoken to the audience that the other characters on stage are understood not to hear", "technical", "established", "general", 0.93],
  ["stage direction", "noun", "an instruction in a script for movement, tone, or setting, written for performers rather than spoken aloud", "technical", "established", "general", 0.94],
  ["a-story", "noun", "the main plotline of an episode or film, the one the title and the climax belong to", "technical", "established", "us", 0.92],
  ["b-story", "noun", "the secondary plotline running beside the main one, often carrying the theme the a-story acts out", "technical", "established", "us", 0.92],
  ["runner", "noun", "a recurring joke or thread revisited across an episode or season, funnier each time it returns", "informal", "established", "us", 0.9],
  ["reaction shot", "noun", "a cut to a character's face responding, letting the audience read the event through their expression", "technical", "established", "general", 0.93],
  ["two-shot", "noun", "a frame holding two people together, the relationship itself becoming the subject of the shot", "technical", "established", "general", 0.93],
  ["point-of-view shot|pov shot", "noun", "a shot filmed as if through a character's eyes, showing exactly what they see", "technical", "established", "general", 0.93],
  ["dolly shot", "noun", "a shot where the camera physically travels toward, away from, or alongside the action on a wheeled rig", "technical", "established", "general", 0.93],
  ["whip pan", "noun", "a pan so fast the image blurs into streaks, whipping the eye from one subject to another", "technical", "established", "general", 0.93],
  ["rack focus", "noun", "shifting focus within one shot from a near subject to a far one, redirecting attention without a cut", "technical", "established", "general", 0.93],
  ["deep focus", "noun", "keeping foreground and background sharp at once, so action can play on several planes of the frame", "technical", "established", "general", 0.93],
  ["continuity", "noun", "the consistency of details between shots and scenes — props, positions, light — so the world holds together", "technical", "established", "general", 0.94],
  ["script supervisor", "noun", "the crew member who tracks continuity on set, logging every take so the edit can match them later", "technical", "established", "general", 0.93],
  ["groove", "noun", "the locked-in feel of a rhythm section, timing and accent combining into something the body trusts", "informal", "established", "general", 0.92, "the drums and bass found the groove and never left it"],
  ["swing", "noun", "a rhythmic feel that stretches the first of a pair of notes and shortens the second, leaning the beat", "technical", "established", "us", 0.92],
  ["ghost note", "noun", "a note played so quietly it is felt more than heard, filling the groove without crowding it", "technical", "established", "general", 0.92],
  ["drum fill", "noun", "a short burst of drumming that breaks the pattern to signal a transition or answer a phrase", "informal", "established", "general", 0.93],
  ["vamp", "noun", "a short chord pattern repeated until the singer or soloist is ready, a musical holding pattern", "technical", "established", "general", 0.92],
  ["ostinato", "noun", "a stubbornly repeated musical figure that runs under changing material above it", "technical", "established", "general", 0.93],
  ["drone", "noun", "a sustained note or chord held through a passage, grounding everything that moves over it", "technical", "established", "general", 0.93],
  ["turnaround", "noun", "the chord move at a section's end that leads the ear back to the top of the progression", "technical", "established", "general", 0.92],
  ["twelve-bar blues", "noun", "the classic blues cycle of twelve bars moving through tonic, subdominant, and dominant chords", "technical", "established", "us", 0.93],
  ["walking bass", "noun", "a bass line stepping in steady quarter notes through the chords, walking the harmony forward", "technical", "established", "us", 0.92],
  ["call and response", "noun", "a musical conversation where one voice states a phrase and another answers it", "neutral", "established", "general", 0.94],
  ["melisma", "noun", "singing many notes across a single syllable, the vowel stretched into a run of melody", "technical", "established", "general", 0.93],
  ["head voice", "noun", "the lighter, higher register of singing that resonates up in the head rather than the chest", "technical", "established", "general", 0.92],
  ["chest voice", "noun", "the fuller, lower singing register that resonates in the chest, close to the speaking voice", "technical", "established", "general", 0.92],
  ["mixed voice", "noun", "a blend of chest and head registers that lets a singer climb without an audible gear change", "technical", "established", "general", 0.92],
  ["phrasing", "noun", "how a performer shapes a line in time — where it breathes, leans, rushes, and rests", "technical", "established", "general", 0.93],
  ["rubato", "noun", "expressive flexibility of tempo, stealing time from one note and paying it back to another", "technical", "established", "general", 0.92],
  ["staccato", "adjective", "played or sung in short, detached notes, each one separated by a small silence", "technical", "established", "general", 0.93],
  ["legato", "adjective", "played or sung smoothly and connected, notes flowing into one another without gaps", "technical", "established", "general", 0.93],
  ["glissando", "noun", "a slide between pitches, gliding through the notes in between instead of stepping to each one", "technical", "established", "general", 0.93],
  ["vocal comp", "noun", "a single vocal track assembled from the best fragments of many takes, edited to sound like one performance", "technical", "contemporary", "general", 0.92],
  ["take", "noun", "one recorded attempt at a performance, numbered and judged against its siblings", "technical", "established", "general", 0.94],
  ["automation", "noun", "recorded changes to a parameter over time — volume rides, filter sweeps — replayed exactly by the software", "technical", "contemporary", "general", 0.93],
  ["bounce", "noun", "rendering a mix or track down to a single audio file, freezing the current state of the work", "informal", "contemporary", "general", 0.91, "send me a bounce of the rough mix tonight"],
  ["reverb tail", "noun", "the decaying wash of reflections that lingers after a sound stops, its length set by the imagined room", "technical", "established", "general", 0.92],
  ["parallel compression", "noun", "blending a heavily compressed copy under the dry signal, adding density while keeping the original transients", "technical", "contemporary", "general", 0.92],
  ["frequency masking", "noun", "one sound hiding another that shares its frequency range, so both turn to mud in the mix", "technical", "established", "general", 0.92],
  ["stereo width", "noun", "how broadly a mix spreads between the speakers, from a narrow center image to a wide, enveloping field", "technical", "established", "general", 0.92],
  ["mono compatibility", "noun", "whether a stereo mix still holds together when summed to one speaker, without parts cancelling out", "technical", "established", "general", 0.92],
  ["true peak", "noun", "the highest level a signal reaches between samples, the ceiling streaming services measure against", "technical", "contemporary", "general", 0.92],
  ["advance", "noun", "money a publisher pays an author before publication, earned back out of the book's first royalties", "technical", "established", "general", 0.93],
  ["earn out", "verb", "to sell enough copies that royalties cover the advance, after which royalty checks actually arrive", "technical", "established", "general", 0.92],
  ["print run", "noun", "the number of copies produced in a single printing, a bet on how many readers are waiting", "technical", "established", "general", 0.93],
  ["trim size", "noun", "the finished dimensions of a printed book's pages after the sheets are cut down", "technical", "established", "general", 0.93],
  ["front matter", "noun", "the pages before a book's main text — title, copyright, contents, dedication — setting the stage", "technical", "established", "general", 0.93],
  ["back matter", "noun", "the pages after the main text, such as notes, bibliography, index, or acknowledgments", "technical", "established", "general", 0.93],
  ["colophon", "noun", "a note, usually at a book's end, recording how it was designed, typeset, and produced", "technical", "established", "general", 0.92],
  ["comp title", "noun", "a comparable published book cited to show where a new work sits in the market and on the shelf", "informal", "contemporary", "us", 0.91],
  ["metadata", "noun", "the structured data describing a book — title, author, categories, keywords — that stores and search rely on", "technical", "contemporary", "general", 0.93],
  ["isbn", "noun", "the unique thirteen-digit identifier assigned to a specific edition of a book for ordering and cataloguing", "technical", "established", "general", 0.94],
  ["turning point", "noun", "a moment that changes the story's direction, after which the old plan no longer works", "technical", "established", "general", 0.94],
  ["pinch point", "noun", "a mid-story reminder of the antagonist's power, tightening pressure before the final push", "technical", "contemporary", "us", 0.9],
  ["dark night of the soul", "noun", "the protagonist's lowest point, where the goal looks lost and the old self has to die to continue", "literary", "established", "general", 0.92],
  ["scene goal", "noun", "what the viewpoint character wants in this scene, the want that gives every line its direction", "technical", "established", "general", 0.92],
  ["motivation-reaction unit", "noun", "a paired beat of stimulus and response, keeping action and feeling in a clear cause-and-effect chain", "technical", "established", "general", 0.9],
];

// ---------------------------------------------------------------------------
// Expressive everyday vocabulary
// ---------------------------------------------------------------------------

const EXPRESSIVE: readonly Row[] = [
  ["ache", "noun", "a dull, steady pain, or a longing that sits in the body the same way", "neutral", "established", "general", 0.95],
  ["amber", "noun", "fossilized tree resin, warm gold-brown and translucent; also the color of late light through it", "literary", "established", "general", 0.95],
  ["ancient", "adjective", "very old, carrying the weight of deep time rather than just age", "neutral", "established", "general", 0.95],
  ["anxious", "adjective", "uneasy with worry about what might happen, body braced before anything has gone wrong", "neutral", "established", "general", 0.95],
  ["ashamed", "adjective", "feeling small and exposed because of something you did or are", "neutral", "established", "general", 0.95],
  ["bitter", "adjective", "sharp and unpleasant in taste, or resentful in a way that has had time to harden", "neutral", "established", "general", 0.95],
  ["blaze", "noun", "a fierce, bright fire, or a burst of light or glory that demands attention", "literary", "established", "general", 0.95],
  ["bloom", "verb", "to open into flower, or to come into full health, beauty, or promise", "neutral", "established", "general", 0.95],
  ["brittle", "adjective", "hard but easily snapped, with no give before the break", "neutral", "established", "general", 0.95],
  ["broken", "adjective", "damaged past working as it should, said of objects, promises, and people alike", "neutral", "established", "general", 0.95],
  ["bruise", "noun", "a mark left where something was struck, tender long after the hit", "neutral", "established", "general", 0.95],
  ["burden", "noun", "a heavy load, physical or otherwise, that someone has to keep carrying", "neutral", "established", "general", 0.95],
  ["calm", "adjective", "settled and unhurried, with the noise turned down inside and out", "neutral", "established", "general", 0.95],
  ["chaos", "noun", "complete disorder, where nothing follows the pattern it is supposed to", "neutral", "established", "general", 0.95],
  ["chill", "noun", "a cold that gets into the body, or a shiver of fear or excitement", "neutral", "established", "general", 0.95],
  ["comfort", "noun", "ease and relief, the feeling of being held up instead of braced", "neutral", "established", "general", 0.95],
  ["courage", "noun", "doing the needed thing while afraid, not the absence of fear", "neutral", "established", "general", 0.95],
  ["crumble", "verb", "to break into small pieces, or to fall apart slowly under pressure", "neutral", "established", "general", 0.95],
  ["dawn", "noun", "first light of day, and by extension the beginning of anything", "literary", "established", "general", 0.95],
  ["decay", "noun", "slow rotting or decline, the process of something coming undone over time", "neutral", "established", "general", 0.95],
  ["defiant", "adjective", "openly refusing to obey or back down, chin up on purpose", "neutral", "established", "general", 0.95],
  ["delicate", "adjective", "fine and easily damaged, needing a careful hand", "neutral", "established", "general", 0.95],
  ["desperate", "adjective", "willing to try anything because the situation leaves no good options", "neutral", "established", "general", 0.95],
  ["dread", "noun", "heavy fear of something coming, felt before it arrives", "neutral", "established", "general", 0.95],
  ["drift", "verb", "to move slowly without a fixed course, carried by current or circumstance", "neutral", "established", "general", 0.95],
  ["dusk", "noun", "the dimming light after sunset, when shapes lose their edges", "literary", "established", "general", 0.95],
  ["echo", "noun", "a sound returned off a surface, or anything that repeats an earlier thing more faintly", "neutral", "established", "general", 0.95],
  ["ember", "noun", "a glowing coal left in a dying fire, still holding heat", "literary", "established", "general", 0.95],
  ["empty", "adjective", "containing nothing, or feeling hollowed out where something used to be", "neutral", "established", "general", 0.95],
  ["fierce", "adjective", "intense and forceful, with an edge of wildness or protectiveness", "neutral", "established", "general", 0.95],
  ["fragile", "adjective", "easily broken or damaged, physically or emotionally", "neutral", "established", "general", 0.95],
  ["fury", "noun", "violent, overwhelming anger that takes the wheel", "neutral", "established", "general", 0.95],
  ["ghost", "noun", "the spirit of a dead person, or the lingering trace of someone no longer there", "neutral", "established", "general", 0.95],
  ["grief", "noun", "deep sorrow after a loss, which moves in waves rather than a straight line", "neutral", "established", "general", 0.95],
  ["grit", "noun", "coarse particles that scrape, or stubborn endurance that keeps going anyway", "informal", "established", "general", 0.93],
  ["hollow", "adjective", "empty inside, or sounding empty, like a promise with nothing behind it", "neutral", "established", "general", 0.95],
  ["hunger", "noun", "the body's need for food, or any strong craving that will not sit quiet", "neutral", "established", "general", 0.95],
  ["lonely", "adjective", "aching from being alone or unseen, even in a crowded room", "neutral", "established", "general", 0.95],
  ["longing", "noun", "a persistent wanting for someone or something out of reach", "literary", "established", "general", 0.95],
  ["lucid", "adjective", "clear-headed and easy to follow, like light coming through clean glass", "formal", "established", "general", 0.95],
  ["melancholy", "noun", "a quiet, lingering sadness with no single sharp cause", "literary", "established", "general", 0.95],
  ["memory", "noun", "what the mind keeps of the past, edited every time it is revisited", "neutral", "established", "general", 0.95],
  ["mercy", "noun", "kindness shown to someone in your power when punishment was available", "neutral", "established", "general", 0.95],
  ["midnight", "noun", "the middle of the night, the hinge between one day and the next", "neutral", "established", "general", 0.95],
  ["mirror", "noun", "a reflective surface, or anything that shows you yourself whether you asked or not", "neutral", "established", "general", 0.95],
  ["mourning", "noun", "the outward and inward work of grieving, often with rituals to hold it", "neutral", "established", "general", 0.95],
  ["numb", "adjective", "without feeling, in a limb or in the whole emotional register", "neutral", "established", "general", 0.95],
  ["panic", "noun", "sudden overwhelming fear that floods thought and demands immediate action", "neutral", "established", "general", 0.95],
  ["patience", "noun", "the ability to wait or endure without snapping, a strength that looks quiet", "neutral", "established", "general", 0.95],
  ["phantom", "noun", "something seen or felt that is not really there, like pain in a missing limb", "literary", "established", "general", 0.95],
  ["pray", "verb", "to address a higher power with thanks, pleading, or plain desperation", "neutral", "established", "general", 0.95],
  ["pressure", "noun", "force pressing in from outside or inside, and the strain of holding up under it", "neutral", "established", "general", 0.95],
  ["pride", "noun", "satisfaction in what you are or did, healthy or swollen depending on the dose", "neutral", "established", "general", 0.95],
  ["promise", "noun", "a commitment spoken out loud, or early sign that something good is coming", "neutral", "established", "general", 0.95],
  ["quiet", "adjective", "making little sound, or inwardly settled with nothing clamoring", "neutral", "established", "general", 0.95],
  ["rage", "noun", "anger at full volume, hot and hard to steer", "neutral", "established", "general", 0.95],
  ["reckless", "adjective", "acting without weighing the risk, for thrill or because caring stopped", "neutral", "established", "general", 0.95],
  ["regret", "noun", "sorrow over something done or left undone, wishing the past editable", "neutral", "established", "general", 0.95],
  ["relief", "noun", "the loosening that comes when pain, fear, or pressure finally lets up", "neutral", "established", "general", 0.95],
  ["restless", "adjective", "unable to settle, body or mind pacing for something unnamed", "neutral", "established", "general", 0.95],
  ["ruin", "noun", "the remains of something destroyed, or the destruction itself", "neutral", "established", "general", 0.95],
  ["scar", "noun", "the mark a healed wound leaves, proof of damage and of surviving it", "neutral", "established", "general", 0.95],
  ["shadow", "noun", "the dark shape where light is blocked, or a presence that follows close behind", "neutral", "established", "general", 0.95],
  ["shame", "noun", "the painful sense of being flawed in others' eyes or your own", "neutral", "established", "general", 0.95],
  ["shatter", "verb", "to break suddenly into many pieces, or to destroy something abstract the same way", "neutral", "established", "general", 0.95],
  ["silence", "noun", "absence of sound, which can be peaceful, heavy, or a refusal to speak", "neutral", "established", "general", 0.95],
  ["sorrow", "noun", "deep sadness, quieter and longer-lasting than a sharp pang", "literary", "established", "general", 0.95],
  ["spark", "noun", "a tiny flash of fire, or the small start of a bigger thing", "neutral", "established", "general", 0.95],
  ["storm", "noun", "violent weather, or any turbulent stretch that has to be weathered", "neutral", "established", "general", 0.95],
  ["stubborn", "adjective", "refusing to move from a position, admirable or infuriating by context", "neutral", "established", "general", 0.95],
  ["tender", "adjective", "gentle and caring, or sore to the touch in body or feeling", "neutral", "established", "general", 0.95],
  ["thirst", "noun", "the need for water, or a craving strong enough to steer behavior", "neutral", "established", "general", 0.95],
  ["thunder", "noun", "the rolling boom after lightning, felt in the chest as much as heard", "neutral", "established", "general", 0.95],
  ["tired", "adjective", "needing rest, in the body or in the patience for a situation", "neutral", "established", "general", 0.95],
  ["tremble", "verb", "to shake slightly and uncontrollably from fear, cold, or feeling", "neutral", "established", "general", 0.95],
  ["triumph", "noun", "a victory that feels earned, and the elation that comes with it", "neutral", "established", "general", 0.95],
  ["velvet", "noun", "a soft, dense fabric with a deep sheen, used as a shorthand for smooth luxury", "literary", "established", "general", 0.95],
  ["violent", "adjective", "using force meant to damage, or intense enough to feel like it might", "neutral", "established", "general", 0.95],
  ["weary", "adjective", "tired in a worn-down, long-haul way rather than a sleepy one", "literary", "established", "general", 0.95],
  ["whisper", "verb", "to speak very softly, close and low, so only the intended ear catches it", "neutral", "established", "general", 0.95],
  ["wild", "adjective", "untamed and not under control, said of land, animals, nights, and people", "neutral", "established", "general", 0.95],
  ["winter", "noun", "the cold season of short days, and a metaphor for any barren stretch of life", "neutral", "established", "general", 0.95],
  ["wound", "noun", "an injury that breaks the skin, or a hurt that stays open in memory", "neutral", "established", "general", 0.95],
  ["yearn", "verb", "to want something deeply and persistently, with an ache in it", "literary", "established", "general", 0.95],
  ["alive", "adjective", "living and responsive, or vivid enough to feel like it is", "neutral", "established", "general", 0.95],
  ["ash", "noun", "the gray powder left after burning, what remains when the fire is done", "neutral", "established", "general", 0.95],
  ["blood", "noun", "the fluid that carries life through the body, and a word for family and sacrifice alike", "neutral", "established", "general", 0.95],
  ["bone", "noun", "the hard frame inside the body, and the deepest level a feeling can reach", "neutral", "established", "general", 0.95],
  ["breath", "noun", "air taken in and let out, the smallest unit of being alive", "neutral", "established", "general", 0.95],
  ["cage", "noun", "a barred enclosure, or any situation that holds someone in against their will", "neutral", "established", "general", 0.95],
  ["chain", "noun", "linked metal rings, or anything that binds people to a place, debt, or past", "neutral", "established", "general", 0.95],
  ["crown", "noun", "the band worn as a sign of rule, or the topmost part of anything", "neutral", "established", "general", 0.95],
  ["darkness", "noun", "absence of light, or the unknown and threatening side of things", "neutral", "established", "general", 0.95],
  ["demon", "noun", "an evil spirit in folklore, or an inner torment a person keeps fighting", "neutral", "established", "general", 0.95],
  ["desert", "noun", "dry land with little rain, or a stretch of life where nothing seems to grow", "neutral", "established", "general", 0.95],
  ["diamond", "noun", "a hard, brilliant gem formed under pressure, shorthand for rare value", "neutral", "established", "general", 0.95],
  ["dirt", "noun", "loose earth, or scandalous information someone would rather keep buried", "informal", "established", "general", 0.93],
  ["drown", "verb", "to die under water, or to be overwhelmed past the point of coping", "neutral", "established", "general", 0.95],
  ["feather", "noun", "one of the light growths covering a bird, a symbol of lightness and flight", "neutral", "established", "general", 0.95],
  ["flame", "noun", "the visible, dancing part of a fire, or a passion that burns the same way", "neutral", "established", "general", 0.95],
  ["flood", "noun", "water rising past its banks, or an overwhelming rush of anything", "neutral", "established", "general", 0.95],
  ["grave", "noun", "the place a body is buried, or an adjective for something deadly serious", "neutral", "established", "general", 0.95],
  ["hammer", "noun", "a tool for driving nails, or anything that hits with blunt, repeated force", "neutral", "established", "general", 0.95],
  ["heaven", "noun", "the sky, or in many faiths the place of reward after death; loosely, perfect bliss", "neutral", "established", "general", 0.95],
  ["hell", "noun", "in many faiths a place of torment after death; loosely, any unbearable situation", "neutral", "established", "general", 0.95],
  ["knife", "noun", "a bladed tool for cutting, whose presence in a scene raises the stakes fast", "neutral", "established", "general", 0.95],
  ["lightning", "noun", "the bright electrical flash in a storm, gone almost before it is seen", "neutral", "established", "general", 0.95],
  ["ocean", "noun", "the vast salt water covering most of the earth, a measure for anything immense", "neutral", "established", "general", 0.95],
  ["poison", "noun", "a substance that harms or kills when taken in, or an influence that works the same way slowly", "neutral", "established", "general", 0.95],
  ["river", "noun", "a flowing body of water on its way somewhere, and a classic image of time passing", "neutral", "established", "general", 0.95],
  ["smoke", "noun", "the cloudy gases rising from a fire, evidence of burning even when flames hide", "neutral", "established", "general", 0.95],
  ["stone", "noun", "a piece of rock, hard and unfeeling, or a heart described the same way", "neutral", "established", "general", 0.95],
  ["throne", "noun", "the ceremonial seat of a ruler, and the power that comes with sitting in it", "neutral", "established", "general", 0.95],
  ["tide", "noun", "the sea's regular rise and fall, or a trend that carries everyone with it", "neutral", "established", "general", 0.95],
  ["wolf", "noun", "a wild canine that hunts in packs, long used as an image of hunger and loyalty both", "neutral", "established", "general", 0.95],
  // Wave 11 expansion: feelings, inner life, world, body & action.
  ["fear", "noun", "the body's alarm at danger, real or imagined, tightening breath and sharpening attention", "neutral", "established", "general", 0.95],
  ["joy", "noun", "bright, expansive happiness that wants to be shared before it fades", "neutral", "established", "general", 0.95],
  ["anger", "noun", "the hot response to being wronged or blocked, energy looking for somewhere to go", "neutral", "established", "general", 0.95],
  ["guilt", "noun", "the weight of believing you did wrong, distinct from shame about who you are", "neutral", "established", "general", 0.95],
  ["envy", "noun", "wanting what someone else has, with a sting that their having it exists at all", "neutral", "established", "general", 0.95],
  ["jealousy", "noun", "fear of losing someone or something you claim, guarding it against rivals real or imagined", "neutral", "established", "general", 0.95],
  ["hope", "noun", "the belief that a better outcome is possible, held before there is proof", "neutral", "established", "general", 0.95],
  ["despair", "noun", "the collapse of hope, when the future looks sealed and effort feels pointless", "literary", "established", "general", 0.95],
  ["bliss", "noun", "complete, serene happiness, a state with nothing left to want", "neutral", "established", "general", 0.95],
  ["euphoria", "noun", "an intense rush of elation, brighter and less steady than ordinary happiness", "neutral", "established", "general", 0.95],
  ["serenity", "noun", "deep calm that holds even while things around it stay unresolved", "literary", "established", "general", 0.95],
  ["nostalgia", "noun", "a tender ache for a past time or place, remembered warmer than it was lived", "neutral", "established", "general", 0.95],
  ["homesick", "adjective", "aching for home while away from it, the unfamiliar sharpening the longing", "neutral", "established", "general", 0.95],
  ["remorse", "noun", "deep regret for harm done, with a wish to undo or repay it", "neutral", "established", "general", 0.95],
  ["resentment", "noun", "bitterness stored over time toward someone believed to have wronged you unfairly", "neutral", "established", "general", 0.95],
  ["contempt", "noun", "the cold judgment that someone is beneath respect, looking down rather than across", "neutral", "established", "general", 0.95],
  ["disgust", "noun", "revulsion at something foul, in taste, smell, or conduct, that makes you turn away", "neutral", "established", "general", 0.95],
  ["horror", "noun", "overwhelming fear mixed with revulsion at something terrible witnessed or imagined", "neutral", "established", "general", 0.95],
  ["terror", "noun", "extreme fear that floods the body and narrows thought to escape", "neutral", "established", "general", 0.95],
  ["awe", "noun", "wonder mixed with reverence before something vast, beautiful, or powerful", "literary", "established", "general", 0.95],
  ["wonder", "noun", "curious amazement at something new or beautiful, the mind opened rather than closed", "neutral", "established", "general", 0.95],
  ["curiosity", "noun", "the pull to know more, the itch that turns looking into investigating", "neutral", "established", "general", 0.95],
  ["boredom", "noun", "the flat restlessness of having nothing that engages you, time moving at half speed", "neutral", "established", "general", 0.95],
  ["exhaustion", "noun", "complete depletion of energy, past tired into empty", "neutral", "established", "general", 0.95],
  ["burnout", "noun", "the drained, cynical state that follows long overwork without recovery", "neutral", "contemporary", "general", 0.93],
  ["gratitude", "noun", "warm thankfulness for what was given, received, or simply still here", "neutral", "established", "general", 0.95],
  ["compassion", "noun", "feeling with someone in their suffering and wanting to ease it", "neutral", "established", "general", 0.95],
  ["empathy", "noun", "the ability to sense what another person feels from inside their position", "neutral", "established", "general", 0.95],
  ["kindness", "noun", "gentle, generous treatment of others, especially when nothing requires it", "neutral", "established", "general", 0.95],
  ["cruelty", "noun", "deliberately causing pain or humiliation, or indifference to it that amounts to the same", "neutral", "established", "general", 0.95],
  ["humility", "noun", "a grounded sense of your own size, neither inflated nor erased", "neutral", "established", "general", 0.95],
  ["arrogance", "noun", "an inflated certainty of your own importance that dismisses everyone else's", "neutral", "established", "general", 0.95],
  ["vanity", "noun", "excessive pride in appearance or achievement, hungry for admiration to confirm it", "neutral", "established", "general", 0.95],
  ["insecurity", "noun", "uncertainty about your worth or standing that makes every signal feel like a verdict", "neutral", "established", "general", 0.95],
  ["confidence", "noun", "settled trust in your own ability, quiet enough not to need announcing", "neutral", "established", "general", 0.95],
  ["doubt", "noun", "uncertainty that holds belief back, questioning what seemed settled a moment ago", "neutral", "established", "general", 0.95],
  ["certainty", "noun", "complete conviction that something is true, with no room left for maybe", "neutral", "established", "general", 0.95],
  ["desire", "noun", "strong wanting aimed at a person, thing, or outcome, felt in the body as much as the mind", "neutral", "established", "general", 0.95],
  ["devotion", "noun", "deep, steady commitment to a person, cause, or practice, proven over time", "literary", "established", "general", 0.95],
  ["betrayal", "noun", "the breaking of trust by someone who was supposed to hold it, and the wound that follows", "neutral", "established", "general", 0.95],
  ["loyalty", "noun", "steadfast allegiance to a person or cause, especially when leaving would be easier", "neutral", "established", "general", 0.95],
  ["trust", "noun", "willingness to rely on someone's word or care without guarding every step", "neutral", "established", "general", 0.95],
  ["suspicion", "noun", "the uneasy belief that something is wrong or someone is hiding the truth", "neutral", "established", "general", 0.95],
  ["forgiveness", "noun", "releasing resentment toward someone who wronged you, without pretending it did not happen", "neutral", "established", "general", 0.95],
  ["fixation", "noun", "an intense, narrow focus on one person or idea that crowds out everything else", "neutral", "established", "general", 0.95],
  ["addiction", "noun", "compulsive dependence on a substance or behavior that continues despite the harm it causes", "neutral", "established", "general", 0.95],
  ["appetite", "noun", "the desire to eat, or by extension any hunger that drives pursuit", "neutral", "established", "general", 0.95],
  ["insomnia", "noun", "the inability to sleep despite exhaustion, nights spent watching the ceiling", "neutral", "established", "general", 0.95],
  ["nightmare", "noun", "a frightening dream that wakes you shaken, or an experience that feels like one", "neutral", "established", "general", 0.95],
  ["daydream", "noun", "a waking drift into imagined scenes, pleasant enough to steal attention from the room", "neutral", "established", "general", 0.95],
  ["autumn", "noun", "the season of cooling air and falling leaves, harvest and decline in the same frame", "literary", "established", "general", 0.95],
  ["summer", "noun", "the warm season of long days, growth, heat, and time that feels unhurried", "neutral", "established", "general", 0.95],
  ["twilight", "noun", "the soft light just after sunset or before sunrise, when the world is neither day nor night", "literary", "established", "general", 0.95],
  ["moonlight", "noun", "the pale light the moon casts, enough to see shapes by and to change their mood", "literary", "established", "general", 0.95],
  ["starlight", "noun", "the faint light of distant stars, older than anyone looking up at it", "literary", "established", "general", 0.95],
  ["eclipse", "noun", "one heavenly body passing into another's shadow, day darkening at noon or the moon going red", "neutral", "established", "general", 0.95],
  ["comet", "noun", "an icy body that grows a glowing tail as it nears the sun, a visitor on a long orbit", "neutral", "established", "general", 0.95],
  ["constellation", "noun", "a pattern of stars named and storied by the people who mapped the sky", "neutral", "established", "general", 0.95],
  ["horizon", "noun", "the line where earth or sea meets sky, always receding as you approach it", "neutral", "established", "general", 0.95],
  ["valley", "noun", "low land between hills or mountains, often with a river running its length", "neutral", "established", "general", 0.95],
  ["mountain", "noun", "a great rise of land, steep and high enough to make weather and humble travelers", "neutral", "established", "general", 0.95],
  ["forest", "noun", "a large area thick with trees, shade, and its own rules of sound", "neutral", "established", "general", 0.95],
  ["meadow", "noun", "open grassland, often wildflowered, gentler than a field and wilder than a lawn", "literary", "established", "general", 0.95],
  ["island", "noun", "land surrounded by water, a place apart with its own weather and ways", "neutral", "established", "general", 0.95],
  ["shore", "noun", "the edge where land meets water, the boundary everything washes up on", "neutral", "established", "general", 0.95],
  ["cliff", "noun", "a steep rock face dropping sharply, an edge with consequences", "neutral", "established", "general", 0.95],
  ["cave", "noun", "a hollow space underground or in rock, dark, cool, and older than its visitors", "neutral", "established", "general", 0.95],
  ["waterfall", "noun", "water pouring over a drop in a river, loud, white, and always arriving", "neutral", "established", "general", 0.95],
  ["glacier", "noun", "a slow river of ice moving under its own weight, carving valleys as it goes", "neutral", "established", "general", 0.95],
  ["volcano", "noun", "a mountain that can erupt, venting molten rock and ash from under the earth", "neutral", "established", "general", 0.95],
  ["hurricane", "noun", "a vast rotating storm over warm ocean water, bringing wind, surge, and flood ashore", "neutral", "established", "general", 0.95],
  ["tornado", "noun", "a violent spinning column of air reaching from storm cloud to ground, narrow and devastating", "neutral", "established", "general", 0.95],
  ["blizzard", "noun", "a severe snowstorm with wind strong enough to erase the road and the horizon", "neutral", "established", "general", 0.95],
  ["drought", "noun", "a long stretch without rain, when land, crops, and tempers all crack", "neutral", "established", "general", 0.95],
  ["frost", "noun", "a thin coat of ice crystals forming on cold surfaces overnight", "neutral", "established", "general", 0.95],
  ["mist", "noun", "fine water droplets hanging in the air, softening outlines without hiding them fully", "literary", "established", "general", 0.95],
  ["rainbow", "noun", "an arc of color in the sky when sun shines through rain, brief and ungraspable", "neutral", "established", "general", 0.95],
  ["wilderness", "noun", "land left wild and largely untouched, where human rules stop applying", "neutral", "established", "general", 0.95],
  ["heartbeat", "noun", "the rhythmic thump of the heart, the body's own drum under every scene", "neutral", "established", "general", 0.95],
  ["pulse", "noun", "the regular beat of blood through the arteries, or the rhythm of a place or moment", "neutral", "established", "general", 0.95],
  ["sweat", "noun", "moisture the skin releases to cool the body, also the visible sign of effort or nerves", "neutral", "established", "general", 0.95],
  ["shiver", "noun", "a brief, involuntary shake from cold, fear, or a sudden feeling passing through", "neutral", "established", "general", 0.95],
  ["goosebumps", "noun", "the small raised bumps on skin from cold or emotion, hair standing on end", "informal", "established", "general", 0.93],
  ["blush", "verb", "to redden in the face from embarrassment, pleasure, or being suddenly seen", "neutral", "established", "general", 0.95],
  ["grin", "verb", "to smile broadly, showing teeth, often with mischief or triumph in it", "neutral", "established", "general", 0.95],
  ["stare", "verb", "to look fixedly at someone or something, longer than politeness allows", "neutral", "established", "general", 0.95],
  ["embrace", "verb", "to hold someone close in your arms, or to accept an idea fully and willingly", "neutral", "established", "general", 0.95],
  ["fever", "noun", "a raised body temperature during illness, with chills and a mind gone hazy", "neutral", "established", "general", 0.95],
  ["vertigo", "noun", "a dizzying sense that the world is spinning, worst at heights or edges", "neutral", "established", "general", 0.95],
  ["adrenaline", "noun", "the hormone that floods the body under threat or excitement, sharpening strength and speed", "neutral", "established", "general", 0.95],
  ["vanish", "verb", "to disappear suddenly and completely, leaving no trace of where it went", "neutral", "established", "general", 0.95],
  ["surrender", "verb", "to stop fighting and yield, to an opponent, a feeling, or a fact you cannot change", "neutral", "established", "general", 0.95],
  ["confess", "verb", "to admit something hidden, a fault, a crime, or a love, out loud at last", "neutral", "established", "general", 0.95],
  ["forgive", "verb", "to let go of resentment toward someone who wronged you, canceling the debt they owe", "neutral", "established", "general", 0.95],
  ["abandon", "verb", "to leave someone or something behind without care for what happens to them", "neutral", "established", "general", 0.95],
  ["survive", "verb", "to keep living through danger, loss, or hardship that could have ended you", "neutral", "established", "general", 0.95],
  ["escape", "verb", "to break free from confinement or danger and get clear of it", "neutral", "established", "general", 0.95],
  ["endure", "verb", "to bear hardship over a long stretch without giving up or breaking", "literary", "established", "general", 0.95],
  ["collapse", "verb", "to fall down or cave in suddenly, a structure, a body, or a plan giving way", "neutral", "established", "general", 0.95],
  ["ignite", "verb", "to catch fire or set something burning, or to spark a feeling or movement into life", "neutral", "established", "general", 0.95],
  // Wave 15 expansion: feeling, texture, landscape, and
  // the places and forces a lyric reaches for.
  ["elation", "noun", "a lifted, almost fizzy joy, the feeling of being carried above your usual weight", "neutral", "established", "general", 0.94],
  ["gloom", "noun", "a heavy dimness of mood or light, where everything looks and feels half-extinguished", "neutral", "established", "general", 0.94],
  ["solace", "noun", "comfort found inside sorrow, not the end of grief but a place to rest within it", "literary", "established", "general", 0.94],
  ["anguish", "noun", "severe mental or physical suffering, pain with no clean edge to hold", "neutral", "established", "general", 0.94],
  ["torment", "noun", "prolonged suffering, or the thing that inflicts it, returning whenever quiet starts", "neutral", "established", "general", 0.94],
  ["misery", "noun", "a state of great unhappiness or deprivation, suffering that has settled in as a condition", "neutral", "established", "general", 0.94],
  ["delight", "noun", "a bright, sudden pleasure, joy with surprise still in it", "neutral", "established", "general", 0.94],
  ["rapture", "noun", "an overwhelming transport of joy or love, feeling that lifts a person clean out of themselves", "literary", "established", "general", 0.94],
  ["wistful", "adjective", "longing for something past or out of reach, with more tenderness than bitterness in it", "neutral", "established", "general", 0.94],
  ["serene", "adjective", "calm and untroubled, a stillness that looks chosen rather than empty", "neutral", "established", "general", 0.94],
  ["turbulent", "adjective", "churned up and unstable, said of water, weather, and years of a life alike", "neutral", "established", "general", 0.94],
  ["volatile", "adjective", "liable to change or erupt without warning, energy that will not sit still", "neutral", "established", "general", 0.94],
  ["fervent", "adjective", "burning with intense feeling or conviction, devotion at full heat", "neutral", "established", "general", 0.94],
  ["ardent", "adjective", "passionate and eager, desire or belief that leans toward its object", "literary", "established", "general", 0.94],
  ["apathetic", "adjective", "without interest or feeling where feeling is expected, a flatness that can frighten onlookers", "neutral", "established", "general", 0.94],
  ["aloof", "adjective", "distant and uninvolved, keeping a cool space between oneself and everyone else", "neutral", "established", "general", 0.94],
  ["guarded", "adjective", "careful about what you reveal, watching your words the way you watch a door", "neutral", "established", "general", 0.94],
  ["vulnerable", "adjective", "open to being hurt, physically or emotionally, with the defenses lowered or never built", "neutral", "established", "general", 0.94],
  ["radiant", "adjective", "shining with light or with a happiness that seems to give off light", "neutral", "established", "general", 0.94],
  ["luminous", "adjective", "glowing softly from within, lit in a way that draws the eye in darkness", "literary", "established", "general", 0.94],
  ["somber", "adjective", "dark and serious in mood or color, joy deliberately turned down", "neutral", "established", "general", 0.94],
  ["grim", "adjective", "stern, forbidding, and without comfort, a face or a forecast that offers nothing soft", "neutral", "established", "general", 0.94],
  ["bleak", "adjective", "bare, cold, and without hope of improvement, a landscape or a prospect stripped of shelter", "neutral", "established", "general", 0.94],
  ["dreary", "adjective", "dull and depressing, gray in a way that wears the spirit down slowly", "neutral", "established", "general", 0.94],
  ["vivid", "adjective", "intensely bright or clear, an image or memory that arrives with its colors undimmed", "neutral", "established", "general", 0.94],
  ["muted", "adjective", "softened in sound, color, or feeling, present but turned down low", "neutral", "established", "general", 0.94],
  ["stark", "adjective", "bare and sharply defined, with nothing extra to soften the outline", "neutral", "established", "general", 0.94],
  ["lush", "adjective", "rich, thick, and abundant, growth or luxury past the point of need", "neutral", "established", "general", 0.94],
  ["barren", "adjective", "unable to produce life or fruit, empty land or an empty stretch of years", "neutral", "established", "general", 0.94],
  ["parched", "adjective", "dried out by heat or thirst, cracked at the edges and desperate for water", "neutral", "established", "general", 0.94],
  ["weathered", "adjective", "worn by exposure to wind, sun, and time, marked by everything it has stood through", "neutral", "established", "general", 0.94],
  ["tattered", "adjective", "torn and frayed at the edges, cloth or dignity coming apart in strips", "neutral", "established", "general", 0.94],
  ["gleaming", "adjective", "shining with a clean, hard light, polished surfaces catching the eye", "neutral", "established", "general", 0.94],
  ["tempest", "noun", "a violent storm, or a violent upheaval of feeling with the same force", "literary", "established", "general", 0.94],
  ["breeze", "noun", "a light, gentle wind, the kind that moves curtains and cools a room", "neutral", "established", "general", 0.94],
  ["downpour", "noun", "a sudden, heavy fall of rain, the sky emptying itself all at once", "neutral", "established", "general", 0.94],
  ["heatwave", "noun", "a stretch of abnormally hot days that settles over a place and will not lift", "neutral", "established", "general", 0.94],
  ["willow", "noun", "a tree of riverbanks with long, drooping branches, an emblem of mourning and bending without breaking", "neutral", "established", "general", 0.94],
  ["cedar", "noun", "an aromatic evergreen whose wood resists rot, long used for chests, temples, and keeping moths away", "neutral", "established", "general", 0.94],
  ["thorn", "noun", "a sharp point on a stem, beauty's small weapon, and by extension any persistent irritation", "neutral", "established", "general", 0.94],
  ["vine", "noun", "a climbing or trailing plant that takes hold of whatever stands near it and covers it slowly", "neutral", "established", "general", 0.94],
  ["moss", "noun", "a soft green growth that carpets damp stone and shaded ground, time made visible", "neutral", "established", "general", 0.94],
  ["orchard", "noun", "a planted grove of fruit trees, rows of blossom in spring and weight in autumn", "neutral", "established", "general", 0.94],
  ["prairie", "noun", "a wide, flat grassland under a huge sky, where distance itself is the landscape", "neutral", "established", "general", 0.94],
  ["canyon", "noun", "a deep gorge cut by a river through rock, walls striped with the colors of old time", "neutral", "established", "general", 0.94],
  ["ravine", "noun", "a narrow, steep-sided valley, smaller than a canyon and shadowed most of the day", "neutral", "established", "general", 0.94],
  ["plateau", "noun", "a raised flatland with steep sides, or a stage where progress levels off and stalls", "neutral", "established", "general", 0.94],
  ["summit", "noun", "the highest point of a mountain, and by extension the peak of any long climb", "neutral", "established", "general", 0.94],
  ["dune", "noun", "a hill of wind-piled sand, always slowly moving, never quite where the map left it", "neutral", "established", "general", 0.94],
  ["oasis", "noun", "a watered, green place in a desert, and any refuge that appears where none was expected", "neutral", "established", "general", 0.94],
  ["lagoon", "noun", "a shallow body of salt water sheltered from the sea by sand or reef, calm and bright", "neutral", "established", "general", 0.94],
  ["abyss", "noun", "a depth too great to measure, a chasm that seems to look back when you look in", "literary", "established", "general", 0.94],
  ["swamp", "noun", "low, waterlogged ground thick with trees and rot, beautiful and treacherous in equal measure", "neutral", "established", "general", 0.94],
  ["flicker", "verb", "to burn or shine unsteadily, light wavering as if deciding whether to stay", "neutral", "established", "general", 0.94],
  ["smolder", "verb", "to burn slowly without flame, or to hold a feeling just under the surface, ready to catch", "neutral", "established", "general", 0.94],
  ["kindle", "verb", "to light a fire, or to stir a feeling or idea into first flame", "neutral", "established", "general", 0.94],
  ["wither", "verb", "to dry up and shrivel from age, drought, or neglect, life leaving by degrees", "neutral", "established", "general", 0.94],
  ["flourish", "verb", "to grow vigorously and thrive, or to wave something with a showy sweep", "neutral", "established", "general", 0.94],
  ["linger", "verb", "to stay longer than necessary, reluctant to leave a place, a moment, or a person", "neutral", "established", "general", 0.94],
  ["beckon", "verb", "to summon with a gesture, or to attract as if calling from a distance", "neutral", "established", "general", 0.94],
  ["recoil", "verb", "to spring back in shock or disgust, the body refusing before the mind decides", "neutral", "established", "general", 0.94],
  ["flinch", "verb", "to make a small, involuntary movement away from pain, a blow, or an expected blow", "neutral", "established", "general", 0.94],
  ["murmur", "verb", "to speak or sound in a low, continuous hum, words felt as much as heard", "neutral", "established", "general", 0.94],
  ["threshold", "noun", "the sill of a doorway, and by extension the point where one state gives way to another", "neutral", "established", "general", 0.94],
  ["sanctuary", "noun", "a place of refuge and safety, sacred ground where pursuit is supposed to stop", "neutral", "established", "general", 0.94],
  ["exile", "noun", "forced absence from one's home or country, or the person living that absence", "neutral", "established", "general", 0.94],
  ["refuge", "noun", "shelter from danger or distress, a place or person where the storm cannot follow", "neutral", "established", "general", 0.94],
  ["harbor", "noun", "a sheltered stretch of water where ships anchor, safety at the edge of open sea", "neutral", "established", "general", 0.94],
  ["lighthouse", "noun", "a tower with a powerful lamp warning ships off rocks, guidance that works by standing still", "neutral", "established", "general", 0.94],
  ["rooftop", "noun", "the top surface of a building, a private sky above the street's noise", "neutral", "established", "general", 0.94],
  ["crossroads", "noun", "where two roads meet, and the moment of decision such a meeting stands for", "neutral", "established", "general", 0.94],
  ["frontier", "noun", "the edge of settled country, or the limit of what is known in any field", "neutral", "established", "general", 0.94],
  ["graveyard", "noun", "a burial ground, rows of names and dates holding a town's whole memory", "neutral", "established", "general", 0.94],
  ["cathedral", "noun", "a great church built to dwarf its visitors, stone argument for heaven's scale", "neutral", "established", "general", 0.94],
  ["fate", "noun", "the power or pattern believed to decide events beyond human control", "neutral", "established", "general", 0.94],
  ["omen", "noun", "a sign read as foretelling what is coming, good or ill, in birds, dreams, or weather", "neutral", "established", "general", 0.94],
  ["blessing", "noun", "a spoken wish for favor or protection, or the good thing itself when it arrives", "neutral", "established", "general", 0.94],
  ["mystery", "noun", "something unexplained that invites investigation, a locked room in fact or in a person", "neutral", "established", "general", 0.94],
  ["illusion", "noun", "a false impression the senses or the mind accept as real, a trick that works from inside", "neutral", "established", "general", 0.94],
  ["redemption", "noun", "being saved from error, debt, or ruin, a life bought back from its worst chapter", "neutral", "established", "general", 0.94],
  // Wave 20 expansion (original glosses; see header).
  ["petrichor", "noun", "the earthy scent that rises when rain falls on dry soil, summer storms bottled in one breath", "neutral", "established", "general", 0.92],
  ["apricity", "noun", "the warmth of the sun on a cold winter day, light doing what the air refuses to", "literary", "established", "general", 0.9],
  ["saudade", "noun", "a deep, nostalgic longing for someone or something absent, possibly lost for good", "literary", "established", "general", 0.9],
  ["sonder", "noun", "the realization that every passerby is living a life as vivid and complicated as your own", "literary", "contemporary", "online", 0.85],
  ["limerence", "noun", "an involuntary, obsessive infatuation, craving reciprocation the way thirst craves water", "neutral", "contemporary", "general", 0.88],
  ["grace", "noun", "ease and elegance of movement, or unearned kindness given exactly when it is not deserved", "neutral", "established", "general", 0.94],
  ["dignity", "noun", "quiet self-respect that holds its posture even when circumstances try to bend it", "neutral", "established", "general", 0.94],
  ["valor", "noun", "courage shown in the face of danger, bravery with witnesses and a cost", "literary", "established", "general", 0.94],
  ["cowardice", "noun", "the failure to act when action is needed, fear making the decision for you", "neutral", "established", "general", 0.94],
  ["defiance", "noun", "open resistance to authority or pressure, chin up in the direction of the storm", "neutral", "established", "general", 0.94],
  ["resilience", "noun", "the capacity to bend under damage and return to shape, recovery as a practiced skill", "neutral", "established", "general", 0.94],
  ["fragility", "noun", "the quality of breaking easily, whether glass, health, or a peace held together by habit", "neutral", "established", "general", 0.94],
  ["tenderness", "noun", "gentle care in touch or feeling, strength deliberately softened for someone fragile", "neutral", "established", "general", 0.94],
  ["bitterness", "noun", "resentment that has had time to settle and sharpen, an old injury still seasoning the present", "neutral", "established", "general", 0.94],
  ["sweetness", "noun", "a pleasant, gentle quality in taste, sound, or temper that asks nothing in return", "neutral", "established", "general", 0.94],
  ["stillness", "noun", "complete quiet and absence of movement, the held breath of a room or a lake", "neutral", "established", "general", 0.94],
  ["restlessness", "noun", "an inability to settle, the body and mind pacing the same small room", "neutral", "established", "general", 0.94],
  ["loneliness", "noun", "the ache of being without company or understanding, even in a crowded place", "neutral", "established", "general", 0.94],
  ["tidepool", "noun", "a shallow pocket of seawater left in the rocks at low tide, a whole world in miniature", "neutral", "established", "general", 0.94],
  ["estuary", "noun", "where a river meets the sea, fresh and salt water mixing in a wide, muddy mouth", "neutral", "established", "general", 0.94],
  ["delta", "noun", "the fan of sediment a river drops at its mouth, splitting into channels across new land", "neutral", "established", "general", 0.94],
  ["ridge", "noun", "a long, narrow crest of high ground, the spine a mountain range shows the sky", "neutral", "established", "general", 0.94],
  ["gorge", "noun", "a narrow, steep-walled valley, usually carved by a river running far below its rim", "neutral", "established", "general", 0.94],
  ["cavern", "noun", "a large underground chamber, darkness with architecture and its own weather", "neutral", "established", "general", 0.94],
  ["thicket", "noun", "a dense tangle of shrubs and small trees, hard to enter and harder to leave quietly", "neutral", "established", "general", 0.94],
  ["clearing", "noun", "an open space in a forest where light reaches the ground and the trees step back", "neutral", "established", "general", 0.94],
  ["pasture", "noun", "grassland where animals graze, fenced green patience under an open sky", "neutral", "established", "general", 0.94],
  ["marsh", "noun", "low, wet ground of grasses and shallow water, neither land nor lake and home to both", "neutral", "established", "general", 0.94],
  ["moor", "noun", "open, uncultivated upland of heather and peat, wind-scoured and sparsely peopled", "neutral", "established", "uk", 0.93],
  ["tundra", "noun", "the treeless northern plain where the subsoil stays frozen and summer is a brief rumor", "neutral", "established", "general", 0.94],
  ["savanna", "noun", "tropical grassland scattered with trees, rain arriving in seasons rather than showers", "neutral", "established", "general", 0.94],
  ["canopy", "noun", "the upper layer of a forest where the crowns meet, a roof of leaves with its own inhabitants", "neutral", "established", "general", 0.94],
  ["undergrowth", "noun", "the shrubs and plants growing beneath the trees, the forest's crowded ground floor", "neutral", "established", "general", 0.94],
  ["bramble", "noun", "a rough, thorny shrub, blackberry canes arching into fences nobody planted", "neutral", "established", "general", 0.94],
  ["fern", "noun", "a feathery, flowerless plant that reproduces by spores and loves the shade", "neutral", "established", "general", 0.94],
  ["drizzle", "noun", "fine, light rain falling in drops too small to commit, soaking you by accumulation", "neutral", "established", "general", 0.94],
  ["hail", "noun", "pellets of ice falling from storm clouds, weather arriving as ammunition", "neutral", "established", "general", 0.94],
  ["sleet", "noun", "partly frozen rain that stings as it lands, winter undecided between water and ice", "neutral", "established", "general", 0.94],
  ["thaw", "noun", "the melting that follows a freeze, ice loosening its grip on ground, pipes, and tempers", "neutral", "established", "general", 0.94],
  ["mirage", "noun", "an optical illusion of water or distance in hot air, hope manufactured by physics", "neutral", "established", "general", 0.94],
  ["afterglow", "noun", "the light that lingers in the sky after sunset, or the warm residue of a good event", "neutral", "established", "general", 0.94],
  ["gloaming", "noun", "twilight, the dimming hour between day and night when shapes lose their edges", "literary", "established", "general", 0.93],
  ["daybreak", "noun", "the first light of morning, night cracking open along the horizon", "neutral", "established", "general", 0.94],
  ["nightfall", "noun", "the arrival of darkness at day's end, the hour lamps and worries switch on", "neutral", "established", "general", 0.94],
  ["moonrise", "noun", "the moon's appearance above the horizon, pale coin lifted into the evening", "neutral", "established", "general", 0.94],
  ["tremor", "noun", "a small, involuntary shaking, from cold, fear, exhaustion, or the ground itself", "neutral", "established", "general", 0.94],
  ["nausea", "noun", "the queasy feeling that precedes vomiting, the stomach filing a formal protest", "neutral", "established", "general", 0.94],
  ["dizziness", "noun", "a spinning, unsteady sensation, the room tilting a degree past trustworthy", "neutral", "established", "general", 0.94],
  ["breathlessness", "noun", "the state of being short of air, from exertion, asthma, or being suddenly moved", "neutral", "established", "general", 0.94],
  ["warmth", "noun", "gentle heat, or the friendliness that makes a person or room feel safe to enter", "neutral", "established", "general", 0.94],
  ["numbness", "noun", "loss of feeling in body or emotion, sensation turned down to almost nothing", "neutral", "established", "general", 0.94],
  ["tingling", "noun", "a prickling sensation in skin waking up, pins and needles announcing the blood's return", "neutral", "established", "general", 0.94],
  ["soreness", "noun", "aching tenderness in muscles or a wound, the receipt for yesterday's effort", "neutral", "established", "general", 0.94],
  ["wander", "verb", "to move without a fixed destination, letting curiosity set the route and the pace", "neutral", "established", "general", 0.94],
  ["roam", "verb", "to travel widely over an area without settling, freedom measured in distance covered", "neutral", "established", "general", 0.94],
  ["awaken", "verb", "to wake from sleep, or to stir a feeling, memory, or ability that had been dormant", "neutral", "established", "general", 0.94],
  ["slumber", "verb", "to sleep deeply and peacefully, the word itself sounding like a blanket being pulled up", "literary", "established", "general", 0.94],
  ["weep", "verb", "to shed tears quietly and at length, grief given a steady, dignified outlet", "neutral", "established", "general", 0.94],
  ["sob", "verb", "to cry with sharp, catching breaths, sorrow interrupting the body's rhythm", "neutral", "established", "general", 0.94],
  ["sigh", "verb", "to breathe out audibly and slowly, releasing weariness, relief, or longing in one breath", "neutral", "established", "general", 0.94],
  ["gasp", "verb", "to inhale sharply in shock or for air, the breath arriving before the thought does", "neutral", "established", "general", 0.94],
  ["roar", "verb", "to make a deep, prolonged, powerful sound, from a lion, a crowd, or the sea", "neutral", "established", "general", 0.94],
  ["hush", "verb", "to become or make quiet, lowering the world's volume with a word or a gesture", "neutral", "established", "general", 0.94],
  ["golden", "adjective", "the color or glow of gold, or a time remembered as warm, rich, and unrepeatable", "neutral", "established", "general", 0.94],
  ["crimson", "adjective", "a deep, rich red with a hint of blue, the color of velvet curtains and fresh blood", "neutral", "established", "general", 0.94],
  ["scarlet", "adjective", "a brilliant, fiery red that refuses to be background, worn by letters and warnings", "neutral", "established", "general", 0.94],
  ["azure", "adjective", "the clear blue of a cloudless sky, bright without being cold", "literary", "established", "general", 0.94],
  ["ivory", "adjective", "the creamy white of aged bone or piano keys, soft where pure white would glare", "neutral", "established", "general", 0.94],
  ["ebony", "adjective", "deep, polished black, the darkness of dense wood and unlit rooms", "neutral", "established", "general", 0.94],
  ["translucent", "adjective", "letting light through without letting shapes be seen clearly, frosted glass and thin skin", "neutral", "established", "general", 0.94],
  ["opaque", "adjective", "blocking light entirely, or so unclear in meaning that nothing shows through", "neutral", "established", "general", 0.94],
  ["iridescent", "adjective", "shimmering with shifting colors as the light or viewing angle changes, oil on water", "neutral", "established", "general", 0.94],
  ["fragrant", "adjective", "carrying a pleasant smell, flowers or bread announcing themselves before they are seen", "neutral", "established", "general", 0.94],
  ["acrid", "adjective", "sharp and bitter in smell or taste, smoke that catches at the back of the throat", "neutral", "established", "general", 0.94],
  ["musty", "adjective", "smelling of damp, age, and closed rooms, air that has not been invited anywhere lately", "neutral", "established", "general", 0.94],
];

// ---------------------------------------------------------------------------
// Slang & informal speech (single-source guidance; see header)
// ---------------------------------------------------------------------------

const SLANG: readonly Row[] = [
  ["banger", "noun", "a song so good it demands replay, usually loud and built for a crowd", "slang", "contemporary", "us", 0.88, "the whole tape is one banger after another", "hip-hop culture"],
  ["bestie", "noun", "a best friend, said with affection and often a little playfulness", "slang", "contemporary", "online", 0.88, "bestie, you did not just text him back"],
  ["bet", "interjection", "agreement or confirmation, roughly 'say less, I'm in'; can also be a challenge depending on tone", "slang", "contemporary", "us", 0.88, "'We leave at nine.' 'Bet.'", "Black American English"],
  ["boujee|bougie", "adjective", "fancy or high-maintenance in a showy way, sometimes as praise, sometimes as a tease", "slang", "contemporary", "us", 0.85, "too boujee for the corner store now", "hip-hop culture"],
  ["bruh", "interjection", "an address to a friend carrying disbelief, frustration, or emphasis all by itself", "slang", "contemporary", "us", 0.9, "bruh. you really locked the keys in again", "Black American English"],
  ["bussin", "adjective", "really good, said most often about food that hits exactly right", "slang", "contemporary", "us", 0.85, "these wings are bussin, no lie", "Black American English"],
  ["cap", "noun", "a lie or exaggeration; to cap is to lie, and 'no cap' insists something is true", "slang", "contemporary", "us", 0.88, "that's cap, you were not there", "Black American English"],
  ["catch feelings", "phrase", "to start developing romantic feelings, often when the plan was to stay casual", "slang", "contemporary", "us", 0.86, "we said no labels, then somebody caught feelings"],
  ["cheugy", "adjective", "trying to be trendy in a way that reads dated or off, a label that itself aged fast", "slang", "dated", "online", 0.78, "she called the whole aesthetic cheugy"],
  ["chill", "adjective", "relaxed and easygoing, or as a verb, to hang out without an agenda", "informal", "established", "us", 0.9, "we just chilled on the porch all night"],
  ["clout", "noun", "influence and attention, especially online, treated like a currency people chase", "slang", "contemporary", "online", 0.88, "he only posted it for clout"],
  ["cool", "adjective", "admirable, stylish, or composed under pressure; one of the longest-running slang approvals in English", "informal", "established", "us", 0.92, "she stayed cool when the mic cut out", "Black American English"],
  ["cop", "verb", "to buy or obtain something, especially something wanted for a while", "slang", "established", "us", 0.88, "finally copped the jacket on sale"],
  ["corny", "adjective", "uncool because it tries too hard or leans on a stale joke or sentiment", "informal", "established", "us", 0.9, "that pickup line was corny and he knew it"],
  ["cringe", "adjective", "so awkward or try-hard it makes onlookers wince; also the wince itself", "slang", "contemporary", "online", 0.88, "posting your own thirst trap is cringe"],
  ["crush", "noun", "a person you are quietly infatuated with, or the infatuation itself", "informal", "established", "general", 0.92, "her crush sat two rows up in homeroom"],
  ["deadass", "adverb", "seriously, for real, no joking — used to underline that a statement is meant literally", "slang", "contemporary", "us-east", 0.86, "deadass, I have not slept since Tuesday", "Black American English"],
  ["dope", "adjective", "excellent, impressive, or stylish; an older slang approval that never fully left", "slang", "established", "us", 0.9, "that beat switch was dope", "hip-hop culture"],
  ["drip", "noun", "stylish clothing and overall look, worn with confidence; the outfit as a statement", "slang", "contemporary", "us", 0.87, "he showed up to the cookout in full drip", "hip-hop culture"],
  ["extra", "adjective", "over the top in effort or drama, more than the situation calls for", "slang", "contemporary", "us", 0.87, "renting a limo for prom pictures is extra"],
  ["fam", "noun", "close friends treated like family, or a friendly way to address someone", "slang", "contemporary", "us", 0.88, "fam, we have to talk about that verse", "Black American English"],
  ["finna", "verb", "about to, fixing to — marking an action on the verge of happening", "slang", "established", "us-south", 0.9, "I'm finna head out before the rain starts", "Black American English"],
  ["fire", "adjective", "excellent, especially a song or performance that feels hot with energy", "slang", "contemporary", "us", 0.88, "that second verse is straight fire", "hip-hop culture"],
  ["flex", "verb", "to show off, originally muscles, now money, status, or anything meant to be noticed", "slang", "contemporary", "us", 0.88, "he flexed the new chain in every photo", "hip-hop culture"],
  ["fomo", "noun", "fear of missing out — anxiety that everyone else is at the better event", "informal", "contemporary", "online", 0.88, "fomo had me checking the group chat all night"],
  ["ghost", "verb", "to cut off contact with someone without explanation, disappearing from their messages", "slang", "contemporary", "online", 0.9, "three dates in, he ghosted her completely"],
  ["glow up|glowup", "noun", "a striking improvement in looks, confidence, or life circumstances over time", "slang", "contemporary", "online", 0.87, "her glow up after graduation was unreal"],
  ["goat", "noun", "greatest of all time, said of an athlete or artist argued to top their field", "slang", "contemporary", "us", 0.88, "fans still argue over who the goat is", "hip-hop culture"],
  ["goated", "adjective", "having greatest-of-all-time status, beyond ordinary praise", "slang", "contemporary", "online", 0.84, "that live performance was goated"],
  ["grind", "noun", "relentless work toward a goal, the unglamorous hours behind a result", "slang", "established", "us", 0.9, "the grind does not care about your feelings", "hip-hop culture"],
  ["guap", "noun", "money, especially a satisfying amount of it", "slang", "contemporary", "us", 0.84, "stacking guap for the studio time", "hip-hop culture"],
  ["hella", "adverb", "very, or a lot of — an intensifier with Northern California roots", "slang", "established", "us-west", 0.87, "it was hella cold waiting for the bus"],
  ["highkey", "adverb", "openly and strongly, the opposite of keeping a feeling quiet", "slang", "contemporary", "online", 0.86, "highkey, that is my favorite song this year"],
  ["holup|hold up", "interjection", "wait a moment — said to pause a conversation, often in disbelief", "slang", "contemporary", "us", 0.87, "holup, run that back one more time", "Black American English"],
  ["homie", "noun", "a close friend from your neighborhood or circle, said with loyalty in it", "slang", "established", "us", 0.9, "my homie held me down when I was broke", "hip-hop culture"],
  ["hustle", "verb", "to work hard and resourcefully to make money or get ahead, by whatever legal means present themselves", "informal", "established", "us", 0.9, "she hustled three jobs through school"],
  ["hype", "noun", "excited publicity or energy around something, or as a verb, to build that energy up", "slang", "established", "us", 0.9, "the hype for the album started months early", "hip-hop culture"],
  ["ick", "noun", "a sudden feeling of disgust or lost attraction triggered by one small thing", "slang", "contemporary", "online", 0.84, "he clapped when the plane landed and she got the ick"],
  ["icy", "adjective", "covered in diamonds or looking coldly expensive and composed", "slang", "contemporary", "us", 0.84, "icy chain, calm face, no wasted motion", "hip-hop culture"],
  ["imma", "phrase", "I am going to, compressed the way it is actually said at speed", "slang", "established", "us", 0.9, "imma finish this verse tonight", "Black American English"],
  ["jacked", "adjective", "very muscular, built like the effort shows", "informal", "established", "us", 0.88, "he came back from summer jacked"],
  ["kickback", "noun", "a small, relaxed gathering at someone's place, the opposite of a big party", "slang", "contemporary", "us-west", 0.85, "just a kickback, maybe ten people"],
  ["lame", "adjective", "uncool, weak, or disappointing; said of excuses, parties, and people", "informal", "established", "us", 0.9, "that was a lame reason to cancel"],
  ["legit", "adjective", "genuine or seriously impressive, short for legitimate with the formality stripped off", "informal", "established", "us", 0.9, "that freestyle was legit, no writing at all"],
  ["link up", "phrase", "to meet up with someone, often arranged by text", "slang", "contemporary", "us", 0.87, "link up after the show if you are around"],
  ["lit", "adjective", "exciting and full of energy, said of parties and songs; earlier, intoxicated", "slang", "contemporary", "us", 0.87, "the basement show was lit from the first song", "Black American English"],
  ["locked in", "phrase", "fully focused and committed, distractions shut out", "slang", "contemporary", "online", 0.86, "phone on silent, locked in on the mix"],
  ["lowkey", "adverb", "quietly or somewhat, softening a statement or keeping it under the radar", "slang", "contemporary", "us", 0.88, "lowkey, I liked the demo better", "Black American English"],
  ["main character", "noun", "someone acting like the protagonist of the world, or the confident energy of doing so", "slang", "contemporary", "online", 0.85, "main character energy walking into the party"],
  ["messy", "adjective", "full of drama and poor decisions, entertaining from a safe distance", "slang", "contemporary", "online", 0.86, "that breakup got messy in the group chat", "Black American English"],
  ["mid", "adjective", "mediocre, neither good nor bad enough to argue about", "slang", "contemporary", "online", 0.86, "the album was mid, two songs carried it", "hip-hop culture"],
  ["mood", "noun", "a relatable feeling or state, posted as a one-word caption meaning 'same'", "slang", "contemporary", "online", 0.86, "sleeping through my alarm again is a mood"],
  ["no cap", "phrase", "for real, no lie — a guarantee that the statement before it is meant honestly", "slang", "contemporary", "us", 0.88, "best verse I ever wrote, no cap", "Black American English"],
  ["noob|newb", "noun", "a newcomer who does not know the ropes yet, teasing more than cruel", "slang", "established", "online", 0.88, "the noob kept walking into the same trap", "gaming culture"],
  ["opps", "noun", "opponents or enemies, people actively against you", "slang", "contemporary", "us", 0.85, "he keeps his circle small and watches the opps", "hip-hop culture"],
  ["periodt", "interjection", "period with emphasis — the statement is final and not open for debate", "slang", "contemporary", "online", 0.86, "she is the best singer in the city, periodt", "ball culture"],
  ["plug", "noun", "a connection who can supply something hard to get, or the act of promoting something", "slang", "contemporary", "us", 0.85, "he got the tickets through his plug", "hip-hop culture"],
  ["pressed", "adjective", "bothered or obsessed with something minor, unable to let it go", "slang", "contemporary", "online", 0.85, "why are you pressed about a comment from March"],
  ["pull up", "phrase", "to arrive or show up somewhere, often with presence and intent", "slang", "contemporary", "us", 0.87, "pull up to the studio around eight", "hip-hop culture"],
  ["receipts", "noun", "proof, usually screenshots or records kept to settle an argument later", "slang", "contemporary", "online", 0.86, "she came with receipts, dates and all", "Black American English"],
  ["rent free", "phrase", "occupying someone's thoughts constantly without paying for the space, said of an obsession or a rival", "slang", "contemporary", "online", 0.85, "that loss is living in his head rent free"],
  ["rizz", "noun", "charm and smoothness in attracting someone, charisma as a skill", "slang", "emerging", "online", 0.82, "he has no rizz but the confidence of a poet"],
  ["roll deep", "phrase", "to travel with a large group of your people around you", "slang", "established", "us", 0.85, "they rolled deep to the away game", "hip-hop culture"],
  ["run it up", "phrase", "to increase money, score, or numbers quickly and visibly", "slang", "contemporary", "us", 0.85, "run it up, then split it with the team", "hip-hop culture"],
  ["salty", "adjective", "bitter or annoyed about a loss or slight, still tasting it later", "slang", "contemporary", "online", 0.87, "he is still salty about the tournament", "gaming culture"],
  ["savage", "adjective", "ruthlessly bold or unbothered, doing the harsh thing without flinching", "slang", "contemporary", "online", 0.85, "leaving him on read for a week was savage"],
  ["secure the bag", "phrase", "to lock in money or an opportunity before it slips away", "slang", "contemporary", "online", 0.85, "signed the deal, secured the bag", "hip-hop culture"],
  ["shade", "noun", "a subtle, indirect insult delivered with a smile, meant to be caught by those watching", "slang", "established", "us", 0.88, "the compliment was pure shade", "ball culture"],
  ["shawty|shorty", "noun", "an affectionate address for a young woman, or in some regions simply a young person", "slang", "established", "us-south", 0.86, "shawty had a smile that stopped the room", "hip-hop culture"],
  ["shook", "adjective", "shaken up, startled, or rattled out of composure", "slang", "contemporary", "online", 0.86, "that plot twist had everybody shook"],
  ["side eye", "noun", "a sideways glance of suspicion or disapproval that says plenty without words", "slang", "contemporary", "online", 0.87, "the side eye she gave that excuse", "Black American English"],
  ["simp", "noun", "someone who does far too much for a person who gives little back, chasing approval", "slang", "contemporary", "online", 0.84, "he bought her whole wishlist, certified simp behavior"],
  ["slay", "verb", "to perform or present yourself excellently, leaving no doubt you owned the moment", "slang", "contemporary", "online", 0.87, "she slayed the audition in one take", "ball culture"],
  ["snack", "noun", "an attractive person, good enough to eat in the figurative sense", "slang", "contemporary", "online", 0.84, "he walked in looking like a whole snack"],
  ["snatched", "adjective", "flawlessly put together, especially makeup, hair, or an outfit with nothing out of place", "slang", "contemporary", "online", 0.84, "her whole look was snatched for the premiere", "ball culture"],
  ["squad", "noun", "a close group of friends who move together and have each other's backs", "slang", "contemporary", "us", 0.87, "the whole squad pulled up to support her", "hip-hop culture"],
  ["stack", "noun", "a pile of money, or as a verb, to accumulate it steadily", "slang", "contemporary", "us", 0.86, "stacking every check toward the tour van", "hip-hop culture"],
  ["stan", "verb", "to be a devoted, intense fan of an artist or person, support without limits", "slang", "contemporary", "online", 0.86, "we stan a singer who writes her own bridges"],
  ["sus", "adjective", "suspicious, seeming off in a way that invites watching closely", "slang", "contemporary", "online", 0.86, "he went quiet when the money came up, sus", "gaming culture"],
  ["swag", "noun", "confident style and self-presentation, the way someone carries themselves", "slang", "established", "us", 0.87, "he had swag before he had money", "hip-hop culture"],
  ["swole", "adjective", "very muscular, swollen with muscle; sometimes also angry in older regional use", "slang", "established", "us-south", 0.85, "he got swole over one summer of lifting", "Black American English"],
  ["tea", "noun", "gossip or the real story behind a situation, served to those who want it", "slang", "contemporary", "online", 0.87, "spill the tea, what happened at the studio", "ball culture"],
  ["thirst trap", "noun", "a photo posted to attract desire and compliments, bait for the thirsty", "slang", "contemporary", "online", 0.85, "that mirror selfie was a certified thirst trap"],
  ["thirsty", "adjective", "desperate for attention or affection, visibly chasing validation", "slang", "contemporary", "online", 0.86, "commenting on every post looks thirsty", "Black American English"],
  ["throwback", "noun", "something from an earlier era brought back, or a nostalgic post of an old photo", "informal", "contemporary", "online", 0.87, "throwback to the basement shows in 2019"],
  ["tight", "adjective", "close-knit, well-made, or impressive; also angry in some regional use", "slang", "established", "us-west", 0.85, "that drum pattern is tight, nothing wasted", "hip-hop culture"],
  ["toxic", "adjective", "harmful to be around, said of relationships and behavior that poison slowly", "informal", "contemporary", "online", 0.88, "that friendship turned toxic and she left"],
  ["trash", "adjective", "of very poor quality, worthless in the speaker's judgment", "slang", "contemporary", "online", 0.86, "the sequel was trash compared to the first"],
  ["trifling", "adjective", "lazy, unreliable, or worthless in conduct, said with real contempt", "slang", "established", "us-south", 0.85, "he is too trifling to show up on time", "Black American English"],
  ["trippin", "verb", "overreacting or acting irrationally, making a scene over little", "slang", "established", "us", 0.87, "you trippin if you think I forgot", "Black American English"],
  ["tryna", "verb", "trying to, compressed the way it is said in fast speech", "slang", "established", "us", 0.9, "I'm tryna finish before the beat loops", "Black American English"],
  ["turnt", "adjective", "hyped up and wild with energy, or intoxicated past the point of calm", "slang", "contemporary", "us-south", 0.85, "the whole block party was turnt by nine", "hip-hop culture"],
  ["unbothered", "adjective", "calmly unaffected by drama or criticism, refusing to be pulled in", "slang", "contemporary", "online", 0.86, "she read the comments unbothered and kept posting", "Black American English"],
  ["valid", "adjective", "acceptable, legitimate, or worthy of respect in the group's judgment", "slang", "contemporary", "online", 0.85, "that is a valid take, I cannot argue"],
  ["vibe", "noun", "the atmosphere or feeling a person, place, or song gives off", "informal", "contemporary", "us", 0.9, "the studio had a late-night vibe"],
  ["wassup", "interjection", "what is up — a greeting that is also a check-in", "slang", "established", "us", 0.89, "wassup, you still coming through later", "Black American English"],
  ["wavy", "adjective", "smooth, stylish, and effortlessly cool, moving like water", "slang", "contemporary", "us-east", 0.84, "wavy fit, calm walk, no rush", "hip-hop culture"],
  ["whipped", "adjective", "so devoted to a partner that friends tease you for doing whatever they say", "slang", "established", "us", 0.85, "he is whipped, cancelled on us three weeks straight"],
  ["woke", "adjective", "alert to injustice and social issues, aware of what others sleep through; now also used mockingly by critics", "slang", "contemporary", "us", 0.86, "stay woke was a warning long before it was a slogan", "Black American English"],
  ["y'all|yall", "noun", "you all — a second-person plural that fills a gap standard English left open", "informal", "established", "us-south", 0.92, "y'all ready to record this or not", "Black American English"],
  ["yeet", "verb", "to throw something with force and enthusiasm, or an exclamation while doing so", "slang", "contemporary", "online", 0.85, "he yeeted the empty bottle into the bin"],
  ["yikes", "interjection", "an expression of alarm or secondhand embarrassment at something gone wrong", "informal", "established", "us", 0.9, "yikes, that reply was not meant for the group chat"],
  ["boutta", "phrase", "about to, on the point of doing something right now", "slang", "contemporary", "us", 0.88, "I'm boutta drop the best verse of my life", "Black American English"],
  ["cuz", "noun", "because in fast speech, or a cousin or close friend addressed like family", "slang", "established", "us", 0.87, "cuz, you already know how this goes", "Black American English"],
  ["fasho", "adverb", "for sure — agreement with warmth and certainty in it", "slang", "contemporary", "us-west", 0.86, "'You got me?' 'Fasho.'", "Black American English"],
  ["real one", "noun", "a loyal, genuine person who stays solid when things get hard", "slang", "contemporary", "us", 0.87, "she is a real one, she showed up at 3 a.m.", "hip-hop culture"],
  ["big ups", "phrase", "respect and credit given publicly to someone who earned it", "slang", "established", "us-east", 0.85, "big ups to the producer on that flip", "hip-hop culture"],
  ["shoutout|shout-out", "noun", "a public mention giving credit or love to someone", "informal", "contemporary", "us", 0.88, "shoutout to everyone who believed early", "hip-hop culture"],
  // Wave 7 expansion: slang with origin credit where established,
  // omitted where unsettled (see header honesty rules).
  ["ate", "verb", "performed or presented flawlessly, leaving nothing on the plate for anyone else", "slang", "contemporary", "online", 0.85, "she ate that whole performance, start to finish", "ball culture"],
  ["baddie", "noun", "a confident, attractive person who knows it and carries themselves like it", "slang", "contemporary", "online", 0.82, "she walked in a whole baddie, unbothered", "Black American English"],
  ["bae", "noun", "a romantic partner, from 'before anyone else'; affectionate and now a little dated", "slang", "dated", "online", 0.82, "bae saved me the last slice", "Black American English"],
  ["bread", "noun", "money, the thing the grind is ultimately chasing", "slang", "established", "us", 0.87, "focused on the bread, not the comments", "hip-hop culture"],
  ["caught in 4k", "phrase", "caught red-handed with clear proof, usually video nobody can argue with", "slang", "contemporary", "online", 0.84, "he denied it, then got caught in 4k", "online streaming culture"],
  ["chat", "noun", "a streamer's name for their live audience, addressed as one person in the room", "slang", "contemporary", "online", 0.86, "chat, tell me that was not the best verse yet", "streaming culture"],
  ["clapback", "noun", "a sharp, quick comeback that answers an insult with interest", "slang", "contemporary", "online", 0.86, "her clapback ended the whole argument", "Black American English"],
  ["come correct", "phrase", "to approach with respect and your facts straight, or not at all", "slang", "established", "us", 0.86, "if you want a feature, come correct", "hip-hop culture"],
  ["cooked", "adjective", "done for, finished, or so overwhelmed there is no recovering the situation", "slang", "contemporary", "online", 0.84, "missed the last train, I am cooked"],
  ["crash out", "phrase", "to lose control publicly — an outburst or reckless spiral that costs you", "slang", "contemporary", "online", 0.82, "he crashed out over a comment and lost the deal", "Black American English"],
  ["crib", "noun", "home, the place you live and the people allowed inside it", "slang", "established", "us", 0.88, "after the show we all went back to the crib", "hip-hop culture"],
  ["cuffing season", "noun", "the cold months when people pair up for warmth and company rather than face winter single", "slang", "contemporary", "online", 0.83, "cuffing season had everybody texting their ex"],
  ["curve", "verb", "to reject someone's romantic advance smoothly, swerving around the attempt", "slang", "contemporary", "us", 0.82, "she curved him so politely he thanked her", "Black American English"],
  ["cut", "noun", "a song on a record, one track among the set", "slang", "established", "us", 0.86, "the deepest cut on the album is track nine", "hip-hop culture"],
  ["dap", "noun", "a handshake of greeting and solidarity, hands meeting in a practiced rhythm", "slang", "established", "us", 0.85, "they dapped up like no time had passed", "Black American English"],
  ["day one", "noun", "someone who has been loyal since the beginning, before there was anything to gain", "slang", "contemporary", "us", 0.87, "he is my day one, he knew me broke", "hip-hop culture"],
  ["delulu", "adjective", "delusional in a playful, self-aware way, believing the fantasy on purpose", "slang", "emerging", "online", 0.78, "delulu enough to think the demo will chart", "online fandom culture"],
  ["demon time", "noun", "late-night hours when inhibitions drop and bad decisions get made", "slang", "contemporary", "us", 0.82, "nothing good gets texted on demon time", "hip-hop culture"],
  ["down bad", "phrase", "in a rough state — broke, lonely, or desperate enough that it shows", "slang", "contemporary", "online", 0.84, "down bad, eating noodles over the sink"],
  ["face card", "noun", "natural good looks that never decline, a face that opens doors by itself", "slang", "contemporary", "online", 0.82, "her face card never declines, no filter needed", "Black American English"],
  ["facts", "interjection", "agreement that what was just said is plainly true, no argument offered", "slang", "contemporary", "us", 0.87, "'Nobody owes you a feature.' 'Facts.'", "Black American English"],
  ["finesse", "verb", "to handle a situation or obtain something with smooth, clever maneuvering", "slang", "established", "us", 0.86, "she finessed a studio slot out of a cancelled session", "hip-hop culture"],
  ["flop", "verb", "to fail publicly, especially a release that lands with no audience", "slang", "contemporary", "online", 0.85, "the single flopped and the label went quiet"],
  ["fresh", "adjective", "stylish and clean in dress or presentation, put together with intention", "slang", "established", "us", 0.87, "he stayed fresh even when the money was funny", "hip-hop culture"],
  ["frontin", "verb", "pretending to be more than you are, performing a life you do not live", "slang", "established", "us", 0.86, "stop frontin for the timeline, we know you", "hip-hop culture"],
  ["gas", "verb", "to hype someone up with praise until their confidence inflates", "slang", "contemporary", "us", 0.83, "his friends gassed him into sending the demo", "hip-hop culture"],
  ["geeked", "adjective", "overly excited, wired, or unable to sit still about something", "slang", "contemporary", "us", 0.83, "geeked about the show like it was his first", "hip-hop culture"],
  ["go off", "phrase", "to speak or perform with full force, holding nothing back", "slang", "contemporary", "online", 0.85, "go off then, tell them how it really went", "Black American English"],
  ["gyat", "interjection", "an exclamation of shocked admiration, usually at someone's appearance", "slang", "emerging", "online", 0.74, "he saw the fit and just yelled gyat"],
  ["hit different", "phrase", "to land with unusual emotional force, better or deeper than the ordinary version", "slang", "contemporary", "online", 0.84, "that song at 2 a.m. hits different", "Black American English"],
  ["ice", "noun", "diamonds and diamond jewelry, cold-looking wealth worn on the body", "slang", "contemporary", "us", 0.86, "ice on his wrist, rent still due", "hip-hop culture"],
  ["in my bag", "phrase", "deep in your zone, focused and performing at your best", "slang", "contemporary", "us", 0.85, "third verse in, she was fully in her bag", "Black American English"],
  ["jawn", "noun", "a Philadelphia all-purpose word for a thing, place, or person whose name escapes you", "slang", "established", "us-east", 0.84, "hand me that jawn off the counter", "Philadelphia Black American English"],
  ["jit", "noun", "a young person, a kid, said by older speakers with familiarity", "slang", "contemporary", "us-south", 0.8, "that jit can rap circles around grown men", "South Florida slang"],
  ["keep it a buck", "phrase", "to be completely honest, one hundred percent real with no softening", "slang", "contemporary", "us", 0.85, "keep it a buck, was the verse actually good", "hip-hop culture"],
  ["mad", "adverb", "very, or a lot — an intensifier placed before whatever it is magnifying", "slang", "established", "us-east", 0.85, "it was mad quiet in the studio that night", "hip-hop culture"],
  ["mewing", "noun", "pressing the tongue to the roof of the mouth, claimed to sharpen the jawline over time", "slang", "emerging", "online", 0.76, "he stopped talking mid-sentence, mewing again"],
  ["mobbin", "verb", "moving with your group, rolling together through a place like you own the route", "slang", "contemporary", "us-west", 0.82, "mobbin through the city with the whole crew", "hip-hop culture"],
  ["no kizzy", "phrase", "no lie, for real — a newer guarantee that the statement stands", "slang", "emerging", "online", 0.78, "best hook I ever wrote, no kizzy", "hip-hop culture"],
  ["off the dome", "phrase", "improvised from the head, no writing, no rehearsal", "slang", "established", "us", 0.87, "he did the whole verse off the dome", "hip-hop culture"],
  ["off the rip", "phrase", "immediately, right from the start, without hesitation", "slang", "contemporary", "us", 0.85, "off the rip, I knew that beat was mine", "hip-hop culture"],
  ["on sight", "phrase", "the moment you see someone, said of a confrontation promised in advance", "slang", "contemporary", "us", 0.84, "he said it was on sight and meant it", "hip-hop culture"],
  ["pack", "noun", "a quantity of marijuana, especially loud, high-grade product", "slang", "contemporary", "us", 0.82, "he keeps a pack for the late sessions", "hip-hop culture"],
  ["paper", "noun", "money, especially cash earned and counted", "slang", "established", "us", 0.86, "chasing paper, not applause", "hip-hop culture"],
  ["pop out", "phrase", "to show up somewhere looking ready to be seen", "slang", "contemporary", "us", 0.84, "she popped out in a fit nobody could ignore", "hip-hop culture"],
  ["put on", "phrase", "to give someone an opportunity or introduction that changes their position", "slang", "established", "us", 0.86, "he put his whole neighborhood on", "hip-hop culture"],
  ["racks", "noun", "stacks of money, thousands counted in bands", "slang", "contemporary", "us", 0.85, "racks in the safe, still riding the bus", "hip-hop culture"],
  ["real talk", "phrase", "honest speech with the performance dropped, said before a plain truth", "slang", "established", "us", 0.88, "real talk, that mix is not finished", "Black American English"],
  ["respectfully", "adverb", "a softener placed before a blunt statement, asking pardon for the honesty coming", "slang", "contemporary", "online", 0.84, "respectfully, that chorus needs to go", "Black American English"],
  ["say less", "phrase", "I understand, no more explanation needed — agreement in two words", "slang", "contemporary", "us", 0.87, "'Studio at eight, bring the hard drive.' 'Say less.'", "Black American English"],
  ["shiesty", "adjective", "untrustworthy or scheming; also the ski-mask look the word is tied to", "slang", "contemporary", "us", 0.8, "that deal felt shiesty from the first call", "hip-hop culture"],
  ["side quest", "noun", "an unplanned detour from the main goal that eats time like a game errand", "slang", "contemporary", "online", 0.85, "went for strings, came home from a whole side quest", "gaming culture"],
  ["sigma", "noun", "a lone-wolf archetype in online slang, self-reliant and outside the hierarchy", "slang", "emerging", "online", 0.74, "he called skipping the party a sigma move"],
  ["skibidi", "interjection", "a nonsense meme word whose meaning is mostly the joke of saying it", "slang", "emerging", "online", 0.72, "the kids chant skibidi at anything moving"],
  ["slime", "noun", "a close friend or brother-figure, loyalty named in Atlanta slang", "slang", "contemporary", "us-south", 0.82, "that is my slime, we came up together", "Atlanta hip-hop culture"],
  ["soft launch", "noun", "hinting at a relationship online without announcing it, a hand in frame and no face", "slang", "contemporary", "online", 0.83, "the matching plates were a soft launch", "online dating culture"],
  ["solid", "adjective", "loyal and dependable, the kind of person who does not fold", "slang", "contemporary", "us", 0.86, "she stayed solid when everybody else switched", "hip-hop culture"],
  ["spin the block", "phrase", "to come back around to a place or person again, literally or for another chance", "slang", "contemporary", "us", 0.82, "he spun the block on that old flame", "hip-hop culture"],
  ["stand on business", "phrase", "to handle your responsibilities and back your words with action", "slang", "contemporary", "online", 0.84, "he stood on business and paid everybody back", "Black American English"],
  ["tapped in", "phrase", "connected and in the know, plugged into the right people and information", "slang", "contemporary", "us", 0.84, "she is tapped in with every promoter in the city", "hip-hop culture"],
  ["throw hands", "phrase", "to fight with fists, or to challenge someone to", "slang", "contemporary", "us", 0.84, "they almost threw hands over a parking spot"],
  ["touch grass", "phrase", "advice to log off and go outside, aimed at someone too deep in online drama", "slang", "contemporary", "online", 0.85, "you have argued for six hours, touch grass", "online culture"],
  ["trap", "noun", "a place where drugs are sold, and the music named for that world", "slang", "established", "us-south", 0.86, "trap drums under a gospel sample", "hip-hop culture"],
  ["twin", "noun", "a closest friend, someone so in sync they might as well share a birthday", "slang", "contemporary", "us-south", 0.8, "twin already knew what I was about to say", "Atlanta slang"],
  ["unc", "noun", "an older man in the community, addressed with familiar respect", "slang", "contemporary", "us", 0.83, "unc still dresses sharper than everybody", "Black American English"],
  ["understood the assignment", "phrase", "nailed exactly what the moment required, no notes needed", "slang", "contemporary", "online", 0.85, "the stylist understood the assignment completely", "ball culture"],
  ["vibe check", "noun", "a quick read of a person or room's energy, passed or failed on sight", "slang", "contemporary", "online", 0.84, "the new producer passed the vibe check", "online culture"],
  ["wagwan", "interjection", "what is going on — a greeting carried from Jamaican patois into London speech", "slang", "established", "uk", 0.84, "wagwan, you still coming to the session", "Jamaican patois"],
  ["whip", "noun", "a car, especially one worth showing off", "slang", "contemporary", "us", 0.85, "new whip, same old neighborhood", "hip-hop culture"],
  ["wildin|wylin", "verb", "acting out of control, doing too much in public", "slang", "contemporary", "us", 0.85, "he was wildin at the function, no chill at all", "Black American English"],
  ["word", "interjection", "agreement or acknowledgment — I hear you, that is true, understood", "slang", "established", "us-east", 0.86, "'We record tomorrow, no excuses.' 'Word.'", "hip-hop culture"],
  ["yap", "verb", "to talk at length about little, chatter that fills the air", "slang", "emerging", "online", 0.8, "he yapped through the whole car ride"],
  // Wave 11 expansion: slang, origin credited where established.
  ["aura", "noun", "the cool, magnetic presence someone carries, counted in points by the chronically online", "slang", "emerging", "online", 0.8, "he gained aura just walking in and saying nothing"],
  ["based", "adjective", "unapologetically yourself, saying the unpopular thing and standing on it", "slang", "contemporary", "online", 0.82, "based take, he said what the whole room was thinking", "hip-hop culture"],
  ["beef", "noun", "a feud or grudge between people, kept alive in public", "slang", "established", "us", 0.88, "the beef started over a feature and never cooled off", "hip-hop culture"],
  ["bop", "noun", "a catchy song that demands movement, built for repeat plays", "slang", "contemporary", "online", 0.82, "that chorus is a bop, I have had it on loop", "online fandom culture"],
  ["brainrot", "noun", "the foggy, meme-saturated state of a mind fed too much short-form content", "slang", "emerging", "online", 0.8, "pure brainrot, he quotes videos in normal conversation"],
  ["clock it", "phrase", "to notice and call out what someone is really doing, with precision", "slang", "contemporary", "online", 0.85, "she clocked it the second he changed his story", "ball culture"],
  ["clutch", "adjective", "delivering under pressure at the exact moment it counts", "slang", "established", "us", 0.88, "clutch free throw, season on the line", "sports slang"],
  ["cosign", "verb", "to publicly endorse someone or something, lending your credibility to theirs", "slang", "contemporary", "us", 0.86, "the veteran cosigned the young producer on stage", "hip-hop culture"],
  ["crunk", "adjective", "wildly energized and rowdy, hype with the volume past safe", "slang", "dated", "us-south", 0.85, "the whole club was crunk by the second song", "hip-hop culture"],
  ["dab", "noun", "a dance move tucking the face into a bent elbow, everywhere for one loud year", "slang", "dated", "online", 0.84, "he hit a dab in the graduation photo", "hip-hop culture"],
  ["dawg", "noun", "a close friend addressed like family, loyalty in one syllable", "slang", "established", "us", 0.88, "dawg, we really made it out of that basement", "Black American English"],
  ["demure", "adjective", "modest and mindful, said ironically about anything but", "slang", "emerging", "online", 0.78, "very demure, very mindful, showing up two hours late"],
  ["dry", "adjective", "boring or unresponsive in conversation, especially over text", "slang", "contemporary", "online", 0.84, "her replies went dry after the third question"],
  ["dub", "noun", "a win, short and satisfying to claim", "slang", "contemporary", "online", 0.85, "took the dub in overtime, no debate", "gaming culture"],
  ["era", "noun", "a phase of life with its own aesthetic and priorities, named like a chapter", "slang", "contemporary", "online", 0.85, "she is in her studio era, no distractions", "online culture"],
  ["fit", "noun", "an outfit, judged as a whole look rather than single pieces", "slang", "contemporary", "us", 0.86, "the fit was clean from the shoes up", "hip-hop culture"],
  ["fly", "adjective", "stylish and cool in dress and manner, put together with ease", "slang", "established", "us", 0.87, "he stayed fly even in a plain white tee", "hip-hop culture"],
  ["innit", "interjection", "isn't it — a tag asking for agreement, tacked onto almost any statement", "slang", "established", "uk", 0.86, "that beat is cold, innit", "Multicultural London English"],
  ["gang", "noun", "your close circle of friends, the people who move with you", "slang", "contemporary", "us", 0.86, "the whole gang showed up to the listening party", "hip-hop culture"],
  ["gaslight", "verb", "to manipulate someone into doubting their own memory or perception", "informal", "contemporary", "online", 0.86, "he gaslit her about texts she could literally reread"],
  ["gatekeep", "verb", "to guard access to a scene, taste, or knowledge and decide who counts as real", "informal", "contemporary", "online", 0.86, "stop gatekeeping the sample pack, share the link"],
  ["girlboss", "noun", "a hustle-culture label for an ambitious woman, now mostly used with irony", "slang", "dated", "online", 0.82, "the girlboss era aged like milk"],
  ["glazing", "verb", "overpraising someone excessively, laying compliments on thick", "slang", "emerging", "online", 0.78, "the comments were glazing him for a basic verse"],
  ["goblin mode", "noun", "embracing slovenly, unfiltered behavior with no interest in being perceived well", "slang", "contemporary", "online", 0.82, "goblin mode all weekend, curtains closed, snacks everywhere"],
  ["goofy", "adjective", "silly in a way that reads unserious or embarrassing, not quite funny", "slang", "contemporary", "us", 0.85, "that excuse was goofy and everybody knew it", "Black American English"],
  ["green flag", "noun", "a sign someone is healthy to be around, the opposite of a warning", "slang", "contemporary", "online", 0.85, "he remembered her order, green flag", "dating culture"],
  ["red flag", "noun", "a warning sign in a person or situation that trouble is coming", "slang", "contemporary", "online", 0.87, "love-bombing in week one is a red flag", "dating culture"],
  ["beige flag", "noun", "a quirk that is neither good nor bad, just oddly specific", "slang", "contemporary", "online", 0.82, "he alphabetizes his spice rack, beige flag", "dating culture"],
  ["hangry", "adjective", "irritable from hunger, patience gone until food arrives", "informal", "established", "general", 0.88, "do not pitch me songs while I am hangry"],
  ["hard", "adjective", "tough, impressive, or uncompromisingly real in presentation", "slang", "contemporary", "us", 0.85, "that drum pattern goes hard with no melody at all", "hip-hop culture"],
  ["hater", "noun", "someone who resents another's success and says so at every chance", "slang", "established", "us", 0.88, "haters in the comments, rent due in their own lives", "hip-hop culture"],
  ["heat", "noun", "a song so strong it feels dangerous, or unwanted attention from authorities", "slang", "contemporary", "us", 0.85, "he dropped straight heat three Fridays in a row", "hip-hop culture"],
  ["hit my line", "phrase", "call or text me, an invitation to reach out directly", "slang", "contemporary", "us", 0.86, "hit my line when the studio opens up", "hip-hop culture"],
  ["hold it down", "phrase", "to stay loyal and handle things for your people while they are gone or struggling", "slang", "established", "us", 0.87, "she held it down for the family through the whole case", "hip-hop culture"],
  ["hood", "noun", "the neighborhood you come from, with all its loyalty and weight attached", "slang", "established", "us", 0.88, "he still reps the hood that raised him", "hip-hop culture"],
  ["hooper", "noun", "a basketball player, especially one whose game speaks before they do", "slang", "contemporary", "us", 0.84, "that kid is a real hooper, not just tall", "basketball culture"],
  ["in the cut", "phrase", "tucked away in a low-key spot, present but not on display", "slang", "established", "us", 0.85, "we were in the cut, watching the whole party", "hip-hop culture"],
  ["it girl", "noun", "a young woman whose style and presence everyone watches and copies", "slang", "contemporary", "online", 0.83, "she became the it girl off one viral freestyle"],
  ["it's giving", "phrase", "it has the vibe or energy of the thing named after it", "slang", "contemporary", "online", 0.85, "the outfit is giving main stage, not open mic", "ball culture"],
  ["janky", "adjective", "shoddy, unreliable, or held together by hope and tape", "informal", "contemporary", "us", 0.86, "the janky mic cut out every third bar"],
  ["keep it real", "phrase", "to stay honest and authentic, no performance for the audience", "slang", "established", "us", 0.88, "keep it real with me, is the mix actually done", "hip-hop culture"],
  ["kick it", "phrase", "to hang out casually with friends, no plan beyond being there", "slang", "established", "us", 0.87, "we kicked it on the porch until the streetlights buzzed", "hip-hop culture"],
  ["kill it", "phrase", "to perform excellently, leaving the audience no doubt", "informal", "established", "general", 0.9, "she killed it at the showcase, first song to last"],
  ["king", "noun", "an affectionate, uplifting address for a man, respect delivered as a title", "slang", "contemporary", "online", 0.84, "fix your crown, king, the verse was fine"],
  ["kiki", "noun", "a gathering of friends for gossip, laughter, and catching up", "slang", "established", "us", 0.85, "we had a kiki after the show and spilled everything", "ball culture"],
  ["larping", "verb", "pretending to be something you are not, role-playing a life in public", "slang", "contemporary", "online", 0.83, "he is larping as a producer with no placements", "roleplay culture"],
  ["lay low", "phrase", "to stay out of sight and avoid attention for a while", "informal", "established", "general", 0.9, "after the drama he laid low for a month"],
  ["left on read", "phrase", "seeing a message and not replying, leaving the sender knowing you saw it", "slang", "contemporary", "online", 0.86, "she left him on read for two days straight"],
  ["let him cook", "phrase", "let someone keep going, they are building toward something good", "slang", "contemporary", "online", 0.84, "do not interrupt the take, let him cook"],
  ["level up", "phrase", "to improve your status, skill, or circumstances noticeably", "slang", "contemporary", "online", 0.86, "she leveled up from open mics to festival stages", "gaming culture"],
  ["lore", "noun", "the backstory and accumulated history around a person, group, or meme", "slang", "contemporary", "online", 0.85, "the lore behind that group chat could fill a season", "online culture"],
  ["loud", "adjective", "flashy and attention-grabbing, or strong-smelling cannabis in older use", "slang", "contemporary", "us", 0.84, "that jacket is loud, you can hear it coming", "hip-hop culture"],
  ["love-bombing", "noun", "flooding someone with affection early on to hook them fast, a manipulation pattern", "informal", "contemporary", "online", 0.84, "the love-bombing stopped the moment she set a boundary"],
  ["lurk", "verb", "to read or watch online without posting, present but silent", "slang", "established", "online", 0.87, "he lurked in the forum for a year before commenting", "online culture"],
  ["manifest", "verb", "to focus intention on a goal as if speaking it helps call it into being", "informal", "contemporary", "online", 0.84, "manifesting a placement before the year ends"],
  ["mansplain", "verb", "to explain something condescendingly to a woman who likely knows it already", "informal", "contemporary", "online", 0.85, "he mansplained mixing to the engineer who mixed his record"],
  ["motion", "noun", "momentum and activity, money and opportunities moving your way", "slang", "contemporary", "us", 0.82, "he has motion now, labels calling every week", "hip-hop culture"],
  ["nepo baby", "noun", "the child of famous or connected parents whose career starts with the door open", "slang", "contemporary", "online", 0.84, "the nepo baby got the audition nobody else could book"],
  ["normie", "noun", "an ordinary person outside a subculture, said by insiders with a shrug", "slang", "contemporary", "online", 0.85, "the normies found the song and it went fully mainstream"],
  ["npc", "noun", "someone who seems to run on a script, predictable as a background character in a game", "slang", "contemporary", "online", 0.84, "he gives npc energy in every conversation", "gaming culture"],
  ["og", "noun", "an original, someone respected for being there from the start and staying real", "slang", "established", "us", 0.88, "ask the og, he was recording before the apps existed", "hip-hop culture"],
  ["on blast", "phrase", "exposed publicly, put on display for everyone to judge", "slang", "contemporary", "us", 0.85, "she put his texts on blast for the whole timeline", "Black American English"],
  ["on god", "phrase", "I swear it, truly — an oath stacked on a statement", "slang", "contemporary", "us", 0.85, "on god, that is the best take we have", "hip-hop culture"],
  ["on lock", "phrase", "secured and under control, guaranteed to happen or hold", "slang", "contemporary", "us", 0.85, "she has the summer on lock, three festivals booked", "hip-hop culture"],
  ["on point", "phrase", "exactly right, sharp in execution or appearance", "slang", "established", "us", 0.87, "her harmonies were on point all night", "Black American English"],
  ["on the come up", "phrase", "rising in status or success, not arrived yet but clearly climbing", "slang", "contemporary", "us", 0.85, "a young producer on the come up, watch him", "hip-hop culture"],
  ["on the low", "phrase", "secretly or quietly, kept from public knowledge", "slang", "established", "us", 0.86, "on the low, he writes every hook himself", "Black American English"],
  ["out of pocket", "phrase", "out of line, saying or doing something beyond what the moment allows", "slang", "contemporary", "us", 0.85, "that comment at the funeral was out of pocket", "Black American English"],
  ["out the mud", "phrase", "built from nothing through struggle, success with dirt still on it", "slang", "contemporary", "us", 0.85, "he got it out the mud, no cosign, no handout", "hip-hop culture"],
  ["outside", "adjective", "out socializing and visible, living life beyond the house and the phone", "slang", "contemporary", "us", 0.83, "she been outside all summer, every function", "Black American English"],
  ["peep", "verb", "to look at or check something out, catch sight of it", "slang", "established", "us", 0.86, "peep the new cover art before it drops", "hip-hop culture"],
  ["petty", "adjective", "small-minded in conflict, keeping score over minor slights", "slang", "contemporary", "online", 0.85, "blocking him over a like was petty"],
  ["phat", "adjective", "excellent and stylish, a compliment with its own spelling", "slang", "dated", "us", 0.84, "that bassline is phat, turn it up", "hip-hop culture"],
  ["pick-me", "noun", "someone who performs being unlike the others to win approval, usually from men", "slang", "contemporary", "online", 0.83, "the pick-me routine fooled nobody in the comments"],
  ["play cousin", "noun", "a close family friend raised like kin, cousin by love rather than blood", "slang", "established", "us", 0.86, "that is my play cousin, we grew up in the same house", "Black American English"],
  ["played", "adjective", "used or fooled by someone, made to look foolish for trusting them", "slang", "contemporary", "us", 0.85, "he got played by the label and signed anyway", "Black American English"],
  ["player", "noun", "someone smooth with romantic partners, or a respected figure in the game", "slang", "established", "us", 0.86, "he was a player in the scene long before the money", "hip-hop culture"],
  ["pop off", "phrase", "to go off in performance or temper, erupting with energy", "slang", "contemporary", "us", 0.85, "the crowd popped off when the beat dropped", "Black American English"],
  ["poppin", "adjective", "lively, exciting, and full of people, said of a place or a scene", "slang", "contemporary", "us", 0.85, "the block party was poppin by noon", "hip-hop culture"],
  ["props", "noun", "respect and credit given where it is earned", "slang", "established", "us", 0.88, "props to the engineer who saved that vocal", "hip-hop culture"],
  ["pull strings", "phrase", "to use connections behind the scenes to make something happen", "informal", "established", "general", 0.9, "she pulled strings to get him the audition"],
  ["pushin p", "phrase", "keeping it real and player in conduct, a slogan that burned bright and brief", "slang", "dated", "online", 0.78, "he was pushin p until the receipts arrived", "hip-hop culture"],
  ["put me on", "phrase", "introduce me to the opportunity, person, or sound I am missing", "slang", "contemporary", "us", 0.86, "put me on to that producer, his drums are different", "hip-hop culture"],
  ["queen", "noun", "a confident, commanding woman, addressed as royalty in admiration", "slang", "contemporary", "online", 0.86, "she walked the runway like a queen, no notes", "ball culture"],
  ["ragebait|rage bait", "noun", "content engineered to make people angry enough to engage with it", "slang", "contemporary", "online", 0.84, "the headline was pure ragebait and it worked"],
  ["ratio", "verb", "to get more critical replies or likes than the original post, a public verdict", "slang", "contemporary", "online", 0.84, "his apology got ratioed within the hour", "online culture"],
  ["rizz up", "verb", "to charm someone with smooth talk, working the rizz on purpose", "slang", "emerging", "online", 0.8, "he tried to rizz up the bartender and fumbled"],
  ["sending me", "phrase", "making me laugh uncontrollably, the joke landing past composure", "slang", "contemporary", "online", 0.84, "that ad-lib is sending me every single time", "Black American English"],
  ["serve", "verb", "to present a look or performance flawlessly, giving the audience everything", "slang", "contemporary", "online", 0.85, "she served face, hair, and vocals in one take", "ball culture"],
  ["sick", "adjective", "impressive or cool, praise borrowed from its opposite", "slang", "established", "us", 0.86, "that guitar solo was sick, run it back"],
  // Wave 15 expansion: regional everyday speech, music
  // scenes, and online/dating vocabulary; origin credited
  // where established, omitted rather than guessed else.
  ["mate", "noun", "a friend, or a friendly way to address almost anyone, warmth built into the word", "informal", "established", "uk", 0.9, "cheers, mate, I owe you one"],
  ["cheers", "interjection", "thanks, or a toast before drinking, one word doing both jobs at the pub", "informal", "established", "uk", 0.9, "cheers for covering my shift"],
  ["knackered", "adjective", "completely exhausted, worn out past the point of pretending otherwise", "slang", "established", "uk", 0.88, "after the double shift I was knackered"],
  ["chuffed", "adjective", "pleased and proud of yourself, quietly delighted with how it went", "slang", "established", "uk", 0.87, "she was chuffed with the final mix"],
  ["gutted", "adjective", "deeply disappointed, hollowed out by bad news you were not braced for", "slang", "established", "uk", 0.88, "gutted when the gig got cancelled"],
  ["dodgy", "adjective", "suspicious, unreliable, or not quite safe, a deal or a character you would not trust", "informal", "established", "uk", 0.89, "that wiring looks dodgy, leave it alone"],
  ["skint", "adjective", "having no money at all, broke until payday saves you", "slang", "established", "uk", 0.86, "can't come out, I'm skint this week"],
  ["banter", "noun", "playful, teasing talk between friends, insults that are really a form of affection", "informal", "established", "uk", 0.88, "the group chat is ninety percent banter"],
  ["telly", "noun", "the television, said casually the way you would name furniture", "informal", "established", "uk", 0.9, "put the telly on, the match is starting"],
  ["loo", "noun", "the toilet or bathroom, the polite-casual word for asking where it is", "informal", "established", "uk", 0.9, "back in a sec, just nipping to the loo"],
  ["quid", "noun", "a pound sterling in casual speech, the unit prices get quoted in", "informal", "established", "uk", 0.9, "it only cost a tenner, twenty quid tops"],
  ["cuppa", "noun", "a cup of tea, and by extension the pause and comfort that come with it", "informal", "established", "uk", 0.88, "sit down, I'll make you a cuppa"],
  ["brekkie", "noun", "breakfast, shortened the affectionate way, especially a cooked one", "informal", "established", "uk", 0.86, "full brekkie before the long drive"],
  ["takeaway", "noun", "food bought cooked to eat elsewhere, or the shop that sells it", "informal", "established", "uk", 0.9, "Friday night takeaway, same order as always"],
  ["trainers", "noun", "athletic shoes worn every day, what American English calls sneakers", "informal", "established", "uk", 0.9, "new trainers, still box-fresh"],
  ["jumper", "noun", "a knitted sweater pulled over the head, a British wardrobe staple", "informal", "established", "uk", 0.89, "grab a jumper, it's cold out there"],
  ["flat", "noun", "an apartment, a home on one level inside a larger building", "informal", "established", "uk", 0.9, "their flat is above a bakery, always smells amazing"],
  ["lift", "noun", "an elevator, the box that carries you between floors", "informal", "established", "uk", 0.9, "the lift is broken, six flights it is"],
  ["crisps", "noun", "thin fried potato slices in a packet, what American English calls chips", "informal", "established", "uk", 0.9, "salt and vinegar crisps, no contest"],
  ["sweets", "noun", "candy in British English, the bag you buy at the corner shop", "informal", "established", "uk", 0.9, "a bag of sweets for the train ride"],
  ["yinz", "noun", "you all, Pittsburgh's own second-person plural, worn as a badge of hometown pride", "informal", "established", "us-east", 0.86, "yinz coming to the cookout or what"],
  ["bodega", "noun", "a small neighborhood grocery, especially in New York, that sells a little of everything", "informal", "established", "us-east", 0.88, "the bodega cat runs that whole store"],
  ["hoagie", "noun", "a long sandwich on a split roll, Philadelphia's name for what others call a sub", "informal", "established", "us-east", 0.88, "an Italian hoagie with everything on it"],
  ["po'boy|po boy", "noun", "a Louisiana sandwich on French bread, fried seafood or roast beef dressed and dripping", "informal", "established", "us-south", 0.88, "a shrimp po'boy, dressed, extra napkins"],
  ["beignet", "noun", "a square of fried dough buried under powdered sugar, New Orleans' sweetest institution", "informal", "established", "us-south", 0.87, "beignets and coffee at midnight, perfect"],
  ["gumbo", "noun", "a dark, slow-cooked Louisiana stew built on roux, okra or file, and whatever the pot holds", "informal", "established", "us-south", 0.88, "grandma's gumbo takes all day and tastes like it"],
  ["sweet tea", "noun", "iced tea sweetened while hot so the sugar dissolves, the house wine of the South", "informal", "established", "us-south", 0.88, "sweet tea on the porch, ice cracking in the glass"],
  ["pop", "noun", "soda, in the parts of the country that named it for the sound the bottle makes", "informal", "established", "us", 0.86, "grab me a pop from the cooler"],
  ["drive-thru", "noun", "a lane where you order and collect food without leaving the car", "informal", "established", "us", 0.89, "drive-thru at 1 a.m. hits different"],
  ["diner", "noun", "a casual, often chrome-trimmed restaurant serving breakfast all day and coffee without end", "informal", "established", "us", 0.9, "the diner on Route 9 never closes"],
  ["greasy spoon", "noun", "a cheap, unpretentious diner where the food is fried, fast, and exactly the point", "informal", "established", "us", 0.87, "best eggs in town are at that greasy spoon"],
  ["hole in the wall", "noun", "a tiny, shabby-looking place that turns out to serve the best food on the street", "informal", "established", "general", 0.88, "it's a hole in the wall, but the tacos are unreal"],
  ["mom-and-pop", "adjective", "of a small business owned and run by a family rather than a chain", "informal", "established", "us", 0.88, "a mom-and-pop hardware store, third generation"],
  ["corner store", "noun", "the small neighborhood shop on the block, part grocery, part community bulletin board", "informal", "established", "us", 0.88, "run to the corner store for milk and batteries"],
  ["takeout", "noun", "food bought cooked to eat at home, or the act of ordering it in", "informal", "established", "us", 0.9, "takeout containers stacked by the sink"],
  ["drill", "noun", "a stark, sliding-bass style of rap that spread from Chicago and London to everywhere", "slang", "contemporary", "us", 0.85, "the drill beat left space for every threat to land", "hip-hop culture"],
  ["grime", "noun", "a fast, raw British electronic and rap sound built in London's pirate-radio era", "slang", "established", "uk", 0.85, "grime at 140 bpm, reload after reload", "UK underground music"],
  ["dubstep", "noun", "bass-heavy electronic dance music built on half-time drums and wobbling low end", "informal", "established", "uk", 0.87, "the dubstep drop shook the whole warehouse"],
  ["drum and bass|dnb", "noun", "fast breakbeat electronic music, chopped drums racing under deep basslines", "informal", "established", "uk", 0.87, "drum and bass all night, no slowing down"],
  ["afrobeats", "noun", "the modern West African pop sound blending highlife, dancehall, and hip-hop into dancefloor records", "informal", "contemporary", "general", 0.85, "afrobeats carried the whole summer playlist", "West African popular music"],
  ["amapiano", "noun", "a South African house style of log-drum basslines and jazzy keys, built for long dances", "informal", "contemporary", "general", 0.84, "the amapiano set ran until sunrise", "South African dance music"],
  ["dancehall", "noun", "Jamaican popular music of digital riddims and deejay chat, built for sound-system dances", "informal", "established", "general", 0.87, "dancehall classics back to back", "Jamaican dancehall culture"],
  ["phonk", "noun", "a hazy, cowbell-heavy rap production style reviving Memphis tape sounds for the internet era", "slang", "contemporary", "online", 0.82, "phonk edits over night-drive footage", "online culture"],
  ["hyperpop", "noun", "a maximal, pitched-up pop style that pushes every sound past natural into candy overload", "slang", "contemporary", "online", 0.82, "hyperpop vocals stacked to the ceiling", "online culture"],
  ["shoegaze", "noun", "a guitar style of layered, washed-out distortion, named for performers staring at their pedals", "informal", "established", "general", 0.86, "shoegaze haze over the whole record"],
  ["emo", "noun", "an emotional offshoot of punk and indie, confessional lyrics over loud-quiet guitars", "informal", "established", "us", 0.87, "emo nights at the venue sell out fast"],
  ["deep cut", "noun", "a lesser-known track from an artist's catalog that devoted fans treasure over the hits", "informal", "contemporary", "general", 0.86, "the setlist was all deep cuts, no singles"],
  ["sleeper hit", "noun", "a work that succeeds slowly by word of mouth after an unremarkable release", "informal", "established", "general", 0.88, "the album was a sleeper hit, gold a year later"],
  ["cult classic", "noun", "a work with a small, devoted following that keeps it alive long after release", "informal", "established", "general", 0.88, "a cult classic, quoted by everyone who knows"],
  ["earworm", "noun", "a song or fragment that loops in your head uninvited, impossible to shake", "informal", "established", "general", 0.88, "that jingle is an earworm, send help"],
  ["jam", "noun", "a favorite song, or an informal session of playing music together", "informal", "established", "us", 0.88, "turn it up, this is my jam"],
  ["anthem", "noun", "a song a crowd adopts as its own, sung back louder than the speakers", "informal", "established", "general", 0.87, "the closer turned into a stadium anthem"],
  ["doomscroll", "verb", "to keep scrolling through bad news long past the point it stops informing you", "slang", "contemporary", "online", 0.85, "I doomscrolled until 3 a.m. again", "online culture"],
  ["copypasta", "noun", "a block of text copied and pasted around the internet until it becomes a shared joke", "slang", "established", "online", 0.85, "the whole thread filled with the same copypasta", "online culture"],
  ["creepypasta", "noun", "horror stories written to be copied around forums, internet folklore with jump scares", "slang", "established", "online", 0.84, "creepypasta kept me up all night in 2012", "online culture"],
  ["fanfic", "noun", "fiction written by fans inside a beloved work's world, for love rather than money", "slang", "established", "online", 0.87, "she wrote fanfic for years before her novel", "online culture"],
  ["headcanon", "noun", "a fan's personal, unofficial belief about a story's world, held like it is true", "slang", "contemporary", "online", 0.84, "my headcanon is they stayed friends after", "online culture"],
  ["retcon", "noun", "a later change to a story's established facts, rewriting continuity after the fact", "informal", "established", "general", 0.87, "the sequel retconned his whole backstory"],
  ["spoiler", "noun", "a revelation that ruins a story's surprises for someone who has not reached them yet", "informal", "established", "general", 0.9, "no spoilers, I am only on episode three"],
  ["binge-watch", "verb", "to watch many episodes of a show in one sitting, season surrendered to in a weekend", "informal", "contemporary", "general", 0.88, "we binge-watched the whole season Sunday"],
  ["situationship", "noun", "a romantic arrangement with no label and no agreement, more than casual, less than committed", "slang", "contemporary", "online", 0.84, "six months in a situationship, still no title", "online culture"],
  ["talking stage", "noun", "the early stretch of texting and getting to know someone before anything is defined", "slang", "emerging", "online", 0.8, "stuck in the talking stage since March", "online culture"],
  ["hard launch", "noun", "publicly announcing a relationship online with no ambiguity, the opposite of a soft launch", "slang", "contemporary", "online", 0.83, "the hard launch photo broke the group chat", "online culture"],
  ["breadcrumbing", "noun", "keeping someone interested with occasional flirty messages and no intention of following through", "slang", "contemporary", "online", 0.82, "he is breadcrumbing her, a text every two weeks", "online dating culture"],
  ["benching", "noun", "keeping a dating prospect on hold as a backup while pursuing other options", "slang", "contemporary", "online", 0.8, "she realized she was being benched and left", "online dating culture"],
  ["orbiting", "noun", "staying in an ex's online orbit, watching their posts without ever speaking to them", "slang", "contemporary", "online", 0.8, "he is orbiting, likes every story, says nothing", "online dating culture"],
  ["love language", "noun", "the way a person most naturally gives and receives affection, words, time, touch, gifts, or acts", "informal", "contemporary", "general", 0.85, "her love language is acts of service, plain and simple"],
  ["trauma dump", "verb", "to unload heavy personal pain on someone unprepared, without checking if they can hold it", "slang", "contemporary", "online", 0.82, "he trauma dumped on the first date", "online culture"],
  ["overshare", "verb", "to reveal more personal detail than the audience or occasion can comfortably hold", "informal", "contemporary", "general", 0.87, "she overshares in every meeting, bless her"],
  ["vent", "verb", "to let out frustration by talking it through, needing a witness more than a solution", "informal", "established", "general", 0.89, "I just need to vent for five minutes"],
  ["hot take", "noun", "a bold, hasty opinion offered for reaction, valued for heat over accuracy", "slang", "contemporary", "online", 0.85, "his hot take got him ratioed by noon", "online culture"],
  ["cold take", "noun", "an opinion so obvious or outdated it lands with no heat at all", "slang", "emerging", "online", 0.78, "calling that album good is a cold take", "online culture"],
  ["dunk", "verb", "to mock someone publicly online by quoting their post for your own audience", "slang", "contemporary", "online", 0.82, "she dunked on the announcement within minutes", "online culture"],
  ["subpost", "verb", "to post about someone without naming them, letting the target recognize themselves", "slang", "contemporary", "online", 0.82, "he subposts his ex every Friday night", "online culture"],
  ["vaguepost", "verb", "to post something cryptic that begs for questions while pretending to want privacy", "slang", "contemporary", "online", 0.82, "vagueposting again, just say what happened", "online culture"],
  ["alt", "noun", "a secondary social account kept for a smaller audience or a different side of yourself", "slang", "contemporary", "online", 0.84, "she posts the real opinions on her alt", "online culture"],
  ["finsta", "noun", "a private, unpolished second Instagram account for close friends only", "slang", "contemporary", "online", 0.82, "the finsta gets the blurry photos", "online culture"],
  ["burner", "noun", "a disposable phone or account used to stay anonymous or keep worlds separate", "slang", "contemporary", "us", 0.85, "he called from a burner, no name attached"],
  ["callout", "noun", "a public post naming and criticizing someone's behavior for the whole timeline to judge", "slang", "contemporary", "online", 0.84, "the callout thread had receipts for days", "online culture"],
  ["spill the tea", "phrase", "to share the gossip, tell everything you know about the situation", "slang", "contemporary", "us", 0.85, "sit down and spill the tea, all of it", "Black American English"],
  // Wave 20 expansion (original glosses; see header).
  ["bummer", "noun", "a disappointing turn of events, said with a shrug rather than real grief", "slang", "established", "us", 0.88, "the show sold out in an hour, what a bummer"],
  ["hassle", "noun", "an annoying inconvenience, trouble out of proportion to the thing itself", "informal", "established", "general", 0.9, "returning it is more hassle than it is worth"],
  ["screw up", "phrase", "to make a mess of something through carelessness, or to ruin one's own chances", "informal", "established", "us", 0.89, "I screwed up the reservation and booked the wrong night"],
  ["hang out", "phrase", "to spend relaxed, unstructured time with people, the plan being no plan", "informal", "established", "general", 0.92, "we just hung out on the porch until dark"],
  ["hangout", "noun", "a casual gathering, or the place where a group habitually spends its time", "informal", "established", "general", 0.9, "the diner became our hangout after every show"],
  ["chill out", "phrase", "to calm down and relax, or a plea for someone else to lower the temperature", "slang", "established", "us", 0.89, "chill out, the results are not even in yet"],
  ["kick back", "phrase", "to relax completely, feet up, obligations temporarily suspended", "slang", "established", "us", 0.88, "Friday night we kick back and watch the game"],
  ["wind down", "phrase", "to gradually relax after activity, or for an event to ease toward its end", "informal", "established", "general", 0.9, "the party wound down around midnight"],
  ["freak out", "phrase", "to panic or lose composure, excitement or fear overwhelming the usual controls", "informal", "established", "us", 0.9, "she freaked out when the lights cut mid-set"],
  ["show up", "phrase", "to arrive, especially when attendance was doubtful, or to outperform someone publicly", "informal", "established", "general", 0.9, "he actually showed up, and on time for once"],
  ["bail", "verb", "to leave abruptly or abandon a plan, often without much warning", "slang", "established", "us", 0.87, "he bailed on the last two rehearsals"],
  ["ditch", "verb", "to abandon someone or skip something you were supposed to attend", "slang", "established", "us", 0.87, "they ditched class and went to the lake"],
  ["flake", "verb", "to cancel plans unreliably, or to be the person who always does", "slang", "contemporary", "us", 0.85, "he flaked again, third Friday in a row"],
  ["block", "verb", "to cut off someone's access to you on a platform, ending contact with one setting", "slang", "contemporary", "online", 0.88, "she blocked him everywhere after the third text", "online culture"],
  ["mute", "verb", "to silence someone's posts or messages without unfollowing, peace without a scene", "slang", "contemporary", "online", 0.87, "I muted the group chat for the weekend", "online culture"],
  ["side hustle", "noun", "a secondary way of making money alongside a main job, often built from a skill or hobby", "slang", "contemporary", "us", 0.87, "her side hustle is selling prints on weekends"],
  ["gig", "noun", "a single job or performance booking, work measured one engagement at a time", "informal", "established", "general", 0.9, "the band picked up a wedding gig in June"],
  ["broke", "adjective", "having little or no money, temporarily or as a whole lifestyle", "slang", "established", "us", 0.89, "I am broke until payday, so it is noodles again"],
  ["splurge", "verb", "to spend freely on a luxury after a stretch of restraint, indulgence as an event", "informal", "established", "general", 0.9, "we splurged on the good seats for once"],
  ["thrifting", "noun", "shopping secondhand stores for bargains and finds, treasure hunting with a budget", "informal", "contemporary", "us", 0.86, "thrifting turned up a perfect denim jacket"],
  ["dupe", "noun", "an affordable imitation of an expensive product that performs nearly as well", "slang", "contemporary", "online", 0.83, "this lipstick is a dupe for the designer one", "online culture"],
  ["haul", "noun", "a showcase of items just bought, usually filmed and itemized for an audience", "slang", "contemporary", "online", 0.83, "her thrift haul video hit a million views", "online culture"],
  ["unboxing", "noun", "opening a new product on camera, packaging treated as part of the entertainment", "informal", "contemporary", "online", 0.86, "the unboxing took longer than the review", "online culture"],
  ["flip", "verb", "to buy something cheap and resell it quickly for profit", "slang", "contemporary", "us", 0.85, "he flips sneakers he finds at estate sales"],
  ["balling", "verb", "living lavishly and spending visibly, success performed at full volume", "slang", "contemporary", "us", 0.83, "new car, new watch, he is balling now", "hip-hop culture"],
  ["streamer", "noun", "someone who broadcasts themselves live online, usually playing games or talking to chat", "informal", "contemporary", "online", 0.88, "the streamer raided a smaller channel after", "online culture"],
  ["clip", "noun", "a short excerpt cut from a longer video or stream, made to travel on its own", "informal", "contemporary", "online", 0.87, "the clip of that play went everywhere", "online culture"],
  ["viral", "adjective", "spreading rapidly online through shares, fame arriving faster than anyone planned", "informal", "contemporary", "online", 0.9, "the rehearsal video went viral overnight", "online culture"],
  ["fyp", "noun", "the 'for you page', a personalized feed of recommended videos", "slang", "contemporary", "online", 0.84, "it landed on my fyp three times today", "online culture"],
  ["for you page", "noun", "the algorithm-curated feed of recommended videos, spelled out instead of abbreviated", "slang", "contemporary", "online", 0.84, "her for you page is all drum covers now", "online culture"],
  ["speedrun", "noun", "completing a game as fast as possible, often with glitches treated as tools", "informal", "contemporary", "online", 0.86, "the speedrun finished the game in nine minutes", "gaming culture"],
  ["respawn", "verb", "to reappear in a game after being eliminated, death as a brief inconvenience", "informal", "established", "online", 0.88, "I respawned right into the same ambush", "gaming culture"],
  ["loot", "noun", "the items, currency, or gear collected in a game, reward made tangible", "informal", "established", "online", 0.88, "we split the loot after the boss fight", "gaming culture"],
  ["nerf", "verb", "to weaken a character, weapon, or ability in an update, usually to complaints", "slang", "contemporary", "online", 0.84, "they nerfed my main in the last patch", "gaming culture"],
  ["buff", "verb", "to strengthen a character, weapon, or ability in an update, the opposite of a nerf", "slang", "contemporary", "online", 0.84, "the update buffed healers across the board", "gaming culture"],
  ["meta", "noun", "the currently dominant strategy or choices in a competitive game, what everyone runs", "slang", "contemporary", "online", 0.83, "that build is the meta this season", "gaming culture"],
  ["smurf", "noun", "an experienced player using a new account to compete against beginners", "slang", "contemporary", "online", 0.82, "that was no beginner, that was a smurf", "gaming culture"],
  ["algo", "noun", "the recommendation algorithm, spoken of like a moody gatekeeper of attention", "slang", "contemporary", "online", 0.82, "the algo buried the post for no reason", "online culture"],
  ["irl", "adverb", "in real life, offline and face to face rather than through a screen", "slang", "established", "online", 0.87, "we finally met irl after two years of calls", "online culture"],
  ["afk", "adverb", "away from keyboard, temporarily absent from the game or chat", "slang", "established", "online", 0.86, "brb, afk for five minutes", "gaming culture"],
  ["future faking", "noun", "promising a shared future to keep someone attached, with no intention of building it", "slang", "contemporary", "online", 0.8, "the future faking stopped once she asked for dates", "online dating culture"],
  ["roster", "noun", "the rotation of people someone is casually dating, kept like a team lineup", "slang", "contemporary", "online", 0.81, "he keeps a roster and commits to nobody", "online dating culture"],
  ["cuffing", "verb", "entering a relationship for the colder months, companionship with a seasonal motive", "slang", "contemporary", "online", 0.82, "everybody is cuffing before the first snow", "online culture"],
  ["delusionship", "noun", "a one-sided attachment mistaken for a relationship, built mostly in one person's head", "slang", "emerging", "online", 0.76, "that is not a situationship, it is a delusionship", "online culture"],
  ["soft block", "noun", "blocking and immediately unblocking someone to force an unfollow without a confrontation", "slang", "contemporary", "online", 0.8, "she soft blocked him off her page quietly", "online culture"],
  ["zombieing", "noun", "an ex reappearing after long silence as if nothing happened, back from the dead", "slang", "contemporary", "online", 0.8, "he is zombieing again, a text out of nowhere", "online dating culture"],
  ["monkey branching", "noun", "lining up a new partner before leaving the current one, never letting go of the last branch", "slang", "contemporary", "online", 0.79, "monkey branching from one relationship to the next", "online dating culture"],
  ["dry texting", "noun", "replying with short, low-effort messages that starve a conversation of momentum", "slang", "contemporary", "online", 0.82, "the dry texting told her everything", "online culture"],
  ["fandom", "noun", "the community of devoted fans around a work or artist, with its own customs and lore", "informal", "established", "online", 0.88, "the fandom organized a charity stream", "online culture"],
  ["bias", "noun", "a fan's favorite member of a group, the one their eyes and money follow", "slang", "contemporary", "online", 0.82, "her bias got the center part this comeback", "K-pop fan culture"],
  ["bias wrecker", "noun", "the group member who keeps threatening to replace your favorite as your bias", "slang", "contemporary", "online", 0.8, "he is my bias wrecker every single era", "K-pop fan culture"],
  ["comeback", "noun", "a group's return with new music after a break, treated as a full promotional season", "informal", "contemporary", "online", 0.84, "the comeback stage broke streaming records", "K-pop fan culture"],
  ["fancam", "noun", "a fan-recorded video focused on one performer, shot from the crowd for other fans", "slang", "contemporary", "online", 0.82, "the fancam has better angles than the broadcast", "K-pop fan culture"],
  ["setlist", "noun", "the ordered list of songs a performer plans to play at a show", "informal", "established", "general", 0.9, "the setlist leaked before doors even opened"],
  ["encore", "noun", "an extra performance demanded by applause after the planned set has ended", "informal", "established", "general", 0.9, "the crowd would not leave without an encore"],
  ["mosh pit", "noun", "the area before a stage where fans dance by colliding, chaos with its own etiquette", "informal", "established", "us", 0.88, "the mosh pit opened up on the first breakdown"],
  ["stage dive", "noun", "leaping from the stage into the crowd, trusting strangers' hands to hold you", "informal", "established", "general", 0.88, "he took a stage dive during the last chorus"],
  ["opener", "noun", "the act that performs first, warming the room for the headliner", "informal", "established", "general", 0.9, "the opener stole half the crowd's heart"],
  ["headliner", "noun", "the main act a show is sold on, the name at the top of the poster", "informal", "established", "general", 0.9, "the headliner played two hours past curfew"],
  ["crate digging", "noun", "hunting through record-store bins for rare vinyl and samples, archaeology for DJs", "slang", "established", "us", 0.85, "crate digging found the break nobody had flipped", "hip-hop culture"],
  ["bloke", "noun", "a man, an ordinary fellow, said without ceremony", "informal", "established", "uk", 0.88, "some bloke at the bar knew every word"],
  ["lad", "noun", "a boy or young man, often one of a group of friends out together", "informal", "established", "uk", 0.88, "the lads are meeting at the pub at seven"],
  ["lass", "noun", "a girl or young woman, said warmly in northern and Scottish speech", "informal", "established", "uk", 0.87, "the lass at the bakery remembered my order"],
  ["proper", "adverb", "very or really, an intensifier placed before an adjective for emphasis", "slang", "contemporary", "uk", 0.85, "it was proper freezing on that platform"],
  ["mint", "adjective", "excellent or in perfect condition, praise with a shine on it", "slang", "contemporary", "uk", 0.84, "that guitar is mint, not a mark on it"],
  ["sound", "adjective", "good, fine, or agreeable, also a way of saying thanks or understood", "slang", "contemporary", "uk", 0.84, "'I will cover your shift.' 'Sound, mate.'"],
  ["buzzing", "adjective", "excited and full of energy, or a place lively with people and noise", "slang", "contemporary", "uk", 0.85, "the whole street was buzzing after the win"],
  ["brassic", "adjective", "completely broke, without money until payday rescues the situation", "slang", "contemporary", "uk", 0.82, "I am brassic until Friday, your round next week"],
  ["dosh", "noun", "money, cash in hand, spoken of plainly and without romance", "slang", "established", "uk", 0.85, "he made a bit of dosh fixing bikes"],
  ["kip", "noun", "sleep or a nap, rest snatched where it can be found", "informal", "established", "uk", 0.86, "I need a kip before the night shift"],
  ["hyphy", "adjective", "wildly energetic and uninhibited, the Bay Area party spirit turned all the way up", "slang", "established", "us-west", 0.82, "the whole function went hyphy by midnight", "Bay Area hip-hop culture"],
  ["slaps", "verb", "said of a song or food that hits exceptionally hard, praise in one syllable", "slang", "contemporary", "us", 0.83, "that new track slaps, run it back"],
  ["grub", "noun", "food, especially hearty and unpretentious, eaten without ceremony", "informal", "established", "general", 0.88, "grab some grub before the drive home"],
  ["munchies", "noun", "a sudden craving for snacks, appetite arriving all at once and loudly", "informal", "established", "us", 0.87, "the munchies hit halfway through the movie"],
  ["cookout", "noun", "an outdoor gathering centered on grilled food, music, and whoever the block brings", "informal", "established", "us", 0.88, "the cookout ran until the streetlights came on"],
  ["block party", "noun", "a neighborhood celebration that closes a street for food, music, and dancing", "informal", "established", "us", 0.88, "the block party had three grills going at once"],
  ["stoop", "noun", "the steps at a building's entrance, a social perch for watching the street", "informal", "established", "us-east", 0.87, "we sat on the stoop until the heat broke"],
  ["chopped cheese", "noun", "a New York bodega sandwich of chopped beef, melted cheese, and toppings on a hero roll", "informal", "contemporary", "us-east", 0.84, "a chopped cheese from the corner spot, extra peppers"],
  ["water ice", "noun", "a Philadelphia frozen treat of flavored ice, smoother than a snow cone, eaten with a spoon", "informal", "established", "us-east", 0.84, "mango water ice on the first hot day"],
  ["snowball", "noun", "a Baltimore treat of shaved ice soaked in flavored syrup, often topped with marshmallow", "informal", "established", "us-east", 0.83, "an egg custard snowball with marshmallow on top"],
];

// ---------------------------------------------------------------------------
// Dataset, lookup, search adapter, validation gate
// ---------------------------------------------------------------------------

export const STARTER_LEXICON: readonly StarterLexiconEntry[] = Object.freeze([
  ...build("writing-craft", CRAFT),
  ...build("expressive", EXPRESSIVE),
  ...build("slang", SLANG),
]);

const BY_FORM = new Map<string, StarterLexiconEntry[]>();
for (const entry of STARTER_LEXICON) {
  for (const form of [entry.headword, ...entry.variants]) {
    const bucket = BY_FORM.get(form);
    if (bucket) bucket.push(entry);
    else BY_FORM.set(form, [entry]);
  }
}

/**
 * Entries for an exact headword or variant (homographs return more
 * than one). Unknown words honestly return [] — this starter layer
 * never guesses a gloss.
 */
export function starterLexiconEntries(word: string): StarterLexiconEntry[] {
  return [...(BY_FORM.get(normalizeWord(word)) ?? [])];
}

export function starterLexiconHas(word: string): boolean {
  return BY_FORM.has(normalizeWord(word));
}

/** Counts per category/register, for coverage notes in the UI. */
export function starterLexiconStats(): {
  entryCount: number;
  senseCount: number;
  byCategory: Record<StarterCategory, number>;
  byRegister: Record<StarterRegister, number>;
  withExample: number;
  withOriginCommunity: number;
  minConfidence: number;
} {
  const byCategory = { "writing-craft": 0, expressive: 0, slang: 0 } as Record<StarterCategory, number>;
  const byRegister = Object.fromEntries(
    STARTER_REGISTERS.map((r) => [r, 0]),
  ) as Record<StarterRegister, number>;
  let senseCount = 0;
  let withExample = 0;
  let withOriginCommunity = 0;
  let minConfidence = 1;
  for (const entry of STARTER_LEXICON) {
    byCategory[entry.category] += 1;
    minConfidence = Math.min(minConfidence, entry.confidence);
    for (const sense of entry.senses) {
      senseCount += 1;
      byRegister[sense.register] += 1;
      if (sense.example) withExample += 1;
      if (sense.originCommunity) withOriginCommunity += 1;
    }
  }
  return {
    entryCount: STARTER_LEXICON.length,
    senseCount,
    byCategory,
    byRegister,
    withExample,
    withOriginCommunity,
    minConfidence,
  };
}

/**
 * Adapt the starter lexicon for buildDictionarySearchIndex
 * (dictionarySearch.ts). Register tags feed the neutral profile
 * boost; region becomes a variety tag except "general", which is
 * the absence of a variety claim and must not boost anything. The
 * full entry rides in `data` so a hit can render gloss, tags,
 * confidence, and provenance without a second lookup.
 *
 * Deliberately absent: pronunciations (CMUdict / slang seed own
 * them; see header) and frequency (never measured, never claimed).
 */
export function starterLexiconDictionaryEntries(): DictionaryEntryInput[] {
  return STARTER_LEXICON.map((entry) => ({
    id: entry.id,
    headword: entry.headword,
    variants: entry.variants,
    registerTags: [...new Set(entry.senses.map((s) => s.register))],
    varietyTags: [
      ...new Set(
        entry.senses.map((s) => s.region).filter((r) => r !== "general"),
      ),
    ],
    data: entry,
  }));
}

const POS_SET = new Set<string>([
  "noun", "verb", "adjective", "adverb", "interjection", "phrase",
]);

function provenanceIssues(
  provenance: StarterProvenance | undefined,
  where: string,
  issues: string[],
): void {
  if (!provenance) {
    issues.push(`${where}: missing provenance`);
    return;
  }
  for (const field of [
    "sourceId", "source", "licenseLane", "method",
    "authored", "reviewDue", "attestation", "note",
  ] as const) {
    if (!provenance[field]?.trim()) {
      issues.push(`${where}: provenance.${field} is empty`);
    }
  }
  if (provenance.licenseLane !== "original") {
    issues.push(`${where}: licenseLane must be "original"`);
  }
  if (provenance.attestation !== "single-source") {
    issues.push(`${where}: attestation must stay "single-source" until corroborated`);
  }
}

/**
 * Schema + provenance gate for the shipped dataset. Returns human-
 * readable issues; [] means shippable. Tests assert [] for
 * STARTER_LEXICON and that mutated copies are caught, so a future
 * edit cannot silently drop provenance, invent a tag, or claim
 * confidence outside [0, 1].
 */
export function validateStarterLexicon(
  entries: readonly StarterLexiconEntry[] = STARTER_LEXICON,
): string[] {
  const issues: string[] = [];
  const ids = new Set<string>();
  const headwordPos = new Set<string>();
  for (const entry of entries) {
    const where = entry.id || entry.headword || "<unnamed>";
    if (!entry.id?.trim()) issues.push(`${where}: missing id`);
    else if (ids.has(entry.id)) issues.push(`${where}: duplicate id`);
    ids.add(entry.id);
    if (!entry.headword || entry.headword !== normalizeWord(entry.headword)) {
      issues.push(`${where}: headword is not normalized`);
    }
    const key = `${entry.headword}:${entry.pos}`;
    if (headwordPos.has(key)) issues.push(`${where}: duplicate headword+pos`);
    headwordPos.add(key);
    if (!POS_SET.has(entry.pos)) issues.push(`${where}: unknown pos "${entry.pos}"`);
    if (!STARTER_CATEGORIES.includes(entry.category)) {
      issues.push(`${where}: unknown category "${entry.category}"`);
    }
    for (const variant of entry.variants) {
      if (!variant || variant !== normalizeWord(variant) || variant === entry.headword) {
        issues.push(`${where}: bad variant "${variant}"`);
      }
    }
    if (!(entry.confidence > 0 && entry.confidence <= 1)) {
      issues.push(`${where}: confidence ${entry.confidence} outside (0, 1]`);
    }
    provenanceIssues(entry.provenance, where, issues);
    if (entry.senses.length === 0) issues.push(`${where}: no senses`);
    entry.senses.forEach((sense, i) => {
      const at = `${where} sense ${i}`;
      if (!sense.gloss || sense.gloss.trim().length < 12) {
        issues.push(`${at}: gloss missing or too short to be a definition`);
      }
      if (sense.gloss.trim().toLowerCase() === entry.headword) {
        issues.push(`${at}: gloss merely repeats the headword`);
      }
      if (!STARTER_REGISTERS.includes(sense.register)) {
        issues.push(`${at}: unknown register "${sense.register}"`);
      }
      if (!STARTER_ERAS.includes(sense.era)) {
        issues.push(`${at}: unknown era "${sense.era}"`);
      }
      if (!STARTER_REGIONS.includes(sense.region)) {
        issues.push(`${at}: unknown region "${sense.region}"`);
      }
      if (!(sense.confidence > 0 && sense.confidence <= 1)) {
        issues.push(`${at}: confidence ${sense.confidence} outside (0, 1]`);
      }
      if (sense.example !== undefined && !sense.example.trim()) {
        issues.push(`${at}: example present but empty`);
      }
      if (sense.originCommunity !== undefined && !sense.originCommunity.trim()) {
        issues.push(`${at}: originCommunity present but empty`);
      }
      provenanceIssues(sense.provenance, at, issues);
    });
    const weakest = Math.min(...entry.senses.map((s) => s.confidence), 1);
    if (entry.senses.length > 0 && entry.confidence !== weakest) {
      issues.push(`${where}: entry confidence must equal weakest sense`);
    }
  }
  return issues;
}
