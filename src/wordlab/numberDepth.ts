// VersoPad number-word depth (wave 28, lane 7) — descriptive
// number wording for the Word Lab. Original logic and authored
// tables; every gloss and note below is written for this module,
// and no dictionary text, dataset, or external asset is copied.
//
// What this module reads, descriptively:
//
//   - an authored catalog of number wording in five kinds —
//     cardinals (three, twenty, million), ordinals (third,
//     twentieth), fractions (half, quarter, the denominator
//     reading of third/fifth/…), multipliers (twice, double,
//     threefold), and collectives (pair, dozen, score, trio) —
//     each with a value or value range, a register note, and the
//     senses the same spelling can carry;
//   - the forms actually present in a passage, spelled phrases
//     included ("one hundred and five", "twenty-first",
//     "two thirds", "three times", "a dozen"), beside digit
//     forms (42, 1,000, 3.14, 50%, 3rd, 3/4, 2x, 3 million);
//   - digit-versus-spelled texture: the proportions each
//     notation holds, which magnitudes each notation carries,
//     whether one value appears in both dresses, hyphenated
//     beside spaced phrases, "one hundred and five" beside
//     "one hundred five", comma-grouped beside plain digits,
//     and numbers opening sentences in either dress;
//   - ranges and bounded quantities: 3–5, three to five,
//     between three and five, three or four, about forty,
//     at least seven, twenty or so — counted with their
//     connectors, direction, and span;
//   - ambiguity: one (count or pronoun), second (position, time
//     unit, endorsement), third (position or denominator),
//     quarter (part, coin, district), double / single / pair /
//     score / gross (number reading beside other work the same
//     spelling does), a four-digit string that may be a year,
//     a hyphen that may mark a range or a subtraction. Every
//     candidate stays open; nearby cue words and the shape of
//     the construction are counted as a lean, never a ruling,
//     unless the caller supplies their own knowledge.
//
// Descriptive, never prescriptive: a digit opening a sentence,
// a spelled-out million, a hyphenated twenty-one beside a
// spaced twenty one, and a range written with a hyphen are all
// textures this module can name and count. It produces no
// quality verdict and no suggested replacements; the wording
// generators (cardinalWording and friends) name how a value
// can be worded, not how a passage ought to word it.
//
// Honesty rules, mirroring abbreviationDepth.ts:
// - A spelling with a number reading is not proof the number
//   reading is the one at work ("score a goal", "a single
//   room", "one should ask"). Such occurrences are labelled
//   ambiguous candidates, counted apart from settled number
//   forms, and can be left out by the caller.
// - A value is claimed only where the construction settles it.
//   A standalone "third" carries candidate values (position 3,
//   part 1/3) rather than one asserted number; "hundreds" and
//   "dozens" carry a magnitude with no exact value at all.
// - Roman numerals are flagged only beside a heading word
//   (Chapter IV, Part II) and labelled candidates: capitals
//   alone cannot prove a numeral reading.
// - Percentages keep their unit: 50% is counted as fifty with
//   a percent unit, never silently folded into unitless counts
//   or value statistics.
// - Profiles state their shares and their small-sample status,
//   so four numbers are never dressed up as a style.
// - The caller's own number lexicon wins over the built-in
//   catalog form for form: a coined or house number word
//   (a fictional unit of count) is the writer's to tag, exactly
//   as in abbreviationDepth.ts.
//
// Scope: English number wording and digit forms. Indefinite
// quantifiers with no value in view (few, several, many) are
// out of scope and are not counted. Pure functions only: no
// storage, no DOM, no clock, no randomness.
// PRIVACY: same limit as codex.ts — callers must not compute or
// store number profiles for locked private documents.

import { clampLimit } from "./modes";

// ---------------------------------------------------------------------------
// Vocabulary of the model
// ---------------------------------------------------------------------------

/** Built-in tables are hand-authored guidance; usage moves. */
export const NUMBER_TABLES_VERSION = "number-depth-1";
export const NUMBER_TABLES_REVIEW_DUE = "2027-06-29";

/** The five kinds of number wording this module distinguishes. */
export type NumberKind =
  | "cardinal"
  | "ordinal"
  | "fraction"
  | "multiplier"
  | "collective";

export const NUMBER_KINDS: readonly NumberKind[] = [
  "cardinal", "ordinal", "fraction", "multiplier", "collective",
];

export interface NumberKindInfo {
  kind: NumberKind;
  label: string;
  description: string;
}

export const NUMBER_KIND_INFO: readonly NumberKindInfo[] = [
  { kind: "cardinal", label: "Cardinal", description: "Counting wording: zero, three, twenty-one, a million. It answers how many, and it builds by stacking scales — ones inside hundreds inside thousands." },
  { kind: "ordinal", label: "Ordinal", description: "Position wording: first, third, twenty-first, hundredth. It answers which one in a sequence, and most ordinals from third onward also serve as fraction denominators." },
  { kind: "fraction", label: "Fraction", description: "Part-of-a-whole wording: half, quarter, two thirds, three-quarters. A numerator counts the parts and a denominator names their size, so the wording carries two numbers at once." },
  { kind: "multiplier", label: "Multiplier", description: "Times-as-much wording: once, twice, double, threefold, three times. It scales another quantity rather than counting things directly." },
  { kind: "collective", label: "Collective", description: "Group-size wording: pair, trio, dozen, score, gross. One word carries a whole bundle, and several of these bundles belong to particular trades, games, or eras." },
];

/** How a number is dressed on the page. */
export type NumberRepresentation = "spelled" | "digit" | "mixed" | "roman";

export const NUMBER_REPRESENTATIONS: readonly NumberRepresentation[] = [
  "spelled", "digit", "mixed", "roman",
];

export interface NumberRepresentationInfo {
  representation: NumberRepresentation;
  label: string;
  description: string;
}

export const NUMBER_REPRESENTATION_INFO: readonly NumberRepresentationInfo[] = [
  { representation: "spelled", label: "Spelled out", description: "Letters carry the value: seven, forty-two, one hundred and five. The wording takes room on the line and reads at speaking pace." },
  { representation: "digit", label: "Digits", description: "Numerals carry the value: 7, 42, 1,000, 3.14. Compact and scannable, with comma grouping, decimals, and percent signs as further dress." },
  { representation: "mixed", label: "Mixed", description: "Digits and words share the work: 3 million, 3rd is digit dress with a letter suffix, 3 times pairs a numeral with a multiplier word." },
  { representation: "roman", label: "Roman candidate", description: "Capital-letter numerals beside a heading word: Chapter IV, Part II. Flagged as candidates here, since the same capitals do other work elsewhere." },
];

/** Finer surface dress, under the representation. */
export type NumberFormStyle =
  | "plain-word"
  | "hyphenated"
  | "spaced-phrase"
  | "plain-digits"
  | "comma-grouped"
  | "decimal"
  | "percent"
  | "slash-fraction"
  | "ordinal-suffix"
  | "multiplier-x"
  | "clock"
  | "roman";

export const NUMBER_FORM_STYLES: readonly NumberFormStyle[] = [
  "plain-word", "hyphenated", "spaced-phrase", "plain-digits",
  "comma-grouped", "decimal", "percent", "slash-fraction",
  "ordinal-suffix", "multiplier-x", "clock", "roman",
];

/** The size neighborhood a value sits in, for texture counts. */
export type MagnitudeBand =
  | "zero"
  | "below-one"
  | "one"
  | "two-to-nine"
  | "ten-to-nineteen"
  | "tens"
  | "hundreds"
  | "thousands"
  | "millions"
  | "billions-plus"
  | "unknown";

export const MAGNITUDE_BANDS: readonly MagnitudeBand[] = [
  "zero", "below-one", "one", "two-to-nine", "ten-to-nineteen",
  "tens", "hundreds", "thousands", "millions", "billions-plus",
  "unknown",
];

/**
 * The social weather a number word tends to travel in. A
 * register note describes where readers usually meet a form;
 * using it elsewhere is a choice with an effect.
 */
export type NumberRegister =
  | "neutral"
  | "everyday"
  | "formal"
  | "technical"
  | "literary"
  | "archaic";

export const NUMBER_REGISTERS: readonly NumberRegister[] = [
  "neutral", "everyday", "formal", "technical", "literary", "archaic",
];

export interface NumberRegisterInfo {
  register: NumberRegister;
  label: string;
  description: string;
}

export const NUMBER_REGISTER_INFO: readonly NumberRegisterInfo[] = [
  { register: "neutral", label: "Neutral", description: "At home in most written registers: three, first, half, million. The wording reads as plain information rather than voice." },
  { register: "everyday", label: "Everyday", description: "Shopping, cooking, and household counting: a dozen eggs, a pair of shoes, double the recipe. The bundle words of daily errands." },
  { register: "formal", label: "Formal", description: "Ceremony, law, and official sequence: the hundredth anniversary, a score of years in a proclamation. Spelled-out scale words often carry this flavor." },
  { register: "technical", label: "Technical", description: "Measurement and specification dress: decimals, percentages, threefold increases in a report. Digits and exact fractions do most of this work." },
  { register: "literary", label: "Literary", description: "Wording chosen for sound and sweep: a myriad of stars, thrice-told tales. The number is doing atmosphere work beside its counting work." },
  { register: "archaic", label: "Archaic", description: "Older counting dress: score for twenty, gross for a hundred and forty-four, four-and-twenty in rhyme. It marks a period voice on sight." },
];

/** How firmly a quantity is pinned by its neighbors. */
export type Exactness =
  | "exact-marked"
  | "approximate-marked"
  | "lower-bound"
  | "upper-bound"
  | "unmarked";

export const EXACTNESS_VALUES: readonly Exactness[] = [
  "exact-marked", "approximate-marked", "lower-bound",
  "upper-bound", "unmarked",
];

/** One reading a number spelling can carry. Several = ambiguous. */
export interface NumberSense {
  /** Stable id within the entry, e.g. "position", "time-unit". */
  id: string;
  label: string;
  /** What the reading points at, in this module's own words. */
  gloss: string;
  /**
   * Nearby words that tend to travel with this reading. Counted
   * as a lean in a passage, never as a ruling.
   */
  cues: readonly string[];
}

export interface NumberCatalogEntry {
  /** Stable id, e.g. "three", "third", "half", "dozen". */
  id: string;
  /** Canonical display form, e.g. "three", "baker's dozen". */
  display: string;
  /** Other surface spellings seen ("halves", "thirds", "doubled"). */
  variants: readonly string[];
  /** Kinds this spelling serves; the first is its primary kind. */
  kinds: readonly NumberKind[];
  /**
   * The value the spelling carries on its number reading, or
   * null where no exact value is in view ("hundreds", "dozens").
   * For ordinals this is the position; for denominator readings
   * the same number names the part size.
   */
  value: number | null;
  /** Human-readable value, e.g. "3", "position 3", "1/2", "x2". */
  valueLabel: string;
  register: NumberRegister;
  /** Every reading this spelling commonly carries. */
  senses: readonly NumberSense[];
  /** Register / usage note, in plain terms. Descriptive only. */
  note: string;
  /** Ambiguity note, when one spelling carries several readings. */
  ambiguityNote?: string;
}

/** The magnitude band a value falls in; null stays unknown. */
export function magnitudeBand(value: number | null): MagnitudeBand {
  if (value === null || !Number.isFinite(value)) return "unknown";
  const v = Math.abs(value);
  if (v === 0) return "zero";
  if (v < 1) return "below-one";
  if (v === 1) return "one";
  if (v < 10) return "two-to-nine";
  if (v < 20) return "ten-to-nineteen";
  if (v < 100) return "tens";
  if (v < 1000) return "hundreds";
  if (v < 1000000) return "thousands";
  if (v < 1000000000) return "millions";
  return "billions-plus";
}

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

// ---------------------------------------------------------------------------
// Authored word tables (the catalog is built from these)
// ---------------------------------------------------------------------------

const ONES: readonly (readonly [string, number])[] = [
  ["zero", 0], ["one", 1], ["two", 2], ["three", 3], ["four", 4],
  ["five", 5], ["six", 6], ["seven", 7], ["eight", 8], ["nine", 9],
  ["ten", 10], ["eleven", 11], ["twelve", 12], ["thirteen", 13],
  ["fourteen", 14], ["fifteen", 15], ["sixteen", 16],
  ["seventeen", 17], ["eighteen", 18], ["nineteen", 19],
];

const TENS: readonly (readonly [string, number])[] = [
  ["twenty", 20], ["thirty", 30], ["forty", 40], ["fifty", 50],
  ["sixty", 60], ["seventy", 70], ["eighty", 80], ["ninety", 90],
];

const SCALES: readonly (readonly [string, number])[] = [
  ["hundred", 100], ["thousand", 1000], ["million", 1000000],
  ["billion", 1000000000], ["trillion", 1000000000000],
  ["quadrillion", 1000000000000000],
];

const ORDINAL_ONES: readonly (readonly [string, number])[] = [
  ["first", 1], ["second", 2], ["third", 3], ["fourth", 4],
  ["fifth", 5], ["sixth", 6], ["seventh", 7], ["eighth", 8],
  ["ninth", 9], ["tenth", 10], ["eleventh", 11], ["twelfth", 12],
  ["thirteenth", 13], ["fourteenth", 14], ["fifteenth", 15],
  ["sixteenth", 16], ["seventeenth", 17], ["eighteenth", 18],
  ["nineteenth", 19],
];

const ORDINAL_TENS: readonly (readonly [string, number])[] = [
  ["twentieth", 20], ["thirtieth", 30], ["fortieth", 40],
  ["fiftieth", 50], ["sixtieth", 60], ["seventieth", 70],
  ["eightieth", 80], ["ninetieth", 90],
];

const ORDINAL_SCALES: readonly (readonly [string, number])[] = [
  ["hundredth", 100], ["thousandth", 1000], ["millionth", 1000000],
  ["billionth", 1000000000], ["trillionth", 1000000000000],
];

