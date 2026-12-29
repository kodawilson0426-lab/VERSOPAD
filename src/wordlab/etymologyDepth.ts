// VersoPad etymology depth (wave 16, lane 7) — word-history depth
// for the Word Lab. Original logic and hand-authored tables; no
// external assets, datasets, or copied dictionary text.
//
// Division of labor: src/engine/strata.ts already tags vocabulary by
// layer (Germanic / Norse / French / Latin / Greek / world), donor,
// root, entry era, and register, and profiles a passage by layer.
// This module does not re-tag layers and does not import the engine
// (the engine -> wordlab edge must not become a cycle). It adds the
// depth strata deliberately leaves out, and it consumes strata tags
// structurally: any object shaped like EtymologyTagInput — a
// StrataTag included — can be profiled here without an import.
//
//   - root families: the Latin/Greek (and a few Germanic) roots a
//     writer can build and recognize words with (dict "say", graph
//     "write"), with listed examples and named false friends;
//   - borrowing paths: the multi-hop route a word travelled
//     (Nahuatl -> Spanish -> English), donor chain kept distinct
//     from root origin;
//   - doublets and inherited/learned cognate pairs: one origin
//     arriving twice (shirt/skirt, foot/pedal);
//   - semantic shifts: how a meaning moved (nice, meat, silly);
//   - formation: how a word was made (borrowing, calque, blend,
//     clipping, back-formation, eponym, ...);
//   - folk reshaping: spellings and forms remodeled by a wrong
//     guess at the parts (crayfish, bridegroom, island);
//   - Germanic cognate sets: the English/German/Dutch family
//     resemblance a writer can hear (house/Haus, water/Wasser).
//
// Descriptive, never prescriptive: a word's history is material to
// write with, not a rank. No layer, donor, root, or formation is
// purer, better, or more correct than another, and this module
// produces no verdict and no suggested replacements. Knowing that
// "nice" once meant ignorant does not make its current sense wrong;
// the etymological fallacy — treating the oldest meaning as the
// real one — is named here so the tables are not misread that way.
//
// Honesty rules, mirroring strata.ts / registerDepth.ts /
// collocationDepth.ts / wordFamilies.ts:
// - Every table is finite and hand-authored, single-source, with a
//   stated confidence. Absence from a table means only "not in
//   this table", never that a word has no history or a simple one.
//   Disputed origins (jazz, bistro, salary's salt story) are
//   labelled disputed instead of being given a tidy story.
// - Root candidates found by spelling are candidates. Letters
//   collide across languages ("path" the road is not Greek pathos;
//   "log" the wood is not Greek logos), so known false friends are
//   excluded and named, and an unlisted spelling match is reported
//   at modest confidence as a reading to check, not an etymology.
//   Listed examples are the stronger claim and say so.
// - Homographs get one reading per table at most (race, scale,
//   fast have two histories each); the reading says when a word is
//   known to carry more than one history rather than picking one
//   silently. Sense selection is context's call.
// - The caller's own etymology entries (a writer's glossary, a
//   future corroborated dataset) win over the built-in tables word
//   for word: the writer's record of their own vocabulary is the
//   authority here.
// - Profiles state their unknown and estimated shares, so a
//   handful of tagged words is never dressed up as the whole text.
//
// Scope: English words and the languages they came through. Pure
// functions only: no storage, no DOM, no clock, no randomness.
// PRIVACY: same limit as codex.ts — callers must not compute or
// store etymology profiles for locked private documents.

import { clampLimit, normalizeWord } from "./modes";

// ---------------------------------------------------------------------------
// Vocabulary of the model
// ---------------------------------------------------------------------------

/** Built-in tables are hand-authored guidance; scholarship moves. */
export const ETYMOLOGY_TABLES_VERSION = "etymology-depth-1";
export const ETYMOLOGY_TABLES_REVIEW_DUE = "2027-06-29";

/**
 * Layer vocabulary, string-identical to strata.ts so a StrataTag
 * satisfies EtymologyTagInput structurally. Layers describe the
 * route into English, never a rank.
 */
export type EtymologyLayer =
  | "germanic"
  | "norse"
  | "french"
  | "latin"
  | "greek"
  | "world"
  | "unknown";

export const ETYMOLOGY_LAYERS: readonly EtymologyLayer[] = [
  "germanic", "norse", "french", "latin", "greek", "world", "unknown",
];

/** Entry-era vocabulary, string-identical to strata.ts. */
export type EtymologyEntryEra =
  | "old-english"
  | "middle-english"
  | "early-modern"
  | "modern"
  | "contemporary";

export const ETYMOLOGY_ENTRY_ERAS: readonly EtymologyEntryEra[] = [
  "old-english", "middle-english", "early-modern", "modern", "contemporary",
];

/** How a word was made, where that is known. */
export type FormationKind =
  | "borrowing"
  | "calque"
  | "compound"
  | "derivation"
  | "clipping"
  | "blend"
  | "acronym"
  | "initialism"
  | "back-formation"
  | "conversion"
  | "reduplication"
  | "onomatopoeia"
  | "eponym"
  | "coinage"
  | "folk-reshaping";

export interface FormationKindInfo {
  kind: FormationKind;
  label: string;
  /** What the kind describes, in plain descriptive terms. */
  description: string;
}

export const FORMATION_KINDS: readonly FormationKindInfo[] = [
  { kind: "borrowing", label: "Borrowing", description: "Taken over from another language, adapted to English spelling and sound (tsunami, kindergarten, algebra)." },
  { kind: "calque", label: "Calque / loan translation", description: "Built from English parts that translate a foreign model piece by piece (skyscraper copied into many languages; masterpiece after German Meisterstück)." },
  { kind: "compound", label: "Compound", description: "Two or more free words joined into one (breakfast, blackbird, notebook). The join may be written solid, hyphenated, or open." },
  { kind: "derivation", label: "Derivation", description: "A base plus an affix that builds a new word (kindness, unhappy, national). wordFamilies.ts reads the present-day parts; this table records the making." },
  { kind: "clipping", label: "Clipping", description: "A longer word shortened, keeping its meaning (phone from telephone, flu from influenza, lab from laboratory)." },
  { kind: "blend", label: "Blend", description: "Two words merged with material lost from each (smog from smoke + fog, brunch from breakfast + lunch)." },
  { kind: "acronym", label: "Acronym", description: "Initial letters pronounced as a word (laser, radar, scuba). Many have gone fully lowercase as ordinary words." },
  { kind: "initialism", label: "Initialism", description: "Initial letters pronounced letter by letter (BBC, DIY, RSVP). The line between acronym and initialism is pronunciation, and it can move." },
  { kind: "back-formation", label: "Back-formation", description: "A shorter word created by removing what looked like an affix (edit from editor, babysit from babysitter, burgle from burglar)." },
  { kind: "conversion", label: "Conversion", description: "A word shifted to a new part of speech with no change in form (a bottle -> to bottle, email noun -> email verb)." },
  { kind: "reduplication", label: "Reduplication", description: "A syllable or word repeated, exactly or with a vowel/consonant change (bye-bye, tick-tock, willy-nilly)." },
  { kind: "onomatopoeia", label: "Onomatopoeia", description: "Formed in imitation of a sound (buzz, hiss, cuckoo). Every language imitates the same sound differently, which is part of the interest." },
  { kind: "eponym", label: "Eponym", description: "From a person's (or character's, or place's) name, generalized (sandwich, boycott, atlas, bedlam)." },
  { kind: "coinage", label: "Coinage", description: "Deliberately invented, often for a product, a concept, or a fiction (quark, kodak, blurb). Some coinages carry a folk story that is not the real one." },
  { kind: "folk-reshaping", label: "Folk reshaping", description: "An unfamiliar form remodeled into familiar-looking parts (crayfish, bridegroom, sparrowgrass). The reshaping is itself the history." },
];

/** How a meaning moved between an earlier sense and the current one. */
export type SemanticShiftKind =
  | "narrowing"
  | "broadening"
  | "amelioration"
  | "pejoration"
  | "metaphor"
  | "metonymy"
  | "euphemism"
  | "weakening";

export interface SemanticShiftKindInfo {
  kind: SemanticShiftKind;
  label: string;
  description: string;
}

export const SEMANTIC_SHIFT_KINDS: readonly SemanticShiftKindInfo[] = [
  { kind: "narrowing", label: "Narrowing", description: "A general meaning restricted to one case (meat: food in general -> flesh food; starve: die -> die of hunger)." },
  { kind: "broadening", label: "Broadening", description: "A specific meaning widened (holiday: holy day -> any day off; companion: bread-sharer -> any associate)." },
  { kind: "amelioration", label: "Amelioration", description: "A meaning rising in standing (nice: ignorant -> pleasant; knight: servant boy -> mounted warrior)." },
  { kind: "pejoration", label: "Pejoration", description: "A meaning falling in standing (villain: farm worker -> scoundrel; silly: blessed -> foolish)." },
  { kind: "metaphor", label: "Metaphorical extension", description: "A meaning carried across by resemblance (muscle: little mouse; disaster: ill-starred; grasp: seize -> understand)." },
  { kind: "metonymy", label: "Metonymy", description: "A meaning shifted to something associated (salary and salt money; bedlam from the hospital's name; the press for journalists)." },
  { kind: "euphemism", label: "Euphemism", description: "A softer word standing in for a hard one, then often hardening itself (pass away; the treadmill by which each replacement takes on the old weight)." },
  { kind: "weakening", label: "Weakening", description: "Force bleached out by overuse (awful: awe-filling -> very bad; terrific: terror-causing -> excellent; literally used for emphasis)." },
];

const LAYER_SET = new Set<string>(ETYMOLOGY_LAYERS);
const ERA_SET = new Set<string>(ETYMOLOGY_ENTRY_ERAS);
const FORMATION_SET = new Set<string>(FORMATION_KINDS.map((f) => f.kind));
const SHIFT_SET = new Set<string>(SEMANTIC_SHIFT_KINDS.map((s) => s.kind));

/** Below this many tagged words a profile is labelled a small sample. */
export const DEFAULT_SMALL_SAMPLE_WORDS = 50;
/** Default list cap; counts always cover the whole input. */
export const DEFAULT_MAX_RESULTS = 50;
/** Default tag cap for one profile; truncation is reported. */
export const DEFAULT_MAX_TAGS = 60000;

// ---------------------------------------------------------------------------
// Public types: tables
// ---------------------------------------------------------------------------

export interface RootFamily {
  /** Stable id, usually the head form ("dict", "graph"). */
  id: string;
  /** Spelling forms the root takes inside English words. */
  forms: readonly string[];
  /** Language the root is from, in plain terms ("Latin", "Greek"). */
  language: string;
  /** What the root contributes, in plain descriptive terms. */
  gloss: string;
  /**
   * Words that genuinely carry this root. Each contains one of
   * `forms` as a substring; the test suite enforces that, so a
   * listed example is a checkable claim, not a vibe.
   */
  examples: readonly string[];
  note: string;
  /**
   * Words whose letters suggest this root but whose history is
   * different. Excluded from spelling candidates and named in
   * readings, because the near-miss is instructive.
   */
  falseFriends?: readonly string[];
}

export interface CognateSet {
  concept: string;
  english: string;
  german: string;
  dutch?: string;
  /** Sound correspondence or history note, in original wording. */
  note: string;
}

export interface BorrowingStep {
  language: string;
  /** Form in that language, where it is well established. */
  form?: string;
  gloss?: string;
}

export interface BorrowingPath {
  word: string;
  layer: Exclude<EtymologyLayer, "unknown">;
  era: EtymologyEntryEra;
  /**
   * Route into English, oldest step first, immediate donor last.
   * English itself is not a step; the word is the destination.
   */
  steps: readonly BorrowingStep[];
  note: string;
  /** 0..1 confidence in the route. Lower where a step is disputed. */
  confidence: number;
  /** True where the origin story itself is unsettled. */
  disputed?: boolean;
}

export interface DoubletMember {
  word: string;
  /** Route this member took ("inherited", "via Old Norse", ...). */
  route: string;
}

export interface DoubletSet {
  id: string;
  members: readonly DoubletMember[];
  /** The shared origin, in plain terms. */
  sharedOrigin: string;
  /**
   * "doublet": the same etymon entered English more than once.
   * "inherited-and-learned": an inherited Germanic word beside a
   * later learned borrowing from a cognate classical form.
   */
  relation: "doublet" | "inherited-and-learned";
  note: string;
  confidence: number;
}

export interface SemanticShift {
  word: string;
  kind: SemanticShiftKind;
  /** Earlier sense, in plain terms. */
  from: string;
  /** Current central sense, in plain terms. */
  to: string;
  note: string;
  confidence: number;
  disputed?: boolean;
}

export interface FormationExample {
  word: string;
  kind: FormationKind;
  /** What it was made from, where that is compact to state. */
  from?: string;
  note: string;
  confidence: number;
  disputed?: boolean;
}

export interface FolkReshaping {
  word: string;
  /** What the form looks like it is made of. */
  looksLike: string;
  /** What it actually comes from. */
  actual: string;
  note: string;
  confidence: number;
}

// ---------------------------------------------------------------------------
// Root families (hand-authored; standard facts in original wording)
// ---------------------------------------------------------------------------

// Authoring format:
// [id, forms, language, gloss, examples, note, falseFriends?]
type RootRow = readonly [
  id: string,
  forms: readonly string[],
  language: string,
  gloss: string,
  examples: readonly string[],
  note: string,
  falseFriends?: readonly string[],
];

