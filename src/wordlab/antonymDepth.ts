// VersoPad antonym depth (wave 19, lane 7) — opposition structure
// for the Word Lab. Original logic and hand-authored tables; no
// external assets, datasets, or copied dictionary text.
//
// The flat thesaurus list (lexicon.ts / wordnet.ts) answers "which
// words oppose this one?" This module answers the writer's next
// questions: "oppose how, how strongly, and what sits between?"
// Oppositions are modelled as axes with two poles and, where the
// language keeps one, a named midpoint. Every axis carries its
// opposition kind — gradable (hot/cold, a scale with a middle),
// complementary (alive/dead, no middle in the frame), converse
// (buy/sell, one event seen from two sides), or directional
// (arrive/depart, movement reversed) — because the kind decides
// what negation, comparison, and a swap actually do. Every member
// carries a pole, a strength (distance from the centre, or for
// converse/directional axes how markedly it picks its side),
// formality, and valence readings, plus a short original note.
// On top of the tables sit strength-matched opposite search (a
// balanced flip pairs hot with cold, not with cool), a two-word
// comparison, a swap assessment (what flipping this word in this
// sentence does, negation included), opposition traps (pairs that
// look like clean opposites and are not: guilty/innocent,
// married/single, love/hate), annotation of flat candidate lists
// from any thesaurus, and a descriptive profile of which axes a
// passage draws on, how its poles balance, and where both poles
// meet inside one sentence — the raw material of antithesis.
//
// Descriptive, never prescriptive: no pole is the "good" side and
// no flip is an improvement. A chorus may want the extreme pole, a
// narrator the midpoint, an argument the false binary exposed or
// deliberately used. Balance is a count, not a virtue; one-sided
// axes are stance or focus only in context. This module reports
// the axes, poles, and counts; the writer judges.
//
// Honesty rules, mirroring synonymDepth.ts / registerDepth.ts:
// - Opposition is sense-specific. Light opposes dark (brightness)
//   and heavy (weight); right opposes wrong and left. A word sits
//   on every axis its senses earn, text counting cannot tell which
//   sense a passage used, and such hits are flagged ambiguous,
//   attributed to the first listed axis for counting, and never
//   silently resolved.
// - Strength, formality, and valence readings are hand-authored
//   guidance on 0–5 / −2..+2 scales, relative within an axis, not
//   measurements of English. Strength 4 on temperature and
//   strength 4 on wealth are not the same quantity; cross-axis
//   averages in a profile describe the table's readings of the
//   passage's hits, nothing more.
// - Kinds describe the frame, not the world. Alive/dead is
//   complementary in ordinary talk and fuzzy at a hospital bed;
//   married/single leaves divorced and widowed standing outside
//   the pair. Midpoint and exception members are listed where
//   English keeps them, and the traps table names the rest.
// - Negation is not opposition. "Not hot" does not land on cold,
//   and "not guilty" is a verdict, not a character reference.
//   The swap assessment flags negated contexts instead of
//   pretending a flip is arithmetic.
// - The built-in table is finite. A word's absence means only
//   "not in this table" — never that it has no opposite or that a
//   candidate is wrong. annotateAntonymCandidates keeps unknown
//   candidates visible as unknown-opposition instead of dropping
//   them, and same-pole candidates (synonyms wearing an antonym
//   list's clothes) are labelled, not hidden.
// - Word forms are not lemmatized. "Arrived" does not match
//   "arrive" unless a form is listed; swap checks flag inflection
//   mismatches as a form question, not an error.
// - The caller's own lexicon (saved words with the writer's pole
//   and strength readings, a domain glossary) wins over the
//   built-in table member for member: the writer's ear for their
//   own vocabulary is the authority here.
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
// store antonym profiles for locked private documents.

import { clampLimit } from "./modes";

// ---------------------------------------------------------------------------
// Vocabulary of the model
// ---------------------------------------------------------------------------

/** Built-in tables are hand-authored guidance; usage moves. */
export const ANTONYM_TABLES_VERSION = "antonym-depth-1";
export const ANTONYM_TABLES_REVIEW_DUE = "2027-12-29";

export type AntonymPos =
  | "adjective"
  | "verb"
  | "noun"
  | "adverb"
  | "phrase";

export const ANTONYM_POSES: readonly AntonymPos[] = [
  "adjective", "verb", "noun", "adverb", "phrase",
];

export type AntonymRegister =
  | "slang"
  | "informal"
  | "neutral"
  | "formal"
  | "literary"
  | "technical";

export const ANTONYM_REGISTERS: readonly AntonymRegister[] = [
  "slang", "informal", "neutral", "formal", "literary", "technical",
];

/**
 * How the two poles of an axis relate. The kind decides what the
 * middle holds, what negation does, and whether comparatives run.
 */
export type AntonymKind =
  | "gradable"
  | "complementary"
  | "converse"
  | "directional";

export interface AntonymKindInfo {
  kind: AntonymKind;
  label: string;
  description: string;
  example: string;
  /** A named or nameable middle exists between the poles. */
  hasMidpoint: boolean;
  /** "Not A" lands on B inside the frame (alive/dead), or not. */
  negationImpliesOpposite: boolean;
  /** Comparative forms run along the axis (hotter/colder). */
  comparatives: boolean;
}

export const ANTONYM_KINDS: readonly AntonymKindInfo[] = [
  { kind: "gradable", label: "Gradable", description: "Two ends of one scale with room between: things can be lukewarm, medium, or neither hot nor cold, and comparatives (hotter, colder) move along the scale. Negating one pole does not land on the other.", example: "hot / cold", hasMidpoint: true, negationImpliesOpposite: false, comparatives: true },
  { kind: "complementary", label: "Complementary", description: "An either/or frame with no middle the frame admits: inside it, not-A is B. The frame is a way of talking, not a law of the world — exceptions (divorced, a draw, dawn) stand outside it and are listed where English names them.", example: "alive / dead", hasMidpoint: false, negationImpliesOpposite: true, comparatives: false },
  { kind: "converse", label: "Converse", description: "One relationship or event seen from its two sides: a sale is a buy from one chair and a sell from the other. Flipping the word flips the viewpoint, so sentence roles (subject, object, from/to) must turn with it.", example: "buy / sell", hasMidpoint: false, negationImpliesOpposite: false, comparatives: false },
  { kind: "directional", label: "Directional / reversive", description: "Movement, order, or a reversible act and its undoing: arrive against depart, lock against unlock. The flip reverses a path or a state change rather than a quality.", example: "arrive / depart", hasMidpoint: false, negationImpliesOpposite: false, comparatives: false },
];

const KIND_INFO = new Map(ANTONYM_KINDS.map((k) => [k.kind, k]));
const KIND_SET = new Set<string>(ANTONYM_KINDS.map((k) => k.kind));
const POS_SET = new Set<string>(ANTONYM_POSES);
const REGISTER_SET = new Set<string>(ANTONYM_REGISTERS);

/** Which side of an axis a member sits on; midpoint is strength 0. */
export type AntonymPole = "a" | "b" | "midpoint";

export const ANTONYM_POLES: readonly AntonymPole[] = ["a", "b", "midpoint"];

/** Below this many words a profile is labelled a small sample. */
export const ANTONYM_DEFAULT_SMALL_SAMPLE_WORDS = 50;
/** Default list cap; counts always cover the whole text. */
export const ANTONYM_DEFAULT_MAX_RESULTS = 50;
/** Default evidence cap; counts are never capped. */
export const ANTONYM_DEFAULT_MAX_OCCURRENCES = 200;
/** Default word cap for one analysis; truncation is reported. */
export const ANTONYM_DEFAULT_MAX_WORDS = 60000;

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface AntonymMember {
  /** Word or short phrase, normalized (lowercase). */
  term: string;
  pole: AntonymPole;
  /**
   * Distance from the centre, 1 (near the middle) .. 5 (extreme
   * pole word); 0 for midpoint members. On converse/directional
   * axes it reads as how markedly the term picks its side.
   */
  strength: number;
  /** −2 (slang/casual) .. +2 (formal/literary). */
  formality: number;
  /** −2 (negative colouring) .. +2 (positive colouring). */
  valence: number;
  register: AntonymRegister;
  /** What this member keeps of its pole, in original wording. */
  note: string;
  /**
   * Swap caution: grammar pattern, sense trap, or frame exception
   * a flip must respect. Absent when none is listed.
   */
  caution?: string;
  source: "built-in" | "caller";
}

export interface AntonymAxis {
  /** Stable kebab-case id, e.g. "temperature", "buy-sell". */
  id: string;
  /** Display label, e.g. "Hot / cold". */
  label: string;
  pos: AntonymPos;
  kind: AntonymKind;
  /** What varies along the axis, in original wording. */
  dimension: string;
  /** Name of the A pole, e.g. "Hot". Signed position is positive. */
  poleALabel: string;
  /** Name of the B pole, e.g. "Cold". Signed position is negative. */
  poleBLabel: string;
  /** What the middle holds and what negation does on this axis. */
  scaleNote: string;
  members: readonly AntonymMember[];
  source: "built-in" | "caller";
}

/**
 * One caller-supplied member. Entries sharing an axisId form or
 * extend an axis; a caller member replaces the built-in member
 * with the same axisId + term. label/pos/kind/dimension/pole
 * labels/scaleNote describe a new axis and are ignored for a
 * built-in axisId. Entries without a valid pole are dropped:
 * a pole guessed wrong would flip every reading built on it.
 */
export interface AntonymLexiconEntry {
  axisId: string;
  term: string;
  pole: AntonymPole;
  strength?: number;
  formality?: number;
  valence?: number;
  register?: AntonymRegister;
  note?: string;
  caution?: string;
  label?: string;
  pos?: AntonymPos;
  kind?: AntonymKind;
  dimension?: string;
  poleALabel?: string;
  poleBLabel?: string;
  scaleNote?: string;
}

export interface AntonymOptions {
  /** Writer-tagged members; win over the built-in table. */
  lexicon?: readonly AntonymLexiconEntry[];
  /** Allowlist of opposition kinds for candidate lists. Default: all. */
  kinds?: readonly AntonymKind[];
  /** Allowlist of registers for candidate lists. Default: all. */
  registers?: readonly AntonymRegister[];
  /** Allowlist of parts of speech for candidate lists. Default: all. */
  poses?: readonly AntonymPos[];
  /** List cap (max 1000). Default 50; counts are never capped. */
  maxResults?: number;
  /** Evidence cap for text profiles. Default 200. */
  maxOccurrences?: number;
  /** Word cap for one analysis. Default 60000. */
  maxWords?: number;
  /** Small-sample word threshold. Default 50. */
  smallSampleWords?: number;
}

export interface AntonymCandidate {
  term: string;
  axisId: string;
  axisLabel: string;
  kind: AntonymKind;
  pos: AntonymPos;
  pole: AntonymPole;
  member: AntonymMember;
  /** Candidate strength minus query strength (signed). */
  strengthDelta: number;
  /** |candidate strength − target strength|; 0 is a matched flip. */
  strengthMatch: number;
  /** Plain-language reasons for the ranking. */
  reasons: string[];
}

const CAVEATS: readonly string[] = [
  "Strength, formality, and valence readings are hand-authored guidance, relative within each axis — not measurements, and not comparable across axes.",
  "A matched-strength opposite is a balanced flip, not the only correct one: a deliberate over- or under-flip is a craft choice.",
  "Negation is not opposition: \"not hot\" does not land on cold, and complementary frames (alive/dead) describe a way of talking, not the whole world.",
  "Absence from the table means only \"not listed here\"; English opposition is far larger than any shipped table.",
  "Polysemous words sit on several axes (light against dark and against heavy); a text hit cannot tell which sense was used and is flagged ambiguous.",
];

// ---------------------------------------------------------------------------
// Built-in tables (hand-authored; original wording in every note)
//
// Member tuple: [term, pole, strength, formality, valence, note,
// register?, caution?]. Register defaults from formality
// (−2 slang, −1 informal, 0 neutral, +1/+2 formal) unless given.
// Midpoint members carry strength 0 by construction.
// ---------------------------------------------------------------------------

type MemberTuple = readonly [
  term: string,
  pole: AntonymPole,
  strength: number,
  formality: number,
  valence: number,
  note: string,
  register?: AntonymRegister,
  caution?: string,
];

interface AxisSpec {
  id: string;
  label: string;
  pos: AntonymPos;
  kind: AntonymKind;
  dimension: string;
  poleALabel: string;
  poleBLabel: string;
  scaleNote: string;
  members: readonly MemberTuple[];
}

const registerFromFormality = (formality: number): AntonymRegister =>
  formality <= -2 ? "slang"
  : formality === -1 ? "informal"
  : formality === 0 ? "neutral"
  : "formal";

