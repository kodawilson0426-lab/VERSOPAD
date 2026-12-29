// VersoPad color-word depth (wave 29, lane 7) — descriptive
// color wording for the Word Lab. Original logic and authored
// tables; every gloss and note below is written for this module,
// and no dictionary text, dataset, paint chart, or external
// asset is copied. No brand or trademarked paint names appear.
//
// What this module reads, descriptively:
//
//   - an authored catalog of color wording in five kinds —
//     basics (red, blue, gray), named shades (crimson, teal,
//     burgundy), compounds (sky blue, blue-green, rose gold),
//     neutrals (beige, charcoal, greige), and metallics (gold,
//     silver, pewter) — each with a hue family, a warm / cool /
//     neutral temperature lean, a tone neighborhood, where the
//     name was borrowed from (a fruit, a gem, a place, a cloth),
//     a register note, and the senses the same spelling can
//     carry;
//   - the forms actually present in a passage: plain words,
//     spaced and hyphenated compounds, shade phrases built with
//     modifiers (pale blue, deep crimson, dusty rose, warm
//     gray), hedged -ish forms (reddish, bluish-green),
//     comparatives (redder, the bluest), -colored compounds
//     (cream-colored, cream-coloured), descriptive compounds
//     (blue-eyed, red-haired), and candidate compounds whose
//     first piece is not catalogued (harbor-blue);
//   - palette texture: which families and registers share a
//     passage, warm beside cool, basics beside named shades
//     beside compounds, gray beside grey, how much of the color
//     wording arrives with a modifier attached;
//   - ambiguity: orange the fruit beside orange the hue, rose
//     the flower and the verb beside rose the pink, blue the
//     mood and the music, green the newcomer, gold the metal,
//     navy the service, sage the herb and the wise person.
//     Every candidate stays open; nearby cue words and the
//     shape of the construction are counted as a lean, never a
//     ruling, unless the caller supplies their own knowledge.
//
// Descriptive, never prescriptive: a passage of nothing but
// basic color words, a passage dense with paint-chart shades,
// gray spelled grey beside gray spelled gray, and a hue named
// for a fruit are all textures this module can name and count.
// It produces no quality verdict, no palette advice, and no
// suggested replacements; the shade and compound listings name
// how a family can be worded, not how a passage ought to word
// it. Temperature and tone are neighborhoods a name tends to
// sit in, not measurements: no hex value is claimed for any
// word, because a color word in prose points at a range a
// reader pictures, not a swatch.
//
// Honesty rules, mirroring numberDepth.ts:
// - A spelling with a color reading is not proof the color
//   reading is the one at work ("orange juice", "she rose",
//   "the navy sailed"). Such occurrences are labelled
//   ambiguous candidates, counted apart from settled color
//   forms, and can be left out by the caller.
// - A capitalized color word mid-sentence may be a given name
//   (Amber, Jade, Violet arrived). That possibility is flagged
//   as a candidate reading, never asserted.
// - An unknown hyphenated compound ending in a known hue
//   (harbor-blue) is flagged as a candidate compound: the
//   shape suggests color work, the catalog cannot confirm it.
// - Profiles state their shares and their small-sample status,
//   so three color words are never dressed up as a palette.
// - The caller's own color lexicon wins over the built-in
//   catalog form for form: a coined or fictional hue is the
//   writer's to tag, exactly as in numberDepth.ts.
//
// Scope: English color wording. Color as a topic word itself
// ("the color of the dress" with no hue named) is not counted,
// and neither are light words with no hue attached (bright,
// dark, pale standing alone). Pure functions only: no storage,
// no DOM, no clock, no randomness.
// PRIVACY: same limit as codex.ts — callers must not compute or
// store color profiles for locked private documents.

import { clampLimit } from "./modes";

// ---------------------------------------------------------------------------
// Vocabulary of the model
// ---------------------------------------------------------------------------

/** Built-in tables are hand-authored guidance; usage moves. */
export const COLOR_TABLES_VERSION = "color-depth-1";
export const COLOR_TABLES_REVIEW_DUE = "2027-12-29";

/** The five kinds of color wording this module distinguishes. */
export type ColorKind =
  | "basic"
  | "shade"
  | "compound"
  | "neutral"
  | "metallic";

export const COLOR_KINDS: readonly ColorKind[] = [
  "basic", "shade", "compound", "neutral", "metallic",
];

export interface ColorKindInfo {
  kind: ColorKind;
  label: string;
  description: string;
}

export const COLOR_KIND_INFO: readonly ColorKindInfo[] = [
  { kind: "basic", label: "Basic", description: "The broad hue words a language reaches for first: red, blue, green, gray. Each one covers a wide neighborhood, and readers fill in the exact shade from the scene around it." },
  { kind: "shade", label: "Named shade", description: "A narrower name inside a family: crimson inside red, teal between blue and green, burgundy toward wine-dark red. The name pins the neighborhood tighter and often carries a borrowed object with it." },
  { kind: "compound", label: "Compound", description: "Two or more pieces sharing the naming: sky blue, blue-green, rose gold, jet black. One piece usually carries the hue and the other carries the picture, the place, or the neighboring hue." },
  { kind: "neutral", label: "Neutral", description: "The low-hue wording of walls, cloth, and weather: beige, charcoal, taupe, greige. Neutrals name how little hue is present as much as which hue, and interiors and fashion keep minting new ones." },
  { kind: "metallic", label: "Metallic", description: "Color named for a metal and its shine: gold, silver, bronze, pewter. The word points at a surface and a luster beside the hue, so the same spelling does material work elsewhere." },
];

/** The hue family a color word sits in. */
export type ColorFamily =
  | "red"
  | "orange"
  | "yellow"
  | "green"
  | "blue"
  | "purple"
  | "pink"
  | "brown"
  | "neutral";

export const COLOR_FAMILIES: readonly ColorFamily[] = [
  "red", "orange", "yellow", "green", "blue", "purple", "pink",
  "brown", "neutral",
];

export interface ColorFamilyInfo {
  family: ColorFamily;
  label: string;
  description: string;
}

export const COLOR_FAMILY_INFO: readonly ColorFamilyInfo[] = [
  { family: "red", label: "Red family", description: "Red and its named shades, from scarlet and vermilion at the bright end to burgundy, maroon, and oxblood at the dark end. The family borrows names from wine, blood, brick, and gems." },
  { family: "orange", label: "Orange family", description: "Orange between red and yellow: amber, apricot, peach, tangerine, terracotta. Fruit and earth supply most of the names, so the fruit reading is rarely far away." },
  { family: "yellow", label: "Yellow family", description: "Yellow and its shades: lemon, mustard, saffron, honey, gold. The family runs from pale butter to deep ochre, and several names are foods first and hues second." },
  { family: "green", label: "Green family", description: "Green from lime and mint through emerald and jade to pine and moss. Plants, gems, and places name the shades, and teal and turquoise lean this family toward blue." },
  { family: "blue", label: "Blue family", description: "Blue from powder and sky through azure and cobalt to navy and midnight. Sky, sea, cloth, and gems supply the names, and the plain word also carries mood and music." },
  { family: "purple", label: "Purple family", description: "Purple and violet between blue and red: lavender, lilac, mauve, plum, amethyst. Flowers and fruit name the pale end; the deep end borrows from wine and cloth." },
  { family: "pink", label: "Pink family", description: "Pink as its own family rather than pale red: rose, blush, coral, salmon, magenta, fuchsia. Flowers, fish, and printing ink all lend names here." },
  { family: "brown", label: "Brown family", description: "Brown from sand and camel through caramel and chestnut to chocolate and umber. Earth pigments, wood, and food name most of the shades." },
  { family: "neutral", label: "Neutral family", description: "Black, white, gray, and the low-hue wording between them: cream, ivory, beige, taupe, charcoal, slate. The family names lightness and the near-absence of hue." },
];

/**
 * The social weather a color word tends to travel in. A
 * register note describes where readers usually meet a form;
 * using it elsewhere is a choice with an effect.
 */
export type ColorRegister =
  | "neutral"
  | "everyday"
  | "literary"
  | "formal"
  | "technical"
  | "commercial"
  | "archaic";

export const COLOR_REGISTERS: readonly ColorRegister[] = [
  "neutral", "everyday", "literary", "formal", "technical",
  "commercial", "archaic",
];

export interface ColorRegisterInfo {
  register: ColorRegister;
  label: string;
  description: string;
}

export const COLOR_REGISTER_INFO: readonly ColorRegisterInfo[] = [
  { register: "neutral", label: "Neutral", description: "At home in most written registers: red, blue, gray, navy. The wording reads as plain description rather than voice." },
  { register: "everyday", label: "Everyday", description: "Kitchen, garden, and wardrobe naming: peach, mint, chocolate, denim. The borrowed object is one the reader has handled, so the shade arrives with a picture attached." },
  { register: "literary", label: "Literary", description: "Wording chosen for sound and atmosphere: cerulean, vermilion, heliotrope, oxblood. The name does scene-setting work beside its hue work." },
  { register: "formal", label: "Formal", description: "Ceremony, heraldry, and official dress: cardinal, royal blue, ivory, platinum. The color arrives with rank or occasion attached." },
  { register: "technical", label: "Technical", description: "Pigment, printing, and specification naming: cyan, magenta, ultramarine, viridian, umber. These names come from the paint box and the press, and they pin a hue for people who mix it." },
  { register: "commercial", label: "Commercial", description: "Fashion, interiors, and product naming: greige, oatmeal, mushroom, millennial pink. New neutrals and seasonal shades are coined here first, and the name itself is part of the selling." },
  { register: "archaic", label: "Archaic", description: "Older color dress: puce, ecru, aubergine in some rooms. The word marks a period voice or a deliberately old-fashioned narrator on sight." },
];

/** The temperature neighborhood a color name tends to sit in. */
export type ColorTemperature = "warm" | "cool" | "neutral";

export const COLOR_TEMPERATURES: readonly ColorTemperature[] = [
  "warm", "cool", "neutral",
];

export interface ColorTemperatureInfo {
  temperature: ColorTemperature;
  label: string;
  description: string;
}

export const COLOR_TEMPERATURE_INFO: readonly ColorTemperatureInfo[] = [
  { temperature: "warm", label: "Warm", description: "The red-orange-yellow side of the wheel and the browns and pinks that lean that way. Warm names borrow from fire, fruit, and earth more often than from sky and water." },
  { temperature: "cool", label: "Cool", description: "The blue-green-purple side of the wheel. Cool names borrow from sky, sea, ice, and shade, and several carry calm or distance with them in prose." },
  { temperature: "neutral", label: "Neutral temperature", description: "Grays, beiges, and low-hue wording that lean neither way until a modifier or a neighbor pushes them: warm gray and cool gray are both ordinary phrases." },
];

/** The lightness / saturation neighborhood a name tends to sit in. */
export type ColorTone =
  | "pale"
  | "light"
  | "mid"
  | "vivid"
  | "muted"
  | "deep"
  | "dark";

export const COLOR_TONES: readonly ColorTone[] = [
  "pale", "light", "mid", "vivid", "muted", "deep", "dark",
];

export interface ColorToneInfo {
  tone: ColorTone;
  label: string;
  description: string;
}

export const COLOR_TONE_INFO: readonly ColorToneInfo[] = [
  { tone: "pale", label: "Pale", description: "Near-white versions of a hue: blush, powder blue, celadon. The hue is a tint on a light ground, and the names often come from flowers and cloth." },
  { tone: "light", label: "Light", description: "Light but clearly hued: sky blue, mint, peach, sand. The color reads at a glance without carrying much weight in the scene." },
  { tone: "mid", label: "Mid", description: "The middle of the neighborhood, neither tint nor shade: the basic words live here, and so do olive, taupe, and slate." },
  { tone: "vivid", label: "Vivid", description: "Saturated and attention-taking: scarlet, cobalt, fuchsia, lime. Vivid names often come from pigments and gems, where the saturation is the point." },
  { tone: "muted", label: "Muted", description: "Grayed or dusted versions of a hue: mauve, sage, dusty rose, greige. The hue is present at low volume, and the names borrow from dried flowers and weathered surfaces." },
  { tone: "deep", label: "Deep", description: "Dark and saturated at once: burgundy, emerald, sapphire, indigo. The hue stays rich as the lightness drops, which is why gems and wine name so many of these." },
  { tone: "dark", label: "Dark", description: "Near-black versions of a hue: oxblood, midnight blue, charcoal, ebony. The hue shows at the edges, in good light, or beside a lighter neighbor." },
];

/** Where a color name was borrowed from, when it was borrowed. */
export type ColorNamingSource =
  | "hue"
  | "nature"
  | "food"
  | "gem"
  | "material"
  | "place"
  | "object"
  | "abstract";

export const COLOR_NAMING_SOURCES: readonly ColorNamingSource[] = [
  "hue", "nature", "food", "gem", "material", "place", "object",
  "abstract",
];

export interface ColorNamingSourceInfo {
  source: ColorNamingSource;
  label: string;
  description: string;
}

export const COLOR_NAMING_SOURCE_INFO: readonly ColorNamingSourceInfo[] = [
  { source: "hue", label: "Hue word", description: "The name is the hue itself or a blend of hue words: red, blue-green, gray. Nothing is borrowed, so no second picture arrives with the color." },
  { source: "nature", label: "Nature", description: "Borrowed from a plant, animal, sky, or landscape: rose, moss, sky blue, salmon. The living thing stays faintly in view behind the shade." },
  { source: "food", description: "Borrowed from something eaten or drunk: peach, chocolate, mustard, wine, cream. Food names are everyday and appetizing, and the food reading is always nearby.", label: "Food and drink" },
  { source: "gem", label: "Gem and stone", description: "Borrowed from a mineral: ruby, emerald, sapphire, turquoise, slate. Gem names promise saturation and value beside the hue." },
  { source: "material", label: "Material and cloth", description: "Borrowed from a substance or fabric: ivory, denim, khaki, charcoal, gold. The texture of the material travels with the color." },
  { source: "place", label: "Place", description: "Borrowed from a region or its produce: burgundy, sienna, ultramarine, aubergine in some rooms. The geography is usually invisible to modern readers, but it dates the name." },
  { source: "object", label: "Object", description: "Borrowed from a made thing: brick red, powder blue, jet black, navy. The object's surface is the reference swatch the name points at." },
  { source: "abstract", label: "Abstract coinage", description: "Coined for the shade itself, often commercially: greige, millennial pink, hot pink. The name describes an effect or a moment rather than a thing." },
];

/** Finer surface dress of a color form in a passage. */
export type ColorFormStyle =
  | "plain-word"
  | "spaced-compound"
  | "hyphenated-compound"
  | "modifier-phrase"
  | "ish-derived"
  | "comparative-derived"
  | "colored-compound"
  | "descriptive-compound"
  | "candidate-compound";

export const COLOR_FORM_STYLES: readonly ColorFormStyle[] = [
  "plain-word", "spaced-compound", "hyphenated-compound",
  "modifier-phrase", "ish-derived", "comparative-derived",
  "colored-compound", "descriptive-compound", "candidate-compound",
];

/**
 * Shade-phrase modifiers and the direction each one pushes a
 * hue. A modifier names a move inside the family, so "pale
 * blue" and "deep blue" are two neighborhoods of one basic.
 */
export type ModifierDirection =
  | "lightens"
  | "deepens"
  | "brightens"
  | "mutes"
  | "warms"
  | "cools";

export const MODIFIER_DIRECTIONS: readonly ModifierDirection[] = [
  "lightens", "deepens", "brightens", "mutes", "warms", "cools",
];

