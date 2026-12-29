// VersoPad synonym depth (wave 18, lane 7) — near-synonym shade
// description for the Word Lab. Original logic and hand-authored
// tables; no external assets, datasets, or copied dictionary text.
//
// The flat thesaurus list (lexicon.ts / wordnet.ts) answers "which
// words are related to this one?" This module answers the writer's
// next question: "how do they differ?" Near-synonyms are grouped
// into sense-specific clusters (angry, say, walk, big, house…),
// and every member carries shade readings on four dimensions —
// intensity, formality, valence (connotation), and specificity —
// plus a short original note on the distinction that member keeps.
// On top of the tables sit a ranked candidate search toward a
// target shade, a two-word comparison, a substitution assessment
// (what shifts if this word replaces that one, in this sentence),
// confusable-pair distinctions (famous/notorious, childlike/
// childish), annotation of flat candidate lists from any thesaurus,
// and a descriptive profile of which clusters a passage draws on
// and how it varies or repeats within them.
//
// Descriptive, never prescriptive: no member is "better" than
// another. A hook may want the blunt word, a eulogy the euphemism,
// a child's narrator the broad word, a specialist the narrow one.
// Repetition inside a cluster is a motif or a tic only in context;
// variation is range or elegant-variation strain only in context.
// This module reports the shades and the counts; the writer judges.
//
// Honesty rules, mirroring registerDepth.ts / collocationDepth.ts /
// etymologyDepth.ts:
// - True synonyms barely exist. Every cluster member differs in at
//   least one dimension or in the company it keeps, and the notes
//   say where. "Close shade" means close on these four readings,
//   never interchangeable in every sentence.
// - Shade readings are hand-authored guidance on a 1–5 / −2..+2
//   scale, relative within a cluster, not measurements of English.
//   Intensity 4 in "angry" and intensity 4 in "big" are not the
//   same quantity; cross-cluster averages in a profile describe
//   the table's readings of the passage's hits, nothing more.
// - Clusters are sense-specific. A polysemous word (bright, cold,
//   hard) appears in each cluster for a different sense, and text
//   counting cannot tell which sense a passage used: such hits are
//   flagged ambiguous, attributed to the first listed cluster for
//   counting, and never silently resolved.
// - The built-in table is finite. A word's absence means only "not
//   in this table" — never that it has no synonyms or that a
//   candidate is wrong. annotateSynonymCandidates keeps unknown
//   candidates visible as unknown-shade instead of dropping them.
// - Word forms are not lemmatized. "Walked" does not match "walk"
//   unless a form is listed; substitution checks flag inflection
//   mismatches as a form question, not an error.
// - The caller's own lexicon (saved words with the writer's shade
//   readings, a domain glossary) wins over the built-in table
//   member for member: the writer's ear for their own vocabulary
//   is the authority here.
// - Valence readings describe common connotation, not a word's
//   worth and not any community's usage. Slang members are tagged
//   as guidance; slang belongs to communities and dates quickly.
//
// Scope: English surface forms. Text in other languages mostly
// reads as unlisted here, which the marked-token share makes
// visible rather than disguising as a finding.
//
// Pure functions only: no storage, no DOM, no clock, no randomness.
// PRIVACY: same limit as codex.ts — callers must not compute or
// store synonym profiles for locked private documents.

import { clampLimit } from "./modes";

// ---------------------------------------------------------------------------
// Vocabulary of the model
// ---------------------------------------------------------------------------

/** Built-in tables are hand-authored guidance; usage moves. */
export const SYNONYM_TABLES_VERSION = "synonym-depth-1";
export const SYNONYM_TABLES_REVIEW_DUE = "2027-12-29";

export type SynonymPos =
  | "adjective"
  | "verb"
  | "noun"
  | "adverb"
  | "phrase";

export const SYNONYM_POSES: readonly SynonymPos[] = [
  "adjective", "verb", "noun", "adverb", "phrase",
];

export type SynonymRegister =
  | "slang"
  | "informal"
  | "neutral"
  | "formal"
  | "literary"
  | "technical";

export const SYNONYM_REGISTERS: readonly SynonymRegister[] = [
  "slang", "informal", "neutral", "formal", "literary", "technical",
];

/**
 * The four shade dimensions. Intensity and specificity run 1–5;
 * formality and valence run −2..+2 with 0 as the everyday middle.
 * Readings are relative within a cluster (see module header).
 */
export type SynonymDimension =
  | "intensity"
  | "formality"
  | "valence"
  | "specificity";

export interface SynonymDimensionInfo {
  dimension: SynonymDimension;
  label: string;
  min: number;
  max: number;
  lowLabel: string;
  highLabel: string;
  description: string;
}

export const SYNONYM_DIMENSIONS: readonly SynonymDimensionInfo[] = [
  { dimension: "intensity", label: "Intensity", min: 1, max: 5, lowLabel: "mild", highLabel: "extreme", description: "How strongly the word states the shared sense, relative to its cluster: annoyed is mild anger, furious is extreme anger." },
  { dimension: "formality", label: "Formality", min: -2, max: 2, lowLabel: "slang / casual", highLabel: "formal / literary", description: "Where the word sits between street speech and official or literary prose: buy, purchase; kid, child, offspring." },
  { dimension: "valence", label: "Valence (connotation)", min: -2, max: 2, lowLabel: "negative colouring", highLabel: "positive colouring", description: "The approval or disapproval the word itself carries beyond the shared sense: slender approves, skinny does not; famous and notorious split here." },
  { dimension: "specificity", label: "Specificity", min: 1, max: 5, lowLabel: "broad", highLabel: "narrow", description: "How much of the sense the word pins down: thing and stuff are broad, keepsake and heirloom are narrow. Narrow words exclude cases broad words include." },
];

const DIMENSION_INFO = new Map(SYNONYM_DIMENSIONS.map((d) => [d.dimension, d]));
const POS_SET = new Set<string>(SYNONYM_POSES);
const REGISTER_SET = new Set<string>(SYNONYM_REGISTERS);

/** Below this many words a profile is labelled a small sample. */
export const SYNONYM_DEFAULT_SMALL_SAMPLE_WORDS = 50;
/** Default list cap; counts always cover the whole text. */
export const SYNONYM_DEFAULT_MAX_RESULTS = 50;
/** Default evidence cap; counts are never capped. */
export const SYNONYM_DEFAULT_MAX_OCCURRENCES = 200;
/** Default word cap for one analysis; truncation is reported. */
export const SYNONYM_DEFAULT_MAX_WORDS = 60000;

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface SynonymMember {
  /** Word or short phrase, normalized (lowercase). */
  term: string;
  /** 1 (mild) .. 5 (extreme), relative within the cluster. */
  intensity: number;
  /** −2 (slang/casual) .. +2 (formal/literary). */
  formality: number;
  /** −2 (negative colouring) .. +2 (positive colouring). */
  valence: number;
  /** 1 (broad) .. 5 (narrow). */
  specificity: number;
  register: SynonymRegister;
  /** The distinction this member keeps, in original wording. */
  note: string;
  /**
   * Substitution caution: grammar pattern, typical subject/object,
   * or sense trap a swap must respect. Absent when none is listed.
   */
  caution?: string;
  source: "built-in" | "caller";
}

export interface SynonymCluster {
  /** Stable kebab-case id, e.g. "angry", "say", "house-home". */
  id: string;
  /** Display label, e.g. "Angry". */
  label: string;
  pos: SynonymPos;
  /** The shared sense this cluster covers, in original wording. */
  sense: string;
  members: readonly SynonymMember[];
  source: "built-in" | "caller";
}

/**
 * One caller-supplied member. Entries sharing a clusterId form or
 * extend a cluster; a caller member replaces the built-in member
 * with the same clusterId + term. label/pos/sense describe a new
 * cluster and are ignored for a built-in clusterId.
 */
export interface SynonymLexiconEntry {
  clusterId: string;
  term: string;
  intensity?: number;
  formality?: number;
  valence?: number;
  specificity?: number;
  register?: SynonymRegister;
  note?: string;
  caution?: string;
  label?: string;
  pos?: SynonymPos;
  sense?: string;
}

export interface SynonymOptions {
  /** Writer-tagged members; win over the built-in table. */
  lexicon?: readonly SynonymLexiconEntry[];
  /** Allowlist of registers for candidate lists. Default: all. */
  registers?: readonly SynonymRegister[];
  /** Allowlist of parts of speech for candidate lists. Default: all. */
  poses?: readonly SynonymPos[];
  /** List cap (max 1000). Default 50; counts are never capped. */
  maxResults?: number;
  /** Evidence cap for text profiles. Default 200. */
  maxOccurrences?: number;
  /** Word cap for one analysis. Default 60000. */
  maxWords?: number;
  /** Small-sample word threshold. Default 50. */
  smallSampleWords?: number;
}

/** Signed per-dimension difference (b − a) between two members. */
export interface SynonymShadeDelta {
  intensity: number;
  formality: number;
  valence: number;
  specificity: number;
}

export interface SynonymCandidate {
  term: string;
  clusterId: string;
  clusterLabel: string;
  pos: SynonymPos;
  member: SynonymMember;
  /** Shade distance from the query member (0 = same readings). */
  distance: number;
  /** Candidate minus query, per dimension. */
  delta: SynonymShadeDelta;
  /** Plain-language reasons for the ranking, e.g. "more intense". */
  reasons: string[];
}

const CAVEATS: readonly string[] = [
  "Shade readings are hand-authored guidance, relative within each cluster — not measurements, and not comparable across clusters.",
  "Close shade is not interchangeable: collocation, grammar pattern, and sense can still block a swap.",
  "Absence from the table means only \"not listed here\"; English synonymy is far larger than any shipped table.",
  "Polysemous words sit in several clusters; a text hit cannot tell which sense was used and is flagged ambiguous.",
];

// ---------------------------------------------------------------------------
// Built-in tables (hand-authored; original wording in every note)
//
// Member tuple: [term, intensity, formality, valence, specificity,
// note, register?, caution?]. Register defaults from formality
// (−2 slang, −1 informal, 0 neutral, +1/+2 formal) unless given.
// ---------------------------------------------------------------------------

type MemberTuple = readonly [
  term: string,
  intensity: number,
  formality: number,
  valence: number,
  specificity: number,
  note: string,
  register?: SynonymRegister,
  caution?: string,
];

interface ClusterSpec {
  id: string;
  label: string;
  pos: SynonymPos;
  sense: string;
  members: readonly MemberTuple[];
}

const registerFromFormality = (formality: number): SynonymRegister =>
  formality <= -2 ? "slang"
  : formality === -1 ? "informal"
  : formality === 0 ? "neutral"
  : "formal";

