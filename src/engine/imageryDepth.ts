// Imagery depth analyzer (wave 16, lane 2; how imagery is
// distributed and grounded — descriptive readings in the engine's
// §4.0 spirit).
//
// Metaphor depth (metaphorDepth.ts) already reads which image
// fields a piece draws on, the tenor–vehicle pairings it builds,
// its conventional images, and its sensory channels in detail.
// This module reuses those authored lexicons and asks the
// neighbouring questions they leave open, over lines that may
// carry a voice, section, and stanza position:
//   - density and distribution: how many image words the lexicon
//     knows per hundred written words, which lines carry them,
//     where the stretches without one fall, where dense lines
//     cluster, how the beginning, middle, and end divide them,
//     and how sections and voices distribute them;
//   - concrete and abstract balance: image-lexicon words against
//     abstract words (grief, hope, time), the lines that carry
//     one kind, the other, both, or neither, and whether each
//     abstract word stands in a line with a concrete word beside
//     it or in a neighbouring line;
//   - particular detail: the words that pin an image down —
//     colors, materials, scale and shape, numbers, measurements,
//     and proper-name candidates — and how often they arrive;
//   - image recurrence at word level: which image words return,
//     which appear once, how much of the imagery is carried by
//     returning words, and where new image words are introduced;
//   - kinetic and still imagery: motion words against stillness
//     words, and the lines that move, rest, do both, or neither;
//   - sensory breadth: how many distinct sensory channels a line
//     carries at once, from none to several.
//
// Descriptive, not a grade: there is deliberately no score, rank,
// severity, or error field anywhere in this module. A sparse
// piece with one image every few lines, a dense catalogue of
// objects, an abstract meditation, and a still life in words are
// each described as what they are; all of those shapes have long
// traditions behind them. Counts say how the imagery is spread
// and grounded; they do not say how it should be.
//
// Honesty rules, same as the rest of the engine: "concrete" here
// means a word the authored image lexicon lists, and "abstract"
// a word the authored abstract list carries — a starting
// vocabulary, not a concreteness rating for English. Some words
// sit on both lists ("home", "silence", "hunger") and are counted
// as both, openly. A field built from words the lexicons do not
// know — a trade, a neighbourhood, a game — stays invisible until
// the writer adds its words through the input options, and the
// notes say so. Proper names, numbers like "one", and detail
// words are candidates read from observable shape: capitalization
// mid-line, a digit, a listed word. Whether any of them is doing
// picturing work in a given line is the writer's reading.

import {
  ABSTRACT_TENOR_WORDS,
  IMAGE_DOMAINS,
  IMAGE_DOMAIN_IDS,
  SENSORY_CHANNELS,
  SENSORY_CHANNEL_IDS,
  metaphorWordBases,
  normalizeMetaphorWord,
  type ImageDomainId,
  type SensoryChannelId,
} from "./metaphorDepth";
import { ORIGINAL_PROVENANCE, type Provenance } from "./types";

export const IMAGERY_DEPTH_VERSION = "imagery-depth-1";

/** A written line with at least this many concrete words is dense. */
export const DENSE_LINE_CONCRETE_THRESHOLD = 2;
/** A cluster is at least this many consecutive dense written lines. */
export const IMAGE_CLUSTER_MIN_LINES = 2;
/** An absence of at least this many written lines makes a return. */
export const IMAGE_RETURN_MIN_ABSENCE = 2;

/* ------------------------------------------------------------------ */
/* Feature catalog                                                     */
/* ------------------------------------------------------------------ */

export type ImageryDepthFeatureId =
  | "image-density-distribution"
  | "concrete-abstract-balance"
  | "particular-detail"
  | "image-recurrence"
  | "kinetic-and-still"
  | "sensory-breadth";

export interface ImageryDepthFeature {
  id: ImageryDepthFeatureId;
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
  version: IMAGERY_DEPTH_VERSION,
  note: "Original authored descriptions of standard imagery shapes; no verse, examples, or wording copied from any poem or text.",
};

function feature(
  partial: Omit<ImageryDepthFeature, "provenance">,
): ImageryDepthFeature {
  return { ...partial, provenance: FEATURE_PROVENANCE };
}

export const IMAGERY_DEPTH_FEATURES: readonly ImageryDepthFeature[] = [
  feature({
    id: "image-density-distribution",
    name: "Image density and distribution",
    tradition:
      "imagery practice across lyric, song, and prose: how thickly pictures are laid down and where they gather or thin out",
    definition:
      "How many image words a piece carries for its length, which lines carry them, where the stretches without one fall, where dense lines cluster together, and how the beginning, middle, and end — and each section and voice — divide the imagery between them.",
    detection:
      "A concrete word is a word the authored image lexicon knows, with ordinary inflections folded back to the listed form (\"rivers\" to river). Density is concrete words per hundred written words. A dense line carries at least two concrete words; a cluster is two or more dense written lines in a row; a gap is a run of written lines with no concrete word the lexicon knows. Thirds split the written lines in order into beginning, middle, and end.",
    limits:
      "Density counts the vocabulary the lexicon knows, not the pictures a reader forms: one exact image can carry a stanza, and a line of listed words can stay plain statement. Blank lines neither extend nor break a gap or cluster; the reading follows written lines in order.",
    example: "the river, the road, the shut door / then only the waiting",
  }),
  feature({
    id: "concrete-abstract-balance",
    name: "Concrete and abstract balance",
    tradition:
      "the show-and-tell distinction in writing practice, and the older rhetorical account of abstract terms set beside pictured things",
    definition:
      "The balance between pictured things and named abstractions — grief, hope, time, freedom — and whether the abstractions stand near concrete words or on their own. Lines divide into concrete only, abstract only, both, and neither.",
    detection:
      "Concrete words come from the image lexicon; abstract words from an authored abstract list, inflections folded back the same way. A word on both lists (\"home\", \"silence\") counts as both and is reported openly. Each abstract occurrence records whether a concrete word stands in the same written line, in a neighbouring written line, in both places, or in neither.",
    limits:
      "The lists are a starting vocabulary, not a concreteness scale: a word's work depends on its line, and an abstract word can picture by context while a concrete word can name plainly. Neighbouring means the written lines either side, however long they are; the writer's sense of nearness overrules it.",
    example: "grief at the kitchen table, hope by the door",
  }),
  feature({
    id: "particular-detail",
    name: "Particular detail",
    tradition:
      "the particularizing detail of imagist and realist practice: the color, material, number, or name that makes one pictured thing this thing and no other",
    definition:
      "The words that pin an image down — colors, materials, scale and shape, numbers and measurements, and proper names — as against the general noun they particularize: not a door, but the blue door, the third door, Mara's door.",
    detection:
      "Colors, materials, scale-and-shape words, number words, and measurement words are matched against authored lists with inflections folded back (\"wooden\" to wood, \"golden\" to gold); digits count as numbers. A proper-name candidate is a capitalized word that does not open a line or a sentence and is not written in all capitals.",
    limits:
      "Candidates are read from shape, not from sense: \"one\" can be a pronoun, a capitalized word can open a quoted sentence the line break hides, and a color word can be a surname. The lists are a starting stock of common detail words; a trade's or a place's own particulars stay invisible until the writer adds them.",
    example: "three blue cups on Mara's wooden table",
  }),
  feature({
    id: "image-recurrence",
    name: "Image recurrence",
    tradition:
      "the returning motif at word level: one pictured thing named again and again until it carries the piece, against a vocabulary that keeps introducing new pictures",
    definition:
      "Which image words return and which appear once, how much of the imagery the returning words carry, how long a word can be absent before it comes back, and where new image words are introduced across the lines.",
    detection:
      "Concrete words are counted by base form, so \"river\" and \"rivers\" are one returning word. A word that returns after an absence of at least two written lines is counted as returning, with its longest absence. Each written line also reports how many image words it introduces for the first time and the running total of distinct image words.",
    limits:
      "Returning spelling is not the same as a returning picture: three different rivers count as one word returning, and one river renamed each time — water, current, stream — counts as three new words. The field-level reading in metaphor depth covers that second shape.",
    example: "the river again, the river at the road, the river home",
  }),
  feature({
    id: "kinetic-and-still",
    name: "Kinetic and still imagery",
    tradition:
      "the moving and the resting image in lyric and narrative practice: scenes that travel, fall, and chase against scenes held still for looking at",
    definition:
      "Whether the imagery moves or rests. Motion words (run, fall, drift, chase) and stillness words (still, silent, frozen, waiting) divide lines into moving only, resting only, both at once, and neither.",
    detection:
      "Words are matched against authored motion and stillness lists with inflections and common irregular past forms folded back (\"ran\" to run, \"fell\" to fall, \"sat\" to sit). A word the writer adds to both lists counts in both, openly.",
    limits:
      "The lists read vocabulary, not staging: \"still\" can mean \"even now\", \"waiting\" can be the most charged action in a piece, and a motion verb in a negated or imagined clause moves nothing on the page. The counts describe the words present; the scene's actual movement is the writer's knowledge.",
    example: "she ran past the still water, then sat and waited",
  }),
  feature({
    id: "sensory-breadth",
    name: "Sensory breadth",
    tradition:
      "imagery practice addressed to the senses: pictures that speak to one sense at a time against lines where several senses arrive together",
    definition:
      "How many distinct sensory channels — sight, sound, touch, taste, smell, temperature, motion, pain — a line carries at once, and how the lines distribute from no channel the lexicon knows through single-channel lines to lines carrying several.",
    detection:
      "Words are matched against the authored sensory lexicon shared with metaphor depth; a word can carry several channels (\"sweet\" is taste and smell). Breadth is the number of distinct channels present on a line, however many words carry each one.",
    limits:
      "Breadth counts channels present, not how fully any one sense is pictured, and a listed word keeps its channels even in a plain use. Metaphor depth reads the channels themselves, including adjacent words whose channels cross; this reading is the per-line breadth distribution.",
    example: "a loud red bell in the cold sweet air",
  }),
];

