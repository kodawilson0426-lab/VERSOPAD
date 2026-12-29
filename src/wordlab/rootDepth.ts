// VersoPad root depth (wave 23, lane 7) — root structure depth
// for the Word Lab. Original logic and hand-authored tables; no
// external assets, datasets, or copied dictionary text.
//
// Division of labor: ./wordFamilies.ts already segments a word
// into prefixes + stem + suffixes with confidence and opaque-word
// guards, ./suffixDepth.ts reads the ending stack, and
// ./etymologyDepth.ts owns historical root families (Latin dict,
// Greek graph), borrowing paths, and doublets. This module does
// not re-segment from scratch and does not re-tell word history.
// It consumes the wordFamilies reading and adds the depth a
// writer works with at the core of a word, in present-day terms:
//
//   - root vs stem vs word: the root is the lexical core left
//     after every affix is peeled (hope in hopelessness); the
//     immediate stem is what the outermost affix attached to
//     (hopeless); the stem chain shows each peeling step and
//     whether that step is attested in the caller's word list;
//   - root kind: free (stands alone: hope, king), bound (never
//     stands alone in this sense: -ceive in receive, -mit in
//     transmit), cranberry (a unique part that occurs in one
//     word only: cran- in cranberry, -kempt in unkempt), or
//     unresolved, when spelling alone cannot prove the core
//     stands alone and no caller list attests it;
//   - root shape change across a family (allomorphy): vowel
//     alternation (sing/sang/sung/song), umlaut plurals
//     (foot/feet), consonant alternation (wife/wives),
//     spelling-only seam shapes (happy/happi-, hope/hop-), and
//     suppletion, where a different root fills the slot
//     (go/went, good/better);
//   - transparency: whether the parts still add up to the whole
//     for a present-day reader (hopeless: yes; cupboard,
//     handsome, butterfly: partly or no longer), as a reading
//     aid, never as a rank — opaque words are not failed words;
//   - homographic roots: one spelling, two roots (bark, bank,
//     lead), where grouping by spelling alone would conflate
//     families the writer may mean separately; caller sense
//     tags split them;
//   - root echo in a passage: the same root returning in a
//     different form nearby (love / loved / lovely — polyptoton
//     in the rhetoric books), counted with evidence, alongside
//     root diversity, kind/transparency texture, and how much
//     of each word the root itself carries (root share).
//
// Descriptive, never prescriptive: a bound root is not lesser
// than a free one, an opaque compound is not a mistake, root
// echo is a device a writer may want or avoid, and a passage
// built on few roots is not thinner than one built on many.
// This module produces no quality verdict and no suggested
// replacements.
//
// Honesty rules, mirroring wordFamilies.ts / suffixDepth.ts /
// etymologyDepth.ts:
// - Every segmentation is a candidate reading of present-day
//   spelling, inherited from wordFamilies with its confidence
//   and opaque-word guards. It is never an etymology: -ceive is
//   claimed as a bound core of receive today, not as a history.
// - Free vs bound cannot be read off spelling. A core extracted
//   from a longer word is "free" only when the caller's word
//   list attests it standing alone, or an authored table says
//   so; otherwise the kind is unresolved, not guessed. A bare
//   token is free by occurrence — it just stood alone.
// - Authored tables (bound roots, cranberry words, allomorph
//   sets, transparency, homographs) are finite and
//   single-source, with stated confidence where a case is
//   arguable. Absence means "not in this table", never that a
//   word has no bound core or a simple family.
// - Root identity here is orthographic. Homographs conflate
//   unless the caller supplies sense tags, and profiles say how
//   many tokens that caveat touches.
// - The caller's own root lexicon wins over every table and
//   reading word for word: the writer's tagging of their own
//   vocabulary (a coined root, a house sense) is the authority.
// - Profiles state their unresolved and opaque shares, so a
//   handful of classified roots is never dressed up as the
//   whole text.
//
// Scope: English surface forms. Pure functions only: no storage,
// no DOM, no clock, no randomness.
// PRIVACY: same limit as codex.ts — callers must not compute or
// store root profiles for locked private documents.

import { clampLimit, cleanWordList, normalizeWord } from "./modes";
import {
  analyzeWordMorphology,
  type MorphologyConfidence,
  type WordMorphology,
} from "./wordFamilies";

// ---------------------------------------------------------------------------
// Vocabulary of the model
// ---------------------------------------------------------------------------

/** Built-in tables are hand-authored guidance; usage moves. */
export const ROOT_TABLES_VERSION = "root-depth-1";
export const ROOT_TABLES_REVIEW_DUE = "2027-06-29";

/**
 * What kind of core a word is built on, in present-day terms.
 * "unresolved" is an honest state, not a failure: spelling alone
 * cannot prove an extracted core stands alone.
 */
export type RootKind = "free" | "bound" | "cranberry" | "unresolved";

export const ROOT_KINDS: readonly RootKind[] = [
  "free", "bound", "cranberry", "unresolved",
];

export interface RootKindInfo {
  kind: RootKind;
  label: string;
  description: string;
}

export const ROOT_KIND_INFO: readonly RootKindInfo[] = [
  { kind: "free", label: "Free root", description: "The core stands alone as a word in its own right (hope in hopeless, king in kingdom). Attested by occurrence, by the caller's word list, or by an authored table — never assumed from spelling." },
  { kind: "bound", label: "Bound root", description: "The core never stands alone in this sense and only appears with partners (-ceive in receive/perceive, -mit in transmit/permit). Bound cores are the building blocks of much Latinate vocabulary; they are not lesser roots, just ones that travel in company." },
  { kind: "cranberry", label: "Cranberry morpheme", description: "A unique part that occurs in essentially one word and carries no separable meaning for most speakers today (cran- in cranberry, -kempt in unkempt, twi- in twilight). The other part usually still reads clearly." },
  { kind: "unresolved", label: "Unresolved", description: "A core was extracted by segmentation, but nothing supplied attests it standing alone and no table classifies it, so free vs bound is left open rather than guessed." },
];

/**
 * Whether the parts of a built word still add up to its meaning
 * for a present-day reader. A reading aid for writers (a
 * transparent coinage lands instantly; an opaque one needs
 * context), never a rank.
 */
export type RootTransparency =
  | "transparent"
  | "semi-transparent"
  | "opaque"
  | "not-applicable"
  | "unresolved";

export const ROOT_TRANSPARENCIES: readonly RootTransparency[] = [
  "transparent", "semi-transparent", "opaque", "not-applicable", "unresolved",
];

export interface RootTransparencyInfo {
  transparency: RootTransparency;
  label: string;
  description: string;
}

export const ROOT_TRANSPARENCY_INFO: readonly RootTransparencyInfo[] = [
  { transparency: "transparent", label: "Transparent", description: "The parts predict the whole (hopeless = hope + -less, singer, unbreakable). A reader meeting the word first time can build its meaning from its parts." },
  { transparency: "semi-transparent", label: "Semi-transparent", description: "The parts are visible but the meaning has drifted, narrowed, or specialized (breakfast, cupboard, deadline, hotdog). The spelling tells part of the story." },
  { transparency: "opaque", label: "Opaque", description: "The apparent parts no longer add up, or are not living parts at all (understand, butterfly, carpet, king). The word is read whole, which is how most words are read most of the time." },
  { transparency: "not-applicable", label: "Not applicable", description: "A bare root with no claimed parts: there is no composition to judge (hope, rain standing alone)." },
  { transparency: "unresolved", label: "Unresolved", description: "Parts were claimed but the core is unattested, so whether they add up cannot be settled from spelling." },
];

/** How a root's shape changes between two forms of one family. */
export type RootAlternationKind =
  | "none"
  | "spelling-only"
  | "vowel-alternation"
  | "consonant-alternation"
  | "umlaut-plural"
  | "suppletion"
  | "mixed"
  | "unresolved";

export const ROOT_ALTERNATION_KINDS: readonly RootAlternationKind[] = [
  "none", "spelling-only", "vowel-alternation", "consonant-alternation",
  "umlaut-plural", "suppletion", "mixed", "unresolved",
];

export interface RootAlternationInfo {
  kind: RootAlternationKind;
  label: string;
  description: string;
}

export const ROOT_ALTERNATION_INFO: readonly RootAlternationInfo[] = [
  { kind: "none", label: "Same shape", description: "The root keeps one spelling across the family (hope, hopeless, hopeful)." },
  { kind: "spelling-only", label: "Spelling-only seam shape", description: "The root respells at the affix seam without changing identity (happy -> happi- in happiness, hope -> hop- in hoping, run -> runn- in running). suffixDepth.ts classifies the seam rules; here it is the root's surface shape that is recorded." },
  { kind: "vowel-alternation", label: "Vowel alternation (ablaut)", description: "The root vowel itself carries the grammar (sing/sang/sung, and the noun song in the same family). The oldest pattern in the language, still audible in strong verbs." },
  { kind: "consonant-alternation", label: "Consonant alternation", description: "A root-final consonant changes across the family (wife/wives, knife/knives; house/houses voices the s where spelling does not show it)." },
  { kind: "umlaut-plural", label: "Umlaut plural", description: "A fronted vowel marks the plural in a small old set (foot/feet, tooth/teeth, man/men, mouse/mice). Once a regular sound change, now a memorized family trait." },
  { kind: "suppletion", label: "Suppletion", description: "A different root fills a slot in the paradigm (go/went, good/better/best, person/people). The family is held together by use, not by shared letters." },
  { kind: "mixed", label: "Mixed alternation", description: "Several changes at once: vowel plus ending, or a respelled stem under an irregular suffix (child/children, write/wrote/written, think/thought)." },
  { kind: "unresolved", label: "Unresolved", description: "The two forms share no listed set and no spelling pattern this module claims, so their relation is left open rather than guessed." },
];

/** Where the root's surface shape sits inside the word. */
export type RootPosition = "whole" | "initial" | "medial" | "final" | "absent";

export const ROOT_POSITIONS: readonly RootPosition[] = [
  "whole", "initial", "medial", "final", "absent",
];

/** Where a classification came from; caller knowledge wins. */
export type RootBasis =
  | "caller"
  | "authored-table"
  | "attested"
  | "occurrence"
  | "segmentation"
  | "unresolved";

// ---------------------------------------------------------------------------
// Bound roots: cores that never stand alone in this sense
// ---------------------------------------------------------------------------

export interface BoundRootEntry {
  /** Stable id, usually the head form ("ceive", "mit"). */
  id: string;
  /** Display form, e.g. "-ceive". */
  display: string;
  /** Spelling forms the core takes inside English words. */
  forms: readonly string[];
  /** What the core contributes, in plain descriptive terms. */
  gloss: string;
  /**
   * Words built on this bound core. Each contains one of
   * `forms` as a substring; the test suite enforces that, so a
   * listed example is a checkable claim.
   */
  examples: readonly string[];
  note: string;
  /**
   * Words whose letters suggest this core but which are not
   * built on it (stain is not -tain). Named because the
   * near-miss is instructive, and excluded from readings.
   */
  falseFriends?: readonly string[];
}

// [id, forms, gloss, examples, note, falseFriends?]
type BoundRow = readonly [
  id: string,
  forms: readonly string[],
  gloss: string,
  examples: readonly string[],
  note: string,
  falseFriends?: readonly string[],
];