const CLUSTER_SPECS: readonly ClusterSpec[] = [
  {
    id: "happy", label: "Happy", pos: "adjective",
    sense: "Feeling or showing pleasure and contentment.",
    members: [
      ["glad", 2, 0, 1, 2, "Pleased about something in particular; glad takes a reason (glad you came).", undefined, "Usually predicative: \"a glad man\" sounds dated."],
      ["happy", 3, 0, 1, 1, "The everyday middle word, broad enough for a mood, a marriage, or a coincidence."],
      ["cheerful", 3, 0, 2, 3, "Bright in manner as much as in feeling; describes a face or a room, not only a heart."],
      ["delighted", 4, 1, 2, 3, "Strong pleasure, often at news or an offer; a polite word doing warm work."],
      ["joyful", 4, 1, 2, 3, "Deep, lifted happiness; leans literary or ceremonial next to happy."],
      ["elated", 5, 1, 2, 4, "Triumphant lift after success; needs an occasion, not just a temperament."],
      ["ecstatic", 5, 0, 2, 4, "Beyond ordinary pleasure, almost out of oneself; easy to overspend."],
      ["content", 2, 0, 1, 3, "Quiet satisfaction without wanting more; lower flame than happy, and proud of it."],
      ["thrilled", 4, -1, 2, 3, "Excited pleasure with a shiver in it; the fan's and the winner's word."],
      ["stoked", 4, -2, 2, 3, "Slang excitement, surf-and-skate lineage; dates and places the speaker."],
    ],
  },
  {
    id: "sad", label: "Sad", pos: "adjective",
    sense: "Feeling or showing sorrow or unhappiness.",
    members: [
      ["down", 2, -1, 0, 2, "Low spirits in casual dress; down about something, down for a day."],
      ["sad", 3, 0, -1, 1, "The broad middle word for people, songs, and endings alike."],
      ["unhappy", 3, 0, -1, 2, "Sad with a cause attached; unhappy with a decision, unhappy in a marriage."],
      ["sorrowful", 4, 2, -1, 3, "Grief with ceremony in it; belongs to elegy more than to texting.", "literary"],
      ["miserable", 4, 0, -2, 3, "Wretched and uncomfortable, body included: cold, wet, and miserable."],
      ["heartbroken", 5, 0, -2, 4, "Grief at a loss, usually of love; claims the heart specifically."],
      ["devastated", 5, 0, -2, 4, "Flattened by news; the disaster metaphor is still audible."],
      ["gloomy", 3, 0, -1, 3, "Dark-weather sadness; fits rooms, forecasts, and outlooks as well as people."],
      ["melancholy", 3, 2, 0, 4, "Reflective, almost savoured sadness; a mood with a long literary pedigree.", "literary"],
      ["bummed", 3, -2, -1, 3, "Slang disappointment, smaller than it sounds; bummed out about a plan."],
    ],
  },
  {
    id: "angry", label: "Angry", pos: "adjective",
    sense: "Feeling strong displeasure or hostility.",
    members: [
      ["annoyed", 2, 0, -1, 3, "Irritated by a specific bother; the smallest honest anger."],
      ["cross", 2, 0, -1, 3, "Mildly angry, British-leaning; a cross word, a cross parent."],
      ["mad", 3, -1, -1, 2, "Everyday American anger; in British ears it can still mean insane."],
      ["angry", 3, 0, -1, 1, "The neutral centre; angry at a person, angry about a thing."],
      ["furious", 5, 0, -2, 3, "Anger at full blaze; furious letters get written and unsent."],
      ["livid", 5, 0, -2, 4, "So angry the colour drains or floods; a face word as much as a feeling word."],
      ["enraged", 5, 1, -2, 3, "Formal fury, often with a cause stated: enraged by the verdict."],
      ["irate", 4, 1, -1, 4, "The official-report word: an irate customer, an irate letter to the editor."],
      ["fed up", 3, -1, -1, 4, "Anger from accumulation, not one spark; fed up with waiting, with excuses."],
      ["pissed", 4, -2, -2, 3, "Slang anger in American use; in British use it means drunk.", "slang", "Region flips the sense: angry (US) versus drunk (UK)."],
    ],
  },
  {
    id: "afraid", label: "Afraid", pos: "adjective",
    sense: "Feeling fear or anxiety about something.",
    members: [
      ["nervous", 2, 0, -1, 3, "Anxious before an event; nerves, not yet fear of a thing."],
      ["uneasy", 2, 0, -1, 3, "A low, unnamed discomfort; uneasy about a silence, a stranger."],
      ["afraid", 3, 0, -1, 2, "The plain word; afraid of spiders, afraid to ask, afraid that…"],
      ["scared", 3, -1, -1, 2, "Afraid in casual dress, with a startle in it; scared stiff, scared to death."],
      ["frightened", 4, 0, -1, 3, "A sudden fear, often of a moment: frightened by a noise."],
      ["terrified", 5, 0, -2, 3, "Fear that takes the body over; terrified of heights, of the dark."],
      ["petrified", 5, 0, -2, 4, "Frozen still by fear; the stone metaphor is the point."],
      ["anxious", 3, 0, -1, 3, "Worry stretched over time; anxious about the future more than a moment."],
      ["spooked", 3, -1, -1, 4, "Startled into wariness, horses and people alike; something unseen did it."],
    ],
  },
  {
    id: "tired", label: "Tired", pos: "adjective",
    sense: "Needing rest or sleep; worn down by effort.",
    members: [
      ["sleepy", 2, 0, 0, 3, "Ready for sleep specifically; a child, a driver, a warm room."],
      ["tired", 3, 0, -1, 1, "The broad word: tired legs, tired eyes, tired of waiting."],
      ["weary", 3, 1, -1, 3, "Tired with duration in it; weary of the road, weary of explaining.", "literary"],
      ["exhausted", 5, 0, -2, 3, "Nothing left in the tank; exhausted by work, by grief, by options."],
      ["drained", 4, 0, -2, 4, "Emptied out, often emotionally; drained after the visit, the shift, the call."],
      ["worn out", 4, -1, -1, 3, "Used up like a shoe or a battery; also what things, not only people, get."],
      ["beat", 3, -2, -1, 3, "Slang tired, American and musical; \"I'm beat\" ends the night."],
      ["fatigued", 4, 1, -1, 4, "The clinical and official word: fatigued drivers, muscle fatigue.", "technical"],
    ],
  },
  {
    id: "big", label: "Big", pos: "adjective",
    sense: "Large in size, amount, or importance.",
    members: [
      ["big", 3, 0, 0, 1, "The everyday word; big house, big deal, big sister — size and weight both."],
      ["large", 3, 0, 0, 2, "Big with a measuring tape nearby; large print, a large family."],
      ["huge", 4, 0, 0, 2, "Well past big; huge relief, huge mistake — importance included."],
      ["enormous", 5, 0, 0, 3, "So large it strains the frame; enormous pressure, enormous eyes."],
      ["immense", 5, 1, 0, 3, "Vast beyond measuring; immense gratitude, immense distance."],
      ["massive", 5, 0, 0, 3, "Big with weight and solidity; a massive door, a massive failure."],
      ["vast", 5, 1, 0, 4, "Spread-out largeness: a vast plain, a vast majority, vast sums."],
      ["giant", 4, 0, 0, 3, "Big as a creature from stories; a giant pumpkin, a giant of the field."],
      ["sizable", 3, 1, 0, 4, "Respectably large, counted rather than felt; a sizable donation."],
      ["whopping", 4, -1, 0, 4, "Casual, grinning largeness; a whopping bill, a whopping lie."],
    ],
  },
  {
    id: "small", label: "Small", pos: "adjective",
    sense: "Little in size, amount, or importance.",
    members: [
      ["small", 3, 0, 0, 1, "The neutral centre; small print, a small kindness, a small hours."],
      ["little", 3, 0, 1, 2, "Small with affection or pity in it; a little house, poor little thing."],
      ["tiny", 4, 0, 1, 3, "Very small, often endearing; tiny hands, a tiny bit."],
      ["minute", 5, 1, 0, 4, "Extremely small and precise; minute quantities, minute detail.", undefined, "Pronounced my-NOOT; spelling collides with the time word."],
      ["microscopic", 5, 0, 0, 4, "Too small to see unaided, or jokingly so; microscopic chances."],
      ["petite", 3, 0, 1, 4, "Small and neat, mostly of people and clothing sizes; a compliment by design."],
      ["compact", 3, 0, 1, 4, "Small because efficiently packed; a compact car, a compact argument."],
      ["slight", 2, 0, 0, 3, "Small in degree or build; a slight delay, a slight figure."],
      ["meager", 3, 1, -2, 4, "Too little, and meanly so; meager wages, a meager meal."],
      ["teeny", 4, -1, 1, 3, "Playful tiny; teeny-tiny is its usual partner."],
    ],
  },
  {
    id: "fast", label: "Fast", pos: "adjective",
    sense: "Moving or happening at high speed.",
    members: [
      ["quick", 3, 0, 1, 2, "Fast over a short span; a quick look, quick hands, a quick wit."],
      ["fast", 3, 0, 0, 1, "The broad word; a fast car, a fast life, fast friends."],
      ["rapid", 4, 1, 0, 3, "Fast as a rate; rapid growth, rapid fire, rapid transit."],
      ["swift", 4, 1, 1, 3, "Fast and smooth, with grace in it; a swift reply, swift justice.", "literary"],
      ["speedy", 3, 0, 1, 3, "Fast in a friendly, wishing-well way; a speedy recovery."],
      ["brisk", 3, 0, 1, 4, "Energetically quick; a brisk walk, brisk business, a brisk wind."],
      ["hasty", 3, 0, -1, 4, "Too fast to be careful; a hasty decision, a hasty retreat."],
      ["blazing", 5, -1, 1, 4, "Slang-adjacent extreme speed; blazing fast, a blazing trail."],
    ],
  },
  {
    id: "slow", label: "Slow", pos: "adjective",
    sense: "Moving or happening at low speed, or taking long.",
    members: [
      ["slow", 3, 0, 0, 1, "The plain word; a slow train, a slow burn, slow to anger."],
      ["gradual", 2, 0, 0, 3, "Slow by steps; a gradual change, a gradual slope."],
      ["leisurely", 2, 0, 2, 4, "Slow on purpose and enjoying it; a leisurely breakfast."],
      ["sluggish", 3, 0, -1, 4, "Slow and unwilling, like a cold engine; sluggish sales, a sluggish river."],
      ["plodding", 3, 0, -1, 4, "Slow, heavy, and dull; a plodding plot, plodding footsteps."],
      ["glacial", 5, 0, -1, 4, "Slow as ice that reshapes valleys; glacial progress, a glacial pace."],
      ["unhurried", 2, 1, 1, 4, "Calmly not rushing; an unhurried voice, an unhurried morning."],
      ["poky", 3, -1, -1, 4, "Annoyingly slow, small-scale; a poky elevator, poky traffic."],
    ],
  },
  {
    id: "strong", label: "Strong", pos: "adjective",
    sense: "Having power, force, or intensity.",
    members: [
      ["strong", 3, 0, 1, 1, "The broad word; strong arms, strong coffee, a strong case."],
      ["sturdy", 3, 0, 1, 4, "Built to bear weight without drama; a sturdy table, sturdy boots."],
      ["tough", 3, 0, 1, 3, "Hard to break or beat; tough meat, a tough opponent, tough luck."],
      ["powerful", 4, 0, 1, 3, "Strong with reach; a powerful engine, a powerful voice, powerful friends."],
      ["mighty", 5, 1, 1, 3, "Great-force strong, storybook scale; a mighty river, a mighty blow.", "literary"],
      ["potent", 4, 1, 0, 4, "Strong in effect per dose; a potent drug, a potent symbol."],
      ["intense", 4, 0, 0, 3, "Strong in concentration; intense heat, intense eyes, an intense week."],
      ["burly", 3, 0, 0, 4, "Big-bodied strong; a burly guard, burly arms."],
      ["jacked", 4, -2, 1, 4, "Slang muscular; gym-built and showing it."],
    ],
  },
  {
    id: "weak", label: "Weak", pos: "adjective",
    sense: "Lacking strength, force, or intensity.",
    members: [
      ["weak", 3, 0, -1, 1, "The plain word; weak tea, a weak grip, a weak excuse."],
      ["feeble", 4, 0, -2, 3, "Weak with pity or contempt in it; a feeble attempt, a feeble voice."],
      ["frail", 3, 0, -1, 4, "Delicately breakable; frail health, a frail old man, frail hopes."],
      ["faint", 2, 0, 0, 3, "Barely perceptible; a faint smell, a faint hope, faint praise."],
      ["flimsy", 3, 0, -2, 4, "Thin and unconvincing; a flimsy excuse, flimsy fabric."],
      ["puny", 4, -1, -2, 4, "Contemptibly small and weak; puny arms, a puny effort."],
      ["delicate", 2, 0, 1, 4, "Weak in a fine, careful way; delicate china, a delicate balance."],
      ["fragile", 3, 0, -1, 3, "Easily broken, things and egos alike; fragile peace, fragile bones."],
    ],
  },
  {
    id: "smart", label: "Smart", pos: "adjective",
    sense: "Having or showing intelligence and quick understanding.",
    members: [
      ["smart", 3, 0, 1, 2, "Everyday intelligence, school and street both; a smart kid, a smart move."],
      ["clever", 3, 0, 1, 3, "Quick and inventive, sometimes too pleased with itself; a clever trick."],
      ["bright", 3, 0, 1, 3, "Quick to learn, with light in the metaphor; a bright student."],
      ["intelligent", 3, 1, 1, 3, "The formal measure word; intelligent design debates aside, it tests and scores."],
      ["brilliant", 5, 0, 2, 3, "Outstandingly smart, or outstanding full stop in British praise."],
      ["sharp", 4, 0, 1, 4, "Fast and exact in noticing; a sharp mind, sharp questions."],
      ["wise", 4, 0, 2, 4, "Judgment earned over time, not speed; a wise old head, wise counsel."],
      ["shrewd", 4, 0, 0, 4, "Smart about advantage; a shrewd deal, a shrewd judge of people."],
      ["brainy", 3, -1, 1, 3, "Casual, slightly teasing smart; the brainy one in the group."],
      ["genius", 5, 0, 2, 4, "Rare, original, field-changing smart; spent loosely, it inflates.", undefined, "Also a noun; \"a genius idea\" is the adjective use."],
    ],
  },
  {
    id: "beautiful", label: "Beautiful", pos: "adjective",
    sense: "Pleasing to look at or hear; aesthetically fine.",
    members: [
      ["pretty", 2, 0, 1, 2, "Pleasing in a light, surface way; a pretty face, a pretty tune."],
      ["lovely", 3, 0, 2, 2, "Warmly pleasing; a lovely evening, a lovely voice, lovely manners."],
      ["beautiful", 4, 0, 2, 2, "The full word; beautiful hands, a beautiful proof, a beautiful day."],
      ["gorgeous", 5, 0, 2, 3, "Richly, strikingly beautiful; gorgeous hair, a gorgeous sunset."],
      ["stunning", 5, 0, 2, 3, "Beautiful enough to stop you; a stunning dress, a stunning view."],
      ["handsome", 3, 0, 1, 3, "Well-proportioned good looks, traditionally masculine, also sums of money."],
      ["elegant", 4, 1, 2, 4, "Beautiful through restraint and line; an elegant solution, elegant dress."],
      ["radiant", 4, 1, 2, 4, "Glowing from within; a radiant bride, radiant health.", "literary"],
      ["cute", 2, -1, 1, 3, "Small-scale charm; a cute kid, a cute apartment — praise with a ceiling."],
      ["fine", 3, -1, 1, 3, "Slang-adjacent attractive, person-focused; \"he is fine\" is not about health."],
    ],
  },
  {
    id: "rich", label: "Rich", pos: "adjective",
    sense: "Having much money or valuable possessions.",
    members: [
      ["comfortable", 2, 0, 1, 4, "Euphemism for well-off without display; a comfortable retirement."],
      ["well-off", 3, 0, 1, 3, "The polite middle; well-off parents, a well-off suburb."],
      ["rich", 4, 0, 0, 2, "The plain word; rich soil and rich cake borrow its abundance."],
      ["wealthy", 4, 1, 1, 3, "Rich in the formal register; a wealthy family, wealthy nations."],
      ["affluent", 4, 1, 1, 4, "The sociologist's rich; affluent areas, affluent consumers."],
      ["loaded", 5, -1, 0, 4, "Casual, heavy with money; loaded parents, loaded dice nearby."],
      ["filthy rich", 5, -1, -1, 4, "Rich past decency, said with envy or disgust; the filth is moral."],
      ["prosperous", 3, 1, 2, 4, "Thriving rather than merely holding money; a prosperous town, prosperous years."],
    ],
  },
  {
    id: "poor", label: "Poor", pos: "adjective",
    sense: "Having little money or few possessions.",
    members: [
      ["poor", 3, 0, -1, 2, "The plain word; poor soil and poor health borrow its lack."],
      ["broke", 3, -1, -1, 4, "Temporarily out of money; broke until payday, not a life sentence."],
      ["hard up", 3, -1, -1, 4, "Short of money right now; hard up for cash, for ideas."],
      ["impoverished", 4, 1, -2, 4, "The report word; impoverished neighbourhoods, impoverished soil."],
      ["destitute", 5, 1, -2, 4, "Without the basics at all; destitute families, left destitute."],
      ["needy", 3, 0, -1, 3, "In need of help, money or attention; the needy as a class noun dates it."],
      ["penniless", 5, 1, -2, 4, "Not a coin to the name; a penniless poet, penniless and proud.", "literary"],
      ["strapped", 3, -1, -1, 4, "Casual tightness; strapped for cash, cash-strapped councils."],
    ],
  },
  {
    id: "old", label: "Old", pos: "adjective",
    sense: "Having lived or existed for a long time.",
    members: [
      ["old", 3, 0, 0, 1, "The broad word; old friends are not aged friends, and old news is neither."],
      ["elderly", 3, 1, 0, 4, "Polite for old people; an elderly couple, elderly care."],
      ["aged", 4, 1, 0, 3, "Old with years counted; aged cheese, an aged parent.", undefined, "Pronounced AY-jid for people, aijed for cheese."],
      ["ancient", 5, 0, 0, 3, "Very old, civilisations first; an ancient oak, ancient history, ancient jokes."],
      ["antique", 4, 0, 1, 4, "Old and collectible; an antique chair is worth more for its age."],
      ["vintage", 3, 0, 2, 4, "Old in the best year sense; vintage wine, vintage denim, vintage performance."],
      ["elder", 3, 1, 1, 4, "Older within a family or rank; an elder sister, village elders."],
      ["decrepit", 5, 0, -2, 4, "Old and falling apart; a decrepit house, a decrepit bus."],
    ],
  },
  {
    id: "new", label: "New", pos: "adjective",
    sense: "Recently made, arrived, or encountered.",
    members: [
      ["new", 3, 0, 0, 1, "The plain word; a new job, new potatoes, new to the city."],
      ["fresh", 3, 0, 1, 3, "New and unspoiled; fresh bread, fresh evidence, a fresh start."],
      ["novel", 4, 1, 1, 4, "New in kind, not just in time; a novel approach, a novel virus."],
      ["original", 4, 0, 1, 4, "First of its kind or uncopied; an original idea, the original cast."],
      ["brand-new", 4, -1, 1, 3, "Emphatically unused; brand-new shoes, a brand-new baby."],
      ["recent", 2, 0, 0, 3, "New in time only; recent events, a recent graduate."],
      ["modern", 3, 0, 1, 3, "Of the present era and its style; modern art, modern plumbing."],
      ["innovative", 4, 1, 2, 4, "New and useful, boardroom praise; innovative design, innovative teaching."],
    ],
  },
  {
    id: "hot", label: "Hot", pos: "adjective",
    sense: "High in temperature.",
    members: [
      ["warm", 2, 0, 1, 2, "Comfortably heated; warm hands, a warm welcome borrows the comfort."],
      ["hot", 4, 0, 0, 2, "The plain word; a hot stove, a hot day, hot gossip at the edges."],
      ["boiling", 5, 0, -1, 4, "At water's limit, or complaining so; boiling soup, a boiling room."],
      ["scorching", 5, 0, -1, 4, "Hot enough to burn surfaces; scorching sun, a scorching review."],
      ["sweltering", 5, 0, -2, 4, "Hot and airless, suffering included; a sweltering night, sweltering crowds."],
      ["heated", 3, 0, 0, 3, "Made hot on purpose; a heated pool, a heated argument."],
      ["balmy", 2, 1, 2, 4, "Pleasantly warm, evening air; a balmy breeze, balmy weather.", "literary"],
      ["fiery", 5, 0, -1, 4, "Hot as flame itself; a fiery sunset, a fiery temper."],
    ],
  },
  {
    id: "cold", label: "Cold", pos: "adjective",
    sense: "Low in temperature.",
    members: [
      ["cool", 2, 0, 1, 2, "Pleasantly below warm; a cool breeze, a cool head borrows the calm."],
      ["chilly", 3, 0, -1, 3, "Uncomfortably cool; a chilly morning, a chilly reception."],
      ["cold", 4, 0, -1, 2, "The plain word; cold hands, cold coffee, a cold stare at the edges."],
      ["freezing", 5, 0, -2, 3, "At or below ice point, or complaining so; freezing rain, freezing rooms."],
      ["frigid", 5, 1, -2, 4, "Bitterly cold, formal edge; frigid air, a frigid welcome."],
      ["icy", 4, 0, -1, 4, "Cold with ice in it; icy roads, an icy voice."],
      ["frosty", 3, 0, -1, 4, "Cold with frost on surfaces; a frosty field, a frosty silence."],
      ["brisk", 2, 0, 1, 4, "Freshly cold and enlivening; a brisk wind, brisk air."],
    ],
  },
  {
    id: "distant", label: "Distant / cold (manner)", pos: "adjective",
    sense: "Emotionally reserved or unfriendly in manner.",
    members: [
      ["reserved", 2, 0, 0, 3, "Quiet about feelings by temperament; a reserved man, reserved praise."],
      ["distant", 3, 0, -1, 3, "Present but far away; a distant father, a distant smile."],
      ["cold", 4, 0, -2, 3, "No warmth offered; a cold stare, cold comfort, cold shoulders."],
      ["aloof", 3, 1, -1, 4, "Above the fray, or seeming so; aloof officials, an aloof cat."],
      ["standoffish", 3, -1, -1, 4, "Casual word for keeping people at arm's length; standoffish at parties."],
      ["unfriendly", 3, 0, -2, 2, "The plain negative; an unfriendly town, an unfriendly dog."],
      ["hostile", 5, 0, -2, 3, "Actively against you; a hostile crowd, a hostile takeover."],
      ["icy", 4, 0, -2, 4, "Polite surface, frost underneath; an icy reply, icy politeness."],
    ],
  },
  {
    id: "kind", label: "Kind", pos: "adjective",
    sense: "Generous and considerate toward others.",
    members: [
      ["nice", 2, 0, 1, 1, "Pleasant and agreeable, the mildest praise; a nice man, a nice day."],
      ["kind", 3, 0, 2, 2, "Actively considerate; kind words, kind to animals, kind eyes."],
      ["gentle", 3, 0, 2, 3, "Soft in touch and temper; a gentle voice, gentle hands."],
      ["generous", 4, 0, 2, 3, "Giving beyond the ask; generous portions, a generous reading."],
      ["compassionate", 4, 1, 2, 4, "Feeling with sufferers and acting; compassionate care, compassionate leave."],
      ["warm", 3, 0, 2, 3, "Welcoming in manner; a warm host, a warm welcome."],
      ["thoughtful", 3, 0, 2, 4, "Kind by anticipation; a thoughtful gift, thoughtful of you."],
      ["sweet", 3, -1, 2, 3, "Affectionate praise, person-sized; a sweet kid, sweet of you."],
      ["benevolent", 4, 1, 2, 4, "Kind from a position of power; a benevolent ruler, benevolent funds.", "literary"],
    ],
  },
  {
    id: "brave", label: "Brave", pos: "adjective",
    sense: "Facing danger or difficulty without shrinking.",
    members: [
      ["bold", 3, 0, 1, 3, "Willing to risk notice; a bold plan, bold colours, bold print."],
      ["brave", 4, 0, 2, 2, "The plain honour word; brave soldiers, a brave face, brave words."],
      ["courageous", 4, 1, 2, 3, "Brave in the formal register; courageous reporting, a courageous stand."],
      ["fearless", 5, 0, 2, 3, "Without fear at all, or performing so; a fearless climber, fearless honesty."],
      ["daring", 4, 0, 1, 4, "Brave with flair and risk appetite; a daring rescue, a daring neckline."],
      ["gutsy", 4, -1, 1, 4, "Casual, gut-level courage; a gutsy call, a gutsy performance."],
      ["valiant", 5, 2, 2, 4, "Brave in the old heroic key; a valiant effort, valiant knights.", "literary"],
      ["plucky", 3, -1, 2, 4, "Small but game; a plucky underdog, plucky resistance."],
    ],
  },
  {
    id: "strange", label: "Strange", pos: "adjective",
    sense: "Unusual or hard to understand.",
    members: [
      ["odd", 3, 0, 0, 2, "Slightly off pattern; an odd noise, odd socks, odd one out."],
      ["strange", 3, 0, 0, 2, "The plain word; a strange town, strange dreams, strange to say."],
      ["weird", 4, -1, 0, 3, "Strange with a shiver or a grin; weird dreams, keep it weird."],
      ["peculiar", 3, 1, 0, 3, "Distinctly unusual, formal edge; a peculiar smell, peculiar to the region."],
      ["bizarre", 5, 0, -1, 4, "Strange past explaining; a bizarre coincidence, bizarre behaviour."],
      ["eerie", 4, 0, -1, 4, "Strange in a haunted way; an eerie silence, an eerie resemblance."],
      ["uncanny", 4, 1, 0, 4, "Strangely exact or knowing; an uncanny likeness, uncanny timing.", "literary"],
      ["curious", 2, 1, 0, 3, "Strange enough to inspect; a curious fact, curious behaviour."],
    ],
  },
  {
    id: "funny", label: "Funny", pos: "adjective",
    sense: "Causing laughter or amusement.",
    members: [
      ["amusing", 2, 0, 1, 3, "Mildly entertaining; an amusing story, an amusing mistake."],
      ["funny", 3, 0, 1, 2, "The everyday word; a funny joke, a funny face, funny money at the edges."],
      ["hilarious", 5, 0, 2, 3, "Laughter that takes over; a hilarious film, hilarious timing."],
      ["witty", 4, 0, 2, 4, "Clever-funny, words doing the work; witty dialogue, a witty host."],
      ["comical", 3, 0, 1, 4, "Funny to look at; a comical hat, comical expressions."],
      ["humorous", 3, 1, 1, 3, "The formal label; a humorous essay, humorous intent."],
      ["side-splitting", 5, -1, 2, 4, "Casual extreme; side-splitting laughter, a side-splitting scene."],
      ["droll", 3, 1, 1, 4, "Dry, odd, understated funny; a droll remark, droll delivery.", "literary"],
    ],
  },
  {
    id: "important", label: "Important", pos: "adjective",
    sense: "Of great significance or consequence.",
    members: [
      ["important", 3, 0, 0, 1, "The plain word; an important meeting, important to note."],
      ["significant", 4, 1, 0, 3, "Important with evidence nearby; a significant change, significant figures."],
      ["major", 4, 0, 0, 3, "Large in scale or rank; a major road, a major decision."],
      ["vital", 5, 0, 0, 4, "Life-or-death important; vital organs, vital information."],
      ["crucial", 5, 0, 0, 4, "The turning point depends on it; a crucial vote, crucial evidence."],
      ["essential", 4, 0, 0, 4, "Cannot do without it; essential supplies, essential reading."],
      ["key", 4, 0, 1, 4, "Unlocks the rest; a key witness, key findings."],
      ["momentous", 5, 1, 0, 4, "History-sized; a momentous occasion, a momentous decision.", "literary"],
      ["big", 3, -1, 0, 2, "Casual importance; a big game, a big night, big news."],
    ],
  },
  {
    id: "difficult", label: "Difficult", pos: "adjective",
    sense: "Hard to do, understand, or deal with.",
    members: [
      ["tricky", 3, -1, 0, 3, "Hard in a fiddly, trap-set way; a tricky question, tricky parking."],
      ["hard", 3, 0, 0, 2, "The plain word; hard work, hard to say, hard times."],
      ["difficult", 3, 0, 0, 2, "Hard in the formal register; a difficult child, difficult terrain."],
      ["tough", 4, 0, 0, 3, "Hard and wearing; a tough exam, tough choices, a tough neighbourhood."],
      ["challenging", 3, 1, 1, 3, "Difficult as a compliment or euphemism; a challenging role, challenging behaviour."],
      ["arduous", 5, 1, -1, 4, "Long and exhausting hard; an arduous journey, arduous training.", "literary"],
      ["gruelling", 5, 0, -2, 4, "Punishingly hard over time; a gruelling schedule, gruelling heat."],
      ["complex", 3, 0, 0, 4, "Hard because many parts interact; a complex system, complex feelings."],
    ],
  },
  {
    id: "easy", label: "Easy", pos: "adjective",
    sense: "Not hard to do or understand.",
    members: [
      ["easy", 3, 0, 1, 2, "The plain word; an easy win, easy money, easy on the eyes."],
      ["simple", 3, 0, 1, 3, "Easy because uncomplicated; a simple recipe, simple pleasures."],
      ["effortless", 4, 0, 2, 4, "Easy-looking mastery; effortless style, an effortless victory."],
      ["straightforward", 3, 0, 1, 4, "No hidden turns; a straightforward answer, a straightforward process."],
      ["painless", 3, 0, 1, 4, "Easy because nothing hurt; a painless process, painless dentistry."],
      ["a breeze", 4, -1, 1, 4, "Casual, airy ease; the exam was a breeze.", undefined, "Predicative phrase: \"a breeze exam\" does not work."],
      ["child's play", 4, -1, 0, 4, "So easy a child could do it, said to shrink the task.", undefined, "Predicative phrase, usually after \"was/is\"."],
      ["undemanding", 2, 1, 0, 4, "Asking little of you; an undemanding job, undemanding company."],
    ],
  },
  {
    id: "say", label: "Say", pos: "verb",
    sense: "Utter words; express in speech.",
    members: [
      ["say", 2, 0, 0, 1, "The neutral carrier; say a word, say hello, they say that…"],
      ["tell", 2, 0, 0, 2, "Say to someone, with content; tell a story, tell me the truth.", undefined, "Takes a person object: tell me, not tell to me."],
      ["speak", 2, 0, 0, 2, "The act and ability; speak English, speak up, speak of the devil."],
      ["talk", 2, 0, 0, 2, "Conversation-length saying; talk it over, talk shop, small talk."],
      ["whisper", 2, 0, 0, 4, "Say under the breath, secrecy or intimacy; whisper a secret."],
      ["murmur", 2, 1, 0, 4, "Low, indistinct saying; murmur agreement, a murmuring crowd.", "literary"],
      ["shout", 4, 0, 0, 3, "Say at volume, distance or anger; shout a warning, shout back."],
      ["yell", 4, -1, -1, 3, "Shout with feeling in it; yell at the referee, yell for help."],
      ["exclaim", 4, 1, 0, 4, "Say suddenly with surprise; \"Wow,\" she exclaimed — dialogue-tag formal."],
      ["declare", 4, 1, 0, 4, "Say officially and for the record; declare war, declare income."],
      ["remark", 2, 1, 0, 4, "Say as an observation; remark on the weather, passing remarks."],
      ["mutter", 3, 0, -1, 4, "Say low and resentful; mutter under your breath, mutter complaints."],
    ],
  },
  {
    id: "ask", label: "Ask", pos: "verb",
    sense: "Request information or action from someone.",
    members: [
      ["ask", 2, 0, 0, 1, "The plain word; ask a question, ask for help, ask her out."],
      ["inquire", 2, 1, 0, 3, "Ask formally, often of an office; inquire about the position."],
      ["question", 3, 0, 0, 3, "Ask pointedly or officially; question the witness, question the motive."],
      ["request", 3, 1, 0, 3, "Ask as a formal favour; request permission, request a song."],
      ["beg", 4, 0, -1, 4, "Ask from below, urgency showing; beg forgiveness, beg for mercy."],
      ["plead", 4, 1, -1, 4, "Ask earnestly, courtroom nearby; plead guilty, plead with the judge."],
      ["demand", 5, 0, -1, 4, "Ask as if owed; demand an answer, demand respect."],
      ["quiz", 3, -1, 0, 4, "Ask in quick succession, testing; quiz me on capitals."],
      ["interrogate", 5, 1, -2, 4, "Ask under power, answers extracted; interrogate a suspect."],
    ],
  },
  {
    id: "look", label: "Look", pos: "verb",
    sense: "Direct the eyes toward something.",
    members: [
      ["look", 2, 0, 0, 1, "The plain word; look at the sky, look for keys, look out."],
      ["see", 2, 0, 0, 1, "Perceive, willing or not; see a film, see what you mean.", undefined, "See is perception, look is direction: look at it and you will see it."],
      ["watch", 3, 0, 0, 3, "Look over time at something moving; watch the game, watch your step."],
      ["stare", 4, 0, -1, 4, "Look long and fixed, manners aside; stare at strangers, stare into space."],
      ["gaze", 3, 1, 0, 4, "Look steadily, wonder or love in it; gaze at the stars.", "literary"],
      ["glance", 2, 0, 0, 4, "Look briefly and away; glance at the clock, a passing glance."],
      ["peek", 2, -1, 0, 4, "Look secretly or playfully, partly hidden; peek at presents."],
      ["peer", 3, 0, 0, 4, "Look with effort through dimness; peer into the fog, peer over glasses."],
      ["glare", 4, 0, -2, 4, "Look with anger showing; glare at the referee."],
      ["eye", 3, -1, 0, 4, "Look with interest or suspicion; eye the last slice, eye each other."],
    ],
  },
  {
    id: "walk", label: "Walk", pos: "verb",
    sense: "Move on foot at a moderate pace.",
    members: [
      ["walk", 2, 0, 0, 1, "The plain word; walk home, walk the dog, walk away."],
      ["stroll", 2, 0, 1, 4, "Walk slowly for pleasure; stroll through the park."],
      ["wander", 2, 0, 0, 4, "Walk without a fixed route; wander the streets, a wandering mind."],
      ["stride", 3, 0, 1, 4, "Walk with long confident steps; stride into the room."],
      ["march", 3, 0, 0, 4, "Walk in step, purpose or protest; march to the capital."],
      ["trudge", 3, 0, -1, 4, "Walk heavily through resistance; trudge through snow, trudge home."],
      ["shuffle", 2, 0, -1, 4, "Walk dragging the feet; shuffle in slippers, shuffle papers."],
      ["tiptoe", 2, 0, 0, 4, "Walk quietly on the toes; tiptoe past the nursery."],
      ["limp", 3, 0, -1, 4, "Walk unevenly from pain; limp off the field."],
      ["strut", 3, -1, 0, 4, "Walk showing off; strut like you own it — pride or parody."],
      ["amble", 2, 1, 1, 4, "Walk at an easy, unhurried pace; amble down the lane.", "literary"],
    ],
  },
  {
    id: "run", label: "Run", pos: "verb",
    sense: "Move fast on foot.",
    members: [
      ["jog", 2, 0, 1, 4, "Run slowly for exercise; jog around the block."],
      ["run", 3, 0, 0, 1, "The plain word; run home, run errands, run a business at the edges."],
      ["sprint", 5, 0, 1, 4, "Run at full speed, short distance; sprint for the bus."],
      ["dash", 4, 0, 0, 4, "Run suddenly and briefly; dash out, dash off a note."],
      ["race", 4, 0, 0, 3, "Run against others or the clock; race home, a racing heart."],
      ["bolt", 5, 0, -1, 4, "Run away suddenly, startled; the horse bolted, he bolted for the door."],
      ["flee", 4, 1, -1, 4, "Run from danger or authority; flee the scene, flee the country."],
      ["scurry", 3, 0, -1, 4, "Run with small quick steps, mice and clerks; scurry for cover."],
      ["charge", 4, 0, 0, 4, "Run at something with intent; charge the line, charge upstairs."],
    ],
  },
  {
    id: "make", label: "Make / create", pos: "verb",
    sense: "Bring something into existence.",
    members: [
      ["make", 2, 0, 0, 1, "The broad word; make tea, make friends, make a decision."],
      ["create", 3, 0, 1, 3, "Make something new with intention; create art, create jobs, create a scene."],
      ["build", 3, 0, 1, 3, "Make by assembling over time; build a house, build trust."],
      ["produce", 3, 1, 0, 3, "Make at scale or for an audience; produce cars, produce a film."],
      ["craft", 4, 0, 2, 4, "Make carefully by hand or word; craft a sentence, craft a policy."],
      ["compose", 4, 1, 1, 4, "Make from parts arranged; compose music, compose a letter, compose yourself."],
      ["invent", 4, 0, 1, 4, "Make what never existed; invent a device, invent an excuse."],
      ["generate", 3, 1, 0, 4, "Make by process or system; generate power, generate ideas, generate income."],
      ["forge", 4, 1, 0, 4, "Make by heat and hammering, or falsely; forge steel, forge a signature.", undefined, "Forge a signature is the crime sense; context decides."],
      ["whip up", 3, -1, 1, 4, "Make quickly and casually; whip up dinner, whip up support."],
    ],
  },
  {
    id: "get", label: "Get / obtain", pos: "verb",
    sense: "Come to have something.",
    members: [
      ["get", 2, -1, 0, 1, "The everyday word, famously many jobs; get a letter, get tired, get it."],
      ["receive", 2, 1, 0, 3, "Get what is sent or given; receive a package, receive guests."],
      ["obtain", 3, 1, 0, 3, "Get through effort or procedure; obtain permission, obtain a copy."],
      ["acquire", 3, 1, 0, 4, "Get and keep, assets and tastes; acquire a company, acquire a habit."],
      ["gain", 3, 0, 1, 3, "Get more of something measurable; gain weight, gain ground, gain respect."],
      ["earn", 3, 0, 2, 4, "Get by deserving it; earn money, earn trust, earn a rest."],
      ["grab", 3, -1, 0, 4, "Get quickly with the hand or the chance; grab a coffee, grab the last seat."],
      ["fetch", 2, 0, 0, 4, "Go and bring back; fetch water, fetch a good price."],
      ["secure", 4, 1, 1, 4, "Get and lock down against rivals; secure funding, secure the border."],
      ["land", 3, -1, 1, 4, "Casual success in getting; land a job, land a punch, land a deal."],
    ],
  },
  {
    id: "help", label: "Help", pos: "verb",
    sense: "Make something easier for someone; give assistance.",
    members: [
      ["help", 2, 0, 1, 1, "The plain word; help me move, help yourself, cannot help it."],
      ["assist", 2, 1, 1, 3, "Help in the formal register; assist with inquiries, assisted living."],
      ["aid", 3, 1, 1, 3, "Help as an official act; aid the recovery, first aid."],
      ["support", 3, 0, 1, 3, "Help by standing behind; support a family, support a cause, support beams."],
      ["back", 3, -1, 1, 4, "Casual support with loyalty; back your friend, back a horse."],
      ["rescue", 5, 0, 2, 4, "Help out of danger; rescue swimmers, rescue the project."],
      ["relieve", 3, 0, 1, 4, "Help by taking a burden off; relieve pain, relieve the guard."],
      ["lend a hand", 2, -1, 1, 4, "Casual offer of help; lend a hand with the boxes."],
      ["pitch in", 2, -1, 1, 4, "Join the effort with others; pitch in for the gift, pitch in cleaning."],
    ],
  },
  {
    id: "show", label: "Show", pos: "verb",
    sense: "Make something visible or known.",
    members: [
      ["show", 2, 0, 0, 1, "The plain word; show me, show up, show off at the edges."],
      ["display", 3, 1, 0, 3, "Show arranged for viewing; display art, display courage."],
      ["reveal", 4, 0, 0, 4, "Show what was hidden; reveal a secret, reveal the winner."],
      ["expose", 4, 0, -1, 4, "Show what was covered, often shamefully; expose fraud, expose film."],
      ["demonstrate", 3, 1, 0, 4, "Show by doing or proving; demonstrate a product, demonstrate that it works."],
      ["indicate", 2, 1, 0, 4, "Point toward a conclusion; data indicate, indicate a turn."],
      ["present", 3, 1, 0, 3, "Show formally to an audience; present findings, present arms."],
      ["flaunt", 4, 0, -1, 4, "Show off to provoke; flaunt wealth, flaunt the rules."],
      ["unveil", 4, 1, 1, 4, "Show with ceremony, cloth pulled away; unveil a statue, unveil plans."],
    ],
  },
  {
    id: "hide", label: "Hide", pos: "verb",
    sense: "Keep something out of sight or knowledge.",
    members: [
      ["hide", 3, 0, 0, 2, "The plain word; hide the keys, hide from view, hide and seek."],
      ["conceal", 3, 1, -1, 3, "Hide deliberately, formal edge; conceal a weapon, conceal feelings."],
      ["cover up", 4, -1, -2, 4, "Hide wrongdoing after the fact; cover up a scandal, cover up tracks."],
      ["mask", 3, 0, -1, 4, "Hide behind a surface; mask the smell, mask disappointment."],
      ["bury", 4, 0, -1, 4, "Hide deep, earth or paperwork; bury treasure, bury the story."],
      ["stash", 3, -1, -1, 4, "Casual secret storage; stash cash, a stash of snacks."],
      ["suppress", 4, 1, -2, 4, "Hide by force from above; suppress evidence, suppress a yawn."],
      ["withhold", 4, 1, -1, 4, "Keep back what could be given; withhold information, withhold payment."],
    ],
  },
  {
    id: "begin", label: "Begin", pos: "verb",
    sense: "Start to happen or do something.",
    members: [
      ["start", 2, 0, 0, 1, "The everyday word; start the car, start over, start to rain."],
      ["begin", 2, 0, 0, 2, "Start in a slightly formal key; begin the meeting, to begin with."],
      ["commence", 3, 2, 0, 4, "Begin with ceremony or law; commence proceedings, commence firing.", "formal"],
      ["launch", 4, 0, 1, 4, "Begin with momentum and publicity; launch a product, launch an attack."],
      ["initiate", 3, 1, 0, 4, "Begin a process or a person; initiate talks, initiate members."],
      ["kick off", 3, -1, 1, 4, "Casual, sporting start; kick off the season, kick off at noon."],
      ["embark", 4, 1, 1, 4, "Begin a journey or venture; embark on a tour, embark on a career.", "literary"],
      ["open", 2, 0, 0, 3, "Begin by unclosing; open the show, open negotiations, open fire."],
    ],
  },
  {
    id: "end", label: "End", pos: "verb",
    sense: "Come or bring to a finish.",
    members: [
      ["end", 2, 0, 0, 1, "The plain word; end the call, the story ends, end up somewhere."],
      ["finish", 2, 0, 1, 2, "End by completing; finish homework, finish first, finish him off."],
      ["conclude", 3, 1, 0, 3, "End formally or by reasoning; conclude the meeting, conclude that…"],
      ["terminate", 4, 2, -1, 4, "End by authority; terminate a contract, terminate employment.", "formal"],
      ["wrap up", 3, -1, 1, 4, "Casual tidy ending; wrap up the meeting, wrap up warm."],
      ["cease", 3, 1, 0, 4, "Stop, formal and final; cease fire, cease to exist."],
      ["halt", 4, 0, -1, 4, "Stop suddenly, often by order; halt production, halt at the gate."],
      ["close", 2, 0, 0, 3, "End by shutting; close the deal, close the shop, close ranks."],
    ],
  },
  {
    id: "think", label: "Think", pos: "verb",
    sense: "Use the mind; hold an opinion.",
    members: [
      ["think", 2, 0, 0, 1, "The plain word; think about it, think so, think twice."],
      ["believe", 3, 0, 0, 3, "Hold as true, faith nearby; believe the story, believe in ghosts."],
      ["consider", 3, 0, 0, 3, "Think carefully before deciding; consider the offer, consider him a friend."],
      ["ponder", 3, 1, 0, 4, "Think slowly and deeply; ponder the question, ponder existence.", "literary"],
      ["reflect", 3, 1, 0, 4, "Think back over experience; reflect on the year."],
      ["reckon", 2, -1, 0, 3, "Casual opinion, regional colour; I reckon so, reckon with."],
      ["suppose", 2, 0, 0, 3, "Think tentatively; I suppose so, suppose we leave."],
      ["assume", 3, 0, 0, 4, "Take as true without checking; assume the best, assume responsibility."],
      ["contemplate", 4, 1, 0, 4, "Think long at one object; contemplate retirement, contemplate the view."],
    ],
  },
  {
    id: "want", label: "Want", pos: "verb",
    sense: "Desire something.",
    members: [
      ["want", 3, 0, 0, 1, "The plain word; want a coffee, want to go, want for nothing."],
      ["wish", 3, 0, 1, 3, "Want what may not happen; wish upon a star, wish you were here."],
      ["hope", 3, 0, 1, 3, "Want with expectation attached; hope for rain, hope so."],
      ["desire", 4, 1, 0, 3, "Want in the formal or bodily register; desire power, burning desire."],
      ["crave", 5, 0, -1, 4, "Want as an appetite; crave salt, crave attention."],
      ["long for", 4, 1, 0, 4, "Want across distance or time; long for home, long for summer.", "literary"],
      ["yearn", 5, 1, 0, 4, "Want with ache in it; yearn for freedom, a yearning look.", "literary"],
      ["fancy", 2, -1, 1, 3, "British casual want; fancy a tea, fancy her."],
      ["covet", 4, 1, -2, 4, "Want what belongs to another; covet thy neighbour's goods.", "literary"],
    ],
  },
  {
    id: "love", label: "Love", pos: "verb",
    sense: "Feel deep affection for someone or something.",
    members: [
      ["like", 2, 0, 1, 1, "Enjoy or approve mildly; like the song, like her a lot."],
      ["love", 4, 0, 2, 2, "The full word, people and pizza both; love you, love the rain."],
      ["adore", 5, 0, 2, 3, "Love with worship in it; adore the baby, adore the stage."],
      ["cherish", 4, 1, 2, 4, "Love by protecting and keeping; cherish memories, cherish a friend."],
      ["treasure", 4, 0, 2, 4, "Love as valuables are kept; treasure the letter, treasured moments."],
      ["worship", 5, 0, 1, 4, "Love raised to religion; worship the ground, hero worship."],
      ["dote on", 4, 0, 1, 4, "Love with indulgent attention; dote on grandchildren."],
      ["be into", 2, -1, 1, 3, "Casual interest or attraction; be into jazz, be into her."],
    ],
  },
  {
    id: "hate", label: "Hate", pos: "verb",
    sense: "Feel intense dislike for someone or something.",
    members: [
      ["dislike", 2, 0, -1, 2, "The measured negative; dislike crowds, dislike being late."],
      ["hate", 4, 0, -2, 2, "The plain strong word; hate Mondays, hate to say it."],
      ["detest", 5, 1, -2, 3, "Hate in the formal register; detest cruelty, detest the taste."],
      ["loathe", 5, 1, -2, 3, "Hate with disgust in it; loathe the smell, self-loathing.", "literary"],
      ["despise", 5, 0, -2, 4, "Hate downward, contempt included; despise cowardice."],
      ["abhor", 5, 2, -2, 4, "Hate on moral grounds, formal; abhor violence, abhor a vacuum.", "formal"],
      ["can't stand", 4, -1, -2, 4, "Casual endurance exceeded; can't stand the noise, can't stand him."],
      ["resent", 3, 0, -2, 4, "Hate stored from a grievance; resent the remark, resent being managed."],
    ],
  },
  {
    id: "buy", label: "Buy", pos: "verb",
    sense: "Obtain something by paying for it.",
    members: [
      ["buy", 2, 0, 0, 1, "The plain word; buy bread, buy time, buy into the idea."],
      ["purchase", 3, 1, 0, 3, "Buy in the formal register; purchase tickets, a major purchase."],
      ["get", 2, -1, 0, 2, "Casual buy; get milk on the way, get tickets online."],
      ["pick up", 2, -1, 0, 4, "Buy casually while passing; pick up coffee, pick up a bargain."],
      ["acquire", 3, 1, 0, 4, "Buy to own long-term; acquire land, acquire a taste."],
      ["invest in", 3, 0, 1, 4, "Buy expecting return, money or self; invest in stocks, invest in shoes."],
      ["snap up", 3, -1, 1, 4, "Buy fast before others; snap up tickets, snap up a bargain."],
      ["splurge on", 4, -1, 1, 4, "Buy beyond the budget for pleasure; splurge on dinner."],
    ],
  },
  {
    id: "die", label: "Die", pos: "verb",
    sense: "Stop living; cease to exist.",
    members: [
      ["die", 3, 0, -1, 1, "The plain word; die young, die laughing, the battery died."],
      ["pass away", 3, 1, 0, 4, "The gentle euphemism for people; she passed away in spring.", undefined, "For people, not batteries or trends."],
      ["perish", 4, 1, -2, 4, "Die by disaster or violence, formal; perish in the fire.", "literary"],
      ["expire", 3, 1, -1, 4, "Die in clinical or contractual dress; the patient expired, the lease expired.", undefined, "Contracts and licences expire; people expire only in reports."],
      ["croak", 4, -2, -1, 4, "Slang, joking-rough die; he croaked at ninety."],
      ["kick the bucket", 4, -2, -1, 4, "Slang idiom, comic distance; never at the funeral itself."],
      ["fade away", 2, 0, -1, 4, "Die or vanish gradually; fade away into silence, colours fade away."],
      ["succumb", 4, 1, -2, 4, "Die after resisting; succumb to injuries, succumb to temptation."],
    ],
  },
  {
    id: "house-home", label: "House / home", pos: "noun",
    sense: "A building or place where people live.",
    members: [
      ["house", 2, 0, 0, 2, "The building itself; a brick house, house prices, house music at the edges."],
      ["home", 2, 0, 2, 2, "The lived-in place, belonging included; go home, home cooking, a home game."],
      ["apartment", 2, 0, 0, 4, "A rented unit in a building, American word; a studio apartment."],
      ["flat", 2, 0, 0, 4, "The British apartment; a council flat, a flat share."],
      ["cottage", 2, 0, 1, 4, "A small country house, storybook included; a stone cottage."],
      ["mansion", 4, 0, 1, 4, "A very large grand house; a mansion on the hill."],
      ["residence", 3, 2, 0, 3, "House in official dress; place of residence, the ambassador's residence.", "formal"],
      ["dwelling", 3, 1, 0, 3, "The legal-statistical house; a dwelling unit, cave dwellings."],
      ["pad", 2, -2, 1, 4, "Slang bachelor home; crash at my pad."],
      ["crib", 2, -2, 1, 4, "Slang home, hip-hop lineage; back at the crib."],
    ],
  },
  {
    id: "child", label: "Child", pos: "noun",
    sense: "A young human being.",
    members: [
      ["child", 2, 0, 0, 2, "The plain word; a small child, child care, with child at the edges."],
      ["kid", 2, -1, 1, 2, "Casual child, also young goat; the kids are asleep, kid brother."],
      ["baby", 2, 0, 2, 4, "An infant, or a term of endearment; a newborn baby, hey baby."],
      ["toddler", 2, 0, 1, 4, "A child learning to walk, roughly one to three; toddler shoes."],
      ["youngster", 2, 0, 1, 3, "A young person, slightly old-fashioned warmth; local youngsters."],
      ["offspring", 3, 1, 0, 3, "Children in biological or legal dress; her offspring, animal offspring."],
      ["youth", 3, 1, 0, 3, "A young person, report register; a youth club, troubled youth."],
      ["tot", 2, -1, 2, 4, "A very small child, headline-cute; a tiny tot."],
      ["brat", 3, -1, -2, 4, "A badly behaved child, said in anger or teasing; a spoiled brat."],
    ],
  },
  {
    id: "friend", label: "Friend", pos: "noun",
    sense: "A person one knows and likes, by choice.",
    members: [
      ["friend", 2, 0, 2, 2, "The plain word; a close friend, make friends, friend request."],
      ["mate", 2, -1, 1, 3, "British and Australian friend, also a partner; thanks, mate."],
      ["buddy", 2, -1, 1, 3, "Casual American friend, warmth or warning; hey buddy."],
      ["pal", 2, -1, 1, 3, "Casual friend, older flavour; pen pal, listen pal."],
      ["companion", 3, 1, 1, 4, "One who accompanies; a travel companion, a companion animal."],
      ["confidant", 4, 1, 1, 4, "A friend trusted with secrets; her closest confidant."],
      ["acquaintance", 2, 1, 0, 4, "Known but not close; a business acquaintance, make acquaintance."],
      ["homie", 3, -2, 2, 4, "Slang close friend from the neighbourhood; my homies."],
      ["bestie", 3, -2, 2, 4, "Slang best friend, playful; bestie behaviour."],
      ["ally", 3, 0, 1, 4, "A friend in a cause or conflict; a political ally, an ally to the movement."],
    ],
  },
  {
    id: "money", label: "Money", pos: "noun",
    sense: "Coins, notes, or funds used to buy things.",
    members: [
      ["money", 2, 0, 0, 1, "The plain word; make money, money talks, pocket money."],
      ["cash", 2, -1, 0, 3, "Physical money, or ready funds; cash only, cash flow."],
      ["funds", 3, 1, 0, 3, "Money as an allocated pool; raise funds, insufficient funds."],
      ["capital", 4, 1, 0, 4, "Money as power to invest; startup capital, human capital.", "technical"],
      ["income", 3, 0, 0, 4, "Money coming in over time; a steady income, income tax."],
      ["wealth", 4, 1, 1, 3, "Accumulated money and assets; wealth gap, wealth of experience."],
      ["dough", 2, -2, 0, 4, "Old slang money, bakery metaphor; make some dough."],
      ["bucks", 2, -2, 0, 4, "Slang dollars; twenty bucks, big bucks."],
      ["bread", 2, -2, 0, 4, "Slang money, older hip-hop and beatnik lineage; earn your bread."],
      ["guap", 3, -2, 1, 4, "Slang money, current rap register; stack the guap."],
    ],
  },
  {
    id: "job", label: "Job / work", pos: "noun",
    sense: "Paid employment or a task to be done.",
    members: [
      ["job", 2, 0, 0, 2, "A specific post or task; get a job, a tough job, job done."],
      ["work", 2, 0, 0, 1, "Activity and employment both; go to work, hard work, a work of art."],
      ["career", 3, 0, 1, 4, "A life's line of work; a teaching career, career change."],
      ["profession", 3, 1, 1, 4, "Work with training and status; the medical profession, professional conduct."],
      ["occupation", 3, 1, 0, 4, "The form-filling word; state your occupation."],
      ["gig", 2, -1, 0, 4, "A short engagement, music first; a gig tonight, gig economy."],
      ["hustle", 3, -2, 1, 4, "Slang work as grind and ingenuity; side hustle, respect the hustle."],
      ["trade", 3, 0, 0, 4, "A skilled manual line; learn a trade, a tradesman."],
      ["calling", 4, 1, 2, 4, "Work felt as a summons; a calling to teach, find your calling.", "literary"],
    ],
  },
  {
    id: "story", label: "Story", pos: "noun",
    sense: "An account of events, real or invented.",
    members: [
      ["story", 2, 0, 0, 1, "The plain word; a bedtime story, a news story, long story short."],
      ["tale", 3, 0, 1, 3, "A story with telling in it; a tale of two cities, tall tale."],
      ["narrative", 3, 1, 0, 3, "The shaped account, analyst's word; control the narrative."],
      ["account", 3, 1, 0, 3, "A report of what happened; an eyewitness account, on account of."],
      ["anecdote", 3, 1, 1, 4, "A short true-seeming incident; a funny anecdote, anecdotal evidence."],
      ["fable", 3, 0, 1, 4, "A short moral tale, animals talking; Aesop's fables."],
      ["legend", 4, 0, 1, 4, "A story grown larger than fact; urban legend, a living legend."],
      ["saga", 4, 0, 0, 4, "A long chain of events; a family saga, the whole saga."],
      ["yarn", 2, -1, 1, 4, "A spun-out tale, sailor flavour; spin a yarn."],
    ],
  },
  {
    id: "idea", label: "Idea", pos: "noun",
    sense: "A thought, plan, or notion.",
    members: [
      ["idea", 2, 0, 0, 1, "The plain word; a good idea, no idea, idea of heaven."],
      ["thought", 2, 0, 0, 2, "A single act of thinking; a passing thought, food for thought."],
      ["notion", 3, 1, 0, 3, "An idea held loosely; a vague notion, notions of fairness."],
      ["concept", 3, 1, 0, 3, "An idea as a category; the concept of time, a concept album."],
      ["plan", 2, 0, 0, 3, "An idea with steps attached; a backup plan, plan B."],
      ["scheme", 3, 0, -1, 4, "A plan with cunning nearby, British-neutral; a colour scheme, a get-rich scheme."],
      ["brainwave", 3, -1, 2, 4, "A sudden bright idea; a brainwave in the shower."],
      ["hunch", 2, -1, 0, 4, "An idea from the gut; a hunch about the ending."],
      ["vision", 4, 0, 1, 4, "An idea of a future, seen whole; a vision for the company."],
    ],
  },
  {
    id: "quickly", label: "Quickly", pos: "adverb",
    sense: "At high speed or without delay.",
    members: [
      ["quickly", 3, 0, 0, 2, "The plain word; quickly now, it happened quickly."],
      ["fast", 3, -1, 0, 2, "Quickly in casual dress; drive fast, think fast."],
      ["rapidly", 4, 1, 0, 3, "Quickly as a rate; rapidly growing, rapidly approaching."],
      ["swiftly", 4, 1, 1, 3, "Quickly and smoothly; swiftly dealt with, time swiftly passes.", "literary"],
      ["instantly", 5, 0, 0, 4, "With no gap at all; instantly recognisable, died instantly."],
      ["immediately", 4, 0, 0, 3, "Without delay, order-giving; come immediately, immediately after."],
      ["promptly", 3, 1, 1, 4, "Quickly and on schedule; promptly at nine, promptly replied."],
      ["hastily", 3, 0, -1, 4, "Quickly and carelessly; hastily written, hastily assembled."],
      ["in a flash", 5, -1, 1, 4, "Casual instant; gone in a flash."],
    ],
  },
  {
    id: "very", label: "Very (intensifier)", pos: "adverb",
    sense: "To a high degree; strengthening the next word.",
    members: [
      ["quite", 2, 0, 0, 2, "Moderately or completely, region decides; quite good, quite right.", undefined, "British quite good can damn with faint praise; American quite good praises."],
      ["very", 3, 0, 0, 1, "The plain intensifier; very tired, very much, the very end."],
      ["really", 3, -1, 0, 2, "Spoken emphasis, truth nearby; really good, really?"],
      ["extremely", 5, 0, 0, 3, "At the far end of the scale; extremely rare, extremely sorry."],
      ["incredibly", 5, -1, 0, 3, "Beyond belief, spent freely; incredibly fast, incredibly kind."],
      ["terribly", 4, 0, -1, 3, "Very with dread or British polish; terribly sorry, terribly British."],
      ["awfully", 4, -1, -1, 3, "Very, older casual; awfully nice, awfully quiet."],
      ["super", 4, -1, 1, 3, "Casual bright intensifier; super happy, super easy."],
      ["hella", 4, -2, 0, 4, "Slang intensifier, West Coast lineage; hella tired, hella good."],
      ["exceedingly", 5, 1, 0, 4, "Very in formal dress; exceedingly rare, exceedingly polite.", "formal"],
    ],
  },
];

