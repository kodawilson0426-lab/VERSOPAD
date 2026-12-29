// VersoPad screenplay prop depth (wave 30 / lane 5) —
// a descriptive map of the prop and object language the page
// declares: the cues written into action and centred elements
// ("PROP: brass key on the table", "PROPS: letters and a
// pistol", "she picks up a rusty kitchen knife", "a sealed
// letter in his pocket", "the phone on the desk", "a wooden
// box under the bed", "he pockets the keycard"), the material,
// colour, and place wording around each cue, the handling verb
// and condition or size modifiers it carries, the detail named
// after its colon, dash, or "of", and where the cues fall — by
// element, scene, page estimate, and script third — including
// which scenes carry no written prop cue at all.
//
// This is the prop companion to the neighbouring lenses, and
// reads a different thing from each: costumeDepth reads what
// is worn (a necklace, boots, a handbag are its accessories,
// not props here), lightingDepth reads light sources (a
// candle, lantern, lamp, or flashlight is a source there and
// is not counted here), cameraDepth reads camera movement (a
// "camera" that pans or pushes in is a move there; a video
// camera a character holds is an object here), soundDepth
// reads the sound words (a ringing phone is a sound there and
// the phone itself an object here), actionDepth reads
// handling as an action beat, and productionDepth the
// production wording a page declares (a prop department is
// production wording, fenced out below). Character elements
// are not scanned either: a character name is an introduction
// cue, while "MARA, brass key in hand, enters" written in
// action is this module's. This module reads the object words
// themselves, in action and centred elements only:
//   1. Mentions — every match of a fixed phrase lexicon,
//      classified by category (prop-cue / firearm / weapon /
//      document / money-valuables / communication / technology
//      / keys-access / container / consumable / household /
//      tool / medical / personal / prop-handling /
//      object-mention), kept exactly as written with its span,
//      casing, and whether it is written as a declaration
//      (uppercase, element- or sentence-opening, or in a centred
//      element) or as prose inside an action sentence.
//   2. Cue wording — the label a declared cue is written under
//      (PROP, PROPS, PROP CUE …), the material it names (brass,
//      wooden, glass, leather …), the colour word standing
//      with it (red, black, crimson …), the place wording in
//      or just after it (in her hand, in his pocket, on the
//      table, under the bed …), the handling verb in lemma
//      form ("picks up" / "picked up" → "pick", "pockets" →
//      "pocket"), condition, size, and state modifiers standing
//      next to it ("rusty", "sealed", "loaded"), and the detail
//      named after a colon, dash, or "of" when one is written,
//      kept as written ("brass" in "a key of brass").
//   3. Placement and frequency — counts and shares by category,
//      label, material, colour, place, verb, modifier, element
//      type, form, and casing; position by element, scene, page
//      estimate, and script third; gaps between mentions in
//      elements, scenes, and estimated pages; density per
//      scene, page, hundred elements, and hundred action words.
//   4. Scene coverage — every scene with its mention count,
//      distinct categories / materials / colours, declared-vs-
//      prose split, and whether prop language opens or closes
//      the scene; the share of scenes carrying any written
//      prop cue and the longest run of scenes carrying none.
//
// Descriptive only, throughout: a category is a surface shape
// of the words on the page, never a claim about what a cue
// does or whether it should be there. A script that names an
// object in every paragraph and a script with no prop language
// at all are reported in the same neutral terms. Nothing here
// scores, grades, ranks, or advises, and no density, gap, or
// coverage figure is presented as a target.
//
// Pure functions, no deps beyond the Fountain element model
// and its pagination estimate. No mutation of the input
// script. Dialogue, lyrics, character, parenthetical,
// scene-heading, transition, note, boneyard, section, and
// synopsis elements are never scanned: prop words there are
// something a character says or text that does not print.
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