const LATIN_ROOTS: readonly RootRow[] = [
  ["dict", ["dict"], "Latin", "say, speak", ["dictionary", "dictate", "predict", "verdict", "contradict", "addict"], "From dicere, to say. A verdict is a truly-said thing; an addict was originally someone formally assigned by a court's saying."],
  ["spect", ["spect", "spec"], "Latin", "look, see", ["inspect", "spectacle", "respect", "suspect", "species", "special"], "From specere, to look. Respect is looking back at; suspect is looking up from under, hence mistrusting."],
  ["port", ["port"], "Latin", "carry", ["transport", "portable", "import", "export", "support", "portfolio"], "From portare, to carry. A portfolio carries leaves of paper. The harbor word port is a different Latin word (portus) that happens to share letters.", ["portion", "portrait", "opportune", "portal"]],
  ["scrib", ["scrib", "script"], "Latin", "write", ["describe", "scribble", "manuscript", "prescription", "scripture", "inscribe"], "From scribere, to write. Prescription was originally written instructions placed before the medicine."],
  ["duct", ["duct", "duc"], "Latin", "lead", ["conduct", "produce", "educate", "reduce", "aqueduct", "seduce"], "From ducere, to lead. Educate is leading out; reduce is leading back, which is why a sauce reduced goes back down."],
  ["rupt", ["rupt"], "Latin", "break, burst", ["rupture", "interrupt", "erupt", "corrupt", "bankrupt"], "From rumpere, to break. A bankrupt bench was broken, in the old Italian market custom the word remembers."],
  ["tract", ["tract"], "Latin", "draw, pull", ["tractor", "attract", "contract", "extract", "subtract", "abstract"], "From trahere, to draw. A contract draws parties together; abstract draws away from the concrete."],
  ["vert", ["vert", "vers"], "Latin", "turn", ["convert", "reverse", "divert", "version", "introvert", "versus"], "From vertere, to turn. A version is a turning of a text into another form; versus is turned against."],
  ["mit", ["mit", "miss"], "Latin", "send", ["transmit", "mission", "admit", "permit", "dismiss", "missile"], "From mittere, to send. Permit is letting through; dismiss is sending away."],
  ["pon", ["pon", "pos"], "Latin", "put, place", ["component", "position", "compose", "opponent", "deposit", "propose"], "From ponere, to put. A component is put together with others; a deposit is put down."],
  ["cred", ["cred"], "Latin", "believe, trust", ["credit", "credible", "credential", "incredulous", "discredit", "credo"], "From credere, to believe. Credit is belief extended to a borrower; a credo begins 'I believe'."],
  ["aud", ["aud"], "Latin", "hear", ["audio", "audible", "audience", "audit", "auditorium", "inaudible"], "From audire, to hear. An audit began as a hearing of accounts read aloud."],
  ["vid", ["vid", "vis"], "Latin", "see", ["video", "vision", "visible", "evidence", "visit", "vista"], "From videre, to see. Evidence is what stands out to be seen; a visit was going to see."],
  ["voc", ["voc", "vok"], "Latin", "call, voice", ["vocal", "vocabulary", "advocate", "invoke", "vocation", "provoke"], "From vocare, to call. A vocation is a calling; an advocate is called to someone's side. Voice itself arrived by a French route from vox."],
  ["mort", ["mort"], "Latin", "death", ["mortal", "immortal", "mortuary", "mortgage", "mortify"], "From mors, death. A mortgage is a dead pledge: the deal dies when the debt is paid, or the land is dead to the borrower if it is not."],
  ["viv", ["viv", "vit"], "Latin", "live, life", ["vivid", "revive", "vital", "vitamin", "survive", "convivial"], "From vivere, to live. Vivid is lifelike; survive is living beyond."],
  ["corp", ["corp"], "Latin", "body", ["corpse", "corporation", "corporal", "incorporate", "corpus"], "From corpus, body. A corporation is a body made by law; a corpus is a body of texts."],
  ["terr", ["terr"], "Latin", "land, earth", ["territory", "terrain", "terrestrial", "terrace", "subterranean"], "From terra, land. To inter is to put into the earth; a terrace is a land-like platform."],
  ["aqua", ["aqua", "aque"], "Latin", "water", ["aquarium", "aquatic", "aqueduct", "aqueous", "aquamarine"], "From aqua, water. Aquamarine is sea-water colored; an aqueduct leads water."],
  ["luc", ["luc", "lum"], "Latin", "light", ["lucid", "illuminate", "luminous", "translucent", "elucidate"], "From lux/lumen, light. Lucid writing lets light through; to elucidate is to make light."],
  ["sens", ["sens", "sent"], "Latin", "feel, perceive", ["sense", "sensible", "sentiment", "consent", "sentence", "sensitive"], "From sentire, to feel. A sentence was a felt opinion before it was a unit of grammar."],
  ["grad", ["grad", "gress"], "Latin", "step, go", ["grade", "gradual", "progress", "congress", "graduate", "degrade"], "From gradus, a step. Progress steps forward; congress steps together."],
  ["ject", ["ject"], "Latin", "throw", ["reject", "project", "inject", "eject", "object", "subject"], "From iacere, to throw. A project is thrown forward; an objection is thrown against."],
  ["cap", ["capt", "cept", "cap"], "Latin", "take, seize; head", ["capture", "accept", "concept", "capable", "capital", "caption"], "Two Latin families share these letters: capere, to take (capture, accept, concept — a taking-in of an idea), and caput, head (capital, caption, capable in the sense of holding much)."],
  ["fac", ["fact", "fect", "fac"], "Latin", "make, do", ["factory", "affect", "manufacture", "perfect", "effect", "facile"], "From facere, to make. Perfect is made through to completion; manufacture was making by hand."],
  ["fer", ["fer"], "Latin", "carry, bear", ["transfer", "refer", "offer", "fertile", "confer", "differ"], "From ferre, to carry. Offer carries toward; differ carries apart. Ferry is Germanic and only looks related.", ["ferry", "ferret"]],
  ["leg", ["lect", "leg"], "Latin", "read, choose, gather", ["lecture", "collect", "select", "legible", "elect", "legend"], "From legere, to read and to gather. A lecture was a reading aloud; elect is choosing out. Legal comes from lex, law — a different root with the same letters.", ["legal", "legislate", "loyal"]],
  ["man", ["manu", "man"], "Latin", "hand", ["manual", "manuscript", "manufacture", "mandate", "manipulate", "maneuver"], "From manus, hand. A mandate puts a charge into someone's hand. The person word man is Germanic; human and mansion are Latin but from other roots.", ["human", "mansion", "remain", "woman", "many"]],
  ["ped", ["ped"], "Latin", "foot", ["pedal", "pedestrian", "pedicure", "impede", "expedition", "pedestal"], "From pes/pedis, foot. Impede is foot-tangling; an expedition frees the feet to march. Pediatric is Greek pais, child — same letters, different root.", ["pediatric", "pedagogy", "encyclopedia"]],
  ["tempor", ["tempor", "temp"], "Latin", "time", ["temporal", "temporary", "contemporary", "tempo", "extempore"], "From tempus, time. Contemporary shares the time; extempore is out of the time, unprepared."],
  ["magn", ["magn"], "Latin", "great", ["magnify", "magnitude", "magnificent", "magnum", "magnanimous"], "From magnus, great. Magnanimous is great-souled; a magnum is a great bottle."],
  ["bene", ["bene", "bon"], "Latin", "good, well", ["benefit", "benevolent", "bonus", "beneficial", "benefactor"], "From bene/bonus, good. A bonus is a good thing extra; benign is well-born in temper."],
  ["mal", ["mal"], "Latin", "bad, ill", ["malevolent", "malice", "malfunction", "malignant", "malady"], "From malus, bad. Malevolent wishes ill, exactly opposite benevolent."],
];

const GREEK_ROOTS: readonly RootRow[] = [
  ["graph", ["graph", "gram"], "Greek", "write, draw", ["graphic", "paragraph", "grammar", "diagram", "photograph", "autograph"], "From graphein, to write or scratch. A paragraph was a mark written beside; grammar began as the art of letters."],
  ["phon", ["phon"], "Greek", "sound, voice", ["phone", "symphony", "microphone", "phonetic", "megaphone", "cacophony"], "From phone, sound. A symphony sounds together; cacophony sounds badly."],
  ["chron", ["chron"], "Greek", "time", ["chronic", "chronicle", "synchronize", "chronological", "anachronism"], "From khronos, time. An anachronism is against its time; chronic is time-lasting."],
  ["bio", ["bio"], "Greek", "life", ["biology", "biography", "antibiotic", "biodegradable", "symbiosis"], "From bios, life. A biography writes a life; an antibiotic works against (bacterial) life."],
  ["geo", ["geo"], "Greek", "earth", ["geography", "geology", "geometry", "geothermal", "geography"], "From ge, earth. Geometry was earth-measuring, for fields and boundaries."],
  ["hydr", ["hydr"], "Greek", "water", ["hydrate", "dehydrate", "hydraulic", "hydrogen", "hydroplane"], "From hydor, water. Hydrogen is the water-maker, named for what it forms when burned."],
  ["therm", ["therm"], "Greek", "heat", ["thermal", "thermometer", "thermostat", "hypothermia", "geothermal"], "From therme, heat. A thermostat makes heat stand still."],
  ["scope", ["scope", "scop"], "Greek", "look, watch", ["telescope", "microscope", "scope", "horoscope", "periscope"], "From skopein, to look. A horoscope watches the hour of birth."],
  ["log", ["log"], "Greek", "word, reason, study", ["logic", "dialogue", "monologue", "catalog", "prologue", "apology"], "From logos, word and reason. A dialogue is words through between people; an apology was a speech in defense. The wood word log is Norse or Germanic, not Greek.", ["log", "login", "logbook"]],
  ["path", ["path"], "Greek", "feeling, suffering", ["empathy", "sympathy", "apathy", "pathology", "telepathy"], "From pathos, feeling or suffering. Sympathy feels with; apathy is without feeling. The road word path is Germanic.", ["path", "pathway", "footpath"]],
  ["phil", ["phil"], "Greek", "love, dear", ["philosophy", "philanthropy", "bibliophile", "philharmonic", "philology"], "From philein, to love. Philosophy loves wisdom; philology loves words."],
  ["mis", ["mis"], "Greek", "hate", ["misanthrope", "misogyny", "misoneism"], "From misein, to hate — a narrow root that only appears in learned coinages. The everyday mis- of mistake and mislead is a different, Germanic/Latin prefix meaning wrongly.", ["mistake", "mislead", "mission", "miserable"]],
  ["metr", ["metr", "meter"], "Greek", "measure", ["metric", "thermometer", "diameter", "symmetry", "geometry"], "From metron, measure. A diameter measures through; symmetry measures together. Meter the instrument and metre the unit are this root by different routes."],
  ["cycl", ["cycl"], "Greek", "circle, wheel", ["cycle", "bicycle", "cyclone", "recycle", "encyclopedia"], "From kyklos, circle. An encyclopedia was the circle of learning; a cyclone winds in a circle."],
  ["dem", ["dem"], "Greek", "people", ["democracy", "epidemic", "demography", "endemic", "pandemic"], "From demos, the people. An epidemic is upon the people; a pandemic is upon all of them."],
  ["crat", ["crat", "cracy"], "Greek", "rule, power", ["democracy", "bureaucrat", "aristocracy", "technocrat", "autocrat"], "From kratos, power. Democracy pairs it with demos, the people; bureaucracy is a French-Greek hybrid, rule by desks."],
  ["arch", ["arch"], "Greek", "rule, first, chief", ["monarch", "hierarchy", "architect", "archetype", "archive"], "From arkhe, beginning and rule. An architect is the chief builder; an archetype is the first pattern. The curved structure arch is Latin arcus, a bow.", ["arch", "archway", "march"]],
  ["tele", ["tele"], "Greek", "far, at a distance", ["telephone", "television", "telescope", "telepathy", "teleport"], "From tele, far. Television and teleport are hybrids: Greek distance joined to Latin seeing and carrying."],
  ["micro", ["micro"], "Greek", "small", ["microscope", "microbe", "microphone", "microwave"], "From mikros, small. A microbe is a small life; microwave joins it to an English word."],
  ["macro", ["macro"], "Greek", "large, long", ["macroscopic", "macrocosm", "macroeconomics"], "From makros, large. The macrocosm is the large world set against the microcosm."],
  ["auto", ["auto"], "Greek", "self", ["automatic", "automobile", "autobiography", "autograph", "autonomy"], "From autos, self. An automobile moves itself, a Greek-Latin hybrid; autonomy is self-law."],
  ["hetero", ["hetero"], "Greek", "other, different", ["heterogeneous", "heterosexual", "heterodox"], "From heteros, other. Heterodox is other-opinioned against the received one."],
  ["homo", ["homo"], "Greek", "same", ["homogeneous", "homonym", "homosexual", "homophone"], "From homos, same. Latin homo, man, shares the letters: homicide and homage are not this root.", ["homicide", "homage", "human"]],
  ["xen", ["xen"], "Greek", "foreign, guest", ["xenophobia", "xenon", "xenophile"], "From xenos, foreigner and guest — one word for both, which says something about hospitality. Xenon is the strange, inert gas."],
  ["anthrop", ["anthrop"], "Greek", "human being", ["anthropology", "misanthrope", "philanthropy", "anthropomorphic"], "From anthropos, human. Philanthropy loves humans; anthropomorphic gives human shape."],
  ["psych", ["psych"], "Greek", "soul, mind", ["psychology", "psyche", "psychiatrist", "psychedelic"], "From psykhe, soul and breath. Psychiatry is soul-healing in its Greek parts, whatever the modern practice is."],
  ["theo", ["theo", "the"], "Greek", "god", ["theology", "atheist", "pantheon", "theocracy"], "From theos, god. A pantheon houses all the gods; an atheist is without a god in the word's construction."],
  ["morph", ["morph"], "Greek", "form, shape", ["morphology", "metamorphosis", "amorphous", "morphine"], "From morphe, form. Morphine is named for Morpheus, shaper of dreams."],
  ["gen", ["gen"], "Greek and Latin", "birth, kind, produce", ["genesis", "genetics", "oxygen", "hydrogen", "gene", "generate"], "Greek genos and Latin genus are cognate cousins. Oxygen is the acid-maker, named on a mistaken theory that all acids contained it."],
  ["gon", ["gon"], "Greek", "angle, corner", ["polygon", "pentagon", "hexagon", "diagonal", "trigonometry"], "From gonia, angle. A diagonal runs from corner to corner."],
  ["astro", ["astro", "astr", "aster"], "Greek", "star", ["astronomy", "astronaut", "astrology", "disaster", "asterisk"], "From astron, star. A disaster was an ill-starred event; an asterisk is a little star. Master and plaster share the letters, not the star.", ["master", "plaster"]],
  ["photo", ["photo"], "Greek", "light", ["photograph", "photosynthesis", "photon", "photocopy"], "From phos, light. A photograph is light-writing; photosynthesis puts together with light."],
  ["cosmo", ["cosmo", "cosm"], "Greek", "order, world, universe", ["cosmos", "cosmic", "cosmology", "cosmopolitan"], "From kosmos, order and ornament before it meant universe. A cosmopolitan is a citizen of the world."],
  ["soma", ["soma", "somat", "som"], "Greek", "body", ["somatic", "chromosome", "psychosomatic"], "From soma, body — the Greek counterpart of Latin corp. A chromosome is a colored body, named for how it takes stain. Some and somber share the letters only.", ["some", "something", "somber"]],
];

