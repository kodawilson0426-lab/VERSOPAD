// VersoPad screenplay animal depth —
// a descriptive map of the animal language the page declares:
// the cues written into action and centred elements
// ("ANIMAL: black dog by the gate", "PET: grey rabbit",
// "Mara feeds a hungry brown horse in the stable", "a flock
// of white birds over the field", "paw prints mark the mud",
// "the cat meows"), the species, breed, name, colour, place,
// handler, group, quantity, and animal-verb wording around
// each cue, the detail named after its colon, dash,
// parenthesis, or "of", and where the cues fall — by element,
// scene, page estimate, and script third — including which
// scenes carry no written animal cue at all.
//
// This is the animal companion to the neighbouring lenses,
// and reads a different thing from each: soundDepth reads the
// sound words as sound (a bark heard off-screen is a sound
// there; the dog written barking is an animal action here),
// propDepth reads carried objects (a leash, collar, or toy
// dog is a prop there and names no animal here), locationDepth
// reads where a scene is set (a barn, stable, or dog park in a
// slugline is a place there and is fenced out here),
// costumeDepth reads worn clothing (a fur coat is costume
// there), foodDepth reads meals (a chicken sandwich is food
// there), actionDepth reads movement as an action beat, and
// productionDepth the production wording a page declares (an
// animal department or wrangler credit is production wording,
// fenced out below). A slugline such as "EXT. DOG PARK - DAY"
// is a scene heading and is never scanned: the place a scene
// is set is location wording, while "a dog waits by the gate"
// written in action is this module's. Character elements are
// not scanned either, so a character named DOG is a speaker,
// not an animal cue. This module reads the animal words
// themselves, in action and centred elements only:
//   1. Mentions — every match of a fixed phrase lexicon,
//      classified by category (animal-cue / dog / cat /
//      horse-equine / farm-animal / bird / wild-mammal /
//      small-mammal / aquatic / reptile-amphibian /
//      insect-arachnid / mythical-creature / animal-part /
//      animal-sign / animal-action / generic-animal), kept
//      exactly as written with its span, casing, and whether
//      it is written as a declaration (uppercase, element- or
//      sentence-opening, or in a centred element) or as prose
//      inside an action sentence.
//   2. Cue wording — the label a declared cue is written
//      under (ANIMAL, PET, WILDLIFE …) or the working label a
//      named animal carries (service dog, police horse …),
//      the species and breed named (dog, German shepherd,
//      horse, owl …), a written name ("Biscuit the dog", "a
//      dog named Biscuit"), the colour word standing with it
//      (black, brown, ginger …), the place or habitat wording
//      in or just after it (by the gate, in the stable, on
//      the porch, over the field …), the handler or keeper
//      word in its sentence (handler, farmer, veterinarian …),
//      the animal verb in lemma form ("barks" / "barked" →
//      "bark", "feeds" → "feed"), size, age, condition,
//      temperament, coat, and status modifiers standing next
//      to it ("hungry", "spotted", "wet", "stray"), the group
//      and explicit quantity written with it ("a flock of
//      birds", "two dogs"), and the detail named after a
//      colon, dash, parenthesis, or "of" when one is written,
//      kept as written ("black dog by the gate" in "ANIMAL:
//      black dog by the gate").
//   3. Placement and frequency — counts and shares by
//      category, label, species, breed, name, colour, place,
//      handler, verb, modifier, group, element type, form,
//      and casing; position by element, scene, page estimate,
//      and script third; gaps between mentions in elements,
//      scenes, and estimated pages; density per scene, page,
//      hundred elements, and hundred action words.
//   4. Scene coverage — every scene with its mention count,
//      distinct categories / species / colours / places /
//      verbs, declared-vs-prose split, and whether animal
//      language opens or closes the scene; the share of scenes
//      carrying any written animal cue and the longest run of
//      scenes carrying none.
//
// Descriptive only, throughout: a category is a surface shape
// of the words on the page, never a claim about what a cue
// does or whether it should be there. A script that names an
// animal in every paragraph and a script with no animal
// language at all are reported in the same neutral terms.
// Nothing here scores, grades, ranks, or advises, and no
// density, gap, or coverage figure is presented as a target.
//
// Pure functions, no deps beyond the Fountain element model
// and its pagination estimate. No mutation of the input
// script. Dialogue, lyrics, character, parenthetical,
// scene-heading, transition, note, boneyard, section, and
// synopsis elements are never scanned: animal words there are
// something a character says, a place a scene is set, a
// speaker's name, or text that does not print. Phrase
// matching strips inline [[notes]] and Fountain emphasis
// markers (they do not print); masking replaces them with
// spaces so match spans still index into the original text.
// The lexicon is a fixed surface list, exported so the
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

