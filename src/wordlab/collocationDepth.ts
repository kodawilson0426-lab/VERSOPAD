// VersoPad collocation depth (wave 14, lane 7) — collocation
// description for the Word Lab. Original logic and hand-authored
// tables; no external assets, datasets, or copied dictionary text.
//
// Descriptive, never prescriptive: this module reports which words
// keep company in a passage — conventional pairings from a built-in
// table (heavy rain, make a decision, depend on), pairings the
// passage itself repeats, and within-text co-occurrence statistics
// (PMI, normalized PMI, t-score) computed from this passage alone.
// It produces no freshness verdict, no cliché judgment, and no
// suggested replacements: a hook built on a familiar pairing, a
// legal formula, a child's repeated phrase, and a deliberately
// strange pairing are each craft choices the evidence describes
// rather than faults.
//
// Honesty rules, mirroring registerDepth.ts / slang.ts /
// wordFamilies.ts:
// - The built-in table is finite and hand-authored. A pairing's
//   absence from it means only "not in this table" — never that the
//   pairing is unusual, wrong, or new. English collocation is far
//   larger than any table that ships in an app, and varieties,
//   regions, trades, and communities keep their own company.
// - Within-text association measures describe this passage only.
//   They are not English-wide frequencies, and on small counts they
//   swing wildly, so associations require a minimum co-occurrence
//   count by default and the sample size is always stated.
// - Idiomatic entries whose literal reading is also possible
//   (break the ice, piece of cake) are flagged ambiguous: the
//   phrase's presence is a fact, its reading is context's call.
// - Word forms are not lemmatized. "Decision" and "decisions" are
//   counted as the forms they are, except where the table lists an
//   explicit variant form (made a decision) — listed, never guessed.
// - Most adjacent word pairs in any passage are ordinary syntax,
//   not collocations. Candidate bigrams/trigrams therefore require
//   content words (or a table match), and the profile states how
//   many candidate pairings were counted at all.
// - The caller's own lexicon (saved pairings, a domain glossary)
//   wins over the built-in table phrase for phrase: the writer's
//   tagging of their own vocabulary is the authority here.
//
// Scope: English surface forms. Text in other languages mostly
// reads as unlisted pairings here, which the known-match share
// makes visible rather than disguising as a finding.
//
// Pure functions only: no storage, no DOM, no clock, no randomness.
// PRIVACY: same limit as codex.ts — callers must not compute or
// store collocation profiles for locked private documents.

// ---------------------------------------------------------------------------
// Vocabulary of the model
// ---------------------------------------------------------------------------

/** Built-in tables are hand-authored guidance; usage moves. */
export const COLLOCATION_TABLES_VERSION = "collocation-depth-1";
export const COLLOCATION_TABLES_REVIEW_DUE = "2027-06-29";

export type CollocationKind =
  | "adjective-noun"
  | "verb-noun"
  | "adverb-adjective"
  | "verb-adverb"
  | "adverb-verb"
  | "verb-preposition"
  | "adjective-preposition"
  | "noun-preposition"
  | "noun-noun"
  | "binomial"
  | "fixed-phrase";

export interface CollocationKindInfo {
  kind: CollocationKind;
  label: string;
  /** What the kind describes, in plain descriptive terms. */
  description: string;
}

export const COLLOCATION_KINDS: readonly CollocationKindInfo[] = [
  { kind: "adjective-noun", label: "Adjective + noun", description: "The adjective English conventionally selects for a noun (heavy rain, strong coffee, a close friend). Other adjectives remain available as deliberate choices." },
  { kind: "verb-noun", label: "Verb + noun", description: "The verb that conventionally goes with a noun (make a decision, take a break, pay attention to). The verb often carries little meaning of its own; the pairing is the unit." },
  { kind: "adverb-adjective", label: "Adverb + adjective", description: "Intensifiers and qualifiers conventionally paired with an adjective (deeply moved, highly unlikely, bitterly disappointed)." },
  { kind: "verb-adverb", label: "Verb + adverb", description: "A manner adverb conventionally paired with a verb (rain heavily, sleep soundly, listen carefully)." },
  { kind: "adverb-verb", label: "Adverb + verb", description: "A stance adverb conventionally paired with a verb (strongly recommend, deeply regret, warmly welcome)." },
  { kind: "verb-preposition", label: "Verb + preposition", description: "The preposition a verb conventionally takes (depend on, listen to, consist of). The preposition is part of the pairing, not a free choice after the verb." },
  { kind: "adjective-preposition", label: "Adjective + preposition", description: "The preposition an adjective conventionally takes (afraid of, good at, proud of)." },
  { kind: "noun-preposition", label: "Noun + preposition", description: "The preposition a noun conventionally takes, or a quantity noun linking to what it measures (reason for, increase in, a piece of)." },
  { kind: "noun-noun", label: "Noun + noun", description: "One noun modifying another as a conventional compound-like unit (traffic jam, coffee table, climate change)." },
  { kind: "binomial", label: "Binomial / paired phrase", description: "Two words joined in a conventional order (black and white, law and order, sooner or later, step by step). The order is the convention; reversing it is a noticeable choice." },
  { kind: "fixed-phrase", label: "Fixed phrase / idiom", description: "A multiword formula whose wording is conventional as a whole (in fact, as a result, break the ice, once in a blue moon). Some also allow a literal reading; those are flagged." },
];

const KIND_SET = new Set<string>(COLLOCATION_KINDS.map((k) => k.kind));
const KIND_INFO = new Map(COLLOCATION_KINDS.map((k) => [k.kind, k]));

/** Below this many words a profile is labelled a small sample. */
export const DEFAULT_SMALL_SAMPLE_WORDS = 50;
/** Default co-occurrence window, in token distance. */
export const DEFAULT_WINDOW_SIZE = 4;
/** Default minimum co-occurrences before an association is listed. */
export const DEFAULT_MIN_ASSOCIATION_COUNT = 2;
/** Default list cap; counts always cover the whole text. */
export const DEFAULT_MAX_RESULTS = 50;
/** Default evidence cap per phrase; counts are never capped. */
export const DEFAULT_MAX_OCCURRENCES_PER_PHRASE = 5;
/** Default word cap for one analysis; truncation is reported. */
export const DEFAULT_MAX_WORDS = 60000;

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface CollocationLexiconEntry {
  /** Phrase of 2–7 words, e.g. "heavy rain" or "make a decision". */
  phrase: string;
  /** Defaults to "fixed-phrase" when omitted or unrecognized. */
  kind?: CollocationKind;
  note?: string;
  /**
   * A literal reading is also possible (break the ice at a frozen
   * lake): the occurrence is counted, the reading is flagged.
   */
  ambiguous?: boolean;
  /**
   * Explicit variant forms with the same word count, e.g.
   * "made a decision" for "make a decision". Listed, never guessed.
   */
  forms?: readonly string[];
}

export interface KnownCollocation extends CollocationLexiconEntry {
  kind: CollocationKind;
  note: string;
  ambiguous: boolean;
  forms: readonly string[];
  source: "built-in" | "caller";
}

export interface CollocationOptions {
  /** Writer-tagged pairings; win over the built-in table. */
  lexicon?: readonly CollocationLexiconEntry[];
  /**
   * Count candidate bigrams/trigrams that include function words
   * (of the, in a) as long as one word is a content word.
   * Default false. Table matches always count.
   */
  includeFunctionWords?: boolean;
  /** Extra words to treat as function words for this analysis. */
  additionalFunctionWords?: readonly string[];
  /** Words to treat as content words even if listed as function. */
  contentWordOverrides?: readonly string[];
  /** Let pairings span sentence boundaries. Default false. */
  crossSentenceBoundaries?: boolean;
  /** Let pairings span line breaks. Default true (prose wraps). */
  crossLineBreaks?: boolean;
  /** Co-occurrence window in token distance, 2–8. Default 4. */
  windowSize?: number;
  /** Minimum count for the top bigram/trigram lists. Default 1. */
  minCount?: number;
  /** Minimum co-occurrences for listed associations. Default 2. */
  minAssociationCount?: number;
  /** Allowlist of kinds for table matches. Default: all. */
  kinds?: readonly CollocationKind[];
  /** List cap (max 500). Default 50; counts are never capped. */
  maxResults?: number;
  /** Evidence spans kept per phrase (max 50). Default 5. */
  maxOccurrencesPerPhrase?: number;
  /** Word cap for one analysis. Default 60000. */
  maxWords?: number;
  /** Small-sample word threshold. Default 50. */
  smallSampleWords?: number;
}

export interface CollocationToken {
  /** Original text slice. */
  text: string;
  /** Normalized: lowercase, curly apostrophes folded to '. */
  normalized: string;
  start: number;
  end: number;
  lineIndex: number;
  sentenceIndex: number;
  /** Not a function word under the analysis options. */
  isContent: boolean;
}

export interface CollocationOccurrence {
  /** Original text slice, for highlight rendering. */
  text: string;
  start: number;
  end: number;
  lineIndex: number;
  sentenceIndex: number;
}

export interface CollocationKnownInfo {
  /** Canonical table phrase (a variant form may have matched). */
  phrase: string;
  kind: CollocationKind;
  source: "built-in" | "caller";
  ambiguous: boolean;
  note: string;
}

export interface CollocationNgram {
  /** Normalized phrase as it appears (variant forms stay variants). */
  phrase: string;
  words: string[];
  count: number;
  /** Share of all candidate n-grams of this length, 0..1. */
  shareOfNgrams: number | null;
  /**
   * Bigrams only: 2·count / (freq(first) + freq(second)), 0..1.
   * How exclusively the two words keep each other's company in
   * this passage. Null for trigrams.
   */
  dice: number | null;
  /** Bigrams only: share of the first word's uses followed by the second. */
  shareAfterFirstWord: number | null;
  /** Bigrams only: share of the second word's uses preceded by the first. */
  shareBeforeSecondWord: number | null;
  /** Distinct lines / sentences the phrase appears in. */
  lineSpread: number;
  sentenceSpread: number;
  /** Table reading when this exact form (or its canonical) is listed. */
  known: CollocationKnownInfo | null;
  occurrences: CollocationOccurrence[];
  occurrencesTruncated: boolean;
}

export interface CollocationKnownMatch {
  phrase: string;
  kind: CollocationKind;
  source: "built-in" | "caller";
  ambiguous: boolean;
  note: string;
  count: number;
  /** Surface forms seen, count desc then A–Z. */
  formsSeen: { form: string; count: number }[];
  lineSpread: number;
  sentenceSpread: number;
  occurrences: CollocationOccurrence[];
  occurrencesTruncated: boolean;
}

