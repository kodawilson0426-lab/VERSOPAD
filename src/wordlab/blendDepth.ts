// VersoPad blend depth (wave 25, lane 7) — blend /
// portmanteau depth for the Word Lab. Original logic and
// hand-authored tables; no external assets, datasets, or
// copied dictionary text.
//
// Division of labor: ./etymologyDepth.ts owns word history,
// including "blend" as one formation kind among many;
// ./compoundDepth.ts owns joins whose parts survive whole
// (notebook, ice cream, steampunk); ./rootDepth.ts and
// ./suffixDepth.ts own cores and endings, including the
// present-day reading of suffixoids such as -gate and
// -aholic; ./wordFamilies.ts segments affixes. This module
// does not re-tell word history, does not re-segment
// affixes, and does not claim a both-parts-intact join as a
// blend. It adds the blend reading a writer works with in
// present-day terms:
//
//   - source recovery: the two (rarely three) source words a
//     blend was spliced from (brunch = breakfast + lunch),
//     the fragment kept from each (br + unch), the material
//     dropped, and where each fragment sat in its source
//     (prefix, suffix, full word, infix, or respelt);
//   - splice geometry: both sources clipped (smog),
//     first intact (webinar), second intact (blog),
//     overlap, where shared letters do double duty
//     (slanguage = slang + language sharing "lang"), or a
//     triple splice (turducken). A both-intact join is
//     named as the compound boundary, not a blend;
//   - recoverability: whether a present-day reader can
//     still hear the sources inside the result (hangry:
//     yes; blog, modem: the sources have gone quiet).
//     A reading aid for coinage, never a rank — opaque
//     blends are ordinary established words;
//   - headedness, field, register, currency, and name
//     kind: whether the whole is a kind of one source
//     (a motel is a hotel), of both (a liger), or of
//     neither (a workaholic is a person); where blends
//     cluster (food, media, technology, brands); how they
//     read (neutral, informal, humorous, technical,
//     commercial, pejorative, literary); and whether a
//     name is a common word, a brand, a proper name, or a
//     fictional coinage;
//   - splinters: fragments that escaped their first blend
//     and now build families (-aholic, -cation, -preneur,
//     -pocalypse, -ware, -quel). suffixDepth.ts owns the
//     ending reading; this module records the blend each
//     splinter escaped from and the family it built;
//   - lookalikes: words whose letters invite a blend
//     reading that is not one — intact compounds
//     (software), acronyms (laser), derivations (selfie),
//     borrowings (emoji, which is not emotion + icon),
//     anagrams and reversals (spandex, Evian), folk
//     acronyms (posh), and disputed splices (stan). They
//     are named and left whole;
//   - coinage: mechanical splice candidates from two
//     source words the writer supplies, ordered by source
//     recoverability signals (kept share, balance, spelling
//     pronounceability), with collisions against the
//     tables named. The builder orders spellings; it does
//     not judge the coinage, check meaning or trademarks,
//     or suggest source words;
//   - blend texture in a passage: density, splice /
//     recoverability / field / register mix, recurring
//     sources and splinters, and family echo where a
//     source or splinter returns in a different blend
//     nearby (workaholic after shopaholic).
//
// Descriptive, never prescriptive: an opaque blend is not
// a failed transparent one, a humorous coinage is not
// lesser than a technical one, and a passage dense with
// blends is not better or worse than a sparse one. This
// module produces no quality verdict and no suggested
// replacements; the coinage builder only splices sources
// the writer already chose.
//
// Honesty rules, mirroring compoundDepth.ts /
// etymologyDepth.ts / suffixDepth.ts:
// - Spelling alone never proves a blend. A word is read as
//   a blend only when an authored table or the caller
//   lists its sources. With a caller word list, a splice
//   whose sources are both attested standing alone is a
//   candidate, not a finding: attested sources can still
//   be coincidence, because short fragments match many
//   words. Every candidate found is reported (up to the
//   caller's limit), so ambiguity is visible instead of
//   resolved by fiat. Without attestation a word stays
//   unresolved.
// - Candidate search is opt-in wherever it could run over
//   a whole passage or word list (profile, grouping): it
//   is combinatorial and its coincidence rate is high, so
//   the caller supplies knownWords — or explicitly asks
//   for the passage / list itself to attest — before any
//   candidate is counted. Profiles state their candidate
//   and unresolved shares either way.
// - Headedness, recoverability, field, and register are
//   not read off spelling. A candidate reports them
//   unresolved; only a table or the caller states them.
//   Pronunciation is likewise never guessed: the coinage
//   builder's pronounceability signals are spelling
//   heuristics and say so.
// - Authored tables are finite and single-source, with
//   stated confidence where a splice is arguable or
//   disputed (muppet, chortle, squiggle). Absence means
//   "not in this table", never that a word is not a blend.
//   Brand entries describe a name's build; listing one is
//   not a trademark clearance for a new coinage.
// - The caller's own blend lexicon wins over every table
//   and candidate word for word: the writer's tagging of
//   their own coinages is the authority, respellings
//   included.
//
// Scope: English surface forms. Pure functions only: no
// storage, no DOM, no clock, no randomness.
// PRIVACY: same limit as codex.ts — callers must not compute
// or store blend profiles for locked private documents.

import { clampLimit, cleanWordList, normalizeWord } from "./modes";

// ---------------------------------------------------------------------------
// Vocabulary of the model
// ---------------------------------------------------------------------------

/** Built-in tables are hand-authored guidance; usage moves. */
export const BLEND_TABLES_VERSION = "blend-depth-1";
export const BLEND_TABLES_REVIEW_DUE = "2027-06-29";

/**
 * Whether the unit reads as a blend at all. "candidate" is
 * the attested-splice case: both sources stand alone in
 * the caller's list and their fragments rebuild the word,
 * which makes the splice worth showing and still possibly
 * coincidence.
 */
export type BlendStatus =
  | "blend"
  | "candidate"
  | "not-blend"
  | "unresolved";

export const BLEND_STATUSES: readonly BlendStatus[] = [
  "blend", "candidate", "not-blend", "unresolved",
];

/**
 * The splice geometry: what survived of each source.
 * "both-intact" is the compound boundary (software,
 * steampunk) — named so a coinage or caller tagging can
 * be described honestly, never claimed as a blend here.
 * "not-applicable" for a unit left whole; "unresolved"
 * when nothing supplied settles the geometry.
 */
export type BlendSpliceKind =
  | "both-clipped"
  | "first-intact"
  | "second-intact"
  | "overlap"
  | "triple"
  | "both-intact"
  | "not-applicable"
  | "unresolved";

export const BLEND_SPLICE_KINDS: readonly BlendSpliceKind[] = [
  "both-clipped", "first-intact", "second-intact", "overlap",
  "triple", "both-intact", "not-applicable", "unresolved",
];

export interface BlendSpliceInfo {
  kind: BlendSpliceKind;
  label: string;
  description: string;
}

export const BLEND_SPLICE_INFO: readonly BlendSpliceInfo[] = [
  { kind: "both-clipped", label: "Both clipped", description: "Material is lost from both sources (brunch from breakfast + lunch, smog from smoke + fog, sitcom from situation + comedy). The classic portmanteau shape, and the hardest to unpack without a table, because neither source survives whole." },
  { kind: "first-intact", label: "First intact", description: "The first source survives whole and the second is clipped (webinar, workaholic, staycation, fanfic). The intact first source anchors the reading; the clipped tail often becomes a splinter that builds a family (-aholic, -cation)." },
  { kind: "second-intact", label: "Second intact", description: "The second source survives whole and the first is clipped to a stub (blog from web + log, frenemy, hangry, emoticon). The whole second source carries the category; the stub does the distinguishing work." },
  { kind: "overlap", label: "Overlap", description: "Shared letters do double duty for both sources (slanguage = slang + language sharing lang, sexpert sharing ex, anecdotage sharing dot). The seam disappears into the shared stretch, which is why overlap blends read as single coined words rather than joins." },
  { kind: "triple", label: "Triple splice", description: "Three sources spliced into one word (turducken from turkey + duck + chicken, Nabisco from National + Biscuit + Company). Rare outside food and brand names, where the list itself is the point." },
  { kind: "both-intact", label: "Both intact (compound boundary)", description: "Both parts survive whole (software, steampunk, hashtag). That is a compound, however blend-like the family feels; compoundDepth.ts owns the reading. Named here so the boundary is visible instead of blurred." },
  { kind: "not-applicable", label: "Not applicable", description: "No blend is claimed, so there is no splice geometry to name (emoji left whole, laser the acronym)." },
  { kind: "unresolved", label: "Unresolved", description: "Nothing supplied — no table entry, no caller tagging, no attested splice — settles the geometry, so the question is left open rather than guessed from spelling." },
];

/**
 * Whether the sources can still be heard inside the
 * result by a present-day reader. A reading aid for
 * coinage, never a rank: opaque blends (blog, modem, bit)
 * are among the most established words in the language.
 */
export type BlendRecoverability =
  | "transparent"
  | "semi-transparent"
  | "opaque"
  | "not-applicable"
  | "unresolved";

export const BLEND_RECOVERABILITIES: readonly BlendRecoverability[] = [
  "transparent", "semi-transparent", "opaque", "not-applicable",
  "unresolved",
];

export interface BlendRecoverabilityInfo {
  recoverability: BlendRecoverability;
  label: string;
  description: string;
}

export const BLEND_RECOVERABILITY_INFO: readonly BlendRecoverabilityInfo[] = [
  { recoverability: "transparent", label: "Transparent", description: "Both sources are recoverable on first meeting (hangry, staycation, mocktail, snowpocalypse). A fresh coinage usually wants this: the reader unpacks it without a gloss and the joke or category lands at once." },
  { recoverability: "semi-transparent", label: "Semi-transparent", description: "One source is clear and the other is a hint, or both are hints (brunch, motel, webinar, podcast). The word reads whole in use and unpacks on reflection — where most established blends live." },
  { recoverability: "opaque", label: "Opaque", description: "The sources have gone quiet (blog, modem, bit, quasar, chortle). The blend is read as a simple word, which is success, not failure: nobody needs web + log to write a blog." },
  { recoverability: "not-applicable", label: "Not applicable", description: "No blend is claimed, so there are no sources to recover." },
  { recoverability: "unresolved", label: "Unresolved", description: "A candidate splice or an unresolved word: recoverability is a reader judgment that spelling cannot settle, so it stays open until a table or the caller states it." },
];

/** Where the head sits among the sources. */
export type BlendHeadPosition =
  | "initial"
  | "medial"
  | "final"
  | "none"
  | "both"
  | "not-applicable"
  | "unresolved";

export const BLEND_HEAD_POSITIONS: readonly BlendHeadPosition[] = [
  "initial", "medial", "final", "none", "both", "not-applicable",
  "unresolved",
];

/** The field a blend clusters in; a filing aid, not a rank. */
export type BlendField =
  | "everyday"
  | "food"
  | "technology"
  | "media"
  | "science-nature"
  | "commerce"
  | "society"
  | "humor-slang"
  | "transport"
  | "not-applicable"
  | "unresolved";

export const BLEND_FIELDS: readonly BlendField[] = [
  "everyday", "food", "technology", "media", "science-nature",
  "commerce", "society", "humor-slang", "transport",
  "not-applicable", "unresolved",
];

export interface BlendFieldInfo {
  field: BlendField;
  label: string;
  description: string;
}

export const BLEND_FIELD_INFO: readonly BlendFieldInfo[] = [
  { field: "everyday", label: "Everyday life", description: "Home, leisure, and daily routine (staycation, glamping, babymoon, maskne). Everyday blends name a new slot in the week or the house, the way brunch named a meal slot." },
  { field: "food", label: "Food and drink", description: "Dishes, drinks, and eating styles (spork, cronut, turducken, flexitarian, mocktail). Food is the most playful blend field: menus reward a name that unpacks itself." },
  { field: "technology", label: "Technology", description: "Computing, devices, and networks (blog, webinar, malware, fintech, metaverse). Technology blends often start transparent and go opaque as the device becomes ordinary." },
  { field: "media", label: "Media and entertainment", description: "Genres, formats, and fandom (sitcom, romcom, mockumentary, podcast, cosplay, prequel). Media blends name a format hybrid, and the hybrid is usually the selling point." },
  { field: "science-nature", label: "Science and nature", description: "Animals, weather, and laboratory coinages (liger, smog, genome, pulsar, prion). Science blends are deliberate coinages, filed here whether the namer was a biologist or a breeder." },
  { field: "commerce", label: "Commerce and brands", description: "Companies, products, and work (Instagram, Netflix, mompreneur, shopaholic, laundromat). Brand blends compress a pitch into a name; describing the build is not a trademark clearance." },
  { field: "society", label: "Society and identity", description: "People, generations, and social labels (frenemy, sheeple, zoomer, kidult, incel). Society blends often carry a judgment, which the register field records rather than endorses." },
  { field: "humor-slang", label: "Humor and slang", description: "Coinages whose point is the laugh or the in-group signal (hangry, snaccident, fantabulous, ginormous). Humor blends live or die on instant recoverability." },
  { field: "transport", label: "Transport and travel", description: "Vehicles, roads, and lodging on the move (motel, chunnel, motorcade, condotel, carpocalypse). The automobile invented a building type and the blend named it." },
  { field: "not-applicable", label: "Not applicable", description: "No blend is claimed, so there is no field to file it in." },
  { field: "unresolved", label: "Unresolved", description: "A candidate splice or unresolved word: field is a meaning judgment, not read off spelling." },
];

/** How a blend reads in use; recorded, never endorsed. */
export type BlendRegister =
  | "neutral"
  | "informal"
  | "humorous"
  | "technical"
  | "commercial"
  | "pejorative"
  | "literary"
  | "not-applicable"
  | "unresolved";

export const BLEND_REGISTERS: readonly BlendRegister[] = [
  "neutral", "informal", "humorous", "technical", "commercial",
  "pejorative", "literary", "not-applicable", "unresolved",
];

export interface BlendRegisterInfo {
  register: BlendRegister;
  label: string;
  description: string;
}

export const BLEND_REGISTER_INFO: readonly BlendRegisterInfo[] = [
  { register: "neutral", label: "Neutral", description: "Ordinary vocabulary with no wink left in it (brunch, motel, webinar, email). Most successful blends end here, whatever their birth register was." },
  { register: "informal", label: "Informal", description: "Relaxed, conversational coinages (chillax, froyo, bromance, kidult). Informal is a setting, not a defect; the same word in a grant proposal is a costume choice." },
  { register: "humorous", label: "Humorous", description: "The laugh is part of the meaning (snowpocalypse, turducken, snaccident, fantabulous). Humorous blends ask to be unpacked; an opaque joke blend has missed its own point." },
  { register: "technical", label: "Technical", description: "Deliberate coinages for a field (genome, pulsar, malware, syndemic, avionics). Technical blends compress a definition; specialists unpack them, everyone else reads them whole." },
  { register: "commercial", label: "Commercial", description: "Names built to sell (Instagram, Groupon, cronut, laundromat). Commercial blends answer to trademark law as well as to readers, which this module does not check." },
  { register: "pejorative", label: "Pejorative", description: "Labels that judge their target (mansplain, sheeple, frankenfood, incel, wantrepreneur). Recorded so a writer knows the charge a word carries, never as this module's own verdict." },
  { register: "literary", label: "Literary", description: "Coinages from writing that entered the language (chortle, galumph, slithy, mimsy, tragicomedy, anecdotage). Literary blends carry their author's gloss with them, sometimes for centuries." },
  { register: "not-applicable", label: "Not applicable", description: "No blend is claimed, so there is no blend register to record." },
  { register: "unresolved", label: "Unresolved", description: "A candidate splice or unresolved word: register is a use judgment, not read off spelling." },
];

/** Whether a blend is current, new, or fading. */
export type BlendCurrency =
  | "established"
  | "contemporary"
  | "dated"
  | "not-applicable"
  | "unresolved";

export const BLEND_CURRENCIES: readonly BlendCurrency[] = [
  "established", "contemporary", "dated", "not-applicable",
  "unresolved",
];

/** What kind of name the blend is. */
export type BlendNameKind =
  | "common"
  | "brand"
  | "proper-name"
  | "fictional"
  | "not-applicable"
  | "unresolved";

export const BLEND_NAME_KINDS: readonly BlendNameKind[] = [
  "common", "brand", "proper-name", "fictional",
  "not-applicable", "unresolved",
];

/** Where a blend reading came from; caller knowledge wins. */
export type BlendBasis =
  | "caller"
  | "authored-table"
  | "attested-splice"
  | "lookalike-table"
  | "unresolved";

/**
 * Where a kept fragment sat inside its source. "respelt"
 * covers fragments whose letters changed on the way in
 * (pix in pixel, flix in Netflix, thy in slithy): the
 * splice is real and the spelling was adjusted, which the
 * reading names instead of hiding.
 */
export type BlendFragmentPosition =
  | "prefix"
  | "suffix"
  | "full"
  | "infix"
  | "respelt"
  | "unresolved";

export const BLEND_FRAGMENT_POSITIONS: readonly BlendFragmentPosition[] = [
  "prefix", "suffix", "full", "infix", "respelt", "unresolved",
];

/** The job a single source does inside the blend. */
export type BlendMemberRole =
  | "head"
  | "co-head"
  | "modifier"
  | "unresolved";

export type BlendConfidence = "high" | "medium" | "low";

// ---------------------------------------------------------------------------
// Authored blend examples
// ---------------------------------------------------------------------------

export interface BlendEntry {
  /** The blend as written, normalized ("brunch", "sci-fi"). */
  word: string;
  /** Source words in splice order (two, rarely three). */
  sources: readonly string[];
  /**
   * Fragment kept from each source, in order. The kept
   * fragments rebuild the word: joined plainly, or with
   * `overlapLetters` shared letters counted once. The test
   * suite enforces the rebuild, so a listed splice is a
   * checkable claim.
   */
  kept: readonly string[];
  /** Shared letters doing double duty; 0 unless overlap. */
  overlapLetters: number;
  spliceKind: Exclude<
    BlendSpliceKind, "both-intact" | "not-applicable" | "unresolved"
  >;
  recoverability: Exclude<
    BlendRecoverability, "not-applicable" | "unresolved"
  >;
  /** Index of the head source; null when the head is outside. */
  headIndex: number | null;
  /** True when every source is a co-head (liger, brunch). */
  coHead: boolean;
  field: Exclude<BlendField, "not-applicable" | "unresolved">;
  register: Exclude<BlendRegister, "not-applicable" | "unresolved">;
  currency: Exclude<BlendCurrency, "not-applicable" | "unresolved">;
  nameKind: Exclude<BlendNameKind, "not-applicable" | "unresolved">;
  /** Splinter this blend carries or launched ("-aholic"). */
  splinter?: string;
  note: string;
  /** 0..1. Lower where the splice is arguable or disputed. */
  confidence: number;
}

interface BlendExtras {
  splinter?: string;
  nameKind?: BlendEntry["nameKind"];
  overlap?: number;
}

// [word, sources, kept, headIndex, field, register, currency,
//  recoverability, note, confidence, extras?] — headIndex -1:
// head outside; -2: every source is a co-head. Splice kind is
// derived from sources, kept fragments, and overlap, never
// stored separately, so the table cannot disagree with the
// geometry it lists.
type BlendRow = readonly [
  word: string,
  sources: readonly string[],
  kept: readonly string[],
  headIndex: number,
  field: BlendEntry["field"],
  register: BlendEntry["register"],
  currency: BlendEntry["currency"],
  recoverability: BlendEntry["recoverability"],
  note: string,
  confidence: number,
  extras?: BlendExtras,
];

function spliceKindOf(
  sources: readonly string[],
  kept: readonly string[],
  overlapLetters: number,
): BlendSpliceKind {
  if (sources.length >= 3) return "triple";
  if (overlapLetters > 0) return "overlap";
  if (sources.length !== 2 || kept.length !== 2) return "unresolved";
  const firstIntact = kept[0] === sources[0];
  const secondIntact = kept[1] === sources[1];
  if (firstIntact && secondIntact) return "both-intact";
  if (firstIntact) return "first-intact";
  if (secondIntact) return "second-intact";
  return "both-clipped";
}