/**
 * Pairs writers reach for as synonyms that are not: the distinction
 * is the point. Original wording; usage notes describe common
 * readings, not rules handed down.
 */
export interface ConfusablePair {
  a: string;
  b: string;
  /** What actually separates them. */
  distinction: string;
}

export const CONFUSABLE_SYNONYM_PAIRS: readonly ConfusablePair[] = [
  { a: "famous", b: "notorious", distinction: "Both are widely known; famous is neutral-to-positive, notorious is known for something bad." },
  { a: "childlike", b: "childish", distinction: "Childlike praises innocence and wonder; childish faults immaturity. Same root, opposite verdicts." },
  { a: "slender", b: "skinny", distinction: "Slender approves of thinness; skinny worries or mocks it. The fact is shared, the judgment is not." },
  { a: "cheap", b: "inexpensive", distinction: "Cheap can mean low price or low quality; inexpensive claims the price only." },
  { a: "assertive", b: "aggressive", distinction: "Assertive states needs firmly; aggressive pushes into others. Confidence versus force." },
  { a: "confident", b: "arrogant", distinction: "Confident trusts its own ground; arrogant claims ground above others." },
  { a: "curious", b: "nosy", distinction: "Curious wants to know; nosy wants to know what is none of its business." },
  { a: "frugal", b: "stingy", distinction: "Frugal spends carefully and is praised for it; stingy withholds and is blamed." },
  { a: "historic", b: "historical", distinction: "Historic means important in history; historical means merely about the past." },
  { a: "imply", b: "infer", distinction: "A speaker implies (sends the hint); a listener infers (draws the conclusion). Direction matters." },
  { a: "uninterested", b: "disinterested", distinction: "Uninterested means bored; disinterested traditionally means impartial, as a judge should be." },
  { a: "envious", b: "jealous", distinction: "Envy wants what another has; jealousy guards what one fears losing." },
  { a: "alone", b: "lonely", distinction: "Alone is a fact about company; lonely is a feeling about it. Either can occur without the other." },
  { a: "house", b: "home", distinction: "A house is a building that can be bought; a home is where belonging happens and cannot be listed." },
  { a: "job", b: "career", distinction: "A job is a post held now; a career is the arc of posts across a working life." },
  { a: "say", b: "tell", distinction: "Say takes words as its object (say hello); tell takes a person (tell me). The grammar is the distinction." },
  { a: "look", b: "see", distinction: "Look is directing the eyes; see is perceiving. You can look without seeing, and see without looking." },
  { a: "listen", b: "hear", distinction: "Listen is attention on purpose; hear is sound arriving. One is chosen, the other happens." },
  { a: "bring", b: "take", distinction: "Bring moves toward the speaker or scene; take moves away. Point of view decides." },
  { a: "fewer", b: "less", distinction: "Fewer counts things (fewer songs); less measures bulk (less noise). Usage varies; the count/mass split is the traditional line." },
  { a: "classic", b: "classical", distinction: "Classic means exemplary or timeless; classical means of a formal tradition, as in classical music." },
  { a: "economic", b: "economical", distinction: "Economic concerns the economy; economical means thrifty with resources." },
  { a: "sensitive", b: "sensible", distinction: "Sensitive feels keenly or reacts easily; sensible shows good judgment. False friends across languages too." },
  { a: "infamous", b: "famous", distinction: "Infamous is famous for the wrong reasons; the prefix is a verdict, not an intensifier." },
];

