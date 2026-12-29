// VersoPad homophone depth (wave 20, lane 8) — same-sound word
// sets for the Word Lab. Original logic and hand-authored tables;
// no external assets, datasets, or copied dictionary text.
//
// The dictionary's phonetic search (dictionarySearch.ts) answers
// "which words sound like this one?" This module answers the
// writer's next questions: "sound the same where, in whose
// accent, with what spelling and grammar traps, and what breaks
// or sparkles if I swap one for the other?" Sets of same-sound
// spellings (there/their/they're, right/write/rite/wright) carry
// a shared ARPABET pronunciation, a kind — exact (same sound in
// most varieties), dialect-dependent (merged only in some
// accents: cot/caught, pin/pen, merry/marry/Mary), or near
// (close enough to confuse in writing, different in careful
// speech: affect/effect, lose/loose) — and a note on the trap
// the set sets. Every member carries its part of speech (mates
// routinely cross it: their is a determiner, there an adverb,
// they're a contraction), a gloss, an example phrase, a
// commonness reading, and a register. On top of the tables sit
// ranked mates by pun potential or confusion risk, a two-word
// comparison, a swap assessment (what flipping this spelling in
// this sentence does to meaning and grammar), heteronym traps
// (same spelling, different sound: read, lead, wind — the
// homophone's mirror image), annotation of flat candidate lists
// from any dictionary, and a descriptive profile of which sets a
// passage draws on and where two mates meet inside one sentence
// — the raw material of a pun, or of a proofreading catch.
//
// Descriptive, never prescriptive: a swapped homophone is a typo
// in a report and the whole point in a chorus. This module never
// calls a spelling wrong; it reports what each spelling means,
// what grammar it does, and where the sound-match holds. The
// writer judges whether the echo is a joke, a motif, or a slip.
//
// Honesty rules, mirroring synonymDepth.ts / antonymDepth.ts:
// - Homophony is accent-relative. "Exact" means exact in most
//   widely described varieties, not in every mouth: rhotic and
//   non-rhotic speakers, merged and unmerged dialects, split
//   sets differently. Dialect-dependent sets name the merger;
//   a pun that lands in Ohio may be silent in London, and the
//   table says which sets carry that risk instead of hiding it.
// - Pronunciations are one reference accent (General American
//   leaning) in ARPABET, hand-authored guidance. Near sets list
//   the careful-speech sound of the first member and name the
//   difference; their shared spelling trap is the point, not a
//   claim that the sounds are identical.
// - Commonness readings (1–5) and the pun/confusion scores built
//   from them are hand-authored heuristics for ranking mates,
//   not corpus frequencies and not measurements of funniness.
//   A rare mate (wright, mete) can be the best line in the song.
// - A term can sit in several sets (or in or/ore/oar and in the
//   non-rhotic or/awe; caught in cot/caught and caught/court).
//   Text counting cannot tell which sound a passage intended:
//   such hits are flagged ambiguous, attributed to the first
//   listed set for counting, and never silently resolved.
// - Heteronyms (read, lead, tear) are not homophones and are
//   kept in their own trap table: same spelling, two sounds.
//   A member that is also a heteronym (read in read/reed) keeps
//   a caution, because only one of its sounds joins the set.
// - The built-in table is finite. A word's absence means only
//   "not in this table" — never that it has no sound-mate.
//   annotateHomophoneCandidates keeps unknown candidates
//   visible as unknown-sound instead of dropping them.
// - Word forms are not lemmatized. "Writes" does not match
//   "write" unless a form is listed; swap checks flag
//   inflection mismatches as a form question, not an error.
// - The caller's own lexicon (saved sets, a dialect the writer
//   actually speaks, stage names that pun on purpose) wins over
//   the built-in table member for member: the writer's ear for
//   their own accent is the authority here.
//
// Scope: English surface forms. Text in other languages mostly
// reads as unlisted here, which the marked-token share makes
// visible rather than disguising as a finding.
//
// Pure functions only: no storage, no DOM, no clock, no randomness.
// PRIVACY: same limit as codex.ts — callers must not compute or
// store homophone profiles for locked private documents.

import { clampLimit } from "./modes";
import { formatPronunciation, parsePronunciation } from "./phonetics";

// ---------------------------------------------------------------------------
// Vocabulary of the model
// ---------------------------------------------------------------------------

/** Built-in tables are hand-authored guidance; usage moves. */
export const HOMOPHONE_TABLES_VERSION = "homophone-depth-1";
export const HOMOPHONE_TABLES_REVIEW_DUE = "2027-12-29";

export type HomophonePos =
  | "noun"
  | "verb"
  | "adjective"
  | "adverb"
  | "pronoun"
  | "preposition"
  | "determiner"
  | "conjunction"
  | "interjection"
  | "contraction"
  | "phrase";

export const HOMOPHONE_POSES: readonly HomophonePos[] = [
  "noun", "verb", "adjective", "adverb", "pronoun", "preposition",
  "determiner", "conjunction", "interjection", "contraction", "phrase",
];

export type HomophoneRegister =
  | "slang"
  | "informal"
  | "neutral"
  | "formal"
  | "literary"
  | "technical";

export const HOMOPHONE_REGISTERS: readonly HomophoneRegister[] = [
  "slang", "informal", "neutral", "formal", "literary", "technical",
];

/**
 * How the sound-match inside a set holds. The kind decides
 * whether a pun travels, whether a swap is even audible, and
 * how much accent risk a line carries.
 */
export type HomophoneKind = "exact" | "dialect-dependent" | "near";

export interface HomophoneKindInfo {
  kind: HomophoneKind;
  label: string;
  description: string;
  example: string;
  /** Same sound in most widely described varieties. */
  travelsAcrossAccents: boolean;
  /** A swap is inaudible when read aloud in the reference accent. */
  inaudibleSwap: boolean;
}

export const HOMOPHONE_KINDS: readonly HomophoneKindInfo[] = [
  { kind: "exact", label: "Exact homophones", description: "Different spellings, one sound in most widely described varieties of English. The swap is inaudible read aloud, which is why proofreading by ear misses it and why the pun travels.", example: "there / their / they're", travelsAcrossAccents: true, inaudibleSwap: true },
  { kind: "dialect-dependent", label: "Dialect-dependent", description: "One sound only where a named merger has happened (cot-caught, pin-pen, the non-rhotic loss of r). Elsewhere the mates are distinct words that merely resemble each other, so a pun built on the set lands in some rooms and not others.", example: "cot / caught", travelsAcrossAccents: false, inaudibleSwap: false },
  { kind: "near", label: "Near homophones (sound-alikes)", description: "Close enough to confuse in writing or fast speech, different in careful speech: a vowel reduced, a final consonant voiced, a stress shifted. Not homophones proper — the set is a spelling-and-grammar trap, and the note names the sound difference.", example: "affect / effect", travelsAcrossAccents: false, inaudibleSwap: false },
];

const KIND_INFO = new Map(HOMOPHONE_KINDS.map((k) => [k.kind, k]));
const KIND_SET = new Set<string>(HOMOPHONE_KINDS.map((k) => k.kind));
const POS_SET = new Set<string>(HOMOPHONE_POSES);
const REGISTER_SET = new Set<string>(HOMOPHONE_REGISTERS);

/** Below this many words a profile is labelled a small sample. */
export const HOMOPHONE_DEFAULT_SMALL_SAMPLE_WORDS = 50;
/** Default list cap; counts always cover the whole text. */
export const HOMOPHONE_DEFAULT_MAX_RESULTS = 50;
/** Default evidence cap; counts are never capped. */
export const HOMOPHONE_DEFAULT_MAX_OCCURRENCES = 200;
/** Default word cap for one analysis; truncation is reported. */
export const HOMOPHONE_DEFAULT_MAX_WORDS = 60000;

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface HomophoneMember {
  /** Word or short phrase, normalized (lowercase). */
  term: string;
  pos: HomophonePos;
  /**
   * How everyday the spelling is, 1 (rare: wright, mete) ..
   * 5 (function word: to, there). Hand-authored guidance for
   * ranking, relative across the table, not a corpus count.
   */
  commonness: number;
  /** The sense this spelling carries, in original wording. */
  gloss: string;
  /** Short phrase showing the spelling at work. */
  example: string;
  register: HomophoneRegister;
  /**
   * Swap caution: grammar pattern, heteronym twin, or sense
   * trap a swap must respect. Absent when none is listed.
   */
  caution?: string;
  source: "built-in" | "caller";
}

export interface HomophoneSet {
  /** Stable kebab-case id, e.g. "there-their-theyre". */
  id: string;
  /** Display label, e.g. "there / their / they're". */
  label: string;
  kind: HomophoneKind;
  /**
   * Shared sound in ARPABET (reference accent). For near sets
   * this is the careful-speech sound of the first member; the
   * note names how the mates differ. Empty only for a caller
   * set supplied without a valid pronunciation.
   */
  pronunciation: string;
  /** Plain respelling for display, e.g. "THAIR". */
  respelling: string;
  /**
   * The trap or gift the set carries: spelling pattern, grammar
   * split, merger name, or pun affordance, in original wording.
   */
  note: string;
  members: readonly HomophoneMember[];
  source: "built-in" | "caller";
}

/**
 * One caller-supplied member. Entries sharing a setId form or
 * extend a set; a caller member replaces the built-in member
 * with the same setId + term. label/kind/pronunciation/
 * respelling/note describe a new set and are ignored for a
 * built-in setId. A pronunciation that does not parse as
 * ARPABET is dropped, never guessed at.
 */
export interface HomophoneLexiconEntry {
  setId: string;
  term: string;
  pos?: HomophonePos;
  commonness?: number;
  gloss?: string;
  example?: string;
  register?: HomophoneRegister;
  caution?: string;
  label?: string;
  kind?: HomophoneKind;
  pronunciation?: string;
  respelling?: string;
  note?: string;
}

export interface HomophoneOptions {
  /** Writer-tagged members; win over the built-in table. */
  lexicon?: readonly HomophoneLexiconEntry[];
  /** Allowlist of set kinds for candidate lists. Default: all. */
  kinds?: readonly HomophoneKind[];
  /** Allowlist of registers for candidate lists. Default: all. */
  registers?: readonly HomophoneRegister[];
  /** Allowlist of parts of speech for candidate lists. Default: all. */
  poses?: readonly HomophonePos[];
  /** List cap (max 1000). Default 50; counts are never capped. */
  maxResults?: number;
  /** Evidence cap for text profiles. Default 200. */
  maxOccurrences?: number;
  /** Word cap for one analysis. Default 60000. */
  maxWords?: number;
  /** Small-sample word threshold. Default 50. */
  smallSampleWords?: number;
}

export interface HomophoneCandidate {
  term: string;
  setId: string;
  setLabel: string;
  kind: HomophoneKind;
  pos: HomophonePos;
  member: HomophoneMember;
  /** Heuristic pun affordance, 0..10 (see homophonePunScore). */
  punScore: number;
  /** Heuristic spelling-confusion risk, 0..10. */
  confusionScore: number;
  /** Letter edit distance between the spellings. */
  spellingDistance: number;
  /** Same part of speech as the query member in this set. */
  samePos: boolean;
  /** Plain-language reasons for the ranking. */
  reasons: string[];
}

const CAVEATS: readonly string[] = [
  "Homophony is accent-relative: \"exact\" means exact in most widely described varieties, and dialect-dependent sets name the merger they need.",
  "Commonness readings and pun/confusion scores are hand-authored ranking heuristics — not corpus frequencies, and not a verdict on any line.",
  "A swapped homophone is reported as a meaning and grammar change, never as an error: in a hook it may be the whole point.",
  "Absence from the table means only \"not listed here\"; English same-sound sets are far larger than any shipped table.",
  "A term in several sets (or, caught) is flagged ambiguous in text counts; which sound was intended is the writer's to say.",
];

// ---------------------------------------------------------------------------
// Built-in tables (hand-authored; original wording in every gloss)
//
// Member tuple: [term, pos, commonness, gloss, example,
// register?, caution?]. Set pronunciation is the shared sound
// (reference accent); near sets list the first member's careful
// sound and name the difference in the set note.
// ---------------------------------------------------------------------------

type MemberTuple = readonly [
  term: string,
  pos: HomophonePos,
  commonness: number,
  gloss: string,
  example: string,
  register?: HomophoneRegister,
  caution?: string,
];

interface SetSpec {
  id: string;
  label: string;
  kind: HomophoneKind;
  pronunciation: string;
  respelling: string;
  note: string;
  members: readonly MemberTuple[];
}

