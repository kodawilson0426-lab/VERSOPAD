// VersoPad idiom depth (wave 17, lane 7) — idiom description for
// the Word Lab. Original logic and hand-authored tables; every
// gloss is original wording, with no external assets, datasets, or
// copied dictionary text.
//
// Descriptive, never prescriptive: this module reports which
// table-listed idioms a passage uses, with a plain-language gloss,
// the image family each idiom draws on (animal, body, weather,
// money…), its grammatical shape, how far its meaning sits from
// its literal words (transparency), and its register lean. It
// produces no freshness verdict, no cliché judgment, and no
// suggested replacements: a hook built on a familiar idiom, a
// character who speaks in proverbs, a children's story playing an
// idiom literally, and a deliberately twisted idiom are each craft
// choices the evidence describes rather than faults. Density here
// is a count, not a grade.
//
// Honesty rules, mirroring collocationDepth.ts / registerDepth.ts /
// slang.ts / wordFamilies.ts:
// - The built-in table is finite and hand-authored. An idiom's
//   absence from it means only "not in this table" — never that a
//   phrase is novel, original, or not an idiom. English idiom is
//   far larger than any table that ships in an app, and varieties,
//   regions, trades, families, and communities keep idioms of
//   their own that this table will miss until the writer adds them.
// - Many idioms also allow a literal reading (break the ice at a
//   frozen lake, cold feet in snow). Those are flagged ambiguous:
//   the phrase's presence is a fact, its reading is context's call,
//   and a literal use in a scene is not an error to correct.
// - Glosses are starting points, not definitions. Idiom meaning
//   shifts with region, generation, speaker, and irony; the gloss
//   names the conventional reading this table records, and the
//   writer's own lexicon entry wins over it phrase for phrase.
// - Transparency (transparent / semi-transparent / opaque) is a
//   table reading of how guessable the meaning is from the literal
//   words, not a measured property of readers. It varies with the
//   reader's first language and experience.
// - Word forms are not lemmatized. Only variant forms the table
//   lists explicitly (broke the ice, butterflies in my stomach)
//   match; listed, never guessed. A possessive slot therefore
//   matches only the possessives actually listed.
// - Altered echoes are candidates only: a span that matches a
//   listed idiom except for one content word, with at least two
//   image words matching in position (let the dog out of the bag
//   beside let the cat out of the bag). Short idioms with fewer
//   than three image words are not echo-checked, because one
//   shared word plus grammar matches ordinary phrasing too often
//   to name. Coincidence still produces such spans, so an echo is
//   a candidate for the writer to judge, never a detected
//   intention or a mistake.
// - The caller's own lexicon (saved idioms, a family or regional
//   glossary) wins over the built-in table phrase for phrase: the
//   writer's tagging of their own vocabulary is the authority here.
//
// Scope: English surface forms. Text in other languages mostly
// reads as unlisted here, which the matched-token share makes
// visible rather than disguising as a finding. Idioms translated
// word for word from another language will generally not match.
//
// Pure functions only: no storage, no DOM, no clock, no randomness.
// PRIVACY: same limit as codex.ts — callers must not compute or
// store idiom profiles for locked private documents.

// ---------------------------------------------------------------------------
// Vocabulary of the model
// ---------------------------------------------------------------------------

/** Built-in tables are hand-authored guidance; idiom use moves. */
export const IDIOM_TABLES_VERSION = "idiom-depth-1";
export const IDIOM_TABLES_REVIEW_DUE = "2027-12-29";

/**
 * The image family an idiom draws on. "unclassified" is reserved
 * for caller-lexicon entries that arrive without a theme; the
 * built-in table never uses it.
 */
export type IdiomTheme =
  | "animal"
  | "body"
  | "food-and-drink"
  | "weather-and-nature"
  | "money-and-work"
  | "time"
  | "emotion-and-mind"
  | "conflict-and-danger"
  | "journey-and-motion"
  | "home-and-objects"
  | "sport-and-game"
  | "color-and-light"
  | "speech-and-social"
  | "luck-and-fate"
  | "life-and-health"
  | "unclassified";

export interface IdiomThemeInfo {
  theme: IdiomTheme;
  label: string;
  /** What image family this theme collects, descriptively. */
  description: string;
}

export const IDIOM_THEMES: readonly IdiomThemeInfo[] = [
  { theme: "animal", label: "Animal", description: "Idioms whose image is an animal or its behavior (let the cat out of the bag, a wild goose chase, night owl)." },
  { theme: "body", label: "Body", description: "Idioms built on body parts and senses (cold feet, keep an eye on, learn by heart)." },
  { theme: "food-and-drink", label: "Food and drink", description: "Idioms from the table and kitchen (piece of cake, spill the beans, in a pickle)." },
  { theme: "weather-and-nature", label: "Weather and nature", description: "Idioms from sky, sea, and landscape (under the weather, break the ice, out of the blue)." },
  { theme: "money-and-work", label: "Money and work", description: "Idioms of earning, spending, and labor (cost an arm and a leg, burn the midnight oil, make ends meet)." },
  { theme: "time", label: "Time", description: "Idioms about timing, waiting, and lateness (once in a blue moon, beat the clock, in the nick of time)." },
  { theme: "emotion-and-mind", label: "Emotion and mind", description: "Idioms naming feelings and mental states (over the moon, down in the dumps, a change of heart)." },
  { theme: "conflict-and-danger", label: "Conflict and danger", description: "Idioms of fighting, risk, and trouble (bite the bullet, on thin ice, add fuel to the fire)." },
  { theme: "journey-and-motion", label: "Journey and motion", description: "Idioms of roads, travel, and movement (hit the road, at a crossroads, go the extra mile)." },
  { theme: "home-and-objects", label: "Home and objects", description: "Idioms from houses, tools, and everyday things (hit the sack, sweep under the rug, a blessing in disguise)." },
  { theme: "sport-and-game", label: "Sport and game", description: "Idioms borrowed from games and contests (throw in the towel, a level playing field, down to the wire)." },
  { theme: "color-and-light", label: "Color and light", description: "Idioms whose image is a color or light and dark (see red, in the dark, a gray area)." },
  { theme: "speech-and-social", label: "Speech and social life", description: "Idioms about talking, listening, and getting along (beat around the bush, see eye to eye, pull your leg)." },
  { theme: "luck-and-fate", label: "Luck and fate", description: "Idioms of chance, fortune, and outcome (hit the jackpot, against all odds, a stroke of luck)." },
  { theme: "life-and-health", label: "Life and health", description: "Idioms of living, aging, sickness, and recovery (back on your feet, alive and kicking, a clean bill of health)." },
  { theme: "unclassified", label: "Unclassified", description: "Caller-lexicon idioms supplied without a theme. The built-in table assigns every idiom a theme; this bucket only ever holds the writer's own untagged entries." },
];

const THEME_SET = new Set<string>(IDIOM_THEMES.map((t) => t.theme));
const THEME_INFO = new Map(IDIOM_THEMES.map((t) => [t.theme, t]));

/** Grammatical shape of the idiom as listed. */
export type IdiomForm =
  | "verb-phrase"
  | "noun-phrase"
  | "prepositional-phrase"
  | "adjective-phrase"
  | "binomial"
  | "simile"
  | "proverb"
  | "clause";

export interface IdiomFormInfo {
  form: IdiomForm;
  label: string;
  description: string;
}

export const IDIOM_FORMS: readonly IdiomFormInfo[] = [
  { form: "verb-phrase", label: "Verb phrase", description: "Built around a verb (break the ice, spill the beans, hit the road). The verb is usually the part that inflects, in the variant forms the table lists." },
  { form: "noun-phrase", label: "Noun phrase", description: "Names a person, thing, or situation (the elephant in the room, a piece of cake, a blessing in disguise)." },
  { form: "prepositional-phrase", label: "Prepositional phrase", description: "Opens with a preposition and works as a circumstance (in a pickle, under the weather, out of the blue)." },
  { form: "adjective-phrase", label: "Adjective phrase", description: "Describes a state or quality (over the moon, full of beans, alive and kicking)." },
  { form: "binomial", label: "Binomial / paired phrase", description: "Two words joined in a conventional order (black and white, law and order, sooner or later). The order is the convention; reversing it is a noticeable choice." },
  { form: "simile", label: "Simile", description: "An explicit comparison frame (as busy as a bee, like a fish out of water). The comparison is stated, not implied." },
  { form: "proverb", label: "Proverb / saying", description: "A complete traditional saying carrying advice or an observation (actions speak louder than words, curiosity killed the cat)." },
  { form: "clause", label: "Clause", description: "A clause-shaped formula that is not a full proverb (when pigs fly, the ball is in your court)." },
];

const FORM_SET = new Set<string>(IDIOM_FORMS.map((f) => f.form));
const FORM_INFO = new Map(IDIOM_FORMS.map((f) => [f.form, f]));

/**
 * How far the meaning sits from the literal words, as a table
 * reading: transparent meanings are guessable from the image,
 * opaque ones are not, semi-transparent ones reward a hint.
 */
export type IdiomTransparency = "transparent" | "semi-transparent" | "opaque";

export const IDIOM_TRANSPARENCIES: readonly IdiomTransparency[] = [
  "transparent", "semi-transparent", "opaque",
];
const TRANSPARENCY_SET = new Set<string>(IDIOM_TRANSPARENCIES);

/** Register lean of the idiom as listed; most idioms are neutral. */
export type IdiomRegister = "neutral" | "informal" | "formal" | "literary";

export const IDIOM_REGISTERS: readonly IdiomRegister[] = [
  "neutral", "informal", "formal", "literary",
];
const REGISTER_SET = new Set<string>(IDIOM_REGISTERS);

/** Below this many words a profile is labelled a small sample. */
export const DEFAULT_SMALL_SAMPLE_WORDS = 50;
/** Default list cap; counts always cover the whole text. */
export const DEFAULT_MAX_RESULTS = 50;
/** Default evidence cap per idiom; counts are never capped. */
export const DEFAULT_MAX_OCCURRENCES_PER_IDIOM = 5;
/** Default altered-echo candidate cap; the total is still counted. */
export const DEFAULT_MAX_ALTERED_ECHOES = 25;
/** Default word cap for one analysis; truncation is reported. */
export const DEFAULT_MAX_WORDS = 60000;

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface IdiomLexiconEntry {
  /** Phrase of 2–8 words, e.g. "break the ice". */
  phrase: string;
  /** Plain-language gloss in the writer's own words. */
  meaning?: string;
  /** Defaults to "unclassified" when omitted or unrecognized. */
  theme?: IdiomTheme;
  /** Inferred from the phrase shape when omitted. */
  form?: IdiomForm;
  /** Defaults to "semi-transparent" when omitted. */
  transparency?: IdiomTransparency;
  /** Defaults to "neutral" when omitted. */
  register?: IdiomRegister;
  /**
   * A literal reading is also possible (break the ice at a frozen
   * lake): the occurrence is counted, the reading is flagged.
   */
  ambiguous?: boolean;
  /**
   * Explicit variant forms with the same word count, e.g.
   * "broke the ice" for "break the ice", or possessive variants
   * ("butterflies in my stomach"). Listed, never guessed.
   */
  forms?: readonly string[];
}

export interface KnownIdiom {
  phrase: string;
  meaning: string;
  theme: IdiomTheme;
  form: IdiomForm;
  transparency: IdiomTransparency;
  register: IdiomRegister;
  ambiguous: boolean;
  forms: readonly string[];
  source: "built-in" | "caller";
  /**
   * Content words carrying the idiom's image, in phrase order.
   * Idioms built only from function words (once and for all)
   * fall back to their own words, so the list is never empty.
   */
  imageWords: readonly string[];
}

export interface IdiomOptions {
  /** Writer-tagged idioms; win over the built-in table. */
  lexicon?: readonly IdiomLexiconEntry[];
  /** Allowlist of themes for table matches. Default: all. */
  themes?: readonly IdiomTheme[];
  /** Allowlist of forms for table matches. Default: all. */
  forms?: readonly IdiomForm[];
  /** Allowlist of transparencies. Default: all. */
  transparencies?: readonly IdiomTransparency[];
  /** Allowlist of registers. Default: all. */
  registers?: readonly IdiomRegister[];
  /**
   * Leave ambiguous idioms (literal reading also possible) out of
   * the counts entirely. Default false: they are counted and
   * flagged, because the phrase's presence is still a fact.
   */
  excludeAmbiguous?: boolean;
  /**
   * Report candidate altered echoes (a listed idiom with one
   * content word swapped). Default true.
   */
  includeAlteredEchoes?: boolean;
  /** Let idioms span sentence boundaries. Default false. */
  crossSentenceBoundaries?: boolean;
  /** Let idioms span line breaks. Default true (prose wraps). */
  crossLineBreaks?: boolean;
  /** List cap (max 500). Default 50; counts are never capped. */
  maxResults?: number;
  /** Evidence spans kept per idiom (max 50). Default 5. */
  maxOccurrencesPerIdiom?: number;
  /** Altered-echo candidates listed (max 200). Default 25. */
  maxAlteredEchoes?: number;
  /** Word cap for one analysis. Default 60000. */
  maxWords?: number;
  /** Small-sample word threshold. Default 50. */
  smallSampleWords?: number;
}

export interface IdiomToken {
  /** Original text slice. */
  text: string;
  /** Normalized: lowercase, curly apostrophes folded to '. */
  normalized: string;
  start: number;
  end: number;
  lineIndex: number;
  sentenceIndex: number;
}

export interface IdiomOccurrence {
  /** Original text slice, for highlight rendering. */
  text: string;
  start: number;
  end: number;
  lineIndex: number;
  sentenceIndex: number;
}

/** The table reading of one idiom, as carried in results. */
export interface IdiomInfo {
  phrase: string;
  meaning: string;
  theme: IdiomTheme;
  themeLabel: string;
  form: IdiomForm;
  transparency: IdiomTransparency;
  register: IdiomRegister;
  ambiguous: boolean;
  source: "built-in" | "caller";
  imageWords: string[];
}

export interface IdiomMatch {
  phrase: string;
  meaning: string;
  theme: IdiomTheme;
  form: IdiomForm;
  transparency: IdiomTransparency;
  register: IdiomRegister;
  ambiguous: boolean;
  source: "built-in" | "caller";
  count: number;
  /** Surface forms seen, count desc then A–Z. */
  formsSeen: { form: string; count: number }[];
  lineSpread: number;
  sentenceSpread: number;
  occurrences: IdiomOccurrence[];
  occurrencesTruncated: boolean;
}

export interface IdiomThemeSummary {
  theme: IdiomTheme;
  label: string;
  /** Occurrences matched in this theme. */
  count: number;
  /** Distinct table idioms matched in this theme. */
  uniqueCount: number;
  shareOfMatches: number | null;
}

export interface IdiomFormSummary {
  form: IdiomForm;
  label: string;
  count: number;
  uniqueCount: number;
  shareOfMatches: number | null;
}

export interface IdiomTransparencySummary {
  transparency: IdiomTransparency;
  count: number;
  uniqueCount: number;
  shareOfMatches: number | null;
}

export interface IdiomRegisterSummary {
  register: IdiomRegister;
  count: number;
  uniqueCount: number;
  shareOfMatches: number | null;
}

/**
 * A candidate altered echo: a span matching a listed idiom except
 * for one content word. Candidate only — coincidence and ordinary
 * phrasing produce these, so intent is the writer's call.
 */
export interface IdiomAlteredEcho {
  /** The span as it appears, normalized. */
  candidate: string;
  /** The listed idiom it echoes. */
  idiom: IdiomInfo;
  /** 0-based word position that differs. */
  differingPosition: number;
  /** Word the listed idiom has at that position. */
  expectedWord: string;
  /** Word the passage has instead. */
  seenWord: string;
  /** Content words that match the idiom in position. */
  matchedImageWords: string[];
  count: number;
  occurrences: IdiomOccurrence[];
  occurrencesTruncated: boolean;
}

export interface IdiomProfile {
  /** Words analyzed (after the word cap). */
  wordCount: number;
  /** Words in the whole input, before the word cap. */
  totalWordCount: number;
  uniqueWordCount: number;
  sentenceCount: number;
  lineCount: number;
  sampleStatus: "empty" | "small-sample" | "sample";
  truncatedByWordCap: boolean;
  /** Table-match occurrences (longest match wins, tokens consumed). */
  idiomMatchCount: number;
  idiomUniqueCount: number;
  /** Distinct idioms seen at least twice / exactly once. */
  repeatedIdiomCount: number;
  hapaxIdiomCount: number;
  /** Matches per 1000 words; a count, never a grade. */
  densityPer1000Words: number | null;
  /** Distinct tokens covered by at least one match. */
  markedTokenCount: number;
  /** Share of word tokens inside a matched idiom, 0..1. */
  markedTokenShare: number | null;
  /** Occurrences whose idiom also allows a literal reading. */
  ambiguousMatchCount: number;
  /** Every theme, canonical order, zero counts included. */
  byTheme: IdiomThemeSummary[];
  byForm: IdiomFormSummary[];
  byTransparency: IdiomTransparencySummary[];
  byRegister: IdiomRegisterSummary[];
  /** Grouped matches, count desc then A–Z, capped. */
  matches: IdiomMatch[];
  matchesTruncated: boolean;
  /** Candidate altered echoes, count desc then A–Z, capped. */
  alteredEchoes: IdiomAlteredEcho[];
  /** Total distinct altered-echo candidates before the cap. */
  alteredEchoTotal: number;
  alteredEchoesTruncated: boolean;
  /** Plain descriptive summary lines; never a verdict. */
  summary: string[];
  caveats: string[];
}

// ---------------------------------------------------------------------------
// Function words (image-word extraction + altered-echo gating)
// ---------------------------------------------------------------------------

const FUNCTION_WORD_LIST =
  "the a an this that these those each every any some no all both either " +
  "neither another other same own i you he she it we they me him her us " +
  "them my your his its our their mine yours hers ours theirs myself " +
  "yourself himself herself itself ourselves yourselves themselves who " +
  "whom whose which what whoever whatever someone somebody something " +
  "anyone anybody anything everyone everybody everything nobody nothing " +
  "am is are was were be been being have has had having do does did " +
  "doing done will would shall should can could may might must ought " +
  "don't doesn't didn't can't couldn't won't wouldn't isn't aren't " +
  "wasn't weren't haven't hasn't hadn't i'm you're he's she's it's " +
  "we're they're i've you've we've they've i'll you'll he'll she'll " +
  "we'll they'll i'd you'd he'd she'd we'd they'd let's that's there's " +
  "here's what's of at by for with about against between into through " +
  "during before after above below to from up down in out on off over " +
  "under again further then once here there when where why how and but " +
  "or nor so yet if because as until while although though since unless " +
  "whether than per via within without upon among across behind beyond " +
  "plus except around along toward towards onto beside near inside " +
  "outside underneath alongside throughout past not yes very really " +
  "just also too quite rather almost already still even only ever " +
  "always often sometimes more most much many few less " +
  "least someone's anyone's one's";

export const IDIOM_FUNCTION_WORDS: readonly string[] = Object.freeze(
  [...new Set(FUNCTION_WORD_LIST.split(/\s+/).filter(Boolean))].sort(),
);
const FUNCTION_WORD_SET = new Set(IDIOM_FUNCTION_WORDS);

function isContentWord(word: string): boolean {
  return word.length >= 2 && !FUNCTION_WORD_SET.has(word);
}

/** Is this word a content (image-carrying) word under the table set? */
export function isIdiomContentWord(word: string): boolean {
  const normalized = normalizeIdiomTerm(word);
  return (
    normalized.length >= 2 &&
    !normalized.includes(" ") &&
    !FUNCTION_WORD_SET.has(normalized)
  );
}

// ---------------------------------------------------------------------------
// Built-in table (hand-authored; original wording in every gloss)
// ---------------------------------------------------------------------------
//
// Entry encoding, one idiom per line segment:
//   phrase|gloss|form|transparency|flags
// form: v verb-phrase, n noun-phrase, p prepositional-phrase,
//       a adjective-phrase, b binomial, s simile, r proverb,
//       c clause
// transparency: t transparent, s semi-transparent, o opaque
// flags: a literal reading also possible, i informal lean,
//        f formal lean, l literary lean, - none

