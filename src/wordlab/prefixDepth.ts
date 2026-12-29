// VersoPad prefix depth (wave 26, lane 7) — prefix structure depth
// for the Word Lab. Original logic and hand-authored tables; no
// external assets, datasets, or copied dictionary text.
//
// Division of labor: ./wordFamilies.ts already segments a word into
// prefixes + stem + suffixes (un- + break + -able) with confidence,
// opaque-word guards, and irregular forms; ./suffixDepth.ts reads
// the ending stack and ./rootDepth.ts the core. This module does
// not re-segment from scratch where wordFamilies already reads a
// word; it consumes that reading and adds the depth a writer
// actually works with at the front of a word:
//
//   - a prefix inventory: what each opening commonly does (negate,
//     reverse, repeat, exceed, fall short, oppose, join, shrink,
//     enlarge), what kind of stem it attaches to, how productive
//     it still is, which historical layer it tends to come from,
//     how it typically treats stress and hyphens, and where it
//     sits in a stack;
//   - stacking and scope: outer-to-inner layer order, and what
//     each prefix scopes over — the whole stem that follows it,
//     including any inner prefix and suffix (un- in unbreakable
//     scopes over breakable, not over break alone), with the
//     bracketing readings spelling leaves open;
//   - negation wording: un- (the opposite pole, or a reversal),
//     non- (neutral classification), in-/im-/il-/ir- (the older
//     Latinate set, assimilated in spelling), a-/an- (absence),
//     dis- (opposite, or apart) — described, never ranked, and
//     never swapped for one another by this module;
//   - homographic prefixes: one spelling, several jobs (un- not
//     vs un- reverse, in- not vs in- into, over- too much vs
//     over- above, re- again vs re- back), plus whole-word
//     homographs a hyphen separates (resign / re-sign,
//     recreation / re-creation, unionized read two ways). Every
//     candidate sense stays open unless caller knowledge leans;
//   - transparency: whether prefix + stem still adds up for a
//     present-day reader (unhappy, mislead) or has drifted
//     (mistake, outstanding, understand), as a reading aid;
//   - productivity in a list or passage: not just how often a
//     prefix appears, but across how many different stems — a
//     prefix spread over many stems is a living pattern in that
//     text, one repeated on a single stem is an echo.
//
// Prefixes wordFamilies deliberately leaves whole (self-, cross-,
// pseudo-, neo-, meta-, mal-, be-, en-, a- and kin) are read here
// as candidates only when a hyphen shows the seam (self-aware,
// re-sign) or the caller's word list attests the stem that
// follows (crossroad beside road). That keeps become, metal, and
// panic whole instead of carving them into false families.
//
// Descriptive, never prescriptive: a prefix is material to write
// with, not a rank. Non- is not colder or better than un-, a
// hyphenated self-aware is not more correct than a solid
// selfless, a closed prefix (be- in befriend) is not a failed
// coinage, and a stacked unmistakable is a reading to inspect,
// not an error. This module produces no quality verdict and no
// suggested replacements; suggested forms are candidates whose
// existence it does not claim unless the caller's own word list
// attests them.
//
// Honesty rules, mirroring wordFamilies.ts / suffixDepth.ts /
// rootDepth.ts:
// - Every segmentation is a candidate reading of present-day
//   spelling, inherited from wordFamilies with its confidence and
//   opaque-word guards, or added here at candidate confidence
//   under the hyphen/attestation rules above. It is never an
//   etymology: un- in uncle is not claimed, and understand stays
//   whole.
// - Productivity, stratum, and stress in the inventory are
//   typical tendencies of a prefix, not facts about a given word.
//   Stress especially cannot be read off spelling.
// - Homographic senses are counted unresolved in profiles (a
//   layer counts under its primary function, and the profile
//   separately counts how many tokens carry an open sense),
//   rather than guessed into one sense, unless caller-supplied
//   knowledge leans that way.
// - Profiles state their prefixed and opaque shares, so a handful
//   of openings is never dressed up as the whole text. Most words
//   in most passages carry no prefix this module claims.
// - The caller's own prefix lexicon wins over the built-in
//   inventory prefix for prefix: the writer's tagging of their
//   own openings (a coined void-, a house neo-) is the authority.
//
// Scope: English surface forms. Pure functions only: no storage,
// no DOM, no clock, no randomness.
// PRIVACY: same limit as codex.ts — callers must not compute or
// store prefix profiles for locked private documents.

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
export const PREFIX_TABLES_VERSION = "prefix-depth-1";
export const PREFIX_TABLES_REVIEW_DUE = "2027-06-29";

/** The job a prefix commonly does at the front of a word. */
export type PrefixFunction =
  | "negation"
  | "reversal-removal"
  | "repetition-return"
  | "time-order"
  | "degree-excess"
  | "degree-insufficiency"
  | "position-direction"
  | "opposition"
  | "support-joint"
  | "error-quality"
  | "scale-size"
  | "quantity"
  | "self-relation"
  | "former-status"
  | "verb-forming"
  | "seeming"
  | "beyond-about"
  | "kinship-rank";

export const PREFIX_FUNCTIONS: readonly PrefixFunction[] = [
  "negation", "reversal-removal", "repetition-return", "time-order",
  "degree-excess", "degree-insufficiency", "position-direction",
  "opposition", "support-joint", "error-quality", "scale-size",
  "quantity", "self-relation", "former-status", "verb-forming",
  "seeming", "beyond-about", "kinship-rank",
];

export interface PrefixFunctionInfo {
  fn: PrefixFunction;
  label: string;
  description: string;
}

export const PREFIX_FUNCTION_INFO: readonly PrefixFunctionInfo[] = [
  { fn: "negation", label: "Negation", description: "Says not, or without: un- (unhappy), non- (nonfiction), in-/im-/il-/ir- (invisible, impossible), a-/an- (amoral, anaerobic). The flavors differ — opposite pole, neutral class, absence — and none is a correction of another." },
  { fn: "reversal-removal", label: "Reversal / removal", description: "Undoes or takes away: un- reversing an action (untie, unlock), de- removing or reversing (defrost, decode), dis- apart or away (disperse). The action is run backward, not merely denied." },
  { fn: "repetition-return", label: "Repetition / return", description: "Again, or back: re- in redo and rewrite (again) and in return and revert (back). One spelling, two directions; the stem usually tells which." },
  { fn: "time-order", label: "Time / order", description: "Before, after, first, new again: pre- (preview), post- (postwar), fore- (foresee), retro- (retrofit), neo- (neonatal), proto- (prototype), ante- (anteroom)." },
  { fn: "degree-excess", label: "Degree: excess", description: "Too much, beyond the mark: over- (overcook), hyper- (hyperactive), ultra- (ultramodern), super- in its exceeding sense (superhuman). Excess here is a quantity, not a fault." },
  { fn: "degree-insufficiency", label: "Degree: insufficiency", description: "Not enough, below the mark: under- (undercook), hypo- (hypothermia), sub- in its lesser sense (substandard). The mirror of excess, equally descriptive." },
  { fn: "position-direction", label: "Position / direction", description: "Where, or which way: inter- between, intra- within, trans- across, cross- across, out- outward or beyond, sub- under, super- above, mid- middle, peri- around, tele- far." },
  { fn: "opposition", label: "Opposition", description: "Against: anti- (antiwar), counter- (counterattack), contra- (contradict). Opposition can name a stance, a defense, or a matching opposite (counterpart)." },
  { fn: "support-joint", label: "Support / joint", description: "For, or together: pro- in favor of (pro-choice), co- jointly (co-author, cooperate). The prefix takes a side or shares the work." },
  { fn: "error-quality", label: "Error / quality", description: "Wrongly, badly, or well: mis- (misread), mal- (malfunction), dys- (dysfunctional), bene- (benefit), eu- (euphoria), ortho- (orthodox). The prefix grades the doing, not the doer." },
  { fn: "scale-size", label: "Scale / size", description: "Small or large: micro- (microscope), mini- (miniskirt), macro- (macroeconomics), mega- (megacity). Scale prefixes set the zoom before the stem names the thing." },
  { fn: "quantity", label: "Quantity", description: "How many: uni-/mono- one, bi- two, tri- three, multi-/poly- many, omni-/pan- all, semi- half, ambi- both, homo- same, hetero- different, iso- equal." },
  { fn: "self-relation", label: "Self-relation", description: "Turned back on the subject: self- (self-aware, selfless) and auto- (autobiography, autopilot). The doer and the done-to share a name." },
  { fn: "former-status", label: "Former status", description: "No longer: ex- in ex-president, ex-partner. The hyphen often stays to mark the boundary between then and now; keeping or dropping it is a style choice." },
  { fn: "verb-forming", label: "Verb-forming", description: "Makes a verb of a noun or adjective: be- (befriend, belittle), en-/em- (enable, encircle, empower). An older, mostly closed pattern that survives in settled words." },
  { fn: "seeming", label: "Seeming", description: "Apparent rather than settled: pseudo- (pseudoscience), quasi- (quasi-official). The prefix holds the claim at arm's length without settling it." },
  { fn: "beyond-about", label: "Beyond / about itself", description: "One level up, or about the thing itself: meta- in metafiction and metadata, extra- beyond (extraordinary). The word comments on its own kind." },
  { fn: "kinship-rank", label: "Kinship / rank", description: "Family and standing: step- (stepmother), grand- and great- (grandmother, great-grandfather), arch- chief (archbishop, archenemy), vice- in place of (vice-president). Prefix-like pieces clipped from whole words." },
];

/**
 * How freely a prefix still builds new words today. "closed"
 * prefixes survive in existing words but rarely coin new ones
 * (be-: befriend — a new *bephone would be a deliberate archaism,
 * which is itself a craft choice).
 */
export type PrefixProductivity = "high" | "medium" | "low" | "closed";

export const PREFIX_PRODUCTIVITIES: readonly PrefixProductivity[] = [
  "high", "medium", "low", "closed",
];

/**
 * The historical layer a prefix typically arrived through. A
 * tendency of the prefix, never a claim about a given word, and
 * never a rank: native un- and Latinate in- do overlapping work.
 */
export type PrefixStratum =
  | "native" | "latin" | "greek" | "french" | "mixed" | "modern-coinage";

/**
 * What a prefix typically does to word stress: leaves the stem's
 * stress in place (unhappy), often carries a stress of its own
 * (self-aware, cross-check, the noun/verb pairs re- opens), or
 * varies. Spelling cannot prove stress; this is tendency.
 */
export type PrefixStress =
  | "neutral" | "often-stressed" | "variable" | "unknown";

export type PrefixPos = "noun" | "verb" | "adjective" | "adverb" | "various";

/**
 * One job a prefix spelling can do. Homographic prefixes carry
 * several senses (un- not / un- reverse); the first sense is the
 * primary reading profiles count under, the rest stay open.
 */
export interface PrefixSense {
  /** Short sense id a caller can tag with ("not", "reverse"). */
  senseId: string;
  fn: PrefixFunction;
  /** What this sense contributes, in plain terms. */
  gloss: string;
  /** A word that shows this sense. */
  example: string;
}

export interface PrefixCatalogEntry {
  /** Stable id, e.g. "un", "in", "self". */
  id: string;
  /** Canonical display form, e.g. "un-". */
  display: string;
  /** Other surface spellings of the same prefix (im-, il-, ir-). */
  variants: readonly string[];
  /** Primary function; profiles count a layer here. */
  fn: PrefixFunction;
  /** What the prefix commonly contributes, in plain terms. */
  gloss: string;
  /** Kinds of stem it typically attaches to. */
  attachesTo: readonly PrefixPos[];
  /** What the built word typically is ("same" when unchanged). */
  yields: PrefixPos | "same";
  productivity: PrefixProductivity;
  stratum: PrefixStratum;
  stress: PrefixStress;
  /**
   * Typical stacking layer: 1 = inner, often bound and classical
   * (in-, sub-, inter-); 2 = outer, often productive and
   * scope-taking (un-, non-, anti-, self-). A tendency with
   * famous exceptions, not a rule.
   */
  orderClass: 1 | 2;
  examples: readonly string[];
  /** Words that merely look like they start with this prefix. */
  lookalikes: readonly string[];
  /** Every job this spelling can do; length > 1 = homographic. */
  senses: readonly PrefixSense[];
  /** Spelling behavior at the seam, when it is not plain joining. */
  spellingNote?: string;
  /** Hyphen behavior, when writers commonly mark the seam. */
  hyphenNote?: string;
}

type EntrySpec = Omit<PrefixCatalogEntry, "variants" | "lookalikes" | "senses"> & {
  variants?: readonly string[];
  lookalikes?: readonly string[];
  senses?: readonly PrefixSense[];
};

function entry(spec: EntrySpec): PrefixCatalogEntry {
  return {
    variants: [],
    lookalikes: [],
    senses: [
      {
        senseId: spec.fn,
        fn: spec.fn,
        gloss: spec.gloss,
        example: spec.examples[0] ?? "",
      },
    ],
    ...spec,
  };
}

const S = (
  senseId: string,
  fn: PrefixFunction,
  gloss: string,
  example: string,
): PrefixSense => ({ senseId, fn, gloss, example });

// ---------------------------------------------------------------------------
// The inventory (hand-authored; original wording in every gloss)
// ---------------------------------------------------------------------------

