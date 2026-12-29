// VersoPad screenplay costume depth (wave 29 / lane 5) —
// a descriptive map of the costume and wardrobe language the
// page declares: the cues written into action and centred
// elements ("COSTUME: Mara in a torn red dress", "WARDROBE:
// period coats", "she wears a leather jacket and boots", "a
// police uniform, cap in hand", "he changes into scrubs",
// "barefoot in pajamas", "a gold necklace around her neck"),
// the material or pattern, colour, and body-place wording
// around each cue, the wardrobe verb and condition or fit
// modifiers it carries, the detail named after its colon,
// dash, or "of", and where the cues fall — by element, scene,
// page estimate, and script third — including which scenes
// carry no written costume cue at all.
//
// This is the costume companion to the neighbouring lenses,
// and reads a different thing from each: lightingDepth reads
// the lighting words in action and centred elements (a "neon
// jacket" is a colour there, fenced out, and a jacket here),
// cameraDepth reads the camera words, soundDepth the sound
// words, and productionDepth the production wording a page
// declares. Character elements are not scanned either: a
// character name is an introduction cue, read by the format
// and ensemble lenses, while "MARA, in a red dress, enters"
// written in action is this module's. This module reads the
// costume words themselves, in action and centred elements
// only:
//   1. Mentions — every match of a fixed phrase lexicon,
//      classified by category (costume-cue / outfit / uniform
//      / formal-wear / dress / outerwear / top / bottoms /
//      sleepwear-underwear / footwear / headwear / accessories
//      / hair-makeup / costume-change / wardrobe-state /
//      garment-mention), kept exactly as written with its span,
//      casing, and whether it is written as a declaration
//      (uppercase, element- or sentence-opening, or in a centred
//      element) or as prose inside an action sentence.
//   2. Cue wording — the label a declared cue is written under
//      (COSTUME, WARDROBE, COSTUME CHANGE …), the material or
//      pattern it names (silk, leather, denim, plaid …), the
//      colour word standing with it (red, black, gold …), the
//      body-place wording in or just after it (around her
//      neck, over his shoulders, on her feet …), the wardrobe
//      verb in lemma form ("wears" / "wearing" → "wear",
//      "changes into" → "change"), condition, fit, and style
//      modifiers standing next to it ("torn", "oversized",
//      "vintage"), and the detail named after a colon, dash, or
//      "of" when one is written, kept as written ("silk" in
//      "a dress of silk").
//   3. Placement and frequency — counts and shares by category,
//      label, material, colour, body place, verb, modifier,
//      element type, form, and casing; position by element,
//      scene, page estimate, and script third; gaps between
//      mentions in elements, scenes, and estimated pages;
//      density per scene, page, hundred elements, and hundred
//      action words.
//   4. Scene coverage — every scene with its mention count,
//      distinct categories / materials / colours, declared-vs-
//      prose split, and whether costume language opens or
//      closes the scene; the share of scenes carrying any
//      written costume cue and the longest run of scenes
//      carrying none.
//
// Descriptive only, throughout: a category is a surface shape
// of the words on the page, never a claim about what a cue
// does or whether it should be there. A script that dresses
// every character in every paragraph and a script with no
// costume language at all are reported in the same neutral
// terms. Nothing here scores, grades, ranks, or advises, and
// no density, gap, or coverage figure is presented as a
// target.
//
// Pure functions, no deps beyond the Fountain element model
// and its pagination estimate. No mutation of the input
// script. Dialogue, lyrics, character, parenthetical,
// scene-heading, transition, note, boneyard, section, and
// synopsis elements are never scanned: costume words there
// are something a character says or text that does not print.
// Phrase matching strips inline [[notes]] and Fountain
// emphasis markers (they do not print); masking replaces them
// with spaces so match spans still index into the original
// text. The lexicon is a fixed surface list, exported so the
// classification reproduces: it reads the words, not the
// intent, so ambiguous bare words are fenced (see the lexicon
// notes) while an idiom that happens to use a lexicon phrase
// in a scanned element is counted as written.

import { paginateScript } from "./fountain";
import type {
  ScreenplayElementType,
  ScreenplayScript,
} from "./fountain";

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------

export interface ScreenplayCostumeDepthOptions {
  /** Characters kept in excerpts (default 120, clamped 20..400). */
  excerptChars?: number;
  /** Count bare garment references ("her clothes", "clothing",
   *  "a garment") that name no specific garment, as the
   *  garment-mention category (default true). Turning this off
   *  reports only named garments, outfits, changes, states, and
   *  declared cues. */
  includeGenericGarmentMentions?: boolean;
  /** Run length of consecutive scenes with no written costume
   *  cue at/above which the uncovered-run observation is
   *  raised (default 4, clamped 2..50). Descriptive threshold
   *  only. */
  uncoveredRunThreshold?: number;
  /** Lines per page for the pagination estimate behind page
   *  positions and gaps (default: the Fountain default). */
  linesPerPage?: number;
}

interface ResolvedOptions {
  excerptChars: number;
  includeGenericGarmentMentions: boolean;
  uncoveredRunThreshold: number;
  linesPerPage: number | undefined;
}

function clampInt(
  value: number | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(value)));
}

function resolveOptions(
  options: ScreenplayCostumeDepthOptions,
): ResolvedOptions {
  return {
    excerptChars: clampInt(options.excerptChars, 120, 20, 400),
    includeGenericGarmentMentions:
      options.includeGenericGarmentMentions !== false,
    uncoveredRunThreshold: clampInt(
      options.uncoveredRunThreshold, 4, 2, 50),
    linesPerPage:
      options.linesPerPage !== undefined &&
      Number.isFinite(options.linesPerPage)
        ? options.linesPerPage
        : undefined,
  };
}

// ---------------------------------------------------------------------------
// Small shared helpers
// ---------------------------------------------------------------------------

function round(value: number, places: number): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

/** Fraction 0..1 rounded to 4 places; 0 when the denominator is 0. */
function share(part: number, whole: number): number {
  return whole > 0 ? round(part / whole, 4) : 0;
}

function mean(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  return round(values.reduce((a, b) => a + b, 0) / values.length, 4);
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const value = sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
  return round(value, 4);
}

/**
 * Text with inline [[notes]] and emphasis markers masked by spaces.
 * Length is preserved, so match spans index into the original text.
 * Curly apostrophes become straight ones (also length-preserving).
 */
function maskText(text: string): string {
  return text
    .replace(/\[\[[\s\S]*?\]\]/g, (match) => " ".repeat(match.length))
    .replace(/\*\*\*|\*\*|\*|___|__|_/g, (match) => " ".repeat(match.length))
    .replace(/[‘’]/g, "'");
}