const BLEND_ROWS: readonly BlendRow[] = [
  // Classic both-clipped and everyday coinages.
  ["brunch", ["breakfast", "lunch"], ["br", "unch"], -2, "food", "neutral", "established", "semi-transparent", "The blend that named a meal slot into existence. Br- only hints at breakfast; -unch carries lunch almost whole.", 0.95],
  ["smog", ["smoke", "fog"], ["sm", "og"], -2, "science-nature", "neutral", "established", "semi-transparent", "Coined for city air that is neither smoke nor fog alone. Both stubs still hint at their sources.", 0.95],
  ["motel", ["motor", "hotel"], ["mo", "tel"], 1, "transport", "neutral", "established", "semi-transparent", "A hotel for motorists: the automobile invented the building type and the blend named it. Head is hotel.", 0.95, { splinter: "-tel" }],
  ["spork", ["spoon", "fork"], ["sp", "ork"], -2, "food", "neutral", "established", "semi-transparent", "A utensil exactly as compromised as the word. Neither source wins, in the splice or at the table.", 0.95],
  ["chunnel", ["channel", "tunnel"], ["ch", "unnel"], 1, "transport", "neutral", "established", "semi-transparent", "The Channel Tunnel's nickname turned common noun. Ch- hints at channel; -unnel is tunnel with its head clipped.", 0.9],
  ["glamping", ["glamorous", "camping"], ["gl", "amping"], 1, "everyday", "informal", "contemporary", "semi-transparent", "Glamorous camping. Gl- does the glamour work in two letters; the head is still camping.", 0.9],
  ["staycation", ["stay", "vacation"], ["stay", "cation"], 1, "everyday", "informal", "established", "transparent", "Staying home on vacation. Stay survives whole and -cation escaped to build a family (daycation, workcation).", 0.95, { splinter: "-cation" }],
  ["workcation", ["work", "vacation"], ["work", "cation"], 1, "everyday", "informal", "contemporary", "transparent", "Working from a vacation place. The -cation splinter at work; also spelled workation.", 0.9, { splinter: "-cation" }],
  ["daycation", ["day", "vacation"], ["day", "cation"], 1, "everyday", "informal", "contemporary", "transparent", "A one-day vacation. Day intact, -cation clipped from vacation.", 0.9, { splinter: "-cation" }],
  ["solocation", ["solo", "vacation"], ["solo", "cation"], 1, "everyday", "informal", "contemporary", "semi-transparent", "A vacation taken alone. Solo whole, -cation doing the vacation work.", 0.85, { splinter: "-cation" }],
  ["babymoon", ["baby", "honeymoon"], ["baby", "moon"], 1, "society", "informal", "contemporary", "transparent", "A trip taken before a baby arrives, on the honeymoon pattern. -moon escaped as a splinter (minimoon, familymoon).", 0.9, { splinter: "-moon" }],
  ["minimoon", ["mini", "honeymoon"], ["mini", "moon"], 1, "society", "informal", "contemporary", "transparent", "A short honeymoon. Mini intact, honeymoon clipped to its moon.", 0.9, { splinter: "-moon" }],
  ["frenemy", ["friend", "enemy"], ["fr", "enemy"], -2, "society", "informal", "established", "transparent", "A friend who is also a rival. Enemy survives whole and fr- keeps friend in the room.", 0.95],
  ["hangry", ["hungry", "angry"], ["h", "angry"], -2, "humor-slang", "humorous", "contemporary", "transparent", "Hungry and therefore angry. One letter of hungry is enough because angry carries the feeling.", 0.95],
  ["chillax", ["chill", "relax"], ["chill", "ax"], -2, "humor-slang", "informal", "contemporary", "transparent", "Chill and relax at once. Chill whole, relax clipped to its tail.", 0.9],
  ["bromance", ["brother", "romance"], ["bro", "mance"], -2, "society", "informal", "contemporary", "semi-transparent", "A close male friendship, framed as romance. Bro- and -mance each hint; neither source is whole.", 0.9],
  ["mansplain", ["man", "explain"], ["man", "splain"], 1, "society", "pejorative", "contemporary", "semi-transparent", "Explaining condescendingly, with the explainer's gender named. -splain escaped as a splinter for other explainers.", 0.9, { splinter: "-splain" }],
  ["sheeple", ["sheep", "people"], ["sheep", "le"], -1, "society", "pejorative", "contemporary", "semi-transparent", "People read as sheep. Sheep whole, people clipped to -le; the head is the people judged, outside both sources.", 0.9],
  ["snowpocalypse", ["snow", "apocalypse"], ["snow", "pocalypse"], 1, "science-nature", "humorous", "contemporary", "transparent", "A snowstorm framed as the end of the world. -pocalypse is a splinter for weather hyperbole.", 0.9, { splinter: "-pocalypse" }],
  ["snowmageddon", ["snow", "armageddon"], ["snow", "mageddon"], 1, "science-nature", "humorous", "contemporary", "transparent", "The same storm on the Armageddon pattern. -mageddon escaped beside -pocalypse; writers pick their apocalypse.", 0.9, { splinter: "-mageddon" }],
  ["carpocalypse", ["car", "apocalypse"], ["car", "pocalypse"], 1, "transport", "humorous", "contemporary", "transparent", "Traffic framed as apocalypse. Car intact, -pocalypse splinter.", 0.85, { splinter: "-pocalypse" }],
  ["frankenfood", ["frankenstein", "food"], ["franken", "food"], 1, "food", "pejorative", "contemporary", "transparent", "Genetically modified food, framed as a monster. Franken- escaped as a splinter (frankenstorm, frankenfish).", 0.9, { splinter: "franken-" }],
  ["frankenstorm", ["frankenstein", "storm"], ["franken", "storm"], 1, "science-nature", "informal", "contemporary", "transparent", "A storm assembled from parts, on the frankenfood pattern. Head is storm.", 0.85, { splinter: "franken-" }],
  ["maskne", ["mask", "acne"], ["mask", "ne"], 1, "everyday", "informal", "contemporary", "semi-transparent", "Acne from wearing a mask. Mask whole, acne clipped to -ne.", 0.85],
  ["nonversation", ["nonsense", "conversation"], ["non", "versation"], 1, "humor-slang", "humorous", "contemporary", "semi-transparent", "A conversation that says nothing. Non- hints at nonsense; -versation carries conversation.", 0.85],
  ["snaccident", ["snack", "accident"], ["sna", "ccident"], 1, "humor-slang", "humorous", "contemporary", "semi-transparent", "Eating a snack by accident, allegedly. Sna- plus -ccident, with the double c as the seam scar.", 0.85],
  ["procrastibaking", ["procrastinate", "baking"], ["procrasti", "baking"], 1, "humor-slang", "humorous", "contemporary", "semi-transparent", "Baking instead of doing the thing. Baking whole; procrastinate clipped to procrasti-.", 0.85],
  // Food and drink.
  ["mocktail", ["mock", "cocktail"], ["mock", "tail"], 1, "food", "neutral", "contemporary", "transparent", "A cocktail without alcohol. Mock whole, cocktail clipped to its tail.", 0.95],
  ["froyo", ["frozen", "yogurt"], ["fro", "yo"], 1, "food", "informal", "contemporary", "semi-transparent", "Frozen yogurt, both sources clipped to their openings. A prefix-prefix splice that reads as a nickname.", 0.9],
  ["cronut", ["croissant", "doughnut"], ["cro", "nut"], -2, "food", "commercial", "contemporary", "semi-transparent", "A croissant-doughnut pastry, trademarked at birth. Cro- plus -nut; brand blends answer to trademark as well as taste.", 0.9, { nameKind: "brand" }],
  ["cruffin", ["croissant", "muffin"], ["cr", "uffin"], -2, "food", "informal", "contemporary", "semi-transparent", "A croissant-muffin. Two letters of croissant are enough beside -uffin.", 0.85],
  ["turducken", ["turkey", "duck", "chicken"], ["tur", "duck", "en"], -2, "food", "humorous", "established", "semi-transparent", "A chicken in a duck in a turkey, and the word nests the same way: tur- + duck whole + -en. The triple splice as recipe.", 0.95],
  ["tofurkey", ["tofu", "turkey"], ["tof", "urkey"], 1, "food", "informal", "contemporary", "semi-transparent", "A tofu turkey substitute. Tof- plus -urkey; the head is the bird being imitated.", 0.9],
  ["sushirrito", ["sushi", "burrito"], ["sushi", "rrito"], 1, "food", "informal", "contemporary", "semi-transparent", "Sushi in burrito form. Sushi whole, burrito clipped to -rrito.", 0.85],
  ["cheeseburger", ["cheese", "hamburger"], ["cheese", "burger"], 1, "food", "neutral", "established", "transparent", "Cheese on a hamburger. Hamburger itself is Hamburg + -er; -burger escaped as the splinter that now builds the family.", 0.9, { splinter: "-burger" }],
  ["spife", ["spoon", "knife"], ["sp", "ife"], -2, "food", "humorous", "contemporary", "semi-transparent", "A spoon-knife, on the spork pattern. Utensil blends keep arriving because the drawer keeps asking.", 0.8],
  ["knork", ["knife", "fork"], ["kn", "ork"], -2, "food", "humorous", "contemporary", "semi-transparent", "A knife-fork. Kn- keeps the silent k visible, which the pronunciation does not.", 0.8],
  ["chork", ["chopsticks", "fork"], ["ch", "ork"], 1, "food", "humorous", "contemporary", "semi-transparent", "Chopsticks joined to a fork. Ch- hints, -ork carries fork.", 0.8],
  ["lupper", ["lunch", "supper"], ["l", "upper"], -2, "food", "humorous", "contemporary", "semi-transparent", "A meal between lunch and supper, on the brunch pattern. One letter of lunch beside -upper.", 0.8],
  ["brinner", ["breakfast", "dinner"], ["br", "inner"], -2, "food", "humorous", "contemporary", "semi-transparent", "Breakfast food at dinner. Br- again, this time spliced to -inner.", 0.85],
  ["flexitarian", ["flexible", "vegetarian"], ["flexi", "tarian"], -1, "food", "neutral", "contemporary", "semi-transparent", "Mostly vegetarian, flexibly. -tarian escaped from vegetarian as a splinter for eating identities.", 0.9, { splinter: "-tarian" }],
  ["pescatarian", ["pesce", "vegetarian"], ["pesca", "tarian"], -1, "food", "neutral", "established", "semi-transparent", "Vegetarian plus fish, from Italian pesce respelt pesca- before -tarian. The respelling is named, not hidden.", 0.85, { splinter: "-tarian" }],
  ["freegan", ["free", "vegan"], ["free", "gan"], -1, "society", "informal", "contemporary", "semi-transparent", "Eating only what is free or discarded, on the vegan pattern. Free whole, vegan clipped to -gan.", 0.85, { splinter: "-gan" }],
  ["beegan", ["bee", "vegan"], ["bee", "gan"], -1, "food", "informal", "contemporary", "semi-transparent", "Vegan except for honey. Bee whole beside the -gan splinter.", 0.8, { splinter: "-gan" }],
  ["reducetarian", ["reduce", "vegetarian"], ["reduce", "tarian"], -1, "food", "neutral", "contemporary", "semi-transparent", "Reducing meat rather than refusing it. Reduce whole, -tarian splinter.", 0.85, { splinter: "-tarian" }],
  ["tangelo", ["tangerine", "pomelo"], ["tang", "elo"], -2, "food", "neutral", "established", "semi-transparent", "A tangerine-pomelo cross. Tang- plus -elo; fruit breeders blend names the way they blend trees.", 0.9],
  ["pluot", ["plum", "apricot"], ["plu", "ot"], 0, "food", "commercial", "contemporary", "semi-transparent", "A plum-apricot cross, mostly plum — and the head is plum, first source, against the usual final head.", 0.85],
  ["aprium", ["apricot", "plum"], ["apri", "um"], 0, "food", "commercial", "contemporary", "semi-transparent", "The same cross, mostly apricot. Apri- plus -um; the pair pluot/aprium shows head position doing real work.", 0.85],
  // Animals and nature.
  ["liger", ["lion", "tiger"], ["li", "ger"], -2, "science-nature", "neutral", "established", "semi-transparent", "A lion-tiger cross, sire first by naming convention. Li- plus -ger; both parents are co-heads.", 0.95],
  ["tigon", ["tiger", "lion"], ["tig", "on"], -2, "science-nature", "neutral", "established", "semi-transparent", "The reciprocal cross, tiger first. Tig- plus -on; the convention encodes parentage in splice order.", 0.95],
  ["labradoodle", ["labrador", "poodle"], ["labrad", "oodle"], -2, "science-nature", "informal", "contemporary", "semi-transparent", "A Labrador-poodle cross. Labrad- plus -oodle; the family respells the splinter as -doodle (goldendoodle).", 0.9, { splinter: "-doodle" }],
  ["cockapoo", ["cocker", "poodle"], ["cocka", "poo"], -2, "science-nature", "informal", "contemporary", "semi-transparent", "A cocker spaniel-poodle cross, cocker respelt cocka- before -poo. The -poo splinter builds the small-cross family.", 0.85, { splinter: "-poo" }],
  ["zorse", ["zebra", "horse"], ["z", "orse"], -2, "science-nature", "neutral", "established", "semi-transparent", "A zebra-horse cross. One letter of zebra is enough beside -orse.", 0.9],
  ["zonkey", ["zebra", "donkey"], ["z", "onkey"], -2, "science-nature", "informal", "contemporary", "semi-transparent", "A zebra-donkey cross. Z- plus -onkey, on the zorse pattern.", 0.85],
  ["wholphin", ["whale", "dolphin"], ["wh", "olphin"], -2, "science-nature", "neutral", "established", "semi-transparent", "A whale-dolphin cross. Wh- hints at whale; -olphin carries dolphin.", 0.9],
  ["narluga", ["narwhal", "beluga"], ["nar", "luga"], -2, "science-nature", "neutral", "contemporary", "semi-transparent", "A narwhal-beluga cross. Nar- plus -luga, both sources clipped.", 0.85],
  ["grolar", ["grizzly", "polar"], ["gro", "lar"], -2, "science-nature", "neutral", "contemporary", "semi-transparent", "A grizzly-polar bear cross, grizzly respelt gro- before -lar. Also called pizzly, sire order flipped.", 0.8],
  ["beefalo", ["beef", "buffalo"], ["beef", "alo"], -2, "science-nature", "neutral", "established", "semi-transparent", "Cattle crossed with buffalo, raised for beef. Beef whole, buffalo clipped to -alo.", 0.9],
  ["vog", ["volcanic", "fog"], ["v", "og"], 1, "science-nature", "technical", "established", "semi-transparent", "Volcanic fog. One letter of volcanic beside -og, on the smog pattern.", 0.85],
  ["smaze", ["smoke", "haze"], ["sm", "aze"], 1, "science-nature", "technical", "established", "semi-transparent", "Smoke haze, a meteorology coinage. Sm- plus -aze.", 0.8],
  // Media and entertainment.
  ["sitcom", ["situation", "comedy"], ["sit", "com"], -2, "media", "neutral", "established", "semi-transparent", "Situation comedy, both sources clipped to their openings. A prefix-prefix splice that became the genre's name.", 0.95, { splinter: "-com" }],
  ["romcom", ["romantic", "comedy"], ["rom", "com"], -2, "media", "informal", "established", "semi-transparent", "Romantic comedy on the sitcom pattern. Rom- plus the -com splinter.", 0.9, { splinter: "-com" }],
  ["dramedy", ["drama", "comedy"], ["dra", "medy"], -2, "media", "neutral", "established", "semi-transparent", "Drama and comedy in one format. Dra- plus -medy; -medy escaped for later hybrids (traumedy).", 0.9, { splinter: "-medy" }],
  ["tragicomedy", ["tragic", "comedy"], ["tragi", "comedy"], -2, "media", "literary", "established", "semi-transparent", "Tragedy and comedy sharing a stage. Comedy survives whole; tragic is clipped to tragi-.", 0.9],
  ["mockumentary", ["mock", "documentary"], ["mock", "umentary"], 1, "media", "neutral", "established", "transparent", "A fake documentary played straight. Mock whole, -umentary splinter for format hybrids.", 0.95, { splinter: "-umentary" }],
  ["rockumentary", ["rock", "documentary"], ["rock", "umentary"], 1, "media", "informal", "established", "semi-transparent", "A documentary about rock music. Rock whole beside the -umentary splinter.", 0.85, { splinter: "-umentary" }],
  ["docudrama", ["documentary", "drama"], ["docu", "drama"], -2, "media", "neutral", "established", "semi-transparent", "Documentary material dramatized. Docu- plus drama whole; docu- escaped (docuseries).", 0.9, { splinter: "docu-" }],
  ["docuseries", ["documentary", "series"], ["docu", "series"], 1, "media", "neutral", "contemporary", "transparent", "A documentary in series form. The docu- splinter before a whole head.", 0.9, { splinter: "docu-" }],
  ["biopic", ["biography", "picture"], ["bio", "pic"], 1, "media", "informal", "established", "semi-transparent", "A biographical picture. Bio- plus pic, both sources clipped to trade shorthand.", 0.9],
  ["infomercial", ["information", "commercial"], ["info", "mercial"], 1, "media", "neutral", "established", "semi-transparent", "Information framed as a commercial, or the reverse. Info- escaped as a splinter (infotainment, infodemic).", 0.95, { splinter: "info-" }],
  ["advertorial", ["advertisement", "editorial"], ["advert", "orial"], 1, "media", "neutral", "established", "semi-transparent", "An advertisement dressed as an editorial. Advert- plus -orial; the splice enacts the disguise.", 0.9],
  ["infotainment", ["information", "entertainment"], ["info", "tainment"], 1, "media", "neutral", "established", "semi-transparent", "Information as entertainment. -tainment escaped as the hybrid-format splinter.", 0.9, { splinter: "-tainment" }],
  ["edutainment", ["education", "entertainment"], ["edu", "tainment"], 1, "media", "neutral", "established", "semi-transparent", "Education as entertainment. Edu- plus the -tainment splinter.", 0.9, { splinter: "-tainment" }],
  ["advertainment", ["advertising", "entertainment"], ["advert", "ainment"], 1, "media", "neutral", "contemporary", "semi-transparent", "Advertising as entertainment. Advert- plus -ainment, the -tainment splinter with its t spent.", 0.85, { splinter: "-tainment" }],
  ["politainment", ["politics", "entertainment"], ["polit", "ainment"], 1, "society", "informal", "contemporary", "semi-transparent", "Politics as entertainment. Polit- plus -ainment.", 0.8, { splinter: "-tainment" }],
  ["militainment", ["military", "entertainment"], ["mili", "tainment"], 1, "society", "informal", "contemporary", "semi-transparent", "Military material as entertainment. Mili- plus the -tainment splinter.", 0.8, { splinter: "-tainment" }],
  ["shoppertainment", ["shopper", "entertainment"], ["shopper", "tainment"], 1, "commerce", "informal", "contemporary", "semi-transparent", "Shopping as entertainment. Shopper whole beside -tainment.", 0.8, { splinter: "-tainment" }],
  ["telethon", ["television", "marathon"], ["tele", "thon"], -1, "media", "neutral", "established", "semi-transparent", "A marathon television fundraiser. -thon escaped for endurance events of every kind.", 0.9, { splinter: "-thon" }],
  ["podcast", ["ipod", "broadcast"], ["pod", "cast"], -1, "media", "neutral", "established", "semi-transparent", "A broadcast for a portable player: pod is the suffix of iPod, cast the suffix of broadcast. Both sources clipped from the right.", 0.9, { splinter: "-cast" }],
  ["blog", ["web", "log"], ["b", "log"], -1, "technology", "neutral", "established", "opaque", "A web log, clipped to one letter of web. The sources have gone quiet; blog is read whole, which is success.", 0.95],
  ["vlog", ["video", "blog"], ["v", "log"], 1, "media", "informal", "contemporary", "semi-transparent", "A video blog. V- plus log, spliced from blog rather than from web + log again.", 0.9],
  ["fanfic", ["fan", "fiction"], ["fan", "fic"], 1, "media", "informal", "contemporary", "semi-transparent", "Fan fiction. Fan whole, fiction clipped to its opening fic-.", 0.9, { splinter: "-fic" }],
  ["cosplay", ["costume", "play"], ["cos", "play"], 1, "media", "informal", "established", "semi-transparent", "Costume play. Cos- plus play whole; the head is the play, the costume is the means.", 0.9],
  ["prequel", ["pre", "sequel"], ["pre", "quel"], 1, "media", "neutral", "established", "semi-transparent", "A sequel set before the original: the prefix pre- spliced to -quel, which escaped as a splinter (midquel, legacyquel).", 0.85, { splinter: "-quel" }],
  ["midquel", ["mid", "sequel"], ["mid", "quel"], 1, "media", "informal", "contemporary", "semi-transparent", "A sequel set in the middle of the original. Mid whole beside the -quel splinter.", 0.85, { splinter: "-quel" }],
  ["legacyquel", ["legacy", "sequel"], ["legacy", "quel"], 1, "media", "informal", "contemporary", "semi-transparent", "A sequel trading on the original's legacy cast. Legacy whole, -quel splinter.", 0.85, { splinter: "-quel" }],
  ["requel", ["remake", "sequel"], ["re", "quel"], 1, "media", "informal", "contemporary", "semi-transparent", "A remake that is also a sequel. Re- plus -quel, both sources clipped.", 0.8, { splinter: "-quel" }],
  ["sharknado", ["shark", "tornado"], ["shark", "nado"], -1, "media", "humorous", "contemporary", "transparent", "Sharks in a tornado, from a film title turned common noun. Shark whole, tornado clipped to -nado.", 0.9],
  ["sharktopus", ["shark", "octopus"], ["shark", "topus"], -2, "media", "humorous", "contemporary", "transparent", "A fictional shark-octopus. Shark whole, octopus clipped to -topus; the creature is invented, the splice is plain.", 0.85, { nameKind: "fictional" }],
  ["cyberpunk", ["cybernetics", "punk"], ["cyber", "punk"], 1, "media", "neutral", "established", "semi-transparent", "High tech, low life. Cyber- clipped from cybernetics escaped as a splinter (cyberspace, cybercrime); -punk names the stance.", 0.9, { splinter: "cyber-" }],
  ["biopunk", ["biology", "punk"], ["bio", "punk"], 1, "media", "neutral", "contemporary", "semi-transparent", "Biotechnology with a punk stance, on the cyberpunk pattern. Bio- plus punk whole.", 0.85, { splinter: "-punk" }],
  ["digerati", ["digital", "literati"], ["dige", "rati"], -1, "media", "informal", "dated", "semi-transparent", "The digital literati. Dige- plus -rati; -ati escaped for in-crowds (glitterati), and this one already sounds dated.", 0.85, { splinter: "-ati" }],
  ["glitterati", ["glitter", "literati"], ["glitter", "ati"], -1, "society", "informal", "established", "semi-transparent", "The glittering literati. Glitter whole, literati clipped to -ati.", 0.85, { splinter: "-ati" }],
  ["traumedy", ["trauma", "comedy"], ["trau", "medy"], 1, "media", "informal", "contemporary", "semi-transparent", "Comedy built on trauma, on the dramedy pattern. Trau- plus the -medy splinter.", 0.8, { splinter: "-medy" }],
  ["zomcom", ["zombie", "comedy"], ["zom", "com"], 1, "media", "informal", "contemporary", "semi-transparent", "A zombie comedy. Zom- plus the -com splinter from sitcom.", 0.85, { splinter: "-com" }],
  ["sci-fi", ["science", "fiction"], ["sci", "fi"], 1, "media", "informal", "established", "semi-transparent", "Science fiction, both sources clipped to their openings and hyphenated. The hyphen shows a join the letters alone would hide.", 0.9],
  ["infodemic", ["information", "epidemic"], ["info", "demic"], 1, "society", "neutral", "contemporary", "semi-transparent", "An epidemic of information, true and false. Info- plus -demic, which escaped for later outbreaks (twindemic).", 0.9, { splinter: "-demic" }],
  ["twindemic", ["twin", "epidemic"], ["twin", "demic"], 1, "society", "neutral", "contemporary", "semi-transparent", "Two epidemics at once. Twin whole beside the -demic splinter.", 0.85, { splinter: "-demic" }],
  ["syndemic", ["synergy", "epidemic"], ["syn", "demic"], 1, "science-nature", "technical", "contemporary", "semi-transparent", "Epidemics that amplify each other. Syn- plus -demic; a deliberate technical coinage.", 0.85, { splinter: "-demic" }],
  // Technology.
  ["webinar", ["web", "seminar"], ["web", "inar"], 1, "technology", "neutral", "established", "semi-transparent", "A seminar on the web. Web whole, seminar clipped to -inar; the head is still the seminar.", 0.95, { splinter: "-inar" }],
  ["netizen", ["internet", "citizen"], ["net", "izen"], -1, "technology", "informal", "established", "semi-transparent", "A citizen of the internet: net is internet's suffix, -izen is citizen's. Both sources clipped from the left.", 0.9],
  ["cyborg", ["cybernetic", "organism"], ["cyb", "org"], -1, "science-nature", "technical", "established", "semi-transparent", "A cybernetic organism. Cyb- plus org-, both openings; the coinage outran the technology it named.", 0.9],
  ["bionic", ["biology", "electronic"], ["bio", "nic"], -2, "science-nature", "technical", "established", "semi-transparent", "Biology rebuilt electronically. Bio- plus -nic, both sources clipped.", 0.85],
  ["modem", ["modulator", "demodulator"], ["mo", "dem"], -1, "technology", "technical", "established", "opaque", "A modulator-demodulator. Mo- plus dem-; nobody unpacks it now, and nobody needs to.", 0.95],
  ["pixel", ["pics", "element"], ["pix", "el"], 1, "technology", "technical", "established", "semi-transparent", "A picture element, pics respelt pix- before el-. The respelling is part of the coinage and named here.", 0.9],
  ["bit", ["binary", "digit"], ["b", "it"], 1, "technology", "technical", "established", "opaque", "A binary digit. One letter of binary beside -it; the smallest blend for the smallest unit.", 0.95],
  ["transistor", ["transfer", "resistor"], ["trans", "istor"], -1, "technology", "technical", "established", "semi-transparent", "A transfer resistor. Trans- plus -istor; the name was chosen by vote among coinages, and the splice won.", 0.9],
  ["mechatronics", ["mechanics", "electronics"], ["mecha", "tronics"], -2, "technology", "technical", "established", "semi-transparent", "Mechanics and electronics as one field. -tronics escaped for later field blends (spintronics, twistronics).", 0.9, { splinter: "-tronics" }],
  ["malware", ["malicious", "software"], ["mal", "ware"], 1, "technology", "technical", "established", "semi-transparent", "Malicious software. Mal- plus -ware; software itself is an intact compound, and -ware is its escaped splinter.", 0.95, { splinter: "-ware" }],
  ["ransomware", ["ransom", "software"], ["ransom", "ware"], 1, "technology", "technical", "contemporary", "transparent", "Software that holds files for ransom. Ransom whole beside the -ware splinter.", 0.95, { splinter: "-ware" }],
  ["spyware", ["spy", "software"], ["spy", "ware"], 1, "technology", "technical", "established", "transparent", "Software that spies. Spy whole, -ware splinter.", 0.95, { splinter: "-ware" }],
  ["adware", ["advertisement", "software"], ["ad", "ware"], 1, "technology", "technical", "established", "semi-transparent", "Software that serves advertisements. Ad- is advertisement clipped twice over, beside -ware.", 0.9, { splinter: "-ware" }],
  ["bloatware", ["bloat", "software"], ["bloat", "ware"], 1, "technology", "informal", "established", "transparent", "Software bloated with extras nobody asked for. Bloat whole, -ware splinter.", 0.9, { splinter: "-ware" }],
  ["scareware", ["scare", "software"], ["scare", "ware"], 1, "technology", "technical", "contemporary", "transparent", "Software that scares users into paying. Scare whole, -ware splinter.", 0.9, { splinter: "-ware" }],
  ["stalkerware", ["stalker", "software"], ["stalker", "ware"], 1, "technology", "technical", "contemporary", "transparent", "Software used to stalk. Stalker whole, -ware splinter; the transparency is the warning.", 0.9, { splinter: "-ware" }],
  ["abandonware", ["abandon", "software"], ["abandon", "ware"], 1, "technology", "informal", "contemporary", "semi-transparent", "Software abandoned by its maker. Abandon whole, -ware splinter.", 0.9, { splinter: "-ware" }],
  ["shareware", ["share", "software"], ["share", "ware"], 1, "technology", "neutral", "established", "transparent", "Software shared on trust. Share whole, -ware splinter.", 0.9, { splinter: "-ware" }],
  ["freeware", ["free", "software"], ["free", "ware"], 1, "technology", "neutral", "established", "transparent", "Software given free. Free whole, -ware splinter.", 0.9, { splinter: "-ware" }],
  ["firmware", ["firm", "software"], ["firm", "ware"], 1, "technology", "technical", "established", "semi-transparent", "Software fixed in hardware, firm between soft and hard. Firm whole, -ware splinter.", 0.9, { splinter: "-ware" }],
  ["groupware", ["group", "software"], ["group", "ware"], 1, "technology", "technical", "established", "transparent", "Software for groups working together. Group whole, -ware splinter.", 0.9, { splinter: "-ware" }],
  ["middleware", ["middle", "software"], ["middle", "ware"], 1, "technology", "technical", "established", "semi-transparent", "Software in the middle, between system and application. Middle whole, -ware splinter.", 0.9, { splinter: "-ware" }],
  ["vaporware", ["vapor", "software"], ["vapor", "ware"], 1, "technology", "informal", "established", "semi-transparent", "Announced software that never ships, vapor beside -ware. The metaphor is the definition.", 0.9, { splinter: "-ware" }],
  ["wetware", ["wet", "software"], ["wet", "ware"], 1, "science-nature", "humorous", "established", "semi-transparent", "The brain as software's wet counterpart. Wet whole, -ware splinter; a joke with a research program inside.", 0.85, { splinter: "-ware" }],
  ["emoticon", ["emotion", "icon"], ["emot", "icon"], 1, "technology", "neutral", "established", "semi-transparent", "An emotion icon made of punctuation. Emot- plus icon whole; emoji, often confused with it, is a borrowing, not this blend.", 0.9],
  ["email", ["electronic", "mail"], ["e", "mail"], 1, "technology", "neutral", "established", "semi-transparent", "Electronic mail clipped to e- plus mail whole. The e- splinter built a decade of coinages (ecommerce).", 0.9, { splinter: "e-" }],
  ["ecommerce", ["electronic", "commerce"], ["e", "commerce"], 1, "commerce", "neutral", "established", "semi-transparent", "Electronic commerce on the email pattern. E- plus commerce whole.", 0.9, { splinter: "e-" }],
  ["infographic", ["information", "graphic"], ["info", "graphic"], 1, "media", "neutral", "contemporary", "transparent", "Information as a graphic. Info- splinter before a whole head.", 0.9, { splinter: "info-" }],
  ["camcorder", ["camera", "recorder"], ["cam", "corder"], 1, "technology", "neutral", "dated", "semi-transparent", "A camera-recorder in one box. Cam- plus -corder; the device merged into the phone and the word is fading with it.", 0.9, { splinter: "-cam" }],
  ["digicam", ["digital", "camera"], ["digi", "cam"], 1, "technology", "informal", "contemporary", "semi-transparent", "A digital camera. Digi- plus -cam, the camera splinter.", 0.85, { splinter: "-cam" }],
  ["webcam", ["web", "camera"], ["web", "cam"], 1, "technology", "neutral", "established", "transparent", "A camera on the web. Web whole, -cam splinter.", 0.95, { splinter: "-cam" }],
  ["dashcam", ["dashboard", "camera"], ["dash", "cam"], 1, "technology", "neutral", "contemporary", "transparent", "A dashboard camera. Dash- clipped from dashboard, plus the -cam splinter.", 0.9, { splinter: "-cam" }],
  ["bodycam", ["body", "camera"], ["body", "cam"], 1, "technology", "neutral", "contemporary", "transparent", "A body-worn camera. Body whole, -cam splinter.", 0.9, { splinter: "-cam" }],
  ["nannycam", ["nanny", "camera"], ["nanny", "cam"], 1, "technology", "informal", "contemporary", "transparent", "A camera watching the nanny, or for her. Nanny whole, -cam splinter.", 0.85, { splinter: "-cam" }],
  ["fintech", ["finance", "technology"], ["fin", "tech"], -2, "commerce", "neutral", "contemporary", "semi-transparent", "Finance technology. Fin- plus -tech; the -tech splinter now names a sector per prefix (edtech, healthtech).", 0.9, { splinter: "-tech" }],
  ["edtech", ["education", "technology"], ["ed", "tech"], -2, "technology", "neutral", "contemporary", "semi-transparent", "Education technology. Ed- plus the -tech splinter.", 0.9, { splinter: "-tech" }],
  ["healthtech", ["health", "technology"], ["health", "tech"], -2, "technology", "neutral", "contemporary", "transparent", "Health technology. Health whole, -tech splinter.", 0.9, { splinter: "-tech" }],
  ["agtech", ["agriculture", "technology"], ["ag", "tech"], -2, "technology", "neutral", "contemporary", "semi-transparent", "Agriculture technology. Ag- clipped from agriculture, plus the -tech splinter.", 0.85, { splinter: "-tech" }],
  ["biotech", ["biology", "technology"], ["bio", "tech"], -2, "science-nature", "neutral", "established", "semi-transparent", "Biology as technology. Bio- plus -tech, older than the sector-blend wave it now files with.", 0.9, { splinter: "-tech" }],
  ["femtech", ["female", "technology"], ["fem", "tech"], -2, "technology", "neutral", "contemporary", "semi-transparent", "Technology for women's health. Fem- plus -tech.", 0.85, { splinter: "-tech" }],
  ["cyberspace", ["cybernetics", "space"], ["cyber", "space"], 1, "technology", "neutral", "established", "transparent", "The space of networks, coined in fiction before it was infrastructure. Cyber- splinter before a whole head.", 0.9, { splinter: "cyber-" }],
  ["cybercrime", ["cybernetics", "crime"], ["cyber", "crime"], 1, "society", "neutral", "established", "transparent", "Crime in cyberspace. Cyber- splinter, crime whole.", 0.9, { splinter: "cyber-" }],
  ["metaverse", ["meta", "universe"], ["meta", "verse"], 1, "technology", "neutral", "contemporary", "semi-transparent", "A universe beyond the physical one: meta- spliced to -verse, which escaped for fictional universes of every franchise.", 0.85, { splinter: "-verse" }],
  ["finfluencer", ["finance", "influencer"], ["fin", "fluencer"], -1, "commerce", "informal", "contemporary", "semi-transparent", "A finance influencer. Fin- plus -fluencer, the influencer splinter.", 0.85, { splinter: "-fluencer" }],
  ["booktok", ["book", "tiktok"], ["book", "tok"], -1, "media", "informal", "contemporary", "semi-transparent", "The book community on TikTok. Book whole, -tok splinter for platform subcultures.", 0.85, { splinter: "-tok" }],
  ["finsta", ["fake", "instagram"], ["f", "insta"], 1, "media", "informal", "contemporary", "semi-transparent", "A fake Instagram account kept for close friends: f- plus insta-, Instagram clipped in its turn.", 0.8],
  // Science.
  ["quasar", ["quasi", "stellar"], ["qua", "sar"], -1, "science-nature", "technical", "established", "opaque", "A quasi-stellar object, contracted past recognition. Qua- plus -sar respelt; the sources have gone quiet.", 0.8],
  ["pulsar", ["pulsating", "star"], ["puls", "ar"], 1, "science-nature", "technical", "established", "semi-transparent", "A pulsating star. Puls- plus -ar; -ar escaped for compact objects (magnetar, blazar).", 0.9, { splinter: "-ar" }],
  ["magnetar", ["magnetic", "star"], ["magnet", "ar"], 1, "science-nature", "technical", "established", "semi-transparent", "A magnetic star on the pulsar pattern. Magnet- plus the -ar splinter.", 0.9, { splinter: "-ar" }],
  ["blazar", ["blazing", "quasar"], ["blaz", "ar"], 1, "science-nature", "technical", "established", "opaque", "A blazing quasar, spliced from a blend. Blaz- plus -ar; second-generation coinages go opaque fast.", 0.85, { splinter: "-ar" }],
  ["positron", ["positive", "electron"], ["posi", "tron"], 1, "science-nature", "technical", "established", "semi-transparent", "The positive electron. Posi- plus -tron, the particle splinter.", 0.9, { splinter: "-tron" }],
  ["prion", ["protein", "infection"], ["pr", "ion"], -1, "science-nature", "technical", "established", "opaque", "An infectious protein particle: pr- from protein, -ion from infection. A deliberate coinage designed to be opaque-short.", 0.9],
  ["genome", ["gene", "chromosome"], ["gen", "ome"], -1, "science-nature", "technical", "established", "semi-transparent", "The whole gene set: gen- plus -ome, which escaped for every totality since (proteome, metabolome).", 0.9, { splinter: "-ome" }],
  ["proteome", ["protein", "genome"], ["prote", "ome"], -1, "science-nature", "technical", "established", "semi-transparent", "The whole protein set, on the genome pattern. Prote- plus the -ome splinter.", 0.9, { splinter: "-ome" }],
  ["transcriptome", ["transcript", "genome"], ["transcript", "ome"], -1, "science-nature", "technical", "established", "semi-transparent", "The whole transcript set. Transcript whole beside -ome.", 0.9, { splinter: "-ome" }],
  ["metabolome", ["metabolite", "genome"], ["metabol", "ome"], -1, "science-nature", "technical", "established", "semi-transparent", "The whole metabolite set. Metabol- plus -ome.", 0.9, { splinter: "-ome" }],
  ["connectome", ["connection", "genome"], ["connect", "ome"], -1, "science-nature", "technical", "contemporary", "semi-transparent", "The whole connection map of a brain. Connect- plus -ome; the splinter now means totality itself.", 0.85, { splinter: "-ome" }],
  ["exposome", ["exposure", "genome"], ["expos", "ome"], -1, "science-nature", "technical", "contemporary", "semi-transparent", "The whole exposure history of a body. Expos- plus -ome.", 0.85, { splinter: "-ome" }],
  ["avionics", ["aviation", "electronics"], ["avi", "onics"], -2, "technology", "technical", "established", "semi-transparent", "Aviation electronics. Avi- plus -onics, the electronics splinter in its shorter form.", 0.9, { splinter: "-onics" }],
  ["spintronics", ["spin", "electronics"], ["spin", "tronics"], -2, "science-nature", "technical", "contemporary", "semi-transparent", "Electronics using spin. Spin whole, -tronics splinter from mechatronics.", 0.85, { splinter: "-tronics" }],
  ["twistronics", ["twist", "electronics"], ["twist", "tronics"], -2, "science-nature", "technical", "contemporary", "semi-transparent", "Electronics of twisted layers. Twist whole and -tronics share the t: an overlap splice hiding in a field name.", 0.85, { splinter: "-tronics", overlap: 1 }],
  ["nutraceutical", ["nutrition", "pharmaceutical"], ["nutra", "ceutical"], 1, "commerce", "commercial", "contemporary", "semi-transparent", "Nutrition sold with pharmaceutical framing, nutrition respelt nutra-. -ceutical escaped (cosmeceutical).", 0.85, { splinter: "-ceutical" }],
  ["cosmeceutical", ["cosmetic", "pharmaceutical"], ["cosme", "ceutical"], 1, "commerce", "commercial", "contemporary", "semi-transparent", "A cosmetic with pharmaceutical claims. Cosme- plus the -ceutical splinter.", 0.85, { splinter: "-ceutical" }],
  ["nutrigenomics", ["nutrition", "genomics"], ["nutri", "genomics"], 1, "science-nature", "technical", "contemporary", "semi-transparent", "Genomics of nutrition. Nutri- plus genomics whole.", 0.85],
  ["optogenetics", ["optics", "genetics"], ["opto", "genetics"], 1, "science-nature", "technical", "contemporary", "semi-transparent", "Controlling cells with light and genetics, optics respelt opto-. Genetics whole as head.", 0.85],
  ["econometrics", ["economy", "metrics"], ["econo", "metrics"], 1, "science-nature", "technical", "established", "semi-transparent", "Measuring economies. Econo- plus metrics whole; -metrics files the measuring fields.", 0.85, { splinter: "-metrics" }],
  ["altmetrics", ["alternative", "metrics"], ["alt", "metrics"], 1, "science-nature", "technical", "contemporary", "semi-transparent", "Alternative metrics for research impact. Alt- plus -metrics.", 0.85, { splinter: "-metrics" }],
  // Commerce, brands, work.
  ["instagram", ["instant", "telegram"], ["insta", "gram"], -1, "commerce", "commercial", "contemporary", "semi-transparent", "Instant telegram: insta- plus -gram. A brand blend whose sources describe the pitch, not the product it became.", 0.9, { nameKind: "brand" }],
  ["pinterest", ["pin", "interest"], ["pin", "terest"], -1, "commerce", "commercial", "contemporary", "semi-transparent", "Pinning interests. Pin whole, interest clipped to -terest.", 0.9, { nameKind: "brand" }],
  ["groupon", ["group", "coupon"], ["group", "on"], 1, "commerce", "commercial", "contemporary", "semi-transparent", "A group coupon. Group whole, coupon clipped to -on; two letters carry the discount.", 0.85, { nameKind: "brand" }],
  ["netflix", ["internet", "flicks"], ["net", "flix"], -1, "commerce", "commercial", "established", "semi-transparent", "Internet flicks, flicks respelt flix. Net is internet's suffix; the respelling became the brand.", 0.9, { nameKind: "brand" }],
  ["microsoft", ["microcomputer", "software"], ["micro", "soft"], 1, "commerce", "commercial", "established", "semi-transparent", "Microcomputer software, both sources clipped to their openings. The pitch outlived the microcomputer.", 0.9, { nameKind: "brand" }],
  ["verizon", ["veritas", "horizon"], ["veri", "zon"], -1, "commerce", "commercial", "established", "opaque", "Veritas (truth) plus horizon, veri- plus -zon. A brand blend designed to sound like a word, not unpack like one.", 0.85, { nameKind: "brand" }],
  ["accenture", ["accent", "future"], ["accent", "ure"], -1, "commerce", "commercial", "established", "semi-transparent", "Accent on the future. Accent whole, future clipped to -ure.", 0.85, { nameKind: "brand" }],
  ["texaco", ["texas", "company"], ["texa", "co"], 1, "commerce", "commercial", "dated", "opaque", "The Texas Company, texa- plus co-. An early brand blend, now read whole or not at all.", 0.9, { nameKind: "brand" }],
  ["nabisco", ["national", "biscuit", "company"], ["na", "bis", "co"], 2, "commerce", "commercial", "dated", "opaque", "National Biscuit Company in three stubs: na- + bis- + co-. The triple splice as corporate initials you can pronounce.", 0.9, { nameKind: "brand" }],
  ["muppet", ["marionette", "puppet"], ["m", "uppet"], 1, "media", "commercial", "established", "semi-transparent", "Marionette plus puppet, by the usual account — the creator sometimes denied it, so confidence is stated low. M- plus -uppet.", 0.55, { nameKind: "brand" }],
  ["segway", ["segue", "way"], ["seg", "way"], -1, "transport", "commercial", "established", "semi-transparent", "Segue plus way: a smooth transition you ride. Seg- is segue's spelling, not its sound, which the pun spends.", 0.85, { nameKind: "brand" }],
  ["escalator", ["escalade", "elevator"], ["esca", "lator"], 1, "commerce", "neutral", "established", "opaque", "Escalade plus elevator, once a trademark, now the ordinary word. Esca- plus -lator; genericized blends go opaque.", 0.85],
  ["laundromat", ["laundry", "automat"], ["laundro", "mat"], -1, "commerce", "neutral", "established", "semi-transparent", "Laundry by automat, laundry respelt laundro-. A brand blend that became the generic name.", 0.85, { splinter: "-mat" }],
  ["breathalyzer", ["breath", "analyzer"], ["breath", "alyzer"], 1, "science-nature", "technical", "established", "semi-transparent", "A breath analyzer. Breath whole, analyzer clipped to -alyzer; once a brand, now the instrument.", 0.9, { splinter: "-alyzer" }],
  ["motorcade", ["motor", "cavalcade"], ["motor", "cade"], 1, "transport", "neutral", "established", "semi-transparent", "A cavalcade of motors. Motor whole, cavalcade clipped to -cade.", 0.9],
  ["condotel", ["condominium", "hotel"], ["condo", "tel"], 1, "transport", "commercial", "contemporary", "semi-transparent", "A condominium-hotel. Condo- plus the -tel splinter from motel.", 0.85, { splinter: "-tel" }],
  ["boatel", ["boat", "hotel"], ["boat", "el"], 1, "transport", "informal", "contemporary", "semi-transparent", "A boat hotel, or a hotel for boats. Boat whole, hotel clipped to -el.", 0.8, { splinter: "-tel" }],
  ["mompreneur", ["mom", "entrepreneur"], ["mom", "preneur"], -1, "commerce", "informal", "contemporary", "semi-transparent", "A mom entrepreneur. -preneur escaped from entrepreneur and builds the founder family.", 0.9, { splinter: "-preneur" }],
  ["solopreneur", ["solo", "entrepreneur"], ["solo", "preneur"], -1, "commerce", "neutral", "contemporary", "semi-transparent", "A solo entrepreneur. Solo whole, -preneur splinter.", 0.9, { splinter: "-preneur" }],
  ["intrapreneur", ["intra", "entrepreneur"], ["intra", "preneur"], -1, "commerce", "neutral", "established", "semi-transparent", "An entrepreneur inside a company: intra- spliced to -preneur. The first source is a prefix, named as such.", 0.85, { splinter: "-preneur" }],
  ["wantrepreneur", ["want", "entrepreneur"], ["want", "repreneur"], -1, "commerce", "pejorative", "contemporary", "semi-transparent", "Someone who wants to be an entrepreneur. Want whole, entrepreneur clipped to -repreneur; the judgment is in the splice.", 0.85, { splinter: "-preneur" }],
  ["fempreneur", ["fem", "entrepreneur"], ["fem", "preneur"], -1, "commerce", "informal", "contemporary", "semi-transparent", "A female entrepreneur, fem- clipped from female. -preneur splinter.", 0.8, { splinter: "-preneur" }],
  ["kidpreneur", ["kid", "entrepreneur"], ["kid", "preneur"], -1, "commerce", "informal", "contemporary", "semi-transparent", "A kid entrepreneur. Kid whole, -preneur splinter.", 0.85, { splinter: "-preneur" }],
  ["shopaholic", ["shop", "alcoholic"], ["shop", "aholic"], -1, "society", "informal", "established", "transparent", "Hooked on shopping, on the alcoholic pattern. -aholic escaped; suffixDepth.ts owns its present-day ending reading.", 0.95, { splinter: "-aholic" }],
  ["workaholic", ["work", "alcoholic"], ["work", "aholic"], -1, "society", "informal", "established", "transparent", "Hooked on work. Work whole, -aholic splinter; the head is the person, outside both sources.", 0.95, { splinter: "-aholic" }],
  ["chocoholic", ["chocolate", "alcoholic"], ["choco", "holic"], -1, "food", "humorous", "established", "semi-transparent", "Hooked on chocolate. Choco- plus -holic, the splinter in its shorter spelling.", 0.9, { splinter: "-aholic" }],
  ["bookaholic", ["book", "alcoholic"], ["book", "aholic"], -1, "society", "humorous", "contemporary", "transparent", "Hooked on books. Book whole, -aholic splinter.", 0.85, { splinter: "-aholic" }],
  ["bleisure", ["business", "leisure"], ["bl", "eisure"], -2, "commerce", "informal", "contemporary", "semi-transparent", "Business plus leisure travel, business respelt bl- before -eisure. The respelling buys the pronunciation.", 0.8],
  ["voluntourism", ["volunteer", "tourism"], ["volun", "tourism"], 1, "society", "neutral", "contemporary", "semi-transparent", "Volunteering as tourism. Volun- plus tourism whole; the head is the tourism, which is the critique.", 0.9],
  ["agritourism", ["agriculture", "tourism"], ["agri", "tourism"], 1, "commerce", "neutral", "contemporary", "semi-transparent", "Agriculture as tourism. Agri- plus tourism whole.", 0.9],
  ["ecotourism", ["ecology", "tourism"], ["eco", "tourism"], 1, "commerce", "neutral", "established", "transparent", "Ecology-minded tourism. Eco- clipped from ecology before a whole head.", 0.9, { splinter: "eco-" }],
  // Society, identity, generations.
  ["incel", ["involuntary", "celibate"], ["in", "cel"], -1, "society", "pejorative", "contemporary", "semi-transparent", "Involuntarily celibate, both sources clipped to their openings. A label whose register is recorded, not endorsed.", 0.9, { splinter: "-cel" }],
  ["femcel", ["female", "celibate"], ["fem", "cel"], -1, "society", "pejorative", "contemporary", "semi-transparent", "The female counterpart label, fem- plus the -cel splinter from incel.", 0.8, { splinter: "-cel" }],
  ["zoomer", ["z", "boomer"], ["z", "oomer"], -1, "society", "informal", "contemporary", "semi-transparent", "Generation Z on the boomer pattern: z whole, boomer clipped to -oomer. The first source is a letter naming a generation.", 0.85],
  ["xennial", ["x", "millennial"], ["x", "ennial"], -1, "society", "informal", "contemporary", "semi-transparent", "Between Generation X and millennial: x plus -ennial. The splice enacts the betweenness.", 0.85, { splinter: "-ennial" }],
  ["zillennial", ["z", "millennial"], ["z", "illennial"], -1, "society", "informal", "contemporary", "semi-transparent", "Between millennial and Generation Z: z plus -illennial, keeping one more letter than xennial does.", 0.8, { splinter: "-ennial" }],
  ["kidult", ["kid", "adult"], ["kid", "ult"], -1, "society", "informal", "contemporary", "transparent", "An adult with kid tastes, or a kid read as adult. Kid whole, adult clipped to -ult.", 0.9],
  ["threenager", ["three", "teenager"], ["three", "nager"], -1, "society", "humorous", "contemporary", "transparent", "A three-year-old with teenager energy. Three whole, teenager clipped to -nager.", 0.85],
  ["middlescence", ["middle", "adolescence"], ["middle", "scence"], -1, "society", "informal", "contemporary", "semi-transparent", "Middle age read as a second adolescence. Middle whole, adolescence clipped to -scence.", 0.8],
  ["adulescent", ["adult", "adolescent"], ["adul", "escent"], -1, "society", "informal", "dated", "semi-transparent", "An adult adolescent, an earlier coinage than kidult. Adul- plus -escent, both sources clipped.", 0.8],
  ["himbo", ["him", "bimbo"], ["him", "bo"], -1, "society", "humorous", "contemporary", "transparent", "The male counterpart of bimbo, him whole plus -bo. The humor is in the symmetry.", 0.85],
  ["shero", ["she", "hero"], ["she", "ro"], 1, "society", "informal", "contemporary", "transparent", "A female hero. She whole, hero clipped to -ro.", 0.85],
  ["himpathy", ["him", "sympathy"], ["him", "pathy"], 1, "society", "neutral", "contemporary", "semi-transparent", "Sympathy directed at powerful men, a coined critical term. Him whole, sympathy clipped to -pathy.", 0.85],
  ["brogrammer", ["bro", "programmer"], ["bro", "grammer"], -1, "society", "humorous", "contemporary", "transparent", "A bro who programs. Bro whole, programmer clipped to -grammer.", 0.85],
  ["broetry", ["bro", "poetry"], ["bro", "etry"], 1, "society", "humorous", "contemporary", "semi-transparent", "Poetry by or for bros. Bro whole, poetry clipped to -etry.", 0.8],
  ["brofessional", ["bro", "professional"], ["bro", "fessional"], -1, "society", "humorous", "contemporary", "semi-transparent", "Professional, bro style. Bro whole, professional clipped to -fessional.", 0.8],
  // Overlap and literary coinages.
  ["slanguage", ["slang", "language"], ["slang", "language"], 1, "humor-slang", "informal", "established", "transparent", "Slang as a language, sharing the lang stretch: s- + language with slang inside it. The overlap hides the seam.", 0.9, { overlap: 4 }],
  ["sexpert", ["sex", "expert"], ["sex", "expert"], -1, "humor-slang", "humorous", "contemporary", "transparent", "An expert on sex, sharing the ex stretch. Sex whole, expert whole, two letters doing double duty.", 0.85, { overlap: 2 }],
  ["anecdotage", ["anecdote", "dotage"], ["anecdot", "age"], 1, "humor-slang", "literary", "dated", "semi-transparent", "Anecdotes in one's dotage, pivoting on the shared dot stretch with anecdote's final e dropped. A literary blend that reads as one coined word.", 0.85],
  ["guesstimate", ["guess", "estimate"], ["guess", "timate"], 1, "everyday", "informal", "established", "transparent", "A guess dressed as an estimate. Guess whole, estimate clipped to -timate.", 0.95],
  ["fantabulous", ["fantastic", "fabulous"], ["fant", "abulous"], -2, "humor-slang", "humorous", "contemporary", "transparent", "Fantastic and fabulous at once. Fant- plus -abulous; both sources are co-heads because both praises hold.", 0.9],
  ["ginormous", ["gigantic", "enormous"], ["gi", "normous"], -2, "humor-slang", "humorous", "established", "transparent", "Gigantic and enormous. Gi- plus -normous; the size words spliced for extra size.", 0.9],
  ["absotively", ["absolute", "positively"], ["abso", "tively"], -2, "humor-slang", "humorous", "dated", "semi-transparent", "Absolutely and positively, spliced for emphasis, with posilutely as its mirror. A dated joke that still unpacks.", 0.85],
  ["posilutely", ["positively", "absolutely"], ["posi", "lutely"], -2, "humor-slang", "humorous", "dated", "semi-transparent", "Positively and absolutely, the mirror of absotively. Posi- plus -lutely.", 0.85],
  ["galumph", ["gallop", "triumph"], ["gal", "umph"], -2, "humor-slang", "literary", "established", "semi-transparent", "Carroll's gallop of triumph. Gal- plus -umph; the gloss travelled with the word into ordinary use.", 0.9],
  ["chortle", ["chuckle", "snort"], ["ch", "ortle"], -2, "humor-slang", "literary", "established", "opaque", "Carroll's chuckle-snort. Ch- plus -ortle respelt from snort's middle; read whole now, which is literary success.", 0.8],
  ["slithy", ["slimy", "lithe"], ["sli", "thy"], -2, "humor-slang", "literary", "dated", "opaque", "Carroll's lithe-and-slimy, sli- plus -thy respelt. Without the gloss the sources are silent; with it, exact.", 0.8, { nameKind: "fictional" }],
  ["mimsy", ["miserable", "flimsy"], ["mim", "sy"], -2, "humor-slang", "literary", "dated", "opaque", "Carroll's miserable and flimsy. Mim- plus -sy; a fictional adjective that stayed in its poem.", 0.8, { nameKind: "fictional" }],
  ["meld", ["melt", "weld"], ["m", "eld"], -2, "everyday", "neutral", "established", "semi-transparent", "Melt and weld into one. One letter of melt beside -eld; both verbs hold at once.", 0.85],
  ["squiggle", ["squirm", "wiggle"], ["squi", "ggle"], -2, "everyday", "informal", "established", "semi-transparent", "A squirming wiggle, by the usual account — stated at lower confidence because expressive words resist tidy splices.", 0.65],
];

