// Etymology / strata lens (wave 4, lane 6; plan §4.10, detailed
// B-m12-m13 §3.4).
//
// English is layered, not pure. This module tags vocabulary by the
// stratum it entered English through — Old English Germanic core,
// Old Norse everyday borrowings, Norman/Anglo-French prestige layer,
// Latin and Greek learned layers, and world borrowings — so Word Lab
// can color by layer, show register triplets across layers, and
// profile the balance of a section. Layers are described, never
// ranked: no layer is "better", purer, or more correct, and a profile
// is a balance estimate, not a quality score (§4.7/§4.10).
//
// Honesty rules, mirroring starterLexicon.ts:
// - The authored lexicon below is original, hand-written data
//   (single-source, stated confidence). No etymological dictionary
//   was copied, scraped, or consulted for wording; entries record
//   standard origin facts in our own words. It is a starter floor,
//   not an attested etymology dataset — the Webster-1913 / Wiktionary
//   silo lanes in the plan remain the corroborating sources.
// - Immediate donor ≠ root origin, and both are stored (chocolate:
//   donor Spanish, root Nahuatl; question: donor Anglo-French, root
//   Latin). `layer` follows the conventional dictionary-survey
//   counting (Finkenstaedt & Wolff style): a Latin-root word that
//   arrived through French counts as French, while a Greek-root
//   learned word counts as Greek even when Latin/French carried it.
//   Where donor and layer differ, the donor/root fields say so.
// - Words outside the lexicon fall back to suffix heuristics, and
//   every heuristic tag is marked `estimated: true` with modest
//   confidence and the matched suffix named. Suffixes travel across
//   roots (-ness can cap a French root, -tion usually arrived via
//   French), so a heuristic tag is a spelling-based guess, never
//   presented as etymology. Norse and world layers have no reliable
//   productive suffix, so they are lexicon-only rather than guessed
//   from spelling stereotypes.
// - Unknown origin is labeled unknown. Nothing here guesses a gloss
//   or an origin to fill a gap.
// - Starter-lexicon tags (category / register / era / region /
//   origin community from src/wordlab/starterLexicon.ts) ride along
//   on every tag for words the starter lexicon knows, and the
//   profiler cross-tabulates them. They describe current usage, not
//   origin, so they never decide a layer by themselves.
// - Wave-10 expansion (2026-12-29, lane 6): 300 further original
//   entries (WAVE10_EXPANSION below), each carrying an entry-era tag
//   (when the word entered or was coined in English, approximate)
//   and a register tag (where it tends to live now, same vocabulary
//   as the starter lexicon). Pre-expansion rows are untagged rather
//   than bulk-guessed: era/register are absent there, never faked,
//   and the validator requires the pair together when present.
// - Wave-15 expansion (2026-12-29, lane 3): 300 more tagged
//   entries (WAVE15_EXPANSION below), same distribution and rules
//   as wave 10; cumulative tagged total 600 of 1703.
//
// Pure TypeScript, no UI, no storage. The one engine→wordlab edge is
// data-only (the starter lexicon); createStrataTagger() accepts a
// substitute starter dataset so tests and future lanes can invert
// that dependency without touching the tagging logic.

import {
  STARTER_LEXICON,
  STARTER_REGISTERS,
  type StarterCategory,
  type StarterEra,
  type StarterLexiconEntry,
  type StarterPos,
  type StarterRegion,
  type StarterRegister,
} from "../wordlab/starterLexicon";
import { normalizeWord } from "../wordlab/modes";
import { ORIGINAL_PROVENANCE, type Provenance } from "./types";

export const STRATA_VERSION = "strata-1";
export const STRATA_AUTHORED = "2026-12-28";
/** Slang and usage tags move; the authored tables are due a re-read. */
export const STRATA_REVIEW_DUE = "2027-06-28";

export const STRATA_ESTIMATE_NOTE =
  "Estimate, not a score: layers come from a hand-authored starter " +
  "lexicon plus spelling heuristics (marked estimated). Unknown " +
  "words are shown as unknown, never guessed into a layer.";

export type StrataLayer =
  | "germanic"
  | "norse"
  | "french"
  | "latin"
  | "greek"
  | "world"
  | "unknown";

export const STRATA_LAYERS: readonly StrataLayer[] = [
  "germanic",
  "norse",
  "french",
  "latin",
  "greek",
  "world",
  "unknown",
];

export interface StrataLayerInfo {
  id: StrataLayer;
  label: string;
  /** When this layer mainly entered English. */
  era: string;
  /** Original, even-handed description of what the layer tends to carry. */
  description: string;
  exampleWords: readonly string[];
  provenance: Provenance;
}

const LAYER_PROVENANCE: Provenance = {
  ...ORIGINAL_PROVENANCE,
  version: STRATA_VERSION,
  note:
    "Hand-authored starter data (single-source, " +
    `${STRATA_AUTHORED}); standard origin facts in original wording, ` +
    "no etymological dictionary text copied. Review due " +
    `${STRATA_REVIEW_DUE}.`,
};

export const STRATA_LAYER_INFO: readonly StrataLayerInfo[] = [
  {
    id: "germanic",
    label: "Germanic core (Old English)",
    era: "before 1066, and coinages built on it ever since",
    description:
      "The home layer: body, kin, weather, work, and the small " +
      "function words that carry most running text. Tends to feel " +
      "plain and physical, which is a texture, not a virtue.",
    exampleWords: ["heart", "house", "ask", "kingly", "the"],
    provenance: LAYER_PROVENANCE,
  },
  {
    id: "norse",
    label: "Old Norse",
    era: "c. 800–1100, Danelaw contact",
    description:
      "Everyday words borrowed from Scandinavian settlers, close " +
      "enough to Old English that even pronouns crossed over " +
      "(they/them/their). Often blunt, practical vocabulary.",
    exampleWords: ["they", "sky", "egg", "window", "law"],
    provenance: LAYER_PROVENANCE,
  },
  {
    id: "french",
    label: "French (Norman / Anglo-French and later)",
    era: "1066 onward; prestige layer for centuries",
    description:
      "The layer of court, law, government, fashion, and the table " +
      "(cow in the field, beef on the plate). Many French-layer " +
      "words have Latin roots; the donor field records that path.",
    exampleWords: ["question", "royal", "beef", "court", "mercy"],
    provenance: LAYER_PROVENANCE,
  },
  {
    id: "latin",
    label: "Latin (learned)",
    era: "repeated waves, especially 1500s–1700s scholarship",
    description:
      "Words taken more directly from Latin by writers, lawyers, " +
      "and scientists. Tends toward the formal, abstract, and " +
      "official register — one register among several, not a rank.",
    exampleWords: ["interrogate", "regal", "ascend", "domicile"],
    provenance: LAYER_PROVENANCE,
  },
  {
    id: "greek",
    label: "Greek (learned)",
    era: "via Latin/French scholarship; direct coinages since",
    description:
      "The layer of rhetoric, philosophy, medicine, and science " +
      "coinage. Counted by Greek root even when Latin or French " +
      "carried the word into English; donor records the carrier.",
    exampleWords: ["metaphor", "chaos", "cardiac", "phantom"],
    provenance: LAYER_PROVENANCE,
  },
  {
    id: "world",
    label: "World borrowings",
    era: "1500s onward, trade, travel, and migration",
    description:
      "Words English took from Arabic, Hindi/Urdu, Japanese, " +
      "Nahuatl via Spanish, Malay, Indigenous American languages, " +
      "and many others. Donor and root are stored separately " +
      "because they are often different languages.",
    exampleWords: ["chocolate", "coffee", "jungle", "tsunami", "moose"],
    provenance: LAYER_PROVENANCE,
  },
  {
    id: "unknown",
    label: "Unknown / not yet tagged",
    era: "—",
    description:
      "No authored entry and no suffix heuristic matched. Shown " +
      "honestly as unknown rather than guessed into a layer; " +
      "coinages, names, and disputed origins land here.",
    exampleWords: [],
    provenance: LAYER_PROVENANCE,
  },
];

// ---------------------------------------------------------------------------
// Authored strata lexicon
// ---------------------------------------------------------------------------

/**
 * When a word entered or was coined in English (approximate,
 * single-source authored). Boundaries: old-english before 1150,
 * middle-english 1150–1499, early-modern 1500–1699, modern
 * 1700–1949, contemporary 1950 onward. This is entry era, not the
 * starter lexicon's usage era (established/contemporary/…).
 */
export type StrataEntryEra =
  | "old-english"
  | "middle-english"
  | "early-modern"
  | "modern"
  | "contemporary";

export const STRATA_ENTRY_ERAS: readonly StrataEntryEra[] = [
  "old-english", "middle-english", "early-modern", "modern", "contemporary",
];

/** Register vocabulary shared with the starter lexicon. */
export type StrataRegister = StarterRegister;
export const STRATA_REGISTERS: readonly StrataRegister[] = STARTER_REGISTERS;

export interface StrataLexiconEntry {
  word: string;
  layer: Exclude<StrataLayer, "unknown">;
  /** Immediate donor language/variety the word entered English from. */
  donor: string;
  /** Deeper root origin, when it differs from the donor. */
  root?: string;
  /**
   * Entry era + current register tags. Present as a pair on every
   * wave-10/15 expansion entry; absent on pre-expansion rows, which
   * stay honestly untagged rather than bulk-guessed.
   */
  era?: StrataEntryEra;
  register?: StrataRegister;
  /** 0..1 confidence in layer + donor/root. Single-source authored. */
  confidence: number;
  /** Original one-line note; present where the path is interesting. */
  note?: string;
  provenance: Provenance;
}

// Authoring format: [word, layer, donor, root?, note?, confidence?]
// Default confidence 0.9 (well-established origin, single-source
// authored table); lower where the path is disputed or indirect.
type Row = readonly [
  word: string,
  layer: Exclude<StrataLayer, "unknown">,
  donor: string,
  root?: string,
  note?: string,
  confidence?: number,
];

// Wave-10 authoring format: era and register are required positionally,
// before the optional root/note/confidence, so no expansion entry can
// ship untagged. [word, layer, donor, era, register, root?, note?, confidence?]
type TaggedRow = readonly [
  word: string,
  layer: Exclude<StrataLayer, "unknown">,
  donor: string,
  era: StrataEntryEra,
  register: StrataRegister,
  root?: string,
  note?: string,
  confidence?: number,
];

const OE = "Old English";
const ON = "Old Norse";
const AF = "Anglo-French";
const OF = "Old French";
const F = "French";
const L = "Latin";
const GK = "Greek";

const GERMANIC: readonly Row[] = [
  // Function words: these dominate running text, so the profiler
  // needs them tagged rather than unknown.
  ["the", "germanic", OE], ["of", "germanic", OE], ["and", "germanic", OE],
  ["a", "germanic", OE], ["an", "germanic", OE], ["in", "germanic", OE],
  ["to", "germanic", OE], ["is", "germanic", OE], ["you", "germanic", OE],
  ["that", "germanic", OE], ["it", "germanic", OE], ["he", "germanic", OE],
  ["she", "germanic", OE], ["we", "germanic", OE], ["i", "germanic", OE],
  ["was", "germanic", OE], ["were", "germanic", OE], ["for", "germanic", OE],
  ["on", "germanic", OE], ["are", "germanic", OE], ["with", "germanic", OE],
  ["as", "germanic", OE], ["his", "germanic", OE], ["her", "germanic", OE],
  ["be", "germanic", OE], ["at", "germanic", OE], ["one", "germanic", OE],
  ["have", "germanic", OE], ["has", "germanic", OE], ["had", "germanic", OE],
  ["this", "germanic", OE], ["from", "germanic", OE], ["or", "germanic", OE],
  ["by", "germanic", OE], ["but", "germanic", OE], ["not", "germanic", OE],
  ["what", "germanic", OE], ["all", "germanic", OE], ["there", "germanic", OE],
  ["when", "germanic", OE], ["up", "germanic", OE], ["out", "germanic", OE],
  ["if", "germanic", OE], ["will", "germanic", OE], ["would", "germanic", OE],
  ["can", "germanic", OE], ["could", "germanic", OE], ["do", "germanic", OE],
  ["did", "germanic", OE], ["so", "germanic", OE], ["no", "germanic", OE],
  ["my", "germanic", OE], ["me", "germanic", OE], ["him", "germanic", OE],  ["then", "germanic", OE], ["than", "germanic", OE], ["into", "germanic", OE],
  ["over", "germanic", OE], ["under", "germanic", OE], ["after", "germanic", OE],
  ["before", "germanic", OE], ["through", "germanic", OE], ["about", "germanic", OE],
  ["who", "germanic", OE], ["how", "germanic", OE], ["now", "germanic", OE],
  ["more", "germanic", OE], ["most", "germanic", OE], ["other", "germanic", OE],
  ["some", "germanic", OE], ["only", "germanic", OE], ["own", "germanic", OE],
  ["too", "germanic", OE], ["very", "germanic", OE, L,
    "Spelling of a French-layer word (verray) worn down into a function word.", 0.7],
  ["just", "french", OF, L], ["also", "germanic", OE], ["back", "germanic", OE],
  ["well", "germanic", OE], ["way", "germanic", OE], ["even", "germanic", OE],
  ["still", "germanic", OE], ["because", "germanic", OE, undefined,
    "English coinage: by + cause (French-layer) — counted Germanic as a home-made compound.", 0.75],
  // Body, kin, home, nature
  ["heart", "germanic", OE], ["blood", "germanic", OE], ["bone", "germanic", OE],
  ["breath", "germanic", OE], ["death", "germanic", OE], ["life", "germanic", OE],
  ["night", "germanic", OE], ["day", "germanic", OE], ["sun", "germanic", OE],
  ["moon", "germanic", OE], ["star", "germanic", OE], ["water", "germanic", OE],
  ["stone", "germanic", OE], ["wood", "germanic", OE], ["field", "germanic", OE],
  ["home", "germanic", OE], ["house", "germanic", OE], ["town", "germanic", OE],
  ["wife", "germanic", OE], ["child", "germanic", OE], ["friend", "germanic", OE],
  ["foe", "germanic", OE], ["word", "germanic", OE], ["song", "germanic", OE],
  ["earth", "germanic", OE], ["fire", "germanic", OE], ["book", "germanic", OE],
  ["king", "germanic", OE], ["queen", "germanic", OE], ["lord", "germanic", OE],
  ["lady", "germanic", OE], ["cow", "germanic", OE, undefined,
    "The living animal kept its Germanic name; beef (French) is the meat."],
  ["calf", "germanic", OE], ["sheep", "germanic", OE], ["swine", "germanic", OE],
  ["hen", "germanic", OE], ["deer", "germanic", OE], ["hound", "germanic", OE],
  ["wolf", "germanic", OE], ["horse", "germanic", OE], ["fish", "germanic", OE],
  ["bird", "germanic", OE], ["tree", "germanic", OE], ["leaf", "germanic", OE],
  ["grass", "germanic", OE], ["rain", "germanic", OE], ["snow", "germanic", OE],
  ["wind", "germanic", OE], ["storm", "germanic", OE], ["thunder", "germanic", OE],
  ["lightning", "germanic", OE], ["winter", "germanic", OE], ["summer", "germanic", OE],
  ["ash", "germanic", OE], ["ember", "germanic", OE], ["smoke", "germanic", OE],
  ["grave", "germanic", OE], ["hammer", "germanic", OE],
  ["heaven", "germanic", OE], ["hell", "germanic", OE], ["feather", "germanic", OE],
  ["flood", "germanic", OE], ["tide", "germanic", OE], ["shore", "germanic", "Middle Dutch", undefined,
    "A Low German/Dutch coastal borrowing, counted with the Germanic family.", 0.75],
  // Core verbs and qualities
  ["ask", "germanic", OE], ["rise", "germanic", OE], ["begin", "germanic", OE],
  ["help", "germanic", OE], ["sing", "germanic", OE], ["speak", "germanic", OE],
  ["hear", "germanic", OE], ["see", "germanic", OE], ["eat", "germanic", OE],
  ["drink", "germanic", OE], ["sleep", "germanic", OE], ["wake", "germanic", OE],
  ["walk", "germanic", OE], ["run", "germanic", OE], ["stand", "germanic", OE],
  ["sit", "germanic", OE], ["fall", "germanic", OE], ["hold", "germanic", OE],
  ["keep", "germanic", OE], ["let", "germanic", OE], ["make", "germanic", OE],
  ["go", "germanic", OE], ["come", "germanic", OE], ["bring", "germanic", OE],
  ["think", "germanic", OE], ["know", "germanic", OE], ["feel", "germanic", OE],
  ["find", "germanic", OE], ["leave", "germanic", OE], ["mean", "germanic", OE],
  ["set", "germanic", OE], ["meet", "germanic", OE], ["lead", "germanic", OE],
  ["grow", "germanic", OE], ["lose", "germanic", OE], ["win", "germanic", OE],
  ["send", "germanic", OE], ["build", "germanic", OE], ["learn", "germanic", OE],
  ["teach", "germanic", OE], ["read", "germanic", OE], ["write", "germanic", OE],
  ["draw", "germanic", OE], ["break", "germanic", OE], ["choose", "germanic", OE],
  ["drive", "germanic", OE], ["fight", "germanic", OE], ["forget", "germanic", OE],
  ["forgive", "germanic", OE], ["freeze", "germanic", OE], ["hide", "germanic", OE],
  ["lay", "germanic", OE], ["lie", "germanic", OE], ["ride", "germanic", OE],
  ["ring", "germanic", OE], ["shake", "germanic", OE], ["shine", "germanic", OE],
  ["shoot", "germanic", OE], ["show", "germanic", OE], ["shut", "germanic", OE],
  ["sink", "germanic", OE], ["steal", "germanic", OE], ["stick", "germanic", OE],
  ["strike", "germanic", OE], ["swear", "germanic", OE], ["swim", "germanic", OE],
  ["swing", "germanic", OE], ["tear", "germanic", OE], ["throw", "germanic", OE],
  ["understand", "germanic", OE], ["wear", "germanic", OE], ["weave", "germanic", OE],
  ["weep", "germanic", OE], ["wish", "germanic", OE], ["wonder", "germanic", OE],
  ["love", "germanic", OE], ["hate", "germanic", OE], ["fear", "germanic", OE],
  ["wrath", "germanic", OE], ["truth", "germanic", OE], ["freedom", "germanic", OE],
  ["kingly", "germanic", OE], ["hearty", "germanic", OE], ["ghost", "germanic", OE],
  ["end", "germanic", OE], ["fast", "germanic", OE], ["work", "germanic", OE],
  ["deed", "germanic", OE], ["holy", "germanic", OE], ["good", "germanic", OE],
  ["bad", "germanic", OE, undefined, "Origin disputed; probably Old English.", 0.65],
  ["great", "germanic", OE], ["small", "germanic", OE], ["young", "germanic", OE],
  ["old", "germanic", OE], ["new", "germanic", OE], ["long", "germanic", OE],
  ["short", "germanic", OE], ["high", "germanic", OE],   ["strong", "germanic", OE], ["hard", "germanic", OE],
  ["soft", "germanic", OE], ["warm", "germanic", OE], ["cold", "germanic", OE],
  ["cool", "germanic", OE], ["dark", "germanic", OE], ["light", "germanic", OE],
  ["bright", "germanic", OE], ["deep", "germanic", OE], ["wide", "germanic", OE],
  ["wild", "germanic", OE], ["free", "germanic", OE], ["true", "germanic", OE],
  ["right", "germanic", OE], ["whole", "germanic", OE],
  ["full", "germanic", OE], ["empty", "germanic", OE], ["bitter", "germanic", OE],
  ["sweet", "germanic", OE], ["sour", "germanic", OE], ["sharp", "germanic", OE],
  ["rough", "germanic", OE], ["smooth", "germanic", OE], ["thick", "germanic", OE],
  ["thin", "germanic", OE], ["heavy", "germanic", OE],  ["sad", "germanic", OE], ["glad", "germanic", OE], ["sorry", "germanic", OE],
  ["proud", "germanic", OE], ["shame", "germanic", OE], ["pride", "germanic", OE],
  ["sorrow", "germanic", OE], ["hunger", "germanic", OE], ["thirst", "germanic", OE],
  ["ache", "germanic", OE, undefined,
    "Old English word whose spelling was later pulled toward Greek-looking -ache.", 0.85],
  ["wound", "germanic", OE], ["shadow", "germanic", OE], ["whisper", "germanic", OE],
  ["yearn", "germanic", OE], ["weary", "germanic", OE], ["tired", "germanic", OE],
  ["lonely", "germanic", "English coinage", undefined, "Built at home from lone/alone.", 0.85],
  ["longing", "germanic", OE], ["midnight", "germanic", OE], ["mourning", "germanic", OE],
  ["numb", "germanic", OE], ["reckless", "germanic", OE], ["restless", "germanic", OE],
  ["hollow", "germanic", OE], ["brittle", "germanic", OE], ["broken", "germanic", OE],
  ["burden", "germanic", OE], ["chill", "germanic", OE], ["dread", "germanic", OE],
  ["dusk", "germanic", OE], ["grit", "germanic", OE], ["spark", "germanic", OE],
  ["alive", "germanic", OE], ["beat", "germanic", OE], ["bridge", "germanic", OE],
  ["flow", "germanic", OE], ["hook", "germanic", OE], ["plot", "germanic", OE],
  ["draft", "germanic", OE, undefined, "A spelling of draught (drawing/pulling).", 0.8],
  ["backstory", "germanic", "English coinage"], ["cliffhanger", "germanic", "English coinage"],
  ["flashback", "germanic", "English coinage"], ["foreshadowing", "germanic", "English coinage"],
  ["freestyle", "germanic", "English coinage", L, "Home-made compound; style has a Greek/Latin root.", 0.75],
  ["wordplay", "germanic", "English coinage"], ["worldbuilding", "germanic", "English coinage"],
  ["punchline", "germanic", "English coinage"],
];