export const COLOR_MODIFIERS: Readonly<Record<string, ModifierDirection>> = {
  pale: "lightens", light: "lightens", soft: "lightens",
  pastel: "lightens", powder: "lightens", icy: "lightens",
  faded: "lightens", washed: "lightens",
  dark: "deepens", deep: "deepens", rich: "deepens",
  inky: "deepens", smoky: "deepens",
  bright: "brightens", vivid: "brightens", electric: "brightens",
  neon: "brightens", hot: "brightens", glowing: "brightens",
  muted: "mutes", dusty: "mutes", dull: "mutes",
  grayed: "mutes", greyed: "mutes", weathered: "mutes",
  warm: "warms", golden: "warms",
  cool: "cools", steely: "cools",
};

/** One reading a color spelling can carry. Several = ambiguous. */
export interface ColorSense {
  /** Stable id within the entry, e.g. "hue", "fruit", "mood". */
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

export interface ColorCatalogEntry {
  /** Stable id, e.g. "red", "sky-blue", "greige". */
  id: string;
  /** Canonical display form, e.g. "sky blue", "blue-green". */
  display: string;
  /** Other surface spellings seen ("grey", "ocher", "blues"). */
  variants: readonly string[];
  kind: ColorKind;
  /** Primary hue family. */
  family: ColorFamily;
  /** Every family the name sits between (teal: green and blue). */
  families: readonly ColorFamily[];
  /**
   * The basic hue this name is a shade or compound of, when one
   * basic carries it ("crimson" -> "red", "sky blue" -> "blue").
   * Null for basics, neutrals, metallics, and hue-hue blends.
   */
  baseColor: string | null;
  /** Pieces of a compound ("sky blue" -> ["sky", "blue"]). */
  components: readonly string[];
  temperature: ColorTemperature;
  tone: ColorTone;
  namingSource: ColorNamingSource;
  register: ColorRegister;
  /** Authored gloss of the hue reading, in this module's words. */
  gloss: string;
  /** Every reading this spelling commonly carries. */
  senses: readonly ColorSense[];
  /** Register / usage note, in plain terms. Descriptive only. */
  note: string;
  /** Ambiguity note, when one spelling carries several readings. */
  ambiguityNote?: string;
}

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

const FAMILY_TEMPERATURE: Record<ColorFamily, ColorTemperature> = {
  red: "warm", orange: "warm", yellow: "warm", green: "cool",
  blue: "cool", purple: "cool", pink: "warm", brown: "warm",
  neutral: "neutral",
};

// ---------------------------------------------------------------------------
// Authored senses: the other work a color spelling does
// ---------------------------------------------------------------------------

function sense(
  id: string, label: string, gloss: string, cues: readonly string[] = [],
): ColorSense {
  return { id, label, gloss, cues };
}

/** Words that tend to travel with a hue reading of any spelling. */
const HUE_CUES: readonly string[] = [
  "color", "colour", "shade", "hue", "tone", "paint", "painted",
  "dress", "shirt", "walls", "wall", "sky", "light", "wore",
  "wearing", "cloth", "fabric", "ribbon", "ink", "glow",
];

/**
 * Non-hue readings, by display form. The hue reading is built
 * from the entry's gloss and always listed first; these are the
 * readings that pull a spelling away from the palette.
 */
const OTHER_SENSES: Record<string, readonly ColorSense[]> = {
  red: [
    sense("debt", "in debt", "owing money, as in in the red; a ledger state, not a hue",
      ["in", "debt", "ledger", "account", "bank", "owed"]),
    sense("anger", "anger", "flushed temper, as in seeing red",
      ["seeing", "saw", "face", "flushed", "angry", "temper"]),
  ],
  orange: [
    sense("fruit", "fruit", "the round citrus fruit, eaten or juiced",
      ["juice", "ate", "eat", "peeled", "peel", "grove", "segment", "segments", "breakfast"]),
  ],
  yellow: [
    sense("cowardly", "cowardly (dated slang)", "timid or cowardly in older slang, as in yellow-bellied",
      ["bellied", "coward", "afraid", "streak", "backed"]),
  ],
  green: [
    sense("inexperienced", "inexperienced", "new to the work and unseasoned, as in a green recruit",
      ["recruit", "new", "rookie", "fresh", "still", "horns"]),
    sense("environmental", "environmental", "concerned with protecting the natural world, as in green energy",
      ["energy", "policy", "movement", "party", "building", "power"]),
    sense("vegetables", "vegetables", "leafy vegetables served as a dish, in the plural greens",
      ["greens", "ate", "cooked", "plate", "collard", "mustard"]),
    sense("sickly", "sickly", "pale with nausea, as in green around the gills",
      ["gills", "sick", "nauseous", "looked", "felt"]),
  ],
  blue: [
    sense("mood", "low mood", "sad or melancholy, as in feeling blue",
      ["feeling", "felt", "mood", "sad", "lonely", "low"]),
    sense("music", "music", "the blues: the music, its songs, and its feeling, in the plural",
      ["blues", "guitar", "sang", "song", "played", "band", "harmonica"]),
  ],
  purple: [
    sense("ornate-prose", "ornate writing", "writing dressed past its subject, as in purple prose",
      ["prose", "passage", "writing", "paragraph", "patch"]),
  ],
  pink: [
    sense("health", "good health", "peak condition, as in in the pink",
      ["in", "health", "condition", "feeling"]),
    sense("shears", "pinking shears", "the zigzag cut of pinking shears on cloth edges",
      ["shears", "edge", "edges", "cut", "zigzag"]),
  ],
  brown: [
    sense("verb", "verb: to cook brown", "to cook until the surface browns, as in brown the butter",
      ["butter", "pan", "meat", "onions", "skillet", "heat"]),
  ],
  black: [
    sense("profit", "in profit", "solvent, as in in the black; a ledger state",
      ["in", "ledger", "account", "books", "solvent"]),
  ],
  white: [
    sense("lie", "white lie", "a small social untruth told to spare feelings",
      ["lie", "lied", "told", "small", "harmless"]),
    sense("egg-laundry", "egg white / laundry", "the clear part of an egg, or pale laundry sorted together, in the plural whites",
      ["egg", "eggs", "whites", "laundry", "wash", "yolk"]),
  ],
  gray: [
    sense("uncertain-area", "uncertain area", "a zone with no clear rule, as in a gray area",
      ["area", "zone", "between", "rules", "legal"]),
    sense("aging", "aging hair", "hair losing its pigment with age, as in going gray",
      ["hair", "going", "went", "temples", "beard"]),
  ],
  violet: [
    sense("flower", "flower", "the small spring flower, usually purple or white",
      ["flower", "flowers", "picked", "garden", "bloom", "shrinking"]),
  ],
  rose: [
    sense("flower", "flower", "the garden flower with layered petals and thorns",
      ["flower", "flowers", "garden", "petals", "thorns", "bush", "bouquet"]),
    sense("verb", "verb: past of rise", "went up or stood, as in she rose from the chair",
      ["from", "chair", "stood", "early", "sun", "above", "seat"]),
  ],
  coral: [
    sense("sea-animal", "sea animal / reef", "the marine animal and the reef structure it builds",
      ["reef", "sea", "ocean", "diver", "atoll", "polyps"]),
  ],
  salmon: [
    sense("fish", "fish", "the migratory fish, eaten fresh or smoked",
      ["fish", "river", "smoked", "fillet", "spawn", "upstream", "ate"]),
  ],
  burgundy: [
    sense("wine", "wine", "the red wine, and the region it is named for",
      ["wine", "glass", "bottle", "vineyard", "poured", "drank"]),
  ],
  ruby: [
    sense("gem", "gem", "the red gemstone, cut and set in jewelry",
      ["gem", "ring", "stone", "jewel", "necklace", "slippers"]),
  ],
  cherry: [
    sense("fruit", "fruit / tree", "the stone fruit and the tree it grows on",
      ["pie", "tree", "blossom", "ate", "orchard", "pit", "bowl"]),
  ],
  wine: [
    sense("drink", "drink", "the fermented grape drink, poured by the glass",
      ["glass", "bottle", "poured", "drank", "cellar", "vineyard"]),
  ],
  cardinal: [
    sense("bird", "bird", "the crested red songbird",
      ["bird", "feeder", "sang", "crest", "branch", "winter"]),
    sense("cleric", "cleric", "a senior church official, and the rank itself",
      ["pope", "church", "conclave", "vatican", "priest"]),
  ],
  brick: [
    sense("building-block", "building block", "the fired clay block houses are built from",
      ["wall", "house", "laid", "mortar", "building", "chimney"]),
  ],
  amber: [
    sense("resin", "fossil resin", "fossilized tree resin, sometimes holding insects",
      ["fossil", "insect", "resin", "necklace", "preserved", "bead"]),
    sense("traffic-light", "traffic light", "the middle signal between green and red",
      ["light", "signal", "traffic", "stopped", "changed"]),
  ],
  peach: [
    sense("fruit", "fruit", "the soft stone fruit with fuzzy skin",
      ["ate", "pie", "orchard", "ripe", "pit", "juice", "cobbler"]),
  ],
  apricot: [
    sense("fruit", "fruit", "the small orange stone fruit, fresh or dried",
      ["ate", "dried", "jam", "orchard", "pit", "ripe"]),
  ],
  tangerine: [
    sense("fruit", "fruit", "the small loose-skinned citrus fruit",
      ["ate", "peeled", "peel", "segments", "grove", "juice"]),
  ],
  terracotta: [
    sense("clay", "fired clay", "the reddish-brown fired clay of pots and tiles",
      ["pot", "pots", "tile", "tiles", "clay", "planter", "roof"]),
  ],
  copper: [
    sense("metal", "metal", "the reddish metal of wire, pipes, and pennies",
      ["wire", "pipe", "pipes", "penny", "pennies", "kettle", "roof"]),
  ],
  lemon: [
    sense("fruit", "fruit", "the sour yellow citrus fruit",
      ["juice", "squeeze", "sour", "zest", "wedge", "tea", "slices"]),
    sense("faulty-product", "faulty product (slang)", "a purchase that keeps breaking, as in the car was a lemon",
      ["car", "bought", "broke", "dealer", "returned"]),
  ],
  mustard: [
    sense("condiment", "condiment / plant", "the sharp yellow condiment, and the plant its seeds come from",
      ["sandwich", "hot", "dog", "seeds", "jar", "spread"]),
  ],
  saffron: [
    sense("spice", "spice", "the costly orange-red spice from crocus threads",
      ["rice", "spice", "threads", "pinch", "cooked", "dish"]),
  ],
  honey: [
    sense("food", "food", "the sweet substance bees make, eaten by the spoonful",
      ["bee", "bees", "jar", "tea", "sweet", "spoon", "toast"]),
    sense("endearment", "endearment", "a term of address for someone dear",
      ["said", "dear", "darling", "come", "home"]),
  ],
  butter: [
    sense("food", "food", "the churned dairy spread, melted in a pan or on toast",
      ["toast", "pan", "melted", "bread", "churned", "stick"]),
  ],
  gold: [
    sense("metal", "metal", "the precious yellow metal, mined, coined, and worn",
      ["mine", "coin", "coins", "ring", "medal", "rush", "bar", "bars"]),
  ],
  emerald: [
    sense("gem", "gem", "the green gemstone, cut and set in jewelry",
      ["gem", "ring", "stone", "necklace", "jewel", "city"]),
  ],
  jade: [
    sense("stone", "stone", "the hard green stone carved into ornaments",
      ["carved", "stone", "statue", "pendant", "carving", "temple"]),
    sense("worn-out", "worn out (verb)", "to tire or dull with overuse, as in jaded",
      ["jaded", "tired", "appetite", "palate"]),
  ],
  olive: [
    sense("fruit", "fruit / tree", "the brined fruit and the long-lived tree it grows on",
      ["oil", "branch", "grove", "ate", "martini", "pit", "tree"]),
  ],
  mint: [
    sense("herb", "herb", "the aromatic herb of teas, candies, and garnishes",
      ["tea", "leaves", "candy", "gum", "garden", "sprig", "chocolate"]),
    sense("coinage", "coinage / condition", "the place coins are struck, or untouched condition, as in mint condition",
      ["condition", "coins", "coin", "struck", "fresh"]),
  ],
  sage: [
    sense("herb", "herb", "the gray-green culinary herb, dried or fresh",
      ["leaves", "stuffing", "butter", "dried", "garden", "sprig"]),
    sense("wise-person", "wise person", "a person of deep wisdom, consulted for counsel",
      ["wise", "wisdom", "counsel", "elder", "advice", "old"]),
  ],
  lime: [
    sense("fruit", "fruit", "the small green citrus fruit, squeezed into drinks",
      ["juice", "wedge", "squeeze", "drink", "zest", "slices"]),
    sense("mineral", "mineral", "the calcium compound spread on fields and used in mortar",
      ["quicklime", "mortar", "field", "spread", "kiln", "soil"]),
  ],
  moss: [
    sense("plant", "plant", "the low green plant carpeting stones and shade",
      ["stone", "stones", "grew", "carpet", "shade", "damp", "rock"]),
  ],
  pine: [
    sense("tree", "tree", "the evergreen conifer with needles and cones",
      ["tree", "trees", "needles", "cones", "forest", "wood", "scent"]),
    sense("verb", "verb: to yearn", "to long for someone or something absent",
      ["for", "away", "longed", "missed", "lost"]),
  ],
  teal: [
    sense("duck", "duck", "the small freshwater duck with a green head stripe",
      ["duck", "ducks", "pond", "marsh", "flew", "flock"]),
  ],
  turquoise: [
    sense("stone", "stone", "the blue-green mineral set in silver jewelry",
      ["stone", "ring", "necklace", "jewelry", "silver", "mined"]),
  ],
  navy: [
    sense("service", "naval service", "the sea-going armed service and its ships and sailors",
      ["sailed", "ship", "ships", "sailor", "sailors", "fleet", "joined", "officer"]),
  ],
  denim: [
    sense("fabric", "fabric", "the sturdy cotton twill jeans are cut from",
      ["jeans", "jacket", "fabric", "wore", "pants", "shirt"]),
  ],
  sapphire: [
    sense("gem", "gem", "the blue gemstone, cut and set in jewelry",
      ["gem", "ring", "stone", "necklace", "jewel"]),
  ],
  indigo: [
    sense("dye", "dye / plant", "the deep blue dye and the plant it was drawn from",
      ["dye", "dyed", "plant", "vat", "cloth", "jeans"]),
  ],
  slate: [
    sense("rock", "rock", "the layered rock split for roofs and writing boards",
      ["roof", "tile", "tiles", "quarry", "board", "split", "stone"]),
    sense("verb", "verb: to schedule", "to plan or list for a future date, as in slated for release",
      ["slated", "release", "scheduled", "candidate", "election"]),
  ],
  lavender: [
    sense("plant", "plant", "the fragrant purple-flowered herb, dried for sachets",
      ["sachet", "dried", "garden", "scent", "flowers", "sprig", "oil"]),
  ],
  lilac: [
    sense("plant", "plant", "the spring shrub with clustered fragrant blossoms",
      ["bush", "bloom", "blooms", "garden", "scent", "spring", "flowers"]),
  ],
  plum: [
    sense("fruit", "fruit", "the smooth-skinned stone fruit, fresh or dried into prunes",
      ["ate", "tree", "pie", "ripe", "pit", "jam", "prune"]),
    sense("choice", "choice (as in plum role)", "a desirable assignment, as in a plum role or job",
      ["role", "job", "assignment", "part", "post"]),
  ],
  orchid: [
    sense("flower", "flower", "the exotic flower grown in pots and greenhouses",
      ["flower", "pot", "greenhouse", "bloom", "petals", "grew"]),
  ],
  amethyst: [
    sense("gem", "gem", "the purple quartz gemstone",
      ["gem", "ring", "stone", "necklace", "crystal"]),
  ],
  eggplant: [
    sense("vegetable", "vegetable", "the glossy purple vegetable, roasted or fried",
      ["roasted", "fried", "recipe", "slices", "cooked", "garden"]),
  ],
  grape: [
    sense("fruit", "fruit", "the vine fruit eaten fresh or fermented into wine",
      ["vine", "bunch", "ate", "wine", "vineyard", "juice"]),
  ],
  chocolate: [
    sense("food", "food", "the cacao sweet, eaten in bars and melted into drinks",
      ["bar", "ate", "cake", "melted", "hot", "candy", "box"]),
  ],
  coffee: [
    sense("drink", "drink", "the brewed drink, poured by the cup",
      ["cup", "drank", "poured", "beans", "morning", "shop", "brewed"]),
  ],
  chestnut: [
    sense("tree-nut", "tree / nut", "the tree and its glossy brown nut, roasted in winter",
      ["tree", "roasted", "nuts", "roasting", "fire", "mare"]),
    sense("old-joke", "old joke", "a joke or story heard many times before",
      ["old", "joke", "story", "heard", "again"]),
  ],
  walnut: [
    sense("tree-nut", "tree / nut", "the tree, its wrinkled nut, and its dark timber",
      ["tree", "nuts", "wood", "table", "shelled", "timber"]),
  ],
  caramel: [
    sense("food", "food", "the cooked-sugar sweet, poured over desserts",
      ["sauce", "apple", "poured", "sweet", "candy", "dessert"]),
  ],
  cinnamon: [
    sense("spice", "spice", "the warm brown spice from bark, ground or in sticks",
      ["stick", "sticks", "rolls", "spice", "ground", "buns", "tea"]),
  ],
  hazel: [
    sense("tree-nut", "tree / nut", "the shrub and its small round nut",
      ["tree", "nuts", "hedge", "shrub", "coppice"]),
    sense("eye-color", "eye color", "the green-brown-gold coloring of eyes, as in hazel eyes",
      ["eyes", "eye", "gaze", "looked"]),
  ],
  sand: [
    sense("material", "material", "the loose grains of beaches and deserts",
      ["beach", "desert", "grains", "dunes", "shore", "castle"]),
    sense("verb", "verb: to smooth", "to rub a surface smooth with abrasive paper",
      ["paper", "sanded", "wood", "smooth", "floor"]),
  ],
  camel: [
    sense("animal", "animal", "the humped desert animal, ridden and loaded",
      ["desert", "hump", "rode", "caravan", "animal", "straw"]),
  ],
  khaki: [
    sense("fabric-uniform", "fabric / uniform", "the dust-colored cloth and the uniform cut from it",
      ["uniform", "pants", "trousers", "shorts", "soldier", "wore"]),
  ],
  cream: [
    sense("dairy", "dairy", "the rich top of milk, poured into coffee or whipped",
      ["coffee", "whipped", "poured", "milk", "sour", "ice"]),
    sense("best-part", "best part", "the finest portion, as in the cream of the crop",
      ["crop", "best", "top", "society"]),
  ],
  ivory: [
    sense("material", "material", "the hard white substance of tusks, carved and once used for keys",
      ["tusk", "tusks", "carved", "keys", "piano", "tower"]),
  ],
  charcoal: [
    sense("fuel-medium", "fuel / drawing medium", "the black carbon fuel, and the drawing stick made from it",
      ["grill", "fire", "drawing", "sketch", "burned", "stick"]),
  ],
  ash: [
    sense("residue", "residue / tree", "what a fire leaves behind, and the pale-barked tree",
      ["fire", "burned", "tree", "cigarette", "fell", "volcano", "wood"]),
  ],
  stone: [
    sense("material", "material / weight", "rock in pieces or blocks, and a unit of body weight",
      ["wall", "threw", "thrown", "building", "weighs", "bridge", "fruit"]),
  ],
  bone: [
    sense("anatomy", "anatomy", "the hard tissue of the skeleton, and a single piece of it",
      ["dog", "broke", "broken", "skeleton", "marrow", "picked"]),
  ],
  mushroom: [
    sense("fungus", "fungus", "the edible or wild fungus, picked and cooked",
      ["ate", "soup", "picked", "forest", "sliced", "cloud"]),
  ],
  oatmeal: [
    sense("food", "food", "the cooked oat porridge eaten at breakfast",
      ["ate", "bowl", "breakfast", "cookies", "cooked", "spoon"]),
  ],
  pearl: [
    sense("gem", "gem", "the lustrous bead formed inside an oyster shell",
      ["necklace", "oyster", "string", "earrings", "diver", "gates"]),
  ],
  ebony: [
    sense("wood", "wood", "the dense black timber used for keys and carving",
      ["wood", "keys", "carved", "piano", "timber", "inlay"]),
  ],
  jet: [
    sense("material", "material", "the black fossilized wood polished for mourning jewelry",
      ["beads", "necklace", "brooch", "mourning", "polished"]),
    sense("aircraft-stream", "aircraft / stream", "the fast aircraft, and a narrow stream of water or air",
      ["plane", "flew", "stream", "water", "engine", "lag"]),
  ],
  smoke: [
    sense("vapor", "vapor", "what rises from a fire, seen and smelled",
      ["fire", "rose", "chimney", "smelled", "thick", "cleared"]),
  ],
  silver: [
    sense("metal", "metal", "the precious pale metal of coins, cutlery, and mirrors",
      ["coin", "coins", "spoon", "medal", "mirror", "ware", "lining"]),
  ],
  bronze: [
    sense("metal", "metal / sculpture", "the copper alloy, and a statue cast in it",
      ["statue", "cast", "medal", "age", "sculpture", "foundry"]),
  ],
  brass: [
    sense("metal", "metal", "the yellow alloy of instruments, fittings, and plaques",
      ["band", "instruments", "plaque", "fittings", "tacks", "section"]),
  ],
  platinum: [
    sense("metal", "metal", "the rare pale metal, and a record-sales milestone named for it",
      ["ring", "record", "album", "metal", "band", "went"]),
  ],
  pewter: [
    sense("metal", "metal", "the dull gray alloy of tankards and plates",
      ["tankard", "plate", "mug", "cast", "dishes"]),
  ],
  magenta: [
    sense("printing-ink", "printing ink", "one of the process inks in color printing",
      ["ink", "printing", "cyan", "yellow", "press", "cartridge"]),
  ],
  cyan: [
    sense("printing-ink", "printing ink", "the blue-green process ink in color printing",
      ["ink", "printing", "magenta", "press", "cartridge"]),
  ],
  chartreuse: [
    sense("liqueur", "liqueur", "the herbal liqueur, green or yellow, made by monks",
      ["liqueur", "glass", "monks", "bottle", "poured"]),
  ],
  sepia: [
    sense("pigment-photo", "pigment / photo tone", "the brown pigment, and the warm tone of old photographs",
      ["photograph", "photo", "photographs", "ink", "tone", "old"]),
  ],
  blush: [
    sense("verb-cosmetic", "verb / cosmetic", "to redden with embarrassment, and the cheek cosmetic",
      ["cheeks", "embarrassed", "felt", "brush", "powder", "made"]),
  ],
  fuchsia: [
    sense("plant", "plant", "the hanging garden plant with pink-purple blooms",
      ["plant", "hanging", "basket", "blooms", "garden", "flowers"]),
  ],
  raspberry: [
    sense("fruit", "fruit", "the soft red berry, picked and eaten",
      ["ate", "jam", "bush", "berries", "picked", "pie"]),
  ],
  aqua: [
    sense("water-prefix", "water (prefix)", "water itself in compounds, as in aqua aerobics or an aqua park",
      ["aerobics", "park", "lung", "vitae", "class"]),
  ],
  steel: [
    sense("metal", "metal", "the iron alloy of bridges, blades, and buildings",
      ["bridge", "blade", "mill", "beam", "beams", "drum", "guitar"]),
  ],
  canary: [
    sense("bird", "bird", "the small yellow songbird kept in cages and once in mines",
      ["bird", "cage", "sang", "mine", "coal", "song"]),
  ],
  flax: [
    sense("plant-fiber", "plant / fiber", "the blue-flowered plant and the fiber linen is woven from",
      ["linen", "fiber", "seed", "seeds", "woven", "field"]),
  ],
  mulberry: [
    sense("fruit-tree", "fruit / tree", "the dark berry and the tree silkworms feed on",
      ["tree", "berries", "silk", "bush", "ate", "leaves"]),
  ],
  puce: [
    sense("flea-origin", "flea-colored (origin)", "the old name points at a flea's coloring; the word itself is the period marker",
      ["flea", "old", "gown", "dress", "silk"]),
  ],
  taupe: [
    sense("mole-origin", "mole-colored (origin)", "the name points at a mole's coat; in use it is a gray-brown neutral",
      ["mole", "coat", "walls", "sofa", "paint"]),
  ],
  ecru: [
    sense("unbleached-cloth", "unbleached cloth", "the color of linen or silk before bleaching",
      ["linen", "silk", "cloth", "dress", "unbleached"]),
  ],
  greige: [
    sense("coined-neutral", "coined neutral", "a blend of gray and beige, coined for interiors and fashion",
      ["walls", "sofa", "interior", "paint", "room"]),
  ],
  "sky blue": [
    sense("sky-itself", "the sky itself", "the sky overhead, when the phrase names the thing rather than a shade of cloth or paint",
      ["overhead", "above", "clouds", "clear", "looked"]),
  ],
  "royal blue": [
    sense("royalty", "royalty", "the royal house or rank the shade is associated with",
      ["king", "queen", "crown", "palace", "regal"]),
  ],
  "rose gold": [
    sense("metal-alloy", "metal alloy", "the pink-toned gold alloy used in jewelry",
      ["ring", "watch", "jewelry", "alloy", "band", "necklace"]),
  ],
  "blood red": [
    sense("blood-itself", "blood itself", "actual blood, when the phrase names the substance rather than a shade",
      ["wound", "cut", "bled", "vein", "hands"]),
  ],
  "jet black": [
    sense("jet-material", "jet material", "the polished black fossil wood the compound is named for",
      ["beads", "necklace", "brooch", "polished"]),
  ],
  "snow white": [
    sense("snow-itself", "snow itself", "actual snow, when the phrase names the stuff on the ground",
      ["fell", "ground", "winter", "covered", "fields"]),
  ],
  "millennial pink": [
    sense("era-label", "era label", "the generational moment the shade was named for, beside the hue itself",
      ["generation", "era", "trend", "decade", "branding"]),
  ],
};

/** Spellings that also serve as given names when capitalized. */
const NAMEABLE: ReadonlySet<string> = new Set([
  "amber", "jade", "ruby", "violet", "rose", "hazel", "olive",
  "coral", "pearl", "ivory", "ebony", "scarlet", "sienna",
  "lilac", "lavender", "magnolia", "indigo", "azure", "blush",
]);

const NAME_SENSE = sense(
  "given-name", "given name",
  "a person's name spelled like the color, when the capital letter is doing name work",
  ["said", "arrived", "smiled", "laughed", "asked", "walked"],
);

// ---------------------------------------------------------------------------
// Authored catalog tables
// ---------------------------------------------------------------------------

interface EntrySpec {
  display: string;
  kind: ColorKind;
  family: ColorFamily;
  gloss: string;
  families?: readonly ColorFamily[];
  baseColor?: string | null;
  temperature?: ColorTemperature;
  tone?: ColorTone;
  source?: ColorNamingSource;
  register?: ColorRegister;
  variants?: readonly string[];
}

const basic = (
  display: string, family: ColorFamily, gloss: string,
  extra: Partial<EntrySpec> = {},
): EntrySpec => ({ display, kind: "basic", family, gloss, baseColor: null, ...extra });

const shade = (
  display: string, family: ColorFamily, gloss: string,
  extra: Partial<EntrySpec> = {},
): EntrySpec => ({
  display, kind: "shade", family, gloss,
  baseColor: family === "neutral" ? null : family,
  ...extra,
});

const neutralWord = (
  display: string, gloss: string, extra: Partial<EntrySpec> = {},
): EntrySpec => ({
  display, kind: "neutral", family: "neutral", gloss,
  baseColor: null, ...extra,
});

const metallicWord = (
  display: string, family: ColorFamily, gloss: string,
  extra: Partial<EntrySpec> = {},
): EntrySpec => ({
  display, kind: "metallic", family, gloss, baseColor: null,
  source: "material", tone: "mid", ...extra,
});

const compoundWord = (
  display: string, family: ColorFamily, gloss: string,
  extra: Partial<EntrySpec> = {},
): EntrySpec => ({ display, kind: "compound", family, gloss, ...extra });

const CATALOG_SPECS: readonly EntrySpec[] = [
  // Basics
  basic("red", "red", "the broad warm hue of ripe apples, stop signs, and fresh blood",
    { variants: ["reds", "reddish", "redder", "reddest"] }),
  basic("orange", "orange", "the hue between red and yellow, named for the fruit that wears it",
    { source: "food", variants: ["orangish", "orangey"] }),
  basic("yellow", "yellow", "the bright hue of lemons, yolks, and midday sun",
    { variants: ["yellowish", "yellower", "yellowest"] }),
  basic("green", "green", "the hue of living leaves and unripe fruit",
    { source: "nature", variants: ["greens", "greenish", "greener", "greenest"] }),
  basic("blue", "blue", "the hue of clear sky and deep water",
    { source: "nature", variants: ["blues", "bluish", "bluer", "bluest"] }),
  basic("purple", "purple", "the hue between blue and red, long tied to dye, cloth, and rank",
    { variants: ["purplish", "purpler"] }),
  basic("pink", "pink", "the pale-to-vivid red family English treats as a hue of its own",
    { variants: ["pinkish", "pinker", "pinkest"] }),
  basic("brown", "brown", "the dark warm hue of earth, bark, and baked crusts",
    { source: "nature", variants: ["brownish", "browner", "brownest"] }),
  basic("black", "neutral", "the darkest neutral, the near-absence of reflected light",
    { tone: "dark", variants: ["blackish", "blacker", "blackest"] }),
  basic("white", "neutral", "the lightest neutral, of snow, paper, and fresh paint",
    { tone: "pale", variants: ["whites", "whitish", "whiter", "whitest"] }),
  basic("gray", "neutral", "the mid neutral between black and white, spelled grey in much of the English-speaking world",
    { variants: ["grey", "grayish", "greyish", "grayer", "greyer", "grayest", "greyest"] }),

  // Red and pink shades
  shade("scarlet", "red", "a vivid red leaning toward orange, the red of uniforms and lettering",
    { tone: "vivid", register: "literary" }),
  shade("crimson", "red", "a deep red leaning toward blue, darker and cooler than scarlet",
    { tone: "deep" }),
  shade("vermilion", "red", "a brilliant orange-red pigment hue, named through the old word for the dye insect",
    { tone: "vivid", source: "material", register: "literary" }),
  shade("burgundy", "red", "a dark wine-red, deep enough to read almost brown in low light",
    { tone: "deep", source: "place" }),
  shade("maroon", "red", "a dark brownish red, the red of old uniforms and school colors",
    { tone: "dark" }),
  shade("oxblood", "red", "a very dark red with brown in it, named for the substance it resembles",
    { tone: "dark", source: "nature", register: "literary" }),
  shade("ruby", "red", "a saturated jewel red with blue in its depths",
    { tone: "vivid", source: "gem" }),
  shade("cherry", "red", "a bright clear red, the red of the ripe fruit's skin",
    { tone: "vivid", source: "food", register: "everyday" }),
  shade("raspberry", "red", "a deep pink-red, the red of the crushed berry",
    { tone: "deep", source: "food", register: "everyday" }),
  shade("brick", "red", "a muted earthy red, the red of fired clay walls",
    { tone: "muted", source: "object", register: "everyday" }),
  shade("rust", "red", "a brownish orange-red, the color iron takes as it oxidizes",
    { tone: "muted", source: "material", family: "orange", baseColor: "orange" }),
  shade("wine", "red", "a deep red with purple in it, the red in a poured glass",
    { tone: "deep", source: "food" }),
  shade("cardinal", "red", "a rich ceremonial red, named for robes and shared with a bird",
    { tone: "deep", register: "formal" }),
  shade("cerise", "red", "a clear pink-red, named through the French word for cherry",
    { tone: "vivid", source: "food", register: "commercial" }),
  shade("rose", "pink", "a soft pink-red, the pink of garden roses at their palest",
    { tone: "light", source: "nature", baseColor: "pink" }),
  shade("blush", "pink", "a very pale warm pink, barely past white",
    { tone: "pale", baseColor: "pink", register: "commercial" }),
  shade("coral", "pink", "a warm pink-orange, the pink of reef coral in sunlight",
    { tone: "vivid", source: "nature", baseColor: "pink", families: ["pink", "orange"] }),
  shade("salmon", "pink", "a pale orange-pink, the pink of the fish's flesh",
    { tone: "light", source: "nature", baseColor: "pink", families: ["pink", "orange"], register: "everyday" }),
  shade("magenta", "pink", "a vivid pink-purple, one of the printing primaries",
    { tone: "vivid", source: "abstract", baseColor: "pink", families: ["pink", "purple"], register: "technical" }),
  shade("fuchsia", "pink", "a saturated pink-purple, named for the hanging garden flower",
    { tone: "vivid", source: "nature", baseColor: "pink", families: ["pink", "purple"] }),

  // Orange and yellow shades
  shade("amber", "orange", "a warm golden orange, the color of fossil resin held to the light",
    { tone: "deep", source: "material" }),
  shade("apricot", "orange", "a pale warm orange with pink in it, the skin of the ripe fruit",
    { tone: "light", source: "food", register: "everyday" }),
  shade("peach", "orange", "a pale soft orange-pink, the blush on the fruit's cheek",
    { tone: "pale", source: "food", register: "everyday" }),
  shade("tangerine", "orange", "a vivid reddish orange, the peel of the small citrus",
    { tone: "vivid", source: "food", register: "everyday" }),
  shade("terracotta", "orange", "a muted earthy orange-brown, the color of unglazed fired clay",
    { tone: "muted", source: "material" }),
  shade("pumpkin", "orange", "a deep warm orange, the rind of the autumn squash",
    { tone: "deep", source: "food", register: "everyday" }),
  shade("ochre", "orange", "an earthy yellow-brown pigment hue, spelled ocher in American use",
    { tone: "muted", source: "material", register: "technical", variants: ["ocher"] }),
  shade("lemon", "yellow", "a clear bright yellow, the rind of the sour fruit",
    { tone: "vivid", source: "food", register: "everyday" }),
  shade("mustard", "yellow", "a muted brownish yellow, the condiment's deep gold",
    { tone: "muted", source: "food", register: "everyday" }),
  shade("saffron", "yellow", "a rich golden orange-yellow, the color the spice gives to rice",
    { tone: "vivid", source: "food", register: "literary" }),
  shade("honey", "yellow", "a warm translucent gold, the color in a jar held to a window",
    { tone: "light", source: "food", register: "everyday" }),
  shade("butter", "yellow", "a pale creamy yellow, soft as the spread it is named for",
    { tone: "pale", source: "food", register: "everyday" }),
  shade("citron", "yellow", "a muted greenish yellow, named for the thick-rinded citrus",
    { tone: "muted", source: "food", families: ["yellow", "green"] }),
  shade("canary", "yellow", "a bright clear yellow, the plumage of the cage bird",
    { tone: "vivid", source: "nature", register: "everyday" }),
  shade("flax", "yellow", "a pale straw yellow, the color of dressed linen fiber",
    { tone: "pale", source: "material", register: "literary" }),
  shade("chartreuse", "yellow", "a vivid yellow-green between lemon and lime, named for a liqueur",
    { tone: "vivid", source: "food", families: ["yellow", "green"], baseColor: null }),

  // Green shades
  shade("emerald", "green", "a deep saturated green, the green of the gem at its best",
    { tone: "deep", source: "gem" }),
  shade("jade", "green", "a cool muted green, the green of carved stone",
    { tone: "muted", source: "gem" }),
  shade("olive", "green", "a muted yellow-green gone gray-brown, the skin of the brined fruit",
    { tone: "muted", source: "food", temperature: "warm", register: "everyday" }),
  shade("mint", "green", "a pale cool green, fresh as the herb's leaf",
    { tone: "pale", source: "nature", register: "everyday" }),
  shade("sage", "green", "a grayed soft green, the color of the herb's dusty leaves",
    { tone: "muted", source: "nature", register: "commercial" }),
  shade("lime", "green", "a vivid yellow-green, the rind of the small citrus",
    { tone: "vivid", source: "food", temperature: "warm", register: "everyday" }),
  shade("moss", "green", "a deep muted green, the carpet on shaded stone",
    { tone: "deep", source: "nature" }),
  shade("pine", "green", "a dark blue-leaning green, the needles of the evergreen",
    { tone: "dark", source: "nature" }),
  shade("viridian", "green", "a cool blue-green pigment hue from the paint box",
    { tone: "deep", source: "material", register: "technical", families: ["green", "blue"] }),
  shade("malachite", "green", "a banded deep green, the polished mineral's swirling pattern",
    { tone: "deep", source: "gem", register: "literary" }),
  shade("pistachio", "green", "a pale muted green, the kernel inside the split shell",
    { tone: "pale", source: "food", register: "commercial" }),
  shade("celadon", "green", "a pale gray-green glaze hue, named through the pottery it coats",
    { tone: "pale", source: "object", register: "literary" }),
  shade("seafoam", "green", "a pale blue-green, the tint of foam on shallow water",
    { tone: "pale", source: "nature", families: ["green", "blue"], register: "commercial" }),
  shade("teal", "green", "a deep blue-green, named for the stripe on a small duck's head",
    { tone: "deep", source: "nature", families: ["green", "blue"], baseColor: null }),
  shade("turquoise", "green", "a bright blue-green, the mineral's sky-meets-sea hue",
    { tone: "vivid", source: "gem", families: ["green", "blue"], baseColor: null }),
  shade("aqua", "green", "a clear light blue-green, water in a shallow pool",
    { tone: "light", source: "nature", families: ["green", "blue"], baseColor: null, register: "commercial" }),

  // Blue shades
  shade("navy", "blue", "a very dark blue, the blue of naval uniforms",
    { tone: "dark", source: "object" }),
  shade("azure", "blue", "a bright clear blue, the blue of an unclouded sky in heraldry and verse",
    { tone: "vivid", source: "nature", register: "literary" }),
  shade("cobalt", "blue", "a saturated deep blue pigment hue, intense as glazed pottery",
    { tone: "vivid", source: "material", register: "technical" }),
  shade("cerulean", "blue", "a soft sky blue with gray in it, a painter's word for heaven's tint",
    { tone: "light", source: "nature", register: "literary" }),
  shade("indigo", "blue", "a deep blue leaning purple, the dye that colors denim",
    { tone: "deep", source: "material", families: ["blue", "purple"] }),
  shade("denim", "blue", "a muted workwear blue, faded at the seams",
    { tone: "muted", source: "material", register: "everyday" }),
  shade("sapphire", "blue", "a deep saturated blue, the gem's midnight brightness",
    { tone: "deep", source: "gem" }),
  shade("periwinkle", "blue", "a pale blue leaning purple, named for the trailing garden flower",
    { tone: "pale", source: "nature", families: ["blue", "purple"], baseColor: null }),
  shade("ultramarine", "blue", "a deep violet-leaning blue pigment, once ground from lapis across the sea",
    { tone: "deep", source: "material", register: "technical", families: ["blue", "purple"] }),
  shade("cyan", "blue", "a vivid green-leaning blue, one of the printing primaries",
    { tone: "vivid", source: "abstract", register: "technical", families: ["blue", "green"], baseColor: null }),
  shade("steel", "blue", "a grayed cool blue, the sheen of brushed metal",
    { tone: "muted", source: "material", temperature: "cool" }),
  shade("midnight", "blue", "a near-black blue, the sky at its darkest hour",
    { tone: "dark", source: "nature", register: "literary" }),

  // Purple shades
  shade("violet", "purple", "a blue-leaning purple, the flower's hue and the spectrum's edge",
    { tone: "mid", source: "nature", baseColor: "purple" }),
  shade("lavender", "purple", "a pale grayed purple, the dried flower's dusty tint",
    { tone: "pale", source: "nature" }),
  shade("lilac", "purple", "a pale pink-leaning purple, the spring blossom's cluster",
    { tone: "pale", source: "nature" }),
  shade("mauve", "purple", "a muted gray-purple, an early synthetic dye's dusty bloom",
    { tone: "muted", source: "material", register: "literary" }),
  shade("plum", "purple", "a deep red-leaning purple, the skin of the ripe fruit",
    { tone: "deep", source: "food", register: "everyday" }),
  shade("orchid", "purple", "a light pink-leaning purple, the exotic flower's petal",
    { tone: "light", source: "nature", register: "commercial" }),
  shade("amethyst", "purple", "a clear medium purple, the quartz gem's hue",
    { tone: "mid", source: "gem" }),
  shade("eggplant", "purple", "a very dark purple, the glossy skin of the vegetable; aubergine in British use",
    { tone: "dark", source: "food", variants: ["aubergine"] }),
  shade("grape", "purple", "a deep muted purple, the bloom on a bunch of dark fruit",
    { tone: "deep", source: "food", register: "everyday" }),
  shade("mulberry", "purple", "a dark red-purple, the ripe berry's stain",
    { tone: "deep", source: "nature", register: "literary" }),
  shade("heliotrope", "purple", "a pink-leaning purple named for the flower that turns to the sun",
    { tone: "mid", source: "nature", register: "archaic" }),
  shade("puce", "purple", "a dark brownish purple, an old name with a flea in its history",
    { tone: "dark", register: "archaic" }),

  // Brown shades
  shade("chocolate", "brown", "a deep warm brown, the bar broken open",
    { tone: "deep", source: "food", register: "everyday" }),
  shade("coffee", "brown", "a dark roasted brown, the brew in the cup",
    { tone: "dark", source: "food", register: "everyday" }),
  shade("chestnut", "brown", "a rich reddish brown, the polished shell of the nut",
    { tone: "deep", source: "nature", register: "everyday" }),
  shade("mahogany", "brown", "a deep red-brown, the polished timber's glow",
    { tone: "deep", source: "material" }),
  shade("umber", "brown", "a dark earth pigment brown, raw or burnt in the paint box",
    { tone: "dark", source: "material", register: "technical" }),
  shade("sienna", "brown", "a warm reddish earth brown, named for the Italian earth it was dug from",
    { tone: "muted", source: "place", register: "technical" }),
  shade("sepia", "brown", "a warm gray-brown, the tone of old photographs and cuttlefish ink",
    { tone: "muted", source: "material", register: "literary" }),
  shade("caramel", "brown", "a warm golden brown, cooked sugar at the pouring stage",
    { tone: "mid", source: "food", register: "everyday" }),
  shade("cinnamon", "brown", "a warm reddish mid-brown, the ground bark spice",
    { tone: "mid", source: "food", register: "everyday" }),
  shade("walnut", "brown", "a dark gray-brown, the timber and the husked nut",
    { tone: "dark", source: "nature" }),
  shade("hazel", "brown", "a green-gold brown, named for the nut and worn by eyes",
    { tone: "mid", source: "nature", families: ["brown", "green"], baseColor: null }),
  shade("sand", "brown", "a pale warm tan-brown, dry grains on a beach",
    { tone: "light", source: "nature", register: "everyday" }),
  shade("camel", "brown", "a warm mid-tan, the coat color of the desert animal and the classic coat",
    { tone: "mid", source: "nature", register: "commercial" }),
  shade("khaki", "brown", "a muted dust-brown with green in it, the uniform cloth's field tint",
    { tone: "muted", source: "material", families: ["brown", "green"], baseColor: null }),

  // Neutrals
  neutralWord("beige", "a pale warm gray-brown, the neutral of undyed wool and office walls",
    { tone: "light", temperature: "warm" }),
  neutralWord("tan", "a light warm brown, leather and sun-touched skin in one word",
    { tone: "light", temperature: "warm", source: "material", register: "everyday" }),
  neutralWord("cream", "a warm off-white with yellow in it, the top of the milk",
    { tone: "pale", temperature: "warm", source: "food" }),
  neutralWord("ivory", "a warm pale off-white, the tusk's polished surface",
    { tone: "pale", temperature: "warm", source: "material", register: "formal" }),
  neutralWord("charcoal", "a very dark gray, the fuel's matte black softened by ash",
    { tone: "dark", source: "material" }),
  neutralWord("slate", "a cool blue-gray, split rock on a roof",
    { tone: "muted", temperature: "cool", source: "material" }),
  neutralWord("taupe", "a gray-brown neutral between beige and gray, named for a mole's coat",
    { tone: "muted", source: "nature", register: "commercial" }),
  neutralWord("greige", "a gray-beige blend coined for interiors, neither warm nor cool for long",
    { tone: "light", source: "abstract", register: "commercial" }),
  neutralWord("ecru", "the pale beige-gray of unbleached linen",
    { tone: "pale", temperature: "warm", source: "material", register: "archaic" }),
  neutralWord("ash", "a pale cool gray, what a fire leaves when it is done",
    { tone: "light", temperature: "cool", source: "material" }),
  neutralWord("pearl", "a lustrous pale gray-white with a soft sheen",
    { tone: "pale", source: "gem", register: "formal" }),
  neutralWord("ebony", "a near-black brown-black, the dense timber's polish",
    { tone: "dark", temperature: "warm", source: "material", register: "literary" }),
  neutralWord("jet", "a deep glossy black, the fossil wood polished for mourning jewelry",
    { tone: "dark", source: "material", register: "literary" }),
  neutralWord("smoke", "a soft mid-gray with blue in it, woodsmoke against a winter sky",
    { tone: "muted", temperature: "cool", source: "nature", register: "literary" }),
  neutralWord("stone", "a cool mid-gray-beige, cut rock in a wall",
    { tone: "muted", source: "material", register: "commercial" }),
  neutralWord("bone", "a warm gray-white, old ivory's quieter cousin",
    { tone: "pale", temperature: "warm", source: "material", register: "commercial" }),
  neutralWord("mushroom", "a warm gray-brown neutral named in interiors for the fungus cap",
    { tone: "muted", temperature: "warm", source: "food", register: "commercial" }),
  neutralWord("oatmeal", "a pale warm gray-beige with flecks in it, the breakfast bowl's tint",
    { tone: "pale", temperature: "warm", source: "food", register: "commercial" }),
  neutralWord("magnolia", "a creamy warm white, the petal's blush at the base",
    { tone: "pale", temperature: "warm", source: "nature", register: "commercial" }),

  // Metallics
  metallicWord("gold", "yellow", "the warm yellow of the precious metal, shine included",
    { temperature: "warm", tone: "vivid" }),
  metallicWord("silver", "neutral", "the cool pale gray of the precious metal, shine included",
    { temperature: "cool", tone: "light" }),
  metallicWord("bronze", "brown", "a warm dark gold-brown, the cast alloy's patina",
    { temperature: "warm", tone: "deep" }),
  metallicWord("copper", "orange", "a warm reddish orange-brown, the metal of wire and kettles",
    { temperature: "warm", tone: "mid" }),
  metallicWord("brass", "yellow", "a muted golden yellow, the alloy of instruments and plaques",
    { temperature: "warm", tone: "muted" }),
  metallicWord("platinum", "neutral", "a cool pale gray-white, the rarer metal's quiet shine",
    { temperature: "cool", tone: "pale", register: "formal" }),
  metallicWord("pewter", "neutral", "a dull soft gray, the tankard alloy's matte surface",
    { temperature: "neutral", tone: "muted", register: "literary" }),

  // Compounds
  compoundWord("sky blue", "blue", "a light clear blue, the daytime sky overhead",
    { tone: "light", source: "nature", baseColor: "blue" }),
  compoundWord("navy blue", "blue", "the dark uniform blue with its family named outright",
    { tone: "dark", source: "object", baseColor: "blue" }),
  compoundWord("powder blue", "blue", "a pale soft blue, dusted rather than saturated",
    { tone: "pale", source: "object", baseColor: "blue", register: "commercial" }),
  compoundWord("baby blue", "blue", "a pale nursery blue, soft and warm-leaning for a blue",
    { tone: "pale", source: "abstract", baseColor: "blue", register: "everyday" }),
  compoundWord("royal blue", "blue", "a vivid deep blue with ceremony in its name",
    { tone: "vivid", source: "abstract", baseColor: "blue", register: "formal" }),
  compoundWord("midnight blue", "blue", "a near-black blue, the night sky before dawn",
    { tone: "dark", source: "nature", baseColor: "blue" }),
  compoundWord("forest green", "green", "a deep shaded green, the woods under a closed canopy",
    { tone: "deep", source: "nature", baseColor: "green" }),
  compoundWord("lime green", "green", "a vivid yellow-green with the citrus named in full",
    { tone: "vivid", source: "food", baseColor: "green", temperature: "warm", register: "everyday" }),
  compoundWord("olive green", "green", "the muted fruit-skin green with its family named outright",
    { tone: "muted", source: "food", baseColor: "green", temperature: "warm" }),
  compoundWord("mint green", "green", "a pale fresh green, the herb leaf in full",
    { tone: "pale", source: "nature", baseColor: "green", register: "everyday" }),
  compoundWord("emerald green", "green", "the deep gem green with its family named outright",
    { tone: "deep", source: "gem", baseColor: "green" }),
  compoundWord("sea green", "green", "a muted blue-leaning green, shallow water over sand",
    { tone: "muted", source: "nature", baseColor: "green", families: ["green", "blue"] }),
  compoundWord("kelly green", "green", "a vivid mid-green, a name from Irish tradition and team colors",
    { tone: "vivid", source: "abstract", baseColor: "green", register: "everyday" }),
  compoundWord("grass green", "green", "a clear mid-green, a lawn after rain",
    { tone: "mid", source: "nature", baseColor: "green", register: "everyday" }),
  compoundWord("blue-green", "green", "the blend hue between blue and green, teal's plain-spoken cousin",
    { tone: "mid", source: "hue", baseColor: null, families: ["blue", "green"] }),
  compoundWord("yellow-green", "green", "the blend hue between yellow and green, new leaves in sun",
    { tone: "mid", source: "hue", baseColor: null, families: ["yellow", "green"], temperature: "warm" }),
  compoundWord("red-orange", "orange", "the blend hue between red and orange, embers at their brightest",
    { tone: "vivid", source: "hue", baseColor: null, families: ["red", "orange"] }),
  compoundWord("hot pink", "pink", "a vivid saturated pink that takes the eye first",
    { tone: "vivid", source: "abstract", baseColor: "pink", register: "commercial" }),
  compoundWord("dusty rose", "pink", "a muted grayed pink, the flower after its peak",
    { tone: "muted", source: "nature", baseColor: "pink", register: "commercial" }),
  compoundWord("millennial pink", "pink", "a muted warm pink named for a generation's branding era",
    { tone: "muted", source: "abstract", baseColor: "pink", register: "commercial" }),
  compoundWord("rose gold", "pink", "a warm pink-toned gold, the jewelry alloy's blush",
    { tone: "light", source: "material", baseColor: null, families: ["pink", "yellow"] }),
  compoundWord("blood red", "red", "a deep vivid red, named for the substance itself",
    { tone: "deep", source: "nature", baseColor: "red" }),
  compoundWord("brick red", "red", "the muted clay red with its family named outright",
    { tone: "muted", source: "object", baseColor: "red" }),
  compoundWord("wine red", "red", "a deep purple-leaning red, the poured glass in full",
    { tone: "deep", source: "food", baseColor: "red" }),
  compoundWord("lemon yellow", "yellow", "a clear bright yellow with the fruit named in full",
    { tone: "vivid", source: "food", baseColor: "yellow", register: "everyday" }),
  compoundWord("mustard yellow", "yellow", "the muted condiment yellow with its family named outright",
    { tone: "muted", source: "food", baseColor: "yellow" }),
  compoundWord("jet black", "neutral", "a deep glossy black, the polished fossil wood in full",
    { tone: "dark", source: "material", baseColor: "black" }),
  compoundWord("snow white", "neutral", "a bright clean white, fresh snow in daylight",
    { tone: "pale", source: "nature", baseColor: "white" }),
  compoundWord("pearl white", "neutral", "a lustrous soft white with a sheen in it",
    { tone: "pale", source: "gem", baseColor: "white", register: "commercial" }),
  compoundWord("off-white", "neutral", "a white with a trace of gray, cream, or yellow in it",
    { tone: "pale", source: "abstract", baseColor: "white", register: "commercial" }),
  compoundWord("charcoal gray", "neutral", "a very dark gray with its family named outright, spelled charcoal grey in British use",
    { tone: "dark", source: "material", baseColor: "gray", variants: ["charcoal grey"] }),
  compoundWord("slate gray", "neutral", "a cool blue-gray with its family named outright, spelled slate grey in British use",
    { tone: "muted", temperature: "cool", source: "material", baseColor: "gray", variants: ["slate grey"] }),
];

const REGISTER_PHRASE: Record<ColorRegister, string> = {
  neutral: "It travels in neutral company, at home in most registers",
  everyday: "It is everyday naming, borrowed from something handled at home",
  literary: "It carries a literary flavor, chosen for sound beside hue",
  formal: "It carries a formal flavor, with ceremony attached",
  technical: "It is technical naming from the paint box and the press",
  commercial: "It is commercial naming from fashion and interiors",
  archaic: "It is older color dress, a period marker in modern prose",
};

const SOURCE_PHRASE: Record<ColorNamingSource, string> = {
  hue: "the name is the hue itself, with nothing borrowed",
  nature: "the name is borrowed from the living world",
  food: "the name is borrowed from food or drink",
  gem: "the name is borrowed from a gem or stone",
  material: "the name is borrowed from a material or cloth",
  place: "the name is borrowed from a place or its produce",
  object: "the name is borrowed from a made object",
  abstract: "the name was coined for the shade or its effect",
};

function buildEntry(spec: EntrySpec): ColorCatalogEntry {
  const register = spec.register ?? "neutral";
  const namingSource = spec.source ?? "hue";
  const components = spec.kind === "compound"
    ? spec.display.split(/[\s-]+/)
    : [spec.display];
  const senses: ColorSense[] = [
    sense("hue", "hue", spec.gloss, HUE_CUES),
    ...(OTHER_SENSES[spec.display] ?? []),
    ...(NAMEABLE.has(spec.display) ? [NAME_SENSE] : []),
  ];
  const familyLabel = COLOR_FAMILY_INFO
    .find((f) => f.family === spec.family)?.label ?? spec.family;
  return {
    id: slug(spec.display),
    display: spec.display,
    variants: spec.variants ?? [],
    kind: spec.kind,
    family: spec.family,
    families: spec.families ?? [spec.family],
    baseColor: spec.baseColor === undefined
      ? (spec.kind === "shade" && spec.family !== "neutral"
          ? spec.family
          : null)
      : spec.baseColor,
    components,
    temperature: spec.temperature ?? FAMILY_TEMPERATURE[spec.family],
    tone: spec.tone ?? "mid",
    namingSource,
    register,
    gloss: spec.gloss,
    senses,
    note:
      `${spec.display} sits in the ${familyLabel.toLowerCase()}: ` +
      `${spec.gloss}. ${REGISTER_PHRASE[register]}, and ` +
      `${SOURCE_PHRASE[namingSource]}.`,
    ...(senses.length > 1
      ? {
          ambiguityNote:
            `One spelling, ${senses.length} readings: ` +
            `${senses.map((s) => s.label).join(", ")}. ` +
            "Nearby words lean the reading; the candidates stay open in the counts.",
        }
      : {}),
  };
}

/** The authored catalog of color wording. */
export const COLOR_CATALOG: readonly ColorCatalogEntry[] =
  CATALOG_SPECS.map(buildEntry);

// ---------------------------------------------------------------------------
// Catalog access
// ---------------------------------------------------------------------------

/** Lowercase, unify apostrophes and hyphens: "Sky-Blue" -> "sky blue". */
export function normalizeColorForm(raw: string): string {
  return raw.trim().toLowerCase().replace(/[’]/g, "'")
    .replace(/[-_]+/g, " ").replace(/\s+/g, " ");
}

const CATALOG_BY_KEY = new Map<string, ColorCatalogEntry>();
for (const item of COLOR_CATALOG) {
  for (const form of [item.display, ...item.variants]) {
    const key = normalizeColorForm(form);
    if (!CATALOG_BY_KEY.has(key)) CATALOG_BY_KEY.set(key, item);
  }
}

/**
 * Catalog entry for a single catalogued spelling, or null.
 * Shade phrases ("pale blue") and candidate compounds
 * ("harbor-blue") are read by findColorForms / parseColorSurface,
 * not by this lookup.
 */
export function colorCatalogEntry(
  form: string,
): ColorCatalogEntry | null {
  const key = normalizeColorForm(form);
  if (!key) return null;
  return CATALOG_BY_KEY.get(key) ?? null;
}

export function colorsByKind(kind: ColorKind): ColorCatalogEntry[] {
  return COLOR_CATALOG.filter((item) => item.kind === kind);
}

export function colorsByFamily(
  family: ColorFamily,
): ColorCatalogEntry[] {
  return COLOR_CATALOG.filter((item) => item.families.includes(family));
}

export function colorsByRegister(
  register: ColorRegister,
): ColorCatalogEntry[] {
  return COLOR_CATALOG.filter((item) => item.register === register);
}

export function colorsByTemperature(
  temperature: ColorTemperature,
): ColorCatalogEntry[] {
  return COLOR_CATALOG.filter((item) => item.temperature === temperature);
}

export function colorsByTone(tone: ColorTone): ColorCatalogEntry[] {
  return COLOR_CATALOG.filter((item) => item.tone === tone);
}

export function colorsByNamingSource(
  source: ColorNamingSource,
): ColorCatalogEntry[] {
  return COLOR_CATALOG.filter((item) => item.namingSource === source);
}

/** Entries carrying more than one reading candidate. */
export function ambiguousColors(): ColorCatalogEntry[] {
  return COLOR_CATALOG.filter((item) => item.senses.length > 1);
}

/** Named shades and compounds built on one basic hue. */
export function shadesOf(baseColor: string): ColorCatalogEntry[] {
  const base = normalizeColorForm(baseColor);
  return COLOR_CATALOG.filter((item) => item.baseColor === base);
}

/** Compounds one component piece takes part in ("blue", "rose"). */
export function compoundsWith(component: string): ColorCatalogEntry[] {
  const piece = normalizeColorForm(component);
  return COLOR_CATALOG.filter(
    (item) => item.kind === "compound" && item.components.includes(piece),
  );
}

/** Names that sit between two families (teal, coral, blue-green). */
export function blendedColors(): ColorCatalogEntry[] {
  return COLOR_CATALOG.filter((item) => item.families.length > 1);
}

// ---------------------------------------------------------------------------
// Surface classification
// ---------------------------------------------------------------------------

export interface ColorSurface {
  surface: string;
  normalized: string;
  formStyle: ColorFormStyle;
  /** Letter pieces in the surface ("sky-blue" -> 2). */
  pieceCount: number;
  isHyphenated: boolean;
  /** Leading shade-phrase modifiers, when present. */
  modifiers: string[];
  /** True for hedged -ish / -ey forms (reddish, orangey). */
  isIshDerived: boolean;
  /** True for -colored / -coloured compounds. */
  isColoredCompound: boolean;
  /** Spelling variant in use ("grey", "ocher", "coloured"), else null. */
  spellingVariant: string | null;
}

const SPELLING_VARIANTS: Readonly<Record<string, string>> = {
  grey: "grey", greyish: "grey", greyer: "grey", greyest: "grey",
  ocher: "ocher", aubergine: "aubergine", coloured: "coloured",
};

const COMPARATIVE_FORMS: ReadonlySet<string> = new Set([
  "redder", "reddest", "bluer", "bluest", "greener", "greenest",
  "pinker", "pinkest", "browner", "brownest", "grayer", "greyer",
  "grayest", "greyest", "whiter", "whitest", "blacker", "blackest",
  "yellower", "yellowest", "purpler",
]);

/** Classify how a color surface is dressed, without valuing it. */
export function classifyColorSurface(surface: string): ColorSurface {
  const trimmed = surface.trim();
  const pieces = trimmed.toLowerCase().split(/[\s-]+/).filter(Boolean);
  const modifiers: string[] = [];
  for (const piece of pieces) {
    if (piece in COLOR_MODIFIERS && modifiers.length < pieces.length - 1) {
      modifiers.push(piece);
    } else break;
  }
  const last = pieces[pieces.length - 1] ?? "";
  const isColoredCompound = last === "colored" || last === "coloured";
  const isIshDerived = pieces.length === 1 &&
    (/(?:ish|ey)$/.test(last) && colorCatalogEntry(last) !== null);
  const spellingVariant = pieces
    .map((piece) => SPELLING_VARIANTS[piece])
    .find((variant) => variant !== undefined) ?? null;
  const catalogued = colorCatalogEntry(trimmed) !== null;
  const formStyle: ColorFormStyle = isColoredCompound
    ? "colored-compound"
    : isIshDerived
      ? "ish-derived"
      : pieces.length === 1 && COMPARATIVE_FORMS.has(last)
        ? "comparative-derived"
        : modifiers.length > 0 && !catalogued
          ? "modifier-phrase"
          : pieces.length <= 1
            ? "plain-word"
            : /-/.test(trimmed)
              ? "hyphenated-compound"
              : "spaced-compound";
  return {
    surface: trimmed,
    normalized: normalizeColorForm(trimmed),
    formStyle,
    pieceCount: pieces.length,
    isHyphenated: /[a-z]-[a-z]/i.test(trimmed),
    modifiers: catalogued ? [] : modifiers,
    isIshDerived,
    isColoredCompound,
    spellingVariant,
  };
}

// ---------------------------------------------------------------------------
// Caller lexicon: the writer's own color words win
// ---------------------------------------------------------------------------

export interface ColorLexiconEntry {
  /** Surface form as the writer writes it, e.g. "moon silver". */
  form: string;
  kind: ColorKind;
  family: ColorFamily;
  register: ColorRegister;
  temperature: ColorTemperature;
  /** The writer's own note about the form. */
  note?: string;
}

const LEXICON_KINDS = new Set<string>(COLOR_KINDS);
const LEXICON_FAMILIES = new Set<string>(COLOR_FAMILIES);
const LEXICON_REGISTERS = new Set<string>(COLOR_REGISTERS);
const LEXICON_TEMPERATURES = new Set<string>(COLOR_TEMPERATURES);

/**
 * Validate untrusted caller-lexicon data (saved JSON, imports).
 * Malformed rows are dropped, never repaired into guesses;
 * duplicate forms keep the first row, as the writer listed them.
 */
export function sanitizeColorLexicon(raw: unknown): ColorLexiconEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: ColorLexiconEntry[] = [];
  for (const row of raw) {
    if (typeof row !== "object" || row === null) continue;
    const r = row as Record<string, unknown>;
    const form = typeof r.form === "string" ? r.form.trim() : "";
    if (!form || form.length > 40) continue;
    const key = normalizeColorForm(form);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const family = LEXICON_FAMILIES.has(r.family as string)
      ? (r.family as ColorFamily)
      : "neutral";
    out.push({
      form,
      kind: LEXICON_KINDS.has(r.kind as string)
        ? (r.kind as ColorKind)
        : "shade",
      family,
      register: LEXICON_REGISTERS.has(r.register as string)
        ? (r.register as ColorRegister)
        : "neutral",
      temperature: LEXICON_TEMPERATURES.has(r.temperature as string)
        ? (r.temperature as ColorTemperature)
        : FAMILY_TEMPERATURE[family],
      ...(typeof r.note === "string" && r.note.trim()
        ? { note: r.note.trim().slice(0, 240) }
        : {}),
    });
    if (out.length >= 500) break;
  }
  return out;
}