export const PREFIX_CATALOG: readonly PrefixCatalogEntry[] = [
  // --- Negation, reversal, removal ---
  entry({ id: "un", display: "un-", fn: "negation",
    gloss: "not, the opposite of; or reversing an action already done",
    attachesTo: ["adjective", "verb", "noun"], yields: "same",
    productivity: "high", stratum: "native", stress: "neutral", orderClass: 2,
    examples: ["unhappy", "unbreakable", "untie", "unlock"],
    lookalikes: ["uncle", "union", "unique", "until", "understand"],
    senses: [
      S("not", "negation", "not, the opposite pole of the stem (unhappy is not merely not-happy; it leans toward sad)", "unhappy"),
      S("reverse", "reversal-removal", "reversing or undoing an action (untie, unlock, unbutton)", "untie"),
    ],
    hyphenNote: "usually solid (unhappy); a hyphen can mark a fresh coinage or separate doubled letters (un-American in some house styles)." }),
  entry({ id: "non", display: "non-", fn: "negation",
    gloss: "not, without; sorts into the not-this class without claiming the opposite",
    attachesTo: ["noun", "adjective"], yields: "same",
    productivity: "high", stratum: "latin", stress: "neutral", orderClass: 2,
    examples: ["nonfiction", "nonstop", "nonsense", "nonprofit"],
    lookalikes: ["none", "noon"],
    senses: [
      S("not-class", "negation", "not in this class (nonfiction is shelved elsewhere; it makes no claim about truth)", "nonfiction"),
      S("without", "negation", "without the named thing or quality (nonstop, nonprofit)", "nonstop"),
    ],
    hyphenNote: "solid in settled words (nonfiction), hyphenated in many fresh or formal coinages (non-member); both spellings live." }),
  entry({ id: "in", display: "in-", variants: ["im-", "il-", "ir-"], fn: "negation",
    gloss: "not, in an older Latinate set (invisible); also in or into (input)",
    attachesTo: ["adjective", "noun", "verb"], yields: "same",
    productivity: "low", stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["invisible", "impossible", "illegal", "irregular", "input"],
    lookalikes: ["insect", "income (semi-transparent)", "intact", "indeed", "industry"],
    senses: [
      S("not", "negation", "not (invisible, impossible, illegal, irregular — the spelling assimilates to the next letter)", "invisible"),
      S("into", "position-direction", "in or into (input, invade, import, immerse)", "input"),
    ],
    spellingNote: "the not- sense respells before certain letters: im- before p/b/m (impossible), il- before l (illegal), ir- before r (irregular)." }),
  entry({ id: "a", display: "a-", variants: ["an-"], fn: "negation",
    gloss: "without, lacking (amoral); an older native a- marks a state (asleep)",
    attachesTo: ["adjective", "noun"], yields: "various",
    productivity: "low", stratum: "mixed", stress: "neutral", orderClass: 1,
    examples: ["amoral", "atypical", "anaerobic", "asleep"],
    lookalikes: ["alone", "alive", "awake (state words, read whole here)", "apple"],
    senses: [
      S("without", "negation", "without, lacking (amoral, atypical; an- before a vowel sound: anaerobic)", "amoral"),
      S("in-state", "position-direction", "in a state, on (asleep, aboard) — an older pattern, mostly settled words now", "asleep"),
    ],
    spellingNote: "an- before a vowel-initial stem (anaerobic, anarchy); a- elsewhere (amoral)." }),
  entry({ id: "dis", display: "dis-", fn: "negation",
    gloss: "not, the opposite of (dishonest); apart or away (disperse)",
    attachesTo: ["adjective", "verb", "noun"], yields: "same",
    productivity: "medium", stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["dishonest", "disagree", "disconnect", "disperse"],
    lookalikes: ["discuss", "distance", "discover", "dismiss (semi-transparent)", "disease (drifted)"],
    senses: [
      S("opposite", "negation", "not, the opposite of (dishonest, disagree, dislike)", "dishonest"),
      S("apart", "reversal-removal", "apart, away, in different directions (disperse, distract, disconnect)", "disperse"),
    ] }),
  entry({ id: "de", display: "de-", fn: "reversal-removal",
    gloss: "removing, reversing, or down and away (defrost, decode, descend)",
    attachesTo: ["verb", "noun"], yields: "same",
    productivity: "high", stratum: "latin", stress: "neutral", orderClass: 2,
    examples: ["defrost", "decode", "devalue", "descend"],
    lookalikes: ["decide", "deliver", "desert", "detail"],
    senses: [
      S("remove-reverse", "reversal-removal", "removing or reversing (defrost, de-ice, decode, devalue)", "defrost"),
      S("down-away", "position-direction", "down or away (descend, depart, decline)", "descend"),
    ],
    hyphenNote: "a hyphen often marks the seam before a vowel or in fresh coinages (de-ice, de-escalate); settled words go solid (decode)." }),

  // --- Repetition, time, order ---
  entry({ id: "re", display: "re-", fn: "repetition-return",
    gloss: "again (redo), or back (return); the stem usually tells which",
    attachesTo: ["verb", "noun"], yields: "same",
    productivity: "high", stratum: "latin", stress: "variable", orderClass: 2,
    examples: ["redo", "rewrite", "return", "revert"],
    lookalikes: ["reason", "recent", "receive", "remember", "resign (the quit sense)"],
    senses: [
      S("again", "repetition-return", "again, a second time (redo, rewrite, reread)", "redo"),
      S("back", "repetition-return", "back, to an earlier place or state (return, revert, recall)", "return"),
    ],
    hyphenNote: "solid in settled words (rewrite); a hyphen separates a fresh again-reading from a settled word (re-sign against resign, re-creation against recreation)." }),
  entry({ id: "pre", display: "pre-", fn: "time-order",
    gloss: "before in time, or in advance (preview, prepay, prewar)",
    attachesTo: ["noun", "verb", "adjective"], yields: "same",
    productivity: "high", stratum: "latin", stress: "neutral", orderClass: 2,
    examples: ["preview", "prepay", "prewar", "preschool"],
    lookalikes: ["present", "pretty", "pretend", "prevent", "prepare", "prey"],
    senses: [
      S("before", "time-order", "before in time (prewar, preview, prehistory)", "preview"),
      S("in-advance", "time-order", "done in advance, ahead of need (prepay, preheat, pre-order)", "prepay"),
    ],
    hyphenNote: "solid in settled words (preview); hyphenated in many fresh coinages (pre-order) and before capitals." }),
  entry({ id: "post", display: "post-", fn: "time-order",
    gloss: "after in time (postwar, postgraduate); also behind (posterior)",
    attachesTo: ["noun", "adjective"], yields: "same",
    productivity: "high", stratum: "latin", stress: "neutral", orderClass: 2,
    examples: ["postwar", "postgraduate", "postpone", "postscript"],
    lookalikes: ["post (the mail, a pole, a job — whole words)", "poster"],
    senses: [
      S("after", "time-order", "after in time (postwar, postgame, postpone)", "postwar"),
      S("behind", "position-direction", "behind in place (posterior, postnasal)", "posterior"),
    ],
    hyphenNote: "often hyphenated in fresh coinages (post-game), solid in settled ones (postwar); both live." }),
  entry({ id: "fore", display: "fore-", fn: "time-order",
    gloss: "before (foresee, forecast); in front (forehead, foreground)",
    attachesTo: ["verb", "noun"], yields: "same",
    productivity: "low", stratum: "native", stress: "often-stressed", orderClass: 1,
    examples: ["foresee", "forecast", "forehead", "foreground"],
    lookalikes: ["forest", "foreign", "forget", "forgive"],
    senses: [
      S("before", "time-order", "before in time (foresee, forewarn, forecast)", "foresee"),
      S("front", "position-direction", "in front, at the front (forehead, foreground, foreman)", "forehead"),
    ] }),
  entry({ id: "retro", display: "retro-", fn: "time-order",
    gloss: "back or backward (retrofit, retroactive); styled after an earlier era (retro look)",
    attachesTo: ["verb", "adjective", "noun"], yields: "same",
    productivity: "medium", stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["retrofit", "retroactive", "retrospect"],
    lookalikes: [],
    senses: [
      S("backward", "time-order", "back or backward in time or direction (retrofit, retroactive)", "retrofit"),
      S("era-styled", "seeming", "styled after an earlier era (a retro jacket) — the prefix standing as its own word", "retro"),
    ] }),
  entry({ id: "neo", display: "neo-", fn: "time-order",
    gloss: "new, or a revived form of something older (neonatal, neo-noir)",
    attachesTo: ["noun", "adjective"], yields: "same",
    productivity: "medium", stratum: "greek", stress: "neutral", orderClass: 2,
    examples: ["neonatal", "neoclassical", "neo-noir"],
    lookalikes: ["neon"],
    senses: [
      S("new", "time-order", "new (neonatal, neologism)", "neonatal"),
      S("revived", "time-order", "a revived or updated form of an older thing (neo-noir, neoclassical)", "neo-noir"),
    ],
    hyphenNote: "hyphenated before many style and movement names (neo-noir), solid in technical coinages (neonatal)." }),
  entry({ id: "ante", display: "ante-", fn: "time-order",
    gloss: "before in time or place (anteroom, antedate); easily confused in spelling with anti-, against",
    attachesTo: ["noun", "verb"], yields: "same",
    productivity: "low", stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["anteroom", "antedate", "antebellum"],
    lookalikes: ["antenna"],
    senses: [
      S("before", "time-order", "before in time or place (anteroom, antedate) — one letter away from anti-, against", "anteroom"),
    ] }),
  entry({ id: "proto", display: "proto-", fn: "time-order",
    gloss: "first, earliest, or the original form of (prototype, proto-language)",
    attachesTo: ["noun", "adjective"], yields: "same",
    productivity: "low", stratum: "greek", stress: "neutral", orderClass: 1,
    examples: ["prototype", "proto-language", "protocol"],
    lookalikes: ["proton"],
    senses: [
      S("first", "time-order", "first or earliest (prototype, proto-language)", "prototype"),
    ] }),

  // --- Degree: excess and insufficiency ---
  entry({ id: "over", display: "over-", fn: "degree-excess",
    gloss: "too much (overcook); above or across (overhead, overlap)",
    attachesTo: ["verb", "adjective", "noun"], yields: "same",
    productivity: "high", stratum: "native", stress: "often-stressed", orderClass: 2,
    examples: ["overcook", "overthink", "overhead", "overlap"],
    lookalikes: ["over (the whole word)", "overcome (semi-transparent)", "overture"],
    senses: [
      S("too-much", "degree-excess", "too much, past the mark (overcook, overthink, overpriced)", "overcook"),
      S("above-across", "position-direction", "above or across (overhead, overlap, overcoat)", "overhead"),
    ] }),
  entry({ id: "under", display: "under-", fn: "degree-insufficiency",
    gloss: "not enough (undercook); below or beneath (underground)",
    attachesTo: ["verb", "adjective", "noun"], yields: "same",
    productivity: "high", stratum: "native", stress: "often-stressed", orderClass: 2,
    examples: ["undercook", "underpaid", "underground", "underline"],
    lookalikes: ["under (the whole word)", "understand", "undertake (semi-transparent)"],
    senses: [
      S("not-enough", "degree-insufficiency", "not enough, below the mark (undercook, underpaid, underrated)", "undercook"),
      S("below", "position-direction", "below or beneath (underground, underline, underwear)", "underground"),
    ] }),
  entry({ id: "hyper", display: "hyper-", fn: "degree-excess",
    gloss: "excessively, beyond the usual range (hyperactive, hyperlink)",
    attachesTo: ["adjective", "noun"], yields: "same",
    productivity: "medium", stratum: "greek", stress: "neutral", orderClass: 1,
    examples: ["hyperactive", "hyperlink", "hypersensitive"],
    lookalikes: [],
    senses: [
      S("excessive", "degree-excess", "excessively, beyond the usual range (hyperactive, hypersensitive)", "hyperactive"),
      S("beyond-link", "beyond-about", "beyond the single document (hyperlink, hypertext)", "hyperlink"),
    ],
    spellingNote: "one letter from hypo-, its opposite in degree (hyper- too much, hypo- too little); spelling carries the whole difference." }),
  entry({ id: "hypo", display: "hypo-", fn: "degree-insufficiency",
    gloss: "under, below the usual range (hypothermia, hypoallergenic)",
    attachesTo: ["adjective", "noun"], yields: "same",
    productivity: "low", stratum: "greek", stress: "neutral", orderClass: 1,
    examples: ["hypothermia", "hypoallergenic", "hypothesis"],
    lookalikes: ["hypocrite (drifted)"],
    senses: [
      S("below-range", "degree-insufficiency", "below the usual range (hypothermia, hypoallergenic)", "hypothermia"),
      S("under-placed", "position-direction", "placed under, as a base to build on (hypothesis, a placing-under to test)", "hypothesis"),
    ],
    spellingNote: "one letter from hyper-, its opposite in degree (hypo- too little, hyper- too much); spelling carries the whole difference." }),
  entry({ id: "ultra", display: "ultra-", fn: "degree-excess",
    gloss: "extremely, beyond the usual limit (ultramodern, ultraviolet)",
    attachesTo: ["adjective", "noun"], yields: "same",
    productivity: "medium", stratum: "latin", stress: "neutral", orderClass: 2,
    examples: ["ultramodern", "ultraviolet", "ultrasound"],
    lookalikes: [],
    senses: [
      S("extremely", "degree-excess", "extremely, to a high degree (ultramodern, ultra-clean)", "ultramodern"),
      S("beyond-range", "beyond-about", "beyond a measured range (ultraviolet, ultrasound)", "ultraviolet"),
    ] }),
  entry({ id: "super", display: "super-", fn: "degree-excess",
    gloss: "above (superstructure); beyond or exceeding (superhuman, supermarket)",
    attachesTo: ["noun", "adjective"], yields: "same",
    productivity: "medium", stratum: "latin", stress: "often-stressed", orderClass: 2,
    examples: ["superhuman", "supermarket", "superstructure", "superpower"],
    lookalikes: ["super (the whole word)"],
    senses: [
      S("exceeding", "degree-excess", "beyond or exceeding the ordinary (superhuman, superpower)", "superhuman"),
      S("above", "position-direction", "above, built over (superstructure, superimpose)", "superstructure"),
      S("larger-scale", "scale-size", "a larger-scale version of the thing (supermarket, superstore)", "supermarket"),
    ] }),
  entry({ id: "sub", display: "sub-", fn: "position-direction",
    gloss: "under or below (subway); secondary or lesser (subcommittee, substandard)",
    attachesTo: ["noun", "adjective", "verb"], yields: "same",
    productivity: "medium", stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["subway", "submarine", "subcommittee", "substandard"],
    lookalikes: ["subject", "subtle", "substance"],
    senses: [
      S("under", "position-direction", "under or below (subway, submarine, subtitle)", "subway"),
      S("secondary", "degree-insufficiency", "secondary, lesser, or a smaller part of (subcommittee, substandard, subheading)", "subcommittee"),
    ] }),
  entry({ id: "extra", display: "extra-", fn: "beyond-about",
    gloss: "outside or beyond the usual (extraordinary, extracurricular)",
    attachesTo: ["adjective", "noun"], yields: "same",
    productivity: "medium", stratum: "latin", stress: "neutral", orderClass: 2,
    examples: ["extraordinary", "extracurricular", "extraterrestrial"],
    lookalikes: ["extra (the whole word)"],
    senses: [
      S("outside-beyond", "beyond-about", "outside or beyond the usual boundary (extracurricular, extraterrestrial)", "extracurricular"),
      S("exceptional", "degree-excess", "beyond ordinary, exceptional (extraordinary)", "extraordinary"),
    ] }),

  // --- Position and direction ---
  entry({ id: "inter", display: "inter-", fn: "position-direction",
    gloss: "between or among (international, intermission); mutually (interact)",
    attachesTo: ["adjective", "noun", "verb"], yields: "same",
    productivity: "medium", stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["international", "intermission", "interact", "interstate"],
    lookalikes: ["interest", "internal (in- + -al territory)"],
    senses: [
      S("between", "position-direction", "between or among (international, intermission, interstate)", "international"),
      S("mutual", "support-joint", "mutually, each on the other (interact, interdependent)", "interact"),
    ] }),
  entry({ id: "intra", display: "intra-", fn: "position-direction",
    gloss: "within, inside one boundary (intramural, intravenous)",
    attachesTo: ["adjective", "noun"], yields: "same",
    productivity: "medium", stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["intramural", "intravenous", "intranet"],
    lookalikes: [],
    senses: [
      S("within", "position-direction", "within one boundary, as inter- is between several (intramural, intranet)", "intramural"),
    ] }),
  entry({ id: "intro", display: "intro-", fn: "position-direction",
    gloss: "into or inward (introduce, introspection, introvert)",
    attachesTo: ["verb", "noun", "adjective"], yields: "same",
    productivity: "low", stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["introduce", "introspection", "introvert"],
    lookalikes: [],
    senses: [
      S("inward", "position-direction", "into or inward (introduce, introspection, introvert)", "introduce"),
    ] }),
  entry({ id: "trans", display: "trans-", fn: "position-direction",
    gloss: "across or through (transport, transatlantic); changed across (transform)",
    attachesTo: ["verb", "adjective", "noun"], yields: "same",
    productivity: "medium", stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["transport", "transatlantic", "transform", "translate"],
    lookalikes: ["transcript (trans- + script, semi-transparent)"],
    senses: [
      S("across", "position-direction", "across or through (transport, transatlantic, transmit)", "transport"),
      S("changed-across", "reversal-removal", "changed from one form to another (transform, translate)", "transform"),
    ] }),
  entry({ id: "cross", display: "cross-", fn: "position-direction",
    gloss: "across (crossroad); transverse or reciprocal (cross-check, cross-reference)",
    attachesTo: ["noun", "verb", "adjective"], yields: "same",
    productivity: "medium", stratum: "native", stress: "often-stressed", orderClass: 2,
    examples: ["crossroad", "cross-check", "cross-reference", "crossword"],
    lookalikes: ["cross (the whole word)"],
    senses: [
      S("across", "position-direction", "across, from one side to the other (crossroad, cross-country)", "crossroad"),
      S("reciprocal", "support-joint", "transverse or reciprocal, each against the other (cross-check, cross-reference, cross-examine)", "cross-check"),
    ],
    hyphenNote: "hyphenated in many verb coinages (cross-check), solid in settled nouns (crossroad, crossword); both live." }),
  entry({ id: "out", display: "out-", fn: "position-direction",
    gloss: "outward (outgoing); beyond or more than (outrun, outlive)",
    attachesTo: ["verb", "adjective", "noun"], yields: "same",
    productivity: "high", stratum: "native", stress: "often-stressed", orderClass: 2,
    examples: ["outgoing", "outrun", "outlive", "outline"],
    lookalikes: ["outrage (drifted)", "outstanding (semi-transparent)"],
    senses: [
      S("beyond-more", "degree-excess", "beyond, more than, or longer than (outrun, outlive, outnumber)", "outrun"),
      S("outward", "position-direction", "outward or outside (outgoing, outline, outdoors)", "outgoing"),
    ] }),
  entry({ id: "mid", display: "mid-", fn: "position-direction",
    gloss: "middle (midnight, midfield, mid-sentence)",
    attachesTo: ["noun", "adjective"], yields: "same",
    productivity: "medium", stratum: "native", stress: "often-stressed", orderClass: 2,
    examples: ["midnight", "midfield", "mid-sentence", "midway"],
    lookalikes: ["middle"],
    senses: [
      S("middle", "position-direction", "the middle of a span or place (midnight, midfield, mid-sentence)", "midnight"),
    ],
    hyphenNote: "solid in settled words (midnight), hyphenated in fresh ones (mid-sentence)." }),
  entry({ id: "peri", display: "peri-", fn: "position-direction",
    gloss: "around, surrounding (perimeter, periscope)",
    attachesTo: ["noun", "adjective"], yields: "same",
    productivity: "low", stratum: "greek", stress: "neutral", orderClass: 1,
    examples: ["perimeter", "periscope", "period"],
    lookalikes: ["perish"],
    senses: [
      S("around", "position-direction", "around or surrounding (perimeter, periscope)", "perimeter"),
    ] }),
  entry({ id: "circum", display: "circum-", fn: "position-direction",
    gloss: "around, on all sides (circumnavigate, circumstance)",
    attachesTo: ["verb", "noun"], yields: "same",
    productivity: "closed", stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["circumnavigate", "circumstance", "circumvent"],
    lookalikes: [],
    senses: [
      S("around", "position-direction", "around, on all sides (circumnavigate, circumstance)", "circumnavigate"),
    ] }),
  entry({ id: "dia", display: "dia-", fn: "position-direction",
    gloss: "through or across (dialogue, diameter, diagnosis)",
    attachesTo: ["noun"], yields: "same",
    productivity: "low", stratum: "greek", stress: "neutral", orderClass: 1,
    examples: ["dialogue", "diameter", "diagnosis"],
    lookalikes: ["diamond"],
    senses: [
      S("through", "position-direction", "through or across (dialogue, a speaking-through; diameter, a measure across)", "dialogue"),
    ] }),
  entry({ id: "epi", display: "epi-", fn: "position-direction",
    gloss: "upon or over (epidermis, episode, epicenter)",
    attachesTo: ["noun"], yields: "same",
    productivity: "low", stratum: "greek", stress: "neutral", orderClass: 1,
    examples: ["epidermis", "episode", "epicenter"],
    lookalikes: [],
    senses: [
      S("upon", "position-direction", "upon or over (epidermis, the skin upon; epicenter)", "epidermis"),
    ] }),
  entry({ id: "para", display: "para-", fn: "position-direction",
    gloss: "beside or alongside (parallel, paraphrase); beyond the usual (paranormal)",
    attachesTo: ["noun", "adjective", "verb"], yields: "same",
    productivity: "medium", stratum: "greek", stress: "neutral", orderClass: 1,
    examples: ["parallel", "paraphrase", "paranormal", "paramedic"],
    lookalikes: ["parade", "parent"],
    senses: [
      S("beside", "position-direction", "beside or alongside (parallel, paraphrase, paramedic)", "parallel"),
      S("beyond-usual", "beyond-about", "beyond the usual account (paranormal, paradox)", "paranormal"),
    ] }),
  entry({ id: "tele", display: "tele-", fn: "position-direction",
    gloss: "far, at a distance (telescope, television, telework)",
    attachesTo: ["noun", "verb"], yields: "same",
    productivity: "low", stratum: "greek", stress: "neutral", orderClass: 1,
    examples: ["telescope", "television", "telework"],
    lookalikes: [],
    senses: [
      S("far", "position-direction", "far, at a distance (telescope, television, telework)", "telescope"),
    ] }),

  // --- Opposition and support ---
  entry({ id: "anti", display: "anti-", fn: "opposition",
    gloss: "against or opposing (antiwar); preventing or countering (antifreeze)",
    attachesTo: ["noun", "adjective"], yields: "same",
    productivity: "high", stratum: "greek", stress: "neutral", orderClass: 2,
    examples: ["antiwar", "antifreeze", "antibody", "anti-hero"],
    lookalikes: ["antique", "anticipate"],
    senses: [
      S("against", "opposition", "against, opposing a thing or stance (antiwar, anti-hero)", "antiwar"),
      S("preventing", "opposition", "preventing or countering an effect (antifreeze, antibody, antiseptic)", "antifreeze"),
    ],
    spellingNote: "one letter from ante-, before (antiwar against war, antebellum before the war); spelling carries the difference.",
    hyphenNote: "solid in settled words (antiwar), hyphenated before capitals and in many fresh coinages (anti-hero)." }),
  entry({ id: "counter", display: "counter-", fn: "opposition",
    gloss: "against or in return (counterattack); corresponding opposite (counterpart)",
    attachesTo: ["verb", "noun", "adjective"], yields: "same",
    productivity: "medium", stratum: "mixed", stress: "often-stressed", orderClass: 2,
    examples: ["counterattack", "counterpart", "counterclockwise", "counterargument"],
    lookalikes: ["counter (the surface, the tally — whole words)"],
    senses: [
      S("against-return", "opposition", "against, or in return (counterattack, counterargument)", "counterattack"),
      S("corresponding", "opposition", "the corresponding opposite number (counterpart, counterweight)", "counterpart"),
      S("opposite-direction", "position-direction", "in the opposite direction (counterclockwise)", "counterclockwise"),
    ] }),
  entry({ id: "contra", display: "contra-", fn: "opposition",
    gloss: "against, opposite (contradict, contrast, contraband)",
    attachesTo: ["verb", "noun"], yields: "same",
    productivity: "low", stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["contradict", "contrast", "contraband"],
    lookalikes: [],
    senses: [
      S("against", "opposition", "against or opposite (contradict, a speaking-against; contrast)", "contradict"),
    ] }),
  entry({ id: "pro", display: "pro-", fn: "support-joint",
    gloss: "in favor of (pro-choice); forward (proceed); in place of (pronoun)",
    attachesTo: ["noun", "adjective", "verb"], yields: "same",
    productivity: "high", stratum: "latin", stress: "neutral", orderClass: 2,
    examples: ["pro-choice", "proceed", "promote", "pronoun"],
    lookalikes: ["problem", "promise", "proper", "protest (semi-transparent)"],
    senses: [
      S("in-favor", "support-joint", "in favor of (pro-choice, pro-reform) — often hyphenated to show the stance", "pro-choice"),
      S("forward", "position-direction", "forward, onward (proceed, promote, progress)", "proceed"),
      S("in-place-of", "kinship-rank", "standing in place of (pronoun, a word standing for a noun)", "pronoun"),
    ],
    hyphenNote: "the in-favor sense is usually hyphenated (pro-choice); the forward sense is solid and settled (proceed)." }),
  entry({ id: "co", display: "co-", fn: "support-joint",
    gloss: "together or jointly (co-author, cooperate, coexist)",
    attachesTo: ["noun", "verb", "adjective"], yields: "same",
    productivity: "high", stratum: "latin", stress: "neutral", orderClass: 2,
    examples: ["co-author", "cooperate", "coexist", "co-pilot"],
    lookalikes: ["cover", "coast", "coexist (in the opaque guard list; the co- reading is still visible)"],
    senses: [
      S("joint", "support-joint", "jointly, sharing the role (co-author, co-pilot)", "co-author"),
      S("together", "support-joint", "together, at the same time or place (cooperate, coexist)", "cooperate"),
    ],
    hyphenNote: "hyphenated in role nouns (co-author) and before vowels in some styles (co-operate); solid in settled words (cooperate). Both live." }),

  // --- Error and quality ---
  entry({ id: "mis", display: "mis-", fn: "error-quality",
    gloss: "wrongly or badly (misread, mislead); failing to (misfire, mishear)",
    attachesTo: ["verb", "noun"], yields: "same",
    productivity: "high", stratum: "native", stress: "neutral", orderClass: 2,
    examples: ["misread", "mislead", "misfire", "mistake"],
    lookalikes: ["misery", "mission", "mist"],
    senses: [
      S("wrongly", "error-quality", "wrongly or badly (misread, mislead, misspell)", "misread"),
      S("failing", "error-quality", "failing to do the thing (misfire, mishear, misspeak)", "misfire"),
    ] }),
  entry({ id: "mal", display: "mal-", fn: "error-quality",
    gloss: "bad or badly (malfunction, malpractice, malnutrition)",
    attachesTo: ["noun", "verb", "adjective"], yields: "same",
    productivity: "low", stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["malfunction", "malpractice", "malnutrition"],
    lookalikes: ["malice", "malaria", "malign"],
    senses: [
      S("badly", "error-quality", "bad or badly, in formal and technical vocabulary (malfunction, malnutrition)", "malfunction"),
    ] }),
  entry({ id: "dys", display: "dys-", fn: "error-quality",
    gloss: "bad, difficult, or impaired (dysfunctional, dystopia)",
    attachesTo: ["adjective", "noun"], yields: "same",
    productivity: "low", stratum: "greek", stress: "neutral", orderClass: 1,
    examples: ["dysfunctional", "dystopia", "dyslexia"],
    lookalikes: [],
    senses: [
      S("impaired", "error-quality", "bad, difficult, or impaired (dysfunctional, dystopia)", "dysfunctional"),
    ] }),
  entry({ id: "bene", display: "bene-", fn: "error-quality",
    gloss: "good or well (benefit, benevolent, benefactor)",
    attachesTo: ["noun", "adjective"], yields: "same",
    productivity: "closed", stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["benefit", "benevolent", "benefactor"],
    lookalikes: [],
    senses: [
      S("well", "error-quality", "good or well (benefit, a doing-well; benevolent)", "benefit"),
    ] }),
  entry({ id: "eu", display: "eu-", fn: "error-quality",
    gloss: "good or true (euphoria, eulogy, euphemism)",
    attachesTo: ["noun"], yields: "same",
    productivity: "closed", stratum: "greek", stress: "neutral", orderClass: 1,
    examples: ["euphoria", "eulogy", "euphemism"],
    lookalikes: [],
    senses: [
      S("good-true", "error-quality", "good or true (eulogy, a speaking-well; euphoria)", "eulogy"),
    ] }),
  entry({ id: "ortho", display: "ortho-", fn: "error-quality",
    gloss: "straight or correct (orthodox, orthography, orthodontist)",
    attachesTo: ["adjective", "noun"], yields: "same",
    productivity: "low", stratum: "greek", stress: "neutral", orderClass: 1,
    examples: ["orthodox", "orthography", "orthodontist"],
    lookalikes: [],
    senses: [
      S("straight-correct", "error-quality", "straight or correct (orthodox, orthography, the writing-correctly)", "orthodox"),
    ] }),

  // --- Scale and quantity ---
  entry({ id: "micro", display: "micro-", fn: "scale-size",
    gloss: "very small (microscope, microchip); small-scale (microbrewery)",
    attachesTo: ["noun", "adjective"], yields: "same",
    productivity: "high", stratum: "greek", stress: "neutral", orderClass: 1,
    examples: ["microscope", "microchip", "microbrewery"],
    lookalikes: [],
    senses: [
      S("very-small", "scale-size", "very small, often needing an instrument to see (microscope, microchip)", "microscope"),
      S("small-scale", "scale-size", "small in scale or scope (microbrewery, microloan)", "microbrewery"),
    ] }),
  entry({ id: "macro", display: "macro-", fn: "scale-size",
    gloss: "large or large-scale (macroeconomics, macro lens)",
    attachesTo: ["noun", "adjective"], yields: "same",
    productivity: "medium", stratum: "greek", stress: "neutral", orderClass: 1,
    examples: ["macroeconomics", "macro lens", "macroscopic"],
    lookalikes: [],
    senses: [
      S("large-scale", "scale-size", "large or large-scale, the wide view (macroeconomics, macroscopic)", "macroeconomics"),
    ] }),
  entry({ id: "mini", display: "mini-", fn: "scale-size",
    gloss: "a small version of (miniskirt, minivan, miniseries)",
    attachesTo: ["noun"], yields: "same",
    productivity: "high", stratum: "modern-coinage", stress: "neutral", orderClass: 2,
    examples: ["miniskirt", "minivan", "miniseries"],
    lookalikes: ["minimum", "minister"],
    senses: [
      S("small-version", "scale-size", "a small version of the named thing (minivan, miniseries)", "minivan"),
    ] }),
  entry({ id: "mega", display: "mega-", fn: "scale-size",
    gloss: "very large (megacity); a million of a unit (megabyte)",
    attachesTo: ["noun", "adjective"], yields: "same",
    productivity: "medium", stratum: "greek", stress: "neutral", orderClass: 1,
    examples: ["megacity", "megabyte", "megaphone"],
    lookalikes: [],
    senses: [
      S("very-large", "scale-size", "very large (megacity, megaphone)", "megacity"),
      S("million-unit", "quantity", "a million of a measured unit (megabyte, megawatt)", "megabyte"),
    ] }),
  entry({ id: "uni", display: "uni-", fn: "quantity",
    gloss: "one or single (unicycle, uniform, unilateral)",
    attachesTo: ["noun", "adjective"], yields: "same",
    productivity: "low", stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["unicycle", "uniform", "unilateral"],
    lookalikes: ["union", "unique", "unit"],
    senses: [
      S("one", "quantity", "one or single (unicycle, uniform, unilateral)", "unicycle"),
    ] }),
  entry({ id: "mono", display: "mono-", fn: "quantity",
    gloss: "one or single, in Greek-derived vocabulary (monologue, monochrome)",
    attachesTo: ["noun", "adjective"], yields: "same",
    productivity: "low", stratum: "greek", stress: "neutral", orderClass: 1,
    examples: ["monologue", "monochrome", "monopoly"],
    lookalikes: [],
    senses: [
      S("one", "quantity", "one or single (monologue, one speaker; monochrome, one color)", "monologue"),
    ] }),
  entry({ id: "bi", display: "bi-", fn: "quantity",
    gloss: "two or twice (bicycle, bilingual); every two or twice per (biennial, biannual)",
    attachesTo: ["noun", "adjective"], yields: "same",
    productivity: "medium", stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["bicycle", "bilingual", "biennial", "biannual"],
    lookalikes: ["bishop", "bitter"],
    senses: [
      S("two", "quantity", "two (bicycle, bilingual)", "bicycle"),
      S("period", "time-order", "in time words, every two or twice per — biennial (every two years) against biannual (twice a year) shows spelling straining here", "biennial"),
    ] }),
  entry({ id: "tri", display: "tri-", fn: "quantity",
    gloss: "three (triangle, tricycle, trilogy)",
    attachesTo: ["noun", "adjective"], yields: "same",
    productivity: "low", stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["triangle", "tricycle", "trilogy"],
    lookalikes: ["trip", "triumph"],
    senses: [
      S("three", "quantity", "three (triangle, tricycle, trilogy)", "triangle"),
    ] }),
  entry({ id: "multi", display: "multi-", fn: "quantity",
    gloss: "many (multitask, multilingual, multimedia)",
    attachesTo: ["noun", "adjective", "verb"], yields: "same",
    productivity: "high", stratum: "latin", stress: "neutral", orderClass: 2,
    examples: ["multitask", "multilingual", "multimedia"],
    lookalikes: [],
    senses: [
      S("many", "quantity", "many (multitask, multilingual, multimedia)", "multitask"),
    ] }),
  entry({ id: "poly", display: "poly-", fn: "quantity",
    gloss: "many, in Greek-derived vocabulary (polygon, polyglot)",
    attachesTo: ["noun", "adjective"], yields: "same",
    productivity: "low", stratum: "greek", stress: "neutral", orderClass: 1,
    examples: ["polygon", "polyglot", "polymer"],
    lookalikes: [],
    senses: [
      S("many", "quantity", "many (polygon, many angles; polyglot, many tongues)", "polygon"),
    ] }),
  entry({ id: "omni", display: "omni-", fn: "quantity",
    gloss: "all (omniscient, omnipresent, omnivore)",
    attachesTo: ["adjective", "noun"], yields: "same",
    productivity: "low", stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["omniscient", "omnipresent", "omnivore"],
    lookalikes: [],
    senses: [
      S("all", "quantity", "all (omniscient, all-knowing; omnivore, all-eating)", "omniscient"),
    ] }),
  entry({ id: "pan", display: "pan-", fn: "quantity",
    gloss: "all, everywhere, or of the whole group (pandemic, panorama, pan-African)",
    attachesTo: ["adjective", "noun"], yields: "same",
    productivity: "medium", stratum: "greek", stress: "neutral", orderClass: 1,
    examples: ["pandemic", "panorama", "pan-African"],
    lookalikes: ["panic", "pantry", "pant"],
    senses: [
      S("all-everywhere", "quantity", "all, everywhere, or of the whole group (pandemic, panorama, pan-African)", "pandemic"),
    ],
    hyphenNote: "hyphenated before capitals (pan-African), solid in settled words (pandemic)." }),
  entry({ id: "semi", display: "semi-", fn: "quantity",
    gloss: "half (semicircle, semifinal); partly (semiconscious, semi-detached)",
    attachesTo: ["noun", "adjective"], yields: "same",
    productivity: "high", stratum: "latin", stress: "neutral", orderClass: 2,
    examples: ["semicircle", "semifinal", "semiconscious"],
    lookalikes: [],
    senses: [
      S("half", "quantity", "half (semicircle, semifinal)", "semicircle"),
      S("partly", "degree-insufficiency", "partly, not fully (semiconscious, semi-detached)", "semiconscious"),
    ],
    hyphenNote: "solid in settled words (semicircle), hyphenated in many fresh ones (semi-detached)." }),
  entry({ id: "ambi", display: "ambi-", fn: "quantity",
    gloss: "both, on both sides (ambidextrous, ambiguous)",
    attachesTo: ["adjective", "noun"], yields: "same",
    productivity: "low", stratum: "latin", stress: "neutral", orderClass: 1,
    examples: ["ambidextrous", "ambiguous", "ambivalent"],
    lookalikes: ["ambition"],
    senses: [
      S("both", "quantity", "both, on both sides (ambidextrous, ambiguous, ambivalent)", "ambidextrous"),
    ] }),
  entry({ id: "homo", display: "homo-", fn: "quantity",
    gloss: "same (homophone, homogeneous); not the clipped noun, a separate history",
    attachesTo: ["noun", "adjective"], yields: "same",
    productivity: "low", stratum: "greek", stress: "neutral", orderClass: 1,
    examples: ["homophone", "homogeneous", "homonym"],
    lookalikes: [],
    senses: [
      S("same", "quantity", "same (homophone, same sound; homogeneous, same kind)", "homophone"),
    ] }),
  entry({ id: "hetero", display: "hetero-", fn: "quantity",
    gloss: "different or other (heterogeneous, heterodox)",
    attachesTo: ["adjective", "noun"], yields: "same",
    productivity: "low", stratum: "greek", stress: "neutral", orderClass: 1,
    examples: ["heterogeneous", "heterodox"],
    lookalikes: [],
    senses: [
      S("different", "quantity", "different or other (heterogeneous, of different kinds)", "heterogeneous"),
    ] }),
  entry({ id: "iso", display: "iso-", fn: "quantity",
    gloss: "equal or same (isosceles, isotope, isometric)",
    attachesTo: ["adjective", "noun"], yields: "same",
    productivity: "low", stratum: "greek", stress: "neutral", orderClass: 1,
    examples: ["isosceles", "isotope", "isometric"],
    lookalikes: [],
    senses: [
      S("equal", "quantity", "equal or same (isosceles, equal legs; isometric)", "isosceles"),
    ] }),

  // --- Self, former, verb-forming, seeming, beyond ---
  entry({ id: "auto", display: "auto-", fn: "self-relation",
    gloss: "self or by itself (autobiography, autopilot, automatic)",
    attachesTo: ["noun", "adjective"], yields: "same",
    productivity: "high", stratum: "greek", stress: "neutral", orderClass: 1,
    examples: ["autobiography", "autopilot", "automatic"],
    lookalikes: ["automobile (auto- + mobile, semi-transparent now)"],
    senses: [
      S("self", "self-relation", "self, of oneself (autobiography, a life written by its subject)", "autobiography"),
      S("by-itself", "self-relation", "by itself, without a hand on it (autopilot, automatic)", "autopilot"),
    ] }),
  entry({ id: "self", display: "self-", fn: "self-relation",
    gloss: "oneself, turned back on the subject (self-aware, selfless, self-checkout)",
    attachesTo: ["adjective", "noun", "verb"], yields: "same",
    productivity: "high", stratum: "native", stress: "often-stressed", orderClass: 2,
    examples: ["self-aware", "selfless", "self-checkout", "selfish"],
    lookalikes: ["self (the whole word)"],
    senses: [
      S("oneself", "self-relation", "oneself as the object (self-aware, self-control, self-checkout)", "self-aware"),
      S("by-oneself", "self-relation", "done by or for oneself (self-taught, self-employed)", "self-taught"),
    ],
    hyphenNote: "hyphenated in most coinages (self-aware); a settled few go solid (selfless, selfish)." }),
  entry({ id: "ex", display: "ex-", fn: "former-status",
    gloss: "former, no longer (ex-president); out or out of (exit, extract)",
    attachesTo: ["noun", "verb"], yields: "same",
    productivity: "high", stratum: "latin", stress: "often-stressed", orderClass: 2,
    examples: ["ex-president", "ex-partner", "exit", "extract"],
    lookalikes: ["example", "exactly"],
    senses: [
      S("former", "former-status", "former, no longer holding the role (ex-president, ex-partner)", "ex-president"),
      S("out", "position-direction", "out or out of (exit, extract, exhale)", "exit"),
    ],
    hyphenNote: "the former sense keeps its hyphen (ex-president); the out sense is solid and settled (exit)." }),
  entry({ id: "be", display: "be-", fn: "verb-forming",
    gloss: "makes a verb, or acts thoroughly or around (befriend, belittle, bedeck)",
    attachesTo: ["noun", "adjective"], yields: "verb",
    productivity: "closed", stratum: "native", stress: "neutral", orderClass: 1,
    examples: ["befriend", "belittle", "bedeck", "bewilder"],
    lookalikes: ["become", "before", "belong", "beside", "between"],
    senses: [
      S("make-verb", "verb-forming", "makes a verb of a noun or adjective (befriend, belittle)", "befriend"),
      S("thoroughly", "degree-excess", "thoroughly or all around (bedeck, bespatter)", "bedeck"),
    ] }),
  entry({ id: "en", display: "en-", variants: ["em-"], fn: "verb-forming",
    gloss: "makes, or puts into (enable, encircle; em- in empower, embrace)",
    attachesTo: ["noun", "adjective"], yields: "verb",
    productivity: "low", stratum: "mixed", stress: "neutral", orderClass: 1,
    examples: ["enable", "encircle", "empower", "embrace"],
    lookalikes: ["engine", "enough", "envelope"],
    senses: [
      S("make", "verb-forming", "makes or causes to be (enable, enlarge, empower)", "enable"),
      S("put-into", "position-direction", "puts into or around (encircle, enclose, embrace)", "encircle"),
    ],
    spellingNote: "em- before p/b/m spellings in settled words (empower, embrace); en- elsewhere (enable)." }),
  entry({ id: "pseudo", display: "pseudo-", fn: "seeming",
    gloss: "seeming or false, claimed but not settled (pseudoscience, pseudonym)",
    attachesTo: ["noun", "adjective"], yields: "same",
    productivity: "medium", stratum: "greek", stress: "neutral", orderClass: 2,
    examples: ["pseudoscience", "pseudonym", "pseudo-intellectual"],
    lookalikes: [],
    senses: [
      S("seeming", "seeming", "seeming, presented as the thing (pseudonym, a seeming name)", "pseudonym"),
      S("claimed-false", "seeming", "claimed as the thing but not accepted as it (pseudoscience) — the prefix reports a stance, this module does not settle it", "pseudoscience"),
    ],
    hyphenNote: "solid in settled words (pseudonym), hyphenated in fresh ones (pseudo-intellectual)." }),
  entry({ id: "quasi", display: "quasi-", fn: "seeming",
    gloss: "seemingly, partly, as if (quasi-official, quasi-judicial)",
    attachesTo: ["adjective", "noun"], yields: "same",
    productivity: "medium", stratum: "latin", stress: "neutral", orderClass: 2,
    examples: ["quasi-official", "quasi-judicial", "quasar (a clipping, not this prefix)"],
    lookalikes: ["quasar"],
    senses: [
      S("as-if", "seeming", "seemingly or partly, as if (quasi-official, quasi-judicial)", "quasi-official"),
    ],
    hyphenNote: "usually hyphenated (quasi-official)." }),
  entry({ id: "meta", display: "meta-", fn: "beyond-about",
    gloss: "beyond, or about the thing itself (metafiction, metadata, metaphor)",
    attachesTo: ["noun", "adjective"], yields: "same",
    productivity: "medium", stratum: "greek", stress: "neutral", orderClass: 2,
    examples: ["metafiction", "metadata", "metaphor", "metamorphosis"],
    lookalikes: ["metal"],
    senses: [
      S("about-itself", "beyond-about", "about the thing itself, one level up (metafiction, metadata)", "metafiction"),
      S("beyond-change", "beyond-about", "beyond, or changed across (metaphor, a carrying-across; metamorphosis)", "metaphor"),
    ] }),

  // --- Kinship and rank (prefix-like pieces) ---
  entry({ id: "step", display: "step-", fn: "kinship-rank",
    gloss: "family by a parent's later marriage (stepmother, stepbrother)",
    attachesTo: ["noun"], yields: "noun",
    productivity: "low", stratum: "native", stress: "often-stressed", orderClass: 2,
    examples: ["stepmother", "stepbrother", "stepfamily"],
    lookalikes: ["step (the whole word)"],
    senses: [
      S("by-marriage", "kinship-rank", "kin by a parent's later marriage (stepmother, stepbrother)", "stepmother"),
    ] }),
  entry({ id: "grand", display: "grand-", fn: "kinship-rank",
    gloss: "one generation further (grandmother); large or chief (grandmaster)",
    attachesTo: ["noun"], yields: "noun",
    productivity: "low", stratum: "french", stress: "often-stressed", orderClass: 2,
    examples: ["grandmother", "grandfather", "grandmaster"],
    lookalikes: ["grand (the whole word)"],
    senses: [
      S("generation", "kinship-rank", "one generation further (grandmother, grandchild)", "grandmother"),
      S("chief-large", "scale-size", "large or chief in rank (grandmaster, grand jury)", "grandmaster"),
    ] }),
  entry({ id: "great", display: "great-", fn: "kinship-rank",
    gloss: "one generation further still (great-grandmother); stacks with grand-",
    attachesTo: ["noun"], yields: "noun",
    productivity: "low", stratum: "native", stress: "often-stressed", orderClass: 2,
    examples: ["great-grandmother", "great-grandfather", "great-aunt"],
    lookalikes: ["great (the whole word)"],
    senses: [
      S("generation-further", "kinship-rank", "one generation further still, and it stacks: great-great-grandmother adds a layer each time", "great-grandmother"),
    ],
    hyphenNote: "hyphenated in kinship stacks (great-grandmother, great-great-aunt)." }),
  entry({ id: "arch", display: "arch-", fn: "kinship-rank",
    gloss: "chief or principal (archbishop); the extreme of a kind (archenemy)",
    attachesTo: ["noun"], yields: "noun",
    productivity: "low", stratum: "greek", stress: "often-stressed", orderClass: 2,
    examples: ["archbishop", "archenemy", "archrival"],
    lookalikes: ["arch (the curve, the whole word)", "archive"],
    senses: [
      S("chief", "kinship-rank", "chief or principal (archbishop, archduke)", "archbishop"),
      S("extreme", "degree-excess", "the extreme or defining example of a kind (archenemy, archrival)", "archenemy"),
    ] }),
  entry({ id: "vice", display: "vice-", fn: "kinship-rank",
    gloss: "in place of, deputy to (vice-president, vice-chair)",
    attachesTo: ["noun"], yields: "noun",
    productivity: "low", stratum: "latin", stress: "often-stressed", orderClass: 2,
    examples: ["vice-president", "vice-chair", "viceroy"],
    lookalikes: ["vice (the failing, the tool — whole words)"],
    senses: [
      S("deputy", "kinship-rank", "in place of, deputy to the named role (vice-president, vice-chair)", "vice-president"),
    ],
    hyphenNote: "usually hyphenated (vice-president); settled titles sometimes solid (viceroy)." }),
];

