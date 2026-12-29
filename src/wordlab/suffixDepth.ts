// VersoPad suffix depth (wave 22, lane 7) — suffix structure depth
// for the Word Lab. Original logic and hand-authored tables; no
// external assets, datasets, or copied dictionary text.
//
// Division of labor: ./wordFamilies.ts already segments a word into
// stem + prefixes/suffixes (hope + -less + -ness) with confidence,
// opaque-word guards, and irregular forms. This module does not
// re-segment from scratch; it consumes that reading and adds the
// depth a writer actually works with at the end of a word:
//
//   - a suffix catalog: what each ending commonly does (nominalize,
//     make an agent, form an adjective, shrink a noun), what kind
//     of stem it attaches to, what it yields, how productive it
//     still is, which historical layer it tends to come from, how
//     it typically treats stress, and where it sits in a stack;
//   - stacking: inner-to-outer layer order, derivational depth,
//     inflection sitting outermost, and the part-of-speech path a
//     stack walks (noun -> adjective -> noun in hopelessness);
//   - spelling at the seam: silent-e drop, y -> i, consonant
//     doubling, ie -> y, c -> ck, classified from real readings and
//     predicted (as candidates) when building a form from a stem;
//   - honest ambiguity: -er (bigger or singer?), -s, -ing, -ed,
//     -ly, -en and friends keep every candidate reading spelling
//     allows, with a leaning named only when the caller supplies
//     part-of-speech knowledge spelling alone does not have;
//   - suffixoids and combining endings (-ology, -phobia, -cide,
//     -gate, -thon) that wordFamilies deliberately leaves whole,
//     reported as candidates at modest confidence;
//   - passage profiles: how much of a text is suffixed at all,
//     which endings and functions recur, how deep stacks run, and
//     how that texture shifts between segments (verse/chorus,
//     narrator/character) — counted signals with evidence spans.
//
// Descriptive, never prescriptive: a suffix is material to write
// with, not a rank. Nominalized prose is not worse than verbal
// prose, -ize is not more correct than -ise, a closed suffix
// (-th in growth) is not a failed coinage, and an unusual stack is
// a reading to inspect, not an error. This module produces no
// quality verdict and no suggested replacements; suggested forms
// are candidates whose existence it does not claim unless the
// caller's own word list attests them.
//
// Honesty rules, mirroring wordFamilies.ts / registerDepth.ts /
// etymologyDepth.ts:
// - Every segmentation is a candidate reading of present-day
//   spelling, inherited from wordFamilies with its confidence and
//   opaque-word guards. It is never an etymology: -ness in
//   business is not claimed, and king stays whole.
// - Productivity, stratum, and stress in the catalog are typical
//   tendencies of an ending, not facts about a given word. Stress
//   especially cannot be read off spelling; the catalog says what
//   an ending usually does to stress, nothing more.
// - Ambiguous endings are counted under an unresolved function
//   (-er as agentive-or-comparative) rather than guessed into one
//   bucket, unless caller-supplied knowledge resolves them.
// - Profiles state their suffixed and opaque shares, so a handful
//   of endings is never dressed up as the whole text. Most words
//   in most passages carry no suffix this module claims.
// - The caller's own suffix lexicon wins over the built-in catalog
//   ending for ending: the writer's tagging of their own endings
//   (a coined -punk, a house -core) is the authority here.
//
// Scope: English surface forms. Pure functions only: no storage, no
// DOM, no clock, no randomness.
// PRIVACY: same limit as codex.ts — callers must not compute or
// store suffix profiles for locked private documents.

import { clampLimit, cleanWordList, normalizeWord } from "./modes";
import {
  SYNCHRONICALLY_OPAQUE_WORDS,
  analyzeWordMorphology,
  type MorphologyConfidence,
} from "./wordFamilies";

// ---------------------------------------------------------------------------
// Vocabulary of the model
// ---------------------------------------------------------------------------

/** Built-in tables are hand-authored guidance; usage moves. */
export const SUFFIX_TABLES_VERSION = "suffix-depth-1";
export const SUFFIX_TABLES_REVIEW_DUE = "2027-06-29";

/**
 * Inflection changes a word's form (runs, ran, bigger); derivation
 * builds a new word (run -> runner). A few endings do both jobs
 * depending on the word (-er, -en, -ing), and say so.
 */
export type SuffixRole = "inflectional" | "derivational" | "both";

export type SuffixFunction =
  | "nominalization"
  | "abstract-state"
  | "agentive"
  | "patientive"
  | "comparative"
  | "agentive-or-comparative"
  | "adjective-forming"
  | "adverb-forming"
  | "verb-forming"
  | "diminutive"
  | "doctrine-identity"
  | "place-practice"
  | "resemblance-absence"
  | "direction-manner"
  | "inflection"
  | "suffixoid";

export const SUFFIX_FUNCTIONS: readonly SuffixFunction[] = [
  "nominalization", "abstract-state", "agentive", "patientive",
  "comparative", "agentive-or-comparative", "adjective-forming",
  "adverb-forming", "verb-forming", "diminutive", "doctrine-identity",
  "place-practice", "resemblance-absence", "direction-manner",
  "inflection", "suffixoid",
];

export interface SuffixFunctionInfo {
  fn: SuffixFunction;
  label: string;
  description: string;
}

export const SUFFIX_FUNCTION_INFO: readonly SuffixFunctionInfo[] = [
  { fn: "nominalization", label: "Nominalization", description: "Packs an action or process into a noun (development, refusal, organization) — the texture of formal and bureaucratic prose, and a choice, not a fault." },
  { fn: "abstract-state", label: "Abstract state / quality", description: "Names a quality, state, or condition as a noun (darkness, freedom, childhood, sanity)." },
  { fn: "agentive", label: "Agentive (doer)", description: "Names the person or thing that does the action (singer, actor, assistant, musician)." },
  { fn: "patientive", label: "Patientive (receiver)", description: "Names the person on the receiving end (employee, nominee, refugee)." },
  { fn: "comparative", label: "Comparative / superlative", description: "Grades an adjective or adverb (bigger, biggest, sooner)." },
  { fn: "agentive-or-comparative", label: "Agentive or comparative (-er)", description: "Unresolved -er: spelling alone cannot tell a doer (singer) from a comparison (bigger), so profiles count it here rather than guessing." },
  { fn: "adjective-forming", label: "Adjective-forming", description: "Builds a describing word from a noun or verb (rainy, careful, readable, national)." },
  { fn: "adverb-forming", label: "Adverb-forming", description: "Builds a how/when/where word, most often with -ly (slowly, carefully). Some -ly words are adjectives (friendly); context decides." },
  { fn: "verb-forming", label: "Verb-forming", description: "Builds a verb from a noun or adjective (modernize, simplify, widen, activate)." },
  { fn: "diminutive", label: "Diminutive", description: "Shrinks or softens a noun, sometimes with affection, sometimes with a sting (booklet, kitchenette, duckling)." },
  { fn: "doctrine-identity", label: "Doctrine / identity", description: "Names a belief, practice, or the person who holds it (realism, realist, Buddhism)." },
  { fn: "place-practice", label: "Place / practice / collection", description: "Names where something happens, the practice itself, or a collection (bakery, machinery, scenery)." },
  { fn: "resemblance-absence", label: "Resemblance / absence", description: "Says a thing is like something, or lacks it (childlike, hopeless, sugar-free)." },
  { fn: "direction-manner", label: "Direction / manner", description: "Points a word in a direction or manner (homeward, sideways, clockwise)." },
  { fn: "inflection", label: "Inflection", description: "Grammar endings that change form without building a new word: plural and third-person -s, past -ed, ongoing -ing, possessive 's." },
  { fn: "suffixoid", label: "Suffixoid / combining ending", description: "Endings on their way to becoming suffixes, or clipped from whole words (-ology, -phobia, -gate, -thon). Readings are candidates." },
];

/**
 * How freely an ending still builds new words today. "closed"
 * endings survive in existing words but rarely coin new ones
 * (-th: growth, warmth — a new *slowth would be a deliberate joke,
 * which is itself a craft choice).
 */
export type SuffixProductivity = "high" | "medium" | "low" | "closed";

export const SUFFIX_PRODUCTIVITIES: readonly SuffixProductivity[] = [
  "high", "medium", "low", "closed",
];

/**
 * The historical layer an ending typically arrived through. A
 * tendency of the ending, never a claim about a given word, and
 * never a rank: native -ness and Latinate -ity do the same job.
 */
export type SuffixStratum =
  | "native" | "latin" | "greek" | "french" | "mixed" | "modern-coinage";

/**
 * What an ending typically does to word stress: leaves it where it
 * was (darkness), pulls it toward itself (photographic), or takes
 * it (employee). Spelling cannot prove stress; this is tendency.
 */
export type SuffixStress = "neutral" | "shifting" | "attracting" | "unknown";

export type SuffixPos = "noun" | "verb" | "adjective" | "adverb" | "various";

export interface SuffixAmbiguityCandidate {
  /** The candidate reading, e.g. "comparative (bigger)". */
  reading: string;
  /** Why spelling leaves this reading open. */
  reason: string;
}

export interface SuffixCatalogEntry {
  /** Stable id, e.g. "ness", "er", "ology". */
  id: string;
  /** Canonical display form, e.g. "-ness", "'s". */
  display: string;
  /** Other surface spellings of the same ending (-isation). */
  variants: readonly string[];
  role: SuffixRole;
  fn: SuffixFunction;
  /** What the ending commonly contributes, in plain terms. */
  gloss: string;
  /** Kinds of stem it typically attaches to. */
  attachesTo: readonly SuffixPos[];
  /** What the built word typically is ("same" for inflection). */
  yields: SuffixPos | "same";
  productivity: SuffixProductivity;
  stratum: SuffixStratum;
  stress: SuffixStress;
  /**
   * Typical stacking layer: 1 = inner, often Latinate/Greek
   * (-ity, -ic, -ion); 2 = outer derivational, often native and
   * stress-neutral (-ness, -less, -ly); 3 = inflection, outermost.
   * A tendency with famous exceptions (-ibility), not a rule.
   */
  orderClass: 1 | 2 | 3;
  examples: readonly string[];
  /** Words that merely look like they end in this suffix. */
  lookalikes: readonly string[];
  /** Readings spelling cannot decide between, when they exist. */
  ambiguity: readonly SuffixAmbiguityCandidate[];
  /** Spelling behavior at the seam, when it is not plain joining. */
  spellingNote?: string;
}

const AMB = (
  pairs: readonly (readonly [string, string])[],
): SuffixAmbiguityCandidate[] =>
  pairs.map(([reading, reason]) => ({ reading, reason }));

// ---------------------------------------------------------------------------
// The catalog (hand-authored; original wording in every gloss)
// ---------------------------------------------------------------------------