interface RawGroup {
  theme: IdiomTheme;
  entries: string;
  /** Canonical phrase -> explicit variant forms (same word count). */
  forms?: Record<string, readonly string[]>;
}

const RAW_GROUPS: readonly RawGroup[] = [
  {
    theme: "animal",
    entries:
      "let the cat out of the bag|reveal a secret by accident|v|o|a;" +
      "raining cats and dogs|raining very heavily|v|o|ai;" +
      "the elephant in the room|obvious problem nobody mentions|n|s|a;" +
      "a wild goose chase|futile search for something unattainable|n|s|a;" +
      "kill two birds with one stone|achieve two aims with one action|v|s|a;" +
      "the lion's share|the largest portion|n|s|-;" +
      "a dark horse|unexpected contender or little-known person|n|s|a;" +
      "hold your horses|wait and be patient|v|s|ai;" +
      "barking up the wrong tree|pursuing a mistaken line of thought|v|s|a;" +
      "let sleeping dogs lie|avoid reviving an old problem|v|s|a;" +
      "a can of worms|complicated problem opened up|n|s|a;" +
      "butterflies in your stomach|nervous fluttering feeling|n|s|a;" +
      "crocodile tears|insincere display of sorrow|n|o|a;" +
      "a snake in the grass|hidden treacherous person|n|s|a;" +
      "smell a rat|suspect deception|v|s|a;" +
      "take the bull by the horns|face a difficulty boldly|v|s|a;" +
      "a bull in a china shop|clumsy person in a delicate setting|n|s|a;" +
      "horse around|play roughly or fool about|v|o|ai;" +
      "pig out|eat greedily|v|o|ai;" +
      "chicken out|withdraw through fear|v|o|ai;" +
      "a chicken and egg problem|dilemma over which of two things came first|n|s|-;" +
      "don't count your chickens before they hatch|do not assume success before it happens|r|s|-;" +
      "the early bird catches the worm|early starters gain the advantage|r|s|-;" +
      "birds of a feather flock together|similar people gather together|r|t|-;" +
      "curiosity killed the cat|excessive inquiry can bring trouble|r|s|-;" +
      "a leopard cannot change its spots|basic nature does not change|r|s|a;" +
      "when pigs fly|never, at an impossible time|c|o|ai;" +
      "eager beaver|enthusiastic hard worker|n|s|ai;" +
      "busy bee|hardworking person|n|t|a;" +
      "night owl|person who stays active late at night|n|s|a;" +
      "early bird|person who rises early|n|s|a;" +
      "couch potato|inactive person who watches much television|n|s|ai;" +
      "a big fish in a small pond|important person in a small setting|n|s|a;" +
      "small fry|unimportant people or things|n|s|ai;" +
      "top dog|person in charge|n|s|ai;" +
      "black sheep|member regarded as an outsider or disgrace|n|s|a;" +
      "guinea pig|person or thing used for testing|n|s|a;" +
      "sacred cow|thing held immune from criticism|n|o|a;" +
      "white elephant|costly possession of little use|n|o|a;" +
      "red herring|distraction from the main issue|n|o|a;" +
      "sitting duck|easy target|n|s|a;" +
      "lame duck|ineffective person or outgoing officeholder|n|o|a;" +
      "get your ducks in a row|organize things properly|v|s|a;" +
      "like a fish out of water|uncomfortable in unfamiliar surroundings|s|s|a;" +
      "drink like a fish|drink heavily|s|s|ai;" +
      "work like a dog|work very hard|s|t|-;" +
      "as busy as a bee|very busy|s|t|-;" +
      "as blind as a bat|unable to see well|s|s|-;" +
      "as sly as a fox|cunning|s|t|-;" +
      "as stubborn as a mule|very stubborn|s|t|-;" +
      "as free as a bird|completely free|s|t|-;" +
      "as quiet as a mouse|very quiet|s|t|-;" +
      "as strong as an ox|very strong|s|t|-;" +
      "as slow as a snail|very slow|s|t|-;" +
      "as proud as a peacock|very proud|s|t|-;" +
      "as gentle as a lamb|very gentle|s|t|-",
    forms: {
      "let the cat out of the bag": ["lets the cat out of the bag"],
      "raining cats and dogs": ["rained cats and dogs", "rains cats and dogs"],
      "kill two birds with one stone": ["killed two birds with one stone", "kills two birds with one stone"],
      "barking up the wrong tree": ["barked up the wrong tree", "barks up the wrong tree"],
      "butterflies in your stomach": ["butterflies in my stomach", "butterflies in his stomach", "butterflies in her stomach", "butterflies in their stomach"],
      "smell a rat": ["smelled a rat", "smells a rat", "smelt a rat"],
      "take the bull by the horns": ["took the bull by the horns", "takes the bull by the horns"],
      "horse around": ["horsing around", "horsed around"],
      "pig out": ["pigging out", "pigged out"],
      "chicken out": ["chickening out", "chickened out"],
      "get your ducks in a row": ["get my ducks in a row", "get his ducks in a row", "get her ducks in a row", "get their ducks in a row", "got your ducks in a row", "got my ducks in a row"],
      "drink like a fish": ["drinks like a fish", "drank like a fish"],
      "work like a dog": ["works like a dog", "worked like a dog"],
    },
  },
  {
    theme: "body",
    entries:
      "cold feet|sudden loss of nerve before an event|n|s|a;" +
      "keep an eye on|watch or look after|v|s|a;" +
      "learn by heart|memorize exactly|v|s|a;" +
      "cost an arm and a leg|be very expensive|v|s|a;" +
      "pull your leg|tease you with something untrue|v|o|ai;" +
      "break a leg|good luck, said before a performance|v|o|ai;" +
      "a pain in the neck|annoying person or thing|n|s|ai;" +
      "get cold feet|lose nerve before an event|v|s|a;" +
      "have a heart of gold|be very kind and generous|v|s|a;" +
      "a heart of stone|unfeeling nature|n|s|a;" +
      "wear your heart on your sleeve|show feelings openly|v|s|a;" +
      "follow your heart|act on feelings rather than logic|v|t|a;" +
      "a change of heart|reversal of feelings or opinion|n|t|-;" +
      "heart to heart|frank and intimate|b|t|-;" +
      "by heart|from memory|p|s|a;" +
      "at heart|in one's true nature|p|s|-;" +
      "take heart|be encouraged|v|s|-;" +
      "lose heart|become discouraged|v|s|-;" +
      "heart and soul|with complete devotion|b|s|-;" +
      "turn a blind eye|pretend not to notice|v|s|a;" +
      "an eye for an eye|retaliation in kind|n|s|-;" +
      "see eye to eye|agree fully|v|s|a;" +
      "catch your eye|attract your attention|v|t|a;" +
      "keep your chin up|stay cheerful in difficulty|v|s|a;" +
      "keep your head|stay calm|v|s|a;" +
      "lose your head|panic or act rashly|v|s|a;" +
      "over your head|beyond your understanding or authority|p|s|a;" +
      "off the top of your head|from immediate memory, without checking|p|s|a;" +
      "a head start|advantage gained by starting early|n|t|a;" +
      "use your head|think sensibly|v|t|a;" +
      "get your head around|come to understand something difficult|v|s|a;" +
      "wrap your head around|come to understand something difficult|v|s|a;" +
      "a slap in the face|insult or rebuff|n|s|a;" +
      "face the music|accept the consequences|v|o|-;" +
      "save face|avoid humiliation|v|s|-;" +
      "lose face|suffer humiliation|v|s|-;" +
      "keep a straight face|avoid laughing or showing feeling|v|t|a;" +
      "on the face of it|apparently, at first sight|p|s|-;" +
      "in your face|confrontational and direct|p|s|ai;" +
      "bite your tongue|stop yourself from speaking|v|s|a;" +
      "hold your tongue|keep silent|v|s|a;" +
      "on the tip of your tongue|almost remembered or about to be said|p|s|a;" +
      "a slip of the tongue|unintended spoken mistake|n|t|-;" +
      "tongue in cheek|ironic and not meant seriously|p|s|a;" +
      "lend an ear|listen|v|s|al;" +
      "all ears|listening eagerly|a|s|a;" +
      "music to your ears|welcome news or sound|n|s|a;" +
      "play it by ear|improvise as things develop|v|o|a;" +
      "turn a deaf ear|ignore or refuse to listen|v|s|a;" +
      "get your hands dirty|do practical or unpleasant work|v|s|a;" +
      "hands down|easily and decisively|p|s|a;" +
      "out of hand|out of control|p|s|a;" +
      "in hand|under control or being dealt with|p|s|a;" +
      "at hand|near or about to happen|p|s|a;" +
      "hand in hand|together, or closely linked|b|t|a;" +
      "wash your hands of|refuse further responsibility for|v|s|a;" +
      "tie your hands|restrict your freedom to act|v|s|a;" +
      "sit on your hands|take no action|v|s|a;" +
      "a helping hand|assistance|n|t|a;" +
      "lend a hand|help|v|s|a;" +
      "back on your feet|recovered after illness or trouble|p|s|a;" +
      "drag your feet|delay deliberately|v|s|a;" +
      "find your feet|become confident in a new situation|v|s|a;" +
      "stand on your own two feet|be independent|v|t|a;" +
      "get off on the wrong foot|start badly|v|s|a;" +
      "put your foot down|insist firmly|v|s|a;" +
      "put your foot in your mouth|say something tactless|v|s|a;" +
      "shoot yourself in the foot|harm your own cause|v|s|a;" +
      "a chip on your shoulder|lasting grievance or resentment|n|o|-;" +
      "shoulder to shoulder|side by side in support|b|t|a;" +
      "a weight off your shoulders|relief from a burden|n|s|a;" +
      "turn your back on|reject or abandon|v|s|a;" +
      "behind your back|without your knowledge|p|s|a;" +
      "stab in the back|betrayal by someone trusted|n|s|a;" +
      "break your back|work extremely hard|v|s|a;" +
      "bend over backwards|make every effort to help|v|s|a;" +
      "skin and bones|extremely thin|b|s|a;" +
      "to the bone|thoroughly, or very deeply|p|s|a;" +
      "feel it in your bones|have a strong intuition|v|s|a;" +
      "a bone of contention|subject of ongoing dispute|n|s|-;" +
      "pick a bone|raise a complaint to discuss|v|o|ai;" +
      "blood is thicker than water|family ties are strongest|r|s|-;" +
      "in cold blood|deliberately and without emotion|p|s|a;" +
      "make your blood boil|make you very angry|v|s|a;" +
      "sweat blood|work extremely hard or worry greatly|v|s|a;" +
      "breathe down your neck|watch or pressure you closely|v|s|a;" +
      "stick your neck out|take a risk by speaking or acting|v|s|a;" +
      "up to your neck|deeply involved in trouble or work|p|s|a;" +
      "a frog in your throat|hoarseness that makes speaking hard|n|s|a;" +
      "clear your throat|make a sound to attract attention or prepare to speak|v|t|a;" +
      "a lump in your throat|tight feeling from emotion|n|s|a;",
    forms: {
      "keep an eye on": ["kept an eye on", "keeps an eye on", "keeping an eye on"],
      "learn by heart": ["learned by heart", "learnt by heart", "learns by heart"],
      "cost an arm and a leg": ["costs an arm and a leg"],
      "pull your leg": ["pull my leg", "pull his leg", "pull her leg", "pull their leg", "pulling your leg", "pulling my leg"],
      "get cold feet": ["got cold feet", "gets cold feet"],
      "wear your heart on your sleeve": ["wear my heart on my sleeve", "wears your heart on your sleeve", "wore your heart on your sleeve"],
      "follow your heart": ["follow my heart", "followed your heart", "follows your heart"],
      "turn a blind eye": ["turned a blind eye", "turns a blind eye"],
      "see eye to eye": ["saw eye to eye", "sees eye to eye"],
      "catch your eye": ["catch my eye", "caught your eye", "caught my eye", "catches your eye"],
      "keep your head": ["keep my head", "kept your head", "kept my head"],
      "lose your head": ["lose my head", "lost your head", "lost my head"],
      "get your head around": ["get my head around", "got your head around", "got my head around"],
      "wrap your head around": ["wrap my head around", "wrapped your head around"],
      "face the music": ["faced the music", "faces the music"],
      "keep a straight face": ["kept a straight face", "keeps a straight face"],
      "bite your tongue": ["bite my tongue", "bit your tongue", "bit my tongue"],
      "hold your tongue": ["hold my tongue", "held your tongue"],
      "lend an ear": ["lent an ear"],
      "play it by ear": ["played it by ear", "playing it by ear"],
      "turn a deaf ear": ["turned a deaf ear", "turns a deaf ear"],
      "get your hands dirty": ["get my hands dirty", "got your hands dirty", "got my hands dirty"],
      "wash your hands of": ["wash my hands of", "washed your hands of"],
      "lend a hand": ["lent a hand", "lends a hand"],
      "drag your feet": ["dragging your feet", "dragged your feet"],
      "find your feet": ["find my feet", "found your feet", "found my feet"],
      "get off on the wrong foot": ["got off on the wrong foot"],
      "put your foot down": ["put my foot down", "puts your foot down"],
      "shoot yourself in the foot": ["shot yourself in the foot", "shoot myself in the foot"],
      "turn your back on": ["turn my back on", "turned your back on", "turned my back on"],
      "bend over backwards": ["bent over backwards", "bends over backwards"],
      "make your blood boil": ["make my blood boil", "makes your blood boil", "made your blood boil"],
      "stick your neck out": ["stick my neck out", "stuck your neck out", "stuck my neck out"],
    },
  },
  {
    theme: "food-and-drink",
    entries:
      "a piece of cake|something very easy|n|o|a;" +
      "spill the beans|reveal secret information|v|o|a;" +
      "in a pickle|in a difficult situation|p|o|ai;" +
      "full of beans|full of energy and enthusiasm|a|o|ai;" +
      "the icing on the cake|extra benefit beyond what was already good|n|s|a;" +
      "have your cake and eat it|enjoy two incompatible advantages|v|s|a;" +
      "a hard nut to crack|difficult problem or person|n|s|a;" +
      "in a nutshell|in brief summary|p|s|a;" +
      "go bananas|become wildly excited or angry|v|o|ai;" +
      "top banana|most important person|n|o|ai;" +
      "a couch potato|inactive television watcher|n|s|ai;" +
      "small potatoes|something trivial or unimportant|n|s|ai;" +
      "a hot potato|controversial issue people avoid|n|s|a;" +
      "drop like a hot potato|abandon suddenly|v|s|a;" +
      "cool as a cucumber|calm under pressure|s|s|-;" +
      "as cool as a cucumber|calm under pressure|s|s|-;" +
      "sour grapes|disparagement of something unattainable|n|s|a;" +
      "the apple of your eye|person cherished above all|n|o|a;" +
      "a bad apple|person who spoils a group|n|s|a;" +
      "upset the apple cart|spoil a plan or arrangement|v|s|a;" +
      "a bite at the cherry|an opportunity to try|n|s|a;" +
      "the cherry on top|finishing touch that makes something better|n|s|a;" +
      "life is a bowl of cherries|life is pleasant and easy|c|s|a;" +
      "a plum job|desirable well-paid job|n|s|a;" +
      "go pear shaped|go wrong|v|o|ai;" +
      "sell like hot cakes|sell very quickly|v|s|a;" +
      "take the biscuit|be the most remarkable or outrageous example|v|o|ai;" +
      "a smart cookie|clever person|n|s|ai;" +
      "a tough cookie|resilient or difficult person|n|s|ai;" +
      "caught with your hand in the cookie jar|caught in the act of wrongdoing|v|s|a;" +
      "bring home the bacon|earn the household income|v|s|a;" +
      "save your bacon|rescue you from trouble|v|o|ai;" +
      "chew the fat|chat at length|v|o|ai;" +
      "chew over|think about carefully|v|s|a;" +
      "bite off more than you can chew|take on more than you can manage|v|s|a;" +
      "bite the hand that feeds you|harm someone who helps you|v|s|a;" +
      "eat your words|admit you were wrong|v|s|a;" +
      "eat humble pie|admit error and apologize humbly|v|s|a;" +
      "have a lot on your plate|have much to deal with|v|s|a;" +
      "on your plate|among your responsibilities|p|s|a;" +
      "a recipe for disaster|course certain to end badly|n|s|a;" +
      "a taste of your own medicine|same bad treatment you gave others|n|s|a;" +
      "take with a grain of salt|view with skepticism|v|s|a;" +
      "salt of the earth|fundamentally good and honest people|n|s|a;" +
      "worth your salt|competent at your job|a|s|a;" +
      "bread and butter|main source of income|b|s|a;" +
      "butter someone up|flatter to gain favor|v|s|ai;" +
      "know which side your bread is buttered|know where your advantage lies|v|s|a;" +
      "a bun in the oven|pregnancy|n|o|ai;" +
      "half baked|poorly thought out|a|s|a;" +
      "in the soup|in trouble|p|o|ai;" +
      "soup to nuts|from beginning to end|b|o|ai;" +
      "a storm in a teacup|great fuss over a trivial matter|n|s|a;" +
      "not my cup of tea|not to my taste|n|s|a;" +
      "a cup of tea|something one enjoys or is suited to|n|o|a;" +
      "spill your guts|confess everything|v|s|ai;" +
      "stew in your own juice|suffer consequences of your actions|v|s|a;" +
      "in hot water|in trouble|p|s|a;" +
      "like two peas in a pod|very similar|s|t|a;" +
      "cream of the crop|the very best|n|s|a;" +
      "the proof is in the pudding|results show the true quality|r|s|a;" +
      "too many cooks spoil the broth|too many people ruin a task|r|t|-;" +
      "you cannot have your cake and eat it|you cannot enjoy incompatible advantages|r|s|a;" +
      "an apple a day keeps the doctor away|healthy habits prevent illness|r|s|a;" +
      "cry over spilled milk|waste time regretting the past|v|s|a",
    forms: {
      "spill the beans": ["spilled the beans", "spills the beans", "spilling the beans"],
      "have your cake and eat it": ["have my cake and eat it", "has your cake and eat it"],
      "go bananas": ["went bananas", "goes bananas", "going bananas"],
      "upset the apple cart": ["upsets the apple cart"],
      "go pear shaped": ["went pear shaped", "gone pear shaped", "goes pear shaped"],
      "sell like hot cakes": ["sold like hot cakes", "sells like hot cakes", "selling like hot cakes"],
      "take the biscuit": ["takes the biscuit", "took the biscuit"],
      "bring home the bacon": ["brings home the bacon", "brought home the bacon"],
      "chew the fat": ["chewing the fat", "chewed the fat"],
      "bite off more than you can chew": ["bite off more than i can chew", "bit off more than you can chew"],
      "eat your words": ["eat my words", "ate your words", "ate my words"],
      "eat humble pie": ["ate humble pie", "eats humble pie"],
      "have a lot on your plate": ["have a lot on my plate", "has a lot on your plate", "had a lot on your plate"],
      "take with a grain of salt": ["took with a grain of salt", "takes with a grain of salt"],
      "cry over spilled milk": ["crying over spilled milk", "cried over spilled milk"],
    },
  },
  {
    theme: "weather-and-nature",
    entries:
      "break the ice|ease initial social awkwardness|v|s|a;" +
      "under the weather|feeling ill|p|o|-;" +
      "once in a blue moon|very rarely|p|o|a;" +
      "out of the blue|unexpectedly|p|s|a;" +
      "a bolt from the blue|sudden unexpected event|n|s|a;" +
      "on cloud nine|extremely happy|p|o|-;" +
      "in the clouds|daydreaming or unrealistic|p|s|a;" +
      "head in the clouds|absent-minded or unrealistic|n|s|a;" +
      "every cloud has a silver lining|difficult times have a hopeful side|r|s|-;" +
      "a silver lining|hopeful aspect of a bad situation|n|s|a;" +
      "weather the storm|survive a difficult period|v|s|a;" +
      "calm before the storm|quiet period before trouble|n|s|a;" +
      "take by storm|win sudden great success or popularity|v|s|a;" +
      "steal your thunder|take attention or credit from you|v|s|a;" +
      "rain on your parade|spoil your plans or enthusiasm|v|s|a;" +
      "come rain or shine|whatever happens|p|s|a;" +
      "save for a rainy day|keep money for future trouble|v|s|a;" +
      "a rainy day|future time of need|n|s|a;" +
      "right as rain|perfectly well or correct|a|s|ai;" +
      "chase rainbows|pursue unrealistic hopes|v|s|a;" +
      "over the rainbow|in an idealized distant place|p|s|a;" +
      "a drop in the ocean|tiny amount compared with what is needed|n|s|a;" +
      "a drop in the bucket|tiny amount compared with what is needed|n|s|a;" +
      "in deep water|in serious trouble|p|s|a;" +
      "test the waters|try something cautiously first|v|s|a;" +
      "muddy the waters|make a situation less clear|v|s|a;" +
      "still waters run deep|quiet people may have deep feelings|r|s|a;" +
      "blood in the water|sign of vulnerability inviting attack|n|s|a;" +
      "like a duck to water|naturally and easily|s|s|a;" +
      "water under the bridge|past trouble now forgiven or irrelevant|n|s|a;" +
      "burn your bridges|destroy a way back or a relationship|v|s|a;" +
      "cross that bridge when you come to it|deal with a problem when it arises|v|s|a;" +
      "on thin ice|in a risky or precarious position|p|s|a;" +
      "skate on thin ice|take a risk|v|s|a;" +
      "the tip of the iceberg|small visible part of a larger problem|n|s|a;" +
      "break the surface|make a first small progress|v|s|a;" +
      "snowed under|overwhelmed with work|a|s|a;" +
      "a snowball effect|process that grows as it continues|n|s|a;" +
      "freeze up|become unable to act or speak|v|s|a;" +
      "leave out in the cold|exclude or neglect|v|s|a;" +
      "cold shoulder|deliberate unfriendliness|n|s|a;" +
      "give the cold shoulder|treat with deliberate unfriendliness|v|s|a;" +
      "break the cold snap|end a period of cold or hostility|v|s|a;" +
      "a breath of fresh air|welcome change or new person|n|s|a;" +
      "clear the air|resolve tension by talking|v|s|a;" +
      "up in the air|undecided or uncertain|p|s|a;" +
      "in the air|felt by many, or about to happen|p|s|a;" +
      "walk on air|feel elated|v|s|a;" +
      "thin air|nowhere, as in vanishing completely|n|s|a;" +
      "out of thin air|from nowhere|p|s|a;" +
      "fan the flames|make a bad situation worse|v|s|a;" +
      "add fuel to the fire|make a conflict worse|v|s|a;" +
      "fight fire with fire|respond in kind to an attack|v|s|a;" +
      "catch fire|become popular or exciting suddenly|v|s|a;" +
      "on fire|performing brilliantly|p|s|ai;" +
      "burn the midnight oil|work late into the night|v|s|a;" +
      "burn out|become exhausted from overwork|v|s|a;" +
      "go up in flames|fail suddenly and completely|v|s|a;" +
      "smoke and mirrors|deceptive display|b|s|a;" +
      "where there is smoke there is fire|rumors often have some basis|r|s|a;" +
      "the grass is always greener|other situations seem better than one's own|r|s|a;" +
      "make hay while the sun shines|use an opportunity while it lasts|r|s|a;" +
      "a ray of sunshine|person or thing bringing happiness|n|s|a;" +
      "the calm before the storm|quiet before trouble|n|s|a;" +
      "in the eye of the storm|at the center of turmoil|p|s|a;" +
      "a perfect storm|combination of bad circumstances|n|s|a;" +
      "blow hot and cold|alternate between enthusiasm and indifference|v|s|a;" +
      "a windfall|unexpected gain|n|s|a;" +
      "get wind of|hear a rumor of|v|s|a;" +
      "second wind|renewed energy after tiredness|n|s|a;" +
      "sail close to the wind|take risks near the limit|v|s|a;" +
      "take the wind out of your sails|deflate your confidence|v|s|a;" +
      "a mountain to climb|large difficult task ahead|n|s|a;" +
      "move mountains|achieve something very difficult|v|s|a;" +
      "make a mountain out of a molehill|exaggerate a small problem|v|s|a;" +
      "over the hill|past one's prime|p|s|ai;" +
      "downhill from here|becoming easier, or worsening, by context|p|s|a;" +
      "an uphill battle|difficult struggle|n|s|a;" +
      "rock bottom|lowest possible point|n|s|a;" +
      "hit rock bottom|reach the lowest point|v|s|a;" +
      "solid as a rock|very reliable or firm|s|t|a;" +
      "between a rock and a hard place|faced with two bad options|p|s|a;" +
      "leave no stone unturned|search thoroughly|v|s|a;" +
      "a rolling stone gathers no moss|constant movers avoid ties or responsibilities|r|s|a;" +
      "set in stone|fixed and unchangeable|a|s|a;" +
      "carved in stone|fixed and unchangeable|a|s|a;" +
      "out of the woods|past the worst danger|p|s|a;" +
      "not out of the woods|still in difficulty|p|s|a;" +
      "can't see the forest for the trees|miss the whole by focusing on details|v|s|a;" +
      "beat around the bush|avoid saying what you mean|v|s|a;" +
      "out on a limb|in a vulnerable isolated position|p|s|a;" +
      "go out on a limb|take a risk by supporting or predicting|v|s|a;" +
      "turn over a new leaf|start behaving better|v|s|a;" +
      "take a leaf out of your book|imitate your example|v|s|a;" +
      "shake like a leaf|tremble with fear or cold|v|t|a;" +
      "rooted to the spot|unable to move from shock|a|s|a;" +
      "take root|become established|v|s|a;" +
      "nip in the bud|stop something at an early stage|v|s|a",
    forms: {
      "break the ice": ["broke the ice", "breaks the ice", "breaking the ice"],
      "weather the storm": ["weathered the storm", "weathers the storm"],
      "take by storm": ["took by storm", "takes by storm"],
      "steal your thunder": ["steal my thunder", "stole your thunder", "stole my thunder"],
      "rain on your parade": ["rain on my parade", "rained on your parade", "rained on my parade"],
      "save for a rainy day": ["saved for a rainy day", "saving for a rainy day"],
      "test the waters": ["tested the waters", "testing the waters"],
      "muddy the waters": ["muddied the waters", "muddying the waters"],
      "burn your bridges": ["burn my bridges", "burned your bridges", "burnt your bridges"],
      "skate on thin ice": ["skating on thin ice", "skated on thin ice"],
      "freeze up": ["froze up", "freezes up", "freezing up"],
      "give the cold shoulder": ["gave the cold shoulder", "gives the cold shoulder"],
      "clear the air": ["cleared the air", "clears the air"],
      "walk on air": ["walking on air", "walked on air"],
      "fan the flames": ["fanned the flames", "fanning the flames"],
      "add fuel to the fire": ["added fuel to the fire", "adding fuel to the fire"],
      "catch fire": ["caught fire", "catches fire"],
      "burn the midnight oil": ["burned the midnight oil", "burning the midnight oil"],
      "burn out": ["burned out", "burnt out", "burning out"],
      "go up in flames": ["went up in flames", "gone up in flames"],
      "get wind of": ["got wind of", "gets wind of"],
      "take the wind out of your sails": ["take the wind out of my sails", "took the wind out of your sails"],
      "move mountains": ["moved mountains", "moving mountains"],
      "hit rock bottom": ["hits rock bottom", "hitting rock bottom"],
      "leave no stone unturned": ["left no stone unturned", "leaves no stone unturned"],
      "beat around the bush": ["beating around the bush", "beats around the bush"],
      "go out on a limb": ["went out on a limb", "going out on a limb"],
      "turn over a new leaf": ["turned over a new leaf", "turning over a new leaf"],
      "take a leaf out of your book": ["take a leaf out of my book", "took a leaf out of your book"],
      "nip in the bud": ["nipped in the bud", "nipping in the bud"],
    },
  },
  {
    theme: "money-and-work",
    entries:
      "make ends meet|earn enough to cover expenses|v|s|-;" +
      "break even|make neither profit nor loss|v|s|-;" +
      "in the red|in debt or losing money|p|s|a;" +
      "in the black|in profit|p|s|a;" +
      "cost a fortune|be very expensive|v|t|-;" +
      "cost a pretty penny|be expensive|v|s|ai;" +
      "a pretty penny|large sum of money|n|s|ai;" +
      "tighten your belt|spend less|v|s|a;" +
      "live beyond your means|spend more than you earn|v|t|-;" +
      "live from hand to mouth|have barely enough to survive|v|s|a;" +
      "hand to mouth|barely sufficient|b|s|a;" +
      "money does not grow on trees|money must be earned, not wasted|r|t|-;" +
      "money talks|wealth brings influence|r|s|-;" +
      "put your money where your mouth is|back words with action or payment|v|s|ai;" +
      "put your money on|bet on or support|v|s|a;" +
      "a cash cow|reliable source of profit|n|s|a;" +
      "cash in|take advantage or convert to money|v|s|a;" +
      "fork out|pay reluctantly|v|o|ai;" +
      "shell out|pay, often reluctantly|v|o|ai;" +
      "foot the bill|pay the cost|v|s|a;" +
      "pick up the tab|pay for others|v|s|ai;" +
      "a blank check|unlimited freedom or funding|n|s|a;" +
      "balance the books|make accounts agree|v|t|a;" +
      "cook the books|falsify accounts|v|s|a;" +
      "off the books|not officially recorded|p|s|a;" +
      "on the books|officially recorded|p|s|a;" +
      "a golden handshake|large payment on leaving a job|n|s|a;" +
      "a golden parachute|large payment if a job is lost|n|s|a;" +
      "climb the corporate ladder|advance in a company|v|s|a;" +
      "climb the ladder|advance in status|v|s|a;" +
      "get your foot in the door|gain a first opportunity|v|s|a;" +
      "a foot in the door|first opportunity to enter|n|s|a;" +
      "learn the ropes|learn how a job or system works|v|o|-;" +
      "show the ropes|teach how a job or system works|v|o|-;" +
      "know the ropes|understand how things work|v|o|-;" +
      "back to the drawing board|start planning again after failure|p|s|a;" +
      "back to square one|back to the beginning|p|s|a;" +
      "think outside the box|think creatively beyond conventions|v|s|a;" +
      "outside the box|creative and unconventional|p|s|a;" +
      "a dead end job|job with no prospects|n|s|a;" +
      "a dead end|situation with no progress possible|n|s|a;" +
      "burn the candle at both ends|overwork by day and night|v|s|a;" +
      "all in a day's work|normal part of the job|p|s|-;" +
      "work your fingers to the bone|work extremely hard|v|s|a;" +
      "work against the clock|work urgently to meet a deadline|v|s|a;" +
      "race against the clock|hurry to finish before a deadline|v|s|a;" +
      "beat the clock|finish before a deadline|v|s|a;" +
      "on the clock|during paid working time|p|s|a;" +
      "off the clock|outside paid working time|p|s|a;" +
      "punch the clock|record arrival or departure at work|v|s|a;" +
      "a nine to five|regular office job|n|s|a;" +
      "call it a day|stop working for the day|v|s|a;" +
      "call it quits|stop or give up|v|s|ai;" +
      "get the sack|be dismissed from a job|v|o|ai;" +
      "give the sack|dismiss from a job|v|o|ai;" +
      "pink slip|notice of dismissal|n|s|ai;" +
      "out of work|unemployed|p|t|-;" +
      "between jobs|temporarily unemployed|p|s|-;" +
      "a stepping stone|stage toward a goal|n|s|a;" +
      "a stumbling block|obstacle to progress|n|s|a;" +
      "cut corners|do something cheaply or incompletely|v|s|a;" +
      "cut costs|reduce spending|v|t|-;" +
      "cut your losses|stop a failing effort to limit harm|v|s|a;" +
      "a cut above|better than others|n|s|a;" +
      "make a killing|earn a large profit quickly|v|s|ai;" +
      "strike gold|find sudden success or wealth|v|s|a;" +
      "hit pay dirt|find success or wealth|v|o|ai;" +
      "a gold mine|rich source of profit or information|n|s|a;" +
      "worth its weight in gold|extremely valuable or useful|a|s|a;" +
      "all that glitters is not gold|attractive appearance can deceive|r|s|-;" +
      "a penny saved is a penny earned|saving is as good as earning|r|t|-;" +
      "a penny for your thoughts|tell me what you are thinking|c|s|-;" +
      "penny wise and pound foolish|careful with small sums, careless with large|a|s|-;" +
      "in for a penny in for a pound|committed once started|r|s|-;" +
      "break the bank|cost too much or win all available money|v|s|a;" +
      "laugh all the way to the bank|profit while others doubt|v|s|ai;" +
      "rob peter to pay paul|pay one debt by creating another|v|s|-;" +
      "a nest egg|savings kept for the future|n|s|a;" +
      "feather your nest|enrich yourself, often unfairly|v|s|a;" +
      "line your pockets|make money, often dishonestly|v|s|a;" +
      "deep pockets|great wealth|n|s|a;" +
      "burn a hole in your pocket|money eager to be spent|v|s|a;" +
      "money burning a hole in your pocket|money eager to be spent|n|s|a;" +
      "on a shoestring|with very little money|p|s|a;" +
      "a shoestring budget|very small budget|n|s|a;" +
      "pay through the nose|pay far too much|v|o|ai;" +
      "pay an arm and a leg|pay a very high price|v|s|a;" +
      "daylight robbery|blatantly excessive price|n|s|ai;" +
      "a rip off|overpriced or fraudulent thing|n|s|ai;" +
      "rip off|cheat or overcharge|v|s|ai;" +
      "a steal|bargain at a low price|n|s|ai;" +
      "for a song|very cheaply|p|o|a;" +
      "dirt cheap|very cheap|a|s|ai;" +
      "cheap as chips|very cheap|s|s|ai;" +
      "slave away|work very hard for long|v|s|a;" +
      "nose to the grindstone|working hard without pause|n|s|a;" +
      "keep your nose to the grindstone|work hard continuously|v|s|a;" +
      "elbow grease|hard physical effort|n|o|ai",
    forms: {
      "make ends meet": ["makes ends meet", "made ends meet", "making ends meet"],
      "break even": ["broke even", "breaks even", "breaking even"],
      "tighten your belt": ["tighten my belt", "tightened your belt", "tightening your belt"],
      "live beyond your means": ["live beyond my means", "lived beyond your means"],
      "put your money where your mouth is": ["put my money where my mouth is"],
      "cash in": ["cashed in", "cashing in"],
      "fork out": ["forked out", "forking out"],
      "shell out": ["shelled out", "shelling out"],
      "foot the bill": ["footed the bill", "foots the bill"],
      "pick up the tab": ["picked up the tab", "picking up the tab"],
      "cook the books": ["cooked the books", "cooking the books"],
      "climb the corporate ladder": ["climbed the corporate ladder", "climbing the corporate ladder"],
      "get your foot in the door": ["get my foot in the door", "got your foot in the door", "got my foot in the door"],
      "learn the ropes": ["learned the ropes", "learning the ropes", "learnt the ropes"],
      "think outside the box": ["thinking outside the box", "thought outside the box"],
      "burn the candle at both ends": ["burning the candle at both ends", "burned the candle at both ends"],
      "beat the clock": ["beating the clock", "beats the clock"],
      "call it a day": ["called it a day", "calling it a day"],
      "call it quits": ["called it quits", "calling it quits"],
      "get the sack": ["got the sack", "gets the sack"],
      "cut corners": ["cutting corners", "cuts corners"],
      "cut your losses": ["cut my losses", "cutting your losses"],
      "make a killing": ["made a killing", "making a killing"],
      "strike gold": ["struck gold", "striking gold"],
      "hit pay dirt": ["hitting pay dirt", "hits pay dirt"],
      "break the bank": ["broke the bank", "breaking the bank"],
      "feather your nest": ["feather my nest", "feathered your nest"],
      "line your pockets": ["line my pockets", "lined your pockets", "lining your pockets"],
      "pay through the nose": ["paid through the nose", "paying through the nose"],
      "rip off": ["ripped off", "ripping off", "rips off"],
      "keep your nose to the grindstone": ["keep my nose to the grindstone", "kept your nose to the grindstone"],
    },
  },
  {
    theme: "time",
    entries:
      "in the nick of time|at the last possible moment|p|s|a;" +
      "just in time|at the last possible moment|p|t|-;" +
      "in time|early enough|p|t|a;" +
      "on time|at the scheduled time|p|t|a;" +
      "ahead of time|earlier than scheduled|p|t|-;" +
      "behind the times|outdated in ideas or methods|p|s|a;" +
      "ahead of your time|more advanced than contemporaries|p|s|a;" +
      "time flies|time passes quickly|c|t|a;" +
      "time is money|time is a valuable resource|r|s|-;" +
      "kill time|pass time while waiting|v|s|a;" +
      "waste time|use time unproductively|v|t|-;" +
      "save time|reduce time needed|v|t|-;" +
      "make time|find time in a schedule|v|t|-;" +
      "take your time|do something without hurry|v|t|a;" +
      "take time|require time|v|t|a;" +
      "in no time|very soon or quickly|p|s|-;" +
      "in due time|at the proper future time|p|s|f;" +
      "in good time|early enough, or eventually|p|s|a;" +
      "for the time being|temporarily|p|s|-;" +
      "at the same time|simultaneously, or nevertheless|p|t|-;" +
      "from time to time|occasionally|p|t|-;" +
      "time after time|repeatedly|b|t|-;" +
      "time and again|repeatedly|b|t|-;" +
      "day after day|repeatedly over many days|b|t|-;" +
      "day by day|gradually each day|b|t|-;" +
      "year after year|repeatedly over many years|b|t|-;" +
      "sooner or later|eventually|b|t|-;" +
      "now or never|the only chance is now|b|s|-;" +
      "better late than never|late is better than not at all|r|t|-;" +
      "the eleventh hour|last possible moment|n|s|a;" +
      "at the eleventh hour|at the last possible moment|p|s|a;" +
      "around the clock|all day and night|p|s|a;" +
      "against the clock|under time pressure|p|s|a;" +
      "watch the clock|keep checking the time, often wanting to leave|v|t|a;" +
      "turn back the clock|return to an earlier state|v|s|a;" +
      "the clock is ticking|time is running out|c|s|a;" +
      "a race against time|urgent effort before a deadline|n|s|a;" +
      "in the long run|over a long period eventually|p|s|a;" +
      "in the short run|over a brief period|p|s|a;" +
      "for good|permanently|p|o|-;" +
      "for now|temporarily|p|t|-;" +
      "once and for all|finally and definitively|b|s|-;" +
      "first things first|deal with priorities in order|c|t|-;" +
      "last but not least|last mentioned but equally important|c|s|-;" +
      "at first glance|on first impression|p|s|a;" +
      "at first sight|on first seeing|p|t|a;" +
      "love at first sight|immediate romantic attraction|n|s|a;" +
      "in the blink of an eye|extremely quickly|p|s|a;" +
      "before you know it|very soon, surprisingly|p|s|-;" +
      "all of a sudden|suddenly|p|s|-;" +
      "at the drop of a hat|immediately and willingly|p|o|-;" +
      "in a flash|very quickly|p|s|a;" +
      "in a heartbeat|instantly|p|s|a;" +
      "a long time coming|long awaited or overdue|n|t|-;" +
      "about time|finally happening after delay|a|s|ai;" +
      "high time|past the proper time|a|s|-;" +
      "make up for lost time|compensate for time wasted|v|t|-;" +
      "buy time|delay to gain advantage|v|s|a;" +
      "borrowed time|time beyond what was expected|n|s|a;" +
      "on borrowed time|living or lasting beyond expectation|p|s|a;" +
      "the sands of time|passing of time|n|s|l;" +
      "a stitch in time saves nine|prompt action prevents bigger trouble|r|s|-;" +
      "time heals all wounds|pain lessens with time|r|s|-;" +
      "there is no time like the present|act now rather than later|r|t|-;" +
      "strike while the iron is hot|act while opportunity lasts|r|s|a;" +
      "seize the day|use the present opportunity|v|s|l;" +
      "seize the moment|use the present opportunity|v|t|-;" +
      "miss the boat|miss an opportunity|v|s|a;" +
      "miss the bus|miss an opportunity|v|s|a;" +
      "a window of opportunity|brief chance to act|n|s|a;" +
      "golden opportunity|excellent chance|n|t|-;" +
      "second chance|another opportunity after failure|n|t|-;" +
      "last chance|final opportunity|n|t|-;" +
      "at a moment's notice|immediately when asked|p|s|-;" +
      "on the spur of the moment|impulsively, without planning|p|s|a;" +
      "spur of the moment|impulsive|a|s|-;" +
      "in the heat of the moment|during intense emotion|p|s|a;" +
      "a moment of truth|decisive revealing moment|n|s|-;" +
      "the moment of truth|decisive revealing moment|n|s|-",
    forms: {
      "time flies": ["time flew"],
      "kill time": ["killing time", "killed time"],
      "take your time": ["take my time", "took your time", "taking your time"],
      "beat the clock": ["beating the clock", "beats the clock"],
      "turn back the clock": ["turned back the clock", "turning back the clock"],
      "buy time": ["bought time", "buying time"],
      "miss the boat": ["missed the boat", "missing the boat"],
      "miss the bus": ["missed the bus", "missing the bus"],
      "seize the day": ["seized the day", "seizing the day"],
      "seize the moment": ["seized the moment", "seizing the moment"],
    },
  },
  {
    theme: "emotion-and-mind",
    entries:
      "over the moon|extremely happy|p|o|ai;" +
      "on top of the world|extremely happy and successful|p|s|a;" +
      "down in the dumps|sad or depressed|p|s|ai;" +
      "down in the mouth|sad or discouraged|p|s|ai;" +
      "feel blue|feel sad|v|s|a;" +
      "have the blues|feel sad or melancholy|v|s|a;" +
      "a heavy heart|sorrowful feeling|n|s|a;" +
      "with a heavy heart|sorrowfully|p|s|a;" +
      "break your heart|cause you deep sorrow|v|s|a;" +
      "pour your heart out|confide feelings fully|v|s|a;" +
      "open your heart|share feelings or be receptive|v|s|a;" +
      "close to your heart|deeply important to you|p|s|a;" +
      "dear to your heart|deeply cherished|p|s|a;" +
      "listen to your heart|trust your feelings|v|t|a;" +
      "have a heart|be compassionate|v|s|a;" +
      "take to heart|be deeply affected by|v|s|a;" +
      "take it to heart|be deeply affected by criticism|v|s|a;" +
      "a heart of gold|very kind nature|n|s|a;" +
      "lose your temper|become angry suddenly|v|s|-;" +
      "keep your temper|stay calm|v|s|-;" +
      "fly off the handle|lose temper suddenly|v|o|ai;" +
      "hit the roof|become very angry|v|s|ai;" +
      "hit the ceiling|become very angry|v|s|ai;" +
      "blow your top|lose temper|v|s|ai;" +
      "see red|become suddenly angry|v|s|a;" +
      "drive you up the wall|irritate you greatly|v|s|ai;" +
      "drive you crazy|irritate or excite you greatly|v|s|ai;" +
      "get on your nerves|irritate you|v|s|a;" +
      "a bundle of nerves|very anxious person|n|s|a;" +
      "on edge|anxious or irritable|p|s|a;" +
      "on pins and needles|anxiously waiting|p|s|a;" +
      "cold sweat|anxious perspiration from fear|n|s|a;" +
      "scared stiff|terrified|a|s|ai;" +
      "scared to death|extremely frightened|a|s|a;" +
      "jump out of your skin|be startled|v|s|a;" +
      "shake in your boots|tremble with fear|v|s|a;" +
      "have your heart in your mouth|feel intense anxiety|v|s|a;" +
      "in a state|agitated or upset|p|s|ai;" +
      "in a stew|worried or agitated|p|s|ai;" +
      "lose sleep over|worry about|v|s|a;" +
      "sleep on it|delay a decision until tomorrow|v|s|a;" +
      "a weight off your mind|relief from worry|n|s|a;" +
      "peace of mind|calm freedom from worry|n|t|-;" +
      "out of your mind|crazy or extremely worried|p|s|ai;" +
      "make up your mind|decide|v|s|-;" +
      "change your mind|reverse a decision|v|t|-;" +
      "have a mind of its own|behave unpredictably|v|s|a;" +
      "a mind of your own|independent judgment|n|t|-;" +
      "read your mind|guess what you are thinking|v|s|a;" +
      "cross your mind|occur to you|v|s|a;" +
      "slip your mind|be forgotten|v|s|a;" +
      "bear in mind|remember and consider|v|s|-;" +
      "keep in mind|remember and consider|v|t|-;" +
      "out of sight out of mind|forgotten when absent|r|s|-;" +
      "mind over matter|willpower over physical limits|n|s|-;" +
      "a meeting of minds|agreement or mutual understanding|n|s|-;" +
      "in two minds|undecided|p|s|-;" +
      "of two minds|undecided|p|s|-;" +
      "blow your mind|astonish or overwhelm you|v|s|ai;" +
      "food for thought|something worth considering|n|s|a;" +
      "a train of thought|sequence of ideas|n|s|a;" +
      "gather your thoughts|collect yourself to think clearly|v|t|-;" +
      "second thoughts|doubts after a decision|n|t|-;" +
      "have second thoughts|begin to doubt a decision|v|t|-;" +
      "on second thought|after reconsidering|p|t|-;" +
      "think twice|consider carefully before acting|v|t|-;" +
      "a brainwave|sudden clever idea|n|s|a;" +
      "rack your brains|think very hard|v|s|a;" +
      "pick your brains|ask for your knowledge or ideas|v|s|a;" +
      "have a lot on your mind|have many worries|v|t|-;" +
      "a load off your mind|relief from worry|n|s|a;" +
      "clear your head|free your mind of confusion|v|s|a;" +
      "get your head straight|think clearly again|v|s|ai;" +
      "in a fog|confused or dazed|p|s|a;" +
      "in a daze|stunned or confused|p|t|-;" +
      "lost in thought|absorbed in thinking|a|t|-;",
    forms: {
      "break your heart": ["break my heart", "broke your heart", "broke my heart"],
      "pour your heart out": ["pour my heart out", "poured your heart out", "poured my heart out"],
      "follow your heart": ["follow my heart", "followed your heart"],
      "lose your temper": ["lose my temper", "lost your temper", "lost my temper", "loses your temper"],
      "keep your temper": ["keep my temper", "kept your temper"],
      "fly off the handle": ["flew off the handle", "flying off the handle"],
      "hit the roof": ["hits the roof", "hitting the roof"],
      "hit the ceiling": ["hits the ceiling", "hitting the ceiling"],
      "blow your top": ["blow my top", "blew your top", "blew my top"],
      "see red": ["saw red", "seeing red", "sees red"],
      "drive you up the wall": ["drive me up the wall", "drives you up the wall", "drove you up the wall"],
      "drive you crazy": ["drive me crazy", "drives you crazy", "drove you crazy"],
      "get on your nerves": ["get on my nerves", "gets on your nerves", "got on your nerves"],
      "jump out of your skin": ["jump out of my skin", "jumped out of your skin"],
      "lose sleep over": ["losing sleep over", "lost sleep over"],
      "sleep on it": ["slept on it", "sleeping on it"],
      "make up your mind": ["make up my mind", "made up your mind", "made up my mind"],
      "change your mind": ["change my mind", "changed your mind", "changed my mind"],
      "read your mind": ["read my mind", "reads your mind"],
      "cross your mind": ["cross my mind", "crossed your mind", "crossed my mind"],
      "slip your mind": ["slip my mind", "slipped your mind", "slipped my mind"],
      "bear in mind": ["bore in mind", "bearing in mind"],
      "keep in mind": ["kept in mind", "keeping in mind"],
      "blow your mind": ["blow my mind", "blew your mind", "blew my mind"],
      "rack your brains": ["rack my brains", "racked your brains"],
      "pick your brains": ["pick my brains", "picked your brains"],
      "clear your head": ["clear my head", "cleared your head"],
    },
  },
  {
    theme: "conflict-and-danger",
    entries:
      "bite the bullet|endure something unpleasant bravely|v|o|a;" +
      "pick a fight|provoke an argument|v|t|-;" +
      "have a bone to pick|have a complaint to discuss|v|o|ai;" +
      "bury the hatchet|make peace after conflict|v|o|a;" +
      "declare war|begin open conflict|v|t|a;" +
      "up in arms|angrily protesting|p|s|a;" +
      "take up arms|begin fighting|v|s|a;" +
      "lay down your arms|surrender or stop fighting|v|s|a;" +
      "a call to arms|appeal to fight or act|n|s|a;" +
      "cross swords|argue or fight|v|s|a;" +
      "at each other's throats|arguing fiercely|p|s|a;" +
      "at loggerheads|in strong disagreement|p|o|-;" +
      "lock horns|come into conflict|v|s|a;" +
      "butt heads|clash in disagreement|v|s|ai;" +
      "go head to head|compete or confront directly|v|s|a;" +
      "head to head|in direct confrontation|b|s|a;" +
      "toe to toe|in direct confrontation|b|s|a;" +
      "stand your ground|refuse to yield|v|s|a;" +
      "hold your ground|refuse to yield|v|s|a;" +
      "give ground|yield in an argument|v|s|a;" +
      "lose ground|lose advantage|v|s|a;" +
      "gain ground|gain advantage|v|s|a;" +
      "common ground|shared basis for agreement|n|s|a;" +
      "middle ground|compromise position|n|s|a;" +
      "a battleground|area of conflict|n|s|a;" +
      "fight tooth and nail|fight fiercely|v|s|a;" +
      "fight a losing battle|struggle against inevitable defeat|v|s|a;" +
      "win the battle but lose the war|win a small victory at greater cost|v|s|a;" +
      "all is fair in love and war|any tactic is acceptable in rivalry|r|s|-;" +
      "a war of words|prolonged verbal dispute|n|s|a;" +
      "war of nerves|contest of endurance and intimidation|n|s|a;" +
      "a cold war|hostility without open fighting|n|s|a;" +
      "draw the line|set a limit|v|s|a;" +
      "cross the line|go beyond acceptable limits|v|s|a;" +
      "toe the line|obey rules or expectations|v|s|a;" +
      "out of line|inappropriate or disobedient|p|s|a;" +
      "in line|in agreement or order|p|s|a;" +
      "on the line|at risk|p|s|a;" +
      "put on the line|risk|v|s|a;" +
      "lay it on the line|speak frankly|v|s|ai;" +
      "the bottom line|essential conclusion or cost|n|s|a;" +
      "read between the lines|infer hidden meaning|v|s|a;" +
      "draw a line under|consider finished|v|s|a;" +
      "a line in the sand|limit that must not be crossed|n|s|a;" +
      "burn bridges|destroy relationships or options|v|s|a;" +
      "blow up|explode or lose temper|v|s|a;" +
      "blow over|pass without serious effect|v|s|a;" +
      "a ticking time bomb|dangerous situation about to erupt|n|s|a;" +
      "drop a bombshell|announce shocking news|v|s|a;" +
      "a bombshell|shocking announcement|n|s|a;" +
      "under fire|being criticized or attacked|p|s|a;" +
      "come under fire|be criticized or attacked|v|s|a;" +
      "in the line of fire|exposed to attack or criticism|p|s|a;" +
      "fire back|respond sharply|v|s|a;" +
      "shoot down|reject or defeat decisively|v|s|a;" +
      "a shot in the dark|guess with little information|n|s|a;" +
      "call the shots|be in control|v|s|ai;" +
      "a big shot|important person|n|s|ai;" +
      "take a shot|try or criticize|v|s|a;" +
      "give it a shot|try it|v|s|ai;" +
      "have a shot|try|v|s|ai;" +
      "a long shot|unlikely attempt|n|s|a;" +
      "by a long shot|by far|p|s|-;" +
      "not by a long shot|not at all|p|s|-;" +
      "in the crosshairs|targeted for criticism or attack|p|s|a;" +
      "a moving target|target hard to hit or pin down|n|s|a;" +
      "an easy target|person easily attacked or deceived|n|s|a;" +
      "miss the mark|fail to achieve the intended effect|v|s|a;" +
      "hit the mark|achieve the intended effect|v|s|a;" +
      "wide of the mark|inaccurate|a|s|a;" +
      "off the mark|inaccurate|p|s|a;" +
      "on the mark|accurate|p|s|a;" +
      "up to the mark|satisfactory|p|s|a;" +
      "make your mark|achieve distinction|v|s|a;" +
      "leave your mark|have a lasting effect|v|s|a;" +
      "a marked man|person targeted for punishment|n|s|a;" +
      "danger zone|area of risk|n|s|a;" +
      "in danger|at risk of harm|p|t|-;" +
      "out of danger|safe from harm|p|t|-;" +
      "play with fire|take foolish risks|v|s|a;" +
      "play it safe|avoid risk|v|t|-;" +
      "safe and sound|unharmed|b|t|-;" +
      "safe bet|choice almost certain to succeed|n|s|a;" +
      "a safe pair of hands|reliable person|n|s|a;" +
      "in safe hands|being cared for reliably|p|s|a;" +
      "risk it all|gamble everything|v|t|-;" +
      "at your own risk|accepting possible harm yourself|p|t|-;" +
      "at risk|exposed to danger|p|t|-",
    forms: {
      "bite the bullet": ["bit the bullet", "biting the bullet", "bites the bullet"],
      "add fuel to the fire": ["added fuel to the fire", "adding fuel to the fire"],
      "pick a fight": ["picked a fight", "picking a fight"],
      "bury the hatchet": ["buried the hatchet", "burying the hatchet"],
      "cross swords": ["crossed swords", "crossing swords"],
      "lock horns": ["locked horns", "locking horns"],
      "butt heads": ["butting heads", "butted heads"],
      "stand your ground": ["stand my ground", "stood your ground", "stood my ground"],
      "hold your ground": ["hold my ground", "held your ground"],
      "draw the line": ["drew the line", "drawing the line", "draws the line"],
      "cross the line": ["crossed the line", "crossing the line"],
      "toe the line": ["toed the line", "toeing the line"],
      "read between the lines": ["reading between the lines", "reads between the lines"],
      "burn your bridges": ["burn my bridges", "burned your bridges", "burnt your bridges"],
      "blow up": ["blew up", "blowing up", "blows up"],
      "blow over": ["blew over", "blowing over"],
      "drop a bombshell": ["dropped a bombshell", "dropping a bombshell"],
      "come under fire": ["came under fire", "coming under fire"],
      "fire back": ["fired back", "firing back"],
      "shoot down": ["shot down", "shooting down"],
      "call the shots": ["calling the shots", "called the shots"],
      "miss the mark": ["missed the mark", "missing the mark"],
      "hit the mark": ["hits the mark", "hitting the mark"],
      "make your mark": ["make my mark", "made your mark", "made my mark"],
      "leave your mark": ["leave my mark", "left your mark", "left my mark"],
      "play with fire": ["playing with fire", "played with fire"],
      "play it safe": ["playing it safe", "played it safe"],
    },
  },
  {
    theme: "journey-and-motion",
    entries:
      "hit the road|leave or start a journey|v|s|ai;" +
      "hit the trail|leave|v|s|ai;" +
      "on the road|traveling|p|t|a;" +
      "down the road|in the future|p|s|a;" +
      "a long road|difficult extended process|n|s|a;" +
      "the road ahead|future course|n|s|a;" +
      "at a crossroads|at a point of decision|p|s|a;" +
      "a fork in the road|point where a choice must be made|n|s|a;" +
      "take the high road|act honorably despite provocation|v|s|a;" +
      "take the low road|act dishonorably|v|s|a;" +
      "all roads lead to rome|many paths reach the same goal|r|s|-;" +
      "go the extra mile|make more effort than required|v|s|a;" +
      "go miles|travel far or progress greatly|v|s|a;" +
      "miles apart|very different or distant|a|s|a;" +
      "a mile a minute|very fast|a|s|a;" +
      "in the fast lane|living at high speed or intensity|p|s|a;" +
      "life in the fast lane|fast intense lifestyle|n|s|a;" +
      "change lanes|shift direction or approach|v|s|a;" +
      "stay in your lane|keep to your own area|v|s|ai;" +
      "off the beaten track|in a remote or unusual place|p|s|a;" +
      "off the beaten path|in a remote or unusual place|p|s|a;" +
      "beat a path|create a route by frequent use|v|s|a;" +
      "blaze a trail|pioneer a new course|v|s|a;" +
      "a trailblazer|pioneer|n|s|a;" +
      "follow in your footsteps|do as a predecessor did|v|s|a;" +
      "step by step|gradually in stages|b|t|-;" +
      "step in|intervene|v|s|a;" +
      "step up|take responsibility or increase effort|v|s|a;" +
      "step down|resign or withdraw|v|s|a;" +
      "step aside|withdraw to let another act|v|s|a;" +
      "step out of line|behave improperly|v|s|a;" +
      "watch your step|be careful|v|s|a;" +
      "a step in the right direction|progress toward a goal|n|t|-;" +
      "one step at a time|gradually and carefully|p|t|-;" +
      "two steps ahead|well prepared in advance|a|s|a;" +
      "one step ahead|slightly advantaged|a|s|a;" +
      "a step too far|excessive action|n|s|a;" +
      "go too far|exceed acceptable limits|v|t|-;" +
      "go far|succeed greatly|v|s|a;" +
      "go a long way|be very helpful or successful|v|s|a;" +
      "go all the way|complete something fully|v|s|a;" +
      "go out of your way|make special effort|v|s|a;" +
      "go with the flow|adapt easily to circumstances|v|s|ai;" +
      "go against the grain|act contrary to nature or custom|v|s|a;" +
      "go downhill|worsen|v|s|a;" +
      "go uphill|improve or become harder, by context|v|s|a;" +
      "go round in circles|make no progress|v|s|a;" +
      "go in circles|make no progress|v|s|a;" +
      "run in circles|make no progress|v|s|a;" +
      "run around in circles|be busy without progress|v|s|a;" +
      "spin your wheels|waste effort without progress|v|s|ai;" +
      "in full swing|at peak activity|p|s|a;" +
      "get into the swing|become accustomed to an activity|v|s|a;" +
      "swing into action|begin acting energetically|v|s|a;" +
      "full steam ahead|proceed with maximum effort|p|s|a;" +
      "steam ahead|proceed energetically|v|s|a;" +
      "let off steam|release pent-up emotion or energy|v|s|a;" +
      "run out of steam|lose energy or momentum|v|s|a;" +
      "pick up steam|gain momentum|v|s|a;" +
      "gain momentum|increase speed or strength|v|t|-;" +
      "lose momentum|slow or weaken|v|t|-;" +
      "smooth sailing|easy progress|n|s|a;" +
      "rough waters|difficult circumstances|n|s|a;" +
      "in rough waters|in difficulty|p|s|a;" +
      "chart a course|plan a direction|v|s|a;" +
      "stay the course|persist to the end|v|s|a;" +
      "change course|alter direction|v|s|a;" +
      "on course|progressing as planned|p|s|a;" +
      "off course|deviating from plan|p|s|a;" +
      "a course of action|plan of procedure|n|t|f;" +
      "set sail|begin a voyage|v|t|a;" +
      "sail through|pass easily|v|s|a;" +
      "plain sailing|easy progress|n|s|a;" +
      "rock the boat|disturb a stable situation|v|s|a;" +
      "in the same boat|in the same difficult situation|p|s|a;" +
      "whatever floats your boat|whatever pleases you|c|s|ai;" +
      "push the boat out|spend lavishly or celebrate|v|s|ai;" +
      "fly high|be very successful or elated|v|s|a;" +
      "fly by|pass quickly|v|s|a;" +
      "spread your wings|become independent or try new things|v|s|a;" +
      "clip your wings|limit your freedom|v|s|a;" +
      "under your wing|under your protection|p|s|a;" +
      "take someone under your wing|protect and guide someone|v|s|a;" +
      "wing it|improvise without preparation|v|o|ai;" +
      "on the fly|while moving or without preparation|p|s|ai;" +
      "fly in the face of|contradict or defy|v|s|-;" +
      "a fly on the wall|unnoticed observer|n|s|a;" +
      "no flies on you|you are alert and not easily fooled|c|o|ai",
    forms: {
      "hit the road": ["hits the road", "hitting the road"],
      "go the extra mile": ["went the extra mile", "going the extra mile", "goes the extra mile"],
      "blaze a trail": ["blazed a trail", "blazing a trail"],
      "follow in your footsteps": ["follow in my footsteps", "followed in your footsteps"],
      "step in": ["stepped in", "stepping in"],
      "step up": ["stepped up", "stepping up"],
      "step down": ["stepped down", "stepping down"],
      "watch your step": ["watch my step"],
      "go too far": ["went too far", "gone too far", "going too far"],
      "go with the flow": ["going with the flow", "went with the flow"],
      "go against the grain": ["going against the grain", "went against the grain"],
      "go downhill": ["went downhill", "going downhill", "gone downhill"],
      "spin your wheels": ["spin my wheels", "spinning your wheels"],
      "let off steam": ["letting off steam", "lets off steam"],
      "run out of steam": ["ran out of steam", "running out of steam"],
      "pick up steam": ["picked up steam", "picking up steam"],
      "stay the course": ["stayed the course", "staying the course"],
      "sail through": ["sailed through", "sailing through"],
      "miss the boat": ["missed the boat", "missing the boat"],
      "rock the boat": ["rocked the boat", "rocking the boat"],
      "spread your wings": ["spread my wings", "spreading your wings"],
      "clip your wings": ["clip my wings", "clipped your wings"],
      "wing it": ["winging it", "winged it"],
    },
  },
  {
    theme: "home-and-objects",
    entries:
      "hit the sack|go to bed|v|o|ai;" +
      "hit the hay|go to bed|v|o|ai;" +
      "sweep under the rug|hide a problem|v|s|a;" +
      "sweep under the carpet|hide a problem|v|s|a;" +
      "a blessing in disguise|benefit hidden in misfortune|n|s|-;" +
      "close to home|affecting one personally|p|s|a;" +
      "hit close to home|affect one personally|v|s|a;" +
      "bring home|make clear or earn|v|s|a;" +
      "make yourself at home|relax as if at home|v|t|-;" +
      "at home|comfortable or in one's house|p|t|a;" +
      "home sweet home|beloved home|n|t|-;" +
      "there is no place like home|home is best|r|t|-;" +
      "home is where the heart is|home is where loved ones are|r|s|-;" +
      "keep house|manage a household|v|t|a;" +
      "set up house|establish a household|v|t|a;" +
      "a house of cards|fragile structure or plan|n|s|a;" +
      "bring the house down|win great applause|v|s|a;" +
      "on the house|free, paid by the establishment|p|s|a;" +
      "house rules|rules of a household or venue|n|t|-;" +
      "a full house|venue filled to capacity|n|t|a;" +
      "open house|event open to visitors|n|t|a;" +
      "in house|done internally|p|s|a;" +
      "out of house|done externally|p|s|a;" +
      "throw the book at|punish severely|v|s|a;" +
      "by the book|according to rules|p|s|a;" +
      "in my book|in my opinion|p|s|ai;" +
      "in your book|in your opinion|p|s|ai;" +
      "an open book|person or thing easy to understand|n|s|a;" +
      "a closed book|unknown or secret subject|n|s|a;" +
      "read someone like a book|understand someone easily|v|s|a;" +
      "hit the books|begin studying|v|s|ai;" +
      "book smart|knowledgeable from study, not experience|a|s|ai;" +
      "street smart|practically knowledgeable|a|s|ai;" +
      "a page turner|gripping book|n|s|a;" +
      "on the same page|in agreement or understanding|p|s|a;" +
      "turn the page|move on from the past|v|s|a;" +
      "a blank page|fresh start or unknown future|n|s|a;" +
      "take a page from|imitate|v|s|a;" +
      "between the lines|hidden meaning|p|s|a;" +
      "sign on the dotted line|formally agree|v|s|a;" +
      "cut the cord|become independent|v|s|a;" +
      "cut and dried|settled and routine|b|s|a;" +
      "cut and paste|copy and insert|b|t|a;" +
      "cut to the chase|get to the point|v|s|ai;" +
      "cut it out|stop doing that|v|o|ai;" +
      "cut no ice|have no effect or influence|v|o|ai;" +
      "break the mold|be unlike previous examples|v|s|a;" +
      "fit the mold|match a typical pattern|v|s|a;" +
      "break the pattern|depart from a routine|v|s|a;" +
      "a pattern of behavior|repeated way of acting|n|t|-;" +
      "set the stage|prepare conditions|v|s|a;" +
      "behind the scenes|secretly or out of public view|p|s|a;" +
      "in the spotlight|receiving public attention|p|s|a;" +
      "steal the spotlight|take attention from others|v|s|a;" +
      "in the limelight|receiving public attention|p|s|a;" +
      "a tough act to follow|excellent predecessor hard to match|n|s|a;" +
      "get your act together|organize yourself|v|s|ai;" +
      "clean up your act|improve behavior|v|s|ai;" +
      "put on an act|pretend|v|s|a;" +
      "act your age|behave maturely|v|t|a;" +
      "a balancing act|effort to satisfy competing demands|n|s|a;" +
      "a juggling act|managing many tasks at once|n|s|a;" +
      "keep all the balls in the air|manage many tasks simultaneously|v|s|a;" +
      "drop the ball|make a mistake or fail a responsibility|v|s|ai;" +
      "on the ball|alert and competent|p|s|ai;" +
      "get the ball rolling|start a process|v|s|a;" +
      "keep the ball rolling|maintain momentum|v|s|a;" +
      "the ball is in your court|it is your turn to act|c|s|a;" +
      "a ballpark figure|rough estimate|n|s|a;" +
      "in the ballpark|approximately correct|p|s|ai;" +
      "out of left field|unexpected|p|o|ai;" +
      "a curveball|unexpected difficult problem|n|s|ai;" +
      "throw a curveball|surprise with difficulty|v|s|ai;" +
      "hit a home run|succeed greatly|v|s|ai;" +
      "a home run|great success|n|s|ai;" +
      "strike out|fail|v|s|ai;" +
      "three strikes|repeated failures leading to removal|n|s|ai",
    forms: {
      "hit the sack": ["hits the sack", "hitting the sack"],
      "hit the hay": ["hits the hay", "hitting the hay"],
      "sweep under the rug": ["swept under the rug", "sweeping under the rug"],
      "sweep under the carpet": ["swept under the carpet", "sweeping under the carpet"],
      "hit close to home": ["hits close to home", "hitting close to home"],
      "bring the house down": ["brought the house down", "bringing the house down"],
      "throw the book at": ["threw the book at", "throwing the book at"],
      "hit the books": ["hits the books", "hitting the books"],
      "turn the page": ["turned the page", "turning the page"],
      "sign on the dotted line": ["signed on the dotted line", "signing on the dotted line"],
      "cut the cord": ["cutting the cord", "cuts the cord"],
      "cut corners": ["cutting corners", "cuts corners"],
      "cut to the chase": ["cutting to the chase", "cuts to the chase"],
      "break the mold": ["broke the mold", "breaking the mold"],
      "set the stage": ["setting the stage", "sets the stage"],
      "steal the spotlight": ["stole the spotlight", "stealing the spotlight"],
      "get your act together": ["get my act together", "got your act together", "got my act together"],
      "clean up your act": ["clean up my act", "cleaned up your act"],
      "drop the ball": ["dropped the ball", "dropping the ball"],
      "get the ball rolling": ["got the ball rolling", "getting the ball rolling"],
      "keep the ball rolling": ["kept the ball rolling", "keeping the ball rolling"],
      "throw a curveball": ["threw a curveball", "throwing a curveball"],
      "hit a home run": ["hits a home run", "hitting a home run"],
      "strike out": ["struck out", "striking out"],
    },
  },
  {
    theme: "sport-and-game",
    entries:
      "throw in the towel|give up|v|s|a;" +
      "a level playing field|fair conditions for all|n|s|a;" +
      "down to the wire|until the last moment|p|s|ai;" +
      "a photo finish|very close finish|n|s|a;" +
      "neck and neck|exactly even in a contest|b|s|a;" +
      "ahead of the game|in an advantageous position|p|s|a;" +
      "behind the game|at a disadvantage|p|s|a;" +
      "up your game|improve performance|v|s|ai;" +
      "raise your game|improve performance|v|s|a;" +
      "bring your a game|perform at your best|v|s|ai;" +
      "a game changer|thing that alters a situation greatly|n|s|a;" +
      "change the game|alter conditions greatly|v|s|a;" +
      "the name of the game|essential purpose or quality|n|s|a;" +
      "a waiting game|strategy of delay|n|s|a;" +
      "play the game|follow rules or conventions|v|s|a;" +
      "play games|behave manipulatively or unseriously|v|s|a;" +
      "fair game|legitimate target|n|s|a;" +
      "fair play|just treatment|n|t|-;" +
      "a fair shake|fair treatment or chance|n|s|ai;" +
      "give a fair shake|treat fairly|v|s|ai;" +
      "move the goalposts|change rules unfairly during a process|v|s|a;" +
      "shift the goalposts|change rules unfairly|v|s|a;" +
      "score an own goal|harm your own cause|v|s|a;" +
      "an own goal|action harming one's own cause|n|s|a;" +
      "hit below the belt|act unfairly|v|s|a;" +
      "below the belt|unfair|p|s|a;" +
      "throw a punch|punch or attack verbally|v|t|a;" +
      "pull your punches|hold back criticism or effort|v|s|a;" +
      "pull no punches|be completely frank or forceful|v|s|a;" +
      "roll with the punches|adapt to setbacks|v|s|a;" +
      "take it on the chin|accept setback bravely|v|s|a;" +
      "saved by the bell|rescued at the last moment|a|s|a;" +
      "a knockout|overwhelming success or attractive person|n|s|ai;" +
      "knock out|defeat or render unconscious|v|s|a;" +
      "knock your socks off|impress greatly|v|s|ai;" +
      "in your corner|supporting you|p|s|a;" +
      "fight your corner|defend your position|v|s|a;" +
      "back into a corner|force into a difficult position|v|s|a;" +
      "paint yourself into a corner|create a problem with no escape|v|s|a;" +
      "a tight corner|difficult situation|n|s|a;" +
      "turn the corner|pass the worst point|v|s|a;" +
      "around the corner|nearby or imminent|p|s|a;" +
      "just around the corner|imminent|p|s|a;" +
      "a marathon|long demanding effort|n|s|a;" +
      "a sprint|short intense effort|n|s|a;" +
      "hit the ground running|start energetically and effectively|v|s|a;" +
      "jump the gun|start too early|v|s|a;" +
      "off to a flying start|beginning very successfully|p|s|a;" +
      "a false start|beginning that must be restarted|n|s|a;" +
      "square one|starting point|n|s|a;" +
      "a clean slate|fresh start without past record|n|s|a;" +
      "wipe the slate clean|erase past record|v|s|a;" +
      "start from scratch|begin from nothing|v|s|a;" +
      "from scratch|from the beginning with nothing|p|s|a;" +
      "up to scratch|meeting the required standard|p|s|a;" +
      "a scratch golfer|expert golfer|n|t|a;" +
      "par for the course|normal or expected|a|s|a;" +
      "below par|below standard or unwell|p|s|a;" +
      "up to par|meeting standard|p|s|a;" +
      "a hole in one|perfect success at first attempt|n|s|a;" +
      "in the rough|in difficulty|p|s|a;" +
      "a rope trick|deceptive performance|n|s|a;" +
      "on the ropes|near defeat or failure|p|s|a;" +
      "against the ropes|in a losing position|p|s|a;" +
      "throw your hat in the ring|enter a contest or candidacy|v|s|a;" +
      "hat in hand|humbly asking|p|s|a;" +
      "keep your hat on|stay calm|v|s|ai;" +
      "hold onto your hat|prepare for excitement|v|s|ai;" +
      "take your hat off to|admire or congratulate|v|s|a;" +
      "a hat trick|three successes in a row|n|s|a;" +
      "old hat|familiar or outdated|a|s|ai;" +
      "talk through your hat|talk nonsense|v|o|ai;" +
      "keep it under your hat|keep it secret|v|s|ai;" +
      "under your hat|secret|p|s|ai;" +
      "a feather in your cap|achievement to be proud of|n|s|a;" +
      "cap in hand|humbly asking|p|s|a;" +
      "thinking cap|state of concentration|n|s|a;" +
      "put on your thinking cap|start thinking seriously|v|s|a",
    forms: {
      "throw in the towel": ["threw in the towel", "throwing in the towel"],
      "up your game": ["up my game", "upped your game"],
      "raise your game": ["raise my game", "raised your game"],
      "move the goalposts": ["moved the goalposts", "moving the goalposts"],
      "hit below the belt": ["hits below the belt", "hitting below the belt"],
      "pull your punches": ["pull my punches", "pulled your punches"],
      "roll with the punches": ["rolling with the punches", "rolled with the punches"],
      "take it on the chin": ["took it on the chin", "taking it on the chin"],
      "knock out": ["knocked out", "knocking out"],
      "fight your corner": ["fight my corner", "fought your corner"],
      "paint yourself into a corner": ["paint myself into a corner", "painted yourself into a corner"],
      "turn the corner": ["turned the corner", "turning the corner"],
      "hit the ground running": ["hits the ground running", "hitting the ground running"],
      "jump the gun": ["jumped the gun", "jumping the gun"],
      "wipe the slate clean": ["wiped the slate clean", "wiping the slate clean"],
      "start from scratch": ["started from scratch", "starting from scratch"],
      "throw your hat in the ring": ["throw my hat in the ring", "threw your hat in the ring"],
      "take your hat off to": ["take my hat off to", "took your hat off to"],
      "keep it under your hat": ["keep it under my hat", "kept it under your hat"],
      "put on your thinking cap": ["put on my thinking cap"],
    },
  },
  {
    theme: "color-and-light",
    entries:
      "a red flag|warning sign|n|s|a;" +
      "raise a red flag|signal a warning|v|s|a;" +
      "red tape|excessive bureaucracy|n|s|a;" +
      "cut through red tape|overcome bureaucracy|v|s|a;" +
      "a red herring|distraction from main issue|n|o|a;" +
      "red handed|caught in the act|a|s|a;" +
      "catch red handed|catch in the act|v|s|a;" +
      "a red letter day|special memorable day|n|s|a;" +
      "paint the town red|celebrate exuberantly|v|s|ai;" +
      "see the light|understand or convert to a view|v|s|a;" +
      "in the light of|considering|p|s|-;" +
      "shed light on|clarify|v|s|a;" +
      "throw light on|clarify|v|s|a;" +
      "bring to light|reveal|v|s|a;" +
      "come to light|be revealed|v|s|a;" +
      "in a new light|from a different perspective|p|s|a;" +
      "in a bad light|in an unfavorable way|p|s|a;" +
      "in a good light|in a favorable way|p|s|a;" +
      "light at the end of the tunnel|hope after difficulty|n|s|a;" +
      "see light at the end of the tunnel|see hope of ending difficulty|v|s|a;" +
      "a ray of light|hopeful sign|n|s|a;" +
      "make light of|treat as unimportant|v|s|a;" +
      "light hearted|cheerful and carefree|a|s|-;" +
      "light headed|dizzy|a|s|-;" +
      "light fingered|prone to steal|a|s|-;" +
      "green with envy|very envious|a|s|a;" +
      "green eyed monster|jealousy|n|s|l;" +
      "a green thumb|skill at gardening|n|s|a;" +
      "green fingers|skill at gardening|n|s|a;" +
      "give the green light|give permission to proceed|v|s|a;" +
      "get the green light|receive permission|v|s|a;" +
      "green light|permission to proceed|n|s|a;" +
      "a greenhorn|inexperienced person|n|s|ai;" +
      "wet behind the ears|inexperienced|a|s|ai;" +
      "blue blood|aristocratic ancestry|n|s|a;" +
      "blue collar|manual working class|a|s|-;" +
      "white collar|office working class|a|s|-;" +
      "true blue|loyal and dependable|a|s|a;" +
      "black and white|clear-cut or in writing|b|s|a;" +
      "in black and white|in writing or clearly|p|s|a;" +
      "black market|illegal trading|n|s|a;" +
      "black out|lose consciousness or power|v|s|a;" +
      "black tie|formal evening dress|a|s|-;" +
      "a black mark|record of failure or disgrace|n|s|a;" +
      "pitch black|completely dark|a|t|a;" +
      "as black as night|completely dark|s|t|a;" +
      "white lie|harmless untruth|n|s|-;" +
      "white collar crime|financial crime by office workers|n|s|-;" +
      "white as a sheet|very pale from fear or illness|s|s|a;" +
      "white as a ghost|very pale|s|s|a;" +
      "show the white flag|surrender or seek peace|v|s|a;" +
      "wave the white flag|surrender|v|s|a;" +
      "a white flag|sign of surrender|n|s|a;" +
      "gray area|uncertain or ambiguous area|n|s|a;" +
      "grey area|uncertain or ambiguous area|n|s|a;" +
      "shades of gray|nuances between extremes|n|s|a;" +
      "golden rule|fundamental principle|n|s|-;" +
      "golden age|period of great achievement|n|s|a;" +
      "golden years|later years of life|n|s|a;" +
      "silver lining|hopeful aspect of bad situation|n|s|a;" +
      "silver tongue|eloquent persuasive speech|n|s|l;" +
      "born with a silver spoon|born into wealth|a|s|a;" +
      "a silver spoon|inherited wealth|n|s|a;" +
      "in the dark|uninformed|p|s|a;" +
      "keep in the dark|withhold information from|v|s|a;" +
      "dark horse|unexpected contender|n|s|a;" +
      "dark days|difficult period|n|s|a;" +
      "a dark secret|hidden shameful secret|n|t|-;" +
      "before dark|before nightfall|p|t|-;" +
      "after dark|after nightfall|p|t|-;" +
      "in broad daylight|openly during day|p|t|a;" +
      "burn daylight|waste time|v|s|l;" +
      "see daylight|begin to understand or near end|v|s|a;" +
      "in the pink|in excellent health|p|o|ai;" +
      "tickled pink|very pleased|a|o|ai;" +
      "see pink elephants|hallucinate from drink|v|o|ai;" +
      "brown nose|flatter obsequiously|v|o|ai;" +
      "purple prose|overly ornate writing|n|s|a;" +
      "purple patch|period of success|n|s|a;" +
      "born to the purple|born into royalty or privilege|a|s|l",
    forms: {
      "see red": ["saw red", "seeing red"],
      "raise a red flag": ["raised a red flag", "raising a red flag"],
      "paint the town red": ["painted the town red", "painting the town red"],
      "see the light": ["saw the light", "seeing the light"],
      "shed light on": ["shedding light on", "sheds light on"],
      "bring to light": ["brought to light", "bringing to light"],
      "come to light": ["came to light", "coming to light"],
      "make light of": ["made light of", "making light of"],
      "give the green light": ["gave the green light", "giving the green light"],
      "get the green light": ["got the green light", "getting the green light"],
      "black out": ["blacked out", "blacking out"],
      "show the white flag": ["showed the white flag", "showing the white flag"],
      "wave the white flag": ["waved the white flag", "waving the white flag"],
      "keep in the dark": ["kept in the dark", "keeping in the dark"],
    },
  },
  {
    theme: "speech-and-social",
    entries:
      "break the silence|end a period of silence|v|t|a;" +
      "actions speak louder than words|deeds matter more than talk|r|t|-;" +
      "speak of the devil|person mentioned appears|c|s|ai;" +
      "speak your mind|say what you think frankly|v|t|-;" +
      "speak volumes|convey much without words|v|s|a;" +
      "speak for yourself|express only your own view|v|t|ai;" +
      "speak up|speak louder or express opinion|v|s|a;" +
      "speak out|express opinion publicly|v|s|a;" +
      "so to speak|in a manner of speaking|p|s|-;" +
      "generally speaking|in general|p|t|-;" +
      "strictly speaking|in precise terms|p|t|-;" +
      "broadly speaking|in general terms|p|t|-;" +
      "talk shop|talk about work|v|s|ai;" +
      "talk back|reply rudely|v|t|-;" +
      "talk down to|speak condescendingly to|v|s|-;" +
      "talk into|persuade to do|v|s|-;" +
      "talk out of|persuade not to do|v|s|-;" +
      "talk over|discuss|v|s|a;" +
      "talk through|discuss in detail|v|s|a;" +
      "small talk|light social conversation|n|t|-;" +
      "sweet talk|flattering persuasion|n|s|ai;" +
      "straight talk|frank honest speech|n|t|-;" +
      "tough talk|firm uncompromising speech|n|s|-;" +
      "cheap talk|talk without commitment|n|s|ai;" +
      "all talk|full of promises without action|a|s|ai;" +
      "walk the talk|act according to words|v|s|ai;" +
      "talk the talk|use the language of a field|v|s|ai;" +
      "have the last word|make final statement in argument|v|s|a;" +
      "the last word|final authority or statement|n|s|a;" +
      "in other words|expressed differently|p|t|-;" +
      "in a word|briefly|p|s|-;" +
      "word for word|exactly as spoken or written|b|t|-;" +
      "take your word|believe what you say|v|t|-;" +
      "keep your word|keep a promise|v|t|-;" +
      "break your word|break a promise|v|t|-;" +
      "give your word|promise|v|t|-;" +
      "a man of his word|person who keeps promises|n|t|-;" +
      "a woman of her word|person who keeps promises|n|t|-;" +
      "spread the word|pass information to others|v|t|-;" +
      "word of mouth|oral communication|n|t|-;" +
      "by word of mouth|orally|p|t|-;" +
      "put words in your mouth|attribute statements you did not make|v|s|a;" +
      "take the words out of your mouth|say what you were about to say|v|s|a;" +
      "words fail me|I cannot express my reaction|c|s|-;" +
      "at a loss for words|unable to speak from surprise|p|s|-;" +
      "lost for words|unable to speak from surprise|a|s|-;" +
      "a silver tongue|eloquent speech|n|s|l;" +
      "a sharp tongue|critical speech|n|s|a;" +
      "a loose tongue|tendency to reveal secrets|n|s|a;" +
      "loose lips sink ships|careless talk causes harm|r|s|-;" +
      "keep your mouth shut|stay silent|v|t|ai;" +
      "open your mouth|speak|v|t|a;" +
      "shoot your mouth off|talk boastfully or indiscreetly|v|s|ai;" +
      "run your mouth|talk excessively|v|s|ai;" +
      "mouth off|speak rudely or complain|v|s|ai;" +
      "by ear|by listening rather than reading|p|s|a;" +
      "fall on deaf ears|be ignored|v|s|a;" +
      "keep an ear out|listen for something|v|s|a;" +
      "have a word|talk briefly|v|t|-;" +
      "have words|argue|v|s|-;" +
      "cross words|argue|v|s|-;" +
      "a cross word|angry remark|n|s|-;" +
      "get a word in|manage to speak in conversation|v|t|-;" +
      "get a word in edgewise|manage to speak despite others|v|s|ai;" +
      "butt in|interrupt|v|s|ai;" +
      "chime in|join conversation|v|s|a;" +
      "chip in|contribute money or comment|v|s|a;" +
      "weigh in|join discussion with opinion|v|s|a;" +
      "pipe up|speak suddenly|v|s|ai;" +
      "pipe down|be quiet|v|s|ai;" +
      "shut up|stop talking|v|t|ai;" +
      "speak now or forever hold your peace|speak objection now or never|r|s|l;" +
      "hold your peace|stay silent|v|s|l;" +
      "keep the peace|maintain order or harmony|v|t|-;" +
      "make peace|end conflict|v|t|-;" +
      "peace and quiet|tranquility|b|t|-;" +
      "a piece of your mind|frank angry opinion|n|s|ai;" +
      "give a piece of your mind|rebuke frankly|v|s|ai;" +
      "mind your own business|do not interfere|v|t|ai;" +
      "none of your business|not your concern|c|t|ai;" +
      "get along|have friendly relations|v|s|a;" +
      "get on well|have friendly relations|v|s|a;" +
      "hit it off|become friends immediately|v|o|ai;" +
      "fall out|quarrel and become estranged|v|s|a;" +
      "make up|reconcile after argument|v|s|a;" +
      "make friends|become friends|v|t|-;" +
      "a fair weather friend|friend only in good times|n|s|a;" +
      "a friend in need is a friend indeed|true friends help in trouble|r|s|-;" +
      "opposites attract|different people are drawn together|r|t|-;" +
      "absence makes the heart grow fonder|separation increases affection|r|s|-;",
    forms: {
      "beat around the bush": ["beating around the bush", "beats around the bush"],
      "see eye to eye": ["saw eye to eye", "sees eye to eye"],
      "pull your leg": ["pull my leg", "pulling your leg", "pulling my leg"],
      "break the ice": ["broke the ice", "breaking the ice", "breaks the ice"],
      "break the silence": ["broke the silence", "breaking the silence"],
      "speak your mind": ["speak my mind", "spoke your mind", "spoke my mind"],
      "speak volumes": ["spoke volumes", "speaks volumes"],
      "speak up": ["spoke up", "speaking up"],
      "speak out": ["spoke out", "speaking out"],
      "talk shop": ["talking shop", "talked shop"],
      "talk back": ["talked back", "talking back"],
      "walk the talk": ["walking the talk", "walked the talk"],
      "have the last word": ["had the last word", "having the last word"],
      "keep your word": ["keep my word", "kept your word", "kept my word"],
      "break your word": ["break my word", "broke your word"],
      "spread the word": ["spreading the word", "spreads the word"],
      "eat your words": ["eat my words", "ate your words", "ate my words"],
      "bite your tongue": ["bite my tongue", "bit your tongue"],
      "hold your tongue": ["hold my tongue", "held your tongue"],
      "keep your mouth shut": ["keep my mouth shut", "kept your mouth shut"],
      "shoot your mouth off": ["shoot my mouth off", "shot your mouth off"],
      "fall on deaf ears": ["fell on deaf ears", "falling on deaf ears"],
      "butt in": ["butting in", "butted in"],
      "chime in": ["chimed in", "chiming in"],
      "chip in": ["chipped in", "chipping in"],
      "weigh in": ["weighed in", "weighing in"],
      "pipe up": ["piped up", "piping up"],
      "pipe down": ["piped down", "piping down"],
      "shut up": ["shutting up", "shuts up"],
      "get along": ["getting along", "got along"],
      "hit it off": ["hitting it off", "hits it off"],
      "fall out": ["fell out", "falling out"],
      "make up": ["made up", "making up"],
    },
  },
  {
    theme: "luck-and-fate",
    entries:
      "hit the jackpot|win great success or wealth|v|s|a;" +
      "against all odds|despite great improbability|p|s|a;" +
      "odds and ends|miscellaneous small items|b|s|a;" +
      "at odds|in disagreement|p|s|-;" +
      "the odds are|it is likely|c|s|-;" +
      "a stroke of luck|sudden fortunate event|n|s|-;" +
      "a lucky break|fortunate opportunity|n|t|-;" +
      "beginner's luck|success of a novice|n|t|-;" +
      "down on your luck|in unfortunate circumstances|p|s|a;" +
      "out of luck|without luck or chance|p|t|-;" +
      "in luck|fortunate|p|t|-;" +
      "push your luck|take further risk after success|v|s|-;" +
      "try your luck|attempt something with uncertain outcome|v|t|-;" +
      "take a chance|risk something|v|t|-;" +
      "take chances|risk things|v|t|-;" +
      "a fighting chance|reasonable possibility of success|n|s|a;" +
      "a sporting chance|reasonable possibility|n|s|a;" +
      "fat chance|very little chance|n|s|ai;" +
      "slim chance|small possibility|n|t|-;" +
      "a second chance|another opportunity|n|t|-;" +
      "by chance|accidentally|p|t|-;" +
      "by accident|accidentally|p|t|-;" +
      "a happy accident|fortunate unintended event|n|t|-;" +
      "accidents will happen|mistakes are inevitable|r|t|-;" +
      "fate worse than death|terrible fate, often humorously|n|s|a;" +
      "tempt fate|take unnecessary risk|v|s|-;" +
      "seal your fate|determine your outcome|v|s|-;" +
      "meet your fate|experience destined outcome|v|s|l;" +
      "in the lap of the gods|beyond human control|p|s|l;" +
      "written in the stars|destined|c|s|a;" +
      "thank your lucky stars|be grateful for good fortune|v|s|a;" +
      "born under a lucky star|naturally fortunate|a|s|a;" +
      "a lucky star|source of good fortune|n|s|a;" +
      "shoot for the stars|aim very high|v|s|a;" +
      "reach for the stars|aim very high|v|s|a;" +
      "the sky is the limit|no limit to achievement|c|s|a;" +
      "a snowball's chance|almost no chance|n|s|ai;" +
      "not a snowball's chance|almost no chance|c|s|ai;" +
      "win by a landslide|win overwhelmingly|v|s|a;" +
      "a landslide victory|overwhelming victory|n|s|a;" +
      "win hands down|win easily|v|s|a;" +
      "win or lose|whatever the outcome|b|t|-;" +
      "all or nothing|complete success or failure|b|s|-;" +
      "do or die|make supreme effort|b|s|a;" +
      "sink or swim|fail or succeed by own efforts|b|s|a;" +
      "make or break|cause success or failure|b|s|a;" +
      "make it or break it|succeed or fail decisively|c|s|ai;" +
      "a make or break moment|decisive moment|n|s|a;" +
      "turn the tables|reverse a situation|v|s|a;" +
      "the tables have turned|situation has reversed|c|s|a;" +
      "turn of events|change in circumstances|n|s|-;" +
      "a twist of fate|unexpected change in fortune|n|s|l;" +
      "a change of fortune|reversal in luck|n|s|-;" +
      "fortune favors the bold|bold action brings success|r|s|l;" +
      "fortune smiles on|luck favors|v|s|l;" +
      "a fortune teller|person who predicts future|n|t|a;" +
      "a self fulfilling prophecy|prediction causing its own fulfillment|n|s|-;" +
      "a mixed blessing|thing with good and bad aspects|n|t|-;" +
      "count your blessings|be grateful for good things|v|s|-;" +
      "a blessing|benefit or approval|n|t|a;" +
      "in disguise|concealed in appearance|p|t|a;" +
      "a wolf in sheep's clothing|dangerous person appearing harmless|n|s|a;" +
      "a ray of hope|small sign of hope|n|s|a;" +
      "hope against hope|hope despite improbability|v|s|-;" +
      "pin your hopes on|rely on for success|v|s|-;" +
      "raise your hopes|make you expect success|v|t|-;" +
      "dash your hopes|destroy expectations|v|s|-;" +
      "high hopes|strong expectations|n|t|-;" +
      "false hope|unrealistic expectation|n|t|-;" +
      "hope springs eternal|people always hope|r|s|l;" +
      "where there is life there is hope|while alive, hope remains|r|s|l;" +
      "a wing and a prayer|hope with little chance|n|s|a;" +
      "on a wing and a prayer|with only hope|p|s|a;" +
      "keep your fingers crossed|hope for good luck|v|s|a;" +
      "fingers crossed|hoping for luck|a|s|a;" +
      "touch wood|hope bad luck is avoided|v|o|ai;" +
      "knock on wood|hope bad luck is avoided|v|o|ai",
    forms: {
      "hit the jackpot": ["hits the jackpot", "hitting the jackpot"],
      "push your luck": ["push my luck", "pushed your luck", "pushing your luck"],
      "try your luck": ["try my luck", "tried your luck"],
      "take a chance": ["took a chance", "taking a chance", "takes a chance"],
      "tempt fate": ["tempting fate", "tempted fate"],
      "seal your fate": ["seal my fate", "sealed your fate"],
      "thank your lucky stars": ["thank my lucky stars", "thanked your lucky stars"],
      "shoot for the stars": ["shooting for the stars", "shot for the stars"],
      "reach for the stars": ["reaching for the stars", "reached for the stars"],
      "win hands down": ["won hands down", "winning hands down"],
      "turn the tables": ["turned the tables", "turning the tables"],
      "count your blessings": ["count my blessings", "counting your blessings"],
      "pin your hopes on": ["pin my hopes on", "pinned your hopes on"],
      "keep your fingers crossed": ["keep my fingers crossed", "keeping your fingers crossed"],
      "touch wood": ["touching wood", "touched wood"],
      "knock on wood": ["knocking on wood", "knocked on wood"],
    },
  },
  {
    theme: "life-and-health",
    entries:
      "alive and kicking|alive and active|a|s|ai;" +
      "alive and well|alive and healthy|a|t|-;" +
      "on your feet|standing or recovered|p|s|a;" +
      "feel under the weather|feel ill|v|o|-;" +
      "out of sorts|slightly ill or irritable|p|o|-;" +
      "in good shape|healthy or well organized|p|s|a;" +
      "in bad shape|unhealthy or badly organized|p|s|a;" +
      "in shape|physically fit|p|s|a;" +
      "out of shape|unfit|p|s|a;" +
      "fit as a fiddle|very healthy|s|o|ai;" +
      "as fit as a fiddle|very healthy|s|o|ai;" +
      "a clean bill of health|declaration of good health|n|s|a;" +
      "a new lease on life|renewed energy or opportunity|n|s|a;" +
      "a new lease of life|renewed energy|n|s|a;" +
      "full of life|energetic and lively|a|t|-;" +
      "larger than life|exaggerated or impressive|a|s|a;" +
      "a fact of life|unavoidable reality|n|t|-;" +
      "the facts of life|basic truths, often about sex|n|s|a;" +
      "a way of life|customary pattern of living|n|t|-;" +
      "a walk of life|occupation or social class|n|s|-;" +
      "all walks of life|all social classes|n|s|-;" +
      "the time of your life|extremely enjoyable experience|n|s|a;" +
      "have the time of your life|enjoy yourself greatly|v|s|a;" +
      "for dear life|with desperate effort|p|s|a;" +
      "hold on for dear life|grip desperately|v|s|a;" +
      "run for your life|flee desperately|v|s|a;" +
      "save your life|rescue you from death|v|t|a;" +
      "a matter of life and death|extremely serious matter|n|s|a;" +
      "life and death|extremely serious|b|s|a;" +
      "between life and death|in critical condition|p|s|a;" +
      "at death's door|near death|p|s|a;" +
      "on your deathbed|dying|p|t|a;" +
      "kick the bucket|die|v|o|ai;" +
      "push up daisies|be dead and buried|v|o|ai;" +
      "meet your maker|die|v|s|l;" +
      "pass away|die|v|s|-;" +
      "pass on|die or transmit|v|s|a;" +
      "breathe your last|die|v|s|l;" +
      "give up the ghost|die or stop working|v|s|a;" +
      "dead and buried|finished and forgotten|a|s|a;" +
      "dead as a doornail|completely dead|s|o|ai;" +
      "dead tired|extremely tired|a|s|ai;" +
      "dead on your feet|extremely tired|a|s|ai;" +
      "drop dead|die suddenly or go away|v|s|ai;" +
      "over my dead body|absolutely not|p|s|ai;" +
      "dead end|no progress possible|a|s|a;" +
      "dead heat|exact tie|n|s|a;" +
      "dead silence|complete silence|n|t|-;" +
      "dead serious|completely serious|a|s|ai;" +
      "dead wrong|completely wrong|a|s|ai;" +
      "dead right|completely right|a|s|ai;" +
      "dead center|exact center|n|s|a;" +
      "dead ahead|directly ahead|a|s|a;" +
      "come back to life|revive|v|s|a;" +
      "bring back to life|revive|v|s|a;" +
      "spring to life|become lively suddenly|v|s|a;" +
      "catch your breath|rest after exertion|v|t|a;" +
      "hold your breath|stop breathing or wait anxiously|v|s|a;" +
      "bated breath|anxious anticipation|n|s|l;" +
      "with bated breath|anxiously|p|s|l;" +
      "a breath of air|slight breeze|n|t|a;" +
      "take a deep breath|breathe deeply to calm|v|t|-;" +
      "waste your breath|speak without effect|v|s|a;" +
      "save your breath|do not bother speaking|v|s|a;" +
      "under your breath|quietly|p|s|a;" +
      "in the same breath|at the same time as saying|p|s|a;" +
      "a second wind|renewed energy|n|s|a;" +
      "get your second wind|regain energy|v|s|a;" +
      "out of breath|breathing with difficulty|p|t|-;" +
      "short of breath|breathing with difficulty|p|t|-;" +
      "catch a cold|become ill with a cold|v|s|a;" +
      "a common cold|mild viral illness|n|t|-;" +
      "a cold sweat|anxious perspiration|n|s|a;" +
      "cold blooded|unfeeling or reptilian|a|s|a;" +
      "warm blooded|maintaining body temperature or passionate|a|s|a;" +
      "blood pressure|pressure of blood in arteries|n|t|-;" +
      "bad blood|hostility between people|n|s|a;" +
      "new blood|new members bringing energy|n|s|a;" +
      "young blood|young energetic people|n|s|a;" +
      "in your blood|inherited trait|p|s|a;" +
      "run in your blood|be inherited in family|v|s|a;" +
      "run in the family|be common in family|v|s|a;" +
      "like father like son|son resembles father|r|t|-;" +
      "like mother like daughter|daughter resembles mother|r|t|-;" +
      "chip off the old block|person resembling parent|n|s|a;" +
      "spitting image|exact likeness|n|o|ai;" +
      "flesh and blood|family or human body|b|s|a;" +
      "your own flesh and blood|your family|n|s|a;" +
      "bone tired|extremely tired|a|s|ai;" +
      "bone dry|completely dry|a|s|a;" +
      "bone idle|extremely lazy|a|s|ai",
    forms: {
      "have the time of your life": ["have the time of my life", "had the time of your life", "had the time of my life"],
      "run for your life": ["run for my life", "ran for your life", "ran for my life"],
      "kick the bucket": ["kicked the bucket", "kicking the bucket"],
      "pass away": ["passed away", "passing away"],
      "pass on": ["passed on", "passing on"],
      "give up the ghost": ["gave up the ghost", "giving up the ghost"],
      "come back to life": ["came back to life", "coming back to life"],
      "spring to life": ["sprang to life", "springing to life"],
      "catch your breath": ["catch my breath", "caught your breath", "caught my breath"],
      "hold your breath": ["hold my breath", "held your breath", "held my breath"],
      "waste your breath": ["waste my breath", "wasted your breath"],
      "save your breath": ["save my breath", "saved your breath"],
      "catch a cold": ["caught a cold", "catches a cold"],
      "get cold feet": ["got cold feet", "gets cold feet"],
      "give the cold shoulder": ["gave the cold shoulder", "gives the cold shoulder"],
    },
  },
];