const SET_SPECS: readonly SetSpec[] = [
  {
    id: "there-their-theyre", label: "there / their / they're", kind: "exact",
    pronunciation: "DH EH1 R", respelling: "THAIR",
    note: "The classic grammar trio: place, possession, and they-are. The apostrophe is the only visible difference between their and they're, and the ear hears none of it.",
    members: [
      ["there", "adverb", 5, "In or to that place; also the dummy subject of existence.", "put it over there; there is a light"],
      ["their", "determiner", 5, "Belonging to them.", "their house, their last song"],
      ["they're", "contraction", 5, "Contraction of they are.", "they're ready when you are"],
    ],
  },
  {
    id: "to-too-two", label: "to / too / two", kind: "exact",
    pronunciation: "T UW1", respelling: "TOO",
    note: "Direction, excess-or-also, and the number. Too carries the extra o its meaning promises; two keeps a silent w from an older pronunciation.",
    members: [
      ["to", "preposition", 5, "Toward; also the infinitive marker before a verb.", "walk to the door; to sing"],
      ["too", "adverb", 5, "Also; or more than enough.", "me too; too loud"],
      ["two", "determiner", 5, "The number 2.", "two verses, two hands"],
    ],
  },
  {
    id: "your-youre-yore", label: "your / you're / yore", kind: "exact",
    pronunciation: "Y AO1 R", respelling: "YOR",
    note: "Possession against you-are, with yore (long ago) as the literary third mate songwriters reach for in period lines.",
    members: [
      ["your", "determiner", 5, "Belonging to you.", "your name in lights"],
      ["you're", "contraction", 5, "Contraction of you are.", "you're the one I waited for"],
      ["yore", "noun", 2, "Time long past, in set phrases.", "days of yore", "literary"],
    ],
  },
  {
    id: "its-its-contraction", label: "its / it's", kind: "exact",
    pronunciation: "IH1 T S", respelling: "ITS",
    note: "The apostrophe rule inverted: possessive its takes none, it's always means it is or it has. The most proofread pair in English.",
    members: [
      ["its", "determiner", 5, "Belonging to it.", "the city and its lights"],
      ["it's", "contraction", 5, "It is; it has.", "it's raining; it's been years"],
    ],
  },
  {
    id: "whose-whos", label: "whose / who's", kind: "exact",
    pronunciation: "HH UW1 Z", respelling: "HOOZ",
    note: "Possession against who-is, the its/it's pattern again: the possessive spelling drops the apostrophe.",
    members: [
      ["whose", "determiner", 4, "Belonging to whom; of which.", "whose coat is this?"],
      ["who's", "contraction", 4, "Who is; who has.", "who's at the door?"],
    ],
  },
  {
    id: "hear-here", label: "hear / here", kind: "exact",
    pronunciation: "HH IH1 R", respelling: "HEER",
    note: "Ear inside hear is the spelling mnemonic; here is place. A hook can lean on both at once: hear me, here, now.",
    members: [
      ["hear", "verb", 5, "Perceive sound; listen to.", "hear the bass come in"],
      ["here", "adverb", 5, "In this place; present.", "here and now"],
    ],
  },
  {
    id: "right-write-rite-wright", label: "right / write / rite / wright", kind: "exact",
    pronunciation: "R AY1 T", respelling: "RYTE",
    note: "Four spellings, one sound, and the writer's own set: correctness, the craft, the ceremony, and the maker (playwright, wheelwright). Silent w, silent gh, silent everything but the sound.",
    members: [
      ["right", "adjective", 5, "Correct; also the opposite of left, and a noun for an entitlement.", "the right answer; turn right"],
      ["write", "verb", 5, "Put words down; compose.", "write the second verse"],
      ["rite", "noun", 2, "A ceremony or ritual act.", "a rite of passage"],
      ["wright", "noun", 1, "A maker or builder, mostly in compounds.", "a playwright, a wheelwright", "literary"],
    ],
  },
  {
    id: "see-sea", label: "see / sea", kind: "exact",
    pronunciation: "S IY1", respelling: "SEE",
    note: "Vision against water. The sea spelling keeps its vowel pair; both are short enough that a swap hides in a long line.",
    members: [
      ["see", "verb", 5, "Perceive with the eyes; understand.", "see what I mean"],
      ["sea", "noun", 4, "The ocean; a large expanse of salt water.", "out to sea"],
    ],
  },
  {
    id: "sun-son", label: "sun / son", kind: "exact",
    pronunciation: "S AH1 N", respelling: "SUN",
    note: "Star against child. Family songs and sunrise songs share the sound, which is why the swap survives every read-aloud.",
    members: [
      ["sun", "noun", 5, "The star the Earth orbits; its light and heat.", "sun coming up"],
      ["son", "noun", 5, "A male child.", "my son, listen"],
    ],
  },
  {
    id: "week-weak", label: "week / weak", kind: "exact",
    pronunciation: "W IY1 K", respelling: "WEEK",
    note: "Seven days against lacking strength. The ea spelling belongs to the body, the ee to the calendar.",
    members: [
      ["week", "noun", 5, "Seven days.", "all week long"],
      ["weak", "adjective", 4, "Lacking strength or force.", "weak knees, a weak excuse"],
    ],
  },
  {
    id: "flour-flower", label: "flour / flower", kind: "exact",
    pronunciation: "F L AW1 ER", respelling: "FLOW-er",
    note: "Kitchen against garden. Both spellings keep a silent-ish vowel team, and recipes and love songs trade the sound freely.",
    members: [
      ["flour", "noun", 4, "Ground grain for baking.", "two cups of flour"],
      ["flower", "noun", 5, "The blossom of a plant.", "a flower in her hair"],
    ],
  },
  {
    id: "peace-piece", label: "peace / piece", kind: "exact",
    pronunciation: "P IY1 S", respelling: "PEES",
    note: "Calm against a part of something. Piece of mind is the famous swap; peace of mind is the phrase both spellings fight over.",
    members: [
      ["peace", "noun", 5, "Freedom from war or disturbance; calm.", "peace of mind"],
      ["piece", "noun", 5, "A part or portion of a whole.", "a piece of the pie"],
    ],
  },
  {
    id: "plain-plane", label: "plain / plane", kind: "exact",
    pronunciation: "P L EY1 N", respelling: "PLAYN",
    note: "Flat land and unadorned style against the aircraft and the level surface. Plain speaking and plane tickets share a sound, not a spelling.",
    members: [
      ["plain", "adjective", 4, "Unadorned, clear, or flat (of land, as a noun).", "plain truth; the open plain"],
      ["plane", "noun", 4, "An aircraft; a flat surface or level.", "a plane overhead"],
    ],
  },
  {
    id: "main-mane", label: "main / mane", kind: "exact",
    pronunciation: "M EY1 N", respelling: "MAYN",
    note: "Chief against a horse's or lion's hair. The mane spelling is the shorter one, which is backwards from most of these sets.",
    members: [
      ["main", "adjective", 5, "Chief, principal; the mainland or a main pipe as a noun.", "the main road"],
      ["mane", "noun", 3, "Long hair on a horse's or lion's neck.", "a lion's mane"],
    ],
  },
  {
    id: "tail-tale", label: "tail / tale", kind: "exact",
    pronunciation: "T EY1 L", respelling: "TAYL",
    note: "The animal's end against the story. Storytellers get the pun free: every tale has a tail end.",
    members: [
      ["tail", "noun", 4, "The rear appendage of an animal; the end of something.", "a dog's tail; the tail end"],
      ["tale", "noun", 4, "A story, true or invented.", "a tale of two cities"],
    ],
  },
  {
    id: "male-mail", label: "male / mail", kind: "exact",
    pronunciation: "M EY1 L", respelling: "MAYL",
    note: "Sex against letters. The ai spelling carries the post; the a-e spelling carries the biology.",
    members: [
      ["male", "adjective", 4, "Of the sex that produces sperm; a man or boy as a noun.", "a male voice"],
      ["mail", "noun", 5, "Letters and parcels; also armour of linked rings.", "check the mail"],
    ],
  },
  {
    id: "sale-sail", label: "sale / sail", kind: "exact",
    pronunciation: "S EY1 L", respelling: "SAYL",
    note: "Commerce against canvas. A sail sale sign is a proofreader's trap and a harbour shop's gift.",
    members: [
      ["sale", "noun", 5, "The exchange of goods for money; a discount event.", "for sale; a summer sale"],
      ["sail", "noun", 4, "Cloth that catches wind on a boat; to travel by boat as a verb.", "set sail"],
    ],
  },
  {
    id: "cell-sell", label: "cell / sell", kind: "exact",
    pronunciation: "S EH1 L", respelling: "SEL",
    note: "Prison room, body unit, and phone against commerce. The c spelling is the enclosed one in every sense.",
    members: [
      ["cell", "noun", 4, "A small room; the unit of a living body; a phone.", "a prison cell; blood cells"],
      ["sell", "verb", 5, "Exchange for money; persuade.", "sell the house"],
    ],
  },
  {
    id: "cent-scent-sent", label: "cent / scent / sent", kind: "exact",
    pronunciation: "S EH1 N T", respelling: "SENT",
    note: "Money, smell, and dispatched. The sc spelling is the nose's; the other two split coin from courier by one letter.",
    members: [
      ["cent", "noun", 4, "A hundredth of a dollar.", "not one cent"],
      ["scent", "noun", 3, "A smell, often pleasant; a trail of smell.", "the scent of rain"],
      ["sent", "verb", 5, "Past of send: dispatched.", "sent a letter home"],
    ],
  },
  {
    id: "knight-night", label: "knight / night", kind: "exact",
    pronunciation: "N AY1 T", respelling: "NYTE",
    note: "Armoured rider against darkness. The k has been silent for centuries; the gh in both is a fossil of a sound neither keeps.",
    members: [
      ["knight", "noun", 3, "A mounted, armoured warrior; a chess piece.", "a knight in armour"],
      ["night", "noun", 5, "The dark part of the day.", "all night long"],
    ],
  },
  {
    id: "know-no", label: "know / no", kind: "exact",
    pronunciation: "N OW1", respelling: "NOH",
    note: "Knowledge against refusal. Dialogue writes both constantly, and the silent k is the only witness to which was meant.",
    members: [
      ["know", "verb", 5, "Be aware of; understand; be acquainted with.", "I know that road"],
      ["no", "determiner", 5, "Not any; also the refusal word.", "no money; no, wait"],
    ],
  },
  {
    id: "ate-eight", label: "ate / eight", kind: "exact",
    pronunciation: "EY1 T", respelling: "AYT",
    note: "Past of eat against the number. The gh spelling belongs to counting; the plain spelling to dinner.",
    members: [
      ["ate", "verb", 5, "Past of eat.", "ate at the counter"],
      ["eight", "determiner", 5, "The number 8.", "eight bars, eight days"],
    ],
  },
  {
    id: "brake-break", label: "brake / break", kind: "exact",
    pronunciation: "B R EY1 K", respelling: "BRAYK",
    note: "Stopping device against snapping or pausing. Cars brake, bones and hearts break, and the ea spelling does the damage.",
    members: [
      ["brake", "noun", 4, "A device for slowing or stopping; to slow as a verb.", "hit the brake"],
      ["break", "verb", 5, "Separate into pieces; interrupt; a pause or fracture as a noun.", "break the silence; a coffee break"],
    ],
  },
  {
    id: "dear-deer", label: "dear / deer", kind: "exact",
    pronunciation: "D IH1 R", respelling: "DEER",
    note: "Beloved or expensive against the animal. Letters open with dear; headlights find deer.",
    members: [
      ["dear", "adjective", 5, "Beloved; costly; a loved person as a noun.", "dear mother; too dear"],
      ["deer", "noun", 4, "A hoofed grazing animal, singular and plural alike.", "deer in the headlights"],
    ],
  },
  {
    id: "fair-fare", label: "fair / fare", kind: "exact",
    pronunciation: "F EH1 R", respelling: "FAIR",
    note: "Just, pale, and carnival against the price of a ride and the food served. The ai spelling judges; the a-e spelling charges.",
    members: [
      ["fair", "adjective", 5, "Just; light in colour; a carnival as a noun.", "fair play; the county fair"],
      ["fare", "noun", 3, "The price of transport; food provided.", "bus fare; simple fare"],
    ],
  },
  {
    id: "hair-hare", label: "hair / hare", kind: "exact",
    pronunciation: "HH EH1 R", respelling: "HAIR",
    note: "Head covering against the long-eared animal. The tortoise's rival keeps the a-e spelling.",
    members: [
      ["hair", "noun", 5, "The strands growing from skin, especially the head.", "hair down her back"],
      ["hare", "noun", 2, "A fast, long-eared relative of the rabbit.", "the hare and the tortoise"],
    ],
  },
  {
    id: "pair-pear-pare", label: "pair / pear / pare", kind: "exact",
    pronunciation: "P EH1 R", respelling: "PAIR",
    note: "Two of a kind, the fruit, and trimming away. Three spellings sort themselves by kitchen, wardrobe, and knife.",
    members: [
      ["pair", "noun", 5, "Two matched things; to match as a verb.", "a pair of shoes"],
      ["pear", "noun", 4, "A sweet, bell-shaped fruit.", "a ripe pear"],
      ["pare", "verb", 2, "Trim by cutting away the outer part; reduce.", "pare the budget down"],
    ],
  },
  {
    id: "stair-stare", label: "stair / stare", kind: "exact",
    pronunciation: "S T EH1 R", respelling: "STAIR",
    note: "Steps against looking fixedly. The ai spelling climbs; the a-e spelling watches.",
    members: [
      ["stair", "noun", 4, "One step of a staircase; the staircase in plural.", "up the stairs"],
      ["stare", "verb", 4, "Look fixedly for a long time.", "stare at the ceiling"],
    ],
  },
  {
    id: "bear-bare", label: "bear / bare", kind: "exact",
    pronunciation: "B EH1 R", respelling: "BAIR",
    note: "Animal and endure against uncovered. Bear with me and bare with me are different invitations entirely.",
    members: [
      ["bear", "noun", 4, "A large heavy mammal; to carry or endure as a verb.", "a grizzly bear; bear the weight"],
      ["bare", "adjective", 4, "Uncovered, naked, or mere; to uncover as a verb.", "bare feet; the bare minimum"],
    ],
  },
  {
    id: "wear-where", label: "wear / where", kind: "exact",
    pronunciation: "W EH1 R", respelling: "WAIR",
    note: "Clothing against place-question. The wh spelling asks; the w spelling dresses.",
    members: [
      ["wear", "verb", 5, "Have on the body; erode by use.", "wear the black coat"],
      ["where", "adverb", 5, "In or to what place.", "where did you go?"],
    ],
  },
  {
    id: "one-won", label: "one / won", kind: "exact",
    pronunciation: "W AH1 N", respelling: "WUN",
    note: "The number against past of win. One keeps a w sound its spelling never shows; won earns it honestly.",
    members: [
      ["one", "determiner", 5, "The number 1; a single person or thing.", "one more time"],
      ["won", "verb", 4, "Past of win: came first, gained.", "won the fight"],
    ],
  },
  {
    id: "by-buy-bye", label: "by / buy / bye", kind: "exact",
    pronunciation: "B AY1", respelling: "BY",
    note: "Near-or-through, purchase, and farewell. Three short spellings divide a preposition, a verb, and a goodbye.",
    members: [
      ["by", "preposition", 5, "Near, through, or by means of; not later than.", "by the river; by Friday"],
      ["buy", "verb", 5, "Purchase with money.", "buy the ticket"],
      ["bye", "interjection", 4, "Farewell, shortened from goodbye.", "bye for now", "informal"],
    ],
  },
  {
    id: "eye-i", label: "eye / I", kind: "exact",
    pronunciation: "AY1", respelling: "EYE",
    note: "The organ against the self. First-person songs live inside this pun whether they use it or not.",
    members: [
      ["eye", "noun", 5, "The organ of sight; to look at as a verb.", "eye to eye"],
      ["i", "pronoun", 5, "The speaker, first person singular; always capitalised in prose.", "I was there", undefined, "Stored lowercase here; prose capitalises it, which the ear never hears."],
    ],
  },
  {
    id: "aisle-isle-ill", label: "aisle / isle / I'll", kind: "exact",
    pronunciation: "AY1 L", respelling: "EYEL",
    note: "Walkway, island, and I-will. Three silent-letter spellings walk into a wedding song.",
    members: [
      ["aisle", "noun", 3, "A passage between rows of seats or shelves.", "down the aisle"],
      ["isle", "noun", 2, "A small island, mostly poetic.", "the emerald isle", "literary"],
      ["i'll", "contraction", 5, "I will; I shall.", "I'll be home by dark"],
    ],
  },
  {
    id: "allowed-aloud", label: "allowed / aloud", kind: "exact",
    pronunciation: "AH0 L AW1 D", respelling: "uh-LOWD",
    note: "Permitted against spoken audibly. Reading aloud what is not allowed is the set's built-in scene.",
    members: [
      ["allowed", "verb", 4, "Past of allow: permitted.", "not allowed in here"],
      ["aloud", "adverb", 3, "Out loud, audibly.", "read it aloud"],
    ],
  },
  {
    id: "altar-alter", label: "altar / alter", kind: "exact",
    pronunciation: "AO1 L T ER0", respelling: "AWL-ter",
    note: "Sacred table against change. Weddings and revisions share the sound; the final vowel spelling splits them.",
    members: [
      ["altar", "noun", 3, "A table or platform for religious offerings.", "left at the altar"],
      ["alter", "verb", 4, "Change, or cause to change.", "alter the ending"],
    ],
  },
  {
    id: "base-bass", label: "base / bass", kind: "exact",
    pronunciation: "B EY1 S", respelling: "BAYS",
    note: "Foundation against the low instrument or voice. Bass the fish is a different sound entirely and lives in the heteronym traps.",
    members: [
      ["base", "noun", 4, "The bottom or foundation; a headquarters; low or mean as an adjective.", "base of the mountain"],
      ["bass", "noun", 4, "The lowest musical range or instrument.", "bass in the mix", undefined, "Bass the fish sounds like pass, not base; only the music sense joins this set."],
    ],
  },
  {
    id: "berry-bury", label: "berry / bury", kind: "exact",
    pronunciation: "B EH1 R IY0", respelling: "BEH-ree",
    note: "Fruit against putting underground. Bury keeps a u that its sound never uses, which is why the swap is common.",
    members: [
      ["berry", "noun", 4, "A small juicy fruit.", "a berry stain"],
      ["bury", "verb", 4, "Put underground; hide deeply.", "bury the hatchet"],
    ],
  },
  {
    id: "board-bored", label: "board / bored", kind: "exact",
    pronunciation: "B AO1 R D", respelling: "BORD",
    note: "Plank and committee against past of bore. Meeting minutes and school afternoons trade the sound.",
    members: [
      ["board", "noun", 5, "A flat plank; a committee; to get on a vehicle as a verb.", "board the train; the school board"],
      ["bored", "adjective", 4, "Feeling weary from lack of interest.", "bored out of my mind"],
    ],
  },
  {
    id: "capital-capitol", label: "capital / capitol", kind: "exact",
    pronunciation: "K AE1 P AH0 T AH0 L", respelling: "KAP-uh-tul",
    note: "City, money, and uppercase letter against the legislative building. The o spelling is the building only; everything else takes the a.",
    members: [
      ["capital", "noun", 4, "A capital city; money for investment; an uppercase letter.", "the state capital"],
      ["capitol", "noun", 2, "A building where a legislature meets.", "steps of the capitol"],
    ],
  },
  {
    id: "ceiling-sealing", label: "ceiling / sealing", kind: "exact",
    pronunciation: "S IY1 L IH0 NG", respelling: "SEE-ling",
    note: "Room's top against closing tight. The ei spelling breaks the i-before-e rule on the ceiling itself.",
    members: [
      ["ceiling", "noun", 4, "The upper surface of a room; an upper limit.", "staring at the ceiling"],
      ["sealing", "verb", 3, "Closing tightly; hunting seals in older use.", "sealing the envelope"],
    ],
  },
  {
    id: "cereal-serial", label: "cereal / serial", kind: "exact",
    pronunciation: "S IH1 R IY0 AH0 L", respelling: "SEER-ee-ul",
    note: "Breakfast grain against in-series. Serial killer and cereal killer is the oldest joke in the set, and it still works on a hook.",
    members: [
      ["cereal", "noun", 4, "Grain food, especially breakfast flakes.", "cereal at midnight"],
      ["serial", "adjective", 3, "In a series; repeated in the same pattern.", "a serial story"],
    ],
  },
  {
    id: "chord-cord", label: "chord / cord", kind: "exact",
    pronunciation: "K AO1 R D", respelling: "KORD",
    note: "Notes together against rope or cable. Music keeps the h; the vocal cords, confusingly, do not.",
    members: [
      ["chord", "noun", 3, "Three or more notes sounded together; a straight line in geometry.", "a minor chord"],
      ["cord", "noun", 4, "Thin rope or cable; a cord of wood.", "cut the cord"],
    ],
  },
  {
    id: "cite-site-sight", label: "cite / site / sight", kind: "exact",
    pronunciation: "S AY1 T", respelling: "SYTE",
    note: "Quote, place, and vision. Essays cite, builders visit sites, and eyes keep sight; the gh spelling is the seeing one.",
    members: [
      ["cite", "verb", 3, "Quote as evidence; summon officially.", "cite your sources"],
      ["site", "noun", 4, "A place where something is or was.", "a building site"],
      ["sight", "noun", 4, "The ability to see; something seen.", "out of sight"],
    ],
  },
  {
    id: "clause-claws", label: "clause / claws", kind: "exact",
    pronunciation: "K L AO1 Z", respelling: "KLAWZ",
    note: "Contract section against animal nails. Santa Claus is a third spelling the ear adds for free, which is why the set punches above its size.",
    members: [
      ["clause", "noun", 3, "A section of a contract or sentence.", "a clause in the contract"],
      ["claws", "noun", 3, "Sharp curved nails of an animal.", "claws out"],
    ],
  },
  {
    id: "coarse-course", label: "coarse / course", kind: "exact",
    pronunciation: "K AO1 R S", respelling: "KORS",
    note: "Rough against path, class, and meal stage. Of course is the phrase; of coarse is the swap that gives it away.",
    members: [
      ["coarse", "adjective", 3, "Rough in texture; crude in manner.", "coarse sand, coarse language"],
      ["course", "noun", 5, "A path, a class, or a stage of a meal.", "of course; a history course"],
    ],
  },
  {
    id: "compliment-complement", label: "compliment / complement", kind: "exact",
    pronunciation: "K AA1 M P L AH0 M AH0 N T", respelling: "KOM-pluh-munt",
    note: "Praise against completing counterpart. The i spelling flatters, the e spelling completes — compliment has the i of nice, complement the e of complete.",
    members: [
      ["compliment", "noun", 4, "Praise or admiration expressed; to praise as a verb.", "take the compliment"],
      ["complement", "noun", 3, "Something that completes or goes well with another.", "a complement to the meal"],
    ],
  },
  {
    id: "council-counsel", label: "council / counsel", kind: "exact",
    pronunciation: "K AW1 N S AH0 L", respelling: "KOWN-sul",
    note: "Governing body against advice or lawyer. Councils meet; counsel advises, and the second vowel spelling splits them.",
    members: [
      ["council", "noun", 4, "A body elected or appointed to govern or advise.", "city council"],
      ["counsel", "noun", 3, "Advice; a lawyer; to advise as a verb.", "seek counsel"],
    ],
  },
  {
    id: "die-dye", label: "die / dye", kind: "exact",
    pronunciation: "D AY1", respelling: "DY",
    note: "Cease living, and the gaming cube, against colouring matter. Hair dye and dying hair are one letter apart in print and identical out loud.",
    members: [
      ["die", "verb", 5, "Cease to live; a cube with numbered faces as a noun.", "die young; roll the die"],
      ["dye", "noun", 3, "Colouring substance; to colour as a verb.", "hair dye"],
    ],
  },
  {
    id: "discreet-discrete", label: "discreet / discrete", kind: "exact",
    pronunciation: "D IH0 S K R IY1 T", respelling: "dis-KREET",
    note: "Tactful against separate and distinct. The ete spelling keeps its e's apart, like the separate things it names.",
    members: [
      ["discreet", "adjective", 3, "Careful not to attract attention or give offence.", "a discreet inquiry"],
      ["discrete", "adjective", 2, "Separate and distinct from others.", "discrete categories", "technical"],
    ],
  },
  {
    id: "dual-duel", label: "dual / duel", kind: "exact",
    pronunciation: "D UW1 AH0 L", respelling: "DOO-ul",
    note: "Twofold against formal combat. Dual citizenship and a duel at dawn differ by one vowel letter.",
    members: [
      ["dual", "adjective", 3, "Consisting of two parts or aspects.", "dual citizenship"],
      ["duel", "noun", 2, "A formal fight between two people; to fight as a verb.", "a duel at dawn"],
    ],
  },
  {
    id: "earn-urn", label: "earn / urn", kind: "exact",
    pronunciation: "ER1 N", respelling: "URN",
    note: "Deserve or gain against the vessel for ashes or tea. Paychecks and memorials share a sound and nothing else.",
    members: [
      ["earn", "verb", 4, "Gain money or deserve by effort.", "earn a living"],
      ["urn", "noun", 2, "A tall vessel, for ashes or hot drinks.", "an urn on the mantel"],
    ],
  },
  {
    id: "feat-feet", label: "feat / feet", kind: "exact",
    pronunciation: "F IY1 T", respelling: "FEET",
    note: "Achievement against the ends of legs. A feat of feet is the set describing its own pun.",
    members: [
      ["feat", "noun", 3, "An achievement requiring skill or courage.", "a feat of engineering"],
      ["feet", "noun", 5, "Plural of foot; units of length.", "on my feet all day"],
    ],
  },
  {
    id: "fir-fur", label: "fir / fur", kind: "exact",
    pronunciation: "F ER1", respelling: "FUR",
    note: "Evergreen tree against animal hair. Winter coats and Christmas trees trade the sound every December.",
    members: [
      ["fir", "noun", 2, "An evergreen conifer tree.", "a fir tree"],
      ["fur", "noun", 4, "The hairy coat of a mammal.", "a fur coat"],
    ],
  },
  {
    id: "flea-flee", label: "flea / flee", kind: "exact",
    pronunciation: "F L IY1", respelling: "FLEE",
    note: "Jumping insect against run away. The flea flees is the set's whole biography in three words.",
    members: [
      ["flea", "noun", 3, "A small wingless jumping insect that feeds on blood.", "a flea market"],
      ["flee", "verb", 3, "Run away from danger.", "flee the scene"],
    ],
  },
  {
    id: "flew-flu-flue", label: "flew / flu / flue", kind: "exact",
    pronunciation: "F L UW1", respelling: "FLOO",
    note: "Past of fly, the illness, and the chimney passage. Three spellings divide sky, sickbed, and fireplace.",
    members: [
      ["flew", "verb", 4, "Past of fly.", "flew home for Christmas"],
      ["flu", "noun", 4, "Influenza, the viral illness.", "down with the flu"],
      ["flue", "noun", 1, "A passage for smoke in a chimney.", "clean the flue"],
    ],
  },
  {
    id: "for-four-fore", label: "for / four / fore", kind: "exact",
    pronunciation: "F AO1 R", respelling: "FOR",
    note: "Purpose, number, and front-or-golf-warning. Fore keeps the e that for and four spend elsewhere.",
    members: [
      ["for", "preposition", 5, "In favour of, intended for, or during.", "this one's for you"],
      ["four", "determiner", 5, "The number 4.", "four in the morning"],
      ["fore", "adjective", 2, "At the front; also the golfer's warning shout.", "fore and aft; fore!"],
    ],
  },
  {
    id: "forth-fourth", label: "forth / fourth", kind: "exact",
    pronunciation: "F AO1 R TH", respelling: "FORTH",
    note: "Onward against the ordinal. Go forth on the fourth is a calendar pun waiting for a parade.",
    members: [
      ["forth", "adverb", 3, "Forward, onward, out.", "back and forth"],
      ["fourth", "determiner", 4, "The ordinal of four; a quarter as a noun.", "the fourth of July"],
    ],
  },
  {
    id: "foul-fowl", label: "foul / fowl", kind: "exact",
    pronunciation: "F AW1 L", respelling: "FOWL",
    note: "Dirty, unfair, or a sports violation against birds kept for food. The w spelling is the feathered one.",
    members: [
      ["foul", "adjective", 3, "Offensive, dirty, or unfair; a rule-breaking act in sport.", "a foul smell; a foul ball"],
      ["fowl", "noun", 2, "Birds kept for eggs or meat; wild birds collectively.", "fish and fowl"],
    ],
  },
  {
    id: "grate-great", label: "grate / great", kind: "exact",
    pronunciation: "G R EY1 T", respelling: "GRAYT",
    note: "Shred or irritate, and the fireplace frame, against excellent or large. Great keeps the ea that grate spends on the a-e pattern.",
    members: [
      ["grate", "verb", 3, "Shred into small pieces; irritate; a metal frame as a noun.", "grate the cheese; grate on my nerves"],
      ["great", "adjective", 5, "Very good, large, or important.", "great night, great loss"],
    ],
  },
  {
    id: "groan-grown", label: "groan / grown", kind: "exact",
    pronunciation: "G R OW1 N", respelling: "GROHN",
    note: "Pained sound against matured. Grown folks groan is the set in one breath.",
    members: [
      ["groan", "verb", 3, "Make a deep sound of pain or complaint.", "groan at the joke"],
      ["grown", "adjective", 4, "Adult, mature; past participle of grow.", "a grown man"],
    ],
  },
  {
    id: "heal-heel-hell", label: "heal / heel / he'll", kind: "exact",
    pronunciation: "HH IY1 L", respelling: "HEEL",
    note: "Recover, back of the foot, and he-will. The contraction joins two body words and makes the set a chorus waiting to happen.",
    members: [
      ["heal", "verb", 4, "Become sound or healthy again.", "time will heal"],
      ["heel", "noun", 4, "The back of the foot or shoe.", "heel of the boot"],
      ["he'll", "contraction", 5, "He will; he shall.", "he'll be back"],
    ],
  },
  {
    id: "heard-herd", label: "heard / herd", kind: "exact",
    pronunciation: "HH ER1 D", respelling: "HURD",
    note: "Past of hear against a group of animals. Heard it through the herd is a rumour and a stampede at once.",
    members: [
      ["heard", "verb", 5, "Past of hear.", "heard it through the wall"],
      ["herd", "noun", 3, "A large group of animals; to gather as a verb.", "a herd of cattle"],
    ],
  },
  {
    id: "him-hymn", label: "him / hymn", kind: "exact",
    pronunciation: "HH IH1 M", respelling: "HIM",
    note: "Male object pronoun against sacred song. Church music and pronouns share the sound; hymn keeps a silent n.",
    members: [
      ["him", "pronoun", 5, "The male person or animal as object.", "tell him the truth"],
      ["hymn", "noun", 2, "A religious song of praise.", "sing a hymn"],
    ],
  },
  {
    id: "hole-whole", label: "hole / whole", kind: "exact",
    pronunciation: "HH OW1 L", respelling: "HOHL",
    note: "Opening against entire. The w spelling is the complete one, which is the mnemonic and the joke.",
    members: [
      ["hole", "noun", 5, "An opening or hollow place.", "a hole in the wall"],
      ["whole", "adjective", 5, "Entire, complete, unbroken.", "the whole truth"],
    ],
  },
  {
    id: "idle-idol", label: "idle / idol", kind: "exact",
    pronunciation: "AY1 D AH0 L", respelling: "EYE-dul",
    note: "Doing nothing, or an engine ticking over, against a worshipped image or star. Idle idols is a sermon in two words.",
    members: [
      ["idle", "adjective", 3, "Not working or in use; lazy.", "idle hands; an idle engine"],
      ["idol", "noun", 3, "An image worshipped as a god; a greatly admired person.", "a pop idol"],
    ],
  },
  {
    id: "in-inn", label: "in / inn", kind: "exact",
    pronunciation: "IH1 N", respelling: "IN",
    note: "Inside against the lodging house. The doubled n is the building; the single n is everywhere else.",
    members: [
      ["in", "preposition", 5, "Inside, within, or during.", "in the morning"],
      ["inn", "noun", 3, "A small hotel or pub offering lodging.", "a country inn"],
    ],
  },
  {
    id: "knead-need", label: "knead / need", kind: "exact",
    pronunciation: "N IY1 D", respelling: "NEED",
    note: "Work dough with the hands against require. Bakers knead what the recipe needs, and the silent k hides in the flour.",
    members: [
      ["knead", "verb", 2, "Work dough by pressing and folding.", "knead the dough"],
      ["need", "verb", 5, "Require; a necessity as a noun.", "need you here"],
    ],
  },
  {
    id: "knot-not", label: "knot / not", kind: "exact",
    pronunciation: "N AA1 T", respelling: "NOT",
    note: "Tied loop and speed unit against negation. Not a knot is the set negating itself.",
    members: [
      ["knot", "noun", 4, "A fastening made by tying; a nautical mile per hour.", "tie the knot"],
      ["not", "adverb", 5, "Negation: in no way.", "not tonight"],
    ],
  },
  {
    id: "lead-led", label: "lead / led", kind: "exact",
    pronunciation: "L EH1 D", respelling: "LED",
    note: "The metal, pronounced led, against past of lead-the-verb. Lead the verb (guide) sounds like leed and lives in the heteronym traps; only the metal joins this set.",
    members: [
      ["lead", "noun", 3, "A heavy soft metal; graphite in a pencil.", "lead paint; pencil lead", undefined, "Lead meaning guide sounds like leed; only the metal sense joins this set."],
      ["led", "verb", 4, "Past of lead: guided.", "led the way home"],
    ],
  },
  {
    id: "lesson-lessen", label: "lesson / lessen", kind: "exact",
    pronunciation: "L EH1 S AH0 N", respelling: "LES-un",
    note: "Teaching unit against make smaller. Lessons lessen ignorance, when they work, and the vowel spelling splits teacher from shrinker.",
    members: [
      ["lesson", "noun", 4, "A period of teaching; something learned.", "a hard lesson"],
      ["lessen", "verb", 3, "Become or make smaller or less.", "lessen the pain"],
    ],
  },
  {
    id: "loan-lone", label: "loan / lone", kind: "exact",
    pronunciation: "L OW1 N", respelling: "LOHN",
    note: "Borrowed money against solitary. The lone wolf and the loan shark circle the same sound.",
    members: [
      ["loan", "noun", 4, "Money borrowed, to be repaid; to lend as a verb.", "a bank loan"],
      ["lone", "adjective", 3, "Solitary, only.", "a lone wolf"],
    ],
  },
  {
    id: "made-maid", label: "made / maid", kind: "exact",
    pronunciation: "M EY1 D", respelling: "MAYD",
    note: "Past of make against a female servant or, archaically, a young woman. Made of honour is the wedding swap everyone makes once.",
    members: [
      ["made", "verb", 5, "Past of make: created, caused.", "made it home"],
      ["maid", "noun", 3, "A woman employed to clean; a maid of honour.", "maid of honour"],
    ],
  },
  {
    id: "maize-maze", label: "maize / maze", kind: "exact",
    pronunciation: "M EY1 Z", respelling: "MAYZ",
    note: "Corn against labyrinth. A maize maze is a real autumn attraction and the set's natural habitat.",
    members: [
      ["maize", "noun", 2, "Corn, the cereal plant and its grain.", "fields of maize"],
      ["maze", "noun", 3, "A network of paths designed to confuse.", "lost in the maze"],
    ],
  },
  {
    id: "manner-manor", label: "manner / manor", kind: "exact",
    pronunciation: "M AE1 N ER0", respelling: "MAN-er",
    note: "Way of doing or behaving against a large country house. Manners at the manor is a costume drama in four words.",
    members: [
      ["manner", "noun", 4, "A way of doing something; behaviour, in plural politeness.", "in this manner; good manners"],
      ["manor", "noun", 2, "A large country house with land.", "the old manor"],
    ],
  },
  {
    id: "marshal-martial", label: "marshal / martial", kind: "exact",
    pronunciation: "M AA1 R SH AH0 L", respelling: "MAR-shul",
    note: "Officer and arrange against warlike. Martial law and a marshal's badge differ by one letter's position.",
    members: [
      ["marshal", "noun", 2, "A high-ranking officer; to arrange in order as a verb.", "a fire marshal"],
      ["martial", "adjective", 2, "Relating to war or the military.", "martial arts; martial law"],
    ],
  },
  {
    id: "meat-meet-mete", label: "meat / meet / mete", kind: "exact",
    pronunciation: "M IY1 T", respelling: "MEET",
    note: "Flesh as food, encounter, and deal out (punishment). The rare mete survives in mete out justice, where the swap to meat is a headline waiting.",
    members: [
      ["meat", "noun", 5, "Animal flesh eaten as food.", "meat and potatoes"],
      ["meet", "verb", 5, "Come together with; satisfy a requirement.", "meet me halfway"],
      ["mete", "verb", 1, "Deal out or allot, especially punishment.", "mete out justice", "literary"],
    ],
  },
  {
    id: "medal-meddle", label: "medal / meddle", kind: "exact",
    pronunciation: "M EH1 D AH0 L", respelling: "MED-ul",
    note: "Award disc against interfere. Meddling with medals is an Olympic scandal in waiting.",
    members: [
      ["medal", "noun", 3, "A metal disc given as an award.", "a gold medal"],
      ["meddle", "verb", 2, "Interfere in others' affairs.", "meddle in my business"],
    ],
  },
  {
    id: "minor-miner", label: "minor / miner", kind: "exact",
    pronunciation: "M AY1 N ER0", respelling: "MY-ner",
    note: "Underage or lesser, and a musical key, against one who digs underground. The o spelling is the smaller one in every sense.",
    members: [
      ["minor", "adjective", 4, "Lesser in importance; under legal age as a noun; a musical scale.", "a minor key; a minor setback"],
      ["miner", "noun", 3, "A person who works in a mine.", "a coal miner"],
    ],
  },
  {
    id: "missed-mist", label: "missed / mist", kind: "exact",
    pronunciation: "M IH1 S T", respelling: "MIST",
    note: "Past of miss against fine fog. Missed in the mist is a search party and a love song at once.",
    members: [
      ["missed", "verb", 5, "Past of miss: failed to hit, catch, or notice; felt the absence of.", "missed the train; missed you"],
      ["mist", "noun", 3, "Fine droplets of water in the air; to spray lightly as a verb.", "mist over the river"],
    ],
  },
  {
    id: "morning-mourning", label: "morning / mourning", kind: "exact",
    pronunciation: "M AO1 R N IH0 NG", respelling: "MOR-ning",
    note: "Start of day against grieving. The u spelling carries the grief; sunrise songs and funeral songs share the sound.",
    members: [
      ["morning", "noun", 5, "The early part of the day.", "morning light"],
      ["mourning", "noun", 2, "The expression of grief for the dead.", "a house in mourning"],
    ],
  },
  {
    id: "muscle-mussel", label: "muscle / mussel", kind: "exact",
    pronunciation: "M AH1 S AH0 L", respelling: "MUS-ul",
    note: "Body tissue against the shellfish. The c in muscle is silent; the double s in mussel does the work instead.",
    members: [
      ["muscle", "noun", 4, "Tissue that contracts to move the body; strength.", "pull a muscle"],
      ["mussel", "noun", 2, "A bivalve shellfish.", "mussels in garlic"],
    ],
  },
  {
    id: "naval-navel", label: "naval / navel", kind: "exact",
    pronunciation: "N EY1 V AH0 L", respelling: "NAY-vul",
    note: "Relating to a navy against the belly button. Naval gazing is the swap; navel-gazing is the idiom.",
    members: [
      ["naval", "adjective", 2, "Relating to a navy or warships.", "a naval base"],
      ["navel", "noun", 2, "The depression in the centre of the belly.", "navel-gazing"],
    ],
  },
  {
    id: "none-nun", label: "none / nun", kind: "exact",
    pronunciation: "N AH1 N", respelling: "NUN",
    note: "Not any against a woman in a religious order. None of the nuns is a sentence the ear cannot parse for spelling.",
    members: [
      ["none", "pronoun", 5, "Not any; no one.", "none of it matters"],
      ["nun", "noun", 3, "A woman who has taken religious vows.", "a nun in the choir"],
    ],
  },
  {
    id: "oar-or-ore", label: "oar / or / ore", kind: "exact",
    pronunciation: "AO1 R", respelling: "OR",
    note: "Rowing blade, conjunction, and metal-bearing rock. Or also joins the non-rhotic or/awe set, so the conjunction sits in two sets at once.",
    members: [
      ["oar", "noun", 2, "A pole with a blade for rowing.", "pull the oar"],
      ["or", "conjunction", 5, "Introducing an alternative.", "this or that"],
      ["ore", "noun", 2, "Rock from which metal is extracted.", "iron ore"],
    ],
  },
  {
    id: "oh-owe", label: "oh / owe", kind: "exact",
    pronunciation: "OW1", respelling: "OH",
    note: "Surprise against debt. Oh, I owe you is the set paying itself off in one line.",
    members: [
      ["oh", "interjection", 5, "Expressing surprise, pain, or realisation.", "oh, I see"],
      ["owe", "verb", 4, "Be under obligation to pay or repay.", "owe you one"],
    ],
  },
  {
    id: "pail-pale", label: "pail / pale", kind: "exact",
    pronunciation: "P EY1 L", respelling: "PAYL",
    note: "Bucket against light in colour. Pale pail is a tongue-twister the spelling keeps apart and the ear merges.",
    members: [
      ["pail", "noun", 2, "A bucket for carrying liquid.", "a pail of water"],
      ["pale", "adjective", 4, "Light in colour; faint.", "pale moonlight"],
    ],
  },
  {
    id: "pain-pane", label: "pain / pane", kind: "exact",
    pronunciation: "P EY1 N", respelling: "PAYN",
    note: "Suffering against a sheet of glass. Window pane and window pain are a glazier's pun and a proofreader's catch.",
    members: [
      ["pain", "noun", 5, "Physical suffering or distress.", "pain in my chest"],
      ["pane", "noun", 2, "A single sheet of glass in a window.", "a broken pane"],
    ],
  },
  {
    id: "patience-patients", label: "patience / patients", kind: "exact",
    pronunciation: "P EY1 SH AH0 N S", respelling: "PAY-shunts",
    note: "Calm endurance against people receiving medical care. Hospitals run on both, and the spelling split is one letter's order.",
    members: [
      ["patience", "noun", 4, "Calm endurance of delay or suffering.", "lose patience"],
      ["patients", "noun", 4, "People receiving medical treatment, plural of patient.", "patients in the ward"],
    ],
  },
  {
    id: "pause-paws", label: "pause / paws", kind: "exact",
    pronunciation: "P AO1 Z", respelling: "PAWZ",
    note: "Temporary stop against animal feet. Paws for thought is the pun every pet shop has already made.",
    members: [
      ["pause", "noun", 4, "A temporary stop; to stop briefly as a verb.", "a long pause"],
      ["paws", "noun", 3, "The feet of an animal with claws, plural of paw.", "muddy paws"],
    ],
  },
  {
    id: "peak-peek-pique", label: "peak / peek / pique", kind: "exact",
    pronunciation: "P IY1 K", respelling: "PEEK",
    note: "Summit, quick look, and aroused interest or resentment. Sneak peek, not sneak peak, is the phrase the swap ruins.",
    members: [
      ["peak", "noun", 4, "The pointed top of a mountain; the highest point.", "peak of the season"],
      ["peek", "verb", 3, "Look quickly or secretly.", "peek through the curtain"],
      ["pique", "verb", 1, "Stimulate interest or curiosity; resentment as a noun.", "pique my interest", "formal"],
    ],
  },
  {
    id: "peer-pier", label: "peer / pier", kind: "exact",
    pronunciation: "P IH1 R", respelling: "PEER",
    note: "Equal or look closely against the structure over water. Peers on the pier is a seaside scene the ear flattens.",
    members: [
      ["peer", "noun", 3, "A person of equal standing; to look closely as a verb.", "peer pressure; peer into the dark"],
      ["pier", "noun", 3, "A platform built out over water.", "end of the pier"],
    ],
  },
  {
    id: "pedal-petal-peddle", label: "pedal / petal / peddle", kind: "exact",
    pronunciation: "P EH1 D AH0 L", respelling: "PED-ul",
    note: "Foot lever, flower part, and sell goods door to door. Bicycles, roses, and salesmen share one sound and three spellings.",
    members: [
      ["pedal", "noun", 3, "A foot-operated lever; to cycle as a verb.", "pedal to the floor"],
      ["petal", "noun", 3, "One of the coloured parts of a flower.", "a rose petal"],
      ["peddle", "verb", 2, "Sell goods, especially door to door or illicitly.", "peddle a story"],
    ],
  },
  {
    id: "pole-poll", label: "pole / poll", kind: "exact",
    pronunciation: "P OW1 L", respelling: "POHL",
    note: "Long rod and Earth's axis against voting survey. Opinion polls and flag poles differ by a doubled l.",
    members: [
      ["pole", "noun", 4, "A long slender rod; either end of an axis.", "the North Pole; a fishing pole"],
      ["poll", "noun", 3, "A survey of opinion; voting itself.", "an opinion poll"],
    ],
  },
  {
    id: "pray-prey", label: "pray / prey", kind: "exact",
    pronunciation: "P R EY1", respelling: "PRAY",
    note: "Address a deity against hunted animal. Predators prey; the hunted pray — the set is a whole food chain of faith.",
    members: [
      ["pray", "verb", 4, "Address a prayer; hope earnestly.", "pray for rain"],
      ["prey", "noun", 3, "An animal hunted by another; to hunt as a verb.", "bird of prey"],
    ],
  },
  {
    id: "principal-principle", label: "principal / principle", kind: "exact",
    pronunciation: "P R IH1 N S AH0 P AH0 L", respelling: "PRIN-suh-pul",
    note: "Head of school, main sum, or chief against a rule or belief. The principal is your pal is the school mnemonic; principle is the rule.",
    members: [
      ["principal", "noun", 3, "The head of a school; a sum of money; chief as an adjective.", "the school principal"],
      ["principle", "noun", 3, "A fundamental rule or belief.", "a matter of principle"],
    ],
  },
  {
    id: "profit-prophet", label: "profit / prophet", kind: "exact",
    pronunciation: "P R AA1 F AH0 T", respelling: "PROF-it",
    note: "Financial gain against one who speaks for a deity. No profit, no prophet is the pun the set hands to every sermon on money.",
    members: [
      ["profit", "noun", 4, "Financial gain; to benefit as a verb.", "turn a profit"],
      ["prophet", "noun", 3, "A person regarded as speaking for a god; a predictor.", "a false prophet"],
    ],
  },
  {
    id: "rain-reign-rein", label: "rain / reign / rein", kind: "exact",
    pronunciation: "R EY1 N", respelling: "RAYN",
    note: "Water from sky, a ruler's period, and the horse strap. Free rein, not free reign, is the idiom the swap breaks.",
    members: [
      ["rain", "noun", 5, "Water falling from clouds; to fall as rain as a verb.", "rain on the roof"],
      ["reign", "noun", 3, "The period of a monarch's rule; to rule as a verb.", "a long reign"],
      ["rein", "noun", 2, "A strap for guiding a horse; restraint in plural.", "take the reins"],
    ],
  },
  {
    id: "raise-rays-raze", label: "raise / rays / raze", kind: "exact",
    pronunciation: "R EY1 Z", respelling: "RAYZ",
    note: "Lift or increase, beams of light, and demolish completely. Raise and raze are opposite acts sharing one sound, which editors dread.",
    members: [
      ["raise", "verb", 5, "Lift up; increase; bring up a child.", "raise your voice"],
      ["rays", "noun", 3, "Beams of light or energy, plural of ray.", "rays of sun"],
      ["raze", "verb", 1, "Demolish completely, level to the ground.", "raze the building", "formal"],
    ],
  },
  {
    id: "read-reed", label: "read / reed", kind: "exact",
    pronunciation: "R IY1 D", respelling: "REED",
    note: "Present-tense reading against the waterside plant and instrument part. Past-tense read sounds like red and lives in the heteronym traps.",
    members: [
      ["read", "verb", 5, "Look at and understand written words, present tense here.", "read me a story", undefined, "Past-tense read sounds like red; only the present tense joins this set."],
      ["reed", "noun", 2, "A tall waterside grass; the vibrating part of a wind instrument.", "reeds by the river"],
    ],
  },
  {
    id: "ring-wring", label: "ring / wring", kind: "exact",
    pronunciation: "R IH1 NG", respelling: "RING",
    note: "Circle, jewellery, and bell sound against twist and squeeze. Wring keeps a silent w from a time it was pronounced.",
    members: [
      ["ring", "noun", 5, "A circular band; a bell sound; to sound as a verb.", "a wedding ring"],
      ["wring", "verb", 2, "Twist and squeeze to force out liquid.", "wring out the cloth"],
    ],
  },
  {
    id: "road-rode-rowed", label: "road / rode / rowed", kind: "exact",
    pronunciation: "R OW1 D", respelling: "ROHD",
    note: "Way for vehicles, past of ride, and past of row. Rode down the road is a sentence only spelling can untangle.",
    members: [
      ["road", "noun", 5, "A way prepared for vehicles.", "down the road"],
      ["rode", "verb", 4, "Past of ride.", "rode all night"],
      ["rowed", "verb", 2, "Past of row: propelled a boat with oars.", "rowed across the lake"],
    ],
  },
  {
    id: "role-roll", label: "role / roll", kind: "exact",
    pronunciation: "R OW1 L", respelling: "ROHL",
    note: "Part played against turn over, bread, and list. Actors roll with the role; bakers roll the roll.",
    members: [
      ["role", "noun", 4, "A part played by an actor; a function.", "play the role"],
      ["roll", "verb", 4, "Turn over and over; a bread portion or list as a noun.", "roll the dice; a bread roll"],
    ],
  },
  {
    id: "rose-rows", label: "rose / rows", kind: "exact",
    pronunciation: "R OW1 Z", respelling: "ROHZ",
    note: "Flower and past of rise against lines of things. Rows of roses is a garden the ear hears as one word twice.",
    members: [
      ["rose", "noun", 5, "A fragrant flower; past of rise as a verb.", "a red rose; the sun rose"],
      ["rows", "noun", 4, "Lines of people or things, plural of row.", "rows of seats"],
    ],
  },
  {
    id: "scene-seen", label: "scene / seen", kind: "exact",
    pronunciation: "S IY1 N", respelling: "SEEN",
    note: "Place or episode against past participle of see. The sc spelling is the stage; the plain spelling is the witness.",
    members: [
      ["scene", "noun", 4, "A place of action; a part of a play or film.", "make a scene"],
      ["seen", "verb", 5, "Past participle of see.", "seen it all before"],
    ],
  },
  {
    id: "seam-seem", label: "seam / seem", kind: "exact",
    pronunciation: "S IY1 M", respelling: "SEEM",
    note: "Stitched join against appear to be. Things seem seamless until the seam shows.",
    members: [
      ["seam", "noun", 3, "A line where two pieces are joined.", "bursting at the seams"],
      ["seem", "verb", 5, "Appear to be.", "seem to remember"],
    ],
  },
  {
    id: "sew-so-sow", label: "sew / so / sow", kind: "exact",
    pronunciation: "S OW1", respelling: "SOH",
    note: "Stitch, therefore-or-very, and scatter seed. Sow the pig sounds like cow and lives in the heteronym traps; only sow-the-seed joins here.",
    members: [
      ["sew", "verb", 3, "Join with needle and thread.", "sew a button on"],
      ["so", "adverb", 5, "To such a degree; therefore as a conjunction.", "so tired; so I left"],
      ["sow", "verb", 2, "Scatter seed for growing.", "sow the field", undefined, "Sow the pig sounds like cow; only the seed sense joins this set."],
    ],
  },
  {
    id: "shear-sheer", label: "shear / sheer", kind: "exact",
    pronunciation: "SH IH1 R", respelling: "SHEER",
    note: "Cut wool or hair against steep, transparent, or utter. Sheer cliffs and shear sheep differ by one vowel letter.",
    members: [
      ["shear", "verb", 2, "Cut the wool or hair from; break under sideways force.", "shear the sheep"],
      ["sheer", "adjective", 3, "Steep; transparent; complete and utter.", "sheer luck; a sheer drop"],
    ],
  },
  {
    id: "shoe-shoo", label: "shoe / shoo", kind: "exact",
    pronunciation: "SH UW1", respelling: "SHOO",
    note: "Footwear against drive away. Shoo the cat off the shoe is a domestic scene in one sound.",
    members: [
      ["shoe", "noun", 5, "A covering for the foot.", "tie your shoe"],
      ["shoo", "verb", 2, "Drive away with a cry or gesture.", "shoo the flies away"],
    ],
  },
  {
    id: "side-sighed", label: "side / sighed", kind: "exact",
    pronunciation: "S AY1 D", respelling: "SYDE",
    note: "Edge or team against past of sigh. She sighed by his side is romance the spelling has to carry alone.",
    members: [
      ["side", "noun", 5, "An edge, surface, or team in a contest.", "by my side"],
      ["sighed", "verb", 3, "Past of sigh: breathed out audibly with feeling.", "sighed and turned away"],
    ],
  },
  {
    id: "sighs-size", label: "sighs / size", kind: "exact",
    pronunciation: "S AY1 Z", respelling: "SYZE",
    note: "Audible breaths against dimensions. The gh spelling sighs; the z spelling measures.",
    members: [
      ["sighs", "noun", 3, "Audible breaths of feeling, plural of sigh.", "sighs in the dark"],
      ["size", "noun", 5, "Dimensions or magnitude.", "the size of it"],
    ],
  },
  {
    id: "slay-sleigh", label: "slay / sleigh", kind: "exact",
    pronunciation: "S L EY1", respelling: "SLAY",
    note: "Kill, and slang for triumph, against the snow vehicle. Slay in a sleigh is a Christmas song with an edge.",
    members: [
      ["slay", "verb", 3, "Kill violently; perform superbly in slang.", "slay the dragon; slay the stage", undefined, "The slang sense is praise; context decides whether anyone died."],
      ["sleigh", "noun", 2, "A vehicle on runners for snow.", "a one-horse sleigh"],
    ],
  },
  {
    id: "sole-soul", label: "sole / soul", kind: "exact",
    pronunciation: "S OW1 L", respelling: "SOHL",
    note: "Bottom of foot or shoe, the fish, and only, against the spirit. Soul music and sole survivors share the sound that matters most to singers.",
    members: [
      ["sole", "noun", 3, "The underside of a foot or shoe; a flatfish; only as an adjective.", "sole of my shoe; sole survivor"],
      ["soul", "noun", 5, "The spiritual part of a person; deep feeling in music.", "soul music; sell your soul"],
    ],
  },
  {
    id: "some-sum", label: "some / sum", kind: "exact",
    pronunciation: "S AH1 M", respelling: "SUM",
    note: "Unspecified amount against total. Some sum is the set describing a payment and its vagueness at once.",
    members: [
      ["some", "determiner", 5, "An unspecified amount or number.", "some day, some way"],
      ["sum", "noun", 3, "A total; an amount of money; an arithmetic problem.", "the sum of it all"],
    ],
  },
  {
    id: "stake-steak", label: "stake / steak", kind: "exact",
    pronunciation: "S T EY1 K", respelling: "STAYK",
    note: "Post, wager, and interest against a slice of meat. High stakes and high steaks are a casino and a steakhouse sharing a sign.",
    members: [
      ["stake", "noun", 3, "A pointed post; money wagered; an interest in something.", "high stakes; a stake in it"],
      ["steak", "noun", 4, "A thick slice of meat or fish.", "steak and eggs"],
    ],
  },
  {
    id: "stationary-stationery", label: "stationary / stationery", kind: "exact",
    pronunciation: "S T EY1 SH AH0 N EH0 R IY0", respelling: "STAY-shuh-neh-ree",
    note: "Not moving against writing paper. The e spelling is the envelope; the a spelling is the parked car.",
    members: [
      ["stationary", "adjective", 3, "Not moving; fixed in position.", "a stationary bike"],
      ["stationery", "noun", 2, "Writing paper and envelopes.", "hotel stationery"],
    ],
  },
  {
    id: "steal-steel", label: "steal / steel", kind: "exact",
    pronunciation: "S T IY1 L", respelling: "STEEL",
    note: "Take unlawfully against the metal. Hearts of steel get stolen in every genre; the ea spelling does the taking.",
    members: [
      ["steal", "verb", 4, "Take without permission or right.", "steal my heart"],
      ["steel", "noun", 4, "A hard alloy of iron and carbon.", "heart of steel"],
    ],
  },
  {
    id: "straight-strait", label: "straight / strait", kind: "exact",
    pronunciation: "S T R EY1 T", respelling: "STRAYT",
    note: "Unbent and direct against a narrow water passage, and difficulty in plural. Dire straits, not dire straights, is the phrase.",
    members: [
      ["straight", "adjective", 5, "Not bent or curved; direct; honest.", "straight talk; straight ahead"],
      ["strait", "noun", 2, "A narrow passage of water; difficulty, in plural.", "dire straits"],
    ],
  },
  {
    id: "suite-sweet", label: "suite / sweet", kind: "exact",
    pronunciation: "S W IY1 T", respelling: "SWEET",
    note: "Set of rooms or musical movements against sugary or kind. The French spelling keeps its ui; the taste keeps its ee.",
    members: [
      ["suite", "noun", 3, "A set of rooms; a set of musical pieces.", "a hotel suite"],
      ["sweet", "adjective", 5, "Tasting of sugar; kind or pleasing.", "sweet home; sweet of you"],
    ],
  },
  {
    id: "symbol-cymbal", label: "symbol / cymbal", kind: "exact",
    pronunciation: "S IH1 M B AH0 L", respelling: "SIM-bul",
    note: "Sign representing something against the percussion disc. Drummers crash cymbals; writers plant symbols.",
    members: [
      ["symbol", "noun", 4, "A mark or object representing something else.", "a symbol of hope"],
      ["cymbal", "noun", 2, "A concave brass plate struck for a ringing sound.", "crash the cymbal"],
    ],
  },
  {
    id: "taught-taut", label: "taught / taut", kind: "exact",
    pronunciation: "T AO1 T", respelling: "TAWT",
    note: "Past of teach against stretched tight. A taut rope and a taught lesson differ by the gh that teaching keeps.",
    members: [
      ["taught", "verb", 4, "Past of teach.", "taught me everything"],
      ["taut", "adjective", 2, "Stretched or pulled tight.", "a taut wire"],
    ],
  },
  {
    id: "team-teem", label: "team / teem", kind: "exact",
    pronunciation: "T IY1 M", respelling: "TEEM",
    note: "Group working together against be full of. Streets teem with teams on game day.",
    members: [
      ["team", "noun", 5, "A group working or playing together.", "the home team"],
      ["teem", "verb", 2, "Be full of, swarm with.", "teem with life"],
    ],
  },
  {
    id: "tear-tier", label: "tear / tier", kind: "exact",
    pronunciation: "T IH1 R", respelling: "TEER",
    note: "Drop from the eye against a level or row. Tear meaning rip sounds like tare and lives in the heteronym traps; only the eye sense joins here.",
    members: [
      ["tear", "noun", 4, "A drop of liquid from the eye.", "a tear rolled down", undefined, "Tear meaning rip sounds like tare; only the eye sense joins this set."],
      ["tier", "noun", 2, "A level or row in a structure or ranking.", "the top tier"],
    ],
  },
  {
    id: "threw-through", label: "threw / through", kind: "exact",
    pronunciation: "TH R UW1", respelling: "THROO",
    note: "Past of throw against from end to end. Threw it through the window is a sentence spelling alone can parse.",
    members: [
      ["threw", "verb", 4, "Past of throw.", "threw the ball"],
      ["through", "preposition", 5, "From one end or side to the other; by means of.", "through the night"],
    ],
  },
  {
    id: "throne-thrown", label: "throne / thrown", kind: "exact",
    pronunciation: "TH R OW1 N", respelling: "THROHN",
    note: "Ceremonial chair against past participle of throw. Thrown from the throne is a coup in one sound.",
    members: [
      ["throne", "noun", 3, "A ceremonial chair for a sovereign.", "heir to the throne"],
      ["thrown", "verb", 4, "Past participle of throw.", "thrown away"],
    ],
  },
  {
    id: "tide-tied", label: "tide / tied", kind: "exact",
    pronunciation: "T AY1 D", respelling: "TYDE",
    note: "Sea's rise and fall against past of tie, and level in a contest. Tied by the tide is a harbour and a scoreboard at once.",
    members: [
      ["tide", "noun", 3, "The regular rise and fall of the sea.", "the turning tide"],
      ["tied", "verb", 4, "Past of tie; level in score as an adjective.", "tied the knot; tied at halftime"],
    ],
  },
  {
    id: "toe-tow", label: "toe / tow", kind: "exact",
    pronunciation: "T OW1", respelling: "TOH",
    note: "Foot digit against pull behind. Tow trucks and stubbed toes share the sound; the w spelling does the pulling.",
    members: [
      ["toe", "noun", 4, "One of the digits of the foot.", "stubbed my toe"],
      ["tow", "verb", 3, "Pull a vehicle or boat behind.", "tow the car home"],
    ],
  },
  {
    id: "told-tolled", label: "told / tolled", kind: "exact",
    pronunciation: "T OW1 L D", respelling: "TOHLD",
    note: "Past of tell against rang slowly or charged a toll. Bells tolled what the story told.",
    members: [
      ["told", "verb", 5, "Past of tell.", "told you so"],
      ["tolled", "verb", 1, "Past of toll: rang slowly, or charged for passage.", "the bell tolled", "literary"],
    ],
  },
  {
    id: "vain-vane-vein", label: "vain / vane / vein", kind: "exact",
    pronunciation: "V EY1 N", respelling: "VAYN",
    note: "Conceited or futile, weather blade, and blood vessel. In vain, weather vane, and in my veins are three phrases one sound carries.",
    members: [
      ["vain", "adjective", 3, "Conceited; futile, without result.", "in vain; so vain"],
      ["vane", "noun", 1, "A blade showing wind direction.", "a weather vane"],
      ["vein", "noun", 3, "A vessel carrying blood toward the heart; a streak of ore.", "blood in my veins"],
    ],
  },
  {
    id: "vale-veil", label: "vale / veil", kind: "exact",
    pronunciation: "V EY1 L", respelling: "VAYL",
    note: "Valley, mostly poetic, against face covering. The veil of the vale is scenery and bridal wear in one breath.",
    members: [
      ["vale", "noun", 1, "A valley, in poetic use.", "the vale of tears", "literary"],
      ["veil", "noun", 3, "A covering for the face; a thing that conceals.", "lift the veil"],
    ],
  },
  {
    id: "vice-vise", label: "vice / vise", kind: "exact",
    pronunciation: "V AY1 S", respelling: "VYSE",
    note: "Immoral habit against the clamping tool. In British spelling the tool is also vice, which makes the set a spelling-border case.",
    members: [
      ["vice", "noun", 3, "Immoral or wicked behaviour; a bad habit.", "a den of vice"],
      ["vise", "noun", 1, "A tool with jaws for holding work firmly, American spelling.", "clamped in a vise", "technical"],
    ],
  },
  {
    id: "waist-waste", label: "waist / waste", kind: "exact",
    pronunciation: "W EY1 S T", respelling: "WAYST",
    note: "Middle of the body against squander or refuse. Waste not, waist not is a diet slogan the set wrote itself.",
    members: [
      ["waist", "noun", 4, "The part of the body between ribs and hips.", "arms around my waist"],
      ["waste", "verb", 4, "Use carelessly or to no purpose; refuse as a noun.", "waste of time"],
    ],
  },
  {
    id: "wait-weight", label: "wait / weight", kind: "exact",
    pronunciation: "W EY1 T", respelling: "WAYT",
    note: "Stay in expectation against heaviness. The gh spelling carries the load; the plain spelling carries the patience.",
    members: [
      ["wait", "verb", 5, "Stay where one is until something happens.", "wait for me"],
      ["weight", "noun", 5, "How heavy something is; a burden.", "weight of the world"],
    ],
  },
  {
    id: "waive-wave", label: "waive / wave", kind: "exact",
    pronunciation: "W EY1 V", respelling: "WAYV",
    note: "Give up a right against moving hand or water swell. Courts waive; crowds wave; the i spelling surrenders.",
    members: [
      ["waive", "verb", 2, "Refrain from insisting on a right or claim.", "waive the fee"],
      ["wave", "noun", 5, "A swell of water; a hand gesture; to gesture as a verb.", "wave goodbye; ocean wave"],
    ],
  },
  {
    id: "war-wore", label: "war / wore", kind: "exact",
    pronunciation: "W AO1 R", respelling: "WOR",
    note: "Armed conflict against past of wear. What she wore to the war is a headline only spelling can dress.",
    members: [
      ["war", "noun", 5, "Armed conflict between groups or nations.", "war and peace"],
      ["wore", "verb", 4, "Past of wear.", "wore the black dress"],
    ],
  },
  {
    id: "way-weigh-whey", label: "way / weigh / whey", kind: "exact",
    pronunciation: "W EY1", respelling: "WAY",
    note: "Path or manner, measure heaviness, and the liquid from curdled milk. No whey is the cheese pun; no way is the exclamation.",
    members: [
      ["way", "noun", 5, "A path, method, or manner.", "find a way"],
      ["weigh", "verb", 4, "Measure how heavy something is; consider carefully.", "weigh the cost"],
      ["whey", "noun", 1, "The watery liquid left when milk curdles.", "curds and whey"],
    ],
  },
  {
    id: "wood-would", label: "wood / would", kind: "exact",
    pronunciation: "W UH1 D", respelling: "WUD",
    note: "Timber and forest against the modal of willingness and habit. Would in the woods is a tongue-twister the modal wins.",
    members: [
      ["wood", "noun", 5, "The hard material of trees; a small forest.", "knock on wood"],
      ["would", "verb", 5, "Modal: willingness, habit, or conditional outcome.", "would you stay?"],
    ],
  },
  {
    id: "yoke-yolk", label: "yoke / yolk", kind: "exact",
    pronunciation: "Y OW1 K", respelling: "YOHK",
    note: "Wooden crossbar for oxen, and burden, against the yellow centre of an egg. The l in yolk is silent in the reference accent, sounded by some speakers.",
    members: [
      ["yoke", "noun", 2, "A crossbar joining draft animals; a burden or bond.", "under the yoke"],
      ["yolk", "noun", 2, "The yellow centre of an egg.", "egg yolk"],
    ],
  },
  {
    id: "days-daze", label: "days / daze", kind: "exact",
    pronunciation: "D EY1 Z", respelling: "DAYZ",
    note: "Plural of day against stunned confusion. Days in a daze is a tour diary in four words.",
    members: [
      ["days", "noun", 5, "Plural of day; a period of time.", "the old days"],
      ["daze", "noun", 2, "A state of stunned confusion; to stun as a verb.", "in a daze"],
    ],
  },
  {
    id: "doe-dough", label: "doe / dough", kind: "exact",
    pronunciation: "D OW1", respelling: "DOH",
    note: "Female deer against flour mixture, and slang money. The gh spelling bakes; the plain spelling grazes.",
    members: [
      ["doe", "noun", 2, "A female deer or rabbit.", "a doe in the clearing"],
      ["dough", "noun", 3, "Flour mixture for baking; money in slang.", "pizza dough"],
    ],
  },
  {
    id: "ewe-yew-you", label: "ewe / yew / you", kind: "exact",
    pronunciation: "Y UW1", respelling: "YOO",
    note: "Female sheep, evergreen tree, and the second person. Three spellings, and the pronoun is the one every love song is actually about.",
    members: [
      ["ewe", "noun", 1, "A female sheep.", "a ewe and her lamb"],
      ["yew", "noun", 1, "An evergreen tree with red berries.", "under the yew tree"],
      ["you", "pronoun", 5, "The person or people addressed.", "you and me"],
    ],
  },
  {
    id: "guessed-guest", label: "guessed / guest", kind: "exact",
    pronunciation: "G EH1 S T", respelling: "GEST",
    note: "Past of guess against invited visitor. Guessed the guest is a dinner-party mystery in one sound.",
    members: [
      ["guessed", "verb", 4, "Past of guess: estimated without certainty.", "guessed right"],
      ["guest", "noun", 4, "A person invited to visit or stay.", "guest of honour"],
    ],
  },
  {
    id: "hail-hale", label: "hail / hale", kind: "exact",
    pronunciation: "HH EY1 L", respelling: "HAYL",
    note: "Ice pellets and greet-or-summon against healthy, in hale and hearty. The ai spelling falls from the sky and calls the cab.",
    members: [
      ["hail", "noun", 3, "Frozen rain pellets; to greet or summon as a verb.", "hail a cab; hail storm"],
      ["hale", "adjective", 1, "Strong and healthy, mostly in hale and hearty.", "hale and hearty", "literary"],
    ],
  },
  {
    id: "hall-haul", label: "hall / haul", kind: "exact",
    pronunciation: "HH AO1 L", respelling: "HAWL",
    note: "Large room or corridor against pull with effort, and the amount taken. A haul down the hall is moving day in one sound.",
    members: [
      ["hall", "noun", 5, "A large room; a corridor.", "down the hall"],
      ["haul", "verb", 3, "Pull or drag with effort; an amount obtained as a noun.", "haul the load"],
    ],
  },
  {
    id: "hangar-hanger", label: "hangar / hanger", kind: "exact",
    pronunciation: "HH AE1 NG ER0", respelling: "HANG-er",
    note: "Aircraft shed against clothes hanger. The a spelling houses planes; the e spelling houses shirts.",
    members: [
      ["hangar", "noun", 2, "A large building for housing aircraft.", "back to the hangar"],
      ["hanger", "noun", 3, "A device for hanging clothes.", "a coat hanger"],
    ],
  },
  {
    id: "hay-hey", label: "hay / hey", kind: "exact",
    pronunciation: "HH EY1", respelling: "HAY",
    note: "Dried grass for fodder against the greeting or protest. Hey in the hay is a farmyard shout.",
    members: [
      ["hay", "noun", 3, "Grass cut and dried for animal feed.", "make hay while the sun shines"],
      ["hey", "interjection", 5, "A greeting, or a call for attention.", "hey, listen"],
    ],
  },
  {
    id: "hoard-horde", label: "hoard / horde", kind: "exact",
    pronunciation: "HH AO1 R D", respelling: "HORD",
    note: "Stored treasure against a large crowd. Dragons hoard; hordes descend; the a spelling keeps the gold.",
    members: [
      ["hoard", "noun", 2, "A stored supply of money or treasure; to store as a verb.", "a dragon's hoard"],
      ["horde", "noun", 2, "A large group of people, often unruly.", "a horde of fans"],
    ],
  },
  {
    id: "holy-wholly", label: "holy / wholly", kind: "exact",
    pronunciation: "HH OW1 L IY0", respelling: "HOH-lee",
    note: "Sacred against completely. Holy wholly is a sermon and an adverb sharing one sound.",
    members: [
      ["holy", "adjective", 4, "Sacred, dedicated to a deity.", "holy ground"],
      ["wholly", "adverb", 2, "Completely, entirely.", "wholly unprepared", "formal"],
    ],
  },
  {
    id: "incite-insight", label: "incite / insight", kind: "exact",
    pronunciation: "IH1 N S AY2 T", respelling: "IN-syte",
    note: "Stir up unlawful action against deep understanding. The gh spelling sees clearly; the plain spelling starts trouble.",
    members: [
      ["incite", "verb", 2, "Encourage or stir up violent or unlawful behaviour.", "incite a riot"],
      ["insight", "noun", 3, "Deep, clear understanding of something.", "a flash of insight"],
    ],
  },
  {
    id: "jam-jamb", label: "jam / jamb", kind: "exact",
    pronunciation: "JH AE1 M", respelling: "JAM",
    note: "Fruit preserve, blockage, and musical improvisation against a door frame. The b in jamb is silent and structural.",
    members: [
      ["jam", "noun", 4, "Fruit preserve; a blockage; an informal music session.", "traffic jam; jam session"],
      ["jamb", "noun", 1, "The side post of a door or window frame.", "the door jamb", "technical"],
    ],
  },
  {
    id: "jeans-genes", label: "jeans / genes", kind: "exact",
    pronunciation: "JH IY1 N Z", respelling: "JEENZ",
    note: "Denim trousers against units of heredity. In my jeans and in my genes are both inheritances of a kind.",
    members: [
      ["jeans", "noun", 5, "Trousers made of denim.", "blue jeans"],
      ["genes", "noun", 3, "Units of heredity passed from parents to offspring.", "in my genes"],
    ],
  },
  {
    id: "kernel-colonel", label: "kernel / colonel", kind: "exact",
    pronunciation: "K ER1 N AH0 L", respelling: "KUR-nul",
    note: "Seed core against senior army officer. Colonel keeps a spelling from another language's pronunciation, which is why nobody sounds it out correctly.",
    members: [
      ["kernel", "noun", 2, "The soft inner part of a seed or nut; a core.", "a kernel of truth"],
      ["colonel", "noun", 2, "A senior military officer, below general.", "the colonel's orders"],
    ],
  },
  {
    id: "leak-leek", label: "leak / leek", kind: "exact",
    pronunciation: "L IY1 K", respelling: "LEEK",
    note: "Escape of liquid or secrets against the onion-like vegetable. Take a leak is slang; take a leek is soup.",
    members: [
      ["leak", "noun", 4, "An unintended escape of liquid, gas, or information.", "a leak in the roof"],
      ["leek", "noun", 2, "A vegetable related to the onion, with a long white stem.", "leek soup"],
    ],
  },
  {
    id: "liar-lyre", label: "liar / lyre", kind: "exact",
    pronunciation: "L AY1 ER0", respelling: "LY-er",
    note: "One who lies against the ancient stringed instrument. The liar with a lyre is every folk singer accused by a heckler.",
    members: [
      ["liar", "noun", 4, "A person who tells lies.", "call me a liar"],
      ["lyre", "noun", 1, "An ancient U-shaped stringed instrument.", "strum the lyre", "literary"],
    ],
  },
  {
    id: "links-lynx", label: "links / lynx", kind: "exact",
    pronunciation: "L IH1 NG K S", respelling: "LINGKS",
    note: "Connections, golf course, and sausage portions against the wild cat. The x spelling has the claws.",
    members: [
      ["links", "noun", 3, "Connections; a golf course; plural of link.", "the missing links; golf links"],
      ["lynx", "noun", 1, "A wild cat with tufted ears and a short tail.", "a lynx in the snow"],
    ],
  },
  {
    id: "might-mite", label: "might / mite", kind: "exact",
    pronunciation: "M AY1 T", respelling: "MYTE",
    note: "Power and possibility against a tiny arachnid, and a small amount. Might makes right; mites make dust.",
    members: [
      ["might", "noun", 4, "Great power or strength; possibility as a modal verb.", "with all my might; might rain"],
      ["mite", "noun", 1, "A tiny arachnid; a very small amount.", "dust mites"],
    ],
  },
  {
    id: "moat-mote", label: "moat / mote", kind: "exact",
    pronunciation: "M OW1 T", respelling: "MOHT",
    note: "Defensive ditch of water against a speck of dust. Castles keep moats; sunbeams show motes.",
    members: [
      ["moat", "noun", 2, "A deep ditch, often filled with water, around a castle.", "cross the moat"],
      ["mote", "noun", 1, "A tiny particle, especially of dust.", "a mote in the eye", "literary"],
    ],
  },
  {
    id: "past-passed", label: "past / passed", kind: "exact",
    pronunciation: "P AE1 S T", respelling: "PAST",
    note: "Time gone by and beyond, against past of pass. Passed away and past away are the swap obituaries dread.",
    members: [
      ["past", "noun", 5, "Time gone by; beyond as a preposition; former as an adjective.", "in the past; half past nine"],
      ["passed", "verb", 4, "Past of pass: went by, succeeded, handed over.", "passed the test; passed away"],
    ],
  },
  {
    id: "pore-pour", label: "pore / pour", kind: "exact",
    pronunciation: "P AO1 R", respelling: "POR",
    note: "Tiny opening, and study closely, against flow or serve liquid. Pour over the pages is a pun; pore over them is the idiom. Poor joins this sound only in some accents and sits in the dialect sets.",
    members: [
      ["pore", "noun", 2, "A tiny opening in skin or material; to study closely as a verb.", "pore over the letter"],
      ["pour", "verb", 4, "Flow or cause to flow in a stream.", "pour the coffee"],
    ],
  },
  // -- Dialect-dependent sets: one sound only where a merger holds. --
  {
    id: "cot-caught", label: "cot / caught", kind: "dialect-dependent",
    pronunciation: "K AA1 T", respelling: "KOT",
    note: "The cot-caught merger: much of North America pronounces both with one vowel, while the Northeast, the South, and Britain keep caught rounder. A pun on the pair is silent where the merger has not happened.",
    members: [
      ["cot", "noun", 3, "A narrow bed; a baby's crib in British use.", "sleep on a cot"],
      ["caught", "verb", 5, "Past of catch.", "caught in the act"],
    ],
  },
  {
    id: "pin-pen", label: "pin / pen", kind: "dialect-dependent",
    pronunciation: "P IH1 N", respelling: "PIN",
    note: "The pin-pen merger before nasal consonants, widespread in the American South: pin and pen share a vowel there and stay distinct elsewhere. Dictation tests exploit exactly this split.",
    members: [
      ["pin", "noun", 4, "A thin pointed fastener; to fasten as a verb.", "pin it to the board"],
      ["pen", "noun", 5, "An instrument for writing with ink; an enclosure for animals.", "pen and paper"],
    ],
  },
  {
    id: "merry-marry-mary", label: "merry / marry / Mary", kind: "dialect-dependent",
    pronunciation: "M EH1 R IY0", respelling: "MEH-ree",
    note: "The merry-marry-Mary merger: most North American speakers use one vowel for all three, while many British and some American speakers keep two or three distinct. Names keep their spelling regardless.",
    members: [
      ["merry", "adjective", 3, "Cheerful and lively.", "merry and bright"],
      ["marry", "verb", 4, "Join in marriage.", "marry me"],
      ["mary", "noun", 4, "A woman's name; the Virgin Mary in religious use.", "Mary had a little lamb", undefined, "A proper name, stored lowercase; prose capitalises it."],
    ],
  },
  {
    id: "horse-hoarse", label: "horse / hoarse", kind: "dialect-dependent",
    pronunciation: "HH AO1 R S", respelling: "HORS",
    note: "The horse-hoarse merger: many North American speakers no longer distinguish the animal from the rough voice, while others keep hoarse with a distinct vowel. Singers lose their voice either way.",
    members: [
      ["horse", "noun", 5, "A large hoofed mammal kept for riding and work.", "ride a horse"],
      ["hoarse", "adjective", 2, "Rough and harsh in voice.", "hoarse from shouting"],
    ],
  },
  {
    id: "wine-whine", label: "wine / whine", kind: "dialect-dependent",
    pronunciation: "W AY1 N", respelling: "WYNE",
    note: "The wine-whine merger: most speakers now pronounce wh as plain w, so the drink and the complaint merge. Speakers who keep the breathy wh keep the pair apart.",
    members: [
      ["wine", "noun", 4, "Alcoholic drink made from grapes.", "red wine"],
      ["whine", "verb", 3, "Complain in a high, plaintive voice; a long high sound as a noun.", "whine about the weather"],
    ],
  },
  {
    id: "witch-which", label: "witch / which", kind: "dialect-dependent",
    pronunciation: "W IH1 CH", respelling: "WICH",
    note: "The same wine-whine merger in a question word: which and witch merge wherever wh is plain w, which is most places now. Halloween copy relies on it.",
    members: [
      ["witch", "noun", 3, "A person, traditionally a woman, practising magic.", "a witch in the woods"],
      ["which", "determiner", 5, "Asking for a choice between alternatives.", "which one is yours?"],
    ],
  },
  {
    id: "weather-whether", label: "weather / whether", kind: "dialect-dependent",
    pronunciation: "W EH1 DH ER0", respelling: "WEH-ther",
    note: "Rain and shine against the if-word. The pair merges wherever wh is plain w; careful speakers who keep the breathy wh keep forecast and condition apart.",
    members: [
      ["weather", "noun", 5, "The state of the atmosphere: rain, wind, sun.", "weather turning cold"],
      ["whether", "conjunction", 4, "Expressing a doubt or choice between alternatives.", "whether you like it or not"],
    ],
  },
  {
    id: "new-knew", label: "new / knew", kind: "dialect-dependent",
    pronunciation: "N UW1", respelling: "NOO",
    note: "Fresh against past of know. American speech usually drops the y-glide after n, merging the pair; British new keeps the glide (nyoo) and stays distinct from knew.",
    members: [
      ["new", "adjective", 5, "Recently made, arrived, or encountered.", "a new beginning"],
      ["knew", "verb", 5, "Past of know.", "knew it all along"],
    ],
  },
  {
    id: "dew-due-do", label: "dew / due / do", kind: "dialect-dependent",
    pronunciation: "D UW1", respelling: "DOO",
    note: "Morning moisture, owed or expected, and the workhorse verb. Where the y-glide after d drops, all three merge; where dew and due keep it (dyoo), do stands alone.",
    members: [
      ["dew", "noun", 2, "Tiny drops of water condensing on cool surfaces at night.", "dew on the grass"],
      ["due", "adjective", 4, "Owed, expected, or scheduled; a rightful share as a noun.", "rent is due; give credit its due"],
      ["do", "verb", 5, "Perform an action; the auxiliary of questions and emphasis.", "do the right thing"],
    ],
  },
  {
    id: "root-route", label: "root / route", kind: "dialect-dependent",
    pronunciation: "R UW1 T", respelling: "ROOT",
    note: "Plant part and origin against way or course. Route is pronounced root by many speakers and rowt by others, especially for highways; the pun travels only with the first group.",
    members: [
      ["root", "noun", 4, "The underground part of a plant; an origin or cause.", "root of the problem"],
      ["route", "noun", 4, "A way or course taken to get somewhere.", "the long route home", undefined, "Route also sounds like rowt for many speakers; the set holds only for root-pronouncers."],
    ],
  },
  {
    id: "poor-pour-pore", label: "poor / pour / pore", kind: "dialect-dependent",
    pronunciation: "P AO1 R", respelling: "POR",
    note: "Having little money joins pour and pore where poor loses its older vowel and merges with them, as in much of North America. Elsewhere poor keeps a distinct sound and the trio splits.",
    members: [
      ["poor", "adjective", 5, "Having little money; of low quality; deserving pity.", "poor and proud"],
      ["pour", "verb", 4, "Flow or cause to flow in a stream.", "pour the coffee"],
      ["pore", "noun", 2, "A tiny opening in skin or material; to study closely as a verb.", "pore over the letter"],
    ],
  },
  {
    id: "or-awe", label: "or / awe", kind: "dialect-dependent",
    pronunciation: "AO1 R", respelling: "OR",
    note: "The non-rhotic merger: where r after a vowel is not pronounced, or and awe are one sound, as in much of Britain and parts of the American East and South. Rhotic speakers keep the r and the pair apart. Or also sits in the exact or/ore/oar set.",
    members: [
      ["or", "conjunction", 5, "Introducing an alternative.", "this or that"],
      ["awe", "noun", 3, "Reverent wonder mixed with fear.", "stand in awe"],
    ],
  },
  {
    id: "caught-court", label: "caught / court", kind: "dialect-dependent",
    pronunciation: "K AO1 R T", respelling: "KORT",
    note: "Past of catch against tribunal or royal household. Non-rhotic speakers merge the pair; rhotic speakers pronounce the r in court and keep them apart. Caught also sits in the cot/caught set.",
    members: [
      ["caught", "verb", 5, "Past of catch.", "caught in the act"],
      ["court", "noun", 4, "A tribunal of law; a sovereign's household; a sports ground.", "see you in court"],
    ],
  },
  {
    id: "soar-sore-saw", label: "soar / sore / saw", kind: "dialect-dependent",
    pronunciation: "S AO1 R", respelling: "SOR",
    note: "Fly high, painful, and past of see or cutting tool. Soar and sore merge broadly; saw joins them only where r after a vowel drops, so the trio is a non-rhotic set.",
    members: [
      ["soar", "verb", 3, "Fly or rise high in the air.", "soar above the clouds"],
      ["sore", "adjective", 4, "Painful or aching; angry in slang use.", "sore muscles"],
      ["saw", "verb", 5, "Past of see; a toothed cutting tool as a noun.", "saw it coming; a hand saw"],
    ],
  },
  {
    id: "don-dawn", label: "don / dawn", kind: "dialect-dependent",
    pronunciation: "D AA1 N", respelling: "DON",
    note: "Put on clothing, a crime boss, or a university teacher, against daybreak. The cot-caught merger joins the pair wherever caught and cot share a vowel.",
    members: [
      ["don", "verb", 2, "Put on an item of clothing; a boss or teacher as a noun.", "don a disguise"],
      ["dawn", "noun", 4, "The first light of day; a beginning.", "dawn is breaking"],
    ],
  },
  {
    id: "full-fool", label: "full / fool", kind: "dialect-dependent",
    pronunciation: "F UH1 L", respelling: "FUL",
    note: "A trap disguised as a set: full and fool stay distinct in most accents, merging only in some varieties before l. Listed as dialect-dependent so the table warns instead of promising the pun.",
    members: [
      ["full", "adjective", 5, "Containing as much as possible; complete.", "full moon, full heart"],
      ["fool", "noun", 4, "A person who acts unwisely; to trick as a verb.", "fool me once"],
    ],
  },
  // -- Near sets: sound-alikes that careful speech keeps apart. --
  {
    id: "affect-effect", label: "affect / effect", kind: "near",
    pronunciation: "AH0 F EH1 K T", respelling: "uh-FEKT",
    note: "Near, not identical: affect usually starts with a reduced uh, effect with a clearer eh, and fast speech erases the difference. Grammar splits them too: affect is mostly the verb, effect mostly the noun.",
    members: [
      ["affect", "verb", 4, "Have an influence on; pretend in a rarer sense.", "affect the outcome"],
      ["effect", "noun", 4, "A result or consequence; to bring about as a verb.", "the effect on me"],
    ],
  },
  {
    id: "accept-except", label: "accept / except", kind: "near",
    pronunciation: "AE0 K S EH1 P T", respelling: "ak-SEPT",
    note: "Near, not identical: accept opens with a fuller a, except with a reduced vowel, and the spellings swap their second letter. Take in against leave out — opposite acts, near-identical sound.",
    members: [
      ["accept", "verb", 4, "Consent to receive or undertake.", "accept the apology"],
      ["except", "preposition", 4, "Not including; other than.", "everyone except me"],
    ],
  },
  {
    id: "than-then", label: "than / then", kind: "near",
    pronunciation: "DH AE1 N", respelling: "THAN",
    note: "Near, not identical: than carries the a vowel, then the e, and unstressed than reduces toward then in fast speech. Comparison against time order — better then than never is the swap in the wild.",
    members: [
      ["than", "conjunction", 5, "Introducing the second part of a comparison.", "better than before"],
      ["then", "adverb", 5, "At that time; next in sequence.", "then we left"],
    ],
  },
  {
    id: "lose-loose", label: "lose / loose", kind: "near",
    pronunciation: "L UW1 Z", respelling: "LOOZ",
    note: "Near, not identical: lose ends in a voiced z, loose in a hissed s, and the doubled o invites the swap. Misplace against not tight — lose the loose change is the set in one phrase.",
    members: [
      ["lose", "verb", 5, "Be deprived of; fail to win or find.", "lose your way"],
      ["loose", "adjective", 4, "Not firmly fixed; free from restraint.", "loose change, loose ends"],
    ],
  },
  {
    id: "quiet-quite", label: "quiet / quite", kind: "near",
    pronunciation: "K W AY1 AH0 T", respelling: "KWY-ut",
    note: "Near, not identical: quiet has two syllables, quite one, and the spellings transpose their last letters. Silence against degree — quite quiet is the phrase that tests both.",
    members: [
      ["quiet", "adjective", 5, "Making little or no noise; calm.", "quiet night"],
      ["quite", "adverb", 4, "To a considerable degree; completely in some uses.", "quite sure"],
    ],
  },
  {
    id: "angel-angle", label: "angel / angle", kind: "near",
    pronunciation: "EY1 N JH AH0 L", respelling: "AYN-jul",
    note: "Near in spelling more than sound: angel opens with ay, angle with a short a and a hard g. The transposed letters make it a typing trap; the sounds stay apart in careful speech.",
    members: [
      ["angel", "noun", 4, "A spiritual messenger; a kind or beautiful person.", "guardian angel"],
      ["angle", "noun", 4, "The space between two meeting lines; a viewpoint.", "every angle"],
    ],
  },
  {
    id: "desert-dessert", label: "desert / dessert", kind: "near",
    pronunciation: "D EH1 Z ER0 T", respelling: "DEZ-ert",
    note: "Near, not identical: the dry land stresses the first syllable, the sweet course the second, and dessert doubles the s. Desert the verb (abandon) stresses like dessert and lives in the heteronym traps.",
    members: [
      ["desert", "noun", 3, "A dry, barren area of land, stressed on the first syllable here.", "cross the desert", undefined, "Desert meaning abandon stresses the second syllable; only the land sense is listed here."],
      ["dessert", "noun", 4, "The sweet course at the end of a meal.", "save room for dessert"],
    ],
  },
  {
    id: "breath-breathe", label: "breath / breathe", kind: "near",
    pronunciation: "B R EH1 TH", respelling: "BRETH",
    note: "Near, not identical: breath ends in a hissed th, breathe in a voiced one, and the final e is the only spelling witness. Noun against verb — take a breath, breathe out.",
    members: [
      ["breath", "noun", 5, "Air taken into or expelled from the lungs.", "catch my breath"],
      ["breathe", "verb", 4, "Take air into and expel it from the lungs.", "breathe in, breathe out"],
    ],
  },
  {
    id: "advice-advise", label: "advice / advise", kind: "near",
    pronunciation: "AE0 D V AY1 S", respelling: "ad-VYSE",
    note: "Near, not identical: advice ends in a hissed s, advise in a voiced z. Noun against verb, the breath/breathe pattern in office dress.",
    members: [
      ["advice", "noun", 4, "Guidance or recommendations offered.", "take my advice"],
      ["advise", "verb", 3, "Offer guidance or recommendations.", "advise caution"],
    ],
  },
  {
    id: "device-devise", label: "device / devise", kind: "near",
    pronunciation: "D IH0 V AY1 S", respelling: "di-VYSE",
    note: "Near, not identical: device ends in s, devise in z. Gadget against invent a plan — the advice/advise pattern again.",
    members: [
      ["device", "noun", 4, "A thing made for a particular purpose; a gadget.", "a tracking device"],
      ["devise", "verb", 2, "Plan or invent by careful thought.", "devise a plan"],
    ],
  },
  {
    id: "allusion-illusion", label: "allusion / illusion", kind: "near",
    pronunciation: "AH0 L UW1 ZH AH0 N", respelling: "uh-LOO-zhun",
    note: "Near, not identical: allusion opens with a reduced uh, illusion with a short i, and fast speech blurs them. Indirect reference against false perception — writers need both and swap them often.",
    members: [
      ["allusion", "noun", 2, "An indirect or passing reference.", "an allusion to the old song"],
      ["illusion", "noun", 3, "A false idea or deceptive appearance.", "an optical illusion"],
    ],
  },
  {
    id: "eminent-imminent", label: "eminent / imminent", kind: "near",
    pronunciation: "EH1 M AH0 N AH0 N T", respelling: "EM-uh-nunt",
    note: "Near, not identical: eminent opens with e, imminent with i, and unstressed vowels blur the rest. Distinguished against about to happen — an eminent arrival and an imminent one are different news.",
    members: [
      ["eminent", "adjective", 2, "Famous and respected within a field.", "an eminent surgeon", "formal"],
      ["imminent", "adjective", 2, "About to happen.", "imminent danger", "formal"],
    ],
  },
  {
    id: "precede-proceed", label: "precede / proceed", kind: "near",
    pronunciation: "P R IH0 S IY1 D", respelling: "pri-SEED",
    note: "Near, not identical: precede opens with a short i, proceed with a long o, and both stress the second syllable. Come before against go forward — order words that sound like one.",
    members: [
      ["precede", "verb", 2, "Come before in time or order.", "precede the announcement"],
      ["proceed", "verb", 3, "Begin or continue a course of action.", "proceed with caution"],
    ],
  },
  {
    id: "personal-personnel", label: "personal / personnel", kind: "near",
    pronunciation: "P ER1 S AH0 N AH0 L", respelling: "PUR-suh-nul",
    note: "Near, not identical: personal stresses the first syllable, personnel the last, and the doubled n marks the staff. Private against employees — human resources owns the trap.",
    members: [
      ["personal", "adjective", 5, "Belonging to or affecting a particular person; private.", "personal space"],
      ["personnel", "noun", 2, "People employed in an organisation; the department managing them.", "personnel department", "formal"],
    ],
  },
];