const CARDINAL_VALUE = new Map<string, number>([
  ...ONES, ...TENS, ...SCALES,
]);
const ORDINAL_VALUE = new Map<string, number>([
  ...ORDINAL_ONES, ...ORDINAL_TENS, ...ORDINAL_SCALES,
]);
const SCALE_VALUE = new Map<string, number>(SCALES);

/** Denominator word -> part size, for fraction phrases. */
const DENOMINATOR_VALUE = new Map<string, number>([
  ["half", 2], ["halves", 2], ["quarter", 4], ["quarters", 4],
  ...[...ORDINAL_VALUE.entries()]
    .filter(([, v]) => v >= 3)
    .flatMap(([word, v]): [string, number][] => [[word, v], [`${word}s`, v]]),
]);

function sense(
  id: string, label: string, gloss: string, cues: readonly string[] = [],
): NumberSense {
  return { id, label, gloss, cues };
}

const COUNT_SENSE = (valueLabel: string) =>
  sense("count", "count", `the quantity ${valueLabel}, answering how many`);
const POSITION_SENSE = (value: number) =>
  sense("position", "position",
    `the place numbered ${value} in a sequence`,
    ["place", "chapter", "part", "round", "attempt", "time", "door",
     "floor", "grade", "prize", "finished", "came"]);
const DENOMINATOR_SENSE = (value: number) =>
  sense("denominator", "fraction denominator",
    `one of ${value} equal parts of a whole`,
    ["of", "part", "parts", "whole", "remaining", "left", "share"]);

/** Custom senses for spellings whose readings pull apart. */
const CUSTOM_SENSES: Record<string, readonly NumberSense[]> = {
  one: [
    sense("count", "count", "the quantity 1, a single item counted",
      ["day", "more", "last", "single", "each", "per"]),
    sense("pronoun", "indefinite pronoun",
      "a person in general, as in one should ask; no item is counted",
      ["should", "would", "could", "must", "never", "always", "wonders"]),
    sense("the-one", "the particular one",
      "the specific item already in view, as in the red one",
      ["the", "this", "that", "red", "other", "another"]),
  ],
  first: [
    POSITION_SENSE(1),
    sense("before-others", "before anything else",
      "earlier than the rest, as in first, wash your hands; sequence without a counted set",
      ["then", "before", "wash", "look", "check", "let"]),
  ],
  second: [
    POSITION_SENSE(2),
    sense("time-unit", "unit of time",
      "a sixtieth of a minute; a duration, not a position",
      ["wait", "minute", "moment", "per", "every", "few", "split"]),
    sense("endorse", "endorse a motion",
      "to support a proposal formally, as in second the motion",
      ["motion", "proposal", "that", "nominate"]),
  ],
  half: [
    sense("fraction", "fraction", "one of two equal parts of a whole",
      ["of", "remaining", "left", "whole", "hour", "day", "way"]),
    sense("portion", "portion",
      "one side or share of a thing, exact size not in view",
      ["other", "bottom", "top", "first", "second", "better"]),
  ],
  quarter: [
    sense("fraction", "fraction", "one of four equal parts of a whole",
      ["of", "remaining", "hour", "past", "to"]),
    sense("coin", "coin", "a twenty-five-cent coin in United States money",
      ["coin", "cents", "change", "pocket", "dollar", "meter"]),
    sense("district", "district",
      "a neighborhood or district of a town, as in the French Quarter",
      ["french", "district", "town", "city", "streets"]),
    sense("mercy", "mercy", "leniency shown to an opponent, as in no quarter given",
      ["no", "given", "asked", "mercy", "enemy"]),
  ],
  single: [
    sense("multiplier", "onefold", "one of a kind, a lone item or unit",
      ["room", "bed", "ticket", "file", "line", "copy"]),
    sense("unmarried", "unmarried",
      "not married or not in a relationship; a life circumstance",
      ["married", "dating", "life", "mother", "father", "parent"]),
    sense("recording", "music release",
      "a song released on its own, apart from an album",
      ["song", "album", "released", "track", "hit", "new"]),
  ],
  double: [
    sense("multiplier", "twice as much", "two times the amount or size",
      ["the", "amount", "size", "dose", "price", "bed", "doors"]),
    sense("lookalike", "lookalike",
      "a person who resembles another closely",
      ["looked", "saw", "her", "his", "exact", "spitting"]),
    sense("verb", "verb uses",
      "to fold over, to serve as a second thing, or to return along a path",
      ["back", "over", "as", "down", "up"]),
  ],
  pair: [
    sense("collective", "group of two", "two matching or joined items counted together",
      ["of", "shoes", "gloves", "socks", "eyes", "hands", "scissors"]),
    sense("verb", "match together",
      "to put two things together, as in pair the wines with courses",
      ["with", "together", "up", "off"]),
  ],
  score: [
    sense("collective", "group of twenty",
      "twenty counted together, the older bundle in four score and seven",
      ["years", "ago", "four", "seven", "of"]),
    sense("points", "game points",
      "the points tally in a game or test",
      ["final", "game", "points", "tied", "high", "test"]),
    sense("verb", "verb uses",
      "to earn points, to cut a shallow line, or to write music out",
      ["goal", "point", "line", "music", "film"]),
  ],
  gross: [
    sense("collective", "group of 144",
      "twelve dozen counted together, a wholesaler's bundle",
      ["dozen", "eggs", "boxes", "wholesale", "ordered"]),
    sense("before-deductions", "before deductions",
      "a total before anything is taken away, as in gross pay",
      ["pay", "income", "profit", "revenue", "weight"]),
    sense("disgusting", "disgusting",
      "revolting or coarse, the playground sense of the word",
      ["ew", "smell", "that", "so", "really"]),
  ],
  once: [
    sense("multiplier", "one time", "on one occasion, a single happening",
      ["only", "just", "twice", "again", "more"]),
    sense("formerly", "formerly",
      "at some earlier time, as in once there was a mill here",
      ["there", "was", "upon", "long", "ago"]),
  ],
  dozen: [
    sense("collective", "group of twelve", "twelve counted together",
      ["eggs", "roses", "donuts", "of", "half", "baker"]),
    sense("rough-amount", "rough amount",
      "about twelve, the exact count not in view, as in a dozen reasons",
      ["reasons", "times", "ways", "questions", "things"]),
  ],
  myriad: [
    sense("collective", "ten thousand",
      "the older exact count of ten thousand",
      ["of", "stars", "ways"]),
    sense("countless", "countless",
      "a great many, the exact count far out of view",
      ["stars", "ways", "reasons", "colors", "details"]),
  ],
  century: [
    sense("collective", "hundred years", "a span of one hundred years",
      ["ago", "last", "nineteenth", "twentieth", "turn", "of"]),
    sense("hundred-runs", "hundred runs",
      "a hundred runs by one batter in cricket",
      ["scored", "runs", "cricket", "innings", "bat"]),
  ],
  trio: [
    sense("collective", "group of three", "three counted together",
      ["of", "friends", "sisters", "brothers"]),
    sense("music-group", "music group",
      "three musicians performing together, or music written for three",
      ["jazz", "piano", "played", "string", "musicians"]),
  ],
  quartet: [
    sense("collective", "group of four", "four counted together",
      ["of", "friends", "singers"]),
    sense("music-group", "music group",
      "four musicians performing together, or music written for four",
      ["string", "jazz", "played", "musicians", "barbershop"]),
  ],
};

const CUSTOM_NOTES: Record<string, string> = {
  zero: "The count of nothing, and a starting point on scales; spelled zero reads deliberate beside the digit 0, and the word also does duty as a verb and a temperature.",
  one: "The smallest whole count and the busiest spelling in this catalog: a count, a general person, and the particular item in view all share three letters.",
  two: "A plain count whose neighbors to and too share its sound; on the page the spelling keeps the three apart without any help from context.",
  dozen: "Twelve as one bundle, the baker's and egg-seller's unit; it also drifts into a rough amount when the exact count is not the point of the sentence.",
  score: "Twenty as one bundle, kept alive by famous speeches and old rhymes; the same spelling keeps the points in games and cuts lines in kitchens.",
  gross: "Twelve dozen as one bundle, a wholesaler's count; the same spelling names totals before deductions and, in the schoolyard, anything revolting.",
  half: "One of two equal parts, the fraction English reaches for first; it also names a side or share whose exact size stays out of view.",
  quarter: "One of four equal parts, and also a coin, a town district, and the mercy a beaten opponent might ask for; the neighborhood words carry the reading.",
  second: "Position two, a unit of time, and the formal backing of a motion share one spelling; a following noun usually settles which room the word is in.",
  first: "Position one, and also the sequencing word that opens instructions and lists; the comma after it often marks the sequencing use.",
  hundred: "The first scale word, stacking ones and tens inside it; with an article it counts alone, as in a hundred years, and plural hundreds drifts toward a vague large amount.",
  thousand: "The scale where digit dress usually takes over in reports, while spelled thousand keeps a narrative pace; thousands in the plural is a magnitude, not a count.",
  million: "A scale word at home in both dresses: 3 million mixes digit and word, a million spells the whole quantity out, and millions names a crowd with no count in view.",
  billion: "A scale whose size settled only in the twentieth century in British use; in current writing it names a thousand million on both sides of the Atlantic.",
  twice: "Two times in one word, the everyday multiplier; it pairs with once in counting occasions and with as in comparisons of size.",
  thrice: "Three times in one word, now a period flavor beside the plainer three times; its presence marks a voice reaching for older dress.",
  pair: "Two matching items counted as one bundle — shoes, gloves, scissors; the same spelling is the verb for putting two things together.",
  myriad: "Ten thousand in its older exact sense, and a countless many in its living one; the sweep of the word is usually the point.",
  century: "A hundred years as one span, the historian's bundle; in cricket the same word counts a hundred runs by one batter.",
  decade: "Ten years as one span, the bundle decades are argued about in; it needs a following of or a named era to pin which ten years are meant.",
  millennium: "A thousand years as one span, a word that carries ceremony and calendar talk; its plural millennia keeps the Latin dress.",
};

interface EntrySpec {
  display: string;
  kinds: readonly NumberKind[];
  value: number | null;
  valueLabel: string;
  register?: NumberRegister;
  variants?: readonly string[];
  senses?: readonly NumberSense[];
  note: string;
  ambiguityNote?: string;
}

function entry(spec: EntrySpec): NumberCatalogEntry {
  const senses = spec.senses ?? CUSTOM_SENSES[spec.display] ?? [
    spec.kinds[0] === "ordinal"
      ? POSITION_SENSE(spec.value ?? 0)
      : spec.kinds[0] === "fraction"
        ? sense("fraction", "fraction", `the part ${spec.valueLabel} of a whole`,
            ["of", "remaining", "left", "whole"])
        : spec.kinds[0] === "multiplier"
          ? sense("multiplier", "times as much",
              `${spec.valueLabel} the amount or size`,
              ["the", "amount", "size", "as"])
          : spec.kinds[0] === "collective"
            ? sense("collective", "group size",
                `${spec.valueLabel} counted together as one bundle`,
                ["of"])
            : COUNT_SENSE(spec.valueLabel),
  ];
  return {
    id: slug(spec.display),
    display: spec.display,
    variants: spec.variants ?? [],
    kinds: spec.kinds,
    value: spec.value,
    valueLabel: spec.valueLabel,
    register: spec.register ?? "neutral",
    senses,
    note: spec.note,
    ...(spec.ambiguityNote
      ? { ambiguityNote: spec.ambiguityNote }
      : senses.length > 1
        ? {
            ambiguityNote:
              `One spelling, ${senses.length} readings: ` +
              `${senses.map((s) => s.label).join(", ")}. ` +
              "Nearby words lean the reading; the candidates stay open in the counts.",
          }
        : {}),
  };
}