export const BLEND_EXAMPLES: readonly BlendEntry[] = Object.freeze(
  BLEND_ROWS.map(
    ([
      word, sources, kept, headIndex, field, register, currency,
      recoverability, note, confidence, extras,
    ]) =>
      Object.freeze({
        word,
        sources: Object.freeze([...sources]),
        kept: Object.freeze([...kept]),
        overlapLetters: extras?.overlap ?? 0,
        spliceKind: spliceKindOf(sources, kept, extras?.overlap ?? 0) as BlendEntry["spliceKind"],
        recoverability,
        headIndex: headIndex === -2 ? null : headIndex === -1 ? null : headIndex,
        coHead: headIndex === -2,
        field,
        register,
        currency,
        nameKind: extras?.nameKind ?? "common",
        ...(extras?.splinter ? { splinter: extras.splinter } : {}),
        note,
        confidence,
      }),
  ),
);

const BLEND_BY_WORD = new Map(BLEND_EXAMPLES.map((e) => [e.word, e]));

/** Authored blend entry for a word, when listed. */
export function blendEntry(word: string): BlendEntry | undefined {
  return BLEND_BY_WORD.get(normalizeBlendTerm(word));
}

// ---------------------------------------------------------------------------
// Lookalikes: apparent splices left whole
// ---------------------------------------------------------------------------