function buildBuiltInClusters(): SynonymCluster[] {
  return CLUSTER_SPECS.map((spec) => ({
    id: spec.id,
    label: spec.label,
    pos: spec.pos,
    sense: spec.sense,
    source: "built-in" as const,
    members: spec.members.map(([term, intensity, formality, valence, specificity, note, register, caution]) => ({
      // Stored normalized (well-off -> well off) so lookups and
      // token matching share one form; notes keep the hyphen.
      term: normalizeSynonymTerm(term),
      intensity,
      formality,
      valence,
      specificity,
      register: register ?? registerFromFormality(formality),
      note,
      ...(caution ? { caution } : {}),
      source: "built-in" as const,
    })),
  }));
}

/** Built-in near-synonym clusters, canonical authored order. */
export const SYNONYM_CLUSTERS: readonly SynonymCluster[] = Object.freeze(
  buildBuiltInClusters(),
);

// ---------------------------------------------------------------------------
// Normalizing + sanitizing caller data
// ---------------------------------------------------------------------------

const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

/**
 * Normalize a term the way table terms are stored: lowercase, curly
 * apostrophes folded, hyphens and dashes become spaces (well-off
 * and well off are one member), edge punctuation stripped.
 */
export function normalizeSynonymTerm(term: string): string {
  return term
    .trim()
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[-‐-―]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, "");
}