const AXIS_SPECS: readonly AxisSpec[] = [
  {
    id: "temperature", label: "Hot / cold", pos: "adjective", kind: "gradable",
    dimension: "Temperature: how hot or cold a thing, a day, or a welcome feels.",
    poleALabel: "Hot", poleBLabel: "Cold",
    scaleNote: "A full scale with a named middle (lukewarm, tepid). Not hot usually means warm or cool, not cold; the flip to cold overshoots the negation.",
    members: [
      ["warm", "a", 2, 0, 1, "Comfortably heated; warm hands, and a warm welcome borrows the comfort."],
      ["hot", "a", 4, 0, 0, "The plain pole word; a hot stove, a hot day, hot gossip at the edges."],
      ["boiling", "a", 5, 0, -1, "At water's limit, or complaining so; boiling soup, a boiling room."],
      ["scorching", "a", 5, 0, -1, "Hot enough to burn surfaces; scorching sun, a scorching review."],
      ["lukewarm", "midpoint", 0, 0, -1, "Neither hot nor cold, and usually a disappointment: lukewarm tea, lukewarm support."],
      ["tepid", "midpoint", 0, 1, -1, "Lukewarm in formal dress; tepid water, a tepid response to the plan."],
      ["mild", "midpoint", 0, 0, 1, "Gently in between, weather first; a mild evening, a mild curry."],
      ["ambient", "midpoint", 0, 1, 0, "The temperature of the surroundings, measured rather than felt.", "technical"],
      ["cool", "b", 2, 0, 1, "Pleasantly below warm; a cool breeze, and a cool head borrows the calm."],
      ["cold", "b", 4, 0, -1, "The plain pole word; cold hands, cold coffee, a cold stare at the edges."],
      ["freezing", "b", 5, 0, -2, "At or below ice point, or complaining so; freezing rain, freezing rooms."],
      ["frigid", "b", 5, 1, -2, "Bitterly cold with a formal edge; frigid air, a frigid welcome."],
      ["cryogenic", "b", 5, 1, 0, "Cold as laboratory equipment makes it; cryogenic storage, cryogenic sleep.", "technical"],
    ],
  },
  {
    id: "size", label: "Big / small", pos: "adjective", kind: "gradable",
    dimension: "Size: how large or small a thing, an amount, or a deal is.",
    poleALabel: "Big", poleBLabel: "Small",
    scaleNote: "A scale whose middle (medium, average) is mostly a clothing and statistics word. Not big does not promise small; most things are neither.",
    members: [
      ["big", "a", 3, 0, 0, "The everyday pole word; big house, big deal, big sister — size and weight both."],
      ["large", "a", 3, 0, 0, "Big with a measuring tape nearby; large print, a large family."],
      ["sizable", "a", 3, 1, 0, "Respectably large, counted rather than felt; a sizable donation."],
      ["huge", "a", 4, 0, 0, "Well past big; huge relief and huge mistake borrow the scale."],
      ["enormous", "a", 5, 0, 0, "So large it strains the frame; enormous pressure, enormous eyes."],
      ["massive", "a", 5, 0, 0, "Big with weight and solidity; a massive door, a massive failure."],
      ["medium", "midpoint", 0, 0, 0, "The labelled middle; medium size, medium heat, a medium build."],
      ["average", "midpoint", 0, 0, 0, "The statistical middle, praise or insult by tone; average height, average work.", undefined, "Average can wound where medium only measures."],
      ["small", "b", 3, 0, 0, "The neutral pole word; small print, a small kindness, the small hours."],
      ["little", "b", 3, 0, 1, "Small with affection or pity in it; a little house, poor little thing."],
      ["petite", "b", 3, 0, 1, "Small and neat, mostly of people and clothing sizes; a compliment by design."],
      ["tiny", "b", 4, 0, 1, "Very small, often endearing; tiny hands, a tiny bit of patience."],
      ["microscopic", "b", 5, 0, 0, "Too small to see unaided, or jokingly so; microscopic chances."],
    ],
  },
  {
    id: "speed", label: "Fast / slow", pos: "adjective", kind: "gradable",
    dimension: "Speed: how quickly something moves or happens.",
    poleALabel: "Fast", poleBLabel: "Slow",
    scaleNote: "A scale with a quiet middle (steady, moderate) that praise usually skips. Not fast is usually steady, not slow.",
    members: [
      ["fast", "a", 3, 0, 0, "The broad pole word; a fast car, a fast life, fast friends."],
      ["quick", "a", 3, 0, 1, "Fast over a short span; a quick look, quick hands, a quick wit."],
      ["rapid", "a", 4, 1, 0, "Fast as a rate; rapid growth, rapid fire, rapid transit."],
      ["swift", "a", 4, 1, 1, "Fast and smooth, with grace in it; a swift reply, swift justice.", "literary"],
      ["blazing", "a", 5, -2, 1, "Slang extreme speed; blazing fast, a blazing trail through the bracket."],
      ["steady", "midpoint", 0, 0, 1, "Neither hurrying nor dawdling; a steady pace, steady progress."],
      ["moderate", "midpoint", 0, 1, 0, "The measured middle; moderate speed, moderate success, moderate views."],
      ["gradual", "b", 2, 0, 0, "Slow by steps; a gradual change, a gradual slope."],
      ["slow", "b", 3, 0, 0, "The plain pole word; a slow train, a slow burn, slow to anger."],
      ["sluggish", "b", 3, 0, -1, "Slow and unwilling, like a cold engine; sluggish sales, a sluggish river."],
      ["glacial", "b", 5, 0, -1, "Slow as ice that reshapes valleys; glacial progress, a glacial pace."],
    ],
  },
  {
    id: "strength", label: "Strong / weak", pos: "adjective", kind: "gradable",
    dimension: "Strength: power, force, or intensity in a body, a drink, or a case.",
    poleALabel: "Strong", poleBLabel: "Weak",
    scaleNote: "A scale whose middle borrows average from size. Not strong is usually ordinary, not weak; weak already judges.",
    members: [
      ["strong", "a", 3, 0, 1, "The broad pole word; strong arms, strong coffee, a strong case."],
      ["sturdy", "a", 3, 0, 1, "Built to bear weight without drama; a sturdy table, sturdy boots."],
      ["powerful", "a", 4, 0, 1, "Strong with reach; a powerful engine, a powerful voice."],
      ["jacked", "a", 4, -2, 1, "Slang muscular; gym-built and showing it."],
      ["mighty", "a", 5, 1, 1, "Great-force strong, storybook scale; a mighty river, a mighty blow.", "literary"],
      ["average", "midpoint", 0, 0, 0, "The unremarkable middle; average strength, an average grip."],
      ["weak", "b", 3, 0, -1, "The plain pole word; weak tea, a weak grip, a weak excuse."],
      ["frail", "b", 3, 0, -1, "Delicately breakable; frail health, a frail old man, frail hopes."],
      ["feeble", "b", 4, 0, -2, "Weak with pity or contempt in it; a feeble attempt, a feeble voice."],
      ["puny", "b", 4, -1, -2, "Contemptibly small and weak; puny arms, a puny effort."],
    ],
  },
  {
    id: "age-person", label: "Old / young (people)", pos: "adjective", kind: "gradable",
    dimension: "Age of a person: how many years someone has lived.",
    poleALabel: "Old", poleBLabel: "Young",
    scaleNote: "A scale with one honest middle (middle-aged) and much politeness around it. Not old is usually middle-aged, not young.",
    members: [
      ["old", "a", 3, 0, 0, "The broad pole word; an old man, old bones, old before his time."],
      ["elderly", "a", 3, 1, 0, "Polite for old people; an elderly couple, elderly care."],
      ["aged", "a", 4, 1, 0, "Old with years counted; an aged parent, the aged as a class.", undefined, "Pronounced AY-jid for people."],
      ["ancient", "a", 5, 0, -1, "Very old, civilisations first; calling a person ancient is a joke or a jab."],
      ["middle-aged", "midpoint", 0, 0, 0, "The named middle of a life; middle-aged spread, middle-aged calm."],
      ["young", "b", 3, 0, 1, "The plain pole word; a young mother, young at heart, the young."],
      ["youthful", "b", 3, 0, 1, "Young-seeming, a compliment past a certain age; youthful energy."],
      ["teenage", "b", 4, 0, 0, "Young within one named decade; teenage years, teenage rebellion."],
      ["juvenile", "b", 4, 1, -1, "Young in law or in insult; a juvenile court, juvenile behaviour.", undefined, "Juvenile faults where young only counts years."],
    ],
  },
  {
    id: "age-thing", label: "Old / new (things)", pos: "adjective", kind: "gradable",
    dimension: "Age of a thing: how long it has existed or been in use.",
    poleALabel: "Old", poleBLabel: "New",
    scaleNote: "No common midpoint word: a thing is neither new nor old without a label. Old also splits by value — antique and vintage praise what decrepit buries.",
    members: [
      ["old", "a", 3, 0, 0, "The broad pole word; an old house, old news, an old friend."],
      ["vintage", "a", 3, 0, 2, "Old in the best-year sense; vintage wine, vintage denim."],
      ["antique", "a", 4, 0, 1, "Old and collectible; an antique chair is worth more for its age."],
      ["ancient", "a", 5, 0, 0, "Very old, civilisations first; an ancient oak, ancient history."],
      ["recent", "b", 2, 0, 0, "New in time only; recent events, a recent graduate."],
      ["new", "b", 3, 0, 0, "The plain pole word; a new job, new potatoes, new to the city."],
      ["fresh", "b", 3, 0, 1, "New and unspoiled; fresh bread, fresh evidence, a fresh start."],
      ["novel", "b", 4, 1, 1, "New in kind, not just in time; a novel approach, a novel virus."],
      ["brand-new", "b", 4, -1, 1, "Emphatically unused; brand-new shoes, a brand-new baby."],
    ],
  },
  {
    id: "brightness", label: "Bright / dim", pos: "adjective", kind: "gradable",
    dimension: "Brightness: how much light a place, a surface, or a prospect gives off.",
    poleALabel: "Bright", poleBLabel: "Dim",
    scaleNote: "A scale with a grey middle. Light also opposes heavy on the weight axis; the sense in the sentence picks the axis.",
    members: [
      ["bright", "a", 3, 0, 1, "The plain pole word; bright sun, a bright room, bright prospects."],
      ["light", "a", 3, 0, 1, "Bright as a colour or a sky; a light room, light blue, getting light.", undefined, "Light also opposes heavy; check which sense is live."],
      ["radiant", "a", 4, 1, 2, "Glowing from within; a radiant bride, radiant health.", "literary"],
      ["dazzling", "a", 5, 0, 2, "Bright enough to blind a little; dazzling snow, a dazzling smile."],
      ["gray", "midpoint", 0, 0, 0, "The colour between; a gray morning, gray hair, a gray area."],
      ["dim", "b", 3, 0, -1, "The plain pole word; dim light, a dim memory, dim prospects."],
      ["dark", "b", 4, 0, -1, "Little or no light; a dark street, dark thoughts at the edges."],
      ["murky", "b", 4, 0, -1, "Dim through something suspended; murky water, a murky past."],
      ["pitch-black", "b", 5, 0, -1, "No light at all, tar-dark; a pitch-black cave, pitch-black night."],
    ],
  },
  {
    id: "weight", label: "Heavy / light", pos: "adjective", kind: "gradable",
    dimension: "Weight: how much something weighs or burdens.",
    poleALabel: "Heavy", poleBLabel: "Light",
    scaleNote: "No common midpoint word for luggage or loads. Light also opposes dark on the brightness axis; the sense picks the axis.",
    members: [
      ["heavy", "a", 3, 0, 0, "The plain pole word; a heavy bag, heavy rain, a heavy heart."],
      ["hefty", "a", 4, -1, 0, "Casually, impressively heavy; a hefty fine, a hefty sandwich."],
      ["weighty", "a", 4, 1, 0, "Heavy with importance nearby; a weighty tome, weighty matters."],
      ["massive", "a", 5, 0, 0, "Heavy with solidity; a massive door, massive shoulders."],
      ["light", "b", 3, 0, 1, "The plain pole word; a light suitcase, light reading, light rain.", undefined, "Light also opposes dark; check which sense is live."],
      ["lightweight", "b", 4, 0, 0, "Light by design or by dismissal; a lightweight jacket, a lightweight thinker."],
      ["featherweight", "b", 5, 0, 0, "Light as a boxing class; a featherweight frame, featherweight fabric."],
    ],
  },
  {
    id: "height", label: "Tall / short", pos: "adjective", kind: "gradable",
    dimension: "Height: how tall a person, a building, or a story stands.",
    poleALabel: "Tall", poleBLabel: "Short",
    scaleNote: "A scale whose middle is a phrase (medium height). Short also opposes long; a short person and a short story flip differently.",
    members: [
      ["tall", "a", 3, 0, 0, "The plain pole word for people and towers; tall order at the edges."],
      ["high", "a", 3, 0, 0, "Tall for things measured from a base; a high ceiling, high hopes.", undefined, "High suits ceilings and hopes; tall suits people."],
      ["lofty", "a", 4, 1, 1, "Tall with elevation of spirit nearby; lofty ceilings, lofty ideals.", "literary"],
      ["towering", "a", 5, 0, 1, "Tall enough to loom; a towering figure, towering rage."],
      ["medium height", "midpoint", 0, 0, 0, "The phrased middle; of medium height, neither tall nor short."],
      ["short", "b", 3, 0, 0, "The plain pole word; a short guard, short of breath, short notice."],
      ["low", "b", 3, 0, 0, "Short from a base; a low ceiling, low spirits, a low blow."],
      ["petite", "b", 3, 0, 1, "Short and neat, mostly of people and clothing; a compliment by design."],
      ["squat", "b", 4, 0, -1, "Short and wide-set; a squat tower, squat legs."],
    ],
  },
  {
    id: "length", label: "Long / short", pos: "adjective", kind: "gradable",
    dimension: "Length: how long something runs in space, time, or words.",
    poleALabel: "Long", poleBLabel: "Short",
    scaleNote: "No common midpoint word. Short also opposes tall; brief and concise praise the short pole only for words.",
    members: [
      ["long", "a", 3, 0, 0, "The plain pole word; a long road, a long night, long odds."],
      ["lengthy", "a", 4, 1, -1, "Long with impatience in it; a lengthy delay, a lengthy speech."],
      ["extended", "a", 4, 1, 0, "Made longer on purpose; an extended stay, extended family."],
      ["endless", "a", 5, 0, -1, "Long past bearing; endless meetings, an endless summer."],
      ["short", "b", 3, 0, 0, "The plain pole word; a short story, a short fuse, short change."],
      ["brief", "b", 3, 0, 1, "Short and to the point, words first; a brief note, a brief visit."],
      ["concise", "b", 4, 1, 2, "Short because nothing is wasted; concise prose, a concise answer."],
      ["truncated", "b", 4, 1, -1, "Cut short by a system; a truncated file, a truncated season."],
    ],
  },
  {
    id: "happiness", label: "Happy / sad", pos: "adjective", kind: "gradable",
    dimension: "Mood: how happy or sad someone feels or seems.",
    poleALabel: "Happy", poleBLabel: "Sad",
    scaleNote: "A scale with a spoken middle (okay, fine) that often masks more than it measures. Not happy is usually flat, not sad.",
    members: [
      ["glad", "a", 2, 0, 1, "Pleased about something in particular; glad takes a reason (glad you came).", undefined, "Usually predicative: \"a glad man\" sounds dated."],
      ["happy", "a", 3, 0, 1, "The everyday pole word, broad enough for a mood, a marriage, or a coincidence."],
      ["cheerful", "a", 3, 0, 2, "Bright in manner as much as in feeling; a cheerful face, a cheerful room."],
      ["delighted", "a", 4, 1, 2, "Strong pleasure, often at news or an offer; a polite word doing warm work."],
      ["stoked", "a", 4, -2, 2, "Slang excitement, surf-and-skate lineage; dates and places the speaker."],
      ["ecstatic", "a", 5, 0, 2, "Beyond ordinary pleasure, almost out of oneself; easy to overspend."],
      ["okay", "midpoint", 0, -1, 0, "The spoken middle; okay is an answer that ends questions."],
      ["fine", "midpoint", 0, 0, 0, "The middle that can mask; \"I'm fine\" measures the wish to stop asking.", undefined, "Fine as a midpoint often means the opposite of fine."],
      ["down", "b", 2, -1, 0, "Low spirits in casual dress; down about something, down for a day."],
      ["sad", "b", 3, 0, -1, "The broad pole word for people, songs, and endings alike."],
      ["unhappy", "b", 3, 0, -1, "Sad with a cause attached; unhappy with a decision, unhappy in a marriage."],
      ["bummed", "b", 3, -2, -1, "Slang disappointment, smaller than it sounds; bummed out about a plan."],
      ["miserable", "b", 4, 0, -2, "Wretched and uncomfortable, body included: cold, wet, and miserable."],
      ["devastated", "b", 5, 0, -2, "Flattened by news; the disaster metaphor is still audible."],
    ],
  },
  {
    id: "calm-anger", label: "Calm / angry", pos: "adjective", kind: "gradable",
    dimension: "Temper: how calm or angry someone is.",
    poleALabel: "Calm", poleBLabel: "Angry",
    scaleNote: "No neutral midpoint word: the space between calm and annoyed goes unnamed. Not angry does not promise calm, and a furious-to-serene flip overcorrects.",
    members: [
      ["calm", "a", 3, 0, 1, "The plain pole word; calm water borrows it, a calm voice earns it."],
      ["composed", "a", 4, 1, 1, "Calm assembled on purpose; composed under questioning."],
      ["unruffled", "a", 4, 1, 1, "Calm that feathers prove; unruffled by the heckling."],
      ["serene", "a", 4, 1, 2, "Calm with light in it; a serene face, serene acceptance.", "literary"],
      ["annoyed", "b", 2, 0, -1, "Irritated by a specific bother; the smallest honest anger."],
      ["angry", "b", 3, 0, -1, "The neutral pole word; angry at a person, angry about a thing."],
      ["pissed", "b", 4, -2, -2, "Slang anger in American use; in British use it means drunk.", "slang", "Region flips the sense: angry (US) versus drunk (UK)."],
      ["furious", "b", 5, 0, -2, "Anger at full blaze; furious letters get written and unsent."],
      ["livid", "b", 5, 0, -2, "So angry the colour drains or floods; a face word as much as a feeling word."],
    ],
  },
  {
    id: "beauty", label: "Beautiful / ugly", pos: "adjective", kind: "gradable",
    dimension: "Appearance: how beautiful or ugly someone or something looks.",
    poleALabel: "Beautiful", poleBLabel: "Ugly",
    scaleNote: "A scale whose middle (ordinary-looking) is mostly said kindly or not at all. Not beautiful is usually plain, not ugly.",
    members: [
      ["pretty", "a", 2, 0, 1, "Pleasing in a light, surface way; a pretty face, a pretty tune."],
      ["lovely", "a", 3, 0, 2, "Warmly pleasing; a lovely evening, a lovely voice."],
      ["beautiful", "a", 4, 0, 2, "The full pole word; beautiful hands, a beautiful proof, a beautiful day."],
      ["gorgeous", "a", 5, 0, 2, "Richly, strikingly beautiful; gorgeous hair, a gorgeous sunset."],
      ["stunning", "a", 5, 0, 2, "Beautiful enough to stop you; a stunning dress, a stunning view."],
      ["ordinary-looking", "midpoint", 0, 0, 0, "The kind middle; ordinary-looking, and meant as no insult."],
      ["unremarkable", "midpoint", 0, 1, 0, "The formal middle; an unremarkable face in a remarkable crowd."],
      ["plain", "b", 2, 0, -1, "Unadorned, and of faces a quiet verdict; plain dress, a plain girl.", undefined, "Plain also means clear or simple; context decides."],
      ["homely", "b", 3, 0, -1, "Plain-featured in American use; cosy and welcoming in British use.", undefined, "Region flips the verdict: ugly (US) versus cosy (UK)."],
      ["unattractive", "b", 3, 1, -1, "The report-word pole; unattractive features, an unattractive offer."],
      ["ugly", "b", 4, 0, -2, "The plain pole word; an ugly building, an ugly scene, an ugly truth."],
      ["hideous", "b", 5, 0, -2, "Ugly past looking at; a hideous mask, a hideous mistake."],
    ],
  },
  {
    id: "wealth", label: "Rich / poor", pos: "adjective", kind: "gradable",
    dimension: "Wealth: how much money or property someone has.",
    poleALabel: "Rich", poleBLabel: "Poor",
    scaleNote: "A scale whose middle is a phrase (middle-income, getting by). Not rich is the common condition, not poverty.",
    members: [
      ["comfortable", "a", 2, 0, 1, "Euphemism for well-off without display; a comfortable retirement."],
      ["rich", "a", 4, 0, 0, "The plain pole word; rich soil and rich cake borrow its abundance."],
      ["wealthy", "a", 4, 1, 1, "Rich in the formal register; a wealthy family, wealthy nations."],
      ["affluent", "a", 4, 1, 1, "The sociologist's rich; affluent areas, affluent consumers."],
      ["loaded", "a", 5, -1, 0, "Casual, heavy with money; loaded parents, loaded dice nearby."],
      ["middle-income", "midpoint", 0, 1, 0, "The statistical middle; middle-income households, middle-income streets."],
      ["getting by", "midpoint", 0, -1, 0, "The spoken middle; getting by is survival with dignity intact."],
      ["poor", "b", 3, 0, -1, "The plain pole word; poor soil and poor health borrow its lack."],
      ["broke", "b", 3, -1, -1, "Temporarily out of money; broke until payday, not a life sentence."],
      ["flat broke", "b", 4, -1, -1, "Broke with the emphasis flat; flat broke and laughing about it."],
      ["penniless", "b", 5, 1, -2, "Not a coin to the name; a penniless poet, penniless and proud.", "literary"],
      ["destitute", "b", 5, 1, -2, "Without the basics at all; destitute families, left destitute."],
    ],
  },
  {
    id: "cleanliness", label: "Clean / dirty", pos: "adjective", kind: "gradable",
    dimension: "Cleanliness: how clean or dirty a thing, a room, or a record is.",
    poleALabel: "Clean", poleBLabel: "Dirty",
    scaleNote: "A scale with a lived-in middle that hosts defend. Not clean is usually lived-in, not filthy.",
    members: [
      ["tidy", "a", 3, 0, 1, "Ordered rather than washed; a tidy desk, a tidy sum."],
      ["clean", "a", 3, 0, 1, "The plain pole word; clean hands, a clean record, a clean break."],
      ["spotless", "a", 5, 0, 2, "No spot survives inspection; a spotless kitchen, a spotless record."],
      ["pristine", "a", 5, 1, 2, "Clean as first made; pristine snow, a pristine copy."],
      ["lived-in", "midpoint", 0, 0, 1, "The defended middle; a lived-in room, lived-in jeans."],
      ["dirty", "b", 3, 0, -1, "The plain pole word; dirty hands, dirty money, a dirty look."],
      ["grubby", "b", 4, -1, -1, "Casually, ground-in dirty; grubby knees, grubby fingers."],
      ["soiled", "b", 4, 1, -1, "The laundry-report word; soiled linen, soiled reputations."],
      ["filthy", "b", 5, 0, -2, "Dirty past touching; a filthy floor, filthy rich at the edges."],
    ],
  },
  {
    id: "difficulty", label: "Easy / difficult", pos: "adjective", kind: "gradable",
    dimension: "Difficulty: how hard something is to do or understand.",
    poleALabel: "Easy", poleBLabel: "Difficult",
    scaleNote: "A scale with a manageable middle. Hard also opposes soft; a hard exam and a hard mattress flip on different axes.",
    members: [
      ["easy", "a", 3, 0, 1, "The plain pole word; an easy win, easy money, easy on the eyes."],
      ["simple", "a", 3, 0, 1, "Easy because uncomplicated; a simple recipe, simple pleasures."],
      ["effortless", "a", 4, 0, 2, "Easy-looking mastery; effortless style, an effortless victory."],
      ["a breeze", "a", 4, -1, 1, "Casual, airy ease; the exam was a breeze.", undefined, "Predicative phrase: \"a breeze exam\" does not work."],
      ["manageable", "midpoint", 0, 0, 1, "The workable middle; a manageable workload, manageable pain."],
      ["doable", "midpoint", 0, -1, 1, "The spoken middle; doable by Friday, doable with help."],
      ["difficult", "b", 3, 0, 0, "Hard in the formal register; a difficult child, difficult terrain."],
      ["hard", "b", 3, 0, 0, "The plain pole word; hard work, hard to say, hard times.", undefined, "Hard also opposes soft; check which sense is live."],
      ["tough", "b", 4, 0, 0, "Hard and wearing; a tough exam, tough choices."],
      ["arduous", "b", 5, 1, -1, "Long and exhausting hard; an arduous journey, arduous training.", "literary"],
      ["grueling", "b", 5, 0, -2, "Punishingly hard over time; a grueling schedule, grueling heat."],
    ],
  },
  {
    id: "fullness", label: "Full / empty", pos: "adjective", kind: "gradable",
    dimension: "Fullness: how full a container, a room, or a schedule is.",
    poleALabel: "Full", poleBLabel: "Empty",
    scaleNote: "The famous middle is one state with two framings: half-full and half-empty describe the same glass from opposite poles.",
    members: [
      ["full", "a", 3, 0, 0, "The plain pole word; a full glass, a full house, full of himself."],
      ["packed", "a", 4, -1, 0, "Full past comfort; a packed train, a packed schedule."],
      ["brimming", "a", 5, 0, 1, "Full to the lip and shining; brimming with ideas, brimming eyes."],
      ["half-full", "midpoint", 0, 0, 1, "The middle framed from the full pole; the optimist's glass."],
      ["half-empty", "midpoint", 0, 0, -1, "The same middle framed from the empty pole; the pessimist's glass."],
      ["empty", "b", 3, 0, -1, "The plain pole word; an empty glass, empty promises, an empty chair."],
      ["bare", "b", 3, 0, -1, "Empty of covering or contents; bare shelves, bare feet, bare facts."],
      ["hollow", "b", 4, 0, -1, "Empty inside a shell; a hollow tree, a hollow victory."],
      ["vacant", "b", 4, 1, 0, "Empty and available, rooms and jobs; a vacant seat, a vacant post."],
    ],
  },
  {
    id: "honesty", label: "Honest / dishonest", pos: "adjective", kind: "gradable",
    dimension: "Honesty: how truthful a person, an answer, or a dealing is.",
    poleALabel: "Honest", poleBLabel: "Dishonest",
    scaleNote: "No neutral midpoint word: guarded and economical-with-the-truth lean toward a pole. Not honest is already an accusation, not a middle.",
    members: [
      ["honest", "a", 3, 0, 2, "The plain pole word; an honest answer, honest work, honest mistakes."],
      ["truthful", "a", 3, 0, 1, "Honest about facts; a truthful account, truthful advertising."],
      ["frank", "a", 3, 0, 1, "Honest without cushioning; a frank talk, frank about the odds."],
      ["candid", "a", 4, 0, 1, "Honest in the open, camera nearby; candid photos, a candid interview."],
      ["economical with the truth", "b", 2, 1, -1, "The euphemism pole-ward; economical with the truth in testimony.", undefined, "A euphemism: it accuses while sounding polite."],
      ["dishonest", "b", 3, 0, -2, "The plain pole word; a dishonest dealer, dishonest dealing."],
      ["shady", "b", 4, -2, -1, "Slang dishonest, shadow included; a shady deal, shady characters."],
      ["lying", "b", 4, 0, -2, "Dishonest in the act; a lying witness, lying through his teeth.", undefined, "Lying also means reclining; context decides."],
      ["deceitful", "b", 4, 1, -2, "Dishonest by design; deceitful packaging, a deceitful smile."],
    ],
  },
  {
    id: "correctness", label: "Right / wrong", pos: "adjective", kind: "gradable",
    dimension: "Correctness: how right an answer, a choice, or a road is.",
    poleALabel: "Right", poleBLabel: "Wrong",
    scaleNote: "A scale with a partly-right middle that marking schemes argue over. Right also opposes left; the sense picks the axis.",
    members: [
      ["right", "a", 3, 0, 1, "The plain pole word; the right answer, the right road, right on time.", undefined, "Right also opposes left; check which sense is live."],
      ["correct", "a", 3, 0, 1, "Right by the key; the correct spelling, correct procedure."],
      ["accurate", "a", 4, 1, 1, "Right within tolerance; an accurate map, accurate reporting."],
      ["exact", "a", 4, 0, 1, "Right to the unit; the exact change, exact words."],
      ["partly right", "midpoint", 0, 0, 0, "The argued middle; partly right is where partial credit lives."],
      ["wrong", "b", 3, 0, -1, "The plain pole word; the wrong answer, the wrong road, wrong number."],
      ["mistaken", "b", 3, 0, 0, "Wrong by honest error; a mistaken identity, mistaken kindness."],
      ["incorrect", "b", 3, 1, -1, "The marking-scheme word; an incorrect answer, incorrect usage."],
      ["erroneous", "b", 4, 1, -1, "Wrong in the formal register; an erroneous report, erroneous beliefs."],
    ],
  },
  {
    id: "black-white", label: "Black / white", pos: "adjective", kind: "gradable",
    dimension: "Shade: where a colour sits between black and white.",
    poleALabel: "Black", poleBLabel: "White",
    scaleNote: "A scale with a wide grey middle that rhetoric keeps erasing: black-and-white thinking is the false binary built on this axis.",
    members: [
      ["black", "a", 3, 0, 0, "The plain pole word; black coffee, a black tie, a black mood."],
      ["ebony", "a", 4, 1, 1, "Black as polished wood; ebony hair, an ebony sky.", "literary"],
      ["jet-black", "a", 5, 0, 0, "Black at full depth; jet-black hair, a jet-black night."],
      ["charcoal", "a", 2, 0, 0, "Near the black pole but greyed; a charcoal suit, charcoal skies.", undefined, "Charcoal sits pole-ward of grey, not at the middle."],
      ["gray", "midpoint", 0, 0, 0, "The wide middle; gray hair, a gray area, shades of gray."],
      ["silver", "midpoint", 0, 0, 1, "The shining middle; silver hair, a silver lining.", undefined, "Silver is metallic where gray is matte."],
      ["pale", "b", 2, 0, 0, "Near the white pole, colour drained; a pale face, pale ale.", undefined, "Pale leans white-ward; it is not the pole word."],
      ["white", "b", 3, 0, 0, "The plain pole word; white paper, a white lie, white noise."],
      ["ivory", "b", 4, 1, 1, "White with warmth in it; ivory skin, ivory keys.", "literary"],
      ["snow-white", "b", 5, 0, 1, "White at full brightness; snow-white sheets, a snow-white beard."],
    ],
  },
  {
    id: "good-bad", label: "Good / bad", pos: "adjective", kind: "gradable",
    dimension: "Quality: how good or bad a thing, a performance, or a deed is.",
    poleALabel: "Good", poleBLabel: "Bad",
    scaleNote: "A scale with a so-so middle. Evil is not the matched flip for good — it is stronger and moral where bad is merely poor.",
    members: [
      ["good", "a", 3, 0, 2, "The plain pole word; a good song, good hands, good grief."],
      ["great", "a", 4, 0, 2, "Good past expectation; a great night, great patience."],
      ["excellent", "a", 5, 1, 2, "Good in the report register; excellent work, an excellent fit."],
      ["superb", "a", 5, 1, 2, "Good with a flourish; a superb performance, superb timing."],
      ["so-so", "midpoint", 0, -1, 0, "The spoken middle; so-so food, a so-so day."],
      ["okay", "midpoint", 0, -1, 0, "The shrug middle; an okay film, okay coffee."],
      ["average", "midpoint", 0, 0, 0, "The statistical middle; average work, an average season."],
      ["mediocre", "b", 2, 1, -1, "Below the middle, formally; a mediocre meal, mediocre marks.", undefined, "Mediocre sits bad-ward of average, not at the middle."],
      ["bad", "b", 3, 0, -2, "The plain pole word; a bad song, bad luck, bad blood."],
      ["awful", "b", 4, 0, -2, "Bad past enduring; an awful smell, an awful lot."],
      ["terrible", "b", 4, 0, -2, "Bad with fear in its history; a terrible storm, terrible timing."],
      ["dreadful", "b", 4, 1, -2, "Bad in the formal register; a dreadful mistake, dreadful weather."],
    ],
  },
  {
    id: "early-late", label: "Early / late", pos: "adjective", kind: "gradable",
    dimension: "Timing: how early or late something arrives against a schedule.",
    poleALabel: "Early", poleBLabel: "Late",
    scaleNote: "A scale measured against an agreed time, with on-time as the praised middle. Late also means dead (the late king); that sense has no early.",
    members: [
      ["early", "a", 3, 0, 0, "The plain pole word; an early train, early days, the early bird."],
      ["prompt", "a", 3, 0, 1, "Early or exactly on time, willingly; a prompt reply, prompt payment."],
      ["ahead of schedule", "a", 4, 1, 1, "Early by the project clock; ahead of schedule and under budget."],
      ["premature", "a", 4, 1, -1, "Too early, and judged for it; a premature announcement."],
      ["on time", "midpoint", 0, 0, 1, "The praised middle; on time is the schedule kept exactly."],
      ["punctual", "midpoint", 0, 1, 2, "On time as a character trait; a punctual guest, punctual trains."],
      ["late", "b", 3, 0, -1, "The plain pole word; a late train, late fees, staying up late.", undefined, "Late also means dead: the late king has no early opposite."],
      ["delayed", "b", 3, 0, -1, "Made late by something; a delayed flight, delayed gratification."],
      ["tardy", "b", 3, 1, -1, "The school-report word; tardy arrivals, a tardy apology."],
      ["overdue", "b", 4, 0, -2, "Late past the due date; an overdue book, overdue rent."],
      ["belated", "b", 4, 1, -1, "Late with regret attached; a belated birthday, belated thanks.", "literary"],
    ],
  },
  {
    id: "near-far", label: "Near / far", pos: "adjective", kind: "gradable",
    dimension: "Distance: how near or far something is in space or time.",
    poleALabel: "Near", poleBLabel: "Far",
    scaleNote: "A scale judged from wherever the speaker stands; halfway is a middle between two points, not a distance of its own.",
    members: [
      ["near", "a", 3, 0, 0, "The plain pole word; near the river, near tears, a near miss."],
      ["close", "a", 3, 0, 1, "Near with contact nearby; close friends, a close shave, close up."],
      ["nearby", "a", 3, 0, 0, "Near as a place word; a nearby shop, people nearby."],
      ["adjacent", "a", 4, 1, 0, "Next to, formally; adjacent rooms, adjacent angles."],
      ["halfway", "midpoint", 0, 0, 0, "The middle between two points; halfway home, halfway there.", undefined, "Halfway needs two endpoints; it is not a fixed distance."],
      ["far", "b", 3, 0, 0, "The plain pole word; far away, far from finished, so far so good."],
      ["distant", "b", 4, 0, -1, "Far with coldness nearby; a distant town, a distant father."],
      ["remote", "b", 4, 0, 0, "Far from centres; a remote village, a remote chance."],
      ["faraway", "b", 4, 0, 0, "Far in the storybook key; a faraway land, a faraway look."],
    ],
  },
  {
    id: "always-never", label: "Always / never", pos: "adverb", kind: "gradable",
    dimension: "Frequency: how often something happens, from every time to no time.",
    poleALabel: "Always", poleBLabel: "Never",
    scaleNote: "The cleanest scale in the table: often, sometimes, and rarely step between absolutes that arguments abuse (you always, you never).",
    members: [
      ["always", "a", 5, 0, 0, "Every time, no exceptions claimed; always late, always yours."],
      ["constantly", "a", 4, 0, -1, "Always with irritation nearby; constantly interrupting."],
      ["often", "a", 3, 0, 0, "Many times, not all; often enough, more often than not."],
      ["usually", "a", 3, 0, 0, "Most times, by habit; usually on Fridays, usually right."],
      ["sometimes", "midpoint", 0, 0, 0, "The honest middle; sometimes it rains, sometimes it pours."],
      ["rarely", "b", 3, 0, 0, "Few times; rarely seen, rarely wrong."],
      ["seldom", "b", 3, 1, 0, "Rarely in formal dress; seldom heard, seldom equalled."],
      ["hardly ever", "b", 4, -1, 0, "Almost never, spoken; hardly ever calls, hardly ever rains."],
      ["never", "b", 5, 0, 0, "No time, no exceptions claimed; never again, never mind."],
    ],
  },
  {
    id: "love-hate", label: "Love / hate", pos: "verb", kind: "gradable",
    dimension: "Feeling toward someone or something, from love through indifference to hate.",
    poleALabel: "Love", poleBLabel: "Hate",
    scaleNote: "The true midpoint is indifference, not hate: hate is engagement at the far pole. Not loving someone usually means indifference, not hatred.",
    members: [
      ["like", "a", 2, 0, 1, "The mild pole-ward word; like the song, like her laugh."],
      ["love", "a", 4, 0, 2, "The plain pole word; love the city, love her, love to dance."],
      ["cherish", "a", 4, 1, 2, "Love kept carefully; cherish the memory, cherish her letters.", "literary"],
      ["adore", "a", 5, 0, 2, "Love with worship in it; adore the baby, adore that dress."],
      ["indifferent", "midpoint", 0, 1, 0, "The true middle; indifferent to the outcome, indifferent cooking.", undefined, "Indifferent also means mediocre; context decides."],
      ["don't care", "midpoint", 0, -1, 0, "The spoken middle; don't care either way, don't care at all."],
      ["dislike", "b", 2, 0, -1, "The mild pole-ward word; dislike crowds, dislike the taste."],
      ["hate", "b", 4, 0, -2, "The plain pole word; hate Mondays, hate to ask, hate her ex."],
      ["loathe", "b", 5, 1, -2, "Hate in formal dress; loathe paperwork, loathe the man."],
      ["detest", "b", 5, 1, -2, "Hate with contempt; detest cruelty, detest being late."],
    ],
  },
  {
    id: "alive-dead", label: "Alive / dead", pos: "adjective", kind: "complementary",
    dimension: "Life: whether someone or something is living or dead.",
    poleALabel: "Alive", poleBLabel: "Dead",
    scaleNote: "Complementary in ordinary talk: not alive is dead. Medicine and fiction blur the frame (brain death, the undead); the table keeps the everyday frame and says so.",
    members: [
      ["breathing", "a", 2, 0, 1, "Alive by the smallest sign; still breathing, breathing on his own."],
      ["living", "a", 3, 0, 1, "Alive as a state; living relatives, a living language."],
      ["viable", "a", 3, 1, 0, "Able to live or succeed, measured; a viable fetus, a viable plan.", "technical"],
      ["alive", "a", 4, 0, 1, "The plain pole word; alive and well, alive with music."],
      ["moribund", "b", 2, 1, -2, "Dying, at the pole's edge; a moribund patient, a moribund industry.", "literary", "Moribund is not yet dead; it leans pole-ward."],
      ["lifeless", "b", 3, 0, -2, "Dead or seeming so; a lifeless body, a lifeless performance."],
      ["dead", "b", 4, 0, -2, "The plain pole word; dead leaves, a dead battery, dead silence."],
      ["deceased", "b", 4, 1, -1, "Dead in the formal register; the deceased, deceased estates."],
    ],
  },
  {
    id: "present-absent", label: "Present / absent", pos: "adjective", kind: "complementary",
    dimension: "Presence: whether someone or something is here or not here.",
    poleALabel: "Present", poleBLabel: "Absent",
    scaleNote: "Complementary for roll calls: not present is absent. Away and gone soften the pole toward a reason or a return.",
    members: [
      ["here", "a", 2, -1, 0, "Present in spoken dress; here today, here for you."],
      ["present", "a", 3, 0, 0, "The plain pole word; present at roll call, present company."],
      ["in attendance", "a", 3, 1, 0, "Present formally; in attendance at the hearing."],
      ["accounted for", "a", 3, 0, 1, "Present by checklist; all accounted for, every seat accounted for."],
      ["away", "b", 2, 0, 0, "Absent with a somewhere implied; away on business, away for the summer."],
      ["absent", "b", 3, 0, -1, "The plain pole word; absent from school, an absent father."],
      ["missing", "b", 4, 0, -2, "Absent and looked for; a missing child, a missing piece."],
      ["gone", "b", 4, 0, -1, "Absent past return, or seeming so; gone by morning, long gone."],
    ],
  },
  {
    id: "true-false", label: "True / false", pos: "adjective", kind: "complementary",
    dimension: "Truth: whether a claim, a story, or a friend is true or false.",
    poleALabel: "True", poleBLabel: "False",
    scaleNote: "Complementary for claims in logic: not true is false. Stories, memories, and people live between, which partly-true phrases exist to say.",
    members: [
      ["true", "a", 3, 0, 1, "The plain pole word; a true story, true love, true north."],
      ["correct", "a", 3, 0, 1, "True by the key; the correct answer, correct procedure."],
      ["factual", "a", 3, 1, 0, "True as record; a factual account, factual errors."],
      ["veridical", "a", 5, 1, 0, "True in the philosopher's sense; a veridical perception.", "technical"],
      ["false", "b", 3, 0, -1, "The plain pole word; a false claim, false teeth, a false friend."],
      ["wrong", "b", 3, 0, -1, "False by the key; the wrong answer, wrong number."],
      ["fabricated", "b", 4, 1, -2, "Made up on purpose; fabricated evidence, a fabricated quote."],
      ["erroneous", "b", 4, 1, -1, "False in the formal register; an erroneous report."],
    ],
  },
  {
    id: "on-off", label: "On / off", pos: "adjective", kind: "complementary",
    dimension: "Switch state: whether a device, a light, or a plan is on or off.",
    poleALabel: "On", poleBLabel: "Off",
    scaleNote: "Complementary for switches: not on is off. Dimmers and standby modes are engineering middles the everyday pair ignores.",
    members: [
      ["on", "a", 3, 0, 0, "The plain pole word; the light is on, the plan is on."],
      ["switched on", "a", 3, 0, 0, "On by an act; switched on at dawn, switched on and humming."],
      ["live", "a", 4, 0, 0, "On with current in it; a live wire, a live broadcast.", undefined, "Live wire means energized; live broadcast means now."],
      ["off", "b", 3, 0, 0, "The plain pole word; the light is off, the plan is off."],
      ["switched off", "b", 3, 0, 0, "Off by an act; switched off for the night."],
      ["dead", "b", 4, 0, -1, "Off past reviving, circuits first; a dead phone, a dead line.", undefined, "Dead here is the switch sense, not the life sense."],
    ],
  },
  {
    id: "guilty-innocent", label: "Guilty / innocent", pos: "adjective", kind: "complementary",
    dimension: "Culpability: whether someone did the thing they are blamed for.",
    poleALabel: "Guilty", poleBLabel: "Innocent",
    scaleNote: "Complementary as a moral pair, not as a legal one: a not-guilty verdict means unproven, which is why not guilty sits pole-ward of innocent, not on it.",
    members: [
      ["at fault", "a", 3, 0, -1, "Guilty of the smaller thing; at fault in the crash."],
      ["guilty", "a", 4, 0, -2, "The plain pole word; a guilty verdict, a guilty conscience."],
      ["culpable", "a", 4, 1, -2, "Guilty in the formal register; culpable negligence."],
      ["not guilty", "b", 3, 1, 0, "The verdict phrase; not guilty means the case was not proven.", undefined, "Not guilty is a legal outcome, not a claim of innocence."],
      ["cleared", "b", 3, 0, 1, "Released from blame; cleared of charges, cleared to fly."],
      ["innocent", "b", 4, 0, 1, "The plain pole word; an innocent man, innocent questions."],
      ["blameless", "b", 4, 1, 1, "Innocent past assigning; a blameless life, blameless in the matter."],
    ],
  },
  {
    id: "married-single", label: "Married / single", pos: "adjective", kind: "complementary",
    dimension: "Marital status: whether someone is married or not.",
    poleALabel: "Married", poleBLabel: "Single",
    scaleNote: "Treated as complementary on forms, with named exceptions standing outside the pair: divorced, widowed, and separated are third states, listed as midpoint exceptions, not middles.",
    members: [
      ["married", "a", 3, 0, 0, "The plain pole word; married with children, married to the job."],
      ["wed", "a", 4, 1, 1, "Married in the ceremonial key; newly wed, wed in June.", "literary"],
      ["hitched", "a", 3, -2, 1, "Slang married; got hitched in Vegas, hitched for a decade."],
      ["divorced", "midpoint", 0, 0, 0, "A third state, not a middle; divorced and co-parenting.", undefined, "Divorced is an exception to the pair, not a midpoint of feeling."],
      ["widowed", "midpoint", 0, 0, -1, "A third state by loss; widowed young, widowed twice.", undefined, "Widowed is an exception to the pair, not a midpoint."],
      ["separated", "midpoint", 0, 0, -1, "Apart but still married in law; separated for a year.", undefined, "Separated people are legally married; the form lies kindly."],
      ["single", "b", 3, 0, 0, "The plain pole word; single again, a single ticket, single file."],
      ["unmarried", "b", 3, 1, 0, "Single in the formal register; unmarried partners, unmarried mothers."],
      ["unattached", "b", 3, 0, 0, "Single and available, said lightly; unattached and travelling."],
    ],
  },
  {
    id: "day-night", label: "Day / night", pos: "noun", kind: "complementary",
    dimension: "Time of day: the light half of the cycle against the dark half.",
    poleALabel: "Day", poleBLabel: "Night",
    scaleNote: "Complementary as a pair of halves, with named thresholds between them: dawn and dusk are crossings, listed as midpoint exceptions.",
    members: [
      ["day", "a", 3, 0, 0, "The plain pole word; all day, day after day, a day off."],
      ["daylight", "a", 4, 0, 1, "Day as light itself; daylight hours, in broad daylight."],
      ["noon", "a", 5, 0, 0, "The day's peak; high noon, noon deadline."],
      ["dawn", "midpoint", 0, 0, 1, "The crossing into day; dawn patrol, dawn of an era.", undefined, "Dawn is a threshold, not a middle amount of day."],
      ["dusk", "midpoint", 0, 0, 0, "The crossing into night; at dusk, dusk till dawn.", undefined, "Dusk is a threshold, not a middle amount of night."],
      ["twilight", "midpoint", 0, 1, 0, "The lit threshold either way; twilight years, civil twilight.", "literary"],
      ["gloaming", "midpoint", 0, 1, 0, "Dusk in the old poetic word; in the gloaming, homeward.", "literary"],
      ["night", "b", 3, 0, 0, "The plain pole word; all night, a night off, night after night."],
      ["darkness", "b", 4, 0, -1, "Night as absence of light; total darkness, darkness falls."],
      ["midnight", "b", 5, 0, 0, "The night's peak; past midnight, a midnight deadline."],
    ],
  },
  {
    id: "buy-sell", label: "Buy / sell", pos: "verb", kind: "converse",
    dimension: "Exchange: one transaction seen from the buyer's chair or the seller's.",
    poleALabel: "Buy", poleBLabel: "Sell",
    scaleNote: "Converse: every buy is someone's sell. Flipping the verb flips who pays and who hands over; the sentence roles must turn with it.",
    members: [
      ["buy", "a", 3, 0, 0, "The plain pole word; buy a house, buy time, buy the story."],
      ["purchase", "a", 3, 1, 0, "Buy in the formal register; purchase tickets, purchase power."],
      ["snap up", "a", 4, -1, 1, "Buy fast before others; snap up the last seats."],
      ["sell", "b", 3, 0, 0, "The plain pole word; sell a house, sell out, sell the idea."],
      ["vend", "b", 4, 1, 0, "Sell as a trade; vend snacks, vending machines.", "technical"],
      ["flog", "b", 4, -1, -1, "Sell off cheaply, British-leaning; flog the car, flog tickets."],
      ["auction", "b", 4, 0, 0, "Sell to the highest bidder; auction the estate, auction online."],
    ],
  },
  {
    id: "lend-borrow", label: "Lend / borrow", pos: "verb", kind: "converse",
    dimension: "Temporary transfer: one loan seen from the lender's side or the borrower's.",
    poleALabel: "Lend", poleBLabel: "Borrow",
    scaleNote: "Converse with grammar attached: lend to, borrow from. Flipping the verb without flipping the preposition reverses who ends up with the thing.",
    members: [
      ["lend", "a", 3, 0, 1, "The plain pole word; lend a hand, lend money, lend an ear.", undefined, "Lend takes to: lend it to her, not lend it from her."],
      ["loan", "a", 3, 0, 0, "Lend as a bank does; loan the car, loan shark nearby."],
      ["advance", "a", 4, 1, 0, "Lend ahead of due; advance a month's pay, advance funds."],
      ["borrow", "b", 3, 0, 0, "The plain pole word; borrow a charger, borrow trouble.", undefined, "Borrow takes from: borrow it from her, not borrow it to her."],
      ["take out", "b", 3, 0, 0, "Borrow from an institution; take out a loan, take out insurance."],
      ["mooch", "b", 4, -2, -1, "Slang borrow without returning; mooch fries, mooch a ride."],
    ],
  },
  {
    id: "teach-learn", label: "Teach / learn", pos: "verb", kind: "converse",
    dimension: "Knowledge transfer: giving understanding against gaining it.",
    poleALabel: "Teach", poleBLabel: "Learn",
    scaleNote: "A lopsided converse: teaching can happen without learning, and learning without a teacher. The flip changes the claim, not just the chair.",
    members: [
      ["teach", "a", 3, 0, 1, "The plain pole word; teach piano, teach her to drive."],
      ["instruct", "a", 4, 1, 0, "Teach formally or by order; instruct the class, instruct counsel."],
      ["tutor", "a", 4, 0, 1, "Teach one to one; tutor maths, tutor after school."],
      ["educate", "a", 4, 1, 1, "Teach toward a formed mind; educate the public, educate abroad."],
      ["learn", "b", 3, 0, 1, "The plain pole word; learn piano, learn to drive, learn the hard way."],
      ["study", "b", 3, 0, 0, "Learn by effort over time; study law, study the map."],
      ["pick up", "b", 3, -1, 1, "Learn casually by exposure; pick up Spanish, pick up habits."],
      ["memorize", "b", 4, 0, 0, "Learn by heart exactly; memorize lines, memorize the route."],
      ["master", "b", 5, 0, 2, "Learn past difficulty; master the instrument, master the craft.", undefined, "Master claims success; learn only claims the process."],
    ],
  },
  {
    id: "parent-child", label: "Parent / child", pos: "noun", kind: "converse",
    dimension: "Kinship role: the raising generation against the raised one.",
    poleALabel: "Parent", poleBLabel: "Child",
    scaleNote: "Converse roles, not kinds of people: every parent is someone's child. The flip is relative to a relationship, never absolute.",
    members: [
      ["parent", "a", 3, 0, 0, "The plain pole word; a single parent, parent company nearby."],
      ["mother", "a", 3, 0, 1, "Parent in the maternal role; mother tongue, mother ship."],
      ["father", "a", 3, 0, 1, "Parent in the paternal role; father figure, father time."],
      ["progenitor", "a", 5, 1, 0, "Parent in the formal and biological register; progenitors of the line.", "technical"],
      ["child", "b", 3, 0, 0, "The plain pole word; an only child, child of the sixties."],
      ["son", "b", 3, 0, 0, "Child in the male role; a prodigal son, son of a gun."],
      ["daughter", "b", 3, 0, 0, "Child in the female role; a daughter of the house."],
      ["offspring", "b", 4, 1, 0, "Child in the formal and biological register; offspring of the cross."],
    ],
  },
  {
    id: "host-guest", label: "Host / guest", pos: "noun", kind: "converse",
    dimension: "Hospitality role: the one who gives the gathering against the one received.",
    poleALabel: "Host", poleBLabel: "Guest",
    scaleNote: "Converse roles around one table or one show: flipping swaps who provides and who is provided for.",
    members: [
      ["host", "a", 3, 0, 1, "The plain pole word; a dinner host, a talk-show host, a host of angels."],
      ["hostess", "a", 3, 0, 0, "Host in the dated feminine form; a hostess gift, a restaurant hostess.", undefined, "Hostess is dated and gendered where host is not."],
      ["master of ceremonies", "a", 4, 1, 0, "Host as an office; master of ceremonies for the gala."],
      ["guest", "b", 3, 0, 1, "The plain pole word; a dinner guest, a guest room, be my guest."],
      ["visitor", "b", 2, 0, 0, "Guest without the invitation implied; a visitor centre, hospital visitors."],
      ["invitee", "b", 4, 1, 0, "Guest on the list, formally; invitees only, an invitee badge."],
    ],
  },
  {
    id: "before-after", label: "Before / after", pos: "adverb", kind: "converse",
    dimension: "Order: earlier than a reference point against later than it.",
    poleALabel: "Before", poleBLabel: "After",
    scaleNote: "Converse around a reference point that must be named or implied: before dinner flips to after dinner only when dinner stays put.",
    members: [
      ["before", "a", 3, 0, 0, "The plain pole word; before noon, the night before, before long."],
      ["earlier", "a", 2, 0, 0, "Before by comparison; earlier today, an earlier draft."],
      ["beforehand", "a", 3, 0, 0, "Before as preparation; pay beforehand, warn me beforehand."],
      ["prior to", "a", 4, 1, 0, "Before in the formal register; prior to departure."],
      ["after", "b", 3, 0, 0, "The plain pole word; after noon, the morning after, after all."],
      ["later", "b", 2, 0, 0, "After by comparison; later today, a later draft."],
      ["afterward", "b", 3, 0, 0, "After as sequence; dinner afterward, afterward we talked."],
      ["following", "b", 4, 1, 0, "After in the formal register; following the meeting."],
    ],
  },
  {
    id: "arrive-depart", label: "Arrive / depart", pos: "verb", kind: "directional",
    dimension: "Travel direction: coming to a place against leaving it.",
    poleALabel: "Arrive", poleBLabel: "Depart",
    scaleNote: "Directional: the flip reverses a journey leg. Arrive at, depart from — the prepositions turn with the verb.",
    members: [
      ["arrive", "a", 3, 0, 0, "The plain pole word; arrive at noon, arrive at a decision.", undefined, "Arrive takes at/in: arrive at the station."],
      ["get in", "a", 3, -1, 0, "Arrive in spoken dress; get in late, get in before dark."],
      ["reach", "a", 3, 0, 0, "Arrive by effort or extent; reach the summit, reach an agreement."],
      ["leave", "b", 2, 0, 0, "Depart in everyday dress; leave at dawn, leave a note."],
      ["depart", "b", 3, 1, 0, "The formal pole word; depart from gate nine, depart this life.", undefined, "Depart takes from: depart from the station."],
      ["set out", "b", 3, 0, 0, "Depart toward a goal; set out at dawn, set out to prove it."],
      ["take off", "b", 4, -1, 0, "Depart by air or by hurry; take off at six, take off running."],
    ],
  },
  {
    id: "enter-exit", label: "Enter / exit", pos: "verb", kind: "directional",
    dimension: "Threshold direction: going in against going out.",
    poleALabel: "Enter", poleBLabel: "Exit",
    scaleNote: "Directional across a boundary: the flip keeps the doorway and reverses the crossing.",
    members: [
      ["enter", "a", 3, 0, 0, "The plain pole word; enter the room, enter a contest, enter data."],
      ["go in", "a", 2, -1, 0, "Enter in spoken dress; go in first, go in swinging."],
      ["step in", "a", 3, 0, 0, "Enter or intervene; step in from the cold, step in to help."],
      ["exit", "b", 3, 0, 0, "The plain pole word; exit the building, exit the program."],
      ["leave", "b", 2, 0, 0, "Exit in everyday dress; leave the room, leave the group chat."],
      ["go out", "b", 2, -1, 0, "Exit in spoken dress; go out for air, go out together."],
      ["withdraw", "b", 4, 1, 0, "Exit by decision, formally; withdraw from the race, withdraw funds."],
    ],
  },
  {
    id: "rise-fall", label: "Rise / fall", pos: "verb", kind: "directional",
    dimension: "Vertical movement: going up against going down.",
    poleALabel: "Rise", poleBLabel: "Fall",
    scaleNote: "Directional along one vertical: prices, suns, and empires all borrow it. A fall can be sudden where a rise is usually earned slowly.",
    members: [
      ["rise", "a", 3, 0, 1, "The plain pole word; rise at dawn, prices rise, rise to the occasion."],
      ["climb", "a", 4, 0, 0, "Rise by effort; climb the stairs, climb the charts."],
      ["ascend", "a", 4, 1, 1, "Rise in the formal register; ascend the throne, ascend the stairs."],
      ["soar", "a", 5, 0, 2, "Rise past expectation; spirits soar, prices soar."],
      ["fall", "b", 3, 0, -1, "The plain pole word; fall down, prices fall, fall in love."],
      ["drop", "b", 4, 0, -1, "Fall suddenly or by release; drop a stitch, temperatures drop."],
      ["descend", "b", 4, 1, 0, "Fall in the formal register; descend the stairs, darkness descends."],
      ["sink", "b", 4, 0, -2, "Fall through a medium; sink in mud, sink into debt."],
      ["plummet", "b", 5, 0, -2, "Fall at speed; shares plummet, plummet to earth."],
    ],
  },
  {
    id: "push-pull", label: "Push / pull", pos: "verb", kind: "directional",
    dimension: "Force direction: pressing away against drawing toward.",
    poleALabel: "Push", poleBLabel: "Pull",
    scaleNote: "Directional force on one object: the flip keeps the door and reverses the hand. Doors label the pair because bodies guess wrong.",
    members: [
      ["nudge", "a", 1, 0, 0, "Push at the smallest scale; nudge the door, nudge him awake."],
      ["push", "a", 3, 0, 0, "The plain pole word; push the cart, push your luck, push back."],
      ["shove", "a", 4, -1, -1, "Push roughly; shove past, shove the box aside."],
      ["thrust", "a", 4, 1, 0, "Push with a point or a stage; thrust the spear, thrust into fame."],
      ["tug", "b", 2, 0, 0, "Pull in small jerks; tug a sleeve, tug at the rope."],
      ["pull", "b", 3, 0, 0, "The plain pole word; pull the cart, pull strings, pull together."],
      ["yank", "b", 4, -1, -1, "Pull suddenly; yank the cord, yank him back."],
      ["drag", "b", 4, 0, -1, "Pull along the ground; drag the bag, drag the meeting out.", undefined, "Drag adds friction and reluctance pull does not claim."],
    ],
  },
  {
    id: "lock-unlock", label: "Lock / unlock", pos: "verb", kind: "directional",
    dimension: "Reversible securing: fastening a lock against releasing it.",
    poleALabel: "Lock", poleBLabel: "Unlock",
    scaleNote: "Reversive: the un- prefix undoes the act exactly. Not every verb pair is so tidy — untie works, unarrive does not.",
    members: [
      ["lock", "a", 3, 0, 0, "The plain pole word; lock the door, lock eyes, lock in the price."],
      ["latch", "a", 3, 0, 0, "Lock lightly, a catch not a key; latch the gate."],
      ["bolt", "a", 4, 0, 0, "Lock with a sliding bar; bolt the door, bolt upright nearby."],
      ["secure", "a", 4, 1, 1, "Lock down broadly; secure the building, secure funding."],
      ["unlock", "b", 3, 0, 1, "The plain pole word; unlock the door, unlock the phone."],
      ["unlatch", "b", 3, 0, 0, "Release the catch; unlatch the gate, unlatch the case."],
      ["unbolt", "b", 4, 0, 0, "Draw the bar back; unbolt the door, unbolt the hatch."],
      ["release", "b", 4, 1, 1, "Unlock broadly, people included; release the brake, release the hostages.", undefined, "Release frees more than locks; it outruns the pair."],
    ],
  },
  {
    id: "start-finish", label: "Start / finish", pos: "verb", kind: "directional",
    dimension: "Process direction: beginning something against completing it.",
    poleALabel: "Start", poleBLabel: "Finish",
    scaleNote: "Directional along a process: the middle (continue, carry on) is where most of the time is spent and neither pole word applies.",
    members: [
      ["start", "a", 3, 0, 0, "The everyday pole word; start the car, start over, start to rain."],
      ["begin", "a", 3, 0, 0, "Start in a slightly formal key; begin the meeting, to begin with."],
      ["kick off", "a", 3, -1, 1, "Casual, sporting start; kick off the season, kick off at noon."],
      ["commence", "a", 4, 2, 0, "Begin with ceremony or law; commence proceedings.", "formal"],
      ["end", "b", 3, 0, 0, "The plain pole word; end the call, the story ends, end up somewhere."],
      ["finish", "b", 3, 0, 1, "End by completing; finish homework, finish first."],
      ["wrap up", "b", 3, -1, 1, "Casual tidy ending; wrap up the meeting, wrap up warm."],
      ["conclude", "b", 4, 1, 0, "End formally or by reasoning; conclude the meeting, conclude that."],
    ],
  },
  {
    id: "up-down", label: "Up / down", pos: "adverb", kind: "directional",
    dimension: "Vertical direction: toward the top against toward the bottom.",
    poleALabel: "Up", poleBLabel: "Down",
    scaleNote: "Directional from a standpoint: up and down flip with the speaker's floor, hill, or mood, which is why the pair does so much metaphor work.",
    members: [
      ["up", "a", 3, 0, 0, "The plain pole word; look up, up the stairs, up for it."],
      ["upward", "a", 3, 1, 0, "Up as a direction of travel; upward trend, upward mobility."],
      ["overhead", "a", 4, 0, 0, "Up above the head; planes overhead, overhead costs nearby."],
      ["down", "b", 3, 0, 0, "The plain pole word; look down, down the stairs, down about it."],
      ["downward", "b", 3, 1, 0, "Down as a direction of travel; downward trend, downward spiral."],
      ["underneath", "b", 4, 0, 0, "Down below a surface; underneath the floor, underneath it all."],
    ],
  },
  {
    id: "left-right", label: "Left / right (side)", pos: "noun", kind: "directional",
    dimension: "Side: the left hand's side against the right hand's, from a facing standpoint.",
    poleALabel: "Left", poleBLabel: "Right",
    scaleNote: "Directional from a facing body: my left is your right across a table. Right also opposes wrong; the sense picks the axis.",
    members: [
      ["far left", "a", 5, 0, 0, "Left at the extreme, politics first; the far left, far-left parties."],
      ["left", "a", 3, 0, 0, "The plain pole word; turn left, the left hand, leftovers nearby."],
      ["center", "midpoint", 0, 0, 0, "The middle between sides; dead center, center stage, the political center.", undefined, "Center is spelled centre in British use; one member, two spellings."],
      ["right", "b", 3, 0, 0, "The plain pole word; turn right, the right hand, right away nearby.", undefined, "Right also opposes wrong; check which sense is live."],
      ["far right", "b", 5, 0, 0, "Right at the extreme, politics first; the far right, far-right parties."],
    ],
  },
];