const FORM_BY_CODE: Record<string, IdiomForm> = {
  v: "verb-phrase", n: "noun-phrase", p: "prepositional-phrase",
  a: "adjective-phrase", b: "binomial", s: "simile", r: "proverb",
  c: "clause",
};
const TRANSPARENCY_BY_CODE: Record<string, IdiomTransparency> = {
  t: "transparent", s: "semi-transparent", o: "opaque",
};

function imageWordsOf(phrase: string): string[] {
  const seen = new Set<string>();
  const words: string[] = [];
  for (const word of phrase.split(" ")) {
    if (isContentWord(word) && !seen.has(word)) {
      seen.add(word);
      words.push(word);
    }
  }
  if (words.length > 0) return words;
  // Function-word-only idioms (once and for all) carry their
  // image in the whole formula; fall back to the phrase words.
  return [...new Set(phrase.split(" ").filter((w) => w.length >= 2))];
}

export const KNOWN_IDIOMS: readonly KnownIdiom[] = Object.freeze(
  RAW_GROUPS.flatMap((group) =>
    group.entries
      .split(";")
      .map((entry) => entry.trim())
      .filter(Boolean)
      .flatMap((entry) => {
        const fields = entry.split("|");
        if (fields.length !== 5) return [];
        const [phrase, meaning, formCode, transparencyCode, flags] = fields;
        return [
          Object.freeze({
            phrase: phrase.trim(),
            meaning: meaning.trim(),
            theme: group.theme,
            form: FORM_BY_CODE[formCode.trim()] ?? "verb-phrase",
            transparency:
              TRANSPARENCY_BY_CODE[transparencyCode.trim()] ??
              "semi-transparent",
            register: flags.includes("i")
              ? ("informal" as const)
              : flags.includes("f")
                ? ("formal" as const)
                : flags.includes("l")
                  ? ("literary" as const)
                  : ("neutral" as const),
            ambiguous: flags.includes("a"),
            forms: Object.freeze([...(group.forms?.[phrase.trim()] ?? [])]),
            source: "built-in" as const,
            imageWords: Object.freeze(imageWordsOf(phrase.trim())),
          }),
        ];
      }),
  ),
);