function clampDimension(
  value: unknown,
  dimension: SynonymDimension,
  fallback: number,
): number {
  const info = DIMENSION_INFO.get(dimension)!;
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(info.min, Math.min(info.max, Math.round(value)));
}

const cleanText = (value: unknown, max: number): string | undefined =>
  typeof value === "string" && value.trim()
    ? value.trim().slice(0, max)
    : undefined;

/**
 * Sanitize untrusted caller lexicon data. Entries without a usable
 * clusterId and term are dropped; dimension readings are clamped
 * to their scales and rounded; unknown registers/poses are dropped
 * to defaults. Duplicate clusterId + term keeps the last entry.
 */
export function sanitizeSynonymLexicon(raw: unknown): SynonymLexiconEntry[] {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map<string, SynonymLexiconEntry>();
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const clusterId = typeof item.clusterId === "string"
      ? item.clusterId.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
      : "";
    const term = typeof item.term === "string"
      ? normalizeSynonymTerm(item.term)
      : "";
    if (!clusterId || !term) continue;
    const entry: SynonymLexiconEntry = {
      clusterId,
      term,
      intensity: clampDimension(item.intensity, "intensity", 3),
      formality: clampDimension(item.formality, "formality", 0),
      valence: clampDimension(item.valence, "valence", 0),
      specificity: clampDimension(item.specificity, "specificity", 3),
      ...(typeof item.register === "string" && REGISTER_SET.has(item.register)
        ? { register: item.register as SynonymRegister }
        : {}),
      ...(cleanText(item.note, 300) ? { note: cleanText(item.note, 300) } : {}),
      ...(cleanText(item.caution, 300)
        ? { caution: cleanText(item.caution, 300) }
        : {}),
      ...(cleanText(item.label, 80) ? { label: cleanText(item.label, 80) } : {}),
      ...(typeof item.pos === "string" && POS_SET.has(item.pos)
        ? { pos: item.pos as SynonymPos }
        : {}),
      ...(cleanText(item.sense, 300)
        ? { sense: cleanText(item.sense, 300) }
        : {}),
    };
    byKey.set(`${clusterId}|${term}`, entry);
  }
  return [...byKey.values()];
}