export interface CollocationKindSummary {
  kind: CollocationKind;
  label: string;
  /** Occurrences matched in this kind. */
  count: number;
  /** Distinct table phrases matched in this kind. */
  uniqueCount: number;
  shareOfKnownMatches: number | null;
}

export interface CollocationAssociation {
  /** Ordered pair: left word, then right word within the window. */
  left: string;
  right: string;
  /** Co-occurrences within the window, in this passage only. */
  cooccurrenceCount: number;
  leftFrequency: number;
  rightFrequency: number;
  /** Mean token distance between the paired occurrences. */
  meanDistance: number;
  /** How many of the co-occurrences were immediately adjacent. */
  adjacentCount: number;
  /**
   * Expected co-occurrences if the two words were scattered
   * independently at their passage frequencies (approximation).
   */
  expectedCount: number;
  /** log2(observed / expected). Positive: together more than chance. */
  pmi: number;
  /** PMI normalized to -1..1 by the pair's own rarity. */
  normalizedPmi: number;
  /** (observed - expected) / sqrt(observed); steadier on small counts. */
  tScore: number;
  /** Table reading when the adjacent pair itself is listed. */
  known: CollocationKnownInfo | null;
}

export interface CollocationProfile {
  /** Words analyzed (after the word cap). */
  wordCount: number;
  /** Words in the whole input, before the word cap. */
  totalWordCount: number;
  contentWordCount: number;
  uniqueWordCount: number;
  sentenceCount: number;
  lineCount: number;
  sampleStatus: "empty" | "small-sample" | "sample";
  truncatedByWordCap: boolean;
  /** Candidate bigrams counted (content-word rule applied). */
  bigramTotal: number;
  uniqueBigramCount: number;
  /** Distinct bigrams seen at least twice in this passage. */
  repeatedBigramCount: number;
  /** Distinct bigrams seen exactly once. */
  hapaxBigramCount: number;
  trigramTotal: number;
  uniqueTrigramCount: number;
  repeatedTrigramCount: number;
  /** Table-match occurrences (longest match wins, tokens consumed). */
  knownMatchCount: number;
  knownUniqueCount: number;
  /** Every kind, canonical order, zero counts included. */
  knownByKind: CollocationKindSummary[];
  /** Grouped table matches, count desc then A–Z, capped. */
  knownMatches: CollocationKnownMatch[];
  knownMatchesTruncated: boolean;
  /** Candidate bigrams, count desc then dice desc then A–Z, capped. */
  topBigrams: CollocationNgram[];
  topTrigrams: CollocationNgram[];
  /**
   * Within-text window associations with positive PMI (together
   * more than independent scatter predicts), t-score desc then
   * PMI desc then A–Z, capped. Describes this passage only.
   */
  associations: CollocationAssociation[];
  /** Total ordered window pairs counted (the association base). */
  windowPairTotal: number;
  windowSize: number;
  /** Plain descriptive summary lines; never a verdict. */
  summary: string[];
  caveats: string[];
}

// ---------------------------------------------------------------------------
// Function words (hand-authored; the content-word rule's base set)
// ---------------------------------------------------------------------------

const FUNCTION_WORD_LIST =
  // determiners + pronouns
  "the a an this that these those each every any some no all both either " +
  "neither another other others same own i you he she it we they me him " +
  "her us them my your his its our their mine yours hers ours theirs " +
  "myself yourself himself herself itself ourselves yourselves themselves " +
  "who whom whose which what whoever whatever someone somebody something " +
  "anyone anybody anything everyone everybody everything no one nobody " +
  "nothing " +
  // auxiliaries + common contractions
  "am is are was were be been being have has had having do does did doing " +
  "done will would shall should can could may might must ought " +
  "don't doesn't didn't can't couldn't won't wouldn't isn't aren't wasn't " +
  "weren't haven't hasn't hadn't i'm you're he's she's it's we're they're " +
  "i've you've we've they've i'll you'll he'll she'll we'll they'll " +
  "i'd you'd he'd she'd we'd they'd let's that's there's here's what's " +
  // prepositions + conjunctions
  "of at by for with about against between into through during before " +
  "after above below to from up down in out on off over under again " +
  "further then once here there when where why how and but or nor so yet " +
  "if because as until while although though since unless whereas " +
  "whether than per via within without upon among across behind beyond " +
  "plus except around along toward towards onto beside near inside " +
  "outside underneath alongside throughout past " +
  // high-frequency adverbs / particles
  "not no yes very really just also too quite rather almost already " +
  "still even only ever never always often sometimes now than then " +
  "there here more most much many few less least own";

export const COLLOCATION_FUNCTION_WORDS: readonly string[] = Object.freeze(
  [...new Set(FUNCTION_WORD_LIST.split(/\s+/).filter(Boolean))].sort(),
);
const FUNCTION_WORD_SET = new Set(COLLOCATION_FUNCTION_WORDS);

/** Prepositions, for structural readings of unlisted phrases. */
const PREPOSITION_SET = new Set(
  ("of at by for with about against between into through during before " +
    "after above below to from up down in out on off over under within " +
    "without upon among across behind beyond around along toward " +
    "towards onto per via").split(" "),
);

// ---------------------------------------------------------------------------
// Built-in table (hand-authored; original wording in every note)
// ---------------------------------------------------------------------------

interface RawGroup {
  kind: CollocationKind;
  note: string;
  /** Phrases separated by "; ". */
  phrases: string;
  /** Subset of phrases whose literal reading is also possible. */
  ambiguous?: string;
  /** Canonical phrase -> explicit variant forms (same word count). */
  forms?: Record<string, readonly string[]>;
}