function buildBuiltInSets(): HomophoneSet[] {
  return SET_SPECS.map((spec) => ({
    id: spec.id,
    label: spec.label,
    kind: spec.kind,
    pronunciation: spec.pronunciation,
    respelling: spec.respelling,
    note: spec.note,
    source: "built-in" as const,
    members: spec.members.map(
      ([term, pos, commonness, gloss, example, register, caution]) => ({
        term: normalizeHomophoneTerm(term),
        pos,
        commonness,
        gloss,
        example,
        register: register ?? "neutral",
        ...(caution ? { caution } : {}),
        source: "built-in" as const,
      }),
    ),
  }));
}

/** Built-in same-sound sets, canonical authored order. */
export const HOMOPHONE_SETS: readonly HomophoneSet[] = Object.freeze(
  buildBuiltInSets(),
);

// ---------------------------------------------------------------------------
// Heteronym traps: same spelling, different sound (not homophones)
// ---------------------------------------------------------------------------

export interface HeteronymReading {
  /** ARPABET for this reading of the spelling. */
  pronunciation: string;
  respelling: string;
  pos: HomophonePos;
  gloss: string;
}

export interface HeteronymTrap {
  term: string;
  readings: readonly HeteronymReading[];
  /** What decides between the readings, in original wording. */
  note: string;
}