const GERMANIC_ROOTS: readonly RootRow[] = [
  ["sing", ["sing", "sang", "song", "sung"], "Old English", "sing (vowel-changing family)", ["singing", "singer", "songbird", "singsong"], "An ablaut family: the vowel changes with the grammar (sing/sang/sung) and the noun song sits inside the same family. German singen/Sang and Dutch zingen are cousins."],
  ["writ", ["writ"], "Old English", "scratch, carve, write", ["writing", "written", "writer", "writ"], "Writing was first carving runes into wood or stone; the scratching sense survives in the word's history. A writ is a thing written with authority."],
  ["stand", ["stand", "stood"], "Old English", "stand", ["standing", "standby", "understand", "stood"], "Understand is the famous opaque member: standing under, or among, hardened into comprehending; speakers no longer hear the parts, which is itself the lesson."],
  ["break", ["break", "broke", "broken"], "Old English", "break", ["breaking", "breakfast", "heartbreak", "broke"], "Breakfast breaks the night's fast. German brechen and Dutch breken show the same root with the consonant shifts described in the cognate sets."],
];

function rootFromRow(row: RootRow): RootFamily {
  const [id, forms, language, gloss, examples, note, falseFriends] = row;
  return Object.freeze({
    id,
    forms: Object.freeze([...forms]),
    language,
    gloss,
    examples: Object.freeze([...new Set(examples)]),
    note,
    ...(falseFriends ? { falseFriends: Object.freeze([...falseFriends]) } : {}),
  });
}

export const ROOT_FAMILIES: readonly RootFamily[] = Object.freeze(
  [...LATIN_ROOTS, ...GREEK_ROOTS, ...GERMANIC_ROOTS].map(rootFromRow),
);

const ROOT_BY_ID = new Map(ROOT_FAMILIES.map((r) => [r.id, r]));

// ---------------------------------------------------------------------------
// Germanic cognate sets
// ---------------------------------------------------------------------------

// [concept, english, german, dutch?, note]
type CognateRow = readonly [string, string, string, string | undefined, string];

const COGNATE_ROWS: readonly CognateRow[] = [
  ["house", "house", "Haus", "huis", "Same word, three spellings of one sound history."],
  ["water", "water", "Wasser", "water", "English and Dutch kept t; High German shifted it to ss — the consonant shift in one glass."],
  ["heart", "heart", "Herz", "hart", "German z is the shifted t; English heart and Dutch hart stayed closer."],
  ["book", "book", "Buch", "boek", "Probably named for beechwood writing tablets; German ch is the shifted k."],
  ["day", "day", "Tag", "dag", "English softened the consonant to a glide; German hardened d to t."],
  ["night", "night", "Nacht", "nacht", "The gh in night was once pronounced, as ch still is in Nacht."],
  ["mother", "mother", "Mutter", "moeder", "Kin words are among the oldest shared vocabulary; compare Latin mater and Greek meter, cousins further back."],
  ["father", "father", "Vater", "vader", "Cousin to Latin pater: Germanic f answers to Latin p, a regular correspondence."],
  ["brother", "brother", "Bruder", "broer", "Dutch wore the middle down furthest; the family resemblance still shows."],
  ["three", "three", "drei", "drie", "English th answers to German d here, as in thank/Danke."],
  ["ten", "ten", "zehn", "tien", "German z is a shifted t, as in water/Wasser."],
  ["foot", "foot", "Fuß", "voet", "German ß records the shifted t; compare the learned Latin pair foot/pedal among the doublets."],
  ["tooth", "tooth", "Zahn", "tand", "English th, German z, Dutch t — one consonant, three outcomes."],
  ["make", "make", "machen", "maken", "German ch is the shifted k, as in book/Buch."],
  ["break", "break", "brechen", "breken", "The vowel and consonant both moved; the skeleton br-k holds."],
  ["ship", "ship", "Schiff", "schip", "German sch and English sh spell the same sound; the final consonant shifted in German."],
  ["stone", "stone", "Stein", "steen", "German ei answers to English o in a set of words (bone/Bein, home/Heim)."],
  ["apple", "apple", "Apfel", "appel", "German pf is the shifted p, as in pepper/Pfeffer."],
  ["pepper", "pepper", "Pfeffer", "peper", "A borrowed spice word in all three, borrowed early enough to undergo the German shift."],
  ["pound", "pound", "Pfund", "pond", "From Latin pondus, weight, borrowed into early Germanic and then shifted in German."],
  ["thank", "thank", "danken", "danken", "English th against German/Dutch d, the three/drei pattern again."],
  ["think", "think", "denken", "denken", "Thank and think are themselves related: thinking well of someone."],
  ["hound", "hound", "Hund", "hond", "English narrowed hound to a hunting dog; German Hund stayed the general word."],
  ["king", "king", "König", "koning", "Probably kin-plus-suffix: one of the kin, a leader of the people."],
  ["winter", "winter", "Winter", "winter", "Nearly unchanged across a thousand years and three languages."],
  ["summer", "summer", "Sommer", "zomer", "Dutch initial z voices what English and German keep as s."],
  ["name", "name", "Name", "naam", "Cousin to Latin nomen and Greek onoma, further back."],
  ["hand", "hand", "Hand", "hand", "Identical in English and German; some words simply stay."],
];

export const GERMANIC_COGNATES: readonly CognateSet[] = Object.freeze(
  COGNATE_ROWS.map(([concept, english, german, dutch, note]) =>
    Object.freeze({ concept, english, german, ...(dutch ? { dutch } : {}), note }),
  ),
);

// ---------------------------------------------------------------------------
// Borrowing paths (oldest step first, immediate donor last)
// ---------------------------------------------------------------------------

// [word, layer, era, steps as "Language:form:gloss" triples, note,
//  confidence, disputed?]
type PathRow = readonly [
  word: string,
  layer: Exclude<EtymologyLayer, "unknown">,
  era: EtymologyEntryEra,
  steps: readonly (readonly [language: string, form?: string, gloss?: string])[],
  note: string,
  confidence: number,
  disputed?: boolean,
];

const PATH_ROWS: readonly PathRow[] = [
  ["chocolate", "world", "early-modern", [["Nahuatl", "xocolatl", "bitter water"], ["Spanish", "chocolate"]], "The drink travelled with its Nahuatl name through Spanish; the root origin is Nahuatl, the immediate donor Spanish — the donor/root distinction strata.ts stores.", 0.9],
  ["coffee", "world", "early-modern", [["Arabic", "qahwa"], ["Turkish", "kahve"], ["Italian", "caffè"]], "Arabic qahwa may first have named wine, then the drink that replaced it socially. Dutch koffie is the other European route into English.", 0.85],
  ["tea", "world", "early-modern", [["Min Chinese (Amoy)", "te"], ["Dutch", "thee"]], "Tea by sea: Dutch traders took the Amoy pronunciation. The overland pronunciation of the same Chinese word gives chai — a doublet pair split by trade route.", 0.9],
  ["chai", "world", "contemporary", [["Mandarin Chinese", "cha"], ["Persian", "chay"], ["Hindi/Urdu", "chai"]], "Chai by land: the same Chinese word as tea, carried overland through Persian into Hindi, then into English for the spiced drink. English kept both routes as two words.", 0.9],
  ["sugar", "world", "middle-english", [["Sanskrit", "sharkara", "grit, gravel"], ["Persian", "shakar"], ["Arabic", "sukkar"], ["Old French", "sucre"]], "Named first for its gritty texture. Candy is a cousin: Arabic qandi, sugared, from the same Sanskrit root.", 0.9],
  ["algebra", "world", "early-modern", [["Arabic", "al-jabr", "reunion of broken parts"], ["Medieval Latin", "algebra"]], "From the title of al-Khwarizmi's book; al-jabr was also bone-setting. Algorithm is the author's name, Latinized.", 0.95],
  ["alcohol", "world", "early-modern", [["Arabic", "al-kuhl", "fine powder, kohl"], ["Medieval Latin", "alcohol"]], "The word moved from powdered antimony to any fine essence, then to distilled spirit. The al- is the Arabic article, kept as part of the word, as in algebra and alchemy.", 0.9],
  ["safari", "world", "modern", [["Arabic", "safar", "journey"], ["Swahili", "safari"]], "A journey word twice borrowed: Arabic into Swahili, Swahili into English.", 0.9],
  ["ketchup", "world", "modern", [["Hokkien Chinese", "ke-tsiap", "brined fish sauce"], ["Malay", "kecap"], ["English via Dutch/colonial trade"]], "The original sauce had no tomato in it; the name outlived the recipe. The exact middle steps are debated.", 0.7],
  ["typhoon", "world", "early-modern", [["Greek", "typhon", "whirlwind"], ["Arabic", "tufan", "flood, storm"], ["Portuguese", "tufão"]], "A convergence: a Greek storm word and a Chinese storm word (tai fung, great wind) met in the same seas and reinforced one spelling. Which parent dominates is unsettled.", 0.6, true],
  ["banana", "world", "early-modern", [["Wolof", "banana"], ["Spanish/Portuguese", "banana"]], "A West African word carried by Portuguese and Spanish trade; the fruit and the name arrived together.", 0.8],
  ["mosquito", "world", "early-modern", [["Latin", "musca", "fly"], ["Spanish", "mosquito", "little fly"]], "A Spanish diminutive: the little fly. English took the whole Spanish word, suffix and all.", 0.95],
  ["tornado", "world", "early-modern", [["Spanish", "tronada", "thunderstorm"]], "Reshaped in English by association with tornar, to turn — a folk reshaping inside a borrowing.", 0.85],
  ["barbecue", "world", "modern", [["Taíno", "barbacoa", "framework of sticks"], ["Spanish", "barbacoa"]], "Named for the wooden frame the meat rested on, not the fire. The spelling barbecue is the settled English form of a word also written barbeque.", 0.9],
  ["hammock", "world", "early-modern", [["Taíno", "hamaka"], ["Spanish", "hamaca"]], "A Caribbean word for a Caribbean invention, taken into Spanish then English.", 0.9],
  ["hurricane", "world", "early-modern", [["Taíno", "hurakán", "storm god / storm"], ["Spanish", "huracán"]], "The storm and its god shared a name in Taíno; Spanish carried both into European languages.", 0.85],
  ["potato", "world", "early-modern", [["Taíno", "batata", "sweet potato"], ["Spanish", "patata"]], "Potato and tomato contaminated each other's Spanish forms (patata/tomate); English inherited the tangle. The Andean original was papa.", 0.85],
  ["tomato", "world", "early-modern", [["Nahuatl", "tomatl"], ["Spanish", "tomate"]], "The -tl ending of Nahuatl was dropped in Spanish, as in chocolate and coyote.", 0.95],
  ["avocado", "world", "modern", [["Nahuatl", "ahuacatl"], ["Spanish", "aguacate"]], "English spelling was remodeled toward advocate and avocado pear traders' guesses; the Nahuatl word also meant testicle, by shape.", 0.85],
  ["coyote", "world", "modern", [["Nahuatl", "coyotl"], ["Mexican Spanish", "coyote"]], "Pronunciation still varies between the Spanish-shaped and anglicized forms; both are established.", 0.95],
  ["vanilla", "world", "early-modern", [["Latin", "vagina", "sheath"], ["Spanish", "vainilla", "little sheath"]], "Named for the pod's shape: a little sheath. The Latin parent word's other English descendant kept the anatomical sense.", 0.9],
  ["robot", "world", "modern", [["Czech", "robota", "forced labor"], ["Czech (Čapek's play R.U.R., 1920)", "robot"]], "Coined for the stage from a word for serf labor; Josef Čapek suggested it to his brother Karel. A coinage that became a borrowing.", 0.95],
  ["pajamas", "world", "modern", [["Persian", "pay-jama", "leg garment"], ["Urdu", "pajama"]], "Brought back by British India; American spelling pajamas, British pyjamas, same word.", 0.9],
  ["shampoo", "world", "modern", [["Hindi", "champo", "press, massage"]], "First a head massage, then the preparation used for it, then the hair product. The meaning narrowed as the practice changed.", 0.9],
  ["jungle", "world", "modern", [["Sanskrit", "jangala", "dry, uncultivated land"], ["Hindi", "jangal"]], "The Sanskrit word meant dry wasteland — nearly the opposite of the wet forest English pictures. Meanings travel and turn.", 0.85],
  ["bungalow", "world", "modern", [["Hindi", "bangla", "Bengali-style (house)"]], "A house in the Bengal style, one storey with a veranda, generalized worldwide.", 0.9],
  ["karma", "world", "modern", [["Sanskrit", "karma", "action, deed"]], "Borrowed with a religious concept attached; English popular use often thins it to fate or payback, which the source tradition does not quite say.", 0.9],
  ["yoga", "world", "modern", [["Sanskrit", "yoga", "yoking, union"]], "Cognate with English yoke and Latin iugum — the same ancient root, borrowed back in learned form.", 0.95],
  ["zen", "world", "modern", [["Sanskrit", "dhyana", "meditation"], ["Chinese", "chan"], ["Japanese", "zen"]], "One word, three pronunciations across three countries, each step a borrowing of the practice with the name.", 0.95],
  ["tycoon", "world", "modern", [["Japanese", "taikun", "great lord"]], "A title for the shogun in dealings with foreigners, generalized in English to any magnate.", 0.9],
  ["tsunami", "world", "contemporary", [["Japanese", "tsunami", "harbor wave"]], "Harbor wave: the wave that is unremarkable at sea and destructive in the harbor. English adopted it over the misleading tidal wave.", 0.95],
  ["karaoke", "world", "contemporary", [["Japanese", "karaoke", "empty orchestra"]], "A Japanese blend (kara, empty + orchestra) borrowed whole; English pronunciation anglicized it.", 0.95],
  ["sauna", "world", "modern", [["Finnish", "sauna"]], "One of very few Finnish words in general English, borrowed with the custom.", 0.95],
  ["fjord", "norse", "modern", [["Old Norse", "fjordr"], ["Norwegian", "fjord"]], "A modern Scandinavian borrowing, distinct from the Danelaw Norse layer: same family, a thousand years later.", 0.95],
  ["ombudsman", "norse", "contemporary", [["Old Norse", "umbodsmadr", "commissioned man"], ["Swedish", "ombudsman"]], "Borrowed with the office itself from Sweden in the twentieth century.", 0.95],
  ["kindergarten", "germanic", "modern", [["German", "Kindergarten", "children's garden"]], "Friedrich Fröbel's garden metaphor for early education, borrowed with the institution. The German plural kindergärten is rarely used in English.", 0.95],
  ["zeitgeist", "germanic", "modern", [["German", "Zeitgeist", "time-spirit"]], "A German compound borrowed because English had no compact word for the spirit of an age.", 0.95],
  ["wanderlust", "germanic", "modern", [["German", "Wanderlust", "hiking desire"]], "In German it is specifically the urge to hike and roam; English widened it to travel generally.", 0.95],
  ["schadenfreude", "germanic", "modern", [["German", "Schadenfreude", "harm-joy"]], "Joy at another's misfortune. English borrowed the compound rather than coining harmjoy, though the parts translate cleanly.", 0.95],
  ["angst", "germanic", "modern", [["German", "Angst", "fear, anxiety"]], "Cognate with English anxiety's Latin parent and with anger's Norse parent; borrowed in its philosophical and psychological sense.", 0.9],
  ["bagel", "world", "modern", [["Yiddish", "beygl"]], "A Yiddish food word that became general American English; the deeper origin of beygl is debated.", 0.8],
  ["schmooze", "world", "contemporary", [["Yiddish", "shmuesn", "chat"]], "One of a family of Yiddish borrowings (nosh, kibitz, glitch possibly) that entered through American city speech.", 0.85],
  ["zebra", "world", "early-modern", [["Portuguese", "zebra"]], "Portuguese explorers applied a word they had for a wild ass to the striped animal; where zebra itself came from is uncertain.", 0.6, true],
  ["yam", "world", "early-modern", [["West African languages", "nyami", "to eat"]], "Probably from a West African verb for eating, carried through Portuguese or Spanish. In American use yam and sweet potato are often confused, two different plants.", 0.7],
  ["gumbo", "world", "modern", [["West African (Bantu)", "kingombo", "okra"]], "Named for the okra that thickens it; okra itself is another West African borrowing.", 0.8],
  ["banjo", "world", "modern", [["West African (Kimbundu)", "mbanza"]], "An African instrument and name, remodeled in the Americas; the spelling was influenced by bandore, a European lute.", 0.75],
  ["jazz", "world", "modern", [["origin unsettled"]], "The most argued-over etymology in American English: slang, dance, and place-name theories all circulate and none is proven. Shown as disputed rather than given a tidy story.", 0.3, true],
  ["bistro", "french", "modern", [["French", "bistro"]], "The story that Russian soldiers shouted bystro, quickly, in Paris cafés is folk etymology; the French word's own origin is unsettled.", 0.4, true],
  ["canyon", "world", "modern", [["Spanish", "cañón", "tube, pipe"]], "A tube-shaped valley: the Spanish word for a pipe or cannon barrel applied to landscape.", 0.9],
  ["alligator", "world", "early-modern", [["Spanish", "el lagarto", "the lizard"]], "The Spanish article fused into the word: el lagarto heard as one noun. The same fusion gave al- words from Arabic.", 0.9],
];