export interface ColorOptions {
  /** The writer's own color words; they win over the catalog. */
  lexicon?: readonly ColorLexiconEntry[];
  /**
   * Caller knowledge resolving an ambiguous spelling in this
   * text: normalized form -> sense id or sense label. A lean
   * the caller asserts, recorded as theirs.
   */
  knownSenses?: Readonly<Record<string, string>>;
  /** Include candidate compounds (harbor-blue). Default true. */
  includeCandidates?: boolean;
  /**
   * Include ambiguous candidates whose hue reading is one of
   * several ("orange juice", "she rose"). Default true, counted
   * apart; false leaves only settled forms and ambiguous forms
   * whose construction settles the reading ("pale orange").
   */
  includeAmbiguousCandidates?: boolean;
}

// ---------------------------------------------------------------------------
// Tokenizing a passage
// ---------------------------------------------------------------------------

export interface ColorToken {
  text: string;
  normalized: string;
  start: number;
  end: number;
  lineIndex: number;
  sentenceIndex: number;
  sentenceInitial: boolean;
  capitalized: boolean;
  isAllCaps: boolean;
  isDigitForm: boolean;
  /** Lowercase hyphen pieces ("sky-blue" -> ["sky", "blue"]). */
  pieces: string[];
}

/**
 * Word and digit tokens with offsets. Hyphenated words stay
 * whole (sky-blue, blue-eyed, cream-colored), because the
 * punctuation is the evidence. Sentence indexes are a reading
 * aid read off terminal punctuation in the gaps.
 */