/**
 * Same spelling, two sounds — the homophone's mirror image.
 * Several members of the sets above (read, lead, tear, bass,
 * sow, desert) join their set in only one reading; this table
 * names the other reading so a swap check can warn about it.
 */
export const HETERONYM_TRAPS: readonly HeteronymTrap[] = [
  { term: "read", readings: [
    { pronunciation: "R IY1 D", respelling: "REED", pos: "verb", gloss: "Look at and understand written words, present tense." },
    { pronunciation: "R EH1 D", respelling: "RED", pos: "verb", gloss: "Past tense and participle of the same verb." },
  ], note: "Tense decides: present read joins reed, past read sounds like red. A line's time frame, not its spelling, picks the sound." },
  { term: "lead", readings: [
    { pronunciation: "L IY1 D", respelling: "LEED", pos: "verb", gloss: "Guide, be in charge, or be ahead." },
    { pronunciation: "L EH1 D", respelling: "LED", pos: "noun", gloss: "A heavy soft metal; pencil graphite." },
  ], note: "Only the metal joins led. Lead the verb sounds like leed, so a lead singer and a lead pipe are different sounds in one spelling." },
  { term: "wind", readings: [
    { pronunciation: "W IH1 N D", respelling: "WIND", pos: "noun", gloss: "Moving air." },
    { pronunciation: "W AY1 N D", respelling: "WYND", pos: "verb", gloss: "Turn, twist, or follow a twisting course." },
  ], note: "The noun rhymes with pinned, the verb with find. Wind the clock and feel the wind cannot share a rhyme." },
  { term: "tear", readings: [
    { pronunciation: "T IH1 R", respelling: "TEER", pos: "noun", gloss: "A drop of liquid from the eye." },
    { pronunciation: "T EH1 R", respelling: "TAIR", pos: "verb", gloss: "Rip or pull apart." },
  ], note: "Only the eye sense joins tier. Tear meaning rip rhymes with care, so a torn page and a tear-stained page sound nothing alike." },
  { term: "bass", readings: [
    { pronunciation: "B EY1 S", respelling: "BAYS", pos: "noun", gloss: "The lowest musical range or instrument." },
    { pronunciation: "B AE1 S", respelling: "BASS", pos: "noun", gloss: "A freshwater fish." },
  ], note: "Only the music sense joins base. The fish rhymes with pass; a bass player and a bass fisherman pronounce their catch differently." },
  { term: "sow", readings: [
    { pronunciation: "S OW1", respelling: "SOH", pos: "verb", gloss: "Scatter seed for growing." },
    { pronunciation: "S AW1", respelling: "SOW", pos: "noun", gloss: "An adult female pig." },
  ], note: "Only the seed sense joins sew and so. The pig rhymes with cow, so farm lines must pick which sow they mean before rhyming it." },
  { term: "desert", readings: [
    { pronunciation: "D EH1 Z ER0 T", respelling: "DEZ-ert", pos: "noun", gloss: "A dry, barren area of land." },
    { pronunciation: "D IH0 Z ER1 T", respelling: "di-ZURT", pos: "verb", gloss: "Abandon a person, place, or cause." },
  ], note: "Stress decides: land stresses the first syllable, abandoning the second — where it lands near dessert instead." },
  { term: "minute", readings: [
    { pronunciation: "M IH1 N AH0 T", respelling: "MIN-ut", pos: "noun", gloss: "Sixty seconds; a short time." },
    { pronunciation: "M AY0 N UW1 T", respelling: "my-NOOT", pos: "adjective", gloss: "Extremely small or precise." },
  ], note: "Time against tininess. A minute detail takes longer to say than a minute on the clock, which is the trap and the joke." },
  { term: "object", readings: [
    { pronunciation: "AA1 B JH EH0 K T", respelling: "OB-jekt", pos: "noun", gloss: "A material thing; a goal." },
    { pronunciation: "AH0 B JH EH1 K T", respelling: "ub-JEKT", pos: "verb", gloss: "Protest or express disagreement." },
  ], note: "Stress moves with the grammar: things stress the first syllable, protesting the second." },
  { term: "present", readings: [
    { pronunciation: "P R EH1 Z AH0 N T", respelling: "PREZ-unt", pos: "noun", gloss: "A gift; the current time; being here as an adjective." },
    { pronunciation: "P R IH0 Z EH1 N T", respelling: "pri-ZENT", pos: "verb", gloss: "Give, show, or introduce formally." },
  ], note: "Gifts and presence stress the first syllable; presenting stresses the second. A present presenter is two sounds in one phrase." },
  { term: "record", readings: [
    { pronunciation: "R EH1 K ER0 D", respelling: "REK-erd", pos: "noun", gloss: "A stored account; a vinyl disc; the best performance." },
    { pronunciation: "R IH0 K AO1 R D", respelling: "ri-KORD", pos: "verb", gloss: "Set down in writing or capture sound and image." },
  ], note: "The noun stresses the first syllable, the verb the second. Record a record is the studio's own heteronym." },
  { term: "close", readings: [
    { pronunciation: "K L OW1 S", respelling: "KLOHS", pos: "adjective", gloss: "Near in space, time, or relationship." },
    { pronunciation: "K L OW1 Z", respelling: "KLOHZ", pos: "verb", gloss: "Shut; bring to an end." },
  ], note: "Final consonant decides: near ends in s, shutting in z. Close the door and stand close cannot rhyme with each other." },
  { term: "live", readings: [
    { pronunciation: "L IH1 V", respelling: "LIV", pos: "verb", gloss: "Be alive; reside." },
    { pronunciation: "L AY1 V", respelling: "LYVE", pos: "adjective", gloss: "Broadcast or performed in real time; not dead, of animals." },
  ], note: "Living rhymes with give, live broadcast with five. A live singer lives in both sounds at once." },
  { term: "bow", readings: [
    { pronunciation: "B OW1", respelling: "BOH", pos: "noun", gloss: "A weapon for arrows; a knot with loops; a curved rod for strings." },
    { pronunciation: "B AW1", respelling: "BOW", pos: "verb", gloss: "Bend the head or body in respect; the front of a ship as a noun." },
  ], note: "Weapons and ribbons rhyme with go; bowing and the ship's front rhyme with cow." },
  { term: "row", readings: [
    { pronunciation: "R OW1", respelling: "ROH", pos: "noun", gloss: "A line of people or things; to propel a boat as a verb." },
    { pronunciation: "R AW1", respelling: "ROW", pos: "noun", gloss: "A noisy argument, chiefly British." },
  ], note: "Lines and rowing rhyme with go; an argument rhymes with cow. Rows in the rows set is the line sense only." },
  { term: "dove", readings: [
    { pronunciation: "D AH1 V", respelling: "DUV", pos: "noun", gloss: "A small pigeon-like bird, symbol of peace." },
    { pronunciation: "D OW1 V", respelling: "DOHV", pos: "verb", gloss: "Past of dive, chiefly American." },
  ], note: "The bird rhymes with love, the dive with drove. A dove that dove is a grammar lesson with feathers." },
  { term: "wound", readings: [
    { pronunciation: "W UW1 N D", respelling: "WOOND", pos: "noun", gloss: "An injury; to injure as a verb." },
    { pronunciation: "W AW1 N D", respelling: "WOWND", pos: "verb", gloss: "Past of wind: twisted or turned." },
  ], note: "Injury rhymes with tuned, twisting with found. A wound that was wound tight is two sounds in one spelling." },
  { term: "invalid", readings: [
    { pronunciation: "IH1 N V AH0 L AH0 D", respelling: "IN-vuh-lud", pos: "noun", gloss: "A person weakened by illness or injury." },
    { pronunciation: "IH0 N V AE1 L AH0 D", respelling: "in-VAL-ud", pos: "adjective", gloss: "Not valid, not legally or logically sound." },
  ], note: "Stress and vowel decide: the person stresses the first syllable, the verdict the second. The person sense is dated and often avoided." },
  { term: "content", readings: [
    { pronunciation: "K AA1 N T EH0 N T", respelling: "KON-tent", pos: "noun", gloss: "What is contained; subject matter." },
    { pronunciation: "K AH0 N T EH1 N T", respelling: "kun-TENT", pos: "adjective", gloss: "Satisfied, at ease." },
  ], note: "Contents stress the first syllable, contentment the second. Content creators and content hearts pronounce their word differently." },
  { term: "refuse", readings: [
    { pronunciation: "R EH1 F Y UW0 S", respelling: "REF-yoos", pos: "noun", gloss: "Rubbish, waste material." },
    { pronunciation: "R IH0 F Y UW1 Z", respelling: "ri-FYOOZ", pos: "verb", gloss: "Decline to accept or do something." },
  ], note: "Rubbish stresses the first syllable and ends in s; refusing stresses the second and ends in z." },
  { term: "separate", readings: [
    { pronunciation: "S EH1 P ER0 AH0 T", respelling: "SEP-er-ut", pos: "adjective", gloss: "Apart, distinct, not joined." },
    { pronunciation: "S EH1 P ER0 EY2 T", respelling: "SEP-er-ayt", pos: "verb", gloss: "Divide or move apart." },
  ], note: "The final vowel decides: separate things end in a reduced uh, separating ends in ayt." },
  { term: "intimate", readings: [
    { pronunciation: "IH1 N T AH0 M AH0 T", respelling: "IN-tuh-mut", pos: "adjective", gloss: "Close and personal; private." },
    { pronunciation: "IH1 N T AH0 M EY2 T", respelling: "IN-tuh-mayt", pos: "verb", gloss: "Hint or make known indirectly." },
  ], note: "Closeness ends in a reduced uh, hinting in ayt — the separate pattern in a more personal word." },
  { term: "polish", readings: [
    { pronunciation: "P AA1 L IH0 SH", respelling: "POL-ish", pos: "verb", gloss: "Make smooth and shiny; refine. A shiny coating as a noun." },
    { pronunciation: "P OW1 L IH0 SH", respelling: "POH-lish", pos: "adjective", gloss: "Relating to Poland, capitalised in prose." },
  ], note: "Capitalisation is the only spelling witness: Polish the nationality and polish the shine differ in sound and in the capital letter the ear cannot hear." },
  { term: "august", readings: [
    { pronunciation: "AO1 G AH0 S T", respelling: "AW-gust", pos: "noun", gloss: "The eighth month, capitalised in prose." },
    { pronunciation: "AO0 G AH1 S T", respelling: "aw-GUST", pos: "adjective", gloss: "Respected and impressive, formal or literary." },
  ], note: "The month stresses the first syllable, majesty the second. An august August is a calendar compliment in two sounds." },
];