function buildCatalog(): NumberCatalogEntry[] {
  const out: NumberCatalogEntry[] = [];

  for (const [word, value] of [...ONES, ...TENS]) {
    out.push(entry({
      display: word, kinds: ["cardinal"], value, valueLabel: String(value),
      note: CUSTOM_NOTES[word] ??
        `The count ${value} in spelled dress; it stacks inside larger phrases (a hundred and ${word === "zero" ? "more" : word}) and stands alone before a counted noun.`,
    }));
  }
  for (const [word, value] of SCALES) {
    out.push(entry({
      display: word, kinds: ["cardinal"], value,
      valueLabel: value.toLocaleString("en-US"),
      note: CUSTOM_NOTES[word] ??
        `A scale word counting in ${word}s; it multiplies the number before it and, with an article, can carry the whole quantity alone.`,
    }));
  }
  // Vague plural magnitudes: a size neighborhood, no exact count.
  for (const [word, base] of [
    ["hundreds", "hundred"], ["thousands", "thousand"],
    ["millions", "million"], ["billions", "billion"],
    ["dozens", "dozen"], ["scores", "score"],
  ] as const) {
    out.push(entry({
      display: word,
      kinds: [base === "dozen" || base === "score" ? "collective" : "cardinal"],
      value: null, valueLabel: `an uncounted number of ${base}s`,
      register: "everyday",
      senses: [sense("vague-magnitude", "vague magnitude",
        `a large amount in the ${base}s neighborhood, exact count not in view`,
        ["of", "people", "years", "times", "came", "gathered"])],
      note: `The plural of ${base} with no count attached: it places a quantity in a size neighborhood and leaves the exact figure out of the sentence.`,
    }));
  }

  for (const [word, value] of [...ORDINAL_ONES, ...ORDINAL_TENS, ...ORDINAL_SCALES]) {
    const denominator = value >= 3;
    out.push(entry({
      display: word,
      kinds: denominator ? ["ordinal", "fraction"] : ["ordinal"],
      value,
      valueLabel: denominator
        ? `position ${value}, or one of ${value} parts`
        : `position ${value}`,
      variants: denominator ? [`${word}s`] : [],
      senses: CUSTOM_SENSES[word] ?? (denominator
        ? [POSITION_SENSE(value), DENOMINATOR_SENSE(value)]
        : undefined),
      note: CUSTOM_NOTES[word] ??
        (denominator
          ? `Position ${value} in a sequence, and the same spelling names the part size in a fraction: a ${word} of the whole, two ${word}s counted together.`
          : `Position ${value} in a sequence; the opening positions carry the ceremony of podiums, chapters, and anniversaries.`),
    }));
  }

  out.push(entry({
    display: "half", kinds: ["fraction"], value: 0.5, valueLabel: "1/2",
    variants: ["halves", "halved"],
    note: CUSTOM_NOTES.half,
  }));
  out.push(entry({
    display: "quarter", kinds: ["fraction"], value: 0.25, valueLabel: "1/4",
    variants: ["quarters", "quartered"],
    note: CUSTOM_NOTES.quarter,
  }));

  const multipliers: readonly (readonly [string, number, NumberRegister, readonly string[]])[] = [
    ["once", 1, "everyday", []],
    ["twice", 2, "everyday", []],
    ["thrice", 3, "archaic", []],
    ["single", 1, "everyday", ["singles"]],
    ["double", 2, "everyday", ["doubled", "doubles", "doubling"]],
    ["triple", 3, "everyday", ["tripled", "triples", "tripling"]],
    ["quadruple", 4, "formal", ["quadrupled", "quadruples"]],
    ["quintuple", 5, "formal", ["quintupled"]],
    ["sextuple", 6, "formal", ["sextupled"]],
    ["septuple", 7, "formal", ["septupled"]],
    ["octuple", 8, "formal", ["octupled"]],
    ["nonuple", 9, "formal", []],
    ["decuple", 10, "formal", []],
    ["twofold", 2, "formal", ["2-fold"]],
    ["threefold", 3, "formal", ["3-fold"]],
    ["fourfold", 4, "formal", ["4-fold"]],
    ["fivefold", 5, "formal", ["5-fold"]],
    ["tenfold", 10, "formal", ["10-fold"]],
    ["hundredfold", 100, "literary", ["100-fold"]],
    ["thousandfold", 1000, "literary", ["1000-fold"]],
  ];
  for (const [word, value, register, variants] of multipliers) {
    out.push(entry({
      display: word, kinds: ["multiplier"], value,
      valueLabel: `x${value}`, register, variants,
      note: CUSTOM_NOTES[word] ??
        (word.endsWith("fold")
          ? `A ${value}-times scaling in one formal word; reports and proclamations favor the -fold dress beside the plainer ${value} times.`
          : `A ${value}-times scaling in one word; it can size a quantity, name a set of ${value} matching parts, or verb its way through a sentence.`),
    }));
  }

  const collectives: readonly (readonly [string, number, NumberRegister, readonly string[]])[] = [
    ["pair", 2, "everyday", ["pairs", "paired"]],
    ["trio", 3, "everyday", ["trios"]],
    ["quartet", 4, "everyday", ["quartets"]],
    ["quintet", 5, "formal", ["quintets"]],
    ["sextet", 6, "formal", ["sextets"]],
    ["septet", 7, "formal", ["septets"]],
    ["octet", 8, "formal", ["octets"]],
    ["dozen", 12, "everyday", []],
    ["baker's dozen", 13, "everyday", ["bakers dozen"]],
    ["score", 20, "archaic", []],
    ["gross", 144, "archaic", []],
    ["myriad", 10000, "literary", ["myriads"]],
    ["decade", 10, "neutral", ["decades"]],
    ["century", 100, "neutral", ["centuries"]],
    ["millennium", 1000, "formal", ["millennia", "millenniums"]],
  ];
  for (const [word, value, register, variants] of collectives) {
    out.push(entry({
      display: word,
      kinds: word === "score" || word === "gross"
        ? ["collective", "cardinal"]
        : ["collective"],
      value, valueLabel: String(value), register, variants,
      note: CUSTOM_NOTES[word] ??
        (word === "baker's dozen"
          ? "Thirteen counted as a dozen with one extra, the baker's old insurance against a short measure; the phrase carries its trade history with it."
          : `${value} counted together as one bundle; the single word holds the group so the sentence can treat it as one thing.`),
    }));
  }

  return out;
}

/** The authored catalog of number wording. */
export const NUMBER_CATALOG: readonly NumberCatalogEntry[] = buildCatalog();

// ---------------------------------------------------------------------------
// Catalog access
// ---------------------------------------------------------------------------

/** Lowercase, unify apostrophes and hyphens: "Baker's-Dozen" -> "baker's dozen". */
export function normalizeNumberForm(raw: string): string {
  return raw.trim().toLowerCase().replace(/[’]/g, "'")
    .replace(/[-_]+/g, " ").replace(/\s+/g, " ");
}

const CATALOG_BY_KEY = new Map<string, NumberCatalogEntry>();
for (const item of NUMBER_CATALOG) {
  for (const form of [item.display, ...item.variants]) {
    const key = normalizeNumberForm(form);
    if (!CATALOG_BY_KEY.has(key)) CATALOG_BY_KEY.set(key, item);
  }
}

/**
 * Catalog entry for a single catalogued spelling, or null.
 * Phrases ("twenty-one", "two thirds") are read by
 * findNumberForms / parseNumberSurface, not by this lookup.
 */
export function numberCatalogEntry(
  form: string,
): NumberCatalogEntry | null {
  const key = normalizeNumberForm(form);
  if (!key) return null;
  return CATALOG_BY_KEY.get(key) ?? null;
}

export function numbersByKind(kind: NumberKind): NumberCatalogEntry[] {
  return NUMBER_CATALOG.filter((item) => item.kinds.includes(kind));
}

export function numbersByRegister(
  register: NumberRegister,
): NumberCatalogEntry[] {
  return NUMBER_CATALOG.filter((item) => item.register === register);
}

/** Entries carrying more than one reading candidate. */
export function ambiguousNumbers(): NumberCatalogEntry[] {
  return NUMBER_CATALOG.filter((item) => item.senses.length > 1);
}

/** Entries whose value sits in one magnitude band. */
export function numbersInMagnitude(
  band: MagnitudeBand,
): NumberCatalogEntry[] {
  return NUMBER_CATALOG.filter((item) => magnitudeBand(item.value) === band);
}

// ---------------------------------------------------------------------------
// Wording generators: how a value can be worded (never a ruling)
// ---------------------------------------------------------------------------

const SMALL_WORDS = ONES.map(([word]) => word);
const TENS_WORDS = new Map(TENS.map(([word, v]) => [v, word]));
const SCALE_WORDS_DESC: readonly (readonly [number, string])[] = [
  [1000000000000000, "quadrillion"], [1000000000000, "trillion"],
  [1000000000, "billion"], [1000000, "million"], [1000, "thousand"],
];

function cardinalUnder1000(n: number, andStyle: boolean): string {
  const parts: string[] = [];
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  if (hundreds > 0) parts.push(`${SMALL_WORDS[hundreds]} hundred`);
  if (rest > 0) {
    if (hundreds > 0 && andStyle) parts.push("and");
    if (rest < 20) parts.push(SMALL_WORDS[rest]);
    else {
      const tens = Math.floor(rest / 10) * 10;
      const ones = rest % 10;
      parts.push(ones > 0
        ? `${TENS_WORDS.get(tens)}-${SMALL_WORDS[ones]}`
        : `${TENS_WORDS.get(tens)}`);
    }
  }
  return parts.join(" ");
}

/**
 * Spelled cardinal wording for an integer: 105 -> "one hundred
 * five", or "one hundred and five" with andStyle. Returns null
 * outside the catalogued scales (beyond the quadrillions) and
 * for non-integers. Naming a wording is description, not advice
 * about which dress a passage takes.
 */
export function cardinalWording(
  value: number,
  options: { andStyle?: boolean } = {},
): string | null {
  if (!Number.isInteger(value) || Math.abs(value) >= 1e18) return null;
  if (value < 0) {
    const rest = cardinalWording(-value, options);
    return rest === null ? null : `negative ${rest}`;
  }
  if (value === 0) return "zero";
  const andStyle = options.andStyle === true;
  const parts: string[] = [];
  let rest = value;
  for (const [scale, word] of SCALE_WORDS_DESC) {
    if (rest >= scale) {
      const chunk = Math.floor(rest / scale);
      parts.push(`${cardinalUnder1000(chunk, andStyle)} ${word}`);
      rest -= chunk * scale;
    }
  }
  if (rest > 0) {
    if (parts.length > 0 && andStyle && rest < 100) parts.push("and");
    parts.push(cardinalUnder1000(rest, andStyle));
  }
  return parts.join(" ");
}

const ORDINAL_LAST_WORD: Record<string, string> = {
  one: "first", two: "second", three: "third", five: "fifth",
  eight: "eighth", nine: "ninth", twelve: "twelfth",
  twenty: "twentieth", thirty: "thirtieth", forty: "fortieth",
  fifty: "fiftieth", sixty: "sixtieth", seventy: "seventieth",
  eighty: "eightieth", ninety: "ninetieth",
};

/** Spelled ordinal wording: 21 -> "twenty-first", 100 -> "one hundredth". */
export function ordinalWording(
  value: number,
  options: { andStyle?: boolean } = {},
): string | null {
  if (!Number.isInteger(value) || value <= 0) return null;
  const cardinal = cardinalWording(value, options);
  if (cardinal === null) return null;
  const match = cardinal.match(/^(.*?)([a-z]+)$/);
  if (!match) return null;
  const [, head, last] = match;
  const ordinalLast = ORDINAL_LAST_WORD[last] ?? `${last}th`;
  return `${head}${ordinalLast}`;
}

/**
 * Spelled fraction wording: (1, 2) -> "one half", (2, 3) ->
 * "two thirds", (3, 4) -> "three quarters". Improper fractions
 * keep their shape: (5, 2) -> "five halves".
 */
export function fractionWording(
  numerator: number,
  denominator: number,
): string | null {
  if (!Number.isInteger(numerator) || !Number.isInteger(denominator)) {
    return null;
  }
  if (numerator < 0 || denominator < 2) return null;
  if (numerator === 0) return "zero";
  const top = cardinalWording(numerator);
  if (top === null) return null;
  let bottom: string | null;
  if (denominator === 2) bottom = numerator === 1 ? "half" : "halves";
  else if (denominator === 4) bottom = numerator === 1 ? "quarter" : "quarters";
  else {
    const ordinal = ordinalWording(denominator);
    bottom = ordinal === null
      ? null
      : numerator === 1 ? ordinal : `${ordinal}s`;
  }
  return bottom === null ? null : `${top} ${bottom}`;
}

// ---------------------------------------------------------------------------
// Surface classification
// ---------------------------------------------------------------------------

export interface NumberSurface {
  surface: string;
  normalized: string;
  representation: NumberRepresentation;
  formStyle: NumberFormStyle;
  /** Letter/digit pieces in the surface ("twenty-one" -> 2). */
  pieceCount: number;
  hasCommaGrouping: boolean;
  hasDecimalPoint: boolean;
  isPercent: boolean;
  isHyphenated: boolean;
}

const DIGIT_SURFACE = /^\d[\d,]*(?:\.\d+)?(?:\/\d+)?(?:st|nd|rd|th)?(?:%|\+|[x×]|-fold)?$/i;
const CLOCK_SURFACE = /^\d{1,2}:\d{2}(?::\d{2})?$/;
const ROMAN_SURFACE = /^(?=[MDCLXVI]+$)M{0,4}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/;

/** Classify how a number surface is dressed, without valuing it. */
export function classifyNumberSurface(surface: string): NumberSurface {
  const trimmed = surface.trim();
  const pieces = trimmed.split(/[\s-]+/).filter(Boolean);
  const base = {
    surface: trimmed,
    normalized: normalizeNumberForm(trimmed),
    pieceCount: pieces.length,
    hasCommaGrouping: /\d,\d/.test(trimmed),
    hasDecimalPoint: /\d\.\d/.test(trimmed),
    isPercent: trimmed.endsWith("%"),
    isHyphenated: /[a-z0-9]-[a-z0-9]/i.test(trimmed),
  };
  if (CLOCK_SURFACE.test(trimmed)) {
    return { ...base, representation: "digit", formStyle: "clock" };
  }
  if (DIGIT_SURFACE.test(trimmed)) {
    const formStyle: NumberFormStyle = trimmed.endsWith("%")
      ? "percent"
      : trimmed.includes("/")
        ? "slash-fraction"
        : /(?:st|nd|rd|th)$/i.test(trimmed)
          ? "ordinal-suffix"
          : /(?:[x×]|-fold)$/i.test(trimmed)
            ? "multiplier-x"
            : base.hasDecimalPoint
              ? "decimal"
              : base.hasCommaGrouping
                ? "comma-grouped"
                : "plain-digits";
    return {
      ...base,
      representation: formStyle === "multiplier-x" ? "mixed" : "digit",
      formStyle,
    };
  }
  if (/^\d/.test(trimmed) && /[a-z]/i.test(trimmed)) {
    return { ...base, representation: "mixed", formStyle: "spaced-phrase" };
  }
  if (pieces.length === 1 && ROMAN_SURFACE.test(trimmed) &&
      trimmed === trimmed.toUpperCase() && !numberCatalogEntry(trimmed)) {
    return { ...base, representation: "roman", formStyle: "roman" };
  }
  return {
    ...base,
    representation: "spelled",
    formStyle: pieces.length <= 1
      ? "plain-word"
      : base.isHyphenated && !/\s/.test(trimmed)
        ? "hyphenated"
        : "spaced-phrase",
  };
}

/** Value of a roman numeral string, or null when malformed. */
export function romanNumeralValue(surface: string): number | null {
  const text = surface.trim().toUpperCase();
  if (!text || !ROMAN_SURFACE.test(text)) return null;
  const values: Record<string, number> = {
    I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000,
  };
  let total = 0;
  for (let i = 0; i < text.length; i += 1) {
    const current = values[text[i]];
    const next = values[text[i + 1]] ?? 0;
    total += current < next ? -current : current;
  }
  return total > 0 ? total : null;
}

