// VersoPad register depth (wave 13, lane 8) — register / formality
// description for the Word Lab. Original logic and hand-authored
// tables; no external assets, datasets, or copied dictionary text.
//
// Descriptive, never prescriptive: this module reports the surface
// texture of a passage — formal-leaning connectors and vocabulary,
// contractions and discourse markers, slang, literary/archaic forms,
// technical vocabulary, politeness formulas, texting forms — as
// counted signals with evidence spans the writer can inspect. It
// produces no overall formality verdict, no quality judgment, and no
// suggested replacements: a legal letter, a hook, a grandmother's
// dialogue, and a lab report each legitimately live in a different
// register, and mixing registers (code-switching between verse and
// chorus, narrator and character, scene and letter) is a craft
// choice the segment view describes rather than faults.
//
// Honesty rules, mirroring slang.ts / starterLexicon.ts /
// wordFamilies.ts:
// - Every signal is a candidate reading of surface form. Context,
//   speaker, genre, quotation, and irony can reverse a reading
//   ("per se" in a joke, slang in a professor's mouth), so evidence
//   spans are always returned alongside counts.
// - Ambiguous forms whose register depends on sense (cool, fire,
//   sick, cap, like, pretty) are excluded from text counts unless
//   the caller opts in; they are still reported as excluded, and
//   classifyRegisterTerm names the ambiguity instead of guessing.
// - Spoken reductions and variety forms (gonna, y'all, finna,
//   ain't) are systematic features of spoken varieties. They are
//   counted as conversational texture in writing, never as errors,
//   and dialect grammar itself (aspect, negation, copula patterns)
//   is deliberately not detected or labeled here at all.
// - Most words in any passage are register-neutral. The profile
//   states what share of tokens carried any signal at all, so a
//   handful of markers is never dressed up as the whole text.
// - Structural heuristics say "candidate" where spelling cannot
//   decide: passive-voice candidates (adjectival participles look
//   the same), nominalization candidates (suffix reading, not
//   etymology), sentence fragments by length alone.
// - The caller's own register lexicon (saved words, a domain
//   glossary, starterLexicon tags via registerLexiconFromTagged)
//   wins over the built-in tables term for term: the writer's
//   tagging of their own vocabulary is the authority here.
//
// Scope: English surface forms. Text in other languages mostly
// reads unmarked here, which the marked-token share makes visible
// rather than disguising as a register finding.
//
// Pure functions only: no storage, no DOM, no clock, no randomness.
// PRIVACY: same limit as codex.ts — callers must not compute or
// store register profiles for locked private documents.

import { clampLimit } from "./modes";

// ---------------------------------------------------------------------------
// Vocabulary of the model
// ---------------------------------------------------------------------------

/** Built-in tables are hand-authored guidance; slang moves fast. */
export const REGISTER_TABLES_VERSION = "register-depth-1";
export const REGISTER_TABLES_REVIEW_DUE = "2027-06-29";

/**
 * Signal leanings. "conversational" (contractions, discourse
 * markers, direct address, questions) is kept distinct from
 * "informal" vocabulary and from "slang": a passage can sound
 * spoken without being slangy, and slang can appear in otherwise
 * formal writing. Aligns with starterLexicon registers plus the
 * conversational texture those tags do not cover.
 */
export type RegisterLeaning =
  | "formal"
  | "conversational"
  | "informal"
  | "slang"
  | "literary"
  | "technical";

export const REGISTER_LEANINGS: readonly RegisterLeaning[] = [
  "formal", "conversational", "informal", "slang", "literary", "technical",
];

export type RegisterFamily =
  | "formal-vocabulary"
  | "formal-connectors"
  | "formal-subordination"
  | "academic-hedging"
  | "nominalization"
  | "passive-candidate"
  | "politeness"
  | "contraction"
  | "spoken-reduction"
  | "discourse-marker"
  | "sentence-opener"
  | "direct-address"
  | "question"
  | "exclamation"
  | "informal-vocabulary"
  | "phrasal-verb"
  | "interjection"
  | "emphasis"
  | "texting"
  | "strong-language"
  | "slang"
  | "literary-archaic"
  | "technical-vocabulary"
  | "caller-lexicon";

export interface RegisterFamilyInfo {
  family: RegisterFamily;
  label: string;
  /** Leaning most signals in this family carry. */
  typicalLeaning: RegisterLeaning;
  /** What the family describes, in plain descriptive terms. */
  description: string;
}

export const REGISTER_FAMILIES: readonly RegisterFamilyInfo[] = [
  { family: "formal-vocabulary", label: "Formal-leaning vocabulary", typicalLeaning: "formal", description: "Words more common in formal, legal, or official writing (utilize, commence, hereby) than in everyday speech." },
  { family: "formal-connectors", label: "Formal connectors", typicalLeaning: "formal", description: "Linking formulas of structured prose (furthermore, in accordance with, as a result)." },
  { family: "formal-subordination", label: "Formal subordination", typicalLeaning: "formal", description: "Clause-joining forms associated with written argument (whereas, albeit, provided that)." },
  { family: "academic-hedging", label: "Academic hedging", typicalLeaning: "formal", description: "Qualifiers that soften a claim in scholarly style (arguably, tends to, to some extent)." },
  { family: "nominalization", label: "Nominalization candidates", typicalLeaning: "formal", description: "Action or quality packed into a noun by suffix (development, awareness, refusal) — a hallmark texture of formal and bureaucratic prose. Suffix reading only." },
  { family: "passive-candidate", label: "Passive-voice candidates", typicalLeaning: "formal", description: "Be-verb (or get) plus past participle (was established, got fired). Adjectival participles look identical, so these are candidates." },
  { family: "politeness", label: "Politeness formulas", typicalLeaning: "formal", description: "Deference and courtesy formulas (please, would you mind, respectfully). Politeness is its own axis: it also lives in casual speech (thanks, sorry)." },
  { family: "contraction", label: "Contractions", typicalLeaning: "conversational", description: "Shortened auxiliary forms (don't, we're, it'll). Possessive 's is not counted." },
  { family: "spoken-reduction", label: "Spoken reductions", typicalLeaning: "conversational", description: "Written forms of spoken reductions (gonna, wanna, y'all, finna). Systematic features of spoken varieties, described as texture." },
  { family: "discourse-marker", label: "Discourse markers", typicalLeaning: "conversational", description: "Spoken signposts that manage the conversation (well, look, you know, actually)." },
  { family: "sentence-opener", label: "And/But sentence openers", typicalLeaning: "conversational", description: "Sentences opened with And or But, a rhythm of speech and storytelling rather than formal prose." },
  { family: "direct-address", label: "Direct address", typicalLeaning: "conversational", description: "Second-person address (you, your) speaking to a listener or reader. Formal letters use it too; density is the texture." },
  { family: "question", label: "Questions", typicalLeaning: "conversational", description: "Sentences ending in a question mark — dialogue and direct appeal, or rhetorical questions in formal argument." },
  { family: "exclamation", label: "Exclamations", typicalLeaning: "conversational", description: "Sentences ending in an exclamation mark, carrying spoken emphasis." },
  { family: "informal-vocabulary", label: "Informal vocabulary", typicalLeaning: "informal", description: "Everyday casual word choices and clipped forms (stuff, a bunch of, info, fridge)." },
  { family: "phrasal-verb", label: "Colloquial phrasal verbs", typicalLeaning: "informal", description: "Verb-plus-particle forms with a casual lean (hang out, figure out, mess up). Many other phrasal verbs are neutral or formal and are not counted." },
  { family: "interjection", label: "Interjections", typicalLeaning: "conversational", description: "Standalone spoken reactions (wow, hey, yeah, hmm)." },
  { family: "emphasis", label: "Typographic emphasis", typicalLeaning: "informal", description: "ALL-CAPS words, repeated letters (sooo), repeated punctuation (!!), and emoji — emphasis carried by the typing itself." },
  { family: "texting", label: "Texting forms", typicalLeaning: "informal", description: "Abbreviations of messaging and online writing (lol, btw, idk, tbh)." },
  { family: "strong-language", label: "Strong language", typicalLeaning: "informal", description: "Profanity and insults. Intensity varies widely by community and context; counted descriptively, never as a fault." },
  { family: "slang", label: "Slang", typicalLeaning: "slang", description: "In-group and current slang (bruh, lowkey, no cap). Slang dates quickly and belongs to communities; tags are guidance." },
  { family: "literary-archaic", label: "Literary / archaic forms", typicalLeaning: "literary", description: "Older or poetic forms kept for voice and period (thou, hath, perchance, alas)." },
  { family: "technical-vocabulary", label: "Technical / academic vocabulary", typicalLeaning: "technical", description: "Domain and scholarly terms (hypothesis, methodology, paradigm). A caller's own glossary describes their field better than this starter set." },
  { family: "caller-lexicon", label: "Writer-tagged terms", typicalLeaning: "informal", description: "Terms from the caller's own register lexicon, with the leaning the writer assigned." },
];

const FAMILY_SET = new Set<string>(REGISTER_FAMILIES.map((f) => f.family));
const LEANING_SET = new Set<string>(REGISTER_LEANINGS);

/** Below this many words a profile is labelled a small sample. */
export const DEFAULT_SMALL_SAMPLE_WORDS = 50;
/** Below this many signals no most-frequent leaning is named. */
export const MIN_SIGNALS_FOR_LEANING = 8;
/** Default evidence cap; counts always cover the whole text. */
export const DEFAULT_MAX_SIGNALS = 500;
/** Default word cap for one analysis; truncation is reported. */
export const DEFAULT_MAX_WORDS = 60000;
/** Sentence-length buckets: short <= 5 words, long >= 25 words. */
export const SHORT_SENTENCE_MAX_WORDS = 5;
export const LONG_SENTENCE_MIN_WORDS = 25;
/** Words at least this many letters count as long words. */
export const LONG_WORD_MIN_LETTERS = 8;

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface RegisterLexiconEntry {
  /** Word or phrase, e.g. "utilize" or "in accordance with". */
  term: string;
  leaning: RegisterLeaning;
  /** Defaults from the leaning when omitted. */
  family?: RegisterFamily;
  note?: string;
  /**
   * Sense-dependent form (cool, fire, cap): excluded from text
   * counts unless options.includeAmbiguous, still named by
   * classifyRegisterTerm.
   */
  ambiguous?: boolean;
  /** Only counts at the start of a sentence (well, look, so). */
  sentenceInitialOnly?: boolean;
}