const BOUND_ROWS: readonly BoundRow[] = [
  ["ceive", ["ceive", "cept"], "take, seize", ["receive", "perceive", "deceive", "conceive", "reception", "perception", "deception", "conception"], "The -ceive verbs pair with -ception nouns: receive/reception, perceive/perception. Neither shape stands alone; the prefix carries the direction (re- back, per- through, de- away, con- together)."],
  ["mit", ["mit", "miss"], "send", ["transmit", "permit", "admit", "submit", "commit", "emit", "omit", "dismiss", "mission", "permission", "admission"], "The -mit verbs pair with -mission nouns. Miss the free word (to fail to hit) is a different root that shares the letters.", ["mitten", "limit", "summit", "hermit"]],
  ["duce", ["duce", "duct"], "lead", ["produce", "conduct", "reduce", "induce", "deduce", "seduce", "introduce", "product", "conductor", "reduction"], "Produce leads forth, reduce leads back, seduce leads aside. The -duct shape names the thing led (a product, an aqueduct's channel)."],
  ["tain", ["tain"], "hold", ["contain", "retain", "maintain", "obtain", "sustain", "detain", "attain", "entertain"], "Contain holds together, retain holds back, sustain holds up from below. Every member needs its prefix; there is no standalone *tain in this sense.", ["stain", "mountain", "curtain", "captain", "certain", "fountain"]],
  ["sist", ["sist"], "stand", ["consist", "resist", "insist", "persist", "assist", "desist", "subsist"], "Stand with (consist, assist), stand against (resist), stand on a point (insist). The free verb stand is the Germanic cousin, not this core."],
  ["clude", ["clude", "clus"], "close, shut", ["include", "exclude", "conclude", "preclude", "seclude", "inclusion", "exclusive", "conclusion"], "Include shuts in, exclude shuts out, seclude shuts apart. The -clus- shape appears before noun and adjective endings."],
  ["sume", ["sume", "sumpt"], "take up", ["assume", "presume", "consume", "resume", "assumption", "consumption", "presumption"], "Assume takes up a role or a belief, presume takes before knowing, consume takes up entirely. The -sumpt- shape carries the nouns."],
  ["pel", ["pel", "puls"], "drive, push", ["compel", "expel", "repel", "propel", "dispel", "impulse", "expulsion", "propulsion"], "Compel drives together, expel drives out, repel drives back. Impulse is the push itself, in the -puls- shape.", ["chapel", "gospel", "lapel"]],
  ["gress", ["gress"], "step, go", ["progress", "congress", "regress", "digress", "egress", "ingress", "transgress"], "Progress steps forward, congress steps together, digress steps aside. The core only walks with a prefix in front of it."],
  ["spect", ["spect", "pect"], "look, watch", ["inspect", "respect", "suspect", "expect", "prospect", "retrospect", "introspect"], "Inspect looks into, respect looks back at, suspect looks up from under. Spectacle and spectator keep the same core under suffixes instead."],
  ["vert", ["vert", "vers"], "turn", ["convert", "revert", "invert", "divert", "pervert", "version", "conversion", "reverse", "adverse", "converse"], "Convert turns with, invert turns in, divert turns aside. A version is a turning of a text; versus, turned against, escaped into a free word.", ["overt", "covert"]],
  ["tract", ["tract"], "draw, pull", ["attract", "contract", "extract", "subtract", "distract", "retract", "tractor"], "Attract draws toward, extract draws out, distract draws apart. A tractor is the puller, named by the same bound core."],
  ["fer", ["fer"], "carry, bear", ["transfer", "refer", "prefer", "differ", "suffer", "offer", "confer", "infer", "defer"], "Transfer carries across, prefer carries before, differ carries apart. Ferry and ferret share letters only.", ["ferry", "ferret", "fern", "inferno"]],
  ["ject", ["ject"], "throw", ["reject", "project", "inject", "eject", "object", "subject", "interject", "deject"], "Reject throws back, inject throws in, object throws against. The noun/verb stress shift in project and object rides on this core."],
  ["rupt", ["rupt"], "break, burst", ["rupture", "interrupt", "erupt", "corrupt", "disrupt", "abrupt", "bankrupt"], "Interrupt breaks between, erupt breaks out, abrupt is broken off short. Bankrupt remembers a broken bench in its history; synchronically the core is bound."],
  ["scrib", ["scrib", "script"], "write", ["describe", "prescribe", "inscribe", "subscribe", "transcribe", "description", "manuscript", "scripture"], "Describe writes down, prescribe writes before, subscribe writes under. Script escaped as a free noun, but inside these words the core is bound."],
  ["dict", ["dict"], "say, speak", ["predict", "contradict", "verdict", "dictate", "dictionary", "addict", "indict"], "Predict says before, contradict says against, a verdict is truly said. Dictate and dictionary keep the core under suffixes; the slang noun dict is a clipping, not this core standing alone."],
  ["port", ["port"], "carry", ["transport", "import", "export", "support", "report", "deport", "portable"], "Transport carries across, support carries from below, report carries back. The harbor word port is a different root that happens to share letters and to stand alone.", ["portion", "portrait", "portal", "opportune"]],
  ["voc", ["voc", "vok"], "call", ["vocal", "vocabulary", "advocate", "invoke", "provoke", "revoke", "evoke", "vocation"], "Invoke calls in, provoke calls forth, an advocate is called to a side. Voice is the same family by a French route and stands alone; this core does not."],
  ["cred", ["cred"], "believe, trust", ["credit", "credible", "credential", "incredible", "discredit", "credo"], "Credit is belief extended, a credential is what makes belief reasonable. Creed and credo stand alone as borrowings; -cred inside these words is bound."],
];

export const BOUND_ROOTS: readonly BoundRootEntry[] = Object.freeze(
  BOUND_ROWS.map(([id, forms, gloss, examples, note, falseFriends]) =>
    Object.freeze({
      id,
      display: `-${id}`,
      forms: Object.freeze([...forms]),
      gloss,
      examples: Object.freeze([...examples]),
      note,
      ...(falseFriends
        ? { falseFriends: Object.freeze([...falseFriends]) }
        : {}),
    }),
  ),
);

const BOUND_BY_ID = new Map(BOUND_ROOTS.map((entry) => [entry.id, entry]));
const BOUND_BY_EXAMPLE = new Map<string, BoundRootEntry>();
for (const entry of BOUND_ROOTS) {
  for (const example of entry.examples) BOUND_BY_EXAMPLE.set(example, entry);
}

/** Bound-root entry by id or display form ("ceive" or "-ceive"). */
export function boundRootEntry(
  idOrDisplay: string,
): BoundRootEntry | undefined {
  const id = idOrDisplay.trim().toLowerCase().replace(/^-+/, "");
  return BOUND_BY_ID.get(id);
}

// ---------------------------------------------------------------------------
// Cranberry morphemes: unique parts in essentially one word
// ---------------------------------------------------------------------------

export interface CranberryEntry {
  word: string;
  /** The unique part, e.g. "cran" in cranberry. */
  uniquePart: string;
  /** The partner part, which usually still reads clearly. */
  otherPart: string;
  uniquePosition: "initial" | "final";
  note: string;
  /** 0..1. Lower where the unique part's status is arguable. */
  confidence: number;
}

// [word, uniquePart, otherPart, uniquePosition, note, confidence]
type CranberryRow = readonly [
  string, string, string, "initial" | "final", string, number,
];

const CRANBERRY_ROWS: readonly CranberryRow[] = [
  ["cranberry", "cran", "berry", "initial", "The textbook case, and this table's namesake: berry reads clearly, cran- occurs nowhere else and means nothing separable to a present-day speaker.", 0.95],
  ["huckleberry", "huckle", "berry", "initial", "Huckle- is unique to this berry (and the names borrowed from it). The word is read whole, with berry as its only living part.", 0.9],
  ["raspberry", "rasp", "berry", "initial", "Rasp the verb (to grate) is a free word, but it is not what rasp- contributes here; the berry part is the only living piece, and the first part's origin is debated.", 0.65],
  ["mulberry", "mul", "berry", "initial", "Mul- survives only in this fruit name; the tree and berry are named by a part no other English word uses.", 0.8],
  ["twilight", "twi", "light", "initial", "Twi- once meant half or between (it is kin to twin and twice historically), but synchronically it lives only here: the half-light, read whole.", 0.85],
  ["lukewarm", "luke", "warm", "initial", "Luke- meant tepid and occurs only in this compound; warm carries the living meaning, and the whole has drifted to 'unenthusiastic' as well.", 0.9],
  ["cobweb", "cob", "web", "initial", "Cob- was an old word for a spider; today only web reads, and cob- is a fossil kept by this one word.", 0.85],
  ["unkempt", "kempt", "un", "final", "Kempt (combed) survives only negated: hair can be unkempt but, in ordinary use, never kempt. The negative kept the root alive.", 0.95],
  ["uncouth", "couth", "un", "final", "Couth (known, familiar) likewise survives only under un-. A playful modern couth is a back-formation joke, which proves the rule.", 0.95],
  ["disgruntled", "gruntled", "dis", "final", "Gruntled is not a living word in ordinary use; disgruntled kept the whole formation. Writers occasionally coin gruntled for comic effect, on purpose.", 0.9],
  ["inept", "ept", "in", "final", "Ept survives only inside inept. Like couth, it is occasionally revived as a joke, which is a deliberate coinage, not the standing word.", 0.9],
  ["nonchalant", "chalant", "non", "final", "Chalant (caring, concerned) is not an English word standing alone; nonchalant was borrowed whole and its second part never naturalized.", 0.9],
  ["feckless", "feck", "less", "initial", "Feck (effect, vigor, in Scots use) is not a general English word; feckless is read whole as lacking force or purpose.", 0.85],
  ["ruthless", "ruth", "less", "initial", "Ruth (pity) is archaic outside this word and the name Ruth; ruthless is the living form, and its root is a fossil.", 0.85],
  ["gormless", "gorm", "less", "initial", "Gorm (sense, attention, in dialect) never generalized; gormless kept it. A regional fossil in a now-general word.", 0.8],
  ["listless", "list", "less", "initial", "List here is an old noun meaning desire or inclination, not the free word list of items; the homograph hides a cranberry part.", 0.8],
  ["overwhelm", "whelm", "over", "final", "Whelm (to overturn, submerge) is archaic as a standalone verb; overwhelm and the newer underwhelm keep it in company.", 0.8],
];

export const CRANBERRY_WORDS: readonly CranberryEntry[] = Object.freeze(
  CRANBERRY_ROWS.map(
    ([word, uniquePart, otherPart, uniquePosition, note, confidence]) =>
      Object.freeze({ word, uniquePart, otherPart, uniquePosition, note, confidence }),
  ),
);

const CRANBERRY_BY_WORD = new Map(CRANBERRY_WORDS.map((e) => [e.word, e]));

/** Cranberry entry for a word, when listed. */
export function cranberryEntry(word: string): CranberryEntry | undefined {
  return CRANBERRY_BY_WORD.get(normalizeWord(word));
}

// ---------------------------------------------------------------------------
// Allomorph sets: one family, several root shapes
// ---------------------------------------------------------------------------

export interface AllomorphForm {
  form: string;
  /** The slot this shape fills ("past", "plural", "comparative"). */
  role: string;
}

export interface AllomorphSet {
  id: string;
  /** The citation form the family is filed under. */
  base: string;
  kind: Exclude<RootAlternationKind, "none" | "unresolved">;
  forms: readonly AllomorphForm[];
  note: string;
  confidence: number;
}

// [base, kind, forms as "form:role", note, confidence]
type AllomorphRow = readonly [
  base: string,
  kind: AllomorphSet["kind"],
  forms: readonly string[],
  note: string,
  confidence: number,
];