const NORSE: readonly Row[] = [
  ["they", "norse", ON, undefined, "A pronoun borrowed wholesale — contact was that close."],
  ["their", "norse", ON], ["them", "norse", ON, undefined, "Even pronouns crossed over from Norse."],
  ["happy", "norse", ON, undefined, "hap (Old Norse for luck/chance) + -y.", 0.85],
  ["low", "norse", ON], ["weak", "norse", ON], ["wrong", "norse", ON], ["sky", "norse", ON, undefined,
    "Replaced Old English heofon in the everyday sense; heaven kept the other."],
  ["egg", "norse", ON], ["window", "norse", ON, undefined, "Literally a wind-eye."],
  ["husband", "norse", ON, undefined, "Literally the house-bond/master of the house."],
  ["law", "norse", ON, undefined, "The legal system word itself is a Norse borrowing."],
  ["take", "norse", ON], ["get", "norse", ON], ["die", "norse", ON],
  ["skill", "norse", ON], ["skirt", "norse", ON, undefined,
    "Same root as shirt (Old English); the sk- twin came via Norse."],
  ["shirt", "germanic", OE, undefined, "The Old English twin of Norse skirt."],
  ["skin", "norse", ON], ["skull", "norse", ON], ["ugly", "norse", ON],
  ["anger", "norse", ON], ["cake", "norse", ON], ["knife", "norse", ON],
  ["dirt", "norse", ON], ["bloom", "norse", ON], ["tight", "norse", ON],
  ["link", "norse", ON], ["stack", "norse", ON], ["hit", "norse", ON],
  ["leg", "norse", ON], ["root", "norse", ON], ["wing", "norse", ON],
  ["crawl", "norse", ON], ["ill", "norse", ON], ["loose", "norse", ON],
  ["odd", "norse", ON], ["race", "norse", ON, undefined,
    "The running/contest sense; the people sense is French-layer.", 0.8],
  ["raise", "norse", ON], ["ransack", "norse", ON], ["seat", "norse", ON],
  ["sister", "norse", ON, undefined,
    "Old English sweostor reshaped under Norse systir.", 0.75],
  ["slaughter", "norse", ON], ["steak", "norse", ON], ["thrust", "norse", ON],
  ["want", "norse", ON], ["call", "norse", ON], ["cast", "norse", ON],
  ["drag", "norse", ON], ["dream", "norse", ON, undefined,
    "Old English dream meant joy/music; the sleep sense is Norse-shaped.", 0.75],
  ["fellow", "norse", ON, undefined, "Originally a fee-layer: a partner in property."],
  ["flat", "norse", ON], ["gap", "norse", ON], ["glitter", "norse", ON],
  ["lift", "norse", ON], ["loan", "norse", ON], ["mistake", "norse", ON],
  ["though", "norse", ON], ["thrift", "norse", ON], ["till", "norse", ON],
  ["until", "norse", ON, undefined, "Old Norse und + til.", 0.85],
  ["trust", "norse", ON], ["birth", "norse", ON], ["both", "norse", ON],
  ["bull", "norse", ON], ["bulk", "norse", ON], ["freckle", "norse", ON],
  ["gasp", "norse", ON], ["gift", "norse", ON], ["guest", "norse", ON, undefined,
    "Old English giest and Norse gestr merged; Norse form won.", 0.7],
  ["kid", "norse", ON], ["rotten", "norse", ON], ["same", "norse", ON],
  ["scale", "norse", ON, undefined,
    "The weighing/pan sense; the ladder/series sense is Latin-layer.", 0.75],
  ["sly", "norse", ON], ["snare", "norse", ON], ["scare", "norse", ON],
  ["score", "norse", ON, undefined, "Originally a notch cut to keep count."],
  ["dregs", "norse", ON], ["reindeer", "norse", ON], ["mire", "norse", ON],
  ["seem", "norse", ON, undefined, "Old English and Norse forms converged.", 0.7],
  ["slang", "germanic", "English coinage", undefined,
    "Origin disputed; treated as a home coinage, not attested etymology.", 0.55],
];

const FRENCH: readonly Row[] = [
  ["question", "french", AF, L], ["royal", "french", AF, L],
  ["mount", "french", AF, L], ["commence", "french", OF, L],
  ["aid", "french", OF, L], ["liberty", "french", OF, L],
  ["cordial", "french", OF, L, "Heart-rooted (Latin cor) via French."],
  ["mansion", "french", OF, L], ["finish", "french", OF, L],
  ["sacred", "french", OF, L], ["firm", "french", OF, L],
  ["spirit", "french", OF, L], ["verity", "french", AF, L],
  ["desire", "french", OF, L], ["flame", "french", AF, L], ["terrain", "french", F, L],
  ["justice", "french", OF, L], ["volume", "french", OF, L],
  ["terror", "french", OF, L], ["fury", "french", OF, L],
  ["charity", "french", OF, L], ["labor", "french", OF, L],
  ["labour", "french", OF, L], ["action", "french", OF, L],
  ["beef", "french", AF, L, "The meat on the table; cow stayed Germanic in the field."],
  ["pork", "french", OF, L], ["mutton", "french", OF, L],
  ["veal", "french", AF, L], ["venison", "french", OF, L],
  ["poultry", "french", OF, L], ["dinner", "french", OF, L],
  ["supper", "french", OF, L], ["table", "french", OF, L],
  ["chair", "french", OF, GK], ["coat", "french", OF],
  ["dress", "french", OF, L], ["fashion", "french", OF, L],
  ["beauty", "french", AF, L], ["color", "french", OF, L],
  ["colour", "french", OF, L], ["dance", "french", OF],
  ["art", "french", OF, L], ["paint", "french", OF, L],
  ["story", "french", AF, GK], ["romance", "french", OF, L],
  ["castle", "french", AF, L], ["tower", "french", OF, L],
  ["city", "french", OF, L], ["village", "french", OF, L],
  ["country", "french", OF, L], ["people", "french", AF, L],
  ["person", "french", OF, L], ["government", "french", OF, L],
  ["court", "french", OF, L], ["judge", "french", OF, L],
  ["jury", "french", AF, L], ["prison", "french", OF, L],
  ["crime", "french", OF, L], ["money", "french", OF, L],
  ["price", "french", OF, L], ["market", "french", AF, L],
  ["merchant", "french", OF, L], ["soldier", "french", OF, L],
  ["army", "french", OF, L], ["battle", "french", OF, L],
  ["war", "french", "Norman French", "Germanic",
    "A Germanic root that came back into English wearing French spelling.", 0.85],
  ["peace", "french", AF, L], ["power", "french", AF, L],
  ["force", "french", OF, L], ["danger", "french", OF, L],
  ["safe", "french", OF, L], ["sure", "french", OF, L],
  ["certain", "french", OF, L], ["possible", "french", OF, L],
  ["real", "french", OF, L], ["general", "french", OF, L],
  ["special", "french", OF, L], ["public", "french", OF, L],
  ["common", "french", OF, L], ["proper", "french", OF, L],
  ["chief", "french", OF, L], ["master", "french", OF, L, undefined, 0.8],
  ["servant", "french", OF, L], ["marriage", "french", OF, L],
  ["family", "french", OF, L], ["cousin", "french", OF, L],
  ["aunt", "french", AF, L], ["uncle", "french", AF, L],
  ["nephew", "french", OF, L], ["niece", "french", OF, L],
  ["parent", "french", OF, L], ["flower", "french", OF, L],
  ["fruit", "french", OF, L], ["garden", "french", AF],
  ["forest", "french", OF, L], ["mountain", "french", OF, L],
  ["valley", "french", AF, L], ["river", "french", AF, L],
  ["journey", "french", OF, L], ["travel", "french", OF, L],
  ["voyage", "french", OF, L], ["adventure", "french", OF, L],
  ["chance", "french", OF, L], ["fortune", "french", OF, L],
  ["honor", "french", OF, L], ["honour", "french", OF, L],
  ["glory", "french", OF, L], ["fame", "french", OF, L],
  ["virtue", "french", OF, L], ["vice", "french", OF, L],
  ["mercy", "french", OF, L], ["pity", "french", OF, L],
  ["courage", "french", OF, L], ["comfort", "french", OF, L],
  ["grief", "french", OF, L], ["pain", "french", OF, GK],
  ["pleasure", "french", OF, L], ["joy", "french", OF, L],
  ["delight", "french", OF, L], ["rage", "french", OF, L],
  ["calm", "french", F, GK, "Via Italian calma; Greek root for heat of the day.", 0.7],
  ["ancient", "french", OF, L], ["fierce", "french", OF, L],
  ["fragile", "french", F, L], ["memory", "french", AF, L],
  ["mirror", "french", OF, L], ["patience", "french", OF, L],
  ["pray", "french", OF, L], ["pressure", "french", OF, L],
  ["regret", "french", OF], ["relief", "french", OF, L],
  ["ruin", "french", OF, L], ["silence", "french", OF, L],
  ["tender", "french", OF, L], ["triumph", "french", OF, GK],
  ["velvet", "french", OF, L], ["violent", "french", OF, L],
  ["decay", "french", OF, L], ["defiant", "french", F, L],
  ["tremble", "french", OF, L], ["cage", "french", OF, L],
  ["chain", "french", OF, L], ["crown", "french", AF, L],
  ["throne", "french", OF, GK], ["poison", "french", OF, L],   ["desert", "french", OF, L], ["genre", "french", F, L],
  ["denouement", "french", F], ["couplet", "french", F, L],
  ["delivery", "french", AF, L], ["diction", "french", F, L],
  ["fable", "french", OF, L], ["imagery", "french", OF, L],
  ["incident", "french", OF, L], ["motif", "french", F, L],
  ["pacing", "french", OF, L, "From pace, a French-layer word.", 0.85],
  ["refrain", "french", OF, L], ["resolution", "french", OF, L],
  ["sample", "french", AF, L], ["satire", "french", F, L],
  ["scene", "french", F, GK], ["sonnet", "french", F, L],
  ["structure", "french", OF, L], ["verse", "french", OF, L, undefined, 0.75],
  ["villain", "french", AF, L, "Originally just a farmhand/villager."],
  ["voice", "french", OF, L], ["arc", "french", OF, L],
  ["bar", "french", OF, L], ["cadence", "french", F, L],
  ["consonance", "french", OF, L], ["assonance", "french", F, L],
  ["use", "french", OF, L], ["change", "french", OF, L],
  ["move", "french", OF, L], ["point", "french", OF, L],
  ["place", "french", OF, L], ["part", "french", OF, L],
  ["form", "french", OF, L], ["number", "french", OF, L],
  ["order", "french", OF, L], ["state", "french", OF, L],
  ["level", "french", OF, L], ["letter", "french", OF, L],
  ["line", "french", OF, L, undefined, 0.75],
  ["name", "germanic", OE], ["sound", "french", OF, L],
  ["hour", "french", OF, GK], ["minute", "french", OF, L],
  ["second", "french", OF, L], ["age", "french", OF, L],
  ["face", "french", OF, L], ["body", "germanic", OE],
  ["soul", "germanic", OE], ["mind", "germanic", OE],
  ["savage", "french", OF, L], ["boujee", "french", F, L,
    "Slang respelling of bourgeois; French layer in slang dress.", 0.8],
  ["crush", "french", OF, undefined, "The squeezing verb; the romance sense is later English.", 0.8],
  ["messy", "french", OF, L, "mess (French-layer) + English -y.", 0.8],
  ["pressed", "french", OF, L], ["rent", "french", OF, L],
  ["roll", "french", OF, L], ["squad", "french", F, L],
  ["simp", "french", OF, L, "Clipping of simple, a French-layer word.", 0.7],
  ["valid", "french", F, L], ["receipts", "french", AF, L],
  ["secure", "latin", L], ["sovereign", "french", AF, L],
  ["chant", "french", OF, L], ["affection", "french", OF, L],
  ["assist", "french", OF, L, "Latin-rooted but French-carried; counted French.", 0.85],
  ["obtain", "french", OF, L], ["purchase", "french", OF, L],
  ["support", "french", OF, L], ["occupation", "french", OF, L],
  ["operation", "french", OF, L], ["indignation", "french", OF, L],
  ["devotion", "french", OF, L], ["adoration", "french", OF, L],
];