export const BORROWING_PATHS: readonly BorrowingPath[] = Object.freeze(
  PATH_ROWS.map(([word, layer, era, steps, note, confidence, disputed]) =>
    Object.freeze({
      word,
      layer,
      era,
      steps: Object.freeze(
        steps.map(([language, form, gloss]) =>
          Object.freeze({
            language,
            ...(form ? { form } : {}),
            ...(gloss ? { gloss } : {}),
          }),
        ),
      ),
      note,
      confidence,
      ...(disputed ? { disputed: true } : {}),
    }),
  ),
);

const PATH_BY_WORD = new Map(BORROWING_PATHS.map((p) => [p.word, p]));

// ---------------------------------------------------------------------------
// Doublets and inherited/learned cognate pairs
// ---------------------------------------------------------------------------

// [id, members as [word, route], sharedOrigin, relation, note, confidence]
type DoubletRow = readonly [
  id: string,
  members: readonly (readonly [word: string, route: string])[],
  sharedOrigin: string,
  relation: DoubletSet["relation"],
  note: string,
  confidence: number,
];

const DOUBLET_ROWS: readonly DoubletRow[] = [
  ["shirt-skirt", [["shirt", "inherited Old English"], ["skirt", "via Old Norse"]], "Proto-Germanic *skurtijon, a short garment", "doublet", "The same garment word twice: English kept the palatalized sh- form for the top, Norse kept sk- for what became the bottom. Sound change, worn.", 0.95],
  ["chief-chef", [["chief", "via Old French"], ["chef", "via modern French"]], "Latin caput, head", "doublet", "Chief is the head person by the medieval route; chef is the head of the kitchen by the modern one. Same head, two arrivals.", 0.95],
  ["frail-fragile", [["frail", "via Old French"], ["fragile", "learned, from Latin"]], "Latin fragilis, breakable", "doublet", "The French route wore the word down to frail; scholars later re-borrowed the fuller Latin shape as fragile.", 0.95],
  ["royal-regal", [["royal", "via Old French"], ["regal", "learned, from Latin"]], "Latin regalis, kingly", "doublet", "Royal is the everyday kingly; regal is the same word in its Latin dress, kept for ceremony.", 0.95],
  ["channel-canal", [["channel", "via Old French"], ["canal", "learned, from Latin"]], "Latin canalis, pipe, channel", "doublet", "A channel is the natural or broadcast cut; a canal is the engineered one. The learned form took the technical sense.", 0.95],
  ["ward-guard", [["ward", "inherited Old English"], ["guard", "via Old French (from Germanic)"]], "Proto-Germanic *wardon, to watch", "doublet", "A Germanic word that went into French, picked up a g-, and came back. Warden/guardian and warranty/guarantee are the same round trip.", 0.95],
  ["catch-chase", [["catch", "via Norman French"], ["chase", "via Parisian French"]], "Latin captare, to seize", "doublet", "Norman French kept the hard c (catch); Parisian French softened it to ch (chase). The Norman Conquest is audible in the pair.", 0.9],
  ["hostel-hotel", [["hostel", "via Old French"], ["hotel", "via modern French"], ["hospital", "learned, from Latin"]], "Latin hospitale, guest-house", "doublet", "One guest-house word, three arrivals: hostel, hotel, and hospital, each specializing. Host, guest, and hostile are further kin.", 0.95],
  ["sure-secure", [["sure", "via Old French"], ["secure", "learned, from Latin"]], "Latin securus, free from care (se- + cura)", "doublet", "Sure is worn smooth by use; secure keeps the Latin shape and the technical senses.", 0.95],
  ["prove-probe", [["prove", "via Old French"], ["probe", "learned, from Latin"]], "Latin probare, to test", "doublet", "To prove was to test; a probe is the testing instrument, borrowed later in fuller form.", 0.9],
  ["history-story", [["history", "learned, from Latin/Greek"], ["story", "via Old French, shortened"]], "Greek historia, inquiry", "doublet", "Story is history with the front worn off in French mouths. English re-specialized them: fact against tale, though the border leaks.", 0.95],
  ["dish-disk", [["dish", "inherited, early Latin loan"], ["disk", "learned, from Latin/Greek"], ["desk", "via Medieval Latin"]], "Greek diskos, quoit, platter", "doublet", "A thrown disc became a platter (dish), a writing table (desk), and, re-borrowed learnedly, a disk. Three shapes of one round thing.", 0.9],
  ["poison-potion", [["poison", "via Old French"], ["potion", "learned, from Latin"]], "Latin potio, a drink", "doublet", "Both are drinks; the French route specialized to the harmful one, the learned form stayed neutral or magical.", 0.95],
  ["grammar-glamour", [["grammar", "via Old French"], ["glamour", "via Scots"]], "Greek grammatike, art of letters", "doublet", "In Scots, grammar in the sense of book-learning slid into magic, then enchantment, then allure. Glamour is grammar with the mystery left in.", 0.9],
  ["person-parson", [["person", "via Old French"], ["parson", "via Old French, specialized"]], "Latin persona, mask, character", "doublet", "The parson was the person of the parish in law; the specialized pronunciation split off as its own word.", 0.9],
  ["corpse-corps", [["corpse", "via Old French"], ["corps", "via modern French"]], "Latin corpus, body", "doublet", "A corpse is one body; a corps is a body of people. The modern French spelling kept its silent letters.", 0.95],
  ["captain-chieftain", [["captain", "via Old French"], ["chieftain", "via Old French, remodeled"]], "Latin capitaneus, head man", "doublet", "Two head-men: the captain kept the military sense, the chieftain the tribal one, its spelling pulled toward chief.", 0.9],
  ["legal-loyal", [["legal", "learned, from Latin"], ["loyal", "via Old French"]], "Latin legalis, of the law", "doublet", "Loyalty began as law-abidingness; the French route warmed it into faithfulness.", 0.9],
  ["poor-pauper", [["poor", "via Old French"], ["pauper", "learned, from Latin"]], "Latin pauper, poor", "doublet", "Pauper kept the legal sense (a person entitled to relief); poor took the general one.", 0.95],
  ["tradition-treason", [["tradition", "learned, from Latin"], ["treason", "via Old French"]], "Latin traditio, a handing over", "doublet", "Handing over customs is tradition; handing over your lord is treason. The same act, judged by what is handed.", 0.9],
  ["fashion-faction", [["fashion", "via Old French"], ["faction", "learned, from Latin"]], "Latin factio, a making, a party", "doublet", "Fashion is the making of appearance; faction is a made party. Both from facere, to make.", 0.85],
  ["strait-strict", [["strait", "via Old French"], ["strict", "learned, from Latin"]], "Latin strictus, drawn tight", "doublet", "A strait is a tight waterway; strict is tight-drawn rules. Straitjacket keeps the older form.", 0.9],
  ["dainty-dignity", [["dainty", "via Old French"], ["dignity", "learned, from Latin"]], "Latin dignitas, worthiness", "doublet", "Daintiness was worthiness refined into delicacy; dignity kept the worth.", 0.85],
  ["feat-fact", [["feat", "via Old French"], ["fact", "learned, from Latin"]], "Latin factum, a thing done", "doublet", "A feat is a deed done; a fact is a deed settled. Feature is a third member of the family.", 0.9],
  ["blame-blaspheme", [["blame", "via Old French"], ["blaspheme", "learned, from Greek/Latin"]], "Greek blasphemia, evil-speaking", "doublet", "Blame is blasphemy worn down and secularized; the learned form kept the religious charge.", 0.9],
  ["garden-yard", [["garden", "via Old French (from Germanic)"], ["yard", "inherited Old English"]], "Proto-Germanic *gardon, enclosure", "doublet", "Another Germanic round trip through French. Orchard (wort-yard, plant enclosure) is a fossil of the same word.", 0.95],
  ["dike-ditch", [["dike", "via Old Norse / northern English"], ["ditch", "inherited Old English"]], "Old English dic, trench, bank", "doublet", "The same digging word: ditch palatalized in the south, dike kept hard in the north. A dike can be the bank or the trench, which confuses flood reports.", 0.9],
  ["tea-chai", [["tea", "via Dutch, from Amoy Chinese"], ["chai", "via Persian and Hindi, from Mandarin Chinese"]], "Chinese cha/te, tea", "doublet", "One Chinese word, two trade routes, two English words. Which form a language uses maps whether tea arrived by sea or by land.", 0.95],
  ["foot-pedal", [["foot", "inherited Old English"], ["pedal", "learned, from Latin"]], "Proto-Indo-European *ped-, foot", "inherited-and-learned", "Foot and pedal are cousins, not parent and child: Germanic and Latin each inherited the root, and English later borrowed the Latin branch.", 0.95],
  ["tooth-dental", [["tooth", "inherited Old English"], ["dental", "learned, from Latin"]], "Proto-Indo-European *dent-, tooth", "inherited-and-learned", "The everyday tooth and the clinical dental are one root at two removes.", 0.95],
  ["heart-cardiac", [["heart", "inherited Old English"], ["cardiac", "learned, from Greek"]], "Proto-Indo-European *kerd-, heart", "inherited-and-learned", "Heart, cardiac, and Latin cordial (heartfelt, then a liqueur) are one family. Core is another member.", 0.95],
  ["brother-fraternal", [["brother", "inherited Old English"], ["fraternal", "learned, from Latin"]], "Proto-Indo-European *bhrater-, brother", "inherited-and-learned", "Brother and fraternal, mother and maternal, father and paternal: kin words exist in both the inherited and the learned register.", 0.95],
  ["night-nocturnal", [["night", "inherited Old English"], ["nocturnal", "learned, from Latin"]], "Proto-Indo-European *nokt-, night", "inherited-and-learned", "Night and nocturnal, with Greek nyx behind nyctophobia. The learned form carries the science.", 0.95],
  ["three-triple", [["three", "inherited Old English"], ["triple", "learned, from Latin"]], "Proto-Indo-European *tri-, three", "inherited-and-learned", "Three, triple, trio, trinity: the inherited numeral beside its Latin and Greek cousins.", 0.95],
  ["water-hydrate", [["water", "inherited Old English"], ["hydrate", "learned, from Greek"]], "Proto-Indo-European *wed-, water", "inherited-and-learned", "Water, wet, winter (the wet season), vodka (little water), and Greek hydr- are one very old family.", 0.9],
  ["guest-host", [["guest", "inherited Old English"], ["host", "via Old French, from Latin"]], "Proto-Indo-European *ghosti-, stranger, guest, host", "inherited-and-learned", "The same root meant the stranger, the guest, and the host — hospitality as a reciprocal bond. Hostile and hospital are kin.", 0.9],
];