const ALLOMORPH_ROWS: readonly AllomorphRow[] = [
  ["sing", "vowel-alternation", ["sing:base", "sang:past", "sung:participle", "song:noun"], "The vowel ladder i-a-u, with the noun song in the same family. A writer can echo the whole set in one line and every form is heard as kin.", 0.95],
  ["drink", "vowel-alternation", ["drink:base", "drank:past", "drunk:participle/adjective"], "Drunk escaped as an adjective with its own life, a participle that became a state word.", 0.95],
  ["begin", "vowel-alternation", ["begin:base", "began:past", "begun:participle"], "The same i-a-u ladder as sing, under a prefix-shaped first syllable that is part of the root here.", 0.95],
  ["swim", "vowel-alternation", ["swim:base", "swam:past", "swum:participle"], "Short, old, and fully alive: no regular *swimmed in standard use.", 0.95],
  ["ring", "vowel-alternation", ["ring:base", "rang:past", "rung:participle/noun"], "Rung is also the ladder step, a noun that wandered from the same shape. Ring the circle is a different word sharing the spelling.", 0.9],
  ["sink", "vowel-alternation", ["sink:base", "sank:past", "sunk:participle"], "Sank and sunk still divide past and participle in careful use; both are heard in the past slot.", 0.9],
  ["run", "vowel-alternation", ["run:base", "ran:past"], "A two-shape family: run/ran, with running respelling the seam (runn-) in the regular forms.", 0.95],
  ["come", "vowel-alternation", ["come:base", "came:past"], "Come/came: the vowel lengthens and the final e is spelling furniture in both.", 0.95],
  ["sit", "vowel-alternation", ["sit:base", "sat:past"], "Sit/sat, beside set (to place), its causative cousin: a pair writers still mix and editors still catch.", 0.9],
  ["stand", "vowel-alternation", ["stand:base", "stood:past/participle"], "Stand/stood, and understand/understood rides the same alternation inside an opaque compound.", 0.95],
  ["write", "mixed", ["write:base", "wrote:past", "written:participle"], "Vowel change plus the -en participle: wrote for the past, written for the participle and the adjective.", 0.95],
  ["choose", "mixed", ["choose:base", "chose:past", "chosen:participle"], "Choose/chose/chosen: the vowel shortens, then the -en form keeps the long family resemblance.", 0.95],
  ["break", "mixed", ["break:base", "broke:past", "broken:participle"], "Broken doubles as an adjective with senses the verb never visits (broken sleep, broken English).", 0.95],
  ["speak", "mixed", ["speak:base", "spoke:past", "spoken:participle"], "Spoken-word as a genre name is this participle doing noun work.", 0.95],
  ["take", "mixed", ["take:base", "took:past", "taken:participle"], "Take/took/taken: three shapes, one of the most borrowed-into compounds families in the language (takeover, uptake, intake).", 0.95],
  ["give", "mixed", ["give:base", "gave:past", "given:participle"], "Given became a preposition and noun ('a given'), a participle that left the verb behind.", 0.95],
  ["see", "mixed", ["see:base", "saw:past", "seen:participle"], "See/saw/seen, with saw also a tool and a saying: homographs riding one alternation set.", 0.9],
  ["know", "mixed", ["know:base", "knew:past", "known:participle"], "The silent k is kept in every shape; known does adjective and noun work (the known, a known quantity).", 0.95],
  ["grow", "mixed", ["grow:base", "grew:past", "grown:participle"], "Grown-up is the participle frozen into a noun; grow/grew/grown is the living set behind it.", 0.95],
  ["throw", "mixed", ["throw:base", "threw:past", "thrown:participle"], "Throw/threw/thrown, the ow-ew-own pattern shared with grow and know.", 0.95],
  ["draw", "mixed", ["draw:base", "drew:past", "drawn:participle"], "Drawn as an adjective (drawn curtains, a drawn face) has drifted from the verb's central senses.", 0.9],
  ["do", "mixed", ["do:base", "did:past", "done:participle"], "Do/did/done: done is also a standalone adjective and discourse marker, far from auxiliary duty.", 0.95],
  ["die", "mixed", ["die:base", "dead:adjective", "death:noun"], "Die/dead/death: vowel and final consonant both move. Dying respells the seam (die -> dy- + -ing) in the regular form.", 0.9],
  ["think", "mixed", ["think:base", "thought:past/participle/noun"], "Think/thought: the -ought shape is shared with bring/bought-class verbs whose bases look nothing alike.", 0.9],
  ["bring", "mixed", ["bring:base", "brought:past/participle"], "Bring/brought: no letter-by-letter path from base to past; the pair is memorized whole.", 0.9],
  ["buy", "mixed", ["buy:base", "bought:past/participle"], "Buy/bought, rhyming in the past with brought, caught, taught, thought: a sound family, not a spelling one.", 0.9],
  ["teach", "mixed", ["teach:base", "taught:past/participle"], "Teach/taught beside learn/learned: the pair's irregularity is unevenly distributed, which is normal for old verbs.", 0.9],
  ["catch", "mixed", ["catch:base", "caught:past/participle"], "Catch/caught: a borrowed verb that joined the native -ought pattern by analogy, proof the pattern was once productive.", 0.85],
  ["tell", "mixed", ["tell:base", "told:past/participle"], "Tell/told, with toll (a bell, a fee) as homograph neighbors in the past shape.", 0.9],
  ["sell", "mixed", ["sell:base", "sold:past/participle"], "Sell/sold: sold-out and sellout are the participle and base frozen into nouns.", 0.9],
  ["foot", "umlaut-plural", ["foot:singular", "feet:plural"], "Foot/feet: the plural vowel fronted under an ending that later vanished. Football and footnote keep the singular shape.", 0.95],
  ["tooth", "umlaut-plural", ["tooth:singular", "teeth:plural"], "Tooth/teeth, the same oo-ee fronting as foot/feet and goose/geese.", 0.95],
  ["goose", "umlaut-plural", ["goose:singular", "geese:plural"], "Goose/geese; the verb goose and the tailor's goose are later homographs on the singular shape.", 0.95],
  ["man", "umlaut-plural", ["man:singular", "men:plural"], "Man/men, and woman/women rides it with the stress shifted: the spelling change sits in the second syllable, the sound change in the first.", 0.95],
  ["woman", "umlaut-plural", ["woman:singular", "women:plural"], "Woman/women: spelled as man/men, pronounced with the change up front. A spelling-pronunciation mismatch writers can hear but not see.", 0.9],
  ["mouse", "umlaut-plural", ["mouse:singular", "mice:plural"], "Mouse/mice for the animal; the computer mouse takes both mice and mouses, a new sense renegotiating the old plural.", 0.9],
  ["louse", "umlaut-plural", ["louse:singular", "lice:plural"], "Louse/lice, now mostly heard in the plural and in lousy, which drifted to mean merely bad.", 0.9],
  ["child", "mixed", ["child:singular", "children:plural"], "Children stacks two plural markings: the vowel change of the old plural plus -ren. A double-marked plural, kept because the first mark stopped being heard.", 0.9],
  ["brother", "mixed", ["brother:singular", "brethren:plural (archaic/religious)"], "Brethren survives in religious and fraternal address while brothers does the everyday work: one family, two registers.", 0.85],
  ["wife", "consonant-alternation", ["wife:singular", "wives:plural"], "The f voices to v before the plural ending, and spelling follows: wife/wives, knife/knives, life/lives.", 0.95],
  ["knife", "consonant-alternation", ["knife:singular", "knives:plural"], "Knife/knives: silent k, f-to-v voicing, and a plural that looks nothing like a regular -s.", 0.95],
  ["life", "consonant-alternation", ["life:singular", "lives:plural"], "Life/lives, where lives collides with the verb lives: one spelling, noun plural and verb form, told apart by sound.", 0.9],
  ["leaf", "consonant-alternation", ["leaf:singular", "leaves:plural/verb"], "Leaf/leaves, and leaves is also the verb leave's third person: homographs inside one alternation.", 0.9],
  ["wolf", "consonant-alternation", ["wolf:singular", "wolves:plural"], "Wolf/wolves keeps the f-to-v pattern; wolfed (ate hungrily) regularizes, because the verb is a newer formation.", 0.9],
  ["house", "consonant-alternation", ["house:noun", "houses:plural"], "The s voices to z in the plural where spelling does not show it: house/houses is a sound alternation wearing one spelling.", 0.85],
  ["go", "suppletion", ["go:base", "went:past", "gone:participle"], "Went was the past of wend, borrowed into go's paradigm; gone is go plus -en. The most suppletive common verb after be.", 0.95],
  ["be", "suppletion", ["be:base", "am:present (I)", "is:present (he/she/it)", "are:present (you/we/they)", "was:past (singular)", "were:past (plural/you)", "been:participle"], "Three old roots share one paradigm: be-, am/is/are, was/were. No shared letters hold it together; use alone does.", 0.95],
  ["good", "suppletion", ["good:base", "better:comparative", "best:superlative"], "Better and best come from a different root than good. Well joins the same set as the adverb: well/better/best.", 0.95],
  ["bad", "suppletion", ["bad:base", "worse:comparative", "worst:superlative"], "Worse/worst belong historically to a root meaning twisted or confused; bad adopted them as its grades.", 0.9],
  ["person", "suppletion", ["person:singular", "people:plural"], "People is the usual plural of person and also an independent noun (a people, peoples). Persons survives in legal and formal counting.", 0.85],
  ["much", "mixed", ["much:base", "more:comparative", "most:superlative"], "Much/more/most and many/more/most converge: two bases, one shared set of grades.", 0.85],
  ["little", "mixed", ["little:base", "less:comparative", "least:superlative"], "Little/less/least for amount; littler/littlest for size, especially of children: the sense chooses the paradigm.", 0.85],
  ["far", "mixed", ["far:base", "farther:comparative", "farthest:superlative", "further:comparative (figurative)", "furthest:superlative (figurative)"], "Farther for physical distance, further for figurative advance, in the careful distinction; usage overlaps and both are established.", 0.8],
  ["old", "mixed", ["old:base", "elder:comparative (family/seniority)", "eldest:superlative (family/seniority)"], "Older/oldest is the general grade; elder/eldest specialized to family order and seniority, and elder became a noun of respect.", 0.85],
];

export const ALLOMORPH_SETS: readonly AllomorphSet[] = Object.freeze(
  ALLOMORPH_ROWS.map(([base, kind, forms, note, confidence]) =>
    Object.freeze({
      id: base,
      base,
      kind,
      forms: Object.freeze(
        forms.map((spec) => {
          const at = spec.indexOf(":");
          return Object.freeze({
            form: spec.slice(0, at),
            role: spec.slice(at + 1),
          });
        }),
      ),
      note,
      confidence,
    }),
  ),
);

const ALLOMORPH_BY_FORM = new Map<string, AllomorphSet>();
for (const set of ALLOMORPH_SETS) {
  for (const form of set.forms) {
    // First set wins a shared form (lives, leaves stay with the
    // noun set that listed them first in table order).
    if (!ALLOMORPH_BY_FORM.has(form.form)) {
      ALLOMORPH_BY_FORM.set(form.form, set);
    }
  }
}

/** Allomorph set a form belongs to, when listed. */
export function allomorphSetFor(form: string): AllomorphSet | undefined {
  return ALLOMORPH_BY_FORM.get(normalizeWord(form));
}

// ---------------------------------------------------------------------------
// Transparency examples: do the parts still add up?
// ---------------------------------------------------------------------------

export interface TransparencyEntry {
  word: string;
  transparency: Exclude<
    RootTransparency, "not-applicable" | "unresolved"
  >;
  /** The parts as a present-day reader might see them. */
  parts: string;
  note: string;
  confidence: number;
}

// [word, transparency, parts, note, confidence]
type TransparencyRow = readonly [
  string, TransparencyEntry["transparency"], string, string, number,
];

const TRANSPARENCY_ROWS: readonly TransparencyRow[] = [
  ["hopeless", "transparent", "hope + -less", "Without hope, exactly as built. The parts predict the whole on first meeting.", 0.95],
  ["darkness", "transparent", "dark + -ness", "The state of being dark, physical or figurative, straight from the parts.", 0.95],
  ["singer", "transparent", "sing + -er", "One who sings. The -er ambiguity (bigger vs singer) is settled by the verb stem here.", 0.9],
  ["unbreakable", "transparent", "un- + break + -able", "Not able to be broken, three living parts in a row. A model transparent coinage pattern.", 0.95],
  ["rainfall", "transparent", "rain + fall", "Rain that falls, measured. Compound parts both living, meaning the sum.", 0.9],
  ["necklace", "transparent", "neck + lace", "A lace for the neck, generalized to any neck ornament. Still readable from the parts.", 0.85],
  ["bookshelf", "transparent", "book + shelf", "A shelf for books; the compound says what it holds.", 0.95],
  ["breakfast", "semi-transparent", "break + fast", "Breaking the night's fast: fast in the sense of not eating is now the rarer reading, so the parts half-explain the meal.", 0.9],
  ["cupboard", "semi-transparent", "cup + board", "A board for cups, now a closed cabinet; spelling keeps the parts, pronunciation has worn them down.", 0.9],
  ["holiday", "semi-transparent", "holy + day", "A holy day widened to any day off. The parts are visible; the meaning has broadened past them.", 0.9],
  ["deadline", "semi-transparent", "dead + line", "A line not to be crossed, in its prison-camp origin; now a time limit. The metaphor is still audible once pointed out.", 0.8],
  ["hotdog", "semi-transparent", "hot + dog", "Hot reads clearly; dog contributes nothing about the contents. Half a compound is a joke the word keeps telling.", 0.85],
  ["handsome", "semi-transparent", "hand + -some", "Once handy or convenient, then good-looking. The hand is still spelled there; the sense moved.", 0.8],
  ["awful", "semi-transparent", "awe + -ful", "Full of awe, then dreadful, then merely bad. The parts are recoverable; the current sense is not their sum.", 0.85],
  ["income", "semi-transparent", "in + come", "What comes in: the parts work, but only in the money sense the word specialized into.", 0.8],
  ["mistake", "semi-transparent", "mis- + take", "A taking wrongly. The parts gesture at the meaning without quite delivering it.", 0.8],
  ["blackbird", "semi-transparent", "black + bird", "A species name, not any black bird: the compound specialized, which is why blackbird and black bird differ.", 0.85],
  ["understand", "opaque", "under + stand (apparent)", "Standing under does not deliver comprehending. The parts are historical, not living; the word is read whole.", 0.95],
  ["butterfly", "opaque", "butter + fly (apparent)", "Neither butter nor a fly in the relevant sense. A compound whose parts mislead, kept whole by use.", 0.9],
  ["carpet", "opaque", "car + pet (apparent)", "Not a car, not a pet: the apparent parts are a spelling accident. Segmenting it invents a false family.", 0.95],
  ["goodbye", "opaque", "god be with ye (worn down)", "A whole blessing compressed into one word; no part of the surface now reads as its source.", 0.9],
  ["lord", "opaque", "loaf-keeper (worn down)", "Once the keeper of the bread; the surface shows neither loaf nor keeper. Rank words often wear this smooth.", 0.85],
  ["lady", "opaque", "loaf-kneader (worn down)", "The bread-maker beside the loaf-keeper: lord and lady are a worn-down household pair.", 0.85],
  ["window", "opaque", "wind + eye (historical)", "A wind-eye, in its Norse source. English kept the word and lost the picture; the parts no longer read.", 0.85],
  ["husband", "opaque", "house + dweller (historical)", "The house-dweller or householder. Band here is not the free word band in its current senses.", 0.8],
  ["forget", "opaque", "for- + get (apparent)", "Get is visible, but for- in its old sense of away or amiss is not a living prefix here; the whole is read at once.", 0.8],
  ["become", "opaque", "be- + come (apparent)", "Come is visible, becoming is not arriving. A common verb whose parts stopped adding up long ago.", 0.8],
];

export const TRANSPARENCY_EXAMPLES: readonly TransparencyEntry[] =
  Object.freeze(
    TRANSPARENCY_ROWS.map(([word, transparency, parts, note, confidence]) =>
      Object.freeze({ word, transparency, parts, note, confidence }),
    ),
  );

const TRANSPARENCY_BY_WORD = new Map(
  TRANSPARENCY_EXAMPLES.map((e) => [e.word, e]),
);

/** Authored transparency reading for a word, when listed. */
export function transparencyEntry(
  word: string,
): TransparencyEntry | undefined {
  return TRANSPARENCY_BY_WORD.get(normalizeWord(word));
}