export const SUFFIX_CATALOG: readonly SuffixCatalogEntry[] = [
  // --- Inflection: grammar endings, outermost in any stack ---
  { id: "s", display: "-s", variants: ["-es", "-ies"], role: "inflectional", fn: "inflection",
    gloss: "plural on a noun, or third-person singular on a verb",
    attachesTo: ["noun", "verb"], yields: "same", productivity: "high",
    stratum: "native", stress: "neutral", orderClass: 3,
    examples: ["dogs", "runs", "cities", "watches"],
    lookalikes: ["bus", "news", "series", "chaos"],
    ambiguity: AMB([
      ["plural noun (dogs)", "the same spelling marks both jobs"],
      ["third-person verb (runs)", "only the sentence around it decides"],
    ]),
    spellingNote: "-es after s/x/z/ch/sh (watches); consonant + y becomes -ies (cities)." },
  { id: "possessive-s", display: "'s", variants: ["s'"], role: "inflectional", fn: "inflection",
    gloss: "possession or close association (the writer's desk)",
    attachesTo: ["noun"], yields: "same", productivity: "high",
    stratum: "native", stress: "neutral", orderClass: 3,
    examples: ["writer's", "dog's", "children's"],
    lookalikes: ["it's (a contraction, not possession)"],
    ambiguity: AMB([
      ["possessive (the dog's bowl)", "'s also shortens is/has in contractions"],
      ["contraction (it's raining)", "context, not spelling, decides"],
    ]) },
  { id: "ed", display: "-ed", variants: ["-ied", "-d"], role: "both", fn: "inflection",
    gloss: "past form, and the participle used with have/be or as an adjective",
    attachesTo: ["verb"], yields: "same", productivity: "high",
    stratum: "native", stress: "neutral", orderClass: 3,
    examples: ["walked", "hoped", "tried", "a locked door"],
    lookalikes: ["red", "sacred (the -ed is pronounced and lexical)"],
    ambiguity: AMB([
      ["simple past (she walked)", "one spelling, three jobs"],
      ["participle (has walked, was walked)", "the auxiliaries around it decide"],
      ["adjective (a locked door)", "a participle doing describing work"],
    ]),
    spellingNote: "silent e drops (hoped); consonant + y becomes -ied (tried); short CVC stems double (stopped)." },
  { id: "ing", display: "-ing", variants: ["-ying"], role: "both", fn: "inflection",
    gloss: "ongoing action; also noun-like (the singing) and adjective-like (a singing bird)",
    attachesTo: ["verb"], yields: "same", productivity: "high",
    stratum: "native", stress: "neutral", orderClass: 3,
    examples: ["running", "making", "dying", "the singing"],
    lookalikes: ["king", "thing", "morning", "string"],
    ambiguity: AMB([
      ["progressive verb (is running)", "the same form does noun and adjective work"],
      ["gerund / noun-like (running is hard)", "position in the sentence decides"],
      ["adjective-like (running water)", "position in the sentence decides"],
    ]),
    spellingNote: "silent e drops (making); -ie becomes -y (dying); y stays (trying); short CVC stems double (running)." },
  { id: "est", display: "-est", variants: ["-iest"], role: "inflectional", fn: "comparative",
    gloss: "most: the superlative grade of an adjective or adverb",
    attachesTo: ["adjective", "adverb"], yields: "same", productivity: "high",
    stratum: "native", stress: "neutral", orderClass: 3,
    examples: ["biggest", "happiest", "soonest"],
    lookalikes: ["honest", "forest", "modest"],
    ambiguity: [],
    spellingNote: "consonant + y becomes -iest (happiest); short CVC stems double (biggest)." },
  { id: "ized", display: "-ized", variants: ["-ised"], role: "inflectional", fn: "inflection",
    gloss: "past form of an -ize verb; -ised is the same ending in another variety spelling",
    attachesTo: ["verb"], yields: "same", productivity: "high",
    stratum: "greek", stress: "neutral", orderClass: 3,
    examples: ["organized", "modernised"],
    lookalikes: [], ambiguity: [] },
  { id: "izing", display: "-izing", variants: ["-ising"], role: "inflectional", fn: "inflection",
    gloss: "ongoing form of an -ize verb; -ising is the same ending in another variety spelling",
    attachesTo: ["verb"], yields: "same", productivity: "high",
    stratum: "greek", stress: "neutral", orderClass: 3,
    examples: ["organizing", "modernising"],
    lookalikes: [], ambiguity: [] },

  // --- The unresolved -er, and the agentive family ---
  { id: "er", display: "-er", variants: ["-ier"], role: "both", fn: "agentive-or-comparative",
    gloss: "a person or thing that does (singer), or more (bigger) — spelling alone does not decide",
    attachesTo: ["verb", "adjective"], yields: "various", productivity: "high",
    stratum: "native", stress: "neutral", orderClass: 2,
    examples: ["singer", "bigger", "happier", "toaster"],
    lookalikes: ["mother", "water", "paper", "corner", "dinner"],
    ambiguity: AMB([
      ["agentive (singer, toaster)", "a doer or a tool named by its action"],
      ["comparative (bigger, happier)", "the grade of an adjective"],
    ]),
    spellingNote: "consonant + y becomes -ier (happier); short CVC stems double (bigger)." },
  { id: "or", display: "-or", variants: [], role: "derivational", fn: "agentive",
    gloss: "a person or thing that does, in Latinate vocabulary (actor, sensor)",
    attachesTo: ["verb"], yields: "noun", productivity: "low",
    stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["actor", "editor", "sensor"],
    lookalikes: ["doctor (historically an agent noun, now opaque)", "motor"],
    ambiguity: [] },
  { id: "ian", display: "-ian", variants: ["-an"], role: "derivational", fn: "agentive",
    gloss: "a person connected with a field, place, or person (musician, historian)",
    attachesTo: ["noun"], yields: "noun", productivity: "medium",
    stratum: "latin", stress: "shifting", orderClass: 1,
    examples: ["musician", "historian", "librarian"],
    lookalikes: ["again (no suffix at all)"],
    ambiguity: AMB([
      ["person (a musician)", "-ian also forms adjectives"],
      ["adjective (Victorian dress)", "position in the sentence decides"],
    ]) },
  { id: "ant", display: "-ant", variants: [], role: "derivational", fn: "agentive",
    gloss: "doing or being; often the person doing it (assistant, immigrant)",
    attachesTo: ["verb"], yields: "various", productivity: "low",
    stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["assistant", "immigrant", "defiant"],
    lookalikes: ["elephant", "restaurant (borrowed whole)"],
    ambiguity: AMB([
      ["person (an assistant)", "-ant words swing between noun and adjective"],
      ["adjective (defiant)", "position in the sentence decides"],
    ]) },
  { id: "ent", display: "-ent", variants: [], role: "derivational", fn: "agentive",
    gloss: "doing or being; the -ent twin of -ant in another set of stems (student, different)",
    attachesTo: ["verb"], yields: "various", productivity: "low",
    stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["student", "president", "different"],
    lookalikes: ["moment", "parent (opaque in present-day reading)"],
    ambiguity: AMB([
      ["person (a student)", "-ent words swing between noun and adjective"],
      ["adjective (different)", "position in the sentence decides"],
    ]) },
  { id: "ee", display: "-ee", variants: [], role: "derivational", fn: "patientive",
    gloss: "the person on the receiving end (employee, nominee); occasionally the doer (escapee)",
    attachesTo: ["verb"], yields: "noun", productivity: "medium",
    stratum: "french", stress: "attracting", orderClass: 2,
    examples: ["employee", "nominee", "refugee", "escapee"],
    lookalikes: ["coffee", "tree"],
    ambiguity: AMB([
      ["receiver (employee)", "the usual direction of -ee"],
      ["doer (escapee, standee)", "a smaller set reverses it"],
    ]),
    spellingNote: "silent e drops (employ + -ee keeps both e's by spelling: employee)." },
  { id: "ist", display: "-ist", variants: [], role: "derivational", fn: "doctrine-identity",
    gloss: "a person who does, practices, or believes (artist, realist, cyclist)",
    attachesTo: ["noun", "verb"], yields: "noun", productivity: "high",
    stratum: "greek", stress: "neutral", orderClass: 2,
    examples: ["artist", "realist", "cyclist", "pianist"],
    lookalikes: ["mist", "list", "twist"],
    ambiguity: [] },
  { id: "ism", display: "-ism", variants: [], role: "derivational", fn: "doctrine-identity",
    gloss: "a belief, practice, system, or quality (realism, heroism); also a turn of phrase (witticism)",
    attachesTo: ["noun", "adjective"], yields: "noun", productivity: "high",
    stratum: "greek", stress: "neutral", orderClass: 2,
    examples: ["realism", "heroism", "criticism"],
    lookalikes: ["prism (borrowed whole)"],
    ambiguity: [] },

  // --- Nominalization and abstract state ---
  { id: "ness", display: "-ness", variants: ["-iness"], role: "derivational", fn: "abstract-state",
    gloss: "the quality or state of being (darkness, happiness, hopelessness)",
    attachesTo: ["adjective"], yields: "noun", productivity: "high",
    stratum: "native", stress: "neutral", orderClass: 2,
    examples: ["darkness", "happiness", "kindness", "hopelessness"],
    lookalikes: ["business (the busy-ness reading is historical, not living)"],
    ambiguity: [],
    spellingNote: "consonant + y becomes -iness (happiness)." },
  { id: "ity", display: "-ity", variants: ["-ty"], role: "derivational", fn: "abstract-state",
    gloss: "the quality or state of being, in Latinate vocabulary (sanity, readability)",
    attachesTo: ["adjective"], yields: "noun", productivity: "medium",
    stratum: "latin", stress: "shifting", orderClass: 1,
    examples: ["sanity", "activity", "readability", "curiosity"],
    lookalikes: ["city", "unity (opaque in present-day reading)"],
    ambiguity: [],
    spellingNote: "-able becomes -ibility (readable -> readability); stress usually moves toward the ending." },
  { id: "dom", display: "-dom", variants: [], role: "derivational", fn: "abstract-state",
    gloss: "a state, realm, or condition (freedom, kingdom, boredom); newer coinages name fandoms (stardom)",
    attachesTo: ["noun", "adjective"], yields: "noun", productivity: "medium",
    stratum: "native", stress: "neutral", orderClass: 2,
    examples: ["freedom", "kingdom", "wisdom", "stardom"],
    lookalikes: ["random", "seldom"],
    ambiguity: [] },
  { id: "hood", display: "-hood", variants: [], role: "derivational", fn: "abstract-state",
    gloss: "a state, condition, or community (childhood, neighborhood, sisterhood)",
    attachesTo: ["noun"], yields: "noun", productivity: "low",
    stratum: "native", stress: "neutral", orderClass: 2,
    examples: ["childhood", "neighborhood", "sisterhood"],
    lookalikes: [], ambiguity: [] },
  { id: "ship", display: "-ship", variants: [], role: "derivational", fn: "abstract-state",
    gloss: "a state, role, skill, or relationship (friendship, leadership, craftsmanship)",
    attachesTo: ["noun"], yields: "noun", productivity: "medium",
    stratum: "native", stress: "neutral", orderClass: 2,
    examples: ["friendship", "leadership", "membership"],
    lookalikes: ["worship (historical, opaque now)"],
    ambiguity: [] },
  { id: "th", display: "-th", variants: [], role: "derivational", fn: "abstract-state",
    gloss: "the act or quality of, in a small old set (growth, warmth, length)",
    attachesTo: ["verb", "adjective"], yields: "noun", productivity: "closed",
    stratum: "native", stress: "neutral", orderClass: 2,
    examples: ["growth", "warmth", "length", "truth"],
    lookalikes: ["month", "earth"],
    ambiguity: [] },
  { id: "ment", display: "-ment", variants: [], role: "derivational", fn: "nominalization",
    gloss: "the act, result, or means of (development, agreement, equipment)",
    attachesTo: ["verb"], yields: "noun", productivity: "low",
    stratum: "french", stress: "neutral", orderClass: 2,
    examples: ["development", "agreement", "movement", "judgment"],
    lookalikes: ["moment", "element", "comment", "document"],
    ambiguity: [],
    spellingNote: "silent e sometimes drops (judge -> judgment in one spelling tradition, judgement in another; both live)." },
  { id: "ation", display: "-ation", variants: [], role: "derivational", fn: "nominalization",
    gloss: "the act, process, or result of, often on an -ate or -ize verb (creation, organization)",
    attachesTo: ["verb"], yields: "noun", productivity: "medium",
    stratum: "latin", stress: "shifting", orderClass: 1,
    examples: ["creation", "education", "organization", "hesitation"],
    lookalikes: ["station", "nation (opaque in present-day reading)"],
    ambiguity: [],
    spellingNote: "silent e drops (create -> creation)." },
  { id: "ization", display: "-ization", variants: ["-isation"], role: "derivational", fn: "nominalization",
    gloss: "the act or result of making or becoming; -isation is the same ending in another variety spelling",
    attachesTo: ["verb", "adjective"], yields: "noun", productivity: "high",
    stratum: "greek", stress: "shifting", orderClass: 1,
    examples: ["organization", "modernisation", "globalization"],
    lookalikes: [], ambiguity: [] },
  { id: "ion", display: "-ion", variants: ["-tion", "-sion"], role: "derivational", fn: "nominalization",
    gloss: "the act, process, or result of, on bound Latinate stems (decision, conclusion)",
    attachesTo: ["verb"], yields: "noun", productivity: "low",
    stratum: "latin", stress: "shifting", orderClass: 1,
    examples: ["decision", "conclusion", "expansion"],
    lookalikes: ["lion", "union", "question", "mention"],
    ambiguity: [] },
  { id: "ance", display: "-ance", variants: [], role: "derivational", fn: "nominalization",
    gloss: "a state, quality, or act of (importance, resistance, appearance)",
    attachesTo: ["verb", "adjective"], yields: "noun", productivity: "low",
    stratum: "french", stress: "neutral", orderClass: 1,
    examples: ["importance", "resistance", "appearance"],
    lookalikes: ["dance", "chance (borrowed whole)"],
    ambiguity: [] },
  { id: "ence", display: "-ence", variants: [], role: "derivational", fn: "nominalization",
    gloss: "a state, quality, or act of; the -ence twin of -ance (existence, difference)",
    attachesTo: ["verb", "adjective"], yields: "noun", productivity: "low",
    stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["existence", "difference", "silence"],
    lookalikes: ["sentence", "science (borrowed whole)"],
    ambiguity: [] },
  { id: "age", display: "-age", variants: [], role: "derivational", fn: "nominalization",
    gloss: "an act, result, amount, or collection of (marriage, storage, mileage, baggage)",
    attachesTo: ["verb", "noun"], yields: "noun", productivity: "low",
    stratum: "french", stress: "neutral", orderClass: 1,
    examples: ["marriage", "storage", "mileage", "baggage"],
    lookalikes: ["village", "language", "image"],
    ambiguity: [],
    spellingNote: "silent e drops (store -> storage); marry -> marriage respells y to i." },
  { id: "ure", display: "-ure", variants: [], role: "derivational", fn: "nominalization",
    gloss: "an act, result, or state of, in a small Latinate set (failure, closure, pressure)",
    attachesTo: ["verb"], yields: "noun", productivity: "closed",
    stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["failure", "closure", "pressure", "exposure"],
    lookalikes: ["future", "nature", "picture"],
    ambiguity: [] },
  { id: "ery", display: "-ery", variants: ["-ry"], role: "derivational", fn: "place-practice",
    gloss: "a place, practice, collection, or behavior connected with (bakery, machinery, bravery)",
    attachesTo: ["noun", "verb", "adjective"], yields: "noun", productivity: "medium",
    stratum: "french", stress: "neutral", orderClass: 2,
    examples: ["bakery", "machinery", "scenery", "bravery"],
    lookalikes: ["mystery", "history", "story"],
    ambiguity: [],
    spellingNote: "silent e drops (bake -> bakery)." },

  // --- Adjective- and adverb-forming ---
  { id: "ly", display: "-ly", variants: ["-ily"], role: "derivational", fn: "adverb-forming",
    gloss: "in a … way (slowly, carefully); a smaller set makes adjectives (friendly, lonely)",
    attachesTo: ["adjective", "noun"], yields: "adverb", productivity: "high",
    stratum: "native", stress: "neutral", orderClass: 2,
    examples: ["slowly", "carefully", "happily", "friendly"],
    lookalikes: ["family", "apply", "reply", "early", "only"],
    ambiguity: AMB([
      ["adverb (she spoke slowly)", "the usual job of -ly on an adjective"],
      ["adjective (a friendly voice)", "-ly on a noun often describes instead"],
    ]),
    spellingNote: "consonant + y becomes -ily (happily); true -> truly and whole -> wholly drop the e." },
  { id: "y", display: "-y", variants: [], role: "derivational", fn: "adjective-forming",
    gloss: "having the quality of, full of (rainy, sunny, sleepy); also affectionate noun shortening (doggy)",
    attachesTo: ["noun", "verb"], yields: "adjective", productivity: "high",
    stratum: "native", stress: "neutral", orderClass: 2,
    examples: ["rainy", "sunny", "sleepy", "messy"],
    lookalikes: ["story", "city", "happy (the stem is not happ-)"],
    ambiguity: AMB([
      ["adjective (a rainy day)", "-y also ends plain nouns"],
      ["noun (a story)", "only an attested stem earns the adjective reading here"],
    ]),
    spellingNote: "short CVC stems double (sunny); silent e drops (messy is mess + -y; shady drops e)." },
  { id: "ful", display: "-ful", variants: [], role: "derivational", fn: "adjective-forming",
    gloss: "full of, having (careful, hopeful, beautiful); also a measure (handful)",
    attachesTo: ["noun", "verb"], yields: "adjective", productivity: "high",
    stratum: "native", stress: "neutral", orderClass: 2,
    examples: ["careful", "hopeful", "beautiful", "handful"],
    lookalikes: ["awful (awe + -ful, now its own word)"],
    ambiguity: AMB([
      ["adjective (careful)", "the usual job of -ful"],
      ["measure noun (a handful)", "a container-measure reading"],
    ]),
    spellingNote: "one l, though full has two; beauty -> beautiful respells y to i." },
  { id: "less", display: "-less", variants: [], role: "derivational", fn: "resemblance-absence",
    gloss: "without, lacking (hopeless, careless, speechless)",
    attachesTo: ["noun", "verb"], yields: "adjective", productivity: "high",
    stratum: "native", stress: "neutral", orderClass: 2,
    examples: ["hopeless", "careless", "speechless", "endless"],
    lookalikes: ["unless", "bless"],
    ambiguity: [] },
  { id: "like", display: "-like", variants: [], role: "derivational", fn: "resemblance-absence",
    gloss: "resembling, in the manner of (childlike, dreamlike, businesslike)",
    attachesTo: ["noun"], yields: "adjective", productivity: "high",
    stratum: "native", stress: "neutral", orderClass: 2,
    examples: ["childlike", "dreamlike", "lifelike"],
    lookalikes: [], ambiguity: [] },
  { id: "ish", display: "-ish", variants: [], role: "derivational", fn: "adjective-forming",
    gloss: "somewhat, like, belonging to (greenish, childish, selfish); newer coinages hedge (soonish)",
    attachesTo: ["noun", "adjective"], yields: "adjective", productivity: "high",
    stratum: "native", stress: "neutral", orderClass: 2,
    examples: ["greenish", "childish", "selfish", "soonish"],
    lookalikes: ["fish", "wish"],
    ambiguity: [] },
  { id: "some", display: "-some", variants: [], role: "derivational", fn: "adjective-forming",
    gloss: "having the quality of, tending to, in a small set (lonesome, awesome, troublesome)",
    attachesTo: ["noun", "adjective"], yields: "adjective", productivity: "low",
    stratum: "native", stress: "neutral", orderClass: 2,
    examples: ["lonesome", "awesome", "troublesome", "handsome"],
    lookalikes: [], ambiguity: [] },
  { id: "able", display: "-able", variants: [], role: "derivational", fn: "adjective-forming",
    gloss: "able to be, fit to be (readable, breakable, lovable)",
    attachesTo: ["verb"], yields: "adjective", productivity: "high",
    stratum: "french", stress: "neutral", orderClass: 2,
    examples: ["readable", "breakable", "lovable", "washable"],
    lookalikes: ["table", "cable", "able itself"],
    ambiguity: [],
    spellingNote: "silent e usually drops (love -> lovable, also spelled loveable); -able becomes -ibility before -ity." },
  { id: "ible", display: "-ible", variants: [], role: "derivational", fn: "adjective-forming",
    gloss: "able to be, fit to be, on bound Latinate stems (visible, possible, edible)",
    attachesTo: ["verb"], yields: "adjective", productivity: "low",
    stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["visible", "possible", "edible", "flexible"],
    lookalikes: [], ambiguity: [] },
  { id: "ous", display: "-ous", variants: [], role: "derivational", fn: "adjective-forming",
    gloss: "full of, having (dangerous, famous, nervous)",
    attachesTo: ["noun"], yields: "adjective", productivity: "medium",
    stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["dangerous", "famous", "nervous", "joyous"],
    lookalikes: ["house (no suffix; the letters mislead)"],
    ambiguity: [],
    spellingNote: "silent e drops (fame -> famous); glory -> glorious respells y to i." },
  { id: "ive", display: "-ive", variants: [], role: "derivational", fn: "adjective-forming",
    gloss: "having the nature or tendency of (active, creative, protective)",
    attachesTo: ["verb"], yields: "adjective", productivity: "low",
    stratum: "latin", stress: "shifting", orderClass: 1,
    examples: ["active", "creative", "protective", "sensitive"],
    lookalikes: ["alive", "arrive"],
    ambiguity: AMB([
      ["adjective (creative work)", "-ive words also stand as nouns"],
      ["noun (a detective, an executive)", "position in the sentence decides"],
    ]),
    spellingNote: "silent e drops (create -> creative)." },
  { id: "al", display: "-al", variants: [], role: "derivational", fn: "adjective-forming",
    gloss: "connected with, of the nature of (national, musical); a smaller set names acts (refusal, arrival)",
    attachesTo: ["noun", "verb"], yields: "adjective", productivity: "medium",
    stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["national", "musical", "refusal", "arrival"],
    lookalikes: ["animal", "capital", "final"],
    ambiguity: AMB([
      ["adjective (national anthem)", "the usual job of -al"],
      ["act noun (a refusal)", "a smaller noun-forming set"],
    ]) },
  { id: "ic", display: "-ic", variants: ["-ical"], role: "derivational", fn: "adjective-forming",
    gloss: "connected with, of the nature of (poetic, historic, photographic)",
    attachesTo: ["noun"], yields: "adjective", productivity: "medium",
    stratum: "greek", stress: "shifting", orderClass: 1,
    examples: ["poetic", "historic", "photographic", "musical"],
    lookalikes: ["music", "basic (opaque in present-day reading)"],
    ambiguity: [],
    spellingNote: "stress usually lands just before -ic (pho-to-GRAPH-ic)." },
  { id: "ary", display: "-ary", variants: [], role: "derivational", fn: "adjective-forming",
    gloss: "connected with (imaginary, customary); also a place or person (library, secretary)",
    attachesTo: ["noun", "verb"], yields: "various", productivity: "low",
    stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["imaginary", "customary", "library", "secretary"],
    lookalikes: ["necessary", "ordinary"],
    ambiguity: AMB([
      ["adjective (imaginary friend)", "-ary also names places and people"],
      ["noun (a library, a secretary)", "position in the sentence decides"],
    ]) },
  { id: "proof", display: "-proof", variants: [], role: "derivational", fn: "adjective-forming",
    gloss: "resistant to, protected against (waterproof, foolproof, future-proof)",
    attachesTo: ["noun"], yields: "adjective", productivity: "medium",
    stratum: "mixed", stress: "neutral", orderClass: 2,
    examples: ["waterproof", "foolproof", "soundproof"],
    lookalikes: [], ambiguity: [] },
  { id: "free", display: "-free", variants: [], role: "derivational", fn: "resemblance-absence",
    gloss: "without, free of (sugar-free, carefree, duty-free)",
    attachesTo: ["noun"], yields: "adjective", productivity: "medium",
    stratum: "native", stress: "neutral", orderClass: 2,
    examples: ["sugar-free", "carefree", "duty-free"],
    lookalikes: [], ambiguity: [] },
  { id: "wide", display: "-wide", variants: [], role: "derivational", fn: "adjective-forming",
    gloss: "across the whole of (nationwide, worldwide, citywide)",
    attachesTo: ["noun"], yields: "various", productivity: "medium",
    stratum: "native", stress: "neutral", orderClass: 2,
    examples: ["nationwide", "worldwide", "citywide"],
    lookalikes: [], ambiguity: [] },
  { id: "long", display: "-long", variants: [], role: "derivational", fn: "adjective-forming",
    gloss: "lasting the whole of (lifelong, daylong, nightlong)",
    attachesTo: ["noun"], yields: "various", productivity: "low",
    stratum: "native", stress: "neutral", orderClass: 2,
    examples: ["lifelong", "daylong", "nightlong"],
    lookalikes: [], ambiguity: [] },
  { id: "wise", display: "-wise", variants: [], role: "derivational", fn: "direction-manner",
    gloss: "in the manner or direction of (clockwise, likewise); newer coinages mean as for (moneywise)",
    attachesTo: ["noun"], yields: "various", productivity: "medium",
    stratum: "native", stress: "neutral", orderClass: 2,
    examples: ["clockwise", "likewise", "otherwise", "moneywise"],
    lookalikes: [], ambiguity: [] },
  { id: "ward", display: "-ward", variants: ["-wards"], role: "derivational", fn: "direction-manner",
    gloss: "in the direction of (homeward, backward, skywards)",
    attachesTo: ["noun", "adverb"], yields: "various", productivity: "low",
    stratum: "native", stress: "neutral", orderClass: 2,
    examples: ["homeward", "backward", "skywards", "inward"],
    lookalikes: ["awkward (historical, opaque now)", "coward"],
    ambiguity: [] },
  { id: "ways", display: "-ways", variants: [], role: "derivational", fn: "direction-manner",
    gloss: "in a direction or manner (sideways, lengthways)",
    attachesTo: ["noun"], yields: "adverb", productivity: "low",
    stratum: "native", stress: "neutral", orderClass: 2,
    examples: ["sideways", "lengthways", "edgeways"],
    lookalikes: ["always (opaque in present-day reading)"],
    ambiguity: [] },
  { id: "fold", display: "-fold", variants: [], role: "derivational", fn: "adjective-forming",
    gloss: "times as many, in so many parts (twofold, manifold)",
    attachesTo: ["various"], yields: "various", productivity: "low",
    stratum: "native", stress: "neutral", orderClass: 2,
    examples: ["twofold", "threefold", "manifold"],
    lookalikes: [], ambiguity: [] },

  // --- Verb-forming ---
  { id: "ize", display: "-ize", variants: ["-ise"], role: "derivational", fn: "verb-forming",
    gloss: "to make, become, or treat as (modernize, organize); -ise is the same ending in another variety spelling",
    attachesTo: ["noun", "adjective"], yields: "verb", productivity: "high",
    stratum: "greek", stress: "neutral", orderClass: 1,
    examples: ["modernize", "organize", "minimise", "symbolize"],
    lookalikes: ["surprise", "exercise", "promise (the -ise is not this suffix)"],
    ambiguity: [] },
  { id: "ify", display: "-ify", variants: [], role: "derivational", fn: "verb-forming",
    gloss: "to make or become (simplify, beautify, clarify)",
    attachesTo: ["noun", "adjective"], yields: "verb", productivity: "medium",
    stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["simplify", "beautify", "clarify", "identify"],
    lookalikes: [],
    ambiguity: [],
    spellingNote: "stems respell (beauty -> beautify, simple -> simplify)." },
  { id: "ate", display: "-ate", variants: [], role: "derivational", fn: "verb-forming",
    gloss: "to make, do, or become, in Latinate vocabulary (activate, concentrate); also adjective/noun in a twin set (separate, graduate)",
    attachesTo: ["noun", "adjective"], yields: "verb", productivity: "low",
    stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["activate", "concentrate", "separate", "graduate"],
    lookalikes: ["private", "chocolate", "climate"],
    ambiguity: AMB([
      ["verb (to separate)", "pronounced with a full final vowel"],
      ["adjective or noun (separate rooms, a graduate)", "pronounced reduced; spelling does not show it"],
    ]) },
  { id: "en", display: "-en", variants: [], role: "both", fn: "verb-forming",
    gloss: "to make or become (widen, darken, strengthen); also a participle ending (broken, written)",
    attachesTo: ["adjective", "noun"], yields: "verb", productivity: "low",
    stratum: "native", stress: "neutral", orderClass: 2,
    examples: ["widen", "darken", "strengthen", "broken"],
    lookalikes: ["garden", "often", "listen", "children (irregular plural)"],
    ambiguity: AMB([
      ["verb-forming (widen the road)", "the derivational job"],
      ["participle (a broken window)", "the inflectional job, often irregular"],
    ]),
    spellingNote: "silent e drops (wide -> widen)." },

  // --- Diminutives ---
  { id: "let", display: "-let", variants: [], role: "derivational", fn: "diminutive",
    gloss: "a small one (booklet, piglet, starlet)",
    attachesTo: ["noun"], yields: "noun", productivity: "low",
    stratum: "french", stress: "neutral", orderClass: 2,
    examples: ["booklet", "piglet", "leaflet"],
    lookalikes: ["violet", "bracelet (borrowed whole)"],
    ambiguity: [] },
  { id: "ette", display: "-ette", variants: [], role: "derivational", fn: "diminutive",
    gloss: "a small one (kitchenette, cigarette); an older set marked feminine roles (usherette)",
    attachesTo: ["noun"], yields: "noun", productivity: "low",
    stratum: "french", stress: "attracting", orderClass: 2,
    examples: ["kitchenette", "cigarette", "statuette"],
    lookalikes: [], ambiguity: [] },
  { id: "ling", display: "-ling", variants: [], role: "derivational", fn: "diminutive",
    gloss: "a small or young one (duckling, sapling); sometimes a sting (hireling, weakling)",
    attachesTo: ["noun", "adjective"], yields: "noun", productivity: "low",
    stratum: "native", stress: "neutral", orderClass: 2,
    examples: ["duckling", "sapling", "hireling", "weakling"],
    lookalikes: ["sibling", "darling"],
    ambiguity: [] },

  // --- Suffixoids: combining endings and clipped-word endings ---
  { id: "ology", display: "-ology", variants: ["-logy"], role: "derivational", fn: "suffixoid",
    gloss: "the study of (biology, geology); newer coinages play with it (mixology)",
    attachesTo: ["noun"], yields: "noun", productivity: "medium",
    stratum: "greek", stress: "shifting", orderClass: 1,
    examples: ["biology", "geology", "psychology", "mixology"],
    lookalikes: ["apology (a different history wearing the same letters)"],
    ambiguity: [] },
  { id: "ologist", display: "-ologist", variants: [], role: "derivational", fn: "suffixoid",
    gloss: "a person who studies (biologist, geologist)",
    attachesTo: ["noun"], yields: "noun", productivity: "medium",
    stratum: "greek", stress: "shifting", orderClass: 1,
    examples: ["biologist", "geologist", "psychologist"],
    lookalikes: [], ambiguity: [] },
  { id: "phobia", display: "-phobia", variants: [], role: "derivational", fn: "suffixoid",
    gloss: "fear or aversion (claustrophobia, arachnophobia)",
    attachesTo: ["noun"], yields: "noun", productivity: "medium",
    stratum: "greek", stress: "shifting", orderClass: 1,
    examples: ["claustrophobia", "arachnophobia"],
    lookalikes: [], ambiguity: [] },
  { id: "phobe", display: "-phobe", variants: [], role: "derivational", fn: "suffixoid",
    gloss: "a person who fears or avoids (claustrophobe)",
    attachesTo: ["noun"], yields: "noun", productivity: "low",
    stratum: "greek", stress: "neutral", orderClass: 1,
    examples: ["claustrophobe", "technophobe"],
    lookalikes: [], ambiguity: [] },
  { id: "cide", display: "-cide", variants: [], role: "derivational", fn: "suffixoid",
    gloss: "killing, or a killer of (homicide, pesticide, regicide)",
    attachesTo: ["noun"], yields: "noun", productivity: "low",
    stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["homicide", "pesticide", "regicide"],
    lookalikes: ["decide", "coincide (a different Latin root)"],
    ambiguity: AMB([
      ["the act (homicide)", "one spelling for act and agent"],
      ["the agent or substance (pesticide)", "context decides"],
    ]) },
  { id: "vore", display: "-vore", variants: ["-vorous"], role: "derivational", fn: "suffixoid",
    gloss: "an eater of (carnivore, herbivore); -vorous makes the adjective",
    attachesTo: ["noun"], yields: "noun", productivity: "low",
    stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["carnivore", "herbivore", "omnivorous"],
    lookalikes: [], ambiguity: [] },
  { id: "aholic", display: "-aholic", variants: ["-oholic", "-holic"], role: "derivational", fn: "suffixoid",
    gloss: "a person hooked on something, clipped from alcoholic (workaholic, shopaholic)",
    attachesTo: ["noun", "verb"], yields: "noun", productivity: "medium",
    stratum: "modern-coinage", stress: "shifting", orderClass: 2,
    examples: ["workaholic", "shopaholic", "chocoholic"],
    lookalikes: [], ambiguity: [] },
  { id: "gate", display: "-gate", variants: [], role: "derivational", fn: "suffixoid",
    gloss: "a scandal, clipped from Watergate (floodgate is a gate; the scandal sense is the coinage)",
    attachesTo: ["noun"], yields: "noun", productivity: "medium",
    stratum: "modern-coinage", stress: "neutral", orderClass: 2,
    examples: ["Watergate (the source)", "a made-up scandalgate"],
    lookalikes: ["navigate", "delegate", "floodgate (a real gate)"],
    ambiguity: AMB([
      ["scandal coinage", "only context tells a scandal from a gate"],
      ["ordinary compound (floodgate)", "the literal reading"],
    ]) },
  { id: "thon", display: "-thon", variants: [], role: "derivational", fn: "suffixoid",
    gloss: "a long endurance event, clipped from marathon (walkathon, telethon)",
    attachesTo: ["noun", "verb"], yields: "noun", productivity: "medium",
    stratum: "modern-coinage", stress: "neutral", orderClass: 2,
    examples: ["walkathon", "telethon", "readathon"],
    lookalikes: ["marathon itself (the source, not a coinage)"],
    ambiguity: [] },
  { id: "scape", display: "-scape", variants: [], role: "derivational", fn: "suffixoid",
    gloss: "a scene or view, clipped from landscape (cityscape, soundscape, dreamscape)",
    attachesTo: ["noun"], yields: "noun", productivity: "medium",
    stratum: "modern-coinage", stress: "neutral", orderClass: 2,
    examples: ["cityscape", "soundscape", "dreamscape"],
    lookalikes: ["escape", "landscape itself (the source)"],
    ambiguity: [] },
  { id: "ware", display: "-ware", variants: [], role: "derivational", fn: "suffixoid",
    gloss: "goods or tools of a kind (software, hardware, kitchenware)",
    attachesTo: ["noun", "adjective"], yields: "noun", productivity: "medium",
    stratum: "native", stress: "neutral", orderClass: 2,
    examples: ["software", "hardware", "kitchenware", "glassware"],
    lookalikes: ["beware", "aware"],
    ambiguity: [] },
  { id: "craft", display: "-craft", variants: [], role: "derivational", fn: "suffixoid",
    gloss: "a skill, art, or vessel (witchcraft, stagecraft, aircraft)",
    attachesTo: ["noun"], yields: "noun", productivity: "low",
    stratum: "native", stress: "neutral", orderClass: 2,
    examples: ["witchcraft", "stagecraft", "aircraft"],
    lookalikes: [], ambiguity: [] },
  { id: "core", display: "-core", variants: [], role: "derivational", fn: "suffixoid",
    gloss: "an aesthetic or genre built around a theme, clipped from hardcore (cottagecore, normcore)",
    attachesTo: ["noun"], yields: "various", productivity: "medium",
    stratum: "modern-coinage", stress: "neutral", orderClass: 2,
    examples: ["cottagecore", "normcore", "hardcore"],
    lookalikes: ["encore", "score", "apple core"],
    ambiguity: [] },
  { id: "punk", display: "-punk", variants: [], role: "derivational", fn: "suffixoid",
    gloss: "a genre or aesthetic, clipped from cyberpunk (steampunk, solarpunk)",
    attachesTo: ["noun"], yields: "various", productivity: "medium",
    stratum: "modern-coinage", stress: "neutral", orderClass: 2,
    examples: ["steampunk", "solarpunk", "cyberpunk"],
    lookalikes: [], ambiguity: [] },
  { id: "speak", display: "-speak", variants: [], role: "derivational", fn: "suffixoid",
    gloss: "the jargon of a group, clipped from Orwell's Newspeak (sportspeak, adspeak)",
    attachesTo: ["noun"], yields: "noun", productivity: "low",
    stratum: "modern-coinage", stress: "neutral", orderClass: 2,
    examples: ["Newspeak (the source)", "sportspeak"],
    lookalikes: [], ambiguity: [] },
];