const LATIN: readonly Row[] = [
  ["interrogate", "latin", L], ["regal", "latin", L],
  ["ascend", "latin", L], ["initiate", "latin", L],
  ["domicile", "latin", L], ["conclude", "latin", L],
  ["narrate", "latin", L], ["veracity", "latin", L],
  ["conflagration", "latin", L], ["territory", "latin", L],
  ["jurisprudence", "latin", L], ["emancipation", "latin", L, undefined,
    "Learned Latin formation; French carried a twin form.", 0.8],
  ["lucid", "latin", L], ["anxious", "latin", L],
  ["delicate", "latin", L], ["desperate", "latin", L],
  ["promise", "latin", L], ["quiet", "latin", L],
  ["alliteration", "latin", L, undefined, "A Latin-style coinage for a sound device.", 0.85],
  ["allusion", "latin", L], ["exposition", "latin", L],
  ["internal", "latin", L], ["narrator", "latin", L],
  ["persona", "latin", L], ["simile", "latin", L],
  ["soliloquy", "latin", L], ["subtext", "latin", "English coinage", L,
    "Home-made compound on Latin parts.", 0.8],
  ["abstract", "latin", L], ["absurd", "latin", L],
  ["accurate", "latin", L], ["adult", "latin", L],
  ["agenda", "latin", L], ["album", "latin", L],
  ["alias", "latin", L], ["allocate", "latin", L],
  ["anticipate", "latin", L], ["appreciate", "latin", L],
  ["appropriate", "latin", L], ["approximate", "latin", L],
  ["area", "latin", L], ["arena", "latin", L],
  ["aspect", "latin", L], ["assert", "latin", L],
  ["associate", "latin", L], ["assume", "latin", L],
  ["bonus", "latin", L], ["campus", "latin", L],
  ["candidate", "latin", L], ["census", "latin", L],
  ["collect", "latin", L], ["colony", "latin", L],
  ["column", "latin", L], ["compete", "latin", L],
  ["complete", "latin", L], ["complex", "latin", L],
  ["concept", "latin", L], ["conduct", "latin", L],
  ["confident", "latin", L], ["conflict", "latin", L],
  ["congress", "latin", L], ["connect", "latin", L],
  ["consist", "latin", L], ["consult", "latin", L],
  ["contact", "latin", L], ["contemporary", "latin", L],
  ["context", "latin", L], ["contract", "latin", L],
  ["contrast", "latin", L], ["contribute", "latin", L],
  ["convert", "latin", L], ["correct", "latin", L],
  ["corrupt", "latin", L], ["create", "latin", L],
  ["data", "latin", L], ["decade", "latin", F, GK, undefined, 0.7],
  ["decorate", "latin", L], ["delete", "latin", L],
  ["demonstrate", "latin", L], ["dense", "latin", L],
  ["deposit", "latin", L], ["describe", "latin", L],
  ["detect", "latin", L], ["dictionary", "latin", L],
  ["direct", "latin", L], ["discuss", "latin", L],
  ["distinct", "latin", L], ["distribute", "latin", L],
  ["divide", "latin", L], ["doctor", "latin", L],
  ["document", "latin", L], ["donate", "latin", L],
  ["edit", "latin", L], ["educate", "latin", L],
  ["efficient", "latin", L], ["elect", "latin", L],
  ["emerge", "latin", L], ["enormous", "latin", L],
  ["equation", "latin", L], ["error", "latin", L],
  ["estimate", "latin", L], ["exact", "latin", L],
  ["exhibit", "latin", L], ["exist", "latin", L],
  ["expand", "latin", L], ["expect", "latin", L],
  ["explore", "latin", L], ["export", "latin", L],
  ["extend", "latin", L], ["extra", "latin", L],
  ["factor", "latin", L], ["federal", "latin", L],
  ["flex", "latin", L, undefined, "The bending verb; slang sense is later English."],
  ["fluent", "latin", L], ["fluid", "latin", L],
  ["focus", "latin", L], ["formula", "latin", L],
  ["fund", "latin", L], ["fundamental", "latin", L],
  ["generate", "latin", L], ["genius", "latin", L],
  ["genuine", "latin", L], ["hesitate", "latin", L],
  ["ignore", "latin", L], ["immune", "latin", L],
  ["impact", "latin", L], ["implement", "latin", L],
  ["import", "latin", L], ["index", "latin", L],
  ["indicate", "latin", L], ["individual", "latin", L],
  ["infect", "latin", L], ["ingredient", "latin", L],
  ["initial", "latin", L], ["insect", "latin", L],
  ["insist", "latin", L], ["intact", "latin", L],
  ["intellectual", "latin", L], ["interrupt", "latin", L],
  ["introduce", "latin", L], ["invent", "latin", L],
  ["invest", "latin", L], ["investigate", "latin", L],
  ["item", "latin", L], ["junior", "latin", L],
  ["legal", "latin", L, undefined, undefined, 0.8], ["liquid", "latin", L],
  ["locate", "latin", L], ["major", "latin", L],
  ["maximum", "latin", L], ["medium", "latin", L],
  ["minimum", "latin", L], ["minor", "latin", L],
  ["missile", "latin", L], ["monitor", "latin", L],
  ["motor", "latin", L], ["nuclear", "latin", L],
  ["object", "latin", OF, L, undefined, 0.8],
  ["obvious", "latin", L], ["occur", "latin", L],
  ["operate", "latin", L], ["opponent", "latin", L],
  ["option", "latin", L], ["origin", "latin", OF, L, undefined, 0.8],
  ["per", "latin", L], ["persuade", "latin", L],
  ["popular", "latin", L], ["population", "latin", L],
  ["predict", "latin", L], ["premise", "latin", L],
  ["premium", "latin", L], ["previous", "latin", L],
  ["prior", "latin", L], ["private", "latin", L],
  ["produce", "latin", L], ["product", "latin", L],
  ["professor", "latin", L], ["progress", "latin", L],
  ["project", "latin", L], ["promote", "latin", L],
  ["prospect", "latin", L], ["protect", "latin", L],
  ["provide", "latin", L], ["radio", "latin", "English coinage", L,
    "Modern coinage on Latin radius (ray).", 0.85],
  ["react", "latin", L], ["recipe", "latin", L],
  ["refer", "latin", L], ["reflect", "latin", L],
  ["reject", "latin", L], ["relevant", "latin", L],
  ["require", "latin", OF, L, undefined, 0.8],
  ["resident", "latin", L], ["resist", "latin", L],
  ["respond", "latin", L], ["retain", "latin", L],
  ["reveal", "latin", OF, L, undefined, 0.8],
  ["rival", "latin", OF, L, undefined, 0.8],
  ["sector", "latin", L], ["segment", "latin", L],
  ["select", "latin", L], ["senior", "latin", L],
  ["separate", "latin", L], ["series", "latin", L],
  ["similar", "latin", F, L, undefined, 0.8],
  ["sponsor", "latin", L], ["status", "latin", L],
  ["student", "latin", OF, L, undefined, 0.8],
  ["subject", "latin", OF, L, undefined, 0.8],
  ["submit", "latin", L], ["succeed", "latin", OF, L, undefined, 0.8],
  ["sufficient", "latin", L], ["suggest", "latin", L],
  ["suicide", "latin", "English coinage", L, "Modern coinage on Latin parts.", 0.85],
  ["super", "latin", L], ["survive", "latin", OF, L, undefined, 0.8],
  ["suspect", "latin", OF, L, undefined, 0.8],
  ["sus", "latin", "English coinage", L, "Slang clipping of suspect.", 0.8],
  ["legit", "latin", "English coinage", L, "Clipping of legitimate.", 0.85],
  ["vibe", "latin", "English coinage", L, "Clipping of vibration.", 0.85],
  ["toxic", "greek", L, GK, "Greek toxikon (bow-poison) carried by Latin."],
  ["temperature", "latin", OF, L, undefined, 0.8],
  ["tumor", "latin", L], ["ultimate", "latin", L],
  ["unit", "latin", "English coinage", L, "Coined on the pattern of digit.", 0.85],
  ["urban", "latin", L], ["vacation", "latin", OF, L, undefined, 0.8],
  ["versus", "latin", L], ["via", "latin", L],
  ["video", "latin", L], ["virus", "latin", L],
  ["visible", "latin", OF, L, undefined, 0.8],
  ["vitamin", "latin", "English coinage", L, "Modern coinage: vita + amine.", 0.85],
  ["vulnerable", "latin", L],
];

const GREEK: readonly Row[] = [
  ["allegory", "greek", OF, GK], ["anaphora", "greek", L, GK],
  ["antagonist", "greek", L, GK], ["catharsis", "greek", GK],
  ["chaos", "greek", L, GK], ["character", "greek", OF, GK],
  ["chorus", "greek", L, GK], ["climax", "greek", L, GK],
  ["dialogue", "greek", OF, GK], ["echo", "greek", L, GK],
  ["elegy", "greek", OF, GK], ["ellipsis", "greek", L, GK],
  ["epigraph", "greek", GK], ["epilogue", "greek", OF, GK],
  ["hyperbole", "greek", L, GK], ["irony", "greek", L, GK],
  ["lyric", "greek", OF, GK], ["metaphor", "greek", OF, GK],
  ["meter", "greek", OF, GK], ["metre", "greek", OF, GK],
  ["monologue", "greek", F, GK], ["ode", "greek", OF, GK],
  ["onomatopoeia", "greek", L, GK], ["paradox", "greek", L, GK],
  ["phantom", "greek", OF, GK], ["protagonist", "greek", GK],
  ["rhythm", "greek", OF, GK], ["sarcasm", "greek", L, GK],
  ["syntax", "greek", OF, GK], ["theme", "greek", OF, GK],
  ["tone", "greek", OF, GK], ["tragedy", "greek", OF, GK],
  ["trope", "greek", L, GK], ["cardiac", "greek", L, GK],
  ["panic", "greek", F, GK, "Named for Pan, whose shout scattered armies."],
  ["scar", "greek", OF, GK], ["melancholy", "greek", OF, GK],
  ["music", "greek", OF, GK], ["history", "greek", L, GK],
  ["philosophy", "greek", OF, GK], ["democracy", "greek", F, GK],
  ["idea", "greek", L, GK], ["hero", "greek", L, GK],
  ["crisis", "greek", L, GK], ["cycle", "greek", L, GK],
  ["drama", "greek", L, GK], ["ethics", "greek", L, GK],
  ["horizon", "greek", OF, GK], ["energy", "greek", F, GK],
  ["economy", "greek", F, GK], ["atom", "greek", L, GK],
  ["biology", "greek", "English coinage", GK, "Modern coinage on Greek parts."],
  ["geology", "greek", "English coinage", GK],
  ["geography", "greek", L, GK], ["grammar", "greek", OF, GK],
  ["logic", "greek", OF, GK], ["myth", "greek", L, GK],
  ["planet", "greek", OF, GK], ["poetry", "greek", OF, GK],
  ["problem", "greek", OF, GK], ["program", "greek", F, GK],
  ["scheme", "greek", L, GK], ["school", "greek", OE, GK,
    "Greek root that arrived early enough to wear Old English dress.", 0.85],
  ["stomach", "greek", OF, GK], ["symbol", "greek", L, GK],
  ["symbolism", "greek", F, GK], ["system", "greek", L, GK],
  ["theater", "greek", OF, GK], ["theatre", "greek", OF, GK],
  ["theory", "greek", L, GK], ["topic", "greek", L, GK],
  ["type", "greek", OF, GK], ["zone", "greek", L, GK],
  ["angel", "greek", OE, GK, "Greek messenger, borrowed into Old English."],
  ["church", "greek", OE, GK, "From Greek for the Lord's house, via Old English.", 0.85],
  ["devil", "greek", OE, GK], ["bishop", "greek", OE, GK],
  ["priest", "greek", OE, GK], ["monarch", "greek", L, GK],
  ["tome", "greek", F, GK], ["melody", "greek", OF, GK],
  ["poem", "greek", OF, GK], ["poet", "greek", OF, GK],
  ["machine", "greek", F, GK], ["method", "greek", F, GK],
  ["technique", "greek", F, GK], ["technology", "greek", "English coinage", GK],
  ["psychology", "greek", "English coinage", GK],
  ["phone", "greek", "English coinage", GK, "Clipping of telephone, Greek parts."],
  ["photo", "greek", "English coinage", GK, "Clipping of photograph, Greek parts."],
  ["automatic", "greek", "English coinage", GK],
  ["climate", "greek", OF, GK], ["comedy", "greek", L, GK],
  ["demon", "greek", OF, GK], ["diamond", "greek", OF, GK],
  ["giant", "greek", OF, GK], ["jealous", "greek", OF, GK],
  ["lion", "greek", OF, GK], ["metal", "greek", OF, GK],
  ["ocean", "greek", OF, GK], ["organ", "greek", OF, GK],
  ["pause", "greek", OF, GK], ["period", "greek", OF, GK],
  ["periodt", "greek", "English coinage", GK,
    "Slang respelling of period; Greek root, home-grown emphasis.", 0.8],
  ["phase", "greek", F, GK], ["phenomenon", "greek", L, GK],
  ["phrase", "greek", L, GK], ["physical", "greek", OF, GK],
  ["plastic", "greek", OF, GK], ["police", "greek", F, GK],
  ["policy", "greek", OF, GK], ["political", "greek", OF, GK],
  ["rhyme", "greek", OF, GK, "Path disputed (Greek rhythmos vs Frankish); counted Greek.", 0.6],
  ["scope", "greek", "Italian", GK], ["strategy", "greek", F, GK],
  ["surgery", "greek", OF, GK], ["symptom", "greek", OF, GK],
  ["tactic", "greek", GK], ["talent", "greek", OF, GK],
  ["therapy", "greek", GK], ["marathon", "greek", GK, undefined,
    "A Greek place name turned common noun.", 0.85],
  ["rizz", "greek", "English coinage", GK,
    "Slang clipping of charisma; Greek root under new slang.", 0.75],
  ["diss", "latin", "English coinage", L,
    "Clipping of disrespect; Latin parts, hip-hop coinage.", 0.8],
];

const WORLD: readonly Row[] = [
  ["chocolate", "world", "Spanish", "Nahuatl", "Donor Spanish, root Nahuatl — stored separately."],
  ["tomato", "world", "Spanish", "Nahuatl"], ["potato", "world", "Spanish", "Taíno"],
  ["tobacco", "world", "Spanish", "Taíno"], ["coffee", "world", "Dutch", "Arabic"],
  ["algebra", "world", "Medieval Latin", "Arabic"],
  ["alcohol", "world", "Medieval Latin", "Arabic"],
  ["sugar", "world", OF, "Sanskrit", "Via Arabic and Persian from Sanskrit.", 0.85],
  ["lemon", "world", OF, "Persian", "Via Arabic from Persian.", 0.85],
  ["orange", "world", OF, "Sanskrit", "Via Arabic and Persian; the n- moved by rebracketing.", 0.85],
  ["jungle", "world", "Hindi"], ["shampoo", "world", "Hindi"],
  ["tsunami", "world", "Japanese"], ["emoji", "world", "Japanese"],
  ["karaoke", "world", "Japanese"], ["sushi", "world", "Japanese"],
  ["haiku", "world", "Japanese"], ["karate", "world", "Japanese"],
  ["judo", "world", "Japanese"], ["sumo", "world", "Japanese"],
  ["manga", "world", "Japanese"], ["kimono", "world", "Japanese"],
  ["sake", "world", "Japanese"], ["tycoon", "world", "Japanese"],
  ["tofu", "world", "Japanese", "Chinese"], ["tea", "world", "Dutch", "Chinese",
    "The Dutch sea-route form; chai is the land-route twin."],
  ["chai", "world", "Hindi", "Chinese", "Via Persian; same root as tea, different road.", 0.85],
  ["ketchup", "world", "Malay", "Chinese", "Path debated; Malay carrier, Chinese root.", 0.7],
  ["bamboo", "world", "Dutch", "Malay"], ["rattan", "world", "Malay"],
  ["sarong", "world", "Malay"], ["orangutan", "world", "Malay"],
  ["amber", "world", OF, "Arabic"], ["cipher", "world", OF, "Arabic"],
  ["cypher", "world", OF, "Arabic"], ["hazard", "world", OF, "Arabic"],
  ["magazine", "world", F, "Arabic"], ["sofa", "world", F, "Arabic"],
  ["jar", "world", F, "Arabic"], ["cotton", "world", OF, "Arabic"],
  ["mattress", "world", OF, "Arabic"], ["syrup", "world", OF, "Arabic"],
  ["zenith", "world", "Medieval Latin", "Arabic"],
  ["zero", "world", "Italian", "Arabic"], ["safari", "world", "Swahili", "Arabic"],
  ["okra", "world", "Igbo"], ["gumbo", "world", "Kimbundu"],
  ["yam", "world", "Portuguese", "West African languages", undefined, 0.8],
  ["zombie", "world", "Kongo"], ["voodoo", "world", "Fon"],
  ["banjo", "world", "African languages", undefined, "Exact source debated.", 0.65],
  ["taco", "world", "Spanish"], ["burrito", "world", "Spanish"],
  ["patio", "world", "Spanish", L], ["plaza", "world", "Spanish", L],
  ["canyon", "world", "Spanish"], ["ranch", "world", "Spanish"],
  ["rodeo", "world", "Spanish"], ["tornado", "world", "Spanish"],
  ["mosquito", "world", "Spanish", L], ["alligator", "world", "Spanish", L],
  ["banana", "world", "Portuguese", "Wolof", undefined, 0.8],
  ["mango", "world", "Portuguese", "Malayalam"],
  ["curry", "world", "Portuguese", "Tamil", undefined, 0.8],
  ["pajamas", "world", "Urdu", "Persian"], ["bungalow", "world", "Hindi"],
  ["guru", "world", "Hindi", "Sanskrit"], ["karma", "world", "Sanskrit"],
  ["yoga", "world", "Sanskrit"], ["nirvana", "world", "Sanskrit"],
  ["avatar", "world", "Sanskrit"], ["vodka", "world", "Russian"],
  ["tundra", "world", "Russian", "Sami"], ["steppe", "world", "Russian"],
  ["mammoth", "world", "Russian"], ["robot", "world", "Czech", undefined,
    "Coined for a 1920 play; from a word for forced labor.", 0.9],
  ["pistol", "world", "Czech", undefined, "Path via German/French debated.", 0.7],
  ["polka", "world", "Czech"], ["sauna", "world", "Finnish"],
  ["ski", "world", "Norwegian", ON, "A modern Scandinavian borrowing, cousin to the Norse layer.", 0.9],
  ["fjord", "world", "Norwegian"], ["ombudsman", "world", "Swedish"],
  ["smorgasbord", "world", "Swedish"], ["wok", "world", "Cantonese"],
  ["kowtow", "world", "Chinese"], ["ginseng", "world", "Chinese"],
  ["soy", "world", "Dutch", "Japanese", "Via Japanese from Chinese.", 0.8],
  ["tattoo", "world", "Tahitian"], ["taboo", "world", "Tongan"],
  ["ukulele", "world", "Hawaiian"], ["aloha", "world", "Hawaiian"],
  ["wiki", "world", "Hawaiian"], ["kangaroo", "world", "Guugu Yimithirr"],
  ["koala", "world", "Dharug"], ["boomerang", "world", "Dharug"],
  ["moccasin", "world", "Algonquian languages"], ["squash", "world", "Narragansett"],
  ["moose", "world", "Algonquian languages"], ["raccoon", "world", "Powhatan"],
  ["opossum", "world", "Powhatan"], ["chipmunk", "world", "Ojibwe"],
  ["skunk", "world", "Abenaki"], ["tomahawk", "world", "Powhatan"],
  ["wigwam", "world", "Ojibwe"], ["powwow", "world", "Narragansett"],
  ["bayou", "world", F, "Choctaw"], ["pecan", "world", F, "Algonquian languages"],
  ["hickory", "world", "Algonquian languages"], ["persimmon", "world", "Powhatan"],
  ["stanza", "world", "Italian", L], ["coda", "world", "Italian", L],
  ["piano", "world", "Italian", L], ["opera", "world", "Italian", L],
  ["tempo", "world", "Italian", L], ["solo", "world", "Italian", L],
  ["casino", "world", "Italian"], ["balcony", "world", "Italian"],
  ["umbrella", "world", "Italian", L], ["volcano", "world", "Italian", L],
  ["guitar", "world", "Spanish", GK, "Via Arabic from Greek kithara.", 0.75],
  ["dope", "world", "Dutch", undefined, "The thick sauce sense; slang senses are later English.", 0.8],
  ["hustle", "world", "Dutch", undefined, "Probably Dutch husselen (to shake/toss).", 0.7],
  ["landscape", "world", "Dutch"], ["luck", "world", "Middle Dutch", undefined,
    "A Dutch borrowing that displaced the home word for fortune.", 0.85],
  ["snack", "world", "Middle Dutch", undefined, "Probably a snap/bite word from Dutch.", 0.7],
  ["plug", "world", "Middle Dutch", undefined, "Probably Dutch plugge; slang senses later.", 0.65],
  ["salsa", "world", "Spanish", L], ["tango", "world", "Spanish", undefined,
    "Deeper root debated, possibly African.", 0.65],
];