interface ResolvedLexicon {
  clusters: SynonymCluster[];
  byId: Map<string, SynonymCluster>;
  /** term -> memberships, canonical cluster order. */
  byTerm: Map<string, { cluster: SynonymCluster; member: SynonymMember }[]>;
}

let baseLexiconCache: ResolvedLexicon | null = null;

function indexClusters(clusters: SynonymCluster[]): ResolvedLexicon {
  const byId = new Map<string, SynonymCluster>();
  const byTerm = new Map<
    string,
    { cluster: SynonymCluster; member: SynonymMember }[]
  >();
  for (const cluster of clusters) {
    byId.set(cluster.id, cluster);
    for (const member of cluster.members) {
      const bucket = byTerm.get(member.term);
      const hit = { cluster, member };
      if (bucket) bucket.push(hit);
      else byTerm.set(member.term, [hit]);
    }
  }
  return { clusters, byId, byTerm };
}

function resolveLexicon(options: SynonymOptions): ResolvedLexicon {
  const caller = sanitizeSynonymLexicon(options.lexicon ?? []);
  if (caller.length === 0) {
    if (!baseLexiconCache) {
      baseLexiconCache = indexClusters([...SYNONYM_CLUSTERS]);
    }
    return baseLexiconCache;
  }
  // Copy-on-write: built-in clusters the caller touches are cloned;
  // the frozen table is never mutated. Caller members replace
  // built-in members with the same clusterId + term outright.
  const clusters: SynonymCluster[] = SYNONYM_CLUSTERS.map((c) => ({
    ...c,
    members: [...c.members],
  }));
  const byId = new Map(clusters.map((c) => [c.id, c]));
  for (const entry of caller) {
    let cluster = byId.get(entry.clusterId);
    if (!cluster) {
      cluster = {
        id: entry.clusterId,
        label: entry.label ?? entry.clusterId,
        pos: entry.pos ?? "phrase",
        sense: entry.sense ?? "Caller-defined cluster.",
        members: [],
        source: "caller",
      };
      clusters.push(cluster);
      byId.set(cluster.id, cluster);
    }
    const member: SynonymMember = {
      term: entry.term,
      intensity: entry.intensity ?? 3,
      formality: entry.formality ?? 0,
      valence: entry.valence ?? 0,
      specificity: entry.specificity ?? 3,
      register: entry.register ??
        registerFromFormality(entry.formality ?? 0),
      note: entry.note ??
        "Member from the writer's own synonym lexicon, with the readings they assigned.",
      ...(entry.caution ? { caution: entry.caution } : {}),
      source: "caller",
    };
    const at = cluster.members.findIndex((m) => m.term === entry.term);
    if (at >= 0) {
      (cluster.members as SynonymMember[])[at] = member;
    } else {
      (cluster.members as SynonymMember[]).push(member);
    }
  }
  return indexClusters(clusters);
}

function candidateAllowed(
  cluster: SynonymCluster,
  member: SynonymMember,
  options: SynonymOptions,
): boolean {
  if (options.registers && !options.registers.includes(member.register)) {
    return false;
  }
  if (options.poses && !options.poses.includes(cluster.pos)) return false;
  return true;
}

// ---------------------------------------------------------------------------
// Shade distance
// ---------------------------------------------------------------------------

/**
 * Weighted shade distance between two members: intensity and
 * valence count double (they change what a sentence claims),
 * formality and specificity single. 0 means identical readings —
 * still not interchangeable, since notes and company differ.
 */
export function synonymShadeDistance(
  a: Pick<SynonymMember, SynonymDimension>,
  b: Pick<SynonymMember, SynonymDimension>,
): number {
  return (
    2 * Math.abs(a.intensity - b.intensity) +
    Math.abs(a.formality - b.formality) +
    2 * Math.abs(a.valence - b.valence) +
    Math.abs(a.specificity - b.specificity)
  );
}

function shadeDelta(
  from: SynonymMember,
  to: SynonymMember,
): SynonymShadeDelta {
  return {
    intensity: to.intensity - from.intensity,
    formality: to.formality - from.formality,
    valence: to.valence - from.valence,
    specificity: to.specificity - from.specificity,
  };
}

const DELTA_WORDS: Record<
  SynonymDimension,
  { up: string; down: string }
> = {
  intensity: { up: "more intense", down: "milder" },
  formality: { up: "more formal", down: "more casual" },
  valence: { up: "warmer in connotation", down: "colder in connotation" },
  specificity: { up: "narrower", down: "broader" },
};

function deltaReasons(delta: SynonymShadeDelta): string[] {
  const reasons: string[] = [];
  for (const info of SYNONYM_DIMENSIONS) {
    const d = delta[info.dimension];
    if (d === 0) continue;
    const words = DELTA_WORDS[info.dimension];
    const base = d > 0 ? words.up : words.down;
    reasons.push(Math.abs(d) >= 2 ? `much ${base}` : base);
  }
  return reasons.length > 0 ? reasons : ["same shade readings"];
}

// ---------------------------------------------------------------------------
// Single-term reading
// ---------------------------------------------------------------------------

export interface SynonymMembership {
  clusterId: string;
  clusterLabel: string;
  pos: SynonymPos;
  sense: string;
  member: SynonymMember;
  /** Fellow members, closest shade first, then A–Z. */
  neighbours: SynonymCandidate[];
}

export interface SynonymReading {
  /** Normalized input ("" when nothing word-like was given). */
  term: string;
  known: boolean;
  /** One entry per cluster (sense) the term belongs to. */
  memberships: SynonymMembership[];
  /** True when the term sits in more than one cluster (polysemy). */
  ambiguous: boolean;
  /** Confusable pairs naming this term, if any. */
  confusables: ConfusablePair[];
  /** Plain descriptive summary lines; never a verdict. */
  summary: string[];
  caveats: string[];
}

function toCandidate(
  cluster: SynonymCluster,
  member: SynonymMember,
  from: SynonymMember,
): SynonymCandidate {
  const delta = shadeDelta(from, member);
  return {
    term: member.term,
    clusterId: cluster.id,
    clusterLabel: cluster.label,
    pos: cluster.pos,
    member,
    distance: synonymShadeDistance(from, member),
    delta,
    reasons: deltaReasons(delta),
  };
}

const byDistanceThenTerm = (a: SynonymCandidate, b: SynonymCandidate) =>
  a.distance - b.distance || a.term.localeCompare(b.term);

/** Clusters (senses) a term belongs to; [] when unlisted. */
export function synonymClustersFor(
  term: string,
  options: SynonymOptions = {},
): SynonymCluster[] {
  const lexicon = resolveLexicon(options);
  const hits = lexicon.byTerm.get(normalizeSynonymTerm(term)) ?? [];
  return hits.map((h) => h.cluster);
}

/** Confusable pairs naming a term (either side). */
export function confusablesFor(term: string): ConfusablePair[] {
  const normalized = normalizeSynonymTerm(term);
  return CONFUSABLE_SYNONYM_PAIRS.filter(
    (p) => p.a === normalized || p.b === normalized,
  );
}

/**
 * Read one term against the tables: every cluster (sense) it sits
 * in, its shade readings there, and its fellow members ranked by
 * shade distance. Unknown terms return known:false with the
 * confusable check still run — never invented synonyms.
 */
export function synonymReading(
  term: string,
  options: SynonymOptions = {},
): SynonymReading {
  const normalized = normalizeSynonymTerm(term);
  const lexicon = resolveLexicon(options);
  const hits = normalized ? lexicon.byTerm.get(normalized) ?? [] : [];
  const memberships: SynonymMembership[] = hits.map(({ cluster, member }) => ({
    clusterId: cluster.id,
    clusterLabel: cluster.label,
    pos: cluster.pos,
    sense: cluster.sense,
    member,
    neighbours: cluster.members
      .filter((m) => m.term !== normalized)
      .filter((m) => candidateAllowed(cluster, m, options))
      .map((m) => toCandidate(cluster, m, member))
      .sort(byDistanceThenTerm),
  }));
  const confusables = confusablesFor(normalized);
  const summary: string[] = [];
  if (!normalized) {
    summary.push("Nothing word-like to read.");
  } else if (memberships.length === 0) {
    summary.push(
      `"${normalized}" is not in the synonym tables. That means unlisted here, not without synonyms — a thesaurus list can be annotated with annotateSynonymCandidates.`,
    );
  } else {
    for (const m of memberships) {
      const closest = m.neighbours[0];
      summary.push(
        `"${normalized}" sits in ${m.clusterLabel} (${m.pos}): intensity ${m.member.intensity}/5, formality ${m.member.formality}, valence ${m.member.valence}, specificity ${m.member.specificity}/5, ${m.member.register}. ${m.member.note}` +
          (closest
            ? ` Closest shade neighbour: "${closest.term}" (${closest.reasons.join(", ")}).`
            : ""),
      );
    }
    if (memberships.length > 1) {
      summary.push(
        `"${normalized}" belongs to ${memberships.length} clusters — different senses, not one wider sense. Pick the cluster that matches the sentence.`,
      );
    }
  }
  for (const pair of confusables) {
    summary.push(
      `Confusable pair ${pair.a} / ${pair.b}: ${pair.distinction}`,
    );
  }
  return {
    term: normalized,
    known: memberships.length > 0,
    memberships,
    ambiguous: memberships.length > 1,
    confusables,
    summary,
    caveats: [...CAVEATS],
  };
}

// ---------------------------------------------------------------------------
// Ranked candidates toward a target shade
// ---------------------------------------------------------------------------

export interface SynonymSearchOptions extends SynonymOptions {
  /** Restrict to one cluster (sense) by id. */
  clusterId?: string;
  /** Desired readings; candidates rank by distance to the target. */
  targetIntensity?: number;
  targetFormality?: number;
  targetValence?: number;
  targetSpecificity?: number;
  /** Drop candidates farther than this from the query shade. */
  maxDistance?: number;
  /** Include the query term itself. Default false. */
  includeQuery?: boolean;
}

/**
 * Near-synonyms for a term, ranked by shade distance — from the
 * query's own readings by default, or toward a target shade when
 * one is given ("angry, but milder and more formal"). Across
 * several clusters (polysemy) a candidate keeps its closest
 * reading; clusterId pins one sense. Unknown term -> [].
 */
export function synonymsFor(
  term: string,
  options: SynonymSearchOptions = {},
): SynonymCandidate[] {
  const normalized = normalizeSynonymTerm(term);
  const lexicon = resolveLexicon(options);
  const hits = (lexicon.byTerm.get(normalized) ?? []).filter(
    (h) => !options.clusterId || h.cluster.id === options.clusterId,
  );
  const hasTarget =
    options.targetIntensity !== undefined ||
    options.targetFormality !== undefined ||
    options.targetValence !== undefined ||
    options.targetSpecificity !== undefined;
  const best = new Map<string, SynonymCandidate & { rank: number }>();
  for (const { cluster, member } of hits) {
    const target: Pick<SynonymMember, SynonymDimension> = {
      intensity: clampDimension(options.targetIntensity, "intensity", member.intensity),
      formality: clampDimension(options.targetFormality, "formality", member.formality),
      valence: clampDimension(options.targetValence, "valence", member.valence),
      specificity: clampDimension(options.targetSpecificity, "specificity", member.specificity),
    };
    for (const fellow of cluster.members) {
      if (fellow.term === normalized && !options.includeQuery) continue;
      if (!candidateAllowed(cluster, fellow, options)) continue;
      const candidate = toCandidate(cluster, fellow, member);
      if (
        options.maxDistance !== undefined &&
        candidate.distance > options.maxDistance
      ) {
        continue;
      }
      const rank = hasTarget
        ? synonymShadeDistance(target, fellow)
        : candidate.distance;
      const existing = best.get(fellow.term);
      if (!existing || rank < existing.rank) {
        best.set(fellow.term, { ...candidate, rank });
      }
    }
  }
  return [...best.values()]
    .sort((a, b) => a.rank - b.rank || byDistanceThenTerm(a, b))
    .slice(0, clampLimit(options.maxResults, SYNONYM_DEFAULT_MAX_RESULTS))
    .map(({ rank: _rank, ...candidate }) => candidate);
}