// ---------------------------------------------------------------------------
// Normalizing + sanitizing caller data
// ---------------------------------------------------------------------------

const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

/**
 * Normalize a term the way table terms are stored: lowercase,
 * curly apostrophes folded, hyphens and dashes become spaces,
 * edge punctuation stripped. Apostrophes inside a term survive
 * (they're, it's) because they are the spelling distinction
 * several sets exist to teach.
 */
export function normalizeHomophoneTerm(term: string): string {
  return term
    .trim()
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[-‐-―]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, "");
}

function clampReading(
  value: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

const cleanText = (value: unknown, max: number): string | undefined =>
  typeof value === "string" && value.trim()
    ? value.trim().slice(0, max)
    : undefined;

/** Canonical ARPABET, or undefined when the text does not parse. */
function cleanPronunciation(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const parsed = parsePronunciation(value);
  return parsed ? formatPronunciation(parsed) : undefined;
}

/**
 * Sanitize untrusted caller lexicon data. Entries without a
 * usable setId and term are dropped; readings are clamped to
 * their scales and rounded; unknown poses/registers/kinds are
 * dropped to defaults; a pronunciation that does not parse as
 * ARPABET is dropped rather than guessed at. Duplicate
 * setId + term keeps the last.
 */
export function sanitizeHomophoneLexicon(
  raw: unknown,
): HomophoneLexiconEntry[] {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map<string, HomophoneLexiconEntry>();
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const setId = typeof item.setId === "string"
      ? item.setId.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
      : "";
    const term = typeof item.term === "string"
      ? normalizeHomophoneTerm(item.term)
      : "";
    if (!setId || !term) continue;
    const entry: HomophoneLexiconEntry = {
      setId,
      term,
      commonness: clampReading(item.commonness, 1, 5, 3),
      ...(typeof item.pos === "string" && POS_SET.has(item.pos)
        ? { pos: item.pos as HomophonePos }
        : {}),
      ...(cleanText(item.gloss, 300) ? { gloss: cleanText(item.gloss, 300) } : {}),
      ...(cleanText(item.example, 200)
        ? { example: cleanText(item.example, 200) }
        : {}),
      ...(typeof item.register === "string" && REGISTER_SET.has(item.register)
        ? { register: item.register as HomophoneRegister }
        : {}),
      ...(cleanText(item.caution, 300)
        ? { caution: cleanText(item.caution, 300) }
        : {}),
      ...(cleanText(item.label, 80) ? { label: cleanText(item.label, 80) } : {}),
      ...(typeof item.kind === "string" && KIND_SET.has(item.kind)
        ? { kind: item.kind as HomophoneKind }
        : {}),
      ...(cleanPronunciation(item.pronunciation)
        ? { pronunciation: cleanPronunciation(item.pronunciation) }
        : {}),
      ...(cleanText(item.respelling, 40)
        ? { respelling: cleanText(item.respelling, 40) }
        : {}),
      ...(cleanText(item.note, 400) ? { note: cleanText(item.note, 400) } : {}),
    };
    byKey.set(`${setId}|${term}`, entry);
  }
  return [...byKey.values()];
}