function wordTokens(text: string): string[] {
  return maskText(text).toLowerCase()
    .match(/[a-z0-9]+(?:'[a-z]+)?/g) ?? [];
}

function countWords(text: string): number {
  return wordTokens(text).length;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** One-line excerpt: notes and emphasis removed, whitespace
 *  collapsed, truncated with an ellipsis at the stated length. */
export function screenplayCostumeExcerpt(
  text: string,
  excerptChars = 120,
): string {
  const limit = clampInt(excerptChars, 120, 20, 400);
  const cleaned = text
    .replace(/\[\[[\s\S]*?\]\]/g, " ")
    .replace(/\*\*\*|\*\*|\*|___|__|_/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.length <= limit
    ? cleaned
    : `${cleaned.slice(0, limit - 1).trimEnd()}…`;
}

const PRINTING_TYPES: ReadonlySet<ScreenplayElementType> = new Set([
  "scene_heading", "action", "character", "dialogue",
  "parenthetical", "transition", "centered", "lyrics",
]);

/** The element types scanned for costume language. Dialogue
 *  costume words are something a character says and are never
 *  scanned here. */
export const SCREENPLAY_COSTUME_SCANNED_TYPES: readonly
  ScreenplayElementType[] = ["action", "centered"];

export type ScreenplayCostumeScannedType = "action" | "centered";

// ---------------------------------------------------------------------------
// Costume taxonomy
// ---------------------------------------------------------------------------

/** Mention categories, in canonical report order. Declared cue
 *  wording first, then whole looks (outfit, uniform, formal
 *  wear), garments from the body outward and down (dress,
 *  outerwear, top, bottoms, sleepwear and underwear, footwear,
 *  headwear), what is worn with them (accessories, hair and
 *  makeup), the written acts and states of dressing
 *  (costume-change, wardrobe-state), and the generic garment
 *  reference. A mention has exactly one category — the longest
 *  phrase that matches — and carries label / material / colour
 *  / body place / verb / detail as separate fields, so "a red
 *  leather jacket" is one outerwear mention with a red colour
 *  and a leather material, not three mentions. A change written
 *  with its garment ("changes into a red dress") is two
 *  mentions, the change wording and the garment named, because
 *  both are written and neither contains the other. */
export const SCREENPLAY_COSTUME_CATEGORIES = [
  "costume-cue",
  "outfit",
  "uniform",
  "formal-wear",
  "dress",
  "outerwear",
  "top",
  "bottoms",
  "sleepwear-underwear",
  "footwear",
  "headwear",
  "accessories",
  "hair-makeup",
  "costume-change",
  "wardrobe-state",
  "garment-mention",
] as const;
export type ScreenplayCostumeCategory =
  (typeof SCREENPLAY_COSTUME_CATEGORIES)[number];

export interface ScreenplayCostumeCategoryDef {
  category: ScreenplayCostumeCategory;
  label: string;
  description: string;
  /** Written forms read as this category, exported so the
   *  classification reproduces. */
  examples: readonly string[];
}

export const SCREENPLAY_COSTUME_CATEGORY_DEFS:
  readonly ScreenplayCostumeCategoryDef[] = [
    { category: "costume-cue", label: "Costume cue / label",
      description: "\"COSTUME: Mara in red\", \"WARDROBE: " +
        "period coats\", a bare uppercase \"COSTUME\".",
      examples: ["COSTUME: Mara in red", "WARDROBE: period coats",
        "COSTUME"] },
    { category: "outfit", label: "Outfit / whole look",
      description: "\"her outfit\", \"in costume\", \"a " +
        "Halloween costume\", \"attire\", \"a jumpsuit\".",
      examples: ["her outfit", "in costume", "a jumpsuit"] },
    { category: "uniform", label: "Uniform / work wear",
      description: "\"police uniform\", \"scrubs\", \"a lab " +
        "coat\", \"fatigues\", \"a nun's habit\".",
      examples: ["police uniform", "scrubs", "a lab coat"] },
    { category: "formal-wear", label: "Formal wear",
      description: "\"a tuxedo\", \"an evening gown\", \"a " +
        "three-piece suit\", \"a wedding dress\".",
      examples: ["a tuxedo", "an evening gown",
        "a three-piece suit"] },
    { category: "dress", label: "Dress / skirt",
      description: "\"a red dress\", \"her sundress\", \"a " +
        "skirt\", \"a gown\" not written as formal wear.",
      examples: ["a red dress", "her sundress", "a skirt"] },
    { category: "outerwear", label: "Outerwear",
      description: "\"a leather jacket\", \"a trench coat\", " +
        "\"a hoodie\", \"a cape\".",
      examples: ["a leather jacket", "a trench coat", "a hoodie"] },
    { category: "top", label: "Top",
      description: "\"a white shirt\", \"a sweater\", \"a " +
        "blouse\", \"a tank top\", \"sleeves\".",
      examples: ["a white shirt", "a sweater", "a tank top"] },
    { category: "bottoms", label: "Bottoms",
      description: "\"jeans\", \"trousers\", \"shorts\", " +
        "\"leggings\", \"a kilt\".",
      examples: ["jeans", "trousers", "leggings"] },
    { category: "sleepwear-underwear",
      label: "Sleepwear / underwear",
      description: "\"pajamas\", \"a nightgown\", \"a " +
        "bathrobe\", \"underwear\", \"lingerie\".",
      examples: ["pajamas", "a nightgown", "a bathrobe"] },
    { category: "footwear", label: "Footwear",
      description: "\"boots\", \"sneakers\", \"high heels\", " +
        "\"sandals\", \"slippers\".",
      examples: ["boots", "sneakers", "high heels"] },
    { category: "headwear", label: "Headwear",
      description: "\"a fedora\", \"a baseball cap\", \"a " +
        "helmet\", \"a veil\", \"a crown\".",
      examples: ["a fedora", "a baseball cap", "a helmet"] },
    { category: "accessories", label: "Accessories",
      description: "\"gloves\", \"a scarf\", \"sunglasses\", " +
        "\"a necklace\", \"a wedding ring\".",
      examples: ["gloves", "sunglasses", "a necklace"] },
    { category: "hair-makeup", label: "Hair / makeup",
      description: "\"a wig\", \"makeup\", \"lipstick\", \"a " +
        "fake beard\", \"face paint\".",
      examples: ["a wig", "lipstick", "a fake beard"] },
    { category: "costume-change", label: "Costume change",
      description: "\"costume change\", \"changes into\", " +
        "\"puts on her\", \"gets dressed\", \"undresses\".",
      examples: ["costume change", "changes into", "gets dressed"] },
    { category: "wardrobe-state", label: "Wardrobe state",
      description: "\"barefoot\", \"shirtless\", \"dressed " +
        "in\", \"well-dressed\", \"in rags\".",
      examples: ["barefoot", "shirtless", "dressed in"] },
    { category: "garment-mention", label: "Garment mention",
      description: "A bare garment reference naming no specific " +
        "garment: \"her clothes\", \"clothing\", \"a garment\".",
      examples: ["her clothes", "clothing", "a garment"] },
  ];

/** Material and pattern wording a mention can carry, as written.
 *  A mention records a material only when its phrase names one
 *  ("leather jacket") or a material or pattern word stands
 *  next to it ("a plaid shirt", "a dress of silk"); patterns
 *  (plaid, striped, floral) sit in the same list because the
 *  page writes them in the same slot. */
export const SCREENPLAY_COSTUME_MATERIALS = [
  "silk",
  "satin",
  "velvet",
  "leather",
  "suede",
  "denim",
  "cotton",
  "linen",
  "wool",
  "woollen",
  "cashmere",
  "tweed",
  "corduroy",
  "flannel",
  "chiffon",
  "organza",
  "tulle",
  "lace",
  "fur",
  "sequined",
  "beaded",
  "embroidered",
  "plaid",
  "striped",
  "checked",
  "checkered",
  "floral",
  "polka-dot",
  "paisley",
  "herringbone",
  "pinstripe",
  "pinstriped",
  "metallic",
  "sheer",
  "mesh",
  "rubber",
  "vinyl",
  "latex",
  "spandex",
  "polyester",
  "nylon",
  "canvas",
  "camouflage",
  "camo",
] as const;
export type ScreenplayCostumeMaterial =
  (typeof SCREENPLAY_COSTUME_MATERIALS)[number];

const MATERIAL_SET: ReadonlySet<string> =
  new Set(SCREENPLAY_COSTUME_MATERIALS);

/** Colour wording read inside a mention or standing next to it
 *  ("a red dress", "black boots", "the dress is red"). Colour
 *  words only; condition and fit words ("torn", "oversized")
 *  are modifiers, and material words are materials. */
export const SCREENPLAY_COSTUME_COLOURS: readonly string[] = [
  "black", "white", "red", "blue", "green", "yellow", "orange",
  "pink", "purple", "violet", "brown", "grey", "gray", "beige",
  "cream", "ivory", "gold", "golden", "silver", "bronze",
  "copper", "crimson", "scarlet", "burgundy", "maroon", "navy",
  "teal", "turquoise", "emerald", "olive", "khaki", "tan",
  "camel", "mustard", "lilac", "lavender", "magenta", "coral",
  "peach", "mint", "charcoal", "neon",
];

const COLOUR_SET = new Set(SCREENPLAY_COSTUME_COLOURS);

/** Body-place wording read in a mention or in the prepositional
 *  words just after it in the same clause ("a necklace around
 *  her neck", "a coat over his shoulders", "boots on her
 *  feet"). The place is recorded as written, in singular
 *  canonical form for shoulders, feet, hands, and ears. */
export const SCREENPLAY_COSTUME_BODY_PLACES = [
  "head",
  "neck",
  "shoulders",
  "waist",
  "hips",
  "feet",
  "hands",
  "arm",
  "back",
  "chest",
  "wrist",
  "finger",
  "ears",
  "face",
  "hair",
] as const;
export type ScreenplayCostumeBodyPlace =
  (typeof SCREENPLAY_COSTUME_BODY_PLACES)[number];

/** Condition, fit, and style words read as modifiers when they
 *  stand next to a mention ("a torn dress", "an oversized
 *  hoodie", "a vintage suit", "the coat, muddy,"). */
export const SCREENPLAY_COSTUME_MODIFIERS: readonly string[] = [
  "torn", "ripped", "stained", "bloodied", "bloodstained",
  "muddy", "wet", "soaked", "wrinkled", "crumpled", "creased",
  "oversized", "undersized", "baggy", "loose", "tight",
  "fitted", "tailored", "ill-fitting", "well-fitting",
  "vintage", "antique", "period", "old-fashioned",
  "fashionable", "elegant", "shabby", "ragged", "threadbare",
  "frayed", "patched", "faded", "pristine", "immaculate",
  "expensive", "cheap", "designer", "handmade", "sleeveless",
  "strapless", "backless", "long-sleeved", "short-sleeved",
  "high-waisted", "low-cut", "floor-length", "knee-length",
  "ankle-length", "cropped", "flowing", "billowing",
  "clinging", "bulky", "heavy", "lightweight", "warm", "thick",
  "thin", "soft", "stiff", "starched", "pressed", "ironed",
  "unbuttoned", "unzipped", "half-buttoned", "matching",
  "identical", "borrowed", "new", "old", "worn-out",
  "favourite", "favorite", "lucky", "formal", "casual",
  "smart", "scruffy", "neat", "disheveled", "dishevelled",
];

const MODIFIER_SET = new Set(SCREENPLAY_COSTUME_MODIFIERS);

/** Wardrobe verbs by lemma, with the written forms read as
 *  each. A mention's verb is the lemma of the verb form inside
 *  its evidence ("changes into" → "change"), standing just
 *  before it across articles, possessives, colour, material,
 *  and modifier words ("wears a red dress" → "wear", "puts on
 *  her coat" → "put"), or standing just after it ("the dress
 *  tears" → "tear"). Label declarations ("COSTUME:") carry
 *  none. Base forms that are also garment nouns ("dress",
 *  "tie", "button", "zip", "lace") are never read as verbs
 *  from the evidence itself. */
export const SCREENPLAY_COSTUME_VERBS: ReadonlyArray<{
  lemma: string;
  forms: readonly string[];
}> = [
  { lemma: "wear", forms: ["wears", "wore", "wearing", "worn"] },
  { lemma: "dress", forms: ["dresses", "dressed", "dressing"] },
  { lemma: "change", forms: ["changes", "changed", "changing"] },
  { lemma: "put", forms: ["puts", "putting"] },
  { lemma: "take", forms: ["takes", "took", "taking"] },
  { lemma: "remove", forms: ["removes", "removed", "removing"] },
  { lemma: "button", forms: ["buttons", "buttoned", "buttoning"] },
  { lemma: "unbutton", forms: ["unbuttons", "unbuttoned",
    "unbuttoning"] },
  { lemma: "zip", forms: ["zips", "zipped", "zipping"] },
  { lemma: "unzip", forms: ["unzips", "unzipped", "unzipping"] },
  { lemma: "tie", forms: ["ties", "tied", "tying"] },
  { lemma: "untie", forms: ["unties", "untied", "untying"] },
  { lemma: "adjust", forms: ["adjusts", "adjusted", "adjusting"] },
  { lemma: "straighten", forms: ["straightens", "straightened",
    "straightening"] },
  { lemma: "tug", forms: ["tugs", "tugged", "tugging"] },
  { lemma: "pull", forms: ["pulls", "pulled", "pulling"] },
  { lemma: "slip", forms: ["slips", "slipped", "slipping"] },
  { lemma: "shrug", forms: ["shrugs", "shrugged", "shrugging"] },
  { lemma: "don", forms: ["dons", "donned", "donning"] },
  { lemma: "doff", forms: ["doffs", "doffed", "doffing"] },
  { lemma: "tear", forms: ["tears", "tore", "tearing"] },
  { lemma: "rip", forms: ["rips", "ripped", "ripping"] },
  { lemma: "stain", forms: ["stains", "stained", "staining"] },
  { lemma: "fasten", forms: ["fastens", "fastened", "fastening"] },
  { lemma: "unfasten", forms: ["unfastens", "unfastened",
    "unfastening"] },
  { lemma: "buckle", forms: ["buckles", "buckled", "buckling"] },
  { lemma: "unbuckle", forms: ["unbuckles", "unbuckled",
    "unbuckling"] },
  { lemma: "lace", forms: ["laces", "laced", "lacing"] },
  { lemma: "roll", forms: ["rolls", "rolled", "rolling"] },
  { lemma: "hitch", forms: ["hitches", "hitched", "hitching"] },
  { lemma: "hang", forms: ["hangs", "hung", "hanging"] },
  { lemma: "fold", forms: ["folds", "folded", "folding"] },
  { lemma: "iron", forms: ["irons", "ironed", "ironing"] },
  { lemma: "strip", forms: ["strips", "stripped", "stripping"] },
  { lemma: "undress", forms: ["undresses", "undressed",
    "undressing"] },
];

const VERB_LEMMA_BY_FORM = new Map<string, string>();
for (const verbEntry of SCREENPLAY_COSTUME_VERBS) {
  for (const form of verbEntry.forms) {
    VERB_LEMMA_BY_FORM.set(form, verbEntry.lemma);
  }
}

/** Lemmas also read in base form inside curated phrases
 *  ("change into", "put on", "take off", "remove her"). Base
 *  "dress", "tie", "button", "zip", and "lace" are excluded:
 *  written bare they are garment nouns here, not verbs. */
const BASE_FORM_VERBS = new Set(["change", "put", "take", "remove"]);

// ---------------------------------------------------------------------------
// Phrase lexicon
// ---------------------------------------------------------------------------

export interface ScreenplayCostumePhraseEntry {
  category: ScreenplayCostumeCategory;
  phrases: readonly string[];
  /** Cue label the phrase is written under ("costume",
   *  "wardrobe", "costume change"), when it is a label. */
  label?: string;
  /** Material or pattern wording the phrase itself names,
   *  when it names one ("leather jacket"). */
  material?: ScreenplayCostumeMaterial;
  /** Body-place wording built into the phrase ("bow in her
   *  hair" → "hair"). */
  bodyPlace?: ScreenplayCostumeBodyPlace;
  /** Modifiers built into the phrase. */
  modifiers?: readonly string[];
  /** Match only when the evidence is written in uppercase
   *  (bare labels: "COSTUME", "WARDROBE"). */
  uppercaseOnly?: boolean;
  /** Match only when written as a declaration: uppercase, or
   *  capitalised at the start of the element or a sentence. */
  declaredOnly?: boolean;
  /** Match only when written in lowercase (kept for symmetry
   *  with the neighbouring lenses; no costume phrase needs it
   *  yet, because garment nouns are not character names). */
  lowercaseOnly?: boolean;
  /** Words that, written immediately after the phrase, fence
   *  the match out ("coat" before "of" is a coat of paint,
   *  "dress" before "code" is a rule, "uniform" before a
   *  colour word is the adjective). */
  notFollowedBy?: readonly string[];
  /** Words that, written immediately before the phrase, fence
   *  the match out ("to dress" is the verb, "book jacket" is
   *  not worn, "glove" after "oven" still counts, so only
   *  true fences are listed). */
  notPrecededBy?: readonly string[];
}

function entry(
  category: ScreenplayCostumeCategory,
  phrases: readonly string[],
  extra: Partial<ScreenplayCostumePhraseEntry> = {},
): ScreenplayCostumePhraseEntry {
  return { category, phrases, ...extra };
}

/** Pronouns and reflexives a garment verb takes as its object;
 *  a bare garment noun before one of these is the verb
 *  ("dress him", "mask her fear", "collar him"). */
const VERB_OBJECTS = [
  "him", "her", "them", "me", "us", "you", "it", "yourself",
  "himself", "herself", "themselves",
] as const;

/** Words before a bare "dress" that make it the verb
 *  ("to dress", "will dress", "please dress"). */
const DRESS_VERB_PRECEDERS = [
  "to", "will", "would", "can", "could", "shall", "should",
  "must", "please", "go", "goes", "went", "get", "gets",
] as const;

/** Colour words a bare "uniform" stands before as the
 *  adjective meaning unvarying ("uniform grey walls"). */
const UNIFORM_ADJECTIVE_FOLLOWERS = [
  "grey", "gray", "blue", "green", "brown", "colour", "color",
  "distribution", "approach", "appearance", "size", "shape",
] as const;

/** The fixed surface lexicon, exported so the classification
 *  reproduces. Longer phrases win over overlapping shorter
 *  ones, so "wedding dress" counts once as formal-wear, "lab
 *  coat" once as uniform, "dress shirt" once as a top, and
 *  "leather jacket" once as outerwear carrying its material.
 *  Ambiguous bare words are fenced: "suit" counts only in suit
 *  wording ("a suit", "his suit" — "suit yourself" and a
 *  lawsuit name no garment), "dress" the verb ("to dress",
 *  "dress him", "dress code", "dress rehearsal") is not a
 *  dress, "tie", "watch", "ring", "cap", "crown", "bow",
 *  "belt", and "mask" count only in garment wording (the verbs
 *  and the bottle cap, dental crown, and tie game name no
 *  garment), a "coat of paint" and a "book jacket" are not
 *  worn, "uniform" before a colour word is the adjective, a
 *  "habit" counts only as a nun's or religious habit, "slip",
 *  "briefs", "boxers", "pumps", and "flats" count only in
 *  possessive garment wording, "glasses" only as eyewear, a
 *  "glove compartment" is not a glove, "makeup artist" is a
 *  person, and bare labels ("COSTUME", "WARDROBE") count only
 *  in uppercase, while "costume:" and "wardrobe:" count as
 *  written in any casing. A wardrobe that is furniture and a
 *  wardrobe department are fenced by the same label rule: the
 *  bare word counts only as a declared label. */
export const SCREENPLAY_COSTUME_PHRASES:
  readonly ScreenplayCostumePhraseEntry[] = [
    // -- Declared cue wording --------------------------------------------------
    entry("costume-cue", ["costume cue:", "costume cue"],
      { label: "costume cue" }),
    entry("costume-cue", ["wardrobe cue:", "wardrobe cue"],
      { label: "wardrobe cue" }),
    entry("costume-cue", ["costume:"], { label: "costume" }),
    entry("costume-cue", ["wardrobe:"], { label: "wardrobe" }),
    entry("costume-cue", ["costume"],
      { label: "costume", uppercaseOnly: true }),
    entry("costume-cue", ["wardrobe"],
      { label: "wardrobe", uppercaseOnly: true }),

    // -- Whole looks -------------------------------------------------------------
    entry("outfit", [
      "outfit", "outfits", "attire", "getup", "get-up",
      "in costume", "a costume", "the costume", "her costume",
      "his costume", "their costume", "halloween costume",
      "period costume", "matching outfits", "sunday best",
      "street clothes", "work clothes", "casual clothes",
      "evening clothes", "best clothes", "suit of armor",
      "suit of armour", "armor", "armour", "spacesuit",
      "wetsuit", "swimsuit", "bathing suit", "tracksuit",
      "jumpsuit", "romper", "overalls", "dungarees", "leotard",
      "tutu", "toga", "kimono", "sari", "dashiki",
    ]),
    entry("uniform", [
      "school uniform", "police uniform", "military uniform",
      "dress uniform", "nurse's uniform", "nurses uniform",
      "work uniform", "team uniform", "uniform jacket",
      "scrubs", "lab coat", "white coat", "hazmat suit",
      "flight suit", "boiler suit", "fatigues", "apron",
      "chef's whites", "nun's habit", "religious habit",
      "cassock", "vestments", "clerical collar",
    ]),
    entry("uniform", ["uniform", "uniforms"],
      { notFollowedBy: UNIFORM_ADJECTIVE_FOLLOWERS }),
    entry("formal-wear", [
      "tuxedo", "tuxedos", "dinner jacket", "tailcoat",
      "evening gown", "ball gown", "ballgown", "wedding dress",
      "bridal gown", "wedding gown", "cocktail dress",
      "prom dress", "three-piece suit", "three piece suit",
      "business suit", "morning suit", "dinner suit",
      "suit and tie", "black tie", "white tie",
      "a suit", "the suit", "her suit", "his suit",
      "their suit", "new suit", "old suit",
    ]),
    // Bare "suit" so a modified suit ("a vintage tailored
    // suit") counts, fenced against the verb ("suit yourself",
    // "will suit her"); "suit up" is the change phrase and
    // wins by length, "suit of armor" the outfit phrase.
    entry("formal-wear", ["suit"], {
      notFollowedBy: [...VERB_OBJECTS],
      notPrecededBy: ["to", "will", "would", "can", "could",
        "shall", "should", "must", "please", "does", "do", "did"],
    }),

    // -- Garments ------------------------------------------------------------------
    entry("dress", [
      "sundress", "sundresses", "maxi dress", "slip dress",
      "shift dress", "tea dress", "party dress", "summer dress",
      "a dress", "the dress", "her dress", "his dress",
      "their dress", "her dresses", "his dresses",
      "their dresses", "these dresses", "those dresses",
      "gown", "gowns", "skirt", "skirts", "miniskirt",
      "pencil skirt", "pleated skirt",
    ], { notFollowedBy: ["code", "rehearsal"] }),
    entry("dress", ["dress"], {
      notFollowedBy: ["code", "rehearsal", "up", "down",
        ...VERB_OBJECTS],
      notPrecededBy: DRESS_VERB_PRECEDERS,
    }),
    entry("outerwear", [
      "trench coat", "raincoat", "overcoat", "peacoat",
      "winter coat", "fur coat", "puffer jacket",
      "bomber jacket", "varsity jacket", "suit jacket",
      "life jacket", "denim jacket", "leather jacket",
      "jacket", "jackets", "blazer", "blazers", "parka",
      "hoodie", "hoodies", "poncho", "cape", "cloak", "shawl",
      "windbreaker", "anorak", "straitjacket",
    ], { notPrecededBy: ["book"] }),
    entry("outerwear", ["coat", "coats"],
      { notFollowedBy: ["of", "the"] }),
    entry("top", [
      "dress shirt", "polo shirt", "flannel shirt",
      "button-down shirt", "button down shirt", "t-shirt",
      "tee shirt", "tank top", "crop top", "shirt", "shirts",
      "blouse", "blouses", "sweater", "sweaters", "sweatshirt",
      "cardigan", "turtleneck", "henley", "jersey", "jerseys",
      "team jersey", "sweater vest", "bulletproof vest",
      "life vest", "a vest", "her vest", "his vest",
      "waistcoat", "camisole", "corset", "bodice",
      "undershirt", "thermal top", "sleeve", "sleeves",
      "zipper",
    ]),
    entry("top", ["jumper"], { notFollowedBy: ["cables", "cable"] }),
    entry("bottoms", [
      "trousers", "pants", "jeans", "skinny jeans", "shorts",
      "denim shorts", "cargo pants", "leggings", "chinos",
      "khakis", "slacks", "culottes", "capris", "sweatpants",
      "joggers", "tights", "kilt", "sarong", "bell-bottoms",
    ]),
    entry("sleepwear-underwear", [
      "pajamas", "pyjamas", "nightgown", "nightshirt",
      "bathrobe", "dressing gown", "housecoat", "robe", "robes",
      "underwear", "underpants", "boxer shorts", "his boxers",
      "her boxers", "his briefs", "her briefs", "bra",
      "brassiere", "her slip", "his slip", "silk slip",
      "long johns", "thermal underwear", "lingerie",
      "negligee", "stockings",
    ]),

    // -- Footwear, headwear, accessories, hair and makeup -------------------------
    entry("footwear", [
      "shoes", "a shoe", "her shoe", "his shoe", "boots",
      "a boot", "her boots", "his boots", "sneakers", "heels",
      "high heels", "stiletto heels", "stilettos", "sandals",
      "flip-flops", "slippers", "loafers", "oxfords", "brogues",
      "ballet flats", "her flats", "her pumps", "a pair of pumps",
      "her trainers", "a pair of trainers", "running trainers",
      "cleats", "ice skates", "roller skates", "snowshoes",
      "galoshes", "wellingtons", "clogs", "moccasins",
      "espadrilles",
    ]),
    entry("headwear", [
      "fedora", "bowler hat", "top hat", "baseball cap",
      "flat cap", "sun hat", "straw hat", "cowboy hat",
      "a hat", "the hat", "her hat", "his hat", "hats",
      "a cap", "her cap", "his cap", "helmet", "helmets",
      "hard hat", "graduation cap", "mortarboard", "chef's hat",
      "beanie", "bonnet", "beret", "turban", "hijab",
      "headscarf", "bandana", "earmuffs", "tiara", "veil",
      "veils", "balaclava", "ski mask", "gas mask",
      "a crown", "the crown", "her crown", "his crown",
      "gold crown", "paper crown", "her hood", "his hood",
      "hood up", "hood down",
    ]),
    entry("accessories", [
      "gloves", "boxing gloves", "mittens", "scarf", "scarves",
      "muffler", "necktie", "bow tie", "a tie", "the tie",
      "her tie", "his tie", "her ties", "his ties", "cravat",
      "ascot", "tie clip", "pocket square", "suspenders",
      "a belt", "the belt", "her belt", "his belt", "belts",
      "sunglasses", "eyeglasses", "reading glasses",
      "wearing glasses", "her glasses", "his glasses",
      "spectacles", "necklace", "earrings", "bracelet",
      "wedding ring", "engagement ring", "nose ring",
      "signet ring", "a ring", "her ring", "his ring",
      "wristwatch", "pocket watch", "a watch", "her watch",
      "his watch", "handbag", "tote bag", "shoulder bag",
      "a purse", "her purse", "backpack", "satchel",
      "cufflinks", "brooch", "pendant", "locket", "choker",
      "anklet", "stole", "feather boa", "masquerade mask",
      "face mask", "a mask", "her mask", "his mask", "badge",
      "name tag", "lanyard", "shoelaces", "contact lenses",
      "shirt collar", "a collar", "her collar", "his collar",
      "shirt cuffs",
    ], { notFollowedBy: ["compartment"] }),
    entry("accessories", ["bow in her hair", "bow in his hair"],
      { bodyPlace: "hair" }),
    entry("hair-makeup", [
      "wig", "wigs", "toupee", "hairpiece", "hair extensions",
      "lipstick", "eyeliner", "mascara", "rouge", "fake beard",
      "false beard", "fake mustache", "fake moustache",
      "face paint", "body paint", "nail polish",
      "false eyelashes",
    ]),
    entry("hair-makeup", ["makeup"],
      { notFollowedBy: ["artist", "department", "room"] }),

    // -- Change and state -----------------------------------------------------------
    entry("costume-change", [
      "costume change", "wardrobe change", "quick change",
    ], { label: "costume change" }),
    entry("costume-change", [
      "changes into", "change into", "changed into",
      "changing into", "changes out of", "changed out of",
      "puts on her", "puts on his", "puts on their",
      "put on her", "put on his", "put on their",
      "takes off her", "takes off his", "takes off their",
      "take off her", "take off his", "take off their",
      "removes her", "removes his", "removes their",
      "remove her", "remove his", "remove their",
      "strips off", "strips down", "undresses", "undressing",
      "gets dressed", "getting dressed", "dressing",
      "slips into", "slipped into", "shrugs into",
      "shrugged into", "shrugs off", "shrugged off",
      "buttons up", "buttoning up", "zips up", "zipping up",
      "unbuttons", "unzips", "dress up", "dresses up",
      "dressed up", "suit up", "suits up",
    ]),
    entry("wardrobe-state", [
      "barefoot", "bare feet", "shirtless", "topless",
      "naked", "nude", "undressed", "half-dressed",
      "fully dressed", "well-dressed", "poorly dressed",
      "dressed in", "dressed as", "dressed for", "in rags",
      "wearing only", "wrapped in a towel",
      "nothing but a towel",
    ]),

    // -- Generic garment reference ---------------------------------------------------
    entry("garment-mention", [
      "clothes", "clothing", "garment", "garments",
      "piece of clothing",
    ]),
  ];

interface CompiledPhrase {
  entry: ScreenplayCostumePhraseEntry;
  phrase: string;
  pattern: RegExp;
  order: number;
}

const COMPILED_PHRASES: readonly CompiledPhrase[] =
  SCREENPLAY_COSTUME_PHRASES.flatMap((phraseEntry, entryIndex) =>
    phraseEntry.phrases.map((phrase, phraseIndex) => ({
      entry: phraseEntry,
      phrase,
      order: entryIndex * 1000 + phraseIndex,
      pattern: new RegExp(
        `(?<![a-z0-9'])` +
          escapeRegExp(phrase)
            .replace(/ /g, "\\s+")
            .replace(/-/g, "[-\\s]+") +
          `(?![a-z0-9'])` +
          (phraseEntry.notFollowedBy
            ? `(?!\\s+(?:${phraseEntry.notFollowedBy
                .map(escapeRegExp).join("|")})\\b)`
            : ""),
        "g",
      ),
    })),
  );

const CATEGORY_ORDER = new Map<string, number>(
  SCREENPLAY_COSTUME_CATEGORIES.map((category, index) => [category, index]),
);
const MATERIAL_ORDER = new Map<string, number>(
  SCREENPLAY_COSTUME_MATERIALS.map((material, index) => [material, index]),
);

// ---------------------------------------------------------------------------
// Mention classification in one text
// ---------------------------------------------------------------------------

export type ScreenplayCostumeCasing =
  | "uppercase"
  | "lowercase"
  | "capitalised"
  | "mixed"
  | "no-letters";

/** How the mention is written: a declaration (uppercase,
 *  element- or sentence-opening, or in a centred element) or
 *  prose inside an action sentence. A surface shape of the
 *  writing, not a verdict on either. */
export type ScreenplayCostumeForm = "declared" | "prose";

export interface ScreenplayCostumeMatch {
  category: ScreenplayCostumeCategory;
  /** The matched surface text, as written. */
  evidence: string;
  /** Span in the text the match was found in (start inclusive). */
  start: number;
  end: number;
  /** Cue label the mention is written under ("costume",
   *  "wardrobe", "costume change"), or null when the phrase is
   *  not a label. */
  label: string | null;
  /** Material or pattern wording the phrase names or that
   *  stands next to it ("leather jacket", "a plaid shirt",
   *  "a dress of silk"), or null. */
  material: ScreenplayCostumeMaterial | null;
  /** Colour word inside the mention or standing next to it
   *  ("a red dress", "black boots", "the dress is red"),
   *  lowercased, or null. */
  colour: string | null;
  /** Body-place wording in the phrase or in the prepositional
   *  words just after it in the same clause ("a necklace
   *  around her neck"), or null. */
  bodyPlace: ScreenplayCostumeBodyPlace | null;
  /** Wardrobe verb in lemma form, from the evidence or the
   *  words standing with it ("changes into" → "change",
   *  "wears a red dress" → "wear", "the dress tears" →
   *  "tear"). Label declarations ("COSTUME:") carry none. */
  verb: string | null;
  /** Condition, fit, and style modifiers standing next to the
   *  mention, in written order. */
  modifiers: string[];
  /** Detail named after the mention ("silk" in "a dress of
   *  silk", "Mara in a red dress" in "COSTUME: Mara in a red
   *  dress"), as written, or null when none is named in the
   *  same clause. */
  detail: string | null;
  casing: ScreenplayCostumeCasing;
  form: ScreenplayCostumeForm;
  /** The match opens the element text. */
  startsElement: boolean;
  /** The match opens a sentence (or the element). */
  startsSentence: boolean;
}

function casingOf(text: string): ScreenplayCostumeCasing {
  const letters = text.match(/[A-Za-z]/g) ?? [];
  if (letters.length === 0) return "no-letters";
  if (letters.every((letter) => letter === letter.toUpperCase())) {
    return "uppercase";
  }
  if (letters.every((letter) => letter === letter.toLowerCase())) {
    return "lowercase";
  }
  const words = text.trim().split(/\s+/).filter(Boolean);
  const capitalised = words.every((word) => {
    const wordLetters = word.match(/[A-Za-z]/g) ?? [];
    const firstLetter = wordLetters[0];
    if (firstLetter === undefined) return true;
    return firstLetter === firstLetter.toUpperCase() &&
      wordLetters.slice(1).every(
        (letter) => letter === letter.toLowerCase());
  });
  return capitalised ? "capitalised" : "mixed";
}

function startsSentenceAt(masked: string, start: number): boolean {
  const before = masked.slice(0, start);
  if (before.trim() === "") return true;
  const lastChar = before.trimEnd().slice(-1);
  return ".!?:;—–-(\n".includes(lastChar) ||
    /\n\s*$/.test(before);
}

const DETAIL_STOP_WORDS = new Set([
  "as", "while", "when", "then", "before", "after", "until",
  "who", "which", "that",
]);
const DETAIL_TRAILING = new Set([
  "the", "a", "an", "and", "of", "to", "with", "into", "on",
]);

function detailAfter(
  text: string,
  masked: string,
  end: number,
  phrase: string,
): string | null {
  const rest = masked.slice(end);
  let capture: string | null = null;
  let captureOffset = 0;
  if (phrase.endsWith(":")) {
    // The label carries its colon ("COSTUME: Mara in red"): the
    // detail follows directly.
    const direct = /^\s+([^.,;:!?()\n]+)/.exec(rest);
    if (direct) {
      capture = direct[1];
      captureOffset = direct[0].length - direct[1].length;
    }
  }
  if (capture === null) {
    const setOff = /^\s*[:\-—]\s*([^.,;:!?()\n]+)/.exec(rest);
    if (setOff) {
      capture = setOff[1];
      captureOffset = setOff[0].length - setOff[1].length;
    }
  }
  if (capture === null) {
    const phraseTokens = phrase.split(/[\s-]+/);
    if (phraseTokens[phraseTokens.length - 1] === "of") {
      const direct = /^\s+([^.,;:!?()\n]+)/.exec(rest);
      if (direct) {
        capture = direct[1];
        captureOffset = direct[0].length - direct[1].length;
      }
    } else {
      const of = /^\s+of\s+([^.,;:!?()\n]+)/i.exec(rest);
      if (of) {
        capture = of[1];
        captureOffset = of[0].length - of[1].length;
      }
    }
  }
  if (capture === null) return null;
  const words = capture.trim().split(/\s+/).filter(Boolean);
  const kept: string[] = [];
  for (const word of words) {
    if (kept.length >= 8) break;
    if (kept.length > 0 &&
        DETAIL_STOP_WORDS.has(word.toLowerCase())) break;
    kept.push(word);
  }
  while (kept.length > 0 &&
      DETAIL_TRAILING.has(kept[kept.length - 1].toLowerCase())) {
    kept.pop();
  }
  if (kept.length === 0) return null;
  // The capture indexes into the masked text, whose length
  // matches the original; re-read that span from the original
  // with notes and emphasis removed, so casing prints as
  // written and a masked [[note]] inside the clause leaves no
  // gap in the detail.
  const joined = kept.join(" ");
  const cleaned = text
    .slice(end + captureOffset, end + captureOffset + capture.length)
    .replace(/\[\[[\s\S]*?\]\]/g, " ")
    .replace(/\*\*\*|\*\*|\*|___|__|_/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const cleanedWords = cleaned.split(/\s+/).filter(Boolean)
    .slice(0, kept.length);
  return cleanedWords.join(" ") || joined;
}

/** Tokens immediately before a match, nearest last, limited to
 *  the same clause: a sentence or clause break ends the run, so
 *  wording from a previous sentence never attaches. */
function tokensBefore(maskedLower: string, start: number): string[] {
  const clause = maskedLower.slice(0, start).split(/[.!?;:()\n]/);
  const last = clause[clause.length - 1];
  return last.match(/[a-z']+(?:-[a-z']+)?/g) ?? [];
}

const SKIP_BEFORE = new Set([
  "a", "an", "the", "her", "his", "their", "my", "your", "our",
  "its", "this", "that", "these", "those", "in", "on", "into",
  "as", "of", "with", "pair",
]);

const BODY_PLACE_PATTERNS: ReadonlyArray<{
  pattern: RegExp;
  bodyPlace: ScreenplayCostumeBodyPlace;
}> = [
  { pattern: /\b(?:on|over|around|atop)\s+(?:her|his|their|the|a)\s+head\b/,
    bodyPlace: "head" },
  { pattern: /\b(?:around|round|at|on)\s+(?:her|his|their|the|a)\s+neck\b/,
    bodyPlace: "neck" },
  { pattern: /\b(?:over|on|around|across)\s+(?:her|his|their|the)\s+shoulders?\b/,
    bodyPlace: "shoulders" },
  { pattern: /\b(?:at|around|round|on)\s+(?:her|his|their|the|a)\s+waist\b/,
    bodyPlace: "waist" },
  { pattern: /\b(?:on|around|at)\s+(?:her|his|their|the)\s+hips?\b/,
    bodyPlace: "hips" },
  { pattern: /\b(?:on|over)\s+(?:her|his|their|the)\s+(?:feet|foot)\b/,
    bodyPlace: "feet" },
  { pattern: /\b(?:on|in|over)\s+(?:her|his|their|the)\s+hands?\b/,
    bodyPlace: "hands" },
  { pattern: /\b(?:over|on|around)\s+(?:her|his|their|the|a)\s+arms?\b/,
    bodyPlace: "arm" },
  { pattern: /\b(?:on|over|across)\s+(?:her|his|their|the)\s+back\b/,
    bodyPlace: "back" },
  { pattern: /\b(?:on|over|across|at)\s+(?:her|his|their|the)\s+chest\b/,
    bodyPlace: "chest" },
  { pattern: /\b(?:on|around)\s+(?:her|his|their|the|a)\s+wrist\b/,
    bodyPlace: "wrist" },
  { pattern: /\b(?:on)\s+(?:her|his|their|the|a)\s+finger\b/,
    bodyPlace: "finger" },
  { pattern: /\b(?:in|on)\s+(?:her|his|their|the)\s+ears?\b/,
    bodyPlace: "ears" },
  { pattern: /\b(?:on|over|across)\s+(?:her|his|their|the)\s+face\b/,
    bodyPlace: "face" },
  { pattern: /\b(?:in|on|through)\s+(?:her|his|their|the)\s+hair\b/,
    bodyPlace: "hair" },
];

function bodyPlaceOf(
  phraseEntry: ScreenplayCostumePhraseEntry,
  maskedLower: string,
  start: number,
  end: number,
): ScreenplayCostumeBodyPlace | null {
  if (phraseEntry.bodyPlace) return phraseEntry.bodyPlace;
  const evidence = maskedLower.slice(start, end);
  for (const { pattern, bodyPlace } of BODY_PLACE_PATTERNS) {
    if (pattern.test(evidence)) return bodyPlace;
  }
  // The prepositional words just after the mention in the same
  // clause, up to eight tokens ("a necklace around her neck",
  // "a coat over his shoulders", "boots on her feet"). A bare
  // body noun with no preposition ("the dress, her hands
  // shaking") does not attach.
  const clause = maskedLower.slice(end).split(/[.,;:!?()\n]/)[0];
  const tokens = clause.match(/[a-z']+(?:-[a-z']+)?/g) ?? [];
  const window = tokens.slice(0, 8).join(" ");
  let best: { bodyPlace: ScreenplayCostumeBodyPlace; at: number } | null =
    null;
  for (const { pattern, bodyPlace } of BODY_PLACE_PATTERNS) {
    const found = pattern.exec(window);
    if (found && (best === null || found.index < best.at)) {
      best = { bodyPlace, at: found.index };
    }
  }
  return best?.bodyPlace ?? null;
}

/** Nearest word of a vocabulary standing with a mention: inside
 *  the evidence, within three tokens before it across articles,
 *  possessives, and the other adjective vocabularies ("a torn
 *  red dress", "a red leather jacket"), or named after "of"
 *  or a copula just after it ("a dress of silk", "the dress
 *  is red"). */
function adjacentWord(
  vocabulary: ReadonlySet<string>,
  maskedLower: string,
  start: number,
  end: number,
  evidence: string,
): string | null {
  for (const token of evidence.toLowerCase()
    .match(/[a-z']+(?:-[a-z']+)?/g) ?? []) {
    if (vocabulary.has(token)) return token;
  }
  const before = tokensBefore(maskedLower, start);
  for (let i = before.length - 1, steps = 0;
      i >= 0 && steps < 4; i -= 1, steps += 1) {
    const token = before[i];
    if (vocabulary.has(token)) return token;
    if (!SKIP_BEFORE.has(token) && !COLOUR_SET.has(token) &&
        !MATERIAL_SET.has(token) && !MODIFIER_SET.has(token)) {
      break;
    }
  }
  const after = /^\s+(?:of|is|was)\s+([a-z']+(?:-[a-z']+)?)\b/
    .exec(maskedLower.slice(end));
  if (after && vocabulary.has(after[1])) return after[1];
  return null;
}

function colourOf(
  maskedLower: string,
  start: number,
  end: number,
  evidence: string,
  phrase: string,
): string | null {
  const adjacent = adjacentWord(
    COLOUR_SET, maskedLower, start, end, evidence);
  if (adjacent) return adjacent;
  // A colour opening a label's detail ("COSTUME: red dress for
  // Mara") is the cue's written colour.
  if (phrase.endsWith(":")) {
    const after = /^\s+([a-z']+)(?:\s+([a-z']+))?\b/
      .exec(maskedLower.slice(end));
    if (after && COLOUR_SET.has(after[1])) return after[1];
    if (after?.[2] && COLOUR_SET.has(after[2])) return after[2];
  }
  return null;
}