const CATALOG_BY_DISPLAY = new Map<string, SuffixCatalogEntry>();
for (const entry of SUFFIX_CATALOG) {
  CATALOG_BY_DISPLAY.set(entry.display, entry);
  for (const variant of entry.variants) {
    if (!CATALOG_BY_DISPLAY.has(variant)) {
      CATALOG_BY_DISPLAY.set(variant, entry);
    }
  }
}
const CATALOG_BY_ID = new Map(SUFFIX_CATALOG.map((e) => [e.id, e]));

/** Normalize an ending to display form: "ness" -> "-ness", "'s" stays. */
export function normalizeSuffixDisplay(raw: string): string {
  const cleaned = raw.trim().toLowerCase().replace(/’/g, "'");
  if (!cleaned) return "";
  if (cleaned === "'s" || cleaned === "s'") return "'s";
  const bare = cleaned.replace(/^-+/, "").replace(/[^a-z]/g, "");
  return bare ? `-${bare}` : "";
}

/** Catalog entry for a display form, variant, or id; undefined if none. */
export function suffixCatalogEntry(
  displayOrId: string,
): SuffixCatalogEntry | undefined {
  const byDisplay = CATALOG_BY_DISPLAY.get(normalizeSuffixDisplay(displayOrId));
  if (byDisplay) return byDisplay;
  return CATALOG_BY_ID.get(displayOrId.trim().toLowerCase());
}