export type BlendLookalikeKind =
  | "intact-compound"
  | "acronym"
  | "derivation"
  | "borrowing"
  | "anagram-reversal"
  | "single-source-clipping"
  | "folk-etymology"
  | "eponym-place"
  | "disputed-splice"
  | "coinage";

export const BLEND_LOOKALIKE_KINDS: readonly BlendLookalikeKind[] = [
  "intact-compound", "acronym", "derivation", "borrowing",
  "anagram-reversal", "single-source-clipping", "folk-etymology",
  "eponym-place", "disputed-splice", "coinage",
];

export interface BlendLookalike {
  word: string;
  /** The splice the letters invite, in reading order. */
  apparentSources: readonly string[];
  kind: BlendLookalikeKind;
  note: string;
  confidence: number;
}

// [word, apparentSources, kind, note, confidence]
type LookalikeRow = readonly [
  string,
  readonly string[],
  BlendLookalikeKind,
  string,
  number,
];

const LOOKALIKE_ROWS: readonly LookalikeRow[] = [
  ["software", ["soft", "ware"], "intact-compound", "Soft + ware, both whole: a compound coined against hardware. Its splinter -ware builds blends, but software itself is not one.", 0.95],
  ["hardware", ["hard", "ware"], "intact-compound", "Hard + ware, both whole. The compound that software answered; compoundDepth.ts owns the reading.", 0.95],
  ["steampunk", ["steam", "punk"], "intact-compound", "Steam + punk, both whole, however blend-like the -punk family feels. Cyberpunk clips its first source; steampunk does not.", 0.9],
  ["hashtag", ["hash", "tag"], "intact-compound", "Hash + tag, both whole. A compound naming a symbol and its job.", 0.95],
  ["smartphone", ["smart", "phone"], "intact-compound", "Smart + phone, both whole. The parts predict the whole without any clipping.", 0.95],
  ["breakfast", ["break", "fast"], "intact-compound", "Break + fast, both whole — the compound that brunch then clipped. A source of a blend is not itself a blend.", 0.9],
  ["notebook", ["note", "book"], "intact-compound", "Note + book, both whole. No material is lost, so no splice is claimed.", 0.95],
  ["laser", ["light", "amplification", "stimulated", "emission", "radiation"], "acronym", "Initial letters pronounced as a word. Acronyms compress a phrase; blends splice words. etymologyDepth.ts owns the formation.", 0.95],
  ["radar", ["radio", "detection", "ranging"], "acronym", "Initial letters, read forwards and backwards alike. Not a splice of radio + dar.", 0.95],
  ["scuba", ["self", "contained", "underwater", "breathing", "apparatus"], "acronym", "Initial letters gone lowercase as an ordinary word. The phrase is the source, not two spliced words.", 0.95],
  ["snafu", ["situation", "normal", "all", "fouled", "up"], "acronym", "Initial letters of a rueful phrase. Filed as an acronym; the exact wording varies by teller.", 0.8],
  ["larp", ["live", "action", "role", "play"], "acronym", "Initial letters of live action role play. Cosplay is the blend in this family; larp is the acronym.", 0.9],
  ["nimby", ["not", "in", "my", "back", "yard"], "acronym", "Initial letters of a stance. A phrase compressed, not two words spliced.", 0.9],
  ["selfie", ["self", "ie"], "derivation", "Self plus the -ie ending. One source and a suffix is derivation; suffixDepth.ts owns the ending.", 0.9],
  ["fandom", ["fan", "dom"], "derivation", "Fan plus -dom. The kingdom ending does the work; no second source is spliced.", 0.9],
  ["emoji", ["emotion", "icon"], "borrowing", "Not emotion + icon: a Japanese compound (e, picture + moji, character) borrowed whole. Emoticon is the English blend it is confused with.", 0.95],
  ["anime", ["animation"], "borrowing", "Animation clipped in Japanese and borrowed back. One source, shortened abroad; not an English splice.", 0.85],
  ["spandex", ["expands"], "anagram-reversal", "An anagram of expands, chosen to say what the fabric does. Letter play, not a splice of span + dex.", 0.9],
  ["evian", ["naive"], "anagram-reversal", "Naive reversed, by brand lore. A reversal is not a blend, however neat the story.", 0.7],
  ["vegan", ["vegetarian"], "single-source-clipping", "Coined from vegetarian alone, taking its first and last letters. One source clipped is not two sources spliced; -gan later became a splinter.", 0.9],
  ["meme", ["mimeme"], "single-source-clipping", "Coined by clipping mimeme on the gene pattern. One source shortened by design, not a splice.", 0.85],
  ["posh", ["port", "out", "starboard", "home"], "folk-etymology", "The ticket-stub acronym story is a folk etymology with no evidence behind it. Named here so the tidy story is not repeated as fact.", 0.9],
  ["golf", ["gentlemen", "only", "ladies", "forbidden"], "folk-etymology", "The gentlemen-only acronym is invented. Golf is an older word with an ordinary history; etymologyDepth.ts owns it.", 0.9],
  ["hamburger", ["hamburg", "er"], "eponym-place", "From Hamburg plus -er, a place derivation. -burger later escaped as a splinter (cheeseburger), which is the blend story.", 0.9],
  ["frankfurter", ["frankfurt", "er"], "eponym-place", "From Frankfurt plus -er. Place plus ending, not frank + furter.", 0.9],
  ["sandwich", ["sandwich"], "eponym-place", "Named for a title and a town, not sand + wich. Eponyms split worst of all; the word is left whole.", 0.9],
  ["stan", ["stalker", "fan"], "disputed-splice", "Often explained as stalker + fan, but the song character Stan is the documented source. The splice is disputed, so it is not claimed.", 0.75],
  ["humongous", ["huge", "monstrous"], "disputed-splice", "Huge plus monstrous, or tremendous, or neither: the splice is guessed, not documented. Left whole with the dispute named.", 0.7],
  ["tween", ["teen", "between"], "disputed-splice", "Teen plus between is the tidy story; the form may simply be tw- plus -een. Disputed, so not claimed as a splice.", 0.7],
  ["quark", ["quark"], "coinage", "A deliberate coinage with a literary echo, not a splice of any two words. Invention is its own formation.", 0.9],
  ["blurb", ["blurb"], "coinage", "Coined for a book jacket, source words unknown and probably none. A coinage, not a blend.", 0.85],
  ["kodak", ["kodak"], "coinage", "Invented letters chosen for sound and trademark. No sources were spliced; that was the point.", 0.9],
];

export const BLEND_LOOKALIKES: readonly BlendLookalike[] = Object.freeze(
  LOOKALIKE_ROWS.map(([word, apparentSources, kind, note, confidence]) =>
    Object.freeze({
      word,
      apparentSources: Object.freeze([...apparentSources]),
      kind,
      note,
      confidence,
    }),
  ),
);

const LOOKALIKE_BY_WORD = new Map(BLEND_LOOKALIKES.map((e) => [e.word, e]));

/** Lookalike entry for a word, when listed. */
export function blendLookalike(word: string): BlendLookalike | undefined {
  return LOOKALIKE_BY_WORD.get(normalizeBlendTerm(word));
}

// ---------------------------------------------------------------------------
// Splinters: fragments that escaped and built families
// ---------------------------------------------------------------------------

export interface BlendSplinter {
  /** Display form ("-aholic", "cyber-"). */
  fragment: string;
  position: "initial" | "final";
  /** The blend or word the fragment escaped from. */
  origin: string;
  /** What the fragment now contributes, descriptively. */
  gloss: string;
  examples: readonly string[];
  currency: Exclude<BlendCurrency, "not-applicable" | "unresolved">;
  caution: string;
}

// [fragment, origin, gloss, examples, currency, caution] —
// position is derived from the display form's hyphen.
type SplinterRow = readonly [
  string,
  string,
  string,
  readonly string[],
  BlendSplinter["currency"],
  string,
];

const SPLINTER_ROWS: readonly SplinterRow[] = [
  ["-aholic", "alcoholic, via shopaholic and workaholic", "a person hooked on something", ["workaholic", "shopaholic", "chocoholic", "bookaholic"], "established", "suffixDepth.ts owns the present-day ending reading; this table records the blend it escaped from. The aholic spelling is respelt from alcoholic, not a literal substring of it."],
  ["-gate", "Watergate", "a scandal of a named kind", ["Watergate (the source)", "a coined scandalgate"], "established", "Only context tells a scandal from a gate (floodgate); suffixDepth.ts owns the ending reading."],
  ["-thon", "marathon, via telethon", "an endurance event", ["telethon", "walkathon", "hackathon", "readathon"], "established", "Marathon itself is a place name; -thon is the escaped tail, not a Greek ending."],
  ["-cation", "vacation, via staycation", "a themed or located vacation", ["staycation", "workcation", "daycation", "solocation"], "contemporary", "The splinter keeps vacation's stress pattern; coinages read best with a whole first source."],
  ["-splain", "explain, via mansplain", "condescending explanation by a named kind of explainer", ["mansplain"], "contemporary", "Pejorative by design; the register travels with the splinter."],
  ["-preneur", "entrepreneur, via mompreneur and solopreneur", "a founder of a named kind", ["mompreneur", "solopreneur", "intrapreneur", "kidpreneur"], "contemporary", "Entrepreneur is a borrowing; -preneur is the English splinter cut from it."],
  ["-pocalypse", "apocalypse, via snowpocalypse", "a disaster framed as the end of the world", ["snowpocalypse", "carpocalypse"], "contemporary", "Hyperbole is the point; in straight reporting the splinter editorializes."],
  ["-mageddon", "armageddon, via snowmageddon", "a disaster framed as final battle", ["snowmageddon", "carmageddon"], "contemporary", "Beside -pocalypse for the same storms; the choice is flavor, not scale."],
  ["-ware", "software", "software of a named kind", ["malware", "ransomware", "shareware", "vaporware"], "established", "Software is an intact compound; -ware is its escaped tail, and hardware is not a blend."],
  ["-burger", "hamburger", "a burger of a named kind", ["cheeseburger", "veggieburger", "turkeyburger"], "established", "Hamburger is Hamburg + -er; -burger is the splinter the place name accidentally supplied."],
  ["-scape", "landscape", "a view or scene of a named kind", ["seascape", "cityscape", "moonscape", "soundscape"], "established", "Landscape is a borrowing reshaped; -scape is the escaped tail."],
  ["-zilla", "Godzilla", "a monstrously demanding person or thing", ["bridezilla", "momzilla", "workzilla"], "contemporary", "A brand-born splinter; commercial use answers to trademark, which this module does not check."],
  ["-nomics", "economics", "the economic policy of a named leader or era", ["Reaganomics", "Abenomics", "Bidenomics"], "established", "Proper-name coinages; capitalization usually keeps the person visible."],
  ["-verse", "universe, via metaverse", "a fictional or virtual universe", ["metaverse", "multiverse (prefix form)", "spider-verse"], "contemporary", "Multiverse is a prefix form, not a blend; -verse coinages file beside it anyway."],
  ["-fluencer", "influencer, via finfluencer", "an influencer in a named niche", ["finfluencer", "momfluencer", "petfluencer", "bookfluencer"], "contemporary", "Influencer is a derivation; -fluencer is the splinter cut from it."],
  ["-tok", "TikTok, via booktok", "a platform subculture", ["booktok", "foodtok", "cleantok"], "contemporary", "A brand-born splinter naming communities, not features."],
  ["-cast", "broadcast, via podcast", "a cast or stream of a named kind", ["podcast", "webcast", "screencast", "simulcast"], "established", "Broadcast is a compound; -cast is its escaped tail."],
  ["-inar", "seminar, via webinar", "an online seminar", ["webinar"], "established", "A one-member family so far; listed because webinar's tail is visibly detachable."],
  ["-quel", "sequel, via prequel", "a sequel positioned in a named way", ["prequel", "midquel", "legacyquel", "requel"], "contemporary", "Sequel is a borrowing; -quel is the splinter cut from it."],
  ["-ati", "literati, via digerati and glitterati", "an in-crowd of a named kind", ["digerati", "glitterati", "culturati"], "dated", "The family already sounds period; new -ati coinages read as retro."],
  ["-tech", "technology, via fintech and biotech", "a technology sector", ["fintech", "edtech", "healthtech", "agtech", "femtech"], "contemporary", "Sector labels, not devices; the first fragment names the industry, not the tool."],
  ["-doodle", "labradoodle", "a poodle cross of a named kind", ["labradoodle", "goldendoodle", "bernedoodle", "sheepadoodle"], "contemporary", "The family respells poodle's tail as -doodle; labradoodle itself splices labrad- + -oodle."],
  ["-poo", "poodle, via cockapoo", "a small poodle cross", ["cockapoo", "cavapoo", "maltipoo", "shihpoo"], "contemporary", "Beside -doodle for the same crosses; size and fashion choose the splinter."],
  ["-tarian", "vegetarian, via flexitarian", "an eating identity", ["flexitarian", "pescatarian", "reducetarian"], "contemporary", "Vegetarian is a derivation; -tarian is the splinter cut from it."],
  ["-gan", "vegan, via freegan", "a vegan variant", ["freegan", "beegan"], "contemporary", "Vegan is a single-source clipping; -gan is the splinter it later supplied."],
  ["-ceutical", "pharmaceutical, via nutraceutical", "a product with pharmaceutical framing", ["nutraceutical", "cosmeceutical"], "contemporary", "Commercial register; the splinter borrows medical authority, which is a claim to check, not a fact."],
  ["-ome", "genome", "the totality of a named kind", ["genome", "proteome", "metabolome", "connectome", "exposome"], "established", "Genome is itself a blend (gene + chromosome); -ome now means the whole set."],
  ["-ar", "star, via pulsar", "a compact stellar object", ["pulsar", "magnetar", "blazar"], "established", "Star clipped to -ar; the splinter files objects, not ordinary stars."],
  ["-tron", "electron, via positron", "a particle or device of a named kind", ["positron", "neutron (combining form)", "cyclotron (combining form)"], "established", "Many -tron names are combining forms, not blends; positron is the splice that shows the cut."],
  ["-tronics", "electronics, via mechatronics", "a field blending electronics with a named domain", ["mechatronics", "spintronics", "twistronics"], "contemporary", "Field names, not devices; the first source names the partner discipline."],
  ["-onics", "electronics, via avionics", "electronics of a named domain", ["avionics", "phononics", "plasmonics"], "established", "The shorter electronics splinter, beside -tronics."],
  ["-punk", "cyberpunk", "a genre stance toward a named technology or era", ["cyberpunk", "biopunk", "steampunk (intact compound)"], "established", "Many -punk names are intact compounds (steampunk); the splinter is real, the splice often is not."],
  ["-tainment", "entertainment, via infotainment and edutainment", "a hybrid format with entertainment", ["infotainment", "edutainment", "advertainment", "politainment"], "established", "The hybrid is the point; the splinter does not say whether the other half survived."],
  ["-umentary", "documentary, via mockumentary", "a documentary-format hybrid", ["mockumentary", "rockumentary", "shockumentary"], "established", "Format labels; a -umentary may be fiction wearing documentary clothes."],
  ["-com", "comedy, via sitcom", "a comedy format", ["sitcom", "romcom", "zomcom"], "established", "Sitcom clips both sources; later -com coinages clip only comedy."],
  ["-medy", "comedy, via dramedy", "a comedy hybrid", ["dramedy", "traumedy"], "contemporary", "Beside -com for the same genre work; -medy keeps more of comedy audible."],
  ["-demic", "epidemic, via infodemic and syndemic", "an outbreak of a named kind", ["infodemic", "twindemic", "syndemic"], "contemporary", "Epidemic is a borrowing; -demic is the splinter cut from it."],
  ["-moon", "honeymoon, via babymoon", "a trip marking a named occasion", ["babymoon", "minimoon", "familymoon", "buddymoon"], "contemporary", "Honeymoon is an intact compound; -moon is its escaped tail."],
  ["-tel", "hotel, via motel", "lodging of a named kind", ["motel", "condotel", "boatel"], "established", "Hotel is a borrowing; -tel and -el are the tails motel cut from it."],
  ["-cam", "camera, via webcam", "a camera of a named placement", ["webcam", "dashcam", "bodycam", "nannycam", "digicam"], "established", "Camera clipped to cam- first; -cam is that clipping in final position."],
  ["-fic", "fiction, via fanfic", "fiction of a named kind", ["fanfic"], "contemporary", "A small family; -fic keeps fiction's opening, against the usual tail-keeping splinter."],
  ["-cel", "celibate, via incel", "a celibacy label", ["incel", "femcel", "volcel"], "contemporary", "Pejorative labels; recorded for the charge they carry, not endorsed."],
  ["-ennial", "millennial, via xennial", "a generation between named generations", ["xennial", "zillennial"], "contemporary", "Millennial is a derivation; -ennial is the splinter cut from it."],
  ["-metrics", "metrics, via econometrics and altmetrics", "measurement of a named domain", ["econometrics", "altmetrics", "bibliometrics (combining form)"], "established", "Many -metrics names are combining forms; the splinter files measuring fields either way."],
  ["-mat", "automat, via laundromat", "an automated service of a named kind", ["laundromat"], "dated", "Automat is itself clipped; -mat coinages now read as period signage."],
  ["-alyzer", "analyzer, via breathalyzer", "an analyzing instrument", ["breathalyzer"], "established", "A one-member family; listed because breathalyzer's tail is visibly detachable."],
  ["cyber-", "cybernetics, via cyberpunk and cyberspace", "networked or digital", ["cyberpunk", "cyberspace", "cybercrime"], "established", "Cybernetics is a coinage from Greek; cyber- is the English splinter cut from it."],
  ["info-", "information, via infomercial and infotainment", "information-framed", ["infomercial", "infotainment", "infographic", "infodemic"], "established", "Info is also a free clipping; info- coinages file as blends only when a second source is clipped too."],
  ["franken-", "Frankenstein, via frankenfood", "assembled or engineered, framed as monstrous", ["frankenfood", "frankenstorm", "frankenfish"], "contemporary", "Pejorative framing from a novel's creature; the register travels with the splinter."],
  ["docu-", "documentary, via docudrama", "documentary-format", ["docudrama", "docuseries", "docufiction"], "contemporary", "Docu- keeps documentary's opening; the head that follows names the format."],
  ["eco-", "ecology, via ecotourism", "ecology-minded", ["ecotourism", "ecopreneur"], "established", "Eco- also clips economy in some coinages; context decides which source was spliced."],
  ["e-", "electronic, via email and ecommerce", "electronic or online", ["email", "ecommerce", "ebook (intact head)"], "dated", "The e- wave has passed; new e- coinages read as period, and many are intact compounds."],
];