const CATALOG_BY_DISPLAY = new Map<string, PrefixCatalogEntry>();
for (const catalogEntry of PREFIX_CATALOG) {
  CATALOG_BY_DISPLAY.set(catalogEntry.display, catalogEntry);
  for (const variant of catalogEntry.variants) {
    if (!CATALOG_BY_DISPLAY.has(variant)) {
      CATALOG_BY_DISPLAY.set(variant, catalogEntry);
    }
  }
}
const CATALOG_BY_ID = new Map(PREFIX_CATALOG.map((e) => [e.id, e]));

/** Normalize an opening to display form: "un" -> "un-", "UN-" -> "un-". */
export function normalizePrefixDisplay(raw: string): string {
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) return "";
  const bare = cleaned.replace(/-+$/, "").replace(/[^a-z]/g, "");
  return bare ? `${bare}-` : "";
}

/** Catalog entry for a display form, variant, or id; undefined if none. */
export function prefixCatalogEntry(
  displayOrId: string,
): PrefixCatalogEntry | undefined {
  const byDisplay = CATALOG_BY_DISPLAY.get(normalizePrefixDisplay(displayOrId));
  if (byDisplay) return byDisplay;
  return CATALOG_BY_ID.get(displayOrId.trim().toLowerCase());
}

/** Every catalog entry whose primary function is `fn`, catalog order. */
export function prefixesByFunction(fn: PrefixFunction): PrefixCatalogEntry[] {
  return PREFIX_CATALOG.filter((e) => e.fn === fn);
}