// Wave-10 expansion (2026-12-29, lane 6): 300 original entries,
// each with entry-era + register tags. Same honesty rules as the
// starter tables above: standard origin facts in original wording,
// donor and root stored separately, lower confidence where the
// path is disputed. Distribution: germanic 60, norse 30, french 60,
// latin 60, greek 45, world 45.
const WAVE10_EXPANSION: readonly TaggedRow[] = [
  // Germanic core additions (60)
  ["brother", "germanic", OE, "old-english", "neutral"],
  ["daughter", "germanic", OE, "old-english", "neutral"],
  ["father", "germanic", OE, "old-english", "neutral"],
  ["mother", "germanic", OE, "old-english", "neutral"],
  ["son", "germanic", OE, "old-english", "neutral"],
  ["hand", "germanic", OE, "old-english", "neutral"],
  ["head", "germanic", OE, "old-english", "neutral"],
  ["eye", "germanic", OE, "old-english", "neutral"],
  ["mouth", "germanic", OE, "old-english", "neutral"],
  ["tooth", "germanic", OE, "old-english", "neutral"],
  ["knee", "germanic", OE, "old-english", "neutral"],
  ["foot", "germanic", OE, "old-english", "neutral"],
  ["brain", "germanic", OE, "old-english", "neutral"],
  ["hearth", "germanic", OE, "old-english", "literary"],
  ["roof", "germanic", OE, "old-english", "neutral"],
  ["door", "germanic", OE, "old-english", "neutral"],
  ["bread", "germanic", OE, "old-english", "neutral"],
  ["honey", "germanic", OE, "old-english", "neutral"],
  ["milk", "germanic", OE, "old-english", "neutral"],
  ["cloud", "germanic", OE, "old-english", "neutral"],
  ["frost", "germanic", OE, "old-english", "neutral"],
  ["sea", "germanic", OE, "old-english", "neutral"],
  ["wave", "germanic", OE, "old-english", "neutral"],
  ["meadow", "germanic", OE, "old-english", "neutral"],
  ["oak", "germanic", OE, "old-english", "neutral"],
  ["bear", "germanic", OE, "old-english", "neutral", undefined, "Carry/endure verb; the animal name is the same home root."],
  ["bind", "germanic", OE, "old-english", "neutral"],
  ["bite", "germanic", OE, "old-english", "neutral"],
  ["burn", "germanic", OE, "old-english", "neutral"],
  ["climb", "germanic", OE, "old-english", "neutral"],
  ["dwell", "germanic", OE, "old-english", "literary"],
  ["flee", "germanic", OE, "old-english", "neutral"],
  ["gather", "germanic", OE, "old-english", "neutral"],
  ["heal", "germanic", OE, "old-english", "neutral"],
  ["hunt", "germanic", OE, "old-english", "neutral"],
  ["leap", "germanic", OE, "old-english", "neutral"],
  ["doom", "germanic", OE, "old-english", "literary", undefined, "Once a judgment or law; the fate sense darkened later."],
  ["lore", "germanic", OE, "old-english", "literary"],
  ["wisdom", "germanic", OE, "old-english", "neutral"],
  ["oath", "germanic", OE, "old-english", "formal"],
  ["nickname", "germanic", "English coinage", "middle-english", "neutral", undefined, "An eke-name (added name) rebracketed by hearers.", 0.85],
  ["twilight", "germanic", "English coinage", "middle-english", "literary", undefined, "Twi- (half) plus light: the half-light hours.", 0.85],
  ["moonlight", "germanic", "English coinage", "middle-english", "literary"],
  ["sunrise", "germanic", "English coinage", "middle-english", "neutral"],
  ["sunset", "germanic", "English coinage", "middle-english", "neutral"],
  ["landlord", "germanic", "English coinage", "middle-english", "neutral", undefined, "Land plus lord; the rental sense grew in Middle English.", 0.8],
  ["wildfire", "germanic", "English coinage", "middle-english", "neutral"],
  ["bedtime", "germanic", "English coinage", "middle-english", "neutral"],
  ["notebook", "germanic", "English coinage", "early-modern", "neutral"],
  ["thunderstorm", "germanic", "English coinage", "early-modern", "neutral"],
  ["brainstorm", "germanic", "English coinage", "modern", "neutral", undefined, "First a sudden mental disturbance; the idea-session sense is newer.", 0.85],
  ["deadline", "germanic", "English coinage", "modern", "neutral", undefined, "A line not to be crossed, turned time limit.", 0.85],
  ["homework", "germanic", "English coinage", "modern", "neutral"],
  ["songwriter", "germanic", "English coinage", "modern", "neutral"],
  ["soundtrack", "germanic", "English coinage", "modern", "neutral", undefined, "Home-made compound; track arrived via French.", 0.75],
  ["screenshot", "germanic", "English coinage", "contemporary", "technical"],
  ["website", "germanic", "English coinage", "contemporary", "technical"],
  ["download", "germanic", "English coinage", "contemporary", "technical"],
  ["ghosting", "germanic", "English coinage", "contemporary", "slang", undefined, "Slang verb built on ghost: vanishing from a conversation.", 0.8],
  ["adulting", "germanic", "English coinage", "contemporary", "slang", L, "Slang coinage on adult, a Latin-layer root.", 0.75],
  // Old Norse additions (30)
  ["outlaw", "norse", ON, "old-english", "neutral", undefined, "Borrowed early enough to wear Old English dress."],
  ["bag", "norse", ON, "middle-english", "neutral", undefined, "Probably Old Norse baggi; path not fully settled.", 0.75],
  ["bait", "norse", ON, "middle-english", "neutral", undefined, undefined, 0.85],
  ["bank", "norse", ON, "middle-english", "neutral", undefined, "The ridge/shore sense; the money house is a separate Italian borrowing.", 0.85],
  ["bark", "norse", ON, "middle-english", "neutral", undefined, "Tree covering; the dog sound is a different home word.", 0.85],
  ["booth", "norse", ON, "middle-english", "neutral"],
  ["bylaw", "norse", ON, "middle-english", "neutral", undefined, undefined, 0.85],
  ["crook", "norse", ON, "middle-english", "neutral"],
  ["dale", "norse", ON, "middle-english", "literary", undefined, "Old Norse dalr and Old English dael converged here.", 0.7],
  ["gear", "norse", ON, "middle-english", "neutral", undefined, undefined, 0.85],
  ["girth", "norse", ON, "middle-english", "neutral"],
  ["gust", "norse", ON, "middle-english", "neutral"],
  ["hug", "norse", ON, "middle-english", "neutral", undefined, "Probably from a Norse word for comforting.", 0.75],
  ["keel", "norse", ON, "middle-english", "technical"],
  ["litmus", "norse", ON, "middle-english", "technical", undefined, "Once a dye stuff; now the acid test and its metaphor.", 0.85],
  ["loft", "norse", ON, "middle-english", "neutral"],
  ["meek", "norse", ON, "middle-english", "neutral"],
  ["muck", "norse", ON, "middle-english", "informal", undefined, undefined, 0.85],
  ["nay", "norse", ON, "middle-english", "literary"],
  ["raft", "norse", ON, "middle-english", "neutral"],
  ["sale", "norse", ON, "middle-english", "neutral"],
  ["scrape", "norse", ON, "middle-english", "neutral", undefined, undefined, 0.85],
  ["sleuth", "norse", ON, "middle-english", "neutral", undefined, "A track or trail first; the detective sense is much later.", 0.8],
  ["snub", "norse", ON, "middle-english", "neutral", undefined, undefined, 0.85],
  ["thrall", "norse", ON, "middle-english", "literary"],
  ["thwart", "norse", ON, "middle-english", "neutral"],
  ["saga", "norse", ON, "modern", "literary", undefined, "A modern literary borrowing, centuries after the Danelaw."],
  ["viking", "norse", ON, "modern", "neutral", undefined, "Revived in the modern era rather than surviving in speech.", 0.85],
  ["berserk", "norse", ON, "modern", "informal", undefined, "Modern revival of a Norse warrior word.", 0.85],
  ["troll", "norse", ON, "early-modern", "neutral", undefined, "Folklore borrowing in the modern era; online sense is newer still.", 0.85],
  // French-layer additions (60)
  ["ability", "french", OF, "middle-english", "neutral", L],
  ["advice", "french", OF, "middle-english", "neutral", L],
  ["affair", "french", OF, "middle-english", "neutral"],
  ["ambition", "french", OF, "middle-english", "formal", L],
  ["appeal", "french", OF, "middle-english", "formal", L],
  ["arrive", "french", OF, "middle-english", "neutral", L],
  ["balance", "french", OF, "middle-english", "neutral", L],
  ["blame", "french", OF, "middle-english", "neutral", GK],
  ["brave", "french", F, "middle-english", "neutral", "Italian", "French carried an Italian/Spanish word of debated deeper root.", 0.7],
  ["brief", "french", OF, "middle-english", "neutral", L],
  ["button", "french", OF, "middle-english", "neutral", "Germanic", "A Germanic root in French dress, like war."],
  ["captain", "french", OF, "middle-english", "neutral", L],
  ["cause", "french", OF, "middle-english", "neutral", L],
  ["century", "french", F, "early-modern", "neutral", L, undefined, 0.8],
  ["challenge", "french", OF, "middle-english", "neutral", L],
  ["chamber", "french", OF, "middle-english", "literary", GK, "Latin camera, Greek root, French carrier."],
  ["choice", "french", OF, "middle-english", "neutral"],
  ["coin", "french", OF, "middle-english", "neutral", L],
  ["company", "french", OF, "middle-english", "neutral", L],
  ["conquer", "french", OF, "middle-english", "neutral", L],
  ["conscience", "french", OF, "middle-english", "formal", L],
  ["consent", "french", OF, "middle-english", "formal", L],
  ["cruel", "french", OF, "middle-english", "neutral", L],
  ["custom", "french", OF, "middle-english", "neutral", L],
  ["damage", "french", OF, "middle-english", "neutral", L],
  ["debate", "french", OF, "middle-english", "formal", L],
  ["debt", "french", OF, "middle-english", "neutral", L],
  ["declare", "french", OF, "middle-english", "formal", L],
  ["defend", "french", OF, "middle-english", "neutral", L],
  ["demand", "french", OF, "middle-english", "neutral", L],
  ["deny", "french", OF, "middle-english", "neutral", L],
  ["depart", "french", OF, "middle-english", "formal", L],
  ["disease", "french", OF, "middle-english", "neutral", undefined, "Built in French as dis- plus ease: lack of ease.", 0.8],
  ["doubt", "french", OF, "middle-english", "neutral", L],
  ["duty", "french", AF, "middle-english", "formal", L],
  ["ease", "french", OF, "middle-english", "neutral", undefined, "Deeper root of the French word is unsettled.", 0.75],
  ["effort", "french", OF, "middle-english", "neutral", L],
  ["enemy", "french", OF, "middle-english", "neutral", L],
  ["engage", "french", OF, "middle-english", "neutral", "Germanic", "French verb built on a Germanic pledge word.", 0.8],
  ["enjoy", "french", OF, "middle-english", "neutral", L],
  ["ballet", "french", F, "early-modern", "neutral", "Italian"],
  ["bureau", "french", F, "early-modern", "formal", L],
  ["champagne", "french", F, "early-modern", "neutral", undefined, "A French region name turned common noun.", 0.85],
  ["facade", "french", F, "early-modern", "neutral", "Italian"],
  ["liaison", "french", F, "early-modern", "formal", L],
  ["omelet", "french", F, "early-modern", "neutral", L, undefined, 0.75],
  ["rendezvous", "french", F, "early-modern", "neutral"],
  ["suite", "french", F, "early-modern", "neutral", L],
  ["cliche", "french", F, "modern", "literary", undefined, "A printing-plate word turned worn-out phrase.", 0.8],
  ["debut", "french", F, "modern", "neutral"],
  ["elite", "french", F, "modern", "formal", L],
  ["encore", "french", F, "modern", "neutral", L],
  ["entrepreneur", "french", F, "modern", "formal"],
  ["garage", "french", F, "modern", "neutral", "Germanic", "French shelter word on a Germanic root.", 0.8],
  ["menu", "french", F, "modern", "neutral", L],
  ["naive", "french", F, "early-modern", "literary", L],
  ["restaurant", "french", F, "modern", "neutral", L],
  ["souvenir", "french", F, "modern", "neutral", L],
  ["surveillance", "french", F, "modern", "formal", L],
  ["vignette", "french", F, "modern", "literary", L, "A little vine ornament, then a little scene.", 0.85],
  // Latin learned additions (60)
  ["alien", "latin", OF, "middle-english", "neutral", L, undefined, 0.8],
  ["animal", "latin", OF, "middle-english", "neutral", L, undefined, 0.8],
  ["annual", "latin", OF, "middle-english", "formal", L, undefined, 0.8],
  ["appetite", "latin", OF, "middle-english", "neutral", L, undefined, 0.8],
  ["concrete", "latin", OF, "middle-english", "neutral", L, undefined, 0.8],
  ["abrupt", "latin", L, "early-modern", "formal"],
  ["absorb", "latin", OF, "middle-english", "neutral", L, undefined, 0.8],
  ["acid", "latin", L, "early-modern", "technical"],
  ["acute", "latin", L, "middle-english", "formal"],
  ["adjacent", "latin", L, "middle-english", "formal"],
  ["avid", "latin", F, "modern", "formal", L, undefined, 0.8],
  ["axis", "latin", L, "early-modern", "technical"],
  ["candid", "latin", F, "early-modern", "formal", L, undefined, 0.8],
  ["clarity", "latin", OF, "middle-english", "formal", L, undefined, 0.8],
  ["collapse", "latin", "Medieval Latin", "modern", "neutral"],
  ["collide", "latin", L, "early-modern", "neutral"],
  ["compile", "latin", OF, "middle-english", "formal", L, undefined, 0.8],
  ["component", "latin", L, "early-modern", "technical"],
  ["comprehensive", "latin", L, "early-modern", "formal"],
  ["concise", "latin", L, "early-modern", "formal"],
  ["conscious", "latin", L, "early-modern", "neutral"],
  ["deduce", "latin", L, "middle-english", "formal"],
  ["deliberate", "latin", L, "middle-english", "formal"],
  ["diary", "latin", L, "early-modern", "neutral"],
  ["dismiss", "latin", L, "early-modern", "formal"],
  ["diverse", "latin", OF, "middle-english", "formal", L, undefined, 0.8],
  ["domestic", "latin", F, "early-modern", "neutral", L, undefined, 0.8],
  ["dormant", "latin", OF, "middle-english", "formal", L, undefined, 0.8],
  ["durable", "latin", OF, "middle-english", "neutral", L, undefined, 0.8],
  ["elaborate", "latin", L, "early-modern", "formal"],
  ["elevate", "latin", L, "middle-english", "formal"],
  ["era", "latin", L, "early-modern", "neutral"],
  ["essential", "latin", "Medieval Latin", "middle-english", "formal"],
  ["explicit", "latin", F, "early-modern", "formal", L, undefined, 0.8],
  ["explode", "latin", L, "early-modern", "neutral"],
  ["fact", "latin", L, "early-modern", "neutral"],
  ["flexible", "latin", OF, "middle-english", "neutral", L, undefined, 0.8],
  ["formal", "latin", OF, "middle-english", "formal", L, undefined, 0.8],
  ["fragment", "latin", OF, "middle-english", "neutral", L, undefined, 0.8],
  ["include", "latin", L, "middle-english", "neutral"],
  ["latent", "latin", L, "early-modern", "formal"],
  ["neglect", "latin", L, "early-modern", "formal"],
  ["pulse", "latin", OF, "middle-english", "neutral", L, undefined, 0.8],
  ["ratio", "latin", L, "early-modern", "technical"],
  ["solar", "latin", L, "middle-english", "technical"],
  ["species", "latin", OF, "middle-english", "technical", L, undefined, 0.8],
  ["aquarium", "latin", "English coinage", "modern", "technical", L, "Modern coinage on Latin aqua (water).", 0.85],
  ["cereal", "latin", L, "modern", "neutral"],
  ["circa", "latin", L, "modern", "formal"],
  ["computer", "latin", "English coinage", "modern", "technical", L, "Built on Latin computare (to reckon); the machine sense is modern.", 0.85],
  ["consensus", "latin", L, "modern", "formal"],
  ["cooperate", "latin", "Medieval Latin", "early-modern", "formal"],
  ["corporate", "latin", "Medieval Latin", "early-modern", "formal"],
  ["curriculum", "latin", L, "early-modern", "formal"],
  ["format", "latin", "English coinage", "modern", "technical", L, undefined, 0.8],
  ["international", "latin", "English coinage", "modern", "formal", L, "Coined for cross-border law; now everyday.", 0.85],
  ["priority", "latin", OF, "middle-english", "formal", "Medieval Latin", undefined, 0.8],
  ["radical", "latin", "Medieval Latin", "middle-english", "neutral"],
  ["reality", "latin", "Medieval Latin", "early-modern", "neutral"],
  ["internet", "latin", "English coinage", "contemporary", "technical", "Germanic", "Inter- (Latin) plus net (Germanic): a mixed modern coinage.", 0.75],
  // Greek learned additions (45)
  ["air", "greek", OF, "middle-english", "neutral", GK],
  ["bible", "greek", OF, "middle-english", "neutral", GK, "A book word: Greek biblia, the books.", 0.85],
  ["comet", "greek", OF, "middle-english", "neutral", GK, "The long-haired star, in Greek dress.", 0.85],
  ["crystal", "greek", OF, "middle-english", "neutral", GK],
  ["elephant", "greek", OF, "middle-english", "neutral", GK],
  ["galaxy", "greek", OF, "middle-english", "neutral", GK, "Greek for milky; the Milky Way named the rest.", 0.85],
  ["labyrinth", "greek", OF, "middle-english", "literary", GK],
  ["magnet", "greek", OF, "middle-english", "technical", GK, undefined, 0.8],
  ["rhinoceros", "greek", L, "middle-english", "neutral", GK, "Greek nose-horn, carried by Latin.", 0.85],
  ["sphere", "greek", OF, "middle-english", "neutral", GK],
  ["zeal", "greek", OF, "middle-english", "literary", GK],
  ["archive", "greek", F, "early-modern", "formal", GK, undefined, 0.85],
  ["astronomy", "greek", OF, "middle-english", "technical", GK, undefined, 0.8],
  ["atmosphere", "greek", "English coinage", "early-modern", "technical", GK, "Modern coinage on Greek vapor plus sphere.", 0.85],
  ["athlete", "greek", L, "early-modern", "neutral", GK],
  ["emphasis", "greek", L, "early-modern", "formal", GK],
  ["epidemic", "greek", F, "early-modern", "technical", GK, undefined, 0.85],
  ["episode", "greek", GK, "early-modern", "neutral"],
  ["icon", "greek", L, "early-modern", "neutral", GK],
  ["idiom", "greek", F, "early-modern", "formal", GK, undefined, 0.85],
  ["lexicon", "greek", GK, "early-modern", "formal"],
  ["microscope", "greek", "English coinage", "early-modern", "technical", GK, undefined, 0.85],
  ["mythology", "greek", F, "early-modern", "neutral", GK, undefined, 0.85],
  ["nostalgia", "greek", "English coinage", "early-modern", "literary", GK, "Coined by a physician for homesickness as illness.", 0.85],
  ["orchestra", "greek", L, "early-modern", "neutral", GK],
  ["parasite", "greek", F, "early-modern", "neutral", GK, "Greek table-companion before the biology sense.", 0.85],
  ["psyche", "greek", GK, "early-modern", "literary"],
  ["skeleton", "greek", GK, "early-modern", "neutral"],
  ["sympathy", "greek", L, "early-modern", "neutral", GK],
  ["telescope", "greek", "English coinage", "early-modern", "technical", GK, "Coined on Greek far-seeing parts.", 0.85],
  ["thesis", "greek", GK, "early-modern", "formal"],
  ["trauma", "greek", GK, "early-modern", "technical"],
  ["acoustic", "greek", "English coinage", "early-modern", "technical", GK, undefined, 0.85],
  ["analysis", "greek", "Medieval Latin", "early-modern", "formal", GK, undefined, 0.85],
  ["antibiotic", "greek", "English coinage", "modern", "technical", GK, "Coined on Greek anti- plus life parts.", 0.85],
  ["bacterium", "greek", "Medieval Latin", "modern", "technical", GK, "A little-staff word coined in scientific Latin.", 0.85],
  ["cinema", "greek", "English coinage", "modern", "neutral", GK, "Clipping of cinematograph, Greek movement-writing.", 0.85],
  ["criteria", "greek", L, "early-modern", "formal", GK, undefined, 0.85],
  ["dinosaur", "greek", "English coinage", "modern", "technical", GK, "Coined on Greek terrible-lizard parts.", 0.85],
  ["ecosystem", "greek", "English coinage", "modern", "technical", GK, undefined, 0.85],
  ["electric", "greek", "English coinage", "early-modern", "technical", GK, "Built on the Greek amber word after static experiments.", 0.85],
  ["helicopter", "greek", F, "modern", "technical", GK, "Coined on Greek spiral-wing parts.", 0.85],
  ["hygiene", "greek", F, "early-modern", "technical", GK, undefined, 0.85],
  ["oxygen", "greek", "English coinage", "modern", "technical", GK, "Coined as acid-maker, a theory that did not survive.", 0.85],
  ["physics", "greek", L, "early-modern", "technical", GK, undefined, 0.8],
  // World borrowing additions (45)
  ["admiral", "world", OF, "middle-english", "formal", "Arabic"],
  ["alchemy", "world", OF, "middle-english", "literary", "Arabic", "Arabic carrier; deeper Greek root debated.", 0.75],
  ["bog", "world", "Irish", "early-modern", "neutral", undefined, undefined, 0.85],
  ["caravan", "world", F, "early-modern", "neutral", "Persian"],
  ["clan", "world", "Scottish Gaelic", "middle-english", "neutral", undefined, undefined, 0.85],
  ["elixir", "world", "Medieval Latin", "middle-english", "literary", "Arabic", "Arabic carrier; deeper Greek root debated.", 0.75],
  ["barbecue", "world", "Spanish", "early-modern", "neutral", "Taino"],
  ["embargo", "world", "Spanish", "early-modern", "formal"],
  ["hurricane", "world", "Spanish", "early-modern", "neutral", "Taino"],
  ["jaguar", "world", "Portuguese", "early-modern", "neutral", "Guarani"],
  ["mosque", "world", F, "modern", "neutral", "Arabic"],
  ["tsar", "world", "Russian", "early-modern", "formal", L, "Russian title from the Latin Caesar line.", 0.85],
  ["typhoon", "world", "Portuguese", "early-modern", "neutral", "Chinese", "Path debated; Chinese great-wind is the likely root.", 0.7],
  ["algorithm", "world", "Medieval Latin", "early-modern", "technical", "Arabic", "From a mathematician name carried through Latin.", 0.85],
  ["avocado", "world", "Spanish", "early-modern", "neutral", "Nahuatl"],
  ["bagel", "world", "Yiddish", "modern", "neutral"],
  ["banshee", "world", "Irish", "modern", "literary"],
  ["boycott", "world", "Irish", "modern", "neutral", undefined, "From a land agent surname turned verb by protest.", 0.85],
  ["chutzpah", "world", "Yiddish", "modern", "informal", "Hebrew"],
  ["cosmonaut", "world", "Russian", "contemporary", "technical", GK, "Russian coinage on Greek universe-sailor parts.", 0.85],
  ["fiesta", "world", "Spanish", "modern", "neutral", L],
  ["glitch", "world", "Yiddish", "contemporary", "informal", undefined, "Probably Yiddish for a slip or slide.", 0.75],
  ["graffiti", "world", "Italian", "modern", "neutral"],
  ["guacamole", "world", "Spanish", "modern", "neutral", "Nahuatl"],
  ["gulag", "world", "Russian", "contemporary", "formal", undefined, "An acronym turned common noun.", 0.85],
  ["kayak", "world", "Inuit languages", "modern", "neutral"],
  ["mantra", "world", "Sanskrit", "modern", "neutral"],
  ["ninja", "world", "Japanese", "contemporary", "neutral"],
  ["slogan", "world", "Scottish Gaelic", "early-modern", "neutral", undefined, "A battle cry before it was advertising copy.", 0.85],
  ["whiskey", "world", "Irish", "modern", "neutral", undefined, "Water of life, shortened in Irish.", 0.85],
  ["angst", "world", "German", "modern", "literary"],
  ["doppelganger", "world", "German", "modern", "literary"],
  ["zeitgeist", "world", "German", "modern", "literary"],
  ["kindergarten", "world", "German", "modern", "neutral", undefined, "A children garden, transplanted whole.", 0.85],
  ["cookie", "world", "Dutch", "modern", "neutral"],
  ["anime", "world", "Japanese", "contemporary", "neutral"],
  ["chipotle", "world", "Spanish", "modern", "neutral", "Nahuatl"],
  ["djembe", "world", "Bambara", "contemporary", "neutral"],
  ["kimchi", "world", "Korean", "modern", "neutral"],
  ["latte", "world", "Italian", "contemporary", "neutral"],
  ["mojo", "world", "African American English", "modern", "slang", undefined, "Deeper African source debated.", 0.65],
  ["pho", "world", "Vietnamese", "modern", "neutral"],
  ["pizza", "world", "Italian", "modern", "neutral"],
  ["ramen", "world", "Japanese", "contemporary", "informal"],
  ["sudoku", "world", "Japanese", "contemporary", "neutral"],
];

