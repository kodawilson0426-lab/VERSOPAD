// VersoPad compound depth (wave 24, lane 7) — compound-word
// depth for the Word Lab. Original logic and hand-authored
// tables; no external assets, datasets, or copied dictionary
// text.
//
// Division of labor: ./wordFamilies.ts segments affixes and
// files a hyphenated compound under its last part,
// ./rootDepth.ts reads the core inside a word (including its
// cranberry and transparency tables), ./collocationDepth.ts
// owns conventional word pairings, and ./etymologyDepth.ts
// owns where a compound came from historically. This module
// does not re-segment affixes and does not re-tell word
// history. It adds the compound reading a writer works with
// in present-day terms:
//
//   - orthographic form: solid (notebook), hyphenated
//     (well-known, mother-in-law), open (ice cream, high
//     school), or mixed (a hyphen and a space in one unit).
//     Form is spelling, not rank: the same compound family
//     often wears all three across time and house style
//     (e-mail / email, hot dog / hotdog), and no form here
//     is treated as more correct than another;
//   - headedness: endocentric (a blackbird is a bird; the
//     head is inside, usually last in English), exocentric
//     (a pickpocket is neither a pick nor a pocket; a redhead
//     is a person, not a head), or copulative (bittersweet,
//     singer-songwriter: both parts hold at once). Where the
//     head sits decides where the plural goes
//     (mothers-in-law, attorneys general, passersby) against
//     the edge plural of exocentric and solid forms
//     (pickpockets, follow-ups);
//   - structure pattern: noun+noun, adjective+noun,
//     verb+noun (pickpocket), verb+particle (breakdown,
//     follow-up), noun+adjective (snow-white, duty-free),
//     verbal-nexus (storytelling, truck driver),
//     reduplicative (tick-tock, flip-flop), combining-form
//     (photograph, biology — bound parts, not free words),
//     and phrase compounds frozen whole (forget-me-not);
//   - transparency: whether the parts still add up for a
//     present-day reader (bookshelf: yes; cupboard, deadline:
//     partly; butterfly: no longer), as a reading aid for
//     coinage, never as a rank;
//   - lookalikes: words whose letters invite a compound
//     split that is not a living reading (carpet is not
//     car + pet, mandate is not man + date, therapist is not
//     the + rapist). They are named and left whole, because
//     a false split invents a false family;
//   - coinage: joining parts the writer supplies into the
//     solid, hyphenated, and open spellings, with seam notes
//     (the doubled letter in bookkeeper, a vowel meeting a
//     vowel), so a coined compound can be tried in each form
//     before it is committed to the page;
//   - compound texture in a passage: density, form /
//     relation / pattern mix, recurring heads and first parts
//     (bookshelf / bookstore / bookmark; blackbird /
//     bluebird), and open compounds recognized from the
//     authored table as the units they are.
//
// Descriptive, never prescriptive: an open spelling is not a
// failed solid one, an opaque compound is not a mistake, a
// passage dense with compounds is not better or worse than a
// sparse one. This module produces no quality verdict and no
// suggested replacements; the coinage builder only joins
// parts the writer already chose.
//
// Honesty rules, mirroring wordFamilies.ts / rootDepth.ts /
// suffixDepth.ts:
// - A solid word is split only when an authored table or the
//   caller lists the split, or when both halves are attested
//   in the caller's own word list — and that last case is a
//   candidate, not a finding, because attested halves can
//   still be coincidence (manslaughter reads as man +
//   slaughter and as mans + laughter). Every attested split
//   is reported, so ambiguity is visible instead of resolved
//   by fiat. Without attestation a solid word stays
//   unresolved; spelling alone is never carved up.
// - An open two-word input is an ordinary phrase until a
//   table or the caller says it is a lexicalized compound:
//   "ice cream" is listed, "cold cream" as typed is left
//   unresolved rather than claimed. A hyphen shows a join,
//   so a hyphenated input reads as a compound with visible
//   parts, but its relation, pattern, and transparency stay
//   unresolved unless a table or the caller supplies them.
// - Headedness, pattern, transparency, and stress are not
//   read off spelling. English compounds are usually
//   right-headed, but pickpocket and mother-in-law are the
//   standing warnings, so an unattested candidate reports no
//   head rather than a presumed one. Stress (BLACKbird
//   against black BIRD) is recorded only where a table or
//   the caller states it; letters do not carry it.
// - Authored tables are finite and single-source, with
//   stated confidence where a case is arguable (breakfast,
//   hotdog). Absence means "not in this table", never that a
//   word is not a compound.
// - The caller's own compound lexicon wins over every table
//   and split word for word: the writer's tagging of their
//   own coinages and house spellings is the authority.
// - Profiles state their candidate and unresolved shares, so
//   a handful of recognized compounds is never dressed up as
//   the whole text. Open compounds are recognized in a
//   passage only from the table or caller lexicon; an
//   unlisted open compound in running text is counted as its
//   separate words, and the profile says so.
//
// Scope: English surface forms. Pure functions only: no
// storage, no DOM, no clock, no randomness.
// PRIVACY: same limit as codex.ts — callers must not compute
// or store compound profiles for locked private documents.

import { clampLimit, cleanWordList, normalizeWord } from "./modes";

// ---------------------------------------------------------------------------
// Vocabulary of the model
// ---------------------------------------------------------------------------

/** Built-in tables are hand-authored guidance; usage moves. */
export const COMPOUND_TABLES_VERSION = "compound-depth-1";
export const COMPOUND_TABLES_REVIEW_DUE = "2027-06-29";

/**
 * How a compound is written. "not-compound" and "unresolved"
 * describe the reading, not a spelling: a lookalike left
 * whole, or a unit nothing supplied can classify.
 */
export type CompoundForm =
  | "solid"
  | "hyphenated"
  | "open"
  | "mixed"
  | "not-compound"
  | "unresolved";

export const COMPOUND_FORMS: readonly CompoundForm[] = [
  "solid", "hyphenated", "open", "mixed", "not-compound", "unresolved",
];

export interface CompoundFormInfo {
  form: CompoundForm;
  label: string;
  description: string;
}

export const COMPOUND_FORM_INFO: readonly CompoundFormInfo[] = [
  { form: "solid", label: "Solid", description: "Written as one word (notebook, bookshelf, football). Solid is where established compounds often end up, but it is a spelling stage, not a prize: website and web site are the same compound at different moments." },
  { form: "hyphenated", label: "Hyphenated", description: "Parts joined by hyphens (well-known, follow-up, mother-in-law). The hyphen shows the join, which is why a hyphenated input can be read as a compound from its surface alone — though what the parts mean together still needs a table or the caller." },
  { form: "open", label: "Open", description: "Written as separate words but read as one unit (ice cream, high school, post office). Open compounds are the hardest to recognize from spelling, because an ordinary phrase looks identical; this module claims one only from its table or the caller's lexicon." },
  { form: "mixed", label: "Mixed", description: "A hyphen and a space in one unit (a follow-up question taken as one tagging, a state-of-the-art design). Mixed units are usually a compound riding inside a larger phrase; the caller decides where the unit ends." },
  { form: "not-compound", label: "Not a compound", description: "Left whole: a listed lookalike whose apparent parts are a spelling accident (carpet, mandate), or a single word with no claimed join. Not a compound is a reading, not a demotion." },
  { form: "unresolved", label: "Unresolved", description: "Nothing supplied — no table entry, no caller tagging, no attested split — settles whether this unit is a compound, so the question is left open rather than guessed." },
];

/**
 * Whether the unit reads as a compound at all. "candidate" is
 * the attested-split case: both halves stand alone in the
 * caller's list, which makes the split worth showing and
 * still possibly coincidence.
 */
export type CompoundStatus =
  | "compound"
  | "candidate"
  | "not-compound"
  | "unresolved";

export const COMPOUND_STATUSES: readonly CompoundStatus[] = [
  "compound", "candidate", "not-compound", "unresolved",
];

/**
 * Headedness: where the category of the whole lives.
 * "not-applicable" for a unit left whole; "unresolved" when
 * parts are visible but nothing supplied says which, if any,
 * is the head.
 */
export type CompoundRelation =
  | "endocentric"
  | "exocentric"
  | "copulative"
  | "not-applicable"
  | "unresolved";

export const COMPOUND_RELATIONS: readonly CompoundRelation[] = [
  "endocentric", "exocentric", "copulative", "not-applicable", "unresolved",
];

export interface CompoundRelationInfo {
  relation: CompoundRelation;
  label: string;
  description: string;
}

export const COMPOUND_RELATION_INFO: readonly CompoundRelationInfo[] = [
  { relation: "endocentric", label: "Endocentric (head inside)", description: "The whole is a kind of its head: a blackbird is a bird, a bookshelf is a shelf. English usually puts the head last, but mother-in-law and attorney general keep it first, which is why their plurals land inside." },
  { relation: "exocentric", label: "Exocentric (head outside)", description: "The whole is a kind of neither part: a pickpocket is a person, a redhead is a person, a scarecrow is a figure. The missing head is understood — usually the person or thing that has or does what the parts say — and the plural goes on the edge (pickpockets, redheads)." },
  { relation: "copulative", label: "Copulative (both parts hold)", description: "Both parts describe the whole at once: bittersweet is bitter and sweet, a singer-songwriter is both, to sleepwalk is to sleep and walk. Neither part modifies the other, so there is no single head to pluralize inside." },
  { relation: "not-applicable", label: "Not applicable", description: "No compound is claimed, so there is no head to locate (carpet left whole, a bare single word)." },
  { relation: "unresolved", label: "Unresolved", description: "Parts are visible or attested, but nothing supplied settles the headedness. English defaults are not evidence: the same shape gives bookshelf (head last) and pickpocket (no head inside)." },
];

/** The building pattern: what kinds of parts were joined. */
export type CompoundPattern =
  | "noun-noun"
  | "adjective-noun"
  | "noun-adjective"
  | "adjective-adjective"
  | "verb-noun"
  | "noun-verb"
  | "verb-verb"
  | "verb-particle"
  | "particle-verb"
  | "preposition-noun"
  | "verbal-nexus"
  | "reduplicative"
  | "combining-form"
  | "phrase-compound"
  | "other"
  | "not-applicable"
  | "unresolved";

export const COMPOUND_PATTERNS: readonly CompoundPattern[] = [
  "noun-noun", "adjective-noun", "noun-adjective", "adjective-adjective",
  "verb-noun", "noun-verb", "verb-verb", "verb-particle", "particle-verb",
  "preposition-noun", "verbal-nexus", "reduplicative", "combining-form",
  "phrase-compound", "other", "not-applicable", "unresolved",
];

export interface CompoundPatternInfo {
  pattern: CompoundPattern;
  label: string;
  description: string;
}

export const COMPOUND_PATTERN_INFO: readonly CompoundPatternInfo[] = [
  { pattern: "noun-noun", label: "Noun + noun", description: "One noun modifying another (bookshelf, football, ice cream, coffee table). The most productive compound pattern in English; the first noun narrows the second in ways spelling does not specify — a bookshelf holds books, a book club reads them." },
  { pattern: "adjective-noun", label: "Adjective + noun", description: "A describing word fused to a noun (blackbird, greenhouse, software, hotdog). Often specialized past the phrase: a greenhouse need not be green, and a blackbird is a species, not any black bird." },
  { pattern: "noun-adjective", label: "Noun + adjective", description: "A noun setting the standard or the lack for an adjective (snow-white, ice-cold, duty-free, waterproof). Simile compounds (snow-white) and -free / -proof compounds live here." },
  { pattern: "adjective-adjective", label: "Adjective + adjective", description: "Two describing words joined (bittersweet, blue-green, deafeningly plain old-fashioned by a different route). When both hold at once the relation is copulative; when one shades the other, the head is last." },
  { pattern: "verb-noun", label: "Verb + noun", description: "A verb and its object frozen into a name, usually for the doer (pickpocket, scarecrow, killjoy, cutthroat). The classic exocentric pattern: the person is named by what they do to the noun." },
  { pattern: "noun-verb", label: "Noun + verb", description: "A noun before a verb form naming an event or act (haircut, sunset, sunrise, snowfall). The noun is what the verb happens to or produces; the whole behaves as a noun." },
  { pattern: "verb-verb", label: "Verb + verb", description: "Two verbs in one act (sleepwalk, stir-fry, freeze-dry). Usually copulative in sense even when one verb carries the grammar." },
  { pattern: "verb-particle", label: "Verb + particle", description: "A phrasal verb frozen into a noun or adjective (breakdown, follow-up, takeout, checkout). The particle is the small directional word — up, down, out, off — and the plural goes on the edge (follow-ups)." },
  { pattern: "particle-verb", label: "Particle + verb", description: "The particle first (outcome, income, output, overthrow). Older and more fused than verb-particle; income and outcome no longer feel like phrases at all." },
  { pattern: "preposition-noun", label: "Preposition + noun", description: "A place word fused to a noun (underground, overcoat, afternoon, inside). The preposition keeps a spatial flavor even when the sense has drifted." },
  { pattern: "verbal-nexus", label: "Verbal nexus (object + derived form)", description: "An object joined to a derived verb form (storytelling, heartbreaking, truck driver, record-breaking). The first part is what the second part's verb acts on: one who drives trucks, a thing that breaks hearts." },
  { pattern: "reduplicative", label: "Reduplicative", description: "A part repeated exactly or with a vowel or consonant twist (bye-bye, tick-tock, flip-flop, helter-skelter, mishmash). Sound play is the point; the parts often mean little alone." },
  { pattern: "combining-form", label: "Combining forms", description: "Bound classical parts joined (photograph, telescope, biology, democracy). Neither part is a free English word in this use, which is what separates these from notebook-style compounds; etymologyDepth.ts owns their history." },
  { pattern: "phrase-compound", label: "Phrase compound", description: "A whole phrase frozen as one word (mother-in-law, forget-me-not, jack-in-the-box, merry-go-round, state-of-the-art). The head, if any, may sit inside the phrase, which is why plurals vary (mothers-in-law, forget-me-nots)." },
  { pattern: "other", label: "Other pattern", description: "A listed compound whose build fits none of the named patterns cleanly (x-ray, e-mail's descendants). Named as other rather than forced into a pattern." },
  { pattern: "not-applicable", label: "Not applicable", description: "No compound is claimed, so there is no building pattern to name." },
  { pattern: "unresolved", label: "Unresolved", description: "Parts are visible or attested, but part-of-speech roles are not read off spelling, so the pattern is left open until a table or the caller supplies it." },
];

/**
 * Whether the parts still add up to the whole for a
 * present-day reader. A reading aid for coinage, never a
 * rank: opaque compounds are the oldest citizens of the
 * language.
 */
export type CompoundTransparency =
  | "transparent"
  | "semi-transparent"
  | "opaque"
  | "not-applicable"
  | "unresolved";

export const COMPOUND_TRANSPARENCIES: readonly CompoundTransparency[] = [
  "transparent", "semi-transparent", "opaque", "not-applicable", "unresolved",
];

export interface CompoundTransparencyInfo {
  transparency: CompoundTransparency;
  label: string;
  description: string;
}

export const COMPOUND_TRANSPARENCY_INFO: readonly CompoundTransparencyInfo[] = [
  { transparency: "transparent", label: "Transparent", description: "The parts predict the whole (bookshelf, toothbrush, ice cream). A reader meeting the compound first time can build its meaning from its parts, which is what a fresh coinage usually wants." },
  { transparency: "semi-transparent", label: "Semi-transparent", description: "The parts are visible but the meaning has drifted, narrowed, or specialized (breakfast, cupboard, deadline, blackbird). The spelling tells part of the story and the rest is convention." },
  { transparency: "opaque", label: "Opaque", description: "The apparent parts no longer add up (butterfly, strawberry). The compound is read whole, which is how most established words are read most of the time." },
  { transparency: "not-applicable", label: "Not applicable", description: "No compound is claimed, so there is no composition to judge." },
  { transparency: "unresolved", label: "Unresolved", description: "Parts are visible or attested, but whether they add up cannot be settled from spelling; a candidate split may be coincidence, and a hyphen does not explain itself." },
];

/** Where the head sits among the parts. */
export type CompoundHeadPosition =
  | "initial"
  | "medial"
  | "final"
  | "none"
  | "both"
  | "not-applicable"
  | "unresolved";

export const COMPOUND_HEAD_POSITIONS: readonly CompoundHeadPosition[] = [
  "initial", "medial", "final", "none", "both", "not-applicable",
  "unresolved",
];

/** Where a compound reading came from; caller knowledge wins. */
export type CompoundBasis =
  | "caller"
  | "authored-table"
  | "attested-split"
  | "visible-join"
  | "lookalike-table"
  | "unresolved";

/** What a single part is, in present-day terms. */
export type CompoundMemberKind =
  | "free"
  | "bound-combining"
  | "particle"
  | "unique"
  | "unresolved";

export const COMPOUND_MEMBER_KINDS: readonly CompoundMemberKind[] = [
  "free", "bound-combining", "particle", "unique", "unresolved",
];