const RAW_GROUPS: readonly RawGroup[] = [
  {
    kind: "adjective-noun",
    note: "A conventional adjective–noun pairing from the built-in table; a different adjective is a deliberate shading, not a mistake.",
    phrases:
      "heavy rain; heavy traffic; heavy smoker; strong coffee; strong wind; " +
      "strong accent; strong smell; weak tea; deep breath; deep sleep; " +
      "bright idea; hard work; hard truth; soft voice; loud noise; " +
      "fresh air; bitter cold; bitter disappointment; burning desire; " +
      "burning question; crushing defeat; drastic change; dramatic increase; " +
      "sharp increase; sharp contrast; close friend; close call; " +
      "distant memory; vivid memory; clear evidence; clear message; " +
      "serious injury; serious problem; major problem; minor detail; " +
      "main reason; central role; key role; crucial role; vital role; " +
      "leading role; active role; natural resources; renewable energy; " +
      "public transport; private life; personal experience; " +
      "professional experience; practical experience; previous experience; " +
      "daily routine; regular exercise; healthy diet; balanced diet; " +
      "junk food; fast food; big deal; hot potato; cold shoulder; " +
      "high price; low price; full attention; great deal; good deal; " +
      "bad habit; good habit; long way; short way; right way; wrong way; " +
      "early age; young age; old age; modern world; real world; whole world; " +
      "entire world; human being",
    ambiguous: "big deal; hot potato; cold shoulder; close call; bright idea",
  },
  {
    kind: "verb-noun",
    note: "A conventional verb–noun pairing from the built-in table; the verb is the one English habitually selects for this noun.",
    phrases:
      "make a decision; make a mistake; make progress; make an effort; " +
      "make a difference; make sense; make money; make a living; " +
      "take a break; take a breath; take a chance; take responsibility; " +
      "take action; take notes; take a photo; take a seat; take a risk; " +
      "take care; take care of; take part in; pay attention to; " +
      "pay a visit; do homework; do damage; do business; do research; " +
      "do harm; have a look; have a rest; have fun; have trouble; " +
      "give advice; give a speech; give permission; give a chance; " +
      "keep a promise; keep a secret; keep control; keep in mind; " +
      "bear in mind; break a promise; break the law; break a record; " +
      "break the silence; catch a cold; catch fire; catch sight of; " +
      "draw attention; draw a conclusion; reach a conclusion; " +
      "reach an agreement; set a record; set a goal; meet a deadline; " +
      "save time; save money; spend time; waste time; kill time; " +
      "raise a question; raise money; ask a question; answer the phone; " +
      "tell the truth; tell a lie; tell a story; lose control; " +
      "lose patience; lose weight; gain weight; gain experience; " +
      "earn money; earn a living; run a business; run a risk; " +
      "pose a threat; pose a problem; face a problem; solve a problem; " +
      "address an issue; conduct research; conduct an experiment; " +
      "perform surgery; undergo surgery; receive treatment; seek advice; " +
      "offer help; lend a hand; shake hands; hold hands; hold a meeting; " +
      "hold a conversation; have a conversation; make a phone call; " +
      "send a message; write a letter; read a book; watch television; " +
      "play a role; play a part; play a game; win a game; lose a game; " +
      "score a goal; kick a ball; throw a ball; catch a ball; " +
      "open a door; close a door; open a window; turn a corner; " +
      "cross the street; cross a bridge; climb a mountain; ride a bike; " +
      "drive a car; fly a plane; sail a boat; row a boat; dig a hole; " +
      "plant a tree; water the plants; feed the dog; walk the dog; " +
      "wash the dishes; make the bed; set the table; clear the table",
    ambiguous: "catch fire; kill time; lend a hand; turn a corner",
    forms: {
      "make a decision": ["made a decision", "makes a decision"],
      "make a mistake": ["made a mistake", "makes a mistake"],
      "make progress": ["made progress"],
      "make sense": ["made sense", "makes sense"],
      "take a break": ["took a break", "takes a break"],
      "take a breath": ["took a breath"],
      "take a chance": ["took a chance"],
      "take responsibility": ["took responsibility"],
      "take action": ["took action"],
      "take a risk": ["took a risk"],
      "take care": ["took care"],
      "take care of": ["took care of", "takes care of"],
      "pay attention to": ["paid attention to", "pays attention to"],
      "do homework": ["did homework"],
      "have a look": ["had a look"],
      "have fun": ["had fun"],
      "have trouble": ["had trouble"],
      "give advice": ["gave advice"],
      "give a speech": ["gave a speech"],
      "keep a promise": ["kept a promise"],
      "keep a secret": ["kept a secret"],
      "keep in mind": ["kept in mind"],
      "bear in mind": ["bore in mind"],
      "break a promise": ["broke a promise"],
      "break the law": ["broke the law"],
      "break a record": ["broke a record"],
      "break the silence": ["broke the silence"],
      "catch a cold": ["caught a cold"],
      "catch fire": ["caught fire"],
      "catch sight of": ["caught sight of"],
      "draw attention": ["drew attention"],
      "draw a conclusion": ["drew a conclusion"],
      "tell the truth": ["told the truth"],
      "tell a lie": ["told a lie"],
      "tell a story": ["told a story"],
      "lose control": ["lost control"],
      "lose patience": ["lost patience"],
      "lose weight": ["lost weight"],
      "spend time": ["spent time"],
      "run a business": ["ran a business"],
      "run a risk": ["ran a risk"],
      "lend a hand": ["lent a hand"],
      "shake hands": ["shook hands"],
      "hold hands": ["held hands"],
      "hold a meeting": ["held a meeting"],
      "make money": ["made money"],
      "make a living": ["made a living"],
      "earn a living": ["earned a living"],
    },
  },
  {
    kind: "adverb-adjective",
    note: "A conventional adverb–adjective pairing from the built-in table; the adverb is the intensifier English habitually pairs with this adjective.",
    phrases:
      "deeply moved; deeply concerned; deeply grateful; deeply asleep; " +
      "highly unlikely; highly effective; highly recommended; fully aware; " +
      "completely different; completely wrong; totally unacceptable; " +
      "utterly ridiculous; bitterly disappointed; seriously injured; " +
      "badly damaged; heavily influenced; strongly opposed; " +
      "firmly convinced; perfectly clear; crystal clear; readily available; " +
      "widely known; widely accepted; closely related; directly responsible; " +
      "personally responsible; legally responsible; financially stable; " +
      "environmentally friendly; user friendly; well known; well prepared; " +
      "ill prepared; fast asleep; wide awake; sound asleep; fully awake; " +
      "half asleep; wide open; fully open; fully closed; deeply sorry; " +
      "truly sorry; really sorry; very sorry; so sorry; deeply unhappy; " +
      "perfectly happy; completely happy; totally happy",
    ambiguous: "crystal clear",
  },
  {
    kind: "verb-adverb",
    note: "A conventional verb–adverb pairing from the built-in table; the adverb names the manner English habitually attaches to this verb.",
    phrases:
      "work hard; try hard; rain heavily; snow heavily; apologize sincerely; " +
      "listen carefully; drive carefully; speak fluently; speak clearly; " +
      "smile broadly; grin broadly; wait patiently; watch closely; " +
      "look closely; think carefully; choose wisely; act quickly; " +
      "respond promptly; arrive early; leave early; sleep soundly; " +
      "breathe deeply; remember clearly; whisper softly; laugh loudly; " +
      "cry loudly; sing loudly; speak softly; walk slowly; run quickly; " +
      "eat quickly; read slowly; write carefully; plan carefully; " +
      "prepare carefully; study hard; practice regularly; exercise regularly; " +
      "save regularly; check regularly; visit regularly; meet regularly",
  },
  {
    kind: "adverb-verb",
    note: "A conventional adverb–verb pairing from the built-in table; the adverb carries the stance English habitually pairs with this verb.",
    phrases:
      "strongly recommend; highly recommend; deeply regret; sincerely hope; " +
      "firmly believe; readily admit; fully understand; completely agree; " +
      "totally disagree; warmly welcome; cordially invite; " +
      "respectfully request; urgently need; desperately need; " +
      "genuinely believe; truly believe; strongly suggest; strongly advise; " +
      "strongly oppose; strongly support; fully support; fully agree; " +
      "completely understand; perfectly understand; clearly remember; " +
      "vividly remember; fondly remember; barely remember; hardly remember; " +
      "never forget; always remember; often wonder; sometimes wonder",
  },
  {
    kind: "verb-preposition",
    note: "A conventional verb–preposition pairing from the built-in table; the preposition belongs to the verb's pattern.",
    phrases:
      "depend on; rely on; listen to; belong to; consist of; result in; " +
      "result from; lead to; contribute to; participate in; engage in; " +
      "specialize in; concentrate on; focus on; insist on; apologize for; " +
      "apply for; ask for; wait for; search for; look for; look after; " +
      "look forward to; deal with; cope with; comply with; agree with; " +
      "disagree with; argue with; suffer from; recover from; differ from; " +
      "escape from; dream about; worry about; complain about; care about; " +
      "believe in; succeed in; invest in; prepare for; account for; " +
      "stand for; call for; long for; hope for; pray for; fight for; " +
      "vote for; pay for; work for; arrive at; arrive in; laugh at; " +
      "smile at; stare at; point at; aim at; excel at; think of; " +
      "dream of; approve of; disapprove of; get rid of; take advantage of; " +
      "make use of; run out of; come up with; put up with; get along with; " +
      "get on with; keep up with; catch up with; come across; run into; " +
      "look into; look up; look down on; look up to; talk to; speak to; " +
      "write to; listen for; watch for; reach for; head for; leave for",
    ambiguous: "run into; come across; stand for; look up",
    forms: {
      "depend on": ["depends on", "depended on"],
      "rely on": ["relies on", "relied on"],
      "listen to": ["listens to", "listened to"],
      "belong to": ["belongs to", "belonged to"],
      "look forward to": ["looks forward to", "looked forward to"],
      "look after": ["looks after", "looked after"],
      "deal with": ["deals with", "dealt with"],
      "suffer from": ["suffers from", "suffered from"],
      "recover from": ["recovers from", "recovered from"],
      "believe in": ["believes in", "believed in"],
      "get rid of": ["got rid of", "gets rid of"],
      "run out of": ["ran out of", "runs out of"],
      "come up with": ["came up with"],
      "put up with": ["puts up with"],
      "run into": ["ran into", "runs into"],
      "come across": ["came across"],
      "catch up with": ["caught up with"],
      "keep up with": ["kept up with"],
      "get along with": ["got along with"],
    },
  },
  {
    kind: "adjective-preposition",
    note: "A conventional adjective–preposition pairing from the built-in table; the preposition belongs to the adjective's pattern.",
    phrases:
      "good at; bad at; afraid of; proud of; aware of; capable of; " +
      "full of; tired of; sick of; fond of; ashamed of; jealous of; " +
      "suspicious of; guilty of; independent of; typical of; " +
      "characteristic of; interested in; involved in; successful in; " +
      "rich in; poor in; similar to; different from; married to; " +
      "engaged to; related to; connected to; devoted to; committed to; " +
      "used to; accustomed to; allergic to; opposed to; grateful for; " +
      "thankful for; responsible for; famous for; known for; ready for; " +
      "sorry for; angry with; pleased with; satisfied with; familiar with; " +
      "busy with; crowded with; covered with; angry about; excited about; " +
      "worried about; nervous about; serious about; happy about; sad about; " +
      "kind to; rude to; polite to; close to; next to; due to",
    ambiguous: "sick of; full of; used to",
  },
  {
    kind: "noun-preposition",
    note: "A conventional noun–preposition pairing from the built-in table; the preposition (or quantity link) belongs to the noun's pattern.",
    phrases:
      "reason for; cause of; increase in; decrease in; rise in; fall in; " +
      "demand for; need for; solution to; answer to; key to; access to; " +
      "approach to; reaction to; response to; relationship between; " +
      "difference between; connection between; link between; effect on; " +
      "impact on; influence on; pressure on; emphasis on; interest in; " +
      "experience in; success in; failure in; change in; role in; " +
      "confidence in; trust in; belief in; fear of; lack of; sense of; " +
      "piece of; bit of; kind of; sort of; type of; variety of; range of; " +
      "number of; amount of; list of; series of; group of; pair of; " +
      "bunch of; cup of; glass of; bottle of; bowl of; plate of; box of; " +
      "bag of; basket of; bunch of flowers; bouquet of flowers; " +
      "loaf of bread; slice of bread; piece of cake; piece of paper; " +
      "sheet of paper; drop of water; pool of water; ray of light; " +
      "beam of light; gust of wind; breath of fresh air; moment of silence; " +
      "sense of humor; sense of humour; sense of direction; sense of purpose",
    ambiguous: "piece of cake; kind of; sort of",
  },
  {
    kind: "noun-noun",
    note: "A conventional noun–noun pairing from the built-in table; the first noun modifies the second as a compound-like unit.",
    phrases:
      "coffee table; traffic jam; climate change; solar power; wind power; " +
      "health care; health insurance; life insurance; car insurance; " +
      "travel insurance; credit card; debit card; bank account; " +
      "email address; phone number; search engine; social media; " +
      "mass media; news media; film industry; music industry; " +
      "fashion industry; job market; stock market; housing market; " +
      "labor market; consumer goods; customer service; customer support; " +
      "business partner; team member; family member; group member; " +
      "school year; school day; summer vacation; winter break; spring break; " +
      "birth certificate; death penalty; human rights; civil rights; " +
      "animal rights; women's rights; children's book; bedtime story; " +
      "love story; success story; horror movie; action movie; " +
      "science fiction; science experiment; history book; art gallery; " +
      "art museum; bus stop; train station; police station; fire station; " +
      "gas station; parking lot; kitchen table; dinner table; " +
      "office building; apartment building; shopping mall; grocery store; " +
      "department store; toy store; shoe store; clothing store; pet store; " +
      "flower shop; coffee shop; gift shop; barber shop; beauty salon; " +
      "nail salon; hair salon; wedding dress; birthday party; birthday cake; " +
      "christmas tree; christmas gift; new year; school bus; city hall; " +
      "town hall; post office; police officer; fire fighter; school teacher; " +
      "music teacher; art teacher; language teacher; history teacher; " +
      "science teacher; math teacher; english teacher; head teacher; " +
      "living room; dining room; waiting room; meeting room; " +
      "conference room; hotel room; guest room; storage room; control room",
  },
  {
    kind: "binomial",
    note: "A conventional paired phrase from the built-in table; the word order is the convention, and reversing it is a noticeable choice.",
    phrases:
      "black and white; law and order; salt and pepper; bread and butter; " +
      "fish and chips; mac and cheese; pros and cons; ups and downs; " +
      "ins and outs; odds and ends; safe and sound; loud and clear; " +
      "short and sweet; sweet and sour; hot and cold; day and night; " +
      "night and day; sooner or later; now and then; here and there; " +
      "back and forth; up and down; in and out; on and off; by and large; " +
      "first and foremost; peace and quiet; trial and error; give and take; " +
      "lost and found; wait and see; come and go; far and wide; " +
      "bits and pieces; bits and bobs; hustle and bustle; wear and tear; " +
      "touch and go; pick and choose; rise and fall; ebb and flow; " +
      "heart and soul; flesh and blood; time and again; again and again; " +
      "over and over; more and more; less and less; step by step; " +
      "side by side; face to face; hand in hand; shoulder to shoulder; " +
      "eye to eye; back to back; door to door; day by day; year by year; " +
      "word for word; line by line; page by page; little by little; " +
      "one by one; two by two; bit by bit; inch by inch; mile by mile; " +
      "day after day; night after night; year after year; time after time; " +
      "over and over again; now or never; all or nothing; " +
      "do or die; sink or swim; take it or leave it; love it or hate it",
    ambiguous: "bread and butter; touch and go; flesh and blood",
  },
  {
    kind: "fixed-phrase",
    note: "A fixed phrase from the built-in table; its wording is conventional as a whole, whether as a formula or an idiom.",
    phrases:
      "break the ice; once in a blue moon; under the weather; " +
      "on cloud nine; hit the books; hit the road; hit the sack; " +
      "spill the beans; bite the bullet; break a leg; rain cats and dogs; " +
      "burn the midnight oil; cut corners; miss the boat; rule of thumb; " +
      "a blessing in disguise; beat around the bush; get out of hand; " +
      "go the extra mile; hang in there; keep an eye on; off the record; " +
      "on the record; on thin ice; out of the blue; see eye to eye; " +
      "sit on the fence; take it easy; the best of both worlds; " +
      "through thick and thin; time flies; better late than never; " +
      "practice makes perfect; knowledge is power; silence is golden; " +
      "curiosity killed the cat; in fact; in general; in particular; " +
      "in advance; in public; in private; in trouble; in danger; in love; " +
      "in charge; in control; out of control; out of order; out of stock; " +
      "out of print; out of date; up to date; on purpose; on duty; on time; " +
      "in time; at risk; at stake; at once; at first; at last; at least; " +
      "at most; by heart; by chance; by accident; by mistake; for good; " +
      "for sure; for example; for instance; as a result; " +
      "as a matter of fact; in other words; on the other hand; " +
      "in the meantime; in the long run; in the end; " +
      "at the end of the day; first of all; last but not least; " +
      "all of a sudden; as soon as possible; as well as; in spite of; " +
      "instead of; because of; according to; thanks to; apart from; " +
      "aside from; in addition to; in terms of; with regard to; " +
      "in relation to; in response to; in contrast to; " +
      "in comparison to; on behalf of; in favor of; in favour of; " +
      "of course; of course not; by the way; by far; by now; by then; " +
      "so far; so much; so many; so long; so soon; as long as; as soon as; " +
      "as much as; as many as; as far as; as well; as usual; as always; " +
      "in the morning; in the evening; in the afternoon; at night; " +
      "in the middle of; in the center of; in the centre of; " +
      "at the top of; at the bottom of; at the front of; at the back of; " +
      "on the top of; on the side of; in the name of; in the face of; " +
      "in the light of; in the wake of; in the course of; in the process of; " +
      "cost an arm and a leg; let the cat out of the bag; " +
      "pull someone's leg; steal someone's thunder; " +
      "every cloud has a silver lining; actions speak louder than words",
    ambiguous:
      "break the ice; once in a blue moon; under the weather; " +
      "on cloud nine; hit the books; hit the road; hit the sack; " +
      "spill the beans; bite the bullet; break a leg; rain cats and dogs; " +
      "burn the midnight oil; cut corners; miss the boat; rule of thumb; " +
      "beat around the bush; get out of hand; go the extra mile; " +
      "keep an eye on; on thin ice; out of the blue; see eye to eye; " +
      "sit on the fence; through thick and thin; time flies; " +
      "cost an arm and a leg; let the cat out of the bag; " +
      "pull someone's leg; steal someone's thunder",
    forms: {
      "break the ice": ["broke the ice", "breaks the ice"],
      "hit the books": ["hits the books"],
      "hit the road": ["hits the road"],
      "spill the beans": ["spilled the beans", "spills the beans"],
      "cut corners": ["cuts corners"],
      "miss the boat": ["missed the boat"],
      "get out of hand": ["got out of hand"],
      "keep an eye on": ["kept an eye on", "keeps an eye on"],
      "see eye to eye": ["saw eye to eye"],
      "sit on the fence": ["sat on the fence"],
      "time flies": ["time flew"],
    },
  },
];