export interface RegisterOptions {
  /** Writer-tagged terms; win over built-in tables term for term. */
  lexicon?: readonly RegisterLexiconEntry[];
  /** Count ambiguous sense-dependent forms too. Default false. */
  includeAmbiguous?: boolean;
  /** Allowlist of signal families. Default: all. */
  families?: readonly RegisterFamily[];
  /** Families to leave out (applied after the allowlist). */
  excludeFamilies?: readonly RegisterFamily[];
  /** Evidence list cap (max 1000). Default 500; counts are never capped. */
  maxSignals?: number;
  /** Word cap for one analysis. Default 60000. */
  maxWords?: number;
  /** Small-sample word threshold. Default 50. */
  smallSampleWords?: number;
}

export interface RegisterSignal {
  family: RegisterFamily;
  leaning: RegisterLeaning;
  /** Original text slice, for highlight rendering. */
  text: string;
  /** Normalized form (lowercase, curly apostrophes folded). */
  form: string;
  /** Character offsets into the analyzed text. */
  start: number;
  end: number;
  /** 0-based line and sentence the signal starts in (-1 if none). */
  lineIndex: number;
  sentenceIndex: number;
  /** Why this counts, in plain descriptive terms. */
  note: string;
  source: "built-in" | "caller" | "structure";
}

export interface RegisterFormCount {
  form: string;
  family: RegisterFamily;
  leaning: RegisterLeaning;
  count: number;
}

export interface RegisterFamilySummary {
  family: RegisterFamily;
  label: string;
  count: number;
  per100Words: number | null;
  /** Share of all signals, 0..1. */
  shareOfSignals: number | null;
  /** Most frequent forms in this family (count desc, then A-Z). */
  examples: RegisterFormCount[];
}

export interface RegisterLeaningSummary {
  leaning: RegisterLeaning;
  count: number;
  per100Words: number | null;
  shareOfSignals: number | null;
}

export type RegisterMix =
  | "no-signals"
  | "few-signals"
  | "mostly-one-leaning"
  | "mixed";

export interface RegisterMetrics {
  meanWordsPerSentence: number | null;
  medianWordsPerSentence: number | null;
  shortSentenceShare: number | null;
  longSentenceShare: number | null;
  meanWordsPerLine: number | null;
  meanWordLetters: number | null;
  longWordShare: number | null;
  contractionRatePer100Words: number | null;
  nominalizationRatePer100Words: number | null;
  passiveCandidateRatePer100Words: number | null;
  questionSentenceShare: number | null;
  exclamationSentenceShare: number | null;
  firstPersonRatePer100Words: number | null;
  secondPersonRatePer100Words: number | null;
  capsWordShare: number | null;
  ellipsisCount: number;
  emojiCount: number;
}

export interface RegisterProfile {
  wordCount: number;
  numberCount: number;
  sentenceCount: number;
  lineCount: number;
  paragraphCount: number;
  sampleStatus: "empty" | "small-sample" | "sample";
  signalCount: number;
  /** Evidence spans, in text order, capped by options.maxSignals. */
  signals: RegisterSignal[];
  /** True when the evidence list was capped (counts are complete). */
  signalsTruncated: boolean;
  /** True when options.maxWords cut the analysis short. */
  truncatedByWordCap: boolean;
  /** Distinct tokens covered by at least one signal. */
  markedTokenCount: number;
  /** Share of word tokens carrying any signal; the rest is unmarked. */
  markedTokenShare: number | null;
  /** Every family, canonical order, zero counts included. */
  families: RegisterFamilySummary[];
  /** Every leaning, canonical order, zero counts included. */
  leanings: RegisterLeaningSummary[];
  /** All distinct signal forms, count desc then A-Z. */
  signalForms: RegisterFormCount[];
  /**
   * The leaning with the most signals, named only when there are
   * enough signals and a clear plurality. A description of the
   * signal mix, not a classification of the passage.
   */
  mostFrequentLeaning: RegisterLeaning | null;
  mix: RegisterMix;
  metrics: RegisterMetrics;
  /** Ambiguous forms seen but excluded from counts (unless opted in). */
  excludedAmbiguousForms: RegisterFormCount[];
  /** Plain descriptive summary lines; never a verdict. */
  summary: string[];
  caveats: string[];
}

export interface RegisterToken {
  /** Original text slice. */
  text: string;
  /** Normalized: lowercase, curly apostrophes folded to '. */
  normalized: string;
  start: number;
  end: number;
  lineIndex: number;
  sentenceIndex: number;
  kind: "word" | "number";
  /** All-caps word of at least two letters (STOP, NASA). */
  isCaps: boolean;
}

export interface RegisterSentence {
  text: string;
  start: number;
  end: number;
  /** Terminal punctuation cluster (".", "?!", "..."), or "". */
  terminal: string;
  wordCount: number;
}

// ---------------------------------------------------------------------------
// Built-in tables (hand-authored; original wording in every note)
// ---------------------------------------------------------------------------

interface TableGroup {
  family: RegisterFamily;
  leaning: RegisterLeaning;
  note: string;
  ambiguous?: boolean;
  /** Only counts at the start of a sentence (well, look, so). */
  sentenceInitialOnly?: boolean;
  terms: readonly string[];
}