export const DOUBLETS: readonly DoubletSet[] = Object.freeze(
  DOUBLET_ROWS.map(([id, members, sharedOrigin, relation, note, confidence]) =>
    Object.freeze({
      id,
      members: Object.freeze(
        members.map(([word, route]) => Object.freeze({ word, route })),
      ),
      sharedOrigin,
      relation,
      note,
      confidence,
    }),
  ),
);

const DOUBLET_BY_WORD = new Map<string, DoubletSet>();
for (const set of DOUBLETS) {
  for (const member of set.members) DOUBLET_BY_WORD.set(member.word, set);
}

// ---------------------------------------------------------------------------
// Semantic shifts
// ---------------------------------------------------------------------------

// [word, kind, from, to, note, confidence, disputed?]
type ShiftRow = readonly [
  word: string,
  kind: SemanticShiftKind,
  from: string,
  to: string,
  note: string,
  confidence: number,
  disputed?: boolean,
];

const SHIFT_ROWS: readonly ShiftRow[] = [
  ["nice", "amelioration", "ignorant, foolish", "pleasant, kind", "Latin nescius, not knowing. Nice climbed through fussy and precise (a nice distinction keeps the older edge) to pleasant. The oldest sense is not the real one; that is the etymological fallacy in one word.", 0.95],
  ["silly", "pejoration", "blessed, innocent, happy", "foolish", "Old English saelig, blessed. Innocence slid to helplessness to foolishness. German selig kept the blessed sense.", 0.95],
  ["meat", "narrowing", "food in general", "flesh food", "Sweetmeat and meat-and-drink keep the general sense as fossils. The narrowing is why a vegetarian menu once needed no explanation.", 0.95],
  ["starve", "narrowing", "die (of anything)", "die of hunger", "German sterben still means die generally. English narrowed starve to hunger, and froze and drowned took the other deaths.", 0.95],
  ["girl", "narrowing", "a child of either sex", "a female child", "Middle English girle was a young person; boy and girl specialized by sex only later. The word's deeper origin is unsettled.", 0.8],
  ["villain", "pejoration", "a farm worker, a villager", "a scoundrel", "Latin villanus, of the farm. Class contempt did the shifting: the country laborer became the stage criminal.", 0.95],
  ["awful", "weakening", "full of awe, awe-inspiring", "very bad; very (as intensifier)", "Awful and awesome were near-synonyms; they split, awful falling and awesome rising. Both show weakening under overuse.", 0.95],
  ["terrific", "weakening", "causing terror", "excellent", "Terrific made the full trip from frightful to delightful within living memory of the language. Terrible stopped halfway.", 0.95],
  ["fantastic", "weakening", "existing only in imagination", "wonderful", "Fantastic once warned that a thing was unreal; now it praises. The unreal sense survives in fantasy's neighborhood.", 0.9],
  ["idiot", "pejoration", "a private person, a layperson", "a foolish person", "Greek idiotes, a private citizen not holding office. Not taking part in public life slid into not being capable of it. The word was later a clinical term and is now an insult; each era's use is a fact about that era.", 0.9],
  ["spinster", "pejoration", "a woman who spins", "an unmarried woman (now dated, often unkind)", "Spinning was respectable women's work and a legal occupation label; the marital sense and its sting came later. Bachelor never picked up the same sting, which is the social history showing.", 0.9],
  ["hussy", "pejoration", "housewife, mistress of a household", "a disreputable woman (dated insult)", "Hussy is housewife worn down. The fall from household head to insult is pejoration with the mechanism visible.", 0.9],
  ["gossip", "broadening", "a godparent, a close friend", "idle talk about others", "God-sibling: the sponsor at a baptism. Intimate friends talk; the talk took the name of the talkers.", 0.95],
  ["lord", "metonymy", "loaf-ward, keeper of the bread", "a ruler, a nobleman", "Old English hlaford: hlaf (loaf) + weard (guardian). Lady is loaf-kneader. The household's bread roles became the titles of power.", 0.9],
  ["husband", "broadening", "house-dweller, householder", "a married man", "Old Norse husbondi, master of the house. The marital sense narrowed from the household one; husbandry keeps the management sense.", 0.9],
  ["window", "metaphor", "wind-eye", "a glazed opening", "Old Norse vindauga: vindr (wind) + auga (eye). English replaced its own eye-door word with the Norse metaphor, then glazed it.", 0.95],
  ["nightmare", "broadening", "a demon that suffocates sleepers", "a bad dream; any dreadful experience", "The mare was a spirit that sat on the chest. The demon faded and the dream kept the name.", 0.9],
  ["daisy", "metaphor", "day's eye", "the flower", "Old English daeges eage: the flower opens at dawn and closes at dusk, an eye of the day.", 0.95],
  ["holiday", "broadening", "a holy day", "any day of rest or travel", "The sacred calendar gave the word; the secular weekend inherited it. American vacation split off the travel sense.", 0.95],
  ["goodbye", "weakening", "God be with ye", "a farewell", "A blessing compressed by centuries of parting use until the God in it became inaudible to most speakers.", 0.95],
  ["breakfast", "broadening", "breaking the night's fast", "the morning meal, at any hour", "The fast it breaks is now mostly forgotten; all-day breakfast completes the broadening.", 0.95],
  ["companion", "broadening", "one who shares bread", "any associate", "Latin com- (with) + panis (bread). Company is the same bread-sharing, widened to firms and armies.", 0.9],
  ["salary", "metonymy", "salt money (traditional account)", "regular pay", "The salt story — Roman soldiers' salt allowance — is the traditional account and is not securely documented; salarium may simply be pay connected with salt's price. Labelled disputed rather than repeated as fact.", 0.5, true],
  ["muscle", "metaphor", "a little mouse", "the body's contractile tissue", "Latin musculus, little mouse: a flexed biceps was seen to scurry under the skin. Mussel is the same word, for the shell's shape.", 0.9],
  ["pupil", "metaphor", "a little doll", "the eye's opening; a student", "Latin pupilla, little doll: the tiny reflected figure in someone's eye. The student sense is a separate branch of the same doll word.", 0.9],
  ["candidate", "metonymy", "white-clad (Roman office-seeker)", "anyone seeking a post or honor", "Roman candidates wore whitened togas. The clothing vanished; the candidacy remained. Candid (frank) is the same white.", 0.9],
  ["disaster", "metaphor", "an ill-starred event", "any calamity", "Greek dis- (bad) + astron (star). Astrology left the word; the calamity stayed.", 0.9],
  ["influenza", "metonymy", "an influence (of the stars or air)", "the viral illness", "Italian influenza, influence: epidemics were blamed on astral or atmospheric influence. Flu is the clipping.", 0.9],
  ["malaria", "metonymy", "bad air", "the mosquito-borne disease", "Italian mala aria, bad air, from the marshes where it struck. The name preserves the wrong theory.", 0.95],
  ["quarantine", "broadening", "forty days (of isolation)", "any isolation period", "Italian quaranta, forty: the forty days ships waited. The number is now decorative.", 0.95],
  ["curfew", "broadening", "cover-fire (the evening bell)", "a deadline for being indoors", "Old French cuevre-feu: cover the fire for the night. The bell and the fires are gone; the deadline remains.", 0.9],
  ["pedigree", "metaphor", "crane's foot", "a recorded ancestry", "Old French pie de grue: the branching marks on a genealogy chart looked like a crane's foot. The chart's drawing named the concept.", 0.85],
  ["bonfire", "broadening", "a fire of bones", "any large outdoor fire", "Bone-fire: originally for burning bones or heretics, in the grim accounts; the festive sense took over.", 0.8],
  ["bedlam", "metonymy", "Bethlehem (hospital), London", "uproar, chaos", "The hospital of St Mary of Bethlehem, shortened to Bedlam, gave its name to the chaos associated with it. A place name generalized, with the cruelty of the association inside it.", 0.95],
  ["tawdry", "pejoration", "St Audrey's lace (a fairground finery)", "cheap and showy", "Cheap lace sold at St Audrey's fair gave tawdry; the saint's name wore down with the goods.", 0.85],
  ["panic", "metonymy", "of the god Pan", "sudden unreasoning fear", "Pan's shout in lonely places was said to cause groundless terror in armies and herds. The god left; the fear kept his name.", 0.9],
  ["lunatic", "metonymy", "moon-struck", "an insult for a foolish or wild person", "Latin luna, moon: madness was blamed on the moon. The clinical use is gone; the word survives as an insult, which dates it.", 0.9],
  ["hysterical", "broadening", "of the womb (a discarded diagnosis)", "uncontrollably emotional; very funny", "Greek hystera, womb. The medical theory was wrong and harmful; the word's current senses carry that history whether speakers know it or not.", 0.9],
  ["knight", "amelioration", "a servant boy", "a mounted warrior; an honor", "Old English cniht, a boy or servant. German Knecht kept the servant sense. English promoted its knight.", 0.95],
  ["deer", "narrowing", "a wild animal of any kind", "the cervid", "Old English deor was any beast; German Tier still is. Shakespeare's mice and rats and such small deer keeps the old breadth.", 0.95],
  ["undertaker", "euphemism", "one who undertakes a task", "a funeral director", "The funeral trade took a general business word as a softer name, and the softer name became the trade's plain name — the euphemism treadmill in one occupation.", 0.9],
  ["hound", "narrowing", "a dog of any kind", "a hunting dog", "Hound was the general word before dog rose from nowhere in particular and took the job. Dog's own origin is unsettled.", 0.9],
];

export const SEMANTIC_SHIFTS: readonly SemanticShift[] = Object.freeze(
  SHIFT_ROWS.map(([word, kind, from, to, note, confidence, disputed]) =>
    Object.freeze({
      word, kind, from, to, note, confidence,
      ...(disputed ? { disputed: true } : {}),
    }),
  ),
);

const SHIFT_BY_WORD = new Map(SEMANTIC_SHIFTS.map((s) => [s.word, s]));

// ---------------------------------------------------------------------------
// Formation examples and folk reshapings
// ---------------------------------------------------------------------------

// [word, kind, from, note, confidence, disputed?]
type FormationRow = readonly [
  word: string,
  kind: FormationKind,
  from: string | undefined,
  note: string,
  confidence: number,
  disputed?: boolean,
];

const FORMATION_ROWS: readonly FormationRow[] = [
  ["tsunami", "borrowing", "Japanese tsunami, harbor wave", "Borrowed with the phenomenon; the older English tidal wave was neither tidal nor accurate.", 0.95],
  ["kindergarten", "borrowing", "German Kindergarten", "Borrowed with the institution and its garden metaphor.", 0.95],
  ["algebra", "borrowing", "Arabic al-jabr via Latin", "Borrowed with the mathematics, article and all.", 0.95],
  ["skyscraper", "calque", "English compound, then calqued worldwide", "English coined the sky-scraper; French gratte-ciel, German Wolkenkratzer, and Spanish rascacielos translated it piece by piece.", 0.9],
  ["masterpiece", "calque", "after German Meisterstück", "A guild piece proving mastery, translated part for part from German.", 0.85],
  ["flea market", "calque", "after French marché aux puces", "The French flea market, translated. Whether fleas were ever the point is part of the charm.", 0.85],
  ["superman", "calque", "after German Übermensch", "George Bernard Shaw's translation of Nietzsche's term; the comic-book sense later took the word over.", 0.9],
  ["breakfast", "compound", "break + fast", "A transparent compound whose fast is now mostly invisible.", 0.95],
  ["blackbird", "compound", "black + bird", "A compound that specialized: not every black bird is a blackbird, and the female is brown.", 0.95],
  ["notebook", "compound", "note + book", "Compound first for paper, then for the computer that imitates it.", 0.95],
  ["sunflower", "compound", "sun + flower", "Named for the face that follows or resembles the sun; Italian girasole, turn-sun, says it the other way.", 0.9],
  ["kindness", "derivation", "kind + -ness", "Old English derivation with a suffix that is still fully alive.", 0.95],
  ["unhappy", "derivation", "un- + happy", "A Germanic prefix on a Norse-rooted base: derivation mixes layers freely.", 0.95],
  ["national", "derivation", "nation + -al", "Latin base, Latin suffix, assembled in English and French alike.", 0.9],
  ["phone", "clipping", "telephone", "The clipped form won so completely that telephone now sounds formal or period.", 0.95],
  ["flu", "clipping", "influenza", "Clipped from the middle of the word, keeping the stressed syllable.", 0.95],
  ["lab", "clipping", "laboratory", "Laboratory kept the formal register; lab took the everyday one.", 0.95],
  ["gym", "clipping", "gymnasium", "Greek gymnasium was a place to exercise naked; the clipping kept the exercise.", 0.9],
  ["smog", "blend", "smoke + fog", "Coined in the early 1900s for London and Los Angeles air; a blend that named a new thing.", 0.95],
  ["brunch", "blend", "breakfast + lunch", "A blend that created a meal slot by naming it.", 0.95],
  ["motel", "blend", "motor + hotel", "A blend for a building type the automobile invented.", 0.95],
  ["spork", "blend", "spoon + fork", "A blend whose referent is exactly as compromised as the word.", 0.95],
  ["laser", "acronym", "light amplification by stimulated emission of radiation", "An acronym that went fully lowercase: most users neither know nor need the expansion.", 0.95],
  ["radar", "acronym", "radio detection and ranging", "Palindromic by design or luck; fully naturalized as a noun and verb.", 0.95],
  ["scuba", "acronym", "self-contained underwater breathing apparatus", "Another acronym that became an ordinary word, then a verb.", 0.95],
  ["ok", "initialism", "oll korrect, a joking misspelling of all correct", "Born in an 1839 Boston newspaper fad for comic abbreviations; the one that escaped. The Choctaw and other origin stories are folk etymology.", 0.9],
  ["diy", "initialism", "do it yourself", "An initialism that became a noun, an adjective, and a retail category.", 0.95],
  ["rsvp", "initialism", "French répondez s'il vous plaît", "A French initialism kept in French order on English invitations.", 0.95],
  ["edit", "back-formation", "editor (taken as edit + -or)", "Editor came first, from Latin; edit was carved out of it by analogy with actor/act.", 0.95],
  ["babysit", "back-formation", "babysitter", "The sitter was named before the sitting; the verb is the back-formation.", 0.95],
  ["burgle", "back-formation", "burglar", "Burglar is older; burgle was extracted from it, and burglarize extracted again in American English.", 0.9],
  ["donate", "back-formation", "donation", "Donation arrived first; donate was back-formed, once criticized as a vulgarism, now unremarkable.", 0.9],
  ["bottle", "conversion", "noun to verb: to put in a bottle", "Conversion needs no affix: the noun becomes the verb of using it. Email did the same in a decade.", 0.95],
  ["email", "conversion", "noun to verb", "A clipping of electronic mail, converted to a verb almost immediately.", 0.95],
  ["text", "conversion", "noun to verb: to send a text message", "Text the verb is younger than many of its users; conversion is the fastest formation English has.", 0.95],
  ["bye-bye", "reduplication", "goodbye, repeated and clipped", "Exact reduplication, at home in child-directed speech and farewells.", 0.9],
  ["tick-tock", "reduplication", "clock sound, vowel alternation", "Ablaut reduplication: the vowel steps down, as in sing-sang-song and ding-dong.", 0.9],
  ["willy-nilly", "reduplication", "will ye, nill ye (whether you will or not)", "A whole clause compressed into a reduplicated adverb; nill is will's lost negative twin.", 0.9],
  ["buzz", "onomatopoeia", "the sound of bees and machinery", "Imitation that generalized from insects to telephones to haircuts.", 0.95],
  ["hiss", "onomatopoeia", "the sound itself", "Nearly every language hisses with an s; the imitation is constrained by the sound.", 0.95],
  ["cuckoo", "onomatopoeia", "the bird's two notes", "The bird named by its call in language after language: coucou, Kuckuck, cuco.", 0.95],
  ["sandwich", "eponym", "the Earl of Sandwich", "Named for the earl who allegedly ordered meat between bread at the gaming table; the story is traditional, the name stuck.", 0.8, true],
  ["boycott", "eponym", "Captain Charles Boycott, 1880", "An Irish land agent ostracized by his tenants; the tactic took his name within months.", 0.95],
  ["atlas", "eponym", "Atlas, who held up the sky", "Mercator put Atlas on his map book's title; the book took the titan's name.", 0.9],
  ["mentor", "eponym", "Mentor, in the Odyssey", "Odysseus's friend, whose shape Athena borrowed to advise Telemachus. The adviser sense comes through a French novel's use of the name.", 0.9],
  ["quark", "coinage", "coined by Murray Gell-Mann; spelling from Joyce", "Gell-Mann had the sound first, then found 'three quarks for Muster Mark' in Finnegans Wake and took the spelling.", 0.9],
  ["blurb", "coinage", "coined by Gelett Burgess, 1907", "Invented for a book jacket's puffery, with a fake author portrait to match. A coinage about coinages of praise.", 0.9],
  ["kodak", "coinage", "coined by George Eastman", "Eastman wanted a word that could not be mispronounced and meant nothing else; the k's were a favorite letter.", 0.9],
  ["crayfish", "folk-reshaping", "Old French crevice, remodeled as cray + fish", "It is not a fish and cray- meant nothing; speakers rebuilt the foreign word from familiar parts.", 0.95],
  ["bridegroom", "folk-reshaping", "Old English brydguma, bride-man, remodeled with groom", "Guma, man, died out; groom, a servant, was close in sound and took its place.", 0.95],
  ["island", "folk-reshaping", "Old English igland; s added by false link to isle", "The s is a scholarly mistake: island is ig (island) + land, no relation to isle from Latin insula. The silent letter is a fossil of a wrong guess.", 0.95],
];