/** The job a single part does inside the compound. */
export type CompoundMemberRole =
  | "head"
  | "co-head"
  | "modifier"
  | "particle"
  | "unique"
  | "unresolved";

/**
 * Compound stress as recorded by a table or the caller.
 * Letters do not carry stress, so "unresolved" is the
 * default and no reading guesses it from spelling.
 */
export type CompoundStress = "fore" | "final" | "variable" | "unresolved";

export const COMPOUND_STRESSES: readonly CompoundStress[] = [
  "fore", "final", "variable", "unresolved",
];

export type CompoundConfidence = "high" | "medium" | "low";

// ---------------------------------------------------------------------------
// Authored compound examples
// ---------------------------------------------------------------------------

export interface CompoundEntry {
  /** The compound as written, normalized ("ice cream", "well-known"). */
  word: string;
  /**
   * Surface parts in reading order. They rebuild the word:
   * joined solid, with hyphens, or with spaces, matching
   * `form`. The test suite enforces the rebuild, so a listed
   * split is a checkable claim.
   */
  parts: readonly string[];
  form: Exclude<CompoundForm, "not-compound" | "unresolved">;
  relation: Exclude<CompoundRelation, "not-applicable" | "unresolved">;
  pattern: Exclude<CompoundPattern, "not-applicable" | "unresolved">;
  transparency: Exclude<
    CompoundTransparency, "not-applicable" | "unresolved"
  >;
  /** Index of the head part; null when the head is outside. */
  headIndex: number | null;
  /** True for copulative compounds: every part is a co-head. */
  coHead: boolean;
  note: string;
  /** 0..1. Lower where headedness or transparency is arguable. */
  confidence: number;
  /** Part that occurs in essentially this compound (cran-). */
  uniquePartIndex?: number;
  /** Seam letter that belongs to neither part alone ("s"). */
  linkingElement?: string;
  /** Listed plural where the regular placement would mislead. */
  plural?: string;
  /** Recorded stress; absent means not recorded, never guessed. */
  stress?: Exclude<CompoundStress, "unresolved">;
}

interface CompoundExtras {
  unique?: number;
  linking?: string;
  plural?: string;
  stress?: Exclude<CompoundStress, "unresolved">;
}

// [word, parts, relation, pattern, transparency, headIndex,
//  note, confidence, extras?] — headIndex -1: head outside;
//  -2: both parts are co-heads. Form is derived from the
//  spelling of `word`, never stored separately.
type CompoundRow = readonly [
  word: string,
  parts: readonly string[],
  relation: CompoundEntry["relation"],
  pattern: CompoundEntry["pattern"],
  transparency: CompoundEntry["transparency"],
  headIndex: number,
  note: string,
  confidence: number,
  extras?: CompoundExtras,
];

function formOfSpelling(
  word: string,
): Exclude<CompoundForm, "not-compound" | "unresolved"> {
  const hyphen = word.includes("-");
  const space = word.includes(" ");
  if (hyphen && space) return "mixed";
  if (hyphen) return "hyphenated";
  if (space) return "open";
  return "solid";
}