/** Every catalog entry whose typical function is `fn`, catalog order. */
export function suffixesByFunction(
  fn: SuffixFunction,
): SuffixCatalogEntry[] {
  return SUFFIX_CATALOG.filter((e) => e.fn === fn);
}

/** Every catalog entry at a productivity level, catalog order. */
export function suffixesByProductivity(
  productivity: SuffixProductivity,
): SuffixCatalogEntry[] {
  return SUFFIX_CATALOG.filter((e) => e.productivity === productivity);
}

// ---------------------------------------------------------------------------
// Caller lexicon: the writer's own endings win over the catalog
// ---------------------------------------------------------------------------

export interface SuffixLexiconEntry {
  /** Ending in display form or bare ("-punk" or "punk"). */
  display: string;
  gloss?: string;
  fn?: SuffixFunction;
  productivity?: SuffixProductivity;
  note?: string;
}

const FUNCTION_SET = new Set<string>(SUFFIX_FUNCTIONS);
const PRODUCTIVITY_SET = new Set<string>(SUFFIX_PRODUCTIVITIES);

function cleanText(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.trim().replace(/\s+/g, " ").slice(0, max);
  return text || undefined;
}

/**
 * Validate untrusted caller lexicon data (saved endings, imported
 * glossaries). Invalid entries drop out; a repeated ending keeps
 * its last definition. Capped at 500 entries.
 */
export function sanitizeSuffixLexicon(raw: unknown): SuffixLexiconEntry[] {
  if (!Array.isArray(raw)) return [];
  const byDisplay = new Map<string, SuffixLexiconEntry>();
  for (const item of raw.slice(0, 2000)) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const display =
      typeof record.display === "string"
        ? normalizeSuffixDisplay(record.display)
        : "";
    if (!display || display === "-") continue;
    const entry: SuffixLexiconEntry = { display };
    const gloss = cleanText(record.gloss, 240);
    if (gloss) entry.gloss = gloss;
    if (typeof record.fn === "string" && FUNCTION_SET.has(record.fn)) {
      entry.fn = record.fn as SuffixFunction;
    }
    if (
      typeof record.productivity === "string" &&
      PRODUCTIVITY_SET.has(record.productivity)
    ) {
      entry.productivity = record.productivity as SuffixProductivity;
    }
    const note = cleanText(record.note, 240);
    if (note) entry.note = note;
    byDisplay.set(display, entry);
    if (byDisplay.size >= 500) break;
  }
  return [...byDisplay.values()];
}