// ---------------------------------------------------------------------------
// Normalization + caller lexicon
// ---------------------------------------------------------------------------

/**
 * Normalize a phrase for matching: lowercase, curly apostrophes
 * folded, hyphens/underscores become spaces, other punctuation
 * dropped, whitespace collapsed. Internal apostrophes stay
 * (lion's share, don't count your chickens).
 */
export function normalizeIdiomTerm(term: string): string {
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

const PREPOSITION_SET = new Set(
  ("of at by for with about against between into through during before " +
    "after above below to from up down in out on off over under within " +
    "without upon among across behind beyond around along toward " +
    "towards onto per via").split(" "),
);

/**
 * Structural form reading of a phrase from its shape alone. Used
 * for caller entries without a form and for unlisted phrases in
 * classifyIdiom; shape cannot settle part of speech, so this is a
 * candidate reading, and proverbs in particular cannot be told
 * from clauses by spelling.
 */
export function inferIdiomForm(term: string): IdiomForm {
  const words = normalizeIdiomTerm(term).split(" ").filter(Boolean);
  if (words.length === 0) return "clause";
  if (
    (words[0] === "as" && words.indexOf("as", 1) > 1) ||
    (words[0] === "like" && ["a", "an", "the"].includes(words[1] ?? ""))
  ) {
    return "simile";
  }
  const joinerAt = words.findIndex((w) => w === "and" || w === "or");
  if (
    words.length <= 5 &&
    joinerAt > 0 &&
    joinerAt < words.length - 1 &&
    isContentWord(words[joinerAt - 1]) &&
    isContentWord(words[joinerAt + 1])
  ) {
    return "binomial";
  }
  if (
    words.length === 3 &&
    (words[1] === "by" || words[1] === "to" || words[1] === "for") &&
    words[0] === words[2]
  ) {
    return "binomial";
  }
  if (PREPOSITION_SET.has(words[0])) return "prepositional-phrase";
  if (["a", "an", "the"].includes(words[0])) return "noun-phrase";
  return "verb-phrase";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validPhraseWords(phrase: string): string[] | null {
  const words = normalizeIdiomTerm(phrase).split(" ").filter(Boolean);
  if (words.length < 2 || words.length > 8) return null;
  if (words.some((w) => !/[\p{L}]/u.test(w))) return null;
  return words;
}

/**
 * Validate untrusted caller-lexicon data (saved idioms, imported
 * glossaries). Invalid entries are dropped, never repaired by
 * guessing; a later entry for the same phrase wins. Unrecognized
 * theme/form/transparency/register values fall back to the
 * documented defaults rather than dropping the writer's phrase.
 */
export function sanitizeIdiomLexicon(raw: unknown): IdiomLexiconEntry[] {
  if (!Array.isArray(raw)) return [];
  const byPhrase = new Map<string, IdiomLexiconEntry>();
  for (const item of raw.slice(0, 1000)) {
    if (!isRecord(item) || typeof item.phrase !== "string") continue;
    const words = validPhraseWords(item.phrase);
    if (!words) continue;
    const phrase = words.join(" ");
    const forms: string[] = [];
    if (Array.isArray(item.forms)) {
      for (const form of item.forms.slice(0, 10)) {
        if (typeof form !== "string") continue;
        const formWords = validPhraseWords(form);
        // Variants keep the canonical word count so span and
        // altered-echo logic stay exact.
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
      meaning:
        typeof item.meaning === "string" && item.meaning.trim()
          ? item.meaning.trim().slice(0, 300)
          : undefined,
      theme:
        typeof item.theme === "string" && THEME_SET.has(item.theme)
          ? (item.theme as IdiomTheme)
          : undefined,
      form:
        typeof item.form === "string" && FORM_SET.has(item.form)
          ? (item.form as IdiomForm)
          : undefined,
      transparency:
        typeof item.transparency === "string" &&
        TRANSPARENCY_SET.has(item.transparency)
          ? (item.transparency as IdiomTransparency)
          : undefined,
      register:
        typeof item.register === "string" && REGISTER_SET.has(item.register)
          ? (item.register as IdiomRegister)
          : undefined,
      ambiguous: item.ambiguous === true ? true : undefined,
      forms: forms.length ? forms : undefined,
    });
  }
  return [...byPhrase.values()];
}

interface ResolvedOptions {
  lexicon: KnownIdiom[];
  /** Every matchable surface form -> its canonical entry. */
  byForm: Map<string, KnownIdiom>;
  /** First word -> candidate surface forms, longest first. */
  byFirstWord: Map<string, { form: string; words: string[]; entry: KnownIdiom }[]>;
  /** Altered-echo index: `${length}|${position}|${word}` -> entries. */
  echoIndex: Map<string, KnownIdiom[]>;
  maxIdiomWords: number;
  excludeAmbiguous: boolean;
  includeAlteredEchoes: boolean;
  crossSentenceBoundaries: boolean;
  crossLineBreaks: boolean;
  maxResults: number;
  maxOccurrencesPerIdiom: number;
  maxAlteredEchoes: number;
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

interface LexiconIndex {
  lexicon: KnownIdiom[];
  byForm: Map<string, KnownIdiom>;
  byFirstWord: Map<string, { form: string; words: string[]; entry: KnownIdiom }[]>;
  echoIndex: Map<string, KnownIdiom[]>;
  maxIdiomWords: number;
}

/**
 * Index cache for the built-in table under a given filter set.
 * Building the indexes walks the whole table, and the Word Lab
 * calls these functions per keystroke-scale interaction; caller
 * lexicons bypass the cache because their entries differ per call.
 */
const lexiconIndexCache = new Map<string, LexiconIndex>();

function resolveOptions(options: IdiomOptions): ResolvedOptions {
  const caller = sanitizeIdiomLexicon(options.lexicon ?? []).map(
    (entry): KnownIdiom => ({
      phrase: entry.phrase,
      meaning:
        entry.meaning ?? "Writer-tagged idiom; no gloss supplied.",
      theme: entry.theme ?? "unclassified",
      form: entry.form ?? inferIdiomForm(entry.phrase),
      transparency: entry.transparency ?? "semi-transparent",
      register: entry.register ?? "neutral",
      ambiguous: entry.ambiguous === true,
      forms: Object.freeze([...(entry.forms ?? [])]),
      source: "caller",
      imageWords: Object.freeze(imageWordsOf(entry.phrase)),
    }),
  );
  const callerPhrases = new Set(caller.map((e) => e.phrase));
  // Caller wins phrase for phrase over the built-in table.
  const merged = [
    ...KNOWN_IDIOMS.filter((e) => !callerPhrases.has(e.phrase)),
    ...caller,
  ];
  const themes =
    options.themes && options.themes.length
      ? new Set(options.themes.filter((t) => THEME_SET.has(t)))
      : null;
  const forms =
    options.forms && options.forms.length
      ? new Set(options.forms.filter((f) => FORM_SET.has(f)))
      : null;
  const transparencies =
    options.transparencies && options.transparencies.length
      ? new Set(options.transparencies.filter((t) => TRANSPARENCY_SET.has(t)))
      : null;
  const registers =
    options.registers && options.registers.length
      ? new Set(options.registers.filter((r) => REGISTER_SET.has(r)))
      : null;
  const excludeAmbiguous = options.excludeAmbiguous === true;
  const lexicon = merged.filter(
    (entry) =>
      (!themes || themes.has(entry.theme)) &&
      (!forms || forms.has(entry.form)) &&
      (!transparencies || transparencies.has(entry.transparency)) &&
      (!registers || registers.has(entry.register)) &&
      !(excludeAmbiguous && entry.ambiguous),
  );
  const cacheKey =
    caller.length === 0
      ? JSON.stringify([
          themes ? [...themes].sort() : null,
          forms ? [...forms].sort() : null,
          transparencies ? [...transparencies].sort() : null,
          registers ? [...registers].sort() : null,
          excludeAmbiguous,
        ])
      : null;
  const cached = cacheKey ? lexiconIndexCache.get(cacheKey) : undefined;
  if (cached) {
    return {
      ...cached,
      excludeAmbiguous,
      includeAlteredEchoes: options.includeAlteredEchoes !== false,
      crossSentenceBoundaries: options.crossSentenceBoundaries === true,
      crossLineBreaks: options.crossLineBreaks !== false,
      maxResults: clampInt(options.maxResults, DEFAULT_MAX_RESULTS, 0, 500),
      maxOccurrencesPerIdiom: clampInt(
        options.maxOccurrencesPerIdiom,
        DEFAULT_MAX_OCCURRENCES_PER_IDIOM,
        0,
        50,
      ),
      maxAlteredEchoes: clampInt(
        options.maxAlteredEchoes,
        DEFAULT_MAX_ALTERED_ECHOES,
        0,
        200,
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
  const byForm = new Map<string, KnownIdiom>();
  // Built-in first, caller second, so a caller form also wins a
  // surface-form collision with a different built-in phrase.
  for (const entry of lexicon) {
    byForm.set(entry.phrase, entry);
    for (const form of entry.forms) byForm.set(form, entry);
  }
  const byFirstWord = new Map<
    string,
    { form: string; words: string[]; entry: KnownIdiom }[]
  >();
  const echoIndex = new Map<string, KnownIdiom[]>();
  let maxIdiomWords = 0;
  for (const [form, entry] of byForm) {
    const words = form.split(" ");
    maxIdiomWords = Math.max(maxIdiomWords, words.length);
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
  // Echo candidates are generated from content-word positions of
  // the canonical phrase only; variant forms would double-report
  // the same echo under two expected wordings.
  for (const entry of lexicon) {
    const words = entry.phrase.split(" ");
    if (words.length < 3) continue;
    words.forEach((word, position) => {
      if (!isContentWord(word)) return;
      const key = `${words.length}|${position}|${word}`;
      const bucket = echoIndex.get(key);
      if (bucket) bucket.push(entry);
      else echoIndex.set(key, [entry]);
    });
  }
  if (cacheKey) {
    lexiconIndexCache.set(cacheKey, {
      lexicon,
      byForm,
      byFirstWord,
      echoIndex,
      maxIdiomWords,
    });
  }
  return {
    lexicon,
    byForm,
    byFirstWord,
    echoIndex,
    maxIdiomWords,
    excludeAmbiguous,
    includeAlteredEchoes: options.includeAlteredEchoes !== false,
    crossSentenceBoundaries: options.crossSentenceBoundaries === true,
    crossLineBreaks: options.crossLineBreaks !== false,
    maxResults: clampInt(options.maxResults, DEFAULT_MAX_RESULTS, 0, 500),
    maxOccurrencesPerIdiom: clampInt(
      options.maxOccurrencesPerIdiom,
      DEFAULT_MAX_OCCURRENCES_PER_IDIOM,
      0,
      50,
    ),
    maxAlteredEchoes: clampInt(
      options.maxAlteredEchoes,
      DEFAULT_MAX_ALTERED_ECHOES,
      0,
      200,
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

function idiomInfo(entry: KnownIdiom): IdiomInfo {
  return {
    phrase: entry.phrase,
    meaning: entry.meaning,
    theme: entry.theme,
    themeLabel: THEME_INFO.get(entry.theme)?.label ?? entry.theme,
    form: entry.form,
    transparency: entry.transparency,
    register: entry.register,
    ambiguous: entry.ambiguous,
    source: entry.source,
    imageWords: [...entry.imageWords],
  };
}

// ---------------------------------------------------------------------------
// Tokenizing
// ---------------------------------------------------------------------------

const TOKEN_RE = /[\p{L}]+(?:['’][\p{L}]+)*/gu;
const TITLE_WORDS = new Set([
  "dr", "mr", "mrs", "ms", "prof", "sr", "jr", "st", "vs", "fig",
  "vol", "pp", "ed", "al",
]);

function tokenizeWith(text: string): IdiomToken[] {
  const tokens: IdiomToken[] = [];
  let lineIndex = 0;
  let sentenceIndex = 0;
  let scannedTo = 0;
  let previous: IdiomToken | null = null;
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
    const token: IdiomToken = {
      text: match[0],
      normalized: match[0].toLowerCase().replace(/’/g, "'"),
      start,
      end: start + match[0].length,
      lineIndex,
      sentenceIndex,
    };
    tokens.push(token);
    previous = token;
    scannedTo = token.end;
  }
  return tokens;
}

/**
 * Word tokens with offsets and line/sentence positions.
 * Hyphenated forms split into their parts (well-known -> well,
 * known) so idioms inside them are visible; evidence spans still
 * slice the original text.
 */
export function tokenizeIdiomText(text: string): IdiomToken[] {
  return tokenizeWith(text);
}

function boundaryBlocked(
  a: IdiomToken,
  b: IdiomToken,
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
  first: IdiomToken,
  last: IdiomToken,
): IdiomOccurrence {
  return {
    text: text.slice(first.start, last.end),
    start: first.start,
    end: last.end,
    lineIndex: first.lineIndex,
    sentenceIndex: first.sentenceIndex,
  };
}

// ---------------------------------------------------------------------------
// Core analysis (shared by profile / compare / segments)
// ---------------------------------------------------------------------------

interface MatchAccumulator {
  entry: KnownIdiom;
  count: number;
  formsSeen: Map<string, number>;
  lines: Set<number>;
  sentences: Set<number>;
  occurrences: IdiomOccurrence[];
}

interface EchoAccumulator {
  candidate: string;
  entry: KnownIdiom;
  differingPosition: number;
  expectedWord: string;
  seenWord: string;
  matchedImageWords: string[];
  count: number;
  occurrences: IdiomOccurrence[];
}

interface CoreResult {
  opts: ResolvedOptions;
  tokens: IdiomToken[];
  totalWordCount: number;
  truncatedByWordCap: boolean;
  matches: Map<string, MatchAccumulator>;
  matchCount: number;
  markedTokenCount: number;
  echoes: Map<string, EchoAccumulator>;
}

function analyzeCore(text: string, options: IdiomOptions): CoreResult {
  const opts = resolveOptions(options);
  const allTokens = tokenizeWith(text);
  const tokens = allTokens.slice(0, opts.maxWords);

  // Table matches: longest form first at each position; matched
  // tokens are consumed so "the early bird catches the worm" is
  // not also counted as "early bird" inside it.
  const matches = new Map<string, MatchAccumulator>();
  const marked = new Set<number>();
  let matchCount = 0;
  for (let i = 0; i < tokens.length; ) {
    const candidates = opts.byFirstWord.get(tokens[i].normalized) ?? [];
    let matched = false;
    for (const candidate of candidates) {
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
      let acc = matches.get(candidate.entry.phrase);
      if (!acc) {
        acc = {
          entry: candidate.entry,
          count: 0,
          formsSeen: new Map(),
          lines: new Set(),
          sentences: new Set(),
          occurrences: [],
        };
        matches.set(candidate.entry.phrase, acc);
      }
      acc.count += 1;
      matchCount += 1;
      acc.formsSeen.set(
        candidate.form,
        (acc.formsSeen.get(candidate.form) ?? 0) + 1,
      );
      acc.lines.add(tokens[i].lineIndex);
      acc.sentences.add(tokens[i].sentenceIndex);
      if (acc.occurrences.length < opts.maxOccurrencesPerIdiom) {
        acc.occurrences.push(occurrenceOf(text, tokens[i], tokens[end]));
      }
      for (let j = i; j <= end; j += 1) marked.add(j);
      i = end + 1;
      matched = true;
      break;
    }
    if (!matched) i += 1;
  }

  // Candidate altered echoes: spans matching a listed idiom
  // except for one content word, with at least two image words
  // matching in position. Spans overlapping an exact match are
  // skipped — the exact reading already describes those tokens.
  const echoes = new Map<string, EchoAccumulator>();
  if (opts.includeAlteredEchoes && opts.maxAlteredEchoes > 0) {
    const maxLength = Math.min(opts.maxIdiomWords, 8);
    // Precomputed token views keep the scan allocation-light:
    // at the 60k-word cap this loop runs per token per length.
    const normalizedWords = tokens.map((t) => t.normalized);
    const contentFlags = normalizedWords.map((w) => isContentWord(w));
    for (let i = 0; i < tokens.length; i += 1) {
      if (marked.has(i)) continue;
      for (let length = 3; length <= maxLength; length += 1) {
        const end = i + length - 1;
        if (end >= tokens.length) break;
        if (boundaryBlocked(tokens[i], tokens[end], opts)) continue;
        let overlaps = false;
        let contentCount = 0;
        const firstContent: number[] = [];
        for (let j = 0; j < length; j += 1) {
          if (marked.has(i + j)) {
            overlaps = true;
            break;
          }
          if (contentFlags[i + j]) {
            contentCount += 1;
            if (firstContent.length < 2) firstContent.push(j);
          }
        }
        // Two matched image words plus the swapped content word
        // require at least three content positions.
        if (overlaps || contentCount < 3) continue;
        // Generate candidates from the first two content
        // positions: if the swap is at one of them the other
        // still matches; if it is elsewhere both match. A span
        // that is itself a listed form needs no check here: the
        // exact matcher would already have consumed its tokens,
        // and overlapping spans are skipped above.
        const candidateEntries = new Set<KnownIdiom>();
        for (const position of firstContent) {
          const bucket =
            opts.echoIndex.get(
              `${length}|${position}|${normalizedWords[i + position]}`,
            ) ?? [];
          for (const entry of bucket) candidateEntries.add(entry);
        }
        if (candidateEntries.size === 0) continue;
        const words = normalizedWords.slice(i, end + 1);
        for (const entry of candidateEntries) {
          const idiomWords = entry.phrase.split(" ");
          let differingPosition = -1;
          let differences = 0;
          const matchedImageWords: string[] = [];
          for (let position = 0; position < length; position += 1) {
            if (words[position] === idiomWords[position]) {
              if (contentFlags[i + position]) {
                matchedImageWords.push(words[position]);
              }
            } else {
              differences += 1;
              differingPosition = position;
              if (differences > 1) break;
            }
          }
          if (differences !== 1 || differingPosition < 0) continue;
          const expectedWord = idiomWords[differingPosition];
          const seenWord = words[differingPosition];
          if (!isContentWord(expectedWord) || !contentFlags[i + differingPosition]) {
            continue;
          }
          if (matchedImageWords.length < 2) continue;
          const candidatePhrase = words.join(" ");
          const key = `${candidatePhrase}|${entry.phrase}`;
          let acc = echoes.get(key);
          if (!acc) {
            acc = {
              candidate: candidatePhrase,
              entry,
              differingPosition,
              expectedWord,
              seenWord,
              matchedImageWords,
              count: 0,
              occurrences: [],
            };
            echoes.set(key, acc);
          }
          acc.count += 1;
          if (acc.occurrences.length < opts.maxOccurrencesPerIdiom) {
            acc.occurrences.push(
              occurrenceOf(text, tokens[i], tokens[end]),
            );
          }
        }
      }
    }
  }

  return {
    opts,
    tokens,
    totalWordCount: allTokens.length,
    truncatedByWordCap: allTokens.length > tokens.length,
    matches,
    matchCount,
    markedTokenCount: marked.size,
    echoes,
  };
}

const CAVEATS: readonly string[] = [
  "The built-in table is finite and hand-authored: a phrase missing from it is unlisted, not novel, original, or proven not to be an idiom. Varieties, regions, trades, families, and communities keep idioms this table does not know.",
  "Flagged ambiguous idioms also allow a literal reading; only context decides which reading a given occurrence carries, and a literal use in a scene is a choice, not an error.",
  "Glosses name the conventional reading this table records. Meaning shifts with region, generation, speaker, and irony, and the writer's own lexicon entry wins over the table gloss.",
  "Transparency is a table reading of how guessable a meaning is from its literal words, not a measurement of any reader; it varies with first language and experience.",
  "Word forms are counted as written and are not lemmatized, except for variant forms the table lists explicitly (broke the ice, butterflies in my stomach). Possessive slots match only the possessives listed.",
  "Altered echoes are candidates only: a span matching a listed idiom except for one content word, with at least two image words matching in position. Short idioms are not echo-checked. Coincidence and ordinary phrasing produce such spans, so an echo is never evidence of intention or of a mistake.",
  "Density is a count per thousand words, not a freshness grade. A familiar idiom can be exactly right for a hook, a character, or a refrain; this profile describes, it does not judge.",
];

function profileSummary(core: CoreResult): string[] {
  const { opts, tokens } = core;
  if (tokens.length === 0) {
    return ["No words to describe yet; idioms appear once there is text."];
  }
  const lines: string[] = [];
  const density = (core.matchCount / tokens.length) * 1000;
  lines.push(
    `${tokens.length} words, ${core.matchCount} table-listed idiom ` +
      `occurrence${core.matchCount === 1 ? "" : "s"} ` +
      `(${core.matches.size} distinct, ${density.toFixed(1)} per 1000 words).`,
  );
  if (core.matchCount > 0) {
    const themeCounts = IDIOM_THEMES.map((info) => ({
      info,
      count: [...core.matches.values()]
        .filter((acc) => acc.entry.theme === info.theme)
        .reduce((sum, acc) => sum + acc.count, 0),
    }))
      .filter((t) => t.count > 0)
      .sort((a, b) => b.count - a.count || a.info.label.localeCompare(b.info.label));
    const top = themeCounts[0];
    lines.push(
      `Most frequent image family: ${top.info.label.toLowerCase()} ` +
        `(${top.count} of ${core.matchCount} occurrences).`,
    );
    const ambiguousCount = [...core.matches.values()]
      .filter((acc) => acc.entry.ambiguous)
      .reduce((sum, acc) => sum + acc.count, 0);
    if (ambiguousCount > 0) {
      lines.push(
        `${ambiguousCount} occurrence${ambiguousCount === 1 ? "" : "s"} ` +
          `also allow${ambiguousCount === 1 ? "s" : ""} a literal reading; ` +
          `context decides which reading each carries.`,
      );
    }
    const repeated = [...core.matches.values()]
      .filter((acc) => acc.count >= 2)
      .sort((a, b) => b.count - a.count || a.entry.phrase.localeCompare(b.entry.phrase))[0];
    if (repeated) {
      lines.push(
        `Most repeated idiom: "${repeated.entry.phrase}" ×${repeated.count} ` +
          `(${repeated.entry.meaning}).`,
      );
    }
  } else {
    lines.push(
      "No table-listed idioms matched; the passage's figurative phrases are unlisted here, which says nothing about how conventional they are elsewhere.",
    );
  }
  if (core.echoes.size > 0) {
    const topEcho = [...core.echoes.values()].sort(
      (a, b) => b.count - a.count || a.candidate.localeCompare(b.candidate),
    )[0];
    lines.push(
      `${core.echoes.size} candidate altered echo${core.echoes.size === 1 ? "" : "es"} ` +
        `(for example "${topEcho.candidate}" beside "${topEcho.entry.phrase}"); ` +
        `candidates only — coincidence produces these too.`,
    );
  }
  if (tokens.length < opts.smallSampleWords) {
    lines.push(
      `Small sample (${tokens.length} words): counts are exact for this text, but density swings on a single idiom at this size.`,
    );
  }
  if (core.truncatedByWordCap) {
    lines.push(
      `Analysis capped at ${opts.maxWords} of ${core.totalWordCount} words; later idioms are not described.`,
    );
  }
  return lines;
}

/**
 * Describe the idioms in a passage: table-listed matches with
 * glosses and evidence spans, image-family / form / transparency /
 * register distributions, density, and candidate altered echoes.
 * Descriptive only — no verdict, no replacements.
 */
export function analyzeIdioms(
  text: string,
  options: IdiomOptions = {},
): IdiomProfile {
  return profileFromCore(analyzeCore(text, options));
}

function profileFromCore(core: CoreResult): IdiomProfile {
  const { opts, tokens } = core;
  const matchesAll = [...core.matches.values()]
    .map(
      (acc): IdiomMatch => ({
        phrase: acc.entry.phrase,
        meaning: acc.entry.meaning,
        theme: acc.entry.theme,
        form: acc.entry.form,
        transparency: acc.entry.transparency,
        register: acc.entry.register,
        ambiguous: acc.entry.ambiguous,
        source: acc.entry.source,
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
  const share = (count: number): number | null =>
    core.matchCount > 0 ? count / core.matchCount : null;
  const byTheme = IDIOM_THEMES.map((info) => {
    const accs = [...core.matches.values()].filter(
      (acc) => acc.entry.theme === info.theme,
    );
    const count = accs.reduce((sum, acc) => sum + acc.count, 0);
    return {
      theme: info.theme,
      label: info.label,
      count,
      uniqueCount: accs.length,
      shareOfMatches: share(count),
    };
  });
  const byForm = IDIOM_FORMS.map((info) => {
    const accs = [...core.matches.values()].filter(
      (acc) => acc.entry.form === info.form,
    );
    const count = accs.reduce((sum, acc) => sum + acc.count, 0);
    return {
      form: info.form,
      label: info.label,
      count,
      uniqueCount: accs.length,
      shareOfMatches: share(count),
    };
  });
  const byTransparency = IDIOM_TRANSPARENCIES.map((transparency) => {
    const accs = [...core.matches.values()].filter(
      (acc) => acc.entry.transparency === transparency,
    );
    const count = accs.reduce((sum, acc) => sum + acc.count, 0);
    return {
      transparency,
      count,
      uniqueCount: accs.length,
      shareOfMatches: share(count),
    };
  });
  const byRegister = IDIOM_REGISTERS.map((register) => {
    const accs = [...core.matches.values()].filter(
      (acc) => acc.entry.register === register,
    );
    const count = accs.reduce((sum, acc) => sum + acc.count, 0);
    return {
      register,
      count,
      uniqueCount: accs.length,
      shareOfMatches: share(count),
    };
  });
  const echoesAll = [...core.echoes.values()]
    .map(
      (acc): IdiomAlteredEcho => ({
        candidate: acc.candidate,
        idiom: idiomInfo(acc.entry),
        differingPosition: acc.differingPosition,
        expectedWord: acc.expectedWord,
        seenWord: acc.seenWord,
        matchedImageWords: acc.matchedImageWords,
        count: acc.count,
        occurrences: acc.occurrences,
        occurrencesTruncated: acc.count > acc.occurrences.length,
      }),
    )
    .sort(
      (a, b) =>
        b.count - a.count ||
        a.candidate.localeCompare(b.candidate) ||
        a.idiom.phrase.localeCompare(b.idiom.phrase),
    );
  const repeated = [...core.matches.values()].filter(
    (acc) => acc.count >= 2,
  ).length;
  return {
    wordCount: tokens.length,
    totalWordCount: core.totalWordCount,
    uniqueWordCount: new Set(tokens.map((t) => t.normalized)).size,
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
    idiomMatchCount: core.matchCount,
    idiomUniqueCount: core.matches.size,
    repeatedIdiomCount: repeated,
    hapaxIdiomCount: core.matches.size - repeated,
    densityPer1000Words:
      tokens.length > 0 ? (core.matchCount / tokens.length) * 1000 : null,
    markedTokenCount: core.markedTokenCount,
    markedTokenShare:
      tokens.length > 0 ? core.markedTokenCount / tokens.length : null,
    ambiguousMatchCount: [...core.matches.values()]
      .filter((acc) => acc.entry.ambiguous)
      .reduce((sum, acc) => sum + acc.count, 0),
    byTheme,
    byForm,
    byTransparency,
    byRegister,
    matches: matchesAll.slice(0, opts.maxResults),
    matchesTruncated: matchesAll.length > opts.maxResults,
    alteredEchoes: echoesAll.slice(0, opts.maxAlteredEchoes),
    alteredEchoTotal: echoesAll.length,
    alteredEchoesTruncated: echoesAll.length > opts.maxAlteredEchoes,
    summary: profileSummary(core),
    caveats: [...CAVEATS],
  };
}

// ---------------------------------------------------------------------------
// Single-phrase reading, search, and table browsing
// ---------------------------------------------------------------------------

export interface IdiomTermReading {
  /** Normalized input ("" when nothing word-like was given). */
  term: string;
  words: string[];
  /** Image (content) words in the term, in order. */
  imageWords: string[];
  /** Table entry when the exact term (or a variant form) is listed. */
  known: IdiomInfo | null;
  /** Surface form that matched, when it differs from the canonical. */
  matchedForm: string | null;
  /** Shape reading; candidate language only for unlisted phrases. */
  structuralReading: string;
  /**
   * Listed idioms sharing at least one image word with the term,
   * most shared words first, then A–Z (capped at 20).
   */
  related: IdiomInfo[];
  caveats: string[];
}

function structuralReading(words: string[]): string {
  if (words.length === 0) return "Nothing word-like to read.";
  if (words.length === 1) {
    return "A single word is not an idiom by itself; the related idioms below show the phrases its image appears in.";
  }
  const form = inferIdiomForm(words.join(" "));
  const label = FORM_INFO.get(form)?.label ?? form;
  return (
    `${label}-shaped and unlisted in this table. Absence is not ` +
    `evidence the phrase is novel or not an idiom elsewhere; ` +
    `varieties and communities keep idioms this table misses.`
  );
}

/**
 * Read one word or phrase against the table: exact listing (or
 * variant form) with its gloss, shape reading when unlisted, and
 * listed idioms sharing its image words.
 */
export function classifyIdiom(
  term: string,
  options: IdiomOptions = {},
): IdiomTermReading {
  const opts = resolveOptions(options);
  const normalized = normalizeIdiomTerm(term);
  const words = normalized ? normalized.split(" ") : [];
  const entry = normalized ? opts.byForm.get(normalized) : undefined;
  const imageWords = imageWordsOf(normalized);
  const related = opts.lexicon
    .filter((candidate) => candidate.phrase !== entry?.phrase)
    .map((candidate) => ({
      candidate,
      shared: candidate.imageWords.filter((w) => imageWords.includes(w))
        .length,
    }))
    .filter((r) => r.shared > 0)
    .sort(
      (a, b) =>
        b.shared - a.shared ||
        a.candidate.phrase.localeCompare(b.candidate.phrase),
    )
    .slice(0, Math.min(opts.maxResults, 20))
    .map((r) => idiomInfo(r.candidate));
  return {
    term: normalized,
    words,
    imageWords,
    known: entry ? idiomInfo(entry) : null,
    matchedForm: entry && entry.phrase !== normalized ? normalized : null,
    structuralReading: entry
      ? `${FORM_INFO.get(entry.form)?.label ?? entry.form} listed in the ` +
        `${entry.source === "caller" ? "caller's lexicon" : "built-in table"} ` +
        `under ${THEME_INFO.get(entry.theme)?.label.toLowerCase() ?? entry.theme}: ` +
        `${entry.meaning}.` +
        (entry.ambiguous
          ? " A literal reading is also possible; context decides."
          : "")
      : structuralReading(words),
    related,
    caveats: [...CAVEATS],
  };
}

export interface IdiomSearchResult {
  idiom: IdiomInfo;
  /** Where the query matched, in phrase / meaning / theme order. */
  matchedIn: ("phrase" | "meaning" | "theme")[];
}

/**
 * Search the table by phrase words, gloss words, or theme label.
 * Exact phrase matches come first, then phrase-word matches, then
 * theme, then gloss; ties break A–Z. This is a lookup aid, not a
 * relevance judgment about any passage.
 */
export function searchIdioms(
  query: string,
  options: IdiomOptions = {},
): IdiomSearchResult[] {
  const opts = resolveOptions(options);
  const normalized = normalizeIdiomTerm(query);
  if (!normalized) return [];
  const queryWords = normalized.split(" ");
  const scored: { result: IdiomSearchResult; score: number }[] = [];
  for (const entry of opts.lexicon) {
    const matchedIn: IdiomSearchResult["matchedIn"] = [];
    let score = 0;
    const phraseWords = entry.phrase.split(" ");
    const meaningWords = new Set(
      normalizeIdiomTerm(entry.meaning).split(" ").filter(Boolean),
    );
    const themeWords = new Set(
      normalizeIdiomTerm(
        `${entry.theme} ${THEME_INFO.get(entry.theme)?.label ?? ""}`,
      )
        .split(" ")
        .filter(Boolean),
    );
    if (entry.phrase === normalized) {
      score += 100;
      matchedIn.push("phrase");
    } else if (entry.phrase.includes(normalized)) {
      score += 50;
      matchedIn.push("phrase");
    } else {
      const phraseHits = queryWords.filter((w) =>
        phraseWords.includes(w),
      ).length;
      if (phraseHits > 0) {
        score += phraseHits * 10;
        matchedIn.push("phrase");
      }
    }
    if (queryWords.some((w) => themeWords.has(w))) {
      score += 5;
      matchedIn.push("theme");
    }
    const meaningHits = queryWords.filter((w) => meaningWords.has(w)).length;
    if (meaningHits > 0) {
      score += meaningHits * 3;
      matchedIn.push("meaning");
    }
    if (score > 0) {
      scored.push({ result: { idiom: idiomInfo(entry), matchedIn }, score });
    }
  }
  return scored
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.result.idiom.phrase.localeCompare(b.result.idiom.phrase),
    )
    .slice(0, opts.maxResults)
    .map((s) => s.result);
}

/**
 * Listed idioms whose phrase contains this exact word (image or
 * function word alike), A–Z, capped by maxResults. A word absent
 * from the table returns an empty list — unlisted, not unused.
 */
export function idiomsContaining(
  word: string,
  options: IdiomOptions = {},
): IdiomInfo[] {
  const opts = resolveOptions(options);
  const normalized = normalizeIdiomTerm(word);
  if (!normalized || normalized.includes(" ")) return [];
  return opts.lexicon
    .filter((entry) => entry.phrase.split(" ").includes(normalized))
    .sort((a, b) => a.phrase.localeCompare(b.phrase))
    .slice(0, opts.maxResults)
    .map(idiomInfo);
}

/**
 * Listed idioms in one image family, A–Z, capped by maxResults
 * (raise it to browse a whole family).
 */
export function idiomsByTheme(
  theme: IdiomTheme,
  options: IdiomOptions = {},
): IdiomInfo[] {
  const opts = resolveOptions(options);
  return opts.lexicon
    .filter((entry) => entry.theme === theme)
    .sort((a, b) => a.phrase.localeCompare(b.phrase))
    .slice(0, opts.maxResults)
    .map(idiomInfo);
}

// ---------------------------------------------------------------------------
// Comparing two passages / describing segments
// ---------------------------------------------------------------------------

export interface IdiomShared {
  phrase: string;
  meaning: string;
  theme: IdiomTheme;
  countA: number;
  countB: number;
}

export interface IdiomComparison {
  wordCountA: number;
  wordCountB: number;
  idiomMatchCountA: number;
  idiomMatchCountB: number;
  densityPer1000WordsA: number | null;
  densityPer1000WordsB: number | null;
  /** Idioms present in both, combined count desc then A–Z, capped. */
  shared: IdiomShared[];
  sharedCount: number;
  onlyACount: number;
  onlyBCount: number;
  /**
   * |shared| / |union| over distinct matched idioms, 0..1. A
   * description of overlap, not a similarity verdict: topic,
   * genre, speaker, and length all move it.
   */
  idiomJaccard: number | null;
  onlyAPhrases: string[];
  onlyBPhrases: string[];
  caveats: string[];
}

export function compareIdioms(
  textA: string,
  textB: string,
  options: IdiomOptions = {},
): IdiomComparison {
  const coreA = analyzeCore(textA, options);
  const coreB = analyzeCore(textB, options);
  const shared: IdiomShared[] = [];
  const onlyAPhrases: string[] = [];
  for (const [phrase, accA] of coreA.matches) {
    const accB = coreB.matches.get(phrase);
    if (!accB) {
      onlyAPhrases.push(phrase);
      continue;
    }
    shared.push({
      phrase,
      meaning: accA.entry.meaning,
      theme: accA.entry.theme,
      countA: accA.count,
      countB: accB.count,
    });
  }
  const onlyBPhrases = [...coreB.matches.keys()]
    .filter((phrase) => !coreA.matches.has(phrase))
    .sort();
  onlyAPhrases.sort();
  shared.sort(
    (a, b) =>
      b.countA + b.countB - (a.countA + a.countB) ||
      a.phrase.localeCompare(b.phrase),
  );
  const union = shared.length + onlyAPhrases.length + onlyBPhrases.length;
  const density = (core: CoreResult): number | null =>
    core.tokens.length > 0
      ? (core.matchCount / core.tokens.length) * 1000
      : null;
  return {
    wordCountA: coreA.tokens.length,
    wordCountB: coreB.tokens.length,
    idiomMatchCountA: coreA.matchCount,
    idiomMatchCountB: coreB.matchCount,
    densityPer1000WordsA: density(coreA),
    densityPer1000WordsB: density(coreB),
    shared: shared.slice(0, coreA.opts.maxResults),
    sharedCount: shared.length,
    onlyACount: onlyAPhrases.length,
    onlyBCount: onlyBPhrases.length,
    idiomJaccard: union > 0 ? shared.length / union : null,
    onlyAPhrases,
    onlyBPhrases,
    caveats: [...CAVEATS],
  };
}

export interface IdiomSegmentInput {
  label: string;
  text: string;
}

export interface IdiomSegmentProfile {
  label: string;
  wordCount: number;
  idiomMatchCount: number;
  idiomUniqueCount: number;
  densityPer1000Words: number | null;
  matches: IdiomMatch[];
}

export interface IdiomSharedAcrossSegments {
  phrase: string;
  meaning: string;
  theme: IdiomTheme;
  /** Labels of segments containing the idiom, in input order. */
  segmentLabels: string[];
  totalCount: number;
}

export interface IdiomSegmentsResult {
  segments: IdiomSegmentProfile[];
  /** Idioms appearing in at least two segments. */
  sharedAcrossSegments: IdiomSharedAcrossSegments[];
  caveats: string[];
}

/** Validate untrusted segment data; invalid entries are dropped. */
export function sanitizeIdiomSegments(
  raw: unknown,
): IdiomSegmentInput[] {
  if (!Array.isArray(raw)) return [];
  const segments: IdiomSegmentInput[] = [];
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
 * Describe idioms segment by segment (verse/chorus, scene/letter,
 * chapter/chapter) and name the idioms that recur across
 * segments — a refrain's connective tissue, or a character's
 * verbal habit, as the writer intends it.
 */
export function analyzeIdiomSegments(
  segments: readonly IdiomSegmentInput[],
  options: IdiomOptions = {},
): IdiomSegmentsResult {
  const clean = sanitizeIdiomSegments(segments);
  const cores = clean.map((segment) => analyzeCore(segment.text, options));
  const profiles = clean.map((segment, index) => {
    const profile = profileFromCore(cores[index]);
    return {
      label: segment.label,
      wordCount: profile.wordCount,
      idiomMatchCount: profile.idiomMatchCount,
      idiomUniqueCount: profile.idiomUniqueCount,
      densityPer1000Words: profile.densityPer1000Words,
      matches: profile.matches,
    };
  });
  const byPhrase = new Map<
    string,
    { entry: KnownIdiom; labels: string[]; totalCount: number }
  >();
  clean.forEach((segment, index) => {
    for (const [phrase, acc] of cores[index].matches) {
      let record = byPhrase.get(phrase);
      if (!record) {
        record = { entry: acc.entry, labels: [], totalCount: 0 };
        byPhrase.set(phrase, record);
      }
      record.labels.push(segment.label);
      record.totalCount += acc.count;
    }
  });
  const maxResults = cores[0]?.opts.maxResults ?? DEFAULT_MAX_RESULTS;
  const sharedAcrossSegments = [...byPhrase.entries()]
    .filter(([, record]) => record.labels.length >= 2)
    .map(([phrase, record]) => ({
      phrase,
      meaning: record.entry.meaning,
      theme: record.entry.theme,
      segmentLabels: record.labels,
      totalCount: record.totalCount,
    }))
    .sort(
      (a, b) =>
        b.segmentLabels.length - a.segmentLabels.length ||
        b.totalCount - a.totalCount ||
        a.phrase.localeCompare(b.phrase),
    )
    .slice(0, maxResults);
  return { segments: profiles, sharedAcrossSegments, caveats: [...CAVEATS] };
}