function materialOf(
  phraseEntry: ScreenplayCostumePhraseEntry,
  maskedLower: string,
  start: number,
  end: number,
  evidence: string,
): ScreenplayCostumeMaterial | null {
  if (phraseEntry.material) return phraseEntry.material;
  const adjacent = adjacentWord(
    MATERIAL_SET, maskedLower, start, end, evidence);
  return adjacent as ScreenplayCostumeMaterial | null;
}

function modifiersAround(
  maskedLower: string,
  start: number,
  end: number,
  evidence: string,
  entryModifiers: readonly string[] | undefined,
): string[] {
  const found: string[] = [];
  const add = (word: string): void => {
    if (!found.includes(word)) found.push(word);
  };
  // Up to four tokens before, across articles, possessives,
  // colour, and material words ("a torn red dress" carries
  // "torn"; "a red leather jacket" carries none), collected in
  // written order. A word outside those vocabularies ends the
  // run, so a modifier from an earlier noun phrase does not
  // attach.
  const before = tokensBefore(maskedLower, start);
  const beforeModifiers: string[] = [];
  for (let i = before.length - 1, steps = 0;
      i >= 0 && steps < 4; i -= 1, steps += 1) {
    const token = before[i];
    if (MODIFIER_SET.has(token)) {
      beforeModifiers.unshift(token);
    } else if (!SKIP_BEFORE.has(token) && !COLOUR_SET.has(token) &&
        !MATERIAL_SET.has(token)) {
      break;
    }
  }
  for (const word of beforeModifiers) add(word);
  for (const word of entryModifiers ?? []) add(word);
  for (const token of evidence.toLowerCase()
    .match(/[a-z']+(?:-[a-z']+)?/g) ?? []) {
    if (MODIFIER_SET.has(token)) add(token);
  }
  // A condition word standing just after the mention ("the
  // coat, muddy and torn" reads its first; "the dress torn at
  // the hem" likewise).
  const afterTokens = maskedLower.slice(end)
    .match(/^\s*,?\s*([a-z']+(?:-[a-z']+)?)\b/);
  if (afterTokens && MODIFIER_SET.has(afterTokens[1])) {
    add(afterTokens[1]);
  }
  return found;
}