// ---------------------------------------------------------------------------
// Spelling at the seam
// ---------------------------------------------------------------------------

export type SpellingAdjustmentKind =
  | "none"
  | "silent-e-drop"
  | "silent-e-kept"
  | "y-to-i"
  | "y-kept"
  | "ie-to-y"
  | "consonant-doubling"
  | "c-to-ck"
  | "es-insertion"
  | "ble-to-bil"
  | "l-doubling"
  | "stem-respelling"
  | "other";

/** Classify a wordFamilies adjustment string ("y → i before -ness"). */
export function classifySpellingAdjustment(
  text: string,
): SpellingAdjustmentKind {
  const t = text.toLowerCase();
  if (t.includes("y → i") || t.includes("y -> i")) return "y-to-i";
  if (t.includes("ie → y") || t.includes("ie -> y")) return "ie-to-y";
  if (t.includes("y kept")) return "y-kept";
  if (t.includes("silent e dropped")) return "silent-e-drop";
  if (t.includes("silent e kept")) return "silent-e-kept";
  if (t.includes("-ble → -bil") || t.includes("ble -> bil")) return "ble-to-bil";
  if (t.includes("l doubled")) return "l-doubling";
  if (t.includes("doubled")) return "consonant-doubling";
  if (t.includes("respell")) return "stem-respelling";
  if (t.includes("-er stem")) return "stem-respelling";
  return "other";
}

export interface SuffixSpellingPrediction {
  stem: string;
  /** Display form of the ending, e.g. "-ing". */
  suffix: string;
  /** Candidate joined form. A spelling candidate, not a word claim. */
  form: string;
  adjustment: SpellingAdjustmentKind;
  note: string;
}

const KEEP_E_BEFORE_ING = new Set(["dye", "singe", "tinge", "see", "flee", "knee"]);
const DROP_E_BEFORE_LY = new Map([
  ["true", "truly"], ["whole", "wholly"], ["awe", "awfully"],
]);
const AWKWARD_O_PLURALS = new Set(["photo", "piano", "halo", "solo", "logo"]);

/**
 * Predict how a stem and ending join in spelling: make + -ing ->
 * making, happy + -ness -> happiness, stop + -ed -> stopped.
 * The result is a candidate spelling, never a claim the built word
 * exists or is wanted. Stress, which spelling cannot show, decides
 * some doubling (permit -> permitted, visit -> visited), so
 * multi-syllable stems are left undoubled and the note says why.
 */
export function predictSuffixSpelling(
  stemInput: string,
  suffixInput: string,
): SuffixSpellingPrediction | null {
  const stem = normalizeWord(stemInput).replace(/’/g, "'");
  const display = normalizeSuffixDisplay(suffixInput);
  if (!/^[a-z]+$/.test(stem) || !display || display === "'s") return null;
  const bare = display.slice(1);
  const done = (
    form: string,
    adjustment: SpellingAdjustmentKind,
    note: string,
  ): SuffixSpellingPrediction => ({ stem, suffix: display, form, adjustment, note });
  const vowelInitial = /^[aeiou]/.test(bare);

  // -ie -> -y before -ing (die -> dying), and only there.
  if (bare === "ing" && stem.endsWith("ie")) {
    return done(`${stem.slice(0, -2)}ying`, "ie-to-y",
      "final -ie becomes -y before -ing, so the word does not end in -iing.");
  }
  // c -> ck before a vowel ending keeps the hard c (panic -> panicking).
  if (vowelInitial && stem.endsWith("c")) {
    return done(`${stem}k${bare}`, "c-to-ck",
      "a k is added so the c stays hard before the vowel ending.");
  }
  // Plural / third-person -s: -es after hissing endings and some -o.
  if (bare === "s" || bare === "es") {
    if (/[^aeiou]y$/.test(stem)) {
      return done(`${stem.slice(0, -1)}ies`, "y-to-i",
        "consonant + y becomes -ies.");
    }
    if (/(?:s|x|z|ch|sh)$/.test(stem)) {
      return done(`${stem}es`, "es-insertion",
        "-es after a hissing ending, so the ending can be heard.");
    }
    if (/[^aeiou]o$/.test(stem) && !AWKWARD_O_PLURALS.has(stem)) {
      return done(`${stem}es`, "es-insertion",
        "many consonant + o words take -es (heroes); some take plain -s (photos), so this is a candidate.");
    }
    return done(`${stem}s`, "none", "plain -s joins directly.");
  }
  // Consonant + y: y -> i except before -ing, where y stays.
  if (/[^aeiou]y$/.test(stem)) {
    if (bare === "ing") {
      return done(`${stem}ing`, "y-kept",
        "y stays before -ing (trying), avoiding a double i.");
    }
    if (bare.startsWith("i")) {
      return done(`${stem}${bare}`, "y-kept",
        "y stays before an i-initial ending in this candidate spelling.");
    }
    return done(`${stem.slice(0, -1)}i${bare}`, "y-to-i",
      "consonant + y becomes i before the ending (happiness, happily).");
  }
  // Silent e: drops before a vowel ending, stays before a consonant.
  if (stem.endsWith("e") && !stem.endsWith("ee")) {
    if (bare === "ly" && DROP_E_BEFORE_LY.has(stem)) {
      return done(DROP_E_BEFORE_LY.get(stem)!, "silent-e-drop",
        "one of the few stems that drop e before -ly (truly, wholly).");
    }
    if (bare === "ful" && stem === "awe") {
      return done("awful", "silent-e-drop",
        "awe + -ful is spelled awful; the awe reading is historical now.");
    }
    if (vowelInitial) {
      if (bare === "ing" && KEEP_E_BEFORE_ING.has(stem)) {
        return done(`${stem}ing`, "silent-e-kept",
          "e stays here so the word is not confused with another (dyeing, not dying).");
      }
      return done(`${stem.slice(0, -1)}${bare}`, "silent-e-drop",
        "silent e drops before a vowel-initial ending (making, hoped).");
    }
    return done(`${stem}${bare}`, "silent-e-kept",
      "silent e stays before a consonant-initial ending (hopeless, lately).");
  }
  if (stem.endsWith("ee") && vowelInitial) {
    return done(`${stem}${bare}`, "silent-e-kept",
      "double e stays before the ending (seeing).");
  }
  // Consonant doubling: one vowel group, CVC, vowel-initial ending.
  const vowelGroups = stem.match(/[aeiou]+/g)?.length ?? 0;
  if (
    vowelInitial &&
    vowelGroups === 1 &&
    /[^aeiou][aeiou][^aeiouwxy]$/.test(stem)
  ) {
    return done(`${stem}${stem.slice(-1)}${bare}`, "consonant-doubling",
      "the final consonant doubles after a short vowel (stopped, bigger).");
  }
  if (vowelInitial && vowelGroups > 1 && /[^aeiou][aeiou][^aeiouwxy]$/.test(stem)) {
    return done(`${stem}${bare}`, "none",
      "no doubling predicted: in longer stems doubling follows stress (permitted, but visited), which spelling alone cannot show.");
  }
  return done(`${stem}${bare}`, "none", "the ending joins the stem directly.");
}

// ---------------------------------------------------------------------------
// Single-word suffix reading
// ---------------------------------------------------------------------------

export interface SuffixOptions {
  /**
   * Words the caller knows exist. Attested stems raise confidence
   * in the inherited segmentation and unlock -y adjective readings;
   * absence never proves a form is not a word.
   */
  knownWords?: readonly string[];
  /** Writer-tagged endings; win over the catalog ending for ending. */
  lexicon?: readonly SuffixLexiconEntry[];
  /**
   * The word's part of speech in its sentence, when the caller
   * knows it. Resolves -s / -ing / -ly leanings spelling cannot.
   */
  partOfSpeech?: SuffixPos;
  /** Stems the caller knows are adjectives; resolves -er (bigger). */
  knownAdjectives?: readonly string[];
  /** Stems the caller knows are verbs; resolves -er (singer). */
  knownVerbs?: readonly string[];
}

export interface SuffixLayer {
  /** Display form as found, e.g. "-isation", "-ness". */
  display: string;
  /** Catalog canonical form when a variant was found, e.g. "-ization". */
  canonicalDisplay: string;
  /** Surface letters as they appear in the word. */
  surface: string;
  role: SuffixRole;
  fn: SuffixFunction;
  gloss: string;
  productivity: SuffixProductivity;
  stratum: SuffixStratum;
  stress: SuffixStress;
  orderClass: 1 | 2 | 3;
  attachesTo: readonly SuffixPos[];
  yields: SuffixPos | "same";
  /** Spelling adjustment at this layer's seam, when one applies. */
  adjustment?: string;
  adjustmentKind?: SpellingAdjustmentKind;
  ambiguity: readonly SuffixAmbiguityCandidate[];
  source: "catalog" | "caller" | "suffixoid" | "morphology";
  /** 0 = innermost (closest to the stem). */
  position: number;
}

export interface SuffixAmbiguityReading {
  display: string;
  candidates: SuffixAmbiguityCandidate[];
  /**
   * The candidate caller knowledge points to, or null when spelling
   * is all we have and every candidate stays open.
   */
  leaning: string | null;
  leaningReason?: string;
}

export interface SuffixReading {
  word: string;
  /** Stem the reading groups under (happy for happiness). */
  stem: string;
  /** "hope + -less + -ness"; the word itself when no suffix is claimed. */
  label: string;
  /** Layers inner -> outer. Empty when no suffix is claimed. */
  layers: SuffixLayer[];
  hasSuffix: boolean;
  /** Total suffix layers in the stack. */
  stackingDepth: number;
  derivationalDepth: number;
  inflectionCount: number;
  innermost: SuffixLayer | null;
  outermost: SuffixLayer | null;
  /** "-less>-ness", or "" when no suffix is claimed. */
  signature: string;
  /**
   * Candidate part-of-speech path: stem candidates, then what each
   * layer yields (["noun/verb", "adjective", "noun"]).
   */
  posPath: string[];
  adjustments: { kind: SpellingAdjustmentKind; text: string }[];
  ambiguities: SuffixAmbiguityReading[];
  /** Descriptive notes on stack order; never error language. */
  orderNotes: string[];
  confidence: MorphologyConfidence;
  /** True when no living suffix is claimed (king, uncle, story). */
  opaque: boolean;
  /** True for listed irregular forms (children, went, better). */
  irregular: boolean;
  notes: string[];
}

const OPAQUE_SET = new Set(SYNCHRONICALLY_OPAQUE_WORDS);

/**
 * Words this module leaves whole beyond the wordFamilies guard
 * list: false -ness (business), false -ology (apology), the
 * source words suffixoids were clipped from (marathon, landscape,
 * Watergate), and historical -ship (worship).
 */
export const SUFFIX_OPAQUE_WORDS: readonly string[] = [
  "business", "apology", "marathon", "landscape", "worship",
  "watergate", "floodgate",
];
const SUFFIX_OPAQUE_SET = new Set(SUFFIX_OPAQUE_WORDS);

/** Directional -ways stems; pathways/hallways keep their plural -s. */
const WAYS_STEMS = new Set(["side", "length", "edge", "width", "cross"]);

/**
 * Suffixoid patterns wordFamilies leaves whole, longest first.
 * minStem guards lookalikes (beware, encore, navigate via -ate).
 */
const SUFFIXOID_PATTERNS: readonly {
  pattern: string; display: string; minStem: number;
  confidence: MorphologyConfidence;
}[] = [
  { pattern: "ologist", display: "-ologist", minStem: 2, confidence: "medium" },
  { pattern: "aholic", display: "-aholic", minStem: 3, confidence: "medium" },
  { pattern: "oholic", display: "-aholic", minStem: 3, confidence: "medium" },
  { pattern: "phobia", display: "-phobia", minStem: 3, confidence: "medium" },
  { pattern: "ology", display: "-ology", minStem: 2, confidence: "medium" },
  { pattern: "phobe", display: "-phobe", minStem: 3, confidence: "medium" },
  { pattern: "vorous", display: "-vore", minStem: 3, confidence: "medium" },
  { pattern: "scape", display: "-scape", minStem: 3, confidence: "medium" },
  { pattern: "craft", display: "-craft", minStem: 3, confidence: "medium" },
  { pattern: "speak", display: "-speak", minStem: 3, confidence: "low" },
  { pattern: "cide", display: "-cide", minStem: 3, confidence: "medium" },
  { pattern: "vore", display: "-vore", minStem: 3, confidence: "medium" },
  { pattern: "thon", display: "-thon", minStem: 3, confidence: "low" },
  { pattern: "ware", display: "-ware", minStem: 3, confidence: "medium" },
  { pattern: "core", display: "-core", minStem: 4, confidence: "low" },
  { pattern: "punk", display: "-punk", minStem: 3, confidence: "low" },
  { pattern: "gate", display: "-gate", minStem: 4, confidence: "low" },
  { pattern: "ways", display: "-ways", minStem: 3, confidence: "medium" },
  { pattern: "fold", display: "-fold", minStem: 3, confidence: "medium" },
];