interface ResolvedLexicon {
  sets: HomophoneSet[];
  byId: Map<string, HomophoneSet>;
  /** term -> memberships, canonical set order. */
  byTerm: Map<string, { set: HomophoneSet; member: HomophoneMember }[]>;
}

let baseLexiconCache: ResolvedLexicon | null = null;

function indexSets(sets: HomophoneSet[]): ResolvedLexicon {
  const byId = new Map<string, HomophoneSet>();
  const byTerm = new Map<
    string,
    { set: HomophoneSet; member: HomophoneMember }[]
  >();
  for (const set of sets) {
    byId.set(set.id, set);
    for (const member of set.members) {
      const bucket = byTerm.get(member.term);
      const hit = { set, member };
      if (bucket) bucket.push(hit);
      else byTerm.set(member.term, [hit]);
    }
  }
  return { sets, byId, byTerm };
}

function resolveLexicon(options: HomophoneOptions): ResolvedLexicon {
  const caller = sanitizeHomophoneLexicon(options.lexicon ?? []);
  if (caller.length === 0) {
    if (!baseLexiconCache) {
      baseLexiconCache = indexSets([...HOMOPHONE_SETS]);
    }
    return baseLexiconCache;
  }
  // Copy-on-write: built-in sets the caller touches are cloned;
  // the frozen table is never mutated. Caller members replace
  // built-in members with the same setId + term outright.
  const sets: HomophoneSet[] = HOMOPHONE_SETS.map((s) => ({
    ...s,
    members: [...s.members],
  }));
  const byId = new Map(sets.map((s) => [s.id, s]));
  for (const entry of caller) {
    let set = byId.get(entry.setId);
    if (!set) {
      set = {
        id: entry.setId,
        label: entry.label ?? entry.setId,
        kind: entry.kind ?? "exact",
        pronunciation: entry.pronunciation ?? "",
        respelling: entry.respelling ?? "",
        note: entry.note ??
          "Caller-defined set; the writer's own note on the trap or gift belongs here.",
        members: [],
        source: "caller",
      };
      sets.push(set);
      byId.set(set.id, set);
    }
    const member: HomophoneMember = {
      term: entry.term,
      pos: entry.pos ?? "noun",
      commonness: entry.commonness ?? 3,
      gloss: entry.gloss ??
        "Member from the writer's own homophone lexicon, with the gloss they assigned.",
      example: entry.example ?? entry.term,
      register: entry.register ?? "neutral",
      ...(entry.caution ? { caution: entry.caution } : {}),
      source: "caller",
    };
    const at = set.members.findIndex((m) => m.term === entry.term);
    if (at >= 0) {
      (set.members as HomophoneMember[])[at] = member;
    } else {
      (set.members as HomophoneMember[]).push(member);
    }
  }
  return indexSets(sets);
}

function candidateAllowed(
  set: HomophoneSet,
  member: HomophoneMember,
  options: HomophoneOptions,
): boolean {
  if (options.kinds && !options.kinds.includes(set.kind)) return false;
  if (options.registers && !options.registers.includes(member.register)) {
    return false;
  }
  if (options.poses && !options.poses.includes(member.pos)) return false;
  return true;
}

// ---------------------------------------------------------------------------
// Spelling distance, pronunciation relation, pun/confusion scores
// ---------------------------------------------------------------------------

/**
 * Letter edit distance (Levenshtein) between two normalized
 * terms, apostrophes and spaces included: their/they're is 3,
 * right/write is 4. Spelling closeness is
 * half of confusion risk; sound identity is the other half.
 */
export function homophoneSpellingDistance(a: string, b: string): number {
  const left = normalizeHomophoneTerm(a);
  const right = normalizeHomophoneTerm(b);
  if (left === right) return 0;
  if (!left) return right.length;
  if (!right) return left.length;
  let previous = Array.from({ length: right.length + 1 }, (_, i) => i);
  for (let i = 1; i <= left.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= right.length; j += 1) {
      current.push(Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + (left[i - 1] === right[j - 1] ? 0 : 1),
      ));
    }
    previous = current;
  }
  return previous[right.length];
}

export type PronunciationRelation =
  | "identical"
  | "stress-only"
  | "near"
  | "different"
  | "unknown";

/**
 * Classify two ARPABET pronunciations the way this module uses
 * the words: identical phonemes and stress; stress-only (same
 * sounds, stress moved — desert/dessert territory); near (one
 * phoneme substituted, inserted, or dropped — lose/loose);
 * different; unknown when either side does not parse. Nothing
 * is guessed from spelling.
 */
export function classifyPronunciationPair(
  a: string,
  b: string,
): PronunciationRelation {
  const pronA = parsePronunciation(a);
  const pronB = parsePronunciation(b);
  if (!pronA || !pronB) return "unknown";
  const basesA = pronA.phonemes.map((p) => p.base);
  const basesB = pronB.phonemes.map((p) => p.base);
  const sameBases = basesA.length === basesB.length &&
    basesA.every((base, i) => base === basesB[i]);
  if (sameBases) {
    return pronA.stress === pronB.stress ? "identical" : "stress-only";
  }
  // One-edit check over phoneme sequences.
  const longer = basesA.length >= basesB.length ? basesA : basesB;
  const shorter = basesA.length >= basesB.length ? basesB : basesA;
  if (longer.length - shorter.length > 1) return "different";
  let edits = 0;
  let i = 0;
  let j = 0;
  while (i < longer.length && j < shorter.length) {
    if (longer[i] === shorter[j]) {
      i += 1;
      j += 1;
    } else {
      edits += 1;
      if (edits > 1) return "different";
      if (longer.length === shorter.length) {
        i += 1;
        j += 1;
      } else {
        i += 1;
      }
    }
  }
  if (i < longer.length) edits += 1;
  return edits <= 1 ? "near" : "different";
}

const round1 = (n: number): number => Math.round(n * 10) / 10;
const clampScore = (n: number): number =>
  round1(Math.max(0, Math.min(10, n)));

type ScoreMember = Pick<HomophoneMember, "term" | "pos" | "commonness">;

/**
 * Heuristic pun affordance of a mate pairing, 0..10: exact
 * sound identity carries most of it (dialect sets score lower
 * because the pun may not travel, near sets lowest because the
 * sounds differ), a part-of-speech flip adds grammar sparkle,
 * common mates land with more listeners, and spellings that
 * look different make the printed pun visible. A ranking
 * heuristic, not a measurement of funniness.
 */
export function homophonePunScore(
  a: ScoreMember,
  b: ScoreMember,
  kind: HomophoneKind,
): number {
  const kindPoints = kind === "exact" ? 4 : kind === "dialect-dependent" ? 2 : 0.5;
  const posPoints = a.pos !== b.pos ? 2 : 0.5;
  const commonPoints = ((a.commonness + b.commonness) / 2 / 5) * 2;
  const maxLen = Math.max(a.term.length, b.term.length, 1);
  const spellingPoints =
    (homophoneSpellingDistance(a.term, b.term) / maxLen) * 2;
  return clampScore(kindPoints + posPoints + commonPoints + spellingPoints);
}

/**
 * Heuristic spelling-confusion risk of a mate pairing, 0..10:
 * spellings that look alike confuse most, same part of speech
 * removes the grammar clue that would catch the swap, common
 * mates are typed on autopilot, and near sets add risk because
 * even careful listening may not separate them. A ranking
 * heuristic for proofreading attention, not an error rate.
 */
export function homophoneConfusionScore(
  a: ScoreMember,
  b: ScoreMember,
  kind: HomophoneKind,
): number {
  const maxLen = Math.max(a.term.length, b.term.length, 1);
  const spellingPoints =
    (1 - homophoneSpellingDistance(a.term, b.term) / maxLen) * 4;
  const posPoints = a.pos === b.pos ? 2 : 0.5;
  const commonPoints = (Math.min(a.commonness, b.commonness) / 5) * 2;
  const kindPoints = kind === "near" ? 2 : kind === "exact" ? 1 : 0.5;
  return clampScore(spellingPoints + posPoints + commonPoints + kindPoints);
}

function candidateReasons(
  query: HomophoneMember,
  candidate: HomophoneMember,
  kind: HomophoneKind,
): string[] {
  const reasons: string[] = [];
  if (kind === "exact") reasons.push("same sound in most accents");
  else if (kind === "dialect-dependent") {
    reasons.push("same sound only where the merger holds");
  } else reasons.push("sound-alike, different in careful speech");
  if (candidate.pos !== query.pos) {
    reasons.push(`grammar flip: ${query.pos} to ${candidate.pos}`);
  } else {
    reasons.push(`same part of speech (${candidate.pos})`);
  }
  if (candidate.commonness >= 4) reasons.push("everyday spelling");
  else if (candidate.commonness <= 2) reasons.push("rare spelling");
  const distance = homophoneSpellingDistance(query.term, candidate.term);
  if (distance <= 1) reasons.push("spellings one letter apart");
  else if (distance >= 4) reasons.push("spellings look nothing alike");
  return reasons;
}

function toCandidate(
  set: HomophoneSet,
  member: HomophoneMember,
  query: HomophoneMember,
): HomophoneCandidate {
  return {
    term: member.term,
    setId: set.id,
    setLabel: set.label,
    kind: set.kind,
    pos: member.pos,
    member,
    punScore: homophonePunScore(query, member, set.kind),
    confusionScore: homophoneConfusionScore(query, member, set.kind),
    spellingDistance: homophoneSpellingDistance(query.term, member.term),
    samePos: member.pos === query.pos,
    reasons: candidateReasons(query, member, set.kind),
  };
}

// ---------------------------------------------------------------------------
// Single-term reading
// ---------------------------------------------------------------------------

export interface HomophoneMembership {
  setId: string;
  setLabel: string;
  kind: HomophoneKind;
  pronunciation: string;
  respelling: string;
  note: string;
  member: HomophoneMember;
  /** Sound-mates in this set, pun score desc, then A–Z. */
  mates: HomophoneCandidate[];
}

export interface HomophoneReading {
  /** Normalized input ("" when nothing word-like was given). */
  term: string;
  known: boolean;
  /** One entry per set the term belongs to. */
  memberships: HomophoneMembership[];
  /** True when the term sits in more than one set. */
  ambiguous: boolean;
  /** Heteronym trap for this spelling, if one is listed. */
  heteronym: HeteronymTrap | null;
  /** Plain descriptive summary lines; never a verdict. */
  summary: string[];
  caveats: string[];
}

/** Sets a term belongs to; [] when unlisted. */
export function homophoneSetsFor(
  term: string,
  options: HomophoneOptions = {},
): HomophoneSet[] {
  const lexicon = resolveLexicon(options);
  const hits = lexicon.byTerm.get(normalizeHomophoneTerm(term)) ?? [];
  return hits.map((h) => h.set);
}

/** Heteronym trap for a spelling (same spelling, two sounds). */
export function heteronymTrapFor(term: string): HeteronymTrap | null {
  const normalized = normalizeHomophoneTerm(term);
  return HETERONYM_TRAPS.find((t) => t.term === normalized) ?? null;
}

/**
 * Read one term against the tables: every set it sits in, its
 * gloss and grammar there, its mates ranked by pun score, and
 * any heteronym twin the spelling carries. Unknown terms return
 * known:false with the heteronym check still run — never
 * invented mates.
 */
export function homophoneReading(
  term: string,
  options: HomophoneOptions = {},
): HomophoneReading {
  const normalized = normalizeHomophoneTerm(term);
  const lexicon = resolveLexicon(options);
  const hits = normalized ? lexicon.byTerm.get(normalized) ?? [] : [];
  const memberships: HomophoneMembership[] = hits.map(({ set, member }) => ({
    setId: set.id,
    setLabel: set.label,
    kind: set.kind,
    pronunciation: set.pronunciation,
    respelling: set.respelling,
    note: set.note,
    member,
    mates: set.members
      .filter((m) => m.term !== normalized)
      .filter((m) => candidateAllowed(set, m, options))
      .map((m) => toCandidate(set, m, member))
      .sort((x, y) =>
        y.punScore - x.punScore || x.term.localeCompare(y.term)),
  }));
  const heteronym = heteronymTrapFor(normalized);
  const summary: string[] = [];
  if (!normalized) {
    summary.push("Nothing word-like to read.");
  } else if (memberships.length === 0) {
    summary.push(
      `"${normalized}" is not in the homophone tables. That means unlisted here, not without a sound-mate — a dictionary list can be annotated with annotateHomophoneCandidates.`,
    );
  } else {
    for (const m of memberships) {
      const best = m.mates[0];
      const kindLabel = KIND_INFO.get(m.kind)!.label.toLowerCase();
      summary.push(
        `"${normalized}" (${m.member.pos}, commonness ${m.member.commonness}/5) sits in ${m.setLabel} (${kindLabel}${m.respelling ? `, ${m.respelling}` : ""}): ${m.member.gloss} Example: ${m.member.example}.` +
          (best
            ? ` Strongest mate by pun score: "${best.term}" (${best.punScore}/10; ${best.reasons.join(", ")}).`
            : " No mate is listed in this set."),
      );
      summary.push(`Set note: ${m.note}`);
    }
    if (memberships.length > 1) {
      summary.push(
        `"${normalized}" belongs to ${memberships.length} sets — different sound groupings, not one wider set. Pick the set that matches the accent and sense in the line.`,
      );
    }
  }
  if (heteronym) {
    summary.push(
      `Heteronym trap: "${heteronym.term}" also sounds like ${heteronym.readings.map((r) => `${r.respelling} (${r.gloss})`).join(" or ")}. ${heteronym.note}`,
    );
  }
  return {
    term: normalized,
    known: memberships.length > 0,
    memberships,
    ambiguous: memberships.length > 1,
    heteronym,
    summary,
    caveats: [...CAVEATS],
  };
}

// ---------------------------------------------------------------------------
// Ranked mates
// ---------------------------------------------------------------------------

export type HomophoneSortBy = "pun" | "confusion" | "commonness" | "alpha";

export interface HomophoneSearchOptions extends HomophoneOptions {
  /** Restrict to one set by id. */
  setId?: string;
  /** Ranking: pun score (default), confusion risk, commonness, A–Z. */
  sortBy?: HomophoneSortBy;
  /** Drop mates below this commonness (1..5). */
  minCommonness?: number;
  /** Include the query term itself in the list. Default false. */
  includeQuery?: boolean;
}