/** Every catalog entry at a productivity level, catalog order. */
export function prefixesByProductivity(
  productivity: PrefixProductivity,
): PrefixCatalogEntry[] {
  return PREFIX_CATALOG.filter((e) => e.productivity === productivity);
}

/**
 * Entries whose spelling does more than one job (un- not/reverse,
 * in- not/into, over- too much/above). The homographic prefixes a
 * reader has to settle from the stem and sentence.
 */
export function homographicPrefixes(): PrefixCatalogEntry[] {
  return PREFIX_CATALOG.filter((e) => e.senses.length > 1);
}

// ---------------------------------------------------------------------------
// Caller lexicon: the writer's own openings win over the inventory
// ---------------------------------------------------------------------------

export interface PrefixLexiconEntry {
  /** Opening in display form or bare ("void-" or "void"). */
  display: string;
  gloss?: string;
  fn?: PrefixFunction;
  productivity?: PrefixProductivity;
  note?: string;
}

const FUNCTION_SET = new Set<string>(PREFIX_FUNCTIONS);
const PRODUCTIVITY_SET = new Set<string>(PREFIX_PRODUCTIVITIES);

function cleanText(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.trim().replace(/\s+/g, " ").slice(0, max);
  return text || undefined;
}

/**
 * Validate untrusted caller lexicon data (saved openings, imported
 * glossaries). Invalid entries drop out; a repeated opening keeps
 * its last definition. Capped at 500 entries.
 */
export function sanitizePrefixLexicon(raw: unknown): PrefixLexiconEntry[] {
  if (!Array.isArray(raw)) return [];
  const byDisplay = new Map<string, PrefixLexiconEntry>();
  for (const item of raw.slice(0, 2000)) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const display =
      typeof record.display === "string"
        ? normalizePrefixDisplay(record.display)
        : "";
    if (!display || display === "-") continue;
    const lexEntry: PrefixLexiconEntry = { display };
    const gloss = cleanText(record.gloss, 240);
    if (gloss) lexEntry.gloss = gloss;
    if (typeof record.fn === "string" && FUNCTION_SET.has(record.fn)) {
      lexEntry.fn = record.fn as PrefixFunction;
    }
    if (
      typeof record.productivity === "string" &&
      PRODUCTIVITY_SET.has(record.productivity)
    ) {
      lexEntry.productivity = record.productivity as PrefixProductivity;
    }
    const note = cleanText(record.note, 240);
    if (note) lexEntry.note = note;
    byDisplay.set(display, lexEntry);
    if (byDisplay.size >= 500) break;
  }
  return [...byDisplay.values()];
}

// ---------------------------------------------------------------------------
// Spelling at the seam
// ---------------------------------------------------------------------------

export type PrefixSpellingKind =
  | "none"
  | "assimilation"
  | "vowel-variant"
  | "hyphen-candidate"
  | "solid-candidate";

export interface PrefixSpellingPrediction {
  /** Display form of the prefix, e.g. "in-". */
  prefix: string;
  stem: string;
  /** Candidate joined form. A spelling candidate, not a word claim. */
  form: string;
  /** The other common spelling of the seam, when both live. */
  alternateForm?: string;
  adjustment: PrefixSpellingKind;
  note: string;
}

const HYPHEN_OFTEN = new Set([
  "self", "ex", "quasi", "vice", "great", "pro", "co", "cross",
  "mid", "anti", "neo", "pseudo", "de", "re", "pre", "post", "non",
  "semi", "pan", "ultra",
]);

/**
 * Predict how a prefix and stem join in spelling: in- + possible
 * -> impossible (assimilation), a- + typical -> atypical but
 * an- before a vowel, self- + aware -> self-aware with the solid
 * spelling as alternate. Candidates only: settled usage and house
 * style decide real words, and both spellings of a seam often
 * live side by side without either being an error.
 */