// ---------------------------------------------------------------------------
// Homographic roots: one spelling, more than one root
// ---------------------------------------------------------------------------

export interface HomographSense {
  /** Short sense id a caller can tag with ("tree", "dog"). */
  senseId: string;
  gloss: string;
}

export interface HomographRootEntry {
  spelling: string;
  senses: readonly HomographSense[];
  note: string;
}

// [spelling, senses as "senseId:gloss", note]
type HomographRow = readonly [string, readonly string[], string];

const HOMOGRAPH_ROWS: readonly HomographRow[] = [
  ["bark", ["tree:the outer covering of a trunk", "dog:the sharp cry of a dog"], "Two roots, one spelling: the idiom about barking up a tree mixes both. Grouping by spelling conflates the families."],
  ["bank", ["river:the land beside water", "money:a financial institution"], "The money bank is a bench in its history, the river bank a slope; the families (banker, embankment) split by sense."],
  ["bat", ["animal:the flying mammal", "club:a hitting implement"], "Bat the animal and bat the club share no root; batted and batty belong to different families."],
  ["lead", ["guide:to go first and show the way", "metal:the heavy grey metal"], "Lead/led against lead the metal: spelling identical, sound and root apart. A headline writer's trap."],
  ["wind", ["air:moving air", "turn:to twist or coil"], "Wind the weather and wind the clock: one spelling, two sounds, two roots. Wound belongs to the turning one."],
  ["tear", ["rip:to pull apart", "drop:a drop from the eye"], "Tear the rip and tear the drop differ in sound and root; torn belongs to the first, tearful to the second."],
  ["bow", ["bend:to bend the body or head", "weapon:a weapon for arrows; a knot; a ship's front"], "Bow carries several roots under one spelling; bowsprit and bowtie split from bowing."],
  ["row", ["line:a line of things", "quarrel:a noisy dispute", "propel:to move a boat with oars"], "Three roots: a row of houses, a row with a neighbor, rowing a boat. Sound separates the quarrel."],
  ["bass", ["fish:the fish", "low:low in pitch"], "Bass the fish and bass the low note: one spelling, two sounds, two families (bassoon keeps the low one)."],
  ["close", ["near:near in space or time", "shut:to shut"], "Close the door against close by: adjective and verb from one history, but sound and family behavior split."],
  ["live", ["alive:having life", "dwell:to reside; to be alive"], "Live wire, live music, live here: the adjective and verb pronounce differently and build different families."],
  ["read", ["present:to read now", "past:read earlier"], "Read/read: present and past share a spelling and differ in sound, an alternation spelling hides."],
  ["wound", ["injury:an injury", "turned:past of wind (to coil)"], "A wound and wound up: the injury noun and the coiling verb's past are unrelated roots."],
  ["minute", ["time:a unit of time", "tiny:extremely small"], "Minute the time and minute the tiny: stress and sound split what spelling joins."],
  ["present", ["gift:a gift; here and now", "show:to show or introduce"], "Present the gift, the present moment, present the speaker: stress moves with the job."],
  ["object", ["thing:a thing", "protest:to protest"], "Object the thing and object to a plan: the -ject core is shared historically, the stress and sense split."],
  ["refuse", ["decline:to decline", "rubbish:rubbish, waste"], "Refuse to go against refuse collection: verb and noun, sound apart."],
  ["produce", ["make:to make or grow", "goods:agricultural goods"], "Produce the verb and produce the goods: the -duce core under two stresses."],
  ["content", ["satisfied:satisfied", "contents:what is contained"], "Content with one's lot against the content of a book: two roots, two sounds."],
  ["desert", ["sand:a dry sandy region", "abandon:to abandon"], "Desert the sand and desert a post, with dessert as the sweet near-miss spelling."],
  ["invalid", ["ill:a person who is ill", "void:not valid"], "Invalid the patient and invalid the ticket: stress and sense split."],
  ["polish", ["shine:to shine; shine itself", "poland:of Poland; its language"], "Polish the boots, Polish the language: capitalization does in writing what sound does in speech."],
  ["dove", ["bird:the bird", "dived:past of dive (in some varieties)"], "Dove the bird and dove into the pool: the verb form is a newer analogical past in American use."],
  ["sow", ["seed:to plant seed", "pig:a female pig"], "Sow the seed, sow the pig: two roots, two sounds, one spelling."],
  ["sewer", ["drain:a drain channel", "stitch:one who sews"], "Sewer the drain and sewer the stitcher: the second is sew plus -er, the first a root of its own."],
];

export const HOMOGRAPH_ROOTS: readonly HomographRootEntry[] = Object.freeze(
  HOMOGRAPH_ROWS.map(([spelling, senses, note]) =>
    Object.freeze({
      spelling,
      senses: Object.freeze(
        senses.map((spec) => {
          const at = spec.indexOf(":");
          return Object.freeze({
            senseId: spec.slice(0, at),
            gloss: spec.slice(at + 1),
          });
        }),
      ),
      note,
    }),
  ),
);

const HOMOGRAPH_BY_SPELLING = new Map(
  HOMOGRAPH_ROOTS.map((e) => [e.spelling, e]),
);

/** Homograph entry for a spelling, when listed. */
export function homographRoot(
  spelling: string,
): HomographRootEntry | undefined {
  return HOMOGRAPH_BY_SPELLING.get(normalizeWord(spelling));
}

// ---------------------------------------------------------------------------
// Caller lexicon: the writer's own root tagging wins
// ---------------------------------------------------------------------------

export interface RootLexiconEntry {
  /** The word being tagged, normalized. */
  word: string;
  /** The root the writer files this word under. */
  root: string;
  kind?: RootKind;
  transparency?: RootTransparency;
  gloss?: string;
  /**
   * Sense tag that splits homographs: two entries may share a
   * root spelling with different senseIds and group apart.
   */
  senseId?: string;
  note?: string;
}

const KIND_SET = new Set<string>(ROOT_KINDS);
const TRANSPARENCY_SET = new Set<string>(ROOT_TRANSPARENCIES);

function cleanText(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.trim().replace(/\s+/g, " ").slice(0, max);
  return text || undefined;
}