/**
 * Pairs that look like clean opposites and are not: a middle, a
 * third state, a shared event, or a stronger word is hiding in
 * the pair. Original wording; usage notes describe common
 * readings, not rules handed down.
 */
export interface OppositionTrap {
  a: string;
  b: string;
  /** What breaks the clean opposition. */
  trap: string;
}

export const OPPOSITION_TRAPS: readonly OppositionTrap[] = [
  { a: "hot", b: "cold", trap: "A scale, not a switch: lukewarm and cool sit between, and \"not hot\" usually lands there, not on cold." },
  { a: "happy", b: "sad", trap: "The middle is flat or fine, not sad. \"Not happy\" reports a mood's absence more often than its opposite." },
  { a: "love", b: "hate", trap: "Indifference is the true midpoint. Hate is engagement at the far pole, so the opposite of loving is mostly not caring." },
  { a: "guilty", b: "innocent", trap: "Legally the pair is guilty / not guilty, and not guilty means unproven. Innocence is a stronger claim than any verdict makes." },
  { a: "married", b: "single", trap: "Divorced, widowed, and separated stand outside the pair. Forms force the binary; lives do not fit it." },
  { a: "alive", b: "dead", trap: "Clean in ordinary talk, fuzzy at the edges: brain death criteria, life support, and fiction's undead all blur the frame." },
  { a: "black", b: "white", trap: "A wide grey scale rhetorically erased. Black-and-white thinking is the false binary built on this pair." },
  { a: "day", b: "night", trap: "Dawn and dusk are named thresholds between the halves; the pair describes halves, not moments." },
  { a: "buy", b: "sell", trap: "One transaction from two chairs. Flipping the verb without flipping subject and object reverses who pays." },
  { a: "lend", b: "borrow", trap: "One loan, two viewpoints, and the preposition turns with the verb: lend to, borrow from." },
  { a: "teach", b: "learn", trap: "A lopsided converse: teaching can happen with no learning, and learning with no teacher." },
  { a: "parent", b: "child", trap: "Roles, not kinds of people: every parent is someone's child. The opposition is relative to a relationship." },
  { a: "before", b: "after", trap: "Both need a reference point. Before dinner and after dinner flip only while dinner stays put." },
  { a: "win", b: "lose", trap: "A draw stands outside the pair in drawn games, and a pyrrhic win loses while winning." },
  { a: "friend", b: "enemy", trap: "Strangers and acquaintances fill the wide middle; most people are neither, which is the point of both words." },
  { a: "question", b: "answer", trap: "Roles in an exchange, not opposites: a question can be answered with a question, and answers raise more of them." },
  { a: "good", b: "evil", trap: "Evil is stronger and moral where bad is merely poor. The matched flip for good is bad; evil overcorrects." },
  { a: "success", b: "failure", trap: "Partial success fills the middle, and failure is often a step inside success rather than its opposite." },
  { a: "always", b: "never", trap: "Absolutes on a frequency scale: often, sometimes, and rarely step between. In arguments both words usually exaggerate." },
  { a: "open", b: "closed", trap: "Ajar sits between for doors, and open/closed for shops is a schedule, not a state of the door." },
  { a: "north", b: "south", trap: "Opposites on one compass axis only; east and west stand on the other, so the pair is not the whole map." },
  { a: "first", b: "last", trap: "Every middle position stands between them; first and last are ends of a queue, not a pair of states." },
  { a: "light", b: "dark", trap: "Light also opposes heavy. Which opposite is live depends on whether the sentence is about brightness or weight." },
  { a: "right", b: "left", trap: "Right also opposes wrong, and left also means departed. The sense in the sentence picks the axis." },
];