export function predictPrefixSpelling(
  prefixInput: string,
  stemInput: string,
): PrefixSpellingPrediction | null {
  const display = normalizePrefixDisplay(prefixInput);
  const stem = normalizeWord(stemInput).replace(/’/g, "'");
  if (!display || !/^[a-z]+$/.test(stem)) return null;
  const bare = display.slice(0, -1);
  const done = (
    form: string,
    adjustment: PrefixSpellingKind,
    note: string,
    alternateForm?: string,
  ): PrefixSpellingPrediction => ({
    prefix: display, stem, form, adjustment, note,
    ...(alternateForm ? { alternateForm } : {}),
  });

  // in- assimilates to the stem's first letter in the not- set.
  if (bare === "in" || bare === "im" || bare === "il" || bare === "ir") {
    if (/^[pbm]/.test(stem)) {
      return done(`im${stem}`, "assimilation",
        "in- is spelled im- before p, b, or m in the settled not- set (impossible, imbalance).");
    }
    if (stem.startsWith("l")) {
      return done(`il${stem}`, "assimilation",
        "in- is spelled il- before l in the settled not- set (illegal, illogical).");
    }
    if (stem.startsWith("r")) {
      return done(`ir${stem}`, "assimilation",
        "in- is spelled ir- before r in the settled not- set (irregular, irresponsible).");
    }
    return done(`in${stem}`, "none",
      "in- joins directly here (invisible, inactive). Fresh coinages often reach for un- or non- instead; that is a choice of flavor, not correctness.");
  }
  // a- / an- by the stem's first sound, read here from spelling.
  if (bare === "a" || bare === "an") {
    if (/^[aeiou]/.test(stem)) {
      return done(`an${stem}`, "vowel-variant",
        "an- before a vowel-initial stem (anaerobic, anarchy).");
    }
    return done(`a${stem}`, "none",
      "a- joins directly before a consonant (amoral, atypical).");
  }
  // en- / em- in settled verb-forming words.
  if (bare === "en" || bare === "em") {
    if (/^[pbm]/.test(stem)) {
      return done(`em${stem}`, "assimilation",
        "en- is spelled em- before p, b, or m in settled words (empower, embrace).");
    }
    return done(`en${stem}`, "none",
      "en- joins directly here (enable, encircle).");
  }
  const solid = `${bare}${stem}`;
  const hyphenated = `${bare}-${stem}`;
  if (HYPHEN_OFTEN.has(bare)) {
    return done(hyphenated, "hyphen-candidate",
      `${display} often keeps a hyphen at the seam in fresh coinages (${hyphenated}); settled words may go solid. Both spellings live.`,
      solid);
  }
  return done(solid, "solid-candidate",
    `${display} usually joins solid (${solid}); a hyphen can still mark a fresh coinage or separate doubled letters (${hyphenated}).`,
    hyphenated);
}

// ---------------------------------------------------------------------------
// Opaque words, transparency, whole-word homographs
// ---------------------------------------------------------------------------

/**
 * Words this module leaves whole beyond the wordFamilies guard
 * list: false pre- (pretend, prevent, prepare), false mis-
 * (misery), false in- (insect, intact), drifted out-/under-
 * (outrage, undertake). A guard list, not a dictionary.
 */
export const PREFIX_OPAQUE_WORDS: readonly string[] = [
  "pretend", "prevent", "prepare", "misery", "insect", "intact",
  "outrage", "undertake", "anticipate", "antique", "malice",
  "malaria", "panic", "pantry", "metal", "neon", "become",
  "before", "belong", "beside", "between",
];
const PREFIX_OPAQUE_SET = new Set(PREFIX_OPAQUE_WORDS);
const OPAQUE_SET = new Set(SYNCHRONICALLY_OPAQUE_WORDS);

/**
 * Whether prefix + stem still adds up for a present-day reader.
 * A reading aid for writers (a transparent coinage lands at once;
 * a drifted one needs context), never a rank — opaque words are
 * not failed words.
 */
export type PrefixTransparency =
  | "transparent"
  | "semi-transparent"
  | "opaque"
  | "not-applicable"
  | "unresolved";

export const PREFIX_TRANSPARENCIES: readonly PrefixTransparency[] = [
  "transparent", "semi-transparent", "opaque", "not-applicable",
  "unresolved",
];

export interface PrefixTransparencyEntry {
  word: string;
  transparency: Exclude<PrefixTransparency, "not-applicable" | "unresolved">;
  /** The parts as a present-day reader might see them. */
  parts: string;
  note: string;
  /** Authored confidence in this reading, 0..1. */
  confidence: number;
}

// [word, transparency, parts, note, confidence]
type TransparencyRow = readonly [
  string, PrefixTransparencyEntry["transparency"], string, string, number,
];

const TRANSPARENCY_ROWS: readonly TransparencyRow[] = [
  ["unhappy", "transparent", "un- + happy", "Not happy, exactly as built; the opposite-pole flavor of un- is audible at once.", 0.95],
  ["unbreakable", "transparent", "un- + break + -able", "Not able to be broken, three living parts in a row; un- scopes over breakable as a whole.", 0.95],
  ["mislead", "transparent", "mis- + lead", "To lead wrongly; the parts predict the whole on first meeting.", 0.9],
  ["preview", "transparent", "pre- + view", "A viewing before the main event; time order straight from the parts.", 0.9],
  ["overcook", "transparent", "over- + cook", "Cooked too much; the excess sense of over- needs no context.", 0.95],
  ["underpaid", "transparent", "under- + paid", "Paid too little; the insufficiency sense of under- in plain view.", 0.9],
  ["nonfiction", "transparent", "non- + fiction", "Not fiction, sorted into the other class; non- classifies without claiming an opposite.", 0.9],
  ["self-aware", "transparent", "self- + aware", "Aware of oneself; the hyphen shows the seam and the parts do the rest.", 0.95],
  ["mistake", "semi-transparent", "mis- + take", "A taking wrongly: the parts gesture at the meaning without quite delivering it.", 0.8],
  ["income", "semi-transparent", "in- + come", "What comes in, but only in the money sense the word specialized into.", 0.8],
  ["outstanding", "semi-transparent", "out- + standing", "Standing out, then excellent; the praise sense has moved past the parts.", 0.8],
  ["overcome", "semi-transparent", "over- + come", "Coming over an obstacle, worn into a single verb of prevailing.", 0.75],
  ["undertake", "semi-transparent", "under- + take", "Taking a task under one's charge; the picture is recoverable, not obvious.", 0.7],
  ["return", "semi-transparent", "re- + turn", "Turning back, generalized to going or giving back; the turn is still faintly there.", 0.75],
  ["dismiss", "semi-transparent", "dis- + miss", "Sending apart or away, narrowed to sending from a job or a thought.", 0.7],
  ["protest", "semi-transparent", "pro- + test", "A declaring forth, now heard mostly as declaring against; the pro- sense flipped in use.", 0.7],
  ["understand", "opaque", "under- + stand (apparent)", "Standing under does not deliver comprehending; the word is read whole.", 0.95],
  ["uncle", "opaque", "un- + cle (apparent)", "No living un- and no stem cle; a spelling accident kept whole.", 0.95],
  ["pretend", "opaque", "pre- + tend (apparent)", "No before-ness a present-day reader can use; read whole.", 0.85],
  ["prevent", "opaque", "pre- + vent (apparent)", "Stopping something, not venting beforehand; the parts mislead.", 0.85],
  ["misery", "opaque", "mis- + ery (apparent)", "No wrongly-doing a reader can extract; the mis- is a spelling accident here.", 0.85],
  ["insect", "opaque", "in- + sect (apparent)", "The cut-into body plan is a history note, not a living reading.", 0.8],
  ["outrage", "opaque", "out- + rage (apparent)", "Fury is in the word, but not by out- plus rage as living parts.", 0.8],
  ["union", "opaque", "uni- + on (apparent)", "Oneness is the history; present-day reading keeps the word whole.", 0.8],
  ["remember", "opaque", "re- + member (apparent)", "No again-membering a reader can use; read whole.", 0.85],
];

export const PREFIX_TRANSPARENCY_EXAMPLES: readonly PrefixTransparencyEntry[] =
  Object.freeze(
    TRANSPARENCY_ROWS.map(([word, transparency, parts, note, confidence]) =>
      Object.freeze({ word, transparency, parts, note, confidence }),
    ),
  );

const TRANSPARENCY_BY_WORD = new Map(
  PREFIX_TRANSPARENCY_EXAMPLES.map((e) => [e.word, e]),
);

/** Authored transparency reading for a word, when listed. */
export function prefixTransparencyEntry(
  word: string,
): PrefixTransparencyEntry | undefined {
  return TRANSPARENCY_BY_WORD.get(normalizeWord(word));
}

export interface PrefixHomographReading {
  /** Segmentation as written, e.g. "re- + sign". */
  segmentation: string;
  gloss: string;
}

export interface PrefixHomographWord {
  /** The solid spelling both readings share. */
  word: string;
  readings: readonly PrefixHomographReading[];
  note: string;
}

/**
 * Whole words one solid spelling carries two ways, where a hyphen
 * (or context) separates a settled word from a prefixed reading.
 * Neither reading is the correct one; the writer's sentence picks.
 */
export const PREFIX_HOMOGRAPH_WORDS: readonly PrefixHomographWord[] = [
  { word: "resign",
    readings: [
      { segmentation: "resign (whole)", gloss: "to quit a post or give up a claim" },
      { segmentation: "re- + sign", gloss: "to sign again (often written re-sign)" },
    ],
    note: "The hyphen in re-sign exists precisely because the solid spelling is taken; context does the same work in speech." },
  { word: "recreation",
    readings: [
      { segmentation: "recreation (whole)", gloss: "leisure, play, refreshment" },
      { segmentation: "re- + creation", gloss: "creating again (often written re-creation)" },
    ],
    note: "A recreation center and the re-creation of a scene share letters and nothing else; the hyphen marks the second." },
  { word: "recover",
    readings: [
      { segmentation: "recover (whole)", gloss: "to get back, or to heal" },
      { segmentation: "re- + cover", gloss: "to cover again (often written re-cover)" },
    ],
    note: "Recovering from illness against re-covering a chair; wordFamilies leaves the solid form whole on purpose." },
  { word: "resent",
    readings: [
      { segmentation: "resent (whole)", gloss: "to feel bitter about a wrong" },
      { segmentation: "re- + sent", gloss: "sent again (often written re-sent)" },
    ],
    note: "The past-tense stem under re- makes this pair; a re-sent email carries no bitterness by spelling alone." },
  { word: "unionized",
    readings: [
      { segmentation: "union + -ized", gloss: "organized into a union" },
      { segmentation: "un- + ionized", gloss: "not ionized (often written un-ionized in technical prose)" },
    ],
    note: "The famous bracketing pair: the same letters scope un- over ionized or build union first. Context, or a hyphen, settles it." },
  { word: "invalid",
    readings: [
      { segmentation: "in- + valid", gloss: "not valid, without force" },
      { segmentation: "invalid (whole)", gloss: "a person weakened by illness (an older, now dated noun use)" },
    ],
    note: "Stress splits what spelling joins; the in- reading negates valid, the whole-word reading names a person." },
  { word: "entrance",
    readings: [
      { segmentation: "entrance (whole)", gloss: "a way in, or the act of entering" },
      { segmentation: "en- + trance", gloss: "to put into a trance, to enchant" },
    ],
    note: "One spelling, two stresses; en- verb-forming hides inside the noun's letters." },
  { word: "recall",
    readings: [
      { segmentation: "re- + call", gloss: "to call back, or to bring back to mind" },
      { segmentation: "recall (whole)", gloss: "a product withdrawal, as a settled noun" },
    ],
    note: "The re- back sense is still visible; the noun has specialized into an official act." },
];

const HOMOGRAPH_WORD_BY_WORD = new Map(
  PREFIX_HOMOGRAPH_WORDS.map((e) => [e.word, e]),
);

/** Homograph entry for a solid spelling, when listed. */
export function prefixHomographWord(
  word: string,
): PrefixHomographWord | undefined {
  return HOMOGRAPH_WORD_BY_WORD.get(normalizeWord(word));
}

// ---------------------------------------------------------------------------
// Single-word prefix reading
// ---------------------------------------------------------------------------

export interface PrefixOptions {
  /**
   * Words the caller knows exist. Attested stems raise confidence
   * in the inherited segmentation and unlock candidate prefixes
   * wordFamilies leaves whole (crossroad beside road); absence
   * never proves a form is not a word.
   */
  knownWords?: readonly string[];
  /** Writer-tagged openings; win over the inventory prefix for prefix. */
  lexicon?: readonly PrefixLexiconEntry[];
  /** The word's part of speech, when the caller knows it. */
  partOfSpeech?: PrefixPos;
  /** Stems the caller knows are verbs; leans un- toward reversal. */
  knownVerbStems?: readonly string[];
  /** Stems the caller knows are adjectives; leans un- toward not. */
  knownAdjectiveStems?: readonly string[];
  /**
   * Caller sense tags by display form, e.g. { "un-": "reverse" }.
   * The writer's tagging of their own word settles a homographic
   * prefix; untagged senses stay open.
   */
  senseTags?: Readonly<Record<string, string>>;
}

export interface PrefixLayer {
  /** Display form as found, e.g. "im-", "self-". */
  display: string;
  /** Inventory canonical form when a variant was found, e.g. "in-". */
  canonicalDisplay: string;
  /** Surface letters as they appear in the word. */
  surface: string;
  fn: PrefixFunction;
  gloss: string;
  productivity: PrefixProductivity;
  stratum: PrefixStratum;
  stress: PrefixStress;
  orderClass: 1 | 2;
  attachesTo: readonly PrefixPos[];
  yields: PrefixPos | "same";
  /** Every job this spelling can do; length > 1 = homographic. */
  senses: readonly PrefixSense[];
  source: "catalog" | "caller" | "candidate" | "morphology";
  /** 0 = outermost (widest scope, read first). */
  position: number;
  /** The remainder this layer scopes over, as spelled. */
  scopeStem: string;
  /** True when a hyphen marks this layer's seam in the word. */
  hyphenated: boolean;
}

export interface PrefixAmbiguityReading {
  display: string;
  candidates: PrefixSense[];
  /**
   * The senseId caller knowledge points to, or null when spelling
   * is all we have and every sense stays open.
   */
  leaning: string | null;
  leaningReason?: string;
}

export type NegationKind =
  | "none"
  | "opposite-pole"
  | "classification"
  | "absence"
  | "negation-or-reversal"
  | "reversal"
  | "stacked";

export interface NegationScope {
  present: boolean;
  /** Negating displays found, outermost first. */
  displays: string[];
  kind: NegationKind;
  /**
   * Descriptive scope wording: what the negation scopes over and
   * what flavor of not it carries. Never a suggested swap.
   */
  wording: string;
  /**
   * Bracketing readings spelling leaves open when a suffix is
   * also present (un- + [break + -able] against [un- + break] +
   * -able). Empty when no bracketing question arises.
   */
  bracketings: string[];
}

export interface PrefixReading {
  word: string;
  /** Stem the reading groups under (break for unbreakable). */
  stem: string;
  /** What the outermost prefix attached to (breakable, mistakable). */
  immediateStem: string;
  /** "un- + break + -able"; the word itself when no prefix is claimed. */
  label: string;
  /** Layers outermost -> innermost. Empty when no prefix is claimed. */
  layers: PrefixLayer[];
  hasPrefix: boolean;
  /** Total prefix layers in the stack. */
  stackingDepth: number;
  outermost: PrefixLayer | null;
  innermost: PrefixLayer | null;
  /** "un->mis-", or "" when no prefix is claimed. */
  signature: string;
  /** Suffix displays the inherited reading found, inner -> outer. */
  suffixDisplays: string[];
  negation: NegationScope;
  transparency: PrefixTransparency;
  transparencyBasis:
    | "authored-table" | "attested" | "segmentation" | "occurrence"
    | "unresolved";
  transparencyNote?: string;
  ambiguities: PrefixAmbiguityReading[];
  /** Descriptive notes on stack order; never error language. */
  orderNotes: string[];
  confidence: MorphologyConfidence;
  /** True when no living prefix is claimed (uncle, understand). */
  opaque: boolean;
  /** True for listed irregular forms (children, went). */
  irregular: boolean;
  notes: string[];
}

const NEGATION_DISPLAYS = new Set(["un-", "non-", "in-", "a-", "dis-"]);
const SHORT_STEMS = new Set(["do", "be", "go", "up", "in", "on"]);
/** Stems left whole even under an outer prefix (ex-president). */
const INNER_STEM_GUARD = new Set(["president", "professor"]);
/**
 * Candidate prefixes wordFamilies leaves whole that may still be
 * read solid without an attested stem, at candidate confidence,
 * when the remainder is long enough to be a stem shape. Every
 * other extra prefix needs a hyphen or an attested stem, so
 * become, metal, panic, and minister stay whole.
 */
const STRONG_SOLID_EXTRA = new Set([
  "pseudo", "omni", "step", "grand", "quasi", "meta", "mal", "neo",
]);