export const IMAGERY_DEPTH_FEATURE_IDS: readonly ImageryDepthFeatureId[] =
  IMAGERY_DEPTH_FEATURES.map((f) => f.id);

export function getImageryDepthFeature(
  id: string,
): ImageryDepthFeature | null {
  return IMAGERY_DEPTH_FEATURES.find((f) => f.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Particular-detail catalog                                           */
/* ------------------------------------------------------------------ */

export type DetailCategoryId =
  | "color"
  | "material"
  | "scale-and-shape"
  | "number"
  | "measurement"
  | "proper-name";

export interface DetailCategory {
  id: DetailCategoryId;
  name: string;
  description: string;
  /** Base forms; ordinary inflections are folded back to these. */
  words: readonly string[];
  provenance: Provenance;
}

export const IMAGERY_LEXICON_PROVENANCE: Provenance = {
  ...ORIGINAL_PROVENANCE,
  version: IMAGERY_DEPTH_VERSION,
  note: "Original authored starting vocabulary of detail, motion, and stillness words; a writer-extensible list, not a dictionary.",
};

function detailCategory(
  id: DetailCategoryId,
  name: string,
  description: string,
  words: readonly string[],
): DetailCategory {
  return { id, name, description, words, provenance: IMAGERY_LEXICON_PROVENANCE };
}

export const DETAIL_CATEGORIES: readonly DetailCategory[] = [
  detailCategory("color", "Color", "Hues and shades that fix how a thing looks.", [
    "red", "blue", "green", "yellow", "orange", "purple", "pink", "brown",
    "black", "white", "gray", "grey", "gold", "golden", "silver", "crimson",
    "scarlet", "violet", "indigo", "turquoise", "teal", "magenta", "maroon",
    "olive", "beige", "cream", "ivory", "amber", "copper", "bronze",
    "charcoal", "slate", "rust", "mustard", "lavender", "lilac", "rose",
    "peach", "coral", "mint", "navy", "burgundy", "khaki", "tan", "blond",
    "blonde", "auburn", "pale", "dark", "bright", "vivid", "faded",
  ]),
  detailCategory("material", "Material", "What a pictured thing is made of.", [
    "wood", "wooden", "iron", "steel", "glass", "leather", "silk", "silky",
    "cotton", "wool", "woolen", "stone", "marble", "brass", "copper",
    "silver", "gold", "golden", "plastic", "paper", "clay", "bronze",
    "ivory", "velvet", "denim", "linen", "canvas", "rubber", "ceramic",
    "porcelain", "crystal", "diamond", "pearl", "bone", "horn", "feather",
    "fur", "straw", "bamboo", "oak", "pine", "cedar", "mahogany", "granite",
    "concrete", "brick", "tin", "lead", "zinc", "aluminum", "aluminium",
    "chrome", "wax", "soap", "ice", "snow",
  ]),
  detailCategory(
    "scale-and-shape",
    "Scale and shape",
    "Size, extent, and outline words that fix a thing's proportions.",
    [
      "small", "tiny", "little", "huge", "vast", "enormous", "giant",
      "narrow", "wide", "broad", "tall", "short", "long", "deep", "shallow",
      "thick", "thin", "heavy", "light", "round", "square", "triangular",
      "oval", "sharp", "blunt", "pointed", "flat", "curved", "straight",
      "crooked", "bent", "twisted", "smooth", "rough", "soft", "hard",
      "full", "empty", "half", "double", "single", "pair", "twin",
      "endless", "boundless", "cramped", "spacious", "steep", "gentle",
    ],
  ),
  detailCategory(
    "number",
    "Number",
    "Counted things: number words, ordinals, and digits as written.",
    [
      "one", "two", "three", "four", "five", "six", "seven", "eight",
      "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen",
      "sixteen", "seventeen", "eighteen", "nineteen", "twenty", "thirty",
      "forty", "fifty", "sixty", "seventy", "eighty", "ninety", "hundred",
      "thousand", "million", "billion", "dozen", "first", "second",
      "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth",
      "tenth", "twelfth", "twentieth", "hundredth", "once", "twice",
      "thrice", "single", "double", "triple", "pair", "couple",
    ],
  ),
  detailCategory(
    "measurement",
    "Measurement",
    "Units of length, weight, volume, and time that fix an amount.",
    [
      "inch", "foot", "yard", "mile", "meter", "metre", "centimeter",
      "centimetre", "kilometer", "kilometre", "millimeter", "millimetre",
      "pound", "ounce", "gram", "kilogram", "ton", "tonne", "liter",
      "litre", "gallon", "pint", "quart", "cup", "spoonful", "handful",
      "acre", "hectare", "degree", "percent", "second", "minute", "hour",
      "day", "week", "month", "year", "decade", "century", "moment",
      "instant", "span", "pace", "stride", "armful", "mouthful",
    ],
  ),
  detailCategory(
    "proper-name",
    "Proper name",
    "Capitalized names mid-line: people, places, and named things. Read from capitalization, not from a word list.",
    [],
  ),
];

export const DETAIL_CATEGORY_IDS: readonly DetailCategoryId[] =
  DETAIL_CATEGORIES.map((c) => c.id);

export function getDetailCategory(id: string): DetailCategory | null {
  return DETAIL_CATEGORIES.find((c) => c.id === id) ?? null;
}

export function isDetailCategoryId(id: string): id is DetailCategoryId {
  return DETAIL_CATEGORY_IDS.includes(id as DetailCategoryId);
}

/* ------------------------------------------------------------------ */
/* Kinetic and still lexicons                                          */
/* ------------------------------------------------------------------ */

/** Motion words: pictured movement, travel, and impact. */
export const KINETIC_WORDS: readonly string[] = [
  "run", "rush", "fall", "rise", "spin", "drift", "climb", "dive",
  "leap", "jump", "chase", "flee", "flow", "pour", "spill", "shake",
  "tremble", "sway", "roll", "slide", "glide", "soar", "fly", "crawl",
  "swim", "sink", "float", "dance", "twirl", "whirl", "swirl", "flutter",
  "wave", "pound", "strike", "kick", "throw", "catch", "pull", "push",
  "drag", "carry", "wander", "roam", "travel", "return", "arrive",
  "depart", "race", "dash", "hurry", "march", "stride", "step", "walk",
  "ride", "drive", "sail", "row", "swing", "rock", "bounce", "tumble",
  "stumble", "creep", "sneak", "charge", "attack", "escape", "follow",
  "lead", "guide", "knock", "slam", "crash", "burst", "break", "tear",
  "cut", "hit", "beat", "tap", "nod", "bow", "bend", "stretch", "reach",
  "grab", "lift", "drop", "shove", "yank", "twist", "turn",
  "circle", "orbit", "pulse", "throb", "flicker", "spark",
  "burn", "blaze", "melt", "freeze", "thaw", "grow", "bloom", "wither",
];

/** Stillness words: pictured rest, holding, and watching. */
export const STILL_WORDS: readonly string[] = [
  "still", "silent", "silence", "quiet", "frozen", "motionless", "calm",
  "steady", "fixed", "rooted", "seated", "sleep", "wait", "watch",
  "listen", "held", "hold", "paused", "pause", "rest", "stay", "remain",
  "linger", "hover", "hang", "sit", "stand", "lie", "lean", "stare",
  "gaze", "breathe", "dream",
  "hush", "hushed", "mute", "dormant", "idle", "empty", "bare", "plain",
  "level", "flat", "smooth", "settled", "anchored", "moored", "parked",
  "stored", "kept", "hidden", "buried", "sealed", "locked", "shut",
  "closed", "open", "patient", "patiently",
];

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

export interface ImageryDepthLineInput {
  text: string;
  /** Speaker/voice label as the writer assigned it. */
  voice?: string;
  /** Section label as written, e.g. "Verse 1", "Hook". */
  section?: string;
  /** Stanza the line belongs to, when the caller tracks it. */
  stanzaIndex?: number;
}

export interface ImageryDepthInput {
  lines: readonly (string | ImageryDepthLineInput)[];
  /** Writer-added concrete image words for this reading only. */
  additionalConcreteWords?: readonly string[];
  /** Writer-added abstract words for this reading only. */
  additionalAbstractWords?: readonly string[];
  /** Writer-added detail words by category for this reading only. */
  additionalDetailWords?: Partial<Record<DetailCategoryId, readonly string[]>>;
  /** Writer-added motion words for this reading only. */
  additionalKineticWords?: readonly string[];
  /** Writer-added stillness words for this reading only. */
  additionalStillWords?: readonly string[];
  /**
   * Words to leave out of every lexicon for this reading — for a
   * word the writer uses in a sense the lexicon does not mean.
   */
  excludedWords?: readonly string[];
}

/** Lines as an input object, a bare line list, or one text block. */
export type ImageryDepthTextInput =
  | string
  | readonly string[]
  | ImageryDepthInput;

/** Lowercase a word and strip a trailing possessive. */
export function normalizeImageryWord(word: string): string {
  return normalizeMetaphorWord(word);
}

const EXTRA_BASES: Readonly<Record<string, string>> = {
  fell: "fall", ran: "run", rode: "ride", shook: "shake", tore: "tear",
  sat: "sit", stood: "stand", lay: "lie", lain: "lie", hid: "hide",
  hidden: "hide", kept: "keep", held: "hold", slept: "sleep",
  dreamt: "dream", hung: "hang", spun: "spin", swung: "swing",
  crept: "creep", fled: "flee", drove: "drive", rose: "rise",
  sank: "sink", swam: "swim", flew: "fly", broke: "break",
  feet: "foot", teeth: "tooth", children: "child", men: "man",
  women: "woman", leaves: "leaf", wolves: "wolf", knives: "knife",
  ashes: "ash", dying: "die", lying: "lie", tying: "tie",
  fiery: "fire", crossroads: "crossroad",
};

/**
 * Candidate base forms for a word, most literal first: the word
 * itself, an irregular base where one is listed, then the ordinary
 * English inflections folded back. Lexicon lookup tries each.
 */
export function imageryWordBases(word: string): string[] {
  const normalized = normalizeImageryWord(word);
  if (!normalized) return [];
  const bases: string[] = [];
  const add = (candidate: string | null | undefined) => {
    if (candidate && candidate.length >= 2 && !bases.includes(candidate)) {
      bases.push(candidate);
    }
  };
  add(normalized);
  add(EXTRA_BASES[normalized]);
  for (const base of metaphorWordBases(normalized)) add(base);
  return bases;
}

/* ------------------------------------------------------------------ */
/* Parsing and classification                                          */
/* ------------------------------------------------------------------ */

interface Token {
  /** The token as written. */
  text: string;
  normalized: string;
  bases: readonly string[];
  lineIndex: number;
  /** Position among the line's tokens, digits included. */
  tokenIndex: number;
  start: number;
  end: number;
  isNumber: boolean;
  /** Capitalized, not line- or sentence-opening, not all capitals. */
  properNameCandidate: boolean;
  concrete: boolean;
  abstract: boolean;
  domains: readonly ImageDomainId[];
  detailCategories: readonly DetailCategoryId[];
  kinetic: boolean;
  still: boolean;
  sensoryChannels: readonly SensoryChannelId[];
  /** First base the concrete lexicon matched, when any. */
  concreteBase: string | null;
  abstractBase: string | null;
  detailBase: string | null;
  kineticBase: string | null;
  stillBase: string | null;
}

interface ParsedLine {
  index: number;
  text: string;
  section: string | null;
  voice: string | null;
  stanzaIndex: number | null;
  tokens: readonly Token[];
  written: boolean;
  /** Position among written lines; -1 for blank lines. */
  writtenOrdinal: number;
}

interface Lexicon {
  domainByBase: ReadonlyMap<string, readonly ImageDomainId[]>;
  concreteWords: ReadonlySet<string>;
  abstractWords: ReadonlySet<string>;
  detailByBase: ReadonlyMap<string, readonly DetailCategoryId[]>;
  kineticWords: ReadonlySet<string>;
  stillWords: ReadonlySet<string>;
  sensoryByBase: ReadonlyMap<string, readonly SensoryChannelId[]>;
  excluded: ReadonlySet<string>;
  notes: readonly string[];
}

interface ParsedInput {
  lines: readonly ParsedLine[];
  writtenLines: readonly ParsedLine[];
  lexicon: Lexicon;
}

function wordSet(
  words: readonly string[],
  excluded: ReadonlySet<string>,
  notes: string[],
  label: string,
): Set<string> {
  const set = new Set<string>();
  for (const word of words) {
    const base = normalizeImageryWord(word);
    if (!base) continue;
    if (base.includes(" ")) {
      notes.push(
        `The additional ${label} word "${word}" contains a space and was left out; lexicon entries are single words.`,
      );
      continue;
    }
    if (!excluded.has(base)) set.add(base);
  }
  return set;
}

function buildLexicon(input: ImageryDepthInput): Lexicon {
  const notes: string[] = [];
  const excluded = new Set<string>();
  for (const word of input.excludedWords ?? []) {
    const normalized = normalizeImageryWord(word);
    if (normalized) excluded.add(normalized);
  }
  if (excluded.size > 0) {
    notes.push(
      `${excluded.size} excluded ${excluded.size === 1 ? "word was" : "words were"} left out of every lexicon for this reading: ${[...excluded].sort().join(", ")}.`,
    );
  }

  const domainMap = new Map<string, ImageDomainId[]>();
  for (const domain of IMAGE_DOMAINS) {
    for (const word of domain.words) {
      const base = normalizeImageryWord(word);
      if (!base || excluded.has(base)) continue;
      const existing = domainMap.get(base) ?? [];
      if (!existing.includes(domain.id)) {
        existing.push(domain.id);
        domainMap.set(base, existing);
      }
    }
  }
  for (const [base, ids] of domainMap) {
    domainMap.set(base, IMAGE_DOMAIN_IDS.filter((id) => ids.includes(id)));
  }

  const concreteWords = new Set<string>(domainMap.keys());
  for (const word of wordSet(
    input.additionalConcreteWords ?? [],
    excluded,
    notes,
    "concrete",
  )) {
    concreteWords.add(word);
  }

  const abstractWords = wordSet(
    ABSTRACT_TENOR_WORDS,
    excluded,
    notes,
    "abstract",
  );
  for (const word of wordSet(
    input.additionalAbstractWords ?? [],
    excluded,
    notes,
    "abstract",
  )) {
    abstractWords.add(word);
  }

  const detailMap = new Map<string, DetailCategoryId[]>();
  const addDetail = (word: string, category: DetailCategoryId) => {
    const base = normalizeImageryWord(word);
    if (!base || base.includes(" ") || excluded.has(base)) return;
    const existing = detailMap.get(base) ?? [];
    if (!existing.includes(category)) {
      existing.push(category);
      detailMap.set(base, existing);
    }
  };
  for (const category of DETAIL_CATEGORIES) {
    for (const word of category.words) addDetail(word, category.id);
  }
  for (const [categoryId, words] of Object.entries(
    input.additionalDetailWords ?? {},
  )) {
    if (!isDetailCategoryId(categoryId)) {
      notes.push(
        `Additional detail words for the unknown category "${categoryId}" were left out; the categories are: ${DETAIL_CATEGORY_IDS.join(", ")}.`,
      );
      continue;
    }
    for (const word of words ?? []) {
      if (normalizeImageryWord(word).includes(" ")) {
        notes.push(
          `The additional detail word "${word}" contains a space and was left out; lexicon entries are single words.`,
        );
        continue;
      }
      addDetail(word, categoryId);
    }
  }
  for (const [base, ids] of detailMap) {
    detailMap.set(base, DETAIL_CATEGORY_IDS.filter((id) => ids.includes(id)));
  }

  const kineticWords = wordSet(KINETIC_WORDS, excluded, notes, "motion");
  for (const word of wordSet(
    input.additionalKineticWords ?? [],
    excluded,
    notes,
    "motion",
  )) {
    kineticWords.add(word);
  }
  const stillWords = wordSet(STILL_WORDS, excluded, notes, "stillness");
  for (const word of wordSet(
    input.additionalStillWords ?? [],
    excluded,
    notes,
    "stillness",
  )) {
    stillWords.add(word);
  }

  const sensoryMap = new Map<string, SensoryChannelId[]>();
  for (const channel of SENSORY_CHANNELS) {
    for (const word of channel.words) {
      const base = normalizeImageryWord(word);
      if (!base || excluded.has(base)) continue;
      const existing = sensoryMap.get(base) ?? [];
      if (!existing.includes(channel.id)) {
        existing.push(channel.id);
        sensoryMap.set(base, existing);
      }
    }
  }
  for (const [base, ids] of sensoryMap) {
    sensoryMap.set(
      base,
      SENSORY_CHANNEL_IDS.filter((id) => ids.includes(id)),
    );
  }

  return {
    domainByBase: domainMap,
    concreteWords,
    abstractWords,
    detailByBase: detailMap,
    kineticWords,
    stillWords,
    sensoryByBase: sensoryMap,
    excluded,
    notes,
  };
}

const TOKEN_PATTERN =
  /[A-Za-zÀ-ÖØ-öø-ÿ]+(?:['’][A-Za-zÀ-ÖØ-öø-ÿ]+)?|\d+(?:[.,]\d+)?/g;

function isExcludedToken(
  normalized: string,
  bases: readonly string[],
  lexicon: Lexicon,
): boolean {
  return (
    lexicon.excluded.has(normalized) ||
    bases.some((base) => lexicon.excluded.has(base))
  );
}

/**
 * The shortest matching base, so inflected and derived spellings
 * fold to one word ("waiting" and "waited" both read as wait,
 * "golden" as gold) even where a list carries both forms.
 */
function firstMatchingBase(
  bases: readonly string[],
  words: ReadonlySet<string>,
): string | null {
  let best: string | null = null;
  for (const base of bases) {
    if (words.has(base) && (best === null || base.length < best.length)) {
      best = base;
    }
  }
  return best;
}

function classifyToken(
  token: Omit<
    Token,
    | "concrete"
    | "abstract"
    | "domains"
    | "detailCategories"
    | "kinetic"
    | "still"
    | "sensoryChannels"
    | "concreteBase"
    | "abstractBase"
    | "detailBase"
    | "kineticBase"
    | "stillBase"
  >,
  lexicon: Lexicon,
): Token {
  if (token.isNumber) {
    return {
      ...token,
      concrete: false,
      abstract: false,
      domains: [],
      detailCategories: ["number"],
      kinetic: false,
      still: false,
      sensoryChannels: [],
      concreteBase: null,
      abstractBase: null,
      detailBase: token.normalized,
      kineticBase: null,
      stillBase: null,
    };
  }
  const excluded = isExcludedToken(token.normalized, token.bases, lexicon);
  if (excluded) {
    return {
      ...token,
      properNameCandidate: false,
      concrete: false,
      abstract: false,
      domains: [],
      detailCategories: [],
      kinetic: false,
      still: false,
      sensoryChannels: [],
      concreteBase: null,
      abstractBase: null,
      detailBase: null,
      kineticBase: null,
      stillBase: null,
    };
  }
  const concreteBase = firstMatchingBase(token.bases, lexicon.concreteWords);
  const abstractBase = firstMatchingBase(token.bases, lexicon.abstractWords);
  const kineticBase = firstMatchingBase(token.bases, lexicon.kineticWords);
  const stillBase = firstMatchingBase(token.bases, lexicon.stillWords);

  const domainSet = new Set<ImageDomainId>();
  for (const base of token.bases) {
    for (const id of lexicon.domainByBase.get(base) ?? []) domainSet.add(id);
  }
  const detailSet = new Set<DetailCategoryId>();
  let detailBase: string | null = null;
  for (const base of token.bases) {
    const categories = lexicon.detailByBase.get(base);
    if (categories && categories.length > 0) {
      if (detailBase === null || base.length < detailBase.length) {
        detailBase = base;
      }
      for (const id of categories) detailSet.add(id);
    }
  }
  if (token.properNameCandidate) {
    detailSet.add("proper-name");
    if (detailBase === null) detailBase = token.normalized;
  }
  const sensorySet = new Set<SensoryChannelId>();
  for (const base of token.bases) {
    for (const id of lexicon.sensoryByBase.get(base) ?? []) sensorySet.add(id);
  }

  return {
    ...token,
    concrete: concreteBase !== null,
    abstract: abstractBase !== null,
    domains: IMAGE_DOMAIN_IDS.filter((id) => domainSet.has(id)),
    detailCategories: DETAIL_CATEGORY_IDS.filter((id) => detailSet.has(id)),
    kinetic: kineticBase !== null,
    still: stillBase !== null,
    sensoryChannels: SENSORY_CHANNEL_IDS.filter((id) => sensorySet.has(id)),
    concreteBase,
    abstractBase,
    detailBase,
    kineticBase,
    stillBase,
  };
}

function tokenizeLine(
  text: string,
  lineIndex: number,
  lexicon: Lexicon,
): Token[] {
  const tokens: Token[] = [];
  let previousEnd = 0;
  let wordTokensSeen = 0;
  for (const match of text.matchAll(TOKEN_PATTERN)) {
    const raw = match[0];
    const start = match.index ?? 0;
    const isNumber = /^\d/.test(raw);
    const between = text.slice(previousEnd, start);
    const opensSentence =
      wordTokensSeen === 0 || /[.!?…]["'”’)]*\s*$/.test(between);
    const capitalized = /^[A-ZÀ-ÖØ-Þ]/.test(raw);
    const allCapitals = raw.length > 1 && raw === raw.toUpperCase();
    const properNameCandidate =
      !isNumber &&
      capitalized &&
      !allCapitals &&
      !opensSentence &&
      normalizeImageryWord(raw) !== "i";
    const normalized = isNumber ? raw : normalizeImageryWord(raw);
    tokens.push(
      classifyToken(
        {
          text: raw,
          normalized,
          bases: isNumber ? [raw] : imageryWordBases(raw),
          lineIndex,
          tokenIndex: tokens.length,
          start,
          end: start + raw.length,
          isNumber,
          properNameCandidate,
        },
        lexicon,
      ),
    );
    if (!isNumber) wordTokensSeen++;
    previousEnd = start + raw.length;
  }
  return tokens;
}

function normalizeInput(input: ImageryDepthTextInput): ImageryDepthInput {
  if (typeof input === "string") return { lines: input.split("\n") };
  if ("lines" in input) return input;
  return { lines: input };
}

function parseInput(rawInput: ImageryDepthTextInput): ParsedInput {
  const input = normalizeInput(rawInput);
  const lexicon = buildLexicon(input);
  let writtenOrdinal = 0;
  const lines: ParsedLine[] = (input.lines ?? []).map((line, index) => {
    const text = typeof line === "string" ? line : (line?.text ?? "");
    const tokens = tokenizeLine(text, index, lexicon);
    const written = tokens.length > 0;
    return {
      index,
      text,
      section:
        typeof line === "string" ? null : (line?.section?.trim() || null),
      voice: typeof line === "string" ? null : (line?.voice?.trim() || null),
      stanzaIndex:
        typeof line === "string" ? null : (line?.stanzaIndex ?? null),
      tokens,
      written,
      writtenOrdinal: written ? writtenOrdinal++ : -1,
    };
  });
  return {
    lines,
    writtenLines: lines.filter((line) => line.written),
    lexicon,
  };
}

/* ------------------------------------------------------------------ */
/* Single-word classification                                          */
/* ------------------------------------------------------------------ */

export interface ImageryWordClassification {
  word: string;
  normalized: string;
  /** First base any lexicon matched; the normalized word when none did. */
  baseWord: string;
  concrete: boolean;
  abstract: boolean;
  domains: readonly ImageDomainId[];
  detailCategories: readonly DetailCategoryId[];
  kinetic: boolean;
  still: boolean;
  sensoryChannels: readonly SensoryChannelId[];
}

/**
 * How the lexicons read one word on its own. Proper-name reading
 * needs a line around the word, so it never appears here.
 */
export function classifyImageryWord(
  word: string,
  options: Omit<ImageryDepthInput, "lines"> = {},
): ImageryWordClassification {
  const lexicon = buildLexicon({ lines: [], ...options });
  const isNumber = /^\d+(?:[.,]\d+)?$/.test(word.trim());
  const token = classifyToken(
    {
      text: word.trim(),
      normalized: isNumber ? word.trim() : normalizeImageryWord(word),
      bases: isNumber ? [word.trim()] : imageryWordBases(word),
      lineIndex: 0,
      tokenIndex: 0,
      start: 0,
      end: word.trim().length,
      isNumber,
      properNameCandidate: false,
    },
    lexicon,
  );
  return {
    word,
    normalized: token.normalized,
    baseWord:
      token.concreteBase ??
      token.abstractBase ??
      token.detailBase ??
      token.kineticBase ??
      token.stillBase ??
      token.normalized,
    concrete: token.concrete,
    abstract: token.abstract,
    domains: token.domains,
    detailCategories: token.detailCategories,
    kinetic: token.kinetic,
    still: token.still,
    sensoryChannels: token.sensoryChannels,
  };
}

/* ------------------------------------------------------------------ */
/* Shared counting helpers                                             */
/* ------------------------------------------------------------------ */

function share(part: number, whole: number): number {
  return whole === 0 ? 0 : part / whole;
}

function per100(part: number, whole: number): number {
  return whole === 0 ? 0 : (part / whole) * 100;
}

function plural(count: number, singular: string, pluralForm?: string): string {
  return count === 1 ? singular : (pluralForm ?? `${singular}s`);
}

export interface ImageryWordCount {
  word: string;
  count: number;
}

/** Word counts sorted by count descending, then alphabetically. */
function sortedWordCounts(
  counts: ReadonlyMap<string, number>,
): ImageryWordCount[] {
  return [...counts.entries()]
    .filter(([, count]) => count > 0)
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
}

function countBases(
  tokens: readonly Token[],
  baseOf: (token: Token) => string | null,
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const token of tokens) {
    const base = baseOf(token);
    if (base) counts.set(base, (counts.get(base) ?? 0) + 1);
  }
  return counts;
}

function allTokens(parsed: ParsedInput): Token[] {
  return parsed.writtenLines.flatMap((line) => [...line.tokens]);
}

function wordTokensOf(line: ParsedLine): Token[] {
  return line.tokens.filter((token) => !token.isNumber);
}

/* ------------------------------------------------------------------ */
/* Density and distribution                                            */
/* ------------------------------------------------------------------ */

export type ImageryLineKind = "concrete" | "abstract" | "mixed" | "neither";

export interface ImageryLineProfile {
  lineIndex: number;
  section: string | null;
  voice: string | null;
  stanzaIndex: number | null;
  wordCount: number;
  /** Tokens including digits. */
  tokenCount: number;
  concreteCount: number;
  abstractCount: number;
  detailCount: number;
  kineticCount: number;
  stillCount: number;
  sensoryBreadth: number;
  concretePer100Words: number;
  /** Concrete words on the line, by base form, in written order. */
  concreteWords: readonly string[];
  abstractWords: readonly string[];
  kind: ImageryLineKind;
  dense: boolean;
}

function lineKind(concreteCount: number, abstractCount: number): ImageryLineKind {
  if (concreteCount > 0 && abstractCount > 0) return "mixed";
  if (concreteCount > 0) return "concrete";
  if (abstractCount > 0) return "abstract";
  return "neither";
}

function profileLine(line: ParsedLine): ImageryLineProfile {
  const words = wordTokensOf(line);
  const concrete = line.tokens.filter((t) => t.concrete);
  const abstract = line.tokens.filter((t) => t.abstract);
  const channels = new Set<SensoryChannelId>();
  for (const token of line.tokens) {
    for (const id of token.sensoryChannels) channels.add(id);
  }
  return {
    lineIndex: line.index,
    section: line.section,
    voice: line.voice,
    stanzaIndex: line.stanzaIndex,
    wordCount: words.length,
    tokenCount: line.tokens.length,
    concreteCount: concrete.length,
    abstractCount: abstract.length,
    detailCount: line.tokens.filter((t) => t.detailCategories.length > 0)
      .length,
    kineticCount: line.tokens.filter((t) => t.kinetic).length,
    stillCount: line.tokens.filter((t) => t.still).length,
    sensoryBreadth: channels.size,
    concretePer100Words: per100(concrete.length, words.length),
    concreteWords: concrete.map((t) => t.concreteBase ?? t.normalized),
    abstractWords: abstract.map((t) => t.abstractBase ?? t.normalized),
    kind: lineKind(concrete.length, abstract.length),
    dense: concrete.length >= DENSE_LINE_CONCRETE_THRESHOLD,
  };
}

export interface ImageGap {
  startLineIndex: number;
  endLineIndex: number;
  /** Consecutive written lines with no concrete word the lexicon knows. */
  length: number;
  lineIndices: readonly number[];
  touchesStart: boolean;
  touchesEnd: boolean;
}

export interface ImageCluster {
  startLineIndex: number;
  endLineIndex: number;
  /** Consecutive dense written lines. */
  length: number;
  lineIndices: readonly number[];
  concreteCount: number;
}

export type ImageryThirdId = "beginning" | "middle" | "end";

export interface ImageryThirdProfile {
  part: ImageryThirdId;
  writtenLineCount: number;
  wordCount: number;
  concreteCount: number;
  abstractCount: number;
  detailCount: number;
  concretePer100Words: number;
  imageBearingLineCount: number;
  lineIndices: readonly number[];
}

export interface ImageryGroupProfile {
  /** Section or voice label; null for lines with no such label. */
  label: string | null;
  writtenLineCount: number;
  wordCount: number;
  concreteCount: number;
  abstractCount: number;
  detailCount: number;
  kineticCount: number;
  stillCount: number;
  concretePer100Words: number;
  imageBearingLineCount: number;
  imageBearingShare: number;
  lineIndices: readonly number[];
}

function groupProfiles(
  parsed: ParsedInput,
  profiles: readonly ImageryLineProfile[],
  labelOf: (line: ParsedLine) => string | null,
): ImageryGroupProfile[] {
  const order: (string | null)[] = [];
  const byLabel = new Map<string | null, ImageryLineProfile[]>();
  parsed.writtenLines.forEach((line, i) => {
    const label = labelOf(line);
    if (!byLabel.has(label)) {
      byLabel.set(label, []);
      order.push(label);
    }
    byLabel.get(label)?.push(profiles[i]);
  });
  return order.map((label) => {
    const group = byLabel.get(label) ?? [];
    const wordCount = group.reduce((sum, p) => sum + p.wordCount, 0);
    const concreteCount = group.reduce((sum, p) => sum + p.concreteCount, 0);
    const imageBearing = group.filter((p) => p.concreteCount > 0).length;
    return {
      label,
      writtenLineCount: group.length,
      wordCount,
      concreteCount,
      abstractCount: group.reduce((sum, p) => sum + p.abstractCount, 0),
      detailCount: group.reduce((sum, p) => sum + p.detailCount, 0),
      kineticCount: group.reduce((sum, p) => sum + p.kineticCount, 0),
      stillCount: group.reduce((sum, p) => sum + p.stillCount, 0),
      concretePer100Words: per100(concreteCount, wordCount),
      imageBearingLineCount: imageBearing,
      imageBearingShare: share(imageBearing, group.length),
      lineIndices: group.map((p) => p.lineIndex),
    };
  });
}

export interface ImageryDensityResult {
  writtenLineCount: number;
  wordCount: number;
  tokenCount: number;
  concreteCount: number;
  abstractCount: number;
  detailCount: number;
  concretePer100Words: number;
  /** Share of written words the image lexicon knows. */
  concreteShareOfWords: number;
  imageBearingLineCount: number;
  imageBearingShare: number;
  abstractBearingLineCount: number;
  detailBearingLineCount: number;
  denseLineCount: number;
  denseLineIndices: readonly number[];
  lines: readonly ImageryLineProfile[];
  /** Stretches without a concrete word, longest first. */
  gaps: readonly ImageGap[];
  longestGap: ImageGap | null;
  clusters: readonly ImageCluster[];
  thirds: readonly ImageryThirdProfile[];
  openingLineIndex: number | null;
  closingLineIndex: number | null;
  openingHasConcrete: boolean;
  closingHasConcrete: boolean;
  sections: readonly ImageryGroupProfile[];
  voices: readonly ImageryGroupProfile[];
  notes: readonly string[];
}

function densityResult(parsed: ParsedInput): ImageryDensityResult {
  const profiles = parsed.writtenLines.map(profileLine);
  const wordCount = profiles.reduce((sum, p) => sum + p.wordCount, 0);
  const concreteCount = profiles.reduce((sum, p) => sum + p.concreteCount, 0);

  const gaps: ImageGap[] = [];
  let gapStart: number | null = null;
  const closeGap = (endOrdinal: number) => {
    if (gapStart === null) return;
    const slice = profiles.slice(gapStart, endOrdinal + 1);
    gaps.push({
      startLineIndex: slice[0].lineIndex,
      endLineIndex: slice[slice.length - 1].lineIndex,
      length: slice.length,
      lineIndices: slice.map((p) => p.lineIndex),
      touchesStart: gapStart === 0,
      touchesEnd: endOrdinal === profiles.length - 1,
    });
    gapStart = null;
  };
  profiles.forEach((profile, ordinal) => {
    if (profile.concreteCount === 0) {
      if (gapStart === null) gapStart = ordinal;
    } else {
      closeGap(ordinal - 1);
    }
  });
  closeGap(profiles.length - 1);
  gaps.sort(
    (a, b) => b.length - a.length || a.startLineIndex - b.startLineIndex,
  );

  const clusters: ImageCluster[] = [];
  let clusterStart: number | null = null;
  const closeCluster = (endOrdinal: number) => {
    if (clusterStart === null) return;
    const slice = profiles.slice(clusterStart, endOrdinal + 1);
    if (slice.length >= IMAGE_CLUSTER_MIN_LINES) {
      clusters.push({
        startLineIndex: slice[0].lineIndex,
        endLineIndex: slice[slice.length - 1].lineIndex,
        length: slice.length,
        lineIndices: slice.map((p) => p.lineIndex),
        concreteCount: slice.reduce((sum, p) => sum + p.concreteCount, 0),
      });
    }
    clusterStart = null;
  };
  profiles.forEach((profile, ordinal) => {
    if (profile.dense) {
      if (clusterStart === null) clusterStart = ordinal;
    } else {
      closeCluster(ordinal - 1);
    }
  });
  closeCluster(profiles.length - 1);

  const thirdIds: ImageryThirdId[] = ["beginning", "middle", "end"];
  const thirds = thirdIds.map((part, partIndex) => {
    const slice = profiles.filter(
      (_, ordinal) =>
        profiles.length > 0 &&
        Math.min(2, Math.floor((ordinal * 3) / profiles.length)) ===
          partIndex,
    );
    const thirdWords = slice.reduce((sum, p) => sum + p.wordCount, 0);
    const thirdConcrete = slice.reduce((sum, p) => sum + p.concreteCount, 0);
    return {
      part,
      writtenLineCount: slice.length,
      wordCount: thirdWords,
      concreteCount: thirdConcrete,
      abstractCount: slice.reduce((sum, p) => sum + p.abstractCount, 0),
      detailCount: slice.reduce((sum, p) => sum + p.detailCount, 0),
      concretePer100Words: per100(thirdConcrete, thirdWords),
      imageBearingLineCount: slice.filter((p) => p.concreteCount > 0)
        .length,
      lineIndices: slice.map((p) => p.lineIndex),
    };
  });

  const imageBearing = profiles.filter((p) => p.concreteCount > 0).length;
  const notes: string[] = [...parsed.lexicon.notes];
  if (profiles.length > 0 && concreteCount === 0) {
    notes.push(
      "No concrete word the image lexicon knows appears; that is a limit of the lexicon as much as a reading of the draft, and writer-added concrete words join the reading through the input options.",
    );
  }

  return {
    writtenLineCount: profiles.length,
    wordCount,
    tokenCount: profiles.reduce((sum, p) => sum + p.tokenCount, 0),
    concreteCount,
    abstractCount: profiles.reduce((sum, p) => sum + p.abstractCount, 0),
    detailCount: profiles.reduce((sum, p) => sum + p.detailCount, 0),
    concretePer100Words: per100(concreteCount, wordCount),
    concreteShareOfWords: share(concreteCount, wordCount),
    imageBearingLineCount: imageBearing,
    imageBearingShare: share(imageBearing, profiles.length),
    abstractBearingLineCount: profiles.filter((p) => p.abstractCount > 0)
      .length,
    detailBearingLineCount: profiles.filter((p) => p.detailCount > 0).length,
    denseLineCount: profiles.filter((p) => p.dense).length,
    denseLineIndices: profiles.filter((p) => p.dense).map((p) => p.lineIndex),
    lines: profiles,
    gaps,
    longestGap: gaps[0] ?? null,
    clusters,
    thirds,
    openingLineIndex: profiles[0]?.lineIndex ?? null,
    closingLineIndex: profiles[profiles.length - 1]?.lineIndex ?? null,
    openingHasConcrete: (profiles[0]?.concreteCount ?? 0) > 0,
    closingHasConcrete:
      (profiles[profiles.length - 1]?.concreteCount ?? 0) > 0,
    sections: groupProfiles(parsed, profiles, (line) => line.section),
    voices: groupProfiles(parsed, profiles, (line) => line.voice),
    notes,
  };
}

/** Image density, gaps, clusters, thirds, sections, and voices. */
export function analyzeImageryDensity(
  input: ImageryDepthTextInput,
): ImageryDensityResult {
  return densityResult(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Concrete and abstract balance                                       */
/* ------------------------------------------------------------------ */

export type AbstractGrounding = "same-line" | "adjacent-line" | "both" | "none";

export interface AbstractOccurrence {
  word: string;
  baseWord: string;
  lineIndex: number;
  tokenIndex: number;
  section: string | null;
  voice: string | null;
  /** The word itself also sits on the concrete list ("home", "silence"). */
  alsoConcrete: boolean;
  grounding: AbstractGrounding;
}

export interface ConcretenessResult {
  writtenLineCount: number;
  wordCount: number;
  concreteCount: number;
  abstractCount: number;
  /** Tokens on both lists, counted in both totals above. */
  bothCount: number;
  concreteOnlyCount: number;
  abstractOnlyCount: number;
  neitherCount: number;
  /** Tokens on at least one of the two lists. */
  classifiedCount: number;
  /** Concrete tokens as a share of classified tokens. */
  concreteShareOfClassified: number;
  abstractShareOfClassified: number;
  /** Concrete per abstract token; null when no abstract word appears. */
  concreteToAbstractRatio: number | null;
  distinctConcreteWordCount: number;
  distinctAbstractWordCount: number;
  concreteWords: readonly ImageryWordCount[];
  abstractWords: readonly ImageryWordCount[];
  /** Words appearing on both lists, with their token counts. */
  bothWords: readonly ImageryWordCount[];
  lineKindCounts: Readonly<Record<ImageryLineKind, number>>;
  abstractOccurrences: readonly AbstractOccurrence[];
  groundedAbstractCount: number;
  ungroundedAbstractCount: number;
  /** Share of abstract occurrences with a concrete word near. */
  groundedShare: number;
  /** Distinct abstract words that never stand near a concrete word. */
  neverGroundedAbstractWords: readonly string[];
  notes: readonly string[];
}

function concretenessResult(parsed: ParsedInput): ConcretenessResult {
  const tokens = allTokens(parsed).filter((t) => !t.isNumber);
  const concrete = tokens.filter((t) => t.concrete);
  const abstract = tokens.filter((t) => t.abstract);
  const both = tokens.filter((t) => t.concrete && t.abstract);
  const classified = tokens.filter((t) => t.concrete || t.abstract);

  const profiles = parsed.writtenLines.map(profileLine);
  const lineKindCounts: Record<ImageryLineKind, number> = {
    concrete: 0,
    abstract: 0,
    mixed: 0,
    neither: 0,
  };
  for (const profile of profiles) lineKindCounts[profile.kind]++;

  const concreteByOrdinal = profiles.map((p) => p.concreteCount > 0);
  const occurrences: AbstractOccurrence[] = [];
  parsed.writtenLines.forEach((line, ordinal) => {
    const sameLine = concreteByOrdinal[ordinal];
    const adjacent =
      (ordinal > 0 && concreteByOrdinal[ordinal - 1]) ||
      (ordinal < profiles.length - 1 && concreteByOrdinal[ordinal + 1]);
    for (const token of line.tokens) {
      if (!token.abstract) continue;
      occurrences.push({
        word: token.text,
        baseWord: token.abstractBase ?? token.normalized,
        lineIndex: line.index,
        tokenIndex: token.tokenIndex,
        section: line.section,
        voice: line.voice,
        alsoConcrete: token.concrete,
        grounding:
          sameLine && adjacent
            ? "both"
            : sameLine
              ? "same-line"
              : adjacent
                ? "adjacent-line"
                : "none",
      });
    }
  });
  const grounded = occurrences.filter((o) => o.grounding !== "none").length;
  const groundedBases = new Set(
    occurrences.filter((o) => o.grounding !== "none").map((o) => o.baseWord),
  );
  const neverGrounded = [
    ...new Set(occurrences.map((o) => o.baseWord)),
  ]
    .filter((base) => !groundedBases.has(base))
    .sort();

  const concreteWords = sortedWordCounts(
    countBases(concrete, (t) => t.concreteBase),
  );
  const abstractWords = sortedWordCounts(
    countBases(abstract, (t) => t.abstractBase),
  );

  const notes: string[] = [...parsed.lexicon.notes];
  if (both.length > 0) {
    notes.push(
      `${both.length} ${plural(both.length, "token")} sit${both.length === 1 ? "s" : ""} on both the concrete and abstract lists and ${both.length === 1 ? "is" : "are"} counted in both totals.`,
    );
  }

  return {
    writtenLineCount: profiles.length,
    wordCount: tokens.length,
    concreteCount: concrete.length,
    abstractCount: abstract.length,
    bothCount: both.length,
    concreteOnlyCount: concrete.length - both.length,
    abstractOnlyCount: abstract.length - both.length,
    neitherCount: tokens.length - classified.length,
    classifiedCount: classified.length,
    concreteShareOfClassified: share(concrete.length, classified.length),
    abstractShareOfClassified: share(abstract.length, classified.length),
    concreteToAbstractRatio:
      abstract.length === 0 ? null : concrete.length / abstract.length,
    distinctConcreteWordCount: concreteWords.length,
    distinctAbstractWordCount: abstractWords.length,
    concreteWords,
    abstractWords,
    bothWords: sortedWordCounts(countBases(both, (t) => t.concreteBase)),
    lineKindCounts,
    abstractOccurrences: occurrences,
    groundedAbstractCount: grounded,
    ungroundedAbstractCount: occurrences.length - grounded,
    groundedShare: share(grounded, occurrences.length),
    neverGroundedAbstractWords: neverGrounded,
    notes,
  };
}

/** Concrete against abstract, and where abstractions stand. */
export function analyzeConcreteness(
  input: ImageryDepthTextInput,
): ConcretenessResult {
  return concretenessResult(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Particular detail                                                   */
/* ------------------------------------------------------------------ */

export interface DetailOccurrence {
  word: string;
  baseWord: string;
  categories: readonly DetailCategoryId[];
  lineIndex: number;
  tokenIndex: number;
  section: string | null;
  voice: string | null;
  /** True for a digit token rather than a word. */
  isDigit: boolean;
}

export interface DetailCategorySummary {
  category: DetailCategoryId;
  name: string;
  /** Occurrences carrying this category; one token can carry several. */
  count: number;
  share: number;
  distinctWordCount: number;
  words: readonly ImageryWordCount[];
  lineIndices: readonly number[];
}

export interface DetailCooccurrence {
  categories: readonly [DetailCategoryId, DetailCategoryId];
  /** Lines where both categories appear. */
  count: number;
  lineIndices: readonly number[];
}

export interface ParticularityResult {
  writtenLineCount: number;
  wordCount: number;
  /** Tokens carrying at least one detail category, digits included. */
  detailCount: number;
  /** Category assignments; a two-category token contributes two. */
  categoryAssignmentCount: number;
  detailsPer100Words: number;
  /** Detail tokens per concrete token; null with no concrete word. */
  detailsPerConcreteWord: number | null;
  detailBearingLineCount: number;
  detailBearingShare: number;
  multiDetailLineCount: number;
  digitCount: number;
  numberWordCount: number;
  properNameCount: number;
  distinctProperNames: readonly string[];
  occurrences: readonly DetailOccurrence[];
  categories: readonly DetailCategorySummary[];
  /** Categories tied for most frequent; empty when none appear. */
  mostFrequentCategories: readonly DetailCategoryId[];
  cooccurrences: readonly DetailCooccurrence[];
  notes: readonly string[];
}

function particularityResult(parsed: ParsedInput): ParticularityResult {
  const tokens = allTokens(parsed);
  const detailTokens = tokens.filter((t) => t.detailCategories.length > 0);
  const wordCount = tokens.filter((t) => !t.isNumber).length;
  const concreteCount = tokens.filter((t) => t.concrete).length;
  const profiles = parsed.writtenLines.map(profileLine);

  const occurrences: DetailOccurrence[] = detailTokens.map((token) => {
    const line = parsed.lines[token.lineIndex];
    return {
      word: token.text,
      baseWord: token.detailBase ?? token.normalized,
      categories: token.detailCategories,
      lineIndex: token.lineIndex,
      tokenIndex: token.tokenIndex,
      section: line.section,
      voice: line.voice,
      isDigit: token.isNumber,
    };
  });

  const assignmentCount = detailTokens.reduce(
    (sum, t) => sum + t.detailCategories.length,
    0,
  );
  const categories: DetailCategorySummary[] = [];
  for (const category of DETAIL_CATEGORIES) {
    const carrying = detailTokens.filter((t) =>
      t.detailCategories.includes(category.id),
    );
    if (carrying.length === 0) continue;
    const words = sortedWordCounts(
      countBases(carrying, (t) => t.detailBase ?? t.normalized),
    );
    categories.push({
      category: category.id,
      name: category.name,
      count: carrying.length,
      share: share(carrying.length, assignmentCount),
      distinctWordCount: words.length,
      words,
      lineIndices: [...new Set(carrying.map((t) => t.lineIndex))],
    });
  }
  categories.sort(
    (a, b) =>
      b.count - a.count ||
      DETAIL_CATEGORY_IDS.indexOf(a.category) -
        DETAIL_CATEGORY_IDS.indexOf(b.category),
  );
  const topCount = categories[0]?.count ?? 0;

  const cooccurrences: DetailCooccurrence[] = [];
  for (let i = 0; i < DETAIL_CATEGORY_IDS.length; i++) {
    for (let j = i + 1; j < DETAIL_CATEGORY_IDS.length; j++) {
      const first = DETAIL_CATEGORY_IDS[i];
      const second = DETAIL_CATEGORY_IDS[j];
      const lineIndices = parsed.writtenLines
        .filter((line) => {
          const present = new Set<DetailCategoryId>();
          for (const token of line.tokens) {
            for (const id of token.detailCategories) present.add(id);
          }
          return present.has(first) && present.has(second);
        })
        .map((line) => line.index);
      if (lineIndices.length > 0) {
        cooccurrences.push({
          categories: [first, second],
          count: lineIndices.length,
          lineIndices,
        });
      }
    }
  }
  cooccurrences.sort(
    (a, b) =>
      b.count - a.count ||
      DETAIL_CATEGORY_IDS.indexOf(a.categories[0]) -
        DETAIL_CATEGORY_IDS.indexOf(b.categories[0]) ||
      DETAIL_CATEGORY_IDS.indexOf(a.categories[1]) -
        DETAIL_CATEGORY_IDS.indexOf(b.categories[1]),
  );

  const properNames = detailTokens.filter((t) =>
    t.detailCategories.includes("proper-name"),
  );
  const detailBearing = profiles.filter((p) => p.detailCount > 0).length;

  return {
    writtenLineCount: profiles.length,
    wordCount,
    detailCount: detailTokens.length,
    categoryAssignmentCount: assignmentCount,
    detailsPer100Words: per100(detailTokens.length, wordCount),
    detailsPerConcreteWord:
      concreteCount === 0 ? null : detailTokens.length / concreteCount,
    detailBearingLineCount: detailBearing,
    detailBearingShare: share(detailBearing, profiles.length),
    multiDetailLineCount: profiles.filter((p) => p.detailCount >= 2).length,
    digitCount: detailTokens.filter((t) => t.isNumber).length,
    numberWordCount: detailTokens.filter(
      (t) => !t.isNumber && t.detailCategories.includes("number"),
    ).length,
    properNameCount: properNames.length,
    distinctProperNames: [
      ...new Set(properNames.map((t) => t.detailBase ?? t.normalized)),
    ].sort(),
    occurrences,
    categories,
    mostFrequentCategories:
      topCount === 0
        ? []
        : DETAIL_CATEGORY_IDS.filter((id) =>
            categories.some((c) => c.category === id && c.count === topCount),
          ),
    cooccurrences,
    notes: [...parsed.lexicon.notes],
  };
}

/** Colors, materials, numbers, measurements, and names. */
export function analyzeParticularity(
  input: ImageryDepthTextInput,
): ParticularityResult {
  return particularityResult(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Image recurrence                                                    */
/* ------------------------------------------------------------------ */

export interface RecurringImageWord {
  word: string;
  count: number;
  domains: readonly ImageDomainId[];
  lineIndices: readonly number[];
  firstLineIndex: number;
  lastLineIndex: number;
  /** Longest absence, in written lines, between two appearances. */
  longestAbsence: number;
  /** Times the word returns after an absence of 2+ written lines. */
  returnCount: number;
}

export interface ImageIntroductionLine {
  lineIndex: number;
  /** Image words appearing for the first time on this line. */
  newWords: readonly string[];
  newWordCount: number;
  /** Distinct image words seen up to and including this line. */
  cumulativeDistinctCount: number;
}

export interface ImageRecurrenceResult {
  concreteCount: number;
  distinctWordCount: number;
  /** Distinct image words per concrete token; 0 with none. */
  distinctShare: number;
  repeatedWordCount: number;
  /** Words appearing exactly once. */
  singleUseWordCount: number;
  singleUseShareOfDistinct: number;
  /** Concrete tokens belonging to a word that appears 2+ times. */
  repeatedTokenCount: number;
  repeatedTokenShare: number;
  /** Words appearing 2+ times, most frequent first. */
  recurringWords: readonly RecurringImageWord[];
  singleUseWords: readonly string[];
  /** Words tied for most frequent; empty when none appear. */
  mostFrequentWords: readonly string[];
  introductions: readonly ImageIntroductionLine[];
  linesIntroducingNewWords: number;
  notes: readonly string[];
}

function recurrenceResult(parsed: ParsedInput): ImageRecurrenceResult {
  const concreteTokens = allTokens(parsed).filter((t) => t.concrete);
  const ordinalByLine = new Map(
    parsed.writtenLines.map((line) => [line.index, line.writtenOrdinal]),
  );

  const byWord = new Map<string, Token[]>();
  for (const token of concreteTokens) {
    const base = token.concreteBase ?? token.normalized;
    const existing = byWord.get(base) ?? [];
    existing.push(token);
    byWord.set(base, existing);
  }

  const recurring: RecurringImageWord[] = [];
  const singleUse: string[] = [];
  let repeatedTokenCount = 0;
  for (const [word, tokens] of byWord) {
    if (tokens.length === 1) {
      singleUse.push(word);
      continue;
    }
    repeatedTokenCount += tokens.length;
    const ordinals = tokens.map(
      (t) => ordinalByLine.get(t.lineIndex) ?? 0,
    );
    let longestAbsence = 0;
    let returnCount = 0;
    for (let i = 1; i < ordinals.length; i++) {
      const absence = Math.max(0, ordinals[i] - ordinals[i - 1] - 1);
      longestAbsence = Math.max(longestAbsence, absence);
      if (absence >= IMAGE_RETURN_MIN_ABSENCE) returnCount++;
    }
    const domainSet = new Set<ImageDomainId>();
    for (const token of tokens) {
      for (const id of token.domains) domainSet.add(id);
    }
    recurring.push({
      word,
      count: tokens.length,
      domains: IMAGE_DOMAIN_IDS.filter((id) => domainSet.has(id)),
      lineIndices: [...new Set(tokens.map((t) => t.lineIndex))],
      firstLineIndex: tokens[0].lineIndex,
      lastLineIndex: tokens[tokens.length - 1].lineIndex,
      longestAbsence,
      returnCount,
    });
  }
  recurring.sort(
    (a, b) => b.count - a.count || a.word.localeCompare(b.word),
  );
  singleUse.sort();
  const topCount = recurring[0]?.count ?? 0;

  const seen = new Set<string>();
  const introductions: ImageIntroductionLine[] = parsed.writtenLines.map(
    (line) => {
      const newWords: string[] = [];
      for (const token of line.tokens) {
        if (!token.concrete) continue;
        const base = token.concreteBase ?? token.normalized;
        if (!seen.has(base)) {
          seen.add(base);
          newWords.push(base);
        }
      }
      return {
        lineIndex: line.index,
        newWords,
        newWordCount: newWords.length,
        cumulativeDistinctCount: seen.size,
      };
    },
  );

  return {
    concreteCount: concreteTokens.length,
    distinctWordCount: byWord.size,
    distinctShare: share(byWord.size, concreteTokens.length),
    repeatedWordCount: recurring.length,
    singleUseWordCount: singleUse.length,
    singleUseShareOfDistinct: share(singleUse.length, byWord.size),
    repeatedTokenCount,
    repeatedTokenShare: share(repeatedTokenCount, concreteTokens.length),
    recurringWords: recurring,
    singleUseWords: singleUse,
    mostFrequentWords:
      topCount === 0
        ? []
        : recurring.filter((w) => w.count === topCount).map((w) => w.word),
    introductions,
    linesIntroducingNewWords: introductions.filter((l) => l.newWordCount > 0)
      .length,
    notes: [...parsed.lexicon.notes],
  };
}

/** Returning image words, single-use words, and introductions. */
export function analyzeImageRecurrence(
  input: ImageryDepthTextInput,
): ImageRecurrenceResult {
  return recurrenceResult(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Kinetic and still imagery                                           */
/* ------------------------------------------------------------------ */

export type MotionLineKind = "kinetic" | "still" | "both" | "neither";

export interface KineticImageryResult {
  writtenLineCount: number;
  wordCount: number;
  kineticCount: number;
  stillCount: number;
  /** Tokens on both lists, counted in both totals above. */
  bothCount: number;
  /** Kinetic tokens as a share of motion-marked tokens. */
  kineticShareOfMarked: number;
  kineticPer100Words: number;
  stillPer100Words: number;
  distinctKineticWordCount: number;
  distinctStillWordCount: number;
  kineticWords: readonly ImageryWordCount[];
  stillWords: readonly ImageryWordCount[];
  lineKindCounts: Readonly<Record<MotionLineKind, number>>;
  kineticLineIndices: readonly number[];
  stillLineIndices: readonly number[];
  bothLineIndices: readonly number[];
  notes: readonly string[];
}

function kineticResult(parsed: ParsedInput): KineticImageryResult {
  const tokens = allTokens(parsed).filter((t) => !t.isNumber);
  const kinetic = tokens.filter((t) => t.kinetic);
  const still = tokens.filter((t) => t.still);
  const profiles = parsed.writtenLines.map(profileLine);

  const lineKindCounts: Record<MotionLineKind, number> = {
    kinetic: 0,
    still: 0,
    both: 0,
    neither: 0,
  };
  const kineticLines: number[] = [];
  const stillLines: number[] = [];
  const bothLines: number[] = [];
  for (const profile of profiles) {
    const kind: MotionLineKind =
      profile.kineticCount > 0 && profile.stillCount > 0
        ? "both"
        : profile.kineticCount > 0
          ? "kinetic"
          : profile.stillCount > 0
            ? "still"
            : "neither";
    lineKindCounts[kind]++;
    if (kind === "kinetic") kineticLines.push(profile.lineIndex);
    if (kind === "still") stillLines.push(profile.lineIndex);
    if (kind === "both") bothLines.push(profile.lineIndex);
  }

  const kineticWords = sortedWordCounts(
    countBases(kinetic, (t) => t.kineticBase),
  );
  const stillWords = sortedWordCounts(countBases(still, (t) => t.stillBase));
  const marked = tokens.filter((t) => t.kinetic || t.still).length;

  return {
    writtenLineCount: profiles.length,
    wordCount: tokens.length,
    kineticCount: kinetic.length,
    stillCount: still.length,
    bothCount: tokens.filter((t) => t.kinetic && t.still).length,
    kineticShareOfMarked: share(kinetic.length, marked),
    kineticPer100Words: per100(kinetic.length, tokens.length),
    stillPer100Words: per100(still.length, tokens.length),
    distinctKineticWordCount: kineticWords.length,
    distinctStillWordCount: stillWords.length,
    kineticWords,
    stillWords,
    lineKindCounts,
    kineticLineIndices: kineticLines,
    stillLineIndices: stillLines,
    bothLineIndices: bothLines,
    notes: [...parsed.lexicon.notes],
  };
}

/** Motion words against stillness words, line by line. */
export function analyzeKineticImagery(
  input: ImageryDepthTextInput,
): KineticImageryResult {
  return kineticResult(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Sensory breadth                                                     */
/* ------------------------------------------------------------------ */

export interface SensoryBreadthLine {
  lineIndex: number;
  channels: readonly SensoryChannelId[];
  breadth: number;
  sensoryWordCount: number;
}

export interface SensoryChannelBreadthCount {
  channel: SensoryChannelId;
  name: string;
  count: number;
  share: number;
  lineCount: number;
}

export interface SensoryBreadthResult {
  writtenLineCount: number;
  sensoryWordCount: number;
  /** Channel assignments; a two-channel word contributes two. */
  channelAssignmentCount: number;
  channels: readonly SensoryChannelBreadthCount[];
  /** Channels tied for most frequent; empty when none appear. */
  mostFrequentChannels: readonly SensoryChannelId[];
  lines: readonly SensoryBreadthLine[];
  /** Lines by distinct-channel count, index = breadth (0–8). */
  breadthDistribution: readonly number[];
  noChannelLineCount: number;
  singleChannelLineCount: number;
  multiChannelLineCount: number;
  multiChannelShare: number;
  maxBreadth: number;
  /** Mean distinct channels per written line. */
  meanBreadth: number;
  notes: readonly string[];
}

function sensoryBreadthResult(parsed: ParsedInput): SensoryBreadthResult {
  const tokens = allTokens(parsed).filter(
    (t) => t.sensoryChannels.length > 0,
  );
  const assignmentCount = tokens.reduce(
    (sum, t) => sum + t.sensoryChannels.length,
    0,
  );

  const lines: SensoryBreadthLine[] = parsed.writtenLines.map((line) => {
    const present = new Set<SensoryChannelId>();
    let sensoryWordCount = 0;
    for (const token of line.tokens) {
      if (token.sensoryChannels.length > 0) sensoryWordCount++;
      for (const id of token.sensoryChannels) present.add(id);
    }
    const channels = SENSORY_CHANNEL_IDS.filter((id) => present.has(id));
    return {
      lineIndex: line.index,
      channels,
      breadth: channels.length,
      sensoryWordCount,
    };
  });

  const breadthDistribution = new Array<number>(
    SENSORY_CHANNEL_IDS.length + 1,
  ).fill(0);
  for (const line of lines) breadthDistribution[line.breadth]++;

  const channels: SensoryChannelBreadthCount[] = [];
  for (const channel of SENSORY_CHANNELS) {
    const carrying = tokens.filter((t) =>
      t.sensoryChannels.includes(channel.id),
    );
    if (carrying.length === 0) continue;
    channels.push({
      channel: channel.id,
      name: channel.name,
      count: carrying.length,
      share: share(carrying.length, assignmentCount),
      lineCount: lines.filter((l) => l.channels.includes(channel.id)).length,
    });
  }
  channels.sort(
    (a, b) =>
      b.count - a.count ||
      SENSORY_CHANNEL_IDS.indexOf(a.channel) -
        SENSORY_CHANNEL_IDS.indexOf(b.channel),
  );
  const topCount = channels[0]?.count ?? 0;
  const multi = lines.filter((l) => l.breadth >= 2).length;

  return {
    writtenLineCount: lines.length,
    sensoryWordCount: tokens.length,
    channelAssignmentCount: assignmentCount,
    channels,
    mostFrequentChannels:
      topCount === 0
        ? []
        : SENSORY_CHANNEL_IDS.filter((id) =>
            channels.some((c) => c.channel === id && c.count === topCount),
          ),
    lines,
    breadthDistribution,
    noChannelLineCount: lines.filter((l) => l.breadth === 0).length,
    singleChannelLineCount: lines.filter((l) => l.breadth === 1).length,
    multiChannelLineCount: multi,
    multiChannelShare: share(multi, lines.length),
    maxBreadth: lines.reduce((max, l) => Math.max(max, l.breadth), 0),
    meanBreadth:
      lines.length === 0
        ? 0
        : lines.reduce((sum, l) => sum + l.breadth, 0) / lines.length,
    notes: [...parsed.lexicon.notes],
  };
}

/** Distinct sensory channels per line, and their distribution. */
export function analyzeSensoryBreadth(
  input: ImageryDepthTextInput,
): SensoryBreadthResult {
  return sensoryBreadthResult(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Combined analysis                                                   */
/* ------------------------------------------------------------------ */

export interface ImageryDepthAnalysis {
  version: string;
  density: ImageryDensityResult;
  concreteness: ConcretenessResult;
  particularity: ParticularityResult;
  recurrence: ImageRecurrenceResult;
  kinetic: KineticImageryResult;
  sensoryBreadth: SensoryBreadthResult;
  /** Descriptive summary lines; contains no grade language. */
  summary: readonly string[];
  assumptions: readonly string[];
  notes: readonly string[];
}

const ASSUMPTIONS: readonly string[] = [
  "\"Concrete\" means a word the authored image lexicon lists and \"abstract\" a word the authored abstract list carries; neither is a concreteness rating, and a word on both lists is counted in both totals, openly.",
  "The lexicons are original authored starting vocabularies. Imagery built from words they do not list stays invisible until the writer adds those words through the input options.",
  "Proper names, number words like \"one\", and detail words are candidates read from observable shape — capitalization mid-line, a digit, a listed word — and the writer's reading settles what each one is doing in its line.",
  "Gaps, clusters, grounding, and returns follow written lines in order; blank lines neither extend nor break them, and a neighbouring line is the written line either side however long it is.",
  "Returning spelling is not by itself a returning picture, and motion or stillness vocabulary is not by itself a moving or resting scene; the counts describe the words on the page.",
  "Varieties of English carry image, detail, and motion vocabularies of their own; a word these lists do not know is missed, never treated as absent from the language.",
];

/** All six readings over one shared parse of the input. */
export function analyzeImageryDepth(
  input: ImageryDepthTextInput,
): ImageryDepthAnalysis {
  const parsed = parseInput(input);
  const density = densityResult(parsed);
  const concreteness = concretenessResult(parsed);
  const particularity = particularityResult(parsed);
  const recurrence = recurrenceResult(parsed);
  const kinetic = kineticResult(parsed);
  const sensoryBreadth = sensoryBreadthResult(parsed);

  const summary: string[] = [];
  if (density.writtenLineCount === 0) {
    summary.push(
      "No written lines yet. Image density, concrete and abstract balance, particular detail, recurrence, motion, and sensory breadth will appear as lines arrive.",
    );
  } else {
    summary.push(
      `${density.writtenLineCount} written ${plural(density.writtenLineCount, "line")}, ${density.concreteCount} concrete ${plural(density.concreteCount, "word")} the lexicon knows across ${density.imageBearingLineCount} ${plural(density.imageBearingLineCount, "line")} (${density.concretePer100Words.toFixed(1)} per hundred written words).`,
    );
    if (density.longestGap && density.longestGap.length >= 2) {
      summary.push(
        `The longest stretch without a concrete word runs ${density.longestGap.length} written lines (lines ${density.longestGap.startLineIndex + 1}–${density.longestGap.endLineIndex + 1}).`,
      );
    }
    if (density.clusters.length > 0) {
      const longest = [...density.clusters].sort(
        (a, b) => b.length - a.length || a.startLineIndex - b.startLineIndex,
      )[0];
      summary.push(
        `Dense lines cluster ${density.clusters.length} ${plural(density.clusters.length, "time")}; the longest cluster carries ${longest.concreteCount} concrete words across ${longest.length} written lines (lines ${longest.startLineIndex + 1}–${longest.endLineIndex + 1}).`,
      );
    }
    summary.push(
      concreteness.abstractCount > 0
        ? `${concreteness.concreteCount} concrete and ${concreteness.abstractCount} abstract ${plural(concreteness.abstractCount, "word")}; ${concreteness.groundedAbstractCount} of the abstract ${plural(concreteness.abstractCount, "word")} stand${concreteness.groundedAbstractCount === 1 ? "s" : ""} in or beside a line with a concrete word.`
        : `${concreteness.concreteCount} concrete ${plural(concreteness.concreteCount, "word")} and no abstract word the lexicon knows.`,
    );
    if (particularity.detailCount > 0) {
      const leading = particularity.categories[0];
      summary.push(
        `${particularity.detailCount} particular-detail ${plural(particularity.detailCount, "candidate")} across ${particularity.detailBearingLineCount} ${plural(particularity.detailBearingLineCount, "line")}; ${leading.name.toLowerCase()} is the most frequent category (${leading.count}).`,
      );
    }
    if (recurrence.recurringWords.length > 0) {
      const leading = recurrence.recurringWords[0];
      summary.push(
        `“${leading.word}” returns most often among image words (${leading.count} ${plural(leading.count, "time")}); ${recurrence.singleUseWordCount} of ${recurrence.distinctWordCount} distinct image ${plural(recurrence.distinctWordCount, "word")} appear${recurrence.singleUseWordCount === 1 ? "s" : ""} once.`,
      );
    }
    if (kinetic.kineticCount + kinetic.stillCount > 0) {
      summary.push(
        `${kinetic.kineticCount} motion and ${kinetic.stillCount} stillness ${plural(kinetic.stillCount, "word")}; ${kinetic.lineKindCounts.both} ${plural(kinetic.lineKindCounts.both, "line")} ${kinetic.lineKindCounts.both === 1 ? "carries" : "carry"} both.`,
      );
    }
    if (sensoryBreadth.sensoryWordCount > 0) {
      summary.push(
        `Sensory breadth reaches ${sensoryBreadth.maxBreadth} ${plural(sensoryBreadth.maxBreadth, "channel")} on a line; ${sensoryBreadth.multiChannelLineCount} ${plural(sensoryBreadth.multiChannelLineCount, "line")} ${sensoryBreadth.multiChannelLineCount === 1 ? "carries" : "carry"} two or more channels.`,
      );
    }
  }

  const notes = [
    ...new Set([
      ...density.notes,
      ...concreteness.notes,
      ...particularity.notes,
      ...recurrence.notes,
      ...kinetic.notes,
      ...sensoryBreadth.notes,
    ]),
  ];

  return {
    version: IMAGERY_DEPTH_VERSION,
    density,
    concreteness,
    particularity,
    recurrence,
    kinetic,
    sensoryBreadth,
    summary,
    assumptions: ASSUMPTIONS,
    notes,
  };
}