function splitPhrases(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw.split(";").map((p) => p.trim()).filter(Boolean);
}

export const KNOWN_COLLOCATIONS: readonly KnownCollocation[] = Object.freeze(
  RAW_GROUPS.flatMap((group) => {
    const ambiguous = new Set(splitPhrases(group.ambiguous));
    return splitPhrases(group.phrases).map((phrase) =>
      Object.freeze({
        phrase,
        kind: group.kind,
        note: ambiguous.has(phrase)
          ? `${group.note} A literal reading is also possible; context decides.`
          : group.note,
        ambiguous: ambiguous.has(phrase),
        forms: Object.freeze([...(group.forms?.[phrase] ?? [])]),
        source: "built-in" as const,
      }),
    );
  }),
);

// ---------------------------------------------------------------------------
// Normalization + caller lexicon
// ---------------------------------------------------------------------------

/**
 * Normalize a phrase for matching: lowercase, curly apostrophes
 * folded, hyphens/underscores become spaces, other punctuation
 * dropped, whitespace collapsed. Internal apostrophes stay
 * (women's rights, don't).
 */
export function normalizeCollocationTerm(term: string): string {
  return term
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[-_]+/g, " ")
    .replace(/[^\p{L}\p{N}'\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/(^|\s)'+|'+(?=\s|$)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validPhraseWords(phrase: string): string[] | null {
  const words = normalizeCollocationTerm(phrase).split(" ").filter(Boolean);
  if (words.length < 2 || words.length > 7) return null;
  if (words.some((w) => !/[\p{L}]/u.test(w))) return null;
  return words;
}

/**
 * Validate untrusted caller-lexicon data (saved pairings, imported
 * glossaries). Invalid entries are dropped, never repaired by
 * guessing; a later entry for the same phrase wins.
 */
export function sanitizeCollocationLexicon(
  raw: unknown,
): CollocationLexiconEntry[] {
  if (!Array.isArray(raw)) return [];
  const byPhrase = new Map<string, CollocationLexiconEntry>();
  for (const item of raw.slice(0, 1000)) {
    if (!isRecord(item) || typeof item.phrase !== "string") continue;
    const words = validPhraseWords(item.phrase);
    if (!words) continue;
    const phrase = words.join(" ");
    const kind =
      typeof item.kind === "string" && KIND_SET.has(item.kind)
        ? (item.kind as CollocationKind)
        : "fixed-phrase";
    const forms: string[] = [];
    if (Array.isArray(item.forms)) {
      for (const form of item.forms.slice(0, 10)) {
        if (typeof form !== "string") continue;
        const formWords = validPhraseWords(form);
        // Variants keep the canonical word count so partner and
        // span logic stay exact.
        if (formWords && formWords.length === words.length) {
          const normalized = formWords.join(" ");
          if (normalized !== phrase && !forms.includes(normalized)) {
            forms.push(normalized);
          }
        }
      }
    }
    byPhrase.set(phrase, {
      phrase,
      kind,
      note:
        typeof item.note === "string" && item.note.trim()
          ? item.note.trim().slice(0, 300)
          : undefined,
      ambiguous: item.ambiguous === true ? true : undefined,
      forms: forms.length ? forms : undefined,
    });
  }
  return [...byPhrase.values()];
}

interface ResolvedOptions {
  lexicon: KnownCollocation[];
  /** Every matchable surface form -> its canonical entry. */
  byForm: Map<string, KnownCollocation>;
  /** First word -> candidate surface forms, longest first. */
  byFirstWord: Map<string, { form: string; words: string[]; entry: KnownCollocation }[]>;
  includeFunctionWords: boolean;
  functionWords: Set<string>;
  crossSentenceBoundaries: boolean;
  crossLineBreaks: boolean;
  windowSize: number;
  minCount: number;
  minAssociationCount: number;
  kinds: Set<CollocationKind> | null;
  maxResults: number;
  maxOccurrencesPerPhrase: number;
  maxWords: number;
  smallSampleWords: number;
}

function clampInt(
  value: number | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(value)));
}

function resolveOptions(options: CollocationOptions): ResolvedOptions {
  const caller = sanitizeCollocationLexicon(options.lexicon ?? []).map(
    (entry): KnownCollocation => ({
      phrase: entry.phrase,
      kind: entry.kind ?? "fixed-phrase",
      note: entry.note ?? "Writer-tagged pairing from the caller's own lexicon.",
      ambiguous: entry.ambiguous === true,
      forms: Object.freeze([...(entry.forms ?? [])]),
      source: "caller",
    }),
  );
  const callerPhrases = new Set(caller.map((e) => e.phrase));
  // Caller wins phrase for phrase over the built-in table.
  const lexicon = [
    ...KNOWN_COLLOCATIONS.filter((e) => !callerPhrases.has(e.phrase)),
    ...caller,
  ];
  const byForm = new Map<string, KnownCollocation>();
  // Built-in first, caller second, so a caller form also wins a
  // surface-form collision with a different built-in phrase.
  for (const entry of lexicon) {
    byForm.set(entry.phrase, entry);
    for (const form of entry.forms) byForm.set(form, entry);
  }
  const byFirstWord = new Map<
    string,
    { form: string; words: string[]; entry: KnownCollocation }[]
  >();
  for (const [form, entry] of byForm) {
    const words = form.split(" ");
    const bucket = byFirstWord.get(words[0]);
    const candidate = { form, words, entry };
    if (bucket) bucket.push(candidate);
    else byFirstWord.set(words[0], [candidate]);
  }
  for (const bucket of byFirstWord.values()) {
    bucket.sort(
      (a, b) =>
        b.words.length - a.words.length || a.form.localeCompare(b.form),
    );
  }
  const functionWords = new Set(FUNCTION_WORD_SET);
  for (const word of options.additionalFunctionWords ?? []) {
    const normalized = normalizeCollocationTerm(word);
    if (normalized && !normalized.includes(" ")) functionWords.add(normalized);
  }
  for (const word of options.contentWordOverrides ?? []) {
    const normalized = normalizeCollocationTerm(word);
    if (normalized) functionWords.delete(normalized);
  }
  const kinds =
    options.kinds && options.kinds.length
      ? new Set(options.kinds.filter((k) => KIND_SET.has(k)))
      : null;
  return {
    lexicon,
    byForm,
    byFirstWord,
    includeFunctionWords: options.includeFunctionWords === true,
    functionWords,
    crossSentenceBoundaries: options.crossSentenceBoundaries === true,
    crossLineBreaks: options.crossLineBreaks !== false,
    windowSize: clampInt(options.windowSize, DEFAULT_WINDOW_SIZE, 2, 8),
    minCount: clampInt(options.minCount, 1, 1, 100000),
    minAssociationCount: clampInt(
      options.minAssociationCount,
      DEFAULT_MIN_ASSOCIATION_COUNT,
      1,
      100000,
    ),
    kinds: kinds && kinds.size ? kinds : null,
    maxResults: clampInt(options.maxResults, DEFAULT_MAX_RESULTS, 0, 500),
    maxOccurrencesPerPhrase: clampInt(
      options.maxOccurrencesPerPhrase,
      DEFAULT_MAX_OCCURRENCES_PER_PHRASE,
      0,
      50,
    ),
    maxWords: clampInt(options.maxWords, DEFAULT_MAX_WORDS, 0, 1000000),
    smallSampleWords: clampInt(
      options.smallSampleWords,
      DEFAULT_SMALL_SAMPLE_WORDS,
      0,
      100000,
    ),
  };
}