function layerFromCatalog(
  display: string,
  surface: string,
  catalogEntry: PrefixCatalogEntry,
  caller: PrefixLexiconEntry | undefined,
  source: PrefixLayer["source"],
  scopeStem: string,
  hyphenated: boolean,
): PrefixLayer {
  return {
    display,
    canonicalDisplay: catalogEntry.display,
    surface,
    fn: caller?.fn ?? catalogEntry.fn,
    gloss: caller?.gloss ?? caller?.note ?? catalogEntry.gloss,
    productivity: caller?.productivity ?? catalogEntry.productivity,
    stratum: catalogEntry.stratum,
    stress: catalogEntry.stress,
    orderClass: catalogEntry.orderClass,
    attachesTo: catalogEntry.attachesTo,
    yields: catalogEntry.yields,
    senses: catalogEntry.senses,
    source: caller ? "caller" : source,
    position: 0,
    scopeStem,
    hyphenated,
  };
}

function layerFromCaller(
  caller: PrefixLexiconEntry,
  surface: string,
  scopeStem: string,
  hyphenated: boolean,
): PrefixLayer {
  const fn = caller.fn ?? "position-direction";
  const gloss = caller.gloss ?? caller.note ?? "a writer-tagged opening";
  return {
    display: caller.display,
    canonicalDisplay: caller.display,
    surface,
    fn,
    gloss,
    productivity: caller.productivity ?? "medium",
    stratum: "modern-coinage",
    stress: "unknown",
    orderClass: 2,
    attachesTo: ["various"],
    yields: "same",
    senses: [{ senseId: fn, fn, gloss, example: "" }],
    source: "caller",
    position: 0,
    scopeStem,
    hyphenated,
  };
}

function fallbackLayer(
  display: string,
  surface: string,
  gloss: string,
  scopeStem: string,
): PrefixLayer {
  return {
    display, canonicalDisplay: display, surface,
    fn: "position-direction", gloss, productivity: "medium",
    stratum: "mixed", stress: "unknown", orderClass: 2,
    attachesTo: ["various"], yields: "same",
    senses: [{ senseId: "position-direction", fn: "position-direction", gloss, example: "" }],
    source: "morphology", position: 0, scopeStem, hyphenated: false,
  };
}

interface ReadingContext {
  known: ReadonlySet<string>;
  callerByDisplay: ReadonlyMap<string, PrefixLexiconEntry>;
  options: PrefixOptions;
}

function leaningFor(
  layer: PrefixLayer,
  reading: { stem: string; immediateStem: string; suffixDisplays: string[] },
  ctx: ReadingContext,
): { leaning: string | null; reason?: string } {
  const tags = ctx.options.senseTags ?? {};
  const tag =
    tags[layer.display] ?? tags[layer.canonicalDisplay] ??
    tags[layer.canonicalDisplay.replace(/-$/, "")];
  if (tag && layer.senses.some((s) => s.senseId === tag)) {
    return { leaning: tag, reason: "the caller tags this opening with that sense" };
  }
  const verbs = new Set(cleanWordList(ctx.options.knownVerbStems ?? []));
  const adjectives = new Set(
    cleanWordList(ctx.options.knownAdjectiveStems ?? []),
  );
  const stemKnown = (set: ReadonlySet<string>) =>
    set.has(reading.immediateStem) || set.has(reading.stem);
  switch (layer.canonicalDisplay) {
    case "un-":
      if (stemKnown(verbs)) {
        return { leaning: "reverse", reason: `the caller lists “${reading.immediateStem}” as a verb, and un- on a verb usually reverses it` };
      }
      if (stemKnown(adjectives)) {
        return { leaning: "not", reason: `the caller lists “${reading.immediateStem}” as an adjective, and un- on an adjective usually negates it` };
      }
      if (reading.suffixDisplays.includes("-able")) {
        return { leaning: "not", reason: "un- scoping over an -able stem reads as not-able-to-be, not as a reversal" };
      }
      return { leaning: null };
    case "in-":
      if (ctx.options.partOfSpeech === "adjective") {
        return { leaning: "not", reason: "the caller tags the word as an adjective, where in- usually negates" };
      }
      if (ctx.options.partOfSpeech === "verb") {
        return { leaning: "into", reason: "the caller tags the word as a verb, where in- usually points inward" };
      }
      return { leaning: null };
    case "re-":
      if (layer.hyphenated) {
        return { leaning: "again", reason: "the hyphen marks a fresh again-reading against a settled solid word" };
      }
      return { leaning: null };
    case "ex-":
      if (layer.hyphenated) {
        return { leaning: "former", reason: "the hyphen is the former-status spelling (ex-president)" };
      }
      return { leaning: null };
    case "pro-":
      if (layer.hyphenated) {
        return { leaning: "in-favor", reason: "the hyphenated spelling carries the in-favor stance (pro-choice)" };
      }
      return { leaning: null };
    case "a-":
      if (stemKnown(adjectives)) {
        return { leaning: "without", reason: `the caller lists “${reading.immediateStem}” as an adjective, where a- usually marks absence` };
      }
      return { leaning: null };
    default:
      return { leaning: null };
  }
}

function negationScopeFor(
  layers: readonly PrefixLayer[],
  stem: string,
  suffixDisplays: readonly string[],
  ambiguities: readonly PrefixAmbiguityReading[],
): NegationScope {
  const negating = layers.filter((l) =>
    NEGATION_DISPLAYS.has(l.canonicalDisplay),
  );
  if (negating.length === 0) {
    return {
      present: false, displays: [], kind: "none",
      wording: "No negating prefix is claimed in this reading.",
      bracketings: [],
    };
  }
  const displays = negating.map((l) => l.display);
  const outer = negating[0];
  const scope = outer.scopeStem || stem;
  const leaning = ambiguities.find(
    (a) => a.display === outer.display,
  )?.leaning;
  let kind: NegationKind;
  let flavor: string;
  if (negating.length > 1) {
    kind = "stacked";
    flavor = `${displays.join(" and ")} stack: the outer negation scopes over the already-negated stem that follows it. Stacked negation is a scope reading, not arithmetic — the two do not simply cancel into a positive.`;
  } else if (outer.canonicalDisplay === "un-" && leaning === "reverse") {
    kind = "reversal";
    flavor = `un- here reverses the action in “${scope}” rather than negating a state: the doing is run backward.`;
  } else if (outer.canonicalDisplay === "un-" && leaning === null) {
    kind = "negation-or-reversal";
    flavor = `un- scopes over the whole of “${scope}”. Spelling alone does not say whether it negates a state (unhappy) or reverses an action (untie); the kind of stem decides.`;
  } else if (outer.canonicalDisplay === "un-") {
    kind = "opposite-pole";
    flavor = `un- scopes over the whole of “${scope}” and leans toward the opposite pole, not merely the absence of the quality.`;
  } else if (outer.canonicalDisplay === "non-") {
    kind = "classification";
    flavor = `non- scopes over the whole of “${scope}” and sorts it into the not-this class, without claiming an opposite quality.`;
  } else if (outer.canonicalDisplay === "in-") {
    kind = "absence";
    flavor = `${outer.display} scopes over the whole of “${scope}” in the older Latinate not- set, its spelling assimilated to the letter that follows. Fresh coinages in this slot usually reach for un- or non-; the flavor differs, neither is a correction.`;
  } else if (outer.canonicalDisplay === "a-") {
    kind = "absence";
    flavor = `${outer.display} scopes over the whole of “${scope}” and marks absence or lack, rather than an opposite pole.`;
  } else {
    kind = "opposite-pole";
    flavor = `dis- scopes over the whole of “${scope}”: the opposite of it, or apart from it — the stem and sentence settle which.`;
  }
  const bracketings: string[] = [];
  if (suffixDisplays.length > 0 && negating.length === 1) {
    const suffixText = suffixDisplays.join(" + ");
    bracketings.push(
      `${outer.display} + [${stem} + ${suffixText}] — negation scopes over the suffixed stem as a whole`,
      `[${outer.display} + ${stem}] + ${suffixText} — the suffix scopes over the negated stem`,
    );
  }
  const wording = bracketings.length > 0
    ? `${flavor} With ${suffixDisplays.join(", ")} also present, spelling leaves two bracketings open; readers usually take the first for -able words (unbreakable: not able to be broken).`
    : flavor;
  return { present: true, displays, kind, wording, bracketings };
}

function finishReading(
  partial: Omit<
    PrefixReading,
    | "hasPrefix" | "stackingDepth" | "outermost" | "innermost"
    | "signature" | "negation" | "ambiguities" | "orderNotes"
  >,
  ctx: ReadingContext,
): PrefixReading {
  const layers = partial.layers.map((layer, i) => ({ ...layer, position: i }));
  const ambiguities: PrefixAmbiguityReading[] = [];
  for (const layer of layers) {
    if (layer.senses.length <= 1) continue;
    const { leaning, reason } = leaningFor(
      layer,
      {
        stem: partial.stem,
        immediateStem: partial.immediateStem,
        suffixDisplays: partial.suffixDisplays,
      },
      ctx,
    );
    ambiguities.push({
      display: layer.display,
      candidates: [...layer.senses],
      leaning,
      ...(reason ? { leaningReason: reason } : {}),
    });
  }
  const orderNotes: string[] = [];
  for (let i = 1; i < layers.length; i += 1) {
    const outer = layers[i - 1];
    const inner = layers[i];
    if (outer.orderClass < inner.orderClass) {
      orderNotes.push(
        `${outer.display} (layer ${outer.orderClass}) scopes over ${inner.display} (layer ${inner.orderClass}); the usual tendency puts outer, scope-taking prefixes outside bound inner ones, with known exceptions. A tendency, not a rule.`,
      );
    }
  }
  if (layers.length >= 3) {
    orderNotes.push(
      `A ${layers.length}-layer stack: each prefix scopes over everything to its right.`,
    );
  }
  if (layers.some((l) => l.hyphenated) && layers.some((l) => !l.hyphenated)) {
    orderNotes.push(
      "Hyphenated and solid seams sit in one stack; the hyphen marks the seam its writer wanted visible.",
    );
  }
  return {
    ...partial,
    layers,
    hasPrefix: layers.length > 0,
    stackingDepth: layers.length,
    outermost: layers[0] ?? null,
    innermost: layers[layers.length - 1] ?? null,
    signature: layers.map((l) => l.canonicalDisplay).join(">"),
    negation: negationScopeFor(
      layers, partial.stem, partial.suffixDisplays, ambiguities,
    ),
    ambiguities,
    orderNotes,
  };
}

function transparencyFor(
  word: string,
  layers: readonly PrefixLayer[],
  stem: string,
  immediateStem: string,
  suffixDisplays: readonly string[],
  confidence: MorphologyConfidence,
  opaque: boolean,
  ctx: ReadingContext,
): Pick<PrefixReading, "transparency" | "transparencyBasis" | "transparencyNote"> {
  const listed = TRANSPARENCY_BY_WORD.get(word);
  if (listed) {
    return {
      transparency: listed.transparency,
      transparencyBasis: "authored-table",
      transparencyNote: `${listed.parts}: ${listed.note}`,
    };
  }
  if (layers.length === 0) {
    return opaque
      ? { transparency: "opaque", transparencyBasis: "authored-table",
          transparencyNote: "Left whole: the apparent opening is not a living, separable prefix in this word." }
      : { transparency: "not-applicable", transparencyBasis: "occurrence",
          transparencyNote: "No prefix is claimed, so there is no prefix-plus-stem composition to read." };
  }
  if (ctx.known.has(immediateStem) || ctx.known.has(stem)) {
    return { transparency: "transparent", transparencyBasis: "attested",
      transparencyNote: `The stem “${ctx.known.has(immediateStem) ? immediateStem : stem}” is attested in the caller's list, so the parts can be read against a known word.` };
  }
  if (confidence === "high") {
    return { transparency: "transparent", transparencyBasis: "segmentation" };
  }
  if (confidence === "low") {
    return { transparency: "unresolved", transparencyBasis: "unresolved",
      transparencyNote: "A bound or unattested stem is involved, so whether the parts add up cannot be settled from spelling." };
  }
  const outer = layers[0];
  const stemShapeOk =
    stem.length >= 4 || suffixDisplays.length > 0 || SHORT_STEMS.has(stem);
  if (
    stemShapeOk &&
    outer.orderClass === 2 &&
    (outer.productivity === "high" || outer.productivity === "medium")
  ) {
    return { transparency: "transparent", transparencyBasis: "segmentation",
      transparencyNote: "A productive outer prefix on a stem-shaped remainder; a candidate reading, offered as such." };
  }
  return { transparency: "unresolved", transparencyBasis: "unresolved",
    transparencyNote: "The remainder is not attested as a stem here, so transparency is left open rather than guessed." };
}

/**
 * Extra-prefix check: an opening wordFamilies leaves whole (or a
 * caller-tagged opening) at the front of a solid word. Returns
 * the layer and the remainder when a hyphen-free reading is
 * earned — attested remainder, or a strong-solid prefix on a
 * stem-shaped remainder — and null otherwise.
 */
function extraSolidPrefix(
  word: string,
  ctx: ReadingContext,
): { layer: PrefixLayer; rest: string } | null {
  const found: { layer: PrefixLayer; rest: string; score: number }[] = [];
  const consider = (
    bare: string,
    make: (rest: string) => PrefixLayer,
    strong: boolean,
  ) => {
    if (!word.startsWith(bare)) return;
    const rest = word.slice(bare.length);
    if (rest.length < 3 || !/[aeiouy]/.test(rest)) return;
    if (PREFIX_OPAQUE_SET.has(word) || OPAQUE_SET.has(word)) return;
    const attested = ctx.known.has(rest);
    if (!attested && !(strong && rest.length >= 4)) return;
    const score = (attested ? 100 : 0) + bare.length * 2;
    found.push({ layer: make(rest), rest, score });
  };
  for (const catalogEntry of PREFIX_CATALOG) {
    const forms = [catalogEntry.display, ...catalogEntry.variants];
    for (const form of forms) {
      const bare = form.slice(0, -1);
      consider(
        bare,
        (rest) => layerFromCatalog(
          form, bare, catalogEntry,
          ctx.callerByDisplay.get(catalogEntry.display),
          "candidate", rest, false,
        ),
        STRONG_SOLID_EXTRA.has(catalogEntry.id),
      );
    }
  }
  for (const caller of ctx.callerByDisplay.values()) {
    if (prefixCatalogEntry(caller.display)) continue;
    const bare = caller.display.slice(0, -1);
    consider(bare, (rest) => layerFromCaller(caller, bare, rest, false), false);
  }
  found.sort((a, b) => b.score - a.score);
  const best = found[0];
  return best ? { layer: best.layer, rest: best.rest } : null;
}