// Wave-15 expansion (2026-12-29, lane 3): 300 further original
// entries, each with entry-era + register tags, same distribution
// and honesty rules as wave 10 (germanic 60, norse 30, french 60,
// latin 60, greek 45, world 45). Donor and root stored separately;
// lower confidence where the path is disputed or mixed.
const WAVE15_EXPANSION: readonly TaggedRow[] = [
  // Germanic core additions (60)
  ["arm", "germanic", OE, "old-english", "neutral"],
  ["neck", "germanic", OE, "old-english", "neutral"],
  ["finger", "germanic", OE, "old-english", "neutral"],
  ["thumb", "germanic", OE, "old-english", "neutral"],
  ["hair", "germanic", OE, "old-english", "neutral"],
  ["beard", "germanic", OE, "old-english", "neutral"],
  ["tongue", "germanic", OE, "old-english", "neutral", undefined, "Body part and language in one home word."],
  ["throat", "germanic", OE, "old-english", "neutral"],
  ["shoulder", "germanic", OE, "old-english", "neutral"],
  ["lung", "germanic", OE, "old-english", "neutral"],
  ["elbow", "germanic", OE, "old-english", "neutral"],
  ["heel", "germanic", OE, "old-english", "neutral"],
  ["hill", "germanic", OE, "old-english", "neutral"],
  ["stream", "germanic", OE, "old-english", "neutral"],
  ["morning", "germanic", OE, "old-english", "neutral"],
  ["evening", "germanic", OE, "old-english", "neutral"],
  ["noon", "germanic", OE, "old-english", "neutral", undefined, "Once the ninth hour, mid-afternoon; noon drifted earlier."],
  ["week", "germanic", OE, "old-english", "neutral"],
  ["apple", "germanic", OE, "old-english", "neutral"],
  ["seed", "germanic", OE, "old-english", "neutral"],
  ["dog", "germanic", OE, "old-english", "neutral", undefined, "Old English docga; where that word came from is obscure.", 0.8],
  ["mouse", "germanic", OE, "old-english", "neutral"],
  ["snake", "germanic", OE, "old-english", "neutral"],
  ["wall", "germanic", OE, "old-english", "neutral"],
  ["floor", "germanic", OE, "old-english", "neutral"],
  ["bed", "germanic", OE, "old-english", "neutral"],
  ["shoe", "germanic", OE, "old-english", "neutral"],
  ["gold", "germanic", OE, "old-english", "neutral"],
  ["silver", "germanic", OE, "old-english", "neutral"],
  ["many", "germanic", OE, "old-english", "neutral"],
  ["each", "germanic", OE, "old-english", "neutral"],
  ["every", "germanic", OE, "old-english", "neutral"],
  ["always", "germanic", OE, "old-english", "neutral"],
  ["never", "germanic", OE, "old-english", "neutral"],
  ["together", "germanic", OE, "old-english", "neutral"],
  ["yesterday", "germanic", OE, "old-english", "neutral"],
  ["tomorrow", "germanic", OE, "old-english", "neutral"],
  ["tonight", "germanic", OE, "old-english", "neutral"],
  ["rainbow", "germanic", OE, "old-english", "neutral"],
  ["welcome", "germanic", OE, "old-english", "neutral"],
  ["nightmare", "germanic", OE, "old-english", "neutral", undefined, "Night plus a mare, a demon that sat on sleepers.", 0.85],
  ["dawn", "germanic", OE, "middle-english", "neutral", undefined, "Old English dagian reshaped in Middle English.", 0.8],
  ["farewell", "germanic", "English coinage", "middle-english", "literary", undefined, "Fare well: a parting wish turned noun.", 0.85],
  ["headache", "germanic", "English coinage", "middle-english", "neutral", undefined, undefined, 0.85],
  ["waterfall", "germanic", "English coinage", "middle-english", "neutral", undefined, undefined, 0.85],
  ["sunshine", "germanic", "English coinage", "middle-english", "neutral", undefined, undefined, 0.85],
  ["moonshine", "germanic", "English coinage", "early-modern", "informal", undefined, "Moonlight first; the illicit liquor sense is later.", 0.85],
  ["daydream", "germanic", "English coinage", "early-modern", "neutral", undefined, undefined, 0.85],
  ["heartache", "germanic", "English coinage", "early-modern", "literary", undefined, undefined, 0.85],
  ["homesick", "germanic", "English coinage", "early-modern", "neutral", undefined, undefined, 0.85],
  ["trustworthy", "germanic", "English coinage", "early-modern", "formal", undefined, "Trust is Norse-layer; the compound was built at home.", 0.8],
  ["snowflake", "germanic", "English coinage", "modern", "neutral", undefined, undefined, 0.85],
  ["keyboard", "germanic", "English coinage", "modern", "technical", undefined, "Key plus board, for typewriters first.", 0.85],
  ["laptop", "germanic", "English coinage", "contemporary", "technical", undefined, undefined, 0.85],
  ["smartphone", "germanic", "English coinage", "contemporary", "technical", GK, "Smart is home-grown; phone is Greek parts.", 0.75],
  ["livestream", "germanic", "English coinage", "contemporary", "technical", undefined, undefined, 0.85],
  ["playlist", "germanic", "English coinage", "contemporary", "neutral", undefined, "Play plus list; list arrived via French.", 0.8],
  ["doomscrolling", "germanic", "English coinage", "contemporary", "informal", undefined, "Doom plus scrolling; scroll arrived via French.", 0.75],
  ["gatekeeping", "germanic", "English coinage", "contemporary", "informal", undefined, undefined, 0.85],
  ["bedrotting", "germanic", "English coinage", "contemporary", "slang", undefined, "Slang coinage: staying in bed for hours.", 0.8],
  // Old Norse additions (30)
  ["awe", "norse", ON, "middle-english", "literary", undefined, undefined, 0.85],
  ["awkward", "norse", ON, "middle-english", "neutral", undefined, "Turned the wrong way, plus -ward.", 0.85],
  ["blunder", "norse", ON, "middle-english", "neutral", undefined, undefined, 0.85],
  ["brink", "norse", ON, "middle-english", "neutral", undefined, "Scandinavian shore/edge word; exact path debated.", 0.8],
  ["clip", "norse", ON, "middle-english", "neutral", undefined, "The cutting verb; the fastener sense is later.", 0.85],
  ["club", "norse", ON, "middle-english", "neutral", undefined, "A lump or cudgel before the society sense.", 0.85],
  ["dangle", "norse", "Scandinavian", "middle-english", "neutral", undefined, undefined, 0.8],
  ["daze", "norse", ON, "middle-english", "neutral", undefined, undefined, 0.85],
  ["droop", "norse", ON, "middle-english", "neutral", undefined, undefined, 0.85],
  ["flake", "norse", ON, "middle-english", "neutral", undefined, undefined, 0.85],
  ["flit", "norse", ON, "middle-english", "neutral", undefined, undefined, 0.85],
  ["fog", "norse", "Danish", "early-modern", "neutral", undefined, "A later Scandinavian borrowing, not Danelaw-era.", 0.8],
  ["fro", "norse", ON, "middle-english", "literary", undefined, "Survives mainly in to and fro.", 0.85],
  ["geyser", "norse", "Icelandic", "modern", "technical", undefined, "A named Icelandic hot spring turned common noun.", 0.85],
  ["gloat", "norse", ON, "early-modern", "neutral", undefined, undefined, 0.85],
  ["grovel", "norse", ON, "early-modern", "neutral", undefined, "From a phrase meaning face-down on the ground.", 0.85],
  ["hap", "norse", ON, "middle-english", "literary", undefined, "Luck or chance; root of happen and perhaps.", 0.85],
  ["heft", "norse", ON, "early-modern", "informal", undefined, undefined, 0.85],
  ["holm", "norse", ON, "middle-english", "literary", undefined, "A small island, kept in place names.", 0.85],
  ["irk", "norse", ON, "middle-english", "neutral", undefined, undefined, 0.85],
  ["kindle", "norse", ON, "middle-english", "neutral", undefined, undefined, 0.85],
  ["kirk", "norse", ON, "middle-english", "neutral", undefined, "The Scots church word, Norse-shaped twin of church.", 0.85],
  ["kraken", "norse", "Norwegian", "modern", "literary", undefined, "Sea-monster folklore borrowing.", 0.85],
  ["leak", "norse", ON, "middle-english", "neutral", undefined, "Norse and Old English forms converged here.", 0.8],
  ["lemming", "norse", "Norwegian", "modern", "neutral", undefined, undefined, 0.85],
  ["lump", "norse", "Scandinavian", "early-modern", "neutral", undefined, undefined, 0.75],
  ["plough", "norse", ON, "middle-english", "neutral", undefined, "Displaced the home word for the tool.", 0.85],
  ["rive", "norse", ON, "middle-english", "literary", undefined, undefined, 0.85],
  ["aloft", "norse", ON, "middle-english", "neutral", undefined, "On the loft/air: a Norse phrase borrowed whole.", 0.85],
  ["bask", "norse", ON, "middle-english", "neutral", undefined, undefined, 0.85],
  // French-layer additions (60)
  ["able", "french", OF, "middle-english", "neutral", L],
  ["accept", "french", OF, "middle-english", "neutral", L],
  ["account", "french", OF, "middle-english", "neutral", L],
  ["accuse", "french", OF, "middle-english", "formal", L],
  ["achieve", "french", OF, "middle-english", "neutral", L],
  ["act", "french", OF, "middle-english", "neutral", L],
  ["address", "french", OF, "middle-english", "neutral", L],
  ["admit", "french", OF, "middle-english", "neutral", L],
  ["advance", "french", OF, "middle-english", "neutral", L],
  ["agree", "french", OF, "middle-english", "neutral", L],
  ["aim", "french", OF, "middle-english", "neutral", L],
  ["alarm", "french", OF, "middle-english", "neutral", L, "To arms, in Italian via French.", 0.85],
  ["allow", "french", OF, "middle-english", "neutral", L],
  ["announce", "french", OF, "middle-english", "formal", L],
  ["annoy", "french", OF, "middle-english", "neutral", L],
  ["apart", "french", OF, "middle-english", "neutral", L],
  ["appear", "french", OF, "middle-english", "neutral", L],
  ["apply", "french", OF, "middle-english", "neutral", L],
  ["approach", "french", OF, "middle-english", "neutral", L],
  ["argue", "french", OF, "middle-english", "neutral", L],
  ["arrange", "french", OF, "middle-english", "neutral", L],
  ["arrest", "french", OF, "middle-english", "formal", L],
  ["article", "french", OF, "middle-english", "neutral", L],
  ["assault", "french", OF, "middle-english", "neutral", L],
  ["assemble", "french", OF, "middle-english", "neutral", L],
  ["attach", "french", OF, "middle-english", "neutral", undefined, "Deeper root of the French verb is unsettled.", 0.75],
  ["attempt", "french", OF, "middle-english", "neutral", L],
  ["attend", "french", OF, "middle-english", "neutral", L],
  ["author", "french", OF, "middle-english", "neutral", L],
  ["autumn", "french", OF, "middle-english", "neutral", L, "French layer; fall is the home-grown twin."],
  ["avoid", "french", OF, "middle-english", "neutral", L],
  ["baggage", "french", OF, "middle-english", "neutral", undefined, undefined, 0.85],
  ["bargain", "french", OF, "middle-english", "neutral", "Germanic", "A Germanic root in French dress, like war.", 0.85],
  ["barrier", "french", OF, "middle-english", "neutral", undefined, undefined, 0.85],
  ["base", "french", OF, "middle-english", "neutral", L],
  ["basin", "french", OF, "middle-english", "neutral", L, undefined, 0.85],
  ["benefit", "french", OF, "middle-english", "neutral", L],
  ["betray", "french", OF, "middle-english", "neutral", L],
  ["blanket", "french", OF, "middle-english", "neutral", "Germanic", "A little white cloth, Germanic root via French.", 0.85],
  ["blue", "french", OF, "middle-english", "neutral", "Germanic", "The color word arrived through French.", 0.85],
  ["boil", "french", OF, "middle-english", "neutral", L],
  ["border", "french", OF, "middle-english", "neutral", "Germanic", undefined, 0.85],
  ["bottle", "french", OF, "middle-english", "neutral", L],
  ["branch", "french", OF, "middle-english", "neutral", L],
  ["brick", "french", OF, "middle-english", "neutral", "Germanic", undefined, 0.8],
  ["brush", "french", OF, "middle-english", "neutral", undefined, undefined, 0.85],
  ["butcher", "french", OF, "middle-english", "neutral", L, "Originally a goat-seller, in French.", 0.85],
  ["attack", "french", F, "early-modern", "neutral", "Italian", undefined, 0.85],
  ["avenue", "french", F, "early-modern", "neutral", L, undefined, 0.85],
  ["budget", "french", F, "early-modern", "neutral", L, "A little bag, via French; the money plan came later.", 0.85],
  ["critique", "french", F, "early-modern", "formal", GK, undefined, 0.85],
  ["debris", "french", F, "early-modern", "neutral", undefined, undefined, 0.85],
  ["rapport", "french", F, "early-modern", "formal", L, undefined, 0.85],
  ["regime", "french", F, "early-modern", "formal", L, undefined, 0.85],
  ["salon", "french", F, "early-modern", "neutral", "Italian", undefined, 0.85],
  ["vague", "french", F, "early-modern", "neutral", L, undefined, 0.85],
  ["vintage", "french", OF, "early-modern", "neutral", L, "Grape-harvest word turned quality label.", 0.85],
  ["chic", "french", F, "modern", "informal", undefined, "Deeper root debated, possibly German.", 0.7],
  ["decor", "french", F, "modern", "neutral", L, undefined, 0.85],
  ["dossier", "french", F, "modern", "formal", L, undefined, 0.85],
  // Latin learned additions (60)
  ["abbreviate", "latin", L, "early-modern", "formal"],
  ["abdicate", "latin", L, "early-modern", "formal"],
  ["abduct", "latin", L, "early-modern", "formal"],
  ["accelerate", "latin", L, "early-modern", "formal"],
  ["accommodate", "latin", L, "early-modern", "formal"],
  ["accumulate", "latin", L, "early-modern", "formal"],
  ["adequate", "latin", L, "early-modern", "formal"],
  ["agency", "latin", "Medieval Latin", "early-modern", "formal", undefined, undefined, 0.85],
  ["agent", "latin", L, "early-modern", "neutral"],
  ["aggregate", "latin", L, "early-modern", "formal"],
  ["aggression", "latin", L, "early-modern", "formal"],
  ["agitate", "latin", L, "early-modern", "formal"],
  ["agriculture", "latin", L, "early-modern", "technical"],
  ["alienate", "latin", L, "early-modern", "formal"],
  ["alternate", "latin", L, "early-modern", "neutral"],
  ["altitude", "latin", L, "early-modern", "technical"],
  ["animate", "latin", L, "early-modern", "neutral"],
  ["applaud", "latin", L, "early-modern", "neutral"],
  ["arcane", "latin", L, "early-modern", "formal"],
  ["arduous", "latin", L, "early-modern", "formal"],
  ["articulate", "latin", L, "early-modern", "formal"],
  ["assimilate", "latin", L, "early-modern", "formal"],
  ["atrocious", "latin", L, "early-modern", "formal"],
  ["auction", "latin", L, "early-modern", "neutral"],
  ["audit", "latin", L, "early-modern", "formal", undefined, "A hearing of accounts, in Latin.", 0.85],
  ["auspicious", "latin", L, "early-modern", "formal", undefined, "Bird-watching omens, in Latin.", 0.85],
  ["auxiliary", "latin", L, "early-modern", "formal"],
  ["calculate", "latin", L, "early-modern", "technical", undefined, "From pebbles used for counting.", 0.85],
  ["captivate", "latin", L, "early-modern", "formal"],
  ["celebrate", "latin", L, "early-modern", "neutral"],
  ["censor", "latin", L, "early-modern", "formal"],
  ["coincide", "latin", "Medieval Latin", "early-modern", "formal", undefined, undefined, 0.85],
  ["communicate", "latin", L, "early-modern", "formal"],
  ["complicate", "latin", L, "early-modern", "formal"],
  ["confer", "latin", L, "early-modern", "formal"],
  ["congratulate", "latin", L, "early-modern", "formal"],
  ["constitute", "latin", L, "early-modern", "formal"],
  ["construct", "latin", L, "early-modern", "formal"],
  ["controversy", "latin", L, "early-modern", "formal"],
  ["convince", "latin", L, "early-modern", "formal"],
  ["correspond", "latin", "Medieval Latin", "early-modern", "formal", undefined, undefined, 0.85],
  ["curve", "latin", L, "early-modern", "technical"],
  ["dedicate", "latin", L, "early-modern", "formal"],
  ["definite", "latin", L, "early-modern", "formal"],
  ["delegate", "latin", L, "early-modern", "formal"],
  ["diffuse", "latin", L, "early-modern", "formal"],
  ["dilute", "latin", L, "early-modern", "technical"],
  ["dominate", "latin", L, "early-modern", "formal"],
  ["ego", "latin", L, "early-modern", "formal", undefined, "The Latin word for I, borrowed as a term.", 0.85],
  ["erect", "latin", L, "early-modern", "formal"],
  ["erode", "latin", L, "early-modern", "formal"],
  ["erupt", "latin", L, "early-modern", "neutral"],
  ["exit", "latin", L, "early-modern", "neutral", undefined, "Latin stage direction: he goes out.", 0.85],
  ["exaggerate", "latin", L, "early-modern", "formal"],
  ["forum", "latin", L, "modern", "formal", undefined, "The Roman marketplace word, revived for debate.", 0.85],
  ["calibrate", "latin", "English coinage", "modern", "technical", L, "Coined on Latin caliber parts.", 0.85],
  ["laser", "latin", "English coinage", "contemporary", "technical", L, "An acronym built on Latinate science words.", 0.8],
  ["motel", "latin", "English coinage", "modern", "neutral", L, "Motor plus hotel; hotel is French-layer.", 0.75],
  ["movie", "latin", "English coinage", "modern", "neutral", L, "Clipping of moving picture; move is French-layer.", 0.75],
  ["online", "latin", "English coinage", "contemporary", "technical", L, "On plus line; line is French-layer.", 0.75],
  // Greek learned additions (45)
  ["academy", "greek", L, "early-modern", "formal", GK, "Named for a grove outside Athens.", 0.85],
  ["aesthetic", "greek", "English coinage", "modern", "formal", GK, "Coined in German scholarship on Greek parts.", 0.85],
  ["alphabet", "greek", L, "middle-english", "neutral", GK, "Alpha plus beta, carried by Latin.", 0.85],
  ["anatomy", "greek", L, "early-modern", "technical", GK, "A cutting-up word, in Greek.", 0.85],
  ["apology", "greek", L, "early-modern", "formal", GK, "A speech in defense, before the sorry sense.", 0.85],
  ["apostle", "greek", OE, "old-english", "neutral", GK, "Greek messenger borrowed into Old English.", 0.85],
  ["aroma", "greek", L, "early-modern", "neutral", GK, undefined, 0.85],
  ["asthma", "greek", L, "early-modern", "technical", GK, undefined, 0.85],
  ["atlas", "greek", L, "early-modern", "neutral", GK, "A Titan name turned map book.", 0.85],
  ["baptism", "greek", OF, "middle-english", "neutral", GK, undefined, 0.85],
  ["barbaric", "greek", L, "early-modern", "formal", GK, undefined, 0.85],
  ["basil", "greek", OF, "middle-english", "neutral", GK, "The royal herb, in Greek.", 0.8],
  ["basis", "greek", L, "early-modern", "formal", GK, undefined, 0.85],
  ["botanical", "greek", "Medieval Latin", "early-modern", "technical", GK, undefined, 0.85],
  ["calligraphy", "greek", "English coinage", "early-modern", "formal", GK, "Beautiful-writing, coined on Greek parts.", 0.85],
  ["catastrophe", "greek", GK, "early-modern", "neutral", undefined, "An overturning, in Greek drama first.", 0.85],
  ["cathedral", "greek", OF, "middle-english", "neutral", GK, "The bishop seat word, Greek via French.", 0.85],
  ["cemetery", "greek", L, "early-modern", "neutral", GK, "A sleeping place, in Greek.", 0.85],
  ["chemical", "greek", "Medieval Latin", "early-modern", "technical", GK, "Path through alchemy; Greek root debated.", 0.7],
  ["chronic", "greek", F, "early-modern", "technical", GK, undefined, 0.85],
  ["clinic", "greek", L, "early-modern", "technical", GK, "A bed word: care at the bedside.", 0.85],
  ["comma", "greek", L, "early-modern", "technical", GK, "A cut-off piece, in Greek.", 0.85],
  ["cosmos", "greek", GK, "modern", "formal", undefined, "Order or ornament, in Greek.", 0.85],
  ["critic", "greek", L, "early-modern", "formal", GK, undefined, 0.85],
  ["cyclone", "greek", "English coinage", "modern", "technical", GK, "Coined on the Greek circle word.", 0.85],
  ["cylinder", "greek", L, "early-modern", "technical", GK, undefined, 0.85],
  ["cynical", "greek", L, "early-modern", "formal", GK, "Dog-like, after the Cynic philosophers.", 0.85],
  ["diagnosis", "greek", GK, "modern", "technical", undefined, "A knowing-apart, in Greek.", 0.85],
  ["diagram", "greek", F, "early-modern", "technical", GK, undefined, 0.85],
  ["dialect", "greek", OF, "middle-english", "formal", GK, undefined, 0.85],
  ["diameter", "greek", OF, "middle-english", "technical", GK, undefined, 0.85],
  ["diet", "greek", OF, "middle-english", "neutral", GK, "A way of life, in Greek, before the food sense.", 0.85],
  ["dilemma", "greek", L, "early-modern", "formal", GK, "A double proposition, in Greek logic.", 0.85],
  ["diploma", "greek", L, "early-modern", "formal", GK, "A folded paper, in Greek.", 0.85],
  ["dogma", "greek", L, "early-modern", "formal", GK, undefined, 0.85],
  ["dose", "greek", F, "early-modern", "technical", GK, "A giving, in Greek medicine.", 0.85],
  ["drastic", "greek", GK, "early-modern", "neutral", undefined, undefined, 0.85],
  ["dynamic", "greek", F, "early-modern", "technical", GK, undefined, 0.85],
  ["dynasty", "greek", OF, "middle-english", "formal", GK, undefined, 0.85],
  ["ecology", "greek", "English coinage", "modern", "technical", GK, "Household-study, coined on Greek parts.", 0.85],
  ["ecstasy", "greek", OF, "middle-english", "literary", GK, "Standing outside oneself, in Greek.", 0.85],
  ["elastic", "greek", "English coinage", "early-modern", "technical", GK, undefined, 0.85],
  ["electron", "greek", "English coinage", "modern", "technical", GK, "Built on the Greek amber word, like electric.", 0.85],
  ["ellipse", "greek", L, "early-modern", "technical", GK, "A falling short, in Greek geometry.", 0.85],
  ["emblem", "greek", L, "early-modern", "formal", GK, undefined, 0.85],
  // World borrowing additions (45)
  ["abalone", "world", "Spanish", "modern", "neutral", "Rumsen", undefined, 0.8],
  ["acai", "world", "Portuguese", "contemporary", "neutral", "Tupi", undefined, 0.85],
  ["adobe", "world", "Spanish", "early-modern", "neutral", "Arabic", undefined, 0.85],
  ["aficionado", "world", "Spanish", "modern", "neutral", L, undefined, 0.85],
  ["aikido", "world", "Japanese", "contemporary", "neutral", undefined, undefined, 0.85],
  ["albatross", "world", "Portuguese", "early-modern", "neutral", "Arabic", "Path reshaped by Latin albus (white).", 0.7],
  ["alcove", "world", F, "early-modern", "neutral", "Arabic", undefined, 0.85],
  ["alfalfa", "world", "Spanish", "modern", "neutral", "Arabic", undefined, 0.85],
  ["alpaca", "world", "Spanish", "modern", "neutral", "Aymara", undefined, 0.85],
  ["amok", "world", "Malay", "early-modern", "informal", undefined, undefined, 0.85],
  ["anaconda", "world", "Sinhala", "modern", "neutral", undefined, "Source language debated; Sinhala is the usual account.", 0.65],
  ["anorak", "world", "Inuit languages", "modern", "neutral", undefined, undefined, 0.85],
  ["apartheid", "world", "Afrikaans", "contemporary", "formal", undefined, "Separateness, in Afrikaans.", 0.85],
  ["apricot", "world", F, "early-modern", "neutral", "Arabic", "Via Portuguese and Arabic from a Latin word.", 0.75],
  ["arroyo", "world", "Spanish", "modern", "neutral", L, undefined, 0.85],
  ["assassin", "world", F, "middle-english", "neutral", "Arabic", "French carrier; the Arabic source is debated.", 0.75],
  ["azimuth", "world", OF, "middle-english", "technical", "Arabic", undefined, 0.85],
  ["babushka", "world", "Russian", "modern", "neutral", undefined, "Grandmother, and the headscarf sense.", 0.85],
  ["balaclava", "world", "Russian", "modern", "neutral", undefined, "A Crimean place name turned garment.", 0.85],
  ["balalaika", "world", "Russian", "modern", "neutral", undefined, undefined, 0.85],
  ["bandana", "world", "Hindi", "modern", "neutral", undefined, undefined, 0.85],
  ["bangle", "world", "Hindi", "modern", "neutral", undefined, undefined, 0.85],
  ["barista", "world", "Italian", "contemporary", "neutral", undefined, undefined, 0.85],
  ["bazaar", "world", "Persian", "early-modern", "neutral", undefined, undefined, 0.85],
  ["beret", "world", F, "modern", "neutral", "Basque", undefined, 0.8],
  ["bistro", "world", F, "modern", "neutral", undefined, "Deeper root debated; the Russian story is folk etymology.", 0.6],
  ["blitz", "world", "German", "modern", "neutral", undefined, "Lightning, shortened from the compound.", 0.85],
  ["bonsai", "world", "Japanese", "contemporary", "neutral", "Chinese", undefined, 0.85],
  ["bratwurst", "world", "German", "modern", "neutral", undefined, undefined, 0.85],
  ["bushido", "world", "Japanese", "modern", "neutral", undefined, undefined, 0.85],
  ["cabana", "world", "Spanish", "modern", "neutral", L, undefined, 0.85],
  ["cacao", "world", "Spanish", "early-modern", "neutral", "Nahuatl", undefined, 0.85],
  ["cafeteria", "world", "Spanish", "modern", "neutral", undefined, undefined, 0.85],
  ["caftan", "world", "Turkish", "modern", "neutral", "Persian", undefined, 0.8],
  ["caldera", "world", "Spanish", "modern", "technical", L, "A cauldron word for a volcanic crater.", 0.85],
  ["cannibal", "world", "Spanish", "early-modern", "neutral", "Carib", undefined, 0.8],
  ["canoe", "world", "Spanish", "early-modern", "neutral", "Taino", undefined, 0.85],
  ["capoeira", "world", "Portuguese", "modern", "neutral", undefined, undefined, 0.85],
  ["caramel", "world", F, "modern", "neutral", "Spanish", "Deeper root debated, possibly Arabic.", 0.7],
  ["cargo", "world", "Spanish", "modern", "neutral", L, undefined, 0.85],
  ["carnival", "world", "Italian", "early-modern", "neutral", L, "Farewell to meat, in the usual account.", 0.8],
  ["cartel", "world", F, "modern", "formal", "Italian", undefined, 0.85],
  ["cashew", "world", "Portuguese", "early-modern", "neutral", "Tupi", undefined, 0.85],
  ["cassava", "world", "Spanish", "early-modern", "neutral", "Taino", undefined, 0.85],
  ["catamaran", "world", "Tamil", "modern", "neutral", undefined, "Tied logs, in Tamil.", 0.85],
];