const COMPOUND_ROWS: readonly CompoundRow[] = [
  // Noun + noun, solid: the productive core.
  ["notebook", ["note", "book"], "endocentric", "noun-noun", "transparent", 1, "A book for notes, then the computer that imitates it. The head stayed book while the referent changed around it.", 0.95],
  ["bookshelf", ["book", "shelf"], "endocentric", "noun-noun", "transparent", 1, "A shelf for books; the compound says what it holds. First parts like book- build whole families (bookstore, bookmark, bookcase).", 0.95],
  ["bookstore", ["book", "store"], "endocentric", "noun-noun", "transparent", 1, "A store that sells books. Beside the open book shop of other varieties: same compound, different spelling stage.", 0.95],
  ["bookmark", ["book", "mark"], "endocentric", "noun-noun", "transparent", 1, "A mark that keeps a place in a book, then in a browser. The digital sense kept the parts honest.", 0.9],
  ["football", ["foot", "ball"], "endocentric", "noun-noun", "transparent", 1, "A ball game played on foot, in every code that claims the name. The parts predict the family, not which code.", 0.9],
  ["baseball", ["base", "ball"], "endocentric", "noun-noun", "transparent", 1, "The ball, and by extension the game built around bases. Head last, as usual.", 0.9],
  ["basketball", ["basket", "ball"], "endocentric", "noun-noun", "transparent", 1, "Named for the basket the ball must enter. A transparent coinage that stayed transparent.", 0.95],
  ["toothbrush", ["tooth", "brush"], "endocentric", "noun-noun", "transparent", 1, "A brush for teeth. The first part stays singular (tooth, not teeth) even though the brushing covers them all — compounds normally keep the modifier unpluralized.", 0.95],
  ["toothpaste", ["tooth", "paste"], "endocentric", "noun-noun", "transparent", 1, "Paste for teeth. Tooth- is a busy first part (toothbrush, toothache, toothpick).", 0.95],
  ["moonlight", ["moon", "light"], "endocentric", "noun-noun", "transparent", 1, "Light from the moon. Beside sunlight and daylight, a small transparent family a writer can echo.", 0.95],
  ["sunlight", ["sun", "light"], "endocentric", "noun-noun", "transparent", 1, "Light from the sun; the head is light, the modifier names the source.", 0.95],
  ["daylight", ["day", "light"], "endocentric", "noun-noun", "transparent", 1, "The light of day, widened to mean openness itself (daylight robbery). The parts still read.", 0.9],
  ["raincoat", ["rain", "coat"], "endocentric", "noun-noun", "transparent", 1, "A coat against rain. Purpose compounds like this are the easiest coinages for a reader to unpack.", 0.95],
  ["snowball", ["snow", "ball"], "endocentric", "noun-noun", "transparent", 1, "A ball of snow, then anything that grows by rolling. The metaphor rides on the transparent literal sense.", 0.9],
  ["snowman", ["snow", "man"], "endocentric", "noun-noun", "semi-transparent", 1, "A figure of a man in snow, not a man. Semi-transparent: the head is a shape, not a person.", 0.85],
  ["firefighter", ["fire", "fighter"], "endocentric", "noun-noun", "transparent", 1, "One who fights fires. The derived head (fighter) makes this a near relation of the verbal-nexus pattern.", 0.9],
  ["firetruck", ["fire", "truck"], "endocentric", "noun-noun", "transparent", 1, "A truck for fire work; also written fire truck. Form varies, compound does not.", 0.9],
  ["airport", ["air", "port"], "endocentric", "noun-noun", "semi-transparent", 1, "A port for aircraft, coined by analogy with seaport. Semi-transparent until the analogy is heard.", 0.85],
  ["seashore", ["sea", "shore"], "endocentric", "noun-noun", "transparent", 1, "The shore of the sea. Beside seaside and coastline, a shore family with three heads.", 0.95],
  ["bedroom", ["bed", "room"], "endocentric", "noun-noun", "transparent", 1, "A room for a bed, then a unit of housing size. The parts still predict the core sense.", 0.9],
  ["bathroom", ["bath", "room"], "endocentric", "noun-noun", "semi-transparent", 1, "A room for bathing, widened by politeness to rooms with no bath in them. The drift is social, not structural.", 0.85],
  ["classroom", ["class", "room"], "endocentric", "noun-noun", "transparent", 1, "A room where a class meets. Institution compounds read at sight.", 0.95],
  ["homework", ["home", "work"], "endocentric", "noun-noun", "transparent", 1, "Work taken home. Beside housework, a minimal pair: homework is assigned, housework is upkeep.", 0.9],
  ["housework", ["house", "work"], "endocentric", "noun-noun", "transparent", 1, "Work of keeping a house. The head work is shared; the modifier carries the whole contrast with homework.", 0.9],
  ["birthday", ["birth", "day"], "endocentric", "noun-noun", "transparent", 1, "The day of birth, and its yearly return. A compound so established the join is invisible until pointed out.", 0.9],
  ["weekend", ["week", "end"], "endocentric", "noun-noun", "transparent", 1, "The end of the week. Also written week-end in older house styles: the hyphen retired, the compound stayed.", 0.9],
  ["newspaper", ["news", "paper"], "endocentric", "noun-noun", "semi-transparent", 1, "Paper carrying news, then the organization and the website. The head outlived its material.", 0.85],
  ["keyboard", ["key", "board"], "endocentric", "noun-noun", "semi-transparent", 1, "A board of keys, from harpsichord to laptop. Semi-transparent: neither part looks like its ancestor.", 0.85],
  ["laptop", ["lap", "top"], "endocentric", "noun-noun", "semi-transparent", 1, "A computer that sits on top of a lap. The head is a place, not a thing, which is why the reading is semi-transparent.", 0.8],
  ["desktop", ["desk", "top"], "endocentric", "noun-noun", "semi-transparent", 1, "The top of a desk, then the computer and the screen surface named for it. A place compound that became a thing.", 0.8],
  ["website", ["web", "site"], "endocentric", "noun-noun", "transparent", 1, "A site on the web. Also written web site; solid is winning, as it usually does with age.", 0.9],
  ["password", ["pass", "word"], "endocentric", "noun-noun", "semi-transparent", 1, "A word that lets one pass, now usually not a word at all. The parts remember the sentry post.", 0.85],
  ["username", ["user", "name"], "endocentric", "noun-noun", "transparent", 1, "The name a user goes by. Digital compounds coined transparently, in the noun+noun mold.", 0.95],
  ["screenshot", ["screen", "shot"], "endocentric", "noun-noun", "semi-transparent", 1, "A shot of a screen. Shot in its photograph sense does the work; the compound is younger than its parts.", 0.85],
  ["waterfall", ["water", "fall"], "endocentric", "noun-noun", "transparent", 1, "Water falling, as a place. The head fall is a noun of event, like sunset and snowfall.", 0.9],
  ["riverbank", ["river", "bank"], "endocentric", "noun-noun", "transparent", 1, "The bank of a river — bank the slope, not bank the money house. Homographic heads need their modifier.", 0.9],
  ["countryside", ["country", "side"], "endocentric", "noun-noun", "semi-transparent", 1, "The country side of the divide with town. Semi-transparent: side here is a region, not an edge.", 0.8],
  ["landscape", ["land", "scape"], "endocentric", "noun-noun", "semi-transparent", 1, "Land as a scene. Scape survives mainly inside compounds (seascape, cityscape), a first cousin of a cranberry part.", 0.8],
  ["sunflower", ["sun", "flower"], "endocentric", "noun-noun", "semi-transparent", 1, "Named for the face that follows or resembles the sun. The parts suggest; the plant decides.", 0.85],
  ["cupboard", ["cup", "board"], "endocentric", "noun-noun", "semi-transparent", 1, "A board for cups, now a closed cabinet, pronounced with the parts worn smooth. Spelling keeps what sound dropped.", 0.9],
  ["deadline", ["dead", "line"], "endocentric", "noun-noun", "semi-transparent", 1, "A line not to be crossed, now a time limit. The metaphor is still audible once pointed out.", 0.8],
  ["holiday", ["holi", "day"], "endocentric", "noun-noun", "semi-transparent", 1, "A holy day widened to any day off; holy respelled holi- at the seam. The parts are visible, the meaning broadened past them.", 0.85],
  // Adjective + noun, including specialized and exocentric cases.
  ["blackbird", ["black", "bird"], "endocentric", "adjective-noun", "semi-transparent", 1, "A species name, not any black bird — the female is brown. Fore-stress (BLACKbird) against the phrase black BIRD is the audible difference.", 0.9, { stress: "fore" }],
  ["bluebird", ["blue", "bird"], "endocentric", "adjective-noun", "semi-transparent", 1, "A species name like blackbird: the compound picks out one kind of blue bird and leaves the rest to the phrase.", 0.85],
  ["blackboard", ["black", "board"], "endocentric", "adjective-noun", "semi-transparent", 1, "A board for chalk, kept the name when boards turned green and then white. The adjective fossilized first.", 0.85],
  ["whiteboard", ["white", "board"], "endocentric", "adjective-noun", "transparent", 1, "The white successor to the blackboard, coined transparently on the same pattern.", 0.9],
  ["greenhouse", ["green", "house"], "endocentric", "adjective-noun", "semi-transparent", 1, "A glass house for plants, not a green house. Fore-stress marks the compound against the painted house of the phrase.", 0.9, { stress: "fore" }],
  ["hotdog", ["hot", "dog"], "exocentric", "adjective-noun", "semi-transparent", -1, "Hot reads clearly; dog contributes nothing about the contents, and the whole is neither hot by definition nor a dog. Also written hot dog; the plural is on the edge either way.", 0.85],
  ["software", ["soft", "ware"], "endocentric", "adjective-noun", "semi-transparent", 1, "The soft ware against hardware. Ware (goods) survives mainly in compounds like this pair.", 0.85],
  ["hardware", ["hard", "ware"], "endocentric", "adjective-noun", "semi-transparent", 1, "Hard goods, then the machine itself. Coined as software's opposite number, or the other way round; the pair is the point.", 0.85],
  ["freeway", ["free", "way"], "endocentric", "adjective-noun", "semi-transparent", 1, "A way free of tolls and crossings. Semi-transparent: free has narrowed to a road term.", 0.8],
  ["highway", ["high", "way"], "endocentric", "adjective-noun", "semi-transparent", 1, "Once the high, main road; now any major road. The adjective specialized centuries ago.", 0.8],
  ["grandmother", ["grand", "mother"], "endocentric", "adjective-noun", "semi-transparent", 1, "A mother one generation grander. Grand- is a kinship marker here, not a compliment, though it can be both.", 0.85],
  ["grandfather", ["grand", "father"], "endocentric", "adjective-noun", "semi-transparent", 1, "The grandfather counterpart: grand- counts generations in this family (grandparent, grandchild).", 0.85],
  ["sweetheart", ["sweet", "heart"], "exocentric", "adjective-noun", "semi-transparent", -1, "A person, not a heart: the possessor of the sweet heart is the understood head. Fore-stress against the phrase sweet HEART.", 0.85, { stress: "fore" }],
  ["redhead", ["red", "head"], "exocentric", "adjective-noun", "semi-transparent", -1, "A person with red hair, named by the part. Exocentric possessor compounds pluralize on the edge: redheads.", 0.9],
  ["bluebell", ["blue", "bell"], "exocentric", "adjective-noun", "semi-transparent", -1, "A flower shaped like a bell, not a bell. Resemblance compounds are exocentric with the shape as the clue.", 0.85, { stress: "fore" }],
  ["blackberry", ["black", "berry"], "endocentric", "adjective-noun", "semi-transparent", 1, "A berry that ripens black. Berry compounds are a family (blueberry, raspberry, cranberry) with transparency ranging from clear to cranberry-opaque.", 0.85],
  ["strawberry", ["straw", "berry"], "endocentric", "adjective-noun", "opaque", 1, "Berry reads; straw contributes nothing a present-day reader can use. The head survived, the modifier fossilized.", 0.85],
  ["butterfly", ["butter", "fly"], "exocentric", "noun-noun", "opaque", -1, "Neither butter nor a fly in the relevant sense. A compound whose parts mislead, kept whole by use — opaque is a reading, not a defect.", 0.9],
  ["darkroom", ["dark", "room"], "endocentric", "adjective-noun", "semi-transparent", 1, "A room kept dark for photography, not any dark room. Fore-stress separates the workplace from the unlit room.", 0.85, { stress: "fore" }],
  // Verb + noun: the exocentric doer names.
  ["pickpocket", ["pick", "pocket"], "exocentric", "verb-noun", "transparent", -1, "One who picks pockets, named by the act. Transparent and exocentric at once: the parts explain, the head (person) is outside.", 0.95],
  ["scarecrow", ["scare", "crow"], "exocentric", "verb-noun", "transparent", -1, "A figure that scares crows. The doer is a dummy, which the pattern does not care about.", 0.9],
  ["killjoy", ["kill", "joy"], "exocentric", "verb-noun", "transparent", -1, "One who kills joy. A character name a writer can coin cousins of (killbuzz is waiting) and be understood at sight.", 0.9],
  ["cutthroat", ["cut", "throat"], "exocentric", "verb-noun", "semi-transparent", -1, "A murderer, then ruthless competition. The literal act faded; the menace stayed.", 0.85],
  ["spoilsport", ["spoil", "sport"], "exocentric", "verb-noun", "transparent", -1, "One who spoils the sport. Beside killjoy, the playground branch of the verb+noun family.", 0.9],
  ["tattletale", ["tattle", "tale"], "exocentric", "verb-noun", "semi-transparent", -1, "One who tattles tales. Tattle is the rarer verb now, so the compound half-explains itself.", 0.8],
  ["breakfast", ["break", "fast"], "exocentric", "verb-noun", "semi-transparent", -1, "Breaking the night's fast: fast in the sense of not eating is now the rarer reading, so the parts half-explain the meal. Headedness is arguable — the meal is the event, not a fast — and the confidence says so.", 0.8],
  // Noun + verb and verbal nexus.
  ["haircut", ["hair", "cut"], "endocentric", "noun-verb", "transparent", 1, "A cut of the hair, as an event and a result. The verb part names what happens to the noun.", 0.9],
  ["sunset", ["sun", "set"], "endocentric", "noun-verb", "transparent", 1, "The setting of the sun. Beside sunrise, an event pair built on the same frame.", 0.9],
  ["sunrise", ["sun", "rise"], "endocentric", "noun-verb", "transparent", 1, "The rising of the sun. Rise and set do noun work inside the compound without changing shape.", 0.9],
  ["snowfall", ["snow", "fall"], "endocentric", "noun-verb", "transparent", 1, "Snow falling, measured. The same frame as rainfall and waterfall, at three scales.", 0.9],
  ["storytelling", ["story", "telling"], "endocentric", "verbal-nexus", "transparent", 1, "The telling of stories: object first, derived verb form as head. The pattern behind heartbreaking and record-breaking.", 0.9],
  ["heartbreaking", ["heart", "breaking"], "exocentric", "verbal-nexus", "transparent", -1, "Breaking hearts, said of a thing that is neither a heart nor a breaking. The understood head is whatever does the breaking.", 0.85],
  ["breathtaking", ["breath", "taking"], "exocentric", "verbal-nexus", "semi-transparent", -1, "Taking the breath away. Semi-transparent now that the praise sense leads and the gasp follows.", 0.85],
  ["record-breaking", ["record", "breaking"], "exocentric", "verbal-nexus", "transparent", -1, "Breaking records, as an adjective before a noun. The hyphen shows the join the solid heartbreaking no longer needs.", 0.9],
  ["truck driver", ["truck", "driver"], "endocentric", "verbal-nexus", "transparent", 1, "One who drives trucks: an open verbal-nexus compound, listed because the phrase is a job name, not a description of the moment.", 0.85],
  // Verb + particle and particle + verb.
  ["breakdown", ["break", "down"], "endocentric", "verb-particle", "semi-transparent", 0, "A breaking down, of a machine, a negotiation, or a person. The verb carries the head; the particle carries the direction of collapse.", 0.85],
  ["breakup", ["break", "up"], "endocentric", "verb-particle", "semi-transparent", 0, "A breaking up, of ice or of a couple. Also written break-up; the solid form is gaining.", 0.85],
  ["follow-up", ["follow", "up"], "endocentric", "verb-particle", "transparent", 0, "A following up, as noun and adjective. Plural on the edge: follow-ups, never follows-up.", 0.9, { plural: "follow-ups" }],
  ["takeout", ["take", "out"], "endocentric", "verb-particle", "transparent", 0, "Food taken out. The phrasal verb froze into a noun without changing a letter.", 0.9],
  ["checkout", ["check", "out"], "endocentric", "verb-particle", "transparent", 0, "The checking out, and the counter where it happens. Place senses grow on event compounds.", 0.9],
  ["lookout", ["look", "out"], "exocentric", "verb-particle", "semi-transparent", -1, "One who looks out, or the place they stand. Exocentric in the person sense, which is the older one.", 0.8],
  ["comeback", ["come", "back"], "endocentric", "verb-particle", "transparent", 0, "A coming back, especially after defeat. The particle back is the whole plot.", 0.9],
  ["setback", ["set", "back"], "endocentric", "verb-particle", "semi-transparent", 0, "A setting back of progress. Semi-transparent: set has many senses and this one is not the first a reader tries.", 0.8],
  ["check-in", ["check", "in"], "endocentric", "verb-particle", "transparent", 0, "The checking in, at a desk or an app. Hyphenated where checkout went solid: form is convention, not logic.", 0.9],
  ["outcome", ["out", "come"], "endocentric", "particle-verb", "semi-transparent", 1, "What comes out of a process. Particle-first compounds feel older and more fused than their verb-first cousins.", 0.85],
  ["income", ["in", "come"], "endocentric", "particle-verb", "semi-transparent", 1, "What comes in, specialized to money. The parts work only in the sense the word settled into.", 0.8],
  ["output", ["out", "put"], "endocentric", "particle-verb", "transparent", 1, "What is put out, of a machine or a mind. Beside input, a transparent pair.", 0.9],
  ["input", ["in", "put"], "endocentric", "particle-verb", "transparent", 1, "What is put in. The pair input/output shows particle-first compounding still coining.", 0.9],
  ["overthrow", ["over", "throw"], "endocentric", "particle-verb", "semi-transparent", 1, "To throw over, a government especially. The spatial image survives inside the political sense.", 0.8],
  // Copulative and reduplicative.
  ["bittersweet", ["bitter", "sweet"], "copulative", "adjective-adjective", "transparent", -2, "Bitter and sweet at once. Neither part modifies the other; the compound is the tension between them.", 0.95],
  ["singer-songwriter", ["singer", "songwriter"], "copulative", "noun-noun", "transparent", -2, "Both a singer and a songwriter. Copulative compounds pluralize on the edge: singer-songwriters.", 0.9],
  ["sleepwalk", ["sleep", "walk"], "copulative", "verb-verb", "transparent", -2, "To sleep and walk at once. The grammar rides on walk (sleepwalked), the sense needs both.", 0.9],
  ["stir-fry", ["stir", "fry"], "copulative", "verb-verb", "transparent", -2, "To stir while frying; also the dish. Two actions, one pan, one word.", 0.9],
  ["freeze-dry", ["freeze", "dry"], "copulative", "verb-verb", "transparent", -2, "To freeze and dry in one process. Copulative in sense, hyphenated in spelling.", 0.85],
  ["blue-green", ["blue", "green"], "copulative", "adjective-adjective", "transparent", -2, "Between blue and green, both and neither. Color compounds are the everyday copulatives.", 0.9],
  ["northeast", ["north", "east"], "copulative", "noun-noun", "transparent", -2, "North and east at once, as a direction and a region. Compass compounds went solid long ago.", 0.9],
  ["bye-bye", ["bye", "bye"], "copulative", "reduplicative", "semi-transparent", -2, "A doubled farewell, child-register and then ironic. Exact reduplication: the same part twice.", 0.85],
  ["tick-tock", ["tick", "tock"], "copulative", "reduplicative", "semi-transparent", -2, "The clock's two sounds as one word. Vowel-twist reduplication, like flip-flop and ping-pong.", 0.85],
  ["flip-flop", ["flip", "flop"], "copulative", "reduplicative", "semi-transparent", -2, "A sandal, a reversal, a circuit: all from the two-sound slap of the thing. The parts are sound effects first.", 0.85],
  ["ping-pong", ["ping", "pong"], "copulative", "reduplicative", "semi-transparent", -2, "Table tennis named by its sounds. Reduplicative naming is a coinage pattern a writer can still use.", 0.85],
  ["chit-chat", ["chit", "chat"], "copulative", "reduplicative", "semi-transparent", -2, "Light talk; chat reads, chit is the echo that makes it small. The twist diminishes, as in tick-tock it alternates.", 0.8],
  ["zigzag", ["zig", "zag"], "copulative", "reduplicative", "semi-transparent", -2, "A path of sharp turns, solid-spelled. Neither zig nor zag means much alone; together they draw the line.", 0.85],
  ["mishmash", ["mish", "mash"], "copulative", "reduplicative", "semi-transparent", -2, "A jumble. Mash hints at the mixing; mish is the echo. Solid spelling for an old reduplicative.", 0.8],
  ["helter-skelter", ["helter", "skelter"], "copulative", "reduplicative", "opaque", -2, "In disorderly haste. Neither part reads alone today; the rhythm carries the meaning.", 0.85],
  ["hanky-panky", ["hanky", "panky"], "copulative", "reduplicative", "opaque", -2, "Trickery or dalliance. Opaque parts, unmistakable music: reduplication as a wink.", 0.8],
  ["willy-nilly", ["willy", "nilly"], "copulative", "reduplicative", "opaque", -2, "Whether one wills it or not, worn down to a rhyme. The parts are fossils of a whole clause.", 0.8],
  // Hyphenated adjectives and noun + adjective.
  ["well-known", ["well", "known"], "endocentric", "other", "transparent", 1, "Known well, as an adjective before a noun. The hyphen marks the compound adjective; after the noun (she is well known) the phrase spelling returns.", 0.9],
  ["long-term", ["long", "term"], "endocentric", "adjective-noun", "transparent", 1, "Of a long term, as an adjective. Term is the head; the hyphen binds it to long before a noun.", 0.9],
  ["short-term", ["short", "term"], "endocentric", "adjective-noun", "transparent", 1, "The short counterpart of long-term. Pairs like this are coined by analogy on an established frame.", 0.9],
  ["full-time", ["full", "time"], "endocentric", "adjective-noun", "transparent", 1, "For the full time, as adjective and adverb. Beside part-time, a workplace pair.", 0.9],
  ["part-time", ["part", "time"], "endocentric", "noun-noun", "transparent", 1, "For part of the time. The frame is full-time's, the first part swapped.", 0.9],
  ["old-fashioned", ["old", "fashioned"], "exocentric", "adjective-noun", "semi-transparent", -1, "Fashioned in the old way, said of a thing or person that is neither old by definition nor a fashion. The understood head is the thing described.", 0.8],
  ["blue-eyed", ["blue", "eyed"], "exocentric", "adjective-noun", "transparent", -1, "Having blue eyes: the possessor pattern, like red-haired and three-legged. The -ed turns the noun into a having-adjective.", 0.9],
  ["red-haired", ["red", "haired"], "exocentric", "adjective-noun", "transparent", -1, "Having red hair. Possessor compounds describe the owner, who is never named inside the word.", 0.9],
  ["cold-blooded", ["cold", "blooded"], "exocentric", "adjective-noun", "semi-transparent", -1, "Having cold blood, of reptiles; then of people, metaphorically. The possessor pattern carrying a character judgment.", 0.85],
  ["warm-hearted", ["warm", "hearted"], "exocentric", "adjective-noun", "semi-transparent", -1, "Having a warm heart, in the kindness sense. Hearted survives mainly inside possessor compounds like this.", 0.85],
  ["open-minded", ["open", "minded"], "exocentric", "adjective-noun", "semi-transparent", -1, "Having an open mind. Minded is bound to compounds in this sense (narrow-minded, absent-minded).", 0.85],
  ["narrow-minded", ["narrow", "minded"], "exocentric", "adjective-noun", "semi-transparent", -1, "Having a narrow mind, as a judgment. The possessor pattern is English's standard character-sketch device.", 0.85],
  ["duty-free", ["duty", "free"], "endocentric", "noun-adjective", "transparent", 1, "Free of duty, the tax. Noun+adjective with free as head: sugar-free, carefree, duty-free.", 0.9],
  ["sugar-free", ["sugar", "free"], "endocentric", "noun-adjective", "transparent", 1, "Free of sugar. The -free frame coins at sight, which is why labels love it.", 0.95],
  ["snow-white", ["snow", "white"], "endocentric", "noun-adjective", "transparent", 1, "White as snow: the noun sets the standard for the adjective. Simile compounds (ice-cold, rock-hard) compress a comparison into a word.", 0.9],
  ["ice-cold", ["ice", "cold"], "endocentric", "noun-adjective", "transparent", 1, "Cold as ice. The standard is the first part; the quality is the head.", 0.9],
  ["rock-hard", ["rock", "hard"], "endocentric", "noun-adjective", "transparent", 1, "Hard as rock. A simile compound a reader unpacks without noticing the work.", 0.9],
  ["sky-high", ["sky", "high"], "endocentric", "noun-adjective", "semi-transparent", 1, "High as the sky, then merely very high (sky-high prices). The standard became an intensifier.", 0.85],
  ["world-famous", ["world", "famous"], "endocentric", "noun-adjective", "transparent", 1, "Famous throughout the world. The noun gives the scope, the adjective the quality.", 0.9],
  ["sun-dried", ["sun", "dried"], "exocentric", "noun-verb", "transparent", -1, "Dried by the sun, said of the tomato. The understood head is the thing dried; the pattern is a compressed passive.", 0.85],
  ["man-made", ["man", "made"], "exocentric", "noun-verb", "transparent", -1, "Made by people. Also written manmade; the hyphen is retiring as the compound settles.", 0.85],
  ["waterproof", ["water", "proof"], "endocentric", "noun-adjective", "semi-transparent", 1, "Proof against water. Proof in this sense (tested, resistant) lives in compounds: fireproof, bulletproof, foolproof.", 0.85],
  ["trustworthy", ["trust", "worthy"], "endocentric", "noun-adjective", "transparent", 1, "Worthy of trust. Worthy compounds (praiseworthy, noteworthy) keep the adjective as head.", 0.9],
  ["noteworthy", ["note", "worthy"], "endocentric", "noun-adjective", "transparent", 1, "Worthy of note. The frame is old and still readable at sight.", 0.9],
  // Open compounds: listed, never assumed from two words.
  ["ice cream", ["ice", "cream"], "endocentric", "noun-noun", "semi-transparent", 1, "Cream frozen with ice, as one food name. Open spelling, single unit: the plural, when it comes, is ice creams.", 0.9],
  ["high school", ["high", "school"], "endocentric", "adjective-noun", "semi-transparent", 1, "A school level, not a tall school. Listed because the phrase is an institution name; a school on a hill is the phrase reading.", 0.9],
  ["post office", ["post", "office"], "endocentric", "noun-noun", "semi-transparent", 1, "The office of the post, and the institution. Open compounds like this are why two words cannot be claimed from spelling alone.", 0.9],
  ["living room", ["living", "room"], "endocentric", "other", "semi-transparent", 1, "The room for living in company. Living is a gerund modifier; the unit is a room name, not a description.", 0.85],
  ["dining room", ["dining", "room"], "endocentric", "other", "transparent", 1, "The room for dining. Beside living room and bedroom, three room compounds in three spellings.", 0.9],
  ["coffee table", ["coffee", "table"], "endocentric", "noun-noun", "semi-transparent", 1, "The low table by the sofa, coffee or none. A furniture name, listed as a unit.", 0.85],
  ["traffic jam", ["traffic", "jam"], "endocentric", "noun-noun", "semi-transparent", 1, "Traffic jammed still. Jam the blockage, not jam the preserve: the head is the homograph that needs its modifier.", 0.85],
  ["peanut butter", ["peanut", "butter"], "endocentric", "noun-noun", "semi-transparent", 1, "A butter-like spread of peanuts, no butter required. The head names the texture, the modifier the source.", 0.85],
  ["hot dog", ["hot", "dog"], "exocentric", "adjective-noun", "semi-transparent", -1, "The open spelling of hotdog. Same compound, two forms in current use; neither is treated as the correct one here.", 0.85],
  ["real estate", ["real", "estate"], "endocentric", "adjective-noun", "semi-transparent", 1, "Land and buildings as property. Estate in its property sense survives here and in estate agent.", 0.85],
  ["credit card", ["credit", "card"], "endocentric", "noun-noun", "transparent", 1, "A card that extends credit. Beside debit card, a transparent modern pair.", 0.9],
  ["bus stop", ["bus", "stop"], "endocentric", "noun-noun", "transparent", 1, "Where the bus stops, as a place name. Open, transparent, and a unit on every map.", 0.9],
  ["climate change", ["climate", "change"], "endocentric", "noun-noun", "transparent", 1, "Change of climate, as the named phenomenon. Listed as a unit; collocationDepth.ts owns the pairing's usage texture.", 0.85],
  ["attorney general", ["attorney", "general"], "endocentric", "noun-adjective", "semi-transparent", 0, "The chief attorney, with the adjective after the noun in the French order. Head first, so the plural is attorneys general.", 0.9, { plural: "attorneys general" }],
  // Phrase compounds and head-first forms.
  ["mother-in-law", ["mother", "in", "law"], "endocentric", "phrase-compound", "semi-transparent", 0, "A mother by law rather than birth. Head first inside the phrase, so the plural is mothers-in-law.", 0.95, { plural: "mothers-in-law" }],
  ["father-in-law", ["father", "in", "law"], "endocentric", "phrase-compound", "semi-transparent", 0, "The father counterpart, same frame, same internal plural: fathers-in-law.", 0.95, { plural: "fathers-in-law" }],
  ["editor-in-chief", ["editor", "in", "chief"], "endocentric", "phrase-compound", "semi-transparent", 0, "The chief editor, head first. Plural editors-in-chief, on the head inside the phrase.", 0.9, { plural: "editors-in-chief" }],
  ["court-martial", ["court", "martial"], "endocentric", "noun-adjective", "semi-transparent", 0, "A military court, adjective after noun. Plural courts-martial on the head; the verb court-martialed pluralizes its tense on the edge instead.", 0.9, { plural: "courts-martial" }],
  ["passerby", ["passer", "by"], "endocentric", "phrase-compound", "semi-transparent", 0, "One who passes by, solid-spelled with the head first. Plural passersby keeps the -s on the head, inside the solid word.", 0.9, { plural: "passersby" }],
  ["forget-me-not", ["forget", "me", "not"], "exocentric", "phrase-compound", "semi-transparent", -1, "The flower named by a plea. No head inside, so the plural is on the edge: forget-me-nots.", 0.9, { plural: "forget-me-nots" }],
  ["jack-in-the-box", ["jack", "in", "the", "box"], "exocentric", "phrase-compound", "semi-transparent", -1, "The toy named by its scene. Plurals vary (jacks-in-the-box and jack-in-the-boxes are both heard); the listed form puts it on the figure.", 0.8, { plural: "jacks-in-the-box" }],
  ["merry-go-round", ["merry", "go", "round"], "exocentric", "phrase-compound", "semi-transparent", -1, "The carousel, named by the going round. No head inside; plural merry-go-rounds on the edge.", 0.85, { plural: "merry-go-rounds" }],
  ["state-of-the-art", ["state", "of", "the", "art"], "exocentric", "phrase-compound", "semi-transparent", -1, "At the current state of the art, as an adjective. A whole phrase doing one adjective's work, hyphens showing the freeze.", 0.85],
  // Cranberry and unique parts inside compounds.
  ["cranberry", ["cran", "berry"], "endocentric", "noun-noun", "semi-transparent", 1, "Berry reads clearly; cran- occurs nowhere else. The textbook unique part, and rootDepth.ts owns its root reading.", 0.95, { unique: 0 }],
  ["huckleberry", ["huckle", "berry"], "endocentric", "noun-noun", "semi-transparent", 1, "Huckle- is unique to this berry. The word is read whole, with berry as its only living part.", 0.9, { unique: 0 }],
  ["raspberry", ["rasp", "berry"], "endocentric", "noun-noun", "semi-transparent", 1, "Rasp the verb is a free word, but it is not what rasp- contributes here; berry is the only living piece.", 0.8, { unique: 0 }],
  ["lukewarm", ["luke", "warm"], "endocentric", "adjective-adjective", "semi-transparent", 1, "Luke- meant tepid and occurs only in this compound; warm carries the living meaning, drifted to unenthusiastic as well.", 0.9, { unique: 0 }],
  ["cobweb", ["cob", "web"], "endocentric", "noun-noun", "semi-transparent", 1, "Cob- was an old word for a spider; today only web reads. A fossil kept by one word.", 0.85, { unique: 0 }],
  ["twilight", ["twi", "light"], "endocentric", "other", "semi-transparent", 1, "Twi- once meant half or between; synchronically it lives only here, in the half-light.", 0.85, { unique: 0 }],
  // Linking -s- at the seam.
  ["sportsman", ["sports", "man"], "endocentric", "noun-noun", "transparent", 1, "A man of sports, with the linking -s- kept at the seam. The modifier wears a plural shape inside a singular compound.", 0.85, { linking: "s" }],
  ["craftsman", ["crafts", "man"], "endocentric", "noun-noun", "transparent", 1, "A man of crafts, linking -s- at the seam. Beside craftswoman and craftsmanship, the -s- is part of the family spelling.", 0.85, { linking: "s" }],
  ["statesman", ["states", "man"], "endocentric", "noun-noun", "semi-transparent", 1, "A man of state, with linking -s-. Semi-transparent now that the sense is a compliment as much as a job.", 0.8, { linking: "s" }],
  ["saleswoman", ["sales", "woman"], "endocentric", "noun-noun", "transparent", 1, "A woman in sales, linking -s- from the department name. The seam letter belongs to the modifier's plural shape.", 0.85, { linking: "s" }],
  ["townspeople", ["towns", "people"], "endocentric", "noun-noun", "transparent", 1, "The people of a town, linking -s- at the seam. Already plural in sense and shape.", 0.85, { linking: "s", plural: "townspeople" }],
  // Combining forms: bound classical parts.
  ["photograph", ["photo", "graph"], "endocentric", "combining-form", "semi-transparent", 1, "Light-writing, in bound parts: neither photo- nor -graph is a free word in this use, though photo escaped as a clipping.", 0.9],
  ["telescope", ["tele", "scope"], "endocentric", "combining-form", "semi-transparent", 1, "Far-seeing, in bound parts. Scope escaped as a free word with a widened sense; inside telescope it is the seeing part.", 0.9],
  ["microscope", ["micro", "scope"], "endocentric", "combining-form", "semi-transparent", 1, "Small-seeing, coined against telescope. The pair shows combining forms still building instruments.", 0.9],
  ["biology", ["bio", "logy"], "endocentric", "combining-form", "semi-transparent", 1, "The study of life, in bound parts. -logy names a study wherever it lands (geology, psychology).", 0.9],
  ["geology", ["geo", "logy"], "endocentric", "combining-form", "semi-transparent", 1, "The study of the earth. Geo- and -logy are combining forms, not free words in this build.", 0.9],
  ["democracy", ["demo", "cracy"], "endocentric", "combining-form", "semi-transparent", 1, "Rule by the people, in bound parts. -cracy names a rule (bureaucracy, meritocracy, the newer coinages).", 0.85],
  ["thermometer", ["thermo", "meter"], "endocentric", "combining-form", "semi-transparent", 1, "A heat-measurer. Meter is a free word elsewhere; here it is the measuring combining form.", 0.85],
  ["autograph", ["auto", "graph"], "endocentric", "combining-form", "semi-transparent", 1, "Self-writing: a signature. Auto- here is self, not automobile, though the car borrowed the same part.", 0.85],
  ["biography", ["bio", "graphy"], "endocentric", "combining-form", "semi-transparent", 1, "Life-writing. -graphy names a writing or recording (geography, photography) against -logy's study.", 0.9],
  ["geography", ["geo", "graphy"], "endocentric", "combining-form", "semi-transparent", 1, "Earth-writing: the description of places. The combining-form system at its most regular.", 0.9],
  ["television", ["tele", "vision"], "endocentric", "combining-form", "semi-transparent", 1, "Far-vision, a hybrid of Greek tele- and Latin vision. Hybrids are normal in combining-form coinage, whatever purists said at the time.", 0.85],
  ["automobile", ["auto", "mobile"], "endocentric", "combining-form", "semi-transparent", 1, "Self-moving, Greek auto- on Latin mobile. The hybrid that outran the purists' alternatives.", 0.85],
  ["underground", ["under", "ground"], "endocentric", "preposition-noun", "semi-transparent", 1, "Under the ground, then the railway and the resistance that borrowed the hiding place. The spatial image survives every sense.", 0.85],
  ["overcoat", ["over", "coat"], "endocentric", "preposition-noun", "transparent", 1, "A coat worn over other clothes. The preposition says where the head sits.", 0.9],
  ["afternoon", ["after", "noon"], "endocentric", "preposition-noun", "transparent", 1, "After noon, as one stretch of day. Beside forenoon, the older pair member now rare.", 0.9],
  ["inside", ["in", "side"], "endocentric", "preposition-noun", "semi-transparent", 1, "The in side, then the interior generally. Solid spelling hides a place phrase frozen whole.", 0.8],
  ["x-ray", ["x", "ray"], "endocentric", "other", "semi-transparent", 1, "The unknown ray, named with the algebra letter for the unknown. A one-letter modifier, hyphenated to keep it visible.", 0.9],
];

