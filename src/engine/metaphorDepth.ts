// Metaphor depth analyzer (wave 13, lane 2; image systems —
// descriptive readings in the engine's §4.0 spirit).
//
// What this module describes, over lines that may carry a voice,
// section, and stanza position:
//   - image systems: which concrete image fields (water, fire and
//     light, dwelling, road, animal, machine, and more) the words
//     draw on, how often each field appears, where it returns after
//     an absence, which fields meet inside one line, how the leading
//     field moves from line to line, and how sections and voices
//     distribute the fields between them;
//   - tenor and vehicle: the constructions that set one thing in
//     terms of another — copular ("grief is a locked room"), simile
//     vehicles ("sounds like a bell", "cold as ice"), appositives
//     ("hope, a small flame, stays"), "of" phrases ("a sea of
//     grief", "the teeth of the wind"), image modifiers ("iron
//     will"), animated abstracts ("grief knocks"), and conventional
//     images whose phrase is already in the language ("break the
//     ice") — with the tenor each vehicle is paired with, and how
//     pairings repeat or change across the piece;
//   - sensory channels: sight, sound, touch, taste, smell,
//     temperature, motion, and pain words, the lines that carry
//     several channels at once, and adjacent words whose channels
//     cross ("a loud color", "a sweet sound").
//
// Descriptive, not a grade: there is deliberately no score, rank,
// severity, or error field anywhere in this module. A piece built
// on one returning image field, a piece that changes fields every
// line, and a piece with no image words the lexicon knows are each
// described as what they are; plain statement, a single sustained
// conceit, and rapid image turnover are all traditions with long
// histories. Counts say how the imagery is distributed; they do
// not say how it should be.
//
// Honesty rules, same as the rest of the engine: metaphor lives in
// a reading, not in spelling, so every construction here is a
// candidate whose reasons name the observable shape behind it —
// a copular frame, a comparison marker, a known phrase. A literal
// "the sea is a mirror" in a room with a mirrored sea, or a
// classification like "winter is a season" (read as classification
// here and not reported), is the writer's knowledge to settle.
// The image lexicon is an original authored starting vocabulary,
// not a dictionary of everything a word can picture: a field the
// lexicon does not know is invisible until the writer adds its
// words through the input options, and the notes say so. Image
// occurrences count literal and figurative uses alike, because an
// image system is built from the words on the page either way —
// a literal sea in every verse is still the piece's water system.

import { ORIGINAL_PROVENANCE, type Provenance } from "./types";

export const METAPHOR_DEPTH_VERSION = "metaphor-depth-1";

/* ------------------------------------------------------------------ */
/* Feature catalog                                                     */
/* ------------------------------------------------------------------ */

export type MetaphorDepthFeatureId =
  | "image-systems"
  | "tenor-vehicle"
  | "extended-image"
  | "sensory-channels"
  | "conventional-images";

export interface MetaphorDepthFeature {
  id: MetaphorDepthFeatureId;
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
  version: METAPHOR_DEPTH_VERSION,
  note: "Original authored descriptions of standard figurative shapes; no verse, examples, or wording copied from any poem or text.",
};

function feature(
  partial: Omit<MetaphorDepthFeature, "provenance">,
): MetaphorDepthFeature {
  return { ...partial, provenance: FEATURE_PROVENANCE };
}

export const METAPHOR_DEPTH_FEATURES: readonly MetaphorDepthFeature[] = [
  feature({
    id: "image-systems",
    name: "Image systems",
    tradition:
      "poetic imagery practice across many eras; recurring image fields as a piece's visual and sensory vocabulary",
    definition:
      "The concrete fields a piece keeps drawing its pictures from — water, fire and light, rooms and doors, roads, animals, machines — and how those fields are distributed: which return, which appear once, which meet inside a single line, and how the leading field moves as the lines proceed.",
    detection:
      "Words are matched against an authored image lexicon that assigns each known word to one or more image fields, with ordinary English inflections folded back to the listed form (\"rivers\" to river, \"burning\" to burn). Every match counts, literal or figurative, because the system is made of the words present. Per line, the field with the most matches leads; ties are reported as ties.",
    limits:
      "The lexicon is a starting vocabulary, not a census of picturable words: an image field built from words it does not list — a trade, a neighborhood, a game — stays invisible until the writer adds those words. A word also carries the fields listed for it even where a particular line uses it plainly, so the counts describe the vocabulary on the page, not a verdict on any single use.",
    example: "the river carries the road home, and the door stays shut",
  }),
  feature({
    id: "tenor-vehicle",
    name: "Tenor and vehicle",
    tradition:
      "twentieth-century metaphor theory's tenor/vehicle vocabulary, over the older rhetorical account of metaphor and simile",
    definition:
      "A figurative pairing has two sides: the tenor, the thing being talked about, and the vehicle, the thing it is talked about as. \"Grief is a locked room\" sets grief (tenor) in terms of a locked room (vehicle); tracking the pairs shows which vehicles a tenor keeps returning to and which tenors share a vehicle.",
    detection:
      "Observable frames are read as candidates: copular frames (\"X is a Y\", including negated and question forms), simile vehicles after \"like\" and \"as … as\", appositives set off by commas or dashes, \"of\" phrases joining a concrete field to an abstract word, an image word modifying an abstract or body word (\"iron will\"), and an abstract subject carrying a concrete action (\"grief knocks\"). The vehicle must be a word the image lexicon knows; the tenor is read from the words the frame points at.",
    limits:
      "The frame is observable; the figurative reading is the writer's. A literal comparison carries the same markers as a simile, and a copular frame can classify rather than picture — where tenor and vehicle sit in the same image field (\"winter is a season\") the frame is read as classification and not reported. Metaphors with none of these frames — carried by a verb choice alone, or by a whole scene — are not seen here.",
    example: "hope is a river; grief sounds like a bell",
  }),
  feature({
    id: "extended-image",
    name: "Extended image",
    tradition:
      "the sustained conceit and the returning motif in lyric, song, and narrative practice",
    definition:
      "An image field carried across consecutive lines, or left and returned to later, so the picture develops instead of flashing once: the room gains a door, then a stair, then a window left open.",
    detection:
      "Consecutive written lines that share an image field form a run for that field, reported with its lines. A field that appears, is absent for at least two written lines, and appears again is counted as returning, with the longest absence between its appearances.",
    limits:
      "Sharing a field is not the same as developing one picture: three lines mentioning three different rivers form a water run here whether or not the writer means one river. Blank lines do not break a run; the reading follows written lines in order, and the writer's sense of the scene overrules it.",
    example:
      "grief is a locked room / the room has no door / only a stair going down",
  }),
  feature({
    id: "sensory-channels",
    name: "Sensory channels",
    tradition:
      "imagery practice in poetry and prose: pictures addressed to sight, sound, touch, taste, smell, temperature, motion, and pain",
    definition:
      "Which senses the imagery speaks to. A piece may picture mostly what can be seen, or lean on sound and touch; lines carrying several channels at once, and adjacent words whose channels cross (\"a loud color\"), are where the senses meet.",
    detection:
      "Words are matched against an authored sensory lexicon; a word can carry several channels (\"cold\" is touch and temperature). Adjacent words whose channel sets do not overlap are reported as crossing candidates, with both words and their channels named.",
    limits:
      "The lexicon lists common sensory words, not every word with a sensory shade, and a listed word keeps its channels even in a plain use (\"a cold room\" in a weather report). Channel counts describe the vocabulary present; whether a crossing is a deliberate synesthetic figure or an ordinary pairing is the writer's reading.",
    example: "a loud color in a sweet sound",
  }),
  feature({
    id: "conventional-images",
    name: "Conventional images",
    tradition:
      "the shared idiom stock of English: figurative phrases already in the language before any one writer uses them",
    definition:
      "Set phrases whose picture arrives ready-made — \"break the ice\", \"a heart of stone\", \"time flies\". They are part of a piece's image system like any other image, with the added fact that the pairing was made by the language rather than by this draft.",
    detection:
      "Phrases are matched token by token against an authored list, allowing ordinary inflections (\"burning bridges\" matches \"burn bridges\") and a possessive where the list marks one (\"butterflies in my stomach\"). Each match names its image field and, where the phrase carries one, its tenor.",
    limits:
      "The list is a starting stock, not the whole idiom inventory of any variety of English, and regional or family phrases will be missed until added. A matched phrase can also be literal in context — ice really breaking — so each match is a candidate like the rest.",
    example: "we broke the ice and faced the music",
  }),
];

export const METAPHOR_DEPTH_FEATURE_IDS: readonly MetaphorDepthFeatureId[] =
  METAPHOR_DEPTH_FEATURES.map((f) => f.id);