function isContentWord(word: string, opts: ResolvedOptions): boolean {
  return word.length >= 2 && !opts.functionWords.has(word);
}

/** Is this word a content word under the default function set? */
export function isCollocationContentWord(word: string): boolean {
  const normalized = normalizeCollocationTerm(word);
  return (
    normalized.length >= 2 &&
    !normalized.includes(" ") &&
    !FUNCTION_WORD_SET.has(normalized)
  );
}

// ---------------------------------------------------------------------------
// Tokenizing
// ---------------------------------------------------------------------------

const TOKEN_RE = /[\p{L}]+(?:['’][\p{L}]+)*/gu;
const TITLE_WORDS = new Set([
  "dr", "mr", "mrs", "ms", "prof", "sr", "jr", "st", "vs", "fig",
  "vol", "pp", "ed", "al",
]);

function tokenizeWith(text: string, opts: ResolvedOptions): CollocationToken[] {
  const tokens: CollocationToken[] = [];
  let lineIndex = 0;
  let sentenceIndex = 0;
  let scannedTo = 0;
  let previous: CollocationToken | null = null;
  for (const match of text.matchAll(TOKEN_RE)) {
    const start = match.index;
    const gap = text.slice(scannedTo, start);
    lineIndex += (gap.match(/\n/g) ?? []).length;
    if (
      previous &&
      /[.!?…]/.test(gap) &&
      !TITLE_WORDS.has(previous.normalized) &&
      previous.normalized.length > 1
    ) {
      sentenceIndex += 1;
    }
    const normalized = match[0].toLowerCase().replace(/’/g, "'");
    const token: CollocationToken = {
      text: match[0],
      normalized,
      start,
      end: start + match[0].length,
      lineIndex,
      sentenceIndex,
      isContent: isContentWord(normalized, opts),
    };
    tokens.push(token);
    previous = token;
    scannedTo = token.end;
  }
  return tokens;
}

/**
 * Word tokens with offsets, line/sentence positions, and the
 * content-word reading. Hyphenated forms split into their parts
 * (well-known -> well, known) so pairings inside them are visible;
 * evidence spans still slice the original text.
 */
export function tokenizeCollocationText(
  text: string,
  options: CollocationOptions = {},
): CollocationToken[] {
  return tokenizeWith(text, resolveOptions(options));
}

function boundaryBlocked(
  a: CollocationToken,
  b: CollocationToken,
  opts: ResolvedOptions,
): boolean {
  if (!opts.crossSentenceBoundaries && a.sentenceIndex !== b.sentenceIndex) {
    return true;
  }
  if (!opts.crossLineBreaks && a.lineIndex !== b.lineIndex) return true;
  return false;
}

function occurrenceOf(
  text: string,
  first: CollocationToken,
  last: CollocationToken,
): CollocationOccurrence {
  return {
    text: text.slice(first.start, last.end),
    start: first.start,
    end: last.end,
    lineIndex: first.lineIndex,
    sentenceIndex: first.sentenceIndex,
  };
}

/** Table entry for a surface form, respecting the kinds allowlist. */
function knownEntryForForm(
  opts: ResolvedOptions,
  form: string,
): KnownCollocation | undefined {
  const entry = opts.byForm.get(form);
  if (!entry) return undefined;
  if (opts.kinds && !opts.kinds.has(entry.kind)) return undefined;
  return entry;
}

function knownInfo(entry: KnownCollocation): CollocationKnownInfo {
  return {
    phrase: entry.phrase,
    kind: entry.kind,
    source: entry.source,
    ambiguous: entry.ambiguous,
    note: entry.note,
  };
}

// ---------------------------------------------------------------------------
// Association measures (within-text only)
// ---------------------------------------------------------------------------

export interface CollocationAssociationMeasures {
  expectedCount: number;
  pmi: number;
  normalizedPmi: number;
  tScore: number;
}

/**
 * Association measures for one ordered pair, from passage counts
 * alone. Expected count approximates independent scatter:
 * totalPairs · (leftFreq / contentWords) · (rightFreq / contentWords).
 * Returns null when any input makes the measures undefined.
 */
export function collocationAssociation(
  cooccurrenceCount: number,
  leftFrequency: number,
  rightFrequency: number,
  totalContentWords: number,
  totalPairs: number,
): CollocationAssociationMeasures | null {
  if (
    !Number.isFinite(cooccurrenceCount) ||
    cooccurrenceCount <= 0 ||
    leftFrequency <= 0 ||
    rightFrequency <= 0 ||
    totalContentWords <= 0 ||
    totalPairs <= 0
  ) {
    return null;
  }
  const expectedCount =
    totalPairs *
    (leftFrequency / totalContentWords) *
    (rightFrequency / totalContentWords);
  if (expectedCount <= 0) return null;
  const pmi = Math.log2(cooccurrenceCount / expectedCount);
  const selfInformation = -Math.log2(cooccurrenceCount / totalPairs);
  const normalizedPmi =
    selfInformation === 0 ? (pmi > 0 ? 1 : 0) : pmi / selfInformation;
  return {
    expectedCount,
    pmi,
    normalizedPmi: Math.max(-1, Math.min(1, normalizedPmi)),
    tScore: (cooccurrenceCount - expectedCount) / Math.sqrt(cooccurrenceCount),
  };
}

// ---------------------------------------------------------------------------
// Core analysis (shared by profile / collocates / compare / segments)
// ---------------------------------------------------------------------------

interface NgramAccumulator {
  words: string[];
  count: number;
  lines: Set<number>;
  sentences: Set<number>;
  occurrences: CollocationOccurrence[];
}

interface KnownAccumulator {
  entry: KnownCollocation;
  count: number;
  formsSeen: Map<string, number>;
  lines: Set<number>;
  sentences: Set<number>;
  occurrences: CollocationOccurrence[];
}

interface PairAccumulator {
  left: string;
  right: string;
  count: number;
  distanceSum: number;
  adjacentCount: number;
}

interface CoreResult {
  opts: ResolvedOptions;
  tokens: CollocationToken[];
  totalWordCount: number;
  truncatedByWordCap: boolean;
  frequencies: Map<string, number>;
  contentWordCount: number;
  bigrams: Map<string, NgramAccumulator>;
  bigramTotal: number;
  trigrams: Map<string, NgramAccumulator>;
  trigramTotal: number;
  known: Map<string, KnownAccumulator>;
  knownMatchCount: number;
  pairs: Map<string, PairAccumulator>;
  windowPairTotal: number;
}

function analyzeCore(text: string, options: CollocationOptions): CoreResult {
  const opts = resolveOptions(options);
  const allTokens = tokenizeWith(text, opts);
  const tokens = allTokens.slice(0, opts.maxWords);
  const frequencies = new Map<string, number>();
  let contentWordCount = 0;
  for (const token of tokens) {
    frequencies.set(token.normalized, (frequencies.get(token.normalized) ?? 0) + 1);
    if (token.isContent) contentWordCount += 1;
  }

  // Table matches: longest form first at each position; matched
  // tokens are consumed so "pay attention to" is not also counted
  // as a shorter overlapping match. N-gram counts below are
  // independent and still see every adjacent pair.
  const known = new Map<string, KnownAccumulator>();
  let knownMatchCount = 0;
  for (let i = 0; i < tokens.length; ) {
    const candidates = opts.byFirstWord.get(tokens[i].normalized) ?? [];
    let matched = false;
    for (const candidate of candidates) {
      if (opts.kinds && !opts.kinds.has(candidate.entry.kind)) continue;
      const end = i + candidate.words.length - 1;
      if (end >= tokens.length) continue;
      if (boundaryBlocked(tokens[i], tokens[end], opts)) continue;
      let exact = true;
      for (let j = 0; j < candidate.words.length; j += 1) {
        if (tokens[i + j].normalized !== candidate.words[j]) {
          exact = false;
          break;
        }
      }
      if (!exact) continue;
      let acc = known.get(candidate.entry.phrase);
      if (!acc) {
        acc = {
          entry: candidate.entry,
          count: 0,
          formsSeen: new Map(),
          lines: new Set(),
          sentences: new Set(),
          occurrences: [],
        };
        known.set(candidate.entry.phrase, acc);
      }
      acc.count += 1;
      knownMatchCount += 1;
      acc.formsSeen.set(
        candidate.form,
        (acc.formsSeen.get(candidate.form) ?? 0) + 1,
      );
      acc.lines.add(tokens[i].lineIndex);
      acc.sentences.add(tokens[i].sentenceIndex);
      if (acc.occurrences.length < opts.maxOccurrencesPerPhrase) {
        acc.occurrences.push(occurrenceOf(text, tokens[i], tokens[end]));
      }
      i = end + 1;
      matched = true;
      break;
    }
    if (!matched) i += 1;
  }

  // Candidate n-grams. A bigram counts when both words are content
  // words, when the pair itself is table-listed, or (opt-in) when
  // at least one word is content. A trigram counts when at least
  // two words are content, when table-listed, or (opt-in) when at
  // least one word is content.
  const collectNgrams = (length: 2 | 3) => {
    const map = new Map<string, NgramAccumulator>();
    let total = 0;
    for (let i = 0; i + length <= tokens.length; i += 1) {
      const span = tokens.slice(i, i + length);
      if (boundaryBlocked(span[0], span[length - 1], opts)) continue;
      const words = span.map((t) => t.normalized);
      const phrase = words.join(" ");
      const contentCount = span.filter((t) => t.isContent).length;
      const listed = knownEntryForForm(opts, phrase) !== undefined;
      const qualifies = listed
        ? true
        : length === 2
          ? contentCount === 2 ||
            (opts.includeFunctionWords && contentCount >= 1)
          : contentCount >= 2 ||
            (opts.includeFunctionWords && contentCount >= 1);
      if (!qualifies) continue;
      total += 1;
      let acc = map.get(phrase);
      if (!acc) {
        acc = {
          words,
          count: 0,
          lines: new Set(),
          sentences: new Set(),
          occurrences: [],
        };
        map.set(phrase, acc);
      }
      acc.count += 1;
      acc.lines.add(span[0].lineIndex);
      acc.sentences.add(span[0].sentenceIndex);
      if (acc.occurrences.length < opts.maxOccurrencesPerPhrase) {
        acc.occurrences.push(occurrenceOf(text, span[0], span[length - 1]));
      }
    }
    return { map, total };
  };
  const bigramResult = collectNgrams(2);
  const trigramResult = collectNgrams(3);

  // Ordered window co-occurrence between distinct content words.
  const pairs = new Map<string, PairAccumulator>();
  let windowPairTotal = 0;
  for (let i = 0; i < tokens.length; i += 1) {
    if (!tokens[i].isContent) continue;
    for (
      let j = i + 1;
      j < tokens.length && j - i <= opts.windowSize;
      j += 1
    ) {
      if (boundaryBlocked(tokens[i], tokens[j], opts)) break;
      if (!tokens[j].isContent) continue;
      if (tokens[j].normalized === tokens[i].normalized) continue;
      const key = `${tokens[i].normalized}${tokens[j].normalized}`;
      let acc = pairs.get(key);
      if (!acc) {
        acc = {
          left: tokens[i].normalized,
          right: tokens[j].normalized,
          count: 0,
          distanceSum: 0,
          adjacentCount: 0,
        };
        pairs.set(key, acc);
      }
      acc.count += 1;
      acc.distanceSum += j - i;
      if (j - i === 1) acc.adjacentCount += 1;
      windowPairTotal += 1;
    }
  }

  return {
    opts,
    tokens,
    totalWordCount: allTokens.length,
    truncatedByWordCap: allTokens.length > tokens.length,
    frequencies,
    contentWordCount,
    bigrams: bigramResult.map,
    bigramTotal: bigramResult.total,
    trigrams: trigramResult.map,
    trigramTotal: trigramResult.total,
    known,
    knownMatchCount,
    pairs,
    windowPairTotal,
  };
}

function ngramView(
  phrase: string,
  acc: NgramAccumulator,
  total: number,
  core: CoreResult,
): CollocationNgram {
  const isBigram = acc.words.length === 2;
  const firstFrequency = core.frequencies.get(acc.words[0]) ?? 0;
  const secondFrequency = isBigram
    ? (core.frequencies.get(acc.words[1]) ?? 0)
    : 0;
  const entry = knownEntryForForm(core.opts, phrase);
  return {
    phrase,
    words: [...acc.words],
    count: acc.count,
    shareOfNgrams: total > 0 ? acc.count / total : null,
    dice:
      isBigram && firstFrequency + secondFrequency > 0
        ? Math.min(1, (2 * acc.count) / (firstFrequency + secondFrequency))
        : null,
    shareAfterFirstWord:
      isBigram && firstFrequency > 0 ? acc.count / firstFrequency : null,
    shareBeforeSecondWord:
      isBigram && secondFrequency > 0 ? acc.count / secondFrequency : null,
    lineSpread: acc.lines.size,
    sentenceSpread: acc.sentences.size,
    known: entry ? knownInfo(entry) : null,
    occurrences: acc.occurrences,
    occurrencesTruncated: acc.count > acc.occurrences.length,
  };
}

function sortedNgrams(
  map: Map<string, NgramAccumulator>,
  total: number,
  core: CoreResult,
  minCount: number,
  limit: number,
): CollocationNgram[] {
  return [...map.entries()]
    .filter(([, acc]) => acc.count >= minCount)
    .map(([phrase, acc]) => ngramView(phrase, acc, total, core))
    .sort(
      (a, b) =>
        b.count - a.count ||
        (b.dice ?? -1) - (a.dice ?? -1) ||
        a.phrase.localeCompare(b.phrase),
    )
    .slice(0, limit);
}

function associationView(
  acc: PairAccumulator,
  core: CoreResult,
): CollocationAssociation | null {
  const leftFrequency = core.frequencies.get(acc.left) ?? 0;
  const rightFrequency = core.frequencies.get(acc.right) ?? 0;
  const measures = collocationAssociation(
    acc.count,
    leftFrequency,
    rightFrequency,
    core.contentWordCount,
    core.windowPairTotal,
  );
  if (!measures) return null;
  const entry = knownEntryForForm(core.opts, `${acc.left} ${acc.right}`);
  return {
    left: acc.left,
    right: acc.right,
    cooccurrenceCount: acc.count,
    leftFrequency,
    rightFrequency,
    meanDistance: acc.distanceSum / acc.count,
    adjacentCount: acc.adjacentCount,
    expectedCount: measures.expectedCount,
    pmi: measures.pmi,
    normalizedPmi: measures.normalizedPmi,
    tScore: measures.tScore,
    known: entry ? knownInfo(entry) : null,
  };
}

function sortedAssociations(
  core: CoreResult,
  minCount: number,
  limit: number,
): CollocationAssociation[] {
  return [...core.pairs.values()]
    .filter((acc) => acc.count >= minCount)
    .map((acc) => associationView(acc, core))
    .filter((a): a is CollocationAssociation => a !== null && a.pmi > 0)
    .sort(
      (a, b) =>
        b.tScore - a.tScore ||
        b.pmi - a.pmi ||
        b.cooccurrenceCount - a.cooccurrenceCount ||
        `${a.left} ${a.right}`.localeCompare(`${b.left} ${b.right}`),
    )
    .slice(0, limit);
}

const CAVEATS: readonly string[] = [
  "The built-in table is finite and hand-authored: a pairing missing from it is unlisted, not unusual or wrong. Varieties, regions, trades, and communities keep pairings this table does not know.",
  "Association measures (PMI, normalized PMI, t-score) are computed from this passage alone. They describe company kept here, not English-wide frequency, and small counts make them swing.",
  "Flagged ambiguous phrases also allow a literal reading; only context decides which reading a given occurrence carries.",
  "Word forms are counted as written and are not lemmatized, except for variant forms the table lists explicitly (made a decision).",
  "Candidate pairings require content words (or a table match), so ordinary function-word syntax is mostly out of frame; sentence boundaries are a punctuation heuristic.",
];

function profileSummary(core: CoreResult): string[] {
  const { opts, tokens } = core;
  if (tokens.length === 0) {
    return ["No words to describe yet; pairings appear once there is text."];
  }
  const lines: string[] = [];
  const repeated = [...core.bigrams.values()].filter((a) => a.count >= 2);
  lines.push(
    `${tokens.length} words (${core.contentWordCount} content words), ` +
      `${core.bigramTotal} candidate bigrams, ${core.bigrams.size} distinct, ` +
      `${repeated.length} repeated within the passage.`,
  );
  if (core.knownMatchCount > 0) {
    const topKind = COLLOCATION_KINDS.map((info) => ({
      info,
      count: [...core.known.values()]
        .filter((acc) => acc.entry.kind === info.kind)
        .reduce((sum, acc) => sum + acc.count, 0),
    })).sort((a, b) => b.count - a.count)[0];
    lines.push(
      `${core.knownMatchCount} table-listed pairing${core.knownMatchCount === 1 ? "" : "s"} ` +
        `(${core.known.size} distinct), most often ${topKind.info.label.toLowerCase()}.`,
    );
  } else {
    lines.push(
      "No table-listed pairings matched; the passage's pairings are unlisted here, which says nothing about how conventional they are elsewhere.",
    );
  }
  const topRepeated = sortedNgrams(core.bigrams, core.bigramTotal, core, 2, 1)[0];
  if (topRepeated) {
    lines.push(
      `Most repeated candidate bigram: "${topRepeated.phrase}" ×${topRepeated.count} ` +
        `across ${topRepeated.sentenceSpread} sentence${topRepeated.sentenceSpread === 1 ? "" : "s"}.`,
    );
  }
  const topAssociation = sortedAssociations(
    core,
    opts.minAssociationCount,
    1,
  )[0];
  if (topAssociation) {
    lines.push(
      `Highest within-text t-score: "${topAssociation.left}" → "${topAssociation.right}" ` +
        `(${topAssociation.cooccurrenceCount} co-occurrences within ${opts.windowSize} words, ` +
        `PMI ${topAssociation.pmi.toFixed(2)}). This describes this passage only.`,
    );
  }
  if (tokens.length < opts.smallSampleWords) {
    lines.push(
      `Small sample (${tokens.length} words): counts are exact for this text, but association measures are unstable at this size.`,
    );
  }
  if (core.truncatedByWordCap) {
    lines.push(
      `Analysis capped at ${opts.maxWords} of ${core.totalWordCount} words; later pairings are not described.`,
    );
  }
  return lines;
}

/**
 * Describe the collocations in a passage: table-listed pairings
 * with evidence spans, candidate bigrams/trigrams the passage
 * repeats, and within-text window associations. Descriptive only —
 * no verdict, no replacements.
 */
export function analyzeCollocations(
  text: string,
  options: CollocationOptions = {},
): CollocationProfile {
  return profileFromCore(analyzeCore(text, options));
}

function profileFromCore(core: CoreResult): CollocationProfile {
  const { opts, tokens } = core;
  const knownMatchesAll = [...core.known.values()]
    .map(
      (acc): CollocationKnownMatch => ({
        phrase: acc.entry.phrase,
        kind: acc.entry.kind,
        source: acc.entry.source,
        ambiguous: acc.entry.ambiguous,
        note: acc.entry.note,
        count: acc.count,
        formsSeen: [...acc.formsSeen.entries()]
          .map(([form, count]) => ({ form, count }))
          .sort((a, b) => b.count - a.count || a.form.localeCompare(b.form)),
        lineSpread: acc.lines.size,
        sentenceSpread: acc.sentences.size,
        occurrences: acc.occurrences,
        occurrencesTruncated: acc.count > acc.occurrences.length,
      }),
    )
    .sort((a, b) => b.count - a.count || a.phrase.localeCompare(b.phrase));
  const knownByKind = COLLOCATION_KINDS.map((info) => {
    const accs = [...core.known.values()].filter(
      (acc) => acc.entry.kind === info.kind,
    );
    const count = accs.reduce((sum, acc) => sum + acc.count, 0);
    return {
      kind: info.kind,
      label: info.label,
      count,
      uniqueCount: accs.length,
      shareOfKnownMatches:
        core.knownMatchCount > 0 ? count / core.knownMatchCount : null,
    };
  });
  const repeatedBigrams = [...core.bigrams.values()].filter(
    (a) => a.count >= 2,
  ).length;
  return {
    wordCount: tokens.length,
    totalWordCount: core.totalWordCount,
    contentWordCount: core.contentWordCount,
    uniqueWordCount: core.frequencies.size,
    sentenceCount: tokens.length
      ? new Set(tokens.map((t) => t.sentenceIndex)).size
      : 0,
    lineCount: tokens.length
      ? new Set(tokens.map((t) => t.lineIndex)).size
      : 0,
    sampleStatus:
      tokens.length === 0
        ? "empty"
        : tokens.length < opts.smallSampleWords
          ? "small-sample"
          : "sample",
    truncatedByWordCap: core.truncatedByWordCap,
    bigramTotal: core.bigramTotal,
    uniqueBigramCount: core.bigrams.size,
    repeatedBigramCount: repeatedBigrams,
    hapaxBigramCount: core.bigrams.size - repeatedBigrams,
    trigramTotal: core.trigramTotal,
    uniqueTrigramCount: core.trigrams.size,
    repeatedTrigramCount: [...core.trigrams.values()].filter(
      (a) => a.count >= 2,
    ).length,
    knownMatchCount: core.knownMatchCount,
    knownUniqueCount: core.known.size,
    knownByKind,
    knownMatches: knownMatchesAll.slice(0, opts.maxResults),
    knownMatchesTruncated: knownMatchesAll.length > opts.maxResults,
    topBigrams: sortedNgrams(
      core.bigrams,
      core.bigramTotal,
      core,
      opts.minCount,
      opts.maxResults,
    ),
    topTrigrams: sortedNgrams(
      core.trigrams,
      core.trigramTotal,
      core,
      opts.minCount,
      opts.maxResults,
    ),
    associations: sortedAssociations(
      core,
      opts.minAssociationCount,
      opts.maxResults,
    ),
    windowPairTotal: core.windowPairTotal,
    windowSize: opts.windowSize,
    summary: profileSummary(core),
    caveats: [...CAVEATS],
  };
}

// ---------------------------------------------------------------------------
// Single-phrase reading
// ---------------------------------------------------------------------------

export interface CollocationComponent {
  word: string;
  isContent: boolean;
  isPreposition: boolean;
}

export interface CollocationPartner {
  /** The other content word in a table phrase containing the target. */
  word: string;
  phrase: string;
  kind: CollocationKind;
  source: "built-in" | "caller";
  ambiguous: boolean;
  /** Where the partner sits relative to the target in the phrase. */
  position: "before" | "after";
}

export interface CollocationTermReading {
  /** Normalized input ("" when nothing word-like was given). */
  term: string;
  words: string[];
  components: CollocationComponent[];
  /** Table entry when the exact term (or a variant form) is listed. */
  known: CollocationKnownInfo | null;
  /** Surface form that matched, when it differs from the canonical. */
  matchedForm: string | null;
  /**
   * Structural reading for unlisted phrases, candidate language
   * only: spelling alone cannot settle part of speech.
   */
  structuralReading: string;
  /** For a single word: table phrases it keeps company in. */
  knownPartners: CollocationPartner[];
  caveats: string[];
}

function partnersForWord(
  word: string,
  opts: ResolvedOptions,
): CollocationPartner[] {
  const partners: CollocationPartner[] = [];
  const seen = new Set<string>();
  for (const entry of opts.lexicon) {
    if (opts.kinds && !opts.kinds.has(entry.kind)) continue;
    const words = entry.phrase.split(" ");
    const at = words.indexOf(word);
    if (at < 0) continue;
    words.forEach((other, index) => {
      // Preposition partners count (depend -> on); articles do not.
      if (
        index === at ||
        (!isContentWord(other, opts) && !PREPOSITION_SET.has(other))
      ) {
        return;
      }
      const position = index < at ? "before" : "after";
      const key = `${entry.phrase}|${other}|${position}`;
      if (seen.has(key)) return;
      seen.add(key);
      partners.push({
        word: other,
        phrase: entry.phrase,
        kind: entry.kind,
        source: entry.source,
        ambiguous: entry.ambiguous,
        position,
      });
    });
  }
  return partners.sort(
    (a, b) =>
      a.word.localeCompare(b.word) || a.phrase.localeCompare(b.phrase),
  );
}

function structuralReading(
  words: string[],
  opts: ResolvedOptions,
): string {
  if (words.length === 0) return "Nothing word-like to read.";
  if (words.length === 1) {
    return "A single word is not a collocation by itself; its table partners (if any) show the company it conventionally keeps.";
  }
  const andAt = words.indexOf("and");
  if (
    andAt > 0 &&
    andAt < words.length - 1 &&
    isContentWord(words[andAt - 1], opts) &&
    isContentWord(words[andAt + 1], opts)
  ) {
    return "Binomial-shaped: two content words joined by \"and\". Whether the order is conventional cannot be settled from spelling alone.";
  }
  if (PREPOSITION_SET.has(words[words.length - 1])) {
    return "Ends in a preposition: shaped like a verb-, adjective-, or noun-plus-preposition pairing. Part of speech is not determined here.";
  }
  const middleFunction = words
    .slice(1, -1)
    .some((w) => !isContentWord(w, opts));
  if (middleFunction) {
    return "Content words linked by a function word (article, preposition, or similar): shaped like a conventional multiword pairing, unlisted in this table.";
  }
  if (words.every((w) => isContentWord(w, opts))) {
    return "Adjacent content words: shaped like an adjective–noun, noun–noun, or verb–noun pairing. Part of speech is not determined here, and absence from the table is not evidence the pairing is unusual.";
  }
  return "A mix of content and function words, unlisted in this table; absence is not evidence the pairing is unusual.";
}

/**
 * Read one word or phrase against the table: exact listing (or
 * variant form), structural shape when unlisted, and — for a
 * single word — the table partners it keeps company with.
 */
export function classifyCollocation(
  term: string,
  options: CollocationOptions = {},
): CollocationTermReading {
  const opts = resolveOptions(options);
  const normalized = normalizeCollocationTerm(term);
  const words = normalized ? normalized.split(" ") : [];
  const entry = normalized ? knownEntryForForm(opts, normalized) : undefined;
  const known = entry ? knownInfo(entry) : null;
  return {
    term: normalized,
    words,
    components: words.map((word) => ({
      word,
      isContent: isContentWord(word, opts),
      isPreposition: PREPOSITION_SET.has(word),
    })),
    known,
    matchedForm: entry && entry.phrase !== normalized ? normalized : null,
    structuralReading: entry
      ? `${KIND_INFO.get(entry.kind)?.label ?? entry.kind} pairing listed in the ${entry.source === "caller" ? "caller's lexicon" : "built-in table"}.`
      : structuralReading(words, opts),
    knownPartners:
      words.length === 1 ? partnersForWord(words[0], opts) : [],
    caveats: [...CAVEATS],
  };
}

// ---------------------------------------------------------------------------
// Collocates of one word/phrase within a passage
// ---------------------------------------------------------------------------

export interface CollocationNeighbor {
  word: string;
  count: number;
  /** Share of the target's occurrences with this neighbor, 0..1. */
  shareOfTarget: number | null;
  isContent: boolean;
  /** Table phrase the adjacent pair forms, when listed. */
  knownPhrase: string | null;
  knownKind: CollocationKind | null;
}

export interface CollocationWindowCollocate {
  word: string;
  direction: "after-target" | "before-target";
  cooccurrenceCount: number;
  meanDistance: number;
  adjacentCount: number;
  expectedCount: number;
  pmi: number;
  normalizedPmi: number;
  tScore: number;
}

export interface CollocationCollocates {
  target: string;
  targetWords: string[];
  /** Occurrences of the target in the passage. */
  frequency: number;
  occurrences: CollocationOccurrence[];
  occurrencesTruncated: boolean;
  /** Immediately preceding words, count desc then A–Z, capped. */
  leftNeighbors: CollocationNeighbor[];
  /** Immediately following words, count desc then A–Z, capped. */
  rightNeighbors: CollocationNeighbor[];
  /** Window collocates by t-score, capped. This passage only. */
  windowCollocates: CollocationWindowCollocate[];
  /** Table partners for a single-word target, present or not. */
  knownPartners: CollocationPartner[];
  /** Table entry when the target itself is a listed phrase. */
  known: CollocationKnownInfo | null;
  caveats: string[];
}

/**
 * The company one word (or exact phrase) keeps in a passage:
 * adjacent neighbors, window collocates with within-text
 * association measures, and its table partners. A target absent
 * from the passage still returns its table partners.
 */
export function collocatesFor(
  target: string,
  text: string,
  options: CollocationOptions = {},
): CollocationCollocates {
  const core = analyzeCore(text, options);
  const { opts, tokens } = core;
  const normalized = normalizeCollocationTerm(target);
  const targetWords = normalized ? normalized.split(" ") : [];
  const empty: CollocationCollocates = {
    target: normalized,
    targetWords,
    frequency: 0,
    occurrences: [],
    occurrencesTruncated: false,
    leftNeighbors: [],
    rightNeighbors: [],
    windowCollocates: [],
    knownPartners:
      targetWords.length === 1
        ? partnersForWord(targetWords[0], opts)
        : [],
    known: null,
    caveats: [...CAVEATS],
  };
  if (targetWords.length === 0) return empty;
  const entry = knownEntryForForm(opts, normalized);
  empty.known = entry ? knownInfo(entry) : null;

  const starts: number[] = [];
  for (let i = 0; i + targetWords.length <= tokens.length; i += 1) {
    let exact = true;
    for (let j = 0; j < targetWords.length; j += 1) {
      if (tokens[i + j].normalized !== targetWords[j]) {
        exact = false;
        break;
      }
    }
    if (exact) starts.push(i);
  }
  empty.frequency = starts.length;
  empty.occurrences = starts
    .slice(0, opts.maxOccurrencesPerPhrase)
    .map((i) =>
      occurrenceOf(text, tokens[i], tokens[i + targetWords.length - 1]),
    );
  empty.occurrencesTruncated =
    starts.length > empty.occurrences.length;
  if (starts.length === 0) return empty;

  const neighborList = (side: "left" | "right"): CollocationNeighbor[] => {
    const counts = new Map<string, number>();
    for (const i of starts) {
      const at = side === "left" ? i - 1 : i + targetWords.length;
      if (at < 0 || at >= tokens.length) continue;
      const anchor = side === "left" ? tokens[i] : tokens[i + targetWords.length - 1];
      if (boundaryBlocked(tokens[at], anchor, opts)) continue;
      const word = tokens[at].normalized;
      const pairPhrase =
        side === "left"
          ? `${word} ${normalized}`
          : `${normalized} ${word}`;
      const listed = knownEntryForForm(opts, pairPhrase) !== undefined;
      if (
        !tokens[at].isContent &&
        !listed &&
        !opts.includeFunctionWords
      ) {
        continue;
      }
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
    return [...counts.entries()]
      .map(([word, count]) => {
        const pairPhrase =
          side === "left"
            ? `${word} ${normalized}`
            : `${normalized} ${word}`;
        const pairEntry = knownEntryForForm(opts, pairPhrase);
        return {
          word,
          count,
          shareOfTarget: starts.length ? count / starts.length : null,
          isContent: isContentWord(word, opts),
          knownPhrase: pairEntry ? pairEntry.phrase : null,
          knownKind: pairEntry ? pairEntry.kind : null,
        };
      })
      .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
      .slice(0, opts.maxResults);
  };
  empty.leftNeighbors = neighborList("left");
  empty.rightNeighbors = neighborList("right");

  // Window collocates only make sense for a single content-word
  // target, where the core pair table already holds the counts.
  if (targetWords.length === 1 && isContentWord(targetWords[0], opts)) {
    const collocates: CollocationWindowCollocate[] = [];
    for (const acc of core.pairs.values()) {
      if (acc.count < opts.minAssociationCount) continue;
      const direction =
        acc.left === targetWords[0]
          ? "after-target"
          : acc.right === targetWords[0]
            ? "before-target"
            : null;
      if (!direction) continue;
      const view = associationView(acc, core);
      if (!view || view.pmi <= 0) continue;
      collocates.push({
        word: direction === "after-target" ? acc.right : acc.left,
        direction,
        cooccurrenceCount: acc.count,
        meanDistance: view.meanDistance,
        adjacentCount: view.adjacentCount,
        expectedCount: view.expectedCount,
        pmi: view.pmi,
        normalizedPmi: view.normalizedPmi,
        tScore: view.tScore,
      });
    }
    empty.windowCollocates = collocates
      .sort(
        (a, b) =>
          b.tScore - a.tScore ||
          b.pmi - a.pmi ||
          a.word.localeCompare(b.word) ||
          a.direction.localeCompare(b.direction),
      )
      .slice(0, opts.maxResults);
  }
  return empty;
}

// ---------------------------------------------------------------------------
// Comparing two passages / describing segments
// ---------------------------------------------------------------------------

export interface CollocationSharedBigram {
  phrase: string;
  countA: number;
  countB: number;
  known: CollocationKnownInfo | null;
}

export interface CollocationComparison {
  wordCountA: number;
  wordCountB: number;
  knownMatchCountA: number;
  knownMatchCountB: number;
  /** Candidate bigrams present in both, combined count desc. */
  sharedBigrams: CollocationSharedBigram[];
  sharedBigramCount: number;
  onlyACount: number;
  onlyBCount: number;
  /**
   * |shared| / |union| over distinct candidate bigrams, 0..1.
   * A description of overlap, not a similarity verdict: topic,
   * genre, and length all move it.
   */
  bigramJaccard: number | null;
  sharedKnownPhrases: string[];
  onlyAKnownPhrases: string[];
  onlyBKnownPhrases: string[];
  caveats: string[];
}

export function compareCollocations(
  textA: string,
  textB: string,
  options: CollocationOptions = {},
): CollocationComparison {
  const coreA = analyzeCore(textA, options);
  const coreB = analyzeCore(textB, options);
  const shared: CollocationSharedBigram[] = [];
  let onlyACount = 0;
  for (const [phrase, accA] of coreA.bigrams) {
    const accB = coreB.bigrams.get(phrase);
    if (!accB) {
      onlyACount += 1;
      continue;
    }
    const entry = knownEntryForForm(coreA.opts, phrase);
    shared.push({
      phrase,
      countA: accA.count,
      countB: accB.count,
      known: entry ? knownInfo(entry) : null,
    });
  }
  let onlyBCount = 0;
  for (const phrase of coreB.bigrams.keys()) {
    if (!coreA.bigrams.has(phrase)) onlyBCount += 1;
  }
  shared.sort(
    (a, b) =>
      b.countA + b.countB - (a.countA + a.countB) ||
      a.phrase.localeCompare(b.phrase),
  );
  const union = shared.length + onlyACount + onlyBCount;
  const knownA = new Set(coreA.known.keys());
  const knownB = new Set(coreB.known.keys());
  return {
    wordCountA: coreA.tokens.length,
    wordCountB: coreB.tokens.length,
    knownMatchCountA: coreA.knownMatchCount,
    knownMatchCountB: coreB.knownMatchCount,
    sharedBigrams: shared.slice(0, coreA.opts.maxResults),
    sharedBigramCount: shared.length,
    onlyACount,
    onlyBCount,
    bigramJaccard: union > 0 ? shared.length / union : null,
    sharedKnownPhrases: [...knownA].filter((p) => knownB.has(p)).sort(),
    onlyAKnownPhrases: [...knownA].filter((p) => !knownB.has(p)).sort(),
    onlyBKnownPhrases: [...knownB].filter((p) => !knownA.has(p)).sort(),
    caveats: [...CAVEATS],
  };
}

export interface CollocationSegmentInput {
  label: string;
  text: string;
}

export interface CollocationSegmentProfile {
  label: string;
  wordCount: number;
  knownMatchCount: number;
  knownUniqueCount: number;
  repeatedBigramCount: number;
  topBigrams: CollocationNgram[];
  knownMatches: CollocationKnownMatch[];
}

export interface CollocationSharedAcrossSegments {
  phrase: string;
  /** Labels of segments containing the bigram, in input order. */
  segmentLabels: string[];
  totalCount: number;
  known: CollocationKnownInfo | null;
}

export interface CollocationSegmentsResult {
  segments: CollocationSegmentProfile[];
  /** Candidate bigrams appearing in at least two segments. */
  sharedAcrossSegments: CollocationSharedAcrossSegments[];
  /** Table phrases appearing in at least two segments. */
  sharedKnownPhrases: string[];
  caveats: string[];
}

/** Validate untrusted segment data; invalid entries are dropped. */
export function sanitizeCollocationSegments(
  raw: unknown,
): CollocationSegmentInput[] {
  if (!Array.isArray(raw)) return [];
  const segments: CollocationSegmentInput[] = [];
  for (const item of raw.slice(0, 50)) {
    if (!isRecord(item) || typeof item.text !== "string") continue;
    const label =
      typeof item.label === "string" && item.label.trim()
        ? item.label.trim().slice(0, 80)
        : `Segment ${segments.length + 1}`;
    segments.push({ label, text: item.text });
  }
  return segments;
}

/**
 * Describe pairings segment by segment (verse/chorus, scene/letter,
 * chapter/chapter) and name the pairings that recur across
 * segments — the connective tissue a writer may or may not intend.
 */
export function analyzeCollocationSegments(
  segments: readonly CollocationSegmentInput[],
  options: CollocationOptions = {},
): CollocationSegmentsResult {
  const clean = sanitizeCollocationSegments(segments);
  const cores = clean.map((segment) => analyzeCore(segment.text, options));
  const profiles = clean.map((segment, index) => {
    const profile = profileFromCore(cores[index]);
    return {
      label: segment.label,
      wordCount: profile.wordCount,
      knownMatchCount: profile.knownMatchCount,
      knownUniqueCount: profile.knownUniqueCount,
      repeatedBigramCount: profile.repeatedBigramCount,
      topBigrams: profile.topBigrams,
      knownMatches: profile.knownMatches,
    };
  });
  const byPhrase = new Map<
    string,
    { labels: string[]; totalCount: number }
  >();
  clean.forEach((segment, index) => {
    for (const [phrase, acc] of cores[index].bigrams) {
      let entry = byPhrase.get(phrase);
      if (!entry) {
        entry = { labels: [], totalCount: 0 };
        byPhrase.set(phrase, entry);
      }
      entry.labels.push(segment.label);
      entry.totalCount += acc.count;
    }
  });
  const maxResults = cores[0]?.opts.maxResults ?? DEFAULT_MAX_RESULTS;
  const sharedAcrossSegments = [...byPhrase.entries()]
    .filter(([, entry]) => entry.labels.length >= 2)
    .map(([phrase, entry]) => {
      const knownEntry = cores[0]
        ? knownEntryForForm(cores[0].opts, phrase)
        : undefined;
      return {
        phrase,
        segmentLabels: entry.labels,
        totalCount: entry.totalCount,
        known: knownEntry ? knownInfo(knownEntry) : null,
      };
    })
    .sort(
      (a, b) =>
        b.segmentLabels.length - a.segmentLabels.length ||
        b.totalCount - a.totalCount ||
        a.phrase.localeCompare(b.phrase),
    )
    .slice(0, maxResults);
  const knownSegmentCounts = new Map<string, number>();
  for (const core of cores) {
    for (const phrase of core.known.keys()) {
      knownSegmentCounts.set(
        phrase,
        (knownSegmentCounts.get(phrase) ?? 0) + 1,
      );
    }
  }
  return {
    segments: profiles,
    sharedAcrossSegments,
    sharedKnownPhrases: [...knownSegmentCounts.entries()]
      .filter(([, count]) => count >= 2)
      .map(([phrase]) => phrase)
      .sort(),
    caveats: [...CAVEATS],
  };
}