const TABLES: readonly TableGroup[] = [
  {
    family: "formal-vocabulary", leaning: "formal",
    note: "Formal-leaning word choice, more at home in official or written prose than in speech.",
    terms: [
      "utilize", "utilise", "commence", "terminate", "purchase", "assist",
      "assistance", "inquire", "inquiry", "enquire", "enquiry", "obtain",
      "acquire", "require", "requirement", "sufficient", "approximately",
      "demonstrate", "indicate", "reside", "residence", "depart", "departure",
      "endeavor", "endeavour", "ascertain", "contemplate", "facilitate",
      "implement", "undertake", "possess", "retain", "submit", "notify",
      "inform", "request", "deem", "regard", "constitute", "comprise",
      "regarding", "concerning", "numerous", "additional", "subsequent",
      "prior", "considerable", "substantial", "evident", "apparent",
      "appropriate", "suitable", "hereby", "herein", "hereafter",
      "herewith", "thereby", "whereby", "wherein", "thereof", "thereto",
      "aforementioned", "pursuant", "initially", "ultimately", "primarily",
      "particularly", "specifically", "inevitably", "previously",
      "whilst",
      "per se", "ad hoc", "de facto", "de jure", "inter alia",
      "prima facie", "bona fide", "vice versa", "status quo",
      "modus operandi", "quid pro quo", "sine qua non",
    ],
  },
  {
    family: "formal-connectors", leaning: "formal",
    note: "Linking formula of structured, written argument.",
    terms: [
      "furthermore", "moreover", "nevertheless", "nonetheless",
      "consequently", "accordingly", "hence", "thus", "therefore",
      "subsequently",
      "in addition", "in conclusion", "in summary", "to summarize",
      "as a result", "as a consequence", "for this reason", "in contrast",
      "in particular", "for instance", "in other words",
      "in accordance with", "with respect to", "with regard to",
      "in relation to", "in the event that", "due to the fact that",
      "in order to", "prior to", "subsequent to", "in the absence of",
      "in the presence of", "it is important to note",
      "it should be noted", "please note", "as mentioned above",
      "as stated above", "in light of", "by means of",
      "for the purpose of", "on the basis of", "despite the fact that",
      "owing to", "a number of", "the majority of", "in most cases",
    ],
  },
  {
    family: "formal-subordination", leaning: "formal",
    note: "Clause-joining form associated with written argument.",
    terms: [
      "whereas", "albeit", "notwithstanding",
      "provided that", "inasmuch as", "insofar as", "notwithstanding that",
      "given that", "in the event of", "in case of",
    ],
  },
  {
    family: "academic-hedging", leaning: "formal",
    note: "Qualifier that softens a claim in scholarly style.",
    terms: [
      "arguably", "presumably", "generally", "typically", "relatively",
      "perhaps", "tend to", "tends to", "appears to", "appear to",
      "it appears", "in general", "for the most part", "to some extent",
      "to a certain extent", "may well",
    ],
  },
  {
    family: "politeness", leaning: "formal",
    note: "Politeness or deference formula. Politeness is its own axis and also lives in casual speech.",
    terms: [
      "please", "thank you", "excuse me", "pardon me", "would you mind",
      "could you please", "would you please", "i would appreciate",
      "kindly", "sir", "madam", "respectfully", "sincerely",
      "with gratitude", "much obliged", "if you please", "after you",
      "bless you", "mr", "mrs", "ms", "dr",
      "dear sir", "dear madam", "dear sir or madam",
      "to whom it may concern", "yours sincerely", "yours faithfully",
      "respectfully yours", "sincerely yours",
    ],
  },
  {
    family: "politeness", leaning: "conversational",
    note: "Casual politeness formula — courtesy in a spoken register.",
    terms: ["thanks", "sorry", "ma'am", "no problem", "my bad"],
  },
  {
    family: "spoken-reduction", leaning: "conversational",
    note: "Written form of a spoken reduction. A systematic feature of spoken varieties, counted as conversational texture.",
    terms: [
      "gonna", "wanna", "gotta", "kinda", "sorta", "dunno", "gimme",
      "lemme", "outta", "lotta", "lotsa", "shoulda", "coulda", "woulda",
      "musta", "mighta", "whatcha", "gotcha", "betcha", "tryna",
      "finna", "imma", "boutta", "y'all", "ain't", "cuz", "coz",
      "d'ya", "g'day",
    ],
  },
  {
    family: "discourse-marker", leaning: "conversational",
    sentenceInitialOnly: true,
    note: "Sentence-opening spoken signpost that manages the conversation.",
    terms: [
      "well", "look", "listen", "so", "now", "right", "okay", "ok",
      "see", "say", "hey",
    ],
  },
  {
    family: "discourse-marker", leaning: "conversational",
    note: "Spoken signpost; each of these also has neutral written uses, so this is a candidate reading.",
    terms: [
      "actually", "basically", "literally", "honestly", "seriously",
      "anyway", "anyhow", "i mean", "you know",
    ],
  },
  {
    family: "interjection", leaning: "conversational",
    note: "Standalone spoken reaction.",
    terms: [
      "wow", "oh", "ah", "uh", "um", "er", "hmm", "oops", "yay",
      "yikes", "whoa", "huh", "yeah", "yep", "nope", "nah", "uh-huh",
      "mm-hmm", "shh", "psst", "hi", "hiya", "yo", "hey",
    ],
  },
  {
    family: "informal-vocabulary", leaning: "informal",
    note: "Everyday casual word choice or clipped form.",
    terms: [
      "stuff", "thingy", "thingamajig", "a lot", "a lot of", "lots of",
      "a bunch of", "bunch", "kid", "kids", "guy", "guys", "folks",
      "buddy", "pal", "dude", "awesome", "pretty much", "kind of",
      "sort of", "a bit", "a little bit", "loads of", "tons of",
      "heaps of", "big deal", "no big deal", "for real", "whatever",
      "info", "ad", "exam", "gym", "fridge", "photo", "bike", "flu",
      "vet", "doc", "prof", "intro", "outro", "demo", "promo",
      "merch", "selfie", "totally", "super", "grab", "chill",
      "a couple of", "a bit of", "loads", "tons",
    ],
  },
  {
    family: "phrasal-verb", leaning: "informal",
    note: "Colloquial-leaning phrasal verb. Many other phrasal verbs are neutral or formal and are not counted.",
    terms: [
      "hang out", "check out", "check it out", "figure out",
      "figure it out", "show up", "end up",
      "mess up", "screw up", "catch up", "bump into", "run into",
      "put up with", "come up with", "get away with", "deal with",
      "work out", "work it out", "sort out", "sort it out",
      "try out", "eat out", "chill out",
      "freak out", "pass out", "drop out", "sign up", "show off",
      "call off", "put off", "get back", "come back", "go back",
      "pick up", "drop off", "look into", "bring up", "take off",
      "grow up", "wake up", "get up", "clean up", "set up",
    ],
  },
  {
    family: "texting", leaning: "informal",
    note: "Abbreviation of messaging and online writing.",
    terms: [
      "lol", "lmao", "rofl", "omg", "btw", "idk", "imo", "imho",
      "tbh", "ngl", "smh", "fomo", "yolo", "pls", "plz", "thx",
      "thanx", "sup", "wassup", "xoxo", "ttyl", "brb", "gtg", "dm",
      "irl", "afk", "tldr", "asap",
    ],
  },
  {
    family: "texting", leaning: "informal", ambiguous: true,
    note: "Texting shortening, but also a letter name or ordinary word in other contexts.",
    terms: ["u", "ur", "r", "fr", "bc"],
  },
  {
    family: "strong-language", leaning: "informal",
    note: "Strong language. Intensity varies by community and context; counted descriptively.",
    terms: [
      "damn", "dammit", "hell", "crap", "shit", "fuck", "fucking",
      "fucked", "bitch", "bastard", "asshole", "dick", "piss",
      "pissed", "bullshit", "goddamn", "bloody", "bollocks", "arse",
      "motherfucker", "shitty", "crappy", "suck", "sucks", "sucky",
      "stupid", "dumb", "idiot", "moron", "loser", "jerk", "creep",
      "freak",
    ],
  },
  {
    family: "slang", leaning: "slang",
    note: "Slang form. Slang belongs to communities and dates quickly; the tag is guidance, not attestation.",
    terms: [
      "bruh", "fam", "homie", "homies", "shawty", "rizz", "bussin",
      "no cap", "deadass", "lowkey", "highkey", "periodt", "bestie",
      "bae", "stan", "simp", "yeet", "clout", "banger", "slapper",
      "adlib", "ad-lib", "cypher", "ong", "nocap", "gyat", "gyatt",
      "turnt", "hella", "swag", "drippy", "goated", "clapback",
      "shoutout", "glowup", "comeup", "dripcheck", "guap", "bandz",
      "hunnid", "benjis", "bando", "hooptie", "droptop", "glizzy",
      "blicky", "choppa", "mixtape", "beatbox", "punchlines",
      "realness", "cred", "setlist", "tracklist", "moshpit",
    ],
  },
  {
    family: "slang", leaning: "slang", ambiguous: true,
    note: "Slang sense exists, but the ordinary sense is at least as common; counted only on request.",
    terms: [
      "cool", "fire", "sick", "dope", "lit", "cap", "bet", "mood",
      "vibe", "vibes", "flex", "ghost", "salty", "shook", "cringe",
      "sus", "drip", "slay", "tight", "wild", "crazy", "insane",
      "hot", "fresh", "hustle", "grind", "woke", "extra", "basic",
      "shade", "tea", "snatched", "serving", "rent-free",
    ],
  },
  {
    family: "literary-archaic", leaning: "literary",
    note: "Older or poetic form, usually kept for voice, period, or heightened address.",
    terms: [
      "thou", "thee", "thy", "thine", "ye", "hath", "doth", "ere",
      "whence", "hither", "thither", "whither", "henceforth", "verily",
      "forsooth", "lo", "behold", "alas", "o'er", "e'er", "ne'er",
      "'tis", "'twas", "amongst", "amidst", "betwixt", "anon",
      "perchance", "mayhap", "prithee", "woe", "farewell", "beloved",
      "slumber", "lament", "weep",
    ],
  },
  {
    family: "technical-vocabulary", leaning: "technical",
    note: "Academic or domain vocabulary. A writer-supplied glossary describes a specific field better than this starter set.",
    terms: [
      "hypothesis", "hypotheses", "methodology", "empirical",
      "quantitative", "qualitative", "paradigm", "variable",
      "variables", "coefficient", "correlation", "dataset", "analysis",
      "analyses", "framework", "theoretical", "conceptual",
      "phenomenon", "phenomena", "criteria", "criterion", "indices",
      "appendix", "bibliography", "citation", "discourse", "syntax",
      "semantics", "phonology", "morphology", "lexicon", "corpus",
      "corpora", "algorithm", "parameter", "protocol", "interface",
      "infrastructure", "bandwidth", "synergy", "stakeholders",
      "deliverables", "workflow", "onboarding", "scalability",
      "ecosystem", "in situ", "in vitro", "in vivo", "a priori",
      "a posteriori", "ex post facto",
    ],
  },
];

/**
 * Context notes for forms whose register genuinely depends on sense
 * or position. classifyRegisterTerm surfaces these; text counting
 * follows the tables above (ambiguous entries excluded by default).
 */
export const REGISTER_CONTEXT_NOTES: Readonly<Record<string, string>> = {
  cool: "Temperature, composure, or slang approval — sense decides.",
  like: "Comparison, preference, or spoken discourse marker — position and sense decide.",
  pretty: "Attractive, or the informal intensifier in \"pretty much / pretty good\".",
  well: "Health, a water source, or a sentence-opening discourse marker.",
  right: "Correct, direction, entitlement, or a discourse marker opening a sentence.",
  just: "Fair, merely, or recently — a softener in speech, neutral in much writing.",
  actually: "Discourse marker in speech; a neutral contrast word in formal prose.",
  literally: "Strictly literal, or a spoken intensifier for the figurative.",
  basically: "Spoken signpost; in technical writing it can mean \"at the base level\".",
  stuff: "Informal for things in general; a plain verb in cooking and taxidermy.",
  thing: "Neutral noun; informal only in vague uses (\"the thing is\").",
  get: "Everyday verb across registers; phrasal uses (get away with) lean informal.",
  big: "Neutral size word; informal in \"big deal\" and similar formulas.",
  fine: "Acceptable, delicate, or a clipped reply — context decides.",
  great: "Neutral praise; register comes from the surrounding texture.",
  nice: "Neutral praise in modern use; historically it meant precise.",
  super: "Informal intensifier (super happy); also a prefix and a noun.",
  totally: "Informal intensifier in speech; plain adverb in formal prose.",
  really: "Intensifier across registers; density, not presence, is the texture.",
  very: "Intensifier across registers, formal included.",
  so: "Result connector, intensifier, or sentence-opening discourse marker.",
  now: "Time word, or a sentence-opening discourse marker (\"Now, listen\").",
  sorry: "Apology, sympathy, or polite interruption — politeness, not formality by itself.",
  please: "Politeness formula in any register, from a text message to a legal notice.",
  thanks: "Casual politeness; \"thank you\" is the fuller formula.",
  okay: "Agreement or discourse marker; at home in speech and informal writing.",
  yeah: "Spoken agreement; in dialogue it is characterization, not a flaw.",
  hey: "Greeting, attention call, or sentence-opening discourse marker — position decides.",
  chill: "Relaxed, cold, or the phrasal \"chill out\" — sense decides.",
  grab: "Seize, or informal for getting something quickly (grab a coffee).",
  fire: "Flames, dismissal, shooting, or slang praise — sense decides.",
  sick: "Ill, or slang praise — sense decides.",
  cap: "Hat, limit, or slang for a lie (\"no cap\") — sense decides.",
  bet: "Wager, or slang agreement — sense decides.",
  mood: "Emotional state, grammar term, or slang recognition — sense decides.",
  vibe: "Atmosphere in current informal use; older uses are narrower.",
  flex: "Bend, show off in slang, or a work-schedule term — sense decides.",
  ghost: "Spirit, or slang for cutting off contact — sense decides.",
  salty: "Taste, sailor talk, or slang for bitter — sense decides.",
  tea: "Drink, or slang for gossip — sense decides.",
  shade: "Shadow, lamp cover, or slang for a subtle insult — sense decides.",
  basic: "Fundamental, chemistry term, or slang dismissal — sense decides.",
  extra: "Additional, a film performer, or slang for over the top — sense decides.",
  hot: "Temperature, popularity, or slang praise — sense decides.",
  fresh: "New, clean, or slang for stylish — sense decides.",
  tight: "Snug, close, or slang praise — sense decides.",
  wild: "Untamed, chaotic, or slang emphasis — sense decides.",
  crazy: "Chaotic or slang emphasis; also a word with a clinical history, used carefully.",
  insane: "Slang emphasis; also a word with a clinical and legal history, used carefully.",
  rather: "Preference (would rather) or a formal-leaning qualifier (rather formal).",
  somewhat: "Qualifier across registers, formal hedging included.",
  perhaps: "Formal-leaning hedge; \"maybe\" is its everyday counterpart.",
  whilst: "Standard in British formal writing; archaic or literary in most American contexts.",
  amongst: "Standard in British writing; literary-leaning in most American contexts.",
  bloody: "Mild strong language in British use; literal elsewhere.",
  hell: "Place, exclamation, or intensifier — context decides the strength.",
  damn: "Condemnation, exclamation, or intensifier — context decides the strength.",
};