// ---------------------------------------------------------------------------
// Caller lexicon: the writer's own number words win
// ---------------------------------------------------------------------------

export interface NumberLexiconEntry {
  /** Surface form as the writer writes it, e.g. "mooncount". */
  form: string;
  kind: NumberKind;
  /** The value the writer tags it with, or null for magnitude only. */
  value: number | null;
  register: NumberRegister;
  /** The writer's own note about the form. */
  note?: string;
}

const LEXICON_KINDS = new Set<string>(NUMBER_KINDS);
const LEXICON_REGISTERS = new Set<string>(NUMBER_REGISTERS);

/**
 * Validate untrusted caller-lexicon data (saved JSON, imports).
 * Malformed rows are dropped, never repaired into guesses;
 * duplicate forms keep the first row, as the writer listed them.
 */
export function sanitizeNumberLexicon(raw: unknown): NumberLexiconEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: NumberLexiconEntry[] = [];
  for (const row of raw) {
    if (typeof row !== "object" || row === null) continue;
    const r = row as Record<string, unknown>;
    const form = typeof r.form === "string" ? r.form.trim() : "";
    if (!form || form.length > 40) continue;
    const key = normalizeNumberForm(form);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push({
      form,
      kind: LEXICON_KINDS.has(r.kind as string)
        ? (r.kind as NumberKind)
        : "cardinal",
      value: typeof r.value === "number" && Number.isFinite(r.value)
        ? r.value
        : null,
      register: LEXICON_REGISTERS.has(r.register as string)
        ? (r.register as NumberRegister)
        : "neutral",
      ...(typeof r.note === "string" && r.note.trim()
        ? { note: r.note.trim().slice(0, 240) }
        : {}),
    });
    if (out.length >= 500) break;
  }
  return out;
}

export interface NumberOptions {
  /** The writer's own number words; they win over the catalog. */
  lexicon?: readonly NumberLexiconEntry[];
  /**
   * Caller knowledge resolving an ambiguous spelling in this
   * text: normalized form -> sense id or sense label. A lean
   * the caller asserts, recorded as theirs.
   */
  knownSenses?: Readonly<Record<string, string>>;
  /** Include roman-numeral candidates (default true). */
  includeCandidates?: boolean;
  /**
   * Include ambiguous candidates whose number reading is one
   * of several ("score a goal", "one should ask"). Default
   * true, counted apart; false leaves only settled forms and
   * ambiguous forms whose construction settles the reading.
   */
  includeAmbiguousCandidates?: boolean;
}

// ---------------------------------------------------------------------------
// Tokenizing a passage
// ---------------------------------------------------------------------------

export interface NumberToken {
  text: string;
  normalized: string;
  start: number;
  end: number;
  lineIndex: number;
  sentenceIndex: number;
  sentenceInitial: boolean;
  isDigitForm: boolean;
}

/**
 * Word and digit tokens with offsets. Digit dress stays whole
 * (1,000 / 3.14 / 50% / 3rd / 3/4 / 2x / 3-fold / 12:30) and
 * hyphenated words stay whole (twenty-one, first-place), because
 * the punctuation is the evidence. Sentence indexes are a
 * reading aid read off terminal punctuation in the gaps.
 */