function layerFromCatalog(
  display: string,
  surface: string,
  entry: SuffixCatalogEntry,
  caller: SuffixLexiconEntry | undefined,
  source: SuffixLayer["source"],
): SuffixLayer {
  return {
    display,
    canonicalDisplay: entry.display,
    surface,
    role: entry.role,
    fn: caller?.fn ?? entry.fn,
    gloss: caller?.gloss ?? caller?.note ?? entry.gloss,
    productivity: caller?.productivity ?? entry.productivity,
    stratum: entry.stratum,
    stress: entry.stress,
    orderClass: entry.orderClass,
    attachesTo: entry.attachesTo,
    yields: entry.yields,
    ambiguity: entry.ambiguity,
    source: caller ? "caller" : source,
    position: 0,
  };
}

function fallbackLayer(
  display: string,
  surface: string,
  gloss: string,
  role: SuffixRole,
): SuffixLayer {
  return {
    display, canonicalDisplay: display, surface, role,
    fn: role === "inflectional" ? "inflection" : "adjective-forming",
    gloss, productivity: "medium", stratum: "mixed", stress: "unknown",
    orderClass: role === "inflectional" ? 3 : 2,
    attachesTo: ["various"], yields: "various",
    ambiguity: [], source: "morphology", position: 0,
  };
}

function leaningFor(
  layer: SuffixLayer,
  stem: string,
  options: SuffixOptions,
): { leaning: string | null; reason?: string } {
  const pos = options.partOfSpeech;
  const adjectives = new Set(cleanWordList(options.knownAdjectives ?? []));
  const verbs = new Set(cleanWordList(options.knownVerbs ?? []));
  switch (layer.canonicalDisplay) {
    case "-er":
      if (adjectives.has(stem)) {
        return { leaning: "comparative (bigger)", reason: `the caller lists “${stem}” as an adjective` };
      }
      if (verbs.has(stem)) {
        return { leaning: "agentive (singer)", reason: `the caller lists “${stem}” as a verb` };
      }
      return { leaning: null };
    case "-s":
      if (pos === "noun") return { leaning: "plural noun (dogs)", reason: "the caller tags the word as a noun" };
      if (pos === "verb") return { leaning: "third-person verb (runs)", reason: "the caller tags the word as a verb" };
      return { leaning: null };
    case "-ing":
      if (pos === "verb") return { leaning: "progressive verb (is running)", reason: "the caller tags the word as a verb" };
      if (pos === "noun") return { leaning: "gerund / noun-like (running is hard)", reason: "the caller tags the word as a noun" };
      if (pos === "adjective") return { leaning: "adjective-like (running water)", reason: "the caller tags the word as an adjective" };
      return { leaning: null };
    case "-ly":
      if (pos === "adverb") return { leaning: "adverb (she spoke slowly)", reason: "the caller tags the word as an adverb" };
      if (pos === "adjective") return { leaning: "adjective (a friendly voice)", reason: "the caller tags the word as an adjective" };
      return { leaning: null };
    case "-ed":
      if (pos === "adjective") return { leaning: "adjective (a locked door)", reason: "the caller tags the word as an adjective" };
      if (pos === "verb") return { leaning: "simple past (she walked)", reason: "the caller tags the word as a verb; a participle reading needs its auxiliaries" };
      return { leaning: null };
    default:
      return { leaning: null };
  }
}

function finishReading(
  partial: Omit<
    SuffixReading,
    | "hasSuffix" | "stackingDepth" | "derivationalDepth" | "inflectionCount"
    | "innermost" | "outermost" | "signature" | "posPath" | "orderNotes"
  >,
): SuffixReading {
  const layers = partial.layers.map((layer, i) => ({ ...layer, position: i }));
  // -ed/-ing are role "both" but function inflection here, so they
  // do not make a word derived; -er/-en (both, non-inflection
  // function) do.
  const derivationalDepth = layers.filter(
    (l) =>
      l.role === "derivational" ||
      (l.role === "both" && l.fn !== "inflection"),
  ).length;
  const inflectionCount = layers.filter(
    (l) => l.role === "inflectional",
  ).length;
  const posPath: string[] = [];
  if (layers.length > 0) {
    posPath.push(layers[0].attachesTo.join("/"));
    for (const layer of layers) {
      posPath.push(
        layer.yields === "same"
          ? (posPath[posPath.length - 1] ?? "various")
          : layer.yields,
      );
    }
  }
  const orderNotes: string[] = [];
  for (let i = 1; i < layers.length; i += 1) {
    const inner = layers[i - 1];
    const outer = layers[i];
    if (inner.role === "inflectional" && outer.role !== "inflectional") {
      orderNotes.push(
        `Inflection ${inner.display} sits inside derivational ${outer.display}; English stacks usually put inflection outermost, so this reading is worth a second look.`,
      );
    } else if (outer.orderClass < inner.orderClass) {
      orderNotes.push(
        `${outer.display} (layer ${outer.orderClass}) sits outside ${inner.display} (layer ${inner.orderClass}); the usual tendency runs the other way, with known exceptions like -ibility. A tendency, not a rule.`,
      );
    }
  }
  if (layers.length >= 3) {
    orderNotes.push(
      `A ${layers.length}-layer stack: each ending was added to the word the previous one built.`,
    );
  }
  return {
    ...partial,
    layers,
    hasSuffix: layers.length > 0,
    stackingDepth: layers.length,
    derivationalDepth,
    inflectionCount,
    innermost: layers[0] ?? null,
    outermost: layers[layers.length - 1] ?? null,
    signature: layers.map((l) => l.canonicalDisplay).join(">"),
    posPath,
    orderNotes,
  };
}

/**
 * Read one word's suffix stack: layers inner -> outer with catalog
 * depth, spelling adjustments, ambiguity candidates, and stack
 * order notes. Segmentation is inherited from wordFamilies (with
 * its opaque guards); suffixoids it leaves whole are added here as
 * candidates. Descriptive only — never a correctness judgment.
 */
export function analyzeSuffixes(
  input: string,
  options: SuffixOptions = {},
): SuffixReading {
  const word = normalizeWord(input).replace(/’/g, "'");
  const callerByDisplay = new Map(
    sanitizeSuffixLexicon(options.lexicon ?? []).map((e) => [e.display, e]),
  );
  if (!word) {
    return finishReading({
      word: "", stem: "", label: "", layers: [], adjustments: [],
      ambiguities: [], confidence: "low", opaque: true, irregular: false,
      notes: ["Nothing to analyze."],
    });
  }
  const morphology = analyzeWordMorphology(word, {
    knownWords: options.knownWords,
  });
  const notes = [...morphology.notes];
  if (SUFFIX_OPAQUE_SET.has(word)) {
    return finishReading({
      word, stem: word, label: word, layers: [], adjustments: [],
      ambiguities: [], confidence: "high", opaque: true, irregular: false,
      notes: [
        "Left whole: the apparent ending is not a living, separable suffix in this word (or the word is the source a suffixoid was clipped from).",
      ],
    });
  }

  // Irregular forms carry no suffix surface to read (children, went).
  if (morphology.irregular) {
    return finishReading({
      word, stem: morphology.root,
      label: `${word} → ${morphology.root} (irregular form)`,
      layers: [], adjustments: [], ambiguities: [],
      confidence: morphology.confidence, opaque: false, irregular: true,
      notes: [
        ...notes,
        "An irregular form: the grammar is carried by the whole word, not by a suffix spelling can read.",
      ],
    });
  }

  const layers: SuffixLayer[] = [];
  for (const segment of morphology.suffixes) {
    // Composite displays (-less + -ly) expand into their two layers.
    const displays = segment.display.includes(" + ")
      ? segment.display.split(" + ")
      : [segment.display];
    for (const display of displays) {
      const entry = suffixCatalogEntry(display);
      const caller =
        callerByDisplay.get(normalizeSuffixDisplay(display)) ??
        (entry ? callerByDisplay.get(entry.display) : undefined);
      const layer = entry
        ? layerFromCatalog(display, segment.text, entry, caller, "catalog")
        : fallbackLayer(display, segment.text, segment.gloss, segment.role);
      if (segment.adjustment && displays.length === 1) {
        layer.adjustment = segment.adjustment;
        layer.adjustmentKind = classifySpellingAdjustment(segment.adjustment);
      }
      // Caller knowledge resolves -er into one of its two jobs.
      if (layer.canonicalDisplay === "-er" && !caller?.fn) {
        const adjectives = new Set(cleanWordList(options.knownAdjectives ?? []));
        const verbs = new Set(cleanWordList(options.knownVerbs ?? []));
        if (adjectives.has(morphology.root)) {
          layer.fn = "comparative";
          layer.role = "inflectional";
          layer.orderClass = 3;
          layer.yields = "same";
        } else if (verbs.has(morphology.root)) {
          layer.fn = "agentive";
          layer.role = "derivational";
          layer.yields = "noun";
        }
      }
      layers.push(layer);
    }
  }

  let stem = morphology.root;

  // Variety-spelling collapse: without a known-word list,
  // wordFamilies cannot claim -isation/-ised/-ising and stops at
  // -ation/-ed/-ing on an -ise stem (modernisation -> modernise +
  // -ation). Relabel that single layer as the -ization family so
  // the reading does not depend on list size. A fuller stack
  // (organization -> -ize + -ation) is left as segmented.
  if (layers.length === 1) {
    const spelled = /(isation|ization|ised|ized|ising|izing)$/.exec(word);
    if (spelled && /(?:is|iz)e?$/.test(stem)) {
      const surface = spelled[1];
      const display = `-${surface}`;
      const entry = suffixCatalogEntry(display);
      if (entry) {
        const caller = callerByDisplay.get(entry.display);
        layers[0] = layerFromCatalog(display, surface, entry, caller, "catalog");
        stem = word.slice(0, -surface.length);
      }
    }
  }

  let suffixoidApplied = false;
  let confidence = morphology.confidence;
  let opaque = morphology.opaque && layers.length === 0;

  // Suffixoids: where morphology claimed nothing, and in a few
  // named cases where its reading is the weaker one — a bound
  // -ic in workaholic, -ist in biologist, -ous in carnivorous,
  // plural -s in sideways. A settled segmentation (navigate ->
  // -ate, pathways -> -s) is never overwritten.
  if (/^[a-z]+$/.test(word) && !OPAQUE_SET.has(word)) {
    const known = new Set(cleanWordList(options.knownWords ?? []));
    for (const candidate of SUFFIXOID_PATTERNS) {
      if (!word.endsWith(candidate.pattern)) continue;
      const candidateStem = word.slice(0, -candidate.pattern.length);
      if (candidateStem.length < candidate.minStem) continue;
      if (!/[aeiouy]/.test(candidateStem)) continue;
      const outermostDisplay = layers[layers.length - 1]?.canonicalDisplay;
      const overrides =
        layers.length === 0 ||
        (candidate.confidence === "medium" && confidence === "low") ||
        (candidate.display === "-ologist" && outermostDisplay === "-ist") ||
        (candidate.pattern === "vorous" && outermostDisplay === "-ous") ||
        (candidate.display === "-ways" &&
          outermostDisplay === "-s" &&
          (WAYS_STEMS.has(candidateStem) || known.has(candidateStem))) ||
        (confidence === "low" && known.has(candidateStem));
      if (!overrides) continue;
      const entry = suffixCatalogEntry(candidate.display);
      if (!entry) continue;
      const caller = callerByDisplay.get(entry.display);
      layers.length = 0;
      layers.push(
        layerFromCatalog(candidate.display, candidate.pattern, entry, caller, "suffixoid"),
      );
      stem = candidateStem;
      suffixoidApplied = true;
      confidence = candidate.confidence;
      opaque = false;
      notes.push(
        `${candidate.display} is a suffixoid reading: a combining or clipped ending, offered as a candidate rather than a settled segmentation.`,
      );
      break;
    }
  }

  const adjustments = (suffixoidApplied ? [] : morphology.adjustments).map((text) => ({
    kind: classifySpellingAdjustment(text),
    text,
  }));
  const ambiguities: SuffixAmbiguityReading[] = [];
  for (const layer of layers) {
    if (layer.ambiguity.length === 0) continue;
    const { leaning, reason } = leaningFor(layer, stem, options);
    ambiguities.push({
      display: layer.display,
      candidates: [...layer.ambiguity],
      leaning,
      ...(reason ? { leaningReason: reason } : {}),
    });
  }
  const label =
    layers.length > 0
      ? [stem, ...layers.map((l) => l.display)].join(" + ")
      : word;
  return finishReading({
    word, stem, label, layers, adjustments, ambiguities,
    confidence, opaque, irregular: false, notes,
  });
}

/** Stack signature for grouping: "-less>-ness", or "" if none. */
export function suffixSignature(
  word: string,
  options: SuffixOptions = {},
): string {
  return analyzeSuffixes(word, options).signature;
}