/** Built-in register lexicon, flattened from the tables. */
export const REGISTER_LEXICON: readonly RegisterLexiconEntry[] = TABLES.flatMap(
  (group) =>
    group.terms.map((term) => ({
      term,
      leaning: group.leaning,
      family: group.family,
      note: group.note,
      ...(group.ambiguous ? { ambiguous: true } : {}),
      ...(group.sentenceInitialOnly ? { sentenceInitialOnly: true } : {}),
    })),
);

const DEFAULT_FAMILY_BY_LEANING: Record<RegisterLeaning, RegisterFamily> = {
  formal: "formal-vocabulary",
  conversational: "discourse-marker",
  informal: "informal-vocabulary",
  slang: "slang",
  literary: "literary-archaic",
  technical: "technical-vocabulary",
};

const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

/** Normalize a lexicon term the way tokens are normalized. */
export function normalizeRegisterTerm(term: string): string {
  return term
    .trim()
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, " ")
    .replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, "");
}

/** Sanitize untrusted lexicon data. Invalid entries are dropped. */
export function sanitizeRegisterLexicon(raw: unknown): RegisterLexiconEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: RegisterLexiconEntry[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const term = typeof item.term === "string"
      ? normalizeRegisterTerm(item.term)
      : "";
    const leaning = typeof item.leaning === "string" && LEANING_SET.has(item.leaning)
      ? (item.leaning as RegisterLeaning)
      : null;
    if (!term || !leaning) continue;
    const family = typeof item.family === "string" && FAMILY_SET.has(item.family)
      ? (item.family as RegisterFamily)
      : undefined;
    out.push({
      term,
      leaning,
      ...(family ? { family } : {}),
      ...(typeof item.note === "string" && item.note.trim()
        ? { note: item.note.trim().slice(0, 300) }
        : {}),
      ...(item.ambiguous === true ? { ambiguous: true } : {}),
      ...(item.sentenceInitialOnly === true
        ? { sentenceInitialOnly: true }
        : {}),
    });
  }
  return out;
}

/** Structural view of a starterLexicon entry, so this module stays
 *  standalone while the coordinator can pass STARTER_LEXICON in. */
export interface TaggedRegisterEntry {
  headword: string;
  variants?: readonly string[];
  senses: readonly { register: string }[];
}

/**
 * Adapt register-tagged entries (e.g. starterLexicon) into a caller
 * lexicon. Neutral tags are skipped (unmarked is the honest
 * default), and a term tagged with conflicting leanings across
 * senses or entries is omitted rather than resolved by fiat — it
 * stays unmarked until the writer tags it themselves.
 */
export function registerLexiconFromTagged(
  entries: readonly TaggedRegisterEntry[],
): RegisterLexiconEntry[] {
  const byTerm = new Map<string, RegisterLeaning | "conflict">();
  for (const entry of entries) {
    const leanings = new Set<RegisterLeaning>();
    for (const sense of entry.senses) {
      if (LEANING_SET.has(sense.register)) {
        leanings.add(sense.register as RegisterLeaning);
      }
    }
    if (leanings.size === 0) continue;
    const forms = [entry.headword, ...(entry.variants ?? [])];
    for (const form of forms) {
      const term = normalizeRegisterTerm(form);
      if (!term) continue;
      const leaning = leanings.size === 1 ? [...leanings][0] : "conflict";
      const existing = byTerm.get(term);
      if (existing === undefined) byTerm.set(term, leaning);
      else if (existing !== leaning) byTerm.set(term, "conflict");
    }
  }
  const out: RegisterLexiconEntry[] = [];
  for (const [term, leaning] of byTerm) {
    if (leaning === "conflict") continue;
    out.push({ term, leaning, family: "caller-lexicon" });
  }
  return out.sort((a, b) => a.term.localeCompare(b.term));
}

// ---------------------------------------------------------------------------
// Tokenizing + sentence splitting
// ---------------------------------------------------------------------------