export const COMPOUND_EXAMPLES: readonly CompoundEntry[] = Object.freeze(
  COMPOUND_ROWS.map(
    ([word, parts, relation, pattern, transparency, headIndex, note,
      confidence, extras]) =>
      Object.freeze({
        word,
        parts: Object.freeze([...parts]),
        form: formOfSpelling(word),
        relation,
        pattern,
        transparency,
        headIndex: headIndex >= 0 ? headIndex : null,
        coHead: headIndex === -2,
        note,
        confidence,
        ...(extras?.unique !== undefined
          ? { uniquePartIndex: extras.unique }
          : {}),
        ...(extras?.linking ? { linkingElement: extras.linking } : {}),
        ...(extras?.plural ? { plural: extras.plural } : {}),
        ...(extras?.stress ? { stress: extras.stress } : {}),
      }),
  ),
);

const COMPOUND_BY_WORD = new Map(COMPOUND_EXAMPLES.map((e) => [e.word, e]));

/** Authored compound entry for a word or phrase, when listed. */
export function compoundEntry(word: string): CompoundEntry | undefined {
  return COMPOUND_BY_WORD.get(normalizeCompoundTerm(word));
}

// ---------------------------------------------------------------------------
// Lookalikes: apparent parts that are not a living compound
// ---------------------------------------------------------------------------

export interface CompoundLookalike {
  word: string;
  /** The tempting split; it rebuilds the spelling, not the sense. */
  apparentParts: readonly string[];
  note: string;
  confidence: number;
}

// [word, apparentParts, note, confidence]
type LookalikeRow = readonly [string, readonly string[], string, number];

const LOOKALIKE_ROWS: readonly LookalikeRow[] = [
  ["carpet", ["car", "pet"], "Not a car, not a pet: the apparent parts are a spelling accident. Segmenting it invents a false family.", 0.95],
  ["mushroom", ["mush", "room"], "Not a room for mush. The fungus name arrived as one piece; the room is a coincidence of letters.", 0.9],
  ["mandate", ["man", "date"], "Not a man's date. An order, from a Latin hand-giving; the English parts are a false friend for splitters.", 0.9],
  ["candid", ["can", "did"], "Not can plus did. Frank, from a Latin whiteness word; the split is pure spelling luck.", 0.9],
  ["legend", ["leg", "end"], "Not the end of a leg. A story to be read, worn into a shape that invites the wrong cut.", 0.9],
  ["onion", ["on", "ion"], "Not on plus ion. The vegetable predates the physics particle by millennia; the split is a joke, not a reading.", 0.9],
  ["union", ["uni", "on"], "Not uni- plus on as a living compound. A joining, read whole; onion beside it is the standing warning against letter splits.", 0.85],
  ["therapist", ["the", "rapist"], "Therapy plus -ist, not the plus rapist. The classic false split, named here so attested halves never claim it.", 0.95],
  ["understand", ["under", "stand"], "Standing under does not deliver comprehending. Whatever its history, the parts are not living pieces of the present-day word.", 0.9],
  ["handsome", ["hand", "some"], "Once handy, then good-looking. -some is a suffix here, not the free word some; the compound reading is a mirage.", 0.85],
  ["outrage", ["out", "rage"], "Not out plus rage, though the sense tempts. A French borrowing read whole; the rage arrived by spelling, not by build.", 0.85],
  ["rampage", ["ram", "page"], "Not a ram on a page. A violent rush, read whole; the animal and the leaf are letter coincidences.", 0.9],
  ["manage", ["man", "age"], "Not the age of man. To handle, from a hand word in its history; the present-day parts do not add up.", 0.85],
  ["village", ["vill", "age"], "Not an age of vill. -age is a suffix shape here, and vill is not a living part.", 0.85],
  ["cabbage", ["cab", "bage"], "Not a cab with bage. The vegetable arrived whole; bage is not a part English keeps.", 0.9],
  ["luggage", ["lug", "gage"], "Lug is a real verb and the sense is close, but -gage is not a living part; the word is read whole, not built.", 0.8],
  ["message", ["mess", "age"], "Not the age of mess, however it feels. -age is suffix furniture; the compound split is a false friend.", 0.9],
  ["passage", ["pass", "age"], "Pass is visible, -age is not a free part. A suffix word wearing compound clothes.", 0.85],
  ["boycott", ["boy", "cott"], "Named for a man, Captain Boycott; cott is not a part. Proper-name words split worst of all.", 0.9],
  ["gossip", ["gos", "sip"], "Not a sip of gos. Once a godparent word, worn smooth; no living part survives the split.", 0.85],
];

export const COMPOUND_LOOKALIKES: readonly CompoundLookalike[] =
  Object.freeze(
    LOOKALIKE_ROWS.map(([word, apparentParts, note, confidence]) =>
      Object.freeze({
        word,
        apparentParts: Object.freeze([...apparentParts]),
        note,
        confidence,
      }),
    ),
  );

const LOOKALIKE_BY_WORD = new Map(
  COMPOUND_LOOKALIKES.map((e) => [e.word, e]),
);

/** Lookalike entry for a word, when listed. */
export function compoundLookalike(
  word: string,
): CompoundLookalike | undefined {
  return LOOKALIKE_BY_WORD.get(normalizeCompoundTerm(word));
}

// ---------------------------------------------------------------------------
// Stress contrast pairs: compound against phrase
// ---------------------------------------------------------------------------

export interface CompoundStressPair {
  /** The compound, fore-stressed in the usual description. */
  compound: string;
  /** The lookalike phrase, final-stressed. */
  phrase: string;
  note: string;
}

// [compound, phrase, note]
type StressPairRow = readonly [string, string, string];

const STRESS_PAIR_ROWS: readonly StressPairRow[] = [
  ["blackbird", "black bird", "BLACKbird is the species; a black BIRD is any bird that is black. Stress and specialization arrive together."],
  ["greenhouse", "green house", "GREENhouse grows plants; a green HOUSE is painted. The compound is not the sum of the phrase."],
  ["darkroom", "dark room", "DARKroom is the photographer's workplace; a dark ROOM is merely unlit."],
  ["bluebell", "blue bell", "BLUEbell is the flower; a blue BELL is a bell colored blue. Resemblance compounds stress the modifier."],
  ["sweetheart", "sweet heart", "SWEETheart is the person; a sweet HEART is the disposition. The exocentric reading carries the fore-stress."],
  ["highchair", "high chair", "HIGHchair is the baby's seat as one furniture name; a high CHAIR is any chair that is high. Also written high chair, which is the point: spelling lags stress."],
  ["english teacher", "english teacher", "An ENGLISH teacher teaches English; an English TEACHER is a teacher from England. Same spelling, two stresses, two compounds — the standing proof that letters do not carry the reading."],
  ["french teacher", "french teacher", "A FRENCH teacher teaches French; a French TEACHER comes from France. Open compounds can hide the ambiguity entirely."],
];

export const COMPOUND_STRESS_PAIRS: readonly CompoundStressPair[] =
  Object.freeze(
    STRESS_PAIR_ROWS.map(([compound, phrase, note]) =>
      Object.freeze({ compound, phrase, note }),
    ),
  );

/** Stress-contrast pair for a compound or phrase, when listed. */
export function compoundStressPair(
  word: string,
): CompoundStressPair | undefined {
  const term = normalizeCompoundTerm(word);
  return COMPOUND_STRESS_PAIRS.find(
    (pair) => pair.compound === term || pair.phrase === term,
  );
}

// ---------------------------------------------------------------------------
// Caller lexicon: the writer's own compound tagging wins
// ---------------------------------------------------------------------------

export interface CompoundLexiconEntry {
  /** The compound as written, normalized ("ice cream", "well-known"). */
  word: string;
  /** Parts in reading order, as the writer files them. */
  parts: readonly string[];
  form?: Exclude<CompoundForm, "not-compound" | "unresolved">;
  relation?: Exclude<CompoundRelation, "not-applicable" | "unresolved">;
  pattern?: Exclude<CompoundPattern, "not-applicable" | "unresolved">;
  transparency?: Exclude<
    CompoundTransparency, "not-applicable" | "unresolved"
  >;
  /**
   * Index of the head part. Null states the head is outside
   * (exocentric); absent leaves headedness to the relation.
   */
  headIndex?: number | null;
  gloss?: string;
  note?: string;
  plural?: string;
  stress?: Exclude<CompoundStress, "unresolved">;
}

const FORM_SET = new Set<string>(COMPOUND_FORMS);
const RELATION_SET = new Set<string>(COMPOUND_RELATIONS);
const PATTERN_SET = new Set<string>(COMPOUND_PATTERNS);
const TRANSPARENCY_SET = new Set<string>(COMPOUND_TRANSPARENCIES);
const STRESS_SET = new Set<string>(COMPOUND_STRESSES);

function cleanText(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.trim().replace(/\s+/g, " ").slice(0, max);
  return text || undefined;
}