/** Ambiguity readings for one word, candidates and leanings. */
export function suffixAmbiguities(
  word: string,
  options: SuffixOptions = {},
): SuffixAmbiguityReading[] {
  return analyzeSuffixes(word, options).ambiguities;
}

/** One descriptive sentence about a word's suffix stack. */
export function describeSuffixReading(reading: SuffixReading): string {
  if (!reading.word) return "Nothing to describe.";
  if (reading.irregular) {
    return `“${reading.word}” is an irregular form of “${reading.stem}”: its grammar rides on the whole word, not on a suffix.`;
  }
  if (!reading.hasSuffix) {
    return `“${reading.word}” carries no suffix this reading claims; it stands as its own stem. That describes present-day spelling, not the word's history.`;
  }
  const parts = reading.layers
    .map((l) => `${l.display} (${l.gloss})`)
    .join(", then ");
  const path = reading.posPath.length
    ? ` The stack walks ${reading.posPath.join(" → ")}.`
    : "";
  const open = reading.ambiguities
    .filter((a) => a.leaning === null)
    .map((a) => a.display);
  const ambiguity = open.length
    ? ` Spelling leaves ${open.join(", ")} open between readings; context decides.`
    : "";
  return `“${reading.word}” reads as ${reading.stem} + ${parts} — ${reading.confidence} confidence as a spelling-based reading, not an etymology or a correctness judgment.${path}${ambiguity}`;
}

// ---------------------------------------------------------------------------
// Building and grouping
// ---------------------------------------------------------------------------

export interface SuggestSuffixFormsOptions {
  /** What the stem is; endings that do not attach to it are skipped. */
  stemPos?: SuffixPos;
  /** Only endings with these functions. Default: all derivational. */
  functions?: readonly SuffixFunction[];
  /** Least productive ending to offer. Default "medium". */
  minProductivity?: SuffixProductivity;
  /** Words the caller knows; a built form in the list is attested. */
  knownWords?: readonly string[];
  limit?: number;
}

export interface SuffixFormCandidate {
  /** Candidate built form (spelling predicted, existence unclaimed). */
  form: string;
  display: string;
  fn: SuffixFunction;
  gloss: string;
  yields: SuffixPos | "same";
  productivity: SuffixProductivity;
  adjustment: SpellingAdjustmentKind;
  /** True only when the caller's word list contains the form. */
  attested: boolean;
  note: string;
}

const PRODUCTIVITY_RANK: Record<SuffixProductivity, number> = {
  high: 3, medium: 2, low: 1, closed: 0,
};

/**
 * Candidate forms a stem could build with derivational endings:
 * hope -> hopeless, hopeful, hopefully-shaped spellings. Candidates
 * only: existence is claimed solely for forms the caller's own
 * word list attests, and a coined form is a craft choice, not an
 * error this module flags.
 */
export function suggestSuffixForms(
  stemInput: string,
  options: SuggestSuffixFormsOptions = {},
): SuffixFormCandidate[] {
  const stem = normalizeWord(stemInput);
  if (!/^[a-z]+$/.test(stem)) return [];
  const known = new Set(cleanWordList(options.knownWords ?? []));
  const minRank = PRODUCTIVITY_RANK[options.minProductivity ?? "medium"];
  const functions = options.functions
    ? new Set<SuffixFunction>(options.functions)
    : null;
  const candidates: SuffixFormCandidate[] = [];
  for (const entry of SUFFIX_CATALOG) {
    if (entry.role === "inflectional") continue;
    if (entry.fn === "suffixoid" || entry.fn === "agentive-or-comparative") continue;
    if (PRODUCTIVITY_RANK[entry.productivity] < minRank) continue;
    if (functions && !functions.has(entry.fn)) continue;
    if (
      options.stemPos &&
      !entry.attachesTo.includes(options.stemPos) &&
      !entry.attachesTo.includes("various")
    ) {
      continue;
    }
    const prediction = predictSuffixSpelling(stem, entry.display);
    if (!prediction) continue;
    candidates.push({
      form: prediction.form,
      display: entry.display,
      fn: entry.fn,
      gloss: entry.gloss,
      yields: entry.yields,
      productivity: entry.productivity,
      adjustment: prediction.adjustment,
      attested: known.has(prediction.form),
      note: prediction.note,
    });
  }
  candidates.sort(
    (a, b) =>
      Number(b.attested) - Number(a.attested) ||
      PRODUCTIVITY_RANK[b.productivity] - PRODUCTIVITY_RANK[a.productivity] ||
      a.display.localeCompare(b.display),
  );
  return candidates.slice(0, clampLimit(options.limit, 24));
}

export interface SuffixWordGroup {
  /** Outermost ending the group shares, canonical display. */
  display: string;
  fn: SuffixFunction;
  words: string[];
}

/**
 * Group a word list by outermost suffix (singers and teachers under
 * -s, hopelessness and darkness under -ness). Words with no claimed
 * suffix are left out; the list itself attests stems.
 */
export function groupWordsBySuffix(
  words: readonly string[],
  options: SuffixOptions = {},
): SuffixWordGroup[] {
  const cleaned = cleanWordList(words);
  const knownWords = options.knownWords ?? cleaned;
  const groups = new Map<string, SuffixWordGroup>();
  for (const word of cleaned) {
    const reading = analyzeSuffixes(word, { ...options, knownWords });
    if (!reading.outermost) continue;
    const key = reading.outermost.canonicalDisplay;
    const group = groups.get(key) ?? {
      display: key, fn: reading.outermost.fn, words: [],
    };
    group.words.push(word);
    groups.set(key, group);
  }
  return [...groups.values()]
    .map((g) => ({ ...g, words: [...g.words].sort() }))
    .sort(
      (a, b) => b.words.length - a.words.length || a.display.localeCompare(b.display),
    );
}

export interface SuffixMatesOptions extends SuffixOptions {
  /**
   * "outermost": same final ending. "signature": same whole stack.
   * "any": share at least one layer. Default "outermost".
   */
  match?: "outermost" | "signature" | "any";
  limit?: number;
}

/** Words in a list that share suffix structure with the query word. */
export function findSuffixMates(
  word: string,
  words: readonly string[],
  options: SuffixMatesOptions = {},
): string[] {
  const cleaned = cleanWordList(words);
  const knownWords = options.knownWords ?? cleaned;
  const query = analyzeSuffixes(word, { ...options, knownWords });
  if (!query.hasSuffix) return [];
  const match = options.match ?? "outermost";
  const queryDisplays = new Set(query.layers.map((l) => l.canonicalDisplay));
  const mates: string[] = [];
  for (const candidate of cleaned) {
    if (candidate === query.word) continue;
    const reading = analyzeSuffixes(candidate, { ...options, knownWords });
    if (!reading.hasSuffix) continue;
    const hit =
      match === "signature"
        ? reading.signature === query.signature
        : match === "any"
          ? reading.layers.some((l) => queryDisplays.has(l.canonicalDisplay))
          : reading.outermost?.canonicalDisplay ===
            query.outermost?.canonicalDisplay;
    if (hit) mates.push(candidate);
  }
  return mates.sort().slice(0, clampLimit(options.limit, 50));
}

// ---------------------------------------------------------------------------
// Passage profile
// ---------------------------------------------------------------------------

/** Below this many words a profile is labelled a small sample. */
export const DEFAULT_SMALL_SAMPLE_WORDS = 50;
/** Default evidence cap; counts always cover the whole text. */
export const DEFAULT_MAX_EVIDENCE = 200;
/** Default word cap for one analysis; truncation is reported. */
export const DEFAULT_MAX_WORDS = 60000;

export interface SuffixToken {
  text: string;
  normalized: string;
  start: number;
  end: number;
  lineIndex: number;
}

/** Word tokens with offsets; possessives stay whole (writer's). */
export function tokenizeSuffixText(text: string): SuffixToken[] {
  const tokens: SuffixToken[] = [];
  const lineStarts = [0];
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === "\n") lineStarts.push(i + 1);
  }
  const lineOf = (offset: number): number => {
    let lo = 0;
    let hi = lineStarts.length - 1;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (lineStarts[mid] <= offset) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  };
  const pattern = /[A-Za-z]+(?:['’][A-Za-z]+)?/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    tokens.push({
      text: match[0],
      normalized: match[0].toLowerCase().replace(/’/g, "'"),
      start: match.index,
      end: match.index + match[0].length,
      lineIndex: lineOf(match.index),
    });
  }
  return tokens;
}

export interface SuffixProfileOptions extends SuffixOptions {
  /** Evidence list cap (max 1000). Default 200; counts never capped. */
  maxEvidence?: number;
  /** Word cap for one analysis. Default 60000. */
  maxWords?: number;
  smallSampleWords?: number;
}

export interface SuffixCount {
  value: string;
  count: number;
  per100Words: number | null;
  /** Share of suffixed tokens (or layers, where stated), 0..1. */
  share: number | null;
}

export interface SuffixEvidence {
  word: string;
  text: string;
  start: number;
  end: number;
  lineIndex: number;
  signature: string;
  outermostDisplay: string;
  outermostFunction: SuffixFunction;
  stackingDepth: number;
}

export interface SuffixProfile {
  wordCount: number;
  uniqueWords: number;
  sampleStatus: "empty" | "small-sample" | "sample";
  truncatedByWordCap: boolean;
  /** Tokens carrying at least one claimed suffix layer. */
  suffixedTokenCount: number;
  suffixedShare: number | null;
  /** Tokens whose outermost layer is derivational (a built word). */
  derivedTokenCount: number;
  derivedShare: number | null;
  /** Tokens with inflection only (runs, walked, dogs). */
  inflectedOnlyCount: number;
  /** Tokens left whole as opaque (king, story, business). */
  opaqueTokenCount: number;
  irregularTokenCount: number;
  /** Tokens with an unresolved ambiguity (-er, -s, -ing, ...). */
  ambiguousTokenCount: number;
  /** Layer counts by canonical ending; a stack counts per layer. */
  bySuffix: SuffixCount[];
  /** Layer counts by function; a stack counts per layer. */
  byFunction: SuffixCount[];
  /** Token counts by outermost function; each token counts once. */
  byOutermostFunction: SuffixCount[];
  byProductivity: SuffixCount[];
  byStratum: SuffixCount[];
  /** Stack depth distribution over suffixed tokens: "1","2","3+". */
  stackingDistribution: SuffixCount[];
  meanStackingDepth: number | null;
  maxStackingDepth: number;
  /** Outermost nominalization + abstract-state, per 100 words. */
  nominalizationPer100Words: number | null;
  adverbLyPer100Words: number | null;
  agentivePer100Words: number | null;
  /** Most frequent ending by layers; null on a tie or none. */
  mostFrequentSuffix: string | null;
  adjustmentCounts: SuffixCount[];
  evidence: SuffixEvidence[];
  evidenceTruncated: boolean;
  summary: string[];
  caveats: string[];
}