export const FORMATION_EXAMPLES: readonly FormationExample[] = Object.freeze(
  FORMATION_ROWS.map(([word, kind, from, note, confidence, disputed]) =>
    Object.freeze({
      word, kind,
      ...(from ? { from } : {}),
      note, confidence,
      ...(disputed ? { disputed: true } : {}),
    }),
  ),
);

const FORMATION_BY_WORD = new Map(FORMATION_EXAMPLES.map((f) => [f.word, f]));

// [word, looksLike, actual, note, confidence]
type FolkRow = readonly [string, string, string, string, number];

const FOLK_ROWS: readonly FolkRow[] = [
  ["crayfish", "cray + fish", "Old French crevice (a small crustacean)", "Neither a fish nor a cray-anything; the foreign word was rebuilt from familiar parts. Crawfish is the same reshaping in another dialect.", 0.95],
  ["bridegroom", "bride + groom", "Old English brydguma, bride-man", "When guma (man) died, groom moved in. The bride's man became the bride's servant by sound alone.", 0.95],
  ["female", "fe- + male", "Latin femella, little woman, via French", "The spelling was pulled toward male in the 14th century; the words are unrelated. Male is Latin masculus.", 0.95],
  ["island", "isle + land", "Old English igland (ig = island)", "The silent s was inserted by scholars who wrongly connected island to isle. A spelling mistake, preserved by print.", 0.95],
  ["debt", "a b that should be sounded", "Latin debitum via Old French dette", "The b was reinserted to show the Latin parent; it was never pronounced in English. Doubt and receipt got the same treatment.", 0.95],
  ["doubt", "a b that should be sounded", "Latin dubitare via Old French douter", "The silent b is a Renaissance scholar's footnote that became spelling.", 0.95],
  ["hangnail", "hang + nail", "Old English angnaegl, painful spike/corn", "Originally a corn on the foot (ang, pain + naegl, spike). Reshaped to hang + nail, the meaning moved to torn skin by the fingernail.", 0.85],
  ["sparrowgrass", "sparrow + grass", "Greek asparagus, via Latin", "A folk reshaping so successful it was standard in cookbooks for centuries; asparagus is the learned form re-borrowed.", 0.9],
  ["cockroach", "cock + roach", "Spanish cucaracha", "English heard cucaracha and rebuilt it as two familiar creatures. The roach in it is not the fish.", 0.95],
  ["woodchuck", "wood + chuck", "Algonquian (Narragansett) ockqutchaun", "No chucking of wood is involved; the Indigenous name was remodeled into English parts.", 0.9],
  ["muskrat", "musk + rat", "Algonquian musquash, remodeled", "The musk is real (the animal is musky), the rat is approximate; the reshaping was guided by both sound and sense.", 0.85],
  ["chaise lounge", "chaise + lounge (a lounging chair)", "French chaise longue, long chair", "Longue misheard as lounge, and the result makes so much sense that it is now a standard term in the furniture trade.", 0.95],
  ["shoo-in", "shoe + in (often miswritten shoe-in)", "shoo, to urge along (as in horse racing)", "A horse shooed in to win easily. Shoe-in is the folk reshaping; the racing term is shoo-in.", 0.9],
  ["free rein", "free reign (often miswritten)", "rein, the strap: slack reins, free course", "The horse image is the original; reign is the reshaping toward monarchy. Both spellings circulate; the rein form carries the metaphor.", 0.95],
  ["bated breath", "baited breath (often miswritten)", "bated, restrained (from abate)", "With breath held back. Baited is the reshaping; bated is nearly extinct outside this phrase.", 0.95],
  ["chaise longue", "a French phrase kept French", "French chaise longue, long chair", "The un-reshaped form, kept in design writing. Its twin chaise lounge shows the reshaping in progress.", 0.95],
  ["acorn", "a- + corn (grain)", "Old English aecern, fruit of the oak", "The spelling was pulled toward corn and oak. Acorn was once a general word for tree fruit.", 0.85],
  ["shamefaced", "shame + faced", "shamefast, held fast by shame", "Fast (firm) became faced; the meaning followed the new parts, from modest to embarrassed-looking.", 0.9],
  ["penthouse", "pent + house", "Old French apentis, an attached shed", "An apentis was a lean-to; reshaped as pent + house, it climbed from shed to rooftop luxury. The word's fortunes reversed.", 0.9],
  ["buttonhole", "button + hole (to detain)", "buttonhold, to hold by the button", "Detaining someone by holding their button became buttonholing; the hold/hole swap is the reshaping.", 0.85],
  ["forlorn hope", "a hope that is forlorn", "Dutch verloren hoop, lost troop", "A military term for the advance party likely to be lost; hoop (troop, as in heap) became hope, and the phrase turned poetic.", 0.9],
  ["Welsh rabbit", "rabbit (no rabbit in it)", "probably Welsh rarebit, a cheese dish", "Rarebit itself may be the reshaping; rabbit is the folk form that stuck on menus. No rabbit was ever involved.", 0.8],
];

export const FOLK_RESHAPINGS: readonly FolkReshaping[] = Object.freeze(
  FOLK_ROWS.map(([word, looksLike, actual, note, confidence]) =>
    Object.freeze({ word, looksLike, actual, note, confidence }),
  ),
);

const FOLK_BY_WORD = new Map(FOLK_RESHAPINGS.map((f) => [f.word, f]));

/**
 * Words with more than one distinct history, where a single-table
 * reading would mislead. Named so readings can say so instead of
 * picking one history silently.
 */
export const MULTI_HISTORY_WORDS: Readonly<Record<string, string>> = Object.freeze({
  race: "Two words spelled alike: the contest (Old Norse ras, a running) and the lineage (French race, from Italian razza).",
  scale: "At least three: the weighing pan (Old Norse skal, bowl), the fish plate (Old French escale), and the ladder/climb (Latin scala).",
  fast: "Firm and quick are one Germanic word (fast = firmly, then quickly, as in run fast); the abstinence sense is a separate branch of the same root.",
  bank: "The river bank and the money bank are different borrowings: Norse/Germanic banki, a ridge, and Italian banca, a bench — the moneylender's bench.",
  bat: "The animal (a reshaped Old English word) and the club (Old English batt) are unrelated.",
  light: "Brightness and not-heavy are two Old English words (leoht and liht) that converged in spelling.",
  bear: "The animal (the brown one, a taboo-avoiding name) and to carry are unrelated words that share a spelling.",
  mole: "The animal, the skin spot, and the harbor pier have separate histories.",
  port: "The harbor (Latin portus) and the carrying root (Latin portare) share letters; the wine is named for Porto.",
  log: "The wood (probably Norse) and the Greek logos family in logic/dialogue are unrelated.",
  path: "The road is Germanic; the Greek pathos family in empathy/pathology is a different word entirely.",
});

// ---------------------------------------------------------------------------
// Caller-supplied entries and structural tag input
// ---------------------------------------------------------------------------

/**
 * A writer's own etymology record (saved-word glossary, a future
 * corroborated dataset). Wins over the built-in tables word for
 * word. Every field except word is optional; an entry may carry
 * only what the writer actually knows.
 */
export interface EtymologyLexiconEntry {
  word: string;
  layer?: EtymologyLayer;
  /** Immediate donor language the word entered English from. */
  donor?: string;
  /** Deeper root origin, when it differs from the donor. */
  root?: string;
  era?: EtymologyEntryEra;
  formation?: FormationKind;
  /** Donor chain, oldest language first, immediate donor last. */
  donorPath?: readonly string[];
  glossFrom?: string;
  glossTo?: string;
  shift?: SemanticShiftKind;
  note?: string;
  /** 0..1. Defaults to 0.8 for caller entries (the writer's record). */
  confidence?: number;
  /** True when the caller marks this an estimate, not a record. */
  estimated?: boolean;
}

export interface EtymologyOptions {
  /** Writer-tagged entries; win over built-in tables word for word. */
  lexicon?: readonly EtymologyLexiconEntry[];
  limit?: number;
}

/**
 * Structural tag input for profiling. A strata.ts StrataTag
 * satisfies this shape without this module importing the engine;
 * any caller's tagger output with these fields works the same.
 */
export interface EtymologyTagInput {
  word?: string;
  normalized?: string;
  layer?: string;
  donor?: string;
  root?: string;
  era?: string;
  basis?: string;
  estimated?: boolean;
  confidence?: number;
}

/** Lowercase, trim, fold curly apostrophes, strip edge punctuation. */
export function normalizeEtymologyTerm(term: string): string {
  return normalizeWord(term.replace(/’/g, "'"));
}

function cleanText(value: unknown, maxLength = 240): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.trim().replace(/\s+/g, " ");
  if (!text) return undefined;
  return text.length > maxLength ? text.slice(0, maxLength).trimEnd() : text;
}

function cleanConfidence(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}

/**
 * Validate caller entries from untrusted input (imported glossary,
 * saved JSON). Invalid rows are dropped, never thrown on; enum
 * fields outside the vocabularies are dropped field-wise so one
 * bad tag does not lose the whole entry. Duplicate words keep the
 * first entry, matching "caller wins" determinism.
 */
export function sanitizeEtymologyLexicon(
  raw: unknown,
): EtymologyLexiconEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: EtymologyLexiconEntry[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const word =
      typeof record.word === "string"
        ? normalizeEtymologyTerm(record.word)
        : "";
    if (!word || seen.has(word)) continue;
    seen.add(word);
    const donorPath = Array.isArray(record.donorPath)
      ? record.donorPath
          .map((step) => cleanText(step, 80))
          .filter((step): step is string => step !== undefined)
          .slice(0, 12)
      : undefined;
    out.push({
      word,
      ...(typeof record.layer === "string" && LAYER_SET.has(record.layer)
        ? { layer: record.layer as EtymologyLayer }
        : {}),
      ...(cleanText(record.donor, 80)
        ? { donor: cleanText(record.donor, 80) }
        : {}),
      ...(cleanText(record.root, 80)
        ? { root: cleanText(record.root, 80) }
        : {}),
      ...(typeof record.era === "string" && ERA_SET.has(record.era)
        ? { era: record.era as EtymologyEntryEra }
        : {}),
      ...(typeof record.formation === "string" &&
      FORMATION_SET.has(record.formation)
        ? { formation: record.formation as FormationKind }
        : {}),
      ...(donorPath && donorPath.length > 0 ? { donorPath } : {}),
      ...(cleanText(record.glossFrom)
        ? { glossFrom: cleanText(record.glossFrom) }
        : {}),
      ...(cleanText(record.glossTo)
        ? { glossTo: cleanText(record.glossTo) }
        : {}),
      ...(typeof record.shift === "string" && SHIFT_SET.has(record.shift)
        ? { shift: record.shift as SemanticShiftKind }
        : {}),
      ...(cleanText(record.note, 600)
        ? { note: cleanText(record.note, 600) }
        : {}),
      confidence: cleanConfidence(record.confidence, 0.8),
      ...(record.estimated === true ? { estimated: true } : {}),
    });
  }
  return out;
}