function buildBuiltInAxes(): AntonymAxis[] {
  return AXIS_SPECS.map((spec) => ({
    id: spec.id,
    label: spec.label,
    pos: spec.pos,
    kind: spec.kind,
    dimension: spec.dimension,
    poleALabel: spec.poleALabel,
    poleBLabel: spec.poleBLabel,
    scaleNote: spec.scaleNote,
    source: "built-in" as const,
    members: spec.members.map(
      ([term, pole, strength, formality, valence, note, register, caution]) => ({
        // Stored normalized (middle-aged -> middle aged) so lookups
        // and token matching share one form; notes keep the hyphen.
        term: normalizeAntonymTerm(term),
        pole,
        strength: pole === "midpoint" ? 0 : strength,
        formality,
        valence,
        register: register ?? registerFromFormality(formality),
        note,
        ...(caution ? { caution } : {}),
        source: "built-in" as const,
      }),
    ),
  }));
}

/** Built-in opposition axes, canonical authored order. */
export const ANTONYM_AXES: readonly AntonymAxis[] = Object.freeze(
  buildBuiltInAxes(),
);

// ---------------------------------------------------------------------------
// Normalizing + sanitizing caller data
// ---------------------------------------------------------------------------

const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

/**
 * Normalize a term the way table terms are stored: lowercase, curly
 * apostrophes folded, hyphens and dashes become spaces (middle-aged
 * and middle aged are one member), edge punctuation stripped.
 */