function cleanTerm(value: unknown): string {
  if (typeof value !== "string") return "";
  return normalizeWord(value).replace(/[^a-z'-]/g, "");
}

/**
 * Validate untrusted caller lexicon data (saved root tagging,
 * imported glossaries). Invalid entries drop out; a repeated
 * word keeps its last definition. Capped at 500 entries.
 */
export function sanitizeRootLexicon(raw: unknown): RootLexiconEntry[] {
  if (!Array.isArray(raw)) return [];
  const byWord = new Map<string, RootLexiconEntry>();
  for (const item of raw.slice(0, 2000)) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const word = cleanTerm(record.word);
    const root = cleanTerm(record.root);
    if (!word || !root) continue;
    const entry: RootLexiconEntry = { word, root };
    if (typeof record.kind === "string" && KIND_SET.has(record.kind)) {
      entry.kind = record.kind as RootKind;
    }
    if (
      typeof record.transparency === "string" &&
      TRANSPARENCY_SET.has(record.transparency)
    ) {
      entry.transparency = record.transparency as RootTransparency;
    }
    const gloss = cleanText(record.gloss, 240);
    if (gloss) entry.gloss = gloss;
    const senseId = cleanTerm(record.senseId);
    if (senseId) entry.senseId = senseId;
    const note = cleanText(record.note, 240);
    if (note) entry.note = note;
    byWord.set(word, entry);
    if (byWord.size >= 500) break;
  }
  return [...byWord.values()];
}

export interface RootOptions {
  /**
   * Words the caller knows stand alone (dictionary, saved
   * words, document vocabulary). An extracted core attested
   * here reads as a free root; absence never proves a core is
   * bound, it leaves the kind unresolved.
   */
  knownWords?: readonly string[];
  /** The writer's own root tagging; wins word for word. */
  lexicon?: readonly RootLexiconEntry[];
  limit?: number;
}

/** Normalized root term: lowercase, edge punctuation stripped. */
export function normalizeRootTerm(term: string): string {
  return normalizeWord(term).replace(/’/g, "'");
}

/**
 * Grouping key for a root: the root spelling, plus "#senseId"
 * when the caller tagged a sense, so homographs can split.
 */
export function rootKey(root: string, senseId?: string): string {
  const base = normalizeRootTerm(root);
  return senseId ? `${base}#${normalizeRootTerm(senseId)}` : base;
}

// ---------------------------------------------------------------------------
// Single-word root reading
// ---------------------------------------------------------------------------

export interface StemChainStep {
  form: string;
  /** True when the caller's word list attests this step. */
  inKnownList: boolean;
}

export interface RootAffixLoad {
  prefixCount: number;
  suffixCount: number;
  derivationalCount: number;
  inflectionalCount: number;
  total: number;
}

export interface RootAlternationReading {
  kind: RootAlternationKind;
  basis: "authored-table" | "spelling" | "unresolved";
  setId?: string;
  note: string;
}

export interface RootReading {
  /** Normalized word as analyzed. */
  word: string;
  /** The lexical core the word is filed under ("hope", "ceive"). */
  root: string;
  /** Grouping key; carries "#senseId" when the caller tagged one. */
  rootKey: string;
  /**
   * The root's surface shape inside this word ("happi" in
   * happiness, "ceive" in receive), or "" when the root
   * spelling does not appear (went -> go, children -> child).
   */
  surfaceRoot: string;
  kind: RootKind;
  kindBasis: RootBasis;
  transparency: RootTransparency;
  transparencyBasis: RootBasis;
  position: RootPosition;
  /** Offset of surfaceRoot in word; -1 when absent. */
  rootStart: number;
  rootLength: number;
  /** Share of the word's letters the surface root carries, 0..1. */
  rootShare: number | null;
  affixLoad: RootAffixLoad;
  /** "un- + break + -able", "re- + -ceive": the reading, for display. */
  label: string;
  /**
   * Peeling steps from the word down to the root, outermost
   * affix first (hopelessness -> hopeless -> hope). A display
   * of the segmentation, not a claimed order of coinage;
   * intermediate steps may be unattested candidates and say so.
   */
  stemChain: StemChainStep[];
  /** What the outermost affix attached to; the word itself if bare. */
  immediateStem: string;
  /** Allomorph reading, when the word sits in a listed set. */
  alternation?: RootAlternationReading;
  boundRoot?: BoundRootEntry;
  cranberry?: CranberryEntry;
  homograph?: HomographRootEntry;
  /** Caller lexicon entry, when supplied; it wins over tables. */
  caller?: RootLexiconEntry;
  confidence: MorphologyConfidence;
  /** True when no living affix is claimed (king, understand). */
  opaque: boolean;
  /** True for listed irregular forms (children, went). */
  irregular: boolean;
  /** True for hyphenated compounds; root is the head's root. */
  compound: boolean;
  ambiguities: string[];
  notes: string[];
}

function affixLoadOf(morphology: WordMorphology): RootAffixLoad {
  const all = [...morphology.prefixes, ...morphology.suffixes];
  return {
    prefixCount: morphology.prefixes.length,
    suffixCount: morphology.suffixes.length,
    derivationalCount: all.filter((s) => s.role === "derivational").length,
    inflectionalCount: all.filter((s) => s.role === "inflectional").length,
    total: all.length,
  };
}

/**
 * Peeling chain from morphology segments. At each step the
 * outermost suffix or the outermost prefix can come off; the
 * order that lands on an attested intermediate is preferred,
 * so unbreakable peels to breakable when the caller attests
 * it, and to unbreak (unattested, and labelled so) otherwise.
 */
function stemChainOf(
  morphology: WordMorphology,
  known: ReadonlySet<string>,
  surfaceRoot: string = morphology.root,
): StemChainStep[] {
  const prefixes = morphology.prefixes.map((s) => s.text);
  const suffixes = morphology.suffixes.map((s) => s.text);
  // Intermediate steps wear the root's surface shape (writ- in
  // writer, happi- before -ly); the final step is the root in
  // citation form (write, happy).
  const render = (pre: string[], suf: string[]): string =>
    [...pre, suf.length > 0 ? surfaceRoot : morphology.root, ...suf].join("");
  const steps: StemChainStep[] = [
    { form: morphology.word, inKnownList: known.has(morphology.word) },
  ];
  let pre = prefixes;
  let suf = suffixes;
  while (pre.length > 0 || suf.length > 0) {
    const dropSuffix =
      suf.length > 0 ? render(pre, suf.slice(0, -1)) : null;
    const dropPrefix = pre.length > 0 ? render(pre.slice(1), suf) : null;
    let next: string;
    if (dropSuffix !== null && dropPrefix !== null) {
      if (known.has(dropPrefix) && !known.has(dropSuffix)) {
        next = dropPrefix;
        pre = pre.slice(1);
      } else {
        next = dropSuffix;
        suf = suf.slice(0, -1);
      }
    } else if (dropSuffix !== null) {
      next = dropSuffix;
      suf = suf.slice(0, -1);
    } else {
      next = dropPrefix as string;
      pre = pre.slice(1);
    }
    steps.push({ form: next, inKnownList: known.has(next) });
  }
  return steps;
}

function positionOf(
  word: string,
  surfaceRoot: string,
  rootStart: number,
): RootPosition {
  if (!surfaceRoot || rootStart < 0) return "absent";
  if (surfaceRoot === word) return "whole";
  if (rootStart === 0) return "initial";
  if (rootStart + surfaceRoot.length === word.length) return "final";
  return "medial";
}

/**
 * Affix load counted from a refined label's parts, so a bound
 * or cranberry reading counts its partner parts exactly once
 * (perceive: per- + -ceive is one partner, however morphology
 * segmented the surface). Inflectional count is inherited,
 * capped at the parts after the core.
 */
function loadFromLabelParts(
  parts: readonly string[],
  morphology: WordMorphology,
  coreIndex?: number,
): RootAffixLoad {
  const core =
    coreIndex ??
    Math.max(0, parts.findIndex((part) => part.startsWith("-")));
  const prefixCount = core;
  const suffixCount = Math.max(0, parts.length - core - 1);
  const total = prefixCount + suffixCount;
  const inflectionalCount = Math.min(
    morphology.suffixes.filter((s) => s.role === "inflectional").length,
    suffixCount,
  );
  return {
    prefixCount,
    suffixCount,
    derivationalCount: total - inflectionalCount,
    inflectionalCount,
    total,
  };
}

/**
 * Read one word's root: its core, kind, transparency, position,
 * share of the word, affix load, and peeling chain. Caller
 * lexicon wins; authored bound/cranberry tables refine the
 * wordFamilies segmentation where that reading deliberately
 * leaves a word whole (receive, cranberry); everything else is
 * inherited with its confidence and guards.
 */
export function analyzeRoot(
  input: string,
  options: RootOptions = {},
): RootReading {
  const word = normalizeWord(input).replace(/’/g, "'");
  const known = new Set(cleanWordList(options.knownWords ?? []));
  const callerByWord = new Map(
    sanitizeRootLexicon(options.lexicon ?? []).map((e) => [e.word, e]),
  );
  const caller = callerByWord.get(word);
  const morphology = analyzeWordMorphology(word, {
    knownWords: options.knownWords,
  });
  const notes: string[] = [];
  const ambiguities = [...morphology.ambiguities];

  if (!word) {
    return {
      word: "", root: "", rootKey: "", surfaceRoot: "",
      kind: "unresolved", kindBasis: "unresolved",
      transparency: "unresolved", transparencyBasis: "unresolved",
      position: "absent", rootStart: -1, rootLength: 0, rootShare: null,
      affixLoad: {
        prefixCount: 0, suffixCount: 0, derivationalCount: 0,
        inflectionalCount: 0, total: 0,
      },
      label: "", stemChain: [], immediateStem: "",
      confidence: "low", opaque: true, irregular: false, compound: false,
      ambiguities: [], notes: ["Nothing to analyze."],
    };
  }

  let root = morphology.root;
  let label = morphology.label;
  let confidence = morphology.confidence;
  let opaque = morphology.opaque;
  let boundRoot: BoundRootEntry | undefined;
  let cranberry: CranberryEntry | undefined;
  let allomorphSet: AllomorphSet | undefined;
  let labelLoad: RootAffixLoad | undefined;

  // Candidate stems the tables may claim: the word itself, the
  // morphology root, and each peeling step between them. This
  // is how perceiving (perce + -ive + -ing by segmentation)
  // still reaches its listed stem perceive, and cranberries
  // reaches cranberry, without claiming spelling lookalikes.
  const prelimChain = stemChainOf(morphology, known);
  const stemVariants = (stem: string): string[] => {
    const variants = [stem, `${stem}e`];
    const stripped = stem.replace(/(ing|ed|es|s)$/, "");
    if (stripped !== stem && stripped.length >= 3) {
      variants.push(stripped, `${stripped}e`);
      if (/(.)\1$/.test(stripped)) {
        variants.push(stripped.slice(0, -1));
      }
    }
    return variants;
  };
  const candidateStems = [
    ...stemVariants(word),
    morphology.root,
    ...prelimChain.flatMap((step) => stemVariants(step.form)),
  ];

  // Bound-root refinement: receive is left whole by morphology
  // and perceive is segmented perce + -ive, but the bound core
  // is the depth a writer can build a family on. Only listed
  // examples (or a root that is itself a bound id, transmit ->
  // mit) earn this; spelling lookalikes do not.
  if (!caller) {
    let matchedStem: string | undefined;
    let candidate: BoundRootEntry | undefined;
    for (const stem of candidateStems) {
      candidate =
        BOUND_BY_EXAMPLE.get(stem) ??
        (stem === morphology.root && stem !== word
          ? BOUND_BY_ID.get(stem)
          : undefined);
      // Named false friends never earn the bound reading,
      // even when segmentation lands on the core spelling
      // (portion -> port + -ion is not the carry root).
      if (
        candidate &&
        !candidate.falseFriends?.includes(word) &&
        !candidate.falseFriends?.includes(stem)
      ) {
        matchedStem = stem;
        break;
      }
      candidate = undefined;
    }
    if (candidate && matchedStem) {
      const form = [...candidate.forms]
        .sort((a, b) => b.length - a.length)
        .find((f) => matchedStem.includes(f));
      if (form) {
        boundRoot = candidate;
        const at = matchedStem.indexOf(form);
        const before = matchedStem.slice(0, at);
        const after = matchedStem.slice(at + form.length);
        const parts: string[] = [];
        if (before) parts.push(`${before}-`);
        parts.push(`-${form}`);
        if (matchedStem === word || !word.startsWith(matchedStem)) {
          // The ending after the core is part of the listed
          // word itself (reception: re- + -cept + -ion). A
          // lone silent e is spelling, not a part (impulse).
          if (after && after !== "e") parts.push(`-${after}`);
          if (matchedStem !== word) {
            for (const suffix of morphology.suffixes) {
              if (suffix.role === "inflectional") parts.push(suffix.display);
            }
          }
        } else {
          // Inflection morphology claimed rides outside the
          // bound core (perceiving: per- + -ceive + -ing).
          for (const suffix of morphology.suffixes) {
            if (suffix.role === "inflectional") parts.push(suffix.display);
          }
        }
        label = parts.join(" + ");
        root = candidate.id;
        opaque = false;
        confidence = "medium";
        labelLoad = loadFromLabelParts(parts, morphology);
        notes.push(
          `Bound core -${form} (${candidate.gloss}): it never stands alone in this sense, so the family is filed under the bound root. ${candidate.note}`,
        );
      }
    }
  }

  // Cranberry refinement: the unique part is the finding, even
  // when morphology segments the living partner (cranberries)
  // or the unique part itself (unkempt -> un- + kempt).
  if (!caller && !boundRoot) {
    const candidate = candidateStems
      .map((stem) => CRANBERRY_BY_WORD.get(stem))
      .find((entry) => entry !== undefined);
    if (candidate) {
      cranberry = candidate;
      root =
        candidate.uniquePosition === "final"
          ? candidate.uniquePart
          : candidate.otherPart;
      const inflection = morphology.suffixes
        .filter((s) => s.role === "inflectional")
        .map((s) => s.display);
      const coreLabel =
        candidate.uniquePosition === "final"
          ? `${candidate.otherPart}- + -${candidate.uniquePart}`
          : `${candidate.uniquePart}- + ${candidate.otherPart}`;
      label = [coreLabel, ...inflection].join(" + ");
      opaque = false;
      if (confidence === "low") confidence = "medium";
      labelLoad = loadFromLabelParts(
        [...coreLabel.split(" + "), ...inflection],
        morphology,
        candidate.uniquePosition === "final" ? 1 : 1,
      );
      notes.push(
        `Cranberry morpheme ${candidate.uniquePart}-: a unique part in essentially this one word. ${candidate.note}`,
      );
    }
  }

  // Allomorph filing: a listed family form files under the
  // set's citation base, so sing/sang/sung/song group and echo
  // as one family, and wives files under wife. The table is
  // the claim; the surface shape is recorded separately.
  if (!caller && !boundRoot && !cranberry) {
    const set = ALLOMORPH_BY_FORM.get(word);
    if (set && word !== set.base) {
      allomorphSet = set;
      root = set.base;
      opaque = false;
      if (!morphology.irregular) {
        const role =
          set.forms.find((f) => f.form === word)?.role ?? "form";
        label = `${word} \u2192 ${set.base} (${role})`;
      }
      if (confidence === "low") confidence = "medium";
    }
  }

  // Caller tagging wins over every table and reading.
  if (caller) {
    root = caller.root;
    label = caller.root === word ? word : `${word} -> ${caller.root}`;
    opaque = false;
    confidence = "high";
    boundRoot = undefined;
    cranberry = undefined;
    allomorphSet = undefined;
    notes.push(
      `Writer's own root tagging: filed under "${caller.root}"` +
        (caller.gloss ? ` (${caller.gloss})` : "") +
        (caller.note ? `. ${caller.note}` : "."),
    );
  }

  // Surface shape of the root inside this word. Seam respellings
  // come from morphology's adjustment record (happy -> happi-,
  // hope -> hop-, run -> runn-); otherwise the root spelling
  // itself, when it appears; otherwise absent (went -> go).
  let surfaceRoot = "";
  let rootStart = -1;
  const prefixLength = morphology.prefixes.reduce(
    (sum, s) => sum + s.text.length, 0,
  );
  const seamSurface = (): string => {
    const adjustments = morphology.adjustments.join(" ");
    if (adjustments.includes("y \u2192 i") && root.endsWith("y")) {
      return `${root.slice(0, -1)}i`;
    }
    if (adjustments.includes("ie \u2192 y") && root.endsWith("ie")) {
      return `${root.slice(0, -2)}y`;
    }
    if (adjustments.includes("silent e dropped") && root.endsWith("e")) {
      return root.slice(0, -1);
    }
    if (adjustments.includes("doubled")) {
      return `${root}${root.slice(-1)}`;
    }
    return "";
  };
  if (boundRoot) {
    const form = [...boundRoot.forms]
      .sort((a, b) => b.length - a.length)
      .find((f) => word.includes(f));
    if (form) {
      surfaceRoot = form;
      rootStart = word.indexOf(form);
    } else {
      // Inflected shape: perceiving carries ceiv-, not ceive.
      const clipped = boundRoot.forms
        .map((f) => f.replace(/e$/, ""))
        .sort((a, b) => b.length - a.length)
        .find((f) => f.length >= 3 && word.includes(f));
      if (clipped) {
        surfaceRoot = clipped;
        rootStart = word.indexOf(clipped);
      }
    }
  } else if (cranberry) {
    const variant = root.endsWith("y") ? `${root.slice(0, -1)}i` : root;
    if (word.includes(root)) {
      surfaceRoot = root;
      rootStart = word.indexOf(root);
    } else if (word.includes(variant)) {
      surfaceRoot = variant;
      rootStart = word.indexOf(variant);
    }
  } else if (allomorphSet) {
    if (allomorphSet.kind !== "suppletion") {
      surfaceRoot =
        morphology.root !== word && word.includes(morphology.root)
          ? morphology.root
          : word;
      rootStart = word.indexOf(surfaceRoot);
    }
  } else if (caller) {
    if (root && word.includes(root)) {
      surfaceRoot = root;
      rootStart = word.indexOf(root);
    }
  } else {
    const seam = seamSurface();
    if (seam && word.startsWith(seam, prefixLength)) {
      surfaceRoot = seam;
      rootStart = prefixLength;
    } else if (root && word.startsWith(root, prefixLength)) {
      surfaceRoot = root;
      rootStart = prefixLength;
    } else if (root && word.includes(root)) {
      surfaceRoot = root;
      rootStart = word.indexOf(root);
    } else if (seam && word.includes(seam)) {
      surfaceRoot = seam;
      rootStart = word.indexOf(seam);
    }
  }

  const affixLoad = labelLoad ?? affixLoadOf(morphology);

  // Kind: caller > authored table > attestation > occurrence.
  let kind: RootKind;
  let kindBasis: RootBasis;
  const bare =
    affixLoad.total === 0 && !boundRoot && !cranberry && !allomorphSet;
  const isPhrase = word.includes(" ");
  const isCompound = morphology.relation === "compound";
  if (caller?.kind) {
    kind = caller.kind;
    kindBasis = "caller";
  } else if (boundRoot) {
    kind = "bound";
    kindBasis = "authored-table";
  } else if (cranberry) {
    kind = "cranberry";
    kindBasis = "authored-table";
  } else if (allomorphSet) {
    // The citation base stands alone by construction of the
    // table (sing, wife, foot, go).
    kind = "free";
    kindBasis = "authored-table";
  } else if (isPhrase) {
    kind = "unresolved";
    kindBasis = "unresolved";
    notes.push(
      "Phrases are treated as a whole; analyze each word for its root.",
    );
  } else if (isCompound) {
    // The head root did not occur alone inside the compound,
    // so occurrence cannot attest it free.
    if (known.has(root)) {
      kind = "free";
      kindBasis = "attested";
    } else {
      kind = "unresolved";
      kindBasis = "unresolved";
      notes.push(
        `Compound head root "${root}": nothing supplied attests it standing alone, so free vs bound is left unresolved.`,
      );
    }
  } else if (bare) {
    kind = "free";
    kindBasis = "occurrence";
    if (opaque) {
      notes.push(
        "Left whole as opaque: the apparent affix is not a living part here, so the word itself is the root a family would file under.",
      );
    }
  } else if (known.has(root)) {
    kind = "free";
    kindBasis = "attested";
  } else if (morphology.irregular) {
    kind = "unresolved";
    kindBasis = "unresolved";
    notes.push(
      `Irregular form of "${root}": the root spelling does not appear in this word, and the caller's list does not attest the base standing alone.`,
    );
  } else {
    kind = "unresolved";
    kindBasis = "unresolved";
    notes.push(
      `The core "${root}" was extracted by segmentation; nothing supplied attests it standing alone, so free vs bound is left unresolved rather than guessed.`,
    );
  }

  // Transparency: caller > authored table > derived reading.
  const transparencyListed =
    TRANSPARENCY_BY_WORD.get(word) ?? TRANSPARENCY_BY_WORD.get(morphology.root);
  let transparency: RootTransparency;
  let transparencyBasis: RootBasis;
  if (caller?.transparency) {
    transparency = caller.transparency;
    transparencyBasis = "caller";
  } else if (transparencyListed) {
    transparency = transparencyListed.transparency;
    transparencyBasis = "authored-table";
    notes.push(
      `Transparency (${transparencyListed.parts}): ${transparencyListed.note}`,
    );
  } else if (allomorphSet) {
    transparency = "not-applicable";
    transparencyBasis = "authored-table";
  } else if (isPhrase || isCompound) {
    transparency = "unresolved";
    transparencyBasis = "unresolved";
  } else if (bare && !opaque) {
    transparency = "not-applicable";
    transparencyBasis = "occurrence";
  } else if (opaque) {
    transparency = "opaque";
    transparencyBasis = "segmentation";
  } else if (kind === "bound" || kind === "cranberry") {
    transparency = "semi-transparent";
    transparencyBasis = "authored-table";
    notes.push(
      "Semi-transparent by construction: one part reads clearly, the bound or unique part does not stand alone.",
    );
  } else if (kind === "free" && confidence !== "low") {
    transparency = "transparent";
    transparencyBasis = kindBasis === "attested" ? "attested" : "segmentation";
  } else {
    transparency = "unresolved";
    transparencyBasis = "unresolved";
  }

  // Allomorph reading when the word sits in a listed set.
  let alternation: RootAlternationReading | undefined;
  const set = ALLOMORPH_BY_FORM.get(word) ?? ALLOMORPH_BY_FORM.get(root);
  if (set && (set.forms.some((f) => f.form === word) || word === set.base)) {
    alternation = {
      kind: set.kind,
      basis: "authored-table",
      setId: set.id,
      note: set.note,
    };
    if (morphology.irregular || word !== set.base) {
      notes.push(
        `Allomorph set "${set.base}" (${set.kind}): ${set.forms.map((f) => f.form).join(" / ")}. ${set.note}`,
      );
    }
  } else if (surfaceRoot && surfaceRoot !== root && !caller) {
    alternation = {
      kind: "spelling-only",
      basis: "spelling",
      note: `The root surfaces as "${surfaceRoot}" at the affix seam and is filed under "${root}"; a spelling shape, not a different root.`,
    };
  }

  const homograph =
    HOMOGRAPH_BY_SPELLING.get(word) ??
    HOMOGRAPH_BY_SPELLING.get(morphology.root) ??
    HOMOGRAPH_BY_SPELLING.get(root);
  if (homograph && !caller?.senseId) {
    ambiguities.push(
      `"${homograph.spelling}" is a homographic root (${homograph.senses.map((s) => s.senseId).join(" / ")}); grouping by spelling alone conflates its families. A caller sense tag splits them.`,
    );
  }

  const stemChain = caller || boundRoot || cranberry || allomorphSet
    ? [
        { form: word, inKnownList: known.has(word) },
        ...(word !== root
          ? [{ form: root, inKnownList: known.has(root) }]
          : []),
      ]
    : stemChainOf(morphology, known, surfaceRoot || morphology.root);
  const immediateStem =
    stemChain.length > 1 ? stemChain[1].form : word;

  return {
    word,
    root,
    rootKey: rootKey(root, caller?.senseId),
    surfaceRoot,
    kind,
    kindBasis,
    transparency,
    transparencyBasis,
    position: positionOf(word, surfaceRoot, rootStart),
    rootStart,
    rootLength: surfaceRoot.length,
    rootShare:
      word.length === 0 ? null : surfaceRoot.length / word.length,
    affixLoad,
    label,
    stemChain,
    immediateStem,
    ...(alternation ? { alternation } : {}),
    ...(boundRoot ? { boundRoot } : {}),
    ...(cranberry ? { cranberry } : {}),
    ...(homograph ? { homograph } : {}),
    ...(caller ? { caller } : {}),
    confidence,
    opaque,
    irregular: morphology.irregular,
    compound: morphology.relation === "compound",
    ambiguities,
    notes,
  };
}

/** The root a word files under, e.g. hopelessness -> "hope". */
export function rootOf(word: string, options: RootOptions = {}): string {
  return analyzeRoot(word, options).root;
}

/** One descriptive sentence about a word's root. */
export function describeRootReading(reading: RootReading): string {
  if (!reading.word) return "Nothing to describe.";
  const kindText =
    reading.kind === "free"
      ? `a free root (${reading.kindBasis})`
      : reading.kind === "bound"
        ? `a bound root that never stands alone in this sense`
        : reading.kind === "cranberry"
          ? `a word carrying a cranberry morpheme, filed under "${reading.root}"`
          : `a core whose free-or-bound status is unresolved from what was supplied`;
  const share =
    reading.rootShare === null
      ? ""
      : ` The root carries ${Math.round(reading.rootShare * 100)}% of the word's letters.`;
  const chain =
    reading.stemChain.length > 2
      ? ` Peeling: ${reading.stemChain.map((s) => s.form).join(" -> ")}.`
      : "";
  return (
    `"${reading.word}" reads as ${reading.label} — root "${reading.root}", ${kindText}, ` +
    `${reading.transparency} as a composition.${share}${chain} ` +
    `A present-day spelling reading, not an etymology or a correctness judgment.`
  );
}

// ---------------------------------------------------------------------------
// Alternation between two forms
// ---------------------------------------------------------------------------

export interface RootAlternationComparison {
  a: string;
  b: string;
  kind: RootAlternationKind;
  basis: "authored-table" | "spelling" | "unresolved";
  setId?: string;
  note: string;
  confidence: number;
}

function consonantSkeleton(form: string): string {
  return form.replace(/[aeiou]/g, "");
}

/**
 * How a root's shape changes between two forms. Listed
 * allomorph sets are the strong claim; spelling patterns
 * (happy/happi-, hope/hop-, run/runn-, sing/sang skeleton) are
 * candidates at modest confidence; anything else is unresolved
 * rather than guessed into a family.
 */
export function classifyRootAlternation(
  aInput: string,
  bInput: string,
): RootAlternationComparison {
  const a = normalizeRootTerm(aInput).replace(/[^a-z]/g, "");
  const b = normalizeRootTerm(bInput).replace(/[^a-z]/g, "");
  const done = (
    kind: RootAlternationKind,
    basis: RootAlternationComparison["basis"],
    note: string,
    confidence: number,
    setId?: string,
  ): RootAlternationComparison => ({
    a, b, kind, basis, note, confidence,
    ...(setId ? { setId } : {}),
  });
  if (!a || !b) {
    return done("unresolved", "unresolved",
      "One form is empty; there is nothing to compare.", 0);
  }
  if (a === b) {
    return done("none", "spelling",
      "The same shape in both forms; no alternation to read.", 0.95);
  }
  const setA = ALLOMORPH_BY_FORM.get(a);
  const setB = ALLOMORPH_BY_FORM.get(b);
  if (setA && setA === setB) {
    return done(setA.kind, "authored-table",
      `Both forms sit in the listed "${setA.base}" set (${setA.forms.map((f) => f.form).join(" / ")}). ${setA.note}`,
      setA.confidence, setA.id);
  }
  // Spelling-only seam shapes, in either direction.
  const seamPairs: [string, string, string][] = [
    // [longer, shorter, note] checked both ways below
    [`${a.slice(0, -1)}i`, a, "y -> i at the seam (happy -> happi-)"],
    [`${a.slice(0, -1)}`, a, "silent e dropped at the seam (hope -> hop-)"],
    [`${a}${a.slice(-1)}`, a, "final consonant doubled at the seam (run -> runn-)"],
    [`${a.slice(0, -2)}y`, a, "ie -> y at the seam (die -> dy-)"],
    [`${a}k`, a, "c -> ck at the seam (panic -> panick-)"],
  ];
  for (const [candidate, , note] of seamPairs) {
    if (candidate === b && a.length >= 2) {
      return done("spelling-only", "spelling",
        `A seam respelling: ${note}. Same root, surface shape only.`, 0.8);
    }
  }
  const reverse = classifySeamReverse(a, b);
  if (reverse) return done("spelling-only", "spelling", reverse, 0.8);
  // f -> v before a plural-shaped ending (wife/wives stem wiv-).
  if (
    (a.endsWith("fe") && b === `${a.slice(0, -2)}v`) ||
    (a.endsWith("f") && b === `${a.slice(0, -1)}v`) ||
    (b.endsWith("fe") && a === `${b.slice(0, -2)}v`) ||
    (b.endsWith("f") && a === `${b.slice(0, -1)}v`)
  ) {
    return done("consonant-alternation", "spelling",
      "Final f voices to v (wife -> wiv- in wives). A consonant alternation spelling does show.", 0.8);
  }
  // Same consonant skeleton, different vowel: ablaut candidate.
  if (
    a.length >= 3 && b.length >= 3 &&
    consonantSkeleton(a) === consonantSkeleton(b) &&
    consonantSkeleton(a).length >= 2 &&
    a.replace(/[^aeiou]/g, "") !== b.replace(/[^aeiou]/g, "")
  ) {
    return done("vowel-alternation", "spelling",
      `Same consonant skeleton (${consonantSkeleton(a)}), different root vowel: a vowel-alternation candidate in the sing/sang pattern. Letters alone cannot prove kinship, so this is a reading to check.`,
      0.55);
  }
  return done("unresolved", "unresolved",
    "No listed set and no spelling pattern this module claims joins these forms; their relation is left open rather than guessed.", 0.2);
}

function classifySeamReverse(a: string, b: string): string | null {
  // b is the citation shape, a its seam shape.
  if (b.endsWith("y") && a === `${b.slice(0, -1)}i`) {
    return "A seam respelling: y -> i at the seam (happy -> happi-). Same root, surface shape only.";
  }
  if (b.endsWith("e") && a === b.slice(0, -1) && b.length >= 3) {
    return "A seam respelling: silent e dropped at the seam (hope -> hop-). Same root, surface shape only.";
  }
  if (a === `${b}${b.slice(-1)}` && b.length >= 2) {
    return "A seam respelling: final consonant doubled at the seam (run -> runn-). Same root, surface shape only.";
  }
  if (b.endsWith("ie") && a === `${b.slice(0, -2)}y`) {
    return "A seam respelling: ie -> y at the seam (die -> dy-). Same root, surface shape only.";
  }
  if (b.endsWith("c") && a === `${b}k`) {
    return "A seam respelling: c -> ck at the seam (panic -> panick-). Same root, surface shape only.";
  }
  return null;
}

// ---------------------------------------------------------------------------
// Grouping a word list by root
// ---------------------------------------------------------------------------

export interface RootGroupMember {
  word: string;
  label: string;
  kind: RootKind;
  transparency: RootTransparency;
  confidence: MorphologyConfidence;
}

export interface RootGroup {
  root: string;
  rootKey: string;
  /** Kinds seen across members; usually one, stated when mixed. */
  kinds: RootKind[];
  members: RootGroupMember[];
  size: number;
  /** Distinct affix displays across the family, alphabetical. */
  affixesUsed: string[];
  /** Set when the root spelling is a listed homograph. */
  homographWarning?: string;
  summary: string;
}

export interface RootGrouping {
  groups: RootGroup[];
  /** Words with no root mate in the list, alphabetical. */
  singletons: string[];
  totalWords: number;
  uniqueRoots: number;
}

export interface GroupWordsByRootOptions extends RootOptions {
  /** Minimum family size to report (default 2). */
  minFamilySize?: number;
  /** Report one-word families too (default false). */
  includeSingletons?: boolean;
}

/**
 * Group a caller word list by root. The list itself attests
 * roots standing alone (a hope in the list makes hopelessness
 * file under a free hope), merged with any caller knownWords.
 * Homographic roots group together by spelling unless caller
 * sense tags split them, and the group says so.
 */
export function groupWordsByRoot(
  words: readonly string[],
  options: GroupWordsByRootOptions = {},
): RootGrouping {
  const cleaned = cleanWordList(words);
  const readingOptions: RootOptions = {
    ...options,
    knownWords: [...cleaned, ...(options.knownWords ?? [])],
  };
  const byKey = new Map<string, RootReading[]>();
  for (const word of cleaned) {
    const reading = analyzeRoot(word, readingOptions);
    if (!reading.root) continue;
    const bucket = byKey.get(reading.rootKey) ?? [];
    bucket.push(reading);
    byKey.set(reading.rootKey, bucket);
  }
  const minSize = Math.max(
    1,
    Math.floor(options.minFamilySize ?? 2) || 2,
  );
  const groups: RootGroup[] = [];
  const singletons: string[] = [];
  for (const [key, readings] of byKey) {
    const members: RootGroupMember[] = readings
      .map((r) => ({
        word: r.word, label: r.label, kind: r.kind,
        transparency: r.transparency, confidence: r.confidence,
      }))
      .sort((x, y) => x.word.localeCompare(y.word));
    if (members.length < minSize && !options.includeSingletons) {
      singletons.push(...members.map((m) => m.word));
      continue;
    }
    if (members.length === 1 && !options.includeSingletons) {
      singletons.push(members[0].word);
      continue;
    }
    const root = readings[0].root;
    const kinds = [...new Set(readings.map((r) => r.kind))].sort();
    const affixes = new Set<string>();
    for (const reading of readings) {
      for (const part of reading.label.split(" + ")) {
        if (part === `-${reading.root}`) continue;
        if (part.startsWith("-") || part.endsWith("-")) affixes.add(part);
      }
    }
    const homograph = HOMOGRAPH_BY_SPELLING.get(root);
    const tagged = key.includes("#");
    groups.push({
      root,
      rootKey: key,
      kinds,
      members,
      size: members.length,
      affixesUsed: [...affixes].sort(),
      ...(homograph && !tagged
        ? {
            homographWarning:
              `"${root}" is a homographic root (${homograph.senses.map((s) => s.senseId).join(" / ")}); this group may conflate families. Caller sense tags split it.`,
          }
        : {}),
      summary:
        `${members.length} word${members.length === 1 ? "" : "s"} file under "${root}" ` +
        `(${kinds.join("/")})${affixes.size ? ` using ${[...affixes].sort().join(", ")}` : ""}.`,
    });
  }
  groups.sort(
    (a, b) => b.size - a.size || a.rootKey.localeCompare(b.rootKey),
  );
  const limit = clampLimit(options.limit, 200);
  return {
    groups: groups.slice(0, limit),
    singletons: singletons.sort(),
    totalWords: cleaned.length,
    uniqueRoots: byKey.size,
  };
}

export interface RootMate {
  word: string;
  label: string;
  kind: RootKind;
  transparency: RootTransparency;
  confidence: MorphologyConfidence;
}

/**
 * Words in the caller's list that share the query word's root,
 * query excluded. The list attests roots as in grouping.
 */
export function findRootMates(
  word: string,
  words: readonly string[],
  options: RootOptions = {},
): RootMate[] {
  const cleaned = cleanWordList(words);
  const readingOptions: RootOptions = {
    ...options,
    knownWords: [...cleaned, ...(options.knownWords ?? [])],
  };
  const query = analyzeRoot(word, readingOptions);
  if (!query.root) return [];
  const mates: RootMate[] = [];
  for (const candidate of cleaned) {
    if (candidate === query.word) continue;
    const reading = analyzeRoot(candidate, readingOptions);
    if (reading.rootKey !== query.rootKey) continue;
    mates.push({
      word: reading.word, label: reading.label, kind: reading.kind,
      transparency: reading.transparency, confidence: reading.confidence,
    });
  }
  return mates
    .sort((a, b) => a.word.localeCompare(b.word))
    .slice(0, clampLimit(options.limit, 100));
}

// ---------------------------------------------------------------------------
// Comparing two words' roots
// ---------------------------------------------------------------------------

export interface RootComparison {
  a: RootReading;
  b: RootReading;
  /**
   * True/false when the readings settle it; null when the root
   * spelling is a listed homograph and no sense tags decide —
   * same letters, possibly different roots.
   */
  sameRoot: boolean | null;
  alternation: RootAlternationComparison;
  summary: string;
}

/** Compare two words at the root: same core, shape change, kind. */
export function compareRoots(
  aInput: string,
  bInput: string,
  options: RootOptions = {},
): RootComparison {
  const a = analyzeRoot(aInput, options);
  const b = analyzeRoot(bInput, options);
  const alternation = classifyRootAlternation(
    a.surfaceRoot || a.word,
    b.surfaceRoot || b.word,
  );
  let sameRoot: boolean | null;
  if (!a.root || !b.root) {
    sameRoot = false;
  } else if (a.rootKey !== b.rootKey) {
    // A listed allomorph set can still join different spellings
    // (sing/song file under different roots by segmentation).
    const setA = ALLOMORPH_BY_FORM.get(a.word);
    sameRoot = Boolean(setA && setA === ALLOMORPH_BY_FORM.get(b.word));
  } else if (
    HOMOGRAPH_BY_SPELLING.has(a.root) &&
    !a.caller?.senseId && !b.caller?.senseId
  ) {
    sameRoot = null;
  } else {
    sameRoot = true;
  }
  const summary =
    sameRoot === true
      ? `"${a.word}" and "${b.word}" share the root "${a.root}" (${a.label} / ${b.label}); shape change: ${alternation.kind}.`
      : sameRoot === null
        ? `"${a.word}" and "${b.word}" share the root spelling "${a.root}", but that spelling is a listed homograph (${a.homograph?.senses.map((s) => s.senseId).join(" / ")}), so same-root is unresolved without sense tags.`
        : `"${a.word}" (root "${a.root}") and "${b.word}" (root "${b.root}") do not share a root in this reading; shape relation: ${alternation.kind}.`;
  return { a, b, sameRoot, alternation, summary };
}

// ---------------------------------------------------------------------------
// Passage profile: root texture and root echo
// ---------------------------------------------------------------------------

/** Below this many words a profile is labelled a small sample. */
export const DEFAULT_SMALL_SAMPLE_WORDS = 50;
/** Default evidence cap; counts always cover the whole text. */
export const DEFAULT_MAX_EVIDENCE = 200;
/** Default word cap for one analysis; truncation is reported. */
export const DEFAULT_MAX_WORDS = 60000;
/** Default root-echo window, in tokens. */
export const DEFAULT_ECHO_WINDOW = 12;

export interface RootToken {
  text: string;
  normalized: string;
  start: number;
  end: number;
  lineIndex: number;
}

/** Word tokens with offsets; possessives stay whole (writer's). */
export function tokenizeRootText(text: string): RootToken[] {
  const tokens: RootToken[] = [];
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

export interface RootProfileOptions extends RootOptions {
  /** Evidence list cap (max 1000). Default 200; counts never capped. */
  maxEvidence?: number;
  /** Word cap for one analysis. Default 60000. */
  maxWords?: number;
  smallSampleWords?: number;
  /**
   * Root-echo window in tokens: a token echoes when the same
   * root occurred within this many preceding tokens. Default 12.
   */
  echoWindow?: number;
}

export interface RootCount {
  value: string;
  count: number;
  per100Words: number | null;
  /** Share of all tokens, 0..1. */
  share: number | null;
}

export interface TopRoot {
  root: string;
  rootKey: string;
  count: number;
  per100Words: number | null;
  share: number | null;
  /** Distinct surface forms seen under this root, alphabetical. */
  forms: string[];
  kinds: RootKind[];
}

export interface RootEchoExample {
  root: string;
  /** The earlier form and the echoing form. */
  earlierForm: string;
  echoForm: string;
  /** Token distance between the two occurrences. */
  distance: number;
  start: number;
  end: number;
  lineIndex: number;
}

export interface RootEvidence {
  word: string;
  text: string;
  start: number;
  end: number;
  lineIndex: number;
  root: string;
  label: string;
  kind: RootKind;
  transparency: RootTransparency;
  rootShare: number | null;
  echo: boolean;
}

export interface RootProfile {
  wordCount: number;
  uniqueWords: number;
  uniqueRoots: number;
  sampleStatus: "empty" | "small-sample" | "sample";
  truncatedByWordCap: boolean;
  /** Unique roots per token; root-level lexical diversity. */
  rootTokenRatio: number | null;
  /** Unique surface words per token, for contrast. */
  surfaceTypeTokenRatio: number | null;
  /** Tokens carrying at least one claimed affix. */
  affixedTokenCount: number;
  affixedShare: number | null;
  opaqueTokenCount: number;
  irregularTokenCount: number;
  boundTokenCount: number;
  cranberryTokenCount: number;
  unresolvedKindTokenCount: number;
  /** Tokens whose root spelling is a listed homograph. */
  homographTokenCount: number;
  /** Roots occurring exactly once in the passage. */
  hapaxRootCount: number;
  byKind: RootCount[];
  byTransparency: RootCount[];
  byPosition: RootCount[];
  topRoots: TopRoot[];
  /** Most frequent root; null on a tie or none. */
  mostFrequentRoot: string | null;
  meanRootShare: number | null;
  meanAffixLoad: number | null;
  maxAffixLoad: number;
  echoWindow: number;
  /** Tokens echoing a root seen within the window, different form. */
  echoTokenCount: number;
  echoShare: number | null;
  /** Tokens repeating the exact form within the window. */
  repetitionTokenCount: number;
  echoExamples: RootEchoExample[];
  evidence: RootEvidence[];
  evidenceTruncated: boolean;
  summary: string[];
  caveats: string[];
}

function countsFrom(
  tally: Map<string, number>,
  wordCount: number,
): RootCount[] {
  return [...tally.entries()]
    .map(([value, count]) => ({
      value,
      count,
      per100Words:
        wordCount === 0 ? null : Math.round((count / wordCount) * 1000) / 10,
      share: wordCount === 0 ? null : count / wordCount,
    }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

const round2 = (n: number): number => Math.round(n * 100) / 100;
const round3 = (n: number): number => Math.round(n * 1000) / 1000;

/**
 * Profile a passage's root texture: how many roots carry it,
 * what kinds and transparencies recur, how much of each word
 * the root itself carries, and where a root echoes in a new
 * form nearby. Counted signals with evidence spans; no
 * verdict, no replacements. The passage's own vocabulary
 * attests roots standing alone (hope in the text makes
 * hopeless file under a free hope), merged with caller
 * knownWords.
 */
export function analyzeRootProfile(
  text: string,
  options: RootProfileOptions = {},
): RootProfile {
  const maxWords =
    options.maxWords !== undefined && Number.isFinite(options.maxWords)
      ? Math.max(0, Math.floor(options.maxWords))
      : DEFAULT_MAX_WORDS;
  const allTokens = tokenizeRootText(text);
  const truncatedByWordCap = allTokens.length > maxWords;
  const tokens = truncatedByWordCap ? allTokens.slice(0, maxWords) : allTokens;
  const wordCount = tokens.length;
  const echoWindow =
    options.echoWindow !== undefined && Number.isFinite(options.echoWindow)
      ? Math.max(0, Math.floor(options.echoWindow))
      : DEFAULT_ECHO_WINDOW;
  const vocabulary = cleanWordList([
    ...tokens.map((t) => t.normalized),
    ...(options.knownWords ?? []),
  ]);
  const readingOptions: RootOptions = {
    ...options,
    knownWords: vocabulary,
  };
  const cache = new Map<string, RootReading>();
  const readingFor = (word: string): RootReading => {
    const cached = cache.get(word);
    if (cached) return cached;
    const reading = analyzeRoot(word, readingOptions);
    cache.set(word, reading);
    return reading;
  };

  const byKind = new Map<string, number>();
  const byTransparency = new Map<string, number>();
  const byPosition = new Map<string, number>();
  const rootTally = new Map<
    string,
    { root: string; count: number; forms: Set<string>; kinds: Set<RootKind> }
  >();
  const bump = (map: Map<string, number>, key: string) =>
    map.set(key, (map.get(key) ?? 0) + 1);

  let affixed = 0;
  let opaque = 0;
  let irregular = 0;
  let bound = 0;
  let cranberry = 0;
  let unresolvedKind = 0;
  let homographTokens = 0;
  let rootShareSum = 0;
  let rootShareCount = 0;
  let affixLoadSum = 0;
  let maxAffixLoad = 0;
  let echoTokens = 0;
  let repetitionTokens = 0;
  const echoExamples: RootEchoExample[] = [];
  const maxEvidence = clampLimit(options.maxEvidence, DEFAULT_MAX_EVIDENCE);
  const evidence: RootEvidence[] = [];
  let evidenceTotal = 0;

  // Last occurrence per rootKey, for echo detection.
  const lastSeen = new Map<string, { index: number; form: string }>();

  tokens.forEach((token, index) => {
    const reading = readingFor(token.normalized);
    bump(byKind, reading.kind);
    bump(byTransparency, reading.transparency);
    bump(byPosition, reading.position);
    if (reading.affixLoad.total > 0) affixed += 1;
    if (reading.opaque) opaque += 1;
    if (reading.irregular) irregular += 1;
    if (reading.kind === "bound") bound += 1;
    if (reading.kind === "cranberry") cranberry += 1;
    if (reading.kind === "unresolved") unresolvedKind += 1;
    if (reading.homograph && !reading.caller?.senseId) {
      homographTokens += 1;
    }
    if (reading.rootShare !== null) {
      rootShareSum += reading.rootShare;
      rootShareCount += 1;
    }
    affixLoadSum += reading.affixLoad.total;
    maxAffixLoad = Math.max(maxAffixLoad, reading.affixLoad.total);

    const tally = rootTally.get(reading.rootKey) ?? {
      root: reading.root, count: 0,
      forms: new Set<string>(), kinds: new Set<RootKind>(),
    };
    tally.count += 1;
    tally.forms.add(token.normalized);
    tally.kinds.add(reading.kind);
    rootTally.set(reading.rootKey, tally);

    let echo = false;
    const previous = lastSeen.get(reading.rootKey);
    if (
      previous &&
      echoWindow > 0 &&
      index - previous.index <= echoWindow &&
      reading.root
    ) {
      if (previous.form === token.normalized) {
        repetitionTokens += 1;
      } else {
        echo = true;
        echoTokens += 1;
        if (echoExamples.length < 50) {
          echoExamples.push({
            root: reading.root,
            earlierForm: previous.form,
            echoForm: token.normalized,
            distance: index - previous.index,
            start: token.start,
            end: token.end,
            lineIndex: token.lineIndex,
          });
        }
      }
    }
    lastSeen.set(reading.rootKey, { index, form: token.normalized });

    const noteworthy =
      echo ||
      reading.kind === "bound" ||
      reading.kind === "cranberry" ||
      reading.irregular ||
      (reading.affixLoad.total > 0 && reading.root !== token.normalized);
    if (noteworthy) {
      evidenceTotal += 1;
      if (evidence.length < maxEvidence) {
        evidence.push({
          word: token.normalized,
          text: token.text,
          start: token.start,
          end: token.end,
          lineIndex: token.lineIndex,
          root: reading.root,
          label: reading.label,
          kind: reading.kind,
          transparency: reading.transparency,
          rootShare: reading.rootShare,
          echo,
        });
      }
    }
  });

  const uniqueWords = new Set(tokens.map((t) => t.normalized)).size;
  const uniqueRoots = rootTally.size;
  const hapaxRootCount = [...rootTally.values()].filter(
    (t) => t.count === 1,
  ).length;
  const topRoots: TopRoot[] = [...rootTally.entries()]
    .map(([key, tally]) => ({
      root: tally.root,
      rootKey: key,
      count: tally.count,
      per100Words:
        wordCount === 0
          ? null
          : Math.round((tally.count / wordCount) * 1000) / 10,
      share: wordCount === 0 ? null : tally.count / wordCount,
      forms: [...tally.forms].sort(),
      kinds: [...tally.kinds].sort(),
    }))
    .sort((a, b) => b.count - a.count || a.rootKey.localeCompare(b.rootKey))
    .slice(0, clampLimit(options.limit, 25));
  const mostFrequentRoot =
    topRoots.length > 0 &&
    (topRoots.length === 1 || topRoots[0].count > topRoots[1].count)
      ? topRoots[0].root
      : null;
  const smallSampleWords = options.smallSampleWords ?? DEFAULT_SMALL_SAMPLE_WORDS;
  const sampleStatus: RootProfile["sampleStatus"] =
    wordCount === 0
      ? "empty"
      : wordCount < smallSampleWords
        ? "small-sample"
        : "sample";

  const summary: string[] = [];
  if (wordCount === 0) {
    summary.push("No words to profile.");
  } else {
    summary.push(
      `${wordCount} words file under ${uniqueRoots} roots ` +
        `(${uniqueWords} distinct surface forms); ${affixed} carry a claimed affix, ` +
        `${bound} sit on a bound root, ${cranberry} carry a cranberry morpheme, ` +
        `${unresolvedKind} have an unresolved root kind.`,
    );
    if (mostFrequentRoot) {
      const top = topRoots[0];
      summary.push(
        `The most frequent root is "${mostFrequentRoot}" (${top.count} tokens, forms: ${top.forms.join(", ")}).`,
      );
    }
    if (echoTokens > 0) {
      summary.push(
        `${echoTokens} tokens echo a root seen within ${echoWindow} words in a different form ` +
          `(root echo / polyptoton texture); ${repetitionTokens} repeat the exact form in that window.`,
      );
    } else if (wordCount > 0) {
      summary.push(
        `No root echoes in a different form within ${echoWindow} words; roots return, if at all, in the same shape or further apart.`,
      );
    }
  }

  const caveats: string[] = [
    "Root identity is orthographic: homographic roots conflate unless caller sense tags split them, and irregular families (sing/song) file under the shapes segmentation sees.",
    "Free vs bound is attested, not assumed: a core the passage and caller list never show standing alone stays unresolved, so the unresolved share bounds what the kind counts can claim.",
    "Root echo is counted texture, not a verdict: the same device reads as insistence in one passage and as monotony in another, and only the writer's intent decides.",
  ];
  if (sampleStatus === "small-sample") {
    caveats.push(
      `Small sample (${wordCount} words): shares swing on a few words and are texture hints, not measurements.`,
    );
  }
  if (truncatedByWordCap) {
    caveats.push(
      `Truncated at ${maxWords} words; counts cover the analyzed portion only.`,
    );
  }
  if (homographTokens > 0) {
    caveats.push(
      `${homographTokens} tokens sit on a listed homographic root spelling; their families may be conflated in the counts.`,
    );
  }

  return {
    wordCount,
    uniqueWords,
    uniqueRoots,
    sampleStatus,
    truncatedByWordCap,
    rootTokenRatio: wordCount === 0 ? null : round3(uniqueRoots / wordCount),
    surfaceTypeTokenRatio:
      wordCount === 0 ? null : round3(uniqueWords / wordCount),
    affixedTokenCount: affixed,
    affixedShare: wordCount === 0 ? null : affixed / wordCount,
    opaqueTokenCount: opaque,
    irregularTokenCount: irregular,
    boundTokenCount: bound,
    cranberryTokenCount: cranberry,
    unresolvedKindTokenCount: unresolvedKind,
    homographTokenCount: homographTokens,
    hapaxRootCount,
    byKind: countsFrom(byKind, wordCount),
    byTransparency: countsFrom(byTransparency, wordCount),
    byPosition: countsFrom(byPosition, wordCount),
    topRoots,
    mostFrequentRoot,
    meanRootShare:
      rootShareCount === 0 ? null : round3(rootShareSum / rootShareCount),
    meanAffixLoad: wordCount === 0 ? null : round2(affixLoadSum / wordCount),
    maxAffixLoad,
    echoWindow,
    echoTokenCount: echoTokens,
    echoShare: wordCount === 0 ? null : echoTokens / wordCount,
    repetitionTokenCount: repetitionTokens,
    echoExamples,
    evidence,
    evidenceTruncated: evidenceTotal > evidence.length,
    summary,
    caveats,
  };
}

// ---------------------------------------------------------------------------
// Comparing profiles and segments
// ---------------------------------------------------------------------------

export interface RootProfileDelta {
  value: string;
  aPercent: number;
  bPercent: number;
  /** b minus a, percentage points, one decimal. */
  deltaPoints: number;
}

export interface RootProfileComparison {
  kindDeltas: RootProfileDelta[];
  transparencyDeltas: RootProfileDelta[];
  rootTokenRatioDelta: number | null;
  echoShareDeltaPoints: number | null;
  meanRootShareDelta: number | null;
  /** Roots in b's top list and not a's, alphabetical. */
  rootsOnlyInB: string[];
  rootsOnlyInA: string[];
  summary: string;
}

function deltas(
  a: readonly RootCount[],
  b: readonly RootCount[],
): RootProfileDelta[] {
  const values = new Set([...a.map((c) => c.value), ...b.map((c) => c.value)]);
  const percent = (counts: readonly RootCount[], value: string) => {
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

function shareDeltaPoints(
  a: number | null,
  b: number | null,
): number | null {
  if (a === null || b === null) return null;
  return Math.round((b - a) * 1000) / 10;
}

/**
 * Descriptive comparison of two root profiles (verse against
 * chorus, narrator against character). Deltas are texture
 * differences, never a verdict on either passage.
 */
export function compareRootProfiles(
  a: RootProfile,
  b: RootProfile,
): RootProfileComparison {
  const kindDeltas = deltas(a.byKind, b.byKind);
  const transparencyDeltas = deltas(a.byTransparency, b.byTransparency);
  const aRoots = new Set(a.topRoots.map((r) => r.rootKey));
  const bRoots = new Set(b.topRoots.map((r) => r.rootKey));
  const rootsOnlyInB = b.topRoots
    .filter((r) => !aRoots.has(r.rootKey))
    .map((r) => r.root)
    .sort();
  const rootsOnlyInA = a.topRoots
    .filter((r) => !bRoots.has(r.rootKey))
    .map((r) => r.root)
    .sort();
  const biggest = kindDeltas.find((d) => d.deltaPoints !== 0);
  const summary = biggest
    ? `The largest root-kind shift is ${biggest.value} (${biggest.deltaPoints > 0 ? "+" : ""}${biggest.deltaPoints} points of all words). A texture difference, not a verdict on either passage.`
    : "No root-kind shift between the two profiles; their root texture reads the same at this grain.";
  return {
    kindDeltas,
    transparencyDeltas,
    rootTokenRatioDelta:
      a.rootTokenRatio === null || b.rootTokenRatio === null
        ? null
        : round3(b.rootTokenRatio - a.rootTokenRatio),
    echoShareDeltaPoints: shareDeltaPoints(a.echoShare, b.echoShare),
    meanRootShareDelta:
      a.meanRootShare === null || b.meanRootShare === null
        ? null
        : round3(b.meanRootShare - a.meanRootShare),
    rootsOnlyInB,
    rootsOnlyInA,
    summary,
  };
}

/** Compare two passages directly. */
export function compareRootTexts(
  a: string,
  b: string,
  options: RootProfileOptions = {},
): RootProfileComparison {
  return compareRootProfiles(
    analyzeRootProfile(a, options),
    analyzeRootProfile(b, options),
  );
}

export interface RootSegmentInput {
  label: string;
  text: string;
}

export interface RootSegmentProfile {
  label: string;
  profile: RootProfile;
  /** Top roots found in this segment and no other, alphabetical. */
  distinctiveRoots: string[];
}

export interface RootSegmentShift {
  fromLabel: string;
  toLabel: string;
  /** Kind with the largest share move, or null when flat. */
  biggestKindShift: RootProfileDelta | null;
  echoShareDeltaPoints: number | null;
  rootTokenRatioDelta: number | null;
}

export interface RootSegmentsResult {
  segments: RootSegmentProfile[];
  /** Roots in at least two segments' top lists, with labels. */
  sharedRoots: { root: string; labels: string[] }[];
  shifts: RootSegmentShift[];
  caveats: string[];
}

/** Validate untrusted segment input; caps at 50 segments. */
export function sanitizeRootSegments(raw: unknown): RootSegmentInput[] {
  if (!Array.isArray(raw)) return [];
  const segments: RootSegmentInput[] = [];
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
 * scene/letter) and describe how root texture shifts between
 * neighbours: which roots carry across, which are distinctive,
 * whether echo tightens or loosens. Mixing textures across
 * segments is code-switching craft, described rather than
 * faulted.
 */
export function analyzeRootSegments(
  rawSegments: readonly RootSegmentInput[],
  options: RootProfileOptions = {},
): RootSegmentsResult {
  const inputs = sanitizeRootSegments(rawSegments);
  const profiles = inputs.map((segment) => ({
    label: segment.label,
    profile: analyzeRootProfile(segment.text, options),
  }));
  const labelsByRoot = new Map<string, { root: string; labels: string[] }>();
  for (const { label, profile } of profiles) {
    for (const top of profile.topRoots) {
      const entry = labelsByRoot.get(top.rootKey) ?? {
        root: top.root, labels: [],
      };
      entry.labels.push(label);
      labelsByRoot.set(top.rootKey, entry);
    }
  }
  const segments: RootSegmentProfile[] = profiles.map(({ label, profile }) => ({
    label,
    profile,
    distinctiveRoots: profile.topRoots
      .filter((top) => (labelsByRoot.get(top.rootKey)?.labels.length ?? 0) === 1)
      .map((top) => top.root)
      .sort(),
  }));
  const sharedRoots = [...labelsByRoot.values()]
    .filter((entry) => entry.labels.length >= 2)
    .sort(
      (a, b) =>
        b.labels.length - a.labels.length || a.root.localeCompare(b.root),
    );
  const shifts: RootSegmentShift[] = [];
  for (let i = 1; i < profiles.length; i += 1) {
    const comparison = compareRootProfiles(
      profiles[i - 1].profile,
      profiles[i].profile,
    );
    shifts.push({
      fromLabel: profiles[i - 1].label,
      toLabel: profiles[i].label,
      biggestKindShift:
        comparison.kindDeltas.find((d) => d.deltaPoints !== 0) ?? null,
      echoShareDeltaPoints: comparison.echoShareDeltaPoints,
      rootTokenRatioDelta: comparison.rootTokenRatioDelta,
    });
  }
  return {
    segments,
    sharedRoots,
    shifts,
    caveats: [
      "Segment textures are described side by side; a shift between verse and chorus or narrator and character is code-switching craft, not an inconsistency to fix.",
      "Small segments swing on a few words; shares from short segments are texture hints, not measurements.",
      "Distinctive and shared roots are read from each segment's top-root list, so a root just below the cap in one segment can look distinctive to another.",
    ],
  };
}