function analyzeWithContext(
  word: string,
  ctx: ReadingContext,
  depth: number,
): PrefixReading {
  const empty = (
    notes: string[],
    confidence: MorphologyConfidence,
    opaque: boolean,
    irregular = false,
    stem = word,
  ): PrefixReading => finishReading({
    word, stem, immediateStem: stem,
    label: word, layers: [], suffixDisplays: [],
    ...transparencyFor(word, [], stem, stem, [], confidence, opaque, ctx),
    confidence, opaque, irregular, notes,
  }, ctx);

  if (!word) {
    return finishReading({
      word: "", stem: "", immediateStem: "", label: "", layers: [],
      suffixDisplays: [], transparency: "not-applicable",
      transparencyBasis: "unresolved", confidence: "low",
      opaque: true, irregular: false, notes: ["Nothing to analyze."],
    }, ctx);
  }
  if (PREFIX_OPAQUE_SET.has(word) && depth === 0) {
    return empty([
      "Left whole: the apparent opening is not a living, separable prefix in this word.",
    ], "high", true);
  }
  if (INNER_STEM_GUARD.has(word) && depth > 0) {
    return empty([
      "Left whole under its outer prefix: the apparent inner opening is not claimed here.",
    ], "medium", true);
  }

  // Hyphenated seam: the hyphen itself shows where the opening
  // ends (self-aware, re-sign, great-grandmother). The head must
  // be a catalog or caller opening; well-known and follow-up are
  // compounds, not prefixes, and stay whole here.
  const hyphenAt = word.indexOf("-");
  if (hyphenAt > 0 && depth < 4) {
    const head = word.slice(0, hyphenAt);
    const rest = word.slice(hyphenAt + 1);
    const display = normalizePrefixDisplay(head);
    const catalogEntry = prefixCatalogEntry(display);
    const caller = ctx.callerByDisplay.get(display) ??
      (catalogEntry ? ctx.callerByDisplay.get(catalogEntry.display) : undefined);
    if ((catalogEntry || caller) && rest.length >= 2 && /^[a-z][a-z'-]*$/.test(rest)) {
      const inner = analyzeWithContext(rest, ctx, depth + 1);
      const layer = catalogEntry
        ? layerFromCatalog(display, head, catalogEntry, caller, "catalog", rest, true)
        : layerFromCaller(caller!, head, rest, true);
      const layers = [layer, ...inner.layers];
      const notes = [
        ...inner.notes,
        `The hyphen marks the ${display} seam; the solid spelling, where it exists, is the same word in another house style.`,
      ];
      return finishReading({
        word,
        stem: inner.stem,
        immediateStem: rest,
        label: [...layers.map((l) => l.display), inner.stem, ...inner.suffixDisplays].join(" + "),
        layers,
        suffixDisplays: inner.suffixDisplays,
        ...transparencyFor(
          word, layers, inner.stem, rest, inner.suffixDisplays,
          inner.confidence === "low" ? "medium" : inner.confidence,
          false, ctx,
        ),
        confidence: inner.confidence === "low" ? "medium" : "high",
        opaque: false,
        irregular: false,
        notes,
      }, ctx);
    }
  }

  // Solid extra prefix wordFamilies leaves whole, earned by an
  // attested remainder or a strong-solid opening. Only when it
  // outscopes what wordFamilies would claim: a longer opening, or
  // wordFamilies claiming nothing. (antipara- keeps anti- outer;
  // pseudounhappy earns pseudo- over un-.)
  if (/^[a-z]+$/.test(word) && depth < 4 && !OPAQUE_SET.has(word)) {
    const extra = extraSolidPrefix(word, ctx);
    if (extra) {
      const morphology = analyzeWordMorphology(word, {
        knownWords: [...ctx.known],
      });
      const wfOuter = morphology.prefixes[0];
      const wfBare = wfOuter ? wfOuter.text.length : 0;
      if (extra.layer.surface.length > wfBare) {
        const inner = analyzeWithContext(extra.rest, ctx, depth + 1);
        const layers = [extra.layer, ...inner.layers];
        const attested = ctx.known.has(extra.rest);
        const confidence: MorphologyConfidence =
          attested && inner.confidence !== "low" ? "medium" : "low";
        return finishReading({
          word,
          stem: inner.stem,
          immediateStem: extra.rest,
          label: [...layers.map((l) => l.display), inner.stem, ...inner.suffixDisplays].join(" + "),
          layers,
          suffixDisplays: inner.suffixDisplays,
          ...transparencyFor(
            word, layers, inner.stem, extra.rest, inner.suffixDisplays,
            confidence, false, ctx,
          ),
          confidence,
          opaque: false,
          irregular: false,
          notes: [
            ...inner.notes,
            attested
              ? `${extra.layer.display} is a candidate reading here: wordFamilies leaves it whole, and the attested stem “${extra.rest}” earns the seam.`
              : `${extra.layer.display} is a candidate reading here: wordFamilies leaves it whole, and the stem-shaped remainder earns a low-confidence seam.`,
          ],
        }, ctx);
      }
    }
  }

  // The inherited reading: wordFamilies segmentation, with its
  // opaque guards, confidence, and irregular forms.
  const morphology = analyzeWordMorphology(word, {
    knownWords: [...ctx.known],
  });
  const notes = [...morphology.notes];
  if (morphology.irregular) {
    return finishReading({
      word, stem: morphology.root, immediateStem: morphology.root,
      label: `${word} → ${morphology.root} (irregular form)`,
      layers: [], suffixDisplays: [],
      transparency: "not-applicable", transparencyBasis: "authored-table",
      transparencyNote: "An irregular form: no prefix surface to read.",
      confidence: morphology.confidence, opaque: false, irregular: true,
      notes: [
        ...notes,
        "An irregular form: the grammar is carried by the whole word, not by a prefix spelling can read.",
      ],
    }, ctx);
  }
  const suffixDisplays = morphology.suffixes.flatMap((s) =>
    s.display.includes(" + ") ? s.display.split(" + ") : [s.display],
  );
  const layers: PrefixLayer[] = [];
  let remainder = word.replace(/-/g, "");
  for (const segment of morphology.prefixes) {
    const catalogEntry = prefixCatalogEntry(segment.display);
    const caller =
      ctx.callerByDisplay.get(normalizePrefixDisplay(segment.display)) ??
      (catalogEntry ? ctx.callerByDisplay.get(catalogEntry.display) : undefined);
    const scopeStem = remainder.startsWith(segment.text)
      ? remainder.slice(segment.text.length)
      : morphology.root;
    layers.push(
      catalogEntry
        ? layerFromCatalog(
            segment.display, segment.text, catalogEntry, caller,
            "catalog", scopeStem, false,
          )
        : fallbackLayer(segment.display, segment.text, segment.gloss, scopeStem),
    );
    remainder = scopeStem;
  }
  const stem = morphology.root;
  const immediateStem = layers.length > 0 ? layers[0].scopeStem : stem;
  const opaque = morphology.opaque && layers.length === 0;
  const homograph = HOMOGRAPH_WORD_BY_WORD.get(word);
  if (homograph) {
    notes.push(
      `One spelling, two readings: ${homograph.readings.map((r) => `${r.segmentation} (${r.gloss})`).join("; ")}. ${homograph.note}`,
    );
  }
  return finishReading({
    word, stem, immediateStem,
    label: layers.length > 0
      ? [...layers.map((l) => l.display), stem, ...suffixDisplays].join(" + ")
      : word,
    layers,
    suffixDisplays,
    ...transparencyFor(
      word, layers, stem, immediateStem, suffixDisplays,
      morphology.confidence, opaque, ctx,
    ),
    confidence: morphology.confidence,
    opaque,
    irregular: false,
    notes,
  }, ctx);
}

/**
 * Read one word's prefix stack: layers outermost -> innermost
 * with inventory depth, scope stems, homographic senses and
 * leanings, negation scope wording, and transparency.
 * Segmentation is inherited from wordFamilies where it reads the
 * word; openings it leaves whole are added as candidates under
 * the hyphen/attestation rules. Descriptive only — never a
 * correctness judgment, never a suggested replacement.
 */
export function analyzePrefixes(
  input: string,
  options: PrefixOptions = {},
): PrefixReading {
  const word = normalizeWord(input).replace(/’/g, "'");
  const ctx: ReadingContext = {
    known: new Set(cleanWordList(options.knownWords ?? [])),
    callerByDisplay: new Map(
      sanitizePrefixLexicon(options.lexicon ?? []).map((e) => [e.display, e]),
    ),
    options,
  };
  return analyzeWithContext(word, ctx, 0);
}

/** Stack signature for grouping: "un->mis-", or "" if none. */
export function prefixSignature(
  word: string,
  options: PrefixOptions = {},
): string {
  return analyzePrefixes(word, options).signature;
}

/** Ambiguity readings for one word, senses and leanings. */
export function prefixAmbiguities(
  word: string,
  options: PrefixOptions = {},
): PrefixAmbiguityReading[] {
  return analyzePrefixes(word, options).ambiguities;
}

/** Negation scope wording for a word or an existing reading. */
export function describeNegationScope(
  wordOrReading: string | PrefixReading,
  options: PrefixOptions = {},
): NegationScope {
  return typeof wordOrReading === "string"
    ? analyzePrefixes(wordOrReading, options).negation
    : wordOrReading.negation;
}

/** One descriptive sentence about a word's prefix stack. */
export function describePrefixReading(reading: PrefixReading): string {
  if (!reading.word) return "Nothing to describe.";
  if (reading.irregular) {
    return `“${reading.word}” is an irregular form of “${reading.stem}”: its grammar rides on the whole word, not on a prefix.`;
  }
  if (!reading.hasPrefix) {
    return `“${reading.word}” carries no prefix this reading claims; it stands as its own stem. That describes present-day spelling, not the word's history.`;
  }
  const parts = reading.layers
    .map((l) => `${l.display} (${l.gloss})`)
    .join(", scoping over ");
  const open = reading.ambiguities
    .filter((a) => a.leaning === null)
    .map((a) => a.display);
  const ambiguity = open.length
    ? ` Spelling leaves ${open.join(", ")} open between senses; the stem and sentence decide.`
    : "";
  const negation = reading.negation.present
    ? ` ${reading.negation.wording}`
    : "";
  return `“${reading.word}” reads as ${parts}, over “${reading.stem}” — ${reading.confidence} confidence as a spelling-based reading, not an etymology or a correctness judgment.${ambiguity}${negation}`;
}

// ---------------------------------------------------------------------------
// Building, grouping, and productivity in a word list
// ---------------------------------------------------------------------------

export interface SuggestPrefixFormsOptions {
  /** What the stem is; prefixes that do not attach to it are skipped. */
  stemPos?: PrefixPos;
  /** Only prefixes with these primary functions. Default: all. */
  functions?: readonly PrefixFunction[];
  /** Least productive prefix to offer. Default "medium". */
  minProductivity?: PrefixProductivity;
  /** Words the caller knows; a built form in the list is attested. */
  knownWords?: readonly string[];
  limit?: number;
}

export interface PrefixFormCandidate {
  /** Candidate built form (spelling predicted, existence unclaimed). */
  form: string;
  /** The other common spelling of the seam, when both live. */
  alternateForm?: string;
  display: string;
  fn: PrefixFunction;
  gloss: string;
  yields: PrefixPos | "same";
  productivity: PrefixProductivity;
  adjustment: PrefixSpellingKind;
  /** True only when the caller's word list contains the form. */
  attested: boolean;
  note: string;
}

const PRODUCTIVITY_RANK: Record<PrefixProductivity, number> = {
  high: 3, medium: 2, low: 1, closed: 0,
};

/**
 * Candidate forms a stem could build with productive prefixes:
 * happy -> unhappy, non-happy-shaped spellings, self-happy
 * candidates. Candidates only: existence is claimed solely for
 * forms the caller's own word list attests, and a coined form is
 * a craft choice, not an error this module flags. Nothing here
 * is a suggested replacement for a word the writer already has.
 */
export function suggestPrefixForms(
  stemInput: string,
  options: SuggestPrefixFormsOptions = {},
): PrefixFormCandidate[] {
  const stem = normalizeWord(stemInput);
  if (!/^[a-z]+$/.test(stem)) return [];
  const known = new Set(cleanWordList(options.knownWords ?? []));
  const minRank = PRODUCTIVITY_RANK[options.minProductivity ?? "medium"];
  const functions = options.functions
    ? new Set<PrefixFunction>(options.functions)
    : null;
  const candidates: PrefixFormCandidate[] = [];
  for (const catalogEntry of PREFIX_CATALOG) {
    if (PRODUCTIVITY_RANK[catalogEntry.productivity] < minRank) continue;
    if (functions && !functions.has(catalogEntry.fn)) continue;
    if (
      options.stemPos &&
      !catalogEntry.attachesTo.includes(options.stemPos) &&
      !catalogEntry.attachesTo.includes("various")
    ) {
      continue;
    }
    const prediction = predictPrefixSpelling(catalogEntry.display, stem);
    if (!prediction) continue;
    candidates.push({
      form: prediction.form,
      ...(prediction.alternateForm
        ? { alternateForm: prediction.alternateForm }
        : {}),
      display: catalogEntry.display,
      fn: catalogEntry.fn,
      gloss: catalogEntry.gloss,
      yields: catalogEntry.yields,
      productivity: catalogEntry.productivity,
      adjustment: prediction.adjustment,
      attested: known.has(prediction.form) ||
        (prediction.alternateForm !== undefined &&
          known.has(prediction.alternateForm)),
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

export interface PrefixWordGroup {
  /** Outermost prefix the group shares, canonical display. */
  display: string;
  fn: PrefixFunction;
  words: string[];
}

/**
 * Group a word list by outermost prefix (unhappy and untie under
 * un-, impossible under in-). Words with no claimed prefix are
 * left out; the list itself attests stems.
 */
export function groupWordsByPrefix(
  words: readonly string[],
  options: PrefixOptions = {},
): PrefixWordGroup[] {
  const cleaned = cleanWordList(words);
  const knownWords = options.knownWords ?? cleaned;
  const groups = new Map<string, PrefixWordGroup>();
  for (const word of cleaned) {
    const reading = analyzePrefixes(word, { ...options, knownWords });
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

export interface PrefixMatesOptions extends PrefixOptions {
  /**
   * "outermost": same first prefix. "signature": same whole
   * stack. "any": share at least one layer. Default "outermost".
   */
  match?: "outermost" | "signature" | "any";
  limit?: number;
}

/** Words in a list that share prefix structure with the query word. */
export function findPrefixMates(
  word: string,
  words: readonly string[],
  options: PrefixMatesOptions = {},
): string[] {
  const cleaned = cleanWordList(words);
  const knownWords = options.knownWords ?? cleaned;
  const query = analyzePrefixes(word, { ...options, knownWords });
  if (!query.hasPrefix) return [];
  const match = options.match ?? "outermost";
  const queryDisplays = new Set(query.layers.map((l) => l.canonicalDisplay));
  const mates: string[] = [];
  for (const candidate of cleaned) {
    if (candidate === query.word) continue;
    const reading = analyzePrefixes(candidate, { ...options, knownWords });
    if (!reading.hasPrefix) continue;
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

/**
 * How a prefix is behaving inside one word list, counted from
 * the list itself: a prefix spread across many different stems
 * is a living pattern in that vocabulary; one repeated on a
 * single stem is an echo of one word family. Descriptive counts,
 * not a verdict on the prefix or the list.
 */
export interface PrefixListProductivity {
  display: string;
  fn: PrefixFunction;
  /** The inventory's typical productivity, for contrast. */
  catalogProductivity: PrefixProductivity;
  /** Distinct listed words carrying this prefix at any layer. */
  typeCount: number;
  /** Distinct stems it attaches to in the list (scope stems). */
  distinctStems: number;
  /** Stems it attaches to, alphabetical, capped at 50. */
  stems: string[];
  /** Listed words carrying it, alphabetical, capped at 50. */
  words: string[];
  /**
   * "broad": five or more distinct stems. "narrow": two to four.
   * "single": one stem only. A description of this list, not of
   * English.
   */
  spread: "broad" | "narrow" | "single";
}

/**
 * Prefix productivity inside a word list. The list attests its
 * own stems, so crossroad beside road earns cross- a count.
 * Sorted by distinct stems, then types, then display.
 */
export function prefixProductivityInList(
  words: readonly string[],
  options: PrefixOptions = {},
): PrefixListProductivity[] {
  const cleaned = cleanWordList(words);
  const knownWords = options.knownWords ?? cleaned;
  interface Bucket {
    fn: PrefixFunction;
    catalogProductivity: PrefixProductivity;
    words: Set<string>;
    stems: Set<string>;
  }
  const buckets = new Map<string, Bucket>();
  for (const word of cleaned) {
    const reading = analyzePrefixes(word, { ...options, knownWords });
    for (const layer of reading.layers) {
      const bucket = buckets.get(layer.canonicalDisplay) ?? {
        fn: layer.fn,
        catalogProductivity: layer.productivity,
        words: new Set<string>(),
        stems: new Set<string>(),
      };
      bucket.words.add(word);
      bucket.stems.add(layer.scopeStem);
      buckets.set(layer.canonicalDisplay, bucket);
    }
  }
  return [...buckets.entries()]
    .map(([display, bucket]) => ({
      display,
      fn: bucket.fn,
      catalogProductivity: bucket.catalogProductivity,
      typeCount: bucket.words.size,
      distinctStems: bucket.stems.size,
      stems: [...bucket.stems].sort().slice(0, 50),
      words: [...bucket.words].sort().slice(0, 50),
      spread: (bucket.stems.size >= 5
        ? "broad"
        : bucket.stems.size >= 2
          ? "narrow"
          : "single") as PrefixListProductivity["spread"],
    }))
    .sort(
      (a, b) =>
        b.distinctStems - a.distinctStems ||
        b.typeCount - a.typeCount ||
        a.display.localeCompare(b.display),
    );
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

export interface PrefixToken {
  text: string;
  normalized: string;
  start: number;
  end: number;
  lineIndex: number;
}

/**
 * Word tokens with offsets. Hyphenated forms stay whole
 * (self-aware, re-sign) because the hyphen is prefix evidence;
 * possessives stay whole too (writer's).
 */
export function tokenizePrefixText(text: string): PrefixToken[] {
  const tokens: PrefixToken[] = [];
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
  const pattern = /[A-Za-z]+(?:[-'’][A-Za-z]+)*/g;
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

export interface PrefixProfileOptions extends PrefixOptions {
  /** Evidence list cap (max 1000). Default 200; counts never capped. */
  maxEvidence?: number;
  /** Word cap for one analysis. Default 60000. */
  maxWords?: number;
  smallSampleWords?: number;
}

export interface PrefixCount {
  value: string;
  count: number;
  per100Words: number | null;
  /** Share of prefixed tokens (or layers, where stated), 0..1. */
  share: number | null;
}

export interface PrefixEvidence {
  word: string;
  text: string;
  start: number;
  end: number;
  lineIndex: number;
  signature: string;
  outermostDisplay: string;
  outermostFunction: PrefixFunction;
  stackingDepth: number;
}

export interface PrefixPassageProductivity {
  display: string;
  /** Tokens carrying this prefix at any layer. */
  tokenCount: number;
  /** Distinct words carrying it. */
  typeCount: number;
  /** Distinct stems it attaches to in this passage. */
  distinctStems: number;
  catalogProductivity: PrefixProductivity;
  spread: "broad" | "narrow" | "single";
}

export interface PrefixProfile {
  wordCount: number;
  uniqueWords: number;
  sampleStatus: "empty" | "small-sample" | "sample";
  truncatedByWordCap: boolean;
  /** Tokens carrying at least one claimed prefix layer. */
  prefixedTokenCount: number;
  prefixedShare: number | null;
  /** Tokens left whole as opaque (uncle, understand, pretend). */
  opaqueTokenCount: number;
  irregularTokenCount: number;
  /** Tokens with an unresolved homographic sense (un-, in-, re-). */
  ambiguousTokenCount: number;
  /** Tokens whose outermost seam is hyphenated (self-aware). */
  hyphenatedTokenCount: number;
  /** Tokens carrying a negating prefix, by scope kind. */
  negationTokenCount: number;
  negationPer100Words: number | null;
  byNegationKind: PrefixCount[];
  /** Layer counts by canonical prefix; a stack counts per layer. */
  byPrefix: PrefixCount[];
  /** Layer counts by primary function; a stack counts per layer. */
  byFunction: PrefixCount[];
  /** Token counts by outermost function; each token counts once. */
  byOutermostFunction: PrefixCount[];
  byProductivity: PrefixCount[];
  byStratum: PrefixCount[];
  byTransparency: PrefixCount[];
  /** Stack depth distribution over prefixed tokens: "1","2","3+". */
  stackingDistribution: PrefixCount[];
  meanStackingDepth: number | null;
  maxStackingDepth: number;
  /** Most frequent prefix by layers; null on a tie or none. */
  mostFrequentPrefix: string | null;
  /**
   * Productivity inside this passage: tokens, types, and
   * distinct stems per prefix, broadest spread first.
   */
  productivity: PrefixPassageProductivity[];
  evidence: PrefixEvidence[];
  evidenceTruncated: boolean;
  summary: string[];
  caveats: string[];
}

function countsFrom(
  tally: Map<string, number>,
  wordCount: number,
  shareBase: number,
): PrefixCount[] {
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
 * Profile a passage's prefix texture: how much of it is prefixed,
 * which openings and functions recur, how deep stacks run, how
 * negation is flavored, and how broadly each prefix spreads
 * across stems. Counted signals with evidence spans; no verdict,
 * no replacements. The passage's own vocabulary attests stems
 * (crossroad reads against road when both appear), merged with
 * any caller knownWords.
 */
export function analyzePrefixProfile(
  text: string,
  options: PrefixProfileOptions = {},
): PrefixProfile {
  const maxWords =
    options.maxWords !== undefined && Number.isFinite(options.maxWords)
      ? Math.max(0, Math.floor(options.maxWords))
      : DEFAULT_MAX_WORDS;
  const allTokens = tokenizePrefixText(text);
  const truncatedByWordCap = allTokens.length > maxWords;
  const tokens = truncatedByWordCap ? allTokens.slice(0, maxWords) : allTokens;
  const wordCount = tokens.length;
  const vocabulary = cleanWordList([
    ...tokens.map((t) => t.normalized),
    ...tokens.flatMap((t) => t.normalized.split("-")),
    ...(options.knownWords ?? []),
  ]);
  const readingOptions: PrefixOptions = {
    ...options,
    knownWords: vocabulary,
  };
  const cache = new Map<string, PrefixReading>();
  const readingFor = (word: string): PrefixReading => {
    const cached = cache.get(word);
    if (cached) return cached;
    const reading = analyzePrefixes(word, readingOptions);
    cache.set(word, reading);
    return reading;
  };

  let prefixed = 0;
  let opaque = 0;
  let irregular = 0;
  let ambiguous = 0;
  let hyphenated = 0;
  let negationTokens = 0;
  let depthSum = 0;
  let maxDepth = 0;
  let layerTotal = 0;
  const byPrefix = new Map<string, number>();
  const byFunction = new Map<string, number>();
  const byOutermost = new Map<string, number>();
  const byProductivity = new Map<string, number>();
  const byStratum = new Map<string, number>();
  const byTransparency = new Map<string, number>();
  const byNegationKind = new Map<string, number>();
  const stacking = new Map<string, number>();
  const bump = (map: Map<string, number>, key: string) =>
    map.set(key, (map.get(key) ?? 0) + 1);
  interface ProdBucket {
    tokens: number;
    types: Set<string>;
    stems: Set<string>;
    catalogProductivity: PrefixProductivity;
  }
  const prodBuckets = new Map<string, ProdBucket>();
  const maxEvidence = clampLimit(options.maxEvidence, DEFAULT_MAX_EVIDENCE);
  const evidence: PrefixEvidence[] = [];

  for (const token of tokens) {
    const reading = readingFor(token.normalized);
    if (reading.irregular) irregular += 1;
    if (reading.opaque) opaque += 1;
    if (reading.ambiguities.some((a) => a.leaning === null)) ambiguous += 1;
    bump(byTransparency, reading.transparency);
    if (reading.negation.present) {
      negationTokens += 1;
      bump(byNegationKind, reading.negation.kind);
    }
    if (!reading.hasPrefix || !reading.outermost) continue;
    prefixed += 1;
    if (reading.outermost.hyphenated) hyphenated += 1;
    depthSum += reading.stackingDepth;
    maxDepth = Math.max(maxDepth, reading.stackingDepth);
    bump(stacking, reading.stackingDepth >= 3 ? "3+" : String(reading.stackingDepth));
    bump(byOutermost, reading.outermost.fn);
    for (const layer of reading.layers) {
      layerTotal += 1;
      bump(byPrefix, layer.canonicalDisplay);
      bump(byFunction, layer.fn);
      bump(byProductivity, layer.productivity);
      bump(byStratum, layer.stratum);
      const bucket = prodBuckets.get(layer.canonicalDisplay) ?? {
        tokens: 0,
        types: new Set<string>(),
        stems: new Set<string>(),
        catalogProductivity: layer.productivity,
      };
      bucket.tokens += 1;
      bucket.types.add(token.normalized);
      bucket.stems.add(layer.scopeStem);
      prodBuckets.set(layer.canonicalDisplay, bucket);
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

  const prefixCounts = countsFrom(byPrefix, wordCount, layerTotal);
  const mostFrequentPrefix =
    prefixCounts.length > 0 &&
    (prefixCounts.length === 1 || prefixCounts[0].count > prefixCounts[1].count)
      ? prefixCounts[0].value
      : null;
  const per100 = (n: number): number | null =>
    wordCount === 0 ? null : Math.round((n / wordCount) * 1000) / 10;
  const smallSampleWords = options.smallSampleWords ?? DEFAULT_SMALL_SAMPLE_WORDS;
  const sampleStatus: PrefixProfile["sampleStatus"] =
    wordCount === 0 ? "empty" : wordCount < smallSampleWords ? "small-sample" : "sample";
  const productivity: PrefixPassageProductivity[] = [...prodBuckets.entries()]
    .map(([display, bucket]) => ({
      display,
      tokenCount: bucket.tokens,
      typeCount: bucket.types.size,
      distinctStems: bucket.stems.size,
      catalogProductivity: bucket.catalogProductivity,
      spread: (bucket.stems.size >= 5
        ? "broad"
        : bucket.stems.size >= 2
          ? "narrow"
          : "single") as PrefixPassageProductivity["spread"],
    }))
    .sort(
      (a, b) =>
        b.distinctStems - a.distinctStems ||
        b.tokenCount - a.tokenCount ||
        a.display.localeCompare(b.display),
    );

  const summary: string[] = [];
  if (wordCount === 0) {
    summary.push("No words to profile.");
  } else if (prefixed === 0) {
    summary.push(
      `None of the ${wordCount} words carries a prefix this reading claims; the passage stands on bare stems and irregular forms.`,
    );
  } else {
    summary.push(
      `${prefixed} of ${wordCount} words (${Math.round((prefixed / wordCount) * 100)}%) carry a claimed prefix.`,
    );
    if (mostFrequentPrefix) {
      summary.push(`The most frequent opening is ${mostFrequentPrefix}.`);
    }
    const topFunction = countsFrom(byOutermost, wordCount, prefixed)[0];
    if (topFunction) {
      const info = PREFIX_FUNCTION_INFO.find((f) => f.fn === topFunction.value);
      summary.push(
        `Outermost prefixes most often do ${info?.label.toLowerCase() ?? topFunction.value} work (${topFunction.count} words).`,
      );
    }
    if (negationTokens > 0) {
      summary.push(
        `${negationTokens} words carry a negating prefix; the scope kinds are counted in byNegationKind, flavors described rather than ranked.`,
      );
    }
    const broad = productivity.find((p) => p.spread === "broad");
    if (broad) {
      summary.push(
        `${broad.display} spreads across ${broad.distinctStems} different stems in this passage, a living pattern here rather than one repeated word.`,
      );
    }
    if (maxDepth >= 2) {
      summary.push(
        `Stacks run up to ${maxDepth} layers deep; mean depth among prefixed words is ${round2(depthSum / prefixed)}.`,
      );
    }
  }
  const caveats = [
    "Prefix readings are candidates from present-day spelling, not etymology and not a correctness judgment; opaque words (uncle, understand, pretend) are left whole on purpose.",
    "Homographic prefixes (un- not/reverse, in- not/into, re- again/back) are counted under their primary function with open senses tallied separately, unless caller knowledge leans them; productivity, stratum, and stress are tendencies of a prefix, not facts about a word.",
    "No prefix texture is better than another: negation-heavy, degree-heavy, and bare-stem passages each serve different writing, and no opening here is suggested as a swap for another.",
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
    prefixedTokenCount: prefixed,
    prefixedShare: wordCount === 0 ? null : prefixed / wordCount,
    opaqueTokenCount: opaque,
    irregularTokenCount: irregular,
    ambiguousTokenCount: ambiguous,
    hyphenatedTokenCount: hyphenated,
    negationTokenCount: negationTokens,
    negationPer100Words: per100(negationTokens),
    byNegationKind: countsFrom(byNegationKind, wordCount, negationTokens),
    byPrefix: prefixCounts,
    byFunction: countsFrom(byFunction, wordCount, layerTotal),
    byOutermostFunction: countsFrom(byOutermost, wordCount, prefixed),
    byProductivity: countsFrom(byProductivity, wordCount, layerTotal),
    byStratum: countsFrom(byStratum, wordCount, layerTotal),
    byTransparency: countsFrom(byTransparency, wordCount, wordCount),
    stackingDistribution: countsFrom(stacking, wordCount, prefixed),
    meanStackingDepth: prefixed === 0 ? null : round2(depthSum / prefixed),
    maxStackingDepth: maxDepth,
    mostFrequentPrefix,
    productivity,
    evidence,
    evidenceTruncated: prefixed > evidence.length,
    summary,
    caveats,
  };
}

// ---------------------------------------------------------------------------
// Comparison and segments
// ---------------------------------------------------------------------------

export interface PrefixProfileDelta {
  value: string;
  aPercent: number;
  bPercent: number;
  /** b minus a, percentage points, one decimal. */
  deltaPoints: number;
}

export interface PrefixProfileComparison {
  /** Outermost-function share deltas (share of prefixed tokens). */
  functionDeltas: PrefixProfileDelta[];
  /** Prefix share deltas (share of layers). */
  prefixDeltas: PrefixProfileDelta[];
  prefixedShareDeltaPoints: number | null;
  meanDepthDelta: number | null;
  summary: string;
}

function deltas(
  a: readonly PrefixCount[],
  b: readonly PrefixCount[],
): PrefixProfileDelta[] {
  const values = new Set([...a.map((c) => c.value), ...b.map((c) => c.value)]);
  const percent = (counts: readonly PrefixCount[], value: string) => {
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
export function comparePrefixProfiles(
  a: PrefixProfile,
  b: PrefixProfile,
): PrefixProfileComparison {
  const functionDeltas = deltas(a.byOutermostFunction, b.byOutermostFunction);
  const prefixDeltas = deltas(a.byPrefix, b.byPrefix);
  const prefixedShareDeltaPoints =
    a.prefixedShare === null || b.prefixedShare === null
      ? null
      : Math.round((b.prefixedShare - a.prefixedShare) * 1000) / 10;
  const meanDepthDelta =
    a.meanStackingDepth === null || b.meanStackingDepth === null
      ? null
      : round2(b.meanStackingDepth - a.meanStackingDepth);
  const biggest = functionDeltas.find((d) => d.deltaPoints !== 0);
  const summary = biggest
    ? `The largest outermost-function shift is ${biggest.value} (${biggest.deltaPoints > 0 ? "+" : ""}${biggest.deltaPoints} points of prefixed words). A texture difference, not a verdict on either passage.`
    : "No outermost-function shift between the two profiles; their prefix texture reads the same at this grain.";
  return {
    functionDeltas, prefixDeltas,
    prefixedShareDeltaPoints, meanDepthDelta, summary,
  };
}

/** Compare two passages directly. */
export function comparePrefixTexts(
  a: string,
  b: string,
  options: PrefixProfileOptions = {},
): PrefixProfileComparison {
  return comparePrefixProfiles(
    analyzePrefixProfile(a, options),
    analyzePrefixProfile(b, options),
  );
}

export interface PrefixSegmentInput {
  label: string;
  text: string;
}

export interface PrefixSegmentProfile {
  label: string;
  profile: PrefixProfile;
  /** Prefixes found in this segment and no other, alphabetical. */
  distinctivePrefixes: string[];
}

export interface PrefixSegmentShift {
  fromLabel: string;
  toLabel: string;
  /** Function with the largest share move, or null when flat. */
  biggestFunctionShift: PrefixProfileDelta | null;
  prefixedShareDeltaPoints: number | null;
}

export interface PrefixSegmentsResult {
  segments: PrefixSegmentProfile[];
  /** Prefixes appearing in at least two segments, with their labels. */
  sharedPrefixes: { display: string; labels: string[] }[];
  shifts: PrefixSegmentShift[];
  caveats: string[];
}

/** Validate untrusted segment input; caps at 50 segments. */
export function sanitizePrefixSegments(raw: unknown): PrefixSegmentInput[] {
  if (!Array.isArray(raw)) return [];
  const segments: PrefixSegmentInput[] = [];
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
 * scene/letter) and describe how prefix texture shifts between
 * neighbours. Mixing textures across segments is code-switching
 * craft, described here rather than faulted.
 */
export function analyzePrefixSegments(
  rawSegments: readonly PrefixSegmentInput[],
  options: PrefixProfileOptions = {},
): PrefixSegmentsResult {
  const inputs = sanitizePrefixSegments(rawSegments);
  const profiles = inputs.map((segment) => ({
    label: segment.label,
    profile: analyzePrefixProfile(segment.text, options),
  }));
  const labelsByPrefix = new Map<string, string[]>();
  for (const { label, profile } of profiles) {
    for (const count of profile.byPrefix) {
      const labels = labelsByPrefix.get(count.value) ?? [];
      labels.push(label);
      labelsByPrefix.set(count.value, labels);
    }
  }
  const segments: PrefixSegmentProfile[] = profiles.map(({ label, profile }) => ({
    label,
    profile,
    distinctivePrefixes: profile.byPrefix
      .map((c) => c.value)
      .filter((value) => (labelsByPrefix.get(value)?.length ?? 0) === 1)
      .sort(),
  }));
  const sharedPrefixes = [...labelsByPrefix.entries()]
    .filter(([, labels]) => labels.length >= 2)
    .map(([display, labels]) => ({ display, labels }))
    .sort((a, b) => b.labels.length - a.labels.length || a.display.localeCompare(b.display));
  const shifts: PrefixSegmentShift[] = [];
  for (let i = 1; i < profiles.length; i += 1) {
    const comparison = comparePrefixProfiles(
      profiles[i - 1].profile,
      profiles[i].profile,
    );
    shifts.push({
      fromLabel: profiles[i - 1].label,
      toLabel: profiles[i].label,
      biggestFunctionShift:
        comparison.functionDeltas.find((d) => d.deltaPoints !== 0) ?? null,
      prefixedShareDeltaPoints: comparison.prefixedShareDeltaPoints,
    });
  }
  return {
    segments,
    sharedPrefixes,
    shifts,
    caveats: [
      "Segment textures are described side by side; a shift between verse and chorus or narrator and character is code-switching craft, not an inconsistency to fix.",
      "Small segments swing on a few words; shares from short segments are texture hints, not measurements.",
    ],
  };
}