export function tokenizeColorText(text: string): ColorToken[] {
  const tokens: ColorToken[] = [];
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
  const pattern = /\d+(?:[.,]\d+)?|[A-Za-z]+(?:[-'’][A-Za-z]+)*/g;
  let match: RegExpExecArray | null;
  let sentenceIndex = 0;
  let previousEnd = 0;
  while ((match = pattern.exec(text)) !== null) {
    const gap = text.slice(previousEnd, match.index);
    const sentenceInitial = tokens.length === 0 ||
      /[.!?]["'’”)\]]*\s/.test(gap) || /\n\s*\n/.test(gap);
    if (tokens.length > 0 && sentenceInitial) sentenceIndex += 1;
    const isDigitForm = /^\d/.test(match[0]);
    tokens.push({
      text: match[0],
      normalized: match[0].toLowerCase(),
      start: match.index,
      end: match.index + match[0].length,
      lineIndex: lineOf(match.index),
      sentenceIndex,
      sentenceInitial,
      capitalized: /^[A-Z]/.test(match[0]),
      isAllCaps: /^[A-Z]{2,}$/.test(match[0].replace(/-/g, "")),
      isDigitForm,
      pieces: isDigitForm
        ? [match[0]]
        : match[0].toLowerCase().split("-"),
    });
    previousEnd = match.index + match[0].length;
  }
  return tokens;
}

// ---------------------------------------------------------------------------
// Occurrences in a passage
// ---------------------------------------------------------------------------

export interface ColorLean {
  /** Sense id the evidence leans toward, or null when open. */
  leaningSenseId: string | null;
  source: "caller-knowledge" | "construction" | "cue-words" | "open";
  /** Cue words counted near the form, per sense id. */
  cueCounts: Readonly<Record<string, number>>;
}

/** Where the color form sits in its clause, as a candidate reading. */
export type ColorPosition =
  | "attributive-candidate"
  | "predicative-candidate"
  | "standalone";

export const COLOR_POSITIONS: readonly ColorPosition[] = [
  "attributive-candidate", "predicative-candidate", "standalone",
];

export interface ColorOccurrence {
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
  kind: ColorKind;
  family: ColorFamily;
  families: readonly ColorFamily[];
  baseColor: string | null;
  components: readonly string[];
  /** Shade-phrase modifiers attached ("pale", "dusty"), in order. */
  modifiers: readonly string[];
  modifierDirections: readonly ModifierDirection[];
  formStyle: ColorFormStyle;
  temperature: ColorTemperature;
  tone: ColorTone;
  namingSource: ColorNamingSource;
  /** True when the catalog or the caller's lexicon knows the form. */
  known: boolean;
  /** Why an unknown form was flagged; null for known forms. */
  candidateReason: string | null;
  entryId: string | null;
  register: ColorRegister | null;
  gloss: string;
  senses: readonly ColorSense[];
  ambiguous: boolean;
  capitalized: boolean;
  /** Capitalized mid-sentence spelling that also serves as a name. */
  properNameCandidate: boolean;
  isHyphenated: boolean;
  /** Spelling variant in use ("grey", "coloured"), else null. */
  spellingVariant: string | null;
  position: ColorPosition;
  precedingWord: string | null;
  followingWord: string | null;
  /** Ambiguity reading; null when the form has one sense. */
  lean: ColorLean | null;
}

/** One word piece inside a token: hyphenated pieces keep offsets. */
interface WordPiece {
  word: string;
  tokenIndex: number;
  start: number;
  end: number;
  hyphenBefore: boolean;
  adjacentToPrevious: boolean;
}

function wordPieces(text: string, tokens: ColorToken[]): WordPiece[] {
  const pieces: WordPiece[] = [];
  tokens.forEach((token, tokenIndex) => {
    if (token.isDigitForm) return;
    let cursor = 0;
    token.pieces.forEach((piece, pieceIndex) => {
      const at = token.normalized.indexOf(piece, cursor);
      const previous = pieces[pieces.length - 1];
      let adjacent = false;
      if (pieceIndex > 0) {
        adjacent = true;
      } else if (previous && previous.tokenIndex === tokenIndex - 1) {
        const gap = text.slice(previous.end, token.start);
        adjacent = /^\s+$/.test(gap) && !/\n\s*\n/.test(gap) &&
          tokens[previous.tokenIndex].sentenceIndex === token.sentenceIndex;
      }
      pieces.push({
        word: piece,
        tokenIndex,
        start: token.start + at,
        end: token.start + at + piece.length,
        hyphenBefore: pieceIndex > 0,
        adjacentToPrevious: adjacent,
      });
      cursor = at + piece.length + 1;
    });
  });
  return pieces;
}

interface ResolvedColor {
  display: string;
  entryId: string | null;
  kind: ColorKind;
  family: ColorFamily;
  families: readonly ColorFamily[];
  baseColor: string | null;
  components: readonly string[];
  temperature: ColorTemperature;
  tone: ColorTone;
  namingSource: ColorNamingSource;
  register: ColorRegister | null;
  gloss: string;
  senses: readonly ColorSense[];
}

function resolvedFromEntry(entry: ColorCatalogEntry): ResolvedColor {
  return {
    display: entry.display,
    entryId: entry.id,
    kind: entry.kind,
    family: entry.family,
    families: entry.families,
    baseColor: entry.baseColor,
    components: entry.components,
    temperature: entry.temperature,
    tone: entry.tone,
    namingSource: entry.namingSource,
    register: entry.register,
    gloss: entry.gloss,
    senses: entry.senses,
  };
}

function lexiconEntry(item: ColorLexiconEntry): ColorCatalogEntry {
  const gloss = item.note ?? `the writer's own ${item.family} color word`;
  return {
    id: slug(item.form),
    display: normalizeColorForm(item.form),
    variants: [],
    kind: item.kind,
    family: item.family,
    families: [item.family],
    baseColor: null,
    components: normalizeColorForm(item.form).split(" "),
    temperature: item.temperature,
    tone: "mid",
    namingSource: "abstract",
    register: item.register,
    gloss,
    senses: [sense("hue", "hue", gloss, HUE_CUES)],
    note: gloss,
  };
}

interface ColorMatch {
  length: number;
  resolved: ResolvedColor;
  formStyle: ColorFormStyle;
  modifiers: string[];
  known: boolean;
  candidateReason: string | null;
  /** The construction itself leans the reading toward the hue. */
  construction: boolean;
  priority: number;
}

const DESCRIPTIVE_SUFFIXES: ReadonlySet<string> = new Set([
  "eyed", "haired", "bearded", "cheeked", "lipped", "nailed",
  "winged", "tailed", "feathered", "scaled", "furred", "bellied",
  "handed", "throated", "headed", "backed", "breasted", "legged",
  "horned", "maned", "coated", "painted", "stained", "dyed",
  "tinted", "toned", "striped", "spotted",
]);

const PREDICATIVE_LEADS: ReadonlySet<string> = new Set([
  "is", "was", "are", "were", "be", "been", "being", "looks",
  "looked", "seems", "seemed", "turned", "turns", "grew", "grows",
  "went", "goes", "became", "becomes", "stayed", "remained",
]);

const NON_ATTRIBUTIVE_FOLLOWERS: ReadonlySet<string> = new Set([
  "and", "or", "but", "in", "on", "at", "of", "to", "with", "for",
  "from", "by", "as", "than", "then", "now", "here", "there",
  "is", "was", "are", "were", "had", "has", "did", "does",
]);

interface SenseContext {
  display: string;
  surfacePieces: string[];
  components: readonly string[];
  previous: string[];
  next: string[];
  capitalized: boolean;
}

/**
 * Idiom-bound figurative senses are active only in their idiom;
 * concrete noun and verb senses (fruit, flower, gem, metal)
 * stay open wherever the spelling appears.
 */
function senseActive(id: string, ctx: SenseContext): boolean {
  const prev = ctx.previous;
  const next = ctx.next;
  const nearby = [...prev.slice(-3), ...next.slice(0, 3)];
  const prevEnds = (...words: string[]) =>
    words.every((word, k) => prev[prev.length - words.length + k] === word);
  switch (`${ctx.display}:${id}`) {
    case "red:debt":
    case "black:profit":
    case "pink:health":
      return prevEnds("in", "the");
    case "red:anger":
      return prevEnds("seeing") || prevEnds("saw");
    case "yellow:cowardly":
      return ctx.components.includes("bellied") ||
        nearby.includes("coward") || nearby.includes("streak");
    case "green:inexperienced":
      return ["recruit", "rookie", "horn"].includes(next[0] ?? "") ||
        prevEnds("still");
    case "green:environmental":
      return ["energy", "policy", "movement", "party", "building", "power"]
        .includes(next[0] ?? "");
    case "green:vegetables":
      return ctx.surfacePieces.includes("greens");
    case "green:sickly":
      return nearby.includes("gills") || nearby.includes("sick");
    case "blue:mood":
      return prevEnds("feeling") || prevEnds("felt") || next[0] === "mood";
    case "blue:music":
      return ctx.surfacePieces.includes("blues");
    case "purple:ornate-prose":
      return ["prose", "passage"].includes(next[0] ?? "");
    case "pink:shears":
      return next[0] === "shears";
    case "brown:verb":
      return prevEnds("to") ||
        (next[0] === "the" &&
          ["butter", "meat", "onions"].includes(next[1] ?? ""));
    case "white:lie":
      return next[0] === "lie";
    case "white:egg-laundry":
      return ctx.surfacePieces.includes("whites") || prevEnds("egg");
    case "gray:uncertain-area":
      return ["area", "zone"].includes(next[0] ?? "");
    case "gray:aging":
      return nearby.some((w) =>
        ["hair", "temples", "beard", "going", "went"].includes(w));
    case "aqua:water-prefix":
      return ["aerobics", "park", "lung", "class", "vitae"]
        .includes(next[0] ?? "");
    default:
      if (id === "given-name") return ctx.capitalized;
      return true;
  }
}

export function findColorForms(
  text: string,
  options: ColorOptions = {},
): ColorOccurrence[] {
  const tokens = tokenizeColorText(text);
  const pieces = wordPieces(text, tokens);
  const lexiconByKey = new Map<string, ColorCatalogEntry>();
  for (const item of sanitizeColorLexicon(options.lexicon ?? [])) {
    lexiconByKey.set(normalizeColorForm(item.form), lexiconEntry(item));
  }
  const lookup = (key: string): ColorCatalogEntry | null =>
    lexiconByKey.get(key) ?? CATALOG_BY_KEY.get(key) ?? null;

  const adjacentRun = (start: number, length: number): boolean => {
    for (let k = start + 1; k < start + length; k += 1) {
      if (!pieces[k]?.adjacentToPrevious) return false;
    }
    return start + length <= pieces.length;
  };
  const hyphenRun = (start: number, length: number): boolean => {
    for (let k = start + 1; k < start + length; k += 1) {
      if (!pieces[k]?.hyphenBefore) return false;
    }
    return true;
  };

  const matchesAt = (start: number, allowModifier: boolean): ColorMatch[] => {
    const out: ColorMatch[] = [];
    if (start >= pieces.length) return out;

    // Catalog / lexicon matches, longest first.
    for (let length = 3; length >= 1; length -= 1) {
      if (!adjacentRun(start, length)) continue;
      const words = pieces.slice(start, start + length).map((p) => p.word);
      const entry = lookup(words.join(" "));
      if (!entry) continue;
      // Hyphen-spelled compounds (blue-green, off-white) need
      // their hyphen; spaced, the pieces read as separate hues.
      if (length > 1 && entry.display.includes("-") &&
          !hyphenRun(start, length)) continue;
      const single = length === 1 ? words[0] : null;
      const formStyle: ColorFormStyle = single !== null &&
          COMPARATIVE_FORMS.has(single)
        ? "comparative-derived"
        : single !== null && /(?:ish|ey)$/.test(single) &&
            normalizeColorForm(entry.display) !== single
          ? "ish-derived"
          : length === 1
            ? "plain-word"
            : hyphenRun(start, length)
              ? "hyphenated-compound"
              : "spaced-compound";
      out.push({
        length,
        resolved: {
          ...resolvedFromEntry(entry),
          components: length === 1 ? words : entry.components,
        },
        formStyle,
        modifiers: [],
        known: true,
        candidateReason: null,
        construction: false,
        priority: 3,
      });
    }

    // Generic hedged forms: mauveish, tealish, navyish.
    const word = pieces[start].word;
    if (/(?:ish)$/.test(word) && !lookup(word)) {
      const stem = word.slice(0, -3);
      const entry = lookup(stem) ?? lookup(`${stem}e`);
      if (entry && stem.length >= 3) {
        out.push({
          length: 1,
          resolved: { ...resolvedFromEntry(entry), components: [word] },
          formStyle: "ish-derived",
          modifiers: [],
          known: true,
          candidateReason: null,
          construction: true,
          priority: 2,
        });
      }
    }

    // -colored / -coloured compounds.
    for (const length of [3, 2]) {
      if (!adjacentRun(start, length)) continue;
      const words = pieces.slice(start, start + length).map((p) => p.word);
      const last = words[length - 1];
      if (last !== "colored" && last !== "coloured") continue;
      const entry = lookup(words.slice(0, -1).join(" "));
      if (entry) {
        out.push({
          length,
          resolved: {
            ...resolvedFromEntry(entry),
            kind: "compound",
            components: [...entry.components, last],
          },
          formStyle: "colored-compound",
          modifiers: [],
          known: true,
          candidateReason: null,
          construction: true,
          priority: 2,
        });
      } else if (length === 2 && hyphenRun(start, length)) {
        out.push({
          length,
          resolved: {
            display: words.join("-"),
            entryId: null,
            kind: "compound",
            family: "neutral",
            families: ["neutral"],
            baseColor: null,
            components: words,
            temperature: "neutral",
            tone: "mid",
            namingSource: "abstract",
            register: null,
            gloss: `a hue named for ${words[0]}, which the catalog does not carry`,
            senses: [sense("hue", "hue",
              `a hue named for ${words[0]}, which the catalog does not carry`,
              HUE_CUES)],
          },
          formStyle: "colored-compound",
          modifiers: [],
          known: false,
          candidateReason:
            "candidate: -colored compound whose first piece is not catalogued",
          construction: true,
          priority: 0,
        });
      }
    }

    // Descriptive compounds and hue-hue blends, hyphenated.
    if (adjacentRun(start, 2) && hyphenRun(start, 2)) {
      const [first, second] = [pieces[start].word, pieces[start + 1].word];
      const firstEntry = lookup(first);
      const secondEntry = lookup(second);
      if (firstEntry && DESCRIPTIVE_SUFFIXES.has(second)) {
        out.push({
          length: 2,
          resolved: {
            ...resolvedFromEntry(firstEntry),
            kind: "compound",
            baseColor: firstEntry.kind === "basic"
              ? firstEntry.display
              : firstEntry.baseColor,
            components: [first, second],
          },
          formStyle: "descriptive-compound",
          modifiers: [],
          known: true,
          candidateReason: null,
          construction: false,
          priority: 2,
        });
      } else if (firstEntry && secondEntry &&
          firstEntry.display !== secondEntry.display &&
          !lookup(`${first} ${second}`)) {
        const families = [...new Set([
          ...firstEntry.families, ...secondEntry.families,
        ])];
        const gloss =
          `the blend hue between ${firstEntry.display} and ${secondEntry.display}`;
        out.push({
          length: 2,
          resolved: {
            display: `${first}-${second}`,
            entryId: null,
            kind: "compound",
            family: firstEntry.family,
            families,
            baseColor: null,
            components: [first, second],
            temperature: firstEntry.temperature === secondEntry.temperature
              ? firstEntry.temperature
              : "neutral",
            tone: "mid",
            namingSource: "hue",
            register: "neutral",
            gloss,
            senses: [sense("hue", "hue", gloss, HUE_CUES)],
          },
          formStyle: "hyphenated-compound",
          modifiers: [],
          known: true,
          candidateReason: null,
          construction: true,
          priority: 2,
        });
      }
    }

    // Candidate compounds: unknown piece + known hue, hyphenated.
    for (const length of [3, 2]) {
      if (!adjacentRun(start, length) || !hyphenRun(start, length)) continue;
      const words = pieces.slice(start, start + length).map((p) => p.word);
      const lastEntry = lookup(words[length - 1]);
      if (!lastEntry || lookup(words.join(" "))) continue;
      if (lookup(words[0]) || words[0] in COLOR_MODIFIERS) continue;
      if (DESCRIPTIVE_SUFFIXES.has(words[length - 1])) continue;
      const gloss =
        `a ${lastEntry.display} shade named for ${words.slice(0, -1).join(" ")}, ` +
        "which the catalog does not carry";
      out.push({
        length,
        resolved: {
          display: words.join("-"),
          entryId: null,
          kind: "compound",
          family: lastEntry.family,
          families: lastEntry.families,
          baseColor: lastEntry.kind === "basic"
            ? lastEntry.display
            : lastEntry.baseColor,
          components: words,
          temperature: lastEntry.temperature,
          tone: "mid",
          namingSource: "abstract",
          register: null,
          gloss,
          senses: [sense("hue", "hue", gloss, HUE_CUES)],
        },
        formStyle: "candidate-compound",
        modifiers: [],
        known: false,
        candidateReason:
          "candidate: hyphenated compound ending in a known hue, first piece not catalogued",
        construction: true,
        priority: 0,
      });
    }

    // Shade phrases: one or two modifiers + a color match.
    if (allowModifier) {
      for (const modifierCount of [2, 1]) {
        if (!adjacentRun(start, modifierCount + 1)) continue;
        const modifiers = pieces
          .slice(start, start + modifierCount).map((p) => p.word);
        if (!modifiers.every((m) => m in COLOR_MODIFIERS)) continue;
        // A catalogued compound starting here (dusty rose) is
        // already a match; the modifier reading stays available
        // for longer inner matches (pale dusty rose).
        for (const inner of matchesAt(start + modifierCount, false)) {
          out.push({
            length: modifierCount + inner.length,
            resolved: inner.resolved,
            formStyle: "modifier-phrase",
            modifiers,
            known: inner.known,
            candidateReason: inner.candidateReason,
            construction: true,
            priority: inner.resolved.kind === "compound" ? 2 : 1,
          });
        }
      }
    }
    return out;
  };

  const occurrences: ColorOccurrence[] = [];
  let i = 0;
  while (i < pieces.length) {
    let matches = matchesAt(i, true);
    if (options.includeCandidates === false) {
      matches = matches.filter((m) => m.known);
    }
    if (matches.length === 0) {
      i += 1;
      continue;
    }
    matches.sort((a, b) =>
      b.length - a.length || b.priority - a.priority);
    const match = matches[0];
    const firstPiece = pieces[i];
    const lastPiece = pieces[i + match.length - 1];
    const surface = text.slice(firstPiece.start, lastPiece.end);
    const surfacePieces = pieces
      .slice(i, i + match.length).map((p) => p.word);
    const previous = pieces.slice(Math.max(0, i - 6), i).map((p) => p.word);
    const next = pieces
      .slice(i + match.length, i + match.length + 6).map((p) => p.word);
    const firstToken = tokens[firstPiece.tokenIndex];
    const capitalized = firstToken.capitalized && !firstToken.isAllCaps;
    const properNameCandidate = capitalized &&
      !firstToken.sentenceInitial &&
      NAMEABLE.has(match.resolved.display);
    const senses = match.resolved.senses.filter((s) => senseActive(s.id, {
      display: match.resolved.display,
      surfacePieces,
      components: match.resolved.components,
      previous,
      next,
      capitalized,
    }));
    const ambiguous = senses.length > 1;

    let lean: ColorLean | null = null;
    if (ambiguous) {
      const cueCounts: Record<string, number> = Object.fromEntries(
        senses.map((s) => [s.id, 0]));
      const windowWords = [...previous, ...next];
      for (const s of senses) {
        for (const cue of s.cues) {
          cueCounts[s.id] += windowWords.filter((w) => w === cue).length;
        }
      }
      if (properNameCandidate && "given-name" in cueCounts) {
        cueCounts["given-name"] += 2;
      }
      const knownKey = [normalizeColorForm(surface),
        normalizeColorForm(match.resolved.display),
        match.resolved.entryId ?? ""]
        .find((key) => key && options.knownSenses?.[key] !== undefined);
      const knownValue = knownKey
        ? options.knownSenses?.[knownKey]
        : undefined;
      const knownSense = knownValue
        ? senses.find((s) => s.id === knownValue ||
            s.label.toLowerCase() === knownValue.toLowerCase())
        : undefined;
      const construction = match.construction ||
        ["color", "colour", "shade", "hue", "tone"]
          .includes(previous[previous.length - 1] ?? "") ||
        (previous[previous.length - 1] === "of" &&
          ["color", "colour", "shade", "hue", "tone"]
            .includes(previous[previous.length - 2] ?? "")) ||
        ["color", "colour"].includes(next[0] ?? "");
      if (knownSense) {
        lean = {
          leaningSenseId: knownSense.id,
          source: "caller-knowledge",
          cueCounts,
        };
      } else if (construction && senses.some((s) => s.id === "hue")) {
        lean = { leaningSenseId: "hue", source: "construction", cueCounts };
      } else {
        const ranked = [...senses].sort(
          (a, b) => (cueCounts[b.id] ?? 0) - (cueCounts[a.id] ?? 0));
        const top = ranked[0];
        const second = ranked[1];
        lean = top && (cueCounts[top.id] ?? 0) > 0 &&
            (cueCounts[top.id] ?? 0) > (cueCounts[second?.id ?? ""] ?? 0)
          ? { leaningSenseId: top.id, source: "cue-words", cueCounts }
          : { leaningSenseId: null, source: "open", cueCounts };
      }
    }

    const precedingWord = previous[previous.length - 1] ?? null;
    const followingWord = next[0] ?? null;
    const position: ColorPosition = precedingWord !== null &&
        PREDICATIVE_LEADS.has(precedingWord)
      ? "predicative-candidate"
      : followingWord !== null &&
          !NON_ATTRIBUTIVE_FOLLOWERS.has(followingWord) &&
          pieces[i + match.length]?.adjacentToPrevious
        ? "attributive-candidate"
        : "standalone";

    const occurrence: ColorOccurrence = {
      surface,
      normalized: normalizeColorForm(surface),
      display: match.resolved.display,
      start: firstPiece.start,
      end: lastPiece.end,
      lineIndex: firstToken.lineIndex,
      sentenceIndex: firstToken.sentenceIndex,
      sentenceInitial: firstToken.sentenceInitial,
      tokenIndexStart: firstPiece.tokenIndex,
      tokenIndexEnd: lastPiece.tokenIndex + 1,
      kind: match.resolved.kind,
      family: match.resolved.family,
      families: match.resolved.families,
      baseColor: match.resolved.baseColor,
      components: match.resolved.components,
      modifiers: match.modifiers,
      modifierDirections: match.modifiers
        .map((m) => COLOR_MODIFIERS[m]),
      formStyle: match.formStyle,
      temperature: match.resolved.temperature,
      tone: match.resolved.tone,
      namingSource: match.resolved.namingSource,
      known: match.known,
      candidateReason: match.candidateReason,
      entryId: match.resolved.entryId,
      register: match.resolved.register,
      gloss: match.resolved.gloss,
      senses,
      ambiguous,
      capitalized,
      properNameCandidate,
      isHyphenated: surface.includes("-"),
      spellingVariant: surfacePieces
        .map((piece) => SPELLING_VARIANTS[piece])
        .find((variant) => variant !== undefined) ?? null,
      position,
      precedingWord,
      followingWord,
      lean,
    };
    i += match.length;
    if (options.includeAmbiguousCandidates === false && ambiguous &&
        lean?.source !== "construction" &&
        lean?.source !== "caller-knowledge") {
      continue;
    }
    occurrences.push(occurrence);
  }
  return occurrences;
}

/**
 * Read one surface as a color form, or null when the surface
 * carries no single color reading this module can name:
 * parseColorSurface("pale blue") and ("sky-blue") read whole,
 * parseColorSurface("blue dress") does not.
 */
export function parseColorSurface(
  surface: string,
  options: ColorOptions = {},
): ColorOccurrence | null {
  const trimmed = surface.trim();
  if (!trimmed) return null;
  const occurrences = findColorForms(trimmed, options);
  if (occurrences.length !== 1) return null;
  const only = occurrences[0];
  return only.surface === trimmed ? only : null;
}

// ---------------------------------------------------------------------------
// Ambiguity aggregation
// ---------------------------------------------------------------------------

export interface ColorAmbiguity {
  key: string;
  display: string;
  occurrences: number;
  senses: readonly ColorSense[];
  /** Cue words counted across all occurrences, per sense id. */
  cueCounts: Readonly<Record<string, number>>;
  leaningSenseId: string | null;
  source: ColorLean["source"];
}

/**
 * The ambiguous forms in a passage, aggregated: every reading
 * stays listed, cue counts are summed across occurrences, and
 * a lean is reported only when one reading's cues strictly
 * lead, the construction settles it, or the caller supplied
 * knowledge.
 */
export function colorAmbiguities(
  text: string,
  options: ColorOptions = {},
): ColorAmbiguity[] {
  const occurrences = findColorForms(text, options)
    .filter((o) => o.ambiguous);
  const byKey = new Map<string, ColorAmbiguity>();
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
export const DEFAULT_COLOR_SMALL_SAMPLE_WORDS = 50;
/** Default evidence cap; counts always cover the whole text. */
export const DEFAULT_COLOR_MAX_EVIDENCE = 200;
/** Default word cap for one analysis; truncation is reported. */
export const DEFAULT_COLOR_MAX_WORDS = 60000;

export interface ColorProfileOptions extends ColorOptions {
  /** Evidence list cap (max 1000). Default 200; counts never capped. */
  maxEvidence?: number;
  /** Word cap for one analysis. Default 60000. */
  maxWords?: number;
  smallSampleWords?: number;
}

export interface ColorCount {
  value: string;
  count: number;
  per100Words: number | null;
  /** Share of all color occurrences, 0..1. */
  share: number | null;
}

export interface ColorFormCount {
  normalized: string;
  display: string;
  kind: ColorKind;
  family: ColorFamily;
  known: boolean;
  ambiguous: boolean;
  count: number;
  /** Surface spellings seen, e.g. ["gray", "grey"]. */
  surfaces: string[];
}

export interface ColorProfile {
  totalWords: number;
  totalOccurrences: number;
  /** Occurrences whose hue reading is the only reading in view. */
  settledOccurrences: number;
  distinctForms: number;
  /** Occurrences per 100 words; null on an empty passage. */
  densityPer100Words: number | null;
  smallSample: boolean;
  truncated: boolean;
  byKind: ColorCount[];
  byFamily: ColorCount[];
  byRegister: ColorCount[];
  byTemperature: ColorCount[];
  byTone: ColorCount[];
  byFormStyle: ColorCount[];
  byNamingSource: ColorCount[];
  byPosition: ColorCount[];
  byForm: ColorFormCount[];
  /** Families present, in catalog family order. */
  familiesPresent: ColorFamily[];
  /** Distinct families present: the breadth of the palette in view. */
  familyBreadth: number;
  /** Most frequent primary family, or null when no color forms. */
  dominantFamily: ColorFamily | null;
  /** Share of occurrences in each temperature, 0..1; null when none. */
  warmShare: number | null;
  coolShare: number | null;
  neutralTemperatureShare: number | null;
  /** Share of occurrences that are basics / compounds, 0..1. */
  basicShare: number | null;
  compoundShare: number | null;
  modifierOccurrences: number;
  hyphenatedOccurrences: number;
  ishOccurrences: number;
  comparativeOccurrences: number;
  coloredCompoundOccurrences: number;
  descriptiveCompoundOccurrences: number;
  candidateOccurrences: number;
  properNameCandidates: number;
  ambiguousOccurrences: number;
  ambiguousForms: string[];
  /** Gray spelled each way, counted apart. */
  graySpellings: { gray: number; grey: number };
  evidence: ColorOccurrence[];
  /** Descriptive reading notes; never a verdict or a swap. */
  notes: string[];
}

function countRows(
  values: string[],
  totalOccurrences: number,
  totalWords: number,
): ColorCount[] {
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
 * The color texture of a passage: families and registers side
 * by side, warm beside cool, basics beside named shades beside
 * compounds, modifier phrases and hedged -ish forms, gray
 * beside grey, and where ambiguity sits. Counts describe the
 * passage; none of them grades it.
 */
export function analyzeColorProfile(
  text: string,
  options: ColorProfileOptions = {},
): ColorProfile {
  const maxWords = Math.max(
    0,
    Math.min(200000, Math.floor(options.maxWords ?? DEFAULT_COLOR_MAX_WORDS)),
  );
  const allTokens = tokenizeColorText(text);
  const truncated = allTokens.length > maxWords;
  const scopedText = truncated && maxWords > 0
    ? text.slice(0, allTokens[maxWords - 1].end)
    : truncated
      ? ""
      : text;
  const totalWords = truncated ? maxWords : allTokens.length;
  const occurrences = findColorForms(scopedText, options);
  const totalOccurrences = occurrences.length;

  const formMap = new Map<string, ColorFormCount>();
  for (const occurrence of occurrences) {
    const key = `${occurrence.normalized}|${occurrence.kind}|${occurrence.family}`;
    let row = formMap.get(key);
    if (!row) {
      row = {
        normalized: occurrence.normalized,
        display: occurrence.display,
        kind: occurrence.kind,
        family: occurrence.family,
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

  const shareOf = (pick: (o: ColorOccurrence) => boolean): number | null =>
    totalOccurrences > 0
      ? occurrences.filter(pick).length / totalOccurrences
      : null;

  const familiesPresent = COLOR_FAMILIES.filter((family) =>
    occurrences.some((o) => o.families.includes(family)));
  const familyCounts = countRows(
    occurrences.map((o) => o.family), totalOccurrences, totalWords);
  const dominantFamily = familyCounts.length > 0
    ? (familyCounts[0].value as ColorFamily)
    : null;

  const graySpellings = { gray: 0, grey: 0 };
  for (const occurrence of occurrences) {
    for (const piece of occurrence.surface.toLowerCase().split(/[\s-]+/)) {
      if (piece === "gray" || piece === "grayish" || piece === "grayer") {
        graySpellings.gray += 1;
      }
      if (piece === "grey" || piece === "greyish" || piece === "greyer") {
        graySpellings.grey += 1;
      }
    }
  }

  const ambiguousForms = [...new Set(
    occurrences.filter((o) => o.ambiguous).map((o) => o.display))];
  const notes: string[] = [];
  const smallSampleWords = options.smallSampleWords ?? DEFAULT_COLOR_SMALL_SAMPLE_WORDS;
  const smallSample = totalWords < smallSampleWords;
  if (totalWords === 0) {
    notes.push("No words to read; the profile is empty rather than zero-styled.");
  } else if (smallSample) {
    notes.push(
      `Small sample: ${totalWords} words. Shares describe this snippet, not a settled palette.`,
    );
  }
  if (truncated) {
    notes.push(
      `Analysis capped at ${maxWords} words; counts cover that span only.`,
    );
  }
  if (totalOccurrences === 0 && totalWords > 0) {
    notes.push(
      "No color forms found under the catalog's readings; light words standing alone (bright, dark, pale) are not counted here.",
    );
  }
  if (familiesPresent.length > 1) {
    notes.push(
      `Families present side by side: ${familiesPresent.join(", ")}. The spread across the wheel is part of the passage's texture.`,
    );
  }
  const warmCount = occurrences.filter((o) => o.temperature === "warm").length;
  const coolCount = occurrences.filter((o) => o.temperature === "cool").length;
  if (warmCount > 0 && coolCount > 0) {
    notes.push(
      `Warm and cool wording share the passage: ${warmCount} warm, ${coolCount} cool. The balance between them is visible in those two figures.`,
    );
  }
  const basicCount = occurrences.filter((o) => o.kind === "basic").length;
  const shadeCount = occurrences.filter((o) => o.kind === "shade").length;
  const compoundCount = occurrences
    .filter((o) => o.kind === "compound").length;
  if (basicCount > 0 && (shadeCount > 0 || compoundCount > 0)) {
    notes.push(
      `Basic hue words beside narrower naming: ${basicCount} basic, ${shadeCount} named shades, ${compoundCount} compounds. How tightly the passage pins its hues shows in that mix.`,
    );
  }
  const modifierCount = occurrences
    .filter((o) => o.formStyle === "modifier-phrase").length;
  if (modifierCount > 0) {
    const directions = [...new Set(
      occurrences.flatMap((o) => o.modifierDirections))];
    notes.push(
      `Shade phrases built with modifiers: ${modifierCount}, moving ${directions.join(", ")}. The modifier is part of the shade as written.`,
    );
  }
  const ishCount = occurrences
    .filter((o) => o.formStyle === "ish-derived").length;
  if (ishCount > 0) {
    notes.push(
      `Hedged -ish forms: ${ishCount}. The suffix places a hue in a neighborhood without settling on the basic word.`,
    );
  }
  if (graySpellings.gray > 0 && graySpellings.grey > 0) {
    notes.push(
      `Gray spelled both ways: gray ${graySpellings.gray}, grey ${graySpellings.grey}. Both spellings are counted apart, as written.`,
    );
  }
  if (ambiguousForms.length > 0) {
    notes.push(
      `Spellings carrying more than one reading: ${ambiguousForms.join(", ")}. Nearby words lean the reading; the candidates stay open in the counts.`,
    );
  }
  const candidateCount = occurrences.filter((o) => !o.known).length;
  if (candidateCount > 0) {
    notes.push(
      `Candidate compounds whose first piece is not catalogued: ${candidateCount}. The hyphenated shape suggests color work; the catalog cannot confirm the shade.`,
    );
  }
  const nameCandidates = occurrences
    .filter((o) => o.properNameCandidate).length;
  if (nameCandidates > 0) {
    notes.push(
      `Capitalized color spellings mid-sentence: ${nameCandidates}. A given name is one of the readings those capitals can carry.`,
    );
  }
  const registers = [...new Set(
    occurrences.map((o) => o.register).filter(Boolean),
  )] as ColorRegister[];
  if (registers.length > 1) {
    notes.push(
      `Registers present side by side: ${registers.join(", ")}. The mix itself is part of the passage's voice.`,
    );
  }
  const sources = [...new Set(occurrences.map((o) => o.namingSource))];
  if (sources.length > 2) {
    notes.push(
      `Names borrowed from several rooms: ${sources.join(", ")}. Each borrowed name brings its object faintly into view.`,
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
    byFamily: familyCounts,
    byRegister: countRows(
      occurrences.map((o) => o.register ?? "unknown"),
      totalOccurrences, totalWords),
    byTemperature: countRows(
      occurrences.map((o) => o.temperature), totalOccurrences, totalWords),
    byTone: countRows(occurrences.map((o) => o.tone), totalOccurrences, totalWords),
    byFormStyle: countRows(
      occurrences.map((o) => o.formStyle), totalOccurrences, totalWords),
    byNamingSource: countRows(
      occurrences.map((o) => o.namingSource), totalOccurrences, totalWords),
    byPosition: countRows(
      occurrences.map((o) => o.position), totalOccurrences, totalWords),
    byForm,
    familiesPresent,
    familyBreadth: familiesPresent.length,
    dominantFamily,
    warmShare: shareOf((o) => o.temperature === "warm"),
    coolShare: shareOf((o) => o.temperature === "cool"),
    neutralTemperatureShare: shareOf((o) => o.temperature === "neutral"),
    basicShare: shareOf((o) => o.kind === "basic"),
    compoundShare: shareOf((o) => o.kind === "compound"),
    modifierOccurrences: modifierCount,
    hyphenatedOccurrences: occurrences.filter((o) => o.isHyphenated).length,
    ishOccurrences: ishCount,
    comparativeOccurrences: occurrences
      .filter((o) => o.formStyle === "comparative-derived").length,
    coloredCompoundOccurrences: occurrences
      .filter((o) => o.formStyle === "colored-compound").length,
    descriptiveCompoundOccurrences: occurrences
      .filter((o) => o.formStyle === "descriptive-compound").length,
    candidateOccurrences: candidateCount,
    properNameCandidates: nameCandidates,
    ambiguousOccurrences: occurrences.filter((o) => o.ambiguous).length,
    ambiguousForms,
    graySpellings,
    evidence: occurrences.slice(
      0, clampLimit(options.maxEvidence, DEFAULT_COLOR_MAX_EVIDENCE)),
    notes,
  };
}

// ---------------------------------------------------------------------------
// Comparison and segments
// ---------------------------------------------------------------------------

export interface ColorProfileDelta {
  value: string;
  aCount: number;
  bCount: number;
  aShare: number | null;
  bShare: number | null;
  /** b share minus a share; null when either side is empty. */
  shareDelta: number | null;
}

export interface ColorProfileComparison {
  a: ColorProfile;
  b: ColorProfile;
  kindDeltas: ColorProfileDelta[];
  familyDeltas: ColorProfileDelta[];
  registerDeltas: ColorProfileDelta[];
  temperatureDeltas: ColorProfileDelta[];
  densityDeltaPer100Words: number | null;
  warmShareDelta: number | null;
  compoundShareDelta: number | null;
  formsOnlyInA: string[];
  formsOnlyInB: string[];
  formsInBoth: string[];
}

function deltas(
  a: ColorCount[],
  b: ColorCount[],
): ColorProfileDelta[] {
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

/** Two passages' color textures, side by side. */
export function compareColorProfiles(
  a: ColorProfile,
  b: ColorProfile,
): ColorProfileComparison {
  const aForms = new Map(a.byForm.map((f) => [f.normalized, f.display]));
  const bForms = new Map(b.byForm.map((f) => [f.normalized, f.display]));
  return {
    a,
    b,
    kindDeltas: deltas(a.byKind, b.byKind),
    familyDeltas: deltas(a.byFamily, b.byFamily),
    registerDeltas: deltas(a.byRegister, b.byRegister),
    temperatureDeltas: deltas(a.byTemperature, b.byTemperature),
    densityDeltaPer100Words:
      a.densityPer100Words !== null && b.densityPer100Words !== null
        ? b.densityPer100Words - a.densityPer100Words
        : null,
    warmShareDelta:
      a.warmShare !== null && b.warmShare !== null
        ? b.warmShare - a.warmShare
        : null,
    compoundShareDelta:
      a.compoundShare !== null && b.compoundShare !== null
        ? b.compoundShare - a.compoundShare
        : null,
    formsOnlyInA: [...aForms.entries()]
      .filter(([key]) => !bForms.has(key)).map(([, display]) => display),
    formsOnlyInB: [...bForms.entries()]
      .filter(([key]) => !aForms.has(key)).map(([, display]) => display),
    formsInBoth: [...aForms.entries()]
      .filter(([key]) => bForms.has(key)).map(([, display]) => display),
  };
}

export function compareColorTexts(
  aText: string,
  bText: string,
  options: ColorProfileOptions = {},
): ColorProfileComparison {
  return compareColorProfiles(
    analyzeColorProfile(aText, options),
    analyzeColorProfile(bText, options),
  );
}

export interface ColorSegmentInput {
  label: string;
  text: string;
}

export interface ColorSegmentProfile {
  label: string;
  profile: ColorProfile;
}

export interface ColorSegmentShift {
  fromLabel: string;
  toLabel: string;
  densityDeltaPer100Words: number | null;
  warmShareDelta: number | null;
  compoundShareDelta: number | null;
  newForms: string[];
  droppedForms: string[];
}

export interface ColorSegmentsResult {
  segments: ColorSegmentProfile[];
  shifts: ColorSegmentShift[];
}

/** Validate untrusted segment data; malformed rows are dropped. */
export function sanitizeColorSegments(
  raw: unknown,
): ColorSegmentInput[] {
  if (!Array.isArray(raw)) return [];
  const out: ColorSegmentInput[] = [];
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
 * with the form-level shift between neighbors: which color
 * forms arrive, which drop away, how density, warm share, and
 * compound share move. Movement is described, never graded.
 */
export function analyzeColorSegments(
  segments: readonly ColorSegmentInput[],
  options: ColorProfileOptions = {},
): ColorSegmentsResult {
  const clean = sanitizeColorSegments(segments);
  const profiles = clean.map((segment) => ({
    label: segment.label,
    profile: analyzeColorProfile(segment.text, options),
  }));
  const shifts: ColorSegmentShift[] = [];
  for (let i = 1; i < profiles.length; i += 1) {
    const comparison = compareColorProfiles(
      profiles[i - 1].profile, profiles[i].profile,
    );
    shifts.push({
      fromLabel: profiles[i - 1].label,
      toLabel: profiles[i].label,
      densityDeltaPer100Words: comparison.densityDeltaPer100Words,
      warmShareDelta: comparison.warmShareDelta,
      compoundShareDelta: comparison.compoundShareDelta,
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
export function describeColorEntry(item: ColorCatalogEntry): string {
  const kindLabel = COLOR_KIND_INFO
    .find((k) => k.kind === item.kind)?.label ?? item.kind;
  const familyLabel = COLOR_FAMILY_INFO
    .find((f) => f.family === item.family)?.label ?? item.family;
  const senses = item.senses
    .map((s) => `${s.label} (${s.gloss})`)
    .join("; or ");
  const parts = [
    `${item.display} — ${kindLabel.toLowerCase()} in the ` +
      `${familyLabel.toLowerCase()}, ${item.temperature}, ${item.tone} tone, ` +
      `${item.register} register.`,
    `Readings: ${senses}.`,
    item.note,
  ];
  if (item.ambiguityNote) parts.push(item.ambiguityNote);
  return parts.join(" ");
}

/** One-line reading of an occurrence in its passage. */
export function describeColorOccurrence(
  occurrence: ColorOccurrence,
): string {
  const kindLabel = COLOR_KIND_INFO
    .find((k) => k.kind === occurrence.kind)?.label ?? occurrence.kind;
  const familyLabel = COLOR_FAMILY_INFO
    .find((f) => f.family === occurrence.family)?.label ??
    occurrence.family;
  if (!occurrence.known) {
    return `${occurrence.surface} — candidate ${kindLabel.toLowerCase()} ` +
      `in the ${familyLabel.toLowerCase()} ` +
      `(${occurrence.candidateReason ?? "flagged by spelling"}); ` +
      `${occurrence.gloss}.`;
  }
  const modifierText = occurrence.modifiers.length > 0
    ? `, with modifier ${occurrence.modifiers.join(" ")} ` +
      `(${occurrence.modifierDirections.join(", ")})`
    : "";
  const nameText = occurrence.properNameCandidate
    ? "; the capital letter also carries a given-name reading"
    : "";
  const leanText = occurrence.lean
    ? occurrence.lean.leaningSenseId
      ? ` Nearby words lean toward ${occurrence.senses.find((s) => s.id === occurrence.lean?.leaningSenseId)?.label ?? occurrence.lean.leaningSenseId} (${occurrence.lean.source}); the other candidates stay open.`
      : " No nearby cue words lean the reading; the candidates stay open."
    : "";
  return `${occurrence.surface} — ${kindLabel.toLowerCase()} in the ` +
    `${familyLabel.toLowerCase()}, ${occurrence.temperature}, ` +
    `${occurrence.tone} tone${modifierText}${nameText}. ` +
    `${occurrence.gloss}.${leanText}`;
}