export function normalizeAntonymTerm(term: string): string {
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

/**
 * Sanitize untrusted caller lexicon data. Entries without a usable
 * axisId, term, and valid pole are dropped (a guessed pole would
 * flip every reading built on it); readings are clamped to their
 * scales and rounded, midpoint strength is forced to 0 and pole
 * strength to at least 1; unknown registers/kinds/poses are
 * dropped to defaults. Duplicate axisId + term keeps the last.
 */
export function sanitizeAntonymLexicon(raw: unknown): AntonymLexiconEntry[] {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map<string, AntonymLexiconEntry>();
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const axisId = typeof item.axisId === "string"
      ? item.axisId.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
      : "";
    const term = typeof item.term === "string"
      ? normalizeAntonymTerm(item.term)
      : "";
    const pole = typeof item.pole === "string" &&
        (ANTONYM_POLES as readonly string[]).includes(item.pole)
      ? item.pole as AntonymPole
      : null;
    if (!axisId || !term || !pole) continue;
    const entry: AntonymLexiconEntry = {
      axisId,
      term,
      pole,
      strength: pole === "midpoint"
        ? 0
        : clampReading(item.strength, 1, 5, 3),
      formality: clampReading(item.formality, -2, 2, 0),
      valence: clampReading(item.valence, -2, 2, 0),
      ...(typeof item.register === "string" && REGISTER_SET.has(item.register)
        ? { register: item.register as AntonymRegister }
        : {}),
      ...(cleanText(item.note, 300) ? { note: cleanText(item.note, 300) } : {}),
      ...(cleanText(item.caution, 300)
        ? { caution: cleanText(item.caution, 300) }
        : {}),
      ...(cleanText(item.label, 80) ? { label: cleanText(item.label, 80) } : {}),
      ...(typeof item.pos === "string" && POS_SET.has(item.pos)
        ? { pos: item.pos as AntonymPos }
        : {}),
      ...(typeof item.kind === "string" && KIND_SET.has(item.kind)
        ? { kind: item.kind as AntonymKind }
        : {}),
      ...(cleanText(item.dimension, 300)
        ? { dimension: cleanText(item.dimension, 300) }
        : {}),
      ...(cleanText(item.poleALabel, 80)
        ? { poleALabel: cleanText(item.poleALabel, 80) }
        : {}),
      ...(cleanText(item.poleBLabel, 80)
        ? { poleBLabel: cleanText(item.poleBLabel, 80) }
        : {}),
      ...(cleanText(item.scaleNote, 300)
        ? { scaleNote: cleanText(item.scaleNote, 300) }
        : {}),
    };
    byKey.set(`${axisId}|${term}`, entry);
  }
  return [...byKey.values()];
}

interface ResolvedLexicon {
  axes: AntonymAxis[];
  byId: Map<string, AntonymAxis>;
  /** term -> memberships, canonical axis order. */
  byTerm: Map<string, { axis: AntonymAxis; member: AntonymMember }[]>;
}

let baseLexiconCache: ResolvedLexicon | null = null;

function indexAxes(axes: AntonymAxis[]): ResolvedLexicon {
  const byId = new Map<string, AntonymAxis>();
  const byTerm = new Map<
    string,
    { axis: AntonymAxis; member: AntonymMember }[]
  >();
  for (const axis of axes) {
    byId.set(axis.id, axis);
    for (const member of axis.members) {
      const bucket = byTerm.get(member.term);
      const hit = { axis, member };
      if (bucket) bucket.push(hit);
      else byTerm.set(member.term, [hit]);
    }
  }
  return { axes, byId, byTerm };
}

function resolveLexicon(options: AntonymOptions): ResolvedLexicon {
  const caller = sanitizeAntonymLexicon(options.lexicon ?? []);
  if (caller.length === 0) {
    if (!baseLexiconCache) {
      baseLexiconCache = indexAxes([...ANTONYM_AXES]);
    }
    return baseLexiconCache;
  }
  // Copy-on-write: built-in axes the caller touches are cloned;
  // the frozen table is never mutated. Caller members replace
  // built-in members with the same axisId + term outright.
  const axes: AntonymAxis[] = ANTONYM_AXES.map((a) => ({
    ...a,
    members: [...a.members],
  }));
  const byId = new Map(axes.map((a) => [a.id, a]));
  for (const entry of caller) {
    let axis = byId.get(entry.axisId);
    if (!axis) {
      axis = {
        id: entry.axisId,
        label: entry.label ?? entry.axisId,
        pos: entry.pos ?? "phrase",
        kind: entry.kind ?? "gradable",
        dimension: entry.dimension ?? "Caller-defined dimension.",
        poleALabel: entry.poleALabel ?? "Pole A",
        poleBLabel: entry.poleBLabel ?? "Pole B",
        scaleNote: entry.scaleNote ??
          "Caller-defined axis; the writer's own scale note belongs here.",
        members: [],
        source: "caller",
      };
      axes.push(axis);
      byId.set(axis.id, axis);
    }
    const member: AntonymMember = {
      term: entry.term,
      pole: entry.pole,
      strength: entry.strength ?? (entry.pole === "midpoint" ? 0 : 3),
      formality: entry.formality ?? 0,
      valence: entry.valence ?? 0,
      register: entry.register ??
        registerFromFormality(entry.formality ?? 0),
      note: entry.note ??
        "Member from the writer's own antonym lexicon, with the readings they assigned.",
      ...(entry.caution ? { caution: entry.caution } : {}),
      source: "caller",
    };
    const at = axis.members.findIndex((m) => m.term === entry.term);
    if (at >= 0) {
      (axis.members as AntonymMember[])[at] = member;
    } else {
      (axis.members as AntonymMember[]).push(member);
    }
  }
  return indexAxes(axes);
}