/**
 * One cluster as a gradable scale: members ordered by the chosen
 * dimension (default intensity), then the other dimensions, then
 * A–Z. Accepts a cluster id, or a term whose first cluster is used.
 * Unknown -> [].
 */
export function synonymScale(
  clusterIdOrTerm: string,
  dimension: SynonymDimension = "intensity",
  options: SynonymOptions = {},
): SynonymMember[] {
  const lexicon = resolveLexicon(options);
  const key = clusterIdOrTerm.trim().toLowerCase();
  const cluster = lexicon.byId.get(key) ??
    lexicon.byTerm.get(normalizeSynonymTerm(clusterIdOrTerm))?.[0]?.cluster;
  if (!cluster) return [];
  const order: SynonymDimension[] = [
    dimension,
    ...SYNONYM_DIMENSIONS.map((d) => d.dimension).filter(
      (d) => d !== dimension,
    ),
  ];
  return cluster.members
    .filter((m) => candidateAllowed(cluster, m, options))
    .slice()
    .sort((a, b) => {
      for (const dim of order) {
        if (a[dim] !== b[dim]) return a[dim] - b[dim];
      }
      return a.term.localeCompare(b.term);
    });
}

/**
 * Search clusters by label, sense, member term, or note keywords.
 * Every query word must appear somewhere in the cluster's text.
 * Results keep canonical cluster order.
 */
export function searchSynonymClusters(
  query: string,
  options: SynonymOptions = {},
): SynonymCluster[] {
  const words = normalizeSynonymTerm(query).split(" ").filter(Boolean);
  if (words.length === 0) return [];
  const lexicon = resolveLexicon(options);
  return lexicon.clusters.filter((cluster) => {
    const haystack = [
      cluster.id.replace(/-/g, " "),
      cluster.label,
      cluster.sense,
      ...cluster.members.flatMap((m) => [m.term, m.note]),
    ].join(" ").toLowerCase();
    return words.every((w) => haystack.includes(w));
  }).slice(0, clampLimit(options.maxResults, SYNONYM_DEFAULT_MAX_RESULTS));
}

// ---------------------------------------------------------------------------
// Two-word comparison
// ---------------------------------------------------------------------------

export type SynonymRelation =
  | "same-term"
  | "close-shade"
  | "distinct-shade"
  | "far-shade"
  | "different-clusters"
  | "confusable-pair"
  | "unknown";

export interface SynonymComparison {
  a: string;
  b: string;
  relation: SynonymRelation;
  /** Clusters both terms sit in (shared senses). */
  sharedClusters: { clusterId: string; clusterLabel: string; pos: SynonymPos }[];
  /** Closest shared-cluster pairing, when one exists. */
  closest: {
    clusterId: string;
    distance: number;
    /** b minus a, per dimension. */
    delta: SynonymShadeDelta;
    reasons: string[];
  } | null;
  confusable: ConfusablePair | null;
  /** Plain descriptive lines; never a verdict. */
  summary: string[];
  caveats: string[];
}

/**
 * Compare two terms: shared senses, shade distance and direction
 * in the closest shared cluster, and whether they are a known
 * confusable pair. "Different clusters" means no shared sense in
 * this table — not that the words are unrelated in English.
 */
export function compareSynonyms(
  a: string,
  b: string,
  options: SynonymOptions = {},
): SynonymComparison {
  const termA = normalizeSynonymTerm(a);
  const termB = normalizeSynonymTerm(b);
  const lexicon = resolveLexicon(options);
  const hitsA = lexicon.byTerm.get(termA) ?? [];
  const hitsB = lexicon.byTerm.get(termB) ?? [];
  const confusable = CONFUSABLE_SYNONYM_PAIRS.find(
    (p) =>
      (p.a === termA && p.b === termB) || (p.a === termB && p.b === termA),
  ) ?? null;

  const shared: SynonymComparison["sharedClusters"] = [];
  let closest: SynonymComparison["closest"] = null;
  for (const hitA of hitsA) {
    const hitB = hitsB.find((h) => h.cluster.id === hitA.cluster.id);
    if (!hitB) continue;
    shared.push({
      clusterId: hitA.cluster.id,
      clusterLabel: hitA.cluster.label,
      pos: hitA.cluster.pos,
    });
    const distance = synonymShadeDistance(hitA.member, hitB.member);
    if (!closest || distance < closest.distance) {
      const delta = shadeDelta(hitA.member, hitB.member);
      closest = {
        clusterId: hitA.cluster.id,
        distance,
        delta,
        reasons: deltaReasons(delta),
      };
    }
  }

  let relation: SynonymRelation;
  if (!termA || !termB || hitsA.length === 0 || hitsB.length === 0) {
    relation = confusable ? "confusable-pair" : "unknown";
  } else if (termA === termB) {
    relation = "same-term";
  } else if (confusable && shared.length === 0) {
    relation = "confusable-pair";
  } else if (shared.length === 0) {
    relation = "different-clusters";
  } else if (closest!.distance <= 2) {
    relation = "close-shade";
  } else if (closest!.distance <= 6) {
    relation = "distinct-shade";
  } else {
    relation = "far-shade";
  }

  const summary: string[] = [];
  if (relation === "same-term") {
    summary.push(`"${termA}" compared with itself: same readings, distance 0.`);
  } else if (closest) {
    summary.push(
      `"${termA}" and "${termB}" share ${shared.length} sense${shared.length === 1 ? "" : "s"} (${shared.map((s) => s.clusterLabel).join(", ")}). Closest pairing distance ${closest.distance}: "${termB}" is ${closest.reasons.join(", ")} than "${termA}".`,
    );
  } else if (hitsA.length > 0 && hitsB.length > 0) {
    summary.push(
      `"${termA}" (${hitsA.map((h) => h.cluster.label).join(", ")}) and "${termB}" (${hitsB.map((h) => h.cluster.label).join(", ")}) share no cluster in this table. That is a table boundary, not proof the words are unrelated.`,
    );
  } else {
    const missing = [
      ...(hitsA.length === 0 && termA ? [termA] : []),
      ...(hitsB.length === 0 && termB ? [termB] : []),
    ];
    summary.push(
      missing.length > 0
        ? `Not in the synonym tables: ${missing.map((m) => `"${m}"`).join(", ")}. No shade comparison is invented for unlisted words.`
        : "Nothing word-like to compare.",
    );
  }
  if (confusable) {
    summary.push(
      `Confusable pair ${confusable.a} / ${confusable.b}: ${confusable.distinction}`,
    );
  }
  return {
    a: termA,
    b: termB,
    relation,
    sharedClusters: shared,
    closest,
    confusable,
    summary,
    caveats: [...CAVEATS],
  };
}

// ---------------------------------------------------------------------------
// Substitution assessment
// ---------------------------------------------------------------------------

export type SubstitutionFit =
  | "same-term"
  | "close-shade"
  | "shade-shift"
  | "sense-risk"
  | "unknown";

export interface SubstitutionAssessment {
  original: string;
  replacement: string;
  fit: SubstitutionFit;
  /** What shifts, in plain terms; empty only for same-term. */
  shifts: string[];
  /** Form questions to check (article, inflection, capital). */
  formChecks: string[];
  comparison: SynonymComparison;
  caveats: string[];
}

const VOWEL_SOUND_EXCEPTIONS = new Set([
  "hour", "honest", "honour", "honor", "heir", "herb",
]);
const CONSONANT_SOUND_EXCEPTIONS = /^(uni|use|user|euro|one|once)/;

function startsWithVowelSound(term: string): boolean {
  const first = term.split(" ")[0];
  if (VOWEL_SOUND_EXCEPTIONS.has(first)) return true;
  if (CONSONANT_SOUND_EXCEPTIONS.test(first)) return false;
  return /^[aeiou]/.test(first);
}

type Inflection = "past" | "ing" | "plural-or-third" | "base";

function inflectionOf(term: string): Inflection {
  const last = term.split(" ").pop() ?? "";
  if (last.length > 4 && last.endsWith("ing")) return "ing";
  if (last.length > 3 && last.endsWith("ed")) return "past";
  if (last.length > 3 && /(?:ses|xes|zes|ches|shes)$/.test(last)) {
    return "plural-or-third";
  }
  if (last.length > 2 && last.endsWith("s") && !last.endsWith("ss")) {
    return "plural-or-third";
  }
  return "base";
}

/**
 * Assess swapping `replacement` in for `original`, optionally in a
 * sentence context. Reports shade shifts (intensity, formality,
 * valence flips, register jumps), sense risk (no shared cluster,
 * confusable pair, part-of-speech mismatch), and form checks the
 * swap raises (a/an, inflection, capitalization). It never calls a
 * swap safe: close shade still leaves collocation to the writer.
 */