export const BLEND_SPLINTERS: readonly BlendSplinter[] = Object.freeze(
  SPLINTER_ROWS.map(([fragment, origin, gloss, examples, currency, caution]) =>
    Object.freeze({
      fragment,
      position: fragment.startsWith("-")
        ? ("final" as const)
        : ("initial" as const),
      origin,
      gloss,
      examples: Object.freeze([...examples]),
      currency,
      caution,
    }),
  ),
);

const SPLINTER_BY_FRAGMENT = new Map(
  BLEND_SPLINTERS.map((s) => [s.fragment, s]),
);

/** Splinter entry by display form ("-aholic", "cyber-"). */
export function blendSplinter(fragment: string): BlendSplinter | undefined {
  return SPLINTER_BY_FRAGMENT.get(fragment.trim().toLowerCase());
}

// ---------------------------------------------------------------------------
// Caller lexicon: the writer's own blend tagging wins
// ---------------------------------------------------------------------------

export interface BlendLexiconEntry {
  /** The blend as written, normalized. */
  word: string;
  /** Source words in splice order, as the writer files them. */
  sources: readonly string[];
  /**
   * Fragment kept from each source. Absent fragments are
   * inferred where a plain splice rebuilds the word; a
   * respelling that cannot be inferred is kept as filed
   * and noted, never corrected.
   */
  kept?: readonly string[];
  overlapLetters?: number;
  spliceKind?: Exclude<
    BlendSpliceKind, "not-applicable" | "unresolved"
  >;
  recoverability?: Exclude<
    BlendRecoverability, "not-applicable" | "unresolved"
  >;
  /**
   * Index of the head source. Null states the head is
   * outside; absent leaves headedness to coHead or open.
   */
  headIndex?: number | null;
  coHead?: boolean;
  field?: Exclude<BlendField, "not-applicable" | "unresolved">;
  register?: Exclude<BlendRegister, "not-applicable" | "unresolved">;
  currency?: Exclude<BlendCurrency, "not-applicable" | "unresolved">;
  nameKind?: Exclude<BlendNameKind, "not-applicable" | "unresolved">;
  splinter?: string;
  gloss?: string;
  note?: string;
  /** 0..1; absent reads as the writer's authority, 0.9. */
  confidence?: number;
}

const SPLICE_SET = new Set<string>(BLEND_SPLICE_KINDS);
const RECOVERABILITY_SET = new Set<string>(BLEND_RECOVERABILITIES);
const FIELD_SET = new Set<string>(BLEND_FIELDS);
const REGISTER_SET = new Set<string>(BLEND_REGISTERS);
const CURRENCY_SET = new Set<string>(BLEND_CURRENCIES);
const NAME_KIND_SET = new Set<string>(BLEND_NAME_KINDS);

function cleanText(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.trim().replace(/\s+/g, " ").slice(0, max);
  return text || undefined;
}