const LEXICON_ROWS: readonly Row[] = [
  ...GERMANIC, ...NORSE, ...FRENCH, ...LATIN, ...GREEK, ...WORLD,
];

export const STRATA_LEXICON: readonly StrataLexiconEntry[] = [
  ...LEXICON_ROWS.map(
    ([word, layer, donor, root, note, confidence]) =>
      Object.freeze({
        word,
        layer,
        donor,
        ...(root ? { root } : {}),
        confidence: confidence ?? 0.9,
        ...(note ? { note } : {}),
        provenance: LAYER_PROVENANCE,
      }),
  ),
  ...[...WAVE10_EXPANSION, ...WAVE15_EXPANSION].map(
    ([word, layer, donor, era, register, root, note, confidence]) =>
      Object.freeze({
        word,
        layer,
        donor,
        ...(root ? { root } : {}),
        era,
        register,
        confidence: confidence ?? 0.9,
        ...(note ? { note } : {}),
        provenance: LAYER_PROVENANCE,
      }),
  ),
];

/**
 * Schema + honesty gate for the authored tables, mirroring
 * validateStarterLexicon(). [] means shippable; tests assert [] for
 * the shipped data and that mutated copies are caught.
 */
export function validateStrataLexicon(
  entries: readonly StrataLexiconEntry[] = STRATA_LEXICON,
): string[] {
  const issues: string[] = [];
  const seen = new Set<string>();
  for (const entry of entries) {
    const where = entry.word || "<unnamed>";
    if (!entry.word || entry.word !== normalizeWord(entry.word)) {
      issues.push(`${where}: word is not normalized`);
    }
    if (seen.has(entry.word)) issues.push(`${where}: duplicate word`);
    seen.add(entry.word);
    if (!STRATA_LAYERS.includes(entry.layer) || (entry.layer as StrataLayer) === "unknown") {
      issues.push(`${where}: lexicon layer must be a known layer, got "${entry.layer}"`);
    }
    if (!entry.donor?.trim()) issues.push(`${where}: missing donor`);
    if (entry.root !== undefined && !entry.root.trim()) {
      issues.push(`${where}: root present but empty`);
    }
    if (entry.root !== undefined && entry.root === entry.donor) {
      issues.push(`${where}: root repeats donor; omit root instead`);
    }
    // Era/register tags travel as a pair (expansion entries carry both;
    // pre-expansion rows carry neither). A lone or unknown tag is a
    // data bug, not a partial truth to ship.
    if ((entry.era === undefined) !== (entry.register === undefined)) {
      issues.push(`${where}: era and register tags must come as a pair`);
    }
    if (entry.era !== undefined && !STRATA_ENTRY_ERAS.includes(entry.era)) {
      issues.push(`${where}: unknown entry era "${entry.era}"`);
    }
    if (
      entry.register !== undefined &&
      !STRATA_REGISTERS.includes(entry.register)
    ) {
      issues.push(`${where}: unknown register "${entry.register}"`);
    }
    if (!(entry.confidence > 0 && entry.confidence <= 1)) {
      issues.push(`${where}: confidence ${entry.confidence} outside (0, 1]`);
    }
    if (entry.note !== undefined && entry.note.trim().length < 8) {
      issues.push(`${where}: note too short to explain anything`);
    }
    if (!entry.provenance?.source?.trim() || entry.provenance.licenseLane !== "original") {
      issues.push(`${where}: provenance missing or not original lane`);
    }
    if (entry.provenance?.version !== STRATA_VERSION) {
      issues.push(`${where}: provenance version is not ${STRATA_VERSION}`);
    }
  }
  return issues;
}