export interface ScreenplayAnimalDepthOptions {
  /** Characters kept in excerpts (default 120, clamped 20..400). */
  excerptChars?: number;
  /** Count bare animal references ("the animal", "a pet",
   *  "creatures") that name no specific animal, as the
   *  generic-animal category (default true). Turning this off
   *  reports only named animals, parts, signs, animal actions,
   *  and declared cues. */
  includeGenericAnimalMentions?: boolean;
  /** Count animal parts ("a wagging tail", "the horse's mane",
   *  "whiskers") as the animal-part category (default true).
   *  Turning this off reports only whole animals, signs,
   *  animal actions, and declared cues. */
  includeAnimalParts?: boolean;
  /** Count animal signs ("paw prints", "a nest", "droppings")
   *  as the animal-sign category (default true). */
  includeAnimalSigns?: boolean;
  /** Count animal actions ("barks", "meows", "wags its tail",
   *  "takes flight") as the animal-action category (default
   *  true). The verb is still recorded on a named animal
   *  ("the dog barks" keeps verb "bark" on the dog) either
   *  way. */
  includeAnimalActions?: boolean;
  /** Run length of consecutive scenes with no written animal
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
  includeGenericAnimalMentions: boolean;
  includeAnimalParts: boolean;
  includeAnimalSigns: boolean;
  includeAnimalActions: boolean;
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
  options: ScreenplayAnimalDepthOptions,
): ResolvedOptions {
  return {
    excerptChars: clampInt(options.excerptChars, 120, 20, 400),
    includeGenericAnimalMentions:
      options.includeGenericAnimalMentions !== false,
    includeAnimalParts: options.includeAnimalParts !== false,
    includeAnimalSigns: options.includeAnimalSigns !== false,
    includeAnimalActions: options.includeAnimalActions !== false,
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
export function screenplayAnimalExcerpt(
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

/** The element types scanned for animal language. Dialogue
 *  animal words are something a character says and are never
 *  scanned here; a scene heading naming an animal place is
 *  location wording and is never scanned either. */
export const SCREENPLAY_ANIMAL_SCANNED_TYPES: readonly
  ScreenplayElementType[] = ["action", "centered"];

export type ScreenplayAnimalScannedType = "action" | "centered";

// ---------------------------------------------------------------------------
// Animal taxonomy
// ---------------------------------------------------------------------------

/** Mention categories, in canonical report order. Declared cue
 *  wording first, then whole animals by the kind the page
 *  names — dogs, cats, horses and their kin, farm animals,
 *  birds, wild mammals, small mammals, aquatic animals,
 *  reptiles and amphibians, insects and arachnids, and
 *  mythical creatures — then the parts of an animal, the
 *  signs an animal leaves, the written acts and calls of an
 *  animal, and the generic animal reference. A mention has
 *  exactly one category — the longest phrase that matches —
 *  and carries label / species / breed / name / colour /
 *  place / handler / verb / group / quantity / detail as
 *  separate fields, so "two spotted dogs" is one dog mention
 *  with a quantity of two and a spotted modifier, not three
 *  mentions. An animal written with its action ("the dog
 *  barks") is two mentions, the animal named and the action
 *  written, because both are written and neither contains the
 *  other. */
export const SCREENPLAY_ANIMAL_CATEGORIES = [
  "animal-cue", "dog", "cat", "horse-equine", "farm-animal",
  "bird", "wild-mammal", "small-mammal", "aquatic",
  "reptile-amphibian", "insect-arachnid", "mythical-creature",
  "animal-part", "animal-sign", "animal-action",
  "generic-animal",
] as const;
export type ScreenplayAnimalCategory =
  (typeof SCREENPLAY_ANIMAL_CATEGORIES)[number];

export interface ScreenplayAnimalCategoryDef {
  category: ScreenplayAnimalCategory;
  label: string;
  description: string;
  /** Written forms read as this category, exported so the
   *  classification reproduces. */
  examples: readonly string[];
}

export const SCREENPLAY_ANIMAL_CATEGORY_DEFS:
  readonly ScreenplayAnimalCategoryDef[] = [
    { category: "animal-cue", label: "Animal cue / label",
      description: "\"ANIMAL: black dog\", \"PET: grey " +
        "rabbit\", a bare uppercase \"ANIMAL\".",
      examples: ["ANIMAL: black dog", "PET: grey rabbit",
        "ANIMAL"] },
    { category: "dog", label: "Dog",
      description: "\"a black dog\", \"the puppy\", \"a German " +
        "shepherd\", \"the service dog\".",
      examples: ["a black dog", "the puppy",
        "a German shepherd"] },
    { category: "cat", label: "Cat",
      description: "\"a stray cat\", \"the kitten\", \"a tabby " +
        "cat\", \"the barn cat\".",
      examples: ["a stray cat", "the kitten", "a tabby cat"] },
    { category: "horse-equine", label: "Horse / equine",
      description: "\"a brown horse\", \"the mare\", \"a pony\", " +
        "\"the donkey\", \"a mule\".",
      examples: ["a brown horse", "the mare", "a pony"] },
    { category: "farm-animal", label: "Farm animal",
      description: "\"a cow\", \"the pig\", \"a flock of sheep\", " +
        "\"the goat\", \"a hen\".",
      examples: ["a cow", "the pig", "a hen"] },
    { category: "bird", label: "Bird",
      description: "\"white birds\", \"an owl\", \"a crow\", " +
        "\"the eagle\", \"a duck\".",
      examples: ["white birds", "an owl", "a crow"] },
    { category: "wild-mammal", label: "Wild mammal",
      description: "\"a red fox\", \"the wolf\", \"a bear\", " +
        "\"the deer\", \"an elephant\".",
      examples: ["a red fox", "the wolf", "a bear"] },
    { category: "small-mammal", label: "Small mammal",
      description: "\"a grey rabbit\", \"the mouse\", \"a " +
        "squirrel\", \"the hedgehog\", \"a bat\".",
      examples: ["a grey rabbit", "the mouse", "a squirrel"] },
    { category: "aquatic", label: "Aquatic animal",
      description: "\"a silver fish\", \"the shark\", \"a whale\", " +
        "\"the octopus\", \"a crab\".",
      examples: ["a silver fish", "the shark", "a whale"] },
    { category: "reptile-amphibian", label: "Reptile / amphibian",
      description: "\"a snake\", \"the lizard\", \"a turtle\", " +
        "\"the frog\", \"a toad\".",
      examples: ["a snake", "the lizard", "a frog"] },
    { category: "insect-arachnid",
      label: "Insect / arachnid / invertebrate",
      description: "\"a bee\", \"the butterfly\", \"an ant\", " +
        "\"the spider\", \"a snail\".",
      examples: ["a bee", "the butterfly", "a spider"] },
    { category: "mythical-creature", label: "Mythical creature",
      description: "\"a dragon\", \"the unicorn\", \"a phoenix\", " +
        "\"the griffin\", \"a mermaid\".",
      examples: ["a dragon", "the unicorn", "a phoenix"] },
    { category: "animal-part", label: "Animal part",
      description: "\"a wagging tail\", \"the horse's mane\", " +
        "\"whiskers\", \"antlers\", \"a beak\".",
      examples: ["a wagging tail", "the horse's mane",
        "whiskers"] },
    { category: "animal-sign", label: "Animal sign",
      description: "\"paw prints\", \"hoofprints\", \"a nest\", " +
        "\"droppings\", \"a spider web\".",
      examples: ["paw prints", "a nest", "droppings"] },
    { category: "animal-action", label: "Animal action / call",
      description: "\"barks\", \"meows\", \"wags its tail\", " +
        "\"flaps its wings\", \"takes flight\".",
      examples: ["barks", "meows", "wags its tail"] },
    { category: "generic-animal", label: "Generic animal",
      description: "A bare animal reference naming no specific " +
        "animal: \"the animal\", \"a pet\", \"creatures\".",
      examples: ["the animal", "a pet", "creatures"] },
  ];

/** Cue labels a mention can be written under, in canonical
 *  form. A label is recorded only when the page writes one —
 *  a declared cue ("ANIMAL:", "PET:") or working wording for
 *  the animal itself ("service dog", "police horse") — never
 *  inferred from the animal named. */
export const SCREENPLAY_ANIMAL_LABELS = [
  "animal", "animals", "animal cue", "pet", "pets",
  "wildlife", "livestock", "working animal", "service animal",
  "service dog", "guide dog", "police dog", "guard dog",
  "search dog", "sheepdog", "farm dog", "barn cat",
  "house cat", "lap dog", "hero dog", "hero cat",
  "hero horse", "racehorse", "draft horse", "police horse",
  "carrier pigeon", "lab rat", "animal actor",
] as const;
export type ScreenplayAnimalLabel =
  (typeof SCREENPLAY_ANIMAL_LABELS)[number];

/** Colour wording read inside a mention or standing next to it
 *  ("a black dog", "the ginger cat", "painted white").
 *  Colour words only; pattern words ("spotted", "striped")
 *  and condition words ("wet", "muddy") are modifiers, and
 *  coat words that name a colour in the colour slot for
 *  animals (golden, chestnut, cream, silver) are colours
 *  here, because the page writes them there. */
export const SCREENPLAY_ANIMAL_COLOURS: readonly string[] = [
  "black", "white", "brown", "grey", "gray", "red", "orange",
  "yellow", "green", "blue", "pink", "purple", "cream",
  "beige", "tan", "golden", "gold", "silver", "charcoal",
  "ginger", "auburn", "chestnut", "russet", "sandy", "snowy",
  "jet-black", "pitch-black", "snow-white", "pale", "dark",
  "light",
];

const COLOUR_SET = new Set(SCREENPLAY_ANIMAL_COLOURS);

/** Place and habitat wording read in a mention or in the
 *  prepositional words just after it in the same clause ("a
 *  dog by the gate", "a horse in the stable", "a cat on the
 *  porch", "birds over the field"). The place is recorded in
 *  singular canonical form (trees to tree, woods to forest,
 *  a dog park to park). A bare place noun with no preposition
 *  does not attach, and a place that is itself the fenced
 *  compound ("dog park", "bird cage", "fish tank") names no
 *  animal. */
export const SCREENPLAY_ANIMAL_PLACES = [
  "gate", "fence", "yard", "garden", "porch", "roof", "tree",
  "branch", "nest", "burrow", "den", "cave", "barn", "stable",
  "kennel", "cage", "coop", "pen", "paddock", "corral",
  "pasture", "field", "meadow", "forest", "jungle", "desert",
  "mountain", "hill", "valley", "river", "stream", "lake",
  "pond", "ocean", "sea", "beach", "shore", "island", "park",
  "street", "road", "alley", "house", "home", "kitchen",
  "bedroom", "bathroom", "garage", "shed", "wall", "window",
  "room", "table", "counter", "stairs", "step",
  "door", "floor", "bed", "sofa", "chair", "lap", "arms",
  "aquarium", "tank", "zoo", "farm", "ranch", "enclosure",
  "habitat", "sky", "air", "water", "grass", "mud", "snow",
  "ice", "cliff", "ledge", "tunnel", "shelter",
] as const;
export type ScreenplayAnimalPlace =
  (typeof SCREENPLAY_ANIMAL_PLACES)[number];

const PLACE_CANONICAL: ReadonlyMap<string, ScreenplayAnimalPlace> =
  new Map<string, ScreenplayAnimalPlace>([
    ...SCREENPLAY_ANIMAL_PLACES.map(
      (place) => [place, place] as const),
    ["trees", "tree"], ["branches", "branch"],
    ["woods", "forest"], ["fields", "field"],
    ["dog park", "park"], ["bird cage", "cage"],
    ["fish tank", "tank"], ["horse stable", "stable"],
    ["animal shelter", "shelter"], ["waves", "water"],
    ["doorstep", "door"], ["windowsill", "window"],
  ]);

/** Handler and keeper wording read in the sentence a mention
 *  stands in ("the handler leads two dogs", "a farmer feeds
 *  the cow", "the veterinarian examines the cat"). The nearest
 *  handler word in the same sentence is recorded; a handler
 *  word inside the mention itself ("German shepherd") does
 *  not count, and a handler compound that names the person
 *  instead of the animal ("dog walker", "cat lady") is fenced
 *  out of the animal lexicon below. */
export const SCREENPLAY_ANIMAL_HANDLERS = [
  "owner", "handler", "trainer", "keeper", "wrangler",
  "farmer", "shepherd", "rancher", "veterinarian", "vet",
  "rider", "jockey", "groom", "breeder", "rescuer", "walker",
  "sitter", "hunter", "fisherman", "fisherwoman", "angler",
  "beekeeper", "falconer", "zookeeper",
] as const;
export type ScreenplayAnimalHandler =
  (typeof SCREENPLAY_ANIMAL_HANDLERS)[number];

const HANDLER_SET: ReadonlySet<string> =
  new Set(SCREENPLAY_ANIMAL_HANDLERS);

/** Size, age, condition, temperament, coat-pattern, and status
 *  words read as modifiers when they stand next to a mention
 *  ("a hungry horse", "two spotted dogs", "the cat, wet and
 *  muddy,"). */
export const SCREENPLAY_ANIMAL_MODIFIERS: readonly string[] = [
  "tiny", "small", "little", "large", "big", "huge", "massive",
  "young", "old", "elderly", "newborn", "baby", "adult",
  "hungry", "thirsty", "tired", "sleeping", "awake", "dead",
  "alive", "injured", "wounded", "sick", "healthy", "lame",
  "blind", "deaf", "pregnant", "nursing", "wet", "dry",
  "muddy", "dusty", "dirty", "clean", "shaggy", "fluffy",
  "sleek", "scruffy", "matted", "glossy", "spotted", "striped",
  "speckled", "patched", "tabby", "calico", "brindle",
  "long-haired", "short-haired", "curly-haired", "feathered",
  "furry", "scaly", "horned", "antlered", "winged", "wild",
  "tame", "feral", "stray", "domestic", "leashed", "unleashed",
  "caged", "chained", "collared", "muzzled", "saddled",
  "harnessed", "frightened", "scared", "calm", "gentle",
  "aggressive", "friendly", "shy", "playful", "lazy",
  "energetic", "one-eyed", "three-legged", "wagging",
  "barking", "meowing", "purring", "growling", "howling",
];

const MODIFIER_SET = new Set(SCREENPLAY_ANIMAL_MODIFIERS);

/** Collective group wording written with a mention ("a flock
 *  of birds", "a pack of wolves", "a herd of cattle"). The
 *  group is recorded on the animal named after its "of"; a
 *  group word with no animal named after it is not itself a
 *  mention. */
export const SCREENPLAY_ANIMAL_GROUPS = [
  "flock", "pack", "herd", "swarm", "school", "pride",
  "litter", "brood", "colony", "gaggle", "murder",
  "troop", "pod", "shoal", "hive", "nest", "den", "pair",
  "trio", "dozen",
] as const;
export type ScreenplayAnimalGroup =
  (typeof SCREENPLAY_ANIMAL_GROUPS)[number];

const GROUP_SET: ReadonlySet<string> =
  new Set(SCREENPLAY_ANIMAL_GROUPS);

/** Explicit quantity wording read before a mention ("two
 *  dogs", "a pair of horses", "a dozen bees", "3 cats"). A
 *  bare article ("a dog") names no explicit quantity and
 *  records none. */
export const SCREENPLAY_ANIMAL_QUANTITIES:
  Readonly<Record<string, number>> = {
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6,
    seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11,
    twelve: 12, dozen: 12, pair: 2, trio: 3, couple: 2,
  };

/** Animal and handling verbs by lemma, with the written forms
 *  read as each. A mention's verb is the lemma of the verb
 *  form inside its evidence ("barks" to "bark", "wags its
 *  tail" to "wag"), standing just before it across articles,
 *  possessives, colour, modifier, group, and quantity words
 *  ("feeds a hungry brown horse" to "feed" for the horse,
 *  "leads two spotted dogs" to "lead"), or standing just
 *  after it ("the cat sleeps" to "sleep", "birds fly" to
 *  "fly"). Label declarations ("ANIMAL:") carry none. Base
 *  forms are read before a mention only where the sentence
 *  shape is an imperative or infinitive ("Feed the dog",
 *  "to watch the horse"), never from the animal's own name,
 *  so "a fly" and "a seal" carry no verb from their names. */
export const SCREENPLAY_ANIMAL_VERBS: ReadonlyArray<{
  lemma: string;
  forms: readonly string[];
}> = [
  { lemma: "bark", forms: ["barks", "barked", "barking"] },
  { lemma: "meow", forms: ["meows", "meowed", "meowing"] },
  { lemma: "purr", forms: ["purrs", "purred", "purring"] },
  { lemma: "growl", forms: ["growls", "growled", "growling"] },
  { lemma: "howl", forms: ["howls", "howled", "howling"] },
  { lemma: "whine", forms: ["whines", "whined", "whining"] },
  { lemma: "whimper",
    forms: ["whimpers", "whimpered", "whimpering"] },
  { lemma: "yelp", forms: ["yelps", "yelped", "yelping"] },
  { lemma: "neigh", forms: ["neighs", "neighed", "neighing"] },
  { lemma: "whinny", forms: ["whinnies", "whinnied", "whinnying"] },
  { lemma: "bray", forms: ["brays", "brayed", "braying"] },
  { lemma: "moo", forms: ["moos", "mooed", "mooing"] },
  { lemma: "bleat", forms: ["bleats", "bleated", "bleating"] },
  { lemma: "oink", forms: ["oinks", "oinked", "oinking"] },
  { lemma: "grunt", forms: ["grunts", "grunted", "grunting"] },
  { lemma: "snort", forms: ["snorts", "snorted", "snorting"] },
  { lemma: "cluck", forms: ["clucks", "clucked", "clucking"] },
  { lemma: "crow", forms: ["crows", "crowed", "crowing"] },
  { lemma: "chirp", forms: ["chirps", "chirped", "chirping"] },
  { lemma: "tweet", forms: ["tweets", "tweeted", "tweeting"] },
  { lemma: "hoot", forms: ["hoots", "hooted", "hooting"] },
  { lemma: "croak", forms: ["croaks", "croaked", "croaking"] },
  { lemma: "hiss", forms: ["hisses", "hissed", "hissing"] },
  { lemma: "buzz", forms: ["buzzes", "buzzed", "buzzing"] },
  { lemma: "squeak", forms: ["squeaks", "squeaked", "squeaking"] },
  { lemma: "roar", forms: ["roars", "roared", "roaring"] },
  { lemma: "chitter",
    forms: ["chitters", "chittered", "chittering"] },
  { lemma: "pant", forms: ["pants", "panted", "panting"] },
  { lemma: "call", forms: ["calls", "called", "calling"] },
  { lemma: "cry", forms: ["cries", "cried", "crying"] },
  { lemma: "sing", forms: ["sings", "sang", "singing"] },
  { lemma: "wag", forms: ["wags", "wagged", "wagging"] },
  { lemma: "flap", forms: ["flaps", "flapped", "flapping"] },
  { lemma: "fly", forms: ["flies", "flew", "flying", "flown"] },
  { lemma: "soar", forms: ["soars", "soared", "soaring"] },
  { lemma: "swoop", forms: ["swoops", "swooped", "swooping"] },
  { lemma: "dive", forms: ["dives", "dived", "dove", "diving"] },
  { lemma: "swim", forms: ["swims", "swam", "swimming"] },
  { lemma: "slither",
    forms: ["slithers", "slithered", "slithering"] },
  { lemma: "crawl", forms: ["crawls", "crawled", "crawling"] },
  { lemma: "hop", forms: ["hops", "hopped", "hopping"] },
  { lemma: "leap", forms: ["leaps", "leaped", "leapt", "leaping"] },
  { lemma: "jump", forms: ["jumps", "jumped", "jumping"] },
  { lemma: "run", forms: ["runs", "ran", "running"] },
  { lemma: "gallop", forms: ["gallops", "galloped", "galloping"] },
  { lemma: "trot", forms: ["trots", "trotted", "trotting"] },
  { lemma: "canter", forms: ["canters", "cantered", "cantering"] },
  { lemma: "pounce", forms: ["pounces", "pounced", "pouncing"] },
  { lemma: "chase", forms: ["chases", "chased", "chasing"] },
  { lemma: "bite", forms: ["bites", "bit", "biting", "bitten"] },
  { lemma: "lick", forms: ["licks", "licked", "licking"] },
  { lemma: "scratch",
    forms: ["scratches", "scratched", "scratching"] },
  { lemma: "dig", forms: ["digs", "dug", "digging"] },
  { lemma: "shake", forms: ["shakes", "shook", "shaking"] },
  { lemma: "roll", forms: ["rolls", "rolled", "rolling"] },
  { lemma: "sit", forms: ["sits", "sat", "sitting"] },
  { lemma: "stand", forms: ["stands", "stood", "standing"] },
  { lemma: "lie", forms: ["lies", "lay", "lying"] },
  { lemma: "sleep", forms: ["sleeps", "slept", "sleeping"] },
  { lemma: "wake", forms: ["wakes", "woke", "waking"] },
  { lemma: "hide", forms: ["hides", "hid", "hiding"] },
  { lemma: "flee", forms: ["flees", "fled", "fleeing"] },
  { lemma: "attack", forms: ["attacks", "attacked", "attacking"] },
  { lemma: "stalk", forms: ["stalks", "stalked", "stalking"] },
  { lemma: "follow", forms: ["follows", "followed", "following"] },
  { lemma: "watch", forms: ["watches", "watched", "watching"] },
  { lemma: "stare", forms: ["stares", "stared", "staring"] },
  { lemma: "sniff", forms: ["sniffs", "sniffed", "sniffing"] },
  { lemma: "nuzzle", forms: ["nuzzles", "nuzzled", "nuzzling"] },
  { lemma: "groom", forms: ["grooms", "groomed", "grooming"] },
  { lemma: "preen", forms: ["preens", "preened", "preening"] },
  { lemma: "fetch", forms: ["fetches", "fetched", "fetching"] },
  { lemma: "herd", forms: ["herds", "herded", "herding"] },
  { lemma: "graze", forms: ["grazes", "grazed", "grazing"] },
  { lemma: "peck", forms: ["pecks", "pecked", "pecking"] },
  { lemma: "perch", forms: ["perches", "perched", "perching"] },
  { lemma: "climb", forms: ["climbs", "climbed", "climbing"] },
  { lemma: "circle", forms: ["circles", "circled", "circling"] },
  { lemma: "slip", forms: ["slips", "slipped", "slipping"] },
  { lemma: "mark", forms: ["marks", "marked", "marking"] },
  { lemma: "feed", forms: ["feeds", "fed", "feeding"] },
  { lemma: "lead", forms: ["leads", "led", "leading"] },
  { lemma: "ride", forms: ["rides", "rode", "riding"] },
  { lemma: "pet", forms: ["pets", "petted", "petting"] },
  { lemma: "stroke", forms: ["strokes", "stroked", "stroking"] },
  { lemma: "hold", forms: ["holds", "held", "holding"] },
  { lemma: "carry", forms: ["carries", "carried", "carrying"] },
  { lemma: "release",
    forms: ["releases", "released", "releasing"] },
  { lemma: "examine",
    forms: ["examines", "examined", "examining"] },
  { lemma: "burrow", forms: ["burrows", "burrowed", "burrowing"] },
  { lemma: "nest", forms: ["nests", "nested", "nesting"] },
  { lemma: "lay", forms: ["lays", "laid", "laying"] },
  { lemma: "hatch", forms: ["hatches", "hatched", "hatching"] },
  { lemma: "migrate",
    forms: ["migrates", "migrated", "migrating"] },
  { lemma: "hibernate",
    forms: ["hibernates", "hibernated", "hibernating"] },
  { lemma: "shed", forms: ["sheds", "shedding"] },
  { lemma: "spin", forms: ["spins", "spun", "spinning"] },
  { lemma: "play", forms: ["plays", "played", "playing"] },
];

const VERB_LEMMA_BY_FORM = new Map<string, string>();
const VERB_LEMMAS = new Set<string>();
for (const verbEntry of SCREENPLAY_ANIMAL_VERBS) {
  VERB_LEMMAS.add(verbEntry.lemma);
  for (const form of verbEntry.forms) {
    VERB_LEMMA_BY_FORM.set(form, verbEntry.lemma);
  }
}

// ---------------------------------------------------------------------------
// Phrase lexicon
// ---------------------------------------------------------------------------

export interface ScreenplayAnimalPhraseEntry {
  category: ScreenplayAnimalCategory;
  phrases: readonly string[];
  /** Cue or working label the phrase is written under
   *  ("animal", "pet", "service dog"), when it is a label. */
  label?: ScreenplayAnimalLabel;
  /** Canonical species the phrase names ("dog" for "puppy"
   *  and "German shepherd", "owl" for "barn owl"). */
  species?: string;
  /** Breed the phrase names, when it names one. */
  breed?: string;
  /** Canonical part the phrase names ("tail", "mane"). */
  part?: string;
  /** Canonical sign the phrase names ("paw prints", "nest"). */
  sign?: string;
  /** Verb lemma the phrase itself writes, when its words do
   *  not carry one ("takes flight" to "fly"). */
  verb?: string;
  /** Place wording built into the phrase. */
  place?: ScreenplayAnimalPlace;
  /** Modifiers built into the phrase ("stray dog"). */
  modifiers?: readonly string[];
  /** Match only when the evidence is written in uppercase
   *  (the bare label "ANIMAL"). */
  uppercaseOnly?: boolean;
  /** Words that, written immediately after the phrase, fence
   *  the match out ("dog" before "park", "collar", or "walker"
   *  names a place, a prop, or a person; "chicken" before
   *  "sandwich" is food; "bear" before "market" is finance). */
  notFollowedBy?: readonly string[];
  /** Words that, written immediately before the phrase, fence
   *  the match out ("she ducks" is the verb, "a toy dog" and
   *  "a stuffed bear" are not animals, "a hot dog" is food). */
  notPrecededBy?: readonly string[];
}

/** Person, place, prop, and event words an animal noun stands
 *  before as a compound naming a person, place, object, or
 *  event rather than the animal ("dog walker", "dog park",
 *  "cat collar", "bird cage", "horse trailer", "dog show").
 *  Applied to every whole-animal and generic phrase; a longer
 *  sign phrase ("bird nest", "spider web") still wins over
 *  the animal noun inside it. */
const COMPOUND_FOLLOWERS = [
  "owner", "owners", "handler", "handlers", "trainer",
  "trainers", "walker", "walkers", "sitter", "sitters",
  "groomer", "breeder", "doctor", "veterinarian", "vet",
  "whisperer", "lover", "lady", "man", "woman", "boy", "girl",
  "person", "people", "expert", "specialist", "watcher",
  "watchers", "catcher", "control", "house", "park", "cage",
  "carrier", "crate", "leash", "collar", "harness", "saddle",
  "blanket", "bed", "bowl", "food", "treat", "treats", "toy",
  "toys", "statue", "figurine", "costume", "mask", "tattoo",
  "poster", "picture", "photograph", "photo", "drawing",
  "logo", "mascot", "door", "flap", "feeder", "bath", "tank",
  "trailer", "stable", "barn", "coop", "pen", "hive", "hill",
  "web", "nest", "farm", "cafe", "sanctuary", "shelter",
  "hospital", "clinic", "store", "shop", "market", "show",
  "fence", "gate", "tree", "whistle", "call", "calls",
] as const;

const WHOLE_ANIMAL_CATEGORIES: ReadonlySet<ScreenplayAnimalCategory> =
  new Set([
    "dog", "cat", "horse-equine", "farm-animal", "bird",
    "wild-mammal", "small-mammal", "aquatic",
    "reptile-amphibian", "insect-arachnid", "mythical-creature",
    "generic-animal",
  ]);

function entry(
  category: ScreenplayAnimalCategory,
  phrases: readonly string[],
  extra: Partial<ScreenplayAnimalPhraseEntry> = {},
): ScreenplayAnimalPhraseEntry {
  const followers = WHOLE_ANIMAL_CATEGORIES.has(category)
    ? [...COMPOUND_FOLLOWERS, ...(extra.notFollowedBy ?? [])]
    : extra.notFollowedBy;
  return { category, phrases, ...extra, notFollowedBy: followers };
}

function speciesEntry(
  category: ScreenplayAnimalCategory,
  species: string,
  phrases: readonly string[],
  extra: Partial<ScreenplayAnimalPhraseEntry> = {},
): ScreenplayAnimalPhraseEntry {
  return entry(category, phrases, { species, ...extra });
}

/** Pronouns an animal verb takes as its object; a bare animal
 *  noun before one of these is the verb ("dog him", "bug
 *  her", "badger them"). */
const VERB_OBJECTS = [
  "him", "her", "them", "me", "us", "you", "it",
] as const;

/** Words before a bare noun that make it the verb ("to duck",
 *  "she bears", "will fish"). */
const VERB_PRECEDERS = [
  "to", "will", "would", "can", "could", "shall", "should",
  "must", "please", "he", "she", "they", "we", "you", "i", "it",
] as const;

/** Words before an animal noun that make it a toy, model, or
 *  representation of an animal rather than an animal ("a toy
 *  dog", "a stuffed bear", "a paper crane", "a rubber duck",
 *  "a chocolate bunny"). The classifier also reads these
 *  across colour and modifier words ("a stuffed black bear")
 *  and reads representation wording ("a statue of a lion",
 *  "a painting of a horse"). */
const TOY_PRECEDERS = [
  "toy", "stuffed", "plush", "model", "paper", "origami",
  "cardboard", "wooden", "miniature", "rubber", "inflatable",
  "chocolate", "marzipan", "ceramic", "porcelain", "plastic",
  "rocking", "trojan",
] as const;

/** Cooking words before a food animal that make it a meal
 *  ("roast chicken", "fried fish", "grilled salmon"). */
const COOKING_PRECEDERS = [
  "fried", "roast", "roasted", "grilled", "baked", "smoked",
  "canned", "poached", "steamed", "barbecued",
] as const;

const FOOD_SPECIES: ReadonlySet<string> = new Set([
  "chicken", "turkey", "duck", "goose", "fish", "tuna",
  "salmon", "trout", "shrimp", "crab", "lobster", "lamb",
  "pig", "cow",
]);

/** The fixed surface lexicon, exported so the classification
 *  reproduces. Longer phrases win over overlapping shorter
 *  ones, so "German shepherd" counts once as a dog carrying
 *  its breed, "service dog" once as a dog carrying its label,
 *  "sea lion" once as aquatic rather than a lion, "paw
 *  prints" once as a sign rather than a part, and "wags its
 *  tail" once as an animal action rather than a part.
 *  Ambiguous bare words are fenced: "animal" counts as a cue
 *  only with its colon or in uppercase and otherwise as the
 *  generic reference, a "dog" before "park", "collar",
 *  "leash", "walker", or "show" names a place, prop, person,
 *  or event, a "toy dog", "stuffed bear", "paper crane", and
 *  "statue of a lion" are not animals, a "hot dog", "chicken
 *  sandwich", "roast chicken", and "fish and chips" are food,
 *  "she ducks", "to bear witness", "they fish", and "bug
 *  him" are verbs, a bare "kid", "calf" before "muscle",
 *  "bat" after "baseball", "mouse" after "computer", "seal"
 *  before "envelope", and "crane" after "tower" name nothing
 *  here, a "cat burglar", "dog days", "bear market", "loan
 *  shark", "snake oil", and "rat race" are compounds naming
 *  people, times, and things, and a hyphenated compound
 *  ("scaredy-cat", "horse-drawn", "dog-friendly") never
 *  matches the animal word inside it. Places an animal stands
 *  ("barn", "stable", "kennel", "nest", "burrow") are place
 *  wording for the animal standing there, not a second
 *  mention, except where the sign itself is written ("a
 *  nest", "paw prints"). The lexicon reads the words on the
 *  page, not the intent behind them, so an idiom that uses a
 *  lexicon phrase in a literal-looking shape ("a black sheep
 *  grazes", "the elephant in the room") is counted as
 *  written. */
export const SCREENPLAY_ANIMAL_PHRASES:
  readonly ScreenplayAnimalPhraseEntry[] = [
    // -- Declared cue wording ------------------------------------------------
    entry("animal-cue", ["animal cue:", "animal cue"],
      { label: "animal cue" }),
    entry("animal-cue", ["animals:"], { label: "animals" }),
    entry("animal-cue", ["animal:"], { label: "animal" }),
    entry("animal-cue", ["pets:"], { label: "pets" }),
    entry("animal-cue", ["pet:"], { label: "pet" }),
    entry("animal-cue", ["wildlife:"], { label: "wildlife" }),
    entry("animal-cue", ["livestock:"], { label: "livestock" }),
    entry("animal-cue", ["working animal:"],
      { label: "working animal" }),
    entry("animal-cue", ["service animal:"],
      { label: "service animal" }),
    entry("animal-cue", ["animal", "animals"],
      { label: "animal", uppercaseOnly: true,
        notFollowedBy: ["department", "coordinator", "wrangler",
          "handler", "trainer"] }),

    // -- Dogs ------------------------------------------------------------------
    speciesEntry("dog", "dog", [
      "german shepherd", "german shepherds", "border collie",
      "border collies", "golden retriever", "golden retrievers",
      "labrador retriever", "labrador", "labradors", "poodle",
      "poodles", "bulldog", "bulldogs", "beagle", "beagles",
      "dachshund", "dachshunds", "corgi", "corgis", "husky",
      "huskies", "rottweiler", "doberman", "boxer dog",
      "great dane", "saint bernard", "chihuahua", "pug", "pugs",
      "spaniel", "spaniels", "terrier", "terriers", "dalmatian",
      "dalmatians", "greyhound", "greyhounds", "whippet",
      "collie", "collies", "sheepdog", "sheepdogs",
    ], { breed: "named breed" }),
    speciesEntry("dog", "dog", ["service dog", "service dogs"],
      { label: "service dog" }),
    speciesEntry("dog", "dog", ["guide dog", "guide dogs"],
      { label: "guide dog" }),
    speciesEntry("dog", "dog",
      ["police dog", "police dogs", "k-9 dog", "k-9"],
      { label: "police dog" }),
    speciesEntry("dog", "dog", ["guard dog", "guard dogs"],
      { label: "guard dog" }),
    speciesEntry("dog", "dog",
      ["search dog", "search-and-rescue dog", "rescue dog"],
      { label: "search dog" }),
    speciesEntry("dog", "dog", ["farm dog", "farm dogs"],
      { label: "farm dog" }),
    speciesEntry("dog", "dog", ["lap dog", "lap dogs"],
      { label: "lap dog" }),
    speciesEntry("dog", "dog", ["hero dog", "hero dogs"],
      { label: "hero dog" }),
    speciesEntry("dog", "dog", ["stray dog", "stray dogs"],
      { modifiers: ["stray"] }),
    speciesEntry("dog", "dog", [
      "dog", "dogs", "puppy", "puppies", "pup", "pups", "hound",
      "hounds", "mutt", "mutts", "mongrel", "mongrels",
    ], { notPrecededBy: [...TOY_PRECEDERS, "hot", "corn"],
      notFollowedBy: ["days", "day", "tag", "tags", "tired",
        "whistle", "pound", "kennel", "run", "walker", "sitter",
        ...VERB_OBJECTS] }),

    // -- Cats --------------------------------------------------------------------
    speciesEntry("cat", "cat", [
      "siamese cat", "persian cat", "maine coon", "tabby cat",
      "calico cat", "tortoiseshell cat", "bengal cat",
      "sphynx cat",
    ], { breed: "named breed" }),
    speciesEntry("cat", "cat", ["barn cat", "barn cats"],
      { label: "barn cat" }),
    speciesEntry("cat", "cat", ["house cat", "house cats"],
      { label: "house cat" }),
    speciesEntry("cat", "cat", ["hero cat", "hero cats"],
      { label: "hero cat" }),
    speciesEntry("cat", "cat", ["stray cat", "stray cats"],
      { modifiers: ["stray"] }),
    speciesEntry("cat", "cat", [
      "cat", "cats", "kitten", "kittens", "kitty", "kitties",
      "tomcat", "tomcats",
    ], { notPrecededBy: TOY_PRECEDERS,
      notFollowedBy: ["burglar", "nap", "lady", "call", "calling",
        "flap", "carrier", "tree", "scratch", "fever"] }),

    // -- Horses and equines ---------------------------------------------------------
    speciesEntry("horse-equine", "horse", [
      "arabian horse", "clydesdale", "thoroughbred",
      "thoroughbreds", "mustang", "mustangs", "appaloosa",
      "quarter horse",
    ], { breed: "named breed" }),
    speciesEntry("horse-equine", "horse",
      ["racehorse", "racehorses"], { label: "racehorse" }),
    speciesEntry("horse-equine", "horse",
      ["draft horse", "draught horse"], { label: "draft horse" }),
    speciesEntry("horse-equine", "horse",
      ["police horse", "police horses"], { label: "police horse" }),
    speciesEntry("horse-equine", "horse", ["hero horse"],
      { label: "hero horse" }),
    speciesEntry("horse-equine", "horse", [
      "horse", "horses", "mare", "mares", "stallion",
      "stallions", "gelding", "foal", "foals", "colt", "colts",
      "filly", "fillies",
    ], { notPrecededBy: [...TOY_PRECEDERS, "trojan"],
      notFollowedBy: ["drawn", "carriage", "cart", "trailer",
        "stable", "barn", "laugh", "sense", "doctor", "trading",
        "power", "shoe", "shoes", "radish", "chestnut"] }),
    speciesEntry("horse-equine", "pony", ["pony", "ponies"],
      { notPrecededBy: TOY_PRECEDERS,
        notFollowedBy: ["tail", "express"] }),
    speciesEntry("horse-equine", "donkey", ["donkey", "donkeys"],
      { notPrecededBy: TOY_PRECEDERS }),
    speciesEntry("horse-equine", "mule", ["mule", "mules"],
      { notPrecededBy: [...TOY_PRECEDERS, "drug"] }),

    // -- Farm animals ------------------------------------------------------------------
    speciesEntry("farm-animal", "cow", [
      "cow", "cows", "bull", "bulls", "calf", "calves", "cattle",
      "ox", "oxen", "heifer", "heifers", "holstein",
      "longhorn", "longhorns",
    ], { notPrecededBy: TOY_PRECEDERS,
      notFollowedBy: ["muscle", "cramp", "cramps", "pasture",
        "bell", "town", "boy", "girl"] }),
    speciesEntry("farm-animal", "pig", [
      "pig", "pigs", "hog", "hogs", "sow", "sows", "piglet",
      "piglets", "boar", "boars",
    ], { notPrecededBy: TOY_PRECEDERS,
      notFollowedBy: ["pen", "latin", "out", "sty"] }),
    speciesEntry("farm-animal", "sheep", [
      "sheep", "lamb", "lambs", "ram", "rams", "ewe", "ewes",
    ], { notPrecededBy: TOY_PRECEDERS,
      notFollowedBy: ["chops", "roast", "dog", "herd"] }),
    speciesEntry("farm-animal", "goat", [
      "goat", "goats", "billy goat", "nanny goat", "baby goat",
      "goat kid",
    ], { notPrecededBy: TOY_PRECEDERS }),
    speciesEntry("farm-animal", "chicken", [
      "chicken", "chickens", "hen", "hens", "rooster",
      "roosters", "chick", "chicks", "baby chick",
    ], { notPrecededBy: [...TOY_PRECEDERS, ...COOKING_PRECEDERS],
      notFollowedBy: ["sandwich", "soup", "wings", "wing",
        "nuggets", "coop", "feed", "scratch", "out", "party",
        "night", "wire"] }),
    speciesEntry("farm-animal", "turkey", ["turkey", "turkeys"],
      { notPrecededBy: [...TOY_PRECEDERS, ...COOKING_PRECEDERS],
        notFollowedBy: ["sandwich", "shoot", "dinner"] }),
    speciesEntry("farm-animal", "alpaca", ["alpaca", "alpacas",
      "llama", "llamas"], { notPrecededBy: TOY_PRECEDERS }),

    // -- Birds ----------------------------------------------------------------------------
    speciesEntry("bird", "bird", [
      "bird", "birds", "bird of prey", "birds of prey",
      "songbird", "songbirds", "hummingbird", "hummingbirds",
    ], { notPrecededBy: TOY_PRECEDERS,
      notFollowedBy: ["house", "cage", "feeder", "bath", "brain",
        "watcher", "watching", "call", "flu", "seed"] }),
    speciesEntry("bird", "owl", [
      "owl", "owls", "barn owl", "snowy owl", "screech owl",
      "owlet", "owlets",
    ], { notPrecededBy: TOY_PRECEDERS }),
    speciesEntry("bird", "crow", ["a crow", "the crow", "crows",
      "raven", "ravens", "jackdaw", "magpie", "magpies"],
      { notPrecededBy: [...TOY_PRECEDERS, ...VERB_PRECEDERS] }),
    speciesEntry("bird", "eagle", [
      "eagle", "eagles", "bald eagle", "hawk", "hawks",
      "falcon", "falcons", "osprey", "vulture", "vultures",
      "condor", "kite bird",
    ], { notPrecededBy: TOY_PRECEDERS }),
    speciesEntry("bird", "duck", [
      "duck", "ducks", "duckling", "ducklings", "mallard",
      "mallards",
    ], { notPrecededBy: [...TOY_PRECEDERS, ...VERB_PRECEDERS],
      notFollowedBy: ["tape", "face", "pond"] }),
    speciesEntry("bird", "goose", [
      "goose", "geese", "gosling", "goslings", "swan", "swans",
      "cygnet",
    ], { notPrecededBy: [...TOY_PRECEDERS, ...COOKING_PRECEDERS],
      notFollowedBy: ["bumps", "chase", "step"] }),
    speciesEntry("bird", "pigeon", [
      "pigeon", "pigeons", "dove", "doves",
    ], { notPrecededBy: TOY_PRECEDERS }),
    speciesEntry("bird", "carrier pigeon", ["carrier pigeon"],
      { label: "carrier pigeon", species: "pigeon" }),
    speciesEntry("bird", "parrot", [
      "parrot", "parrots", "budgie", "budgerigar", "cockatoo",
      "macaw", "canary", "canaries", "finch", "finches",
      "sparrow", "sparrows", "robin", "robins", "wren", "wrens",
      "starling", "starlings", "blackbird", "blackbirds",
      "bluebird", "cardinal bird", "woodpecker", "woodpeckers",
      "kingfisher", "heron", "herons", "stork", "storks",
      "crane bird", "flamingo", "flamingos", "penguin",
      "penguins", "ostrich", "ostriches", "peacock", "peacocks",
      "peahen", "seagull", "seagulls", "gull", "gulls",
      "pelican", "pelicans", "puffin", "puffins", "swallow",
      "swallows", "swift bird", "lark", "larks", "nightingale",
      "cuckoo", "cuckoos",
    ], { notPrecededBy: TOY_PRECEDERS }),
    speciesEntry("bird", "crane", ["a crane", "the crane",
      "cranes"], { notPrecededBy: [...TOY_PRECEDERS,
        "tower", "construction", "overhead", "mobile"],
      notFollowedBy: ["neck", "operator"] }),

    // -- Wild mammals ------------------------------------------------------------------------
    speciesEntry("wild-mammal", "wolf", [
      "wolf", "wolves", "wolf pup", "coyote", "coyotes",
      "jackal", "jackals",
    ], { notPrecededBy: TOY_PRECEDERS,
      notFollowedBy: ["whistle", "pack", "down"] }),
    speciesEntry("wild-mammal", "fox", ["fox cub", "fox",
      "foxes", "vixen"],
      { notPrecededBy: TOY_PRECEDERS }),
    speciesEntry("wild-mammal", "bear", [
      "bear", "bears", "polar bear", "grizzly bear",
      "black bear", "brown bear", "panda", "pandas",
      "koala", "koalas", "bear cub",
    ], { notPrecededBy: [...TOY_PRECEDERS, ...VERB_PRECEDERS],
      notFollowedBy: ["market", "witness", "hug", "trap",
        "cave"] }),
    speciesEntry("wild-mammal", "deer", [
      "deer", "stag", "stags", "doe", "fawn", "fawns",
      "moose", "elk", "reindeer", "caribou", "antelope",
      "gazelle", "gazelles",
    ], { notPrecededBy: TOY_PRECEDERS,
      notFollowedBy: ["park", "party", "hunter"] }),
    speciesEntry("wild-mammal", "lion", [
      "lion", "lions", "lioness", "lionesses", "lion cub",
      "tiger", "tigers", "leopard", "leopards", "cheetah",
      "cheetahs", "jaguar", "jaguars", "panther", "panthers",
      "lynx", "bobcat", "bobcats", "cougar", "cougars",
      "hyena", "hyenas",
    ], { notPrecededBy: TOY_PRECEDERS }),
    speciesEntry("wild-mammal", "elephant", [
      "elephant calf", "elephant", "elephants", "giraffe calf",
      "giraffe", "giraffes", "zebra",
      "zebras", "hippopotamus", "hippo", "hippos",
      "rhinoceros", "rhino", "rhinos", "buffalo", "bison",
      "warthog", "warthogs", "camel", "camels",
    ], { notPrecededBy: TOY_PRECEDERS }),
    speciesEntry("wild-mammal", "monkey", [
      "monkey", "monkeys", "ape", "apes", "gorilla", "gorillas",
      "chimpanzee", "chimpanzees", "chimp", "chimps",
      "orangutan", "baboon", "baboons", "lemur", "lemurs",
    ], { notPrecededBy: TOY_PRECEDERS,
      notFollowedBy: ["business", "bars", "around", "wrench"] }),
    speciesEntry("wild-mammal", "kangaroo", [
      "kangaroo", "kangaroos", "joey", "wallaby", "wombat",
      "platypus", "armadillo", "sloth", "sloths", "anteater",
      "porcupine", "porcupines", "skunk", "skunks", "raccoon",
      "raccoons", "opossum", "possum", "badger", "badgers",
      "otter", "otters", "beaver", "beavers", "mink", "weasel",
      "weasels", "ferret", "ferrets",
    ], { notPrecededBy: TOY_PRECEDERS,
      notFollowedBy: [...VERB_OBJECTS, "out"] }),

    // -- Small mammals ---------------------------------------------------------------------------
    speciesEntry("small-mammal", "rabbit", [
      "rabbit", "rabbits", "bunny", "bunnies", "hare", "hares",
    ], { notPrecededBy: TOY_PRECEDERS,
      notFollowedBy: ["hole", "ears", "hutch"] }),
    speciesEntry("small-mammal", "mouse", [
      "mouse", "mice", "house mouse", "field mouse", "rat",
      "rats", "hamster", "hamsters", "gerbil", "guinea pig",
      "guinea pigs",
    ], { notPrecededBy: [...TOY_PRECEDERS, "computer", "lab"],
      notFollowedBy: ["pad", "click", "cursor", "trap", "race",
        "out"] }),
    speciesEntry("small-mammal", "rat", ["lab rat", "lab rats"],
      { label: "lab rat" }),
    speciesEntry("small-mammal", "squirrel", [
      "squirrel", "squirrels", "chipmunk", "chipmunks",
      "hedgehog", "hedgehogs", "mole", "moles", "shrew",
      "shrews", "vole", "voles",
    ], { notPrecededBy: TOY_PRECEDERS,
      notFollowedBy: ["away", "hill"] }),
    speciesEntry("small-mammal", "bat", [
      "a bat", "the bat", "bats", "vampire bat", "fruit bat",
    ], { notPrecededBy: [...TOY_PRECEDERS, "baseball"],
      notFollowedBy: ["swing", "cave"] }),

    // -- Aquatic animals ------------------------------------------------------------------------------
    speciesEntry("aquatic", "fish", [
      "fish", "goldfish", "tropical fish", "catfish", "dogfish",
      "angelfish", "clownfish", "pufferfish", "swordfish",
      "jellyfish", "starfish", "seahorse", "seahorses",
      "herring", "sardine", "sardines", "anchovy", "anchovies",
      "cod", "haddock", "perch fish", "pike fish", "carp",
      "koi", "guppy", "guppies",
    ], { notPrecededBy: [...TOY_PRECEDERS, ...VERB_PRECEDERS,
        ...COOKING_PRECEDERS],
      notFollowedBy: ["tank", "bowl", "story", "tale",
        "market", "pond", "food", "hook"] }),
    speciesEntry("aquatic", "salmon", [
      "salmon", "trout", "tuna", "bass fish", "mackerel",
    ], { notPrecededBy: [...TOY_PRECEDERS, ...COOKING_PRECEDERS],
      notFollowedBy: ["sandwich", "steak", "fillet"] }),
    speciesEntry("aquatic", "shark", [
      "shark", "sharks", "great white shark", "hammerhead shark",
    ], { notPrecededBy: [...TOY_PRECEDERS, "loan"] }),
    speciesEntry("aquatic", "whale", [
      "whale calf", "whale", "whales", "dolphin calf",
      "dolphin", "dolphins", "orca", "orcas",
      "narwhal", "beluga whale",
    ], { notPrecededBy: TOY_PRECEDERS }),
    speciesEntry("aquatic", "seal", [
      "seal pup", "a seal", "the seal", "seals", "sea lion",
      "sea lions",
      "walrus", "walruses", "manatee", "manatees",
    ], { notPrecededBy: [...TOY_PRECEDERS, ...VERB_PRECEDERS],
      notFollowedBy: ["envelope", "the", "a", "of", "approval"] }),
    speciesEntry("aquatic", "octopus", [
      "octopus", "octopuses", "squid", "squids", "cuttlefish",
      "crab", "crabs", "lobster", "lobsters", "shrimp", "prawn",
      "prawns", "oyster", "oysters", "clam", "clams", "mussel",
      "mussels",
    ], { notPrecededBy: [...TOY_PRECEDERS, ...COOKING_PRECEDERS],
      notFollowedBy: ["cakes", "cake", "cocktail", "bisque"] }),
    speciesEntry("aquatic", "sea turtle", [
      "sea turtle", "sea turtles",
    ], { notPrecededBy: TOY_PRECEDERS }),

    // -- Reptiles and amphibians -------------------------------------------------------------------------
    speciesEntry("reptile-amphibian", "snake", [
      "snake", "snakes", "python", "pythons", "cobra", "cobras",
      "viper", "vipers", "rattlesnake", "rattlesnakes",
      "boa constrictor", "adder", "adders",
    ], { notPrecededBy: [...TOY_PRECEDERS, ...VERB_PRECEDERS],
      notFollowedBy: ["oil", "charmer", "through", "pit"] }),
    speciesEntry("reptile-amphibian", "lizard", [
      "lizard", "lizards", "gecko", "geckos", "chameleon",
      "chameleons", "iguana", "iguanas", "alligator",
      "alligators", "crocodile", "crocodiles", "turtle",
      "turtles", "tortoise", "tortoises",
    ], { notPrecededBy: TOY_PRECEDERS,
      notFollowedBy: ["neck", "shell"] }),
    speciesEntry("reptile-amphibian", "frog", [
      "frog", "frogs", "toad", "toads", "tadpole", "tadpoles",
      "salamander", "salamanders", "newt", "newts",
    ], { notPrecededBy: TOY_PRECEDERS,
      notFollowedBy: ["pond", "prince"] }),

    // -- Insects, arachnids, and other invertebrates --------------------------------------------------------
    speciesEntry("insect-arachnid", "bee", [
      "bee", "bees", "honeybee", "honeybees", "bumblebee",
      "bumblebees", "wasp", "wasps", "hornet", "hornets",
    ], { notPrecededBy: TOY_PRECEDERS,
      notFollowedBy: ["hive", "keeper", "sting", "line"] }),
    speciesEntry("insect-arachnid", "butterfly", [
      "butterfly", "butterflies", "moth", "moths",
      "caterpillar", "caterpillars",
    ], { notPrecededBy: [...TOY_PRECEDERS, "social"],
      notFollowedBy: ["effect", "net", "kiss"] }),
    speciesEntry("insect-arachnid", "ant", [
      "ant", "ants", "beetle", "beetles", "ladybug", "ladybugs",
      "ladybird", "grasshopper", "grasshoppers", "cricket",
      "crickets", "cicada", "cicadas", "dragonfly",
      "dragonflies", "firefly", "fireflies", "mosquito",
      "mosquitoes", "gnat", "gnats", "flea", "fleas", "tick",
      "ticks", "louse", "lice", "cockroach", "cockroaches",
      "termite", "termites", "earwig", "mantis", "centipede",
      "millipede",
    ], { notPrecededBy: TOY_PRECEDERS,
      notFollowedBy: ["hill", "farm", "bite", "collar"] }),
    speciesEntry("insect-arachnid", "spider", [
      "spider", "spiders", "tarantula", "tarantulas",
      "scorpion", "scorpions",
    ], { notPrecededBy: TOY_PRECEDERS,
      notFollowedBy: ["web", "bite", "man"] }),
    speciesEntry("insect-arachnid", "fly", [
      "a fly", "the fly", "housefly", "houseflies", "fruit fly",
      "fruit flies",
    ], { notPrecededBy: [...TOY_PRECEDERS, ...VERB_PRECEDERS],
      notFollowedBy: ["swatter", "paper", "trap"] }),
    speciesEntry("insect-arachnid", "worm", [
      "worm", "worms", "earthworm", "earthworms", "snail",
      "snails", "slug", "slugs", "leech", "leeches",
    ], { notPrecededBy: [...TOY_PRECEDERS, ...VERB_PRECEDERS],
      notFollowedBy: ["hole", "mail", "pace"] }),
    speciesEntry("insect-arachnid", "bug", [
      "a bug", "the bug", "bugs",
    ], { notPrecededBy: [...TOY_PRECEDERS, "software",
        "computer", "listening"],
      notFollowedBy: [...VERB_OBJECTS, "spray", "bite"] }),

    // -- Mythical creatures -------------------------------------------------------------------------------------
    speciesEntry("mythical-creature", "dragon", [
      "dragon", "dragons", "unicorn", "unicorns", "phoenix",
      "griffin", "griffins", "centaur", "centaurs", "mermaid",
      "mermaids", "werewolf", "werewolves", "kraken",
      "minotaur", "pegasus", "sphinx", "basilisk", "hydra",
      "chimera", "fairy", "fairies", "goblin", "goblins",
      "troll", "trolls", "ogre", "ogres",
    ], { notPrecededBy: TOY_PRECEDERS,
      notFollowedBy: ["fruit", "fly", "tale", "dust"] }),

    // -- Animal parts ------------------------------------------------------------------------------------------------
    entry("animal-part", [
      "wagging tail", "dog's tail", "cat's tail", "horse's tail",
      "long tail", "bushy tail", "curled tail",
    ], { part: "tail" }),
    entry("animal-part", ["tail", "tails"],
      { part: "tail",
        notPrecededBy: ["pony", "shirt", "coat", "comet"],
        notFollowedBy: ["light", "lights", "gate", "end",
          "spin", "coat"] }),
    entry("animal-part", [
      "horse's mane", "lion's mane", "flowing mane", "mane",
      "manes",
    ], { part: "mane" }),
    entry("animal-part", [
      "dog's paw", "cat's paw", "bear's paw", "muddy paw",
      "paw", "paws",
    ], { part: "paw",
      notFollowedBy: ["prints", "print"] }),
    entry("animal-part", [
      "cat's whiskers", "dog's whiskers", "whiskers",
      "whisker", "antlers", "antler", "curved horns",
      "bull horns", "hoof", "hooves", "beak", "beaks", "talons",
      "talon", "claws", "claw", "fangs", "fang", "tusks", "tusk",
      "feathers", "feather", "bird wings", "spread wings",
      "fins", "fin", "fish scales", "turtle shell",
      "seashell", "seashells", "thick fur", "soft fur", "fur",
      "pelt", "animal hide", "deer hide", "snout", "muzzle",
      "floppy ears", "pointed ears", "long ears", "wet nose",
      "cold nose", "elephant trunk", "tentacles", "tentacle",
      "stinger", "antennae",
    ], { part: "named part",
      notFollowedBy: ["coat", "boa", "cap", "casing", "casings",
        "of", "room"] }),

    // -- Animal signs ----------------------------------------------------------------------------------------------------
    entry("animal-sign", [
      "paw prints", "paw print", "pawprints", "pawprint",
      "hoofprints", "hoofprint", "hoof prints", "animal tracks",
      "claw marks", "scratch marks", "bite marks",
    ], { sign: "tracks" }),
    entry("animal-sign", [
      "bird nest", "bird's nest", "empty nest", "a nest",
      "the nest", "nests", "spider web", "spiderweb", "cobweb",
      "cobwebs", "bee hive", "beehive", "ant hill", "anthill",
      "rabbit hole", "rabbit burrow", "fox den", "wolf den",
      "bear den", "animal burrow", "droppings", "animal droppings",
      "bird droppings", "shed skin", "snakeskin", "egg shell",
      "eggshell", "eggshells", "bird eggs", "nest of eggs",
      "feather on the ground",
    ], { sign: "named sign" }),

    // -- Animal actions and calls ---------------------------------------------------------------------------------------------
    entry("animal-action", [
      "wags its tail", "wagging its tail", "tail wags",
      "flaps its wings", "flapping its wings", "spreads its wings",
      "takes flight", "took flight", "taking flight",
      "plays dead", "playing dead", "rolls over", "rolled over",
      "chases its tail", "chasing its tail", "licks its paw",
      "licking its paw", "scratches at the door",
      "scratching at the door", "fetches the stick",
      "fetches the ball", "herds the sheep", "stalks its prey",
      "spins a web", "spinning a web", "lays eggs",
      "laying eggs", "sheds its skin", "shedding its skin",
      "shakes off the water", "shaking off the water",
      "bares its teeth", "baring its teeth", "raises its hackles",
      "ears flatten", "ears perk", "tail thumps",
    ], { verb: "act" }),
    entry("animal-action", [
      "barks", "barked", "barking", "meows", "meowed", "meowing",
      "purrs", "purred", "purring", "growls", "growled",
      "growling", "howls", "howled", "howling", "whines",
      "whined", "whining", "whimpers", "whimpered", "yelps",
      "yelped", "neighs", "neighed", "whinnies", "whinnied",
      "brays", "brayed", "moos", "mooed", "bleats", "bleated",
      "oinks", "oinked", "clucks", "clucked", "chirps",
      "chirped", "hoots", "hooted", "croaks", "croaked",
      "hisses", "hissed", "buzzes", "buzzed", "squeaks",
      "squeaked", "roars", "roared", "chitters",
      "gallops", "galloped", "trots", "trotted",
      "canters", "cantered", "pounces", "pounced", "slithers",
      "slithered", "grazes", "grazed", "pecks", "pecked",
      "preens", "preened", "burrows", "burrowed", "hibernates",
      "hibernated",
    ], { notFollowedBy: ["of"] }),
    entry("animal-action", ["bark"],
      { verb: "bark", notPrecededBy: ["tree", "the"],
        notFollowedBy: ["of"] }),

    // -- Generic animal references --------------------------------------------------------------------------------------------------
    entry("generic-animal", ["service animal", "service animals"],
      { label: "service animal" }),
    entry("generic-animal", ["working animal", "working animals"],
      { label: "working animal" }),
    entry("generic-animal", ["animal actor", "animal actors"],
      { label: "animal actor" }),
    entry("generic-animal", ["the pet", "a pet", "pets", "pet"],
      { notPrecededBy: VERB_PRECEDERS,
        notFollowedBy: ["store", "shop", "owner", "name",
          "peeve", "sitting", "sitter", "food", "the", "a",
          "an", "her", "his", "their", "its"] }),
    entry("generic-animal", [
      "the animal", "an animal", "a animal", "animals", "animal",
      "the creature",
      "a creature", "creatures", "creature", "the beast",
      "a beast", "beasts", "beast", "critter", "critters",
      "wildlife", "livestock", "farm animal", "farm animals",
      "wild animal", "wild animals", "domestic animal",
      "domestic animals",
    ], { notPrecededBy: ["party"],
      notFollowedBy: ["instinct", "instincts", "rights",
        "welfare", "abuse", "cruelty", "testing", "research",
        "kingdom", "house", "department", "coordinator",
        "wrangler", "handler", "store", "shop", "owner", "name",
        "peeve", "sitting", "sitter", "comforts", "feature",
        "mode", "sanctuary", "reserve", "centre", "center",
        "market", "trailer", ":"] }),
  ];

// ---------------------------------------------------------------------------
// Text classification
// ---------------------------------------------------------------------------

export type ScreenplayAnimalCasing =
  "uppercase" | "lowercase" | "capitalised" | "mixed";
export type ScreenplayAnimalForm = "declared" | "prose";

export interface ScreenplayAnimalMatch {
  category: ScreenplayAnimalCategory;
  /** Canonical lexicon phrase that matched. */
  phrase: string;
  /** Evidence exactly as written. */
  evidence: string;
  /** Span in the element text (start inclusive, end exclusive). */
  start: number;
  end: number;
  label: ScreenplayAnimalLabel | null;
  /** Canonical species named ("dog", "owl", "fox"), or null
   *  for cues, parts, signs, actions, and generic references. */
  species: string | null;
  /** Breed named ("german shepherd", "tabby cat"), or null. */
  breed: string | null;
  /** Written name ("Biscuit" in "Biscuit the dog"), or null. */
  name: string | null;
  colour: string | null;
  place: ScreenplayAnimalPlace | null;
  handler: ScreenplayAnimalHandler | null;
  /** Animal or handling verb in lemma form, or null. */
  verb: string | null;
  /** Size, age, condition, temperament, coat, and status
   *  modifiers standing next to the mention, in written
   *  order. */
  modifiers: string[];
  /** Collective group written with the mention ("flock" in
   *  "a flock of birds"), or null. */
  group: ScreenplayAnimalGroup | null;
  /** Explicit quantity written with the mention (2 in "two
   *  dogs" and "a pair of horses"), or null. */
  quantity: number | null;
  /** Canonical part named ("tail", "mane"), for animal-part
   *  mentions; otherwise null. */
  part: string | null;
  /** Canonical sign named ("tracks", "nest"), for animal-sign
   *  mentions; otherwise null. */
  sign: string | null;
  /** Detail named after the mention ("black dog by the gate"
   *  in "ANIMAL: black dog by the gate", "Biscuit" in "a dog
   *  (Biscuit)"), as written, or null when none is named in
   *  the same clause. */
  detail: string | null;
  casing: ScreenplayAnimalCasing;
  form: ScreenplayAnimalForm;
  /** The match opens the element text. */
  startsElement: boolean;
  /** The match opens a sentence (or the element). */
  startsSentence: boolean;
}

export interface ClassifyScreenplayAnimalTextOptions {
  /** Element the text sits in. A type outside action / centred
   *  is never scanned and returns no matches; centred text is
   *  written as a declaration. */
  elementType?: ScreenplayElementType;
  includeGenericAnimalMentions?: boolean;
  includeAnimalParts?: boolean;
  includeAnimalSigns?: boolean;
  includeAnimalActions?: boolean;
}

interface CompiledPhrase {
  entry: ScreenplayAnimalPhraseEntry;
  phrase: string;
  pattern: RegExp;
  order: number;
}

const COMPILED_PHRASES: CompiledPhrase[] = (() => {
  const compiled: CompiledPhrase[] = [];
  let order = 0;
  for (const phraseEntry of SCREENPLAY_ANIMAL_PHRASES) {
    for (const phrase of phraseEntry.phrases) {
      const body = phrase.split(" ")
        .map((part) => escapeRegExp(part))
        .join("[\\s-]+");
      compiled.push({
        entry: phraseEntry,
        phrase,
        // A hyphen on either side makes the animal word part
        // of a compound ("scaredy-cat", "horse-drawn",
        // "dog-friendly"), never a mention of its own.
        pattern: new RegExp(
          `(?<![a-z0-9-])${body}(?![a-z0-9-])`, "g"),
        order: order++,
      });
    }
  }
  return compiled;
})();

/** Idiom and non-animal spans that fence out any match
 *  overlapping them: a party animal is a person, animal
 *  instinct is a trait, a bear market is finance, a loan
 *  shark and cat burglar are people, a hot dog and fish and
 *  chips are food, an engine's purr and a stomach's growl are
 *  machine and body sounds, and a baseball bat swung at a
 *  ball is equipment. Literal-looking animal phrases ("a
 *  black sheep grazes", "a dark horse waits", "the elephant
 *  in the room") are not fenced: the lexicon reads the words
 *  as written. */
const FENCED_CONTEXTS: readonly RegExp[] = [
  /\bparty animal\b/g,
  /\banimal (?:instinct|instincts|rights|welfare|abuse|cruelty|testing|research|kingdom|house|department|coordinator|wrangler|handler)\b/g,
  /\bpet (?:store|shop|owner|name|peeve|sitting|sitter|food)\b/g,
  /\bcreature comforts\b/g,
  /\bbeast mode\b/g,
  /\bhot dog\b/g,
  /\bcat (?:burglar|nap|lady|call|calling)\b/g,
  /\bdog (?:days|day|tag|tags|tired|whistle|pound|kennel|run)\b/g,
  /\bbear (?:market|witness|hug|trap|in mind|with me|arms|fruit|a grudge)\b/g,
  /\bbull (?:market|session)\b/g,
  /\bloan shark\b/g,
  /\bcomputer mouse\b/g,
  /\bmouse (?:pad|click|cursor)\b/g,
  /\bsnake oil\b/g,
  /\brat race\b/g,
  /\bbird's[- ]eye view\b/g,
  /\bfeather in (?:his|her|their|your|my) cap\b/g,
  /\bfur coat\b/g,
  /\btail lights?\b/g,
  /\blet the cat out of the bag\b/g,
  /\bcat's out of the bag\b/g,
  /\brain(?:ing|s)? cats and dogs\b/g,
  /\bdog[- ]eat[- ]dog\b/g,
  /\bevery dog has its day\b/g,
  /\btop dog\b/g,
  /\bsocial butterfly\b/g,
  /\bblack sheep of\b/g,
  /\bdark horse (?:candidate|contestant)\b/g,
  /\bfish and chips\b/g,
  /\bbat and ball\b/g,
  /\bswings? (?:a|the) bat\b/g,
  /\b(?:engine|motor|stomach|wind|crowd|phone|steam|kettle) (?:purrs|growls|howls|buzzes|hisses|roars)\b/g,
  /\b(?:purr|growl|howl|buzz|hiss|roar) of the (?:engine|motor|stomach|wind|crowd|phone|steam|kettle)\b/g,
  /\bchicken (?:sandwich|soup|wings|nuggets|coop|feed|scratch|out)\b/g,
  /\bhen (?:party|night)\b/g,
  /\bmonkey (?:business|bars|wrench)\b/g,
  /\bpig latin\b/g,
  /\bhorse (?:laugh|sense|doctor|trading|power)\b/g,
  /\bearly bird catches\b/g,
];

function casingOf(text: string): ScreenplayAnimalCasing {
  const letters = text.match(/[A-Za-z]/g) ?? [];
  if (letters.length === 0) return "lowercase";
  if (letters.every((letter) => letter === letter.toUpperCase())) {
    return "uppercase";
  }
  if (letters.every((letter) => letter === letter.toLowerCase())) {
    return "lowercase";
  }
  const first = letters[0] ?? "";
  const rest = letters.slice(1);
  if (first === first.toUpperCase() &&
      rest.every((letter) => letter === letter.toLowerCase())) {
    return "capitalised";
  }
  return "mixed";
}

function startsSentenceAt(masked: string, start: number): boolean {
  const before = masked.slice(0, start).trimEnd();
  return before === "" || /[.!?…]["'”’)]?$/.test(before) ||
    before.endsWith("\n");
}

interface Token {
  word: string;
  start: number;
  end: number;
}

function tokensOf(lower: string): Token[] {
  const tokens: Token[] = [];
  const pattern = /[a-z0-9]+(?:'[a-z]+)?/g;
  let found: RegExpExecArray | null;
  while ((found = pattern.exec(lower)) !== null) {
    tokens.push({
      word: found[0],
      start: found.index,
      end: found.index + found[0].length,
    });
  }
  return tokens;
}

function sentenceBounds(
  masked: string,
  start: number,
  end: number,
): { from: number; to: number } {
  let from = 0;
  for (let i = start - 1; i >= 0; i--) {
    if (".!?\n".includes(masked[i])) { from = i + 1; break; }
  }
  let to = masked.length;
  for (let i = end; i < masked.length; i++) {
    if (".!?\n".includes(masked[i])) { to = i; break; }
  }
  return { from, to };
}

/** Words that may stand between a modifier and its animal
 *  without breaking the attachment ("a very hungry horse",
 *  "her wet old dog", "a black and spotted cat"). Any other
 *  word breaks it, so "Mara in black feeds a dog" gives the
 *  dog no colour. */
const ATTACHMENT_SKIP = new Set([
  "a", "an", "the", "her", "his", "their", "its", "this",
  "that", "these", "those", "one", "two", "three", "very",
  "quite", "badly", "and", "own", "same", "other", "of",
]);

interface Wording {
  colour: string | null;
  modifiers: string[];
}

function wordingAround(
  entryWording: ScreenplayAnimalPhraseEntry,
  evidence: string,
  tokens: readonly Token[],
  start: number,
  end: number,
  masked: string,
): Wording {
  const modifiers: string[] = [...(entryWording.modifiers ?? [])];
  let colour: string | null = null;
  const note = (word: string) => {
    if (colour === null && COLOUR_SET.has(word)) colour = word;
    if (MODIFIER_SET.has(word) && !modifiers.includes(word)) {
      modifiers.push(word);
    }
  };
  // Wording inside the evidence itself ("stray dog",
  // "golden retriever", "black bear", "wagging tail").
  for (const word of wordTokens(evidence)) note(word);
  const bounds = sentenceBounds(masked, start, end);
  // Backwards window: colour / modifier words standing next
  // to the mention, in written order once reversed.
  const before = tokens.filter(
    (token) => token.end <= start && token.start >= bounds.from);
  const collected: string[] = [];
  for (let i = before.length - 1; i >= 0 && before.length - i <= 7; i--) {
    const word = before[i].word;
    if (COLOUR_SET.has(word) || MODIFIER_SET.has(word)) {
      collected.unshift(word);
    } else if (ATTACHMENT_SKIP.has(word) ||
        GROUP_SET.has(word) ||
        SCREENPLAY_ANIMAL_QUANTITIES[word] !== undefined) {
      continue;
    } else {
      break;
    }
  }
  for (const word of collected) note(word);
  // Forwards wording: "the dog is black", "the cat, wet and
  // muddy, waits".
  const after = tokens.filter(
    (token) => token.start >= end && token.end <= bounds.to);
  if (after.length > 0) {
    const gap = masked.slice(end, after[0].start);
    if ((after[0].word === "is" || after[0].word === "was") &&
        after[1] !== undefined) {
      note(after[1].word);
      if (after[2]?.word === "and" && after[3] !== undefined) {
        note(after[3].word);
      }
    } else if (gap.includes(",")) {
      for (const token of after.slice(0, 5)) {
        if (COLOUR_SET.has(token.word) ||
            MODIFIER_SET.has(token.word)) {
          note(token.word);
        } else if (token.word !== "and") {
          break;
        }
      }
    }
  }
  return { colour, modifiers };
}

const PLACE_PATTERN = (() => {
  const names = [...PLACE_CANONICAL.keys()]
    .sort((a, b) => b.length - a.length)
    .map((name) => escapeRegExp(name).replace(/ /g, "[\\s-]+"))
    .join("|");
  return new RegExp(
    "\\b(?:in|on|at|by|beside|near|along|across|over|under|" +
    "into|onto|from|through|around|behind|above|below)\\s+" +
    "(?:the\\s+|a\\s+|an\\s+|her\\s+|his\\s+|their\\s+)?" +
    `(${names})(?![a-z0-9])`, "g");
})();

function placeOf(
  phraseEntry: ScreenplayAnimalPhraseEntry,
  lower: string,
  masked: string,
  start: number,
  end: number,
): ScreenplayAnimalPlace | null {
  if (phraseEntry.place !== undefined) return phraseEntry.place;
  const bounds = sentenceBounds(masked, start, end);
  const afterText = lower.slice(end, Math.min(bounds.to, end + 90));
  PLACE_PATTERN.lastIndex = 0;
  const afterMatch = PLACE_PATTERN.exec(afterText);
  if (afterMatch !== null) {
    return PLACE_CANONICAL.get(afterMatch[1]) ?? null;
  }
  const beforeText = lower.slice(
    Math.max(bounds.from, start - 70), start);
  PLACE_PATTERN.lastIndex = 0;
  let last: RegExpExecArray | null = null;
  let found: RegExpExecArray | null;
  while ((found = PLACE_PATTERN.exec(beforeText)) !== null) {
    last = found;
  }
  return last === null
    ? null
    : PLACE_CANONICAL.get(last[1]) ?? null;
}

function handlerOf(
  tokens: readonly Token[],
  masked: string,
  start: number,
  end: number,
): ScreenplayAnimalHandler | null {
  const bounds = sentenceBounds(masked, start, end);
  let best: ScreenplayAnimalHandler | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const token of tokens) {
    if (token.start < bounds.from || token.end > bounds.to) continue;
    if (token.start >= start && token.end <= end) continue;
    if (!HANDLER_SET.has(token.word)) continue;
    const distance = token.end <= start
      ? start - token.end
      : token.start - end;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = token.word as ScreenplayAnimalHandler;
    }
  }
  return best;
}

const ACTION_PHRASE_VERBS: Readonly<Record<string, string>> = {
  "takes flight": "fly",
  "took flight": "fly",
  "taking flight": "fly",
  "tail wags": "wag",
  "tail thumps": "thump",
  "ears flatten": "flatten",
  "ears perk": "perk",
};

function verbOf(
  phraseEntry: ScreenplayAnimalPhraseEntry,
  phrase: string,
  evidence: string,
  tokens: readonly Token[],
  masked: string,
  start: number,
  end: number,
): string | null {
  if (phraseEntry.category === "animal-cue") return null;
  const phraseVerb = ACTION_PHRASE_VERBS[phrase];
  if (phraseVerb !== undefined) return phraseVerb;
  if (phraseEntry.verb !== undefined &&
      phraseEntry.verb !== "act") {
    return phraseEntry.verb;
  }
  for (const word of wordTokens(evidence)) {
    const lemma = VERB_LEMMA_BY_FORM.get(word);
    if (lemma !== undefined) return lemma;
    if (phraseEntry.category === "animal-action" &&
        VERB_LEMMAS.has(word)) {
      return word;
    }
  }
  if (phraseEntry.category === "animal-action") {
    // Curated action phrases whose verb is not in the verb
    // list ("bares its teeth", "raises its hackles").
    const first = wordTokens(evidence)[0];
    return first === undefined
      ? null
      : first.replace(/ies$/, "y").replace(/s$/, "");
  }
  const bounds = sentenceBounds(masked, start, end);
  const before = tokens.filter(
    (token) => token.end <= start && token.start >= bounds.from);
  for (let i = before.length - 1; i >= 0 && before.length - i <= 7; i--) {
    const word = before[i].word;
    const lemma = VERB_LEMMA_BY_FORM.get(word);
    if (lemma !== undefined) return lemma;
    // A base-form verb before the animal is read only in an
    // imperative or infinitive shape: sentence-opening
    // ("Feed the dog") or after "to" / "please" / a modal.
    if (VERB_LEMMAS.has(word)) {
      const previous = before[i - 1]?.word;
      if (i === 0 || previous === "to" || previous === "please" ||
          previous === "will" || previous === "would" ||
          previous === "can" || previous === "could" ||
          previous === "must") {
        return word;
      }
      break;
    }
    if (ATTACHMENT_SKIP.has(word) || COLOUR_SET.has(word) ||
        MODIFIER_SET.has(word) || GROUP_SET.has(word) ||
        SCREENPLAY_ANIMAL_QUANTITIES[word] !== undefined) {
      continue;
    }
    break;
  }
  const after = tokens.filter(
    (token) => token.start >= end && token.end <= bounds.to);
  for (const token of after.slice(0, 4)) {
    const lemma = VERB_LEMMA_BY_FORM.get(token.word) ??
      (VERB_LEMMAS.has(token.word) ? token.word : undefined);
    if (lemma !== undefined) return lemma;
    if (!["slowly", "quickly", "then", "now", "away", "off",
      "past", "by", "and"].includes(token.word) &&
        !MODIFIER_SET.has(token.word)) {
      break;
    }
  }
  return null;
}

function detailAfter(
  text: string,
  masked: string,
  end: number,
  phrase: string,
): string | null {
  const rest = masked.slice(end);
  const clean = (value: string): string | null => {
    const detail = screenplayAnimalExcerpt(
      text.slice(end, end + value.length), 400)
      .replace(/^[:—–\-(\s]+/, "").replace(/[)\s]+$/, "")
      .trim();
    return detail === "" ? null : detail;
  };
  if (phrase.endsWith(":")) {
    const segment = /^[^.;\n]+/.exec(rest)?.[0] ?? "";
    return clean(segment);
  }
  const colonDash = /^\s*[:—–]\s*[^.;\n]+/.exec(rest)?.[0] ??
    /^\s+-\s+[^.;\n]+/.exec(rest)?.[0];
  if (colonDash !== undefined) return clean(colonDash);
  const parenthesis = /^\s*\([^)\n]+\)/.exec(rest)?.[0];
  if (parenthesis !== undefined) return clean(parenthesis);
  const ofMatch = /^\s+of\s+([a-z][a-z' -]*)/i.exec(rest);
  if (ofMatch !== null) {
    const stop = new Set([
      "in", "on", "at", "by", "near", "beside", "with", "and",
      "that", "which", "to", "from",
    ]);
    const words = ofMatch[1].trim().split(/\s+/);
    const kept: string[] = [];
    for (const word of words) {
      const lowerWord = word.toLowerCase();
      if (kept.length >= 4 || stop.has(lowerWord) ||
          (kept.length > 0 &&
            (VERB_LEMMA_BY_FORM.has(lowerWord) ||
             VERB_LEMMAS.has(lowerWord)))) {
        break;
      }
      kept.push(word);
    }
    if (kept.length > 0) {
      const segment = rest.slice(
        0, rest.toLowerCase().indexOf(kept.join(" ").toLowerCase()) +
          kept.join(" ").length);
      const detail = clean(segment)?.replace(/^of\s+/i, "");
      return detail === undefined || detail === "" ? null : detail;
    }
  }
  return null;
}

const NAME_STOPWORDS = new Set([
  "The", "A", "An", "First", "Then", "Suddenly", "Outside",
  "Inside", "Later", "Now", "Here", "There",
]);

/** A written name for the animal: "a dog named Biscuit",
 *  "a dog (Biscuit)", "Biscuit the dog", "Biscuit, the black
 *  dog,". A capitalised word in any other shape is not read
 *  as a name. */
function nameOf(
  text: string,
  masked: string,
  start: number,
  end: number,
): string | null {
  const after = text.slice(end, end + 60);
  const named = /^\s+(?:named|called)\s+([A-Z][A-Za-z'-]*)/.exec(after);
  if (named !== null && !NAME_STOPWORDS.has(named[1])) {
    return named[1];
  }
  const parenthetical = /^\s*\(\s*([A-Z][A-Za-z'-]*)\s*\)/.exec(after);
  if (parenthetical !== null &&
      !NAME_STOPWORDS.has(parenthetical[1])) {
    return parenthetical[1];
  }
  const bounds = sentenceBounds(masked, start, end);
  const before = text.slice(bounds.from, start);
  const appositive =
    /([A-Z][A-Za-z'-]*)\s*,?\s+the\s+(?:[a-z-]+\s+){0,2}$/
      .exec(before);
  if (appositive !== null && !NAME_STOPWORDS.has(appositive[1])) {
    // The words between "the" and the animal must be colour
    // or modifier wording, so "Mara watches the dog" and
    // "Mara leads the dog" name nobody.
    const between = before.slice(
      before.toLowerCase().lastIndexOf(" the ") + 5).trim()
      .toLowerCase().split(/\s+/).filter(Boolean);
    if (between.every((word) =>
      COLOUR_SET.has(word) || MODIFIER_SET.has(word))) {
      return appositive[1];
    }
  }
  return null;
}

/** Group and explicit quantity written before the mention:
 *  "a flock of white birds" (flock), "two spotted dogs" (2),
 *  "a pair of horses" (pair, 2), "a dozen bees" (dozen, 12),
 *  "3 cats" (3). */
function groupAndQuantityOf(
  tokens: readonly Token[],
  masked: string,
  start: number,
  end: number,
): { group: ScreenplayAnimalGroup | null; quantity: number | null } {
  const bounds = sentenceBounds(masked, start, end);
  const before = tokens.filter(
    (token) => token.end <= start && token.start >= bounds.from);
  let group: ScreenplayAnimalGroup | null = null;
  let quantity: number | null = null;
  // Walk backwards across colour / modifier wording only.
  let i = before.length - 1;
  while (i >= 0 && (COLOUR_SET.has(before[i].word) ||
      MODIFIER_SET.has(before[i].word))) {
    i -= 1;
  }
  const readQuantity = (word: string): number | null => {
    const value = SCREENPLAY_ANIMAL_QUANTITIES[word];
    return value !== undefined && value > 0 ? value : null;
  };
  if (i >= 0) {
    const word = before[i].word;
    const numeric = /^[0-9]+$/.test(word)
      ? Number.parseInt(word, 10)
      : readQuantity(word);
    if (numeric !== null && numeric > 0) {
      quantity = numeric;
      if (GROUP_SET.has(word)) {
        group = word as ScreenplayAnimalGroup;
      }
    } else if (word === "of" && i >= 1) {
      const groupWord = before[i - 1].word;
      if (GROUP_SET.has(groupWord)) {
        group = groupWord as ScreenplayAnimalGroup;
        quantity = readQuantity(groupWord);
      }
    }
  }
  return { group, quantity };
}

function singularOf(word: string): string {
  if (word.endsWith("ies") && word.length > 3) {
    return `${word.slice(0, -3)}y`;
  }
  if (word.endsWith("ves")) return `${word.slice(0, -3)}f`;
  if (word.endsWith("ses") || word.endsWith("xes")) {
    return word.slice(0, -2);
  }
  if (word.endsWith("s") && !word.endsWith("ss")) {
    return word.slice(0, -1);
  }
  return word;
}

const SPECIES_EXCEPTIONS: Readonly<Record<string, string>> = {
  puppy: "dog", puppies: "dog", pup: "dog", pups: "dog",
  hound: "dog", hounds: "dog", mutt: "dog", mongrel: "dog",
  kitten: "cat", kittens: "cat", kitty: "cat", tomcat: "cat",
  mare: "horse", stallion: "horse", gelding: "horse",
  foal: "horse", colt: "horse", filly: "horse",
  bull: "cow", calf: "cow", calves: "cow", cattle: "cow",
  ox: "cow", oxen: "cow", heifer: "cow",
  hog: "pig", sow: "pig", piglet: "pig", boar: "pig",
  lamb: "sheep", ram: "sheep", ewe: "sheep",
  hen: "chicken", rooster: "chicken", chick: "chicken",
  duckling: "duck", gosling: "goose", cygnet: "swan",
  owlet: "owl", joey: "kangaroo", tadpole: "frog",
  caterpillar: "butterfly", "maine coon": "cat",
  "lion cub": "lion", "bear cub": "bear", "wolf pup": "wolf",
  "fox cub": "fox", "seal pup": "seal",
  "elephant calf": "elephant", "giraffe calf": "giraffe",
  "whale calf": "whale", "dolphin calf": "dolphin",
  "kite bird": "kite", "cardinal bird": "cardinal",
  "swift bird": "swift", "perch fish": "perch",
  "pike fish": "pike", "bass fish": "bass",
  "guinea pig": "guinea pig", "sea lion": "sea lion",
  "sea turtle": "sea turtle", "carrier pigeon": "pigeon",
  "bird of prey": "bird", "birds of prey": "bird",
  "boa constrictor": "snake", "house mouse": "mouse",
  "field mouse": "mouse", "lab rat": "rat",
  "goat kid": "goat", "baby chick": "chicken",
  holstein: "cow", longhorn: "cow", longhorns: "cow",
  housefly: "fly", houseflies: "fly", honeybee: "bee",
  honeybees: "bee", bumblebee: "bee", bumblebees: "bee",
  earthworm: "worm", earthworms: "worm", chimp: "chimpanzee",
  chimps: "chimpanzee", hippo: "hippopotamus",
  hippos: "hippopotamus", rhino: "rhinoceros",
  rhinos: "rhinoceros", possum: "opossum", budgie: "budgerigar",
};

/** Canonical species for a matched phrase. Breed and working
 *  label phrases keep their entry species ("German shepherd"
 *  and "service dog" are dogs); a grouped entry naming
 *  several species ("robin" in the parrot entry, "tiger" in
 *  the lion entry) reads the species from the phrase itself,
 *  singularised, with life-stage and compound exceptions
 *  ("puppy" to dog, "sea lion" to sea lion). */
function speciesOf(
  phraseEntry: ScreenplayAnimalPhraseEntry,
  phrase: string,
): string | null {
  if (!WHOLE_ANIMAL_CATEGORIES.has(phraseEntry.category) ||
      phraseEntry.category === "generic-animal") {
    return null;
  }
  const exception = SPECIES_EXCEPTIONS[phrase];
  if (exception !== undefined) return exception;
  if (phraseEntry.breed !== undefined ||
      phraseEntry.label !== undefined) {
    return phraseEntry.species ?? null;
  }
  const words = phrase.split(" ")
    .filter((word) => word !== "a" && word !== "the");
  const head = singularOf(words[words.length - 1] ?? phrase);
  const entrySpecies = phraseEntry.species;
  if (entrySpecies !== undefined &&
      (head === entrySpecies ||
       singularOf(entrySpecies) === head)) {
    return entrySpecies;
  }
  return head;
}

function breedOf(
  phraseEntry: ScreenplayAnimalPhraseEntry,
  phrase: string,
): string | null {
  if (phraseEntry.breed === undefined) return null;
  if (phraseEntry.breed !== "named breed") {
    return phraseEntry.breed;
  }
  const words = phrase.split(" ");
  words[words.length - 1] = singularOf(words[words.length - 1]);
  return words.join(" ");
}

function partOf(
  phraseEntry: ScreenplayAnimalPhraseEntry,
  phrase: string,
): string | null {
  if (phraseEntry.part === undefined) return null;
  if (phraseEntry.part !== "named part") return phraseEntry.part;
  const words = phrase.split(" ");
  return singularOf(words[words.length - 1]);
}

function signOf(
  phraseEntry: ScreenplayAnimalPhraseEntry,
  phrase: string,
): string | null {
  if (phraseEntry.sign === undefined) return null;
  if (phraseEntry.sign !== "named sign") return phraseEntry.sign;
  const cleaned = phrase.replace(/^(?:a|the)\s+/, "");
  const words = cleaned.split(" ");
  words[words.length - 1] = singularOf(words[words.length - 1]);
  return words.join(" ");
}

/** Toy, representation, and cooking fences read across colour
 *  and modifier words: "a stuffed black bear", "a statue of
 *  a lion", "a painting of a brown horse", "roast chicken"
 *  name no animal. Whole animals and generic references only;
 *  a part or sign written with those words ("a stuffed
 *  animal's paw") is read as written. */
function representationFenced(
  phraseEntry: ScreenplayAnimalPhraseEntry,
  species: string | null,
  tokens: readonly Token[],
  masked: string,
  start: number,
  end: number,
): boolean {
  if (!WHOLE_ANIMAL_CATEGORIES.has(phraseEntry.category)) {
    return false;
  }
  const bounds = sentenceBounds(masked, start, end);
  const before = tokens.filter(
    (token) => token.end <= start && token.start >= bounds.from)
    .map((token) => token.word);
  const tail = before.slice(-7).join(" ");
  if (/\b(?:statue|painting|photograph|photo|picture|poster|drawing|image|figurine|mural|tapestry) of (?:a |an |the )?(?:[a-z-]+ )?$/
      .test(`${tail} `)) {
    return true;
  }
  let i = before.length - 1;
  while (i >= 0 && (COLOUR_SET.has(before[i]) ||
      MODIFIER_SET.has(before[i]))) {
    i -= 1;
  }
  if (i < 0) return false;
  const preceding = before[i];
  if ((TOY_PRECEDERS as readonly string[]).includes(preceding)) {
    return true;
  }
  if (species !== null && FOOD_SPECIES.has(species) &&
      (COOKING_PRECEDERS as readonly string[]).includes(preceding)) {
    return true;
  }
  return false;
}

/** Classify the animal language in one element's text.
 *  Pure: the same text and options always give the same
 *  matches, in written order, with spans indexing into the
 *  original text. */
export function classifyScreenplayAnimalText(
  text: string,
  options: ClassifyScreenplayAnimalTextOptions = {},
): ScreenplayAnimalMatch[] {
  if (options.elementType !== undefined &&
      options.elementType !== "action" &&
      options.elementType !== "centered") {
    return [];
  }
  const masked = maskText(text);
  const lower = masked.toLowerCase();
  const tokens = tokensOf(lower);
  const fencedSpans: Array<{ start: number; end: number }> = [];
  for (const pattern of FENCED_CONTEXTS) {
    pattern.lastIndex = 0;
    let found: RegExpExecArray | null;
    while ((found = pattern.exec(lower)) !== null) {
      fencedSpans.push({
        start: found.index,
        end: found.index + found[0].length,
      });
    }
  }
  interface RawMatch {
    compiled: CompiledPhrase;
    start: number;
    end: number;
  }
  const all: RawMatch[] = [];
  for (const compiled of COMPILED_PHRASES) {
    const category = compiled.entry.category;
    if (category === "generic-animal" &&
        options.includeGenericAnimalMentions === false) {
      continue;
    }
    if (category === "animal-part" &&
        options.includeAnimalParts === false) {
      continue;
    }
    if (category === "animal-sign" &&
        options.includeAnimalSigns === false) {
      continue;
    }
    if (category === "animal-action" &&
        options.includeAnimalActions === false) {
      continue;
    }
    compiled.pattern.lastIndex = 0;
    let found: RegExpExecArray | null;
    while ((found = compiled.pattern.exec(lower)) !== null) {
      const start = found.index;
      const end = found.index + found[0].length;
      const evidence = text.slice(start, end);
      const casing = casingOf(evidence);
      // Fences read the immediately neighbouring word only:
      // the gap must be spaces or a hyphen, so a word across
      // a sentence boundary ("A dog. Park the horse.") never
      // fences the match before it. A possessive ("the dog's
      // toy") still reads its following word.
      const preceding = /([a-z']+)[ \t-]+$/
        .exec(lower.slice(0, start))?.[1];
      const following = /^(?:'s|')?(?:[ \t]+|-)([a-z']+)/
        .exec(lower.slice(end))?.[1];
      const species = speciesOf(compiled.entry, compiled.phrase);
      const fencedOut =
        (compiled.entry.uppercaseOnly && casing !== "uppercase") ||
        (preceding !== undefined &&
          (compiled.entry.notPrecededBy?.includes(preceding) ??
            false)) ||
        (following !== undefined &&
          (compiled.entry.notFollowedBy?.includes(following) ??
            false)) ||
        fencedSpans.some(
          (span) => start < span.end && span.start < end) ||
        representationFenced(
          compiled.entry, species, tokens, masked, start, end);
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
    // Action wording carries the verb only: the animal's
    // colour, place, handler, and modifiers belong to the
    // animal mention that stands with it ("the wet dog barks
    // by the gate" — wet and gate are the dog's, not the
    // barking's).
    const isAction = compiled.entry.category === "animal-action";
    const wording = isAction
      ? { colour: null, modifiers: [] as string[] }
      : wordingAround(compiled.entry, evidence, tokens, start,
          end, masked);
    const groupQuantity = isAction
      ? { group: null, quantity: null }
      : groupAndQuantityOf(tokens, masked, start, end);
    return {
      category: compiled.entry.category,
      phrase: compiled.phrase,
      evidence,
      start,
      end,
      label: compiled.entry.label ?? null,
      species: speciesOf(compiled.entry, compiled.phrase),
      breed: breedOf(compiled.entry, compiled.phrase),
      name: isAction ? null : nameOf(text, masked, start, end),
      colour: wording.colour,
      place: isAction
        ? null
        : placeOf(compiled.entry, lower, masked, start, end),
      handler: isAction
        ? null
        : handlerOf(tokens, masked, start, end),
      verb: verbOf(compiled.entry, compiled.phrase, evidence,
        tokens, masked, start, end),
      modifiers: wording.modifiers,
      group: groupQuantity.group,
      quantity: groupQuantity.quantity,
      part: partOf(compiled.entry, compiled.phrase),
      sign: signOf(compiled.entry, compiled.phrase),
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

export type ScreenplayAnimalPlacement =
  | "prelude"
  | "no-scene"
  | "scene-opening"
  | "within-scene"
  | "scene-closing";

export const SCREENPLAY_ANIMAL_PLACEMENTS: readonly
  ScreenplayAnimalPlacement[] = [
    "prelude", "scene-opening", "within-scene", "scene-closing",
    "no-scene",
  ];

export interface ScreenplayAnimalMention
  extends ScreenplayAnimalMatch {
  elementIndex: number;
  elementType: ScreenplayAnimalScannedType;
  /** 1-based scene the element sits in, or null before the
   *  first scene heading / when the script has no scenes. */
  sceneIndex: number | null;
  sceneHeading: string | null;
  placement: ScreenplayAnimalPlacement;
  /** Element is the first / last printing element of its scene
   *  (after the heading). Both can hold in a one-element
   *  scene; placement then reads scene-opening. */
  isFirstPrintingInScene: boolean;
  isLastPrintingInScene: boolean;
  /** Estimated page the element starts on (1-based, fractional
   *  within the page), or null when nothing prints. */
  pageEstimate: number | null;
  indexInElement: number;
  mentionsInElement: number;
  elementsSincePrevious: number | null;
  scenesSincePrevious: number | null;
  pagesSincePrevious: number | null;
  excerpt: string;
}

export interface ScreenplayAnimalSceneCoverage {
  /** 1-based scene number in script order. */
  sceneIndex: number;
  heading: string;
  sceneNumber: string | null;
  headingElementIndex: number;
  /** First / last element index belonging to the scene
   *  (heading included); last is the element before the next
   *  heading, or the final element. */
  startElementIndex: number;
  endElementIndex: number;
  printingElements: number;
  scannedElements: number;
  actionWords: number;
  mentions: number;
  distinctCategories: number;
  categories: ScreenplayAnimalCategory[];
  distinctSpecies: number;
  distinctColours: number;
  distinctPlaces: number;
  distinctVerbs: number;
  declared: number;
  prose: number;
  inAction: number;
  inCentered: number;
  hasAnimal: boolean;
  opensWithAnimal: boolean;
  closesWithAnimal: boolean;
  firstEvidence: string | null;
  lastEvidence: string | null;
  shareOfMentions: number;
  mentionsPer100ActionWords: number;
}

export interface ScreenplayAnimalCategoryRow {
  category: ScreenplayAnimalCategory;
  label: string;
  count: number;
  share: number;
  declared: number;
  prose: number;
  inAction: number;
  inCentered: number;
  /** Scenes carrying at least one mention of this category. */
  scenes: number;
  firstElement: number | null;
  lastElement: number | null;
}

export interface ScreenplayAnimalCountRow<T extends string> {
  value: T;
  count: number;
  share: number;
}

export interface ScreenplayAnimalDetailRow {
  detail: string;
  count: number;
  share: number;
}

export interface ScreenplayAnimalGap {
  fromElement: number;
  toElement: number;
  elements: number;
  scenes: number | null;
  estimatedPages: number | null;
}

export interface ScreenplayAnimalThird {
  third: "first" | "middle" | "final";
  mentions: number;
  share: number;
  distinctCategories: number;
  categories: ScreenplayAnimalCategory[];
}

export type ScreenplayAnimalObservationCode =
  | "no-animal-language"
  | "no-scenes"
  | "scenes-without-animal"
  | "uncovered-run"
  | "centered-only"
  | "generic-only"
  | "parts-only"
  | "signs-only"
  | "actions-only"
  | "single-category"
  | "single-species"
  | "all-declared"
  | "all-prose";

export interface ScreenplayAnimalObservation {
  code: ScreenplayAnimalObservationCode;
  message: string;
}

export interface ScreenplayAnimalDepthSummary {
  elements: number;
  scenes: number;
  scannedElements: number;
  actionElements: number;
  centeredElements: number;
  actionWords: number;
  scannedWords: number;
  mentions: number;
  distinctCategories: number;
  distinctLabels: number;
  distinctSpecies: number;
  distinctBreeds: number;
  distinctNames: number;
  distinctColours: number;
  distinctPlaces: number;
  distinctHandlers: number;
  distinctVerbs: number;
  distinctModifiers: number;
  distinctGroups: number;
  distinctDetails: number;
  declared: number;
  prose: number;
  inAction: number;
  inCentered: number;
  genericMentions: number;
  partMentions: number;
  signMentions: number;
  actionMentions: number;
  cueMentions: number;
  labelNamed: number;
  speciesNamed: number;
  breedNamed: number;
  nameNamed: number;
  colourNamed: number;
  placeNamed: number;
  handlerNamed: number;
  verbNamed: number;
  groupNamed: number;
  quantityNamed: number;
  modifierCarrying: number;
  detailNamed: number;
  prelude: number;
  sceneOpening: number;
  withinScenes: number;
  sceneClosing: number;
  noScenes: number;
  scenesWithAnimal: number;
  scenesWithoutAnimal: number;
  sceneCoverage: number;
  longestUncoveredRun: number;
  mentionsPerScene: number;
  mentionsPerEstimatedPage: number;
  mentionsPer100Elements: number;
  mentionsPer100ActionWords: number;
  estimatedPages: number;
  multiMentionElements: number;
  largestElementMentionCount: number;
  firstMention: string | null;
  firstMentionCategory: ScreenplayAnimalCategory | null;
  firstMentionElement: number | null;
  lastMention: string | null;
  lastMentionCategory: ScreenplayAnimalCategory | null;
  lastMentionElement: number | null;
  leadingElements: number | null;
  trailingElements: number | null;
  meanGapElements: number | null;
  medianGapElements: number | null;
  longestGapElements: number | null;
  meanGapScenes: number | null;
  longestGapScenes: number | null;
  meanGapPages: number | null;
  longestGapPages: number | null;
}

export interface ScreenplayAnimalDepthReport {
  descriptiveOnly: true;
  summary: ScreenplayAnimalDepthSummary;
  mentions: ScreenplayAnimalMention[];
  byCategory: ScreenplayAnimalCategoryRow[];
  byLabel: Array<ScreenplayAnimalCountRow<ScreenplayAnimalLabel>>;
  bySpecies: Array<ScreenplayAnimalCountRow<string>>;
  byBreed: Array<ScreenplayAnimalCountRow<string>>;
  byName: Array<ScreenplayAnimalCountRow<string>>;
  byColour: Array<ScreenplayAnimalCountRow<string>>;
  byPlace: Array<ScreenplayAnimalCountRow<ScreenplayAnimalPlace>>;
  byHandler:
    Array<ScreenplayAnimalCountRow<ScreenplayAnimalHandler>>;
  byVerb: Array<ScreenplayAnimalCountRow<string>>;
  byModifier: Array<ScreenplayAnimalCountRow<string>>;
  byGroup: Array<ScreenplayAnimalCountRow<ScreenplayAnimalGroup>>;
  byElementType:
    Array<ScreenplayAnimalCountRow<ScreenplayAnimalScannedType>>;
  byForm: Array<ScreenplayAnimalCountRow<ScreenplayAnimalForm>>;
  byCasing:
    Array<ScreenplayAnimalCountRow<ScreenplayAnimalCasing>>;
  byPlacement:
    Array<ScreenplayAnimalCountRow<ScreenplayAnimalPlacement>>;
  byDetail: ScreenplayAnimalDetailRow[];
  thirds: ScreenplayAnimalThird[];
  gaps: ScreenplayAnimalGap[];
  scenes: ScreenplayAnimalSceneCoverage[];
  observations: ScreenplayAnimalObservation[];
}

interface SceneSpan {
  sceneIndex: number;
  heading: string;
  sceneNumber: string | null;
  headingElementIndex: number;
  startElementIndex: number;
  endElementIndex: number;
  printing: number[];
}

function scanScenes(script: ScreenplayScript): SceneSpan[] {
  const scenes: SceneSpan[] = [];
  script.elements.forEach((element, elementIndex) => {
    if (element.type === "scene_heading") {
      scenes.push({
        sceneIndex: scenes.length + 1,
        heading: element.text,
        sceneNumber: element.sceneNumber ?? null,
        headingElementIndex: elementIndex,
        startElementIndex: elementIndex,
        endElementIndex: elementIndex,
        printing: [],
      });
    } else if (scenes.length > 0) {
      const scene = scenes[scenes.length - 1];
      scene.endElementIndex = elementIndex;
      if (PRINTING_TYPES.has(element.type)) {
        scene.printing.push(elementIndex);
      }
    }
  });
  return scenes;
}

function countRows<T extends string>(
  values: readonly (T | null)[],
  total: number,
  canonical?: readonly T[],
): Array<ScreenplayAnimalCountRow<T>> {
  const counts = new Map<T, number>();
  for (const value of values) {
    if (value !== null) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  const rows = [...counts.entries()].map(([value, count]) => ({
    value,
    count,
    share: share(count, total),
  }));
  rows.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    if (canonical !== undefined) {
      return canonical.indexOf(a.value) - canonical.indexOf(b.value);
    }
    return a.value.localeCompare(b.value);
  });
  return rows;
}

function distinctCount(values: readonly (string | null)[]): number {
  return new Set(values.filter((value) => value !== null)).size;
}

/** Build the full descriptive animal report for a script.
 *  Pure: the input script is read, never mutated. */
export function buildScreenplayAnimalDepthReport(
  script: ScreenplayScript,
  options: ScreenplayAnimalDepthOptions = {},
): ScreenplayAnimalDepthReport {
  const resolved = resolveOptions(options);
  const elements = script.elements;
  const scenes = scanScenes(script);
  const pagination = paginateScript(script, {
    linesPerPage: resolved.linesPerPage,
  });
  const pageEstimateOf = (elementIndex: number): number | null => {
    const placement = pagination.placements[elementIndex];
    if (!placement || pagination.pageCount === 0) return null;
    return round(
      placement.page + placement.lineOffset / pagination.linesPerPage,
      4);
  };

  const sceneOfElement = new Map<number, SceneSpan>();
  for (const scene of scenes) {
    for (let i = scene.startElementIndex;
         i <= scene.endElementIndex; i++) {
      sceneOfElement.set(i, scene);
    }
  }

  // -- Mentions ---------------------------------------------------------------
  interface RawMention {
    elementIndex: number;
    elementType: ScreenplayAnimalScannedType;
    match: ScreenplayAnimalMatch;
    indexInElement: number;
    mentionsInElement: number;
  }
  const rawMentions: RawMention[] = [];
  let scannedElements = 0;
  let actionElements = 0;
  let centeredElements = 0;
  let actionWords = 0;
  let scannedWords = 0;
  elements.forEach((element, elementIndex) => {
    if (element.type === "action") {
      actionElements += 1;
      actionWords += countWords(element.text);
    }
    if (element.type === "centered") centeredElements += 1;
    if (element.type !== "action" && element.type !== "centered") {
      return;
    }
    scannedElements += 1;
    scannedWords += countWords(element.text);
    const matches = classifyScreenplayAnimalText(element.text, {
      elementType: element.type,
      includeGenericAnimalMentions:
        resolved.includeGenericAnimalMentions,
      includeAnimalParts: resolved.includeAnimalParts,
      includeAnimalSigns: resolved.includeAnimalSigns,
      includeAnimalActions: resolved.includeAnimalActions,
    });
    matches.forEach((match, indexInElement) => {
      rawMentions.push({
        elementIndex,
        elementType: element.type as ScreenplayAnimalScannedType,
        match,
        indexInElement,
        mentionsInElement: matches.length,
      });
    });
  });

  const mentions: ScreenplayAnimalMention[] = rawMentions.map(
    (raw, index) => {
      const scene = sceneOfElement.get(raw.elementIndex) ?? null;
      const isFirst = scene !== null &&
        scene.printing[0] === raw.elementIndex;
      const isLast = scene !== null &&
        scene.printing[scene.printing.length - 1] ===
          raw.elementIndex;
      // A centred mention with only transitions or centred
      // lines printing after it in the scene sits in the
      // scene's closing tail (a centred "ANIMAL" cue before
      // "THE END").
      const isClosingTail = scene !== null &&
        raw.elementType === "centered" &&
        scene.printing
          .filter((index) => index > raw.elementIndex)
          .every((index) =>
            elements[index].type === "transition" ||
            elements[index].type === "centered");
      const placement: ScreenplayAnimalPlacement =
        scenes.length === 0
          ? "no-scene"
          : scene === null
            ? "prelude"
            : isFirst
              ? "scene-opening"
              : isLast || isClosingTail
                ? "scene-closing"
                : "within-scene";
      const previous = index > 0 ? rawMentions[index - 1] : null;
      const previousScene = previous === null
        ? null
        : sceneOfElement.get(previous.elementIndex) ?? null;
      const pageEstimate = pageEstimateOf(raw.elementIndex);
      const previousPage = previous === null
        ? null
        : pageEstimateOf(previous.elementIndex);
      return {
        ...raw.match,
        elementIndex: raw.elementIndex,
        elementType: raw.elementType,
        sceneIndex: scene?.sceneIndex ?? null,
        sceneHeading: scene?.heading ?? null,
        placement,
        isFirstPrintingInScene: isFirst,
        isLastPrintingInScene: isLast,
        pageEstimate,
        indexInElement: raw.indexInElement,
        mentionsInElement: raw.mentionsInElement,
        elementsSincePrevious: previous === null
          ? null
          : raw.elementIndex - previous.elementIndex,
        scenesSincePrevious:
          previous === null || scene === null ||
          previousScene === null
            ? null
            : scene.sceneIndex - previousScene.sceneIndex,
        pagesSincePrevious:
          pageEstimate === null || previousPage === null
            ? null
            : round(pageEstimate - previousPage, 4),
        excerpt: screenplayAnimalExcerpt(
          elements[raw.elementIndex].text, resolved.excerptChars),
      };
    });

  // -- Scene coverage -----------------------------------------------------------
  const sceneRows: ScreenplayAnimalSceneCoverage[] = scenes.map(
    (scene) => {
      const own = mentions.filter(
        (mention) => mention.sceneIndex === scene.sceneIndex);
      let sceneScanned = 0;
      let sceneActionWords = 0;
      for (let i = scene.startElementIndex;
           i <= scene.endElementIndex; i++) {
        const element = elements[i];
        if (element.type === "action" ||
            element.type === "centered") {
          sceneScanned += 1;
        }
        if (element.type === "action") {
          sceneActionWords += countWords(element.text);
        }
      }
      const categories = SCREENPLAY_ANIMAL_CATEGORIES.filter(
        (category) => own.some((m) => m.category === category));
      return {
        sceneIndex: scene.sceneIndex,
        heading: scene.heading,
        sceneNumber: scene.sceneNumber,
        headingElementIndex: scene.headingElementIndex,
        startElementIndex: scene.startElementIndex,
        endElementIndex: scene.endElementIndex,
        printingElements: scene.printing.length,
        scannedElements: sceneScanned,
        actionWords: sceneActionWords,
        mentions: own.length,
        distinctCategories: categories.length,
        categories,
        distinctSpecies: distinctCount(own.map((m) => m.species)),
        distinctColours: distinctCount(own.map((m) => m.colour)),
        distinctPlaces: distinctCount(own.map((m) => m.place)),
        distinctVerbs: distinctCount(own.map((m) => m.verb)),
        declared: own.filter((m) => m.form === "declared").length,
        prose: own.filter((m) => m.form === "prose").length,
        inAction: own.filter((m) => m.elementType === "action").length,
        inCentered:
          own.filter((m) => m.elementType === "centered").length,
        hasAnimal: own.length > 0,
        opensWithAnimal:
          own.some((m) => m.placement === "scene-opening"),
        closesWithAnimal:
          own.some((m) => m.placement === "scene-closing"),
        firstEvidence: own[0]?.evidence ?? null,
        lastEvidence: own[own.length - 1]?.evidence ?? null,
        shareOfMentions: share(own.length, mentions.length),
        mentionsPer100ActionWords: sceneActionWords > 0
          ? round((own.length / sceneActionWords) * 100, 4)
          : 0,
      };
    });

  let longestUncoveredRun = 0;
  let currentRun = 0;
  for (const row of sceneRows) {
    currentRun = row.hasAnimal ? 0 : currentRun + 1;
    longestUncoveredRun = Math.max(longestUncoveredRun, currentRun);
  }

  // -- Frequency rows --------------------------------------------------------------
  const total = mentions.length;
  const byCategory: ScreenplayAnimalCategoryRow[] =
    SCREENPLAY_ANIMAL_CATEGORIES.map((category) => {
      const own = mentions.filter((m) => m.category === category);
      const def = SCREENPLAY_ANIMAL_CATEGORY_DEFS.find(
        (candidate) => candidate.category === category);
      return {
        category,
        label: def?.label ?? category,
        count: own.length,
        share: share(own.length, total),
        declared: own.filter((m) => m.form === "declared").length,
        prose: own.filter((m) => m.form === "prose").length,
        inAction: own.filter((m) => m.elementType === "action").length,
        inCentered:
          own.filter((m) => m.elementType === "centered").length,
        scenes: new Set(
          own.map((m) => m.sceneIndex)
            .filter((scene) => scene !== null)).size,
        firstElement: own[0]?.elementIndex ?? null,
        lastElement: own[own.length - 1]?.elementIndex ?? null,
      };
    });

  const detailCounts = new Map<string, number>();
  for (const mention of mentions) {
    if (mention.detail !== null) {
      detailCounts.set(
        mention.detail, (detailCounts.get(mention.detail) ?? 0) + 1);
    }
  }
  const byDetail: ScreenplayAnimalDetailRow[] =
    [...detailCounts.entries()]
      .map(([detail, count]) => ({
        detail, count, share: share(count, total),
      }))
      .sort((a, b) => b.count - a.count ||
        a.detail.localeCompare(b.detail));

  const thirds: ScreenplayAnimalThird[] =
    (["first", "middle", "final"] as const).map((third, index) => {
      const own = mentions.filter((mention) => {
        if (elements.length === 0) return false;
        const bucket = Math.min(
          2, Math.floor((mention.elementIndex / elements.length) * 3));
        return bucket === index;
      });
      const categories = SCREENPLAY_ANIMAL_CATEGORIES.filter(
        (category) => own.some((m) => m.category === category));
      return {
        third,
        mentions: own.length,
        share: share(own.length, total),
        distinctCategories: categories.length,
        categories,
      };
    });

  const gaps: ScreenplayAnimalGap[] = mentions.slice(1).map(
    (mention, index) => ({
      fromElement: mentions[index].elementIndex,
      toElement: mention.elementIndex,
      elements: mention.elementsSincePrevious ?? 0,
      scenes: mention.scenesSincePrevious,
      estimatedPages: mention.pagesSincePrevious,
    }));
  const gapElements = gaps.map((gap) => gap.elements);
  const gapScenes = gaps
    .map((gap) => gap.scenes)
    .filter((value): value is number => value !== null);
  const gapPages = gaps
    .map((gap) => gap.estimatedPages)
    .filter((value): value is number => value !== null);

  const mentionsPerElement = new Map<number, number>();
  for (const mention of mentions) {
    mentionsPerElement.set(
      mention.elementIndex,
      (mentionsPerElement.get(mention.elementIndex) ?? 0) + 1);
  }
  const scenesWithAnimal =
    sceneRows.filter((row) => row.hasAnimal).length;
  const first = mentions[0] ?? null;
  const last = mentions[mentions.length - 1] ?? null;

  const summary: ScreenplayAnimalDepthSummary = {
    elements: elements.length,
    scenes: scenes.length,
    scannedElements,
    actionElements,
    centeredElements,
    actionWords,
    scannedWords,
    mentions: total,
    distinctCategories: distinctCount(mentions.map((m) => m.category)),
    distinctLabels: distinctCount(mentions.map((m) => m.label)),
    distinctSpecies: distinctCount(mentions.map((m) => m.species)),
    distinctBreeds: distinctCount(mentions.map((m) => m.breed)),
    distinctNames: distinctCount(mentions.map((m) => m.name)),
    distinctColours: distinctCount(mentions.map((m) => m.colour)),
    distinctPlaces: distinctCount(mentions.map((m) => m.place)),
    distinctHandlers: distinctCount(mentions.map((m) => m.handler)),
    distinctVerbs: distinctCount(mentions.map((m) => m.verb)),
    distinctModifiers: new Set(
      mentions.flatMap((m) => m.modifiers)).size,
    distinctGroups: distinctCount(mentions.map((m) => m.group)),
    distinctDetails: detailCounts.size,
    declared: mentions.filter((m) => m.form === "declared").length,
    prose: mentions.filter((m) => m.form === "prose").length,
    inAction: mentions.filter((m) => m.elementType === "action").length,
    inCentered:
      mentions.filter((m) => m.elementType === "centered").length,
    genericMentions:
      mentions.filter((m) => m.category === "generic-animal").length,
    partMentions:
      mentions.filter((m) => m.category === "animal-part").length,
    signMentions:
      mentions.filter((m) => m.category === "animal-sign").length,
    actionMentions:
      mentions.filter((m) => m.category === "animal-action").length,
    cueMentions:
      mentions.filter((m) => m.category === "animal-cue").length,
    labelNamed: mentions.filter((m) => m.label !== null).length,
    speciesNamed: mentions.filter((m) => m.species !== null).length,
    breedNamed: mentions.filter((m) => m.breed !== null).length,
    nameNamed: mentions.filter((m) => m.name !== null).length,
    colourNamed: mentions.filter((m) => m.colour !== null).length,
    placeNamed: mentions.filter((m) => m.place !== null).length,
    handlerNamed: mentions.filter((m) => m.handler !== null).length,
    verbNamed: mentions.filter((m) => m.verb !== null).length,
    groupNamed: mentions.filter((m) => m.group !== null).length,
    quantityNamed:
      mentions.filter((m) => m.quantity !== null).length,
    modifierCarrying:
      mentions.filter((m) => m.modifiers.length > 0).length,
    detailNamed: mentions.filter((m) => m.detail !== null).length,
    prelude: mentions.filter((m) => m.placement === "prelude").length,
    sceneOpening:
      mentions.filter((m) => m.placement === "scene-opening").length,
    withinScenes:
      mentions.filter((m) => m.placement === "within-scene").length,
    sceneClosing:
      mentions.filter((m) => m.placement === "scene-closing").length,
    noScenes: mentions.filter((m) => m.placement === "no-scene").length,
    scenesWithAnimal,
    scenesWithoutAnimal: scenes.length - scenesWithAnimal,
    sceneCoverage: share(scenesWithAnimal, scenes.length),
    longestUncoveredRun,
    mentionsPerScene: scenes.length > 0
      ? round(total / scenes.length, 4) : 0,
    mentionsPerEstimatedPage: pagination.estimatedPages > 0
      ? round(total / pagination.estimatedPages, 4) : 0,
    mentionsPer100Elements: elements.length > 0
      ? round((total / elements.length) * 100, 4) : 0,
    mentionsPer100ActionWords: actionWords > 0
      ? round((total / actionWords) * 100, 4) : 0,
    estimatedPages: pagination.estimatedPages,
    multiMentionElements: [...mentionsPerElement.values()]
      .filter((count) => count > 1).length,
    largestElementMentionCount: mentionsPerElement.size === 0
      ? 0
      : Math.max(...mentionsPerElement.values()),
    firstMention: first?.evidence ?? null,
    firstMentionCategory: first?.category ?? null,
    firstMentionElement: first?.elementIndex ?? null,
    lastMention: last?.evidence ?? null,
    lastMentionCategory: last?.category ?? null,
    lastMentionElement: last?.elementIndex ?? null,
    leadingElements: first?.elementIndex ?? null,
    trailingElements: last === null
      ? null
      : elements.length - 1 - last.elementIndex,
    meanGapElements: mean(gapElements),
    medianGapElements: median(gapElements),
    longestGapElements: gapElements.length === 0
      ? null : Math.max(...gapElements),
    meanGapScenes: mean(gapScenes),
    longestGapScenes: gapScenes.length === 0
      ? null : Math.max(...gapScenes),
    meanGapPages: mean(gapPages),
    longestGapPages: gapPages.length === 0
      ? null : Math.max(...gapPages),
  };

  // -- Observations (descriptive statements of what is written) -------------------
  const observations: ScreenplayAnimalObservation[] = [];
  if (total === 0) {
    observations.push({
      code: "no-animal-language",
      message: "No animal language is written in action or " +
        "centred elements.",
    });
  }
  if (scenes.length === 0 && elements.length > 0) {
    observations.push({
      code: "no-scenes",
      message: "The script has no scene headings, so animal " +
        "mentions carry no scene placement.",
    });
  }
  if (scenes.length > 0 && summary.scenesWithoutAnimal > 0) {
    observations.push({
      code: "scenes-without-animal",
      message: `${summary.scenesWithoutAnimal} of ` +
        `${scenes.length} scenes carry no written animal cue.`,
    });
  }
  if (longestUncoveredRun >= resolved.uncoveredRunThreshold &&
      scenes.length > 0) {
    observations.push({
      code: "uncovered-run",
      message: `The longest run of scenes with no written ` +
        `animal cue is ${longestUncoveredRun} scenes.`,
    });
  }
  if (total > 0 && summary.inAction === 0) {
    observations.push({
      code: "centered-only",
      message: "Every animal mention is written in a centred " +
        "element; none is written in action.",
    });
  }
  if (total > 0 && summary.genericMentions === total) {
    observations.push({
      code: "generic-only",
      message: "Every animal mention is a generic animal " +
        "reference naming no specific animal.",
    });
  }
  if (total > 0 && summary.partMentions === total) {
    observations.push({
      code: "parts-only",
      message: "Every animal mention names an animal part; " +
        "no whole animal is named.",
    });
  }
  if (total > 0 && summary.signMentions === total) {
    observations.push({
      code: "signs-only",
      message: "Every animal mention names an animal sign; " +
        "no whole animal is named.",
    });
  }
  if (total > 0 && summary.actionMentions === total) {
    observations.push({
      code: "actions-only",
      message: "Every animal mention is an animal action; " +
        "no whole animal is named.",
    });
  }
  if (total > 1 && summary.distinctCategories === 1) {
    observations.push({
      code: "single-category",
      message: `Every animal mention is written in one ` +
        `category: ${first?.category ?? ""}.`,
    });
  }
  if (total > 1 && summary.speciesNamed === total &&
      summary.distinctSpecies === 1) {
    observations.push({
      code: "single-species",
      message: `Every animal mention names one species: ` +
        `${first?.species ?? ""}.`,
    });
  }
  if (total > 0 && summary.prose === 0) {
    observations.push({
      code: "all-declared",
      message: "Every animal mention is written as a " +
        "declaration; none is written as prose.",
    });
  }
  if (total > 0 && summary.declared === 0) {
    observations.push({
      code: "all-prose",
      message: "Every animal mention is written as prose; " +
        "none is written as a declaration.",
    });
  }

  return {
    descriptiveOnly: true,
    summary,
    mentions,
    byCategory,
    byLabel: countRows(
      mentions.map((m) => m.label), total, SCREENPLAY_ANIMAL_LABELS),
    bySpecies: countRows(mentions.map((m) => m.species), total),
    byBreed: countRows(mentions.map((m) => m.breed), total),
    byName: countRows(mentions.map((m) => m.name), total),
    byColour: countRows(mentions.map((m) => m.colour), total),
    byPlace: countRows(
      mentions.map((m) => m.place), total, SCREENPLAY_ANIMAL_PLACES),
    byHandler: countRows(
      mentions.map((m) => m.handler), total,
      SCREENPLAY_ANIMAL_HANDLERS),
    byVerb: countRows(mentions.map((m) => m.verb), total),
    byModifier: countRows(
      mentions.flatMap((m) => m.modifiers), total),
    byGroup: countRows(
      mentions.map((m) => m.group), total, SCREENPLAY_ANIMAL_GROUPS),
    byElementType: countRows(
      mentions.map((m) => m.elementType), total,
      ["action", "centered"] as const),
    byForm: countRows(
      mentions.map((m) => m.form), total,
      ["declared", "prose"] as const),
    byCasing: countRows(mentions.map((m) => m.casing), total),
    byPlacement: countRows(
      mentions.map((m) => m.placement), total,
      SCREENPLAY_ANIMAL_PLACEMENTS),
    byDetail,
    thirds,
    gaps,
    scenes: sceneRows,
    observations,
  };
}

/** The animal mentions of a script, in written order. */
export function extractScreenplayAnimalCues(
  script: ScreenplayScript,
  options: ScreenplayAnimalDepthOptions = {},
): ScreenplayAnimalMention[] {
  return buildScreenplayAnimalDepthReport(script, options).mentions;
}

/** Per-scene animal coverage rows, in scene order. */
export function extractScreenplayAnimalSceneCoverage(
  script: ScreenplayScript,
  options: ScreenplayAnimalDepthOptions = {},
): ScreenplayAnimalSceneCoverage[] {
  return buildScreenplayAnimalDepthReport(script, options).scenes;
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

export interface RenderScreenplayAnimalDepthOptions {
  /** Mention rows kept in the rendered table (default 50,
   *  clamped 0..500). The report itself keeps every mention. */
  maxMentions?: number;
  /** Scene rows kept in the rendered table (default 50,
   *  clamped 0..500). */
  maxScenes?: number;
}

function escapeCell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();
}

function figure(value: number | null): string {
  return value === null ? "—" : `${value}`;
}

/** Render the report as Markdown. Descriptive figures and
 *  written evidence only. */
export function renderScreenplayAnimalDepthReport(
  report: ScreenplayAnimalDepthReport,
  options: RenderScreenplayAnimalDepthOptions = {},
): string {
  const maxMentions = clampInt(options.maxMentions, 50, 0, 500);
  const maxScenes = clampInt(options.maxScenes, 50, 0, 500);
  const summary = report.summary;
  const lines: string[] = [
    "# Screenplay animal depth",
    "",
    "Descriptive map of the animal language written in " +
      "action and centred elements.",
    "",
    `- Elements: ${summary.elements} ` +
      `(${summary.scannedElements} scanned)`,
    `- Scenes: ${summary.scenes} ` +
      `(${summary.scenesWithAnimal} with a written animal cue, ` +
      `coverage ${summary.sceneCoverage})`,
    `- Mentions: ${summary.mentions} ` +
      `(${summary.declared} declared, ${summary.prose} prose; ` +
      `${summary.inAction} in action, ` +
      `${summary.inCentered} centred)`,
    `- Categories written: ${summary.distinctCategories}; ` +
      `species ${summary.distinctSpecies}; ` +
      `colours ${summary.distinctColours}; ` +
      `places ${summary.distinctPlaces}; ` +
      `handlers ${summary.distinctHandlers}; ` +
      `verbs ${summary.distinctVerbs}`,
    `- Density: ${summary.mentionsPerScene} per scene, ` +
      `${summary.mentionsPerEstimatedPage} per estimated page, ` +
      `${summary.mentionsPer100ActionWords} per 100 action words`,
    `- Longest run of scenes with no written animal cue: ` +
      `${summary.longestUncoveredRun}`,
    "",
    "## Categories",
    "",
    "| Category | Count | Share | Declared | Prose | Scenes |",
    "| --- | ---: | ---: | ---: | ---: | ---: |",
  ];
  for (const row of report.byCategory) {
    lines.push(
      `| ${row.label} | ${row.count} | ${row.share} | ` +
      `${row.declared} | ${row.prose} | ${row.scenes} |`);
  }
  lines.push(
    "",
    "## Scene coverage",
    "",
    "| Scene | Heading | Mentions | Categories | Species | Opens | Closes |",
    "| ---: | --- | ---: | ---: | ---: | --- | --- |");
  for (const scene of report.scenes.slice(0, maxScenes)) {
    lines.push(
      `| ${scene.sceneIndex} | ${escapeCell(scene.heading)} | ` +
      `${scene.mentions} | ${scene.distinctCategories} | ` +
      `${scene.distinctSpecies} | ` +
      `${scene.opensWithAnimal ? "yes" : "no"} | ` +
      `${scene.closesWithAnimal ? "yes" : "no"} |`);
  }
  if (report.scenes.length > maxScenes) {
    lines.push(
      `| … | ${report.scenes.length - maxScenes} more scenes | ` +
      "| | | | |");
  }
  lines.push(
    "",
    "## Mentions",
    "",
    "| Element | Scene | Placement | Page | Category | Evidence |" +
      " Species | Colour | Place | Handler | Verb |",
    "| ---: | ---: | --- | ---: | --- | --- | --- | --- | --- |" +
      " --- | --- |");
  for (const mention of report.mentions.slice(0, maxMentions)) {
    lines.push(
      `| ${mention.elementIndex} | ` +
      `${figure(mention.sceneIndex)} | ${mention.placement} | ` +
      `${figure(mention.pageEstimate)} | ${mention.category} | ` +
      `${escapeCell(mention.evidence)} | ` +
      `${mention.species ?? "—"} | ${mention.colour ?? "—"} | ` +
      `${mention.place ?? "—"} | ${mention.handler ?? "—"} | ` +
      `${mention.verb ?? "—"} |`);
  }
  if (report.mentions.length > maxMentions) {
    lines.push(
      `| … | | | | | ${report.mentions.length - maxMentions} ` +
      "more mentions | | | | | |");
  }
  if (report.observations.length > 0) {
    lines.push("", "## Observations", "");
    for (const observation of report.observations) {
      lines.push(`- ${observation.message}`);
    }
  }
  return `${lines.join("\n")}\n`;
}