function callerEntryFor(
  word: string,
  options: EtymologyOptions,
): EtymologyLexiconEntry | undefined {
  if (!options.lexicon) return undefined;
  for (const entry of options.lexicon) {
    if (normalizeEtymologyTerm(entry.word) === word) return entry;
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Table lookups
// ---------------------------------------------------------------------------

export function rootFamily(id: string): RootFamily | undefined {
  return ROOT_BY_ID.get(normalizeEtymologyTerm(id));
}

export function borrowingPathFor(
  word: string,
): BorrowingPath | undefined {
  return PATH_BY_WORD.get(normalizeEtymologyTerm(word));
}

export function doubletFor(word: string): DoubletSet | undefined {
  return DOUBLET_BY_WORD.get(normalizeEtymologyTerm(word));
}

export function semanticShiftFor(word: string): SemanticShift | undefined {
  return SHIFT_BY_WORD.get(normalizeEtymologyTerm(word));
}

export function formationFor(word: string): FormationExample | undefined {
  return FORMATION_BY_WORD.get(normalizeEtymologyTerm(word));
}

export function folkReshapingFor(word: string): FolkReshaping | undefined {
  return FOLK_BY_WORD.get(normalizeEtymologyTerm(word));
}

export function cognateSetFor(word: string): CognateSet | undefined {
  const normalized = normalizeEtymologyTerm(word);
  return GERMANIC_COGNATES.find((set) => set.english === normalized);
}

/** Doublet members other than the word itself; [] when not listed. */
export function doubletPartners(word: string): DoubletMember[] {
  const normalized = normalizeEtymologyTerm(word);
  const set = DOUBLET_BY_WORD.get(normalized);
  if (!set) return [];
  return set.members.filter((member) => member.word !== normalized);
}

// ---------------------------------------------------------------------------
// Root candidates (spelling readings, honestly labelled)
// ---------------------------------------------------------------------------

export interface RootCandidate {
  root: RootFamily;
  /** The spelling form that matched, e.g. "script" in manuscript. */
  matchedForm: string;
  /** Character offset of the match in the normalized word. */
  index: number;
  /**
   * "listed-example": the word is in the root's authored examples.
   * "spelling": letters match; a candidate reading to check, since
   * letters collide across languages.
   */
  basis: "listed-example" | "spelling";
  /** 0..1. Listed examples 0.9; spelling matches at most 0.65. */
  confidence: number;
  note: string;
}

export interface RootCandidateOptions extends EtymologyOptions {
  /** Include roots the word is a named false friend of. Default false. */
  includeFalseFriends?: boolean;
}

/**
 * Roots a word may carry. Listed examples are the strong claim;
 * other spelling matches are candidates at modest confidence.
 * Named false friends (path the road, log the wood) are excluded
 * unless asked for, and then labelled as false friends.
 */
export function findRootCandidates(
  word: string,
  options: RootCandidateOptions = {},
): RootCandidate[] {
  const normalized = normalizeEtymologyTerm(word).replace(/[^a-z]/g, "");
  if (!normalized) return [];
  const candidates: RootCandidate[] = [];
  for (const root of ROOT_FAMILIES) {
    const isFalseFriend = root.falseFriends?.includes(normalized) ?? false;
    if (isFalseFriend && !options.includeFalseFriends) continue;
    // Longest matching form wins, so script beats scrib-style tails
    // and anthrop beats shorter overlaps deterministically.
    let matchedForm: string | undefined;
    let index = -1;
    for (const form of root.forms) {
      const at = normalized.indexOf(form);
      if (at === -1) continue;
      if (
        matchedForm === undefined ||
        form.length > matchedForm.length ||
        (form.length === matchedForm.length && at < index)
      ) {
        matchedForm = form;
        index = at;
      }
    }
    if (matchedForm === undefined) continue;
    // A bare root spelling ("port", "log") is the ambiguous case,
    // not evidence: require the word to be longer than the form,
    // unless the word is a listed example (scope, gene).
    const listed = root.examples.includes(normalized);
    if (!listed && normalized.length <= matchedForm.length) continue;
    if (isFalseFriend) {
      candidates.push({
        root, matchedForm, index, basis: "spelling", confidence: 0.1,
        note: `Named false friend: the letters suggest ${root.language} ${root.id} (${root.gloss}), but this word's history is different.`,
      });
      continue;
    }
    if (listed) {
      candidates.push({
        root, matchedForm, index, basis: "listed-example", confidence: 0.9,
        note: `Listed example of ${root.language} ${root.id} (${root.gloss}).`,
      });
      continue;
    }
    const atEdge = index === 0 || index + matchedForm.length === normalized.length;
    const confidence =
      matchedForm.length >= 5 ? (atEdge ? 0.65 : 0.55)
      : matchedForm.length === 4 ? (atEdge ? 0.6 : 0.5)
      : 0.45;
    candidates.push({
      root, matchedForm, index, basis: "spelling", confidence,
      note: `Spelling candidate: -${matchedForm}- matches ${root.language} ${root.id} (${root.gloss}). Letters collide across languages, so this is a reading to check, not an attested etymology.`,
    });
  }
  return candidates
    .sort(
      (a, b) =>
        b.confidence - a.confidence ||
        b.matchedForm.length - a.matchedForm.length ||
        a.root.id.localeCompare(b.root.id),
    )
    .slice(0, clampLimit(options.limit, DEFAULT_MAX_RESULTS));
}

export interface RootSharing {
  root: RootFamily;
  /** Listed examples, plus caller words that carry the root. */
  words: string[];
  /** Caller words matched by spelling only, labelled as candidates. */
  spellingCandidates: string[];
}

/**
 * Words sharing a root: the authored examples, plus any caller
 * words (dictionary, saved words, document vocabulary) that are
 * listed examples or spelling candidates. Accepts a root id or a
 * word whose strongest root candidate is used.
 */
export function wordsSharingRoot(
  rootIdOrWord: string,
  callerWords: readonly string[] = [],
  options: EtymologyOptions = {},
): RootSharing | undefined {
  const normalized = normalizeEtymologyTerm(rootIdOrWord);
  const root =
    ROOT_BY_ID.get(normalized) ??
    findRootCandidates(normalized, { limit: 1 })[0]?.root;
  if (!root) return undefined;
  const words = new Set<string>(root.examples);
  const spellingCandidates = new Set<string>();
  for (const raw of callerWords) {
    const word = normalizeEtymologyTerm(raw).replace(/[^a-z]/g, "");
    if (!word || word === normalized) continue;
    if (root.falseFriends?.includes(word)) continue;
    if (root.examples.includes(word)) {
      words.add(word);
      continue;
    }
    if (root.forms.some((form) => word.length > form.length && word.includes(form))) {
      spellingCandidates.add(word);
    }
  }
  const limit = clampLimit(options.limit, 200);
  return {
    root,
    words: [...words].sort().slice(0, limit),
    spellingCandidates: [...spellingCandidates].sort().slice(0, limit),
  };
}

// ---------------------------------------------------------------------------
// One-word reading (all tables + caller, honest unknown)
// ---------------------------------------------------------------------------

export interface EtymologyReading {
  word: string;
  normalized: string;
  /** Caller entry, when supplied; it wins over every table below. */
  caller?: EtymologyLexiconEntry;
  path?: BorrowingPath;
  doublet?: DoubletSet;
  shift?: SemanticShift;
  formation?: FormationExample;
  folk?: FolkReshaping;
  cognates?: CognateSet;
  rootCandidates: RootCandidate[];
  /** Roots this word is a named false friend of, if any. */
  falseFriendRoots: string[];
  /** Set when the spelling carries more than one distinct history. */
  multiHistoryNote?: string;
  /**
   * True when no table and no caller entry knows the word. Root
   * spelling candidates alone do not clear this flag: a candidate
   * is not a history.
   */
  unknown: boolean;
  /** Plain descriptive summary; no verdict, no replacement. */
  summary: string;
}

export function etymologyReading(
  word: string,
  options: EtymologyOptions = {},
): EtymologyReading {
  const normalized = normalizeEtymologyTerm(word);
  const caller = callerEntryFor(normalized, options);
  const path = borrowingPathFor(normalized);
  const doublet = doubletFor(normalized);
  const shift = semanticShiftFor(normalized);
  const formation = formationFor(normalized);
  const folk = folkReshapingFor(normalized);
  const cognates = cognateSetFor(normalized);
  const rootCandidates = findRootCandidates(normalized, {
    limit: options.limit,
  });
  const falseFriendRoots = ROOT_FAMILIES.filter((root) =>
    root.falseFriends?.includes(normalized),
  ).map((root) => root.id);
  const multiHistoryNote = MULTI_HISTORY_WORDS[normalized];
  const unknown = !caller && !path && !doublet && !shift && !formation &&
    !folk && !cognates;
  const reading: EtymologyReading = {
    word,
    normalized,
    ...(caller ? { caller } : {}),
    ...(path ? { path } : {}),
    ...(doublet ? { doublet } : {}),
    ...(shift ? { shift } : {}),
    ...(formation ? { formation } : {}),
    ...(folk ? { folk } : {}),
    ...(cognates ? { cognates } : {}),
    rootCandidates,
    falseFriendRoots,
    ...(multiHistoryNote ? { multiHistoryNote } : {}),
    unknown,
    summary: "",
  };
  reading.summary = describeEtymologyReading(reading);
  return reading;
}

function pathSentence(path: BorrowingPath): string {
  const route = path.steps
    .map((step) => step.language + (step.form ? ` ${step.form}` : ""))
    .join(" -> ");
  const disputed = path.disputed ? " The origin is disputed." : "";
  return `Borrowing path: ${route} -> English.${disputed} ${path.note}`;
}

/** Plain descriptive summary of a reading. Layers, not ranks. */
export function describeEtymologyReading(reading: EtymologyReading): string {
  const parts: string[] = [];
  const { normalized } = reading;
  if (reading.caller) {
    const caller = reading.caller;
    const bits: string[] = [];
    if (caller.layer) bits.push(`layer ${caller.layer}`);
    if (caller.donor) bits.push(`donor ${caller.donor}`);
    if (caller.root && caller.root !== caller.donor) {
      bits.push(`root ${caller.root}`);
    }
    if (caller.era) bits.push(`entered ${caller.era}`);
    if (caller.formation) bits.push(`formation ${caller.formation}`);
    if (caller.donorPath && caller.donorPath.length > 0) {
      bits.push(`path ${caller.donorPath.join(" -> ")} -> English`);
    }
    parts.push(
      `Writer's own record for "${normalized}"${bits.length ? `: ${bits.join(", ")}` : ""}` +
        `${caller.estimated ? " (marked estimated)" : ""}.` +
        (caller.note ? ` ${caller.note}` : ""),
    );
  }
  if (reading.path) parts.push(pathSentence(reading.path));
  if (reading.doublet) {
    const others = reading.doublet.members
      .filter((member) => member.word !== normalized)
      .map((member) => `${member.word} (${member.route})`)
      .join(", ");
    parts.push(
      `Same origin as ${others}: ${reading.doublet.sharedOrigin}. ${reading.doublet.note}`,
    );
  }
  if (reading.shift) {
    parts.push(
      `Meaning moved (${reading.shift.kind}): ${reading.shift.from} -> ${reading.shift.to}. ${reading.shift.note}`,
    );
  }
  if (reading.formation) {
    parts.push(
      `Formation: ${reading.formation.kind}` +
        (reading.formation.from ? `, from ${reading.formation.from}` : "") +
        `. ${reading.formation.note}`,
    );
  }
  if (reading.folk) {
    parts.push(
      `Folk reshaping: looks like ${reading.folk.looksLike}, actually ${reading.folk.actual}. ${reading.folk.note}`,
    );
  }
  if (reading.cognates) {
    parts.push(
      `Germanic cognates: German ${reading.cognates.german}` +
        (reading.cognates.dutch ? `, Dutch ${reading.cognates.dutch}` : "") +
        `. ${reading.cognates.note}`,
    );
  }
  const listed = reading.rootCandidates.filter(
    (candidate) => candidate.basis === "listed-example",
  );
  if (listed.length > 0) {
    parts.push(
      "Root family: " +
        listed
          .map((c) => `${c.root.language} ${c.root.id} (${c.root.gloss})`)
          .join("; ") +
        ".",
    );
  } else if (reading.rootCandidates.length > 0 && reading.unknown) {
    const top = reading.rootCandidates[0];
    parts.push(
      `No authored history in these tables. Spelling suggests a candidate root, ${top.root.language} ${top.root.id} (${top.root.gloss}), at modest confidence — a reading to check, not an etymology.`,
    );
  }
  if (reading.falseFriendRoots.length > 0) {
    parts.push(
      `False-friend warning: the letters suggest root ${reading.falseFriendRoots.join(", ")}, but this word's history is different.`,
    );
  }
  if (reading.multiHistoryNote) {
    parts.push(`More than one history: ${reading.multiHistoryNote}`);
  }
  if (parts.length === 0) {
    return `"${normalized}" is not in these tables and no writer record was supplied. That means only "not listed here" — most English words are not listed here, and absence is not a finding about the word.`;
  }
  return parts.join(" ");
}

// ---------------------------------------------------------------------------
// Comparing two words
// ---------------------------------------------------------------------------

export interface EtymologyComparison {
  a: string;
  b: string;
  /** Same doublet/cognate set, when listed. */
  sharedDoublet?: DoubletSet;
  /** Roots both words are listed examples of. */
  sharedListedRoots: RootFamily[];
  /** Roots both words match by spelling only. */
  sharedSpellingRoots: RootFamily[];
  /** Same immediate donor language in the path table, when known. */
  sameDonor?: string;
  summary: string;
}

export function compareEtymology(
  a: string,
  b: string,
  options: EtymologyOptions = {},
): EtymologyComparison {
  const na = normalizeEtymologyTerm(a);
  const nb = normalizeEtymologyTerm(b);
  const doubletA = doubletFor(na);
  const sharedDoublet =
    doubletA && doubletA.members.some((member) => member.word === nb)
      ? doubletA
      : undefined;
  const candidatesA = findRootCandidates(na, { limit: 100 });
  const candidatesB = findRootCandidates(nb, { limit: 100 });
  const listedA = new Set(
    candidatesA.filter((c) => c.basis === "listed-example").map((c) => c.root.id),
  );
  const listedB = new Set(
    candidatesB.filter((c) => c.basis === "listed-example").map((c) => c.root.id),
  );
  const spellingA = new Set(candidatesA.map((c) => c.root.id));
  const spellingB = new Set(candidatesB.map((c) => c.root.id));
  const sharedListedRoots = ROOT_FAMILIES.filter(
    (root) => listedA.has(root.id) && listedB.has(root.id),
  );
  const sharedSpellingRoots = ROOT_FAMILIES.filter(
    (root) =>
      spellingA.has(root.id) && spellingB.has(root.id) &&
      !sharedListedRoots.includes(root),
  );
  const callerA = callerEntryFor(na, options);
  const callerB = callerEntryFor(nb, options);
  const donorA = callerA?.donor ??
    borrowingPathFor(na)?.steps.at(-1)?.language;
  const donorB = callerB?.donor ??
    borrowingPathFor(nb)?.steps.at(-1)?.language;
  const sameDonor =
    donorA && donorB && donorA.toLowerCase() === donorB.toLowerCase()
      ? donorA
      : undefined;
  const parts: string[] = [];
  if (sharedDoublet) {
    parts.push(
      `"${na}" and "${nb}" share an origin (${sharedDoublet.sharedOrigin}). ${sharedDoublet.note}`,
    );
  }
  if (sharedListedRoots.length > 0) {
    parts.push(
      `Both are listed examples of ${sharedListedRoots.map((r) => `${r.language} ${r.id} (${r.gloss})`).join("; ")}.`,
    );
  }
  if (sharedSpellingRoots.length > 0) {
    parts.push(
      `Spelling suggests a shared candidate root (${sharedSpellingRoots.map((r) => r.id).join(", ")}); letters alone do not prove kinship.`,
    );
  }
  if (sameDonor) {
    parts.push(`Both entered English most recently from ${sameDonor}.`);
  }
  if (parts.length === 0) {
    parts.push(
      `No shared origin, root, or donor for "${na}" and "${nb}" in these tables. That is absence from a finite table, not proof the words are unrelated.`,
    );
  }
  return {
    a: na,
    b: nb,
    ...(sharedDoublet ? { sharedDoublet } : {}),
    sharedListedRoots,
    sharedSpellingRoots,
    ...(sameDonor ? { sameDonor } : {}),
    summary: parts.join(" "),
  };
}

// ---------------------------------------------------------------------------
// Profiling tagged tokens (structural input; strata tags welcome)
// ---------------------------------------------------------------------------

export interface EtymologyCount {
  value: string;
  count: number;
  /** Share of all profiled tokens, 0..100, one decimal. */
  percent: number;
}

export interface EtymologyProfileOptions {
  /** Tag cap for one profile; truncation is reported. Default 60000. */
  maxTags?: number;
  smallSampleWords?: number;
  limit?: number;
}

export interface EtymologyProfile {
  totalTokens: number;
  /** Tokens with a known layer (not unknown/absent). */
  taggedTokens: number;
  unknownTokens: number;
  unknownPercent: number;
  /** Tokens the tagger marked estimated (spelling heuristics). */
  estimatedTokens: number;
  estimatedPercent: number;
  uniqueWords: number;
  smallSample: boolean;
  truncated: boolean;
  byLayer: EtymologyCount[];
  byDonor: EtymologyCount[];
  byRoot: EtymologyCount[];
  byEra: EtymologyCount[];
  /** Distinct donor languages among tagged tokens. */
  donorDiversity: number;
  /** Distinct root origins among tagged tokens. */
  rootDiversity: number;
  /**
   * Share of tokens carrying both donor and root where they
   * differ — how much of the passage arrived through an
   * intermediary language. Null when no token carries both.
   */
  donorRootDivergencePercent: number | null;
  /** Most frequent tagged layer, or null on a tie / no tags. */
  dominantLayer: EtymologyLayer | null;
  note: string;
}

function countsFrom(
  tally: Map<string, number>,
  total: number,
  limit: number,
): EtymologyCount[] {
  return [...tally.entries()]
    .map(([value, count]) => ({
      value,
      count,
      percent: total === 0 ? 0 : Math.round((count / total) * 1000) / 10,
    }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
    .slice(0, limit);
}

/**
 * Profile tagged tokens by layer/donor/root/era. Input is
 * structural (see EtymologyTagInput): pass strata.ts tagText
 * output, a future dataset's tags, or hand-built fixtures.
 * Descriptive balance only — no layer is ranked, and the unknown
 * and estimated shares are stated so the tagged share is never
 * dressed up as the whole text.
 */
export function profileEtymology(
  tags: readonly EtymologyTagInput[],
  options: EtymologyProfileOptions = {},
): EtymologyProfile {
  const maxTags =
    options.maxTags !== undefined && Number.isFinite(options.maxTags)
      ? Math.max(0, Math.floor(options.maxTags))
      : DEFAULT_MAX_TAGS;
  const truncated = tags.length > maxTags;
  const slice = truncated ? tags.slice(0, maxTags) : tags;
  const total = slice.length;
  const limit = clampLimit(options.limit, DEFAULT_MAX_RESULTS);
  const byLayer = new Map<string, number>();
  const byDonor = new Map<string, number>();
  const byRoot = new Map<string, number>();
  const byEra = new Map<string, number>();
  const unique = new Set<string>();
  let unknown = 0;
  let estimated = 0;
  let bothDonorRoot = 0;
  let diverged = 0;
  for (const tag of slice) {
    const word = normalizeEtymologyTerm(tag.normalized ?? tag.word ?? "");
    if (word) unique.add(word);
    const layer =
      typeof tag.layer === "string" && LAYER_SET.has(tag.layer)
        ? tag.layer
        : "unknown";
    byLayer.set(layer, (byLayer.get(layer) ?? 0) + 1);
    if (layer === "unknown") unknown += 1;
    if (tag.estimated === true || tag.basis === "suffix-heuristic") {
      estimated += 1;
    }
    const donor = cleanText(tag.donor, 80);
    const root = cleanText(tag.root, 80);
    if (donor) byDonor.set(donor, (byDonor.get(donor) ?? 0) + 1);
    if (root) byRoot.set(root, (byRoot.get(root) ?? 0) + 1);
    if (donor && root) {
      bothDonorRoot += 1;
      if (donor.toLowerCase() !== root.toLowerCase()) diverged += 1;
    }
    if (typeof tag.era === "string" && ERA_SET.has(tag.era)) {
      byEra.set(tag.era, (byEra.get(tag.era) ?? 0) + 1);
    }
  }
  const layerCounts = countsFrom(byLayer, total, ETYMOLOGY_LAYERS.length);
  const taggedLayers = layerCounts.filter((c) => c.value !== "unknown");
  const dominantLayer =
    taggedLayers.length > 0 &&
    (taggedLayers.length === 1 || taggedLayers[0].count > taggedLayers[1].count)
      ? (taggedLayers[0].value as EtymologyLayer)
      : null;
  const pct = (n: number) =>
    total === 0 ? 0 : Math.round((n / total) * 1000) / 10;
  const smallSample =
    total < (options.smallSampleWords ?? DEFAULT_SMALL_SAMPLE_WORDS);
  return {
    totalTokens: total,
    taggedTokens: total - unknown,
    unknownTokens: unknown,
    unknownPercent: pct(unknown),
    estimatedTokens: estimated,
    estimatedPercent: pct(estimated),
    uniqueWords: unique.size,
    smallSample,
    truncated,
    byLayer: layerCounts,
    byDonor: countsFrom(byDonor, total, limit),
    byRoot: countsFrom(byRoot, total, limit),
    byEra: countsFrom(byEra, total, ETYMOLOGY_ENTRY_ERAS.length),
    donorDiversity: byDonor.size,
    rootDiversity: byRoot.size,
    donorRootDivergencePercent:
      bothDonorRoot === 0
        ? null
        : Math.round((diverged / bothDonorRoot) * 1000) / 10,
    dominantLayer,
    note:
      "Descriptive balance, not a score: layers and donors describe " +
      "routes into English, never rank. Unknown and estimated shares " +
      "are stated so the tagged share is not read as the whole text." +
      (smallSample ? " Small sample: shares swing on a few words." : "") +
      (truncated ? ` Truncated at ${maxTags} tags.` : ""),
  };
}

export interface EtymologyProfileDelta {
  value: string;
  aPercent: number;
  bPercent: number;
  /** b minus a, percentage points, one decimal. */
  deltaPoints: number;
}

export interface EtymologyProfileComparison {
  layerDeltas: EtymologyProfileDelta[];
  donorDeltas: EtymologyProfileDelta[];
  eraDeltas: EtymologyProfileDelta[];
  summary: string;
}

function deltas(
  a: readonly EtymologyCount[],
  b: readonly EtymologyCount[],
): EtymologyProfileDelta[] {
  const values = new Set([...a.map((c) => c.value), ...b.map((c) => c.value)]);
  return [...values]
    .map((value) => {
      const aPercent = a.find((c) => c.value === value)?.percent ?? 0;
      const bPercent = b.find((c) => c.value === value)?.percent ?? 0;
      return {
        value,
        aPercent,
        bPercent,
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
export function compareEtymologyProfiles(
  a: EtymologyProfile,
  b: EtymologyProfile,
): EtymologyProfileComparison {
  const layerDeltas = deltas(a.byLayer, b.byLayer);
  const donorDeltas = deltas(a.byDonor, b.byDonor);
  const eraDeltas = deltas(a.byEra, b.byEra);
  const biggest = layerDeltas.find((d) => d.deltaPoints !== 0);
  const summary = biggest
    ? `Largest layer difference: ${biggest.value} ${biggest.aPercent}% -> ${biggest.bPercent}% (${biggest.deltaPoints > 0 ? "+" : ""}${biggest.deltaPoints} points). A difference in texture between the two passages, described rather than judged; unknown shares are ${a.unknownPercent}% and ${b.unknownPercent}%.`
    : "No layer difference between the two profiles at one-decimal precision. Unknown shares are " +
      `${a.unknownPercent}% and ${b.unknownPercent}%.`;
  return { layerDeltas, donorDeltas, eraDeltas, summary };
}

// ---------------------------------------------------------------------------
// Segments (verse/chorus, scene/scene recurrence)
// ---------------------------------------------------------------------------

export interface EtymologySegmentInput {
  label: string;
  tags: readonly EtymologyTagInput[];
}

export interface EtymologySegmentProfile {
  label: string;
  profile: EtymologyProfile;
}

export interface EtymologySharedAcrossSegments {
  value: string;
  /** Segment labels it appears in, in input order. */
  segments: string[];
  totalCount: number;
}

export interface EtymologySegmentsResult {
  segments: EtymologySegmentProfile[];
  /** Donors present in at least two segments. */
  sharedDonors: EtymologySharedAcrossSegments[];
  /** Roots present in at least two segments. */
  sharedRoots: EtymologySharedAcrossSegments[];
  note: string;
}

export function sanitizeEtymologySegments(
  raw: unknown,
): EtymologySegmentInput[] {
  if (!Array.isArray(raw)) return [];
  const out: EtymologySegmentInput[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const label = cleanText(record.label, 120);
    if (!label || !Array.isArray(record.tags)) continue;
    const tags: EtymologyTagInput[] = [];
    for (const rawTag of record.tags) {
      if (!rawTag || typeof rawTag !== "object") continue;
      const tag = rawTag as Record<string, unknown>;
      tags.push({
        ...(typeof tag.word === "string" ? { word: tag.word } : {}),
        ...(typeof tag.normalized === "string"
          ? { normalized: tag.normalized }
          : {}),
        ...(typeof tag.layer === "string" ? { layer: tag.layer } : {}),
        ...(typeof tag.donor === "string" ? { donor: tag.donor } : {}),
        ...(typeof tag.root === "string" ? { root: tag.root } : {}),
        ...(typeof tag.era === "string" ? { era: tag.era } : {}),
        ...(typeof tag.basis === "string" ? { basis: tag.basis } : {}),
        ...(tag.estimated === true ? { estimated: true } : {}),
      });
    }
    out.push({ label, tags });
  }
  return out;
}

function sharedAcross(
  segments: readonly EtymologySegmentProfile[],
  pick: (profile: EtymologyProfile) => EtymologyCount[],
): EtymologySharedAcrossSegments[] {
  const byValue = new Map<string, { segments: string[]; total: number }>();
  for (const segment of segments) {
    for (const count of pick(segment.profile)) {
      const entry = byValue.get(count.value) ?? { segments: [], total: 0 };
      entry.segments.push(segment.label);
      entry.total += count.count;
      byValue.set(count.value, entry);
    }
  }
  return [...byValue.entries()]
    .filter(([, entry]) => entry.segments.length >= 2)
    .map(([value, entry]) => ({
      value,
      segments: entry.segments,
      totalCount: entry.total,
    }))
    .sort(
      (a, b) =>
        b.segments.length - a.segments.length ||
        b.totalCount - a.totalCount ||
        a.value.localeCompare(b.value),
    );
}

export function analyzeEtymologySegments(
  segments: readonly EtymologySegmentInput[],
  options: EtymologyProfileOptions = {},
): EtymologySegmentsResult {
  const profiles = segments.map((segment) => ({
    label: segment.label,
    profile: profileEtymology(segment.tags, options),
  }));
  return {
    segments: profiles,
    sharedDonors: sharedAcross(profiles, (p) => p.byDonor),
    sharedRoots: sharedAcross(profiles, (p) => p.byRoot),
    note:
      "Per-segment layer/donor/root balance with recurrence across " +
      "segments. A donor or root that returns in every segment is a " +
      "thread in the piece's texture; one confined to a segment is " +
      "local color. Both are described, neither is scored.",
  };
}