// ---------------------------------------------------------------------------
// Suffix heuristics (always marked estimated)
// ---------------------------------------------------------------------------

export interface SuffixHeuristic {
  suffix: string;
  layer: Exclude<StrataLayer, "unknown" | "norse" | "world">;
  /** Modest by design: suffixes travel across roots. */
  confidence: number;
  /** Original note naming the trap in this suffix. */
  note: string;
  provenance: Provenance;
}

type SuffixRow = readonly [
  suffix: string,
  layer: SuffixHeuristic["layer"],
  confidence: number,
  note: string,
];

// Longest match wins at tag time. Deliberately absent: any Norse or
// world suffix (none is reliable in modern spelling), and pure
// inflection (-ed/-ing/-er/-est), which attaches to every layer and
// is handled by stem lookup instead.
const SUFFIX_ROWS: readonly SuffixRow[] = [
  // Greek learned suffixes
  ["ology", "greek", 0.62, "-ology coinages are built on Greek parts, even modern ones."],
  ["phobia", "greek", 0.62, "-phobia is a Greek fear-suffix, often in modern coinages."],
  ["phile", "greek", 0.58, "-phile (lover of) is Greek-built."],
  ["phobe", "greek", 0.58, "-phobe (fearer of) is Greek-built."],
  ["graphy", "greek", 0.6, "-graphy (writing/recording) is Greek-built."],
  ["graph", "greek", 0.5, "-graph is Greek-built, though short forms can mislead."],
  ["metry", "greek", 0.58, "-metry (measuring) is Greek-built."],
  ["cracy", "greek", 0.6, "-cracy (rule by) is Greek-built."],
  ["pathy", "greek", 0.58, "-pathy (feeling/suffering) is Greek-built."],
  ["phony", "greek", 0.58, "-phony (sound) is Greek-built."],
  ["phore", "greek", 0.55, "-phore (carrier) is Greek-built."],
  ["onym", "greek", 0.6, "-onym (name) is Greek-built."],
  ["scope", "greek", 0.55, "-scope (looking instrument) is Greek-built."],
  ["itis", "greek", 0.55, "-itis (inflammation) is Greek-built medical coinage."],
  ["osis", "greek", 0.52, "-osis (condition) is Greek-built medical coinage."],
  ["oid", "greek", 0.55, "-oid (resembling) is Greek-built."],
  ["ism", "greek", 0.45, "-ism is Greek in origin but attaches to roots from every layer."],
  ["ist", "greek", 0.42, "-ist is Greek in origin but attaches to roots from every layer."],
  ["ize", "greek", 0.4, "-ize is Greek in origin, carried by Latin/French, and now freely coined."],
  ["ise", "greek", 0.38, "-ise spelling of -ize; also ends home-grown words like arise."],
  // Latin learned suffixes (several usually arrived via French)
  ["ferous", "latin", 0.6, "-ferous (bearing) is Latin-built."],
  ["vorous", "latin", 0.6, "-vorous (devouring) is Latin-built."],
  ["cide", "latin", 0.6, "-cide (killing/killer) is Latin-built."],
  ["tude", "latin", 0.55, "-tude is a Latin abstract-noun suffix."],
  ["tion", "latin", 0.55, "-tion is Latin-built but very often arrived through French."],
  ["sion", "latin", 0.52, "-sion is Latin-built but often arrived through French."],
  ["ity", "latin", 0.52, "-ity is Latin-built but usually arrived through French."],
  ["ive", "latin", 0.5, "-ive is Latin-built, frequently via French."],
  ["ous", "latin", 0.48, "-ous is Latin-built, usually via French, and caps many roots."],
  ["ium", "latin", 0.52, "-ium is Latin/Greek learned dress, common in science coinages."],
  ["ary", "latin", 0.46, "-ary is Latin-built, often via French."],
  ["ory", "latin", 0.46, "-ory is Latin-built, often via French."],
  ["ate", "latin", 0.42, "-ate verbs/adjectives are often Latin-built; home words also end this way."],
  ["al", "latin", 0.4, "-al is Latin-built but attaches freely to newer roots."],
  ["ic", "latin", 0.42, "-ic is Greek/Latin learned dress; the root may be either."],
  ["um", "latin", 0.4, "Final -um suggests Latin dress; short words often mislead."],
  ["us", "latin", 0.35, "Final -us suggests Latin dress; clippings (bus) break the pattern."],
  // French suffixes
  ["oire", "french", 0.65, "-oire keeps its French spelling outright."],
  ["euse", "french", 0.62, "-euse is a French feminine suffix."],
  ["ette", "french", 0.6, "-ette is a French diminutive, still productive in coinages."],
  ["ique", "french", 0.6, "-ique keeps French spelling."],
  ["esse", "french", 0.58, "-esse is a French abstract/feminine suffix."],
  ["eur", "french", 0.56, "-eur is a French agent suffix (amateur, entrepreneur)."],
  ["elle", "french", 0.52, "-elle is a French feminine/diminutive suffix."],
  ["ment", "french", 0.52, "-ment is French-carried Latin and attaches to many roots."],
  ["ance", "french", 0.5, "-ance is French-carried Latin."],
  ["ence", "french", 0.5, "-ence is French-carried Latin."],
  ["able", "french", 0.48, "-able is French-carried Latin and now attaches to any verb."],
  ["ible", "french", 0.5, "-ible is French-carried Latin, less freely coined than -able."],
  ["age", "french", 0.5, "-age is a French noun suffix; the root under it varies."],
  ["ade", "french", 0.48, "-ade arrived through French (and Spanish twins exist)."],
  ["ery", "french", 0.44, "-ery is French-carried and attaches to home roots too."],
  // Germanic derivational suffixes
  ["ness", "germanic", 0.66, "-ness is a home-grown abstract suffix; the root under it may be borrowed."],
  ["hood", "germanic", 0.66, "-hood is a home-grown suffix (childhood, brotherhood)."],
  ["less", "germanic", 0.64, "-less is home-grown; the root under it may be borrowed."],
  ["ful", "germanic", 0.62, "-ful is home-grown; the root under it may be borrowed."],
  ["dom", "germanic", 0.6, "-dom is home-grown (freedom, kingdom)."],
  ["ship", "germanic", 0.58, "-ship is home-grown (friendship, hardship)."],
  ["ward", "germanic", 0.58, "-ward(s) is home-grown direction dress."],
  ["wards", "germanic", 0.58, "-wards is home-grown direction dress."],
  ["wise", "germanic", 0.52, "-wise (in the manner of) is home-grown."],
  ["ling", "germanic", 0.52, "-ling is a home-grown diminutive/agent suffix."],
  ["some", "germanic", 0.52, "-some is home-grown (lonesome, quarrelsome)."],
  ["ish", "germanic", 0.5, "-ish is home-grown; it also ends borrowings (finish)."],
  ["ly", "germanic", 0.48, "-ly is the home-grown adverb suffix; it caps roots from every layer."],
  ["en", "germanic", 0.4, "-en makes adjectives/verbs at home (wooden, widen); many traps."],
];

export const SUFFIX_HEURISTICS: readonly SuffixHeuristic[] = SUFFIX_ROWS.map(
  ([suffix, layer, confidence, note]) =>
    Object.freeze({ suffix, layer, confidence, note, provenance: LAYER_PROVENANCE }),
);

// ---------------------------------------------------------------------------
// Tagging
// ---------------------------------------------------------------------------

/** Usage tags from the starter lexicon, when it knows the word. */
export interface StarterTags {
  entryIds: readonly string[];
  categories: readonly StarterCategory[];
  registers: readonly StarterRegister[];
  eras: readonly StarterEra[];
  regions: readonly StarterRegion[];
  originCommunities: readonly string[];
  partsOfSpeech: readonly StarterPos[];
}

export type StrataBasis = "lexicon" | "suffix-heuristic" | "unknown";

export interface StrataTag {
  /** The word as supplied (token text for tagText). */
  word: string;
  normalized: string;
  layer: StrataLayer;
  basis: StrataBasis;
  /** True exactly when a suffix heuristic produced this tag. */
  estimated: boolean;
  /** 0..1; 0 for unknown. Measurement confidence, not a grade. */
  confidence: number;
  donor?: string;
  root?: string;
  /** Entry era, when the lexicon entry carries era/register tags. */
  era?: StrataEntryEra;
  /** Current register, when the lexicon entry carries era/register tags. */
  register?: StrataRegister;
  /** Lexicon stem an inflected form was reduced to, when that happened. */
  derivedFrom?: string;
  /** Suffix that fired, when basis is "suffix-heuristic". */
  matchedSuffix?: string;
  /** Original explanation a Why sheet can show verbatim. */
  note: string;
  starter?: StarterTags;
  provenance: Provenance;
}

export interface StrataToken extends StrataTag {
  /** Character offsets in the source text, for coloring a lens view. */
  start: number;
  end: number;
}

const LAYER_NOTE: Record<Exclude<StrataLayer, "unknown">, string> = {
  germanic: "Germanic core word (Old English layer).",
  norse: "Old Norse borrowing from the Danelaw centuries.",
  french: "French-layer word (Norman/Anglo-French or later French).",
  latin: "Latin learned-layer word.",
  greek: "Greek learned-layer word (counted by Greek root).",
  world: "World borrowing; donor and root are stored separately.",
};

const CONTRACTIONS: Readonly<Record<string, string>> = {
  "don't": "do", "can't": "can", "won't": "will", "isn't": "is",
  "aren't": "are", "wasn't": "was", "weren't": "were", "didn't": "did",
  "doesn't": "do", "couldn't": "could", "wouldn't": "would",
  "shouldn't": "should", "i'm": "i", "you're": "you", "we're": "we",
  "they're": "they", "it's": "it", "that's": "that", "what's": "what",
  "i've": "have", "we've": "have", "they've": "they", "i'll": "will",
  "you'll": "you", "let's": "let", "ain't": "is",
};

/** Regular inflection reductions, tried in order; stem must be known. */
function stemCandidates(word: string): string[] {
  const out: string[] = [];
  const push = (s: string) => {
    if (s.length >= 2 && s !== word && !out.includes(s)) out.push(s);
  };
  if (word.endsWith("ies") && word.length > 4) push(`${word.slice(0, -3)}y`);
  if (word.endsWith("ing") && word.length > 5) {
    const base = word.slice(0, -3);
    push(base); push(`${base}e`);
    if (/(.)\1$/.test(base)) push(base.slice(0, -1));
  }
  if (word.endsWith("ed") && word.length > 4) {
    const base = word.slice(0, -2);
    push(base); push(`${base}e`); push(word.slice(0, -1));
    if (/(.)\1$/.test(base)) push(base.slice(0, -1));
  }
  if (word.endsWith("est") && word.length > 5) {
    const base = word.slice(0, -3);
    push(base); push(`${base}e`);
    if (/(.)\1$/.test(base)) push(base.slice(0, -1));
  }
  if (word.endsWith("er") && word.length > 4) {
    const base = word.slice(0, -2);
    push(base); push(`${base}e`);
    if (/(.)\1$/.test(base)) push(base.slice(0, -1));
  }
  if (word.endsWith("ly") && word.length > 4) {
    push(word.slice(0, -2));
    if (word.endsWith("ily")) push(`${word.slice(0, -3)}y`);
  }
  if (word.endsWith("es") && word.length > 3) push(word.slice(0, -2));
  if (word.endsWith("s") && !/(ss|us|is)$/.test(word) && word.length > 3) {
    push(word.slice(0, -1));
  }
  return out;
}

export interface StrataTagger {
  tagWord(word: string): StrataTag;
  tagWords(words: readonly string[]): StrataTag[];
  tagText(text: string): StrataToken[];
  profile(text: string | readonly string[]): StrataProfile;
  profileSections(
    sections: readonly { label: string; text: string }[],
  ): StrataSectionProfile[];
  coverage(): StrataCoverage;
}

/**
 * Build a tagger over a starter dataset (defaults to the shipped
 * starter lexicon). Starter tags describe current usage and ride
 * along on tags; they never decide a layer.
 */