export function assessSubstitution(
  original: string,
  replacement: string,
  context?: string,
  options: SynonymOptions = {},
): SubstitutionAssessment {
  const termA = normalizeSynonymTerm(original);
  const termB = normalizeSynonymTerm(replacement);
  const comparison = compareSynonyms(termA, termB, options);
  const lexicon = resolveLexicon(options);
  const hitsA = lexicon.byTerm.get(termA) ?? [];
  const hitsB = lexicon.byTerm.get(termB) ?? [];
  const shifts: string[] = [];
  const formChecks: string[] = [];

  let fit: SubstitutionFit;
  if (termA && termA === termB) {
    fit = "same-term";
  } else if (hitsA.length === 0 || hitsB.length === 0) {
    fit = "unknown";
    shifts.push(
      "At least one side is unlisted, so no shade shift can be read from the tables.",
    );
  } else if (comparison.sharedClusters.length === 0) {
    fit = "sense-risk";
    shifts.push(
      `"${termA}" and "${termB}" share no sense cluster here; the swap likely changes the meaning, not just the shade.`,
    );
  } else if (comparison.closest && comparison.closest.distance <= 2) {
    fit = "close-shade";
  } else {
    fit = "shade-shift";
  }

  if (comparison.confusable) {
    // A known confusable pair is a sense risk even when one side is
    // otherwise unlisted (imply/infer are not cluster members).
    if (fit !== "same-term") fit = "sense-risk";
    shifts.push(
      `Confusable pair: ${comparison.confusable.distinction}`,
    );
  }
  if (comparison.closest && termA !== termB) {
    for (const reason of comparison.closest.reasons) {
      if (reason !== "same shade readings") {
        shifts.push(`"${termB}" is ${reason} than "${termA}".`);
      }
    }
  }
  // Valence flip, register jump, and member cautions from the
  // closest shared-cluster pairing.
  if (comparison.closest) {
    const memberA = hitsA.find(
      (h) => h.cluster.id === comparison.closest!.clusterId,
    )?.member;
    const memberB = hitsB.find(
      (h) => h.cluster.id === comparison.closest!.clusterId,
    )?.member;
    if (memberA && memberB) {
      if (
        memberA.valence !== 0 && memberB.valence !== 0 &&
        Math.sign(memberA.valence) !== Math.sign(memberB.valence)
      ) {
        shifts.push(
          "Connotation flips sign: approval becomes disapproval or the reverse.",
        );
      }
      if (memberA.register !== memberB.register) {
        shifts.push(
          `Register moves from ${memberA.register} to ${memberB.register}.`,
        );
      }
      if (memberB.caution) shifts.push(`Caution: ${memberB.caution}`);
    }
  }
  const posesA = new Set(hitsA.map((h) => h.cluster.pos));
  const posesB = new Set(hitsB.map((h) => h.cluster.pos));
  if (
    hitsA.length > 0 && hitsB.length > 0 &&
    ![...posesA].some((p) => posesB.has(p))
  ) {
    if (fit === "close-shade" || fit === "shade-shift") fit = "sense-risk";
    shifts.push(
      `Part of speech differs (${[...posesA].join("/")} versus ${[...posesB].join("/")}); the sentence grammar will not carry over unchanged.`,
    );
  }

  // Form checks: inflection class, a/an in context, capitalization.
  const inflA = inflectionOf(termA);
  const inflB = inflectionOf(termB);
  if (termA !== termB && inflA !== inflB) {
    formChecks.push(
      `Inflection differs ("${termA}" reads ${inflA}, "${termB}" reads ${inflB}); the replacement may need its own ending for this slot.`,
    );
  }
  if (context && termA && termB) {
    const at = context.toLowerCase().indexOf(termA);
    if (at >= 0) {
      const before = context.slice(0, at);
      const article = /\b(a|an)\s+$/i.exec(before)?.[1]?.toLowerCase();
      if (article) {
        const needed = startsWithVowelSound(termB) ? "an" : "a";
        if (article !== needed) {
          formChecks.push(
            `Article changes: "${article} ${termA}" becomes "${needed} ${termB}".`,
          );
        }
      }
      const originalSlice = context.slice(at, at + termA.length);
      if (/^[A-Z]/.test(originalSlice) && /^[a-z]/.test(termB)) {
        formChecks.push(
          `Capitalization carries over: "${termB}" would open as "${termB[0].toUpperCase()}${termB.slice(1)}".`,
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
// Annotating flat candidate lists (e.g. WordNet lookupRelation output)
// ---------------------------------------------------------------------------

/** Structural view of a thesaurus candidate, e.g. LexiconResult. */
export interface SynonymCandidateInput {
  word: string;
  pos?: readonly string[];
}

export interface AnnotatedSynonymCandidate {
  term: string;
  /** Parts of speech the source lexicon reported, when given. */
  sourcePos: string[];
  status: "shared-sense" | "listed-elsewhere" | "unknown-shade";
  /** Shade candidate in the shared cluster, when status allows. */
  candidate: SynonymCandidate | null;
  /** Clusters the candidate sits in, when listed at all. */
  clusterLabels: string[];
  note: string;
}

/**
 * Annotate a flat synonym list (from WordNet or any thesaurus)
 * with shade readings where the tables know both words. Candidates
 * the tables do not know stay in the list as unknown-shade —
 * absence here is a table boundary, never a reason to drop a
 * thesaurus result. Order: shared-sense by distance, then
 * listed-elsewhere, then unknown-shade, each A–Z within ties.
 */
export function annotateSynonymCandidates(
  query: string,
  candidates: readonly SynonymCandidateInput[],
  options: SynonymOptions = {},
): AnnotatedSynonymCandidate[] {
  const normalized = normalizeSynonymTerm(query);
  const lexicon = resolveLexicon(options);
  const queryHits = lexicon.byTerm.get(normalized) ?? [];
  const seen = new Set<string>();
  const out: AnnotatedSynonymCandidate[] = [];
  for (const input of candidates) {
    const term = normalizeSynonymTerm(input.word);
    if (!term || term === normalized || seen.has(term)) continue;
    seen.add(term);
    const hits = lexicon.byTerm.get(term) ?? [];
    let best: SynonymCandidate | null = null;
    for (const queryHit of queryHits) {
      const hit = hits.find((h) => h.cluster.id === queryHit.cluster.id);
      if (!hit) continue;
      const candidate = toCandidate(hit.cluster, hit.member, queryHit.member);
      if (!best || candidate.distance < best.distance) best = candidate;
    }
    const clusterLabels = hits.map((h) => h.cluster.label);
    out.push({
      term,
      sourcePos: [...(input.pos ?? [])],
      status: best
        ? "shared-sense"
        : hits.length > 0
        ? "listed-elsewhere"
        : "unknown-shade",
      candidate: best,
      clusterLabels,
      note: best
        ? best.member.note
        : hits.length > 0
        ? `Listed under ${clusterLabels.join(", ")}, not under a sense of "${normalized}" here; the thesaurus sense may differ.`
        : "Not in the synonym tables; shade unknown here, candidate kept.",
    });
  }
  const statusRank = {
    "shared-sense": 0,
    "listed-elsewhere": 1,
    "unknown-shade": 2,
  } as const;
  return out
    .sort((a, b) =>
      statusRank[a.status] - statusRank[b.status] ||
      (a.candidate?.distance ?? 0) - (b.candidate?.distance ?? 0) ||
      a.term.localeCompare(b.term))
    .slice(0, clampLimit(options.maxResults, SYNONYM_DEFAULT_MAX_RESULTS));
}

// ---------------------------------------------------------------------------
// Tokenizing
// ---------------------------------------------------------------------------

export interface SynonymToken {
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
 * Hyphenated forms split (well-off -> well, off) so phrase members
 * match either spelling; sentence splitting is the simple
 * terminal-punctuation heuristic and abbreviations can split a
 * sentence — stated, like the sibling depth modules.
 */
export function tokenizeSynonymText(text: string): SynonymToken[] {
  const lineStarts = [0];
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === "\n") lineStarts.push(i + 1);
  }
  const sentenceEnds: number[] = [];
  for (const match of text.matchAll(SENTENCE_END)) {
    sentenceEnds.push(match.index + match[0].length);
  }
  const tokens: SynonymToken[] = [];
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

export interface SynonymOccurrence {
  term: string;
  /** Original text slice, for highlight rendering. */
  text: string;
  start: number;
  end: number;
  lineIndex: number;
  sentenceIndex: number;
  /** Cluster the hit is counted under (first listed sense). */
  clusterId: string;
  clusterLabel: string;
  /** Every cluster the term belongs to; >1 means sense-ambiguous. */
  clusterIds: string[];
  ambiguous: boolean;
  member: SynonymMember;
}

export interface SynonymTermCount {
  term: string;
  clusterId: string;
  count: number;
}

export interface SynonymClusterSummary {
  clusterId: string;
  clusterLabel: string;
  pos: SynonymPos;
  count: number;
  /** Distinct member terms used from this cluster. */
  distinctTerms: number;
  /** Forms seen, count desc then A–Z. */
  forms: SynonymTermCount[];
  meanIntensity: number | null;
  /** Share of all hits, 0..1. */
  shareOfHits: number | null;
}

export interface SynonymRegisterSummary {
  register: SynonymRegister;
  count: number;
  shareOfHits: number | null;
}

export interface SynonymProfile {
  wordCount: number;
  lineCount: number;
  sentenceCount: number;
  sampleStatus: "empty" | "small-sample" | "sample";
  /** Member occurrences found (ambiguous hits count once). */
  hitCount: number;
  /** Hits whose term sits in several clusters (sense unresolved). */
  ambiguousHitCount: number;
  distinctTerms: number;
  distinctClusters: number;
  /** Tokens covered by at least one hit. */
  markedTokenCount: number;
  /** Share of word tokens covered; the rest is unlisted here. */
  markedTokenShare: number | null;
  /** Evidence spans, text order, capped by maxOccurrences. */
  occurrences: SynonymOccurrence[];
  occurrencesTruncated: boolean;
  truncatedByWordCap: boolean;
  /** Mean readings over hits; cross-cluster, so descriptive only. */
  meanIntensity: number | null;
  meanFormality: number | null;
  meanValence: number | null;
  meanSpecificity: number | null;
  /** Clusters present, count desc then label A–Z. */
  clusters: SynonymClusterSummary[];
  /** Every register, canonical order, zero counts included. */
  registers: SynonymRegisterSummary[];
  /** All hit terms, count desc then A–Z. */
  topTerms: SynonymTermCount[];
  /**
   * Share of present clusters where the passage used 2+ distinct
   * members (variation within a sense) versus repeating one word.
   * Descriptive: repetition is a motif or a tic only in context.
   */
  variedClusterShare: number | null;
  /** Share of hits that are repeats of an already-seen term. */
  repeatHitShare: number | null;
  summary: string[];
  caveats: string[];
}

const round2 = (n: number): number => Math.round(n * 100) / 100;
const round3 = (n: number): number => Math.round(n * 1000) / 1000;
const meanOrNull = (sum: number, count: number): number | null =>
  count > 0 ? round2(sum / count) : null;

interface CompiledMember {
  term: string;
  tokens: string[];
  cluster: SynonymCluster;
  member: SynonymMember;
  clusterIds: string[];
}

function compileMembers(lexicon: ResolvedLexicon): Map<string, CompiledMember> {
  const byTerm = new Map<string, CompiledMember>();
  for (const [term, hits] of lexicon.byTerm) {
    const first = hits[0];
    byTerm.set(term, {
      term,
      tokens: term.split(" "),
      cluster: first.cluster,
      member: first.member,
      clusterIds: hits.map((h) => h.cluster.id),
    });
  }
  return byTerm;
}

/**
 * Describe which synonym clusters a passage draws on: counted hits
 * with evidence spans, per-cluster forms and variation, register
 * mix, and mean shade readings over hits. No variety verdict is
 * produced, by design — see the module header.
 */
export function analyzeSynonyms(
  text: string,
  options: SynonymOptions = {},
): SynonymProfile {
  const lexicon = resolveLexicon(options);
  const compiled = compileMembers(lexicon);
  const maxWords = Math.max(
    0,
    Math.floor(options.maxWords ?? SYNONYM_DEFAULT_MAX_WORDS),
  );
  const smallSampleWords = Math.max(
    0,
    Math.floor(options.smallSampleWords ?? SYNONYM_DEFAULT_SMALL_SAMPLE_WORDS),
  );
  const maxOccurrences = clampLimit(
    options.maxOccurrences,
    SYNONYM_DEFAULT_MAX_OCCURRENCES,
  );

  const allTokens = tokenizeSynonymText(text);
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
  const occurrences: SynonymOccurrence[] = [];
  let hitCount = 0;
  let ambiguousHitCount = 0;
  let markedTokenCount = 0;
  const termCounts = new Map<string, SynonymTermCount>();
  const clusterAgg = new Map<
    string,
    {
      cluster: SynonymCluster;
      count: number;
      intensitySum: number;
      forms: Map<string, number>;
    }
  >();
  const registerCounts = new Map<SynonymRegister, number>();
  let intensitySum = 0;
  let formalitySum = 0;
  let valenceSum = 0;
  let specificitySum = 0;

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
    const ambiguous = matched.clusterIds.length > 1;
    if (ambiguous) ambiguousHitCount += 1;
    intensitySum += matched.member.intensity;
    formalitySum += matched.member.formality;
    valenceSum += matched.member.valence;
    specificitySum += matched.member.specificity;
    registerCounts.set(
      matched.member.register,
      (registerCounts.get(matched.member.register) ?? 0) + 1,
    );
    const termKey = `${matched.cluster.id}|${matched.term}`;
    const termEntry = termCounts.get(termKey);
    if (termEntry) termEntry.count += 1;
    else {
      termCounts.set(termKey, {
        term: matched.term,
        clusterId: matched.cluster.id,
        count: 1,
      });
    }
    let agg = clusterAgg.get(matched.cluster.id);
    if (!agg) {
      agg = {
        cluster: matched.cluster,
        count: 0,
        intensitySum: 0,
        forms: new Map(),
      };
      clusterAgg.set(matched.cluster.id, agg);
    }
    agg.count += 1;
    agg.intensitySum += matched.member.intensity;
    agg.forms.set(matched.term, (agg.forms.get(matched.term) ?? 0) + 1);
    if (occurrences.length < maxOccurrences) {
      occurrences.push({
        term: matched.term,
        text: text.slice(firstToken.start, lastToken.end),
        start: firstToken.start,
        end: lastToken.end,
        lineIndex: firstToken.lineIndex,
        sentenceIndex: firstToken.sentenceIndex,
        clusterId: matched.cluster.id,
        clusterLabel: matched.cluster.label,
        clusterIds: [...matched.clusterIds],
        ambiguous,
        member: matched.member,
      });
    }
    i += matchedLength;
  }

  const clusters: SynonymClusterSummary[] = [...clusterAgg.values()]
    .map((agg) => ({
      clusterId: agg.cluster.id,
      clusterLabel: agg.cluster.label,
      pos: agg.cluster.pos,
      count: agg.count,
      distinctTerms: agg.forms.size,
      forms: [...agg.forms.entries()]
        .map(([term, count]) => ({
          term,
          clusterId: agg.cluster.id,
          count,
        }))
        .sort((a, b) => b.count - a.count || a.term.localeCompare(b.term)),
      meanIntensity: meanOrNull(agg.intensitySum, agg.count),
      shareOfHits: hitCount > 0 ? round3(agg.count / hitCount) : null,
    }))
    .sort(
      (a, b) =>
        b.count - a.count || a.clusterLabel.localeCompare(b.clusterLabel),
    );
  const topTerms = [...termCounts.values()].sort(
    (a, b) => b.count - a.count || a.term.localeCompare(b.term),
  );
  const variedClusters = clusters.filter((c) => c.distinctTerms >= 2).length;
  const repeatHits = topTerms.reduce(
    (sum, t) => sum + Math.max(0, t.count - 1),
    0,
  );

  const summary: string[] = [];
  if (wordCount === 0) {
    summary.push("No words to profile.");
  } else if (hitCount === 0) {
    summary.push(
      `None of the ${wordCount} words is in the synonym tables. That is a table boundary, not a finding about the passage.`,
    );
  } else {
    summary.push(
      `${hitCount} synonym-table hits across ${clusters.length} cluster${clusters.length === 1 ? "" : "s"} and ${topTerms.length} distinct term${topTerms.length === 1 ? "" : "s"}, covering ${markedTokenCount} of ${wordCount} words.`,
    );
    const top = clusters[0];
    summary.push(
      `Most-drawn cluster: ${top.clusterLabel} (${top.count} hits, forms: ${top.forms.map((f) => f.term).join(", ")}).`,
    );
    if (clusters.length > 1) {
      summary.push(
        `${variedClusters} of ${clusters.length} clusters use more than one member word; the rest repeat a single choice. Repetition and variation are both craft choices — context decides which.`,
      );
    }
    if (ambiguousHitCount > 0) {
      summary.push(
        `${ambiguousHitCount} hit${ambiguousHitCount === 1 ? "" : "s"} ${ambiguousHitCount === 1 ? "is" : "are"} sense-ambiguous (the word sits in several clusters) and counted under the first listed sense.`,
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
    distinctTerms: topTerms.length,
    distinctClusters: clusters.length,
    markedTokenCount,
    markedTokenShare: wordCount > 0
      ? round3(markedTokenCount / wordCount)
      : null,
    occurrences,
    occurrencesTruncated: hitCount > occurrences.length,
    truncatedByWordCap,
    meanIntensity: meanOrNull(intensitySum, hitCount),
    meanFormality: meanOrNull(formalitySum, hitCount),
    meanValence: meanOrNull(valenceSum, hitCount),
    meanSpecificity: meanOrNull(specificitySum, hitCount),
    clusters,
    registers: SYNONYM_REGISTERS.map((register) => ({
      register,
      count: registerCounts.get(register) ?? 0,
      shareOfHits: hitCount > 0
        ? round3((registerCounts.get(register) ?? 0) / hitCount)
        : null,
    })),
    topTerms: topTerms.slice(
      0,
      clampLimit(options.maxResults, SYNONYM_DEFAULT_MAX_RESULTS),
    ),
    variedClusterShare: clusters.length > 0
      ? round3(variedClusters / clusters.length)
      : null,
    repeatHitShare: hitCount > 0 ? round3(repeatHits / hitCount) : null,
    summary,
    caveats: [...CAVEATS],
  };
}

// ---------------------------------------------------------------------------
// Segments (verse/chorus, scene/letter, chapter drafts…)
// ---------------------------------------------------------------------------

export interface SynonymSegmentInput {
  label: string;
  text: string;
}

export interface SynonymSegmentProfile {
  label: string;
  profile: SynonymProfile;
}

export interface SynonymSharedAcrossSegments {
  clusterId: string;
  clusterLabel: string;
  /** Segment labels drawing on this cluster, input order. */
  segmentLabels: string[];
  totalCount: number;
}

export interface SynonymSegmentsResult {
  segments: SynonymSegmentProfile[];
  /** Clusters present in 2+ segments, most shared first. */
  sharedClusters: SynonymSharedAcrossSegments[];
  caveats: string[];
}

/** Sanitize untrusted segment data; invalid entries are dropped. */
export function sanitizeSynonymSegments(
  raw: unknown,
): SynonymSegmentInput[] {
  if (!Array.isArray(raw)) return [];
  const out: SynonymSegmentInput[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const label = cleanText(item.label, 120);
    if (!label || typeof item.text !== "string") continue;
    out.push({ label, text: item.text });
  }
  return out;
}

/**
 * Profile each segment separately and report which synonym
 * clusters recur across segments — a chorus returning to the
 * anger cluster in hotter words than the verse, a letter cooling
 * the register of a scene. Descriptive recurrence only.
 */
export function analyzeSynonymSegments(
  segments: readonly SynonymSegmentInput[],
  options: SynonymOptions = {},
): SynonymSegmentsResult {
  const clean = sanitizeSynonymSegments(segments);
  const profiles = clean.map((segment) => ({
    label: segment.label,
    profile: analyzeSynonyms(segment.text, options),
  }));
  const shared = new Map<string, SynonymSharedAcrossSegments>();
  for (const { label, profile } of profiles) {
    for (const cluster of profile.clusters) {
      let entry = shared.get(cluster.clusterId);
      if (!entry) {
        entry = {
          clusterId: cluster.clusterId,
          clusterLabel: cluster.clusterLabel,
          segmentLabels: [],
          totalCount: 0,
        };
        shared.set(cluster.clusterId, entry);
      }
      entry.segmentLabels.push(label);
      entry.totalCount += cluster.count;
    }
  }
  return {
    segments: profiles,
    sharedClusters: [...shared.values()]
      .filter((entry) => entry.segmentLabels.length >= 2)
      .sort(
        (a, b) =>
          b.segmentLabels.length - a.segmentLabels.length ||
          b.totalCount - a.totalCount ||
          a.clusterLabel.localeCompare(b.clusterLabel),
      ),
    caveats: [...CAVEATS],
  };
}