export function tokenizeNumberText(text: string): NumberToken[] {
  const tokens: NumberToken[] = [];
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
    /\d{1,2}:\d{2}(?::\d{2})?|\d{1,3}(?:,\d{3})+(?:\.\d+)?(?:%|\+)?|\d+(?:\.\d+)?(?:\/\d+)?(?:st|nd|rd|th)?(?:%|\+|[x×]|-fold)?|[A-Za-z]+(?:[-'’][A-Za-z]+)*/g;
  let match: RegExpExecArray | null;
  let sentenceIndex = 0;
  let previousEnd = 0;
  while ((match = pattern.exec(text)) !== null) {
    const gap = text.slice(previousEnd, match.index);
    const sentenceInitial = tokens.length === 0 ||
      /[.!?]["'’”)\]]*\s/.test(gap) || /\n\s*\n/.test(gap);
    if (tokens.length > 0 && sentenceInitial) sentenceIndex += 1;
    tokens.push({
      text: match[0],
      normalized: normalizeNumberForm(match[0]),
      start: match.index,
      end: match.index + match[0].length,
      lineIndex: lineOf(match.index),
      sentenceIndex,
      sentenceInitial,
      isDigitForm: /^\d/.test(match[0]),
    });
    previousEnd = match.index + match[0].length;
  }
  return tokens;
}

/** One word inside a token: hyphenated pieces keep their offsets. */
interface WordPiece {
  word: string;
  tokenIndex: number;
  start: number;
  end: number;
}

function wordPieces(tokens: NumberToken[]): WordPiece[] {
  const pieces: WordPiece[] = [];
  tokens.forEach((token, tokenIndex) => {
    if (token.isDigitForm) return;
    let cursor = 0;
    for (const part of token.text.split("-")) {
      const at = token.text.indexOf(part, cursor);
      pieces.push({
        word: normalizeNumberForm(part),
        tokenIndex,
        start: token.start + at,
        end: token.start + at + part.length,
      });
      cursor = at + part.length + 1;
    }
  });
  return pieces;
}

// ---------------------------------------------------------------------------
// Occurrences in a passage
// ---------------------------------------------------------------------------

export interface NumberLean {
  /** Sense id the evidence leans toward, or null when open. */
  leaningSenseId: string | null;
  source: "caller-knowledge" | "construction" | "cue-words" | "open";
  /** Cue words counted near the form, per sense id. */
  cueCounts: Readonly<Record<string, number>>;
}

export type ValueCertainty = "settled" | "candidate" | "none";

export interface NumberOccurrence {
  surface: string;
  normalized: string;
  display: string;
  start: number;
  end: number;
  lineIndex: number;
  sentenceIndex: number;
  sentenceInitial: boolean;
  tokenIndexStart: number;
  /** Exclusive token index after the occurrence. */
  tokenIndexEnd: number;
  kind: NumberKind;
  kinds: readonly NumberKind[];
  representation: NumberRepresentation;
  formStyle: NumberFormStyle;
  /**
   * The value on the number reading. For an ambiguous spelling
   * this is a candidate value (see valueCertainty), and
   * candidateValues lists every value the readings carry.
   */
  value: number | null;
  valueLabel: string;
  candidateValues: readonly number[];
  valueCertainty: ValueCertainty;
  /** Unit the value is counted in ("%" for percent), else null. */
  unit: string | null;
  magnitude: MagnitudeBand;
  /** True when the catalog or the caller's lexicon knows the form. */
  known: boolean;
  /** Why an unknown form was flagged; null for known forms. */
  candidateReason: string | null;
  entryId: string | null;
  register: NumberRegister | null;
  senses: readonly NumberSense[];
  ambiguous: boolean;
  exactness: Exactness;
  /** Marker wording that pinned the exactness, when present. */
  exactnessMarker: string | null;
  /** Spelled phrase carries the "and" style (one hundred and five). */
  hasAndStyle: boolean;
  isHyphenated: boolean;
  precedingWord: string | null;
  followingWord: string | null;
  inRange: boolean;
  rangeIds: readonly string[];
  rangeRole: "lower" | "upper" | "both" | null;
  /** For digit ordinals: the suffix the value usually wears. */
  ordinalSuffixExpected: string | null;
  /** Ambiguity reading; null when the form has one sense. */
  lean: NumberLean | null;
}

export type RangeConnector =
  | "hyphen" | "en-dash" | "em-dash" | "to" | "from-to"
  | "between-and" | "through" | "or";

export const RANGE_CONNECTORS: readonly RangeConnector[] = [
  "hyphen", "en-dash", "em-dash", "to", "from-to",
  "between-and", "through", "or",
];

export interface NumberRange {
  id: string;
  surface: string;
  start: number;
  end: number;
  connector: RangeConnector;
  /** "range" for a span, "alternative" for three-or-four wording. */
  rangeType: "range" | "alternative";
  /** True when the connector also does other work (a hyphen can subtract). */
  ambiguousConnector: boolean;
  lowerValue: number | null;
  upperValue: number | null;
  direction: "ascending" | "descending" | "equal" | "unknown";
  /** Upper minus lower, when both values are in view. */
  span: number | null;
  /** Upper divided by lower, when both values are in view. */
  ratio: number | null;
  /** Dress pairing, e.g. "digit-digit", "spelled-digit". */
  notationPair: string;
  lowerSurface: string;
  upperSurface: string;
}

function formatValue(value: number): string {
  if (Number.isInteger(value)) return value.toLocaleString("en-US");
  return String(Math.round(value * 10000) / 10000);
}

interface CardinalParse {
  value: number;
  /** Pieces consumed. */
  length: number;
  hasAnd: boolean;
}

/**
 * Parse a cardinal phrase from a word list: ones and tens inside
 * hundreds inside descending scales, with the "and" style after
 * a hundred or scale. Stops where the grammar stops, so
 * "three five" reads as two counts, not one phrase.
 */
function parseCardinalWords(words: readonly string[]): CardinalParse | null {
  let total = 0;
  let current = 0;
  let sawAny = false;
  let sawHundred = false;
  let componentSeen = false; // a ones/teens/tens piece in this chunk
  let tensSeen = false;
  let lastBigScale = Infinity;
  let lastWasScale = false;
  let hasAnd = false;
  let consumed = 0;
  let pendingAndAt: number | null = null;

  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    if (word === "and") {
      const next = words[i + 1];
      if (sawAny && lastWasScale && next !== undefined &&
          CARDINAL_VALUE.has(next) && pendingAndAt === null) {
        pendingAndAt = i;
        hasAnd = true;
        consumed = i + 1;
        continue;
      }
      break;
    }
    const value = CARDINAL_VALUE.get(word);
    if (value === undefined) break;
    if (value < 100) {
      if (value >= 20) {
        if (componentSeen) break;
        tensSeen = true;
      } else if (value >= 10) {
        if (componentSeen) break;
        tensSeen = true;
      } else if (componentSeen && !tensSeen) {
        break;
      } else if (componentSeen && current % 10 !== 0) {
        break;
      }
      current += value;
      componentSeen = true;
      lastWasScale = false;
    } else if (value === 100) {
      if (sawHundred) break;
      current = (current || 1) * 100;
      sawHundred = true;
      componentSeen = false;
      tensSeen = false;
      lastWasScale = true;
    } else {
      if (value >= lastBigScale) break;
      total += (current || 1) * value;
      current = 0;
      sawHundred = false;
      componentSeen = false;
      tensSeen = false;
      lastBigScale = value;
      lastWasScale = true;
    }
    sawAny = true;
    pendingAndAt = null;
    consumed = i + 1;
  }
  if (!sawAny) return null;
  if (pendingAndAt !== null) {
    consumed = pendingAndAt;
    hasAnd = false;
  }
  if (consumed === 0) return null;
  return { value: total + current, length: consumed, hasAnd };
}

const ORDINAL_TO_CARDINAL: Record<string, string> = {
  first: "one", second: "two", third: "three", fourth: "four",
  fifth: "five", sixth: "six", seventh: "seven", eighth: "eight",
  ninth: "nine", tenth: "ten", eleventh: "eleven", twelfth: "twelve",
  thirteenth: "thirteen", fourteenth: "fourteen", fifteenth: "fifteen",
  sixteenth: "sixteen", seventeenth: "seventeen",
  eighteenth: "eighteen", nineteenth: "nineteen",
  twentieth: "twenty", thirtieth: "thirty", fortieth: "forty",
  fiftieth: "fifty", sixtieth: "sixty", seventieth: "seventy",
  eightieth: "eighty", ninetieth: "ninety",
  hundredth: "hundred", thousandth: "thousand",
  millionth: "million", billionth: "billion", trillionth: "trillion",
};

interface Draft {
  surface: string;
  display: string;
  start: number;
  end: number;
  tokenIndexStart: number;
  tokenIndexEnd: number;
  kind: NumberKind;
  kinds: readonly NumberKind[];
  representation: NumberRepresentation;
  formStyle: NumberFormStyle;
  value: number | null;
  valueLabel: string;
  candidateValues: readonly number[];
  valueCertainty: ValueCertainty;
  unit: string | null;
  known: boolean;
  candidateReason: string | null;
  entryId: string | null;
  register: NumberRegister | null;
  senses: readonly NumberSense[];
  hasAndStyle: boolean;
  constructionSenseId: string | null;
  ordinalSuffixExpected: string | null;
  exactnessOverride: { exactness: Exactness; marker: string } | null;
}

const ROMAN_HEADING_WORDS = new Set([
  "chapter", "part", "act", "book", "section", "volume", "scene",
  "appendix", "figure", "table", "plate", "article", "amendment",
  "war", "grade", "class", "type", "phase", "stage", "level",
  "appendices", "psalm", "canto", "episode",
]);

const APPROXIMATE_MARKERS: readonly (readonly [string, Exactness])[] = [
  ["no more than", "upper-bound"], ["no fewer than", "lower-bound"],
  ["at least", "lower-bound"], ["at most", "upper-bound"],
  ["more than", "lower-bound"], ["fewer than", "upper-bound"],
  ["less than", "upper-bound"], ["up to", "upper-bound"],
  ["just over", "approximate-marked"], ["just under", "approximate-marked"],
  ["approximately", "approximate-marked"], ["approx", "approximate-marked"],
  ["about", "approximate-marked"], ["around", "approximate-marked"],
  ["roughly", "approximate-marked"], ["nearly", "approximate-marked"],
  ["almost", "approximate-marked"], ["circa", "approximate-marked"],
  ["some", "approximate-marked"], ["near", "approximate-marked"],
  ["over", "lower-bound"], ["under", "upper-bound"],
  ["exactly", "exact-marked"], ["precisely", "exact-marked"],
];

function expectedOrdinalSuffix(value: number): string {
  const mod100 = Math.abs(value) % 100;
  if (mod100 >= 11 && mod100 <= 13) return "th";
  switch (Math.abs(value) % 10) {
    case 1: return "st";
    case 2: return "nd";
    case 3: return "rd";
    default: return "th";
  }
}

function lexiconMap(
  lexicon: readonly NumberLexiconEntry[] | undefined,
): Map<string, NumberLexiconEntry> {
  const map = new Map<string, NumberLexiconEntry>();
  for (const item of sanitizeNumberLexicon(lexicon ?? [])) {
    map.set(normalizeNumberForm(item.form), item);
  }
  return map;
}

/**
 * Every number form in a passage: spelled phrases, digit dress,
 * mixed forms, collectives, multipliers, and roman candidates
 * beside heading words. Ambiguous spellings keep every reading
 * open with a cue-word lean; ranges are marked on the
 * occurrences they join (see findNumberRanges for the spans).
 */
export function findNumberForms(
  text: string,
  options: NumberOptions = {},
): NumberOccurrence[] {
  const tokens = tokenizeNumberText(text);
  const pieces = wordPieces(tokens);
  const pieceIndexByToken = new Map<number, number>();
  pieces.forEach((piece, index) => {
    if (!pieceIndexByToken.has(piece.tokenIndex)) {
      pieceIndexByToken.set(piece.tokenIndex, index);
    }
  });
  const lexicon = lexiconMap(options.lexicon);
  const includeCandidates = options.includeCandidates !== false;
  const drafts: Draft[] = [];

  const pieceWordsFrom = (pos: number, max: number): string[] =>
    pieces.slice(pos, pos + max).map((p) => p.word);

  let tokenIndex = 0;
  while (tokenIndex < tokens.length) {
    const token = tokens[tokenIndex];

    // Caller lexicon first: the writer's tagging wins form for form.
    let lexiconHit: { entry: NumberLexiconEntry; tokenLength: number } | null = null;
    for (let length = Math.min(4, tokens.length - tokenIndex); length >= 1; length -= 1) {
      const key = tokens.slice(tokenIndex, tokenIndex + length)
        .map((t) => t.normalized).join(" ");
      const hit = lexicon.get(key);
      if (hit) {
        lexiconHit = { entry: hit, tokenLength: length };
        break;
      }
    }
    if (!lexiconHit && (token.normalized === "a" || token.normalized === "an") &&
        tokens[tokenIndex + 1] &&
        lexicon.has(tokens[tokenIndex + 1].normalized)) {
      // Article before a writer-tagged form: let the lexicon
      // reading win on the next token rather than the catalog
      // article phrase ("a dozen" retagged by the writer).
      tokenIndex += 1;
      continue;
    }
    if (lexiconHit) {
      const { entry: own, tokenLength } = lexiconHit;
      const last = tokens[tokenIndex + tokenLength - 1];
      drafts.push({
        surface: text.slice(token.start, last.end),
        display: own.form,
        start: token.start, end: last.end,
        tokenIndexStart: tokenIndex,
        tokenIndexEnd: tokenIndex + tokenLength,
        kind: own.kind, kinds: [own.kind],
        representation: classifyNumberSurface(own.form).representation,
        formStyle: classifyNumberSurface(
          text.slice(token.start, last.end)).formStyle,
        value: own.value,
        valueLabel: own.value === null ? "writer-tagged" : formatValue(own.value),
        candidateValues: own.value === null ? [] : [own.value],
        valueCertainty: own.value === null ? "none" : "settled",
        unit: null, known: true, candidateReason: null,
        entryId: null, register: own.register,
        senses: [sense("caller-lexicon", "writer-tagged",
          own.note ?? "the writer's own tagged number form")],
        hasAndStyle: false, constructionSenseId: null,
        ordinalSuffixExpected: null, exactnessOverride: null,
      });
      tokenIndex += tokenLength;
      continue;
    }

    if (token.isDigitForm) {
      const draft = digitDraft(text, tokens, tokenIndex);
      drafts.push(draft.draft);
      tokenIndex = draft.nextTokenIndex;
      continue;
    }

    const pos = pieceIndexByToken.get(tokenIndex);
    if (pos === undefined) {
      tokenIndex += 1;
      continue;
    }
    const spelled = spelledDraft(text, pieces, pos, pieceWordsFrom);
    if (spelled) {
      drafts.push(spelled.draft);
      tokenIndex = spelled.draft.tokenIndexEnd;
      continue;
    }

    // Roman candidate beside a heading word.
    if (includeCandidates && /^[A-Z]+$/.test(token.text) &&
        ROMAN_SURFACE.test(token.text) &&
        !numberCatalogEntry(token.text)) {
      const previous = pieces[pos - 1];
      const romanValue = romanNumeralValue(token.text);
      if (romanValue !== null && previous &&
          ROMAN_HEADING_WORDS.has(previous.word) &&
          previous.tokenIndex >= tokenIndex - 1) {
        drafts.push({
          surface: token.text, display: token.text,
          start: token.start, end: token.end,
          tokenIndexStart: tokenIndex, tokenIndexEnd: tokenIndex + 1,
          kind: "ordinal", kinds: ["ordinal", "cardinal"],
          representation: "roman", formStyle: "roman",
          value: romanValue, valueLabel: `position ${romanValue}`,
          candidateValues: [romanValue], valueCertainty: "candidate",
          unit: null, known: false,
          candidateReason:
            "capital-letter numeral beside a heading word; the numeral reading is a candidate, not a claim",
          entryId: null, register: "formal",
          senses: [
            sense("position", "position",
              `the place numbered ${romanValue} in a sequence`,
              [...ROMAN_HEADING_WORDS]),
            sense("numeral", "numeral",
              `the quantity ${romanValue} in roman dress`),
          ],
          hasAndStyle: false, constructionSenseId: null,
          ordinalSuffixExpected: null, exactnessOverride: null,
        });
        tokenIndex += 1;
        continue;
      }
    }

    tokenIndex += 1;
  }

  // Exactness, neighbors, and leans.
  const occurrences: NumberOccurrence[] = drafts.map((draft) => {
    const firstToken = tokens[draft.tokenIndexStart];
    const precedingWords = tokens
      .filter((t) => t.end <= draft.start &&
        t.sentenceIndex === firstToken.sentenceIndex)
      .slice(-4)
      .map((t) => t.normalized);
    const followingPieces = pieces.filter((p) => p.start >= draft.end);
    const followingWords = followingPieces.slice(0, 2).map((p) => p.word);

    let exactness: Exactness = "unmarked";
    let marker: string | null = null;
    if (draft.exactnessOverride) {
      exactness = draft.exactnessOverride.exactness;
      marker = draft.exactnessOverride.marker;
    } else {
      for (const [phrase, kind] of APPROXIMATE_MARKERS) {
        const phraseWords = phrase.split(" ");
        const tail = precedingWords.slice(-phraseWords.length);
        if (tail.join(" ") === phrase) {
          exactness = kind;
          marker = phrase;
          break;
        }
      }
      if (exactness === "unmarked") {
        if (followingWords.join(" ") === "or so" ||
            followingWords[0] === "odd") {
          exactness = "approximate-marked";
          marker = followingWords.join(" ") === "or so" ? "or so" : "odd";
        } else if (followingWords.join(" ") === "or more" ||
            followingWords[0] === "plus") {
          exactness = "lower-bound";
          marker = followingWords.join(" ") === "or more" ? "or more" : "plus";
        }
      }
    }

    const ambiguous = draft.senses.length > 1;
    let lean: NumberLean | null = null;
    if (ambiguous) {
      const cueCounts: Record<string, number> = {};
      for (const candidate of draft.senses) cueCounts[candidate.id] = 0;
      const windowWords = new Set(
        pieces
          .filter((p) => Math.abs(p.tokenIndex - draft.tokenIndexStart) <= 8 &&
            (p.end <= draft.start || p.start >= draft.end))
          .map((p) => p.word),
      );
      for (const candidate of draft.senses) {
        for (const cue of candidate.cues) {
          if (windowWords.has(cue)) cueCounts[candidate.id] += 1;
        }
      }
      const known = options.knownSenses?.[normalizeNumberForm(draft.surface)] ??
        (draft.entryId ? options.knownSenses?.[draft.entryId] : undefined);
      const knownHit = known
        ? draft.senses.find((c) => c.id === known ||
            c.label.toLowerCase() === known.toLowerCase())
        : undefined;
      if (knownHit) {
        lean = { leaningSenseId: knownHit.id, source: "caller-knowledge", cueCounts };
      } else if (draft.constructionSenseId) {
        lean = {
          leaningSenseId: draft.constructionSenseId,
          source: "construction", cueCounts,
        };
      } else {
        const ranked = [...draft.senses].sort(
          (a, b) => (cueCounts[b.id] ?? 0) - (cueCounts[a.id] ?? 0));
        const top = ranked[0];
        const second = ranked[1];
        if (top && (cueCounts[top.id] ?? 0) > 0 &&
            (cueCounts[top.id] ?? 0) > (cueCounts[second?.id ?? ""] ?? 0)) {
          lean = { leaningSenseId: top.id, source: "cue-words", cueCounts };
        } else {
          lean = { leaningSenseId: null, source: "open", cueCounts };
        }
      }
    }

    return {
      surface: draft.surface,
      normalized: normalizeNumberForm(draft.surface),
      display: draft.display,
      start: draft.start, end: draft.end,
      lineIndex: firstToken.lineIndex,
      sentenceIndex: firstToken.sentenceIndex,
      sentenceInitial: firstToken.sentenceInitial &&
        draft.start === firstToken.start,
      tokenIndexStart: draft.tokenIndexStart,
      tokenIndexEnd: draft.tokenIndexEnd,
      kind: draft.kind, kinds: draft.kinds,
      representation: draft.representation,
      formStyle: draft.formStyle,
      value: draft.value, valueLabel: draft.valueLabel,
      candidateValues: draft.candidateValues,
      valueCertainty: draft.valueCertainty,
      unit: draft.unit,
      magnitude: magnitudeBand(draft.value),
      known: draft.known, candidateReason: draft.candidateReason,
      entryId: draft.entryId, register: draft.register,
      senses: draft.senses, ambiguous,
      exactness, exactnessMarker: marker,
      hasAndStyle: draft.hasAndStyle,
      isHyphenated: /[a-z0-9]-[a-z0-9]/i.test(draft.surface),
      precedingWord: precedingWords[precedingWords.length - 1] ?? null,
      followingWord: followingWords[0] ?? null,
      inRange: false, rangeIds: [], rangeRole: null,
      ordinalSuffixExpected: draft.ordinalSuffixExpected,
      lean,
    };
  });

  const kept = options.includeAmbiguousCandidates === false
    ? occurrences.filter((o) => !o.ambiguous ||
        o.lean?.source === "caller-knowledge" ||
        o.lean?.source === "construction")
    : occurrences;

  const ranges = buildRanges(text, tokens, kept);
  for (const range of ranges) {
    const lower = kept[range.lowerIndex];
    const upper = kept[range.upperIndex];
    for (const [occurrence, role] of [
      [lower, "lower"], [upper, "upper"],
    ] as const) {
      occurrence.inRange = true;
      (occurrence.rangeIds as string[]).push(range.range.id);
      occurrence.rangeRole = occurrence.rangeRole === null
        ? role
        : occurrence.rangeRole === role ? role : "both";
    }
  }
  return kept;
}

interface BuiltRange {
  range: NumberRange;
  lowerIndex: number;
  upperIndex: number;
}

function buildRanges(
  text: string,
  tokens: NumberToken[],
  occurrences: NumberOccurrence[],
): BuiltRange[] {
  const out: BuiltRange[] = [];
  for (let i = 0; i + 1 < occurrences.length; i += 1) {
    const a = occurrences[i];
    const b = occurrences[i + 1];
    if (a.sentenceIndex !== b.sentenceIndex) continue;
    const between = tokens
      .slice(a.tokenIndexEnd, b.tokenIndexStart)
      .map((t) => t.normalized);
    const gap = text.slice(a.end, b.start);
    const before = tokens[a.tokenIndexStart - 1]?.normalized;
    let connector: RangeConnector | null = null;
    if (between.length === 0 && /^\s*-\s*$/.test(gap)) connector = "hyphen";
    else if (between.length === 0 && /^\s*–\s*$/.test(gap)) connector = "en-dash";
    else if (between.length === 0 && /^\s*—\s*$/.test(gap)) connector = "em-dash";
    else if (between.join(" ") === "to") {
      connector = before === "from" ? "from-to" : "to";
    } else if (between.join(" ") === "and" && before === "between") {
      connector = "between-and";
    } else if (between.join(" ") === "through") connector = "through";
    else if (between.join(" ") === "or") connector = "or";
    if (!connector) continue;
    const bothValues = a.value !== null && b.value !== null &&
      a.unit === b.unit;
    out.push({
      lowerIndex: i,
      upperIndex: i + 1,
      range: {
        id: `range-${out.length + 1}`,
        surface: text.slice(a.start, b.end),
        start: a.start, end: b.end,
        connector,
        rangeType: connector === "or" ? "alternative" : "range",
        ambiguousConnector: connector === "hyphen",
        lowerValue: a.value, upperValue: b.value,
        direction: !bothValues
          ? "unknown"
          : (b.value as number) > (a.value as number)
            ? "ascending"
            : (b.value as number) < (a.value as number)
              ? "descending"
              : "equal",
        span: bothValues ? (b.value as number) - (a.value as number) : null,
        ratio: bothValues && a.value !== 0
          ? (b.value as number) / (a.value as number)
          : null,
        notationPair: `${a.representation}-${b.representation}`,
        lowerSurface: a.surface, upperSurface: b.surface,
      },
    });
  }
  return out;
}

/** The ranges and alternatives joining number forms in a passage. */
export function findNumberRanges(
  text: string,
  options: NumberOptions = {},
): NumberRange[] {
  const tokens = tokenizeNumberText(text);
  return buildRanges(text, tokens, findNumberForms(text, options))
    .map((built) => built.range);
}

// ---------------------------------------------------------------------------
// Spelled and digit draft readers (used by findNumberForms)
// ---------------------------------------------------------------------------

function spelledDraft(
  text: string,
  pieces: WordPiece[],
  pos: number,
  pieceWordsFrom: (pos: number, max: number) => string[],
): { draft: Draft } | null {
  const words = pieceWordsFrom(pos, 16);
  const word = words[0];
  if (!word) return null;

  const make = (
    length: number,
    rest: Omit<Draft, "surface" | "start" | "end" |
      "tokenIndexStart" | "tokenIndexEnd" | "formStyle" | "unit" |
      "candidateReason" | "hasAndStyle" | "constructionSenseId" |
      "ordinalSuffixExpected" | "exactnessOverride"> &
      Partial<Pick<Draft, "unit" | "candidateReason" | "hasAndStyle" |
        "constructionSenseId" | "ordinalSuffixExpected" |
        "exactnessOverride">> &
      { formStyle?: NumberFormStyle },
  ): { draft: Draft } => {
    const first = pieces[pos];
    const last = pieces[pos + length - 1];
    const surface = text.slice(first.start, last.end);
    return {
      draft: {
        constructionSenseId: null,
        ordinalSuffixExpected: null,
        exactnessOverride: null,
        hasAndStyle: false,
        candidateReason: null,
        unit: null,
        ...rest,
        formStyle: rest.formStyle ?? classifyNumberSurface(surface).formStyle,
        surface,
        start: first.start, end: last.end,
        tokenIndexStart: first.tokenIndex,
        tokenIndexEnd: last.tokenIndex + 1,
      },
    };
  };

  // negative five / minus three
  if (word === "negative" || word === "minus") {
    const parse = parseCardinalWords(words.slice(1));
    if (parse && parse.value > 0) {
      return make(1 + parse.length, {
        display: text.slice(pieces[pos].start,
          pieces[pos + parse.length].end),
        kind: "cardinal", kinds: ["cardinal"],
        representation: "spelled",
        value: -parse.value, valueLabel: formatValue(-parse.value),
        candidateValues: [-parse.value], valueCertainty: "settled",
        known: true, entryId: null, register: "technical",
        senses: [COUNT_SENSE(formatValue(-parse.value))],
        hasAndStyle: parse.hasAnd,
      });
    }
    return null;
  }

  // baker's dozen
  if (word === "baker's" && words[1] === "dozen") {
    const item = numberCatalogEntry("baker's dozen");
    if (item) {
      return make(2, {
        display: item.display, kind: "collective", kinds: item.kinds,
        representation: "spelled", value: 13, valueLabel: "13",
        candidateValues: [13], valueCertainty: "settled",
        known: true, entryId: item.id, register: item.register,
        senses: item.senses,
      });
    }
  }

  // half a dozen
  if (word === "half" && words[1] === "a" && words[2] === "dozen") {
    return make(3, {
      display: "half a dozen", kind: "collective",
      kinds: ["collective", "fraction"], representation: "spelled",
      value: 6, valueLabel: "6", candidateValues: [6],
      valueCertainty: "settled", known: true, entryId: "dozen",
      register: "everyday",
      senses: [sense("collective", "group of six",
        "half of a dozen, six counted together", ["eggs", "of"])],
    });
  }

  // Article phrases: a hundred, a dozen, a half, a third of …
  if ((word === "a" || word === "an") && words[1]) {
    const next = words[1];
    const scale = SCALE_VALUE.get(next);
    if (scale !== undefined) {
      return make(2, {
        display: `a ${next}`, kind: "cardinal", kinds: ["cardinal"],
        representation: "spelled", value: scale,
        valueLabel: formatValue(scale), candidateValues: [scale],
        valueCertainty: "settled", known: true,
        entryId: numberCatalogEntry(next)?.id ?? null,
        register: "neutral", senses: [COUNT_SENSE(formatValue(scale))],
      });
    }
    const collective = numberCatalogEntry(next);
    if (collective && collective.kinds[0] === "collective" &&
        collective.value !== null) {
      return make(2, {
        display: `a ${next}`, kind: "collective",
        kinds: collective.kinds, representation: "spelled",
        value: collective.value,
        valueLabel: formatValue(collective.value),
        candidateValues: [collective.value],
        valueCertainty: collective.senses.length > 1
          ? "candidate" : "settled",
        known: true, entryId: collective.id,
        register: collective.register, senses: collective.senses,
        constructionSenseId: collective.senses.some(
          (s) => s.id === "collective") ? "collective" : null,
      });
    }
    const denominator = DENOMINATOR_VALUE.get(next);
    if (denominator !== undefined && !next.endsWith("s") &&
        (next === "half" || next === "quarter" || words[2] === "of")) {
      const value = 1 / denominator;
      return make(2, {
        display: fractionWording(1, denominator) ?? `a ${next}`,
        kind: "fraction", kinds: ["fraction"],
        representation: "spelled", value,
        valueLabel: `1/${denominator}`, candidateValues: [value],
        valueCertainty: "settled", known: true,
        entryId: numberCatalogEntry(next)?.id ?? null,
        register: "everyday",
        senses: [sense("fraction", "fraction",
          `one of ${denominator} equal parts of a whole`, ["of"])],
      });
    }
    return null;
  }

  const cardinal = parseCardinalWords(words);

  if (cardinal && cardinal.value > 0) {
    const after = words[cardinal.length];

    // Mixed fraction: two and a half
    if (after === "and" && (words[cardinal.length + 1] === "a" ||
        words[cardinal.length + 1] === "an") &&
        (words[cardinal.length + 2] === "half" ||
         words[cardinal.length + 2] === "quarter")) {
      const part = words[cardinal.length + 2] === "half" ? 0.5 : 0.25;
      const value = cardinal.value + part;
      return make(cardinal.length + 3, {
        display: text.slice(pieces[pos].start,
          pieces[pos + cardinal.length + 2].end),
        kind: "fraction", kinds: ["fraction", "cardinal"],
        representation: "spelled", value,
        valueLabel: formatValue(value), candidateValues: [value],
        valueCertainty: "settled", known: true, entryId: null,
        register: "everyday",
        senses: [sense("fraction", "mixed fraction",
          "a whole count plus a part of one more whole", ["hours", "days"])],
        hasAndStyle: cardinal.hasAnd,
      });
    }

    // Fraction phrase: two thirds, one half, three-quarters
    const denominator = after ? DENOMINATOR_VALUE.get(after) : undefined;
    if (after && denominator !== undefined) {
      const denominatorPiece = pieces[pos + cardinal.length];
      const numeratorLastPiece = pieces[pos + cardinal.length - 1];
      const pieceAfterDenominator = pieces[pos + cardinal.length + 1];
      const sameToken = denominatorPiece.tokenIndex ===
        numeratorLastPiece.tokenIndex;
      const denominatorContinuesToken = pieceAfterDenominator !== undefined &&
        pieceAfterDenominator.tokenIndex === denominatorPiece.tokenIndex;
      const plural = after.endsWith("s");
      const allowed = (plural || after === "half" || after === "quarter" ||
          sameToken ||
          (cardinal.value === 1 && words[cardinal.length + 1] === "of")) &&
        !(denominatorContinuesToken && !sameToken);
      if (allowed) {
        const value = cardinal.value / denominator;
        return make(cardinal.length + 1, {
          display: fractionWording(cardinal.value, denominator) ??
            text.slice(pieces[pos].start, denominatorPiece.end),
          kind: "fraction", kinds: ["fraction"],
          representation: "spelled", value,
          valueLabel: `${cardinal.value}/${denominator}`,
          candidateValues: [value], valueCertainty: "settled",
          known: true,
          entryId: numberCatalogEntry(after)?.id ?? null,
          register: "everyday",
          senses: [sense("fraction", "fraction",
            `${cardinal.value} of ${denominator} equal parts of a whole`,
            ["of", "remaining", "left", "whole"])],
          hasAndStyle: cardinal.hasAnd,
        });
      }
    }

    // Multiplier phrase: three times, three fold
    if (after === "times" || after === "fold") {
      return make(cardinal.length + 1, {
        display: text.slice(pieces[pos].start,
          pieces[pos + cardinal.length].end),
        kind: "multiplier", kinds: ["multiplier"],
        representation: "spelled", value: cardinal.value,
        valueLabel: `x${cardinal.value}`,
        candidateValues: [cardinal.value], valueCertainty: "settled",
        known: true, entryId: null, register: "everyday",
        senses: [sense("multiplier", "times as much",
          `${cardinal.value} times the amount, size, or occasions`,
          ["as", "more", "day", "again"])],
        hasAndStyle: cardinal.hasAnd,
      });
    }
  }

  // Ordinal phrase: twenty-first, one hundred and fifth.
  // A lone ordinal word falls through to the catalog entry, so
  // "third" keeps its position/denominator ambiguity open.
  {
    let ordinalAt = -1;
    for (let j = 0; j < words.length && j < 14; j += 1) {
      if (ORDINAL_VALUE.has(words[j])) {
        ordinalAt = j;
        break;
      }
      if (!CARDINAL_VALUE.has(words[j]) && words[j] !== "and") break;
    }
    if (ordinalAt > 0) {
      const phraseWords = words.slice(0, ordinalAt + 1);
      const substituted = phraseWords.map(
        (w, j) => j === ordinalAt ? ORDINAL_TO_CARDINAL[w] : w);
      const parse = parseCardinalWords(substituted);
      if (parse && parse.length === ordinalAt + 1 && parse.value > 0) {
        return make(ordinalAt + 1, {
          display: ordinalWording(parse.value, { andStyle: parse.hasAnd }) ??
            text.slice(pieces[pos].start, pieces[pos + ordinalAt].end),
          kind: "ordinal", kinds: ["ordinal"],
          representation: "spelled", value: parse.value,
          valueLabel: `position ${parse.value}`,
          candidateValues: [parse.value], valueCertainty: "settled",
          known: true, entryId: null, register: "neutral",
          senses: [POSITION_SENSE(parse.value)],
          hasAndStyle: parse.hasAnd,
        });
      }
    }
  }

  // Cardinal phrase of more than one piece: twenty one,
  // one hundred and five, three thousand.
  if (cardinal && cardinal.length > 1) {
    return make(cardinal.length, {
      display: cardinalWording(cardinal.value, { andStyle: cardinal.hasAnd }) ??
        text.slice(pieces[pos].start, pieces[pos + cardinal.length - 1].end),
      kind: "cardinal", kinds: ["cardinal"],
      representation: "spelled", value: cardinal.value,
      valueLabel: formatValue(cardinal.value),
      candidateValues: [cardinal.value], valueCertainty: "settled",
      known: true, entryId: null, register: "neutral",
      senses: [COUNT_SENSE(formatValue(cardinal.value))],
      hasAndStyle: cardinal.hasAnd,
    });
  }

  // Single catalogued spelling, ambiguity kept open.
  const item = numberCatalogEntry(word);
  if (!item) return null;
  const ambiguous = item.senses.length > 1;
  const candidateValues = item.value === null
    ? []
    : item.kinds.includes("ordinal") && item.kinds.includes("fraction")
      ? [item.value, 1 / item.value]
      : [item.value];
  return make(1, {
    display: item.display, kind: item.kinds[0], kinds: item.kinds,
    representation: "spelled", value: item.value,
    valueLabel: item.valueLabel, candidateValues,
    valueCertainty: item.value === null
      ? "none"
      : ambiguous ? "candidate" : "settled",
    known: true, entryId: item.id, register: item.register,
    senses: item.senses,
  });
}

function digitDraft(
  text: string,
  tokens: NumberToken[],
  tokenIndex: number,
): { draft: Draft; nextTokenIndex: number } {
  const token = tokens[tokenIndex];
  let start = token.start;
  let sign = 1;
  if (text[start - 1] === "-" &&
      (start < 2 || /[\s(=:]/.test(text[start - 2]))) {
    start -= 1;
    sign = -1;
  }
  const raw = token.text;
  const classified = classifyNumberSurface(raw);

  let kind: NumberKind = "cardinal";
  let value: number | null = null;
  let valueLabel = raw;
  let unit: string | null = null;
  let senses: readonly NumberSense[] = [COUNT_SENSE(raw)];
  let register: NumberRegister = "neutral";
  let certainty: ValueCertainty = "settled";
  let suffixExpected: string | null = null;
  let exactnessOverride: Draft["exactnessOverride"] = null;

  if (classified.formStyle === "clock") {
    value = null;
    valueLabel = raw;
    unit = "clock";
    certainty = "none";
    register = "everyday";
    senses = [sense("clock", "clock reading",
      "an hour and minute reading, not a count of things",
      ["at", "o'clock", "am", "pm", "morning", "evening"])];
  } else if (raw.includes("/")) {
    const [num, den] = raw.split("/").map(Number);
    kind = "fraction";
    value = den !== 0 ? sign * (num / den) : null;
    valueLabel = raw;
    certainty = value === null ? "none" : "settled";
    register = "technical";
    senses = [sense("fraction", "fraction",
      `${num} of ${den} equal parts of a whole`, ["of", "cup", "inch"])];
  } else if (/(?:st|nd|rd|th)$/i.test(raw)) {
    kind = "ordinal";
    value = sign * Number(raw.replace(/(?:st|nd|rd|th)$/i, ""));
    valueLabel = `position ${formatValue(value)}`;
    suffixExpected = expectedOrdinalSuffix(value);
    senses = [POSITION_SENSE(value)];
  } else if (/(?:[x×]|-fold)$/i.test(raw)) {
    kind = "multiplier";
    value = sign * Number(raw.replace(/(?:[x×]|-fold)$/i, ""));
    valueLabel = `x${formatValue(value)}`;
    register = "technical";
    senses = [sense("multiplier", "times as much",
      `${formatValue(value)} times the amount or size`,
      ["zoom", "magnification", "faster", "larger"])];
  } else {
    const isPercent = raw.endsWith("%");
    const isPlus = raw.endsWith("+");
    const numeric = Number(
      raw.replace(/[%+]$/, "").replace(/,/g, ""));
    value = sign * numeric;
    if (isPercent) {
      unit = "%";
      valueLabel = `${formatValue(value)}%`;
      register = "technical";
      senses = [sense("percent", "percent",
        `${formatValue(value)} parts in every hundred`,
        ["of", "rate", "chance", "off", "increase"])];
    } else {
      valueLabel = formatValue(value);
      senses = [COUNT_SENSE(valueLabel)];
      if (classified.formStyle === "decimal") register = "technical";
    }
    if (isPlus) {
      exactnessOverride = { exactness: "lower-bound", marker: "+" };
    }
    // A bare four-digit string may be a year wearing count dress.
    if (!isPercent && /^\d{4}$/.test(raw) && numeric >= 1000 &&
        numeric <= 2999 && sign > 0) {
      certainty = "candidate";
      senses = [
        sense("count", "count", `the quantity ${formatValue(value)}`,
          ["words", "people", "dollars", "miles", "items", "copies"]),
        sense("year", "calendar year",
          `the year ${raw}, a point on the calendar rather than a count`,
          ["in", "year", "born", "since", "until", "during", "by"]),
      ];
    }
  }

  // Mixed dress: 3 million, 3 dozen, 50 percent, 3 times.
  let end = token.end;
  let nextTokenIndex = tokenIndex + 1;
  let representation: NumberRepresentation = classified.representation;
  let formStyle: NumberFormStyle = classified.formStyle;
  const following = tokens[tokenIndex + 1];
  if (following && !following.isDigitForm && value !== null &&
      kind === "cardinal" && unit === null) {
    const nextWord = following.normalized;
    const scale = SCALE_VALUE.get(nextWord);
    if (scale !== undefined && certainty === "settled") {
      value *= scale;
      valueLabel = formatValue(value);
      senses = [COUNT_SENSE(valueLabel)];
      representation = "mixed";
      formStyle = "spaced-phrase";
      end = following.end;
      nextTokenIndex += 1;
    } else if (nextWord === "dozen") {
      value *= 12;
      kind = "collective";
      valueLabel = formatValue(value);
      senses = [sense("collective", "group size",
        `${formatValue(value)} counted in dozens`, ["eggs", "roses"])];
      representation = "mixed";
      formStyle = "spaced-phrase";
      end = following.end;
      nextTokenIndex += 1;
    } else if (nextWord === "percent") {
      unit = "%";
      valueLabel = `${formatValue(value)}%`;
      register = "technical";
      senses = [sense("percent", "percent",
        `${formatValue(value)} parts in every hundred`,
        ["of", "rate", "chance", "off"])];
      representation = "mixed";
      formStyle = "spaced-phrase";
      end = following.end;
      nextTokenIndex += 1;
    } else if (nextWord === "times" || nextWord === "fold") {
      kind = "multiplier";
      valueLabel = `x${formatValue(value)}`;
      senses = [sense("multiplier", "times as much",
        `${formatValue(value)} times the amount, size, or occasions`,
        ["as", "more", "day", "again"])];
      representation = "mixed";
      formStyle = "spaced-phrase";
      end = following.end;
      nextTokenIndex += 1;
    }
  }

  return {
    nextTokenIndex,
    draft: {
      surface: text.slice(start, end),
      display: text.slice(start, end),
      start, end,
      tokenIndexStart: tokenIndex,
      tokenIndexEnd: nextTokenIndex,
      kind, kinds: [kind], representation, formStyle,
      value, valueLabel,
      candidateValues: value === null ? [] : [value],
      valueCertainty: certainty, unit,
      known: true, candidateReason: null, entryId: null, register,
      senses, hasAndStyle: false, constructionSenseId: null,
      ordinalSuffixExpected: suffixExpected, exactnessOverride,
    },
  };
}

/**
 * Read one surface as a number form, or null when the surface
 * carries no single number reading this module can name:
 * parseNumberSurface("twenty-one") and ("3/4") read whole,
 * parseNumberSurface("three dogs") does not.
 */
export function parseNumberSurface(
  surface: string,
  options: NumberOptions = {},
): NumberOccurrence | null {
  const trimmed = surface.trim();
  if (!trimmed) return null;
  const occurrences = findNumberForms(trimmed, options);
  if (occurrences.length !== 1) return null;
  const only = occurrences[0];
  return only.surface === trimmed ? only : null;
}

// ---------------------------------------------------------------------------
// Ambiguity aggregation
// ---------------------------------------------------------------------------

export interface NumberAmbiguity {
  key: string;
  display: string;
  occurrences: number;
  senses: readonly NumberSense[];
  /** Cue words counted across all occurrences, per sense id. */
  cueCounts: Readonly<Record<string, number>>;
  leaningSenseId: string | null;
  source: NumberLean["source"];
}

/**
 * The ambiguous forms in a passage, aggregated: every reading
 * stays listed, cue counts are summed across occurrences, and
 * a lean is reported only when one reading's cues strictly
 * lead, the construction settles it, or the caller supplied
 * knowledge.
 */
export function numberAmbiguities(
  text: string,
  options: NumberOptions = {},
): NumberAmbiguity[] {
  const occurrences = findNumberForms(text, options)
    .filter((o) => o.ambiguous);
  const byKey = new Map<string, NumberAmbiguity>();
  for (const occurrence of occurrences) {
    const key = occurrence.entryId ?? occurrence.normalized;
    let row = byKey.get(key);
    if (!row) {
      row = {
        key,
        display: occurrence.display,
        occurrences: 0,
        senses: occurrence.senses,
        cueCounts: Object.fromEntries(
          occurrence.senses.map((c) => [c.id, 0])),
        leaningSenseId: null,
        source: "open",
      };
      byKey.set(key, row);
    }
    row.occurrences += 1;
    const counts = row.cueCounts as Record<string, number>;
    for (const [id, n] of Object.entries(occurrence.lean?.cueCounts ?? {})) {
      counts[id] = (counts[id] ?? 0) + n;
    }
    if (occurrence.lean?.source === "caller-knowledge" ||
        occurrence.lean?.source === "construction") {
      row.leaningSenseId = occurrence.lean.leaningSenseId;
      row.source = occurrence.lean.source;
    }
  }
  for (const row of byKey.values()) {
    if (row.source === "caller-knowledge" ||
        row.source === "construction") continue;
    const ranked = [...row.senses].sort(
      (a, b) => (row.cueCounts[b.id] ?? 0) - (row.cueCounts[a.id] ?? 0));
    const top = ranked[0];
    const second = ranked[1];
    if (top && (row.cueCounts[top.id] ?? 0) > 0 &&
        (row.cueCounts[top.id] ?? 0) > (row.cueCounts[second?.id ?? ""] ?? 0)) {
      row.leaningSenseId = top.id;
      row.source = "cue-words";
    }
  }
  return [...byKey.values()]
    .sort((a, b) => b.occurrences - a.occurrences);
}

// ---------------------------------------------------------------------------
// Passage profile
// ---------------------------------------------------------------------------

/** Below this many words a profile is labelled a small sample. */
export const DEFAULT_SMALL_SAMPLE_WORDS = 50;
/** Default evidence cap; counts always cover the whole text. */
export const DEFAULT_MAX_EVIDENCE = 200;
/** Default word cap for one analysis; truncation is reported. */
export const DEFAULT_MAX_WORDS = 60000;

export interface NumberProfileOptions extends NumberOptions {
  /** Evidence list cap (max 1000). Default 200; counts never capped. */
  maxEvidence?: number;
  /** Word cap for one analysis. Default 60000. */
  maxWords?: number;
  smallSampleWords?: number;
}

export interface NumberCount {
  value: string;
  count: number;
  per100Words: number | null;
  /** Share of all number occurrences, 0..1. */
  share: number | null;
}

export interface NumberFormCount {
  normalized: string;
  display: string;
  kind: NumberKind;
  representation: NumberRepresentation;
  known: boolean;
  ambiguous: boolean;
  count: number;
  /** Surface spellings seen, e.g. ["twenty-one", "Twenty-one"]. */
  surfaces: string[];
}

export interface NumberValueSummary {
  /** Unitless settled/candidate values in view, sorted. */
  values: number[];
  distinctValues: number;
  smallest: number | null;
  largest: number | null;
  median: number | null;
}

export interface NumberProfile {
  totalWords: number;
  totalOccurrences: number;
  /** Occurrences whose number reading is the only reading in view. */
  settledOccurrences: number;
  distinctForms: number;
  /** Occurrences per 100 words; null on an empty passage. */
  densityPer100Words: number | null;
  smallSample: boolean;
  truncated: boolean;
  byKind: NumberCount[];
  byRepresentation: NumberCount[];
  byFormStyle: NumberCount[];
  byMagnitude: NumberCount[];
  byRegister: NumberCount[];
  byExactness: NumberCount[];
  byForm: NumberFormCount[];
  ranges: NumberRange[];
  rangeCount: number;
  alternativeCount: number;
  /** Share of occurrences spelled out, 0..1; null when none. */
  spelledShare: number | null;
  digitShare: number | null;
  mixedShare: number | null;
  /** Values that appear in both spelled and digit dress. */
  valuesInBothDresses: number[];
  /** Largest spelled value and smallest digit value, when both exist. */
  largestSpelledValue: number | null;
  smallestDigitValue: number | null;
  sentenceInitialSpelled: number;
  sentenceInitialDigit: number;
  hyphenatedOccurrences: number;
  andStyleOccurrences: number;
  commaGroupedOccurrences: number;
  decimalOccurrences: number;
  percentOccurrences: number;
  approximateOccurrences: number;
  boundedOccurrences: number;
  ambiguousOccurrences: number;
  ambiguousForms: string[];
  romanCandidateOccurrences: number;
  valueSummary: NumberValueSummary;
  evidence: NumberOccurrence[];
  /** Descriptive reading notes; never a verdict or a swap. */
  notes: string[];
}

function countRows(
  values: string[],
  totalOccurrences: number,
  totalWords: number,
): NumberCount[] {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts.entries()]
    .map(([value, count]) => ({
      value,
      count,
      per100Words: totalWords > 0 ? (count / totalWords) * 100 : null,
      share: totalOccurrences > 0 ? count / totalOccurrences : null,
    }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

/**
 * The number texture of a passage: kinds, digit-versus-spelled
 * proportions and the magnitudes each dress carries, ranges and
 * bounded quantities, exactness markers, and where ambiguity
 * sits. Counts describe the passage; none of them grades it.
 */
export function analyzeNumberProfile(
  text: string,
  options: NumberProfileOptions = {},
): NumberProfile {
  const maxWords = Math.max(
    0,
    Math.min(200000, Math.floor(options.maxWords ?? DEFAULT_MAX_WORDS)),
  );
  const allTokens = tokenizeNumberText(text);
  const truncated = allTokens.length > maxWords;
  const scopedText = truncated && maxWords > 0
    ? text.slice(0, allTokens[maxWords - 1].end)
    : truncated
      ? ""
      : text;
  const tokens = truncated ? allTokens.slice(0, maxWords) : allTokens;
  const totalWords = tokens.length;
  const occurrences = findNumberForms(scopedText, options);
  const ranges = buildRanges(scopedText, tokens, occurrences)
    .map((built) => built.range);
  const totalOccurrences = occurrences.length;

  const formMap = new Map<string, NumberFormCount>();
  for (const occurrence of occurrences) {
    const key = `${occurrence.normalized}|${occurrence.kind}|${occurrence.representation}`;
    let row = formMap.get(key);
    if (!row) {
      row = {
        normalized: occurrence.normalized,
        display: occurrence.display,
        kind: occurrence.kind,
        representation: occurrence.representation,
        known: occurrence.known,
        ambiguous: occurrence.ambiguous,
        count: 0,
        surfaces: [],
      };
      formMap.set(key, row);
    }
    row.count += 1;
    if (!row.surfaces.includes(occurrence.surface)) {
      row.surfaces.push(occurrence.surface);
    }
  }
  const byForm = [...formMap.values()]
    .sort((a, b) => b.count - a.count || a.display.localeCompare(b.display));

  const shareOf = (representation: NumberRepresentation): number | null =>
    totalOccurrences > 0
      ? occurrences.filter((o) => o.representation === representation).length /
        totalOccurrences
      : null;

  const unitlessValues = (representation?: NumberRepresentation) =>
    occurrences
      .filter((o) => o.value !== null && o.unit === null &&
        (representation === undefined || o.representation === representation))
      .map((o) => o.value as number);
  const spelledValues = new Set(unitlessValues("spelled"));
  const digitValues = new Set(unitlessValues("digit"));
  const valuesInBothDresses = [...spelledValues]
    .filter((v) => digitValues.has(v))
    .sort((a, b) => a - b);
  const sortedValues = unitlessValues().sort((a, b) => a - b);
  const median = sortedValues.length === 0
    ? null
    : sortedValues.length % 2 === 1
      ? sortedValues[(sortedValues.length - 1) / 2]
      : (sortedValues[sortedValues.length / 2 - 1] +
          sortedValues[sortedValues.length / 2]) / 2;

  const ambiguousForms = [...new Set(
    occurrences.filter((o) => o.ambiguous).map((o) => o.display))];
  const notes: string[] = [];
  const smallSampleWords = options.smallSampleWords ?? DEFAULT_SMALL_SAMPLE_WORDS;
  const smallSample = totalWords < smallSampleWords;
  if (totalWords === 0) {
    notes.push("No words to read; the profile is empty rather than zero-styled.");
  } else if (smallSample) {
    notes.push(
      `Small sample: ${totalWords} words. Shares describe this snippet, not a settled style.`,
    );
  }
  if (truncated) {
    notes.push(
      `Analysis capped at ${maxWords} words; counts cover that span only.`,
    );
  }
  if (totalOccurrences === 0 && totalWords > 0) {
    notes.push(
      "No number forms found under the catalog's readings; indefinite quantifiers (few, several, many) are not counted here.",
    );
  }
  const spelledCount = occurrences
    .filter((o) => o.representation === "spelled").length;
  const digitCount = occurrences
    .filter((o) => o.representation === "digit").length;
  if (spelledCount > 0 && digitCount > 0) {
    notes.push(
      `Spelled and digit dress appear side by side: ${spelledCount} spelled, ${digitCount} in digits. The boundary between them is part of the passage's texture.`,
    );
  }
  if (valuesInBothDresses.length > 0) {
    notes.push(
      `Values seen in both dresses: ${valuesInBothDresses.map(formatValue).join(", ")}. One quantity, two spellings, in one passage.`,
    );
  }
  const largestSpelled = spelledValues.size > 0
    ? Math.max(...spelledValues) : null;
  const smallestDigit = digitValues.size > 0
    ? Math.min(...digitValues) : null;
  if (largestSpelled !== null && smallestDigit !== null) {
    notes.push(
      `Largest spelled value ${formatValue(largestSpelled)}; smallest digit value ${formatValue(smallestDigit)}. Where the dresses cross is visible in those two figures.`,
    );
  }
  if (ranges.length > 0) {
    const connectors = [...new Set(ranges.map((r) => r.connector))];
    notes.push(
      `Ranges and alternatives: ${ranges.length}, joined by ${connectors.join(", ")}. Each span keeps its connector and direction in the counts.`,
    );
  }
  if (ranges.some((r) => r.ambiguousConnector)) {
    notes.push(
      "A hyphen joins at least one pair of numbers; the same mark also writes subtraction, so those spans carry both readings.",
    );
  }
  const approximate = occurrences
    .filter((o) => o.exactness === "approximate-marked").length;
  const bounded = occurrences
    .filter((o) => o.exactness === "lower-bound" ||
      o.exactness === "upper-bound").length;
  if (approximate > 0 || bounded > 0) {
    notes.push(
      `Quantities with soft edges: ${approximate} approximate-marked, ${bounded} bounded (at least / at most / over / under wording). The markers are part of the quantities as written.`,
    );
  }
  if (ambiguousForms.length > 0) {
    notes.push(
      `Spellings carrying more than one reading: ${ambiguousForms.join(", ")}. Nearby words lean the reading; the candidates stay open in the counts.`,
    );
  }
  const romanCount = occurrences
    .filter((o) => o.representation === "roman").length;
  if (romanCount > 0) {
    notes.push(
      `Roman-numeral candidates beside heading words: ${romanCount}. Capitals alone cannot prove the numeral reading, so they are counted as candidates.`,
    );
  }
  const sentenceInitialDigit = occurrences
    .filter((o) => o.sentenceInitial && o.representation === "digit").length;
  const sentenceInitialSpelled = occurrences
    .filter((o) => o.sentenceInitial && o.representation === "spelled").length;
  if (sentenceInitialDigit > 0 || sentenceInitialSpelled > 0) {
    notes.push(
      `Numbers opening sentences: ${sentenceInitialSpelled} spelled, ${sentenceInitialDigit} in digits. Sentence openings are where the two dresses meet the capital letter.`,
    );
  }
  const registers = [...new Set(
    occurrences.map((o) => o.register).filter(Boolean),
  )] as NumberRegister[];
  if (registers.length > 1) {
    notes.push(
      `Registers present side by side: ${registers.join(", ")}. The mix itself is part of the passage's voice.`,
    );
  }

  return {
    totalWords,
    totalOccurrences,
    settledOccurrences: occurrences.filter((o) => !o.ambiguous).length,
    distinctForms: byForm.length,
    densityPer100Words: totalWords > 0
      ? (totalOccurrences / totalWords) * 100
      : null,
    smallSample,
    truncated,
    byKind: countRows(occurrences.map((o) => o.kind), totalOccurrences, totalWords),
    byRepresentation: countRows(
      occurrences.map((o) => o.representation), totalOccurrences, totalWords),
    byFormStyle: countRows(
      occurrences.map((o) => o.formStyle), totalOccurrences, totalWords),
    byMagnitude: countRows(
      occurrences.map((o) => o.magnitude), totalOccurrences, totalWords),
    byRegister: countRows(
      occurrences.map((o) => o.register ?? "unknown"),
      totalOccurrences, totalWords),
    byExactness: countRows(
      occurrences.map((o) => o.exactness), totalOccurrences, totalWords),
    byForm,
    ranges,
    rangeCount: ranges.filter((r) => r.rangeType === "range").length,
    alternativeCount: ranges.filter((r) => r.rangeType === "alternative").length,
    spelledShare: shareOf("spelled"),
    digitShare: shareOf("digit"),
    mixedShare: shareOf("mixed"),
    valuesInBothDresses,
    largestSpelledValue: largestSpelled,
    smallestDigitValue: smallestDigit,
    sentenceInitialSpelled,
    sentenceInitialDigit,
    hyphenatedOccurrences: occurrences.filter((o) => o.isHyphenated).length,
    andStyleOccurrences: occurrences.filter((o) => o.hasAndStyle).length,
    commaGroupedOccurrences: occurrences
      .filter((o) => o.formStyle === "comma-grouped").length,
    decimalOccurrences: occurrences
      .filter((o) => o.formStyle === "decimal").length,
    percentOccurrences: occurrences.filter((o) => o.unit === "%").length,
    approximateOccurrences: approximate,
    boundedOccurrences: bounded,
    ambiguousOccurrences: occurrences.filter((o) => o.ambiguous).length,
    ambiguousForms,
    romanCandidateOccurrences: romanCount,
    valueSummary: {
      values: sortedValues,
      distinctValues: new Set(sortedValues).size,
      smallest: sortedValues[0] ?? null,
      largest: sortedValues[sortedValues.length - 1] ?? null,
      median,
    },
    evidence: occurrences.slice(
      0, clampLimit(options.maxEvidence, DEFAULT_MAX_EVIDENCE)),
    notes,
  };
}

// ---------------------------------------------------------------------------
// Comparison and segments
// ---------------------------------------------------------------------------

export interface NumberProfileDelta {
  value: string;
  aCount: number;
  bCount: number;
  aShare: number | null;
  bShare: number | null;
  /** b share minus a share; null when either side is empty. */
  shareDelta: number | null;
}

export interface NumberProfileComparison {
  a: NumberProfile;
  b: NumberProfile;
  kindDeltas: NumberProfileDelta[];
  representationDeltas: NumberProfileDelta[];
  exactnessDeltas: NumberProfileDelta[];
  densityDeltaPer100Words: number | null;
  spelledShareDelta: number | null;
  rangeCountDelta: number;
  formsOnlyInA: string[];
  formsOnlyInB: string[];
  formsInBoth: string[];
}

function deltas(
  a: NumberCount[],
  b: NumberCount[],
): NumberProfileDelta[] {
  const values = [...new Set([...a.map((r) => r.value), ...b.map((r) => r.value)])];
  return values
    .map((value) => {
      const aRow = a.find((r) => r.value === value);
      const bRow = b.find((r) => r.value === value);
      const aShare = aRow?.share ?? (a.length > 0 ? 0 : null);
      const bShare = bRow?.share ?? (b.length > 0 ? 0 : null);
      return {
        value,
        aCount: aRow?.count ?? 0,
        bCount: bRow?.count ?? 0,
        aShare,
        bShare,
        shareDelta: aShare !== null && bShare !== null ? bShare - aShare : null,
      };
    })
    .sort((x, y) => Math.abs(y.shareDelta ?? 0) - Math.abs(x.shareDelta ?? 0));
}

/** Two passages' number textures, side by side. */
export function compareNumberProfiles(
  a: NumberProfile,
  b: NumberProfile,
): NumberProfileComparison {
  const aForms = new Map(a.byForm.map((f) => [f.normalized, f.display]));
  const bForms = new Map(b.byForm.map((f) => [f.normalized, f.display]));
  return {
    a,
    b,
    kindDeltas: deltas(a.byKind, b.byKind),
    representationDeltas: deltas(a.byRepresentation, b.byRepresentation),
    exactnessDeltas: deltas(a.byExactness, b.byExactness),
    densityDeltaPer100Words:
      a.densityPer100Words !== null && b.densityPer100Words !== null
        ? b.densityPer100Words - a.densityPer100Words
        : null,
    spelledShareDelta:
      a.spelledShare !== null && b.spelledShare !== null
        ? b.spelledShare - a.spelledShare
        : null,
    rangeCountDelta: b.rangeCount - a.rangeCount,
    formsOnlyInA: [...aForms.entries()]
      .filter(([key]) => !bForms.has(key)).map(([, display]) => display),
    formsOnlyInB: [...bForms.entries()]
      .filter(([key]) => !aForms.has(key)).map(([, display]) => display),
    formsInBoth: [...aForms.entries()]
      .filter(([key]) => bForms.has(key)).map(([, display]) => display),
  };
}

export function compareNumberTexts(
  aText: string,
  bText: string,
  options: NumberProfileOptions = {},
): NumberProfileComparison {
  return compareNumberProfiles(
    analyzeNumberProfile(aText, options),
    analyzeNumberProfile(bText, options),
  );
}

export interface NumberSegmentInput {
  label: string;
  text: string;
}

export interface NumberSegmentProfile {
  label: string;
  profile: NumberProfile;
}

export interface NumberSegmentShift {
  fromLabel: string;
  toLabel: string;
  densityDeltaPer100Words: number | null;
  spelledShareDelta: number | null;
  rangeCountDelta: number;
  newForms: string[];
  droppedForms: string[];
}

export interface NumberSegmentsResult {
  segments: NumberSegmentProfile[];
  shifts: NumberSegmentShift[];
}

/** Validate untrusted segment data; malformed rows are dropped. */
export function sanitizeNumberSegments(
  raw: unknown,
): NumberSegmentInput[] {
  if (!Array.isArray(raw)) return [];
  const out: NumberSegmentInput[] = [];
  for (const row of raw) {
    if (typeof row !== "object" || row === null) continue;
    const r = row as Record<string, unknown>;
    if (typeof r.label !== "string" || typeof r.text !== "string") continue;
    const label = r.label.trim().slice(0, 80);
    if (!label) continue;
    out.push({ label, text: r.text.slice(0, 400000) });
    if (out.length >= 100) break;
  }
  return out;
}

/**
 * Profiles across ordered segments (chapters, scenes, drafts),
 * with the form-level shift between neighbors: which number
 * forms arrive, which drop away, how density, spelled share,
 * and range counts move. Movement is described, never graded.
 */
export function analyzeNumberSegments(
  segments: readonly NumberSegmentInput[],
  options: NumberProfileOptions = {},
): NumberSegmentsResult {
  const clean = sanitizeNumberSegments(segments);
  const profiles = clean.map((segment) => ({
    label: segment.label,
    profile: analyzeNumberProfile(segment.text, options),
  }));
  const shifts: NumberSegmentShift[] = [];
  for (let i = 1; i < profiles.length; i += 1) {
    const comparison = compareNumberProfiles(
      profiles[i - 1].profile, profiles[i].profile,
    );
    shifts.push({
      fromLabel: profiles[i - 1].label,
      toLabel: profiles[i].label,
      densityDeltaPer100Words: comparison.densityDeltaPer100Words,
      spelledShareDelta: comparison.spelledShareDelta,
      rangeCountDelta: comparison.rangeCountDelta,
      newForms: comparison.formsOnlyInB,
      droppedForms: comparison.formsOnlyInA,
    });
  }
  return { segments: profiles, shifts };
}

// ---------------------------------------------------------------------------
// Describing entries and occurrences (reading aids, not verdicts)
// ---------------------------------------------------------------------------

/** One-paragraph reading of a catalog entry. */
export function describeNumberEntry(item: NumberCatalogEntry): string {
  const kindLabels = item.kinds
    .map((kind) => NUMBER_KIND_INFO.find((k) => k.kind === kind)?.label ?? kind)
    .join(" / ");
  const senses = item.senses
    .map((s) => `${s.label} (${s.gloss})`)
    .join("; or ");
  const parts = [
    `${item.display} — ${kindLabels.toLowerCase()}, value ${item.valueLabel}.`,
    `Readings: ${senses}.`,
    item.note,
  ];
  if (item.ambiguityNote) parts.push(item.ambiguityNote);
  return parts.join(" ");
}

/** One-line reading of an occurrence in its passage. */
export function describeNumberOccurrence(
  occurrence: NumberOccurrence,
): string {
  const kindLabel = NUMBER_KIND_INFO
    .find((k) => k.kind === occurrence.kind)?.label ?? occurrence.kind;
  const representationLabel = NUMBER_REPRESENTATION_INFO
    .find((r) => r.representation === occurrence.representation)?.label ??
    occurrence.representation;
  if (!occurrence.known) {
    return `${occurrence.surface} — candidate ${kindLabel.toLowerCase()} ` +
      `(${occurrence.candidateReason ?? "flagged by spelling"}); ` +
      `value ${occurrence.valueLabel} on the candidate reading.`;
  }
  const exactnessText = occurrence.exactness === "unmarked"
    ? "no exactness marker nearby"
    : `${occurrence.exactness} by "${occurrence.exactnessMarker}"`;
  const rangeText = occurrence.inRange
    ? `; joins a range as the ${occurrence.rangeRole} end`
    : "";
  const leanText = occurrence.lean
    ? occurrence.lean.leaningSenseId
      ? ` Nearby words lean toward ${occurrence.senses.find((s) => s.id === occurrence.lean?.leaningSenseId)?.label ?? occurrence.lean.leaningSenseId} (${occurrence.lean.source}); the other candidates stay open.`
      : " No nearby cue words lean the reading; the candidates stay open."
    : "";
  return `${occurrence.surface} — ${kindLabel.toLowerCase()}, ` +
    `${representationLabel.toLowerCase()} dress, value ` +
    `${occurrence.valueLabel}${occurrence.unit === "%" ? " percent" : ""}; ` +
    `${exactnessText}${rangeText}.${leanText}`;
}