function cleanTerm(value: unknown): string {
  if (typeof value !== "string") return "";
  return normalizeWord(value).replace(/’/g, "'").replace(/[^a-z0-9' -]/g, "");
}

function cleanPart(value: unknown): string {
  if (typeof value !== "string") return "";
  return normalizeWord(value)
    .replace(/’/g, "'")
    .replace(/[^a-z0-9']/g, "")
    .slice(0, 40);
}

/**
 * Validate untrusted caller lexicon data (saved compound
 * tagging, imported glossaries, coined-word lists). Invalid
 * entries drop out; a repeated word keeps its last
 * definition. Capped at 500 entries. Parts are kept as the
 * writer filed them even when they do not rebuild the
 * spelling (a coined respelling is the writer's to make);
 * the reading notes the mismatch instead of correcting it.
 */
export function sanitizeCompoundLexicon(
  raw: unknown,
): CompoundLexiconEntry[] {
  if (!Array.isArray(raw)) return [];
  const byWord = new Map<string, CompoundLexiconEntry>();
  for (const item of raw.slice(0, 2000)) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const word = cleanTerm(record.word);
    if (!word || !Array.isArray(record.parts)) continue;
    const parts = record.parts
      .slice(0, 6)
      .map(cleanPart)
      .filter(Boolean);
    if (parts.length < 2) continue;
    const entry: CompoundLexiconEntry = { word, parts };
    if (
      typeof record.form === "string" &&
      FORM_SET.has(record.form) &&
      record.form !== "not-compound" &&
      record.form !== "unresolved"
    ) {
      entry.form = record.form as CompoundLexiconEntry["form"];
    }
    if (
      typeof record.relation === "string" &&
      RELATION_SET.has(record.relation) &&
      record.relation !== "not-applicable" &&
      record.relation !== "unresolved"
    ) {
      entry.relation = record.relation as CompoundLexiconEntry["relation"];
    }
    if (
      typeof record.pattern === "string" &&
      PATTERN_SET.has(record.pattern) &&
      record.pattern !== "not-applicable" &&
      record.pattern !== "unresolved"
    ) {
      entry.pattern = record.pattern as CompoundLexiconEntry["pattern"];
    }
    if (
      typeof record.transparency === "string" &&
      TRANSPARENCY_SET.has(record.transparency) &&
      record.transparency !== "not-applicable" &&
      record.transparency !== "unresolved"
    ) {
      entry.transparency =
        record.transparency as CompoundLexiconEntry["transparency"];
    }
    if (record.headIndex === null) {
      entry.headIndex = null;
    } else if (
      typeof record.headIndex === "number" &&
      Number.isInteger(record.headIndex) &&
      record.headIndex >= 0 &&
      record.headIndex < parts.length
    ) {
      entry.headIndex = record.headIndex;
    }
    const gloss = cleanText(record.gloss, 240);
    if (gloss) entry.gloss = gloss;
    const note = cleanText(record.note, 240);
    if (note) entry.note = note;
    const plural = cleanTerm(record.plural);
    if (plural) entry.plural = plural;
    if (
      typeof record.stress === "string" &&
      STRESS_SET.has(record.stress) &&
      record.stress !== "unresolved"
    ) {
      entry.stress = record.stress as CompoundLexiconEntry["stress"];
    }
    byWord.set(word, entry);
    if (byWord.size >= 500) break;
  }
  return [...byWord.values()];
}

export interface CompoundOptions {
  /**
   * Words the caller knows stand alone (dictionary, saved
   * words, document vocabulary). Both halves of a solid word
   * attested here make an attested-split candidate; absence
   * never proves a half is not a word, it leaves the solid
   * word unresolved.
   */
  knownWords?: readonly string[];
  /** The writer's own compound tagging; wins word for word. */
  lexicon?: readonly CompoundLexiconEntry[];
  limit?: number;
}

/** Normalized compound term: lowercase, joins kept, edges trimmed. */
export function normalizeCompoundTerm(term: string): string {
  return normalizeWord(term)
    .replace(/’/g, "'")
    .replace(/\s*-\s*/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Grouping key for a compound reading: its parts joined with
 * "+", so hotdog and hot dog file together ("hot+dog") while
 * a different split of the same letters files apart.
 */
export function compoundKey(parts: readonly string[]): string {
  return parts.map((part) => cleanPart(part)).filter(Boolean).join("+");
}

/** Parts as written: split a term on its visible joins. */
export function visibleCompoundParts(term: string): string[] {
  const normalized = normalizeCompoundTerm(term);
  if (!normalized) return [];
  return normalized.split(/[- ]+/).filter(Boolean);
}

// ---------------------------------------------------------------------------
// Attested splits of a solid word
// ---------------------------------------------------------------------------

export interface CompoundSplit {
  parts: readonly string[];
  /** "man + slaughter", for display. */
  label: string;
  basis: "authored-table" | "caller" | "attested-split";
  note: string;
}

/**
 * Every two-part split of a solid word whose halves both
 * stand in the caller's word list, plus the authored or
 * caller split when one exists. Ranked with the listed split
 * first, then by the longer shorter-half (a split into two
 * substantial words before one into a stub and a remainder),
 * then alphabetically. An attested split is a candidate
 * reading, never a finding: manslaughter splits two ways
 * when mans and laughter are both attested, and both are
 * reported.
 */
export function splitCompoundCandidates(
  input: string,
  options: CompoundOptions = {},
): CompoundSplit[] {
  const word = normalizeCompoundTerm(input);
  if (!word || word.includes("-") || word.includes(" ")) return [];
  if (!/^[a-z]+$/.test(word)) return [];
  const known = new Set(cleanWordList(options.knownWords ?? []));
  const splits: CompoundSplit[] = [];
  const seen = new Set<string>();
  const push = (split: CompoundSplit) => {
    const key = compoundKey(split.parts);
    if (seen.has(key)) return;
    seen.add(key);
    splits.push(split);
  };
  const caller = sanitizeCompoundLexicon(options.lexicon ?? []).find(
    (entry) => entry.word === word,
  );
  if (caller) {
    push({
      parts: caller.parts,
      label: caller.parts.join(" + "),
      basis: "caller",
      note: "The caller's own split; it wins over every other reading.",
    });
  }
  const table = COMPOUND_BY_WORD.get(word);
  if (table) {
    push({
      parts: table.parts,
      label: table.parts.join(" + "),
      basis: "authored-table",
      note: table.note,
    });
  }
  const attested: CompoundSplit[] = [];
  for (let at = 2; at <= word.length - 2; at += 1) {
    const left = word.slice(0, at);
    const right = word.slice(at);
    if (!known.has(left) || !known.has(right)) continue;
    attested.push({
      parts: [left, right],
      label: `${left} + ${right}`,
      basis: "attested-split",
      note:
        `Both "${left}" and "${right}" stand alone in the caller's ` +
        `list, so this split is worth showing; attested halves can ` +
        `still be coincidence, so it stays a candidate.`,
    });
  }
  attested.sort(
    (a, b) =>
      Math.min(b.parts[0].length, b.parts[1].length) -
        Math.min(a.parts[0].length, a.parts[1].length) ||
      a.label.localeCompare(b.label),
  );
  for (const split of attested) push(split);
  return splits.slice(0, clampLimit(options.limit, 25));
}

// ---------------------------------------------------------------------------
// Plural placement
// ---------------------------------------------------------------------------

const IRREGULAR_PLURALS: Readonly<Record<string, string>> = {
  man: "men",
  woman: "women",
  person: "people",
  child: "children",
  foot: "feet",
  tooth: "teeth",
  goose: "geese",
  mouse: "mice",
  louse: "lice",
  life: "lives",
  knife: "knives",
  leaf: "leaves",
  wolf: "wolves",
  wife: "wives",
  shelf: "shelves",
  calf: "calves",
  half: "halves",
  loaf: "loaves",
  self: "selves",
  thief: "thieves",
  ox: "oxen",
};

/**
 * Regular English plural of one part, with the common
 * irregular heads (man/men, foot/feet, life/lives) listed.
 * A spelling rule for placement, not a claim about any
 * particular word's established plural.
 */
export function pluralizeCompoundPart(part: string): string {
  const word = cleanPart(part);
  if (!word) return "";
  const irregular = IRREGULAR_PLURALS[word];
  if (irregular) return irregular;
  if (/[^aeiou]y$/.test(word)) return `${word.slice(0, -1)}ies`;
  if (/(s|x|z|ch|sh)$/.test(word)) return `${word}es`;
  if (/[^aeiou]o$/.test(word) && word.length <= 4) return `${word}es`;
  return `${word}s`;
}

export interface CompoundPlural {
  /** The plural as written, or null when placement is unresolved. */
  form: string | null;
  /**
   * Where the plural marking lands: on an internal head
   * (mothers-in-law), on the edge (pickpockets, follow-ups),
   * none (no compound claimed), or unresolved.
   */
  placement: "head" | "edge" | "none" | "unresolved";
  basis: CompoundBasis;
  note: string;
}

function joinParts(
  parts: readonly string[],
  form: Exclude<CompoundForm, "not-compound" | "unresolved">,
): string {
  if (form === "solid") return parts.join("");
  if (form === "open") return parts.join(" ");
  // Hyphenated and mixed both rejoin with hyphens; a mixed
  // unit's original space placement is the caller's to keep.
  return parts.join("-");
}

function pluralFor(
  word: string,
  parts: readonly string[],
  form: Exclude<CompoundForm, "not-compound" | "unresolved">,
  relation: CompoundRelation,
  headIndex: number | null,
  coHead: boolean,
  basis: CompoundBasis,
  listedPlural: string | undefined,
): CompoundPlural {
  if (listedPlural) {
    const placement =
      headIndex !== null && headIndex < parts.length - 1 && !coHead
        ? "head"
        : "edge";
    return {
      form: listedPlural,
      placement,
      basis,
      note:
        placement === "head"
          ? `Listed plural on the internal head "${parts[headIndex as number]}": ${listedPlural}.`
          : `Listed plural on the edge: ${listedPlural}.`,
    };
  }
  if (parts.length < 2) {
    return {
      form: null, placement: "none", basis,
      note: "No compound parts, so no compound plural placement to read.",
    };
  }
  if (relation === "unresolved") {
    return {
      form: null, placement: "unresolved", basis,
      note:
        "Headedness is unresolved, so plural placement is too: " +
        "an internal head takes the plural inside (mothers-in-law), " +
        "an exocentric or edge-headed compound takes it on the edge " +
        "(pickpockets). Spelling alone does not choose.",
    };
  }
  if (
    relation === "endocentric" &&
    headIndex !== null &&
    headIndex < parts.length - 1
  ) {
    const pluralParts = parts.map((part, index) =>
      index === headIndex ? pluralizeCompoundPart(part) : part,
    );
    const form2 = joinParts(pluralParts, form);
    return {
      form: form2,
      placement: "head",
      basis,
      note:
        `The head "${parts[headIndex]}" sits inside the compound, ` +
        `so the plural lands on it: ${form2}.`,
    };
  }
  const pluralParts = parts.map((part, index) =>
    index === parts.length - 1 ? pluralizeCompoundPart(part) : part,
  );
  const form2 = joinParts(pluralParts, form);
  return {
    form: form2,
    placement: "edge",
    basis,
    note:
      relation === "exocentric"
        ? `The head is outside the compound, so the plural goes on the edge: ${form2}.`
        : relation === "copulative"
          ? `Both parts hold at once, so the plural goes on the edge: ${form2}.`
          : `The head is the last part of "${word}", so the plural lands at the edge: ${form2}.`,
  };
}

// ---------------------------------------------------------------------------
// Single-unit compound reading
// ---------------------------------------------------------------------------

export interface CompoundMember {
  text: string;
  index: number;
  role: CompoundMemberRole;
  kind: CompoundMemberKind;
  /** True when the caller's word list attests this part alone. */
  attested: boolean;
  /** Share of the compound's letters this part carries, 0..1. */
  share: number;
}

export interface CompoundStressReading {
  pattern: CompoundStress;
  basis: CompoundBasis;
  note: string;
}

export interface CompoundReading {
  /** Normalized unit as analyzed ("ice cream", "well-known"). */
  word: string;
  status: CompoundStatus;
  form: CompoundForm;
  basis: CompoundBasis;
  parts: CompoundMember[];
  /** Part texts in reading order, for display and grouping. */
  partTexts: string[];
  /** "book + shelf", or the word itself when left whole. */
  label: string;
  /** Grouping key from the parts ("book+shelf"); "" when whole. */
  key: string;
  relation: CompoundRelation;
  pattern: CompoundPattern;
  transparency: CompoundTransparency;
  /** The head part, or null when outside / both / unresolved. */
  head: string | null;
  headIndex: number | null;
  headPosition: CompoundHeadPosition;
  /** Parts that are not the head, in reading order. */
  modifiers: string[];
  firstPart: string | null;
  finalPart: string | null;
  partCount: number;
  /** Letters in the parts, joins excluded. */
  letterCount: number;
  /** Mean part length in letters; null when no parts claimed. */
  meanPartLength: number | null;
  linkingElement?: string;
  plural: CompoundPlural;
  stress: CompoundStressReading;
  /** Other splits worth showing (attested alternatives). */
  alternatives: CompoundSplit[];
  confidence: CompoundConfidence;
  /** 0..1 where a table states it; a reading aid, not a rank. */
  confidenceScore: number;
  gloss?: string;
  note?: string;
  tableEntry?: CompoundEntry;
  lookalike?: CompoundLookalike;
  caller?: CompoundLexiconEntry;
  ambiguities: string[];
  notes: string[];
}

const PARTICLES = new Set([
  "up", "down", "out", "off", "on", "in", "by", "over", "under",
  "away", "back", "through", "along", "apart", "aside", "forth",
]);

function headPositionOf(
  relation: CompoundRelation,
  headIndex: number | null,
  coHead: boolean,
  partCount: number,
): CompoundHeadPosition {
  if (relation === "not-applicable") return "not-applicable";
  if (relation === "unresolved") return "unresolved";
  if (coHead) return "both";
  if (headIndex === null) return "none";
  if (headIndex === 0) return "initial";
  if (headIndex === partCount - 1) return "final";
  return "medial";
}

interface ReadingSeed {
  word: string;
  status: CompoundStatus;
  form: CompoundForm;
  basis: CompoundBasis;
  partTexts: string[];
  relation: CompoundRelation;
  pattern: CompoundPattern;
  transparency: CompoundTransparency;
  headIndex: number | null;
  coHead: boolean;
  confidence: CompoundConfidence;
  confidenceScore: number;
  known: ReadonlySet<string>;
  uniquePartIndex?: number;
  linkingElement?: string;
  listedPlural?: string;
  stressPattern?: Exclude<CompoundStress, "unresolved">;
  gloss?: string;
  note?: string;
  tableEntry?: CompoundEntry;
  lookalike?: CompoundLookalike;
  caller?: CompoundLexiconEntry;
  alternatives?: CompoundSplit[];
  ambiguities?: string[];
  notes?: string[];
}

function buildReading(seed: ReadingSeed): CompoundReading {
  const partTexts = seed.partTexts;
  const letterCount = partTexts.reduce((sum, part) => sum + part.length, 0);
  const parts: CompoundMember[] = partTexts.map((text, index) => {
    let role: CompoundMemberRole = "unresolved";
    if (seed.coHead) role = "co-head";
    else if (seed.headIndex === index) role = "head";
    else if (seed.uniquePartIndex === index) role = "unique";
    else if (
      (seed.pattern === "verb-particle" && index === partTexts.length - 1) ||
      (seed.pattern === "particle-verb" && index === 0)
    ) {
      role = "particle";
    } else if (seed.relation !== "unresolved" &&
      seed.relation !== "not-applicable") {
      role = "modifier";
    }
    let kind: CompoundMemberKind = "unresolved";
    if (seed.uniquePartIndex === index) kind = "unique";
    else if (seed.pattern === "combining-form") kind = "bound-combining";
    else if (role === "particle" || PARTICLES.has(text) &&
      (seed.pattern === "verb-particle" || seed.pattern === "particle-verb" ||
        seed.pattern === "phrase-compound")) {
      kind = "particle";
    } else if (seed.known.has(text) || seed.basis === "authored-table" ||
      seed.basis === "caller") {
      kind = "free";
    }
    return {
      text,
      index,
      role,
      kind,
      attested: seed.known.has(text),
      share: letterCount === 0 ? 0 : text.length / letterCount,
    };
  });
  const head =
    seed.headIndex !== null && !seed.coHead
      ? (partTexts[seed.headIndex] ?? null)
      : null;
  const modifiers = partTexts.filter(
    (_, index) => seed.coHead || index !== seed.headIndex,
  );
  const formForPlural =
    seed.form === "not-compound" || seed.form === "unresolved"
      ? null
      : seed.form;
  const plural: CompoundPlural = formForPlural
    ? pluralFor(
        seed.word, partTexts, formForPlural, seed.relation,
        seed.headIndex, seed.coHead, seed.basis, seed.listedPlural,
      )
    : {
        form: null,
        placement: seed.status === "not-compound" ? "none" : "unresolved",
        basis: seed.basis,
        note:
          seed.status === "not-compound"
            ? "Left whole, so there is no compound plural placement to read; the word pluralizes as itself."
            : "Compound status is unresolved, so plural placement is left open with it.",
      };
  const stressPair = compoundStressPair(seed.word);
  const stress: CompoundStressReading = seed.stressPattern
    ? {
        pattern: seed.stressPattern,
        basis: seed.basis,
        note:
          seed.stressPattern === "fore"
            ? "Recorded fore-stress: the modifier carries the stress, as compounds usually do against their phrase lookalikes."
            : seed.stressPattern === "final"
              ? "Recorded final stress, phrase-like for this unit."
              : "Recorded variable stress; both placements are heard.",
      }
    : stressPair && stressPair.compound === stressPair.phrase
      ? {
          pattern: "variable",
          basis: "authored-table",
          note: stressPair.note,
        }
      : stressPair &&
          (seed.status === "compound" || seed.status === "candidate")
        ? {
            pattern: "fore",
            basis: "authored-table",
            note: stressPair.note,
          }
      : {
          pattern: "unresolved",
          basis: "unresolved",
          note:
            "Stress is not read off spelling; no table or caller " +
            "entry records it for this unit, so it stays unresolved.",
        };
  return {
    word: seed.word,
    status: seed.status,
    form: seed.form,
    basis: seed.basis,
    parts,
    partTexts,
    label: partTexts.length >= 2 ? partTexts.join(" + ") : seed.word,
    key: partTexts.length >= 2 ? compoundKey(partTexts) : "",
    relation: seed.relation,
    pattern: seed.pattern,
    transparency: seed.transparency,
    head,
    headIndex: seed.coHead ? null : seed.headIndex,
    headPosition: headPositionOf(
      seed.relation, seed.headIndex, seed.coHead, partTexts.length,
    ),
    modifiers: seed.relation === "unresolved" ||
        seed.relation === "not-applicable"
      ? []
      : modifiers,
    firstPart: partTexts[0] ?? null,
    finalPart: partTexts[partTexts.length - 1] ?? null,
    partCount: partTexts.length,
    letterCount,
    meanPartLength:
      partTexts.length === 0 ? null : letterCount / partTexts.length,
    ...(seed.linkingElement
      ? { linkingElement: seed.linkingElement }
      : {}),
    plural,
    stress,
    alternatives: seed.alternatives ?? [],
    confidence: seed.confidence,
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

function rebuildsWord(
  word: string,
  parts: readonly string[],
): boolean {
  return (
    parts.join("") === word ||
    parts.join("-") === word ||
    parts.join(" ") === word
  );
}

/**
 * Read one unit as a compound: its form, parts, headedness,
 * pattern, transparency, plural placement, and recorded
 * stress. Caller lexicon wins; then the authored table; then
 * the lookalike guard; then a visible hyphen join; then an
 * attested split of a solid word as a candidate. An open
 * phrase nothing lists, and a solid word nothing splits,
 * stay unresolved rather than claimed.
 */
export function analyzeCompound(
  input: string,
  options: CompoundOptions = {},
): CompoundReading {
  const word = normalizeCompoundTerm(input);
  const known = new Set(cleanWordList(options.knownWords ?? []));
  const lexicon = sanitizeCompoundLexicon(options.lexicon ?? []);
  const caller = lexicon.find((entry) => entry.word === word);
  const notes: string[] = [];
  const ambiguities: string[] = [];

  if (!word) {
    return buildReading({
      word: "", status: "unresolved", form: "unresolved",
      basis: "unresolved", partTexts: [], relation: "unresolved",
      pattern: "unresolved", transparency: "unresolved",
      headIndex: null, coHead: false, confidence: "low",
      confidenceScore: 0, known,
      notes: ["Nothing to analyze."],
    });
  }

  // 1. The writer's own tagging wins word for word.
  if (caller) {
    const form = caller.form ?? formOfSpelling(word);
    const relation: CompoundRelation =
      caller.relation ??
      (caller.headIndex === null
        ? "exocentric"
        : caller.headIndex !== undefined
          ? "endocentric"
          : "unresolved");
    const headIndex =
      caller.headIndex !== undefined
        ? caller.headIndex
        : relation === "copulative"
          ? null
          : relation === "endocentric"
            ? caller.parts.length - 1
            : null;
    if (!rebuildsWord(word, caller.parts)) {
      ambiguities.push(
        `The caller's parts (${caller.parts.join(" + ")}) do not ` +
          `rebuild the spelling "${word}"; the tagging is kept as ` +
          `filed, since a coined respelling is the writer's to make.`,
      );
    }
    notes.push(
      "Caller lexicon reading: the writer's tagging of their own " +
        "vocabulary wins over tables and splits.",
    );
    return buildReading({
      word, status: "compound", form, basis: "caller",
      partTexts: [...caller.parts], relation,
      pattern: caller.pattern ?? "unresolved",
      transparency: caller.transparency ?? "unresolved",
      headIndex, coHead: relation === "copulative",
      confidence: "high", confidenceScore: 1, known,
      ...(caller.plural ? { listedPlural: caller.plural } : {}),
      ...(caller.stress ? { stressPattern: caller.stress } : {}),
      ...(caller.gloss ? { gloss: caller.gloss } : {}),
      ...(caller.note ? { note: caller.note } : {}),
      caller, ambiguities, notes,
    });
  }

  // 2. Authored table.
  const table = COMPOUND_BY_WORD.get(word);
  if (table) {
    const alternatives = splitCompoundCandidates(word, options).filter(
      (split) => split.basis === "attested-split",
    );
    if (alternatives.length > 0) {
      ambiguities.push(
        `Attested halves also split this as ` +
          `${alternatives.map((s) => s.label).join("; ")}; the ` +
          `listed reading stands, and the alternative is shown ` +
          `rather than hidden.`,
      );
    }
    return buildReading({
      word, status: "compound", form: table.form,
      basis: "authored-table", partTexts: [...table.parts],
      relation: table.relation, pattern: table.pattern,
      transparency: table.transparency, headIndex: table.headIndex,
      coHead: table.coHead,
      confidence: table.confidence >= 0.9
        ? "high"
        : table.confidence >= 0.75
          ? "medium"
          : "low",
      confidenceScore: table.confidence, known,
      ...(table.uniquePartIndex !== undefined
        ? { uniquePartIndex: table.uniquePartIndex }
        : {}),
      ...(table.linkingElement
        ? { linkingElement: table.linkingElement }
        : {}),
      ...(table.plural ? { listedPlural: table.plural } : {}),
      ...(table.stress ? { stressPattern: table.stress } : {}),
      note: table.note, tableEntry: table, alternatives,
      ambiguities, notes,
    });
  }

  // 3. Lookalike guard: apparent parts, left whole.
  const lookalike = LOOKALIKE_BY_WORD.get(word);
  if (lookalike) {
    notes.push(lookalike.note);
    notes.push(
      "Left whole as a lookalike; a caller lexicon entry can " +
        "override this for a coined or house reading.",
    );
    return buildReading({
      word, status: "not-compound", form: "not-compound",
      basis: "lookalike-table", partTexts: [word],
      relation: "not-applicable", pattern: "not-applicable",
      transparency: "not-applicable", headIndex: null, coHead: false,
      confidence: lookalike.confidence >= 0.9 ? "high" : "medium",
      confidenceScore: lookalike.confidence, known,
      note: lookalike.note, lookalike, ambiguities, notes,
    });
  }

  const visible = visibleCompoundParts(word);
  const hasHyphen = word.includes("-");
  const hasSpace = word.includes(" ");

  // 4. A hyphen shows the join. Relation, pattern, and
  // transparency stay unresolved unless the shape is a
  // particle-final compound, where the pattern at least is
  // visible in the parts themselves.
  if (hasHyphen && visible.length >= 2) {
    const particleFinal =
      PARTICLES.has(visible[visible.length - 1]) && visible.length === 2;
    notes.push(
      "The hyphen shows the join, so the parts are read as " +
        "written; headedness, transparency, and stress are not " +
        "read off spelling and stay unresolved without a table " +
        "or caller entry.",
    );
    if (hasSpace) {
      notes.push(
        "Mixed form: a hyphen and a space in one unit. Where " +
          "the compound ends and the phrase begins is the " +
          "caller's call; the parts are shown as typed.",
      );
    }
    return buildReading({
      word, status: "compound",
      form: hasSpace ? "mixed" : "hyphenated",
      basis: "visible-join", partTexts: visible,
      relation: "unresolved",
      pattern: particleFinal ? "verb-particle" : "unresolved",
      transparency: "unresolved", headIndex: null, coHead: false,
      confidence: "medium", confidenceScore: 0.7, known,
      ambiguities, notes,
    });
  }

  // 5. An open phrase nothing lists is an ordinary phrase
  // until a table or the caller says otherwise.
  if (hasSpace && visible.length >= 2) {
    notes.push(
      "An open two-word unit is an ordinary phrase until a " +
        "table or the caller lexicon lists it as a compound " +
        "(ice cream is listed; cold cream as typed is not " +
        "claimed). The words are shown; the compound question " +
        "is left unresolved.",
    );
    return buildReading({
      word, status: "unresolved", form: "open",
      basis: "unresolved", partTexts: visible,
      relation: "unresolved", pattern: "unresolved",
      transparency: "unresolved", headIndex: null, coHead: false,
      confidence: "low", confidenceScore: 0.3, known,
      ambiguities, notes,
    });
  }

  // 6. Solid word: attested split as candidate, else unresolved.
  if (/^[a-z]+$/.test(word)) {
    const splits = splitCompoundCandidates(word, options).filter(
      (split) => split.basis === "attested-split",
    );
    if (splits.length > 0) {
      const [first, ...rest] = splits;
      if (rest.length > 0) {
        ambiguities.push(
          `More than one attested split: ` +
            `${splits.map((s) => s.label).join("; ")}. The first ` +
            `is shown as the candidate and the rest as ` +
            `alternatives; spelling does not choose between them.`,
        );
      }
      notes.push(
        "Candidate split: both halves stand alone in the " +
          "caller's list. Attested halves can still be " +
          "coincidence, so headedness, pattern, and " +
          "transparency stay unresolved and the status stays " +
          "candidate until a table or the caller confirms it.",
      );
      return buildReading({
        word, status: "candidate", form: "solid",
        basis: "attested-split", partTexts: [...first.parts],
        relation: "unresolved", pattern: "unresolved",
        transparency: "unresolved", headIndex: null, coHead: false,
        confidence: "medium",
        confidenceScore: rest.length > 0 ? 0.5 : 0.65, known,
        alternatives: rest, ambiguities, notes,
      });
    }
    notes.push(
      "No table entry, caller tagging, or attested split " +
        "settles this solid word as a compound, so it is left " +
        "unresolved rather than carved up from spelling. " +
        "Absence from the tables is not proof it is not one.",
    );
    return buildReading({
      word, status: "unresolved", form: "unresolved",
      basis: "unresolved", partTexts: [word],
      relation: "unresolved", pattern: "unresolved",
      transparency: "unresolved", headIndex: null, coHead: false,
      confidence: "low", confidenceScore: 0.2, known,
      ambiguities, notes,
    });
  }

  notes.push(
    "Only plain letter words, hyphenated units, and open " +
      "phrases are read here; this unit is left unresolved.",
  );
  return buildReading({
    word, status: "unresolved", form: "unresolved",
    basis: "unresolved", partTexts: visible.length ? visible : [word],
    relation: "unresolved", pattern: "unresolved",
    transparency: "unresolved", headIndex: null, coHead: false,
    confidence: "low", confidenceScore: 0.2, known,
    ambiguities, notes,
  });
}

/** The head a compound files under, or null when none is claimed. */
export function compoundHeadOf(
  word: string,
  options: CompoundOptions = {},
): string | null {
  return analyzeCompound(word, options).head;
}

/** One descriptive sentence about a unit's compound reading. */
export function describeCompoundReading(
  reading: CompoundReading,
): string {
  if (!reading.word) return "Nothing to describe.";
  if (reading.status === "not-compound") {
    return (
      `"${reading.word}" is left whole: its apparent parts ` +
      `(${reading.lookalike?.apparentParts.join(" + ") ?? "—"}) are ` +
      `a spelling accident, not a living compound. ` +
      `A present-day reading, not an etymology or a correctness judgment.`
    );
  }
  if (reading.status === "unresolved") {
    return (
      `"${reading.word}" is unresolved as a compound from what ` +
      `was supplied: no table entry, caller tagging, visible ` +
      `join, or attested split settles it, and spelling alone ` +
      `is not carved up.`
    );
  }
  const headText =
    reading.headPosition === "both"
      ? "both parts hold at once (copulative)"
      : reading.head
        ? `head "${reading.head}" (${reading.headPosition})`
        : reading.relation === "exocentric"
          ? "head outside the compound (exocentric)"
          : "headedness unresolved";
  const pluralText = reading.plural.form
    ? ` Plural: ${reading.plural.form} (${reading.plural.placement}).`
    : "";
  const candidateText =
    reading.status === "candidate"
      ? " A candidate split, not a finding: attested halves can be coincidence."
      : "";
  return (
    `"${reading.word}" reads as ${reading.label} — ${reading.form}, ` +
    `${reading.relation}, ${reading.pattern}, ` +
    `${reading.transparency} as a composition, ${headText}.` +
    `${pluralText}${candidateText} ` +
    `A present-day spelling reading, not an etymology or a correctness judgment.`
  );
}

// ---------------------------------------------------------------------------
// Coinage: joining parts the writer supplies
// ---------------------------------------------------------------------------

export interface CompoundCoinage {
  parts: string[];
  /** "book + keeper", for display. */
  label: string;
  solid: string;
  hyphenated: string;
  open: string;
  /** The spelling in the form the caller chose (default solid). */
  chosen: string;
  form: Exclude<CompoundForm, "not-compound" | "unresolved" | "mixed">;
  /**
   * Seam observations: doubled letters, vowel meetings, a
   * particle at the edge. Descriptive only — bookkeeper
   * keeps its double k, and no seam note is a correction.
   */
  seamNotes: string[];
  /** True when a table or lookalike list already claims a spelling. */
  collisions: string[];
  notes: string[];
}

export interface BuildCompoundOptions {
  form?: CompoundCoinage["form"];
  knownWords?: readonly string[];
}

/** Render parts in one orthographic form. */
export function renderCompound(
  parts: readonly string[],
  form: CompoundCoinage["form"],
): string {
  const cleaned = parts.map(cleanPart).filter(Boolean);
  return joinParts(cleaned, form);
}

/**
 * Join parts the writer chose into the solid, hyphenated,
 * and open spellings, with seam notes and collisions
 * against the authored tables. This builds spellings; it
 * does not judge the coinage, assign it a headedness, or
 * suggest parts. Relation and pattern of a coinage are the
 * writer's intent, recorded through the caller lexicon.
 */
export function buildCompound(
  rawParts: readonly string[],
  options: BuildCompoundOptions = {},
): CompoundCoinage {
  const parts = rawParts.map(cleanPart).filter(Boolean).slice(0, 6);
  const form = options.form ?? "solid";
  const solid = joinParts(parts, "solid");
  const hyphenated = joinParts(parts, "hyphenated");
  const open = joinParts(parts, "open");
  const seamNotes: string[] = [];
  for (let i = 0; i + 1 < parts.length; i += 1) {
    const left = parts[i];
    const right = parts[i + 1];
    const seam = `${left}|${right}`;
    if (left.slice(-1) === right[0]) {
      seamNotes.push(
        `Doubled "${right[0]}" at the ${seam} seam in the solid ` +
          `spelling; established compounds keep such doubles ` +
          `(bookkeeper), and the hyphenated form shows the join.`,
      );
    }
    if (/[aeiou]$/.test(left) && /^[aeiou]/.test(right)) {
      seamNotes.push(
        `Vowel meets vowel at the ${seam} seam; solid spelling ` +
          `may read as one syllable where two are meant, which ` +
          `the hyphenated form separates.`,
      );
    }
    if (left.endsWith("e") && /^[aeiou]/.test(right)) {
      seamNotes.push(
        `Silent-e part before a vowel at the ${seam} seam; ` +
          `compounds usually keep the e (notebook keeps its ` +
          `parts whole), unlike suffix seams that drop it.`,
      );
    }
    if (PARTICLES.has(right) && i + 1 === parts.length - 1) {
      seamNotes.push(
        `Particle "${right}" at the edge: the verb-particle ` +
          `frame (follow-up, breakdown), plural on the edge if ` +
          `the coinage is a noun.`,
      );
    }
    if (left.length === 1 || right.length === 1) {
      seamNotes.push(
        `One-letter part at the ${seam} seam; hyphenation ` +
          `keeps it visible (x-ray), solid spelling can bury it.`,
      );
    }
  }
  const collisions: string[] = [];
  for (const spelling of [solid, hyphenated, open]) {
    const table = COMPOUND_BY_WORD.get(spelling);
    if (table) {
      collisions.push(
        `"${spelling}" is already a listed compound ` +
          `(${table.parts.join(" + ")}): ${table.note}`,
      );
    }
    const lookalike = LOOKALIKE_BY_WORD.get(spelling);
    if (lookalike) {
      collisions.push(
        `"${spelling}" is a listed lookalike left whole in ` +
          `ordinary use (${lookalike.apparentParts.join(" + ")} ` +
          `is a spelling accident); a coinage here would fight ` +
          `the established word.`,
      );
    }
  }
  const known = new Set(cleanWordList(options.knownWords ?? []));
  const unattested = parts.filter((part) => !known.has(part));
  const notes: string[] = [
    "Spellings only: headedness, pattern, and transparency " +
      "of a coinage are the writer's intent. Tag it in the " +
      "caller lexicon and later readings will carry the tagging.",
    "Solid, hyphenated, and open are spelling stages, not " +
      "ranks; established compounds move between them over " +
      "time and house style.",
  ];
  if (parts.length < 2) {
    notes.push(
      "Fewer than two usable parts were supplied, so there " +
        "is no join to build; the spellings echo the single part.",
    );
  }
  if (known.size > 0 && unattested.length > 0) {
    notes.push(
      `Parts not attested in the caller's list: ` +
        `${unattested.join(", ")}. That may be the point of the ` +
        `coinage — a bound or unique part asks more of the reader.`,
    );
  }
  return {
    parts,
    label: parts.join(" + "),
    solid,
    hyphenated,
    open,
    chosen: form === "solid" ? solid : form === "open" ? open : hyphenated,
    form,
    seamNotes,
    collisions,
    notes,
  };
}

// ---------------------------------------------------------------------------
// Grouping a word list by compound family
// ---------------------------------------------------------------------------

export type CompoundGroupBy = "head" | "first-part" | "final-part" | "key";

export interface CompoundGroupMember {
  word: string;
  label: string;
  status: CompoundStatus;
  form: CompoundForm;
  relation: CompoundRelation;
  pattern: CompoundPattern;
  confidence: CompoundConfidence;
}

export interface CompoundGroup {
  /** The shared head, first part, final part, or compound key. */
  groupKey: string;
  by: CompoundGroupBy;
  members: CompoundGroupMember[];
  size: number;
  /** Distinct other parts across the family, alphabetical. */
  partnerParts: string[];
  summary: string;
}

export interface CompoundGrouping {
  groups: CompoundGroup[];
  /** Units with no family mate in the list, alphabetical. */
  singletons: string[];
  /** Units left whole or unresolved, alphabetical. */
  ungrouped: string[];
  totalWords: number;
  uniqueGroups: number;
}

export interface GroupCompoundsOptions extends CompoundOptions {
  by?: CompoundGroupBy;
  /** Minimum family size to report (default 2). */
  minFamilySize?: number;
  /** Report one-member families too (default false). */
  includeSingletons?: boolean;
}

function groupKeyOf(
  reading: CompoundReading,
  by: CompoundGroupBy,
): string | null {
  if (reading.status !== "compound" && reading.status !== "candidate") {
    return null;
  }
  if (by === "head") return reading.head;
  if (by === "first-part") return reading.firstPart;
  if (by === "final-part") return reading.finalPart;
  return reading.key || null;
}

/**
 * Group a caller word list into compound families: by head
 * (blackbird / bluebird under bird), by first part
 * (bookshelf / bookstore under book), by final part, or by
 * whole compound key (hotdog / hot dog together). The list
 * itself attests parts standing alone, merged with caller
 * knownWords, so a book in the list makes bookshelf a
 * candidate even without a table entry. Lookalikes and
 * unresolved units are reported ungrouped, never forced
 * into a family.
 */
export function groupCompounds(
  words: readonly string[],
  options: GroupCompoundsOptions = {},
): CompoundGrouping {
  const cleaned = [
    ...new Set(words.map(normalizeCompoundTerm).filter(Boolean)),
  ];
  const by = options.by ?? "head";
  const readingOptions: CompoundOptions = {
    ...options,
    knownWords: [
      ...cleaned.flatMap((word) => visibleCompoundParts(word)),
      ...(options.knownWords ?? []),
    ],
  };
  const byKey = new Map<string, CompoundReading[]>();
  const ungrouped: string[] = [];
  for (const word of cleaned) {
    const reading = analyzeCompound(word, readingOptions);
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
  const groups: CompoundGroup[] = [];
  const singletons: string[] = [];
  for (const [key, readings] of byKey) {
    const members: CompoundGroupMember[] = readings
      .map((r) => ({
        word: r.word, label: r.label, status: r.status, form: r.form,
        relation: r.relation, pattern: r.pattern,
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
    const partners = new Set<string>();
    for (const reading of readings) {
      for (const part of reading.partTexts) {
        if (part !== key) partners.add(part);
      }
    }
    groups.push({
      groupKey: key,
      by,
      members,
      size: members.length,
      partnerParts: [...partners].sort(),
      summary:
        `${members.length} compound${members.length === 1 ? "" : "s"} ` +
        `share the ${by} "${key}"` +
        `${partners.size ? ` with partner parts ${[...partners].sort().join(", ")}` : ""}.`,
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

export interface CompoundMate {
  word: string;
  label: string;
  /** Which part is shared with the query compound. */
  shared: "head" | "first-part" | "final-part" | "key";
  sharedPart: string;
  status: CompoundStatus;
  relation: CompoundRelation;
  pattern: CompoundPattern;
}

/**
 * Compounds in the caller's list that share the query's
 * head, first part, final part, or whole key, query
 * excluded. The list attests parts as in grouping.
 */
export function findCompoundMates(
  word: string,
  words: readonly string[],
  options: CompoundOptions = {},
): CompoundMate[] {
  const cleaned = [
    ...new Set(words.map(normalizeCompoundTerm).filter(Boolean)),
  ];
  const readingOptions: CompoundOptions = {
    ...options,
    knownWords: [
      ...cleaned.flatMap((entry) => visibleCompoundParts(entry)),
      ...(options.knownWords ?? []),
    ],
  };
  const query = analyzeCompound(word, readingOptions);
  if (query.status !== "compound" && query.status !== "candidate") {
    return [];
  }
  const mates: CompoundMate[] = [];
  for (const candidate of cleaned) {
    if (candidate === query.word) continue;
    const reading = analyzeCompound(candidate, readingOptions);
    if (reading.status !== "compound" && reading.status !== "candidate") {
      continue;
    }
    let shared: CompoundMate["shared"] | null = null;
    let sharedPart = "";
    if (query.key && reading.key === query.key) {
      shared = "key";
      sharedPart = query.key;
    } else if (query.head && reading.head === query.head) {
      shared = "head";
      sharedPart = query.head;
    } else if (
      query.firstPart && reading.firstPart === query.firstPart
    ) {
      shared = "first-part";
      sharedPart = query.firstPart;
    } else if (
      query.finalPart && reading.finalPart === query.finalPart
    ) {
      shared = "final-part";
      sharedPart = query.finalPart;
    }
    if (!shared) continue;
    mates.push({
      word: reading.word, label: reading.label, shared, sharedPart,
      status: reading.status, relation: reading.relation,
      pattern: reading.pattern,
    });
  }
  return mates
    .sort((a, b) => a.word.localeCompare(b.word))
    .slice(0, clampLimit(options.limit, 100));
}

// ---------------------------------------------------------------------------
// Comparing two compounds
// ---------------------------------------------------------------------------

export interface CompoundComparison {
  a: CompoundReading;
  b: CompoundReading;
  /** True when both file under the same parts (hotdog / hot dog). */
  sameCompound: boolean;
  sameHead: boolean | null;
  sameFirstPart: boolean | null;
  sameForm: boolean;
  sameRelation: boolean | null;
  summary: string;
}

/**
 * Compare two units at the compound level: same compound in
 * another spelling, shared head or first part, form and
 * relation match. Null where a reading does not claim the
 * field, so unresolved is never reported as difference.
 */
export function compareCompounds(
  aInput: string,
  bInput: string,
  options: CompoundOptions = {},
): CompoundComparison {
  const a = analyzeCompound(aInput, options);
  const b = analyzeCompound(bInput, options);
  const sameCompound = Boolean(a.key && a.key === b.key);
  const sameHead =
    a.head && b.head ? a.head === b.head : null;
  const sameFirstPart =
    a.firstPart && b.firstPart &&
      (a.status === "compound" || a.status === "candidate") &&
      (b.status === "compound" || b.status === "candidate")
      ? a.firstPart === b.firstPart
      : null;
  const sameRelation =
    a.relation !== "unresolved" && a.relation !== "not-applicable" &&
      b.relation !== "unresolved" && b.relation !== "not-applicable"
      ? a.relation === b.relation
      : null;
  const summary = sameCompound
    ? `"${a.word}" and "${b.word}" are the same compound ` +
      `(${a.label}) in ${a.form === b.form ? "the same" : "different"} ` +
      `spelling${a.form === b.form ? "" : ` (${a.form} against ${b.form})`}; ` +
      `form is a spelling stage, not a different word.`
    : sameHead
      ? `"${a.word}" (${a.label}) and "${b.word}" (${b.label}) ` +
        `share the head "${a.head}"; their modifiers do the ` +
        `distinguishing work.`
      : sameFirstPart
        ? `"${a.word}" (${a.label}) and "${b.word}" (${b.label}) ` +
          `share the first part "${a.firstPart}"; the family ` +
          `resemblance is in the modifier.`
        : `"${a.word}" (${a.label}) and "${b.word}" (${b.label}) ` +
          `share no claimed head or first part in this reading.`;
  return {
    a, b, sameCompound, sameHead, sameFirstPart,
    sameForm: a.form === b.form, sameRelation, summary,
  };
}

// ---------------------------------------------------------------------------
// Passage profile: compound texture and family echo
// ---------------------------------------------------------------------------

/** Below this many words a profile is labelled a small sample. */
export const DEFAULT_COMPOUND_SMALL_SAMPLE_WORDS = 50;
/** Default evidence cap; counts always cover the whole text. */
export const DEFAULT_COMPOUND_MAX_EVIDENCE = 200;
/** Default word cap for one analysis; truncation is reported. */
export const DEFAULT_COMPOUND_MAX_WORDS = 60000;
/** Default family-echo window, in units. */
export const DEFAULT_COMPOUND_ECHO_WINDOW = 12;

export interface CompoundToken {
  text: string;
  normalized: string;
  start: number;
  end: number;
  lineIndex: number;
}

/**
 * Word tokens with offsets. Hyphenated units stay whole
 * (well-known is one token), possessives stay attached
 * (writer's), and open compounds are merged later, at
 * profile time, from the table and caller lexicon.
 */
export function tokenizeCompoundText(text: string): CompoundToken[] {
  const tokens: CompoundToken[] = [];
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

export interface CompoundProfileOptions extends CompoundOptions {
  /** Evidence list cap (max 1000). Default 200; counts never capped. */
  maxEvidence?: number;
  /** Word cap for one analysis. Default 60000. */
  maxWords?: number;
  smallSampleWords?: number;
  /**
   * Family-echo window in units: a compound echoes when an
   * earlier compound within this many units shared its head
   * or its first part. Default 12.
   */
  echoWindow?: number;
}

export interface CompoundCount {
  value: string;
  count: number;
  per100Units: number | null;
  /** Share of all units, 0..1. */
  share: number | null;
}

export interface TopCompoundPart {
  part: string;
  count: number;
  per100Units: number | null;
  share: number | null;
  /** Distinct compounds seen with this part, alphabetical. */
  compounds: string[];
}

export interface CompoundEchoExample {
  /** The shared head or first part. */
  sharedPart: string;
  shared: "head" | "first-part";
  earlierForm: string;
  echoForm: string;
  /** Unit distance between the two occurrences. */
  distance: number;
  start: number;
  end: number;
  lineIndex: number;
}

export interface CompoundEvidence {
  word: string;
  text: string;
  start: number;
  end: number;
  lineIndex: number;
  label: string;
  status: CompoundStatus;
  form: CompoundForm;
  relation: CompoundRelation;
  pattern: CompoundPattern;
  transparency: CompoundTransparency;
  head: string | null;
  echo: boolean;
}

export interface CompoundProfile {
  /** Raw word tokens, before open compounds merge. */
  wordCount: number;
  /**
   * Units after merging listed open compounds: an ice cream
   * in the text is two words and one unit. Shares by status,
   * form, relation, and pattern are over units.
   */
  unitCount: number;
  uniqueWords: number;
  uniqueCompounds: number;
  sampleStatus: "empty" | "small-sample" | "sample";
  truncatedByWordCap: boolean;
  compoundCount: number;
  candidateCount: number;
  notCompoundCount: number;
  unresolvedCount: number;
  /** Compound units per unit. */
  compoundShare: number | null;
  candidateShare: number | null;
  /** Raw tokens covered by compound or candidate units. */
  coveredTokenCount: number;
  coveredTokenShare: number | null;
  openCompoundCount: number;
  hyphenatedCompoundCount: number;
  solidCompoundCount: number;
  exocentricCount: number;
  copulativeCount: number;
  opaqueCompoundCount: number;
  /** Compounds occurring exactly once in the passage. */
  hapaxCompoundCount: number;
  byStatus: CompoundCount[];
  byForm: CompoundCount[];
  byRelation: CompoundCount[];
  byPattern: CompoundCount[];
  byTransparency: CompoundCount[];
  topHeads: TopCompoundPart[];
  topFirstParts: TopCompoundPart[];
  topFinalParts: TopCompoundPart[];
  /** Most frequent head; null on a tie or none. */
  mostFrequentHead: string | null;
  meanPartCount: number | null;
  maxPartCount: number;
  meanCompoundLetters: number | null;
  echoWindow: number;
  /** Compounds echoing a head or first part seen in the window. */
  echoCount: number;
  echoShare: number | null;
  /** Exact compound repeats within the window. */
  repetitionCount: number;
  echoExamples: CompoundEchoExample[];
  evidence: CompoundEvidence[];
  evidenceTruncated: boolean;
  summary: string[];
  caveats: string[];
}

function countsFrom(
  tally: Map<string, number>,
  unitCount: number,
): CompoundCount[] {
  return [...tally.entries()]
    .map(([value, count]) => ({
      value,
      count,
      per100Units:
        unitCount === 0 ? null : Math.round((count / unitCount) * 1000) / 10,
      share: unitCount === 0 ? null : count / unitCount,
    }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

interface ProfileUnit {
  /** Normalized unit text ("ice cream", "well-known"). */
  word: string;
  text: string;
  start: number;
  end: number;
  lineIndex: number;
  tokenCount: number;
}

function profileUnits(
  tokens: readonly CompoundToken[],
  lexicon: readonly CompoundLexiconEntry[],
): ProfileUnit[] {
  // Open and mixed units a table or the caller lists, keyed
  // by their normalized spelling; longest match wins.
  const openUnits = new Map<string, number>();
  for (const entry of COMPOUND_EXAMPLES) {
    if (entry.form === "open" || entry.form === "mixed") {
      openUnits.set(entry.word, entry.word.split(" ").length);
    }
  }
  for (const entry of lexicon) {
    if (entry.word.includes(" ")) {
      openUnits.set(entry.word, entry.word.split(" ").length);
    }
  }
  const maxSpan = Math.max(2, ...openUnits.values());
  const bare = (token: CompoundToken): string =>
    token.normalized.replace(/'s$/, "");
  const units: ProfileUnit[] = [];
  let i = 0;
  while (i < tokens.length) {
    let matched = 0;
    for (
      let span = Math.min(maxSpan, tokens.length - i);
      span >= 2;
      span -= 1
    ) {
      const candidate = tokens
        .slice(i, i + span)
        .map(bare)
        .join(" ");
      if (openUnits.has(candidate)) {
        matched = span;
        break;
      }
    }
    if (matched >= 2) {
      const slice = tokens.slice(i, i + matched);
      units.push({
        word: slice.map(bare).join(" "),
        text: slice.map((token) => token.text).join(" "),
        start: slice[0].start,
        end: slice[slice.length - 1].end,
        lineIndex: slice[0].lineIndex,
        tokenCount: matched,
      });
      i += matched;
    } else {
      const token = tokens[i];
      units.push({
        word: bare(token),
        text: token.text,
        start: token.start,
        end: token.end,
        lineIndex: token.lineIndex,
        tokenCount: 1,
      });
      i += 1;
    }
  }
  return units;
}

/**
 * Profile a passage's compound texture: how many units read
 * as compounds, in which forms and relations, which heads
 * and first parts recur, and where a compound family echoes
 * nearby (bookshelf after bookstore, bluebird after
 * blackbird). Counted signals with evidence spans; no
 * verdict, no replacements. Listed open compounds merge
 * into one unit; the passage's own vocabulary attests
 * candidate splits, merged with caller knownWords.
 */
export function analyzeCompoundProfile(
  text: string,
  options: CompoundProfileOptions = {},
): CompoundProfile {
  const maxWords =
    options.maxWords !== undefined && Number.isFinite(options.maxWords)
      ? Math.max(0, Math.floor(options.maxWords))
      : DEFAULT_COMPOUND_MAX_WORDS;
  const allTokens = tokenizeCompoundText(text);
  const truncatedByWordCap = allTokens.length > maxWords;
  const tokens = truncatedByWordCap
    ? allTokens.slice(0, maxWords)
    : allTokens;
  const wordCount = tokens.length;
  const echoWindow =
    options.echoWindow !== undefined && Number.isFinite(options.echoWindow)
      ? Math.max(0, Math.floor(options.echoWindow))
      : DEFAULT_COMPOUND_ECHO_WINDOW;
  const lexicon = sanitizeCompoundLexicon(options.lexicon ?? []);
  const units = profileUnits(tokens, lexicon);
  const unitCount = units.length;
  const vocabulary = cleanWordList([
    ...tokens.flatMap((token) =>
      visibleCompoundParts(token.normalized.replace(/'s$/, "")),
    ),
    ...(options.knownWords ?? []),
  ]);
  const readingOptions: CompoundOptions = {
    ...options,
    knownWords: vocabulary,
    lexicon,
  };
  const cache = new Map<string, CompoundReading>();
  const readingFor = (word: string): CompoundReading => {
    const cached = cache.get(word);
    if (cached) return cached;
    const reading = analyzeCompound(word, readingOptions);
    cache.set(word, reading);
    return reading;
  };

  const byStatus = new Map<string, number>();
  const byForm = new Map<string, number>();
  const byRelation = new Map<string, number>();
  const byPattern = new Map<string, number>();
  const byTransparency = new Map<string, number>();
  const bump = (map: Map<string, number>, key: string) =>
    map.set(key, (map.get(key) ?? 0) + 1);
  const partTally = () =>
    new Map<string, { count: number; compounds: Set<string> }>();
  const headTally = partTally();
  const firstTally = partTally();
  const finalTally = partTally();
  const bumpPart = (
    tally: Map<string, { count: number; compounds: Set<string> }>,
    part: string | null,
    compound: string,
  ) => {
    if (!part) return;
    const entry = tally.get(part) ?? { count: 0, compounds: new Set() };
    entry.count += 1;
    entry.compounds.add(compound);
    tally.set(part, entry);
  };
  const compoundTally = new Map<string, number>();

  let compoundCount = 0;
  let candidateCount = 0;
  let notCompoundCount = 0;
  let unresolvedCount = 0;
  let coveredTokens = 0;
  let openCompounds = 0;
  let hyphenatedCompounds = 0;
  let solidCompounds = 0;
  let exocentric = 0;
  let copulative = 0;
  let opaqueCompounds = 0;
  let partCountSum = 0;
  let partCountUnits = 0;
  let maxPartCount = 0;
  let letterSum = 0;
  let echoCount = 0;
  let repetitionCount = 0;
  const echoExamples: CompoundEchoExample[] = [];
  const maxEvidence = clampLimit(
    options.maxEvidence, DEFAULT_COMPOUND_MAX_EVIDENCE,
  );
  const evidence: CompoundEvidence[] = [];
  let evidenceTotal = 0;
  const lastHead = new Map<string, { index: number; form: string }>();
  const lastFirst = new Map<string, { index: number; form: string }>();
  const lastCompound = new Map<string, number>();

  units.forEach((unit, index) => {
    const reading = readingFor(unit.word);
    bump(byStatus, reading.status);
    bump(byForm, reading.form);
    bump(byRelation, reading.relation);
    bump(byPattern, reading.pattern);
    bump(byTransparency, reading.transparency);
    const isCompoundLike =
      reading.status === "compound" || reading.status === "candidate";
    if (reading.status === "compound") compoundCount += 1;
    if (reading.status === "candidate") candidateCount += 1;
    if (reading.status === "not-compound") notCompoundCount += 1;
    if (reading.status === "unresolved") unresolvedCount += 1;
    if (isCompoundLike) {
      coveredTokens += unit.tokenCount;
      compoundTally.set(
        reading.key || reading.word,
        (compoundTally.get(reading.key || reading.word) ?? 0) + 1,
      );
      if (reading.form === "open") openCompounds += 1;
      if (reading.form === "hyphenated" || reading.form === "mixed") {
        hyphenatedCompounds += 1;
      }
      if (reading.form === "solid") solidCompounds += 1;
      if (reading.relation === "exocentric") exocentric += 1;
      if (reading.relation === "copulative") copulative += 1;
      if (reading.transparency === "opaque") opaqueCompounds += 1;
      partCountSum += reading.partCount;
      partCountUnits += 1;
      maxPartCount = Math.max(maxPartCount, reading.partCount);
      letterSum += reading.letterCount;
      bumpPart(headTally, reading.head, reading.word);
      bumpPart(firstTally, reading.firstPart, reading.word);
      bumpPart(finalTally, reading.finalPart, reading.word);
    }

    let echo = false;
    if (isCompoundLike && echoWindow > 0) {
      const previousSame = lastCompound.get(reading.key || reading.word);
      if (
        previousSame !== undefined &&
        index - previousSame <= echoWindow
      ) {
        repetitionCount += 1;
      } else {
        const headHit = reading.head
          ? lastHead.get(reading.head)
          : undefined;
        const firstHit = reading.firstPart
          ? lastFirst.get(reading.firstPart)
          : undefined;
        const hit =
          headHit && index - headHit.index <= echoWindow &&
            headHit.form !== reading.word
            ? { ...headHit, shared: "head" as const, part: reading.head }
            : firstHit && index - firstHit.index <= echoWindow &&
                firstHit.form !== reading.word
              ? {
                  ...firstHit,
                  shared: "first-part" as const,
                  part: reading.firstPart,
                }
              : null;
        if (hit && hit.part) {
          echo = true;
          echoCount += 1;
          if (echoExamples.length < 50) {
            echoExamples.push({
              sharedPart: hit.part,
              shared: hit.shared,
              earlierForm: hit.form,
              echoForm: reading.word,
              distance: index - hit.index,
              start: unit.start,
              end: unit.end,
              lineIndex: unit.lineIndex,
            });
          }
        }
      }
      if (reading.head) {
        lastHead.set(reading.head, { index, form: reading.word });
      }
      if (reading.firstPart) {
        lastFirst.set(reading.firstPart, { index, form: reading.word });
      }
      lastCompound.set(reading.key || reading.word, index);
    }

    if (isCompoundLike || reading.status === "not-compound") {
      evidenceTotal += 1;
      if (evidence.length < maxEvidence) {
        evidence.push({
          word: reading.word,
          text: unit.text,
          start: unit.start,
          end: unit.end,
          lineIndex: unit.lineIndex,
          label: reading.label,
          status: reading.status,
          form: reading.form,
          relation: reading.relation,
          pattern: reading.pattern,
          transparency: reading.transparency,
          head: reading.head,
          echo,
        });
      }
    }
  });

  const topParts = (
    tally: Map<string, { count: number; compounds: Set<string> }>,
  ): TopCompoundPart[] =>
    [...tally.entries()]
      .map(([part, entry]) => ({
        part,
        count: entry.count,
        per100Units:
          unitCount === 0
            ? null
            : Math.round((entry.count / unitCount) * 1000) / 10,
        share: unitCount === 0 ? null : entry.count / unitCount,
        compounds: [...entry.compounds].sort(),
      }))
      .sort((a, b) => b.count - a.count || a.part.localeCompare(b.part))
      .slice(0, clampLimit(options.limit, 25));
  const topHeads = topParts(headTally);
  const mostFrequentHead =
    topHeads.length > 0 &&
    (topHeads.length === 1 || topHeads[0].count > topHeads[1].count)
      ? topHeads[0].part
      : null;
  const uniqueWords = new Set(
    tokens.map((token) => token.normalized.replace(/'s$/, "")),
  ).size;
  const smallSampleWords =
    options.smallSampleWords ?? DEFAULT_COMPOUND_SMALL_SAMPLE_WORDS;
  const sampleStatus: CompoundProfile["sampleStatus"] =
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
      `${wordCount} words read as ${unitCount} units; ` +
        `${compoundCount} compounds and ${candidateCount} candidate ` +
        `splits cover ${coveredTokens} words, ` +
        `${notCompoundCount} listed lookalikes are left whole, and ` +
        `${unresolvedCount} units stay unresolved.`,
    );
    summary.push(
      `Compound forms: ${solidCompounds} solid, ` +
        `${hyphenatedCompounds} hyphenated or mixed, ` +
        `${openCompounds} open; ${exocentric} exocentric and ` +
        `${copulative} copulative among the claimed compounds.`,
    );
    if (mostFrequentHead) {
      const top = topHeads[0];
      summary.push(
        `The most frequent head is "${mostFrequentHead}" ` +
          `(${top.count} compounds: ${top.compounds.join(", ")}).`,
      );
    }
    if (echoCount > 0) {
      summary.push(
        `${echoCount} compounds echo a head or first part seen ` +
          `within ${echoWindow} units in a different compound ` +
          `(family echo texture); ${repetitionCount} repeat the ` +
          `exact compound in that window.`,
      );
    } else {
      summary.push(
        `No compound echoes a head or first part within ` +
          `${echoWindow} units; families return, if at all, in ` +
          `the same compound or further apart.`,
      );
    }
  }

  const caveats: string[] = [
    "Open compounds are recognized only from the authored table or caller lexicon; an unlisted open compound in running text is counted as its separate words, so the open count is a floor, not a census.",
    "Candidate splits are attested halves, not findings: the passage's own vocabulary can attest a coincidental split, and the candidate share bounds what the compound counts can claim.",
    "Family echo is counted texture, not a verdict: a returning head or first part reads as motif in one passage and as monotony in another, and only the writer's intent decides.",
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
  if (candidateCount > 0) {
    caveats.push(
      `${candidateCount} units are candidate splits whose headedness and transparency stay unresolved; they are counted apart from claimed compounds everywhere in this profile.`,
    );
  }

  return {
    wordCount,
    unitCount,
    uniqueWords,
    uniqueCompounds: compoundTally.size,
    sampleStatus,
    truncatedByWordCap,
    compoundCount,
    candidateCount,
    notCompoundCount,
    unresolvedCount,
    compoundShare: unitCount === 0 ? null : compoundCount / unitCount,
    candidateShare: unitCount === 0 ? null : candidateCount / unitCount,
    coveredTokenCount: coveredTokens,
    coveredTokenShare: wordCount === 0 ? null : coveredTokens / wordCount,
    openCompoundCount: openCompounds,
    hyphenatedCompoundCount: hyphenatedCompounds,
    solidCompoundCount: solidCompounds,
    exocentricCount: exocentric,
    copulativeCount: copulative,
    opaqueCompoundCount: opaqueCompounds,
    hapaxCompoundCount: [...compoundTally.values()].filter(
      (count) => count === 1,
    ).length,
    byStatus: countsFrom(byStatus, unitCount),
    byForm: countsFrom(byForm, unitCount),
    byRelation: countsFrom(byRelation, unitCount),
    byPattern: countsFrom(byPattern, unitCount),
    byTransparency: countsFrom(byTransparency, unitCount),
    topHeads,
    topFirstParts: topParts(firstTally),
    topFinalParts: topParts(finalTally),
    mostFrequentHead,
    meanPartCount:
      partCountUnits === 0 ? null : round2(partCountSum / partCountUnits),
    maxPartCount,
    meanCompoundLetters:
      partCountUnits === 0 ? null : round2(letterSum / partCountUnits),
    echoWindow,
    echoCount,
    echoShare: unitCount === 0 ? null : echoCount / unitCount,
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

export interface CompoundProfileDelta {
  value: string;
  aPercent: number;
  bPercent: number;
  /** b minus a, percentage points, one decimal. */
  deltaPoints: number;
}

export interface CompoundProfileComparison {
  statusDeltas: CompoundProfileDelta[];
  formDeltas: CompoundProfileDelta[];
  relationDeltas: CompoundProfileDelta[];
  patternDeltas: CompoundProfileDelta[];
  compoundShareDeltaPoints: number | null;
  candidateShareDeltaPoints: number | null;
  echoShareDeltaPoints: number | null;
  meanPartCountDelta: number | null;
  /** Heads in b's top list and not a's, alphabetical. */
  headsOnlyInB: string[];
  headsOnlyInA: string[];
  summary: string;
}

function deltas(
  a: readonly CompoundCount[],
  b: readonly CompoundCount[],
): CompoundProfileDelta[] {
  const values = new Set([...a.map((c) => c.value), ...b.map((c) => c.value)]);
  const percent = (counts: readonly CompoundCount[], value: string) => {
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
 * Descriptive comparison of two compound profiles (verse
 * against chorus, narrator against character). Deltas are
 * texture differences, never a verdict on either passage.
 */
export function compareCompoundProfiles(
  a: CompoundProfile,
  b: CompoundProfile,
): CompoundProfileComparison {
  const statusDeltas = deltas(a.byStatus, b.byStatus);
  const formDeltas = deltas(a.byForm, b.byForm);
  const relationDeltas = deltas(a.byRelation, b.byRelation);
  const patternDeltas = deltas(a.byPattern, b.byPattern);
  const aHeads = new Set(a.topHeads.map((h) => h.part));
  const bHeads = new Set(b.topHeads.map((h) => h.part));
  const headsOnlyInB = b.topHeads
    .filter((h) => !aHeads.has(h.part))
    .map((h) => h.part)
    .sort();
  const headsOnlyInA = a.topHeads
    .filter((h) => !bHeads.has(h.part))
    .map((h) => h.part)
    .sort();
  const biggest = formDeltas.find((d) => d.deltaPoints !== 0);
  const summary = biggest
    ? `The largest compound-form shift is ${biggest.value} ` +
      `(${biggest.deltaPoints > 0 ? "+" : ""}${biggest.deltaPoints} ` +
      `points of all units). A texture difference, not a verdict ` +
      `on either passage.`
    : "No compound-form shift between the two profiles; their " +
      "compound texture reads the same at this grain.";
  return {
    statusDeltas,
    formDeltas,
    relationDeltas,
    patternDeltas,
    compoundShareDeltaPoints: shareDeltaPoints(
      a.compoundShare, b.compoundShare,
    ),
    candidateShareDeltaPoints: shareDeltaPoints(
      a.candidateShare, b.candidateShare,
    ),
    echoShareDeltaPoints: shareDeltaPoints(a.echoShare, b.echoShare),
    meanPartCountDelta:
      a.meanPartCount === null || b.meanPartCount === null
        ? null
        : round2(b.meanPartCount - a.meanPartCount),
    headsOnlyInB,
    headsOnlyInA,
    summary,
  };
}

/** Compare two passages directly. */
export function compareCompoundTexts(
  a: string,
  b: string,
  options: CompoundProfileOptions = {},
): CompoundProfileComparison {
  return compareCompoundProfiles(
    analyzeCompoundProfile(a, options),
    analyzeCompoundProfile(b, options),
  );
}

export interface CompoundSegmentInput {
  label: string;
  text: string;
}

export interface CompoundSegmentProfile {
  label: string;
  profile: CompoundProfile;
  /** Top heads found in this segment and no other, alphabetical. */
  distinctiveHeads: string[];
}

export interface CompoundSegmentShift {
  fromLabel: string;
  toLabel: string;
  /** Form with the largest share move, or null when flat. */
  biggestFormShift: CompoundProfileDelta | null;
  compoundShareDeltaPoints: number | null;
  echoShareDeltaPoints: number | null;
}

export interface CompoundSegmentsResult {
  segments: CompoundSegmentProfile[];
  /** Heads in at least two segments' top lists, with labels. */
  sharedHeads: { head: string; labels: string[] }[];
  shifts: CompoundSegmentShift[];
  caveats: string[];
}

/** Validate untrusted segment input; caps at 50 segments. */
export function sanitizeCompoundSegments(
  raw: unknown,
): CompoundSegmentInput[] {
  if (!Array.isArray(raw)) return [];
  const segments: CompoundSegmentInput[] = [];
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
 * bridge, scene/letter) and describe how compound texture
 * shifts between neighbours: which heads carry across,
 * which are distinctive, whether density and echo tighten
 * or loosen. Mixing textures across segments is
 * code-switching craft, described rather than faulted.
 */
export function analyzeCompoundSegments(
  rawSegments: readonly CompoundSegmentInput[],
  options: CompoundProfileOptions = {},
): CompoundSegmentsResult {
  const inputs = sanitizeCompoundSegments(rawSegments);
  const profiles = inputs.map((segment) => ({
    label: segment.label,
    profile: analyzeCompoundProfile(segment.text, options),
  }));
  const labelsByHead = new Map<string, string[]>();
  for (const { label, profile } of profiles) {
    for (const top of profile.topHeads) {
      const labels = labelsByHead.get(top.part) ?? [];
      labels.push(label);
      labelsByHead.set(top.part, labels);
    }
  }
  const segments: CompoundSegmentProfile[] = profiles.map(
    ({ label, profile }) => ({
      label,
      profile,
      distinctiveHeads: profile.topHeads
        .filter((top) => (labelsByHead.get(top.part)?.length ?? 0) === 1)
        .map((top) => top.part)
        .sort(),
    }),
  );
  const sharedHeads = [...labelsByHead.entries()]
    .filter(([, labels]) => labels.length >= 2)
    .map(([head, labels]) => ({ head, labels }))
    .sort(
      (a, b) =>
        b.labels.length - a.labels.length || a.head.localeCompare(b.head),
    );
  const shifts: CompoundSegmentShift[] = [];
  for (let i = 1; i < profiles.length; i += 1) {
    const comparison = compareCompoundProfiles(
      profiles[i - 1].profile,
      profiles[i].profile,
    );
    shifts.push({
      fromLabel: profiles[i - 1].label,
      toLabel: profiles[i].label,
      biggestFormShift:
        comparison.formDeltas.find((d) => d.deltaPoints !== 0) ?? null,
      compoundShareDeltaPoints: comparison.compoundShareDeltaPoints,
      echoShareDeltaPoints: comparison.echoShareDeltaPoints,
    });
  }
  return {
    segments,
    sharedHeads,
    shifts,
    caveats: [
      "Segment textures are described side by side; a shift between verse and chorus or narrator and character is code-switching craft, not an inconsistency to fix.",
      "Small segments swing on a few words; shares from short segments are texture hints, not measurements.",
      "Distinctive and shared heads are read from each segment's top-head list, so a head just below the cap in one segment can look distinctive to another.",
    ],
  };
}