export interface ScreenplayPropDepthOptions {
  /** Characters kept in excerpts (default 120, clamped 20..400). */
  excerptChars?: number;
  /** Count bare object references ("the object", "an item",
   *  "the thing") that name no specific object, as the
   *  object-mention category (default true). Turning this off
   *  reports only named objects, handling wording, and
   *  declared cues. */
  includeGenericObjectMentions?: boolean;
  /** Run length of consecutive scenes with no written prop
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
  includeGenericObjectMentions: boolean;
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
  options: ScreenplayPropDepthOptions,
): ResolvedOptions {
  return {
    excerptChars: clampInt(options.excerptChars, 120, 20, 400),
    includeGenericObjectMentions:
      options.includeGenericObjectMentions !== false,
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
export function screenplayPropExcerpt(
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

/** The element types scanned for prop language. Dialogue
 *  prop words are something a character says and are never
 *  scanned here. */
export const SCREENPLAY_PROP_SCANNED_TYPES: readonly
  ScreenplayElementType[] = ["action", "centered"];

export type ScreenplayPropScannedType = "action" | "centered";

// ---------------------------------------------------------------------------
// Prop taxonomy
// ---------------------------------------------------------------------------

/** Mention categories, in canonical report order. Declared cue
 *  wording first, then objects by the work the page writes
 *  them doing — firearms and other weapons, documents, money
 *  and valuables, communication and technology, keys and
 *  access, containers, consumables, household objects, tools,
 *  medical objects, and personal objects — then the written
 *  acts of handling, and the generic object reference. A
 *  mention has exactly one category — the longest phrase that
 *  matches — and carries label / material / colour / place /
 *  verb / detail as separate fields, so "a rusty brass key" is
 *  one keys-access mention with a brass material and a rusty
 *  modifier, not three mentions. Handling written with its
 *  object ("picks up a pistol") is two mentions, the handling
 *  wording and the object named, because both are written and
 *  neither contains the other. */
export const SCREENPLAY_PROP_CATEGORIES = [
  "prop-cue", "firearm", "weapon", "document",
  "money-valuables", "communication", "technology",
  "keys-access", "container", "consumable", "household",
  "tool", "medical", "personal", "prop-handling",
  "object-mention",
] as const;
export type ScreenplayPropCategory =
  (typeof SCREENPLAY_PROP_CATEGORIES)[number];

export interface ScreenplayPropCategoryDef {
  category: ScreenplayPropCategory;
  label: string;
  description: string;
  /** Written forms read as this category, exported so the
   *  classification reproduces. */
  examples: readonly string[];
}

export const SCREENPLAY_PROP_CATEGORY_DEFS:
  readonly ScreenplayPropCategoryDef[] = [
    { category: "prop-cue", label: "Prop cue / label",
      description: "\"PROP: brass key\", \"PROPS: letters " +
        "and keys\", a bare uppercase \"PROP\".",
      examples: ["PROP: brass key", "PROPS: letters and keys",
        "PROP"] },
    { category: "firearm", label: "Firearm",
      description: "\"a pistol\", \"a revolver\", \"a " +
        "shotgun\", \"a rifle\", \"ammunition\".",
      examples: ["a pistol", "a revolver", "a shotgun"] },
    { category: "weapon", label: "Weapon",
      description: "\"a kitchen knife\", \"a sword\", \"a " +
        "baseball bat\", \"a crowbar\".",
      examples: ["a kitchen knife", "a sword", "a baseball bat"] },
    { category: "document", label: "Document / paper",
      description: "\"a sealed letter\", \"a photograph\", " +
        "\"a map\", \"a notebook\", \"a newspaper\".",
      examples: ["a sealed letter", "a photograph", "a map"] },
    { category: "money-valuables", label: "Money / valuables",
      description: "\"a stack of cash\", \"a wallet\", \"a " +
        "gold coin\", \"a diamond\".",
      examples: ["a stack of cash", "a wallet", "a gold coin"] },
    { category: "communication", label: "Communication",
      description: "\"a cell phone\", \"a walkie-talkie\", " +
        "\"a radio\", \"a telephone\".",
      examples: ["a cell phone", "a walkie-talkie", "a radio"] },
    { category: "technology", label: "Technology",
      description: "\"a laptop\", \"a video camera\", \"a " +
        "tape recorder\", \"a television\".",
      examples: ["a laptop", "a video camera", "a tape recorder"] },
    { category: "keys-access", label: "Keys / access",
      description: "\"a brass key\", \"a keycard\", \"a " +
        "padlock\", \"a combination lock\".",
      examples: ["a brass key", "a keycard", "a padlock"] },
    { category: "container", label: "Container",
      description: "\"a wooden box\", \"a suitcase\", \"a " +
        "glass bottle\", \"a briefcase\".",
      examples: ["a wooden box", "a suitcase", "a glass bottle"] },
    { category: "consumable", label: "Food / drink / smoke",
      description: "\"a cup of coffee\", \"a cigarette\", " +
        "\"a bottle of wine\", \"a sandwich\".",
      examples: ["a cup of coffee", "a cigarette",
        "a bottle of wine"] },
    { category: "household", label: "Household object",
      description: "\"a wooden chair\", \"a wall clock\", " +
        "\"a mirror\", \"a kitchen table\".",
      examples: ["a wooden chair", "a wall clock", "a mirror"] },
    { category: "tool", label: "Tool",
      description: "\"a hammer\", \"a rope\", \"duct " +
        "tape\", \"a screwdriver\", \"scissors\".",
      examples: ["a hammer", "a rope", "duct tape"] },
    { category: "medical", label: "Medical object",
      description: "\"a syringe\", \"a pill bottle\", \"a " +
        "bandage\", \"a stethoscope\".",
      examples: ["a syringe", "a pill bottle", "a bandage"] },
    { category: "personal", label: "Personal object",
      description: "\"a teddy bear\", \"an umbrella\", \"a " +
        "walking cane\", \"a toy train\".",
      examples: ["a teddy bear", "an umbrella", "a walking cane"] },
    { category: "prop-handling", label: "Prop handling",
      description: "\"picks up\", \"puts down\", \"hands " +
        "over\", \"pockets the key\" (handling wording).",
      examples: ["picks up", "puts down", "hands over"] },
    { category: "object-mention", label: "Object mention",
      description: "A bare object reference naming no specific " +
        "object: \"the object\", \"an item\", \"the thing\".",
      examples: ["the object", "an item", "the thing"] },
  ];

/** Material wording a mention can carry, as written. A
 *  mention records a material only when its phrase names one
 *  or a material word stands next to it ("a wooden box",
 *  "a brass key", "a key of brass"); metal names that are
 *  also colours (gold, silver, bronze, copper) sit here, not
 *  in the colour list, because the page writes them in the
 *  material slot for objects. */
export const SCREENPLAY_PROP_MATERIALS = [
  "brass", "steel", "iron", "copper", "bronze", "silver",
  "gold", "aluminium", "aluminum", "chrome", "pewter", "tin",
  "metal", "wooden", "wood", "oak", "pine", "mahogany",
  "walnut", "bamboo", "glass", "crystal", "ceramic",
  "porcelain", "china", "clay", "stone", "marble", "granite",
  "plastic", "rubber", "leather", "paper", "cardboard",
  "cloth", "fabric", "ivory", "bone", "pearl", "diamond",
  "wax", "cork", "velvet", "silk",
] as const;
export type ScreenplayPropMaterial =
  (typeof SCREENPLAY_PROP_MATERIALS)[number];

const MATERIAL_SET: ReadonlySet<string> =
  new Set(SCREENPLAY_PROP_MATERIALS);

/** Colour wording read inside a mention or standing next to it
 *  ("a red envelope", "black pistol", "the envelope is red").
 *  Colour words only; condition and state words ("rusty",
 *  "sealed") are modifiers, and metal words are materials. */
export const SCREENPLAY_PROP_COLOURS: readonly string[] = [
  "black", "white", "red", "blue", "green", "yellow", "orange",
  "pink", "purple", "violet", "brown", "grey", "gray", "beige",
  "cream", "crimson", "scarlet", "burgundy", "maroon", "navy",
  "teal", "turquoise", "emerald", "olive", "khaki", "tan",
  "mustard", "lilac", "lavender", "magenta", "coral", "peach",
  "mint", "charcoal", "neon",
];

const COLOUR_SET = new Set(SCREENPLAY_PROP_COLOURS);

/** Place wording read in a mention or in the prepositional
 *  words just after it in the same clause ("a key in her
 *  hand", "a letter in his pocket", "a pistol on the table",
 *  "a box under the bed"). The place is recorded in singular
 *  canonical form (hands to hand, pockets to pocket). A bare
 *  place noun with no preposition does not attach. */
export const SCREENPLAY_PROP_PLACES = [
  "hand", "pocket", "table", "desk", "floor", "ground",
  "door", "drawer", "shelf", "counter", "bed", "chair",
  "wall", "lap", "dashboard", "windowsill", "mantel", "sink",
  "bag", "box", "holster", "belt",
] as const;
export type ScreenplayPropPlace =
  (typeof SCREENPLAY_PROP_PLACES)[number];

/** Condition, size, and state words read as modifiers when
 *  they stand next to a mention ("a rusty knife", "a sealed
 *  envelope", "the pistol, loaded,"). */
export const SCREENPLAY_PROP_MODIFIERS: readonly string[] = [
  "broken", "cracked", "chipped", "rusty", "rusted",
  "tarnished", "polished", "engraved", "ornate", "antique",
  "vintage", "old", "new", "bloodied", "bloodstained",
  "muddy", "wet", "soaked", "dusty", "dirty", "clean",
  "empty", "full", "half-empty", "sealed", "unsealed",
  "folded", "crumpled", "torn", "faded", "yellowed", "locked",
  "unlocked", "open", "closed", "loaded", "unloaded",
  "smoking", "ticking", "hidden", "missing", "stolen", "fake",
  "imitation", "miniature", "tiny", "small", "large",
  "oversized", "heavy", "sharp", "blunt", "dull", "serrated",
  "curved", "long", "short", "round", "square", "rectangular",
  "blackened", "charred", "burnt", "melted", "frozen",
  "steaming", "hot", "cold", "worn", "battered", "gleaming",
];

const MODIFIER_SET = new Set(SCREENPLAY_PROP_MODIFIERS);

/** Handling verbs by lemma, with the written forms read as
 *  each. A mention's verb is the lemma of the verb form inside
 *  its evidence ("picks up" to "pick"), standing just before
 *  it across articles, possessives, colour, material, and
 *  modifier words ("picks up a rusty knife" to "pick" for the
 *  knife, "pockets the brass key" to "pocket"), or standing
 *  just after it ("the box falls" to "fall"). Label
 *  declarations ("PROP:") carry none. Base forms that are also
 *  object nouns ("hand", "pocket", "lock", "fire", "light")
 *  are read as verbs only inside curated handling phrases or
 *  standing before an object mention, never from the object's
 *  own evidence. */
export const SCREENPLAY_PROP_VERBS: ReadonlyArray<{
  lemma: string;
  forms: readonly string[];
}> = [
  { lemma: "pick", forms: ["picks", "picked", "picking"] },
  { lemma: "put", forms: ["puts", "putting"] },
  { lemma: "drop", forms: ["drops", "dropped", "dropping"] },
  { lemma: "hand", forms: ["hands", "handed", "handing"] },
  { lemma: "pass", forms: ["passes", "passed", "passing"] },
  { lemma: "take", forms: ["takes", "took", "taking"] },
  { lemma: "grab", forms: ["grabs", "grabbed", "grabbing"] },
  { lemma: "hold", forms: ["holds", "held", "holding"] },
  { lemma: "carry", forms: ["carries", "carried", "carrying"] },
  { lemma: "pocket", forms: ["pockets", "pocketed", "pocketing"] },
  { lemma: "open", forms: ["opens", "opened", "opening"] },
  { lemma: "close", forms: ["closes", "closed", "closing"] },
  { lemma: "lock", forms: ["locks", "locked", "locking"] },
  { lemma: "unlock", forms: ["unlocks", "unlocked", "unlocking"] },
  { lemma: "throw", forms: ["throws", "threw", "throwing"] },
  { lemma: "catch", forms: ["catches", "caught", "catching"] },
  { lemma: "hide", forms: ["hides", "hid", "hiding"] },
  { lemma: "find", forms: ["finds", "found", "finding"] },
  { lemma: "lose", forms: ["loses", "lost", "losing"] },
  { lemma: "break", forms: ["breaks", "broke", "breaking"] },
  { lemma: "smash", forms: ["smashes", "smashed", "smashing"] },
  { lemma: "slide", forms: ["slides", "slid", "sliding"] },
  { lemma: "push", forms: ["pushes", "pushed", "pushing"] },
  { lemma: "pull", forms: ["pulls", "pulled", "pulling"] },
  { lemma: "lift", forms: ["lifts", "lifted", "lifting"] },
  { lemma: "lower", forms: ["lowers", "lowered", "lowering"] },
  { lemma: "set", forms: ["sets", "setting"] },
  { lemma: "place", forms: ["places", "placed", "placing"] },
  { lemma: "toss", forms: ["tosses", "tossed", "tossing"] },
  { lemma: "wave", forms: ["waves", "waved", "waving"] },
  { lemma: "point", forms: ["points", "pointed", "pointing"] },
  { lemma: "aim", forms: ["aims", "aimed", "aiming"] },
  { lemma: "fire", forms: ["fires", "fired", "firing"] },
  { lemma: "shoot", forms: ["shoots", "shot", "shooting"] },
  { lemma: "load", forms: ["loads", "loaded", "loading"] },
  { lemma: "reload", forms: ["reloads", "reloaded", "reloading"] },
  { lemma: "cock", forms: ["cocks", "cocked", "cocking"] },
  { lemma: "holster", forms: ["holsters", "holstered",
    "holstering"] },
  { lemma: "draw", forms: ["draws", "drew", "drawing"] },
  { lemma: "brandish", forms: ["brandishes", "brandished",
    "brandishing"] },
  { lemma: "wield", forms: ["wields", "wielded", "wielding"] },
  { lemma: "stab", forms: ["stabs", "stabbed", "stabbing"] },
  { lemma: "cut", forms: ["cuts", "cutting"] },
  { lemma: "pour", forms: ["pours", "poured", "pouring"] },
  { lemma: "drink", forms: ["drinks", "drank", "drinking"] },
  { lemma: "smoke", forms: ["smokes", "smoked", "smoking"] },
  { lemma: "light", forms: ["lights", "lit", "lighting"] },
  { lemma: "read", forms: ["reads", "reading"] },
  { lemma: "sign", forms: ["signs", "signed", "signing"] },
  { lemma: "write", forms: ["writes", "wrote", "writing"] },
  { lemma: "shake", forms: ["shakes", "shook", "shaking"] },
  { lemma: "rattle", forms: ["rattles", "rattled", "rattling"] },
  { lemma: "turn", forms: ["turns", "turned", "turning"] },
  { lemma: "twist", forms: ["twists", "twisted", "twisting"] },
  { lemma: "insert", forms: ["inserts", "inserted", "inserting"] },
  { lemma: "remove", forms: ["removes", "removed", "removing"] },
  { lemma: "retrieve", forms: ["retrieves", "retrieved",
    "retrieving"] },
  { lemma: "deliver", forms: ["delivers", "delivered",
    "delivering"] },
  { lemma: "steal", forms: ["steals", "stole", "stealing"] },
  { lemma: "return", forms: ["returns", "returned", "returning"] },
  { lemma: "give", forms: ["gives", "gave", "giving"] },
  { lemma: "offer", forms: ["offers", "offered", "offering"] },
  { lemma: "fall", forms: ["falls", "fell", "falling"] },
  { lemma: "keep", forms: ["keeps", "kept", "keeping"] },
];

const VERB_LEMMA_BY_FORM = new Map<string, string>();
for (const verbEntry of SCREENPLAY_PROP_VERBS) {
  for (const form of verbEntry.forms) {
    VERB_LEMMA_BY_FORM.set(form, verbEntry.lemma);
  }
}

/** Lemmas also read in base form inside curated handling
 *  phrases ("pick up", "put down", "hand over", "set down")
 *  and standing before an object mention ("open a box",
 *  "light a cigarette"). Base "hand", "pocket", "lock", and
 *  "fire" are included for the handling phrases; they are
 *  never read from an object's own evidence, so "a padlock"
 *  and "a firearm" carry no verb from their names. */
const BASE_FORM_VERBS = new Set([
  "pick", "put", "hand", "set", "take", "drop", "pass", "give",
  "throw", "catch", "open", "close", "lock", "unlock", "hide",
  "find", "grab", "hold", "carry", "pocket", "slide", "push",
  "pull", "lift", "lower", "toss", "wave", "point", "aim",
  "fire", "shoot", "load", "reload", "draw", "pour", "drink",
  "smoke", "light", "read", "sign", "shake", "turn", "insert",
  "remove", "steal", "return", "offer", "place", "keep",
]);

// ---------------------------------------------------------------------------
// Phrase lexicon
// ---------------------------------------------------------------------------

export interface ScreenplayPropPhraseEntry {
  category: ScreenplayPropCategory;
  phrases: readonly string[];
  /** Cue label the phrase is written under ("prop", "props",
   *  "prop cue"), when it is a label. */
  label?: string;
  /** Material wording the phrase itself names, when it names
   *  one ("brass knuckles"). */
  material?: ScreenplayPropMaterial;
  /** Place wording built into the phrase ("key in hand" to
   *  "hand"). */
  place?: ScreenplayPropPlace;
  /** Modifiers built into the phrase. */
  modifiers?: readonly string[];
  /** Match only when the evidence is written in uppercase
   *  (the bare label "PROP"). */
  uppercaseOnly?: boolean;
  /** Match only when written as a declaration: uppercase, or
   *  capitalised at the start of the element or a sentence. */
  declaredOnly?: boolean;
  /** Match only when written in lowercase (kept for symmetry
   *  with the neighbouring lenses; no prop phrase needs it
   *  yet, because object nouns are not character names). */
  lowercaseOnly?: boolean;
  /** Words that, written immediately after the phrase, fence
   *  the match out ("gun" before "down" or "control", "key"
   *  before "point" or "decision", "phone" before "him" is
   *  the verb, "box" before "office" is a place). */
  notFollowedBy?: readonly string[];
  /** Words that, written immediately before the phrase, fence
   *  the match out ("to book" is the verb, "capital letter"
   *  is a character of type, "piano keys" are not carried). */
  notPrecededBy?: readonly string[];
}

function entry(
  category: ScreenplayPropCategory,
  phrases: readonly string[],
  extra: Partial<ScreenplayPropPhraseEntry> = {},
): ScreenplayPropPhraseEntry {
  return { category, phrases, ...extra };
}

/** Pronouns, possessives, and reflexives a handling verb
 *  takes as its object; a bare object noun before one of
 *  these is the verb ("phone him", "book her", "cup his
 *  hands", "rope them", "book his flight"). */
const VERB_OBJECTS = [
  "him", "her", "them", "me", "us", "you", "it", "his",
  "their", "yourself", "himself", "herself", "themselves",
] as const;

/** Words before a bare noun that make it the verb ("to book",
 *  "will file", "please phone"). */
const VERB_PRECEDERS = [
  "to", "will", "would", "can", "could", "shall", "should",
  "must", "please",
] as const;

/** Abstract nouns a bare "key" stands before as the adjective
 *  meaning crucial ("the key point", "a key decision"); a key
 *  to a door is still a key, so "to" is not fenced. */
const KEY_ADJECTIVE_FOLLOWERS = [
  "point", "decision", "figure", "player", "moment", "issue",
  "question", "difference", "element", "role", "factor",
  "aspect", "feature", "ingredient", "witness", "suspect",
  "note", "speaker",
] as const;

/** Camera-movement words a bare "camera" stands before as the
 *  moving viewpoint cameraDepth reads, not a held object. */
const CAMERA_MOVE_FOLLOWERS = [
  "pans", "pan", "moves", "move", "pushes", "push", "pulls",
  "pull", "tracks", "track", "zooms", "zoom", "cuts", "cut",
  "lingers", "holds", "hold", "operator", "crew", "angle",
  "shot", "movement", "rolls",
] as const;

/** The fixed surface lexicon, exported so the classification
 *  reproduces. Longer phrases win over overlapping shorter
 *  ones, so "pill bottle" counts once as medical, "bottle of
 *  wine" once as consumable, "tape recorder" once as
 *  technology, "keycard" once as keys-access, and "brass
 *  knuckles" once as a weapon carrying its material.
 *  Ambiguous bare words are fenced: "prop" counts only as a
 *  declared label or in prop wording ("prop up", "props to
 *  you", and a prop department name no cue), "gun" before
 *  "down", "for", "control", "shop", or "range" names no
 *  firearm and a "shotgun wedding" is not a shotgun, "key"
 *  before an abstract noun is the adjective and "piano keys"
 *  are not carried, "letter" after "capital" or "single" is
 *  a character of type, "phone", "book", "file", "cup", and
 *  "rope" before a pronoun object are verbs, a "box office",
 *  "radio station", "phone call", "book club", and "card
 *  game" name no object here, "camera" before a movement
 *  word is cameraDepth's moving viewpoint, a "bat" counts
 *  only as a baseball or wooden bat (the animal is not a
 *  prop), "match" only in match wording (the game and the
 *  verb name nothing), "glass" only in drinking wording (a
 *  window pane and eyewear are not counted; glasses are
 *  costumeDepth's accessory), "safe" only as "a safe" or "the
 *  safe" (the adjective names nothing), and bare "PROP"
 *  counts only in uppercase while "prop:" and "props:" count
 *  as written in any casing. Bare place furniture ("on the
 *  table", "under the bed", "on the desk") is place wording
 *  for the object standing there, not a second mention; named
 *  furniture ("a kitchen table", "a wooden chair", "a bunk
 *  bed") counts as a household object. Worn accessories (necklace,
 *  watch, ring, glasses, handbag), light sources (candle,
 *  lantern, lamp, flashlight), and vehicles are not in the
 *  lexicon at all: they are the costume, lighting, and
 *  location lenses' readings. The lexicon reads the words on
 *  the page, not the intent behind them, so an idiom that
 *  uses a lexicon phrase ("a smoking gun" for evidence) is
 *  counted as written. */
export const SCREENPLAY_PROP_PHRASES:
  readonly ScreenplayPropPhraseEntry[] = [
    // -- Declared cue wording --------------------------------------------------
    entry("prop-cue", ["prop cue:", "prop cue"],
      { label: "prop cue" }),
    entry("prop-cue", ["props:"], { label: "props" }),
    entry("prop-cue", ["prop:"], { label: "prop" }),
    entry("prop-cue", [
      "a prop", "the prop", "stage prop", "stage props",
      "the props",
    ], { label: "prop", notFollowedBy: ["department"] }),
    entry("prop-cue", ["props"],
      { label: "props", notFollowedBy: ["to", "department"] }),
    entry("prop-cue", ["prop"],
      { label: "prop", uppercaseOnly: true,
        notFollowedBy: ["up", "open", "department"] }),

    // -- Firearms and weapons ----------------------------------------------------
    entry("firearm", [
      "pistol", "pistols", "revolver", "revolvers", "handgun",
      "handguns", "rifle", "rifles", "shotgun", "shotguns",
      "sniper rifle", "assault rifle", "machine gun", "submachine gun",
      "starting pistol", "flare gun", "firearm", "firearms",
      "ammunition", "ammo", "bullet", "bullets", "cartridges",
      "shotgun shells", "shell casings", "gun magazine",
      "spare magazine", "silencer", "suppressor", "empty holster",
      "shoulder holster", "holster",
    ], { notFollowedBy: ["wedding"] }),
    entry("firearm", ["smoking gun"], { modifiers: ["smoking"] }),
    entry("firearm", ["gun", "guns"],
      { notFollowedBy: ["down", "for", "control", "violence",
        "shop", "range", "club", "laws", "law"] }),
    entry("weapon", [
      "kitchen knife", "hunting knife", "pocketknife",
      "switchblade", "dagger", "daggers", "sword", "swords",
      "machete", "hatchet", "baseball bat", "wooden bat",
      "crowbar", "tire iron", "billy club", "wooden club",
      "nightstick", "bow and arrow", "crossbow", "spear",
      "bayonet", "nunchucks", "taser", "stun gun",
      "pepper spray", "mace spray", "razor blade",
      "straight razor", "broken bottle",
    ]),
    entry("weapon", ["brass knuckles"], { material: "brass" }),
    entry("weapon", ["knife", "knives", "axe", "arrow", "arrows"],
      { notFollowedBy: [...VERB_OBJECTS] }),

    // -- Documents, money, communication, technology ------------------------------
    entry("document", [
      "sealed letter", "love letter", "handwritten letter",
      "envelope", "envelopes", "photograph", "photographs",
      "photo", "photos", "polaroid", "map", "maps", "notebook",
      "diary", "newspaper", "newspapers", "manuscript",
      "blueprint", "blueprints", "document", "documents",
      "piece of paper", "sheet of paper", "papers", "folder",
      "case file", "manila folder", "postcard", "postcards",
      "greeting card", "business card", "index card",
      "passport", "driver's license", "driving licence",
      "id card", "birth certificate", "death certificate",
      "marriage certificate", "contract", "last will", "deed",
      "train ticket", "plane ticket", "boarding pass", "receipt",
      "invoice", "pen", "pencil", "fountain pen", "marker",
      "crayon", "crayons", "photograph album", "photo album",
    ]),
    entry("document", ["letter", "letters"],
      { notPrecededBy: ["capital", "uppercase", "lowercase",
        "single", "first"] }),
    entry("document", ["magazine", "magazines"],
      { notFollowedBy: ["rack"] }),
    entry("document", [
      "a book", "the book", "her book", "his book", "their book",
      "books", "paperback", "hardcover",
    ], { notFollowedBy: ["club", "jacket"] }),
    entry("document", ["book"],
      { notPrecededBy: VERB_PRECEDERS,
        notFollowedBy: ["club", "jacket", ...VERB_OBJECTS] }),
    entry("document", ["a file", "the file", "her file", "his file"]),
    entry("document", ["file", "files"],
      { notPrecededBy: VERB_PRECEDERS,
        notFollowedBy: ["a", "an", "for", "charges", "cabinet"] }),
    entry("money-valuables", [
      "stack of cash", "wad of cash", "bundle of cash", "cash",
      "dollar bill", "dollar bills", "banknote", "banknotes",
      "coins", "gold coin", "gold coins", "gold bar", "diamond",
      "diamonds", "gemstone", "jewel", "jewels", "wallet",
      "coin purse", "blank check", "paycheck", "credit card",
      "debit card", "gift card", "lottery ticket", "checkbook",
      "chequebook", "a cheque", "the cheque",
    ]),
    entry("money-valuables", ["coin"],
      { notFollowedBy: ["toss", "flip"] }),
    entry("communication", [
      "cell phone", "mobile phone", "smartphone", "landline phone",
      "pay phone", "rotary phone", "burner phone", "telephone",
      "walkie-talkie", "two-way radio", "headset", "earpiece",
      "megaphone", "intercom", "answering machine",
    ]),
    entry("communication", ["phone", "phones"],
      { notFollowedBy: ["call", "booth", "number", ...VERB_OBJECTS] }),
    entry("communication", ["radio", "radios"],
      { notFollowedBy: ["station", "show", "host", "waves"] }),
    entry("technology", [
      "laptop", "desktop computer", "tablet computer", "ipad",
      "keyboard", "computer mouse", "computer monitor",
      "television", "tv set", "television set", "video camera",
      "film camera", "security camera", "polaroid camera",
      "tape recorder", "voice recorder", "cassette tape",
      "vhs tape", "videotape", "dvd player", "record player",
      "turntable", "projector", "printer", "photocopier",
      "fax machine", "typewriter", "calculator", "drone",
      "video game console", "game controller", "remote control",
      "tv remote", "batteries", "battery", "phone charger",
      "usb drive", "flash drive", "hard drive", "memory card",
      "computer screen",
    ]),
    entry("technology", ["computer", "computers"],
      { notFollowedBy: ["screen"] }),
    entry("technology", ["camera", "cameras"],
      { notFollowedBy: CAMERA_MOVE_FOLLOWERS }),

    // -- Keys, containers, consumables ---------------------------------------------
    entry("keys-access", [
      "keycard", "key card", "key fob", "key ring",
      "set of keys", "skeleton key", "master key", "spare key",
      "house key", "car key", "car keys", "house keys",
      "front door key", "padlock", "combination lock",
      "door lock", "deadbolt", "chain lock", "lock and key",
      "handcuffs", "a lock", "the lock",
    ]),
    entry("keys-access", ["key in hand"], { place: "hand" }),
    entry("keys-access", ["key", "keys"],
      { notPrecededBy: ["piano"],
        notFollowedBy: KEY_ADJECTIVE_FOLLOWERS }),
    entry("container", [
      "shoebox", "jewelry box", "jewellery box", "metal box",
      "cardboard box", "wooden box", "crate", "suitcase",
      "suitcases", "briefcase", "duffel bag", "gym bag",
      "shopping bag", "plastic bag", "paper bag", "garbage bag",
      "trash bag", "glass bottle", "empty bottle", "water bottle",
      "plastic bottle", "mason jar", "jar", "jars", "tin can",
      "coffee can", "paint can", "bucket", "pail", "basket",
      "picnic basket", "laundry basket", "steamer trunk",
      "treasure chest", "cooler", "ice chest", "thermos",
      "flask", "canteen", "vase", "wall safe", "floor safe",
      "safe deposit box", "a safe", "the safe",
    ]),
    entry("container", ["box", "boxes"],
      { notFollowedBy: ["office", "seat", "score"] }),
    entry("container", ["bottle", "bottles"],
      { notFollowedBy: ["up", "opener", "of"] }),
    entry("consumable", [
      "cup of coffee", "cup of tea", "coffee mug", "pot of coffee",
      "glass of water", "glass of wine", "wine glass",
      "drinking glass", "bottle of wine", "bottle of whiskey",
      "bottle of vodka", "bottle of beer", "beer bottle",
      "wine bottle", "whiskey bottle", "can of beer",
      "can of soda", "soda can", "cigarette", "cigarettes",
      "pack of cigarettes", "cigar", "cigars", "cigarette lighter",
      "matchbox", "box of matches", "lit match", "sandwich",
      "birthday cake", "a cake", "the cake", "loaf of bread",
      "pizza",
    ]),
    entry("consumable", ["a lighter", "the lighter", "her lighter",
      "his lighter"]),
    entry("consumable", ["a match", "the match"]),
    entry("consumable", ["a glass", "the glass", "her glass",
      "his glass"]),
    entry("consumable", ["a mug", "the mug", "her mug", "his mug"]),
    entry("consumable", ["cup"],
      { notFollowedBy: [...VERB_OBJECTS] }),

    // -- Household, tools, medical, personal ----------------------------------------
    entry("household", [
      "kitchen table", "dining table", "coffee table",
      "bedside table", "armchair", "bookshelf", "bookcase",
      "wardrobe", "dresser", "chest of drawers", "kitchen cabinet",
      "cabinet", "mirror", "mirrors", "wall clock", "alarm clock",
      "grandfather clock", "rug", "curtain", "curtains", "oven",
      "stove", "refrigerator", "fridge", "bathtub", "toilet",
      "microwave", "toaster", "kettle", "coffee maker",
      "frying pan", "cooking pot", "saucepan", "broom", "mop",
      "vacuum cleaner", "sewing machine", "sofa", "couch",
      "wooden chair", "kitchen chair", "folding chair",
      "rocking chair", "office chair", "writing desk",
      "office desk", "school desk", "bunk bed",
      "four-poster bed",
    ]),
    entry("household", ["piano"],
      { notFollowedBy: ["keys", "key"] }),
    entry("household", ["clock", "clocks"],
      { notFollowedBy: ["in", "out"] }),
    entry("tool", [
      "hammer", "screwdriver", "wrench", "pliers", "hand saw",
      "chainsaw", "power drill", "electric drill", "duct tape",
      "masking tape", "electrical tape", "scissors", "shears",
      "shovel", "spade", "rake", "ladder", "step ladder",
      "toolbox", "tool kit", "zip ties", "cable ties",
      "wire cutters", "measuring tape", "spirit level",
      "paintbrush", "paint roller", "bottle opener",
      "letter opener", "length of rope", "coil of rope",
      "nuts and bolts",
    ]),
    entry("tool", ["rope"],
      { notFollowedBy: [...VERB_OBJECTS, "ladder"] }),
    entry("tool", ["a tape", "the tape"]),
    entry("medical", [
      "syringe", "hypodermic needle", "pill bottle",
      "bottle of pills", "prescription bottle", "painkillers",
      "bandage", "bandages", "gauze", "first aid kit",
      "stethoscope", "scalpel", "wheelchair", "crutches",
      "thermometer", "blood bag", "iv bag", "oxygen tank",
      "defibrillator", "heart monitor", "x-ray film",
      "medical chart",
    ]),
    entry("medical", ["pills"]),
    entry("personal", [
      "teddy bear", "stuffed animal", "doll", "dolls",
      "toy train", "toy car", "toy gun", "toy pistol",
      "water pistol", "action figure", "umbrella", "walking cane",
      "guitar", "violin", "trumpet", "harmonica", "skateboard",
      "bicycle", "scooter", "football", "basketball",
      "tennis racket", "golf club", "fishing rod", "sleeping bag",
      "binoculars", "telescope", "magnifying glass", "compass",
      "yo-yo", "chess board", "chess pieces", "deck of cards",
      "playing cards", "dice", "board game", "jigsaw puzzle",
      "bouquet of flowers", "bouquet", "a bike", "her bike",
      "his bike", "the bike",
    ]),
    entry("personal", ["a cane", "her cane", "his cane", "the cane"],
      { notPrecededBy: ["sugar"] }),

    // -- Handling wording ------------------------------------------------------------
    entry("prop-handling", [
      "picks up", "picked up", "picking up", "pick up",
      "puts down", "put down", "putting down",
      "sets down", "set down", "setting down",
      "hands over", "handed over", "hand over",
      "hands her", "hands him", "hands them",
      "handed her", "handed him", "handed them",
      "gives her", "gives him", "gives them",
      "gave her", "gave him", "gave them",
      "takes out", "took out", "pulls out", "pulled out",
      "pockets the", "pockets her", "pockets his",
      "pocketed the", "drops the", "dropped the",
      "throws the", "threw the", "tossed the",
      "slides across", "slid across", "pushes across",
      "opens the", "opened the", "closes the", "closed the",
      "unlocks the", "unlocked the", "locks the", "locked the",
      "picks the lock", "breaks open", "smashes open",
      "tears open", "rips open", "unwraps", "unwrapped",
      "holds up", "held up", "lowers the", "lifts the",
      "carries in", "carries out", "brings in", "brought in",
      "takes away", "puts away", "put away",
      "hides the", "hid the", "finds the", "found the",
    ]),

    // -- Generic object reference -------------------------------------------------------
    entry("object-mention", [
      "the object", "an object", "objects", "the item",
      "an item", "items", "the thing", "this thing",
      "that thing",
    ]),
  ];

interface CompiledPhrase {
  entry: ScreenplayPropPhraseEntry;
  phrase: string;
  pattern: RegExp;
  order: number;
}

const COMPILED_PHRASES: readonly CompiledPhrase[] =
  SCREENPLAY_PROP_PHRASES.flatMap((phraseEntry, entryIndex) =>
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
  SCREENPLAY_PROP_CATEGORIES.map((category, index) => [category, index]),
);
const MATERIAL_ORDER = new Map<string, number>(
  SCREENPLAY_PROP_MATERIALS.map((material, index) => [material, index]),
);

// ---------------------------------------------------------------------------
// Mention classification in one text
// ---------------------------------------------------------------------------

export type ScreenplayPropCasing =
  | "uppercase"
  | "lowercase"
  | "capitalised"
  | "mixed"
  | "no-letters";

/** How the mention is written: a declaration (uppercase,
 *  element- or sentence-opening, or in a centred element) or
 *  prose inside an action sentence. A surface shape of the
 *  writing, not a verdict on either. */
export type ScreenplayPropForm = "declared" | "prose";

export interface ScreenplayPropMatch {
  category: ScreenplayPropCategory;
  /** The matched surface text, as written. */
  evidence: string;
  /** Span in the text the match was found in (start inclusive). */
  start: number;
  end: number;
  /** Cue label the mention is written under ("prop", "props",
   *  "prop cue"), or null when the phrase is not a label. */
  label: string | null;
  /** Material wording the phrase names or that stands next
   *  to it ("brass knuckles", "a wooden box", "a key of
   *  brass"), or null. */
  material: ScreenplayPropMaterial | null;
  /** Colour word inside the mention or standing next to it
   *  ("a red envelope", "black pistol", "the envelope is
   *  red"), lowercased, or null. */
  colour: string | null;
  /** Place wording in the phrase or in the prepositional
   *  words just after it in the same clause ("a key in her
   *  hand", "a pistol on the table"), or null. */
  place: ScreenplayPropPlace | null;
  /** Handling verb in lemma form, from the evidence or the
   *  words standing with it ("picks up" to "pick", "pockets
   *  the brass key" to "pocket", "the box falls" to "fall").
   *  Label declarations ("PROP:") carry none, and a state
   *  modifier standing next to the object ("a loaded pistol")
   *  is a modifier, not a verb. */
  verb: string | null;
  /** Condition, size, and state modifiers standing next to
   *  the mention, in written order. */
  modifiers: string[];
  /** Detail named after the mention ("brass" in "a key of
   *  brass", "brass key on the table" in "PROP: brass key on
   *  the table"), as written, or null when none is named in
   *  the same clause. */
  detail: string | null;
  casing: ScreenplayPropCasing;
  form: ScreenplayPropForm;
  /** The match opens the element text. */
  startsElement: boolean;
  /** The match opens a sentence (or the element). */
  startsSentence: boolean;
}

function casingOf(text: string): ScreenplayPropCasing {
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
    // The label carries its colon ("PROP: Mara in red"): the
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

const PLACE_PATTERNS: ReadonlyArray<{
  pattern: RegExp;
  place: ScreenplayPropPlace;
}> = [
  { pattern: /\b(?:in|into)\s+(?:her|his|their|the|a)\s+hands?\b/,
    place: "hand" },
  { pattern: /\bin\s+hand\b/, place: "hand" },
  { pattern: /\b(?:in|into|from)\s+(?:her|his|their|the|a)\s+pockets?\b/,
    place: "pocket" },
  { pattern: /\b(?:on|onto|under|beneath)\s+(?:her|his|their|the|a)\s+table\b/,
    place: "table" },
  { pattern: /\b(?:on|onto|in|under)\s+(?:her|his|their|the|a)\s+desk\b/,
    place: "desk" },
  { pattern: /\b(?:on|onto)\s+(?:her|his|their|the|a)\s+floor\b/,
    place: "floor" },
  { pattern: /\b(?:on|onto)\s+(?:her|his|their|the|a)\s+ground\b/,
    place: "ground" },
  { pattern: /\b(?:by|beside|near|at|behind)\s+(?:her|his|their|the|a)\s+door\b/,
    place: "door" },
  { pattern: /\b(?:in|into|from)\s+(?:her|his|their|the|a)\s+drawer\b/,
    place: "drawer" },
  { pattern: /\b(?:on|onto)\s+(?:her|his|their|the|a)\s+shelf\b/,
    place: "shelf" },
  { pattern: /\b(?:on|onto|behind)\s+(?:her|his|their|the|a)\s+counter\b/,
    place: "counter" },
  { pattern: /\b(?:on|onto|under|beneath|in)\s+(?:her|his|their|the|a)\s+bed\b/,
    place: "bed" },
  { pattern: /\b(?:on|onto|under|beneath)\s+(?:her|his|their|the|a)\s+chair\b/,
    place: "chair" },
  { pattern: /\b(?:on|against)\s+(?:her|his|their|the|a)\s+wall\b/,
    place: "wall" },
  { pattern: /\b(?:in|on)\s+(?:her|his|their|the)\s+lap\b/,
    place: "lap" },
  { pattern: /\b(?:on|onto)\s+(?:her|his|their|the|a)\s+dashboard\b/,
    place: "dashboard" },
  { pattern: /\b(?:on|onto)\s+(?:her|his|their|the|a)\s+windowsill\b/,
    place: "windowsill" },
  { pattern: /\b(?:on|onto)\s+(?:her|his|their|the|a)\s+mantel\b/,
    place: "mantel" },
  { pattern: /\b(?:in|into)\s+(?:her|his|their|the|a)\s+sink\b/,
    place: "sink" },
  { pattern: /\b(?:in|into|from)\s+(?:her|his|their|the|a)\s+bag\b/,
    place: "bag" },
  { pattern: /\b(?:in|into|from)\s+(?:her|his|their|the|a)\s+box\b/,
    place: "box" },
  { pattern: /\b(?:in|into|from)\s+(?:her|his|their|the|a)\s+holster\b/,
    place: "holster" },
  { pattern: /\b(?:in|on|at)\s+(?:her|his|their|the|a)\s+belt\b/,
    place: "belt" },
];

function placeOf(
  phraseEntry: ScreenplayPropPhraseEntry,
  maskedLower: string,
  start: number,
  end: number,
): ScreenplayPropPlace | null {
  if (phraseEntry.place) return phraseEntry.place;
  const evidence = maskedLower.slice(start, end);
  for (const { pattern, place } of PLACE_PATTERNS) {
    if (pattern.test(evidence)) return place;
  }
  // The prepositional words just after the mention in the same
  // clause, up to eight tokens ("a key in her hand", "a
  // pistol on the table", "a box under the bed"). A bare
  // place noun with no preposition ("the key, the table
  // between them") does not attach.
  const clause = maskedLower.slice(end).split(/[.,;:!?()\n]/)[0];
  const tokens = clause.match(/[a-z']+(?:-[a-z']+)?/g) ?? [];
  const window = tokens.slice(0, 8).join(" ");
  let best: { place: ScreenplayPropPlace; at: number } | null =
    null;
  for (const { pattern, place } of PLACE_PATTERNS) {
    const found = pattern.exec(window);
    if (found && (best === null || found.index < best.at)) {
      best = { place, at: found.index };
    }
  }
  return best?.place ?? null;
}

/** Nearest word of a vocabulary standing with a mention: inside
 *  the evidence, within three tokens before it across articles,
 *  possessives, and the other adjective vocabularies ("a
 *  rusty brass key", "a red wooden box"), or named after "of"
 *  or a copula just after it ("a key of brass", "the envelope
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
  // An article or possessive immediately before the mention
  // opens its noun phrase; adjectives before that article
  // belong to an earlier phrase.
  if (before.length > 0 &&
      ["a", "an", "the", "her", "his", "their", "my", "your",
        "our", "its", "this", "that", "these", "those"]
        .includes(before[before.length - 1])) {
    const afterOnly = /^\s+(?:of|is|was)\s+([a-z']+(?:-[a-z']+)?)\b/
      .exec(maskedLower.slice(end));
    return afterOnly && vocabulary.has(afterOnly[1])
      ? afterOnly[1] : null;
  }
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
  // A colour opening a label's detail ("PROP: red envelope for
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
  phraseEntry: ScreenplayPropPhraseEntry,
  maskedLower: string,
  start: number,
  end: number,
  evidence: string,
): ScreenplayPropMaterial | null {
  if (phraseEntry.material) return phraseEntry.material;
  const adjacent = adjacentWord(
    MATERIAL_SET, maskedLower, start, end, evidence);
  return adjacent as ScreenplayPropMaterial | null;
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
  // colour, and material words ("a rusty brass key" carries
  // "rusty"; "a red wooden box" carries none), collected in
  // written order. A word outside those vocabularies ends the
  // run, so a modifier from an earlier noun phrase does not
  // attach.
  const before = tokensBefore(maskedLower, start);
  const beforeModifiers: string[] = [];
  // As in adjacentWord, an article immediately before the
  // mention opens its noun phrase: "she loaded the pistol"
  // carries no modifier from the verb, while "a loaded
  // pistol" does.
  const articleOpensPhrase = before.length > 0 &&
    ["a", "an", "the", "her", "his", "their", "my", "your",
      "our", "its", "this", "that", "these", "those"]
      .includes(before[before.length - 1]);
  for (let i = before.length - 1, steps = 0;
      !articleOpensPhrase && i >= 0 && steps < 4;
      i -= 1, steps += 1) {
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
  // box, dusty and cracked" reads its first; "the envelope
  // torn at the corner" likewise).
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
  category: ScreenplayPropCategory,
): string | null {
  const tokens = evidence.toLowerCase().match(/[a-z']+/g) ?? [];
  for (const token of tokens) {
    // A state modifier inside the evidence ("smoking gun") is
    // a modifier, not a handling verb; handling phrases carry
    // their verb in the evidence ("picks up").
    if (category !== "prop-handling" && MODIFIER_SET.has(token)) {
      continue;
    }
    const lemma = VERB_LEMMA_BY_FORM.get(token);
    if (lemma) return lemma;
    // Base forms are read from the evidence only in handling
    // phrases, so "a lock", "key in hand", and "set of keys"
    // carry no verb from their names.
    if (category === "prop-handling" && BASE_FORM_VERBS.has(token)) {
      return token;
    }
  }
  if (category === "prop-cue") return null;
  // The verb standing just before the mention, across articles,
  // possessives, colour, material, modifier, and preposition
  // words ("picks up a rusty knife", "pockets the brass key",
  // "open a box"). Any other word ends the run. A state
  // modifier standing immediately next to the object ("a
  // loaded pistol", "an open box") is skipped as a modifier,
  // while the same word across an article is the verb ("she
  // loaded the pistol").
  const before = tokensBefore(maskedLower, start);
  for (let i = before.length - 1, steps = 0;
      i >= 0 && steps < 6; i -= 1, steps += 1) {
    const token = before[i];
    if (steps === 0 && MODIFIER_SET.has(token)) continue;
    const lemma = VERB_LEMMA_BY_FORM.get(token);
    if (lemma) return lemma;
    if (BASE_FORM_VERBS.has(token)) {
      // A base form is the verb only in verb position: at the
      // clause opening or after a modal, infinitive, or
      // subject pronoun ("open a box", "they open a box").
      // After an article or preposition it is the noun ("a
      // lock, key in hand, set of keys" carries no verb from
      // "lock" or "hand").
      const preceding = before[i - 1];
      if (preceding === undefined ||
          ["to", "will", "would", "can", "could", "shall",
            "should", "must", "please", "and", "then", "he",
            "she", "they", "we", "you", "i"].includes(preceding)) {
        return token;
      }
      if (MODIFIER_SET.has(token)) continue;
      break;
    }
    if (!SKIP_BEFORE.has(token) && !COLOUR_SET.has(token) &&
        !MATERIAL_SET.has(token) && !MODIFIER_SET.has(token) &&
        token !== "on" && token !== "off" && token !== "up" &&
        token !== "out" && token !== "down" && token !== "away" &&
        token !== "over" && token !== "across") {
      break;
    }
  }
  // A verb standing just after it ("the box falls", "the
  // phone drops to the floor").
  const after = /^\s+([a-z']+)\b/.exec(maskedLower.slice(end));
  if (after && !MODIFIER_SET.has(after[1])) {
    const lemma = VERB_LEMMA_BY_FORM.get(after[1]);
    if (lemma) return lemma;
  }
  return null;
}

export interface ClassifyScreenplayPropTextOptions {
  /** Count bare object references (default true). */
  includeGenericObjectMentions?: boolean;
  /** Element the text sits in; centred elements are
   *  declarations by placement. */
  elementType?: ScreenplayPropScannedType;
}