/**
 * Sound-mates for a term, ranked by pun score by default — the
 * mate most likely to land as wordplay — or by confusion risk
 * when proofreading, commonness, or alphabetically. Across
 * several sets (or, caught) a mate keeps its strongest reading;
 * setId pins one grouping. Unknown term -> [].
 */
export function homophonesFor(
  term: string,
  options: HomophoneSearchOptions = {},
): HomophoneCandidate[] {
  const normalized = normalizeHomophoneTerm(term);
  const lexicon = resolveLexicon(options);
  const hits = (lexicon.byTerm.get(normalized) ?? []).filter(
    (h) => !options.setId || h.set.id === options.setId,
  );
  const minCommonness = clampReading(options.minCommonness, 1, 5, 1);
  const best = new Map<string, HomophoneCandidate>();
  for (const { set, member } of hits) {
    for (const fellow of set.members) {
      if (fellow.term === normalized && !options.includeQuery) continue;
      if (fellow.commonness < minCommonness) continue;
      if (!candidateAllowed(set, fellow, options)) continue;
      const candidate = toCandidate(set, fellow, member);
      const existing = best.get(fellow.term);
      if (!existing || candidate.punScore > existing.punScore) {
        best.set(fellow.term, candidate);
      }
    }
  }
  const sortBy = options.sortBy ?? "pun";
  const compare = (x: HomophoneCandidate, y: HomophoneCandidate): number => {
    switch (sortBy) {
      case "confusion":
        return y.confusionScore - x.confusionScore ||
          x.term.localeCompare(y.term);
      case "commonness":
        return y.member.commonness - x.member.commonness ||
          x.term.localeCompare(y.term);
      case "alpha":
        return x.term.localeCompare(y.term);
      default:
        return y.punScore - x.punScore || x.term.localeCompare(y.term);
    }
  };
  return [...best.values()]
    .sort(compare)
    .slice(0, clampLimit(options.maxResults, HOMOPHONE_DEFAULT_MAX_RESULTS));
}

/**
 * One set as a roster: members ordered by commonness desc, then
 * A–Z, so the everyday spellings lead and the rare mates
 * (wright, mete) trail. Accepts a set id, or a term whose first
 * set is used. Unknown -> [].
 */
export function homophoneRoster(
  setIdOrTerm: string,
  options: HomophoneOptions = {},
): HomophoneMember[] {
  const lexicon = resolveLexicon(options);
  const key = setIdOrTerm.trim().toLowerCase();
  const set = lexicon.byId.get(key) ??
    lexicon.byTerm.get(normalizeHomophoneTerm(setIdOrTerm))?.[0]?.set;
  if (!set) return [];
  return set.members
    .filter((m) => candidateAllowed(set, m, options))
    .slice()
    .sort((a, b) =>
      b.commonness - a.commonness || a.term.localeCompare(b.term));
}

/**
 * Search sets by label, note, member term, gloss, or example
 * keywords. Every query word must appear somewhere in the set's
 * text. Results keep canonical set order.
 */
export function searchHomophoneSets(
  query: string,
  options: HomophoneOptions = {},
): HomophoneSet[] {
  const words = normalizeHomophoneTerm(query).split(" ").filter(Boolean);
  if (words.length === 0) return [];
  const lexicon = resolveLexicon(options);
  return lexicon.sets.filter((set) => {
    const haystack = [
      set.id.replace(/-/g, " "),
      set.label,
      set.kind,
      set.note,
      set.respelling,
      ...set.members.flatMap((m) => [m.term, m.gloss, m.example]),
    ].join(" ").toLowerCase();
    return words.every((w) => haystack.includes(w));
  }).slice(0, clampLimit(options.maxResults, HOMOPHONE_DEFAULT_MAX_RESULTS));
}

// ---------------------------------------------------------------------------
// Two-word comparison
// ---------------------------------------------------------------------------

export type HomophoneRelation =
  | "same-term"
  | "exact-homophones"
  | "dialect-homophones"
  | "near-homophones"
  | "different-sets"
  | "unknown";

export interface HomophoneSharedSet {
  setId: string;
  setLabel: string;
  kind: HomophoneKind;
  pronunciation: string;
  respelling: string;
  aPos: HomophonePos;
  bPos: HomophonePos;
  samePos: boolean;
  punScore: number;
  confusionScore: number;
  spellingDistance: number;
}

export interface HomophoneComparison {
  a: string;
  b: string;
  relation: HomophoneRelation;
  /** Sets both terms sit in (shared sound groupings). */
  sharedSets: HomophoneSharedSet[];
  /**
   * The pairing the relation rests on: an exact set if one
   * exists, else dialect, else near. Null when none shared.
   */
  primary: HomophoneSharedSet | null;
  /** Heteronym trap naming either spelling, if listed. */
  heteronym: HeteronymTrap | null;
  /** Plain descriptive lines; never a verdict. */
  summary: string[];
  caveats: string[];
}

const KIND_RANK: Record<HomophoneKind, number> = {
  "exact": 0,
  "dialect-dependent": 1,
  "near": 2,
};

/**
 * Compare two terms: shared sets with kind, grammar split, and
 * pun/confusion scores, and whether either spelling carries a
 * heteronym twin. "Different sets" means no shared grouping in
 * this table — not that the words never sound alike in English.
 */
export function compareHomophones(
  a: string,
  b: string,
  options: HomophoneOptions = {},
): HomophoneComparison {
  const termA = normalizeHomophoneTerm(a);
  const termB = normalizeHomophoneTerm(b);
  const lexicon = resolveLexicon(options);
  const hitsA = lexicon.byTerm.get(termA) ?? [];
  const hitsB = lexicon.byTerm.get(termB) ?? [];
  const heteronym = heteronymTrapFor(termA) ?? heteronymTrapFor(termB);

  const sharedSets: HomophoneSharedSet[] = [];
  for (const hitA of hitsA) {
    const hitB = hitsB.find((h) => h.set.id === hitA.set.id);
    if (!hitB) continue;
    sharedSets.push({
      setId: hitA.set.id,
      setLabel: hitA.set.label,
      kind: hitA.set.kind,
      pronunciation: hitA.set.pronunciation,
      respelling: hitA.set.respelling,
      aPos: hitA.member.pos,
      bPos: hitB.member.pos,
      samePos: hitA.member.pos === hitB.member.pos,
      punScore: homophonePunScore(hitA.member, hitB.member, hitA.set.kind),
      confusionScore: homophoneConfusionScore(
        hitA.member,
        hitB.member,
        hitA.set.kind,
      ),
      spellingDistance: homophoneSpellingDistance(termA, termB),
    });
  }
  sharedSets.sort((x, y) => KIND_RANK[x.kind] - KIND_RANK[y.kind]);
  const primary = sharedSets[0] ?? null;

  let relation: HomophoneRelation;
  if (!termA || !termB || hitsA.length === 0 || hitsB.length === 0) {
    relation = "unknown";
  } else if (termA === termB) {
    relation = "same-term";
  } else if (primary?.kind === "exact") {
    relation = "exact-homophones";
  } else if (primary?.kind === "dialect-dependent") {
    relation = "dialect-homophones";
  } else if (primary?.kind === "near") {
    relation = "near-homophones";
  } else {
    relation = "different-sets";
  }

  const summary: string[] = [];
  if (relation === "unknown") {
    const missing = [termA, termB].filter(
      (t, i) => !t || (i === 0 ? hitsA : hitsB).length === 0,
    );
    summary.push(
      `Cannot compare in this table: ${missing.map((t) => `"${t || "(empty)"}"`).join(", ")} ${missing.length > 1 ? "are" : "is"} unlisted here. Unlisted means absent from the table, not without a sound-mate.`,
    );
  } else if (relation === "same-term") {
    summary.push(
      `"${termA}" compared with itself: same spelling, same sound. Any difference would be sense, not sound.`,
    );
  } else if (primary) {
    const kindLabel = KIND_INFO.get(primary.kind)!.label.toLowerCase();
    summary.push(
      `"${termA}" (${primary.aPos}) and "${termB}" (${primary.bPos}) are ${kindLabel} in ${primary.setLabel}${primary.respelling ? ` (${primary.respelling})` : ""}: pun score ${primary.punScore}/10, confusion risk ${primary.confusionScore}/10, spellings ${primary.spellingDistance} edit${primary.spellingDistance === 1 ? "" : "s"} apart${primary.samePos ? ", same part of speech so grammar will not catch a swap" : ", different parts of speech so grammar flips with the spelling"}.`,
    );
    if (primary.kind === "dialect-dependent") {
      summary.push(
        "The sound-match needs the merger named in the set note; where the merger has not happened these are distinct sounds and the pun does not land.",
      );
    } else if (primary.kind === "near") {
      summary.push(
        "Careful speech keeps these apart; the trap is spelling and fast speech, not true homophony.",
      );
    }
    if (sharedSets.length > 1) {
      summary.push(
        `The pair also shares ${sharedSets.length - 1} further set${sharedSets.length > 2 ? "s" : ""}: ${sharedSets.slice(1).map((s) => s.setLabel).join(", ")}.`,
      );
    }
  } else {
    summary.push(
      `"${termA}" and "${termB}" sit in different sets in this table: no shared sound grouping is listed for the pair.`,
    );
  }
  if (heteronym && relation !== "unknown" && relation !== "same-term") {
    summary.push(
      `Heteronym caution: "${heteronym.term}" has a second sound (${heteronym.readings.map((r) => r.respelling).join(" / ")}). ${heteronym.note}`,
    );
  }
  return {
    a: termA,
    b: termB,
    relation,
    sharedSets,
    primary,
    heteronym,
    summary,
    caveats: [...CAVEATS],
  };
}

// ---------------------------------------------------------------------------
// Swap assessment
// ---------------------------------------------------------------------------

export type HomophoneSwapFit =
  | "same-term"
  | "meaning-change"
  | "grammar-risk"
  | "dialect-dependent"
  | "near-sound"
  | "unknown";

export interface HomophoneSwapAssessment {
  original: string;
  replacement: string;
  fit: HomophoneSwapFit;
  /** What the swap does to meaning, grammar, and sound. */
  shifts: string[];
  /** Form questions to check (inflection, capital, article). */
  formChecks: string[];
  comparison: HomophoneComparison;
  caveats: string[];
}

type Inflection = "past" | "ing" | "plural-or-third" | "base";

function inflectionOf(term: string): Inflection {
  const last = term.split(" ").pop() ?? term;
  if (/(?:ed|d)$/.test(last) && last.length > 3 && !/(?:eed|ied)$/.test(last)) {
    return "past";
  }
  if (/ing$/.test(last) && last.length > 4) return "ing";
  if (/s$/.test(last) && !/(?:ss|us|is)$/.test(last) && last.length > 2) {
    return "plural-or-third";
  }
  return "base";
}

/**
 * Assess swapping one spelling for its sound-mate, optionally
 * in a context sentence. Reports the meaning change (always:
 * mates mean different things), the grammar flip when parts of
 * speech differ, accent risk for dialect sets, the audible
 * difference for near sets, heteronym cautions, and the form
 * questions the swap raises. It never calls the swap an error:
 * in a hook the meaning change may be the entire point.
 */
export function assessHomophoneSwap(
  original: string,
  replacement: string,
  context?: string,
  options: HomophoneOptions = {},
): HomophoneSwapAssessment {
  const termA = normalizeHomophoneTerm(original);
  const termB = normalizeHomophoneTerm(replacement);
  const comparison = compareHomophones(termA, termB, options);
  const lexicon = resolveLexicon(options);
  const hitsA = lexicon.byTerm.get(termA) ?? [];
  const hitsB = lexicon.byTerm.get(termB) ?? [];
  const shifts: string[] = [];
  const formChecks: string[] = [];
  const primary = comparison.primary;

  let fit: HomophoneSwapFit;
  if (termA && termA === termB) {
    fit = "same-term";
    shifts.push("Same spelling: nothing changes but emphasis.");
  } else if (!primary) {
    fit = "unknown";
    shifts.push(
      hitsA.length === 0 || hitsB.length === 0
        ? "At least one side is unlisted, so no sound relationship can be read from the tables."
        : `"${termA}" and "${termB}" share no set here; the swap is not a listed sound-mate swap, so meaning and sound both move in ways this table cannot describe.`,
    );
  } else if (!primary.samePos) {
    fit = "grammar-risk";
  } else if (primary.kind === "dialect-dependent") {
    fit = "dialect-dependent";
  } else if (primary.kind === "near") {
    fit = "near-sound";
  } else {
    fit = "meaning-change";
  }

  if (primary && termA !== termB) {
    const memberA = hitsA.find((h) => h.set.id === primary.setId)?.member;
    const memberB = hitsB.find((h) => h.set.id === primary.setId)?.member;
    if (memberA && memberB) {
      shifts.push(
        `Meaning changes: "${termA}" (${memberA.pos}) is ${memberA.gloss} "${termB}" (${memberB.pos}) is ${memberB.gloss}`,
      );
      if (!primary.samePos) {
        shifts.push(
          `Grammar flips with the spelling: ${memberA.pos} becomes ${memberB.pos}, so the sentence around the swap must be re-read, not just re-spelled. Example of the replacement at work: ${memberB.example}.`,
        );
      } else {
        shifts.push(
          `Same part of speech (${memberA.pos}), so grammar will not catch the swap; only meaning gives it away.`,
        );
      }
      if (memberA.register !== memberB.register) {
        shifts.push(
          `Register moves from ${memberA.register} to ${memberB.register}.`,
        );
      }
      if (memberB.caution) shifts.push(`Caution: ${memberB.caution}`);
      if (memberA.caution) shifts.push(`Caution: ${memberA.caution}`);
    }
    if (primary.kind === "exact") {
      shifts.push(
        "Sound does not change in most accents: read aloud, the swap is inaudible, which is why it survives proofreading by ear.",
      );
    } else if (primary.kind === "dialect-dependent") {
      const set = hitsA.find((h) => h.set.id === primary.setId)?.set;
      shifts.push(
        `Sound changes for some listeners: ${set?.note ?? "the pair merges only in some accents."}`,
      );
    } else {
      const set = hitsA.find((h) => h.set.id === primary.setId)?.set;
      shifts.push(
        `Sound changes slightly even where the spellings confuse: ${set?.note ?? "careful speech keeps the pair apart."}`,
      );
    }
    shifts.push(
      `Pun score ${primary.punScore}/10, confusion risk ${primary.confusionScore}/10 for this pairing.`,
    );
  }
  if (comparison.heteronym && termA !== termB) {
    shifts.push(
      `Heteronym caution: "${comparison.heteronym.term}" has a second sound (${comparison.heteronym.readings.map((r) => r.respelling).join(" / ")}); only one reading belongs to this swap. ${comparison.heteronym.note}`,
    );
  }

  // Form checks: inflection class, unlisted inflected original,
  // article behaviour, capitalization in context.
  const inflA = inflectionOf(termA);
  const inflB = inflectionOf(termB);
  if (termA !== termB && inflA !== inflB) {
    formChecks.push(
      `Inflection differs ("${termA}" reads ${inflA}, "${termB}" reads ${inflB}); the replacement may need its own ending for this slot.`,
    );
  }
  if (hitsA.length === 0 && termA) {
    const stems = [
      termA.replace(/ies$/, "y"),
      termA.replace(/es$/, ""),
      termA.replace(/s$/, ""),
      termA.replace(/ed$/, ""),
      termA.replace(/ing$/, ""),
      termA.replace(/ing$/, "e"),
    ].filter((s) => s && s !== termA);
    const stem = stems.find((s) => lexicon.byTerm.has(s));
    if (stem) {
      formChecks.push(
        `"${termA}" is not a listed form, but "${stem}" is: word forms are not lemmatized here, so check whether the inflected mate exists before swapping.`,
      );
    }
  }
  if (context && termA && termB) {
    const at = context.toLowerCase().indexOf(termA);
    if (at >= 0) {
      const before = context.slice(0, at);
      const article = /\b(a|an)\s+$/i.exec(before)?.[1]?.toLowerCase();
      if (article && primary) {
        formChecks.push(
          primary.kind === "exact"
            ? `Article stays "${article}": exact homophones share an initial sound, so a/an does not change with the spelling.`
            : `Article check: the pair is ${primary.kind}, so confirm "${article} ${termB}" still sounds right in the accent the line is written for.`,
        );
      }
      const originalSlice = context.slice(at, at + termA.length);
      if (/^[A-Z]/.test(originalSlice) && /^[a-z]/.test(termB)) {
        formChecks.push(
          `Capitalization carries over: "${termB}" would open as "${termB[0].toUpperCase()}${termB.slice(1)}".`,
        );
      }
      if (termB.includes("'") && !termA.includes("'")) {
        formChecks.push(
          `"${termB}" is a contraction spelling; the apostrophe is visible in print even though the ear hears no difference.`,
        );
      }
    } else {
      formChecks.push(
        `"${termA}" was not found in the context sentence, so article and capitalization checks were skipped.`,
      );
    }
  }
  if (termB.includes(" ") && !termA.includes(" ")) {
    formChecks.push(
      `"${termB}" is a phrase replacing a single word; line length and rhythm change with it.`,
    );
  }

  return {
    original: termA,
    replacement: termB,
    fit,
    shifts,
    formChecks,
    comparison,
    caveats: [...CAVEATS],
  };
}

// ---------------------------------------------------------------------------
// Annotating flat candidate lists from any dictionary
// ---------------------------------------------------------------------------

export interface HomophoneCandidateInput {
  word: string;
  pos?: readonly string[];
}

export type AnnotatedHomophoneStatus =
  | "shared-set"
  | "listed-elsewhere"
  | "heteronym-trap"
  | "unknown-sound";

export interface AnnotatedHomophoneCandidate {
  term: string;
  status: AnnotatedHomophoneStatus;
  /** Ranked mate reading when the candidate shares a set. */
  candidate: HomophoneCandidate | null;
  /** Set labels the candidate belongs to, if any. */
  setLabels: string[];
  /** Parts of speech as supplied by the source list. */
  sourcePos: string[];
  note: string;
}

/**
 * Annotate a flat sound-alike list (from a dictionary's
 * phonetic search, a rhyming dictionary, or the writer's own
 * notes) against the tables: shared-set mates first by pun
 * score, then candidates listed in other sets, heteronym traps,
 * and unknown candidates kept visible as unknown-sound. The
 * query term itself and duplicates are dropped.
 */
export function annotateHomophoneCandidates(
  term: string,
  candidates: readonly HomophoneCandidateInput[],
  options: HomophoneOptions = {},
): AnnotatedHomophoneCandidate[] {
  const normalized = normalizeHomophoneTerm(term);
  const lexicon = resolveLexicon(options);
  const queryHits = lexicon.byTerm.get(normalized) ?? [];
  const seen = new Set<string>();
  const annotated: AnnotatedHomophoneCandidate[] = [];

  for (const input of candidates) {
    if (!input || typeof input.word !== "string") continue;
    const candidateTerm = normalizeHomophoneTerm(input.word);
    if (!candidateTerm || candidateTerm === normalized) continue;
    if (seen.has(candidateTerm)) continue;
    seen.add(candidateTerm);
    const sourcePos = Array.isArray(input.pos)
      ? input.pos.filter((p): p is string => typeof p === "string")
      : [];
    const candidateHits = lexicon.byTerm.get(candidateTerm) ?? [];

    // Strongest shared-set pairing, if any.
    let best: HomophoneCandidate | null = null;
    for (const queryHit of queryHits) {
      const fellow = queryHit.set.members.find(
        (m) => m.term === candidateTerm,
      );
      if (!fellow) continue;
      const candidate = toCandidate(queryHit.set, fellow, queryHit.member);
      if (!best || candidate.punScore > best.punScore) best = candidate;
    }
    if (best) {
      annotated.push({
        term: candidateTerm,
        status: "shared-set",
        candidate: best,
        setLabels: candidateHits.map((h) => h.set.label),
        sourcePos,
        note: `${best.kind === "exact" ? "Exact homophone" : best.kind === "dialect-dependent" ? "Dialect-dependent mate" : "Near sound-alike"} in ${best.setLabel}; pun score ${best.punScore}/10, confusion risk ${best.confusionScore}/10.`,
      });
    } else if (candidateHits.length > 0) {
      annotated.push({
        term: candidateTerm,
        status: "listed-elsewhere",
        candidate: null,
        setLabels: candidateHits.map((h) => h.set.label),
        sourcePos,
        note: `Listed in ${candidateHits.map((h) => h.set.label).join(", ")}, but shares no set with "${normalized}" here.`,
      });
    } else if (heteronymTrapFor(candidateTerm)) {
      const trap = heteronymTrapFor(candidateTerm)!;
      annotated.push({
        term: candidateTerm,
        status: "heteronym-trap",
        candidate: null,
        setLabels: [],
        sourcePos,
        note: `Heteronym: one spelling, two sounds (${trap.readings.map((r) => r.respelling).join(" / ")}). ${trap.note}`,
      });
    } else {
      annotated.push({
        term: candidateTerm,
        status: "unknown-sound",
        candidate: null,
        setLabels: [],
        sourcePos,
        note: "Not in the homophone tables; candidate kept, sound relationship unread here.",
      });
    }
  }

  const statusRank: Record<AnnotatedHomophoneStatus, number> = {
    "shared-set": 0,
    "listed-elsewhere": 1,
    "heteronym-trap": 2,
    "unknown-sound": 3,
  };
  return annotated
    .sort((x, y) =>
      statusRank[x.status] - statusRank[y.status] ||
      (y.candidate?.punScore ?? 0) - (x.candidate?.punScore ?? 0) ||
      x.term.localeCompare(y.term))
    .slice(0, clampLimit(options.maxResults, HOMOPHONE_DEFAULT_MAX_RESULTS));
}

// ---------------------------------------------------------------------------
// Tokenizing
// ---------------------------------------------------------------------------

export interface HomophoneToken {
  /** Original text slice. */
  text: string;
  /** Normalized: lowercase, curly apostrophes folded to '. */
  normalized: string;
  start: number;
  end: number;
  lineIndex: number;
  sentenceIndex: number;
}