const TOKEN_PATTERN = /[A-Za-z]+(?:['’][A-Za-z]+)*|\d+(?:[.,]\d+)?/g;
const EMOJI_PATTERN = /\p{Extended_Pictographic}/gu;

function lineIndexAt(lineStarts: readonly number[], offset: number): number {
  let lo = 0;
  let hi = lineStarts.length - 1;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (lineStarts[mid] <= offset) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

const TITLE_PATTERN =
  /\b(?:mr|mrs|ms|dr|prof|sr|jr|st|vs|etc|fig|no|vol|pp|al)\./gi;
const INITIAL_PATTERN = /\b[A-Z]\./g;
const DECIMAL_PATTERN = /\d\.\d/g;
const LATIN_ABBREV_PATTERN = /\b(?:e\.g|i\.e|a\.m|p\.m)\./gi;

/**
 * Split text into sentences on terminal punctuation clusters.
 * Titles, initials, decimals, and e.g./i.e. are protected, so
 * abbreviations beyond that list can still split a sentence — a
 * stated heuristic, like voiceFingerprint's. A trailing fragment
 * without terminal punctuation is its own sentence segment.
 * Punctuation-only segments are not sentences.
 */
export function splitRegisterSentences(text: string): RegisterSentence[] {
  if (!text.trim()) return [];
  // Protect abbreviation dots with a same-length placeholder so
  // offsets into the original text stay exact.
  const chars = text.split("");
  const protect = (pattern: RegExp) => {
    for (const match of text.matchAll(pattern)) {
      const start = match.index;
      for (let i = 0; i < match[0].length; i += 1) {
        if (match[0][i] === ".") chars[start + i] = "\u0001";
      }
    }
  };
  protect(TITLE_PATTERN);
  protect(INITIAL_PATTERN);
  protect(DECIMAL_PATTERN);
  protect(LATIN_ABBREV_PATTERN);
  const masked = chars.join("");

  const sentences: RegisterSentence[] = [];
  const terminalPattern = /[.!?…]+["'”’)\]]*/g;
  let segmentStart = 0;
  const pushSegment = (end: number, terminal: string) => {
    const raw = text.slice(segmentStart, end);
    const trimmedStart = segmentStart + (raw.length - raw.trimStart().length);
    const trimmed = raw.trim();
    if (!trimmed) return;
    const wordCount = [...trimmed.matchAll(/[A-Za-z]+(?:['’][A-Za-z]+)*/g)].length;
    if (wordCount === 0) return;
    sentences.push({
      text: trimmed,
      start: trimmedStart,
      end: trimmedStart + trimmed.length,
      terminal,
      wordCount,
    });
  };
  for (const match of masked.matchAll(terminalPattern)) {
    const end = match.index + match[0].length;
    const cluster = match[0].replace(/["'”’)\]]+$/, "");
    pushSegment(end, cluster);
    segmentStart = end;
  }
  if (segmentStart < text.length) pushSegment(text.length, "");
  return sentences;
}

/**
 * Word and number tokens with offsets, line, and sentence indexes.
 * Contractions stay one token; curly apostrophes fold to straight
 * in `normalized` while `text` keeps the original slice.
 */
export function tokenizeRegisterText(text: string): RegisterToken[] {
  return tokenizeWithSentences(text, splitRegisterSentences(text));
}

function tokenizeWithSentences(
  text: string,
  sentences: readonly RegisterSentence[],
): RegisterToken[] {
  const lineStarts = [0];
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === "\n") lineStarts.push(i + 1);
  }
  const tokens: RegisterToken[] = [];
  let sentenceCursor = 0;
  for (const match of text.matchAll(TOKEN_PATTERN)) {
    const start = match.index;
    while (
      sentenceCursor < sentences.length - 1 &&
      start >= sentences[sentenceCursor].end
    ) {
      sentenceCursor += 1;
    }
    const inSentence =
      sentences.length > 0 &&
      start >= sentences[sentenceCursor].start &&
      start < sentences[sentenceCursor].end;
    const raw = match[0];
    const kind = /^\d/.test(raw) ? "number" : "word";
    tokens.push({
      text: raw,
      normalized: raw.toLowerCase().replace(/[’‘]/g, "'"),
      start,
      end: start + raw.length,
      lineIndex: lineIndexAt(lineStarts, start),
      sentenceIndex: inSentence ? sentenceCursor : -1,
      kind,
      isCaps: kind === "word" && raw.length >= 2 && raw === raw.toUpperCase(),
    });
  }
  return tokens;
}

// ---------------------------------------------------------------------------
// Structural detectors
// ---------------------------------------------------------------------------

const CONTRACTION_SUFFIXES = new Set([
  "n't", "'re", "'ve", "'ll", "'d", "'m",
]);
const PRONOUN_S = new Set([
  "it", "that", "there", "here", "what", "who", "he", "she", "let",
]);

/**
 * Contraction reading of a normalized token, or null. Possessive
 * 's is excluded (Mara's coat); pronoun + 's (it's, that's, let's)
 * counts, since those are auxiliary shortenings.
 */
export function contractionForm(normalized: string): string | null {
  const apostrophe = normalized.indexOf("'");
  if (apostrophe <= 0) return null;
  const head = normalized.slice(0, apostrophe);
  const tail = normalized.slice(apostrophe);
  if (tail === "'s") return PRONOUN_S.has(head) ? normalized : null;
  if (tail === "'t" && head.endsWith("n")) return normalized; // don't, can't
  return CONTRACTION_SUFFIXES.has(tail) ? normalized : null;
}

const NOMINALIZATION_EXCEPTIONS = new Set([
  // -tion / -sion that is not a living nominalization for most speakers
  "station", "question", "mention", "function", "condition", "position",
  "tradition", "edition", "ambition", "occasion", "mission", "session",
  "passion", "fashion", "cushion", "nation", "action", "fiction",
  "section", "option", "caption", "auction", "caution", "portion",
  "potion", "lotion", "notion", "motion", "vision", "version",
  "person", "reason", "season", "prison", "poison", "horizon",
  // -ment
  "moment", "comment", "document", "element", "instrument", "experiment",
  "sentiment", "regiment", "cement", "pavement", "basement", "ornament",
  "garment", "fragment", "segment", "pigment", "ailment", "apartment",
  "department", "equipment", "compliment", "complement", "supplement",
  "implement",
  // -ness
  "business", "witness", "harness", "fortress", "mattress", "princess",
  "duchess", "countess", "empress",
  // -ity
  "city", "pity", "university", "charity", "vanity", "gravity",
  "cavity", "entity", "deity", "enmity",
  // -ance / -ence
  "dance", "chance", "glance", "advance", "romance", "finance",
  "distance", "instance", "substance", "audience", "science",
  "silence", "violence", "sentence", "experience", "conscience",
]);

const KNOWN_NOMINALIZATIONS = new Set([
  "refusal", "arrival", "denial", "proposal", "approval", "removal",
  "survival", "betrayal", "portrayal", "dismissal", "renewal",
  "withdrawal", "rehearsal", "appraisal", "disposal", "revival",
  "upheaval", "acquittal", "referral", "deferral",
]);

/**
 * Nominalization candidate reading of a normalized word: the suffix
 * doing the packing ("-tion", "-ness", "-ment", "-ity", "-ance",
 * "-ence", or a known -al nominal), or null. A spelling-based
 * candidate, not etymology; opaque words (station, business,
 * moment) are excepted rather than carved up.
 */
export function nominalizationSuffix(normalized: string): string | null {
  const word = normalized.replace(/'s$/, "");
  if (KNOWN_NOMINALIZATIONS.has(word)) return "-al";
  if (NOMINALIZATION_EXCEPTIONS.has(word)) return null;
  if (word.length >= 7 && /(?:tion|sion)$/.test(word)) {
    return word.endsWith("tion") ? "-tion" : "-sion";
  }
  if (word.length >= 7 && word.endsWith("ness")) return "-ness";
  if (word.length >= 7 && word.endsWith("ment")) return "-ment";
  if (word.length >= 6 && word.endsWith("ity")) return "-ity";
  if (word.length >= 7 && word.endsWith("ance")) return "-ance";
  if (word.length >= 7 && word.endsWith("ence")) return "-ence";
  return null;
}

const BE_VERBS = new Set([
  "am", "is", "are", "was", "were", "be", "been", "being",
]);
const PASSIVE_PRONOUN_S = new Set([
  "it", "that", "there", "what", "who", "he", "she",
]);
const GET_VERBS = new Set(["get", "gets", "got", "getting"]);
const PASSIVE_ADVERBS = new Set([
  "not", "also", "often", "generally", "typically", "usually",
  "frequently", "rarely", "never", "always", "just", "now", "then",
  "first", "finally", "subsequently", "previously", "reportedly",
  "allegedly", "widely", "commonly", "formally", "officially",
  "recently", "already", "still", "even", "fully", "properly",
]);
const IRREGULAR_PARTICIPLES = new Set([
  "taken", "given", "seen", "done", "made", "known", "shown",
  "written", "chosen", "built", "sent", "paid", "left", "held",
  "kept", "brought", "thought", "taught", "caught", "sold", "told",
  "found", "heard", "met", "set", "put", "cut", "hit", "shut",
  "read", "led", "fed", "drawn", "driven", "eaten", "fallen",
  "forgotten", "hidden", "spoken", "stolen", "worn", "born",
  "beaten", "bitten", "blown", "broken", "frozen", "grown",
  "shaken", "sworn", "torn", "thrown", "woken", "understood",
  "overcome", "gone", "come", "run", "sung", "begun", "drunk",
  "sunk", "won", "lost", "spent", "meant", "dealt", "felt",
  "slept", "swept", "wept", "crept", "leapt", "bent", "lent",
  "burnt", "learnt", "spelt", "spoilt", "dreamt", "dwelt",
  "knelt", "smelt",
]);

function isParticipleCandidate(normalized: string): boolean {
  if (IRREGULAR_PARTICIPLES.has(normalized)) return true;
  return normalized.length >= 4 && /(?:ed|en)$/.test(normalized);
}

const FIRST_PERSON = new Set([
  "i", "me", "my", "mine", "myself", "we", "us", "our", "ours",
  "ourselves", "i'm", "i've", "i'll", "i'd", "we're", "we've",
  "we'll", "we'd", "let's",
]);
const SECOND_PERSON = new Set([
  "you", "your", "yours", "yourself", "yourselves", "you're",
  "you've", "you'll", "you'd", "y'all",
]);

// ---------------------------------------------------------------------------
// Analysis
// ---------------------------------------------------------------------------

const round2 = (n: number): number => Math.round(n * 100) / 100;
const round3 = (n: number): number => Math.round(n * 1000) / 1000;
const share = (part: number, whole: number): number | null =>
  whole > 0 ? round3(part / whole) : null;
const per100 = (count: number, words: number): number | null =>
  words > 0 ? round2((count / words) * 100) : null;

interface CompiledEntry {
  term: string;
  tokens: string[];
  leaning: RegisterLeaning;
  family: RegisterFamily;
  note: string;
  ambiguous: boolean;
  sentenceInitialOnly: boolean;
  source: "built-in" | "caller";
}

function termTokens(term: string): string[] {
  return [...term.toLowerCase().replace(/[’‘]/g, "'")
    .matchAll(/[a-z]+(?:'[a-z]+)*/g)].map((m) => m[0]);
}

let baseEntriesCache: Map<string, CompiledEntry[]> | null = null;

function compileEntries(
  options: RegisterOptions,
): Map<string, CompiledEntry[]> {
  const callerRaw = options.lexicon ?? [];
  if (callerRaw.length === 0 && baseEntriesCache) return baseEntriesCache;
  const byFirstToken = new Map<string, CompiledEntry[]>();
  const add = (entry: CompiledEntry) => {
    if (entry.tokens.length === 0) return;
    const bucket = byFirstToken.get(entry.tokens[0]);
    if (bucket) bucket.push(entry);
    else byFirstToken.set(entry.tokens[0], [entry]);
  };
  for (const group of TABLES) {
    for (const term of group.terms) {
      add({
        term: normalizeRegisterTerm(term),
        tokens: termTokens(term),
        leaning: group.leaning,
        family: group.family,
        note: group.note,
        ambiguous: group.ambiguous === true,
        sentenceInitialOnly: group.sentenceInitialOnly === true,
        source: "built-in",
      });
    }
  }
  // Caller entries replace built-ins for the same term outright:
  // the writer's tagging of their own vocabulary wins.
  const caller = sanitizeRegisterLexicon(callerRaw);
  const callerTerms = new Set(caller.map((e) => e.term));
  if (callerTerms.size > 0) {
    for (const [first, bucket] of byFirstToken) {
      const kept = bucket.filter((e) => !callerTerms.has(e.term));
      if (kept.length > 0) byFirstToken.set(first, kept);
      else byFirstToken.delete(first);
    }
  }
  for (const entry of caller) {
    add({
      term: entry.term,
      tokens: termTokens(entry.term),
      leaning: entry.leaning,
      family: entry.family ?? DEFAULT_FAMILY_BY_LEANING[entry.leaning],
      note: entry.note ??
        "Term from the writer's own register lexicon, with the leaning they assigned.",
      ambiguous: entry.ambiguous === true,
      sentenceInitialOnly: entry.sentenceInitialOnly === true,
      source: "caller",
    });
  }
  // Longest phrase first; caller before built-in; then A-Z for
  // determinism. Sentence-initial-only readings win at a sentence
  // start over the same term's general reading (hey, well).
  for (const bucket of byFirstToken.values()) {
    bucket.sort((a, b) =>
      b.tokens.length - a.tokens.length ||
      Number(b.sentenceInitialOnly) - Number(a.sentenceInitialOnly) ||
      (a.source === b.source ? 0 : a.source === "caller" ? -1 : 1) ||
      a.term.localeCompare(b.term));
  }
  if (caller.length === 0) baseEntriesCache = byFirstToken;
  return byFirstToken;
}

function familyAllowed(
  family: RegisterFamily,
  allow: ReadonlySet<string> | null,
  deny: ReadonlySet<string>,
): boolean {
  if (deny.has(family)) return false;
  return allow === null || allow.has(family);
}

const LEANING_LABEL: Record<RegisterLeaning, string> = {
  formal: "formal-leaning",
  conversational: "conversational",
  informal: "informal",
  slang: "slang",
  literary: "literary/archaic",
  technical: "technical/academic",
};

/**
 * Describe the register texture of a passage: counted signals with
 * evidence spans, family and leaning distributions, structural
 * metrics, and plain-language summary lines. No overall verdict is
 * produced, by design — see the module header.
 */
export function analyzeRegister(
  text: string,
  options: RegisterOptions = {},
): RegisterProfile {
  const allow = options.families ? new Set<string>(options.families) : null;
  const deny = new Set<string>(options.excludeFamilies ?? []);
  const maxSignals = clampLimit(options.maxSignals, DEFAULT_MAX_SIGNALS);
  const maxWords = Math.max(
    0, Math.floor(options.maxWords ?? DEFAULT_MAX_WORDS),
  );
  const smallSampleWords = Math.max(
    0, Math.floor(options.smallSampleWords ?? DEFAULT_SMALL_SAMPLE_WORDS),
  );
  const includeAmbiguous = options.includeAmbiguous === true;

  const allSentences = splitRegisterSentences(text);
  const allTokens = tokenizeWithSentences(text, allSentences);
  const wordTokensAll = allTokens.filter((t) => t.kind === "word");
  const truncatedByWordCap = wordTokensAll.length > maxWords;
  const wordTokens = truncatedByWordCap
    ? wordTokensAll.slice(0, maxWords)
    : wordTokensAll;
  const analyzedEnd = truncatedByWordCap
    ? (wordTokens.length > 0 ? wordTokens[wordTokens.length - 1].end : 0)
    : text.length;
  const numberCount = allTokens.filter(
    (t) => t.kind === "number" && t.end <= analyzedEnd,
  ).length;
  const sentences = allSentences.filter((s) => s.start < analyzedEnd);
  const lines = text.slice(0, analyzedEnd).split("\n")
    .filter((line) => /[A-Za-z]/.test(line));
  const paragraphCount = text.slice(0, analyzedEnd)
    .split(/\n\s*\n/).filter((p) => /[A-Za-z]/.test(p)).length;

  const signals: RegisterSignal[] = [];
  const marked = new Set<number>();
  const excludedAmbiguous = new Map<string, RegisterFormCount>();
  const consumed = new Array<boolean>(wordTokens.length).fill(false);

  const emit = (
    family: RegisterFamily,
    leaning: RegisterLeaning,
    start: number,
    end: number,
    form: string,
    note: string,
    source: RegisterSignal["source"],
    tokenIndexes: readonly number[],
    markTokens = true,
  ) => {
    if (!familyAllowed(family, allow, deny)) return;
    const first = tokenIndexes.length > 0 ? wordTokens[tokenIndexes[0]] : null;
    signals.push({
      family,
      leaning,
      text: text.slice(start, end),
      form,
      start,
      end,
      lineIndex: first ? first.lineIndex : -1,
      sentenceIndex: first ? first.sentenceIndex : -1,
      note,
      source,
    });
    if (markTokens) {
      for (const index of tokenIndexes) marked.add(index);
    }
  };

  // Lexical matching: longest phrase wins and consumes its tokens,
  // so "in accordance with" is one signal, not three. Phrases do
  // not cross sentence boundaries.
  const entries = compileEntries(options);
  const isSentenceInitial = (index: number): boolean => {
    if (index === 0) return true;
    const token = wordTokens[index];
    const previous = wordTokens[index - 1];
    return token.sentenceIndex !== previous.sentenceIndex;
  };
  for (let i = 0; i < wordTokens.length; i += 1) {
    if (consumed[i]) continue;
    const bucket = entries.get(wordTokens[i].normalized);
    if (!bucket) continue;
    for (const entry of bucket) {
      const length = entry.tokens.length;
      if (i + length > wordTokens.length) continue;
      if (entry.sentenceInitialOnly && !isSentenceInitial(i)) continue;
      let matches = true;
      for (let j = 0; j < length; j += 1) {
        const token = wordTokens[i + j];
        if (
          consumed[i + j] ||
          token.normalized !== entry.tokens[j] ||
          token.sentenceIndex !== wordTokens[i].sentenceIndex
        ) {
          matches = false;
          break;
        }
      }
      if (!matches) continue;
      const indexes = Array.from({ length }, (_, j) => i + j);
      if (entry.ambiguous && !includeAmbiguous) {
        const key = `${entry.family}|${entry.term}`;
        const existing = excludedAmbiguous.get(key);
        if (existing) existing.count += 1;
        else {
          excludedAmbiguous.set(key, {
            form: entry.term, family: entry.family,
            leaning: entry.leaning, count: 1,
          });
        }
        // Not consumed: a shorter unambiguous reading may still
        // apply, and structural detectors still see the token.
        continue;
      }
      if (!familyAllowed(entry.family, allow, deny)) continue;
      emit(
        entry.family, entry.leaning,
        wordTokens[i].start, wordTokens[i + length - 1].end,
        entry.term, entry.note, entry.source, indexes,
      );
      for (const index of indexes) consumed[index] = true;
      break;
    }
  }

  // Structural detectors over unconsumed tokens (plus passive
  // candidates, which may overlap a lexical signal on the participle).
  for (let i = 0; i < wordTokens.length; i += 1) {
    const token = wordTokens[i];
    if (!consumed[i]) {
      if (contractionForm(token.normalized)) {
        emit(
          "contraction", "conversational", token.start, token.end,
          token.normalized,
          "Contracted auxiliary — the rhythm of speech on the page.",
          "structure", [i],
        );
      } else {
        const suffix = nominalizationSuffix(token.normalized);
        if (suffix) {
          emit(
            "nominalization", "formal", token.start, token.end,
            token.normalized,
            `Nominalization candidate (${suffix}): action or quality packed into a noun, a formal-prose texture.`,
            "structure", [i],
          );
        }
      }
      if (
        SECOND_PERSON.has(token.normalized) &&
        token.normalized !== "y'all"
      ) {
        emit(
          "direct-address", "conversational", token.start, token.end,
          token.normalized,
          "Direct second-person address to a listener or reader.",
          "structure", [i],
        );
      }
      if (
        isSentenceInitial(i) &&
        (token.normalized === "and" || token.normalized === "but")
      ) {
        emit(
          "sentence-opener", "conversational", token.start, token.end,
          token.normalized,
          "Sentence opened with And/But — a storytelling rhythm.",
          "structure", [i],
        );
      }
    }
    if (token.isCaps) {
      emit(
        "emphasis", "informal", token.start, token.end, token.normalized,
        "ALL-CAPS word: emphasis carried by the typing. Acronyms also read this way.",
        "structure", [i],
      );
    } else if (/(.)\1{2,}/.test(token.normalized)) {
      emit(
        "emphasis", "informal", token.start, token.end, token.normalized,
        "Repeated letters stretching the word, as in messaging and dialogue.",
        "structure", [i],
      );
    }
  }

  // Passive-voice candidates: be/get auxiliary, optional adverb,
  // past participle, all inside one sentence.
  const auxKind = (normalized: string): "be" | "get" | null => {
    if (BE_VERBS.has(normalized)) return "be";
    if (GET_VERBS.has(normalized)) return "get";
    const head = normalized.split("'")[0];
    if (/(?:'m|'re)$/.test(normalized)) return "be";
    if (normalized.endsWith("'s") && PASSIVE_PRONOUN_S.has(head)) return "be";
    return null;
  };
  for (let i = 0; i < wordTokens.length; i += 1) {
    if (consumed[i]) continue;
    const kind = auxKind(wordTokens[i].normalized);
    if (!kind) continue;
    let j = i + 1;
    if (
      j < wordTokens.length &&
      PASSIVE_ADVERBS.has(wordTokens[j].normalized) &&
      wordTokens[j].sentenceIndex === wordTokens[i].sentenceIndex
    ) {
      j += 1;
    }
    if (j >= wordTokens.length) continue;
    const participle = wordTokens[j];
    if (
      participle.sentenceIndex !== wordTokens[i].sentenceIndex ||
      !isParticipleCandidate(participle.normalized)
    ) {
      continue;
    }
    const indexes = Array.from({ length: j - i + 1 }, (_, k) => i + k);
    emit(
      "passive-candidate",
      kind === "get" ? "conversational" : "formal",
      wordTokens[i].start, participle.end,
      wordTokens.slice(i, j + 1).map((t) => t.normalized).join(" "),
      kind === "get"
        ? "Get-passive candidate (got fired): spoken passive texture. Adjectival participles look the same."
        : "Passive-voice candidate: be-verb plus participle. Adjectival participles look the same, so this is a candidate reading.",
      "structure", indexes,
    );
    i = j;
  }

  // Sentence-level signals and punctuation emphasis.
  let questionSentences = 0;
  let exclamationSentences = 0;
  let ellipsisCount = 0;
  const firstTokenBySentence = new Map<number, number>();
  wordTokens.forEach((token, index) => {
    if (!firstTokenBySentence.has(token.sentenceIndex)) {
      firstTokenBySentence.set(token.sentenceIndex, index);
    }
  });
  sentences.forEach((sentence, sentenceIndex) => {
    const firstTokenIndex = firstTokenBySentence.get(sentenceIndex);
    const indexes = firstTokenIndex === undefined ? [] : [firstTokenIndex];
    if (sentence.terminal.includes("?")) {
      questionSentences += 1;
      emit(
        "question", "conversational", sentence.start, sentence.end,
        "?",
        "Question sentence: dialogue and direct appeal, or a rhetorical question in formal argument.",
        "structure", indexes, false,
      );
    }
    if (sentence.terminal.includes("!")) {
      exclamationSentences += 1;
      emit(
        "exclamation", "conversational", sentence.start, sentence.end,
        "!",
        "Exclamation sentence, carrying spoken emphasis.",
        "structure", indexes, false,
      );
    }
    if (sentence.terminal.includes("...") || sentence.terminal.includes("…")) {
      ellipsisCount += 1;
    }
  });
  const analyzedText = text.slice(0, analyzedEnd);
  const tokenBefore = (offset: number): number[] => {
    let lo = 0;
    let hi = wordTokens.length - 1;
    let found = -1;
    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (wordTokens[mid].end <= offset) {
        found = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return found >= 0 ? [found] : [];
  };
  for (const match of analyzedText.matchAll(/[!?]{2,}/g)) {
    emit(
      "emphasis", "informal", match.index, match.index + match[0].length,
      match[0],
      "Repeated punctuation: emphasis carried by the typing.",
      "structure", tokenBefore(match.index),
    );
  }
  let emojiCount = 0;
  for (const match of analyzedText.matchAll(EMOJI_PATTERN)) {
    if ((match[0].codePointAt(0) ?? 0) < 0x2000) continue;
    emojiCount += 1;
    emit(
      "emphasis", "informal", match.index, match.index + match[0].length,
      match[0],
      "Emoji: emphasis and tone carried pictorially, as in messaging.",
      "structure", tokenBefore(match.index),
    );
  }

  signals.sort((a, b) =>
    a.start - b.start || a.end - b.end ||
    a.family.localeCompare(b.family));
  const wordCount = wordTokens.length;
  const signalCount = signals.length;

  // Distributions.
  const formCounts = new Map<string, RegisterFormCount>();
  for (const signal of signals) {
    const key = `${signal.family}|${signal.leaning}|${signal.form}`;
    const existing = formCounts.get(key);
    if (existing) existing.count += 1;
    else {
      formCounts.set(key, {
        form: signal.form, family: signal.family,
        leaning: signal.leaning, count: 1,
      });
    }
  }
  const signalForms = [...formCounts.values()].sort((a, b) =>
    b.count - a.count || a.form.localeCompare(b.form) ||
    a.family.localeCompare(b.family));
  const familyCounts = new Map<RegisterFamily, number>();
  const leaningCounts = new Map<RegisterLeaning, number>();
  for (const signal of signals) {
    familyCounts.set(signal.family, (familyCounts.get(signal.family) ?? 0) + 1);
    leaningCounts.set(
      signal.leaning, (leaningCounts.get(signal.leaning) ?? 0) + 1);
  }
  const families: RegisterFamilySummary[] = REGISTER_FAMILIES.map((info) => {
    const count = familyCounts.get(info.family) ?? 0;
    return {
      family: info.family,
      label: info.label,
      count,
      per100Words: per100(count, wordCount),
      shareOfSignals: share(count, signalCount),
      examples: signalForms
        .filter((f) => f.family === info.family)
        .slice(0, 8),
    };
  });
  const leanings: RegisterLeaningSummary[] = REGISTER_LEANINGS.map(
    (leaning) => {
      const count = leaningCounts.get(leaning) ?? 0;
      return {
        leaning,
        count,
        per100Words: per100(count, wordCount),
        shareOfSignals: share(count, signalCount),
      };
    },
  );
  const rankedLeanings = [...leanings].sort((a, b) =>
    b.count - a.count ||
    REGISTER_LEANINGS.indexOf(a.leaning) - REGISTER_LEANINGS.indexOf(b.leaning));
  const top = rankedLeanings[0];
  const runnerUp = rankedLeanings[1];
  const mostFrequentLeaning =
    signalCount >= MIN_SIGNALS_FOR_LEANING &&
    top.count > runnerUp.count &&
    (top.shareOfSignals ?? 0) >= 0.4
      ? top.leaning
      : null;
  const mix: RegisterMix =
    signalCount === 0
      ? "no-signals"
      : signalCount < MIN_SIGNALS_FOR_LEANING
        ? "few-signals"
        : (top.shareOfSignals ?? 0) >= 0.7
          ? "mostly-one-leaning"
          : "mixed";

  // Metrics.
  const tokenCountBySentence = new Map<number, number>();
  for (const token of wordTokens) {
    tokenCountBySentence.set(
      token.sentenceIndex,
      (tokenCountBySentence.get(token.sentenceIndex) ?? 0) + 1,
    );
  }
  const sentenceWordCounts = sentences.map(
    (_, index) => tokenCountBySentence.get(index) ?? 0,
  ).filter((count) => count > 0);
  const sortedCounts = [...sentenceWordCounts].sort((a, b) => a - b);
  const median = sortedCounts.length === 0
    ? null
    : sortedCounts.length % 2 === 1
      ? sortedCounts[(sortedCounts.length - 1) / 2]
      : (sortedCounts[sortedCounts.length / 2 - 1] +
          sortedCounts[sortedCounts.length / 2]) / 2;
  const familyCount = (family: RegisterFamily): number =>
    families.find((f) => f.family === family)?.count ?? 0;
  const metrics: RegisterMetrics = {
    meanWordsPerSentence: sentenceWordCounts.length > 0
      ? round2(
          sentenceWordCounts.reduce((a, b) => a + b, 0) /
            sentenceWordCounts.length,
        )
      : null,
    medianWordsPerSentence: median === null ? null : round2(median),
    shortSentenceShare: share(
      sentenceWordCounts.filter((c) => c <= SHORT_SENTENCE_MAX_WORDS).length,
      sentenceWordCounts.length,
    ),
    longSentenceShare: share(
      sentenceWordCounts.filter((c) => c >= LONG_SENTENCE_MIN_WORDS).length,
      sentenceWordCounts.length,
    ),
    meanWordsPerLine: lines.length > 0
      ? round2(wordCount / lines.length)
      : null,
    meanWordLetters: wordCount > 0
      ? round2(
          wordTokens.reduce(
            (sum, t) => sum + t.normalized.replace(/'/g, "").length, 0,
          ) / wordCount,
        )
      : null,
    longWordShare: share(
      wordTokens.filter(
        (t) => t.normalized.replace(/'/g, "").length >= LONG_WORD_MIN_LETTERS,
      ).length,
      wordCount,
    ),
    contractionRatePer100Words: per100(familyCount("contraction"), wordCount),
    nominalizationRatePer100Words: per100(
      familyCount("nominalization"), wordCount),
    passiveCandidateRatePer100Words: per100(
      familyCount("passive-candidate"), wordCount),
    questionSentenceShare: share(
      questionSentences, sentenceWordCounts.length),
    exclamationSentenceShare: share(
      exclamationSentences, sentenceWordCounts.length),
    firstPersonRatePer100Words: per100(
      wordTokens.filter((t) => FIRST_PERSON.has(t.normalized)).length,
      wordCount,
    ),
    secondPersonRatePer100Words: per100(
      wordTokens.filter((t) => SECOND_PERSON.has(t.normalized)).length,
      wordCount,
    ),
    capsWordShare: share(
      wordTokens.filter((t) => t.isCaps).length, wordCount),
    ellipsisCount,
    emojiCount,
  };

  const sampleStatus: RegisterProfile["sampleStatus"] =
    wordCount === 0
      ? "empty"
      : wordCount < smallSampleWords
        ? "small-sample"
        : "sample";
  const excludedAmbiguousForms = [...excludedAmbiguous.values()].sort(
    (a, b) => b.count - a.count || a.form.localeCompare(b.form));

  const caveats: string[] = [];
  if (sampleStatus === "empty") {
    caveats.push("No words to describe yet.");
  } else {
    if (sampleStatus === "small-sample") {
      caveats.push(
        `Only ${wordCount} word${wordCount === 1 ? "" : "s"}: ` +
        "treat the texture as a glimpse, not a profile.",
      );
    }
    if (signalCount > 0 && signalCount < MIN_SIGNALS_FOR_LEANING) {
      caveats.push(
        `Only ${signalCount} register signal${signalCount === 1 ? "" : "s"} ` +
        "found, so no most-frequent leaning is named.",
      );
    }
    if (excludedAmbiguousForms.length > 0) {
      caveats.push(
        "Ambiguous forms (" +
        excludedAmbiguousForms.map((f) => f.form).join(", ") +
        ") were seen but not counted: their register depends on sense. " +
        "Opt in with includeAmbiguous to count them.",
      );
    }
    if (truncatedByWordCap) {
      caveats.push(
        `Analysis stopped at the ${maxWords}-word cap; ` +
        "the rest of the text is not described.",
      );
    }
    caveats.push(
      "Signals are surface-texture candidates: context, speaker, " +
      "genre, quotation, and irony can reverse a reading. " +
      "No register is better than another; the mix is the description.",
    );
    if (
      familyCount("spoken-reduction") > 0 || familyCount("slang") > 0
    ) {
      caveats.push(
        "Spoken reductions and slang are systematic features of " +
        "spoken varieties and communities, described here as texture, " +
        "never as errors.",
      );
    }
  }

  const summary: string[] = [];
  if (wordCount === 0) {
    summary.push("No words to describe yet.");
  } else if (signalCount === 0) {
    summary.push(
      `${wordCount} words with no register signals from the current ` +
      "tables: the texture reads unmarked, which is itself a register choice.",
    );
  } else {
    const present = rankedLeanings.filter((l) => l.count > 0);
    summary.push(
      present
        .map((l) =>
          `${l.count} ${LEANING_LABEL[l.leaning]} signal` +
          `${l.count === 1 ? "" : "s"} (` +
          `${(l.per100Words ?? 0) < 0.01 ? "<0.01" : l.per100Words} ` +
          "per 100 words)")
        .join(", ") + ".",
    );
    summary.push(
      mix === "mostly-one-leaning"
        ? `The signal mix leans mostly ${LEANING_LABEL[top.leaning]} ` +
          `(${Math.round((top.shareOfSignals ?? 0) * 100)}% of signals).`
        : mix === "mixed"
          ? "The signal mix is mixed across leanings — " +
            "register movement inside one passage, described, not faulted."
          : "Too few signals to name a leaning for the passage.",
    );
    summary.push(
      `${marked.size} of ${wordCount} words carry a signal; ` +
      "the rest is register-unmarked vocabulary.",
    );
  }

  return {
    wordCount,
    numberCount,
    sentenceCount: sentences.length,
    lineCount: lines.length,
    paragraphCount,
    sampleStatus,
    signalCount,
    signals: signals.slice(0, maxSignals),
    signalsTruncated: signalCount > maxSignals,
    truncatedByWordCap,
    markedTokenCount: marked.size,
    markedTokenShare: share(marked.size, wordCount),
    families,
    leanings,
    signalForms,
    mostFrequentLeaning,
    mix,
    metrics,
    excludedAmbiguousForms,
    summary,
    caveats,
  };
}

// ---------------------------------------------------------------------------
// Single-term lookup
// ---------------------------------------------------------------------------

export interface RegisterTermMatch {
  leaning: RegisterLeaning;
  family: RegisterFamily;
  note: string;
  ambiguous: boolean;
  source: "built-in" | "caller" | "structure";
}

export interface RegisterTermReading {
  /** Term as supplied. */
  term: string;
  normalized: string;
  /** True when any table or structural reading knows the term. */
  known: boolean;
  matches: RegisterTermMatch[];
  /** Register depends on sense or position; see notes. */
  contextDependent: boolean;
  notes: string[];
}

/**
 * What register texture a single word or phrase carries, per the
 * built-in tables, the caller's lexicon, and structural readings
 * (contraction, nominalization). Unknown terms stay unknown:
 * absence from these tables is not evidence about a word, and no
 * reading is guessed from spelling beyond the stated suffix rules.
 */
export function classifyRegisterTerm(
  term: string,
  options: RegisterOptions = {},
): RegisterTermReading {
  const normalized = normalizeRegisterTerm(term);
  const matches: RegisterTermMatch[] = [];
  const notes: string[] = [];
  const caller = sanitizeRegisterLexicon(options.lexicon ?? [])
    .filter((entry) => entry.term === normalized);
  if (caller.length > 0) {
    for (const entry of caller) {
      matches.push({
        leaning: entry.leaning,
        family: entry.family ?? DEFAULT_FAMILY_BY_LEANING[entry.leaning],
        note: entry.note ??
          "Term from the writer's own register lexicon, with the leaning they assigned.",
        ambiguous: entry.ambiguous === true,
        source: "caller",
      });
    }
    notes.push("Writer-tagged reading wins over the built-in tables.");
  } else {
    for (const group of TABLES) {
      if (!group.terms.some((t) => normalizeRegisterTerm(t) === normalized)) {
        continue;
      }
      matches.push({
        leaning: group.leaning,
        family: group.family,
        note: group.note,
        ambiguous: group.ambiguous === true,
        source: "built-in",
      });
    }
  }
  if (!normalized.includes(" ")) {
    if (contractionForm(normalized)) {
      matches.push({
        leaning: "conversational",
        family: "contraction",
        note: "Contracted auxiliary — the rhythm of speech on the page.",
        ambiguous: false,
        source: "structure",
      });
    }
    const suffix = nominalizationSuffix(normalized);
    if (suffix) {
      matches.push({
        leaning: "formal",
        family: "nominalization",
        note: `Nominalization candidate (${suffix}): action or quality packed into a noun.`,
        ambiguous: false,
        source: "structure",
      });
    }
    if (SECOND_PERSON.has(normalized) && normalized !== "y'all") {
      matches.push({
        leaning: "conversational",
        family: "direct-address",
        note: "Direct second-person address to a listener or reader.",
        ambiguous: false,
        source: "structure",
      });
    }
  }
  const contextNote = REGISTER_CONTEXT_NOTES[normalized];
  if (contextNote) notes.push(contextNote);
  const contextDependent =
    contextNote !== undefined || matches.some((m) => m.ambiguous);
  if (matches.length === 0) {
    notes.push(
      "Not in the built-in register tables and no structural reading " +
      "applies. That says nothing about the word itself: most " +
      "vocabulary is register-unmarked, and a writer-tagged lexicon " +
      "can describe the rest.",
    );
  } else if (matches.some((m) => m.ambiguous)) {
    notes.push(
      "Ambiguous form: excluded from text counts unless the caller " +
      "opts in with includeAmbiguous, because the ordinary sense is " +
      "at least as common as the register-marked one.",
    );
  }
  return {
    term,
    normalized,
    known: matches.length > 0,
    matches,
    contextDependent,
    notes,
  };
}

// ---------------------------------------------------------------------------
// Comparison + segments (register movement across a piece)
// ---------------------------------------------------------------------------

export interface RegisterFamilyDelta {
  family: RegisterFamily;
  label: string;
  aPer100Words: number | null;
  bPer100Words: number | null;
  /** b minus a, per 100 words. */
  deltaPer100Words: number | null;
  direction: "higher-in-a" | "higher-in-b" | "similar" | "not-comparable";
}

export interface RegisterLeaningDelta {
  leaning: RegisterLeaning;
  aShareOfSignals: number | null;
  bShareOfSignals: number | null;
  /** b minus a, share points (0..1 scale). */
  deltaShare: number | null;
  direction: "higher-in-a" | "higher-in-b" | "similar" | "not-comparable";
}

export interface RegisterComparison {
  familyDeltas: RegisterFamilyDelta[];
  leaningDeltas: RegisterLeaningDelta[];
  /** Families present in one profile and absent from the other. */
  familiesOnlyInA: RegisterFamily[];
  familiesOnlyInB: RegisterFamily[];
  formsOnlyInA: RegisterFormCount[];
  formsOnlyInB: RegisterFormCount[];
  mostFrequentLeaningA: RegisterLeaning | null;
  mostFrequentLeaningB: RegisterLeaning | null;
  caveats: string[];
}

function deltaDirection(
  a: number | null,
  b: number | null,
  floor: number,
): RegisterFamilyDelta["direction"] {
  if (a === null || b === null) return "not-comparable";
  const tolerance = Math.max(floor, Math.max(a, b) * 0.1);
  if (Math.abs(b - a) <= tolerance) return "similar";
  return b > a ? "higher-in-b" : "higher-in-a";
}

/**
 * Describe how two passages' register textures differ, family by
 * family and leaning by leaning. Directions only: neither side is
 * presented as the target, and a difference is a description of
 * movement (new speaker, scene, genre beat), not a fault.
 */
export function compareRegisterProfiles(
  a: RegisterProfile,
  b: RegisterProfile,
): RegisterComparison {
  const familyDeltas: RegisterFamilyDelta[] = REGISTER_FAMILIES.map((info) => {
    const aSummary = a.families.find((f) => f.family === info.family);
    const bSummary = b.families.find((f) => f.family === info.family);
    const aRate = aSummary?.per100Words ?? null;
    const bRate = bSummary?.per100Words ?? null;
    return {
      family: info.family,
      label: info.label,
      aPer100Words: aRate,
      bPer100Words: bRate,
      deltaPer100Words: aRate === null || bRate === null
        ? null
        : round2(bRate - aRate),
      direction: deltaDirection(aRate, bRate, 0.5),
    };
  }).sort((x, y) =>
    Math.abs(y.deltaPer100Words ?? 0) - Math.abs(x.deltaPer100Words ?? 0) ||
    x.family.localeCompare(y.family));
  const leaningDeltas: RegisterLeaningDelta[] = REGISTER_LEANINGS.map(
    (leaning) => {
      const aShare = a.leanings.find((l) => l.leaning === leaning)
        ?.shareOfSignals ?? null;
      const bShare = b.leanings.find((l) => l.leaning === leaning)
        ?.shareOfSignals ?? null;
      return {
        leaning,
        aShareOfSignals: aShare,
        bShareOfSignals: bShare,
        deltaShare: aShare === null || bShare === null
          ? null
          : round3(bShare - aShare),
        direction: deltaDirection(aShare, bShare, 0.05),
      };
    },
  );
  const presentIn = (profile: RegisterProfile): Set<RegisterFamily> =>
    new Set(profile.families.filter((f) => f.count > 0).map((f) => f.family));
  const inA = presentIn(a);
  const inB = presentIn(b);
  const formsOf = (profile: RegisterProfile): Set<string> =>
    new Set(profile.signalForms.map((f) => `${f.family}|${f.form}`));
  const formsA = formsOf(a);
  const formsB = formsOf(b);
  const caveats: string[] = [];
  if (a.sampleStatus !== "sample" || b.sampleStatus !== "sample") {
    caveats.push(
      "At least one side is a small sample: rate differences there " +
      "are glimpses, not settled texture.",
    );
  }
  caveats.push(
    "Differences describe register movement between the passages; " +
    "neither side is the target the other should match.",
  );
  return {
    familyDeltas,
    leaningDeltas,
    familiesOnlyInA: [...inA].filter((f) => !inB.has(f)).sort(),
    familiesOnlyInB: [...inB].filter((f) => !inA.has(f)).sort(),
    formsOnlyInA: a.signalForms.filter(
      (f) => !formsB.has(`${f.family}|${f.form}`)),
    formsOnlyInB: b.signalForms.filter(
      (f) => !formsA.has(`${f.family}|${f.form}`)),
    mostFrequentLeaningA: a.mostFrequentLeaning,
    mostFrequentLeaningB: b.mostFrequentLeaning,
    caveats,
  };
}

/** Convenience: compare two passages of text directly. */
export function compareRegister(
  textA: string,
  textB: string,
  options: RegisterOptions = {},
): RegisterComparison {
  return compareRegisterProfiles(
    analyzeRegister(textA, options),
    analyzeRegister(textB, options),
  );
}

export interface RegisterSegmentInput {
  id: string;
  label?: string;
  text: string;
}

export interface RegisterSegmentProfile {
  id: string;
  label: string;
  profile: RegisterProfile;
}

export interface RegisterShift {
  fromId: string;
  toId: string;
  fromLabel: string;
  toLabel: string;
  comparison: RegisterComparison;
  /** Families that appear in the later segment, absent before. */
  appearedFamilies: RegisterFamily[];
  /** Families present before, absent in the later segment. */
  disappearedFamilies: RegisterFamily[];
  mostFrequentLeaningChange: {
    from: RegisterLeaning | null;
    to: RegisterLeaning | null;
  } | null;
  note: string;
}

export interface RegisterSegmentsResult {
  segments: RegisterSegmentProfile[];
  /** One shift per consecutive pair, in input order. */
  shifts: RegisterShift[];
  caveats: string[];
}

/** Sanitize untrusted segment data. Blank segments are dropped. */
export function sanitizeRegisterSegments(
  raw: unknown,
): RegisterSegmentInput[] {
  if (!Array.isArray(raw)) return [];
  const out: RegisterSegmentInput[] = [];
  raw.forEach((item, index) => {
    if (!isRecord(item)) return;
    const text = typeof item.text === "string" ? item.text : "";
    if (!text.trim()) return;
    const id = typeof item.id === "string" && item.id.trim()
      ? item.id.trim().slice(0, 200)
      : `segment-${index + 1}`;
    const label = typeof item.label === "string"
      ? item.label.replace(/\s+/g, " ").trim().slice(0, 120)
      : "";
    out.push({
      id,
      ...(label ? { label } : {}),
      text: text.slice(0, 500000),
    });
  });
  return out;
}

/**
 * Profile each segment (verse/chorus, scene, speaker turn, letter
 * vs narration) and describe the register shift between consecutive
 * segments. A shift can mark a new speaker, a scene change, or a
 * deliberate code-switch; it is described, never faulted.
 */
export function analyzeRegisterSegments(
  segments: readonly RegisterSegmentInput[],
  options: RegisterOptions = {},
): RegisterSegmentsResult {
  const profiles: RegisterSegmentProfile[] = segments
    .filter((segment) => segment.text.trim())
    .map((segment) => ({
      id: segment.id,
      label: segment.label?.trim() || segment.id,
      profile: analyzeRegister(segment.text, options),
    }));
  const shifts: RegisterShift[] = [];
  for (let i = 1; i < profiles.length; i += 1) {
    const from = profiles[i - 1];
    const to = profiles[i];
    const comparison = compareRegisterProfiles(from.profile, to.profile);
    const leaningChange =
      from.profile.mostFrequentLeaning !== to.profile.mostFrequentLeaning
        ? {
            from: from.profile.mostFrequentLeaning,
            to: to.profile.mostFrequentLeaning,
          }
        : null;
    const notable = comparison.familyDeltas.filter(
      (d) => d.direction === "higher-in-a" || d.direction === "higher-in-b",
    );
    shifts.push({
      fromId: from.id,
      toId: to.id,
      fromLabel: from.label,
      toLabel: to.label,
      comparison,
      appearedFamilies: comparison.familiesOnlyInB,
      disappearedFamilies: comparison.familiesOnlyInA,
      mostFrequentLeaningChange: leaningChange,
      note:
        notable.length === 0 && !leaningChange
          ? `Register texture holds broadly steady from ${from.label} to ${to.label}.`
          : `Register texture shifts from ${from.label} to ${to.label} ` +
            `(${notable.length} famil${notable.length === 1 ? "y" : "ies"} ` +
            "moving beyond the similarity band). A shift can mark a new " +
            "speaker, scene, or deliberate code-switch.",
    });
  }
  const caveats: string[] = [];
  if (profiles.length === 0) {
    caveats.push("No segments with text to describe.");
  } else if (profiles.length === 1) {
    caveats.push("One segment only: no shift to describe.");
  }
  if (profiles.some((s) => s.profile.sampleStatus === "small-sample")) {
    caveats.push(
      "At least one segment is a small sample: its shift readings " +
      "are glimpses, not settled texture.",
    );
  }
  return { segments: profiles, shifts, caveats };
}