function candidateAllowed(
  axis: AntonymAxis,
  member: AntonymMember,
  options: AntonymOptions,
): boolean {
  if (options.kinds && !options.kinds.includes(axis.kind)) return false;
  if (options.registers && !options.registers.includes(member.register)) {
    return false;
  }
  if (options.poses && !options.poses.includes(axis.pos)) return false;
  return true;
}

// ---------------------------------------------------------------------------
// Signed position + strength match
// ---------------------------------------------------------------------------

/**
 * Signed position on an axis: pole A positive, pole B negative,
 * midpoint 0, magnitude = strength. Scales sort by this value.
 */
export function signedAntonymPosition(
  member: Pick<AntonymMember, "pole" | "strength">,
): number {
  if (member.pole === "midpoint") return 0;
  return member.pole === "a" ? member.strength : -member.strength;
}

/**
 * How unbalanced a flip between two members is: 0 pairs matched
 * pole words (hot/cold), larger values over- or under-flip
 * (furious/calm). Midpoint members sit at strength 0.
 */
export function antonymStrengthMatch(
  a: Pick<AntonymMember, "strength">,
  b: Pick<AntonymMember, "strength">,
): number {
  return Math.abs(a.strength - b.strength);
}

function candidateReasons(
  query: AntonymMember,
  candidate: AntonymMember,
): string[] {
  const reasons: string[] = [];
  if (candidate.pole === "midpoint") {
    reasons.push("midpoint term");
  } else if (query.pole === "midpoint") {
    reasons.push(
      candidate.pole === "a" ? "toward the A pole" : "toward the B pole",
    );
  } else if (candidate.strength === query.strength) {
    reasons.push("matched strength");
  } else if (candidate.strength > query.strength) {
    reasons.push(
      candidate.strength - query.strength >= 2
        ? "much stronger pole word"
        : "stronger pole word",
    );
  } else {
    reasons.push(
      query.strength - candidate.strength >= 2
        ? "much weaker pole word"
        : "weaker pole word",
    );
  }
  if (candidate.formality > query.formality) reasons.push("more formal");
  else if (candidate.formality < query.formality) {
    reasons.push("more casual");
  }
  if (candidate.valence > query.valence) {
    reasons.push("warmer in connotation");
  } else if (candidate.valence < query.valence) {
    reasons.push("colder in connotation");
  }
  return reasons;
}

function toCandidate(
  axis: AntonymAxis,
  member: AntonymMember,
  query: AntonymMember,
  targetStrength: number,
): AntonymCandidate {
  return {
    term: member.term,
    axisId: axis.id,
    axisLabel: axis.label,
    kind: axis.kind,
    pos: axis.pos,
    pole: member.pole,
    member,
    strengthDelta: member.strength - query.strength,
    strengthMatch: Math.abs(member.strength - targetStrength),
    reasons: candidateReasons(query, member),
  };
}

/**
 * Ranking after strength match: the axis's own pole-label word
 * first (cold for temperature, learn for teach/learn — the
 * canonical flip), then formality nearest the query's, then
 * valence nearest its mirror image (a warm word flips to a
 * cold-coloured one), then A–Z. Keeps slang from winning a tie
 * against the plain pole word.
 */
type RankKey = [number, number, number, number, string];

function rankKey(
  candidate: AntonymCandidate,
  query: AntonymMember,
  axis: AntonymAxis,
): RankKey {
  const poleLabel = candidate.pole === "a"
    ? axis.poleALabel
    : candidate.pole === "b"
    ? axis.poleBLabel
    : "";
  return [
    candidate.strengthMatch,
    normalizeAntonymTerm(poleLabel) === candidate.term ? 0 : 1,
    Math.abs(candidate.member.formality - query.formality),
    Math.abs(candidate.member.valence + query.valence),
    candidate.term,
  ];
}

function compareRank(a: RankKey, b: RankKey): number {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || a[3] - b[3] ||
    a[4].localeCompare(b[4]);
}

/** Poles a flip can land on from a given pole. */
function landingPoles(pole: AntonymPole, includeMidpoints: boolean): AntonymPole[] {
  if (pole === "midpoint") {
    return includeMidpoints ? ["a", "b", "midpoint"] : ["a", "b"];
  }
  const opposite: AntonymPole = pole === "a" ? "b" : "a";
  return includeMidpoints ? [opposite, "midpoint"] : [opposite];
}

// ---------------------------------------------------------------------------
// Single-term reading
// ---------------------------------------------------------------------------

export interface AntonymMembership {
  axisId: string;
  axisLabel: string;
  pos: AntonymPos;
  kind: AntonymKind;
  dimension: string;
  poleALabel: string;
  poleBLabel: string;
  scaleNote: string;
  member: AntonymMember;
  /** Opposite-pole members, matched strength first, then A–Z. */
  opposites: AntonymCandidate[];
  /** Same-pole members (near-synonyms on this axis), A–Z. */
  samePole: AntonymMember[];
  /** Named midpoint or exception members, A–Z. */
  midpoints: AntonymMember[];
}

export interface AntonymReading {
  /** Normalized input ("" when nothing word-like was given). */
  term: string;
  known: boolean;
  /** One entry per axis (sense) the term belongs to. */
  memberships: AntonymMembership[];
  /** True when the term sits on more than one axis (polysemy). */
  ambiguous: boolean;
  /** Opposition traps naming this term, if any. */
  traps: OppositionTrap[];
  /** Plain descriptive summary lines; never a verdict. */
  summary: string[];
  caveats: string[];
}

/** Axes (senses) a term belongs to; [] when unlisted. */
export function antonymAxesFor(
  term: string,
  options: AntonymOptions = {},
): AntonymAxis[] {
  const lexicon = resolveLexicon(options);
  const hits = lexicon.byTerm.get(normalizeAntonymTerm(term)) ?? [];
  return hits.map((h) => h.axis);
}

/** Opposition traps naming a term (either side). */
export function oppositionTrapsFor(term: string): OppositionTrap[] {
  const normalized = normalizeAntonymTerm(term);
  return OPPOSITION_TRAPS.filter(
    (t) => t.a === normalized || t.b === normalized,
  );
}

const poleName = (
  axis: Pick<AntonymAxis, "poleALabel" | "poleBLabel">,
  pole: AntonymPole,
): string =>
  pole === "a"
    ? `${axis.poleALabel} pole`
    : pole === "b"
    ? `${axis.poleBLabel} pole`
    : "midpoint";

/**
 * Read one term against the tables: every axis (sense) it sits on,
 * its pole and readings there, its opposite-pole members ranked by
 * strength match, its same-pole neighbours, and any named
 * midpoints. Unknown terms return known:false with the trap check
 * still run — never invented opposites.
 */
export function antonymReading(
  term: string,
  options: AntonymOptions = {},
): AntonymReading {
  const normalized = normalizeAntonymTerm(term);
  const lexicon = resolveLexicon(options);
  const hits = normalized ? lexicon.byTerm.get(normalized) ?? [] : [];
  const memberships: AntonymMembership[] = hits.map(({ axis, member }) => {
    const landings = landingPoles(member.pole, false);
    const target = member.pole === "midpoint" ? 3 : member.strength;
    return {
      axisId: axis.id,
      axisLabel: axis.label,
      pos: axis.pos,
      kind: axis.kind,
      dimension: axis.dimension,
      poleALabel: axis.poleALabel,
      poleBLabel: axis.poleBLabel,
      scaleNote: axis.scaleNote,
      member,
      opposites: axis.members
        .filter((m) => m.term !== normalized && landings.includes(m.pole))
        .filter((m) => candidateAllowed(axis, m, options))
        .map((m) => toCandidate(axis, m, member, target))
        .sort((x, y) => compareRank(rankKey(x, member, axis), rankKey(y, member, axis))),
      samePole: axis.members
        .filter((m) => m.term !== normalized && m.pole === member.pole)
        .filter((m) => candidateAllowed(axis, m, options))
        .slice()
        .sort((x, y) => x.term.localeCompare(y.term)),
      midpoints: axis.members
        .filter((m) => m.pole === "midpoint" && m.term !== normalized)
        .filter((m) => candidateAllowed(axis, m, options))
        .slice()
        .sort((x, y) => x.term.localeCompare(y.term)),
    };
  });
  const traps = oppositionTrapsFor(normalized);
  const summary: string[] = [];
  if (!normalized) {
    summary.push("Nothing word-like to read.");
  } else if (memberships.length === 0) {
    summary.push(
      `"${normalized}" is not in the antonym tables. That means unlisted here, not without an opposite — a thesaurus list can be annotated with annotateAntonymCandidates.`,
    );
  } else {
    for (const m of memberships) {
      const best = m.opposites[0];
      const kindLabel = KIND_INFO.get(m.kind)!.label.toLowerCase();
      summary.push(
        `"${normalized}" sits on ${m.axisLabel} (${m.pos}, ${kindLabel}) at the ${poleName(m, m.member.pole)}, strength ${m.member.strength}/5, formality ${m.member.formality}, valence ${m.member.valence}, ${m.member.register}. ${m.member.note}` +
          (best
            ? ` Matched flip: "${best.term}" (${best.reasons.join(", ")}).`
            : " No opposite-pole member is listed on this axis."),
      );
      if (m.midpoints.length > 0 && m.member.pole !== "midpoint") {
        summary.push(
          `Between the poles on ${m.axisLabel}: ${m.midpoints.map((x) => x.term).join(", ")}. ${m.scaleNote}`,
        );
      }
    }
    if (memberships.length > 1) {
      summary.push(
        `"${normalized}" belongs to ${memberships.length} axes — different senses, not one wider opposition. Pick the axis that matches the sentence.`,
      );
    }
  }
  for (const trap of traps) {
    summary.push(`Opposition trap ${trap.a} / ${trap.b}: ${trap.trap}`);
  }
  return {
    term: normalized,
    known: memberships.length > 0,
    memberships,
    ambiguous: memberships.length > 1,
    traps,
    summary,
    caveats: [...CAVEATS],
  };
}

// ---------------------------------------------------------------------------
// Ranked opposites toward a target strength
// ---------------------------------------------------------------------------

export interface AntonymSearchOptions extends AntonymOptions {
  /** Restrict to one axis (sense) by id. */
  axisId?: string;
  /**
   * Desired pole strength; candidates rank by distance to it.
   * Default: the query's own strength (a matched flip), or 3 for
   * a midpoint query flipping toward either pole.
   */
  targetStrength?: number;
  /** Drop candidates farther than this from the target strength. */
  maxStrengthDelta?: number;
  /** Include named midpoint members as landings. Default false. */
  includeMidpoints?: boolean;
}

/**
 * Opposites for a term, ranked by strength match — a balanced flip
 * by default (hot -> cold, warm -> cool), or toward a target
 * strength when one is given ("angry, but flip it gently").
 * Midpoint queries flip toward both poles. Across several axes
 * (polysemy) a candidate keeps its closest reading; axisId pins
 * one sense. Unknown term -> [].
 */
export function antonymsFor(
  term: string,
  options: AntonymSearchOptions = {},
): AntonymCandidate[] {
  const normalized = normalizeAntonymTerm(term);
  const lexicon = resolveLexicon(options);
  const hits = (lexicon.byTerm.get(normalized) ?? []).filter(
    (h) => !options.axisId || h.axis.id === options.axisId,
  );
  const best = new Map<
    string,
    { candidate: AntonymCandidate; key: RankKey }
  >();
  for (const { axis, member } of hits) {
    const target = clampReading(
      options.targetStrength,
      0,
      5,
      member.pole === "midpoint" ? 3 : member.strength,
    );
    const landings = landingPoles(
      member.pole,
      options.includeMidpoints ?? false,
    );
    for (const fellow of axis.members) {
      if (fellow.term === normalized) continue;
      if (!landings.includes(fellow.pole)) continue;
      if (!candidateAllowed(axis, fellow, options)) continue;
      const candidate = toCandidate(axis, fellow, member, target);
      if (
        options.maxStrengthDelta !== undefined &&
        candidate.strengthMatch > options.maxStrengthDelta
      ) {
        continue;
      }
      const key = rankKey(candidate, member, axis);
      const existing = best.get(fellow.term);
      if (!existing || compareRank(key, existing.key) < 0) {
        best.set(fellow.term, { candidate, key });
      }
    }
  }
  return [...best.values()]
    .sort((x, y) => compareRank(x.key, y.key))
    .slice(0, clampLimit(options.maxResults, ANTONYM_DEFAULT_MAX_RESULTS))
    .map((entry) => entry.candidate);
}

/**
 * One axis as a scale: members ordered by signed position from
 * the B pole's extreme through the midpoint to the A pole's
 * extreme, then formality, then A–Z. Accepts an axis id, or a
 * term whose first axis is used. Unknown -> [].
 */
export function antonymScale(
  axisIdOrTerm: string,
  options: AntonymOptions = {},
): AntonymMember[] {
  const lexicon = resolveLexicon(options);
  const key = axisIdOrTerm.trim().toLowerCase();
  const axis = lexicon.byId.get(key) ??
    lexicon.byTerm.get(normalizeAntonymTerm(axisIdOrTerm))?.[0]?.axis;
  if (!axis) return [];
  return axis.members
    .filter((m) => candidateAllowed(axis, m, options))
    .slice()
    .sort((a, b) =>
      signedAntonymPosition(a) - signedAntonymPosition(b) ||
      a.formality - b.formality ||
      a.term.localeCompare(b.term));
}

/**
 * Search axes by label, dimension, pole label, member term, or
 * note keywords. Every query word must appear somewhere in the
 * axis's text. Results keep canonical axis order.
 */
export function searchAntonymAxes(
  query: string,
  options: AntonymOptions = {},
): AntonymAxis[] {
  const words = normalizeAntonymTerm(query).split(" ").filter(Boolean);
  if (words.length === 0) return [];
  const lexicon = resolveLexicon(options);
  return lexicon.axes.filter((axis) => {
    const haystack = [
      axis.id.replace(/-/g, " "),
      axis.label,
      axis.dimension,
      axis.scaleNote,
      axis.poleALabel,
      axis.poleBLabel,
      axis.kind,
      ...axis.members.flatMap((m) => [m.term, m.note]),
    ].join(" ").toLowerCase();
    return words.every((w) => haystack.includes(w));
  }).slice(0, clampLimit(options.maxResults, ANTONYM_DEFAULT_MAX_RESULTS));
}

// ---------------------------------------------------------------------------
// Two-word comparison
// ---------------------------------------------------------------------------

export type AntonymRelation =
  | "same-term"
  | "direct-opposites"
  | "midpoint-relation"
  | "same-pole"
  | "opposition-trap"
  | "different-axes"
  | "unknown";

export interface AntonymSharedAxis {
  axisId: string;
  axisLabel: string;
  kind: AntonymKind;
  pos: AntonymPos;
  aPole: AntonymPole;
  bPole: AntonymPole;
  /** Signed position of b minus signed position of a. */
  positionDelta: number;
  /** Strength balance of the pairing on this axis. */
  balance: "matched" | "a-stronger" | "b-stronger" | "midpoint-involved";
}

export interface AntonymComparison {
  a: string;
  b: string;
  relation: AntonymRelation;
  /** Axes both terms sit on (shared senses). */
  sharedAxes: AntonymSharedAxis[];
  /**
   * The pairing the relation rests on: a direct-opposite axis if
   * one exists, else the first shared axis. Null when none shared.
   */
  primary: AntonymSharedAxis | null;
  trap: OppositionTrap | null;
  /** Plain descriptive lines; never a verdict. */
  summary: string[];
  caveats: string[];
}

const isOppositePair = (x: AntonymPole, y: AntonymPole): boolean =>
  (x === "a" && y === "b") || (x === "b" && y === "a");

/**
 * Compare two terms: shared axes, poles and strength balance on
 * the primary pairing, and whether they are a known opposition
 * trap. "Different axes" means no shared sense in this table —
 * not that the words never oppose each other in English.
 */