function countsFrom(
  tally: Map<string, number>,
  wordCount: number,
  shareBase: number,
): SuffixCount[] {
  return [...tally.entries()]
    .map(([value, count]) => ({
      value,
      count,
      per100Words:
        wordCount === 0 ? null : Math.round((count / wordCount) * 1000) / 10,
      share: shareBase === 0 ? null : count / shareBase,
    }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

/**
 * Profile a passage's suffix texture: how much of it is suffixed,
 * which endings and functions recur, how deep stacks run, where
 * spelling adjusts at seams. Counted signals with evidence spans;
 * no verdict, no replacements. The passage's own vocabulary
 * attests stems (rainy reads against rain when both appear),
 * merged with any caller knownWords.
 */
export function analyzeSuffixProfile(
  text: string,
  options: SuffixProfileOptions = {},
): SuffixProfile {
  const maxWords =
    options.maxWords !== undefined && Number.isFinite(options.maxWords)
      ? Math.max(0, Math.floor(options.maxWords))
      : DEFAULT_MAX_WORDS;
  const allTokens = tokenizeSuffixText(text);
  const truncatedByWordCap = allTokens.length > maxWords;
  const tokens = truncatedByWordCap ? allTokens.slice(0, maxWords) : allTokens;
  const wordCount = tokens.length;
  const vocabulary = cleanWordList([
    ...tokens.map((t) => t.normalized),
    ...(options.knownWords ?? []),
  ]);
  const readingOptions: SuffixOptions = {
    ...options,
    knownWords: vocabulary,
  };
  const cache = new Map<string, SuffixReading>();
  const readingFor = (word: string): SuffixReading => {
    const cached = cache.get(word);
    if (cached) return cached;
    const reading = analyzeSuffixes(word, readingOptions);
    cache.set(word, reading);
    return reading;
  };

  let suffixed = 0;
  let derived = 0;
  let inflectedOnly = 0;
  let opaque = 0;
  let irregular = 0;
  let ambiguous = 0;
  let depthSum = 0;
  let maxDepth = 0;
  let layerTotal = 0;
  const bySuffix = new Map<string, number>();
  const byFunction = new Map<string, number>();
  const byOutermost = new Map<string, number>();
  const byProductivity = new Map<string, number>();
  const byStratum = new Map<string, number>();
  const stacking = new Map<string, number>();
  const adjustments = new Map<string, number>();
  const bump = (map: Map<string, number>, key: string) =>
    map.set(key, (map.get(key) ?? 0) + 1);
  const maxEvidence = clampLimit(options.maxEvidence, DEFAULT_MAX_EVIDENCE);
  const evidence: SuffixEvidence[] = [];

  for (const token of tokens) {
    const reading = readingFor(token.normalized);
    if (reading.irregular) irregular += 1;
    if (reading.opaque) opaque += 1;
    if (reading.ambiguities.some((a) => a.leaning === null)) ambiguous += 1;
    for (const adjustment of reading.adjustments) {
      bump(adjustments, adjustment.kind);
    }
    if (!reading.hasSuffix || !reading.outermost) continue;
    suffixed += 1;
    depthSum += reading.stackingDepth;
    maxDepth = Math.max(maxDepth, reading.stackingDepth);
    bump(stacking, reading.stackingDepth >= 3 ? "3+" : String(reading.stackingDepth));
    if (reading.derivationalDepth > 0) derived += 1;
    else inflectedOnly += 1;
    bump(byOutermost, reading.outermost.fn);
    for (const layer of reading.layers) {
      layerTotal += 1;
      bump(bySuffix, layer.canonicalDisplay);
      bump(byFunction, layer.fn);
      bump(byProductivity, layer.productivity);
      bump(byStratum, layer.stratum);
    }
    if (evidence.length < maxEvidence) {
      evidence.push({
        word: token.normalized,
        text: token.text,
        start: token.start,
        end: token.end,
        lineIndex: token.lineIndex,
        signature: reading.signature,
        outermostDisplay: reading.outermost.canonicalDisplay,
        outermostFunction: reading.outermost.fn,
        stackingDepth: reading.stackingDepth,
      });
    }
  }

  const suffixCounts = countsFrom(bySuffix, wordCount, layerTotal);
  const mostFrequentSuffix =
    suffixCounts.length > 0 &&
    (suffixCounts.length === 1 || suffixCounts[0].count > suffixCounts[1].count)
      ? suffixCounts[0].value
      : null;
  const outermostCount = (fn: SuffixFunction) => byOutermost.get(fn) ?? 0;
  const per100 = (n: number): number | null =>
    wordCount === 0 ? null : Math.round((n / wordCount) * 1000) / 10;
  const smallSampleWords = options.smallSampleWords ?? DEFAULT_SMALL_SAMPLE_WORDS;
  const sampleStatus: SuffixProfile["sampleStatus"] =
    wordCount === 0 ? "empty" : wordCount < smallSampleWords ? "small-sample" : "sample";

  const summary: string[] = [];
  if (wordCount === 0) {
    summary.push("No words to profile.");
  } else if (suffixed === 0) {
    summary.push(
      `None of the ${wordCount} words carries a suffix this reading claims; the passage stands on bare stems and irregular forms.`,
    );
  } else {
    summary.push(
      `${suffixed} of ${wordCount} words (${Math.round((suffixed / wordCount) * 100)}%) carry a claimed suffix; ${derived} are built words with a derivational layer, ${inflectedOnly} carry inflection only.`,
    );
    if (mostFrequentSuffix) {
      summary.push(`The most frequent ending is ${mostFrequentSuffix}.`);
    }
    const topFunction = countsFrom(byOutermost, wordCount, suffixed)[0];
    if (topFunction) {
      const info = SUFFIX_FUNCTION_INFO.find((f) => f.fn === topFunction.value);
      summary.push(
        `Outermost endings most often do ${info?.label.toLowerCase() ?? topFunction.value} work (${topFunction.count} words).`,
      );
    }
    if (maxDepth >= 2) {
      summary.push(
        `Stacks run up to ${maxDepth} layers deep; mean depth among suffixed words is ${round2(depthSum / suffixed)}.`,
      );
    }
  }
  const caveats = [
    "Suffix readings are candidates from present-day spelling, not etymology and not a correctness judgment; opaque words (king, business) are left whole on purpose.",
    "Ambiguous endings (-er, -s, -ing) are counted unresolved unless caller knowledge settles them; productivity, stratum, and stress are tendencies of an ending, not facts about a word.",
    "No suffix texture is better than another: nominalized, adverb-heavy, and bare-stem passages each serve different writing.",
  ];
  if (sampleStatus === "small-sample") {
    caveats.push("Small sample: shares swing on a few words.");
  }
  if (truncatedByWordCap) {
    caveats.push(`Analysis truncated at ${maxWords} words.`);
  }

  return {
    wordCount,
    uniqueWords: new Set(tokens.map((t) => t.normalized)).size,
    sampleStatus,
    truncatedByWordCap,
    suffixedTokenCount: suffixed,
    suffixedShare: wordCount === 0 ? null : suffixed / wordCount,
    derivedTokenCount: derived,
    derivedShare: wordCount === 0 ? null : derived / wordCount,
    inflectedOnlyCount: inflectedOnly,
    opaqueTokenCount: opaque,
    irregularTokenCount: irregular,
    ambiguousTokenCount: ambiguous,
    bySuffix: suffixCounts,
    byFunction: countsFrom(byFunction, wordCount, layerTotal),
    byOutermostFunction: countsFrom(byOutermost, wordCount, suffixed),
    byProductivity: countsFrom(byProductivity, wordCount, layerTotal),
    byStratum: countsFrom(byStratum, wordCount, layerTotal),
    stackingDistribution: countsFrom(stacking, wordCount, suffixed),
    meanStackingDepth: suffixed === 0 ? null : round2(depthSum / suffixed),
    maxStackingDepth: maxDepth,
    nominalizationPer100Words: per100(
      outermostCount("nominalization") + outermostCount("abstract-state"),
    ),
    adverbLyPer100Words: per100(outermostCount("adverb-forming")),
    agentivePer100Words: per100(
      outermostCount("agentive") + outermostCount("agentive-or-comparative"),
    ),
    mostFrequentSuffix,
    adjustmentCounts: countsFrom(adjustments, wordCount, suffixed),
    evidence,
    evidenceTruncated: suffixed > evidence.length,
    summary,
    caveats,
  };
}

// ---------------------------------------------------------------------------
// Comparison and segments
// ---------------------------------------------------------------------------

export interface SuffixProfileDelta {
  value: string;
  aPercent: number;
  bPercent: number;
  /** b minus a, percentage points, one decimal. */
  deltaPoints: number;
}

export interface SuffixProfileComparison {
  /** Outermost-function share deltas (share of suffixed tokens). */
  functionDeltas: SuffixProfileDelta[];
  /** Ending share deltas (share of layers). */
  suffixDeltas: SuffixProfileDelta[];
  suffixedShareDeltaPoints: number | null;
  meanDepthDelta: number | null;
  summary: string;
}

function deltas(
  a: readonly SuffixCount[],
  b: readonly SuffixCount[],
): SuffixProfileDelta[] {
  const values = new Set([...a.map((c) => c.value), ...b.map((c) => c.value)]);
  const percent = (counts: readonly SuffixCount[], value: string) => {
    const found = counts.find((c) => c.value === value);
    return found?.share == null ? 0 : Math.round(found.share * 1000) / 10;
  };
  return [...values]
    .map((value) => {
      const aPercent = percent(a, value);
      const bPercent = percent(b, value);
      return {
        value, aPercent, bPercent,
        deltaPoints: Math.round((bPercent - aPercent) * 10) / 10,
      };
    })
    .sort(
      (x, y) =>
        Math.abs(y.deltaPoints) - Math.abs(x.deltaPoints) ||
        x.value.localeCompare(y.value),
    );
}

/**
 * Descriptive comparison of two profiles (verse against chorus,
 * narrator against character). Deltas are texture differences,
 * never a verdict on either passage.
 */
export function compareSuffixProfiles(
  a: SuffixProfile,
  b: SuffixProfile,
): SuffixProfileComparison {
  const functionDeltas = deltas(a.byOutermostFunction, b.byOutermostFunction);
  const suffixDeltas = deltas(a.bySuffix, b.bySuffix);
  const suffixedShareDeltaPoints =
    a.suffixedShare === null || b.suffixedShare === null
      ? null
      : Math.round((b.suffixedShare - a.suffixedShare) * 1000) / 10;
  const meanDepthDelta =
    a.meanStackingDepth === null || b.meanStackingDepth === null
      ? null
      : round2(b.meanStackingDepth - a.meanStackingDepth);
  const biggest = functionDeltas.find((d) => d.deltaPoints !== 0);
  const summary = biggest
    ? `The largest outermost-function shift is ${biggest.value} (${biggest.deltaPoints > 0 ? "+" : ""}${biggest.deltaPoints} points of suffixed words). A texture difference, not a verdict on either passage.`
    : "No outermost-function shift between the two profiles; their suffix texture reads the same at this grain.";
  return {
    functionDeltas, suffixDeltas,
    suffixedShareDeltaPoints, meanDepthDelta, summary,
  };
}

/** Compare two passages directly. */
export function compareSuffixTexts(
  a: string,
  b: string,
  options: SuffixProfileOptions = {},
): SuffixProfileComparison {
  return compareSuffixProfiles(
    analyzeSuffixProfile(a, options),
    analyzeSuffixProfile(b, options),
  );
}

export interface SuffixSegmentInput {
  label: string;
  text: string;
}

export interface SuffixSegmentProfile {
  label: string;
  profile: SuffixProfile;
  /** Endings found in this segment and no other, alphabetical. */
  distinctiveSuffixes: string[];
}

export interface SuffixSegmentShift {
  fromLabel: string;
  toLabel: string;
  /** Function with the largest share move, or null when flat. */
  biggestFunctionShift: SuffixProfileDelta | null;
  suffixedShareDeltaPoints: number | null;
}

export interface SuffixSegmentsResult {
  segments: SuffixSegmentProfile[];
  /** Endings appearing in at least two segments, with their labels. */
  sharedSuffixes: { display: string; labels: string[] }[];
  shifts: SuffixSegmentShift[];
  caveats: string[];
}

/** Validate untrusted segment input; caps at 50 segments. */
export function sanitizeSuffixSegments(raw: unknown): SuffixSegmentInput[] {
  if (!Array.isArray(raw)) return [];
  const segments: SuffixSegmentInput[] = [];
  for (const item of raw.slice(0, 50)) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    if (typeof record.text !== "string") continue;
    const label = cleanText(record.label, 80) ?? `Segment ${segments.length + 1}`;
    segments.push({ label, text: record.text.slice(0, 200000) });
  }
  return segments;
}

/**
 * Profile labelled segments side by side (verse/chorus/bridge,
 * scene/letter) and describe how suffix texture shifts between
 * neighbours. Mixing textures across segments is code-switching
 * craft, described here rather than faulted.
 */
export function analyzeSuffixSegments(
  rawSegments: readonly SuffixSegmentInput[],
  options: SuffixProfileOptions = {},
): SuffixSegmentsResult {
  const inputs = sanitizeSuffixSegments(rawSegments);
  const profiles = inputs.map((segment) => ({
    label: segment.label,
    profile: analyzeSuffixProfile(segment.text, options),
  }));
  const labelsBySuffix = new Map<string, string[]>();
  for (const { label, profile } of profiles) {
    for (const count of profile.bySuffix) {
      const labels = labelsBySuffix.get(count.value) ?? [];
      labels.push(label);
      labelsBySuffix.set(count.value, labels);
    }
  }
  const segments: SuffixSegmentProfile[] = profiles.map(({ label, profile }) => ({
    label,
    profile,
    distinctiveSuffixes: profile.bySuffix
      .map((c) => c.value)
      .filter((value) => (labelsBySuffix.get(value)?.length ?? 0) === 1)
      .sort(),
  }));
  const sharedSuffixes = [...labelsBySuffix.entries()]
    .filter(([, labels]) => labels.length >= 2)
    .map(([display, labels]) => ({ display, labels }))
    .sort((a, b) => b.labels.length - a.labels.length || a.display.localeCompare(b.display));
  const shifts: SuffixSegmentShift[] = [];
  for (let i = 1; i < profiles.length; i += 1) {
    const comparison = compareSuffixProfiles(
      profiles[i - 1].profile,
      profiles[i].profile,
    );
    shifts.push({
      fromLabel: profiles[i - 1].label,
      toLabel: profiles[i].label,
      biggestFunctionShift:
        comparison.functionDeltas.find((d) => d.deltaPoints !== 0) ?? null,
      suffixedShareDeltaPoints: comparison.suffixedShareDeltaPoints,
    });
  }
  return {
    segments,
    sharedSuffixes,
    shifts,
    caveats: [
      "Segment textures are described side by side; a shift between verse and chorus or narrator and character is code-switching craft, not an inconsistency to fix.",
      "Small segments swing on a few words; shares from short segments are texture hints, not measurements.",
    ],
  };
}