function cleanTerm(value: unknown): string {
  if (typeof value !== "string") return "";
  return normalizeWord(value)
    .replace(/’/g, "'")
    .replace(/[^a-z0-9' -]/g, "");
}

function cleanSource(value: unknown): string {
  if (typeof value !== "string") return "";
  return normalizeWord(value)
    .replace(/’/g, "'")
    .replace(/[^a-z0-9']/g, "")
    .slice(0, 40);
}

/**
 * Validate untrusted caller lexicon data (saved blend
 * tagging, imported glossaries, coined-word lists).
 * Invalid entries drop out; a repeated word keeps its last
 * definition. Capped at 500 entries. Sources and kept
 * fragments are kept as the writer filed them even when
 * they do not rebuild the spelling (a coined respelling
 * is the writer's to make); the reading notes the mismatch
 * instead of correcting it.
 */
export function sanitizeBlendLexicon(raw: unknown): BlendLexiconEntry[] {
  if (!Array.isArray(raw)) return [];
  const byWord = new Map<string, BlendLexiconEntry>();
  for (const item of raw.slice(0, 2000)) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const word = cleanTerm(record.word);
    if (!word || !Array.isArray(record.sources)) continue;
    const sources = record.sources
      .slice(0, 3)
      .map(cleanSource)
      .filter(Boolean);
    if (sources.length < 2) continue;
    const entry: BlendLexiconEntry = { word, sources };
    if (Array.isArray(record.kept)) {
      const kept = record.kept
        .slice(0, 3)
        .map(cleanSource)
        .filter(Boolean);
      if (kept.length === sources.length) entry.kept = kept;
    }
    if (
      typeof record.overlapLetters === "number" &&
      Number.isInteger(record.overlapLetters) &&
      record.overlapLetters >= 0 &&
      record.overlapLetters <= 12
    ) {
      entry.overlapLetters = record.overlapLetters;
    }
    if (
      typeof record.spliceKind === "string" &&
      SPLICE_SET.has(record.spliceKind) &&
      record.spliceKind !== "not-applicable" &&
      record.spliceKind !== "unresolved"
    ) {
      entry.spliceKind = record.spliceKind as BlendLexiconEntry["spliceKind"];
    }
    if (
      typeof record.recoverability === "string" &&
      RECOVERABILITY_SET.has(record.recoverability) &&
      record.recoverability !== "not-applicable" &&
      record.recoverability !== "unresolved"
    ) {
      entry.recoverability =
        record.recoverability as BlendLexiconEntry["recoverability"];
    }
    if (record.headIndex === null) {
      entry.headIndex = null;
    } else if (
      typeof record.headIndex === "number" &&
      Number.isInteger(record.headIndex) &&
      record.headIndex >= 0 &&
      record.headIndex < sources.length
    ) {
      entry.headIndex = record.headIndex;
    }
    if (typeof record.coHead === "boolean") entry.coHead = record.coHead;
    if (
      typeof record.field === "string" &&
      FIELD_SET.has(record.field) &&
      record.field !== "not-applicable" &&
      record.field !== "unresolved"
    ) {
      entry.field = record.field as BlendLexiconEntry["field"];
    }
    if (
      typeof record.register === "string" &&
      REGISTER_SET.has(record.register) &&
      record.register !== "not-applicable" &&
      record.register !== "unresolved"
    ) {
      entry.register = record.register as BlendLexiconEntry["register"];
    }
    if (
      typeof record.currency === "string" &&
      CURRENCY_SET.has(record.currency) &&
      record.currency !== "not-applicable" &&
      record.currency !== "unresolved"
    ) {
      entry.currency = record.currency as BlendLexiconEntry["currency"];
    }
    if (
      typeof record.nameKind === "string" &&
      NAME_KIND_SET.has(record.nameKind) &&
      record.nameKind !== "not-applicable" &&
      record.nameKind !== "unresolved"
    ) {
      entry.nameKind = record.nameKind as BlendLexiconEntry["nameKind"];
    }
    const splinter = cleanText(record.splinter, 24);
    if (splinter) entry.splinter = splinter.toLowerCase();
    const gloss = cleanText(record.gloss, 240);
    if (gloss) entry.gloss = gloss;
    const note = cleanText(record.note, 240);
    if (note) entry.note = note;
    if (
      typeof record.confidence === "number" &&
      Number.isFinite(record.confidence)
    ) {
      entry.confidence = Math.max(0, Math.min(1, record.confidence));
    }
    byWord.set(word, entry);
    if (byWord.size >= 500) break;
  }
  return [...byWord.values()];
}

export interface BlendOptions {
  /**
   * Words the caller knows stand alone (dictionary, saved
   * words, document vocabulary). Both sources of a splice
   * attested here make an attested-splice candidate;
   * absence never proves a source is not a word, it leaves
   * the word unresolved. Candidate search runs only when
   * this list is supplied.
   */
  knownWords?: readonly string[];
  /** The writer's own blend tagging; wins word for word. */
  lexicon?: readonly BlendLexiconEntry[];
  /** Candidate / result cap. */
  limit?: number;
  /** Shortest kept fragment a candidate may use. Default 2. */
  minKeep?: number;
}

/** Normalized blend term: lowercase, joins kept, edges trimmed. */
export function normalizeBlendTerm(term: string): string {
  return normalizeWord(term)
    .replace(/’/g, "'")
    .replace(/\s*-\s*/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Grouping key for a blend reading: its sources joined
 * with "+", so every brunch files under
 * "breakfast+lunch" while a different splice of the same
 * letters files apart.
 */
export function blendKey(sources: readonly string[]): string {
  return sources.map((source) => cleanSource(source)).filter(Boolean).join("+");
}

/**
 * Where a kept fragment sat inside its source. "respelt"
 * when the fragment is not a substring of the source at
 * all (pix from pics): the splice is real, the spelling
 * was adjusted, and the reading says so.
 */
export function blendFragmentPosition(
  source: string,
  kept: string,
): BlendFragmentPosition {
  const s = cleanSource(source);
  const k = cleanSource(kept);
  if (!s || !k) return "unresolved";
  if (k === s) return "full";
  if (s.startsWith(k)) return "prefix";
  if (s.endsWith(k)) return "suffix";
  if (s.includes(k)) return "infix";
  return "respelt";
}

/**
 * Rebuild a blend spelling from its kept fragments:
 * joined plainly, with overlap letters counted once.
 * A hyphenated word (sci-fi) rebuilds dehyphenated.
 */
export function rebuildBlend(
  kept: readonly string[],
  overlapLetters = 0,
): string {
  const parts = kept.map((fragment) => cleanSource(fragment)).filter(Boolean);
  if (parts.length === 0) return "";
  let out = parts[0];
  for (let i = 1; i < parts.length; i += 1) {
    const overlap =
      i === 1 ? Math.max(0, Math.min(overlapLetters, parts[i].length)) : 0;
    out += parts[i].slice(overlap);
  }
  return out;
}

function rebuildsWord(
  word: string,
  kept: readonly string[],
  overlapLetters: number,
): boolean {
  return rebuildBlend(kept, overlapLetters) === word.replace(/-/g, "");
}

/**
 * Infer kept fragments for caller sources where a plain
 * splice rebuilds the word: first source prefix (or whole)
 * plus second source suffix or prefix (or whole), or an
 * overlap splice. Returns null when no plain splice
 * rebuilds it — a respelling the reading notes instead.
 */
function inferKept(
  word: string,
  sources: readonly string[],
): { kept: string[]; overlapLetters: number } | null {
  const bare = word.replace(/-/g, "");
  if (sources.length !== 2) return null;
  const [first, second] = sources;
  // Every plain splice that rebuilds the word is scored by
  // kept share and balance, so flunch from floating +
  // lunch infers fl + unch rather than f + lunch: the
  // reading that keeps both sources audible wins.
  const options: { kept: string[]; overlapLetters: number; score: number }[] =
    [];
  const consider = (kept: [string, string], overlapLetters: number) => {
    const shares = [
      Math.min(1, kept[0].length / first.length),
      Math.min(1, kept[1].length / second.length),
    ];
    options.push({
      kept,
      overlapLetters,
      // A small overlap penalty: a plain splice that keeps
      // both sources audible beats an overlap reading that
      // merely reuses a letter (fl + unch over fl + lunch),
      // while a true overlap (slang + language) still wins.
      score:
        (0.55 * ((shares[0] + shares[1]) / 2) +
          0.3 * Math.min(...shares) +
          0.15 * (1 - Math.abs(shares[0] - shares[1]))) *
        (overlapLetters > 0 ? 0.9 : 1),
    });
  };
  for (let i = 1; i < bare.length; i += 1) {
    const left = bare.slice(0, i);
    const right = bare.slice(i);
    const leftOk = first === left || first.startsWith(left);
    const rightOk =
      second === right || second.endsWith(right) || second.startsWith(right);
    if (leftOk && rightOk) consider([left, right], 0);
  }
  for (let overlap = 1; overlap <= 6; overlap += 1) {
    for (let i = 1; i + overlap < bare.length; i += 1) {
      const left = bare.slice(0, i + overlap);
      const right = bare.slice(i);
      const leftOk = first === left || first.startsWith(left);
      const rightOk = second === right || second.endsWith(right);
      if (leftOk && rightOk) consider([left, right], overlap);
    }
  }
  options.sort(
    (a, b) =>
      b.score - a.score ||
      a.overlapLetters - b.overlapLetters ||
      b.kept[0].length - a.kept[0].length,
  );
  const best = options[0];
  return best
    ? { kept: best.kept, overlapLetters: best.overlapLetters }
    : null;
}

// ---------------------------------------------------------------------------
// Attested splice candidates for an unlisted word
// ---------------------------------------------------------------------------

export interface BlendCandidate {
  word: string;
  sources: readonly string[];
  kept: readonly string[];
  /** Material dropped from each source; "" when intact. */
  dropped: readonly string[];
  overlapLetters: number;
  spliceKind: BlendSpliceKind;
  /** "breakfast + lunch", for display. */
  label: string;
  key: string;
  /** Kept share of each source, 0..1. */
  keptShares: readonly number[];
  meanKeptShare: number;
  minKeptShare: number;
  /** Word letters over source letters; below 1 is compression. */
  compressionRatio: number;
  /**
   * Recoverability ordering score, 0..1: kept share and
   * balance only. A candidate ranking, not a probability
   * that the splice is the word's real history.
   */
  score: number;
}

export interface FindBlendCandidatesOptions {
  limit?: number;
  /** Shortest kept fragment allowed. Default 2. */
  minKeep?: number;
  /** Also search overlap splices. Default true. */
  includeOverlap?: boolean;
  /** Cap on caller words indexed. Default 20000. */
  maxKnownWords?: number;
}

const round3 = (n: number): number => Math.round(n * 1000) / 1000;

function droppedOf(source: string, kept: string): string {
  if (kept === source) return "";
  if (source.startsWith(kept)) return source.slice(kept.length);
  if (source.endsWith(kept)) return source.slice(0, source.length - kept.length);
  const at = source.indexOf(kept);
  if (at >= 0) return source.slice(0, at) + source.slice(at + kept.length);
  return "";
}

function candidateScore(keptShares: readonly number[]): number {
  const mean =
    keptShares.reduce((sum, share) => sum + share, 0) / keptShares.length;
  const min = Math.min(...keptShares);
  const balance = 1 - Math.abs(keptShares[0] - keptShares[1]);
  return round3(0.55 * mean + 0.3 * min + 0.15 * balance);
}

interface SpliceIndex {
  byPrefix: Map<string, string[]>;
  bySuffix: Map<string, string[]>;
}

function buildSpliceIndex(
  knownWords: readonly string[],
  minKeep: number,
  maxKnownWords: number,
): SpliceIndex {
  const byPrefix = new Map<string, string[]>();
  const bySuffix = new Map<string, string[]>();
  const words = cleanWordList(knownWords)
    .map((word) => word.replace(/-/g, ""))
    .filter((word) => /^[a-z']+$/.test(word))
    .slice(0, Math.max(0, maxKnownWords));
  const push = (map: Map<string, string[]>, key: string, word: string) => {
    const bucket = map.get(key);
    if (bucket) bucket.push(word);
    else map.set(key, [word]);
  };
  for (const word of words) {
    for (let i = minKeep; i <= word.length; i += 1) {
      push(byPrefix, word.slice(0, i), word);
      push(bySuffix, word.slice(word.length - i), word);
    }
  }
  // Shortest sources first: a fragment that keeps most of
  // its source is the more recoverable reading, and the
  // per-split combination cap then keeps the best of them.
  for (const map of [byPrefix, bySuffix]) {
    for (const bucket of map.values()) {
      bucket.sort((a, b) => a.length - b.length || a.localeCompare(b));
    }
  }
  return { byPrefix, bySuffix };
}

function candidatesFromIndex(
  bareWord: string,
  index: SpliceIndex,
  options: FindBlendCandidatesOptions,
): BlendCandidate[] {
  const minKeep = Math.max(
    1,
    Math.floor(options.minKeep ?? 2) || 2,
  );
  const found = new Map<string, BlendCandidate>();
  const consider = (
    sources: readonly [string, string],
    kept: readonly [string, string],
    overlapLetters: number,
  ) => {
    if (sources[0] === bareWord || sources[1] === bareWord) return;
    if (sources[0] === sources[1]) return;
    const kind = spliceKindOf(sources, kept, overlapLetters);
    // Both parts intact is a compound split, not a blend
    // candidate; compoundDepth.ts owns that reading.
    if (kind === "both-intact" || kind === "unresolved") return;
    const dedupeKey = `${sources.join("+")}|${kept.join("|")}|${overlapLetters}`;
    if (found.has(dedupeKey)) return;
    const keptShares = sources.map((source, i) =>
      round3(Math.min(1, kept[i].length / source.length)),
    );
    const sourceLetters = sources.reduce(
      (sum, source) => sum + source.length,
      0,
    );
    found.set(dedupeKey, {
      word: bareWord,
      sources: [...sources],
      kept: [...kept],
      dropped: sources.map((source, i) => droppedOf(source, kept[i])),
      overlapLetters,
      spliceKind: kind,
      label: sources.join(" + "),
      key: blendKey(sources),
      keptShares,
      meanKeptShare: round3(
        keptShares.reduce((sum, share) => sum + share, 0) / keptShares.length,
      ),
      minKeptShare: Math.min(...keptShares),
      compressionRatio:
        sourceLetters === 0 ? 0 : round3(bareWord.length / sourceLetters),
      score: candidateScore(keptShares),
    });
  };
  const combine = (
    firsts: readonly string[] | undefined,
    seconds: readonly string[] | undefined,
    kept: readonly [string, string],
    overlapLetters: number,
  ) => {
    if (!firsts || !seconds) return;
    // Cap combinations per split deterministically; the
    // index buckets are shortest-first, so the cap keeps
    // the most recoverable sources.
    for (const first of firsts.slice(0, 40)) {
      for (const second of seconds.slice(0, 40)) {
        consider([first, second], kept, overlapLetters);
      }
    }
  };
  for (let i = minKeep; i + minKeep <= bareWord.length; i += 1) {
    const left = bareWord.slice(0, i);
    const right = bareWord.slice(i);
    // The first fragment usually opens its source
    // (breakfast -> br), but sometimes closes it
    // (web -> b in blog, iPod -> pod in podcast,
    // internet -> net in netizen), so both ends attest.
    const firsts = [
      ...(index.byPrefix.get(left) ?? []),
      ...(index.bySuffix.get(left) ?? []),
    ];
    combine(firsts, index.bySuffix.get(right), [left, right], 0);
    combine(firsts, index.byPrefix.get(right), [left, right], 0);
  }
  if (options.includeOverlap !== false) {
    for (let overlap = 1; overlap <= 4; overlap += 1) {
      for (let i = 1; i + minKeep <= bareWord.length; i += 1) {
        const left = bareWord.slice(0, i + overlap);
        const right = bareWord.slice(i);
        if (left.length < minKeep || right.length < minKeep) continue;
        if (left.length >= bareWord.length) continue;
        combine(
          index.byPrefix.get(left),
          index.bySuffix.get(right),
          [left, right],
          overlap,
        );
      }
    }
  }
  return [...found.values()]
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.sources[0].length + a.sources[1].length -
          (b.sources[0].length + b.sources[1].length) ||
        a.label.localeCompare(b.label),
    )
    .slice(0, clampLimit(options.limit, 50));
}

/**
 * Splice candidates for an unlisted word from sources the
 * caller attests standing alone: a first source beginning
 * with the word's opening fragment and a second source
 * ending (or beginning) with its closing fragment, plus
 * overlap splices where shared letters do double duty.
 * Candidates are readings to check, not findings — short
 * fragments match many words, so every candidate found is
 * returned in recoverability order instead of one being
 * chosen by fiat. Both-parts-intact splits are excluded:
 * those are compound candidates, owned by
 * compoundDepth.ts.
 */
export function findBlendCandidates(
  word: string,
  knownWords: readonly string[],
  options: FindBlendCandidatesOptions = {},
): BlendCandidate[] {
  const bare = normalizeBlendTerm(word).replace(/-/g, "").replace(/'s$/, "");
  if (bare.length < 3 || knownWords.length === 0) return [];
  const minKeep = Math.max(1, Math.floor(options.minKeep ?? 2) || 2);
  const index = buildSpliceIndex(
    knownWords,
    minKeep,
    options.maxKnownWords ?? 20000,
  );
  return candidatesFromIndex(bare, index, options);
}

// ---------------------------------------------------------------------------
// Single-word blend reading
// ---------------------------------------------------------------------------

export interface BlendMember {
  source: string;
  /** Fragment kept in the blend; "" when none is claimed. */
  kept: string;
  /** Material dropped from the source; "" when intact. */
  dropped: string;
  position: BlendFragmentPosition;
  index: number;
  role: BlendMemberRole;
  /** True when the caller's word list attests the source. */
  attested: boolean;
  /** Share of the source kept, 0..1. */
  keptShare: number;
  /** Share of the blend's letters this fragment carries. */
  letterShare: number;
}

export interface BlendReading {
  /** Normalized word as analyzed ("brunch", "sci-fi"). */
  word: string;
  status: BlendStatus;
  basis: BlendBasis;
  sources: string[];
  kept: string[];
  members: BlendMember[];
  /** "breakfast + lunch", or the word itself when whole. */
  label: string;
  /** Grouping key from the sources; "" when whole. */
  key: string;
  spliceKind: BlendSpliceKind;
  recoverability: BlendRecoverability;
  /** The head source, or null when outside / both / open. */
  head: string | null;
  headIndex: number | null;
  headPosition: BlendHeadPosition;
  /** Sources that are not the head, in splice order. */
  modifiers: string[];
  firstSource: string | null;
  finalSource: string | null;
  sourceCount: number;
  overlapLetters: number;
  splinter?: string;
  field: BlendField;
  register: BlendRegister;
  currency: BlendCurrency;
  nameKind: BlendNameKind;
  /** Letters in the blend, joins excluded. */
  letterCount: number;
  /** Letters in the sources together. */
  sourceLetterCount: number;
  /** Blend letters over source letters; null when whole. */
  compressionRatio: number | null;
  meanKeptShare: number | null;
  minKeptShare: number | null;
  /** Other attested splices worth showing. */
  alternatives: BlendCandidate[];
  confidence: BlendConfidence;
  /** 0..1 where a table states it; a reading aid, not a rank. */
  confidenceScore: number;
  gloss?: string;
  note?: string;
  tableEntry?: BlendEntry;
  lookalike?: BlendLookalike;
  caller?: BlendLexiconEntry;
  ambiguities: string[];
  notes: string[];
}

function headPositionOf(
  status: BlendStatus,
  headIndex: number | null,
  coHead: boolean,
  sourceCount: number,
  headednessKnown: boolean,
): BlendHeadPosition {
  if (status === "not-blend") return "not-applicable";
  if (!headednessKnown) return "unresolved";
  if (coHead) return "both";
  if (headIndex === null) return "none";
  if (headIndex === 0) return "initial";
  if (headIndex === sourceCount - 1) return "final";
  return "medial";
}

function confidenceOf(score: number): BlendConfidence {
  if (score >= 0.85) return "high";
  if (score >= 0.65) return "medium";
  return "low";
}

interface ReadingSeed {
  word: string;
  status: BlendStatus;
  basis: BlendBasis;
  sources: string[];
  kept: string[];
  overlapLetters: number;
  spliceKind: BlendSpliceKind;
  recoverability: BlendRecoverability;
  headIndex: number | null;
  coHead: boolean;
  headednessKnown: boolean;
  field: BlendField;
  register: BlendRegister;
  currency: BlendCurrency;
  nameKind: BlendNameKind;
  splinter?: string;
  confidenceScore: number;
  known: ReadonlySet<string>;
  gloss?: string;
  note?: string;
  tableEntry?: BlendEntry;
  lookalike?: BlendLookalike;
  caller?: BlendLexiconEntry;
  alternatives?: BlendCandidate[];
  ambiguities?: string[];
  notes?: string[];
}

function buildReading(seed: ReadingSeed): BlendReading {
  const letterCount = seed.word.replace(/[^a-z]/g, "").length;
  const keptLetters = seed.kept.reduce(
    (sum, fragment) => sum + fragment.length,
    0,
  );
  const members: BlendMember[] = seed.sources.map((source, index) => {
    const kept = seed.kept[index] ?? "";
    let role: BlendMemberRole = "unresolved";
    if (seed.coHead) role = "co-head";
    else if (seed.headIndex === index) role = "head";
    else if (seed.headednessKnown) role = "modifier";
    return {
      source,
      kept,
      dropped: kept ? droppedOf(source, kept) : "",
      position: kept
        ? blendFragmentPosition(source, kept)
        : "unresolved",
      index,
      role,
      attested: seed.known.has(source),
      keptShare:
        source.length === 0
          ? 0
          : round3(Math.min(1, kept.length / source.length)),
      letterShare:
        keptLetters === 0 ? 0 : round3(kept.length / keptLetters),
    };
  });
  const head =
    seed.headIndex !== null && !seed.coHead
      ? (seed.sources[seed.headIndex] ?? null)
      : null;
  const sourceLetterCount = seed.sources.reduce(
    (sum, source) => sum + source.length,
    0,
  );
  const keptShares = members.map((member) => member.keptShare);
  return {
    word: seed.word,
    status: seed.status,
    basis: seed.basis,
    sources: seed.sources,
    kept: seed.kept,
    members,
    label:
      seed.sources.length >= 2 ? seed.sources.join(" + ") : seed.word,
    key: seed.sources.length >= 2 ? blendKey(seed.sources) : "",
    spliceKind: seed.spliceKind,
    recoverability: seed.recoverability,
    head,
    headIndex: seed.coHead ? null : seed.headIndex,
    headPosition: headPositionOf(
      seed.status,
      seed.headIndex,
      seed.coHead,
      seed.sources.length,
      seed.headednessKnown,
    ),
    modifiers: seed.headednessKnown
      ? seed.sources.filter(
          (_, index) => seed.coHead || index !== seed.headIndex,
        )
      : [],
    firstSource: seed.sources[0] ?? null,
    finalSource: seed.sources[seed.sources.length - 1] ?? null,
    sourceCount: seed.sources.length,
    overlapLetters: seed.overlapLetters,
    ...(seed.splinter ? { splinter: seed.splinter } : {}),
    field: seed.field,
    register: seed.register,
    currency: seed.currency,
    nameKind: seed.nameKind,
    letterCount,
    sourceLetterCount,
    compressionRatio:
      sourceLetterCount === 0
        ? null
        : round3(letterCount / sourceLetterCount),
    meanKeptShare:
      keptShares.length === 0
        ? null
        : round3(
            keptShares.reduce((sum, share) => sum + share, 0) /
              keptShares.length,
          ),
    minKeptShare:
      keptShares.length === 0 ? null : Math.min(...keptShares),
    alternatives: seed.alternatives ?? [],
    confidence: confidenceOf(seed.confidenceScore),
    confidenceScore: seed.confidenceScore,
    ...(seed.gloss ? { gloss: seed.gloss } : {}),
    ...(seed.note ? { note: seed.note } : {}),
    ...(seed.tableEntry ? { tableEntry: seed.tableEntry } : {}),
    ...(seed.lookalike ? { lookalike: seed.lookalike } : {}),
    ...(seed.caller ? { caller: seed.caller } : {}),
    ambiguities: seed.ambiguities ?? [],
    notes: seed.notes ?? [],
  };
}

function wholeReading(
  word: string,
  status: BlendStatus,
  basis: BlendBasis,
  known: ReadonlySet<string>,
  extra: Partial<ReadingSeed> = {},
): BlendReading {
  return buildReading({
    word,
    status,
    basis,
    sources: [],
    kept: [],
    overlapLetters: 0,
    spliceKind: status === "not-blend" ? "not-applicable" : "unresolved",
    recoverability:
      status === "not-blend" ? "not-applicable" : "unresolved",
    headIndex: null,
    coHead: false,
    headednessKnown: false,
    field: status === "not-blend" ? "not-applicable" : "unresolved",
    register: status === "not-blend" ? "not-applicable" : "unresolved",
    currency: status === "not-blend" ? "not-applicable" : "unresolved",
    nameKind: status === "not-blend" ? "not-applicable" : "unresolved",
    confidenceScore: 0,
    known,
    ...extra,
  });
}

/**
 * Read one word as a blend: its sources, kept fragments,
 * splice geometry, recoverability, headedness, field,
 * register, currency, and splinter. Caller lexicon wins;
 * then the authored table; then the lookalike guard; then
 * an attested splice from the caller's word list as a
 * candidate. A word nothing lists and no attested splice
 * rebuilds stays unresolved rather than claimed — spelling
 * alone never proves a blend.
 */
export function analyzeBlend(
  input: string,
  options: BlendOptions = {},
): BlendReading {
  const normalized = normalizeBlendTerm(input);
  const possessive = normalized.endsWith("'s");
  const word = possessive ? normalized.slice(0, -2) : normalized;
  const known = new Set(cleanWordList(options.knownWords ?? []));
  const lexicon = sanitizeBlendLexicon(options.lexicon ?? []);
  const notes: string[] = [];
  if (possessive) {
    notes.push(
      "Possessive 's set aside for the reading; the blend itself is the base word.",
    );
  }

  if (!word || !/[a-z]/.test(word)) {
    return wholeReading("", "unresolved", "unresolved", known, {
      notes: ["Nothing to analyze."],
    });
  }

  // 1. The writer's own tagging wins word for word.
  const caller = lexicon.find((entry) => entry.word === word);
  if (caller) {
    const sources = [...caller.sources];
    let kept = caller.kept ? [...caller.kept] : [];
    let overlapLetters = caller.overlapLetters ?? 0;
    if (kept.length !== sources.length) {
      const inferred = inferKept(word, sources);
      if (inferred) {
        kept = inferred.kept;
        overlapLetters = inferred.overlapLetters;
        notes.push(
          "Kept fragments inferred from the filed sources where a plain splice rebuilds the spelling.",
        );
      } else {
        kept = sources.map(() => "");
        notes.push(
          "The filed sources do not rebuild the spelling by a plain splice; the respelling is kept as filed, not corrected.",
        );
      }
    } else if (!rebuildsWord(word, kept, overlapLetters)) {
      notes.push(
        "The filed kept fragments do not rebuild the spelling; they are kept as filed, not corrected.",
      );
    }
    const spliceKind =
      caller.spliceKind ??
      (kept.some(Boolean)
        ? spliceKindOf(sources, kept, overlapLetters)
        : "unresolved");
    const headednessKnown =
      caller.coHead === true || caller.headIndex !== undefined;
    return buildReading({
      word,
      status: "blend",
      basis: "caller",
      sources,
      kept,
      overlapLetters,
      spliceKind,
      recoverability: caller.recoverability ?? "unresolved",
      headIndex: caller.coHead ? null : (caller.headIndex ?? null),
      coHead: caller.coHead === true,
      headednessKnown,
      field: caller.field ?? "unresolved",
      register: caller.register ?? "unresolved",
      currency: caller.currency ?? "unresolved",
      nameKind: caller.nameKind ?? "unresolved",
      ...(caller.splinter ? { splinter: caller.splinter } : {}),
      confidenceScore: caller.confidence ?? 0.9,
      known,
      ...(caller.gloss ? { gloss: caller.gloss } : {}),
      ...(caller.note ? { note: caller.note } : {}),
      caller,
      notes,
    });
  }

  // A phrase is not a blend unit; open compounds belong to
  // compoundDepth.ts unless the caller filed the phrase.
  if (word.includes(" ")) {
    return wholeReading(word, "unresolved", "unresolved", known, {
      notes: [
        ...notes,
        "A phrase is not read as a blend unit here; open compounds belong to compoundDepth.ts, and a filed phrase belongs in the caller lexicon.",
      ],
    });
  }

  // 2. The authored table.
  const entry = BLEND_BY_WORD.get(word) ??
    BLEND_BY_WORD.get(word.replace(/-/g, ""));
  if (entry) {
    return buildReading({
      word,
      status: "blend",
      basis: "authored-table",
      sources: [...entry.sources],
      kept: [...entry.kept],
      overlapLetters: entry.overlapLetters,
      spliceKind: entry.spliceKind,
      recoverability: entry.recoverability,
      headIndex: entry.headIndex,
      coHead: entry.coHead,
      headednessKnown: true,
      field: entry.field,
      register: entry.register,
      currency: entry.currency,
      nameKind: entry.nameKind,
      ...(entry.splinter ? { splinter: entry.splinter } : {}),
      confidenceScore: entry.confidence,
      known,
      note: entry.note,
      tableEntry: entry,
      notes,
    });
  }

  // 3. The lookalike guard: named and left whole.
  const lookalike = LOOKALIKE_BY_WORD.get(word);
  if (lookalike) {
    return wholeReading(word, "not-blend", "lookalike-table", known, {
      confidenceScore: lookalike.confidence,
      note: lookalike.note,
      lookalike,
      ambiguities: [
        `Apparent splice ${lookalike.apparentSources.join(" + ")} is not claimed: ${lookalike.kind}.`,
      ],
      notes,
    });
  }

  // 4. An attested splice from the caller's word list, as
  // a candidate. Only when the caller supplied the list.
  if (known.size > 0) {
    const candidates = findBlendCandidates(word, [...known], {
      limit: options.limit,
      minKeep: options.minKeep,
    });
    if (candidates.length > 0) {
      const [primary, ...alternatives] = candidates;
      return buildReading({
        word,
        status: "candidate",
        basis: "attested-splice",
        sources: [...primary.sources],
        kept: [...primary.kept],
        overlapLetters: primary.overlapLetters,
        spliceKind: primary.spliceKind,
        recoverability: "unresolved",
        headIndex: null,
        coHead: false,
        headednessKnown: false,
        field: "unresolved",
        register: "unresolved",
        currency: "unresolved",
        nameKind: "unresolved",
        confidenceScore: round3(Math.min(0.65, primary.score * 0.75)),
        known,
        alternatives,
        ambiguities: [
          candidates.length === 1
            ? "One attested splice rebuilds the spelling; attested sources can still be coincidence, so this is a candidate, not a finding."
            : `${candidates.length} attested splices rebuild the spelling; all are shown, because spelling cannot choose among them.`,
          "Headedness, recoverability, field, and register are not read off spelling and stay unresolved for a candidate.",
        ],
        notes,
      });
    }
  }

  // 5. Nothing supplied settles it.
  return wholeReading(word, "unresolved", "unresolved", known, {
    notes: [
      ...notes,
      known.size > 0
        ? "Not in the authored table, and no splice of attested sources rebuilds the spelling; left unresolved rather than guessed."
        : "Not in the authored table, and no caller word list was supplied to attest a splice; left unresolved rather than guessed from spelling.",
    ],
  });
}

/** The head source of a blend reading, when one is claimed. */
export function blendHeadOf(
  word: string,
  options: BlendOptions = {},
): string | null {
  return analyzeBlend(word, options).head;
}

/** One descriptive sentence for a blend reading. */
export function describeBlendReading(reading: BlendReading): string {
  if (reading.status === "blend") {
    const keptLabel = reading.kept.some(Boolean)
      ? ` (${reading.kept.join(" + ")})`
      : "";
    const headClause = reading.head
      ? `the head is ${reading.head}`
      : reading.headPosition === "both"
        ? "both sources are co-heads"
        : reading.headPosition === "none"
          ? "the head sits outside both sources"
          : "headedness is unresolved";
    const recoverability =
      reading.recoverability === "unresolved"
        ? "recoverability unresolved"
        : `${reading.recoverability} in this reading`;
    return (
      `"${reading.word}" is a blend of ${reading.label}${keptLabel}, ` +
      `${reading.spliceKind}, ${recoverability}; ${headClause}.`
    );
  }
  if (reading.status === "candidate") {
    return (
      `"${reading.word}" could splice ${reading.label} ` +
      `(${reading.kept.join(" + ")}), ${reading.spliceKind}; ` +
      `a candidate from attested sources, not a finding.`
    );
  }
  if (reading.status === "not-blend") {
    return `"${reading.word}" is left whole: ${reading.note ?? "a listed lookalike, not a blend."}`;
  }
  return (
    `"${reading.word}" is unresolved as a blend: nothing supplied ` +
    `lists its sources or attests a splice, so no reading is claimed.`
  );
}

// ---------------------------------------------------------------------------
// Coinage: splicing sources the writer supplies
// ---------------------------------------------------------------------------

export interface BlendPronounceability {
  hasVowel: boolean;
  vowelCount: number;
  /** Longest consonant run in the spelling. */
  maxConsonantCluster: number;
  startsWithCluster: boolean;
  endsWithCluster: boolean;
  /** A doubled letter exactly at the splice seam. */
  doubledLetterAtSeam: boolean;
}

/**
 * Spelling pronounceability signals. Letters only: English
 * spelling does not carry pronunciation, so these are
 * surface hints for trying a coinage aloud, never a
 * phonetic claim.
 */
export function blendPronounceability(
  word: string,
  seamIndex?: number,
): BlendPronounceability {
  const bare = word.toLowerCase().replace(/[^a-z]/g, "");
  const vowelCount = (bare.match(/[aeiouy]/g) ?? []).length;
  let maxCluster = 0;
  let run = 0;
  for (const ch of bare) {
    if (/[aeiou]/.test(ch)) {
      run = 0;
    } else {
      run += 1;
      maxCluster = Math.max(maxCluster, run);
    }
  }
  return {
    hasVowel: vowelCount > 0,
    vowelCount,
    maxConsonantCluster: maxCluster,
    startsWithCluster: /^[^aeiou]{3,}/.test(bare),
    endsWithCluster: /[^aeiou]{3,}$/.test(bare),
    doubledLetterAtSeam:
      seamIndex !== undefined &&
      seamIndex > 0 &&
      seamIndex < bare.length &&
      bare[seamIndex - 1] === bare[seamIndex],
  };
}

export interface BlendCoinageCandidate {
  /** The spliced spelling. */
  word: string;
  sources: readonly [string, string];
  kept: readonly [string, string];
  dropped: readonly [string, string];
  overlapLetters: number;
  spliceKind: BlendSpliceKind;
  label: string;
  keptShares: readonly [number, number];
  meanKeptShare: number;
  minKeptShare: number;
  compressionRatio: number;
  pronounceability: BlendPronounceability;
  /**
   * Ordering score, 0..1: blend-shaped compression (about
   * half the source letters kept, neither source buried),
   * less spelling-pronounceability penalties. Orders
   * mechanical splices for inspection; it is not a
   * quality verdict on the coinage.
   */
  score: number;
  seamNotes: string[];
  /** Tables or caller words already claiming this spelling. */
  collisions: string[];
}

export interface SpliceBlendOptions {
  /** Letters kept from the first source (its prefix). */
  keepFirst: number;
  /** Letters kept from the second source. */
  keepSecond: number;
  /** Which end of the second source is kept. Default suffix. */
  secondFrom?: "suffix" | "prefix";
  /** Shared letters counted once, for an overlap splice. */
  overlapLetters?: number;
  knownWords?: readonly string[];
}

function coinageCandidate(
  first: string,
  second: string,
  kept: readonly [string, string],
  overlapLetters: number,
  known: ReadonlySet<string>,
): BlendCoinageCandidate {
  const word = rebuildBlend(kept, overlapLetters);
  const seamIndex = kept[0].length;
  const pronounceability = blendPronounceability(word, seamIndex);
  const keptShares: [number, number] = [
    round3(Math.min(1, kept[0].length / first.length)),
    round3(Math.min(1, kept[1].length / second.length)),
  ];
  // Coinage ordering rewards a blend-shaped compression:
  // enough of each source kept to recognize it, enough
  // dropped that the result is a new word rather than a
  // near-compound. Established blends keep about half
  // their source letters on average.
  const meanShare = (keptShares[0] + keptShares[1]) / 2;
  const minShare = Math.min(...keptShares);
  const balance = 1 - Math.abs(keptShares[0] - keptShares[1]);
  let score =
    0.5 * Math.max(0, 1 - Math.abs(meanShare - 0.55) / 0.55) +
    0.3 * Math.min(1, minShare / 0.4) +
    0.2 * balance;
  if (!pronounceability.hasVowel) score -= 0.25;
  if (pronounceability.maxConsonantCluster >= 4) {
    score -= 0.05 * (pronounceability.maxConsonantCluster - 3);
  }
  if (pronounceability.startsWithCluster) score -= 0.05;
  if (pronounceability.endsWithCluster) score -= 0.05;
  const seamNotes: string[] = [];
  const seam = `${kept[0]}|${kept[1].slice(overlapLetters)}`;
  if (overlapLetters > 0) {
    seamNotes.push(
      `Overlap splice: "${kept[1].slice(0, overlapLetters)}" does double duty at the ${seam} seam, so the join disappears into the shared stretch.`,
    );
  }
  if (pronounceability.doubledLetterAtSeam) {
    seamNotes.push(
      `Doubled "${word[seamIndex]}" at the ${seam} seam; established blends keep such doubles (snaccident), and the eye reads the seam there.`,
    );
  }
  if (/[aeiou]$/.test(kept[0]) && /^[aeiou]/.test(kept[1].slice(overlapLetters))) {
    seamNotes.push(
      `Vowel meets vowel at the ${seam} seam; the spelling may read as one syllable where two are meant. Try it aloud.`,
    );
  }
  if (!pronounceability.hasVowel) {
    seamNotes.push(
      "No vowel letter in the splice; English coinages usually need one to be pronounceable as written.",
    );
  }
  if (pronounceability.maxConsonantCluster >= 4) {
    seamNotes.push(
      `A ${pronounceability.maxConsonantCluster}-consonant run in the spelling; a surface hint to try the coinage aloud, not a phonetic claim.`,
    );
  }
  if (kept[0].length === 1 || kept[1].length === 1) {
    seamNotes.push(
      "A one-letter fragment: hangry and blog show it can work when the other source carries the reading.",
    );
  }
  const collisions: string[] = [];
  const table = BLEND_BY_WORD.get(word);
  if (table) {
    collisions.push(
      `"${word}" is already a listed blend (${table.sources.join(" + ")}): ${table.note}`,
    );
  }
  const lookalike = LOOKALIKE_BY_WORD.get(word);
  if (lookalike) {
    collisions.push(
      `"${word}" is a listed lookalike left whole in ordinary use (${lookalike.kind}); a coinage here would fight the established word.`,
    );
  }
  if (known.has(word)) {
    collisions.push(
      `"${word}" already stands in the caller's word list; the coinage would share its spelling.`,
    );
  }
  return {
    word,
    sources: [first, second],
    kept,
    dropped: [droppedOf(first, kept[0]), droppedOf(second, kept[1])],
    overlapLetters,
    spliceKind: spliceKindOf([first, second], kept, overlapLetters),
    label: `${first} + ${second}`,
    keptShares,
    meanKeptShare: round3((keptShares[0] + keptShares[1]) / 2),
    minKeptShare: Math.min(...keptShares),
    compressionRatio: round3(word.length / (first.length + second.length)),
    pronounceability,
    score: round3(Math.max(0, Math.min(1, score))),
    seamNotes,
    collisions,
  };
}

/**
 * One explicit splice of two sources the writer chose:
 * keep a prefix of the first and a suffix (or prefix) of
 * the second, optionally overlapping shared letters.
 * Returns null when the keep counts cannot splice the
 * sources as asked. Builds a spelling with its signals;
 * it does not judge the coinage.
 */
export function spliceBlend(
  firstInput: string,
  secondInput: string,
  options: SpliceBlendOptions,
): BlendCoinageCandidate | null {
  const first = cleanSource(firstInput);
  const second = cleanSource(secondInput);
  if (!first || !second) return null;
  const keepFirst = Math.floor(options.keepFirst);
  const keepSecond = Math.floor(options.keepSecond);
  if (
    !Number.isFinite(keepFirst) ||
    !Number.isFinite(keepSecond) ||
    keepFirst < 1 ||
    keepSecond < 1 ||
    keepFirst > first.length ||
    keepSecond > second.length
  ) {
    return null;
  }
  const overlapLetters = Math.max(
    0,
    Math.floor(options.overlapLetters ?? 0) || 0,
  );
  const kept: [string, string] = [
    first.slice(0, keepFirst),
    options.secondFrom === "prefix"
      ? second.slice(0, keepSecond)
      : second.slice(second.length - keepSecond),
  ];
  if (overlapLetters > 0) {
    const shared = kept[1].slice(0, overlapLetters);
    if (
      overlapLetters >= kept[0].length ||
      overlapLetters >= kept[1].length ||
      !kept[0].endsWith(shared)
    ) {
      return null;
    }
  }
  const known = new Set(cleanWordList(options.knownWords ?? []));
  return coinageCandidate(first, second, kept, overlapLetters, known);
}

export interface BuildBlendCandidatesOptions {
  /** Candidates returned, best recoverability first. Default 24. */
  limit?: number;
  /** Shortest fragment kept from either source. Default 2. */
  minKeep?: number;
  /** Also generate prefix-prefix splices (sitcom). Default true. */
  includePrefixPrefix?: boolean;
  /** Also generate overlap splices (slanguage). Default true. */
  includeOverlap?: boolean;
  /**
   * Also generate the both-intact join. That spelling is a
   * compound, not a blend, and is labelled both-intact.
   * Default false.
   */
  includeIntactJoin?: boolean;
  knownWords?: readonly string[];
}

export interface BlendCoinageResult {
  first: string;
  second: string;
  candidates: BlendCoinageCandidate[];
  /** Mechanical splices generated before the limit cut. */
  totalGenerated: number;
  notes: string[];
}

/**
 * Mechanical splice candidates from two source words the
 * writer supplies, ordered by source recoverability
 * signals: kept share, balance between the sources, and
 * spelling pronounceability. Order matters — breakfast +
 * lunch and lunch + breakfast splice differently, so call
 * again reversed to see the other family. The builder
 * does not judge the coinage, assign headedness or
 * register, check meaning, or clear trademarks; collisions
 * against the authored tables and the caller's word list
 * are named on each candidate.
 */
export function buildBlendCandidates(
  firstInput: string,
  secondInput: string,
  options: BuildBlendCandidatesOptions = {},
): BlendCoinageResult {
  const first = cleanSource(firstInput);
  const second = cleanSource(secondInput);
  const notes: string[] = [
    "Mechanical splices of the sources supplied, ordered by recoverability signals — an inspection order, not a quality verdict. Headedness, register, and meaning are the writer's intent, recorded through the caller lexicon.",
    "Pronounceability signals are spelling heuristics; letters do not carry pronunciation. Try a coinage aloud before committing it.",
    "Collisions name authored-table and caller-list claims only. Trademark and existing-use checks are not done here.",
    "The same spelling may appear with different kept fragments where two splice readings rebuild it; both are shown.",
  ];
  if (!first || !second) {
    notes.push(
      "Two usable source words are needed; nothing was spliced.",
    );
    return { first, second, candidates: [], totalGenerated: 0, notes };
  }
  const minKeep = Math.max(1, Math.floor(options.minKeep ?? 2) || 2);
  const known = new Set(cleanWordList(options.knownWords ?? []));
  const generated = new Map<string, BlendCoinageCandidate>();
  const add = (
    kept: readonly [string, string],
    overlapLetters: number,
  ) => {
    const kind = spliceKindOf([first, second], kept, overlapLetters);
    if (kind === "both-intact" && options.includeIntactJoin !== true) return;
    const candidate = coinageCandidate(
      first, second, kept, overlapLetters, known,
    );
    const dedupeKey =
      `${candidate.word}|${kept.join("|")}|${overlapLetters}`;
    if (!generated.has(dedupeKey)) generated.set(dedupeKey, candidate);
  };
  for (let i = minKeep; i <= first.length; i += 1) {
    for (let j = minKeep; j <= second.length; j += 1) {
      add(
        [first.slice(0, i), second.slice(second.length - j)],
        0,
      );
      if (options.includePrefixPrefix !== false) {
        add([first.slice(0, i), second.slice(0, j)], 0);
      }
    }
  }
  if (options.includeOverlap !== false) {
    for (let i = minKeep; i <= first.length; i += 1) {
      const left = first.slice(0, i);
      for (let j = minKeep; j <= second.length; j += 1) {
        const right = second.slice(second.length - j);
        const maxOverlap = Math.min(6, left.length - 1, right.length - 1);
        for (let overlap = 1; overlap <= maxOverlap; overlap += 1) {
          if (left.endsWith(right.slice(0, overlap))) {
            add([left, right], overlap);
          }
        }
      }
    }
  }
  const candidates = [...generated.values()].sort(
    (a, b) =>
      b.score - a.score ||
      a.word.length - b.word.length ||
      a.word.localeCompare(b.word) ||
      a.kept.join("|").localeCompare(b.kept.join("|")),
  );
  if (options.includeIntactJoin !== true) {
    notes.push(
      `The both-intact join "${first}${second}" is a compound spelling, not a blend, and is excluded unless includeIntactJoin is set.`,
    );
  }
  return {
    first,
    second,
    candidates: candidates.slice(0, clampLimit(options.limit, 24)),
    totalGenerated: candidates.length,
    notes,
  };
}

// ---------------------------------------------------------------------------
// Grouping a word list by blend family
// ---------------------------------------------------------------------------

export type BlendGroupBy =
  | "head"
  | "first-source"
  | "final-source"
  | "splinter"
  | "field"
  | "key";

export interface BlendGroupMember {
  word: string;
  label: string;
  status: BlendStatus;
  spliceKind: BlendSpliceKind;
  recoverability: BlendRecoverability;
  confidence: BlendConfidence;
}

export interface BlendGroup {
  /** The shared head, source, splinter, field, or key. */
  groupKey: string;
  by: BlendGroupBy;
  members: BlendGroupMember[];
  size: number;
  /** Distinct sources across the family, alphabetical. */
  sources: string[];
  summary: string;
}

export interface BlendGrouping {
  groups: BlendGroup[];
  /** Blends with no family mate in the list, alphabetical. */
  singletons: string[];
  /** Words left whole or unresolved, alphabetical. */
  ungrouped: string[];
  totalWords: number;
  uniqueGroups: number;
}

export interface GroupBlendsOptions extends BlendOptions {
  by?: BlendGroupBy;
  /** Minimum family size to report (default 2). */
  minFamilySize?: number;
  /** Report one-member families too (default false). */
  includeSingletons?: boolean;
  /**
   * Let the list itself attest splice sources, merged with
   * knownWords. Off by default: candidate search is
   * combinatorial and its coincidence rate is high, so
   * attestation is the caller's explicit choice.
   */
  attestFromList?: boolean;
}

function groupKeyOf(reading: BlendReading, by: BlendGroupBy): string | null {
  if (reading.status !== "blend" && reading.status !== "candidate") {
    return null;
  }
  if (by === "head") return reading.head;
  if (by === "first-source") return reading.firstSource;
  if (by === "final-source") return reading.finalSource;
  if (by === "splinter") return reading.splinter ?? null;
  if (by === "field") {
    return reading.field === "unresolved" ||
      reading.field === "not-applicable"
      ? null
      : reading.field;
  }
  return reading.key || null;
}

function readingOptionsFor(
  words: readonly string[],
  options: GroupBlendsOptions,
): BlendOptions {
  return {
    ...options,
    knownWords:
      options.attestFromList === true
        ? [...words, ...(options.knownWords ?? [])]
        : options.knownWords,
  };
}

/**
 * Group a caller word list into blend families: by head
 * (motel / condotel under hotel), by first or final
 * source, by splinter (workaholic / shopaholic under
 * -aholic), by field, or by whole source key. Lookalikes
 * and unresolved words are reported ungrouped, never
 * forced into a family. Candidate splices join only when
 * the caller supplies knownWords or asks the list itself
 * to attest.
 */
export function groupBlends(
  words: readonly string[],
  options: GroupBlendsOptions = {},
): BlendGrouping {
  const cleaned = [
    ...new Set(words.map(normalizeBlendTerm).filter(Boolean)),
  ];
  const by = options.by ?? "splinter";
  const readingOptions = readingOptionsFor(cleaned, options);
  const byKey = new Map<string, BlendReading[]>();
  const ungrouped: string[] = [];
  for (const word of cleaned) {
    const reading = analyzeBlend(word, readingOptions);
    const key = groupKeyOf(reading, by);
    if (!key) {
      ungrouped.push(word);
      continue;
    }
    const bucket = byKey.get(key) ?? [];
    bucket.push(reading);
    byKey.set(key, bucket);
  }
  const minSize = Math.max(
    1,
    Math.floor(options.minFamilySize ?? 2) || 2,
  );
  const groups: BlendGroup[] = [];
  const singletons: string[] = [];
  for (const [key, readings] of byKey) {
    const members: BlendGroupMember[] = readings
      .map((r) => ({
        word: r.word,
        label: r.label,
        status: r.status,
        spliceKind: r.spliceKind,
        recoverability: r.recoverability,
        confidence: r.confidence,
      }))
      .sort((x, y) => x.word.localeCompare(y.word));
    if (
      (members.length < minSize || members.length === 1) &&
      !options.includeSingletons
    ) {
      singletons.push(...members.map((m) => m.word));
      continue;
    }
    const sources = new Set<string>();
    for (const reading of readings) {
      for (const source of reading.sources) sources.add(source);
    }
    groups.push({
      groupKey: key,
      by,
      members,
      size: members.length,
      sources: [...sources].sort(),
      summary:
        `${members.length} blend${members.length === 1 ? "" : "s"} ` +
        `share the ${by} "${key}"` +
        `${sources.size ? ` from sources ${[...sources].sort().join(", ")}` : ""}.`,
    });
  }
  groups.sort(
    (a, b) => b.size - a.size || a.groupKey.localeCompare(b.groupKey),
  );
  return {
    groups: groups.slice(0, clampLimit(options.limit, 200)),
    singletons: singletons.sort(),
    ungrouped: ungrouped.sort(),
    totalWords: cleaned.length,
    uniqueGroups: byKey.size,
  };
}

export interface BlendMate {
  word: string;
  label: string;
  /** What is shared with the query blend. */
  shared: "source" | "head" | "splinter" | "field" | "key";
  sharedPart: string;
  status: BlendStatus;
  spliceKind: BlendSpliceKind;
  recoverability: BlendRecoverability;
}

/**
 * Blends in the caller's list that share a source, head,
 * splinter, field, or whole source key with the query,
 * query excluded. Shared source outranks splinter, which
 * outranks head and field, in the reported match.
 */
export function findBlendMates(
  word: string,
  words: readonly string[],
  options: GroupBlendsOptions = {},
): BlendMate[] {
  const cleaned = [
    ...new Set(words.map(normalizeBlendTerm).filter(Boolean)),
  ];
  const readingOptions = readingOptionsFor(cleaned, options);
  const query = analyzeBlend(word, readingOptions);
  if (query.status !== "blend" && query.status !== "candidate") {
    return [];
  }
  const mates: BlendMate[] = [];
  for (const candidate of cleaned) {
    if (candidate === query.word) continue;
    const reading = analyzeBlend(candidate, readingOptions);
    if (reading.status !== "blend" && reading.status !== "candidate") {
      continue;
    }
    let shared: BlendMate["shared"] | null = null;
    let sharedPart = "";
    const sharedSource = query.sources.find((source) =>
      reading.sources.includes(source),
    );
    if (query.key && reading.key === query.key) {
      shared = "key";
      sharedPart = query.key;
    } else if (sharedSource) {
      shared = "source";
      sharedPart = sharedSource;
    } else if (
      query.splinter &&
      reading.splinter === query.splinter
    ) {
      shared = "splinter";
      sharedPart = query.splinter;
    } else if (query.head && reading.head === query.head) {
      shared = "head";
      sharedPart = query.head;
    } else if (
      query.field !== "unresolved" &&
      query.field !== "not-applicable" &&
      reading.field === query.field
    ) {
      shared = "field";
      sharedPart = query.field;
    }
    if (!shared) continue;
    mates.push({
      word: reading.word,
      label: reading.label,
      shared,
      sharedPart,
      status: reading.status,
      spliceKind: reading.spliceKind,
      recoverability: reading.recoverability,
    });
  }
  const rank: Record<BlendMate["shared"], number> = {
    key: 0, source: 1, splinter: 2, head: 3, field: 4,
  };
  return mates
    .sort(
      (a, b) =>
        rank[a.shared] - rank[b.shared] ||
        a.word.localeCompare(b.word),
    )
    .slice(0, clampLimit(options.limit, 100));
}

// ---------------------------------------------------------------------------
// Comparing two blends
// ---------------------------------------------------------------------------

export interface BlendComparison {
  a: BlendReading;
  b: BlendReading;
  /** True when both file under the same sources. */
  sameBlend: boolean;
  sharedSources: string[];
  sameHead: boolean | null;
  sameSplinter: boolean | null;
  sameSpliceKind: boolean | null;
  sameField: boolean | null;
  summary: string;
}

function sameKnown<T extends string>(
  a: T,
  b: T,
  unknown: readonly T[],
): boolean | null {
  return unknown.includes(a) || unknown.includes(b) ? null : a === b;
}

/**
 * Compare two words at the blend level: same sources,
 * shared source, head, splinter, splice, and field match.
 * Null where a reading does not claim the field, so
 * unresolved is never reported as difference.
 */
export function compareBlends(
  aInput: string,
  bInput: string,
  options: BlendOptions = {},
): BlendComparison {
  const a = analyzeBlend(aInput, options);
  const b = analyzeBlend(bInput, options);
  const sameBlend = Boolean(a.key && a.key === b.key);
  const sharedSources = a.sources.filter((source) =>
    b.sources.includes(source),
  );
  const sameHead = a.head && b.head ? a.head === b.head : null;
  const sameSplinter =
    a.splinter && b.splinter ? a.splinter === b.splinter : null;
  const summary = sameBlend
    ? `"${a.word}" and "${b.word}" file under the same sources ` +
      `(${a.label}); the splice is the same reading in both spellings.`
    : sharedSources.length > 0
      ? `"${a.word}" (${a.label}) and "${b.word}" (${b.label}) ` +
        `share the source ${sharedSources.join(", ")}; the other ` +
        `source does the distinguishing work.`
      : sameSplinter
        ? `"${a.word}" (${a.label}) and "${b.word}" (${b.label}) ` +
          `share the splinter "${a.splinter}"; the family ` +
          `resemblance is in the escaped fragment.`
        : `"${a.word}" (${a.label}) and "${b.word}" (${b.label}) ` +
          `share no claimed source or splinter in this reading.`;
  return {
    a,
    b,
    sameBlend,
    sharedSources,
    sameHead,
    sameSplinter,
    sameSpliceKind: sameKnown(a.spliceKind, b.spliceKind, [
      "unresolved", "not-applicable",
    ]),
    sameField: sameKnown(a.field, b.field, [
      "unresolved", "not-applicable",
    ]),
    summary,
  };
}

// ---------------------------------------------------------------------------
// Passage profile: blend texture and family echo
// ---------------------------------------------------------------------------

/** Below this many words a profile is labelled a small sample. */
export const DEFAULT_BLEND_SMALL_SAMPLE_WORDS = 50;
/** Default evidence cap; counts always cover the whole text. */
export const DEFAULT_BLEND_MAX_EVIDENCE = 200;
/** Default word cap for one analysis; truncation is reported. */
export const DEFAULT_BLEND_MAX_WORDS = 60000;
/** Default family-echo window, in words. */
export const DEFAULT_BLEND_ECHO_WINDOW = 12;

export interface BlendToken {
  text: string;
  normalized: string;
  start: number;
  end: number;
  lineIndex: number;
}

/**
 * Word tokens with offsets. Hyphenated units stay whole
 * (sci-fi is one token) and possessives stay attached
 * (the brunch's), stripped at lookup time.
 */
export function tokenizeBlendText(text: string): BlendToken[] {
  const tokens: BlendToken[] = [];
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
  const pattern =
    /[A-Za-z]+(?:-[A-Za-z]+)+(?:['’][A-Za-z]+)?|[A-Za-z]+(?:['’][A-Za-z]+)?/g;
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

export interface BlendProfileOptions extends BlendOptions {
  /** Evidence list cap (max 1000). Default 200; counts never capped. */
  maxEvidence?: number;
  /** Word cap for one analysis. Default 60000. */
  maxWords?: number;
  smallSampleWords?: number;
  /**
   * Family-echo window in words: a blend echoes when an
   * earlier blend within this many words shared a source
   * or a splinter. Default 12.
   */
  echoWindow?: number;
  /**
   * Let the passage's own vocabulary attest splice
   * sources, merged with knownWords. Off by default:
   * candidate search is combinatorial and its coincidence
   * rate is high, so attestation is the caller's explicit
   * choice. Without it, only table, caller, and lookalike
   * readings are counted, plus candidates from any
   * knownWords supplied.
   */
  attestFromPassage?: boolean;
}

export interface BlendCount {
  value: string;
  count: number;
  per100Words: number | null;
  /** Share of all words, 0..1. */
  share: number | null;
}

export interface TopBlendPart {
  part: string;
  count: number;
  per100Words: number | null;
  share: number | null;
  /** Distinct blends seen with this part, alphabetical. */
  blends: string[];
}

export interface BlendEchoExample {
  /** The shared source or splinter. */
  sharedPart: string;
  shared: "source" | "splinter";
  earlierForm: string;
  echoForm: string;
  /** Word distance between the two occurrences. */
  distance: number;
  start: number;
  end: number;
  lineIndex: number;
}

export interface BlendEvidence {
  word: string;
  text: string;
  start: number;
  end: number;
  lineIndex: number;
  label: string;
  status: BlendStatus;
  spliceKind: BlendSpliceKind;
  recoverability: BlendRecoverability;
  field: BlendField;
  register: BlendRegister;
  head: string | null;
  splinter?: string;
  echo: boolean;
}

export interface BlendProfile {
  wordCount: number;
  uniqueWords: number;
  uniqueBlends: number;
  sampleStatus: "empty" | "small-sample" | "sample";
  truncatedByWordCap: boolean;
  /** True when candidate splices were searched for. */
  candidatesSearched: boolean;
  blendCount: number;
  candidateCount: number;
  notBlendCount: number;
  unresolvedCount: number;
  /** Blend words per word. */
  blendShare: number | null;
  candidateShare: number | null;
  overlapBlendCount: number;
  opaqueBlendCount: number;
  transparentBlendCount: number;
  brandBlendCount: number;
  contemporaryBlendCount: number;
  /** Blends occurring exactly once in the passage. */
  hapaxBlendCount: number;
  byStatus: BlendCount[];
  bySpliceKind: BlendCount[];
  byRecoverability: BlendCount[];
  byField: BlendCount[];
  byRegister: BlendCount[];
  byCurrency: BlendCount[];
  byNameKind: BlendCount[];
  topSources: TopBlendPart[];
  topHeads: TopBlendPart[];
  topSplinters: TopBlendPart[];
  /** Most frequent source; null on a tie or none. */
  mostFrequentSource: string | null;
  meanCompressionRatio: number | null;
  meanKeptShare: number | null;
  echoWindow: number;
  /** Blends echoing a source or splinter seen in the window. */
  echoCount: number;
  echoShare: number | null;
  /** Exact blend repeats within the window. */
  repetitionCount: number;
  echoExamples: BlendEchoExample[];
  evidence: BlendEvidence[];
  evidenceTruncated: boolean;
  summary: string[];
  caveats: string[];
}

function countsFrom(
  tally: Map<string, number>,
  wordCount: number,
): BlendCount[] {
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

/**
 * Profile a passage's blend texture: how many words read
 * as blends, in which splice geometries and fields, which
 * sources and splinters recur, and where a blend family
 * echoes nearby (shopaholic after workaholic, romcom
 * after sitcom). Counted signals with evidence spans; no
 * verdict, no replacements. Candidate splices are counted
 * only when the caller supplies knownWords or asks the
 * passage itself to attest, and are always counted apart
 * from claimed blends.
 */
export function analyzeBlendProfile(
  text: string,
  options: BlendProfileOptions = {},
): BlendProfile {
  const maxWords =
    options.maxWords !== undefined && Number.isFinite(options.maxWords)
      ? Math.max(0, Math.floor(options.maxWords))
      : DEFAULT_BLEND_MAX_WORDS;
  const allTokens = tokenizeBlendText(text);
  const truncatedByWordCap = allTokens.length > maxWords;
  const tokens = truncatedByWordCap
    ? allTokens.slice(0, maxWords)
    : allTokens;
  const wordCount = tokens.length;
  const echoWindow =
    options.echoWindow !== undefined && Number.isFinite(options.echoWindow)
      ? Math.max(0, Math.floor(options.echoWindow))
      : DEFAULT_BLEND_ECHO_WINDOW;
  const lexicon = sanitizeBlendLexicon(options.lexicon ?? []);
  const bare = (token: BlendToken): string =>
    token.normalized.replace(/'s$/, "");
  const candidatesSearched =
    (options.knownWords?.length ?? 0) > 0 ||
    options.attestFromPassage === true;
  const knownWords = candidatesSearched
    ? cleanWordList([
        ...(options.attestFromPassage === true
          ? tokens.map(bare)
          : []),
        ...(options.knownWords ?? []),
      ])
    : undefined;
  const readingOptions: BlendOptions = {
    ...options,
    knownWords,
    lexicon,
  };
  // One splice index for the whole passage when candidates
  // are searched, so per-word candidate lookup stays cheap
  // and every word is judged against the same attestation.
  const minKeep = Math.max(1, Math.floor(options.minKeep ?? 2) || 2);
  const spliceIndex = candidatesSearched
    ? buildSpliceIndex(knownWords ?? [], minKeep, 20000)
    : null;
  const cache = new Map<string, BlendReading>();
  const readingFor = (word: string): BlendReading => {
    const cached = cache.get(word);
    if (cached) return cached;
    let reading = analyzeBlend(word, {
      ...readingOptions,
      knownWords: undefined,
    });
    if (
      reading.status === "unresolved" &&
      spliceIndex &&
      word.length >= 3
    ) {
      const candidates = candidatesFromIndex(
        word.replace(/-/g, ""),
        spliceIndex,
        { limit: options.limit, minKeep },
      );
      if (candidates.length > 0) {
        const known = new Set(knownWords ?? []);
        const [primary, ...alternatives] = candidates;
        reading = buildReading({
          word,
          status: "candidate",
          basis: "attested-splice",
          sources: [...primary.sources],
          kept: [...primary.kept],
          overlapLetters: primary.overlapLetters,
          spliceKind: primary.spliceKind,
          recoverability: "unresolved",
          headIndex: null,
          coHead: false,
          headednessKnown: false,
          field: "unresolved",
          register: "unresolved",
          currency: "unresolved",
          nameKind: "unresolved",
          confidenceScore: round3(Math.min(0.65, primary.score * 0.75)),
          known,
          alternatives,
          ambiguities: [
            candidates.length === 1
              ? "One attested splice rebuilds the spelling; attested sources can still be coincidence, so this is a candidate, not a finding."
              : `${candidates.length} attested splices rebuild the spelling; all are shown, because spelling cannot choose among them.`,
          ],
          notes: [],
        });
      }
    }
    cache.set(word, reading);
    return reading;
  };

  const byStatus = new Map<string, number>();
  const bySpliceKind = new Map<string, number>();
  const byRecoverability = new Map<string, number>();
  const byField = new Map<string, number>();
  const byRegister = new Map<string, number>();
  const byCurrency = new Map<string, number>();
  const byNameKind = new Map<string, number>();
  const bump = (map: Map<string, number>, key: string) =>
    map.set(key, (map.get(key) ?? 0) + 1);
  const partTally = () =>
    new Map<string, { count: number; blends: Set<string> }>();
  const sourceTally = partTally();
  const headTally = partTally();
  const splinterTally = partTally();
  const bumpPart = (
    tally: Map<string, { count: number; blends: Set<string> }>,
    part: string | null,
    blend: string,
  ) => {
    if (!part) return;
    const entry = tally.get(part) ?? { count: 0, blends: new Set() };
    entry.count += 1;
    entry.blends.add(blend);
    tally.set(part, entry);
  };
  const blendTally = new Map<string, number>();

  let blendCount = 0;
  let candidateCount = 0;
  let notBlendCount = 0;
  let unresolvedCount = 0;
  let overlapBlends = 0;
  let opaqueBlends = 0;
  let transparentBlends = 0;
  let brandBlends = 0;
  let contemporaryBlends = 0;
  let compressionSum = 0;
  let compressionUnits = 0;
  let keptShareSum = 0;
  let keptShareUnits = 0;
  let echoCount = 0;
  let repetitionCount = 0;
  const echoExamples: BlendEchoExample[] = [];
  const maxEvidence = clampLimit(
    options.maxEvidence,
    DEFAULT_BLEND_MAX_EVIDENCE,
  );
  const evidence: BlendEvidence[] = [];
  let evidenceTotal = 0;
  const lastSource = new Map<string, { index: number; form: string }>();
  const lastSplinter = new Map<string, { index: number; form: string }>();
  const lastBlend = new Map<string, number>();

  tokens.forEach((token, index) => {
    const reading = readingFor(bare(token));
    bump(byStatus, reading.status);
    bump(bySpliceKind, reading.spliceKind);
    bump(byRecoverability, reading.recoverability);
    bump(byField, reading.field);
    bump(byRegister, reading.register);
    bump(byCurrency, reading.currency);
    bump(byNameKind, reading.nameKind);
    const isBlendLike =
      reading.status === "blend" || reading.status === "candidate";
    if (reading.status === "blend") blendCount += 1;
    if (reading.status === "candidate") candidateCount += 1;
    if (reading.status === "not-blend") notBlendCount += 1;
    if (reading.status === "unresolved") unresolvedCount += 1;
    if (isBlendLike) {
      blendTally.set(
        reading.key || reading.word,
        (blendTally.get(reading.key || reading.word) ?? 0) + 1,
      );
      if (reading.spliceKind === "overlap") overlapBlends += 1;
      if (reading.recoverability === "opaque") opaqueBlends += 1;
      if (reading.recoverability === "transparent") {
        transparentBlends += 1;
      }
      if (reading.nameKind === "brand") brandBlends += 1;
      if (reading.currency === "contemporary") contemporaryBlends += 1;
      if (reading.compressionRatio !== null) {
        compressionSum += reading.compressionRatio;
        compressionUnits += 1;
      }
      if (reading.meanKeptShare !== null) {
        keptShareSum += reading.meanKeptShare;
        keptShareUnits += 1;
      }
      for (const source of reading.sources) {
        bumpPart(sourceTally, source, reading.word);
      }
      bumpPart(headTally, reading.head, reading.word);
      bumpPart(splinterTally, reading.splinter ?? null, reading.word);
    }

    let echo = false;
    if (isBlendLike && echoWindow > 0) {
      const previousSame = lastBlend.get(reading.key || reading.word);
      if (
        previousSame !== undefined &&
        index - previousSame <= echoWindow
      ) {
        repetitionCount += 1;
      } else {
        let hit: {
          index: number;
          form: string;
          shared: "source" | "splinter";
          part: string;
        } | null = null;
        for (const source of reading.sources) {
          const earlier = lastSource.get(source);
          if (
            earlier &&
            index - earlier.index <= echoWindow &&
            earlier.form !== reading.word &&
            (!hit || earlier.index > hit.index)
          ) {
            hit = { ...earlier, shared: "source", part: source };
          }
        }
        if (!hit && reading.splinter) {
          const earlier = lastSplinter.get(reading.splinter);
          if (
            earlier &&
            index - earlier.index <= echoWindow &&
            earlier.form !== reading.word
          ) {
            hit = { ...earlier, shared: "splinter", part: reading.splinter };
          }
        }
        if (hit) {
          echo = true;
          echoCount += 1;
          if (echoExamples.length < 50) {
            echoExamples.push({
              sharedPart: hit.part,
              shared: hit.shared,
              earlierForm: hit.form,
              echoForm: reading.word,
              distance: index - hit.index,
              start: token.start,
              end: token.end,
              lineIndex: token.lineIndex,
            });
          }
        }
      }
      for (const source of reading.sources) {
        lastSource.set(source, { index, form: reading.word });
      }
      if (reading.splinter) {
        lastSplinter.set(reading.splinter, {
          index,
          form: reading.word,
        });
      }
      lastBlend.set(reading.key || reading.word, index);
    }

    if (isBlendLike || reading.status === "not-blend") {
      evidenceTotal += 1;
      if (evidence.length < maxEvidence) {
        evidence.push({
          word: reading.word,
          text: token.text,
          start: token.start,
          end: token.end,
          lineIndex: token.lineIndex,
          label: reading.label,
          status: reading.status,
          spliceKind: reading.spliceKind,
          recoverability: reading.recoverability,
          field: reading.field,
          register: reading.register,
          head: reading.head,
          ...(reading.splinter ? { splinter: reading.splinter } : {}),
          echo,
        });
      }
    }
  });

  const topParts = (
    tally: Map<string, { count: number; blends: Set<string> }>,
  ): TopBlendPart[] =>
    [...tally.entries()]
      .map(([part, entry]) => ({
        part,
        count: entry.count,
        per100Words:
          wordCount === 0
            ? null
            : Math.round((entry.count / wordCount) * 1000) / 10,
        share: wordCount === 0 ? null : entry.count / wordCount,
        blends: [...entry.blends].sort(),
      }))
      .sort((a, b) => b.count - a.count || a.part.localeCompare(b.part))
      .slice(0, clampLimit(options.limit, 25));
  const topSources = topParts(sourceTally);
  const mostFrequentSource =
    topSources.length > 0 &&
    (topSources.length === 1 || topSources[0].count > topSources[1].count)
      ? topSources[0].part
      : null;
  const uniqueWords = new Set(tokens.map(bare)).size;
  const smallSampleWords =
    options.smallSampleWords ?? DEFAULT_BLEND_SMALL_SAMPLE_WORDS;
  const sampleStatus: BlendProfile["sampleStatus"] =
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
      `${wordCount} words; ${blendCount} blends and ` +
        `${candidateCount} candidate splices, ` +
        `${notBlendCount} listed lookalikes left whole, and ` +
        `${unresolvedCount} words unresolved.`,
    );
    summary.push(
      `Blend texture: ${transparentBlends} transparent, ` +
        `${opaqueBlends} opaque, ${overlapBlends} overlap, ` +
        `${brandBlends} brand names, and ` +
        `${contemporaryBlends} contemporary among the claimed blends.`,
    );
    if (mostFrequentSource) {
      const top = topSources[0];
      summary.push(
        `The most frequent source is "${mostFrequentSource}" ` +
          `(${top.count} blends: ${top.blends.join(", ")}).`,
      );
    }
    if (echoCount > 0) {
      summary.push(
        `${echoCount} blends echo a source or splinter seen ` +
          `within ${echoWindow} words in a different blend ` +
          `(family echo texture); ${repetitionCount} repeat the ` +
          `exact blend in that window.`,
      );
    } else {
      summary.push(
        `No blend echoes a source or splinter within ` +
          `${echoWindow} words; families return, if at all, in ` +
          `the same blend or further apart.`,
      );
    }
  }

  const caveats: string[] = [
    "Blends are recognized only from the authored table or caller lexicon, plus candidate splices when attestation is supplied; an unlisted blend in running text is counted unresolved, so the blend count is a floor, not a census.",
    "Family echo is counted texture, not a verdict: a returning source or splinter reads as motif in one passage and as monotony in another, and only the writer's intent decides.",
  ];
  if (!candidatesSearched) {
    caveats.push(
      "Candidate splices were not searched: no knownWords were supplied and the passage was not asked to attest, so unlisted coinages stay unresolved in this profile.",
    );
  }
  if (candidateCount > 0) {
    caveats.push(
      `${candidateCount} words are candidate splices whose headedness and recoverability stay unresolved; they are counted apart from claimed blends everywhere in this profile, and attested sources can still be coincidence.`,
    );
  }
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

  return {
    wordCount,
    uniqueWords,
    uniqueBlends: blendTally.size,
    sampleStatus,
    truncatedByWordCap,
    candidatesSearched,
    blendCount,
    candidateCount,
    notBlendCount,
    unresolvedCount,
    blendShare: wordCount === 0 ? null : blendCount / wordCount,
    candidateShare: wordCount === 0 ? null : candidateCount / wordCount,
    overlapBlendCount: overlapBlends,
    opaqueBlendCount: opaqueBlends,
    transparentBlendCount: transparentBlends,
    brandBlendCount: brandBlends,
    contemporaryBlendCount: contemporaryBlends,
    hapaxBlendCount: [...blendTally.values()].filter(
      (count) => count === 1,
    ).length,
    byStatus: countsFrom(byStatus, wordCount),
    bySpliceKind: countsFrom(bySpliceKind, wordCount),
    byRecoverability: countsFrom(byRecoverability, wordCount),
    byField: countsFrom(byField, wordCount),
    byRegister: countsFrom(byRegister, wordCount),
    byCurrency: countsFrom(byCurrency, wordCount),
    byNameKind: countsFrom(byNameKind, wordCount),
    topSources,
    topHeads: topParts(headTally),
    topSplinters: topParts(splinterTally),
    mostFrequentSource,
    meanCompressionRatio:
      compressionUnits === 0
        ? null
        : round2(compressionSum / compressionUnits),
    meanKeptShare:
      keptShareUnits === 0 ? null : round2(keptShareSum / keptShareUnits),
    echoWindow,
    echoCount,
    echoShare: wordCount === 0 ? null : echoCount / wordCount,
    repetitionCount,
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

export interface BlendProfileDelta {
  value: string;
  aPercent: number;
  bPercent: number;
  /** b minus a, percentage points, one decimal. */
  deltaPoints: number;
}

export interface BlendProfileComparison {
  statusDeltas: BlendProfileDelta[];
  spliceDeltas: BlendProfileDelta[];
  fieldDeltas: BlendProfileDelta[];
  registerDeltas: BlendProfileDelta[];
  blendShareDeltaPoints: number | null;
  candidateShareDeltaPoints: number | null;
  echoShareDeltaPoints: number | null;
  meanCompressionDelta: number | null;
  /** Sources in b's top list and not a's, alphabetical. */
  sourcesOnlyInB: string[];
  sourcesOnlyInA: string[];
  /** Splinters in b's top list and not a's, alphabetical. */
  splintersOnlyInB: string[];
  splintersOnlyInA: string[];
  summary: string;
}

function deltas(
  a: readonly BlendCount[],
  b: readonly BlendCount[],
): BlendProfileDelta[] {
  const values = new Set([...a.map((c) => c.value), ...b.map((c) => c.value)]);
  const percent = (counts: readonly BlendCount[], value: string) => {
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
 * Descriptive comparison of two blend profiles (verse
 * against chorus, narrator against character). Deltas are
 * texture differences, never a verdict on either passage.
 */
export function compareBlendProfiles(
  a: BlendProfile,
  b: BlendProfile,
): BlendProfileComparison {
  const statusDeltas = deltas(a.byStatus, b.byStatus);
  const spliceDeltas = deltas(a.bySpliceKind, b.bySpliceKind);
  const fieldDeltas = deltas(a.byField, b.byField);
  const registerDeltas = deltas(a.byRegister, b.byRegister);
  const onlyIn = (
    aParts: readonly TopBlendPart[],
    bParts: readonly TopBlendPart[],
  ) => {
    const aSet = new Set(aParts.map((p) => p.part));
    const bSet = new Set(bParts.map((p) => p.part));
    return {
      onlyInB: bParts
        .filter((p) => !aSet.has(p.part))
        .map((p) => p.part)
        .sort(),
      onlyInA: aParts
        .filter((p) => !bSet.has(p.part))
        .map((p) => p.part)
        .sort(),
    };
  };
  const sources = onlyIn(a.topSources, b.topSources);
  const splinters = onlyIn(a.topSplinters, b.topSplinters);
  const biggest = fieldDeltas.find((d) => d.deltaPoints !== 0);
  const summary = biggest
    ? `The largest blend-field shift is ${biggest.value} ` +
      `(${biggest.deltaPoints > 0 ? "+" : ""}${biggest.deltaPoints} ` +
      `points of all words). A texture difference, not a verdict ` +
      `on either passage.`
    : "No blend-field shift between the two profiles; their " +
      "blend texture reads the same at this grain.";
  return {
    statusDeltas,
    spliceDeltas,
    fieldDeltas,
    registerDeltas,
    blendShareDeltaPoints: shareDeltaPoints(a.blendShare, b.blendShare),
    candidateShareDeltaPoints: shareDeltaPoints(
      a.candidateShare, b.candidateShare,
    ),
    echoShareDeltaPoints: shareDeltaPoints(a.echoShare, b.echoShare),
    meanCompressionDelta:
      a.meanCompressionRatio === null || b.meanCompressionRatio === null
        ? null
        : round2(b.meanCompressionRatio - a.meanCompressionRatio),
    sourcesOnlyInB: sources.onlyInB,
    sourcesOnlyInA: sources.onlyInA,
    splintersOnlyInB: splinters.onlyInB,
    splintersOnlyInA: splinters.onlyInA,
    summary,
  };
}

/** Compare two passages directly. */
export function compareBlendTexts(
  a: string,
  b: string,
  options: BlendProfileOptions = {},
): BlendProfileComparison {
  return compareBlendProfiles(
    analyzeBlendProfile(a, options),
    analyzeBlendProfile(b, options),
  );
}

export interface BlendSegmentInput {
  label: string;
  text: string;
}

export interface BlendSegmentProfile {
  label: string;
  profile: BlendProfile;
  /** Top sources in this segment and no other, alphabetical. */
  distinctiveSources: string[];
  /** Top splinters in this segment and no other, alphabetical. */
  distinctiveSplinters: string[];
}

export interface BlendSegmentShift {
  fromLabel: string;
  toLabel: string;
  /** Field with the largest share move, or null when flat. */
  biggestFieldShift: BlendProfileDelta | null;
  blendShareDeltaPoints: number | null;
  echoShareDeltaPoints: number | null;
}

export interface BlendSegmentsResult {
  segments: BlendSegmentProfile[];
  /** Sources in at least two segments' top lists, with labels. */
  sharedSources: { source: string; labels: string[] }[];
  /** Splinters in at least two segments' top lists, with labels. */
  sharedSplinters: { splinter: string; labels: string[] }[];
  shifts: BlendSegmentShift[];
  caveats: string[];
}

/** Validate untrusted segment input; caps at 50 segments. */
export function sanitizeBlendSegments(raw: unknown): BlendSegmentInput[] {
  if (!Array.isArray(raw)) return [];
  const segments: BlendSegmentInput[] = [];
  for (const item of raw.slice(0, 50)) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    if (typeof record.text !== "string") continue;
    const label =
      cleanText(record.label, 80) ?? `Segment ${segments.length + 1}`;
    segments.push({ label, text: record.text.slice(0, 200000) });
  }
  return segments;
}

/**
 * Profile labelled segments side by side (verse/chorus/
 * bridge, scene/letter) and describe how blend texture
 * shifts between neighbours: which sources and splinters
 * carry across, which are distinctive, whether density
 * and echo tighten or loosen. Mixing textures across
 * segments is code-switching craft, described rather than
 * faulted.
 */
export function analyzeBlendSegments(
  rawSegments: readonly BlendSegmentInput[],
  options: BlendProfileOptions = {},
): BlendSegmentsResult {
  const inputs = sanitizeBlendSegments(rawSegments);
  const profiles = inputs.map((segment) => ({
    label: segment.label,
    profile: analyzeBlendProfile(segment.text, options),
  }));
  const labelsByPart = (
    pick: (profile: BlendProfile) => TopBlendPart[],
  ): Map<string, string[]> => {
    const labels = new Map<string, string[]>();
    for (const { label, profile } of profiles) {
      for (const top of pick(profile)) {
        const bucket = labels.get(top.part) ?? [];
        bucket.push(label);
        labels.set(top.part, bucket);
      }
    }
    return labels;
  };
  const labelsBySource = labelsByPart((p) => p.topSources);
  const labelsBySplinter = labelsByPart((p) => p.topSplinters);
  const segments: BlendSegmentProfile[] = profiles.map(
    ({ label, profile }) => ({
      label,
      profile,
      distinctiveSources: profile.topSources
        .filter((top) => (labelsBySource.get(top.part)?.length ?? 0) === 1)
        .map((top) => top.part)
        .sort(),
      distinctiveSplinters: profile.topSplinters
        .filter(
          (top) => (labelsBySplinter.get(top.part)?.length ?? 0) === 1,
        )
        .map((top) => top.part)
        .sort(),
    }),
  );
  const shared = (labels: Map<string, string[]>) =>
    [...labels.entries()]
      .filter(([, segmentLabels]) => segmentLabels.length >= 2)
      .map(([part, segmentLabels]) => ({ part, labels: segmentLabels }))
      .sort(
        (a, b) =>
          b.labels.length - a.labels.length ||
          a.part.localeCompare(b.part),
      );
  const shifts: BlendSegmentShift[] = [];
  for (let i = 1; i < profiles.length; i += 1) {
    const comparison = compareBlendProfiles(
      profiles[i - 1].profile,
      profiles[i].profile,
    );
    shifts.push({
      fromLabel: profiles[i - 1].label,
      toLabel: profiles[i].label,
      biggestFieldShift:
        comparison.fieldDeltas.find((d) => d.deltaPoints !== 0) ?? null,
      blendShareDeltaPoints: comparison.blendShareDeltaPoints,
      echoShareDeltaPoints: comparison.echoShareDeltaPoints,
    });
  }
  return {
    segments,
    sharedSources: shared(labelsBySource).map(({ part, labels }) => ({
      source: part,
      labels,
    })),
    sharedSplinters: shared(labelsBySplinter).map(({ part, labels }) => ({
      splinter: part,
      labels,
    })),
    shifts,
    caveats: [
      "Segment textures are described side by side; a shift between verse and chorus or narrator and character is code-switching craft, not an inconsistency to fix.",
      "Small segments swing on a few words; shares from short segments are texture hints, not measurements.",
      "Distinctive and shared sources and splinters are read from each segment's top lists, so a part just below the cap in one segment can look distinctive to another.",
    ],
  };
}