export function compareAntonyms(
  a: string,
  b: string,
  options: AntonymOptions = {},
): AntonymComparison {
  const termA = normalizeAntonymTerm(a);
  const termB = normalizeAntonymTerm(b);
  const lexicon = resolveLexicon(options);
  const hitsA = lexicon.byTerm.get(termA) ?? [];
  const hitsB = lexicon.byTerm.get(termB) ?? [];
  const trap = OPPOSITION_TRAPS.find(
    (t) =>
      (t.a === termA && t.b === termB) || (t.a === termB && t.b === termA),
  ) ?? null;

  const sharedAxes: AntonymSharedAxis[] = [];
  for (const hitA of hitsA) {
    const hitB = hitsB.find((h) => h.axis.id === hitA.axis.id);
    if (!hitB) continue;
    const balance: AntonymSharedAxis["balance"] =
      hitA.member.pole === "midpoint" || hitB.member.pole === "midpoint"
        ? "midpoint-involved"
        : hitA.member.strength === hitB.member.strength
        ? "matched"
        : hitA.member.strength > hitB.member.strength
        ? "a-stronger"
        : "b-stronger";
    sharedAxes.push({
      axisId: hitA.axis.id,
      axisLabel: hitA.axis.label,
      kind: hitA.axis.kind,
      pos: hitA.axis.pos,
      aPole: hitA.member.pole,
      bPole: hitB.member.pole,
      positionDelta: signedAntonymPosition(hitB.member) -
        signedAntonymPosition(hitA.member),
      balance,
    });
  }
  const primary = sharedAxes.find((s) => isOppositePair(s.aPole, s.bPole)) ??
    sharedAxes[0] ?? null;

  let relation: AntonymRelation;
  if (!termA || !termB || hitsA.length === 0 || hitsB.length === 0) {
    relation = trap ? "opposition-trap" : "unknown";
  } else if (termA === termB) {
    relation = "same-term";
  } else if (sharedAxes.some((s) => isOppositePair(s.aPole, s.bPole))) {
    relation = "direct-opposites";
  } else if (
    sharedAxes.some((s) => s.aPole === "midpoint" || s.bPole === "midpoint")
  ) {
    relation = "midpoint-relation";
  } else if (sharedAxes.length > 0) {
    relation = "same-pole";
  } else if (trap) {
    relation = "opposition-trap";
  } else {
    relation = "different-axes";
  }

  const summary: string[] = [];
  if (relation === "same-term") {
    summary.push(
      `"${termA}" compared with itself: same pole on every axis it sits on. A word opposes itself only by sense (light against light), which the axes keep separate.`,
    );
  } else if (primary) {
    const axis = lexicon.byId.get(primary.axisId)!;
    const balanceText = primary.balance === "matched"
      ? "matched strength, a balanced flip"
      : primary.balance === "midpoint-involved"
      ? "one side at the midpoint"
      : primary.balance === "a-stronger"
      ? `"${termA}" is the stronger pole word`
      : `"${termB}" is the stronger pole word`;
    summary.push(
      `"${termA}" (${poleName(axis, primary.aPole)}) and "${termB}" (${poleName(axis, primary.bPole)}) share the ${primary.axisLabel} axis (${KIND_INFO.get(primary.kind)!.label.toLowerCase()}): ${balanceText}. ${axis.scaleNote}`,
    );
    if (relation === "same-pole") {
      summary.push(
        `Same pole: on this axis the pair shades meaning rather than flipping it — near-synonyms here, whatever a thesaurus list claimed.`,
      );
    }
  } else if (hitsA.length > 0 && hitsB.length > 0) {
    summary.push(
      `"${termA}" (${hitsA.map((h) => h.axis.label).join(", ")}) and "${termB}" (${hitsB.map((h) => h.axis.label).join(", ")}) share no axis in this table. That is a table boundary, not proof the words never oppose each other.`,
    );
  } else {
    const missing = [
      ...(hitsA.length === 0 && termA ? [termA] : []),
      ...(hitsB.length === 0 && termB ? [termB] : []),
    ];
    summary.push(
      missing.length > 0
        ? `Not in the antonym tables: ${missing.map((m) => `"${m}"`).join(", ")}. No opposition is invented for unlisted words.`
        : "Nothing word-like to compare.",
    );
  }
  if (trap) {
    summary.push(`Opposition trap ${trap.a} / ${trap.b}: ${trap.trap}`);
  }
  return {
    a: termA,
    b: termB,
    relation,
    sharedAxes,
    primary,
    trap,
    summary,
    caveats: [...CAVEATS],
  };
}

// ---------------------------------------------------------------------------
// Swap assessment (flipping a word in place)
// ---------------------------------------------------------------------------

export type AntonymSwapFit =
  | "same-term"
  | "direct-opposite"
  | "midpoint-shift"
  | "same-pole"
  | "different-axes"
  | "unknown";