/**
 * Prop-language matches in one text, in span order. A match
 * overlapping a longer match is dropped: the longer phrase is
 * the one counted. Spans index into the supplied text.
 */
export function classifyScreenplayPropText(
  text: string,
  options: ClassifyScreenplayPropTextOptions = {},
): ScreenplayPropMatch[] {
  const masked = maskText(text);
  const lower = masked.toLowerCase();
  interface RawMatch {
    compiled: CompiledPhrase;
    start: number;
    end: number;
  }
  const all: RawMatch[] = [];
  for (const compiled of COMPILED_PHRASES) {
    if (compiled.entry.category === "object-mention" &&
        options.includeGenericObjectMentions === false) {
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
      // Handling wording carries the verb only: the object's
      // material, colour, place, and modifiers belong to the
      // object mention that follows it ("pockets the rusty
      // brass key in her hand" — rusty / brass / hand are the
      // key's, not the pocketing's).
      material: compiled.entry.category === "prop-handling"
        ? null
        : materialOf(compiled.entry, lower, start, end, evidence),
      colour: compiled.entry.category === "prop-handling"
        ? null
        : colourOf(lower, start, end, evidence, compiled.phrase),
      place: compiled.entry.category === "prop-handling"
        ? null
        : placeOf(compiled.entry, lower, start, end),
      verb: verbOf(lower, start, end, evidence,
        compiled.entry.category),
      modifiers: compiled.entry.category === "prop-handling"
        ? []
        : modifiersAround(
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

export type ScreenplayPropPlacement =
  | "prelude"
  | "scene-opening"
  | "within-scene"
  | "scene-closing"
  | "no-scenes";

export const SCREENPLAY_PROP_PLACEMENTS: readonly
  ScreenplayPropPlacement[] = [
    "prelude", "scene-opening", "within-scene", "scene-closing",
    "no-scenes",
  ];

export interface ScreenplayPropMention {
  /** 1-based position among prop mentions. */
  position: number;
  elementIndex: number;
  elementType: ScreenplayPropScannedType;
  category: ScreenplayPropCategory;
  evidence: string;
  /** Span in the element text (start inclusive). */
  start: number;
  end: number;
  label: string | null;
  material: ScreenplayPropMaterial | null;
  colour: string | null;
  place: ScreenplayPropPlace | null;
  verb: string | null;
  modifiers: string[];
  detail: string | null;
  casing: ScreenplayPropCasing;
  form: ScreenplayPropForm;
  startsElement: boolean;
  startsSentence: boolean;
  /** Scene the element sits in, or null in the prelude. */
  sceneIndex: number | null;
  sceneHeading: string | null;
  placement: ScreenplayPropPlacement;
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

export interface ScreenplayPropSceneCoverage {
  sceneIndex: number;
  sceneNumber: string;
  heading: string;
  headingElement: number;
  mentions: number;
  /** Any written prop cue in the scene. */
  hasProp: boolean;
  declared: number;
  prose: number;
  /** Distinct values in first-written order. */
  categories: ScreenplayPropCategory[];
  materials: ScreenplayPropMaterial[];
  colours: string[];
  verbs: string[];
  details: string[];
  actionWords: number;
  /** Mentions per 100 action words; null with no action words. */
  mentionsPer100ActionWords: number | null;
  firstMentionElement: number | null;
  lastMentionElement: number | null;
  /** Prop language in the scene's first / last printing
   *  element after the heading. */
  opensWithProp: boolean;
  closesWithProp: boolean;
  elementIndexes: number[];
}

export interface ScreenplayPropCategoryRow {
  category: ScreenplayPropCategory;
  label: string;
  count: number;
  shareOfMentions: number;
  declared: number;
  prose: number;
  scenes: number;
  firstElementIndex: number | null;
  lastElementIndex: number | null;
}

export interface ScreenplayPropCountRow<T extends string> {
  value: T;
  count: number;
  share: number;
}

export interface ScreenplayPropDetailRow {
  /** Detail as first written. */
  detail: string;
  /** Case-folded grouping key. */
  key: string;
  count: number;
  shareOfDetails: number;
  categories: ScreenplayPropCategory[];
  firstElementIndex: number;
  lastElementIndex: number;
}

export interface ScreenplayPropGap {
  fromElementIndex: number;
  toElementIndex: number;
  /** Elements strictly between the two mentions. */
  elementsBetween: number;
  scenesCrossed: number;
  estimatedPagesBetween: number | null;
}

export interface ScreenplayPropThird {
  third: 1 | 2 | 3;
  mentions: number;
  declared: number;
  prose: number;
  distinctCategories: number;
  distinctMaterials: number;
  scenesStarting: number;
  scenesWithProp: number;
}

export type ScreenplayPropObservationCode =
  | "empty-script"
  | "no-prop-language"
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
  | "opening-prop"
  | "closing-prop"
  | "generic-mentions-only";

export interface ScreenplayPropObservation {
  code: ScreenplayPropObservationCode;
  message: string;
  /** Element or scene indexes the observation points at. */
  refs: number[];
  names: string[];
}

export interface ScreenplayPropDepthSummary {
  elements: number;
  scenes: number;
  scannedElements: number;
  actionWords: number;
  mentions: number;
  distinctCategories: number;
  distinctMaterials: number;
  distinctColours: number;
  distinctPlaces: number;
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
  placeNamed: number;
  verbNamed: number;
  modifierCarrying: number;
  detailNamed: number;
  prelude: number;
  sceneOpening: number;
  withinScenes: number;
  sceneClosing: number;
  noScenes: number;
  scenesWithProp: number;
  scenesWithoutProp: number;
  /** scenesWithProp / scenes; 0 when there are no scenes. */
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
  firstMentionCategory: ScreenplayPropCategory | null;
  firstMentionElement: number | null;
  lastMention: string | null;
  lastMentionCategory: ScreenplayPropCategory | null;
  lastMentionElement: number | null;
  /** Elements before the first / after the last mention. */
  leadingElements: number | null;
  trailingElements: number | null;
  meanGapElements: number | null;
  medianGapElements: number | null;
  longestGapElements: number | null;
}

export interface ScreenplayPropDepthReport {
  descriptiveOnly: true;
  summary: ScreenplayPropDepthSummary;
  mentions: ScreenplayPropMention[];
  categoryRows: ScreenplayPropCategoryRow[];
  materialRows: Array<
    ScreenplayPropCountRow<ScreenplayPropMaterial>>;
  placeRows: Array<
    ScreenplayPropCountRow<ScreenplayPropPlace>>;
  colourRows: Array<ScreenplayPropCountRow<string>>;
  labelRows: Array<ScreenplayPropCountRow<string>>;
  verbRows: Array<ScreenplayPropCountRow<string>>;
  modifierRows: Array<ScreenplayPropCountRow<string>>;
  elementTypeRows: Array<
    ScreenplayPropCountRow<ScreenplayPropScannedType>>;
  formRows: Array<ScreenplayPropCountRow<ScreenplayPropForm>>;
  casingRows: Array<
    ScreenplayPropCountRow<ScreenplayPropCasing>>;
  placementRows: Array<
    ScreenplayPropCountRow<ScreenplayPropPlacement>>;
  detailRows: ScreenplayPropDetailRow[];
  sceneCoverage: ScreenplayPropSceneCoverage[];
  gaps: ScreenplayPropGap[];
  thirds: ScreenplayPropThird[];
  observations: ScreenplayPropObservation[];
  method: string[];
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

function countRows<T extends string>(
  values: readonly T[],
  order: readonly T[],
): Array<ScreenplayPropCountRow<T>> {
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
): Array<ScreenplayPropCountRow<string>> {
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

export function buildScreenplayPropDepthReport(
  script: ScreenplayScript,
  options: ScreenplayPropDepthOptions = {},
): ScreenplayPropDepthReport {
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
    elementType: ScreenplayPropScannedType;
    match: ScreenplayPropMatch;
    mentionsInElement: number;
    indexInElement: number;
  }> = [];
  elements.forEach((element, elementIndex) => {
    if (element.type !== "action" && element.type !== "centered") {
      return;
    }
    const matches = classifyScreenplayPropText(element.text, {
      includeGenericObjectMentions:
        resolved.includeGenericObjectMentions,
      elementType: element.type,
    });
    matches.forEach((match, indexInElement) => {
      rawMentions.push({
        elementIndex,
        elementType: element.type as ScreenplayPropScannedType,
        match,
        mentionsInElement: matches.length,
        indexInElement,
      });
    });
  });

  const mentions: ScreenplayPropMention[] = rawMentions.map(
    (raw, position) => {
      const scene = scan.elementScene[raw.elementIndex];
      const isFirstPrintingInScene = scene !== null &&
        scene.printingIndexes[0] === raw.elementIndex;
      const isLastPrintingInScene = scene !== null &&
        scene.printingIndexes[scene.printingIndexes.length - 1] ===
          raw.elementIndex;
      // A centred mention with only transitions or centred lines
      // printing after it in the scene sits in the scene's
      // closing tail (a centred "PROP CHANGE" before "THE END").
      const isClosingTail = scene !== null &&
        raw.elementType === "centered" &&
        scene.printingIndexes
          .filter((index) => index > raw.elementIndex)
          .every((index) =>
            elements[index].type === "transition" ||
            elements[index].type === "centered");
      let placement: ScreenplayPropPlacement;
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
        place: raw.match.place,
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
        excerpt: screenplayPropExcerpt(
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
  const sceneCoverage: ScreenplayPropSceneCoverage[] =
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
        hasProp: inScene.length > 0,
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
        opensWithProp: firstPrinting !== undefined &&
          inScene.some((m) => m.elementIndex === firstPrinting),
        closesWithProp: inScene.some(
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
    currentRun = scene.hasProp ? 0 : currentRun + 1;
    longestUncoveredRun = Math.max(longestUncoveredRun, currentRun);
  }

  // -- Rows ---------------------------------------------------------------------
  const categoryRows: ScreenplayPropCategoryRow[] =
    SCREENPLAY_PROP_CATEGORIES.map((category) => {
      const records = mentions.filter(
        (mention) => mention.category === category);
      const def = SCREENPLAY_PROP_CATEGORY_DEFS.find(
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

  const detailMap = new Map<string, ScreenplayPropDetailRow>();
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

  const gaps: ScreenplayPropGap[] = [];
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

  const thirds: ScreenplayPropThird[] = ([1, 2, 3] as const)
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
        scenesWithProp: scenesStarting.filter((scene) =>
          sceneCoverage[scene.sceneIndex - 1]?.hasProp).length,
      };
    });

  // -- Summary --------------------------------------------------------------------
  const gapElements = gaps.map((gap) => gap.elementsBetween);
  const scenesWithProp = sceneCoverage.filter(
    (scene) => scene.hasProp).length;
  const elementMentionCounts = distinctInOrder(
    mentions.map((mention) => mention.elementIndex)).map(
    (elementIndex) => mentions.filter(
      (mention) => mention.elementIndex === elementIndex).length);
  const summary: ScreenplayPropDepthSummary = {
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
    distinctPlaces: new Set(
      mentions.flatMap((m) => (m.place ? [m.place] : []))).size,
    distinctVerbs: new Set(
      mentions.flatMap((m) => (m.verb ? [m.verb] : []))).size,
    distinctDetails: detailRows.length,
    declared: mentions.filter((m) => m.form === "declared").length,
    prose: mentions.filter((m) => m.form === "prose").length,
    inAction: mentions.filter((m) => m.elementType === "action").length,
    inCentered: mentions.filter(
      (m) => m.elementType === "centered").length,
    genericMentions: mentions.filter(
      (m) => m.category === "object-mention").length,
    labelNamed: mentions.filter((m) => m.label !== null).length,
    materialNamed: mentions.filter((m) => m.material !== null).length,
    colourNamed: mentions.filter((m) => m.colour !== null).length,
    placeNamed: mentions.filter((m) => m.place !== null).length,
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
    scenesWithProp,
    scenesWithoutProp: scan.scenes.length - scenesWithProp,
    sceneCoverage: share(scenesWithProp, scan.scenes.length),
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
  const observations: ScreenplayPropObservation[] = [];
  const observe = (
    code: ScreenplayPropObservationCode,
    message: string,
    refs: number[] = [],
    names: string[] = [],
  ): void => {
    observations.push({ code, message, refs, names });
  };
  if (elements.length === 0) {
    observe("empty-script", "The script has no elements.");
  } else if (mentions.length === 0) {
    observe("no-prop-language",
      "No prop language from the lexicon appears in the " +
        "action or centred elements.");
  }
  if (elements.length > 0 && scan.scenes.length === 0) {
    observe("no-scenes",
      "No scene headings appear, so mentions have no scene " +
        "coverage to sit in.",
      mentions.map((m) => m.elementIndex));
  }
  if (scan.scenes.length > 0 && mentions.length > 0 &&
      scenesWithProp === scan.scenes.length) {
    observe("all-scenes-covered",
      `All ${scan.scenes.length} scene(s) carry written ` +
        "prop language.",
      sceneCoverage.map((scene) => scene.sceneIndex));
  }
  if (scan.scenes.length > 0 && mentions.length > 0 &&
      scenesWithProp === 0) {
    observe("no-scene-covered",
      "Prop language appears only outside the scenes; no " +
        "scene carries any.",
      mentions.map((m) => m.elementIndex));
  }
  if (longestUncoveredRun >= resolved.uncoveredRunThreshold &&
      scan.scenes.length > 0) {
    observe("long-uncovered-run",
      `The longest run of scenes with no written prop ` +
        `language is ${longestUncoveredRun} scene(s).`,
      sceneCoverage.filter((scene) => !scene.hasProp)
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
  if (openingScene?.opensWithProp) {
    observe("opening-prop",
      "The first scene opens with prop language in its " +
        "first printing element.",
      [openingScene.firstMentionElement ?? openingScene.headingElement],
      [openingScene.heading]);
  }
  const closingScene = sceneCoverage[sceneCoverage.length - 1];
  if (closingScene?.closesWithProp) {
    observe("closing-prop",
      "The last scene closes with prop language in its " +
        "last printing element.",
      [closingScene.lastMentionElement ?? closingScene.headingElement],
      [closingScene.heading]);
  }
  if (mentions.length > 0 &&
      summary.genericMentions === mentions.length) {
    observe("generic-mentions-only",
      "Every mention is a bare object reference; no named " +
        "object, handling wording, or cue is written.",
      mentions.map((m) => m.elementIndex));
  }

  return {
    descriptiveOnly: true,
    summary,
    mentions,
    categoryRows,
    materialRows: countRows(
      mentions.flatMap((m) => (m.material ? [m.material] : [])),
      SCREENPLAY_PROP_MATERIALS),
    placeRows: countRows(
      mentions.flatMap((m) => (m.place ? [m.place] : [])),
      SCREENPLAY_PROP_PLACES),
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
      SCREENPLAY_PROP_SCANNED_TYPES as readonly
        ScreenplayPropScannedType[]),
    formRows: countRows(
      mentions.map((m) => m.form),
      ["declared", "prose"] as const),
    casingRows: countRows(
      mentions.map((m) => m.casing),
      ["uppercase", "lowercase", "capitalised", "mixed",
        "no-letters"] as const),
    placementRows: countRows(
      mentions.map((m) => m.placement),
      SCREENPLAY_PROP_PLACEMENTS),
    detailRows,
    sceneCoverage,
    gaps,
    thirds,
    observations,
    method: [
      "Only action and centred elements are scanned, with the " +
        "fixed phrase lexicon exported in " +
        "SCREENPLAY_PROP_PHRASES; dialogue, lyrics, " +
        "character, parenthetical, scene-heading, transition, " +
        "note, boneyard, section, and synopsis elements are " +
        "never scanned, so a prop word a character speaks " +
        "is not a prop mention here. A longer phrase wins " +
        "over an overlapping shorter one, so each span of " +
        "prop language counts once, in one category, with " +
        "label / material / colour / place / verb / " +
        "modifiers / detail as separate fields; handling " +
        "written with its object (\"picks up a pistol\") " +
        "counts as two mentions, the handling wording and " +
        "the object named.",
      "Ambiguous bare words are fenced: \"prop\" counts only " +
        "as a declared label or in prop wording (\"prop up\", " +
        "\"props to you\", and a prop department name no cue), " +
        "\"gun\" before \"down\", \"for\", \"control\", " +
        "\"shop\", or \"range\" names no firearm and a " +
        "\"shotgun wedding\" is not a shotgun, \"key\" before " +
        "an abstract noun is the adjective and \"piano keys\" " +
        "are not carried, \"capital letter\" is a character " +
        "of type, \"phone\", \"book\", \"file\", \"cup\", " +
        "and \"rope\" before a pronoun object are verbs, a " +
        "\"box office\", \"radio station\", \"phone call\", " +
        "\"book club\", and \"card game\" name no object, " +
        "\"camera\" before a movement word is the moving " +
        "viewpoint, a \"bat\" counts only as a baseball or " +
        "wooden bat, \"match\" and \"glass\" only in match " +
        "and drinking wording, \"safe\" only as \"a safe\" " +
        "or \"the safe\", and bare \"PROP\" counts only in " +
        "uppercase while \"prop:\" and \"props:\" count as " +
        "written in any casing. Bare place furniture (\"on " +
        "the table\") is place wording, not a second mention; " +
        "named furniture counts. Worn accessories, light " +
        "sources, and vehicles are not in the lexicon. The " +
        "lexicon reads the words on the page, not the intent " +
        "behind them.",
      "Form is a surface shape: declared means uppercase, " +
        "element- or sentence-opening, or written in a centred " +
        "element; prose means the mention sits inside an action " +
        "sentence. Placement reads the scene the element sits " +
        "in: prelude before the first heading, scene-opening " +
        "for a scene's first printing element after its " +
        "heading, scene-closing for its last or for a centred " +
        "mention in its closing tail, within-scene otherwise. " +
        "Place wording reads the prepositional words just " +
        "after a mention in the same clause (\"in her hand\", " +
        "\"on the table\", \"under the bed\").",
      resolved.includeGenericObjectMentions
        ? "Bare object references (\"the object\", " +
          "\"an item\", \"the thing\") count as the " +
          "object-mention category, apart from named objects " +
          "and handling wording."
        : "Bare object references were not counted in this " +
          "report; only named objects, handling wording, and " +
          "declared cues.",
      "Material, place, casing, form, element-type, and " +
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

/** Every prop mention, classified and placed, in order. */
export function extractScreenplayPropCues(
  script: ScreenplayScript,
  options: ScreenplayPropDepthOptions = {},
): ScreenplayPropMention[] {
  return buildScreenplayPropDepthReport(script, options).mentions;
}

/** Per-scene prop coverage, in scene order. */
export function extractScreenplayPropSceneCoverage(
  script: ScreenplayScript,
  options: ScreenplayPropDepthOptions = {},
): ScreenplayPropSceneCoverage[] {
  return buildScreenplayPropDepthReport(script, options).sceneCoverage;
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

export interface RenderScreenplayPropDepthOptions {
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
export function renderScreenplayPropDepthReport(
  report: ScreenplayPropDepthReport,
  options: RenderScreenplayPropDepthOptions = {},
): string {
  const lines: string[] = [];
  const summary = report.summary;
  lines.push("# Prop depth — the prop language on the page");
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
      `${summary.inCentered} · Generic object references: ` +
      `${summary.genericMentions}`,
  );
  lines.push(
    `Scenes with prop language: ` +
      `${summary.scenesWithProp} of ${summary.scenes} ` +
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
    rows: Array<ScreenplayPropCountRow<string>>,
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
  wording("Place wording", report.placeRows);
  wording("Cue labels", report.labelRows);
  wording("Handling verbs", report.verbRows);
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
            `${scene.opensWithProp ? "yes" : "no"} | ` +
            `${scene.closesWithProp ? "yes" : "no"} |`,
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
      lines.push("No prop language in the scanned elements.");
    } else {
      lines.push(
        "| # | Element | Evidence | Category | Material | Colour | Place | Verb | Detail | Form | Scene | Placement | Page est. |",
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
            `${mention.place ?? "—"} | ${mention.verb ?? "—"} | ` +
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
    "| Third | Mentions | Declared | Prose | Categories | Materials | Scenes starting | With prop |",
  );
  lines.push("| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
  for (const third of report.thirds) {
    lines.push(
      `| ${third.third} | ${third.mentions} | ${third.declared} | ` +
        `${third.prose} | ${third.distinctCategories} | ` +
        `${third.distinctMaterials} | ${third.scenesStarting} | ` +
        `${third.scenesWithProp} |`,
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