function verbOf(
  maskedLower: string,
  start: number,
  end: number,
  evidence: string,
): string | null {
  const tokens = evidence.toLowerCase().match(/[a-z']+/g) ?? [];
  for (const token of tokens) {
    const lemma = VERB_LEMMA_BY_FORM.get(token);
    if (lemma) return lemma;
    if (BASE_FORM_VERBS.has(token)) return token;
  }
  // The verb standing just before the mention, across articles,
  // possessives, colour, material, modifier, and preposition
  // words ("wears a red dress", "puts on her coat", "dressed
  // in a suit"). Any other word ends the run.
  const before = tokensBefore(maskedLower, start);
  for (let i = before.length - 1, steps = 0;
      i >= 0 && steps < 5; i -= 1, steps += 1) {
    const token = before[i];
    const lemma = VERB_LEMMA_BY_FORM.get(token);
    if (lemma) return lemma;
    if (!SKIP_BEFORE.has(token) && !COLOUR_SET.has(token) &&
        !MATERIAL_SET.has(token) && !MODIFIER_SET.has(token) &&
        token !== "on" && token !== "off" && token !== "up" &&
        token !== "out") {
      break;
    }
  }
  // A verb standing just after it ("the dress tears", "her
  // coat hangs by the door").
  const after = /^\s+([a-z']+)\b/.exec(maskedLower.slice(end));
  if (after) {
    const lemma = VERB_LEMMA_BY_FORM.get(after[1]);
    if (lemma) return lemma;
  }
  return null;
}

export interface ClassifyScreenplayCostumeTextOptions {
  /** Count bare garment references (default true). */
  includeGenericGarmentMentions?: boolean;
  /** Element the text sits in; centred elements are
   *  declarations by placement. */
  elementType?: ScreenplayCostumeScannedType;
}

/**
 * Costume-language matches in one text, in span order. A match
 * overlapping a longer match is dropped: the longer phrase is
 * the one counted. Spans index into the supplied text.
 */
export function classifyScreenplayCostumeText(
  text: string,
  options: ClassifyScreenplayCostumeTextOptions = {},
): ScreenplayCostumeMatch[] {
  const masked = maskText(text);
  const lower = masked.toLowerCase();
  interface RawMatch {
    compiled: CompiledPhrase;
    start: number;
    end: number;
  }
  const all: RawMatch[] = [];
  for (const compiled of COMPILED_PHRASES) {
    if (compiled.entry.category === "garment-mention" &&
        options.includeGenericGarmentMentions === false) {
      continue;
    }
    compiled.pattern.lastIndex = 0;
    let found: RegExpExecArray | null;
    while ((found = compiled.pattern.exec(lower)) !== null) {
      const start = found.index;
      const end = found.index + found[0].length;
      const evidence = text.slice(start, end);
      const casing = casingOf(evidence);
      const sentenceStart = startsSentenceAt(masked, start);
      const preceding = /([a-z']+)[^a-z']*$/
        .exec(lower.slice(0, start).trimEnd())?.[1];
      const fencedOut =
        (compiled.entry.uppercaseOnly && casing !== "uppercase") ||
        (compiled.entry.lowercaseOnly && casing !== "lowercase") ||
        (compiled.entry.declaredOnly &&
          casing !== "uppercase" &&
          !(sentenceStart &&
            (casing === "capitalised" || casing === "mixed"))) ||
        (preceding !== undefined &&
          (compiled.entry.notPrecededBy?.includes(preceding) ??
            false));
      if (!fencedOut) all.push({ compiled, start, end });
      if (compiled.pattern.lastIndex === found.index) {
        compiled.pattern.lastIndex += 1;
      }
    }
  }
  const kept = all.filter(
    (match, index) =>
      !all.some(
        (other, otherIndex) =>
          otherIndex !== index &&
          other.start < match.end &&
          match.start < other.end &&
          (other.end - other.start > match.end - match.start ||
            (other.end - other.start === match.end - match.start &&
              (other.start < match.start ||
                (other.start === match.start &&
                  other.compiled.order < match.compiled.order)))),
      ),
  );
  kept.sort((a, b) => a.start - b.start || b.end - a.end);
  return kept.map(({ compiled, start, end }) => {
    const evidence = text.slice(start, end);
    const casing = casingOf(evidence);
    const startsElement = masked.slice(0, start).trim() === "";
    const startsSentence = startsSentenceAt(masked, start);
    const declared =
      casing === "uppercase" ||
      startsElement ||
      startsSentence ||
      options.elementType === "centered";
    return {
      category: compiled.entry.category,
      evidence,
      start,
      end,
      label: compiled.entry.label ?? null,
      material: materialOf(compiled.entry, lower, start, end, evidence),
      colour: colourOf(lower, start, end, evidence, compiled.phrase),
      bodyPlace: bodyPlaceOf(compiled.entry, lower, start, end),
      verb: verbOf(lower, start, end, evidence),
      modifiers: modifiersAround(
        lower, start, end, evidence, compiled.entry.modifiers),
      detail: detailAfter(text, masked, end, compiled.phrase),
      casing,
      form: declared ? "declared" : "prose",
      startsElement,
      startsSentence,
    };
  });
}

// ---------------------------------------------------------------------------
// Script scan: scenes and positions
// ---------------------------------------------------------------------------

interface SceneRecord {
  sceneIndex: number;
  sceneNumber: string;
  heading: string;
  headingElement: number;
  start: number;
  endExclusive: number;
  actionWords: number;
  printingIndexes: number[];
}

interface ScriptScan {
  scenes: SceneRecord[];
  /** Scene containing each element, or null in the prelude. */
  elementScene: Array<SceneRecord | null>;
  printingIndexes: number[];
  actionWords: number;
  scannedElements: number;
}

function scanScript(script: ScreenplayScript): ScriptScan {
  const scenes: SceneRecord[] = [];
  const elementScene: Array<SceneRecord | null> = [];
  const printingIndexes: number[] = [];
  let current: SceneRecord | null = null;
  let actionWords = 0;
  let scannedElements = 0;

  script.elements.forEach((element, elementIndex) => {
    if (element.type === "scene_heading") {
      const sceneIndex = scenes.length + 1;
      if (current) current.endExclusive = elementIndex;
      current = {
        sceneIndex,
        sceneNumber: element.sceneNumber ?? String(sceneIndex),
        heading: element.text,
        headingElement: elementIndex,
        start: elementIndex,
        endExclusive: script.elements.length,
        actionWords: 0,
        printingIndexes: [],
      };
      scenes.push(current);
    }
    elementScene.push(current);
    if (PRINTING_TYPES.has(element.type)) {
      printingIndexes.push(elementIndex);
      if (current && element.type !== "scene_heading") {
        current.printingIndexes.push(elementIndex);
      }
    }
    if (element.type === "action") {
      const words = countWords(element.text);
      actionWords += words;
      if (current) current.actionWords += words;
    }
    if (element.type === "action" || element.type === "centered") {
      scannedElements += 1;
    }
  });
  return { scenes, elementScene, printingIndexes, actionWords,
    scannedElements };
}

// ---------------------------------------------------------------------------
// Report shapes
// ---------------------------------------------------------------------------

export type ScreenplayCostumePlacement =
  | "prelude"
  | "scene-opening"
  | "within-scene"
  | "scene-closing"
  | "no-scenes";

export const SCREENPLAY_COSTUME_PLACEMENTS: readonly
  ScreenplayCostumePlacement[] = [
    "prelude", "scene-opening", "within-scene", "scene-closing",
    "no-scenes",
  ];

export interface ScreenplayCostumeMention {
  /** 1-based position among costume mentions. */
  position: number;
  elementIndex: number;
  elementType: ScreenplayCostumeScannedType;
  category: ScreenplayCostumeCategory;
  evidence: string;
  /** Span in the element text (start inclusive). */
  start: number;
  end: number;
  label: string | null;
  material: ScreenplayCostumeMaterial | null;
  colour: string | null;
  bodyPlace: ScreenplayCostumeBodyPlace | null;
  verb: string | null;
  modifiers: string[];
  detail: string | null;
  casing: ScreenplayCostumeCasing;
  form: ScreenplayCostumeForm;
  startsElement: boolean;
  startsSentence: boolean;
  /** Scene the element sits in, or null in the prelude. */
  sceneIndex: number | null;
  sceneHeading: string | null;
  placement: ScreenplayCostumePlacement;
  /** Element is the first / last printing element of its scene
   *  (after the heading). Both can hold in a one-element scene;
   *  placement then reads scene-opening. */
  isFirstPrintingInScene: boolean;
  isLastPrintingInScene: boolean;
  /** Mentions in the same element, and this mention's index. */
  mentionsInElement: number;
  indexInElement: number;
  excerpt: string;
  pageEstimate: number | null;
  /** elementIndex / total elements. */
  shareOfElements: number;
  /** Estimated-page position as a share of the script's length. */
  shareOfEstimatedPages: number | null;
  /** Script third by element position (1..3). */
  third: 1 | 2 | 3;
  /** Elements since the previous mention, or null for the first. */
  elementsSincePrevious: number | null;
}

export interface ScreenplayCostumeSceneCoverage {
  sceneIndex: number;
  sceneNumber: string;
  heading: string;
  headingElement: number;
  mentions: number;
  /** Any written costume cue in the scene. */
  hasCostume: boolean;
  declared: number;
  prose: number;
  /** Distinct values in first-written order. */
  categories: ScreenplayCostumeCategory[];
  materials: ScreenplayCostumeMaterial[];
  colours: string[];
  verbs: string[];
  details: string[];
  actionWords: number;
  /** Mentions per 100 action words; null with no action words. */
  mentionsPer100ActionWords: number | null;
  firstMentionElement: number | null;
  lastMentionElement: number | null;
  /** Costume language in the scene's first / last printing
   *  element after the heading. */
  opensWithCostume: boolean;
  closesWithCostume: boolean;
  elementIndexes: number[];
}

export interface ScreenplayCostumeCategoryRow {
  category: ScreenplayCostumeCategory;
  label: string;
  count: number;
  shareOfMentions: number;
  declared: number;
  prose: number;
  scenes: number;
  firstElementIndex: number | null;
  lastElementIndex: number | null;
}

export interface ScreenplayCostumeCountRow<T extends string> {
  value: T;
  count: number;
  share: number;
}

export interface ScreenplayCostumeDetailRow {
  /** Detail as first written. */
  detail: string;
  /** Case-folded grouping key. */
  key: string;
  count: number;
  shareOfDetails: number;
  categories: ScreenplayCostumeCategory[];
  firstElementIndex: number;
  lastElementIndex: number;
}

export interface ScreenplayCostumeGap {
  fromElementIndex: number;
  toElementIndex: number;
  /** Elements strictly between the two mentions. */
  elementsBetween: number;
  scenesCrossed: number;
  estimatedPagesBetween: number | null;
}

export interface ScreenplayCostumeThird {
  third: 1 | 2 | 3;
  mentions: number;
  declared: number;
  prose: number;
  distinctCategories: number;
  distinctMaterials: number;
  scenesStarting: number;
  scenesWithCostume: number;
}

export type ScreenplayCostumeObservationCode =
  | "empty-script"
  | "no-costume-language"
  | "no-scenes"
  | "all-scenes-covered"
  | "no-scene-covered"
  | "long-uncovered-run"
  | "declared-only"
  | "prose-only"
  | "single-category"
  | "material-wording"
  | "colour-wording"
  | "details-named"
  | "multi-mention-elements"
  | "opening-costume"
  | "closing-costume"
  | "generic-mentions-only";

export interface ScreenplayCostumeObservation {
  code: ScreenplayCostumeObservationCode;
  message: string;
  /** Element or scene indexes the observation points at. */
  refs: number[];
  names: string[];
}

export interface ScreenplayCostumeDepthSummary {
  elements: number;
  scenes: number;
  scannedElements: number;
  actionWords: number;
  mentions: number;
  distinctCategories: number;
  distinctMaterials: number;
  distinctColours: number;
  distinctBodyPlaces: number;
  distinctVerbs: number;
  distinctDetails: number;
  declared: number;
  prose: number;
  inAction: number;
  inCentered: number;
  genericMentions: number;
  labelNamed: number;
  materialNamed: number;
  colourNamed: number;
  bodyPlaceNamed: number;
  verbNamed: number;
  modifierCarrying: number;
  detailNamed: number;
  prelude: number;
  sceneOpening: number;
  withinScenes: number;
  sceneClosing: number;
  noScenes: number;
  scenesWithCostume: number;
  scenesWithoutCostume: number;
  /** scenesWithCostume / scenes; 0 when there are no scenes. */
  sceneCoverage: number;
  longestUncoveredRun: number;
  mentionsPerScene: number | null;
  mentionsPerEstimatedPage: number | null;
  mentionsPer100Elements: number | null;
  mentionsPer100ActionWords: number | null;
  multiMentionElements: number;
  largestElementMentionCount: number;
  estimatedPages: number;
  pageCount: number;
  firstMention: string | null;
  firstMentionCategory: ScreenplayCostumeCategory | null;
  firstMentionElement: number | null;
  lastMention: string | null;
  lastMentionCategory: ScreenplayCostumeCategory | null;
  lastMentionElement: number | null;
  /** Elements before the first / after the last mention. */
  leadingElements: number | null;
  trailingElements: number | null;
  meanGapElements: number | null;
  medianGapElements: number | null;
  longestGapElements: number | null;
}

export interface ScreenplayCostumeDepthReport {
  descriptiveOnly: true;
  summary: ScreenplayCostumeDepthSummary;
  mentions: ScreenplayCostumeMention[];
  categoryRows: ScreenplayCostumeCategoryRow[];
  materialRows: Array<
    ScreenplayCostumeCountRow<ScreenplayCostumeMaterial>>;
  bodyPlaceRows: Array<
    ScreenplayCostumeCountRow<ScreenplayCostumeBodyPlace>>;
  colourRows: Array<ScreenplayCostumeCountRow<string>>;
  labelRows: Array<ScreenplayCostumeCountRow<string>>;
  verbRows: Array<ScreenplayCostumeCountRow<string>>;
  modifierRows: Array<ScreenplayCostumeCountRow<string>>;
  elementTypeRows: Array<
    ScreenplayCostumeCountRow<ScreenplayCostumeScannedType>>;
  formRows: Array<ScreenplayCostumeCountRow<ScreenplayCostumeForm>>;
  casingRows: Array<
    ScreenplayCostumeCountRow<ScreenplayCostumeCasing>>;
  placementRows: Array<
    ScreenplayCostumeCountRow<ScreenplayCostumePlacement>>;
  detailRows: ScreenplayCostumeDetailRow[];
  sceneCoverage: ScreenplayCostumeSceneCoverage[];
  gaps: ScreenplayCostumeGap[];
  thirds: ScreenplayCostumeThird[];
  observations: ScreenplayCostumeObservation[];
  method: string[];
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

function countRows<T extends string>(
  values: readonly T[],
  order: readonly T[],
): Array<ScreenplayCostumeCountRow<T>> {
  return order.map((value) => {
    const count = values.filter((entry) => entry === value).length;
    return { value, count, share: share(count, values.length) };
  });
}

/** Count rows for open vocabularies (labels, colours, verbs,
 *  modifiers): count descending, then name. Share is of the
 *  mentions carrying a value, stated in the method notes. */
function openCountRows(
  values: readonly string[],
): Array<ScreenplayCostumeCountRow<string>> {
  const counts = new Map<string, number>();
  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([value, count]) => ({
      value, count, share: share(count, values.length),
    }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

function distinctInOrder<T>(values: readonly T[]): T[] {
  const seen = new Set<T>();
  const result: T[] = [];
  for (const value of values) {
    if (!seen.has(value)) {
      seen.add(value);
      result.push(value);
    }
  }
  return result;
}

export function buildScreenplayCostumeDepthReport(
  script: ScreenplayScript,
  options: ScreenplayCostumeDepthOptions = {},
): ScreenplayCostumeDepthReport {
  const resolved = resolveOptions(options);
  const elements = script.elements;
  const scan = scanScript(script);
  const pagination = paginateScript(script, {
    linesPerPage: resolved.linesPerPage,
  });

  const positionOf = (elementIndex: number): number | null => {
    const placement = pagination.placements[elementIndex];
    if (!placement || pagination.pageCount === 0) return null;
    return (placement.page - 1) +
      placement.lineOffset / pagination.linesPerPage;
  };
  const pageEstimateOf = (elementIndex: number): number | null => {
    const position = positionOf(elementIndex);
    return position === null ? null : round(1 + position, 4);
  };
  const scriptEnd = pagination.pageCount === 0
    ? 0
    : (pagination.pageCount - 1) +
      pagination.pages[pagination.pages.length - 1].formattedLines /
        pagination.linesPerPage;

  // -- Mentions ---------------------------------------------------------------
  const rawMentions: Array<{
    elementIndex: number;
    elementType: ScreenplayCostumeScannedType;
    match: ScreenplayCostumeMatch;
    mentionsInElement: number;
    indexInElement: number;
  }> = [];
  elements.forEach((element, elementIndex) => {
    if (element.type !== "action" && element.type !== "centered") {
      return;
    }
    const matches = classifyScreenplayCostumeText(element.text, {
      includeGenericGarmentMentions:
        resolved.includeGenericGarmentMentions,
      elementType: element.type,
    });
    matches.forEach((match, indexInElement) => {
      rawMentions.push({
        elementIndex,
        elementType: element.type as ScreenplayCostumeScannedType,
        match,
        mentionsInElement: matches.length,
        indexInElement,
      });
    });
  });

  const mentions: ScreenplayCostumeMention[] = rawMentions.map(
    (raw, position) => {
      const scene = scan.elementScene[raw.elementIndex];
      const isFirstPrintingInScene = scene !== null &&
        scene.printingIndexes[0] === raw.elementIndex;
      const isLastPrintingInScene = scene !== null &&
        scene.printingIndexes[scene.printingIndexes.length - 1] ===
          raw.elementIndex;
      // A centred mention with only transitions or centred lines
      // printing after it in the scene sits in the scene's
      // closing tail (a centred "COSTUME CHANGE" before "THE END").
      const isClosingTail = scene !== null &&
        raw.elementType === "centered" &&
        scene.printingIndexes
          .filter((index) => index > raw.elementIndex)
          .every((index) =>
            elements[index].type === "transition" ||
            elements[index].type === "centered");
      let placement: ScreenplayCostumePlacement;
      if (scan.scenes.length === 0) placement = "no-scenes";
      else if (scene === null) placement = "prelude";
      else if (isFirstPrintingInScene) placement = "scene-opening";
      else if (isLastPrintingInScene || isClosingTail) {
        placement = "scene-closing";
      } else placement = "within-scene";
      const pagePosition = positionOf(raw.elementIndex);
      const previous = rawMentions[position - 1];
      return {
        position: position + 1,
        elementIndex: raw.elementIndex,
        elementType: raw.elementType,
        category: raw.match.category,
        evidence: raw.match.evidence,
        start: raw.match.start,
        end: raw.match.end,
        label: raw.match.label,
        material: raw.match.material,
        colour: raw.match.colour,
        bodyPlace: raw.match.bodyPlace,
        verb: raw.match.verb,
        modifiers: raw.match.modifiers,
        detail: raw.match.detail,
        casing: raw.match.casing,
        form: raw.match.form,
        startsElement: raw.match.startsElement,
        startsSentence: raw.match.startsSentence,
        sceneIndex: scene?.sceneIndex ?? null,
        sceneHeading: scene?.heading ?? null,
        placement,
        isFirstPrintingInScene,
        isLastPrintingInScene,
        mentionsInElement: raw.mentionsInElement,
        indexInElement: raw.indexInElement,
        excerpt: screenplayCostumeExcerpt(
          elements[raw.elementIndex].text, resolved.excerptChars),
        pageEstimate: pageEstimateOf(raw.elementIndex),
        shareOfElements: share(raw.elementIndex, elements.length),
        shareOfEstimatedPages: pagePosition === null || scriptEnd === 0
          ? null
          : round(pagePosition / scriptEnd, 4),
        third: (elements.length === 0
          ? 1
          : Math.min(3, Math.floor(
              (raw.elementIndex / elements.length) * 3) + 1)) as 1 | 2 | 3,
        elementsSincePrevious: previous === undefined
          ? null
          : Math.max(0, raw.elementIndex - previous.elementIndex - 1),
      };
    },
  );

  // -- Scene coverage -----------------------------------------------------------
  const sceneCoverage: ScreenplayCostumeSceneCoverage[] =
    scan.scenes.map((scene) => {
      const inScene = mentions.filter(
        (mention) => mention.sceneIndex === scene.sceneIndex);
      const firstPrinting = scene.printingIndexes[0];
      const lastPrinting =
        scene.printingIndexes[scene.printingIndexes.length - 1];
      return {
        sceneIndex: scene.sceneIndex,
        sceneNumber: scene.sceneNumber,
        heading: scene.heading,
        headingElement: scene.headingElement,
        mentions: inScene.length,
        hasCostume: inScene.length > 0,
        declared: inScene.filter((m) => m.form === "declared").length,
        prose: inScene.filter((m) => m.form === "prose").length,
        categories: distinctInOrder(inScene.map((m) => m.category)),
        materials: distinctInOrder(
          inScene.flatMap((m) => (m.material ? [m.material] : []))),
        colours: distinctInOrder(
          inScene.flatMap((m) => (m.colour ? [m.colour] : []))),
        verbs: distinctInOrder(
          inScene.flatMap((m) => (m.verb ? [m.verb] : []))),
        details: distinctInOrder(
          inScene.flatMap((m) => (m.detail ? [m.detail] : []))),
        actionWords: scene.actionWords,
        mentionsPer100ActionWords: scene.actionWords === 0
          ? null
          : round((inScene.length / scene.actionWords) * 100, 4),
        firstMentionElement: inScene[0]?.elementIndex ?? null,
        lastMentionElement:
          inScene[inScene.length - 1]?.elementIndex ?? null,
        opensWithCostume: firstPrinting !== undefined &&
          inScene.some((m) => m.elementIndex === firstPrinting),
        closesWithCostume: inScene.some(
          (m) => m.placement === "scene-closing" ||
            (lastPrinting !== undefined &&
              m.elementIndex === lastPrinting)),
        elementIndexes: distinctInOrder(
          inScene.map((m) => m.elementIndex)),
      };
    });

  let longestUncoveredRun = 0;
  let currentRun = 0;
  for (const scene of sceneCoverage) {
    currentRun = scene.hasCostume ? 0 : currentRun + 1;
    longestUncoveredRun = Math.max(longestUncoveredRun, currentRun);
  }

  // -- Rows ---------------------------------------------------------------------
  const categoryRows: ScreenplayCostumeCategoryRow[] =
    SCREENPLAY_COSTUME_CATEGORIES.map((category) => {
      const records = mentions.filter(
        (mention) => mention.category === category);
      const def = SCREENPLAY_COSTUME_CATEGORY_DEFS.find(
        (candidate) => candidate.category === category);
      return {
        category,
        label: def?.label ?? category,
        count: records.length,
        shareOfMentions: share(records.length, mentions.length),
        declared: records.filter((m) => m.form === "declared").length,
        prose: records.filter((m) => m.form === "prose").length,
        scenes: new Set(
          records.flatMap((m) =>
            m.sceneIndex === null ? [] : [m.sceneIndex])).size,
        firstElementIndex: records[0]?.elementIndex ?? null,
        lastElementIndex:
          records[records.length - 1]?.elementIndex ?? null,
      };
    });

  const detailMap = new Map<string, ScreenplayCostumeDetailRow>();
  for (const mention of mentions) {
    if (mention.detail === null) continue;
    const key = mention.detail.toUpperCase().replace(/\s+/g, " ");
    let row = detailMap.get(key);
    if (!row) {
      row = {
        detail: mention.detail,
        key,
        count: 0,
        shareOfDetails: 0,
        categories: [],
        firstElementIndex: mention.elementIndex,
        lastElementIndex: mention.elementIndex,
      };
      detailMap.set(key, row);
    }
    row.count += 1;
    row.lastElementIndex = mention.elementIndex;
    if (!row.categories.includes(mention.category)) {
      row.categories.push(mention.category);
    }
  }
  const detailNamedCount = mentions.filter(
    (mention) => mention.detail !== null).length;
  const detailRows = [...detailMap.values()]
    .map((row) => ({
      ...row,
      shareOfDetails: share(row.count, detailNamedCount),
      categories: [...row.categories].sort(
        (a, b) => (CATEGORY_ORDER.get(a) ?? 0) -
          (CATEGORY_ORDER.get(b) ?? 0)),
    }))
    .sort((a, b) => b.count - a.count ||
      a.detail.localeCompare(b.detail));

  const gaps: ScreenplayCostumeGap[] = [];
  for (let i = 1; i < mentions.length; i += 1) {
    const from = mentions[i - 1];
    const to = mentions[i];
    const fromPage = positionOf(from.elementIndex);
    const toPage = positionOf(to.elementIndex);
    gaps.push({
      fromElementIndex: from.elementIndex,
      toElementIndex: to.elementIndex,
      elementsBetween: Math.max(
        0, to.elementIndex - from.elementIndex - 1),
      scenesCrossed: scan.scenes.filter(
        (scene) =>
          scene.headingElement > from.elementIndex &&
          scene.headingElement < to.elementIndex).length,
      estimatedPagesBetween: fromPage === null || toPage === null
        ? null
        : round(toPage - fromPage, 4),
    });
  }

  const thirds: ScreenplayCostumeThird[] = ([1, 2, 3] as const)
    .map((third) => {
      const inThird = (elementIndex: number): boolean =>
        elements.length > 0 &&
        Math.min(3, Math.floor((elementIndex / elements.length) * 3) + 1) ===
          third;
      const records = mentions.filter((m) => m.third === third);
      const scenesStarting = scan.scenes.filter(
        (scene) => inThird(scene.headingElement));
      return {
        third,
        mentions: records.length,
        declared: records.filter((m) => m.form === "declared").length,
        prose: records.filter((m) => m.form === "prose").length,
        distinctCategories: new Set(records.map((m) => m.category)).size,
        distinctMaterials: new Set(
          records.flatMap((m) => (m.material ? [m.material] : []))).size,
        scenesStarting: scenesStarting.length,
        scenesWithCostume: scenesStarting.filter((scene) =>
          sceneCoverage[scene.sceneIndex - 1]?.hasCostume).length,
      };
    });

  // -- Summary --------------------------------------------------------------------
  const gapElements = gaps.map((gap) => gap.elementsBetween);
  const scenesWithCostume = sceneCoverage.filter(
    (scene) => scene.hasCostume).length;
  const elementMentionCounts = distinctInOrder(
    mentions.map((mention) => mention.elementIndex)).map(
    (elementIndex) => mentions.filter(
      (mention) => mention.elementIndex === elementIndex).length);
  const summary: ScreenplayCostumeDepthSummary = {
    elements: elements.length,
    scenes: scan.scenes.length,
    scannedElements: scan.scannedElements,
    actionWords: scan.actionWords,
    mentions: mentions.length,
    distinctCategories: categoryRows.filter(
      (row) => row.count > 0).length,
    distinctMaterials: new Set(
      mentions.flatMap((m) => (m.material ? [m.material] : []))).size,
    distinctColours: new Set(
      mentions.flatMap((m) => (m.colour ? [m.colour] : []))).size,
    distinctBodyPlaces: new Set(
      mentions.flatMap((m) => (m.bodyPlace ? [m.bodyPlace] : []))).size,
    distinctVerbs: new Set(
      mentions.flatMap((m) => (m.verb ? [m.verb] : []))).size,
    distinctDetails: detailRows.length,
    declared: mentions.filter((m) => m.form === "declared").length,
    prose: mentions.filter((m) => m.form === "prose").length,
    inAction: mentions.filter((m) => m.elementType === "action").length,
    inCentered: mentions.filter(
      (m) => m.elementType === "centered").length,
    genericMentions: mentions.filter(
      (m) => m.category === "garment-mention").length,
    labelNamed: mentions.filter((m) => m.label !== null).length,
    materialNamed: mentions.filter((m) => m.material !== null).length,
    colourNamed: mentions.filter((m) => m.colour !== null).length,
    bodyPlaceNamed: mentions.filter((m) => m.bodyPlace !== null).length,
    verbNamed: mentions.filter((m) => m.verb !== null).length,
    modifierCarrying: mentions.filter(
      (m) => m.modifiers.length > 0).length,
    detailNamed: detailNamedCount,
    prelude: mentions.filter((m) => m.placement === "prelude").length,
    sceneOpening: mentions.filter(
      (m) => m.placement === "scene-opening").length,
    withinScenes: mentions.filter(
      (m) => m.placement === "within-scene").length,
    sceneClosing: mentions.filter(
      (m) => m.placement === "scene-closing").length,
    noScenes: mentions.filter((m) => m.placement === "no-scenes").length,
    scenesWithCostume,
    scenesWithoutCostume: scan.scenes.length - scenesWithCostume,
    sceneCoverage: share(scenesWithCostume, scan.scenes.length),
    longestUncoveredRun,
    mentionsPerScene: scan.scenes.length === 0
      ? null
      : round(mentions.length / scan.scenes.length, 4),
    mentionsPerEstimatedPage: pagination.estimatedPages === 0
      ? null
      : round(mentions.length / pagination.estimatedPages, 4),
    mentionsPer100Elements: elements.length === 0
      ? null
      : round((mentions.length / elements.length) * 100, 4),
    mentionsPer100ActionWords: scan.actionWords === 0
      ? null
      : round((mentions.length / scan.actionWords) * 100, 4),
    multiMentionElements: elementMentionCounts.filter(
      (count) => count > 1).length,
    largestElementMentionCount: elementMentionCounts.reduce(
      (max, count) => Math.max(max, count), 0),
    estimatedPages: pagination.estimatedPages,
    pageCount: pagination.pageCount,
    firstMention: mentions[0]?.evidence ?? null,
    firstMentionCategory: mentions[0]?.category ?? null,
    firstMentionElement: mentions[0]?.elementIndex ?? null,
    lastMention: mentions[mentions.length - 1]?.evidence ?? null,
    lastMentionCategory:
      mentions[mentions.length - 1]?.category ?? null,
    lastMentionElement:
      mentions[mentions.length - 1]?.elementIndex ?? null,
    leadingElements: mentions[0]?.elementIndex ?? null,
    trailingElements: mentions.length === 0
      ? null
      : elements.length - 1 - mentions[mentions.length - 1].elementIndex,
    meanGapElements: mean(gapElements),
    medianGapElements: median(gapElements),
    longestGapElements: gapElements.length === 0
      ? null
      : Math.max(...gapElements),
  };

  // -- Observations -----------------------------------------------------------------
  const observations: ScreenplayCostumeObservation[] = [];
  const observe = (
    code: ScreenplayCostumeObservationCode,
    message: string,
    refs: number[] = [],
    names: string[] = [],
  ): void => {
    observations.push({ code, message, refs, names });
  };
  if (elements.length === 0) {
    observe("empty-script", "The script has no elements.");
  } else if (mentions.length === 0) {
    observe("no-costume-language",
      "No costume language from the lexicon appears in the " +
        "action or centred elements.");
  }
  if (elements.length > 0 && scan.scenes.length === 0) {
    observe("no-scenes",
      "No scene headings appear, so mentions have no scene " +
        "coverage to sit in.",
      mentions.map((m) => m.elementIndex));
  }
  if (scan.scenes.length > 0 && mentions.length > 0 &&
      scenesWithCostume === scan.scenes.length) {
    observe("all-scenes-covered",
      `All ${scan.scenes.length} scene(s) carry written ` +
        "costume language.",
      sceneCoverage.map((scene) => scene.sceneIndex));
  }
  if (scan.scenes.length > 0 && mentions.length > 0 &&
      scenesWithCostume === 0) {
    observe("no-scene-covered",
      "Costume language appears only outside the scenes; no " +
        "scene carries any.",
      mentions.map((m) => m.elementIndex));
  }
  if (longestUncoveredRun >= resolved.uncoveredRunThreshold &&
      scan.scenes.length > 0) {
    observe("long-uncovered-run",
      `The longest run of scenes with no written costume ` +
        `language is ${longestUncoveredRun} scene(s).`,
      sceneCoverage.filter((scene) => !scene.hasCostume)
        .map((scene) => scene.sceneIndex));
  }
  if (mentions.length > 0 && summary.prose === 0) {
    observe("declared-only",
      `All ${mentions.length} mention(s) are written as ` +
        "declarations; none sits in action prose.",
      mentions.map((m) => m.elementIndex));
  }
  if (mentions.length > 0 && summary.declared === 0) {
    observe("prose-only",
      `All ${mentions.length} mention(s) sit in action prose; ` +
        "none is written as a declaration.",
      mentions.map((m) => m.elementIndex));
  }
  if (mentions.length > 1 && summary.distinctCategories === 1) {
    observe("single-category",
      `All ${mentions.length} mentions are in one category ` +
        `(${mentions[0].category}).`,
      [], [mentions[0].category]);
  }
  if (summary.materialNamed > 0) {
    observe("material-wording",
      `Material wording appears on ${summary.materialNamed} of ` +
        `${mentions.length} mention(s), across ` +
        `${summary.distinctMaterials} material(s).`,
      mentions.filter((m) => m.material !== null)
        .map((m) => m.elementIndex),
      distinctInOrder(mentions.flatMap(
        (m) => (m.material ? [m.material] : [])))
        .sort((a, b) => (MATERIAL_ORDER.get(a) ?? 0) -
          (MATERIAL_ORDER.get(b) ?? 0)));
  }
  if (summary.colourNamed > 0) {
    observe("colour-wording",
      `Colour wording appears on ${summary.colourNamed} of ` +
        `${mentions.length} mention(s), across ` +
        `${summary.distinctColours} colour(s).`,
      mentions.filter((m) => m.colour !== null)
        .map((m) => m.elementIndex),
      distinctInOrder(mentions.flatMap(
        (m) => (m.colour ? [m.colour] : []))));
  }
  if (summary.detailNamed > 0) {
    observe("details-named",
      `${summary.detailNamed} of ${mentions.length} mention(s) ` +
        `name a detail, ${summary.distinctDetails} distinct ` +
        "detail(s) in all.",
      mentions.filter((m) => m.detail !== null)
        .map((m) => m.elementIndex),
      detailRows.map((row) => row.detail));
  }
  if (summary.multiMentionElements > 0) {
    observe("multi-mention-elements",
      `${summary.multiMentionElements} element(s) carry more ` +
        `than one mention; the largest carries ` +
        `${summary.largestElementMentionCount}.`,
      distinctInOrder(mentions
        .filter((m) => m.mentionsInElement > 1)
        .map((m) => m.elementIndex)));
  }
  const openingScene = sceneCoverage[0];
  if (openingScene?.opensWithCostume) {
    observe("opening-costume",
      "The first scene opens with costume language in its " +
        "first printing element.",
      [openingScene.firstMentionElement ?? openingScene.headingElement],
      [openingScene.heading]);
  }
  const closingScene = sceneCoverage[sceneCoverage.length - 1];
  if (closingScene?.closesWithCostume) {
    observe("closing-costume",
      "The last scene closes with costume language in its " +
        "last printing element.",
      [closingScene.lastMentionElement ?? closingScene.headingElement],
      [closingScene.heading]);
  }
  if (mentions.length > 0 &&
      summary.genericMentions === mentions.length) {
    observe("generic-mentions-only",
      "Every mention is a bare garment reference; no garment, " +
        "outfit, change, state, or cue is named.",
      mentions.map((m) => m.elementIndex));
  }

  return {
    descriptiveOnly: true,
    summary,
    mentions,
    categoryRows,
    materialRows: countRows(
      mentions.flatMap((m) => (m.material ? [m.material] : [])),
      SCREENPLAY_COSTUME_MATERIALS),
    bodyPlaceRows: countRows(
      mentions.flatMap((m) => (m.bodyPlace ? [m.bodyPlace] : [])),
      SCREENPLAY_COSTUME_BODY_PLACES),
    colourRows: openCountRows(
      mentions.flatMap((m) => (m.colour ? [m.colour] : []))),
    labelRows: openCountRows(
      mentions.flatMap((m) => (m.label ? [m.label] : []))),
    verbRows: openCountRows(
      mentions.flatMap((m) => (m.verb ? [m.verb] : []))),
    modifierRows: openCountRows(
      mentions.flatMap((m) => m.modifiers)),
    elementTypeRows: countRows(
      mentions.map((m) => m.elementType),
      SCREENPLAY_COSTUME_SCANNED_TYPES as readonly
        ScreenplayCostumeScannedType[]),
    formRows: countRows(
      mentions.map((m) => m.form),
      ["declared", "prose"] as const),
    casingRows: countRows(
      mentions.map((m) => m.casing),
      ["uppercase", "lowercase", "capitalised", "mixed",
        "no-letters"] as const),
    placementRows: countRows(
      mentions.map((m) => m.placement),
      SCREENPLAY_COSTUME_PLACEMENTS),
    detailRows,
    sceneCoverage,
    gaps,
    thirds,
    observations,
    method: [
      "Only action and centred elements are scanned, with the " +
        "fixed phrase lexicon exported in " +
        "SCREENPLAY_COSTUME_PHRASES; dialogue, lyrics, " +
        "character, parenthetical, scene-heading, transition, " +
        "note, boneyard, section, and synopsis elements are " +
        "never scanned, so a costume word a character speaks " +
        "is not a costume mention here. A longer phrase wins " +
        "over an overlapping shorter one, so each span of " +
        "costume language counts once, in one category, with " +
        "label / material / colour / body place / verb / " +
        "modifiers / detail as separate fields; a change " +
        "written with its garment (\"changes into a red " +
        "dress\") counts as two mentions, the change wording " +
        "and the garment named.",
      "Ambiguous bare words are fenced: \"suit\" counts only " +
        "in suit wording (\"suit yourself\" names no garment), " +
        "\"dress\" the verb (\"to dress\", \"dress him\", \"dress " +
        "code\", \"dress rehearsal\") is not a dress, \"tie\", " +
        "\"watch\", \"ring\", \"cap\", \"crown\", \"bow\", \"belt\", " +
        "and \"mask\" count only in garment wording, a \"coat " +
        "of paint\" and a \"book jacket\" are not worn, " +
        "\"uniform\" before a colour word is the adjective, a " +
        "\"habit\" counts only as a nun's or religious habit, " +
        "\"slip\", \"briefs\", \"boxers\", \"pumps\", and " +
        "\"flats\" count only in possessive garment wording, " +
        "\"glasses\" only as eyewear, a \"glove compartment\" " +
        "is not a glove, \"makeup artist\" is a person, and " +
        "bare labels (\"COSTUME\", \"WARDROBE\") count only in " +
        "uppercase, while \"costume:\" and \"wardrobe:\" count " +
        "as written in any casing, so a wardrobe that is " +
        "furniture and a wardrobe department name no cue. The " +
        "lexicon reads the words on the page, not the intent " +
        "behind them.",
      "Form is a surface shape: declared means uppercase, " +
        "element- or sentence-opening, or written in a centred " +
        "element; prose means the mention sits inside an action " +
        "sentence. Placement reads the scene the element sits " +
        "in: prelude before the first heading, scene-opening " +
        "for a scene's first printing element after its " +
        "heading, scene-closing for its last or for a centred " +
        "mention in its closing tail, within-scene otherwise.",
      resolved.includeGenericGarmentMentions
        ? "Bare garment references (\"her clothes\", " +
          "\"clothing\", \"a garment\") count as the " +
          "garment-mention category, apart from named garments, " +
          "outfits, changes, and states."
        : "Bare garment references were not counted in this " +
          "report; only named garments, outfits, changes, " +
          "states, and declared cues.",
      "Material, body-place, casing, form, element-type, and " +
        "placement row shares are of the mentions carrying that " +
        "field where the field is optional, and of all mentions " +
        "where it is not; label, colour, verb, and modifier row " +
        "shares are of the mentions carrying that field (a " +
        "mention can carry several modifiers). Detail shares " +
        "are of detail-naming mentions. Page positions reuse " +
        "the paginateScript estimate; thirds divide the element " +
        "list into three equal spans. Excerpts strip inline " +
        "[[notes]] and emphasis markers and truncate at " +
        `${resolved.excerptChars} characters; mention spans ` +
        "index into the original element text.",
    ],
  };
}

/** Every costume mention, classified and placed, in order. */
export function extractScreenplayCostumeCues(
  script: ScreenplayScript,
  options: ScreenplayCostumeDepthOptions = {},
): ScreenplayCostumeMention[] {
  return buildScreenplayCostumeDepthReport(script, options).mentions;
}

/** Per-scene costume coverage, in scene order. */
export function extractScreenplayCostumeSceneCoverage(
  script: ScreenplayScript,
  options: ScreenplayCostumeDepthOptions = {},
): ScreenplayCostumeSceneCoverage[] {
  return buildScreenplayCostumeDepthReport(script, options).sceneCoverage;
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

export interface RenderScreenplayCostumeDepthOptions {
  /** Mention rows to print (default all). */
  maxMentions?: number;
  /** Scene rows to print (default all). */
  maxScenes?: number;
  includeMentions?: boolean;
  includeScenes?: boolean;
  includeObservations?: boolean;
}

function percent(fraction: number): string {
  return `${Math.round(fraction * 100)}%`;
}

function cell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\n/g, " ");
}

function figure(value: number | null): string {
  return value === null ? "—" : String(value);
}

/** Markdown sheet for the report. Descriptive figures only. */
export function renderScreenplayCostumeDepthReport(
  report: ScreenplayCostumeDepthReport,
  options: RenderScreenplayCostumeDepthOptions = {},
): string {
  const lines: string[] = [];
  const summary = report.summary;
  lines.push("# Costume depth — the costume language on the page");
  lines.push("");
  lines.push(
    `Elements: ${summary.elements} · Scenes: ${summary.scenes} · ` +
      `Scanned elements: ${summary.scannedElements} · Mentions: ` +
      `${summary.mentions} · Estimated pages: ` +
      `${summary.estimatedPages}`,
  );
  lines.push(
    `Declared: ${summary.declared} · Prose: ${summary.prose} · ` +
      `In action: ${summary.inAction} · In centred: ` +
      `${summary.inCentered} · Generic garment references: ` +
      `${summary.genericMentions}`,
  );
  lines.push(
    `Scenes with costume language: ` +
      `${summary.scenesWithCostume} of ${summary.scenes} ` +
      `(${percent(summary.sceneCoverage)}) · Longest uncovered ` +
      `run: ${summary.longestUncoveredRun} · Distinct ` +
      `categories: ${summary.distinctCategories} · Materials: ` +
      `${summary.distinctMaterials} · Colours: ` +
      `${summary.distinctColours} · Verbs: ${summary.distinctVerbs}`,
  );
  lines.push(
    `First mention: ${summary.firstMention ?? "—"} · Last ` +
      `mention: ${summary.lastMention ?? "—"} · Details named: ` +
      `${summary.detailNamed} (${summary.distinctDetails} distinct)`,
  );
  lines.push("");

  lines.push("## Categories");
  lines.push("");
  lines.push("| Category | Mentions | Share | Declared | Prose | Scenes |");
  lines.push("| --- | ---: | ---: | ---: | ---: | ---: |");
  for (const row of report.categoryRows) {
    lines.push(
      `| ${row.label} | ${row.count} | ` +
        `${percent(row.shareOfMentions)} | ${row.declared} | ` +
        `${row.prose} | ${row.scenes} |`,
    );
  }
  lines.push("");

  const wording = (
    title: string,
    rows: Array<ScreenplayCostumeCountRow<string>>,
  ): void => {
    lines.push(`## ${title}`);
    lines.push("");
    if (rows.every((row) => row.count === 0)) {
      lines.push("None written.");
    } else {
      lines.push("| Wording | Count | Share |");
      lines.push("| --- | ---: | ---: |");
      for (const row of rows) {
        if (row.count === 0) continue;
        lines.push(
          `| ${cell(row.value)} | ${row.count} | ` +
            `${percent(row.share)} |`);
      }
    }
    lines.push("");
  };
  wording("Material wording", report.materialRows);
  wording("Colour wording", report.colourRows);
  wording("Body-place wording", report.bodyPlaceRows);
  wording("Cue labels", report.labelRows);
  wording("Wardrobe verbs", report.verbRows);
  wording("Modifiers", report.modifierRows);

  if (options.includeScenes !== false) {
    lines.push("## Scene coverage");
    lines.push("");
    if (report.sceneCoverage.length === 0) {
      lines.push("No scenes in the script.");
    } else {
      lines.push(
        "| Scene | Heading | Mentions | Declared | Prose | Categories | Opens | Closes |",
      );
      lines.push("| ---: | --- | ---: | ---: | ---: | --- | --- | --- |");
      const maxScenes = options.maxScenes ?? report.sceneCoverage.length;
      const shown = report.sceneCoverage.slice(
        0, Math.max(0, maxScenes));
      for (const scene of shown) {
        lines.push(
          `| ${scene.sceneIndex} | ${cell(scene.heading)} | ` +
            `${scene.mentions} | ${scene.declared} | ${scene.prose} | ` +
            `${cell(scene.categories.join(", ") || "—")} | ` +
            `${scene.opensWithCostume ? "yes" : "no"} | ` +
            `${scene.closesWithCostume ? "yes" : "no"} |`,
        );
      }
      if (report.sceneCoverage.length > shown.length) {
        lines.push("");
        lines.push(
          `…and ${report.sceneCoverage.length - shown.length} ` +
            "more scene(s).");
      }
    }
    lines.push("");
  }

  if (options.includeMentions !== false) {
    lines.push("## Mentions");
    lines.push("");
    if (report.mentions.length === 0) {
      lines.push("No costume language in the scanned elements.");
    } else {
      lines.push(
        "| # | Element | Evidence | Category | Material | Colour | Body place | Verb | Detail | Form | Scene | Placement | Page est. |",
      );
      lines.push(
        "| ---: | ---: | --- | --- | --- | --- | --- | --- | --- | --- | ---: | --- | ---: |");
      const maxMentions = options.maxMentions ?? report.mentions.length;
      const shown = report.mentions.slice(0, Math.max(0, maxMentions));
      for (const mention of shown) {
        lines.push(
          `| ${mention.position} | ${mention.elementIndex} | ` +
            `${cell(mention.evidence)} | ${mention.category} | ` +
            `${mention.material ?? "—"} | ${mention.colour ?? "—"} | ` +
            `${mention.bodyPlace ?? "—"} | ${mention.verb ?? "—"} | ` +
            `${cell(mention.detail ?? "—")} | ${mention.form} | ` +
            `${mention.sceneIndex ?? "prelude"} | ` +
            `${mention.placement} | ${figure(mention.pageEstimate)} |`,
        );
      }
      if (report.mentions.length > shown.length) {
        lines.push("");
        lines.push(
          `…and ${report.mentions.length - shown.length} more ` +
            "mention(s).");
      }
    }
    lines.push("");
  }

  lines.push("## Details named");
  lines.push("");
  if (report.detailRows.length === 0) {
    lines.push("No details named.");
  } else {
    lines.push("| Detail | Count | Share | Categories |");
    lines.push("| --- | ---: | ---: | --- |");
    for (const row of report.detailRows) {
      lines.push(
        `| ${cell(row.detail)} | ${row.count} | ` +
          `${percent(row.shareOfDetails)} | ` +
          `${cell(row.categories.join(", "))} |`);
    }
  }
  lines.push("");

  lines.push("## Spacing by third");
  lines.push("");
  lines.push(
    "| Third | Mentions | Declared | Prose | Categories | Materials | Scenes starting | With costume |",
  );
  lines.push("| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
  for (const third of report.thirds) {
    lines.push(
      `| ${third.third} | ${third.mentions} | ${third.declared} | ` +
        `${third.prose} | ${third.distinctCategories} | ` +
        `${third.distinctMaterials} | ${third.scenesStarting} | ` +
        `${third.scenesWithCostume} |`,
    );
  }
  lines.push("");
  lines.push(
    `Gap between mentions (elements): mean ` +
      `${figure(summary.meanGapElements)} · median ` +
      `${figure(summary.medianGapElements)} · longest ` +
      `${figure(summary.longestGapElements)} · Leading elements: ` +
      `${figure(summary.leadingElements)} · Trailing elements: ` +
      `${figure(summary.trailingElements)}`,
  );
  lines.push("");

  if (options.includeObservations !== false) {
    lines.push("## Observations");
    lines.push("");
    if (report.observations.length === 0) {
      lines.push("No observations.");
    } else {
      for (const observation of report.observations) {
        lines.push(`- ${observation.message}`);
      }
    }
    lines.push("");
  }

  lines.push("## Method");
  lines.push("");
  for (const note of report.method) {
    lines.push(`- ${note}`);
  }
  lines.push("");
  return lines.join("\n");
}
