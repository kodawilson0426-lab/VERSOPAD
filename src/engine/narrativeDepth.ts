// Narrative depth analyzer (wave 15, lane 4; point of view and
// tense — descriptive readings in the engine's §4.0 spirit).
//
// What this module describes, over lines that may carry a voice,
// section, and stanza position:
//   - grammatical person: which pronouns the writing uses — first,
//     second, third (masculine, feminine, neuter, plural, singular
//     they included as written), indefinite — in which roles
//     (subject, object, possessive, reflexive), and, crucially,
//     whether each pronoun sits inside quoted dialogue or in the
//     narration around it. A character saying "I" in dialogue is
//     not first-person narration, so the two streams are always
//     counted apart before they are ever counted together;
//   - tense and aspect: verb phrases read as observable shapes —
//     auxiliaries (be, have, do, modals, will, would, going to,
//     used to), contractions expanded, irregular past and participle
//     forms from an authored lexicon, progressive / perfect /
//     perfect-progressive aspect, passive candidates, imperatives,
//     infinitives and participles that carry no tense of their own;
//   - movement: how the leading narration person and the leading
//     narration tense move from line to line — runs, transitions,
//     returns after an absence, lines carrying several finite
//     tenses at once, and how sections and voices distribute them;
//   - interiority and distance candidates: cognition, emotion,
//     perception, and volition verbs with the person they attach
//     to, free-indirect candidates (third-person past narration
//     carrying a question, an exclamation, or a proximal deictic
//     like "now" / "tomorrow"), direct-address candidates in the
//     narration, narrator-intrusion phrases, and existential
//     "there" openings;
//   - temporal framing: proximal and distal deictics ("now",
//     "tomorrow", "yesterday", "that day"), sequence markers
//     ("meanwhile", "years later", "suddenly"), and frequency or
//     duration markers, again split between narration and dialogue.
//
// Descriptive, not a grade: there is deliberately no score, rank,
// severity, or error field anywhere in this module. A past-tense
// third-person narration, a present-tense second-person address, a
// piece that changes tense at every section break, and a fragment
// with no pronouns the lexicon knows are each described as what
// they are; every one of those shapes has a long tradition behind
// it. A writer may also declare the narration person and tense
// they are aiming at; the comparison then says where the leading
// reading matches the declaration and where it reads otherwise —
// a flashback, a quoted letter, and a deliberate present-tense
// interlude all read "otherwise" without anything being amiss.
//
// Honesty rules, same as the rest of the engine: point of view and
// tense live partly in a reading, not only in spelling. "You" may
// be generic, "we" may be editorial or royal, singular "they" is
// counted as written without guessing who it points at, and forms
// spelled alike in present and past ("read", "put", "set") are
// reported as ambiguous unless the subject settles them ("she
// read" can only be past, because the present would be "reads").
// The verb lexicon is an original authored starting vocabulary:
// a verb it does not list is invisible until the writer adds it
// through the input options, and the notes say so. Varieties of
// English carry their own pronoun and auxiliary systems ("y'all"
// is read as second-person plural, "ain't" as a negated finite
// auxiliary whose be/have/do reading stays open); those systems
// are described as systems, never treated as departures.

import { ORIGINAL_PROVENANCE, type Provenance } from "./types";

export const NARRATIVE_DEPTH_VERSION = "narrative-depth-1";

/* ------------------------------------------------------------------ */
/* Feature catalog                                                     */
/* ------------------------------------------------------------------ */

export type NarrativeDepthFeatureId =
  | "grammatical-person"
  | "narration-and-dialogue"
  | "tense-and-aspect"
  | "tense-movement"
  | "interiority-and-distance"
  | "temporal-deixis";

export interface NarrativeDepthFeature {
  id: NarrativeDepthFeatureId;
  name: string;
  /** The practice this reading comes from. Always present. */
  tradition: string;
  definition: string;
  /** How this module sees it, in plain language. */
  detection: string;
  /** Where that sight runs out. */
  limits: string;
  /** Original example written for VersoPad. */
  example: string;
  provenance: Provenance;
}

const FEATURE_PROVENANCE: Provenance = {
  ...ORIGINAL_PROVENANCE,
  version: NARRATIVE_DEPTH_VERSION,
  note: "Original authored descriptions of standard grammatical and narrative shapes; no prose, examples, or wording copied from any novel or text.",
};

function feature(
  partial: Omit<NarrativeDepthFeature, "provenance">,
): NarrativeDepthFeature {
  return { ...partial, provenance: FEATURE_PROVENANCE };
}

export const NARRATIVE_DEPTH_FEATURES: readonly NarrativeDepthFeature[] = [
  feature({
    id: "grammatical-person",
    name: "Grammatical person",
    tradition:
      "narrative point-of-view practice in fiction, memoir, lyric, and song: who speaks, who is spoken to, and who is spoken about",
    definition:
      "The persons the pronouns place on the page: first person (I, we), second person (you, y'all), third person (he, she, it, they, singular they as written), and indefinite forms (one, someone, everyone), each in its role — subject, object, possessive, reflexive. The leading person of the narration is the usual shorthand for a piece's point of view.",
    detection:
      "Pronouns are matched against an authored table, contractions expanded first (\"I'm\" reads as I + am, \"let's\" as let + us). Per line and overall, the leading narration person is read from unambiguous subject pronouns where any appear, and from all narration pronouns where none do — \"you\" and \"it\" share one spelling for subject and object, so they are counted through that fallback; ties are reported as ties.",
    limits:
      "A pronoun's referent is the writer's knowledge: generic \"you\", editorial or royal \"we\", and singular \"they\" are counted exactly as written, without guessing who they point at. Names and noun subjects carry point of view too and are not counted here, so a narration that names its teller and rarely says \"I\" reads quieter than it is.",
    example: "I kept her letter; she never asked for it back",
  }),
  feature({
    id: "narration-and-dialogue",
    name: "Narration and dialogue",
    tradition:
      "prose and dramatic practice: the telling voice around quoted speech, and the voices inside the quotes",
    definition:
      "Two streams run through most narrative writing: the narration, which carries the point of view and the governing tense, and the dialogue inside quotation marks, where characters speak in their own persons and tenses. Keeping the streams apart is what lets \"she said, 'I am leaving tomorrow'\" read as third-person past narration carrying first-person present speech.",
    detection:
      "Quoted spans are tracked character by character — curly double quotes, straight double quotes, and curly single quotes — with the quote state carried across lines, so a speech that runs over a line break stays dialogue. A line opening with an em dash is read as dash dialogue, a convention of several prose traditions. Every pronoun, verb phrase, and temporal marker records which stream it sits in, and speech verbs (said, asked, whispered) are counted in the narration.",
    limits:
      "Straight single quotes are not read as dialogue, because they are spelled like apostrophes; unquoted speech, indirect speech, and thought set without quotation marks stay in the narration stream. An unclosed quote is reported in the notes rather than silently repaired, and everything after it reads as dialogue until a closing quote appears.",
    example: "“I am leaving tomorrow,” she said, and the room went quiet",
  }),
  feature({
    id: "tense-and-aspect",
    name: "Tense and aspect",
    tradition:
      "English verb-phrase grammar as narrative craft uses it: present and past narration, future and conditional projection, progressive and perfect aspect, passive constructions",
    definition:
      "When the telling places its events, and how it views them: simple present or past, progressive (\"was running\"), perfect (\"had run\"), perfect-progressive (\"had been running\"), future (\"will run\", \"is going to run\"), conditional (\"would run\"), other modals (\"might run\"), habitual past (\"used to run\"), passive candidates (\"was carried\"), imperatives, and the nonfinite forms — infinitives and participles — that carry no tense of their own.",
    detection:
      "Verb phrases are read as shapes: an auxiliary chain (modals, be, have, do, including contracted and negated forms, adverbs and an inverted subject allowed inside the chain) plus a head verb whose form is checked against an authored lexicon of common verbs with their irregular past and participle forms. \"She'd gone\" reads as past perfect and \"she'd go\" as conditional, because the form after the contraction settles it; \"she's gone\" stays present with its aspect open, because passive and perfect share that spelling.",
    limits:
      "The lexicon is a starting vocabulary: a verb it does not list is invisible until added through the input options. Base forms are only read as present after a subject pronoun, a relative word, a conjunction following a finite phrase, or a capitalized name, so plural noun subjects (\"birds sing\") are undercounted rather than guessed at, and noun uses of verb spellings (\"the walk home\") are left alone. Forms spelled alike in present and past (\"read\", \"put\") are reported as ambiguous unless the subject settles them.",
    example: "she had been waiting; tomorrow she will knock twice",
  }),
  feature({
    id: "tense-movement",
    name: "Tense and person movement",
    tradition:
      "narrative structure practice: flashback and return, present-tense interlude, section-wise shifts of teller, the historical present",
    definition:
      "How the leading narration person and tense move across the lines: runs where one reading holds, transitions where it changes, returns after an absence, and single lines carrying several finite tenses at once. Movement is where flashbacks, frame stories, quoted letters, and deliberate interludes show up in the counts.",
    detection:
      "Each written line contributes its leading narration person and tense (ties and empty lines contribute neither). Consecutive written lines whose single leading readings differ form a transition; two or more in a row form a run; a reading that leaves for at least two written lines and comes back is counted as returning, with its longest absence. Sections and voices get their own person and tense distributions.",
    limits:
      "A line's leading reading is a summary of its pronouns and finite verb phrases, not a parse of its clauses: a long line can hold a flashback inside a present frame and read as whichever tense has more phrases. Blank lines neither extend nor break a run; the reading follows written lines in order.",
    example:
      "she walked home in the rain / she is walking home now, years on",
  }),
  feature({
    id: "interiority-and-distance",
    name: "Interiority and distance",
    tradition:
      "narratology's account of psychic distance and free indirect style: how close the telling sits to a character's inner life",
    definition:
      "Markers of inner access — cognition, emotion, perception, and volition verbs (knew, feared, noticed, wanted) with the person they attach to — and the shapes that blur narrator and character: free-indirect candidates, where third-person past narration carries a question, an exclamation, or a proximal deictic (\"now\", \"tomorrow\") that belongs to the character's moment; direct address, where the narration turns to \"you\"; and narrator-intrusion phrases (\"dear reader\", \"as we shall see\").",
    detection:
      "Interiority verbs are matched by head verb against an authored list grouped by kind, with the subject person read from the pronoun before the phrase or inverted inside it. A free-indirect candidate needs all three observable marks together: third-person narration pronouns, a past-tense finite phrase, and a question, exclamation, or proximal deictic in the same narration line; the reasons name which marks were seen.",
    limits:
      "Interiority verbs report access, not whose mind it is: in third person the module cannot tell one character's thoughts from several, so limited and omniscient narration are not distinguished here. A rhetorical question from the narrator carries the same marks as free indirect style; every candidate is the writer's to confirm.",
    example: "she stared at the door. Tomorrow, of all days, he would come?",
  }),
  feature({
    id: "temporal-deixis",
    name: "Temporal framing",
    tradition:
      "deictic practice in narrative: words whose time depends on where the teller stands — now and then, here and there, yesterday and tomorrow",
    definition:
      "The time words that anchor a telling: proximal deictics near the teller's moment (now, today, tomorrow, here), distal deictics away from it (yesterday, that day, long ago, there), sequence markers that order events (meanwhile, years later, suddenly, at last), and frequency or duration markers (always, every day, for a while). A past narration full of proximal words is one of the marks of a telling that stands close to its scene.",
    detection:
      "Phrases are matched token by token against an authored list, longest phrase first, and each match records whether it sits in narration or dialogue. \"Then\" is read as a sequence marker, since it orders events as often as it points backward.",
    limits:
      "Several markers are ordinary words with other jobs — \"first\", \"next\", \"before\", \"after\" — so matches are candidates whose list membership is the whole evidence. Dates, clock times, and named seasons are not read here; the framing words are.",
    example: "now, years later, she still hears it every night",
  }),
];

export const NARRATIVE_DEPTH_FEATURE_IDS: readonly NarrativeDepthFeatureId[] =
  NARRATIVE_DEPTH_FEATURES.map((f) => f.id);