const TOKEN_PATTERN = /[A-Za-z]+(?:['’][A-Za-z]+)*/g;
const SENTENCE_END = /[.!?…]+["'”’)\]]*(?=\s|$)/g;

/**
 * Word tokens with exact offsets and line/sentence indexes.
 * Contractions stay whole (they're is one token, distinct from
 * their) because the apostrophe is the spelling distinction
 * several sets exist to teach; hyphenated forms split so phrase
 * members match either spelling. Sentence splitting is the
 * simple terminal-punctuation heuristic and abbreviations can
 * split a sentence — stated, like the sibling depth modules.
 */
export function tokenizeHomophoneText(text: string): HomophoneToken[] {
  const lineStarts = [0];
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === "\n") lineStarts.push(i + 1);
  }
  const sentenceEnds: number[] = [];
  for (const match of text.matchAll(SENTENCE_END)) {
    sentenceEnds.push(match.index + match[0].length);
  }
  const tokens: HomophoneToken[] = [];
  let lineCursor = 0;
  let sentenceCursor = 0;
  for (const match of text.matchAll(TOKEN_PATTERN)) {
    const start = match.index;
    while (
      lineCursor < lineStarts.length - 1 &&
      lineStarts[lineCursor + 1] <= start
    ) {
      lineCursor += 1;
    }
    while (
      sentenceCursor < sentenceEnds.length &&
      start >= sentenceEnds[sentenceCursor]
    ) {
      sentenceCursor += 1;
    }
    tokens.push({
      text: match[0],
      normalized: match[0].toLowerCase().replace(/[’‘]/g, "'"),
      start,
      end: start + match[0].length,
      lineIndex: lineCursor,
      sentenceIndex: sentenceCursor,
    });
  }
  return tokens;
}

// ---------------------------------------------------------------------------
// Passage profile
// ---------------------------------------------------------------------------

export interface HomophoneOccurrence {
  term: string;
  /** Original text slice, for highlight rendering. */
  text: string;
  start: number;
  end: number;
  lineIndex: number;
  sentenceIndex: number;
  /** Set the hit is counted under (first listed grouping). */
  setId: string;
  setLabel: string;
  kind: HomophoneKind;
  pos: HomophonePos;
  /** Every set the term belongs to; >1 means grouping-ambiguous. */
  setIds: string[];
  ambiguous: boolean;
  /** The spelling also carries a second sound (read, lead…). */
  heteronym: boolean;
  member: HomophoneMember;
}

export interface HomophoneTermCount {
  term: string;
  setId: string;
  pos: HomophonePos;
  count: number;
}

export interface HomophoneSetSummary {
  setId: string;
  setLabel: string;
  kind: HomophoneKind;
  count: number;
  /** Distinct member spellings used from this set. */
  distinctTerms: number;
  /** Forms seen, count desc then A–Z. */
  forms: HomophoneTermCount[];
  /** Two or more mates present: pun or proofreading material. */
  matesPresent: boolean;
  /** Mean commonness over this set's hits. */
  meanCommonness: number | null;
  /** Share of all hits, 0..1. */
  shareOfHits: number | null;
}

export interface HomophoneKindSummary {
  kind: HomophoneKind;
  count: number;
  shareOfHits: number | null;
}

export interface HomophoneRegisterSummary {
  register: HomophoneRegister;
  count: number;
  shareOfHits: number | null;
}

export interface HomophonePosSummary {
  pos: HomophonePos;
  count: number;
  shareOfHits: number | null;
}

/** Two or more mates of one set inside one sentence: echo material. */
export interface HomophoneSentenceEcho {
  sentenceIndex: number;
  setId: string;
  setLabel: string;
  kind: HomophoneKind;
  /** Distinct mate spellings in the sentence, A–Z. */
  terms: string[];
}

export interface HomophoneProfile {
  wordCount: number;
  lineCount: number;
  sentenceCount: number;
  sampleStatus: "empty" | "small-sample" | "sample";
  /** Member occurrences found (ambiguous hits count once). */
  hitCount: number;
  /** Hits whose term sits in several sets (grouping unresolved). */
  ambiguousHitCount: number;
  /** Hits whose spelling is also a heteronym (read, lead…). */
  heteronymHitCount: number;
  /**
   * Hits on grammatical mates (pronoun/preposition/determiner/
   * conjunction/contraction/interjection members: to, there,
   * their…). These dominate ordinary prose; the share keeps
   * that visible instead of letting it pose as wordplay.
   */
  functionWordHitCount: number;
  distinctTerms: number;
  distinctSets: number;
  /** Tokens covered by at least one hit. */
  markedTokenCount: number;
  /** Share of word tokens covered; the rest is unlisted here. */
  markedTokenShare: number | null;
  /** Evidence spans, text order, capped by maxOccurrences. */
  occurrences: HomophoneOccurrence[];
  occurrencesTruncated: boolean;
  truncatedByWordCap: boolean;
  /** Mean commonness over hits; descriptive only. */
  meanCommonness: number | null;
  /** Share of present sets using two or more mates. */
  variedSetShare: number | null;
  /** Share of hits that repeat a term already seen. */
  repeatHitShare: number | null;
  /** Sets present, count desc then label A–Z. */
  sets: HomophoneSetSummary[];
  /** Every kind, canonical order, zero counts included. */
  kinds: HomophoneKindSummary[];
  /** Every register, canonical order, zero counts included. */
  registers: HomophoneRegisterSummary[];
  /** Every part of speech, canonical order, zero counts included. */
  poses: HomophonePosSummary[];
  /** All hit terms, count desc then A–Z. */
  topTerms: HomophoneTermCount[];
  /** Present sets where two or more mates appear. */
  coPresentSetCount: number;
  /** Present sets where only one mate appears. */
  singleMateSetCount: number;
  /**
   * Sentences holding two or more mates of one set, sentence
   * order, capped by maxResults. Counts below cover the text.
   */
  sentenceEchoes: HomophoneSentenceEcho[];
  echoSentenceCount: number;
  summary: string[];
  caveats: string[];
}

const round2 = (n: number): number => Math.round(n * 100) / 100;
const round3 = (n: number): number => Math.round(n * 1000) / 1000;
const meanOrNull = (sum: number, count: number): number | null =>
  count > 0 ? round2(sum / count) : null;

const FUNCTION_POSES = new Set<HomophonePos>([
  "pronoun", "preposition", "determiner", "conjunction",
  "contraction", "interjection",
]);

interface CompiledMember {
  term: string;
  tokens: string[];
  set: HomophoneSet;
  member: HomophoneMember;
  setIds: string[];
}

function compileMembers(lexicon: ResolvedLexicon): Map<string, CompiledMember> {
  const byTerm = new Map<string, CompiledMember>();
  for (const [term, hits] of lexicon.byTerm) {
    const first = hits[0];
    byTerm.set(term, {
      term,
      tokens: term.split(" "),
      set: first.set,
      member: first.member,
      setIds: hits.map((h) => h.set.id),
    });
  }
  return byTerm;
}

/**
 * Describe which same-sound sets a passage draws on: counted
 * hits with evidence spans, per-set mate co-presence, kind,
 * register, and part-of-speech mix, and sentences where two
 * mates meet. Function-word mates (to, there, their) dominate
 * ordinary prose and are counted separately so they cannot pose
 * as wordplay. No pun or error verdict is produced, by design.
 */
export function analyzeHomophones(
  text: string,
  options: HomophoneOptions = {},
): HomophoneProfile {
  const lexicon = resolveLexicon(options);
  const compiled = compileMembers(lexicon);
  const maxWords = Math.max(
    0,
    Math.floor(options.maxWords ?? HOMOPHONE_DEFAULT_MAX_WORDS),
  );
  const smallSampleWords = Math.max(
    0,
    Math.floor(options.smallSampleWords ?? HOMOPHONE_DEFAULT_SMALL_SAMPLE_WORDS),
  );
  const maxOccurrences = clampLimit(
    options.maxOccurrences,
    HOMOPHONE_DEFAULT_MAX_OCCURRENCES,
  );

  const allTokens = tokenizeHomophoneText(text);
  const truncatedByWordCap = allTokens.length > maxWords;
  const tokens = truncatedByWordCap ? allTokens.slice(0, maxWords) : allTokens;
  const wordCount = tokens.length;
  const lineCount = text === "" ? 0 : text.split("\n").length;
  const sentenceCount = wordCount === 0
    ? 0
    : tokens[tokens.length - 1].sentenceIndex + 1;

  // Longest phrase first at each position; hits never overlap.
  const maxPhraseTokens = Math.max(
    1,
    ...[...compiled.values()].map((c) => c.tokens.length),
  );
  const occurrences: HomophoneOccurrence[] = [];
  let hitCount = 0;
  let ambiguousHitCount = 0;
  let heteronymHitCount = 0;
  let functionWordHitCount = 0;
  let markedTokenCount = 0;
  let commonnessSum = 0;
  const termCounts = new Map<string, HomophoneTermCount>();
  const setAgg = new Map<
    string,
    {
      set: HomophoneSet;
      count: number;
      commonnessSum: number;
      forms: Map<string, HomophoneTermCount>;
    }
  >();
  const kindCounts = new Map<HomophoneKind, number>();
  const registerCounts = new Map<HomophoneRegister, number>();
  const posCounts = new Map<HomophonePos, number>();
  // sentenceIndex|setId -> mate term set, for echo evidence.
  const sentenceMates = new Map<
    string,
    { sentenceIndex: number; set: HomophoneSet; terms: Set<string> }
  >();

  let i = 0;
  while (i < tokens.length) {
    let matched: CompiledMember | null = null;
    let matchedLength = 0;
    const longest = Math.min(maxPhraseTokens, tokens.length - i);
    for (let length = longest; length >= 1; length -= 1) {
      const phrase = tokens
        .slice(i, i + length)
        .map((t) => t.normalized)
        .join(" ");
      const hit = compiled.get(phrase);
      if (hit) {
        matched = hit;
        matchedLength = length;
        break;
      }
    }
    if (!matched) {
      i += 1;
      continue;
    }
    const firstToken = tokens[i];
    const lastToken = tokens[i + matchedLength - 1];
    hitCount += 1;
    markedTokenCount += matchedLength;
    commonnessSum += matched.member.commonness;
    const ambiguous = matched.setIds.length > 1;
    if (ambiguous) ambiguousHitCount += 1;
    const heteronym = heteronymTrapFor(matched.term) !== null;
    if (heteronym) heteronymHitCount += 1;
    if (FUNCTION_POSES.has(matched.member.pos)) functionWordHitCount += 1;
    kindCounts.set(matched.set.kind, (kindCounts.get(matched.set.kind) ?? 0) + 1);
    registerCounts.set(
      matched.member.register,
      (registerCounts.get(matched.member.register) ?? 0) + 1,
    );
    posCounts.set(matched.member.pos, (posCounts.get(matched.member.pos) ?? 0) + 1);
    const termKey = `${matched.set.id}|${matched.term}`;
    const termEntry = termCounts.get(termKey);
    if (termEntry) termEntry.count += 1;
    else {
      termCounts.set(termKey, {
        term: matched.term,
        setId: matched.set.id,
        pos: matched.member.pos,
        count: 1,
      });
    }
    let agg = setAgg.get(matched.set.id);
    if (!agg) {
      agg = {
        set: matched.set,
        count: 0,
        commonnessSum: 0,
        forms: new Map(),
      };
      setAgg.set(matched.set.id, agg);
    }
    agg.count += 1;
    agg.commonnessSum += matched.member.commonness;
    const formEntry = agg.forms.get(matched.term);
    if (formEntry) formEntry.count += 1;
    else {
      agg.forms.set(matched.term, {
        term: matched.term,
        setId: matched.set.id,
        pos: matched.member.pos,
        count: 1,
      });
    }
    const sentenceKey = `${firstToken.sentenceIndex}|${matched.set.id}`;
    let sentenceEntry = sentenceMates.get(sentenceKey);
    if (!sentenceEntry) {
      sentenceEntry = {
        sentenceIndex: firstToken.sentenceIndex,
        set: matched.set,
        terms: new Set(),
      };
      sentenceMates.set(sentenceKey, sentenceEntry);
    }
    sentenceEntry.terms.add(matched.term);
    if (occurrences.length < maxOccurrences) {
      occurrences.push({
        term: matched.term,
        text: text.slice(firstToken.start, lastToken.end),
        start: firstToken.start,
        end: lastToken.end,
        lineIndex: firstToken.lineIndex,
        sentenceIndex: firstToken.sentenceIndex,
        setId: matched.set.id,
        setLabel: matched.set.label,
        kind: matched.set.kind,
        pos: matched.member.pos,
        setIds: [...matched.setIds],
        ambiguous,
        heteronym,
        member: matched.member,
      });
    }
    i += matchedLength;
  }

  const sets: HomophoneSetSummary[] = [...setAgg.values()]
    .map((agg) => ({
      setId: agg.set.id,
      setLabel: agg.set.label,
      kind: agg.set.kind,
      count: agg.count,
      distinctTerms: agg.forms.size,
      forms: [...agg.forms.values()].sort(
        (x, y) => y.count - x.count || x.term.localeCompare(y.term),
      ),
      matesPresent: agg.forms.size >= 2,
      meanCommonness: meanOrNull(agg.commonnessSum, agg.count),
      shareOfHits: hitCount > 0 ? round3(agg.count / hitCount) : null,
    }))
    .sort((x, y) => y.count - x.count || x.setLabel.localeCompare(y.setLabel));
  const topTerms = [...termCounts.values()].sort(
    (x, y) => y.count - x.count || x.term.localeCompare(y.term),
  );
  const coPresentSetCount = sets.filter((s) => s.matesPresent).length;
  const allEchoes: HomophoneSentenceEcho[] = [...sentenceMates.values()]
    .filter((entry) => entry.terms.size >= 2)
    .map((entry) => ({
      sentenceIndex: entry.sentenceIndex,
      setId: entry.set.id,
      setLabel: entry.set.label,
      kind: entry.set.kind,
      terms: [...entry.terms].sort(),
    }))
    .sort(
      (x, y) =>
        x.sentenceIndex - y.sentenceIndex ||
        x.setLabel.localeCompare(y.setLabel),
    );
  const echoSentenceCount = new Set(allEchoes.map((e) => e.sentenceIndex)).size;

  const summary: string[] = [];
  if (wordCount === 0) {
    summary.push("No words to profile.");
  } else if (hitCount === 0) {
    summary.push(
      `None of the ${wordCount} words is in the homophone tables. That is a table boundary, not a finding about the passage.`,
    );
  } else {
    summary.push(
      `${hitCount} homophone-table hits across ${sets.length} set${sets.length === 1 ? "" : "s"} and ${topTerms.length} distinct term${topTerms.length === 1 ? "" : "s"}, covering ${markedTokenCount} of ${wordCount} words.`,
    );
    const top = sets[0];
    summary.push(
      `Most-drawn set: ${top.setLabel} (${top.count} hits, ${top.distinctTerms} distinct mate${top.distinctTerms === 1 ? "" : "s"}: ${top.forms.map((f) => `${f.term} x${f.count}`).join(", ")}).`,
    );
    if (functionWordHitCount > 0) {
      summary.push(
        `${functionWordHitCount} of ${hitCount} hits are grammatical mates (to, there, their and kin), which ordinary prose produces without wordplay; the remaining ${hitCount - functionWordHitCount} are content-word mates.`,
      );
    }
    if (sets.length > 1) {
      summary.push(
        `${coPresentSetCount} of ${sets.length} sets show two or more mates; the rest use a single spelling. Co-presence is pun material or a proofreading catch — context decides which.`,
      );
    }
    if (echoSentenceCount > 0) {
      summary.push(
        `${echoSentenceCount} sentence${echoSentenceCount === 1 ? "" : "s"} hold${echoSentenceCount === 1 ? "s" : ""} two or more mates of a set — echo material, deliberate or not.`,
      );
    }
    const dialectHits = kindCounts.get("dialect-dependent") ?? 0;
    if (dialectHits > 0) {
      summary.push(
        `${dialectHits} hit${dialectHits === 1 ? "" : "s"} belong${dialectHits === 1 ? "s" : ""} to dialect-dependent sets, whose sound-match needs the merger named in each set note.`,
      );
    }
    if (ambiguousHitCount > 0) {
      summary.push(
        `${ambiguousHitCount} hit${ambiguousHitCount === 1 ? "" : "s"} ${ambiguousHitCount === 1 ? "is" : "are"} grouping-ambiguous (the word sits in several sets) and counted under the first listed grouping.`,
      );
    }
    if (heteronymHitCount > 0) {
      summary.push(
        `${heteronymHitCount} hit${heteronymHitCount === 1 ? "" : "s"} ${heteronymHitCount === 1 ? "is" : "are"} also heteronym spellings with a second sound (read, lead and kin); counting cannot tell which sound was intended.`,
      );
    }
  }
  if (truncatedByWordCap) {
    summary.push(
      `Analysis stopped at the ${maxWords}-word cap; counts cover the analyzed portion only.`,
    );
  }

  return {
    wordCount,
    lineCount,
    sentenceCount,
    sampleStatus: wordCount === 0
      ? "empty"
      : wordCount < smallSampleWords
      ? "small-sample"
      : "sample",
    hitCount,
    ambiguousHitCount,
    heteronymHitCount,
    functionWordHitCount,
    distinctTerms: topTerms.length,
    distinctSets: sets.length,
    markedTokenCount,
    markedTokenShare: wordCount > 0
      ? round3(markedTokenCount / wordCount)
      : null,
    occurrences,
    occurrencesTruncated: hitCount > occurrences.length,
    truncatedByWordCap,
    meanCommonness: meanOrNull(commonnessSum, hitCount),
    variedSetShare: sets.length > 0
      ? round3(coPresentSetCount / sets.length)
      : null,
    repeatHitShare: hitCount > 0
      ? round3((hitCount - topTerms.length) / hitCount)
      : null,
    sets,
    kinds: HOMOPHONE_KINDS.map(({ kind }) => ({
      kind,
      count: kindCounts.get(kind) ?? 0,
      shareOfHits: hitCount > 0
        ? round3((kindCounts.get(kind) ?? 0) / hitCount)
        : null,
    })),
    registers: HOMOPHONE_REGISTERS.map((register) => ({
      register,
      count: registerCounts.get(register) ?? 0,
      shareOfHits: hitCount > 0
        ? round3((registerCounts.get(register) ?? 0) / hitCount)
        : null,
    })),
    poses: HOMOPHONE_POSES.map((pos) => ({
      pos,
      count: posCounts.get(pos) ?? 0,
      shareOfHits: hitCount > 0
        ? round3((posCounts.get(pos) ?? 0) / hitCount)
        : null,
    })),
    topTerms: topTerms.slice(
      0,
      clampLimit(options.maxResults, HOMOPHONE_DEFAULT_MAX_RESULTS),
    ),
    coPresentSetCount,
    singleMateSetCount: sets.length - coPresentSetCount,
    sentenceEchoes: allEchoes.slice(
      0,
      clampLimit(options.maxResults, HOMOPHONE_DEFAULT_MAX_RESULTS),
    ),
    echoSentenceCount,
    summary,
    caveats: [...CAVEATS],
  };
}

// ---------------------------------------------------------------------------
// Segments (verse/chorus, scene/letter, chapter drafts…)
// ---------------------------------------------------------------------------

export interface HomophoneSegmentInput {
  label: string;
  text: string;
}

export interface HomophoneSegmentProfile {
  label: string;
  profile: HomophoneProfile;
}

export interface HomophoneSharedAcrossSegments {
  setId: string;
  setLabel: string;
  segmentLabels: string[];
  totalCount: number;
}

export interface HomophoneDominantTermShift {
  setId: string;
  setLabel: string;
  /** Per segment, the strictly dominant mate spelling of the set. */
  segmentDominants: { label: string; term: string; count: number }[];
}

export interface HomophoneSegmentsResult {
  segments: HomophoneSegmentProfile[];
  /** Sets present in two or more segments. */
  sharedSets: HomophoneSharedAcrossSegments[];
  /**
   * Sets whose dominant mate spelling changes between segments
   * (there in the verse, their in the chorus): a motif turning,
   * or a spelling habit slipping — the counts cannot say which.
   */
  dominantTermShifts: HomophoneDominantTermShift[];
  caveats: string[];
}

/** Sanitize segment input: labelled, non-empty text only. */
export function sanitizeHomophoneSegments(
  raw: unknown,
): HomophoneSegmentInput[] {
  if (!Array.isArray(raw)) return [];
  const clean: HomophoneSegmentInput[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const label = cleanText(item.label, 80);
    const text = typeof item.text === "string" && item.text.trim()
      ? item.text
      : undefined;
    if (!label || !text) continue;
    clean.push({ label, text });
  }
  return clean;
}

/**
 * Profile labelled segments side by side and report which sets
 * they share and where a set's dominant mate spelling shifts
 * between segments. Descriptive only: a shift is a motif or a
 * slip only in context, and this module does not decide which.
 */
export function analyzeHomophoneSegments(
  segments: readonly HomophoneSegmentInput[],
  options: HomophoneOptions = {},
): HomophoneSegmentsResult {
  const clean = sanitizeHomophoneSegments(segments);
  const profiles = clean.map((segment) => ({
    label: segment.label,
    profile: analyzeHomophones(segment.text, options),
  }));
  const shared = new Map<string, HomophoneSharedAcrossSegments>();
  const dominants = new Map<string, HomophoneDominantTermShift>();
  for (const { label, profile } of profiles) {
    for (const set of profile.sets) {
      let entry = shared.get(set.setId);
      if (!entry) {
        entry = {
          setId: set.setId,
          setLabel: set.setLabel,
          segmentLabels: [],
          totalCount: 0,
        };
        shared.set(set.setId, entry);
      }
      entry.segmentLabels.push(label);
      entry.totalCount += set.count;
      const [first, second] = set.forms;
      if (first && (!second || first.count > second.count)) {
        let shift = dominants.get(set.setId);
        if (!shift) {
          shift = {
            setId: set.setId,
            setLabel: set.setLabel,
            segmentDominants: [],
          };
          dominants.set(set.setId, shift);
        }
        shift.segmentDominants.push({
          label,
          term: first.term,
          count: first.count,
        });
      }
    }
  }
  return {
    segments: profiles,
    sharedSets: [...shared.values()]
      .filter((entry) => entry.segmentLabels.length >= 2)
      .sort(
        (x, y) =>
          y.segmentLabels.length - x.segmentLabels.length ||
          y.totalCount - x.totalCount ||
          x.setLabel.localeCompare(y.setLabel),
      ),
    dominantTermShifts: [...dominants.values()]
      .filter(
        (shift) =>
          shift.segmentDominants.length >= 2 &&
          new Set(shift.segmentDominants.map((s) => s.term)).size >= 2,
      )
      .sort((x, y) => x.setLabel.localeCompare(y.setLabel)),
    caveats: [...CAVEATS],
  };
}