export function createStrataTagger(
  starterEntries: readonly StarterLexiconEntry[] = STARTER_LEXICON,
): StrataTagger {
  const lexicon = new Map(STRATA_LEXICON.map((e) => [e.word, e]));
  const starterByForm = new Map<string, StarterLexiconEntry[]>();
  for (const entry of starterEntries) {
    for (const form of [entry.headword, ...entry.variants]) {
      const bucket = starterByForm.get(form);
      if (bucket) bucket.push(entry);
      else starterByForm.set(form, [entry]);
    }
  }
  // Longest suffix first so -ology beats -y-like tails and -wards
  // beats -ward; table order breaks ties deterministically.
  const suffixes = [...SUFFIX_HEURISTICS].sort(
    (a, b) => b.suffix.length - a.suffix.length,
  );

  function starterTags(normalized: string): StarterTags | undefined {
    const entries = starterByForm.get(normalized);
    if (!entries || entries.length === 0) return undefined;
    const uniq = <T,>(values: T[]): T[] => [...new Set(values)];
    return {
      entryIds: uniq(entries.map((e) => e.id)),
      categories: uniq(entries.map((e) => e.category)),
      registers: uniq(entries.flatMap((e) => e.senses.map((s) => s.register))),
      eras: uniq(entries.flatMap((e) => e.senses.map((s) => s.era))),
      regions: uniq(entries.flatMap((e) => e.senses.map((s) => s.region))),
      originCommunities: uniq(
        entries.flatMap((e) =>
          e.senses.flatMap((s) => (s.originCommunity ? [s.originCommunity] : [])),
        ),
      ),
      partsOfSpeech: uniq(entries.map((e) => e.pos)),
    };
  }

  function lexiconTag(
    word: string,
    normalized: string,
    entry: StrataLexiconEntry,
    derivedFrom?: string,
  ): StrataTag {
    const starter = starterTags(normalized) ??
      (derivedFrom ? starterTags(derivedFrom) : undefined);
    return {
      word,
      normalized,
      layer: entry.layer,
      basis: "lexicon",
      estimated: false,
      confidence: derivedFrom
        ? Math.max(0.5, entry.confidence - 0.05)
        : entry.confidence,
      donor: entry.donor,
      ...(entry.root ? { root: entry.root } : {}),
      ...(entry.era ? { era: entry.era } : {}),
      ...(entry.register ? { register: entry.register } : {}),
      ...(derivedFrom ? { derivedFrom } : {}),
      note:
        (derivedFrom
          ? `Inflected form of "${derivedFrom}". `
          : "") +
        (entry.note ??
          `${LAYER_NOTE[entry.layer]} Donor: ${entry.donor}` +
            (entry.root ? `; root: ${entry.root}.` : ".")),
      ...(starter ? { starter } : {}),
      provenance: entry.provenance,
    };
  }

  function tagWord(word: string): StrataTag {
    let normalized = normalizeWord(word).replace(/’/g, "'");
    // Possessives and contractions reduce to a known base when we can.
    const contraction = CONTRACTIONS[normalized];
    if (contraction) normalized = contraction;
    else if (normalized.endsWith("'s") && normalized.length > 3) {
      normalized = normalized.slice(0, -2);
    }
    const starter = starterTags(normalized);

    const exact = lexicon.get(normalized);
    if (exact) return lexiconTag(word, normalized, exact);

    for (const stem of stemCandidates(normalized)) {
      const entry = lexicon.get(stem);
      if (entry) return lexiconTag(word, normalized, entry, stem);
    }

    for (const heuristic of suffixes) {
      // Require a real stem before the suffix: "age" itself and
      // "less" itself must not tag by their own spelling.
      if (
        normalized.length > heuristic.suffix.length + 2 &&
        normalized.endsWith(heuristic.suffix)
      ) {
        return {
          word,
          normalized,
          layer: heuristic.layer,
          basis: "suffix-heuristic",
          estimated: true,
          confidence: heuristic.confidence,
          matchedSuffix: heuristic.suffix,
          note:
            `Estimated from the -${heuristic.suffix} suffix. ` +
            `${heuristic.note} Spelling guess, not attested etymology.`,
          ...(starter ? { starter } : {}),
          provenance: heuristic.provenance,
        };
      }
    }

    return {
      word,
      normalized,
      layer: "unknown",
      basis: "unknown",
      estimated: false,
      confidence: 0,
      note:
        "Unknown origin in this starter dataset: no authored entry " +
        "and no suffix heuristic matched. Shown as unknown rather " +
        "than guessed.",
      ...(starter ? { starter } : {}),
      provenance: LAYER_PROVENANCE,
    };
  }

  function tagText(text: string): StrataToken[] {
    const tokens: StrataToken[] = [];
    for (const match of text.matchAll(/[A-Za-zÀ-ÖØ-öø-ÿ]+(?:['’][A-Za-z]+)?/g)) {
      const raw = match[0];
      const start = match.index ?? 0;
      tokens.push({ ...tagWord(raw), start, end: start + raw.length });
    }
    return tokens;
  }

  return {
    tagWord,
    tagWords: (words) => words.map(tagWord),
    tagText,
    profile: (text) => profileTokens(
      tagText(typeof text === "string" ? text : text.join("\n")),
    ),
    profileSections: (sections) =>
      sections.map((section) => ({
        label: section.label,
        profile: profileTokens(tagText(section.text)),
      })),
    coverage: () => coverageOf(starterEntries, tagWord),
  };
}

const defaultTagger = createStrataTagger();

export function tagWord(word: string): StrataTag {
  return defaultTagger.tagWord(word);
}

export function tagWords(words: readonly string[]): StrataTag[] {
  return defaultTagger.tagWords(words);
}

/** Tokens with character offsets, ready for a color-by-layer view. */
export function tagText(text: string): StrataToken[] {
  return defaultTagger.tagText(text);
}

// ---------------------------------------------------------------------------
// Register triplets (original data; layers, not ranks)
// ---------------------------------------------------------------------------

export interface RegisterTripletMember {
  word: string;
  layer: Exclude<StrataLayer, "unknown">;
  /** Original register note: where this word tends to live. */
  registerNote: string;
}

export interface RegisterTriplet {
  id: string;
  concept: string;
  members: readonly [RegisterTripletMember, RegisterTripletMember, RegisterTripletMember];
  /** Original note; always states the no-ranking rule in our words. */
  note: string;
  provenance: Provenance;
}

type TripletRow = readonly [
  concept: string,
  members: readonly (readonly [word: string, layer: RegisterTripletMember["layer"], registerNote: string])[],
  note: string,
];

const TRIPLET_ROWS: readonly TripletRow[] = [
  ["asking", [
    ["ask", "germanic", "plain everyday asking"],
    ["question", "french", "neutral to formal inquiry"],
    ["interrogate", "latin", "official, pressing, often adversarial"],
  ], "Same act, three rooms it can happen in. None is the correct one."],
  ["kingly", [
    ["kingly", "germanic", "storybook and plain-spoken majesty"],
    ["royal", "french", "court, ceremony, and institutions"],
    ["regal", "latin", "formal description, slightly distant"],
  ], "The crown described from the hall, the court, and the chronicle."],
  ["rising", [
    ["rise", "germanic", "bodies, suns, and bread rising"],
    ["mount", "french", "horses, stairs, and mounting pressure"],
    ["ascend", "latin", "formal climbing, thrones and charts"],
  ], "Upward motion at three distances from the ground."],
  ["beginning", [
    ["begin", "germanic", "plain starting"],
    ["commence", "french", "ceremonies and official starts"],
    ["initiate", "latin", "procedures, rites, and first steps of a system"],
  ], "A start you say, a start you announce, a start you process."],
  ["heartfelt", [
    ["hearty", "germanic", "warm, physical, appetite-and-laughter"],
    ["cordial", "french", "polite warmth, greetings and liqueurs"],
    ["cardiac", "greek", "the heart as an organ, clinical"],
  ], "One organ, three vocabularies: feeling, manners, medicine."],
  ["dwelling", [
    ["house", "germanic", "the building and the home"],
    ["mansion", "french", "a grand residence, status included"],
    ["domicile", "latin", "legal residence, paperwork address"],
  ], "Where you live, where you display, where the form says you live."],
  ["ending", [
    ["end", "germanic", "plain stopping"],
    ["finish", "french", "completing a task or a surface"],
    ["conclude", "latin", "arguments, reports, and formal closings"],
  ], "Things end, work finishes, cases conclude."],
  ["spirit-being", [
    ["ghost", "germanic", "the haunting figure of story and house"],
    ["spirit", "french", "soul, mood, and team feeling"],
    ["phantom", "greek", "apparition, and the medical phantom limb"],
  ], "The unseen at three temperatures: tale, feeling, clinic."],
  ["fear", [
    ["fear", "germanic", "the everyday emotion"],
    ["terror", "french", "intense dread, and its political use"],
    ["panic", "greek", "sudden overwhelming alarm, named for Pan"],
  ], "Fear plain, fear weaponized, fear as a stampede."],
  ["fire", [
    ["fire", "germanic", "hearth, camp, and burning itself"],
    ["flame", "french", "the visible tongue of fire, and romance"],
    ["conflagration", "latin", "a great destructive blaze, reported formally"],
  ], "The element, its shape, and its disaster report."],
  ["truth", [
    ["truth", "germanic", "plain true-ness"],
    ["verity", "french", "a solemn, almost archaic truth"],
    ["veracity", "latin", "accuracy under scrutiny, fact-checking"],
  ], "True at the table, true in the oath, true in the audit."],
  ["freedom", [
    ["freedom", "germanic", "the broad everyday condition"],
    ["liberty", "french", "civic and political freedom"],
    ["emancipation", "latin", "formal release from bondage or control"],
  ], "Free in life, free in law, freed by instrument."],
  ["land", [
    ["earth", "germanic", "soil, ground, and the planet"],
    ["terrain", "french", "land as surface to cross or fight over"],
    ["territory", "latin", "land as jurisdiction and claim"],
  ], "Dirt underfoot, ground on a map, borders on paper."],
  ["law", [
    ["law", "norse", "the rules themselves — a Norse borrowing"],
    ["justice", "french", "fairness administered by courts"],
    ["jurisprudence", "latin", "the theory and study of law"],
  ], "Even the law word is borrowed; the layers argue the case."],
  ["book", [
    ["book", "germanic", "the everyday object"],
    ["volume", "french", "one bound unit of a set, and loudness"],
    ["tome", "greek", "a large, weighty, scholarly book"],
  ], "Reading matter at three weights."],
  ["song", [
    ["song", "germanic", "the sung thing itself"],
    ["chant", "french", "repeated sung phrases, ritual or crowd"],
    ["melody", "greek", "the tune as a line of notes"],
  ], "What you sing, how a crowd sings, what the notes do."],
  ["firmness", [
    ["fast", "germanic", "held tight, stuck fast (the older sense)"],
    ["firm", "french", "solid, steady, a firm handshake"],
    ["secure", "latin", "made safe, locked down, assured"],
  ], "Holding, solid, and guaranteed — fast also learned speed later."],
  ["ruler", [
    ["king", "germanic", "the person on the throne"],
    ["sovereign", "french", "the office and its authority"],
    ["monarch", "greek", "the sole ruler as a system of government"],
  ], "The man, the crown, the constitution."],
];

export const REGISTER_TRIPLETS: readonly RegisterTriplet[] = TRIPLET_ROWS.map(
  ([concept, members, note]) =>
    Object.freeze({
      id: `triplet:${concept}`,
      concept,
      members: Object.freeze(
        members.map(([word, layer, registerNote]) =>
          Object.freeze({ word, layer, registerNote }),
        ),
      ) as RegisterTriplet["members"],
      note: `${note} Layers, not ranks: pick the room the line is in.`,
      provenance: LAYER_PROVENANCE,
    }),
);

/** The triplet a word belongs to, if any (exact normalized match). */
export function tripletFor(word: string): RegisterTriplet | undefined {
  const normalized = normalizeWord(word);
  return REGISTER_TRIPLETS.find((t) =>
    t.members.some((m) => m.word === normalized),
  );
}

// ---------------------------------------------------------------------------
// Vocabulary profiler (percentages are an estimate, not a score)
// ---------------------------------------------------------------------------

export interface StrataLayerShare {
  layer: StrataLayer;
  count: number;
  /** Share of all tokens, 0..100, one decimal; shares sum to 100. */
  percent: number;
  /** Share of tagged (non-unknown) tokens, 0..100, one decimal. */
  percentOfTagged: number;
  /** Most frequent words in this layer, count desc then word asc. */
  topWords: readonly { word: string; count: number }[];
}

export interface StrataProfile {
  totalTokens: number;
  taggedTokens: number;
  unknownTokens: number;
  uniqueWords: number;
  /** Tokens tagged by suffix heuristic (estimated), and their share. */
  estimatedTokens: number;
  estimatedPercent: number;
  lexiconTokens: number;
  byLayer: Record<StrataLayer, StrataLayerShare>;
  /** Layers present, count desc; ties keep STRATA_LAYERS order. */
  layersByCount: readonly StrataLayer[];
  /**
   * The single most frequent tagged layer, or null when nothing is
   * tagged or the lead is tied. Descriptive only — a balance, never
   * a grade, and unknown never "wins".
   */
  dominantLayer: StrataLayer | null;
  /** Starter-lexicon cross-tab: current-usage tags, not origin. */
  starter: {
    tokensInStarter: number;
    percentInStarter: number;
    byCategory: Record<StarterCategory, number>;
    byRegister: Record<StarterRegister, number>;
  };
  note: string;
  provenance: Provenance;
}

export interface StrataSectionProfile {
  label: string;
  profile: StrataProfile;
}

/**
 * One-decimal percentages that sum to exactly 100.0 (largest
 * remainder), so a stacked bar never shows 99.9 or 100.1.
 */
function percentsSummingTo100(counts: readonly number[]): number[] {
  const total = counts.reduce((a, b) => a + b, 0);
  if (total === 0) return counts.map(() => 0);
  const exact = counts.map((c) => (c / total) * 1000); // tenths
  const floors = exact.map(Math.floor);
  let remainder = 1000 - floors.reduce((a, b) => a + b, 0);
  const order = exact
    .map((value, i) => ({ i, frac: value - floors[i] }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  const tenths = [...floors];
  for (const { i } of order) {
    if (remainder <= 0) break;
    tenths[i] += 1;
    remainder -= 1;
  }
  return tenths.map((t) => t / 10);
}

function profileTokens(tokens: readonly StrataToken[]): StrataProfile {
  const total = tokens.length;
  const counts = new Map<StrataLayer, number>(
    STRATA_LAYERS.map((l) => [l, 0]),
  );
  const wordCounts = new Map<StrataLayer, Map<string, number>>();
  const unique = new Set<string>();
  let estimated = 0;
  let lexicon = 0;
  let tokensInStarter = 0;
  const byCategory: Record<StarterCategory, number> = {
    "writing-craft": 0, expressive: 0, slang: 0,
  };
  const byRegister: Record<StarterRegister, number> = {
    formal: 0, neutral: 0, informal: 0, slang: 0, literary: 0, technical: 0,
  };

  for (const token of tokens) {
    counts.set(token.layer, (counts.get(token.layer) ?? 0) + 1);
    unique.add(token.normalized);
    if (token.estimated) estimated += 1;
    if (token.basis === "lexicon") lexicon += 1;
    let layerWords = wordCounts.get(token.layer);
    if (!layerWords) {
      layerWords = new Map();
      wordCounts.set(token.layer, layerWords);
    }
    layerWords.set(token.normalized, (layerWords.get(token.normalized) ?? 0) + 1);
    if (token.starter) {
      tokensInStarter += 1;
      // A homograph token counts once per distinct category/register
      // it carries; the cross-tab can therefore exceed the token
      // count, which the note states.
      for (const c of token.starter.categories) byCategory[c] += 1;
      for (const r of token.starter.registers) byRegister[r] += 1;
    }
  }

  const unknown = counts.get("unknown") ?? 0;
  const tagged = total - unknown;
  const percents = percentsSummingTo100(STRATA_LAYERS.map((l) => counts.get(l) ?? 0));
  const taggedPercents = percentsSummingTo100(
    STRATA_LAYERS.map((l) => (l === "unknown" ? 0 : counts.get(l) ?? 0)),
  );

  const byLayer = Object.fromEntries(
    STRATA_LAYERS.map((layer, i) => [
      layer,
      {
        layer,
        count: counts.get(layer) ?? 0,
        percent: percents[i],
        percentOfTagged: layer === "unknown" ? 0 : taggedPercents[i],
        topWords: [...(wordCounts.get(layer) ?? new Map())]
          .map(([word, count]) => ({ word, count }))
          .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
          .slice(0, 5),
      } satisfies StrataLayerShare,
    ]),
  ) as unknown as Record<StrataLayer, StrataLayerShare>;

  const layersByCount = STRATA_LAYERS.filter((l) => (counts.get(l) ?? 0) > 0)
    .sort(
      (a, b) =>
        (counts.get(b) ?? 0) - (counts.get(a) ?? 0) ||
        STRATA_LAYERS.indexOf(a) - STRATA_LAYERS.indexOf(b),
    );
  const taggedLayers = layersByCount.filter((l) => l !== "unknown");
  const dominantLayer =
    taggedLayers.length > 0 &&
    (taggedLayers.length === 1 ||
      (counts.get(taggedLayers[0]) ?? 0) > (counts.get(taggedLayers[1]) ?? 0))
      ? taggedLayers[0]
      : null;

  const pct = (n: number) => (total === 0 ? 0 : Math.round((n / total) * 1000) / 10);
  return {
    totalTokens: total,
    taggedTokens: tagged,
    unknownTokens: unknown,
    uniqueWords: unique.size,
    estimatedTokens: estimated,
    estimatedPercent: pct(estimated),
    lexiconTokens: lexicon,
    byLayer,
    layersByCount,
    dominantLayer,
    starter: {
      tokensInStarter,
      percentInStarter: pct(tokensInStarter),
      byCategory,
      byRegister,
    },
    note:
      STRATA_ESTIMATE_NOTE +
      " Starter cross-tab counts a homograph once per category/register it carries.",
    provenance: LAYER_PROVENANCE,
  };
}

/** Profile a text (or lines) by vocabulary layer. */
export function profileStrata(text: string | readonly string[]): StrataProfile {
  return defaultTagger.profile(text);
}

/** Balance per section (verse vs chorus, scene vs scene, …). */
export function profileStrataSections(
  sections: readonly { label: string; text: string }[],
): StrataSectionProfile[] {
  return defaultTagger.profileSections(sections);
}

// ---------------------------------------------------------------------------
// Coverage of the starter lexicon (honest floor, stated plainly)
// ---------------------------------------------------------------------------

export interface StrataCoverage {
  starterHeadwords: number;
  /** Headwords with an authored lexicon entry (not a heuristic). */
  lexiconTagged: number;
  heuristicTagged: number;
  unknown: number;
  lexiconPercent: number;
  byLayer: Record<StrataLayer, number>;
  note: string;
}

function coverageOf(
  starterEntries: readonly StarterLexiconEntry[],
  tag: (word: string) => StrataTag,
): StrataCoverage {
  const headwords = [...new Set(starterEntries.map((e) => e.headword))];
  const byLayer = Object.fromEntries(
    STRATA_LAYERS.map((l) => [l, 0]),
  ) as Record<StrataLayer, number>;
  let lexiconTagged = 0;
  let heuristicTagged = 0;
  let unknown = 0;
  for (const headword of headwords) {
    // Phrases tag by their first word for coverage purposes; the
    // headword itself is what a writer looks up.
    const result = tag(headword.split(" ")[0]);
    byLayer[result.layer] += 1;
    if (result.basis === "lexicon") lexiconTagged += 1;
    else if (result.basis === "suffix-heuristic") heuristicTagged += 1;
    else unknown += 1;
  }
  return {
    starterHeadwords: headwords.length,
    lexiconTagged,
    heuristicTagged,
    unknown,
    lexiconPercent:
      headwords.length === 0
        ? 0
        : Math.round((lexiconTagged / headwords.length) * 1000) / 10,
    byLayer,
    note:
      "Coverage of starter-lexicon headwords by the authored strata " +
      "lexicon. The rest fall back to marked suffix estimates or " +
      "stay honestly unknown until a corroborated etymology lane lands.",
  };
}

export function strataCoverage(): StrataCoverage {
  return defaultTagger.coverage();
}

// ---------------------------------------------------------------------------
// Lens descriptor (coordinator registers it; never default-on)
// ---------------------------------------------------------------------------

export interface StrataLensDescriptor {
  id: "etymology-strata";
  name: string;
  category: "theory";
  layer: string;
  tradition: string;
  era: string;
  genreTags: readonly string[];
  description: string;
  assumptions: readonly string[];
  limits: readonly string[];
  howToDisable: string;
  /** Always false: no lens is default-on (§4.7). */
  defaultEnabled: false;
  provenance: Provenance;
}

export const STRATA_LENS: StrataLensDescriptor = Object.freeze({
  id: "etymology-strata",
  name: "Etymology / strata",
  category: "theory",
  layer: "E-L6",
  tradition: "historical linguistics of English (strata/register analysis)",
  era: "Old English to present",
  genreTags: ["poem", "song", "novel", "screenplay", "general"],
  description:
    "Tags vocabulary by the layer it entered English through — " +
    "Germanic core, Norse, French, Latin, Greek, world borrowings — " +
    "shows register triplets across layers, and profiles the " +
    "balance per section. Layers are textures to choose between, " +
    "never ranks of correctness or quality.",
  assumptions: [
    "the text is English (code-switched spans tag as unknown unless borrowed)",
    "layer follows conventional dictionary-survey counting; donor/root fields carry the actual path",
    "suffix-heuristic tags are spelling estimates and are marked as such",
  ],
  limits: [
    "starter lexicon coverage is partial; unknown stays unknown",
    "homographs get one tag (race, scale, fast) — sense selection is a later lane",
    "slang coinages often have no settled etymology and tag unknown",
  ],
  howToDisable:
    "Turn off the Etymology / strata lens; its coloring, triplet " +
    "suggestions, and profiler disappear entirely.",
  defaultEnabled: false,
  provenance: LAYER_PROVENANCE,
});