export function getNarrativeDepthFeature(
  id: string,
): NarrativeDepthFeature | null {
  return NARRATIVE_DEPTH_FEATURES.find((f) => f.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Pronoun catalog                                                     */
/* ------------------------------------------------------------------ */

export type PersonId =
  | "first-singular"
  | "first-plural"
  | "second"
  | "third-masculine"
  | "third-feminine"
  | "third-neuter"
  | "third-plural"
  | "indefinite";

export type PersonGroup = "first" | "second" | "third" | "indefinite";

export const PERSON_GROUPS: readonly PersonGroup[] = [
  "first",
  "second",
  "third",
  "indefinite",
];

export type PronounRole =
  | "subject"
  | "object"
  | "possessive"
  | "reflexive"
  | "subject-or-object"
  | "object-or-possessive";

export interface PronounEntry {
  word: string;
  person: PersonId;
  group: PersonGroup;
  role: PronounRole;
  number: "singular" | "plural" | "unknown";
}

export const PRONOUN_PROVENANCE: Provenance = {
  ...ORIGINAL_PROVENANCE,
  version: NARRATIVE_DEPTH_VERSION,
  note: "Original authored table of standard English pronoun forms and roles; singular they and y'all recorded as written, without referent guesses.",
};

function pronoun(
  word: string,
  person: PersonId,
  group: PersonGroup,
  role: PronounRole,
  number: PronounEntry["number"],
): PronounEntry {
  return { word, person, group, role, number };
}

export const PRONOUNS: readonly PronounEntry[] = [
  pronoun("i", "first-singular", "first", "subject", "singular"),
  pronoun("me", "first-singular", "first", "object", "singular"),
  pronoun("my", "first-singular", "first", "possessive", "singular"),
  pronoun("mine", "first-singular", "first", "possessive", "singular"),
  pronoun("myself", "first-singular", "first", "reflexive", "singular"),
  pronoun("we", "first-plural", "first", "subject", "plural"),
  pronoun("us", "first-plural", "first", "object", "plural"),
  pronoun("our", "first-plural", "first", "possessive", "plural"),
  pronoun("ours", "first-plural", "first", "possessive", "plural"),
  pronoun("ourselves", "first-plural", "first", "reflexive", "plural"),
  pronoun("you", "second", "second", "subject-or-object", "unknown"),
  pronoun("your", "second", "second", "possessive", "unknown"),
  pronoun("yours", "second", "second", "possessive", "unknown"),
  pronoun("yourself", "second", "second", "reflexive", "singular"),
  pronoun("yourselves", "second", "second", "reflexive", "plural"),
  pronoun("y'all", "second", "second", "subject-or-object", "plural"),
  pronoun("he", "third-masculine", "third", "subject", "singular"),
  pronoun("him", "third-masculine", "third", "object", "singular"),
  pronoun("his", "third-masculine", "third", "possessive", "singular"),
  pronoun("himself", "third-masculine", "third", "reflexive", "singular"),
  pronoun("she", "third-feminine", "third", "subject", "singular"),
  pronoun("her", "third-feminine", "third", "object-or-possessive", "singular"),
  pronoun("hers", "third-feminine", "third", "possessive", "singular"),
  pronoun("herself", "third-feminine", "third", "reflexive", "singular"),
  pronoun("it", "third-neuter", "third", "subject-or-object", "singular"),
  pronoun("its", "third-neuter", "third", "possessive", "singular"),
  pronoun("itself", "third-neuter", "third", "reflexive", "singular"),
  pronoun("they", "third-plural", "third", "subject", "unknown"),
  pronoun("them", "third-plural", "third", "object", "unknown"),
  pronoun("their", "third-plural", "third", "possessive", "unknown"),
  pronoun("theirs", "third-plural", "third", "possessive", "unknown"),
  pronoun("themselves", "third-plural", "third", "reflexive", "unknown"),
  pronoun("themself", "third-plural", "third", "reflexive", "singular"),
  pronoun("one", "indefinite", "indefinite", "subject-or-object", "singular"),
  pronoun("one's", "indefinite", "indefinite", "possessive", "singular"),
  pronoun("oneself", "indefinite", "indefinite", "reflexive", "singular"),
  pronoun("someone", "indefinite", "indefinite", "subject-or-object", "singular"),
  pronoun("somebody", "indefinite", "indefinite", "subject-or-object", "singular"),
  pronoun("anyone", "indefinite", "indefinite", "subject-or-object", "singular"),
  pronoun("anybody", "indefinite", "indefinite", "subject-or-object", "singular"),
  pronoun("everyone", "indefinite", "indefinite", "subject-or-object", "singular"),
  pronoun("everybody", "indefinite", "indefinite", "subject-or-object", "singular"),
  pronoun("nobody", "indefinite", "indefinite", "subject-or-object", "singular"),
  pronoun("whoever", "indefinite", "indefinite", "subject", "singular"),
  pronoun("something", "indefinite", "indefinite", "subject-or-object", "singular"),
  pronoun("anything", "indefinite", "indefinite", "subject-or-object", "singular"),
  pronoun("everything", "indefinite", "indefinite", "subject-or-object", "singular"),
  pronoun("nothing", "indefinite", "indefinite", "subject-or-object", "singular"),
];

const PRONOUN_BY_WORD: ReadonlyMap<string, PronounEntry> = new Map(
  PRONOUNS.map((entry) => [entry.word, entry]),
);

/** The catalog entry for a pronoun spelling, or null. */
export function classifyPronoun(word: string): PronounEntry | null {
  return PRONOUN_BY_WORD.get(normalizeNarrativeWord(word)) ?? null;
}

/** Lowercase a word, fold curly apostrophes, strip edge punctuation. */
export function normalizeNarrativeWord(word: string): string {
  return word
    .trim()
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/^[^a-zà-öø-ÿ']+|[^a-zà-öø-ÿ']+$/g, "");
}

/* ------------------------------------------------------------------ */
/* Verb lexicon                                                        */
/* ------------------------------------------------------------------ */

export const VERB_LEXICON_PROVENANCE: Provenance = {
  ...ORIGINAL_PROVENANCE,
  version: NARRATIVE_DEPTH_VERSION,
  note: "Original authored starting vocabulary of common narrative verbs with standard irregular past and participle spellings; a writer-extensible list, not a dictionary.",
};

/**
 * Irregular verbs: base -> [past, participle]. Where the past and
 * the base share a spelling ("read", "put", "set") the form is
 * reported as ambiguous unless the subject settles it.
 */
export const IRREGULAR_VERBS: Readonly<Record<string, readonly [string, string]>> = {
  arise: ["arose", "arisen"], awake: ["awoke", "awoken"],
  bear: ["bore", "borne"], beat: ["beat", "beaten"],
  become: ["became", "become"], begin: ["began", "begun"],
  behold: ["beheld", "beheld"], bend: ["bent", "bent"],
  bet: ["bet", "bet"], bid: ["bid", "bid"],
  bind: ["bound", "bound"], bite: ["bit", "bitten"],
  bleed: ["bled", "bled"], blow: ["blew", "blown"],
  break: ["broke", "broken"], breed: ["bred", "bred"],
  bring: ["brought", "brought"], broadcast: ["broadcast", "broadcast"],
  build: ["built", "built"], burn: ["burnt", "burnt"],
  burst: ["burst", "burst"], buy: ["bought", "bought"],
  cast: ["cast", "cast"], catch: ["caught", "caught"],
  choose: ["chose", "chosen"], cling: ["clung", "clung"],
  clothe: ["clad", "clad"], come: ["came", "come"],
  cost: ["cost", "cost"], creep: ["crept", "crept"],
  cut: ["cut", "cut"], deal: ["dealt", "dealt"],
  dig: ["dug", "dug"], draw: ["drew", "drawn"],
  dream: ["dreamt", "dreamt"], drink: ["drank", "drunk"],
  drive: ["drove", "driven"], dwell: ["dwelt", "dwelt"],
  eat: ["ate", "eaten"], fall: ["fell", "fallen"],
  feed: ["fed", "fed"], feel: ["felt", "felt"],
  fight: ["fought", "fought"], find: ["found", "found"],
  flee: ["fled", "fled"], fly: ["flew", "flown"],
  forbid: ["forbade", "forbidden"], forget: ["forgot", "forgotten"],
  forgive: ["forgave", "forgiven"], foresee: ["foresaw", "foreseen"],
  forsake: ["forsook", "forsaken"], freeze: ["froze", "frozen"],
  get: ["got", "gotten"], give: ["gave", "given"],
  go: ["went", "gone"], grind: ["ground", "ground"],
  grow: ["grew", "grown"], hang: ["hung", "hung"],
  hear: ["heard", "heard"], hide: ["hid", "hidden"],
  hit: ["hit", "hit"], hold: ["held", "held"],
  hurt: ["hurt", "hurt"], keep: ["kept", "kept"],
  kneel: ["knelt", "knelt"], know: ["knew", "known"],
  lay: ["laid", "laid"], lead: ["led", "led"],
  lean: ["leant", "leant"], leap: ["leapt", "leapt"],
  learn: ["learnt", "learnt"], leave: ["left", "left"],
  lend: ["lent", "lent"], let: ["let", "let"],
  lie: ["lay", "lain"], light: ["lit", "lit"],
  lose: ["lost", "lost"], make: ["made", "made"],
  mean: ["meant", "meant"], meet: ["met", "met"],
  overcome: ["overcame", "overcome"], pay: ["paid", "paid"],
  put: ["put", "put"], read: ["read", "read"],
  ride: ["rode", "ridden"], ring: ["rang", "rung"],
  rise: ["rose", "risen"], run: ["ran", "run"],
  say: ["said", "said"], see: ["saw", "seen"],
  seek: ["sought", "sought"], sell: ["sold", "sold"],
  send: ["sent", "sent"], set: ["set", "set"],
  sew: ["sewed", "sewn"], shake: ["shook", "shaken"],
  shine: ["shone", "shone"], shoot: ["shot", "shot"],
  show: ["showed", "shown"], shrink: ["shrank", "shrunk"],
  shut: ["shut", "shut"], sing: ["sang", "sung"],
  sink: ["sank", "sunk"], sit: ["sat", "sat"],
  slay: ["slew", "slain"], sleep: ["slept", "slept"],
  slide: ["slid", "slid"], smell: ["smelt", "smelt"],
  speak: ["spoke", "spoken"], speed: ["sped", "sped"],
  spell: ["spelt", "spelt"], spend: ["spent", "spent"],
  spill: ["spilt", "spilt"], spin: ["spun", "spun"],
  spit: ["spat", "spat"], split: ["split", "split"],
  spoil: ["spoilt", "spoilt"], spread: ["spread", "spread"],
  spring: ["sprang", "sprung"], stand: ["stood", "stood"],
  steal: ["stole", "stolen"], stick: ["stuck", "stuck"],
  sting: ["stung", "stung"], stink: ["stank", "stunk"],
  stride: ["strode", "stridden"], strike: ["struck", "struck"],
  strive: ["strove", "striven"], swear: ["swore", "sworn"],
  sweep: ["swept", "swept"], swim: ["swam", "swum"],
  swing: ["swung", "swung"], take: ["took", "taken"],
  teach: ["taught", "taught"], tear: ["tore", "torn"],
  tell: ["told", "told"], think: ["thought", "thought"],
  throw: ["threw", "thrown"], tread: ["trod", "trodden"],
  undergo: ["underwent", "undergone"],
  understand: ["understood", "understood"],
  wake: ["woke", "woken"], wear: ["wore", "worn"],
  weave: ["wove", "woven"], weep: ["wept", "wept"],
  win: ["won", "won"], wind: ["wound", "wound"],
  withdraw: ["withdrew", "withdrawn"], write: ["wrote", "written"],
  wring: ["wrung", "wrung"],
  // Regular in shape, but the doubled consonant is not predictable
  // from the monosyllable rule below.
  admit: ["admitted", "admitted"], compel: ["compelled", "compelled"],
  control: ["controlled", "controlled"], occur: ["occurred", "occurred"],
  prefer: ["preferred", "preferred"], regret: ["regretted", "regretted"],
};

/** Common narrative verbs with regular -ed / -ing / -s forms. */
export const REGULAR_VERBS: readonly string[] = [
  "accept", "add", "agree", "allow", "answer", "appear", "arrive", "ask",
  "avoid", "believe", "belong", "breathe", "brush", "bury", "call",
  "carry", "change", "chase", "check", "climb", "close", "collect",
  "continue", "cook", "count", "cover", "cross", "cry", "dance",
  "decide", "declare", "depend", "describe", "deserve", "die", "discover", "dread",
  "discuss", "dress", "drop", "dry", "earn", "empty", "end", "enjoy",
  "enter", "escape", "examine", "exist", "expect", "explain", "face",
  "fail", "fear", "fill", "finish", "fix", "follow", "force", "gather",
  "gaze", "glance", "guess", "happen", "hate", "help", "hope", "hurry",
  "imagine", "include", "intend", "invite", "join", "jump", "kick",
  "kill", "kiss", "knock", "laugh", "like", "listen", "live", "lock",
  "long", "look", "love", "manage", "marry", "matter", "measure",
  "mention", "miss", "move", "murmur", "mutter", "need", "nod",
  "notice", "offer", "open", "order", "own", "pack", "paint", "pass",
  "pause", "pick", "place", "plan", "play", "point", "practice",
  "pray", "prepare", "press", "pretend", "prevent", "promise", "prove",
  "pull", "push", "raise", "reach", "realize", "receive", "recognize",
  "refuse", "remain", "remember", "remind", "repeat", "reply", "report",
  "rest", "return", "roll", "rub", "rush", "save", "search", "seem",
  "serve", "settle", "share", "shout", "sigh", "sign", "smile",
  "smoke", "snow", "sort", "sound", "stare", "start", "stay", "step",
  "stop", "study", "suffer", "suggest", "suppose", "surprise", "survive",
  "suspect", "talk", "taste", "thank", "tie", "touch", "train",
  "travel", "treat", "try", "turn", "use", "visit", "wait", "walk",
  "wander", "want", "warn", "wash", "watch", "wave", "whisper",
  "wonder", "work", "worry", "wound", "wrap", "yell",
  // Speech, perception, and stance verbs the readings lean on.
  "exclaim", "remark", "scream", "sense", "wish",
];

export type VerbFormKind =
  | "base"
  | "third-singular"
  | "past"
  | "participle"
  | "ing"
  | "base-or-past";

export interface VerbFormReading {
  base: string;
  form: VerbFormKind;
}

function vowelGroups(word: string): number {
  return (word.match(/[aeiouy]+/g) ?? []).length;
}

function doublesFinalConsonant(base: string): boolean {
  if (vowelGroups(base) !== 1) return false;
  const match = base.match(/[^aeiou]([aeiou])([^aeiouwxy])$/);
  return match !== null;
}

function thirdSingular(base: string): string {
  if (/(s|x|z|ch|sh|o)$/.test(base)) return `${base}es`;
  if (/[^aeiou]y$/.test(base)) return `${base.slice(0, -1)}ies`;
  return `${base}s`;
}

function regularPast(base: string): string {
  if (base.endsWith("e")) return `${base}d`;
  if (/[^aeiou]y$/.test(base)) return `${base.slice(0, -1)}ied`;
  if (doublesFinalConsonant(base)) return `${base}${base.slice(-1)}ed`;
  return `${base}ed`;
}

function ingForm(base: string): string {
  if (/ie$/.test(base)) return `${base.slice(0, -2)}ying`;
  if (base.endsWith("e") && !/(ee|ye|oe)$/.test(base) && base.length > 2) {
    return `${base.slice(0, -1)}ing`;
  }
  if (doublesFinalConsonant(base)) return `${base}${base.slice(-1)}ing`;
  return `${base}ing`;
}

export interface VerbForms {
  base: string;
  thirdSingular: string;
  past: string;
  participle: string;
  ing: string;
  /** Past spelled exactly like the base ("read", "put"). */
  pastSharesBaseSpelling: boolean;
}

/** The forms this module expects for a lexicon or writer-added verb. */
export function verbFormsOf(baseWord: string): VerbForms {
  const base = normalizeNarrativeWord(baseWord);
  const irregular = IRREGULAR_VERBS[base];
  const past = irregular ? irregular[0] : regularPast(base);
  const participle = irregular ? irregular[1] : regularPast(base);
  return {
    base,
    thirdSingular: thirdSingular(base),
    past,
    participle,
    ing: ingForm(base),
    pastSharesBaseSpelling: past === base,
  };
}

/** Extra accepted spellings: form -> reading. */
const EXTRA_FORMS: Readonly<Record<string, VerbFormReading>> = {
  got: { base: "get", form: "participle" },
  burned: { base: "burn", form: "past" },
  dreamed: { base: "dream", form: "past" },
  learned: { base: "learn", form: "past" },
  hanged: { base: "hang", form: "past" },
  shined: { base: "shine", form: "past" },
  showed: { base: "show", form: "participle" },
  proven: { base: "prove", form: "participle" },
  woken: { base: "wake", form: "past" },
};

/* ------------------------------------------------------------------ */
/* Interiority, speech, and temporal-marker catalogs                   */
/* ------------------------------------------------------------------ */

export type InteriorityKind = "cognition" | "emotion" | "perception" | "volition";

/** Head verbs that report inner access, by kind. */
export const INTERIORITY_VERBS: Readonly<Record<string, InteriorityKind>> = {
  think: "cognition", know: "cognition", wonder: "cognition",
  remember: "cognition", forget: "cognition", believe: "cognition",
  realize: "cognition", recognize: "cognition", understand: "cognition",
  suppose: "cognition", guess: "cognition", imagine: "cognition",
  suspect: "cognition", decide: "cognition", dream: "cognition",
  mean: "cognition",
  feel: "emotion", fear: "emotion", hope: "emotion", love: "emotion",
  hate: "emotion", like: "emotion", prefer: "emotion", dread: "emotion",
  long: "emotion", miss: "emotion", enjoy: "emotion", suffer: "emotion",
  notice: "perception", see: "perception", hear: "perception",
  smell: "perception", taste: "perception", sense: "perception",
  seem: "perception", appear: "perception", watch: "perception",
  listen: "perception",
  want: "volition", wish: "volition", intend: "volition",
  need: "volition", try: "volition", refuse: "volition",
};

/** Head verbs that attribute speech in the narration. */
export const SPEECH_VERBS: readonly string[] = [
  "say", "ask", "answer", "reply", "whisper", "shout", "murmur",
  "mutter", "exclaim", "declare", "remark", "add", "call", "scream",
  "cry", "laugh", "sigh", "yell", "tell", "warn", "promise",
  "continue", "begin", "repeat", "breathe",
];

export type TemporalMarkerKind =
  | "proximal"
  | "distal"
  | "sequence"
  | "frequency-or-duration";

export interface TemporalMarker {
  phrase: string;
  kind: TemporalMarkerKind;
  provenance: Provenance;
}

export const TEMPORAL_MARKER_PROVENANCE: Provenance = {
  ...ORIGINAL_PROVENANCE,
  version: NARRATIVE_DEPTH_VERSION,
  note: "Original authored list of standard English deictic and sequencing phrases; matches are candidates, since several markers also do ordinary work.",
};

function marker(phrase: string, kind: TemporalMarkerKind): TemporalMarker {
  return { phrase, kind, provenance: TEMPORAL_MARKER_PROVENANCE };
}

export const TEMPORAL_MARKERS: readonly TemporalMarker[] = [
  marker("now", "proximal"), marker("today", "proximal"),
  marker("tonight", "proximal"), marker("tomorrow", "proximal"),
  marker("here", "proximal"), marker("this morning", "proximal"),
  marker("this afternoon", "proximal"), marker("this evening", "proximal"),
  marker("this week", "proximal"), marker("this year", "proximal"),
  marker("at present", "proximal"), marker("currently", "proximal"),
  marker("nowadays", "proximal"), marker("these days", "proximal"),
  marker("yesterday", "distal"), marker("last night", "distal"),
  marker("last week", "distal"), marker("last year", "distal"),
  marker("there", "distal"), marker("that day", "distal"),
  marker("that morning", "distal"), marker("that night", "distal"),
  marker("long ago", "distal"), marker("years ago", "distal"),
  marker("in those days", "distal"), marker("back then", "distal"),
  marker("once upon a time", "distal"),
  marker("then", "sequence"), marker("later", "sequence"),
  marker("afterwards", "sequence"), marker("afterward", "sequence"),
  marker("before", "sequence"), marker("after", "sequence"),
  marker("meanwhile", "sequence"), marker("suddenly", "sequence"),
  marker("finally", "sequence"), marker("first", "sequence"),
  marker("next", "sequence"), marker("soon", "sequence"),
  marker("already", "sequence"), marker("still", "sequence"),
  marker("again", "sequence"), marker("once", "sequence"),
  marker("when", "sequence"), marker("while", "sequence"),
  marker("until", "sequence"), marker("since", "sequence"),
  marker("eventually", "sequence"), marker("immediately", "sequence"),
  marker("at last", "sequence"), marker("in the end", "sequence"),
  marker("the next day", "sequence"), marker("the next morning", "sequence"),
  marker("years later", "sequence"), marker("moments later", "sequence"),
  marker("a moment later", "sequence"), marker("just then", "sequence"),
  marker("by then", "sequence"), marker("from then on", "sequence"),
  marker("ever since", "sequence"), marker("at first", "sequence"),
  marker("in time", "sequence"),
  marker("always", "frequency-or-duration"),
  marker("never", "frequency-or-duration"),
  marker("often", "frequency-or-duration"),
  marker("sometimes", "frequency-or-duration"),
  marker("rarely", "frequency-or-duration"),
  marker("every day", "frequency-or-duration"),
  marker("each day", "frequency-or-duration"),
  marker("every night", "frequency-or-duration"),
  marker("all day", "frequency-or-duration"),
  marker("all night", "frequency-or-duration"),
  marker("for years", "frequency-or-duration"),
  marker("for a moment", "frequency-or-duration"),
  marker("for a while", "frequency-or-duration"),
  marker("briefly", "frequency-or-duration"),
  marker("forever", "frequency-or-duration"),
  marker("daily", "frequency-or-duration"),
  marker("nightly", "frequency-or-duration"),
];

/** Phrases where the narration steps forward and addresses its reader. */
export const NARRATOR_INTRUSION_PHRASES: readonly string[] = [
  "dear reader", "gentle reader", "as we shall see", "as we saw",
  "we shall see", "let us", "you see", "mark this", "remember this",
];

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

export interface NarrativeDepthLineInput {
  text: string;
  /** Speaker/voice label as the writer assigned it. */
  voice?: string;
  /** Section label as written, e.g. "Chapter 2", "Verse 1". */
  section?: string;
  /** Stanza the line belongs to, when the caller tracks it. */
  stanzaIndex?: number;
}

export interface NarrativeDepthInput {
  lines: readonly (string | NarrativeDepthLineInput)[];
  /**
   * Writer-added verb base forms for this reading only, e.g.
   * ["glimmer", "unspool"]. Regular forms are generated; a verb
   * whose past is irregular can be added with its forms instead
   * through `additionalVerbForms`.
   */
  additionalVerbs?: readonly string[];
  /** Writer-added irregular forms: base -> [past, participle]. */
  additionalVerbForms?: Readonly<Record<string, readonly [string, string]>>;
  /**
   * Words to leave out of every lexicon for this reading — for a
   * word the writer uses in a sense the lexicon does not mean.
   */
  excludedWords?: readonly string[];
  /**
   * The narration person the writer is aiming at, when they have
   * declared one. The comparison is descriptive: lines whose
   * leading narration person matches, lines whose leading reading
   * is another person, and lines with no single leading reading.
   */
  declaredNarrationPerson?: PersonGroup;
  /** The governing narration tense the writer is aiming at. */
  declaredNarrationTense?: "present" | "past";
}

/** Lines as an input object, a bare line list, or one text block. */
export type NarrativeDepthTextInput =
  | string
  | readonly string[]
  | NarrativeDepthInput;

/* ------------------------------------------------------------------ */
/* Parsing: lines, dialogue spans, tokens, contractions                */
/* ------------------------------------------------------------------ */

interface ParsedLine {
  index: number;
  text: string;
  section: string | null;
  speakerVoice: string | null;
  stanzaIndex: number | null;
  written: boolean;
  /** Line opens with an em dash: dash-dialogue convention. */
  dashDialogue: boolean;
  hasQuestion: boolean;
  hasExclamation: boolean;
  /** A question/exclamation mark outside quoted dialogue. */
  narrationQuestion: boolean;
  narrationExclamation: boolean;
}

interface Token {
  /** Normalized word (lowercase, curly apostrophes folded). */
  word: string;
  /** Spelling as written. */
  surface: string;
  lineIndex: number;
  /** Position among the line's written words. */
  tokenIndex: number;
  inDialogue: boolean;
  /** Capitalized mid-line: a name candidate. */
  capitalized: boolean;
}

interface ParsedInput {
  lines: ParsedLine[];
  tokensByLine: Token[][];
  /** Contractions expanded: "I'm" -> i, am. Same line grouping. */
  analysisByLine: Token[][];
  wordCount: number;
  dialogueWordCount: number;
  unclosedQuote: boolean;
  formMap: ReadonlyMap<string, VerbFormReading[]>;
  excluded: ReadonlySet<string>;
  declaredNarrationPerson: PersonGroup | null;
  declaredNarrationTense: "present" | "past" | null;
}

const CONTRACTION_EXPANSIONS: Readonly<Record<string, readonly string[]>> = {
  "i'm": ["i", "am"], "you're": ["you", "are"], "we're": ["we", "are"],
  "they're": ["they", "are"], "he's": ["he", "is/has"],
  "she's": ["she", "is/has"], "it's": ["it", "is/has"],
  "that's": ["that", "is/has"], "there's": ["there", "is/has"],
  "what's": ["what", "is/has"], "who's": ["who", "is/has"],
  "i've": ["i", "have"], "you've": ["you", "have"],
  "we've": ["we", "have"], "they've": ["they", "have"],
  "i'd": ["i", "would/had"], "you'd": ["you", "would/had"],
  "we'd": ["we", "would/had"], "they'd": ["they", "would/had"],
  "he'd": ["he", "would/had"], "she'd": ["she", "would/had"],
  "it'd": ["it", "would/had"],
  "i'll": ["i", "will"], "you'll": ["you", "will"],
  "we'll": ["we", "will"], "they'll": ["they", "will"],
  "he'll": ["he", "will"], "she'll": ["she", "will"],
  "it'll": ["it", "will"], "that'll": ["that", "will"],
  "let's": ["let", "us"],
  "don't": ["do", "not"], "doesn't": ["does", "not"],
  "didn't": ["did", "not"], "isn't": ["is", "not"],
  "aren't": ["are", "not"], "wasn't": ["was", "not"],
  "weren't": ["were", "not"], "haven't": ["have", "not"],
  "hasn't": ["has", "not"], "hadn't": ["had", "not"],
  "won't": ["will", "not"], "can't": ["can", "not"],
  "couldn't": ["could", "not"], "shouldn't": ["should", "not"],
  "wouldn't": ["would", "not"], "mustn't": ["must", "not"],
  "shan't": ["shall", "not"], "ain't": ["ain't", "not"],
  "cannot": ["can", "not"],
};

function buildFormMap(input: NarrativeDepthInput): Map<string, VerbFormReading[]> {
  const map = new Map<string, VerbFormReading[]>();
  const add = (form: string, base: string, kind: VerbFormKind) => {
    if (!form) return;
    const list = map.get(form) ?? [];
    if (!list.some((r) => r.base === base && r.form === kind)) {
      list.push({ base, form: kind });
    }
    map.set(form, list);
  };
  const addVerb = (base: string, past: string, participle: string) => {
    const forms = verbFormsOf(base);
    if (past === base) {
      add(base, base, "base-or-past");
    } else {
      add(base, base, "base");
      add(past, base, "past");
    }
    if (participle !== past && participle !== base) {
      add(participle, base, "participle");
    } else if (participle === base && past !== base) {
      // "come / came / come": the base spelling doubles as participle.
      add(base, base, "participle");
    }
    add(forms.thirdSingular, base, "third-singular");
    add(forms.ing, base, "ing");
  };
  for (const base of new Set(REGULAR_VERBS)) {
    const forms = verbFormsOf(base);
    addVerb(base, forms.past, forms.participle);
  }
  for (const [base, [past, participle]] of Object.entries(IRREGULAR_VERBS)) {
    addVerb(base, past, participle);
  }
  for (const [form, reading] of Object.entries(EXTRA_FORMS)) {
    add(form, reading.base, reading.form);
  }
  for (const raw of input.additionalVerbs ?? []) {
    const base = normalizeNarrativeWord(raw);
    if (!base) continue;
    const forms = verbFormsOf(base);
    addVerb(base, forms.past, forms.participle);
  }
  for (const [rawBase, [rawPast, rawParticiple]] of Object.entries(
    input.additionalVerbForms ?? {},
  )) {
    const base = normalizeNarrativeWord(rawBase);
    if (!base) continue;
    addVerb(
      base,
      normalizeNarrativeWord(rawPast),
      normalizeNarrativeWord(rawParticiple),
    );
  }
  return map;
}

function normalizeInput(input: NarrativeDepthTextInput): NarrativeDepthInput {
  if (typeof input === "string") return { lines: input.split("\n") };
  if (!("lines" in input)) return { lines: input };
  return input;
}

function parseInput(rawInput: NarrativeDepthTextInput): ParsedInput {
  const input = normalizeInput(rawInput);
  const excluded = new Set(
    (input.excludedWords ?? []).map((w) => normalizeNarrativeWord(w)),
  );
  const lines: ParsedLine[] = [];
  const tokensByLine: Token[][] = [];
  const analysisByLine: Token[][] = [];
  let wordCount = 0;
  let dialogueWordCount = 0;
  // Quote state carried across lines: a speech may run over a break.
  let quote: "double" | "single" | null = null;

  input.lines.forEach((rawLine, index) => {
    const entry: NarrativeDepthLineInput =
      typeof rawLine === "string" ? { text: rawLine } : rawLine;
    const text = entry.text ?? "";
    const dashDialogue = /^\s*[—–]\s*\S/.test(text) && quote === null;
    const tokens: Token[] = [];
    let narrationQuestion = false;
    let narrationExclamation = false;
    // Walk the line once, tracking quote spans and word positions.
    const wordPattern = /[A-Za-zÀ-ÖØ-öø-ÿ]+(?:['’][A-Za-zÀ-ÖØ-öø-ÿ]+)*/g;
    let cursor = 0;
    let match: RegExpExecArray | null;
    const scanPunctuation = (segment: string, inDialogue: boolean) => {
      if (inDialogue) return;
      if (segment.includes("?")) narrationQuestion = true;
      if (segment.includes("!")) narrationExclamation = true;
    };
    while ((match = wordPattern.exec(text)) !== null) {
      // Quote marks and punctuation between the previous word and this one.
      const between = text.slice(cursor, match.index);
      for (const ch of between) {
        if (ch === "“") quote = "double";
        else if (ch === "”") { if (quote === "double") quote = null; }
        else if (ch === '"') quote = quote === "double" ? null : "double";
        else if (ch === "‘") { if (quote === null) quote = "single"; }
        else if (ch === "’") { if (quote === "single") quote = null; }
      }
      scanPunctuation(between, quote !== null || dashDialogue);
      const surface = match[0];
      const inDialogue = quote !== null || dashDialogue;
      tokens.push({
        word: surface.toLowerCase().replace(/’/g, "'"),
        surface,
        lineIndex: index,
        tokenIndex: tokens.length,
        inDialogue,
        capitalized:
          tokens.length > 0 && /^[A-ZÀ-ÖØ-Þ]/.test(surface),
      });
      cursor = match.index + surface.length;
    }
    const tail = text.slice(cursor);
    for (const ch of tail) {
      if (ch === "“") quote = "double";
      else if (ch === "”") { if (quote === "double") quote = null; }
      else if (ch === '"') quote = quote === "double" ? null : "double";
      else if (ch === "‘") { if (quote === null) quote = "single"; }
      else if (ch === "’") { if (quote === "single") quote = null; }
    }
    scanPunctuation(tail, quote !== null || dashDialogue);

    wordCount += tokens.length;
    dialogueWordCount += tokens.filter((t) => t.inDialogue).length;
    tokensByLine.push(tokens);
    const analysis: Token[] = [];
    for (const token of tokens) {
      const expansion = CONTRACTION_EXPANSIONS[token.word];
      if (expansion) {
        for (const word of expansion) {
          analysis.push({ ...token, word });
        }
      } else if (token.word.endsWith("'s") && !PRONOUN_BY_WORD.has(token.word)) {
        // Possessive 's on a name or noun: the stem is the word.
        analysis.push({ ...token, word: token.word.slice(0, -2) });
      } else {
        analysis.push(token);
      }
    }
    analysisByLine.push(analysis);
    lines.push({
      index,
      text,
      section: entry.section?.trim() ? entry.section.trim() : null,
      speakerVoice: entry.voice?.trim() ? entry.voice.trim() : null,
      stanzaIndex: entry.stanzaIndex ?? null,
      written: tokens.length > 0,
      dashDialogue,
      hasQuestion: text.includes("?"),
      hasExclamation: text.includes("!"),
      narrationQuestion,
      narrationExclamation,
    });
  });

  return {
    lines,
    tokensByLine,
    analysisByLine,
    wordCount,
    dialogueWordCount,
    unclosedQuote: quote !== null,
    formMap: buildFormMap(input),
    excluded,
    declaredNarrationPerson: input.declaredNarrationPerson ?? null,
    declaredNarrationTense: input.declaredNarrationTense ?? null,
  };
}

function share(part: number, whole: number): number {
  return whole === 0 ? 0 : part / whole;
}

function plural(count: number, singular: string, pluralForm?: string): string {
  return count === 1 ? singular : (pluralForm ?? `${singular}s`);
}

/** Counts sorted by count desc, then by the canonical key order. */
function sortedCounts<K extends string>(
  counts: ReadonlyMap<K, number>,
  canonical: readonly K[],
): { key: K; count: number }[] {
  return [...counts.entries()]
    .filter(([, count]) => count > 0)
    .map(([key, count]) => ({ key, count }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        canonical.indexOf(a.key) - canonical.indexOf(b.key),
    );
}

/** Keys tied for the highest count, in canonical order; [] when empty. */
function leadingKeys<K extends string>(
  counts: ReadonlyMap<K, number>,
  canonical: readonly K[],
): K[] {
  let best = 0;
  for (const count of counts.values()) best = Math.max(best, count);
  if (best === 0) return [];
  return canonical.filter((key) => counts.get(key) === best);
}

/* ------------------------------------------------------------------ */
/* Person reading                                                      */
/* ------------------------------------------------------------------ */

export interface PronounOccurrence {
  word: string;
  lineIndex: number;
  tokenIndex: number;
  person: PersonId;
  group: PersonGroup;
  role: PronounRole;
  number: PronounEntry["number"];
  inDialogue: boolean;
  section: string | null;
  speakerVoice: string | null;
}

export interface PersonCount {
  person: PersonId;
  count: number;
  /** Share of the pronouns in the same stream. */
  share: number;
}

export interface PersonGroupCount {
  group: PersonGroup;
  count: number;
  share: number;
}

export interface RoleCount {
  role: PronounRole;
  count: number;
}

export interface PersonStreamResult {
  pronounCount: number;
  /** Pronouns per 100 written words in this stream. */
  pronounsPer100Words: number;
  persons: PersonCount[];
  groups: PersonGroupCount[];
  roles: RoleCount[];
  /**
   * Groups tied for the highest unambiguous subject-pronoun count;
   * where no subject pronouns appear, read from all pronouns.
   */
  leadingSubjectGroups: PersonGroup[];
  subjectPronounCount: number;
}

export interface PersonLineProfile {
  lineIndex: number;
  narrationGroups: PersonGroupCount[];
  dialogueGroups: PersonGroupCount[];
  /** Leading narration person groups for the line; [] when none. */
  narrationLeadingGroups: PersonGroup[];
  dialogueLeadingGroups: PersonGroup[];
}

export interface PointOfViewResult {
  writtenLineCount: number;
  wordCount: number;
  narrationWordCount: number;
  dialogueWordCount: number;
  /** Share of written words inside quoted or dash dialogue. */
  dialogueShare: number;
  occurrences: PronounOccurrence[];
  narration: PersonStreamResult;
  dialogue: PersonStreamResult;
  combined: PersonStreamResult;
  lines: PersonLineProfile[];
  /** Written lines whose narration leads with each group (ties in each). */
  narrationLeadingLineCounts: PersonGroupCount[];
  notes: readonly string[];
}

const PERSON_IDS: readonly PersonId[] = [
  "first-singular", "first-plural", "second", "third-masculine",
  "third-feminine", "third-neuter", "third-plural", "indefinite",
];

const PRONOUN_ROLES: readonly PronounRole[] = [
  "subject", "object", "possessive", "reflexive",
  "subject-or-object", "object-or-possessive",
];

function readPronouns(parsed: ParsedInput): PronounOccurrence[] {
  const occurrences: PronounOccurrence[] = [];
  parsed.analysisByLine.forEach((tokens, lineIndex) => {
    const line = parsed.lines[lineIndex];
    for (const token of tokens) {
      if (parsed.excluded.has(token.word)) continue;
      const entry = PRONOUN_BY_WORD.get(token.word);
      if (!entry) continue;
      occurrences.push({
        word: token.word,
        lineIndex,
        tokenIndex: token.tokenIndex,
        person: entry.person,
        group: entry.group,
        role: entry.role,
        number: entry.number,
        inDialogue: token.inDialogue,
        section: line.section,
        speakerVoice: line.speakerVoice,
      });
    }
  });
  return occurrences;
}

/**
 * Unambiguous subject role only. "You" and "it" share one spelling
 * for subject and object, so they join the leading-person reading
 * through the all-pronouns fallback rather than the subject pool,
 * where an object "it" would otherwise pose as a teller.
 */
function isSubjectRole(role: PronounRole): boolean {
  return role === "subject";
}

function personStream(
  occurrences: readonly PronounOccurrence[],
  streamWordCount: number,
): PersonStreamResult {
  const personCounts = new Map<PersonId, number>();
  const groupCounts = new Map<PersonGroup, number>();
  const roleCounts = new Map<PronounRole, number>();
  const subjectGroupCounts = new Map<PersonGroup, number>();
  let subjectPronounCount = 0;
  for (const occurrence of occurrences) {
    personCounts.set(occurrence.person, (personCounts.get(occurrence.person) ?? 0) + 1);
    groupCounts.set(occurrence.group, (groupCounts.get(occurrence.group) ?? 0) + 1);
    roleCounts.set(occurrence.role, (roleCounts.get(occurrence.role) ?? 0) + 1);
    if (isSubjectRole(occurrence.role)) {
      subjectPronounCount += 1;
      subjectGroupCounts.set(
        occurrence.group,
        (subjectGroupCounts.get(occurrence.group) ?? 0) + 1,
      );
    }
  }
  const total = occurrences.length;
  return {
    pronounCount: total,
    pronounsPer100Words: share(total * 100, streamWordCount),
    persons: sortedCounts(personCounts, PERSON_IDS).map(({ key, count }) => ({
      person: key,
      count,
      share: share(count, total),
    })),
    groups: sortedCounts(groupCounts, PERSON_GROUPS).map(({ key, count }) => ({
      group: key,
      count,
      share: share(count, total),
    })),
    roles: sortedCounts(roleCounts, PRONOUN_ROLES).map(({ key, count }) => ({
      role: key,
      count,
    })),
    leadingSubjectGroups:
      subjectPronounCount > 0
        ? leadingKeys(subjectGroupCounts, PERSON_GROUPS)
        : leadingKeys(groupCounts, PERSON_GROUPS),
    subjectPronounCount,
  };
}

/**
 * Leading person groups for one stream of one line: read from
 * unambiguous subject pronouns where any appear, else from all
 * pronouns (which is where "you" and "it" are counted).
 */
function lineLeadingGroups(
  occurrences: readonly PronounOccurrence[],
): PersonGroup[] {
  const subjects = occurrences.filter((o) => isSubjectRole(o.role));
  const pool = subjects.length > 0 ? subjects : occurrences;
  const counts = new Map<PersonGroup, number>();
  for (const occurrence of pool) {
    counts.set(occurrence.group, (counts.get(occurrence.group) ?? 0) + 1);
  }
  return leadingKeys(counts, PERSON_GROUPS);
}

function groupCountsOf(
  occurrences: readonly PronounOccurrence[],
): PersonGroupCount[] {
  const counts = new Map<PersonGroup, number>();
  for (const occurrence of occurrences) {
    counts.set(occurrence.group, (counts.get(occurrence.group) ?? 0) + 1);
  }
  return sortedCounts(counts, PERSON_GROUPS).map(({ key, count }) => ({
    group: key,
    count,
    share: share(count, occurrences.length),
  }));
}

function groupByLine<T extends { lineIndex: number }>(
  items: readonly T[],
): Map<number, T[]> {
  const grouped = new Map<number, T[]>();
  for (const item of items) {
    const list = grouped.get(item.lineIndex) ?? [];
    list.push(item);
    grouped.set(item.lineIndex, list);
  }
  return grouped;
}

function pointOfView(parsed: ParsedInput): PointOfViewResult {
  const occurrences = readPronouns(parsed);
  const narrationOccurrences = occurrences.filter((o) => !o.inDialogue);
  const dialogueOccurrences = occurrences.filter((o) => o.inDialogue);
  const narrationWordCount = parsed.wordCount - parsed.dialogueWordCount;
  const lines: PersonLineProfile[] = [];
  const leadingLineCounts = new Map<PersonGroup, number>();
  const occurrencesByLine = groupByLine(occurrences);
  for (const line of parsed.lines) {
    if (!line.written) continue;
    const inLine = occurrencesByLine.get(line.index) ?? [];
    const narrationInLine = inLine.filter((o) => !o.inDialogue);
    const dialogueInLine = inLine.filter((o) => o.inDialogue);
    const narrationLeadingGroups = lineLeadingGroups(narrationInLine);
    for (const group of narrationLeadingGroups) {
      leadingLineCounts.set(group, (leadingLineCounts.get(group) ?? 0) + 1);
    }
    lines.push({
      lineIndex: line.index,
      narrationGroups: groupCountsOf(narrationInLine),
      dialogueGroups: groupCountsOf(dialogueInLine),
      narrationLeadingGroups,
      dialogueLeadingGroups: lineLeadingGroups(dialogueInLine),
    });
  }
  const notes: string[] = [];
  if (parsed.wordCount === 0) {
    notes.push("No written lines yet, so no pronouns were read.");
  } else {
    if (narrationOccurrences.length === 0) {
      notes.push(
        "No narration pronouns were read; a narration carried by names and noun subjects leaves no pronoun trace here.",
      );
    }
    if (dialogueOccurrences.length > 0) {
      notes.push(
        "Dialogue pronouns are counted apart from narration pronouns, so a character saying \"I\" does not read as first-person narration.",
      );
    }
    if (narrationOccurrences.some((o) => o.group === "second")) {
      notes.push(
        "Second person in the narration may be direct address, a generic \"you\", or a character addressed by the teller; the counts record the spelling, not the referent.",
      );
    }
    if (narrationOccurrences.some((o) => o.word === "they" || o.word === "them")) {
      notes.push(
        "They-forms are counted as written, singular or plural; the module does not guess who they point at.",
      );
    }
  }
  if (parsed.unclosedQuote) {
    notes.push(
      "A quotation mark is left unclosed, so everything after it reads as dialogue until a closing quote appears.",
    );
  }
  const writtenLineCount = parsed.lines.filter((l) => l.written).length;
  return {
    writtenLineCount,
    wordCount: parsed.wordCount,
    narrationWordCount,
    dialogueWordCount: parsed.dialogueWordCount,
    dialogueShare: share(parsed.dialogueWordCount, parsed.wordCount),
    occurrences,
    narration: personStream(narrationOccurrences, narrationWordCount),
    dialogue: personStream(dialogueOccurrences, parsed.dialogueWordCount),
    combined: personStream(occurrences, parsed.wordCount),
    lines,
    narrationLeadingLineCounts: sortedCounts(
      leadingLineCounts,
      PERSON_GROUPS,
    ).map(({ key, count }) => ({
      group: key,
      count,
      share: share(count, writtenLineCount),
    })),
    notes,
  };
}

/** Person and point-of-view reading, narration and dialogue apart. */
export function analyzePointOfView(
  input: NarrativeDepthTextInput,
): PointOfViewResult {
  return pointOfView(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Tense and aspect reading                                            */
/* ------------------------------------------------------------------ */

export type TenseCategory =
  | "present"
  | "past"
  | "future"
  | "conditional"
  | "modal"
  | "imperative"
  | "nonfinite"
  | "ambiguous";

export const TENSE_CATEGORIES: readonly TenseCategory[] = [
  "present", "past", "future", "conditional", "modal",
  "imperative", "nonfinite", "ambiguous",
];

export type Aspect =
  | "simple"
  | "progressive"
  | "perfect"
  | "perfect-progressive"
  | "ambiguous";

export type GrammaticalVoice = "active" | "passive" | "copular" | "unknown";

export interface VerbPhrase {
  /** The phrase as written (contractions kept as one word). */
  text: string;
  /** Head verb in base form, as the lexicon lists it. */
  headWord: string;
  lineIndex: number;
  tokenIndex: number;
  endTokenIndex: number;
  category: TenseCategory;
  aspect: Aspect;
  voice: GrammaticalVoice;
  /** Carries a tense reading (present/past/future/conditional/modal). */
  finite: boolean;
  negated: boolean;
  inDialogue: boolean;
  /** Auxiliary words in the chain, in order; [] for a bare head. */
  auxiliaries: readonly string[];
  /** Person group of a pronoun subject next to the phrase, if any. */
  subjectGroup: PersonGroup | null;
  section: string | null;
  speakerVoice: string | null;
  /** Observable shape behind the reading. */
  reasons: readonly string[];
}

const BE_PRESENT: ReadonlySet<string> = new Set(["am", "is", "are"]);
const BE_PAST: ReadonlySet<string> = new Set(["was", "were"]);
const BE_FORMS: ReadonlySet<string> = new Set([
  "am", "is", "are", "was", "were", "be", "been", "being",
]);
const HAVE_FORMS: ReadonlySet<string> = new Set([
  "have", "has", "had", "having",
]);
const DO_FORMS: ReadonlySet<string> = new Set([
  "do", "does", "did", "done", "doing",
]);
const MODALS: ReadonlySet<string> = new Set([
  "will", "shall", "would", "can", "could", "may", "might", "must",
  "ought",
]);

/** Words allowed inside an auxiliary chain ("has never been seen"). */
const CHAIN_SKIP: ReadonlySet<string> = new Set([
  "not", "never", "always", "just", "still", "already", "often",
  "really", "probably", "certainly", "also", "even", "now", "then",
  "soon", "hardly", "scarcely", "barely", "almost", "nearly", "quite",
  "rather", "ever", "frequently", "sometimes", "rarely", "usually",
  "finally", "suddenly", "immediately", "truly", "actually", "perhaps",
  "maybe", "indeed", "long", "only", "well", "surely", "clearly",
]);

const DETERMINERS: ReadonlySet<string> = new Set([
  "the", "a", "an", "this", "that", "these", "those", "my", "your",
  "his", "her", "its", "our", "their", "each", "every", "no", "some",
  "any", "one's", "another", "either", "neither", "what", "which",
  "whose",
]);

const PREPOSITIONS: ReadonlySet<string> = new Set([
  "in", "on", "at", "for", "with", "without", "by", "from", "of",
  "about", "over", "under", "after", "before", "into", "through",
  "against", "between", "behind", "beside", "near", "upon", "toward",
  "towards", "off", "up", "down", "out", "like", "as", "than",
]);

const SUBJECT_PRONOUNS: ReadonlySet<string> = new Set([
  "i", "you", "we", "they", "he", "she", "it", "y'all", "one",
  "someone", "somebody", "anyone", "anybody", "everyone", "everybody",
  "nobody", "whoever", "who", "that",
]);

const OBJECT_PRONOUNS: ReadonlySet<string> = new Set([
  "me", "him", "her", "us", "them", "you", "it",
]);

const THIRD_SINGULAR_SUBJECTS: ReadonlySet<string> = new Set([
  "he", "she", "it", "one", "someone", "somebody", "anyone", "anybody",
  "everyone", "everybody", "nobody", "whoever",
]);

interface PhraseDraft {
  start: number;
  end: number;
  headWord: string;
  category: TenseCategory;
  aspect: Aspect;
  voice: GrammaticalVoice;
  auxiliaries: string[];
  reasons: string[];
  invertedSubject: string | null;
}

function readVerbPhrases(parsed: ParsedInput): VerbPhrase[] {
  const phrases: VerbPhrase[] = [];
  const readingsOf = (word: string): VerbFormReading[] =>
    parsed.excluded.has(word) ? [] : (parsed.formMap.get(word) ?? []);
  const readingWith = (
    word: string,
    forms: readonly VerbFormKind[],
  ): VerbFormReading | null => {
    const readings = readingsOf(word);
    for (const form of forms) {
      const found = readings.find((r) => r.form === form);
      if (found) return found;
    }
    return null;
  };
  /** A head that can follow a modal, "to", or do-support. */
  const baseHead = (word: string): string | null => {
    if (word === "be" || word === "have" || word === "do") return word;
    return readingWith(word, ["base", "base-or-past"])?.base ?? null;
  };
  /** A head that can follow have (perfect) or be (passive). */
  const participleHead = (
    word: string,
  ): { base: string; pastSpelling: boolean } | null => {
    if (word === "been") return { base: "be", pastSpelling: false };
    if (word === "done") return { base: "do", pastSpelling: false };
    const participle = readingWith(word, ["participle"]);
    if (participle) return { base: participle.base, pastSpelling: false };
    const past = readingWith(word, ["past", "base-or-past"]);
    if (past) return { base: past.base, pastSpelling: true };
    return null;
  };
  const ingHead = (word: string): string | null => {
    if (word === "being") return "be";
    if (word === "having") return "have";
    if (word === "doing") return "do";
    return readingWith(word, ["ing"])?.base ?? null;
  };

  parsed.analysisByLine.forEach((tokens, lineIndex) => {
    const line = parsed.lines[lineIndex];
    const original = parsed.tokensByLine[lineIndex];
    let lastFiniteCategory: TenseCategory | null = null;
    let lastFiniteDialogue: boolean | null = null;

    const at = (i: number): Token | null => tokens[i] ?? null;
    /** Next index past chain adverbs, same dialogue stream. */
    const skipChain = (from: number, stream: boolean): number => {
      let i = from;
      while (i < tokens.length) {
        const token = tokens[i];
        if (token.inDialogue !== stream) break;
        if (!CHAIN_SKIP.has(token.word)) break;
        i += 1;
      }
      return i;
    };
    /**
     * Index of the next meaningful word after `from`, allowing one
     * inverted subject pronoun ("did she go", "was he running").
     */
    const nextMeaningful = (
      from: number,
      stream: boolean,
    ): { index: number; invertedSubject: string | null } => {
      let i = skipChain(from, stream);
      const token = at(i);
      if (
        token &&
        token.inDialogue === stream &&
        SUBJECT_PRONOUNS.has(token.word) &&
        token.word !== "that"
      ) {
        const after = skipChain(i + 1, stream);
        const afterToken = at(after);
        if (afterToken && afterToken.inDialogue === stream) {
          return { index: after, invertedSubject: token.word };
        }
      }
      return { index: i, invertedSubject: null };
    };

    const emit = (draft: PhraseDraft) => {
      const startToken = tokens[draft.start];
      const endToken = tokens[draft.end];
      const spanWords = tokens
        .slice(draft.start, draft.end + 1)
        .map((t) => t.word);
      const before = at(draft.start - 1);
      const negated =
        spanWords.includes("not") ||
        spanWords.includes("never") ||
        spanWords.includes("ain't") ||
        (before !== null &&
          before.inDialogue === startToken.inDialogue &&
          (before.word === "never" || before.word === "not"));
      let subjectGroup: PersonGroup | null = null;
      const subjectWord =
        draft.invertedSubject ??
        (before !== null &&
        before.inDialogue === startToken.inDialogue &&
        SUBJECT_PRONOUNS.has(before.word)
          ? before.word
          : null);
      if (subjectWord) {
        subjectGroup = PRONOUN_BY_WORD.get(subjectWord)?.group ?? null;
      }
      const finite = [
        "present", "past", "future", "conditional", "modal",
      ].includes(draft.category);
      phrases.push({
        text: original
          .slice(startToken.tokenIndex, endToken.tokenIndex + 1)
          .map((t) => t.surface)
          .join(" "),
        headWord: draft.headWord,
        lineIndex,
        tokenIndex: startToken.tokenIndex,
        endTokenIndex: endToken.tokenIndex,
        category: draft.category,
        aspect: draft.aspect,
        voice: draft.voice,
        finite,
        negated,
        inDialogue: startToken.inDialogue,
        auxiliaries: draft.auxiliaries,
        subjectGroup,
        section: line.section,
        speakerVoice: line.speakerVoice,
        reasons: draft.reasons,
      });
      if (finite) {
        lastFiniteCategory = draft.category;
        lastFiniteDialogue = startToken.inDialogue;
      }
    };

    let i = 0;
    while (i < tokens.length) {
      const token = tokens[i];
      const word = token.word;
      const stream = token.inDialogue;
      const before = at(i - 1);
      const beforeWord =
        before && before.inDialogue === stream ? before.word : null;
      if (parsed.excluded.has(word)) {
        i += 1;
        continue;
      }
      const draft = (
        end: number,
        headWord: string,
        category: TenseCategory,
        aspect: Aspect,
        voice: GrammaticalVoice,
        auxiliaries: string[],
        reasons: string[],
        invertedSubject: string | null = null,
      ): PhraseDraft => ({
        start: i, end, headWord, category, aspect, voice,
        auxiliaries, reasons, invertedSubject,
      });

      // "let's go": imperative with first-plural object built in.
      if (word === "let" && at(i + 1)?.word === "us") {
        const headIndex = skipChain(i + 2, stream);
        const headToken = at(headIndex);
        const head = headToken ? baseHead(headToken.word) : null;
        if (headToken && head) {
          emit(draft(headIndex, head, "imperative", "simple", "active",
            ["let", "us"], ["let's plus base form: imperative candidate"]));
          i = headIndex + 1;
          continue;
        }
      }

      // "used to run": habitual past. Otherwise "used" is a past form.
      if (word === "used" && at(i + 1)?.word === "to") {
        const headIndex = skipChain(i + 2, stream);
        const headToken = at(headIndex);
        const head = headToken ? baseHead(headToken.word) : null;
        if (headToken && head && headToken.inDialogue === stream) {
          emit(draft(headIndex, head, "past", "simple", "active",
            ["used", "to"], ["used to plus base form: habitual past"]));
          i = headIndex + 1;
          continue;
        }
      }

      // Contracted is/has: the following form settles what it can.
      if (word === "is/has") {
        const { index: headIndex, invertedSubject } = nextMeaningful(i + 1, stream);
        const headToken = at(headIndex);
        const ing = headToken ? ingHead(headToken.word) : null;
        const participle = headToken ? participleHead(headToken.word) : null;
        if (headToken && headToken.word === "going" &&
            at(headIndex + 1)?.word === "to") {
          const baseIndex = skipChain(headIndex + 2, stream);
          const baseToken = at(baseIndex);
          const head = baseToken ? baseHead(baseToken.word) : null;
          if (baseToken && head) {
            emit(draft(baseIndex, head, "future", "simple", "active",
              ["is", "going", "to"],
              ["contracted is plus going to plus base form: future candidate"],
              invertedSubject));
            i = baseIndex + 1;
            continue;
          }
        }
        if (headToken && ing && headToken.inDialogue === stream) {
          emit(draft(headIndex, ing, "present", "progressive", "active",
            ["is"], ["contracted is plus -ing form: present progressive"],
            invertedSubject));
          i = headIndex + 1;
          continue;
        }
        if (headToken && participle && headToken.inDialogue === stream) {
          emit(draft(headIndex, participle.base, "present", "ambiguous",
            "unknown", ["is/has"],
            ["contracted is/has plus participle: present, with passive and perfect sharing the spelling"],
            invertedSubject));
          i = headIndex + 1;
          continue;
        }
        emit(draft(i, "be", "present", "simple", "copular", [],
          ["contracted is: present copula"]));
        i += 1;
        continue;
      }

      // Contracted would/had: participle settles had, base settles would.
      if (word === "would/had") {
        const { index: headIndex, invertedSubject } = nextMeaningful(i + 1, stream);
        const headToken = at(headIndex);
        const headWord = headToken?.word ?? "";
        if (headToken && headWord === "been") {
          const afterIndex = skipChain(headIndex + 1, stream);
          const afterToken = at(afterIndex);
          const ing = afterToken ? ingHead(afterToken.word) : null;
          const participle = afterToken ? participleHead(afterToken.word) : null;
          if (afterToken && ing) {
            emit(draft(afterIndex, ing, "past", "perfect-progressive",
              "active", ["had", "been"],
              ["contracted had plus been plus -ing form: past perfect-progressive"],
              invertedSubject));
            i = afterIndex + 1;
            continue;
          }
          if (afterToken && participle) {
            emit(draft(afterIndex, participle.base, "past", "perfect",
              "passive", ["had", "been"],
              ["contracted had plus been plus participle: past perfect passive"],
              invertedSubject));
            i = afterIndex + 1;
            continue;
          }
        }
        if (headToken && headWord === "have") {
          const afterIndex = skipChain(headIndex + 1, stream);
          const afterToken = at(afterIndex);
          const participle = afterToken ? participleHead(afterToken.word) : null;
          if (afterToken && participle) {
            emit(draft(afterIndex, participle.base, "conditional", "perfect",
              "active", ["would", "have"],
              ["contracted would plus have plus participle: conditional perfect"],
              invertedSubject));
            i = afterIndex + 1;
            continue;
          }
        }
        if (headToken && headWord === "be") {
          const afterIndex = skipChain(headIndex + 1, stream);
          const afterToken = at(afterIndex);
          const ing = afterToken ? ingHead(afterToken.word) : null;
          const participle = afterToken ? participleHead(afterToken.word) : null;
          if (afterToken && ing) {
            emit(draft(afterIndex, ing, "conditional", "progressive",
              "active", ["would", "be"],
              ["contracted would plus be plus -ing form: conditional progressive"],
              invertedSubject));
            i = afterIndex + 1;
            continue;
          }
          if (afterToken && participle) {
            emit(draft(afterIndex, participle.base, "conditional", "simple",
              "passive", ["would", "be"],
              ["contracted would plus be plus participle: conditional passive"],
              invertedSubject));
            i = afterIndex + 1;
            continue;
          }
        }
        const participle = headToken ? participleHead(headWord) : null;
        if (headToken && participle && headToken.inDialogue === stream) {
          emit(draft(headIndex, participle.base, "past", "perfect", "active",
            ["had"],
            ["contracted had plus participle: past perfect"],
            invertedSubject));
          i = headIndex + 1;
          continue;
        }
        const base = headToken ? baseHead(headWord) : null;
        if (headToken && base && headToken.inDialogue === stream) {
          emit(draft(headIndex, base, "conditional", "simple", "active",
            ["would"],
            ["contracted would plus base form: conditional"],
            invertedSubject));
          i = headIndex + 1;
          continue;
        }
        emit(draft(i, "have", "past", "simple", "active", [],
          ["contracted had standing alone: past"]));
        i += 1;
        continue;
      }

      // Modals: will/shall future, would conditional, the rest modal.
      if (MODALS.has(word) && !(beforeWord && DETERMINERS.has(beforeWord))) {
        const category: TenseCategory =
          word === "will" || word === "shall"
            ? "future"
            : word === "would"
              ? "conditional"
              : "modal";
        let cursor = i + 1;
        if (word === "ought" && at(cursor)?.word === "to") cursor += 1;
        const { index: headIndex, invertedSubject } = nextMeaningful(cursor, stream);
        const headToken = at(headIndex);
        const headWord = headToken?.word ?? "";
        const chain = (
          end: number, head: string, aspect: Aspect,
          voice: GrammaticalVoice, auxiliaries: string[], reason: string,
        ) => {
          emit(draft(end, head, category, aspect, voice, auxiliaries,
            [reason], invertedSubject));
          i = end + 1;
        };
        if (headToken && headToken.inDialogue === stream && headWord === "have") {
          const afterIndex = skipChain(headIndex + 1, stream);
          const afterToken = at(afterIndex);
          if (afterToken && afterToken.word === "been") {
            const tailIndex = skipChain(afterIndex + 1, stream);
            const tailToken = at(tailIndex);
            const ing = tailToken ? ingHead(tailToken.word) : null;
            const participle = tailToken ? participleHead(tailToken.word) : null;
            if (tailToken && ing) {
              chain(tailIndex, ing, "perfect-progressive", "active",
                [word, "have", "been"],
                `${word} plus have been plus -ing form: perfect-progressive`);
              continue;
            }
            if (tailToken && participle) {
              chain(tailIndex, participle.base, "perfect", "passive",
                [word, "have", "been"],
                `${word} plus have been plus participle: perfect passive`);
              continue;
            }
          }
          const participle = afterToken ? participleHead(afterToken.word) : null;
          if (afterToken && participle) {
            chain(afterIndex, participle.base, "perfect", "active",
              [word, "have"],
              `${word} plus have plus participle: perfect`);
            continue;
          }
        }
        if (headToken && headToken.inDialogue === stream && headWord === "be") {
          const afterIndex = skipChain(headIndex + 1, stream);
          const afterToken = at(afterIndex);
          const ing = afterToken ? ingHead(afterToken.word) : null;
          const participle = afterToken ? participleHead(afterToken.word) : null;
          if (afterToken && ing) {
            chain(afterIndex, ing, "progressive", "active", [word, "be"],
              `${word} plus be plus -ing form: progressive`);
            continue;
          }
          if (afterToken && participle) {
            chain(afterIndex, participle.base, "simple", "passive",
              [word, "be"], `${word} plus be plus participle: passive`);
            continue;
          }
        }
        const base = headToken ? baseHead(headWord) : null;
        if (headToken && base && headToken.inDialogue === stream) {
          chain(headIndex, base, "simple", "active", [word],
            `${word} plus base form`);
          continue;
        }
        if (!headToken || headToken.inDialogue !== stream) {
          // Elliptical modal at the end of its stream: "I will."
          emit(draft(i, word, category, "simple", "active", [word],
            [`${word} standing alone at the end of its clause: elliptical`]));
          i += 1;
          continue;
        }
        i += 1;
        continue;
      }

      // ain't: a negated finite auxiliary; its be/have/do reading
      // stays open, as the varieties that use it allow all three.
      if (word === "ain't") {
        const { index: headIndex, invertedSubject } = nextMeaningful(i + 1, stream);
        const headToken = at(headIndex);
        const ing = headToken ? ingHead(headToken.word) : null;
        const participle = headToken ? participleHead(headToken.word) : null;
        if (headToken && ing && headToken.inDialogue === stream) {
          emit(draft(headIndex, ing, "ambiguous", "progressive", "active",
            ["ain't"],
            ["ain't plus -ing form: negated progressive, tense open"],
            invertedSubject));
          i = headIndex + 1;
          continue;
        }
        if (headToken && participle && headToken.inDialogue === stream) {
          emit(draft(headIndex, participle.base, "ambiguous", "ambiguous",
            "unknown", ["ain't"],
            ["ain't plus participle: negated, with perfect and passive sharing the shape"],
            invertedSubject));
          i = headIndex + 1;
          continue;
        }
        emit(draft(i, "ain't", "ambiguous", "simple", "unknown", ["ain't"],
          ["ain't standing alone: negated finite auxiliary, tense open"]));
        i += 1;
        continue;
      }

      // have / has / had / having.
      if (HAVE_FORMS.has(word)) {
        const finiteCategory: TenseCategory | null =
          word === "had" ? "past" : word === "having" ? null : "present";
        const { index: headIndex, invertedSubject } = nextMeaningful(i + 1, stream);
        const headToken = at(headIndex);
        const headWord = headToken?.word ?? "";
        if (headToken && headToken.inDialogue === stream && headWord === "been") {
          const afterIndex = skipChain(headIndex + 1, stream);
          const afterToken = at(afterIndex);
          const ing = afterToken ? ingHead(afterToken.word) : null;
          const participle = afterToken ? participleHead(afterToken.word) : null;
          if (afterToken && ing) {
            emit(draft(afterIndex, ing,
              finiteCategory ?? "nonfinite", "perfect-progressive", "active",
              [word, "been"],
              [`${word} been plus -ing form: perfect-progressive`],
              invertedSubject));
            i = afterIndex + 1;
            continue;
          }
          if (afterToken && participle) {
            emit(draft(afterIndex, participle.base,
              finiteCategory ?? "nonfinite", "perfect", "passive",
              [word, "been"],
              [`${word} been plus participle: perfect passive`],
              invertedSubject));
            i = afterIndex + 1;
            continue;
          }
        }
        if (headToken && headToken.inDialogue === stream && headWord === "to") {
          const baseIndex = skipChain(headIndex + 1, stream);
          const baseToken = at(baseIndex);
          const head = baseToken ? baseHead(baseToken.word) : null;
          if (baseToken && head && finiteCategory) {
            emit(draft(baseIndex, head, finiteCategory, "simple", "active",
              [word, "to"],
              [`${word} to plus base form: obligation reading`],
              invertedSubject));
            i = baseIndex + 1;
            continue;
          }
        }
        const participle = headToken ? participleHead(headWord) : null;
        if (headToken && participle && headToken.inDialogue === stream) {
          emit(draft(headIndex, participle.base,
            finiteCategory ?? "nonfinite", "perfect", "active", [word],
            [participle.pastSpelling
              ? `${word} plus past-form spelling: perfect reading as written`
              : `${word} plus participle: perfect`],
            invertedSubject));
          i = headIndex + 1;
          continue;
        }
        emit(draft(i, "have", finiteCategory ?? "nonfinite",
          word === "having" ? "progressive" : "simple", "active", [],
          [finiteCategory
            ? `${word} as a main verb: ${finiteCategory}`
            : "having without a participle: nonfinite -ing form"]));
        i += 1;
        continue;
      }

      // be forms.
      if (BE_FORMS.has(word)) {
        const finiteCategory: TenseCategory | null = BE_PRESENT.has(word)
          ? "present"
          : BE_PAST.has(word)
            ? "past"
            : null;
        const { index: headIndex, invertedSubject } = nextMeaningful(i + 1, stream);
        const headToken = at(headIndex);
        const headWord = headToken?.word ?? "";
        if (headToken && headToken.inDialogue === stream &&
            headWord === "going" && at(headIndex + 1)?.word === "to") {
          const baseIndex = skipChain(headIndex + 2, stream);
          const baseToken = at(baseIndex);
          const head = baseToken ? baseHead(baseToken.word) : null;
          if (baseToken && head) {
            emit(draft(baseIndex, head, "future", "simple", "active",
              [word, "going", "to"],
              [finiteCategory === "past"
                ? `${word} going to plus base form: future viewed from a past moment`
                : `${word} going to plus base form: future candidate`],
              invertedSubject));
            i = baseIndex + 1;
            continue;
          }
        }
        const ing = headToken ? ingHead(headWord) : null;
        if (headToken && ing && headToken.inDialogue === stream) {
          emit(draft(headIndex, ing, finiteCategory ?? "nonfinite",
            "progressive", "active", [word],
            [`${word} plus -ing form: progressive`], invertedSubject));
          i = headIndex + 1;
          continue;
        }
        const participle = headToken ? participleHead(headWord) : null;
        if (headToken && participle && headToken.inDialogue === stream) {
          emit(draft(headIndex, participle.base,
            finiteCategory ?? "nonfinite",
            word === "been" ? "perfect" : "simple", "passive", [word],
            [participle.pastSpelling
              ? `${word} plus past-form spelling: passive candidate as written`
              : `${word} plus participle: passive candidate`],
            invertedSubject));
          i = headIndex + 1;
          continue;
        }
        const imperative = word === "be" && i === 0;
        emit(draft(i, "be",
          imperative ? "imperative" : (finiteCategory ?? "nonfinite"),
          word === "being" ? "progressive" : "simple", "copular", [],
          [imperative
            ? "line-initial be: imperative candidate"
            : finiteCategory
              ? `${word} as a copula: ${finiteCategory}`
              : `${word} without a following participle or -ing form: nonfinite`]));
        i += 1;
        continue;
      }

      // do / does / did / done / doing.
      if (DO_FORMS.has(word)) {
        const finiteCategory: TenseCategory | null =
          word === "did" ? "past"
            : word === "do" || word === "does" ? "present"
              : null;
        if (finiteCategory) {
          const { index: headIndex, invertedSubject } = nextMeaningful(i + 1, stream);
          const headToken = at(headIndex);
          const head = headToken ? baseHead(headToken.word) : null;
          if (headToken && head && headToken.inDialogue === stream &&
              head !== "do") {
            emit(draft(headIndex, head, finiteCategory, "simple", "active",
              [word],
              [`${word} plus base form: do-support (question, negation, or emphasis shape)`],
              invertedSubject));
            i = headIndex + 1;
            continue;
          }
        }
        emit(draft(i, "do", finiteCategory ?? "nonfinite",
          word === "doing" ? "progressive"
            : word === "done" ? "perfect" : "simple",
          "active", [],
          [finiteCategory
            ? `${word} as a main verb: ${finiteCategory}`
            : `${word} standing alone: nonfinite form`]));
        i += 1;
        continue;
      }

      // get-passive candidate: "got carried", "gets noticed".
      if (word === "get" || word === "got" || word === "gets" ||
          word === "getting") {
        const { index: headIndex, invertedSubject } = nextMeaningful(i + 1, stream);
        const headToken = at(headIndex);
        const participle = headToken ? participleHead(headToken.word) : null;
        if (headToken && participle && headToken.inDialogue === stream) {
          const category: TenseCategory =
            word === "got" ? "past"
              : word === "getting" ? "nonfinite" : "present";
          emit(draft(headIndex, participle.base, category,
            word === "getting" ? "progressive" : "simple", "passive",
            [word],
            [`${word} plus participle: get-passive candidate`],
            invertedSubject));
          i = headIndex + 1;
          continue;
        }
        // Otherwise fall through to the standalone reading of get.
      }

      // Infinitive: to (adverb) base.
      if (word === "to") {
        const headIndex = skipChain(i + 1, stream);
        const headToken = at(headIndex);
        const head = headToken ? baseHead(headToken.word) : null;
        if (headToken && head && headToken.inDialogue === stream) {
          emit(draft(headIndex, head, "nonfinite", "simple", "active",
            ["to"], ["to plus base form: infinitive, carrying no tense"]));
          i = headIndex + 1;
          continue;
        }
        i += 1;
        continue;
      }

      // Standalone lexicon forms.
      const readings = readingsOf(word);
      if (readings.length === 0) {
        i += 1;
        continue;
      }
      const afterDeterminer = beforeWord !== null && DETERMINERS.has(beforeWord);
      const afterPreposition =
        beforeWord !== null && PREPOSITIONS.has(beforeWord) &&
        readings.every((r) => r.form === "base" || r.form === "third-singular");
      if (afterDeterminer || afterPreposition) {
        // "the walk", "her broken heart": noun or modifier reading.
        i += 1;
        continue;
      }
      const past = readings.find((r) => r.form === "past");
      const base = readings.find((r) => r.form === "base");
      const baseOrPast = readings.find((r) => r.form === "base-or-past");
      const participle = readings.find((r) => r.form === "participle");
      const thirdSingularReading = readings.find(
        (r) => r.form === "third-singular",
      );
      const ing = readings.find((r) => r.form === "ing");
      const lineInitial = i === 0 ||
        (beforeWord !== null &&
          ["and", "but", "then", "so", "please"].includes(beforeWord) &&
          lastFiniteCategory === null);

      if (past && !(base && lineInitial)) {
        emit(draft(i, past.base, "past", "simple", "active", [],
          [`${word} is the past form of ${past.base}`]));
        i += 1;
        continue;
      }
      if (baseOrPast) {
        if (beforeWord && THIRD_SINGULAR_SUBJECTS.has(beforeWord)) {
          emit(draft(i, baseOrPast.base, "past", "simple", "active", [],
            [`${word} after a third-singular subject: past, since the present would carry -s`]));
        } else if (
          beforeWord &&
          ["and", "but", "or"].includes(beforeWord) &&
          lastFiniteDialogue === stream &&
          (lastFiniteCategory === "present" || lastFiniteCategory === "past")
        ) {
          emit(draft(i, baseOrPast.base, lastFiniteCategory, "simple",
            "active", [],
            [`${word} joined by ${beforeWord} to a ${lastFiniteCategory} phrase: tense carried across the conjunction`]));
        } else if (lineInitial) {
          emit(draft(i, baseOrPast.base, "imperative", "simple", "active",
            [], [`line-initial ${word}: imperative candidate`]));
        } else {
          emit(draft(i, baseOrPast.base, "ambiguous", "simple", "active",
            [],
            [`${word} is spelled alike in present and past: tense open`]));
        }
        i += 1;
        continue;
      }
      if (thirdSingularReading && !base) {
        emit(draft(i, thirdSingularReading.base, "present", "simple",
          "active", [],
          [`${word} carries the third-singular -s form of ${thirdSingularReading.base}`]));
        i += 1;
        continue;
      }
      if (base) {
        if (lineInitial) {
          emit(draft(i, base.base, "imperative", "simple", "active", [],
            [`line-initial ${word}: imperative candidate`]));
          i += 1;
          continue;
        }
        if (beforeWord && SUBJECT_PRONOUNS.has(beforeWord) &&
            !THIRD_SINGULAR_SUBJECTS.has(beforeWord)) {
          emit(draft(i, base.base, "present", "simple", "active", [],
            [`base form ${word} after a subject pronoun: present`]));
          i += 1;
          continue;
        }
        if (beforeWord && THIRD_SINGULAR_SUBJECTS.has(beforeWord)) {
          emit(draft(i, base.base, "present", "simple", "active", [],
            [`base form ${word} after a third-singular subject: present shape as written in several varieties`]));
          i += 1;
          continue;
        }
        if (before && before.capitalized && before.inDialogue === stream) {
          emit(draft(i, base.base, "present", "simple", "active", [],
            [`base form ${word} after a capitalized name: present candidate`]));
          i += 1;
          continue;
        }
        if (beforeWord && ["and", "but", "or"].includes(beforeWord) &&
            lastFiniteDialogue === stream &&
            (lastFiniteCategory === "present" || lastFiniteCategory === "past")) {
          emit(draft(i, base.base, lastFiniteCategory, "simple", "active",
            [],
            [`base form ${word} joined by ${beforeWord} to a ${lastFiniteCategory} phrase: tense carried across the conjunction`]));
          i += 1;
          continue;
        }
        if (beforeWord && OBJECT_PRONOUNS.has(beforeWord)) {
          emit(draft(i, base.base, "nonfinite", "simple", "active", [],
            [`base form ${word} after an object pronoun: bare infinitive shape, carrying no tense`]));
          i += 1;
          continue;
        }
        // A base form with none of these shapes may be a noun
        // ("the long walk") or follow a noun subject the module
        // does not parse ("birds sing"); it is left unread.
        i += 1;
        continue;
      }
      if (participle) {
        emit(draft(i, participle.base, "nonfinite", "perfect", "unknown",
          [], [`participle ${word} standing alone: nonfinite`]));
        i += 1;
        continue;
      }
      if (ing) {
        emit(draft(i, ing.base, "nonfinite", "progressive", "active", [],
          [`-ing form ${word} standing alone: nonfinite`]));
        i += 1;
        continue;
      }
      i += 1;
    }
  });
  return phrases;
}

export interface TenseCount {
  category: TenseCategory;
  count: number;
  /** Share of the finite phrases in the same stream. */
  shareOfFinite: number;
}

export interface AspectCount {
  aspect: Aspect;
  count: number;
}

export interface TenseStreamResult {
  phraseCount: number;
  finiteCount: number;
  nonfiniteCount: number;
  imperativeCount: number;
  ambiguousCount: number;
  negatedCount: number;
  passiveCount: number;
  categories: TenseCount[];
  aspects: AspectCount[];
  /** Categories tied for the highest finite count. */
  leadingFiniteCategories: TenseCategory[];
}

export interface TenseLineProfile {
  lineIndex: number;
  narrationCategories: TenseCount[];
  dialogueCategories: TenseCount[];
  /** Leading finite narration categories for the line; [] when none. */
  narrationLeadingCategories: TenseCategory[];
  dialogueLeadingCategories: TenseCategory[];
  /** Distinct finite narration categories in the line, canonical order. */
  narrationFiniteCategories: TenseCategory[];
}

export interface PersonTenseCount {
  group: PersonGroup;
  category: TenseCategory;
  count: number;
}

export interface TenseAspectResult {
  phrases: VerbPhrase[];
  narration: TenseStreamResult;
  dialogue: TenseStreamResult;
  combined: TenseStreamResult;
  lines: TenseLineProfile[];
  /** Finite narration phrases by pronoun subject group and category. */
  narrationPersonTense: PersonTenseCount[];
  /** Head verbs by frequency, most frequent first. */
  headWords: { word: string; count: number }[];
  notes: readonly string[];
}

const ASPECTS: readonly Aspect[] = [
  "simple", "progressive", "perfect", "perfect-progressive", "ambiguous",
];

function tenseStream(phrases: readonly VerbPhrase[]): TenseStreamResult {
  const categoryCounts = new Map<TenseCategory, number>();
  const aspectCounts = new Map<Aspect, number>();
  const finiteCounts = new Map<TenseCategory, number>();
  let finiteCount = 0;
  for (const phrase of phrases) {
    categoryCounts.set(
      phrase.category,
      (categoryCounts.get(phrase.category) ?? 0) + 1,
    );
    aspectCounts.set(phrase.aspect, (aspectCounts.get(phrase.aspect) ?? 0) + 1);
    if (phrase.finite) {
      finiteCount += 1;
      finiteCounts.set(
        phrase.category,
        (finiteCounts.get(phrase.category) ?? 0) + 1,
      );
    }
  }
  return {
    phraseCount: phrases.length,
    finiteCount,
    nonfiniteCount: categoryCounts.get("nonfinite") ?? 0,
    imperativeCount: categoryCounts.get("imperative") ?? 0,
    ambiguousCount: categoryCounts.get("ambiguous") ?? 0,
    negatedCount: phrases.filter((p) => p.negated).length,
    passiveCount: phrases.filter((p) => p.voice === "passive").length,
    categories: sortedCounts(categoryCounts, TENSE_CATEGORIES).map(
      ({ key, count }) => ({
        category: key,
        count,
        shareOfFinite: share(count, finiteCount),
      }),
    ),
    aspects: sortedCounts(aspectCounts, ASPECTS).map(({ key, count }) => ({
      aspect: key,
      count,
    })),
    leadingFiniteCategories: leadingKeys(finiteCounts, TENSE_CATEGORIES),
  };
}

function tenseCountsOf(phrases: readonly VerbPhrase[]): TenseCount[] {
  return tenseStream(phrases).categories;
}

function leadingFiniteOf(phrases: readonly VerbPhrase[]): TenseCategory[] {
  const counts = new Map<TenseCategory, number>();
  for (const phrase of phrases) {
    if (!phrase.finite) continue;
    counts.set(phrase.category, (counts.get(phrase.category) ?? 0) + 1);
  }
  return leadingKeys(counts, TENSE_CATEGORIES);
}

function tenseAspect(
  parsed: ParsedInput,
  phrases: readonly VerbPhrase[],
): TenseAspectResult {
  const narrationPhrases = phrases.filter((p) => !p.inDialogue);
  const dialoguePhrases = phrases.filter((p) => p.inDialogue);
  const lines: TenseLineProfile[] = [];
  const phrasesByLine = groupByLine(phrases);
  for (const line of parsed.lines) {
    if (!line.written) continue;
    const inLine = phrasesByLine.get(line.index) ?? [];
    const narrationInLine = inLine.filter((p) => !p.inDialogue);
    const dialogueInLine = inLine.filter((p) => p.inDialogue);
    lines.push({
      lineIndex: line.index,
      narrationCategories: tenseCountsOf(narrationInLine),
      dialogueCategories: tenseCountsOf(dialogueInLine),
      narrationLeadingCategories: leadingFiniteOf(narrationInLine),
      dialogueLeadingCategories: leadingFiniteOf(dialogueInLine),
      narrationFiniteCategories: TENSE_CATEGORIES.filter((category) =>
        narrationInLine.some((p) => p.finite && p.category === category),
      ),
    });
  }
  const crossCounts = new Map<string, PersonTenseCount>();
  for (const phrase of narrationPhrases) {
    if (!phrase.finite || !phrase.subjectGroup) continue;
    const key = `${phrase.subjectGroup}|${phrase.category}`;
    const entry = crossCounts.get(key) ?? {
      group: phrase.subjectGroup,
      category: phrase.category,
      count: 0,
    };
    entry.count += 1;
    crossCounts.set(key, entry);
  }
  const headCounts = new Map<string, number>();
  for (const phrase of phrases) {
    headCounts.set(phrase.headWord, (headCounts.get(phrase.headWord) ?? 0) + 1);
  }
  const notes: string[] = [];
  if (parsed.wordCount > 0 && phrases.length === 0) {
    notes.push(
      "No verb phrases were read; the verb lexicon is a starting vocabulary, and verbs it does not list stay invisible until added through the input options.",
    );
  }
  if (phrases.some((p) => p.category === "ambiguous")) {
    notes.push(
      "Some forms are spelled alike in present and past, or carry an auxiliary whose reading stays open; those phrases are reported as ambiguous rather than assigned a tense.",
    );
  }
  if (phrases.some((p) => p.aspect === "ambiguous")) {
    notes.push(
      "Contracted is/has before a participle shares one spelling between passive and perfect; the aspect of those phrases is left open.",
    );
  }
  if (dialoguePhrases.some((p) => p.finite)) {
    notes.push(
      "Dialogue tense is counted apart from narration tense, so speech in the present does not move the governing narration tense.",
    );
  }
  return {
    phrases: [...phrases],
    narration: tenseStream(narrationPhrases),
    dialogue: tenseStream(dialoguePhrases),
    combined: tenseStream(phrases),
    lines,
    narrationPersonTense: [...crossCounts.values()].sort(
      (a, b) =>
        b.count - a.count ||
        PERSON_GROUPS.indexOf(a.group) - PERSON_GROUPS.indexOf(b.group) ||
        TENSE_CATEGORIES.indexOf(a.category) -
          TENSE_CATEGORIES.indexOf(b.category),
    ),
    headWords: [...headCounts.entries()]
      .map(([word, count]) => ({ word, count }))
      .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word)),
    notes,
  };
}

/** Tense and aspect reading, narration and dialogue apart. */
export function analyzeTenseAspect(
  input: NarrativeDepthTextInput,
): TenseAspectResult {
  const parsed = parseInput(input);
  return tenseAspect(parsed, readVerbPhrases(parsed));
}

/* ------------------------------------------------------------------ */
/* Movement: runs, transitions, returns, group profiles                */
/* ------------------------------------------------------------------ */

export interface NarrativeTransition<K extends string> {
  fromLineIndex: number;
  toLineIndex: number;
  from: K;
  to: K;
}

export interface NarrativeRun<K extends string> {
  value: K;
  length: number;
  startLineIndex: number;
  endLineIndex: number;
  lineIndices: number[];
}

export interface NarrativeReturn<K extends string> {
  value: K;
  /** Times the value came back after an absence of 2+ written lines. */
  returnCount: number;
  longestAbsence: number;
  lineIndices: number[];
}

export interface MovementResult<K extends string> {
  /** Single leading value per written line; null for ties and gaps. */
  sequence: (K | null)[];
  /** Written line index for each sequence entry. */
  lineIndices: number[];
  transitions: NarrativeTransition<K>[];
  /** Runs of 2+ consecutive written lines, longest first. */
  runs: NarrativeRun<K>[];
  returns: NarrativeReturn<K>[];
}

function movement<K extends string>(
  entries: readonly { lineIndex: number; leading: readonly K[] }[],
): MovementResult<K> {
  const sequence = entries.map((entry) =>
    entry.leading.length === 1 ? entry.leading[0] : null,
  );
  const lineIndices = entries.map((entry) => entry.lineIndex);
  const transitions: NarrativeTransition<K>[] = [];
  for (let i = 1; i < sequence.length; i += 1) {
    const from = sequence[i - 1];
    const to = sequence[i];
    if (from !== null && to !== null && from !== to) {
      transitions.push({
        fromLineIndex: lineIndices[i - 1],
        toLineIndex: lineIndices[i],
        from,
        to,
      });
    }
  }
  const runs: NarrativeRun<K>[] = [];
  let runStart = 0;
  for (let i = 1; i <= sequence.length; i += 1) {
    if (i === sequence.length || sequence[i] !== sequence[runStart]) {
      const value = sequence[runStart];
      if (value !== null && i - runStart >= 2) {
        runs.push({
          value,
          length: i - runStart,
          startLineIndex: lineIndices[runStart],
          endLineIndex: lineIndices[i - 1],
          lineIndices: lineIndices.slice(runStart, i),
        });
      }
      runStart = i;
    }
  }
  runs.sort(
    (a, b) => b.length - a.length || a.startLineIndex - b.startLineIndex,
  );
  const positions = new Map<K, number[]>();
  sequence.forEach((value, i) => {
    if (value === null) return;
    const list = positions.get(value) ?? [];
    list.push(i);
    positions.set(value, list);
  });
  const returns: NarrativeReturn<K>[] = [];
  for (const [value, indices] of positions) {
    let returnCount = 0;
    let longestAbsence = 0;
    for (let j = 1; j < indices.length; j += 1) {
      const absence = indices[j] - indices[j - 1] - 1;
      longestAbsence = Math.max(longestAbsence, absence);
      if (absence >= 2) returnCount += 1;
    }
    if (returnCount > 0) {
      returns.push({
        value,
        returnCount,
        longestAbsence,
        lineIndices: indices.map((i) => lineIndices[i]),
      });
    }
  }
  returns.sort(
    (a, b) =>
      b.returnCount - a.returnCount ||
      b.longestAbsence - a.longestAbsence ||
      String(a.value).localeCompare(String(b.value)),
  );
  return { sequence, lineIndices, transitions, runs, returns };
}

export interface NarrativeGroupProfile {
  name: string;
  lineCount: number;
  wordCount: number;
  dialogueShare: number;
  narrationGroups: PersonGroupCount[];
  narrationLeadingGroups: PersonGroup[];
  narrationCategories: TenseCount[];
  narrationLeadingCategories: TenseCategory[];
}

export interface DeclaredComparison {
  declaredPerson: PersonGroup | null;
  declaredTense: "present" | "past" | null;
  /** Written lines whose single leading narration person matches. */
  personMatchingLines: number;
  /** Written lines whose single leading narration person is another. */
  personOtherLines: number;
  /** Written lines with no single leading narration person. */
  personUnsettledLines: number;
  tenseMatchingLines: number;
  tenseOtherLines: number;
  tenseUnsettledLines: number;
}

export interface NarrativeMovementResult {
  person: MovementResult<PersonGroup>;
  tense: MovementResult<TenseCategory>;
  /** Written lines carrying 2+ finite narration categories. */
  multiTenseLineIndices: number[];
  sections: NarrativeGroupProfile[];
  speakerVoices: NarrativeGroupProfile[];
  declared: DeclaredComparison | null;
  notes: readonly string[];
}

function groupProfiles(
  parsed: ParsedInput,
  occurrences: readonly PronounOccurrence[],
  phrases: readonly VerbPhrase[],
  keyOf: (line: ParsedLine) => string | null,
): NarrativeGroupProfile[] {
  const names: string[] = [];
  for (const line of parsed.lines) {
    const name = keyOf(line);
    if (name && line.written && !names.includes(name)) names.push(name);
  }
  return names.map((name) => {
    const groupLines = parsed.lines.filter(
      (line) => line.written && keyOf(line) === name,
    );
    const lineIndexSet = new Set(groupLines.map((line) => line.index));
    const wordCount = groupLines.reduce(
      (sum, line) => sum + parsed.tokensByLine[line.index].length,
      0,
    );
    const dialogueWords = groupLines.reduce(
      (sum, line) =>
        sum +
        parsed.tokensByLine[line.index].filter((t) => t.inDialogue).length,
      0,
    );
    const narrationOccurrences = occurrences.filter(
      (o) => !o.inDialogue && lineIndexSet.has(o.lineIndex),
    );
    const narrationPhrases = phrases.filter(
      (p) => !p.inDialogue && lineIndexSet.has(p.lineIndex),
    );
    return {
      name,
      lineCount: groupLines.length,
      wordCount,
      dialogueShare: share(dialogueWords, wordCount),
      narrationGroups: groupCountsOf(narrationOccurrences),
      narrationLeadingGroups: lineLeadingGroups(narrationOccurrences),
      narrationCategories: tenseCountsOf(narrationPhrases),
      narrationLeadingCategories: leadingFiniteOf(narrationPhrases),
    };
  });
}

function narrativeMovement(
  parsed: ParsedInput,
  pov: PointOfViewResult,
  tense: TenseAspectResult,
  occurrences: readonly PronounOccurrence[],
  phrases: readonly VerbPhrase[],
): NarrativeMovementResult {
  const person = movement(
    pov.lines.map((line) => ({
      lineIndex: line.lineIndex,
      leading: line.narrationLeadingGroups,
    })),
  );
  const tenseMovement = movement(
    tense.lines.map((line) => ({
      lineIndex: line.lineIndex,
      leading: line.narrationLeadingCategories,
    })),
  );
  const multiTenseLineIndices = tense.lines
    .filter((line) => line.narrationFiniteCategories.length >= 2)
    .map((line) => line.lineIndex);
  let declared: DeclaredComparison | null = null;
  if (parsed.declaredNarrationPerson || parsed.declaredNarrationTense) {
    const compare = <K extends string>(
      sequence: readonly (K | null)[],
      target: K | null,
    ) => {
      let matching = 0;
      let other = 0;
      let unsettled = 0;
      for (const value of sequence) {
        if (value === null || target === null) unsettled += 1;
        else if (value === target) matching += 1;
        else other += 1;
      }
      return { matching, other, unsettled };
    };
    const personCompare = compare(
      person.sequence,
      parsed.declaredNarrationPerson,
    );
    const tenseCompare = compare(
      tenseMovement.sequence,
      parsed.declaredNarrationTense,
    );
    declared = {
      declaredPerson: parsed.declaredNarrationPerson,
      declaredTense: parsed.declaredNarrationTense,
      personMatchingLines: personCompare.matching,
      personOtherLines: personCompare.other,
      personUnsettledLines: personCompare.unsettled,
      tenseMatchingLines: tenseCompare.matching,
      tenseOtherLines: tenseCompare.other,
      tenseUnsettledLines: tenseCompare.unsettled,
    };
  }
  const notes: string[] = [];
  if (tenseMovement.transitions.length > 0) {
    notes.push(
      "A change in the leading narration tense may be a flashback, a frame shift, a quoted document, or a deliberate interlude; the transitions name where the reading changes, not why.",
    );
  }
  if (declared && (declared.personOtherLines > 0 || declared.tenseOtherLines > 0)) {
    notes.push(
      "Lines reading otherwise than the declared person or tense are named as other, not as departures: quoted letters, flashbacks, and interludes all read that way.",
    );
  }
  return {
    person,
    tense: tenseMovement,
    multiTenseLineIndices,
    sections: groupProfiles(parsed, occurrences, phrases, (l) => l.section),
    speakerVoices: groupProfiles(
      parsed, occurrences, phrases, (l) => l.speakerVoice,
    ),
    declared,
    notes,
  };
}

/* ------------------------------------------------------------------ */
/* Interiority, distance candidates, temporal framing                  */
/* ------------------------------------------------------------------ */

export interface InteriorityHit {
  word: string;
  kind: InteriorityKind;
  lineIndex: number;
  tokenIndex: number;
  category: TenseCategory;
  inDialogue: boolean;
  subjectGroup: PersonGroup | null;
}

export interface InteriorityKindCount {
  kind: InteriorityKind;
  count: number;
}

export interface FreeIndirectCandidate {
  lineIndex: number;
  text: string;
  /** Observable marks seen together on the line. */
  reasons: readonly string[];
}

export interface DirectAddressCandidate {
  lineIndex: number;
  text: string;
  secondPersonCount: number;
  reasons: readonly string[];
}

export interface NarratorIntrusionHit {
  phrase: string;
  lineIndex: number;
  tokenIndex: number;
}

export interface TemporalMarkerHit {
  phrase: string;
  kind: TemporalMarkerKind;
  lineIndex: number;
  tokenIndex: number;
  inDialogue: boolean;
}

export interface TemporalKindCount {
  kind: TemporalMarkerKind;
  narrationCount: number;
  dialogueCount: number;
}

export interface InteriorityResult {
  hits: InteriorityHit[];
  narrationKinds: InteriorityKindCount[];
  dialogueKinds: InteriorityKindCount[];
  /** Narration interiority hits by subject person group. */
  narrationBySubjectGroup: PersonGroupCount[];
  freeIndirectCandidates: FreeIndirectCandidate[];
  directAddressCandidates: DirectAddressCandidate[];
  narratorIntrusions: NarratorIntrusionHit[];
  /** Existential "there is/are/was/were" openings in the narration. */
  existentialThereCount: number;
  /** Speech verb phrases in the narration (said, asked, answered). */
  speechVerbCount: number;
  speechVerbWords: { word: string; count: number }[];
  temporalHits: TemporalMarkerHit[];
  temporalKinds: TemporalKindCount[];
  notes: readonly string[];
}

const INTERIORITY_KINDS: readonly InteriorityKind[] = [
  "cognition", "emotion", "perception", "volition",
];

const TEMPORAL_KINDS: readonly TemporalMarkerKind[] = [
  "proximal", "distal", "sequence", "frequency-or-duration",
];

function phraseHits(
  parsed: ParsedInput,
  phrases: readonly string[],
): { phrase: string; lineIndex: number; tokenIndex: number; inDialogue: boolean }[] {
  const sorted = [...phrases].sort(
    (a, b) => b.split(" ").length - a.split(" ").length,
  );
  const hits: {
    phrase: string; lineIndex: number; tokenIndex: number; inDialogue: boolean;
  }[] = [];
  parsed.analysisByLine.forEach((tokens, lineIndex) => {
    let i = 0;
    while (i < tokens.length) {
      let matched: string | null = null;
      for (const phrase of sorted) {
        const words = phrase.split(" ");
        if (i + words.length > tokens.length) continue;
        const slice = tokens.slice(i, i + words.length);
        if (
          slice.every(
            (token, j) =>
              token.word === words[j] &&
              token.inDialogue === tokens[i].inDialogue,
          )
        ) {
          matched = phrase;
          break;
        }
      }
      if (matched) {
        hits.push({
          phrase: matched,
          lineIndex,
          tokenIndex: tokens[i].tokenIndex,
          inDialogue: tokens[i].inDialogue,
        });
        i += matched.split(" ").length;
      } else {
        i += 1;
      }
    }
  });
  return hits;
}

function interiority(
  parsed: ParsedInput,
  occurrences: readonly PronounOccurrence[],
  phrases: readonly VerbPhrase[],
): InteriorityResult {
  const hits: InteriorityHit[] = [];
  for (const phrase of phrases) {
    const kind = INTERIORITY_VERBS[phrase.headWord];
    if (!kind || parsed.excluded.has(phrase.headWord)) continue;
    hits.push({
      word: phrase.headWord,
      kind,
      lineIndex: phrase.lineIndex,
      tokenIndex: phrase.tokenIndex,
      category: phrase.category,
      inDialogue: phrase.inDialogue,
      subjectGroup: phrase.subjectGroup,
    });
  }
  const kindCounts = (pool: readonly InteriorityHit[]): InteriorityKindCount[] => {
    const counts = new Map<InteriorityKind, number>();
    for (const hit of pool) {
      counts.set(hit.kind, (counts.get(hit.kind) ?? 0) + 1);
    }
    return sortedCounts(counts, INTERIORITY_KINDS).map(({ key, count }) => ({
      kind: key,
      count,
    }));
  };
  const narrationHits = hits.filter((h) => !h.inDialogue);
  const subjectCounts = new Map<PersonGroup, number>();
  for (const hit of narrationHits) {
    if (!hit.subjectGroup) continue;
    subjectCounts.set(hit.subjectGroup, (subjectCounts.get(hit.subjectGroup) ?? 0) + 1);
  }
  const subjectTotal = [...subjectCounts.values()].reduce((a, b) => a + b, 0);

  const temporalHits: TemporalMarkerHit[] = [];
  {
    const byPhrase = new Map(TEMPORAL_MARKERS.map((m) => [m.phrase, m.kind]));
    for (const hit of phraseHits(
      parsed,
      TEMPORAL_MARKERS.map((m) => m.phrase),
    )) {
      if (parsed.excluded.has(hit.phrase)) continue;
      temporalHits.push({
        phrase: hit.phrase,
        kind: byPhrase.get(hit.phrase) ?? "sequence",
        lineIndex: hit.lineIndex,
        tokenIndex: hit.tokenIndex,
        inDialogue: hit.inDialogue,
      });
    }
  }
  const temporalKinds: TemporalKindCount[] = TEMPORAL_KINDS.map((kind) => ({
    kind,
    narrationCount: temporalHits.filter(
      (h) => h.kind === kind && !h.inDialogue,
    ).length,
    dialogueCount: temporalHits.filter(
      (h) => h.kind === kind && h.inDialogue,
    ).length,
  })).filter((entry) => entry.narrationCount + entry.dialogueCount > 0);

  const freeIndirectCandidates: FreeIndirectCandidate[] = [];
  const directAddressCandidates: DirectAddressCandidate[] = [];
  const occurrencesByLine = groupByLine(occurrences);
  const phrasesByLine = groupByLine(phrases);
  const temporalByLine = groupByLine(temporalHits);
  for (const line of parsed.lines) {
    if (!line.written) continue;
    const narrationOccurrences = (
      occurrencesByLine.get(line.index) ?? []
    ).filter((o) => !o.inDialogue);
    const narrationPhrases = (phrasesByLine.get(line.index) ?? []).filter(
      (p) => !p.inDialogue,
    );
    const hasThirdPerson = narrationOccurrences.some(
      (o) => o.group === "third",
    );
    const hasPastFrame = narrationPhrases.some(
      (p) =>
        p.finite && (p.category === "past" || p.category === "conditional"),
    );
    const proximal = (temporalByLine.get(line.index) ?? []).filter(
      (h) => !h.inDialogue && h.kind === "proximal",
    );
    const reasons: string[] = [];
    if (line.narrationQuestion) {
      reasons.push("question mark in the narration");
    }
    if (line.narrationExclamation) {
      reasons.push("exclamation mark in the narration");
    }
    for (const hit of proximal) {
      reasons.push(`proximal deictic "${hit.phrase}" in the narration`);
    }
    if (hasThirdPerson && hasPastFrame && reasons.length > 0) {
      freeIndirectCandidates.push({
        lineIndex: line.index,
        text: line.text.trim(),
        reasons: [
          "third-person narration pronouns",
          "past or conditional finite phrase",
          ...reasons,
        ],
      });
    }
    const secondPerson = narrationOccurrences.filter(
      (o) => o.group === "second",
    );
    if (secondPerson.length > 0) {
      const addressReasons = [
        `${secondPerson.length} second-person ${plural(secondPerson.length, "pronoun")} in the narration`,
      ];
      if (narrationPhrases.some((p) => p.category === "imperative")) {
        addressReasons.push("imperative phrase in the narration");
      }
      if (line.narrationQuestion) {
        addressReasons.push("question mark in the narration");
      }
      directAddressCandidates.push({
        lineIndex: line.index,
        text: line.text.trim(),
        secondPersonCount: secondPerson.length,
        reasons: addressReasons,
      });
    }
  }

  const narratorIntrusions = phraseHits(parsed, NARRATOR_INTRUSION_PHRASES)
    .filter((hit) => !hit.inDialogue)
    .map((hit) => ({
      phrase: hit.phrase,
      lineIndex: hit.lineIndex,
      tokenIndex: hit.tokenIndex,
    }));

  let existentialThereCount = 0;
  parsed.analysisByLine.forEach((tokens) => {
    tokens.forEach((token, i) => {
      if (token.inDialogue || token.word !== "there") return;
      const next = tokens[i + 1];
      if (
        next &&
        !next.inDialogue &&
        (BE_PRESENT.has(next.word) || BE_PAST.has(next.word) ||
          next.word === "is/has")
      ) {
        existentialThereCount += 1;
      }
    });
  });

  const speechWords = new Map<string, number>();
  let speechVerbCount = 0;
  for (const phrase of phrases) {
    if (phrase.inDialogue) continue;
    if (!SPEECH_VERBS.includes(phrase.headWord)) continue;
    speechVerbCount += 1;
    speechWords.set(
      phrase.headWord,
      (speechWords.get(phrase.headWord) ?? 0) + 1,
    );
  }

  const notes: string[] = [];
  if (freeIndirectCandidates.length > 0) {
    notes.push(
      "Free-indirect candidates carry the observable marks together, with a conditional read as future viewed from a past moment; a narrator's own rhetorical question carries the same marks, so each candidate is the writer's to confirm.",
    );
  }
  if (narrationHits.length > 0) {
    notes.push(
      "Interiority verbs report inner access without naming whose mind it is; limited and omniscient third-person narration are not distinguished here.",
    );
  }
  if (temporalHits.length > 0) {
    notes.push(
      "Temporal markers are candidates: several are ordinary words with other jobs, and list membership is the whole evidence for each match.",
    );
  }
  return {
    hits,
    narrationKinds: kindCounts(narrationHits),
    dialogueKinds: kindCounts(hits.filter((h) => h.inDialogue)),
    narrationBySubjectGroup: sortedCounts(subjectCounts, PERSON_GROUPS).map(
      ({ key, count }) => ({
        group: key,
        count,
        share: share(count, subjectTotal),
      }),
    ),
    freeIndirectCandidates,
    directAddressCandidates,
    narratorIntrusions,
    existentialThereCount,
    speechVerbCount,
    speechVerbWords: [...speechWords.entries()]
      .map(([word, count]) => ({ word, count }))
      .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word)),
    temporalHits,
    temporalKinds,
    notes,
  };
}

/** Interiority, distance candidates, and temporal framing. */
export function analyzeInteriority(
  input: NarrativeDepthTextInput,
): InteriorityResult {
  const parsed = parseInput(input);
  return interiority(parsed, readPronouns(parsed), readVerbPhrases(parsed));
}

/* ------------------------------------------------------------------ */
/* Combined analysis                                                   */
/* ------------------------------------------------------------------ */

export interface NarrativeDepthAnalysis {
  version: string;
  pointOfView: PointOfViewResult;
  tenseAspect: TenseAspectResult;
  movement: NarrativeMovementResult;
  interiority: InteriorityResult;
  /** Descriptive summary lines; contains no grade language. */
  summary: readonly string[];
  assumptions: readonly string[];
  notes: readonly string[];
}

const ASSUMPTIONS: readonly string[] = [
  "Point of view and tense live partly in a reading, not only in spelling: generic \"you\", editorial or royal \"we\", and singular \"they\" are counted as written, without guessing who they point at.",
  "Dialogue inside quotation marks (or opening with an em dash) is counted apart from narration, so a character's \"I\" and present-tense speech do not move the narration reading. Straight single quotes are spelled like apostrophes and are not read as dialogue.",
  "The verb lexicon is an original authored starting vocabulary. A verb it does not list stays invisible until the writer adds it through the input options, and base forms after noun subjects (\"birds sing\") are undercounted rather than guessed at.",
  "Forms spelled alike in present and past (\"read\", \"put\", \"set\") are reported as ambiguous unless the subject settles them, and contracted is/has before a participle leaves its aspect open.",
  "A line's leading person and tense summarize its pronouns and finite verb phrases; ties and pronoun-free lines contribute no single leading reading, and blank lines neither extend nor break a run.",
  "Varieties of English carry pronoun and auxiliary systems of their own — \"y'all\" reads as second-person plural and \"ain't\" as a negated finite auxiliary whose tense stays open — described as systems, never as departures.",
  "Interiority verbs report inner access without naming whose mind it is, so limited and omniscient third-person narration are not distinguished here.",
];

const PERSON_GROUP_NAMES: Readonly<Record<PersonGroup, string>> = {
  first: "first person",
  second: "second person",
  third: "third person",
  indefinite: "indefinite",
};

/** All readings over one shared parse of the input. */
export function analyzeNarrativeDepth(
  input: NarrativeDepthTextInput,
): NarrativeDepthAnalysis {
  const parsed = parseInput(input);
  const occurrences = readPronouns(parsed);
  const phrases = readVerbPhrases(parsed);
  const pov = pointOfView(parsed);
  const tense = tenseAspect(parsed, phrases);
  const movementResult = narrativeMovement(
    parsed, pov, tense, occurrences, phrases,
  );
  const interiorityResult = interiority(parsed, occurrences, phrases);

  const summary: string[] = [];
  if (pov.writtenLineCount === 0) {
    summary.push(
      "No written lines yet. Person, tense, and temporal framing will appear as lines arrive.",
    );
  } else {
    summary.push(
      `${pov.writtenLineCount} written ${plural(pov.writtenLineCount, "line")}, ${pov.wordCount} ${plural(pov.wordCount, "word")}, ${pov.dialogueWordCount} of them in dialogue.`,
    );
    const leadingGroups = pov.narration.leadingSubjectGroups;
    if (leadingGroups.length > 0) {
      summary.push(
        `Narration subject pronouns lead with ${leadingGroups
          .map((group) => PERSON_GROUP_NAMES[group])
          .join(" and ")} (${pov.narration.subjectPronounCount} subject ${plural(pov.narration.subjectPronounCount, "pronoun")} in the narration).`,
      );
    } else if (pov.narration.pronounCount > 0) {
      summary.push(
        `The narration carries ${pov.narration.pronounCount} ${plural(pov.narration.pronounCount, "pronoun")} but no subject pronouns, so its person reads from object and possessive forms.`,
      );
    }
    const leadingTenses = tense.narration.leadingFiniteCategories;
    if (leadingTenses.length > 0) {
      summary.push(
        `Finite narration verb phrases lead with ${leadingTenses.join(" and ")} (${tense.narration.finiteCount} finite of ${tense.narration.phraseCount} narration ${plural(tense.narration.phraseCount, "phrase")}).`,
      );
    }
    if (movementResult.tense.transitions.length > 0) {
      const first = movementResult.tense.transitions[0];
      summary.push(
        `The leading narration tense changes ${movementResult.tense.transitions.length} ${plural(movementResult.tense.transitions.length, "time")}, first from ${first.from} to ${first.to} between lines ${first.fromLineIndex + 1} and ${first.toLineIndex + 1}.`,
      );
    }
    if (movementResult.person.transitions.length > 0) {
      summary.push(
        `The leading narration person changes ${movementResult.person.transitions.length} ${plural(movementResult.person.transitions.length, "time")} across the written lines.`,
      );
    }
    if (interiorityResult.freeIndirectCandidates.length > 0) {
      summary.push(
        `${interiorityResult.freeIndirectCandidates.length} free-indirect ${plural(interiorityResult.freeIndirectCandidates.length, "candidate")} where third-person past or conditional narration carries a question, an exclamation, or a proximal deictic.`,
      );
    }
    if (interiorityResult.hits.length > 0) {
      const narrationInteriority = interiorityResult.hits.filter(
        (h) => !h.inDialogue,
      ).length;
      summary.push(
        `${narrationInteriority} interiority ${plural(narrationInteriority, "verb")} in the narration report inner access, beside ${interiorityResult.speechVerbCount} speech-verb ${plural(interiorityResult.speechVerbCount, "phrase")}.`,
      );
    }
    const declared = movementResult.declared;
    if (declared) {
      const parts: string[] = [];
      if (declared.declaredPerson) {
        parts.push(
          `${declared.personMatchingLines} ${plural(declared.personMatchingLines, "line")} lead with the declared ${PERSON_GROUP_NAMES[declared.declaredPerson]} narration and ${declared.personOtherLines} lead otherwise`,
        );
      }
      if (declared.declaredTense) {
        parts.push(
          `${declared.tenseMatchingLines} ${plural(declared.tenseMatchingLines, "line")} lead with the declared ${declared.declaredTense} tense and ${declared.tenseOtherLines} lead otherwise`,
        );
      }
      if (parts.length > 0) summary.push(`${parts.join("; ")}.`);
    }
  }

  const notes = [
    ...new Set([
      ...pov.notes,
      ...tense.notes,
      ...movementResult.notes,
      ...interiorityResult.notes,
    ]),
  ];

  return {
    version: NARRATIVE_DEPTH_VERSION,
    pointOfView: pov,
    tenseAspect: tense,
    movement: movementResult,
    interiority: interiorityResult,
    summary,
    assumptions: ASSUMPTIONS,
    notes,
  };
}