export function getMetaphorDepthFeature(
  id: string,
): MetaphorDepthFeature | null {
  return METAPHOR_DEPTH_FEATURES.find((f) => f.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Image lexicon                                                       */
/* ------------------------------------------------------------------ */

export type ImageDomainId =
  | "water"
  | "fire-and-light"
  | "weather-and-sky"
  | "earth-and-garden"
  | "body"
  | "dwelling"
  | "road-and-journey"
  | "animal"
  | "machine"
  | "war-and-weapon"
  | "music"
  | "money-and-debt"
  | "confinement"
  | "cloth-and-thread"
  | "glass-and-mirror"
  | "food-and-hunger"
  | "sacred-and-royal"
  | "book-and-writing";

export interface ImageDomain {
  id: ImageDomainId;
  name: string;
  description: string;
  /** Base forms; ordinary inflections are folded back to these. */
  words: readonly string[];
  provenance: Provenance;
}

export const IMAGE_LEXICON_PROVENANCE: Provenance = {
  ...ORIGINAL_PROVENANCE,
  version: METAPHOR_DEPTH_VERSION,
  note: "Original authored starting vocabulary of concrete image words, grouped by field; a writer-extensible list, not a dictionary.",
};

function domain(
  id: ImageDomainId,
  name: string,
  description: string,
  words: readonly string[],
): ImageDomain {
  return { id, name, description, words, provenance: IMAGE_LEXICON_PROVENANCE };
}

export const IMAGE_DOMAINS: readonly ImageDomain[] = [
  domain("water", "Water", "Seas, rivers, tides, drowning and floating.", [
    "sea", "ocean", "river", "lake", "stream", "wave", "tide", "flood",
    "shore", "beach", "harbor", "boat", "ship", "sail", "anchor", "drown",
    "sink", "swim", "float", "drift", "current", "waterfall", "pond",
    "well", "drought", "thirst", "drink", "pour", "spill", "splash",
    "deep", "dive", "island", "coast", "bay", "foam", "bubble", "water",
  ]),
  domain("fire-and-light", "Fire and light", "Flame, ember, sun, moon, shadow and glow.", [
    "fire", "flame", "ember", "ash", "smoke", "burn", "blaze", "spark",
    "candle", "lantern", "sun", "moon", "star", "light", "shadow", "dark",
    "darkness", "glow", "shine", "dawn", "dusk", "night", "day", "bright",
    "torch", "lamp", "furnace", "coal", "kindle", "ignite", "scorch",
    "radiant", "eclipse", "comet", "flare", "flicker", "gloom", "halo",
  ]),
  domain("weather-and-sky", "Weather and sky", "Storm, season, wind, frost and sky.", [
    "storm", "thunder", "lightning", "cloud", "rain", "snow", "winter",
    "summer", "spring", "autumn", "season", "wind", "sky", "frost", "ice",
    "hurricane", "breeze", "fog", "hail", "freeze", "melt", "cold", "heat",
    "warm", "chill", "rainbow", "horizon", "air", "breath", "gust",
    "downpour", "blizzard", "thaw", "mist", "dew", "climate", "weather",
  ]),
  domain("earth-and-garden", "Earth and garden", "Stone, soil, root, bloom and thorn.", [
    "stone", "rock", "mountain", "valley", "field", "garden", "flower",
    "root", "seed", "tree", "leaf", "forest", "soil", "dust", "sand",
    "desert", "bloom", "thorn", "vine", "branch", "iron", "clay", "mud",
    "grass", "meadow", "hill", "cliff", "cave", "grave", "harvest",
    "wither", "grow", "plant", "weed", "orchard", "pebble", "boulder",
    "earth", "ground", "land", "wilderness",
  ]),
  domain("body", "Body", "Heart, bone, blood, wound and breath.", [
    "heart", "blood", "bone", "skin", "hand", "eye", "mouth", "tooth",
    "tongue", "chest", "shoulder", "rib", "vein", "wound", "scar",
    "pulse", "ache", "fever", "jaw", "finger", "arm", "leg", "foot",
    "head", "face", "neck", "spine", "skull", "brain", "lung", "throat",
    "bleed", "bruise", "sleep", "wake", "breathe",
    "weep", "body", "flesh", "nerve", "muscle", "ear", "nose", "lip",
    "knee", "elbow", "wrist", "ankle", "heel", "palm", "fist", "brow",
    "cheek", "chin", "belly", "waist", "hip", "thigh", "toe", "nail",
    "hair",
  ]),
  domain("dwelling", "Dwelling", "House, room, door, stair and threshold.", [
    "house", "room", "door", "wall", "window", "roof", "floor", "stair",
    "hall", "kitchen", "attic", "basement", "threshold", "porch", "home",
    "brick", "chimney", "fireplace", "bedroom", "closet", "corridor",
    "ceiling", "corner", "knock", "open", "close", "enter", "leave",
    "shelter", "tent", "cabin", "castle", "tower", "mansion", "apartment",
    "building", "gate", "fence", "yard", "hearth",
  ]),
  domain("road-and-journey", "Road and journey", "Roads, bridges, maps, miles and returning.", [
    "road", "path", "street", "bridge", "journey", "mile", "step", "map",
    "compass", "crossroad", "detour", "trail", "highway", "sidewalk",
    "travel", "wander", "roam", "return", "arrive", "depart", "carry",
    "drag", "climb", "fall", "rise", "chase", "follow", "lead", "guide",
    "destination", "voyage", "passage", "route", "lane", "alley",
    "footstep", "wheel", "train", "station", "ticket", "luggage",
  ]),
  domain("animal", "Animal", "Wolf, bird, claw, wing, prey and predator.", [
    "wolf", "dog", "cat", "bird", "wing", "feather", "claw", "snake",
    "lion", "horse", "fish", "butterfly", "bee", "spider", "fox", "bear",
    "lamb", "prey", "predator", "hunt", "bite", "sting", "fly", "crawl",
    "owl", "eagle", "crow", "raven", "deer", "rabbit", "mouse", "rat",
    "shark", "whale", "tiger", "elephant", "sheep", "goat", "pig", "cow",
    "beast", "creature", "paw", "fang", "tail", "nest", "web", "hive",
  ]),
  domain("machine", "Machine", "Engine, gear, wire, circuit, brake and clock.", [
    "engine", "gear", "wire", "circuit", "motor", "machine", "robot",
    "screen", "signal", "battery", "switch", "brake", "throttle",
    "piston", "clock", "mechanism", "device", "computer", "phone",
    "radio", "television", "camera", "lever", "spring", "valve", "pump",
    "factory", "steel", "metal", "electric", "voltage", "fuse", "dial",
    "button", "axle", "turbine",
  ]),
  domain("war-and-weapon", "War and weapon", "Battle, blade, shield, enemy and armor.", [
    "war", "battle", "soldier", "army", "sword", "knife", "gun",
    "bullet", "arrow", "shield", "armor", "enemy", "victory", "defeat",
    "fight", "bomb", "trigger", "blade", "spear", "fortress", "weapon",
    "attack", "defend", "conquer", "surrender", "siege", "ambush",
    "punch", "kick", "strike", "blow",
    "battlefield", "trench", "flag", "banner", "general", "captain",
  ]),
  domain("music", "Music", "Song, drum, bell, rhythm, voice and echo.", [
    "song", "drum", "guitar", "piano", "violin", "trumpet", "bell",
    "rhythm", "melody", "chorus", "voice", "sing", "hum", "echo",
    "string", "tune", "harmony", "beat", "note", "chord", "anthem",
    "lullaby", "whisper", "scream", "laugh", "sound", "silence", "noise",
    "ring", "chime", "flute", "horn", "organ", "choir", "dance", "music",
  ]),
  domain("money-and-debt", "Money and debt", "Coin, gold, price, debt, bargain and rent.", [
    "money", "coin", "gold", "silver", "dollar", "price", "debt", "loan",
    "bank", "treasure", "jewel", "rich", "poor", "buy", "sell", "trade",
    "bargain", "rent", "bill", "tax", "steal", "pay", "owe", "cost",
    "wealth", "poverty", "fortune", "inheritance", "wage", "salary",
    "market", "shop", "store", "customer", "business", "profit", "loss",
  ]),
  domain("confinement", "Confinement", "Cage, prison, chain, trap and bars.", [
    "cage", "prison", "cell", "chain", "lock", "trap", "leash", "collar",
    "muzzle", "shackle", "bar", "jail", "captive", "rope", "net", "snare",
    "handcuff", "dungeon", "vault", "seal", "bind", "tie", "unlock",
    "escape", "release", "prisoner", "guard",
    "border", "limit", "boundary", "box", "container",
  ]),
  domain("cloth-and-thread", "Cloth and thread", "Thread, knot, weave, seam and veil.", [
    "thread", "string", "cloth", "silk", "velvet", "wool", "knot",
    "weave", "stitch", "seam", "fabric", "blanket", "curtain", "veil",
    "ribbon", "lace", "needle", "sew", "mend", "tear", "patch", "quilt",
    "garment", "dress", "coat", "shirt", "pocket", "sleeve",
    "zipper", "belt", "scarf", "glove", "hat", "shoe", "boot",
  ]),
  domain("glass-and-mirror", "Glass and mirror", "Mirror, crystal, lens, shard and reflection.", [
    "mirror", "glass", "crystal", "lens", "prism", "reflection", "shard",
    "bottle", "jar", "transparent", "fragile", "shatter",
    "crack", "break", "diamond", "gem", "pearl", "opal", "ruby",
    "emerald", "sapphire", "amber", "ivory", "marble", "porcelain",
    "ceramic", "plastic", "rubber", "leather", "wood",
  ]),
  domain("food-and-hunger", "Food and hunger", "Bread, salt, honey, feast, famine and taste.", [
    "bread", "salt", "honey", "sugar", "bitter", "sweet", "taste",
    "feast", "famine", "apple", "fruit", "wine", "milk", "coffee",
    "hunger", "thirst", "appetite", "devour", "swallow", "chew", "eat",
    "drink", "cook", "bake", "recipe", "meal", "breakfast", "dinner",
    "supper", "snack", "cake", "pie", "soup", "salad", "meat", "cheese",
    "egg", "butter", "cream", "spice", "pepper", "lemon", "orange",
  ]),
  domain("sacred-and-royal", "Sacred and royal", "Crown, throne, altar, angel, curse and blessing.", [
    "king", "queen", "crown", "throne", "altar", "temple", "prayer",
    "angel", "devil", "ghost", "saint", "curse", "blessing", "ritual",
    "sacrifice", "halo", "hell", "heaven", "god", "spirit", "soul",
    "church", "mosque", "synagogue", "priest", "prophet", "miracle",
    "prophecy", "omen", "fate", "destiny", "karma", "sin", "virtue",
    "mercy", "grace", "glory", "majesty", "royal", "noble", "divine",
  ]),
  domain("book-and-writing", "Book and writing", "Book, page, letter, ink, chapter and story.", [
    "book", "page", "letter", "ink", "pen", "paper", "story", "chapter",
    "word", "sentence", "library", "alphabet", "script", "novel", "poem",
    "verse", "rhyme", "prose", "author", "reader", "writer", "poet",
    "narrator", "character", "plot", "scene", "dialogue", "monologue",
    "epilogue", "prologue", "footnote", "margin", "title", "cover",
    "spine", "bookmark", "dictionary", "journal", "diary", "notebook",
  ]),
];

export const IMAGE_DOMAIN_IDS: readonly ImageDomainId[] = IMAGE_DOMAINS.map(
  (d) => d.id,
);

export function getImageDomain(id: string): ImageDomain | null {
  return IMAGE_DOMAINS.find((d) => d.id === id) ?? null;
}

/**
 * Abstract words that commonly stand as a tenor — the thing talked
 * about in terms of a concrete vehicle. A starting list, like the
 * image lexicon; writers can add their own through the input.
 */
export const ABSTRACT_TENOR_WORDS: readonly string[] = [
  "love", "grief", "sorrow", "joy", "anger", "fear", "hope", "faith",
  "memory", "time", "death", "life", "freedom", "guilt", "shame",
  "pride", "envy", "jealousy", "loneliness", "silence", "truth",
  "dream", "nightmare", "desire", "pain", "peace", "youth", "age",
  "beauty", "power", "weakness", "strength", "courage", "mercy",
  "justice", "soul", "mind", "spirit", "fate", "luck", "chance",
  "destiny", "history", "future", "past", "eternity", "anxiety",
  "trauma", "healing", "forgiveness", "regret", "nostalgia",
  "innocence", "experience", "wisdom", "ignorance", "knowledge",
  "language", "trouble", "happiness", "sadness", "rage",
  "calm", "chaos", "order", "meaning", "purpose", "identity", "self",
  "home", "belonging", "loss", "absence", "presence", "distance",
  "closeness", "intimacy", "trust", "betrayal", "loyalty", "honor",
  "dignity", "humility", "ambition", "success", "failure", "change",
  "growth", "decay", "birth", "rebirth", "end", "beginning", "middle",
  "wait", "waiting", "longing", "yearning", "hunger", "thirst", "will",
];

/**
 * Concrete actions an abstract subject can be shown carrying
 * ("grief knocks", "hope blooms"), each with the image field the
 * action draws on.
 */
export const ANIMATED_ABSTRACT_VERBS: Readonly<Record<string, ImageDomainId>> = {
  knock: "dwelling",
  open: "dwelling",
  close: "dwelling",
  enter: "dwelling",
  leave: "dwelling",
  devour: "food-and-hunger",
  eat: "food-and-hunger",
  swallow: "food-and-hunger",
  bite: "animal",
  sting: "animal",
  hunt: "animal",
  fly: "animal",
  crawl: "animal",
  burn: "fire-and-light",
  shine: "fire-and-light",
  glow: "fire-and-light",
  drown: "water",
  flood: "water",
  sink: "water",
  float: "water",
  drift: "water",
  bloom: "earth-and-garden",
  wither: "earth-and-garden",
  grow: "earth-and-garden",
  whisper: "music",
  scream: "music",
  sing: "music",
  laugh: "music",
  speak: "music",
  dance: "music",
  weep: "body",
  sleep: "body",
  wake: "body",
  breathe: "body",
  bleed: "body",
  ache: "body",
  steal: "money-and-debt",
  lock: "confinement",
  unlock: "confinement",
  bind: "confinement",
  escape: "confinement",
  carry: "road-and-journey",
  drag: "road-and-journey",
  follow: "road-and-journey",
  chase: "road-and-journey",
  wander: "road-and-journey",
  return: "road-and-journey",
  freeze: "weather-and-sky",
  melt: "weather-and-sky",
  break: "glass-and-mirror",
  shatter: "glass-and-mirror",
  mend: "cloth-and-thread",
  weave: "cloth-and-thread",
  haunt: "sacred-and-royal",
  bless: "sacred-and-royal",
  curse: "sacred-and-royal",
  pray: "sacred-and-royal",
  fight: "war-and-weapon",
  strike: "war-and-weapon",
};

/* ------------------------------------------------------------------ */
/* Sensory lexicon                                                     */
/* ------------------------------------------------------------------ */

export type SensoryChannelId =
  | "sight"
  | "sound"
  | "touch"
  | "taste"
  | "smell"
  | "temperature"
  | "motion"
  | "pain";

export interface SensoryChannel {
  id: SensoryChannelId;
  name: string;
  description: string;
  words: readonly string[];
  provenance: Provenance;
}

function channel(
  id: SensoryChannelId,
  name: string,
  description: string,
  words: readonly string[],
): SensoryChannel {
  return { id, name, description, words, provenance: IMAGE_LEXICON_PROVENANCE };
}

export const SENSORY_CHANNELS: readonly SensoryChannel[] = [
  channel("sight", "Sight", "Color, brightness, shape and visible surface.", [
    "bright", "dark", "red", "blue", "gold", "golden", "silver", "black",
    "white", "green", "yellow", "purple", "pink", "orange", "brown",
    "gray", "grey", "color", "colour", "shadow", "light", "glow",
    "shine", "glitter", "sparkle", "flash", "gleam", "radiant", "vivid",
    "pale", "dim", "blur", "clear", "visible", "hidden", "beautiful",
    "ugly", "pretty", "handsome", "lovely", "plain", "fancy", "elegant",
  ]),
  channel("sound", "Sound", "Loudness, voice, ring, hush and noise.", [
    "loud", "quiet", "whisper", "echo", "ring", "hum", "song", "voice",
    "noise", "silence", "thunder", "bell", "scream", "shout", "cry",
    "laugh", "sing", "music", "melody", "rhythm", "beat", "sound",
    "hush", "murmur", "roar", "crash", "bang", "click", "tick", "buzz",
    "hiss", "sigh", "groan", "moan", "wail", "howl", "bark", "meow",
  ]),
  channel("touch", "Touch", "Texture, pressure, wetness and surface.", [
    "rough", "smooth", "sharp", "soft", "hard", "wet", "dry", "sticky",
    "slippery", "gritty", "silky", "velvet", "fuzzy", "prickly", "spiky",
    "blunt", "pointed", "round", "flat", "thick", "thin", "heavy",
    "light", "solid", "liquid", "gas", "powder", "grain", "texture",
    "surface", "skin", "touch", "feel", "grip", "press", "squeeze",
    "stroke", "scratch", "itch", "tickle", "numb", "tender", "sore",
  ]),
  channel("taste", "Taste", "Sweet, bitter, salt, sour and flavor.", [
    "sweet", "bitter", "salt", "salty", "sour", "honey", "sugar",
    "taste", "flavor", "flavour", "delicious", "tasty", "bland", "spicy",
    "hot", "mild", "rich", "creamy", "crunchy", "chewy", "juicy",
    "dry", "fresh", "stale", "rotten", "ripe", "unripe", "sweetness",
    "bitterness", "sourness", "saltiness", "umami", "savory", "savoury",
  ]),
  channel("smell", "Smell", "Scent, fragrance, smoke and rot.", [
    "smell", "scent", "fragrance", "perfume", "odor", "odour", "stink",
    "aroma", "smoke", "rot", "decay", "fresh", "musty", "damp", "earthy",
    "floral", "fruity", "spicy", "sweet", "sour", "bitter", "acrid",
    "pungent", "rank", "foul", "pleasant", "unpleasant", "nose",
    "nostril", "sniff", "inhale", "exhale", "breath", "breathe",
  ]),
  channel("temperature", "Temperature", "Cold, warmth, heat, frost and fever.", [
    "cold", "warm", "hot", "cool", "chilly", "freezing", "boiling",
    "lukewarm", "tepid", "icy", "frosty", "snowy", "sunny", "shady",
    "fever", "chill", "heat", "warmth", "coldness", "temperature",
    "freeze", "melt", "thaw", "burn", "scald", "sweat", "shiver",
    "ice", "fire", "flame",
    "tremble", "shake", "winter", "summer", "spring", "autumn", "season",
  ]),
  channel("motion", "Motion", "Falling, rising, spinning, drifting and rushing.", [
    "fall", "rise", "spin", "drift", "rush", "crawl", "fly", "sink",
    "climb", "shake", "tremble", "sway", "rock", "roll", "slide",
    "glide", "soar", "dive", "jump", "leap", "run", "walk", "dance",
    "twirl", "whirl", "swirl", "flutter", "flap", "wave", "nod", "bow",
    "bend", "stretch", "reach", "grab", "pull", "push", "lift", "drop",
    "throw", "catch", "kick", "hit", "strike", "beat", "pound", "tap",
  ]),
  channel("pain", "Pain", "Ache, wound, sting, bruise, hunger and thirst.", [
    "ache", "wound", "scar", "bleed", "sting", "bruise", "hunger",
    "thirst", "pain", "hurt", "sore", "tender", "raw", "burn", "cut",
    "scratch", "bite", "pinch", "cramp", "throb", "pound", "stab",
    "shoot", "sharp", "dull", "numb", "itch", "rash", "blister",
    "swell", "break", "fracture", "sprain", "strain", "tired", "weary",
    "exhausted", "dizzy", "nauseous", "sick", "ill", "fever", "chill",
  ]),
];

export const SENSORY_CHANNEL_IDS: readonly SensoryChannelId[] =
  SENSORY_CHANNELS.map((c) => c.id);

export function getSensoryChannel(id: string): SensoryChannel | null {
  return SENSORY_CHANNELS.find((c) => c.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Conventional images                                                 */
/* ------------------------------------------------------------------ */

export interface ConventionalImage {
  /** Token pattern; "*" matches one possessive word. */
  pattern: string;
  domains: readonly ImageDomainId[];
  /** Tenor the phrase carries, where it carries a settled one. */
  tenorWord?: string;
  /** Original one-line gloss of the picture the phrase brings. */
  gloss: string;
  provenance: Provenance;
}

function conventional(
  pattern: string,
  domains: readonly ImageDomainId[],
  gloss: string,
  tenorWord?: string,
): ConventionalImage {
  return {
    pattern,
    domains,
    gloss,
    ...(tenorWord ? { tenorWord } : {}),
    provenance: IMAGE_LEXICON_PROVENANCE,
  };
}

export const CONVENTIONAL_IMAGES: readonly ConventionalImage[] = [
  conventional("break the ice", ["weather-and-sky"], "A frozen surface giving way, for a social thaw."),
  conventional("heart of stone", ["earth-and-garden", "body"], "Stone set where feeling is expected.", "heart"),
  conventional("time flies", ["animal", "road-and-journey"], "Time pictured with wings or speed.", "time"),
  conventional("drowning in debt", ["water", "money-and-debt"], "Debt pictured as water over the head.", "debt"),
  conventional("burning question", ["fire-and-light"], "A question pictured as alight.", "question"),
  conventional("cold shoulder", ["weather-and-sky", "body"], "A turned, cold shoulder for a social turning-away."),
  conventional("weight on * shoulders", ["body"], "A burden carried on the shoulders."),
  conventional("flood of tears", ["water", "body"], "Tears pictured at flood scale.", "tears"),
  conventional("spark of hope", ["fire-and-light"], "Hope pictured as a first spark.", "hope"),
  conventional("ray of hope", ["fire-and-light"], "Hope pictured as a shaft of light.", "hope"),
  conventional("ray of sunshine", ["fire-and-light"], "A person or moment pictured as sunlight."),
  conventional("breath of fresh air", ["weather-and-sky", "body"], "Relief pictured as clean air breathed in."),
  conventional("tip of the iceberg", ["weather-and-sky", "water"], "The visible tip standing for a mostly hidden mass."),
  conventional("tip of * tongue", ["body"], "A word pictured at the tongue's tip, not yet spoken."),
  conventional("fork in the road", ["road-and-journey"], "A choice pictured as a road dividing."),
  conventional("cross that bridge", ["road-and-journey"], "A difficulty pictured as a bridge to cross when reached."),
  conventional("burn * bridges", ["fire-and-light", "road-and-journey"], "A way back pictured as burned behind the traveler."),
  conventional("elephant in the room", ["animal", "dwelling"], "A large unmentioned presence pictured in the room."),
  conventional("skeleton in the closet", ["body", "dwelling"], "A hidden past pictured stored in a closet."),
  conventional("butterflies in * stomach", ["animal", "body"], "Nervous flutter pictured as butterflies inside."),
  conventional("chip on * shoulder", ["earth-and-garden", "body"], "A grievance pictured carried on the shoulder."),
  conventional("calm before the storm", ["weather-and-sky"], "Quiet pictured before weather breaks."),
  conventional("light at the end of the tunnel", ["fire-and-light", "road-and-journey"], "An ending pictured as light seen from inside a tunnel."),
  conventional("dark horse", ["animal", "fire-and-light"], "An unknown contender pictured as an unlit horse."),
  conventional("black sheep", ["animal"], "The unlike member pictured by coat color."),
  conventional("lone wolf", ["animal"], "A solitary person pictured as a wolf apart from a pack."),
  conventional("night owl", ["animal", "fire-and-light"], "A night-waking person pictured as an owl."),
  conventional("early bird", ["animal"], "An early riser pictured as a bird at first light."),
  conventional("piece of cake", ["food-and-hunger"], "Ease pictured as a serving of cake."),
  conventional("break * heart", ["body"], "Grief pictured as a heart breaking.", "heart"),
  conventional("steal * heart", ["money-and-debt", "body"], "Affection pictured as something taken.", "heart"),
  conventional("spill the beans", ["food-and-hunger"], "A secret pictured as beans spilled from a container."),
  conventional("bite the bullet", ["war-and-weapon", "body"], "Endurance pictured at the teeth."),
  conventional("kick the bucket", ["dwelling"], "Death pictured by a household object kicked away.", "death"),
  conventional("raining cats and dogs", ["weather-and-sky", "animal"], "Heavy rain pictured as falling animals."),
  conventional("under the weather", ["weather-and-sky"], "Illness pictured as standing beneath weather."),
  conventional("hit the road", ["road-and-journey"], "Departure pictured as striking the road."),
  conventional("hit the books", ["book-and-writing"], "Study pictured as striking the books."),
  conventional("face the music", ["music"], "Consequences pictured as music to be faced."),
  conventional("music to * ears", ["music", "body"], "Welcome news pictured as music heard."),
  conventional("read between the lines", ["book-and-writing"], "Unstated meaning pictured between written lines."),
  conventional("open book", ["book-and-writing"], "A readable person pictured as an open book."),
  conventional("closed book", ["book-and-writing"], "An unreadable person pictured as a closed book."),
  conventional("blank page", ["book-and-writing"], "A fresh start pictured as an unwritten page."),
  conventional("turn the page", ["book-and-writing"], "Moving on pictured as turning a page."),
  conventional("new chapter", ["book-and-writing"], "A life stage pictured as a chapter opening."),
  conventional("silver lining", ["cloth-and-thread", "money-and-debt"], "A bright edge pictured inside a cloud's lining."),
  conventional("iron will", ["earth-and-garden"], "Resolve pictured in iron.", "will"),
  conventional("glass ceiling", ["glass-and-mirror", "dwelling"], "A limit pictured as a transparent ceiling."),
  conventional("paper trail", ["book-and-writing", "road-and-journey"], "Records pictured as a trail left behind."),
  conventional("money talks", ["money-and-debt", "music"], "Money pictured with a voice.", "money"),
  conventional("sea of troubles", ["water"], "Troubles pictured at sea scale.", "trouble"),
  conventional("storm in a teacup", ["weather-and-sky", "food-and-hunger"], "A large commotion pictured at teacup scale."),
  conventional("throw * under the bus", ["road-and-journey"], "Blame pictured as a person thrown into a vehicle's path."),
];

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

export interface MetaphorDepthLineInput {
  text: string;
  /** Speaker/voice label as the writer assigned it. */
  voice?: string;
  /** Section label as written, e.g. "Verse 1", "Hook". */
  section?: string;
  /** Stanza the line belongs to, when the caller tracks it. */
  stanzaIndex?: number;
}

export interface MetaphorDepthInput {
  lines: readonly (string | MetaphorDepthLineInput)[];
  /**
   * Writer-added image words by field, e.g. { water: ["undertow"] }.
   * Added words join the authored lexicon for this reading only.
   */
  additionalDomainWords?: Partial<
    Record<ImageDomainId, readonly string[]>
  >;
  /** Writer-added abstract tenor words for this reading only. */
  additionalTenorWords?: readonly string[];
  /** Writer-added sensory words by channel for this reading only. */
  additionalSensoryWords?: Partial<
    Record<SensoryChannelId, readonly string[]>
  >;
  /**
   * Words to leave out of every lexicon for this reading — for a
   * word the writer uses in a sense the lexicon does not mean.
   */
  excludedWords?: readonly string[];
}

/** Lines as an input object, a bare line list, or one text block. */
export type MetaphorDepthTextInput =
  | string
  | readonly string[]
  | MetaphorDepthInput;

/* ------------------------------------------------------------------ */
/* Word normalization                                                  */
/* ------------------------------------------------------------------ */

const IRREGULAR_BASES: Readonly<Record<string, string>> = {
  teeth: "tooth",
  feet: "foot",
  geese: "goose",
  mice: "mouse",
  children: "child",
  sank: "sink",
  swam: "swim",
  flew: "fly",
  broke: "break",
  broken: "break",
  stole: "steal",
  ate: "eat",
  bit: "bite",
  sang: "sing",
  spoke: "speak",
  woke: "wake",
  slept: "sleep",
  wept: "weep",
  froze: "freeze",
  frozen: "freeze",
  burnt: "burn",
  lit: "light",
  dying: "die",
  lying: "lie",
  tying: "tie",
  fiery: "fire",
  ashes: "ash",
  leaves: "leaf",
  wolves: "wolf",
  knives: "knife",
  lives: "life",
  wives: "wife",
  thieves: "thief",
  crossroads: "crossroad",
  men: "man",
  women: "woman",
};

/** Lowercase a word and strip a trailing possessive. */
export function normalizeMetaphorWord(word: string): string {
  return word
    .trim()
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/'s$/, "")
    .replace(/^[^a-zà-öø-ÿ']+|[^a-zà-öø-ÿ']+$/g, "");
}

/**
 * Words whose ending only looks like a -ly/-y suffix. Folding them
 * would invent a different word ("early" to ear, "story" to store,
 * "belly" to bell), so their bases stay literal.
 */
const NO_SUFFIX_FOLD: ReadonlySet<string> = new Set([
  "early", "only", "holy", "silly", "ugly", "july", "ally", "belly",
  "jelly", "folly", "family", "reply", "supply", "apply", "imply",
  "story", "glory", "memory", "history", "city", "body", "lady",
  "baby", "copy", "duty", "beauty", "pity", "party", "study",
  "ready", "steady", "already", "victory", "mystery", "library",
  "century", "country", "industry", "energy", "enemy", "melody",
  "harmony", "symphony", "poetry", "novelty", "royalty", "loyalty",
]);

function undoubled(stem: string): string | null {
  if (stem.length < 3) return null;
  const last = stem[stem.length - 1];
  if (last === stem[stem.length - 2] && !"aeiou".includes(last)) {
    return stem.slice(0, -1);
  }
  return null;
}

/**
 * Candidate base forms for a word, most literal first: the word
 * itself, an irregular base where one is listed, then the ordinary
 * English inflections folded back (plurals, -ing, -ed, -ly, -er,
 * -est, -ness, -ful, -less, -y). Lexicon lookup tries each.
 */
export function metaphorWordBases(word: string): string[] {
  const w = normalizeMetaphorWord(word);
  if (!w) return [];
  const bases: string[] = [];
  const add = (candidate: string | null | undefined) => {
    if (candidate && candidate.length >= 2 && !bases.includes(candidate)) {
      bases.push(candidate);
    }
  };
  add(w);
  add(IRREGULAR_BASES[w]);
  if (w.endsWith("ies") && w.length > 4) add(`${w.slice(0, -3)}y`);
  if (w.endsWith("ves") && w.length > 4) {
    add(`${w.slice(0, -3)}f`);
    add(`${w.slice(0, -3)}fe`);
  }
  if (w.endsWith("es") && w.length > 3) {
    add(w.slice(0, -2));
    add(`${w.slice(0, -2)}e`);
  }
  if (w.endsWith("s") && !w.endsWith("ss") && w.length > 3) {
    add(w.slice(0, -1));
  }
  if (w.endsWith("ing") && w.length > 5) {
    const stem = w.slice(0, -3);
    add(stem);
    add(`${stem}e`);
    add(undoubled(stem));
  }
  if (w.endsWith("ied") && w.length > 4) add(`${w.slice(0, -3)}y`);
  if (w.endsWith("ed") && w.length > 4) {
    const stem = w.slice(0, -2);
    add(stem);
    add(`${stem}e`);
    add(undoubled(stem));
    add(w.slice(0, -1));
  }
  if (!NO_SUFFIX_FOLD.has(w)) {
    if (w.endsWith("ily") && w.length > 4) add(`${w.slice(0, -3)}y`);
    if (w.endsWith("ly") && w.length > 4) add(w.slice(0, -2));
  }
  if (w.endsWith("est") && w.length > 5) {
    const stem = w.slice(0, -3);
    add(stem);
    add(`${stem}e`);
    add(undoubled(stem));
  }
  if (w.endsWith("er") && w.length > 4) {
    const stem = w.slice(0, -2);
    add(stem);
    add(`${stem}e`);
    add(undoubled(stem));
  }
  if (w.endsWith("ness") && w.length > 6) add(w.slice(0, -4));
  if (w.endsWith("ful") && w.length > 5) add(w.slice(0, -3));
  if (w.endsWith("less") && w.length > 6) add(w.slice(0, -4));
  if (w.endsWith("ish") && w.length > 5) add(w.slice(0, -3));
  if (w.endsWith("en") && w.length > 5) add(w.slice(0, -2));
  if (
    !NO_SUFFIX_FOLD.has(w) &&
    w.endsWith("y") &&
    w.length > 3 &&
    !"aeiou".includes(w[w.length - 2])
  ) {
    add(w.slice(0, -1));
    add(`${w.slice(0, -1)}e`);
    add(undoubled(w.slice(0, -1)));
  }
  return bases;
}

/* ------------------------------------------------------------------ */
/* Parsing                                                             */
/* ------------------------------------------------------------------ */

interface Token {
  text: string;
  normalized: string;
  bases: readonly string[];
  start: number;
  end: number;
  index: number;
  // Lexicon lookups cached on the token: a token belongs to one
  // parse with one lexicon, and several readings ask after it.
  cachedDomains?: readonly ImageDomainId[];
  cachedDomainBase?: string | null;
  cachedSensory?: readonly SensoryChannelId[];
  cachedTenorBase?: string | null;
}

interface ParsedLine {
  index: number;
  text: string;
  section: string | null;
  voice: string | null;
  stanzaIndex: number | null;
  tokens: readonly Token[];
  written: boolean;
}

interface Lexicon {
  domainByBase: ReadonlyMap<string, readonly ImageDomainId[]>;
  sensoryByBase: ReadonlyMap<string, readonly SensoryChannelId[]>;
  tenorWords: ReadonlySet<string>;
  excluded: ReadonlySet<string>;
  notes: readonly string[];
}

interface ParsedInput {
  lines: readonly ParsedLine[];
  lexicon: Lexicon;
}

const TOKEN_PATTERN = /[A-Za-zÀ-ÖØ-öø-ÿ]+(?:['’][A-Za-z]+)?/g;

function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  for (const match of text.matchAll(TOKEN_PATTERN)) {
    const raw = match[0];
    const start = match.index ?? 0;
    const lower = raw.toLowerCase().replace(/’/g, "'");
    // Expand a trailing copula contraction into its own logical
    // token ("it's" -> it + is, "love's a river" -> love + is), so
    // the copular frame can see it. A possessive followed by no
    // article never completes the frame, so this stays safe.
    const contraction = /^(.+?)('s|'re|'m)$/.exec(lower);
    if (contraction && contraction[1].length >= 1) {
      const head = contraction[1];
      const copula =
        contraction[2] === "'re"
          ? "are"
          : contraction[2] === "'m"
            ? "am"
            : "is";
      tokens.push({
        text: raw.slice(0, head.length),
        normalized: head,
        bases: metaphorWordBases(head),
        start,
        end: start + head.length,
        index: tokens.length,
      });
      tokens.push({
        text: raw.slice(head.length),
        normalized: copula,
        bases: [copula],
        start: start + head.length,
        end: start + raw.length,
        index: tokens.length,
      });
      continue;
    }
    const normalized = normalizeMetaphorWord(raw);
    tokens.push({
      text: raw,
      normalized,
      bases: metaphorWordBases(normalized),
      start,
      end: start + raw.length,
      index: tokens.length,
    });
  }
  return tokens;
}

function buildLexicon(input: MetaphorDepthInput): Lexicon {
  const notes: string[] = [];
  const excluded = new Set<string>();
  for (const word of input.excludedWords ?? []) {
    const normalized = normalizeMetaphorWord(word);
    if (normalized) excluded.add(normalized);
  }

  const domainMap = new Map<string, ImageDomainId[]>();
  const addDomainWord = (word: string, domainId: ImageDomainId) => {
    const base = normalizeMetaphorWord(word);
    if (!base || base.includes(" ") || excluded.has(base)) return;
    const existing = domainMap.get(base) ?? [];
    if (!existing.includes(domainId)) {
      existing.push(domainId);
      domainMap.set(base, existing);
    }
  };
  for (const imageDomain of IMAGE_DOMAINS) {
    for (const word of imageDomain.words) addDomainWord(word, imageDomain.id);
  }
  for (const [domainId, words] of Object.entries(
    input.additionalDomainWords ?? {},
  )) {
    if (!IMAGE_DOMAIN_IDS.includes(domainId as ImageDomainId)) {
      notes.push(
        `Additional image words for the unknown field "${domainId}" were left out; the fields are: ${IMAGE_DOMAIN_IDS.join(", ")}.`,
      );
      continue;
    }
    for (const word of words ?? []) {
      if (normalizeMetaphorWord(word).includes(" ")) {
        notes.push(
          `The additional image word "${word}" contains a space and was left out; lexicon entries are single words.`,
        );
        continue;
      }
      addDomainWord(word, domainId as ImageDomainId);
    }
  }

  const sensoryMap = new Map<string, SensoryChannelId[]>();
  const addSensoryWord = (word: string, channelId: SensoryChannelId) => {
    const base = normalizeMetaphorWord(word);
    if (!base || base.includes(" ") || excluded.has(base)) return;
    const existing = sensoryMap.get(base) ?? [];
    if (!existing.includes(channelId)) {
      existing.push(channelId);
      sensoryMap.set(base, existing);
    }
  };
  for (const sensoryChannel of SENSORY_CHANNELS) {
    for (const word of sensoryChannel.words) {
      addSensoryWord(word, sensoryChannel.id);
    }
  }
  for (const [channelId, words] of Object.entries(
    input.additionalSensoryWords ?? {},
  )) {
    if (!SENSORY_CHANNEL_IDS.includes(channelId as SensoryChannelId)) {
      notes.push(
        `Additional sensory words for the unknown channel "${channelId}" were left out; the channels are: ${SENSORY_CHANNEL_IDS.join(", ")}.`,
      );
      continue;
    }
    for (const word of words ?? []) {
      addSensoryWord(word, channelId as SensoryChannelId);
    }
  }

  const tenorWords = new Set<string>();
  for (const word of ABSTRACT_TENOR_WORDS) {
    const base = normalizeMetaphorWord(word);
    if (base && !excluded.has(base)) tenorWords.add(base);
  }
  for (const word of input.additionalTenorWords ?? []) {
    const base = normalizeMetaphorWord(word);
    if (base && !base.includes(" ") && !excluded.has(base)) {
      tenorWords.add(base);
    }
  }

  // Keep every word's fields in catalog order, however they arrived.
  for (const [base, ids] of domainMap) {
    domainMap.set(
      base,
      IMAGE_DOMAIN_IDS.filter((id) => ids.includes(id)),
    );
  }
  for (const [base, ids] of sensoryMap) {
    sensoryMap.set(
      base,
      SENSORY_CHANNEL_IDS.filter((id) => ids.includes(id)),
    );
  }

  return {
    domainByBase: domainMap,
    sensoryByBase: sensoryMap,
    tenorWords,
    excluded,
    notes,
  };
}

function normalizeInput(input: MetaphorDepthTextInput): MetaphorDepthInput {
  if (typeof input === "string") return { lines: input.split("\n") };
  if ("lines" in input) return input;
  return { lines: input };
}

function parseInput(rawInput: MetaphorDepthTextInput): ParsedInput {
  const input = normalizeInput(rawInput);
  const lines: ParsedLine[] = (input.lines ?? []).map((line, index) => {
    const text = typeof line === "string" ? line : (line?.text ?? "");
    return {
      index,
      text,
      section:
        typeof line === "string" ? null : (line?.section?.trim() || null),
      voice: typeof line === "string" ? null : (line?.voice?.trim() || null),
      stanzaIndex:
        typeof line === "string" ? null : (line?.stanzaIndex ?? null),
      tokens: tokenize(text),
      written: text.trim().length > 0,
    };
  });
  return { lines, lexicon: buildLexicon(input) };
}

/* ------------------------------------------------------------------ */
/* Lexicon lookup over tokens                                          */
/* ------------------------------------------------------------------ */

function isExcluded(token: Token, lexicon: Lexicon): boolean {
  return (
    lexicon.excluded.has(token.normalized) ||
    token.bases.some((base) => lexicon.excluded.has(base))
  );
}

function domainsForToken(
  token: Token,
  lexicon: Lexicon,
): readonly ImageDomainId[] {
  if (token.cachedDomains) return token.cachedDomains;
  if (isExcluded(token, lexicon)) {
    token.cachedDomains = [];
    return token.cachedDomains;
  }
  const found = new Set<ImageDomainId>();
  for (const base of token.bases) {
    for (const id of lexicon.domainByBase.get(base) ?? []) found.add(id);
  }
  token.cachedDomains = IMAGE_DOMAIN_IDS.filter((id) => found.has(id));
  return token.cachedDomains;
}

function domainBaseForToken(
  token: Token,
  lexicon: Lexicon,
): string | null {
  if (token.cachedDomainBase !== undefined) return token.cachedDomainBase;
  token.cachedDomainBase = null;
  if (!isExcluded(token, lexicon)) {
    for (const base of token.bases) {
      if (lexicon.domainByBase.has(base)) {
        token.cachedDomainBase = base;
        break;
      }
    }
  }
  return token.cachedDomainBase;
}

function sensoryForToken(
  token: Token,
  lexicon: Lexicon,
): readonly SensoryChannelId[] {
  if (token.cachedSensory) return token.cachedSensory;
  if (isExcluded(token, lexicon)) {
    token.cachedSensory = [];
    return token.cachedSensory;
  }
  const found = new Set<SensoryChannelId>();
  for (const base of token.bases) {
    for (const id of lexicon.sensoryByBase.get(base) ?? []) found.add(id);
  }
  token.cachedSensory = SENSORY_CHANNEL_IDS.filter((id) => found.has(id));
  return token.cachedSensory;
}

function tenorBaseForToken(token: Token, lexicon: Lexicon): string | null {
  if (token.cachedTenorBase !== undefined) return token.cachedTenorBase;
  token.cachedTenorBase = null;
  if (!isExcluded(token, lexicon)) {
    for (const base of token.bases) {
      if (lexicon.tenorWords.has(base)) {
        token.cachedTenorBase = base;
        break;
      }
    }
  }
  return token.cachedTenorBase;
}

/* ------------------------------------------------------------------ */
/* Construction reading                                                */
/* ------------------------------------------------------------------ */

export type MetaphorConstructionKind =
  | "copular"
  | "simile"
  | "appositive"
  | "of-phrase"
  | "image-modifier"
  | "animated-abstract"
  | "conventional-image";

export type MetaphorTenorKind = "abstract" | "pronoun" | "concrete" | "unknown";

export interface MetaphorConstruction {
  id: string;
  kind: MetaphorConstructionKind;
  /** 0-based index into the input lines. */
  lineIndex: number;
  section: string | null;
  voice: string | null;
  /** The line as written. */
  text: string;
  /** The thing talked about, as written; null when the frame names none. */
  tenorText: string | null;
  /** Normalized tenor head word, where one could be read. */
  tenorWord: string | null;
  tenorKind: MetaphorTenorKind;
  /** The thing it is talked about as, as written. */
  vehicleText: string;
  /** Base form of the vehicle head word. */
  vehicleWord: string;
  /** Image fields the vehicle phrase draws on, in catalog order. */
  domains: readonly ImageDomainId[];
  /** Sensory channels the vehicle phrase carries. */
  sensoryChannels: readonly SensoryChannelId[];
  /** True for a negated frame ("grief is not a river"). */
  negated: boolean;
  /**
   * Always "candidate": the frame is observable, the figurative
   * reading is the writer's to confirm.
   */
  certainty: "candidate";
  /** The observable shape behind this reading. */
  reasons: readonly string[];
  /** Descriptive reading of the pairing. Never a verdict. */
  reading: string;
}

interface RawConstruction extends MetaphorConstruction {
  spanStart: number;
  spanEnd: number;
  vehicleTokenIndex: number;
  priority: number;
}

const ARTICLES: ReadonlySet<string> = new Set(["a", "an", "the"]);
const POSSESSIVES: ReadonlySet<string> = new Set([
  "my", "your", "his", "her", "our", "their", "its",
]);
const PRONOUNS: ReadonlySet<string> = new Set([
  "i", "you", "he", "she", "it", "we", "they",
]);
const COPULAS: ReadonlySet<string> = new Set([
  "is", "are", "was", "were", "am", "be", "been", "being",
  "isn't", "aren't", "wasn't", "weren't",
  "becomes", "became", "become",
  "remains", "remained", "remain",
  "stays", "stayed", "stay",
]);
const NEGATED_COPULAS: ReadonlySet<string> = new Set([
  "isn't", "aren't", "wasn't", "weren't",
]);
const NEGATIONS: ReadonlySet<string> = new Set(["not", "never", "no"]);
const SKIPPABLE_ADVERBS: ReadonlySet<string> = new Set([
  "still", "now", "just", "always", "really", "very", "so", "quite",
  "rather", "almost", "nearly", "already", "then", "there", "here",
  "tonight", "today", "again", "often", "sometimes", "only", "even",
]);
const PREPOSITIONS: ReadonlySet<string> = new Set([
  "of", "to", "in", "on", "at", "by", "with", "from", "into", "onto",
  "over", "under", "through", "against", "between", "without",
  "within", "upon", "about", "after", "before", "behind", "beside",
  "beyond", "across", "along", "around", "for", "as", "like", "than",
]);
const CONJUNCTIONS: ReadonlySet<string> = new Set([
  "and", "or", "but", "nor", "yet", "so", "if", "when", "while",
  "because", "though", "although", "until", "unless", "that", "which",
  "who", "whom", "whose", "where", "why", "how", "what",
]);
const AUXILIARIES: ReadonlySet<string> = new Set([
  "is", "are", "was", "were", "am", "be", "been", "being", "has",
  "have", "had", "do", "does", "did", "will", "would", "can", "could",
  "may", "might", "must", "shall", "should",
]);
/** Domain words that read as adjectives after a bare copula. */
const PREDICATE_ADJECTIVES: ReadonlySet<string> = new Set([
  "cold", "warm", "hot", "dark", "bright", "deep", "rich", "poor",
  "sweet", "bitter", "fragile", "transparent", "radiant", "electric",
  "royal", "noble", "divine", "open", "close",
]);
const BODY_TENOR_WORDS: ReadonlySet<string> = new Set([
  "heart", "jaw", "voice", "eye", "hand", "skin", "bone", "blood",
  "breath", "face", "mouth", "tongue", "chest", "shoulder", "spine",
  "skull", "brain", "throat", "finger", "arm", "leg", "foot", "head",
  "neck", "rib", "vein", "nerve", "muscle", "flesh", "body", "tooth",
  "ear", "nose", "lip", "knee", "elbow", "wrist", "ankle", "heel",
  "palm", "fist", "brow", "cheek", "chin", "belly", "waist", "hip",
  "thigh", "toe", "nail", "hair",
]);
/** Image nouns ending in -ing that stand bare as vehicles. */
const BARE_ING_NOUNS: ReadonlySet<string> = new Set([
  "lightning", "building", "string", "ring", "king", "spring",
  "morning", "evening", "ceiling", "feeling", "meaning", "being",
]);
const AS_AS_IDIOMS: ReadonlySet<string> = new Set([
  "soon", "well", "long", "far", "much", "many", "good", "early",
]);

function gapBetween(line: ParsedLine, before: Token, after: Token): string {
  return line.text.slice(before.end, after.start);
}

function hasClauseBoundary(gap: string): boolean {
  return /[,;:—–.!?]/.test(gap);
}

function isContentToken(token: Token): boolean {
  const w = token.normalized;
  return (
    !ARTICLES.has(w) &&
    !POSSESSIVES.has(w) &&
    !PREPOSITIONS.has(w) &&
    !CONJUNCTIONS.has(w) &&
    !AUXILIARIES.has(w) &&
    !COPULAS.has(w) &&
    !NEGATIONS.has(w)
  );
}

interface VehiclePhrase {
  startIndex: number;
  headIndex: number;
  text: string;
  headWord: string;
  domains: readonly ImageDomainId[];
  sensoryChannels: readonly SensoryChannelId[];
}

/**
 * Read a vehicle noun phrase starting at `start`: an optional
 * article or possessive, then up to four content words, of which
 * the last image word is the head ("a locked room", "a burning
 * house"). Returns null when no image word stands in the phrase.
 */
function scanVehiclePhrase(
  line: ParsedLine,
  start: number,
  lexicon: Lexicon,
): VehiclePhrase | null {
  const tokens = line.tokens;
  let i = start;
  let hadArticle = false;
  if (i < tokens.length && ARTICLES.has(tokens[i].normalized)) {
    hadArticle = true;
    i++;
  } else if (i < tokens.length && POSSESSIVES.has(tokens[i].normalized)) {
    hadArticle = true;
    i++;
  }
  while (i < tokens.length && SKIPPABLE_ADVERBS.has(tokens[i].normalized)) {
    i++;
  }
  const phraseStart = i;
  const window: Token[] = [];
  while (i < tokens.length && window.length < 4) {
    const token = tokens[i];
    if (!isContentToken(token) || PRONOUNS.has(token.normalized)) break;
    if (
      window.length > 0 &&
      hasClauseBoundary(gapBetween(line, tokens[i - 1], token))
    ) {
      break;
    }
    window.push(token);
    i++;
  }
  if (window.length === 0) return null;
  let head: Token | null = null;
  for (const token of window) {
    if (domainsForToken(token, lexicon).length > 0) head = token;
  }
  if (!head) return null;
  const headWord = domainBaseForToken(head, lexicon);
  if (!headWord) return null;
  // A bare predicate adjective ("she is cold") is a plain property,
  // not a vehicle; with an article ("a cold") it stands as a noun.
  if (!hadArticle && PREDICATE_ADJECTIVES.has(headWord)) return null;
  // A bare -ing/-ed head ("grief is knocking", "she is locked") is
  // a predicate verb or participle, not a vehicle noun; the
  // animated-abstract reading covers the first shape. Nouns that
  // merely end in -ing keep standing as vehicles.
  if (
    !hadArticle &&
    /(ing|ed)$/.test(head.normalized) &&
    !BARE_ING_NOUNS.has(head.normalized)
  ) {
    return null;
  }
  const phraseTokens = window.slice(0, head.index - phraseStart + 1);
  const domainSet = new Set<ImageDomainId>();
  const sensorySet = new Set<SensoryChannelId>();
  for (const token of phraseTokens) {
    for (const id of domainsForToken(token, lexicon)) domainSet.add(id);
    for (const id of sensoryForToken(token, lexicon)) sensorySet.add(id);
  }
  return {
    startIndex: start,
    headIndex: head.index,
    text: line.text.slice(phraseTokens[0].start, head.end),
    headWord,
    domains: IMAGE_DOMAIN_IDS.filter((id) => domainSet.has(id)),
    sensoryChannels: SENSORY_CHANNEL_IDS.filter((id) => sensorySet.has(id)),
  };
}

interface TenorReading {
  text: string;
  word: string;
  kind: MetaphorTenorKind;
  headIndex: number;
}

function classifyTenor(
  token: Token,
  lexicon: Lexicon,
): { word: string; kind: MetaphorTenorKind } {
  if (PRONOUNS.has(token.normalized)) {
    return { word: token.normalized, kind: "pronoun" };
  }
  const abstractBase = tenorBaseForToken(token, lexicon);
  if (abstractBase) return { word: abstractBase, kind: "abstract" };
  const domainBase = domainBaseForToken(token, lexicon);
  if (domainBase) return { word: domainBase, kind: "concrete" };
  return { word: token.bases[0] ?? token.normalized, kind: "unknown" };
}

/**
 * Read the tenor ending just before token `beforeIndex`: the last
 * content or pronoun word, skipping trailing adverbs, with up to
 * two words of its phrase ("my heart", "the old grief").
 */
function readTenorBefore(
  line: ParsedLine,
  beforeIndex: number,
  lexicon: Lexicon,
): TenorReading | null {
  const tokens = line.tokens;
  let headIndex = beforeIndex - 1;
  while (
    headIndex >= 0 &&
    (SKIPPABLE_ADVERBS.has(tokens[headIndex].normalized) ||
      AUXILIARIES.has(tokens[headIndex].normalized))
  ) {
    headIndex--;
  }
  if (headIndex < 0) return null;
  const head = tokens[headIndex];
  if (
    !PRONOUNS.has(head.normalized) &&
    !isContentToken(head)
  ) {
    return null;
  }
  if (head.normalized === "there") return null;
  const { word, kind } = classifyTenor(head, lexicon);
  let phraseStart = headIndex;
  if (kind !== "pronoun") {
    let steps = 0;
    while (phraseStart > 0 && steps < 2) {
      const prev = tokens[phraseStart - 1];
      if (hasClauseBoundary(gapBetween(line, prev, tokens[phraseStart]))) {
        break;
      }
      if (
        ARTICLES.has(prev.normalized) ||
        POSSESSIVES.has(prev.normalized) ||
        (isContentToken(prev) && !PRONOUNS.has(prev.normalized))
      ) {
        phraseStart--;
        steps++;
        if (ARTICLES.has(prev.normalized) || POSSESSIVES.has(prev.normalized)) {
          break;
        }
      } else {
        break;
      }
    }
  }
  return {
    text: line.text.slice(tokens[phraseStart].start, head.end),
    word,
    kind,
    headIndex,
  };
}

/**
 * Search backwards from `beforeIndex` for the tenor a comparison
 * points at: the nearest abstract or pronoun word within the
 * clause, falling back to the nearest content word.
 */
function searchTenorBefore(
  line: ParsedLine,
  beforeIndex: number,
  lexicon: Lexicon,
): TenorReading | null {
  const tokens = line.tokens;
  let fallback: TenorReading | null = null;
  for (let i = beforeIndex - 1; i >= 0 && beforeIndex - i <= 7; i--) {
    if (
      i + 1 < beforeIndex &&
      hasClauseBoundary(gapBetween(line, tokens[i], tokens[i + 1]))
    ) {
      break;
    }
    const token = tokens[i];
    if (PRONOUNS.has(token.normalized) || tenorBaseForToken(token, lexicon)) {
      const { word, kind } = classifyTenor(token, lexicon);
      return { text: token.text, word, kind, headIndex: i };
    }
    if (!fallback && isContentToken(token)) {
      const { word, kind } = classifyTenor(token, lexicon);
      fallback = { text: token.text, word, kind, headIndex: i };
    }
  }
  return fallback;
}

function domainNames(ids: readonly ImageDomainId[]): string {
  return ids
    .map((id) => getImageDomain(id)?.name.toLowerCase() ?? id)
    .join(" and ");
}

function makeConstruction(
  line: ParsedLine,
  partial: Omit<
    RawConstruction,
    "id" | "lineIndex" | "section" | "voice" | "text" | "certainty"
  >,
): RawConstruction {
  return {
    ...partial,
    id: `${partial.kind}-${line.index}-${partial.spanStart}`,
    lineIndex: line.index,
    section: line.section,
    voice: line.voice,
    text: line.text,
    certainty: "candidate",
  };
}

function vehicleReading(
  tenor: TenorReading | null,
  vehicle: VehiclePhrase,
  frame: string,
): string {
  const fields = domainNames(vehicle.domains);
  return tenor
    ? `“${tenor.text}” is set in terms of “${vehicle.text}” (${fields}) ${frame}.`
    : `“${vehicle.text}” (${fields}) stands as a vehicle ${frame}, with no tenor named in the frame.`;
}

/** Same-field tenor and vehicle read as classification, not picture. */
function isClassification(
  tenor: TenorReading | null,
  vehicle: VehiclePhrase,
  line: ParsedLine,
  lexicon: Lexicon,
): boolean {
  if (!tenor || tenor.kind === "abstract" || tenor.kind === "pronoun") {
    return false;
  }
  if (tenor.word === vehicle.headWord) return true;
  const tenorToken = line.tokens[tenor.headIndex];
  const tenorDomains = domainsForToken(tenorToken, lexicon);
  return tenorDomains.some((id) => vehicle.domains.includes(id));
}

function copularConstructions(
  line: ParsedLine,
  lexicon: Lexicon,
): RawConstruction[] {
  const results: RawConstruction[] = [];
  const tokens = line.tokens;
  for (let i = 0; i < tokens.length; i++) {
    const word = tokens[i].normalized;
    const isTurnInto =
      (word === "turns" || word === "turned" || word === "turn" ||
        word === "grows" || word === "grew" || word === "grow") &&
      tokens[i + 1]?.normalized === "into";
    if (!COPULAS.has(word) && !isTurnInto) continue;

    let vehicleStart = isTurnInto ? i + 2 : i + 1;
    let negated = NEGATED_COPULAS.has(word);
    // Question form ("is grief a river?", "is grief not a river?"):
    // no tenor before the copula, one content word after it, then
    // the vehicle. Read that word as the tenor up front so the
    // vehicle scan starts after it.
    let questionTenor: TenorReading | null = null;
    if (!isTurnInto && !readTenorBefore(line, i, lexicon)) {
      const candidate = tokens[i + 1];
      const afterCandidate = tokens[i + 2];
      if (
        candidate &&
        afterCandidate &&
        (PRONOUNS.has(candidate.normalized) ||
          isContentToken(candidate)) &&
        (ARTICLES.has(afterCandidate.normalized) ||
          POSSESSIVES.has(afterCandidate.normalized) ||
          NEGATIONS.has(afterCandidate.normalized))
      ) {
        const { word: tenorWord, kind } = classifyTenor(candidate, lexicon);
        questionTenor = {
          text: candidate.text,
          word: tenorWord,
          kind,
          headIndex: i + 1,
        };
        vehicleStart = i + 2;
      }
    }
    let skipped = 0;
    while (vehicleStart < tokens.length && skipped < 3) {
      const next = tokens[vehicleStart].normalized;
      if (NEGATIONS.has(next)) {
        negated = true;
        vehicleStart++;
        skipped++;
      } else if (SKIPPABLE_ADVERBS.has(next)) {
        vehicleStart++;
        skipped++;
      } else {
        break;
      }
    }
    const vehicle = scanVehiclePhrase(line, vehicleStart, lexicon);
    if (!vehicle) continue;

    const tenor = questionTenor ?? readTenorBefore(line, i, lexicon);
    const questionForm = questionTenor !== null;
    if (!tenor) continue;
    if (isClassification(tenor, vehicle, line, lexicon)) continue;

    results.push(
      makeConstruction(line, {
        kind: "copular",
        tenorText: tenor.text,
        tenorWord: tenor.word,
        tenorKind: tenor.kind,
        vehicleText: vehicle.text,
        vehicleWord: vehicle.headWord,
        domains: vehicle.domains,
        sensoryChannels: vehicle.sensoryChannels,
        negated,
        reasons: [
          questionForm
            ? `question frame “${word} ${tenor.text} …”`
            : `copular frame “${tenor.text} ${word} …”`,
          ...(negated ? ["the frame is negated"] : []),
          `vehicle “${vehicle.text}” draws on ${domainNames(vehicle.domains)}`,
        ],
        reading: vehicleReading(
          tenor,
          vehicle,
          negated ? "in a negated copular frame" : "in a copular frame",
        ),
        spanStart: Math.min(tenor.headIndex, i),
        spanEnd: vehicle.headIndex,
        vehicleTokenIndex: vehicle.headIndex,
        priority: 4,
      }),
    );
  }
  return results;
}

function simileConstructions(
  line: ParsedLine,
  lexicon: Lexicon,
): RawConstruction[] {
  const results: RawConstruction[] = [];
  const tokens = line.tokens;
  for (let i = 0; i < tokens.length; i++) {
    const word = tokens[i].normalized;

    if (word === "like") {
      const prev = tokens[i - 1];
      // "I like a river" is the verb like, unless punctuation sets
      // the comparison apart ("she, like a storm, …").
      if (
        prev &&
        (PRONOUNS.has(prev.normalized) ||
          ["would", "could", "should"].includes(prev.normalized)) &&
        !hasClauseBoundary(gapBetween(line, prev, tokens[i]))
      ) {
        continue;
      }
      const vehicle = scanVehiclePhrase(line, i + 1, lexicon);
      if (!vehicle) continue;
      const tenor = searchTenorBefore(line, i, lexicon);
      results.push(
        makeConstruction(line, {
          kind: "simile",
          tenorText: tenor?.text ?? null,
          tenorWord: tenor?.word ?? null,
          tenorKind: tenor?.kind ?? "unknown",
          vehicleText: vehicle.text,
          vehicleWord: vehicle.headWord,
          domains: vehicle.domains,
          sensoryChannels: vehicle.sensoryChannels,
          negated: false,
          reasons: [
            `“like ${vehicle.text}” comparison marker`,
            `vehicle “${vehicle.text}” draws on ${domainNames(vehicle.domains)}`,
          ],
          reading: vehicleReading(tenor, vehicle, "in a “like” comparison"),
          spanStart: i,
          spanEnd: vehicle.headIndex,
          vehicleTokenIndex: vehicle.headIndex,
          priority: 4,
        }),
      );
      continue;
    }

    if (word === "as") {
      // "as brave as a lion"
      const middle = tokens[i + 1];
      if (
        middle &&
        tokens[i + 2]?.normalized === "as" &&
        isContentToken(middle) &&
        !AS_AS_IDIOMS.has(middle.normalized)
      ) {
        const vehicle = scanVehiclePhrase(line, i + 3, lexicon);
        if (vehicle) {
          const tenor = searchTenorBefore(line, i, lexicon);
          {
            results.push(
              makeConstruction(line, {
                kind: "simile",
                tenorText: tenor?.text ?? null,
                tenorWord: tenor?.word ?? null,
                tenorKind: tenor?.kind ?? "unknown",
                vehicleText: vehicle.text,
                vehicleWord: vehicle.headWord,
                domains: vehicle.domains,
                sensoryChannels: vehicle.sensoryChannels,
                negated: false,
                reasons: [
                  `“as ${middle.normalized} as ${vehicle.text}” comparison frame`,
                  `vehicle “${vehicle.text}” draws on ${domainNames(vehicle.domains)}`,
                ],
                reading: vehicleReading(
                  tenor,
                  vehicle,
                  "in an “as … as” comparison",
                ),
                spanStart: i,
                spanEnd: vehicle.headIndex,
                vehicleTokenIndex: vehicle.headIndex,
                priority: 4,
              }),
            );
          }
          continue;
        }
      }
      // "cold as ice" — a single "as" after a content word. The
      // vehicle must end the phrase, so a clause opener like
      // "as the river rose" does not read as a comparison.
      const prev = tokens[i - 1];
      if (!prev || !isContentToken(prev)) continue;
      if (tokens[i - 2]?.normalized === "as") continue;
      const vehicle = scanVehiclePhrase(line, i + 1, lexicon);
      if (!vehicle) continue;
      const after = tokens[vehicle.headIndex + 1];
      if (
        after &&
        isContentToken(after) &&
        !SKIPPABLE_ADVERBS.has(after.normalized) &&
        !hasClauseBoundary(
          gapBetween(line, tokens[vehicle.headIndex], after),
        )
      ) {
        continue;
      }
      const tenor = searchTenorBefore(line, i, lexicon);
      results.push(
        makeConstruction(line, {
          kind: "simile",
          tenorText: tenor?.text ?? null,
          tenorWord: tenor?.word ?? null,
          tenorKind: tenor?.kind ?? "unknown",
          vehicleText: vehicle.text,
          vehicleWord: vehicle.headWord,
          domains: vehicle.domains,
          sensoryChannels: vehicle.sensoryChannels,
          negated: false,
          reasons: [
            `“${prev.normalized} as ${vehicle.text}” comparison frame`,
            `vehicle “${vehicle.text}” draws on ${domainNames(vehicle.domains)}`,
          ],
          reading: vehicleReading(tenor, vehicle, "in an “as” comparison"),
          spanStart: i,
          spanEnd: vehicle.headIndex,
          vehicleTokenIndex: vehicle.headIndex,
          priority: 4,
        }),
      );
    }
  }
  return results;
}

function appositiveConstructions(
  line: ParsedLine,
  lexicon: Lexicon,
): RawConstruction[] {
  const results: RawConstruction[] = [];
  const tokens = line.tokens;
  for (let i = 1; i < tokens.length; i++) {
    if (!ARTICLES.has(tokens[i].normalized)) continue;
    const tenorToken = tokens[i - 1];
    if (
      !PRONOUNS.has(tenorToken.normalized) &&
      !isContentToken(tenorToken)
    ) {
      continue;
    }
    const beforeGap = gapBetween(line, tenorToken, tokens[i]);
    if (!/[,—–:]/.test(beforeGap)) continue;
    const vehicle = scanVehiclePhrase(line, i, lexicon);
    if (!vehicle) continue;
    const after = tokens[vehicle.headIndex + 1];
    if (after) {
      const afterGap = gapBetween(line, tokens[vehicle.headIndex], after);
      if (!/[,—–.;:!?]/.test(afterGap)) continue;
    }
    const { word, kind } = classifyTenor(tenorToken, lexicon);
    const tenor: TenorReading = {
      text: tenorToken.text,
      word,
      kind,
      headIndex: i - 1,
    };
    if (isClassification(tenor, vehicle, line, lexicon)) continue;
    results.push(
      makeConstruction(line, {
        kind: "appositive",
        tenorText: tenor.text,
        tenorWord: tenor.word,
        tenorKind: tenor.kind,
        vehicleText: vehicle.text,
        vehicleWord: vehicle.headWord,
        domains: vehicle.domains,
        sensoryChannels: vehicle.sensoryChannels,
        negated: false,
        reasons: [
          `appositive set off by punctuation after “${tenor.text}”`,
          `vehicle “${vehicle.text}” draws on ${domainNames(vehicle.domains)}`,
        ],
        reading: vehicleReading(tenor, vehicle, "in an appositive"),
        spanStart: i - 1,
        spanEnd: vehicle.headIndex,
        vehicleTokenIndex: vehicle.headIndex,
        priority: 4,
      }),
    );
  }
  return results;
}

function ofPhraseConstructions(
  line: ParsedLine,
  lexicon: Lexicon,
): RawConstruction[] {
  const results: RawConstruction[] = [];
  const tokens = line.tokens;
  for (let i = 1; i < tokens.length; i++) {
    if (tokens[i].normalized !== "of") continue;
    const a = tokens[i - 1];
    if (!isContentToken(a)) continue;
    let bIndex = i + 1;
    if (bIndex < tokens.length && ARTICLES.has(tokens[bIndex].normalized)) {
      bIndex++;
    } else if (
      bIndex < tokens.length &&
      POSSESSIVES.has(tokens[bIndex].normalized)
    ) {
      bIndex++;
    }
    const b = tokens[bIndex];
    if (!b || !isContentToken(b)) continue;

    const aDomains = domainsForToken(a, lexicon);
    const bDomains = domainsForToken(b, lexicon);
    const aAbstract = tenorBaseForToken(a, lexicon);
    const bAbstract = tenorBaseForToken(b, lexicon);
    const aBody = a.bases.some((base) => BODY_TENOR_WORDS.has(base));

    // "a sea of grief": vehicle first, abstract tenor after "of".
    // "the teeth of the wind": body vehicle, concrete tenor.
    // "a heart of stone": tenor first, vehicle after "of".
    let vehicleToken: Token;
    let tenorToken: Token;
    let vehicleFirst: boolean;
    if (aDomains.length > 0 && bAbstract) {
      vehicleToken = a;
      tenorToken = b;
      vehicleFirst = true;
    } else if (aBody && bDomains.length > 0 && !aAbstract) {
      vehicleToken = a;
      tenorToken = b;
      vehicleFirst = true;
    } else if ((aAbstract || aBody) && bDomains.length > 0) {
      vehicleToken = b;
      tenorToken = a;
      vehicleFirst = false;
    } else {
      continue;
    }
    const vehicleWord = domainBaseForToken(vehicleToken, lexicon);
    if (!vehicleWord) continue;
    const { word: tenorWord, kind: tenorKind } = classifyTenor(
      tenorToken,
      lexicon,
    );
    if (tenorWord === vehicleWord) continue;
    const domains = domainsForToken(vehicleToken, lexicon);
    const sensoryChannels = sensoryForToken(vehicleToken, lexicon);
    results.push(
      makeConstruction(line, {
        kind: "of-phrase",
        tenorText: tenorToken.text,
        tenorWord,
        tenorKind,
        vehicleText: vehicleToken.text,
        vehicleWord,
        domains,
        sensoryChannels,
        negated: false,
        reasons: [
          vehicleFirst
            ? `“${a.normalized} of ${b.normalized}” phrase, vehicle before “of”`
            : `“${a.normalized} of ${b.normalized}” phrase, vehicle after “of”`,
          `vehicle “${vehicleToken.text}” draws on ${domainNames(domains)}`,
        ],
        reading: `“${tenorToken.text}” is set in terms of “${vehicleToken.text}” (${domainNames(domains)}) in an “of” phrase.`,
        spanStart: i - 1,
        spanEnd: bIndex,
        vehicleTokenIndex: vehicleToken.index,
        priority: 3,
      }),
    );
  }
  return results;
}

function imageModifierConstructions(
  line: ParsedLine,
  lexicon: Lexicon,
): RawConstruction[] {
  const results: RawConstruction[] = [];
  const tokens = line.tokens;
  for (let i = 0; i + 1 < tokens.length; i++) {
    const a = tokens[i];
    const b = tokens[i + 1];
    if (hasClauseBoundary(gapBetween(line, a, b))) continue;
    const aDomains = domainsForToken(a, lexicon);
    if (aDomains.length === 0) continue;
    const bAbstract = tenorBaseForToken(b, lexicon);
    const bBody = b.bases.some((base) => BODY_TENOR_WORDS.has(base));
    const bDomains = domainsForToken(b, lexicon);
    // An abstract word that is also a concrete image word ("road
    // home") reads as two concrete words side by side, not as a
    // vehicle modifying a tenor — unless it is a body word, the
    // classic seat of the figure ("stone heart").
    if (!bBody && !(bAbstract && bDomains.length === 0)) continue;
    if (bDomains.some((id) => aDomains.includes(id))) continue;
    const vehicleWord = domainBaseForToken(a, lexicon);
    if (!vehicleWord) continue;
    const { word: tenorWord, kind: tenorKind } = classifyTenor(b, lexicon);
    if (tenorWord === vehicleWord) continue;
    results.push(
      makeConstruction(line, {
        kind: "image-modifier",
        tenorText: b.text,
        tenorWord,
        tenorKind,
        vehicleText: a.text,
        vehicleWord,
        domains: aDomains,
        sensoryChannels: sensoryForToken(a, lexicon),
        negated: false,
        reasons: [
          `image word “${a.normalized}” modifying “${b.normalized}”`,
          `vehicle “${a.text}” draws on ${domainNames(aDomains)}`,
        ],
        reading: `“${b.text}” is set in terms of “${a.text}” (${domainNames(aDomains)}) as a modifier.`,
        spanStart: i,
        spanEnd: i + 1,
        vehicleTokenIndex: a.index,
        priority: 2,
      }),
    );
  }
  return results;
}

function animatedAbstractConstructions(
  line: ParsedLine,
  lexicon: Lexicon,
): RawConstruction[] {
  const results: RawConstruction[] = [];
  const tokens = line.tokens;
  for (let i = 0; i < tokens.length; i++) {
    const tenorBase = tenorBaseForToken(tokens[i], lexicon);
    if (!tenorBase) continue;
    let verbIndex = i + 1;
    if (
      verbIndex < tokens.length &&
      (SKIPPABLE_ADVERBS.has(tokens[verbIndex].normalized) ||
        AUXILIARIES.has(tokens[verbIndex].normalized))
    ) {
      verbIndex++;
    }
    const verb = tokens[verbIndex];
    if (!verb) continue;
    if (
      hasClauseBoundary(gapBetween(line, tokens[i], tokens[i + 1] ?? verb))
    ) {
      continue;
    }
    const verbBase = verb.bases.find(
      (base) => base in ANIMATED_ABSTRACT_VERBS,
    );
    if (!verbBase || isExcluded(verb, lexicon)) continue;
    const domainId = ANIMATED_ABSTRACT_VERBS[verbBase];
    results.push(
      makeConstruction(line, {
        kind: "animated-abstract",
        tenorText: tokens[i].text,
        tenorWord: tenorBase,
        tenorKind: "abstract",
        vehicleText: verb.text,
        vehicleWord: verbBase,
        domains: [domainId],
        sensoryChannels: sensoryForToken(verb, lexicon),
        negated: false,
        reasons: [
          `abstract subject “${tokens[i].normalized}” with the concrete action “${verb.normalized}”`,
          `the action draws on ${domainNames([domainId])}`,
        ],
        reading: `“${tokens[i].text}” carries the concrete action “${verb.text}” (${domainNames([domainId])}).`,
        spanStart: i,
        spanEnd: verbIndex,
        vehicleTokenIndex: verb.index,
        priority: 1,
      }),
    );
  }
  return results;
}

/** Conventional phrases indexed by their first pattern token. */
const CONVENTIONAL_BY_FIRST_TOKEN: ReadonlyMap<
  string,
  readonly ConventionalImage[]
> = (() => {
  const map = new Map<string, ConventionalImage[]>();
  for (const entry of CONVENTIONAL_IMAGES) {
    const first = entry.pattern.split(" ")[0];
    const list = map.get(first) ?? [];
    list.push(entry);
    map.set(first, list);
  }
  return map;
})();

function conventionalConstructions(
  line: ParsedLine,
  lexicon: Lexicon,
): RawConstruction[] {
  const results: RawConstruction[] = [];
  const tokens = line.tokens;
  for (let start = 0; start < tokens.length; start++) {
    const firstToken = tokens[start];
    const candidateEntries = new Set<ConventionalImage>();
    for (const key of [firstToken.normalized, ...firstToken.bases]) {
      for (const entry of CONVENTIONAL_BY_FIRST_TOKEN.get(key) ?? []) {
        candidateEntries.add(entry);
      }
    }
    for (const entry of candidateEntries) {
      const patternTokens = entry.pattern.split(" ");
      if (start + patternTokens.length > tokens.length) continue;
      let matched = true;
      for (let k = 0; k < patternTokens.length; k++) {
        const patternToken = patternTokens[k];
        const token = tokens[start + k];
        if (patternToken === "*") {
          if (!POSSESSIVES.has(token.normalized)) {
            matched = false;
            break;
          }
        } else if (
          token.normalized !== patternToken &&
          !token.bases.includes(patternToken)
        ) {
          matched = false;
          break;
        }
        if (isExcluded(token, lexicon)) {
          matched = false;
          break;
        }
      }
      if (!matched) continue;
      const spanTokens = tokens.slice(start, start + patternTokens.length);
      let vehicleToken = spanTokens[spanTokens.length - 1];
      for (const token of spanTokens) {
        if (
          domainsForToken(token, lexicon).some((id) =>
            entry.domains.includes(id),
          )
        ) {
          vehicleToken = token;
        }
      }
      const vehicleWord =
        domainBaseForToken(vehicleToken, lexicon) ??
        vehicleToken.bases[0] ??
        vehicleToken.normalized;
      const tenorWord = entry.tenorWord ?? null;
      results.push(
        makeConstruction(line, {
          kind: "conventional-image",
          tenorText: tenorWord,
          tenorWord,
          tenorKind: !tenorWord
            ? "unknown"
            : lexicon.tenorWords.has(tenorWord)
              ? "abstract"
              : BODY_TENOR_WORDS.has(tenorWord)
                ? "concrete"
                : "unknown",
          vehicleText: line.text.slice(
            spanTokens[0].start,
            spanTokens[spanTokens.length - 1].end,
          ),
          vehicleWord,
          domains: entry.domains,
          sensoryChannels: sensoryForToken(vehicleToken, lexicon),
          negated: false,
          reasons: [
            `conventional phrase “${entry.pattern.replace(" * ", " … ")}”`,
            entry.gloss,
          ],
          reading: tenorWord
            ? `“${tenorWord}” arrives in the conventional image “${line.text.slice(spanTokens[0].start, spanTokens[spanTokens.length - 1].end)}” (${domainNames(entry.domains)}).`
            : `The conventional image “${line.text.slice(spanTokens[0].start, spanTokens[spanTokens.length - 1].end)}” (${domainNames(entry.domains)}) stands in the line.`,
          spanStart: start,
          spanEnd: start + patternTokens.length - 1,
          vehicleTokenIndex: vehicleToken.index,
          priority: 5,
        }),
      );
    }
  }
  return results;
}

function readConstructions(parsed: ParsedInput): RawConstruction[] {
  const all: RawConstruction[] = [];
  for (const line of parsed.lines) {
    if (!line.written) continue;
    const candidates = [
      ...conventionalConstructions(line, parsed.lexicon),
      ...copularConstructions(line, parsed.lexicon),
      ...simileConstructions(line, parsed.lexicon),
      ...appositiveConstructions(line, parsed.lexicon),
      ...ofPhraseConstructions(line, parsed.lexicon),
      ...imageModifierConstructions(line, parsed.lexicon),
      ...animatedAbstractConstructions(line, parsed.lexicon),
    ];
    // Overlapping readings of the same words keep the frame that
    // says the most about them: a conventional phrase over the
    // "of" phrase inside it, a copular frame over the modifier
    // inside its vehicle. Distinct pairings in one line all stay.
    candidates.sort(
      (a, b) =>
        b.priority - a.priority ||
        b.spanEnd - b.spanStart - (a.spanEnd - a.spanStart) ||
        a.spanStart - b.spanStart,
    );
    const kept: RawConstruction[] = [];
    for (const candidate of candidates) {
      const overlaps = kept.some(
        (other) =>
          candidate.spanStart <= other.spanEnd &&
          other.spanStart <= candidate.spanEnd,
      );
      if (!overlaps) kept.push(candidate);
    }
    kept.sort((a, b) => a.spanStart - b.spanStart);
    all.push(...kept);
  }
  return all;
}

function publicConstruction(raw: RawConstruction): MetaphorConstruction {
  const {
    spanStart: _spanStart,
    spanEnd: _spanEnd,
    vehicleTokenIndex: _vehicleTokenIndex,
    priority: _priority,
    ...rest
  } = raw;
  return rest;
}

/* ------------------------------------------------------------------ */
/* Image systems                                                       */
/* ------------------------------------------------------------------ */

export interface ImageOccurrence {
  lineIndex: number;
  tokenIndex: number;
  section: string | null;
  voice: string | null;
  /** The word as written. */
  word: string;
  /** Base form the lexicon matched. */
  baseWord: string;
  domains: readonly ImageDomainId[];
  /** True when this word is the vehicle head of a construction. */
  asVehicle: boolean;
}

export interface ImageDomainCount {
  domain: ImageDomainId;
  count: number;
  /** Share of all domain assignments (a word can carry two fields). */
  share: number;
}

export interface ImageLineProfile {
  lineIndex: number;
  section: string | null;
  voice: string | null;
  occurrenceCount: number;
  domainCounts: readonly ImageDomainCount[];
  /** Fields present on the line, in catalog order. */
  domains: readonly ImageDomainId[];
  /**
   * Field(s) with the most occurrences on the line; more than one
   * entry means a tie, reported as a tie.
   */
  primaryDomains: readonly ImageDomainId[];
}

export interface ImageWordCount {
  word: string;
  count: number;
}

export interface ImageDomainSummary {
  domain: ImageDomainId;
  name: string;
  /** Occurrences carrying this field. */
  count: number;
  /** Share of all domain assignments. */
  share: number;
  distinctWordCount: number;
  words: readonly ImageWordCount[];
  lineIndices: readonly number[];
  sections: readonly string[];
  firstLineIndex: number;
  lastLineIndex: number;
  /** Constructions whose vehicle draws on this field. */
  vehicleCount: number;
  /** Longest run of consecutive written lines carrying this field. */
  longestRun: number;
  /** Times the field returns after an absence of 2+ written lines. */
  returnCount: number;
  /** Longest absence, in written lines, between two appearances. */
  longestAbsence: number;
}

export interface ImageRun {
  domain: ImageDomainId;
  startLineIndex: number;
  endLineIndex: number;
  /** Consecutive written lines in the run. */
  length: number;
  lineIndices: readonly number[];
}

export interface ImageTransition {
  fromLineIndex: number;
  toLineIndex: number;
  fromDomain: ImageDomainId;
  toDomain: ImageDomainId;
}

export interface ImageCooccurrence {
  domains: readonly [ImageDomainId, ImageDomainId];
  /** Lines where both fields appear. */
  count: number;
  lineIndices: readonly number[];
}

export interface ImageGroupProfile {
  /** Section or voice label; null for lines with no section label. */
  label: string | null;
  writtenLineCount: number;
  occurrenceCount: number;
  imageBearingLineCount: number;
  domainCounts: readonly ImageDomainCount[];
  primaryDomains: readonly ImageDomainId[];
}

export interface ImageSystemResult {
  writtenLineCount: number;
  wordCount: number;
  /** Tokens the image lexicon knows. */
  occurrenceCount: number;
  /** Domain assignments; a two-field word contributes two. */
  domainAssignmentCount: number;
  imageBearingLineCount: number;
  /** Share of written lines carrying at least one image word. */
  imageBearingShare: number;
  occurrencesPer100Words: number;
  occurrences: readonly ImageOccurrence[];
  lines: readonly ImageLineProfile[];
  /** Fields present, most frequent first, catalog order on ties. */
  domains: readonly ImageDomainSummary[];
  /** Field(s) tied for most frequent; empty when none appear. */
  mostFrequentDomains: readonly ImageDomainId[];
  /** Share of assignments held by the most frequent field. */
  topDomainShare: number;
  /** Share of assignments held by the three most frequent fields. */
  topThreeDomainShare: number;
  /**
   * Leading field of each written line in order, null where a line
   * carries no image word. Ties resolve to catalog order here; the
   * per-line profile reports the tie itself.
   */
  domainSequence: readonly (ImageDomainId | null)[];
  transitions: readonly ImageTransition[];
  /** Extended-image runs of 2+ consecutive written lines. */
  runs: readonly ImageRun[];
  /** Field pairs meeting inside one line, most frequent first. */
  cooccurrences: readonly ImageCooccurrence[];
  sectionProfiles: readonly ImageGroupProfile[];
  /** Empty when no line carries a voice label. */
  voiceProfiles: readonly ImageGroupProfile[];
  notes: readonly string[];
}

function shareOf(part: number, whole: number): number {
  return whole === 0 ? 0 : part / whole;
}

function domainCountsFrom(
  counts: ReadonlyMap<ImageDomainId, number>,
  assignmentTotal: number,
): ImageDomainCount[] {
  return IMAGE_DOMAIN_IDS.filter((id) => (counts.get(id) ?? 0) > 0)
    .map((id) => ({
      domain: id,
      count: counts.get(id) ?? 0,
      share: shareOf(counts.get(id) ?? 0, assignmentTotal),
    }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        IMAGE_DOMAIN_IDS.indexOf(a.domain) -
          IMAGE_DOMAIN_IDS.indexOf(b.domain),
    );
}

function primaryDomainsFrom(
  counts: ReadonlyMap<ImageDomainId, number>,
): ImageDomainId[] {
  let best = 0;
  for (const count of counts.values()) best = Math.max(best, count);
  if (best === 0) return [];
  return IMAGE_DOMAIN_IDS.filter((id) => counts.get(id) === best);
}

function readOccurrences(
  parsed: ParsedInput,
  constructions: readonly RawConstruction[],
): ImageOccurrence[] {
  const vehicleTokens = new Set(
    constructions.map((c) => `${c.lineIndex}:${c.vehicleTokenIndex}`),
  );
  const occurrences: ImageOccurrence[] = [];
  for (const line of parsed.lines) {
    if (!line.written) continue;
    for (const token of line.tokens) {
      const domains = domainsForToken(token, parsed.lexicon);
      if (domains.length === 0) continue;
      const baseWord = domainBaseForToken(token, parsed.lexicon);
      if (!baseWord) continue;
      occurrences.push({
        lineIndex: line.index,
        tokenIndex: token.index,
        section: line.section,
        voice: line.voice,
        word: token.text,
        baseWord,
        domains,
        asVehicle: vehicleTokens.has(`${line.index}:${token.index}`),
      });
    }
  }
  return occurrences;
}

function groupProfiles(
  writtenLines: readonly ParsedLine[],
  occurrences: readonly ImageOccurrence[],
  keyOf: (line: ParsedLine) => string | null,
  includeNull: boolean,
): ImageGroupProfile[] {
  const order: (string | null)[] = [];
  const groups = new Map<
    string | null,
    { lines: ParsedLine[]; occurrences: ImageOccurrence[] }
  >();
  for (const line of writtenLines) {
    const key = keyOf(line);
    if (key === null && !includeNull) continue;
    if (!groups.has(key)) {
      groups.set(key, { lines: [], occurrences: [] });
      order.push(key);
    }
    groups.get(key)?.lines.push(line);
  }
  const lineKeys = new Map<number, string | null>();
  for (const line of writtenLines) lineKeys.set(line.index, keyOf(line));
  for (const occurrence of occurrences) {
    const key = lineKeys.get(occurrence.lineIndex);
    if (key === undefined || (key === null && !includeNull)) continue;
    groups.get(key)?.occurrences.push(occurrence);
  }
  return order.map((key) => {
    const group = groups.get(key) ?? { lines: [], occurrences: [] };
    const counts = new Map<ImageDomainId, number>();
    let assignments = 0;
    const bearing = new Set<number>();
    for (const occurrence of group.occurrences) {
      bearing.add(occurrence.lineIndex);
      for (const id of occurrence.domains) {
        counts.set(id, (counts.get(id) ?? 0) + 1);
        assignments++;
      }
    }
    return {
      label: key,
      writtenLineCount: group.lines.length,
      occurrenceCount: group.occurrences.length,
      imageBearingLineCount: bearing.size,
      domainCounts: domainCountsFrom(counts, assignments),
      primaryDomains: primaryDomainsFrom(counts),
    };
  });
}

function imageSystems(
  parsed: ParsedInput,
  occurrences: readonly ImageOccurrence[],
  constructions: readonly RawConstruction[],
): ImageSystemResult {
  const writtenLines = parsed.lines.filter((line) => line.written);
  const wordCount = writtenLines.reduce(
    (sum, line) => sum + line.tokens.length,
    0,
  );
  const assignmentTotal = occurrences.reduce(
    (sum, occurrence) => sum + occurrence.domains.length,
    0,
  );

  const occurrencesByLine = new Map<number, ImageOccurrence[]>();
  for (const occurrence of occurrences) {
    const list = occurrencesByLine.get(occurrence.lineIndex) ?? [];
    list.push(occurrence);
    occurrencesByLine.set(occurrence.lineIndex, list);
  }

  const lines: ImageLineProfile[] = writtenLines.map((line) => {
    const lineOccurrences = occurrencesByLine.get(line.index) ?? [];
    const counts = new Map<ImageDomainId, number>();
    let assignments = 0;
    for (const occurrence of lineOccurrences) {
      for (const id of occurrence.domains) {
        counts.set(id, (counts.get(id) ?? 0) + 1);
        assignments++;
      }
    }
    return {
      lineIndex: line.index,
      section: line.section,
      voice: line.voice,
      occurrenceCount: lineOccurrences.length,
      domainCounts: domainCountsFrom(counts, assignments),
      domains: IMAGE_DOMAIN_IDS.filter((id) => counts.has(id)),
      primaryDomains: primaryDomainsFrom(counts),
    };
  });

  const imageBearingLineCount = lines.filter(
    (line) => line.occurrenceCount > 0,
  ).length;

  // Per-field summaries, runs, and returns. Positions are counted
  // over written lines in order, so blank lines neither extend nor
  // break a run.
  const writtenPosition = new Map<number, number>();
  writtenLines.forEach((line, position) =>
    writtenPosition.set(line.index, position),
  );
  const occurrencesByDomain = new Map<ImageDomainId, ImageOccurrence[]>();
  for (const occurrence of occurrences) {
    for (const id of occurrence.domains) {
      const list = occurrencesByDomain.get(id) ?? [];
      list.push(occurrence);
      occurrencesByDomain.set(id, list);
    }
  }
  const vehicleCountByDomain = new Map<ImageDomainId, number>();
  for (const construction of constructions) {
    for (const id of construction.domains) {
      vehicleCountByDomain.set(id, (vehicleCountByDomain.get(id) ?? 0) + 1);
    }
  }
  const domains: ImageDomainSummary[] = [];
  const runs: ImageRun[] = [];
  for (const domainId of IMAGE_DOMAIN_IDS) {
    const domainOccurrences = occurrencesByDomain.get(domainId) ?? [];
    if (domainOccurrences.length === 0) continue;
    const wordCounts = new Map<string, number>();
    for (const occurrence of domainOccurrences) {
      wordCounts.set(
        occurrence.baseWord,
        (wordCounts.get(occurrence.baseWord) ?? 0) + 1,
      );
    }
    const lineIndices = [
      ...new Set(domainOccurrences.map((o) => o.lineIndex)),
    ].sort((a, b) => a - b);
    const sections: string[] = [];
    for (const occurrence of domainOccurrences) {
      if (occurrence.section && !sections.includes(occurrence.section)) {
        sections.push(occurrence.section);
      }
    }
    const positions = lineIndices
      .map((index) => writtenPosition.get(index) ?? 0)
      .sort((a, b) => a - b);
    let longestRun = positions.length > 0 ? 1 : 0;
    let currentRun = 1;
    let returnCount = 0;
    let longestAbsence = 0;
    for (let i = 1; i < positions.length; i++) {
      const gap = positions[i] - positions[i - 1] - 1;
      if (gap === 0) {
        currentRun++;
        longestRun = Math.max(longestRun, currentRun);
      } else {
        if (currentRun >= 2) {
          runs.push({
            domain: domainId,
            startLineIndex: lineIndices[i - currentRun],
            endLineIndex: lineIndices[i - 1],
            length: currentRun,
            lineIndices: lineIndices.slice(i - currentRun, i),
          });
        }
        currentRun = 1;
        longestAbsence = Math.max(longestAbsence, gap);
        if (gap >= 2) returnCount++;
      }
    }
    if (currentRun >= 2) {
      runs.push({
        domain: domainId,
        startLineIndex: lineIndices[lineIndices.length - currentRun],
        endLineIndex: lineIndices[lineIndices.length - 1],
        length: currentRun,
        lineIndices: lineIndices.slice(lineIndices.length - currentRun),
      });
    }
    domains.push({
      domain: domainId,
      name: getImageDomain(domainId)?.name ?? domainId,
      count: domainOccurrences.length,
      share: shareOf(domainOccurrences.length, assignmentTotal),
      distinctWordCount: wordCounts.size,
      words: [...wordCounts.entries()]
        .map(([word, count]) => ({ word, count }))
        .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word)),
      lineIndices,
      sections,
      firstLineIndex: lineIndices[0],
      lastLineIndex: lineIndices[lineIndices.length - 1],
      vehicleCount: vehicleCountByDomain.get(domainId) ?? 0,
      longestRun,
      returnCount,
      longestAbsence,
    });
  }
  domains.sort(
    (a, b) =>
      b.count - a.count ||
      IMAGE_DOMAIN_IDS.indexOf(a.domain) - IMAGE_DOMAIN_IDS.indexOf(b.domain),
  );
  runs.sort(
    (a, b) =>
      b.length - a.length ||
      a.startLineIndex - b.startLineIndex ||
      IMAGE_DOMAIN_IDS.indexOf(a.domain) - IMAGE_DOMAIN_IDS.indexOf(b.domain),
  );

  const mostFrequentDomains =
    domains.length === 0
      ? []
      : domains
          .filter((summary) => summary.count === domains[0].count)
          .map((summary) => summary.domain);
  const topDomainShare = domains[0]?.share ?? 0;
  const topThreeDomainShare = shareOf(
    domains.slice(0, 3).reduce((sum, summary) => sum + summary.count, 0),
    assignmentTotal,
  );

  const domainSequence = lines.map(
    (line) => line.primaryDomains[0] ?? null,
  );
  const transitions: ImageTransition[] = [];
  for (let i = 1; i < lines.length; i++) {
    const from = domainSequence[i - 1];
    const to = domainSequence[i];
    if (from && to && from !== to) {
      transitions.push({
        fromLineIndex: lines[i - 1].lineIndex,
        toLineIndex: lines[i].lineIndex,
        fromDomain: from,
        toDomain: to,
      });
    }
  }

  const pairMap = new Map<
    string,
    { domains: [ImageDomainId, ImageDomainId]; lineIndices: number[] }
  >();
  for (const line of lines) {
    for (let i = 0; i < line.domains.length; i++) {
      for (let j = i + 1; j < line.domains.length; j++) {
        const pair: [ImageDomainId, ImageDomainId] = [
          line.domains[i],
          line.domains[j],
        ];
        const key = pair.join("|");
        const entry = pairMap.get(key) ?? { domains: pair, lineIndices: [] };
        entry.lineIndices.push(line.lineIndex);
        pairMap.set(key, entry);
      }
    }
  }
  const cooccurrences: ImageCooccurrence[] = [...pairMap.values()]
    .map((entry) => ({
      domains: entry.domains,
      count: entry.lineIndices.length,
      lineIndices: entry.lineIndices,
    }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        a.domains[0].localeCompare(b.domains[0]) ||
        a.domains[1].localeCompare(b.domains[1]),
    );

  const notes: string[] = [...parsed.lexicon.notes];
  if (writtenLines.length > 0 && occurrences.length === 0) {
    notes.push(
      "No image words the lexicon knows appear yet. An image field built from other words stays invisible until those words are added through additionalDomainWords.",
    );
  }
  if (occurrences.length > 0) {
    notes.push(
      "Image occurrences count literal and figurative uses alike: the system is built from the words on the page either way.",
    );
  }

  return {
    writtenLineCount: writtenLines.length,
    wordCount,
    occurrenceCount: occurrences.length,
    domainAssignmentCount: assignmentTotal,
    imageBearingLineCount,
    imageBearingShare: shareOf(imageBearingLineCount, writtenLines.length),
    occurrencesPer100Words:
      wordCount === 0 ? 0 : (occurrences.length / wordCount) * 100,
    occurrences,
    lines,
    domains,
    mostFrequentDomains,
    topDomainShare,
    topThreeDomainShare,
    domainSequence,
    transitions,
    runs,
    cooccurrences,
    sectionProfiles: groupProfiles(
      writtenLines,
      occurrences,
      (line) => line.section,
      true,
    ),
    voiceProfiles: groupProfiles(
      writtenLines,
      occurrences,
      (line) => line.voice,
      false,
    ),
    notes,
  };
}

/** Image systems: fields, distribution, runs, returns, meetings. */
export function analyzeImageSystems(
  input: MetaphorDepthTextInput,
): ImageSystemResult {
  const parsed = parseInput(input);
  const constructions = readConstructions(parsed);
  return imageSystems(
    parsed,
    readOccurrences(parsed, constructions),
    constructions,
  );
}

/* ------------------------------------------------------------------ */
/* Tenor and vehicle                                                   */
/* ------------------------------------------------------------------ */

export interface MetaphorKindCount {
  kind: MetaphorConstructionKind;
  count: number;
}

export interface TenorMapping {
  tenorWord: string;
  tenorKind: MetaphorTenorKind;
  constructionCount: number;
  /** Distinct vehicle head words paired with this tenor, in order seen. */
  vehicleWords: readonly string[];
  domains: readonly ImageDomainId[];
  kinds: readonly MetaphorConstructionKind[];
  lineIndices: readonly number[];
}

export interface VehicleMapping {
  vehicleWord: string;
  constructionCount: number;
  /** Distinct tenor head words paired with this vehicle, in order seen. */
  tenorWords: readonly string[];
  domains: readonly ImageDomainId[];
  kinds: readonly MetaphorConstructionKind[];
  lineIndices: readonly number[];
}

export interface TenorVehicleResult {
  constructionCount: number;
  countsByKind: readonly MetaphorKindCount[];
  constructions: readonly MetaphorConstruction[];
  tenorMappings: readonly TenorMapping[];
  vehicleMappings: readonly VehicleMapping[];
  distinctTenorCount: number;
  distinctVehicleCount: number;
  abstractTenorCount: number;
  pronounTenorCount: number;
  concreteTenorCount: number;
  unknownTenorCount: number;
  negatedCount: number;
  notes: readonly string[];
}

const CONSTRUCTION_KINDS: readonly MetaphorConstructionKind[] = [
  "copular",
  "simile",
  "appositive",
  "of-phrase",
  "image-modifier",
  "animated-abstract",
  "conventional-image",
];

function tenorVehicle(
  parsed: ParsedInput,
  rawConstructions: readonly RawConstruction[],
): TenorVehicleResult {
  const constructions = rawConstructions.map(publicConstruction);

  const countsByKind = CONSTRUCTION_KINDS.map((kind) => ({
    kind,
    count: constructions.filter((c) => c.kind === kind).length,
  })).filter((entry) => entry.count > 0);

  const tenorMap = new Map<string, TenorMapping & {
    vehicleWords: string[];
    domains: ImageDomainId[];
    kinds: MetaphorConstructionKind[];
    lineIndices: number[];
  }>();
  const vehicleMap = new Map<string, VehicleMapping & {
    tenorWords: string[];
    domains: ImageDomainId[];
    kinds: MetaphorConstructionKind[];
    lineIndices: number[];
  }>();
  for (const construction of constructions) {
    if (construction.tenorWord) {
      const entry = tenorMap.get(construction.tenorWord) ?? {
        tenorWord: construction.tenorWord,
        tenorKind: construction.tenorKind,
        constructionCount: 0,
        vehicleWords: [],
        domains: [],
        kinds: [],
        lineIndices: [],
      };
      entry.constructionCount++;
      if (!entry.vehicleWords.includes(construction.vehicleWord)) {
        entry.vehicleWords.push(construction.vehicleWord);
      }
      for (const id of construction.domains) {
        if (!entry.domains.includes(id)) entry.domains.push(id);
      }
      if (!entry.kinds.includes(construction.kind)) {
        entry.kinds.push(construction.kind);
      }
      if (!entry.lineIndices.includes(construction.lineIndex)) {
        entry.lineIndices.push(construction.lineIndex);
      }
      tenorMap.set(construction.tenorWord, entry);
    }
    const vehicleEntry = vehicleMap.get(construction.vehicleWord) ?? {
      vehicleWord: construction.vehicleWord,
      constructionCount: 0,
      tenorWords: [],
      domains: [],
      kinds: [],
      lineIndices: [],
    };
    vehicleEntry.constructionCount++;
    if (
      construction.tenorWord &&
      !vehicleEntry.tenorWords.includes(construction.tenorWord)
    ) {
      vehicleEntry.tenorWords.push(construction.tenorWord);
    }
    for (const id of construction.domains) {
      if (!vehicleEntry.domains.includes(id)) vehicleEntry.domains.push(id);
    }
    if (!vehicleEntry.kinds.includes(construction.kind)) {
      vehicleEntry.kinds.push(construction.kind);
    }
    if (!vehicleEntry.lineIndices.includes(construction.lineIndex)) {
      vehicleEntry.lineIndices.push(construction.lineIndex);
    }
    vehicleMap.set(construction.vehicleWord, vehicleEntry);
  }
  const tenorMappings = [...tenorMap.values()]
    .map((entry) => ({
      ...entry,
      domains: IMAGE_DOMAIN_IDS.filter((id) => entry.domains.includes(id)),
    }))
    .sort(
      (a, b) =>
        b.constructionCount - a.constructionCount ||
        a.tenorWord.localeCompare(b.tenorWord),
    );
  const vehicleMappings = [...vehicleMap.values()]
    .map((entry) => ({
      ...entry,
      domains: IMAGE_DOMAIN_IDS.filter((id) => entry.domains.includes(id)),
    }))
    .sort(
      (a, b) =>
        b.constructionCount - a.constructionCount ||
        a.vehicleWord.localeCompare(b.vehicleWord),
    );

  const notes: string[] = [...parsed.lexicon.notes];
  if (constructions.length === 0) {
    notes.push(
      "No tenor–vehicle frames were read. A metaphor carried by scene or verb choice alone, with none of the frames this reading knows, would not appear here.",
    );
  } else {
    notes.push(
      "Every construction is a candidate: the frame is observable, and whether the pairing pictures or states plainly is the writer's reading.",
    );
  }

  return {
    constructionCount: constructions.length,
    countsByKind,
    constructions,
    tenorMappings,
    vehicleMappings,
    distinctTenorCount: tenorMap.size,
    distinctVehicleCount: vehicleMap.size,
    abstractTenorCount: constructions.filter(
      (c) => c.tenorKind === "abstract",
    ).length,
    pronounTenorCount: constructions.filter(
      (c) => c.tenorKind === "pronoun",
    ).length,
    concreteTenorCount: constructions.filter(
      (c) => c.tenorKind === "concrete",
    ).length,
    unknownTenorCount: constructions.filter(
      (c) => c.tenorKind === "unknown",
    ).length,
    negatedCount: constructions.filter((c) => c.negated).length,
    notes,
  };
}

/** Tenor–vehicle constructions and how their pairings repeat. */
export function analyzeMetaphorConstructions(
  input: MetaphorDepthTextInput,
): TenorVehicleResult {
  const parsed = parseInput(input);
  return tenorVehicle(parsed, readConstructions(parsed));
}

/* ------------------------------------------------------------------ */
/* Sensory channels                                                    */
/* ------------------------------------------------------------------ */

export interface SensoryHit {
  lineIndex: number;
  tokenIndex: number;
  section: string | null;
  voice: string | null;
  word: string;
  baseWord: string;
  channels: readonly SensoryChannelId[];
}

export interface SensoryChannelCount {
  channel: SensoryChannelId;
  name: string;
  count: number;
  /** Share of all channel assignments. */
  share: number;
  lineIndices: readonly number[];
  words: readonly ImageWordCount[];
}

export interface SensoryLineProfile {
  lineIndex: number;
  section: string | null;
  voice: string | null;
  hitCount: number;
  channels: readonly SensoryChannelId[];
}

export interface SynestheticCandidate {
  lineIndex: number;
  section: string | null;
  voice: string | null;
  /** The two adjacent words as written. */
  text: string;
  firstWord: string;
  firstChannels: readonly SensoryChannelId[];
  secondWord: string;
  secondChannels: readonly SensoryChannelId[];
  certainty: "candidate";
  reading: string;
}

export interface SensoryResult {
  hitCount: number;
  channelAssignmentCount: number;
  hits: readonly SensoryHit[];
  /** Channels present, most frequent first, catalog order on ties. */
  channels: readonly SensoryChannelCount[];
  mostFrequentChannels: readonly SensoryChannelId[];
  lines: readonly SensoryLineProfile[];
  /** Written lines carrying two or more channels. */
  multiChannelLineCount: number;
  synestheticCandidates: readonly SynestheticCandidate[];
  notes: readonly string[];
}

function sensoryChannels(parsed: ParsedInput): SensoryResult {
  const writtenLines = parsed.lines.filter((line) => line.written);
  const hits: SensoryHit[] = [];
  const lines: SensoryLineProfile[] = [];
  const synestheticCandidates: SynestheticCandidate[] = [];

  for (const line of writtenLines) {
    const lineChannels = new Set<SensoryChannelId>();
    let hitCount = 0;
    for (const token of line.tokens) {
      const channels = sensoryForToken(token, parsed.lexicon);
      if (channels.length === 0) continue;
      hitCount++;
      for (const id of channels) lineChannels.add(id);
      const baseWord =
        token.bases.find((base) => parsed.lexicon.sensoryByBase.has(base)) ??
        token.normalized;
      hits.push({
        lineIndex: line.index,
        tokenIndex: token.index,
        section: line.section,
        voice: line.voice,
        word: token.text,
        baseWord,
        channels,
      });
    }
    lines.push({
      lineIndex: line.index,
      section: line.section,
      voice: line.voice,
      hitCount,
      channels: SENSORY_CHANNEL_IDS.filter((id) => lineChannels.has(id)),
    });

    for (let i = 0; i + 1 < line.tokens.length; i++) {
      const first = line.tokens[i];
      const second = line.tokens[i + 1];
      if (!isContentToken(first) || !isContentToken(second)) continue;
      if (hasClauseBoundary(gapBetween(line, first, second))) continue;
      const firstChannels = sensoryForToken(first, parsed.lexicon);
      const secondChannels = sensoryForToken(second, parsed.lexicon);
      if (firstChannels.length === 0 || secondChannels.length === 0) {
        continue;
      }
      if (firstChannels.some((id) => secondChannels.includes(id))) continue;
      const text = line.text.slice(first.start, second.end);
      synestheticCandidates.push({
        lineIndex: line.index,
        section: line.section,
        voice: line.voice,
        text,
        firstWord: first.text,
        firstChannels,
        secondWord: second.text,
        secondChannels,
        certainty: "candidate",
        reading: `“${text}” sets ${firstChannels.join(" and ")} beside ${secondChannels.join(" and ")}; whether the crossing is a deliberate figure or an ordinary pairing is the writer's reading.`,
      });
    }
  }

  const assignmentTotal = hits.reduce(
    (sum, hit) => sum + hit.channels.length,
    0,
  );
  const channels: SensoryChannelCount[] = [];
  for (const channelId of SENSORY_CHANNEL_IDS) {
    const channelHits = hits.filter((hit) =>
      hit.channels.includes(channelId),
    );
    if (channelHits.length === 0) continue;
    const wordCounts = new Map<string, number>();
    for (const hit of channelHits) {
      wordCounts.set(hit.baseWord, (wordCounts.get(hit.baseWord) ?? 0) + 1);
    }
    channels.push({
      channel: channelId,
      name: getSensoryChannel(channelId)?.name ?? channelId,
      count: channelHits.length,
      share: shareOf(channelHits.length, assignmentTotal),
      lineIndices: [...new Set(channelHits.map((hit) => hit.lineIndex))],
      words: [...wordCounts.entries()]
        .map(([word, count]) => ({ word, count }))
        .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word)),
    });
  }
  channels.sort(
    (a, b) =>
      b.count - a.count ||
      SENSORY_CHANNEL_IDS.indexOf(a.channel) -
        SENSORY_CHANNEL_IDS.indexOf(b.channel),
  );

  const notes: string[] = [...parsed.lexicon.notes];
  if (writtenLines.length > 0 && hits.length === 0) {
    notes.push(
      "No sensory words the lexicon knows appear yet; sensory vocabulary outside its list stays invisible until added through additionalSensoryWords.",
    );
  }

  return {
    hitCount: hits.length,
    channelAssignmentCount: assignmentTotal,
    hits,
    channels,
    mostFrequentChannels:
      channels.length === 0
        ? []
        : channels
            .filter((entry) => entry.count === channels[0].count)
            .map((entry) => entry.channel),
    lines,
    multiChannelLineCount: lines.filter((line) => line.channels.length >= 2)
      .length,
    synestheticCandidates,
    notes,
  };
}

/** Sensory channels, multi-channel lines, and channel crossings. */
export function analyzeSensoryChannels(
  input: MetaphorDepthTextInput,
): SensoryResult {
  return sensoryChannels(parseInput(input));
}

/* ------------------------------------------------------------------ */
/* Combined analysis                                                   */
/* ------------------------------------------------------------------ */

export interface MetaphorDepthAnalysis {
  version: string;
  imageSystems: ImageSystemResult;
  tenorVehicle: TenorVehicleResult;
  sensory: SensoryResult;
  /** Descriptive summary lines; contains no grade language. */
  summary: readonly string[];
  assumptions: readonly string[];
  notes: readonly string[];
}

const ASSUMPTIONS: readonly string[] = [
  "Metaphor lives in a reading, not in spelling: every construction is a candidate whose reasons name the observable frame, and the writer's reading settles whether it pictures or states plainly.",
  "Image and sensory lexicons are original authored starting vocabularies. A field or channel built from words they do not list stays invisible until the writer adds those words through the input options.",
  "Image occurrences count literal and figurative uses alike, because an image system is built from the words on the page either way.",
  "Where tenor and vehicle sit in the same image field, the frame is read as classification (\"winter is a season\") and is not reported as a construction.",
  "Runs and returns follow written lines in order; blank lines neither extend nor break a run, and sharing a field is not by itself developing one picture.",
  "Varieties of English carry image and idiom stocks of their own; the conventional-image list is a starting stock, and a phrase it does not know is missed, never treated as absent from the language.",
];

function plural(count: number, singular: string, pluralForm?: string): string {
  return count === 1 ? singular : (pluralForm ?? `${singular}s`);
}

/** All three readings over one shared parse of the input. */
export function analyzeMetaphorDepth(
  input: MetaphorDepthTextInput,
): MetaphorDepthAnalysis {
  const parsed = parseInput(input);
  const constructions = readConstructions(parsed);
  const systems = imageSystems(
    parsed,
    readOccurrences(parsed, constructions),
    constructions,
  );
  const pairings = tenorVehicle(parsed, constructions);
  const sensory = sensoryChannels(parsed);

  const summary: string[] = [];
  if (systems.writtenLineCount === 0) {
    summary.push(
      "No written lines yet. Image fields, tenor–vehicle pairings, and sensory channels will appear as lines arrive.",
    );
  } else {
    summary.push(
      `${systems.writtenLineCount} written ${plural(systems.writtenLineCount, "line")}, ${systems.occurrenceCount} image ${plural(systems.occurrenceCount, "word")} the lexicon knows across ${systems.imageBearingLineCount} ${plural(systems.imageBearingLineCount, "line")}.`,
    );
    if (systems.domains.length > 0) {
      const leading = systems.domains[0];
      summary.push(
        `The most frequent image field is ${leading.name.toLowerCase()} (${leading.count} ${plural(leading.count, "occurrence")}, ${leading.distinctWordCount} distinct ${plural(leading.distinctWordCount, "word")}); ${systems.domains.length} ${plural(systems.domains.length, "field")} appear in all.`,
      );
    }
    if (systems.runs.length > 0) {
      const longest = systems.runs[0];
      summary.push(
        `The longest extended image carries ${domainNames([longest.domain])} across ${longest.length} consecutive written lines (lines ${longest.startLineIndex + 1}–${longest.endLineIndex + 1}).`,
      );
    }
    if (systems.cooccurrences.length > 0) {
      const meeting = systems.cooccurrences[0];
      summary.push(
        `${domainNames([meeting.domains[0]])} and ${domainNames([meeting.domains[1]])} meet inside ${meeting.count} ${plural(meeting.count, "line")}, the most frequent meeting of fields.`,
      );
    }
    summary.push(
      pairings.constructionCount > 0
        ? `${pairings.constructionCount} tenor–vehicle ${plural(pairings.constructionCount, "candidate")} across ${pairings.distinctTenorCount} ${plural(pairings.distinctTenorCount, "tenor")} and ${pairings.distinctVehicleCount} ${plural(pairings.distinctVehicleCount, "vehicle")}; each is a candidate for the writer to confirm.`
        : "No tenor–vehicle frames were read; the image fields above still describe the vocabulary on the page.",
    );
    const returningTenor = pairings.tenorMappings.find(
      (mapping) => mapping.vehicleWords.length >= 2,
    );
    if (returningTenor) {
      summary.push(
        `“${returningTenor.tenorWord}” is set in terms of ${returningTenor.vehicleWords.length} vehicles: ${returningTenor.vehicleWords.join(", ")}.`,
      );
    }
    if (sensory.channels.length > 0) {
      const leading = sensory.channels[0];
      summary.push(
        `Sensory vocabulary leans on ${leading.name.toLowerCase()} (${leading.count} ${plural(leading.count, "word")}); ${sensory.multiChannelLineCount} ${plural(sensory.multiChannelLineCount, "line")} ${sensory.multiChannelLineCount === 1 ? "carries" : "carry"} two or more channels.`,
      );
    }
  }

  const notes = [
    ...new Set([
      ...systems.notes,
      ...pairings.notes,
      ...sensory.notes,
    ]),
  ];

  return {
    version: METAPHOR_DEPTH_VERSION,
    imageSystems: systems,
    tenorVehicle: pairings,
    sensory,
    summary,
    assumptions: ASSUMPTIONS,
    notes,
  };
}