export interface AntonymSwapAssessment {
  original: string;
  replacement: string;
  fit: AntonymSwapFit;
  /** What the flip does, in plain terms; empty only for same-term. */
  shifts: string[];
  /** Form questions to check (negation, article, inflection…). */
  formChecks: string[];
  comparison: AntonymComparison;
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

const escapeRegExp = (text: string): string =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Comparative/superlative spellings of a term: plain (colder),
 * doubled final consonant (hotter, bigger), dropped final e
 * (larger), and y-to-i (happier). A heuristic for form checks,
 * stated as such; irregular forms (better, worse) are not read.
 */
function comparativePattern(term: string): RegExp {
  const last = term.slice(-1);
  const stems = new Set<string>([term, term + last]);
  if (term.endsWith("e")) stems.add(term.slice(0, -1));
  if (term.endsWith("y")) stems.add(`${term.slice(0, -1)}i`);
  const alternatives = [...stems].map(escapeRegExp).join("|");
  return new RegExp(`\\b(?:${alternatives})(?:er|est)\\b`);
}

const KIND_SWAP_NOTES: Record<AntonymKind, string> = {
  gradable:
    "Gradable axis: a middle exists, so the flip crosses it — check whether landing on a midpoint word says what the sentence means.",
  complementary:
    "Complementary frame: no middle is admitted, so the flip is total inside the frame — and the frame itself may be the thing to question.",
  converse:
    "Converse axis: the flip turns the viewpoint, so subject, object, and from/to roles must turn with the word.",
  directional:
    "Directional axis: the flip reverses a path or undoes a state change; direction words around it (at/from, in/out) may need to turn too.",
};

/**
 * Assess swapping `replacement` in for `original` as an intended
 * flip, optionally in a sentence context. Reports whether the
 * pair truly opposes, how balanced the flip is, what the axis
 * kind does to the sentence, and form checks the swap raises
 * (negation already in the sentence, comparative forms, a/an,
 * inflection, capitalization). It never calls a flip safe:
 * collocation and sense stay with the writer.
 */
export function assessAntonymSwap(
  original: string,
  replacement: string,
  context?: string,
  options: AntonymOptions = {},
): AntonymSwapAssessment {
  const termA = normalizeAntonymTerm(original);
  const termB = normalizeAntonymTerm(replacement);
  const comparison = compareAntonyms(termA, termB, options);
  const lexicon = resolveLexicon(options);
  const hitsA = lexicon.byTerm.get(termA) ?? [];
  const hitsB = lexicon.byTerm.get(termB) ?? [];
  const shifts: string[] = [];
  const formChecks: string[] = [];

  let fit: AntonymSwapFit;
  if (termA && termA === termB) {
    fit = "same-term";
  } else if (hitsA.length === 0 || hitsB.length === 0) {
    fit = "unknown";
    shifts.push(
      "At least one side is unlisted, so no opposition can be read from the tables.",
    );
  } else if (comparison.relation === "direct-opposites") {
    fit = "direct-opposite";
  } else if (comparison.relation === "midpoint-relation") {
    fit = "midpoint-shift";
    shifts.push(
      "One side sits at the midpoint: this softens or sharpens toward a pole rather than flipping across it.",
    );
  } else if (comparison.relation === "same-pole") {
    fit = "same-pole";
    shifts.push(
      `"${termA}" and "${termB}" sit on the same pole here; the swap shades the meaning, it does not flip it.`,
    );
  } else {
    fit = "different-axes";
    shifts.push(
      `"${termA}" and "${termB}" share no axis here; whatever the swap does, the tables cannot read it as an opposition flip.`,
    );
  }

  if (comparison.trap && fit !== "same-term") {
    shifts.push(`Opposition trap: ${comparison.trap.trap}`);
  }
  if (comparison.primary && termA !== termB) {
    const primary = comparison.primary;
    shifts.push(KIND_SWAP_NOTES[primary.kind]);
    if (primary.balance === "a-stronger") {
      shifts.push(
        `"${termB}" is the weaker pole word; the flip under-corrects unless that softening is intended.`,
      );
    } else if (primary.balance === "b-stronger") {
      shifts.push(
        `"${termB}" is the stronger pole word; the flip over-corrects unless that escalation is intended.`,
      );
    } else if (primary.balance === "matched") {
      shifts.push("Matched strength: the flip is balanced on this axis.");
    }
    const memberB = hitsB.find((h) => h.axis.id === primary.axisId)?.member;
    const memberA = hitsA.find((h) => h.axis.id === primary.axisId)?.member;
    if (memberA && memberB) {
      if (memberA.register !== memberB.register) {
        shifts.push(
          `Register moves from ${memberA.register} to ${memberB.register}.`,
        );
      }
      if (memberB.caution) shifts.push(`Caution: ${memberB.caution}`);
    }
  }
  const posesA = new Set(hitsA.map((h) => h.axis.pos));
  const posesB = new Set(hitsB.map((h) => h.axis.pos));
  if (
    hitsA.length > 0 && hitsB.length > 0 &&
    ![...posesA].some((p) => posesB.has(p))
  ) {
    if (fit === "direct-opposite" || fit === "midpoint-shift") {
      fit = "different-axes";
    }
    shifts.push(
      `Part of speech differs (${[...posesA].join("/")} versus ${[...posesB].join("/")}); the sentence grammar will not carry over unchanged.`,
    );
  }

  // Form checks: inflection class, negation and comparative forms
  // in context, a/an, capitalization, phrase-for-word.
  const inflA = inflectionOf(termA);
  const inflB = inflectionOf(termB);
  if (termA !== termB && inflA !== inflB) {
    formChecks.push(
      `Inflection differs ("${termA}" reads ${inflA}, "${termB}" reads ${inflB}); the replacement may need its own ending for this slot.`,
    );
  }
  if (context && termA && termB) {
    const lower = context.toLowerCase();
    const escaped = escapeRegExp(termA);
    const boundary = new RegExp(
      `\\b${escaped.split(" ").join("[\\s-]+")}\\b`,
      "i",
    ).exec(context);
    const at = boundary ? boundary.index : -1;
    if (boundary) {
      const before = context.slice(0, at);
      if (/\b(not|never|no|n't)\s+(?:\w+\s+)?$/i.test(before)) {
        formChecks.push(
          `Negation already in the sentence: flipping "${termA}" under a negation double-flips the claim ("not ${termA}" does not become plain "${termB}").`,
        );
      }
      const article = /\b(a|an)\s+$/i.exec(before)?.[1]?.toLowerCase();
      if (article) {
        const needed = startsWithVowelSound(termB) ? "an" : "a";
        if (article !== needed) {
          formChecks.push(
            `Article changes: "${article} ${termA}" becomes "${needed} ${termB}".`,
          );
        }
      }
      const originalSlice = context.slice(at, at + boundary[0].length);
      if (/^[A-Z]/.test(originalSlice) && /^[a-z]/.test(termB)) {
        formChecks.push(
          `Capitalization carries over: "${termB}" would open as "${termB[0].toUpperCase()}${termB.slice(1)}".`,
        );
      }
    } else if (
      comparativePattern(termA).test(lower) ||
      new RegExp(`\\b(?:more|most|less|least)\\s+${escaped}\\b`).test(lower)
    ) {
      formChecks.push(
        `Comparative form in the sentence: flipping a comparative ("more ${termA}" / "${termA}er") needs the replacement's own comparative, not its base form.`,
      );
    } else {
      formChecks.push(
        `"${termA}" was not found in the context sentence, so negation, article, and capitalization checks were skipped.`,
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
export interface AntonymCandidateInput {
  word: string;
  pos?: readonly string[];
}

export type AnnotatedAntonymStatus =
  | "direct-opposite"
  | "midpoint"
  | "same-pole"
  | "listed-elsewhere"
  | "unknown-opposition";

export interface AnnotatedAntonymCandidate {
  term: string;
  /** Parts of speech the source lexicon reported, when given. */
  sourcePos: string[];
  status: AnnotatedAntonymStatus;
  /** Ranked candidate on a shared axis, when status allows. */
  candidate: AntonymCandidate | null;
  /** Axes the candidate sits on, when listed at all. */
  axisLabels: string[];
  note: string;
}

/**
 * Annotate a flat antonym list (from WordNet or any thesaurus)
 * with opposition structure where the tables know both words.
 * Same-pole candidates — synonyms wearing an antonym list's
 * clothes — are labelled, midpoints are separated from true
 * flips, and candidates the tables do not know stay in the list
 * as unknown-opposition: absence here is a table boundary, never
 * a reason to drop a thesaurus result. Order: direct opposites
 * by strength match, then midpoints, same-pole, listed-elsewhere,
 * unknown-opposition, each A–Z within ties.
 */
export function annotateAntonymCandidates(
  query: string,
  candidates: readonly AntonymCandidateInput[],
  options: AntonymOptions = {},
): AnnotatedAntonymCandidate[] {
  const normalized = normalizeAntonymTerm(query);
  const lexicon = resolveLexicon(options);
  const queryHits = lexicon.byTerm.get(normalized) ?? [];
  const seen = new Set<string>();
  const out: (AnnotatedAntonymCandidate & {
    key: RankKey;
  })[] = [];
  for (const input of candidates) {
    const term = normalizeAntonymTerm(input.word);
    if (!term || term === normalized || seen.has(term)) continue;
    seen.add(term);
    const hits = lexicon.byTerm.get(term) ?? [];
    let status: AnnotatedAntonymStatus = hits.length > 0
      ? "listed-elsewhere"
      : "unknown-opposition";
    let best: AntonymCandidate | null = null;
    let bestKey: RankKey = [0, 0, 0, 0, term];
    for (const queryHit of queryHits) {
      const hit = hits.find((h) => h.axis.id === queryHit.axis.id);
      if (!hit) continue;
      const target = queryHit.member.pole === "midpoint"
        ? 3
        : queryHit.member.strength;
      const candidate = toCandidate(
        hit.axis,
        hit.member,
        queryHit.member,
        target,
      );
      const pairStatus: AnnotatedAntonymStatus =
        isOppositePair(queryHit.member.pole, hit.member.pole)
          ? "direct-opposite"
          : hit.member.pole === "midpoint" ||
              queryHit.member.pole === "midpoint"
          ? "midpoint"
          : "same-pole";
      const statusRank = {
        "direct-opposite": 0,
        "midpoint": 1,
        "same-pole": 2,
        "listed-elsewhere": 3,
        "unknown-opposition": 4,
      } as const;
      if (
        !best ||
        statusRank[pairStatus] < statusRank[status] ||
        (pairStatus === status &&
          compareRank(rankKey(candidate, queryHit.member, hit.axis), bestKey) < 0)
      ) {
        status = pairStatus;
        best = candidate;
        bestKey = rankKey(candidate, queryHit.member, hit.axis);
      }
    }
    const axisLabels = hits.map((h) => h.axis.label);
    out.push({
      term,
      sourcePos: [...(input.pos ?? [])],
      status,
      candidate: best,
      axisLabels,
      note: best
        ? best.member.note
        : hits.length > 0
        ? `Listed under ${axisLabels.join(", ")}, not on an axis of "${normalized}" here; the thesaurus sense may differ.`
        : "Not in the antonym tables; opposition unknown here, candidate kept.",
      key: bestKey,
    });
  }
  const statusRank = {
    "direct-opposite": 0,
    "midpoint": 1,
    "same-pole": 2,
    "listed-elsewhere": 3,
    "unknown-opposition": 4,
  } as const;
  return out
    .sort((x, y) =>
      statusRank[x.status] - statusRank[y.status] ||
      compareRank(x.key, y.key))
    .slice(0, clampLimit(options.maxResults, ANTONYM_DEFAULT_MAX_RESULTS))
    .map(({ key: _key, ...annotated }) => annotated);
}

// ---------------------------------------------------------------------------
// Tokenizing
// ---------------------------------------------------------------------------

export interface AntonymToken {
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
 * Hyphenated forms split (middle-aged -> middle, aged) so phrase
 * members match either spelling; sentence splitting is the simple
 * terminal-punctuation heuristic and abbreviations can split a
 * sentence — stated, like the sibling depth modules.
 */
export function tokenizeAntonymText(text: string): AntonymToken[] {
  const lineStarts = [0];
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === "\n") lineStarts.push(i + 1);
  }
  const sentenceEnds: number[] = [];
  for (const match of text.matchAll(SENTENCE_END)) {
    sentenceEnds.push(match.index + match[0].length);
  }
  const tokens: AntonymToken[] = [];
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

export interface AntonymOccurrence {
  term: string;
  /** Original text slice, for highlight rendering. */
  text: string;
  start: number;
  end: number;
  lineIndex: number;
  sentenceIndex: number;
  /** Axis the hit is counted under (first listed sense). */
  axisId: string;
  axisLabel: string;
  kind: AntonymKind;
  pole: AntonymPole;
  /** Every axis the term belongs to; >1 means sense-ambiguous. */
  axisIds: string[];
  ambiguous: boolean;
  member: AntonymMember;
}

export interface AntonymTermCount {
  term: string;
  axisId: string;
  pole: AntonymPole;
  count: number;
}

export interface AntonymAxisSummary {
  axisId: string;
  axisLabel: string;
  kind: AntonymKind;
  pos: AntonymPos;
  count: number;
  aCount: number;
  bCount: number;
  midpointCount: number;
  /** Distinct member terms used from this axis. */
  distinctTerms: number;
  /** Forms seen, count desc then A–Z. */
  forms: AntonymTermCount[];
  /**
   * Pole balance (a − b) / (a + b): +1 all A pole, −1 all B pole,
   * 0 even. Null when only midpoint members appear. A count, not
   * a virtue: stance and focus both skew it.
   */
  poleBalance: number | null;
  /** Both poles present in the passage on this axis. */
  bothPoles: boolean;
  /** Mean pole strength over pole hits (midpoints excluded). */
  meanPoleStrength: number | null;
  /** Share of all hits, 0..1. */
  shareOfHits: number | null;
}

export interface AntonymKindSummary {
  kind: AntonymKind;
  count: number;
  shareOfHits: number | null;
}

export interface AntonymRegisterSummary {
  register: AntonymRegister;
  count: number;
  shareOfHits: number | null;
}

/** Both poles of one axis inside one sentence: antithesis material. */
export interface AntonymSentenceContrast {
  sentenceIndex: number;
  axisId: string;
  axisLabel: string;
  aTerms: string[];
  bTerms: string[];
}

export interface AntonymProfile {
  wordCount: number;
  lineCount: number;
  sentenceCount: number;
  sampleStatus: "empty" | "small-sample" | "sample";
  /** Member occurrences found (ambiguous hits count once). */
  hitCount: number;
  /** Hits whose term sits on several axes (sense unresolved). */
  ambiguousHitCount: number;
  distinctTerms: number;
  distinctAxes: number;
  /** Tokens covered by at least one hit. */
  markedTokenCount: number;
  /** Share of word tokens covered; the rest is unlisted here. */
  markedTokenShare: number | null;
  /** Evidence spans, text order, capped by maxOccurrences. */
  occurrences: AntonymOccurrence[];
  occurrencesTruncated: boolean;
  truncatedByWordCap: boolean;
  /** Mean strength over pole hits; cross-axis, descriptive only. */
  meanPoleStrength: number | null;
  /** Share of hits that are midpoint members. */
  midpointShare: number | null;
  /** Axes present, count desc then label A–Z. */
  axes: AntonymAxisSummary[];
  /** Every kind, canonical order, zero counts included. */
  kinds: AntonymKindSummary[];
  /** Every register, canonical order, zero counts included. */
  registers: AntonymRegisterSummary[];
  /** All hit terms, count desc then A–Z. */
  topTerms: AntonymTermCount[];
  /** Present axes where both poles appear. */
  bothPoleAxisCount: number;
  /** Present axes where only one pole (or only midpoints) appear. */
  oneSidedAxisCount: number;
  /**
   * Sentences holding both poles of one axis, sentence order,
   * capped by maxResults. Counts below cover the whole text.
   */
  sentenceContrasts: AntonymSentenceContrast[];
  contrastSentenceCount: number;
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
  axis: AntonymAxis;
  member: AntonymMember;
  axisIds: string[];
}

function compileMembers(lexicon: ResolvedLexicon): Map<string, CompiledMember> {
  const byTerm = new Map<string, CompiledMember>();
  for (const [term, hits] of lexicon.byTerm) {
    const first = hits[0];
    byTerm.set(term, {
      term,
      tokens: term.split(" "),
      axis: first.axis,
      member: first.member,
      axisIds: hits.map((h) => h.axis.id),
    });
  }
  return byTerm;
}

/**
 * Describe which opposition axes a passage draws on: counted hits
 * with evidence spans, per-axis pole balance, kind and register
 * mix, and sentences where both poles of an axis meet. No balance
 * verdict is produced, by design — see the module header.
 */
export function analyzeAntonyms(
  text: string,
  options: AntonymOptions = {},
): AntonymProfile {
  const lexicon = resolveLexicon(options);
  const compiled = compileMembers(lexicon);
  const maxWords = Math.max(
    0,
    Math.floor(options.maxWords ?? ANTONYM_DEFAULT_MAX_WORDS),
  );
  const smallSampleWords = Math.max(
    0,
    Math.floor(options.smallSampleWords ?? ANTONYM_DEFAULT_SMALL_SAMPLE_WORDS),
  );
  const maxOccurrences = clampLimit(
    options.maxOccurrences,
    ANTONYM_DEFAULT_MAX_OCCURRENCES,
  );

  const allTokens = tokenizeAntonymText(text);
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
  const occurrences: AntonymOccurrence[] = [];
  let hitCount = 0;
  let ambiguousHitCount = 0;
  let markedTokenCount = 0;
  let midpointHitCount = 0;
  let poleStrengthSum = 0;
  let poleHitCount = 0;
  const termCounts = new Map<string, AntonymTermCount>();
  const axisAgg = new Map<
    string,
    {
      axis: AntonymAxis;
      count: number;
      aCount: number;
      bCount: number;
      midpointCount: number;
      poleStrengthSum: number;
      poleHitCount: number;
      forms: Map<string, AntonymTermCount>;
    }
  >();
  const kindCounts = new Map<AntonymKind, number>();
  const registerCounts = new Map<AntonymRegister, number>();
  // sentenceIndex|axisId -> pole term sets, for antithesis evidence.
  const sentencePoles = new Map<
    string,
    {
      sentenceIndex: number;
      axis: AntonymAxis;
      aTerms: Set<string>;
      bTerms: Set<string>;
    }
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
    const ambiguous = matched.axisIds.length > 1;
    if (ambiguous) ambiguousHitCount += 1;
    if (matched.member.pole === "midpoint") {
      midpointHitCount += 1;
    } else {
      poleStrengthSum += matched.member.strength;
      poleHitCount += 1;
    }
    kindCounts.set(matched.axis.kind, (kindCounts.get(matched.axis.kind) ?? 0) + 1);
    registerCounts.set(
      matched.member.register,
      (registerCounts.get(matched.member.register) ?? 0) + 1,
    );
    const termKey = `${matched.axis.id}|${matched.term}`;
    const termEntry = termCounts.get(termKey);
    if (termEntry) termEntry.count += 1;
    else {
      termCounts.set(termKey, {
        term: matched.term,
        axisId: matched.axis.id,
        pole: matched.member.pole,
        count: 1,
      });
    }
    let agg = axisAgg.get(matched.axis.id);
    if (!agg) {
      agg = {
        axis: matched.axis,
        count: 0,
        aCount: 0,
        bCount: 0,
        midpointCount: 0,
        poleStrengthSum: 0,
        poleHitCount: 0,
        forms: new Map(),
      };
      axisAgg.set(matched.axis.id, agg);
    }
    agg.count += 1;
    if (matched.member.pole === "a") agg.aCount += 1;
    else if (matched.member.pole === "b") agg.bCount += 1;
    else agg.midpointCount += 1;
    if (matched.member.pole !== "midpoint") {
      agg.poleStrengthSum += matched.member.strength;
      agg.poleHitCount += 1;
      const sentenceKey = `${firstToken.sentenceIndex}|${matched.axis.id}`;
      let sentenceEntry = sentencePoles.get(sentenceKey);
      if (!sentenceEntry) {
        sentenceEntry = {
          sentenceIndex: firstToken.sentenceIndex,
          axis: matched.axis,
          aTerms: new Set(),
          bTerms: new Set(),
        };
        sentencePoles.set(sentenceKey, sentenceEntry);
      }
      if (matched.member.pole === "a") sentenceEntry.aTerms.add(matched.term);
      else sentenceEntry.bTerms.add(matched.term);
    }
    const formEntry = agg.forms.get(matched.term);
    if (formEntry) formEntry.count += 1;
    else {
      agg.forms.set(matched.term, {
        term: matched.term,
        axisId: matched.axis.id,
        pole: matched.member.pole,
        count: 1,
      });
    }
    if (occurrences.length < maxOccurrences) {
      occurrences.push({
        term: matched.term,
        text: text.slice(firstToken.start, lastToken.end),
        start: firstToken.start,
        end: lastToken.end,
        lineIndex: firstToken.lineIndex,
        sentenceIndex: firstToken.sentenceIndex,
        axisId: matched.axis.id,
        axisLabel: matched.axis.label,
        kind: matched.axis.kind,
        pole: matched.member.pole,
        axisIds: [...matched.axisIds],
        ambiguous,
        member: matched.member,
      });
    }
    i += matchedLength;
  }

  const axes: AntonymAxisSummary[] = [...axisAgg.values()]
    .map((agg) => ({
      axisId: agg.axis.id,
      axisLabel: agg.axis.label,
      kind: agg.axis.kind,
      pos: agg.axis.pos,
      count: agg.count,
      aCount: agg.aCount,
      bCount: agg.bCount,
      midpointCount: agg.midpointCount,
      distinctTerms: agg.forms.size,
      forms: [...agg.forms.values()].sort(
        (x, y) => y.count - x.count || x.term.localeCompare(y.term),
      ),
      poleBalance: agg.aCount + agg.bCount > 0
        ? round3((agg.aCount - agg.bCount) / (agg.aCount + agg.bCount))
        : null,
      bothPoles: agg.aCount > 0 && agg.bCount > 0,
      meanPoleStrength: meanOrNull(agg.poleStrengthSum, agg.poleHitCount),
      shareOfHits: hitCount > 0 ? round3(agg.count / hitCount) : null,
    }))
    .sort(
      (x, y) => y.count - x.count || x.axisLabel.localeCompare(y.axisLabel),
    );
  const topTerms = [...termCounts.values()].sort(
    (x, y) => y.count - x.count || x.term.localeCompare(y.term),
  );
  const bothPoleAxisCount = axes.filter((a) => a.bothPoles).length;
  const allContrasts: AntonymSentenceContrast[] = [...sentencePoles.values()]
    .filter((entry) => entry.aTerms.size > 0 && entry.bTerms.size > 0)
    .map((entry) => ({
      sentenceIndex: entry.sentenceIndex,
      axisId: entry.axis.id,
      axisLabel: entry.axis.label,
      aTerms: [...entry.aTerms].sort(),
      bTerms: [...entry.bTerms].sort(),
    }))
    .sort(
      (x, y) =>
        x.sentenceIndex - y.sentenceIndex ||
        x.axisLabel.localeCompare(y.axisLabel),
    );
  const contrastSentenceCount = new Set(
    allContrasts.map((c) => c.sentenceIndex),
  ).size;

  const summary: string[] = [];
  if (wordCount === 0) {
    summary.push("No words to profile.");
  } else if (hitCount === 0) {
    summary.push(
      `None of the ${wordCount} words is in the antonym tables. That is a table boundary, not a finding about the passage.`,
    );
  } else {
    summary.push(
      `${hitCount} antonym-table hits across ${axes.length} ax${axes.length === 1 ? "is" : "es"} and ${topTerms.length} distinct term${topTerms.length === 1 ? "" : "s"}, covering ${markedTokenCount} of ${wordCount} words.`,
    );
    const top = axes[0];
    summary.push(
      `Most-drawn axis: ${top.axisLabel} (${top.count} hits, ${top.aCount} at the ${poleName(
        lexicon.byId.get(top.axisId)!,
        "a",
      )}, ${top.bCount} at the ${poleName(lexicon.byId.get(top.axisId)!, "b")}${top.midpointCount > 0 ? `, ${top.midpointCount} midpoint` : ""}).`,
    );
    if (axes.length > 1) {
      summary.push(
        `${bothPoleAxisCount} of ${axes.length} axes show both poles; the rest are one-sided in this passage. Balance and one-sidedness are both craft choices — context decides which.`,
      );
    }
    if (contrastSentenceCount > 0) {
      summary.push(
        `${contrastSentenceCount} sentence${contrastSentenceCount === 1 ? "" : "s"} hold${contrastSentenceCount === 1 ? "s" : ""} both poles of an axis — antithesis material, deliberate or not.`,
      );
    }
    if (ambiguousHitCount > 0) {
      summary.push(
        `${ambiguousHitCount} hit${ambiguousHitCount === 1 ? "" : "s"} ${ambiguousHitCount === 1 ? "is" : "are"} sense-ambiguous (the word sits on several axes) and counted under the first listed sense.`,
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
    distinctAxes: axes.length,
    markedTokenCount,
    markedTokenShare: wordCount > 0
      ? round3(markedTokenCount / wordCount)
      : null,
    occurrences,
    occurrencesTruncated: hitCount > occurrences.length,
    truncatedByWordCap,
    meanPoleStrength: meanOrNull(poleStrengthSum, poleHitCount),
    midpointShare: hitCount > 0 ? round3(midpointHitCount / hitCount) : null,
    axes,
    kinds: ANTONYM_KINDS.map(({ kind }) => ({
      kind,
      count: kindCounts.get(kind) ?? 0,
      shareOfHits: hitCount > 0
        ? round3((kindCounts.get(kind) ?? 0) / hitCount)
        : null,
    })),
    registers: ANTONYM_REGISTERS.map((register) => ({
      register,
      count: registerCounts.get(register) ?? 0,
      shareOfHits: hitCount > 0
        ? round3((registerCounts.get(register) ?? 0) / hitCount)
        : null,
    })),
    topTerms: topTerms.slice(
      0,
      clampLimit(options.maxResults, ANTONYM_DEFAULT_MAX_RESULTS),
    ),
    bothPoleAxisCount,
    oneSidedAxisCount: axes.length - bothPoleAxisCount,
    sentenceContrasts: allContrasts.slice(
      0,
      clampLimit(options.maxResults, ANTONYM_DEFAULT_MAX_RESULTS),
    ),
    contrastSentenceCount,
    summary,
    caveats: [...CAVEATS],
  };
}

// ---------------------------------------------------------------------------
// Segments (verse/chorus, scene/letter, chapter drafts…)
// ---------------------------------------------------------------------------

export interface AntonymSegmentInput {
  label: string;
  text: string;
}

export interface AntonymSegmentProfile {
  label: string;
  profile: AntonymProfile;
}

export interface AntonymSharedAcrossSegments {
  axisId: string;
  axisLabel: string;
  /** Segment labels drawing on this axis, input order. */
  segmentLabels: string[];
  totalCount: number;
}

export interface AntonymPoleFlip {
  axisId: string;
  axisLabel: string;
  /** Dominant pole per segment (ties and midpoint-only omitted). */
  segmentPoles: {
    label: string;
    dominantPole: "a" | "b";
    aCount: number;
    bCount: number;
  }[];
}

export interface AntonymSegmentsResult {
  segments: AntonymSegmentProfile[];
  /** Axes present in 2+ segments, most shared first. */
  sharedAxes: AntonymSharedAcrossSegments[];
  /**
   * Axes whose dominant pole changes between segments — a verse
   * on the hot pole answered by a chorus on the cold one.
   */
  poleFlips: AntonymPoleFlip[];
  caveats: string[];
}

/** Sanitize untrusted segment data; invalid entries are dropped. */
export function sanitizeAntonymSegments(
  raw: unknown,
): AntonymSegmentInput[] {
  if (!Array.isArray(raw)) return [];
  const out: AntonymSegmentInput[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const label = cleanText(item.label, 120);
    if (!label || typeof item.text !== "string") continue;
    out.push({ label, text: item.text });
  }
  return out;
}

/**
 * Profile each segment separately and report which opposition
 * axes recur across segments and where the dominant pole flips
 * between them. Descriptive recurrence only: a flip is structure
 * the writer can use or undo, not a finding about the draft.
 */
export function analyzeAntonymSegments(
  segments: readonly AntonymSegmentInput[],
  options: AntonymOptions = {},
): AntonymSegmentsResult {
  const clean = sanitizeAntonymSegments(segments);
  const profiles = clean.map((segment) => ({
    label: segment.label,
    profile: analyzeAntonyms(segment.text, options),
  }));
  const shared = new Map<string, AntonymSharedAcrossSegments>();
  const flips = new Map<string, AntonymPoleFlip>();
  for (const { label, profile } of profiles) {
    for (const axis of profile.axes) {
      let entry = shared.get(axis.axisId);
      if (!entry) {
        entry = {
          axisId: axis.axisId,
          axisLabel: axis.axisLabel,
          segmentLabels: [],
          totalCount: 0,
        };
        shared.set(axis.axisId, entry);
      }
      entry.segmentLabels.push(label);
      entry.totalCount += axis.count;
      if (axis.aCount !== axis.bCount) {
        let flip = flips.get(axis.axisId);
        if (!flip) {
          flip = {
            axisId: axis.axisId,
            axisLabel: axis.axisLabel,
            segmentPoles: [],
          };
          flips.set(axis.axisId, flip);
        }
        flip.segmentPoles.push({
          label,
          dominantPole: axis.aCount > axis.bCount ? "a" : "b",
          aCount: axis.aCount,
          bCount: axis.bCount,
        });
      }
    }
  }
  return {
    segments: profiles,
    sharedAxes: [...shared.values()]
      .filter((entry) => entry.segmentLabels.length >= 2)
      .sort(
        (x, y) =>
          y.segmentLabels.length - x.segmentLabels.length ||
          y.totalCount - x.totalCount ||
          x.axisLabel.localeCompare(y.axisLabel),
      ),
    poleFlips: [...flips.values()]
      .filter(
        (flip) =>
          flip.segmentPoles.length >= 2 &&
          new Set(flip.segmentPoles.map((s) => s.dominantPole)).size >= 2,
      )
      .sort((x, y) => x.axisLabel.localeCompare(y.axisLabel)),
    caveats: [...CAVEATS],
  };
}
